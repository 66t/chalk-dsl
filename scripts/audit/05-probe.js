#!/usr/bin/env node
'use strict';

/**
 * 05 探针 runner（五游戏验证；只读根仓库、只写 docs/0.2/data/exp05/out）
 * 用法:
 *   node scripts/audit/05-probe.js            # 跑全部探针，写 out/05-results.{json,txt}
 *   node scripts/audit/05-probe.js --id W1-A
 *   node scripts/audit/05-probe.js --list
 *
 * 说明: 对 src/cli.js 发子进程（只读探针，不改仓库）；每探针的 CLI 调用与完整信封写入 out/<id>.json；
 * 汇总写入 out/05-results.{json,txt}。探针只用 0.1 现有语法；expect 仅为预注册预期，不修改结果。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const DATA = path.join(REPO, 'docs/0.2/data/exp05');
const PROBES = path.join(DATA, 'probes');
const OUT = path.join(DATA, 'out');
const argv = process.argv.slice(2);

function flag(name, def) {
  const i = argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

// 每个 step: {kind, content?, query?|relation?+tuple?|command?+args?, expect?}
const CASES = [
  {
    id: 'W1-A', title: '俄罗斯方块 · 核心直写（无 IMPORT/无库）', system: 'W1-A/system.chalk',
    steps: [
      { kind: 'validate', content: 'W1-A/t0.chalkc', expect: { valid: true } },
      { kind: 'query', content: 'W1-A/t0.chalkc', query: 'SELECT y, n FROM RowFill', expect: { ok: true, rowCount: 0 } },
      { kind: 'prove', content: 'W1-A/t0.chalkc', relation: 'Blocked', tuple: [1], expect: { proven: false } },
      { kind: 'prove', content: 'W1-A/t1.chalkc', relation: 'Blocked', tuple: [1], expect: { proven: true } },
      { kind: 'query', content: 'W1-A/t2.chalkc', query: 'SELECT y, n FROM RowFill', expect: { ok: true, rowCount: 1 } },
      { kind: 'prove', content: 'W1-A/t2.chalkc', relation: 'FullRow', tuple: [0], expect: { proven: true } },
      { kind: 'prove', content: 'W1-A/t2.chalkc', relation: 'NoSpawn', tuple: [], expect: { proven: true } },
      { kind: 'run', content: 'W1-A/t0.chalkc', command: 'drop_cmd', args: { id: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W1-A/t1.chalkc', command: 'drop_cmd', args: { id: 1 }, expect: { ok: false } }, // 失败分支：触底不可落
      { kind: 'run', content: 'W1-A/t1.chalkc', command: 'lock_cmd', args: { id: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W1-A/t2.chalkc', command: 'clear_cmd', args: { y: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W1-A/t0.chalkc', command: 'score_cmd', args: { n: 1 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W1-B', title: '俄罗斯方块 · 核心 + 标准库（IMPORT lib/geo.chalk）', system: 'W1-B/system.chalk',
    steps: [
      { kind: 'validate', content: 'W1-B/t0.chalkc', expect: { valid: true } },
      { kind: 'query', content: 'W1-B/t0.chalkc', query: 'SELECT kind, dx, dy FROM Offset', expect: { ok: true, rowCount: 4 } },
      { kind: 'prove', content: 'W1-B/t0.chalkc', relation: 'OffsetRow', tuple: ['O', 0, 0], expect: { proven: true } },
      { kind: 'prove', content: 'W1-B/t0.chalkc', relation: 'Blocked', tuple: [1], expect: { proven: false } },
      { kind: 'prove', content: 'W1-B/t1.chalkc', relation: 'Blocked', tuple: [1], expect: { proven: true } },
      { kind: 'prove', content: 'W1-B/t2.chalkc', relation: 'FullRow', tuple: [0], expect: { proven: true } },
      { kind: 'run', content: 'W1-B/t0.chalkc', command: 'drop_cmd', args: { id: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W1-B/t1.chalkc', command: 'drop_cmd', args: { id: 1 }, expect: { ok: false } }, // 失败分支
      { kind: 'run', content: 'W1-B/t1.chalkc', command: 'lock_cmd', args: { id: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W1-B/t2.chalkc', command: 'clear_cmd', args: { y: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W1-B/t0.chalkc', command: 'score_cmd', args: { n: 1 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W2-A', title: '中国象棋 · 核心直写（无 IMPORT/无库）', system: 'W2-A/system.chalk',
    steps: [
      { kind: 'validate', content: 'W2-A/t0.chalkc', expect: { valid: true } },
      { kind: 'prove', content: 'W2-A/t0.chalkc', relation: 'LegalMove', tuple: [1, 4, 0], expect: { proven: true } },
      { kind: 'prove', content: 'W2-A/t0.chalkc', relation: 'LegalMove', tuple: [1, 2, 0], expect: { proven: false } },
      { kind: 'prove', content: 'W2-A/t0.chalkc', relation: 'CannonCapture', tuple: [2, 4, 6], expect: { proven: true } },
      { kind: 'prove', content: 'W2-A/t0.chalkc', relation: 'CanStep', tuple: [7, 0, 1], expect: { proven: true } },
      { kind: 'run', content: 'W2-A/t0.chalkc', command: 'move_cmd', args: { id: 7, x2: 0, y2: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W2-A/t0.chalkc', command: 'move_cmd', args: { id: 1, x2: 2, y2: 0 }, expect: { ok: false } }, // 失败分支：将出九宫
      { kind: 'run', content: 'W2-A/t0.chalkc', command: 'move_cmd', args: { id: 1, x2: 4, y2: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W2-A/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W2-B', title: '中国象棋 · 核心 + 标准库（IMPORT lib/geo.chalk）', system: 'W2-B/system.chalk',
    steps: [
      { kind: 'validate', content: 'W2-B/t0.chalkc', expect: { valid: true } },
      { kind: 'query', content: 'W2-B/t0.chalkc', query: 'SELECT kind, dx, dy FROM Offset', expect: { ok: true, rowCount: 12 } },
      { kind: 'prove', content: 'W2-B/t0.chalkc', relation: 'LegalMove', tuple: [1, 4, 0], expect: { proven: true } },
      { kind: 'prove', content: 'W2-B/t0.chalkc', relation: 'CannonCapture', tuple: [2, 4, 6], expect: { proven: true } },
      { kind: 'run', content: 'W2-B/t0.chalkc', command: 'move_cmd', args: { id: 7, x2: 0, y2: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W2-B/t0.chalkc', command: 'move_cmd', args: { id: 1, x2: 2, y2: 0 }, expect: { ok: false } },
      { kind: 'run', content: 'W2-B/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W3-A', title: '国际象棋 · 核心直写（无 IMPORT/无库）', system: 'W3-A/system.chalk',
    steps: [
      { kind: 'validate', content: 'W3-A/t0.chalkc', expect: { valid: true } },
      { kind: 'prove', content: 'W3-A/t0.chalkc', relation: 'CastleReady', tuple: [0], expect: { proven: true } },
      { kind: 'prove', content: 'W3-A/t0.chalkc', relation: 'CanStep', tuple: [3, 0, 7], expect: { proven: true } },
      { kind: 'run', content: 'W3-A/t0.chalkc', command: 'castle_cmd', args: { side: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W3-A/t1.chalkc', command: 'promote_cmd', args: { pid: 3, nid: 9 }, expect: { ok: true } },
      { kind: 'run', content: 'W3-A/t0.chalkc', command: 'promote_cmd', args: { pid: 3, nid: 9 }, expect: { ok: false } }, // 失败分支：兵非底线
      { kind: 'run', content: 'W3-A/t0.chalkc', command: 'move_cmd', args: { id: 1, x2: 4, y2: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W3-A/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W3-B', title: '国际象棋 · 核心 + 标准库（IMPORT lib/geo.chalk）', system: 'W3-B/system.chalk',
    steps: [
      { kind: 'validate', content: 'W3-B/t0.chalkc', expect: { valid: true } },
      { kind: 'query', content: 'W3-B/t0.chalkc', query: 'SELECT kind, dx, dy FROM Offset', expect: { ok: true, rowCount: 10 } },
      { kind: 'prove', content: 'W3-B/t0.chalkc', relation: 'CastleReady', tuple: [0], expect: { proven: true } },
      { kind: 'prove', content: 'W3-B/t0.chalkc', relation: 'CanStep', tuple: [3, 0, 7], expect: { proven: true } },
      { kind: 'run', content: 'W3-B/t0.chalkc', command: 'castle_cmd', args: { side: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W3-B/t1.chalkc', command: 'promote_cmd', args: { pid: 3, nid: 9 }, expect: { ok: true } },
      { kind: 'run', content: 'W3-B/t0.chalkc', command: 'promote_cmd', args: { pid: 3, nid: 9 }, expect: { ok: false } },
      { kind: 'run', content: 'W3-B/t0.chalkc', command: 'move_cmd', args: { id: 1, x2: 4, y2: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W3-B/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W4-A', title: '斗地主 · 核心直写（无 IMPORT/无库）', system: 'W4-A/system.chalk',
    steps: [
      { kind: 'validate', content: 'W4-A/t0.chalkc', expect: { valid: true } },
      { kind: 'prove', content: 'W4-A/t0.chalkc', relation: 'Pair', tuple: [0, 1, 2], expect: { proven: true } },
      { kind: 'prove', content: 'W4-A/t0.chalkc', relation: 'Straight3', tuple: [0, 5], expect: { proven: true } },
      { kind: 'run', content: 'W4-A/t0.chalkc', command: 'play_cmd', args: { seat: 0, tid: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W4-A/t0.chalkc', command: 'play_cmd', args: { seat: 1, tid: 6 }, expect: { ok: false } }, // 失败分支：非本轮
      { kind: 'run', content: 'W4-A/t0.chalkc', command: 'playpair_cmd', args: { seat: 0, a: 1, b: 2 }, expect: { ok: true } },
      { kind: 'run', content: 'W4-A/t0.chalkc', command: 'pass_cmd', args: { seat: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W4-A/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W4-B', title: '斗地主 · 核心 + 标准库（IMPORT lib/geo.chalk）', system: 'W4-B/system.chalk',
    steps: [
      { kind: 'validate', content: 'W4-B/t0.chalkc', expect: { valid: true } },
      { kind: 'query', content: 'W4-B/t0.chalkc', query: 'SELECT tid, rank, suit FROM Tile', expect: { ok: true, rowCount: 7 } },
      { kind: 'prove', content: 'W4-B/t0.chalkc', relation: 'Pair', tuple: [0, 1, 2], expect: { proven: true } },
      { kind: 'prove', content: 'W4-B/t0.chalkc', relation: 'Straight3', tuple: [0, 5], expect: { proven: true } },
      { kind: 'run', content: 'W4-B/t0.chalkc', command: 'play_cmd', args: { seat: 0, tid: 1 }, expect: { ok: true } },
      { kind: 'run', content: 'W4-B/t0.chalkc', command: 'play_cmd', args: { seat: 1, tid: 6 }, expect: { ok: false } },
      { kind: 'run', content: 'W4-B/t0.chalkc', command: 'playpair_cmd', args: { seat: 0, a: 1, b: 2 }, expect: { ok: true } },
      { kind: 'run', content: 'W4-B/t0.chalkc', command: 'pass_cmd', args: { seat: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W4-B/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W5-A', title: '炸金花 · 核心直写（无 IMPORT/无库）', system: 'W5-A/system.chalk',
    steps: [
      { kind: 'validate', content: 'W5-A/t0.chalkc', expect: { valid: true } },
      { kind: 'prove', content: 'W5-A/t0.chalkc', relation: 'HandRank', tuple: [0, 'trips'], expect: { proven: true } },
      { kind: 'prove', content: 'W5-A/t0.chalkc', relation: 'HandRank', tuple: [1, 'flush'], expect: { proven: true } },
      { kind: 'prove', content: 'W5-A/t0.chalkc', relation: 'HandRank', tuple: [2, 'pair'], expect: { proven: true } },
      { kind: 'run', content: 'W5-A/t0.chalkc', command: 'raise_cmd', args: { seat: 0, amount: 30 }, expect: { ok: true } },
      { kind: 'run', content: 'W5-A/t0.chalkc', command: 'raise_cmd', args: { seat: 0, amount: 60 }, expect: { ok: false } }, // 失败分支：超封顶
      { kind: 'run', content: 'W5-A/t0.chalkc', command: 'raise_cmd', args: { seat: 1, amount: 10 }, expect: { ok: false } }, // 失败分支：非本轮
      { kind: 'run', content: 'W5-A/t0.chalkc', command: 'fold_cmd', args: { seat: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W5-A/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W5-B', title: '炸金花 · 核心 + 标准库（IMPORT lib/geo.chalk）', system: 'W5-B/system.chalk',
    steps: [
      { kind: 'validate', content: 'W5-B/t0.chalkc', expect: { valid: true } },
      { kind: 'query', content: 'W5-B/t0.chalkc', query: 'SELECT tid, rank, suit FROM Tile', expect: { ok: true, rowCount: 9 } },
      { kind: 'prove', content: 'W5-B/t0.chalkc', relation: 'HandRank', tuple: [0, 'trips'], expect: { proven: true } },
      { kind: 'run', content: 'W5-B/t0.chalkc', command: 'raise_cmd', args: { seat: 0, amount: 30 }, expect: { ok: true } },
      { kind: 'run', content: 'W5-B/t0.chalkc', command: 'raise_cmd', args: { seat: 0, amount: 60 }, expect: { ok: false } },
      { kind: 'run', content: 'W5-B/t0.chalkc', command: 'raise_cmd', args: { seat: 1, amount: 10 }, expect: { ok: false } },
      { kind: 'run', content: 'W5-B/t0.chalkc', command: 'fold_cmd', args: { seat: 0 }, expect: { ok: true } },
      { kind: 'run', content: 'W5-B/t0.chalkc', command: 'finish_cmd', args: { z: 0 }, expect: { ok: true } },
    ],
  },
  {
    id: 'W6-NEW', title: '新游戏接入测试 · 井字棋（核心直写，不改核心）', system: 'W6-NEW/system.chalk',
    steps: [
      { kind: 'validate', content: 'W6-NEW/t0.chalkc', expect: { valid: true } },
      { kind: 'prove', content: 'W6-NEW/t1.chalkc', relation: 'Win', tuple: ['X'], expect: { proven: true } },
      { kind: 'prove', content: 'W6-NEW/t0.chalkc', relation: 'Win', tuple: ['X'], expect: { proven: false } },
      { kind: 'run', content: 'W6-NEW/t0.chalkc', command: 'place_cmd', args: { x: 1, y: 1, m: 'X' }, expect: { ok: true } },
      { kind: 'run', content: 'W6-NEW/t0.chalkc', command: 'place_cmd', args: { x: 0, y: 0, m: 'O' }, expect: { ok: false } }, // 失败分支：格已占
    ],
  },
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

function runCli(cliArgs) {
  const r = spawnSync(process.execPath, [path.join(REPO, 'src/cli.js'), ...cliArgs], {
    cwd: REPO, encoding: 'utf8', timeout: 60000,
  });
  let envelope = null;
  try { envelope = JSON.parse(r.stdout); } catch (e) { /* 保留原文 */ }
  return { argv: cliArgs, exit: r.status, envelope, raw: envelope ? undefined : String(r.stdout || '').slice(0, 4000), stderr: String(r.stderr || '').trim().slice(0, 2000) };
}

