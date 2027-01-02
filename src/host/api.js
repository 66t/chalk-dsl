'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ChalkError } = require('../core/diagnostics');
const lang = require('../core/lang');
const { canonicalStringify, checksumOf } = require('../core/canonical');
const { parseQuery } = require('../core/parser');
const { analyzeQuery } = require('../sema/analyzer');
const { loadModel, modelSummary } = require('../core/loader');
const { Runtime, valueMatchesType, deepClone, goalText, exprText } = require('../runtime/runtime');
const { compareValues, valuesEqual, filterVisibleRows } = require('../interp/eval');
const {
  buildSave, serializeSave, parseSave, validateSave, makeRuntimeFromSave,
  checkRuntimeInvariant, validateSaveEnvelope, saveSchemaVersion, DEFAULT_SCHEMA_VERSION,
} = require('../persist/save');
const { replaySave } = require('../persist/replay');
const { parseMigrationSpec, migrateSaveData } = require('../persist/migrate');
const { proveTuple, relationArity } = require('../interp/prove');

const API_VERSION = '1.0';
const METHODS = [
  'workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
  'objects.list', 'objects.describe', 'table.read',
  'query.run', 'command.dryRun', 'command.execute',
  'analyze.explainUnavailable', 'analyze.impact',
  'save.save', 'save.load', 'save.replay',
  // R4 只追加（ADR-0017）
  'workspace.source', 'save.list', 'save.inspect', 'save.verify', 'save.migrate', 'analyze.prove',
];

function isInside(root, target) {
  const rel = path.relative(root, target);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel));
}

function hostErr(code, message, phase = 'host', data = {}) {
  return new ChalkError(code, message, { phase, data });
}

/** 严格 UTF-8 读文件：非法字节报 E_LEX_UNEXPECTED_CHAR，不静默替换为 U+FFFD（A3-P2-06）。 */
function readUtf8Strict(abs, rel) {
  const buf = fs.readFileSync(abs);
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf);
  } catch (e) {
    throw hostErr('E_LEX_UNEXPECTED_CHAR', `文件不是合法 UTF-8: ${rel}`, 'load');
  }
}

// ---------------------------------------------------------------------------
// R5/RM-51 可见性读时过滤（H1）：宿主层策略 + 视角；不改语言层/存档/求值语义。
//   策略：{ tables: { <表名>: '<归属列名>' } }；行可见 ⇔ row[归属列] == viewer。
//   视角：字符串/数字/布尔标量；'*' 为裁判视角（全见）。配置策略后读出口必须带视角。
// R5-2/RM-55（H2，0.4 edition）：表体 VISIBLE WHEN 谓词由语言求值器执行（src/interp/eval.js），
//   viewer 同时作为谓词内的 VIEWER（actor）由宿主透传到只读快照；写/约束/存档/重放为系统模式（不裁剪）。
// ---------------------------------------------------------------------------

