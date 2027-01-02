'use strict';

const { ChalkError } = require('../core/diagnostics');
const { languageVersion, is02 } = require('../core/lang');

const BUILTIN_TYPES = ['Int', 'Float', 'Bool', 'String'];

function expansionRelated(ef) {
  if (!ef) return [];
  const rel = [];
  for (const f of ef.frames || []) {
    rel.push({ kind: 'expansion', template: f.template, file: f.file, line: f.line, col: f.col });
  }
  if (ef.templateDecl) rel.push(Object.assign({}, ef.templateDecl));
  return rel;
}

function err(code, message, node, extra = {}) {
  const s = node && node.span ? node.span : (node || {});
  const ef = node && node.expandedFrom;
  const related = ef ? expansionRelated(ef) : (extra.related || []);
  const msg = ef ? `模板 ${ef.template} 展开产物: ${message}` : message;
  const opts = Object.assign({
    file: s.file || null, line: s.line || null, col: s.col || null,
    phase: 'load', related,
  }, extra);
  opts.related = related;
  throw new ChalkError(code, msg, opts);
}

function isNumeric(t) { return t === 'Int' || t === 'Float'; }
function isUnknown(t) { return t == null; }
function sameType(a, b) {
  if (isUnknown(a) || isUnknown(b)) return true;
  return a === b;
}
function isScalarType(t) { return t === 'Int' || t === 'Float' || t === 'String' || t === 'Bool'; }
function isComparable(a, b) {
  if (isUnknown(a) || isUnknown(b)) return true;
  if (a === b) return true;
  // R5-2（0.4）：VIEWER（Actor）可与任意标量列/字面量比较（运行时严格相等，不同型即不等）
  if (a === 'Actor' || b === 'Actor') {
    const other = a === 'Actor' ? b : a;
    return other === 'Actor' || isScalarType(other);
  }
  return isNumeric(a) && isNumeric(b);
}

/** R5-2（0.4）：VISIBLE WHEN 谓词的结构预检（不支持表限定列名/子查询/模板参数；未知列报 E_SEM_UNDEFINED）。 */
function checkVisibilityPredicate(node, tableName, colNames) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const n of node) checkVisibilityPredicate(n, tableName, colNames);
    return;
  }
  if (node.kind === 'Column') {
    err('E_SEM_UNDEFINED', `可见性谓词不支持表限定列名，请直接使用列名: ${node.table ? node.table + '.' : ''}${node.name}`, node);
  }
  if (node.kind === 'ScalarSubquery' || node.kind === 'Exists' || (node.kind === 'In' && node.query)) {
    err('E_SEM_SUBQUERY', '可见性谓词不支持子查询', node);
  }
  if (node.kind === 'ParamRef') {
    err('E_SEM_UNDEFINED', '可见性谓词不支持模板参数', node);
  }
  if (node.kind === 'Var' && node.name !== '_' && !colNames.has(node.name)) {
    err('E_SEM_UNDEFINED', `表 ${tableName} 的可见性谓词引用了未知列: ${node.name}`, node);
  }
  for (const k of Object.keys(node)) {
    if (k === 'span' || k === 'kind') continue;
    const v = node[k];
    if (v && typeof v === 'object') checkVisibilityPredicate(v, tableName, colNames);
  }
}

const AGG_FUNCS = new Set(['COUNT', 'SUM', 'MIN', 'MAX', 'PRODUCT']);

function walkVars(node, out = new Set()) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { for (const n of node) walkVars(n, out); return out; }
  if (node.kind === 'Var' || node.kind === 'VarRef') {
    if (node.name !== '_') out.add(node.name);
    return out;
  }
  for (const [k, v] of Object.entries(node)) {
    if (k === 'span' || k === 'kind') continue;
    if (v && typeof v === 'object') walkVars(v, out);
  }
  return out;
}

function allVarsBound(expr, bound) {
  for (const v of walkVars(expr)) if (!bound.has(v)) return false;
  return true;
}

function typeOfLiteral(node, model) {
  if (node.kind === 'Lit') return node.type;
  if (node.kind === 'EnumLit') {
    const owner = model.enumValueType[node.name];
    if (!owner) err('E_TYPE_ENUM', `未声明的枚举值 @${node.name}`, node);
    return owner;
  }
  return null;
}

/**
 * 表达式类型推导。ctx:
 *  - bound: Map<string, type|null>          （规则/操作模式）
 *  - allowRandom: boolean
 *  - query: {sources, selectAliases}       （查询模式，Column 节点）
 */
function inferExpr(expr, ctx, model) {
  if (!expr) return null;
  switch (expr.kind) {
    case 'Lit':
    case 'EnumLit':
      return typeOfLiteral(expr, model);
    case 'Var': {
      if (expr.name === '_') err('E_SEM_UNBOUND', '匿名变量 _ 不能用于表达式', expr);
      if (!ctx.bound || !ctx.bound.has(expr.name)) {
        err('E_SEM_UNBOUND', `变量未绑定: ${expr.name}`, expr);
      }
      return ctx.bound.get(expr.name);
    }
    case 'Column': {
      const r = resolveColumn(expr, ctx);
      expr.resolvedRef = r.ref || null;
      expr.resolvedAlias = Boolean(r.viaAlias);
      if (ctx.st && r.level && ctx.query && r.level !== ctx.query) {
        for (const sub of ctx.st.subStack) sub.__refLevels.add(r.level.id);
      }
      return r.type;
    }
    case 'Actor': {
      if (!ctx.allowActor) err('E_SEM_UNDEFINED', 'VIEWER 只能用于 VISIBLE WHEN 谓词', expr);
      return 'Actor';
    }
    case 'Star':
      err('E_SEM_ARITY', '* 只能用于 COUNT(*)', expr);
      break;
    case 'Unary': {
      const t = inferExpr(expr.expr, ctx, model);
      if (expr.op === '-') {
        if (!isUnknown(t) && !isNumeric(t)) err('E_TYPE_MISMATCH', '一元负号只能用于数值', expr);
        return t;
      }
      if (expr.op === 'NOT') {
        if (!isUnknown(t) && t !== 'Bool') err('E_TYPE_MISMATCH', 'NOT 只能用于 Bool', expr);
        return 'Bool';
      }
      err('E_TYPE_MISMATCH', `未知一元运算 ${expr.op}`, expr);
      break;
    }
    case 'Binary': {
      const lt = inferExpr(expr.lhs, ctx, model);
      const rt = inferExpr(expr.rhs, ctx, model);
      const op = expr.op;
      if (op === 'AND' || op === 'OR') {
        if (!isUnknown(lt) && lt !== 'Bool') err('E_TYPE_MISMATCH', `${op} 左操作数必须为 Bool`, expr);
        if (!isUnknown(rt) && rt !== 'Bool') err('E_TYPE_MISMATCH', `${op} 右操作数必须为 Bool`, expr);
        return 'Bool';
      }
      if (['+', '-', '*', '/', '%'].includes(op)) {
        if (!isUnknown(lt) && !isNumeric(lt)) err('E_TYPE_MISMATCH', `算术运算 ${op} 需要数值`, expr);
        if (!isUnknown(rt) && !isNumeric(rt)) err('E_TYPE_MISMATCH', `算术运算 ${op} 需要数值`, expr);
        if (isUnknown(lt) || isUnknown(rt)) return isUnknown(lt) && isUnknown(rt) ? null : (lt || rt);
        return (lt === 'Float' || rt === 'Float') ? 'Float' : 'Int';
      }
      if (op === '=' || op === '<>' || op === '<' || op === '<=' || op === '>' || op === '>=') {
        if (op === '=' || op === '<>') {
          if (!isComparable(lt, rt)) err('E_TYPE_MISMATCH', `比较运算 ${op} 两侧类型不一致: ${lt} / ${rt}`, expr);
        } else if ((!isUnknown(lt) && !isNumeric(lt)) || (!isUnknown(rt) && !isNumeric(rt))) {
          err('E_TYPE_MISMATCH', `大小比较 ${op} 需要数值`, expr);
        }
        return 'Bool';
      }
      err('E_TYPE_MISMATCH', `未知二元运算 ${op}`, expr);
      break;
    }
    case 'Call': {
      // 0.2 标量边界函数（S-07，DEC-03 C4）：MAX/MIN 2 参、CLAMP 3 参；仅 0.2 生效，0.1 契约不变。
      const boundaryScalar = is02() && (
        ((expr.name === 'MAX' || expr.name === 'MIN') && expr.args.length === 2) ||
        (expr.name === 'CLAMP' && expr.args.length === 3));
      if (AGG_FUNCS.has(expr.name) && !boundaryScalar) {
        if (!ctx.agg || !ctx.agg.allowed || ctx.agg.inAgg) {
          err('E_SEM_AGG_POSITION', `聚合 ${expr.name} 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套`, expr);
        }
        if (expr.args.length !== 1) err('E_SEM_ARITY', `聚合 ${expr.name} 需要恰好 1 个参数`, expr);
        const arg = expr.args[0];
        if (arg.kind === 'Star') {
          if (expr.name !== 'COUNT') err('E_SEM_ARITY', '只有 COUNT 允许 * 参数', expr);
          expr.isAggregate = true;
          if (ctx.agg.onAgg) ctx.agg.onAgg();
          return 'Int';
        }
        // 聚合实参内允许非相关标量子查询（A13 统一口径：与 `SUM(x + (SELECT …))` 一致，逐行求值且每组为常量）；
        // 引用当前层列的相关子查询由本层最终聚合判定统一报 E_SEM_AGG_GROUP（见 analyzeCore 末尾）。
        const innerCtx = Object.assign({}, ctx, { agg: Object.assign({}, ctx.agg, { inAgg: true }) });
        const t = inferExpr(arg, innerCtx, model);
        expr.isAggregate = true;
        if (ctx.agg.onAgg) ctx.agg.onAgg();
        if (expr.name === 'COUNT') return 'Int';
        if (t != null && !isNumeric(t)) err('E_TYPE_MISMATCH', `聚合 ${expr.name} 需要数值实参，实际 ${t}`, expr);
        return t;
      }
      // 0.2 标量边界函数类型推导：实参须为数值，返回 Int/Float（Float 优先）。
      if (boundaryScalar) {
        let out = null;
        for (const a of expr.args) {
          const at = inferExpr(a, ctx, model);
          if (at != null && !isUnknown(at) && !isNumeric(at)) err('E_TYPE_MISMATCH', `${expr.name} 参数必须为数值`, expr);
          if (at === 'Float') out = 'Float';
          else if (out !== 'Float' && at === 'Int') out = 'Int';
        }
        return out || 'Int';
      }
      // 0.2 CLAMP 非 3 参 → E_SEM_ARITY（DEC-03 定案）；0.1 无 CLAMP，落到未知函数。
      if (is02() && expr.name === 'CLAMP') {
        err('E_SEM_ARITY', `CLAMP 需要 3 个参数 (x, lo, hi)，实际 ${expr.args.length}`, expr);
      }
      if (expr.name === 'RANDOM' || expr.name === 'ROLL') {
        if (!ctx.allowRandom) err('E_RANDOM_POSITION', `${expr.name} 只能出现在 OPERATION.WHERE`, expr);
        if (expr.name === 'ROLL') err('E_RANDOM_POSITION', 'ROLL 不在 R1 词法范围；请使用 RANDOM(lo, hi)', expr);
        if (expr.args.length !== 2) err('E_SEM_ARITY', 'RANDOM 需要 2 个参数 (lo, hi)', expr);
        const a = inferExpr(expr.args[0], ctx, model);
        const b = inferExpr(expr.args[1], ctx, model);
        if ((!isUnknown(a) && a !== 'Int') || (!isUnknown(b) && b !== 'Int')) {
          err('E_TYPE_MISMATCH', 'RANDOM 参数必须为 Int', expr);
        }
        return 'Int';
      }
      err('E_SEM_UNDEFINED', `未知函数: ${expr.name}`, expr);
      break;
    }
    case 'ScalarSubquery': {
      const cols = analyzeSubqueryNode(expr.query, expr, 'scalar', ctx, model);
      return cols[0].type;
    }
    case 'Exists': {
      analyzeSubqueryNode(expr.query, expr, 'exists', ctx, model);
      return 'Bool';
    }
    case 'In': {
      const lt = inferExpr(expr.lhs, ctx, model);
      if (expr.items) {
        if (!expr.items.length) err('E_SEM_ARITY', 'IN 值列表不能为空', expr);
        for (const it of expr.items) {
          const it2 = inferExpr(it, ctx, model);
          if (!isComparable(lt, it2)) err('E_TYPE_MISMATCH', `IN 两侧类型不一致: ${lt} / ${it2}`, expr);
        }
      } else {
        const cols = analyzeSubqueryNode(expr.query, expr, 'in', ctx, model);
        if (!isComparable(lt, cols[0].type)) {
          err('E_TYPE_MISMATCH', `IN 子查询列类型不一致: ${lt} / ${cols[0].type}`, expr);
        }
      }
      return 'Bool';
    }
    default:
      err('E_SEM_UNDEFINED', `不支持的表达式节点: ${expr.kind}`, expr);
  }
  return null;
}

