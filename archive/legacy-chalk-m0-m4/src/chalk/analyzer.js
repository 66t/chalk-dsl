/* CHALK v1.0 Semantic Analyzer — symbols, type inference, safety, boundedness, stratification, dependency graph. */
'use strict';

const SCALARS = new Set(['Int', 'Float', 'Bool', 'String']);
const NUMERIC = new Set(['Int', 'Float', 'Num']);

function isNumeric(t) { return NUMERIC.has(t); }
function compatible(actual, expected) {
  if (!actual || !expected) return false;
  if (actual === expected) return true;
  if (isNumeric(actual) && isNumeric(expected)) return true;
  if (actual === 'Self' && !SCALARS.has(expected) && !expected.startsWith('Enum(')) return true;
  return false;
}
function typeName(t) {
  return t && t.kind === 'EnumType' ? 'Enum(' + t.name + ')' : t ? t.name : '?';
}

function Diagnostics() {
  const list = [];
  return {
    list,
    add(code, message, line, col, file) {
      list.push({ code, severity: 'error', message, line: line || 1, col: col || 1, file: file || '' });
    },
    hasErrors() { return list.some(d => d.severity === 'error'); },
  };
}

function enumVars(goals) {
  const out = new Set();
  for (const g of goals) {
    if (g.kind === 'Atom') for (const a of g.args) if (a.kind === 'Var') out.add(a.name);
    else if (g.kind === 'Agg') out.add(g.var);
    else if (g.kind === 'Assign' || g.kind === 'Random' || g.kind === 'Roll') out.add(g.var);
  }
  return out;
}

