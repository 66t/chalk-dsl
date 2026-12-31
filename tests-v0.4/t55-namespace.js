'use strict';

// T-55 模板命名空间与限定名（0.4 S-11 / RM-61 LIM-05）用例（2026-12-31）。
//   T-55-01 0.4 正例：限定名 `别名.模板名`（app-qualified：lib.Helper / lib.Shared / ex.Shared）通过，
//           跨模块同名模板可并存（ex.Shared 与 lib.Shared），生成表/列正确
//   T-55-02 版本边界：0.1/0.2/0.3 限定名 → E_PARSE_EXPECTED（含版本提示）；0.1–0.3 跨模块同名仍
//           E_SEM_DUPLICATE；0.4 同 dup03 通过、dup04 两模块同名共存；默认仍 0.1
//   T-55-03 错误路径：歧义（多模块导出同名未限定）→ E_SEM_DUPLICATE；未导出 / 未绑定别名 /
//           模块内无此模板 → E_TEMPLATE_UNDEFINED；同模块 IMPORT 别名重复 → E_SEM_DUPLICATE
//   T-55-04 解析优先与嵌套可见性：本模块模板优先于导入导出（app-shadow）；全图唯一导出可非限定
//           引用（app-unqual）；嵌套 APPLY 按书写模板所属模块解析（lib.Wrap 内 Inner 命中 lib 命名空间）
//   T-55-05 不变量与记录同步：0 新关键字 / 0 新错误码（104 行）/ 0 新 Host 方法（21）；0.4 规范 S-11、
//           DEC-25、RELEASE-NOTES-v0.4、ROADMAP RM-61、tests-v0.4 README 在位；0.4 卷 B 与 v0.3 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { loadModel } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const FIX = 'tests-v0.4/fixtures/t55';
const EMPTY_C = `${FIX}/empty.chalkc`;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

// 磁盘多模块装载：systemFile 为相对仓库根（或模块 rel）的路径，IMPORT 按模块目录相对解析
function loadDisk(entryRel, contentRel) {
  const resolver = (rel) => {
    const r = normalizeRel(rel);
    return { rel: r, source: read(r) };
  };
  return loadModel({
    systemFile: entryRel,
    systemSource: read(entryRel),
    contentSource: contentRel ? read(contentRel) : undefined,
    contentFile: 'empty.chalkc',
    resolver,
  });
}

// 内存多模块装载：files 以仓库根相对路径为键（如 'app.chalk' / 'lib.chalk'）
function loadMem(files, entry) {
  const resolver = (rel) => {
    const r = normalizeRel(rel);
    if (Object.prototype.hasOwnProperty.call(files, r)) return { rel: r, source: files[r] };
    const e = new Error(`ENOENT: ${r}`);
    e.code = 'ENOENT';
    throw e;
  };
  return loadModel({ systemFile: entry || 'main.chalk', systemSource: files[entry || 'main.chalk'], resolver });
}

function expectLoadErr(fn, code, re, what) {
  let caught = null;
  try { fn(); } catch (e) { caught = e; }
  assert.ok(caught, `${what}: 应抛出 ${code}`);
  assert.strictEqual(caught.code, code, `${what}: 应为 ${code}，实际 ${caught.code}（${caught.message}）`);
  if (re) assert.ok(re.test(caught.message), `${what}: 消息应匹配 ${re}，实际 ${caught.message}`);
  return caught;
}

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}

