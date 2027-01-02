'use strict';

const { ChalkError } = require('../core/diagnostics');
const { canonicalStringify } = require('../core/canonical');
const {
  makeCtx, evaluateRules, checkConstraints, solveGoals, evalExpr, evalQuery, readRelation, compareRow,
} = require('../interp/eval');
const { Rng } = require('./rng');
const { is04 } = require('../core/lang');
const {
  cloneTables, cloneSaveTables, keyValues, keyOfValues, keyOf, diffTables,
} = require('./diff');

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function deepClone(v) {
  return JSON.parse(JSON.stringify(v));
}

function valueMatchesType(value, typeName, model) {
  if (typeName === 'Int') return typeof value === 'number' && Number.isSafeInteger(value);
  if (typeName === 'Float') return typeof value === 'number' && Number.isFinite(value);
  if (typeName === 'Bool') return typeof value === 'boolean';
  if (typeName === 'String') return typeof value === 'string';
  const t = model.types[typeName];
  if (t && t.kind === 'enum') return typeof value === 'string' && t.values.includes(value);
  return false;
}

function exprText(e) {
  if (!e) return '';
  switch (e.kind) {
    case 'Var': return e.name;
    case 'Actor': return 'VIEWER';
    case 'Lit': return typeof e.value === 'string' ? JSON.stringify(e.value) : String(e.value);
    case 'EnumLit': return '@' + e.name;
    case 'Column': return e.table ? `${e.table}.${e.name}` : e.name;
    case 'Call': return `${e.name}(${(e.args || []).map(exprText).join(', ')})`;
    case 'Unary': return `${e.op === 'NOT' ? 'NOT ' : '-'}${exprText(e.expr)}`;
    case 'Binary': return `(${exprText(e.lhs)} ${e.op} ${exprText(e.rhs)})`;
    default: return e.kind;
  }
}

function goalText(g) {
  if (g.kind === 'Atom') {
    const args = g.args.map(a => exprText(a)).join(', ');
    return `${g.negated ? 'NOT ' : ''}${g.pred}(${args})`;
  }
  if (g.kind === 'Compare') return `${exprText(g.lhs)} ${g.op} ${exprText(g.rhs)}`;
  return g.kind;
}

/** 静态判断 WHERE 表达式是否含 RANDOM（不执行表达式）。 */
function exprHasRandom(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(exprHasRandom);
  if (node.kind === 'Call' && (node.name === 'RANDOM' || node.name === 'ROLL')) return true;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'span' || k === 'kind') continue;
    if (v && typeof v === 'object' && exprHasRandom(v)) return true;
  }
  return false;
}

function opDrawsRng(op) {
  for (const b of (op && op.where) || []) if (exprHasRandom(b.expr)) return true;
  return false;
}

/** 指纹归一化：undefined 视为 null（避免 canonicalStringify 抛普通 Error 被归为 E_INTERNAL）。 */
function fingerprintValue(v) {
  if (v === undefined) return null;
  if (Array.isArray(v)) return v.map(fingerprintValue);
  if (v && typeof v === 'object') {
    const out = Object.create(null);
    for (const k of Object.keys(v).sort()) out[k] = fingerprintValue(v[k]);
    return out;
  }
  return v;
}

function requestFingerprint(request) {
  try {
    return canonicalStringify(fingerprintValue({
      command: request.command == null ? null : request.command,
      args: request.args === undefined ? null : request.args,
      expectedRevision: request.expectedRevision === undefined ? null : request.expectedRevision,
    }));
  } catch (_) {
    // 非有限数/函数等不可序列化参数：退化为稳定字符串标记，参数校验另报 E_ARG_TYPE
    return `unserializable:${typeof request.args}:${typeof request.expectedRevision}`;
  }
}

