#!/usr/bin/env node
'use strict';

/**
 * CHALK R5-1 三案例脚本化演示（buy-item / battle / quest）
 *
 * - 只经 Host API（src/host/api.js），零第三方依赖，固定种子 SEED，无真实时钟/无随机源。
 * - 覆盖：成功路径 / 业务 UNAVAILABLE / EFFECTS 键冲突回滚 / CONSTRAINT 不变量回滚 / 存档 + 重放 /
 *   双跑（新工作区同种子同命令序列）存档字节一致。
 * - 运行：node scripts/demo-three-cases.js（任意 cwd；脚本按自身位置定位仓库根）。
 * - 退出码：0 = 全部断言通过；1 = 断言失败（打印失败步骤并清理临时存档）。
 *
 * 【0.2 版本注记（RM-33）】本脚本是 0.1 冻结基线的三案例演示（默认语言版本 0.1，跑 examples/）：
 *   - battle 的「溢出伤害 → HpNonNegative 回滚」与 quest 的「负奖励 → NonNegativeInventory 回滚」
 *     在 0.1 下都成立。0.2 的三分模型（计算 / 截断 / 不变量）下：HP 溢出是 `MAX/MIN/CLAMP` 截断后提交，
 *     只有内容非法这类真不变量才回滚。
 *   - 0.2 新写法演示见 scripts/demo-boundary-02.js（`lang: '0.2'` + examples-v0.2/）；
 *     本脚本保持 0.1 行为与步数/断言数不变（0.1 套件可复跑，DEC-04）。
 */

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../tests/helpers/tmp-clean');
const { createHost } = require(path.join(__dirname, '..', 'src', 'host', 'api.js'));

const ROOT = path.resolve(__dirname, '..');
const SEED = 20261227;
const TMP = tmpRel(`demo-${process.pid}`);
const TMP_ABS = path.join(ROOT, TMP);

let asserts = 0;
let stepNo = 0;
const createdFiles = [];

function die(msg) { throw new Error(msg); }
function must(cond, msg) { asserts++; if (!cond) die(msg || '断言失败'); }
function eq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  asserts++;
  if (a !== b) die(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}
function line(text) { console.log(text); }
function section(title) { line(''); line(`=== ${title} ===`); }
function step(text) {
  stepNo++;
  line(`[${String(stepNo).padStart(2, '0')}] ${text}`);
}
function j(v) { return JSON.stringify(v); }

const host = createHost({ rootDir: ROOT, allowWrite: true });

// ---------- Host 调用助手 ----------

function openWs(caseName, contentFile) {
  const content = contentFile || 'content.chalkc';
  const env = host.invoke('workspace.open', {
    systemPaths: [`examples/${caseName}/system.chalk`],
    contentPaths: [`examples/${caseName}/${content}`],
    seed: SEED,
  });
  must(env.ok === true, `workspace.open 失败: ${env.code} ${env.message}`);
  return env;
}

function closeWs(ws) {
  const env = host.invoke('workspace.close', { workspaceId: ws });
  must(env.ok === true, `workspace.close 失败: ${env.code}`);
}

function rows(ws, table) {
  const env = host.invoke('table.read', { workspaceId: ws, name: table });
  must(env.ok === true, `table.read(${table}) 失败: ${env.code} ${env.message}`);
  return env.data.rows;
}

function q(ws, text) {
  const env = host.invoke('query.run', { workspaceId: ws, query: text });
  must(env.ok === true, `query.run 失败: ${env.code} ${env.message}\n  SQL: ${text}`);
  return env.data.rows;
}

function dryRun(ws, command, args) {
  return host.invoke('command.dryRun', { workspaceId: ws, command, args });
}

function exec(ws, command, args, rev, requestId) {
  return host.invoke('command.execute', {
    workspaceId: ws, command, args, expectedRevision: rev, requestId,
  });
}

function saveTo(ws, rev, requestId, rel) {
  const env = host.invoke('save.save', { workspaceId: ws, expectedRevision: rev, requestId, savePath: rel });
  must(env.ok === true, `save.save 失败: ${env.code} ${env.message}`);
  const abs = path.join(ROOT, rel);
  if (!createdFiles.includes(abs)) createdFiles.push(abs);
  return env;
}

function replayFrom(ws, rel) {
  const env = host.invoke('save.replay', { workspaceId: ws, savePath: rel });
  must(env.ok === true, `save.replay 失败: ${env.code} ${env.message}`);
  return env;
}

