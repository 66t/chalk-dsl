'use strict';

// T-52 语言可见性谓词（R5-2/RM-55，H2，0.4 edition，DEC-19/DEC-20）——T-52-01…12
// 覆盖：0.4 edition 元信息与门控、VISIBLE WHEN 语法、谓词语义错误、读路径 actor 过滤（table/query/prove）、
//       受约束出口门槛与 describe 元数据、写/约束/存档/重放系统模式、H1+H2 叠加、CLI/MCP/Workbench 适配、
//       不变量与规范/文档/证据同步。

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const {
  ROOT, toRel, makeTmpDir, removeTmpDir, copyVisibilityFixtures, runCli, runMcp, toolEnvelope, httpJson,
} = require('./lib/harness');
const { createHost, API_VERSION, METHODS } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const lang = require(path.join(ROOT, 'src', 'core', 'lang.js'));
const { createWorkbenchServer } = require(path.join(ROOT, 'workbench', 'server.js'));
const { checksumOf } = require(path.join(ROOT, 'src', 'core', 'canonical.js'));

const FIX = 'tests-r5/fixtures/visibility';
const SYS04 = `${FIX}/hidden04.chalk`;
const CONTENT = `${FIX}/content.chalkc`;
const ENV_KEYS = ['ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
  'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion'].sort();
const Q_HAND = 'SELECT h.owner AS owner, h.card AS card FROM Hand AS h ORDER BY h.card ASC';

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function host04(opts) {
  return createHost(Object.assign({ rootDir: ROOT, lang: '0.4' }, opts || {}));
}

function open04(host, sys, content) {
  const env = host.invoke('workspace.open', { systemPaths: [sys || SYS04], contentPaths: [content || CONTENT] });
  assert.ok(env.ok, `workspace.open 失败: ${env.code} ${env.message}`);
  return env.data.workspaceId;
}

