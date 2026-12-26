#!/usr/bin/env node
'use strict';

// R3 单元/集成测试：模块（IMPORT/EXPORT/MODULE）、模板展开、卫生改名、参数替换、
// 上限护栏、展开来源诊断、与 Host API v1（workspace.list / analyze.impact）的衔接。
// 运行：node tests/r3/run.js

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const src = (...p) => path.join(ROOT, 'src', ...p);

const { createHost, API_VERSION, METHODS } = require(src('host', 'api.js'));
const { loadModel } = require(src('core', 'loader.js'));
const { MAX_TEMPLATE_DEPTH, MAX_TEMPLATE_BODY, MAX_GENERATED_DECLS } = require(src('sema', 'template.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));

const TMP_REL = `tests/.tmp-r3-unit-${process.pid}`;
const TMP_ABS = path.join(ROOT, TMP_REL);
fs.mkdirSync(TMP_ABS, { recursive: true });

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok ${passed + failed} - ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e });
    console.log(`FAIL ${passed + failed} - ${name}`);
    console.log(`    ${e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n    ') : e}`);
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}
function assertCode(err, code, msg) {
  assert(err, `${msg || 'expected error'} (but no error thrown)`);
  assertEq(err.code, code, `${msg || 'error code'}: ${err.message}`);
}

let mSeq = 0;
/** 用内存源文件直接 loadModel（resolver 注入）。 */
function loadMem(files, entry = 'main.chalk', opts = {}) {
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
    systemFile: entry,
    systemSource: files[entry],
    contentSource: opts.content || 'CONTENT PACK "empty" VERSION 1;\n',
    contentFile: 'content.chalkc',
    resolver,
  });
}

/** 写临时文件并通过 Host workspace.open。 */
function openViaHost(files, entry = 'main.chalk', content = 'CONTENT PACK "empty" VERSION 1;\n') {
  const dirRel = `${TMP_REL}/m${++mSeq}`;
  fs.mkdirSync(path.join(ROOT, dirRel), { recursive: true });
  for (const [rel, srcText] of Object.entries(files)) {
    const p = path.join(ROOT, dirRel, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, srcText, 'utf8');
  }
  const contentPath = `${dirRel}/content.chalkc`;
  fs.writeFileSync(path.join(ROOT, contentPath), content, 'utf8');
  const host = createHost({ rootDir: ROOT });
  const env = host.invoke('workspace.open', { systemPaths: [`${dirRel}/${entry}`], contentPaths: [contentPath] });
  return { host, env, dirRel };
}

// ============================================================
// A. 词法/语法增量
// ============================================================

test('R3-A01 $param 在 TEMPLATE 体外出现 → E_PARSE_UNEXPECTED', () => {
  let err = null;
  try { loadMem({ 'main.chalk': 'MODULE main\nTABLE $t { KEY(id) id Int };\n' }); } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_UNEXPECTED');
  assertEq(err.phase, 'load');
});

test('R3-A02 MODULE 必须是第一条语句', () => {
  let err = null;
  try { loadMem({ 'main.chalk': 'TABLE T { KEY(id) id Int };\nMODULE main\n' }); } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_UNEXPECTED');
});

test('R3-A03 IMPORT 必须在声明之前', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE main\nTABLE T { KEY(id) id Int };\nIMPORT "lib.chalk"\n',
      'lib.chalk': 'MODULE lib\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_UNEXPECTED');
});

test('R3-A04 模板体内不允许嵌套 TEMPLATE', () => {
  let err = null;
  try {
    loadMem({ 'main.chalk': 'MODULE main\nTEMPLATE A($t) BEGIN TEMPLATE B($u) BEGIN TABLE $u { KEY(id) id Int }; END END\n' });
  } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_UNEXPECTED');
});

test('R3-A05 模板体内不允许 IMPORT/MODULE/EXPORT', () => {
  for (const stmt of ['IMPORT "x.chalk"', 'EXPORT X', 'MODULE inner']) {
    let err = null;
    try {
      loadMem({ 'main.chalk': `MODULE main\nTEMPLATE A($t) BEGIN ${stmt} END\n` });
    } catch (e) { err = e; }
    assertCode(err, 'E_PARSE_UNEXPECTED', stmt);
  }
});

test('R3-A06 模板形参重复 → E_SEM_DUPLICATE', () => {
  let err = null;
  try {
    loadMem({ 'main.chalk': 'MODULE main\nTEMPLATE A($t, $t) BEGIN TABLE $t { KEY(id) id Int }; END\n' });
  } catch (e) { err = e; }
  assertCode(err, 'E_SEM_DUPLICATE');
});

test('R3-A07 模板体缺 END → E_PARSE_EXPECTED', () => {
  let err = null;
  try {
    loadMem({ 'main.chalk': 'MODULE main\nTEMPLATE A($t) BEGIN TABLE $t { KEY(id) id Int };\n' });
  } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_EXPECTED');
});

// ============================================================
// B. 模块系统
// ============================================================

test('R3-B01 自导入成环 → E_MODULE_CYCLE + related 为真实 IMPORT 位置', () => {
  let err = null;
  try {
    loadMem({ 'main.chalk': 'MODULE main\nIMPORT "main.chalk"\nTABLE T { KEY(id) id Int };\n' });
  } catch (e) { err = e; }
  assertCode(err, 'E_MODULE_CYCLE');
  assertEq(err.phase, 'load');
  assert(Array.isArray(err.related) && err.related.length >= 1 && err.related.every(r => r.kind === 'import-cycle'), JSON.stringify(err.related));
  assert(err.line === 2 && err.col === 1, `span 应指向触发环的 IMPORT，实际 ${err.line}:${err.col}`);
  assertEq(err.related[0], { kind: 'import-cycle', file: 'main.chalk', line: 2, col: 1 }, 'related 应给真实 IMPORT 行列（而非伪造 1:1）');
});

test('R3-B02 IMPORT 目标不存在 → E_MODULE_IMPORT（span 指向 IMPORT）', () => {
  let err = null;
  try { loadMem({ 'main.chalk': 'MODULE main\nIMPORT "nope.chalk"\n' }); } catch (e) { err = e; }
  assertCode(err, 'E_MODULE_IMPORT');
  assertEq(err.phase, 'load');
  assert(err.line === 2 && err.col === 1, `span 应定位到 IMPORT 行，实际 ${err.line}:${err.col}`);
});

