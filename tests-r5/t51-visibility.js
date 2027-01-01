'use strict';

// T-51 可见性宿主读时过滤（R5/RM-51，H1，DEC-07/DEC-19）——T-51-01…15
// 覆盖：策略/视角校验、fail-closed 门槛、table.read/query.run/analyze.prove/objects.describe、
//       save.save/inspect/verify/load/replay、CLI/MCP/Workbench 适配、幂等/游标/信封不变、文档与证据同步。

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const {
  ROOT, toRel, makeTmpDir, removeTmpDir, copyVisibilityFixtures, runCli, runMcp, toolEnvelope, httpJson,
} = require('./lib/harness');
const { createHost, API_VERSION, METHODS, loadVisibilityPolicyFile } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { createWorkbenchServer } = require(path.join(ROOT, 'workbench', 'server.js'));
const { checksumOf } = require(path.join(ROOT, 'src', 'core', 'canonical.js'));

const FIX_REL = 'tests-r5/fixtures/visibility';
const SYS = `${FIX_REL}/hidden.chalk`;
const CONTENT = `${FIX_REL}/content.chalkc`;
const POLICY = { tables: { Hand: 'owner', Deck: 'holder' } };
const ENV_KEYS = ['ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
  'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion'].sort();
const Q_HAND = 'SELECT h.owner AS owner, h.card AS card FROM Hand AS h ORDER BY h.card ASC';

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

// 默认语言版本自 2027-01-01 起为 0.4；本套件（R5-1 H1）按 0.1 语义编写，显式固定 0.1。
function makeHost(opts) {
  return createHost(Object.assign({ rootDir: ROOT, lang: '0.1' }, opts || {}));
}

function openWs(host) {
  const env = host.invoke('workspace.open', { systemPaths: [SYS], contentPaths: [CONTENT] });
  assert.ok(env.ok, `workspace.open 失败: ${env.code} ${env.message}`);
  return env.data.workspaceId;
}

function rowsOf(env, label) {
  assert.ok(env.ok, `${label || 'call'} 应成功: ${env.code || ''} ${env.message || ''}`);
  return env.data.rows;
}