function buildStep(c, step) {
  const sys = path.join(PROBES, c.system);
  const base = ['--system', sys, '--content', path.join(PROBES, step.content || c.content)];
  if (step.kind === 'validate') return ['validate', ...base, '--json'];
  if (step.kind === 'query') return ['query', ...base, '--query', step.query, '--seed', '1', '--json'];
  if (step.kind === 'prove') return ['prove', ...base, '--relation', step.relation, '--tuple', JSON.stringify(step.tuple), '--seed', '1', '--json'];
  if (step.kind === 'run') return ['run', ...base, '--command', step.command, '--args', JSON.stringify(step.args), '--execute', '--seed', '1', '--json'];
  throw new Error('unknown step: ' + JSON.stringify(step));
}

function actualOf(step, res) {
  const env = res.envelope || {};
  const d = env.data || {};
  const a = { ok: env.ok === true, code: env.code || null, message: env.message || null, phase: env.phase || null };
  if (step.kind === 'validate') { a.valid = d.valid === true; a.diag = (d.diagnostics || []).map(x => x.code); }
  if (step.kind === 'query') { a.rowCount = d.rowCount == null ? null : d.rowCount; a.rows = d.rows || null; a.columns = (d.columns || []).map(x => x.name); }
  if (step.kind === 'prove') { a.proven = d.proven === true; }
  if (step.kind === 'run') { const r = d.result || null; a.diff = r ? r.diff : null; a.revB = r ? r.revisionBefore : null; a.revA = r ? r.revisionAfter : null; a.diag = (d.diagnostics || []).map(x => x.code); }
  return a;
}

