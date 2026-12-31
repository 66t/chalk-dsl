'use strict';

// T-54 模板生成枚举值源名可见（DEC-12 / 0.4 S-10）用例（2026-12-31）。
//   T-54-01 0.4 正例：模板生成 ENUM 类型名仍卫生改名，枚举值保留源名；内容包 @On/@Off 可装载；
//           查询与规则（体内 @On）返回源名；in-memory 模型映射一致
//   T-54-02 版本边界：0.1/0.2/0.3 保持旧行为（值改名、内容包必须写 @On__Gen_1，写 @On → E_CONTENT_TYPE）；
//           0.4 相反（@On 通过、@On__Gen_1 → E_CONTENT_TYPE）；默认语言版本仍 0.1
//   T-54-03 语义边界：0.4 源名枚举值占用全局值名，同模板两次 APPLY → E_SEM_DUPLICATE；0.1/0.2/0.3 仍可并存；
//           模板体内枚举类型名仍卫生改名（Mode__Gen_1）、不捕获
//   T-54-04 不变量与记录同步：0 新关键字 / 0 新错误码（104 行）/ 0 新 Host 方法（21）；DEC-12 记录、
//           0.4 规范 S-10、RELEASE-NOTES-v0.4、ROADMAP RM-61、tests-v0.4 README 在位；
//           0.4 卷 B 仍与 v0.3 全文逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { loadModel } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const { createHost, API_VERSION, METHODS } = require(src('host', 'api.js'));

const FIX = 'tests-v0.4/fixtures/t54';
const SYS = `${FIX}/system04.chalk`;
const C_SRC = `${FIX}/content-source.chalkc`;
const C_RENAMED = `${FIX}/content-renamed.chalkc`;
const C_EMPTY = `${FIX}/content-empty.chalkc`;
const SYS_DUP = `${FIX}/system-dup.chalk`;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

function loadMem(source, contentSource) {
  const files = { 'main.chalk': source };
  const resolver = (rel) => {
    const r = normalizeRel(rel);
    if (!Object.prototype.hasOwnProperty.call(files, r)) {
      const e = new Error(`ENOENT: ${r}`);
      e.code = 'ENOENT';
      throw e;
    }
    return { rel: r, source: files[r] };
  };
  return loadModel({
    systemFile: 'main.chalk',
    systemSource: source,
    contentSource,
    contentFile: 'content.chalkc',
    resolver,
  });
}

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}

