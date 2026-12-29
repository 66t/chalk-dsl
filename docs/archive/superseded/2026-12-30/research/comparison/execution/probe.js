#!/usr/bin/env node
'use strict';

/**
 * F-5 执行 harness 自测（仅验证计分 / 盲法输出 / 返工计数 / 演进 churn / 报告生成机制）。
 * 机器人实现只写入 .chalk-tmp 临时目录，不进入 runs/，不代表任何真实用户数据。
 *
 * 运行：CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/archive/superseded/2026-12-30/research/comparison/execution/probe.js
 * 期望末行：F5-EXEC PROBE PASS checks=<N> failed=0
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const DIR = __dirname;
const ROOT = path.resolve(DIR, '..', '..', '..', '..', '..', '..', '..');
const HARNESS = path.join(DIR, 'harness.js');
const TMP = path.join(ROOT, '.chalk-tmp', 'f5-exec-probe');
const RUNS = path.join(TMP, 'runs');

let checks = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) checks++;
  else failures.push(detail ? `${name} — ${detail}` : name);
}

function runHarness(args, runsDir) {
  const env = Object.assign({}, process.env, { F5_RUNS_DIR: runsDir || RUNS });
  return spawnSync(process.execPath, [HARNESS].concat(args), {
    cwd: ROOT, env, encoding: 'utf8', timeout: 60000,
  });
}

/** 参数化 bot 实现：与规格一致，仅用于自测 harness；cap ∈ {3,5}，tie ∈ {'error','lexmax'}。 */
function botSource(cap, tie) {
  return `'use strict';
// F-5 harness probe bot（自测用，不是真实用户数据）
const fs = require('fs');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const CAP = ${cap};
const TIE = '${tie}';

function whenOk(w) {
  if (!w) return true;
  const x = input[w.var];
  if (w.op === '<') return x < w.value;
  if (w.op === '<=') return x <= w.value;
  if (w.op === '>') return x > w.value;
  if (w.op === '>=') return x >= w.value;
  if (w.op === '==' || w.op === '=') return x === w.value;
  if (w.op === '!=') return x !== w.value;
  return false;
}
const blocked = [];
const sortBlocked = (a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0);
function emit(o) { o.blocked.sort(sortBlocked); process.stdout.write(JSON.stringify(o)); }

if (input.sealed === true) {
  const blk = [];
  for (const s of input.flat || []) blk.push({ ref: s.ref, reason: 'forbid' });
  for (const s of input.stacks || []) if (s.op === 'ATTACH') blk.push({ ref: s.ref, reason: 'forbid' });
  for (const s of input.pct || []) blk.push({ ref: s.ref, reason: 'forbid' });
  for (const s of input.override || []) blk.push({ ref: s.ref, reason: 'forbid' });
  emit({ ok: true, value: input.base, codes: [], contributions: [], winners: [], blocked: blk });
  process.exit(0);
}

const layers = [];
for (const ev of input.stacks || []) {
  if (ev.op === 'ATTACH') {
    const ex = layers.find((l) => l.ref === ev.ref);
    if (ex) { ex.amount = ev.value; }
    else if (layers.length >= CAP) blocked.push({ ref: ev.ref, reason: 'cap' });
    else layers.push({ ref: ev.ref, amount: ev.value, when: ev.when || null });
  } else if (ev.op === 'DETACH') {
    const i = layers.findIndex((l) => l.ref === ev.ref);
    if (i >= 0) layers.splice(i, 1);
  }
}

const sources = [];
for (const s of input.flat || []) sources.push({ ref: s.ref, tier: 1, policy: 'add', amount: s.value, when: s.when || null });
for (const l of layers) sources.push({ ref: l.ref, tier: 2, policy: 'add', amount: l.amount, when: l.when });
for (const s of input.pct || []) sources.push({ ref: s.ref, tier: 3, policy: 'mul', amount: 1 + s.percent / 100, when: s.when || null });
for (const s of input.override || []) sources.push({ ref: s.ref, tier: 10, policy: 'override', amount: s.value, tierValue: s.tier, when: s.when || null });

const active = [];
for (const s of sources) {
  if (!whenOk(s.when)) blocked.push({ ref: s.ref, reason: 'condition' });
  else active.push(s);
}

let acc = input.base;
let contributions = [];
let winners = [];
let failCode = null;
const tiers = Array.from(new Set(active.map((s) => s.tier))).sort((a, b) => a - b);
for (const tier of tiers) {
  const group = active.filter((s) => s.tier === tier);
  const policy = group[0].policy;
  if (policy === 'add') {
    acc += group.reduce((a, s) => a + s.amount, 0);
    for (const s of group) { contributions.push(s.ref); winners.push(s.ref); }
  } else if (policy === 'mul') {
    acc *= group.reduce((a, s) => a * s.amount, 1);
    for (const s of group) { contributions.push(s.ref); winners.push(s.ref); }
  } else if (policy === 'override') {
    const byT = new Map();
    for (const s of group) {
      if (!byT.has(s.tierValue)) byT.set(s.tierValue, []);
      byT.get(s.tierValue).push(s);
    }
    contributions = [];
    winners = [];
    let prev = null;
    for (const t of Array.from(byT.keys()).sort((a, b) => a - b)) {
      const list = byT.get(t);
      const distinct = Array.from(new Set(list.map((s) => s.amount)));
      if (distinct.length > 1 && TIE === 'error') {
        failCode = 'E_OVERRIDE_TIE';
        for (const s of list) blocked.push({ ref: s.ref, reason: 'tie' });
        break;
      }
      if (prev) blocked.push({ ref: prev, reason: 'override' });
      let win = list[0];
      if (distinct.length > 1) {
        win = list.slice().sort((a, b) => (a.ref < b.ref ? 1 : a.ref > b.ref ? -1 : 0))[0];
        for (const s of list) if (s !== win) blocked.push({ ref: s.ref, reason: 'override' });
      } else {
        for (const s of list) if (s !== win) blocked.push({ ref: s.ref, reason: 'tie' });
      }
      acc = win.amount;
      contributions = [win.ref];
      winners = [win.ref];
      prev = win.ref;
    }
    if (failCode) break;
  }
}
if (failCode) {
  emit({ ok: false, value: null, codes: [failCode], contributions: [], winners: [], blocked });
} else {
  emit({ ok: true, value: acc, codes: [], contributions: contributions.slice().sort(), winners: winners.slice().sort(), blocked });
}
`;
}