function lookupRelation(model, name, node) {
  const rel = model.relations[name];
  if (!rel) err('E_SEM_UNDEFINED', `未声明的表或关系: ${name}`, node);
  return rel;
}

function checkLiteralForType(node, expected, model, code = 'E_TYPE_MISMATCH') {
  if (!expected) return;
  const actual = typeOfLiteral(node, model);
  if (!actual) return;
  if (actual !== expected) {
    err(code, `类型不匹配：期望 ${expected}，实际 ${actual}`, node);
  }
}

function bindVar(bound, name, type, node) {
  if (!name || name === '_') return false;
  if (bound.has(name)) {
    const old = bound.get(name);
    if (!sameType(old, type)) {
      err('E_TYPE_MISMATCH', `变量 ${name} 类型冲突: ${old} / ${type}`, node);
    }
    if (old == null && type != null) { bound.set(name, type); return true; }
    return false;
  }
  bound.set(name, type == null ? null : type);
  return true;
}

/**
 * 命名绑定 desugar（ADR-0025）：把 `P(col: term, …)` 就地展开为按列序的位置原子。
 * 未列出的列填匿名变量 `_`；列名须存在于关系 schema；同一原子内不得重复列。
 * 展开后与等价位置写法语义完全一致——求值 / prove / 依赖图零改动。
 */
function expandNamedColumns(goal, rel) {
  const indexByName = new Map();
  for (let i = 0; i < rel.columns.length; i++) indexByName.set(rel.columns[i].name, i);
  const slots = new Array(rel.columns.length).fill(null);
  const seen = new Set();
  for (const p of goal.named) {
    const idx = indexByName.get(p.column);
    if (idx === undefined) err('E_SEM_UNDEFINED', `关系 ${goal.pred} 没有列: ${p.column}`, p.term || goal);
    if (seen.has(p.column)) err('E_SEM_DUPLICATE', `关系 ${goal.pred} 命名绑定列重复: ${p.column}`, p.term || goal);
    seen.add(p.column);
    slots[idx] = p.term;
  }
  goal.args = slots.map(t => t || { kind: 'Var', name: '_', span: goal.span });
  delete goal.named;
}

function checkAtom(goal, bound, ctx, model) {
  const rel = lookupRelation(model, goal.pred, goal);
  if (goal.named) expandNamedColumns(goal, rel);
  if (goal.args.length !== rel.arity) {
    err('E_SEM_ARITY', `关系 ${goal.pred} 需要 ${rel.arity} 个参数，实际 ${goal.args.length}`, goal);
  }
  let changed = false;
  for (let i = 0; i < goal.args.length; i++) {
    const a = goal.args[i];
    const expected = rel.columns[i].type;
    if (a.kind === 'Var') {
      if (a.name === '_') continue;
      if (!goal.negated) changed = bindVar(bound, a.name, expected, a) || changed;
      else if (!bound.has(a.name)) err('E_SEM_UNSAFE_NEGATION', `否定目标变量未绑定: ${a.name}`, a);
      else if (!sameType(bound.get(a.name), expected)) {
        err('E_TYPE_MISMATCH', `否定目标变量 ${a.name} 类型冲突`, a);
      }
    } else if (a.kind === 'Lit' || a.kind === 'EnumLit') {
      checkLiteralForType(a, expected, model);
    } else {
      err('E_SEM_UNBOUND', '原子参数只允许变量或字面量', a);
    }
  }
  return changed;
}

/**
 * 分析一组合取目标（与目标书写顺序无关）：
 * 1) 所有正原子先完成变量绑定与类型检查；
 * 2) `=` 目标仅当左侧是尚未绑定的变量且右侧变量全部已绑定时才标注为 assign；
 *    赋值链按依赖关系迭代收敛，其余 `=` 一律为 compare；
 * 3) 否定目标在绑定完成后检查安全域；比较目标做类型检查。
 * 会就地标注 Compare.binding = 'assign' | 'compare'。
 */