function query(sql, langEnv) {
  const r = runCli(['query', '--system', SYS, '--content', C_SRC, '--query', sql, '--json'], { lang: langEnv });
  return cliJson(r, `query ${sql} (lang=${langEnv || 'default'})`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-54-01 0.4 正例 ----------
t('T-54-01/source-names', '0.4：生成枚举类型名仍改名（Tone__Gen_1）、枚举值保留源名（On/Off）；内容包用 @On/@Off；查询与规则返回源名', () => {
  // in-memory 模型
  lang.set('0.4');
  const m = loadMem(read(SYS), read(C_SRC));
  assert.ok(m.types['Tone__Gen_1'] && m.types['Tone__Gen_1'].kind === 'enum', '枚举类型名应仍卫生改名 Tone__Gen_1');
  assert.deepStrictEqual(m.types['Tone__Gen_1'].values, ['On', 'Off'], '枚举值不应改名');
  assert.strictEqual(m.enumValueType.On, 'Tone__Gen_1', 'enumValueType 应以源名映射到生成枚举类型');
  assert.strictEqual(m.enumValueType.Off, 'Tone__Gen_1');
  assert.strictEqual(m.enumValueType['On__Gen_1'], undefined, '不应残留改名后的枚举值');
  assert.strictEqual(m.tables.Device.columns[1].type, 'Tone__Gen_1', '表列类型应指向改名后的枚举类型');
  assert.deepStrictEqual(m.contentPack.initialRows.Device, [[1, 'On'], [2, 'Off']], '内容包行应存源名');

  // CLI 端到端：validate / query（表 + 规则）
  const v = cliJson(runCli(['validate', '--system', SYS, '--content', C_SRC, '--json'], { lang: '0.4' }), 'validate 0.4');
  assert.strictEqual(v.ok, true, `0.4 validate 应通过: ${v.code} ${v.message}`);
  assert.strictEqual(v.data.summary.languageVersion, '0.4');
  const q = query('SELECT d.id AS id, d.mode AS mode FROM Device AS d ORDER BY d.id ASC', '0.4');
  assert.strictEqual(q.ok, true, `0.4 query 应通过: ${q.code} ${q.message}`);
  assert.deepStrictEqual(q.data.rows, [[1, 'On'], [2, 'Off']], '查询应返回源名 On/Off');
  const qr = query('SELECT * FROM OnDevices ORDER BY id', '0.4');
  assert.strictEqual(qr.ok, true, `0.4 规则查询应通过: ${qr.code} ${qr.message}`);
  assert.deepStrictEqual(qr.data.rows, [[1]], '模板体内 @On 应绑定到保留源名的生成枚举值');
});

// ---------- T-54-02 版本边界 ----------
t('T-54-02/version-boundary', '0.1/0.2/0.3 保持旧行为（值改名、内容包写 @On__Gen_1）；0.4 用源名（@On）；默认仍 0.1', () => {
  for (const id of ['0.1', '0.2', '0.3']) {
    lang.set(id);
    const m = loadMem(read(SYS), read(C_RENAMED));
    assert.deepStrictEqual(m.types['Tone__Gen_1'].values, ['On__Gen_1', 'Off__Gen_1'], `${id} 应保持枚举值卫生改名`);
    assert.strictEqual(m.enumValueType['On__Gen_1'], 'Tone__Gen_1', `${id} 改名值映射`);
    assert.strictEqual(m.enumValueType.On, undefined, `${id} 不应有源名映射`);
    const ok = cliJson(runCli(['validate', '--system', SYS, '--content', C_RENAMED, '--json'], { lang: id }), `${id} validate renamed`);
    assert.strictEqual(ok.ok, true, `${id} 用改名值应通过`);
    const bad = cliJson(runCli(['validate', '--system', SYS, '--content', C_SRC, '--json'], { lang: id }), `${id} validate source`);
    assert.strictEqual(bad.ok, false, `${id} 用源名应被拒`);
    assert.strictEqual(bad.code, 'E_CONTENT_TYPE', `${id} 用源名应为 E_CONTENT_TYPE`);
  }
  // 0.4 相反：改名值不被接受
  const bad04 = cliJson(runCli(['validate', '--system', SYS, '--content', C_RENAMED, '--json'], { lang: '0.4' }), '0.4 validate renamed');
  assert.strictEqual(bad04.ok, false, '0.4 用改名值应被拒');
  assert.strictEqual(bad04.code, 'E_CONTENT_TYPE', '0.4 用改名值应为 E_CONTENT_TYPE');
  // 默认（不传 --lang / CHALK_LANG）仍 0.1：改名值通过、源名拒绝
  const defOk = cliJson(runCli(['validate', '--system', SYS, '--content', C_RENAMED, '--json']), 'default validate renamed');
  assert.strictEqual(defOk.ok, true, '默认语言版本应仍为 0.1（改名值通过）');
  assert.strictEqual(defOk.data.summary.languageVersion, '0.9-r1');
  const defBad = cliJson(runCli(['validate', '--system', SYS, '--content', C_SRC, '--json']), 'default validate source');
  assert.strictEqual(defBad.ok, false, '默认 0.1 下源名应被拒');
  assert.strictEqual(defBad.code, 'E_CONTENT_TYPE');
});

// ---------- T-54-03 语义边界（全局唯一 + 类型名卫生） ----------
t('T-54-03/duplicates-hygiene', '0.4 源名枚举值占用全局值名：同模板两次 APPLY → E_SEM_DUPLICATE；0.1–0.3 仍可并存；枚举类型名仍卫生改名', () => {
  const dup = cliJson(runCli(['validate', '--system', SYS_DUP, '--content', C_EMPTY, '--json'], { lang: '0.4' }), '0.4 dup');
  assert.strictEqual(dup.ok, false, '0.4 两次 APPLY 同枚举值应冲突');
  assert.strictEqual(dup.code, 'E_SEM_DUPLICATE', '应为 E_SEM_DUPLICATE');
  assert.ok(/枚举值全局重复/.test(dup.message) && /@On/.test(dup.message), `重复诊断消息应指向 @On: ${dup.message}`);

  for (const id of ['0.1', '0.2', '0.3']) {
    const ok = cliJson(runCli(['validate', '--system', SYS_DUP, '--content', C_EMPTY, '--json'], { lang: id }), `${id} dup`);
    assert.strictEqual(ok.ok, true, `${id} 下改名值应可并存: ${ok.code} ${ok.message}`);
  }

  // 0.4 下枚举类型名仍按 TPL-08 改名，表/规则/列照常
  lang.set('0.4');
  const m = loadMem(read(SYS), read(C_SRC));
  assert.ok(m.types['Tone__Gen_1'], '类型名仍改名');
  assert.ok(!m.types.Tone, '不残留未改名类型名');
  assert.ok(m.tables.Device, '模板生成表仍可识别');
  assert.ok(m.ruleGroups.OnDevices, '模板生成规则仍可识别');
});

// ---------- T-54-04 不变量与记录同步 ----------
t('T-54-04/invariants-docs', '不变量与记录同步：0 新关键字/错误码 104 行/Host 21 方法；DEC-12、0.4 规范 S-10、发布说明、ROADMAP、README 在位；0.4 卷 B 逐字内嵌 v0.3', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法应保持 21');
  lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字不应新增');
  const errorDoc = read('docs/ERROR-CODES.md');
  const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行，实际 ${codeRows}`);

  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const kw of ['S-10', 'DEC-12', 'TPL-08', 'E_SEM_DUPLICATE', 'T-54']) {
    assert.ok(spec.includes(kw), `CHALK-SPEC-v0.4.md 应含 ${kw}`);
  }
  const rel = read('docs/RELEASE-NOTES-v0.4.md');
  for (const kw of ['S-10', 'DEC-12', 'tests-v0.4']) {
    assert.ok(rel.includes(kw), `RELEASE-NOTES-v0.4.md 应含 ${kw}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  assert.ok(dec.includes('落地（2026-12-31，对账补落）') && dec.includes('S-10'), 'DEC-12 应有 0.4 S-10 落地记录');
  assert.ok(dec.includes('DEC-12') && dec.includes('已落地'), 'DEC 总表 DEC-12 状态应更新为已落地');
  const roadmap = read('docs/0.2/10-ROADMAP.md');
  assert.ok(/RM-61[^\n]*DEC-12[^\n]*0\.4/.test(roadmap), '10-ROADMAP RM-61 行应记 DEC-12 已在 0.4 落地');
  const tReadme = read('tests-v0.4/README.md');
  assert.ok(tReadme.includes('T-54-01') && tReadme.includes('T-54-04'), 'tests-v0.4/README 应列 T-54-01…04');

  // 0.4 卷 B 仍与 v0.3 全文逐字相等（新增卷 A S-10 不得动卷 B）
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
  const tmp = makeTmpDir('t54');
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
