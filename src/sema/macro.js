'use strict';

// 0.4 S-12（RM-61）：目标宏（MACRO）装载期展开——AST 结构化替换。
// 语义见 docs/spec/CHALK-SPEC-v0.4.md 卷 A §A.12（S-12）。
//
// - 宏是**模块内局部**构件：不进全局声明表、不导出、不跨模块；按声明归属模块（decl.module）解析；
// - 宏体是目标列表（与规则体同形：原子 / 比较 / EXISTS / IN）；形参 $p 只出现在项与表达式位置；
// - 调用形如 `Name(项, ...)`：实参按 AST 原样代入形参（不拼字符串、不二次解析、不递归求值）；
// - 有界（H4）：宏体 ≤ 200 目标；展开链深度 ≤ 16；单声明展开生成目标总数 ≤ 2000；循环 → E_TEMPLATE_CYCLE；
// - 0 新错误码：复用 E_TEMPLATE_ARG / E_TEMPLATE_ARITY / E_TEMPLATE_CYCLE / E_TEMPLATE_DEPTH / E_TEMPLATE_LIMIT / E_SEM_DUPLICATE。

const { ChalkError } = require('../core/diagnostics');

const MAX_MACRO_BODY = 200;
const MAX_MACRO_DEPTH = 16;
const MAX_MACRO_GOALS = 2000;

function macroErr(code, message, span, related = []) {
  const s = span || {};
  return new ChalkError(code, message, {
    file: s.file || null, line: s.line == null ? null : s.line, col: s.col == null ? null : s.col,
    phase: 'load', related,
  });
}

function deepClone(v) {
  if (Array.isArray(v)) return v.map(deepClone);
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const k of Object.keys(v)) out[k] = deepClone(v[k]);
  return out;
}

/** 把宏体节点中的形参引用 $p 替换为调用点实参（AST 节点深拷贝）；其余节点原样深拷贝。 */
function substitute(node, macro, argFor, callSpan) {
  if (Array.isArray(node)) return node.map((x) => substitute(x, macro, argFor, callSpan));
  if (!node || typeof node !== 'object') return node;
  if (node.kind === 'ParamRef') {
    if (!argFor.has(node.name)) {
      throw macroErr('E_TEMPLATE_ARG', `宏 ${macro.name} 使用了未声明的参数 $${node.name}`, node.span || callSpan || macro.span);
    }
    return deepClone(argFor.get(node.name));
  }
  const out = {};
  for (const k of Object.keys(node)) {
    const v = node[k];
    out[k] = (v && typeof v === 'object') ? substitute(v, macro, argFor, callSpan) : v;
  }
  return out;
}

/** 深度扫描：目标树中是否存在对当前模块宏表中某个宏的调用（含取反调用，取反在展开时报错）。 */
function hasMacroCall(v, tab) {
  if (Array.isArray(v)) {
    for (const x of v) if (hasMacroCall(x, tab)) return true;
    return false;
  }
  if (!v || typeof v !== 'object') return false;
  if (v.kind === 'Atom' && typeof v.pred === 'string' && tab.has(v.pred)) return true;
  for (const k of Object.keys(v)) {
    if (k === 'span') continue;
    if (hasMacroCall(v[k], tab)) return true;
  }
  return false;
}

/**
 * 对展开后的顶层声明做宏展开（就地替换目标列表）。
 * @param decls  模板展开后的顶层声明（含 decl.module 归属）
 * @param macros expandModules 收集的宏声明（{ name, params, body, module, file, span }）
 */
