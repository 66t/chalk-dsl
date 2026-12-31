#!/usr/bin/env node
'use strict';

/**
 * CHALK 0.2 边界语义演示（R3/RM-33）—— HP 截断 vs 真不变量回滚
 *
 * 背景：01 §5.1 指出 0.1 的 `scripts/demo-three-cases.js` 把「溢出伤害 → CONSTRAINT 回滚」当特性演示
 * （HpNonNegative / E_INVARIANT）。0.2 的三分模型（计算 / 截断 / 不变量，见 docs/0.2/13-SPEC-0.2-DRAFT.md §4）：
 *   - 边界（溢出伤害、扣血到 0）是正常业务状态转移 → 用 `MAX/MIN/CLAMP` 截断后 **提交**；
 *   - `CONSTRAINT` 只拦真正的数据不变量（内容非法 / 写入负值）。
 *
 * 本演示用 0.2 语言版本 + `examples-v0.2/` 固定种子复跑三条链：
 *   1. battle：Fireball 43 伤打 40 HP → CLAMP 钳 0 提交（0.1 下是 E_INVARIANT 回滚）；
 *   2. card：Fireball 9 伤打 5 HP → MAX(0, …) 钳 0 提交，`EnemyDown` 成立；
 *   3. quest：内容包 reward_qty=-1（真不变量）→ `E_INVARIANT` / `NonNegativeInventory` 整事务回滚。
 * 0.1 基线演示仍由 `scripts/demo-three-cases.js` 保留（0.1 冻结面，见 DEC-04）。
 *
 * - 只经 Host API（src/host/api.js），零第三方依赖，固定种子 SEED，无真实时钟/无随机源。
 * - 运行：node scripts/demo-boundary-02.js（任意 cwd；脚本按自身位置定位仓库根）。
 * - 退出码：0 = 全部断言通过；1 = 断言失败（打印失败步骤并清理临时文件）。
 */

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../tests/helpers/tmp-clean');
const { createHost } = require(path.join(__dirname, '..', 'src', 'host', 'api.js'));

const ROOT = path.resolve(__dirname, '..');
const SEED = 20261227;
const EX = 'examples-v0.2';
const TMP = tmpRel(`demo-boundary-02-${process.pid}`);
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

const host = createHost({ rootDir: ROOT, allowWrite: true, lang: '0.2' });

function openWs(set, contentRel) {
  const env = host.invoke('workspace.open', {
    systemPaths: [`${EX}/${set}/system.chalk`],
    contentPaths: [contentRel || `${EX}/${set}/content.chalkc`],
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

function exec(ws, command, args, rev, requestId) {
  return host.invoke('command.execute', {
    workspaceId: ws, command, args, expectedRevision: rev, requestId,
  });
}

function expectError(env, code, label) {
  must(env.ok === false, `${label}: 期望错误 ${code}，实际 ok=true`);
  must(env.code === code, `${label}: 期望错误码 ${code}，实际 ${env.code}（${env.message}）`);
  return env;
}

function writeTmp(name, content) {
  fs.mkdirSync(TMP_ABS, { recursive: true });
  const rel = `${TMP}/${name}`;
  fs.writeFileSync(path.join(ROOT, rel), content, 'utf8');
  if (!createdFiles.includes(name)) createdFiles.push(name);
  return rel;
}

// ============================================================================
// 案例一：battle —— 溢出伤害 CLAMP 钳 0 提交
// ============================================================================

function demoBattleClamp() {
  section('案例一 battle：溢出伤害 → CLAMP(…, 0, max_hp) 截断后提交（0.2）');
  line(`系统 examples-v0.2/battle/system.chalk；内容 ${EX}/battle/content.chalkc（Slime.hp=40，Fireball 伤害 43）`);

  const open = openWs('battle');
  const ws = open.workspaceId;
  eq(open.revision, 0, 'battle 初始 revision');
  eq(rows(ws, 'PlayerCharacter'), [[1, 1, 0, 100, 30], [1, 2, 1, 40, 0]], '初始 PlayerCharacter');
  step(`workspace.open ${EX}/battle（seed=${SEED}）→ revision=0；PlayerCharacter=${j(rows(ws, 'PlayerCharacter'))}`);

  const over = exec(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 1 }, 0, 'demo2-b-overflow');
  must(over.ok === true, `溢出伤害应提交，实际 ${over.code} ${over.message}`);
  eq(over.data.result.status, 'committed', '溢出伤害结果状态');
  eq(over.revision, 1, '溢出伤害 revision 0→1');
  eq(rows(ws, 'PlayerCharacter'), [[1, 1, 0, 100, 20], [1, 2, 1, 0, 0]], '溢出伤害后 PlayerCharacter（hp 钳 0）');
  eq(rows(ws, 'BattleState'), [[1, 2, 'ACTION', 1, 2]], '溢出伤害后 BattleState');
  step(`execute use_skill(1,1,2,1)（Fireball 43 伤 > Slime.hp 40 → CLAMP(-3, 0, 40) = 0）→ committed rev 0→1；Slime.hp 40→0、Hero.mp 30→20；无 E_INVARIANT`);

  const saveRel = writeTmp('battle-clamp.save.json', '');
  const saved = host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'demo2-b-save', savePath: saveRel });
  must(saved.ok === true, `save.save 失败: ${saved.code} ${saved.message}`);
  const rp = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel });
  must(rp.ok === true, `save.replay 失败: ${rp.code} ${rp.message}`);
  eq(rp.data.steps, 1, '钳 0 提交后的 replay 步数');
  eq(rp.data.revision, 1, '钳 0 提交后的 replay revision');
  step(`save.save → save.replay：steps=${rp.data.steps} revision=${rp.data.revision}（钳 0 是正常提交，进入动作日志并可重放）`);
  closeWs(ws);
}

