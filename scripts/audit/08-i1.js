#!/usr/bin/env node
'use strict';

/**
 * 08 EXP-09 / I1 静态分解（只读根仓库；写 --out）
 * 用法: node scripts/audit/08-i1.js [--out file.json]
 * 产出: analyzer.js / template.js 顶层函数区间与行数占比；模板调用面；tests 模板依赖；示例/样本模板使用计数。
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
function flag(name, def) {
  const i = args.indexOf('--' + name);
  if (i < 0) return def;
  const v = args[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

function read(rel) { return fs.readFileSync(path.join(REPO, rel), 'utf8'); }
function linesOf(rel) { return read(rel).split(/\r?\n/); }

function topLevelFunctions(rel) {
  const lines = linesOf(rel);
  const starts = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^function\s+([A-Za-z0-9_$]+)\s*\(/.exec(lines[i]);
    if (m) starts.push({ name: m[1], start: i + 1 });
  }
  const fns = [];
  for (let i = 0; i < starts.length; i++) {
    const next = i + 1 < starts.length ? starts[i + 1].start : lines.length + 1;
    const end = next - 1;
    fns.push({ name: starts[i].name, from: starts[i].start, to: end, lines: end - starts[i].start + 1 });
  }
  return { total: lines.length, fns };
}

function countMatches(text, re) {
  const m = text.match(re);
  return m ? m.length : 0;
}

function listFiles(dir, ext, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) { if (ent.name !== 'node_modules' && ent.name !== '.git') listFiles(p, ext, acc); }
    else if (ext.some(e => ent.name.endsWith(e))) acc.push(p);
  }
  return acc;
}

const analyzer = topLevelFunctions('src/sema/analyzer.js');
const template = topLevelFunctions('src/sema/template.js');
const sum = f => f.fns.reduce((a, b) => a + b.lines, 0);

// 模板调用面
const loader = read('src/core/loader.js');
const semaFiles = listFiles(path.join(REPO, 'src'), ['.js']);
const templateCallSites = [];
for (const f of semaFiles) {
  const t = fs.readFileSync(f, 'utf8');
  const rel = path.relative(REPO, f).replace(/\\/g, '/');
  if (/expandModules/.test(t)) templateCallSites.push({ file: rel, hits: countMatches(t, /expandModules/g) });
}
const analyzerTemplateHits = countMatches(read('src/sema/analyzer.js'), /expandedFrom|E_TEMPLATE|template/gi);
const loaderTemplateHits = countMatches(loader, /expandModules|template/gi);

// tests 依赖
const testsFiles = listFiles(path.join(REPO, 'tests'), ['.js']);
const testsTpl = [];
for (const f of testsFiles) {
  const t = fs.readFileSync(f, 'utf8');
  const n = countMatches(t, /\b(TEMPLATE|APPLY)\b/g);
  if (n > 0) testsTpl.push({ file: path.relative(REPO, f).replace(/\\/g, '/'), hits: n });
}

// 示例 / 样本 / 五游戏探针的模板使用
const exampleFiles = listFiles(path.join(REPO, 'examples'), ['.chalk', '.chalkc', '.md']);
let exTpl = 0, exApply = 0;
for (const f of exampleFiles) {
  const t = fs.readFileSync(f, 'utf8');
  exTpl += countMatches(t, /\bTEMPLATE\b/g);
  exApply += countMatches(t, /\bAPPLY\b/g);
}
const exp05Files = listFiles(path.join(REPO, 'docs/0.2/data/exp05'), ['.chalk', '.chalkc']);
let e5Tpl = 0, e5Apply = 0, e5Import = 0;
for (const f of exp05Files) {
  const t = fs.readFileSync(f, 'utf8');
  e5Tpl += countMatches(t, /\bTEMPLATE\b/g);
  e5Apply += countMatches(t, /\bAPPLY\b/g);
  e5Import += countMatches(t, /\bIMPORT\b/g);
}

const out = {
  generatedAt: new Date().toISOString(),
  analyzer: { file: 'src/sema/analyzer.js', totalLines: analyzer.total, functionCount: analyzer.fns.length, functionsLines: sum(analyzer), functions: analyzer.fns },
  template: { file: 'src/sema/template.js', totalLines: template.total, functionCount: template.fns.length, functionsLines: sum(template), functions: template.fns },
  templateCallSites,
  analyzerTemplateHits,
  loaderTemplateHits,
  testsTemplateDeps: testsTpl,
  examplesTemplateUsage: { files: exampleFiles.length, TEMPLATE: exTpl, APPLY: exApply },
  exp05ProbesUsage: { files: exp05Files.length, TEMPLATE: e5Tpl, APPLY: e5Apply, IMPORT: e5Import },
};
const outPath = flag('out', null);
if (typeof outPath === 'string') {
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(path.resolve(outPath), JSON.stringify(out, null, 2) + '\n');
}
console.log(JSON.stringify({
  analyzer: { total: analyzer.total, fns: analyzer.fns.length, lines: sum(analyzer) },
  template: { total: template.total, fns: template.fns.length, lines: sum(template) },
  templateCallSites, testsTemplateDeps: testsTpl, examplesTemplateUsage: out.examplesTemplateUsage, exp05ProbesUsage: out.exp05ProbesUsage,
}, null, 1));
console.log('analyzer top functions:');
for (const f of analyzer.fns) console.log(`  ${f.name}: ${f.from}-${f.to} (${f.lines})`);
console.log('template functions:');
for (const f of template.fns) console.log(`  ${f.name}: ${f.from}-${f.to} (${f.lines})`);
