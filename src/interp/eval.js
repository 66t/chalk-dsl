'use strict';

const { ChalkError } = require('../core/diagnostics');
const { is02 } = require('../core/lang');

const DEFAULT_LIMIT = 200000;
const MAX_QUERY_ROWS = 100000;
const AGG_FUNCS = new Set(['COUNT', 'SUM', 'MIN', 'MAX', 'PRODUCT']);

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function evalErr(code, message, node, ctx, extra = {}) {
  const s = node && node.span ? node.span : (node || {});
  throw new ChalkError(code, message, {
    file: s.file || null, line: s.line || null, col: s.col || null,
    phase: (ctx && ctx.phase) || 'query', ...extra,
  });
}

/** 求值步数上限：缺省 DEFAULT_LIMIT；显式给出时必须为正安全整数（否则 E_ARG_TYPE，不静默回落）。 */
function normalizeLimit(value, phase) {
  if (value == null) return DEFAULT_LIMIT;
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new ChalkError('E_ARG_TYPE', 'evalLimit 必须为正安全整数（>=1）', {
      phase: phase || 'load', data: { parameter: 'evalLimit' },
    });
  }
  return value;
}

function makeCtx(opts) {
  const limit = normalizeLimit(opts.limit, opts.phase);
  return {
    model: opts.model,
    staticTables: opts.staticTables || {},
    saveTables: opts.saveTables || {},
    derived: {},
    views: {},
    rng: opts.rng || null,
    phase: opts.phase || 'query',
    limit,
    steps: { count: 0, limit },
    // R4-7：等值索引缓存（按关系当前行数组与行数失效重建）
    eqIndex: new Map(),
    // 线性回退开关（仅用于对照验证与基准，不改变默认行为）
    disableIndex: opts.disableIndex === true,
    // E_EVAL_LIMIT 归因上下文：不动点/视图迭代期间标注当前规则/视图与轮次
    ruleContext: null,
    viewContext: null,
    // R5-2（0.4）：actor 视图上下文（仅 query 相位由 Runtime 透传；undefined = 系统/裁判模式，不裁剪）
    actor: normalizeActor(opts.actor),
    // 谓词过滤结果缓存：表名 -> { rows, out }（仅 actor 模式使用；行数组替换时失效）
    visRows: null,
  };
}

function normalizeActor(actor) {
  if (actor === undefined || actor === null || actor === '*') return undefined;
  return actor;
}

function limitContextData(ctx) {
  const data = {};
  if (ctx.ruleContext) {
    data.rules = ctx.ruleContext.rules;
    data.rule = ctx.ruleContext.rule;
    data.iteration = ctx.ruleContext.iteration;
  } else if (ctx.viewContext) {
    data.views = ctx.viewContext.views;
    data.view = ctx.viewContext.view;
    data.iteration = ctx.viewContext.iteration;
  }
  return data;
}

function tick(ctx, node) {
  ctx.steps.count++;
  if (ctx.steps.count > ctx.steps.limit) {
    const data = Object.assign({ reason: 'eval-steps', steps: ctx.steps.count, limit: ctx.steps.limit }, limitContextData(ctx));
    let message = `求值步数超过上限 ${ctx.steps.limit}`;
    if (ctx.ruleContext) message += `（规则 ${ctx.ruleContext.rule}，第 ${ctx.ruleContext.iteration} 轮迭代）`;
    else if (ctx.viewContext) message += `（视图 ${ctx.viewContext.view}，第 ${ctx.viewContext.iteration} 轮迭代）`;
    evalErr('E_EVAL_LIMIT', message, node, ctx, { data });
  }
}

/** R5-2（0.4）：按表级可见性谓词（VISIBLE WHEN）过滤行（仅在 actor 模式生效；行绑定列名，VIEWER 取 ctx.actor）。 */
function rowMatchesVisibility(t, row, ctx) {
  const bindings = Object.create(null);
  for (let i = 0; i < t.columns.length; i++) bindings[t.columns[i].name] = row[i];
  return evalExpr(t.visibleWhen, bindings, ctx) === true;
}

function readRelation(name, ctx) {
  const m = ctx.model;
  if (m.tables[name]) {
    const t = m.tables[name];
    const rows = t.storage === 'save' ? (ctx.saveTables[name] || []) : (ctx.staticTables[name] || []);
    if (ctx.actor === undefined || !t.visibleWhen) return rows;
    if (!ctx.visRows) ctx.visRows = new Map();
    const hit = ctx.visRows.get(name);
    if (hit && hit.rows === rows) return hit.out;
    const out = rows.filter(r => rowMatchesVisibility(t, r, ctx));
    ctx.visRows.set(name, { rows, out });
    return out;
  }
  if (m.ruleGroups[name]) return ctx.derived[name] || [];
  if (m.views && hasOwn(m.views, name)) return (ctx.views && ctx.views[name]) || [];
  return [];
}

/** R5-2：供宿主统计出口（save.inspect/load 的 tables 计数）按语言可见性谓词过滤行（与求值同一套谓词语义）。 */
function filterVisibleRows(model, tableName, rows, actor) {
  const a = normalizeActor(actor);
  if (a === undefined) return rows;
  const t = model && model.tables && model.tables[tableName];
  if (!t || !t.visibleWhen) return rows;
  const ctx = makeCtx({ model, phase: 'query', actor: a });
  return rows.filter(r => rowMatchesVisibility(t, r, ctx));
}