function rowsOf(env, label) {
  assert.ok(env.ok, `${label || 'call'} 应成功: ${env.code || ''} ${env.message || ''}`);
  return env.data.rows;
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-52-01 0.4 edition 元信息 ----------
t('T-52-01/edition-meta', '0.4 edition：lang 列表含 0.4；0.4 元信息与 is02/is03/is04；0.1–0.3 保持原元信息；未知版本拒绝；打开 0.4 样本 languageVersion=0.4', () => {
  lang.reset();
  assert.deepStrictEqual(lang.list().slice().sort(), ['0.1', '0.2', '0.3', '0.4', '0.5'], 'lang.list 应含 0.4 与 0.5');
  assert.strictEqual(lang.DEFAULT_EDITION, '0.4', '默认语言版本为 0.4（2027-01-01 决策 D1）');

  lang.set('0.4');
  assert.strictEqual(lang.id(), '0.4');
  assert.strictEqual(lang.languageVersion(), '0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字 = 0.2/0.3 的 IF/ELSE + VIEWER');
  assert.strictEqual(lang.is02(), true, '0.4 ⊇ 0.2');
  assert.strictEqual(lang.is03(), true, '0.4 ⊇ 0.3');
  assert.strictEqual(lang.is04(), true);

  lang.set('0.3');
  assert.strictEqual(lang.is02(), true);
  assert.strictEqual(lang.is03(), true);
  assert.strictEqual(lang.is04(), false, '0.3 无 0.4 语言面');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE']);
  lang.set('0.2');
  assert.strictEqual(lang.is02(), true);
  assert.strictEqual(lang.is03(), false);
  assert.strictEqual(lang.is04(), false);
  lang.set('0.1');
  assert.strictEqual(lang.languageVersion(), '0.9-r1');
  assert.strictEqual(lang.is02(), false);
  assert.strictEqual(lang.is03(), false);
  assert.strictEqual(lang.is04(), false);
  assert.deepStrictEqual(lang.reserved(), []);
  assert.throws(() => lang.set('0.9'), (e) => e && e.code === 'E_ARG_TYPE', '未知版本应 E_ARG_TYPE');

  const host = host04();
  const env = host.invoke('workspace.open', { systemPaths: [SYS04], contentPaths: [CONTENT] });
  assert.ok(env.ok, `0.4 打开 hidden04.chalk 应成功: ${env.code} ${env.message}`);
  assert.strictEqual(env.data.system.languageVersion, '0.4', '0.4 模型 languageVersion 应为 0.4');
});

// ---------- T-52-02 语法门控 ----------
t('T-52-02/syntax-gates', 'VISIBLE WHEN 语法门控：0.4 通过；0.1/0.2/0.3 拒绝 E_PARSE_EXPECTED（提示需要 0.4）；TEMPLATE 体内 E_PARSE_UNEXPECTED；重复 E_SEM_DUPLICATE；0.4 ⊇ 0.3 样本', () => {
  const tmp = makeTmpDir('t52-02');
  try {
    const contentRel = `${tmp.rel}/empty.chalkc`;
    fs.writeFileSync(path.join(tmp.abs, 'empty.chalkc'), 'CONTENT PACK "t52" VERSION 1;\n', 'utf8');
    const write = (name, src) => {
      const rel = `${tmp.rel}/${name}.chalk`;
      fs.writeFileSync(path.join(tmp.abs, `${name}.chalk`), src, 'utf8');
      return rel;
    };
    const good = write('good', [
      'TABLE Player { id Int PRIMARY KEY, name String }',
      'TABLE Deck {',
      '    slot Int PRIMARY KEY',
      '    holder Int',
      '    VISIBLE WHEN holder = VIEWER OR holder = 0',
      '}',
      'SAVE TABLE Hand {',
      '    owner Int',
      '    card Int',
      '    KEY (owner, card)',
      '    VISIBLE WHEN owner = VIEWER',
      '}',
      '',
    ].join('\n'));
    const tpl = write('tpl', [
      'MODULE m',
      'TABLE P { id Int PRIMARY KEY }',
      'TEMPLATE T($t) BEGIN',
      '  TABLE $t { owner Int',
      '    VISIBLE WHEN owner = VIEWER };',
      'END',
      'APPLY T(X);',
      '',
    ].join('\n'));
    const dup = write('dup', [
      'TABLE D {',
      '    id Int PRIMARY KEY',
      '    holder Int',
      '    VISIBLE WHEN holder = 0',
      '    VISIBLE WHEN holder = 1',
      '}',
      '',
    ].join('\n'));
    const asCol = write('as-col', [
      'TABLE W {',
      '    VISIBLE Int',
      '    note String',
      '    KEY (VISIBLE)',
      '}',
      '',
    ].join('\n'));

    const val = (langId, sysRel, content) => {
      const h = createHost({ rootDir: ROOT, lang: langId });
      return h.invoke('workspace.validate', { systemPaths: [sysRel], contentPaths: [content || contentRel] });
    };

    // 0.4 接受
    const ok04 = val('0.4', good);
    assert.ok(ok04.ok, `0.4 应接受 VISIBLE WHEN: ${ok04.code} ${ok04.message}`);
    assert.strictEqual(ok04.data.summary.languageVersion, '0.4');

    // 0.1 / 0.2 / 0.3 拒绝
    for (const id of ['0.1', '0.2', '0.3']) {
      const r = val(id, good);
      assert.ok(!r.ok, `${id} 应拒绝 VISIBLE WHEN`);
      assert.strictEqual(r.code, 'E_PARSE_EXPECTED', `${id} 应 E_PARSE_EXPECTED: ${r.code} ${r.message}`);
      assert.ok(/0\.4/.test(r.message), `${id} 错误消息应提示需要 0.4: ${r.message}`);
      assert.ok(r.diagnostics && r.diagnostics[0] && r.diagnostics[0].code === 'E_PARSE_EXPECTED');
    }

    // TEMPLATE 体内拒绝
    const rtpl = val('0.4', tpl);
    assert.ok(!rtpl.ok && rtpl.code === 'E_PARSE_UNEXPECTED', `TEMPLATE 体内应 E_PARSE_UNEXPECTED: ${rtpl.code} ${rtpl.message}`);
    assert.ok(/TEMPLATE/.test(rtpl.message));

    // 重复声明
    const rdup = val('0.4', dup);
    assert.ok(!rdup.ok && rdup.code === 'E_SEM_DUPLICATE', `重复 VISIBLE WHEN 应 E_SEM_DUPLICATE: ${rdup.code} ${rdup.message}`);
    assert.ok(/VISIBLE WHEN/.test(rdup.message));

    // 非破坏：VISIBLE 作为普通列名（不紧跟 WHEN）在 0.1 与 0.4 均按列名解析
    for (const id of ['0.1', '0.4']) {
      const r = val(id, asCol);
      assert.ok(r.ok, `${id} 下 VISIBLE 作为列名应可用: ${r.code} ${r.message}`);
    }

    // A2-F-5e：VIEWER 在 0.3 下仍是普通标识符（可作列名）；0.4 起为保留字（作列名被拒）
    const viewerCol = write('viewer-col', [
      'TABLE V {',
      '    VIEWER Int PRIMARY KEY',
      '    note String',
      '}',
      '',
    ].join('\n'));
    for (const id of ['0.1', '0.2', '0.3']) {
      const rv = val(id, viewerCol);
      assert.ok(rv.ok, `${id} 下 VIEWER 作列名应可用: ${rv.code} ${rv.message}`);
    }
    const rv04 = val('0.4', viewerCol);
    assert.ok(!rv04.ok && rv04.code === 'E_PARSE_EXPECTED', `0.4 下 VIEWER 保留字作列名应 E_PARSE_EXPECTED: ${rv04.code} ${rv04.message}`);
    assert.ok(/VIEWER/.test(rv04.message), `0.4 VIEWER 保留字诊断应指出 VIEWER: ${rv04.message}`);

    // 0.4 ⊇ 0.3：0.3 样本在 0.4 下仍通过（languageVersion 报 0.4）
    const v03 = val('0.4', 'tests-v0.3/fixtures/t40/syntax.chalk', 'tests-v0.3/fixtures/t40/syntax.chalkc');
    assert.ok(v03.ok, `0.4 应兼容 0.3 字段块样本: ${v03.code} ${v03.message}`);
    assert.strictEqual(v03.data.summary.languageVersion, '0.4');
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-03 谓词语义错误 ----------
t('T-52-03/predicate-semantics', 'VISIBLE WHEN 语义校验：非 Bool → E_TYPE_MISMATCH；未知列/表限定列/VIEWER 谓词外 → E_SEM_UNDEFINED；子查询 E_SEM_SUBQUERY；RANDOM E_RANDOM_POSITION', () => {
  const tmp = makeTmpDir('t52-03');
  try {
    fs.writeFileSync(path.join(tmp.abs, 'empty.chalkc'), 'CONTENT PACK "t52" VERSION 1;\n', 'utf8');
    const contentRel = `${tmp.rel}/empty.chalkc`;
    const cases = [
      ['nonbool', 'TABLE D {\n id Int PRIMARY KEY\n holder Int\n VISIBLE WHEN holder\n}\n', 'E_TYPE_MISMATCH', /Bool/],
      ['unknown', 'TABLE D {\n id Int PRIMARY KEY\n holder Int\n VISIBLE WHEN ghost = VIEWER\n}\n', 'E_SEM_UNDEFINED', /未知列/],
      ['qualified', 'TABLE D {\n id Int PRIMARY KEY\n holder Int\n VISIBLE WHEN D.holder = VIEWER\n}\n', 'E_SEM_UNDEFINED', /表限定/],
      ['subquery', 'TABLE D {\n id Int PRIMARY KEY\n holder Int\n VISIBLE WHEN holder = (SELECT MAX(d.holder) AS m FROM D AS d)\n}\n', 'E_SEM_SUBQUERY', /子查询/],
      ['random', 'TABLE D {\n id Int PRIMARY KEY\n holder Int\n VISIBLE WHEN holder = RANDOM(1, 2)\n}\n', 'E_RANDOM_POSITION', /RANDOM/],
      ['viewviewer', 'TABLE D {\n id Int PRIMARY KEY\n holder Int\n}\nVIEW V AS SELECT d.id AS id FROM D AS d WHERE d.holder = VIEWER;\n', 'E_SEM_UNDEFINED', /VISIBLE WHEN/],
    ];
    for (const [name, src, code, msgRe] of cases) {
      const rel = `${tmp.rel}/${name}.chalk`;
      fs.writeFileSync(path.join(tmp.abs, `${name}.chalk`), src, 'utf8');
      const h = createHost({ rootDir: ROOT, lang: '0.4' });
      const r = h.invoke('workspace.validate', { systemPaths: [rel], contentPaths: [contentRel] });
      assert.ok(!r.ok, `${name} 应校验失败`);
      assert.strictEqual(r.code, code, `${name} 应 ${code}: ${r.code} ${r.message}`);
      assert.ok(msgRe.test(r.message), `${name} 消息应匹配 ${msgRe}: ${r.message}`);
    }

    // A3-P1-02：VIEWER 只能用于 VISIBLE WHEN 谓词；出现在规则/约束/操作原子项或命令参数映射 → E_SEM_UNDEFINED（不是 E_PARSE_EXPECTED / E_SEM_BAD_COMMAND）
    const misuse = [
      ['viewer-rule', 'TABLE D { id Int PRIMARY KEY, holder Int }\nRULE R(id) { D(id, holder), holder = VIEWER }\n'],
      ['viewer-con', 'TABLE D { id Int PRIMARY KEY, holder Int }\nCONSTRAINT C { D(id, holder), holder = VIEWER }\n'],
      ['viewer-op', 'TABLE D { id Int PRIMARY KEY, holder Int }\nOPERATION Op(x: Int) { REQUIRES { D(x, h), h = VIEWER } WHERE { } EFFECTS { } }\nCOMMAND c(x: Int) -> Op(x)\n'],
      ['viewer-cmd', 'SAVE TABLE D { id Int PRIMARY KEY, holder Int }\nOPERATION Op(x: Int) { REQUIRES { D(x, holder) } WHERE { } EFFECTS { set D(x).holder = x } }\nCOMMAND c(x: Int) -> Op(VIEWER)\n'],
    ];
    for (const [name, src] of misuse) {
      const rel = `${tmp.rel}/${name}.chalk`;
      fs.writeFileSync(path.join(tmp.abs, `${name}.chalk`), src, 'utf8');
      const mh = createHost({ rootDir: ROOT, lang: '0.4' });
      const mr = mh.invoke('workspace.validate', { systemPaths: [rel], contentPaths: [contentRel] });
      assert.ok(!mr.ok, `${name} 应校验失败`);
      assert.strictEqual(mr.code, 'E_SEM_UNDEFINED', `${name} 应 E_SEM_UNDEFINED: ${mr.code} ${mr.message}`);
      assert.ok(/VISIBLE WHEN/.test(mr.message), `${name} 消息应指明 VIEWER 只能用于 VISIBLE WHEN: ${mr.message}`);
    }

    // 合法复杂谓词：OR / AND / NOT / 比较 0.4 通过
    const okSrc = [
      'TABLE D {',
      '    id Int PRIMARY KEY',
      '    holder Int',
      '    VISIBLE WHEN (holder = VIEWER OR holder = 0) AND NOT (holder < 0)',
      '}',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(tmp.abs, 'ok.chalk'), okSrc, 'utf8');
    const h = createHost({ rootDir: ROOT, lang: '0.4' });
    const ok = h.invoke('workspace.validate', { systemPaths: [`${tmp.rel}/ok.chalk`], contentPaths: [contentRel] });
    assert.ok(ok.ok, `复杂 Bool 谓词应通过: ${ok.code} ${ok.message}`);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-04 table.read 按 actor 过滤 ----------
t('T-52-04/table-read-actor', 'table.read：存档表/静态表/视图/规则按 VISIBLE WHEN 与 VIEWER 过滤；裁判全量；严格相等（Int 列 vs 字符串 VIEWER 不匹配）；Bool/String 列谓词可用；分页/信封不变', () => {
  const tmp = makeTmpDir('t52-04');
  try {
    const host = host04();
    const ws = open04(host);
    const tr = (name, viewer, extra) => host.invoke('table.read', Object.assign({ workspaceId: ws, name, viewer }, extra || {}));

    // 存档表 Hand: owner = VIEWER
    const h1 = tr('Hand', 1);
    assert.deepStrictEqual(rowsOf(h1), [[1, 101], [1, 102]]);
    assert.strictEqual(h1.data.total, 2);
    assert.ok(!JSON.stringify(h1).includes('201') && !JSON.stringify(h1).includes('202'), 'VIEWER=1 不得出现他人手牌');
    assert.deepStrictEqual(rowsOf(tr('Hand', 2)), [[2, 201], [2, 202]]);
    assert.strictEqual(tr('Hand', '*').data.total, 4, '裁判视角全量');
    const none = tr('Hand', 99);
    assert.deepStrictEqual(none.data.rows, []);
    assert.strictEqual(none.data.total, 0);
    // 严格相等：Int 列与字符串 VIEWER 不匹配（fail-closed）
    assert.deepStrictEqual(rowsOf(tr('Hand', '1')), []);
    assert.deepStrictEqual(rowsOf(tr('Hand', true)), []);

    // 静态表 Deck: holder = VIEWER OR holder = 0
    assert.deepStrictEqual(rowsOf(tr('Deck', 1)), [[1, 901, 1], [3, 903, 0]]);
    assert.deepStrictEqual(rowsOf(tr('Deck', 2)), [[2, 902, 2], [3, 903, 0]]);
    assert.strictEqual(tr('Deck', '*').data.total, 3);
    assert.deepStrictEqual(rowsOf(tr('Deck', 99)), [[3, 903, 0]], '常量分支 holder = 0 对任意 VIEWER 可见');

    // 无谓词表 Player 不受影响
    assert.strictEqual(tr('Player', 1).data.total, 2);
    assert.strictEqual(tr('Player', '*').data.total, 2);

    // 视图与规则派生：在 actor 视图上求值
    assert.deepStrictEqual(rowsOf(tr('AllHands', 1)), [[1, 101], [1, 102]]);
    assert.deepStrictEqual(rowsOf(tr('AllHands', 2)), [[2, 201], [2, 202]]);
    assert.strictEqual(tr('AllHands', '*').data.total, 4);
    assert.deepStrictEqual(rowsOf(tr('Owned', 1)), [[1, 101], [1, 102]]);
    assert.strictEqual(tr('Owned', '*').data.total, 4);

    // 分页 / 过滤 / 投影在谓词过滤后的结果上工作
    const p1 = tr('Hand', 1, { limit: 1 });
    assert.ok(p1.ok && p1.truncated === true && typeof p1.nextCursor === 'string');
    assert.strictEqual(p1.data.total, 2);
    assert.deepStrictEqual(p1.data.rows, [[1, 101]]);
    const p2 = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1, limit: 1, cursor: p1.nextCursor });
    assert.ok(p2.ok && p2.truncated === false && p2.nextCursor === null);
    assert.deepStrictEqual(p2.data.rows, [[1, 102]]);
    assert.strictEqual(p2.data.total, 2);
    const proj = tr('Hand', 1, {
      columns: ['card'], orderBy: [{ column: 'card', dir: 'desc' }],
      filter: { column: 'card', op: '>=', value: 101 },
    });
    assert.deepStrictEqual(rowsOf(proj), [[102], [101]]);

    // 13 字段信封与只读语义
    assert.deepStrictEqual(Object.keys(p1).sort(), ENV_KEYS);
    assert.strictEqual(p1.apiVersion, '1.0');
    assert.strictEqual(p1.revision, 0);
    const missing = host.invoke('table.read', { workspaceId: ws, name: 'NoSuch', viewer: 1 });
    assert.ok(!missing.ok && missing.code === 'E_SEM_UNDEFINED');

    // String / Bool 列与 VIEWER 比较（Actor 可与任意标量列比较）
    const sysRel = `${tmp.rel}/typed.chalk`;
    const contentRel = `${tmp.rel}/typed.chalkc`;
    fs.writeFileSync(path.join(tmp.abs, 'typed.chalk'), [
      'TABLE Docs {',
      '    id Int PRIMARY KEY',
      '    owner String',
      '    VISIBLE WHEN owner = VIEWER',
      '}',
      'TABLE Flags {',
      '    id Int PRIMARY KEY',
      '    active Bool',
      '    VISIBLE WHEN active = VIEWER',
      '}',
      '',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(tmp.abs, 'typed.chalkc'), [
      'CONTENT PACK "t52-typed" VERSION 1;',
      'Docs: (1, "a"), (2, "b");',
      'Flags: (1, true), (2, false);',
      '',
    ].join('\n'), 'utf8');
    const h2 = host04();
    const ws2 = open04(h2, sysRel, contentRel);
    const tr2 = (name, viewer) => h2.invoke('table.read', { workspaceId: ws2, name, viewer });
    assert.deepStrictEqual(rowsOf(tr2('Docs', 'a')), [[1, 'a']]);
    assert.deepStrictEqual(rowsOf(tr2('Docs', 'b')), [[2, 'b']]);
    assert.deepStrictEqual(rowsOf(tr2('Docs', 1)), [], '字符串列与数字 VIEWER 不匹配');
    assert.strictEqual(tr2('Docs', '*').data.total, 2);
    assert.deepStrictEqual(rowsOf(tr2('Flags', true)), [[1, true]]);
    assert.deepStrictEqual(rowsOf(tr2('Flags', false)), [[2, false]]);
    assert.strictEqual(tr2('Flags', '*').data.total, 2);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-05 query.run 按 actor 求值 ----------
t('T-52-05/query-actor', 'query.run：查询在谓词过滤后的 actor 快照上求值（行/COUNT(*)/聚合/连接/视图与规则源/静态表）；裁判全量；缺视角 E_ARG_MISSING', () => {
  const host = host04();
  const ws = open04(host);
  const q = (sql, viewer) => host.invoke('query.run', Object.assign({ workspaceId: ws, query: sql }, viewer === undefined ? {} : { viewer }));

  const v1 = q(Q_HAND, 1);
  assert.deepStrictEqual(rowsOf(v1), [[1, 101], [1, 102]]);
  assert.ok(!JSON.stringify(v1).includes('201') && !JSON.stringify(v1).includes('202'));
  assert.deepStrictEqual(rowsOf(q(Q_HAND, 2)), [[2, 201], [2, 202]]);
  assert.strictEqual(rowsOf(q(Q_HAND, '*')).length, 4);

  // 聚合只基于可见行
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Hand AS h', 1)), [[2]]);
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Hand AS h', 2)), [[2]]);
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Hand AS h', '*')), [[4]]);
  assert.deepStrictEqual(rowsOf(q('SELECT MAX(h.card) AS m FROM Hand AS h', 1)), [[102]]);
  assert.deepStrictEqual(rowsOf(q('SELECT MAX(h.card) AS m FROM Hand AS h', '*')), [[202]]);

  // 连接：未受控表 Player × 谓词表 Hand
  const joinSql = 'SELECT p.name AS name, h.card AS card FROM Hand AS h JOIN Player AS p ON p.id = h.owner ORDER BY h.card ASC';
  assert.deepStrictEqual(rowsOf(q(joinSql, 1)), [['A', 101], ['A', 102]]);
  assert.deepStrictEqual(rowsOf(q(joinSql, 2)), [['B', 201], ['B', 202]]);
  assert.strictEqual(rowsOf(q(joinSql, '*')).length, 4);

  // 视图与规则关系作为查询源
  assert.deepStrictEqual(rowsOf(q('SELECT h.owner AS owner, h.card AS card FROM AllHands AS h ORDER BY h.card ASC', 1)), [[1, 101], [1, 102]]);
  assert.deepStrictEqual(rowsOf(q('SELECT o.owner AS owner, o.card AS card FROM Owned AS o ORDER BY o.card ASC', 2)), [[2, 201], [2, 202]]);

  // 静态表 Deck 谓词（含常量分支 holder = 0）
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Deck AS d', 1)), [[2]]);
  assert.deepStrictEqual(rowsOf(q('SELECT d.slot AS slot FROM Deck AS d ORDER BY d.slot ASC', 99)), [[3]]);
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Deck AS d', '*')), [[3]]);

  // 缺视角 → E_ARG_MISSING；非法查询错误语义保留
  const miss = q(Q_HAND);
  assert.ok(!miss.ok && miss.code === 'E_ARG_MISSING');
  const bad = q('SELECT FROM', 1);
  assert.ok(!bad.ok && /^E_(PARSE|SEM)_/.test(bad.code), `非法查询应保留既有错误码: ${bad.code}`);
});

// ---------- T-52-06 analyze.prove 按 actor 证明 ----------
t('T-52-06/prove-actor', 'analyze.prove：隐藏元组（存档/静态/视图/规则）不可证且载荷为空；可见元组可证；裁判全量；缺视角 E_ARG_MISSING；元数/未定义关系语义不变', () => {
  const host = host04();
  const ws = open04(host);
  const prove = (relation, tuple, viewer) => host.invoke('analyze.prove', { workspaceId: ws, relation, tuple, viewer });

  const own = prove('Hand', [1, 101], 1);
  assert.ok(own.ok && own.data.proven === true, 'VIEWER=1 可证自己的手牌');
  const hidden = prove('Hand', [2, 201], 1);
  assert.ok(hidden.ok && hidden.data.proven === false, 'VIEWER=1 不可证他人手牌');
  assert.strictEqual(hidden.data.proof, null);
  assert.strictEqual(hidden.data.nodes, 0);
  const hiddenRest = Object.assign({}, hidden.data);
  delete hiddenRest.tuple;
  assert.ok(!JSON.stringify(hiddenRest).includes('201') && !JSON.stringify(hiddenRest).includes('202'), '隐藏元组证明载荷不得带出他人行值');

  assert.strictEqual(prove('Hand', [2, 201], 2).data.proven, true);
  assert.strictEqual(prove('Hand', [1, 101], 2).data.proven, false);
  for (const tuple of [[1, 101], [2, 201]]) {
    assert.strictEqual(prove('Hand', tuple, '*').data.proven, true, `裁判应可证明全部现有手牌 ${tuple}`);
  }

  // 静态表 Deck：谓词 holder = VIEWER OR holder = 0
  assert.strictEqual(prove('Deck', [1, 901, 1], 1).data.proven, true);
  assert.strictEqual(prove('Deck', [2, 902, 2], 1).data.proven, false);
  assert.strictEqual(prove('Deck', [3, 903, 0], 1).data.proven, true);
  assert.strictEqual(prove('Deck', [2, 902, 2], 2).data.proven, true);
  assert.strictEqual(prove('Deck', [3, 903, 0], 99).data.proven, true, '常量可见行任意 VIEWER 可证');
  assert.strictEqual(prove('Deck', [1, 901, 1], '*').data.proven, true);

  // 视图 / 规则派生关系
  assert.strictEqual(prove('AllHands', [1, 101], 1).data.proven, true);
  assert.strictEqual(prove('AllHands', [2, 201], 1).data.proven, false);
  assert.strictEqual(prove('AllHands', [2, 201], 2).data.proven, true);
  assert.strictEqual(prove('Owned', [1, 102], 1).data.proven, true);
  assert.strictEqual(prove('Owned', [2, 201], 1).data.proven, false);
  assert.strictEqual(prove('Owned', [2, 201], '*').data.proven, true);

  // 缺视角 / 元数 / 未定义关系
  const miss = host.invoke('analyze.prove', { workspaceId: ws, relation: 'Hand', tuple: [1, 101] });
  assert.ok(!miss.ok && miss.code === 'E_ARG_MISSING');
  assert.ok(!prove('Hand', [1], 1).ok && prove('Hand', [1], 1).code === 'E_ARG_TYPE');
  assert.ok(!prove('Nope', [1], 1).ok && prove('Nope', [1], 1).code === 'E_SEM_UNDEFINED');
});

// ---------- T-52-07 门槛与 describe 元数据 ----------
t('T-52-07/gates-describe', '模型含 VISIBLE WHEN：7 个受约束出口缺 viewer → E_ARG_MISSING；objects.describe 附 visibleWhen 文本且无行值；objects.list/validate 不要求视角；0.4 viewer 可独立作 actor；<0.4 仍拒无策略 viewer', () => {
  const tmp = makeTmpDir('t52-07');
  try {
    const host = host04();
    const ws = open04(host);
    const saveRel = `${tmp.rel}/s.json`;
    const sv = host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 's0', savePath: saveRel });
    assert.ok(sv.ok, `save.save（无 viewer）应成功: ${sv.code} ${sv.message}`);

    const cases = [
      ['table.read', { workspaceId: ws, name: 'Hand' }],
      ['query.run', { workspaceId: ws, query: Q_HAND }],
      ['analyze.prove', { workspaceId: ws, relation: 'Hand', tuple: [1, 101] }],
      ['objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand' }],
      ['save.inspect', { workspaceId: ws, savePath: saveRel }],
      ['save.verify', { workspaceId: ws, savePath: saveRel }],
      ['save.load', { workspaceId: ws, savePath: saveRel, expectedRevision: 0, requestId: 'ld-miss' }],
    ];
    for (const [m, inp] of cases) {
      const env = host.invoke(m, inp);
      assert.ok(!env.ok && env.code === 'E_ARG_MISSING' && env.phase === 'host',
        `${m} 缺 viewer 应 E_ARG_MISSING(host): ${env.code} ${env.phase} ${env.message}`);
      assert.ok(/VISIBLE WHEN/.test(env.message), `${m} 缺失消息应说明 VISIBLE WHEN: ${env.message}`);
      assert.notStrictEqual(env.code, 'E_INTERNAL');
    }

    // objects.describe：附 visibleWhen 表达式文本；无行值；视角间一致
    const d1 = host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand', viewer: 1 });
    const dStar = host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand', viewer: '*' });
    assert.ok(d1.ok && dStar.ok);
    assert.deepStrictEqual(d1.data, dStar.data, '元数据出口与视角无关');
    assert.strictEqual(d1.data.visibleWhen, '(owner = VIEWER)');
    assert.deepStrictEqual(d1.data.keys, ['owner', 'card']);
    const dDeck = host.invoke('objects.describe', { workspaceId: ws, kind: 'table', name: 'Deck', viewer: 1 });
    assert.ok(dDeck.ok && dDeck.data.visibleWhen === '((holder = VIEWER) OR (holder = 0))', `Deck visibleWhen 文本: ${dDeck.data && dDeck.data.visibleWhen}`);
    const dPlayer = host.invoke('objects.describe', { workspaceId: ws, kind: 'table', name: 'Player', viewer: 1 });
    assert.ok(dPlayer.ok && !('visibleWhen' in dPlayer.data), '无谓词表不应带 visibleWhen 字段');
    const descText = JSON.stringify(d1);
    assert.ok(!descText.includes('101') && !descText.includes('201'), '对象描述不得含行值');

    // objects.list / workspace.validate 不要求视角
    assert.ok(host.invoke('objects.list', { workspaceId: ws }).ok);
    const val = host.invoke('workspace.validate', { systemPaths: [SYS04], contentPaths: [CONTENT] });
    assert.ok(val.ok && val.data.valid === true);

    // 0.4：无策略/无谓词模型也可传 viewer 作 actor；无策略可构造固定 viewer 宿主
    const actorHost = host04({ viewer: 1 });
    const aws = open04(actorHost, `${FIX}/hidden.chalk`);
    assert.strictEqual(rowsOf(actorHost.invoke('table.read', { workspaceId: aws, name: 'Hand' })).length, 4, '无谓词表不受 actor 影响（0.4 无策略可设固定 actor）');
    for (const v of [2, '*']) {
      const env = actorHost.invoke('table.read', { workspaceId: aws, name: 'Hand', viewer: v });
      assert.ok(!env.ok && env.code === 'E_ARG_TYPE' && /固定视角/.test(env.message), `固定 actor 不可被 ${String(v)} 覆盖: ${env.code} ${env.message}`);
    }
    // 0.4 无策略无谓词：逐调用 viewer 可传（actor，不裁剪），不传也可
    const plain = host04();
    const pws = open04(plain, `${FIX}/hidden.chalk`);
    assert.strictEqual(rowsOf(plain.invoke('table.read', { workspaceId: pws, name: 'Hand', viewer: 7 })).length, 4, '无谓词时 actor 不裁剪');
    assert.strictEqual(rowsOf(plain.invoke('table.read', { workspaceId: pws, name: 'Hand' })).length, 4);
    // 0.4 固定 actor 宿主 + 有谓词模型：受约束出口自动用固定 actor
    const locked04 = host04({ viewer: 1 });
    const lws = open04(locked04);
    assert.deepStrictEqual(rowsOf(locked04.invoke('table.read', { workspaceId: lws, name: 'Hand' })), [[1, 101], [1, 102]]);
    const lockedOv = locked04.invoke('table.read', { workspaceId: lws, name: 'Hand', viewer: 2 });
    assert.ok(!lockedOv.ok && lockedOv.code === 'E_ARG_TYPE' && /固定视角/.test(lockedOv.message));

    // <0.4：无策略仍禁止 viewer 选项与逐调用 viewer
    for (const id of ['0.1', '0.2', '0.3']) {
      assert.throws(() => createHost({ rootDir: ROOT, lang: id, viewer: 1 }), (e) => e && e.code === 'E_ARG_TYPE',
        `${id} 无策略配置 viewer 应 E_ARG_TYPE`);
    }
    const h01 = createHost({ rootDir: ROOT, lang: '0.1' });
    const w01 = open04(h01, `${FIX}/hidden.chalk`);
    const e01 = h01.invoke('table.read', { workspaceId: w01, name: 'Hand', viewer: 1 });
    assert.ok(!e01.ok && e01.code === 'E_ARG_TYPE', `0.1 无策略逐调用 viewer 应 E_ARG_TYPE: ${e01.code}`);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-08 系统模式：写/约束/存档/重放 + H1∧H2 ----------
t('T-52-08/system-mode-write-save', '写/约束/存档/重放为系统模式：dryRun/execute 基于全量（可操作他人行）；save.save 全量；inspect/load 计数按 actor 而运行时全量；verify 全量判定+非裁判脱敏；replay 各视角一致；H1∧H2 叠加', () => {
  const tmp = makeTmpDir('t52-08');
  try {
    const host = host04();
    const ws = open04(host);

    // dryRun 看得到 VIEWER=1 不可见的 (2,201)
    const dry = host.invoke('command.dryRun', { workspaceId: ws, command: 'play', args: { owner: 2, card: 201 } });
    assert.ok(dry.ok, `dryRun 应按全量判定可用: ${dry.code} ${dry.message}`);
    assert.strictEqual(dry.data.available, true);

    // execute：操作他人行成功（写路径系统模式）
    const ex = host.invoke('command.execute', {
      workspaceId: ws, command: 'play', args: { owner: 2, card: 201 }, expectedRevision: 0, requestId: 'p2',
    });
    assert.ok(ex.ok, `execute 应成功: ${ex.code} ${ex.message}`);
    assert.strictEqual(ex.revision, 1);
    assert.ok(ex.data.result.diff.some((d) => d.table === 'Hand' && d.removed.length === 1 && d.removed[0][0] === 2),
      'diff 应删去 (2,201)');
    assert.deepStrictEqual(rowsOf(host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1 })), [[1, 101], [1, 102]]);
    assert.deepStrictEqual(rowsOf(host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 2 })), [[2, 202]]);
    assert.strictEqual(host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: '*' }).data.total, 3);

    // save.save：带 viewer 仍全量（含他人行）
    const saveRel = `${tmp.rel}/full.json`;
    const sv = host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 's1', savePath: saveRel, viewer: 1 });
    assert.ok(sv.ok, `save.save 失败: ${sv.code} ${sv.message}`);
    const obj = JSON.parse(fs.readFileSync(path.join(ROOT, saveRel), 'utf8'));
    assert.strictEqual(obj.tables.Hand.length, 3, '存档必须全量（3 行）');
    assert.ok(JSON.stringify(obj.tables.Hand).includes('101') && JSON.stringify(obj.tables.Hand).includes('202'));
    assert.strictEqual(obj.languageVersion, '0.4', '0.4 存档 languageVersion 应为 0.4');

    // save.inspect 计数按 actor（叠加谓词）
    const i1 = host.invoke('save.inspect', { workspaceId: ws, savePath: saveRel, viewer: 1 });
    const i2 = host.invoke('save.inspect', { workspaceId: ws, savePath: saveRel, viewer: 2 });
    const iStar = host.invoke('save.inspect', { workspaceId: ws, savePath: saveRel, viewer: '*' });
    assert.ok(i1.ok && i2.ok && iStar.ok);
    assert.strictEqual(i1.data.tables.Hand, 2);
    assert.strictEqual(i2.data.tables.Hand, 1);
    assert.strictEqual(iStar.data.tables.Hand, 3);
    assert.strictEqual(iStar.data.languageVersion, '0.4');
    assert.ok(!host.invoke('save.inspect', { workspaceId: ws, savePath: saveRel }).ok, 'inspect 缺 viewer 应失败');

    // save.load：summary 计数按 actor；载入后运行时全量（各视角读取再按 actor 裁剪）
    const h1 = host04();
    const w1 = open04(h1);
    const ld1 = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 1 });
    assert.ok(ld1.ok, `load 失败: ${ld1.code} ${ld1.message}`);
    assert.strictEqual(ld1.data.summary.tables.Hand, 2);
    assert.deepStrictEqual(rowsOf(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: 1 })), [[1, 101], [1, 102]]);
    assert.deepStrictEqual(rowsOf(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: 2 })), [[2, 202]]);
    assert.strictEqual(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: '*' }).data.total, 3, '载入后运行时全量');
    // 幂等 / 跨视角复用 requestId
    const ld1b = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 1 });
    assert.ok(ld1b.ok);
    assert.deepStrictEqual(ld1b.data, ld1.data);
    const dup = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 2 });
    assert.ok(!dup.ok && dup.code === 'E_HOST_DUPLICATE_REQUEST', `跨视角复用 requestId 应拒绝: ${dup.code}`);
    // 新 host 裁判 load 计数全量
    const h2 = host04();
    const w2 = open04(h2);
    const ldStar = h2.invoke('save.load', { workspaceId: w2, savePath: saveRel, expectedRevision: 0, requestId: 'ld2', viewer: '*' });
    assert.ok(ldStar.ok && ldStar.data.summary.tables.Hand === 3);

    // save.verify：完整性在全量存档上判定；非裁判视图脱敏（不含隐藏值）
    const abs = path.join(ROOT, saveRel);
    const good1 = host.invoke('save.verify', { workspaceId: ws, savePath: saveRel, viewer: 1 });
    assert.ok(good1.ok && good1.data.valid === true && good1.data.checksumOk === true && good1.data.diagnostics.length === 0);
    const badObj = JSON.parse(fs.readFileSync(abs, 'utf8'));
    // 追加一行与 (2,202) 重复主键（该行对 actor=1 不可见）→ 全量完整性应判定不合法
    badObj.tables.Hand = badObj.tables.Hand.concat([[2, 202]]);
    delete badObj.checksum;
    badObj.checksum = checksumOf(badObj);
    const badRel = `${tmp.rel}/bad-dupe.json`;
    fs.writeFileSync(path.join(ROOT, badRel), JSON.stringify(badObj) + '\n', 'utf8');
    const v1 = host.invoke('save.verify', { workspaceId: ws, savePath: badRel, viewer: 1 });
    assert.ok(v1.ok && v1.data.valid === false && v1.data.checksumOk === true && v1.data.contractOk === false,
      '非裁判视图也应基于全量存档判定不合法');
    assert.strictEqual(v1.data.diagnostics[0].code, 'E_SAVE_CONTRACT');
    assert.strictEqual(v1.data.diagnostics[0].message, '存档校验未通过（细节仅裁判视角可见）');
    assert.ok(!JSON.stringify(v1).includes('202') && !JSON.stringify(v1).includes('主键重复'), '非裁判视图不得泄露隐藏值/细节');
    const vStar = host.invoke('save.verify', { workspaceId: ws, savePath: badRel, viewer: '*' });
    assert.ok(vStar.ok && vStar.data.valid === false);
    assert.ok(/主键重复/.test(vStar.data.diagnostics[0].message) && /202/.test(vStar.data.diagnostics[0].message));

    // save.replay：各视角输出一致且无行数据
    const rp = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel });
    const rp1 = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel, viewer: 1 });
    const rpStar = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel, viewer: '*' });
    assert.ok(rp.ok && rp1.ok && rpStar.ok);
    assert.strictEqual(rp.data.steps, 1);
    assert.strictEqual(rp.data.revision, 1);
    assert.deepStrictEqual(rp.data.tables, ['Hand']);
    assert.deepStrictEqual(rp1.data, rp.data);
    assert.deepStrictEqual(rpStar.data, rp.data);
    assert.ok(!JSON.stringify(rp1).includes('201') && !JSON.stringify(rp1).includes('202'));

    // H1 ∧ H2：宿主策略 + 语言谓词同时生效（交集）；'*' 跳过两者
    const policy = { tables: { Deck: 'holder', Hand: 'owner' } };
    const andHost = host04({ visibility: policy });
    const aws = open04(andHost);
    const trA = (name, viewer) => andHost.invoke('table.read', { workspaceId: aws, name, viewer });
    assert.deepStrictEqual(rowsOf(trA('Deck', 1)), [[1, 901, 1]], 'H1(holder=1) ∧ H2(holder=1 or 0) = slot 1');
    assert.deepStrictEqual(rowsOf(trA('Deck', 2)), [[2, 902, 2]]);
    assert.deepStrictEqual(rowsOf(trA('Deck', 99)), [], 'H1 无匹配 → 交集为空（单谓词会给出公共行 slot 3）');
    assert.strictEqual(trA('Deck', '*').data.total, 3, '裁判跳过策略与谓词');
    assert.deepStrictEqual(rowsOf(trA('Hand', 1)), [[1, 101], [1, 102]]);
    const andSave = `${tmp.rel}/and.json`;
    assert.ok(andHost.invoke('save.save', { workspaceId: aws, expectedRevision: 0, requestId: 'as', savePath: andSave }).ok);
    const andInsp = andHost.invoke('save.inspect', { workspaceId: aws, savePath: andSave, viewer: 1 });
    assert.ok(andInsp.ok);
    assert.strictEqual(andInsp.data.tables.Hand, 2, 'inspect 计数应为策略∧谓词交集');
    const andInspStar = andHost.invoke('save.inspect', { workspaceId: aws, savePath: andSave, viewer: '*' });
    assert.strictEqual(andInspStar.data.tables.Hand, 4);
    // F-5c（A2）：含 CONSTRAINT 的 0.4 模型——写/约束为系统模式，隐藏行违反约束仍 E_INVARIANT
    fs.writeFileSync(path.join(tmp.abs, 'cst.chalk'), [
      'SAVE TABLE T {',
      '    id Int PRIMARY KEY',
      '    owner Int',
      '    v Int',
      '    VISIBLE WHEN owner = VIEWER',
      '}',
      'CONSTRAINT NonNeg { T(_, _, v), v < 0 }',
      'OPERATION Bad(id: Int) { REQUIRES { T(id, _, _) } WHERE { } EFFECTS { set T(id).v = -1 } }',
      'COMMAND bad(id: Int) -> Bad(id)',
      '',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(tmp.abs, 'cst.chalkc'), 'CONTENT PACK "c" VERSION 1;\nT: (1, 1, 5);\nT: (2, 2, 5);\n', 'utf8');
    const cstHost = host04();
    const cstOpen = cstHost.invoke('workspace.open', { systemPaths: [`${tmp.rel}/cst.chalk`], contentPaths: [`${tmp.rel}/cst.chalkc`], seed: 0 });
    assert.ok(cstOpen.ok, `含 CONSTRAINT 的 0.4 模型应可打开: ${cstOpen.code} ${cstOpen.message}`);
    const cstWs = cstOpen.data.workspaceId;
    // 隐藏行 (2,2,5) 对 viewer=1 不可见，但操作写它仍受全量约束检查 → E_INVARIANT
    const cstEx = cstHost.invoke('command.execute', { workspaceId: cstWs, command: 'bad', args: { id: 2 }, expectedRevision: 0, requestId: 'cst-bad', viewer: 1 });
    assert.ok(!cstEx.ok && cstEx.code === 'E_INVARIANT', `隐藏行违反约束应 E_INVARIANT: ${cstEx.code} ${cstEx.message}`);
    assert.ok(/NonNeg/.test(cstEx.message), `约束错误应指明 NonNeg: ${cstEx.message}`);
    assert.strictEqual(cstEx.data && cstEx.data.constraint, 'NonNeg', '应带 constraint 名');
    const cstAfter = cstHost.invoke('table.read', { workspaceId: cstWs, name: 'T', viewer: '*' });
    assert.strictEqual(cstAfter.revision, 0, '约束违反应整体回滚（revision 不变）');
    assert.deepStrictEqual(cstAfter.data.rows, [[1, 1, 5], [2, 2, 5]], '约束违反后数据不变');
    cstHost.invoke('workspace.close', { workspaceId: cstWs });

    // A2-F-3：objects.describe 策略列校验 fail-closed（非法策略列 → E_ARG_TYPE，成员与裁判视角均报）
    const badPolHost = host04({ visibility: { tables: { Hand: 'nosuch' } } });
    const badPolOpen = badPolHost.invoke('workspace.open', { systemPaths: [SYS04], contentPaths: [CONTENT] });
    assert.ok(badPolOpen.ok, `坏策略列不应在 open 阶段静默忽略（由读出口拦截）: ${badPolOpen.code} ${badPolOpen.message}`);
    for (const v of [1, '*']) {
      const bd = badPolHost.invoke('objects.describe', { workspaceId: badPolOpen.data.workspaceId, kind: 'save-table', name: 'Hand', viewer: v });
      assert.ok(!bd.ok && bd.code === 'E_ARG_TYPE' && /可见性策略列不存在: Hand\.nosuch/.test(bd.message),
        `objects.describe 坏策略列（viewer=${v}）应 fail-closed E_ARG_TYPE: ${bd.code} ${bd.message}`);
    }
    badPolHost.invoke('workspace.close', { workspaceId: badPolOpen.data.workspaceId });

    // A3-P2-01：save.inspect 拒绝未知/非存档表行数（不泄露契约外表的行数）
    const ghostObj = JSON.parse(fs.readFileSync(path.join(ROOT, saveRel), 'utf8'));
    ghostObj.tables.Ghost = [[1]];
    delete ghostObj.checksum;
    ghostObj.checksum = checksumOf(ghostObj);
    const ghostRel = `${tmp.rel}/ghost-table.json`;
    fs.writeFileSync(path.join(ROOT, ghostRel), JSON.stringify(ghostObj) + '\n', 'utf8');
    const inspGhost = host.invoke('save.inspect', { workspaceId: ws, savePath: ghostRel, viewer: '*' });
    assert.ok(!inspGhost.ok && inspGhost.code === 'E_SAVE_CONTRACT', `inspect 未知表应 E_SAVE_CONTRACT: ${inspGhost.code} ${inspGhost.message}`);
    assert.ok(/未知表/.test(inspGhost.message) && /Ghost/.test(inspGhost.message), `inspect 未知表消息: ${inspGhost.message}`);

    // F-5b（A2）：0.4 引擎读 0.3 档 → E_SAVE_FORMAT（J1，不静默升级）
    const h03 = createHost({ rootDir: ROOT, lang: '0.3' });
    const o03 = h03.invoke('workspace.open', { systemPaths: ['tests-v0.3/fixtures/t40/syntax.chalk'], contentPaths: ['tests-v0.3/fixtures/t40/syntax.chalkc'], seed: 0 });
    assert.ok(o03.ok, `0.3 打开 0.3 样本应成功: ${o03.code} ${o03.message}`);
    const v03Save = `${tmp.rel}/v03.json`;
    const sv03 = h03.invoke('save.save', { workspaceId: o03.data.workspaceId, expectedRevision: 0, requestId: 's03', savePath: v03Save });
    assert.ok(sv03.ok, `0.3 写档应成功: ${sv03.code} ${sv03.message}`);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, v03Save), 'utf8')).languageVersion, '0.3');
    h03.invoke('workspace.close', { workspaceId: o03.data.workspaceId });
    const h04b = host04();
    const o04b = h04b.invoke('workspace.open', { systemPaths: ['tests-v0.3/fixtures/t40/syntax.chalk'], contentPaths: ['tests-v0.3/fixtures/t40/syntax.chalkc'], savePath: v03Save });
    assert.ok(!o04b.ok && o04b.code === 'E_SAVE_FORMAT', `0.4 读 0.3 档应 E_SAVE_FORMAT: ${o04b.code} ${o04b.message}`);
    assert.ok(/0\.3/.test(o04b.message), `0.4 读 0.3 档消息应指出 0.3: ${o04b.message}`);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-09 CLI 适配 ----------
