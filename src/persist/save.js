'use strict';

const { ChalkError } = require('../core/diagnostics');
const { canonicalStringify, checksumOf } = require('../core/canonical');
const { Runtime, valueMatchesType, deepClone } = require('../runtime/runtime');
const { sortRowsByKey, cloneSaveTables } = require('../runtime/diff');
const { makeCtx, evaluateRules, checkConstraints } = require('../interp/eval');
const { languageVersion } = require('../core/lang');

// 存档 languageVersion 随当前语言版本（0.1 → "0.9-r1"；0.2 → "0.2"），见 src/core/lang.js 与 13 §5.1。
const FORMAT = 'chalk-save';
const FORMAT_VERSION = 1;
const TOP_KEYS = new Set([
  'format', 'formatVersion', 'languageVersion', 'systemVersion', 'contentPack',
  'tables', 'rng', 'revision', 'actionLog', 'checksum', 'schemaVersion',
]);
const DEFAULT_SCHEMA_VERSION = 1;
const LOG_KEYS = new Set([
  'requestId', 'command', 'args', 'rngDraws', 'diff', 'revisionBefore', 'revisionAfter', 'result',
]);

function saveErr(code, message, phase = 'save', extra = {}) {
  return new ChalkError(code, message, { phase, ...extra });
}

function normalizeTables(model, tables) {
  const out = {};
  for (const name of Object.keys(model.tables).sort()) {
    const table = model.tables[name];
    if (table.storage !== 'save') continue;
    Object.defineProperty(out, name, { value: sortRowsByKey(table, (tables && tables[name]) || []).map(r => r.slice()), enumerable: true, writable: true, configurable: true });
  }
  return out;
}

function buildSave(model, runtime) {
  const body = {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    schemaVersion: runtime.schemaVersion == null ? DEFAULT_SCHEMA_VERSION : runtime.schemaVersion,
    languageVersion: languageVersion(),
    systemVersion: runtime.systemVersion || model.systemVersion || '1.0',
    contentPack: {
      name: model.contentPack ? model.contentPack.name : null,
      version: model.contentPack ? model.contentPack.version : null,
    },
    tables: normalizeTables(model, runtime.saveTables),
    rng: { seed: runtime.rng.seed, state: runtime.rng.state },
    revision: runtime.revision,
    actionLog: deepClone(runtime.actionLog),
  };
  return Object.assign({}, body, { checksum: checksumOf(body) });
}

function saveSchemaVersion(save) {
  return save && save.schemaVersion !== undefined ? save.schemaVersion : DEFAULT_SCHEMA_VERSION;
}

/** 兼容旧存档：缺省 schemaVersion 视为 1。 */
function checkSchemaVersionShape(save) {
  if (save.schemaVersion === undefined) return;
  if (!Number.isSafeInteger(save.schemaVersion) || save.schemaVersion < 1) {
    throw saveErr('E_SAVE_CONTRACT', 'schemaVersion 必须为 >=1 的安全整数');
  }
}

/**
 * R4-2 迁移入口使用的外层信封校验：不含模型表契约/不变量。
 * 固定顺序：对象 → 未知键 → 形状（含 schemaVersion）→ checksum → rng 契约 → 日志结构 → 日志 revision 连续。
 */