class Runtime {
  constructor(model, options = {}) {
    this.model = model;
    this.workspaceId = options.workspaceId || 'ws';
    this.instanceId = options.instanceId || 'inst_1';
    // evalLimit：缺省 200000；显式给出时必须为正安全整数（不静默吞掉 0/负数/非整数/字符串）
    if (options.evalLimit == null) {
      this.evalLimit = 200000;
    } else if (!Number.isSafeInteger(options.evalLimit) || options.evalLimit < 1) {
      throw new ChalkError('E_ARG_TYPE', 'evalLimit 必须为正安全整数（>=1）', {
        phase: 'load', data: { parameter: 'evalLimit' },
      });
    } else {
      this.evalLimit = options.evalLimit;
    }
    this.systemVersion = options.systemVersion || model.systemVersion || '1.0';
    this.schemaVersion = options.schemaVersion == null ? 1 : options.schemaVersion;
    this.contentPack = model.contentPack || { name: null, version: null };

    this.staticTables = Object.create(null);
    this.saveTables = Object.create(null);
    for (const [name, table] of Object.entries(model.tables)) {
      const initial = (model.contentPack && model.contentPack.initialRows
        && Object.prototype.hasOwnProperty.call(model.contentPack.initialRows, name)
        && model.contentPack.initialRows[name]) || [];
      if (table.storage === 'save') {
        if (options.saveTables && Object.prototype.hasOwnProperty.call(options.saveTables, name) && options.saveTables[name]) {
          this.saveTables[name] = options.saveTables[name].map(r => r.slice());
        } else {
          this.saveTables[name] = initial.map(r => r.slice());
        }
      } else {
        this.staticTables[name] = initial.map(r => r.slice());
      }
    }

    const seed = options.seed == null ? 0 : options.seed;
    this.rng = new Rng(seed, options.rngState == null ? null : options.rngState);
    this.revision = options.revision == null ? 0 : options.revision;
    this.actionLog = options.actionLog ? deepClone(options.actionLog) : [];
    this.idempotent = new Map();
    // R5-2（0.4）：actor 视角（仅 query 相位生效；undefined = 系统/裁判模式，不裁剪；写/约束/存档永不使用）
    this.actor = (options.actor === undefined || options.actor === null || options.actor === '*') ? undefined : options.actor;
  }

  _ctx(phase, saveTablesOverride) {
    return makeCtx({
      model: this.model,
      staticTables: this.staticTables,
      saveTables: saveTablesOverride || this.saveTables,
      phase,
      limit: this.evalLimit,
      actor: phase === 'query' ? this.actor : undefined,
    });
  }

  _errorResult(e, defaultPhase) {
    const phase0 = defaultPhase || 'command';
    if (e instanceof RangeError && /call stack/i.test(String(e.message))) {
      const message = '求值嵌套深度超过实现上限';
      return {
        ok: false, kind: 'error', code: 'E_EVAL_LIMIT',
        message, data: { reason: 'nesting-depth' }, revision: this.revision,
        phase: phase0,
        diagnostics: [{
          severity: 'error', code: 'E_EVAL_LIMIT', message,
          file: null, line: null, col: null, related: [], phase: phase0,
        }],
      };
    }
    if (e instanceof ChalkError) {
      const phase = e.phase || phase0;
      const diag = {
        severity: 'error', code: e.code, message: e.message,
        file: e.file == null ? null : e.file,
        line: e.line == null ? null : e.line,
        col: e.col == null ? null : e.col,
        related: Array.isArray(e.related) ? e.related : [],
        phase,
      };
      return {
        ok: false, kind: 'error', code: e.code, message: e.message,
        data: e.data || {}, revision: this.revision,
        phase,
        diagnostics: [diag],
      };
    }
    const message = '内部错误';
    return {
      ok: false, kind: 'error', code: 'E_INTERNAL',
      message, data: {}, revision: this.revision,
      phase: phase0,
      diagnostics: [{
        severity: 'error', code: 'E_INTERNAL', message,
        file: null, line: null, col: null, related: [], phase: phase0,
      }],
    };
  }

