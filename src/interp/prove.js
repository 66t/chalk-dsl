'use strict';

/**
 * CHALK R4-6 证明树（analyze.prove 内核）。
 * 规范：docs/spec/CHALK-R4-SUBSET.md §6.3。
 *
 * 只读：在独立求值上下文上重算规则/视图（不触碰实例 RNG/revision/日志），
 * 再按确定性顺序（规则 id 升序、关系行稳定顺序）搜索首个证明。
 */

const { ChalkError } = require('../core/diagnostics');
const {
  makeCtx, evaluateRules, readRelation, evalExpr, valuesEqual, compareValues, tick,
} = require('./eval');

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function proveErr(code, message, extra) {
  throw new ChalkError(code, message, { phase: 'query', data: extra });
}

function relKind(model, name) {
  if (model.tables[name]) return model.tables[name].storage === 'save' ? 'save-table' : 'table';
  if (model.ruleGroups[name]) return 'rule';
  if (model.views && hasOwn(model.views, name)) return 'view';
  return null;
}

function relationArity(model, name) {
  const kind = relKind(model, name);
  if (kind === 'table' || kind === 'save-table') return model.tables[name].columns.length;
  if (kind === 'rule') return model.ruleGroups[name].arity;
  if (kind === 'view') return model.views[name].columns.length;
  return null;
}

function compareRuleId(a, b) {
  const na = Number(String(a).replace(/^r/, ''));
  const nb = Number(String(b).replace(/^r/, ''));
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return String(a) < String(b) ? -1 : (String(a) > String(b) ? 1 : 0);
}

function exprVarSet(expr, out = new Set()) {
  if (!expr || typeof expr !== 'object') return out;
  if (Array.isArray(expr)) { for (const x of expr) exprVarSet(x, out); return out; }
  if (expr.kind === 'Var') { if (expr.name !== '_') out.add(expr.name); return out; }
  for (const [k, v] of Object.entries(expr)) {
    if (k === 'span' || k === 'kind' || k === 'binding') continue;
    if (v && typeof v === 'object') exprVarSet(v, out);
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

function literalOf(a) {
  return a.kind === 'Lit' ? a.value : a.name;
}

/** 与 eval.matchAtom 同语义（正向/否定共用）。 */
function matchRow(goal, row, bindings) {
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
        if (goal.negated) proveErr('E_EVAL_UNBOUND', `否定目标变量未绑定: ${a.name}`);
        out[a.name] = v;
      }
    } else if (a.kind === 'Lit' || a.kind === 'EnumLit') {
      if (!valuesEqual(literalOf(a), v)) return null;
    } else {
      proveErr('E_EVAL_TYPE', '原子参数只允许变量或字面量');
    }
  }
  return out;
}

/** 规则体中由赋值（`x = expr`）定义的变量名集合。 */
function assignedVarsOf(rule) {
  const out = new Set();
  for (const g of rule.body || []) {
    if (g && g.kind === 'Compare' && g.binding === 'assign' && g.lhs && g.lhs.kind === 'Var' && g.lhs.name !== '_') {
      out.add(g.lhs.name);
    }
  }
  return out;
}

function unifyHead(rule, tuple, deferred) {
  const b = Object.create(null);
  for (let i = 0; i < rule.headArgs.length; i++) {
    const name = rule.headArgs[i];
    const val = tuple[i];
    if (name === '_') continue;
    // 体赋值定义的头部变量（如 `atk = base + amt`）不预先绑定：
    // 其值由体求解得出，再与目标元组比对；否则会误触“赋值不得覆盖已绑定变量”。
    if (deferred && deferred.has(name)) continue;
    if (hasOwn(b, name)) {
      if (!valuesEqual(b[name], val)) return null;
    } else {
      b[name] = val;
    }
  }
  return b;
}

/** 头统一时延后的赋值变量：体求解后必须与目标元组对应位置相等。 */
function deferredHeadMatch(rule, deferred, binding, tuple) {
  for (let i = 0; i < rule.headArgs.length; i++) {
    const name = rule.headArgs[i];
    if (!deferred.has(name)) continue;
    if (!hasOwn(binding, name)) return false;
    if (!valuesEqual(binding[name], tuple[i])) return false;
  }
  return true;
}

