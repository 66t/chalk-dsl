'use strict';

// T-62 五类游戏 0.4 示例（G3 复核；2027-01-01）。
//   examples-v0.4/five-games/{tetris,xiangqi,chess,doudizhu,zhajinhua}：
//   把 05 号报告的 0.1 核心直写臂（A 臂）迁入 0.4 示例，在 --lang 0.4 下复核 validate / query / prove /
//   成功命令提交与失败分支（unavailable）。零改解释器、零游戏专用关键字。
//   T-62-01 俄罗斯方块：validate 汇总 + Piece 查询 + drop 提交（Piece.y 0→1）+ 满行清行失败（unavailable）
//   T-62-02 中国象棋：validate 汇总 + 九宫外 move 失败（LegalMove false）+ 九宫内 move 提交（Piece.x 3→4）
//   T-62-03 国际象棋：validate 汇总 + CastleReady 证明 + castle 原子改王/车两行 + 非底线 promote 失败
//   T-62-04 斗地主：validate 汇总 + Pair 证明 + 本轮出牌提交（Hand 删 [0,1]）+ 非本轮出牌失败
//   T-62-05 炸金花：validate 汇总 + HandRank 查询 + 合法加注提交（Stack chips/bet 变更）+ 超封顶失败

const assert = require('assert');
const path = require('path');
const { ROOT, runCli } = require('./lib/harness');

const BASE = 'examples-v0.4/five-games';
const G = {
  tetris: `${BASE}/tetris`,
  xiangqi: `${BASE}/xiangqi`,
  chess: `${BASE}/chess`,
  doudizhu: `${BASE}/doudizhu`,
  zhajinhua: `${BASE}/zhajinhua`,
};

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}

function validate(dir) {
  return cliJson(runCli([
    'validate', '--lang', '0.4',
    '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`, '--json',
  ]), `validate ${dir}`);
}

function query(dir, q) {
  return cliJson(runCli([
    'query', '--lang', '0.4',
    '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`, '--query', q, '--json',
  ]), `query ${dir}`);
}

function prove(dir, relation, tuple) {
  return cliJson(runCli([
    'prove', '--lang', '0.4',
    '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`,
    '--relation', relation, '--tuple', tuple, '--json',
  ]), `prove ${relation} ${dir}`);
}

function runCmd(dir, cmd, args, rid) {
  return cliJson(runCli([
    'run', '--lang', '0.4',
    '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`,
    '--command', cmd, '--args', JSON.stringify(args),
    '--execute', '--expected-revision', '0', '--request-id', rid, '--json',
  ]), `run ${cmd} ${dir}`);
}