function readSave(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function expectUnavailable(env, label) {
  must(env.ok === false, `${label}: 期望 unavailable，实际 ok=true`);
  must(env.kind === 'unavailable', `${label}: 期望 kind=unavailable，实际 kind=${env.kind} code=${env.code}`);
  return env;
}

function expectError(env, code, label) {
  must(env.ok === false, `${label}: 期望错误 ${code}，实际 ok=true`);
  must(env.code === code, `${label}: 期望错误码 ${code}，实际 ${env.code}（${env.message}）`);
  return env;
}

// ============================================================================
// 案例一：buy-item
// ============================================================================

function demoBuyItem() {
  section('案例一 buy-item：购买物品（Item / Player / Inventory / BuyItem）');
  line(`种子 SEED=${SEED}；内容包 examples/buy-item/content.chalkc（Player(1,level 1,gold 50)；Item 1=Potion@10，Item 2=Sword@100）`);

  const open1 = openWs('buy-item');
  const ws = open1.workspaceId;
  eq(open1.revision, 0, 'buy-item 初始 revision');
  eq(open1.data.contentPack, { name: 'buy-item', version: 1 }, 'buy-item 内容包');
  step(`workspace.open examples/buy-item（seed=${SEED}）→ workspaceId=${ws} revision=0 contentPack=${j(open1.data.contentPack)}`);

  eq(rows(ws, 'Player'), [[1, 1, 50]], '初始 Player');
  eq(rows(ws, 'Inventory'), [], '初始 Inventory');
  eq(q(ws, 'SELECT player, item, quantity FROM Owned'), [], '初始 Owned（RULE：quantity > 0）');
  step(`初始状态：Player=${j(rows(ws, 'Player'))} Inventory=${j(rows(ws, 'Inventory'))} Owned=${j(q(ws, 'SELECT player, item, quantity FROM Owned'))}`);

  const dry = dryRun(ws, 'buy', { player: 1, item: 1, quantity: 3 });
  must(dry.ok === true && dry.data.available === true, 'buy dry-run 应可用');
  eq(dry.data.bindings, { gold: 50, price: 10 }, 'buy dry-run bindings');
  eq(dry.data.wouldDrawRng, false, 'buy dry-run 不消耗 RNG');
  eq(dry.revision, 0, 'dry-run 不推进 revision');
  step(`dry-run buy(1,1,3) → available=${dry.data.available} bindings=${j(dry.data.bindings)} wouldDrawRng=${dry.data.wouldDrawRng} revision=${dry.revision}`);

  const ex = exec(ws, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'demo-buy-1');
  must(ex.ok === true && ex.data.result.status === 'committed', 'buy execute 应提交');
  eq(ex.revision, 1, 'buy execute revision');
  eq(ex.data.result.diff, [
    { table: 'Inventory', added: [[1, 1, 3]], removed: [], changed: [] },
    {
      table: 'Player', added: [], removed: [],
      changed: [{ key: [1], before: [1, 1, 50], after: [1, 1, 20], changes: [{ column: 'gold', before: 50, after: 20 }] }],
    },
  ], 'buy execute diff');
  step(`execute buy(1,1,3) @rev0 → committed rev ${ex.data.result.revisionBefore}→${ex.data.result.revisionAfter}；仓库：Inventory 新增 [1,1,3]，Player.gold 50→20（WHERE total = price*quantity = 10*3 = 30）`);

  eq(q(ws, 'SELECT player, item, quantity FROM Owned'), [[1, 1, 3]], '购买后 Owned');
  step(`派生关系 Owned（SELECT player, item, quantity FROM Owned）→ ${j(q(ws, 'SELECT player, item, quantity FROM Owned'))}`);

  // 失败分支 a：金币不足
  const unGold = expectUnavailable(dryRun(ws, 'buy', { player: 1, item: 2, quantity: 1 }), '金币不足');
  must(typeof unGold.data.failedGoal === 'string' && unGold.data.failedGoal.includes('gold'),
    `金币不足 failedGoal 应指向 gold 检查: ${unGold.data.failedGoal}`);
  eq(unGold.revision, 1, '金币不足 revision 不变');
  step(`失败分支·金币不足：dry-run buy(1,2,1) → UNAVAILABLE failedStage=${unGold.data.failedStage} failedGoal=${unGold.data.failedGoal}；revision=${unGold.revision}`);

  // 失败分支 b：数量非正
  const unQty = expectUnavailable(exec(ws, 'buy', { player: 1, item: 1, quantity: 0 }, 1, 'demo-buy-2'), '数量为 0');
  eq(unQty.revision, 1, '数量为 0 revision 不变');
  step(`失败分支·数量非正：execute buy(1,1,0) @rev1 → UNAVAILABLE failedGoal=${unQty.data.failedGoal}；revision 保持 ${unQty.revision}`);

  // 失败分支 c：物品不存在
  const unItem = expectUnavailable(exec(ws, 'buy', { player: 1, item: 9, quantity: 1 }, 1, 'demo-buy-3'), '未知物品');
  eq(unItem.revision, 1, '未知物品 revision 不变');
  step(`失败分支·物品不存在：execute buy(1,9,1) @rev1 → UNAVAILABLE failedGoal=${unItem.data.failedGoal}；revision 保持 ${unItem.revision}`);

  // 回滚分支：EFFECTS 后半段主键冲突（不做 upsert）
  const conflict = expectError(exec(ws, 'buy', { player: 1, item: 1, quantity: 1 }, 1, 'demo-buy-4'), 'E_EFFECT_KEY_EXISTS', '重复购买');
  eq(conflict.revision, 1, '键冲突回滚 revision 不变');
  eq(rows(ws, 'Player'), [[1, 1, 20]], '键冲突回滚后 Player 未变');
  eq(rows(ws, 'Inventory'), [[1, 1, 3]], '键冲突回滚后 Inventory 未变');
  step(`回滚分支·键冲突：execute buy(1,1,1) @rev1（gold 20>=10 已过 REQUIRES，先 set Player.gold=10，再 add Inventory(1,1,1) 撞主键）→ ${conflict.code}；整事务回滚，Player=${j(rows(ws, 'Player'))} Inventory=${j(rows(ws, 'Inventory'))} revision=${conflict.revision}`);

  // 存档 + 重放（固定种子）
  const saveA = saveTo(ws, 1, 'demo-buy-save', `${TMP}/buy-a.save.json`);
  must(/^fnv1a:[0-9a-f]{8}$/.test(saveA.data.checksum), 'buy 存档校验和格式');
  const rawA = readSave(`${TMP}/buy-a.save.json`);
  eq(rawA.rng, { seed: SEED, state: SEED }, 'buy 存档 rng（无 RANDOM 消耗）');
  eq(rawA.actionLog.length, 1, 'buy 存档 actionLog 长度');
  eq(rawA.actionLog[0].requestId, 'demo-buy-1', 'buy 存档日志 requestId');
  step(`save.save @rev1 → checksum=${rawA.checksum} actionLog=${rawA.actionLog.length} 条 rng=${j(rawA.rng)}（本案例无 RANDOM，种子固定但不消耗）`);

  const rp = replayFrom(ws, `${TMP}/buy-a.save.json`);
  eq(rp.data.steps, 1, 'buy replay steps');
  eq(rp.data.revision, 1, 'buy replay revision');
  eq(rp.data.verified.factsPerStep, true, 'buy replay 逐事实一致');
  step(`save.replay → steps=${rp.data.steps} revision=${rp.data.revision} verified=${j(rp.data.verified)}`);

  // 双跑：新工作区同种子同命令序列 → 存档字节一致
  const wsB = openWs('buy-item').workspaceId;
  must(exec(wsB, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'demo-buy-1').ok === true, 'buy 双跑 execute');
  saveTo(wsB, 1, 'demo-buy-save', `${TMP}/buy-b.save.json`);
  const textA = fs.readFileSync(path.join(ROOT, `${TMP}/buy-a.save.json`), 'utf8');
  const textB = fs.readFileSync(path.join(ROOT, `${TMP}/buy-b.save.json`), 'utf8');
  must(textA === textB, 'buy 双跑存档字节应完全一致');
  step(`确定性复跑：新工作区 + seed=${SEED} 重放同一命令序列 → buy-a.save.json 与 buy-b.save.json 字节完全一致（${Buffer.byteLength(textA, 'utf8')} 字节）`);
  closeWs(ws);
  closeWs(wsB);
}

// ============================================================================
// 案例二：battle
// ============================================================================

function demoBattle() {
  section('案例二 battle：回合制战斗（Character / Skill / PlayerCharacter / BattleState / UseSkill）');
  line(`种子 SEED=${SEED}；主内容 examples/battle/content.chalkc（Hero atk20/def8，Slime hp40/def2；Fireball mp10/power25，Slash mp0/power15）`);

  // ---- 主流程：命中/扣蓝/回合推进 ----
  const open1 = openWs('battle');
  const ws = open1.workspaceId;
  eq(open1.revision, 0, 'battle 初始 revision');
  step(`workspace.open examples/battle（seed=${SEED}）→ workspaceId=${ws} revision=0`);

  eq(q(ws, 'SELECT actor, target, skill FROM CanUseSkill ORDER BY skill'), [[1, 2, 1], [1, 2, 2]], '初始 CanUseSkill');
  eq(q(ws, 'SELECT actor, target, skill, dmg FROM Damage WHERE actor <> target ORDER BY actor, target, skill'),
    [[1, 2, 1, 43], [1, 2, 2, 33], [2, 1, 1, 29], [2, 1, 2, 19]], '初始 Damage');
  eq(q(ws, 'SELECT actor, next_actor, next_side FROM NextTurn ORDER BY actor'), [[1, 2, 1], [2, 1, 0]], '初始 NextTurn');
  step(`初始派生关系：CanUseSkill=${j(q(ws, 'SELECT actor, target, skill FROM CanUseSkill ORDER BY skill'))} Damage(actor<>target)=${j(q(ws, 'SELECT actor, target, skill, dmg FROM Damage WHERE actor <> target ORDER BY actor, target, skill'))}`);
  step(`伤害算式：Hero→Slime Fireball = 20+25-2 = 43；Hero→Slime Slash = 20+15-2 = 33；Slime→Hero Fireball = 12+25-8 = 29；Slime→Hero Slash = 12+15-8 = 19`);

  const dry = dryRun(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 });
  must(dry.ok === true && dry.data.available === true, 'use_skill dry-run 应可用');
  eq(dry.data.wouldDrawRng, false, 'use_skill dry-run 不消耗 RNG');
  step(`dry-run use_skill(1,1,2,2) → available=${dry.data.available} bindings=${j(dry.data.bindings)} wouldDrawRng=${dry.data.wouldDrawRng}`);

  const ex = exec(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'demo-b-1');
  must(ex.ok === true && ex.data.result.status === 'committed', 'use_skill 应提交');
  eq(ex.revision, 1, 'use_skill revision');
  eq(ex.data.result.diff, [
    {
      table: 'BattleState', added: [], removed: [],
      changed: [{
        key: [1], before: [1, 1, 'ACTION', 0, 1], after: [1, 2, 'ACTION', 1, 2],
        changes: [
          { column: 'turn', before: 1, after: 2 },
          { column: 'active_side', before: 0, after: 1 },
          { column: 'active_actor', before: 1, after: 2 },
        ],
      }],
    },
    {
      table: 'PlayerCharacter', added: [], removed: [],
      changed: [{ key: [1, 2], before: [1, 2, 1, 40, 0], after: [1, 2, 1, 7, 0], changes: [{ column: 'hp', before: 40, after: 7 }] }],
    },
  ], 'use_skill diff');
  step(`execute use_skill(1,1,2,2) @rev0 → committed rev 0→1；Slime.hp 40→7（40-33），BattleState turn 1→2 / active_side 0→1 / active_actor 1→2`);

  // 失败分支：轮到 Slime（MP 0），Fireball 需 10 MP
  const unMp = expectUnavailable(exec(ws, 'use_skill', { battle: 1, actor: 2, target: 1, skill: 1 }, 1, 'demo-b-2'), 'MP 不足');
  must(typeof unMp.data.failedGoal === 'string' && unMp.data.failedGoal.includes('CanUseSkill'), 'MP 不足 failedGoal 指向 CanUseSkill');
  eq(unMp.revision, 1, 'MP 不足 revision 不变');
  step(`失败分支·MP 不足：execute use_skill(1,2,1,1) @rev1（Slime.mp=0 < Fireball.mp_cost=10）→ UNAVAILABLE failedGoal=${unMp.data.failedGoal}；revision 保持 ${unMp.revision}`);

  // 失败分支：非当前行动者
  const unTurn = expectUnavailable(exec(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 1, 'demo-b-3'), '非当前行动者');
  eq(unTurn.revision, 1, '非当前行动者 revision 不变');
  step(`失败分支·非当前行动者：execute use_skill(1,1,2,2) @rev1（active_actor=2，actor=1 不匹配）→ UNAVAILABLE failedGoal=${unTurn.data.failedGoal}；revision 保持 ${unTurn.revision}`);
  closeWs(ws);

  // ---- 施法成功：消耗 MP + 扣目标 HP 同时生效 ----
  line('');
  line(`消耗夹具 examples/battle/content-mp.chalkc（Slime.hp=50：Fireball 43 伤后存活，验证扣 MP 与扣 HP 同时生效）`);

  const wsM = openWs('battle', 'content-mp.chalkc').workspaceId;
  const fb = exec(wsM, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 1 }, 0, 'demo-b-fireball');
  must(fb.ok === true && fb.data.result.status === 'committed', 'Fireball 应提交');
  eq(fb.data.result.diff, [
    {
      table: 'BattleState', added: [], removed: [],
      changed: [{
        key: [1], before: [1, 1, 'ACTION', 0, 1], after: [1, 2, 'ACTION', 1, 2],
        changes: [
          { column: 'turn', before: 1, after: 2 },
          { column: 'active_side', before: 0, after: 1 },
          { column: 'active_actor', before: 1, after: 2 },
        ],
      }],
    },
    {
      table: 'PlayerCharacter', added: [], removed: [],
      changed: [
        { key: [1, 1], before: [1, 1, 0, 100, 30], after: [1, 1, 0, 100, 20], changes: [{ column: 'mp', before: 30, after: 20 }] },
        { key: [1, 2], before: [1, 2, 1, 50, 0], after: [1, 2, 1, 7, 0], changes: [{ column: 'hp', before: 50, after: 7 }] },
      ],
    },
  ], 'Fireball diff');
  eq(rows(wsM, 'PlayerCharacter'), [[1, 1, 0, 100, 20], [1, 2, 1, 7, 0]], 'Fireball 后 PlayerCharacter');
  step(`execute use_skill(1,1,2,1) @rev0（Hero 施放 Fireball：mp_cost=10，dmg=43）→ committed rev 0→1；Hero.mp 30→20、Slime.hp 50→7、BattleState turn 1→2 / active_side 1 / active_actor 2`);
  closeWs(wsM);

  // ---- 回滚分支：溢出伤害触发 HpNonNegative（0.1 冻结语义；0.2 起改为 CLAMP 截断提交） ----
  line('');
  line('注（0.2 版本注记）：本分支是 0.1 冻结语言的行为——溢出伤害触发 HpNonNegative 回滚；0.2 下 HP 溢出是 CLAMP 钳 0 后提交，见 scripts/demo-boundary-02.js');
  const wsRb = openWs('battle').workspaceId;
  const rb = expectError(exec(wsRb, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 1 }, 0, 'demo-b-rollback'), 'E_INVARIANT', '溢出伤害');
  eq(rb.data.constraint, 'HpNonNegative', '溢出伤害约束名');
  eq(rb.revision, 0, '溢出伤害 revision 不变');
  eq(rows(wsRb, 'PlayerCharacter'), [[1, 1, 0, 100, 30], [1, 2, 1, 40, 0]], '溢出伤害回滚后 PlayerCharacter 未变');
  eq(rows(wsRb, 'BattleState'), [[1, 1, 'ACTION', 0, 1]], '溢出伤害回滚后 BattleState 未变');
  step(`回滚分支·不变量：execute use_skill(1,1,2,1)（Fireball 43 伤 > Slime.hp 40 → new_hp=-3）→ ${rb.code} constraint=${rb.data.constraint}；整事务回滚，revision 保持 ${rb.revision}，PlayerCharacter=${j(rows(wsRb, 'PlayerCharacter'))}`);

  saveTo(wsRb, 0, 'demo-b-rollback-save', `${TMP}/battle-rollback.save.json`);
  const rawRb = readSave(`${TMP}/battle-rollback.save.json`);
  eq(rawRb.revision, 0, '回滚存档 revision');
  eq(rawRb.actionLog.length, 0, '回滚存档 actionLog 长度');
  eq(rawRb.rng, { seed: SEED, state: SEED }, '回滚存档 rng');
  const rpRb = replayFrom(wsRb, `${TMP}/battle-rollback.save.json`);
  eq(rpRb.data.steps, 0, '回滚存档 replay steps');
  eq(rpRb.data.revision, 0, '回滚存档 replay revision');
  step(`回滚后存档：save.replay → steps=${rpRb.data.steps} revision=${rpRb.data.revision} actionLog=${rawRb.actionLog.length} 条 rng=${j(rawRb.rng)}（失败命令不写日志、不消耗 RNG）`);
  closeWs(wsRb);

  // ---- 收尾流程：击杀 → advance_turn 跳过阵亡者 → finish_battle ----
  line('');
  line(`收尾夹具 examples/battle/content-finish.chalkc（Slime.hp=33，Slash 伤害 33 刚好击杀）`);

  function killFlow(saveRel, quiet) {
    const note = quiet ? () => {} : step;
    const wsK = openWs('battle', 'content-finish.chalkc').workspaceId;
    const unFinish0 = expectUnavailable(dryRun(wsK, 'finish_battle', { battle: 1 }), '战斗未结束');
    note(`dry-run finish_battle(1) → UNAVAILABLE failedGoal=${unFinish0.data.failedGoal}（敌方存活，BattleOver 不成立）`);

    const kill = exec(wsK, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'demo-b-kill');
    must(kill.ok === true && kill.data.result.status === 'committed', '击杀应提交');
    eq(rows(wsK, 'PlayerCharacter'), [[1, 1, 0, 100, 30], [1, 2, 1, 0, 0]], '击杀后 PlayerCharacter');
    eq(rows(wsK, 'BattleState'), [[1, 2, 'ACTION', 1, 2]], '击杀后 BattleState');
    eq(q(wsK, 'SELECT battle, active_side FROM EnemyAlive ORDER BY active_side'), [[1, 1]], '击杀后 EnemyAlive');
    note(`execute use_skill(1,1,2,2) @rev0 → committed rev 0→1；Slime.hp 33→0（阵亡，HP 不变量仍成立），BattleState turn=2 active_side=1 active_actor=2（当前行动者已阵亡）；EnemyAlive=${j(q(wsK, 'SELECT battle, active_side FROM EnemyAlive ORDER BY active_side'))}`);

    const unFinish1 = expectUnavailable(exec(wsK, 'finish_battle', { battle: 1 }, 1, 'demo-b-fin0'), '未推进回合直接收尾');
    eq(unFinish1.revision, 1, '收尾不可用 revision 不变');
    note(`失败分支·未推进回合直接收尾：execute finish_battle(1) @rev1（active_side=1，EnemyAlive(1,1) 仍有 Hero）→ UNAVAILABLE failedGoal=${unFinish1.data.failedGoal}；revision 保持 ${unFinish1.revision}`);

    const adv = exec(wsK, 'advance_turn', { battle: 1 }, 1, 'demo-b-adv');
    must(adv.ok === true && adv.data.result.status === 'committed', 'advance_turn 应提交');
    eq(rows(wsK, 'BattleState'), [[1, 3, 'ACTION', 0, 1]], 'advance_turn 后 BattleState');
    eq(q(wsK, 'SELECT battle, active_side FROM BattleOver'), [[1, 0]], 'advance_turn 后 BattleOver');
    eq(q(wsK, 'SELECT battle, active_side FROM EnemyAlive ORDER BY active_side'), [], 'advance_turn 后 EnemyAlive');
    note(`execute advance_turn(1) @rev1 → committed rev 1→2；跳过阵亡的 active_actor=2（NextTurn(1,2)→actor 1 side 0），BattleState=${j(rows(wsK, 'BattleState'))}；BattleOver=${j(q(wsK, 'SELECT battle, active_side FROM BattleOver'))}`);

    const fin = exec(wsK, 'finish_battle', { battle: 1 }, 2, 'demo-b-fin');
    must(fin.ok === true && fin.data.result.status === 'committed', 'finish_battle 应提交');
    eq(rows(wsK, 'BattleState'), [[1, 4, 'FINISHED', 0, 1]], 'finish_battle 后 BattleState');
    eq(q(wsK, 'SELECT battle, active_side FROM BattleOver'), [], 'finish_battle 后 BattleOver 不再成立（mode 非 ACTION）');
    note(`execute finish_battle(1) @rev2 → committed rev 2→3；BattleOver(1,0) 成立，BattleState.mode "ACTION"→"FINISHED"，turn 3→4（结局由数据列表达，无内置 PHASE）；收尾后 BattleOver=${j(q(wsK, 'SELECT battle, active_side FROM BattleOver'))}`);

    saveTo(wsK, 3, 'demo-b-save', saveRel);
    const raw = readSave(saveRel);
    eq(raw.actionLog.length, 3, 'battle 存档 actionLog 长度');
    eq(raw.rng, { seed: SEED, state: SEED }, 'battle 存档 rng');
    const rp = replayFrom(wsK, saveRel);
    eq(rp.data.steps, 3, 'battle replay steps');
    eq(rp.data.revision, 3, 'battle replay revision');
    eq(rp.data.verified.factsPerStep, true, 'battle replay 逐事实一致');
    note(`save.save @rev3 → checksum=${raw.checksum} actionLog=${raw.actionLog.length} 条；save.replay → steps=${rp.data.steps} revision=${rp.data.revision} verified=${j(rp.data.verified)}`);
    closeWs(wsK);
    return raw.checksum;
  }

  killFlow(`${TMP}/battle-a.save.json`, false);
  killFlow(`${TMP}/battle-b.save.json`, true);
  const tA = fs.readFileSync(path.join(ROOT, `${TMP}/battle-a.save.json`), 'utf8');
  const tB = fs.readFileSync(path.join(ROOT, `${TMP}/battle-b.save.json`), 'utf8');
  must(tA === tB, 'battle 双跑存档字节应完全一致');
  step(`确定性复跑：新工作区 + seed=${SEED} 重放 击杀→advance_turn→finish_battle → battle-a.save.json 与 battle-b.save.json 字节完全一致（${Buffer.byteLength(tA, 'utf8')} 字节）`);
}

