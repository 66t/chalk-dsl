/* CHALK v1.0 Compiler — checked AST → stratified logic IR (never passes AST directly to Runtime). */
'use strict';

function compile(ast, analysis) {
  if (!analysis.ok) {
    throw new Error('编译中止：语义分析存在 ' + analysis.diagnostics.filter(d => d.severity === 'error').length + ' 个错误');
  }
  const { symbols, rules, constraints, predicateStratum, ruleToPredicates, predicateToRules, ruleToRules,
    predicateToActions, predicateToConstraints, predicateToPhases } = analysis;
  const types = {};
  for (const [name, info] of symbols.types) types[name] = { kind: info.kind, values: info.values || null };
  const relations = {};
  for (const [name, info] of symbols.relations) relations[name] = { types: info.types, functional: info.functional, attrs: info.attrs || {} };
  const enumValueType = Object.fromEntries(symbols.enumValueType);

  const compiledRules = rules.map((r, i) => ({
    id: 'R' + i,
    name: r.name,
    head: r.head,
    body: r.body,
    stratum: predicateStratum.get(r.head.pred) || 0,
    derived: r.declKind === 'DERIVE',
  }));
  const maxStratum = Math.max(-1, ...compiledRules.map(r => r.stratum));
  const strata = [];
  for (let s = 0; s <= maxStratum; s++) strata.push(compiledRules.filter(r => r.stratum === s).map(r => r.id));

  const actions = {};
  for (const [name, a] of symbols.actions) {
    actions[name] = { name, params: a.params, requires: a.requires, where: a.where, effects: a.effects };
  }
  const phases = {};
  for (const [name, p] of symbols.phases) {
    phases[name] = { name, allowed: p.allowed, advances: p.advances };
  }
  const commands = {};
  for (const [verb, c] of symbols.commands) {
    commands[verb] = { verb, params: c.params, action: c.action, args: c.args };
  }

  return {
    langVersion: '1.0',
    systemName: ast.name,
    types,
    relations,
    enumValueType,
    strata,
    rules: compiledRules,
    constraints: constraints.map((c, i) => ({ id: 'C' + i, name: c.name, body: c.body })),
    actions,
    phases,
    commands,
    depGraph: {
      ruleToPredicates: Object.fromEntries(ruleToPredicates),
      predicateToRules: Object.fromEntries(predicateToRules),
      ruleToRules: Object.fromEntries(ruleToRules),
      predicateStratum: Object.fromEntries(predicateStratum),
      predicateToActions: Object.fromEntries(predicateToActions),
      predicateToConstraints: Object.fromEntries(predicateToConstraints),
      predicateToPhases: Object.fromEntries(predicateToPhases),
    },
  };
}

module.exports = { compile };