function assertSummary(dir, expected) {
  const v = validate(dir);
  assert.strictEqual(v.ok, true, `${dir} 0.4 validate 应通过: ${v.code || ''} ${v.message || ''}`);
  const s = v.data.summary;
  assert.strictEqual(s.languageVersion, '0.4', `${dir} languageVersion 应为 0.4`);
  assert.strictEqual(s.rules, expected.rules, `${dir} rules`);
  assert.strictEqual(s.operations, expected.operations, `${dir} operations`);
  assert.strictEqual(s.commands, expected.commands, `${dir} commands`);
  assert.deepStrictEqual(s.tables, expected.tables, `${dir} tables`);
  return s;
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

t('T-62-01/tetris', '俄罗斯方块 0.4 示例：validate 汇总、Piece 查询、drop 提交（Piece.y 0→1）、清行失败（unavailable）', () => {
  assertSummary(G.tetris, { rules: 8, operations: 5, commands: 5, tables: { static: 2, save: 4 } });
  const pieces = query(G.tetris, 'SELECT * FROM Piece ORDER BY id').data.rows;
  assert.deepStrictEqual(pieces, [[1, 'O', 0, 0]], '初始 Piece 应为 (1,O,0,0)');
  const drop = runCmd(G.tetris, 'drop_cmd', { id: 1 }, 't62-tetris-drop');
  assert.strictEqual(drop.ok, true, `drop_cmd 应提交: ${drop.code || ''} ${drop.message || ''}`);
  assert.strictEqual(drop.data.result.status, 'committed');
  const d = drop.data.result.diff;
  const dp = d.find((x) => x.table === 'Piece');
  assert.ok(dp && dp.changed[0] && dp.changed[0].changes[0].column === 'y'
    && dp.changed[0].changes[0].before === 0 && dp.changed[0].changes[0].after === 1, 'drop should change Piece.y 0→1');
  const clear = runCmd(G.tetris, 'clear_cmd', { y: 0 }, 't62-tetris-clear');
  assert.strictEqual(clear.ok, false, '空行 clear_cmd 应失败');
  assert.strictEqual(clear.kind, 'unavailable');
});

t('T-62-02/xiangqi', '中国象棋 0.4 示例：validate 汇总、九宫外将 move 失败（LegalMove false）、九宫内 move 提交（Piece.x 3→4）', () => {
  assertSummary(G.xiangqi, { rules: 6, operations: 2, commands: 2, tables: { static: 2, save: 4 } });
  const bad = prove(G.xiangqi, 'LegalMove', '[1,2,0]');
  assert.strictEqual(bad.ok, true);
  assert.strictEqual(bad.data.proven, false, '将出九宫 LegalMove[1,2,0] 应为 false');
  const move = runCmd(G.xiangqi, 'move_cmd', { id: 1, x2: 4, y2: 0 }, 't62-xiangqi-move');
  assert.strictEqual(move.ok, true, `move_cmd 应提交: ${move.code || ''} ${move.message || ''}`);
  assert.strictEqual(move.data.result.status, 'committed');
  const dp = move.data.result.diff.find((x) => x.table === 'Piece');
  assert.ok(dp && dp.changed[0].changes.some((c) => c.column === 'x' && c.before === 3 && c.after === 4), '应将 Piece.x 3→4');
  const badMove = runCmd(G.xiangqi, 'move_cmd', { id: 1, x2: 2, y2: 0 }, 't62-xiangqi-bad');
  assert.strictEqual(badMove.ok, false);
  assert.strictEqual(badMove.kind, 'unavailable');
});

t('T-62-03/chess', '国际象棋 0.4 示例：validate 汇总、CastleReady 证明、castle 原子改王/车两行、非底线 promote 失败', () => {
  assertSummary(G.chess, { rules: 4, operations: 4, commands: 4, tables: { static: 2, save: 4 } });
  const ready = prove(G.chess, 'CastleReady', '[0]');
  assert.strictEqual(ready.ok, true);
  assert.strictEqual(ready.data.proven, true, 'CastleReady[0] 应为 true');
  const castle = runCmd(G.chess, 'castle_cmd', { side: 0 }, 't62-chess-castle');
  assert.strictEqual(castle.ok, true, `castle_cmd 应提交: ${castle.code || ''} ${castle.message || ''}`);
  assert.strictEqual(castle.data.result.status, 'committed');
  const dp = castle.data.result.diff.find((x) => x.table === 'Piece');
  const changed = dp ? dp.changed || [] : [];
  assert.strictEqual(changed.length, 2, 'castle 应原子改王与车两行');
  const king = changed.find((c) => c.key[0] === 1);
  assert.ok(king && king.changes.some((c) => c.column === 'x' && c.before === 4 && c.after === 6), '王 x 4→6');
  const promote = runCmd(G.chess, 'promote_cmd', { pid: 3, nid: 99 }, 't62-chess-promote');
  assert.strictEqual(promote.ok, false, '兵非底线 promote 应失败');
  assert.strictEqual(promote.kind, 'unavailable');
});

t('T-62-04/doudizhu', '斗地主 0.4 示例：validate 汇总、Pair 证明、本轮出牌提交（Hand 删 [0,1]）、非本轮出牌失败', () => {
  assertSummary(G.doudizhu, { rules: 3, operations: 4, commands: 4, tables: { static: 1, save: 4 } });
  const pair = prove(G.doudizhu, 'Pair', '[0,1,2]');
  assert.strictEqual(pair.ok, true);
  assert.strictEqual(pair.data.proven, true, 'Pair[0,1,2] 应为 true');
  const play = runCmd(G.doudizhu, 'play_cmd', { seat: 0, tid: 1 }, 't62-ddz-play');
  assert.strictEqual(play.ok, true, `play_cmd 应提交: ${play.code || ''} ${play.message || ''}`);
  assert.strictEqual(play.data.result.status, 'committed');
  const dh = play.data.result.diff.find((x) => x.table === 'Hand');
  assert.deepStrictEqual(dh && dh.removed, [[0, 1]], '应删除 Hand(0,1)');
  const bad = runCmd(G.doudizhu, 'play_cmd', { seat: 1, tid: 1 }, 't62-ddz-bad');
  assert.strictEqual(bad.ok, false, '非本轮出牌应失败');
  assert.strictEqual(bad.kind, 'unavailable');
});

t('T-62-05/zhajinhua', '炸金花 0.4 示例：validate 汇总、HandRank 查询、合法加注提交（Stack chips/bet）、超封顶失败', () => {
  assertSummary(G.zhajinhua, { rules: 4, operations: 3, commands: 3, tables: { static: 2, save: 5 } });
  const ranks = query(G.zhajinhua, 'SELECT * FROM HandRank ORDER BY seat, k').data.rows;
  assert.deepStrictEqual(ranks, [[0, 'pair'], [0, 'trips'], [1, 'flush'], [2, 'pair']], 'HandRank 四元组');
  const raise = runCmd(G.zhajinhua, 'raise_cmd', { seat: 0, amount: 30 }, 't62-zjh-raise');
  assert.strictEqual(raise.ok, true, `raise_cmd 应提交: ${raise.code || ''} ${raise.message || ''}`);
  assert.strictEqual(raise.data.result.status, 'committed');
  const ds = raise.data.result.diff.find((x) => x.table === 'Stack');
  assert.ok(ds && ds.changed[0].changes.some((c) => c.column === 'chips' && c.before === 100 && c.after === 70)
    && ds.changed[0].changes.some((c) => c.column === 'bet' && c.before === 0 && c.after === 30), 'chips 100→70 / bet 0→30');
  const bad = runCmd(G.zhajinhua, 'raise_cmd', { seat: 0, amount: 60 }, 't62-zjh-bad');
  assert.strictEqual(bad.ok, false, '超封顶加注应失败');
  assert.strictEqual(bad.kind, 'unavailable');
});

function run() {
  const results = [];
  for (const tc of TESTS) {
    try {
      tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 400) });
    }
  }
  return results;
}

if (require.main === module) {
  const rs = run();
  for (const r of rs) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.id} - ${r.title}${r.ok ? '' : ' :: ' + r.detail}`);
  const bad = rs.filter((r) => !r.ok).length;
  console.log(`t62 total=${rs.length} passed=${rs.length - bad} failed=${bad}`);
  process.exit(bad ? 1 : 0);
}

module.exports = { run };