function analyzeGoals(goals, initialBound, opts, model) {
  const bound = new Map(initialBound || []);
  const allowRandom = Boolean(opts && opts.allowRandom);
  for (const g of goals) if (g.kind === 'Compare') g.binding = undefined;

  // Pass A: 正原子绑定（固定点，直到关系列类型不再变化）
  for (let round = 0; round <= goals.length; round++) {
    let changed = false;
    for (const g of goals) {
      if (g.kind === 'Atom' && !g.negated) changed = checkAtom(g, bound, opts, model) || changed;
    }
    if (!changed) break;
  }

  // Pass B: 赋值分类固定点（按依赖关系，与书写顺序解耦）
  const assignDone = new Set();
  for (let round = 0; round <= goals.length; round++) {
    let changed = false;
    for (let i = 0; i < goals.length; i++) {
      const g = goals[i];
      if (g.kind !== 'Compare' || g.op !== '=' || assignDone.has(i)) continue;
      const lhsIsNewVar = g.lhs.kind === 'Var' && g.lhs.name !== '_' && !bound.has(g.lhs.name);
      if (!lhsIsNewVar) continue;
      if (!allVarsBound(g.rhs, bound)) continue;
      let rt;
      try { rt = inferExpr(g.rhs, { bound, allowRandom }, model); }
      catch (e) { if (e instanceof ChalkError && e.code === 'E_SEM_UNBOUND') continue; throw e; }
      g.binding = 'assign';
      assignDone.add(i);
      bindVar(bound, g.lhs.name, rt, g.lhs);
      changed = true;
    }
    if (!changed) break;
  }

  // Pass C: 最终验证与标注
  for (let i = 0; i < goals.length; i++) {
    const g = goals[i];
    if (g.kind === 'Atom') {
      if (g.negated) {
        for (const a of g.args) {
          if (a.kind === 'Var' && a.name !== '_' && !bound.has(a.name)) {
            err('E_SEM_UNSAFE_NEGATION', `否定目标变量未绑定: ${a.name}`, a);
          }
        }
      }
      checkAtom(g, bound, opts, model);
      continue;
    }
    if (g.kind === 'Exists' || g.kind === 'In') {
      if (g.kind === 'In') {
        for (const v of walkVars(g.lhs)) if (!bound.has(v)) err('E_SEM_UNBOUND', `IN 左侧变量未绑定: ${v}`, g);
        if (g.items) {
          for (const it of g.items) {
            for (const v of walkVars(it)) if (!bound.has(v)) err('E_SEM_UNBOUND', `IN 列表变量未绑定: ${v}`, g);
          }
        }
      }
      inferExpr(g, { bound, allowRandom: false }, model);
      continue;
    }
    if (g.kind !== 'Compare') err('E_SEM_UNBOUND', '不支持的目标', g);
    const lhsVar = g.lhs.kind === 'Var' ? g.lhs.name : null;
    const firstUnbound = (expr) => {
      for (const v of walkVars(expr)) if (!bound.has(v)) return v;
      return null;
    };
    if (g.binding !== 'assign') {
      g.binding = 'compare';
    }
    if (g.binding === 'assign') {
      if (!lhsVar || lhsVar === '_') err('E_SEM_UNBOUND', '赋值左侧必须是变量', g);
      const ub = firstUnbound(g.rhs);
      if (ub) err('E_SEM_UNBOUND', `赋值右侧变量未绑定: ${ub}`, g);
      const rt = inferExpr(g.rhs, { bound, allowRandom }, model);
      if (bound.has(lhsVar) && !sameType(bound.get(lhsVar), rt)) {
        err('E_TYPE_MISMATCH', `变量 ${lhsVar} 类型不一致`, g);
      }
    } else {
      const ul = firstUnbound(g.lhs);
      if (ul) err('E_SEM_UNBOUND', `比较左侧变量未绑定: ${ul}`, g);
      const ur = firstUnbound(g.rhs);
      if (ur) err('E_SEM_UNBOUND', `比较右侧变量未绑定: ${ur}`, g);
      const lt = inferExpr(g.lhs, { bound, allowRandom: false }, model);
      const rt = inferExpr(g.rhs, { bound, allowRandom: false }, model);
      if (g.op === '=' || g.op === '<>') {
        if (!isComparable(lt, rt)) err('E_TYPE_MISMATCH', `比较两侧类型不一致: ${lt} / ${rt}`, g);
      } else if ((!isUnknown(lt) && !isNumeric(lt)) || (!isUnknown(rt) && !isNumeric(rt))) {
        err('E_TYPE_MISMATCH', '大小比较需要数值', g);
      }
    }
  }
  return bound;
}

function collectRuleDeps(rule) {
  const deps = [];
  const add = (rel, negated) => {
    if (!rel) return;
    const found = deps.find(d => d.rel === rel);
    if (found) { if (negated) found.negated = true; return; }
    deps.push({ rel, negated: Boolean(negated) });
  };
  for (const g of rule.body) {
    if (g.kind === 'Atom') { add(g.pred, g.negated); continue; }
    // 子查询（标量/EXISTS/IN）引用的关系同样计入依赖（§4.2/§5.7）
    const refs = new Set();
    collectExprRefs(g, refs);
    const neg = g.negated === true || exprHasNegation(g);
    for (const ref of refs) add(ref, neg);
  }
  return deps;
}

function computeStrataCombined(depsMap) {
  const names = Object.keys(depsMap);
  const strata = new Map(names.map(n => [n, 0]));
  for (let iter = 0; iter <= names.length; iter++) {
    let changed = false;
    for (const name of names) {
      for (const dep of depsMap[name]) {
        if (!depsMap[dep.rel]) continue;
        const need = strata.get(dep.rel) + (dep.negated ? 1 : 0);
        if (strata.get(name) < need) {
          strata.set(name, need);
          changed = true;
        }
      }
    }
    if (!changed) return strata;
  }
  err('E_SEM_UNSTRATIFIED', '规则/视图依赖存在含否定的环，无法分层', null);
  return strata;
}

function isReachable(start, target, graph, seen = new Set()) {
  if (start === target) return true;
  if (seen.has(start)) return false;
  seen.add(start);
  for (const nxt of graph[start] || []) {
    if (isReachable(nxt, target, graph, seen)) return true;
  }
  return false;
}

/** SCC 分解（Kosaraju 迭代版）；返回的各 SCC 满足「被依赖者在前」（逆向拓扑序）。 */
function sccDependencyOrder(keys, adj) {
  const visited = new Set();
  const finish = [];
  for (const start of keys) {
    if (visited.has(start)) continue;
    visited.add(start);
    const stack = [[start, 0]];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const nexts = adj[top[0]] || [];
      if (top[1] < nexts.length) {
        const w = nexts[top[1]];
        top[1]++;
        if (!visited.has(w)) { visited.add(w); stack.push([w, 0]); }
      } else {
        stack.pop();
        finish.push(top[0]);
      }
    }
  }
  const radj = {};
  for (const k of keys) radj[k] = [];
  for (const k of keys) for (const w of adj[k] || []) radj[w].push(k);
  const assigned = new Set();
  const comps = [];
  for (let i = finish.length - 1; i >= 0; i--) {
    const start = finish[i];
    if (assigned.has(start)) continue;
    assigned.add(start);
    const comp = [];
    const st = [start];
    while (st.length) {
      const u = st.pop();
      comp.push(u);
      for (const w of radj[u] || []) if (!assigned.has(w)) { assigned.add(w); st.push(w); }
    }
    comps.push(comp);
  }
  comps.reverse();
  return comps;
}

/**
 * 统一依赖求值计划（§4.2/§5.7）：每层内将规则组/视图按 SCC 分解，按依赖拓扑序输出节点序列（被依赖者在前）：
 * - `rules` 节点：规则 SCC，同层内迭代到最小不动点；
 * - `views` 节点：非递归视图求值一次；递归视图 SCC 求最小不动点。
 */
function buildEvalPlan(model, combined, strataMap, maxStratum) {
  const plan = [];
  for (let s = 0; s <= maxStratum; s++) {
    const ruleIds = model.rules.filter(r => r.stratum === s).map(r => r.id);
    const views = Object.values(model.views).filter(v => v.stratum === s).map(v => v.name);
    if (!ruleIds.length && !views.length) continue;
    const keys = [];
    const viewKeys = new Set();
    for (const g of Object.values(model.ruleGroups)) if (strataMap.get(g.name) === s) keys.push(g.name);
    for (const v of Object.values(model.views)) {
      if (strataMap.get(v.name) === s) { keys.push(v.name); viewKeys.add(v.name); }
    }
    const keySet = new Set(keys);
    const adj = {};
    const selfLoop = {};
    for (const k of keys) {
      const set = new Set();
      selfLoop[k] = false;
      for (const d of combined[k] || []) {
        if (!keySet.has(d.rel)) continue;
        if (d.rel === k) { selfLoop[k] = true; continue; }
        set.add(d.rel);
      }
      adj[k] = [...set];
    }
    const order = [];
    for (const comp of sccDependencyOrder(keys, adj)) {
      const recursive = comp.length > 1 || selfLoop[comp[0]] === true;
      if (viewKeys.has(comp[0])) {
        if (!comp.every(k => viewKeys.has(k))) {
          err('E_SEM_VIEW_RECURSION', '规则与视图构成混合递归环', model.views[comp.find(k => viewKeys.has(k))].query);
        }
        order.push({ kind: 'views', names: comp.slice().sort(), recursive });
      } else {
        const ids = [];
        for (const k of comp) {
          for (const r of model.ruleGroups[k].rules) if (r.stratum === s) ids.push(r.id);
        }
        ids.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
        order.push({ kind: 'rules', ids, recursive });
      }
    }
    plan.push({ stratum: s, ruleIds, views, order });
  }
  return plan;
}

