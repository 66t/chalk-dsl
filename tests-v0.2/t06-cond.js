'use strict';

// T-06 条件糖（S-06）用例（13 §7.2；R2/RM-22 建立）。
//   T-06-01 样本等价：糖写法 vs 手写三规则，Total 三分支逐项一致
//   T-06-02 否定/分层安全（K2）：糖产物照常受 E_SEM_UNSAFE_NEGATION / E_SEM_UNSTRATIFIED 检查
//   T-06-03 书写顺序无关（K1）：if-neg 与 if-neg-reordered 均通过且展开规则数一致
//   T-06-04 嵌套 IfBlock 递归展开并求值正确
//   T-06-05 无 ELSE = 该绑定无解（不默认值、不报错）
//   T-06-06 条件变量未绑 → E_SEM_UNBOUND（带位置）
//   T-06-07 分支出口不一致 → 既有 E_SEM_UNBOUND（DEC-02 不新增专用诊断）
//   T-06-08 糖面语法错误带位置（K6）→ E_PARSE_EXPECTED，line/col 非空
//   T-06-09 非顶层 IF（EFFECTS 内）→ 解析期 E_PARSE_UNEXPECTED（带位置）
//   T-06-10 可证明（K5）→ prove 按糖后规则给出证明树
//   T-06-11 确定性重放与存档不变（K3/K4）→ run 提交、save 版本 0.2、load/replay 通过
// T-06-12（组合样本 IF/ELSE + MIN）依赖 S-07 边界函数，归 R2/RM-23。

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const D06 = 'tests-v0.2/fixtures/t06';
const CONTENT = D06 + '/base.chalkc';
const SB = 'docs/0.2/data/exp08/specimens/s2-branch';
const SBC = SB + '/content.chalkc';