function makeSave(host, ws, relPath, reqId, extra) {
  const input = Object.assign({ workspaceId: ws, expectedRevision: 0, requestId: reqId, savePath: relPath }, extra || {});
  const env = host.invoke('save.save', input);
  assert.ok(env.ok, `save.save 失败: ${env.code} ${env.message}`);
  return env;
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-51-01 策略与视角校验 ----------
t('T-51-01/policy-validation', '策略/视角形状校验：非法策略与未配策略的 viewer 均 E_ARG_TYPE；未知表/未知列/指向视图 E_ARG_TYPE（fail-closed）；策略文件越界 E_HOST_PATH_OUTSIDE_WORKSPACE', () => {
  const badPolicies = [
    'x', [], { tables: null }, { tables: [] }, { tables: {} },
    { tables: { Hand: '' } }, { tables: { Hand: 7 } }, { tables: { Hand: 'owner' }, extra: 1 },
  ];
  for (const p of badPolicies) {
    assert.throws(() => makeHost({ visibility: p }), (e) => e && e.code === 'E_ARG_TYPE',
      `非法策略应 E_ARG_TYPE: ${JSON.stringify(p)}`);
  }
  assert.throws(() => makeHost({ viewer: 1 }), (e) => e && e.code === 'E_ARG_TYPE', '无策略时 viewer 选项应 E_ARG_TYPE');
  for (const v of [null, '', {}, [], NaN]) {
    assert.throws(() => makeHost({ visibility: { tables: { Hand: 'owner' } }, viewer: v }),
      (e) => e && e.code === 'E_ARG_TYPE', `非法 viewer 选项应 E_ARG_TYPE: ${String(v)}`);
  }
  for (const v of [1, 0, 'A', true, '*']) {
    const h = makeHost({ visibility: { tables: { Hand: 'owner' } }, viewer: v });
    assert.strictEqual(h.viewer, v, `合法 viewer 标量应接受: ${String(v)}`);
  }

  // 未配策略：逐调用 viewer 不可用（不静默忽略）
  let host = makeHost({});
  let ws = openWs(host);
  let env = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1 });
  assert.ok(!env.ok && env.code === 'E_ARG_TYPE' && env.phase === 'host', '无策略传 viewer 应 E_ARG_TYPE(host)');
  assert.strictEqual(rowsOf(host.invoke('table.read', { workspaceId: ws, name: 'Hand' })).length, 4, '无策略读全量不变');

  // 策略列不存在：成员视角与裁判视角都暴露配置错误（fail-closed）
  host = makeHost({ visibility: { tables: { Hand: 'nope' } } });
  ws = openWs(host);
  for (const v of [1, '*']) {
    env = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: v });
    assert.ok(!env.ok && env.code === 'E_ARG_TYPE' && /可见性策略列不存在/.test(env.message),
      `未知归属列应 E_ARG_TYPE: viewer=${v} ${env.code} ${env.message}`);
  }
  // 策略指向视图/规则：拒绝（只能指向表）
  for (const name of ['AllHands', 'Owned']) {
    host = makeHost({ visibility: { tables: { [name]: 'owner' } } });
    ws = openWs(host);
    env = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1 });
    assert.ok(!env.ok && env.code === 'E_ARG_TYPE' && /只能指向表/.test(env.message),
      `策略指向 ${name} 应 E_ARG_TYPE: ${env.code} ${env.message}`);
  }
  // P0-2：不存在的表 fail-closed（成员与裁判视角均拒，避免拼错表名让策略静默失效）
  for (const v of [1, '*']) {
    host = makeHost({ visibility: { tables: { Ghost: 'x', Hand: 'owner' } }, viewer: v });
    ws = openWs(host);
    env = host.invoke('table.read', { workspaceId: ws, name: 'Hand' });
    assert.ok(!env.ok && env.code === 'E_ARG_TYPE' && /可见性策略表不存在: Ghost/.test(env.message),
      `未知表名应 E_ARG_TYPE: viewer=${v} ${env.code} ${env.message}`);
  }
  // 有效表名照常过滤
  host = makeHost({ visibility: { tables: { Hand: 'owner' } }, viewer: 1 });
  ws = openWs(host);
  assert.deepStrictEqual(rowsOf(host.invoke('table.read', { workspaceId: ws, name: 'Hand' })), [[1, 101], [1, 102]]);

  // P0-1：策略文件与模型路径同口径做 rootDir 词法 + realpath 越界校验
  const tmp = makeTmpDir('t51-01');
  try {
    const rootDir = path.join(tmp.abs, 'work');
    fs.mkdirSync(rootDir);
    const outside = path.join(tmp.abs, 'outside.json');
    fs.writeFileSync(outside, '{"tables":{"Hand":"owner","SECRET":"x"}}\n', 'utf8');
    for (const p of ['../outside.json', outside]) {
      assert.throws(() => loadVisibilityPolicyFile(rootDir, p),
        (e) => e && e.code === 'E_HOST_PATH_OUTSIDE_WORKSPACE' && !/SECRET/.test(String(e.message)),
        `策略文件越界应 E_HOST_PATH_OUTSIDE_WORKSPACE 且不回显内容: ${p}`);
    }
    const inside = path.join(rootDir, 'policy.json');
    fs.copyFileSync(outside, inside);
    assert.deepStrictEqual(loadVisibilityPolicyFile(rootDir, 'policy.json'), { tables: { Hand: 'owner', SECRET: 'x' } });
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-02 fail-closed 门槛与固定视角 ----------
t('T-51-02/fail-closed-gates', '配置策略后受约束读出口缺视角一律 E_ARG_MISSING；未配策略行为不变；固定视角不可逐调用覆盖', () => {
  const tmp = makeTmpDir('t51-02');
  try {
    const saveRel = `${tmp.rel}/s.json`;
    const noPolicy = makeHost({});
    const npWs = openWs(noPolicy);
    makeSave(noPolicy, npWs, saveRel, 'np-save');

    const host = makeHost({ visibility: POLICY });
    const ws = openWs(host);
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
        `${m} 缺视角应 E_ARG_MISSING(host): ${env.code} ${env.phase} ${env.message}`);
      assert.notStrictEqual(env.code, 'E_INTERNAL', `${m} 不应落入 E_INTERNAL`);
    }

    // 未配策略时同样调用全部成功（行为与 R4 及以前一致）
    assert.strictEqual(rowsOf(noPolicy.invoke('table.read', { workspaceId: npWs, name: 'Hand' })).length, 4);
    assert.strictEqual(rowsOf(noPolicy.invoke('query.run', { workspaceId: npWs, query: Q_HAND })).length, 4);
    assert.strictEqual(noPolicy.invoke('analyze.prove', { workspaceId: npWs, relation: 'Hand', tuple: [2, 201] }).data.proven, true);
    assert.ok(noPolicy.invoke('objects.describe', { workspaceId: npWs, kind: 'save-table', name: 'Hand' }).ok);
    assert.strictEqual(noPolicy.invoke('save.inspect', { workspaceId: npWs, savePath: saveRel }).data.tables.Hand, 4);
    assert.strictEqual(noPolicy.invoke('save.verify', { workspaceId: npWs, savePath: saveRel }).data.valid, true);
    assert.ok(noPolicy.invoke('save.load', { workspaceId: npWs, savePath: saveRel, expectedRevision: 0, requestId: 'np-ld' }).ok);

    // 非法 viewer 标量（策略已配、未锁定）
    for (const v of [null, {}, [], '', NaN]) {
      const env = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: v });
      assert.ok(!env.ok && env.code === 'E_ARG_TYPE', `非法 viewer 应 E_ARG_TYPE: ${String(v)}`);
    }

    // 固定视角：默认生效、同值可传、不同值不可覆盖（含 '*'）
    const locked = makeHost({ visibility: POLICY, viewer: 1 });
    const lws = openWs(locked);
    assert.deepStrictEqual(rowsOf(locked.invoke('table.read', { workspaceId: lws, name: 'Hand' })), [[1, 101], [1, 102]]);
    assert.deepStrictEqual(rowsOf(locked.invoke('table.read', { workspaceId: lws, name: 'Hand', viewer: 1 })), [[1, 101], [1, 102]]);
    for (const v of [2, '*', 'A', 0, true]) {
      const env = locked.invoke('table.read', { workspaceId: lws, name: 'Hand', viewer: v });
      assert.ok(!env.ok && env.code === 'E_ARG_TYPE' && /固定视角/.test(env.message),
        `固定视角不可被 ${String(v)} 覆盖: ${env.code} ${env.message}`);
    }
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-03 table.read 过滤、视图/规则、分页、信封 ----------
t('T-51-03/table-read', 'table.read：存档表/静态表按归属列过滤，视图与规则派生同视角；裁判全量；分页/过滤/投影/信封不变', () => {
  const host = makeHost({ visibility: POLICY });
  const ws = openWs(host);
  const tr = (name, viewer, extra) => host.invoke('table.read', Object.assign({ workspaceId: ws, name, viewer }, extra || {}));

  const h1 = tr('Hand', 1);
  assert.deepStrictEqual(rowsOf(h1), [[1, 101], [1, 102]]);
  assert.strictEqual(h1.data.total, 2);
  assert.strictEqual(h1.data.rowCount, 2);
  assert.ok(!JSON.stringify(h1).includes('201') && !JSON.stringify(h1).includes('202'), '玩家 1 视角不得出现他人手牌');
  assert.deepStrictEqual(rowsOf(tr('Hand', 2)), [[2, 201], [2, 202]]);
  assert.strictEqual(tr('Hand', '*').data.total, 4);
  const none = tr('Hand', 99);
  assert.deepStrictEqual(none.data.rows, []);
  assert.strictEqual(none.data.total, 0);

  // 静态表按归属列过滤；未列入策略的表（Player）不受影响
  assert.deepStrictEqual(rowsOf(tr('Deck', 1)), [[1, 901, 1]]);
  assert.deepStrictEqual(rowsOf(tr('Deck', 2)), [[2, 902, 2]]);
  assert.strictEqual(tr('Deck', '*').data.total, 3);
  assert.strictEqual(tr('Player', 1).data.total, 2, '未受控表 Player 仍全量');

  // 视图与规则派生：在视角快照上求值
  assert.deepStrictEqual(rowsOf(tr('AllHands', 1)), [[1, 101], [1, 102]]);
  assert.deepStrictEqual(rowsOf(tr('AllHands', 2)), [[2, 201], [2, 202]]);
  assert.strictEqual(tr('AllHands', '*').data.total, 4);
  assert.deepStrictEqual(rowsOf(tr('Owned', 1)), [[1, 101], [1, 102]]);
  assert.strictEqual(tr('Owned', '*').data.total, 4);

  // filter / orderBy / projection 仍在此视角结果上工作
  const proj = tr('Hand', 1, {
    columns: ['card'], orderBy: [{ column: 'card', dir: 'desc' }],
    filter: { column: 'card', op: '>=', value: 101 },
  });
  assert.deepStrictEqual(rowsOf(proj), [[102], [101]]);

  // 分页：total/rowCount/truncated/nextCursor 按视角结果集
  const p1 = tr('Hand', 1, { limit: 1 });
  assert.ok(p1.truncated === true && typeof p1.nextCursor === 'string' && p1.nextCursor.length > 0);
  assert.strictEqual(p1.data.total, 2);
  assert.deepStrictEqual(p1.data.rows, [[1, 101]]);
  const p2 = host.invoke('table.read', { workspaceId: ws, name: 'Hand', viewer: 1, limit: 1, cursor: p1.nextCursor });
  assert.ok(p2.ok && p2.truncated === false && p2.nextCursor === null);
  assert.deepStrictEqual(p2.data.rows, [[1, 102]]);
  assert.strictEqual(p2.data.total, 2);

  // 信封 13 字段
  assert.deepStrictEqual(Object.keys(p1).sort(), ENV_KEYS, 'table.read 成功信封应恰有 13 字段');
  assert.strictEqual(p1.apiVersion, '1.0');
  // 未知表错误语义不变
  const missing = host.invoke('table.read', { workspaceId: ws, name: 'NoSuch', viewer: 1 });
  assert.ok(!missing.ok && missing.code === 'E_SEM_UNDEFINED');
});

