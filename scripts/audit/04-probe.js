#!/usr/bin/env node
'use strict';

/**
 * 04 探针 runner（标准库交付机制：PR-04-01…07；只读根仓库；只写 docs/0.2/data/exp04/out）
 * 用法:
 *   node scripts/audit/04-probe.js            # 跑全部 PR-04 探针，写 out/PR-04-results.*
 *   node scripts/audit/04-probe.js --id P01-lib-module
 *   node scripts/audit/04-probe.js --list
 *
 * 说明: 对 src/cli.js 发子进程（只读探针，不改仓库）；每条探针的 CLI 调用与原始信封
 * 写入 out/<id>.json；汇总写入 out/PR-04-results.{json,txt}。
 * 探针只用 0.1 现有语法；expect 仅为预注册预期（valid/error），不修改结果。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const DATA = path.join(REPO, 'docs/0.2/data/exp04');
const PROBES = path.join(DATA, 'probes');
const OUT = path.join(DATA, 'out');
const argv = process.argv.slice(2);

function flag(name, def) {
  const i = argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const q = (query) => ({ cmd: 'query', query });
const p = (relation, tuple) => ({ cmd: 'prove', relation, tuple });
const run = (command, args) => ({ cmd: 'run', command, args, execute: true, seed: 1 });

const CASES = [
  { id: 'P01-lib-module', title: '第二层候选库模块：IMPORT 后 APPLY 库模板，产物被查询/规则/证明/执行识别', expect: 'valid',
    system: 'P01-lib-module/main.chalk', content: 'P01-lib-module/main.chalkc',
    steps: [
      q('SELECT s.kind AS kind, s.dx AS dx, s.dy AS dy FROM Step AS s'),
      p('CanMove', [1, 6, 5]),
      p('CanMove', [1, 5, 5]),
      run('mv', { id: 1, nx: 6, ny: 5 }),
    ] },
  { id: 'P02-outside-root', title: 'IMPORT 指向装载根之外（工作区外的"全局库"）', expect: 'error',
    root: 'P02-outside-root/workspace', system: 'main.chalk', content: 'main.chalkc' },
  { id: 'P03-name-collision', title: '手写表与库模板展开产物同名（全局命名空间冲突）', expect: 'error',
    system: 'P03-name-collision/main.chalk', content: 'P03-name-collision/main.chalkc' },
  { id: 'P04-alias', title: 'IMPORT ... AS 别名不影响全局名 APPLY（无命名空间限定）', expect: 'valid',
    system: 'P04-alias/main.chalk', content: 'P04-alias/main.chalkc' },
  { id: 'P05-qualified', title: '用别名限定名 APPLY（geo.MoveTemplate）', expect: 'error',
    system: 'P05-qualified/main.chalk', content: 'P05-qualified/main.chalkc' },
  { id: 'P06-content-pack', title: '把内容包（.chalkc）当库导入', expect: 'error',
    system: 'P06-content-pack/main.chalk', content: 'P06-content-pack/main.chalkc' },
  { id: 'P07-no-prelude', title: '不 IMPORT 库模块、直接用库模板名（检验是否有隐式预加载）', expect: 'error',
    system: 'P07-no-prelude/main.chalk', content: 'P07-no-prelude/main.chalkc' },
];

if (argv.includes('--list')) {
  for (const c of CASES) console.log(c.id, '-', c.title);
  process.exit(0);
}
const onlyId = flag('id', null);
const selected = onlyId ? CASES.filter(c => c.id === onlyId) : CASES;
if (!selected.length) {
  console.error('unknown probe id: ' + onlyId);
  process.exit(2);
}

fs.mkdirSync(OUT, { recursive: true });

function runCli(cliArgs, cwd) {
  const r = spawnSync(process.execPath, [path.join(REPO, 'src/cli.js'), ...cliArgs, '--json'], {
    cwd: cwd || REPO, encoding: 'utf8', timeout: 60000,
  });
  let envelope = null;
  try { envelope = JSON.parse(r.stdout); } catch (e) { /* 非 JSON 输出保留原文 */ }
  return {
    argv: cliArgs,
    exit: r.status,
    envelope,
    raw: envelope ? undefined : String(r.stdout || '').slice(0, 4000),
    stderr: String(r.stderr || '').trim().slice(0, 2000),
  };
}

function fileOf(c, kind) {
  return path.join(PROBES, kind === 'system' ? c.system : c.content);
}

function baseArgs(c) {
  // 探针目录型：相对装载根给路径（配合 --root）；普通型：给仓库内绝对路径（工作区根 = 仓库）
  if (c.root) {
    const args = ['--root', path.join(PROBES, c.root), '--system', c.system || 'main.chalk'];
    if (c.content) args.push('--content', c.content);
    return args;
  }
  const args = ['--system', fileOf(c, 'system')];
  if (c.content) args.push('--content', fileOf(c, 'content'));
  return args;
}

function buildStep(c, step) {
  const base = baseArgs(c);
  if (step === 'validate' || step.cmd === 'validate') return ['validate', ...base];
  if (step.cmd === 'query') return ['query', ...base, '--query', step.query, '--seed', '1'];
  if (step.cmd === 'prove') return ['prove', ...base, '--relation', step.relation, '--tuple', JSON.stringify(step.tuple), '--seed', '1'];
  if (step.cmd === 'run') return ['run', ...base, '--command', step.command, '--args', JSON.stringify(step.args),
    step.execute ? '--execute' : '--dry-run', '--seed', String(step.seed || 1)];
  throw new Error('unknown step: ' + JSON.stringify(step));
}