function validateSaveEnvelope(save, options = {}) {
  if (!save || typeof save !== 'object' || Array.isArray(save)) {
    throw saveErr('E_SAVE_FORMAT', '存档必须是对象');
  }
  for (const k of Object.keys(save)) {
    if (!TOP_KEYS.has(k)) throw saveErr('E_SAVE_CONTRACT', `存档含未知顶层字段: ${k}`);
  }
  if (save.format !== FORMAT) throw saveErr('E_SAVE_FORMAT', `存档 format 必须为 ${FORMAT}`);
  if (save.formatVersion !== FORMAT_VERSION) throw saveErr('E_SAVE_FORMAT', `不支持的 formatVersion: ${save.formatVersion}`);
  // R5-3/RM-52：anyLanguage 供 J3 离线重标工具做「信封级」校验（languageVersion 由调用方按版本表判定）
  if (!options.anyLanguage && save.languageVersion !== languageVersion()) throw saveErr('E_SAVE_FORMAT', `不支持的 languageVersion: ${save.languageVersion}`);
  if (typeof save.systemVersion !== 'string' || !save.systemVersion) throw saveErr('E_SAVE_FORMAT', 'systemVersion 缺失或非法');
  if (!save.contentPack || typeof save.contentPack !== 'object' || Array.isArray(save.contentPack)) {
    throw saveErr('E_SAVE_FORMAT', 'contentPack 缺失或非法');
  }
  if (!save.tables || typeof save.tables !== 'object' || Array.isArray(save.tables)) throw saveErr('E_SAVE_FORMAT', 'tables 必须是对象');
  if (!save.rng || typeof save.rng !== 'object' || Array.isArray(save.rng)) throw saveErr('E_SAVE_FORMAT', 'rng 缺失或非法');
  if (!Number.isSafeInteger(save.revision) || save.revision < 0) throw saveErr('E_SAVE_FORMAT', 'revision 缺失或非法');
  if (!Array.isArray(save.actionLog)) throw saveErr('E_SAVE_FORMAT', 'actionLog 必须是数组');
  if (typeof save.checksum !== 'string' || !/^fnv1a:[0-9a-f]{8}$/.test(save.checksum)) {
    throw saveErr('E_SAVE_FORMAT', 'checksum 缺失或格式非法');
  }
  checkSchemaVersionShape(save);
  const body = {};
  for (const k of Object.keys(save)) if (k !== 'checksum') body[k] = save[k];
  if (checksumOf(body) !== save.checksum) {
    throw saveErr('E_SAVE_CHECKSUM', '存档校验和不匹配', 'save');
  }
  if (!Number.isSafeInteger(save.rng.seed)) throw saveErr('E_SAVE_CONTRACT', 'rng.seed 必须是安全整数');
  if (!Number.isInteger(save.rng.state) || save.rng.state < 0 || save.rng.state > 0xffffffff) {
    throw saveErr('E_SAVE_CONTRACT', 'rng.state 必须是 32 位无符号整数');
  }
  validateLogEntries(null, save.actionLog);
  let expectedLogRev = 0;
  for (let i = 0; i < save.actionLog.length; i++) {
    const e = save.actionLog[i];
    if (e.revisionBefore !== expectedLogRev) {
      throw saveErr('E_SAVE_CONTRACT', `actionLog[${i}].revisionBefore=${e.revisionBefore} 与前序 revision=${expectedLogRev} 不连续`);
    }
    expectedLogRev = e.revisionAfter;
  }
  if (expectedLogRev !== save.revision) {
    throw saveErr('E_SAVE_CONTRACT', `actionLog 末 revision=${expectedLogRev} 与存档 revision=${save.revision} 不一致`);
  }
  return save;
}

function serializeSave(save) {
  return canonicalStringify(save) + '\n';
}

function parseSave(text) {
  let obj;
  try { obj = JSON.parse(text); }
  catch (e) { throw saveErr('E_SAVE_FORMAT', '存档不是合法 JSON', 'save'); }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw saveErr('E_SAVE_FORMAT', '存档顶层必须是 JSON 对象', 'save');
  }
  return obj;
}

function validateLogEntries(model, actionLog) {
  if (!Array.isArray(actionLog)) throw saveErr('E_SAVE_FORMAT', 'actionLog 必须是数组');
  const seenReq = new Set();
  for (let i = 0; i < actionLog.length; i++) {
    const e = actionLog[i];
    const where = `actionLog[${i}]`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) throw saveErr('E_SAVE_CONTRACT', `${where} 必须是对象`);
    for (const k of Object.keys(e)) {
      if (!LOG_KEYS.has(k)) throw saveErr('E_SAVE_CONTRACT', `${where} 含未知字段 ${k}`);
    }
    if (typeof e.requestId !== 'string' || !e.requestId) throw saveErr('E_SAVE_CONTRACT', `${where}.requestId 非法`);
    if (seenReq.has(e.requestId)) throw saveErr('E_SAVE_CONTRACT', `${where}.requestId 重复: ${e.requestId}`);
    seenReq.add(e.requestId);
    if (typeof e.command !== 'string' || !e.command) throw saveErr('E_SAVE_CONTRACT', `${where}.command 非法`);
    if (!e.args || typeof e.args !== 'object' || Array.isArray(e.args)) throw saveErr('E_SAVE_CONTRACT', `${where}.args 必须是对象`);
    if (!Array.isArray(e.rngDraws)) throw saveErr('E_SAVE_CONTRACT', `${where}.rngDraws 必须是数组`);
    for (const d of e.rngDraws) {
      if (!d || typeof d !== 'object' || !Number.isSafeInteger(d.lo) || !Number.isSafeInteger(d.hi) ||
          !Number.isSafeInteger(d.value) || !Number.isInteger(d.stateAfter) || d.stateAfter < 0 || d.stateAfter > 0xffffffff) {
        throw saveErr('E_SAVE_CONTRACT', `${where}.rngDraws 条目非法`);
      }
    }
    if (!Array.isArray(e.diff)) throw saveErr('E_SAVE_CONTRACT', `${where}.diff 必须是数组`);
    if (!Number.isSafeInteger(e.revisionBefore) || e.revisionBefore < 0) throw saveErr('E_SAVE_CONTRACT', `${where}.revisionBefore 非法`);
    if (!Number.isSafeInteger(e.revisionAfter) || e.revisionAfter !== e.revisionBefore + 1) {
      throw saveErr('E_SAVE_CONTRACT', `${where}.revisionAfter 非法`);
    }
    if (e.result !== 'committed') throw saveErr('E_SAVE_CONTRACT', `${where}.result 必须为 committed`);
  }
}

