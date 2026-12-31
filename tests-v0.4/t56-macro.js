'use strict';

// T-56 目标宏 MACRO（0.4 S-12 / RM-61 宏/编译期生成）用例（2026-12-31）。
//   T-56-01 0.4 正例：RULE / CONSTRAINT / OPERATION REQUIRES 三处宏调用装载期展开；嵌套宏
//           （Cheap → InRange/Positive）展开为多个目标；查询 Affordable 命中内容包；宏声明不进顶层命名空间
//   T-56-02 版本边界：0.1/0.2/0.3 不识别 MACRO（顶层 ident "MACRO" → E_PARSE_UNEXPECTED）；
//           MACRO 作普通标识符（表名）在 0.1 与 0.4 均可用；默认仍 0.1
//   T-56-03 错误与上限：实参个数 E_TEMPLATE_ARITY；未声明形参 / 取反宏调用 E_TEMPLATE_ARG；
//           改名重复 / 形参重复 / 与顶层声明重名 E_SEM_DUPLICATE；循环 E_TEMPLATE_CYCLE；
//           体目标数 200 / 展开深度 16 / 生成目标总数 2000 上限（E_TEMPLATE_LIMIT / E_TEMPLATE_DEPTH）
//   T-56-04 不变量与记录同步：0 新关键字 / 0 新错误码（104 行）/ 0 新 Host 方法（21）；0.4 规范 S-12、
//           DEC-26、RELEASE-NOTES-v0.4、ROADMAP RM-61、tests-v0.4 README 在位；0.4 卷 B 与 v0.3 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { loadModel } = require(src('core', 'loader.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const FIX = 'tests-v0.4/fixtures/t56';
const MACRO04 = `${FIX}/macro04.chalk`;
const CONTENT = `${FIX}/content.chalkc`;
const EMPTY_C = `${FIX}/empty.chalkc`;
const CONSTR = `${FIX}/macro-constr.chalk`;
const CYCLE = `${FIX}/macro-cycle.chalk`;
const NEG = `${FIX}/macro-neg.chalk`;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

// 单文件内存装载（内容包可选）；错误在装载期抛出（ChalkError 带 code/message）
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
    resolver: (rel) => ({ rel: normalize(rel), source: read(normalize(rel)) }),
  });
}
function normalize(rel) { return require(src('sema', 'modules.js')).normalizeRel(rel); }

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