function j(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 160)}`);
  return r.json;
}
function validate(sys, cont) {
  return j(runCli(['validate', '--system', sys, '--content', cont, '--json'], { lang: '0.2' }), `validate ${sys}`);
}
function query(sys, sql, cont) {
  return j(runCli(['query', '--system', sys, '--content', cont, '--query', sql, '--json'], { lang: '0.2' }), `query ${sql}`);
}

function run() {
  const results = [];
  const tmp = makeTmpDir('t06');
  const rel = (n) => `${tmp.rel}/${n}`;
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 320) }); }
  };
  const SG = D06 + '/sugar.chalk';
  const HD = D06 + '/hand.chalk';

  try {
    // ---------- T-06-01 样本等价 ----------
    t('T-06-01/equal', '糖写法 Total 三分支与手写三规则逐项一致 [[1,22],[2,8],[3,20]]', () => {
      const a = query(SG, 'SELECT * FROM Total ORDER BY id', CONTENT);
      assert.strictEqual(a.ok, true, `${a.code} ${a.message}`);
      const b = query(HD, 'SELECT * FROM Total ORDER BY id', CONTENT);
      assert.strictEqual(b.ok, true, `${b.code} ${b.message}`);
      assert.deepStrictEqual(a.data.rows, [[1, 22], [2, 8], [3, 20]]);
      assert.deepStrictEqual(a.data.rows, b.data.rows);
    });

    // ---------- T-06-02 K2 否定/分层安全 ----------
    t('T-06-02/K2', '糖产物照常受否定/分层检查（E_SEM_UNSAFE_NEGATION / E_SEM_UNSTRATIFIED）', () => {
      const u = validate(D06 + '/unsafe-neg-sugar.chalk', CONTENT);
      assert.strictEqual(u.ok, false, '应为拒绝');
      assert.strictEqual(u.code, 'E_SEM_UNSAFE_NEGATION');
      const s = validate(D06 + '/unstrat-sugar.chalk', CONTENT);
      assert.strictEqual(s.ok, false, '应为拒绝');
      assert.strictEqual(s.code, 'E_SEM_UNSTRATIFIED');
      const ok = validate(SB + '/if-neg.chalk', SBC);
      assert.strictEqual(ok.ok, true, `合法负依赖应通过: ${ok.code} ${ok.message}`);
    });

    // ---------- T-06-03 K1 书写顺序无关 ----------
    t('T-06-03/K1', 'if-neg 与 if-neg-reordered 均通过且展开后规则数一致', () => {
      const a = validate(SB + '/if-neg.chalk', SBC);
      const b = validate(SB + '/if-neg-reordered.chalk', SBC);
      assert.strictEqual(a.ok, true, `${a.code} ${a.message}`);
      assert.strictEqual(b.ok, true, `${b.code} ${b.message}`);
      assert.strictEqual(a.data.summary.rules, b.data.summary.rules);
    });

    // ---------- T-06-04 嵌套 IfBlock ----------
    t('T-06-04/nested', '嵌套 IfBlock 递归展开，Grade 求值 [[1,200],[2,100],[3,200]]', () => {
      const v = validate(D06 + '/nested.chalk', CONTENT);
      assert.strictEqual(v.ok, true, `${v.code} ${v.message}`);
      const q = query(D06 + '/nested.chalk', 'SELECT * FROM Grade ORDER BY id', CONTENT);
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 200], [2, 100], [3, 200]]);
    });

    // ---------- T-06-05 无 ELSE = 无解 ----------
    t('T-06-05/noelse', '无 ELSE：条件不满足的绑定无解（Above 仅 id 1、3，不报错）', () => {
      const q = query(D06 + '/noelse.chalk', 'SELECT * FROM Above ORDER BY id', CONTENT);
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 11], [3, 10]]);
    });

    // ---------- T-06-06 条件变量未绑 ----------
    t('T-06-06/unbound', 'IF 条件引用未绑定变量 → E_SEM_UNBOUND（带位置）', () => {
      const v = validate(D06 + '/unbound-cond.chalk', CONTENT);
      assert.strictEqual(v.ok, false, '应为拒绝');
      assert.strictEqual(v.code, 'E_SEM_UNBOUND');
      const d = v.data.diagnostics[0];
      assert.ok(d.line != null && d.col != null, `line/col 应非空: ${d.line}/${d.col}`);
    });

    // ---------- T-06-07 分支出口不一致 ----------
    t('T-06-07/branch-exit', '分支出口不一致 → 既有 E_SEM_UNBOUND（不新增专用诊断）', () => {
      const v = validate(D06 + '/branch-exit.chalk', CONTENT);
      assert.strictEqual(v.ok, false, '应为拒绝');
      assert.strictEqual(v.code, 'E_SEM_UNBOUND');
      const d = v.data.diagnostics[0];
      assert.ok(d.line != null && d.col != null, `line/col 应非空: ${d.line}/${d.col}`);
    });

    // ---------- T-06-08 K6 糖面语法错误带位置 ----------
    t('T-06-08/K6', 'bad-if → E_PARSE_EXPECTED 且 line/col 非空', () => {
      const v = validate(D06 + '/bad-if.chalk', CONTENT);
      assert.strictEqual(v.ok, false, '应为拒绝');
      assert.strictEqual(v.code, 'E_PARSE_EXPECTED');
      const d = v.data.diagnostics[0];
      assert.ok(d.line != null && d.col != null, `line/col 应非空: ${d.line}/${d.col}`);
    });

    // ---------- T-06-09 非顶层 IF 被拒 ----------
    t('T-06-09/nontop', 'IF 出现在 EFFECTS（非 RULE 顶层）→ E_PARSE_UNEXPECTED（带位置）', () => {
      const v = validate(D06 + '/if-effects.chalk', CONTENT);
      assert.strictEqual(v.ok, false, '应为拒绝');
      assert.strictEqual(v.code, 'E_PARSE_UNEXPECTED');
      const d = v.data.diagnostics[0];
      assert.ok(d.line != null && d.col != null, `line/col 应非空: ${d.line}/${d.col}`);
    });

    // ---------- T-06-10 K5 可证明 ----------
    t('T-06-10/K5', 'prove 按糖后规则给出证明树（Total [1,22] 可证明）', () => {
      const p = j(runCli(['prove', '--system', SG, '--content', CONTENT, '--relation', 'Total',
        '--tuple', '[1,22]', '--json'], { lang: '0.2' }), 'prove');
      assert.strictEqual(p.ok, true, `${p.code} ${p.message}`);
      assert.strictEqual(p.data.proven, true);
      assert.strictEqual(p.data.proof.relation, 'Total');
    });

    // ---------- T-06-11 K3/K4 确定性重放与存档不变 ----------
    t('T-06-11/K3K4', 'run calc(1) 提交 total=22，save 版本 0.2，load/replay 通过', () => {
      const s1 = rel('sugar-save.json');
      const rj = j(runCli(['run', '--system', SG, '--content', CONTENT, '--command', 'calc',
        '--args', '{"id":1}', '--execute', '--save-out', s1, '--json'], { lang: '0.2' }), 'run');
      assert.strictEqual(rj.ok, true, `${rj.code} ${rj.message}`);
      assert.strictEqual(rj.data.result.status, 'committed');
      assert.strictEqual(rj.data.result.diff[0].changed[0].after[1], 22);
      const doc = JSON.parse(fs.readFileSync(path.join(ROOT, s1), 'utf8'));
      assert.strictEqual(doc.languageVersion, '0.2');
      const ld = j(runCli(['load', '--system', SG, '--content', CONTENT, '--save', s1, '--json'], { lang: '0.2' }), 'load');
      assert.strictEqual(ld.ok, true, `${ld.code} ${ld.message}`);
      assert.strictEqual(ld.data.revision, 1);
      const rp = j(runCli(['replay', '--system', SG, '--content', CONTENT, '--save', s1, '--json'], { lang: '0.2' }), 'replay');
      assert.strictEqual(rp.ok, true, `${rp.code} ${rp.message}`);
    });

    // ---------- T-06-12 组合样本（IF/ELSE + MIN，S-06+S-07） ----------
    t('T-06-12/combo', '组合样本 IF/ELSE + MIN：hit1→50、hit2(超额)→0', () => {
      const CO = 'docs/0.2/data/stage5/specimens/combo';
      const r1 = j(runCli(['run', '--system', CO + '/combo.chalk', '--content', CO + '/combo.chalkc', '--command', 'hit',
        '--args', '{"id":1,"hit":1}', '--execute', '--save-out', rel('combo1.json'), '--json'], { lang: '0.2' }), 'combo1');
      assert.strictEqual(r1.ok, true, `${r1.code} ${r1.message}`);
      assert.strictEqual(r1.data.result.diff[0].changed[0].after[1], 50);
      const r2 = j(runCli(['run', '--system', CO + '/combo.chalk', '--content', CO + '/combo.chalkc', '--command', 'hit',
        '--args', '{"id":1,"hit":2}', '--execute', '--save-out', rel('combo2.json'), '--json'], { lang: '0.2' }), 'combo2');
      assert.strictEqual(r2.ok, true, `${r2.code} ${r2.message}`);
      assert.strictEqual(r2.data.result.diff[0].changed[0].after[1], 0);
    });
  } finally {
    removeTmpDir(tmp);
  }

  return results;
}

module.exports = { run };