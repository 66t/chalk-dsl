'use strict';

/**
 * CHALK R4-2 迁移链（通用、游戏无关）。
 * 规范：docs/spec/CHALK-R4-SUBSET.md §3。
 *
 * 迁移规格可选 `schemas: { "<version>": { "<table>": ["col", ...] } }`：
 * 存档表只存行数组不带列名，列名寻址的 op 依赖源/目标版本的列模式声明。
 */

const { ChalkError } = require('../core/diagnostics');
const { checksumOf } = require('../core/canonical');
const { valueMatchesType } = require('../runtime/runtime');
const {
  validateSave, validateSaveEnvelope, saveSchemaVersion, DEFAULT_SCHEMA_VERSION,
} = require('./save');

const SPEC_FORMAT = 'chalk-migrations';
const SPEC_VERSION = 1;

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function migErr(code, message, data) {
  return new ChalkError(code, message, { phase: 'save', data });
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function parseMigrationSpec(input) {
  let spec = input;
  if (typeof input === 'string') {
    try { spec = JSON.parse(input); } catch (_) {
      throw migErr('E_MIGRATION_FORMAT', '迁移规格不是合法 JSON');
    }
  }
  if (!isPlainObject(spec)) throw migErr('E_MIGRATION_FORMAT', '迁移规格顶层必须是对象');
  if (spec.format !== SPEC_FORMAT) throw migErr('E_MIGRATION_FORMAT', `迁移规格 format 必须为 ${SPEC_FORMAT}`);
  if (spec.version !== SPEC_VERSION) throw migErr('E_MIGRATION_FORMAT', `不支持的迁移规格 version: ${spec.version}`);
  if (!Array.isArray(spec.migrations)) throw migErr('E_MIGRATION_FORMAT', 'migrations 必须是数组');

  const byFrom = new Map();
  const migrations = [];
  for (let i = 0; i < spec.migrations.length; i++) {
    const m = spec.migrations[i];
    const where = `migrations[${i}]`;
    if (!isPlainObject(m)) throw migErr('E_MIGRATION_FORMAT', `${where} 必须是对象`);
    if (!Number.isSafeInteger(m.from) || m.from < 1) throw migErr('E_MIGRATION_FORMAT', `${where}.from 必须是 >=1 的安全整数`);
    if (!Number.isSafeInteger(m.to) || m.to < 1 || m.to <= m.from) {
      throw migErr('E_MIGRATION_FORMAT', `${where}.to 必须是不小于 from+1 的安全整数`);
    }
    if (m.description !== undefined && typeof m.description !== 'string') {
      throw migErr('E_MIGRATION_FORMAT', `${where}.description 必须是字符串`);
    }
    if (!Array.isArray(m.ops)) throw migErr('E_MIGRATION_FORMAT', `${where}.ops 必须是数组`);
    if (byFrom.has(m.from)) throw migErr('E_MIGRATION_FORMAT', `同一 from=${m.from} 只能有一条迁移`);
    const norm = { from: m.from, to: m.to, description: m.description || '', ops: m.ops };
    byFrom.set(m.from, norm);
    migrations.push(norm);
  }

  const schemas = new Map();
  if (spec.schemas !== undefined) {
    if (!isPlainObject(spec.schemas)) throw migErr('E_MIGRATION_FORMAT', 'schemas 必须是对象');
    for (const [verKey, tables] of Object.entries(spec.schemas)) {
      if (!/^[1-9][0-9]*$/.test(verKey)) throw migErr('E_MIGRATION_FORMAT', `schemas 版本键非法: ${verKey}`);
      if (!isPlainObject(tables)) throw migErr('E_MIGRATION_FORMAT', `schemas[${verKey}] 必须是对象`);
      const ver = Number(verKey);
      if (!Number.isSafeInteger(ver)) throw migErr('E_MIGRATION_FORMAT', `schemas 版本键非法: ${verKey}`);
      const tableMap = {};
      for (const [tname, cols] of Object.entries(tables)) {
        if (!Array.isArray(cols) || cols.length === 0) {
          throw migErr('E_MIGRATION_FORMAT', `schemas[${verKey}].${tname} 必须是非空列名数组`);
        }
        const seen = new Set();
        for (const c of cols) {
          if (typeof c !== 'string' || !c) throw migErr('E_MIGRATION_FORMAT', `schemas[${verKey}].${tname} 列名非法`);
          if (seen.has(c)) throw migErr('E_MIGRATION_FORMAT', `schemas[${verKey}].${tname} 列名重复: ${c}`);
          seen.add(c);
        }
        tableMap[tname] = cols.slice();
      }
      schemas.set(ver, tableMap);
    }
  }

  return { format: SPEC_FORMAT, version: SPEC_VERSION, migrations, byFrom, schemas };
}

function cloneSchema(schema) {
  const out = {};
  for (const [t, cols] of Object.entries(schema)) out[t] = cols.slice();
  return out;
}

function schemaEquals(a, b) {
  const ak = Object.keys(a).sort();
  const bk = Object.keys(b).sort();
  if (ak.length !== bk.length) return false;
  for (let i = 0; i < ak.length; i++) {
    if (ak[i] !== bk[i]) return false;
    if (a[ak[i]].length !== b[bk[i]].length) return false;
    for (let c = 0; c < a[ak[i]].length; c++) {
      if (a[ak[i]][c] !== b[bk[i]][c]) return false;
    }
  }
  return true;
}

function checkSchemaAgainstTables(schema, tables, where) {
  for (const name of Object.keys(tables)) {
    if (!hasOwn(schema, name)) throw migErr('E_MIGRATION_FORMAT', `${where} 缺少表 ${name} 的列模式声明`);
    const cols = schema[name];
    const rows = tables[name];
    if (!Array.isArray(rows)) throw migErr('E_MIGRATION_FORMAT', `${where} 表 ${name} 不是行数组`);
    for (let i = 0; i < rows.length; i++) {
      if (!Array.isArray(rows[i]) || rows[i].length !== cols.length) {
        throw migErr('E_MIGRATION_FORMAT', `${where} 表 ${name} 第 ${i} 行列数 ${Array.isArray(rows[i]) ? rows[i].length : '?'} 与列模式宽度 ${cols.length} 不一致`);
      }
    }
  }
  for (const name of Object.keys(schema)) {
    if (!hasOwn(tables, name)) throw migErr('E_MIGRATION_FORMAT', `${where} 列模式声明了不存在的表 ${name}`);
  }
}

function typeValid(model, value, typeName) {
  return valueMatchesType(value, typeName, model);
}

function requireTable(tables, table, op, who) {
  if (typeof table !== 'string' || !table) throw migErr('E_MIGRATION_OP', `${who} 缺少合法的 table 参数`);
  if (!hasOwn(tables, table)) throw migErr('E_MIGRATION_OP', `${who} 未知存档表: ${table}`);
  return tables[table];
}

function requireColIndex(schema, table, column, who) {
  if (!schema || !hasOwn(schema, table)) {
    throw migErr('E_MIGRATION_FORMAT', `${who}: 缺少表 ${table} 的 schemas 列模式声明，无法按列名寻址`);
  }
  if (typeof column !== 'string' || !column) throw migErr('E_MIGRATION_OP', `${who} 缺少合法的 column 参数`);
  const idx = schema[table].indexOf(column);
  if (idx < 0) throw migErr('E_MIGRATION_OP', `${who} 表 ${table} 不存在列: ${column}`);
  return idx;
}

function applyOp(model, state, op) {
  if (!isPlainObject(op) || typeof op.op !== 'string') throw migErr('E_MIGRATION_OP', '迁移操作必须是含字符串 op 字段的对象');
  const name = op.op;
  const tables = state.tables;
  const schema = state.schema;
  switch (name) {
    case 'renameTable': {
      if (typeof op.from !== 'string' || !op.from || typeof op.to !== 'string' || !op.to) {
        throw migErr('E_MIGRATION_OP', 'renameTable 需要 from/to 字符串');
      }
      if (!hasOwn(tables, op.from)) throw migErr('E_MIGRATION_OP', `renameTable 源表不存在: ${op.from}`);
      if (hasOwn(tables, op.to)) throw migErr('E_MIGRATION_OP', `renameTable 目标表已存在: ${op.to}`);
      tables[op.to] = tables[op.from];
      delete tables[op.from];
      if (schema) {
        if (!hasOwn(schema, op.from)) throw migErr('E_MIGRATION_FORMAT', `renameTable 缺 ${op.from} 列模式`);
        schema[op.to] = schema[op.from];
        delete schema[op.from];
      }
      return;
    }
    case 'renameColumn': {
      requireTable(tables, op.table, op, 'renameColumn');
      const idx = requireColIndex(schema, op.table, op.from, 'renameColumn');
      if (typeof op.to !== 'string' || !op.to) throw migErr('E_MIGRATION_OP', 'renameColumn 需要 to 字符串');
      if (schema[op.table].includes(op.to)) throw migErr('E_MIGRATION_OP', `renameColumn 目标列已存在: ${op.to}`);
      if (op.to === op.from) throw migErr('E_MIGRATION_OP', `renameColumn 新旧列名相同: ${op.to}`);
      schema[op.table][idx] = op.to;
      return;
    }
    case 'addColumn': {
      const rows = requireTable(tables, op.table, op, 'addColumn');
      if (!schema || !hasOwn(schema, op.table)) {
        throw migErr('E_MIGRATION_FORMAT', `addColumn: 缺少表 ${op.table} 的 schemas 列模式声明`);
      }
      if (typeof op.column !== 'string' || !op.column) throw migErr('E_MIGRATION_OP', 'addColumn 需要 column 字符串');
      if (schema[op.table].includes(op.column)) throw migErr('E_MIGRATION_OP', `addColumn 列已存在: ${op.column}`);
      if (typeof op.type !== 'string' || !op.type) throw migErr('E_MIGRATION_OP', 'addColumn 需要 type 字符串');
      if (!hasOwn(op, 'default')) throw migErr('E_MIGRATION_OP', 'addColumn 需要 default');
      if (op.type !== 'Int' && op.type !== 'Float' && op.type !== 'Bool' && op.type !== 'String' &&
          !(model.types && model.types[op.type] && model.types[op.type].kind === 'enum')) {
        throw migErr('E_MIGRATION_OP', `addColumn 未知类型: ${op.type}`);
      }
      if (!typeValid(model, op.default, op.type)) {
        throw migErr('E_MIGRATION_OP', `addColumn 默认值不满足类型 ${op.type}`);
      }
      for (const row of rows) row.push(op.default);
      schema[op.table].push(op.column);
      return;
    }
    case 'dropColumn': {
      const rows = requireTable(tables, op.table, op, 'dropColumn');
      const idx = requireColIndex(schema, op.table, op.column, 'dropColumn');
      const mt = model.tables && model.tables[op.table];
      if (mt && Array.isArray(mt.keyIndex)) {
        const keyNames = mt.keyIndex.map(i => (mt.columns[i] ? mt.columns[i].name : null));
        if (keyNames.includes(op.column)) {
          throw migErr('E_MIGRATION_OP', `dropColumn 不得删除当前模型主键列: ${op.table}.${op.column}`);
        }
      }
      for (const row of rows) row.splice(idx, 1);
      schema[op.table].splice(idx, 1);
      if (schema[op.table].length === 0) throw migErr('E_MIGRATION_OP', `dropColumn 后表 ${op.table} 不再有列`);
      return;
    }
    case 'mapValues': {
      const rows = requireTable(tables, op.table, op, 'mapValues');
      const idx = requireColIndex(schema, op.table, op.column, 'mapValues');
      if (!isPlainObject(op.map)) throw migErr('E_MIGRATION_OP', 'mapValues 需要 map 对象');
      const hasDefault = hasOwn(op, 'default');
      for (const row of rows) {
        const k = String(row[idx]);
        if (hasOwn(op.map, k)) row[idx] = op.map[k];
        else if (hasDefault) row[idx] = op.default;
      }
      return;
    }
    case 'setValue': {
      const rows = requireTable(tables, op.table, op, 'setValue');
      const idx = requireColIndex(schema, op.table, op.column, 'setValue');
      if (!hasOwn(op, 'value')) throw migErr('E_MIGRATION_OP', 'setValue 需要 value');
      for (const row of rows) row[idx] = op.value;
      return;
    }
    default:
      throw migErr('E_MIGRATION_OP', `未知迁移操作: ${name}`);
  }
}

function deepClone(v) {
  return JSON.parse(JSON.stringify(v));
}

function checksumOfSaveDoc(doc) {
  const body = {};
  for (const k of Object.keys(doc)) if (k !== 'checksum') body[k] = doc[k];
  return checksumOf(body);
}

/**
 * 执行迁移链（纯内存，不写盘）。
 * @returns {{ save: object, fromVersion: number, toVersion: number, steps: Array }}
 */
function migrateSaveData(options) {
  const { model, save, spec, toVersion, schemaVersion } = options;
  if (!Number.isSafeInteger(toVersion) || toVersion < 1) {
    throw new ChalkError('E_ARG_TYPE', 'toVersion 必须是 >=1 的安全整数', { phase: 'host' });
  }
  validateSaveEnvelope(save);
  const parsedSpec = spec && spec.byFrom ? spec : parseMigrationSpec(spec);
  const fromVersion = saveSchemaVersion(save);

  // 路径解析（正向、只跟随 from===cur）
  const path = [];
  let cur = fromVersion;
  const seen = new Set([cur]);
  while (cur !== toVersion) {
    const hop = parsedSpec.byFrom.get(cur);
    if (!hop) {
      throw migErr('E_MIGRATION_NO_PATH', `找不到从 schemaVersion=${cur} 到 ${toVersion} 的迁移路径`, {
        fromVersion, toVersion, reached: cur,
      });
    }
    if (seen.has(hop.to)) {
      throw migErr('E_MIGRATION_FORMAT', `迁移链出现环: ${hop.to}`);
    }
    seen.add(hop.to);
    path.push(hop);
    cur = hop.to;
  }

  const expected = schemaVersion == null ? DEFAULT_SCHEMA_VERSION : schemaVersion;
  if (toVersion !== expected) {
    throw migErr('E_MIGRATION_VERSION', `目标版本 ${toVersion} 与当前系统契约版本 ${expected} 不一致`, {
      toVersion, expectedVersion: expected,
    });
  }

  const doc = deepClone(save);
  if (doc.schemaVersion === undefined) doc.schemaVersion = fromVersion;

  let workingSchema = parsedSpec.schemas.has(fromVersion)
    ? cloneSchema(parsedSpec.schemas.get(fromVersion))
    : null;
  if (workingSchema) checkSchemaAgainstTables(workingSchema, doc.tables, `schemas[${fromVersion}]`);

  const steps = [];
  for (const hop of path) {
    const state = { tables: doc.tables, schema: workingSchema };
    for (const op of hop.ops) applyOp(model, state, op);
    const targetSchema = parsedSpec.schemas.get(hop.to);
    if (targetSchema) {
      if (!workingSchema) {
        workingSchema = cloneSchema(targetSchema);
        // 无源模式的链路（如仅 renameTable）无法自动映射列名：要求 tables 键与声明一致即可
        checkSchemaAgainstTables(workingSchema, doc.tables, `schemas[${hop.to}]`);
      } else if (!schemaEquals(workingSchema, targetSchema)) {
        throw migErr('E_MIGRATION_OP', `迁移 ${hop.from}->${hop.to} 结果与 schemas[${hop.to}] 声明不一致`);
      }
    }
    doc.schemaVersion = hop.to;
    doc.checksum = checksumOfSaveDoc(doc);
    steps.push({
      from: hop.from,
      to: hop.to,
      description: hop.description || '',
      ops: hop.ops.map(o => (o && o.op) || '').sort(),
      checksum: doc.checksum,
    });
  }

  if (workingSchema) checkSchemaAgainstTables(workingSchema, doc.tables, '迁移结果');

  // 终点完整校验（当前模型契约 + 不变量）
  validateSave(model, doc, { schemaVersion: toVersion });

  return { save: doc, fromVersion, toVersion, steps };
}

module.exports = {
  SPEC_FORMAT,
  SPEC_VERSION,
  parseMigrationSpec,
  migrateSaveData,
};
