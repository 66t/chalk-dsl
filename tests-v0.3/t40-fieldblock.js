'use strict';

// T-40 结构化字段块实参（S-08，0.3 edition）用例（R4-3；15-SPEC-0.3-S08-DRAFT §8 测试骨架 T-40-01…12）。
//   T-40-01 语法正例：TEMPLATE 表体块形参 + APPLY 字段块 → 列序/键/SELECT 可读（0.3）
//   T-40-02 键条目：块内 KEY(a,b) / PRIMARY KEY；与表体字面列混写的列序与键；两个功能键仍由既有 R1 规则拒绝
//   T-40-03 SAVE TABLE 生成 + CLI 执行-存档-加载-重放 + 宿主打开存档一致
//   T-40-04 多次 APPLY / 多实参组合 + 卫生序号独立；$c $ty 参数列名/类型形态保留
//   T-40-05 嵌套转发 APPLY Inner($n,$f)；外层/内层卫生独立；块只解析一次（AST 仅一处 FieldBlock）
//   T-40-06 结构化白盒：AST FieldBlock（ColumnDecl/KeyClause）；模板体 $f 为块形参；无字符串拼接/二次解析；
//           $f 用于名称/表达式/LIMIT 位 → E_TEMPLATE_ARG
//   T-40-07 参数形态错误：ident/lit 传字段位、块传名称位、表体两处块条目、空块；消息含参数名，span/related 符合 TPL-10
//   T-40-08 限制边界：块 64/65（未使用块也查）、体 200/201、生成声明 2000/2001、深度 16/17、环保持原码
//   T-40-09 语义错误透出：重复列 / 未知类型 / 无键 / 未声明键列 / 键列重复；span 指向块内条目
//   T-40-10 版本门控：0.3 通过、0.1/0.2 被拒（E_PARSE_EXPECTED）；入口 --lang/CHALK_LANG/宿主；0.3 ⊇ 0.2 既有样本
//   T-40-11 统一识别 I1–I5：规则 / 否定+分层 / 视图 / 约束 E_INVARIANT 回滚 / 操作命令改表 / 宿主信封 / prove / 计数
//   T-40-12 确定性与等价：两次装载 canonical 一致；生成表/规则与手写同字段表逐项一致（去 span/expandedFrom）

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const { loadModel } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const { parseSystem } = require(src('core', 'parser.js'));
const { canonicalStringify } = require(src('core', 'canonical.js'));
const lang = require(src('core', 'lang.js'));
const tpl = require(src('sema', 'template.js'));
const { createHost } = require(src('host', 'api.js'));

const SYS = 'tests-v0.3/fixtures/t40/base-block.chalk';
const CONT = 'tests-v0.3/fixtures/t40/base-block.chalkc';
const SYN = 'tests-v0.3/fixtures/t40/syntax.chalk';
const SYNC = 'tests-v0.3/fixtures/t40/syntax.chalkc';

function loadMem(source) {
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
    contentSource: 'CONTENT PACK "empty" VERSION 1;\n',
    contentFile: 'content.chalkc',
    resolver,
  });
}

function expectErr(source, code) {
  let got = null;
  try { loadMem(source); } catch (e) { got = e; }
  assert.ok(got, `期望 ${code}，实际未报错`);
  assert.strictEqual(got.code, code, `期望 ${code}，实际 ${got.code}（${got.message}）`);
  return got;
}

function hasExpansion(e, tplName) {
  return (e.related || []).some(r => r.kind === 'expansion' && (!tplName || (r.template || r.tpl) === tplName));
}

