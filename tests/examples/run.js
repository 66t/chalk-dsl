#!/usr/bin/env node
'use strict';

// R5-2 跨类型回归测试：examples/card（卡牌）、examples/mud（DRPG 探索）、
// examples/pokemon（属性成长）、examples/dnd（TRPG 检定/状态）四个示例均以冻结后的
// CHALK 语法改写，跑在同一解释器 + Host API 上（R5 功能冻结，不改引擎）。
// 运行：node tests/examples/run.js

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const src = (...p) => path.join(ROOT, 'src', ...p);

const { createHost } = require(src('host', 'api.js'));

const TMP_REL = `tests/.tmp-examples-${process.pid}`;
const TMP_ABS = path.join(ROOT, TMP_REL);
fs.mkdirSync(TMP_ABS, { recursive: true });

let passed = 0;
let failed = 0;
const failures = [];
let seq = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok ${passed + failed} - ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e });
    console.log(`FAIL ${passed + failed} - ${name}`);
    console.log(`    ${e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n    ') : e}`);
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}
function assertUnavailable(env, failedGoal, msg) {
  assert(env && env.ok === false, `${msg || 'expected unavailable'}: got ok=${env && env.ok}`);
  assertEq(env.kind, 'unavailable', `${msg || 'unavailable'} kind`);
  if (failedGoal) {
    assert(env.data && env.data.failedGoal === failedGoal, `${msg || 'unavailable'} failedGoal=${env.data && env.data.failedGoal} 期望 ${failedGoal}`);
  }
  return env;
}
function hostOk(env, msg) {
  assert(env && env.ok === true, `${msg || 'expected Host ok'}: got ${env && env.code} ${env && env.message}`);
  return env;
}
function hostErrCode(env, code, msg) {
  assert(env && env.ok === false, `${msg || 'expected Host error'} (got ok=${env && env.ok})`);
  assertEq(env.code, code, `${msg || 'Host error code'}: ${env.message}`);
  return env;
}

function newHost() {
  return createHost({ rootDir: ROOT, allowWrite: true });
}

function writeTmp(name, content) {
  const rel = `${TMP_REL}/${name}`;
  fs.writeFileSync(path.join(ROOT, rel), content, 'utf8');
  return rel;
}

/** 以真实示例路径打开工作区（contentFile 可替换为同目录夹具）。 */
function openCase(host, caseName, contentFile, extra = {}) {
  return hostOk(host.invoke('workspace.open', Object.assign({
    systemPaths: [`examples/${caseName}/system.chalk`],
    contentPaths: [`examples/${caseName}/${contentFile}`],
  }, extra)));
}

/** 用示例的系统文件 + 临时内容包打开工作区。 */
function openWithContent(host, caseName, contentText, extra = {}) {
  const n = ++seq;
  const cp = writeTmp(`c${n}.chalkc`, contentText);
  return hostOk(host.invoke('workspace.open', Object.assign({
    systemPaths: [`examples/${caseName}/system.chalk`],
    contentPaths: [cp],
  }, extra)));
}

function closeWs(host, wsId) {
  if (wsId) host.invoke('workspace.close', { workspaceId: wsId });
}

function query(host, ws, text) {
  return hostOk(host.invoke('query.run', { workspaceId: ws, query: text })).data.rows;
}

function rows(host, ws, table) {
  return hostOk(host.invoke('table.read', { workspaceId: ws, name: table })).data.rows;
}

function execute(host, ws, command, args, expectedRevision, requestId) {
  return host.invoke('command.execute', {
    workspaceId: ws, command, args, expectedRevision, requestId,
  });
}

function saveAndReplay(host, ws, expectedRevision, requestId, saveName) {
  const savePath = `tests/.tmp-examples-${process.pid}/${saveName}`;
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision, requestId, savePath }));
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, savePath), 'utf8'));
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  return { raw, rp, savePath };
}

// ============================================================================
// 1. examples/card（卡牌对决）
// ============================================================================

