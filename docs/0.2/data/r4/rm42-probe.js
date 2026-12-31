'use strict';

// R4-2 实现探针（2026-12-31）：字段块实参（S-08）在 0.3 下的行为与回归点。
// 复跑：node docs/0.2/data/r4/rm42-probe.js > docs/0.2/data/r4/rm42-probe.txt
// 说明：这是 R4-2 冒烟探针（等价于 T-40 要点的最小校验）；正式用例在 R4-3 落 tests-v0.3/。

const path = require('path');
const root = path.resolve(__dirname, '../../..', '..');
const src = (...p) => path.join(root, 'src', ...p);

const { loadModel } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const { parseSystem } = require(src('core', 'parser.js'));
const { canonicalStringify } = require(src('core', 'canonical.js'));
const lang = require(src('core', 'lang.js'));
const tpl = require(src('sema', 'template.js'));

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

const out = [];
let pass = 0;
let fail = 0;
function check(name, fn) {
  try {
    fn();
    pass++;
    out.push(`ok   ${name}`);
  } catch (e) {
    fail++;
    out.push(`FAIL ${name}  => ${e && e.message ? e.message : e}`);
  }
}
function expectCode(fn, code) {
  let got = null;
  try { fn(); } catch (e) { got = e; }
  if (!got) throw new Error(`期望 ${code}，实际未报错`);
  if (got.code !== code) throw new Error(`期望 ${code}，实际 ${got.code}（${got.message}）`);
  return got;
}
function failLoad(source, code) { return expectCode(() => loadMem(source), code); }

const TPL = 'TEMPLATE T($t, $f) BEGIN TABLE $t { $f } END\n';

out.push('# R4-2 实现探针（S-08 结构化字段块实参；0.3 edition）');
out.push(`# 复跑：node docs/0.2/data/r4/rm42-probe.js > docs/0.2/data/r4/rm42-probe.txt`);
out.push(`# 常量：MAX_FIELD_BLOCK_ITEMS=${tpl.MAX_FIELD_BLOCK_ITEMS} MAX_TEMPLATE_DEPTH=${tpl.MAX_TEMPLATE_DEPTH} MAX_TEMPLATE_BODY=${tpl.MAX_TEMPLATE_BODY} MAX_GENERATED_DECLS=${tpl.MAX_GENERATED_DECLS}`);
out.push('');

// ---- 版本门控 ----
const blockSrc = 'MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, hp Int, atk Int });\n';
for (const id of ['0.1', '0.2']) {
  check(`version/${id}: 字段块被拒 E_PARSE_EXPECTED`, () => {
    lang.set(id);
    failLoad(blockSrc, 'E_PARSE_EXPECTED');
  });
}
lang.set('0.3');
check('version/0.3: edition 元信息（languageVersion=0.3, is02=true, is03=true）', () => {
  if (lang.languageVersion() !== '0.3' || lang.id() !== '0.3' || !lang.is02() || !lang.is03()) {
    throw new Error(`languageVersion=${lang.languageVersion()} id=${lang.id()} is02=${lang.is02()} is03=${lang.is03()}`);
  }
  if (!lang.list().includes('0.3') || lang.list().length !== 3) throw new Error(`list=${lang.list()}`);
});
check('version/0.3: 0.2 语言面在 0.3 生效（IF/ELSE 条件糖 + CLAMP）', () => {
  const m = loadMem('MODULE main\nTABLE H { id Int PRIMARY KEY, v Int };\nRULE P(x) {\n H(x, v)\n IF v > 0 {\n x = v\n } ELSE {\n x = 0\n }\n}\nRULE C(x) {\n H(x, v)\n x = CLAMP(v, 0, 10)\n}\n');
  if (m.rules.length !== 3) throw new Error(`rules=${m.rules.length}`);
});