  _unavailable(goal, op) {
    return {
      ok: false, kind: 'unavailable', code: 'UNAVAILABLE',
      message: '前置条件不满足',
      data: {
        status: 'unavailable', failedStage: 'requires', failedGoal: goal || null,
        wouldDrawRng: op ? opDrawsRng(op) : false,
      },
      revision: this.revision, phase: 'command',
    };
  }

  _cacheKey(requestId) {
    return `${this.workspaceId}|${this.instanceId}|${requestId}`;
  }

  _checkArgsObject(args) {
    if (args == null || typeof args !== 'object' || Array.isArray(args)) {
      throw new ChalkError('E_ARG_TYPE', 'args 必须是参数名到值的对象', { phase: 'command' });
    }
  }

  _resolveRequest(request) {
    if (!request || typeof request !== 'object') {
      throw new ChalkError('E_ARG_MISSING', '缺少请求对象', { phase: 'command' });
    }
    const name = request.command;
    if (typeof name !== 'string' || !name) {
      throw new ChalkError('E_ARG_MISSING', '缺少 command', { phase: 'command' });
    }
    let kind = null;
    let command = null;
    let op = null;
    if (hasOwn(this.model.commands, name)) {
      kind = 'command';
      command = this.model.commands[name];
      op = this.model.operations[command.operation];
    } else if (hasOwn(this.model.operations, name)) {
      kind = 'operation';
      op = this.model.operations[name];
    } else {
      throw new ChalkError('E_COMMAND_UNKNOWN', `未知命令或操作: ${name}`, { phase: 'command' });
    }
    this._checkArgsObject(request.args);
    const args = request.args;
    const params = kind === 'command' ? command.params : op.params;
    const paramNames = new Set(params.map(p => p.name));
    for (const p of params) {
      if (!hasOwn(args, p.name)) {
        throw new ChalkError('E_ARG_MISSING', `缺少参数: ${p.name}`, { phase: 'command' });
      }
      if (!valueMatchesType(args[p.name], p.type, this.model)) {
        throw new ChalkError('E_ARG_TYPE', `参数 ${p.name} 期望 ${p.type}`, { phase: 'command' });
      }
    }
    for (const k of Object.keys(args)) {
      if (!paramNames.has(k)) {
        throw new ChalkError('E_ARG_ARITY', `多余参数: ${k}`, { phase: 'command' });
      }
    }
    let values;
    if (kind === 'command') {
      const bindings = Object.create(null);
      for (const p of params) bindings[p.name] = args[p.name];
      const cctx = this._ctx('command');
      values = command.args.map(a => evalExpr(a, bindings, cctx));
    } else {
      values = op.params.map(p => args[p.name]);
    }
    return { kind, name, command, op, values };
  }

  _bindingsForOp(resolved) {
    const bindings = Object.create(null);
    for (let i = 0; i < resolved.op.params.length; i++) {
      bindings[resolved.op.params[i].name] = resolved.values[i];
    }
    return bindings;
  }

  _checkRequires(resolved, ctx, initial) {
    const op = resolved.op;
    const info = {};
    const solutions = solveGoals(op.requires || [], initial, ctx, info);
    if (solutions.length === 0) {
      const failed = info.failedGoal || (op.requires && op.requires.length ? op.requires[0] : null);
      return { available: false, failedGoal: failed ? goalText(failed) : null };
    }
    // 0.4 S-15（RM-63，DEC-17 选项 B 的 E1 受限形态）：纯 add/del 效果允许按解逐条执行（批量写）；
    // 含 set 的操作仍保持「REQUIRES 对 WHERE/EFFECTS 引用变量唯一绑定」守卫（E_AMBIGUOUS_BINDING）。
    const effects = op.effects || [];
    const batchAllowed = is04() && effects.length > 0 && effects.every(e => e.op === 'add' || e.op === 'del');
    if (!batchAllowed) {
      // 唯一绑定检查：只看 WHERE/EFFECTS 引用到的命名变量
      for (const ref of op.requiresRefs) {
        const seen = new Set();
        for (const b of solutions) seen.add(JSON.stringify(b[ref]));
        if (seen.size > 1) {
          throw new ChalkError('E_AMBIGUOUS_BINDING', `REQUIRES 对变量 ${ref} 产生多组不同绑定`, {
            phase: 'command', data: { variable: ref },
          });
        }
      }
    }
    return { available: true, solution: solutions[0], solutions: batchAllowed ? solutions : [solutions[0]] };
  }