test('R5-2 card: 手牌/费用/出牌/回费/胜利锁定（数据列表达相态）', () => {
  const host = newHost();
  const ws = openCase(host, 'card', 'duel.chalkc').data.workspaceId;
  assertEq(query(host, ws, 'SELECT cards FROM HandSize'), [[3]], '视图 HandSize 手牌张数');
  assertEq(query(host, ws, 'SELECT duel, card FROM Playable ORDER BY card'), [[1, 1], [1, 2], [1, 3]], '初始 Playable');
  assertEq(query(host, ws, 'SELECT duel FROM EnemyDown'), [], '初始未分胜负');

  let r = hostOk(execute(host, ws, 'play', { duel: 1, card: 1 }, 0, 'card-1'));
  assertEq(r.revision, 1);
  assertEq(rows(host, ws, 'DuelState'), [[1, 2, 10, 1]], 'Strike 后：mana 3→2, enemy_hp 14→10');
  assertEq(rows(host, ws, 'Hand'), [[2], [3]], 'Strike 离手');
  assertEq(query(host, ws, 'SELECT cards FROM HandSize'), [[2]]);

  r = hostOk(execute(host, ws, 'play', { duel: 1, card: 2 }, 1, 'card-2'));
  assertEq(r.revision, 2);
  assertEq(rows(host, ws, 'DuelState'), [[1, 0, 9, 1]], 'Guard 后：mana 2→0, enemy_hp 10→9');

  // 费用不足：Fireball(cost 3) 在 mana 0 时不可出牌，零状态变化
  const poor = assertUnavailable(execute(host, ws, 'play', { duel: 1, card: 3 }, 2, 'card-3'), 'Playable(duel, card)', '费用不足');
  assertEq(poor.revision, 2);
  assertEq(rows(host, ws, 'DuelState'), [[1, 0, 9, 1]]);

  // 回合结束：回费到 RuleConfig.mana_refill=3，turn+1
  r = hostOk(execute(host, ws, 'end_turn', { duel: 1 }, 2, 'card-4'));
  assertEq(r.revision, 3);
  assertEq(rows(host, ws, 'DuelState'), [[1, 3, 9, 2]]);

  // 同回合内出 Fireball(3 费, 9 伤)：enemy_hp 9→0，EnemyDown 派生
  r = hostOk(execute(host, ws, 'play', { duel: 1, card: 3 }, 3, 'card-5'));
  assertEq(r.revision, 4);
  assertEq(rows(host, ws, 'DuelState'), [[1, 0, 0, 2]]);
  assertEq(rows(host, ws, 'Hand'), [], '手牌打空');
  assertEq(query(host, ws, 'SELECT cards FROM HandSize'), [[0]]);
  assertEq(query(host, ws, 'SELECT duel FROM EnemyDown'), [[1]], '敌方 HP 归零 → EnemyDown');

  // 胜负已分：end_turn / play 均不可用（不设内置 PHASE，由数据列 + 规则锁定）
  const over1 = assertUnavailable(execute(host, ws, 'end_turn', { duel: 1 }, 4, 'card-6'), 'enemy_hp > 0', '结束后不可再结束回合');
  assertEq(over1.revision, 4);
  const over2 = assertUnavailable(execute(host, ws, 'play', { duel: 1, card: 1 }, 4, 'card-7'), 'Playable(duel, card)', '结束后不可再出牌');
  assertEq(over2.revision, 4);

  // 存档 + 重放（4 步提交；无 RNG）
  const { raw, rp } = saveAndReplay(host, ws, 4, 'card-save', 'card.save.json');
  assertEq(raw.revision, 4);
  assertEq(raw.actionLog.length, 4);
  assertEq(raw.rng, { seed: 0, state: 0 });
  assertEq(rp.data.steps, 4);
  assertEq(rp.data.revision, 4);
  assertEq(rp.data.verified.factsPerStep, true, 'card 重放逐事实一致');
  closeWs(host, ws);
});

test('R5-2 card: 溢出伤害触发 EnemyHpNonNegative 整体回滚（不截断）', () => {
  const host = newHost();
  const ws = openWithContent(host, 'card', `CONTENT PACK "card-duel" VERSION 1;
Card: (1, "Strike", 1, 4), (2, "Guard", 2, 1), (3, "Fireball", 3, 9);
RuleConfig: (1, 3);
Hand: (3);
DuelState: (1, 3, 5, 1);
`).data.workspaceId;
  const res = execute(host, ws, 'play', { duel: 1, card: 3 }, 0, 'card-over');
  hostErrCode(res, 'E_INVARIANT', 'Fireball 9 伤打 5 HP → 溢出');
  assertEq(res.data.constraint, 'EnemyHpNonNegative');
  assertEq(res.revision, 0);
  assertEq(rows(host, ws, 'DuelState'), [[1, 3, 5, 1]], '回滚后 DuelState 不变');
  assertEq(rows(host, ws, 'Hand'), [[3]], '回滚后手牌不变');
  const { raw, rp } = saveAndReplay(host, ws, 0, 'card-over-save', 'card-over.save.json');
  assertEq(raw.actionLog.length, 0, '失败操作不写日志');
  assertEq(rp.data.steps, 0, '零步存档重放');
  assertEq(rp.data.revision, 0);
  closeWs(host, ws);
});

// ============================================================================
// 2. examples/mud（DRPG 探索）
// ============================================================================

test('R5-2 mud: 房间图 / 递归可达（含环）/ 门锁派生判定', () => {
  const host = newHost();
  const ws = openCase(host, 'mud', 'world.chalkc').data.workspaceId;
  assertEq(query(host, ws, 'SELECT dir FROM CanGo WHERE who = 1 ORDER BY dir'), [['north']], '初始仅 north 可走（west 被锁）');
  assertEq(query(host, ws, 'SELECT who, room FROM LockedFor'), [[1, 4]], '初始只对 Cellar 上锁');
  // 正向递归 Reachable：图有环（1→4→1、1↔2），故可达含自身；全体 4×4 可达
  assertEq(query(host, ws, 'SELECT dst FROM Reachable WHERE src = 1 ORDER BY dst'), [[1], [2], [3], [4]], 'Hall 结构可达');
  const all = query(host, ws, 'SELECT src, dst FROM Reachable ORDER BY src, dst');
  assertEq(all.length, 16, '4 房间两两可达（含环导致自可达）');
  assertEq(query(host, ws, 'SELECT COUNT(*) AS n FROM Reachable'), [[16]], '聚合查询 COUNT');
  closeWs(host, ws);
});