// ---- T-40-01 语法正例 ----
check('T-40-01: 字段块生成表（列序 id,hp,atk；键 id）', () => {
  const m = loadMem(blockSrc);
  const t = m.tables.X;
  if (!t) throw new Error('表 X 未生成');
  const cols = t.columns.map(c => `${c.name}:${c.type}`).join(',');
  if (cols !== 'id:Int,hp:Int,atk:Int') throw new Error(`cols=${cols}`);
  if (t.keyColumns.join(',') !== 'id') throw new Error(`key=${t.keyColumns.join(',')}`);
});

// ---- T-40-02 键条目与混写 ----
check('T-40-02: 块内 KEY(a,b) 与 PRIMARY KEY', () => {
  const m = loadMem('MODULE main\n' + TPL + 'APPLY T(X, { KEY(a,b) a Int, b Int, c String });\n');
  const t = m.tables.X;
  if (t.columns.map(c => c.name).join(',') !== 'a,b,c') throw new Error('cols');
  if (t.keyColumns.join(',') !== 'a,b') throw new Error(`key=${t.keyColumns.join(',')}`);
  const m2 = loadMem('MODULE main\n' + TPL + 'APPLY T(Y, { id Int PRIMARY KEY, v Int });\n');
  if (m2.tables.Y.keyColumns.join(',') !== 'id') throw new Error('primary key');
});
check('T-40-02: 混合 TABLE $t { id Int PRIMARY KEY, $f } 列序与键', () => {
  const m = loadMem('MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { id Int PRIMARY KEY, $f } END\nAPPLY T(X, { hp Int, atk Int });\n');
  const t = m.tables.X;
  if (t.columns.map(c => c.name).join(',') !== 'id,hp,atk') throw new Error('cols');
  if (t.keyColumns.join(',') !== 'id') throw new Error('key');
});

// ---- T-40-03 SAVE TABLE ----
check('T-40-03: SAVE TABLE $t { $f } 生成存档表', () => {
  const m = loadMem('MODULE main\nTEMPLATE T($t, $f) BEGIN SAVE TABLE $t { $f } END\nAPPLY T(S, { id Int PRIMARY KEY, hp Int });\n');
  const t = m.tables.S;
  if (!t || t.storage !== 'save') throw new Error('不是存档表');
  if (t.columns.map(c => c.name).join(',') !== 'id,hp') throw new Error('cols');
});

// ---- T-40-04 多次 APPLY / 多实参 ----
check('T-40-04: 同模板多次 APPLY 不同块（字段不同、卫生序号独立）', () => {
  const m = loadMem('MODULE main\n' +
    'TEMPLATE Stats($t, $f) BEGIN TYPE Mark; TABLE $t { $f } END\n' +
    'APPLY Stats(A, { id Int PRIMARY KEY, hp Int });\n' +
    'APPLY Stats(B, { id Int PRIMARY KEY, mp Int, atk Int });\n');
  if (m.tables.A.columns.map(c => c.name).join(',') !== 'id,hp') throw new Error('A cols');
  if (m.tables.B.columns.map(c => c.name).join(',') !== 'id,mp,atk') throw new Error('B cols');
  const marks = Object.keys(m.types).filter(n => n.startsWith('Mark'));
  if (marks.length !== 2 || marks[0] === marks[1]) throw new Error(`marks=${marks}`);
});
check('T-40-04: ident + block + 字面量实参混用', () => {
  // 字面量实参：模板参数未被表体使用也合法
  const m = loadMem('MODULE main\nTEMPLATE T($t, $f, $n) BEGIN TABLE $t { $f } END\nAPPLY T(X, { id Int PRIMARY KEY }, 5);\n');
  if (!m.tables.X) throw new Error('字面量实参失败');
  // 标识符实参 + 块实参：表名来自标识符、列来自块
  const m2 = loadMem('MODULE main\nTEMPLATE T($t, $f) BEGIN TABLE $t { $f } END\nAPPLY T(Only, { id Int PRIMARY KEY });\n');
  if (!m2.tables.Only) throw new Error('标识符 + 块 失败');
});