test('R3-B03 IMPORT 路径越出装载根 → E_MODULE_IMPORT', () => {
  let err = null;
  try { loadMem({ 'main.chalk': 'MODULE main\nIMPORT "../outside.chalk"\n' }); } catch (e) { err = e; }
  assertCode(err, 'E_MODULE_IMPORT');
});

test('R3-B04 导入内容包文件 → E_MODULE_IMPORT', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE main\nIMPORT "pack.chalkc"\n',
      'pack.chalkc': 'CONTENT PACK "p" VERSION 1;\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_MODULE_IMPORT');
});

test('R3-B05 EXPORT 不存在的模板 → E_MODULE_EXPORT', () => {
  let err = null;
  try { loadMem({ 'main.chalk': 'MODULE main\nEXPORT Ghost\nTABLE T { KEY(id) id Int };\n' }); } catch (e) { err = e; }
  assertCode(err, 'E_MODULE_EXPORT');
  assert(err.line === 2 && err.col === 8, `span 应指向 EXPORT 名字，实际 ${err.line}:${err.col}`);
});

test('R3-B06 模板名跨模块重复 → E_SEM_DUPLICATE（定位后一份，related 含前一份声明）', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
      'lib.chalk': 'MODULE lib\nEXPORT T\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_SEM_DUPLICATE');
  assertEq(err.phase, 'load');
  assert(err.file === 'main.chalk' && err.line === 3 && err.col === 1, `应定位后一份声明，实际 ${err.file}:${err.line}:${err.col}`);
  const rel = err.related.find(r => r.kind === 'template-decl');
  assert(rel, `related 应含 template-decl: ${JSON.stringify(err.related)}`);
  assert(rel.template === 'T' && rel.file === 'lib.chalk' && rel.line === 3 && rel.col === 1, JSON.stringify(rel));
});

test('R3-B07 未导出模板跨模块 APPLY → E_TEMPLATE_UNDEFINED', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nAPPLY Hidden(X);\n',
      'lib.chalk': 'MODULE lib\nTEMPLATE Hidden($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_UNDEFINED');
});

test('R3-B08 导出模板经传递导入可见；菱形导入同一文件只装一次（后序：被依赖者在前，入口最后）', () => {
  const files = {
    'main.chalk': 'MODULE app\nIMPORT "a.chalk"\nIMPORT "b.chalk"\nAPPLY Shared(T1);\nAPPLY AOnly(T2);\nAPPLY BOnly(T3);\n',
    'a.chalk': 'MODULE a\nIMPORT "lib.chalk"\nEXPORT AOnly\nTEMPLATE AOnly($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
    'b.chalk': 'MODULE b\nIMPORT "lib.chalk"\nEXPORT BOnly\nTEMPLATE BOnly($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
    'lib.chalk': 'MODULE lib\nEXPORT Shared\nTEMPLATE Shared($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
  };
  const model = loadMem(files);
  const rels = model.modules.map(m => m.file);
  assertEq(rels, ['lib.chalk', 'a.chalk', 'b.chalk', 'main.chalk'], '后序装载顺序');
  assertEq(rels.filter(r => r === 'lib.chalk').length, 1, 'lib 只装一次');
  assertEq(model.modules[model.modules.length - 1].entry, true, '入口在最后');
  assert(model.tables.T1 && model.tables.T2 && model.tables.T3, Object.keys(model.tables).join(','));
  assertEq(model.templateCount, 3);
  const libInfo = model.modules.find(m => m.file === 'lib.chalk');
  assertEq(libInfo.exports, ['Shared']);
  assertEq(libInfo.templateCount, 1);
});

test('R3-B09 子目录 IMPORT 相对当前文件目录解析', () => {
  const model = loadMem({
    'main.chalk': 'MODULE app\nIMPORT "sub/lib.chalk"\nAPPLY FromSub(T1);\n',
    'sub/lib.chalk': 'MODULE lib\nEXPORT FromSub\nTEMPLATE FromSub($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
  });
  assert(model.tables.T1, '子目录模板可用');
});

test('R3-B10 普通顶层声明跨模块合并进全局命名空间，带 module 归属', () => {
  const model = loadMem({
    'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nTABLE MainT { KEY(id) id Int };\n',
    'lib.chalk': 'MODULE lib\nTABLE LibT { KEY(id) id Int };\n',
  });
  assert(model.tables.MainT && model.tables.LibT, Object.keys(model.tables).join(','));
  assertEq(model.tables.MainT.module, 'app');
  assertEq(model.tables.LibT.module, 'lib');
});

test('R3-B11 模块名默认：入口 main，被导入文件取文件名去扩展', () => {
  const model = loadMem({
    'main.chalk': 'IMPORT "helper.chalk"\nTABLE T { KEY(id) id Int };\n',
    'helper.chalk': 'TABLE H { KEY(id) id Int };\n',
  });
  assertEq(model.modules.map(m => m.name), ['helper', 'main']);
});

// ============================================================
// C. 模板展开：卫生、嵌套、参数、上限、来源
// ============================================================

