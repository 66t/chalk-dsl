'use strict';

// T-57 编译期 IF / FOR（0.4 S-13 / RM-61 宏/编译期生成）用例（2026-12-31）。
//   T-57-01 0.4 正例：模板体内 IF/ELSE 按字面量实参静态选支、FOR 迭代生成声明（gen04：Alpha/Beta/Big/Small）；
//           静态条件支持算术/比较/逻辑/枚举；FOR 每迭代独立卫生改名（Log__H_2 / Log__H_3）；查询 Alpha 命中
//   T-57-02 版本边界：0.1 IF 非关键字（模板体期望声明关键字）、0.2/0.3 IF 关键字但模板体不支持；
//           0.1–0.3 FOR 均报模板体期望声明关键字；默认仍 0.1
//   T-57-03 错误与上限：IF 条件只看字面量实参（1–3 → E_TEMPLATE_ARG）；非布尔/除零/标识符条件 E_TEMPLATE_ARG；
//           FOR 列表 > 64 → E_TEMPLATE_LIMIT；嵌套深度 16 通过 / 17 → E_TEMPLATE_DEPTH；
//           模板体语句总数 > 200 → E_TEMPLATE_LIMIT（含分支体内递归计数）
//   T-57-04 不变量与记录同步：0 新关键字 / 0 新错误码（104 行）/ 0 新 Host 方法（21）；0.4 规范 S-13、
//           DEC-27、RELEASE-NOTES-v0.4、ROADMAP RM-61、tests-v0.4 README 在位；0.4 卷 B 与 v0.3 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, toRel, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { loadModel } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const FIX = 'tests-v0.4/fixtures/t57';
const GEN04 = `${FIX}/gen04.chalk`;
const CONTENT = `${FIX}/content.chalkc`;
const EMPTY_C = `${FIX}/empty.chalkc`;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

function loadMem(source, contentSource) {
  return loadModel({
    systemFile: 'main.chalk',
    systemSource: source,
    contentSource,
    contentFile: 'content.chalkc',
    resolver: (rel) => {
      const e = new Error(`ENOENT: ${rel}`);
      e.code = 'ENOENT';
      throw e;
    },
  });
}