t('T-52-09/cli-adapter', 'CLI：--lang 0.1|0.2|0.3|0.4；--lang 0.4 可仅 --viewer 作 actor（table/query/prove/objects/save）；CHALK_LANG=0.4 等价；缺 viewer E_ARG_MISSING；非 0.4 仍须成对；与 --visibility 叠加', () => {
  const tmp = makeTmpDir('t52-09');
  try {
    copyVisibilityFixtures(tmp.abs);
    const base = ['--root', tmp.abs, '--system', 'hidden04.chalk', '--content', 'content.chalkc', '--json'];
    const tbl = (extra) => runCli(['table'].concat(base, extra || []));

    // 0.4 + --viewer
    const r1 = tbl(['--name', 'Hand', '--lang', '0.4', '--viewer', '1']);
    assert.strictEqual(r1.status, 0, `CLI table 0.4 viewer=1 应退出 0: ${r1.stdout}${r1.stderr}`);
    assert.ok(r1.json && r1.json.ok === true);
    assert.deepStrictEqual(r1.json.data.rows, [[1, 101], [1, 102]]);
    assert.ok(!r1.stdout.includes('201') && !r1.stdout.includes('202'));
    const rStar = tbl(['--name', 'Hand', '--lang', '0.4', '--viewer', '*']);
    assert.strictEqual(rStar.status, 0, rStar.stdout);
    assert.strictEqual(rStar.json.data.total, 4);
    const rDeck = tbl(['--name', 'Deck', '--lang', '0.4', '--viewer', '1']);
    assert.strictEqual(rDeck.status, 0, rDeck.stdout);
    assert.deepStrictEqual(rDeck.json.data.rows, [[1, 901, 1], [3, 903, 0]]);

    // query / prove / objects
    const rq = runCli(['query'].concat(base, ['--query', Q_HAND, '--lang', '0.4', '--viewer', '2']));
    assert.strictEqual(rq.status, 0, rq.stdout);
    assert.deepStrictEqual(rq.json.data.rows, [[2, 201], [2, 202]]);
    const rp = runCli(['prove'].concat(base, ['--relation', 'Hand', '--tuple', '[2,201]', '--lang', '0.4', '--viewer', '1']));
    assert.strictEqual(rp.status, 0, rp.stdout);
    assert.ok(rp.json.ok && rp.json.data.proven === false && rp.json.data.nodes === 0);
    const rd = runCli(['objects'].concat(base, ['--name', 'Hand', '--kind', 'save-table', '--lang', '0.4', '--viewer', '1']));
    assert.strictEqual(rd.status, 0, rd.stdout);
    assert.ok(rd.json.ok && rd.json.data.visibleWhen === '(owner = VIEWER)');

    // CHALK_LANG=0.4 等价于 --lang 0.4（仅 --viewer）
    const rEnv = runCli(['table'].concat(base, ['--name', 'Hand', '--viewer', '1']), { env: { CHALK_LANG: '0.4' } });
    assert.strictEqual(rEnv.status, 0, `CHALK_LANG=0.4 应等价: ${rEnv.stdout}${rEnv.stderr}`);
    assert.deepStrictEqual(rEnv.json.data.rows, [[1, 101], [1, 102]]);

    // 缺 viewer → E_ARG_MISSING（提示 VISIBLE WHEN）
    const miss = tbl(['--name', 'Hand', '--lang', '0.4']);
    assert.strictEqual(miss.status, 1, miss.stdout);
    assert.ok(miss.json && miss.json.ok === false && miss.json.code === 'E_ARG_MISSING', `缺 viewer 应 E_ARG_MISSING: ${miss.stdout}`);
    assert.ok(/VISIBLE WHEN/.test(miss.json.message), `消息应含 VISIBLE WHEN: ${miss.json.message}`);

    // 非 0.4：仅 --viewer 仍须 --visibility
    for (const extra of [['--lang', '0.1'], ['--lang', '0.3']]) {
      const bad = tbl(['--name', 'Hand', '--viewer', '1'].concat(extra));
      assert.strictEqual(bad.status, 1, `非 0.4 仅 --viewer 应失败: ${bad.stdout}`);
      assert.ok(bad.json && bad.json.code === 'E_ARG_TYPE' && /--visibility/.test(bad.json.message),
        `非 0.4 配对错误应含 --visibility: ${bad.stdout}`);
    }

    // 与 --visibility 叠加（AND）
    const rAnd = tbl(['--name', 'Deck', '--lang', '0.4', '--visibility', 'policy.json', '--viewer', '1']);
    assert.strictEqual(rAnd.status, 0, rAnd.stdout);
    assert.deepStrictEqual(rAnd.json.data.rows, [[1, 901, 1]], '策略(holder=1) ∧ 谓词(holder=1 or 0)');

    // save / save inspect 计数按 actor
    const sv = runCli(['save'].concat(base, ['--out', 'cli-save.json', '--lang', '0.4', '--viewer', '1']));
    assert.strictEqual(sv.status, 0, `CLI save 应退出 0: ${sv.stdout}${sv.stderr}`);
    assert.ok(sv.json && sv.json.ok);
    const insp1 = runCli(['save', 'inspect'].concat(base, ['--save', 'cli-save.json', '--lang', '0.4', '--viewer', '1']));
    assert.strictEqual(insp1.status, 0, insp1.stdout);
    assert.strictEqual(insp1.json.data.tables.Hand, 2);
    const inspStar = runCli(['save', 'inspect'].concat(base, ['--save', 'cli-save.json', '--lang', '0.4', '--viewer', '*']));
    assert.strictEqual(inspStar.status, 0, inspStar.stdout);
    assert.strictEqual(inspStar.json.data.tables.Hand, 4);

    // validate：0.4 通过 / 0.3 拒绝
    const v04 = runCli(['validate', '--root', tmp.abs, '--system', 'hidden04.chalk', '--content', 'content.chalkc', '--lang', '0.4', '--json']);
    assert.strictEqual(v04.status, 0, v04.stdout);
    assert.strictEqual(v04.json.data.summary.languageVersion, '0.4');
    const v03 = runCli(['validate', '--root', tmp.abs, '--system', 'hidden04.chalk', '--content', 'content.chalkc', '--lang', '0.3', '--json']);
    assert.strictEqual(v03.status, 1);
    assert.ok(v03.json && v03.json.code === 'E_PARSE_EXPECTED');
    // 未知语言版本
    const vBad = runCli(['validate', '--root', tmp.abs, '--system', 'hidden04.chalk', '--content', 'content.chalkc', '--lang', '0.9', '--json']);
    assert.strictEqual(vBad.status, 1);
    assert.ok(vBad.json && vBad.json.code === 'E_ARG_TYPE' && /不支持的语言版本/.test(vBad.json.message));

    // --help 文案包含 0.4
    const help = runCli(['--help']);
    assert.strictEqual(help.status, 0);
    assert.ok(help.stdout.includes('--lang <0.1|0.2|0.3|0.4|0.5>'), 'CLI --help 应列 0.4 与 0.5');
    assert.ok(help.stdout.includes('0.4 下可单独作'), 'CLI --help 应说明 0.4 下 --viewer 可单独作 VIEWER');
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-10 MCP 适配 ----------
t('T-52-10/mcp-adapter', 'MCP：CHALK_LANG=0.4 + CHALK_VIEWER 可单独设（固定 actor）；工具 schema 仍无 viewer（传 viewer → -32602）；无 CHALK_VIEWER 时读出口 E_ARG_MISSING；与 CHALK_VISIBILITY 叠加；非 0.4 仍须成对', () => {
  const tmp = makeTmpDir('t52-10');
  try {
    copyVisibilityFixtures(tmp.abs);
    const reqs = [
      { method: 'tools/list', params: {} },
      { method: 'tools/call', params: { name: 'chalk_open', arguments: { systemPaths: ['hidden04.chalk'], contentPaths: ['content.chalkc'] } } },
      { method: 'tools/call', params: { name: 'chalk_read_table', arguments: { workspaceId: 'ws_1', name: 'Hand' } } },
      { method: 'tools/call', params: { name: 'chalk_query', arguments: { workspaceId: 'ws_1', query: Q_HAND } } },
      { method: 'tools/call', params: { name: 'chalk_describe_object', arguments: { workspaceId: 'ws_1', kind: 'save-table', name: 'Hand' } } },
      { method: 'tools/call', params: { name: 'chalk_read_table', arguments: { workspaceId: 'ws_1', name: 'Hand', viewer: '*' } } },
    ];
    const run1 = runMcp({ root: tmp.abs, env: { CHALK_LANG: '0.4', CHALK_VIEWER: '1' }, requests: reqs });
    assert.strictEqual(run1.status, 0, `MCP 进程应退出 0: ${run1.stderr}`);
    assert.strictEqual(run1.responses.length, reqs.length, run1.stdout.slice(0, 300));
    const list = run1.responses[0].result && run1.responses[0].result.tools;
    assert.ok(Array.isArray(list) && list.length === 9, '只读工具应为 9 个');
    for (const tool of list) {
      const props = tool.inputSchema && tool.inputSchema.properties ? Object.keys(tool.inputSchema.properties) : [];
      assert.ok(!props.includes('viewer'), `工具 ${tool.name} schema 不得暴露 viewer`);
    }
    const opened = toolEnvelope(run1.responses[1]);
    assert.ok(opened && opened.ok === true && opened.data.workspaceId === 'ws_1', `chalk_open: ${JSON.stringify(run1.responses[1]).slice(0, 200)}`);
    assert.strictEqual(opened.data.system.languageVersion, '0.4');
    const rt = toolEnvelope(run1.responses[2]);
    assert.ok(rt && rt.ok === true, `chalk_read_table: ${JSON.stringify(rt)}`);
    assert.deepStrictEqual(rt.data.rows, [[1, 101], [1, 102]]);
    assert.ok(!JSON.stringify(run1.responses[2]).includes('201') && !JSON.stringify(run1.responses[2]).includes('202'));
    const rq = toolEnvelope(run1.responses[3]);
    assert.ok(rq && rq.ok === true);
    assert.deepStrictEqual(rq.data.rows, [[1, 101], [1, 102]]);
    const desc = toolEnvelope(run1.responses[4]);
    assert.ok(desc && desc.ok === true && desc.data.visibleWhen === '(owner = VIEWER)');
    assert.ok(run1.responses[5].error && run1.responses[5].error.code === -32602, '未声明字段 viewer 应 -32602');

    // viewer=2 / '*'
    const mk = (viewer) => runMcp({
      root: tmp.abs, env: { CHALK_LANG: '0.4', CHALK_VIEWER: viewer },
      requests: reqs.slice(1, 4),
    });
    const run2 = mk('2');
    assert.strictEqual(run2.status, 0, run2.stderr);
    assert.deepStrictEqual(toolEnvelope(run2.responses[1]).data.rows, [[2, 201], [2, 202]]);
    const runStar = mk('*');
    assert.strictEqual(runStar.status, 0, runStar.stderr);
    assert.strictEqual(toolEnvelope(runStar.responses[1]).data.total, 4);

    // 0.4 无 CHALK_VIEWER：启动成功但读出口 E_ARG_MISSING 且不泄露
    const noViewer = runMcp({
      root: tmp.abs, env: { CHALK_LANG: '0.4' },
      requests: reqs.slice(1, 3),
    });
    assert.strictEqual(noViewer.status, 0, noViewer.stderr);
    const miss = toolEnvelope(noViewer.responses[1]);
    assert.ok(miss && miss.ok === false && miss.code === 'E_ARG_MISSING', `缺 CHALK_VIEWER 读出口应 E_ARG_MISSING: ${JSON.stringify(miss)}`);
    assert.ok(/VISIBLE WHEN/.test(miss.message));
    assert.ok(!JSON.stringify(noViewer.responses[1]).includes('201'));

    // 与 CHALK_VISIBILITY 叠加（AND）：Deck viewer 1 → 仅 slot 1
    const andRun = runMcp({
      root: tmp.abs, env: { CHALK_LANG: '0.4', CHALK_VIEWER: '1', CHALK_VISIBILITY: 'policy.json' },
      requests: [
        { method: 'tools/call', params: { name: 'chalk_open', arguments: { systemPaths: ['hidden04.chalk'], contentPaths: ['content.chalkc'] } } },
        { method: 'tools/call', params: { name: 'chalk_read_table', arguments: { workspaceId: 'ws_1', name: 'Deck' } } },
      ],
    });
    assert.strictEqual(andRun.status, 0, andRun.stderr);
    assert.ok(toolEnvelope(andRun.responses[0]).ok === true);
    assert.deepStrictEqual(toolEnvelope(andRun.responses[1]).data.rows, [[1, 901, 1]]);

    // 非 0.4 仍须成对：仅 CHALK_VIEWER（无 CHALK_LANG）启动失败
    const legacy = runMcp({ root: tmp.abs, env: { CHALK_LANG: '0.1', CHALK_VIEWER: '1' }, requests: [] });
    assert.notStrictEqual(legacy.status, 0, '非 0.4 仅 CHALK_VIEWER 应启动失败');
    assert.match(legacy.stderr, /CHALK_VISIBILITY/);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-52-11 Workbench 适配 ----------
t('T-52-11/workbench-adapter', 'Workbench：createWorkbenchServer({lang:"0.4", viewer}) 可单独设固定 actor；/api/invoke 读出口按谓词过滤；逐请求 viewer 覆盖被拒；与 visibility 叠加；非 0.4 仍须成对；CLI --lang 旗标与帮助', async () => {
  const tmp = makeTmpDir('t52-11');
  let wb1 = null;
  let wb2 = null;
  try {
    copyVisibilityFixtures(tmp.abs);
    // 先用 0.4 无固定视角 Host 造全量存档（save.save 写系统模式）
    const seed = createHost({ rootDir: tmp.abs, lang: '0.4' });
    const sOpen = seed.invoke('workspace.open', { systemPaths: ['hidden04.chalk'], contentPaths: ['content.chalkc'] });
    assert.ok(sOpen.ok, `seed open: ${sOpen.code} ${sOpen.message}`);
    const sSave = seed.invoke('save.save', {
      workspaceId: sOpen.data.workspaceId, expectedRevision: 0, requestId: 'seed', savePath: 'seed.json',
    });
    assert.ok(sSave.ok, `seed save: ${sSave.code} ${sSave.message}`);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(tmp.abs, 'seed.json'), 'utf8')).tables.Hand.length, 4);

    wb1 = await createWorkbenchServer({ root: tmp.abs, port: 0, lang: '0.4', viewer: 1 });
    const inv = (method, input) => httpJson(wb1.port, '/api/invoke', { method: 'POST', body: { method, input } });

    let r = await inv('workspace.open', { systemPaths: ['hidden04.chalk'], contentPaths: ['content.chalkc'] });
    assert.strictEqual(r.status, 200);
    assert.ok(r.json && r.json.ok === true, `WB open: ${r.body.slice(0, 200)}`);
    assert.strictEqual(r.json.data.system.languageVersion, '0.4');
    const wsId = r.json.data.workspaceId;

    r = await inv('table.read', { workspaceId: wsId, name: 'Hand' });
    assert.ok(r.json && r.json.ok === true, `WB table.read: ${r.body.slice(0, 200)}`);
    assert.deepStrictEqual(r.json.data.rows, [[1, 101], [1, 102]]);
    assert.ok(!r.body.includes('201') && !r.body.includes('202'));

    r = await inv('query.run', { workspaceId: wsId, query: Q_HAND });
    assert.ok(r.json && r.json.ok === true);
    assert.deepStrictEqual(r.json.data.rows, [[1, 101], [1, 102]]);

    r = await inv('save.inspect', { workspaceId: wsId, savePath: 'seed.json' });
    assert.ok(r.json && r.json.ok === true, `WB inspect: ${r.body.slice(0, 200)}`);
    assert.strictEqual(r.json.data.tables.Hand, 2);

    r = await inv('objects.describe', { workspaceId: wsId, kind: 'save-table', name: 'Hand' });
    assert.ok(r.json && r.json.ok === true && r.json.data.visibleWhen === '(owner = VIEWER)');

    // 逐请求 viewer 覆盖被 Host 固定视角拒绝
    for (const v of [2, '*']) {
      const ov = await inv('table.read', { workspaceId: wsId, name: 'Hand', viewer: v });
      assert.ok(ov.json && ov.json.ok === false && ov.json.code === 'E_ARG_TYPE' && /固定视角/.test(ov.json.message),
        `WB 逐请求 viewer=${String(v)} 应被拒绝: ${ov.body.slice(0, 200)}`);
      assert.ok(!ov.body.includes('201'), '被拒绝的响应不得带隐藏行');
    }
    await wb1.close();
    wb1 = null;

    // 0.4 + visibility 叠加
    wb2 = await createWorkbenchServer({ root: tmp.abs, port: 0, lang: '0.4', visibility: 'policy.json', viewer: 1 });
    const inv2 = (method, input) => httpJson(wb2.port, '/api/invoke', { method: 'POST', body: { method, input } });
    r = await inv2('workspace.open', { systemPaths: ['hidden04.chalk'], contentPaths: ['content.chalkc'] });
    const ws2 = r.json.data.workspaceId;
    r = await inv2('table.read', { workspaceId: ws2, name: 'Deck' });
    assert.ok(r.json && r.json.ok === true);
    assert.deepStrictEqual(r.json.data.rows, [[1, 901, 1]], '策略(holder=1) ∧ 谓词(holder=1 or 0)');
    await wb2.close();
    wb2 = null;

    // 非 0.4 仍须成对；未知 lang 拒绝
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, lang: '0.1', viewer: 1 }), /visibility/);
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, lang: '0.3', viewer: 1 }), /visibility/);
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, lang: '0.9' }), /不支持的语言版本/);
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, visibility: 'policy.json' }), /viewer/);

    // CLI 旗标：--help 含 --lang 与 0.4；缺配对/非法 lang 退出 2
    const { spawnSync } = require('child_process');
    const help = spawnSync(process.execPath, [path.join(ROOT, 'workbench', 'server.js'), '--help'], { encoding: 'utf8' });
    assert.strictEqual(help.status, 0);
    assert.ok(help.stdout.includes('--lang <0.1|0.2|0.3|0.4|0.5>'), 'Workbench --help 应列 --lang 0.4 与 0.5');
    assert.ok(help.stdout.includes('--viewer'));
    const badViewer = spawnSync(process.execPath, [path.join(ROOT, 'workbench', 'server.js'), '--root', tmp.abs, '--lang', '0.1', '--viewer', '1'], { encoding: 'utf8' });
    assert.strictEqual(badViewer.status, 2);
    assert.match(badViewer.stderr, /必须同时提供/);
    const badLang = spawnSync(process.execPath, [path.join(ROOT, 'workbench', 'server.js'), '--root', tmp.abs, '--lang', '0.9'], { encoding: 'utf8' });
    assert.strictEqual(badLang.status, 2);
    assert.match(badLang.stderr, /--lang 需要语言版本值/);
  } finally {
    if (wb1) { try { await wb1.close(); } catch (_) { /* ignore */ } }
    if (wb2) { try { await wb2.close(); } catch (_) { /* ignore */ } }
    removeTmpDir(tmp);
  }
});

