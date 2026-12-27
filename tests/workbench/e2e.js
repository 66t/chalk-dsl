#!/usr/bin/env node
'use strict';

/**
 * R3-8 Workbench 只读外壳 · 正式端到端测试（无浏览器 HTTP 断言 + 可选 DOM 静态检查）
 *
 * 依据：docs/spec/CHALK-R3-SUBSET.md §10、docs/HOST-API-V1.md。
 * 运行：node tests/workbench/e2e.js
 *
 * 判定「只读」：
 *  - 写方法（command.execute / save.save / save.load / save.migrate / 未知方法）请求被 403 拒绝，
 *    且返回 code === 'E_WB_READONLY'；
 *  - R4-10：save.replay 为只读重放入口，已入只读白名单（不再 403）；
 *  - Host 工作区 revision 不增长、存档表仍为 0 行；
 *  - 夹具源码文件 sha256 在测试前后不变。
 *
 * 零第三方依赖；夹具放在 tests/.tmp-wb-<pid>，测试结束清理。
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const WORKBENCH_DIR = path.join(ROOT, 'workbench');
const { createWorkbenchServer } = require(path.join(WORKBENCH_DIR, 'server.js'));

const TMP_ABS = path.join(ROOT, 'tests', `.tmp-wb-${process.pid}`);

// ---------------------------------------------------------------- 夹具

const FIXTURE_FILES = {
  'main.chalk': `MODULE app
IMPORT "lib.chalk"

TABLE Item { KEY(id) id Int, kind String, price Int };
SAVE TABLE Score { KEY(id) id Int, n Int };

RULE High(id, n) { Score(id, n) };

VIEW HighView AS SELECT h.id AS id FROM High AS h;

OPERATION Add(who: Int, k: Int) { EFFECTS { add Score(who, k); } };
COMMAND Up(who: Int, k: Int) -> Add(who, k);

APPLY Metrics(Stash, StashView);
`,
  'lib.chalk': `MODULE lib
EXPORT Metrics

TEMPLATE Metrics($t, $v)
BEGIN
  SAVE TABLE $t {
    KEY(id)
    id Int,
    v Int
  };
  VIEW $v AS SELECT s.id AS id FROM $t AS s;
END
`,
  'content.chalkc': `CONTENT PACK "wb" VERSION 1;
Item: (1, "Sword", 20), (2, "Potion", 5);
`,
};

function writeFixtures() {
  fs.mkdirSync(TMP_ABS, { recursive: true });
  for (const name of Object.keys(FIXTURE_FILES)) {
    fs.writeFileSync(path.join(TMP_ABS, name), FIXTURE_FILES[name], 'utf8');
  }
}

function hashAll(dir) {
  const out = {};
  for (const name of Object.keys(FIXTURE_FILES).sort()) {
    const p = path.join(dir, name);
    out[name] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  }
  return out;
}

// ---------------------------------------------------------------- 微型 runner

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

let passed = 0;
let failed = 0;
const failures = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}
function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}
function assertHas(haystack, needle, msg) {
  if (!String(haystack).includes(needle)) {
    throw new Error(`${msg || 'assertHas'}: 未找到 ${JSON.stringify(needle)}`);
  }
}

// ---------------------------------------------------------------- HTTP 助手

let port = 0;

function request(reqPath, options = {}) {
  const method = options.method || 'GET';
  const body = options.body === undefined ? null
    : (typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
  const headers = Object.assign({}, options.headers || {});
  if (body != null) {
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = String(Buffer.byteLength(body));
  }
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    if (body != null) req.write(body);
    req.end();
  });
}

async function invoke(method, input, headers) {
  const r = await request('/api/invoke', { method: 'POST', body: { method, input }, headers });
  let json = null;
  try { json = JSON.parse(r.body); } catch (e) { json = null; }
  return { status: r.status, json, raw: r.body, headers: r.headers };
}

// ---------------------------------------------------------------- 共享上下文

const ctx = { workspaceId: null, hashes: null };

/** 断言 Host 信封形状（apiVersion / 13 个字段）。 */
function assertEnvelope(env, label) {
  assert(env && typeof env === 'object', `${label}: 响应体不是 JSON 对象`);
  assertEq(env.apiVersion, '1.0', `${label}: apiVersion`);
  for (const k of ['ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId',
    'phase', 'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion']) {
    assert(Object.prototype.hasOwnProperty.call(env, k), `${label}: 信封缺字段 ${k}`);
  }
}