function analyzeSystem(sysAst, contentAst, options = {}) {
  const model = {
    languageVersion: languageVersion(),
    systemVersion: options.systemVersion || '1.0',
    types: Object.create(null),
    enumValueType: Object.create(null),
    tables: Object.create(null),
    ruleGroups: Object.create(null),
    views: Object.create(null),
    relations: Object.create(null),
    rules: [],
    constraints: [],
    operations: Object.create(null),
    commands: Object.create(null),
    strata: [],
    evalPlan: [],
    depGraph: { rules: Object.create(null), views: Object.create(null) },
    diagnostics: [],
  };

  for (const t of BUILTIN_TYPES) model.types[t] = { kind: 'builtin', name: t };

  const globalNames = new Map();
  function claimName(name, kind, node) {
    if (model.types[name]) err('E_SEM_DUPLICATE', `名称与类型冲突: ${name}`, node);
    if (globalNames.has(name)) err('E_SEM_DUPLICATE', `顶层名称重复: ${name}`, node);
    globalNames.set(name, kind);
  }

  // Pass 1: 类型/枚举
  for (const d of sysAst.decls) {
    if (d.kind === 'TypeDecl') {
      if (model.types[d.name]) err('E_SEM_DUPLICATE', `类型重复: ${d.name}`, d);
      claimName(d.name, 'type', d);
      model.types[d.name] = { kind: 'entity', name: d.name, module: d.module || 'main' };
    } else if (d.kind === 'EnumDecl') {
      if (model.types[d.name] || globalNames.has(d.name)) err('E_SEM_DUPLICATE', `枚举名重复: ${d.name}`, d);
      if (!d.values.length) err('E_SEM_UNDEFINED', `枚举 ${d.name} 至少需要一个值`, d);
      claimName(d.name, 'enum', d);
      model.types[d.name] = { kind: 'enum', name: d.name, values: d.values.slice(), module: d.module || 'main' };
      for (const v of d.values) {
        if (model.enumValueType[v]) err('E_SEM_DUPLICATE', `枚举值全局重复: @${v}`, d);
        model.enumValueType[v] = d.name;
      }
    }
  }

  // 表
  for (const d of sysAst.decls) {
    if (d.kind !== 'TableDecl') continue;
    if (globalNames.has(d.name) || model.types[d.name]) err('E_SEM_DUPLICATE', `表名重复: ${d.name}`, d);
    claimName(d.name, 'table', d);
    const columns = [];
    const colNames = new Set();
    for (const c of d.columns) {
      if (colNames.has(c.name)) err('E_SEM_DUPLICATE', `表 ${d.name} 列重复: ${c.name}`, c);
      if (!model.types[c.type]) err('E_TYPE_UNKNOWN', `未知列类型: ${c.type}`, c);
      colNames.add(c.name);
      columns.push({ name: c.name, type: c.type });
    }
    if (d.keys.length === 0) err('E_SEM_NO_KEY', `表 ${d.name} 必须声明 PRIMARY KEY 或 KEY(...)`, d);
    if (d.keys.length > 1) err('E_SEM_DUPLICATE', `表 ${d.name} 只允许一个功能键（PRIMARY KEY 与 KEY(...) 不能并存）`, d.keys[1]);
    const keyCols = d.keys[0].columns;
    if (!keyCols.length) err('E_SEM_NO_KEY', `表 ${d.name} 的键不能为空`, d);
    const seenKey = new Set();
    for (const k of keyCols) {
      if (!colNames.has(k)) err('E_SEM_UNDEFINED', `表 ${d.name} 键列不存在: ${k}`, d);
      if (seenKey.has(k)) err('E_SEM_DUPLICATE', `表 ${d.name} 键列重复: ${k}`, d);
      seenKey.add(k);
    }
    const columnIndex = Object.fromEntries(columns.map((c, i) => [c.name, i]));
    const keyIndex = keyCols.map(k => columnIndex[k]);
    const table = {
      kind: 'table',
      name: d.name,
      module: d.module || 'main',
      storage: d.storage,
      columns,
      arity: columns.length,
      columnIndex,
      keyColumns: keyCols.slice(),
      keyIndex,
      span: d.span,
    };
    // R5-2（0.4）S-09：表级可见性谓词（仅 0.4 语法可产生；0.1–0.3 AST 无此字段）
    if (d.visibleWhen) {
      checkVisibilityPredicate(d.visibleWhen, d.name, colNames);
      const vBound = new Map(columns.map(c => [c.name, c.type]));
      const vt = inferExpr(d.visibleWhen, { bound: vBound, allowRandom: false, allowActor: true }, model);
      if (!isUnknown(vt) && vt !== 'Bool') {
        err('E_TYPE_MISMATCH', `表 ${d.name} 的 VISIBLE WHEN 谓词必须为 Bool，实际 ${vt}`, d.visibleWhen);
      }
      table.visibleWhen = d.visibleWhen;
    }
    model.tables[d.name] = table;
    model.relations[d.name] = table;
  }

  // 规则头关系预登记（允许多规则同头）
  for (const d of sysAst.decls) {
    if (d.kind !== 'RuleDecl') continue;
    if (model.tables[d.name]) err('E_SEM_RULE_WRITES_TABLE', `规则头不得指向表: ${d.name}`, d);
    if (model.types[d.name]) err('E_SEM_DUPLICATE', `规则名与类型冲突: ${d.name}`, d);
    if (!model.ruleGroups[d.name]) {
      if (globalNames.has(d.name)) err('E_SEM_DUPLICATE', `规则名重复: ${d.name}`, d);
      const seen = new Set();
      for (const a of d.headArgs) {
        if (a === '_') err('E_SEM_UNBOUND', `规则 ${d.name} 头变量不得为匿名变量 _`, d);
        if (seen.has(a)) err('E_SEM_DUPLICATE', `规则 ${d.name} 头变量重复: ${a}`, d);
        seen.add(a);
      }
      claimName(d.name, 'rule', d);
      model.ruleGroups[d.name] = {
        name: d.name,
        module: d.module || 'main',
        arity: d.headArgs.length,
        columns: d.headArgs.map((n, i) => ({ name: n, type: null, pos: i })),
        rules: [],
        deps: [],
      };
      model.relations[d.name] = {
        kind: 'rule', name: d.name, arity: d.headArgs.length,
        columns: model.ruleGroups[d.name].columns,
        span: d.span,
      };
    } else if (model.ruleGroups[d.name].arity !== d.headArgs.length) {
      err('E_SEM_ARITY', `规则 ${d.name} 的头参数个数不一致`, d);
    }
  }

  // 视图登记（进入顶层命名空间，同时登记为关系）
  for (const d of sysAst.decls) {
    if (d.kind !== 'ViewDecl') continue;
    if (model.views[d.name] || globalNames.has(d.name) || model.tables[d.name] || model.types[d.name] || model.ruleGroups[d.name]) {
      err('E_SEM_DUPLICATE', `视图名重复或与其他对象冲突: ${d.name}`, d);
    }
    claimName(d.name, 'view', d);
    const view = {
      kind: 'view', name: d.name, module: d.module || 'main', query: d.query, definition: d.definition,
      columns: [], arity: 0, deps: [], strict: false, recursive: false, stratum: 0,
      span: d.span,
    };
    model.views[d.name] = view;
    model.relations[d.name] = view;
  }

  // 约束/操作/命令名称登记
  for (const d of sysAst.decls) {
    if (d.kind === 'ConstraintDecl') {
      if (globalNames.has(d.name)) err('E_SEM_DUPLICATE', `约束名重复: ${d.name}`, d);
      claimName(d.name, 'constraint', d);
    } else if (d.kind === 'OperationDecl') {
      if (globalNames.has(d.name)) err('E_SEM_DUPLICATE', `操作名重复: ${d.name}`, d);
      claimName(d.name, 'operation', d);
    } else if (d.kind === 'CommandDecl') {
      if (globalNames.has(d.name)) err('E_SEM_DUPLICATE', `命令名重复: ${d.name}`, d);
      claimName(d.name, 'command', d);
    }
  }

  for (const d of sysAst.decls) {
    if (d.kind !== 'RuleDecl') continue;
    const group = model.ruleGroups[d.name];
    const rule = {
      id: 'R' + model.rules.length,
      name: d.name,
      headArgs: d.headArgs.slice(),
      body: d.body,
      span: d.span,
      stratum: 0,
    };
    group.rules.push(rule);
    model.rules.push(rule);
  }

  // ---- 视图基分支列推导（依赖序 DFS；环内基分支引用 → E_SEM_VIEW_RECURSION） ----
  const viewState = new Map();
  const baseBranchOf = (q) => (q.unions && q.unions.length
    ? Object.assign({}, q, { unions: [], orderBy: null, limit: null })
    : q);
  const deriveViewBase = (name) => {
    if (viewState.get(name) === 2) return;
    const view = model.views[name];
    viewState.set(name, 1);
    const base = baseBranchOf(view.query);
    for (const ref of collectCoreRefs(base, new Set())) {
      if (!model.views[ref]) continue;
      if (viewState.get(ref) === 1) {
        err('E_SEM_VIEW_RECURSION', `递归视图 ${name} 的基分支不得引用递归环中的视图 ${ref}`, view.query);
      }
      if (viewState.get(ref) !== 2) deriveViewBase(ref);
    }
    const baseCols = analyzeBaseColumns(base, model);
    const seen = new Set();
    for (const c of baseCols) {
      if (seen.has(c.name)) err('E_SEM_DUPLICATE', `视图 ${name} 输出列名重复: ${c.name}`, view.query);
      seen.add(c.name);
    }
    view.columns = baseCols.map(c => ({ name: c.name, type: c.type }));
    view.arity = view.columns.length;
    viewState.set(name, 2);
  };
  for (const name of Object.keys(model.views)) deriveViewBase(name);

  // ---- 递归视图检查（§4.2）----
  const viewRefs = new Map();
  for (const v of Object.values(model.views)) viewRefs.set(v.name, collectQueryRefs(v.query, new Set()));
  const viewGraph = Object.create(null);
  for (const v of Object.values(model.views)) {
    viewGraph[v.name] = [...viewRefs.get(v.name)].filter(r => model.views[r]);
  }
  const recursiveViews = new Set();
  for (const v of Object.values(model.views)) {
    let rec = viewGraph[v.name].includes(v.name);
    if (!rec) {
      for (const r of viewGraph[v.name]) {
        if (isReachable(r, v.name, viewGraph, new Set())) { rec = true; break; }
      }
    }
    if (rec) recursiveViews.add(v.name);
  }
  for (const v of Object.values(model.views)) {
    if (!recursiveViews.has(v.name)) continue;
    v.recursive = true;
    const q = v.query;
    if (!q.unions || !q.unions.length) {
      err('E_SEM_VIEW_RECURSION', `递归视图 ${v.name} 顶层必须是 UNION`, q);
    }
    for (const ref of collectCoreRefs(baseBranchOf(q), new Set())) {
      if (recursiveViews.has(ref)) {
        err('E_SEM_VIEW_RECURSION', `递归视图 ${v.name} 的基分支不得引用递归视图 ${ref}`, q);
      }
    }
    checkRecursiveBody(q, v.name, recursiveViews);
    if (q.orderBy || q.limit != null) {
      err('E_SEM_VIEW_RECURSION', `递归视图 ${v.name} 顶层不得有 ORDER BY/LIMIT`, q);
    }
  }
  for (const v of Object.values(model.views)) v.strict = exprHasStrict(v.query);

  // 混合环预检（先于类型推导，保证报 E_SEM_VIEW_RECURSION 而非 E_TYPE_UNKNOWN，§4.2）
  {
    const earlyGraph = Object.create(null);
    for (const g of Object.values(model.ruleGroups)) {
      const set = new Set();
      for (const r of g.rules) {
        for (const d of collectRuleDeps(r)) {
          if (model.ruleGroups[d.rel] || model.views[d.rel]) set.add(d.rel);
        }
      }
      earlyGraph[g.name] = [...set];
    }
    for (const v of Object.values(model.views)) {
      earlyGraph[v.name] = [...viewRefs.get(v.name)].filter(r => model.ruleGroups[r] || model.views[r]);
    }
    for (const rn of Object.keys(model.ruleGroups)) {
      for (const vn of Object.keys(model.views)) {
        if (isReachable(rn, vn, earlyGraph, new Set()) && isReachable(vn, rn, earlyGraph, new Set())) {
          err('E_SEM_VIEW_RECURSION', `规则关系 ${rn} 与视图 ${vn} 构成混合递归环（只允许纯规则环或纯视图环）`, model.views[vn].query);
        }
      }
    }
  }

  // Pass 2: 规则 + 视图 类型/安全域联合迭代推导（单调最小不动点：每轮至少新增一个列类型）
  let changedTypes = true;
  let rounds = 0;
  let typeSlots = 1;
  for (const g of Object.values(model.ruleGroups)) typeSlots += g.columns.length;
  for (const v of Object.values(model.views)) typeSlots += v.columns.length;
  while (changedTypes) {
    changedTypes = false;
    rounds++;
    if (rounds > typeSlots + 1) err('E_TYPE_UNKNOWN', '规则/视图类型推导未收敛', null);
    for (const view of Object.values(model.views)) {
      const cols = analyzeStandaloneQuery(view.query, model);
      for (let i = 0; i < view.columns.length; i++) {
        const t = cols[i] && cols[i].type;
        if (t != null && view.columns[i].type !== t) { view.columns[i].type = t; changedTypes = true; }
      }
    }
    for (const rule of model.rules) {
      const bound = analyzeGoals(rule.body, new Map(), {}, model);
      const group = model.ruleGroups[rule.name];
      for (let i = 0; i < rule.headArgs.length; i++) {
        const name = rule.headArgs[i];
        if (!bound.has(name)) err('E_SEM_UNBOUND', `规则 ${rule.name} 头变量未绑定: ${name}`, rule);
        const t = bound.get(name);
        const col = group.columns[i];
        if (t != null) {
          if (col.type != null && col.type !== t) {
            err('E_TYPE_MISMATCH', `规则 ${rule.name} 第 ${i + 1} 列类型冲突: ${col.type} / ${t}`, rule);
          }
          if (col.type == null) { col.type = t; changedTypes = true; }
        }
      }
    }
  }

  // 最终一遍规则分析，确认所有类型已解析
  for (const rule of model.rules) {
    const bound = analyzeGoals(rule.body, new Map(), {}, model);
    for (const a of rule.headArgs) {
      if (bound.get(a) == null) err('E_TYPE_UNKNOWN', `规则 ${rule.name} 无法推导变量 ${a} 的类型`, rule);
    }
  }
  for (const g of Object.values(model.ruleGroups)) {
    for (const col of g.columns) {
      if (col.type == null) err('E_TYPE_UNKNOWN', `规则关系 ${g.name} 列 ${col.name} 类型无法推导`, null);
    }
  }

  // 分层：规则关系与视图统一依赖图
  for (const rule of model.rules) {
    rule.deps = collectRuleDeps(rule);
    model.ruleGroups[rule.name].deps.push(...rule.deps);
  }
  const combined = Object.create(null);
  for (const name of Object.keys(model.ruleGroups)) combined[name] = model.ruleGroups[name].deps;
  for (const v of Object.values(model.views)) {
    const deps = [];
    for (const ref of viewRefs.get(v.name)) {
      if (model.ruleGroups[ref] || model.views[ref]) deps.push({ rel: ref, negated: v.strict });
    }
    v.deps = deps.map(d => d.rel);
    combined[v.name] = deps;
    model.depGraph.views[v.name] = [...viewRefs.get(v.name)];
  }
  // 混合环已在 Pass 2 之前预检（E_SEM_VIEW_RECURSION）
  const strataMap = computeStrataCombined(combined);
  let maxStratum = 0;
  for (const rule of model.rules) {
    rule.stratum = strataMap.get(rule.name);
    if (rule.stratum > maxStratum) maxStratum = rule.stratum;
  }
  for (const v of Object.values(model.views)) {
    v.stratum = strataMap.get(v.name);
    if (v.stratum > maxStratum) maxStratum = v.stratum;
  }
  model.strata = Array.from({ length: maxStratum + 1 }, () => []);
  for (const rule of model.rules) model.strata[rule.stratum].push(rule.id);
  model.evalPlan = buildEvalPlan(model, combined, strataMap, maxStratum);

  // 正递归 SCC：递归规则的头变量不得仅由算术赋值构造
  const posGraph = Object.create(null);
  for (const name of Object.keys(model.ruleGroups)) {
    const set = new Set();
    for (const dep of model.ruleGroups[name].deps) {
      if (!dep.negated && model.ruleGroups[dep.rel]) set.add(dep.rel);
    }
    posGraph[name] = [...set];
  }
  for (const rule of model.rules) {
    let recursive = false;
    for (const nxt of posGraph[rule.name] || []) {
      if (isReachable(nxt, rule.name, posGraph, new Set())) { recursive = true; break; }
    }
    if (!recursive) continue;
    const headSet = new Set(rule.headArgs);
    for (const g of rule.body) {
      if (g.kind === 'Compare' && g.binding === 'assign' && g.lhs.kind === 'Var' && headSet.has(g.lhs.name)) {
        err('E_SEM_UNBOUNDED_ARITH', `递归规则 ${rule.name} 的头变量 ${g.lhs.name} 不得由算术赋值构造`, g);
      }
    }
  }
  for (const rule of model.rules) {
    model.depGraph.rules[rule.name] = model.depGraph.rules[rule.name] || [];
    for (const d of rule.deps) {
      if (!model.depGraph.rules[rule.name].includes(d.rel)) model.depGraph.rules[rule.name].push(d.rel);
    }
  }

  // 约束
  for (const d of sysAst.decls) {
    if (d.kind !== 'ConstraintDecl') continue;
    const bound = analyzeGoals(d.body, new Map(), {}, model);
    model.constraints.push({ name: d.name, module: d.module || 'main', body: d.body, span: d.span, boundVars: [...bound.keys()] });
  }

  // 操作
  for (const d of sysAst.decls) {
    if (d.kind !== 'OperationDecl') continue;
    const params = d.params.map(p => {
      if (!model.types[p.type]) err('E_TYPE_UNKNOWN', `未知参数类型: ${p.type}`, p);
      return { name: p.name, type: p.type };
    });
    const paramMap = new Map(params.map(p => [p.name, p.type]));
    const bound = analyzeGoals(d.requires || [], paramMap, {}, model);
    const reqBound = new Map(bound);
    const where = [];
    for (const b of d.where || []) {
      if (bound.has(b.name)) err('E_SEM_REBIND', `WHERE 不得重复绑定变量: ${b.name}`, b);
      const t = inferExpr(b.expr, { bound, allowRandom: true }, model);
      bound.set(b.name, t);
      where.push({ name: b.name, expr: b.expr, type: t, span: b.span });
    }
    const effects = [];
    for (const e of d.effects || []) {
      if (e.guard) {
        // 0.5 条件效果：条件仅可引用 REQUIRES/WHERE 已绑定变量与常量；禁 RANDOM、聚合与 VIEWER
        // （无 ctx.agg / allowRandom:false / allowActor 未设，均复用既有错误码）。
        const gt = inferExpr(e.guard.expr, { bound, allowRandom: false }, model);
        if (gt != null && !isUnknown(gt) && gt !== 'Bool') {
          err('E_TYPE_MISMATCH', `条件效果条件必须为 Bool，实际 ${gt}`, e.guard.expr);
        }
      }
      const table = model.tables[e.table];
      if (!table) err('E_SEM_UNDEFINED', `效果引用了未知表: ${e.table}`, e);
      if (table.storage !== 'save') err('E_WRITE_STATIC', `操作 ${d.name} 不得写入静态表 ${e.table}`, e);
      if (e.op === 'add') {
        if (e.keyArgs.length !== table.columns.length) {
          err('E_SEM_ARITY', `add ${e.table} 需要 ${table.columns.length} 个列值，实际 ${e.keyArgs.length}`, e);
        }
        e.keyArgs.forEach((expr, i) => {
          const t = inferExpr(expr, { bound, allowRandom: false }, model);
          if (t != null && t !== table.columns[i].type) {
            err('E_TYPE_MISMATCH', `add ${e.table}.${table.columns[i].name} 期望 ${table.columns[i].type}，实际 ${t}`, expr);
          }
        });
      } else if (e.op === 'del') {
        if (e.keyArgs.length !== table.keyColumns.length) {
          err('E_SEM_ARITY', `del ${e.table} 需要 ${table.keyColumns.length} 个键值，实际 ${e.keyArgs.length}`, e);
        }
        e.keyArgs.forEach((expr, i) => {
          const t = inferExpr(expr, { bound, allowRandom: false }, model);
          const col = table.columns[table.keyIndex[i]];
          if (t != null && t !== col.type) {
            err('E_TYPE_MISMATCH', `del ${e.table}.${col.name} 期望 ${col.type}，实际 ${t}`, expr);
          }
        });
      } else if (e.op === 'set') {
        if (e.keyArgs.length !== table.keyColumns.length) {
          err('E_SEM_ARITY', `set ${e.table} 需要 ${table.keyColumns.length} 个键值，实际 ${e.keyArgs.length}`, e);
        }
        e.keyArgs.forEach((expr, i) => {
          const t = inferExpr(expr, { bound, allowRandom: false }, model);
          const col = table.columns[table.keyIndex[i]];
          if (t != null && t !== col.type) {
            err('E_TYPE_MISMATCH', `set ${e.table}.${col.name} 键期望 ${col.type}，实际 ${t}`, expr);
          }
        });
        if (!e.assigns.length) err('E_SEM_UNBOUND', `set ${e.table} 至少更新一列`, e);
        const seenCols = new Set();
        for (const a of e.assigns) {
          const idx = table.columnIndex[a.column];
          if (idx === undefined) err('E_SEM_UNDEFINED', `表 ${e.table} 不存在列 ${a.column}`, a);
          if (table.keyIndex.includes(idx)) {
            err('E_SEM_KEY_UPDATE', `set ${e.table} 不得更新键列 ${a.column}（键列不可变；需要改键请用 del + add）`, a);
          }
          if (seenCols.has(a.column)) err('E_SEM_DUPLICATE', `set ${e.table} 重复更新列 ${a.column}`, a);
          seenCols.add(a.column);
          const t = inferExpr(a.expr, { bound, allowRandom: false }, model);
          const col = table.columns[idx];
          if (t != null && t !== col.type) {
            err('E_TYPE_MISMATCH', `set ${e.table}.${col.name} 期望 ${col.type}，实际 ${t}`, a.expr);
          }
        }
      } else {
        err('E_SEM_UNDEFINED', `未知效果 ${e.op}`, e);
      }
      effects.push(e);
    }
    const refs = new Set();
    for (const b of where) for (const v of walkVars(b.expr)) refs.add(v);
    for (const e of effects) {
      if (e.guard) for (const v of walkVars(e.guard.expr)) refs.add(v);
      for (const x of e.keyArgs) for (const v of walkVars(x)) refs.add(v);
      for (const a of e.assigns) for (const v of walkVars(a.expr)) refs.add(v);
    }
    const requiresRefs = [...refs].filter(v => reqBound.has(v) && !paramMap.has(v));
    model.operations[d.name] = {
      name: d.name,
      module: d.module || 'main',
      params,
      requires: d.requires || [],
      where,
      effects,
      requiresRefs,
      span: d.span,
    };
  }

  // 命令
  for (const d of sysAst.decls) {
    if (d.kind !== 'CommandDecl') continue;
    const op = model.operations[d.operation];
    if (!op) err('E_SEM_UNDEFINED', `命令 ${d.name} 指向未知操作 ${d.operation}`, d);
    const params = d.params.map(p => {
      if (!model.types[p.type]) err('E_TYPE_UNKNOWN', `未知参数类型: ${p.type}`, p);
      return { name: p.name, type: p.type };
    });
    const bound = new Map();
    for (const p of params) {
      if (bound.has(p.name)) err('E_SEM_DUPLICATE', `命令 ${d.name} 参数重复: ${p.name}`, d);
      bound.set(p.name, p.type);
    }
    if (d.args.length !== op.params.length) {
      err('E_SEM_ARITY', `命令 ${d.name} 映射参数个数与操作 ${d.operation} 不一致`, d);
    }
    const used = new Set();
    d.args.forEach((expr, i) => {
      if (expr && expr.kind === 'Actor') err('E_SEM_UNDEFINED', 'VIEWER 只能用于 VISIBLE WHEN 谓词', expr);
      if (!expr || expr.kind !== 'Var' || expr.name === '_') {
        err('E_SEM_BAD_COMMAND', `命令 ${d.name} 的参数映射只能引用命令参数`, expr || d);
      }
      if (!bound.has(expr.name)) {
        err('E_SEM_BAD_COMMAND', `命令 ${d.name} 映射使用了未知参数 ${expr.name}`, expr);
      }
      if (used.has(expr.name)) {
        err('E_SEM_BAD_COMMAND', `命令 ${d.name} 参数 ${expr.name} 映射多次`, expr);
      }
      used.add(expr.name);
      const t = bound.get(expr.name);
      if (t != null && t !== op.params[i].type) {
        err('E_TYPE_MISMATCH', `命令 ${d.name} 第 ${i + 1} 个参数期望 ${op.params[i].type}，实际 ${t}`, expr);
      }
    });
    for (const p of params) {
      if (!used.has(p.name)) err('E_SEM_BAD_COMMAND', `命令 ${d.name} 参数 ${p.name} 未被映射`, d);
    }
    model.commands[d.name] = {
      name: d.name,
      module: d.module || 'main',
      params,
      operation: d.operation,
      args: d.args,
      span: d.span,
    };
  }

  validateContent(model, contentAst);
  return model;
}