  _summarizeBindings(op, solution) {
    const obj = {};
    const paramSet = new Set(op.params.map(p => p.name));
    const keys = Object.keys(solution).filter(k => !paramSet.has(k)).sort();
    for (const k of keys) Object.defineProperty(obj, k, { value: solution[k], enumerable: true, writable: true, configurable: true });
    return obj;
  }

  dryRun(request) {
    try {
      const resolved = this._resolveRequest(request);
      const ctx = this._ctx('command');
      evaluateRules(ctx);
      const initial = this._bindingsForOp(resolved);
      const req = this._checkRequires(resolved, ctx, initial);
      if (!req.available) return this._unavailable(req.failedGoal, resolved.op);
      return {
        ok: true, kind: null, code: null, message: null,
        data: {
          status: 'available',
          command: resolved.name,
          operation: resolved.op.name,
          bindings: this._summarizeBindings(resolved.op, req.solution),
          wouldDrawRng: opDrawsRng(resolved.op),
        },
        revision: this.revision, phase: null,
      };
    } catch (e) {
      return this._errorResult(e, 'command');
    }
  }

  explainUnavailable(request) {
    const dry = this.dryRun(request);
    if (dry.ok) {
      return {
        ok: true, kind: null, code: null, message: null,
        data: { available: true, bindings: dry.data.bindings, wouldDrawRng: dry.data.wouldDrawRng === true },
        revision: this.revision, phase: null,
      };
    }
    if (dry.kind === 'unavailable') {
      return {
        ok: false, kind: 'unavailable', code: 'UNAVAILABLE',
        message: '前置条件不满足，操作不可用',
        data: {
          available: false,
          failedStage: 'requires',
          failedGoal: dry.data.failedGoal,
          bindings: {},
          wouldDrawRng: dry.data.wouldDrawRng === true,
        },
        revision: this.revision, phase: 'command',
      };
    }
    return dry;
  }

  execute(request) {
    try {
      if (!request || typeof request !== 'object') {
        throw new ChalkError('E_ARG_MISSING', '缺少请求对象', { phase: 'command' });
      }
      if (typeof request.requestId !== 'string' || !request.requestId) {
        throw new ChalkError('E_ARG_MISSING', '写操作必须提供 requestId', { phase: 'command' });
      }
      if (!hasOwn(request, 'expectedRevision') || request.expectedRevision === undefined) {
        throw new ChalkError('E_ARG_MISSING', '写操作必须提供 expectedRevision', { phase: 'command' });
      }
      if (!Number.isSafeInteger(request.expectedRevision)) {
        throw new ChalkError('E_ARG_TYPE', 'expectedRevision 必须为整数', { phase: 'command' });
      }
      // 幂等：同 (workspaceId, instanceId, requestId) 直接返回首次响应；同 requestId 不同请求报 E_HOST_DUPLICATE_REQUEST
      const ck = this._cacheKey(request.requestId);
      const fp = requestFingerprint(request);
      if (this.idempotent.has(ck)) {
        const hit = this.idempotent.get(ck);
        if (hit.fp !== fp) {
          throw new ChalkError('E_HOST_DUPLICATE_REQUEST', `同一 requestId 携带了不同的命令/参数: ${request.requestId}`, {
            phase: 'command', data: { requestId: request.requestId },
          });
        }
        return deepClone(hit.response);
      }

      if (request.expectedRevision !== this.revision) {
        throw new ChalkError('E_STALE_REVISION', `expectedRevision=${request.expectedRevision}，当前 revision=${this.revision}`, {
          phase: 'command', data: { expectedRevision: request.expectedRevision, currentRevision: this.revision },
        });
      }

      const resolved = this._resolveRequest(request);
      let raw;
      try {
        raw = this._executeResolved(resolved, request);
      } catch (e) {
        raw = this._errorResult(e, 'command');
      }
      this.idempotent.set(ck, { fp, response: deepClone(raw) });
      return deepClone(raw);
    } catch (e) {
      return this._errorResult(e, 'command');
    }
  }