// ---------- values ----------
function valuesEqual(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a === b;
  return a === b;
}

function compareValues(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : (a > b ? 1 : 0);
  if (typeof a === 'boolean' && typeof b === 'boolean') return (a ? 1 : 0) - (b ? 1 : 0);
  if (typeof a === 'string' && typeof b === 'string') {
    // 按 Unicode 码点比较（非 UTF-16 code unit）
    const ai = Array.from(a);
    const bi = Array.from(b);
    const n = Math.min(ai.length, bi.length);
    for (let i = 0; i < n; i++) {
      const ca = ai[i].codePointAt(0);
      const cb = bi[i].codePointAt(0);
      if (ca !== cb) return ca < cb ? -1 : 1;
    }
    return ai.length < bi.length ? -1 : (ai.length > bi.length ? 1 : 0);
  }
  const sa = String(a);
  const sb = String(b);
  return sa < sb ? -1 : (sa > sb ? 1 : 0);
}

function compareRow(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const c = compareValues(a[i], b[i]);
    if (c !== 0) return c;
  }
  return a.length - b.length;
}

function literalValue(node) {
  if (node.kind === 'Lit') return node.value;
  if (node.kind === 'EnumLit') return node.name;
  return null;
}

function toNumber(v, node, ctx) {
  if (typeof v !== 'number') evalErr('E_EVAL_TYPE', `需要数值，实际 ${typeof v}`, node, ctx);
  return v;
}

function checkFinite(n, node, ctx, isInt) {
  if (isInt) {
    if (!Number.isSafeInteger(n)) evalErr('E_EVAL_OVERFLOW', `整数运算溢出: ${n}`, node, ctx);
  } else if (!Number.isFinite(n)) {
    evalErr('E_EVAL_OVERFLOW', '浮点运算溢出', node, ctx);
  }
  return n === 0 ? 0 : n;
}

/** 聚合调用求值：在全组行（ctx.agg.rows）上按输入行顺序累积（§5.2/§5.3）。 */
function evalAggregateCall(expr, bindings, ctx) {
  if (!ctx.agg) evalErr('E_EVAL_TYPE', `聚合 ${expr.name} 只能出现在聚合查询的求值上下文`, expr, ctx);
  const rows = ctx.agg.rows;
  const arg = expr.args[0];
  if (arg && arg.kind === 'Star') {
    for (let i = 0; i < rows.length; i++) tick(ctx, expr);
    return rows.length;
  }
  let acc = null;
  let started = false;
  for (const rb of rows) {
    tick(ctx, expr);
    const v = evalExpr(arg, rb, ctx);
    if (expr.name === 'COUNT') {
      acc = (acc || 0) + 1;
      continue;
    }
    if (typeof v !== 'number') evalErr('E_EVAL_TYPE', `聚合 ${expr.name} 需要数值实参`, expr, ctx);
    if (!started) {
      acc = v;
      started = true;
      continue;
    }
    if (expr.name === 'SUM') {
      acc = checkFinite(acc + v, expr, ctx, Number.isInteger(acc) && Number.isInteger(v));
    } else if (expr.name === 'PRODUCT') {
      acc = checkFinite(acc * v, expr, ctx, Number.isInteger(acc) && Number.isInteger(v));
    } else if (expr.name === 'MIN') {
      if (compareValues(v, acc) < 0) acc = v;
    } else if (expr.name === 'MAX') {
      if (compareValues(v, acc) > 0) acc = v;
    } else {
      evalErr('E_EVAL_TYPE', `未知聚合 ${expr.name}`, expr, ctx);
    }
  }
  if (expr.name === 'COUNT') return acc || 0;
  if (!started) {
    if (expr.name === 'SUM') return 0;
    if (expr.name === 'PRODUCT') return 1;
    evalErr('E_EVAL_EMPTY_MINMAX', `空集上求值 ${expr.name}`, expr, ctx);
  }
  return acc;
}

