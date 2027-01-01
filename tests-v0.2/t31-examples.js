'use strict';

// T-31 示例迁移（R3/RM-31）：examples-v0.2/ 的 7 套迁移示例 + 井字棋新游戏接入。
//   T-31-01 装载校验：8 套（7 迁移 + tictactoe）在 0.2 下全部 valid
//   T-31-02 迁移台账：规则数（脱糖后）不变、HP 溢出回滚约束已删除
//   T-31-03 battle：Damage/NextTurn 的 IF/ELSE 与 0.1 手写逐项一致；溢出伤害 CLAMP 钳 0 提交；击杀收尾链
//   T-31-04 card：溢出伤害 MAX(0,…) 钳 0 提交（不再 E_INVARIANT / EnemyHpNonNegative）
//   T-31-05 pokemon：Damage 三分支 IF/ELSE 与 0.1 矩阵一致；溢出伤害 CLAMP 钳 0 提交
//   T-31-06 dnd：CheckTotal 五分支 IF/ELSE（含嵌套）与 0.1 总值一致；ResolveSpell / SufferPoison 钳 0 提交
//   T-31-07 未改动三套（buy-item / quest / mud）行为不变：守卫 UNAVAILABLE、内容不变量 E_INVARIANT
//   T-31-08 tictactoe 新游戏接入：落子 / 三连 Win / 已占格 UNAVAILABLE（零改核心、0 新关键字）
//   T-31-09 版本门控：迁移写法在默认 0.1 下被拒（IF → E_PARSE_EXPECTED，MAX → E_SEM_AGG_POSITION）；
//           未改集合（quest / tictactoe）0.1 仍可装载

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');
const { createHost } = require('../src/host/api');

const EX = 'examples-v0.2';

function hostOk(env, msg) {
  assert.ok(env && env.ok === true, `${msg || 'expected Host ok'}: got ${env && env.code} ${env && env.message}`);
  return env;
}
function hostErr(env, code, msg) {
  assert.ok(env && env.ok === false, `${msg || 'expected Host error'} (got ok=${env && env.ok})`);
  assert.strictEqual(env.code, code, `${msg || 'Host error code'}: ${env.code} ${env.message}`);
  return env;
}
function unavailable(env, failedGoal, msg) {
  assert.ok(env && env.ok === false, `${msg || 'expected unavailable'}: got ok=${env && env.ok}`);
  assert.strictEqual(env.code, 'UNAVAILABLE', `${msg || 'unavailable'} code`);
  if (failedGoal) assert.strictEqual(env.data && env.data.failedGoal, failedGoal, `${msg || 'unavailable'} failedGoal=${env.data && env.data.failedGoal}`);
  return env;
}