// ---- T-40-05 嵌套转发 ----
check('T-40-05: 嵌套 APPLY Inner($n, $f) 块转发', () => {
  const m = loadMem('MODULE main\n' +
    'TEMPLATE Inner($t, $f) BEGIN TABLE $t { $f } END\n' +
    'TEMPLATE Outer($t, $f) BEGIN APPLY Inner($t, $f) END\n' +
    'APPLY Outer(X, { id Int PRIMARY KEY, v Int });\n');
  if (m.tables.X.columns.map(c => c.name).join(',') !== 'id,v') throw new Error('cols');
});

// ---- T-40-06 结构化白盒 ----
check('T-40-06: AST 含 FieldBlock（items = ColumnDecl / KeyClause）；无字符串拼接路径', () => {
  const sys = parseSystem('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, hp Int, KEY(hp) });\n', 'main.chalk');
  const ap = sys.applies[0];
  const fb = ap.args.find(a => a.kind === 'FieldBlock');
  if (!fb) throw new Error('无 FieldBlock 节点');
  const kinds = fb.items.map(i => i.kind || i).join(',');
  if (kinds !== 'ColumnDecl,ColumnDecl,KeyClause') throw new Error(`items=${kinds}`);
  const tplSys = parseSystem('MODULE main\n' + TPL, 'main.chalk');
  const colKinds = tplSys.templates[0].body[0].columns.map(c => c.kind === 'ParamRef' ? `ParamRef:${c.mode}` : 'ColumnDecl').join(',');
  if (colKinds !== 'ParamRef:block') throw new Error(`template columns=${colKinds}`);
});

// ---- T-40-07 参数形态错误 ----
check('T-40-07: 块传名称位 → E_TEMPLATE_ARG（含"字段块"与 related）', () => {
  const e = failLoad('MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int } END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
  if (!/字段块/.test(e.message) || !e.message.includes('$t')) throw new Error(`message=${e.message}`);
  if (!(e.related || []).some(r => r.kind === 'expansion')) throw new Error('related 缺 expansion');
});
check('T-40-07: 块传表达式位 / LIMIT 位 → E_TEMPLATE_ARG', () => {
  failLoad('MODULE main\nTEMPLATE T($v) BEGIN RULE R(x) { x = $v } END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
  failLoad('MODULE main\nTABLE Base { KEY(id) id Int };\nTEMPLATE T($n) BEGIN VIEW V AS SELECT t.id AS id FROM Base AS t LIMIT $n; END\nAPPLY T({ id Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
});
check('T-40-07: ident / 字面量传字段位 → E_TEMPLATE_ARG', () => {
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, id);\n', 'E_TEMPLATE_ARG');
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, 5);\n', 'E_TEMPLATE_ARG');
});
check('T-40-07: 表体两处块条目 → E_TEMPLATE_ARG', () => {
  failLoad('MODULE main\nTEMPLATE T($t,$a,$b) BEGIN TABLE $t { $a, $b } END\nAPPLY T(X, { id Int PRIMARY KEY }, { hp Int PRIMARY KEY });\n', 'E_TEMPLATE_ARG');
});
check('T-40-07: 空块 → E_PARSE_EXPECTED', () => {
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, {});\n', 'E_PARSE_EXPECTED');
});