function validate(sysRel, langEnv) {
  return cliJson(runCli(['validate', '--system', sysRel, '--content', EMPTY_C, '--json'], { lang: langEnv }), `validate ${sysRel} (${langEnv})`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-55-01 0.4 正例 ----------
t('T-55-01/qualified-names', '0.4：别名.模板名限定引用通过（lib.Helper / lib.Shared / ex.Shared），跨模块同名模板可并存，生成表/列正确', () => {
  lang.set('0.4');
  const m = loadDisk(`${FIX}/app-qualified.chalk`, EMPTY_C);
  assert.deepStrictEqual(Object.keys(m.tables).sort(), ['Device', 'LogA', 'LogB'], '应生成 Device/LogA/LogB 三表');
  assert.deepStrictEqual(m.tables.Device.columns.map(c => c.name), ['id', 'hp']);
  assert.deepStrictEqual(m.tables.Device.columns.map(c => c.type), ['Int', 'Int']);
  assert.deepStrictEqual(m.tables.LogA.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'tag:String'], 'lib.Shared 应生成 tag 列');
  assert.deepStrictEqual(m.tables.LogB.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'extra:Int'], 'ex.Shared 应生成 extra 列（同名模板不同实现）');
  assert.strictEqual(m.templateCount, 4, '模板总数应含 lib.Helper / lib.Shared / lib.Private / extra.Shared');

  const v = validate(`${FIX}/app-qualified.chalk`, '0.4');
  assert.strictEqual(v.ok, true, `0.4 validate 应通过: ${v.code} ${v.message}`);
  assert.strictEqual(v.data.summary.languageVersion, '0.4');
  assert.strictEqual(v.data.summary.tables.static, 3);
});

// ---------- T-55-02 版本边界 ----------
t('T-55-02/version-boundary', '0.1/0.2/0.3 限定名 → E_PARSE_EXPECTED（含版本提示）；0.1–0.3 跨模块同名仍 E_SEM_DUPLICATE；0.4 dup03/dup04 通过；默认仍 0.1', () => {
  for (const id of ['0.1', '0.2', '0.3']) {
    const bad = validate(`${FIX}/app-qualified.chalk`, id);
    assert.strictEqual(bad.ok, false, `${id} 限定名应被拒`);
    assert.strictEqual(bad.code, 'E_PARSE_EXPECTED', `${id} 限定名应为 E_PARSE_EXPECTED`);
    assert.ok(/需要语言版本 0\.4/.test(bad.message) && bad.message.includes(`当前 ${id}`), `${id} 应带版本提示: ${bad.message}`);
  }

  // 跨模块同名：0.1–0.3 仍全局唯一；0.4 允许
  for (const id of ['0.1', '0.2', '0.3']) {
    lang.set(id);
    expectLoadErr(() => loadDisk(`${FIX}/dup03.chalk`, EMPTY_C), 'E_SEM_DUPLICATE', /模板名跨模块重复: Dup/, `${id} dup03`);
    const bad = validate(`${FIX}/dup03.chalk`, id);
    assert.strictEqual(bad.ok, false, `${id} dup03 应被拒`);
    assert.strictEqual(bad.code, 'E_SEM_DUPLICATE');
    assert.ok(bad.message.includes('模板名跨模块重复: Dup'), `${id} 消息: ${bad.message}`);
  }

  lang.set('0.4');
  const m3 = loadDisk(`${FIX}/dup03.chalk`, EMPTY_C);
  assert.deepStrictEqual(Object.keys(m3.tables), ['OwnT'], '0.4 dup03 非限定引用应命中本模块模板（列 b）');
  assert.deepStrictEqual(m3.tables.OwnT.columns.map(c => c.name), ['id', 'b']);
  const v3 = validate(`${FIX}/dup03.chalk`, '0.4');
  assert.strictEqual(v3.ok, true, `0.4 dup03 应通过: ${v3.code} ${v3.message}`);
  assert.strictEqual(v3.data.summary.tables.static, 1);

  const m4 = loadDisk(`${FIX}/dup04.chalk`, EMPTY_C);
  assert.deepStrictEqual(Object.keys(m4.tables).sort(), ['LibT', 'OwnT'], '0.4 dup04 两模块同名模板应各生成一表');
  assert.deepStrictEqual(m4.tables.OwnT.columns.map(c => c.name), ['id', 'b']);
  assert.deepStrictEqual(m4.tables.LibT.columns.map(c => c.name), ['id', 'a']);
  const v4 = validate(`${FIX}/dup04.chalk`, '0.4');
  assert.strictEqual(v4.ok, true, `0.4 dup04 应通过: ${v4.code} ${v4.message}`);
  assert.strictEqual(v4.data.summary.tables.static, 2);

  // 默认（不传 --lang / CHALK_LANG）仍 0.1：限定名被拒且提示当前 0.1
  const def = validate(`${FIX}/app-qualified.chalk`);
  assert.strictEqual(def.ok, false, '默认 0.1 下限定名应被拒');
  assert.strictEqual(def.code, 'E_PARSE_EXPECTED');
  assert.ok(def.message.includes('当前 0.1'), `默认版本应仍为 0.1: ${def.message}`);
});