test('R5-2 mud: 移动 / 拾取钥匙 / 开锁链 + 失败分支 + 存档重放', () => {
  const host = newHost();
  const ws = openCase(host, 'mud', 'world.chalkc').data.workspaceId;

  const blocked = assertUnavailable(execute(host, ws, 'move', { who: 1, dir: 'west' }, 0, 'mud-1'), 'NOT LockedFor(who, next)', '无钥匙进 Cellar');
  assertEq(blocked.revision, 0);
  assertEq(rows(host, ws, 'At'), [[1, 1]]);

  let r = hostOk(execute(host, ws, 'move', { who: 1, dir: 'north' }, 0, 'mud-2'));
  assertEq(r.revision, 1);
  assertEq(rows(host, ws, 'At'), [[1, 2]], 'Hall → Garden');

  r = hostOk(execute(host, ws, 'take', { who: 1, item: 101 }, 1, 'mud-3'));
  assertEq(r.revision, 2);
  assertEq(rows(host, ws, 'ItemAt'), [], '钥匙离开 Garden');
  assertEq(rows(host, ws, 'Carries'), [[1, 101]]);
  assertEq(query(host, ws, 'SELECT who, room FROM LockedFor'), [], '持钥匙后不再上锁');

  r = hostOk(execute(host, ws, 'move', { who: 1, dir: 'south' }, 2, 'mud-4'));
  assertEq(r.revision, 3);
  assertEq(query(host, ws, 'SELECT dir FROM CanGo WHERE who = 1 ORDER BY dir'), [['north'], ['west']], '持钥匙后 Hall 可走 north/west');

  r = hostOk(execute(host, ws, 'move', { who: 1, dir: 'west' }, 3, 'mud-5'));
  assertEq(r.revision, 4);
  assertEq(rows(host, ws, 'At'), [[1, 4]], '进入 Cellar');
  assertEq(query(host, ws, 'SELECT dir FROM CanGo WHERE who = 1 ORDER BY dir'), [['east']], 'Cellar 只有 east 出口');

  const noExit = assertUnavailable(execute(host, ws, 'move', { who: 1, dir: 'north' }, 4, 'mud-6'), 'Exit(room, dir, next)', 'Cellar 无 north 出口');
  assertEq(noExit.revision, 4);
  const noItem = assertUnavailable(execute(host, ws, 'take', { who: 1, item: 101 }, 4, 'mud-7'), 'ItemAt(item, room)', '钥匙已不在房间');
  assertEq(noItem.revision, 4);

  r = hostOk(execute(host, ws, 'move', { who: 1, dir: 'east' }, 4, 'mud-8'));
  assertEq(r.revision, 5);
  assertEq(rows(host, ws, 'At'), [[1, 1]], 'Cellar → Hall');

  const { raw, rp } = saveAndReplay(host, ws, 5, 'mud-save', 'mud.save.json');
  assertEq(raw.actionLog.length, 5);
  assertEq(rp.data.steps, 5);
  assertEq(rp.data.verified.factsPerStep, true, 'mud 重放逐事实一致');
  closeWs(host, ws);
});

test('R5-2 mud: AtKnownRoom 约束拒绝引用未知房间的内容包', () => {
  const host = newHost();
  const cp = writeTmp('mud-bad.chalkc', `CONTENT PACK "mud-demo" VERSION 1;
Room: (1, "Hall");
Exit: (1, "north", 2);
Lock: ;
Item: ;
ItemAt: ;
At: (1, 99);
Carries: ;
`);
  const env = host.invoke('workspace.open', {
    systemPaths: ['examples/mud/system.chalk'],
    contentPaths: [cp],
  });
  hostErrCode(env, 'E_CONTENT_INVARIANT', 'At(1, 99) 违反 AtKnownRoom');
});

// ============================================================================
// 3. examples/pokemon（属性克制 / 成长）
// ============================================================================

test('R5-2 pokemon: 能力值/克制/伤害派生矩阵（三分支：正常、免疫 0、保底 1）', () => {
  const host = newHost();
  const ws = openCase(host, 'pokemon', 'kanto.chalkc').data.workspaceId;
  assertEq(query(host, ws, 'SELECT monster, atk FROM Attack ORDER BY monster'), [[1, 70], [2, 63]], 'Attack = base_atk + level');
  assertEq(query(host, ws, 'SELECT monster, def FROM Defense ORDER BY monster'), [[1, 55], [2, 80]], 'Defense = base_def + level');
  assertEq(query(host, ws, 'SELECT monster, max_hp FROM MaxHp ORDER BY monster'), [[1, 65], [2, 80]], 'MaxHp = base_hp + level*2');

  // 克制表生效：电→水 200%，电→地 0%，水→水 50%，地→电 200%
  assertEq(query(host, ws, 'SELECT move, defender, pct FROM Effect ORDER BY move, defender'), [
    [10, 1, 50], [10, 2, 200],
    [11, 1, 100], [11, 2, 50],
    [12, 1, 200], [12, 2, 100],
  ], 'Effect 派生');

  // 12 组 (attacker, defender, move) 伤害矩阵（确定性，无随机）
  assertEq(query(host, ws, 'SELECT attacker, defender, move, dmg FROM Damage ORDER BY attacker, defender, move'), [
    [1, 1, 10, 28], [1, 1, 11, 25], [1, 1, 12, 70],
    [1, 2, 10, 78], [1, 2, 11, 8], [1, 2, 12, 24],
    [2, 1, 10, 25], [2, 1, 11, 22], [2, 1, 12, 62],
    [2, 2, 10, 70], [2, 2, 11, 7], [2, 2, 12, 21],
  ], 'Damage 矩阵');
  closeWs(host, ws);

  // 三分支边界：极小攻击力使 raw<=0 —— 免疫(pct=0) → 0 伤；非免疫 → 保底 1 伤
  const ws2 = openWithContent(host, 'pokemon', `CONTENT PACK "kanto" VERSION 1;
Species: (1, "Pikachu", @electric, 55, 40, 35, 120), (2, "Raichu", @electric, 90, 80, 60, 180), (3, "Squirtle", @water, 48, 65, 50, 100), (4, "Sandshrew", @ground, 40, 50, 40, 80), (5, "Wimp", @water, 0, 0, 5, 10);
Move: (10, "Thunderbolt", @electric, 90, 15), (11, "Water Gun", @water, 40, 25), (12, "Mud Shot", @ground, 55, 15), (13, "Spark", @electric, 1, 5);
TypeChart: (@electric, @electric, 50), (@electric, @water, 200), (@electric, @ground, 0), (@water, @electric, 100), (@water, @water, 50), (@water, @ground, 200), (@ground, @electric, 200), (@ground, @water, 100), (@ground, @ground, 100);
LevelCurve: (1, 10), (15, 100), (16, 150), (17, 200);
Evolve: ;
Monster: (1, 1, 15, 0, 65), (2, 3, 15, 0, 80), (3, 4, 15, 0, 70), (4, 5, 1, 0, 5);
Knows: (1, 10, 15), (2, 11, 25), (4, 13, 5);
Defeated: ;
`).data.workspaceId;
  assertEq(query(host, ws2, 'SELECT defender, dmg FROM Damage WHERE attacker = 4 AND move = 13 ORDER BY defender'), [
    [1, 1], [2, 1], [3, 0], [4, 1],
  ], 'Wimp(4) 的 Spark(13)：三号沙鼠(地面)免疫 0；其余保底 1');
  closeWs(host, ws2);
});