function loadDisk(entryRel, contentRel) {
  return loadModel({
    systemFile: entryRel,
    systemSource: read(entryRel),
    contentSource: contentRel ? read(contentRel) : undefined,
    contentFile: 'content.chalkc',
    resolver: (rel) => ({ rel: normalizeRel(rel), source: read(normalizeRel(rel)) }),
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

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}

function validate(sysRel, langEnv) {
  return cliJson(runCli(['validate', '--system', sysRel, '--content', langEnv === '0.4' ? CONTENT : EMPTY_C, '--json'], { lang: langEnv }), `validate ${sysRel} (${langEnv})`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// 生成 n 层嵌套 IF 1 = 1 包裹一张表的模板源
function nestedIf(n) {
  let body = 'TABLE X { id Int PRIMARY KEY, v Int }';
  for (let i = 0; i < n; i++) body = `IF 1 = 1 { ${body} }`;
  return `TEMPLATE G() BEGIN ${body} END\nAPPLY G();\n`;
}

// ---------- T-57-01 0.4 正例 ----------
t('T-57-01/if-for', '0.4：IF/ELSE 按字面量实参静态选支、FOR 迭代生成声明（gen04）；静态逻辑算术与枚举条件；FOR 迭代独立卫生改名；查询 Alpha 命中', () => {
  lang.set('0.4');
  const m = loadDisk(GEN04, CONTENT);
  assert.deepStrictEqual(Object.keys(m.tables).sort(), ['Alpha', 'Base', 'Beta', 'Big__Gen_4', 'Small__Gen_5'], 'gen04 应生成 Base + Alpha + Beta + Big__Gen_4 + Small__Gen_5');
  assert.deepStrictEqual(m.tables.Alpha.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'n:Int'], 'FOR 迭代变量 $p 替换表名，$ty 替换列类型');
  assert.deepStrictEqual(m.tables.Beta.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'n:Int']);
  assert.deepStrictEqual(m.tables.Big__Gen_4.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'n:Int'], '$n >= 3 走 THEN 分支');
  assert.deepStrictEqual(m.tables.Small__Gen_5.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'n:Int'], 'ELSE 分支内嵌套 IF 走 ELSE');

  const v = validate(GEN04, '0.4');
  assert.strictEqual(v.ok, true, `0.4 validate 应通过: ${v.code} ${v.message}`);
  assert.strictEqual(v.data.summary.languageVersion, '0.4');
  assert.strictEqual(v.data.summary.tables.static, 5);
  const q = cliJson(runCli(['query', '--system', GEN04, '--content', CONTENT, '--query', 'SELECT * FROM Alpha ORDER BY id', '--json'], { lang: '0.4' }), 'query Alpha');
  assert.strictEqual(q.ok, true, `0.4 query Alpha 应通过: ${q.code} ${q.message}`);
  assert.deepStrictEqual(q.data.rows, [[1, 10], [2, 20]], 'FOR 生成的 Alpha 表应可查询内容包');

  // FOR 独立：迭代变量作表名（A / B）
  const mf = loadMem('TEMPLATE G() BEGIN\n  FOR $p IN { A, B } { TABLE $p { id Int PRIMARY KEY, v Int } }\nEND\nAPPLY G();\n');
  assert.deepStrictEqual(Object.keys(mf.tables).sort(), ['A', 'B']);

  // FOR 卫生：模板体内自有声明每次迭代单独改名（Log__H_2 / Log__H_3）
  const mh = loadMem('TEMPLATE H($ty) BEGIN\n  FOR $p IN { 1, 2 } { TABLE Log { id Int PRIMARY KEY, n $ty } }\nEND\nAPPLY H(Int);\n');
  assert.deepStrictEqual(Object.keys(mh.tables).sort(), ['Log__H_2', 'Log__H_3'], 'FOR 每迭代应独立卫生改名');
  assert.deepStrictEqual(mh.tables['Log__H_2'].columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'n:Int']);

  // 静态条件：算术 + 比较 + 逻辑（AND / NOT）+ 括号
  const ml = loadMem('TEMPLATE G() BEGIN\n  IF 1 + 2 * 3 = 7 AND NOT (2 > 3) { TABLE Ok { id Int PRIMARY KEY } } ELSE { TABLE Bad { id Int PRIMARY KEY } }\nEND\nAPPLY G();\n');
  assert.deepStrictEqual(Object.keys(ml.tables), ['Ok__G_1'], '静态条件应求值为真（十进制算术、比较、AND、NOT）');

  // 静态条件：枚举实参 = / 比较（@A 匹配、@B 跳过）
  const me = loadMem('ENUM E { A, B };\nTEMPLATE G($e) BEGIN IF $e = @A { TABLE X { id Int PRIMARY KEY } } END\nAPPLY G(@A);\nAPPLY G(@B);\n');
  assert.deepStrictEqual(Object.keys(me.tables), ['X__G_1'], '仅 @A 命中 IF 分支，@B 不生成声明');
});