function validate(sysRel, langEnv, contentRel) {
  const c = contentRel || (langEnv === '0.4' ? CONTENT : EMPTY_C);
  return cliJson(runCli(['validate', '--system', sysRel, '--content', c, '--json'], { lang: langEnv }), `validate ${sysRel} (${langEnv})`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-56-01 0.4 正例 ----------
t('T-56-01/expansion', '0.4：宏在 RULE / CONSTRAINT / OPERATION REQUIRES 内装载期展开；嵌套宏展开为多个目标；查询 Affordable 命中；宏不进顶层命名空间', () => {
  lang.set('0.4');
  const m = loadDisk(MACRO04, CONTENT);
  const rule = m.rules.find(r => r.name === 'Affordable');
  assert.ok(rule, '应存在规则 Affordable');
  assert.deepStrictEqual(rule.body.map(g => g.kind), ['Atom', 'Atom', 'Compare', 'Compare', 'Compare', 'Compare'], '宏调用的目标应就地展开为规则体目标');
  assert.deepStrictEqual(rule.body.filter(g => g.kind === 'Compare').map(g => g.op), ['>=', '<=', '>', '>='], '嵌套宏 Cheap → InRange/Positive 应展开为 price>=1, price<=5, price>0 与规则自有 cost>=price');
  const c0 = rule.body[2];
  assert.strictEqual(c0.lhs.name, 'price');
  assert.strictEqual(c0.rhs.value, 1);
  const c1 = rule.body[3];
  assert.strictEqual(c1.lhs.name, 'price');
  assert.strictEqual(c1.rhs.value, 5);

  // CLI：validate 通过 + 查询 Affordable（内容包 Unit(1,10,7)+Store(1,4) 满足；第二组不满足）
  const v = validate(MACRO04, '0.4');
  assert.strictEqual(v.ok, true, `0.4 validate 应通过: ${v.code} ${v.message}`);
  assert.strictEqual(v.data.summary.languageVersion, '0.4');
  assert.strictEqual(v.data.summary.tables.static, 2);
  const q = cliJson(runCli(['query', '--system', MACRO04, '--content', CONTENT, '--query', 'SELECT * FROM Affordable', '--json'], { lang: '0.4' }), 'query Affordable');
  assert.strictEqual(q.ok, true, `query Affordable 应通过: ${q.code} ${q.message}`);
  assert.deepStrictEqual(q.data.rows, [[1]], '仅 Unit 1 满足 price 在 [1,5] 且 cost >= price');

  // CONSTRAINT 体与 OPERATION REQUIRES 体展开
  const mc = loadDisk(CONSTR, EMPTY_C);
  assert.strictEqual(mc.constraints.length, 1, '应存在约束 NoDebt');
  const cb = mc.constraints[0].body;
  assert.deepStrictEqual(cb.map(g => g.kind), ['Atom', 'Compare'], '约束体内宏 Negative(g) 应展开为 g < 0');
  assert.strictEqual(cb[1].op, '<');
  assert.strictEqual(cb[1].lhs.name, 'g');
  assert.strictEqual(cb[1].rhs.value, 0);
  assert.ok(mc.operations.Pay, '应存在操作 Pay');
  const rq = mc.operations.Pay.requires;
  assert.deepStrictEqual(rq.map(g => g.kind), ['Atom', 'Compare'], 'REQUIRES 内宏 Enough(amount, g) 应展开为 g >= amount');
  assert.strictEqual(rq[1].op, '>=');
  assert.strictEqual(rq[1].lhs.name, 'g');
  assert.strictEqual(rq[1].rhs.name, 'amount');
  const vc = validate(CONSTR, '0.4', EMPTY_C);
  assert.strictEqual(vc.ok, true, `0.4 macro-constr validate 应通过: ${vc.code} ${vc.message}`);
  assert.strictEqual(vc.data.summary.tables.save, 1);
  assert.strictEqual(vc.data.summary.tables.static, 0);

  // 宏声明不进顶层命名空间：无顶层声明以宏名命名；同模块规则/表可正常存在
  assert.ok(!m.tables.Cheap && !m.types.Cheap, '宏名不应成为表/类型');
  const mn = loadMem('TABLE T { id Int PRIMARY KEY, x Int };\nMACRO M($x) = { $x > 0 };\nTABLE M2 { id Int PRIMARY KEY };\nRULE R(i) { T(i, x), M(x) };\n');
  assert.deepStrictEqual(Object.keys(mn.tables).sort(), ['M2', 'T']);
});

// ---------- T-56-02 版本边界 ----------
t('T-56-02/version-boundary', '0.1/0.2/0.3 不识别 MACRO（顶层 ident "MACRO" → E_PARSE_UNEXPECTED）；MACRO 作普通表名在 0.1 与 0.4 均可用；默认仍 0.1', () => {
  for (const id of ['0.1', '0.2', '0.3']) {
    const bad = validate(MACRO04, id);
    assert.strictEqual(bad.ok, false, `${id} MACRO 应被拒`);
    assert.strictEqual(bad.code, 'E_PARSE_UNEXPECTED', `${id} 应为 E_PARSE_UNEXPECTED`);
    assert.ok(/顶层期望声明关键字/.test(bad.message) && /ident "MACRO"/.test(bad.message), `${id} 消息: ${bad.message}`);
    lang.set(id);
    expectErr(() => loadMem(read(MACRO04), read(CONTENT)), 'E_PARSE_UNEXPECTED', /ident "MACRO"/, `${id} 内存装载`);
  }
  // 默认（不传 --lang / CHALK_LANG）仍 0.1
  const def = validate(MACRO04, undefined);
  assert.strictEqual(def.ok, false);
  assert.strictEqual(def.code, 'E_PARSE_UNEXPECTED');
  assert.ok(def.message.includes('ident "MACRO"'));

  // MACRO 是上下文关键字（不在保留字表）：作表名在 0.1 与 0.4 均可用
  for (const id of ['0.1', '0.4']) {
    lang.set(id);
    const m = loadMem('TABLE MACRO { id Int PRIMARY KEY, v Int };\n');
    assert.deepStrictEqual(Object.keys(m.tables), ['MACRO'], `${id} 表名 MACRO 应可用`);
  }
});

// ---------- T-56-03 错误与上限 ----------
t('T-56-03/errors-limits', '宏：实参个数 E_TEMPLATE_ARITY；未声明形参 / 取反调用 E_TEMPLATE_ARG；重名类 E_SEM_DUPLICATE；循环 E_TEMPLATE_CYCLE；体 200 / 深度 16 / 总数 2000 上限', () => {
  lang.set('0.4');
  // 实参个数
  expectErr(() => loadMem('TABLE T { id Int PRIMARY KEY, x Int };\nMACRO P($x) = { $x > 0 };\nRULE R(i) { T(i, x), P(x, 1) };\n'),
    'E_TEMPLATE_ARITY', /宏 P 需要 1 个实参，实际 2/, 'arity');
  // 未声明形参
  expectErr(() => loadMem('TABLE T { id Int PRIMARY KEY, x Int };\nMACRO P($x) = { $y > 0 };\nRULE R(i) { T(i, x), P(x) };\n'),
    'E_TEMPLATE_ARG', /宏 P 使用了未声明的参数 \$y/, '未声明形参');
  // 取反宏调用
  const neg = validate(NEG, '0.4', EMPTY_C);
  assert.strictEqual(neg.ok, false);
  assert.strictEqual(neg.code, 'E_TEMPLATE_ARG');
  assert.ok(/宏调用不能取反（NOT）: M/.test(neg.message), `取反消息: ${neg.message}`);
  // 循环（互递归）
  const cyc = validate(CYCLE, '0.4', EMPTY_C);
  assert.strictEqual(cyc.ok, false);
  assert.strictEqual(cyc.code, 'E_TEMPLATE_CYCLE');
  assert.ok(cyc.message.includes('A -> B -> A'), `循环链消息: ${cyc.message}`);
  // 循环（自递归）
  expectErr(() => loadMem('TABLE T { id Int PRIMARY KEY, x Int };\nMACRO A($x) = { A($x) };\nRULE R(i) { T(i, x), A(x) };\n'),
    'E_TEMPLATE_CYCLE', /A -> A/, '自递归');
  // 宏名重复 / 形参重复 / 与顶层声明重名
  expectErr(() => loadMem('MACRO A($x) = { $x > 0 };\nMACRO A($x) = { $x > 1 };\n'),
    'E_SEM_DUPLICATE', /宏名重复: A/, '宏名重复');
  expectErr(() => loadMem('MACRO P($x, $x) = { $x > 0 };\n'),
    'E_SEM_DUPLICATE', /宏 P 形参重复: \$x/, '形参重复');
  expectErr(() => loadMem('TABLE T { id Int PRIMARY KEY, x Int };\nTABLE M { id Int PRIMARY KEY };\nMACRO M($x) = { $x > 0 };\nRULE R(i) { T(i, x), M(x) };\n'),
    'E_SEM_DUPLICATE', /宏名 M 与模块 main 的顶层声明重名/, '与顶层声明重名');
  // 上限：宏体目标数 ≤ 200
  const goals201 = Array.from({ length: 201 }, (_, i) => `$x > ${i}`).join(', ');
  expectErr(() => loadMem(`TABLE T { id Int PRIMARY KEY, x Int };\nMACRO Big($x) = { ${goals201} };\nRULE R(i) { T(i, x), Big(x) };\n`),
    'E_TEMPLATE_LIMIT', /宏 Big 体目标数 201 超过上限 200/, '宏体上限');
  // 上限：展开链深度 ≤ 16（17 层报错、15 层通过）
  const chain = (n) => {
    let s = 'TABLE T { id Int PRIMARY KEY, x Int };\nMACRO M0($x) = { $x > 0 };\n';
    for (let i = 1; i <= n; i++) s += `MACRO M${i}($x) = { M${i - 1}($x) };\n`;
    return s + `RULE R(i) { T(i, x), M${n}(x) };\n`;
  };
  expectErr(() => loadMem(chain(17)), 'E_TEMPLATE_DEPTH', /宏展开深度超过上限 16/, '深度 17');
  const okChain = loadMem(chain(15));
  assert.deepStrictEqual(Object.keys(okChain.tables), ['T'], '深度 15 应通过');
  // 上限：单声明展开生成目标总数 ≤ 2000（倍增链 2^11 = 2048）
  let dbl = 'TABLE T { id Int PRIMARY KEY, x Int };\nMACRO M0($x) = { $x > 0 };\n';
  for (let i = 1; i <= 11; i++) dbl += `MACRO M${i}($x) = { M${i - 1}($x), M${i - 1}($x) };\n`;
  dbl += 'RULE R(i) { T(i, x), M11(x) };\n';
  expectErr(() => loadMem(dbl), 'E_TEMPLATE_LIMIT', /宏展开生成的目标总数超过上限 2000/, '目标总数上限');
});

// ---------- T-56-04 不变量与记录同步 ----------
t('T-56-04/invariants-docs', '不变量与记录同步：0 新关键字/错误码 104 行/Host 21 方法；0.4 规范 S-12、DEC-26、发布说明、ROADMAP、README 在位；0.4 卷 B 逐字内嵌 v0.3', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法应保持 21');
  lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字不应新增（MACRO 为上下文关键字）');
  const errorDoc = read('docs/ERROR-CODES.md');
  const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行，实际 ${codeRows}`);

  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const kw of ['S-12', 'DEC-26', 'T-56', 'A.12', 'MACRO', 'E_TEMPLATE_ARITY', 'MAX_MACRO_BODY']) {
    assert.ok(spec.includes(kw), `CHALK-SPEC-v0.4.md 应含 ${kw}`);
  }
  const rel = read('docs/RELEASE-NOTES-v0.4.md');
  for (const kw of ['S-12', 'DEC-26', 'T-56']) {
    assert.ok(rel.includes(kw), `RELEASE-NOTES-v0.4.md 应含 ${kw}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  assert.ok(dec.includes('DEC-26') && dec.includes('S-12'), '11-DECISIONS 应记 DEC-26（0.4 S-12）');
  const roadmap = read('docs/0.2/10-ROADMAP.md');
  const rm61 = roadmap.split('\n').find(l => l.includes('RM-61') && l.includes('|'));
  assert.ok(rm61 && rm61.includes('S-12'), '10-ROADMAP RM-61 行应记 S-12 已在 0.4 落地');
  const tReadme = read('tests-v0.4/README.md');
  assert.ok(tReadme.includes('T-56-01') && tReadme.includes('T-56-04'), 'tests-v0.4/README 应列 T-56-01…04');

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
  const tmp = makeTmpDir('t56');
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