  _executeResolved(resolved, request) {
    const op = resolved.op;
    const ctx = this._ctx('command');
    evaluateRules(ctx);
    const initial = this._bindingsForOp(resolved);
    const req = this._checkRequires(resolved, ctx, initial);
    if (!req.available) return this._unavailable(req.failedGoal, op);

    const draftRng = this.rng.clone();
    const beforeTables = cloneTables(this.saveTables);
    const draft = cloneTables(this.saveTables);
    const sols = req.solutions && req.solutions.length ? req.solutions : [req.solution];
    for (const sol of sols) {
      const bindings = Object.assign(Object.create(null), sol);
      // WHERE（顺序绑定；RANDOM 仅此处可用；0.4 批量写时逐解顺序抽取）
      ctx.rng = draftRng;
      for (const b of op.where || []) {
        const v = evalExpr(b.expr, bindings, ctx);
        bindings[b.name] = v;
      }
      // EFFECTS：草稿表（0.4 批量写时逐解叠加到同一草稿）
      ctx.rng = null;
      this._applyEffects(op, bindings, draft, ctx);
    }

    // 提交前不变量（SPEC-SAVE-005）：全部存档表功能键唯一；任何重复立即回滚
    for (const name of Object.keys(draft)) {
      const table = this.model.tables[name];
      if (!table) continue;
      const seen = new Set();
      for (const row of draft[name]) {
        const ks = keyOf(table, row);
        if (seen.has(ks)) {
          throw new ChalkError('E_EFFECT_CONFLICT', `提交前键唯一性检查失败: ${name} ${ks}`, {
            phase: 'command', data: { table: name, key: ks },
          });
        }
        seen.add(ks);
      }
    }

    // 重新派生 + 约束检查（对草稿）
    const dctx = this._ctx('command', draft);
    evaluateRules(dctx);
    const violation = checkConstraints(dctx);
    if (violation) {
      throw new ChalkError('E_INVARIANT', `约束违反: ${violation.name}`, {
        phase: 'command', data: { constraint: violation.name, binding: violation.binding },
      });
    }

    // 提交
    const revisionBefore = this.revision;
    const revisionAfter = revisionBefore + 1;
    const diff = diffTables(this.model, beforeTables, draft);
    const rngDraws = draftRng.draws.map(d => Object.assign({}, d));
    const logEntry = {
      requestId: request.requestId,
      command: resolved.name,
      args: deepClone(request.args),
      rngDraws,
      diff: deepClone(diff),
      revisionBefore,
      revisionAfter,
      result: 'committed',
    };

    this.saveTables = draft;
    this.rng = new Rng(this.rng.seed, draftRng.state);
    this.revision = revisionAfter;
    this.actionLog.push(logEntry);
    this.idempotent.set(this._cacheKey(request.requestId), {
      fp: requestFingerprint(request),
      response: deepClone({
        ok: true, kind: null, code: null, message: null,
        data: {
          status: 'committed', diff, rngDraws, requestId: request.requestId,
          command: resolved.name, operation: op.name,
          revisionBefore, revisionAfter,
        },
        revision: revisionAfter, phase: null,
      }),
    });

    return {
      ok: true, kind: null, code: null, message: null,
      data: {
        status: 'committed', diff, rngDraws, requestId: request.requestId,
        command: resolved.name, operation: op.name,
        revisionBefore, revisionAfter,
      },
      revision: revisionAfter, phase: null,
    };
  }