test('R3-C01 卫生改名：模板体内顶层名 <Orig>__<Template>_<n>，引用一致，$p 注入名不改', () => {
  const model = loadMem({
    'main.chalk': `MODULE main
TABLE Helper { KEY(id) id Int, note String };
TABLE Out { KEY(id) id Int };
TEMPLATE Aux($t)
BEGIN
  TABLE Helper { KEY(id) id Int, v Int };
  RULE AuxView(id, v) { Helper(id, v) };
  TABLE $t { KEY(id) id Int, v Int };
  VIEW AuxQ AS SELECT h.v AS v FROM Helper AS h;
END
APPLY Aux(Mine);
APPLY Aux(Mine2);
`,
  });
  const names = Object.keys(model.tables).sort();
  assertEq(names, ['Helper', 'Helper__Aux_1', 'Helper__Aux_2', 'Mine', 'Mine2', 'Out'], '表名集合');
  assert(Object.keys(model.ruleGroups).includes('AuxView__Aux_1'), '规则名应改名: ' + Object.keys(model.ruleGroups).join(','));
  assert(Object.keys(model.ruleGroups).includes('AuxView__Aux_2'), '第二个展开序号应为 2');
  assert(Object.keys(model.views).includes('AuxQ__Aux_1') && Object.keys(model.views).includes('AuxQ__Aux_2'), '视图名应改名');
  // 规则体内谓词引用同步改名（指向卫生改名后的 Helper__Aux_1，而不是外层 Helper）
  const rg = model.ruleGroups.AuxView__Aux_1;
  const rels = rg.rules.map(r => r.deps.map(d => d.rel));
  assert(rels.some(list => list.includes('Helper__Aux_1')), '规则体引用应指向 Helper__Aux_1: ' + JSON.stringify(rels));
  assert(!rels.some(list => list.includes('Helper')), '规则体不得引用外层 Helper: ' + JSON.stringify(rels));
  // 视图引用同样改名（含表引用，查 depGraph.views）
  const vdeps = model.depGraph.views.AuxQ__Aux_1;
  assert(vdeps.includes('Helper__Aux_1'), '视图依赖应指向 Helper__Aux_1: ' + JSON.stringify(vdeps));
  // 原外层 Helper 仍在，且未被子展开污染（列 note 仍在，无 v）
  assertEq(model.tables.Helper.columns.map(c => c.name), ['id', 'note']);
  assertEq(model.tables.Helper__Aux_1.columns.map(c => c.name), ['id', 'v']);
});

test('R3-C02 嵌套 APPLY：内层展开独立序号、内层卫生改名、$p 沿调用链传递', () => {
  const model = loadMem({
    'main.chalk': `MODULE main
TEMPLATE Inner($t)
BEGIN
  TABLE Core { KEY(id) id Int };
  TABLE $t { KEY(id) id Int };
  RULE InnerR(id) { Core(id) };
END
TEMPLATE Outer($t)
BEGIN
  TABLE OuterT { KEY(id) id Int };
  APPLY Inner($t);
END
APPLY Outer(Leaf);
`,
  });
  const names = Object.keys(model.tables).sort();
  assertEq(names, ['Core__Inner_2', 'Leaf', 'OuterT__Outer_1'], '嵌套展开表名与序号');
  assert(model.ruleGroups.InnerR__Inner_2, '内层规则名用内层序号');
  const deps = model.ruleGroups.InnerR__Inner_2.rules[0].deps.map(d => d.rel);
  assert(deps.includes('Core__Inner_2'), JSON.stringify(deps));
});

test('R3-C03 ENUM 展开：枚举类型名与枚举值同步卫生改名', () => {
  const model = loadMem({
    'main.chalk': `MODULE main
TEMPLATE WithEnum($t)
BEGIN
  ENUM Tone { Calm, Wild };
  TABLE $t { KEY(id) id Int, tone Tone };
END
APPLY WithEnum(Mood);
`,
  });
  assert(model.types.Tone__WithEnum_1 && model.types.Tone__WithEnum_1.kind === 'enum', '枚举类型改名');
  assertEq(model.enumValueType.Calm__WithEnum_1, 'Tone__WithEnum_1');
  assertEq(model.enumValueType.Wild__WithEnum_1, 'Tone__WithEnum_1');
  assertEq(model.tables.Mood.columns[1].type, 'Tone__WithEnum_1');
});

test('R3-C04 模板体引用未声明 $x → E_TEMPLATE_ARG', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE main\nTEMPLATE One($t) BEGIN TABLE $t { KEY(x) x Int, y $nope }; END\nAPPLY One(X);\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_ARG', '列类型位置未声明参数');
  assertEq(err.phase, 'load');
});