function evalExpr(expr, bindings, ctx) {
  if (!expr) return null;
  switch (expr.kind) {
    case 'Lit':
      return expr.value;
    case 'EnumLit':
      return expr.name;
    case 'Var': {
      if (!hasOwn(bindings, expr.name)) {
        evalErr('E_EVAL_UNBOUND', `变量未绑定: ${expr.name}`, expr, ctx);
      }
      return bindings[expr.name];
    }
    case 'Actor': {
      // R5-2（0.4）：VIEWER（仅 VISIBLE WHEN 谓词内可解析）；系统/裁判模式 ctx.actor 为 undefined
      return ctx.actor;
    }
    case 'Column': {
      // 查询绑定采用原型链作用域：别名限定键 `alias.col` 与裸列名；内层遮蔽外层
      const key = expr.table ? `${expr.table}.${expr.name}` : expr.name;
      if (!(key in bindings)) {
        evalErr('E_EVAL_UNBOUND', `查询列未绑定: ${key}`, expr, ctx);
      }
      return bindings[key];
    }
    case 'Unary': {
      const v = evalExpr(expr.expr, bindings, ctx);
      if (expr.op === '-') {
        const n = toNumber(v, expr, ctx);
        if (Number.isInteger(n)) return checkFinite(-n, expr, ctx, true);
        return checkFinite(-n, expr, ctx, false);
      }
      if (expr.op === 'NOT') {
        if (typeof v !== 'boolean') evalErr('E_EVAL_TYPE', 'NOT 需要 Bool', expr, ctx);
        return !v;
      }
      evalErr('E_EVAL_TYPE', `未知一元运算 ${expr.op}`, expr, ctx);
      break;
    }
    case 'Binary': {
      const op = expr.op;
      if (op === 'AND') {
        const l = evalExpr(expr.lhs, bindings, ctx);
        if (typeof l !== 'boolean') evalErr('E_EVAL_TYPE', 'AND 需要 Bool', expr, ctx);
        if (!l) return false;
        const r = evalExpr(expr.rhs, bindings, ctx);
        if (typeof r !== 'boolean') evalErr('E_EVAL_TYPE', 'AND 需要 Bool', expr, ctx);
        return r;
      }
      if (op === 'OR') {
        const l = evalExpr(expr.lhs, bindings, ctx);
        if (typeof l !== 'boolean') evalErr('E_EVAL_TYPE', 'OR 需要 Bool', expr, ctx);
        if (l) return true;
        const r = evalExpr(expr.rhs, bindings, ctx);
        if (typeof r !== 'boolean') evalErr('E_EVAL_TYPE', 'OR 需要 Bool', expr, ctx);
        return r;
      }
      const l = evalExpr(expr.lhs, bindings, ctx);
      const r = evalExpr(expr.rhs, bindings, ctx);
      if (['+', '-', '*', '/', '%'].includes(op)) {
        const a = toNumber(l, expr, ctx);
        const b = toNumber(r, expr, ctx);
        const bothInt = Number.isInteger(a) && Number.isInteger(b);
        if (op === '+') return checkFinite(a + b, expr, ctx, bothInt);
        if (op === '-') return checkFinite(a - b, expr, ctx, bothInt);
        if (op === '*') return checkFinite(a * b, expr, ctx, bothInt);
        if (op === '/') {
          if (b === 0) evalErr('E_EVAL_DIV_ZERO', '除数为 0', expr, ctx);
          if (bothInt) return checkFinite(Math.trunc(a / b), expr, ctx, true);
          return checkFinite(a / b, expr, ctx, false);
        }
        if (op === '%') {
          if (b === 0) evalErr('E_EVAL_DIV_ZERO', '取模除数为 0', expr, ctx);
          return checkFinite(a % b, expr, ctx, bothInt);
        }
      }
      if (op === '=') return valuesEqual(l, r);
      if (op === '<>') return !valuesEqual(l, r);
      if (op === '<') return compareValues(l, r) < 0;
      if (op === '<=') return compareValues(l, r) <= 0;
      if (op === '>') return compareValues(l, r) > 0;
      if (op === '>=') return compareValues(l, r) >= 0;
      evalErr('E_EVAL_TYPE', `未知二元运算 ${op}`, expr, ctx);
      break;
    }
    case 'Call': {
      if (expr.isAggregate || (!is02() && AGG_FUNCS.has(expr.name))) {
        return evalAggregateCall(expr, bindings, ctx);
      }
      // 0.2 标量边界函数（S-07）：MAX/MIN(2 参)、CLAMP(3 参)，严格求值、纯函数。
      if (is02() && (expr.name === 'MAX' || expr.name === 'MIN' || expr.name === 'CLAMP')) {
        const vs = expr.args.map(a => evalExpr(a, bindings, ctx));
        if (vs.some(v => typeof v !== 'number' || !Number.isFinite(v))) {
          evalErr('E_EVAL_TYPE', `${expr.name} 参数必须为数值`, expr, ctx);
        }
        if (expr.name === 'CLAMP' && vs.length === 3) return Math.min(Math.max(vs[0], vs[1]), vs[2]);
        if ((expr.name === 'MAX' || expr.name === 'MIN') && vs.length === 2) {
          return expr.name === 'MAX' ? Math.max(vs[0], vs[1]) : Math.min(vs[0], vs[1]);
        }
        evalErr('E_EVAL_TYPE', `${expr.name} 参数个数非法`, expr, ctx);
      }
      if (expr.name === 'RANDOM') {
        if (!ctx.rng) evalErr('E_EVAL_RANDOM', '此位置不可使用随机', expr, ctx);
        if (expr.args.length !== 2) evalErr('E_EVAL_RANDOM', 'RANDOM 需要两个整数参数', expr, ctx);
        const lo = evalExpr(expr.args[0], bindings, ctx);
        const hi = evalExpr(expr.args[1], bindings, ctx);
        if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi)) {
          evalErr('E_EVAL_TYPE', 'RANDOM 参数必须为 Int', expr, ctx);
        }
        return ctx.rng.random(lo, hi);
      }
      evalErr('E_EVAL_TYPE', `未知函数 ${expr.name}`, expr, ctx);
      break;
    }
    case 'ScalarSubquery': {
      const res = evalQueryAst(expr.query, ctx, bindings);
      if (res.rows.length !== 1 || res.rows[0].length !== 1) {
        evalErr('E_EVAL_SUBQUERY', `标量子查询必须返回恰好 1 行 1 列，实际 ${res.rows.length} 行`, expr, ctx);
      }
      return res.rows[0][0];
    }
    case 'Exists': {
      const res = evalQueryAst(expr.query, ctx, bindings);
      const found = res.rows.length > 0;
      return expr.negated ? !found : found;
    }
    case 'In': {
      const l = evalExpr(expr.lhs, bindings, ctx);
      let hit = false;
      if (expr.query) {
        const res = evalQueryAst(expr.query, ctx, bindings);
        for (const row of res.rows) {
          tick(ctx, expr);
          if (valuesEqual(l, row[0])) { hit = true; break; }
        }
      } else {
        for (const it of expr.items) {
          tick(ctx, expr);
          if (valuesEqual(l, evalExpr(it, bindings, ctx))) { hit = true; break; }
        }
      }
      return expr.negated ? !hit : hit;
    }
    default:
      evalErr('E_EVAL_TYPE', `不支持的表达式节点 ${expr.kind}`, expr, ctx);
  }
  return null;
}