// ---- T-40-08 限制边界 ----
function items(n) {
  const cols = ['id Int PRIMARY KEY'];
  for (let i = 1; i < n; i++) cols.push(`f${i} Int`);
  return cols.join(', ');
}
check('T-40-08: 块条目 64 通过 / 65 → E_TEMPLATE_LIMIT', () => {
  const m = loadMem('MODULE main\n' + TPL + `APPLY T(X, { ${items(64)} });\n`);
  if (m.tables.X.columns.length !== 64) throw new Error(`cols=${m.tables.X.columns.length}`);
  failLoad('MODULE main\n' + TPL + `APPLY T(X, { ${items(65)} });\n`, 'E_TEMPLATE_LIMIT');
});
check('T-40-08: 未使用的块实参也检查 64 上限', () => {
  const unused = 'MODULE main\nTEMPLATE T($t,$f) BEGIN TABLE $t { KEY(id) id Int } END\n';
  const m = loadMem(unused + `APPLY T(X, { ${items(64)} });\n`);
  if (!m.tables.X) throw new Error('64 应通过');
  failLoad(unused + `APPLY T(X, { ${items(65)} });\n`, 'E_TEMPLATE_LIMIT');
});
check('T-40-08: 既有 16/200/2000 限制保持（体 201 → E_TEMPLATE_LIMIT；深度 17 → E_TEMPLATE_DEPTH）', () => {
  const body = ['TYPE P;'];
  for (let i = 0; i < 201; i++) body.push(`TYPE T${i};`);
  failLoad('MODULE main\nTEMPLATE Big($t) BEGIN ' + body.join(' ') + ' END\nAPPLY Big(X);\n', 'E_TEMPLATE_LIMIT');
  const lines = [];
  for (let i = 1; i <= 16; i++) lines.push(`TEMPLATE D${i}($t) BEGIN APPLY D${i + 1}($t); END`);
  lines.push('TEMPLATE D17($t) BEGIN TYPE Q; END');
  lines.push('APPLY D1(X);');
  failLoad('MODULE main\n' + lines.join('\n') + '\n', 'E_TEMPLATE_DEPTH');
});

// ---- T-40-09 语义错误透出 ----
check('T-40-09: 重复列 / 未知类型 / 无键 / 未声明键列 / 键列重复', () => {
  const dup = failLoad('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, id Int });\n', 'E_SEM_DUPLICATE');
  if (!/模板 T 展开产物/.test(dup.message)) throw new Error(`前缀缺失: ${dup.message}`);
  if (!(dup.related || []).some(r => r.kind === 'expansion')) throw new Error('related 缺 expansion');
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, { id Nope PRIMARY KEY });\n', 'E_TYPE_UNKNOWN');
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, { id Int, hp Int });\n', 'E_SEM_NO_KEY');
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, { KEY(zz) id Int, hp Int });\n', 'E_SEM_UNDEFINED');
  failLoad('MODULE main\n' + TPL + 'APPLY T(X, { KEY(id,id) id Int, hp Int });\n', 'E_SEM_DUPLICATE');
});

// ---- T-40-10 0.3 ⊇ 0.2（$c $ty 兼容） ----
check('T-40-10: 0.3 下 $c $ty 参数列名/类型形态仍合法', () => {
  const m = loadMem('MODULE main\nTEMPLATE T($t, $c, $ty) BEGIN TABLE $t { $c $ty PRIMARY KEY } END\nAPPLY T(X, id, Int);\n');
  if (m.tables.X.columns.map(c => `${c.name}:${c.type}`).join(',') !== 'id:Int') throw new Error('cols');
});

// ---- T-40-12 等价与确定性 ----
check('T-40-12: 字段块生成表与手写表规范化结果一致；两次装载字节一致', () => {
  const blockModel = loadMem('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, hp Int, atk Int });\n');
  const handModel = loadMem('MODULE main\nTABLE X { id Int PRIMARY KEY, hp Int, atk Int };\n');
  const b = blockModel.tables.X; const h = handModel.tables.X;
  const pick = (t) => ({ name: t.name, storage: t.storage, columns: t.columns, keyColumns: t.keyColumns });
  if (canonicalStringify(pick(b)) !== canonicalStringify(pick(h))) throw new Error('与手写表不一致');
  const again = loadMem('MODULE main\n' + TPL + 'APPLY T(X, { id Int PRIMARY KEY, hp Int, atk Int });\n');
  if (canonicalStringify(pick(again.tables.X)) !== canonicalStringify(pick(b))) throw new Error('两次装载不一致');
});

out.push('');
out.push(`R4-2 PROBE pass=${pass} fail=${fail}`);
lang.reset();
process.stdout.write(out.join('\n') + '\n');
process.exitCode = fail ? 1 : 0;