// ================================================================
// A. 静态资源与 DOM 静态检查
// ================================================================

test('A01 GET / 返回 200 HTML，引用 app.js/styles.css，含只读徽标与页面标记', async () => {
  const r = await request('/');
  assertEq(r.status, 200, 'HTTP 状态');
  assertHas(r.headers['content-type'], 'text/html', 'Content-Type');
  assertHas(r.body, '<!DOCTYPE html>', 'HTML 文档标记');
  assertHas(r.body, '/app.js', '引用 app.js');
  assertHas(r.body, '/styles.css', '引用 styles.css');
  assertHas(r.body, '只读模式', '只读徽标文案');
  assertHas(r.body, 'id="readonly-badge"', '只读徽标元素');
  assertHas(r.body, 'id="app"', '应用根标记');
  assertHas(r.body, 'id="object-tree"', '对象树容器');
  assertHas(r.body, 'id="query-input"', '查询编辑器');
  assertHas(r.body, 'id="table-select"', '表格选择器');
});

test('A02 GET /app.js 与 /styles.css 返回 200 且 Content-Type 正确', async () => {
  const js = await request('/app.js');
  assertEq(js.status, 200, 'app.js 状态');
  assertHas(js.headers['content-type'], 'javascript', 'app.js Content-Type');
  assertHas(js.body, 'objects.describe', 'app.js 调用 objects.describe');
  const css = await request('/styles.css');
  assertEq(css.status, 200, 'styles.css 状态');
  assertHas(css.headers['content-type'], 'text/css', 'styles.css Content-Type');
});

test('A03 静态路径穿越与目录列举被拒绝', async () => {
  const variants = [
    '/../server.js',
    '/../../src/host/api.js',
    '/%2e%2e/server.js',
    '/%2E%2E/server.js',
    '/..%2fserver.js',
    '/public/../server.js',
    '/..%5cserver.js',
    '/..\\server.js',
    '/C:/Windows/win.ini',
    '/..%00/index.html',
  ];
  for (const v of variants) {
    const r = await request(v);
    assert(r.status === 403 || r.status === 400 || r.status === 404, `${v} 应被拒绝，实际 ${r.status}`);
    assert(r.status !== 200, `${v} 不得返回 200`);
    assert(!r.body.includes('createWorkbenchServer'), `${v} 泄漏了 server.js 源码`);
    assert(!r.body.includes('workspaces'), `${v} 泄漏了 Host 源码`);
  }
  // 目录不列举
  const dir = await request('/public/');
  assert(dir.status === 404 || dir.status === 403, `/public/ 不应列举，实际 ${dir.status}`);
  // 未知静态资源
  const missing = await request('/nope.js');
  assertEq(missing.status, 404, '未知静态资源');
});