test('R3-C05 名称位置传字面量 → E_TEMPLATE_ARG', () => {
  let err = null;
  try {
    loadMem({ 'main.chalk': 'MODULE main\nTEMPLATE One($t) BEGIN TABLE $t { KEY(id) id Int }; END\nAPPLY One(5);\n' });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_ARG');
  assert(err.line === 3, `span 应指向 APPLY，实际行 ${err.line}`);
});

test('R3-C06 LIMIT $p：非负 Int 字面量生效；负数/字符串 → E_TEMPLATE_ARG', () => {
  const ok = loadMem({
    'main.chalk': `MODULE main
TABLE T { KEY(id) id Int };
TEMPLATE Top($v, $lim)
BEGIN
  VIEW $v AS SELECT t.id AS id FROM T AS t ORDER BY id ASC LIMIT $lim;
END
APPLY Top(Top3, 3);
`,
  });
  assertEq(ok.views.Top3.query.limit, 3, 'LIMIT 替换为整数 3');
  const badInputs = ['-1', '"3"', 'three'];
  for (const bad of badInputs) {
    let err = null;
    try {
      loadMem({
        'main.chalk': `MODULE main
TABLE T { KEY(id) id Int };
TEMPLATE Top($v, $lim)
BEGIN
  VIEW $v AS SELECT t.id AS id FROM T AS t LIMIT $lim;
END
APPLY Top(Top3, ${bad});
`,
      });
    } catch (e) { err = e; }
    assertCode(err, 'E_TEMPLATE_ARG', `LIMIT 实参 ${bad}`);
  }
});

test('R3-C07 模板展开深度：16 层通过，17 层 → E_TEMPLATE_DEPTH', () => {
  function chain(depth) {
    const lines = ['MODULE main'];
    for (let i = 1; i < depth; i++) lines.push(`TEMPLATE T${i}($t) BEGIN APPLY T${i + 1}($t); END`);
    lines.push(`TEMPLATE T${depth}($t) BEGIN TABLE $t { KEY(id) id Int }; END`);
    lines.push('APPLY T1(Leaf);');
    return lines.join('\n') + '\n';
  }
  assertEq(MAX_TEMPLATE_DEPTH, 16);
  const ok = loadMem({ 'main.chalk': chain(16) });
  assert(ok.tables.Leaf, '16 层应通过');
  let err = null;
  try { loadMem({ 'main.chalk': chain(17) }); } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_DEPTH');
  assertEq(err.phase, 'load');
});

test('R3-C08 模板体语句数 > 200 → E_TEMPLATE_LIMIT（即使未被 APPLY）；恰好 200 通过', () => {
  assertEq(MAX_TEMPLATE_BODY, 200);
  const body = [];
  for (let i = 0; i < 201; i++) body.push(`TYPE P${i}`);
  let err = null;
  try {
    loadMem({ 'main.chalk': `MODULE main\nTEMPLATE Big() BEGIN ${body.join(';\n')}; END\n` });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_LIMIT');
  assertEq(err.phase, 'load');
  assert(err.file === 'main.chalk' && err.line === 2 && err.col === 1, `单模板体超限应定位到 TEMPLATE 声明行，实际 ${err.line}:${err.col}`);
  const okBody = body.slice(0, 200);
  const ok = loadMem({ 'main.chalk': `MODULE main\nTEMPLATE Big() BEGIN ${okBody.join(';\n')}; END\nAPPLY Big();\n` });
  assertEq(Object.keys(ok.types).filter(n => /^P\d+__Big_1$/.test(n)).length, 200, '200 条应通过（模板体内名字卫生改名）');
});

test('R3-C09 展开生成的顶层声明总数 > 2000 → E_TEMPLATE_LIMIT；恰好 2000 通过', () => {
  assertEq(MAX_GENERATED_DECLS, 2000);
  const body = [];
  for (let i = 0; i < 200; i++) body.push(`TYPE P${i}`);
  const applies = [];
  for (let i = 0; i < 11; i++) applies.push('APPLY Big();');
  const overSrc = `MODULE main\nTEMPLATE Big() BEGIN ${body.join(';\n')}; END\n${applies.join('\n')}\n`;
  let err = null;
  try {
    loadMem({ 'main.chalk': overSrc });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_LIMIT');
  assertEq(err.phase, 'load');
  // 总量超限应定位到触发超限的那次 APPLY（第 11 次 APPLY）；具体行号随模板体换行而定，直接按源文核对
  const hitLine = overSrc.split('\n')[err.line - 1] || '';
  assert(err.col === 1 && hitLine === 'APPLY Big();', `总量超限应定位触发超限的 APPLY，实际 ${err.line}:${err.col} -> ${JSON.stringify(hitLine)}`);
  const applies10 = applies.slice(0, 10);
  const ok = loadMem({ 'main.chalk': `MODULE main\nTEMPLATE Big() BEGIN ${body.join(';\n')}; END\n${applies10.join('\n')}\n` });
  assertEq(Object.keys(ok.types).filter(n => /^P\d+__Big_\d+$/.test(n)).length, 2000, '恰好 2000 应通过');
});

test('R3-C10 生成物 sema 错误：span 指向 APPLY 调用点，message 带模板前缀，related 含展开帧与模板声明', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
TEMPLATE Bad($t)
BEGIN
  TABLE $t { KEY(id) id Int, x MissingType };
END
APPLY Bad(X);
`,
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TYPE_UNKNOWN');
  assertEq(err.phase, 'load');
  assertEq(err.file, 'main.chalk');
  assertEq(err.line, 6, 'span 行指向 APPLY');
  assertEq(err.col, 1, 'span 列指向 APPLY');
  assert(err.message.startsWith('模板 Bad 展开产物: '), err.message);
  const frame = err.related.find(r => r.kind === 'expansion');
  assert(frame && frame.template === 'Bad' && frame.file === 'main.chalk' && frame.line === 6 && frame.col === 1,
    JSON.stringify(err.related));
  const decl = err.related.find(r => r.kind === 'template-decl');
  assert(decl && decl.template === 'Bad' && decl.line === 2 && decl.col === 1, JSON.stringify(err.related));
});

test('R3-C11 嵌套展开出错：message 前缀用最内层模板，related 帧由外到内', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
TEMPLATE Inner($t)
BEGIN
  TABLE $t { KEY(id) id Int, x NopeType };
END
TEMPLATE Outer($t)
BEGIN
  APPLY Inner($t);
END
APPLY Outer(X);
`,
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TYPE_UNKNOWN');
  assert(err.message.startsWith('模板 Inner 展开产物: '), err.message);
  const frames = err.related.filter(r => r.kind === 'expansion').map(r => r.template);
  assertEq(frames, ['Outer', 'Inner'], 'related 展开帧由外到内');
  assertEq(err.line, 8, 'span 指向最内层 APPLY 调用点（Outer 体内的 APPLY Inner）');
});

test('R3-C12 模板体普通引用外层全局对象（不卫生改名）', () => {
  const model = loadMem({
    'main.chalk': `MODULE main
TABLE GlobalT { KEY(id) id Int };
TEMPLATE Uses($r)
BEGIN
  RULE $r(id) { GlobalT(id) };
END
APPLY Uses(MyRule);
`,
  });
  assert(model.ruleGroups.MyRule, '规则名由参数注入');
  assert(model.ruleGroups.MyRule.rules[0].deps.some(d => d.rel === 'GlobalT'), '引用外层 GlobalT 不改名');
});

// ============================================================
// D. Host API v1 衔接：展开产物可查询、workspace.list、analyze.impact
// ============================================================

const PAIR_TEMPLATE = `MODULE main
TEMPLATE Pair($tbl, $rel, $op, $cmd)
BEGIN
  SAVE TABLE $tbl {
    KEY(owner)
    owner Int,
    value Int
  };
  RULE $rel(owner, value) { $tbl(owner, value) };
  OPERATION $op(who: Int, v: Int) {
    EFFECTS { add $tbl(who, v); }
  };
  COMMAND $cmd(who: Int, v: Int) -> $op(who, v);
END
APPLY Pair(Stash, StashAll, PutStash, CmdStash);
`;

test('R3-D01 展开生成的 SAVE 表/规则/操作/命令可经 Host 打开并查询', () => {
  const { host, env } = openViaHost({ 'main.chalk': PAIR_TEMPLATE });
  try {
    assert(env.ok === true, env.code + ' ' + env.message);
    const wsId = env.data.workspaceId;
    const q = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT r.owner AS owner, r.value AS value FROM StashAll AS r' });
    assert(q.ok === true && q.data.rowCount === 0, q.code + ' ' + q.message);
    assertEq(q.data.columns, [{ name: 'owner', type: 'Int' }, { name: 'value', type: 'Int' }]);
    const objs = host.invoke('objects.list', { workspaceId: wsId });
    assert(objs.ok, objs.code + ' ' + objs.message);
    const names = (objs.data.objects || objs.data.items || []).map(o => o.name);
    for (const n of ['Stash', 'StashAll', 'PutStash', 'CmdStash']) {
      assert(names.includes(n), `objects.list 应含 ${n}: ${names.join(',')}`);
    }
    const dr = host.invoke('command.dryRun', { workspaceId: wsId, command: 'CmdStash', args: { who: 1, v: 2 } });
    assert(dr.ok === true, dr.code + ' ' + dr.message);
  } finally {
    host.invoke('workspace.close', { workspaceId: env.data && env.data.workspaceId });
  }
});

test('R3-D02 workspace.list 返回已开工作区与模块清单', () => {
  const { host, env, dirRel } = openViaHost({
    'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nAPPLY Shared(T1);\n',
    'lib.chalk': 'MODULE lib\nEXPORT Shared\nTEMPLATE Shared($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
  });
  try {
    assert(env.ok === true, env.code + ' ' + env.message);
    const lst = host.invoke('workspace.list', {});
    assert(lst.ok === true, lst.code + ' ' + lst.message);
    assertEq(lst.data.workspaces.length, 1);
    const w = lst.data.workspaces[0];
    assertEq(w.workspaceId, env.data.workspaceId);
    assertEq(w.revision, 0);
    assertEq(w.modules, [{ name: 'lib', file: `${dirRel}/lib.chalk`, entry: false }, { name: 'app', file: `${dirRel}/main.chalk`, entry: true }]);
    assert(typeof w.summary === 'object' && w.summary.tables && w.summary.tables.static === 1, JSON.stringify(w.summary));
    host.invoke('workspace.close', { workspaceId: env.data.workspaceId });
    const after = host.invoke('workspace.list', {});
    assert(after.ok === true && after.data.workspaces.length === 0, '关闭后列表为空');
  } finally {
    if (env.data) host.invoke('workspace.close', { workspaceId: env.data.workspaceId });
  }
});

test('R3-D03 analyze.impact：对展开生成的表，直接受影响规则/传递受影响视图/操作/命令', () => {
  const { host, env } = openViaHost({
    'main.chalk': `MODULE main
TEMPLATE Stack($t, $r, $v, $op, $cmd)
BEGIN
  SAVE TABLE $t { KEY(id) id Int, n Int };
  RULE $r(id, n) { $t(id, n) };
  RULE Mid(id, n) { $r(id, n) };
  VIEW $v AS SELECT m.id AS id FROM Mid AS m;
  OPERATION $op(who: Int, k: Int) { EFFECTS { add $t(who, k); } };
  COMMAND $cmd(who: Int, k: Int) -> $op(who, k);
END
APPLY Stack(Score, ScoreRule, ScoreView, ScoreOp, CmdScore);
`,
  });
  try {
    assert(env.ok === true, env.code + ' ' + env.message);
    const wsId = env.data.workspaceId;
    const im = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score' });
    assert(im.ok === true, im.code + ' ' + im.message);
    assertEq(im.data.target, 'Score');
    // $r 注入的名字不改名（ScoreRule）；模板体内直接书写的 Mid 卫生改名为 Mid__Stack_1
    assertEq(im.data.affectedRules, ['Mid__Stack_1', 'ScoreRule']);
    assertEq(im.data.affectedViews, ['ScoreView']);
    assertEq(im.data.affectedOperations, ['ScoreOp']);
    assertEq(im.data.affectedCommands, ['CmdScore']);
    const direct = im.data.directlyAffected.map(x => `${x.kind}:${x.name}`);
    assert(direct.includes('rule:ScoreRule'), JSON.stringify(im.data.directlyAffected));
    const trans = im.data.transitivelyAffected.map(x => `${x.kind}:${x.name}`);
    assert(trans.includes('view:ScoreView') && trans.includes('rule:Mid__Stack_1'), JSON.stringify(im.data.transitivelyAffected));
    // kind:name 形式与裸名一致
    const im2 = host.invoke('analyze.impact', { workspaceId: wsId, target: 'save-table:Score' });
    assert(im2.ok === true, im2.code + ' ' + im2.message);
    assertEq(im2.data.affectedViews, im.data.affectedViews);
  } finally {
    if (env.data) host.invoke('workspace.close', { workspaceId: env.data.workspaceId });
  }
});

test('R3-D04 analyze.impact：未知对象 → E_SEM_UNDEFINED；缺 target → E_ARG_MISSING', () => {
  const { host, env } = openViaHost({ 'main.chalk': 'MODULE main\nTABLE T { KEY(id) id Int };\n' });
  try {
    assert(env.ok === true, env.code + ' ' + env.message);
    const wsId = env.data.workspaceId;
    const im = host.invoke('analyze.impact', { workspaceId: wsId, target: 'NoSuchThing' });
    assert(im.ok === false && im.code === 'E_SEM_UNDEFINED', im.code + ' ' + im.message);
    const im0 = host.invoke('analyze.impact', { workspaceId: wsId, target: '' });
    assert(im0.ok === false && im0.code === 'E_ARG_MISSING', im0.code + ' ' + im0.message);
  } finally {
    if (env.data) host.invoke('workspace.close', { workspaceId: env.data.workspaceId });
  }
});

test('R3-D05 Host API v1：API_VERSION=1.0，前 15 个方法冻结（R4 起只追加至 21）含 workspace.list 与 analyze.impact', () => {
  assertEq(API_VERSION, '1.0');
  // R4（ADR-0017）：前 15 方法名/顺序冻结，R4 只追加 6 个方法
  const R3_FROZEN = ['workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
    'objects.list', 'objects.describe', 'table.read', 'query.run', 'command.dryRun', 'command.execute',
    'analyze.explainUnavailable', 'analyze.impact', 'save.save', 'save.load', 'save.replay'];
  assertEq(METHODS.slice(0, 15).join(','), R3_FROZEN.join(','), JSON.stringify(METHODS));
  assertEq(METHODS.length, 21, JSON.stringify(METHODS));
  assert(METHODS.includes('workspace.list') && METHODS.includes('analyze.impact'), '新方法应在 METHODS 中');
  const host = createHost({ rootDir: ROOT });
  const unk = host.invoke('no.such.method', {});
  assert(unk.ok === false && unk.code === 'E_ARG_TYPE', unk.code);
});

// ============================================================
// E. 独立审查返工回归（R3-REVIEW A01 / A02 / A05 / A06 / A07 / A09）
// ============================================================

test('R3-E01 A01：导出模板体内调用同模块私有辅助模板合法；生成物归属顶层调用方', () => {
  const model = loadMem({
    'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nAPPLY Main(Stash);\n',
    'lib.chalk': `MODULE lib
EXPORT Main
TEMPLATE Helper($t)
BEGIN
  TABLE $t { KEY(id) id Int, v Int };
END
TEMPLATE Main($t)
BEGIN
  APPLY Helper($t);
  TABLE Extra { KEY(id) id Int };
END
`,
  });
  assert(model.tables.Stash, 'Stash 应生成: ' + Object.keys(model.tables).join(','));
  assert(model.tables.Extra__Main_1, 'Main 体内书写的 Extra 应卫生改名: ' + Object.keys(model.tables).join(','));
  assertEq(model.tables.Stash.module, 'app', '嵌套生成的 Stash 归属最外层调用方 app');
  assertEq(model.tables.Extra__Main_1.module, 'app', 'Extra__Main_1 归属最外层调用方 app');
});

test('R3-E02 A01：嵌套 APPLY 的可见性按书写方模块（外层模板所属模块）判定 —— 访问其他模块未导出模板仍报 E_TEMPLATE_UNDEFINED', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nIMPORT "other.chalk"\nAPPLY Pub(Stash);\n',
      'lib.chalk': `MODULE lib
IMPORT "other.chalk"
EXPORT Pub
TEMPLATE Pub($t)
BEGIN
  APPLY Priv($t);
END
`,
      'other.chalk': 'MODULE other\nTEMPLATE Priv($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_UNDEFINED');
  assertEq(err.phase, 'load');
  assertEq(err.file, 'lib.chalk', 'span 应指向 lib 内书写的嵌套 APPLY');
  assertEq(err.line, 6, 'span 行');
  assertEq(err.col, 3, 'span 列');
  assert(/不能从模块 lib 使用/.test(err.message), `消息应说明书写方模块 lib（而非 app）: ${err.message}`);
  assertEq(err.related.filter(r => r.kind === 'expansion').map(r => [r.template, r.file, r.line]), [['Pub', 'main.chalk', 4]], 'related 应为外层展开帧');
});