test('R5-2 pokemon: 战斗→溢出回滚 / 击杀→经验→升级→进化全链 + 存档重放', () => {
  const host = newHost();
  // 主内容：Squirtle 80 HP；Thunderbolt 78 伤 → 首击 80→2；再击溢出触发 HpNonNegative 回滚
  const ws = openCase(host, 'pokemon', 'kanto.chalkc').data.workspaceId;
  let r = hostOk(execute(host, ws, 'use_move', { attacker: 1, defender: 2, move: 10 }, 0, 'pk-1'));
  assertEq(r.revision, 1);
  assertEq(rows(host, ws, 'Monster'), [[1, 1, 15, 0, 65], [2, 3, 15, 0, 2]], 'Thunderbolt 80→2');
  assertEq(rows(host, ws, 'Knows'), [[1, 10, 14], [2, 11, 25]], 'PP 15→14');

  const over = execute(host, ws, 'use_move', { attacker: 1, defender: 2, move: 10 }, 1, 'pk-2');
  hostErrCode(over, 'E_INVARIANT', '第二击溢出');
  assertEq(over.data.constraint, 'HpNonNegative');
  assertEq(over.revision, 1);
  assertEq(rows(host, ws, 'Monster'), [[1, 1, 15, 0, 65], [2, 3, 15, 0, 2]], '回滚后 HP 不变');
  assertEq(rows(host, ws, 'Knows'), [[1, 10, 14], [2, 11, 25]], '回滚后 PP 不变');

  const noExp = assertUnavailable(execute(host, ws, 'award_exp', { attacker: 1, defender: 2 }, 1, 'pk-3'), 'Monster(defender, defender_species, _, _, 0)', '未击倒不可发经验');
  assertEq(noExp.revision, 1);
  const noLvl = assertUnavailable(execute(host, ws, 'level_up', { monster: 1 }, 1, 'pk-4'), 'CanLevelUp(monster)', '经验不足不可升级');
  assertEq(noLvl.revision, 1);
  const noEvo = assertUnavailable(execute(host, ws, 'evolve', { monster: 1 }, 1, 'pk-5'), 'CanEvolve(monster)', '等级不足不可进化');
  assertEq(noEvo.revision, 1);
  assertEq(query(host, ws, 'SELECT monster FROM CanLevelUp'), []);
  assertEq(query(host, ws, 'SELECT monster FROM CanEvolve'), []);
  saveAndReplay(host, ws, 1, 'pk-save', 'pokemon.save.json');
  closeWs(host, ws);

  // 击杀夹具：Squirtle 78 HP 恰好被 Thunderbolt 击倒
  const ws2 = openCase(host, 'pokemon', 'kanto-finish.chalkc').data.workspaceId;
  hostOk(execute(host, ws2, 'use_move', { attacker: 1, defender: 2, move: 10 }, 0, 'pkf-1'));
  assertEq(rows(host, ws2, 'Monster'), [[1, 1, 15, 0, 65], [2, 3, 15, 0, 0]], '78→0 恰好击倒');

  r = hostOk(execute(host, ws2, 'award_exp', { attacker: 1, defender: 2 }, 1, 'pkf-2'));
  assertEq(r.revision, 2);
  assertEq(rows(host, ws2, 'Monster'), [[1, 1, 15, 100, 65], [2, 3, 15, 0, 0]], 'exp 0→100（Squirtle exp_yield）');
  assertEq(rows(host, ws2, 'Defeated'), [[1, 2]]);

  const dupExp = assertUnavailable(execute(host, ws2, 'award_exp', { attacker: 1, defender: 2 }, 2, 'pkf-3'), 'NOT Defeated(attacker, defender)', '同一目标不可重复发经验');
  assertEq(dupExp.revision, 2);

  r = hostOk(execute(host, ws2, 'level_up', { monster: 1 }, 2, 'pkf-4'));
  assertEq(r.revision, 3);
  assertEq(rows(host, ws2, 'Monster'), [[1, 1, 16, 0, 67], [2, 3, 15, 0, 0]], '升级：level 16, exp 100→0, hp 65→67（MaxHp 65→67）');
  assertEq(query(host, ws2, 'SELECT monster, max_hp FROM MaxHp ORDER BY monster'), [[1, 67], [2, 80]]);

  r = hostOk(execute(host, ws2, 'evolve', { monster: 1 }, 3, 'pkf-5'));
  assertEq(r.revision, 4);
  assertEq(rows(host, ws2, 'Monster'), [[1, 2, 16, 0, 67], [2, 3, 15, 0, 0]], '进化：species 1→2（Raichu）');
  assertEq(query(host, ws2, 'SELECT monster, max_hp FROM MaxHp ORDER BY monster'), [[1, 92], [2, 80]], '进化后 MaxHp 60+32=92，hp 67 ≤ 92');

  const lvl2 = assertUnavailable(execute(host, ws2, 'level_up', { monster: 1 }, 4, 'pkf-6'), 'CanLevelUp(monster)', 'exp 0 不足升 17 级');
  assertEq(lvl2.revision, 4);

  const { raw, rp } = saveAndReplay(host, ws2, 4, 'pkf-save', 'pokemon-finish.save.json');
  assertEq(raw.actionLog.length, 4);
  assertEq(rp.data.steps, 4);
  assertEq(rp.data.verified.factsPerStep, true, 'pokemon 重放逐事实一致');
  closeWs(host, ws2);
});