// ---------- T-51-04 query.run 过滤（聚合/连接/视图/规则/静态表） ----------
t('T-51-04/query-run', 'query.run：查询在视角快照上求值（行/聚合/连接/视图/规则/静态表均只基于可见行）；裁判全量', () => {
  const host = makeHost({ visibility: POLICY });
  const ws = openWs(host);
  const q = (sql, viewer) => host.invoke('query.run', Object.assign({ workspaceId: ws, query: sql }, viewer === undefined ? {} : { viewer }));

  const v1 = q(Q_HAND, 1);
  assert.deepStrictEqual(rowsOf(v1), [[1, 101], [1, 102]]);
  assert.ok(!JSON.stringify(v1).includes('201') && !JSON.stringify(v1).includes('202'), '玩家 1 查询结果不得含他人手牌');
  assert.deepStrictEqual(rowsOf(q(Q_HAND, 2)), [[2, 201], [2, 202]]);
  assert.strictEqual(rowsOf(q(Q_HAND, '*')).length, 4);

  // 聚合按可见行计算（不泄露他人行数）
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Hand AS h', 1), 'count v1'), [[2]]);
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Hand AS h', 2), 'count v2'), [[2]]);
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Hand AS h', '*'), 'count *'), [[4]]);

  // 连接：未受控表 Player × 受控表 Hand
  const joinSql = 'SELECT p.name AS name, h.card AS card FROM Hand AS h JOIN Player AS p ON p.id = h.owner ORDER BY h.card ASC';
  assert.deepStrictEqual(rowsOf(q(joinSql, 1)), [['A', 101], ['A', 102]]);
  assert.deepStrictEqual(rowsOf(q(joinSql, 2)), [['B', 201], ['B', 202]]);
  assert.strictEqual(rowsOf(q(joinSql, '*')).length, 4);

  // 视图与规则关系作为查询源
  assert.deepStrictEqual(rowsOf(q('SELECT h.owner AS owner, h.card AS card FROM AllHands AS h ORDER BY h.card ASC', 1)), [[1, 101], [1, 102]]);
  assert.deepStrictEqual(rowsOf(q('SELECT o.owner AS owner, o.card AS card FROM Owned AS o ORDER BY o.card ASC', 2)), [[2, 201], [2, 202]]);

  // 静态受控表 Deck
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Deck AS d', 1)), [[1]]);
  assert.deepStrictEqual(rowsOf(q('SELECT COUNT(*) AS n FROM Deck AS d', '*')), [[3]]);

  // 缺视角 → E_ARG_MISSING
  const miss = q(Q_HAND);
  assert.ok(!miss.ok && miss.code === 'E_ARG_MISSING');
  // 非法查询仍按既有错误语义（不因可见性改变）
  const bad = q('SELECT FROM', 1);
  assert.ok(!bad.ok && /^E_(PARSE|SEM)_/.test(bad.code), `非法查询应保留既有错误码: ${bad.code}`);
});

// ---------- T-51-05 analyze.prove 在视角快照上证明 ----------
t('T-51-05/analyze-prove', 'analyze.prove：隐藏元组不可证；可见元组/视图/规则可证；裁判全量；证明载荷不含他人行值', () => {
  const host = makeHost({ visibility: POLICY });
  const ws = openWs(host);
  const prove = (relation, tuple, viewer) => host.invoke('analyze.prove', { workspaceId: ws, relation, tuple, viewer });

  const own = prove('Hand', [1, 101], 1);
  assert.ok(own.ok && own.data.proven === true, '玩家 1 证明自己的手牌应成功');
  const hidden = prove('Hand', [2, 201], 1);
  assert.ok(hidden.ok && hidden.data.proven === false, '玩家 1 不得证明他人手牌');
  assert.strictEqual(hidden.data.proof, null);
  assert.strictEqual(hidden.data.nodes, 0);
  // 回显的 tuple 是调用方自己传入的查询参数；证明载荷本身必须为空且不得带出他人行值
  const hiddenRest = Object.assign({}, hidden.data);
  delete hiddenRest.tuple;
  const hiddenText = JSON.stringify(hiddenRest);
  assert.ok(!hiddenText.includes('201') && !hiddenText.includes('202'), '隐藏元组证明载荷不得回显他人行值');
  const ownProofText = JSON.stringify(own.data.proof);
  assert.ok(!ownProofText.includes('201') && !ownProofText.includes('202'), '可见元组证明载荷不得夹带他人行值');

  assert.strictEqual(prove('Hand', [2, 201], 2).data.proven, true);
  assert.strictEqual(prove('Hand', [1, 101], 2).data.proven, false);
  for (const tuple of [[1, 101], [2, 201]]) {
    assert.strictEqual(prove('Hand', tuple, '*').data.proven, true, `裁判应可证明全部现有手牌 ${tuple}`);
  }

  // 视图 / 规则派生关系
  assert.strictEqual(prove('AllHands', [1, 101], 1).data.proven, true);
  assert.strictEqual(prove('AllHands', [2, 201], 1).data.proven, false);
  assert.strictEqual(prove('AllHands', [2, 201], 2).data.proven, true);
  assert.strictEqual(prove('Owned', [1, 102], 1).data.proven, true);
  assert.strictEqual(prove('Owned', [2, 201], 1).data.proven, false);
  assert.strictEqual(prove('Owned', [2, 201], '*').data.proven, true);

  // 缺视角 → E_ARG_MISSING
  const miss = host.invoke('analyze.prove', { workspaceId: ws, relation: 'Hand', tuple: [1, 101] });
  assert.ok(!miss.ok && miss.code === 'E_ARG_MISSING');
  // 元数/未定义关系错误语义不变
  assert.ok(!prove('Hand', [1], 1).ok && prove('Hand', [1], 1).code === 'E_ARG_TYPE');
  assert.ok(!prove('Nope', [1], 1).ok && prove('Nope', [1], 1).code === 'E_SEM_UNDEFINED');
});

// ---------- T-51-06 objects.describe 门槛 ----------
t('T-51-06/objects-describe', 'objects.describe：配策略后要求视角；元数据不因视角改写且不含行值；objects.list/validate 不受视角门槛影响', () => {
  const host = makeHost({ visibility: POLICY });
  const ws = openWs(host);
  const miss = host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand' });
  assert.ok(!miss.ok && miss.code === 'E_ARG_MISSING');

  const d1 = host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand', viewer: 1 });
  const dStar = host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand', viewer: '*' });
  assert.ok(d1.ok && dStar.ok);
  assert.deepStrictEqual(d1.data, dStar.data, '元数据出口无行数据可裁剪，视角间应一致');
  assert.deepStrictEqual(d1.data.keys, ['owner', 'card']);
  const text = JSON.stringify(d1);
  assert.ok(!text.includes('101') && !text.includes('201'), '对象描述不得含行值');

  // objects.list / workspace.validate 为静态元数据出口，不要求视角
  assert.ok(host.invoke('objects.list', { workspaceId: ws }).ok);
  const val = host.invoke('workspace.validate', { systemPaths: [SYS], contentPaths: [CONTENT] });
  assert.ok(val.ok && val.data.valid === true);

  const unk = host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Nope', viewer: 1 });
  assert.ok(!unk.ok && unk.code === 'E_SEM_UNDEFINED');
});

