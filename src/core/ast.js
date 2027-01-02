'use strict';

/** 结构化 AST 构造器；所有节点保留 span（file/line/col）。R3 增量：模块头/导入导出/模板/参数引用。 */
function spanOf(tok) {
  return { file: tok.file, line: tok.line, col: tok.col };
}

function node(kind, span, props) {
  return Object.assign({ kind, span }, props);
}

const Ast = {
  System: (decls, file, extras = {}) => node('System', { file, line: 1, col: 1 }, Object.assign(
    { decls, moduleName: null, imports: [], exports: [], templates: [], applies: [] }, extras)),
  ContentPack: (name, version, tables, file) => node('ContentPack', { file, line: 1, col: 1 }, { name, version, tables }),
  TypeDecl: (name, span) => node('TypeDecl', span, { name }),
  EnumDecl: (name, values, span) => node('EnumDecl', span, { name, values }),
  // R5-2（0.4）：visibleWhen 仅在表声明含 VISIBLE WHEN 子句时挂载（0.1–0.3 AST 形状不变）。
  TableDecl: (storage, name, columns, keys, span, visibleWhen = null) => node('TableDecl', span, Object.assign(
    { storage, name, columns, keys }, visibleWhen ? { visibleWhen } : {})),
  ColumnDecl: (name, type, span, primary = false) => node('ColumnDecl', span, { name, type, primary }),
  RuleDecl: (name, headArgs, body, span) => node('RuleDecl', span, { name, headArgs, body }),
  ConstraintDecl: (name, body, span) => node('ConstraintDecl', span, { name, body }),
  OperationDecl: (name, params, requires, where, effects, span) => node('OperationDecl', span, { name, params, requires, where, effects }),
  CommandDecl: (name, params, operation, args, span) => node('CommandDecl', span, { name, params, operation, args }),
  ViewDecl: (name, query, definition, span) => node('ViewDecl', span, { name, query, definition }),
  Param: (name, type, span) => node('Param', span, { name, type }),
  Atom: (pred, args, span, negated = false) => node('Atom', span, { pred, args, negated }),
  Var: (name, span) => node('Var', span, { name }),
  Lit: (type, value, span) => node('Lit', span, { type, value }),
  EnumLit: (name, span) => node('EnumLit', span, { name }),
  Compare: (op, lhs, rhs, span) => node('Compare', span, { op, lhs, rhs }),
  Binary: (op, lhs, rhs, span) => node('Binary', span, { op, lhs, rhs }),
  Unary: (op, expr, span) => node('Unary', span, { op, expr }),
  Call: (name, args, span) => node('Call', span, { name, args }),
  // R5-2（0.4）：保留字 VIEWER（可见性谓词内的请求者标量，仅 VISIBLE WHEN 内合法）。
  Actor: (span) => node('Actor', span, {}),
  Star: (span) => node('Star', span, {}),
  Column: (table, name, span) => node('Column', span, { table, name }),
  ScalarSubquery: (query, span) => node('ScalarSubquery', span, { query }),
  Exists: (query, negated, span) => node('Exists', span, { query, negated }),
  In: (lhs, items, query, negated, span) => node('In', span, { lhs, items, query, negated }),
  Binding: (name, expr, span) => node('Binding', span, { name, expr }),
  // 0.5：guard = { expr, negated } 可选；IF/ELSE 在解析期脱糖为平铺 Effect 上的条件守卫，
  // 保持 op.effects 平铺形状不变（不动批量写、claimWrite 与影响分析遍历）。
  Effect: (op, table, keyArgs, assigns, span, guard = null) => node('Effect', span, Object.assign(
    { op, table, keyArgs, assigns }, guard ? { guard } : {})),
  Assign: (column, expr, span) => node('Assign', span, { column, expr }),
  Query: (props) => node('Query', props.span, {
    distinct: props.distinct, select: props.select, from: props.from, joins: props.joins,
    where: props.where, groupBy: props.groupBy || [], having: props.having || null,
    unions: props.unions || [], orderBy: props.orderBy || null, limit: props.limit == null ? null : props.limit,
  }),
  SelectItem: (expr, alias, span) => node('SelectItem', span, { expr, alias }),
  TableRef: (name, alias, span, query = null) => node('TableRef', span, { name, alias, query }),
  Join: (table, on, span) => node('Join', span, { table, on }),
  OrderItem: (expr, desc, span) => node('OrderItem', span, { expr, desc }),
  // ---- R3：模块与模板 ----
  ParamRef: (name, span, mode = 'var') => node('ParamRef', span, { name, mode }),
  IdentArg: (name, span) => node('IdentArg', span, { name }),
  ApplyDecl: (template, args, span) => node('ApplyDecl', span, { template, args }),
  TemplateDecl: (name, params, body, span) => node('TemplateDecl', span, { name, params, body }),
  ImportDecl: (path, alias, span) => node('ImportDecl', span, { path, alias }),
  ExportDecl: (names, span) => node('ExportDecl', span, { names }),
  // ---- R4（0.3）：结构化字段块实参（S-08）；items = ColumnDecl 与 KeyClause 条目 ----
  FieldBlock: (items, span) => node('FieldBlock', span, { items }),
  // ---- 0.4 S-11（RM-61）：限定模板名 别名.模板名（仅 0.4 可解析，见 src/sema/template.js） ----
  QualifiedName: (alias, name, span) => node('QualifiedName', span, { alias, name }),
  // ---- 0.4 S-12（RM-61）：目标宏声明（模块内局部；装载期 AST 结构化替换，不进全局声明表） ----
  MacroDecl: (name, params, body, span) => node('MacroDecl', span, { name, params, body }),
};

module.exports = { Ast, spanOf, node };