test('R3-E03 A01：外层模板可嵌套调用其他模块已导出模板（书写方模块可见）', () => {
  const model = loadMem({
    'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nIMPORT "other.chalk"\nAPPLY Pub(Stash);\n',
    'lib.chalk': `MODULE lib
IMPORT "other.chalk"
EXPORT Pub
TEMPLATE Pub($t)
BEGIN
  APPLY Open($t);
END
`,
    'other.chalk': 'MODULE other\nEXPORT Open\nTEMPLATE Open($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
  });
  assert(model.tables.Stash, '跨模块嵌套 APPLY 应成功: ' + JSON.stringify(model.diagnostics || []));
  assertEq(model.tables.Stash.module, 'app');
});

test('R3-E04 A02：$p 注入的枚举字面量不改名 —— 与模板内部同名枚举值不冲突', () => {
  const model = loadMem({
    'main.chalk': `MODULE main
ENUM Color { Red, Blue };
TEMPLATE Mark($t, $ty, $r, $e)
BEGIN
  ENUM Shade { Red, Black };
  SAVE TABLE $t { KEY(id) id Int, c $ty };
  RULE $r(id, c) { $t(id, c) c = $e };
END
APPLY Mark(Flag, Color, FlagRed, @Red);
`,
  });
  assertEq(model.tables.Flag.columns[1].type, 'Color', '注入的 $ty 保持调用方类型名');
  assertEq(model.enumValueType.Red, 'Color', '调用方 @Red 仍属于 Color');
  assertEq(model.enumValueType.Red__Mark_1, 'Shade__Mark_1', '模板体内直接书写的枚举值 Red 仍被卫生改名');
  assert(model.ruleGroups.FlagRed, '规则 FlagRed 应存在');
  // atom 实参位置（RULE 体 $t(id, $e)）：注入 @Red 同样不改名，落调用方 Color 列成功
  const atomModel = loadMem({
    'main.chalk': `MODULE main
ENUM Color { Red, Blue };
TEMPLATE Mark($t, $r, $e)
BEGIN
  ENUM Shade { Red, Black };
  SAVE TABLE $t { KEY(id) id Int, c Color };
  RULE $r(id) { $t(id, $e) };
END
APPLY Mark(Flag2, FlagRule2, @Red);
`,
  });
  assertEq(atomModel.tables.Flag2.columns[1].type, 'Color', 'atom 位置列类型仍为调用方 Color');
  assertEq(atomModel.enumValueType.Red, 'Color', 'atom 位置注入的 @Red 仍属于 Color');
  assertEq(atomModel.enumValueType.Red__Mark_1, 'Shade__Mark_1', 'atom 位置注入不触发模板内枚举改名');
  assert(atomModel.ruleGroups.FlagRule2, '规则 FlagRule2 应存在');
});