// ---------- T-51-07 save.save 写全量（存档不裁剪） ----------
t('T-51-07/save-save-full', 'save.save：写出口不受视角门槛限制，带视角也写全量存档（不裁剪）；幂等重试与锁定视角校验不变', () => {
  const tmp = makeTmpDir('t51-07');
  try {
    const host = makeHost({ visibility: POLICY });
    const ws = openWs(host);
    const rel = `${tmp.rel}/full.json`;
    const sv1 = host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'sv1', savePath: rel, viewer: 1 });
    assert.ok(sv1.ok, `save.save 带视角应成功: ${sv1.code} ${sv1.message}`);
    const obj = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.strictEqual(obj.tables.Hand.length, 4, '存档必须全量（含玩家 1 不可见的行）');
    assert.ok(JSON.stringify(obj.tables.Hand).includes('201') && JSON.stringify(obj.tables.Hand).includes('202'));

    // 幂等重试：同 requestId 同参数返回同一信封
    const sv1b = host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'sv1', savePath: rel, viewer: 1 });
    assert.deepStrictEqual(sv1b, sv1, '同 requestId 重试应返回缓存信封');

    // 不传 viewer 也可写（写出口不要求视角）
    const rel2 = `${tmp.rel}/full2.json`;
    const sv2 = host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'sv2', savePath: rel2 });
    assert.ok(sv2.ok);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, rel2), 'utf8')).tables.Hand.length, 4);

    // 裁判视角同样全量
    const rel3 = `${tmp.rel}/full3.json`;
    const sv3 = host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'sv3', savePath: rel3, viewer: '*' });
    assert.ok(sv3.ok);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, rel3), 'utf8')).tables.Hand.length, 4);

    // 固定视角宿主：save.save 带不同 viewer 仍被拒绝（不可借写出口绕视角）
    const locked = makeHost({ visibility: POLICY, viewer: 1 });
    const lws = openWs(locked);
    const bad = locked.invoke('save.save', { workspaceId: lws, expectedRevision: 0, requestId: 'svx', savePath: `${tmp.rel}/x.json`, viewer: 2 });
    assert.ok(!bad.ok && bad.code === 'E_ARG_TYPE' && /固定视角/.test(bad.message));
    const okNoViewer = locked.invoke('save.save', { workspaceId: lws, expectedRevision: 0, requestId: 'svy', savePath: `${tmp.rel}/y.json` });
    assert.ok(okNoViewer.ok, '固定视角宿主 save.save 不传 viewer 应成功');
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, `${tmp.rel}/y.json`), 'utf8')).tables.Hand.length, 4);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-08 save.inspect / save.load 计数按视角过滤 ----------
t('T-51-08/save-inspect-load', 'save.inspect/save.load：tables 计数按视角过滤；运行时仍全量；load 缓存指纹含视角（跨视角复用 requestId → E_HOST_DUPLICATE_REQUEST）', () => {
  const tmp = makeTmpDir('t51-08');
  try {
    const saveRel = `${tmp.rel}/s.json`;
    const h0 = makeHost({ visibility: POLICY });
    const w0 = openWs(h0);
    makeSave(h0, w0, saveRel, 's0');

    // inspect
    const i1 = h0.invoke('save.inspect', { workspaceId: w0, savePath: saveRel, viewer: 1 });
    assert.ok(i1.ok && i1.data.tables.Hand === 2, `玩家 1 inspect 计数应为 2: ${JSON.stringify(i1.data.tables)}`);
    assert.strictEqual(h0.invoke('save.inspect', { workspaceId: w0, savePath: saveRel, viewer: 2 }).data.tables.Hand, 2);
    const iStar = h0.invoke('save.inspect', { workspaceId: w0, savePath: saveRel, viewer: '*' });
    assert.strictEqual(iStar.data.tables.Hand, 4);
    assert.strictEqual(iStar.data.format, 'chalk-save');
    assert.strictEqual(iStar.data.languageVersion, '0.9-r1');
    assert.strictEqual(iStar.data.revision, 0);
    const fileObj = JSON.parse(fs.readFileSync(path.join(ROOT, saveRel), 'utf8'));
    assert.strictEqual(iStar.data.checksum, fileObj.checksum, '其余元数据不变');
    assert.ok(!h0.invoke('save.inspect', { workspaceId: w0, savePath: saveRel }).ok, 'inspect 缺视角应失败');

    // load：返回计数按视角；运行时仍全量
    const h1 = makeHost({ visibility: POLICY });
    const w1 = openWs(h1);
    const ld1 = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 1 });
    assert.ok(ld1.ok, `load 失败: ${ld1.code} ${ld1.message}`);
    assert.strictEqual(ld1.data.summary.tables.Hand, 2);
    assert.deepStrictEqual(rowsOf(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: 1 })), [[1, 101], [1, 102]]);
    assert.strictEqual(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: '*' }).data.total, 4, '载入后运行时仍全量');
    assert.strictEqual(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: 2 }).data.total, 2);

    // 幂等重试（同 viewer）返回缓存；同 requestId 换视角 → E_HOST_DUPLICATE_REQUEST
    const ld1b = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 1 });
    assert.ok(ld1b.ok);
    assert.deepStrictEqual(ld1b.data, ld1.data);
    const dup = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 2 });
    assert.ok(!dup.ok && dup.code === 'E_HOST_DUPLICATE_REQUEST', `跨视角复用 requestId 应拒绝: ${dup.code}`);

    // 裁判视角 load 计数全量
    const h2 = makeHost({ visibility: POLICY });
    const w2 = openWs(h2);
    const ldStar = h2.invoke('save.load', { workspaceId: w2, savePath: saveRel, expectedRevision: 0, requestId: 'ld2', viewer: '*' });
    assert.ok(ldStar.ok && ldStar.data.summary.tables.Hand === 4);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-09 save.verify 完整性全量、诊断细节按视角隐去 ----------
t('T-51-09/save-verify-redact', 'save.verify：完整性在完整存档上判定；非裁判视角隐去诊断细节（code 保留）；裁判可见原始消息', () => {
  const tmp = makeTmpDir('t51-09');
  try {
    const host = makeHost({ visibility: POLICY });
    const ws = openWs(host);
    const saveRel = `${tmp.rel}/good.json`;
    makeSave(host, ws, saveRel, 's0');
    const abs = path.join(ROOT, saveRel);

    // 有效存档
    const good1 = host.invoke('save.verify', { workspaceId: ws, savePath: saveRel, viewer: 1 });
    assert.ok(good1.ok && good1.data.valid === true && good1.data.checksumOk === true && good1.data.diagnostics.length === 0);

    // 构造「校验和正确但契约错误」的存档：把玩家 2 的一张手牌改成重复主键（消息含隐藏值 201）
    const obj = JSON.parse(fs.readFileSync(abs, 'utf8'));
    obj.tables.Hand = obj.tables.Hand.map((r) => (r[0] === 2 && r[1] === 202 ? [2, 201] : r.slice()));
    delete obj.checksum;
    obj.checksum = checksumOf(obj);
    const badRel = `${tmp.rel}/bad-dupe.json`;
    fs.writeFileSync(path.join(ROOT, badRel), JSON.stringify(obj) + '\n', 'utf8');

    const v1 = host.invoke('save.verify', { workspaceId: ws, savePath: badRel, viewer: 1 });
    assert.ok(v1.ok, 'verify 不合法存档仍 ok:true');
    assert.strictEqual(v1.data.valid, false);
    assert.strictEqual(v1.data.checksumOk, true);
    assert.strictEqual(v1.data.contractOk, false);
    assert.strictEqual(v1.data.diagnostics.length, 1);
    assert.strictEqual(v1.data.diagnostics[0].code, 'E_SAVE_CONTRACT');
    assert.strictEqual(v1.data.diagnostics[0].message, '存档校验未通过（细节仅裁判视角可见）');
    assert.ok(!JSON.stringify(v1).includes('201') && !JSON.stringify(v1).includes('主键重复'), '玩家视角不得泄露隐藏键值/细节');

    const vStar = host.invoke('save.verify', { workspaceId: ws, savePath: badRel, viewer: '*' });
    assert.ok(vStar.ok && vStar.data.valid === false);
    assert.strictEqual(vStar.data.diagnostics[0].code, 'E_SAVE_CONTRACT');
    assert.ok(/主键重复/.test(vStar.data.diagnostics[0].message) && /201/.test(vStar.data.diagnostics[0].message),
      `裁判视角应保留原始诊断细节: ${vStar.data.diagnostics[0].message}`);

    // 校验和不匹配：玩家视角消息同样隐去，裁判可见原文
    const badCs = JSON.parse(fs.readFileSync(abs, 'utf8'));
    badCs.tables.Hand[0][1] = 999; // 不重算 checksum
    const csRel = `${tmp.rel}/bad-checksum.json`;
    fs.writeFileSync(path.join(ROOT, csRel), JSON.stringify(badCs) + '\n', 'utf8');
    const c1 = host.invoke('save.verify', { workspaceId: ws, savePath: csRel, viewer: 1 });
    assert.ok(c1.ok && c1.data.valid === false && c1.data.checksumOk === false);
    assert.strictEqual(c1.data.diagnostics[0].code, 'E_SAVE_CHECKSUM');
    assert.ok(!JSON.stringify(c1).includes('存档校验和不匹配'));
    const cStar = host.invoke('save.verify', { workspaceId: ws, savePath: csRel, viewer: '*' });
    assert.ok(/存档校验和不匹配/.test(cStar.data.diagnostics[0].message));

    // 缺视角 → E_ARG_MISSING
    assert.ok(!host.invoke('save.verify', { workspaceId: ws, savePath: saveRel }).ok);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-10 写命令 + 存档 + 重放（重放/存档仍全量） ----------
t('T-51-10/replay-full-archive', '写命令与重放：存档仍全量（带 viewer 保存也不裁剪）；重放输出无行数据且各视角一致；load 计数按视角', () => {
  const tmp = makeTmpDir('t51-10');
  try {
    const host = makeHost({ visibility: POLICY });
    const ws = openWs(host);
    const ex = host.invoke('command.execute', {
      workspaceId: ws, command: 'play', args: { owner: 1, card: 101 }, expectedRevision: 0, requestId: 'p1',
    });
    assert.ok(ex.ok, `写命令应成功（写路径不受视角门槛影响）: ${ex.code} ${ex.message}`);
    assert.strictEqual(ex.revision, 1);
    assert.ok(ex.data.result.diff.some((d) => d.table === 'Hand' && d.removed.length === 1), 'diff 应删去 (1,101)');

    const saveRel = `${tmp.rel}/r.json`;
    // 带 viewer:1 保存：存档仍全量（3 行）
    const sv = host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 's1', savePath: saveRel, viewer: 1 });
    assert.ok(sv.ok, `save.save 失败: ${sv.code} ${sv.message}`);
    const obj = JSON.parse(fs.readFileSync(path.join(ROOT, saveRel), 'utf8'));
    assert.strictEqual(obj.tables.Hand.length, 3, '存档应全量 3 行（(1,101) 已删，(2,201)/(2,202) 仍在）');

    // replay：输出仅表名清单/步骤/rng，不含行数据；各视角（含不传）结果一致
    const rp = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel });
    const rp1 = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel, viewer: 1 });
    const rpStar = host.invoke('save.replay', { workspaceId: ws, savePath: saveRel, viewer: '*' });
    assert.ok(rp.ok && rp1.ok && rpStar.ok);
    assert.strictEqual(rp.data.steps, 1);
    assert.strictEqual(rp.data.revision, 1);
    assert.deepStrictEqual(rp.data.tables, ['Hand']);
    assert.deepStrictEqual(rp1.data, rp.data, 'replay 输出不含行数据，视角间一致');
    assert.deepStrictEqual(rpStar.data, rp.data);
    assert.ok(!JSON.stringify(rp1).includes('201'), 'replay 输出不得含隐藏行值');

    // load 计数按视角（存档全量 3 行：玩家 1 可见 1 行，玩家 2 可见 2 行，裁判 3 行）
    const h1 = makeHost({ visibility: POLICY });
    const w1 = openWs(h1);
    const ld1 = h1.invoke('save.load', { workspaceId: w1, savePath: saveRel, expectedRevision: 0, requestId: 'ld1', viewer: 1 });
    assert.ok(ld1.ok && ld1.data.summary.tables.Hand === 1, `玩家 1 load 计数应为 1: ${JSON.stringify(ld1.data && ld1.data.summary)}`);
    assert.deepStrictEqual(rowsOf(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: 1 })), [[1, 102]]);
    assert.deepStrictEqual(rowsOf(h1.invoke('table.read', { workspaceId: w1, name: 'Hand', viewer: 2 })), [[2, 201], [2, 202]]);

    const h2 = makeHost({ visibility: POLICY });
    const w2 = openWs(h2);
    const ldStar = h2.invoke('save.load', { workspaceId: w2, savePath: saveRel, expectedRevision: 0, requestId: 'ld2', viewer: '*' });
    assert.ok(ldStar.ok && ldStar.data.summary.tables.Hand === 3);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-11 CLI 适配 ----------