function writeSolve(id, files) {
  const dir = path.join(RUNS, id, 'solve');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}

function sessionOf(id, runsDir) {
  return JSON.parse(fs.readFileSync(path.join(runsDir || RUNS, id, 'session.json'), 'utf8'));
}

function main() {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(RUNS, { recursive: true });

  // ---------- A. 一次通过：11/11、返工 0 ----------
  writeSolve('P-good', { 'solution.js': botSource(3, 'error') });
  let r = runHarness(['start', '--id', 'P-good', '--background', '自测机器人A', '--approach', '自测-一次通过', '--consent']);
  check('A1 start 输出 SESSION START', r.status === 0 && /SESSION START id=P-good/.test(r.stdout), r.stdout + r.stderr);
  r = runHarness(['submit', '--id', 'P-good']);
  check('A2 submit 11/11 且 rework=0', r.status === 0 && /passed=11\/11/.test(r.stdout) && /COMPLETE reworkRounds=0/.test(r.stdout), r.stdout + r.stderr);
  check('A3 输出不含期望值数字', !/\b150\b|\b360\b|\b130\b/.test(r.stdout), r.stdout);

  // ---------- B. 盲法：失败只给字段，不给期望值 ----------
  writeSolve('P-wrong', {
    'solution.js': `'use strict';\nconst fs=require('fs');\nconst input=JSON.parse(fs.readFileSync(0,'utf8'));\nprocess.stdout.write(JSON.stringify({ok:true,value:input.base,codes:[],contributions:[],winners:[],blocked:[]}));\n`,
  });
  runHarness(['start', '--id', 'P-wrong', '--background', '自测机器人B', '--approach', '自测-恒返 base']);
  r = runHarness(['submit', '--id', 'P-wrong']);
  check('B1 恒返 base 仅通过 2/11', r.status === 0 && /passed=2\/11/.test(r.stdout), r.stdout + r.stderr);
  check('B2 失败行只给 fields 不给期望值',
    /FAIL V1-add-multi fields=value,contributions,winners/.test(r.stdout) &&
    !/150|360|E_OVERRIDE_TIE|130|140|500|300|120|250/.test(r.stdout), r.stdout);

  // ---------- C. 返工：第 2 次提交才全过 → rework=1、首次通过 2/11 ----------
  writeSolve('P-rework', {
    'solution.js': `'use strict';\nconst fs=require('fs');\nconst input=JSON.parse(fs.readFileSync(0,'utf8'));\nprocess.stdout.write(JSON.stringify({ok:true,value:input.base,codes:[],contributions:[],winners:[],blocked:[]}));\n`,
  });
  runHarness(['start', '--id', 'P-rework', '--background', '自测机器人C', '--approach', '自测-返工']);
  runHarness(['submit', '--id', 'P-rework']);
  fs.writeFileSync(path.join(RUNS, 'P-rework', 'solve', 'solution.js'), botSource(3, 'error'));
  r = runHarness(['submit', '--id', 'P-rework']);
  check('C1 第二次提交 11/11 rework=1', /passed=11\/11/.test(r.stdout) && /COMPLETE reworkRounds=1/.test(r.stdout), r.stdout);
  const sRework = sessionOf('P-rework');
  check('C2 会话记录两次尝试且首次通过 2', sRework.attempts.length === 2 && sRework.attempts[0].passed === 2 && sRework.attempts[0].attempt === 1, JSON.stringify(sRework.attempts));

  // ---------- D. 演进 E1 / E2：复制、重算、churn ----------
  writeSolve('P-evolve', { 'solution.js': botSource(3, 'error') });
  runHarness(['start', '--id', 'P-evolve', '--background', '自测机器人D', '--approach', '自测-演进']);
  runHarness(['submit', '--id', 'P-evolve']);
  r = runHarness(['phase', '--id', 'P-evolve', '--stage', 'E1']);
  check('D1 phase E1 复制 solve → solve-e1', r.status === 0 && /copiedFrom=solve/.test(r.stdout) && fs.existsSync(path.join(RUNS, 'P-evolve', 'solve-e1', 'solution.js')), r.stdout + r.stderr);
  r = runHarness(['submit', '--id', 'P-evolve', '--stage', 'E1']);
  check('D2 E1 未改 cap 时仅 V6 失败（10/11）', /passed=10\/11/.test(r.stdout) && /FAIL V6-stacking-cap fields=value,contributions,winners,blocked/.test(r.stdout), r.stdout);
  check('D3 E1 失败输出不含 140', !/\b140\b/.test(r.stdout), r.stdout);
  fs.writeFileSync(path.join(RUNS, 'P-evolve', 'solve-e1', 'solution.js'), botSource(5, 'error'));
  r = runHarness(['submit', '--id', 'P-evolve', '--stage', 'E1']);
  check('D4 E1 改 cap=5 后 11/11 rework=1', /passed=11\/11/.test(r.stdout) && /COMPLETE reworkRounds=1/.test(r.stdout), r.stdout);
  r = runHarness(['phase', '--id', 'P-evolve', '--stage', 'E2']);
  check('D5 phase E2 复制 solve-e1 → solve-e2', r.status === 0 && /copiedFrom=solve-e1/.test(r.stdout), r.stdout + r.stderr);
  r = runHarness(['submit', '--id', 'P-evolve', '--stage', 'E2']);
  check('D6 E2 未改并列策略时 V4/V10 失败（10/12）',
    /passed=10\/12/.test(r.stdout) && /FAIL V4-override-tie/.test(r.stdout) && /FAIL V10-e2-tie-lexmax/.test(r.stdout), r.stdout);
  check('D7 E2 失败输出不含 300/200', !/\b300\b|\b200\b/.test(r.stdout), r.stdout);
  fs.writeFileSync(path.join(RUNS, 'P-evolve', 'solve-e2', 'solution.js'), botSource(5, 'lexmax'));
  r = runHarness(['submit', '--id', 'P-evolve', '--stage', 'E2']);
  check('D8 E2 改 lexmax 后 12/12 rework=1', /passed=12\/12/.test(r.stdout) && /COMPLETE reworkRounds=1/.test(r.stdout), r.stdout);

  // ---------- E. submission.json 契约 + LOC 统计 ----------
  writeSolve('P-sub', {
    'custom.js': botSource(3, 'error'),
    'submission.json': JSON.stringify({ command: ['node', 'custom.js'] }),
  });
  runHarness(['start', '--id', 'P-sub', '--background', '自测机器人E', '--approach', '自测-submission.json']);
  r = runHarness(['submit', '--id', 'P-sub']);
  const expectedLoc = botSource(3, 'error').split(/\r?\n/).filter((l) => l.trim() !== '').length;
  const sSub = sessionOf('P-sub');
  check('E1 submission.json 命令生效且 11/11', /passed=11\/11/.test(r.stdout), r.stdout + r.stderr);
  check('E2 LOC 统计排除 submission.json', sSub.attempts[0].loc === expectedLoc, `loc=${sSub.attempts[0].loc} want=${expectedLoc}`);

  // ---------- F. annotate + report ----------
  r = runHarness(['annotate', '--id', 'P-evolve', '--blockers', '并列规则改动需重读三处', '--feedback', '规格第 6 步最费解', '--chalk', '检查报告可读，sidecar 手写成本高']);
  check('F1 annotate 成功', r.status === 0 && /ANNOTATED id=P-evolve fields=3/.test(r.stdout), r.stdout + r.stderr);
  r = runHarness(['report']);
  const rep = r.stdout;
  check('F2 report 含基础表行（P-good 11/11 rework 0）', /\| P-good \| 自测机器人A \| 自测-一次通过 \| [0-9.]+ \| \d+ \| 11\/11 \| 0 \| — \|/.test(rep), rep);
  check('F3 report 含返工行（P-rework 首次 2/11 rework 1）', /\| P-rework \|.*\| 2\/11 \| 1 \|/.test(rep), rep);
  check('F4 report 含演进 churn（E1/E2 各 +1 / -1）',
    /\| P-evolve \| E1 \|.*\+1 \/ -1（1 文件） \| 10\/11 \| 1 \| 完成 \|/.test(rep) &&
    /\| P-evolve \| E2 \|.*\+1 \/ -1（1 文件） \| 10\/12 \| 1 \| 完成 \|/.test(rep), rep);
  check('F5 report 含收尾反馈', /P-evolve 卡点：并列规则改动需重读三处/.test(rep) || /并列规则改动需重读三处/.test(rep), rep);
  check('F6 report 标明样本与证据边界', /参与者：5 名/.test(rep) && /不构成统计显著结论/.test(rep), rep);

  // ---------- G. 空 runs 的项目报告 ----------
  const emptyRuns = path.join(TMP, 'empty-runs');
  const rEmpty = runHarness(['report'], emptyRuns);
  check('G1 无参与者时报告 0 名', rEmpty.status === 0 && /参与者：0 名/.test(rEmpty.stdout) && /尚无参与者记录（0 名）/.test(rEmpty.stdout), rEmpty.stdout + rEmpty.stderr);

  // ---------- H. 错误路径 ----------
  const rDup = runHarness(['start', '--id', 'P-good']);
  check('H1 重复代号被拒', rDup.status !== 0 && /已存在/.test(rDup.stderr), rDup.stderr);
  const rNo = runHarness(['submit', '--id', 'NOPE']);
  check('H2 未登记的参与者被拒', rNo.status !== 0 && /未找到参与者/.test(rNo.stderr), rNo.stderr);
  const rStage = runHarness(['submit', '--id', 'P-good', '--stage', 'E2']);
  check('H3 未 phase 直接提交 E2 被拒', rStage.status !== 0 && /目录不存在/.test(rStage.stderr), rStage.stderr);

  // ---------- 汇总 ----------
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* 残留可忽略 */ }
  process.stdout.write(`\nF5-EXEC PROBE ${failures.length ? 'FAIL' : 'PASS'} checks=${checks} failed=${failures.length}\n`);
  for (const f of failures) process.stdout.write(`  - ${f}\n`);
  process.exit(failures.length ? 1 : 0);
}

main();
