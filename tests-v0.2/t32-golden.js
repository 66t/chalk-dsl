'use strict';

// T-32 0.2 golden 期望迁移（R3/RM-32 建立；13 §7.6）。
//   T-32-01 golden 全量：0.2 golden 13 用例 / 127 步全部通过，双跑字节一致，期望一致
//   T-32-02 防回滚守卫：0.2 期望中无 HP 旧约束名（HpNonNegative / EnemyHpNonNegative / MonsterHpNonNegative）；
//           E_INVARIANT 仅出现在 quest-bad-reward（真不变量 NonNegativeInventory）
//   T-32-03 battle 溢出钳 0：43 伤打 40 HP → committed hp 40→0，revision+1（0.1 为 E_INVARIANT 回滚）
//   T-32-04 card 溢出钳 0：9 伤打 5 HP → committed enemy_hp 5→0、mana 3→0，EnemyDown 出现（0.1 为回滚）
//   T-32-05 pokemon 溢出钳 0：80→2→0 提交，PP 14→13；随后 award_exp 可发（0.1 第二击回滚）
//   T-32-06 行为等价：0.1 与 0.2 golden 同名 9 用例逐步骤等价（差异仅语言版本/约束清单/路径/requestId）
//   T-32-07 0.1 归档保留：0.1 golden 10 个期望仍在且仍断言旧回滚语义（0.1 冻结面未改，DEC-04）
//   T-32-08 tictactoe 新游戏 golden：5 步落子 Win(X)，第 6 步已占格 UNAVAILABLE(NOT Filled(x, y))

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./lib/harness');
const { runAll, CASES_REL, EXPECTED_DIR_REL } = require('./golden/run.js');

const OLD_HP_CONSTRAINTS = ['HpNonNegative', 'EnemyHpNonNegative', 'MonsterHpNonNegative'];

function readExpected(relDir, id) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relDir, `${id}.json`), 'utf8'));
}

// T-32-06：去掉只应随语言版本/约束清单/路径/requestId 变化的字段，其余必须与 0.1 逐字节等价。
function stripForParity(value) {
  if (Array.isArray(value)) return value.map(stripForParity);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) {
      if (['requestId', 'languageVersion', 'sha256', 'bytes', 'checksum', 'lang', 'inputs', 'id'].includes(k)) continue;
      out[k] = stripForParity(value[k]);
    }
    if (out.validate && out.validate.summary) out.validate.summary.constraints = 'x';
    if (Array.isArray(out.objects)) out.objects = out.objects.filter(o => o.kind !== 'constraint');
    return out;
  }
  return value;
}

function stepOf(exp, id) {
  const s = exp.steps.find(x => x.id === id);
  assert.ok(s, `期望中缺少步骤 ${id}`);
  return s;
}