function validateValue(v, table, col, model, rowNode, typeCode = 'E_CONTENT_TYPE') {
  const expected = col.type;
  if (v.kind === 'Lit') {
    if (v.type !== expected) {
      err(typeCode, `表 ${table.name}.${col.name} 期望 ${expected}，实际 ${v.type}`, rowNode);
    }
    return v.value;
  }
  if (v.kind === 'EnumLit') {
    const owner = model.enumValueType[v.name];
    if (!owner) err(typeCode, `未知枚举值 @${v.name}`, rowNode);
    if (owner !== expected) {
      err(typeCode, `表 ${table.name}.${col.name} 期望 ${expected}，实际 ${owner}`, rowNode);
    }
    return v.name;
  }
  err(typeCode, '内容包只允许字面量', rowNode);
  return null;
}

function validateContent(model, contentAst) {
  if (!contentAst) {
    model.contentPack = { name: null, version: null, initialRows: Object.create(null) };
    return;
  }
  const initialRows = Object.create(null);
  const seenKeysByTable = new Map();
  for (const block of contentAst.tables) {
    const table = model.tables[block.name];
    if (!table) err('E_CONTENT_TABLE', `内容包引用了未声明表: ${block.name}`, block);
    if (!initialRows[block.name]) initialRows[block.name] = [];
    // 键唯一性按表跨内容块累计（同名表可在内容包中分多块书写）
    if (!seenKeysByTable.has(block.name)) seenKeysByTable.set(block.name, new Set());
    const seenKeys = seenKeysByTable.get(block.name);
    for (const row of block.rows) {
      if (row.values.length !== table.columns.length) {
        err('E_CONTENT_ARITY', `表 ${block.name} 需要 ${table.columns.length} 列，实际 ${row.values.length}`, row);
      }
      const values = row.values.map((v, i) => validateValue(v, table, table.columns[i], model, row));
      const key = table.keyIndex.map(i => values[i]);
      const keyStr = JSON.stringify(key);
      if (seenKeys.has(keyStr)) err('E_CONTENT_KEY', `表 ${block.name} 主键重复: ${keyStr}`, row);
      seenKeys.add(keyStr);
      initialRows[block.name].push(values);
    }
  }
  model.contentPack = {
    name: contentAst.name,
    version: contentAst.version,
    initialRows,
  };
}