// ---------- goal solving ----------
function exprVarSet(expr, out = new Set()) {
  if (!expr || typeof expr !== 'object') return out;
  if (Array.isArray(expr)) { for (const n of expr) exprVarSet(n, out); return out; }
  if (expr.kind === 'Var') { if (expr.name !== '_') out.add(expr.name); return out; }
  for (const [k, v] of Object.entries(expr)) {
    if (k === 'span' || k === 'kind' || k === 'binding') continue;
    if (v && typeof v === 'object') exprVarSet(v, out);
  }
  return out;
}

function matchAtom(goal, row, bindings, ctx) {
  const rel = ctx.model.relations[goal.pred];
  if (!rel) evalErr('E_EVAL_TYPE', `未知关系 ${goal.pred}`, goal, ctx);
  const out = Object.create(null);
  for (const k of Object.keys(bindings)) out[k] = bindings[k];
  for (let i = 0; i < goal.args.length; i++) {
    const a = goal.args[i];
    const v = row[i];
    if (a.kind === 'Var') {
      if (a.name === '_') continue;
      if (hasOwn(out, a.name)) {
        if (!valuesEqual(out[a.name], v)) return null;
      } else {
        if (goal.negated) evalErr('E_EVAL_UNBOUND', `否定目标变量未绑定: ${a.name}`, a, ctx);
        out[a.name] = v;
      }
    } else if (a.kind === 'Lit' || a.kind === 'EnumLit') {
      if (!valuesEqual(literalValue(a), v)) return null;
    } else {
      evalErr('E_EVAL_TYPE', '原子参数只允许变量或字面量', a, ctx);
    }
  }
  return out;
}

function compareOpEval(op, l, r) {
  if (op === '=') return valuesEqual(l, r);
  if (op === '<>') return !valuesEqual(l, r);
  if (op === '<') return compareValues(l, r) < 0;
  if (op === '<=') return compareValues(l, r) <= 0;
  if (op === '>') return compareValues(l, r) > 0;
  if (op === '>=') return compareValues(l, r) >= 0;
  return false;
}

// ---------- R4-7 确定性等值索引 ----------

/** 值类型无关的桶键：区分类型（number/string/boolean/null）并稳定序列化。 */
function valueKey(v) {
  if (typeof v === 'number') return 'n:' + (Object.is(v, -0) ? '0' : String(v));
  if (typeof v === 'string') return 's:' + v;
  if (typeof v === 'boolean') return v ? 'b:1' : 'b:0';
  if (v === null) return 'z:';
  return 'o:' + JSON.stringify(v);
}

/** 按（关系当前行数组, 行数）缓存某列的哈希桶；行数组增长/替换时自动重建。 */
function indexedColumnBuckets(pred, rows, col, ctx) {
  if (!ctx.eqIndex) ctx.eqIndex = new Map();
  const cacheKey = `${pred}#${col}`;
  let ent = ctx.eqIndex.get(cacheKey);
  if (!ent || ent.rows !== rows || ent.len !== rows.length) {
    const buckets = new Map();
    for (const row of rows) {
      const k = valueKey(row[col]);
      const arr = buckets.get(k);
      if (arr) arr.push(row);
      else buckets.set(k, [row]);
    }
    ent = { rows, len: rows.length, buckets };
    ctx.eqIndex.set(cacheKey, ent);
  }
  return ent.buckets;
}

/** 原子参数在某位置上的约束值（已绑定变量或字面量）；无约束返回 null。 */
function atomArgConstraint(goal, col, bindings) {
  const a = goal.args[col];
  if (a.kind === 'Var') {
    if (a.name === '_') return null;
    if (hasOwn(bindings, a.name)) return { value: bindings[a.name] };
    return null;
  }
  if (a.kind === 'Lit' || a.kind === 'EnumLit') return { value: literalValue(a) };
  return null;
}

/**
 * 等值索引候选行：取第一个有约束的列上的哈希桶（无约束退回全表）。
 * 仅减少候选行，匹配仍由 matchAtom 复核，语义与线性扫描等价。
 * 否定原子若含未绑定变量则退回线性扫描，保持 E_EVAL_UNBOUND 诊断行为。
 */