// ============================================================================
// 案例二：card —— MAX(0, enemy_hp - power) 钳 0 提交
// ============================================================================

function demoCardClamp() {
  section('案例二 card：MAX(0, enemy_hp - power) 钳 0 提交，EnemyDown 成立（0.2）');
  line(`系统 ${EX}/card/system.chalk；夹具 DuelState(1, mana=3, enemy_hp=5, turn=1)，手牌 3=Fireball（cost 3, power 9）`);

  const content = writeTmp('card-overflow.chalkc', [
    'CONTENT PACK "card-duel" VERSION 1;',
    'Card: (1, "Strike", 1, 4), (2, "Guard", 2, 1), (3, "Fireball", 3, 9);',
    'RuleConfig: (1, 3);',
    'Hand: (1), (2), (3);',
    'DuelState: (1, 3, 5, 1);',
    '',
  ].join('\n'));

  const open = openWs('card', content);
  const ws = open.workspaceId;
  eq(rows(ws, 'DuelState'), [[1, 3, 5, 1]], '初始 DuelState');
  eq(q(ws, 'SELECT duel FROM EnemyDown'), [], '初始无胜者');
  step(`workspace.open card 溢出夹具 → DuelState=${j(rows(ws, 'DuelState'))} EnemyDown=${j(q(ws, 'SELECT duel FROM EnemyDown'))}`);

  const play = exec(ws, 'play', { duel: 1, card: 3 }, 0, 'demo2-c-overflow');
  must(play.ok === true, `溢出出牌应提交，实际 ${play.code} ${play.message}`);
  eq(play.data.result.status, 'committed', '溢出出牌结果状态');
  eq(rows(ws, 'DuelState'), [[1, 0, 0, 1]], '溢出出牌后 DuelState（enemy_hp 钳 0、mana 3→0）');
  eq(rows(ws, 'Hand'), [[1], [2]], '溢出出牌后 Hand（移除 Fireball）');
  eq(q(ws, 'SELECT duel FROM EnemyDown'), [[1]], '溢出出牌后 EnemyDown');
  step(`execute play(1,3)（Fireball 9 伤 > enemy_hp 5 → MAX(0, -4) = 0）→ committed rev 0→1；DuelState=${j(rows(ws, 'DuelState'))}；EnemyDown=${j(q(ws, 'SELECT duel FROM EnemyDown'))}`);
  closeWs(ws);
}

// ============================================================================
// 案例三：quest —— 真不变量仍然回滚（内容包 reward_qty = -1）
// ============================================================================

function demoQuestInvariant() {
  section('案例三 quest：真不变量仍回滚——内容包 reward_qty=-1 → E_INVARIANT（0.2 保留）');
  line(`系统 ${EX}/quest/system.chalk；夹具 ${EX}/quest/content-bad-reward.chalkc（Quest 1 reward_qty = -1，内容非法）`);

  const open = openWs('quest', `${EX}/quest/content-bad-reward.chalkc`);
  const ws = open.workspaceId;
  const acc = exec(ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'demo2-q-accept');
  must(acc.ok === true && acc.data.result.status === 'committed', 'accept_quest 应提交');
  step(`execute accept_quest(1,1) @rev0 → committed rev 0→1；PlayerQuest=${j(rows(ws, 'PlayerQuest'))}`);

  const bad = expectError(exec(ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'demo2-q-bad'), 'E_INVARIANT', '奖励数量为负');
  eq(bad.data.constraint, 'NonNegativeInventory', '回滚约束名');
  eq(bad.revision, 1, '回滚 revision 不变');
  eq(rows(ws, 'Inventory'), [[1, 1, 5]], '回滚后 Inventory 未变');
  eq(rows(ws, 'PlayerQuest'), [[1, 1, 'accepted', 0]], '回滚后 PlayerQuest 未变');
  step(`execute complete_quest(1,1) @rev1（EFFECTS 写 Inventory(1,2,-1) 违反真不变量 NonNegativeInventory）→ E_INVARIANT constraint=${bad.data.constraint}；整事务回滚，revision 保持 ${bad.revision}`);
  closeWs(ws);
}

// ============================================================================

function cleanup() {
  for (const abs of createdFiles) {
    try {
      const p = path.join(ROOT, TMP, abs);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch (_) { /* 忽略清理失败 */ }
  }
  removeTmpDir(TMP_ABS);
}

function main() {
  line('CHALK 0.2 边界语义演示（0.2 语言版本 / 固定种子 / 只经 Host API）');
  line(`种子 SEED=${SEED}；临时目录 ${TMP}（运行结束自动清理）`);
  try {
    demoBattleClamp();
    demoCardClamp();
    demoQuestInvariant();
    line('');
    line(`DEMO PASS：0.2 边界演示 ${stepNo} 步，${asserts} 项断言全部通过（seed=${SEED}）`);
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