// ---------- Query analysis (R2) ----------
function newLevel(outer, opts = {}) {
  return {
    id: 0,
    sources: [],
    selectAliases: new Map(),
    aliasVisible: false,
    outer: outer || null,
    forbidOuter: Boolean(opts.forbidOuter),
    ruleVarNames: opts.ruleVarNames || (outer ? outer.ruleVarNames : null),
    isAggQuery: false,
    subqueries: [],
  };
}

function findSourceColumn(src, name) {
  const cols = src.schema.columns;
  for (let i = 0; i < cols.length; i++) if (cols[i].name === name) return cols[i];
  return null;
}

function tryResolveAt(q, expr) {
  if (expr.table) {
    const src = q.sources.find(s => s.alias === expr.table);
    if (!src) return null;
    const col = findSourceColumn(src, expr.name);
    if (!col) err('E_SEM_UNDEFINED', `表 ${expr.table} 没有列 ${expr.name}`, expr);
    return { type: col.type, level: q, viaAlias: false, ref: `${q.id}:${src.alias}.${col.name}` };
  }
  if (q.aliasVisible && q.selectAliases.has(expr.name)) {
    return { type: q.selectAliases.get(expr.name), level: q, viaAlias: true, ref: null };
  }
  const hits = [];
  for (const s of q.sources) {
    const c = findSourceColumn(s, expr.name);
    if (c) hits.push({ col: c, src: s });
  }
  if (hits.length > 1) err('E_SEM_UNDEFINED', `列名有歧义: ${expr.name}`, expr);
  if (hits.length === 1) {
    return { type: hits[0].col.type, level: q, viaAlias: false, ref: `${q.id}:${hits[0].src.alias}.${hits[0].col.name}` };
  }
  return null;
}