function expandMacros(decls, macros) {
  const list = Array.isArray(macros) ? macros : [];
  if (list.length === 0) return { macroCount: 0, expansions: 0 };

  // 1) 按模块名分组；同模块宏名重复 / 宏体超限
  const byMod = new Map();
  for (const m of list) {
    if (m.body.length > MAX_MACRO_BODY) {
      throw macroErr('E_TEMPLATE_LIMIT', `宏 ${m.name} 体目标数 ${m.body.length} 超过上限 ${MAX_MACRO_BODY}`, m.span);
    }
    if (!byMod.has(m.module)) byMod.set(m.module, new Map());
    const tab = byMod.get(m.module);
    if (tab.has(m.name)) {
      const prev = tab.get(m.name);
      throw macroErr('E_SEM_DUPLICATE', `宏名重复: ${m.name}（首次定义于 ${prev.span.file || prev.file}:${prev.span.line}:${prev.span.col}）`, m.span, [
        { kind: 'macro-decl', name: m.name, file: prev.span.file || prev.file, line: prev.span.line, col: prev.span.col },
      ]);
    }
    tab.set(m.name, m);
  }

  // 2) 宏名不得与同模块顶层声明重名（规则/操作/约束/视图/表/枚举/类型）
  const declNames = new Map();
  for (const d of decls) {
    if (!d || typeof d !== 'object' || typeof d.name !== 'string') continue;
    const key = d.module || 'main';
    if (!declNames.has(key)) declNames.set(key, new Set());
    declNames.get(key).add(d.name);
  }
  for (const [mod, tab] of byMod) {
    const names = declNames.get(mod);
    if (!names) continue;
    for (const m of tab.values()) {
      if (names.has(m.name)) {
        throw macroErr('E_SEM_DUPLICATE', `宏名 ${m.name} 与模块 ${mod} 的顶层声明重名`, m.span);
      }
    }
  }

  let expansions = 0;

  function expandGoal(g, tab, stack, budget) {
    if (g && g.kind === 'Atom' && !g.negated && typeof g.pred === 'string' && tab.has(g.pred)) {
      const m = tab.get(g.pred);
      if (stack.includes(m.name)) {
        throw macroErr('E_TEMPLATE_CYCLE', `宏展开循环: ${stack.concat(m.name).join(' -> ')}`, g.span || m.span);
      }
      if (stack.length + 1 > MAX_MACRO_DEPTH) {
        throw macroErr('E_TEMPLATE_DEPTH', `宏展开深度超过上限 ${MAX_MACRO_DEPTH}（在 ${m.name}）`, g.span || m.span);
      }
      if (g.args.length !== m.params.length) {
        throw macroErr('E_TEMPLATE_ARITY', `宏 ${m.name} 需要 ${m.params.length} 个实参，实际 ${g.args.length}`, g.span || m.span);
      }
      const argFor = new Map();
      for (let i = 0; i < m.params.length; i++) argFor.set(m.params[i], g.args[i]);
      const produced = m.body.map((b) => substitute(b, m, argFor, g.span));
      expansions++;
      const nextStack = stack.concat(m.name);
      const out = [];
      for (const p of produced) {
        for (const eg of expandGoal(p, tab, nextStack, budget)) {
          out.push(eg);
          budget.gen++;
          if (budget.gen > MAX_MACRO_GOALS) {
            throw macroErr('E_TEMPLATE_LIMIT', `宏展开生成的目标总数超过上限 ${MAX_MACRO_GOALS}`, g.span || m.span);
          }
        }
      }
      return out;
    }
    if (g && g.kind === 'Atom' && g.negated && typeof g.pred === 'string' && tab.has(g.pred)) {
      throw macroErr('E_TEMPLATE_ARG', `宏调用不能取反（NOT）: ${g.pred}`, g.span || null);
    }
    return [g];
  }

  function expandGoalList(goals, tab) {
    if (!Array.isArray(goals) || !hasMacroCall(goals, tab)) return goals;
    const budget = { gen: 0 };
    const out = [];
    for (const g of goals) {
      for (const eg of expandGoal(g, tab, [], budget)) out.push(eg);
    }
    return out;
  }

  // 3) 逐个声明按归属模块的宏表展开目标位置（规则体 / 约束体 / 操作 REQUIRES）
  for (const d of decls) {
    if (!d || typeof d !== 'object') continue;
    const tab = byMod.get(d.module || 'main');
    if (!tab) continue;
    if (d.kind === 'RuleDecl') d.body = expandGoalList(d.body, tab);
    else if (d.kind === 'ConstraintDecl') d.body = expandGoalList(d.body, tab);
    else if (d.kind === 'OperationDecl' && Array.isArray(d.requires)) d.requires = expandGoalList(d.requires, tab);
  }

  return { macroCount: list.length, expansions };
}

module.exports = { expandMacros, MAX_MACRO_BODY, MAX_MACRO_DEPTH, MAX_MACRO_GOALS };