test('A04 前端静态检查：无外部 URL、无 innerHTML、无 eval、含只读文案', async () => {
  const html = (await request('/')).body;
  const js = (await request('/app.js')).body;
  const css = (await request('/styles.css')).body;
  for (const [label, text] of [['index.html', html], ['app.js', js], ['styles.css', css]]) {
    assert(!/https?:\/\//i.test(text), `${label} 不得含外部 http(s) URL`);
  }
  assert(!/innerHTML/i.test(js), 'app.js 不得使用 innerHTML');
  assert(!/outerHTML/i.test(js), 'app.js 不得使用 outerHTML');
  assert(!/insertAdjacentHTML/i.test(js), 'app.js 不得使用 insertAdjacentHTML');
  assert(!/\beval\s*\(/.test(js), 'app.js 不得使用 eval');
  assert(!/new\s+Function\s*\(/.test(js), 'app.js 不得使用 new Function');
  assert(!/document\.write\s*\(/.test(js), 'app.js 不得使用 document.write');
  // 只读徽标与只读方法引用
  assertHas(html, '只读', 'HTML 含只读文案');
  assertHas(js, '只读', 'app.js 含只读文案');
  // 前端不得引用写方法名（避免误加写入口）
  for (const forbidden of ['command.execute', 'save.save', 'save.load', 'save.replay']) {
    assert(!js.includes(forbidden), `app.js 不得引用写方法 ${forbidden}`);
  }
  // 前端只经 /api/invoke（不直连其他端点）
  assertHas(js, "'/api/invoke'", 'app.js 经 /api/invoke 调 Host');
  assert(!/XMLHttpRequest/.test(js), 'app.js 不应用 XMLHttpRequest 直连');
});

// ================================================================
// B. Host API 透传（只读方法）
// ================================================================

test('B01 workspace.validate → 200 ok:true valid:true', async () => {
  const r = await invoke('workspace.validate', {
    systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'],
  });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'workspace.validate');
  assertEq(r.json.ok, true, `validate ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.data.valid, true, 'valid');
  assertEq(r.json.revision, 0, 'revision');
  assert(r.json.data.summary && r.json.data.summary.tables, 'summary 应含 tables');
});

test('B02 workspace.open → 200 ok:true 并返回 workspaceId（revision 0）', async () => {
  const r = await invoke('workspace.open', {
    systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'],
  });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'workspace.open');
  assertEq(r.json.ok, true, `open ok（${r.json.code}: ${r.json.message}）`);
  assert(typeof r.json.data.workspaceId === 'string' && r.json.data.workspaceId.length > 0, 'workspaceId');
  assertEq(r.json.data.revision, 0, 'open revision');
  assertEq(r.json.revision, 0, '信封 revision');
  ctx.workspaceId = r.json.data.workspaceId;
});

test('B03 workspace.list 含该工作区（模块 lib/app、revision 0）', async () => {
  const r = await invoke('workspace.list', {});
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'workspace.list');
  assertEq(r.json.ok, true, 'workspace.list ok');
  const list = r.json.data.workspaces;
  assert(Array.isArray(list) && list.length === 1, `应有 1 个工作区，实际 ${list && list.length}`);
  const w = list[0];
  assertEq(w.workspaceId, ctx.workspaceId, 'workspaceId');
  assertEq(w.revision, 0, '工作区 revision');
  assertEq(w.systemFile, 'main.chalk', 'systemFile');
  assertEq(w.contentFile, 'content.chalkc', 'contentFile');
  const modNames = w.modules.map((m) => m.name);
  assertEq(modNames, ['lib', 'app'], '模块后序');
  assertEq(w.modules[w.modules.length - 1].entry, true, '入口模块在最后');
  assert(w.summary && w.summary.tables && w.summary.tables.static >= 1, JSON.stringify(w.summary));
});

test('B04 objects.list 含 Item/Stash/StashView/High（含模块标注）', async () => {
  const r = await invoke('objects.list', { workspaceId: ctx.workspaceId, limit: 200 });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'objects.list');
  assertEq(r.json.ok, true, 'objects.list ok');
  const items = r.json.data.items;
  const names = items.map((o) => o.name);
  for (const n of ['Item', 'Score', 'High', 'HighView', 'Add', 'Up', 'Stash', 'StashView']) {
    assert(names.includes(n), `objects.list 应含 ${n}，实际 ${names.join(',')}`);
  }
  const kinds = {};
  for (const it of items) kinds[it.name] = it.kind;
  assertEq(kinds.Item, 'table', 'Item 类别');
  assertEq(kinds.Score, 'save-table', 'Score 类别');
  assertEq(kinds.Stash, 'save-table', 'Stash（模板生成）类别');
  assertEq(kinds.StashView, 'view', 'StashView（模板生成）类别');
  assertEq(kinds.High, 'rule', 'High 类别');
  assertEq(kinds.Up, 'command', 'Up 类别');
  const item = items.find((o) => o.name === 'Item');
  assertEq(item.module, 'app', 'Item 模块');
  const stash = items.find((o) => o.name === 'Stash');
  assertEq(stash.module, 'app', '模板生成物归属调用方模块 app');
  assert(typeof r.json.data.total === 'number' && r.json.data.total === items.length, 'total');
});

test('B05 objects.describe table Item 返回列定义', async () => {
  const r = await invoke('objects.describe', { workspaceId: ctx.workspaceId, kind: 'table', name: 'Item' });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'objects.describe');
  assertEq(r.json.ok, true, `describe ok（${r.json.code}: ${r.json.message}）`);
  const obj = r.json.data;
  assertEq(obj.kind, 'table', 'kind');
  assertEq(obj.name, 'Item', 'name');
  assertEq(obj.module, 'app', 'module');
  assertEq(obj.columns.map((c) => c.name), ['id', 'kind', 'price'], '列名');
  assertEq(obj.columns.map((c) => c.type), ['Int', 'String', 'Int'], '列类型');
  assertEq(obj.keys, ['id'], '键列');
});

test('B06 table.read Item（limit 1）→ 1 行、truncated:true、nextCursor；下一页取到第 2 行', async () => {
  const r = await invoke('table.read', { workspaceId: ctx.workspaceId, name: 'Item', limit: 1 });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'table.read');
  assertEq(r.json.ok, true, `table.read ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.data.rows.length, 1, '首页行数');
  assertEq(r.json.data.rowCount, 1, 'rowCount');
  assertEq(r.json.data.total, 2, 'total');
  assertEq(r.json.truncated, true, 'truncated');
  assert(typeof r.json.nextCursor === 'string' && r.json.nextCursor.length > 0, 'nextCursor');
  assertEq(r.json.data.columns.map((c) => c.name), ['id', 'kind', 'price'], '列名');

  const r2 = await invoke('table.read', {
    workspaceId: ctx.workspaceId, name: 'Item', limit: 1, cursor: r.json.nextCursor,
  });
  assertEq(r2.json.ok, true, '第二页 ok');
  assertEq(r2.json.data.rows.length, 1, '第二页行数');
  assertEq(r2.json.data.rows[0][1], 'Potion', '第二页内容');
  assertEq(r2.json.truncated, false, '第二页 truncated');
  assertEq(r2.json.nextCursor, null, '第二页 nextCursor');
});

test('B07 query.run Item → 2 行（列/行/耗时）', async () => {
  const r = await invoke('query.run', {
    workspaceId: ctx.workspaceId,
    query: 'SELECT i.id AS id, i.kind AS kind FROM Item AS i ORDER BY id ASC',
  });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'query.run');
  assertEq(r.json.ok, true, `query.run ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.data.columns.map((c) => c.name), ['id', 'kind'], '列名');
  assertEq(r.json.data.columns.map((c) => c.type), ['Int', 'String'], '列类型');
  assertEq(r.json.data.rows, [[1, 'Sword'], [2, 'Potion']], '行数据');
  assertEq(r.json.data.rowCount, 2, 'rowCount');
  assertEq(r.json.data.total, 2, 'total');
  assertEq(r.json.data.truncated, false, 'truncated');
  assert(typeof r.json.data.elapsedMs === 'number', 'elapsedMs');
});

test('B08 query.run 查询错误 → 200 且 ok:false、code/phase/diagnostics 完备', async () => {
  const r = await invoke('query.run', {
    workspaceId: ctx.workspaceId,
    query: 'SELECT i.nope AS x FROM Item AS i',
  });
  assertEq(r.status, 200, 'Host 业务错误仍为 HTTP 200');
  assertEnvelope(r.json, 'query.run(error)');
  assertEq(r.json.ok, false, 'ok');
  assertEq(r.json.kind, 'error', 'kind');
  assertEq(r.json.code, 'E_SEM_UNDEFINED', 'code');
  assertEq(r.json.phase, 'query', 'phase');
  assert(Array.isArray(r.json.diagnostics) && r.json.diagnostics.length >= 1, 'diagnostics');
  const d = r.json.diagnostics[0];
  assert(d.code === 'E_SEM_UNDEFINED' && typeof d.line === 'number' && typeof d.col === 'number',
    JSON.stringify(d));
});

test('B09 command.dryRun Up {who:1,k:2} → available:true 且不改 revision', async () => {
  const r = await invoke('command.dryRun', {
    workspaceId: ctx.workspaceId, command: 'Up', args: { who: 1, k: 2 },
  });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'command.dryRun');
  assertEq(r.json.ok, true, `dryRun ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.data.available, true, 'available');
  assertEq(r.json.data.command, 'Up', 'command');
  assertEq(r.json.data.operation, 'Add', 'operation');
  assertEq(r.json.revision, 0, 'dryRun 后 revision');
});

test('B10 analyze.impact Score → affectedRules 含 High、affectedCommands 含 Up', async () => {
  const r = await invoke('analyze.impact', { workspaceId: ctx.workspaceId, target: 'Score' });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'analyze.impact');
  assertEq(r.json.ok, true, `impact ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.data.target, 'Score', 'target');
  assert(r.json.data.affectedRules.includes('High'), `affectedRules: ${JSON.stringify(r.json.data.affectedRules)}`);
  assert(r.json.data.affectedViews.includes('HighView'), `affectedViews: ${JSON.stringify(r.json.data.affectedViews)}`);
  assert(r.json.data.affectedOperations.includes('Add'), `affectedOperations: ${JSON.stringify(r.json.data.affectedOperations)}`);
  assert(r.json.data.affectedCommands.includes('Up'), `affectedCommands: ${JSON.stringify(r.json.data.affectedCommands)}`);
  assert(r.json.data.directlyAffected.some((x) => x.kind === 'rule' && x.name === 'High'),
    JSON.stringify(r.json.data.directlyAffected));
});

test('B11 analyze.explainUnavailable 可用（只读白名单内）', async () => {
  const r = await invoke('analyze.explainUnavailable', { workspaceId: ctx.workspaceId, command: 'Nope', args: {} });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'analyze.explainUnavailable');
  assertEq(r.json.ok, false, '未知命令应失败');
  assertEq(r.json.code, 'E_COMMAND_UNKNOWN', 'code');
});

// ================================================================
// C. 只读判定：写方法被 403 拒绝且不产生任何副作用
// ================================================================

test('C01 写方法与未知方法一律 403 + E_WB_READONLY（不调用 Host）', async () => {
  const attempts = [
    ['command.execute', {
      workspaceId: ctx.workspaceId, command: 'Up', args: { who: 1, k: 2 },
      expectedRevision: 0, requestId: 'e2e-write-1',
    }],
    ['save.save', {
      workspaceId: ctx.workspaceId, expectedRevision: 0, requestId: 'e2e-save-1', savePath: 'wbtest.save.json',
    }],
    ['save.load', {
      workspaceId: ctx.workspaceId, expectedRevision: 0, requestId: 'e2e-load-1', savePath: 'wbtest.save.json',
    }],
    ['evil.write', { workspaceId: ctx.workspaceId, anything: true }],
    ['', { workspaceId: ctx.workspaceId }],
  ];
  for (const [method, input] of attempts) {
    if (method === '') continue; // 空方法名另测（400）
    const r = await invoke(method, input);
    assertEq(r.status, 403, `${method} 应返回 403`);
    assert(r.json && typeof r.json === 'object', `${method}: 响应应为 JSON`);
    assertEq(r.json.ok, false, `${method}: ok`);
    assertEq(r.json.code, 'E_WB_READONLY', `${method}: code`);
    assertEq(r.json.apiVersion, '1.0', `${method}: apiVersion`);
    assert(typeof r.json.message === 'string' && r.json.message.length > 0, `${method}: message`);
    // 被拒请求不得返回 Host 信封（无 data/revision 等）
    assert(!Object.prototype.hasOwnProperty.call(r.json, 'data'), `${method}: 不应带 Host data`);
    assert(!Object.prototype.hasOwnProperty.call(r.json, 'revision'), `${method}: 不应带 Host revision`);
  }
  // R4-10：save.replay 属只读重放，已进入只读白名单（会触达 Host 并以 Host 信封返回错误，不再 403）
  const replay = await invoke('save.replay', { workspaceId: ctx.workspaceId, savePath: 'wbtest.save.json' });
  assertEq(replay.status, 200, 'save.replay 应放行到 Host（HTTP 200）');
  assert(replay.json && typeof replay.json === 'object', 'save.replay: 响应应为 JSON 信封');
  assertEq(replay.json.apiVersion, '1.0', 'save.replay: apiVersion');
  assert(replay.json.code !== 'E_WB_READONLY', 'save.replay 不得再报 E_WB_READONLY');
  // 保存路径没有被创建（save.save 未触达 Host）
  assert(!fs.existsSync(path.join(TMP_ABS, 'wbtest.save.json')), '被拒的 save.save 不得落盘');
});

test('C02 被拒写之后：源码哈希不变、revision 仍 0、Score 表 0 行', async () => {
  assertEq(hashAll(TMP_ABS), ctx.hashes, '夹具源文件 sha256 不应变化');
  const lst = await invoke('workspace.list', {});
  assertEq(lst.json.ok, true, 'workspace.list ok');
  const w = lst.json.data.workspaces.find((x) => x.workspaceId === ctx.workspaceId);
  assert(w, '工作区仍在列表中');
  assertEq(w.revision, 0, '工作区 revision 仍为 0');

  const q = await invoke('query.run', {
    workspaceId: ctx.workspaceId,
    query: 'SELECT s.id AS id, s.n AS n FROM Score AS s',
  });
  assertEq(q.json.ok, true, `Score 查询 ok（${q.json.code}: ${q.json.message}）`);
  assertEq(q.json.data.rows.length, 0, 'Score 表应仍为 0 行');
  assertEq(q.json.revision, 0, '查询信封 revision');
});

// ================================================================
// D. 服务端健壮性：请求体校验、跨源、方法限制
// ================================================================

test('D01 非法 JSON / 缺 method / 错误类型 / 过大请求体 → 400/413', async () => {
  const bad = await request('/api/invoke', { method: 'POST', body: '{not-json' });
  assertEq(bad.status, 400, '非法 JSON 状态');
  const badJson = JSON.parse(bad.body);
  assertEq(badJson.ok, false, '非法 JSON ok');
  assertEq(badJson.code, 'E_ARG_TYPE', '非法 JSON code');

  const missing = await request('/api/invoke', { method: 'POST', body: { input: {} } });
  assertEq(missing.status, 400, '缺 method 状态');
  const missingJson = JSON.parse(missing.body);
  assertEq(missingJson.ok, false, '缺 method ok');
  assertEq(missingJson.code, 'E_ARG_MISSING', '缺 method code');

  const wrongType = await request('/api/invoke', { method: 'POST', body: { method: 123, input: {} } });
  assertEq(wrongType.status, 400, 'method 非字符串状态');
  assertEq(JSON.parse(wrongType.body).code, 'E_ARG_TYPE', 'method 非字符串 code');

  const badInput = await request('/api/invoke', { method: 'POST', body: { method: 'workspace.list', input: [1, 2] } });
  assertEq(badInput.status, 400, 'input 非对象状态');
  assertEq(JSON.parse(badInput.body).code, 'E_ARG_TYPE', 'input 非对象 code');

  const emptyBody = await request('/api/invoke', { method: 'POST', body: '' });
  assertEq(emptyBody.status, 400, '空请求体状态');

  const huge = await request('/api/invoke', {
    method: 'POST',
    body: JSON.stringify({ method: 'workspace.list', input: { pad: 'x'.repeat(1024 * 1024 + 64) } }),
  });
  assertEq(huge.status, 413, '过大请求体状态');
  assertEq(JSON.parse(huge.body).code, 'E_WB_LIMIT', '过大请求体 code（R4-5 统一为 E_WB_LIMIT）');
});

test('D02 跨源请求被拒绝（403），无 CORS 通配头', async () => {
  const r = await invoke('workspace.list', {}, { Origin: 'http://evil.example' });
  assertEq(r.status, 403, '跨源状态');
  assertEq(r.json.code, 'E_WB_CROSS_ORIGIN', '跨源 code');
  assert(r.headers['access-control-allow-origin'] === undefined, '不得返回 CORS 允许源头');

  // 同源（Host 头一致）应被接受
  const ok = await invoke('workspace.list', {}, { Origin: `http://127.0.0.1:${port}` });
  assertEq(ok.status, 200, '同源状态');
  assertEq(ok.json.ok, true, '同源 ok');

  const page = await request('/');
  assert(page.headers['access-control-allow-origin'] === undefined, '静态响应不得带 CORS 头');
});

test('D03 HTTP 方法与未知 API 路径限制', async () => {
  const put = await request('/api/invoke', { method: 'PUT', body: {} });
  assertEq(put.status, 405, 'PUT 状态');
  const unknown = await request('/api/nope', { method: 'POST', body: {} });
  assertEq(unknown.status, 404, '未知 API 路径状态');
  const getInvoke = await request('/api/invoke');
  assert(getInvoke.status === 405 || getInvoke.status === 404, `GET /api/invoke 应被拒，实际 ${getInvoke.status}`);
});

// ================================================================
// E. CLI 启动
// ================================================================

function startCli(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join('workbench', 'server.js'), ...args], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let errOut = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill(); } catch (e) { /* ignore */ }
      reject(new Error(`CLI 启动超时\nstdout: ${out}\nstderr: ${errOut}`));
    }, 10000);
    child.stdout.on('data', (c) => {
      out += c.toString('utf8');
      const m = /http:\/\/127\.0\.0\.1:(\d+)/.exec(out);
      if (m && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ child, url: m[0], port: Number(m[1]), getOutput: () => out });
      }
    });
    child.stderr.on('data', (c) => { errOut += c.toString('utf8'); });
    child.on('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`CLI 提前退出（code=${code}）: ${errOut || out}`));
    });
  });
}