function analyzeSystem(ast, contentAst) {
  const diag = Diagnostics();
  const err = (code, msg, n, file) => diag.add(code, msg, (n && n.line) || 1, (n && n.col) || 1, file || ast.file);
  const types = new Map();
  for (const s of SCALARS) types.set(s, { kind: 'scalar' });
  const relations = new Map();
  const enumValueType = new Map();
  const rules = [], constraints = [], actions = new Map(), phases = new Map(), commands = new Map();
  const seen = new Set();
  const dup = (kind, name, n) => {
    const key = kind + ':' + name;
    if (seen.has(key)) { err('E_DUP', `${kind} ${name} 重复定义`, n); return true; }
    seen.add(key); return false;
  };
  const resolveType = (t) => {
    const name = typeName(t);
    if (types.has(name)) return types.get(name).kind === 'enum' ? 'Enum(' + name + ')' : name;
    err('E_UNKNOWN_TYPE', `未知类型 ${name}`, t);
    return null;
  };
  const registerRelation = (name, params, line, col, functional) => {
    const resolved = params.map(resolveType);
    if (relations.has(name)) { err('E_DUP', `关系 ${name} 重复定义`, { line, col }); return; }
    relations.set(name, { name, types: resolved, functional: !!functional, attrs: {} });
  };

  // Pass 1: declarations
  for (const d of ast.decls) {
    switch (d.kind) {
      case 'TypeDecl':
        if (!dup('TYPE', d.name, d)) types.set(d.name, { kind: 'entity' });
        break;
      case 'EnumDecl':
        if (!dup('ENUM', d.name, d)) {
          types.set(d.name, { kind: 'enum', values: d.values });
          for (const v of d.values) {
            if (enumValueType.has(v)) err('E_DUP', `枚举值 @${v} 重复（跨枚举不唯一）`, d);
            else enumValueType.set(v, d.name);
          }
        }
        break;
      case 'PropertyDecl': {
        if (!types.has(d.type)) { err('E_UNKNOWN_TYPE', `未知实体类型 ${d.type}`, d); break; }
        const relName = d.type + '.' + d.field;
        registerRelation(relName, [{ kind: 'NamedType', name: d.type }, d.typeExpr], d.line, d.col, true);
        if (relations.has(relName)) relations.get(relName).attrs = d.attrs;
        break;
      }
      case 'RelationDecl':
        registerRelation(d.name, d.params, d.line, d.col, false);
        break;
      case 'FunctionalDecl':
        registerRelation(d.name, d.params, d.line, d.col, true);
        break;
      case 'RuleDecl':
        if (!dup('RULE', d.name, d)) rules.push(d);
        break;
      case 'ConstraintDecl':
        if (!dup('CONSTRAINT', d.name, d)) constraints.push(d);
        break;
      case 'ActionDecl':
        if (!dup('ACTION', d.name, d)) actions.set(d.name, d);
        break;
      case 'PhaseDecl':
        if (!dup('PHASE', d.name, d)) phases.set(d.name, d);
        break;
      case 'CommandDecl':
        if (!dup('COMMAND', d.verb, d)) commands.set(d.verb, d);
        break;
      default: err('E_PARSE', '未知 AST 节点 ' + d.kind, d);
    }
  }

  // Expression / goal checking
  const exprType = (expr, env, allowRandom) => {
    switch (expr.kind) {
      case 'Num': return expr.type;
      case 'VarRef':
        if (!env.has(expr.name)) { err('E_UNBOUND_VAR', `变量 ?${expr.name} 未绑定`, expr); return null; }
        return env.get(expr.name);
      case 'Call': {
        const arity = { min: 1, max: 2, floor: 1, ceil: 1, abs: 1 }[expr.fn];
        if (arity == null || (expr.args.length !== arity && !(expr.fn === 'min' || expr.fn === 'max'))) {
          err('E_BUILTIN', `纯函数 ${expr.fn} 不存在或参数个数错误`, expr); return null;
        }
        if (expr.fn === 'min' || expr.fn === 'max') {
          if (expr.args.length < 1) { err('E_ARITY', `${expr.fn} 至少需要 1 个参数`, expr); return null; }
        }
        for (const a of expr.args) if (!isNumeric(exprType(a, env, allowRandom))) err('E_TYPE_MISMATCH', `${expr.fn} 需要数值参数`, a);
        return 'Num';
      }
      case 'CompareExpr': {
        const lt = exprType(expr.lhs, env, allowRandom);
        const rt = exprType(expr.rhs, env, allowRandom);
        if (!isNumeric(lt) || !isNumeric(rt)) err('E_TYPE_MISMATCH', '布尔比较需要数值两边', expr);
        return 'Bool';
      }
      case 'Unary':
        if (!isNumeric(exprType(expr.expr, env, allowRandom))) err('E_TYPE_MISMATCH', '一元负号需要数值', expr);
        return 'Num';
      case 'Binary':
        if (!isNumeric(exprType(expr.lhs, env, allowRandom)) || !isNumeric(exprType(expr.rhs, env, allowRandom))) {
          err('E_TYPE_MISMATCH', '算术运算需要数值', expr);
        }
        return 'Num';
      default: err('E_PARSE', '未知表达式节点', expr); return null;
    }
  };

  const checkAtom = (atom, env, allowBind) => {
    const rel = relations.get(atom.pred);
    if (!rel) { err('E_UNDEFINED', `未声明的关系 ${atom.pred}`, atom); return; }
    if (rel.types.length !== atom.args.length) {
      err('E_ARITY', `${atom.pred} 期望 ${rel.types.length} 个参数，实际 ${atom.args.length}`, atom);
      return;
    }
    atom.args.forEach((a, idx) => {
      const expected = rel.types[idx];
      if (a.kind === 'Lit') {
        if (!compatible(a.type, expected)) err('E_TYPE_MISMATCH', `${atom.pred} 第 ${idx + 1} 个参数期望 ${expected}，实际 ${a.type}`, a);
      } else if (a.kind === 'EnumLit') {
        const et = enumValueType.get(a.value);
        if (!et) err('E_UNDEFINED', `未声明的枚举值 @${a.value}`, a);
        else if (expected !== 'Enum(' + et + ')') err('E_TYPE_MISMATCH', `${atom.pred} 第 ${idx + 1} 个参数期望 ${expected}，实际 Enum(${et})`, a);
      } else if (a.kind === 'Const') {
        if (SCALARS.has(expected) || expected.startsWith('Enum(')) {
          err('E_TYPE_MISMATCH', `${atom.pred} 第 ${idx + 1} 个参数为标量/枚举，不能使用内容常量 ${a.name}`, a);
        }
      } else if (a.kind === 'Var') {
        if (env.has(a.name)) {
          if (!compatible(env.get(a.name), expected)) err('E_VAR_TYPE', `变量 ?${a.name} 类型冲突：${env.get(a.name)} 与 ${expected}`, a);
        } else if (allowBind) env.set(a.name, expected);
        else err('E_UNBOUND_VAR', `变量 ?${a.name} 在目标中未绑定`, a);
      } else if (a.kind === 'VarRef') {
        if (!env.has(a.name)) err('E_UNBOUND_VAR', `变量 ?${a.name} 在效果表达式中未绑定`, a);
        else if (!compatible(env.get(a.name), expected)) err('E_VAR_TYPE', `变量 ?${a.name} 类型冲突：${env.get(a.name)} 与 ${expected}`, a);
      } else if (['Num', 'Binary', 'Unary', 'Call', 'CompareExpr'].includes(a.kind)) {
        const t = exprType(a, env, false);
        if (!isNumeric(t) || !isNumeric(expected)) {
          err('E_TYPE_MISMATCH', `${atom.pred} 第 ${idx + 1} 个参数期望 ${expected}，仅数值位置允许算术表达式`, a);
        }
      }
    });
  };

  const analyzeGoals = (goals, env, opts = {}) => {
    const arithBound = new Set();
    for (const g of goals) {
      switch (g.kind) {
        case 'Atom': checkAtom(g, env, true); break;
        case 'Neg': {
          checkAtom(g.atom, env, false);
          break;
        }
        case 'Assign': {
          const t = exprType(g.expr, env, opts.allowRandom);
          if (!isNumeric(t) && t !== 'Bool') err('E_TYPE_MISMATCH', `赋值 ?${g.var} 右侧必须为数值或布尔比较`, g);
          if (env.has(g.var)) {
            if (!isNumeric(env.get(g.var))) err('E_VAR_TYPE', `变量 ?${g.var} 类型冲突`, g);
          } else env.set(g.var, t);
          arithBound.add(g.var);
          break;
        }
        case 'Compare': {
          const lt = exprType(g.lhs, env, opts.allowRandom);
          const rt = exprType(g.rhs, env, opts.allowRandom);
          if (g.op === '==' || g.op === '!=') {
            if (isNumeric(lt) && isNumeric(rt)) { /* ok */ }
            else if (!lt || !rt || lt !== rt) err('E_TYPE_MISMATCH', `相等比较两侧类型不一致：${lt} 与 ${rt}`, g);
          } else if (!isNumeric(lt) || !isNumeric(rt)) {
            err('E_TYPE_MISMATCH', '比较运算需要数值', g);
          }
          break;
        }
        case 'Agg': {
          if (!['COUNT', 'SUM', 'MIN', 'MAX', 'PRODUCT'].includes(g.fn)) err('E_BUILTIN', `未知聚合 ${g.fn}`, g);
          const innerEnv = new Map(env);
          analyzeGoals(g.body, innerEnv, { ...opts, inAgg: true });
          if (!innerEnv.has(g.aggVar)) err('E_UNBOUND_VAR', `聚合变量 ?${g.aggVar} 未在聚合体内绑定`, g);
          else if (g.fn !== 'COUNT' && !isNumeric(innerEnv.get(g.aggVar))) {
            err('E_TYPE_MISMATCH', `聚合变量 ?${g.aggVar} 必须为数值`, g);
          }
          env.set(g.var, g.fn === 'COUNT' ? 'Int' : 'Num');
          arithBound.add(g.var);
          break;
        }
        case 'Random': {
          if (!opts.allowRandom) err('E_RANDOM_POSITION', 'RANDOM 只允许出现在 ACTION WHERE 中', g);
          if (g.lo > g.hi) err('E_PARSE', 'RANDOM 区间下界大于上界', g);
          env.set(g.var, 'Num');
          arithBound.add(g.var);
          break;
        }
        case 'Roll': {
          if (!opts.allowRandom) err('E_RANDOM_POSITION', 'ROLL 只允许出现在 ACTION WHERE 中', g);
          if (g.sides < 2) err('E_PARSE', 'ROLL 骰面数必须 >= 2', g);
          env.set(g.var, 'Int');
          arithBound.add(g.var);
          break;
        }
        default: err('E_PARSE', '未知目标节点 ' + g.kind, g);
      }
    }
    return arithBound;
  };

  for (const r of rules) {
    const env = new Map();
    const arithBound = analyzeGoals(r.body, env, {});
    const rel = relations.get(r.head.pred);
    if (!rel) err('E_UNDEFINED', `规则头关系 ${r.head.pred} 未声明`, r.head);
    else {
      if (rel.types.length !== r.head.args.length) err('E_ARITY', `规则头 ${r.head.pred} 参数个数不符`, r.head);
      r.head.args.forEach((a, idx) => {
        if (a.kind !== 'Var') err('E_PARSE', '规则头参数必须是变量', a);
        else if (!env.has(a.name)) err('E_UNBOUND', `规则头变量 ?${a.name} 未被正目标或有界算术绑定`, a);
        else if (idx < rel.types.length && !compatible(env.get(a.name), rel.types[idx])) {
          err('E_VAR_TYPE', `规则头 ?${a.name} 类型 ${env.get(a.name)} 与关系签名 ${rel.types[idx]} 不符`, a);
        }
      });
    }
    r._arithBound = arithBound;
    r._env = env;
  }

  for (const c of constraints) {
    const env = new Map();
    analyzeGoals(c.body, env, {});
    const free = [...enumVars(c.body)].filter(v => !env.has(v));
    if (free.length) err('E_UNBOUND', `约束 ${c.name} 存在未绑定变量 ?${free[0]}`, c);
  }

  for (const a of actions.values()) {
    const env = new Map();
    for (const p of a.params) {
      const t = resolveType(p.type);
      if (env.has(p.var)) err('E_DUP', `动作 ${a.name} 参数 ?${p.var} 重复`, p);
      env.set(p.var, t || '?');
    }
    analyzeGoals(a.requires, env, { allowRandom: false });
    analyzeGoals(a.where, env, { allowRandom: true });
    for (const e of a.effects) {
      const rel = relations.get(e.atom.pred);
      if (!rel) { err('E_UNDEFINED', `效果关系 ${e.atom.pred} 未声明`, e.atom); continue; }
      if (e.op === 'set' && !rel.functional) {
        err('E_FUNC_SET', `set 只能用于 FUNCTIONAL 关系：${e.atom.pred}`, e);
      }
      checkAtom(e.atom, env, false);
    }
    a._env = env;
  }

  for (const p of phases.values()) {
    for (const name of p.allowed) if (!actions.has(name)) err('E_UNDEFINED', `阶段 ${p.name} 允许了未声明动作 ${name}`, p);
    for (const adv of p.advances) {
      const env = new Map();
      analyzeGoals(adv.when, env, {});
      if (!phases.has(adv.to)) err('E_UNDEFINED', `阶段 ${p.name} 迁移目标 ${adv.to} 未声明`, p);
    }
  }

  for (const c of commands.values()) {
    if (!actions.has(c.action)) { err('E_UNDEFINED', `命令 ${c.verb} 指向未声明动作 ${c.action}`, c); continue; }
    const a = actions.get(c.action);
    const cmdEnv = new Map([['self', 'Self']]);
    for (const p of c.params) cmdEnv.set(p.var, resolveType(p.type));
    const argCount = c.args.length;
    const targetParams = a.params.length;
    if (argCount !== targetParams) {
      err('E_ARITY', `命令 ${c.verb} 传递 ${argCount} 个参数，动作 ${c.action} 需要 ${targetParams} 个`, c);
    } else {
      c.args.forEach((t, idx) => {
        if (t.kind === 'Var') {
          const vt = cmdEnv.get(t.name);
          if (!vt) err('E_UNBOUND', `命令参数 ?${t.name} 未在命令签名中声明`, t);
          else if (!compatible(vt, resolveType(a.params[idx].type))) {
            err('E_TYPE_MISMATCH', `命令 ${c.verb} 第 ${idx + 1} 个参数类型与动作 ${c.action} 不符`, t);
          }
        } else if (t.kind === 'Const') {
          if (SCALARS.has(resolveType(a.params[idx].type))) err('E_TYPE_MISMATCH', `命令常量不能传入标量参数`, t);
        } else err('E_PARSE', '命令映射参数必须是变量或内容常量', t);
      });
    }
  }

  // Pass 4: predicate dependency graph, SCC, stratification
  const predDeps = new Map();
  const addEdge = (from, to, sign) => {
    if (!predDeps.has(from)) predDeps.set(from, []);
    const arr = predDeps.get(from);
    let e = arr.find(x => x.to === to);
    if (!e) { e = { to, signs: new Set() }; arr.push(e); }
    e.signs.add(sign);
  };
  const collectPreds = (goals, sign) => {
    for (const g of goals) {
      if (g.kind === 'Atom') addEdge(null, g.pred, sign);
      else if (g.kind === 'Neg') addEdge(null, g.atom.pred, 'neg');
      else if (g.kind === 'Agg') collectPreds(g.body, 'agg');
    }
  };
  for (const r of rules) {
    const collect = (goals, sign) => {
      for (const g of goals) {
        if (g.kind === 'Atom') addEdge(r.head.pred, g.pred, sign);
        else if (g.kind === 'Neg') addEdge(r.head.pred, g.atom.pred, 'neg');
        else if (g.kind === 'Agg') collect(g.body, 'agg');
      }
    };
    collect(r.body, 'pos');
    if (!predDeps.has(r.head.pred)) predDeps.set(r.head.pred, []);
  }
  for (const name of relations.keys()) if (!predDeps.has(name)) predDeps.set(name, []);

  // Tarjan SCC over predicate graph
  let index = 0;
  const idx = new Map(), low = new Map(), stack = [], onStack = new Set(), sccs = [];
  const strong = (v) => {
    idx.set(v, index); low.set(v, index); index++;
    stack.push(v); onStack.add(v);
    for (const e of predDeps.get(v) || []) {
      if (!idx.has(e.to)) { strong(e.to); low.set(v, Math.min(low.get(v), low.get(e.to))); }
      else if (onStack.has(e.to)) low.set(v, Math.min(low.get(v), idx.get(e.to)));
    }
    if (low.get(v) === idx.get(v)) {
      const comp = [];
      let w;
      do { w = stack.pop(); onStack.delete(w); comp.push(w); } while (w !== v);
      sccs.push(comp);
    }
  };
  for (const v of predDeps.keys()) if (!idx.has(v)) strong(v);
  const sccOf = new Map();
  sccs.forEach((comp, id) => comp.forEach(p => sccOf.set(p, id)));

  const recursiveSccs = new Set();
  sccs.forEach((comp, id) => {
    const inComp = new Set(comp);
    for (const from of comp) {
      for (const e of predDeps.get(from) || []) {
        if (!inComp.has(e.to)) continue;
        if (e.signs.has('neg')) err('E_UNSTRATIFIED', `否定依赖形成环：${from} → ${e.to}`, rules[0]);
        if (e.signs.has('agg')) err('E_AGG_STRATIFY', `聚合依赖形成环：${from} → ${e.to}`, rules[0]);
        if (e.signs.has('pos')) recursiveSccs.add(id);
      }
    }
  });

  // Topological strata (dep → head)
  const sccDeps = sccs.map(() => new Set());
  sccs.forEach((comp, id) => {
    for (const from of comp) {
      for (const e of predDeps.get(from) || []) {
        const dep = sccOf.get(e.to);
        if (dep !== undefined && dep !== id) sccDeps[id].add(dep);
      }
    }
  });
  const stratum = new Array(sccs.length).fill(-1);
  let progress = true;
  while (progress) {
    progress = false;
    for (let id = 0; id < sccs.length; id++) {
      if (stratum[id] >= 0) continue;
      const deps = [...sccDeps[id]];
      if (deps.every(d => stratum[d] >= 0)) {
        stratum[id] = deps.length ? Math.max(...deps.map(d => stratum[d])) + 1 : 0;
        progress = true;
      }
    }
  }
  const predicateStratum = new Map();
  sccs.forEach((comp, id) => comp.forEach(p => predicateStratum.set(p, stratum[id])));

  // Pass 5: boundedness (conservative: arithmetic-bound head var in recursive predicate)
  for (const r of rules) {
    if (recursiveSccs.has(sccOf.get(r.head.pred))) {
      for (const a of r.head.args) {
        if (r._arithBound.has(a.name)) {
          err('E_UNBOUNDED_ARITH', `递归规则 ${r.name} 的规则头变量 ?${a.name} 由算术构造，可能无界`, a);
        }
      }
    }
  }

  // Content validation
  let content = null;
  if (contentAst) {
    content = { name: contentAst.name, version: contentAst.version, facts: [] };
    const seenFunctional = new Map();
    for (const f of contentAst.facts) {
      const rel = relations.get(f.pred);
      if (!rel) { err('E_UNDEFINED', `内容事实引用未声明关系 ${f.pred}`, f, contentAst.file); continue; }
      if (rel.types.length !== f.args.length) { err('E_ARITY', `内容事实 ${f.pred} 参数个数不符`, f, contentAst.file); continue; }
      const tuple = [];
      let ok = true;
      f.args.forEach((a, idx) => {
        const expected = rel.types[idx];
        let val;
        if (a.kind === 'Lit') {
          if (!compatible(a.type, expected)) { err('E_CONTENT_TYPE', `${f.pred} 第 ${idx + 1} 个参数期望 ${expected}`, a, contentAst.file); ok = false; }
          val = a.value;
          if (rel.attrs && rel.attrs.min != null && a.type === 'Int' && val < rel.attrs.min) {
            err('E_CONTENT_TYPE', `${f.pred} 值 ${val} 小于 MIN ${rel.attrs.min}`, a, contentAst.file); ok = false;
          }
          if (rel.attrs && rel.attrs.max != null && a.type === 'Int' && val > rel.attrs.max) {
            err('E_CONTENT_TYPE', `${f.pred} 值 ${val} 大于 MAX ${rel.attrs.max}`, a, contentAst.file); ok = false;
          }
        } else if (a.kind === 'EnumLit') {
          const et = enumValueType.get(a.value);
          if (expected !== 'Enum(' + et + ')') { err('E_CONTENT_TYPE', `${f.pred} 枚举 @${a.value} 与 ${expected} 不符`, a, contentAst.file); ok = false; }
          val = '@' + a.value;
        } else if (a.kind === 'Const') {
          if (SCALARS.has(expected) || expected.startsWith('Enum(')) {
            err('E_CONTENT_TYPE', `${f.pred} 标量/枚举位置不能使用常量 ${a.name}`, a, contentAst.file); ok = false;
          }
          val = a.name;
        } else { err('E_CONTENT_TYPE', '内容事实不能包含变量', a, contentAst.file); ok = false; }
        tuple.push(val);
      });
      if (rel.functional && ok) {
        const key = JSON.stringify(tuple.slice(0, -1));
        const map = seenFunctional.get(f.pred) || new Map();
        if (map.has(key) && map.get(key) !== tuple[tuple.length - 1]) {
          err('E_CONTENT_FUNC', `${f.pred} 对键 ${key} 存在多个不同值`, f, contentAst.file);
        } else map.set(key, tuple[tuple.length - 1]);
        seenFunctional.set(f.pred, map);
      }
      if (ok) content.facts.push({ pred: f.pred, args: tuple });
    }
  }

  // Dependency graph for impact analysis (rule → rule / predicate → predicate)
  const ruleToPredicates = new Map(), predicateToRules = new Map(), ruleToRules = new Map();
  for (const r of rules) {
    const bodyPreds = new Set();
    const collect = (goals) => {
      for (const g of goals) {
        if (g.kind === 'Atom') bodyPreds.add(g.pred);
        else if (g.kind === 'Neg') bodyPreds.add(g.atom.pred);
        else if (g.kind === 'Agg') collect(g.body);
      }
    };
    collect(r.body);
    ruleToPredicates.set(r.name, [...bodyPreds]);
    for (const p of bodyPreds) {
      if (!predicateToRules.has(p)) predicateToRules.set(p, []);
      predicateToRules.get(p).push(r.name);
    }
  }
  // Downstream impact: rules whose body (transitively) consumes this rule's head predicate.
  const ruleByName = new Map(rules.map(r => [r.name, r]));
  for (const r of rules) {
    const seenDown = new Set();
    const stack = [...(predicateToRules.get(r.head.pred) || [])];
    while (stack.length) {
      const rn = stack.pop();
      if (seenDown.has(rn) || rn === r.name) continue;
      seenDown.add(rn);
      const downstream = ruleByName.get(rn);
      if (downstream) for (const next of (predicateToRules.get(downstream.head.pred) || [])) stack.push(next);
    }
    ruleToRules.set(r.name, [...seenDown]);
  }

  // 动作 / 约束 / 阶段对谓词的依赖（AI 修改影响面）
  const predicateToActions = new Map(), predicateToConstraints = new Map(), predicateToPhases = new Map();
  const collectConsumers = (goals, map, owner) => {
    const preds = new Set();
    const walk = (gs) => {
      for (const g of gs) {
        if (g.kind === 'Atom') preds.add(g.pred);
        else if (g.kind === 'Neg') preds.add(g.atom.pred);
        else if (g.kind === 'Agg') walk(g.body);
      }
    };
    walk(goals);
    for (const p of preds) {
      if (!map.has(p)) map.set(p, []);
      if (!map.get(p).includes(owner)) map.get(p).push(owner);
    }
  };
  for (const a of actions.values()) {
    collectConsumers(a.requires, predicateToActions, a.name);
    collectConsumers(a.where, predicateToActions, a.name);
  }
  for (const c of constraints) collectConsumers(c.body, predicateToConstraints, c.name);
  for (const p of phases.values()) for (const adv of p.advances) collectConsumers(adv.when, predicateToPhases, p.name);

  return {
    ok: !diag.hasErrors(),
    diagnostics: diag.list,
    symbols: { types, relations, enumValueType, actions, phases, commands },
    rules, constraints, content,
    predicateStratum, ruleToPredicates, predicateToRules, ruleToRules, sccs,
    predicateToActions, predicateToConstraints, predicateToPhases,
  };
}

module.exports = { analyzeSystem, Diagnostics, compatible, isNumeric };