test('R5-2 pokemon: PP 归零与未学招式不可用', () => {
  const host = newHost();
  const ws = openWithContent(host, 'pokemon', `CONTENT PACK "kanto" VERSION 1;
Species: (1, "Pikachu", @electric, 55, 40, 35, 120), (2, "Raichu", @electric, 90, 80, 60, 180), (3, "Squirtle", @water, 48, 65, 50, 100);
Move: (10, "Thunderbolt", @electric, 90, 15), (11, "Water Gun", @water, 40, 25), (12, "Mud Shot", @ground, 55, 15);
TypeChart: (@electric, @electric, 50), (@electric, @water, 200), (@electric, @ground, 0), (@water, @electric, 100), (@water, @water, 50), (@water, @ground, 200), (@ground, @electric, 200), (@ground, @water, 100), (@ground, @ground, 100);
LevelCurve: (15, 100), (16, 150), (17, 200);
Evolve: (1, 2, 16);
Monster: (1, 1, 15, 0, 65), (2, 3, 15, 0, 80);
Knows: (1, 10, 0), (2, 11, 25);
Defeated: ;
`).data.workspaceId;
  const noPp = assertUnavailable(execute(host, ws, 'use_move', { attacker: 1, defender: 2, move: 10 }, 0, 'pkpp-1'), 'pp > 0', 'PP=0 不可用');
  assertEq(noPp.revision, 0);
  const notKnown = assertUnavailable(execute(host, ws, 'use_move', { attacker: 1, defender: 2, move: 11 }, 0, 'pkpp-2'), 'Knows(attacker, move, pp)', '未学招式不可用');
  assertEq(notKnown.revision, 0);
  assertEq(rows(host, ws, 'Monster'), [[1, 1, 15, 0, 65], [2, 3, 15, 0, 80]]);
  closeWs(host, ws);
});

// ============================================================================
// 4. examples/dnd（TRPG 检定 / 状态）
// ============================================================================

// 固定种子：PRNG 已冻结（mulberry32，见 CHALK-R1-SUBSET §7），下列抽取值为 seed=20261227 的确定结果
const DND_SEED = 20261227;

