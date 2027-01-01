'use strict';

// T-64 CHALK 0.4 示例集（gomoku / blackjack / workshop / darkhand，2027-01-01）。
//   examples-v0.4/{gomoku,blackjack,workshop,darkhand}：带完整中文注释的 0.4 独立示例
//   （棋类 / 牌类计分 / 经营与批量写 E1 / 隐藏信息 VISIBLE WHEN），每个示例同时演示
//   静态表 + 存档表 + 规则 / 视图 / 约束 + 操作 + 命令的完整闭环，零改解释器、零游戏专用关键字。
//   T-64-01 五子棋（gomoku）：validate 汇总 + Winner/Five 查询 + prove Five + place 提交 +
//           占位/越界 unavailable + 0.3 对顶层 MACRO 的版本门控
//   T-64-02 21 点（blackjack）：validate 汇总 + 连抽 Q/5/K 存档链（HandTotal 15→25、Status HIT→BUST）+
//           爆牌后再要牌 unavailable + stand 切 SETTLED + 0.1 对 IF/ELSE IF 的版本门控
//   T-64-03 工坊经营（workshop）：validate 汇总 + produce/buy/sell 多表事务 + ship_all 批量写 E1
//           （3 张订单一次事务 / 一条 diff / 一次 revision）+ 非负守卫 unavailable + StockTotal 汇总
//   T-64-04 暗牌对决（darkhand）：validate 汇总 + draw/reveal/settle 存档链 + VISIBLE WHEN 按
//           --viewer 裁剪（1/2 各 3 行、'*' 4 行）+ 缺 viewer 失败关闭 + 摊牌前 Higher 为空 / 摊牌后 [[2,1]]
//   T-64-05 不变量与记录同步：0 新错误码（104）/ 0 新保留字 / 0 新 Host 方法（21）；
//           examples-v0.4/README.md 列四示例、tests-v0.4/README.md 列 T-64、收集计数 58/58；卷 B 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const EX = {
  gomoku: 'examples-v0.4/gomoku',
  blackjack: 'examples-v0.4/blackjack',
  workshop: 'examples-v0.4/workshop',
  darkhand: 'examples-v0.4/darkhand',
};

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}

function validate(dir, langEnv = '0.4') {
  return cliJson(runCli([
    'validate', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`, '--json',
  ], { lang: langEnv }), `validate ${dir}`);
}

function query(dir, q, extra = []) {
  return cliJson(runCli([
    'query', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`,
    ...extra, '--query', q, '--json',
  ], { lang: '0.4' }), `query ${q}`);
}