t('T-51-11/cli-adapter', 'CLI：--visibility/--viewer 透传 Host 固定视角（query/table/objects/prove/save inspect）；缺一即报错；策略越界/未知表名 fail-closed；默认无策略行为不变', () => {
  const tmp = makeTmpDir('t51-11');
  try {
    copyVisibilityFixtures(tmp.abs);
    const base = ['--root', tmp.abs, '--system', 'hidden.chalk', '--content', 'content.chalkc', '--json'];
    const q = (extra) => runCli(['query'].concat(base, ['--query', Q_HAND], extra || []));
    const tbl = (extra) => runCli(['table'].concat(base, ['--name', 'Hand'], extra || []));

    const r1 = q(['--visibility', 'policy.json', '--viewer', '1']);
    assert.strictEqual(r1.status, 0, `CLI query viewer=1 应退出 0: ${r1.stderr || r1.stdout}`);
    assert.ok(r1.json && r1.json.ok === true);
    assert.deepStrictEqual(r1.json.data.rows, [[1, 101], [1, 102]]);
    assert.ok(!r1.stdout.includes('201') && !r1.stdout.includes('202'));

    const r2 = tbl(['--visibility', 'policy.json', '--viewer', '2']);
    assert.strictEqual(r2.status, 0);
    assert.deepStrictEqual(r2.json.data.rows, [[2, 201], [2, 202]]);
    const rStar = tbl(['--visibility', 'policy.json', '--viewer', '*']);
    assert.strictEqual(rStar.status, 0);
    assert.strictEqual(rStar.json.data.total, 4);

    // 字符串视角：owner 为 Int，'A' 无匹配 → 0 行（fail-closed）
    const rA = tbl(['--visibility', 'policy.json', '--viewer', 'A']);
    assert.strictEqual(rA.status, 0);
    assert.deepStrictEqual(rA.json.data.rows, []);

    // objects.describe / prove 同样走固定视角
    const desc = runCli(['objects'].concat(base, ['--name', 'Hand', '--kind', 'save-table', '--visibility', 'policy.json', '--viewer', '1']));
    assert.strictEqual(desc.status, 0, desc.stdout);
    assert.ok(desc.json.ok && desc.json.data.kind === 'save-table' && desc.json.data.name === 'Hand');
    const pr = runCli(['prove'].concat(base, ['--relation', 'Hand', '--tuple', '[2,201]', '--visibility', 'policy.json', '--viewer', '1']));
    assert.strictEqual(pr.status, 0, pr.stdout);
    assert.ok(pr.json.ok && pr.json.data.proven === false);

    // save / save inspect 计数按视角
    const sv = runCli(['save'].concat(base, ['--out', 'r5save.json', '--visibility', 'policy.json', '--viewer', '1']));
    assert.strictEqual(sv.status, 0, `CLI save 应退出 0: ${sv.stdout}${sv.stderr}`);
    assert.ok(sv.json.ok);
    const insp1 = runCli(['save', 'inspect'].concat(base, ['--save', 'r5save.json', '--visibility', 'policy.json', '--viewer', '1']));
    assert.strictEqual(insp1.status, 0, insp1.stdout);
    assert.strictEqual(insp1.json.data.tables.Hand, 2);
    const inspStar = runCli(['save', 'inspect'].concat(base, ['--save', 'r5save.json', '--visibility', 'policy.json', '--viewer', '*']));
    assert.strictEqual(inspStar.status, 0, inspStar.stdout);
    assert.strictEqual(inspStar.json.data.tables.Hand, 4);

    // 配对校验：缺 --viewer（E_ARG_MISSING，2027-01-01 S1-6 与规范 S-09-05 对齐）/ 缺 --visibility / 非法策略文件
    const noViewer = tbl(['--visibility', 'policy.json']);
    assert.strictEqual(noViewer.status, 1);
    assert.ok(noViewer.json && noViewer.json.ok === false && noViewer.json.code === 'E_ARG_MISSING'
      && /--viewer/.test(noViewer.json.message), `缺 --viewer 应 CLI 报 E_ARG_MISSING: ${noViewer.stdout}`);
    const noVis = tbl(['--viewer', '1', '--lang', '0.1']);
    assert.strictEqual(noVis.status, 1);
    assert.ok(noVis.json && noVis.json.code === 'E_ARG_TYPE' && /--visibility/.test(noVis.json.message));
    fs.writeFileSync(path.join(tmp.abs, 'bad.json'), '{"tables":{}}\n', 'utf8');
    const badPol = tbl(['--visibility', 'bad.json', '--viewer', '1']);
    assert.strictEqual(badPol.status, 1);
    assert.ok(badPol.json && badPol.json.code === 'E_ARG_TYPE' && /visibility/.test(badPol.json.message));
    fs.writeFileSync(path.join(tmp.abs, 'broken.json'), '{not json', 'utf8');
    const broken = tbl(['--visibility', 'broken.json', '--viewer', '1']);
    assert.strictEqual(broken.status, 1);
    assert.ok(broken.json && broken.json.code === 'E_ARG_TYPE' && /合法 JSON/.test(broken.json.message));

    // P0-1：策略文件越出 --root → E_HOST_PATH_OUTSIDE_WORKSPACE 且不回显文件内容
    const rootDir = path.join(tmp.abs, 'work');
    fs.mkdirSync(rootDir);
    for (const f of ['hidden.chalk', 'content.chalkc']) fs.copyFileSync(path.join(tmp.abs, f), path.join(rootDir, f));
    fs.writeFileSync(path.join(tmp.abs, 'outside.json'), '{"tables":{"Hand":"owner","SECRET":"x"}}\n', 'utf8');
    const outCli = runCli(['table', '--root', rootDir, '--system', 'hidden.chalk', '--content', 'content.chalkc',
      '--name', 'Hand', '--viewer', '1', '--visibility', '../outside.json', '--json']);
    assert.strictEqual(outCli.status, 1);
    assert.ok(outCli.json && outCli.json.ok === false && outCli.json.code === 'E_HOST_PATH_OUTSIDE_WORKSPACE',
      `CLI 策略越界应 E_HOST_PATH_OUTSIDE_WORKSPACE: ${outCli.stdout}`);
    assert.ok(!outCli.stdout.includes('SECRET'), 'CLI 越界报错不得回显文件内容');
    // P0-2：未知表名 → E_ARG_TYPE fail-closed（不返回全量）
    fs.writeFileSync(path.join(rootDir, 'ghost.json'), '{"tables":{"Ghost":"owner","Hand":"owner"}}\n', 'utf8');
    const ghostCli = runCli(['table', '--root', rootDir, '--system', 'hidden.chalk', '--content', 'content.chalkc',
      '--name', 'Hand', '--viewer', '1', '--visibility', 'ghost.json', '--json']);
    assert.strictEqual(ghostCli.status, 1);
    assert.ok(ghostCli.json && ghostCli.json.ok === false && ghostCli.json.code === 'E_ARG_TYPE'
      && /可见性策略表不存在: Ghost/.test(ghostCli.json.message), `CLI 未知表名应 E_ARG_TYPE: ${ghostCli.stdout}`);

    // 默认（不带可见性参数）行为与旧版一致
    const plain = tbl([]);
    assert.strictEqual(plain.status, 0);
    assert.strictEqual(plain.json.data.total, 4);
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-12 MCP 适配 ----------
t('T-51-12/mcp-adapter', 'MCP：CHALK_VISIBILITY/CHALK_VIEWER 进程级固定视角；chalk_read_table/chalk_query 透传过滤；工具 schema 不含 viewer（模型不可自选/绕过）；缺一启动失败', () => {
  const tmp = makeTmpDir('t51-12');
  try {
    copyVisibilityFixtures(tmp.abs);
    const env1 = { CHALK_VISIBILITY: 'policy.json', CHALK_VIEWER: '1' };
    const reqs = [
      { method: 'tools/list', params: {} },
      { method: 'tools/call', params: { name: 'chalk_open', arguments: { systemPaths: ['hidden.chalk'], contentPaths: ['content.chalkc'] } } },
      { method: 'tools/call', params: { name: 'chalk_read_table', arguments: { workspaceId: 'ws_1', name: 'Hand' } } },
      { method: 'tools/call', params: { name: 'chalk_query', arguments: { workspaceId: 'ws_1', query: Q_HAND } } },
      { method: 'tools/call', params: { name: 'chalk_describe_object', arguments: { workspaceId: 'ws_1', kind: 'save-table', name: 'Hand' } } },
      // 模型试图在参数里塞 viewer：schema 未声明 → -32602（工具层拒绝）
      { method: 'tools/call', params: { name: 'chalk_read_table', arguments: { workspaceId: 'ws_1', name: 'Hand', viewer: '*' } } },
    ];
    const run1 = runMcp({ root: tmp.abs, env: env1, requests: reqs });
    assert.strictEqual(run1.status, 0, `MCP 进程应退出 0: ${run1.stderr}`);
    assert.strictEqual(run1.responses.length, reqs.length, `应逐请求响应: ${run1.stdout.slice(0, 300)}`);
    const list = run1.responses[0].result && run1.responses[0].result.tools;
    assert.ok(Array.isArray(list) && list.length === 9, '只读工具应为 9 个');
    for (const tool of list) {
      const props = tool.inputSchema && tool.inputSchema.properties ? Object.keys(tool.inputSchema.properties) : [];
      assert.ok(!props.includes('viewer'), `工具 ${tool.name} schema 不得暴露 viewer（模型无法自选视角）`);
    }

    const opened = toolEnvelope(run1.responses[1]);
    assert.ok(opened && opened.ok === true && opened.data.workspaceId === 'ws_1', `chalk_open 应得 ws_1: ${JSON.stringify(run1.responses[1]).slice(0, 200)}`);
    const rt = toolEnvelope(run1.responses[2]);
    assert.ok(rt && rt.ok === true, `chalk_read_table 应成功: ${JSON.stringify(rt)}`);
    assert.deepStrictEqual(rt.data.rows, [[1, 101], [1, 102]]);
    assert.ok(!JSON.stringify(run1.responses[2]).includes('201') && !JSON.stringify(run1.responses[2]).includes('202'), 'MCP 结果不得泄露他人手牌');
    const rq = toolEnvelope(run1.responses[3]);
    assert.ok(rq && rq.ok === true);
    assert.deepStrictEqual(rq.data.rows, [[1, 101], [1, 102]]);
    const desc = toolEnvelope(run1.responses[4]);
    assert.ok(desc && desc.ok === true && desc.data.name === 'Hand');
    assert.ok(run1.responses[5].error && run1.responses[5].error.code === -32602,
      `未声明字段 viewer 应 -32602: ${JSON.stringify(run1.responses[5]).slice(0, 200)}`);

    // viewer=2 / '*'
    const mk = (viewer) => runMcp({
      root: tmp.abs, env: { CHALK_VISIBILITY: 'policy.json', CHALK_VIEWER: viewer },
      requests: reqs.slice(1, 4),
    });
    const run2 = mk('2');
    assert.strictEqual(run2.status, 0, run2.stderr);
    const rt2 = toolEnvelope(run2.responses[1]);
    assert.deepStrictEqual(rt2.data.rows, [[2, 201], [2, 202]]);
    const runStar = mk('*');
    assert.strictEqual(runStar.status, 0, runStar.stderr);
    assert.strictEqual(toolEnvelope(runStar.responses[1]).data.total, 4);

    // 启动失败：缺 viewer / 缺 visibility / 文件缺失 / 策略非法
    const missViewer = runMcp({ root: tmp.abs, env: { CHALK_VISIBILITY: 'policy.json' }, requests: [] });
    assert.notStrictEqual(missViewer.status, 0, '有 CHALK_VISIBILITY 无 CHALK_VIEWER 应启动失败');
    assert.match(missViewer.stderr, /CHALK_VIEWER/);
    const missVis = runMcp({ root: tmp.abs, env: { CHALK_LANG: '0.1', CHALK_VIEWER: '1' }, requests: [] });
    assert.notStrictEqual(missVis.status, 0, '有 CHALK_VIEWER 无 CHALK_VISIBILITY 应启动失败');
    assert.match(missVis.stderr, /CHALK_VISIBILITY/);
    const noFile = runMcp({ root: tmp.abs, env: { CHALK_VISIBILITY: 'missing.json', CHALK_VIEWER: '1' }, requests: [] });
    assert.notStrictEqual(noFile.status, 0);
    assert.match(noFile.stderr, /策略文件无法读取/);
    fs.writeFileSync(path.join(tmp.abs, 'bad.json'), '{"tables":{}}\n', 'utf8');
    const badPol = runMcp({ root: tmp.abs, env: { CHALK_VISIBILITY: 'bad.json', CHALK_VIEWER: '1' }, requests: [] });
    assert.notStrictEqual(badPol.status, 0);
    assert.match(badPol.stderr, /Host 初始化失败/);
    // P0-1：CHALK_VISIBILITY 越出 CHALK_ROOT → 启动失败且带 E_HOST_PATH_OUTSIDE_WORKSPACE、不回显内容
    const rootDir = path.join(tmp.abs, 'work');
    fs.mkdirSync(rootDir);
    for (const f of ['hidden.chalk', 'content.chalkc']) fs.copyFileSync(path.join(tmp.abs, f), path.join(rootDir, f));
    fs.writeFileSync(path.join(tmp.abs, 'outside.json'), '{"tables":{"Hand":"owner","SECRET":"x"}}\n', 'utf8');
    const outMcp = runMcp({ root: rootDir, env: { CHALK_VISIBILITY: '../outside.json', CHALK_VIEWER: '1' }, requests: [] });
    assert.notStrictEqual(outMcp.status, 0);
    assert.match(outMcp.stderr, /E_HOST_PATH_OUTSIDE_WORKSPACE/);
    assert.ok(!outMcp.stderr.includes('SECRET'), 'MCP 越界报错不得回显文件内容');
  } finally { removeTmpDir(tmp); }
});

// ---------- T-51-13 Workbench 适配 ----------
t('T-51-13/workbench-adapter', 'Workbench：createWorkbenchServer({visibility,viewer})/CLI 旗标固定视角；/api/invoke 读出口过滤；逐请求 viewer 覆盖被 Host 拒绝；参数配对校验', async () => {
  const tmp = makeTmpDir('t51-13');
  let wb1 = null;
  let wb2 = null;
  try {
    copyVisibilityFixtures(tmp.abs);
    // 先用无策略 Host 造一个全量存档
    const seed = createHost({ rootDir: tmp.abs });
    const sOpen = seed.invoke('workspace.open', { systemPaths: ['hidden.chalk'], contentPaths: ['content.chalkc'] });
    assert.ok(sOpen.ok, `seed open: ${sOpen.code} ${sOpen.message}`);
    const sSave = seed.invoke('save.save', {
      workspaceId: sOpen.data.workspaceId, expectedRevision: 0, requestId: 'seed', savePath: 'seed.json',
    });
    assert.ok(sSave.ok, `seed save: ${sSave.code} ${sSave.message}`);

    wb1 = await createWorkbenchServer({ root: tmp.abs, port: 0, visibility: POLICY, viewer: 1 });
    const inv = (method, input) => httpJson(wb1.port, '/api/invoke', { method: 'POST', body: { method, input } });

    let r = await inv('workspace.open', { systemPaths: ['hidden.chalk'], contentPaths: ['content.chalkc'] });
    assert.strictEqual(r.status, 200);
    assert.ok(r.json && r.json.ok === true, `WB open: ${r.body.slice(0, 200)}`);
    const wsId = r.json.data.workspaceId;

    r = await inv('table.read', { workspaceId: wsId, name: 'Hand' });
    assert.ok(r.json && r.json.ok === true);
    assert.deepStrictEqual(r.json.data.rows, [[1, 101], [1, 102]]);
    assert.ok(!r.body.includes('201') && !r.body.includes('202'));

    r = await inv('query.run', { workspaceId: wsId, query: Q_HAND });
    assert.ok(r.json && r.json.ok === true);
    assert.deepStrictEqual(r.json.data.rows, [[1, 101], [1, 102]]);

    r = await inv('save.inspect', { workspaceId: wsId, savePath: 'seed.json' });
    assert.ok(r.json && r.json.ok === true, `WB inspect: ${r.body.slice(0, 200)}`);
    assert.strictEqual(r.json.data.tables.Hand, 2);

    // 逐请求 viewer 覆盖（'*' 或 2）被 Host 锁定拒绝，不得泄露
    for (const v of [2, '*']) {
      const ov = await inv('table.read', { workspaceId: wsId, name: 'Hand', viewer: v });
      assert.ok(ov.json && ov.json.ok === false && ov.json.code === 'E_ARG_TYPE' && /固定视角/.test(ov.json.message),
        `WB 逐请求 viewer=${String(v)} 应被拒绝: ${ov.body.slice(0, 200)}`);
      assert.ok(!ov.body.includes('201'), '被拒绝的响应不得带隐藏行');
    }

    await wb1.close();
    wb1 = null;

    // 字符串策略路径 + 玩家 2 视角
    wb2 = await createWorkbenchServer({ root: tmp.abs, port: 0, visibility: 'policy.json', viewer: 2 });
    const inv2 = (method, input) => httpJson(wb2.port, '/api/invoke', { method: 'POST', body: { method, input } });
    r = await inv2('workspace.open', { systemPaths: ['hidden.chalk'], contentPaths: ['content.chalkc'] });
    const ws2 = r.json.data.workspaceId;
    r = await inv2('query.run', { workspaceId: ws2, query: Q_HAND });
    assert.deepStrictEqual(r.json.data.rows, [[2, 201], [2, 202]]);
    r = await inv2('save.inspect', { workspaceId: ws2, savePath: 'seed.json' });
    assert.strictEqual(r.json.data.tables.Hand, 2);
    await wb2.close();
    wb2 = null;

    // 参数配对校验
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, visibility: POLICY }), /viewer/);
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, lang: '0.1', viewer: 1 }), /visibility/);
    // 策略非法（createHost 抛 E_ARG_TYPE → Promise reject）
    await assert.rejects(createWorkbenchServer({ root: tmp.abs, port: 0, visibility: { tables: {} }, viewer: 1 }), /visibility/);

    // CLI 旗标：--help 列出的选项；缺配对退出 2
    const { spawnSync } = require('child_process');
    const help = spawnSync(process.execPath, [path.join(ROOT, 'workbench', 'server.js'), '--help'], { encoding: 'utf8' });
    assert.strictEqual(help.status, 0);
    assert.ok(help.stdout.includes('--visibility') && help.stdout.includes('--viewer'));
    const badArgs = spawnSync(process.execPath, [path.join(ROOT, 'workbench', 'server.js'), '--root', tmp.abs, '--visibility', 'policy.json'], { encoding: 'utf8' });
    assert.strictEqual(badArgs.status, 2);
    assert.match(badArgs.stderr, /必须同时提供/);
  } finally {
    if (wb1) { try { await wb1.close(); } catch (_) { /* ignore */ } }
    if (wb2) { try { await wb2.close(); } catch (_) { /* ignore */ } }
    removeTmpDir(tmp);
  }
});