test('E01 CLI：node workbench/server.js --root <dir> --port 0 打印 URL 并只监听 127.0.0.1', async () => {
  const cli = await startCli(['--root', TMP_ABS, '--port', '0']);
  try {
    assertHas(cli.url, 'http://127.0.0.1:', 'stdout 打印的监听 URL');
    assert(cli.port > 0, `端口应为临时端口，实际 ${cli.port}`);
    const r = await new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: cli.port, method: 'GET', path: '/' }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      });
      req.on('error', reject);
      req.end();
    });
    assertEq(r.status, 200, 'CLI 服务的 GET / 状态');
    assertHas(r.body, '只读模式', 'CLI 服务返回页面');

    // 通过 CLI 服务调 Host：workspace.list 可用、写方法仍 403
    const wl = await new Promise((resolve, reject) => {
      const body = JSON.stringify({ method: 'workspace.list', input: {} });
      const req = http.request({
        host: '127.0.0.1', port: cli.port, method: 'POST', path: '/api/invoke',
        headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)) },
      }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    assertEq(wl.status, 200, 'CLI 服务 workspace.list 状态');
    assertEq(JSON.parse(wl.body).ok, true, 'CLI 服务 workspace.list ok');

    // CLI 进程只监听回环地址：server.address() 无法从外部取，但绑定参数固定为 127.0.0.1
    const src = fs.readFileSync(path.join(WORKBENCH_DIR, 'server.js'), 'utf8');
    assertHas(src, "HOST_BIND = '127.0.0.1'", 'server.js 绑定 127.0.0.1 常量');
    assert(!src.includes("'0.0.0.0'"), 'server.js 不得绑定 0.0.0.0');
  } finally {
    try { cli.child.kill(); } catch (e) { /* ignore */ }
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 2000);
      cli.child.once('exit', () => { clearTimeout(t); resolve(); });
    });
  }
});

