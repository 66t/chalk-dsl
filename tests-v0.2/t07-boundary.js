'use strict';

// T-07 边界函数（S-07）用例（13 §7.3；R2/RM-23 建立）。
//   T-07-01 MAX/MIN 基础求值（含相等）
//   T-07-02 CLAMP 三态 / lo=hi / lo>hi / 嵌套
//   T-07-03 表达式位置：规则赋值、查询 SELECT 标量、ORDER BY 标量
//   T-07-04 元数/类型错误（DEC-03 定案）：均带 line/col
//   T-07-05 聚合契约不变：查询 1 参 MAX/MIN 聚合 0.1/0.2 一致
//   T-07-06 HP 下限：超额伤害钳 0、无 E_INVARIANT
//   T-07-07 HP 上限：治疗超额钳 max_hp
//   T-07-08 MP 守卫：mp<cost → UNAVAILABLE；mp>=cost 正常扣
//   T-07-09 护盾吸收：盾吸收 + HP 钳 0
//   T-07-10 金币守卫 + 负值不变量：UNAVAILABLE / E_INVARIANT
//   T-07-11 封顶：MIN(raw,cap)
// T-07-12（回归门槛）由 run.js 整体与 run-all 覆盖。

const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const D = 'tests-v0.2/fixtures/t07';
const C = D + '/base.chalkc';