  _applyEffects(op, bindings, draft, ctx) {
    const writes = new Map();
    const failEffect = (code, message, e) => {
      throw new ChalkError(code, message, {
        phase: 'command', data: { operation: op.name, effect: e ? `${e.op} ${e.table}` : null },
      });
    };
    const tableOf = (e) => {
      const t = this.model.tables[e.table];
      if (!t) failEffect('E_EVAL_TYPE', `未知表 ${e.table}`, e);
      return t;
    };
    const checkCol = (value, col, e) => {
      if (!valueMatchesType(value, col.type, this.model)) {
        throw new ChalkError('E_EVAL_TYPE', `效果写入 ${e.table}.${col.name} 的值类型不是 ${col.type}`, {
          phase: 'command', data: { operation: op.name, table: e.table, column: col.name },
        });
      }
    };
    const claimWrite = (tableName, keyStr, e) => {
      const wk = tableName + '\u0000' + keyStr;
      if (writes.has(wk)) {
        failEffect('E_EFFECT_CONFLICT', `同一操作重复写入 ${tableName} 的同一功能键: ${keyStr}`, e);
      }
      writes.set(wk, true);
    };
    const findKeyRows = (table, rows, keyStr) => {
      const idx = [];
      for (let i = 0; i < rows.length; i++) {
        if (keyOf(table, rows[i]) === keyStr) idx.push(i);
      }
      return idx;
    };

    for (const e of op.effects || []) {
      // 0.5 条件效果：按已绑定值在草稿上择一执行；claimWrite 只记录实际激活分支，
      // 故 IF/ELSE 二选一写同键不冲突，分支内重复写同键仍触发 E_EFFECT_CONFLICT。
      if (e.guard) {
        const cond = Boolean(evalExpr(e.guard.expr, bindings, ctx));
        const active = e.guard.negated ? !cond : cond;
        if (!active) continue;
      }
      const table = tableOf(e);
      if (e.op === 'add') {
        const vals = e.keyArgs.map(x => evalExpr(x, bindings, ctx));
        if (vals.length !== table.columns.length) failEffect('E_EVAL_TYPE', `add ${table.name} 列数不匹配`, e);
        vals.forEach((v, i) => checkCol(v, table.columns[i], e));
        const keyVals = table.keyIndex.map(i => vals[i]);
        const keyStr = keyOfValues(keyVals);
        claimWrite(table.name, keyStr, e);
        const existing = findKeyRows(table, draft[table.name] || [], keyStr);
        if (existing.length > 0) {
          failEffect('E_EFFECT_KEY_EXISTS', `add ${table.name} 键已存在: ${keyStr}`, e);
        }
        if (!draft[table.name]) draft[table.name] = [];
        draft[table.name].push(vals);
      } else if (e.op === 'set') {
        const keyVals = e.keyArgs.map(x => evalExpr(x, bindings, ctx));
        e.keyArgs.forEach((_, i) => {
          if (i < table.keyColumns.length) checkCol(keyVals[i], table.columns[table.keyIndex[i]], e);
        });
        const keyStr = keyOfValues(keyVals);
        claimWrite(table.name, keyStr, e);
        const rows = draft[table.name] || [];
        const hits = findKeyRows(table, rows, keyStr);
        if (hits.length === 0) failEffect('E_EFFECT_NO_MATCH', `set ${table.name} 未命中: ${keyStr}`, e);
        if (hits.length > 1) failEffect('E_EFFECT_MULTI_MATCH', `set ${table.name} 命中多行: ${keyStr}`, e);
        const oldRow = rows[hits[0]];
        const newRow = oldRow.slice();
        for (const a of e.assigns) {
          const ci = table.columnIndex[a.column];
          if (ci === undefined) throw new ChalkError('E_EVAL_TYPE', `未知列 ${a.column}`, { phase: 'command' });
          if (table.keyIndex.includes(ci)) {
            failEffect('E_EFFECT_CONFLICT', `set ${table.name} 不得更新键列 ${table.columns[ci].name}`, e);
          }
          const v = evalExpr(a.expr, bindings, ctx);
          checkCol(v, table.columns[ci], e);
          newRow[ci] = v;
        }
        rows[hits[0]] = newRow;
      } else if (e.op === 'del') {
        const keyVals = e.keyArgs.map(x => evalExpr(x, bindings, ctx));
        e.keyArgs.forEach((_, i) => {
          if (i < table.keyColumns.length) checkCol(keyVals[i], table.columns[table.keyIndex[i]], e);
        });
        const keyStr = keyOfValues(keyVals);
        claimWrite(table.name, keyStr, e);
        const rows = draft[table.name] || [];
        const hits = findKeyRows(table, rows, keyStr);
        if (hits.length === 0) failEffect('E_EFFECT_NO_MATCH', `del ${table.name} 未命中: ${keyStr}`, e);
        if (hits.length > 1) failEffect('E_EFFECT_MULTI_MATCH', `del ${table.name} 命中多行: ${keyStr}`, e);
        rows.splice(hits[0], 1);
      } else {
        failEffect('E_EVAL_TYPE', `未知效果 ${e.op}`, e);
      }
    }
  }

