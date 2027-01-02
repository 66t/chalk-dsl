'use strict';

// R3 装载期模板展开器（纯 AST 结构变换；不触碰文件系统/运行时/时间/随机）
// 语义见 docs/spec/CHALK-R3-SUBSET.md §4–§6。

const { ChalkError } = require('../core/diagnostics');
const { node } = require('../core/ast');
const { is04 } = require('../core/lang');
const { normalizeRel, joinRel, dirnamePosix } = require('./modules');

const MAX_TEMPLATE_DEPTH = 16;
const MAX_TEMPLATE_BODY = 200;
const MAX_GENERATED_DECLS = 2000;
const MAX_FIELD_BLOCK_ITEMS = 64; // R4（0.3）S-08-05：每块条目数上限（含显式 KEY 条目）
const MAX_FOR_ITEMS = 64; // 0.4 S-13：编译期 FOR 列表项数上限

// 实参绑定种类的中文标签（仅用于诊断消息）
function specLabel(spec) {
  if (!spec) return '未声明';
  if (spec.kind === 'block') return '字段块';
  if (spec.kind === 'ident') return '标识符';
  if (spec.kind === 'lit') return '字面量';
  return String(spec.kind);
}

function tplErr(code, message, span, related = []) {
  const s = span || {};
  return new ChalkError(code, message, {
    file: s.file || null, line: s.line == null ? null : s.line, col: s.col == null ? null : s.col,
    phase: 'load', related,
  });
}

function framesToRelated(frames) {
  return (frames || []).map(f => ({ kind: 'expansion', template: f.template, file: f.file, line: f.line, col: f.col }));
}

/** 给生成物及其全部子节点打上来源链标记（供 sema/eval 诊断透出 related）。 */
function stampProvenance(obj, ef) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { for (const x of obj) stampProvenance(x, ef); return; }
  if (obj.kind && obj.span && !obj.expandedFrom) obj.expandedFrom = ef;
  for (const k of Object.keys(obj)) {
    if (k === 'span' || k === 'expandedFrom') continue;
    const v = obj[k];
    if (v && typeof v === 'object') stampProvenance(v, ef);
  }
}

function collectTemplateDeclaredNames(body) {
  const names = [];
  const add = (n) => { if (typeof n === 'string') names.push(n); };
  for (const item of body) {
    if (item.kind === 'ApplyDecl') continue;
    if (item.kind === 'IfStmt') {
      // 0.4 S-13：编译期 IF 分支体内的声明同样参与模板卫生改名收集
      for (const n of collectTemplateDeclaredNames(item.thenBody)) add(n);
      if (item.elseBody) for (const n of collectTemplateDeclaredNames(item.elseBody)) add(n);
      continue;
    }
    // 0.4 S-13：FOR 循环体内的声明不并入模板级改名集——每次迭代按本次迭代序号单独卫生改名
    // （见 collectLoopBodyNames / expandTemplateItems 的 per-iteration renames）
    if (item.kind === 'ForStmt') continue;
    if (item.kind === 'EnumDecl') {
      add(item.name);
      // 0.4 S-10（DEC-12）：模板生成的枚举值保留源名、不参与卫生改名（内容包/查询用源名）。
      // 枚举值在 CHALK 中全局唯一（TYP-06），源名可见即占用全局值名；0.1–0.3 维持旧行为。
      if (!is04()) for (const v of item.values) add(v);
    } else if (item.name !== undefined) {
      add(item.name);
    }
  }
  return names;
}

/** 0.4 S-13：FOR 循环体（可含 IF/嵌套 FOR 分支）内声明的字面名——每次迭代各自卫生改名用。 */
function collectLoopBodyNames(body) {
  const names = [];
  const add = (n) => { if (typeof n === 'string') names.push(n); };
  for (const item of body) {
    if (item.kind === 'ApplyDecl') continue;
    if (item.kind === 'IfStmt') {
      for (const n of collectLoopBodyNames(item.thenBody)) add(n);
      if (item.elseBody) for (const n of collectLoopBodyNames(item.elseBody)) add(n);
      continue;
    }
    if (item.kind === 'ForStmt') {
      for (const n of collectLoopBodyNames(item.body)) add(n);
      continue;
    }
    if (item.kind === 'EnumDecl') {
      add(item.name);
      if (!is04()) for (const v of item.values) add(v);
    } else if (item.name !== undefined) {
      add(item.name);
    }
  }
  return names;
}

/** 0.4 S-13：模板体语句总数（含编译期 IF/FOR 分支体内，递归计；上限沿用 MAX_TEMPLATE_BODY）。 */
function countTemplateStatements(items) {
  let n = 0;
  for (const item of items) {
    n++;
    if (item.kind === 'IfStmt') {
      n += countTemplateStatements(item.thenBody);
      if (item.elseBody) n += countTemplateStatements(item.elseBody);
    } else if (item.kind === 'ForStmt') {
      n += countTemplateStatements(item.body);
    }
  }
  return n;
}

/**
 * 展开模块图中的模板/APPLY，返回合并后的顶层声明与模块信息。
 * 生成物 span 定位到最内层 APPLY 调用点，并携带 expandedFrom（来源链）。
 */