// ---------- T-51-14 不变量：信封/游标/幂等/revision ----------
t('T-51-14/invariants', '不变量：21 方法/API 1.0/13 字段信封不变；只读不改 revision；写命令幂等不变；视角过滤不改变游标绑定与过期语义', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法数应保持 21（0 新方法）');

  const host = makeHost({ visibility: POLICY });
  const ws = openWs(host);
  const tr = (viewer, extra) => host.invoke('table.read', Object.assign({ workspaceId: ws, name: 'Hand', viewer }, extra || {}));

  const okEnv = tr(1, { limit: 1 });
  assert.deepStrictEqual(Object.keys(okEnv).sort(), ENV_KEYS);
  const errEnv = host.invoke('table.read', { workspaceId: ws, name: 'Hand' });
  assert.ok(!errEnv.ok && errEnv.code === 'E_ARG_MISSING');
  assert.deepStrictEqual(Object.keys(errEnv).sort(), ENV_KEYS, '错误信封也应恰有 13 字段');
  assert.strictEqual(errEnv.apiVersion, '1.0');

  // 只读（含视角过滤）不改 revision
  host.invoke('query.run', { workspaceId: ws, query: Q_HAND, viewer: 1 });
  host.invoke('analyze.prove', { workspaceId: ws, relation: 'Hand', tuple: [1, 101], viewer: 1 });
  host.invoke('objects.describe', { workspaceId: ws, kind: 'save-table', name: 'Hand', viewer: 1 });
  assert.strictEqual(tr(1).revision, 0, '读出口不应推进 revision');
  assert.strictEqual(tr(1).data.revision, 0);

  // 写命令（不经视角门槛）+ 幂等重试
  const exInput = { workspaceId: ws, command: 'play', args: { owner: 1, card: 101 }, expectedRevision: 0, requestId: 'c1' };
  const ex1 = host.invoke('command.execute', exInput);
  assert.ok(ex1.ok && ex1.revision === 1, `execute: ${ex1.code} ${ex1.message}`);
  const ex2 = host.invoke('command.execute', exInput);
  assert.ok(ex2.ok, '同 requestId 重试应幂等成功');
  assert.strictEqual(ex2.revision, ex1.revision);
  assert.deepStrictEqual(ex2.data, ex1.data, '幂等重试结果一致（不二次删除）');

  // 写后视角行集：玩家1 余 1 行；玩家2 2 行；裁判 3 行
  assert.deepStrictEqual(rowsOf(tr(1)), [[1, 102]]);
  assert.deepStrictEqual(rowsOf(tr(2)), [[2, 201], [2, 202]]);
  assert.strictEqual(tr('*').data.total, 3);

  // 游标绑定 revision：写后旧游标失效（语义不变）
  const stale = tr(1, { limit: 1, cursor: okEnv.nextCursor });
  assert.ok(!stale.ok && stale.code === 'E_HOST_STALE_CURSOR', `写后旧游标应过期: ${stale.code}`);

  // 旧游标原 revision 下的错误路径：跨工作区/篡改游标仍 E_HOST_STALE_CURSOR
  const junk = tr(1, { cursor: 'not-a-cursor' });
  assert.ok(!junk.ok && junk.code === 'E_HOST_STALE_CURSOR');
});