test('R3-E05 A02：$p 注入的枚举字面量不得被模板内部同名枚举静默捕获（应报 E_TYPE_MISMATCH）', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
ENUM Color { Red, Blue };
TEMPLATE Bad($t, $r, $e)
BEGIN
  ENUM Inner { Red };
  SAVE TABLE $t { KEY(id) id Int, c Inner };
  RULE $r(id, c) { $t(id, c) c = $e };
END
APPLY Bad(T, TRule, @Red);
`,
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TYPE_MISMATCH', '注入的 @Red 属于 Color，不得静默当作 Inner 的改名值');
  assertEq(err.phase, 'load');
  assertEq(err.line, 9, 'span 指向 APPLY');
  assert(err.message.startsWith('模板 Bad 展开产物: '), err.message);
  assertEq(err.related.filter(r => r.kind === 'expansion').map(r => r.template), ['Bad']);
  // atom 实参位置（RULE 体 $t(id, $e)）：注入 @Red 落模板内同名枚举 Inner 列 → 同样报 E_TYPE_MISMATCH
  let err2 = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
ENUM Color { Red, Blue };
TEMPLATE Bad2($t, $r, $e)
BEGIN
  ENUM Inner { Red };
  SAVE TABLE $t { KEY(id) id Int, c Inner };
  RULE $r(id) { $t(id, $e) };
END
APPLY Bad2(T2, TRule2, @Red);
`,
    });
  } catch (e) { err2 = e; }
  assertCode(err2, 'E_TYPE_MISMATCH', 'atom 位置注入的 @Red 不得静默当作 Inner 的改名值');
  assertEq(err2.phase, 'load');
  assertEq(err2.line, 9, 'span 指向 APPLY');
  assert(err2.message.startsWith('模板 Bad2 展开产物: '), err2.message);
});