function atomCandidates(goal, rows, bindings, ctx) {
  if (!rows.length) return rows;
  if (ctx.disableIndex) return rows;
  let constrained = false;
  for (let i = 0; i < goal.args.length; i++) {
    const c = atomArgConstraint(goal, i, bindings);
    if (c) { constrained = true; break; }
  }
  if (!constrained) return rows;
  if (goal.negated) {
    for (let i = 0; i < goal.args.length; i++) {
      const a = goal.args[i];
      if (a.kind === 'Var' && a.name !== '_' && !hasOwn(bindings, a.name)) return rows;
    }
  }
  for (let i = 0; i < goal.args.length; i++) {
    const c = atomArgConstraint(goal, i, bindings);
    if (!c) continue;
    const buckets = indexedColumnBuckets(goal.pred, rows, i, ctx);
    return buckets.get(valueKey(c.value)) || [];
  }
  return rows;
}

function solveGoals(goals, initialBindings, ctx, options) {
  const info = options || null;
  let envs = [Object.assign(Object.create(null), initialBindings || {})];
  const positives = [];
  const assigns = [];
  const compares = [];
  const filters = [];
  const negated = [];
  for (const g of goals) {
    if (g.kind === 'Atom') {
      if (g.negated) negated.push(g);
      else positives.push(g);
    } else if (g.kind === 'Compare') {
      if (g.binding === 'assign') assigns.push(g);
      else compares.push(g);
    } else if (g.kind === 'Exists' || g.kind === 'In') {
      filters.push(g);
    }
  }

  // 1. 正原子（按书写顺序连接）
  for (const g of positives) {
    const rows = readRelation(g.pred, ctx);
    const next = [];
    for (const b of envs) {
      const cand = atomCandidates(g, rows, b, ctx);
      for (const row of cand) {
        tick(ctx, g);
        const nb = matchAtom(g, row, b, ctx);
        if (nb) next.push(nb);
      }
    }
    envs = next;
    if (envs.length === 0) { if (info) info.failedGoal = g; break; }
  }

  if (envs.length > 0) {
    // 2. 赋值（按依赖顺序，与书写顺序解耦）
    const remaining = assigns.slice();
    while (remaining.length > 0) {
      let progressed = false;
      for (let i = 0; i < remaining.length; i++) {
        const g = remaining[i];
        const vars = exprVarSet(g.rhs);
        let ready = true;
        for (const v of vars) {
          if (!hasOwn(envs[0], v)) { ready = false; break; }
        }
        if (!ready) continue;
        for (const b of envs) {
          tick(ctx, g);
          if (g.lhs.kind !== 'Var' || g.lhs.name === '_') {
            evalErr('E_EVAL_TYPE', '赋值左侧必须是变量', g.lhs, ctx);
          }
          if (hasOwn(b, g.lhs.name)) {
            evalErr('E_EVAL_TYPE', `赋值不得覆盖已绑定变量: ${g.lhs.name}`, g.lhs, ctx);
          }
          const v = evalExpr(g.rhs, b, ctx);
          b[g.lhs.name] = v;
        }
        remaining.splice(i, 1);
        i--;
        progressed = true;
      }
      if (!progressed) {
        evalErr('E_EVAL_UNBOUND', '赋值依赖无法满足（存在未绑定变量）', remaining[0], ctx);
      }
    }
    // 3. 比较过滤
    for (const g of compares) {
      const next = [];
      for (const b of envs) {
        tick(ctx, g);
        const l = evalExpr(g.lhs, b, ctx);
        const r = evalExpr(g.rhs, b, ctx);
        if (compareOpEval(g.op, l, r)) next.push(b);
      }
      envs = next;
      if (envs.length === 0) { if (info) info.failedGoal = g; break; }
    }
  }

  if (envs.length > 0) {
    // 4. 布尔目标过滤：EXISTS / IN（目标级）
    for (const g of filters) {
      const next = [];
      for (const b of envs) {
        tick(ctx, g);
        if (evalExpr(g, b, ctx) === true) next.push(b);
      }
      envs = next;
      if (envs.length === 0) { if (info) info.failedGoal = g; break; }
    }
  }

  if (envs.length > 0) {
    // 5. 否定目标：已绑定变量匹配到任意行使该绑定失败
    for (const g of negated) {
      const rows = readRelation(g.pred, ctx);
      const next = [];
      for (const b of envs) {
        let found = false;
        const cand = atomCandidates(g, rows, b, ctx);
        for (const row of cand) {
          tick(ctx, g);
          if (matchAtom(g, row, b, ctx)) { found = true; break; }
        }
        if (!found) next.push(b);
      }
      envs = next;
      if (envs.length === 0) { if (info) info.failedGoal = g; break; }
    }
  }
  return envs;
}

// ---------- rules + views ----------

function evalPlanOf(model) {
  if (Array.isArray(model.evalPlan) && model.evalPlan.length) return model.evalPlan;
  // 兜底（无视图模型）：按 strata 构建
  const plan = [];
  for (let s = 0; s < model.strata.length; s++) {
    if (model.strata[s].length) {
      plan.push({
        stratum: s, ruleIds: model.strata[s], views: [],
        order: [{ kind: 'rules', ids: model.strata[s], recursive: false }],
      });
    }
  }
  return plan;
}