// ---------- T-51-15 规范/文档/证据同步 ----------
t('T-51-15/docs-evidence', '文档与证据：16 号设计书/ADR-0027/HOST-API §3.5/MCP/Workbench 文档/RM-51 状态/evidence 在位；0 新错误码/0 新方法', () => {
  const doc16 = read('docs/0.2/16-R5-VISIBILITY-HOST.md');
  for (const kw of ['RM-51', 'H1', 'visibility', 'viewer', '"*"', 'E_ARG_MISSING', 'E_ARG_TYPE',
    'table.read', 'query.run', 'analyze.prove', 'objects.describe', 'save.inspect', 'save.verify', 'save.load', 'save.save',
    'T-51-01', 'T-51-15']) {
    assert.ok(doc16.includes(kw), `16 号设计书应含 ${kw}`);
  }
  const adr = read('docs/adr/0027-r5-visibility-host-read-filter.md');
  for (const kw of ['Accepted', 'visibility', 'viewer', 'H1', 'RM-51', 'E_ARG_MISSING']) {
    assert.ok(adr.includes(kw), `ADR-0027 应含 ${kw}`);
  }
  const hostApi = read('docs/HOST-API-V1.md');
  for (const kw of ['### 3.5', 'visibility', 'viewer', "'*'", 'save.save', 'save.inspect', 'save.verify', 'save.load']) {
    assert.ok(hostApi.includes(kw), `HOST-API-V1.md 应含 ${kw}`);
  }
  assert.ok(hostApi.includes('可见性策略表不存在') && hostApi.includes('E_HOST_PATH_OUTSIDE_WORKSPACE'),
    'HOST-API-V1.md 应记 P0-1/P0-2 fail-closed 口径');
  const spec04VolA = read('docs/spec/CHALK-SPEC-v0.4.md').split('<!-- BEGIN SPEC-V0.3')[0];
  assert.ok(spec04VolA.includes('H1 策略文件与配置 fail-closed'), 'CHALK-SPEC-v0.4 卷 A 应记 P0-1/P0-2 条款');
  const mcpDoc = read('docs/MCP-INTEGRATION.md');
  assert.ok(mcpDoc.includes('CHALK_VISIBILITY') && mcpDoc.includes('CHALK_VIEWER'), 'MCP-INTEGRATION 应记 CHALK_VISIBILITY/CHALK_VIEWER');
  const wbDoc = read('docs/WORKBENCH-MANUAL.md');
  assert.ok(wbDoc.includes('--visibility') && wbDoc.includes('--viewer'), 'WORKBENCH-MANUAL 应记 --visibility/--viewer');

  const roadmap = read('docs/0.2/10-ROADMAP.md');
  assert.ok(roadmap.includes('R5 进展') && roadmap.includes('RM-51') && roadmap.includes('T-51'), '10-ROADMAP 应记 R5 进展 / RM-51 / T-51');
  const decisions = read('docs/0.2/11-DECISIONS.md');
  assert.ok(decisions.includes('R5-1') && decisions.includes('RM-51'), '11-DECISIONS 应记 R5-1 落地');
  const readme = read('README.md');
  assert.ok(readme.includes('tests-r5') && /可见性/.test(readme), '根 README 应记 tests-r5 与可见性');
  assert.ok(readme.includes('Gate R4 达成') && readme.includes('78/78'), '根 README 应保留既有口径');
  const docsReadme = read('docs/README.md');
  assert.ok(docsReadme.includes('16-R5-VISIBILITY-HOST.md') && docsReadme.includes('tests-r5'), 'docs/README 应链接 16 与 tests-r5');
  const r02 = read('docs/0.2/README.md');
  assert.ok(r02.includes('RM-51') && r02.includes('16-R5-VISIBILITY-HOST.md'), 'docs/0.2/README 应记 RM-51/16 号');
  const goals = read('docs/CHALK-0.2-GOALS.md');
  assert.ok(goals.includes('RM-51') || goals.includes('R5-1'), 'GOALS 应记 RM-51/R5-1');
  const versioning = read('docs/VERSIONING.md');
  assert.ok(versioning.includes('R5') && /可见性/.test(versioning), 'VERSIONING 应记 R5 可见性（语言版本不变）');

  const tReadme = read('tests-r5/README.md');
  assert.ok(tReadme.includes('T-51-01') && tReadme.includes('T-51-15'), 'tests-r5/README 应列 T-51-01…15');

  // 证据
  const summary = JSON.parse(read('docs/0.2/data/r5/rm51-summary.json'));
  assert.strictEqual(summary.stage, 'R5-1');
  assert.strictEqual(summary.cases.total, 15);
  assert.strictEqual(summary.cases.passed, 15);
  assert.strictEqual(summary.cases.failed, 0);
  assert.deepStrictEqual(summary.cases.ids, Array.from({ length: 15 }, (_, i) => `T-51-${String(i + 1).padStart(2, '0')}`));
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/0.2/data/r5/rm51-suite.txt')), 'rm51-suite.txt 应在位');
  const r5Readme = read('docs/0.2/data/r5/README.md');
  assert.ok(r5Readme.includes('RM-51') && r5Readme.includes('rm51-summary.json') && r5Readme.includes('T-51'), 'data/r5/README 应记 RM-51/T-51');

  // 0 新错误码：错误码表仍 104 行；ADR-0027 已在 ADR 索引登记为 Accepted
  const errorDoc = read('docs/ERROR-CODES.md');
  const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行（0 新错误码），实际 ${codeRows}`);
  const adrReadme = read('docs/adr/README.md');
  assert.ok(adrReadme.includes('0027') && adrReadme.includes('Accepted'), 'ADR 索引应登记 0027 Accepted');
});

async function run() {
  const results = [];
  for (const tc of TESTS) {
    try {
      await tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: e && e.message ? e.message : String(e) });
    }
  }
  return results;
}

module.exports = { run, TESTS };