test('R3-E06 A02：模板体内直接书写的枚举字面量仍按卫生改名（对内层类型成立；对调用方类型则 E_TYPE_MISMATCH）', () => {
  // 正例：列类型为模板内枚举 Inner（改名后），体内 @Red 改名后类型匹配；调用方也有 Color.Red 但不得被绑定
  const ok = loadMem({
    'main.chalk': `MODULE main
ENUM Color { Red, Blue };
TEMPLATE Keep($t, $r)
BEGIN
  ENUM Inner { Red };
  TABLE $t { KEY(id) id Int, c Inner };
  RULE $r(id, c) { $t(id, c) c = @Red };
END
APPLY Keep(T, TRule);
`,
  });
  assertEq(ok.enumValueType.Red, 'Color');
  assertEq(ok.enumValueType.Red__Keep_1, 'Inner__Keep_1');
  assertEq(ok.tables.T.columns[1].type, 'Inner__Keep_1');
  // 反例：列类型为调用方 Color，体内 @Red 已改名为 Inner 的枚举值 → 类型不一致
  let err = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
ENUM Color { Red, Blue };
TABLE T { KEY(id) id Int, c Color };
TEMPLATE Keep($r)
BEGIN
  ENUM Inner { Red };
  RULE $r(id, c) { T(id, c) c = @Red };
END
APPLY Keep(TRule);
`,
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TYPE_MISMATCH', '体内 @Red 应绑定模板内枚举（改名后），与调用方 Color 列不匹配');
  assertEq(err.phase, 'load');
});

test('R3-E07 A07：多文件环的 related 给出各文件互异行号上的真实 IMPORT 位置', () => {
  // 各文件 IMPORT 放在不同行：main→b 在第 5 行、b→c 在第 8 行、c→main 在第 11 行
  const mk = (mod, blanks, target) => ['MODULE ' + mod, ...Array(blanks).fill(''), `IMPORT "${target}"`].join('\n') + '\n';
  let err = null;
  try {
    loadMem({
      'main.chalk': mk('main', 3, 'b.chalk'),
      'b.chalk': mk('b', 6, 'c.chalk'),
      'c.chalk': mk('c', 9, 'main.chalk'),
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_MODULE_CYCLE');
  assertEq(err.phase, 'load');
  assert(err.file === 'c.chalk' && err.line === 11 && err.col === 1, `span 应指向触发回边的 IMPORT，实际 ${err.file}:${err.line}:${err.col}`);
  assertEq(err.related, [
    { kind: 'import-cycle', file: 'main.chalk', line: 5, col: 1 },
    { kind: 'import-cycle', file: 'b.chalk', line: 8, col: 1 },
    { kind: 'import-cycle', file: 'c.chalk', line: 11, col: 1 },
  ], 'related 每项应指向该节点文件发出的环内 IMPORT（file 与 line/col 同源）');
  // 两方环异行号：main→b 在第 5 行、b→main 在第 3 行
  let err2 = null;
  try {
    loadMem({
      'main.chalk': mk('main', 3, 'b.chalk'),
      'b.chalk': mk('b', 1, 'main.chalk'),
    });
  } catch (e) { err2 = e; }
  assertCode(err2, 'E_MODULE_CYCLE');
  assert(err2.file === 'b.chalk' && err2.line === 3 && err2.col === 1, `两方环 span 应在 b.chalk:3:1，实际 ${err2.file}:${err2.line}:${err2.col}`);
  assertEq(err2.related, [
    { kind: 'import-cycle', file: 'main.chalk', line: 5, col: 1 },
    { kind: 'import-cycle', file: 'b.chalk', line: 3, col: 1 },
  ], '两方环异行号不得跨文件错配行列');
});

test('R3-E08 A07：同模块模板重名 → E_SEM_DUPLICATE（定位后一份，related 含前一份）', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': 'MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END\n',
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_SEM_DUPLICATE');
  assertEq(err.phase, 'load');
  assert(err.file === 'main.chalk' && err.line === 3 && err.col === 1, `应定位第二份声明，实际 ${err.line}:${err.col}`);
  assertEq(err.related, [{ kind: 'template-decl', template: 'T', file: 'main.chalk', line: 2, col: 1 }]);
});

test('R3-E09 A09：E_TEMPLATE_ARITY 单元断言（span 指向嵌套 APPLY，related 为外层展开帧）', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
TEMPLATE Outer($t)
BEGIN
  APPLY One($t, $t);
END
TEMPLATE One($t)
BEGIN
  TABLE $t { KEY(id) id Int };
END
APPLY Outer(X);
`,
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_ARITY');
  assertEq(err.phase, 'load');
  assert(err.file === 'main.chalk' && err.line === 4 && err.col === 3, `span 应指向嵌套 APPLY，实际 ${err.file}:${err.line}:${err.col}`);
  assert(/模板 One 需要 1 个实参，实际 2/.test(err.message), err.message);
  assertEq(err.related, [{ kind: 'expansion', template: 'Outer', file: 'main.chalk', line: 10, col: 1 }], 'related 为外层展开帧');
});