function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 160)}`);
  return r.json;
}

function run() {
  const results = [];
  const tmp = makeTmpDir('t40');
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };
  const TPL = 'TEMPLATE T($t, $f) BEGIN TABLE $t { $f } END\n';
  const prevLang = lang.id();

  try {
    lang.set('0.3');

    // ---------- T-40-01 语法正例 ----------
    t('T-40-01/syntax', '字段块生成表：列序 id,hp,atk、键 id；validate valid + 摘要计数 + SELECT 可读（0.3）', () => {
      const m = loadMem('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, hp Int, atk Int });\n');
      const tbl = m.tables.X;
      assert.ok(tbl, '表 X 未生成');
      assert.deepStrictEqual(tbl.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'hp:Int', 'atk:Int']);
      assert.deepStrictEqual(tbl.keyColumns, ['id']);
      assert.notStrictEqual(tbl.storage, 'save');
      const v = cliJson(runCli(['validate', '--system', SYN, '--content', SYNC, '--json'], { lang: '0.3' }), 'validate syntax');
      assert.strictEqual(v.ok, true, `${v.code} ${v.message}`);
      assert.strictEqual(v.data.summary.languageVersion, '0.3');
      assert.deepStrictEqual(v.data.summary.tables, { static: 1, save: 0 });
      const q = cliJson(runCli(['query', '--system', SYN, '--content', SYNC,
        '--query', 'SELECT id, hp, atk FROM X ORDER BY id', '--json'], { lang: '0.3' }), 'query X');
      assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
      assert.deepStrictEqual(q.data.rows, [[1, 10, 5]]);
    });

    // ---------- T-40-02 键条目与混写 ----------
    t('T-40-02/key-entries', '块内 KEY(a,b) 与 PRIMARY KEY；与表体字面列混写的列序/键；两个功能键仍由既有 R1 规则拒绝', () => {
      let m = loadMem('MODULE main\n' + TPL + 'APPLY T(X, { KEY(a,b) a Int, b Int, c String });\n');
      assert.deepStrictEqual(m.tables.X.columns.map(c => c.name), ['a', 'b', 'c']);
      assert.deepStrictEqual(m.tables.X.keyColumns, ['a', 'b']);
      m = loadMem('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, v Int });\n');
      assert.deepStrictEqual(m.tables.X.keyColumns, ['id']);
      // 表体字面列 + 块列 + 表体 KEY 子句：列序按书写顺序，键来自表体 KEY
      m = loadMem('MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { id Int, $f, KEY(id) } END\nAPPLY T(X, { hp Int, atk Int });\n');
      assert.deepStrictEqual(m.tables.X.columns.map(c => c.name), ['id', 'hp', 'atk']);
      assert.deepStrictEqual(m.tables.X.keyColumns, ['id']);
      // 表体字面列 + 块内 KEY 子句
      m = loadMem('MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { id Int, $f } END\nAPPLY T(X, { KEY(a,b) a Int, b Int });\n');
      assert.deepStrictEqual(m.tables.X.columns.map(c => c.name), ['id', 'a', 'b']);
      assert.deepStrictEqual(m.tables.X.keyColumns, ['a', 'b']);
      // 既有 R1 规则不变：PRIMARY KEY 与显式 KEY 并存 → E_SEM_DUPLICATE（非 S-08 范围）
      const e = expectErr('MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { id Int PRIMARY KEY, $f, KEY(id) } END\nAPPLY T(X, { hp Int, atk Int });\n', 'E_SEM_DUPLICATE');
      assert.ok(/只允许一个功能键/.test(e.message), `message=${e.message}`);
      // A3-P1-01 / A1-P2-8：块内多键诊断带模板前缀与 related，不再残留内部里程碑名；消息用当前语义文案
      assert.ok(/^模板 T 展开产物:/.test(e.message), `多键诊断应带模板前缀: ${e.message}`);
      assert.ok(!/在 R1/.test(e.message), `多键诊断不应残留「在 R1」: ${e.message}`);
      assert.ok(/PRIMARY KEY 与 KEY\(\.\.\.\) 不能并存/.test(e.message), `消息应说明两种键写法: ${e.message}`);
      const eRels = (e.related || []).map(r => r.kind);
      assert.ok(eRels.includes('expansion'), `多键诊断 related 缺 expansion: ${eRels}`);
      assert.ok(eRels.includes('template-decl'), `多键诊断 related 缺 template-decl: ${eRels}`);
    });

    // ---------- T-40-03 SAVE TABLE 与存档流程 ----------
    t('T-40-03/save-table', 'SAVE TABLE $t { $f } 生成存档表；CLI 执行-存档-加载-重放与宿主打开存档一致', () => {
      const m = loadMem('MODULE main\nTEMPLATE T($t, $f) BEGIN SAVE TABLE $t { $f } END\nAPPLY T(Bag, { id Int PRIMARY KEY, count Int });\n');
      assert.strictEqual(m.tables.Bag.storage, 'save');
      assert.deepStrictEqual(m.tables.Bag.columns.map(c => `${c.name}:${c.type}`), ['id:Int', 'count:Int']);
      const s1 = `${tmp.rel}/take-save.json`;
      const run1 = cliJson(runCli(['run', '--system', SYS, '--content', CONT, '--command', 'take',
        '--args', '{"b":1}', '--execute', '--save-out', s1, '--json'], { lang: '0.3' }), 'run take');
      assert.strictEqual(run1.ok, true, `${run1.code} ${run1.message}`);
      assert.strictEqual(run1.data.result.status, 'committed');
      assert.strictEqual(run1.data.result.diff[0].table, 'Bag');
      const ch = run1.data.result.diff[0].changed[0].changes[0];
      assert.strictEqual(ch.column, 'count');
      assert.strictEqual(ch.before, 2);
      assert.strictEqual(ch.after, 1);
      const doc = JSON.parse(fs.readFileSync(path.join(ROOT, s1), 'utf8'));
      assert.strictEqual(doc.languageVersion, '0.3');
      assert.strictEqual(doc.format, 'chalk-save');
      assert.strictEqual(doc.revision, 1);
      const ld = cliJson(runCli(['load', '--system', SYS, '--content', CONT, '--save', s1, '--json'], { lang: '0.3' }), 'load');
      assert.strictEqual(ld.ok, true, `${ld.code} ${ld.message}`);
      assert.strictEqual(ld.data.revision, 1);
      assert.strictEqual(ld.data.summary.tables.Bag, 1);
      const rp = cliJson(runCli(['replay', '--system', SYS, '--content', CONT, '--save', s1, '--json'], { lang: '0.3' }), 'replay');
      assert.strictEqual(rp.ok, true, `${rp.code} ${rp.message}`);
      // 宿主打开存档：saveSummary 回显 + 生成表可读
      const host = createHost({ rootDir: ROOT, lang: '0.3' });
      try {
        const op = host.invoke('workspace.open', { systemPaths: [SYS], contentPaths: [CONT], savePath: s1 });
        assert.strictEqual(op.ok, true, `${op.code} ${op.message}`);
        assert.strictEqual(op.data.saveSummary.revision, 1);
        const q = host.invoke('query.run', { workspaceId: op.data.workspaceId, query: 'SELECT id, count FROM Bag' });
        assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
        assert.deepStrictEqual(q.data.rows, [[1, 1]]);
        host.invoke('workspace.close', { workspaceId: op.data.workspaceId });
      } finally { lang.set('0.3'); }
      // F-5a（A2）：0.3 引擎读 0.1 / 0.2 旧档 → E_SAVE_FORMAT（J1），不静默升级
      const s01 = `${tmp.rel}/take-save-v01.json`;
      const wr01 = cliJson(runCli(['save', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--out', s01, '--json'], { lang: '0.1' }), 'save 0.1');
      assert.strictEqual(wr01.ok, true, `${wr01.code} ${wr01.message}`);
      assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, s01), 'utf8')).languageVersion, '0.9-r1');
      const ld01 = cliJson(runCli(['load', '--lang', '0.3', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--save', s01, '--json']), '0.3 load 0.1 save');
      assert.strictEqual(ld01.ok, false, '0.3 读 0.1 档应失败');
      assert.strictEqual(ld01.code, 'E_SAVE_FORMAT', `0.3 读 0.1 档应 E_SAVE_FORMAT: ${ld01.code} ${ld01.message}`);
      const s02 = `${tmp.rel}/take-save-v02.json`;
      const wr02 = cliJson(runCli(['save', '--lang', '0.2', '--system', 'examples-v0.2/battle/system.chalk', '--content', 'examples-v0.2/battle/content.chalkc', '--out', s02, '--json']), 'save 0.2');
      assert.strictEqual(wr02.ok, true, `${wr02.code} ${wr02.message}`);
      assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, s02), 'utf8')).languageVersion, '0.2');
      const ld02 = cliJson(runCli(['load', '--lang', '0.3', '--system', 'examples-v0.2/battle/system.chalk', '--content', 'examples-v0.2/battle/content.chalkc', '--save', s02, '--json']), '0.3 load 0.2 save');
      assert.strictEqual(ld02.ok, false, '0.3 读 0.2 档应失败');
      assert.strictEqual(ld02.code, 'E_SAVE_FORMAT', `0.3 读 0.2 档应 E_SAVE_FORMAT: ${ld02.code} ${ld02.message}`);
    });

    // ---------- T-40-04 多次 APPLY / 多实参 ----------
    t('T-40-04/multi-apply', '同模板两次 APPLY 不同块（卫生序号独立）；ident + block + 字面量混用；$c $ty 形态保留', () => {
      const m = loadMem('MODULE main\n' +
        'TEMPLATE Stats($t, $f) BEGIN TYPE Mark; TABLE $t { $f } END\n' +
        'APPLY Stats(A, { id Int PRIMARY KEY, hp Int });\n' +
        'APPLY Stats(B, { id Int PRIMARY KEY, mp Int, atk Int });\n');
      assert.deepStrictEqual(m.tables.A.columns.map(c => c.name), ['id', 'hp']);
      assert.deepStrictEqual(m.tables.B.columns.map(c => c.name), ['id', 'mp', 'atk']);
      const marks = Object.keys(m.types).filter(n => n.startsWith('Mark'));
      assert.strictEqual(marks.length, 2, `marks=${marks}`);
      assert.notStrictEqual(marks[0], marks[1]);
      const m2 = loadMem('MODULE main\nTEMPLATE T($t, $f, $n) BEGIN TABLE $t { $f } END\nAPPLY T(Only, { id Int PRIMARY KEY }, 5);\n');
      assert.deepStrictEqual(m2.tables.Only.columns.map(c => c.name), ['id']);
      assert.deepStrictEqual(m2.tables.Only.keyColumns, ['id']);
      // 标识符实参做列名/类型位仍可用（$c $ty 形态在 0.3 保留）
      const m3 = loadMem('MODULE main\nTEMPLATE T($t, $c, $ty) BEGIN TABLE $t { $c $ty PRIMARY KEY } END\nAPPLY T(X, id, Int);\n');
      assert.deepStrictEqual(m3.tables.X.columns.map(c => `${c.name}:${c.type}`), ['id:Int']);
    });

    // ---------- T-40-05 嵌套转发 ----------
    t('T-40-05/nested', '嵌套 APPLY Inner($t,$f) 转发；外层/内层卫生改名独立；AST 仅一处 FieldBlock（解析一次）', () => {
      const source = 'MODULE main\n' +
        'TEMPLATE Inner($t, $f) BEGIN TYPE Mark; TABLE $t { $f } END\n' +
        'TEMPLATE Outer($t, $f) BEGIN TYPE Mark; APPLY Inner($t, $f) END\n' +
        'APPLY Outer(X, { id Int PRIMARY KEY, v Int });\n';
      const m = loadMem(source);
      assert.deepStrictEqual(m.tables.X.columns.map(c => c.name), ['id', 'v']);
      assert.deepStrictEqual(m.tables.X.keyColumns, ['id']);
      const marks = Object.keys(m.types).filter(n => n.startsWith('Mark'));
      assert.strictEqual(marks.length, 2, `marks=${marks}`);
      assert.notStrictEqual(marks[0], marks[1]);
      const sys = parseSystem(source, 'main.chalk');
      const countFB = (v) => {
        if (Array.isArray(v)) return v.reduce((n, x) => n + countFB(x), 0);
        if (v && typeof v === 'object') {
          let n = v.kind === 'FieldBlock' ? 1 : 0;
          for (const k of Object.keys(v)) if (k !== 'span') n += countFB(v[k]);
          return n;
        }
        return 0;
      };
      assert.strictEqual(countFB(sys), 1, 'FieldBlock 应仅出现 1 次（外层 APPLY 实参）');
      const allApplies = [];
      const walk = (v) => {
        if (Array.isArray(v)) { v.forEach(walk); return; }
        if (v && typeof v === 'object') {
          if (v.kind === 'ApplyDecl') allApplies.push(v);
          for (const k of Object.keys(v)) if (k !== 'span') walk(v[k]);
        }
      };
      walk(sys.applies);
      walk(sys.templates);
      const inner = allApplies.find(a => a.template === 'Inner');
      assert.ok(inner, '内层 APPLY 未在 AST 中');
      assert.ok(inner.args.every(a => a.kind === 'ParamRef'), `inner args=${inner.args.map(a => a.kind)}`);
    });

    // ---------- T-40-06 结构化白盒 ----------
    t('T-40-06/structured-whitebox', 'AST FieldBlock（ColumnDecl/KeyClause）；模板体 $f 为块形参；无字符串拼接/二次解析；块传名称·表达式·LIMIT 位 → E_TEMPLATE_ARG', () => {
      const sys = parseSystem('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, hp Int, KEY(hp) });\n', 'main.chalk');
      const fb = sys.applies[0].args.find(a => a.kind === 'FieldBlock');
      assert.ok(fb, '无 FieldBlock 节点');
      assert.deepStrictEqual(fb.items.map(i => i.kind), ['ColumnDecl', 'ColumnDecl', 'KeyClause']);
      assert.strictEqual(fb.items[0].name, 'id');
      assert.strictEqual(fb.items[0].type, 'Int');
      assert.strictEqual(fb.items[0].primary, true);
      assert.strictEqual(fb.items[1].name, 'hp');
      assert.strictEqual(fb.items[1].primary, false);
      assert.deepStrictEqual(fb.items[2].columns, ['hp']);
      const tplSys = parseSystem('MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { $f } END\n', 'main.chalk');
      const cols = tplSys.templates[0].body[0].columns;
      assert.strictEqual(cols.length, 1);
      assert.strictEqual(cols[0].kind, 'ParamRef');
      assert.strictEqual(cols[0].mode, 'block');
      // 白盒：展开器不依赖 parser（无拼接再解析、无运行期求值）；parseFieldBlock 只消费 token 流
      const tplSrc = fs.readFileSync(path.join(ROOT, 'src', 'sema', 'template.js'), 'utf8');
      assert.ok(!/require\([^)]*parser/.test(tplSrc), 'template.js 不应 require parser');
      assert.ok(!/\b(parseSystem|parseExpr|tokenize)\s*\(/.test(tplSrc), 'template.js 不应调用解析入口');
      assert.ok(!/\beval\s*\(|new Function\s*\(/.test(tplSrc), 'template.js 不应运行期求值');
      const parseSrc = fs.readFileSync(path.join(ROOT, 'src', 'core', 'parser.js'), 'utf8');
      const mFb = parseSrc.match(/parseFieldBlock\(\) \{([\s\S]*?)\n  \}/);
      assert.ok(mFb, 'parser.js 应有 parseFieldBlock');
      assert.ok(!/\b(parseSystem|parseExpr|tokenize|new Parser)\s*\(/.test(mFb[1]), 'parseFieldBlock 不应二次解析');
      const astSrc = fs.readFileSync(path.join(ROOT, 'src', 'core', 'ast.js'), 'utf8');
      assert.ok(/FieldBlock\s*:/.test(astSrc), 'ast.js 应定义 FieldBlock');
      // 块实参传名称 / 表达式 / LIMIT 位 → E_TEMPLATE_ARG（参数名 + 位置）
      const e1 = expectErr('MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int } END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
      assert.ok(/\$t/.test(e1.message) && /字段块/.test(e1.message) && /名称位置/.test(e1.message), `message=${e1.message}`);
      assert.ok(hasExpansion(e1, 'T'), 'related 缺 expansion(T)');
      const e2 = expectErr('MODULE main\nTEMPLATE T($v) BEGIN RULE R(x) { x = $v } END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
      assert.ok(/\$v/.test(e2.message) && /字段块/.test(e2.message) && /表达式位置/.test(e2.message), `message=${e2.message}`);
      const e3 = expectErr('MODULE main\nTABLE Base { KEY(id) id Int };\nTEMPLATE T($n) BEGIN VIEW V AS SELECT t.id AS id FROM Base AS t LIMIT $n; END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
      assert.ok(/\$n/.test(e3.message) && /LIMIT/.test(e3.message), `message=${e3.message}`);
    });

    // ---------- T-40-07 参数形态错误 ----------
    t('T-40-07/param-shape', 'ident/lit 传字段位、块传名称位、表体两处块条目、空块；消息含参数名，span/related 符合 TPL-10', () => {
      const e1 = expectErr('MODULE main\n' + TPL + 'APPLY T(X, id);\n', 'E_TEMPLATE_ARG');
      assert.ok(/\$f/.test(e1.message) && /字段块实参/.test(e1.message) && /标识符/.test(e1.message), `message=${e1.message}`);
      assert.ok(hasExpansion(e1, 'T'), 'related 缺 expansion(T)');
      assert.strictEqual(e1.line, 3);
      assert.ok(e1.col >= 1);
      const e2 = expectErr('MODULE main\n' + TPL + 'APPLY T(X, 5);\n', 'E_TEMPLATE_ARG');
      assert.ok(/\$f/.test(e2.message) && /字面量/.test(e2.message), `message=${e2.message}`);
      assert.strictEqual(e2.line, 3);
      const e3 = expectErr('MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int } END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
      assert.ok(/\$t/.test(e3.message) && /字段块/.test(e3.message), `message=${e3.message}`);
      assert.ok(hasExpansion(e3, 'T'), 'related 缺 expansion(T)');
      const e4 = expectErr('MODULE main\nTEMPLATE T($t,$a,$b) BEGIN TABLE $t { $a, $b } END\nAPPLY T(X, { id Int PRIMARY KEY }, { hp Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
      assert.ok(/模板 T/.test(e4.message) && /一处字段块形参/.test(e4.message), `message=${e4.message}`);
      assert.ok(hasExpansion(e4, 'T'), 'related 缺 expansion(T)');
      const e5 = expectErr('MODULE main\nTEMPLATE T($t,$f) BEGIN TABLE $t { $f, $f } END\nAPPLY T(X, { id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
      assert.ok(/模板 T/.test(e5.message) && /\$f/.test(e5.message), `message=${e5.message}`);
      const e6 = expectErr('MODULE main\n' + TPL + 'APPLY T(X, {});\n', 'E_PARSE_EXPECTED');
      assert.ok(/字段块至少需要一个字段或 KEY/.test(e6.message), `message=${e6.message}`);
      assert.strictEqual(e6.line, 3);
      // F-5d（A2）：块内不接受 $param / 字面量作列名 → E_PARSE_EXPECTED；模板体外顶层表写 $param → E_PARSE_UNEXPECTED
      const e7 = expectErr('MODULE main\n' + TPL + 'APPLY T(X, { $f Int });\n', 'E_PARSE_EXPECTED');
      assert.ok(/期望字段名/.test(e7.message) && /param/.test(e7.message), `块内 $param 应报字段名解析错误: ${e7.message}`);
      const e8 = expectErr('MODULE main\n' + TPL + 'APPLY T(X, { 5 Int });\n', 'E_PARSE_EXPECTED');
      assert.ok(/期望字段名/.test(e8.message), `块内字面量作列名应为解析错误: ${e8.message}`);
      const e9 = expectErr('MODULE main\nTABLE T { KEY(id) id Int, $f }\n', 'E_PARSE_UNEXPECTED');
      assert.ok(/\$f/.test(e9.message), `模板体外顶层表 $param 应为 E_PARSE_UNEXPECTED: ${e9.message}`);
    });

    // ---------- T-40-08 限制边界 ----------
    t('T-40-08/limits', '块 64 通过/65 → E_TEMPLATE_LIMIT（未使用块也查）；体 200/201、生成 2000/2001、深度 16/17、环保持原码', () => {
      assert.strictEqual(tpl.MAX_FIELD_BLOCK_ITEMS, 64);
      assert.strictEqual(tpl.MAX_TEMPLATE_DEPTH, 16);
      assert.strictEqual(tpl.MAX_TEMPLATE_BODY, 200);
      assert.strictEqual(tpl.MAX_GENERATED_DECLS, 2000);
      const items = (n) => { const c = ['id Int PRIMARY KEY']; for (let i = 1; i < n; i++) c.push(`f${i} Int`); return c.join(', '); };
      const m64 = loadMem('MODULE main\n' + TPL + `APPLY T(X, { ${items(64)} });\n`);
      assert.strictEqual(m64.tables.X.columns.length, 64);
      const e65 = expectErr('MODULE main\n' + TPL + `APPLY T(X, { ${items(65)} });\n`, 'E_TEMPLATE_LIMIT');
      assert.ok(/65/.test(e65.message) && /64/.test(e65.message), `message=${e65.message}`);
      // 未使用的块实参也检查上限
      const unused = 'MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { KEY(id) id Int } END\n';
      const mu = loadMem(unused + `APPLY T(X, { ${items(64)} });\n`);
      assert.ok(mu.tables.X, '未使用块 64 应通过');
      expectErr(unused + `APPLY T(X, { ${items(65)} });\n`, 'E_TEMPLATE_LIMIT');
      // 模板体 200 / 201
      const body = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(`TYPE P${i};`); return a.join(' '); };
      loadMem('MODULE main\nTEMPLATE Big($t) BEGIN ' + body(200) + ' END\nAPPLY Big(X);\n');
      expectErr('MODULE main\nTEMPLATE Big($t) BEGIN ' + body(201) + ' END\nAPPLY Big(X);\n', 'E_TEMPLATE_LIMIT');
      // 生成声明 2000 / 2001（每 APPLY 生成 100 个 TYPE）
      const hundred = body(100);
      const gen = (k) => { let s = 'MODULE main\nTEMPLATE Big($t) BEGIN ' + hundred + ' END\n'; for (let i = 0; i < k; i++) s += `APPLY Big(T${i});\n`; return s; };
      loadMem(gen(20));
      expectErr(gen(21), 'E_TEMPLATE_LIMIT');
      // 深度 16 / 17 与环
      const chain = (n) => { const l = []; for (let i = 1; i < n; i++) l.push(`TEMPLATE D${i}($t) BEGIN APPLY D${i + 1}($t); END`); l.push(`TEMPLATE D${n}($t) BEGIN TYPE Q; END`); l.push('APPLY D1(X);'); return 'MODULE main\n' + l.join('\n') + '\n'; };
      loadMem(chain(16));
      expectErr(chain(17), 'E_TEMPLATE_DEPTH');
      expectErr('MODULE main\nTEMPLATE A($t) BEGIN APPLY B($t); END\nTEMPLATE B($t) BEGIN APPLY A($t); END\nAPPLY A(X);\n', 'E_TEMPLATE_CYCLE');
    });

    // ---------- T-40-09 语义错误透出 ----------
    t('T-40-09/semantic-errors', '块内重复列/未知类型/无键/未声明键列/键列重复 → 既有语义错误码；span 指向块内条目、related 含 expansion+template-decl', () => {
      const dupLine = 'APPLY T(X, { id Int PRIMARY KEY, hp Int, id Int });';
      const dup = expectErr('MODULE main\n' + TPL + dupLine + '\n', 'E_SEM_DUPLICATE');
      assert.ok(/^模板 T 展开产物:/.test(dup.message), `message=${dup.message}`);
      assert.ok(/列重复: id/.test(dup.message), `message=${dup.message}`);
      assert.strictEqual(dup.line, 3);
      assert.strictEqual(dup.col, dupLine.indexOf('id', dupLine.indexOf('hp')) + 1);
      const rels = (dup.related || []).map(r => r.kind);
      assert.ok(rels.includes('expansion'), `related=${rels}`);
      assert.ok(rels.includes('template-decl'), `related=${rels}`);
      const typeLine = 'APPLY T(X, { id Nope PRIMARY KEY });';
      const ty = expectErr('MODULE main\n' + TPL + typeLine + '\n', 'E_TYPE_UNKNOWN');
      assert.ok(/未知列类型: Nope/.test(ty.message), `message=${ty.message}`);
      assert.strictEqual(ty.line, 3);
      assert.strictEqual(ty.col, typeLine.indexOf('id') + 1);
      const nk = expectErr('MODULE main\n' + TPL + 'APPLY T(X, { id Int, hp Int });\n', 'E_SEM_NO_KEY');
      assert.ok(/必须声明 PRIMARY KEY 或 KEY\(\.\.\.\)/.test(nk.message), `message=${nk.message}`);
      assert.strictEqual(nk.line, 3);
      const kc = expectErr('MODULE main\n' + TPL + 'APPLY T(X, { KEY(zz) id Int, hp Int });\n', 'E_SEM_UNDEFINED');
      assert.ok(/键列不存在: zz/.test(kc.message), `message=${kc.message}`);
      const kd = expectErr('MODULE main\n' + TPL + 'APPLY T(X, { KEY(id,id) id Int, hp Int });\n', 'E_SEM_DUPLICATE');
      assert.ok(/键列重复: id/.test(kd.message), `message=${kd.message}`);
      for (const e of [nk, kc, kd]) {
        const rs = (e.related || []).map(r => r.kind);
        assert.ok(rs.includes('expansion'), `${e.code} related=${rs}`);
        assert.ok(rs.includes('template-decl'), `${e.code} related=${rs}`);
      }
    });

    // ---------- T-40-10 版本门控 ----------
    t('T-40-10/version-gate', '同源 0.3 通过、0.1/0.2 被拒（E_PARSE_EXPECTED，消息含 --lang 0.3 与当前版本）；入口 --lang/CHALK_LANG/宿主；0.3 ⊇ 0.2 既有样本', () => {
      const r01 = cliJson(runCli(['validate', '--system', SYN, '--content', SYNC, '--json'], { lang: '0.1' }), 'validate 0.1');
      assert.strictEqual(r01.ok, false);
      assert.strictEqual(r01.code, 'E_PARSE_EXPECTED');
      assert.ok(/--lang 0\.3/.test(r01.message) && /当前 0\.1/.test(r01.message), `0.1 版本门控应提示 --lang 0.3 与当前版本: ${r01.message}`);
      const r02 = cliJson(runCli(['validate', '--system', SYN, '--content', SYNC, '--json'], { lang: '0.2' }), 'validate 0.2');
      assert.strictEqual(r02.ok, false);
      assert.strictEqual(r02.code, 'E_PARSE_EXPECTED');
      assert.ok(/--lang 0\.3/.test(r02.message) && /当前 0\.2/.test(r02.message), `0.2 版本门控应提示 --lang 0.3 与当前版本: ${r02.message}`);
      const r03env = cliJson(runCli(['validate', '--system', SYN, '--content', SYNC, '--json'], { lang: '0.3' }), 'validate CHALK_LANG=0.3');
      assert.strictEqual(r03env.ok, true, `${r03env.code} ${r03env.message}`);
      assert.strictEqual(r03env.data.summary.languageVersion, '0.3');
      const r03flag = cliJson(runCli(['validate', '--system', SYN, '--content', SYNC, '--lang', '0.3', '--json']), 'validate --lang 0.3');
      assert.strictEqual(r03flag.ok, true, `${r03flag.code} ${r03flag.message}`);
      const r01flag = cliJson(runCli(['validate', '--system', SYN, '--content', SYNC, '--lang', '0.1', '--json']), 'validate --lang 0.1');
      assert.strictEqual(r01flag.ok, false);
      assert.strictEqual(r01flag.code, 'E_PARSE_EXPECTED');
      // 完整夹具在 0.2 同样被拒
      const r02base = cliJson(runCli(['validate', '--system', SYS, '--content', CONT, '--json'], { lang: '0.2' }), 'validate base 0.2');
      assert.strictEqual(r02base.ok, false);
      assert.strictEqual(r02base.code, 'E_PARSE_EXPECTED');
      // 进程内：edition 元信息 + 0.1 模板样本在 0.3 下仍通过
      const prev = lang.id();
      try {
        lang.set('0.1');
        assert.strictEqual(lang.languageVersion(), '0.9-r1');
        assert.strictEqual(lang.is02(), false);
        assert.strictEqual(lang.is03(), false);
        // 块作 APPLY 实参在 0.1 下同样给出 0.3 提示（不是裸的「APPLY 实参只允许标识符或字面量」）
        let blockErr = null;
        try { loadMem('MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { id Int } END\nAPPLY T(X, { id Int });\n'); } catch (e) { blockErr = e; }
        assert.ok(blockErr && blockErr.code === 'E_PARSE_EXPECTED', '0.1 下 APPLY 字段块应 E_PARSE_EXPECTED');
        assert.ok(/--lang 0\.3/.test(blockErr.message) && /当前 0\.1/.test(blockErr.message), `APPLY 字段块提示应含 --lang 0.3 / 当前 0.1: ${blockErr.message}`);
        lang.set('0.2');
        assert.strictEqual(lang.languageVersion(), '0.2');
        assert.strictEqual(lang.is02(), true);
        assert.strictEqual(lang.is03(), false);
        lang.set('0.3');
        assert.strictEqual(lang.languageVersion(), '0.3');
        assert.strictEqual(lang.is02(), true);
        assert.strictEqual(lang.is03(), true);
        assert.strictEqual(lang.list().slice().sort().join(','), '0.1,0.2,0.3,0.4,0.5');
        assert.strictEqual(lang.is04(), false, '0.3 不具备 0.4 语言面（R5-2/RM-55 增量）');
        assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE']);
        const m1 = loadMem('MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int } END\nAPPLY T(X);\n');
        assert.deepStrictEqual(m1.tables.X.keyColumns, ['id']);
      } finally { lang.set(prev); }
      // 0.2 代表样本（条件糖 / 边界函数）在 0.3 下 validate 通过
      for (const [sys, cont] of [
        ['tests-v0.2/fixtures/t06/sugar.chalk', 'tests-v0.2/fixtures/t06/base.chalkc'],
        ['tests-v0.2/fixtures/t07/hp.chalk', 'tests-v0.2/fixtures/t07/hp.chalkc'],
      ]) {
        const r = cliJson(runCli(['validate', '--system', sys, '--content', cont, '--json'], { lang: '0.3' }), `0.3 validate ${sys}`);
        assert.strictEqual(r.ok, true, `${sys}: ${r.code} ${r.message}`);
      }
      // 宿主入口 createHost({lang:'0.3'})
      const host = createHost({ rootDir: ROOT, lang: '0.3' });
      try {
        const op = host.invoke('workspace.open', { systemPaths: [SYN], contentPaths: [SYNC] });
        assert.strictEqual(op.ok, true, `${op.code} ${op.message}`);
        assert.strictEqual(op.data.system.languageVersion, '0.3');
        host.invoke('workspace.close', { workspaceId: op.data.workspaceId });
      } finally { lang.set(prev); }
    });

    // ---------- T-40-11 统一识别 I1–I5 ----------
    t('T-40-11/unified-recognition', 'I1–I5：规则/否定分层/视图/约束回滚/操作命令改表/宿主信封/prove/对象与摘要计数', () => {
      const v = cliJson(runCli(['validate', '--system', SYS, '--content', CONT, '--json'], { lang: '0.3' }), 'validate base');
      assert.strictEqual(v.ok, true, `${v.code} ${v.message}`);
      const s = v.data.summary;
      assert.deepStrictEqual(s.tables, { static: 1, save: 1 });
      assert.strictEqual(s.rules, 2);
      assert.strictEqual(s.ruleRelations, 2);
      assert.strictEqual(s.views, 1);
      assert.strictEqual(s.constraints, 1);
      assert.strictEqual(s.operations, 2);
      assert.strictEqual(s.commands, 2);
      assert.strictEqual(s.strata, 2);
      const Q = (sql) => {
        const r = cliJson(runCli(['query', '--system', SYS, '--content', CONT, '--query', sql, '--json'], { lang: '0.3' }), `query ${sql}`);
        assert.strictEqual(r.ok, true, `${sql}: ${r.code} ${r.message}`);
        return r.data.rows;
      };
      // I1 规则引用生成表 + I5 否定/分层
      assert.deepStrictEqual(Q('SELECT * FROM Hero ORDER BY id'), [[1, 10, 5, 3]]);
      assert.deepStrictEqual(Q('SELECT id, power FROM Strong ORDER BY id'), [[1, 18]]);
      assert.deepStrictEqual(Q('SELECT id FROM Weak ORDER BY id'), [[1]]);
      // I2 视图
      assert.deepStrictEqual(Q('SELECT id, hp FROM HeroView ORDER BY id'), [[1, 10]]);
      // I3 操作/命令改生成表 + 约束回滚
      const rTake = cliJson(runCli(['run', '--system', SYS, '--content', CONT, '--command', 'take',
        '--args', '{"b":1}', '--execute', '--json'], { lang: '0.3' }), 'run take');
      assert.strictEqual(rTake.ok, true, `${rTake.code} ${rTake.message}`);
      assert.strictEqual(rTake.data.result.status, 'committed');
      assert.strictEqual(rTake.data.result.diff[0].changed[0].changes[0].after, 1);
      const rDrain = cliJson(runCli(['run', '--system', SYS, '--content', CONT, '--command', 'drain',
        '--args', '{"b":1}', '--execute', '--json'], { lang: '0.3' }), 'run drain');
      assert.strictEqual(rDrain.ok, false);
      assert.strictEqual(rDrain.code, 'E_INVARIANT');
      // I4 宿主信封（open / validate / objects.list / query.run / analyze.prove / command.execute）
      const host = createHost({ rootDir: ROOT, lang: '0.3' });
      try {
        const op = host.invoke('workspace.open', { systemPaths: [SYS], contentPaths: [CONT] });
        assert.strictEqual(op.ok, true, `${op.code} ${op.message}`);
        assert.strictEqual(op.apiVersion, '1.0');
        assert.strictEqual(op.data.system.languageVersion, '0.3');
        const wsId = op.data.workspaceId;
        const q = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT id, power FROM Strong ORDER BY id' });
        assert.strictEqual(q.ok, true, `${q.code} ${q.message}`);
        assert.deepStrictEqual(q.data.rows, [[1, 18]]);
        const pr = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Strong', tuple: [1, 18] });
        assert.strictEqual(pr.ok, true, `${pr.code} ${pr.message}`);
        assert.strictEqual(pr.data.proven, true);
        const prNo = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Strong', tuple: [1, 99] });
        assert.strictEqual(prNo.ok, true, `${prNo.code} ${prNo.message}`);
        assert.strictEqual(prNo.data.proven, false);
        const hv = host.invoke('workspace.validate', { workspaceId: wsId });
        assert.strictEqual(hv.ok, true, `${hv.code} ${hv.message}`);
        assert.deepStrictEqual(hv.data.summary.tables, { static: 1, save: 1 });
        assert.strictEqual(hv.data.summary.languageVersion, '0.3');
        const ob = host.invoke('objects.list', { workspaceId: wsId });
        assert.strictEqual(ob.ok, true, `${ob.code} ${ob.message}`);
        assert.strictEqual(ob.data.items.length, 10, `items=${ob.data.items.length}`);
        const names = ob.data.items.map(i => `${i.kind}:${i.name}`).sort();
        assert.deepStrictEqual(names, [
          'command:drain', 'command:take', 'constraint:BagNonNegative',
          'operation:Drain', 'operation:Take', 'rule:Strong', 'rule:Weak',
          'save-table:Bag', 'table:Hero', 'view:HeroView',
        ].sort());
        // 宿主执行：take 提交；drain 违反约束 → E_INVARIANT 并回滚
        const ex1 = host.invoke('command.execute', { workspaceId: wsId, requestId: 'r1', command: 'take', args: { b: 1 }, expectedRevision: 0 });
        assert.strictEqual(ex1.ok, true, `${ex1.code} ${ex1.message}`);
        assert.strictEqual(ex1.data.result.status, 'committed');
        const ex2 = host.invoke('command.execute', { workspaceId: wsId, requestId: 'r2', command: 'drain', args: { b: 1 }, expectedRevision: ex1.revision });
        assert.strictEqual(ex2.ok, false);
        assert.strictEqual(ex2.code, 'E_INVARIANT');
        const after = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT id, count FROM Bag' });
        assert.strictEqual(after.ok, true, `${after.code} ${after.message}`);
        assert.deepStrictEqual(after.data.rows, [[1, 1]], '回滚后 Bag 应保持 take 后的值');
        host.invoke('workspace.close', { workspaceId: wsId });
      } finally { lang.set('0.3'); }
    });

    // ---------- T-40-12 确定性与等价 ----------
    t('T-40-12/determinism-equivalence', '两次装载 canonical 一致；生成表/规则与手写同字段表逐项一致（去 span/expandedFrom）；CLI validate 两次字节一致', () => {
      const blockSrc = 'MODULE main\n' + TPL + 'APPLY T(Hero, { id Int PRIMARY KEY, hp Int, atk Int });\nRULE Strong(id, p) { Hero(id, hp, atk) p = hp + atk }\n';
      const handSrc = 'MODULE main\nTABLE Hero { id Int PRIMARY KEY, hp Int, atk Int };\nRULE Strong(id, p) { Hero(id, hp, atk) p = hp + atk }\n';
      const strip = (v) => {
        if (Array.isArray(v)) return v.map(strip);
        if (v && typeof v === 'object') {
          const o = {};
          for (const k of Object.keys(v)) {
            if (k === 'span' || k === 'expandedFrom') continue;
            o[k] = strip(v[k]);
          }
          return o;
        }
        return v;
      };
      const a = loadMem(blockSrc);
      const b = loadMem(handSrc);
      assert.strictEqual(canonicalStringify(strip(a.tables.Hero)), canonicalStringify(strip(b.tables.Hero)));
      assert.strictEqual(canonicalStringify(strip(a.rules)), canonicalStringify(strip(b.rules)));
      const a2 = loadMem(blockSrc);
      assert.strictEqual(canonicalStringify(strip(a2.tables)), canonicalStringify(strip(a.tables)));
      assert.strictEqual(canonicalStringify(strip(a2.rules)), canonicalStringify(strip(a.rules)));
      // 块内条目保留块内 span（错误定位到调用方书写处）
      const dupLine = 'APPLY T(X, { id Int PRIMARY KEY, id Int });';
      const dup = expectErr('MODULE main\n' + TPL + dupLine + '\n', 'E_SEM_DUPLICATE');
      assert.strictEqual(dup.line, 3);
      assert.strictEqual(dup.col, dupLine.indexOf('id', dupLine.indexOf('PRIMARY KEY')) + 1);
      // CLI 两次 validate 输出逐字节一致
      const args = ['validate', '--system', SYS, '--content', CONT, '--json'];
      const r1 = runCli(args, { lang: '0.3' });
      const r2 = runCli(args, { lang: '0.3' });
      assert.strictEqual(r1.status, 0, `validate 退出码 ${r1.status}`);
      assert.strictEqual(r1.stdout, r2.stdout);
    });
  } finally {
    lang.set(prevLang);
    removeTmpDir(tmp);
  }

  return results;
}

module.exports = { run };
