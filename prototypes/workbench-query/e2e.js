#!/usr/bin/env node
'use strict';

/**
 * R2-8 查询组件原型 E2E（零第三方依赖，只用 Node 内置模块）。
 * 起临时端口 → 经桥调 Host API → 断言 R2 查询 API 形状（§6）+ 视图对象面 + 错误路径 + 边界静态扫描。
 * 逐项打印 PASS/FAIL；全通过退出码 0，否则 1。
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

const { startBridge } = require('./server');

const ROOT = path.resolve(__dirname, '../..');
const SYSTEM = 'prototypes/workbench-query/fixtures/shop.chalk';
const CONTENT = 'prototypes/workbench-query/fixtures/shop.chalkc';

// ---------- 期望数据（fixtures/shop 模型） ----------
const AGG_Q = 'SELECT i.kind AS kind, COUNT(*) AS n, SUM(i.price) AS total_price FROM Item AS i '
  + 'GROUP BY i.kind HAVING COUNT(*) >= 1 ORDER BY kind ASC';
const AGG_COLS = [['kind', 'String'], ['n', 'Int'], ['total_price', 'Int']];
const AGG_ROWS = [['armor', 1, 15], ['consumable', 2, 8], ['weapon', 1, 20]];

const HAVING_Q = 'SELECT kind, COUNT(*) AS n FROM Item GROUP BY kind HAVING COUNT(*) >= 2 ORDER BY kind ASC';
const HAVING_ROWS = [['consumable', 2]];

const LIST_Q = 'SELECT i.id AS item_id, i.name AS item_name FROM Item AS i ORDER BY item_id ASC';
const LIST_ROWS = [[1, 'Sword'], [2, 'Potion'], [3, 'Shield'], [4, 'Herb']];

const BIGSPEND_Q = 'SELECT kind, amount FROM BigSpend ORDER BY kind ASC';
const BIGSPEND_COLS = [['kind', 'String'], ['amount', 'Int']];
const BIGSPEND_ROWS = [['consumable', 15], ['weapon', 20]];

const RICH_Q = 'SELECT player, gold FROM Rich ORDER BY gold DESC';
const RICH_ROWS = [[1, 30]];

// ---------- 迷你断言/打印 ----------
const ctx = { base: null, ws: null, agg: null, firstPage: null };
let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (!cond) throw new Error(msg || '断言失败');
}

function eq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  assert(a === b, `${msg || '值不相等'}（实际 ${a}，期望 ${b}）`);
}

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name} — ${e && e.message ? e.message : e}`);
  }
}

// ---------- HTTP 调用 ----------
function request(method, route, rawBody) {
  return new Promise((resolve, reject) => {
    const payload = rawBody == null ? null : Buffer.from(rawBody, 'utf8');
    const headers = payload
      ? { 'Content-Type': 'application/json', 'Content-Length': String(payload.length) }
      : {};
    const req = http.request(ctx.base + route, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(payload || undefined);
  });
}

async function call(route, body) {
  const r = await request('POST', route, JSON.stringify(body || {}));
  assert(r.status === 200, `${route} 应返回 HTTP 200，实际 ${r.status}`);
  try {
    return JSON.parse(r.body);
  } catch (e) {
    throw new Error(`${route} 响应不是 JSON: ${r.body.slice(0, 120)}`);
  }
}

function requireWs() {
  assert(ctx.ws, '前置 /api/open 未成功（原因见 open 检查项）');
}

function colTypes(cols) {
  return (cols || []).map((c) => [c.name, c.type]);
}

// ---------- 检查项 ----------
async function runChecks() {
  await check('bridge.static-and-security', async () => {
    const index = await request('GET', '/');
    assert(index.status === 200 && /<html/i.test(index.body), `GET / 应返回 index.html，实际 ${index.status}`);
    for (const p of ['/app.js', '/style.css', '/index.html']) {
      const r = await request('GET', p);
      assert(r.status === 200 && r.body.length > 0, `GET ${p} 应 200 且有内容，实际 ${r.status}`);
    }
    const trav = await request('GET', '/../src/host/api.js');
    assert(trav.status === 404, `路径穿越应 404，实际 ${trav.status}`);
    const unknown = await request('POST', '/api/nope', '{}');
    assert(unknown.status === 404, `未知 API 路径应 404，实际 ${unknown.status}`);
    const badJson = await request('POST', '/api/query', '{不是 JSON');
    assert(badJson.status === 400, `非法 JSON 应 400，实际 ${badJson.status}`);
  });

  await check('open.workspace', async () => {
    const env = await call('/api/open', { systemPaths: [SYSTEM], contentPaths: [CONTENT] });
    assert(env.ok === true, `workspace.open 失败: ${env.code} ${env.message}`);
    assert(typeof env.data.workspaceId === 'string' && env.data.workspaceId, '未返回 workspaceId');
    ctx.ws = env.data.workspaceId;
  });

  await check('table.read 静态表 Item', async () => {
    requireWs();
    const env = await call('/api/table', { name: 'Item', limit: 100 });
    assert(env.ok === true, `table.read 失败: ${env.code} ${env.message}`);
    assert(Array.isArray(env.data.columns) && env.data.columns.length === 4, `Item 应 4 列，实际 ${(env.data.columns || []).length}`);
    assert(Array.isArray(env.data.rows) && env.data.rows.length === 4, `Item 应 4 行，实际 ${(env.data.rows || []).length}`);
    assert(env.data.total === 4, `total 应为 4，实际 ${env.data.total}`);
  });

  await check('query.columns 每项有 name 与 type', async () => {
    requireWs();
    const env = await call('/api/query', { query: AGG_Q, limit: 100 });
    assert(env.ok === true, `query.run 失败: ${env.code} ${env.message}`);
    const cols = env.data.columns;
    assert(Array.isArray(cols) && cols.length === 3, `应有 3 列，实际 ${JSON.stringify(cols)}`);
    for (const c of cols) {
      assert(typeof c.name === 'string' && c.name, `列缺少 name: ${JSON.stringify(c)}`);
      assert(typeof c.type === 'string' && c.type, `列 ${c.name} 缺少 type: ${JSON.stringify(c)}`);
    }
    eq(colTypes(cols), AGG_COLS, '列名/类型不符');
    ctx.agg = env.data;
  });

  await check('query.rows 聚合+HAVING+ORDER BY 结果', async () => {
    requireWs();
    assert(ctx.agg, '前置聚合查询未成功');
    eq(ctx.agg.rows, AGG_ROWS, '结果行不符');
    assert(ctx.agg.rowCount === 3, `rowCount 应为 3，实际 ${ctx.agg.rowCount}`);
    assert(ctx.agg.total === 3, `total 应为 3，实际 ${ctx.agg.total}`);
  });

  await check('query.elapsedMs 为非负数字', async () => {
    requireWs();
    assert(ctx.agg, '前置聚合查询未成功');
    assert(typeof ctx.agg.elapsedMs === 'number' && Number.isFinite(ctx.agg.elapsedMs) && ctx.agg.elapsedMs >= 0,
      `data.elapsedMs 应为非负数字，实际 ${JSON.stringify(ctx.agg.elapsedMs)}`);
  });

  await check('query.having 真实过滤', async () => {
    requireWs();
    const env = await call('/api/query', { query: HAVING_Q, limit: 100 });
    assert(env.ok === true, `query.run 失败: ${env.code} ${env.message}`);
    eq(env.data.rows, HAVING_ROWS, 'HAVING COUNT(*) >= 2 结果不符');
  });

  await check('pagination.first-page truncated/nextCursor/total', async () => {
    requireWs();
    const env = await call('/api/query', { query: LIST_Q, limit: 1 });
    assert(env.ok === true, `query.run 失败: ${env.code} ${env.message}`);
    const d = env.data;
    assert(Array.isArray(d.rows) && d.rows.length === 1, `limit:1 应返回 1 行，实际 ${(d.rows || []).length}`);
    eq(d.rows[0], LIST_ROWS[0], '第一页首行不符');
    assert(d.truncated === true, `4 行取 limit:1 时 data.truncated 应为 true，实际 ${JSON.stringify(d.truncated)}`);
    assert(typeof d.nextCursor === 'string' && d.nextCursor.length > 0, `data.nextCursor 应为非空字符串，实际 ${JSON.stringify(d.nextCursor)}`);
    assert(d.total === 4, `total 应为 4，实际 ${d.total}`);
    assert(d.rowCount === 1, `rowCount 应为 1，实际 ${d.rowCount}`);
    ctx.firstPage = d;
  });

  await check('pagination.walk 用 nextCursor 翻完且无重复', async () => {
    requireWs();
    assert(ctx.firstPage, '前置分页查询未成功');
    const seen = ctx.firstPage.rows.slice();
    let cursor = ctx.firstPage.nextCursor;
    let guard = 0;
    while (cursor && guard++ < 10) {
      const env = await call('/api/query', { query: LIST_Q, limit: 1, cursor });
      assert(env.ok === true, `翻页失败: ${env.code} ${env.message}`);
      assert(env.data.rows.length <= 1, `每页应不超过 1 行，实际 ${env.data.rows.length}`);
      seen.push(...env.data.rows);
      cursor = env.data.truncated === true ? env.data.nextCursor : null;
    }
    const ids = seen.map((r) => r[0]);
    assert(new Set(ids).size === ids.length, `分页出现重复行: ${JSON.stringify(seen)}`);
    assert(seen.length === LIST_ROWS.length, `分页并集应 ${LIST_ROWS.length} 行，实际 ${seen.length}`);
    const sorted = seen.slice().sort((a, b) => a[0] - b[0]);
    eq(sorted, LIST_ROWS, '分页并集与全量不符');
  });

  await check('pagination.rerun 重跑结果一致', async () => {
    requireWs();
    assert(ctx.firstPage, '前置分页查询未成功');
    const env = await call('/api/query', { query: LIST_Q, limit: 1 });
    assert(env.ok === true, `query.run 失败: ${env.code} ${env.message}`);
    eq(env.data.rows, ctx.firstPage.rows, '重跑首行不一致');
    assert(env.data.total === ctx.firstPage.total, `重跑 total 不一致: ${env.data.total}`);
    assert(env.data.truncated === true, `重跑 truncated 应为 true，实际 ${JSON.stringify(env.data.truncated)}`);
  });

  await check('view.query BigSpend（JOIN + GROUP BY + HAVING）', async () => {
    requireWs();
    const env = await call('/api/query', { query: BIGSPEND_Q, limit: 100 });
    assert(env.ok === true, `视图查询失败: ${env.code} ${env.message}`);
    eq(colTypes(env.data.columns), BIGSPEND_COLS, 'BigSpend 列不符');
    eq(env.data.rows, BIGSPEND_ROWS, 'BigSpend 结果不符');
  });

  await check('view.query Rich（WHERE 视图）', async () => {
    requireWs();
    const env = await call('/api/query', { query: RICH_Q, limit: 100 });
    assert(env.ok === true, `视图查询失败: ${env.code} ${env.message}`);
    eq(env.data.rows, RICH_ROWS, 'Rich 结果不符');
  });

  await check('objects.list 含 kind:"view"', async () => {
    requireWs();
    const env = await call('/api/objects', { kinds: ['view'], limit: 100 });
    assert(env.ok === true, `objects.list 失败: ${env.code} ${env.message}`);
    const items = env.data.items || [];
    assert(items.length > 0, 'kinds:["view"] 应返回视图对象，实际为空');
    assert(items.every((i) => i.kind === 'view'), `应只返回 kind:"view"，实际 ${JSON.stringify(items.map((i) => i.kind))}`);
    const names = items.map((i) => i.name);
    for (const n of ['BigSpend', 'KindCount', 'Pricey', 'Rich']) {
      assert(names.includes(n), `视图列表缺少 ${n}（实际 ${JSON.stringify(names)}）`);
    }
    const all = await call('/api/objects', { limit: 100 });
    assert(all.ok === true, `objects.list 失败: ${all.code} ${all.message}`);
    const kinds = new Set((all.data.items || []).map((i) => i.kind));
    for (const k of ['table', 'save-table', 'rule', 'view']) {
      assert(kinds.has(k), `objects.list 缺少 kind:${k}（实际 ${JSON.stringify([...kinds])}）`);
    }
  });

  await check('objects.describe(view) 含 columns 与 definition', async () => {
    requireWs();
    const env = await call('/api/objects', { kind: 'view', name: 'BigSpend' });
    assert(env.ok === true, `objects.describe 失败: ${env.code} ${env.message}`);
    const d = env.data;
    assert(Array.isArray(d.columns) && d.columns.length === 2, `视图 columns 应 2 列，实际 ${JSON.stringify(d.columns)}`);
    eq(colTypes(d.columns), BIGSPEND_COLS, 'BigSpend 视图列不符');
    assert(typeof d.definition === 'string' && d.definition.trim().length > 0, `视图缺少 definition，实际 ${JSON.stringify(d.definition)}`);
    assert(d.definition.includes('SUM') && d.definition.includes('Bag'), `definition 应为视图查询原文，实际 ${JSON.stringify(d.definition)}`);
  });

  await check('error.parse 非法查询', async () => {
    requireWs();
    const env = await call('/api/query', { query: 'SELECT FROM Item', limit: 10 });
    assert(env.ok === false, '非法查询应返回 ok:false');
    assert(typeof env.code === 'string' && /^E_(PARSE|SEM)/.test(env.code), `错误码应为 E_PARSE*/E_SEM*，实际 ${env.code}`);
    assert(env.phase === 'query', `phase 应为 "query"，实际 ${env.phase}`);
    const diag = (env.diagnostics && env.diagnostics[0]) || {};
    assert(diag.code === env.code, `diagnostics[0].code 应与 code 一致，实际 ${diag.code}`);
    assert(diag.file === '<query>', `diagnostics[0].file 应为 <query>，实际 ${JSON.stringify(diag.file)}`);
    assert(Number.isInteger(diag.line) && diag.line >= 1, `diagnostics[0].line 应为行号，实际 ${JSON.stringify(diag.line)}`);
  });

  await check('error.limit-order LIMIT 无 ORDER BY', async () => {
    requireWs();
    const env = await call('/api/query', { query: 'SELECT i.id AS item_id FROM Item AS i LIMIT 2', limit: 10 });
    assert(env.ok === false, '应返回 ok:false');
    assert(env.code === 'E_SEM_LIMIT_ORDER', `错误码应为 E_SEM_LIMIT_ORDER，实际 ${env.code}`);
    assert(env.phase === 'query', `phase 应为 "query"，实际 ${env.phase}`);
  });

  await check('error.agg-group 分组规则违规', async () => {
    requireWs();
    const env = await call('/api/query', {
      query: 'SELECT i.kind AS kind, i.name AS nm FROM Item AS i GROUP BY i.kind', limit: 10,
    });
    assert(env.ok === false, '应返回 ok:false');
    assert(env.code === 'E_SEM_AGG_GROUP', `错误码应为 E_SEM_AGG_GROUP，实际 ${env.code}`);
  });

  await check('boundary.no-parser-or-eval-refs 源码静态扫描', async () => {
    // 目标串用拼接构造，避免本文件自身被扫描命中
    const R = 'requ' + 'ire(';
    const needles = [
      R + "'../src/core", R + '"../src/core',
      R + "'../../src/core", R + '"../../src/core',
      R + "'../../src/interp", R + "'../../src/sema",
      R + "'../../src/runtime", R + "'../../src/persist",
      'parse' + 'Query', 'analyze' + 'Query', 'eval' + 'Query', 'token' + 'ize',
      'load' + 'Model', 'create' + 'Runtime',
    ];
    const hits = [];
    for (const f of ['server.js', 'app.js', 'index.html', 'e2e.js']) {
      const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
      for (const n of needles) {
        if (src.includes(n)) hits.push(`${f} 命中 ${n}`);
      }
    }
    assert(hits.length === 0, `原型源码命中解析/求值/核心引用: ${hits.join('; ')}`);
  });

  await check('boundary.server-requires 只允许内置模块与 Host API', async () => {
    const src = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
    const re = /require\((['"])([^'"]+)\1\)/g;
    const specs = [];
    let m;
    while ((m = re.exec(src)) !== null) specs.push(m[2]);
    const allowed = ['http', 'fs', 'path', 'url', '../../src/host/api'];
    const extra = specs.filter((s) => !allowed.includes(s));
    assert(extra.length === 0, `server.js 只允许内置模块与 ../../src/host/api，发现: ${extra.join(', ')}`);
    assert(specs.includes('../../src/host/api'), 'server.js 未通过 Host API 访问核心');
    assert(!src.includes('.chalk'), 'server.js 不得直接读写 .chalk/.chalkc 文件（文件读取由 Host 负责）');
    assert(!src.includes('child_process'), 'server.js 不得执行外部命令');
  });

  await check('boundary.no-external-urls 前端无 CDN/外链', async () => {
    for (const f of ['app.js', 'index.html', 'style.css']) {
      const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
      assert(!/https?:\/\//.test(src), `${f} 不应引用外部 URL/CDN`);
    }
  });
}

async function main() {
  const bridge = await startBridge({ rootDir: ROOT, port: 0 });
  ctx.base = bridge.url;
  console.log(`bridge ${bridge.url} (rootDir=${bridge.rootDir})`);
  try {
    await runChecks();
  } finally {
    await bridge.close();
  }
  console.log(`共 ${passed + failed} 项：通过 ${passed}，失败 ${failed}`);
  process.exitCode = failed === 0 ? 0 : 1;
}

main().catch((e) => {
  console.error(`e2e 异常终止: ${e && e.stack ? e.stack : e}`);
  process.exitCode = 1;
});