/** 规则 SCC：最小不动点（新元组并入，直至无新元组）。 */
function runRuleFixpoint(ruleIds, ctx, derived, keySets) {
  const m = ctx.model;
  const rulesHere = ruleIds.map(rid => m.rules[Number(rid.slice(1))]);
  for (const rule of rulesHere) {
    if (derived[rule.name].length) {
      derived[rule.name] = [];
      keySets[rule.name] = new Set();
    }
  }
  let changed = true;
  let iterations = 0;
  const ruleNames = Array.from(new Set(rulesHere.map(r => r.name)));
  while (changed) {
    changed = false;
    iterations++;
    if (iterations > ctx.limit) {
      const first = rulesHere[0];
      evalErr('E_EVAL_LIMIT', `递归规则 ${ruleNames.join(', ')} 求值迭代次数超过上限 ${ctx.limit}`, first || null, ctx, {
        data: { reason: 'rule-fixpoint-iterations', rules: ruleNames, rule: ruleNames[0] || null, iterations, limit: ctx.limit },
      });
    }
    for (const rule of rulesHere) {
      ctx.ruleContext = { rules: ruleNames, rule: rule.name, iteration: iterations };
      try {
        tick(ctx, rule);
        const solutions = solveGoals(rule.body, Object.create(null), ctx);
        for (const b of solutions) {
          const tuple = rule.headArgs.map(n => b[n]);
          const key = JSON.stringify(tuple);
          if (!keySets[rule.name].has(key)) {
            keySets[rule.name].add(key);
            derived[rule.name].push(tuple);
            changed = true;
          }
        }
      } finally {
        ctx.ruleContext = null;
      }
    }
  }
}

/**
 * 视图节点（§4.2/§5.7）：执行时其依赖（规则/视图）已按拓扑序收敛。
 * - 非递归视图：求值一次，结果直接覆盖（不并入中间态）；
 * - 递归视图 SCC：每轮按当前状态重算并并入新行，直至无新行（最小不动点），最后按完整行升序规范化。
 */
function runViewNode(node, ctx, views) {
  const m = ctx.model;
  const names = node.names;
  for (const vn of names) views[vn] = [];
  if (!node.recursive && names.length === 1) {
    views[names[0]] = evalQueryAst(m.views[names[0]].query, ctx, null).rows;
    return;
  }
  let changed = true;
  let iterations = 0;
  while (changed) {
    changed = false;
    iterations++;
    if (iterations > ctx.limit) {
      const firstView = m.views[names[0]] || null;
      evalErr('E_EVAL_LIMIT', `递归视图 ${names.join(', ')} 迭代次数超过上限 ${ctx.limit}`, firstView, ctx, {
        data: { reason: 'view-recursion-iterations', views: names.slice(), view: names[0], iterations, limit: ctx.limit },
      });
    }
    for (const vn of names) {
      const view = m.views[vn];
      ctx.viewContext = { views: names.slice(), view: vn, iteration: iterations };
      let res;
      try {
        res = evalQueryAst(view.query, ctx, null);
      } finally {
        ctx.viewContext = null;
      }
      const prev = views[vn];
      const seen = new Set(prev.map(r => JSON.stringify(r)));
      let grew = false;
      for (const row of res.rows) {
        const k = JSON.stringify(row);
        if (seen.has(k)) continue;
        seen.add(k);
        prev.push(row);
        grew = true;
      }
      if (grew) changed = true;
    }
  }
  for (const vn of names) views[vn].sort(compareRow);
}

function evaluateRules(ctx) {
  const m = ctx.model;
  const derived = Object.create(null);
  const keySets = Object.create(null);
  for (const name of Object.keys(m.ruleGroups)) {
    derived[name] = [];
    keySets[name] = new Set();
  }
  const views = Object.create(null);
  for (const name of Object.keys(m.views || {})) views[name] = [];
  ctx.derived = derived;
  ctx.views = views;

  // 统一依赖求值计划（§5.7）：每层内按 SCC 拓扑序依次执行规则不动点节点与视图节点
  const plan = evalPlanOf(m);
  for (const step of plan) {
    const nodes = Array.isArray(step.order)
      ? step.order
      : [{ kind: 'rules', ids: step.ruleIds || [] }, { kind: 'views', names: step.views || [], recursive: true }];
    for (const node of nodes) {
      if (node.kind === 'rules') {
        if (node.ids && node.ids.length) runRuleFixpoint(node.ids, ctx, derived, keySets);
      } else if (node.kind === 'views') {
        if (node.names && node.names.length) runViewNode(node, ctx, views);
      }
    }
  }
  return derived;
}

function checkConstraints(ctx) {
  for (const c of ctx.model.constraints) {
    const solutions = solveGoals(c.body, Object.create(null), ctx);
    if (solutions.length > 0) {
      return { name: c.name, binding: solutions[0] };
    }
  }
  return null;
}

// ---------- queries ----------

function extendBindings(base, src, row) {
  const out = Object.create(base);
  const cols = src.schema.columns;
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    out[`${src.alias}.${col.name}`] = row[i];
    out[col.name] = row[i];
  }
  return out;
}

// ---------- R4-7 JOIN 等值哈希连接 ----------

/** 表达式是否引用右表别名（或无别名的同名列）、或含子查询（不可安全下推）。 */
function exprRefsRight(expr, rightAlias, rightCols) {
  if (!expr || typeof expr !== 'object') return false;
  if (Array.isArray(expr)) return expr.some(e => exprRefsRight(e, rightAlias, rightCols));
  if (expr.kind === 'ScalarSubquery' || expr.kind === 'Exists' || (expr.kind === 'In' && expr.query)) return true;
  if (expr.kind === 'Column') {
    if (expr.table != null) return expr.table === rightAlias;
    return rightCols.has(expr.name);
  }
  for (const k of Object.keys(expr)) {
    if (k === 'span' || k === 'kind') continue;
    const v = expr[k];
    if (v && typeof v === 'object' && exprRefsRight(v, rightAlias, rightCols)) return true;
  }
  return false;
}