test('E02 CLI：非法参数与不存在的根目录以非 0 退出码结束', async () => {
  const run = (args) => new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join('workbench', 'server.js'), ...args], {
      cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (c) => { out += c.toString('utf8'); });
    child.stderr.on('data', (c) => { err += c.toString('utf8'); });
    const timer = setTimeout(() => { try { child.kill(); } catch (e) { /* ignore */ } }, 8000);
    child.on('exit', (code) => { clearTimeout(timer); resolve({ code, out, err }); });
  });

  const badPort = await run(['--root', TMP_ABS, '--port', 'abc']);
  assert(badPort.code !== 0, `--port abc 应非 0 退出，实际 ${badPort.code}`);
  assertHas(badPort.err, '端口非法', '非法端口提示');

  const badArg = await run(['--nope']);
  assert(badArg.code !== 0, `未知参数应非 0 退出，实际 ${badArg.code}`);

  const badRoot = await run(['--root', path.join(TMP_ABS, 'does-not-exist'), '--port', '0']);
  assert(badRoot.code !== 0, `不存在的根目录应非 0 退出，实际 ${badRoot.code}`);
});

// ================================================================
// F. 关闭工作区
// ================================================================

test('F01 workspace.close → ok:true；workspace.list 为空；源码哈希仍不变', async () => {
  const c = await invoke('workspace.close', { workspaceId: ctx.workspaceId });
  assertEq(c.status, 200, 'HTTP 状态');
  assertEnvelope(c.json, 'workspace.close');
  assertEq(c.json.ok, true, `close ok（${c.json.code}: ${c.json.message}）`);
  assertEq(c.json.workspaceId, ctx.workspaceId, '关闭信封保留 workspaceId');

  const lst = await invoke('workspace.list', {});
  assertEq(lst.json.ok, true, 'workspace.list ok');
  assertEq(lst.json.data.workspaces.length, 0, '关闭后工作区列表应为空');

  // 已关闭工作区上的只读方法返回 Host 错误（透传）
  const after = await invoke('objects.list', { workspaceId: ctx.workspaceId });
  assertEq(after.status, 200, '已关闭工作区仍为 HTTP 200');
  assertEq(after.json.ok, false, 'ok');
  assertEq(after.json.code, 'E_HOST_UNKNOWN_WORKSPACE', 'code');

  assertEq(hashAll(TMP_ABS), ctx.hashes, '夹具源文件 sha256 应仍不变');
});