/** 模型是否声明了语言级可见性谓词（0.4 VISIBLE WHEN）；有则受约束读出口同样要求 viewer。 */
function modelHasVisibility(model) {
  if (!model || !model.tables) return false;
  for (const t of Object.values(model.tables)) {
    if (t && t.visibleWhen) return true;
  }
  return false;
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** 校验单个视角值：string（非空）| number（有限）| boolean；'*' 为裁判通配。 */
function assertViewerScalar(v) {
  const ok = (typeof v === 'string' && v.length > 0)
    || (typeof v === 'number' && Number.isFinite(v))
    || typeof v === 'boolean';
  if (!ok) {
    throw hostErr('E_ARG_TYPE', 'viewer 必须为字符串/有限数字/布尔值（"*" 表示裁判视角）');
  }
  return v;
}

/** 校验并规范化 visibility 策略对象（形状错误一律 E_ARG_TYPE，phase:'host'）。 */
function normalizeVisibility(vis) {
  if (vis === undefined || vis === null) return null;
  if (!isPlainObject(vis)) throw hostErr('E_ARG_TYPE', 'visibility 必须为对象 { tables: { 表名: 归属列名 } }');
  for (const k of Object.keys(vis)) {
    if (k !== 'tables') throw hostErr('E_ARG_TYPE', `visibility 含未知字段: ${k}`);
  }
  if (!isPlainObject(vis.tables)) throw hostErr('E_ARG_TYPE', 'visibility.tables 必须为对象');
  const names = Object.keys(vis.tables);
  if (names.length === 0) throw hostErr('E_ARG_TYPE', 'visibility.tables 至少需要一条表规则');
  const tables = {};
  for (const name of names) {
    const col = vis.tables[name];
    if (typeof name !== 'string' || !name) throw hostErr('E_ARG_TYPE', 'visibility.tables 表名必须为非空字符串');
    if (typeof col !== 'string' || !col) {
      throw hostErr('E_ARG_TYPE', `visibility.tables.${name} 必须为非空列名字符串`);
    }
    tables[name] = col;
  }
  return { tables };
}

/** 解析工作区内只读文件路径：词法 + realpath 双重 isInside 校验（P0-1：与 Host._resolveReadPath 同口径）。 */
function resolveWorkspaceReadPath(rootDir, p) {
  if (typeof p !== 'string' || !p) throw hostErr('E_ARG_MISSING', '缺少文件路径');
  const rootLex = path.resolve(rootDir);
  const lex = path.resolve(rootLex, p);
  const outside = `路径越出工作区: ${p}（装载根默认 cwd；CLI 可用 --root <dir> 指定，MCP 用 CHALK_ROOT）`;
  if (!isInside(rootLex, lex)) throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', outside);
  let realRoot;
  try { realRoot = fs.realpathSync(rootLex); } catch (e) { throw hostErr('E_ARG_MISSING', '工作区目录不存在'); }
  let realFile;
  try { realFile = fs.realpathSync(lex); } catch (e) { throw hostErr('E_ARG_MISSING', `文件不存在: ${p}`); }
  if (!isInside(realRoot, realFile)) throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', outside);
  const st = fs.statSync(realFile);
  if (!st.isFile()) throw hostErr('E_ARG_TYPE', `不是文件: ${p}`);
  const rel = path.relative(realRoot, realFile).split(path.sep).join('/');
  return { abs: realFile, rel };
}

/** 读取可见性策略 JSON 文件（R5：按 rootDir 解析并做工作区越界校验；CLI/MCP/Workbench 共用的配置读取辅助，非 Host 方法）。 */
function loadVisibilityPolicyFile(rootDir, file) {
  if (typeof file !== 'string' || !file) throw new Error('可见性策略文件无法读取或不是合法 JSON: 缺少文件路径');
  let resolved;
  try {
    resolved = resolveWorkspaceReadPath(rootDir, file);
  } catch (e) {
    if (e && e.code === 'E_HOST_PATH_OUTSIDE_WORKSPACE') throw e;
    throw new Error(`可见性策略文件无法读取或不是合法 JSON: ${e.message}`);
  }
  let text;
  try {
    text = fs.readFileSync(resolved.abs, 'utf8');
  } catch (e) {
    throw new Error(`可见性策略文件无法读取或不是合法 JSON: ${e.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error('可见性策略文件无法读取或不是合法 JSON: 语法错误（不回显文件内容）');
  }
}

/** 可选 evalLimit：缺省/undefined 合法；显式给出时必须为正安全整数。 */
function assertEvalLimitInput(input) {
  if (!input || input.evalLimit == null) return;
  if (!Number.isSafeInteger(input.evalLimit) || input.evalLimit < 1) {
    throw new ChalkError('E_ARG_TYPE', 'evalLimit 必须为正安全整数（>=1）', {
      phase: 'load', data: { parameter: 'evalLimit' },
    });
  }
}

function encodeCursor(ws, offset) {
  const payload = {
    h: ws.hostId,
    w: ws.id,
    i: ws.runtime.instanceId,
    r: ws.runtime.revision,
    o: offset,
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor(ws, cursor) {
  if (!cursor) return 0;
  if (typeof cursor !== 'string') throw hostErr('E_HOST_STALE_CURSOR', '游标格式非法');
  let obj;
  try {
    obj = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch (e) {
    throw hostErr('E_HOST_STALE_CURSOR', '游标无法解析');
  }
  if (!obj || obj.h !== ws.hostId || obj.w !== ws.id || obj.i !== ws.runtime.instanceId ||
      obj.r !== ws.runtime.revision || !Number.isInteger(obj.o) || obj.o < 0) {
    throw hostErr('E_HOST_STALE_CURSOR', '游标已失效（host/workspace/instance/revision 不匹配）');
  }
  return obj.o;
}

function paginate(items, ws, input, maxLimit = 1000) {
  let limit = input.limit == null ? 100 : input.limit;
  if (!Number.isInteger(limit) || limit <= 0) throw hostErr('E_ARG_TYPE', 'limit 必须为正整数');
  if (limit > maxLimit) limit = maxLimit;
  const offset = decodeCursor(ws, input.cursor);
  const page = items.slice(offset, offset + limit);
  const truncated = offset + page.length < items.length;
  const nextCursor = truncated ? encodeCursor(ws, offset + page.length) : null;
  return { page, offset, limit, truncated, nextCursor, total: items.length };
}

function sortByFields(items, fields) {
  return items.slice().sort((a, b) => {
    for (const f of fields) {
      const av = a[f];
      const bv = b[f];
      const as = av == null ? '' : String(av);
      const bs = bv == null ? '' : String(bv);
      if (as < bs) return -1;
      if (as > bs) return 1;
    }
    return 0;
  });
}

function collectExprRels(e, out) {
  if (!e || typeof e !== 'object') return out;
  if (Array.isArray(e)) { for (const x of e) collectExprRels(x, out); return out; }
  if (e.kind === 'Column' && e.table) out.add(e.table);
  if (e.kind === 'ScalarSubquery' || e.kind === 'Exists') collectQueryRels(e.query, out);
  if (e.kind === 'In') {
    collectExprRels(e.lhs, out);
    if (e.items) collectExprRels(e.items, out);
    if (e.query) collectQueryRels(e.query, out);
  }
  for (const k of ['lhs', 'rhs', 'expr', 'args']) {
    if (e[k]) collectExprRels(e[k], out);
  }
  return out;
}

function collectQueryRels(q, out) {
  if (!q || typeof q !== 'object') return out;
  const walkRef = (r) => {
    if (!r) return;
    if (r.query) collectQueryRels(r.query, out);
    else if (typeof r.name === 'string') out.add(r.name);
  };
  walkRef(q.from);
  for (const j of q.joins || []) walkRef(j.table);
  for (const it of q.select || []) collectExprRels(it.expr, out);
  collectExprRels(q.where, out);
  collectExprRels(q.having, out);
  for (const g of q.groupBy || []) collectExprRels(g, out);
  for (const o of q.orderBy || []) collectExprRels(o.expr, out);
  for (const u of q.unions || []) collectQueryRels(u, out);
  return out;
}

function collectGoalRels(goals, out) {
  for (const g of goals || []) {
    if (!g || typeof g !== 'object') continue;
    if (g.kind === 'Atom') {
      if (typeof g.pred === 'string') out.add(g.pred);
      collectExprRels(g.args, out);
    } else if (g.kind === 'Compare') {
      collectExprRels(g.lhs, out);
      collectExprRels(g.rhs, out);
    } else if (g.kind === 'Exists') {
      collectQueryRels(g.query, out);
    } else if (g.kind === 'In') {
      collectExprRels(g.lhs, out);
      if (g.items) collectExprRels(g.items, out);
      if (g.query) collectQueryRels(g.query, out);
    }
  }
  return out;
}

/** R3 analyze.impact + R4 追加（upstream / affectedConstraints / queries）；不依赖 kind:name 提示。 */
function computeImpact(model, target, inputQueries) {
  let kindHint = null;
  let name = target;
  const ci = target.indexOf(':');
  if (ci > 0) { kindHint = target.slice(0, ci); name = target.slice(ci + 1); }
  const exists = Boolean(
    model.tables[name] || model.ruleGroups[name] || (model.views && model.views[name]) ||
    model.operations[name] || model.commands[name] || model.types[name] ||
    model.constraints.some(c => c.name === name));
  if (!exists) throw hostErr('E_SEM_UNDEFINED', `未找到对象: ${target}`);
  void kindHint;

  const dep = model.depGraph || { rules: {}, views: {} };
  const dependents = new Map();
  const addDep = (user, d) => {
    if (!dependents.has(d)) dependents.set(d, new Set());
    dependents.get(d).add(user);
  };
  for (const [rule, deps] of Object.entries(dep.rules || {})) for (const d of deps) addDep(rule, d);
  for (const [view, deps] of Object.entries(dep.views || {})) for (const d of deps) addDep(view, d);

  const kindOf = (n) => {
    if (model.views && model.views[n]) return 'view';
    if (model.ruleGroups[n]) return 'rule';
    if (model.tables[n]) return model.tables[n].storage === 'save' ? 'save-table' : 'table';
    return 'unknown';
  };

  const direct = new Set(dependents.get(name) || []);
  direct.delete(name);
  const all = new Set();
  let frontier = [name];
  const visited = new Set([name]);
  while (frontier.length) {
    const next = [];
    for (const cur of frontier) {
      for (const u of (dependents.get(cur) || [])) {
        if (u === name) continue;
        if (!visited.has(u)) { visited.add(u); all.add(u); next.push(u); }
      }
    }
    frontier = next;
  }
  const directNames = [...direct].sort();
  const allNames = [...all].sort();

  const touched = new Set([name, ...allNames]);
  const opRelsOf = (op) => {
    const rels = new Set();
    collectGoalRels(op.requires || [], rels);
    collectExprRels((op.where || []).map(w => w.expr), rels);
    for (const e of op.effects || []) {
      if (typeof e.table === 'string') rels.add(e.table);
      if (e.guard) collectExprRels([e.guard.expr], rels);
      collectExprRels(e.keyArgs, rels);
      for (const a of e.assigns || []) collectExprRels(a.expr, rels);
    }
    return rels;
  };
  const affectedOps = [];
  for (const [opName, op] of Object.entries(model.operations || {})) {
    const rels = opRelsOf(op);
    let hit = opName === name;
    if (!hit) for (const r of rels) if (touched.has(r)) { hit = true; break; }
    if (hit) affectedOps.push(opName);
  }
  const opSet = new Set(affectedOps);
  const affectedCommands = [];
  for (const [cmdName, cmd] of Object.entries(model.commands || {})) {
    if (cmdName === name || opSet.has(cmd.operation)) affectedCommands.push(cmdName);
  }
  affectedCommands.sort();

  // ---- R4 追加：upstream（直接+传递依赖） ----
  const kindOfUp = (n) => {
    if (model.ruleGroups[n]) return 'rule';
    if (model.views && model.views[n]) return 'view';
    if (model.tables[n]) return model.tables[n].storage === 'save' ? 'save-table' : 'table';
    if (model.operations && model.operations[n]) return 'operation';
    if (model.commands && model.commands[n]) return 'command';
    if (model.constraints.some(c => c.name === n)) return 'constraint';
    return 'unknown';
  };
  const depsOf = (n) => {
    const out = new Set();
    for (const d of (dep.rules[n] || dep.views[n] || [])) out.add(d);
    if (model.operations && model.operations[n]) for (const d of opRelsOf(model.operations[n])) out.add(d);
    if (model.commands && model.commands[n] && model.commands[n].operation) out.add(model.commands[n].operation);
    const cons = model.constraints.find(c => c.name === n);
    if (cons) for (const d of collectGoalRels(cons.body, new Set())) out.add(d);
    return out;
  };
  const upSeen = new Set([name]);
  const upSet = new Map();
  let upFrontier = [name];
  while (upFrontier.length) {
    const next = [];
    for (const curNode of upFrontier) {
      for (const d of depsOf(curNode)) {
        if (upSeen.has(d)) continue;
        upSeen.add(d);
        upSet.set(d, kindOfUp(d));
        next.push(d);
      }
    }
    upFrontier = next;
  }
  const upstream = [...upSet.entries()].map(([n, k]) => ({ kind: k, name: n })).sort((a, b) => {
    if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  });

  // ---- R4 追加：affectedConstraints ----
  const affectedConstraints = [];
  for (const c of model.constraints || []) {
    const rels = collectGoalRels(c.body, new Set());
    for (const r of rels) if (touched.has(r)) { affectedConstraints.push(c.name); break; }
  }
  affectedConstraints.sort();

  // ---- R4 追加：queries（按需） ----
  const queryResults = [];
  if (Array.isArray(inputQueries)) {
    for (let i = 0; i < inputQueries.length; i++) {
      let ast;
      try {
        ast = parseQuery(inputQueries[i], '<impact-query>');
        analyzeQuery(ast, model);
      } catch (e) {
        if (e instanceof ChalkError) {
          queryResults.push({
            index: i, ok: false, refs: [], affected: false,
            error: { code: e.code, message: e.message },
          });
          continue;
        }
        throw e;
      }
      // 只保留模型内关系名（表/规则/视图），过滤列引用携带的别名（如 s.id 中的 s）
      const knownNames = new Set([
        ...Object.keys(model.tables || {}),
        ...Object.keys(model.ruleGroups || {}),
        ...Object.keys(model.views || {}),
      ]);
      const refs = [...collectQueryRels(ast, new Set())].filter(r => knownNames.has(r)).sort();
      queryResults.push({ index: i, ok: true, refs, affected: refs.some(r => touched.has(r)) });
    }
  }

  return {
    target,
    directlyAffected: directNames.map(n => ({ kind: kindOf(n), name: n })),
    transitivelyAffected: allNames.map(n => ({ kind: kindOf(n), name: n })),
    affectedRules: allNames.filter(n => model.ruleGroups[n]),
    affectedViews: allNames.filter(n => model.views && model.views[n]),
    affectedOperations: affectedOps.sort(),
    affectedCommands: [...new Set(affectedCommands)],
    upstream,
    affectedConstraints,
    queries: queryResults,
  };
}

class Host {
  constructor(options = {}) {
    // 语言版本（R2/RM-21）：显式选项 > 环境变量 CHALK_LANG > 默认 0.4；进程级单一来源（src/core/lang.js）。
    if (options.lang != null) lang.set(options.lang);
    this.rootDir = path.resolve(options.rootDir || process.cwd());
    this.allowWrite = options.allowWrite !== false;
    this.maxLimit = options.maxLimit || 1000;
    this.hostId = options.hostId || crypto.randomUUID();
    this.schemaVersion = options.schemaVersion == null ? DEFAULT_SCHEMA_VERSION : options.schemaVersion;
    if (!Number.isSafeInteger(this.schemaVersion) || this.schemaVersion < 1) {
      throw new ChalkError('E_ARG_TYPE', 'schemaVersion 必须是 >=1 的安全整数', { phase: 'host' });
    }
    this.saveDir = String(options.saveDir == null ? 'saves' : options.saveDir).replace(/\\/g, '/').replace(/\/+$/, '');
    this.migrationsPath = options.migrationsPath == null ? 'migrations/chalk-migrations.json' : options.migrationsPath;
    // R5/RM-51：可见性策略 + 可选固定视角（宿主级默认视角；配置后对受约束读出口锁定，不可被逐调用覆盖）
    // R5-2（0.4+）：actorSurface = 当前语言版本支持 VISIBLE WHEN（0.4 / 0.5）；支持时 viewer 可单独作 actor 使用
    this.actorSurface = lang.is04();
    this.visibility = normalizeVisibility(options.visibility);
    if (options.viewer !== undefined) {
      if (!this.visibility && !this.actorSurface) throw hostErr('E_ARG_TYPE', '未配置可见性策略（visibility），viewer 不可用');
      this.viewer = assertViewerScalar(options.viewer);
    } else {
      this.viewer = undefined;
    }
    this.workspaces = new Map();
    this.wsSeq = 0;
    this.instSeq = 0;
    this.saveCache = new Map();
    this.loadCache = new Map();
  }

  invoke(method, input = {}) {
    if (!METHODS.includes(method)) {
      const env = this._err(hostErr('E_ARG_TYPE', `未知 Host 方法: ${method}`, 'host'), 'host', null, 0);
      return env;
    }
    return Host.prototype[method].call(this, input || {});
  }

  _ok(data, options = {}) {
    return {
      ok: true, kind: null, code: null, message: null,
      data: data == null ? {} : data,
      revision: options.revision == null ? 0 : options.revision,
      workspaceId: options.workspaceId == null ? null : options.workspaceId,
      phase: options.phase == null ? null : options.phase,
      truncated: Boolean(options.truncated),
      nextCursor: options.nextCursor == null ? null : options.nextCursor,
      citations: options.citations || [],
      diagnostics: options.diagnostics || [],
      apiVersion: API_VERSION,
    };
  }

  _err(e, phase, workspaceId, revision) {
    const finalPhase0 = (e && e.phase) || phase || 'host';
    if (e instanceof RangeError && /call stack/i.test(String(e.message))) {
      // 表达式/查询嵌套过深导致实现栈溢出：统一报资源上限码（不落入 E_INTERNAL）
      const msg = '求值嵌套深度超过实现上限';
      return {
        ok: false, kind: 'error', code: 'E_EVAL_LIMIT', message: msg,
        data: { reason: 'nesting-depth' }, revision: revision == null ? 0 : revision,
        workspaceId: workspaceId == null ? null : workspaceId, phase: finalPhase0,
        truncated: false, nextCursor: null, citations: [],
        diagnostics: [{ severity: 'error', code: 'E_EVAL_LIMIT', message: msg, file: null, line: null, col: null, related: [], phase: finalPhase0 }],
        apiVersion: API_VERSION,
      };
    }
    if (e instanceof ChalkError) {
      const finalPhase = e.phase || phase || 'host';
      const diag = {
        severity: 'error', code: e.code, message: e.message,
        file: e.file || null, line: e.line == null ? null : e.line, col: e.col == null ? null : e.col,
        related: e.related || [], phase: finalPhase,
      };
      return {
        ok: false, kind: 'error', code: e.code, message: e.message,
        data: e.data || {}, revision: revision == null ? 0 : revision,
        workspaceId: workspaceId == null ? null : workspaceId, phase: finalPhase,
        truncated: false, nextCursor: null, citations: [],
        diagnostics: [diag], apiVersion: API_VERSION,
      };
    }
    return {
      ok: false, kind: 'error', code: 'E_INTERNAL', message: '内部错误',
      data: {}, revision: revision == null ? 0 : revision,
      workspaceId: workspaceId == null ? null : workspaceId, phase: phase || 'host',
      truncated: false, nextCursor: null, citations: [],
      diagnostics: [{ severity: 'error', code: 'E_INTERNAL', message: '内部错误', file: null, line: null, col: null, related: [], phase: phase || 'host' }],
      apiVersion: API_VERSION,
    };
  }

  _wrapRaw(raw, ws, defaultPhase, extra = {}) {
    if (raw && raw.ok) {
      return this._ok(raw.data, {
        revision: raw.revision != null ? raw.revision : ws.runtime.revision,
        workspaceId: ws.id,
        phase: raw.phase || null,
        truncated: extra.truncated,
        nextCursor: extra.nextCursor,
        citations: extra.citations,
        diagnostics: extra.diagnostics,
      });
    }
    const phase = (raw && raw.phase) || defaultPhase || 'command';
    let diagnostics = [];
    if (raw && raw.kind === 'error') {
      if (Array.isArray(raw.diagnostics) && raw.diagnostics.length > 0) {
        diagnostics = raw.diagnostics.map(d => ({
          severity: d.severity || 'error',
          code: d.code || raw.code,
          message: d.message || raw.message,
          file: d.file == null ? null : d.file,
          line: d.line == null ? null : d.line,
          col: d.col == null ? null : d.col,
          related: Array.isArray(d.related) ? d.related : [],
          phase: d.phase || phase,
        }));
      } else {
        diagnostics = [{
          severity: 'error', code: raw.code, message: raw.message,
          file: raw.file == null ? null : raw.file,
          line: raw.line == null ? null : raw.line,
          col: raw.col == null ? null : raw.col,
          related: Array.isArray(raw.related) ? raw.related : [],
          phase,
        }];
      }
    }
    return {
      ok: false,
      kind: (raw && raw.kind) || 'error',
      code: (raw && raw.code) || 'E_INTERNAL',
      message: (raw && raw.message) || '未知错误',
      data: (raw && raw.data) || {},
      revision: raw && raw.revision != null ? raw.revision : ws.runtime.revision,
      workspaceId: ws.id,
      phase,
      truncated: false, nextCursor: null, citations: extra.citations || [],
      diagnostics, apiVersion: API_VERSION,
    };
  }

  _getWorkspace(input) {
    const id = input && input.workspaceId;
    if (typeof id !== 'string' || !id) throw hostErr('E_ARG_MISSING', '缺少 workspaceId');
    const ws = this.workspaces.get(id);
    if (!ws) throw hostErr('E_HOST_UNKNOWN_WORKSPACE', `未知工作区: ${id}`);
    return ws;
  }

  /** 可选 approvalId：字符串 1..128；不传返回 null。 */
  _validateApprovalId(input) {
    if (input.approvalId === undefined || input.approvalId === null) return null;
    if (typeof input.approvalId !== 'string' || input.approvalId.length === 0 || input.approvalId.length > 128) {
      throw hostErr('E_ARG_TYPE', 'approvalId 必须为 1..128 字符串');
    }
    return input.approvalId;
  }

  /**
   * R5/RM-51 + R5-2/RM-55：解析并校验本次调用的有效视角（0.4 下同时作为语言谓词的 VIEWER）。
   * - 无宿主策略、模型无 VISIBLE WHEN 且当前版本不支持 actor（<0.4）：禁止传 viewer（E_ARG_TYPE），返回 undefined；
   * - 0.4：无策略/无谓词时 viewer 仍可传递（作 actor），不要求必需；有谓词时受约束读出口须带视角；
   * - 已配置策略：有效视角 = input.viewer ?? host.viewer；受约束读出口 required 缺失 → E_ARG_MISSING；
   * - 宿主固定了 viewer 时，逐调用 viewer 不可覆盖（不同值 → E_ARG_TYPE）。
   */
  _resolveViewer(input, required, ws) {
    const hasInput = Boolean(input) && input.viewer !== undefined;
    const policy = Boolean(this.visibility);
    const modelNeed = Boolean(ws) && modelHasVisibility(ws.model);
    if (!policy && !modelNeed && !this.actorSurface) {
      if (hasInput) throw hostErr('E_ARG_TYPE', '未配置可见性策略（visibility），viewer 不可用');
      return undefined;
    }
    let v;
    if (hasInput) {
      v = assertViewerScalar(input.viewer);
      if (this.viewer !== undefined && v !== this.viewer) {
        throw hostErr('E_ARG_TYPE', '宿主已固定视角（viewer），逐调用不可覆盖');
      }
    } else if (this.viewer !== undefined) {
      v = this.viewer;
    } else if (required && (policy || modelNeed)) {
      throw hostErr('E_ARG_MISSING', policy
        ? '已配置可见性策略（visibility），缺少 viewer（"*" 表示裁判视角）'
        : '模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）');
    } else {
      return undefined;
    }
    return assertViewerScalar(v);
  }

  /** 校验策略与模型匹配：返回 { 表名: 归属列下标 }；未知表名/指向视图/规则/列缺失均 E_ARG_TYPE（fail-closed，P0-2）。 */
  _visibilitySpec(ws) {
    const specs = {};
    if (!this.visibility) return specs;
    for (const [tname, colName] of Object.entries(this.visibility.tables)) {
      const t = ws.model.tables && ws.model.tables[tname];
      if (!t) {
        if ((ws.model.views && ws.model.views[tname]) || (ws.model.ruleGroups && ws.model.ruleGroups[tname])) {
          throw hostErr('E_ARG_TYPE', `可见性策略只能指向表（不能指向视图/规则）: ${tname}`);
        }
        throw hostErr('E_ARG_TYPE', `可见性策略表不存在: ${tname}`);
      }
      const ci = t.columns.findIndex(c => c.name === colName);
      if (ci < 0) throw hostErr('E_ARG_TYPE', `可见性策略列不存在: ${tname}.${colName}`);
      specs[tname] = ci;
    }
    return specs;
  }

  /**
   * 构造视角只读快照：受控表仅保留归属列与 viewer 相等的行，其余表原样复制；
   * 规则/视图/聚合/证明复用既有 Runtime 在快照上求值（语言层零改动）。
   * 未配置策略或裁判视角 '*'：直接返回当前 runtime（零拷贝，语义不变）。
   */
  _readView(ws, viewer) {
    const specs = this._visibilitySpec(ws);
    if (viewer === undefined || viewer === '*') return ws.runtime;
    const rt = ws.runtime;
    const snap = rt.rng.snapshot();
    const view = new Runtime(ws.model, {
      workspaceId: ws.id,
      instanceId: rt.instanceId,
      revision: rt.revision,
      seed: snap.seed,
      rngState: snap.state,
      evalLimit: rt.evalLimit,
      schemaVersion: rt.schemaVersion,
      systemVersion: rt.systemVersion,
      // R5-2：actor 仅在 query 相位生效（语言可见性谓词的 VIEWER）；写/约束/存档路径不使用
      actor: viewer,
    });
    const keep = (rows, ci) => {
      const src = Array.isArray(rows) ? rows : [];
      if (ci === undefined) return src.map(r => r.slice());
      return src.filter(r => valuesEqual(r[ci], viewer)).map(r => r.slice());
    };
    const staticTables = {};
    for (const [name, rows] of Object.entries(rt.staticTables)) {
      staticTables[name] = keep(rows, specs[name]);
    }
    const saveTables = {};
    for (const [name, rows] of Object.entries(rt.saveTables)) {
      saveTables[name] = keep(rows, specs[name]);
    }
    view.staticTables = staticTables;
    view.saveTables = saveTables;
    return view;
  }

  /** R5：按视角统计行数（save.inspect / save.load 的 tables 计数）；裁判/未配置不裁剪。
   *  R5-2：叠加语言级 VISIBLE WHEN 谓词（同一 viewer 与同一谓词语义）。 */
  _visibleCounts(ws, tablesObj, viewer) {
    const specs = this._visibilitySpec(ws);
    const out = {};
    for (const name of Object.keys(tablesObj || {}).sort()) {
      const rows = Array.isArray(tablesObj[name]) ? tablesObj[name] : [];
      if (viewer === undefined || viewer === '*') {
        out[name] = rows.length;
        continue;
      }
      const ci = specs[name];
      let kept = rows;
      if (ci !== undefined) kept = kept.filter(r => Array.isArray(r) && valuesEqual(r[ci], viewer));
      kept = filterVisibleRows(ws.model, name, kept, viewer);
      out[name] = kept.length;
    }
    return out;
  }

  /**
   * 存档引用解析：savePath/file 直用；saveId 先按 saveDir 内裸文件名解析，
   * 再回落工作区根相对路径（均经 Host 沙箱）。
   */
  _resolveSaveRef(input, errPhase = 'save') {
    const cands = [];
    if (typeof input.savePath === 'string' && input.savePath) cands.push(input.savePath);
    if (typeof input.file === 'string' && input.file) cands.push(input.file);
    if (typeof input.saveId === 'string' && input.saveId) {
      const sid = input.saveId;
      const bare = !path.isAbsolute(sid) && !sid.includes('/') && !sid.includes('\\');
      if (bare) {
        if (sid === '..' || sid === '.') {
          throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `非法存档名: ${sid}`);
        }
        cands.push(`${this.saveDir}/${sid}`);
      }
      cands.push(sid);
    }
    if (input.savePath !== undefined && typeof input.savePath !== 'string') {
      throw hostErr('E_ARG_TYPE', 'savePath 必须为字符串', errPhase);
    }
    if (input.saveId !== undefined && typeof input.saveId !== 'string') {
      throw hostErr('E_ARG_TYPE', 'saveId 必须为字符串', errPhase);
    }
    if (input.file !== undefined && typeof input.file !== 'string') {
      throw hostErr('E_ARG_TYPE', 'file 必须为字符串', errPhase);
    }
    if (!cands.length) throw hostErr('E_ARG_MISSING', '缺少 saveId/savePath/file', errPhase);
    let lastErr = null;
    for (const c of cands) {
      try { return this._resolveReadPath(c); } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  /** saveDir 绝对路径（沙箱校验；目录可不存在）。 */
  _saveDirAbs() {
    const rootLex = path.resolve(this.rootDir);
    const abs = path.resolve(rootLex, this.saveDir);
    if (!isInside(rootLex, abs)) {
      throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `saveDir 越出工作区: ${this.saveDir}`);
    }
    return abs;
  }

  _saveMetadata(saveObj) {
    const tables = {};
    for (const k of Object.keys(saveObj.tables || {}).sort()) {
      tables[k] = Array.isArray(saveObj.tables[k]) ? saveObj.tables[k].length : 0;
    }
    return {
      format: saveObj.format,
      formatVersion: saveObj.formatVersion,
      schemaVersion: saveSchemaVersion(saveObj),
      languageVersion: saveObj.languageVersion,
      systemVersion: saveObj.systemVersion,
      contentPack: saveObj.contentPack,
      revision: saveObj.revision,
      checksum: saveObj.checksum,
      rng: { seed: saveObj.rng.seed, state: saveObj.rng.state },
      tables,
      actionLogCount: Array.isArray(saveObj.actionLog) ? saveObj.actionLog.length : 0,
    };
  }

  _resolveReadPath(p) {
    return resolveWorkspaceReadPath(this.rootDir, p);
  }

  _resolveOutputPath(p) {
    if (typeof p !== 'string' || !p) throw hostErr('E_ARG_MISSING', '缺少存档输出路径');
    const rootLex = path.resolve(this.rootDir);
    const lex = path.resolve(rootLex, p);
    if (!isInside(rootLex, lex)) throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `路径越出工作区: ${p}（输出路径须位于工作区内；可用 --root <dir> 指定装载根或改用相对路径）`);
    let realRoot;
    try { realRoot = fs.realpathSync(rootLex); } catch (e) { throw hostErr('E_ARG_MISSING', '工作区目录不存在'); }
    // 找到最近存在的祖先，验证真实路径不越界后创建目录
    let parent = path.dirname(lex);
    while (!fs.existsSync(parent)) {
      const up = path.dirname(parent);
      if (up === parent) break;
      parent = up;
    }
    let realAncestor;
    try { realAncestor = fs.realpathSync(parent); } catch (e) { throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', '输出目录不可访问'); }
    if (!isInside(realRoot, realAncestor) && realAncestor !== realRoot) {
      throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `路径越出工作区: ${p}（输出路径须位于工作区内；可用 --root <dir> 指定装载根或改用相对路径）`);
    }
    fs.mkdirSync(path.dirname(lex), { recursive: true });
    const realParent = fs.realpathSync(path.dirname(lex));
    if (!isInside(realRoot, realParent)) throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `路径越出工作区: ${p}（输出路径须位于工作区内；可用 --root <dir> 指定装载根或改用相对路径）`);
    const abs = path.join(realParent, path.basename(lex));
    if (fs.existsSync(abs)) {
      const realTarget = fs.realpathSync(abs);
      if (!isInside(realRoot, realTarget)) throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `路径越出工作区: ${p}（输出路径须位于工作区内；可用 --root <dir> 指定装载根或改用相对路径）`);
    }
    const rel = path.relative(realRoot, abs).split(path.sep).join('/');
    return { abs, rel };
  }

  _loadFromInput(input, phase = 'load') {
    if (!Array.isArray(input.systemPaths) || input.systemPaths.length === 0) {
      throw hostErr('E_ARG_MISSING', '缺少 systemPaths', phase);
    }
    if (input.systemPaths.length > 1) throw hostErr('E_ARG_ARITY', 'R1 只支持单个系统文件', phase);
    const contentPaths = input.contentPaths == null ? [] : input.contentPaths;
    if (!Array.isArray(contentPaths)) throw hostErr('E_ARG_TYPE', 'contentPaths 必须是数组', phase);
    if (contentPaths.length > 1) throw hostErr('E_ARG_ARITY', 'R1 只支持单个内容包文件', phase);
    const sysPath = this._resolveReadPath(input.systemPaths[0]);
    const sysSource = readUtf8Strict(sysPath.abs, sysPath.rel);
    let contentSource = null;
    let contentFile = null;
    if (contentPaths.length === 1) {
      const cp = this._resolveReadPath(contentPaths[0]);
      contentSource = readUtf8Strict(cp.abs, cp.rel);
      contentFile = cp.rel;
    }
    const model = loadModel({
      systemSource: sysSource,
      systemFile: sysPath.rel,
      contentSource,
      contentFile,
      systemVersion: input.systemVersion || '1.0',
      resolver: (rel) => {
        const p = this._resolveReadPath(rel);
        return { rel: p.rel, source: readUtf8Strict(p.abs, p.rel) };
      },
    });
    return { model, systemRel: sysPath.rel, contentRel: contentFile };
  }

  _summary(model) {
    const s = modelSummary(model);
    return s;
  }

  _objects(model) {
    const items = [];
    for (const t of Object.values(model.types)) {
      if (t.kind !== 'entity') continue;
      items.push({ kind: 'type', name: t.name, module: t.module || 'main', file: null, line: null, col: null, summary: '类型' });
    }
    for (const t of Object.values(model.types)) {
      if (t.kind !== 'enum') continue;
      items.push({ kind: 'enum', name: t.name, module: t.module || 'main', file: null, line: null, col: null, summary: `枚举 {${t.values.join(', ')}}` });
    }
    for (const t of Object.values(model.tables)) {
      const span = t.span || {};
      items.push({
        kind: t.storage === 'save' ? 'save-table' : 'table', name: t.name, module: t.module || 'main',
        file: span.file || null, line: span.line || null, col: span.col || null,
        summary: `${t.columns.length} 列 · KEY(${t.keyColumns.join(',')})`,
      });
    }
    for (const g of Object.values(model.ruleGroups)) {
      const span = (g.rules[0] && g.rules[0].span) || {};
      items.push({
        kind: 'rule', name: g.name, module: g.module || 'main',
        file: span.file || null, line: span.line || null, col: span.col || null,
        summary: `${g.rules.length} 条规则 · arity ${g.arity}`,
      });
    }
    for (const c of model.constraints) {
      const span = c.span || {};
      items.push({
        kind: 'constraint', name: c.name, module: c.module || 'main',
        file: span.file || null, line: span.line || null, col: span.col || null,
        summary: `${c.body.length} 个目标`,
      });
    }
    for (const op of Object.values(model.operations)) {
      const span = op.span || {};
      items.push({
        kind: 'operation', name: op.name, module: op.module || 'main',
        file: span.file || null, line: span.line || null, col: span.col || null,
        summary: `(${op.params.map(p => p.name + ':' + p.type).join(', ')})`,
      });
    }
    for (const cmd of Object.values(model.commands)) {
      const span = cmd.span || {};
      items.push({
        kind: 'command', name: cmd.name, module: cmd.module || 'main',
        file: span.file || null, line: span.line || null, col: span.col || null,
        summary: `-> ${cmd.operation}`,
      });
    }
    for (const v of Object.values(model.views || {})) {
      const span = v.span || {};
      items.push({
        kind: 'view', name: v.name, module: v.module || 'main',
        file: span.file || null, line: span.line || null, col: span.col || null,
        summary: `${v.columns.length} 列 · ${v.recursive ? '递归视图' : '视图'}`,
      });
    }
    return sortByFields(items, ['kind', 'module', 'name']);
  }

  _findObject(model, kind, name) {
    if (typeof kind !== 'string' || typeof name !== 'string') {
      throw hostErr('E_ARG_MISSING', 'kind 与 name 必填');
    }
    if (kind === 'type') {
      const t = model.types[name];
      if (!t || t.kind !== 'entity') throw hostErr('E_SEM_UNDEFINED', `未找到类型: ${name}`);
      return { kind, name };
    }
    if (kind === 'enum') {
      const t = model.types[name];
      if (!t || t.kind !== 'enum') throw hostErr('E_SEM_UNDEFINED', `未找到枚举: ${name}`);
      return { kind, name, values: t.values.slice() };
    }
    if (kind === 'table' || kind === 'save-table') {
      const t = model.tables[name];
      if (!t) throw hostErr('E_SEM_UNDEFINED', `未找到表: ${name}`);
      const expect = t.storage === 'save' ? 'save-table' : 'table';
      if (kind !== expect) throw hostErr('E_SEM_UNDEFINED', `对象 ${name} 的 kind 是 ${expect}`);
      const out = {
        kind, name, module: t.module || 'main', storage: t.storage,
        columns: t.columns.map(c => ({ name: c.name, type: c.type })),
        keys: t.keyColumns.slice(), span: t.span || null,
      };
      // R5-2：0.4 表可见性谓词元数据（仅声明了 VISIBLE WHEN 的表附加；不含行数据）
      if (t.visibleWhen) out.visibleWhen = exprText(t.visibleWhen);
      return out;
    }
    if (kind === 'rule') {
      const g = model.ruleGroups[name];
      if (!g) throw hostErr('E_SEM_UNDEFINED', `未找到规则关系: ${name}`);
      return {
        kind, name, module: g.module || 'main',
        columns: g.columns.map(c => ({ name: c.name, type: c.type })),
        dependsOn: (model.depGraph.rules[name] || []).slice(),
        ruleCount: g.rules.length,
        rules: g.rules.map(r => ({ id: r.id, stratum: r.stratum, head: `${r.name}(${r.headArgs.join(', ')})` })),
        span: (g.rules[0] && g.rules[0].span) || null,
      };
    }
    if (kind === 'view') {
      const v = model.views[name];
      if (!v) throw hostErr('E_SEM_UNDEFINED', `未找到视图: ${name}`);
      return {
        kind, name, module: v.module || 'main',
        columns: v.columns.map(c => ({ name: c.name, type: c.type })),
        definition: v.definition,
        dependsOn: ((model.depGraph && model.depGraph.views && model.depGraph.views[name]) || []).slice(),
        recursive: Boolean(v.recursive),
        span: v.span || null,
      };
    }
    if (kind === 'constraint') {
      const c = model.constraints.find(x => x.name === name);
      if (!c) throw hostErr('E_SEM_UNDEFINED', `未找到约束: ${name}`);
      return { kind, name, module: c.module || 'main', goalCount: c.body.length, span: c.span || null };
    }
    if (kind === 'operation') {
      const op = model.operations[name];
      if (!op) throw hostErr('E_SEM_UNDEFINED', `未找到操作: ${name}`);
      return {
        kind, name, module: op.module || 'main',
        params: op.params.map(p => ({ name: p.name, type: p.type })),
        requiresRefs: op.requiresRefs.slice(),
        where: op.where.map(w => ({ name: w.name, type: w.type })),
        effects: op.effects.map(e => ({ op: e.op, table: e.table })),
        span: op.span || null,
      };
    }
    if (kind === 'command') {
      const cmd = model.commands[name];
      if (!cmd) throw hostErr('E_SEM_UNDEFINED', `未找到命令: ${name}`);
      return {
        kind, name, module: cmd.module || 'main',
        params: cmd.params.map(p => ({ name: p.name, type: p.type })),
        operation: cmd.operation,
        span: cmd.span || null,
      };
    }
    throw hostErr('E_SEM_UNDEFINED', `不支持的对象 kind: ${kind}`);
  }

  // ---------- workspace ----------
  'workspace.validate'(input) {
    try {
      assertEvalLimitInput(input);
      if (input.workspaceId && !input.systemPaths) {
        const ws = this._getWorkspace(input);
        return this._ok({ valid: true, diagnostics: [], summary: this._summary(ws.model) }, {
          revision: ws.runtime.revision, workspaceId: ws.id,
        });
      }
      try {
        const { model } = this._loadFromInput(input, 'load');
        // 与 workspace.open 同口径透传 evalLimit（发散递归视图等应在 validate 阶段同样报 E_EVAL_LIMIT）
        const rt = new Runtime(model, { seed: 0, instanceId: 'validate', evalLimit: input.evalLimit });
        checkRuntimeInvariant(model, rt, 'E_CONTENT_INVARIANT', 'load');
        return this._ok({
          valid: true,
          diagnostics: [],
          summary: this._summary(model),
        }, { revision: 0, workspaceId: null });
      } catch (e) {
        if (e instanceof ChalkError) {
          const phase = e.phase || 'load';
          const diag = {
            severity: 'error', code: e.code, message: e.message,
            file: e.file || null, line: e.line == null ? null : e.line, col: e.col == null ? null : e.col,
            related: e.related || [], phase,
          };
          return {
            ok: false, kind: 'error', code: e.code, message: e.message,
            data: { valid: false, diagnostics: [diag], summary: null },
            revision: 0, workspaceId: null, phase,
            truncated: false, nextCursor: null, citations: [],
            diagnostics: [diag], apiVersion: API_VERSION,
          };
        }
        return this._err(e, 'load', null, 0);
      }
    } catch (e) {
      return this._err(e, 'load', input && input.workspaceId || null, 0);
    }
  }

  'workspace.open'(input) {
    try {
      assertEvalLimitInput(input);
      // open 只在内存创建会话；只读 Host 也允许打开以做 validate/query/dryRun/replay。
      if (input.savePath && input.newInstance === true) {
        throw new ChalkError('E_ARG_TYPE', 'savePath 与 newInstance=true 不能同时使用', { phase: 'load' });
      }
      const { model, systemRel, contentRel } = this._loadFromInput(input, 'load');
      const seed = input.seed == null ? 0 : input.seed;
      if (!Number.isSafeInteger(seed)) throw new ChalkError('E_ARG_TYPE', 'seed 必须为安全整数', { phase: 'load' });
      const workspaceId = `ws_${++this.wsSeq}`;
      const instanceId = `inst_${++this.instSeq}`;
      let runtime;
      let saveSummary = null;
      if (input.savePath) {
        let sp, text, saveObj;
        try {
          sp = this._resolveReadPath(input.savePath);
          text = fs.readFileSync(sp.abs, 'utf8');
          saveObj = parseSave(text);
          validateSave(model, saveObj, {
            systemVersion: model.systemVersion, evalLimit: input.evalLimit, schemaVersion: this.schemaVersion,
          });
        } catch (e) {
          if (e instanceof ChalkError) {
            throw new ChalkError(e.code, e.message, {
              file: e.file, line: e.line, col: e.col, phase: 'load', data: e.data,
            });
          }
          throw e;
        }
        runtime = makeRuntimeFromSave(model, saveObj, {
          workspaceId, instanceId, evalLimit: input.evalLimit,
        });
        saveSummary = {
          savePath: sp.rel, revision: saveObj.revision, checksum: saveObj.checksum,
          actionLogCount: saveObj.actionLog.length, schemaVersion: saveSchemaVersion(saveObj),
        };
      } else {
        runtime = new Runtime(model, {
          seed, workspaceId, instanceId, evalLimit: input.evalLimit, schemaVersion: this.schemaVersion,
        });
        checkRuntimeInvariant(model, runtime, 'E_CONTENT_INVARIANT', 'load');
      }
      const ws = {
        id: workspaceId, hostId: this.hostId, model, runtime, busy: false,
        systemPaths: [systemRel], contentPaths: contentRel ? [contentRel] : [],
        modules: (model.modules || []).map(m => ({ name: m.name, file: m.file, entry: Boolean(m.entry) })),
        createdAt: null,
      };
      this.workspaces.set(workspaceId, ws);
      return this._ok({
        workspaceId,
        instanceId,
        revision: runtime.revision,
        system: { systemVersion: model.systemVersion, languageVersion: model.languageVersion },
        contentPack: model.contentPack ? { name: model.contentPack.name, version: model.contentPack.version } : null,
        saveSummary,
        evalLimit: runtime.evalLimit,
        schemaVersion: this.schemaVersion,
      }, { revision: runtime.revision, workspaceId });
    } catch (e) {
      return this._err(e, 'load', null, 0);
    }
  }

  'workspace.close'(input) {
    try {
      const ws = this._getWorkspace(input);
      const rev = ws.runtime.revision;
      this.workspaces.delete(ws.id);
      return this._ok({}, { revision: rev, workspaceId: ws.id });
    } catch (e) {
      return this._err(e, 'host', input && input.workspaceId || null, 0);
    }
  }

  'workspace.list'() {
    try {
      const workspaces = [];
      for (const ws of this.workspaces.values()) {
        workspaces.push({
          workspaceId: ws.id,
          revision: ws.runtime.revision,
          systemFile: ws.systemPaths[0] || null,
          contentFile: ws.contentPaths[0] || null,
          modules: (ws.modules || []).map(m => ({ name: m.name, file: m.file, entry: Boolean(m.entry) })),
          summary: this._summary(ws.model),
        });
      }
      return this._ok({ workspaces }, { revision: 0 });
    } catch (e) {
      return this._err(e, 'host', null, 0);
    }
  }

  /** R4：读取已装载模块源码（经沙箱，不暴露任意文件路径）。 */
  'workspace.source'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (input.module !== undefined && input.module !== null && typeof input.module !== 'string') {
        throw hostErr('E_ARG_TYPE', 'module 必须为字符串', 'query');
      }
      const mods = ws.modules || [];
      let mod = null;
      if (input.module == null || input.module === '') {
        mod = mods.find(m => m.entry) || mods[0] || null;
      } else {
        mod = mods.find(m => m.name === input.module) || null;
        if (!mod) throw hostErr('E_ARG_TYPE', `未知模块: ${input.module}`, 'query');
      }
      if (!mod) throw hostErr('E_ARG_TYPE', '工作区没有可读模块', 'query');
      const sp = this._resolveReadPath(mod.file);
      const source = fs.readFileSync(sp.abs, 'utf8');
      return this._ok({ module: mod.name, file: mod.file, entry: Boolean(mod.entry), source }, {
        revision: ws.runtime.revision, workspaceId: ws.id,
      });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  // ---------- objects ----------
  'objects.list'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      let items = this._objects(ws.model);
      if (input.kinds != null) {
        if (!Array.isArray(input.kinds)) throw hostErr('E_ARG_TYPE', 'kinds 必须是数组');
        const set = new Set(input.kinds);
        items = items.filter(x => set.has(x.kind));
      }
      if (input.filter != null) {
        if (typeof input.filter !== 'string') throw hostErr('E_ARG_TYPE', 'filter 必须为字符串');
        const q = input.filter.toLowerCase();
        items = items.filter(x => x.name.toLowerCase().includes(q) || x.kind.toLowerCase().includes(q));
      }
      const pg = paginate(items, ws, input, this.maxLimit);
      return this._ok({ items: pg.page, total: pg.total }, {
        revision: ws.runtime.revision, workspaceId: ws.id,
        truncated: pg.truncated, nextCursor: pg.nextCursor,
      });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'objects.describe'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      // R5/R5-2：配置可见性（宿主策略或模型 VISIBLE WHEN）后，对象元数据出口同样要求视角；
      // 策略列校验 fail-closed（A2-F-3：与 table.read 等受约束出口一致）
      this._resolveViewer(input, true, ws);
      this._visibilitySpec(ws);
      const data = this._findObject(ws.model, input.kind, input.name);
      return this._ok(data, { revision: ws.runtime.revision, workspaceId: ws.id });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  // ---------- table.read ----------
  _filterRows(rows, columns, filter, model) {
    const idx = new Map(columns.map((c, i) => [c.name, i]));
    const isNumType = (t) => t === 'Int' || t === 'Float';
    const colType = (name) => {
      if (!idx.has(name)) throw hostErr('E_ARG_TYPE', `未知列: ${name}`);
      return columns[idx.get(name)].type;
    };
    const evalLeaf = (leaf, row) => {
      if (!leaf || typeof leaf !== 'object' || Array.isArray(leaf)) throw hostErr('E_ARG_TYPE', 'filter 谓词非法');
      const ci = idx.get(leaf.column);
      if (ci === undefined) throw hostErr('E_ARG_TYPE', `未知列: ${leaf.column}`);
      const type = columns[ci].type;
      const op = leaf.op;
      const v = row[ci];
      if (op === 'IN') {
        if (!Array.isArray(leaf.value)) throw hostErr('E_ARG_TYPE', 'IN 需要数组值');
        for (const x of leaf.value) {
          if (!valueMatchesType(x, type, model)) throw hostErr('E_ARG_TYPE', `IN 值类型不是 ${type}`);
        }
        return leaf.value.some(x => valuesEqual(v, x));
      }
      if (!['=', '<>', '<', '<=', '>', '>='].includes(op)) {
        throw hostErr('E_ARG_TYPE', `不支持的比较运算符: ${op}`);
      }
      if (!valueMatchesType(leaf.value, type, model)) throw hostErr('E_ARG_TYPE', `比较值类型不是 ${type}`);
      if (op !== '=' && op !== '<>' && !isNumType(type)) {
        throw hostErr('E_ARG_TYPE', `大小比较需要数值列: ${leaf.column} (${type})`);
      }
      const w = leaf.value;
      if (op === '=') return valuesEqual(v, w);
      if (op === '<>') return !valuesEqual(v, w);
      const c = compareValues(v, w);
      if (op === '<') return c < 0;
      if (op === '<=') return c <= 0;
      if (op === '>') return c > 0;
      return c >= 0;
    };
    const evalF = (f, row) => {
      if (f == null) return true;
      if (typeof f !== 'object' || Array.isArray(f)) throw hostErr('E_ARG_TYPE', 'filter 必须是对象');
      if (Array.isArray(f.and)) return f.and.every(x => evalF(x, row));
      if (Array.isArray(f.or)) return f.or.some(x => evalF(x, row));
      return evalLeaf(f, row);
    };
    if (filter == null) return rows;
    // 预检（即使 0 行也报非法 filter）：组合形状 → 叶字段齐全（点名字段）→ 列存在 → 运算符 → 值类型
    const precheck = (f) => {
      if (f == null) return;
      if (typeof f !== 'object' || Array.isArray(f)) throw hostErr('E_ARG_TYPE', 'filter 必须是对象');
      if (Object.prototype.hasOwnProperty.call(f, 'and')) {
        if (!Array.isArray(f.and)) throw hostErr('E_ARG_TYPE', 'filter.and 必须是数组');
        f.and.forEach(precheck);
        return;
      }
      if (Object.prototype.hasOwnProperty.call(f, 'or')) {
        if (!Array.isArray(f.or)) throw hostErr('E_ARG_TYPE', 'filter.or 必须是数组');
        f.or.forEach(precheck);
        return;
      }
      // 叶缺字段：点名缺失字段 + 给合法形状示例（不再落成「未知列: undefined」）
      for (const k of ['column', 'op', 'value']) {
        if (!Object.prototype.hasOwnProperty.call(f, k) || f[k] === undefined) {
          throw hostErr('E_ARG_TYPE', `filter 谓词缺字段: ${k}（应为 {"column":"owner","op":"=","value":2}）`);
        }
      }
      if (typeof f.column !== 'string' || !f.column) throw hostErr('E_ARG_TYPE', 'filter.column 必须为非空字符串');
      if (typeof f.op !== 'string' || !f.op) throw hostErr('E_ARG_TYPE', 'filter.op 必须为非空字符串');
      if (!idx.has(f.column)) throw hostErr('E_ARG_TYPE', `未知列: ${f.column}`);
      const t = colType(f.column);
      if (f.op === 'IN') {
        if (!Array.isArray(f.value)) throw hostErr('E_ARG_TYPE', 'IN 需要数组值');
        for (const x of f.value) if (!valueMatchesType(x, t, model)) throw hostErr('E_ARG_TYPE', `IN 值类型不是 ${t}`);
      } else if (['=', '<>', '<', '<=', '>', '>='].includes(f.op)) {
        if (!valueMatchesType(f.value, t, model)) throw hostErr('E_ARG_TYPE', `比较值类型不是 ${t}`);
        if (f.op !== '=' && f.op !== '<>' && !isNumType(t)) {
          throw hostErr('E_ARG_TYPE', `大小比较需要数值列: ${f.column} (${t})`);
        }
      } else {
        throw hostErr('E_ARG_TYPE', `不支持的比较运算符: ${f.op}`);
      }
    };
    precheck(filter);
    return rows.filter(r => evalF(filter, r));
  }

  'table.read'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (typeof input.name !== 'string' || !input.name) throw hostErr('E_ARG_MISSING', '缺少 name');
      const viewer = this._resolveViewer(input, true, ws);
      const view = this._readView(ws, viewer);
      const raw = view.readTable(input.name);
      if (!raw.ok) return this._wrapRaw(raw, ws, 'query');
      let columns = raw.data.columns.slice();
      let rows = raw.data.rows.map(r => r.slice());
      // filter
      if (input.filter != null) rows = this._filterRows(rows, columns, input.filter, ws.model);
      // orderBy
      if (input.orderBy != null) {
        if (!Array.isArray(input.orderBy)) throw hostErr('E_ARG_TYPE', 'orderBy 必须是数组');
        const idx = new Map(columns.map((c, i) => [c.name, i]));
        const specs = input.orderBy.map(o => {
          if (!o || typeof o !== 'object' || typeof o.column !== 'string' || !idx.has(o.column)) {
            throw hostErr('E_ARG_TYPE', `orderBy 列非法: ${o && o.column}`);
          }
          const dir = (o.dir == null ? 'asc' : String(o.dir).toLowerCase());
          if (dir !== 'asc' && dir !== 'desc') throw hostErr('E_ARG_TYPE', 'orderBy.dir 只能是 asc/desc');
          return { ci: idx.get(o.column), desc: dir === 'desc' };
        });
        rows = rows.map((r, i) => ({ r, i })).sort((a, b) => {
          for (const s of specs) {
            let c = compareValues(a.r[s.ci], b.r[s.ci]);
            if (s.desc) c = -c;
            if (c !== 0) return c;
          }
          return a.i - b.i;
        }).map(x => x.r);
      }
      // projection
      if (input.columns != null) {
        if (!Array.isArray(input.columns)) throw hostErr('E_ARG_TYPE', 'columns 必须是数组');
        const idx = new Map(columns.map((c, i) => [c.name, i]));
        const keep = input.columns.map(n => {
          if (!idx.has(n)) throw hostErr('E_ARG_TYPE', `未知列: ${n}`);
          return idx.get(n);
        });
        columns = keep.map(i => columns[i]);
        rows = rows.map(r => keep.map(i => r[i]));
      }
      const pg = paginate(rows, ws, input, this.maxLimit);
      return this._ok({
        name: input.name, kind: raw.data.kind, columns,
        rows: pg.page, rowCount: pg.page.length, total: pg.total,
        revision: ws.runtime.revision,
      }, {
        revision: ws.runtime.revision, workspaceId: ws.id,
        truncated: pg.truncated, nextCursor: pg.nextCursor,
      });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  // ---------- query ----------
  'query.run'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (typeof input.query !== 'string' || !input.query.trim()) throw hostErr('E_ARG_MISSING', '缺少 query');
      let ast;
      try {
        ast = parseQuery(input.query, '<query>');
        analyzeQuery(ast, ws.model);
      } catch (e) {
        if (e instanceof ChalkError) {
          throw new ChalkError(e.code, e.message, {
            file: e.file, line: e.line, col: e.col, phase: 'query', data: e.data,
          });
        }
        throw e;
      }
      const qStart = Date.now();
      const viewer = this._resolveViewer(input, true, ws);
      const view = this._readView(ws, viewer);
      const raw = view.query(ast);
      const elapsedMs = Math.max(0, Date.now() - qStart);
      if (!raw.ok) return this._wrapRaw(raw, ws, 'query');
      const allRows = raw.data.rows;
      const pg = paginate(allRows, ws, input, this.maxLimit);
      return this._ok({
        columns: raw.data.columns,
        rows: pg.page,
        rowCount: pg.page.length,
        total: pg.total,
        truncated: pg.truncated,
        nextCursor: pg.nextCursor,
        revision: ws.runtime.revision,
        elapsedMs,
      }, {
        revision: ws.runtime.revision, workspaceId: ws.id,
        truncated: pg.truncated, nextCursor: pg.nextCursor,
      });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  // ---------- command ----------
  'command.dryRun'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      const raw = ws.runtime.dryRun({ command: input.command, args: input.args });
      if (raw.ok) {
        return this._ok({
          available: true,
          status: 'available',
          command: raw.data.command,
          operation: raw.data.operation,
          bindings: raw.data.bindings,
          wouldDrawRng: raw.data.wouldDrawRng === true,
        }, { revision: ws.runtime.revision, workspaceId: ws.id });
      }
      if (raw.kind === 'unavailable') {
        return this._wrapRaw({
          ok: false, kind: 'unavailable', code: 'UNAVAILABLE', message: raw.message,
          data: Object.assign({ available: false }, raw.data),
          revision: ws.runtime.revision, phase: 'command',
        }, ws, 'command');
      }
      return this._wrapRaw(raw, ws, 'command');
    } catch (e) {
      return this._err(e, 'command', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'command.execute'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (!this.allowWrite) throw hostErr('E_PERMISSION_DENIED', '当前 Host 禁止写操作');
      const approvalId = this._validateApprovalId(input);
      if (ws.busy) throw hostErr('E_HOST_CONCURRENT_WRITE', '实例正有写操作进行中');
      ws.busy = true;
      try {
        const raw = ws.runtime.execute({
          command: input.command,
          args: input.args,
          expectedRevision: input.expectedRevision,
          requestId: input.requestId,
        });
        if (raw.ok) {
          const data = { result: raw.data };
          if (approvalId) data.approvalId = approvalId;
          return this._wrapRaw({
            ok: true, kind: null, code: null, message: null,
            data,
            revision: raw.revision, phase: null,
          }, ws, 'command');
        }
        return this._wrapRaw(raw, ws, 'command');
      } finally {
        ws.busy = false;
      }
    } catch (e) {
      return this._err(e, 'command', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'analyze.explainUnavailable'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      const raw = ws.runtime.explainUnavailable({ command: input.command, args: input.args });
      return this._wrapRaw(raw, ws, 'command');
    } catch (e) {
      return this._err(e, 'command', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'analyze.impact'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (typeof input.target !== 'string' || !input.target) throw hostErr('E_ARG_MISSING', '缺少 target');
      if (input.queries !== undefined && input.queries !== null) {
        if (!Array.isArray(input.queries)) throw hostErr('E_ARG_TYPE', 'queries 必须是字符串数组');
        if (input.queries.length > 20) throw hostErr('E_ARG_TYPE', 'queries 最多 20 条');
        for (const q of input.queries) if (typeof q !== 'string') throw hostErr('E_ARG_TYPE', 'queries 必须是字符串数组');
      }
      const data = computeImpact(ws.model, input.target, input.queries || undefined);
      return this._ok(data, { revision: ws.runtime.revision, workspaceId: ws.id });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  // ---------- save ----------
  'save.save'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      // R5：save.save 为写出口，存档永不裁剪（写入全量）；接受并校验可选 viewer，但不改变写入内容
      this._resolveViewer(input, false, ws);
      if (!this.allowWrite) throw hostErr('E_PERMISSION_DENIED', '当前 Host 禁止写操作');
      const approvalId = this._validateApprovalId(input);
      // 写参数
      if (typeof input.requestId !== 'string' || !input.requestId) {
        throw new ChalkError('E_ARG_MISSING', 'save.save 必须提供 requestId', { phase: 'save' });
      }
      const ck = `${ws.id}|${ws.runtime.instanceId}|${ws.runtime.revision}|save.save|${input.requestId}`;
      const targetRaw = input.savePath || input.file || (input.name ? `saves/${input.name}` : null);
      const fp = canonicalStringify({
        savePath: targetRaw,
        expectedRevision: input.expectedRevision == null ? null : input.expectedRevision,
        approvalId: approvalId == null ? null : approvalId,
      });
      if (this.saveCache.has(ck)) {
        const hit = this.saveCache.get(ck);
        if (hit.fp !== fp) {
          throw hostErr('E_HOST_DUPLICATE_REQUEST', `同一 requestId 的 save.save 参数不一致: ${input.requestId}`, 'save', { requestId: input.requestId });
        }
        return deepClone(hit.env);
      }
      if (input.expectedRevision == null) {
        throw new ChalkError('E_ARG_MISSING', 'save.save 必须提供 expectedRevision', { phase: 'save' });
      }
      if (!Number.isSafeInteger(input.expectedRevision)) {
        throw new ChalkError('E_ARG_TYPE', 'expectedRevision 必须为整数', { phase: 'save' });
      }
      if (input.expectedRevision !== ws.runtime.revision) {
        throw new ChalkError('E_STALE_REVISION', `expectedRevision=${input.expectedRevision}，当前 revision=${ws.runtime.revision}`, {
          phase: 'save', data: { expectedRevision: input.expectedRevision, currentRevision: ws.runtime.revision },
        });
      }
      if (ws.busy) throw hostErr('E_HOST_CONCURRENT_WRITE', '实例正有写操作进行中');
      ws.busy = true;
      try {
        const save = buildSave(ws.model, ws.runtime);
        const text = serializeSave(save);
        let targetPath = input.savePath || input.file || (input.name ? `saves/${input.name}` : `saves/${ws.id}-r${ws.runtime.revision}.save.json`);
        const out = this._resolveOutputPath(targetPath);
        const tmp = out.abs + `.tmp-${process.pid}`;
        try {
          fs.writeFileSync(tmp, text, 'utf8');
          fs.renameSync(tmp, out.abs);
        } catch (e) {
          try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
          throw new ChalkError('E_INTERNAL', '写入存档失败', { phase: 'save' });
        }
        const env = this._ok(Object.assign({
          saveId: out.rel,
          savePath: out.rel,
          checksum: save.checksum,
          revision: ws.runtime.revision,
          formatVersion: save.formatVersion,
        }, approvalId ? { approvalId } : {}), { revision: ws.runtime.revision, workspaceId: ws.id });
        this.saveCache.set(ck, { fp, env: deepClone(env) });
        return env;
      } finally {
        ws.busy = false;
      }
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'save.load'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (!this.allowWrite) throw hostErr('E_PERMISSION_DENIED', '当前 Host 禁止写操作');
      const approvalId = this._validateApprovalId(input);
      const viewer = this._resolveViewer(input, true, ws);
      if (typeof input.requestId !== 'string' || !input.requestId) {
        throw new ChalkError('E_ARG_MISSING', 'save.load 必须提供 requestId', { phase: 'save' });
      }
      const p = input.savePath || input.saveId || input.file;
      const fp = canonicalStringify({
        savePath: p == null ? null : p,
        expectedRevision: input.expectedRevision == null ? null : input.expectedRevision,
        approvalId: approvalId == null ? null : approvalId,
        viewer: viewer === undefined ? null : viewer,
      });
      const lk = `${ws.id}|save.load|${input.requestId}`;
      if (this.loadCache.has(lk)) {
        const hit = this.loadCache.get(lk);
        if (hit.fp !== fp) {
          throw hostErr('E_HOST_DUPLICATE_REQUEST', `同一 requestId 的 save.load 参数不一致: ${input.requestId}`, 'save', { requestId: input.requestId });
        }
        // 只有当前实例仍是该次 load 的结果时才视为重试；否则状态已前进，按新请求处理
        if (ws.runtime.instanceId === hit.instanceAfter) return deepClone(hit.env);
      }
      if (input.expectedRevision == null) {
        throw new ChalkError('E_ARG_MISSING', 'save.load 必须提供 expectedRevision', { phase: 'save' });
      }
      if (!Number.isSafeInteger(input.expectedRevision)) {
        throw new ChalkError('E_ARG_TYPE', 'expectedRevision 必须为整数', { phase: 'save' });
      }
      if (input.expectedRevision !== ws.runtime.revision) {
        throw new ChalkError('E_STALE_REVISION', `expectedRevision=${input.expectedRevision}，当前 revision=${ws.runtime.revision}`, {
          phase: 'save', data: { expectedRevision: input.expectedRevision, currentRevision: ws.runtime.revision },
        });
      }
      if (ws.busy) throw hostErr('E_HOST_CONCURRENT_WRITE', '实例正有写操作进行中');
      ws.busy = true;
      try {
        if (typeof p !== 'string' || !p) throw new ChalkError('E_ARG_MISSING', 'save.load 需要 savePath', { phase: 'save' });
        const sp = this._resolveReadPath(p);
        const text = fs.readFileSync(sp.abs, 'utf8');
        let saveObj;
        try {
          saveObj = parseSave(text);
          validateSave(ws.model, saveObj, {
            systemVersion: ws.model.systemVersion, evalLimit: ws.runtime.evalLimit, schemaVersion: this.schemaVersion,
          });
        } catch (e) {
          if (e instanceof ChalkError) {
            throw new ChalkError(e.code, e.message, {
              file: e.file, line: e.line, col: e.col, phase: 'save', data: e.data,
            });
          }
          throw e;
        }
        const instanceId = `inst_${++this.instSeq}`;
        const runtime = makeRuntimeFromSave(ws.model, saveObj, {
          workspaceId: ws.id, instanceId, evalLimit: ws.runtime.evalLimit,
        });
        ws.runtime = runtime;
        // R5：运行时仍全量（重放/命令不受视角影响）；返回的 summary.tables 计数按视角过滤
        const tableCounts = this._visibleCounts(ws, saveObj.tables, viewer);
        const env = this._ok(Object.assign({
          instanceId,
          revision: runtime.revision,
          saveId: sp.rel,
          summary: {
            tables: tableCounts,
            actionLogCount: saveObj.actionLog.length,
            contentPack: saveObj.contentPack,
            systemVersion: saveObj.systemVersion,
          },
        }, approvalId ? { approvalId } : {}), { revision: runtime.revision, workspaceId: ws.id });
        this.loadCache.set(lk, { fp, instanceAfter: instanceId, env: deepClone(env) });
        return env;
      } finally {
        ws.busy = false;
      }
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'save.replay'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      const p = input.savePath || input.saveId || input.file;
      if (typeof p !== 'string' || !p) throw new ChalkError('E_ARG_MISSING', 'save.replay 需要 savePath', { phase: 'save' });
      const sp = this._resolveReadPath(p);
      const text = fs.readFileSync(sp.abs, 'utf8');
      let saveObj;
      try {
        saveObj = parseSave(text);
        validateSave(ws.model, saveObj, {
          systemVersion: ws.model.systemVersion, evalLimit: ws.runtime.evalLimit, schemaVersion: this.schemaVersion,
        });
      } catch (e) {
        if (e instanceof ChalkError) {
          throw new ChalkError(e.code, e.message, {
            file: e.file, line: e.line, col: e.col, phase: 'save', data: e.data,
          });
        }
        throw e;
      }
      const raw = replaySave(ws.model, saveObj, {
        workspaceId: ws.id,
        instanceId: `replay_${ws.runtime.instanceId}`,
        evalLimit: ws.runtime.evalLimit,
      });
      if (raw.ok) {
        return this._ok(raw.data, { revision: ws.runtime.revision, workspaceId: ws.id });
      }
      const phase = raw.phase || 'save';
      return {
        ok: false, kind: 'error', code: raw.code, message: raw.message,
        data: Object.assign({ saveId: sp.rel }, raw.data || {}),
        revision: ws.runtime.revision, workspaceId: ws.id, phase,
        truncated: false, nextCursor: null, citations: [],
        diagnostics: [{
          severity: 'error', code: raw.code, message: raw.message,
          file: null, line: null, col: null, related: [], phase,
        }],
        apiVersion: API_VERSION,
      };
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  // ---------- R4 只追加方法（ADR-0017） ----------
  'analyze.prove'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (typeof input.relation !== 'string' || !input.relation) throw hostErr('E_ARG_MISSING', '缺少 relation');
      if (!Array.isArray(input.tuple)) throw hostErr('E_ARG_TYPE', 'tuple 必须是数组');
      let limit = input.limit == null ? 200 : input.limit;
      if (!Number.isInteger(limit) || limit <= 0 || limit > 2000) {
        throw hostErr('E_ARG_TYPE', 'limit 必须是 1..2000 的整数');
      }
      const offset = decodeCursor(ws, input.cursor);
      if (offset > 0) limit = Math.min(2000, limit + offset);
      const { model, runtime } = ws;
      const arity = relationArity(model, input.relation);
      if (arity == null) throw hostErr('E_SEM_UNDEFINED', `未定义关系: ${input.relation}`);
      if (input.tuple.length !== arity) {
        throw hostErr('E_ARG_TYPE', `tuple 元数 ${input.tuple.length} 与关系 ${input.relation} 元数 ${arity} 不一致`);
      }
      let colTypes = null;
      if (model.tables[input.relation]) colTypes = model.tables[input.relation].columns.map(c => c.type);
      else if (model.views && model.views[input.relation]) colTypes = model.views[input.relation].columns.map(c => c.type);
      else if (model.ruleGroups[input.relation]) colTypes = model.ruleGroups[input.relation].columns.map(c => c.type);
      if (colTypes) {
        for (let i = 0; i < arity; i++) {
          const t = colTypes[i];
          if (t == null) continue;
          if (!valueMatchesType(input.tuple[i], t, model)) {
            throw hostErr('E_ARG_TYPE', `tuple[${i}] 类型不是 ${t}`);
          }
        }
      }
      const proveView = this._readView(ws, this._resolveViewer(input, true, ws));
      const res = proveTuple({
        model,
        staticTables: proveView.staticTables,
        saveTables: proveView.saveTables,
        relation: input.relation,
        tuple: input.tuple,
        limit,
        evalLimit: runtime.evalLimit,
        actor: proveView.actor,
      });
      // 仅当本页确实比续页起点多展开了节点才返回游标，避免同游标自环永不收敛
      const nextCursor = (res.truncated && res.nodes > offset) ? encodeCursor(ws, res.nodes) : null;
      return this._ok({
        proven: res.proven,
        relation: input.relation,
        tuple: input.tuple.slice(),
        proof: res.proof,
        nodes: res.nodes,
        truncated: res.truncated,
        nextCursor,
      }, {
        revision: runtime.revision, workspaceId: ws.id,
        truncated: res.truncated, nextCursor,
      });
    } catch (e) {
      return this._err(e, 'query', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'save.list'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      const rootLex = path.resolve(this.rootDir);
      const dirAbs = this._saveDirAbs();
      const items = [];
      if (fs.existsSync(dirAbs)) {
        const realRoot = fs.realpathSync(rootLex);
        const realDir = fs.realpathSync(dirAbs);
        if (!isInside(realRoot, realDir)) {
          throw hostErr('E_HOST_PATH_OUTSIDE_WORKSPACE', `saveDir 越出工作区: ${this.saveDir}`);
        }
        const entries = fs.readdirSync(realDir, { withFileTypes: true })
          .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        for (const ent of entries) {
          if (!ent.isFile()) continue;
          if (ent.name.startsWith('.') || ent.name.includes('.tmp-')) continue;
          const abs = path.join(realDir, ent.name);
          let sizeBytes = 0;
          try { sizeBytes = fs.statSync(abs).size; } catch (_) { sizeBytes = 0; }
          const saveId = path.relative(realRoot, abs).split(path.sep).join('/');
          const item = {
            saveId, name: ent.name, formatVersion: null, schemaVersion: null, systemVersion: null,
            contentPack: null, revision: null, checksum: null, actionLogCount: 0, sizeBytes, valid: false,
          };
          try {
            const obj = parseSave(fs.readFileSync(abs, 'utf8'));
            const meta = this._saveMetadata(obj);
            item.formatVersion = meta.formatVersion == null ? null : meta.formatVersion;
            item.schemaVersion = meta.schemaVersion;
            item.systemVersion = meta.systemVersion == null ? null : meta.systemVersion;
            item.contentPack = meta.contentPack || null;
            item.revision = meta.revision == null ? null : meta.revision;
            item.checksum = meta.checksum == null ? null : meta.checksum;
            item.actionLogCount = meta.actionLogCount;
            try {
              validateSave(ws.model, obj, {
                systemVersion: ws.model.systemVersion, evalLimit: ws.runtime.evalLimit, schemaVersion: this.schemaVersion,
              });
              item.valid = true;
            } catch (e) {
              if (e instanceof ChalkError) item.error = { code: e.code, message: e.message };
              else throw e;
            }
          } catch (e) {
            if (e instanceof ChalkError) item.error = { code: e.code, message: e.message };
            else item.error = { code: 'E_INTERNAL', message: '内部错误' };
          }
          items.push(item);
        }
      }
      items.sort((a, b) => (a.saveId < b.saveId ? -1 : a.saveId > b.saveId ? 1 : 0));
      const pg = paginate(items, ws, input, this.maxLimit);
      return this._ok({ saves: pg.page, total: pg.total }, {
        revision: ws.runtime.revision, workspaceId: ws.id,
        truncated: pg.truncated, nextCursor: pg.nextCursor,
      });
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'save.inspect'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      const viewer = this._resolveViewer(input, true, ws);
      const sp = this._resolveSaveRef(input);
      const obj = parseSave(fs.readFileSync(sp.abs, 'utf8'));
      validateSaveEnvelope(obj);
      // A3-P2-01：模型契约校验——存档含非存档表或未知表时按契约拒绝，不泄露行数。
      // 与 validateSave 同序：schemaVersion 不一致的旧档属「待迁移」，由 save.verify / save.migrate 处理，
      // inspect 仍需回报其 schemaVersion 与计数（迁移测试与迁移前预览依赖此行为）。
      const expectedSchema = this.schemaVersion == null ? DEFAULT_SCHEMA_VERSION : this.schemaVersion;
      if (saveSchemaVersion(obj) === expectedSchema) {
        const saveNames = new Set(Object.keys(ws.model.tables || {}).filter(n => ws.model.tables[n].storage === 'save'));
        for (const name of Object.keys(obj.tables || {})) {
          if (!saveNames.has(name)) throw hostErr('E_SAVE_CONTRACT', `存档包含非存档表或未知表: ${name}`, 'save');
        }
      }
      const meta = this._saveMetadata(obj);
      // R5：tables 计数按视角过滤（裁判 '*' 全量）
      meta.tables = this._visibleCounts(ws, obj.tables, viewer);
      return this._ok(Object.assign({ saveId: sp.rel }, meta), { revision: ws.runtime.revision, workspaceId: ws.id });
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'save.verify'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      const viewer = this._resolveViewer(input, true, ws);
      const sp = this._resolveSaveRef(input);
      const text = fs.readFileSync(sp.abs, 'utf8');
      const out = {
        saveId: sp.rel, valid: false, checksumOk: false, contractOk: false, invariantsOk: false, diagnostics: [],
      };
      // 完整性在完整存档上判定（不裁剪）；非裁判视角仅隐去诊断细节文本（可能含隐藏行值），保留 code
      const done = () => {
        if (viewer !== undefined && viewer !== '*') {
          for (const d of out.diagnostics) {
            if (d && typeof d.message === 'string') d.message = '存档校验未通过（细节仅裁判视角可见）';
          }
        }
        return this._ok(out, { revision: ws.runtime.revision, workspaceId: ws.id });
      };
      let obj = null;
      try {
        obj = parseSave(text);
      } catch (e) {
        if (e instanceof ChalkError) {
          out.diagnostics.push({ severity: 'error', code: e.code, message: e.message, phase: e.phase || 'save' });
          return done();
        }
        throw e;
      }
      try {
        const body = {};
        for (const k of Object.keys(obj)) if (k !== 'checksum') body[k] = obj[k];
        out.checksumOk = typeof obj.checksum === 'string' && checksumOf(body) === obj.checksum;
      } catch (_) {
        out.checksumOk = false;
      }
      if (!out.checksumOk) {
        out.diagnostics.push({ severity: 'error', code: 'E_SAVE_CHECKSUM', message: '存档校验和不匹配', phase: 'save' });
        return done();
      }
      try {
        validateSave(ws.model, obj, {
          systemVersion: ws.model.systemVersion, evalLimit: ws.runtime.evalLimit, schemaVersion: this.schemaVersion,
        });
        out.valid = true;
        out.contractOk = true;
        out.invariantsOk = true;
      } catch (e) {
        if (!(e instanceof ChalkError)) throw e;
        out.diagnostics.push({ severity: 'error', code: e.code, message: e.message, phase: e.phase || 'save' });
        if (e.code === 'E_SAVE_INVARIANT') {
          out.contractOk = true;
          out.invariantsOk = false;
        }
      }
      return done();
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }

  'save.migrate'(input) {
    let ws = null;
    try {
      ws = this._getWorkspace(input);
      if (!this.allowWrite) throw hostErr('E_PERMISSION_DENIED', '当前 Host 禁止写操作');
      const approvalId = this._validateApprovalId(input);
      if (typeof input.requestId !== 'string' || !input.requestId) {
        throw new ChalkError('E_ARG_MISSING', 'save.migrate 必须提供 requestId', { phase: 'save' });
      }
      if (input.expectedRevision == null) {
        throw new ChalkError('E_ARG_MISSING', 'save.migrate 必须提供 expectedRevision', { phase: 'save' });
      }
      if (!Number.isSafeInteger(input.expectedRevision)) {
        throw new ChalkError('E_ARG_TYPE', 'expectedRevision 必须为整数', { phase: 'save' });
      }
      if (input.toVersion == null) throw hostErr('E_ARG_MISSING', '缺少 toVersion', 'save');
      if (!Number.isSafeInteger(input.toVersion) || input.toVersion < 1) {
        throw hostErr('E_ARG_TYPE', 'toVersion 必须是 >=1 的安全整数', 'save');
      }
      if (input.dryRun !== undefined && typeof input.dryRun !== 'boolean') {
        throw hostErr('E_ARG_TYPE', 'dryRun 必须为布尔值', 'save');
      }
      const dryRun = input.dryRun === true;
      const ref = this._resolveSaveRef(input);
      const fp = canonicalStringify({
        savePath: ref.rel, toVersion: input.toVersion, dryRun,
        expectedRevision: input.expectedRevision,
        approvalId: approvalId == null ? null : approvalId,
      });
      const mk = `${ws.id}|${ws.runtime.instanceId}|${ws.runtime.revision}|save.migrate|${input.requestId}`;
      if (!dryRun && this.saveCache.has(mk)) {
        const hit = this.saveCache.get(mk);
        if (hit.fp !== fp) {
          throw hostErr('E_HOST_DUPLICATE_REQUEST', `同一 requestId 的 save.migrate 参数不一致: ${input.requestId}`, 'save', { requestId: input.requestId });
        }
        return deepClone(hit.env);
      }
      if (input.expectedRevision !== ws.runtime.revision) {
        throw new ChalkError('E_STALE_REVISION', `expectedRevision=${input.expectedRevision}，当前 revision=${ws.runtime.revision}`, {
          phase: 'save', data: { expectedRevision: input.expectedRevision, currentRevision: ws.runtime.revision },
        });
      }
      if (ws.busy) throw hostErr('E_HOST_CONCURRENT_WRITE', '实例正有写操作进行中');
      ws.busy = true;
      try {
        let specText;
        try {
          const specPath = this._resolveReadPath(this.migrationsPath);
          specText = fs.readFileSync(specPath.abs, 'utf8');
        } catch (e) {
          if (e instanceof ChalkError) {
            if (e.code === 'E_ARG_MISSING') {
              throw new ChalkError('E_MIGRATION_FORMAT', `迁移规格文件不存在: ${this.migrationsPath}`, { phase: 'save' });
            }
            if (e.phase !== 'save' && e.phase !== 'load') {
              throw new ChalkError(e.code, e.message, { phase: 'save', data: e.data, related: e.related });
            }
          } else {
            throw new ChalkError('E_MIGRATION_FORMAT', `迁移规格文件无法读取: ${this.migrationsPath}`, { phase: 'save' });
          }
          throw e;
        }
        const spec = parseMigrationSpec(specText);
        const saveObj = parseSave(fs.readFileSync(ref.abs, 'utf8'));
        const result = migrateSaveData({
          model: ws.model, save: saveObj, spec, toVersion: input.toVersion, schemaVersion: this.schemaVersion,
        });
        if (!dryRun) {
          const text = serializeSave(result.save);
          const tmp = ref.abs + `.tmp-${process.pid}`;
          try {
            fs.writeFileSync(tmp, text, 'utf8');
            fs.renameSync(tmp, ref.abs);
          } catch (e) {
            try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
            throw new ChalkError('E_INTERNAL', '写入存档失败', { phase: 'save' });
          }
        }
        const data = {
          saveId: ref.rel,
          fromVersion: result.fromVersion,
          toVersion: result.toVersion,
          steps: result.steps,
          checksum: result.save.checksum,
          result: dryRun ? 'dry-run' : 'migrated',
          formatVersion: result.save.formatVersion,
        };
        if (approvalId) data.approvalId = approvalId;
        const env = this._ok(data, { revision: ws.runtime.revision, workspaceId: ws.id });
        if (!dryRun) this.saveCache.set(mk, { fp, env: deepClone(env) });
        return env;
      } finally {
        ws.busy = false;
      }
    } catch (e) {
      return this._err(e, 'save', ws ? ws.id : input && input.workspaceId || null, ws ? ws.runtime.revision : 0);
    }
  }
}

function createHost(options = {}) {
  const host = new Host(options);
  for (const m of METHODS) {
    host[m] = (input) => host.invoke(m, input);
  }
  return host;
}

module.exports = { Host, createHost, API_VERSION, METHODS, loadVisibilityPolicyFile };