function j(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 160)}`);
  return r.json;
}
function validate(sys, cont = C, lang = '0.2') {
  return j(runCli(['validate', '--system', sys, '--content', cont, '--json'], { lang }), `validate ${sys}`);
}
function query(sys, sql, cont = C, lang = '0.2') {
  return j(runCli(['query', '--system', sys, '--content', cont, '--query', sql, '--json'], { lang }), `query ${sql}`);
}
function runCmd(sys, cont, cmd, args, saveOut) {
  return j(runCli(['run', '--system', sys, '--content', cont, '--command', cmd,
    '--args', JSON.stringify(args), '--execute', '--save-out', saveOut, '--json'], { lang: '0.2' }), `run ${cmd}`);
}

function run() {
  const results = [];
  const tmp = makeTmpDir('t07');
  const rel = (n) => `${tmp.rel}/${n}`;
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 320) }); }
  };

  try {
    // ---------- T-07-01 MAX/MIN ----------
    t('T-07-01/max-min', 'MAX/MIN 基础求值（含相等）[[1,6,5,4],[2,4,3,3],[3,5,5,4]]', () => {
      const q = query(D + '/calc.chalk', 'SELECT * FROM Calc ORDER BY id');
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 6, 5, 4], [2, 4, 3, 3], [3, 5, 5, 4]]);
    });

    // ---------- T-07-02 CLAMP 三态 / lo=hi / lo>hi / 嵌套 ----------
    t('T-07-02/clamp', 'CLAMP -5→0/5→5/15→10、lo=hi、lo>hi→hi、嵌套 MAX 上界', () => {
      const q = query(D + '/clamp3.chalk', 'SELECT * FROM All ORDER BY id', D + '/clamp3.chalkc');
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 0, 5, 3, 0], [2, 5, 5, 3, 5], [3, 10, 5, 3, 6]]);
    });

    // ---------- T-07-03 表达式位置 ----------
    t('T-07-03/positions', '查询 SELECT 标量与 ORDER BY 标量位置可用 MAX(a,b)', () => {
      const s = query(D + '/agg.chalk', 'SELECT id, MAX(base, mod) AS m FROM Hero ORDER BY id');
      assert.strictEqual(s.ok, true, `${s.code} ${s.message}`);
      assert.deepStrictEqual(s.data.rows, [[1, 6], [2, 4], [3, 5]]);
      const o = query(D + '/agg.chalk', 'SELECT id FROM Hero ORDER BY MAX(base, mod) DESC');
      assert.strictEqual(o.ok, true, `${o.code} ${o.message}`);
      assert.deepStrictEqual(o.data.rows, [[1], [3], [2]]);
    });

    // ---------- T-07-04 元数/类型错误 ----------
    const badCases = [
      ['bad-max1', 'E_SEM_AGG_POSITION'],
      ['bad-max3', 'E_SEM_AGG_POSITION'],
      ['bad-clamp2', 'E_SEM_ARITY'],
      ['bad-clamp1', 'E_SEM_ARITY'],
      ['bad-type-max', 'E_TYPE_MISMATCH'],
      ['bad-type-clamp', 'E_TYPE_MISMATCH'],
    ];
    for (const [name, code] of badCases) {
      t(`T-07-04/${name}`, `${name} → ${code}（带 line/col）`, () => {
        const v = validate(D + '/' + name + '.chalk');
        assert.strictEqual(v.ok, false, '应为拒绝');
        assert.strictEqual(v.code, code, `期望 ${code}，实际 ${v.code}: ${v.message}`);
        const d = v.data.diagnostics[0];
        assert.ok(d.line != null && d.col != null, `line/col 应非空: ${d.line}/${d.col}`);
      });
    }

    // ---------- T-07-05 聚合契约不变 ----------
    t('T-07-05/agg', '查询 1 参 MAX/MIN 聚合 0.1/0.2 一致（MAX=6/MIN=3/COUNT=3）', () => {
      const a2 = query(D + '/agg.chalk', 'SELECT MAX(base) FROM Hero', C, '0.2');
      const a1 = query(D + '/agg.chalk', 'SELECT MAX(base) FROM Hero', C, '0.1');
      assert.strictEqual(a1.ok, true, `0.1 ${a1.code} ${a1.message}`);
      assert.strictEqual(a2.ok, true, `0.2 ${a2.code} ${a2.message}`);
      assert.deepStrictEqual(a1.data.rows, [[6]]);
      assert.deepStrictEqual(a2.data.rows, [[6]]);
      const mn = query(D + '/agg.chalk', 'SELECT MIN(base) FROM Hero', C, '0.1');
      assert.deepStrictEqual(mn.data.rows, [[3]]);
      const ct = query(D + '/agg.chalk', 'SELECT COUNT(*) FROM Hero', C, '0.1');
      assert.deepStrictEqual(ct.data.rows, [[3]]);
    });

    // ---------- T-07-06 HP 下限 ----------
    t('T-07-06/hp-lower', 'HP 下限：80-250→0(无 E_INVARIANT)、80-30→50、80-80→0', () => {
      const r1 = runCmd(D + '/hp.chalk', D + '/hp.chalkc', 'dmg', { id: 1 }, rel('hp1.json'));
      assert.strictEqual(r1.ok, true, `${r1.code} ${r1.message}`);
      assert.strictEqual(r1.data.result.status, 'committed');
      assert.strictEqual(r1.data.result.diff[0].changed[0].after[1], 0);
      const r2 = runCmd(D + '/hp.chalk', D + '/hp.chalkc', 'dmg', { id: 2 }, rel('hp2.json'));
      assert.strictEqual(r2.data.result.diff[0].changed[0].after[1], 50);
      const r3 = runCmd(D + '/hp.chalk', D + '/hp.chalkc', 'dmg', { id: 3 }, rel('hp3.json'));
      assert.strictEqual(r3.data.result.diff[0].changed[0].after[1], 0);
    });

    // ---------- T-07-07 HP 上限 ----------
    t('T-07-07/hp-upper', 'HP 上限：90+30→100、90+5→95', () => {
      const r1 = runCmd(D + '/heal.chalk', D + '/heal.chalkc', 'heal', { id: 1 }, rel('heal1.json'));
      assert.strictEqual(r1.ok, true, `${r1.code} ${r1.message}`);
      assert.strictEqual(r1.data.result.diff[0].changed[0].after[1], 100);
      const r2 = runCmd(D + '/heal.chalk', D + '/heal.chalkc', 'heal', { id: 2 }, rel('heal2.json'));
      assert.strictEqual(r2.data.result.diff[0].changed[0].after[1], 95);
    });

    // ---------- T-07-08 MP 守卫 ----------
    t('T-07-08/mp-guard', 'mp<cost → UNAVAILABLE（非 E_INVARIANT）；mp>=cost 正常扣', () => {
      const r1 = runCmd(D + '/mp.chalk', D + '/mp.chalkc', 'cast', { id: 1 }, rel('mp1.json'));
      assert.strictEqual(r1.ok, false, 'mp20<cost30 应不可用');
      assert.strictEqual(r1.code, 'UNAVAILABLE');
      const r2 = runCmd(D + '/mp.chalk', D + '/mp.chalkc', 'cast', { id: 2 }, rel('mp2.json'));
      assert.strictEqual(r2.ok, true, `${r2.code} ${r2.message}`);
      assert.strictEqual(r2.data.result.status, 'committed');
      assert.strictEqual(r2.data.result.diff[0].changed[0].after[1], 30);
    });

    // ---------- T-07-09 护盾吸收 ----------
    t('T-07-09/shield', '护盾吸收：盾5伤8→盾0 HP-3；盾5伤3→盾2 HP不变；盾0伤8→HP-8', () => {
      const q = query(D + '/shield.chalk', 'SELECT * FROM Abs ORDER BY id', D + '/shield.chalkc');
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 0, 7], [2, 2, 10], [3, 0, 2]]);
    });

    // ---------- T-07-10 金币守卫 + 负值不变量 ----------
    t('T-07-10/gold', 'gold<price*qty → UNAVAILABLE；正常扣；负值 → E_INVARIANT 回滚', () => {
      const ok = runCmd(D + '/buy.chalk', D + '/buy.chalkc', 'buy', { id: 1, qty: 2 }, rel('buy-ok.json'));
      assert.strictEqual(ok.ok, true, `${ok.code} ${ok.message}`);
      assert.strictEqual(ok.data.result.diff[0].changed[0].after[1], 5);
      const no = runCmd(D + '/buy.chalk', D + '/buy.chalkc', 'buy', { id: 1, qty: 3 }, rel('buy-no.json'));
      assert.strictEqual(no.ok, false);
      assert.strictEqual(no.code, 'UNAVAILABLE');
      const neg = runCmd(D + '/buy.chalk', D + '/buy.chalkc', 'gamble', { id: 1 }, rel('buy-neg.json'));
      assert.strictEqual(neg.ok, false);
      assert.strictEqual(neg.code, 'E_INVARIANT');
    });

    // ---------- T-07-11 封顶 MIN ----------
    t('T-07-11/cap', '封顶：MIN(base,4) 超额提交为上限 [[1,4],[2,3],[3,4]]', () => {
      const q = query(D + '/agg.chalk', 'SELECT id, MIN(base, 4) AS c FROM Hero ORDER BY id');
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 4], [2, 3], [3, 4]]);
    });
  } finally {
    removeTmpDir(tmp);
  }

  return results;
}

module.exports = { run };