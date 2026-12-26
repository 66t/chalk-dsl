/* CHALK v1.0 AST node constructors (structural syntax tree, not a config dictionary). */
'use strict';

const node = (kind, props) => Object.assign({ kind }, props);

const Ast = {
  System: (name, decls, file) => node('System', { name, decls, file }),
  ContentPack: (name, version, facts, file) => node('ContentPack', { name, version, facts, file }),
  TypeDecl: (name, line, col) => node('TypeDecl', { name, line, col }),
  EnumDecl: (name, values, line, col) => node('EnumDecl', { name, values, line, col }),
  PropertyDecl: (type, field, typeExpr, attrs, line, col) => node('PropertyDecl', { type, field, typeExpr, attrs, line, col }),
  RelationDecl: (name, params, line, col) => node('RelationDecl', { name, params, line, col }),
  FunctionalDecl: (name, params, line, col) => node('FunctionalDecl', { name, params, line, col }),
  RuleDecl: (kind, name, head, body, line, col) => node('RuleDecl', { declKind: kind, name, head, body, line, col }),
  ConstraintDecl: (name, body, line, col) => node('ConstraintDecl', { name, body, line, col }),
  ActionDecl: (name, params, requires, where, effects, line, col) => node('ActionDecl', { name, params, requires, where, effects, line, col }),
  PhaseDecl: (name, allowed, advances, line, col) => node('PhaseDecl', { name, allowed, advances, line, col }),
  CommandDecl: (verb, params, action, args, line, col) => node('CommandDecl', { verb, params, action, args, line, col }),
  Atom: (pred, args, line, col) => node('Atom', { pred, args, line, col }),
  Var: (name, line, col) => node('Var', { name, line, col }),
  EnumLit: (value, line, col) => node('EnumLit', { value, line, col }),
  Const: (name, line, col) => node('Const', { name, line, col }),
  Lit: (type, value, line, col) => node('Lit', { type, value, line, col }),
  Neg: (atom, line, col) => node('Neg', { atom, line, col }),
  Assign: (varName, expr, line, col) => node('Assign', { var: varName, expr, line, col }),
  Compare: (lhs, op, rhs, line, col) => node('Compare', { lhs, op, rhs, line, col }),
  Agg: (varName, fn, aggVar, body, line, col) => node('Agg', { var: varName, fn, aggVar, body, line, col }),
  Random: (varName, lo, hi, line, col) => node('Random', { var: varName, lo, hi, line, col }),
  Roll: (varName, sides, line, col) => node('Roll', { var: varName, sides, line, col }),
  Num: (value, type, line, col) => node('Num', { value, type, line, col }),
  VarRef: (name, line, col) => node('VarRef', { name, line, col }),
  Call: (fn, args, line, col) => node('Call', { fn, args, line, col }),
  Unary: (op, expr, line, col) => node('Unary', { op, expr, line, col }),
  Binary: (op, lhs, rhs, line, col) => node('Binary', { op, lhs, rhs, line, col }),
  CompareExpr: (lhs, op, rhs, line, col) => node('CompareExpr', { lhs, op, rhs, line, col }),
  Effect: (op, atom, line, col) => node('Effect', { op, atom, line, col }),
};

function walkAst(root, visit) {
  if (!root || typeof root !== 'object') return;
  if (Array.isArray(root)) { for (const x of root) walkAst(x, visit); return; }
  if (root.kind) visit(root);
  for (const [k, v] of Object.entries(root)) {
    if (k === 'kind' || k === 'file' || k === 'line' || k === 'col') continue;
    if (v && typeof v === 'object') walkAst(v, visit);
  }
}

module.exports = { Ast, walkAst };
