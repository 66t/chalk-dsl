'use strict';

// T-58 规则体析取 OR（0.4 S-14）与受限批量写（0.4 S-15）用例（R6 / RM-63，DEC-28）。
//   T-58-01 0.4 正例：OR 装载期 DNF 脱糖为同名规则并集；与 IF 条件糖组合（外 OR、分支内 OR）；
//           Choice/Pos/Nested/Cross 查询结果
//   T-58-02 版本边界：0.1/0.2/0.3 规则体 OR 仍 E_PARSE_UNEXPECTED（期望表达式，实际 'OR'）；
//           0.4 开头/结尾 OR 报 E_PARSE_EXPECTED；默认仍 0.1
//   T-58-03 批量写：0.4 纯 add/del 逐解执行（copyAll/removeAll/moveAll diff）；含 set 仍 E_AMBIGUOUS_BINDING；
//           0.1/0.2/0.3 保持 E_AMBIGUOUS_BINDING；dry-run 可用；批内键冲突整批回滚（E_EFFECT_KEY_EXISTS）
//   T-58-04 不变量与记录同步：0 新错误码（104）/0 新保留字/21 Host 方法；0.4 规范 S-14/S-15 + A.14/A.15、
//           DEC-28、RELEASE-NOTES-v0.4、ROADMAP RM-63、本 README 在位；0.4 卷 B 与 v0.3 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { loadModel } = require(src('core', 'loader.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const FIX = 'tests-v0.4/fixtures/t58';
const OR = `${FIX}/or04.chalk`;
const OR_C = `${FIX}/or04.chalkc`;
const BULK = `${FIX}/bulk04.chalk`;
const BULK_C = `${FIX}/bulk04.chalkc`;
const BULK_DUP_C = `${FIX}/bulk-dup.chalkc`;
const EMPTY_C = `${FIX}/empty.chalkc`;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}

function loadMem(source, contentSource) {
  return loadModel({
    systemFile: 'main.chalk',
    systemSource: source,
    contentSource,
    contentFile: 'content.chalkc',
    resolver: (rel) => { const e = new Error(`ENOENT: ${rel}`); e.code = 'ENOENT'; throw e; },
  });
}

function expectErr(fn, code, re, what) {
  let caught = null;
  try { fn(); } catch (e) { caught = e; }
  assert.ok(caught, `${what}: 应抛出 ${code}`);
  assert.strictEqual(caught.code, code, `${what}: 应为 ${code}，实际 ${caught.code}（${caught.message}）`);
  if (re) assert.ok(re.test(caught.message), `${what}: 消息应匹配 ${re}，实际 ${caught.message}`);
  return caught;
}

function query(langEnv, sysRel, contentRel, q) {
  return cliJson(runCli(['query', '--system', sysRel, '--content', contentRel, '--query', q, '--json'], { lang: langEnv }), `query ${q}`);
}

function runCmd(langEnv, sysRel, contentRel, cmd, args, rid, extra = ['--execute', '--expected-revision', '0', '--request-id', rid]) {
  return cliJson(runCli(['run', '--system', sysRel, '--content', contentRel, '--command', cmd, '--args', JSON.stringify(args)].concat(extra, ['--json']), { lang: langEnv }), `run ${cmd}`);
}