// ---------- T-57-02 版本边界 ----------
t('T-57-02/version-boundary', '0.1 IF 非关键字 → 模板体期望声明关键字；0.2/0.3 IF → 模板体不支持的语句；0.1–0.3 FOR → 模板体期望声明关键字；默认仍 0.1', () => {
  const bad01 = validate(GEN04, '0.1');
  assert.strictEqual(bad01.ok, false);
  assert.strictEqual(bad01.code, 'E_PARSE_UNEXPECTED');
  assert.ok(/模板体期望声明关键字/.test(bad01.message) && /ident "IF"/.test(bad01.message), `0.1 IF 消息: ${bad01.message}`);

  for (const id of ['0.2', '0.3']) {
    const bad = validate(GEN04, id);
    assert.strictEqual(bad.ok, false, `${id} IF 应被拒`);
    assert.strictEqual(bad.code, 'E_PARSE_UNEXPECTED');
    assert.ok(bad.message.includes('模板体不支持的语句 IF'), `${id} IF 消息: ${bad.message}`);
    lang.set(id);
    expectErr(() => loadDisk(GEN04, CONTENT), 'E_PARSE_UNEXPECTED', /模板体不支持的语句 IF/, `${id} 内存装载`);
  }

  // FOR 在 0.1–0.3：上下文关键字仅在 0.4 识别；此前为标识符 → 模板体期望声明关键字
  const tmp = makeTmpDir('t57');
  try {
    const forChalk = 'TEMPLATE G() BEGIN\n  FOR $p IN { A, B } { TABLE $p { id Int PRIMARY KEY } }\nEND\nAPPLY G();\n';
    fs.writeFileSync(path.join(tmp.abs, 'for.chalk'), forChalk, 'utf8');
    fs.writeFileSync(path.join(tmp.abs, 'empty.chalkc'), read(EMPTY_C), 'utf8');
    const sysRel = toRel(path.join(tmp.abs, 'for.chalk'));
    const cRel = toRel(path.join(tmp.abs, 'empty.chalkc'));
    for (const id of ['0.1', '0.2', '0.3']) {
      const bad = cliJson(runCli(['validate', '--system', sysRel, '--content', cRel, '--json'], { lang: id }), `FOR ${id}`);
      assert.strictEqual(bad.ok, false, `${id} FOR 应被拒`);
      assert.strictEqual(bad.code, 'E_PARSE_UNEXPECTED');
      assert.ok(/模板体期望声明关键字/.test(bad.message) && /ident "FOR"/.test(bad.message), `${id} FOR 消息: ${bad.message}`);
    }
    const ok04 = cliJson(runCli(['validate', '--system', sysRel, '--content', cRel, '--json'], { lang: '0.4' }), 'FOR 0.4');
    assert.strictEqual(ok04.ok, true, `0.4 FOR 应通过: ${ok04.code} ${ok04.message}`);
    assert.strictEqual(ok04.data.summary.tables.static, 2);
    // 默认（不传 --lang / CHALK_LANG）仍 0.1
    const def = cliJson(runCli(['validate', '--system', sysRel, '--content', cRel, '--json']), 'FOR default');
    assert.strictEqual(def.ok, false);
    assert.ok(/ident "FOR"/.test(def.message), `默认版本应仍为 0.1: ${def.message}`);
  } finally {
    removeTmpDir(tmp);
  }
});