/**
 * 识别 `右表别名.列 = 左表达式`（或对称）形式的 JOIN ON 等值条件；
 * 左表达式不引用右表别名时返回 { colIdx, leftExpr }，否则 null（退回嵌套循环）。
 */
function joinEqPlan(on, src) {
  if (!on || on.kind !== 'Binary' || on.op !== '=') return null;
  const cols = src.schema.columns;
  const colIdx = new Map(cols.map((c, i) => [c.name, i]));
  const rightCols = new Set(cols.map(c => c.name));
  const isRightCol = (e) => e && e.kind === 'Column' && e.table === src.alias && colIdx.has(e.name);
  let r = null;
  let l = null;
  if (isRightCol(on.lhs) && !exprRefsRight(on.rhs, src.alias, rightCols)) { r = on.lhs; l = on.rhs; }
  else if (isRightCol(on.rhs) && !exprRefsRight(on.lhs, src.alias, rightCols)) { r = on.rhs; l = on.lhs; }
  if (!r) return null;
  return { colIdx: colIdx.get(r.name), leftExpr: l };
}

function sourceRows(src, ctx, outerBindings) {
  if (src.derived) {
    const cache = ctx.qcache;
    if (cache) {
      const hit = cache.get(src.derived);
      if (hit !== undefined) return hit;
      const rows = evalQueryAst(src.derived, ctx, null).rows;
      cache.set(src.derived, rows);
      return rows;
    }
    return evalQueryAst(src.derived, ctx, null).rows;
  }
  return readRelation(src.name, ctx);
}

function sortRecords(records, orderBy) {
  if (orderBy) {
    records.sort((a, b) => {
      for (let i = 0; i < orderBy.length; i++) {
        let c = compareValues(a.orderKeys[i], b.orderKeys[i]);
        if (orderBy[i].desc) c = -c;
        if (c !== 0) return c;
      }
      return compareRow(a.values, b.values);
    });
  } else {
    records.sort((a, b) => compareRow(a.values, b.values));
  }
}

function dedupeValues(records) {
  const seen = new Set();
  const out = [];
  for (const r of records) {
    const key = JSON.stringify(r.values);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r.values);
  }
  return out;
}

function limitRows(out, limit) {
  if (limit == null) return out;
  return out.slice(0, Math.max(0, limit));
}

/** 聚合查询投影路径（§5.2、§5.3）。 */
function aggregateRecords(q, rows, ctx, outerBindings) {
  const groups = [];
  const groupBy = q.groupBy || [];
  if (groupBy.length) {
    const index = new Map();
    for (const b of rows) {
      tick(ctx, q);
      const keys = groupBy.map(g => evalExpr(g, b, ctx));
      const k = JSON.stringify(keys);
      let gi = index.get(k);
      if (gi === undefined) {
        gi = groups.length;
        index.set(k, gi);
        groups.push({ rows: [], sample: b });
      }
      groups[gi].rows.push(b);
    }
  } else {
    // 无 GROUP BY：整个输入为 1 组（0 行时仍为 1 个空组）
    groups.push({ rows, sample: rows.length ? rows[0] : null });
  }
  const records = [];
  const savedAgg = ctx.agg;
  try {
    for (const grp of groups) {
      const base = grp.sample || Object.create(outerBindings || null);
      ctx.agg = { rows: grp.rows };
      if (q.having) {
        tick(ctx, q.having);
        if (evalExpr(q.having, base, ctx) !== true) continue;
      }
      const values = [];
      const aliasMap = Object.create(null);
      for (let i = 0; i < q.select.length; i++) {
        tick(ctx, q);
        const v = evalExpr(q.select[i].expr, base, ctx);
        values.push(v);
        aliasMap[q.columns[i].name] = v;
      }
      let orderKeys = null;
      if (q.orderBy) {
        const ob = Object.create(base);
        for (const k of Object.keys(aliasMap)) ob[k] = aliasMap[k];
        orderKeys = q.orderBy.map(o => {
          tick(ctx, o);
          return evalExpr(o.expr, ob, ctx);
        });
      }
      records.push({ values, orderKeys });
    }
  } finally {
    ctx.agg = savedAgg;
  }
  return records;
}

function projectRecords(q, rows, ctx) {
  const star = q.select.length === 1 && q.select[0].expr == null;
  const records = [];
  for (const b of rows) {
    tick(ctx, q);
    const values = [];
    const aliasMap = Object.create(null);
    if (star) {
      for (const src of q.sources) {
        for (const col of src.schema.columns) {
          const key = `${src.alias}.${col.name}`;
          if (!(key in b)) evalErr('E_EVAL_UNBOUND', `查询列未绑定: ${key}`, q, ctx);
          values.push(b[key]);
        }
      }
    } else {
      for (let i = 0; i < q.select.length; i++) {
        const v = evalExpr(q.select[i].expr, b, ctx);
        values.push(v);
        aliasMap[q.columns[i].name] = v;
      }
    }
    let orderKeys = null;
    if (q.orderBy) {
      const ob = Object.create(b);
      for (const k of Object.keys(aliasMap)) ob[k] = aliasMap[k];
      orderKeys = q.orderBy.map(o => {
        tick(ctx, o);
        return evalExpr(o.expr, ob, ctx);
      });
    }
    records.push({ values, orderKeys });
  }
  return records;
}