test('R5-2 dnd: d20 检定 / 优势 / 劣势（逐槽落盘 + 规则派生总值与成败）+ 行动点', () => {
  const host = newHost();
  const ws = openCase(host, 'dnd', 'campaign.chalkc', { seed: DND_SEED }).data.workspaceId;
  assertEq(query(host, ws, 'SELECT hero FROM Stunned'), []);
  assertEq(query(host, ws, 'SELECT hero FROM Poisoned'), [[1]]);
  assertEq(query(host, ws, 'SELECT hero FROM Blessed'), [[1]]);
  assertEq(query(host, ws, 'SELECT hero FROM CanAct'), [[1]]);

  // 普通检定：d20=20 + mod 3 = 23 ≥ DC 12 → 通过；AP 2→1
  let r = hostOk(execute(host, ws, 'check', { hero: 1, seq: 1, dc: 12 }, 0, 'dnd-1'));
  assertEq(r.revision, 1);
  assertEq(r.data.result.rngDraws, [{ lo: 1, hi: 20, value: 20, stateAfter: 1851827040 }], '普通检定 1 次抽取');
  assertEq(query(host, ws, 'SELECT hero, seq, mode, dc, slot, value FROM CheckDraw WHERE seq = 1'), [[1, 1, 'normal', 12, 1, 20]]);
  assertEq(query(host, ws, 'SELECT hero, seq, total FROM CheckTotal WHERE seq = 1'), [[1, 1, 23]], '普通检定总值 = roll + mod');
  assertEq(query(host, ws, 'SELECT hero, seq FROM CheckPass WHERE seq = 1'), [[1, 1]], '23 ≥ 12 通过');
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 3, 0, false]], 'AP 2→1');

  // 优势：Blessed 生效，两次抽取 15 / 13 → 取高 15 + 3 = 18；AP 1→0
  r = hostOk(execute(host, ws, 'check_adv', { hero: 1, seq: 2, dc: 12 }, 1, 'dnd-2'));
  assertEq(r.revision, 2);
  assertEq(r.data.result.rngDraws, [
    { lo: 1, hi: 20, value: 15, stateAfter: 3683392853 },
    { lo: 1, hi: 20, value: 13, stateAfter: 1219991370 },
  ], '优势 2 次抽取');
  assertEq(query(host, ws, 'SELECT slot, value FROM CheckDraw WHERE seq = 2 ORDER BY slot'), [[1, 15], [2, 13]]);
  assertEq(query(host, ws, 'SELECT total FROM CheckTotal WHERE seq = 2'), [[18]], '优势取高 15 + 3');
  assertEq(query(host, ws, 'SELECT seq FROM CheckPass WHERE seq = 2'), [[2]]);

  // AP 归零 → CanAct 失败
  const noAp = assertUnavailable(execute(host, ws, 'check', { hero: 1, seq: 3, dc: 12 }, 2, 'dnd-3'), 'CanAct(hero)', 'AP=0 不可行动');
  assertEq(noAp.revision, 2);
  assertEq(noAp.data.wouldDrawRng, true, 'dry 阶段静态报告将抽 RNG');

  // 结束回合恢复 AP 到上限
  r = hostOk(execute(host, ws, 'end_turn', { hero: 1 }, 2, 'dnd-4'));
  assertEq(r.revision, 3);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 2, 3, 0, false]]);

  // 劣势：Poisoned 生效，两次抽取 11 / 9 → 取低 9 + 3 = 12，恰好等于 DC 12 通过（边界）
  r = hostOk(execute(host, ws, 'check_dis', { hero: 1, seq: 3, dc: 12 }, 3, 'dnd-5'));
  assertEq(r.revision, 4);
  assertEq(query(host, ws, 'SELECT slot, value FROM CheckDraw WHERE seq = 3 ORDER BY slot'), [[1, 11], [2, 9]]);
  assertEq(query(host, ws, 'SELECT total FROM CheckTotal WHERE seq = 3'), [[12]], '劣势取低 9 + 3');
  assertEq(query(host, ws, 'SELECT hero, seq FROM CheckPass ORDER BY seq'), [[1, 1], [1, 2], [1, 3]], '三录全通过');
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 3, 0, false]]);
  closeWs(host, ws);
});

test('R5-2 dnd: 眩晕封锁行动 / 状态 tick / 中毒伤害 / 条件清理', () => {
  const host = newHost();
  const ws = openCase(host, 'dnd', 'campaign.chalkc', { seed: DND_SEED }).data.workspaceId;
  let r = hostOk(execute(host, ws, 'stun', { hero: 1, n: 1 }, 0, 'dnds-1'));
  assertEq(r.revision, 1);
  assertEq(query(host, ws, 'SELECT hero FROM Stunned'), [[1]]);
  assertEq(query(host, ws, 'SELECT hero FROM CanAct'), [], '眩晕时 AP 充足也不可行动');
  const blocked = assertUnavailable(execute(host, ws, 'check', { hero: 1, seq: 1, dc: 5 }, 1, 'dnds-2'), 'CanAct(hero)', '眩晕不可检定');
  assertEq(blocked.revision, 1);
  assertEq(query(host, ws, 'SELECT hero, seq FROM CheckDraw'), [], '未抽未落盘');

  r = hostOk(execute(host, ws, 'tick', { hero: 1, kind: 'stunned' }, 1, 'dnds-3'));
  assertEq(r.revision, 2);
  assertEq(query(host, ws, 'SELECT hero FROM Stunned'), [], 'rounds 1→0 不再生效');
  assertEq(query(host, ws, 'SELECT hero FROM CanAct'), [[1]], '眩晕解除后可行动');

  // 中毒 tick：rounds 2→1→0，期间可造成中毒伤害 3（静态 ConditionEffect）；rounds 归零后 Poisoned 不再成立
  assertEq(query(host, ws, 'SELECT hero, dmg FROM PoisonTick'), [[1, 3]]);
  hostOk(execute(host, ws, 'tick', { hero: 1, kind: 'poisoned' }, 2, 'dnds-4'));
  assertEq(query(host, ws, 'SELECT hero FROM Poisoned WHERE hero = 1'), [[1]], 'rounds 1 仍中毒');
  r = hostOk(execute(host, ws, 'poison', { hero: 1 }, 3, 'dnds-5'));
  assertEq(r.revision, 4);
  assertEq(rows(host, ws, 'HeroState'), [[1, 25, 2, 3, 0, false]], 'HP 28→25');
  hostOk(execute(host, ws, 'tick', { hero: 1, kind: 'poisoned' }, 4, 'dnds-6'));
  assertEq(query(host, ws, 'SELECT hero FROM Poisoned'), [], 'rounds 归零后不再中毒');

  const noTick = assertUnavailable(execute(host, ws, 'tick', { hero: 1, kind: 'poisoned' }, 5, 'dnds-7'), 'rounds > 0', 'rounds=0 不可再 tick');
  assertEq(noTick.revision, 5);
  const noPoison = assertUnavailable(execute(host, ws, 'poison', { hero: 1 }, 5, 'dnds-7b'), 'PoisonTick(hero, tick)', '非中毒不可受中毒伤害');
  assertEq(noPoison.revision, 5);

  // ClearCondition：rounds=0 行可清理；清理后 Condition 只剩 blessed / stunned 两行
  r = hostOk(execute(host, ws, 'clear_condition', { hero: 1, kind: 'poisoned' }, 5, 'dnds-8'));
  assertEq(r.revision, 6);
  const condRows = rows(host, ws, 'Condition');
  assertEq(condRows.length, 2);
  assertEq(condRows.some(x => x[1] === 'poisoned'), false, 'poisoned 行已删除');
  closeWs(host, ws);
});