// ---------- T-55-03 错误路径 ----------
t('T-55-03/errors', '0.4：多模块导出同名未限定 → E_SEM_DUPLICATE；未导出/未绑定别名/无此模板 → E_TEMPLATE_UNDEFINED；IMPORT 别名重复 → E_SEM_DUPLICATE', () => {
  const ambig = validate(`${FIX}/app-ambig.chalk`, '0.4');
  assert.strictEqual(ambig.ok, false);
  assert.strictEqual(ambig.code, 'E_SEM_DUPLICATE');
  assert.ok(/模板名 Shared 在多个模块导出/.test(ambig.message) && /别名\.模板名/.test(ambig.message), `歧义消息: ${ambig.message}`);
  assert.ok(ambig.message.includes('lib.chalk') && ambig.message.includes('extra.chalk'), `应列出候选模块: ${ambig.message}`);

  const hidden = validate(`${FIX}/app-hidden.chalk`, '0.4');
  assert.strictEqual(hidden.ok, false);
  assert.strictEqual(hidden.code, 'E_TEMPLATE_UNDEFINED');
  assert.ok(/模板 Private 未从模块 lib 导出/.test(hidden.message), `未导出消息: ${hidden.message}`);

  const noalias = validate(`${FIX}/app-noalias.chalk`, '0.4');
  assert.strictEqual(noalias.ok, false);
  assert.strictEqual(noalias.code, 'E_TEMPLATE_UNDEFINED');
  assert.ok(/模块 app 未绑定别名 nope/.test(noalias.message) && /IMPORT/.test(noalias.message), `未绑定别名消息: ${noalias.message}`);

  const missing = validate(`${FIX}/app-missing.chalk`, '0.4');
  assert.strictEqual(missing.ok, false);
  assert.strictEqual(missing.code, 'E_TEMPLATE_UNDEFINED');
  assert.ok(/模块 lib 没有模板 Nope/.test(missing.message), `无此模板消息: ${missing.message}`);

  // 同模块 IMPORT 别名重复（复用同一目标也算重复：别名绑定唯一）
  lang.set('0.4');
  expectLoadErr(() => loadMem({
    'lib.chalk': read(`${FIX}/lib.chalk`),
    'main.chalk': 'MODULE app\nIMPORT "lib.chalk" AS lib;\nIMPORT "lib.chalk" AS lib;\nAPPLY lib.Helper(Device);\n',
  }), 'E_SEM_DUPLICATE', /模块 app 的 IMPORT 别名重复: lib/, 'IMPORT 别名重复');
});

// ---------- T-55-04 解析优先与嵌套可见性 ----------
t('T-55-04/precedence-nested', '0.4：本模块模板优先于导入导出；全图唯一导出可非限定引用；嵌套 APPLY 按书写模板所属模块解析', () => {
  lang.set('0.4');
  // 本模块同名优先（app-shadow 自有 Helper 遮蔽 lib.Helper）
  const sh = loadDisk(`${FIX}/app-shadow.chalk`, EMPTY_C);
  assert.deepStrictEqual(Object.keys(sh.tables), ['MineT'], '本模块 Helper 应被选用');
  assert.deepStrictEqual(sh.tables.MineT.columns.map(c => c.name), ['id', 'mine'], '应命中本模块 template（mine 列）');
  assert.strictEqual(validate(`${FIX}/app-shadow.chalk`, '0.4').ok, true);

  // 全图唯一导出可非限定引用（app-unqual：未在本模块定义，lib.Helper 是唯一导出）
  const uq = loadDisk(`${FIX}/app-unqual.chalk`, EMPTY_C);
  assert.deepStrictEqual(Object.keys(uq.tables), ['Device']);
  assert.deepStrictEqual(uq.tables.Device.columns.map(c => c.name), ['id', 'hp'], '应回退到 lib 导出 Helper（hp 列）');
  assert.strictEqual(validate(`${FIX}/app-unqual.chalk`, '0.4').ok, true);

  // 嵌套 APPLY：lib.Wrap 体内 `APPLY Inner($t)` 按书写模板所属模块 lib 解析（lib.Inner），
  // 不受调用方 app 自有同名模板 Inner 影响
  const files = {
    'lib.chalk': 'MODULE lib\nEXPORT Wrap;\nTEMPLATE Inner($t) BEGIN TABLE $t { id Int PRIMARY KEY, fromLib Int } END\nTEMPLATE Wrap($t) BEGIN APPLY Inner($t) END\n',
    'app.chalk': 'MODULE app\nIMPORT "lib.chalk" AS lib;\nTEMPLATE Inner($t) BEGIN TABLE $t { id Int PRIMARY KEY, fromApp Int } END\nAPPLY lib.Wrap(Out);\n',
  };
  const m = loadMem(files, 'app.chalk');
  assert.deepStrictEqual(Object.keys(m.tables), ['Out']);
  assert.deepStrictEqual(m.tables.Out.columns.map(c => c.name), ['id', 'fromLib'], '嵌套 APPLY 应按书写模板所属模块（lib）解析 Inner');
});

