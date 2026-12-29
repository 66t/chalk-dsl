#!/usr/bin/env node
'use strict';

/**
 * 08 实验样本 runner（只读根仓库；只写 --out / exp-dir/tmp）
 * 用法:
 *   node scripts/audit/08-exp.js --root <dir> --case s1 [--case s2-if ...] [--out file.json]
 *   node scripts/audit/08-exp.js --root <dir> --all
 *   node scripts/audit/08-exp.js --list
 * 说明: 对 <root>/src/cli.js 发子进程；按 manifest.json 的 expect 做路径断言；输出 JSON 摘要。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
function flag(name, def) {
  const i = args.indexOf('--' + name);
  if (i < 0) return def;
  const v = args[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
function flags(name) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--' + name && args[i + 1] && !args[i + 1].startsWith('--')) out.push(args[i + 1]);
  }
  return out;
}

const root = path.resolve(flag('root', REPO));
const expDir = path.resolve(flag('exp-dir', path.join(REPO, 'docs/0.2/data/exp08')));
const manifestPath = path.join(expDir, 'specimens', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (args.includes('--list')) {
  for (const name of Object.keys(manifest.cases)) console.log(name, '-', manifest.cases[name].title || '');
  process.exit(0);
}

const wanted = flags('case');
const all = args.includes('--all');
const caseNames = all ? Object.keys(manifest.cases) : (wanted.length ? wanted : Object.keys(manifest.cases));
const tmpDir = path.join(expDir, 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });

function resolveToken(v) {
  if (typeof v !== 'string') return v;
  if (v.startsWith('$TMP/')) return path.join(tmpDir, v.slice(5));
  return path.isAbsolute(v) ? v : path.join(expDir, v);
}
function resolveExp(p) {
  return path.isAbsolute(p) ? p : path.join(expDir, p);
}
function getPath(obj, p) {
  const parts = String(p).split('.');
  let cur = obj;
  for (const k of parts) {
    if (cur == null) return undefined;
    cur = /^\d+$/.test(k) && Array.isArray(cur) ? cur[Number(k)] : cur[k];
  }
  return cur;
}
function matchExpect(actual, expected) {
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    if (Object.prototype.hasOwnProperty.call(expected, '$len')) {
      return Array.isArray(actual) ? actual.length === expected.$len : false;
    }
    if (Object.prototype.hasOwnProperty.call(expected, '$equals')) {
      return JSON.stringify(actual) === JSON.stringify(expected.$equals);
    }
    if (Object.prototype.hasOwnProperty.call(expected, '$exists')) {
      return expected.$exists ? actual !== undefined : actual === undefined;
    }
  }
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function runCli(step, c) {
  const cli = path.join(root, 'src/cli.js');
  const sys = resolveExp(step.system || c.system);
  const content = resolveExp(step.content || c.content);
  const a = [cli, step.type, '--system', sys, '--content', content, '--json'];
  if (step.command) a.push('--command', step.command);
  if (step.args !== undefined) a.push('--args', JSON.stringify(step.args));
  if (step.query) a.push('--query', step.query);
  if (step.name) a.push('--name', step.name);
  if (step.relation) a.push('--relation', step.relation);
  if (step.tuple !== undefined) a.push('--tuple', JSON.stringify(step.tuple));
  if (step.save) a.push('--save', resolveToken(step.save));
  if (step.saveIn) a.push('--save-in', resolveToken(step.saveIn));
  if (step.saveOut) a.push('--save-out', resolveToken(step.saveOut));
  if (step.out) a.push('--out', resolveToken(step.out));
  if (step.requestId) a.push('--request-id', step.requestId);
  if (step.limit !== undefined) a.push('--limit', String(step.limit));
  const r = spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let json = null;
  try { json = JSON.parse((r.stdout || '').trim()); } catch (_) { /* keep null */ }
  return { r, json };
}

const report = { root, expDir, startedAt: new Date().toISOString(), cases: {}, summary: { steps: 0, matched: 0, mismatched: 0, errored: 0 } };
for (const caseName of caseNames) {
  const c = manifest.cases[caseName];
  if (!c) { console.error('未知 case:', caseName); process.exit(1); }
  const cr = { title: c.title || '', steps: [] };
  for (let i = 0; i < c.steps.length; i++) {
    const step = c.steps[i];
    report.summary.steps++;
    const { r, json } = runCli(step, c);
    const rec = { i, type: step.type, command: step.command || null, exit: r.status };
    if (!json) {
      rec.errored = true;
      rec.stderr = (r.stderr || '').slice(0, 800);
      report.summary.errored++;
      rec.mismatches = ['no-json-output'];
    } else {
      rec.ok = json.ok;
      rec.code = json.code || null;
      rec.message = json.message || null;
      const status = getPath(json, 'data.result.status') || getPath(json, 'data.status') || null;
      rec.status = status;
      const mismatches = [];
      for (const [p, exp] of Object.entries(step.expect || {})) {
        const actual = getPath(json, p);
        if (!matchExpect(actual, exp)) mismatches.push({ path: p, expect: exp, actual });
      }
      if (mismatches.length === 0) { rec.matched = true; report.summary.matched++; }
      else { rec.matched = false; rec.mismatches = mismatches; report.summary.mismatched++; }
      rec.summary = {
        ok: json.ok, code: json.code || null, status,
        diff: summarizeDiff(json),
        rngDraws: getPath(json, 'data.result.rngDraws') || getPath(json, 'data.rngDraws') || undefined,
        rows: getPath(json, 'data.rows') || undefined,
      };
    }
    cr.steps.push(rec);
  }
  cr.passed = cr.steps.every(s => s.matched);
  report.cases[caseName] = cr;
  console.log(`${cr.passed ? 'PASS' : 'FAIL'}  ${caseName}  (${cr.steps.filter(s => s.matched).length}/${cr.steps.length} steps matched)`);
  if (!cr.passed) {
    for (const s of cr.steps) {
      if (!s.matched) console.log(`      step ${s.i} ${s.type}${s.command ? ' ' + s.command : ''} exit=${s.exit} code=${s.code} mismatches=${JSON.stringify(s.mismatches || '')}${s.stderr ? ' stderr=' + s.stderr.slice(0, 200) : ''}`);
    }
  }
}

function summarizeDiff(json) {
  const diff = getPath(json, 'data.result.diff') || getPath(json, 'data.diff');
  if (!Array.isArray(diff)) return undefined;
  return diff.map(d => ({ table: d.table, added: (d.added || []).length, removed: (d.removed || []).length, changed: (d.changed || []).length }));
}

report.summary.cases = caseNames.length;
report.summary.casesPassed = caseNames.filter(n => report.cases[n].passed).length;
report.finishedAt = new Date().toISOString();
const out = flag('out', null);
if (out) fs.writeFileSync(path.resolve(String(out)), JSON.stringify(report, null, 2));
console.log(`SUMMARY cases=${report.summary.cases} passed=${report.summary.casesPassed} steps=${report.summary.steps} matched=${report.summary.matched} mismatched=${report.summary.mismatched} errored=${report.summary.errored} root=${root}`);
process.exit(report.summary.casesPassed === report.summary.cases ? 0 : 1);