test('R5-2 dnd: 法术位 / pending 命中与失手 / clear_miss / 重复 seq 回滚 / RNG 重放一致', () => {
  const host = newHost();
  const ws = openCase(host, 'dnd', 'campaign.chalkc', { seed: DND_SEED }).data.workspaceId;

  // Frost Lance：DC 24 不可命中（d20 最大 20 + mod 3 = 23 < 24）→ 用作失手分支；
  // 第 1 次抽取 d20=20，AP 2→1, slots 3→2, pending_spell=3, pending_hit=false
  let r = hostOk(execute(host, ws, 'cast', { hero: 1, spell: 3 }, 0, 'dndc-1'));
  assertEq(r.revision, 1);
  assertEq(r.data.result.rngDraws, [{ lo: 1, hi: 20, value: 20, stateAfter: 1851827040 }]);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 2, 3, false]], '施法：AP 2→1, slots 3→2, pending=3, hit=false（20+3=23 < DC 24）');

  // 未命中不可 resolve；clear_miss 清掉 pending
  const notHit = assertUnavailable(execute(host, ws, 'resolve', { hero: 1, target: 1 }, 1, 'dndc-2'), 'HeroState(hero, _, _, _, spell, true)', '失手不可结算');
  assertEq(notHit.revision, 1);
  r = hostOk(execute(host, ws, 'clear_miss', { hero: 1 }, 1, 'dndc-3'));
  assertEq(r.revision, 2);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 2, 0, false]]);

  // Firebolt：d20=15 + 3 = 18 ≥ DC 13 → 命中；AP 1→0, slots 2→1
  r = hostOk(execute(host, ws, 'cast', { hero: 1, spell: 1 }, 2, 'dndc-4'));
  assertEq(r.revision, 3);
  assertEq(r.data.result.rngDraws, [{ lo: 1, hi: 20, value: 15, stateAfter: 3683392853 }]);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 0, 1, 1, true]], '命中：pending=1, hit=true');
  r = hostOk(execute(host, ws, 'resolve', { hero: 1, target: 1 }, 3, 'dndc-5'));
  assertEq(r.revision, 4);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 0, 1, 0, false]], '结算后清 pending');
  assertEq(rows(host, ws, 'Monster'), [[1, 'Goblin', 5]], 'Goblin 13→5（Firebolt 8 伤）');

  // 结束回合恢复 AP；Arcane Bolt：d20=13 + 3 = 16 ≥ DC 11 → 命中；slots 1→0
  hostOk(execute(host, ws, 'end_turn', { hero: 1 }, 4, 'dndc-6'));
  r = hostOk(execute(host, ws, 'cast', { hero: 1, spell: 2 }, 5, 'dndc-7'));
  assertEq(r.revision, 6);
  assertEq(r.data.result.rngDraws, [{ lo: 1, hi: 20, value: 13, stateAfter: 1219991370 }]);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 0, 2, true]]);
  r = hostOk(execute(host, ws, 'resolve', { hero: 1, target: 1 }, 6, 'dndc-8'));
  assertEq(r.revision, 7);
  assertEq(rows(host, ws, 'Monster'), [[1, 'Goblin', 0]], 'Goblin 5→0 恰好击倒');

  // 法术位用尽：再施法不可用
  hostOk(execute(host, ws, 'end_turn', { hero: 1 }, 7, 'dndc-9'));
  const noSlot = assertUnavailable(execute(host, ws, 'cast', { hero: 1, spell: 1 }, 8, 'dndc-10'), 'slots >= level', '法术位为 0');
  assertEq(noSlot.revision, 8);

  // 重复 seq 回滚：seq 1 已落盘 → 再以 seq 1 检定触发 CheckDraw 键冲突，AP / RNG 均回滚
  hostOk(execute(host, ws, 'check', { hero: 1, seq: 1, dc: 12 }, 8, 'dndc-11'));
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 0, 0, false]], 'AP 2→1');
  assertEq(query(host, ws, 'SELECT slot, value FROM CheckDraw WHERE seq = 1'), [[1, 11]], '第 4 次抽取 = 11');
  const dupSeq = execute(host, ws, 'check', { hero: 1, seq: 1, dc: 12 }, 9, 'dndc-12');
  hostErrCode(dupSeq, 'E_EFFECT_KEY_EXISTS', '同一 seq 重复落盘');
  assertEq(dupSeq.revision, 9);
  assertEq(rows(host, ws, 'HeroState'), [[1, 28, 1, 0, 0, false]], '回滚后 AP 不变');
  assertEq(query(host, ws, 'SELECT slot, value FROM CheckDraw WHERE seq = 1'), [[1, 11]], '回滚后 CheckDraw 不变');

  const { raw, rp } = saveAndReplay(host, ws, 9, 'dndc-save', 'dnd-cast.save.json');
  assertEq(raw.actionLog.length, 9);
  assertEq(raw.rng.seed, DND_SEED);
  assertEq(raw.rng.state, 3051557183, '4 次抽取后的 RNG 状态');
  assertEq(rp.data.steps, 9);
  assertEq(rp.data.revision, 9);
  assertEq(rp.data.rng.state, raw.rng.state, '重放后 RNG 状态与存档一致');
  assertEq(rp.data.verified.factsPerStep, true, 'dnd 重放逐事实一致');
  closeWs(host, ws);

  // 完整 19 步流程（见 examples/README.md §3）：逐步提交并整档重放
  const ws2 = openCase(host, 'dnd', 'campaign.chalkc', { seed: DND_SEED }).data.workspaceId;
  const plan = [
    ['check', { hero: 1, seq: 1, dc: 12 }],
    ['check_adv', { hero: 1, seq: 2, dc: 12 }],
    ['end_turn', { hero: 1 }],
    ['stun', { hero: 1, n: 1 }],
    ['tick', { hero: 1, kind: 'stunned' }],
    ['check_dis', { hero: 1, seq: 3, dc: 12 }],
    ['end_turn', { hero: 1 }],
    ['cast', { hero: 1, spell: 3 }],
    ['clear_miss', { hero: 1 }],
    ['cast', { hero: 1, spell: 1 }],
    ['resolve', { hero: 1, target: 1 }],
    ['end_turn', { hero: 1 }],
    ['cast', { hero: 1, spell: 2 }],
    ['resolve', { hero: 1, target: 1 }],
    ['end_turn', { hero: 1 }],
    ['tick', { hero: 1, kind: 'poisoned' }],
    ['poison', { hero: 1 }],
    ['tick', { hero: 1, kind: 'poisoned' }],
    ['clear_condition', { hero: 1, kind: 'poisoned' }],
  ];
  let rev = 0;
  plan.forEach((step, i) => {
    const res = hostOk(execute(host, ws2, step[0], step[1], rev, `dnd-full-${i + 1}`));
    rev = res.revision;
    assertEq(rev, i + 1, `第 ${i + 1} 步 revision`);
  });
  assertEq(rows(host, ws2, 'HeroState'), [[1, 25, 2, 0, 0, false]], '终态：hp 25 / ap 2 / slots 0 / 无 pending');
  assertEq(rows(host, ws2, 'Monster'), [[1, 'Goblin', 0]]);
  assertEq(query(host, ws2, 'SELECT hero, seq, total FROM CheckTotal ORDER BY seq'), [[1, 1, 23], [1, 2, 18], [1, 3, 12]]);
  const full = saveAndReplay(host, ws2, 19, 'dnd-full-save', 'dnd-full.save.json');
  assertEq(full.raw.actionLog.length, 19);
  assertEq(full.rp.data.steps, 19);
  assertEq(full.rp.data.verified.factsPerStep, true, '19 步重放逐事实一致');
  closeWs(host, ws2);
});

