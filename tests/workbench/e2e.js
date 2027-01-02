#!/usr/bin/env node
'use strict';

/**
 * R3-8 只读外壳 + R4-10 Workbench MVP · 正式端到端测试（无浏览器 HTTP 断言 + 静态 DOM 契约）
 *
 * 依据：docs/spec/CHALK-R3-SUBSET.md §10、CHALK-R4-SUBSET.md §8、docs/HOST-API-V1.md。
 * 运行：node tests/workbench/e2e.js
 *
 * 两个服务：
 *  - 只读服务（tests/.tmp-wb-<pid>）：A/B/C/D/E/F 段。判定「只读」：写方法/未知方法 403 E_WB_READONLY；
 *    GET /api/mode 自描述 mode=readonly、writeMethods=[]；Host revision 不增长；夹具 hash 不变；
 *  - 写模式服务（tests/.tmp-wbw-<pid>，enableWrite:true + schemaVersion:2）：G 段七步旅程 HTTP 级验证
 *    （confirm 门 → 命令 dryRun/execute 幂等与过期 revision → 存档 save/list/inspect/verify/replay →
 *    save.load → save.migrate 预览/失败原档不变/执行 → CLI 写模式启动）。
 *
 * 零第三方依赖；夹具放在 tests/.tmp-wb*-<pid>，测试结束清理。
 */

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpAbs } = require('../helpers/tmp-clean');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const WORKBENCH_DIR = path.join(ROOT, 'workbench');
const { createWorkbenchServer } = require(path.join(WORKBENCH_DIR, 'server.js'));
const { checksumOf } = require(path.join(ROOT, 'src', 'core', 'canonical.js'));

const TMP_ABS = tmpAbs(`wb-${process.pid}`);
const TMP_W = tmpAbs(`wbw-${process.pid}`);

/** 阶段 B 规则书工作台前端稳定元素契约（首页工程入口 + 四区导航 + 历史 + 试跑台 + 源码）。 */
const REQUIRED_TESTIDS = [
  'btn-home', 'project-title', 'mode-badge', 'step-badge', 'project-home', 'recent-list',
  'project-list', 'example-list', 'new-project-name', 'btn-new-project', 'section-nav',
  'history-list', 'history-detail', 'book-main', 'confirm-dialog', 'confirm-accept',
];

// ---------------------------------------------------------------- 夹具