function consume(state) {
  if (state.nodes >= state.limit) {
    state.truncated = true;
    return false;
  }
  state.nodes++;
  return true;
}

function truncatedNode(relation, tuple) {
  return { kind: 'truncated', relation, tuple: tuple.slice() };
}

function planSequence(rule, binding) {
  const positives = [];
  const assigns = [];
  const compares = [];
  const filters = [];
  const negated = [];
  for (const g of rule.body || []) {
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
  // 赋值依赖排序（与 eval.solveGoals 同口径）：按正原子绑定后的变量集合判断就绪
  const bound = new Set(Object.keys(binding));
  for (const g of positives) {
    for (const a of g.args) if (a.kind === 'Var' && a.name !== '_') bound.add(a.name);
  }
  const remaining = assigns.slice();
  const orderedAssigns = [];
  while (remaining.length > 0) {
    let progressed = false;
    for (let i = 0; i < remaining.length; i++) {
      const g = remaining[i];
      const vars = exprVarSet(g.rhs);
      let ready = true;
      for (const v of vars) if (!bound.has(v)) { ready = false; break; }
      if (!ready) continue;
      orderedAssigns.push(g);
      if (g.lhs && g.lhs.kind === 'Var') bound.add(g.lhs.name);
      remaining.splice(i, 1);
      i--;
      progressed = true;
    }
    if (!progressed) {
      // 依赖无法满足：交由赋值执行阶段抛出与 solveGoals 同码错误
      for (const g of remaining) orderedAssigns.push(g);
      break;
    }
  }
  return positives.concat(orderedAssigns, compares, filters, negated);
}

function runSequence(seq, index, binding, children, state, path) {
  if (index >= seq.length) return { binding, children };
  const g = seq[index];
  const ctx = state.ctx;

  if (g.kind === 'Atom') {
    const rows = readRelation(g.pred, ctx);
    if (g.negated) {
      for (const row of rows) {
        tick(ctx, g);
        if (matchRow(g, row, binding)) return null;
      }
      return runSequence(seq, index + 1, binding, children, state, path);
    }
    for (const row of rows) {
      tick(ctx, g);
      const nb = matchRow(g, row, binding);
      if (!nb) continue;
      const snapshot = state.nodes;
      const child = proveNode(g.pred, row, state, path);
      if (!child) { state.nodes = snapshot; continue; }
      const res = runSequence(seq, index + 1, nb, children.concat([child]), state, path);
      if (res) return res;
      state.nodes = snapshot;
    }
    return null;
  }

  if (g.kind === 'Compare') {
    if (g.binding === 'assign') {
      if (!g.lhs || g.lhs.kind !== 'Var' || g.lhs.name === '_') {
        proveErr('E_EVAL_TYPE', '赋值左侧必须是变量');
      }
      if (hasOwn(binding, g.lhs.name)) {
        proveErr('E_EVAL_TYPE', `赋值不得覆盖已绑定变量: ${g.lhs.name}`);
      }
      const v = evalExpr(g.rhs, binding, ctx);
      const nb = Object.create(null);
      for (const k of Object.keys(binding)) nb[k] = binding[k];
      nb[g.lhs.name] = v;
      return runSequence(seq, index + 1, nb, children, state, path);
    }
    tick(ctx, g);
    const l = evalExpr(g.lhs, binding, ctx);
    const r = evalExpr(g.rhs, binding, ctx);
    if (!compareOpEval(g.op, l, r)) return null;
    return runSequence(seq, index + 1, binding, children, state, path);
  }

  // Exists / In 目标级过滤器
  tick(ctx, g);
  if (evalExpr(g, binding, ctx) !== true) return null;
  return runSequence(seq, index + 1, binding, children, state, path);
}

function proveNode(relation, tuple, state, path) {
  const model = state.model;
  const key = relation + '\u0000' + JSON.stringify(tuple);
  if (path.has(key)) {
    if (!consume(state)) return { node: truncatedNode(relation, tuple) };
    return { node: { kind: 'cycle', relation, tuple: tuple.slice() } };
  }
  const kind = relKind(model, relation);

  if (kind === 'table' || kind === 'save-table') {
    const t = model.tables[relation];
    if (!consume(state)) return { node: truncatedNode(relation, tuple) };
    const source = { kind, row: tuple.slice() };
    if (t.span) source.span = t.span;
    return { node: { kind: 'fact', relation, tuple: tuple.slice(), source } };
  }
  if (kind === 'view') {
    const v = model.views[relation];
    if (!consume(state)) return { node: truncatedNode(relation, tuple) };
    const source = { kind: 'view', row: tuple.slice() };
    if (v.span) source.span = v.span;
    return { node: { kind: 'fact', relation, tuple: tuple.slice(), source } };
  }
  if (kind !== 'rule') return null;

  const group = model.ruleGroups[relation];
  const rules = group.rules.slice().sort((a, b) => compareRuleId(a.id, b.id));
  path.add(key);
  let lastSnapshot = state.nodes;
  for (const rule of rules) {
    const deferred = assignedVarsOf(rule);
    const binding = unifyHead(rule, tuple, deferred);
    if (!binding) continue;
    if (!consume(state)) {
      state.nodes = lastSnapshot;
      path.delete(key);
      return { node: truncatedNode(relation, tuple) };
    }
    const seq = planSequence(rule, binding);
    const solved = runSequence(seq, 0, binding, [], state, path);
    if (!solved || !deferredHeadMatch(rule, deferred, solved.binding, tuple)) {
      state.nodes = lastSnapshot;
      continue;
    }
    const childNodes = solved.children.map(c => c.node);
    // 规范 §6.3：分支仅由循环支持且无基础推导时不算证明 → 回滚该分支并尝试下一条规则
    const cyclicOnly = childNodes.length > 0 && childNodes.every(c => c.kind === 'cycle');
    if (cyclicOnly) {
      state.nodes = lastSnapshot;
      continue;
    }
    const plainBinding = {};
    for (const k of Object.keys(solved.binding)) plainBinding[k] = solved.binding[k];
    const node = {
      kind: 'rule',
      relation,
      tuple: tuple.slice(),
      rule: { id: rule.id, stratum: rule.stratum, span: rule.span || null },
      binding: plainBinding,
      children: childNodes,
    };
    path.delete(key);
    return { node };
  }
  state.nodes = lastSnapshot;
  path.delete(key);
  if (state.truncated) return { node: truncatedNode(relation, tuple) };
  return null;
}

/**
 * @param {object} options { model, staticTables, saveTables, relation, tuple, limit?, evalLimit? }
 * @returns {{proven:boolean, proof:object|null, nodes:number, truncated:boolean}}
 */
function proveTuple(options) {
  const { model, relation, tuple } = options;
  const limit = options.limit == null ? 200 : options.limit;
  const ctx = makeCtx({
    model,
    staticTables: options.staticTables || {},
    saveTables: options.saveTables || {},
    phase: 'query',
    limit: options.evalLimit == null ? 200000 : options.evalLimit,
    actor: options.actor,
  });
  evaluateRules(ctx);
  const rows = readRelation(relation, ctx);
  const tupleArr = tuple.slice();
  const proven = rows.some(r => r.length === tupleArr.length && r.every((v, i) => valuesEqual(v, tupleArr[i])));
  if (!proven) return { proven: false, proof: null, nodes: 0, truncated: false };

  const state = { nodes: 0, limit, truncated: false, ctx, model };
  const path = new Set();
  if (state.nodes >= state.limit) {
    state.truncated = true;
    return { proven: true, proof: truncatedNode(relation, tupleArr), nodes: 0, truncated: true };
  }
  const found = proveNode(relation, tupleArr, state, path);
  if (!found) {
    if (state.truncated) {
      return { proven: true, proof: truncatedNode(relation, tupleArr), nodes: state.nodes, truncated: true };
    }
    // proven 为真说明关系已由求值成立，此处仅防御性兜底（不伪称截断）
    return { proven: true, proof: null, nodes: state.nodes, truncated: false };
  }
  return { proven: true, proof: found.node, nodes: state.nodes, truncated: state.truncated };
}

module.exports = { proveTuple, relationArity };