function checkRuntimeInvariant(model, runtime, code = 'E_SAVE_INVARIANT', phase = 'save') {
  try {
    const ctx = makeCtx({
      model,
      staticTables: runtime.staticTables,
      saveTables: runtime.saveTables,
      phase,
      limit: runtime.evalLimit,
    });
    evaluateRules(ctx);
    const violation = checkConstraints(ctx);
    if (violation) {
      throw new ChalkError(code, `约束违反: ${violation.name}`, {
        phase, data: { constraint: violation.name, binding: violation.binding },
      });
    }
  } catch (e) {
    if (e instanceof ChalkError) throw e;
    throw new ChalkError(code, '约束/规则求值失败', { phase });
  }
}

function validateSave(model, save, options = {}) {
  if (!save || typeof save !== 'object' || Array.isArray(save)) {
    throw saveErr('E_SAVE_FORMAT', '存档必须是对象');
  }
  for (const k of Object.keys(save)) {
    if (!TOP_KEYS.has(k)) throw saveErr('E_SAVE_CONTRACT', `存档含未知顶层字段: ${k}`);
  }
  if (save.format !== FORMAT) throw saveErr('E_SAVE_FORMAT', `存档 format 必须为 ${FORMAT}`);
  if (save.formatVersion !== FORMAT_VERSION) throw saveErr('E_SAVE_FORMAT', `不支持的 formatVersion: ${save.formatVersion}`);
  if (save.languageVersion !== languageVersion()) throw saveErr('E_SAVE_FORMAT', `不支持的 languageVersion: ${save.languageVersion}`);
  if (typeof save.systemVersion !== 'string' || !save.systemVersion) throw saveErr('E_SAVE_FORMAT', 'systemVersion 缺失或非法');
  if (!save.contentPack || typeof save.contentPack !== 'object' || Array.isArray(save.contentPack)) {
    throw saveErr('E_SAVE_FORMAT', 'contentPack 缺失或非法');
  }
  if (!save.tables || typeof save.tables !== 'object' || Array.isArray(save.tables)) throw saveErr('E_SAVE_FORMAT', 'tables 必须是对象');
  if (!save.rng || typeof save.rng !== 'object' || Array.isArray(save.rng)) throw saveErr('E_SAVE_FORMAT', 'rng 缺失或非法');
  if (!Number.isSafeInteger(save.revision) || save.revision < 0) throw saveErr('E_SAVE_FORMAT', 'revision 缺失或非法');
  if (!Array.isArray(save.actionLog)) throw saveErr('E_SAVE_FORMAT', 'actionLog 必须是数组');
  if (typeof save.checksum !== 'string' || !/^fnv1a:[0-9a-f]{8}$/.test(save.checksum)) {
    throw saveErr('E_SAVE_FORMAT', 'checksum 缺失或格式非法');
  }
  checkSchemaVersionShape(save);

  const body = {};
  for (const k of Object.keys(save)) if (k !== 'checksum') body[k] = save[k];
  if (checksumOf(body) !== save.checksum) {
    throw saveErr('E_SAVE_CHECKSUM', '存档校验和不匹配', 'save');
  }

  // 契约：schemaVersion（R4-2；缺省视为 1）。加载路径不匹配时提示先迁移。
  const expectedSchema = options.schemaVersion == null ? DEFAULT_SCHEMA_VERSION : options.schemaVersion;
  const actualSchema = saveSchemaVersion(save);
  if (actualSchema !== expectedSchema) {
    throw saveErr('E_MIGRATION_REQUIRED', `存档 schemaVersion=${actualSchema} 与当前系统契约版本 ${expectedSchema} 不一致，需先迁移`, 'save', {
      data: { fromVersion: actualSchema, toVersion: expectedSchema },
    });
  }

  // 契约：系统/内容包身份
  const expectedSystemVersion = options.systemVersion || model.systemVersion || '1.0';
  if (save.systemVersion !== expectedSystemVersion) {
    throw saveErr('E_SAVE_CONTRACT', `存档 systemVersion=${save.systemVersion} 与当前系统 ${expectedSystemVersion} 不兼容`);
  }
  const cp = model.contentPack || { name: null, version: null };
  if (save.contentPack.name !== cp.name || save.contentPack.version !== cp.version) {
    throw saveErr('E_SAVE_CONTRACT', '存档 contentPack 与当前内容包不匹配');
  }
  if (!Number.isSafeInteger(save.rng.seed)) throw saveErr('E_SAVE_CONTRACT', 'rng.seed 必须是安全整数');
  if (!Number.isInteger(save.rng.state) || save.rng.state < 0 || save.rng.state > 0xffffffff) {
    throw saveErr('E_SAVE_CONTRACT', 'rng.state 必须是 32 位无符号整数');
  }

  // 契约：仅存档表、列/类型/键
  validateLogEntries(model, save.actionLog);
  let expectedLogRev = 0;
  for (let i = 0; i < save.actionLog.length; i++) {
    const e = save.actionLog[i];
    if (e.revisionBefore !== expectedLogRev) {
      throw saveErr('E_SAVE_CONTRACT', `actionLog[${i}].revisionBefore=${e.revisionBefore} 与前序 revision=${expectedLogRev} 不连续`);
    }
    expectedLogRev = e.revisionAfter;
  }
  if (expectedLogRev !== save.revision) {
    throw saveErr('E_SAVE_CONTRACT', `actionLog 末 revision=${expectedLogRev} 与存档 revision=${save.revision} 不一致`);
  }
  const saveTableNames = Object.keys(model.tables).filter(n => model.tables[n].storage === 'save').sort();
  const saveNamesSet = new Set(saveTableNames);
  for (const name of Object.keys(save.tables)) {
    if (!saveNamesSet.has(name)) throw saveErr('E_SAVE_CONTRACT', `存档包含非存档表或未知表: ${name}`);
  }
  for (const name of saveTableNames) {
    if (!Object.prototype.hasOwnProperty.call(save.tables, name)) {
      throw saveErr('E_SAVE_CONTRACT', `存档缺少存档表: ${name}`);
    }
    const table = model.tables[name];
    const rows = save.tables[name];
    if (!Array.isArray(rows)) throw saveErr('E_SAVE_CONTRACT', `存档表 ${name} 必须是行数组`);
    const seen = new Set();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!Array.isArray(row) || row.length !== table.columns.length) {
        throw saveErr('E_SAVE_CONTRACT', `存档表 ${name} 第 ${i} 行列数不匹配`);
      }
      for (let c = 0; c < table.columns.length; c++) {
        const col = table.columns[c];
        if (!valueMatchesType(row[c], col.type, model)) {
          throw saveErr('E_SAVE_CONTRACT', `存档表 ${name} 第 ${i} 行 ${col.name} 类型不是 ${col.type}`);
        }
      }
      const key = JSON.stringify(table.keyIndex.map(ci => row[ci]));
      if (seen.has(key)) throw saveErr('E_SAVE_CONTRACT', `存档表 ${name} 主键重复: ${key}`);
      seen.add(key);
    }
  }

  // 加载后约束检查（通过临时 Runtime）
  const rt = new Runtime(model, {
    saveTables: save.tables,
    seed: save.rng.seed,
    rngState: save.rng.state,
    revision: save.revision,
    actionLog: save.actionLog,
    evalLimit: options.evalLimit,
    systemVersion: save.systemVersion,
    schemaVersion: actualSchema,
  });
  checkRuntimeInvariant(model, rt, 'E_SAVE_INVARIANT', 'save');
  return save;
}

function makeRuntimeFromSave(model, save, options = {}) {
  return new Runtime(model, {
    saveTables: save.tables,
    seed: save.rng.seed,
    rngState: save.rng.state,
    revision: save.revision,
    actionLog: save.actionLog,
    workspaceId: options.workspaceId || 'ws',
    instanceId: options.instanceId || 'inst',
    evalLimit: options.evalLimit,
    systemVersion: save.systemVersion || model.systemVersion,
    schemaVersion: saveSchemaVersion(save),
  });
}

module.exports = {
  get LANGUAGE_VERSION() { return languageVersion(); },
  FORMAT,
  FORMAT_VERSION,
  DEFAULT_SCHEMA_VERSION,
  saveSchemaVersion,
  buildSave,
  serializeSave,
  parseSave,
  validateSave,
  validateSaveEnvelope,
  makeRuntimeFromSave,
  checkRuntimeInvariant,
  normalizeTables,
  cloneSaveTables,
};