function matchExpect(step, a) {
  const e = step.expect || {};
  const checks = [];
  if ('valid' in e) checks.push(a.valid === e.valid);
  if ('ok' in e) checks.push(a.ok === e.ok);
  if ('rowCount' in e) checks.push(a.rowCount === e.rowCount);
  if ('proven' in e) checks.push(a.proven === e.proven);
  return checks.length ? checks.every(Boolean) : a.ok === true;
}

const results = [];
for (const c of selected) {
  const raw = [];
  const stepsOut = [];
  for (const step of c.steps) {
    const cliArgs = buildStep(c, step);
    const res = runCli(cliArgs);
    const a = actualOf(step, res);
    const match = matchExpect(step, a);
    stepsOut.push({ kind: step.kind, label: stepLabel(step), actual: a, expect: step.expect || null, match });
    raw.push({ argv: cliArgs, exit: res.exit, envelope: res.envelope, raw: res.raw, stderr: res.stderr });
  }
  const allMatch = stepsOut.every(s => s.match);
  results.push({ id: c.id, title: c.title, match: allMatch, steps: stepsOut });
  fs.writeFileSync(path.join(OUT, c.id + '.json'), JSON.stringify({ probe: { id: c.id, title: c.title }, raw }, null, 2) + '\n');
  console.log(`${allMatch ? 'MATCH   ' : 'MISMATCH'} ${c.id}  ${c.title}`);
  for (const s of stepsOut) {
    const a = s.actual;
    console.log(`  ${s.match ? 'ok ' : 'BAD'} ${s.label.padEnd(34)} ok=${a.ok} code=${a.code || '-'}` +
      `${a.valid != null ? ' valid=' + a.valid : ''}${a.proven != null ? ' proven=' + a.proven : ''}` +
      `${a.rowCount != null ? ' rows=' + a.rowCount : ''}${a.diff ? ' diff=[' + a.diff.map(x => x.table).join(',') + ']' : ''}`);
  }
}