// ---------- T-55-05 不变量与记录同步 ----------
t('T-55-05/invariants-docs', '不变量与记录同步：0 新关键字/错误码 104 行/Host 21 方法；0.4 规范 S-11、DEC-25、发布说明、ROADMAP、README 在位；0.4 卷 B 逐字内嵌 v0.3', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法应保持 21');
  lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字不应新增（MACRO 为上下文关键字）');
  const errorDoc = read('docs/ERROR-CODES.md');
  const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行，实际 ${codeRows}`);

  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const kw of ['S-11', 'DEC-25', 'T-55', 'A.11', 'E_SEM_DUPLICATE', 'E_TEMPLATE_UNDEFINED']) {
    assert.ok(spec.includes(kw), `CHALK-SPEC-v0.4.md 应含 ${kw}`);
  }
  const rel = read('docs/RELEASE-NOTES-v0.4.md');
  for (const kw of ['S-11', 'DEC-25', 'T-55']) {
    assert.ok(rel.includes(kw), `RELEASE-NOTES-v0.4.md 应含 ${kw}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  assert.ok(dec.includes('DEC-25') && dec.includes('S-11'), '11-DECISIONS 应记 DEC-25（0.4 S-11）');
  const roadmap = read('docs/0.2/10-ROADMAP.md');
  const rm61 = roadmap.split('\n').find(l => l.includes('RM-61') && l.includes('|'));
  assert.ok(rm61 && rm61.includes('S-11'), '10-ROADMAP RM-61 行应记 S-11 已在 0.4 落地');
  const tReadme = read('tests-v0.4/README.md');
  assert.ok(tReadme.includes('T-55-01') && tReadme.includes('T-55-05'), 'tests-v0.4/README 应列 T-55-01…05');

  // 0.4 卷 B 仍与 v0.3 全文逐字相等（新增卷 A S-11 不得动卷 B）
  const norm = (s) => s.replace(/\r\n/g, '\n');
  const spec03 = norm(read('docs/spec/CHALK-SPEC-v0.3.md'));
  const spec04 = norm(spec);
  const B = '<!-- BEGIN SPEC-V0.3 VERBATIM -->';
  const E = '<!-- END SPEC-V0.3 VERBATIM -->';
  const bIdx = spec04.indexOf(B + '\n');
  const eIdx = spec04.indexOf('\n' + E, bIdx);
  assert.ok(bIdx >= 0 && eIdx > bIdx, 'v0.4 卷 B 标记应成对');
  assert.strictEqual(spec04.slice(bIdx + B.length + 1, eIdx + 1), spec03, 'v0.4 卷 B 块应与 CHALK-SPEC-v0.3.md 逐字相等');
});

function run() {
  const tmp = makeTmpDir('t55');
  try {
    const results = [];
    for (const tc of TESTS) {
      try {
        lang.reset();
        tc.fn();
        results.push({ id: tc.id, title: tc.title, ok: true });
      } catch (e) {
        results.push({ id: tc.id, title: tc.title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 400) });
      } finally {
        lang.reset();
      }
    }
    return results;
  } finally {
    removeTmpDir(tmp);
  }
}

module.exports = { run };