// ---------- T-52-12 不变量 + 规范/文档/证据 ----------
t('T-52-12/invariants-docs-evidence', '不变量：API 1.0/21 方法/13 字段信封/104 错误码不变；0.4 规范/S-09/17 号设计书/ADR-0028/HOST-API §3.6/MCP/Workbench/ROADMAP/DEC-20/VERSIONING/RELEASE-NOTES/证据在位；卷 B 逐字内嵌 v0.3（标记唯一 + 块与 v0.3 全文逐字相等 + 无重复前置块）', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法数应保持 21（0 新方法）');
  const host = host04();
  const ws = open04(host);
  const tr = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1, limit: 1 });
  assert.deepStrictEqual(Object.keys(tr).sort(), ENV_KEYS, '成功信封恰 13 字段');
  const err = host.invoke('table.read', { workspaceId: ws, name: 'Hand' });
  assert.ok(!err.ok && err.code === 'E_ARG_MISSING');
  assert.deepStrictEqual(Object.keys(err).sort(), ENV_KEYS, '错误信封恰 13 字段');
  // 只读（含谓词过滤）不改 revision
  host.invoke('query.run', { workspaceId: ws, query: Q_HAND, viewer: 1 });
  host.invoke('analyze.prove', { workspaceId: ws, relation: 'Hand', tuple: [1, 101], viewer: 1 });
  host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand', viewer: 1 });
  assert.strictEqual(host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1 }).revision, 0);
  assert.strictEqual(host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1 }).data.revision, 0);

  // 0 新错误码 / ADR 索引
  const errorDoc = read('docs/ERROR-CODES.md');
  const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行，实际 ${codeRows}`);
  const adrReadme = read('docs/adr/README.md');
  assert.ok(adrReadme.includes('0028') && adrReadme.includes('Accepted'), 'ADR 索引应登记 0028 Accepted');

  // 规范 v0.4
  const spec04 = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const kw of ['SPEC-VERSION: 0.4', 'S-09', 'VISIBLE WHEN', 'VIEWER', 'CHALK-SPEC-v0.3.md', 'RM-55']) {
    assert.ok(spec04.includes(kw), `CHALK-SPEC-v0.4.md 应含 ${kw}`);
  }
  // 卷 B · v0.3 逐字内嵌：标记各恰 1 处且成对；块内文本与 CHALK-SPEC-v0.3.md 全文逐字相等；
  // v0.4 自身前置块（标题 / 卷 A / 卷 B 标题）各只出现 1 次（不得复制进卷 B）。
  {
    const countOf = (s, sub) => s.split(sub).length - 1;
    const BEGIN_V03 = '<!-- BEGIN SPEC-V0.3 VERBATIM -->';
    const END_V03 = '<!-- END SPEC-V0.3 VERBATIM -->';
    const norm = (s) => s.replace(/\r\n/g, '\n');
    const spec03 = norm(read('docs/spec/CHALK-SPEC-v0.3.md'));
    const spec04n = norm(spec04);
    assert.strictEqual(countOf(spec04n, BEGIN_V03), 1, 'v0.4 卷 B：BEGIN SPEC-V0.3 VERBATIM 应恰 1 处');
    assert.strictEqual(countOf(spec04n, END_V03), 1, 'v0.4 卷 B：END SPEC-V0.3 VERBATIM 应恰 1 处');
    const bIdx = spec04n.indexOf(BEGIN_V03 + '\n');
    const eIdx = spec04n.indexOf('\n' + END_V03, bIdx);
    assert.ok(bIdx >= 0 && eIdx > bIdx, 'v0.4 卷 B：BEGIN 与 END 应成对且顺序正确');
    const block03 = spec04n.slice(bIdx + BEGIN_V03.length + 1, eIdx + 1);
    assert.strictEqual(block03, spec03, 'v0.4 卷 B 块内文本应与 CHALK-SPEC-v0.3.md 全文逐字相等');
    assert.strictEqual(countOf(spec04n, '# CHALK 语言与运行时规范 v0.4'), 1, 'v0.4 标题应只出现 1 次（卷 B 内不得复制前置块）');
    assert.strictEqual(countOf(spec04n, '# 卷 A · 0.4 增补条款'), 1, 'v0.4 卷 A 标题应只出现 1 次');
    assert.strictEqual(countOf(spec04n, '# 卷 B · v0.3 规范全文'), 1, '卷 B 标题应只出现 1 次');
  }
  // 17 号设计书 / ADR-0028
  const doc17 = read('docs/0.2/17-R5-VISIBILITY-LANG.md');
  for (const kw of ['RM-55', 'H2', 'VISIBLE WHEN', 'VIEWER', 'E_ARG_MISSING', 'T-52-01', 'T-52-12', 'S-09']) {
    assert.ok(doc17.includes(kw), `17 号设计书应含 ${kw}`);
  }
  const adr28 = read('docs/adr/0028-r5-visibility-lang-predicate.md');
  for (const kw of ['Accepted', 'VISIBLE WHEN', 'VIEWER', 'RM-55', 'H2', '0.4']) {
    assert.ok(adr28.includes(kw), `ADR-0028 应含 ${kw}`);
  }
  const hostApi = read('docs/HOST-API-V1.md');
  for (const kw of ['### 3.6', 'VISIBLE WHEN', 'VIEWER', 'actor']) {
    assert.ok(hostApi.includes(kw), `HOST-API-V1.md 应含 ${kw}`);
  }
  const mcpDoc = read('docs/MCP-INTEGRATION.md');
  assert.ok(mcpDoc.includes('CHALK_LANG') && mcpDoc.includes('0.4') && mcpDoc.includes('CHALK_VIEWER'), 'MCP-INTEGRATION 应记 CHALK_LANG=0.4 与 CHALK_VIEWER');
  const wbDoc = read('docs/WORKBENCH-MANUAL.md');
  assert.ok(wbDoc.includes('--lang') && wbDoc.includes('0.4') && wbDoc.includes('--viewer'), 'WORKBENCH-MANUAL 应记 --lang 0.4');

  const roadmap = read('docs/0.2/10-ROADMAP.md');
  assert.ok(roadmap.includes('RM-55') && roadmap.includes('T-52') && roadmap.includes('R5 进展'), '10-ROADMAP 应记 RM-55/T-52/R5 进展');
  const decisions = read('docs/0.2/11-DECISIONS.md');
  assert.ok(decisions.includes('DEC-20') && decisions.includes('RM-55') && decisions.includes('R5-2'), '11-DECISIONS 应记 DEC-20/R5-2');
  const readme = read('README.md');
  assert.ok(readme.includes('R5-2') && readme.includes('RM-55'), '根 README 应记 R5-2/RM-55');
  const docsReadme = read('docs/README.md');
  assert.ok(docsReadme.includes('17-R5-VISIBILITY-LANG.md') && docsReadme.includes('CHALK-SPEC-v0.4.md'), 'docs/README 应链接 17 号与 v0.4 规范');
  const r02 = read('docs/0.2/README.md');
  assert.ok(r02.includes('RM-55') && r02.includes('17-R5-VISIBILITY-LANG.md'), 'docs/0.2/README 应记 RM-55/17 号');
  const goals = read('docs/CHALK-0.2-GOALS.md');
  assert.ok(goals.includes('RM-55') || goals.includes('R5-2'), 'GOALS 应记 RM-55/R5-2');
  const versioning = read('docs/VERSIONING.md');
  assert.ok(versioning.includes('0.4') && versioning.includes('R5-2'), 'VERSIONING 应记 0.4 edition/R5-2');
  const release = read('docs/RELEASE-NOTES-v0.4.md');
  for (const kw of ['0.4', 'RM-55', 'VISIBLE WHEN']) {
    assert.ok(release.includes(kw), `RELEASE-NOTES-v0.4 应含 ${kw}`);
  }
  const tReadme = read('tests-r5/README.md');
  assert.ok(tReadme.includes('T-52-01') && tReadme.includes('T-52-12'), 'tests-r5/README 应列 T-52-01…12');

  // 证据
  const summary = JSON.parse(read('docs/0.2/data/r5/rm55-summary.json'));
  assert.strictEqual(summary.stage, 'R5-2');
  assert.strictEqual(summary.cases.total, 12);
  assert.strictEqual(summary.cases.passed, 12);
  assert.strictEqual(summary.cases.failed, 0);
  assert.deepStrictEqual(summary.cases.ids, Array.from({ length: 12 }, (_, i) => `T-52-${String(i + 1).padStart(2, '0')}`));
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/0.2/data/r5/rm55-suite.txt')), 'rm55-suite.txt 应在位');
  const r5Readme = read('docs/0.2/data/r5/README.md');
  assert.ok(r5Readme.includes('RM-55') && r5Readme.includes('rm55-summary.json') && r5Readme.includes('T-52'), 'data/r5/README 应记 RM-55/T-52');
});

async function run() {
  const results = [];
  for (const tc of TESTS) {
    try {
      lang.reset();
      await tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: e && e.message ? e.message : String(e) });
    } finally {
      lang.reset();
    }
  }
  return results;
}

module.exports = { run, TESTS };