function prove(dir, relation, tuple) {
  return cliJson(runCli([
    'prove', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`,
    '--relation', relation, '--tuple', tuple, '--json',
  ], { lang: '0.4' }), `prove ${relation} ${dir}`);
}

// 统一跑 run --execute：opts = { saveIn, saveOut, expectedRevision, requestId }
function runCmd(dir, cmd, args, opts = {}) {
  const argv = ['run', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`,
    '--command', cmd, '--args', JSON.stringify(args)];
  if (opts.saveIn) argv.push('--save-in', opts.saveIn);
  argv.push('--execute');
  if (opts.expectedRevision != null) argv.push('--expected-revision', String(opts.expectedRevision));
  if (opts.requestId) argv.push('--request-id', opts.requestId);
  if (opts.saveOut) argv.push('--save-out', opts.saveOut);
  argv.push('--json');
  return cliJson(runCli(argv, { lang: '0.4' }), `run ${cmd}`);
}

function assertSummary(dir, expected) {
  const v = validate(dir);
  assert.strictEqual(v.ok, true, `${dir} 0.4 validate 应通过: ${v.code || ''} ${v.message || ''}`);
  const s = v.data.summary;
  assert.strictEqual(s.languageVersion, '0.4', `${dir} languageVersion 应为 0.4`);
  assert.strictEqual(s.tables.static, expected.tables.static, `${dir} static tables`);
  assert.strictEqual(s.tables.save, expected.tables.save, `${dir} save tables`);
  assert.strictEqual(s.rules, expected.rules, `${dir} rules`);
  assert.strictEqual(s.operations, expected.operations, `${dir} operations`);
  assert.strictEqual(s.commands, expected.commands, `${dir} commands`);
  if (expected.enums != null) assert.strictEqual(s.enums, expected.enums, `${dir} enums`);
  if (expected.views != null) assert.strictEqual(s.views, expected.views, `${dir} views`);
  if (expected.constraints != null) assert.strictEqual(s.constraints, expected.constraints, `${dir} constraints`);
  assert.deepStrictEqual(s.contentPack, { name: expected.pack, version: 1 }, `${dir} contentPack`);
  return s;
}

function assertUnavailable(res, goal, what) {
  assert.strictEqual(res.ok, false, `${what}: 应失败`);
  assert.strictEqual(res.kind, 'unavailable', `${what}: kind 应为 unavailable`);
  assert.strictEqual(res.data.status, 'unavailable', `${what}: data.status`);
  assert.strictEqual(res.data.failedStage, 'requires', `${what}: failedStage`);
  if (goal) assert.strictEqual(res.data.failedGoal, goal, `${what}: failedGoal`);
}

function diffOf(res, table) {
  return (res.data.result.diff || []).find((d) => d.table === table);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-64-01 五子棋 ----------
t('T-64-01/gomoku', '五子棋 0.4 示例：validate、Winner/Five 查询、prove Five、place 提交、占位/越界 unavailable、0.3 MACRO 门控', () => {
  assertSummary(EX.gomoku, {
    tables: { static: 2, save: 1 }, enums: 1, rules: 2, views: 1, constraints: 0,
    operations: 1, commands: 1, pack: 'gomoku',
  });

  // 内容包：X 在 y=3 横向 (1,3)-(5,3) 五连 → Winner / Five 均为 [["X"]]
  assert.deepStrictEqual(query(EX.gomoku, 'SELECT * FROM Winner').data.rows, [['X']], 'Winner 应为 X');
  assert.deepStrictEqual(query(EX.gomoku, 'SELECT * FROM Five').data.rows, [['X']], 'Five 应为 X');
  assert.deepStrictEqual(query(EX.gomoku, 'SELECT * FROM Five WHERE m = @O').data.rows, [], 'O 未五连');

  const pr = prove(EX.gomoku, 'Five', '["X"]');
  assert.strictEqual(pr.ok, true);
  assert.strictEqual(pr.data.proven, true, 'Five ["X"] 应可证');
  assert.strictEqual(pr.data.proof.kind, 'rule', 'prove 根节点应为规则');

  // 落子 (0,0)：Stone 追加一行，revision 0 → 1
  const place = runCmd(EX.gomoku, 'place', { x: 0, y: 0, m: 'O' }, { expectedRevision: 0, requestId: 't64-gomoku-place' });
  assert.strictEqual(place.ok, true, `place 应提交: ${place.code || ''} ${place.message || ''}`);
  assert.strictEqual(place.data.result.status, 'committed');
  assert.deepStrictEqual(place.data.result.diff, [{ table: 'Stone', added: [[0, 0, 'O']], removed: [], changed: [] }]);
  assert.strictEqual(place.data.result.revisionAfter, 1);

  // 已占位 (1,3)：NOT Filled(x, y) 不满足
  assertUnavailable(runCmd(EX.gomoku, 'place', { x: 1, y: 3, m: 'O' }, { requestId: 't64-gomoku-occ' }),
    'NOT Filled(x, y)', '已占位落子');
  // 越界 (7,0)：MACRO InBoard 展开后的 x < 7 不满足
  assertUnavailable(runCmd(EX.gomoku, 'place', { x: 7, y: 0, m: 'X' }, { requestId: 't64-gomoku-oob' }),
    'x < 7', '越界落子');

  // 0.3 不识别顶层 MACRO → E_PARSE_UNEXPECTED（0.4 示例依赖 S-12）
  const old = validate(EX.gomoku, '0.3');
  assert.strictEqual(old.ok, false, '0.3 应拒绝五子棋示例');
  assert.strictEqual(old.code, 'E_PARSE_UNEXPECTED');
  assert.ok(/MACRO/.test(old.message || ''), `0.3 错误应指向 MACRO: ${old.message}`);
});

// ---------- T-64-02 21 点 ----------
t('T-64-02/blackjack', '21 点 0.4 示例：validate、连抽 Q/5/K（HandTotal 15→25、Status HIT→BUST）、爆牌后要牌 unavailable、stand、0.1 门控', () => {
  assertSummary(EX.blackjack, {
    tables: { static: 1, save: 3 }, enums: 0, rules: 4, views: 1, constraints: 1,
    operations: 2, commands: 2, pack: 'blackjack',
  });

  // 初始空手牌：聚合视图无行（规则/操作读视图，空手牌不产生 Status）
  assert.deepStrictEqual(query(EX.blackjack, 'SELECT * FROM HandTotal').data.rows, []);
  assert.deepStrictEqual(query(EX.blackjack, 'SELECT * FROM Status').data.rows, []);

  const tmp = makeTmpDir('t64-bj');
  try {
    const s1 = `${tmp.rel}/s1.json`;
    const s2 = `${tmp.rel}/s2.json`;
    const s3 = `${tmp.rel}/s3.json`;

    // hit(1,12=Q)：Pile 删牌 + Hand 加牌同一事务
    const h1 = runCmd(EX.blackjack, 'hit', { owner: 1, card: 12 }, { saveOut: s1, expectedRevision: 0, requestId: 't64-bj-hit1' });
    assert.strictEqual(h1.ok, true, `hit(Q) 应提交: ${h1.code || ''} ${h1.message || ''}`);
    assert.deepStrictEqual(h1.data.result.diff, [
      { table: 'Hand', added: [[1, 12]], removed: [], changed: [] },
      { table: 'Pile', added: [], removed: [[12]], changed: [] },
    ], 'hit 应原子删除 Pile 并添加 Hand');

    // hit(1,5)：总点数 15，Status HIT
    const h2 = runCmd(EX.blackjack, 'hit', { owner: 1, card: 5 }, { saveIn: s1, saveOut: s2, requestId: 't64-bj-hit2' });
    assert.strictEqual(h2.ok, true, `hit(5) 应提交: ${h2.code || ''} ${h2.message || ''}`);
    assert.strictEqual(h2.data.result.revisionAfter, 2);
    assert.deepStrictEqual(query(EX.blackjack, 'SELECT * FROM HandTotal ORDER BY owner', ['--save-in', s2]).data.rows, [[1, 15]]);
    assert.deepStrictEqual(query(EX.blackjack, 'SELECT * FROM Status ORDER BY owner', ['--save-in', s2]).data.rows, [[1, 'HIT']]);

    // hit(1,13=K)：总点数 25 → 爆牌 BUST
    const h3 = runCmd(EX.blackjack, 'hit', { owner: 1, card: 13 }, { saveIn: s2, saveOut: s3, requestId: 't64-bj-hit3' });
    assert.strictEqual(h3.ok, true, `hit(K) 应提交: ${h3.code || ''} ${h3.message || ''}`);
    assert.strictEqual(h3.data.result.revisionAfter, 3);
    assert.deepStrictEqual(query(EX.blackjack, 'SELECT * FROM HandTotal ORDER BY owner', ['--save-in', s3]).data.rows, [[1, 25]]);
    assert.deepStrictEqual(query(EX.blackjack, 'SELECT * FROM Status ORDER BY owner', ['--save-in', s3]).data.rows, [[1, 'BUST']]);

    // 爆牌后再要牌：NOT Bust(owner) 不满足
    assertUnavailable(runCmd(EX.blackjack, 'hit', { owner: 1, card: 1 }, { saveIn: s3, requestId: 't64-bj-hit4' }),
      'NOT Bust(owner)', '爆牌后要牌');

    // stand(1)：TableState.phase PLAYING → SETTLED
    const stand = runCmd(EX.blackjack, 'stand', { owner: 1 }, { saveIn: s3, requestId: 't64-bj-stand' });
    assert.strictEqual(stand.ok, true, `stand 应提交: ${stand.code || ''} ${stand.message || ''}`);
    const dt = diffOf(stand, 'TableState');
    assert.ok(dt && dt.changed[0].key[0] === 1
      && dt.changed[0].changes.some((c) => c.column === 'phase' && c.before === 'PLAYING' && c.after === 'SETTLED'),
    'stand 应把 TableState.phase 由 PLAYING 置为 SETTLED');
  } finally {
    removeTmpDir(tmp);
  }

  // 0.1 不支持 IF / ELSE IF 条件糖（0.2 起）→ E_PARSE_EXPECTED
  const old = validate(EX.blackjack, '0.1');
  assert.strictEqual(old.ok, false, '0.1 应拒绝 21 点示例');
  assert.strictEqual(old.code, 'E_PARSE_EXPECTED');
});

// ---------- T-64-03 工坊经营 ----------
t('T-64-03/workshop', '工坊经营 0.4 示例：validate、produce/sell 多表事务、ship_all 批量写 E1（一事务/一条 diff/一次 revision）、守卫与汇总', () => {
  assertSummary(EX.workshop, {
    tables: { static: 2, save: 4 }, enums: 0, rules: 0, views: 1, constraints: 2,
    operations: 4, commands: 4, pack: 'workshop',
  });

  // 新建配方前原料不足：produce(1,2) 需 1 面粉而库存为 0 → unavailable
  assertUnavailable(runCmd(EX.workshop, 'produce', { owner: 1, recipe: 2 }, { requestId: 't64-ws-fail0' }),
    'have_in >= in_amount', '原料不足加工');

  const tmp = makeTmpDir('t64-ws');
  try {
    const w1 = `${tmp.rel}/w1.json`;
    const w2 = `${tmp.rel}/w2.json`;
    const w3 = `${tmp.rel}/w3.json`;
    const w4 = `${tmp.rel}/w4.json`;

    // produce(1,1)：小麦 3→2、面粉 0→1（同一事务改两行）
    const p1 = runCmd(EX.workshop, 'produce', { owner: 1, recipe: 1 }, { saveOut: w1, expectedRevision: 0, requestId: 't64-ws-p1' });
    assert.strictEqual(p1.ok, true, `produce(1) 应提交: ${p1.code || ''} ${p1.message || ''}`);
    const d1 = diffOf(p1, 'Stock');
    assert.ok(d1 && d1.changed.length === 2, 'produce 应一次改库存两行');
    assert.deepStrictEqual(d1.changed.find((c) => c.key[1] === 'wheat').changes, [{ column: 'amount', before: 3, after: 2 }]);
    assert.deepStrictEqual(d1.changed.find((c) => c.key[1] === 'flour').changes, [{ column: 'amount', before: 0, after: 1 }]);

    // produce(1,2)：面粉 1→0、面包 0→2
    const p2 = runCmd(EX.workshop, 'produce', { owner: 1, recipe: 2 }, { saveIn: w1, saveOut: w2, requestId: 't64-ws-p2' });
    assert.strictEqual(p2.ok, true, `produce(2) 应提交: ${p2.code || ''} ${p2.message || ''}`);
    const d2 = diffOf(p2, 'Stock');
    assert.deepStrictEqual(d2.changed.find((c) => c.key[1] === 'flour').changes, [{ column: 'amount', before: 1, after: 0 }]);
    assert.deepStrictEqual(d2.changed.find((c) => c.key[1] === 'bread').changes, [{ column: 'amount', before: 0, after: 2 }]);

    // sell(1,"bread",2)：面包 2→0、钱包 10→26（价格 8 × 2）
    const sell = runCmd(EX.workshop, 'sell', { owner: 1, kind: 'bread', qty: 2 }, { saveIn: w2, saveOut: w3, requestId: 't64-ws-sell' });
    assert.strictEqual(sell.ok, true, `sell 应提交: ${sell.code || ''} ${sell.message || ''}`);
    assert.deepStrictEqual(diffOf(sell, 'Stock').changed.find((c) => c.key[1] === 'bread').changes, [{ column: 'amount', before: 2, after: 0 }]);
    assert.deepStrictEqual(diffOf(sell, 'Wallet').changed[0].changes, [{ column: 'gold', before: 10, after: 26 }]);

    // ship_all(1)：0.4 受限批量写 E1——3 张订单 → 3 条 Shipment，一条 diff、只推进一次 revision（3→4）
    const ship = runCmd(EX.workshop, 'ship_all', { owner: 1 }, { saveIn: w3, saveOut: w4, requestId: 't64-ws-ship' });
    assert.strictEqual(ship.ok, true, `ship_all 应提交: ${ship.code || ''} ${ship.message || ''}`);
    assert.strictEqual(ship.data.result.revisionBefore, 3);
    assert.strictEqual(ship.data.result.revisionAfter, 4, '批量写整批只推进一次 revision');
    assert.strictEqual(ship.data.result.diff.length, 2, '批量写应只产生 Order 与 Shipment 两条表级 diff');
    const orders = [[101, 1, 'bread'], [102, 1, 'bread'], [103, 1, 'flour']];
    assert.deepStrictEqual(diffOf(ship, 'Order').removed, orders, '3 张订单应在同一批中被删除');
    assert.deepStrictEqual(diffOf(ship, 'Shipment').added, orders, '3 条发货记录应在同一批中添加');

    // 发货后库存汇总：bread 0 / flour 0 / wheat 2
    assert.deepStrictEqual(query(EX.workshop, 'SELECT * FROM StockTotal ORDER BY kind', ['--save-in', w4]).data.rows,
      [['bread', 0], ['flour', 0], ['wheat', 2]]);

    // buy(1,"bread",99)：金币不足 → 守卫不满足（状态不变）
    assertUnavailable(runCmd(EX.workshop, 'buy', { owner: 1, kind: 'bread', qty: 99 }, { saveIn: w4, requestId: 't64-ws-buy' }),
      'gold >= (price * qty)', '金币不足购买');
  } finally {
    removeTmpDir(tmp);
  }
});

// ---------- T-64-04 暗牌对决 ----------
t('T-64-04/darkhand', '暗牌对决 0.4 示例：validate、VISIBLE WHEN 视角裁剪（1/2 各 3 行、* 4 行）、缺 viewer 失败关闭、摊牌前 Higher 为空 / 摊牌后 [[2,1]]、settle', () => {
  assertSummary(EX.darkhand, {
    tables: { static: 2, save: 2 }, enums: 0, rules: 2, views: 0, constraints: 1,
    operations: 4, commands: 4, pack: 'darkhand',
  });

  // 发牌前：4 张牌都在牌堆（owner=0）→ 任意视角可见 4 行
  assert.strictEqual(query(EX.darkhand, 'SELECT * FROM CardState ORDER BY card', ['--viewer', '1']).data.rowCount, 4);

  const tmp = makeTmpDir('t64-dh');
  try {
    const d1 = `${tmp.rel}/d1.json`;
    const d2 = `${tmp.rel}/d2.json`;
    const d3 = `${tmp.rel}/d3.json`;
    const d4 = `${tmp.rel}/d4.json`;
    const d5 = `${tmp.rel}/d5.json`;
    const d6 = `${tmp.rel}/d6.json`;

    // draw(1,2)：牌 2 归玩家 1 且保持暗牌；draw(2,3)：牌 3 归玩家 2
    const dr1 = runCmd(EX.darkhand, 'draw', { player: 1, card: 2 }, { saveOut: d1, expectedRevision: 0, requestId: 't64-dh-draw1' });
    assert.strictEqual(dr1.ok, true, `draw(1,2) 应提交: ${dr1.code || ''} ${dr1.message || ''}`);
    assert.deepStrictEqual(diffOf(dr1, 'CardState').changed[0].changes, [{ column: 'owner', before: 0, after: 1 }]);
    const dr2 = runCmd(EX.darkhand, 'draw', { player: 2, card: 3 }, { saveIn: d1, saveOut: d2, requestId: 't64-dh-draw2' });
    assert.strictEqual(dr2.ok, true, `draw(2,3) 应提交: ${dr2.code || ''} ${dr2.message || ''}`);
    assert.strictEqual(dr2.data.result.revisionAfter, 2);

    // 视角裁剪：玩家 1 见牌堆 1/4 + 自己的牌 2；玩家 2 见牌堆 1/4 + 自己的牌 3；裁判 '*' 见 4 行
    assert.deepStrictEqual(query(EX.darkhand, 'SELECT * FROM CardState ORDER BY card', ['--viewer', '1', '--save-in', d2]).data.rows,
      [[1, 0, false], [2, 1, false], [4, 0, false]], 'viewer 1 只应见堆牌与自己手牌');
    assert.deepStrictEqual(query(EX.darkhand, 'SELECT * FROM CardState ORDER BY card', ['--viewer', '2', '--save-in', d2]).data.rows,
      [[1, 0, false], [3, 2, false], [4, 0, false]], 'viewer 2 只应见堆牌与自己手牌');
    assert.deepStrictEqual(query(EX.darkhand, 'SELECT * FROM CardState ORDER BY card', ['--viewer', '*', '--save-in', d2]).data.rows,
      [[1, 0, false], [2, 1, false], [3, 2, false], [4, 0, false]], '裁判视角应见全部 4 行');

    // 缺 --viewer：模型声明了 VISIBLE WHEN → 失败关闭（不给全量）
    const noViewer = query(EX.darkhand, 'SELECT * FROM CardState', ['--save-in', d2]);
    assert.strictEqual(noViewer.ok, false, '缺 viewer 应报错而非返回全量');
    assert.strictEqual(noViewer.code, 'E_ARG_MISSING');
    assert.strictEqual(noViewer.data && noViewer.data.rows, undefined, '失败关闭不得附带行数据');

    // 摊牌前：玩家 1 视角下对手暗牌被裁剪 → Higher 规则为空（不泄露）
    assert.deepStrictEqual(query(EX.darkhand, 'SELECT * FROM Higher', ['--viewer', '1', '--save-in', d2]).data.rows,
      [], '摊牌前 Higher 应为空');

    // 同一玩家再抽牌：NOT HasCard(player) 不满足
    assertUnavailable(runCmd(EX.darkhand, 'draw', { player: 1, card: 1 }, { saveIn: d2, requestId: 't64-dh-draw3' }),
      'NOT HasCard(player)', '重复抽牌');

    // start_show：Round.phase DEAL → SHOW
    const show = runCmd(EX.darkhand, 'start_show', {}, { saveIn: d2, saveOut: d3, requestId: 't64-dh-show' });
    assert.strictEqual(show.ok, true, `start_show 应提交: ${show.code || ''} ${show.message || ''}`);
    assert.deepStrictEqual(diffOf(show, 'Round').changed[0].changes, [{ column: 'phase', before: 'DEAL', after: 'SHOW' }]);

    // reveal(1,2)：牌 2 faceup false→true；此时 viewer 2 可见 4 行（含甲摊亮的牌 2）
    const rv1 = runCmd(EX.darkhand, 'reveal', { player: 1, card: 2 }, { saveIn: d3, saveOut: d4, requestId: 't64-dh-rev1' });
    assert.strictEqual(rv1.ok, true, `reveal(1,2) 应提交: ${rv1.code || ''} ${rv1.message || ''}`);
    assert.deepStrictEqual(diffOf(rv1, 'CardState').changed[0].changes, [{ column: 'faceup', before: false, after: true }]);
    assert.deepStrictEqual(query(EX.darkhand, 'SELECT * FROM CardState ORDER BY card', ['--viewer', '2', '--save-in', d4]).data.rows,
      [[1, 0, false], [2, 1, true], [3, 2, false], [4, 0, false]], '摊亮后对方视角可见该牌');

    // reveal(2,3)：双方都摊亮 → viewer 1 的 Higher 判定 [[2,1]]（9 点 > 7 点）
    const rv2 = runCmd(EX.darkhand, 'reveal', { player: 2, card: 3 }, { saveIn: d4, saveOut: d5, requestId: 't64-dh-rev2' });
    assert.strictEqual(rv2.ok, true, `reveal(2,3) 应提交: ${rv2.code || ''} ${rv2.message || ''}`);
    assert.deepStrictEqual(query(EX.darkhand, 'SELECT * FROM Higher', ['--viewer', '1', '--save-in', d5]).data.rows,
      [[2, 1]], '摊牌后 Higher 应为 [[2,1]]');

    // settle：Round.phase SHOW → END；之后 reveal 因阶段不再是 SHOW 而不可用
    const settle = runCmd(EX.darkhand, 'settle', {}, { saveIn: d5, saveOut: d6, requestId: 't64-dh-settle' });
    assert.strictEqual(settle.ok, true, `settle 应提交: ${settle.code || ''} ${settle.message || ''}`);
    assert.deepStrictEqual(diffOf(settle, 'Round').changed[0].changes, [{ column: 'phase', before: 'SHOW', after: 'END' }]);
    assertUnavailable(runCmd(EX.darkhand, 'reveal', { player: 1, card: 2 }, { saveIn: d6, requestId: 't64-dh-rev3' }),
      'Round(1, "SHOW")', '终局后再摊牌');
  } finally {
    removeTmpDir(tmp);
  }
});

// ---------- T-64-05 不变量与记录同步 ----------
t('T-64-05/invariants-docs', '不变量（104 错误码 / 0.4 保留字 / 21 Host 方法）与示例集/测试 README 同步；卷 B 逐字相等', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法应仍为 21');
  const codes = read('docs/ERROR-CODES.md').split(/\r?\n/).filter((l) => /^\| `E_[A-Z0-9_]+` \|/.test(l));
  assert.strictEqual(codes.length, 104, '错误码应仍为 104 条');
  lang.reset(); lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字不新增');
  lang.reset();

  // examples-v0.4/README.md：列出四个新示例与关键入口（保持 T-60-05 依赖词）
  const exReadme = read('examples-v0.4/README.md');
  for (const s of ['gomoku', 'blackjack', 'workshop', 'darkhand', 'T-64', 'minesweeper', 'tictactoe', '--lang 0.4', '../../lib']) {
    assert.ok(exReadme.includes(s), `examples-v0.4/README.md 应含 ${s}`);
  }
  // 四个示例文件成对在位（system.chalk + content.chalkc）
  for (const dir of Object.values(EX)) {
    assert.ok(fs.existsSync(path.join(ROOT, dir, 'system.chalk')), `${dir}/system.chalk 应存在`);
    assert.ok(fs.existsSync(path.join(ROOT, dir, 'content.chalkc')), `${dir}/content.chalkc 应存在`);
  }

  // tests-v0.4/README.md：T-64 段与 58/58 计数
  const tReadme = read('tests-v0.4/README.md');
  assert.ok(tReadme.includes('T-64'), 'tests-v0.4/README.md 应列 T-64');
  assert.ok(/58\/58/.test(tReadme), 'tests-v0.4/README.md 应更新 0.4 套件计数 58/58');
  assert.ok(tReadme.includes('T-63-10/dual-era'), 'tests-v0.4/README.md 应保留 T-63 段');

  // 0.4 规范卷 B 仍与 v0.3 逐字相等
  const norm = (s) => s.replace(/\r\n/g, '\n');
  const specN = norm(read('docs/spec/CHALK-SPEC-v0.4.md'));
  const v03N = norm(read('docs/spec/CHALK-SPEC-v0.3.md'));
  const B = '<!-- BEGIN SPEC-V0.3 VERBATIM -->';
  const E = '<!-- END SPEC-V0.3 VERBATIM -->';
  const i0 = specN.indexOf(B + '\n');
  const i1 = specN.indexOf('\n' + E, i0);
  const body = specN.slice(i0 + B.length + 1, i1 + 1);
  assert.strictEqual(body, v03N, '0.4 卷 B 必须与 CHALK-SPEC-v0.3.md 逐字相等');
});

function run() {
  const results = [];
  for (const tc of TESTS) {
    lang.reset();
    try {
      tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 400) });
    } finally {
      lang.reset();
    }
  }
  return results;
}

if (require.main === module) {
  const rs = run();
  for (const r of rs) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.id} - ${r.title}${r.ok ? '' : ' :: ' + r.detail}`);
  const bad = rs.filter((r) => !r.ok).length;
  console.log(`t64 total=${rs.length} passed=${rs.length - bad} failed=${bad}`);
  process.exit(bad ? 1 : 0);
}

module.exports = { run };