  query(queryAst) {
    try {
      const ctx = this._ctx('query');
      evaluateRules(ctx);
      const res = evalQuery(queryAst, ctx);
      return {
        ok: true, kind: null, code: null, message: null,
        data: {
          columns: res.columns,
          rows: res.rows,
          total: res.total,
          revision: this.revision,
        },
        revision: this.revision, phase: null,
      };
    } catch (e) {
      return this._errorResult(e, 'query');
    }
  }

  readTable(name) {
    try {
      if (!hasOwn(this.model.tables, name) && !hasOwn(this.model.ruleGroups, name) && !hasOwn(this.model.views || {}, name)) {
        throw new ChalkError('E_SEM_UNDEFINED', `未知表或关系: ${name}`, { phase: 'query' });
      }
      const ctx = this._ctx('query');
      evaluateRules(ctx);
      let columns;
      let rows;
      let kind;
      if (hasOwn(this.model.tables, name)) {
        const t = this.model.tables[name];
        columns = t.columns.map(c => ({ name: c.name, type: c.type }));
        // R5-2：统一经 readRelation 读取（actor 模式下应用语言可见性谓词）；无谓词/系统模式与原行为一致
        rows = readRelation(name, ctx);
        kind = t.storage === 'save' ? 'save-table' : 'table';
      } else if (hasOwn(this.model.views || {}, name)) {
        const v = this.model.views[name];
        columns = v.columns.map(c => ({ name: c.name, type: c.type }));
        rows = readRelation(name, ctx);
        kind = 'view';
      } else {
        const rel = this.model.relations[name];
        columns = rel.columns.map(c => ({ name: c.name, type: c.type }));
        rows = readRelation(name, ctx);
        kind = 'relation';
      }
      const sorted = rows.slice().sort(compareRow);
      return {
        ok: true, kind: null, code: null, message: null,
        data: { name, kind, columns, rows: sorted, total: sorted.length, revision: this.revision },
        revision: this.revision, phase: null,
      };
    } catch (e) {
      return this._errorResult(e, 'query');
    }
  }

  getSaveState() {
    return {
      tables: cloneSaveTables(this.model, this.saveTables),
      rng: this.rng.snapshot(),
      revision: this.revision,
      actionLog: deepClone(this.actionLog),
    };
  }
}

module.exports = { Runtime, goalText, exprText, valueMatchesType, deepClone };