function stepLabel(step) {
  if (step.kind === 'validate') return 'validate ' + path.basename(step.content || '');
  if (step.kind === 'query') return 'query ' + (step.content ? path.basename(step.content) + ' ' : '') + step.query;
  if (step.kind === 'prove') return 'prove ' + (step.content ? path.basename(step.content) + ' ' : '') + step.relation + JSON.stringify(step.tuple);
  if (step.kind === 'run') return 'run ' + (step.content ? path.basename(step.content) + ' ' : '') + step.command + JSON.stringify(step.args);
  return step.kind;
}

fs.writeFileSync(path.join(OUT, '05-results.json'), JSON.stringify({ set: '05', when: new Date().toISOString(), results }, null, 2) + '\n');
const lines = [];
for (const r of results) {
  for (const s of r.steps) {
    const a = s.actual;
    lines.push([r.id, s.kind, s.label, s.match ? 'match' : 'MISMATCH', a.ok, a.code || '-', a.valid, a.proven, a.rowCount, s.expect ? JSON.stringify(s.expect) : '-'].join('\t'));
  }
}
fs.writeFileSync(path.join(OUT, '05-results.txt'), ['case\tkind\tlabel\tmatch\tok\tcode\tvalid\tproven\trows\texpect', ...lines].join('\n') + '\n');
const mism = results.flatMap(r => r.steps.filter(s => !s.match).map(s => r.id + ' / ' + s.label));
console.log(`\n05 probes: cases=${results.length}; stepsMismatch=${mism.length}`);
if (mism.length) console.log('mismatches:\n  ' + mism.join('\n  '));
process.exitCode = mism.length ? 1 : 0;