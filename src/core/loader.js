'use strict';

const { parseContent } = require('./parser');
const { Ast } = require('./ast');
const { analyzeSystem } = require('../sema/analyzer');
const { loadModules } = require('../sema/modules');
const { expandModules } = require('../sema/template');
const { expandMacros } = require('../sema/macro');

/** 装载模型：只产生内存对象，不写任何产物文件。R3：支持多模块 IMPORT/EXPORT 与装载期模板展开。 */
function loadModel(options) {
  const sysFile = options.systemFile || '<system>';
  const graph = loadModules({
    entryFile: sysFile,
    entrySource: options.systemSource,
    resolver: options.resolver,
  });
  const expansion = expandModules(graph);
  // 0.4 S-12（RM-61）：目标宏展开（模板展开之后；按声明归属模块解析宏表；0.1–0.3 无宏声明）
  expandMacros(expansion.decls, expansion.macros);
  const sysAst = Ast.System(expansion.decls, sysFile, {});
  let contentAst = null;
  if (options.contentSource != null) {
    contentAst = parseContent(options.contentSource, options.contentFile || '<content>');
  }
  const model = analyzeSystem(sysAst, contentAst, { systemVersion: options.systemVersion || '1.0' });
  model.modules = expansion.modules;
  model.templateCount = expansion.templateCount;
  return model;
}

function modelSummary(model) {
  const tables = Object.values(model.tables);
  const enums = Object.values(model.types).filter(t => t.kind === 'enum');
  return {
    systemVersion: model.systemVersion,
    languageVersion: model.languageVersion,
    types: Object.values(model.types).filter(t => t.kind === 'entity').length,
    enums: enums.length,
    tables: { static: tables.filter(t => t.storage === 'static').length, save: tables.filter(t => t.storage === 'save').length },
    rules: model.rules.length,
    ruleRelations: Object.keys(model.ruleGroups).length,
    views: Object.keys(model.views || {}).length,
    constraints: model.constraints.length,
    operations: Object.keys(model.operations).length,
    commands: Object.keys(model.commands).length,
    strata: model.strata.length,
    contentPack: model.contentPack ? { name: model.contentPack.name, version: model.contentPack.version } : null,
  };
}

module.exports = { loadModel, modelSummary };