// ---------- T-57-03 错误与上限 ----------
t('T-57-03/errors-limits', 'IF 条件只看字面量实参 / 非布尔 / 除零 / 标识符 → E_TEMPLATE_ARG；FOR > 64 → E_TEMPLATE_LIMIT；嵌套深度 16 通过、17 → E_TEMPLATE_DEPTH；体语句 > 200 → E_TEMPLATE_LIMIT', () => {
  lang.set('0.4');
  // IF 条件引用非字面量实参（IdentArg）
  expectErr(() => loadMem('TEMPLATE G($f, $t) BEGIN IF $f { TABLE $t { id Int PRIMARY KEY } } END\nAPPLY G(SomeT, X);\n'),
    'E_TEMPLATE_ARG', /编译期 IF 条件只看字面量实参（\$f 不是字面量实参）/, '非字面量实参');
  // IF 条件结果非布尔
  expectErr(() => loadMem('TEMPLATE G($n) BEGIN IF $n { TABLE X { id Int PRIMARY KEY } } END\nAPPLY G(1);\n'),
    'E_TEMPLATE_ARG', /模板 G 的编译期 IF 条件结果不是布尔值/, '非布尔');
  // IF 条件含运行时标识符
  expectErr(() => loadMem('TEMPLATE G() BEGIN IF f = 1 { TABLE X { id Int PRIMARY KEY } } END\nAPPLY G();\n'),
    'E_TEMPLATE_ARG', /编译期 IF 条件只能由字面量实参与字面量构成（不支持 Var）/, '标识符条件');
  // 除零
  expectErr(() => loadMem('TEMPLATE G() BEGIN IF 1 / 0 = 1 { TABLE X { id Int PRIMARY KEY } } END\nAPPLY G();\n'),
    'E_TEMPLATE_ARG', /编译期 IF 条件求值失败: 除以零/, '除零');
  // FOR 列表项数上限：64 通过、65 拒绝
  const items = (n) => Array.from({ length: n }, (_, i) => `T${i}`).join(', ');
  expectErr(() => loadMem(`TEMPLATE G() BEGIN FOR $p IN { ${items(65)} } { TABLE $p { id Int PRIMARY KEY } } END\nAPPLY G();\n`),
    'E_TEMPLATE_LIMIT', /FOR 列表项数 65 超过上限 64/, 'FOR 65 项');
  const ok64 = loadMem(`TEMPLATE G() BEGIN FOR $p IN { ${items(64)} } { TABLE $p { id Int PRIMARY KEY } } END\nAPPLY G();\n`);
  assert.strictEqual(Object.keys(ok64.tables).length, 64, 'FOR 64 项应通过');
  // 嵌套深度：16 通过、17 拒绝
  const okD = loadMem(nestedIf(16));
  assert.deepStrictEqual(Object.keys(okD.tables), ['X__G_1'], '嵌套 16 层应通过');
  expectErr(() => loadMem(nestedIf(17)), 'E_TEMPLATE_DEPTH', /编译期 IF\/FOR 嵌套深度超过上限 16/, '嵌套 17 层');
  // 模板体语句总数（分支体内递归计入）：201 → 超限
  let body = '';
  for (let i = 0; i < 201; i++) body += `TABLE T${i} { id Int PRIMARY KEY }\n`;
  expectErr(() => loadMem(`TEMPLATE G() BEGIN ${body} END\nAPPLY G();\n`),
    'E_TEMPLATE_LIMIT', /模板 G 体语句数 201 超过上限 200/, '体语句 201');
});

// ---------- T-57-04 不变量与记录同步 ----------
t('T-57-04/invariants-docs', '不变量与记录同步：0 新关键字/错误码 104 行/Host 21 方法；0.4 规范 S-13、DEC-27、发布说明、ROADMAP、README 在位；0.4 卷 B 逐字内嵌 v0.3', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法应保持 21');
  lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字不应新增（FOR 为上下文关键字，IF/ELSE 为既有保留字）');
  const errorDoc = read('docs/ERROR-CODES.md');
  const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行，实际 ${codeRows}`);

  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const kw of ['S-13', 'DEC-27', 'T-57', 'A.13', 'MAX_FOR_ITEMS', '编译期 IF']) {
    assert.ok(spec.includes(kw), `CHALK-SPEC-v0.4.md 应含 ${kw}`);
  }
  const rel = read('docs/RELEASE-NOTES-v0.4.md');
  for (const kw of ['S-13', 'DEC-27', 'T-57']) {
    assert.ok(rel.includes(kw), `RELEASE-NOTES-v0.4.md 应含 ${kw}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  assert.ok(dec.includes('DEC-27') && dec.includes('S-13'), '11-DECISIONS 应记 DEC-27（0.4 S-13）');
  const roadmap = read('docs/0.2/10-ROADMAP.md');
  const rm61 = roadmap.split('\n').find(l => l.includes('RM-61') && l.includes('|'));
  assert.ok(rm61 && rm61.includes('S-13'), '10-ROADMAP RM-61 行应记 S-13 已在 0.4 落地');
  const tReadme = read('tests-v0.4/README.md');
  assert.ok(tReadme.includes('T-57-01') && tReadme.includes('T-57-04'), 'tests-v0.4/README 应列 T-57-01…04');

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
  const tmp = makeTmpDir('t57run');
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