function run() {
  const results = [];
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, CASES_REL), 'utf8'));
  const expectedDir = path.join(ROOT, EXPECTED_DIR_REL);

  // ---------- T-32-01 0.2 golden 全量 ----------
  t('T-32-01/golden-run', '0.2 golden 13 用例 / 127 步全过，双跑字节一致，期望一致', () => {
    const r = runAll({ quiet: true });
    assert.strictEqual(r.cases, 13, `cases=${r.cases}`);
    assert.strictEqual(r.steps, 127, `steps=${r.steps}`);
    assert.strictEqual(r.failed, 0, `failed=${r.failed}: ${JSON.stringify(r.failures).slice(0, 300)}`);
    assert.strictEqual(r.passed, 13, `passed=${r.passed}`);
    assert.strictEqual(r.doubleFail, 0, `doubleFail=${r.doubleFail}`);
    const ids = manifest.cases.map(c => c.id).sort();
    assert.deepStrictEqual(ids, [
      'battle-finish', 'battle-overflow', 'buy-item', 'card-duel', 'card-overflow', 'dnd-chain',
      'mud-explore', 'pokemon-finish', 'pokemon-overflow', 'quest-bad-reward', 'quest-complete',
      'quest-prereq', 'tictactoe-place',
    ], 'golden 用例清单');
  });

  // ---------- T-32-02 防回滚守卫 ----------
  t('T-32-02/no-hp-rollback', '0.2 期望无 HP 旧约束名；E_INVARIANT 仅 quest-bad-reward（真不变量）', () => {
    const files = fs.readdirSync(expectedDir).filter(f => f.endsWith('.json')).sort();
    assert.strictEqual(files.length, 13, `期望文件数=${files.length}`);
    const invariantFiles = [];
    for (const f of files) {
      const text = fs.readFileSync(path.join(expectedDir, f), 'utf8');
      for (const name of OLD_HP_CONSTRAINTS) {
        assert.ok(!text.includes(name), `${f} 仍含旧 HP 约束名 ${name}`);
      }
      if (text.includes('E_INVARIANT')) invariantFiles.push(f);
      const j = JSON.parse(text);
      assert.strictEqual(j.lang, '0.2', `${f} lang`);
      assert.strictEqual(j.validate.summary.languageVersion, '0.2', `${f} languageVersion`);
    }
    assert.deepStrictEqual(invariantFiles, ['quest-bad-reward.json'], `仅内容不变量用例可含 E_INVARIANT: ${invariantFiles.join(',')}`);
    const bad = readExpected(EXPECTED_DIR_REL, 'quest-bad-reward');
    const fail = stepOf(bad, 'ex-complete-bad');
    assert.strictEqual(fail.ok, false, 'quest-bad-reward 仍失败');
    assert.strictEqual(fail.code, 'E_INVARIANT', `code=${fail.code}`);
    assert.strictEqual(fail.data.constraint, 'NonNegativeInventory', `constraint=${fail.data.constraint}`);
  });

  // ---------- T-32-03 battle 溢出钳 0 ----------
  t('T-32-03/battle-overflow', 'battle：43 伤打 40 HP → committed hp 40→0、mp 30→20、turn+1；约束 1→0', () => {
    const exp = readExpected(EXPECTED_DIR_REL, 'battle-overflow');
    assert.strictEqual(exp.validate.summary.constraints, 0, 'constraints');
    assert.strictEqual(exp.validate.valid, true, 'valid');
    const ex = stepOf(exp, 'ex-fireball');
    assert.strictEqual(ex.ok, true, `ex-fireball ok=${ex.ok} ${ex.code || ''}`);
    assert.strictEqual(ex.result.status, 'committed', `status=${ex.result.status}`);
    assert.strictEqual(ex.revision, 1, `revision=${ex.revision}`);
    const pc = ex.result.diff.find(d => d.table === 'PlayerCharacter');
    assert.ok(pc, 'diff 中应有 PlayerCharacter');
    const row = pc.changed.find(c => JSON.stringify(c.key) === '[1,2]');
    assert.ok(row, 'diff 中应有 PlayerCharacter(1,2)');
    const hp = row.changes.find(c => c.column === 'hp');
    assert.ok(hp, 'PlayerCharacter(1,2) 应有 hp 变化');
    assert.deepStrictEqual([hp.before, hp.after], [40, 0], 'hp 40→0');
    const actorMp = pc.changed.find(c => JSON.stringify(c.key) === '[1,1]').changes.find(c => c.column === 'mp');
    assert.deepStrictEqual([actorMp.before, actorMp.after], [30, 20], 'mp 30→20');
    assert.deepStrictEqual(stepOf(exp, 't-pc').rows, [[1, 1, 0, 100, 20], [1, 2, 1, 0, 0]], '末态 PlayerCharacter');
    assert.deepStrictEqual(stepOf(exp, 't-state').rows, [[1, 2, 'ACTION', 1, 2]], '末态 BattleState（行动已切换）');
  });

  // ---------- T-32-04 card 溢出钳 0 ----------
  t('T-32-04/card-overflow', 'card：Fireball 9 伤打 5 HP → committed enemy_hp 5→0、mana 3→0，EnemyDown 出现；约束 2→1', () => {
    const exp = readExpected(EXPECTED_DIR_REL, 'card-overflow');
    assert.strictEqual(exp.validate.summary.constraints, 1, 'constraints（仅剩 ManaNonNegative）');
    assert.ok(exp.objects.some(o => o.kind === 'constraint' && o.name === 'ManaNonNegative'), '保留 ManaNonNegative');
    const ex = stepOf(exp, 'ex-play3');
    assert.strictEqual(ex.ok, true, `ex-play3 ok=${ex.ok} ${ex.code || ''}`);
    assert.strictEqual(ex.result.status, 'committed', `status=${ex.result.status}`);
    const ds = ex.result.diff.find(d => d.table === 'DuelState');
    assert.ok(ds, 'diff 中应有 DuelState');
    const drow = ds.changed.find(c => JSON.stringify(c.key) === '[1]');
    assert.ok(drow, 'diff 中应有 DuelState(1)');
    const ch = drow.changes;
    assert.deepStrictEqual([ch.find(c => c.column === 'enemy_hp').before, ch.find(c => c.column === 'enemy_hp').after], [5, 0], 'enemy_hp 5→0');
    assert.deepStrictEqual([ch.find(c => c.column === 'mana').before, ch.find(c => c.column === 'mana').after], [3, 0], 'mana 3→0');
    const hand = ex.result.diff.find(d => d.table === 'Hand');
    assert.deepStrictEqual(hand.removed, [[3]], '手牌 3 移除');
    assert.deepStrictEqual(stepOf(exp, 't-state').rows, [[1, 0, 0, 1]], '末态 DuelState');
    assert.deepStrictEqual(stepOf(exp, 't-hand').rows, [], '末态 Hand 空');
    assert.deepStrictEqual(stepOf(exp, 'q-enem').rows, [[1]], 'EnemyDown 出现');
  });

  // ---------- T-32-05 pokemon 溢出钳 0 ----------
  t('T-32-05/pokemon-overflow', 'pokemon：80→2→0 钳 0 提交（PP 14→13），随后 award_exp 可发；约束 3→2', () => {
    const exp = readExpected(EXPECTED_DIR_REL, 'pokemon-overflow');
    assert.strictEqual(exp.validate.summary.constraints, 2, 'constraints（HpWithinMax + PpNonNegative）');
    const m1 = stepOf(exp, 'ex-move1');
    assert.strictEqual(m1.ok, true, `ex-move1 ok=${m1.ok}`);
    assert.strictEqual(m1.revision, 1, 'ex-move1 revision');
    assert.deepStrictEqual(stepOf(exp, 't-monster1').rows, [[1, 1, 15, 0, 65], [2, 3, 15, 0, 2]], '首击 80→2');
    const m2 = stepOf(exp, 'ex-move2');
    assert.strictEqual(m2.ok, true, `ex-move2 ok=${m2.ok} ${m2.code || ''}`);
    assert.strictEqual(m2.result.status, 'committed', `ex-move2 status=${m2.result.status}`);
    assert.strictEqual(m2.revision, 2, 'ex-move2 revision=2（提交而非回滚）');
    const mon = m2.result.diff.find(d => d.table === 'Monster');
    const mrow = mon.changed.find(c => JSON.stringify(c.key) === '[2]');
    assert.ok(mrow, 'diff 中应有 Monster(2)');
    const hp = mrow.changes.find(c => c.column === 'hp');
    assert.deepStrictEqual([hp.before, hp.after], [2, 0], '第二击 hp 2→0');
    assert.deepStrictEqual(stepOf(exp, 't-monster2').rows, [[1, 1, 15, 0, 65], [2, 3, 15, 0, 0]], '末态 Monster');
    assert.deepStrictEqual(stepOf(exp, 't-knows').rows, [[1, 10, 13], [2, 11, 25]], 'PP 15→14→13');
    const expStep = stepOf(exp, 'ex-exp');
    assert.strictEqual(expStep.ok, true, `ex-exp ok=${expStep.ok} ${expStep.code || ''}`);
    assert.strictEqual(expStep.result.status, 'committed', 'ex-exp committed');
    assert.deepStrictEqual(stepOf(exp, 't-defeated').rows, [[1, 2]], 'Defeated 增 (1,2)');
  });

  // ---------- T-32-06 行为等价（0.1 vs 0.2） ----------
  t('T-32-06/parity', '0.1/0.2 golden 同名 9 用例逐步骤等价（差异仅语言版本/约束清单/路径/requestId）', () => {
    const pairs = [
      ['buy-item', 'buy-item'],
      ['battle-finish', 'battle-finish'],
      ['quest-complete', 'quest-complete'],
      ['quest-prereq', 'quest-prereq'],
      ['quest-bad-reward', 'quest-bad-reward'],
      ['card-duel', 'card-duel'],
      ['mud-explore', 'mud-explore'],
      ['pokemon-finish', 'pokemon-finish'],
      ['dnd-chain', 'dnd-chain'],
    ];
    for (const [a, b] of pairs) {
      const x = stripForParity(readExpected('tests/golden/expected', a));
      const y = stripForParity(readExpected(EXPECTED_DIR_REL, b));
      assert.deepStrictEqual(y, x, `${a} 与 ${b} 行为不一致`);
    }
  });

  // ---------- T-32-07 0.1 golden 归档保留 ----------
  t('T-32-07/v01-archive', '0.1 golden 10 个期望原样保留，仍断言旧回滚语义（0.1 冻结面未改）', () => {
    const dir01 = 'tests/golden/expected';
    const files = fs.readdirSync(path.join(ROOT, dir01)).filter(f => f.endsWith('.json')).sort();
    assert.strictEqual(files.length, 10, `0.1 期望文件数=${files.length}`);
    const rollback = readExpected(dir01, 'battle-rollback');
    const ex = stepOf(rollback, 'ex-fireball');
    assert.strictEqual(ex.ok, false, '0.1 battle-rollback 仍失败');
    assert.strictEqual(ex.code, 'E_INVARIANT', `0.1 code=${ex.code}`);
    assert.strictEqual(ex.data.constraint, 'HpNonNegative', `0.1 constraint=${ex.data.constraint}`);
    assert.strictEqual(rollback.validate.summary.languageVersion, '0.9-r1', '0.1 languageVersion');
    for (const [id, name] of [['battle-finish', 'HpNonNegative'], ['card-duel', 'EnemyHpNonNegative'],
      ['dnd-chain', 'HpNonNegative'], ['pokemon-finish', 'HpNonNegative']]) {
      const text = fs.readFileSync(path.join(ROOT, dir01, `${id}.json`), 'utf8');
      assert.ok(text.includes(name), `0.1 ${id} 期望应保留 ${name}`);
    }
  });

  // ---------- T-32-08 tictactoe 新游戏 golden ----------
  t('T-32-08/tictactoe', 'tictactoe golden：5 步落子 Win(X)；第 6 步已占格 UNAVAILABLE(NOT Filled(x, y))；constraints 0', () => {
    const exp = readExpected(EXPECTED_DIR_REL, 'tictactoe-place');
    assert.strictEqual(exp.validate.summary.constraints, 0, 'constraints');
    assert.deepStrictEqual(stepOf(exp, 'q-win0').rows, [], '空盘无胜者');
    for (let i = 1; i <= 5; i++) {
      const s = stepOf(exp, `ex-m${i}`);
      assert.strictEqual(s.ok, true, `ex-m${i} ok=${s.ok}`);
      assert.strictEqual(s.result.status, 'committed', `ex-m${i} committed`);
    }
    assert.deepStrictEqual(stepOf(exp, 'q-win1').rows, [['X']], 'Win(X)');
    const block = stepOf(exp, 'ex-m6-block');
    assert.strictEqual(block.ok, false, '已占格被拒');
    assert.strictEqual(block.code, 'UNAVAILABLE', `code=${block.code}`);
    assert.strictEqual(block.data.failedGoal, 'NOT Filled(x, y)', `failedGoal=${block.data.failedGoal}`);
    assert.deepStrictEqual(stepOf(exp, 't-cell').rows,
      [[0, 0, 'X'], [0, 1, 'X'], [0, 2, 'X'], [1, 0, 'O'], [1, 1, 'O']], '末态 Cell');
  });

  return results;
}

module.exports = { run };