function evalCoreQuery(q, ctx, outerBindings, asBranch) {
  const sources = q.sources || [];
  let rows = [Object.create(outerBindings || null)];
  // FROM
  {
    const src = sources[0];
    const relRows = sourceRows(src, ctx, outerBindings);
    const next = [];
    for (const base of rows) {
      for (const row of relRows) {
        tick(ctx, q);
        next.push(extendBindings(base, src, row));
      }
    }
    rows = next;
  }
  // JOIN ... ON
  for (let j = 0; j < q.joins.length; j++) {
    if (rows.length === 0) break;
    const join = q.joins[j];
    const src = sources[j + 1];
    const relRows = sourceRows(src, ctx, outerBindings);
    const next = [];
    const plan = ctx.disableIndex ? null : joinEqPlan(join.on, src);
    if (plan) {
      // 等值哈希连接：按右表列建桶（保持 relRows 相对顺序），再对候选行完整求值 join.on
      const buckets = new Map();
      for (const row of relRows) {
        const k = valueKey(row[plan.colIdx]);
        const arr = buckets.get(k);
        if (arr) arr.push(row);
        else buckets.set(k, [row]);
      }
      for (const base of rows) {
        const lv = evalExpr(plan.leftExpr, base, ctx);
        const cand = buckets.get(valueKey(lv));
        if (!cand) continue;
        for (const row of cand) {
          tick(ctx, join);
          const nb = extendBindings(base, src, row);
          if (evalExpr(join.on, nb, ctx) === true) next.push(nb);
        }
      }
    } else {
      for (const base of rows) {
        for (const row of relRows) {
          tick(ctx, join);
          const nb = extendBindings(base, src, row);
          if (evalExpr(join.on, nb, ctx) === true) next.push(nb);
        }
      }
    }
    rows = next;
  }
  // WHERE
  if (q.where && rows.length) {
    const next = [];
    for (const b of rows) {
      tick(ctx, q.where);
      if (evalExpr(q.where, b, ctx) === true) next.push(b);
    }
    rows = next;
  }
  // 分组/聚合/投影/排序
  const records = q.isAggregate ? aggregateRecords(q, rows, ctx, outerBindings) : projectRecords(q, rows, ctx);
  const orderBy = asBranch ? null : q.orderBy;
  const limit = asBranch ? null : q.limit;
  sortRecords(records, orderBy);
  const out = dedupeValues(records);
  if (out.length > MAX_QUERY_ROWS) {
    evalErr('E_EVAL_LIMIT', `查询结果行数超过上限 ${MAX_QUERY_ROWS}`, q, ctx, {
      data: { reason: 'query-rows', rows: out.length, limit: MAX_QUERY_ROWS },
    });
  }
  return { rows: limitRows(out, limit), total: out.length };
}

function evalQueryAst(q, ctx, outerBindings) {
  if (!q.isUnion) return evalCoreQuery(q, ctx, outerBindings, false);
  const seen = new Set();
  const merged = [];
  const branches = [evalCoreQuery(q, ctx, outerBindings, true)];
  for (const br of q.unions) branches.push(evalCoreQuery(br, ctx, outerBindings, true));
  for (const res of branches) {
    for (const row of res.rows) {
      const key = JSON.stringify(row);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(row);
    }
  }
  if (merged.length > MAX_QUERY_ROWS) {
    evalErr('E_EVAL_LIMIT', `查询结果行数超过上限 ${MAX_QUERY_ROWS}`, q, ctx, {
      data: { reason: 'query-rows', rows: merged.length, limit: MAX_QUERY_ROWS },
    });
  }
  let out;
  if (q.orderBy) {
    const records = merged.map(values => {
      const ob = Object.create(null);
      for (let i = 0; i < q.columns.length; i++) ob[q.columns[i].name] = values[i];
      const orderKeys = q.orderBy.map(o => {
        tick(ctx, o);
        return evalExpr(o.expr, ob, ctx);
      });
      return { values, orderKeys };
    });
    sortRecords(records, q.orderBy);
    out = records.map(r => r.values);
  } else {
    out = merged.slice().sort(compareRow);
  }
  return { rows: limitRows(out, q.limit), total: merged.length };
}

function evalQuery(query, ctx) {
  const prevCache = ctx.qcache;
  ctx.qcache = new Map();
  try {
    const res = evalQueryAst(query, ctx, null);
    return { columns: query.columns, rows: res.rows, total: res.total };
  } finally {
    ctx.qcache = prevCache;
  }
}

module.exports = {
  makeCtx,
  evaluateRules,
  checkConstraints,
  solveGoals,
  evalExpr,
  evalQuery,
  evalQueryAst,
  readRelation,
  filterVisibleRows,
  compareValues,
  compareRow,
  valuesEqual,
  tick,
  normalizeLimit,
  DEFAULT_LIMIT,
  MAX_QUERY_ROWS,
};