function run() {
  const results = [];
  const tmp = makeTmpDir('t31');
  let seq = 0;
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };

  const host = createHost({ rootDir: ROOT, allowWrite: true, lang: '0.2' });

  function writeTmp(name, content) {
    const rel = `${tmp.rel}/${name}`;
    fs.writeFileSync(path.join(ROOT, rel), content, 'utf8');
    return rel;
  }
  function open(set, contentFile, extra = {}) {
    const env = hostOk(host.invoke('workspace.open', Object.assign({
      systemPaths: [`${EX}/${set}/system.chalk`],
      contentPaths: [`${EX}/${set}/${contentFile}`],
    }, extra)), `open ${set}`);
    return env.data.workspaceId;
  }
  function openWithContent(set, contentText, extra = {}) {
    const cp = writeTmp(`c${++seq}.chalkc`, contentText);
    const env = hostOk(host.invoke('workspace.open', Object.assign({
      systemPaths: [`${EX}/${set}/system.chalk`],
      contentPaths: [cp],
    }, extra)), `open ${set} (tmp content)`);
    return env.data.workspaceId;
  }
  function query(ws, sql) {
    const env = hostOk(host.invoke('query.run', { workspaceId: ws, query: sql }), `query ${sql}`);
    return env.data.rows;
  }
  function rows(ws, table) {
    return hostOk(host.invoke('table.read', { workspaceId: ws, name: table }), `table ${table}`).data.rows;
  }
  function execute(ws, command, args, expectedRevision, requestId) {
    return host.invoke('command.execute', { workspaceId: ws, command, args, expectedRevision, requestId });
  }
  function closeWs(ws) {
    if (ws) host.invoke('workspace.close', { workspaceId: ws });
  }

  try {
    // ---------- T-31-01 装载校验 ----------
    t('T-31-01/validate', '8 套 0.2 示例（7 迁移 + 井字棋）装载校验全部 valid', () => {
      const cases = [
        ['buy-item', ['content.chalkc']],
        ['battle', ['content.chalkc', 'content-mp.chalkc', 'content-finish.chalkc']],
        ['quest', ['content.chalkc', 'content-have5.chalkc', 'content-prereq.chalkc', 'content-bad-reward.chalkc']],
        ['card', ['duel.chalkc']],
        ['mud', ['world.chalkc']],
        ['pokemon', ['kanto.chalkc', 'kanto-finish.chalkc']],
        ['dnd', ['campaign.chalkc']],
        ['tictactoe', ['board.chalkc']],
      ];
      for (const [set, files] of cases) {
        for (const f of files) {
          const env = hostOk(host.invoke('workspace.validate', {
            systemPaths: [`${EX}/${set}/system.chalk`],
            contentPaths: [`${EX}/${set}/${f}`],
          }), `${set}/${f} validate`);
          assert.strictEqual(env.data.valid, true, `${set}/${f} valid`);
        }
      }
    });

    // ---------- T-31-02 迁移台账 ----------
    t('T-31-02/ledger', '规则数（脱糖后）与 0.1 一致；HP 溢出回滚约束已删（battle 1→0、card 2→1、pokemon 3→2、dnd 6→4）', () => {
      const expected = {
        battle: { rules: 7, constraints: 0 },
        card: { rules: 2, constraints: 1 },
        pokemon: { rules: 10, constraints: 2 },
        dnd: { rules: 11, constraints: 4 },
      };
      const contentOf = { battle: 'content.chalkc', card: 'duel.chalkc', pokemon: 'kanto.chalkc', dnd: 'campaign.chalkc' };
      for (const [set, exp] of Object.entries(expected)) {
        const env = hostOk(host.invoke('workspace.validate', {
          systemPaths: [`${EX}/${set}/system.chalk`],
          contentPaths: [`${EX}/${set}/${contentOf[set]}`],
        }), `${set} validate`);
        const s = env.data.summary;
        assert.strictEqual(s.rules, exp.rules, `${set} rules`);
        assert.strictEqual(s.constraints, exp.constraints, `${set} constraints`);
      }
    });

    // ---------- T-31-03 battle ----------
    t('T-31-03/battle', 'Damage/NextTurn IF/ELSE 等价 0.1；Fireball 43 伤打 40 HP → hp=0 提交；击杀→跳过→收尾', () => {
      // 1) IF/ELSE 与 0.1 手写逐项一致（4 组伤害 + 2 组下一位行动者）
      let ws = open('battle', 'content-finish.chalkc');
      assert.deepStrictEqual(query(ws, 'SELECT actor, target, skill, dmg FROM Damage WHERE actor <> target ORDER BY actor, target, skill'), [
        [1, 2, 1, 43], [1, 2, 2, 33], [2, 1, 1, 29], [2, 1, 2, 19],
      ], 'Damage 矩阵');
      assert.deepStrictEqual(query(ws, 'SELECT battle, actor, next_actor, next_side FROM NextTurn ORDER BY actor'), [
        [1, 1, 2, 1], [1, 2, 1, 0],
      ], 'NextTurn');
      closeWs(ws);

      // 2) 溢出伤害钳 0 提交（不再 E_INVARIANT / HpNonNegative）
      ws = open('battle', 'content.chalkc');
      let r = hostOk(execute(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 1 }, 0, 'b-over'), 'Fireball 溢出应钳 0 提交');
      assert.strictEqual(r.revision, 1);
      assert.deepStrictEqual(rows(ws, 'PlayerCharacter'), [[1, 1, 0, 100, 20], [1, 2, 1, 0, 0]], 'Slime 40−43 → 0；Hero mp 30→20');
      assert.deepStrictEqual(rows(ws, 'BattleState'), [[1, 2, 'ACTION', 1, 2]], '回合 1→2，行动权交 Slime（已阵亡）');
      assert.deepStrictEqual(query(ws, 'SELECT battle, active_side FROM EnemyAlive'), [[1, 1]], 'Hero 仍存活');
      closeWs(ws);

      // 3) 击杀收尾链：Slash 33 打 33 HP → hp=0；advance_turn 跳过阵亡者；finish_battle 收尾
      ws = open('battle', 'content-finish.chalkc');
      hostOk(execute(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'b-kill'));
      assert.deepStrictEqual(rows(ws, 'PlayerCharacter'), [[1, 1, 0, 100, 30], [1, 2, 1, 0, 0]], 'Slime 33−33 → 0');
      assert.deepStrictEqual(rows(ws, 'BattleState'), [[1, 2, 'ACTION', 1, 2]]);
      hostOk(execute(ws, 'advance_turn', { battle: 1 }, 1, 'b-adv'));
      assert.deepStrictEqual(rows(ws, 'BattleState'), [[1, 3, 'ACTION', 0, 1]], '跳过阵亡者后回到 Hero');
      hostOk(execute(ws, 'finish_battle', { battle: 1 }, 2, 'b-fin'));
      assert.deepStrictEqual(rows(ws, 'BattleState'), [[1, 4, 'FINISHED', 0, 1]], '终态 mode=FINISHED');
      unavailable(execute(ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 3, 'b-end'), 'CanUseSkill(battle, actor, target, skill)', '终态后不可再行动');
      closeWs(ws);
    });

    // ---------- T-31-04 card ----------
    t('T-31-04/card', '溢出伤害 MAX(0, enemy_hp−power) 钳 0 提交；EnemyDown 派生、手牌离手', () => {
      const ws = openWithContent('card', `CONTENT PACK "card-over" VERSION 1;
Card: (1, "Strike", 1, 4), (2, "Guard", 2, 1), (3, "Fireball", 3, 9);
RuleConfig: (1, 3);
Hand: (3);
DuelState: (1, 3, 5, 1);
`);
      const r = hostOk(execute(ws, 'play', { duel: 1, card: 3 }, 0, 'c-over'), 'Fireball 9 伤打 5 HP 应钳 0 提交');
      assert.strictEqual(r.revision, 1);
      assert.deepStrictEqual(rows(ws, 'DuelState'), [[1, 0, 0, 1]], 'mana 3→0，enemy_hp 5→0');
      assert.deepStrictEqual(rows(ws, 'Hand'), [], 'Fireball 离手');
      assert.deepStrictEqual(query(ws, 'SELECT duel FROM EnemyDown'), [[1]], 'EnemyDown 成立');
      unavailable(execute(ws, 'play', { duel: 1, card: 3 }, 1, 'c-after'), 'Playable(duel, card)', '结束后不可再出牌');
      closeWs(ws);
    });

    // ---------- T-31-05 pokemon ----------
    t('T-31-05/pokemon', 'Damage 三分支 IF/ELSE 矩阵与 0.1 一致；第二击溢出钳 0 提交并可结算经验', () => {
      let ws = open('pokemon', 'kanto.chalkc');
      assert.deepStrictEqual(query(ws, 'SELECT attacker, defender, move, dmg FROM Damage ORDER BY attacker, defender, move'), [
        [1, 1, 10, 28], [1, 1, 11, 25], [1, 1, 12, 70],
        [1, 2, 10, 78], [1, 2, 11, 8], [1, 2, 12, 24],
        [2, 1, 10, 25], [2, 1, 11, 22], [2, 1, 12, 62],
        [2, 2, 10, 70], [2, 2, 11, 7], [2, 2, 12, 21],
      ], 'Damage 12 组矩阵');
      hostOk(execute(ws, 'use_move', { attacker: 1, defender: 2, move: 10 }, 0, 'p-1'));
      assert.deepStrictEqual(rows(ws, 'Monster'), [[1, 1, 15, 0, 65], [2, 3, 15, 0, 2]], 'Thunderbolt 80→2');
      const r = hostOk(execute(ws, 'use_move', { attacker: 1, defender: 2, move: 10 }, 1, 'p-2'), '第二击 2−78 应钳 0 提交');
      assert.strictEqual(r.revision, 2);
      assert.deepStrictEqual(rows(ws, 'Monster'), [[1, 1, 15, 0, 65], [2, 3, 15, 0, 0]], '2−78 → 0');
      assert.deepStrictEqual(rows(ws, 'Knows'), [[1, 10, 13], [2, 11, 25]], 'PP 15→13（两次各 −1）');
      hostOk(execute(ws, 'award_exp', { attacker: 1, defender: 2 }, 2, 'p-3'));
      assert.deepStrictEqual(rows(ws, 'Defeated'), [[1, 2]], '击倒后可结算经验');
      closeWs(ws);

      // 免疫分支（raw<=0 且 pct=0 → 0）与保底分支（raw<=0 且 pct>0 → 1）走 IF/ELSE IF/ELSE
      ws = openWithContent('pokemon', `CONTENT PACK "kanto" VERSION 1;
Species: (1, "Pikachu", @electric, 55, 40, 35, 120), (2, "Raichu", @electric, 90, 80, 60, 180), (3, "Squirtle", @water, 48, 65, 50, 100), (4, "Sandshrew", @ground, 40, 50, 40, 80), (5, "Wimp", @water, 0, 0, 5, 10);
Move: (10, "Thunderbolt", @electric, 90, 15), (11, "Water Gun", @water, 40, 25), (12, "Mud Shot", @ground, 55, 15), (13, "Spark", @electric, 1, 5);
TypeChart: (@electric, @electric, 50), (@electric, @water, 200), (@electric, @ground, 0), (@water, @electric, 100), (@water, @water, 50), (@water, @ground, 200), (@ground, @electric, 200), (@ground, @water, 100), (@ground, @ground, 100);
LevelCurve: (1, 10), (15, 100), (16, 150), (17, 200);
Evolve: ;
Monster: (1, 1, 15, 0, 65), (2, 3, 15, 0, 80), (3, 4, 15, 0, 70), (4, 5, 1, 0, 5);
Knows: (1, 10, 15), (2, 11, 25), (4, 13, 5);
Defeated: ;
`);
      assert.deepStrictEqual(query(ws, 'SELECT defender, dmg FROM Damage WHERE attacker = 4 AND move = 13 ORDER BY defender'), [
        [1, 1], [2, 1], [3, 0], [4, 1],
      ], 'Wimp Spark：地免疫 0，其余保底 1');
      closeWs(ws);
    });

    // ---------- T-31-06 dnd ----------
    t('T-31-06/dnd', 'CheckTotal 五分支 IF/ELSE（含嵌套）总值与 0.1 一致；ResolveSpell / SufferPoison 钳 0 提交', () => {
      // 1) CheckTotal：normal / adv(高槽/低槽) / dis(低槽/高槽)
      let ws = openWithContent('dnd', `CONTENT PACK "dnd-check" VERSION 1;
Hero: (1, "Hero", 3, 2, 2), (2, "Mage", 1, 1, 2);
Spell: (1, "Firebolt", 1, 13, 8);
ConditionEffect: (@stunned, 0), (@poisoned, 3), (@blessed, 0);
HeroState: (1, 28, 2, 3, 0, false);
Monster: (1, "Goblin", 13);
Condition: ;
CheckDraw: (1, 1, "normal", 12, 1, 20), (1, 2, "adv", 12, 1, 15), (1, 2, "adv", 12, 2, 13), (1, 3, "dis", 12, 1, 11), (1, 3, "dis", 12, 2, 9), (2, 4, "adv", 10, 1, 5), (2, 4, "adv", 10, 2, 9), (2, 5, "dis", 10, 1, 7), (2, 5, "dis", 10, 2, 4);
`);
      assert.deepStrictEqual(query(ws, 'SELECT hero, seq, total FROM CheckTotal ORDER BY hero, seq'), [
        [1, 1, 23], [1, 2, 18], [1, 3, 12], [2, 4, 10], [2, 5, 5],
      ], 'CheckTotal 总值');
      assert.deepStrictEqual(query(ws, 'SELECT hero, seq FROM CheckPass ORDER BY hero, seq'), [
        [1, 1], [1, 2], [1, 3], [2, 4],
      ], 'CheckPass（dis 12 恰好等于 DC 通过；hero2 dis 5 < 10 不通过）');
      closeWs(ws);

      // 2) ResolveSpell：Firebolt 8 伤打 5 HP → 0 提交（MonsterHpNonNegative 已删）
      ws = openWithContent('dnd', `CONTENT PACK "dnd-clamp" VERSION 1;
Hero: (1, "Hero", 3, 2, 2);
Spell: (1, "Firebolt", 1, 13, 8);
ConditionEffect: (@stunned, 0), (@poisoned, 3), (@blessed, 0);
HeroState: (1, 20, 1, 2, 1, true);
Monster: (1, "Goblin", 5);
Condition: ;
CheckDraw: ;
`);
      let r = hostOk(execute(ws, 'resolve', { hero: 1, target: 1 }, 0, 'd-res'), '溢出法术伤害应钳 0 提交');
      assert.strictEqual(r.revision, 1);
      assert.deepStrictEqual(rows(ws, 'Monster'), [[1, 'Goblin', 0]], 'Goblin 5−8 → 0');
      assert.deepStrictEqual(rows(ws, 'HeroState'), [[1, 20, 1, 2, 0, false]], 'pending 清空');
      closeWs(ws);

      // 3) SufferPoison：中毒 tick 3 打 2 HP → 0 提交（HpNonNegative 已删）
      ws = openWithContent('dnd', `CONTENT PACK "dnd-poison" VERSION 1;
Hero: (1, "Hero", 3, 2, 2);
Spell: (1, "Firebolt", 1, 13, 8);
ConditionEffect: (@stunned, 0), (@poisoned, 3), (@blessed, 0);
HeroState: (1, 2, 1, 2, 0, false);
Monster: (1, "Goblin", 13);
Condition: (1, @poisoned, 2);
CheckDraw: ;
`);
      r = hostOk(execute(ws, 'poison', { hero: 1 }, 0, 'd-poi'), '中毒伤害应钳 0 提交');
      assert.strictEqual(r.revision, 1);
      assert.deepStrictEqual(rows(ws, 'HeroState'), [[1, 0, 1, 2, 0, false]], 'Hero 2−3 → 0');
      closeWs(ws);
    });

    // ---------- T-31-07 未改动的三套 ----------
    t('T-31-07/carried', 'buy-item 守卫 UNAVAILABLE；quest 内容负奖励仍 E_INVARIANT（NonNegativeInventory）；mud 初始仅 north 可走', () => {
      let ws = open('buy-item', 'content.chalkc');
      unavailable(execute(ws, 'buy', { player: 1, item: 2, quantity: 1 }, 0, 'bi-1'), 'gold >= (price * quantity)', '金币 50 < 100 不可购买');
      assert.strictEqual(rows(ws, 'Player')[0][2], 50, '金币不变');
      closeWs(ws);

      ws = open('quest', 'content-bad-reward.chalkc');
      hostOk(execute(ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'q-1'));
      const bad = hostErr(execute(ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'q-2'), 'E_INVARIANT', '负奖励仍为内容不变量违反');
      assert.strictEqual(bad.data.constraint, 'NonNegativeInventory');
      assert.strictEqual(bad.revision, 1, '回滚后 revision 不变');
      assert.deepStrictEqual(rows(ws, 'Player'), [[1, 1, 50]], '回滚后金币不变');
      closeWs(ws);

      ws = open('mud', 'world.chalkc');
      assert.deepStrictEqual(query(ws, 'SELECT dir FROM CanGo WHERE who = 1 ORDER BY dir'), [['north']], '初始仅 north（west 上锁）');
      assert.deepStrictEqual(query(ws, 'SELECT who, room FROM LockedFor'), [[1, 4]], '初始 Cellar 上锁');
      closeWs(ws);
    });

    // ---------- T-31-08 井字棋新游戏接入 ----------
    t('T-31-08/tictactoe', '新游戏井字棋：落子 5 步 → Win(X)；已占格落子 UNAVAILABLE(NOT Filled(x, y))', () => {
      const ws = open('tictactoe', 'board.chalkc');
      assert.deepStrictEqual(query(ws, 'SELECT m FROM Win'), [], '空盘无胜者');
      const moves = [
        [{ x: 0, y: 0, m: 'X' }, 0], [{ x: 1, y: 0, m: 'O' }, 1], [{ x: 0, y: 1, m: 'X' }, 2],
        [{ x: 1, y: 1, m: 'O' }, 3], [{ x: 0, y: 2, m: 'X' }, 4],
      ];
      for (const [args, rev] of moves) hostOk(execute(ws, 'place', args, rev, `tt-${rev}`));
      assert.deepStrictEqual(query(ws, 'SELECT m FROM Win'), [['X']], 'X 占满左列三连获胜');
      assert.deepStrictEqual(query(ws, 'SELECT COUNT(*) AS n FROM Cell'), [[5]], '盘面 5 子');
      const occ = unavailable(execute(ws, 'place', { x: 0, y: 0, m: 'O' }, 5, 'tt-occ'), 'NOT Filled(x, y)', '已占格不可落子');
      assert.strictEqual(occ.revision, 5);
      closeWs(ws);
    });

    // ---------- T-31-09 版本门控 ----------
    t('T-31-09/gate', '迁移写法在 0.1 下被拒（battle/dnd/pokemon E_PARSE_EXPECTED、card E_SEM_AGG_POSITION）；quest/tictactoe 0.1 可装载', () => {
      const v = (set, content) => runCli(['validate', '--system', `${EX}/${set}/system.chalk`, '--content', `${EX}/${set}/${content}`, '--json'], { lang: '0.1' }).json;
      let r = v('battle', 'content.chalkc');
      assert.ok(r && r.ok === false, 'battle 在 0.1 应被拒');
      assert.strictEqual(r.code, 'E_PARSE_EXPECTED', `battle 0.1 code=${r.code}`);
      r = v('dnd', 'campaign.chalkc');
      assert.strictEqual(r.code, 'E_PARSE_EXPECTED', `dnd 0.1 code=${r.code}`);
      r = v('pokemon', 'kanto.chalkc');
      assert.strictEqual(r.code, 'E_PARSE_EXPECTED', `pokemon 0.1 code=${r.code}`);
      r = v('card', 'duel.chalkc');
      assert.strictEqual(r.code, 'E_SEM_AGG_POSITION', `card 0.1 code=${r.code}`);
      for (const [set, f] of [['quest', 'content.chalkc'], ['tictactoe', 'board.chalkc'], ['buy-item', 'content.chalkc'], ['mud', 'world.chalkc']]) {
        const ok = v(set, f);
        assert.ok(ok && ok.ok === true && ok.data.valid === true, `${set} 在 0.1 下仍应可装载: ${ok && ok.code} ${ok && ok.message}`);
      }
    });
  } finally {
    removeTmpDir(tmp);
  }

  return results;
}

module.exports = { run };