/**
 * 列引用解析：从最内层查询逐级向外查找；跨越 forbidOuter 屏障（派生表）或规则/操作变量名时给出专有错误码。
 */
function resolveColumn(expr, ctx) {
  const q0 = ctx.query;
  if (!q0) err('E_SEM_UNDEFINED', '列引用只能出现在查询中', expr);
  const chain = [];
  for (let L = q0; L; L = L.outer) chain.push(L);
  let barrier = false;
  for (const q of chain) {
    const hit = tryResolveAt(q, expr);
    if (hit && hit.viaAlias && q !== q0) {
      // 外层 SELECT 别名对子查询不可见：忽略，继续向外找真实列
    } else if (hit) {
      if (barrier) err('E_SEM_SUBQUERY', `子查询不得引用外层列: ${expr.table ? expr.table + '.' : ''}${expr.name}`, expr);
      return hit;
    }
    if (q.forbidOuter) barrier = true;
  }
  if (!expr.table) {
    for (const q of chain) {
      if (q.ruleVarNames && q.ruleVarNames.has(expr.name)) {
        err('E_SEM_SUBQUERY', `规则/操作内的子查询必须非相关，不得引用外部变量: ${expr.name}`, expr);
      }
    }
  }
  if (expr.table) {
    for (const q of chain) {
      if (q.sources.some(s => s.alias === expr.table)) err('E_SEM_UNDEFINED', `表 ${expr.table} 没有列 ${expr.name}`, expr);
    }
    err('E_SEM_UNDEFINED', `未知表别名: ${expr.table}`, expr);
  }
  err('E_SEM_UNDEFINED', `未知列: ${expr.name}`, expr);
}

function exprKey(n) {
  if (!n) return 'null';
  switch (n.kind) {
    case 'Lit': return `L:${n.type}:${JSON.stringify(n.value)}`;
    case 'EnumLit': return `E:${n.name}`;
    case 'Var': return `V:${n.name}`;
    case 'Column':
      if (n.resolvedAlias) return `ALIAS:${n.name}`;
      return `C:${n.resolvedRef || `${n.table || ''}.${n.name}`}`;
    case 'Unary': return `U:${n.op}(${exprKey(n.expr)})`;
    case 'Binary': return `B:${n.op}(${exprKey(n.lhs)},${exprKey(n.rhs)})`;
    case 'Call': return `F:${n.name}(${(n.args || []).map(a => (a && a.kind === 'Star' ? '*' : exprKey(a))).join(',')})`;
    case 'ScalarSubquery': return 'SQ';
    case 'Exists': return 'EX';
    case 'In': return 'IN';
    default: return n.kind;
  }
}

/** 分组规则：聚合调用之外的非分组键列引用报 E_SEM_AGG_GROUP。 */
function checkGrouped(expr, gkeys, hasGroupBy) {
  if (!expr || typeof expr !== 'object') return;
  if (expr.kind === 'Call' && expr.isAggregate) return;
  if (expr.kind === 'ScalarSubquery' || expr.kind === 'Exists' || (expr.kind === 'In' && expr.query)) return;
  if (expr.kind === 'Column' && expr.resolvedAlias) return;
  const key = exprKey(expr);
  if (hasGroupBy && gkeys.has(key)) return;
  if (expr.kind === 'Column' || expr.kind === 'Var') {
    const label = expr.kind === 'Var' ? expr.name : `${expr.table ? expr.table + '.' : ''}${expr.name}`;
    err('E_SEM_AGG_GROUP', hasGroupBy
      ? `列 ${label} 必须出现在 GROUP BY 中或位于聚合内`
      : `无 GROUP BY 的聚合查询不得引用列 ${label}`, expr);
  }
  for (const [k, v] of Object.entries(expr)) {
    if (k === 'span' || k === 'kind' || k === 'resolvedRef' || k === 'resolvedAlias' || k === 'isAggregate') continue;
    if (v && typeof v === 'object') {
      if (Array.isArray(v)) { for (const x of v) checkGrouped(x, gkeys, hasGroupBy); }
      else checkGrouped(v, gkeys, hasGroupBy);
    }
  }
}

function containsSubquery(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(containsSubquery);
  if (node.kind === 'ScalarSubquery' || node.kind === 'Exists' || (node.kind === 'In' && node.query)) return true;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'span' || k === 'kind') continue;
    if (v && typeof v === 'object' && containsSubquery(v)) return true;
  }
  return false;
}

/** 仅检测否定（NOT/否定 EXISTS/否定 IN，不含聚合）：用于规则子查询依赖的分层标记。 */
function exprHasNegation(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(exprHasNegation);
  if (node.kind === 'Unary' && node.op === 'NOT') return true;
  if (node.kind === 'Exists' && node.negated) return true;
  if (node.kind === 'In' && node.negated) return true;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'span' || k === 'kind') continue;
    if (v && typeof v === 'object' && exprHasNegation(v)) return true;
  }
  return false;
}

/** 含聚合、NOT、否定 EXISTS/IN 的查询为严格节点（其依赖需先于它求值完成）。 */
function exprHasStrict(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(exprHasStrict);
  if (node.kind === 'Call' && AGG_FUNCS.has(node.name)) return true;
  if (node.kind === 'Unary' && node.op === 'NOT') return true;
  if (node.kind === 'Exists' && node.negated) return true;
  if (node.kind === 'In' && node.negated) return true;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'span' || k === 'kind') continue;
    if (v && typeof v === 'object' && exprHasStrict(v)) return true;
  }
  return false;
}

/** 递归视图单调性检查（§4.2）：不得含聚合、EXISTS、NOT IN、一元 NOT；标量子查询不得引用递归视图。 */
function checkRecursiveBody(node, viewName, recursiveViews) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const x of node) checkRecursiveBody(x, viewName, recursiveViews); return; }
  switch (node.kind) {
    case 'Call':
      if (AGG_FUNCS.has(node.name)) {
        err('E_SEM_VIEW_RECURSION', `递归视图 ${viewName} 不得含聚合调用 ${node.name}`, node);
      }
      break;
    case 'Exists':
      err('E_SEM_VIEW_RECURSION', `递归视图 ${viewName} 不得含 EXISTS/NOT EXISTS`, node);
      break;
    case 'In':
      if (node.negated) err('E_SEM_VIEW_RECURSION', `递归视图 ${viewName} 不得含 NOT IN`, node);
      break;
    case 'Unary':
      if (node.op === 'NOT') err('E_SEM_VIEW_RECURSION', `递归视图 ${viewName} 不得含 NOT`, node);
      break;
    case 'ScalarSubquery': {
      for (const r of collectQueryRefs(node.query, new Set())) {
        if (recursiveViews.has(r)) {
          err('E_SEM_VIEW_RECURSION', `递归视图 ${viewName} 的标量子查询不得引用递归视图 ${r}`, node);
        }
      }
      break;
    }
    default:
      break;
  }
  for (const [k, v] of Object.entries(node)) {
    if (k === 'span' || k === 'kind' || k === 'columns' || k === 'sources' || k === 'selectAliases'
      || k === 'resolvedRef' || k === 'resolvedAlias' || k === 'isAggregate') continue;
    if (v && typeof v === 'object') checkRecursiveBody(v, viewName, recursiveViews);
  }
}

function collectExprRefs(expr, out) {
  if (!expr || typeof expr !== 'object') return;
  if (Array.isArray(expr)) { for (const x of expr) collectExprRefs(x, out); return; }
  if (expr.kind === 'ScalarSubquery' || expr.kind === 'Exists') { collectQueryRefs(expr.query, out); return; }
  if (expr.kind === 'In') {
    collectExprRefs(expr.lhs, out);
    if (expr.items) collectExprRefs(expr.items, out);
    if (expr.query) collectQueryRefs(expr.query, out);
    return;
  }
  for (const [k, v] of Object.entries(expr)) {
    if (k === 'span' || k === 'kind' || k === 'columns' || k === 'sources' || k === 'selectAliases') continue;
    if (v && typeof v === 'object') collectExprRefs(v, out);
  }
}

function collectCoreRefs(q, out) {
  const addRef = (ref) => {
    if (!ref) return;
    if (ref.query) collectQueryRefs(ref.query, out);
    else if (ref.name) out.add(ref.name);
  };
  addRef(q.from);
  for (const j of q.joins) { addRef(j.table); collectExprRefs(j.on, out); }
  collectExprRefs(q.where, out);
  collectExprRefs(q.select, out);
  collectExprRefs(q.groupBy, out);
  collectExprRefs(q.having, out);
  collectExprRefs(q.orderBy, out);
  return out;
}

function collectQueryRefs(q, out = new Set()) {
  collectCoreRefs(q, out);
  if (q.unions) for (const br of q.unions) collectCoreRefs(br, out);
  return out;
}