test('R3-E10 A09：E_TEMPLATE_CYCLE 单元断言（span 指向回边 APPLY，related 帧由外到内）', () => {
  let err = null;
  try {
    loadMem({
      'main.chalk': `MODULE main
TEMPLATE T1($t)
BEGIN
  APPLY T2($t);
END
TEMPLATE T2($t)
BEGIN
  APPLY T1($t);
END
APPLY T1(X);
`,
    });
  } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_CYCLE');
  assertEq(err.phase, 'load');
  assert(err.file === 'main.chalk' && err.line === 8 && err.col === 3, `span 应指向回边 APPLY T1，实际 ${err.file}:${err.line}:${err.col}`);
  assert(/T1 -> T2 -> T1/.test(err.message), err.message);
  assertEq(err.related.filter(r => r.kind === 'expansion').map(r => [r.template, r.line, r.col]), [['T1', 10, 1], ['T2', 4, 3]], 'related 帧由外到内');
});

test('R3-E11 A09：环优先于深度（16 层后代回 T1 / 自递归 T16 均报 E_TEMPLATE_CYCLE 而非 DEPTH）', () => {
  function chain16(lastBody) {
    const lines = ['MODULE main'];
    for (let i = 1; i < 16; i++) lines.push(`TEMPLATE T${i}($t) BEGIN APPLY T${i + 1}($t); END`);
    lines.push(`TEMPLATE T16($t) BEGIN ${lastBody} END`);
    lines.push('APPLY T1(Leaf);');
    return lines.join('\n') + '\n';
  }
  // 对照：无环 16 层通过
  const ok = loadMem({ 'main.chalk': chain16('TABLE $t { KEY(id) id Int };') });
  assert(ok.tables.Leaf, '16 层无环应通过');
  // 回到 T1（展开深度本将达 17）→ 环
  let err = null;
  try { loadMem({ 'main.chalk': chain16('APPLY T1($t);') }); } catch (e) { err = e; }
  assertCode(err, 'E_TEMPLATE_CYCLE', 'T16 → T1 应报环');
  assert(/^模板展开循环: T1 -> T2 -> /.test(err.message) && /-> T1$/.test(err.message), err.message);
  assertEq(err.line, 17, 'span 指向 T16 体内 APPLY T1 所在行');
  assertEq(err.related.filter(r => r.kind === 'expansion').length, 16, 'related 应含 16 层展开帧');
  // 自递归 T16
  let err2 = null;
  try { loadMem({ 'main.chalk': chain16('APPLY T16($t);') }); } catch (e) { err2 = e; }
  assertCode(err2, 'E_TEMPLATE_CYCLE', 'T16 → T16 应报环');
  assertEq(err2.line, 17);
});

test('R3-E12 A09：展开生成物进入 strata 与 depGraph.rules（生成规则被当作普通声明参与分层）', () => {
  const model = loadMem({
    'main.chalk': `MODULE main
TEMPLATE Stack($t, $r)
BEGIN
  SAVE TABLE $t { KEY(id) id Int, n Int };
  RULE $r(id, n) { $t(id, n) };
  RULE Mid(id, n) { $r(id, n) };
END
APPLY Stack(Score, ScoreRule);
`,
  });
  assert(model.ruleGroups.ScoreRule, '生成的 ScoreRule 应存在');
  assert(model.ruleGroups.Mid__Stack_1, '体内书写并由嵌套引用的 Mid 应改名: ' + Object.keys(model.ruleGroups).join(','));
  assert(model.depGraph && model.depGraph.rules, 'depGraph.rules 缺失');
  assert(model.depGraph.rules.ScoreRule.includes('Score'), JSON.stringify(model.depGraph.rules));
  assert(model.depGraph.rules.Mid__Stack_1.includes('ScoreRule'), JSON.stringify(model.depGraph.rules));
  assert(Array.isArray(model.strata) && model.strata.length === 1, `两条正依赖规则应同层: ${JSON.stringify(model.strata)}`);
  assertEq(model.strata[0].slice().sort(), ['R0', 'R1'], `strata[0] 应含两条生成规则: ${JSON.stringify(model.strata)}`);
});

test('R3-E13 A05：内容包内 $param → E_PARSE_UNEXPECTED（行名/数据值/名称/版本位置）', () => {
  const badContents = [
    'CONTENT PACK "p" VERSION 1;\nT: ($x);\n',
    'CONTENT PACK "p" VERSION 1;\n$t: (1);\n',
    'CONTENT PACK $n VERSION 1;\nT: (1);\n',
    'CONTENT PACK "p" VERSION $v;\nT: (1);\n',
  ];
  for (const content of badContents) {
    let err = null;
    try {
      loadMem({ 'main.chalk': 'MODULE main\nTABLE T { KEY(id) id Int };\n' }, 'main.chalk', { content });
    } catch (e) { err = e; }
    assertCode(err, 'E_PARSE_UNEXPECTED', JSON.stringify(content));
  }
});

test('R3-E14 A06：IMPORT 路径非字符串字面量 → E_MODULE_IMPORT（phase load，span 指向 IMPORT）', () => {
  for (const bad of ['IMPORT lib', 'IMPORT 42', 'IMPORT @Path']) {
    let err = null;
    try {
      loadMem({ 'main.chalk': `MODULE main\n${bad}\n`, 'lib.chalk': 'MODULE lib\n' });
    } catch (e) { err = e; }
    assertCode(err, 'E_MODULE_IMPORT', bad);
    assertEq(err.phase, 'load', bad);
    assert(err.line === 2 && err.col === 1, `${bad}: span ${err.line}:${err.col}`);
  }
});

// ---- cleanup & summary ----
try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }

console.log(`R3-TESTS total=${passed + failed} passed=${passed} failed=${failed}`);
if (failed > 0) {
  for (const f of failures) console.log(`  - ${f.name}: ${f.error && f.error.message}`);
  process.exit(1);
}