// ============================================================================
// 5. 模型摘要（四个跨类型示例 + 三必验案例均可装载）
// ============================================================================

test('R5-2 summary: 四个跨类型示例与三案例模型摘要', () => {
  const host = newHost();
  const expected = {
    card: { tables: { static: 2, save: 2 }, rules: 2, ruleRelations: 2, constraints: 2, operations: 2, commands: 2, strata: 1 },
    mud: { tables: { static: 4, save: 3 }, rules: 4, ruleRelations: 3, constraints: 3, operations: 2, commands: 2, strata: 2 },
    pokemon: { tables: { static: 5, save: 3 }, rules: 10, ruleRelations: 8, constraints: 3, operations: 4, commands: 4, strata: 1 },
    dnd: { tables: { static: 3, save: 4 }, rules: 11, ruleRelations: 7, constraints: 6, operations: 11, commands: 11, strata: 2 },
  };
  const contentFile = { card: 'duel.chalkc', mud: 'world.chalkc', pokemon: 'kanto.chalkc', dnd: 'campaign.chalkc' };
  for (const [name, exp] of Object.entries(expected)) {
    const env = hostOk(host.invoke('workspace.validate', {
      systemPaths: [`examples/${name}/system.chalk`],
      contentPaths: [`examples/${name}/${contentFile[name]}`],
    }), `${name} validate`);
    assertEq(env.data.valid, true, `${name} valid`);
    const s = env.data.summary;
    assertEq({
      tables: { static: s.tables.static, save: s.tables.save },
      rules: s.rules, ruleRelations: s.ruleRelations, constraints: s.constraints,
      operations: s.operations, commands: s.commands, strata: s.strata,
    }, exp, `${name} 模型摘要`);
  }
  for (const [name, content] of [['buy-item', 'content.chalkc'], ['battle', 'content.chalkc'], ['quest', 'content.chalkc']]) {
    const env = hostOk(host.invoke('workspace.validate', {
      systemPaths: [`examples/${name}/system.chalk`],
      contentPaths: [`examples/${name}/${content}`],
    }), `${name} validate`);
    assertEq(env.data.valid, true, `${name} valid`);
  }
});

// ---- cleanup & summary ----
try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }

console.log(`EXAMPLES-TESTS total=${passed + failed} passed=${passed} failed=${failed}`);
if (failed > 0) {
  for (const f of failures) console.log(`  - ${f.name}: ${f.error && f.error.message}`);
  process.exit(1);
}