function expandModules(modGraph) {
  const modules = modGraph.modules;
  const byRel = modGraph.byRel || new Map(modules.map(m => [m.rel, m]));
  // 0.4 S-11（RM-61）：模板按「所属模块」分命名空间；0.1–0.3 仍为全局唯一模板表（原行为）。
  const s11 = is04();
  const tplByOwner = new Map();     // ownerRel -> Map(name -> tpl)
  const allByName = new Map();      // name -> [tpl...]（0.4 起跨模块可同名；0.1–0.3 恒 ≤ 1）
  const exportedByName = new Map(); // name -> [tpl...]（已导出模板）
  let templateCount = 0;

  for (const mod of modules) {
    mod.templateNames = new Set();
    mod.aliasMap = new Map(); // 0.4 S-11：IMPORT ... AS 别名 -> 目标模块 rel
    const modLocal = new Map();
    const ownerTpls = new Map();
    if (s11) {
      for (const imp of (mod.ast.imports || [])) {
        if (!imp.alias) continue;
        if (mod.aliasMap.has(imp.alias)) {
          throw tplErr('E_SEM_DUPLICATE', `模块 ${mod.name} 的 IMPORT 别名重复: ${imp.alias}`, imp.span);
        }
        const targetRel = imp.resolvedRel || normalizeRel(joinRel(dirnamePosix(mod.rel), imp.path));
        mod.aliasMap.set(imp.alias, targetRel);
      }
    }
    for (const tpl of mod.templates) {
      if (modLocal.has(tpl.name)) {
        const firstSpan = modLocal.get(tpl.name);
        throw tplErr('E_SEM_DUPLICATE', `模块 ${mod.name} 模板名重复: ${tpl.name}（首次定义于 ${firstSpan.file || mod.file}:${firstSpan.line}:${firstSpan.col}）`, tpl.span, [
          { kind: 'template-decl', template: tpl.name, file: firstSpan.file || mod.file, line: firstSpan.line, col: firstSpan.col },
        ]);
      }
      const prior = allByName.get(tpl.name) || [];
      if (prior.length && !s11) {
        const prev = prior[0];
        throw tplErr('E_SEM_DUPLICATE', `模板名跨模块重复: ${tpl.name}（已定义于 ${prev.ownerFile}:${prev.span.line}:${prev.span.col}）`, tpl.span, [
          { kind: 'template-decl', template: tpl.name, file: prev.span.file || prev.ownerFile, line: prev.span.line, col: prev.span.col },
        ]);
      }
      modLocal.set(tpl.name, tpl.span);
      mod.templateNames.add(tpl.name);
      const stmtCount = countTemplateStatements(tpl.body);
      if (stmtCount > MAX_TEMPLATE_BODY) {
        throw tplErr('E_TEMPLATE_LIMIT', `模板 ${tpl.name} 体语句数 ${stmtCount} 超过上限 ${MAX_TEMPLATE_BODY}`, tpl.span);
      }
      const rec = {
        name: tpl.name, params: tpl.params, body: tpl.body,
        ownerRel: mod.rel, ownerFile: mod.file, ownerName: mod.name,
        ownerMod: mod, span: tpl.span, exported: false,
      };
      ownerTpls.set(tpl.name, rec);
      if (!allByName.has(tpl.name)) allByName.set(tpl.name, []);
      allByName.get(tpl.name).push(rec);
      templateCount++;
    }
    tplByOwner.set(mod.rel, ownerTpls);
  }

  for (const mod of modules) {
    mod.exportSet = new Set();
    for (const ex of mod.ast.exports) {
      for (const item of ex.names) {
        if (!mod.templateNames.has(item.name)) {
          throw tplErr('E_MODULE_EXPORT', `EXPORT 的名字 ${item.name} 在本模块没有对应 TEMPLATE 声明`, item.span);
        }
        mod.exportSet.add(item.name);
      }
    }
  }
  for (const recs of allByName.values()) {
    for (const t of recs) {
      t.exported = t.ownerMod.exportSet.has(t.name);
      if (t.exported) {
        if (!exportedByName.has(t.name)) exportedByName.set(t.name, []);
        exportedByName.get(t.name).push(t);
      }
    }
  }

  // 0.1–0.3：全局唯一模板表（原查找路径与消息不变）
  function legacyFind(name, visMod, span, relatedOuter) {
    const tpl = (allByName.get(name) || [])[0];
    if (!tpl) throw tplErr('E_TEMPLATE_UNDEFINED', `未找到模板: ${name}`, span, relatedOuter);
    if (tpl.ownerRel !== visMod.rel && !tpl.exported) {
      throw tplErr('E_TEMPLATE_UNDEFINED', `模板 ${name} 未导出，不能从模块 ${visMod.name} 使用`, span, relatedOuter);
    }
    return tpl;
  }

  // 0.4 S-11：非限定名先查本模块模板命名空间，再回退到「全图已导出模板」（须唯一，否则要求限定）
  function resolveUnqualified(name, visMod, span, relatedOuter) {
    const own = tplByOwner.get(visMod.rel);
    const ownT = own && own.get(name);
    if (ownT) return ownT;
    const exp = exportedByName.get(name) || [];
    if (exp.length === 1) return exp[0];
    if (exp.length > 1) {
      const mods = exp.map(t => `${t.ownerMod.name}(${t.ownerRel})`).join(', ');
      throw tplErr('E_SEM_DUPLICATE', `模板名 ${name} 在多个模块导出（${mods}），请用 别名.模板名 限定引用`, span, relatedOuter);
    }
    const all = allByName.get(name) || [];
    if (all.length === 1) {
      throw tplErr('E_TEMPLATE_UNDEFINED', `模板 ${name} 未导出，不能从模块 ${visMod.name} 使用`, span, relatedOuter);
    }
    throw tplErr('E_TEMPLATE_UNDEFINED', `未找到模板: ${name}`, span, relatedOuter);
  }

  // 0.4 S-11：限定模板名 别名.模板名（别名须为书写模块的 IMPORT ... AS 绑定；目标模板须导出）
  function resolveQualified(q, visMod, span, relatedOuter) {
    const targetRel = visMod.aliasMap ? visMod.aliasMap.get(q.alias) : undefined;
    if (!targetRel) {
      throw tplErr('E_TEMPLATE_UNDEFINED', `模块 ${visMod.name} 未绑定别名 ${q.alias}（限定模板名需先 IMPORT "..." AS ${q.alias}）`, span, relatedOuter);
    }
    const targetMod = byRel.get(targetRel);
    const tpls = tplByOwner.get(targetRel);
    const t = tpls && tpls.get(q.name);
    if (!t) {
      throw tplErr('E_TEMPLATE_UNDEFINED', `模块 ${targetMod ? targetMod.name : targetRel} 没有模板 ${q.name}`, span, relatedOuter);
    }
    if (!t.exported) {
      throw tplErr('E_TEMPLATE_UNDEFINED', `模板 ${q.name} 未从模块 ${t.ownerMod.name} 导出，不能从模块 ${visMod.name} 使用`, span, relatedOuter);
    }
    return t;
  }

  const ctx = { seq: 0, totalDecls: 0 };

  function errArg(message, nodeOrSpan, frames) {
    const span = nodeOrSpan && nodeOrSpan.span ? nodeOrSpan.span : nodeOrSpan;
    return tplErr('E_TEMPLATE_ARG', message, span || null, framesToRelated(frames));
  }

  // 名称位置（顶层声明名/类型名/表名/谓词名等）：字符串走卫生改名，$p 取实参标识符（不改名）
  function resolveTopName(n, env) {
    if (typeof n === 'string') return env.renames.get(n) || n;
    if (n && n.kind === 'ParamRef') {
      const spec = env.bindings.get(n.name);
      if (!spec) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${n.name}`, n, env.frames);
      if (spec.kind !== 'ident') {
        // 实参形态不符：定位到 APPLY 调用点（调用方在此传了字面量/字段块），related 带完整展开帧
        throw errArg(`模板参数 $${n.name} 在名称位置需要标识符实参，实际是${spec.kind === 'lit' ? '字面量' : specLabel(spec)}`, env.callSpan, env.frames);
      }
      return spec.name;
    }
    throw errArg('非法的名称节点', env.callSpan, env.frames);
  }

  // 局部名（列名/规则头变量/操作形参名等）：参数取标识符，字符串不改名
  function resolvePlainName(n, env) {
    if (typeof n === 'string') return n;
    return resolveTopName(n, env);
  }

  function cloneLit(lit, env) {
    if (lit.kind === 'EnumLit') {
      // 0.4 S-10：模板体内书写的枚举字面量也不改名（与生成枚举值保留源名一致）
      return node('EnumLit', env.callSpan, { name: is04() ? lit.name : (env.renames.get(lit.name) || lit.name) });
    }
    return node('Lit', env.callSpan, { type: lit.type, value: lit.value });
  }

  // 实参注入的字面量：按原样注入，不做卫生改名（§4.2/§5.2：$p 实参注入的名字不改名）。
  // 尤其枚举字面量：调用方写的 @Red 指调用方作用域的枚举值，不得被模板内同名枚举值捕获。
  function cloneArgLit(lit, env) {
    if (lit.kind === 'EnumLit') {
      return node('EnumLit', env.callSpan, { name: lit.name });
    }
    return node('Lit', env.callSpan, { type: lit.type, value: lit.value });
  }

  function cloneExpr(e, env) {
    if (!e) return null;
    switch (e.kind) {
      case 'ParamRef': {
        const spec = env.bindings.get(e.name);
        if (!spec) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${e.name}`, e, env.frames);
        if (spec.kind === 'lit') return cloneArgLit(spec.node, env);
        if (spec.kind === 'block') {
          throw errArg(`模板参数 $${e.name} 在表达式位置需要标识符或字面量实参，实际是字段块`, env.callSpan, env.frames);
        }
        if (e.mode === 'column') return node('Column', env.callSpan, { table: null, name: spec.name });
        return node('Var', env.callSpan, { name: spec.name });
      }
      case 'Var': return node('Var', env.callSpan, { name: e.name });
      case 'Lit': return cloneLit(e, env);
      case 'EnumLit': return cloneLit(e, env);
      case 'Star': return node('Star', env.callSpan, {});
      case 'Column':
        return node('Column', env.callSpan, {
          table: e.table ? (env.renames.get(e.table) || e.table) : null,
          name: e.name,
        });
      case 'Binary':
        return node('Binary', env.callSpan, { op: e.op, lhs: cloneExpr(e.lhs, env), rhs: cloneExpr(e.rhs, env) });
      case 'Unary':
        return node('Unary', env.callSpan, { op: e.op, expr: cloneExpr(e.expr, env) });
      case 'Compare':
        return node('Compare', env.callSpan, { op: e.op, lhs: cloneExpr(e.lhs, env), rhs: cloneExpr(e.rhs, env) });
      case 'Call':
        return node('Call', env.callSpan, { name: e.name, args: e.args.map(a => cloneExpr(a, env)) });
      case 'Exists':
        return node('Exists', env.callSpan, { query: cloneQuery(e.query, env), negated: e.negated });
      case 'In':
        return node('In', env.callSpan, {
          lhs: cloneExpr(e.lhs, env),
          items: e.items ? e.items.map(x => cloneExpr(x, env)) : null,
          query: e.query ? cloneQuery(e.query, env) : null,
          negated: e.negated,
        });
      case 'ScalarSubquery':
        return node('ScalarSubquery', env.callSpan, { query: cloneQuery(e.query, env) });
      default:
        throw errArg(`模板 ${env.tplName} 体内不支持的表达式节点 ${e.kind}`, e, env.frames);
    }
  }

  function cloneTerm(t, env) {
    if (t.kind === 'Var') return node('Var', env.callSpan, { name: t.name });
    if (t.kind === 'ParamRef') {
      const spec = env.bindings.get(t.name);
      if (!spec) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${t.name}`, t, env.frames);
      if (spec.kind === 'lit') return cloneArgLit(spec.node, env);
      if (spec.kind === 'block') {
        throw errArg(`模板参数 $${t.name} 在目标位置需要标识符或字面量实参，实际是字段块`, env.callSpan, env.frames);
      }
      return node('Var', env.callSpan, { name: spec.name });
    }
    return cloneExpr(t, env);
  }

  function cloneTableRef(r, env) {
    if (r.query) {
      return node('TableRef', env.callSpan, { name: null, alias: r.alias, query: cloneQuery(r.query, env) });
    }
    const name = resolveTopName(r.name, env);
    return node('TableRef', env.callSpan, { name, alias: r.alias || name, query: null });
  }

  function cloneQuery(q, env) {
    const select = q.select.map(it => node('SelectItem', env.callSpan, {
      expr: it.expr ? cloneExpr(it.expr, env) : null,
      alias: it.alias,
    }));
    const from = cloneTableRef(q.from, env);
    const joins = q.joins.map(j => node('Join', env.callSpan, {
      table: cloneTableRef(j.table, env),
      on: cloneExpr(j.on, env),
    }));
    const where = q.where ? cloneExpr(q.where, env) : null;
    const groupBy = (q.groupBy || []).map(g => cloneExpr(g, env));
    const having = q.having ? cloneExpr(q.having, env) : null;
    const orderBy = q.orderBy ? q.orderBy.map(o => node('OrderItem', env.callSpan, {
      expr: cloneExpr(o.expr, env), desc: o.desc,
    })) : null;
    let limit = null;
    if (q.limit != null) {
      if (typeof q.limit === 'number') limit = q.limit;
      else if (q.limit.kind === 'ParamRef') {
        const spec = env.bindings.get(q.limit.name);
        if (!spec) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${q.limit.name}`, q.limit, env.frames);
        if (spec.kind !== 'lit' || spec.node.kind !== 'Lit' || spec.node.type !== 'Int' || spec.node.value < 0) {
          throw errArg(`LIMIT 位置需要非负整数实参（$${q.limit.name}）`, env.callSpan, env.frames);
        }
        limit = spec.node.value;
      } else {
        throw errArg('LIMIT 位置需要非负整数实参', env.callSpan, env.frames);
      }
    }
    const unions = (q.unions || []).map(u => cloneQuery(u, env));
    return node('Query', env.callSpan, {
      distinct: q.distinct, select, from, joins, where, groupBy, having, unions, orderBy, limit,
    });
  }

  function cloneGoal(g, env) {
    switch (g.kind) {
      case 'Atom':
        return node('Atom', env.callSpan, {
          pred: resolveTopName(g.pred, env),
          args: g.args.map(a => cloneTerm(a, env)),
          named: Array.isArray(g.named)
            ? g.named.map(p => ({ column: p.column, term: cloneTerm(p.term, env), span: env.callSpan }))
            : null,
          negated: Boolean(g.negated),
        });
      case 'Compare':
        return node('Compare', env.callSpan, { op: g.op, lhs: cloneExpr(g.lhs, env), rhs: cloneExpr(g.rhs, env) });
      case 'Exists':
        return node('Exists', env.callSpan, { query: cloneQuery(g.query, env), negated: Boolean(g.negated) });
      case 'In':
        return node('In', env.callSpan, {
          lhs: cloneExpr(g.lhs, env),
          items: g.items ? g.items.map(x => cloneExpr(x, env)) : null,
          query: g.query ? cloneQuery(g.query, env) : null,
          negated: Boolean(g.negated),
        });
      default:
        throw errArg(`模板 ${env.tplName} 体内不支持的目标 ${g.kind}`, g, env.frames);
    }
  }

  function cloneDecl(d, env) {
    const ef = env.ef;
    const mk = (kind, props) => Object.assign(node(kind, env.callSpan, props), { expandedFrom: ef });
    switch (d.kind) {
      case 'TypeDecl':
        return mk('TypeDecl', { name: resolveTopName(d.name, env) });
      case 'EnumDecl':
        return mk('EnumDecl', {
          name: resolveTopName(d.name, env),
          // 0.4 S-10：枚举值原样保留源名；枚举类型名仍按 TPL-08 卫生改名
          values: is04() ? d.values.slice() : d.values.map(v => resolveTopName(v, env)),
        });
      case 'TableDecl': {
        // R4（0.3）S-08-03：表字段列表条目可为普通列或块形参（ParamRef mode='block'）。
        // 块形参按书写位置结构化拼入块内列克隆与键条目（不拼字符串、不二次解析）；
        // 块内列名/键名/类型名原样注入（调用方作用域），不参与模板卫生改名。
        const columns = [];
        const keys = [];
        let blockSeen = false;
        const mkAt = (kind, span, props) => Object.assign(node(kind, span, props), { expandedFrom: ef });
        for (const c of d.columns) {
          if (c && c.kind === 'ParamRef' && c.mode === 'block') {
            if (blockSeen) {
              throw errArg(`模板 ${env.tplName} 的表字段列表只能出现一处字段块形参（$${c.name}）`, env.callSpan, env.frames);
            }
            blockSeen = true;
            const spec = env.bindings.get(c.name);
            if (!spec) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${c.name}`, c, env.frames);
            if (spec.kind !== 'block') {
              throw errArg(`模板参数 $${c.name} 在表字段位置需要字段块实参，实际是${specLabel(spec)}`, env.callSpan, env.frames);
            }
            for (const it of spec.items) {
              if (it.kind === 'KeyClause') {
                keys.push({ columns: it.columns.slice(), span: it.span, expandedFrom: ef });
              } else {
                columns.push(mkAt('ColumnDecl', it.span, { name: it.name, type: it.type, primary: Boolean(it.primary) }));
                if (it.primary) keys.push({ columns: [it.name], span: it.span, expandedFrom: ef });
              }
            }
            continue;
          }
          columns.push(mk('ColumnDecl', {
            name: resolvePlainName(c.name, env),
            type: resolveTopName(c.type, env),
            primary: Boolean(c.primary),
          }));
        }
        // 模板体字面声明的键：全部按原序保留（与 R3 行为一致）
        for (const k of d.keys) {
          keys.push({ columns: k.columns.map(x => resolvePlainName(x, env)), span: env.callSpan, expandedFrom: ef });
        }
        return mk('TableDecl', {
          storage: d.storage,
          name: resolveTopName(d.name, env),
          columns,
          keys,
        });
      }
      case 'RuleDecl':
        return mk('RuleDecl', {
          name: resolveTopName(d.name, env),
          headArgs: d.headArgs.map(h => resolvePlainName(h, env)),
          body: d.body.map(g => cloneGoal(g, env)),
        });
      case 'ViewDecl':
        return mk('ViewDecl', {
          name: resolveTopName(d.name, env),
          query: cloneQuery(d.query, env),
          definition: null,
        });
      case 'ConstraintDecl':
        return mk('ConstraintDecl', {
          name: resolveTopName(d.name, env),
          body: d.body.map(g => cloneGoal(g, env)),
        });
      case 'OperationDecl':
        return mk('OperationDecl', {
          name: resolveTopName(d.name, env),
          params: d.params.map(p => mk('Param', {
            name: resolvePlainName(p.name, env),
            type: resolveTopName(p.type, env),
          })),
          requires: (d.requires || []).map(g => cloneGoal(g, env)),
          where: (d.where || []).map(b => mk('Binding', {
            name: resolvePlainName(b.name, env),
            expr: cloneExpr(b.expr, env),
          })),
          effects: (d.effects || []).map(e => {
            const props = {
              op: e.op,
              table: resolveTopName(e.table, env),
              keyArgs: e.keyArgs.map(x => cloneExpr(x, env)),
              assigns: (e.assigns || []).map(a => mk('Assign', {
                column: a.column,
                expr: cloneExpr(a.expr, env),
              })),
            };
            if (e.guard) {
              props.guard = { expr: cloneExpr(e.guard.expr, env), negated: e.guard.negated, span: e.guard.span };
            }
            return mk('Effect', props);
          }),
        });
      case 'CommandDecl':
        return mk('CommandDecl', {
          name: resolveTopName(d.name, env),
          params: d.params.map(p => mk('Param', {
            name: resolvePlainName(p.name, env),
            type: resolveTopName(p.type, env),
          })),
          operation: resolveTopName(d.operation, env),
          args: d.args.map(x => cloneExpr(x, env)),
        });
      default:
        throw errArg(`模板 ${env.tplName} 体内不支持的声明 ${d.kind}`, d, env.frames);
    }
  }

  /**
   * 展开一次 APPLY。
   * @param apply     ApplyDecl 节点
   * @param mod       调用方模块（生成物归属，§3.3）
   * @param ctx       { seq, totalDecls }
   * @param frames    外层展开帧（由外到内）
   * @param parentEnv 外层模板展开环境（供嵌套 APPLY 解析 $p 实参）
   * @param fromMod   书写该 APPLY 的模块（可见性判定用，§3.2）；顶层 APPLY 缺省为 mod，
   *                  模板体内的嵌套 APPLY 为外层模板的所属模块
   */
  function expandApply(apply, mod, ctx, frames, parentEnv, fromMod) {
    const span = apply.span;
    const relatedOuter = framesToRelated(frames);
    const visMod = fromMod || mod;

    let tpl;
    if (typeof apply.template === 'string') {
      tpl = s11 ? resolveUnqualified(apply.template, visMod, span, relatedOuter) : legacyFind(apply.template, visMod, span, relatedOuter);
    } else if (apply.template && apply.template.kind === 'ParamRef') {
      const spec = parentEnv && parentEnv.bindings.get(apply.template.name);
      if (!spec) throw errArg(`模板 ${parentEnv ? parentEnv.tplName : '?'} 使用了未声明的参数 $${apply.template.name}`, apply.template, frames);
      if (spec.kind !== 'ident') throw errArg('APPLY 的目标模板名必须为标识符实参', apply.template, frames);
      tpl = s11 ? resolveUnqualified(spec.name, visMod, span, relatedOuter) : legacyFind(spec.name, visMod, span, relatedOuter);
    } else if (apply.template && apply.template.kind === 'QualifiedName') {
      // 0.4 S-11：限定模板名 别名.模板名（别名按书写该 APPLY 的模块解析）
      tpl = resolveQualified(apply.template, visMod, span, relatedOuter);
    } else {
      throw tplErr('E_TEMPLATE_UNDEFINED', 'APPLY 目标模板名非法', span, relatedOuter);
    }
    const tname = tpl.name;
    const tplKey = `${tpl.ownerRel}::${tpl.name}`;

    // 0.4 S-11：展开循环按「所属模块 + 模板名」判同（跨模块同名模板不误判为循环）
    const chainKeys = frames.map(f => f.tplKey || f.template);
    if (chainKeys.includes(tplKey)) {
      const chainNames = frames.map(f => f.template);
      throw tplErr('E_TEMPLATE_CYCLE', `模板展开循环: ${chainNames.concat(tname).join(' -> ')}`, span, relatedOuter);
    }
    if (frames.length + 1 > MAX_TEMPLATE_DEPTH) {
      throw tplErr('E_TEMPLATE_DEPTH', `模板展开深度超过上限 ${MAX_TEMPLATE_DEPTH}（在 ${tname}）`, span, relatedOuter);
    }
    if (apply.args.length !== tpl.params.length) {
      throw tplErr('E_TEMPLATE_ARITY', `模板 ${tname} 需要 ${tpl.params.length} 个实参，实际 ${apply.args.length}`, span, relatedOuter);
    }

    const bindings = new Map();
    for (let i = 0; i < apply.args.length; i++) {
      const a = apply.args[i];
      let spec;
      if (a.kind === 'IdentArg') spec = { kind: 'ident', name: a.name };
      else if (a.kind === 'ParamRef') {
        const s = parentEnv && parentEnv.bindings.get(a.name);
        if (!s) throw errArg(`未声明的模板参数 $${a.name}`, a, frames);
        spec = s;
      } else if (a.kind === 'FieldBlock') {
        // R4（0.3）S-08-01/05：块实参绑定（未使用也检查条目上限）
        if (a.items.length > MAX_FIELD_BLOCK_ITEMS) {
          throw tplErr('E_TEMPLATE_LIMIT', `字段块实参条目数 ${a.items.length} 超过上限 ${MAX_FIELD_BLOCK_ITEMS}`, a.span, relatedOuter);
        }
        spec = { kind: 'block', items: a.items };
      } else spec = { kind: 'lit', node: a };
      bindings.set(tpl.params[i], spec);
    }

    ctx.seq++;
    const n = ctx.seq;
    const renames = new Map();
    for (const orig of collectTemplateDeclaredNames(tpl.body)) {
      if (!renames.has(orig)) renames.set(orig, `${orig}__${tpl.name}_${n}`);
    }

    const frame = { template: tpl.name, tplKey, file: span.file, line: span.line, col: span.col };
    const envFrames = frames.concat([frame]);
    const ef = {
      template: tpl.name,
      frames: envFrames,
      templateDecl: { kind: 'template-decl', template: tpl.name, file: tpl.span.file, line: tpl.span.line, col: tpl.span.col },
    };
    const env = {
      tplName: tpl.name,
      ownerMod: tpl.ownerMod, // 0.4 S-11/S-13：书写该模板的模块（嵌套 APPLY 的别名解析与可见性判定用）
      bindings,
      renames,
      callSpan: span,
      frames: envFrames,
      related: framesToRelated(envFrames).concat([ef.templateDecl]),
      ef,
    };

    const out = [];
    expandTemplateItems(tpl.body, env, mod, ctx, out, 0);
    return out;
  }

  // ---------- 0.4 S-13（RM-61）：编译期条件/迭代（模板体内 IF / FOR） ----------
  // 静态条件只看字面量实参：Lit（Int/Float/String/Bool/枚举）与 ParamRef（实参须为字面量）；
  // 仅允许字面量算术/比较/逻辑/NOT；不读变量、列、函数、查询、运行时（NB-01/NB-02）。
  function staticVal(e, env) {
    if (!e || typeof e !== 'object') throw errArg(`模板 ${env.tplName} 的编译期 IF 条件缺失`, env.callSpan, env.frames);
    switch (e.kind) {
      case 'Lit':
        return e.value;
      case 'EnumLit':
        return { enumValue: e.name };
      case 'ParamRef': {
        const spec = env.bindings.get(e.name);
        if (!spec) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${e.name}`, e, env.frames);
        if (spec.kind === 'lit' && spec.node && spec.node.kind === 'Lit') return spec.node.value;
        if (spec.kind === 'lit' && spec.node && spec.node.kind === 'EnumLit') return { enumValue: spec.node.name };
        throw errArg(`编译期 IF 条件只看字面量实参（$${e.name} 不是字面量实参）`, env.callSpan, env.frames);
      }
      case 'Unary': {
        const v = staticVal(e.expr, env);
        if (e.op === 'NOT') {
          if (typeof v !== 'boolean') throw errArg(`编译期 IF 条件 NOT 需要布尔值`, e, env.frames);
          return !v;
        }
        if (e.op === '-') {
          if (typeof v !== 'number') throw errArg(`编译期 IF 条件负号需要数值`, e, env.frames);
          return -v;
        }
        throw errArg(`编译期 IF 条件不支持一元运算 ${e.op}`, e, env.frames);
      }
      case 'Binary': {
        if (e.op === 'AND' || e.op === 'OR') {
          const l = staticVal(e.lhs, env);
          if (typeof l !== 'boolean') throw errArg(`编译期 IF 条件 ${e.op} 需要布尔值`, e, env.frames);
          if (e.op === 'AND') return l ? toBool(staticVal(e.rhs, env), e, env) : false;
          return l ? true : toBool(staticVal(e.rhs, env), e, env);
        }
        const l = staticVal(e.lhs, env);
        const r = staticVal(e.rhs, env);
        const lEnum = l && typeof l === 'object' && l.enumValue !== undefined;
        const rEnum = r && typeof r === 'object' && r.enumValue !== undefined;
        if (lEnum || rEnum) {
          if (e.op !== '=' && e.op !== '<>') throw errArg(`编译期 IF 条件枚举值只支持 = / <> 比较`, e, env.frames);
          const same = lEnum && rEnum && l.enumValue === r.enumValue;
          return e.op === '=' ? same : !same;
        }
        if (e.op === '=' || e.op === '<>' || e.op === '<' || e.op === '<=' || e.op === '>' || e.op === '>=') {
          if (e.op === '=') return l === r;
          if (e.op === '<>') return l !== r;
          if (typeof l !== 'number' || typeof r !== 'number') {
            throw errArg(`编译期 IF 条件大小比较需要数值（${e.op}）`, e, env.frames);
          }
          if (e.op === '<') return l < r;
          if (e.op === '<=') return l <= r;
          if (e.op === '>') return l > r;
          return l >= r;
        }
        if (typeof l !== 'number' || typeof r !== 'number') {
          throw errArg(`编译期 IF 条件算术运算 ${e.op} 需要数值`, e, env.frames);
        }
        let v;
        switch (e.op) {
          case '+': v = l + r; break;
          case '-': v = l - r; break;
          case '*': v = l * r; break;
          case '/':
            if (r === 0) throw errArg('编译期 IF 条件求值失败: 除以零', e, env.frames);
            v = l / r; break;
          case '%':
            if (r === 0) throw errArg('编译期 IF 条件求值失败: 除数为零', e, env.frames);
            v = l % r; break;
          default:
            throw errArg(`编译期 IF 条件不支持运算 ${e.op}`, e, env.frames);
        }
        if (!Number.isFinite(v)) throw errArg('编译期 IF 条件求值结果非有限数', e, env.frames);
        return v;
      }
      default:
        throw errArg(`编译期 IF 条件只能由字面量实参与字面量构成（不支持 ${e.kind}）`, e, env.frames);
    }
  }

  function toBool(v, e, env) {
    if (typeof v !== 'boolean') throw errArg(`编译期 IF 条件逻辑运算需要布尔值`, e, env.frames);
    return v;
  }

  function staticCond(e, env) {
    const v = staticVal(e, env);
    if (typeof v !== 'boolean') throw errArg(`模板 ${env.tplName} 的编译期 IF 条件结果不是布尔值`, e, env.frames);
    return v;
  }

  /**
   * 0.4 S-13：展开模板体语句列表。
   * - 0.1–0.3 无 IfStmt/ForStmt 节点：等价于逐条 cloneDecl（行为与旧版一致）；
   * - IF：按静态条件选择 then/else 分支（AST 结构化拼接，不执行任何运行时求值）；
   * - FOR：每项绑定循环变量（标识符或字面量），循环体内字面名按本次迭代序号单独卫生改名。
   */
  function expandTemplateItems(items, env, mod, ctx, out, depth) {
    for (const item of items) {
      if (item.kind === 'ApplyDecl') {
        // 可见性按书写该嵌套 APPLY 的模板所属模块（env.ownerMod）判定；生成物归属仍为最外层调用方 mod
        const sub = expandApply(item, mod, ctx, env.frames, env, env.ownerMod);
        for (const s of sub) out.push(s);
        continue;
      }
      if (item.kind === 'IfStmt') {
        if (depth + 1 > MAX_TEMPLATE_DEPTH) {
          throw tplErr('E_TEMPLATE_DEPTH', `编译期 IF/FOR 嵌套深度超过上限 ${MAX_TEMPLATE_DEPTH}`, item.span || env.callSpan, env.related);
        }
        const branch = staticCond(item.cond, env) ? item.thenBody : item.elseBody;
        if (branch && branch.length) expandTemplateItems(branch, env, mod, ctx, out, depth + 1);
        continue;
      }
      if (item.kind === 'ForStmt') {
        if (depth + 1 > MAX_TEMPLATE_DEPTH) {
          throw tplErr('E_TEMPLATE_DEPTH', `编译期 IF/FOR 嵌套深度超过上限 ${MAX_TEMPLATE_DEPTH}`, item.span || env.callSpan, env.related);
        }
        if (item.items.length > MAX_FOR_ITEMS) {
          throw tplErr('E_TEMPLATE_LIMIT', `FOR 列表项数 ${item.items.length} 超过上限 ${MAX_FOR_ITEMS}`, item.span || env.callSpan, env.related);
        }
        for (const it of item.items) {
          let spec;
          if (it.kind === 'IdentArg') spec = { kind: 'ident', name: it.name };
          else if (it.kind === 'Lit' || it.kind === 'EnumLit') spec = { kind: 'lit', node: it };
          else if (it.kind === 'ParamRef') {
            const s = env.bindings.get(it.name);
            if (!s) throw errArg(`模板 ${env.tplName} 使用了未声明的参数 $${it.name}`, it, env.frames);
            if (s.kind === 'block') throw errArg(`FOR 列表项不能是字段块（$${it.name}）`, env.callSpan, env.frames);
            spec = s;
          } else throw errArg('FOR 列表项非法', it, env.frames);
          const iterBindings = new Map(env.bindings);
          iterBindings.set(item.varName, spec);
          ctx.seq++;
          const iterRenames = new Map(env.renames);
          for (const orig of collectLoopBodyNames(item.body)) {
            iterRenames.set(orig, `${orig}__${env.tplName}_${ctx.seq}`);
          }
          const iterEnv = Object.assign({}, env, { bindings: iterBindings, renames: iterRenames });
          expandTemplateItems(item.body, iterEnv, mod, ctx, out, depth + 1);
        }
        continue;
      }
      const cloned = cloneDecl(item, env);
      cloned.module = mod.name;
      stampProvenance(cloned, env.ef);
      ctx.totalDecls++;
      if (ctx.totalDecls > MAX_GENERATED_DECLS) {
        throw tplErr('E_TEMPLATE_LIMIT', `展开生成的顶层声明总数超过上限 ${MAX_GENERATED_DECLS}`, env.callSpan, env.related);
      }
      out.push(cloned);
    }
  }

  const allDecls = [];
  const macros = []; // 0.4 S-12：模块内局部宏声明（不进顶层声明表/全局命名空间；由 src/sema/macro.js 展开）
  const moduleInfo = [];
  for (const mod of modules) {
    mod.expandedDecls = [];
    for (const d of mod.ast.decls) {
      if (d.kind === 'MacroDecl') {
        macros.push({ name: d.name, params: d.params, body: d.body, module: mod.name, file: mod.file, span: d.span });
        continue;
      }
      ctx.totalDecls++;
      if (ctx.totalDecls > MAX_GENERATED_DECLS) {
        throw tplErr('E_TEMPLATE_LIMIT', `顶层声明总数超过上限 ${MAX_GENERATED_DECLS}`, d.span);
      }
      d.module = mod.name;
      mod.expandedDecls.push(d);
      allDecls.push(d);
    }
    for (const ap of mod.ast.applies) {
      const gen = expandApply(ap, mod, ctx, [], null);
      for (const g of gen) {
        mod.expandedDecls.push(g);
        allDecls.push(g);
      }
    }
    moduleInfo.push({
      rel: mod.rel,
      name: mod.name,
      file: mod.file,
      templateCount: mod.templates.length,
      exports: [...mod.exportSet],
      declCount: mod.expandedDecls.length,
      entry: Boolean(mod.isEntry),
    });
  }

  return { decls: allDecls, modules: moduleInfo, templateCount, macros };
}

module.exports = { expandModules, MAX_TEMPLATE_DEPTH, MAX_TEMPLATE_BODY, MAX_GENERATED_DECLS, MAX_FIELD_BLOCK_ITEMS, MAX_FOR_ITEMS };