function summarizeStep(step, res) {
  const env = res.envelope || {};
  const d = env.data || {};
  if (res._kind === 'validate') {
    const diags = (d.diagnostics || []).map(x => ({ code: x.code, message: x.message, file: x.file, line: x.line, col: x.col, phase: x.phase }));
    return { cmd: 'validate', ok: env.ok === true, valid: d.valid === true, code: env.code || null, message: env.message || null,
      phase: env.phase || null, summary: d.summary || null, diagnostics: diags, exit: res.exit };
  }
  if (step.cmd === 'query') {
    return { cmd: 'query', ok: env.ok === true, code: env.code || null, message: env.message || null,
      columns: (d.columns || []).map(x => x.name), rows: d.rows || null, rowCount: d.rowCount == null ? null : d.rowCount, exit: res.exit };
  }
  if (step.cmd === 'prove') {
    return { cmd: 'prove', ok: env.ok === true, code: env.code || null, message: env.message || null,
      proven: d.proven === true, exit: res.exit };
  }
  if (step.cmd === 'run') {
    const result = d.result || null;
    return { cmd: 'run', command: step.command, args: step.args, ok: env.ok === true, code: env.code || null, message: env.message || null,
      phase: env.phase || null, diff: result ? result.diff : null,
      revisionBefore: result ? result.revisionBefore : null, revisionAfter: result ? result.revisionAfter : null,
      diagnostics: (d.diagnostics || []).map(x => ({ code: x.code, message: x.message })), exit: res.exit };
  }
  return { cmd: step.cmd, ok: env.ok === true, code: env.code || null, message: env.message || null, exit: res.exit };
}

function classify(expect, steps) {
  const v = steps[0];
  const valid = v.cmd === 'validate' && v.ok === true && v.valid === true;
  return expect === 'valid' ? valid : !valid;
}

const results = [];
for (const c of selected) {
  const stepsIn = ['validate', ...(c.steps || [])];
  const raw = [];
  const stepsOut = [];
  for (const step of stepsIn) {
    const cliArgs = buildStep(c, step);
    const res = runCli(cliArgs, c.root ? path.join(PROBES, c.root) : REPO);
    res._kind = step === 'validate' ? 'validate' : step.cmd;
    const s = summarizeStep(step, res);
    stepsOut.push(s);
    raw.push({ argv: cliArgs, exit: res.exit, ok: res.envelope ? res.envelope.ok : null, envelope: res.envelope, raw: res.raw, stderr: res.stderr });
  }
  const actualKind = stepsOut[0].ok && stepsOut[0].valid ? 'valid' : 'error';
  const first = stepsOut[0];
  const entry = {
    id: c.id, title: c.title, expect: c.expect,
    actual: { kind: actualKind, code: first.code || first.phase || null,
      diagCode: first.diagnostics && first.diagnostics[0] ? first.diagnostics[0].code : null,
      message: first.message || (first.diagnostics && first.diagnostics[0] ? first.diagnostics[0].message : null) || null },
    match: classify(c.expect, stepsOut),
    steps: stepsOut,
  };
  results.push(entry);
  fs.writeFileSync(path.join(OUT, c.id + '.json'), JSON.stringify({ probe: { id: c.id, title: c.title, expect: c.expect }, raw }, null, 2) + '\n');
  const flagTxt = entry.match === true ? 'MATCH' : entry.match === false ? 'MISMATCH' : 'OBSERVE';
  console.log(`${flagTxt.padEnd(8)} ${c.id.padEnd(20)} ${actualKind.padEnd(7)} ${entry.actual.diagCode || entry.actual.code || ''} ${entry.actual.message || ''}`);
  for (const s of stepsOut.slice(1)) {
    console.log(`         step ${s.cmd}${s.command ? ' ' + s.command : ''}: ok=${s.ok} code=${s.code || '-'} ${s.rowCount != null ? 'rows=' + s.rowCount : ''}${s.proven != null ? 'proven=' + s.proven : ''}${s.diff ? ' diffTables=' + s.diff.map(x => x.table).join(',') : ''}`);
  }
}

fs.writeFileSync(path.join(OUT, 'PR-04-results.json'), JSON.stringify({ set: 'PR-04', when: new Date().toISOString(), results }, null, 2) + '\n');
const lines = results.map(r => [r.id, r.expect, r.actual.kind, r.actual.diagCode || r.actual.code || '-', r.match === true ? 'match' : r.match === false ? 'MISMATCH' : 'observe', r.actual.message || ''].join('\t'));
fs.writeFileSync(path.join(OUT, 'PR-04-results.txt'), ['id\texpect\tactual\tcode\tmatch\tmessage', ...lines].join('\n') + '\n');
const mismatches = results.filter(r => r.match === false);
console.log(`\nPR-04 probes: ${results.length}; match=${results.filter(r => r.match === true).length}; mismatch=${mismatches.length}`);
if (mismatches.length) console.log('mismatches: ' + mismatches.map(r => r.id).join(', '));