test('F02 Workbench 不写盘：夹具目录仅含 3 个源文件（无日志/存档/缓存）', async () => {
  const entries = fs.readdirSync(TMP_ABS).sort();
  assertEq(entries, ['content.chalkc', 'lib.chalk', 'main.chalk'], '夹具目录内容');
});

// ================================================================

async function main() {
  writeFixtures();
  ctx.hashes = hashAll(TMP_ABS);

  let wb;
  try {
    wb = await createWorkbenchServer({ root: TMP_ABS, port: 0 });
  } catch (e) {
    console.log(`FAIL - 启动 Workbench 服务失败: ${e && e.message}`);
    console.log(`WORKBENCH-E2E total=0 passed=0 failed=1`);
    try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }
    process.exit(1);
  }
  port = wb.port;
  assert(port > 0, '服务端口');
  assert(wb.url === `http://127.0.0.1:${port}`, `监听 URL: ${wb.url}`);

  let idx = 0;
  for (const t of tests) {
    idx++;
    try {
      await t.fn();
      passed++;
      console.log(`ok ${idx} - ${t.name}`);
    } catch (e) {
      failed++;
      failures.push({ name: t.name, error: e });
      console.log(`FAIL ${idx} - ${t.name}`);
      const detail = e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n    ') : String(e);
      console.log(`    ${detail}`);
    }
  }

  try { await wb.close(); } catch (e) { /* ignore */ }
  try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (e) { /* ignore */ }

  console.log(`WORKBENCH-E2E total=${passed + failed} passed=${passed} failed=${failed}`);
  if (failed > 0) {
    for (const f of failures) console.log(`  - ${f.name}: ${f.error && f.error.message}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.log(`FAIL - 未捕获错误: ${e && e.stack ? e.stack : e}`);
  console.log(`WORKBENCH-E2E total=${passed + failed} passed=${passed} failed=${failed + 1}`);
  try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  process.exit(1);
});