function analyzeSubqueryNode(subAst, node, kind, ctx, model) {
  const q0 = ctx.query || null;
  const st = ctx.st || { subStack: [], seq: 0 };
  subAst.__refLevels = new Set();
  st.subStack.push(subAst);
  let columns;
  try {
    const ruleVarNames = ctx.ruleVarNames || (q0 && q0.ruleVarNames) ||
      (ctx.bound ? new Set(ctx.bound.keys()) : null);
    const level = newLevel(q0, { ruleVarNames });
    columns = analyzeQueryNode(subAst, model, { level, st });
  } finally {
    st.subStack.pop();
  }
  if (kind === 'scalar' && columns.length !== 1) {
    err('E_SEM_SUBQUERY', `标量子查询必须恰好 1 列，实际 ${columns.length} 列`, node);
  }
  if (kind === 'in' && columns.length !== 1) {
    err('E_SEM_SUBQUERY', `IN 子查询必须恰好 1 列，实际 ${columns.length} 列`, node);
  }
  if (ctx.trackSub && q0) q0.subqueries.push(subAst);
  return columns;
}

function analyzeCore(q, model, level, st, skipOrder) {
  const nonAggCtx = () => ({ query: level, st, trackSub: true, agg: { allowed: false, inAgg: false } });
  // 1. FROM / JOIN 来源
  const sources = [];
  const aliases = new Set();
  const addSource = (ref, node) => {
    let schema;
    if (ref.query) {
      const dLevel = newLevel(level, { forbidOuter: true });
      const dCols = analyzeQueryNode(ref.query, model, { level: dLevel, st });
      const seen = new Set();
      for (const c of dCols) {
        if (seen.has(c.name)) err('E_SEM_DUPLICATE', `派生表 ${ref.alias} 列名重复: ${c.name}`, node);
        seen.add(c.name);
      }
      schema = { kind: 'derived', columns: dCols };
    } else {
      const rel = lookupRelation(model, ref.name, node);
      schema = { kind: rel.kind || 'table', columns: rel.columns };
    }
    if (aliases.has(ref.alias)) err('E_SEM_DUPLICATE', `查询表别名重复: ${ref.alias}`, node);
    aliases.add(ref.alias);
    sources.push({ alias: ref.alias, name: ref.name || null, schema, derived: ref.query || null });
    level.sources = sources; // 增量可见：后续 JOIN 派生表/子查询可据此外层别名报 E_SEM_SUBQUERY
  };
  addSource(q.from, q.from);
  for (const j of q.joins) addSource(j.table, j);
  level.sources = sources;
  // 2. JOIN ON / WHERE
  for (const j of q.joins) {
    const t = inferExpr(j.on, nonAggCtx(), model);
    if (t != null && t !== 'Bool') err('E_TYPE_MISMATCH', 'JOIN ON 条件必须为 Bool', j.on);
  }
  if (q.where) {
    const t = inferExpr(q.where, nonAggCtx(), model);
    if (t != null && t !== 'Bool') err('E_TYPE_MISMATCH', 'WHERE 条件必须为 Bool', q.where);
  }
  // 3. GROUP BY
  const groupBy = q.groupBy || [];
  for (const g of groupBy) {
    if (containsSubquery(g)) err('E_SEM_AGG_GROUP', 'GROUP BY 项不得包含子查询', g);
    inferExpr(g, nonAggCtx(), model);
  }
  // 4. SELECT
  const aggFlag = { has: false };
  const aggCtx = () => ({
    query: level, st, trackSub: true,
    agg: { allowed: true, inAgg: false, onAgg: () => { aggFlag.has = true; } },
  });
  const star = q.select.length === 1 && q.select[0].expr == null;
  const selectAliases = new Map();
  const columns = [];
  if (star) {
    // SELECT * 输出列名为来源列名（不带表别名前缀，§4.1）；重名报 E_SEM_DUPLICATE
    const starSeen = new Set();
    for (const s of sources) {
      for (const c of s.schema.columns) {
        if (starSeen.has(c.name)) err('E_SEM_DUPLICATE', `查询结果列名重复: ${c.name}`, q);
        starSeen.add(c.name);
        columns.push({ name: c.name, type: c.type });
      }
    }
  } else {
    const seen = new Set();
    q.select.forEach((item, i) => {
      const t = inferExpr(item.expr, aggCtx(), model);
      const name = item.alias || defaultColumnName(item.expr, i);
      if (seen.has(name)) err('E_SEM_DUPLICATE', `查询结果列名重复: ${name}`, item);
      seen.add(name);
      selectAliases.set(name, t);
      columns.push({ name, type: t });
    });
  }
  level.selectAliases = selectAliases;
  // 5. HAVING
  if (q.having) {
    const t = inferExpr(q.having, aggCtx(), model);
    if (t != null && t !== 'Bool') err('E_TYPE_MISMATCH', 'HAVING 条件必须为 Bool', q.having);
  }
  const hasGroupBy = groupBy.length > 0;
  if (q.having && !hasGroupBy && !aggFlag.has) err('E_SEM_AGG_GROUP', 'HAVING 只能用于聚合查询', q.having);
  // 6. ORDER BY / LIMIT（UNION 顶层在 analyzeQueryNode 处理）
  if (!skipOrder) {
    if (q.orderBy) {
      level.aliasVisible = true;
      const oCtx = aggCtx();
      for (const o of q.orderBy) inferExpr(o.expr, oCtx, model);
      level.aliasVisible = false;
    }
    if (q.limit != null && !q.orderBy) err('E_SEM_LIMIT_ORDER', 'LIMIT 必须与 ORDER BY 同时出现', q);
  }
  const finalAgg = hasGroupBy || aggFlag.has;
  level.isAggQuery = finalAgg;
  q.isAggregate = finalAgg;
  // 7. 分组规则与聚合查询相关性检查
  if (finalAgg) {
    if (star) err('E_SEM_AGG_GROUP', '聚合查询不允许 SELECT *', q);
    const gkeys = new Set(groupBy.map(e => exprKey(e)));
    for (const item of q.select) checkGrouped(item.expr, gkeys, hasGroupBy);
    if (q.having) checkGrouped(q.having, gkeys, hasGroupBy);
    if (q.orderBy && !skipOrder) for (const o of q.orderBy) checkGrouped(o.expr, gkeys, hasGroupBy);
  }
  for (const sub of level.subqueries) {
    if (sub.__refLevels && sub.__refLevels.has(level.id)) {
      if (finalAgg) err('E_SEM_AGG_GROUP', '聚合查询中不得含引用当前层列的相关子查询', sub);
    }
  }
  q.sources = sources;
  q.selectAliases = selectAliases;
  q.columns = columns;
  q.isUnion = false;
  return columns;
}

function analyzeQueryNode(q, model, opts) {
  const level = opts.level;
  const st = opts.st;
  level.id = ++st.seq;
  const isUnion = Boolean(q.unions && q.unions.length);
  const columns = analyzeCore(q, model, level, st, isUnion);
  if (!isUnion) return columns;
  for (const br of q.unions) {
    const brLevel = newLevel(level.outer, { ruleVarNames: level.ruleVarNames, forbidOuter: level.forbidOuter });
    brLevel.id = ++st.seq;
    const brCols = analyzeCore(br, model, brLevel, st, false);
    if (brCols.length !== columns.length) {
      err('E_SEM_ARITY', `UNION 分支列数不一致: ${columns.length} / ${brCols.length}`, br);
    }
    for (let i = 0; i < columns.length; i++) {
      const a = columns[i].type;
      const b = brCols[i].type;
      if (a === b || b == null) continue;
      if (a == null) { columns[i].type = b; continue; }
      if (isNumeric(a) && isNumeric(b)) { columns[i].type = 'Float'; continue; }
      err('E_TYPE_MISMATCH', `UNION 第 ${i + 1} 列类型不一致: ${a} / ${b}`, br);
    }
  }
  // UNION 顶层 ORDER BY / LIMIT：只可引用输出列
  level.sources = [];
  level.selectAliases = new Map(columns.map(c => [c.name, c.type]));
  level.aliasVisible = true;
  if (q.orderBy) {
    const oCtx = { query: level, st, agg: { allowed: false, inAgg: false } };
    for (const o of q.orderBy) inferExpr(o.expr, oCtx, model);
  }
  level.aliasVisible = false;
  if (q.limit != null && !q.orderBy) err('E_SEM_LIMIT_ORDER', 'LIMIT 必须与 ORDER BY 同时出现', q);
  q.columns = columns;
  // 注：q.isAggregate 保留首分支的聚合标记（求值首个分支时使用）；UNION 整体按 q.isUnion 判定
  q.isUnion = true;
  return columns;
}

function analyzeQuery(queryAst, model) {
  const st = { subStack: [], seq: 0 };
  const level = newLevel(null, {});
  analyzeQueryNode(queryAst, model, { level, st });
  return queryAst;
}

function analyzeStandaloneQuery(q, model) {
  analyzeQuery(q, model);
  return q.columns;
}

function analyzeBaseColumns(q, model) {
  const st = { subStack: [], seq: 0 };
  const level = newLevel(null, {});
  level.id = ++st.seq;
  return analyzeCore(q, model, level, st, true);
}

function defaultColumnName(expr, index) {
  if (expr.kind === 'Column') return expr.name;
  if (expr.kind === 'Var') return expr.name;
  return 'col' + (index + 1);
}

module.exports = {
  analyzeSystem,
  analyzeQuery,
  analyzeStandaloneQuery,
  analyzeBaseColumns,
  collectQueryRefs,
  collectCoreRefs,
  exprHasStrict,
  inferExpr,
  checkLiteralForType,
  isNumeric,
  sameType,
  isComparable,
  typeOfLiteral,
  BUILTIN_TYPES,
  AGG_FUNCS,
  err,
};