const FIXTURE_FILES = {
  'system.chalk': `MODULE app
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

function shaFile(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

// 写模式夹具：同源文件 + 迁移规格（Score.n 2→7）+ saves/ 目录
const MIGRATION_SPEC = {
  format: 'chalk-migrations',
  version: 1,
  schemas: {
    '1': { Score: ['id', 'n'], Stash: ['id', 'v'] },
    '2': { Score: ['id', 'n'], Stash: ['id', 'v'] },
  },
  migrations: [
    {
      from: 1, to: 2, description: 'Score.n: 2 -> 7',
      ops: [{ op: 'mapValues', table: 'Score', column: 'n', map: { '2': 7 }, default: 0 }],
    },
  ],
};

function writeFixturesW() {
  fs.mkdirSync(TMP_W, { recursive: true });
  for (const name of Object.keys(FIXTURE_FILES)) {
    fs.writeFileSync(path.join(TMP_W, name), FIXTURE_FILES[name], 'utf8');
  }
  fs.mkdirSync(path.join(TMP_W, 'migrations'), { recursive: true });
  fs.writeFileSync(path.join(TMP_W, 'migrations', 'chalk-migrations.json'),
    JSON.stringify(MIGRATION_SPEC, null, 2), 'utf8');
  fs.mkdirSync(path.join(TMP_W, 'saves'), { recursive: true });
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

function requestOn(p, reqPath, options = {}) {
  const method = options.method || 'GET';
  const body = options.body === undefined ? null
    : (typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
  const headers = Object.assign({}, options.headers || {});
  if (body != null) {
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = String(Buffer.byteLength(body));
  }
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: p, method, path: reqPath, headers }, (res) => {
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

function request(reqPath, options = {}) {
  return requestOn(port, reqPath, options);
}

async function invokeOn(p, method, input, headers) {
  const r = await requestOn(p, '/api/invoke', { method: 'POST', body: { method, input }, headers });
  let json = null;
  try { json = JSON.parse(r.body); } catch (e) { json = null; }
  return { status: r.status, json, raw: r.body, headers: r.headers };
}

async function invoke(method, input, headers) {
  return invokeOn(port, method, input, headers);
}

// ---------------------------------------------------------------- 共享上下文

const ctx = { workspaceId: null, hashes: null, modeInfo: null };
const wctx = {
  port: 0, workspaceId: null, savePath: 'saves/wb.save.json', oldSavePath: 'saves/old.save.json',
  oldHash: null, migratedChecksum: null,
};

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

// 冻结规范 CHALK-SPEC-v0.1 的 WB-10 证据字样（逐字保留；本用例在阶段 B 已按新界面重写）：
//   A01 GET / 返回 200 HTML，引用 app.js/styles.css，含只读徽标与页面标记
test('A01 GET / 返回 200 HTML：规则工程入口 + 四区导航 + 历史 + 确认框（阶段 B 契约）', async () => {
  const r = await request('/');
  assertEq(r.status, 200, 'HTTP 状态');
  assertHas(r.headers['content-type'], 'text/html', 'Content-Type');
  assertHas(r.body, '<!DOCTYPE html>', 'HTML 文档标记');
  assertHas(r.body, '/app.js', '引用 app.js');
  assertHas(r.body, '/styles.css', '引用 styles.css');
  assertHas(r.body, 'CHALK 规则书工作台', '页面标题');
  assertHas(r.body, 'id="app"', '应用根标记');
  assertHas(r.body, '规则工程', '工程入口文案');
  for (const sec of ['content', 'state', 'rules', 'actions', 'source']) {
    assertHas(r.body, `data-section="${sec}"`, `四区导航: ${sec}`);
  }
  assertHas(r.body, '内容', '内容区');
  assertHas(r.body, '状态', '状态区');
  assertHas(r.body, '规则', '规则区');
  assertHas(r.body, '动作', '动作区');
  assertHas(r.body, '源码', '源码区');
  assertHas(r.body, '历史', '历史栏');
  assertHas(r.body, 'id="confirm-dialog"', '确认对话框');
  for (const tid of REQUIRED_TESTIDS) {
    assertHas(r.body, `data-testid="${tid}"`, `data-testid 契约: ${tid}`);
  }
  // 旧 API 面板与教程式提示不再出现
  for (const legacy of ['MVP', '对象树', '命令控制台', '存档面板', '只读模式', '打开工作区后', '请选择命令', '在对象树中点击']) {
    assert(!r.body.includes(legacy), `页面不应再出现「${legacy}」`);
  }
});

test('A05 只读模式 GET/HEAD /api/mode：mode=readonly、writeMethods=[]、17 个只读方法', async () => {
  const r = await request('/api/mode');
  assertEq(r.status, 200, 'HTTP 状态');
  assertHas(r.headers['content-type'], 'application/json', 'Content-Type');
  const info = JSON.parse(r.body);
  assertEq(info.ok, true, 'ok');
  assertEq(info.mode, 'readonly', 'mode');
  assertEq(info.enableWrite, false, 'enableWrite');
  assertEq(info.apiVersion, '1.0', 'apiVersion');
  assertEq(info.writeMethods, [], '只读模式不经 /api/mode 暴露写方法');
  assertEq(info.readonlyMethods.length, 17, 'readonlyMethods 数量');
  for (const m of ['workspace.source', 'save.list', 'save.inspect', 'save.verify', 'save.replay', 'analyze.prove']) {
    assert(info.readonlyMethods.includes(m), `readonlyMethods 应含 ${m}`);
  }
  for (const m of ['command.execute', 'save.save', 'save.load', 'save.migrate']) {
    assert(!info.readonlyMethods.includes(m), `readonlyMethods 不得含写方法 ${m}`);
  }
  assert(!r.body.includes('allowWrite'), '自描述不泄露 Host 构造细节');
  ctx.modeInfo = info;
  const head = await request('/api/mode', { method: 'HEAD' });
  assertEq(head.status, 200, 'HEAD 状态');
  assertEq(head.body, '', 'HEAD 无响应体');
  assertEq(head.headers['content-length'], String(Buffer.byteLength(r.body)), 'HEAD Content-Length 与 GET 一致');

  // 规范 §8.1：/api/mode 与 /api/invoke 同受同源校验约束（跨源 GET/HEAD 一律 403）
  const cross = await request('/api/mode', { headers: { Origin: 'http://evil.example' } });
  assertEq(cross.status, 403, '跨源 GET /api/mode 状态');
  assertEq(JSON.parse(cross.body).code, 'E_WB_CROSS_ORIGIN', '跨源 GET /api/mode code');
  const crossHead = await request('/api/mode', { method: 'HEAD', headers: { Origin: 'http://evil.example' } });
  assertEq(crossHead.status, 403, '跨源 HEAD /api/mode 状态');
  const sameOrigin = await request('/api/mode', { headers: { Origin: `http://127.0.0.1:${port}` } });
  assertEq(sameOrigin.status, 200, '同源 GET /api/mode 状态');
  assertEq(JSON.parse(sameOrigin.body).mode, 'readonly', '同源 GET /api/mode mode');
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

// 冻结规范 CHALK-SPEC-v0.1 的 WB-06 证据字样（逐字保留；本用例在阶段 B 已按新前端重写）：
//   A04 前端静态检查：无外链/innerHTML/eval；写方法仅经 invokeWrite（confirm:true）
test('A04 前端静态检查：无外链/HTML 注入；写请求统一带 confirm:true；只走同源工程/会话接口', async () => {
  const html = (await request('/')).body;
  const js = (await request('/app.js')).body;
  const css = (await request('/styles.css')).body;
  const man = await request('/manual.html');
  for (const [label, text] of [['index.html', html], ['app.js', js], ['styles.css', css], ['manual.html', man.body]]) {
    assert(!/https?:\/\//i.test(text), `${label} 不得含外部 http(s) URL`);
  }
  assert(!/innerHTML/i.test(js), 'app.js 不得使用 innerHTML');
  assert(!/outerHTML/i.test(js), 'app.js 不得使用 outerHTML');
  assert(!/insertAdjacentHTML/i.test(js), 'app.js 不得使用 insertAdjacentHTML');
  assert(!/\beval\s*\(/.test(js), 'app.js 不得使用 eval');
  assert(!/new\s+Function\s*\(/.test(js), 'app.js 不得使用 new Function');
  assert(!/document\.write\s*\(/.test(js), 'app.js 不得使用 document.write');
  assert(!/require\s*\(/.test(js) && !/\bimport\s/.test(js), 'app.js 不得 require/import');
  assert(!/XMLHttpRequest/.test(js), 'app.js 不应用 XMLHttpRequest 直连');
  // 前端只经同源工程/会话/源码接口；Host 只读调用仍经 /api/invoke
  assertHas(js, "'/api/invoke'", 'app.js 经 /api/invoke 调 Host 只读方法');
  assertHas(js, "'/api/mode'", 'app.js 经 /api/mode 发现模式');
  for (const marker of ['/api/projects', '/api/project/open', '/api/project/new',
    '/api/session/execute', '/api/session/goto', '/api/session/replay', '/api/source/']) {
    assertHas(js, marker, `app.js 应使用 ${marker}`);
  }
  assertHas(js, 'openConfirm', '写前确认对话框');
  const confirms = (js.match(/confirm:\s*true/g) || []).length;
  assert(confirms >= 3, `执行/退回/保存规则书均应显式带 confirm:true（实际 ${confirms} 处）`);
  // 前端不直接调用 Host 写方法（写入只经服务端应用层，仍由 Host 判定）
  for (const w of ['command.execute', 'save.save', 'save.load', 'save.migrate']) {
    assert(!js.includes(`'${w}'`), `app.js 不应直接调用写方法 ${w}`);
  }
  // 无教程式操作提示文案
  for (const hint of ['点击', '请先打开', '请选择', '打开工作区后']) {
    assert(!html.includes(hint) && !js.includes(hint), `不应出现教程式提示「${hint}」`);
  }
  // 内置手册仍可访问（文档本阶段不改）
  assertEq(man.status, 200, '手册页面状态');
  assertHas(man.headers['content-type'], 'text/html', '手册 Content-Type');
  assertHas(man.body, 'CHALK Workbench · 手册', '手册标题');
  assertHas(man.body, '--args', '手册覆盖 PowerShell 传参用法');
});

// ================================================================
// B. Host API 透传（只读方法）
// ================================================================

test('B01 workspace.validate → 200 ok:true valid:true', async () => {
  const r = await invoke('workspace.validate', {
    systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'],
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
    systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'],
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
  assertEq(w.systemFile, 'system.chalk', 'systemFile');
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

test('B12 R4 只读白名单方法抵达 Host：workspace.source/save.list/inspect/verify/replay/analyze.prove', async () => {
  const src = await invoke('workspace.source', { workspaceId: ctx.workspaceId, module: 'app' });
  assertEq(src.status, 200, 'workspace.source 状态');
  assertEnvelope(src.json, 'workspace.source');
  assertEq(src.json.ok, true, `workspace.source ok（${src.json.code}: ${src.json.message}）`);
  assertHas(src.json.data.source, 'COMMAND Up', 'workspace.source 返回入口模块源码');
  assertEq(src.json.data.module, 'app', 'module');
  assertEq(src.json.data.entry, true, 'entry');

  const list = await invoke('save.list', { workspaceId: ctx.workspaceId });
  assertEq(list.status, 200, 'save.list 状态');
  assertEnvelope(list.json, 'save.list');
  assertEq(list.json.ok, true, `save.list ok（${list.json.code}: ${list.json.message}）`);
  assertEq(list.json.data.saves, [], '只读夹具目录无存档');
  assertEq(list.json.data.total, 0, 'total');

  const insp = await invoke('save.inspect', { workspaceId: ctx.workspaceId, savePath: 'saves/none.save.json' });
  assertEq(insp.status, 200, 'save.inspect 状态');
  assertEnvelope(insp.json, 'save.inspect');
  assertEq(insp.json.ok, false, '不存在的存档应失败');
  assert(insp.json.code !== 'E_WB_READONLY', `save.inspect 不得报 E_WB_READONLY（${insp.json.code}）`);

  const ver = await invoke('save.verify', { workspaceId: ctx.workspaceId, savePath: 'saves/none.save.json' });
  assertEq(ver.status, 200, 'save.verify 状态');
  assertEnvelope(ver.json, 'save.verify');
  assert(ver.json.code !== 'E_WB_READONLY', `save.verify 不得报 E_WB_READONLY（${ver.json.code}）`);

  const rep = await invoke('save.replay', { workspaceId: ctx.workspaceId, savePath: 'saves/none.save.json' });
  assertEq(rep.status, 200, 'save.replay 状态');
  assertEnvelope(rep.json, 'save.replay');
  assert(rep.json.code !== 'E_WB_READONLY', `save.replay 不得报 E_WB_READONLY（${rep.json.code}）`);

  const pr = await invoke('analyze.prove', { workspaceId: ctx.workspaceId, relation: 'Item', tuple: [1, 'Sword', 20] });
  assertEq(pr.status, 200, 'analyze.prove 状态');
  assertEnvelope(pr.json, 'analyze.prove');
  assertEq(pr.json.ok, true, `analyze.prove ok（${pr.json.code}: ${pr.json.message}）`);
  assertEq(pr.json.data.proven, true, 'proven');
  assertEq(pr.json.data.proof.kind, 'fact', 'proof.kind');
  assertEq(pr.json.data.proof.source.kind, 'table', 'proof.source.kind');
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

test('C03 只读模式写方法即使带 confirm:true 仍 403 E_WB_READONLY（白名单判定先于 confirm 门）', async () => {
  const attempts = [
    ['command.execute', { workspaceId: ctx.workspaceId, command: 'Up', args: { who: 1, k: 2 }, expectedRevision: 0, requestId: 'e2e-ro-c', confirm: true }],
    ['save.save', { workspaceId: ctx.workspaceId, expectedRevision: 0, requestId: 'e2e-ro-s', savePath: 'saves/ro.save.json', confirm: true }],
    ['save.load', { workspaceId: ctx.workspaceId, expectedRevision: 0, requestId: 'e2e-ro-l', savePath: 'saves/ro.save.json', confirm: true }],
    ['save.migrate', { workspaceId: ctx.workspaceId, savePath: 'saves/ro.save.json', toVersion: 2, expectedRevision: 0, requestId: 'e2e-ro-m', confirm: true }],
    ['evil.write', { workspaceId: ctx.workspaceId, confirm: true }],
  ];
  for (const [method, input] of attempts) {
    const r = await invoke(method, input);
    assertEq(r.status, 403, `${method} 应 403`);
    assertEq(r.json.ok, false, `${method} ok`);
    assertEq(r.json.code, 'E_WB_READONLY', `${method} code`);
    assertEq(r.json.phase, 'workbench', `${method} phase`);
    assert(!Object.prototype.hasOwnProperty.call(r.json, 'data'), `${method} 不应触达 Host`);
  }
  assert(!fs.existsSync(path.join(TMP_ABS, 'saves')), '只读模式不得创建 saves 目录');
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

function cliGet(port, p) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method: 'GET', path: p }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

function killCli(cli) {
  try { cli.child.kill(); } catch (e) { /* ignore */ }
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 2000);
    cli.child.once('exit', () => { clearTimeout(t); resolve(); });
  });
}

// 冻结规范 CHALK-SPEC-v0.1 的 WB-05 证据字样（逐字保留；缺省模式在阶段 B 由只读改为写模式，--readonly 可回退）：
//   E01 CLI：node workbench/server.js --root <dir> --port 0 打印 URL 并只监听 127.0.0.1
test('E01 CLI：node workbench/server.js --root <dir> --port 0 缺省写模式（写入需确认）并只监听 127.0.0.1；--readonly 只读', async () => {
  const cli = await startCli(['--root', TMP_ABS, '--port', '0']);
  try {
    assertHas(cli.url, 'http://127.0.0.1:', 'stdout 打印的监听 URL');
    assert(cli.port > 0, `端口应为临时端口，实际 ${cli.port}`);
    assertHas(cli.getOutput(), '写模式', 'stdout 标明写模式');
    const r = await cliGet(cli.port, '/');
    assertEq(r.status, 200, 'CLI 服务的 GET / 状态');
    assertHas(r.body, '规则工程', 'CLI 服务返回工作台页面');
    const mode = await cliGet(cli.port, '/api/mode');
    assertEq(JSON.parse(mode.body).mode, 'write', 'CLI 缺省为写模式');
    assertEq(JSON.parse(mode.body).enableWrite, true, 'CLI 缺省 enableWrite');

    const wl = await invokeOn(cli.port, 'workspace.list', {});
    assertEq(wl.status, 200, 'CLI 服务 workspace.list 状态');
    assertEq(wl.json.ok, true, 'CLI 服务 workspace.list ok');
    const gated = await invokeOn(cli.port, 'save.save', {
      workspaceId: 'w', expectedRevision: 0, requestId: 'e2e-cli-gate',
    });
    assertEq(gated.status, 403, '写模式缺 confirm 状态');
    assertEq(gated.json.code, 'E_WB_CONFIRM_REQUIRED', '写模式缺 confirm code');

    // CLI 进程只监听回环地址
    const src = fs.readFileSync(path.join(WORKBENCH_DIR, 'server.js'), 'utf8');
    assertHas(src, "HOST_BIND = '127.0.0.1'", 'server.js 绑定 127.0.0.1 常量');
    assert(!src.includes("'0.0.0.0'"), 'server.js 不得绑定 0.0.0.0');
  } finally {
    await killCli(cli);
  }

  const ro = await startCli(['--root', TMP_ABS, '--port', '0', '--readonly']);
  try {
    assertHas(ro.getOutput(), '只读模式', '--readonly stdout 标明只读');
    const mode = await cliGet(ro.port, '/api/mode');
    const info = JSON.parse(mode.body);
    assertEq(info.mode, 'readonly', '--readonly 自描述 mode');
    assertEq(info.writeMethods.length, 0, '--readonly 不暴露写方法');
    const gated = await invokeOn(ro.port, 'command.execute', { workspaceId: 'w', command: 'x', args: {}, confirm: true });
    assertEq(gated.status, 403, '--readonly 写方法状态');
    assertEq(gated.json.code, 'E_WB_READONLY', '--readonly 写方法码');
  } finally {
    await killCli(ro);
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
  assertEq(entries, ['content.chalkc', 'lib.chalk', 'system.chalk'], '夹具目录内容');
});

// ================================================================
// G. R4-10 写模式：七步旅程（独立服务 + 独立夹具根 tests/.tmp-wbw-<pid>）
// ================================================================

test('G01 写模式 GET /api/mode：mode=write、writeMethods 4 个、只读白名单与只读服务一致', async () => {
  const r = await requestOn(wctx.port, '/api/mode');
  assertEq(r.status, 200, 'HTTP 状态');
  const info = JSON.parse(r.body);
  assertEq(info.ok, true, 'ok');
  assertEq(info.mode, 'write', 'mode');
  assertEq(info.enableWrite, true, 'enableWrite');
  assertEq(info.apiVersion, '1.0', 'apiVersion');
  assertEq(info.writeMethods, ['command.execute', 'save.save', 'save.load', 'save.migrate'], 'writeMethods');
  assertEq(info.readonlyMethods, ctx.modeInfo.readonlyMethods, '只读白名单与只读服务一致');
});

test('G02 写模式 confirm 门：写方法缺 confirm:true → 403 E_WB_CONFIRM_REQUIRED（不触达 Host）', async () => {
  const cases = [
    ['command.execute', { workspaceId: 'w-none', command: 'Up', args: { who: 1, k: 2 }, expectedRevision: 0, requestId: 'e2e-gate-1' }],
    ['command.execute', { workspaceId: 'w-none', command: 'Up', args: { who: 1, k: 2 }, expectedRevision: 0, requestId: 'e2e-gate-2', confirm: false }],
    ['command.execute', { workspaceId: 'w-none', command: 'Up', args: { who: 1, k: 2 }, expectedRevision: 0, requestId: 'e2e-gate-3', confirm: 'true' }],
    ['save.save', { workspaceId: 'w-none', expectedRevision: 0, requestId: 'e2e-gate-4' }],
    ['save.load', { workspaceId: 'w-none', expectedRevision: 0, requestId: 'e2e-gate-5', savePath: 'saves/wb.save.json' }],
    ['save.migrate', { workspaceId: 'w-none', savePath: 'saves/wb.save.json', toVersion: 2, expectedRevision: 0, requestId: 'e2e-gate-6' }],
  ];
  for (const [method, input] of cases) {
    const r = await invokeOn(wctx.port, method, input);
    assertEq(r.status, 403, `${method}(${JSON.stringify(input.confirm)}) 状态`);
    assert(r.json && typeof r.json === 'object', `${method}: JSON`);
    assertEq(r.json.ok, false, `${method}: ok`);
    assertEq(r.json.code, 'E_WB_CONFIRM_REQUIRED', `${method}: code`);
    assertEq(r.json.phase, 'workbench', `${method}: phase`);
    assert(!Object.prototype.hasOwnProperty.call(r.json, 'data'), `${method}: 不应触达 Host`);
  }
  const evil = await invokeOn(wctx.port, 'evil.write', { workspaceId: 'w-none', confirm: true });
  assertEq(evil.status, 403, '未知方法状态');
  assertEq(evil.json.code, 'E_WB_READONLY', '未知方法仍按白名单拒绝');
});

test('G03 写模式 workspace.open：revision 0、Host schemaVersion 2、跨源仍拒绝', async () => {
  const r = await invokeOn(wctx.port, 'workspace.open', { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'workspace.open');
  assertEq(r.json.ok, true, `open ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.revision, 0, 'revision');
  assertEq(r.json.data.schemaVersion, 2, 'schemaVersion 透传');
  wctx.workspaceId = r.json.data.workspaceId;
  const cross = await invokeOn(wctx.port, 'workspace.list', {}, { Origin: 'http://evil.example' });
  assertEq(cross.status, 403, '跨源状态');
  assertEq(cross.json.code, 'E_WB_CROSS_ORIGIN', '跨源 code');
});

test('G04 命令控制台数据源：objects.describe Up 参数 + command.dryRun 可用且不改 revision', async () => {
  const d = await invokeOn(wctx.port, 'objects.describe', { workspaceId: wctx.workspaceId, kind: 'command', name: 'Up' });
  assertEq(d.status, 200, 'describe 状态');
  assertEq(d.json.ok, true, `describe ok（${d.json.code}: ${d.json.message}）`);
  assertEq(d.json.data.operation, 'Add', 'operation');
  assertEq(d.json.data.params.map((p) => p.name), ['who', 'k'], '参数名');
  assertEq(d.json.data.params.map((p) => p.type), ['Int', 'Int'], '参数类型');
  const dry = await invokeOn(wctx.port, 'command.dryRun', { workspaceId: wctx.workspaceId, command: 'Up', args: { who: 1, k: 2 } });
  assertEq(dry.status, 200, 'dryRun 状态');
  assertEq(dry.json.ok, true, `dryRun ok（${dry.json.code}: ${dry.json.message}）`);
  assertEq(dry.json.data.available, true, 'available');
  assertEq(dry.json.data.operation, 'Add', 'dryRun operation');
  assertEq(dry.json.revision, 0, 'dryRun 不改 revision');
});

test('G05 command.execute（confirm + expectedRevision + requestId）：提交、diff、同 requestId 幂等、改参重复拒绝', async () => {
  const input = {
    workspaceId: wctx.workspaceId, command: 'Up', args: { who: 1, k: 2 },
    expectedRevision: 0, requestId: 'e2e-cmd-1', confirm: true,
  };
  const r = await invokeOn(wctx.port, 'command.execute', input);
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'command.execute');
  assertEq(r.json.ok, true, `execute ok（${r.json.code}: ${r.json.message}）`);
  assertEq(r.json.revision, 1, '信封 revision');
  const res = r.json.data.result;
  assertEq(res.status, 'committed', 'status');
  assertEq(res.command, 'Up', 'command');
  assertEq(res.operation, 'Add', 'operation');
  assertEq(res.revisionBefore, 0, 'revisionBefore');
  assertEq(res.revisionAfter, 1, 'revisionAfter');
  assertEq(res.requestId, 'e2e-cmd-1', 'requestId 回显');
  assertEq(res.diff, [{ table: 'Score', added: [[1, 2]], removed: [], changed: [] }], 'diff 按表分组');
  assertEq(res.rngDraws, [], '无 RANDOM 抽取');

  const again = await invokeOn(wctx.port, 'command.execute', input);
  assertEq(again.json.ok, true, '同 requestId 重放 ok');
  assertEq(again.json.revision, 1, '重放不推进 revision');
  assertEq(again.json.data.result, res, '重放结果深度相等');

  const dup = await invokeOn(wctx.port, 'command.execute', Object.assign({}, input, { args: { who: 2, k: 3 } }));
  assertEq(dup.status, 200, '同 requestId 改参 HTTP 状态');
  assertEnvelope(dup.json, 'command.execute(dup)');
  assertEq(dup.json.ok, false, '同 requestId 改参 ok');
  assertEq(dup.json.code, 'E_HOST_DUPLICATE_REQUEST', '同 requestId 改参 code');
  assertEq(dup.json.revision, 1, '重复请求不推进 revision');
});

test('G06 E_STALE_REVISION：过期 expectedRevision 拒绝且无状态变化（不自动重试）', async () => {
  const r = await invokeOn(wctx.port, 'command.execute', {
    workspaceId: wctx.workspaceId, command: 'Up', args: { who: 9, k: 9 },
    expectedRevision: 0, requestId: 'e2e-cmd-stale', confirm: true,
  });
  assertEq(r.status, 200, 'HTTP 状态');
  assertEnvelope(r.json, 'command.execute(stale)');
  assertEq(r.json.ok, false, 'ok');
  assertEq(r.json.code, 'E_STALE_REVISION', 'code');
  assertEq(r.json.data.expectedRevision, 0, 'data.expectedRevision');
  assertEq(r.json.data.currentRevision, 1, 'data.currentRevision');
  const q = await invokeOn(wctx.port, 'query.run', {
    workspaceId: wctx.workspaceId, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY id ASC',
  });
  assertEq(q.json.ok, true, 'Score 查询 ok');
  assertEq(q.json.data.rows, [[1, 2]], '过期请求无状态变化');
  assertEq(q.json.revision, 1, 'revision 仍为 1');
});

test('G07 save.save → save.list / inspect / verify / replay 全程一致', async () => {
  const save = await invokeOn(wctx.port, 'save.save', {
    workspaceId: wctx.workspaceId, savePath: wctx.savePath, expectedRevision: 1, requestId: 'e2e-save-1', confirm: true,
  });
  assertEq(save.status, 200, 'save.save 状态');
  assertEnvelope(save.json, 'save.save');
  assertEq(save.json.ok, true, `save.save ok（${save.json.code}: ${save.json.message}）`);
  assertEq(save.json.data.saveId, wctx.savePath, 'saveId');
  assertEq(save.json.data.savePath, wctx.savePath, 'savePath');
  assertEq(save.json.data.revision, 1, 'data.revision');
  assertEq(save.json.data.formatVersion, 1, 'formatVersion');
  assert(/^fnv1a:[0-9a-f]{8}$/.test(save.json.data.checksum), 'checksum 形态');
  const abs = path.join(TMP_W, wctx.savePath);
  assert(fs.existsSync(abs), '存档已落盘');
  const doc = JSON.parse(fs.readFileSync(abs, 'utf8'));
  assertEq(doc.schemaVersion, 2, '存档写入 Host schemaVersion');
  assertEq(doc.revision, 1, '存档 revision');
  assertEq(doc.actionLog.length, 1, 'actionLog 1 条');
  assertEq(doc.checksum, save.json.data.checksum, '存档 checksum 与返回一致');

  const list = await invokeOn(wctx.port, 'save.list', { workspaceId: wctx.workspaceId });
  assertEq(list.status, 200, 'save.list 状态');
  assertEnvelope(list.json, 'save.list');
  assertEq(list.json.ok, true, `save.list ok（${list.json.code}: ${list.json.message}）`);
  const item = list.json.data.saves.find((s) => s.saveId === wctx.savePath);
  assert(item, `save.list 应含 ${wctx.savePath}`);
  assertEq(item.valid, true, 'valid');
  assertEq(item.schemaVersion, 2, 'schemaVersion');
  assertEq(item.revision, 1, 'revision');
  assertEq(item.actionLogCount, 1, 'actionLogCount');
  assertEq(item.checksum, save.json.data.checksum, 'checksum');

  const insp = await invokeOn(wctx.port, 'save.inspect', { workspaceId: wctx.workspaceId, savePath: wctx.savePath });
  assertEq(insp.status, 200, 'save.inspect 状态');
  assertEnvelope(insp.json, 'save.inspect');
  assertEq(insp.json.ok, true, `save.inspect ok（${insp.json.code}: ${insp.json.message}）`);
  assertEq(insp.json.data.revision, 1, 'inspect revision');
  assertEq(insp.json.data.schemaVersion, 2, 'inspect schemaVersion');
  assertEq(insp.json.data.tables.Score, 1, 'inspect tables.Score');
  assertEq(insp.json.data.actionLogCount, 1, 'inspect actionLogCount');

  const ver = await invokeOn(wctx.port, 'save.verify', { workspaceId: wctx.workspaceId, savePath: wctx.savePath });
  assertEq(ver.status, 200, 'save.verify 状态');
  assertEnvelope(ver.json, 'save.verify');
  assertEq(ver.json.ok, true, `save.verify ok（${ver.json.code}: ${ver.json.message}）`);
  assertEq(ver.json.data.valid, true, 'valid');
  assertEq(ver.json.data.checksumOk, true, 'checksumOk');
  assertEq(ver.json.data.contractOk, true, 'contractOk');
  assertEq(ver.json.data.invariantsOk, true, 'invariantsOk');
  assertEq(ver.json.data.diagnostics, [], 'verify 无诊断');

  const rep = await invokeOn(wctx.port, 'save.replay', { workspaceId: wctx.workspaceId, savePath: wctx.savePath });
  assertEq(rep.status, 200, 'save.replay 状态');
  assertEnvelope(rep.json, 'save.replay');
  assertEq(rep.json.ok, true, `save.replay ok（${rep.json.code}: ${rep.json.message}）`);
  assertEq(rep.json.data.steps, 1, 'replay steps');
  assertEq(rep.json.data.revision, 1, 'replay revision');
  assertEq(rep.json.data.verified.steps, 1, 'verified.steps');
  assert(Array.isArray(rep.json.data.verified.tables) && rep.json.data.verified.tables.includes('Score'), 'verified.tables');
  for (const k of ['rng', 'revision', 'actionLog', 'factsPerStep']) {
    assertEq(rep.json.data.verified[k], true, `verified.${k}`);
  }
});

test('G08 第二次命令推进 revision=2 → save.load 确认门与回载（替换当前实例）', async () => {
  const ex2 = await invokeOn(wctx.port, 'command.execute', {
    workspaceId: wctx.workspaceId, command: 'Up', args: { who: 2, k: 3 },
    expectedRevision: 1, requestId: 'e2e-cmd-2', confirm: true,
  });
  assertEq(ex2.status, 200, 'execute2 状态');
  assertEnvelope(ex2.json, 'command.execute(2)');
  assertEq(ex2.json.ok, true, `execute2 ok（${ex2.json.code}: ${ex2.json.message}）`);
  assertEq(ex2.json.revision, 2, 'revision 2');
  assertEq(ex2.json.data.result.diff, [{ table: 'Score', added: [[2, 3]], removed: [], changed: [] }], 'diff2');

  const noConfirm = await invokeOn(wctx.port, 'save.load', {
    workspaceId: wctx.workspaceId, savePath: wctx.savePath, expectedRevision: 2, requestId: 'e2e-load-0',
  });
  assertEq(noConfirm.status, 403, 'save.load 缺 confirm 状态');
  assertEq(noConfirm.json.code, 'E_WB_CONFIRM_REQUIRED', 'save.load 缺 confirm code');

  const load = await invokeOn(wctx.port, 'save.load', {
    workspaceId: wctx.workspaceId, savePath: wctx.savePath, expectedRevision: 2, requestId: 'e2e-load-1', confirm: true,
  });
  assertEq(load.status, 200, 'save.load 状态');
  assertEnvelope(load.json, 'save.load');
  assertEq(load.json.ok, true, `save.load ok（${load.json.code}: ${load.json.message}）`);
  assertEq(load.json.revision, 1, 'load 后信封 revision 回到 1');
  assertEq(load.json.data.revision, 1, 'data.revision');
  assertEq(load.json.data.saveId, wctx.savePath, 'saveId');
  assertEq(load.json.data.summary.tables.Score, 1, 'Score 1 行');
  assertEq(load.json.data.summary.actionLogCount, 1, 'actionLogCount');

  const q = await invokeOn(wctx.port, 'query.run', {
    workspaceId: wctx.workspaceId, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY id ASC',
  });
  assertEq(q.json.data.rows, [[1, 2]], '当前实例数据已回到存档状态');
  const wl = await invokeOn(wctx.port, 'workspace.list', {});
  const w = wl.json.data.workspaces.find((x) => x.workspaceId === wctx.workspaceId);
  assertEq(w.revision, 1, 'workspace.list revision 1');
});

test('G09 save.migrate：旧档列表/校验 → dryRun 预览 → 失败原档不变 → 执行 → 迁后校验/重放', async () => {
  const wbAbs = path.join(TMP_W, wctx.savePath);
  const oldAbs = path.join(TMP_W, wctx.oldSavePath);
  const doc = JSON.parse(fs.readFileSync(wbAbs, 'utf8'));
  doc.schemaVersion = 1;
  doc.revision = 0;
  doc.actionLog = [];
  doc.rng = { seed: 0, state: 0 };
  doc.tables.Score = [[1, 2]];
  const body = {};
  for (const k of Object.keys(doc)) if (k !== 'checksum') body[k] = doc[k];
  doc.checksum = checksumOf(body);
  fs.writeFileSync(oldAbs, JSON.stringify(doc), 'utf8');
  wctx.oldHash = shaFile(oldAbs);

  const list0 = await invokeOn(wctx.port, 'save.list', { workspaceId: wctx.workspaceId });
  assertEq(list0.json.ok, true, 'save.list ok');
  const oldItem = list0.json.data.saves.find((s) => s.saveId === wctx.oldSavePath);
  assert(oldItem, `列表应含 ${wctx.oldSavePath}`);
  assertEq(oldItem.valid, false, '旧档未迁移前 valid:false');
  assertEq(oldItem.schemaVersion, 1, '旧档 schemaVersion 1');
  assertEq(oldItem.error && oldItem.error.code, 'E_MIGRATION_REQUIRED', '旧档 error.code');
  assertEq(oldItem.checksum, doc.checksum, '旧档 checksum');

  const insp0 = await invokeOn(wctx.port, 'save.inspect', { workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath });
  assertEq(insp0.json.ok, true, `inspect 旧档 ok（${insp0.json.code}: ${insp0.json.message}）`);
  assertEq(insp0.json.data.schemaVersion, 1, 'inspect schemaVersion 1');
  assertEq(insp0.json.data.revision, 0, 'inspect revision 0');

  const ver0 = await invokeOn(wctx.port, 'save.verify', { workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath });
  assertEq(ver0.status, 200, 'verify 旧档状态');
  assertEq(ver0.json.ok, true, 'verify 对无效存档仍 ok:true');
  assertEq(ver0.json.data.valid, false, 'verify valid:false');
  assert(ver0.json.data.diagnostics.some((d) => d.code === 'E_MIGRATION_REQUIRED'), 'verify 诊断含 E_MIGRATION_REQUIRED');

  const dryGate = await invokeOn(wctx.port, 'save.migrate', {
    workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath, toVersion: 2, dryRun: true,
    expectedRevision: 1, requestId: 'e2e-mig-gate',
  });
  assertEq(dryGate.status, 403, 'dryRun 缺 confirm 状态');
  assertEq(dryGate.json.code, 'E_WB_CONFIRM_REQUIRED', 'dryRun 缺 confirm code');

  const dry = await invokeOn(wctx.port, 'save.migrate', {
    workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath, toVersion: 2, dryRun: true,
    expectedRevision: 1, requestId: 'e2e-mig-dry', confirm: true,
  });
  assertEq(dry.status, 200, 'dryRun 状态');
  assertEnvelope(dry.json, 'save.migrate(dryRun)');
  assertEq(dry.json.ok, true, `dryRun ok（${dry.json.code}: ${dry.json.message}）`);
  assertEq(dry.json.data.result, 'dry-run', 'result');
  assertEq(dry.json.data.fromVersion, 1, 'fromVersion');
  assertEq(dry.json.data.toVersion, 2, 'toVersion');
  assertEq(dry.json.data.steps.length, 1, 'steps 长度');
  assertEq(dry.json.data.steps[0].from, 1, 'step.from');
  assertEq(dry.json.data.steps[0].to, 2, 'step.to');
  assertEq(dry.json.data.steps[0].ops, ['mapValues'], 'step.ops');
  assert(/^fnv1a:[0-9a-f]{8}$/.test(dry.json.data.checksum), 'dryRun 目标 checksum');
  assertEq(shaFile(oldAbs), wctx.oldHash, 'dryRun 不改原档');
  assertEq(JSON.parse(fs.readFileSync(oldAbs, 'utf8')).schemaVersion, 1, 'dryRun 后原档 schemaVersion 仍 1');

  const bad = await invokeOn(wctx.port, 'save.migrate', {
    workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath, toVersion: 1, dryRun: false,
    expectedRevision: 1, requestId: 'e2e-mig-bad', confirm: true,
  });
  assertEq(bad.status, 200, '失败迁移状态');
  assertEnvelope(bad.json, 'save.migrate(bad)');
  assertEq(bad.json.ok, false, '失败迁移 ok');
  assertEq(bad.json.code, 'E_MIGRATION_VERSION', '失败迁移 code');
  assertEq(bad.json.data.toVersion, 1, 'data.toVersion');
  assertEq(bad.json.data.expectedVersion, 2, 'data.expectedVersion');
  assertEq(shaFile(oldAbs), wctx.oldHash, '失败迁移不改原档');

  const mig = await invokeOn(wctx.port, 'save.migrate', {
    workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath, toVersion: 2, dryRun: false,
    expectedRevision: 1, requestId: 'e2e-mig-1', confirm: true,
  });
  assertEq(mig.status, 200, 'migrate 状态');
  assertEnvelope(mig.json, 'save.migrate');
  assertEq(mig.json.ok, true, `migrate ok（${mig.json.code}: ${mig.json.message}）`);
  assertEq(mig.json.data.result, 'migrated', 'result');
  assertEq(mig.json.data.fromVersion, 1, 'fromVersion');
  assertEq(mig.json.data.toVersion, 2, 'toVersion');
  assertEq(mig.json.data.steps.length, 1, 'steps');
  assertEq(mig.json.data.checksum, dry.json.data.checksum, '执行与预览 checksum 一致');
  assertEq(mig.json.revision, 1, '迁移不改工作区 revision');
  wctx.migratedChecksum = mig.json.data.checksum;
  const docAfter = JSON.parse(fs.readFileSync(oldAbs, 'utf8'));
  assertEq(docAfter.schemaVersion, 2, '迁移后 schemaVersion 2');
  assertEq(docAfter.tables.Score, [[1, 7]], 'mapValues: n 2 -> 7');
  assertEq(docAfter.revision, 0, '迁移不改 revision');
  assertEq(docAfter.actionLog, [], '历史日志原样保留');
  assertEq(docAfter.checksum, wctx.migratedChecksum, '落盘 checksum 与返回一致');

  const migAgain = await invokeOn(wctx.port, 'save.migrate', {
    workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath, toVersion: 2, dryRun: false,
    expectedRevision: 1, requestId: 'e2e-mig-1', confirm: true,
  });
  assertEq(migAgain.json.ok, true, '同 requestId 幂等 ok');
  assertEq(migAgain.json.data.checksum, wctx.migratedChecksum, '幂等返回同一 checksum');

  const list1 = await invokeOn(wctx.port, 'save.list', { workspaceId: wctx.workspaceId });
  const oldItem1 = list1.json.data.saves.find((s) => s.saveId === wctx.oldSavePath);
  assert(oldItem1, '迁后列表仍含 old.save.json');
  assertEq(oldItem1.valid, true, '迁后 valid:true');
  assertEq(oldItem1.schemaVersion, 2, '迁后 schemaVersion 2');
  assertEq(oldItem1.checksum, wctx.migratedChecksum, '迁后列表 checksum');

  const ver1 = await invokeOn(wctx.port, 'save.verify', { workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath });
  assertEq(ver1.json.ok, true, '迁后 verify ok');
  assertEq(ver1.json.data.valid, true, '迁后 verify valid');

  // 迁后 replay：表数据被 mapValues 改写且历史日志为空 → 如实报告 E_SAVE_REPLAY_MISMATCH（规范 §3：历史日志不重写，不是迁移缺陷）
  const rep1 = await invokeOn(wctx.port, 'save.replay', { workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath });
  assertEq(rep1.status, 200, '迁后 replay HTTP 状态');
  assertEnvelope(rep1.json, 'save.replay(migrated)');
  assertEq(rep1.json.ok, false, '迁后 replay ok');
  assertEq(rep1.json.code, 'E_SAVE_REPLAY_MISMATCH', '迁后 replay code');
  assertEq(rep1.json.data.reason, 'final-save-tables', 'replay 不一致原因');
  assertEq(rep1.json.data.step, 0, 'replay 不一致步号');
  assertEq(rep1.json.data.totalSteps, 0, 'replay totalSteps');
  assertEq(rep1.json.data.expected, { Score: [[1, 7]], Stash: [] }, 'replay expected（存档数据：迁移后 Score 1 行）');
  assertEq(rep1.json.data.actual, { Score: [], Stash: [] }, 'replay actual（重放重建出的空表）');

  const insp1 = await invokeOn(wctx.port, 'save.inspect', { workspaceId: wctx.workspaceId, savePath: wctx.oldSavePath });
  assertEq(insp1.json.ok, true, '迁后 inspect ok');
  assertEq(insp1.json.data.schemaVersion, 2, '迁后 inspect schemaVersion 2');
  assertEq(insp1.json.data.tables.Score, 1, '迁后 inspect tables.Score');
});

test('G10 CLI --enable-write --schema-version 2：写模式启动与自描述；非法版本非 0 退出', async () => {
  const cli = await startCli(['--root', TMP_ABS, '--port', '0', '--enable-write', '--schema-version', '2']);
  try {
    await new Promise((resolve) => setTimeout(resolve, 50));
    assertHas(cli.getOutput(), '写模式', 'stdout 标明写模式');
    assertHas(cli.getOutput(), '系统契约版本: 2', 'stdout 打印系统契约版本');
    const mode = await requestOn(cli.port, '/api/mode');
    assertEq(mode.status, 200, '/api/mode 状态');
    const info = JSON.parse(mode.body);
    assertEq(info.mode, 'write', 'mode');
    assertEq(info.writeMethods, ['command.execute', 'save.save', 'save.load', 'save.migrate'], 'writeMethods');
    const gated = await invokeOn(cli.port, 'save.save', {
      workspaceId: 'w', expectedRevision: 0, requestId: 'e2e-cli-gate',
    });
    assertEq(gated.status, 403, 'CLI 写模式缺 confirm 状态');
    assertEq(gated.json.code, 'E_WB_CONFIRM_REQUIRED', 'CLI 写模式缺 confirm code');
  } finally {
    try { cli.child.kill(); } catch (e) { /* ignore */ }
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 2000);
      cli.child.once('exit', () => { clearTimeout(t); resolve(); });
    });
  }

  const run = (args) => new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join('workbench', 'server.js'), ...args], {
      cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let err = '';
    child.stderr.on('data', (c) => { err += c.toString('utf8'); });
    const timer = setTimeout(() => { try { child.kill(); } catch (e) { /* ignore */ } }, 8000);
    child.on('exit', (code) => { clearTimeout(timer); resolve({ code, err }); });
  });
  const bad = await run(['--root', TMP_ABS, '--schema-version', '0']);
  assert(bad.code !== 0, `--schema-version 0 应非 0 退出，实际 ${bad.code}`);
  assertHas(bad.err, 'schema-version', '非法版本提示');
});

// ================================================================

function cleanupDirs() {
  removeTmpDir(TMP_ABS);
  removeTmpDir(TMP_W, { quiet: true });
}

async function main() {
  writeFixtures();
  writeFixturesW();
  ctx.hashes = hashAll(TMP_ABS);

  let wb;
  let wbw;
  try {
    wb = await createWorkbenchServer({ root: TMP_ABS, port: 0 });
    wbw = await createWorkbenchServer({ root: TMP_W, port: 0, enableWrite: true, schemaVersion: 2 });
  } catch (e) {
    console.log(`FAIL - 启动 Workbench 服务失败: ${e && e.message}`);
    console.log(`WORKBENCH-E2E total=0 passed=0 failed=1`);
    cleanupDirs();
    process.exit(1);
  }
  port = wb.port;
  wctx.port = wbw.port;
  assert(port > 0, '只读服务端口');
  assert(wb.url === `http://127.0.0.1:${port}`, `监听 URL: ${wb.url}`);
  assert(wctx.port > 0, '写模式服务端口');
  assert(wbw.url === `http://127.0.0.1:${wctx.port}`, `写模式监听 URL: ${wbw.url}`);
  assert(wb.enableWrite === false, '只读服务 enableWrite');
  assert(wbw.enableWrite === true, '写模式服务 enableWrite');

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
  try { await wbw.close(); } catch (e) { /* ignore */ }
  cleanupDirs();

  console.log(`WORKBENCH-E2E total=${passed + failed} passed=${passed} failed=${failed}`);
  if (failed > 0) {
    for (const f of failures) console.log(`  - ${f.name}: ${f.error && f.error.message}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.log(`FAIL - 未捕获错误: ${e && e.stack ? e.stack : e}`);
  console.log(`WORKBENCH-E2E total=${passed + failed} passed=${passed} failed=${failed + 1}`);
  cleanupDirs();
  process.exit(1);
});