// ============================================================================
// 案例三：quest
// ============================================================================

function demoQuest() {
  section('案例三 quest：任务（Quest / QuestRequirement / QuestPrereq / PlayerQuest / AcceptQuest / CompleteQuest）');
  line(`种子 SEED=${SEED}；主内容 examples/quest/content.chalkc（Quest 1 "Potion Delivery" 需 5 个 Potion，奖励 50 金 + Sword×1；Player 1 级 50 金；Inventory 2 个 Potion）`);

  // ---- 主流程：接取 / 重复接取 / 条件不足完成 ----
  const open1 = openWs('quest');
  const ws = open1.workspaceId;
  eq(open1.revision, 0, 'quest 初始 revision');
  step(`workspace.open examples/quest（seed=${SEED}）→ workspaceId=${ws} revision=0`);

  eq(q(ws, 'SELECT player, quest FROM CanAccept ORDER BY quest'), [[1, 1]], '初始 CanAccept');
  eq(q(ws, 'SELECT player, quest, item FROM RequirementMissing'), [[1, 1, 1]], '初始 RequirementMissing');
  eq(q(ws, 'SELECT player, quest, item FROM RequirementAbsent'), [], '初始 RequirementAbsent');
  eq(q(ws, 'SELECT player, quest FROM CanComplete'), [], '初始 CanComplete');
  step(`初始派生关系：CanAccept=${j(q(ws, 'SELECT player, quest FROM CanAccept ORDER BY quest'))} RequirementMissing=${j(q(ws, 'SELECT player, quest, item FROM RequirementMissing'))} CanComplete=${j(q(ws, 'SELECT player, quest FROM CanComplete'))}`);

  const dryAcc = dryRun(ws, 'accept_quest', { player: 1, quest: 1 });
  must(dryAcc.ok === true && dryAcc.data.available === true, 'accept_quest dry-run 应可用');
  step(`dry-run accept_quest(1,1) → available=${dryAcc.data.available} wouldDrawRng=${dryAcc.data.wouldDrawRng}`);

  const acc = exec(ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'demo-q-1');
  must(acc.ok === true && acc.data.result.status === 'committed', 'accept_quest 应提交');
  eq(acc.revision, 1, 'accept_quest revision');
  eq(acc.data.result.diff, [{ table: 'PlayerQuest', added: [[1, 1, 'accepted', 0]], removed: [], changed: [] }], 'accept_quest diff');
  step(`execute accept_quest(1,1) @rev0 → committed rev 0→1；PlayerQuest 新增 [1,1,"accepted",0]`);

  const acc2 = expectUnavailable(exec(ws, 'accept_quest', { player: 1, quest: 1 }, 1, 'demo-q-2'), '重复接取');
  eq(acc2.revision, 1, '重复接取 revision 不变');
  step(`失败分支·重复接取：execute accept_quest(1,1) @rev1 → UNAVAILABLE failedGoal=${acc2.data.failedGoal}（QuestNotStarted 不再成立）；revision 保持 ${acc2.revision}`);

  const comp0 = expectUnavailable(exec(ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'demo-q-3'), '道具不足完成');
  eq(comp0.revision, 1, '道具不足完成 revision 不变');
  eq(rows(ws, 'PlayerQuest'), [[1, 1, 'accepted', 0]], '道具不足完成 PlayerQuest 未变');
  step(`失败分支·道具不足：execute complete_quest(1,1) @rev1（持有 2 < 需要 5，RequirementMissing 命中）→ UNAVAILABLE failedGoal=${comp0.data.failedGoal}；revision 保持 ${comp0.revision}`);
  closeWs(ws);

  // ---- 完成成功（库存 5 个 Potion 夹具）+ 双跑一致 ----
  line('');
  line(`完成夹具 examples/quest/content-have5.chalkc（Inventory 5 个 Potion，刚好满足需求）`);

  function completeFlow(saveRel, quiet) {
    const note = quiet ? () => {} : step;
    const wsC = openWs('quest', 'content-have5.chalkc').workspaceId;
    must(exec(wsC, 'accept_quest', { player: 1, quest: 1 }, 0, 'demo-q-c1').ok === true, 'have5 accept');
    const comp = exec(wsC, 'complete_quest', { player: 1, quest: 1 }, 1, 'demo-q-c2');
    must(comp.ok === true && comp.data.result.status === 'committed', 'complete_quest 应提交');
    eq(comp.revision, 2, 'complete_quest revision');
    eq(comp.data.result.diff, [
      { table: 'Inventory', added: [[1, 2, 1]], removed: [], changed: [{ key: [1, 1], before: [1, 1, 5], after: [1, 1, 0], changes: [{ column: 'quantity', before: 5, after: 0 }] }] },
      { table: 'Player', added: [], removed: [], changed: [{ key: [1], before: [1, 1, 50], after: [1, 1, 100], changes: [{ column: 'gold', before: 50, after: 100 }] }] },
      { table: 'PlayerQuest', added: [], removed: [], changed: [{ key: [1, 1], before: [1, 1, 'accepted', 0], after: [1, 1, 'completed', 1], changes: [{ column: 'status', before: 'accepted', after: 'completed' }, { column: 'progress', before: 0, after: 1 }] }] },
    ], 'complete_quest diff');
    eq(rows(wsC, 'Inventory'), [[1, 1, 0], [1, 2, 1]], 'complete_quest 后 Inventory');
    note(`execute accept_quest(1,1) @rev0 → rev 1；execute complete_quest(1,1) @rev1 → committed rev 1→2；Inventory(1,1).quantity 5→0（余量行保留）、Player.gold 50→100、Inventory 新增 [1,2,1]（Sword 奖励）、PlayerQuest "accepted"/0 → "completed"/1`);

    const compAgain = expectUnavailable(exec(wsC, 'complete_quest', { player: 1, quest: 1 }, 2, 'demo-q-c3'), '重复交付');
    eq(compAgain.revision, 2, '重复交付 revision 不变');
    note(`失败分支·重复交付：execute complete_quest(1,1) @rev2 → UNAVAILABLE failedGoal=${compAgain.data.failedGoal}；revision 保持 ${compAgain.revision}`);

    saveTo(wsC, 2, 'demo-q-save', saveRel);
    const raw = readSave(saveRel);
    eq(raw.actionLog.length, 2, 'quest 存档 actionLog 长度');
    eq(raw.rng, { seed: SEED, state: SEED }, 'quest 存档 rng');
    const rp = replayFrom(wsC, saveRel);
    eq(rp.data.steps, 2, 'quest replay steps');
    eq(rp.data.revision, 2, 'quest replay revision');
    eq(rp.data.verified.factsPerStep, true, 'quest replay 逐事实一致');
    note(`save.save @rev2 → checksum=${raw.checksum} actionLog=${raw.actionLog.length} 条；save.replay → steps=${rp.data.steps} revision=${rp.data.revision} verified=${j(rp.data.verified)}`);
    closeWs(wsC);
  }

  completeFlow(`${TMP}/quest-a.save.json`, false);
  completeFlow(`${TMP}/quest-b.save.json`, true);
  const tA = fs.readFileSync(path.join(ROOT, `${TMP}/quest-a.save.json`), 'utf8');
  const tB = fs.readFileSync(path.join(ROOT, `${TMP}/quest-b.save.json`), 'utf8');
  must(tA === tB, 'quest 双跑存档字节应完全一致');
  step(`确定性复跑：新工作区 + seed=${SEED} 重放 接取→完成 → quest-a.save.json 与 quest-b.save.json 字节完全一致（${Buffer.byteLength(tA, 'utf8')} 字节）`);

  // ---- 前置任务分支 ----
  line('');
  line(`前置夹具 examples/quest/content-prereq.chalkc（新增 Quest 2 "Warm Up" 需 1 个 Potion，奖励 20 金 + Shield×1；QuestPrereq (1,2)：任务 1 需先完成任务 2）`);

  const wsP = openWs('quest', 'content-prereq.chalkc').workspaceId;
  eq(q(wsP, 'SELECT player, quest FROM CanAccept ORDER BY quest'), [[1, 2]], '前置未完成时 CanAccept');
  eq(q(wsP, 'SELECT player, quest, prereq FROM PrereqMissing'), [[1, 1, 2]], 'PrereqMissing');
  step(`初始派生关系：CanAccept=${j(q(wsP, 'SELECT player, quest FROM CanAccept ORDER BY quest'))}（仅任务 2）PrereqMissing=${j(q(wsP, 'SELECT player, quest, prereq FROM PrereqMissing'))}`);

  const accBlocked = expectUnavailable(exec(wsP, 'accept_quest', { player: 1, quest: 1 }, 0, 'demo-q-p1'), '前置未完成接取任务 1');
  eq(accBlocked.revision, 0, '前置未完成 revision 不变');
  step(`失败分支·前置未完成：execute accept_quest(1,1) @rev0 → UNAVAILABLE failedGoal=${accBlocked.data.failedGoal}；revision 保持 ${accBlocked.revision}`);

  const acc2ok = exec(wsP, 'accept_quest', { player: 1, quest: 2 }, 0, 'demo-q-p2');
  must(acc2ok.ok === true && acc2ok.data.result.status === 'committed', 'accept_quest 任务 2 应提交');
  step(`execute accept_quest(1,2) @rev0 → committed rev 0→1；PlayerQuest 新增 [1,2,"accepted",0]`);

  const comp2 = exec(wsP, 'complete_quest', { player: 1, quest: 2 }, 1, 'demo-q-p3');
  must(comp2.ok === true && comp2.data.result.status === 'committed', 'complete_quest 任务 2 应提交');
  eq(rows(wsP, 'Inventory'), [[1, 1, 1], [1, 3, 1]], '完成任务 2 后 Inventory');
  eq(rows(wsP, 'Player'), [[1, 1, 70]], '完成任务 2 后 Player');
  eq(rows(wsP, 'PlayerQuest'), [[1, 2, 'completed', 1]], '完成任务 2 后 PlayerQuest');
  step(`execute complete_quest(1,2) @rev1 → committed rev 1→2；Inventory(1,1) 2→1、Player.gold 50→70、新增 Inventory [1,3,1]（Shield）、PlayerQuest(1,2) → "completed"/1`);

  eq(q(wsP, 'SELECT player, quest FROM CanAccept ORDER BY quest'), [[1, 1]], '前置完成后 CanAccept');
  eq(q(wsP, 'SELECT player, quest, prereq FROM PrereqMissing'), [], '前置完成后 PrereqMissing');
  step(`前置完成后：CanAccept=${j(q(wsP, 'SELECT player, quest FROM CanAccept ORDER BY quest'))}（任务 1 解锁）PrereqMissing=${j(q(wsP, 'SELECT player, quest, prereq FROM PrereqMissing'))}`);

  const acc1ok = exec(wsP, 'accept_quest', { player: 1, quest: 1 }, 2, 'demo-q-p4');
  must(acc1ok.ok === true && acc1ok.data.result.status === 'committed', '前置满足后接取任务 1 应提交');
  eq(rows(wsP, 'PlayerQuest'), [[1, 1, 'accepted', 0], [1, 2, 'completed', 1]], '接取任务 1 后 PlayerQuest');
  step(`execute accept_quest(1,1) @rev2 → committed rev 2→3；PlayerQuest=${j(rows(wsP, 'PlayerQuest'))}`);

  const comp1no = expectUnavailable(exec(wsP, 'complete_quest', { player: 1, quest: 1 }, 3, 'demo-q-p5'), '任务 1 道具不足');
  eq(comp1no.revision, 3, '任务 1 道具不足 revision 不变');
  step(`失败分支·任务 1 道具不足：execute complete_quest(1,1) @rev3（持有 1 < 需要 5）→ UNAVAILABLE failedGoal=${comp1no.data.failedGoal}；revision 保持 ${comp1no.revision}`);
  closeWs(wsP);

  // ---- 回滚分支：奖励数量 -1 触发 NonNegativeInventory ----
  line('');
  line(`回滚夹具 examples/quest/content-bad-reward.chalkc（Quest 1 reward_qty = -1，演示 CONSTRAINT 兜底回滚）`);
  line('注（0.2 版本注记）：负奖励是内容包非法（真不变量），0.2 仍按 E_INVARIANT 整事务回滚；与 HP 溢出的截断边界不同，见 scripts/demo-boundary-02.js 案例三');

  const wsB = openWs('quest', 'content-bad-reward.chalkc').workspaceId;
  must(exec(wsB, 'accept_quest', { player: 1, quest: 1 }, 0, 'demo-q-b1').ok === true, 'bad-reward accept');
  const badComp = expectError(exec(wsB, 'complete_quest', { player: 1, quest: 1 }, 1, 'demo-q-bad'), 'E_INVARIANT', '奖励数量为负');
  eq(badComp.data.constraint, 'NonNegativeInventory', '回滚约束名');
  eq(badComp.revision, 1, '回滚 revision 不变');
  eq(rows(wsB, 'Inventory'), [[1, 1, 5]], '回滚后 Inventory 未变');
  eq(rows(wsB, 'Player'), [[1, 1, 50]], '回滚后 Player 未变');
  eq(rows(wsB, 'PlayerQuest'), [[1, 1, 'accepted', 0]], '回滚后 PlayerQuest 未变');
  step(`回滚分支·不变量：execute complete_quest(1,1) @rev1（EFFECTS 写入 Inventory(1,2,-1) 违反 NonNegativeInventory）→ ${badComp.code} constraint=${badComp.data.constraint}；整事务回滚，revision 保持 ${badComp.revision}`);

  saveTo(wsB, 1, 'demo-q-bad-save', `${TMP}/quest-rollback.save.json`);
  const rawB = readSave(`${TMP}/quest-rollback.save.json`);
  eq(rawB.actionLog.length, 1, '回滚后存档 actionLog 仅含已提交的接取');
  eq(rawB.revision, 1, '回滚后存档 revision');
  const rpB = replayFrom(wsB, `${TMP}/quest-rollback.save.json`);
  eq(rpB.data.steps, 1, '回滚后存档 replay steps');
  step(`回滚后存档：actionLog=${rawB.actionLog.length} 条（仅 accept_quest）、revision=${rawB.revision}；save.replay → steps=${rpB.data.steps} revision=${rpB.data.revision}`);
  closeWs(wsB);
}

// ============================================================================
// 主流程
// ============================================================================

function cleanup() {
  for (const abs of createdFiles) {
    try { if (fs.existsSync(abs)) fs.unlinkSync(abs); } catch (_) { /* 忽略清理失败 */ }
  }
  removeTmpDir(TMP_ABS);
}

function main() {
  line('CHALK R5-1 三案例脚本化演示（固定种子 / 零第三方依赖 / 只经 Host API）');
  line(`种子 SEED=${SEED}；临时存档目录 ${TMP}（运行结束自动清理）`);
  fs.mkdirSync(TMP_ABS, { recursive: true });
  try {
    demoBuyItem();
    demoBattle();
    demoQuest();
    line('');
    line(`DEMO PASS：三案例 ${stepNo} 步，${asserts} 项断言全部通过（seed=${SEED}）`);
  } finally {
    cleanup();
  }
}

try {
  main();
} catch (e) {
  console.error('');
  console.error(`DEMO FAIL: ${e && e.message ? e.message : e}`);
  process.exitCode = 1;
  try { cleanup(); } catch (_) { /* 忽略 */ }
}