function validate(langEnv, sysRel, contentRel) {
  return cliJson(runCli(['validate', '--system', sysRel, '--content', contentRel, '--json'], { lang: langEnv }), `validate ${sysRel}`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-58-01 0.4 正例 ----------
t('T-58-01/rule-or', '0.4 正例：规则体 OR 装载期脱糖为同名规则并集，与 IF 条件糖组合正确', () => {
  lang.reset();
  try {
    lang.set('0.4');
    const model = loadMem(read(OR), read(OR_C));
    const count = (name) => model.rules.filter(r => r.name === name).length;
    assert.strictEqual(count('Choice'), 2, 'Choice 的 2 个 OR 备选应脱糖为 2 条同名规则');
    assert.strictEqual(count('Pos'), 3, 'IF 分支内 OR 应展开为 3 条规则（then 两支 + else 一支）');
    assert.strictEqual(count('Nested'), 2, 'IF 与 OR 组合展开为 2 条规则');
    assert.strictEqual(count('Cross'), 2, '两侧合取的 OR 展开为 2 条同名规则');
    assert.strictEqual(model.languageVersion, '0.4');
  } finally { lang.reset(); }

  const v = validate('0.4', OR, OR_C);
  assert.strictEqual(v.ok, true, `validate 应通过: ${v.code || ''} ${v.message || ''}`);
  assert.strictEqual(v.data.summary.tables.static, 3);
  assert.deepStrictEqual(query('0.4', OR, OR_C, 'SELECT * FROM Choice ORDER BY x').data.rows, [[1], [2], [3]]);
  assert.deepStrictEqual(query('0.4', OR, OR_C, 'SELECT * FROM Pos ORDER BY x').data.rows, [[0], [1], [2], [3]]);
  assert.deepStrictEqual(query('0.4', OR, OR_C, 'SELECT * FROM Nested ORDER BY x').data.rows, [[1], [2]]);
  assert.deepStrictEqual(query('0.4', OR, OR_C, 'SELECT * FROM Cross ORDER BY x, y').data.rows,
    [[1, 2], [1, 3], [2, 1], [2, 2], [2, 3], [3, 1], [3, 2]]);

  // 带 OR 的规则体与同名普通规则并存（并集）
  lang.set('0.4');
  try {
    const m = loadMem(read(OR) + '\nTABLE D { id Int PRIMARY KEY }\nRULE Choice(x) { D(x) };\n', read(OR_C).replace('C:', 'D: (9), (2);\nC:'));
    assert.strictEqual(m.rules.filter(r => r.name === 'Choice').length, 3);
  } finally { lang.reset(); }
});

// ---------- T-58-02 版本边界 ----------
t('T-58-02/version-boundary', '版本边界：0.1–0.3 规则体 OR 仍 E_PARSE_UNEXPECTED；0.4 空备选 E_PARSE_EXPECTED；默认仍 0.1', () => {
  for (const ed of ['0.1', '0.2', '0.3']) {
    const j = validate(ed, OR, OR_C);
    assert.strictEqual(j.ok, false, `${ed} 不应接受规则体 OR`);
    assert.strictEqual(j.code, 'E_PARSE_UNEXPECTED');
    assert.ok(/期望表达式，实际 'OR'/.test(j.message || ''), `${ed} 消息: ${j.message}`);
    lang.reset(); lang.set(ed);
    try {
      expectErr(() => loadMem(read(OR), read(OR_C)), 'E_PARSE_UNEXPECTED', /期望表达式，实际 'OR'/, `${ed} 内存装载`);
    } finally { lang.reset(); }
  }
  // 默认（不传 --lang）仍为 0.1
  const r = runCli(['validate', '--system', OR, '--content', OR_C, '--json']);
  assert.strictEqual(cliJson(r, 'default validate').code, 'E_PARSE_UNEXPECTED');

  lang.set('0.4');
  try {
    expectErr(() => loadMem('TABLE A { id Int PRIMARY KEY }\nRULE P(x) { OR A(x) };\n'), 'E_PARSE_EXPECTED', /OR 之前需要目标/, 'OR 开头');
    expectErr(() => loadMem('TABLE A { id Int PRIMARY KEY }\nRULE P(x) { A(x) OR };\n'), 'E_PARSE_EXPECTED', /OR 之后需要目标/, 'OR 结尾');
  } finally { lang.reset(); }
});

// ---------- T-58-03 批量写 ----------
t('T-58-03/bulk-write', '受限批量写：0.4 纯 add/del 逐解；set 仍唯一；0.1–0.3 保持 E_AMBIGUOUS_BINDING；批内冲突整批回滚', () => {
  // 0.4 copyAll：id=1,2（v>=10）逐解 add，同一提交
  const copy = runCmd('0.4', BULK, BULK_C, 'copyAll', { min: 10 }, 'b-copy');
  assert.strictEqual(copy.ok, true, `copyAll 应提交: ${copy.code || ''} ${copy.message || ''}`);
  assert.deepStrictEqual(copy.data.result.diff, [{ table: 'Log', added: [[1, 10], [2, 20]], removed: [], changed: [] }]);
  assert.strictEqual(copy.data.result.revisionAfter, 1);

  // dry-run：可用（bindings 取首个解）
  const dry = runCmd('0.4', BULK, BULK_C, 'copyAll', { min: 10 }, 'b-dry', ['--dry-run']);
  assert.strictEqual(dry.ok, true);
  assert.strictEqual(dry.data.status, 'available');
  assert.deepStrictEqual(dry.data.bindings, { id: 1, v: 10 });

  // 0.4 removeAll：逐解 del
  const rm = runCmd('0.4', BULK, BULK_C, 'removeAll', { min: 10 }, 'b-rm');
  assert.strictEqual(rm.ok, true, `removeAll 应提交: ${rm.code || ''} ${rm.message || ''}`);
  assert.deepStrictEqual(rm.data.result.diff, [{ table: 'Box', added: [], removed: [[1, 10], [2, 20]], changed: [] }]);

  // 0.4 moveAll：同一操作内 add Pair + del Box 逐解叠加
  const mv = runCmd('0.4', BULK, BULK_C, 'moveAll', { min: 10 }, 'b-mv');
  assert.strictEqual(mv.ok, true, `moveAll 应提交: ${mv.code || ''} ${mv.message || ''}`);
  assert.deepStrictEqual(mv.data.result.diff, [
    { table: 'Box', added: [], removed: [[1, 10], [2, 20]], changed: [] },
    { table: 'Pair', added: [[1, 10], [2, 20]], removed: [], changed: [] },
  ]);

  // 含 set 的操作仍唯一绑定：0.4 bumpAll → E_AMBIGUOUS_BINDING
  const bump = runCmd('0.4', BULK, BULK_C, 'bumpAll', { min: 10 }, 'b-bump');
  assert.strictEqual(bump.ok, false);
  assert.strictEqual(bump.code, 'E_AMBIGUOUS_BINDING');
  assert.ok(/变量 id/.test(bump.message || ''), bump.message);

  // 0.1 / 0.2 / 0.3：add 多解仍被唯一绑定守卫拒绝
  for (const ed of ['0.1', '0.2', '0.3']) {
    const j = runCmd(ed, BULK, BULK_C, 'copyAll', { min: 10 }, 'b-old');
    assert.strictEqual(j.ok, false, `${ed} 不应批量写`);
    assert.strictEqual(j.code, 'E_AMBIGUOUS_BINDING', `${ed} 应为 E_AMBIGUOUS_BINDING，实际 ${j.code}`);
  }

  // 批内键冲突：整批回滚（Log 已有 (2,99)；逐解写 (1,10) 成功、(2,20) 冲突 → E_EFFECT_KEY_EXISTS）
  const dup = runCmd('0.4', BULK, BULK_DUP_C, 'copyAll', { min: 10 }, 'b-dup');
  assert.strictEqual(dup.ok, false);
  assert.strictEqual(dup.code, 'E_EFFECT_KEY_EXISTS');
  const after = query('0.4', BULK, BULK_DUP_C, 'SELECT * FROM Log ORDER BY id');
  assert.deepStrictEqual(after.data.rows, [[2, 99]], '失败批不得留下部分写入');
});

// ---------- T-58-04 不变量与记录 ----------
t('T-58-04/invariants-docs', '不变量（0 新错误码/保留字/Host 方法）与 0.4 规范/决策/发布/路线图同步；卷 B 逐字相等', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21);
  const codes = read('docs/ERROR-CODES.md').split(/\r?\n/).filter(l => /^\| `E_[A-Z0-9_]+` \|/.test(l));
  assert.strictEqual(codes.length, 104, '错误码应仍为 104 条');
  lang.reset(); lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字不新增（OR 是既有关键字；MACRO/FOR 不占保留字）');
  assert.strictEqual(lang.is04(), true);
  lang.reset();

  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const s of ['S-14-01', 'S-14-02', 'S-14-03', 'S-15-01', 'S-15-02', '## A.14', '## A.15', 'T-58']) {
    assert.ok(spec.includes(s), `CHALK-SPEC-v0.4.md 应含 ${s}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  for (const s of ['DEC-28', 'RM-63', 'T-58']) assert.ok(dec.includes(s), `11-DECISIONS.md 应含 ${s}`);
  const rn = read('docs/RELEASE-NOTES-v0.4.md');
  for (const s of ['S-14', 'S-15', 'T-58', '规则体析取', '受限批量写']) assert.ok(rn.includes(s), `RELEASE-NOTES-v0.4.md 应含 ${s}`);
  const rm = read('docs/0.2/10-ROADMAP.md');
  assert.ok(rm.includes('RM-63') && rm.includes('S-14') && rm.includes('S-15'), 'ROADMAP 应更新 RM-63');
  assert.ok(read('tests-v0.4/README.md').includes('T-58'), 'tests-v0.4/README.md 应列 T-58');

  const norm = (s) => s.replace(/\r\n/g, '\n');
  const specN = norm(spec);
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
      results.push({ id: tc.id, title: tc.title, ok: false, detail: String(e && e.message || e).slice(0, 400) });
    } finally {
      lang.reset();
    }
  }
  return results;
}

module.exports = { run };
