#!/usr/bin/env node
'use strict';

// R4-11 三端一致性契约测试（CHALK-R4-SUBSET §11）
//
// 对同一夹具与同一初始种子，比较 CLI（`src/cli.js --json`）、Workbench（本地 HTTP `/api/invoke`）、
// MCP（stdio `tools/call`，只读工具 + 写模式受控写工具）与 Host 直接调用：
//   - 只读对比：workspace.validate / objects.list / objects.describe / table.read /
//     query.run / command.dryRun / analyze.explainUnavailable / analyze.impact / analyze.prove /
//     workspace.source / save.list / save.inspect / save.verify / save.replay；
//   - 写对比：四端各自独立工作区执行同一命令（相同 args/expectedRevision/requestId）→
//     diff/rngDraws/新 revision 深度相等；四端各自保存 → 存档文件 actionLog/表/校验和深度相等；
//   - 过期 revision：四端同报 E_STALE_REVISION 且无状态变化；
//   - 只读不改 revision/实例/数据表（CLI 侧为不改动任何文件）；
//   - 统一错误结构：CLI/Workbench/Host 恰为 Host 13 字段信封，MCP structuredContent 为 13 字段 + tool + contentTrust；
//   - CLI `save migrate` 与 Workbench/Host 一致（`--schema-version` 透传 Host 契约版本）。
//
// 说明（偏差，见 docs/archive/phase-reports/R4.md §6）：MCP 在 R3 冻结 9 个只读工具、R4-9 只追加 4 个写工具，
// 未注册 explain / prove / save.inspect / save.verify / save.replay / save.list；
// 这些方法比较 CLI / Workbench / Host 三面，并断言 MCP 工具面确实未暴露（不伪造 MCP 工具）。
//
// 运行：node tests/consistency/run.js

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpAbs } = require('../helpers/tmp-clean');
const crypto = require('crypto');
const http = require('http');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const MCP_SERVER = path.join(ROOT, 'src', 'mcp', 'server.js');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { createWorkbenchServer } = require(path.join(ROOT, 'workbench', 'server.js'));
const { checksumOf } = require(path.join(ROOT, 'src', 'core', 'canonical.js'));

const TMP_ABS = tmpAbs(`consistency-${process.pid}-${Date.now().toString(36)}`);

// ---------------------------------------------------------------------------
// 极简测试 runner（支持 async）
// ---------------------------------------------------------------------------

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function stableStr(v) {
  if (Array.isArray(v)) return '[' + v.map(stableStr).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stableStr(v[k])).join(',') + '}';
  }
  if (v === undefined) return 'undefined';
  return JSON.stringify(v);
}
function assertEq(actual, expected, msg) {
  const a = stableStr(actual);
  const b = stableStr(expected);
  if (a !== b) throw new Error(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}
function assertHas(haystack, needle, msg) {
  if (!String(haystack).includes(needle)) {
    throw new Error(`${msg || 'assertHas'}: 未找到 ${JSON.stringify(needle)}`);
  }
}

// ---------------------------------------------------------------------------
// 夹具（四端各自独立目录，内容与初始种子完全相同）
// ---------------------------------------------------------------------------

const MAIN_SRC = [
  'MODULE app',
  'IMPORT "lib.chalk"',
  '',
  'TABLE Item {',
  '  KEY(id)',
  '  id Int,',
  '  kind String,',
  '  price Int',
  '};',
  '',
  'SAVE TABLE Score {',
  '  KEY(id)',
  '  id Int,',
  '  n Int',
  '};',
  '',
  'RULE High(id, n) {',
  '  Score(id, n)',
  '};',
  '',
  'RULE HighOnly(id, n) {',
  '  High(id, n),',
  '  n >= 10',
  '};',
  '',
  'VIEW HighView AS SELECT h.id AS id, h.n AS n FROM HighOnly AS h;',
  '',
  'OPERATION AddScore(who: Int, k: Int) {',
  '  EFFECTS { add Score(who, k); }',
  '};',
  '',
  'OPERATION NeedScore(who: Int) {',
  '  REQUIRES { Score(who, _) }',
  '  EFFECTS { add Score(who, 1); }',
  '};',
  '',
  'COMMAND ScoreUp(who: Int, k: Int) -> AddScore(who, k);',
  'COMMAND ReqUp(who: Int) -> NeedScore(who);',
  '',
  'APPLY Metrics(Stash, StashView);',
  '',
].join('\n');

const LIB_SRC = [
  'MODULE lib',
  'EXPORT Metrics',
  '',
  'TEMPLATE Metrics($t, $v) BEGIN',
  '  SAVE TABLE $t { KEY(id) id Int, v Int };',
  '  VIEW $v AS SELECT s.id AS id FROM $t AS s;',
  'END',
  '',
].join('\n');

const CONTENT_SRC = [
  'CONTENT PACK "cons" VERSION 1;',
  'Item: (1, "Sword", 20), (2, "Potion", 5);',
  '',
].join('\n');

function writeFixture(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'main.chalk'), MAIN_SRC, 'utf8');
  fs.writeFileSync(path.join(dir, 'lib.chalk'), LIB_SRC, 'utf8');
  fs.writeFileSync(path.join(dir, 'content.chalkc'), CONTENT_SRC, 'utf8');
}

function shaFile(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function listFiles(dir, prefix = '') {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir).sort()) {
    const abs = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (fs.statSync(abs).isDirectory()) out.push(...listFiles(abs, rel));
    else out.push(rel);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 信封规范化（跨端忽略 workspaceId / 不透明游标 / 非确定性 elapsedMs）
// ---------------------------------------------------------------------------

const ENV_KEYS = [
  'apiVersion', 'citations', 'code', 'data', 'diagnostics', 'kind', 'message',
  'nextCursor', 'ok', 'phase', 'revision', 'truncated', 'workspaceId',
];
const MCP_ENV_KEYS = ENV_KEYS.concat(['contentTrust', 'tool']).sort();
const DIAG_KEYS = ['code', 'col', 'file', 'line', 'message', 'phase', 'related', 'severity'];
const MCP_ENV_KEYS_WRITE = MCP_ENV_KEYS.concat(['approvalId']).sort();

function normEnv(env) {
  const e = JSON.parse(JSON.stringify(env));
  delete e.workspaceId;
  if ('nextCursor' in e) e.nextCursor = e.nextCursor == null ? null : '<cursor>';
  if (e.data && typeof e.data === 'object' && !Array.isArray(e.data)) {
    delete e.data.elapsedMs;
    if ('nextCursor' in e.data) e.data.nextCursor = e.data.nextCursor == null ? null : '<cursor>';
  }
  return e;
}

// 仅用于 CLI 一次性进程未加载状态（信封 revision=0）而 Workbench/Host 长驻实例在 revision>0 的
// save.inspect / save.verify 对照：忽略信封 revision，data 内存档 revision 仍逐字段比对。
function normEnvNoRev(env) {
  const e = normEnv(env);
  e.revision = '<rev>';
  return e;
}

function fromMcp(sc) {
  const e = JSON.parse(JSON.stringify(sc));
  delete e.tool;
  delete e.contentTrust;
  return e;
}

function assertEnvelope(env, label) {
  assert(env && typeof env === 'object', `${label}: 缺少信封`);
  assertEq(Object.keys(env).sort(), ENV_KEYS, `${label}: 13 字段 Host 信封`);
  assertEq(env.apiVersion, '1.0', `${label}: apiVersion`);
  assert(Array.isArray(env.diagnostics), `${label}: diagnostics 数组`);
  for (const d of env.diagnostics) assertEq(Object.keys(d).sort(), DIAG_KEYS, `${label}: 诊断字段`);
}

function assertMcpEnvelope(sc, tool, label) {
  assert(sc && typeof sc === 'object', `${label}: 缺少 structuredContent`);
  assertEq(Object.keys(sc).sort(), 'approvalId' in sc ? MCP_ENV_KEYS_WRITE : MCP_ENV_KEYS,
    `${label}: MCP 信封键（13 + tool + contentTrust[ + approvalId]）`);
  if ('approvalId' in sc) assert(/^[0-9a-f]{16}$/.test(sc.approvalId), `${label}: approvalId 格式`);
  assertEq(sc.tool, tool, `${label}: tool`);
  assertEq(sc.contentTrust, 'untrusted-data', `${label}: contentTrust`);
}

// ---------------------------------------------------------------------------
// CLI / HTTP / MCP 客户端
// ---------------------------------------------------------------------------

function cli(dir, args) {
  const r = spawnSync(process.execPath, [CLI].concat(args, ['--root', dir, '--json']), {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  const out = String(r.stdout || '').trim();
  let env;
  try {
    env = JSON.parse(out);
  } catch (e) {
    throw new Error(`CLI 输出不是 JSON（args=${args.join(' ')} status=${r.status} stderr=${String(r.stderr || '').slice(0, 400)}）: ${out.slice(0, 400)}`);
  }
  return { status: r.status, env, stderr: String(r.stderr || '') };
}

function cliModel() {
  return ['--system', 'main.chalk', '--content', 'content.chalkc'];
}

function httpRequest(port, reqPath, options = {}) {
  const method = options.method || 'GET';
  const body = options.body === undefined ? null
    : (typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
  const headers = {};
  if (body != null) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = String(Buffer.byteLength(body));
  }
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (body != null) req.write(body);
    req.end();
  });
}

async function invokeHttp(port, method, input) {
  const r = await httpRequest(port, '/api/invoke', { method: 'POST', body: { method, input } });
  let json = null;
  try { json = JSON.parse(r.body); } catch (e) { json = null; }
  if (!json) throw new Error(`Workbench 响应不是 JSON（${method} status=${r.status}）: ${r.body.slice(0, 300)}`);
  return json;
}

const PROTOCOL_META = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientCapabilities': { elicitation: { form: {} } },
  'io.modelcontextprotocol/clientInfo': { name: 'chalk-consistency-test', version: '0.1.0' },
};

class McpClient {
  constructor(child) {
    this.child = child;
    this.frames = [];
    this.waiters = [];
    this.nextId = 100;
    this.rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
    this.rl.on('line', (line) => {
      const frame = JSON.parse(line);
      this.frames.push(frame);
      this.flush();
    });
    child.stderr.on('data', () => { /* 日志只在 stderr，测试不读 */ });
  }

  flush() {
    while (this.waiters.length && this.frames.length) this.waiters.shift()(this.frames.shift());
  }

  nextFrame(timeoutMs = 8000) {
    if (this.frames.length) return Promise.resolve(this.frames.shift());
    return new Promise((resolve, reject) => {
      const wrapped = (f) => { clearTimeout(timer); resolve(f); };
      const timer = setTimeout(() => {
        const i = this.waiters.indexOf(wrapped);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error(`等待 MCP 响应超时（${timeoutMs}ms）`));
      }, timeoutMs);
      this.waiters.push(wrapped);
    });
  }

  async request(method, params) {
    const id = this.nextId++;
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params || {} }) + '\n');
    const frame = await this.nextFrame();
    if (frame.id !== id) throw new Error(`MCP 响应 id 不匹配: 期望 ${id} 实际 ${frame.id}`);
    return frame;
  }

  shutdown() {
    try { this.child.stdin.end(); } catch (e) { /* ignore */ }
    try { this.rl.close(); } catch (e) { /* ignore */ }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      this.child.on('exit', finish);
      setTimeout(() => { try { this.child.kill(); } catch (e) { /* ignore */ } finish(); }, 2000);
    });
  }
}

function metaFor(params) {
  return Object.assign({}, params || {}, { _meta: JSON.parse(JSON.stringify(PROTOCOL_META)) });
}

async function mcpCall(c, name, args, extraParams) {
  const params = Object.assign({ name, arguments: args || {} }, extraParams || {});
  return c.request('tools/call', metaFor(params));
}

async function mcpEnv(c, name, args) {
  const frame = await mcpCall(c, name, args);
  if (frame.error) throw new Error(`MCP ${name} 协议错误: ${JSON.stringify(frame.error)}`);
  return frame.result.structuredContent;
}

// 写工具：首调拿到 input_required（elicitation + 签名 requestState），再带 accept 重试
async function mcpApprove(c, name, args) {
  const first = await mcpCall(c, name, args);
  if (first.error) throw new Error(`MCP ${name} 协议错误: ${JSON.stringify(first.error)}`);
  if (first.result.resultType !== 'input_required') {
    throw new Error(`MCP ${name} 期望 input_required，实际: ${JSON.stringify(first.result).slice(0, 300)}`);
  }
  // 2026-07-28 MRTR：inputRequests / inputResponses 都是 { [键]: … } 对象映射
  const requests = first.result.inputRequests || {};
  const key = Object.keys(requests)[0];
  if (!key) throw new Error(`MCP ${name} inputRequests 映射为空`);
  const extra = {
    requestState: first.result.requestState,
    inputResponses: { [key]: { action: 'accept', content: { decision: 'accept' } } },
  };
  const second = await mcpCall(c, name, args, extra);
  if (second.error) throw new Error(`MCP ${name} 重试协议错误: ${JSON.stringify(second.error)}`);
  return { envelope: second.result.structuredContent, first: first.result };
}

// ---------------------------------------------------------------------------
// 共享上下文
// ---------------------------------------------------------------------------

const dirs = {
  host: path.join(TMP_ABS, 'host'),
  cli: path.join(TMP_ABS, 'cli'),
  wb: path.join(TMP_ABS, 'wb'),
  mcp: path.join(TMP_ABS, 'mcp'),
};

const C = {
  host: null,
  hostWs: null,
  wb: null,
  wbWs: null,
  mcp: null,
  mcpWs: null,
  saveHashAfterWrite: null,
};

const SAVE_REL = 'saves/out.save.json';
const EXEC_ARGS = { who: 1, k: 5 };
const EXEC_REQ = 'cons-req-1';
const SAVE_REQ = 'cons-save-1';
const STALE_REQ = 'cons-req-stale';

// ---------------------------------------------------------------------------
// 只读对比（写入前，四端 revision=0）
// ---------------------------------------------------------------------------

test('CONS-01 workspace.validate 四端同结果（valid/summary）', async () => {
  const c = cli(dirs.cli, ['validate'].concat(cliModel()));
  assertEq(c.status, 0, `CLI validate 退出码: ${JSON.stringify(c.env)}`);
  const w = await invokeHttp(C.wb.port, 'workspace.validate', {
    systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'],
  });
  const m = await mcpEnv(C.mcp, 'chalk_validate', {
    systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'],
  });
  const h = C.host.invoke('workspace.validate', {
    systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'],
  });
  assertEnvelope(c.env, 'CLI validate');
  assertEnvelope(w, 'Workbench validate');
  assertMcpEnvelope(m, 'chalk_validate', 'MCP validate');
  assertEnvelope(h, 'Host validate');
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.ok, true, `${label} validate ok`);
    assertEq(env.data.valid, true, `${label} valid`);
    assertEq(env.data.summary.tables.static, 1, `${label} static tables`);
    assertEq(env.data.summary.tables.save, 2, `${label} save tables`);
  }
  assertEq(c.env.data.summary, h.data.summary, 'CLI vs Host summary');
  assertEq(w.data.summary, h.data.summary, 'Workbench vs Host summary');
  assertEq(m.data.summary, h.data.summary, 'MCP vs Host summary');
  assertEq(c.env.data.valid, h.data.valid);
  assertEq(w.data.valid, h.data.valid);
  assertEq(m.data.valid, h.data.valid);
});

test('CONS-02 objects.list 四端一致（含模块与模板生成物）', async () => {
  const c = cli(dirs.cli, ['objects'].concat(cliModel()));
  const w = await invokeHttp(C.wb.port, 'objects.list', { workspaceId: C.wbWs });
  const m = await mcpEnv(C.mcp, 'chalk_list_objects', { workspaceId: C.mcpWs });
  const h = C.host.invoke('objects.list', { workspaceId: C.hostWs });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.ok, true, `${label} objects.list ok`);
    assert(Array.isArray(env.data.items), `${label} items 数组`);
  }
  const keyOf = (env) => env.data.items.map((x) => `${x.kind}:${x.name}`);
  const expect = keyOf(h);
  assert(expect.includes('command:ScoreUp') && expect.includes('command:ReqUp'), '应含命令 ScoreUp/ReqUp');
  assert(expect.includes('save-table:Score') && expect.includes('save-table:Stash'), '应含模板生成表 Stash');
  assert(expect.includes('view:HighView') && expect.includes('view:StashView'), '应含视图 HighView/StashView');
  assertEq(keyOf(c.env), expect, 'CLI vs Host 对象清单');
  assertEq(keyOf(w), expect, 'Workbench vs Host 对象清单');
  assertEq(keyOf(m), expect, 'MCP vs Host 对象清单');
  assertEq(c.env.data.total, h.data.total);
  assertEq(w.data.total, h.data.total);
  assertEq(m.data.total, h.data.total);
  const stashOf = (env) => env.data.items.find((x) => x.name === 'Stash');
  assertEq(stashOf(c.env).module, 'app');
  assertEq(stashOf(w).module, 'app');
  assertEq(stashOf(m).module, 'app');
  assertEq(stashOf(h).module, 'app');
});

test('CONS-03 objects.describe 四端一致（save-table Score / command ScoreUp）', async () => {
  {
    const c = cli(dirs.cli, ['objects'].concat(cliModel(), ['--kind', 'save-table', '--name', 'Score']));
    const w = await invokeHttp(C.wb.port, 'objects.describe', { workspaceId: C.wbWs, kind: 'save-table', name: 'Score' });
    const m = await mcpEnv(C.mcp, 'chalk_describe_object', { workspaceId: C.mcpWs, kind: 'save-table', name: 'Score' });
    const h = C.host.invoke('objects.describe', { workspaceId: C.hostWs, kind: 'save-table', name: 'Score' });
    for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
      assertEq(env.ok, true, `${label} describe Score ok`);
      assertEq(env.data.name, 'Score');
      assertEq(env.data.columns.map((x) => `${x.name}:${x.type}`), ['id:Int', 'n:Int'], `${label} Score 列`);
    }
    assertEq(normEnv(c.env), normEnv(w), 'CLI vs Workbench describe save-table');
    assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host describe save-table');
    assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host describe save-table');
  }
  {
    const c = cli(dirs.cli, ['objects'].concat(cliModel(), ['--kind', 'command', '--name', 'ScoreUp']));
    const w = await invokeHttp(C.wb.port, 'objects.describe', { workspaceId: C.wbWs, kind: 'command', name: 'ScoreUp' });
    const m = await mcpEnv(C.mcp, 'chalk_describe_object', { workspaceId: C.mcpWs, kind: 'command', name: 'ScoreUp' });
    const h = C.host.invoke('objects.describe', { workspaceId: C.hostWs, kind: 'command', name: 'ScoreUp' });
    for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
      assertEq(env.ok, true, `${label} describe ScoreUp ok`);
      assertEq(env.data.params, [{ name: 'who', type: 'Int' }, { name: 'k', type: 'Int' }], `${label} ScoreUp params`);
      assertEq(env.data.operation, 'AddScore', `${label} ScoreUp operation`);
    }
    assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host describe command');
    assertEq(normEnv(w), normEnv(h), 'Workbench vs Host describe command');
    assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host describe command');
  }
});

test('CONS-04 table.read 四端一致（Item 全量 + 分页游标各端自洽）', async () => {
  const orderBy = [{ column: 'id', dir: 'asc' }];
  const c = cli(dirs.cli, ['table'].concat(cliModel(), ['--name', 'Item', '--order-by', 'id:asc']));
  const w = await invokeHttp(C.wb.port, 'table.read', { workspaceId: C.wbWs, name: 'Item', orderBy });
  const m = await mcpEnv(C.mcp, 'chalk_read_table', { workspaceId: C.mcpWs, name: 'Item', orderBy });
  const h = C.host.invoke('table.read', { workspaceId: C.hostWs, name: 'Item', orderBy });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.ok, true, `${label} table.read ok`);
    assertEq(env.data.rows, [[1, 'Sword', 20], [2, 'Potion', 5]], `${label} Item 行`);
    assertEq(env.data.rowCount, 2, `${label} rowCount`);
    assertEq(env.data.total, 2, `${label} total`);
    assertEq(env.revision, 0, `${label} revision`);
  }
  assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host table.read');
  assertEq(normEnv(w), normEnv(h), 'Workbench vs Host table.read');
  assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host table.read');
  // 分页：Workbench/MCP/Host 用各自游标取第二页；CLI 为一次性进程，游标绑定 Host/workspace/instance，
  // 新进程拿旧游标必须被拒（E_HOST_STALE_CURSOR，与 Host 游标契约一致）
  const c1 = cli(dirs.cli, ['table'].concat(cliModel(), ['--name', 'Item', '--order-by', 'id:asc', '--limit', '1']));
  const w1 = await invokeHttp(C.wb.port, 'table.read', { workspaceId: C.wbWs, name: 'Item', orderBy, limit: 1 });
  const m1 = await mcpEnv(C.mcp, 'chalk_read_table', { workspaceId: C.mcpWs, name: 'Item', orderBy, limit: 1 });
  const h1 = C.host.invoke('table.read', { workspaceId: C.hostWs, name: 'Item', orderBy, limit: 1 });
  for (const [label, env] of [['CLI', c1.env], ['Workbench', w1], ['MCP', m1], ['Host', h1]]) {
    assertEq(env.truncated, true, `${label} 第 1 页 truncated`);
    assert(typeof env.nextCursor === 'string' && env.nextCursor.length > 0, `${label} 第 1 页 nextCursor`);
    assertEq(env.data.rows, [[1, 'Sword', 20]], `${label} 第 1 页 rows`);
  }
  const c2 = cli(dirs.cli, ['table'].concat(cliModel(), ['--name', 'Item', '--order-by', 'id:asc', '--limit', '1', '--cursor', c1.env.nextCursor]));
  assertEq(c2.env.ok, false, 'CLI 旧游标跨进程应失效');
  assertEq(c2.env.code, 'E_HOST_STALE_CURSOR', 'CLI 旧游标跨进程错误码');
  const w2 = await invokeHttp(C.wb.port, 'table.read', { workspaceId: C.wbWs, name: 'Item', orderBy, limit: 1, cursor: w1.nextCursor });
  const m2 = await mcpEnv(C.mcp, 'chalk_read_table', { workspaceId: C.mcpWs, name: 'Item', orderBy, limit: 1, cursor: m1.nextCursor });
  const h2 = C.host.invoke('table.read', { workspaceId: C.hostWs, name: 'Item', orderBy, limit: 1, cursor: h1.nextCursor });
  for (const [label, env] of [['Workbench', w2], ['MCP', m2], ['Host', h2]]) {
    assertEq(env.ok, true, `${label} 第 2 页 ok`);
    assertEq(env.truncated, false, `${label} 第 2 页 truncated`);
    assertEq(env.data.rows, [[2, 'Potion', 5]], `${label} 第 2 页 rows`);
  }
});

test('CONS-05 query.run 四端一致（列/行/total/truncated/nextCursor/revision + 分页）', async () => {
  const sql = 'SELECT i.id AS id, i.kind AS kind, i.price AS price FROM Item AS i ORDER BY i.id ASC';
  const c = cli(dirs.cli, ['query'].concat(cliModel(), ['--query', sql]));
  const w = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sql });
  const m = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sql });
  const h = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sql });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.ok, true, `${label} query ok`);
    assertEq(env.data.columns.map((x) => `${x.name}:${x.type}`), ['id:Int', 'kind:String', 'price:Int'], `${label} 列类型`);
    assertEq(env.data.rows, [[1, 'Sword', 20], [2, 'Potion', 5]], `${label} 行`);
    assertEq(env.data.total, 2, `${label} total`);
    assertEq(env.data.truncated, false, `${label} truncated`);
    assertEq(env.truncated, false, `${label} env.truncated`);
    assertEq(env.data.revision, 0, `${label} data.revision`);
    assertEq(env.revision, 0, `${label} env.revision`);
  }
  assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host query');
  assertEq(normEnv(w), normEnv(h), 'Workbench vs Host query');
  assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host query');
  // 分页（同 CONS-04：CLI 旧游标跨进程应失效；Workbench/MCP/Host 用各自游标）
  const c1 = cli(dirs.cli, ['query'].concat(cliModel(), ['--query', sql, '--limit', '1']));
  const w1 = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sql, limit: 1 });
  const m1 = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sql, limit: 1 });
  const h1 = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sql, limit: 1 });
  for (const [label, env] of [['CLI', c1.env], ['Workbench', w1], ['MCP', m1], ['Host', h1]]) {
    assertEq(env.truncated, true, `${label} query 第 1 页 truncated`);
    assert(typeof env.nextCursor === 'string' && env.nextCursor.length > 0, `${label} query 第 1 页 nextCursor`);
    assertEq(env.data.rows, [[1, 'Sword', 20]], `${label} query 第 1 页 rows`);
  }
  const c2 = cli(dirs.cli, ['query'].concat(cliModel(), ['--query', sql, '--limit', '1', '--cursor', c1.env.nextCursor]));
  assertEq(c2.env.ok, false, 'CLI 旧游标跨进程应失效（query）');
  assertEq(c2.env.code, 'E_HOST_STALE_CURSOR', 'CLI 旧游标跨进程错误码（query）');
  const w2 = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sql, limit: 1, cursor: w1.nextCursor });
  const m2 = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sql, limit: 1, cursor: m1.nextCursor });
  const h2 = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sql, limit: 1, cursor: h1.nextCursor });
  for (const [label, env] of [['Workbench', w2], ['MCP', m2], ['Host', h2]]) {
    assertEq(env.ok, true, `${label} query 第 2 页 ok`);
    assertEq(env.data.rows, [[2, 'Potion', 5]], `${label} query 第 2 页 rows`);
    assertEq(env.truncated, false, `${label} query 第 2 页 truncated`);
  }
});

test('CONS-06 command.dryRun 四端一致（available + unavailable）', async () => {
  {
    const c = cli(dirs.cli, ['dry-run'].concat(cliModel(), ['--command', 'ScoreUp', '--args', JSON.stringify(EXEC_ARGS)]));
    assertEq(c.status, 0, `CLI dry-run available 退出码: ${JSON.stringify(c.env)}`);
    const w = await invokeHttp(C.wb.port, 'command.dryRun', { workspaceId: C.wbWs, command: 'ScoreUp', args: EXEC_ARGS });
    const m = await mcpEnv(C.mcp, 'chalk_dry_run', { workspaceId: C.mcpWs, command: 'ScoreUp', args: EXEC_ARGS });
    const h = C.host.invoke('command.dryRun', { workspaceId: C.hostWs, command: 'ScoreUp', args: EXEC_ARGS });
    for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
      assertEq(env.ok, true, `${label} dryRun available ok`);
      assertEq(env.data.available, true, `${label} available`);
      assertEq(env.data.status, 'available', `${label} status`);
      assertEq(env.data.command, 'ScoreUp', `${label} command`);
      assertEq(env.data.operation, 'AddScore', `${label} operation`);
      assertEq(env.data.bindings, {}, `${label} bindings（AddScore 全部形参，无额外 REQUIRES 绑定）`);
    }
    assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host dryRun available');
    assertEq(normEnv(w), normEnv(h), 'Workbench vs Host dryRun available');
    assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host dryRun available');
  }
  {
    const unArgs = { who: 9 };
    const c = cli(dirs.cli, ['dry-run'].concat(cliModel(), ['--command', 'ReqUp', '--args', JSON.stringify(unArgs)]));
    assertEq(c.status, 2, `CLI dry-run unavailable 应为业务不可用退出码 2: ${JSON.stringify(c.env)}`);
    const w = await invokeHttp(C.wb.port, 'command.dryRun', { workspaceId: C.wbWs, command: 'ReqUp', args: unArgs });
    const m = await mcpEnv(C.mcp, 'chalk_dry_run', { workspaceId: C.mcpWs, command: 'ReqUp', args: unArgs });
    const h = C.host.invoke('command.dryRun', { workspaceId: C.hostWs, command: 'ReqUp', args: unArgs });
    for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
      assertEq(env.ok, false, `${label} dryRun unavailable ok:false`);
      assertEq(env.kind, 'unavailable', `${label} kind`);
      assertEq(env.code, 'UNAVAILABLE', `${label} code`);
      assertEq(env.data.available, false, `${label} data.available`);
      assertEq(env.data.status, 'unavailable', `${label} data.status`);
    }
    assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host dryRun unavailable');
    assertEq(normEnv(w), normEnv(h), 'Workbench vs Host dryRun unavailable');
    assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host dryRun unavailable');
  }
});

test('CONS-07 analyze.explainUnavailable：CLI/Workbench/Host 一致；MCP 无此只读工具（登记偏差）', async () => {
  const unArgs = { who: 9 };
  const cUn = cli(dirs.cli, ['explain'].concat(cliModel(), ['--command', 'ReqUp', '--args', JSON.stringify(unArgs)]));
  const wUn = await invokeHttp(C.wb.port, 'analyze.explainUnavailable', { workspaceId: C.wbWs, command: 'ReqUp', args: unArgs });
  const hUn = C.host.invoke('analyze.explainUnavailable', { workspaceId: C.hostWs, command: 'ReqUp', args: unArgs });
  for (const [label, env] of [['CLI', cUn.env], ['Workbench', wUn], ['Host', hUn]]) {
    assertEq(env.ok, false, `${label} explain unavailable ok:false`);
    assertEq(env.kind, 'unavailable', `${label} explain kind`);
    assertEq(env.data.available, false, `${label} explain available:false`);
    assertEq(env.data.failedStage, 'requires', `${label} explain failedStage`);
  }
  assertEq(normEnv(cUn.env), normEnv(hUn), 'CLI vs Host explain unavailable');
  assertEq(normEnv(wUn), normEnv(hUn), 'Workbench vs Host explain unavailable');
  const cOk = cli(dirs.cli, ['explain'].concat(cliModel(), ['--command', 'ScoreUp', '--args', JSON.stringify(EXEC_ARGS)]));
  const wOk = await invokeHttp(C.wb.port, 'analyze.explainUnavailable', { workspaceId: C.wbWs, command: 'ScoreUp', args: EXEC_ARGS });
  const hOk = C.host.invoke('analyze.explainUnavailable', { workspaceId: C.hostWs, command: 'ScoreUp', args: EXEC_ARGS });
  for (const [label, env] of [['CLI', cOk.env], ['Workbench', wOk], ['Host', hOk]]) {
    assertEq(env.ok, true, `${label} explain available ok`);
    assertEq(env.data.available, true, `${label} explain available`);
  }
  assertEq(normEnv(cOk.env), normEnv(hOk), 'CLI vs Host explain available');
  assertEq(normEnv(wOk), normEnv(hOk), 'Workbench vs Host explain available');
  // MCP 工具面偏差：恰 9 只读 + 4 写工具，无 explain / prove / save.inspect / save.verify / save.replay / save.list
  const tl = await C.mcp.request('tools/list', metaFor({}));
  const names = tl.result.tools.map((t) => t.name);
  assertEq(names.length, 13, 'MCP 写模式工具数（9 只读 + 4 写）');
  assert(!names.some((n) => /explain|prove|save[._](inspect|verify|replay|list)/.test(n)), `MCP 不应暴露只读扩展方法: ${JSON.stringify(names)}`);
});

test('CONS-08 analyze.impact 四端一致（保留字段 + 追加 upstream/affectedConstraints/queries）', async () => {
  const target = 'Score';
  const queries = ['SELECT i.id AS id FROM Item AS i ORDER BY i.id ASC'];
  const c = cli(dirs.cli, ['impact'].concat(cliModel(), ['--target', target, '--queries', JSON.stringify(queries)]));
  const w = await invokeHttp(C.wb.port, 'analyze.impact', { workspaceId: C.wbWs, target, queries });
  const m = await mcpEnv(C.mcp, 'chalk_impact', { workspaceId: C.mcpWs, target, queries });
  const h = C.host.invoke('analyze.impact', { workspaceId: C.hostWs, target, queries });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.ok, true, `${label} impact ok`);
    assert(env.data.upstream && typeof env.data.upstream === 'object', `${label} impact 应含 upstream`);
    assert(Array.isArray(env.data.affectedConstraints), `${label} impact 应含 affectedConstraints`);
    assert(Array.isArray(env.data.queries), `${label} impact 应含 queries`);
    assertEq(env.data.affectedRules, ['High', 'HighOnly'], `${label} affectedRules`);
    assertEq(env.data.affectedViews, ['HighView'], `${label} affectedViews`);
    assertEq(env.data.affectedCommands, ['ReqUp', 'ScoreUp'], `${label} affectedCommands`);
  }
  assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host impact');
  assertEq(normEnv(w), normEnv(h), 'Workbench vs Host impact');
  assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host impact');
  // kind:name 形式一致（CLI/Workbench/Host）
  const c2 = cli(dirs.cli, ['impact'].concat(cliModel(), ['--target', 'save-table:Score']));
  const h2 = C.host.invoke('analyze.impact', { workspaceId: C.hostWs, target: 'save-table:Score' });
  const w2 = await invokeHttp(C.wb.port, 'analyze.impact', { workspaceId: C.wbWs, target: 'save-table:Score' });
  assertEq(normEnv(c2.env), normEnv(h2), 'CLI vs Host impact kind:name');
  assertEq(normEnv(w2), normEnv(h2), 'Workbench vs Host impact kind:name');
});

test('CONS-09 analyze.prove 写入前：CLI/Workbench/Host 一致（High(1,5) 不可证）', async () => {
  const c = cli(dirs.cli, ['prove'].concat(cliModel(), ['--relation', 'High', '--tuple', '[1,5]']));
  const w = await invokeHttp(C.wb.port, 'analyze.prove', { workspaceId: C.wbWs, relation: 'High', tuple: [1, 5] });
  const h = C.host.invoke('analyze.prove', { workspaceId: C.hostWs, relation: 'High', tuple: [1, 5] });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['Host', h]]) {
    assertEq(env.ok, true, `${label} prove ok`);
    assertEq(env.data.proven, false, `${label} prove 写入前应为 false`);
    assertEq(env.data.relation, 'High', `${label} relation`);
    assertEq(env.data.tuple, [1, 5], `${label} tuple`);
  }
  assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host prove（写入前）');
  assertEq(normEnv(w), normEnv(h), 'Workbench vs Host prove（写入前）');
});

test('CONS-10 workspace.source：CLI/Workbench/Host 一致（MCP 无 workspace.source 工具）', async () => {
  const c = cli(dirs.cli, ['source'].concat(cliModel()));
  const w = await invokeHttp(C.wb.port, 'workspace.source', { workspaceId: C.wbWs });
  const h = C.host.invoke('workspace.source', { workspaceId: C.hostWs });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['Host', h]]) {
    assertEq(env.ok, true, `${label} source ok`);
    assertEq(env.data.module, 'app', `${label} entry module`);
    assertEq(env.data.entry, true, `${label} entry`);
    assertHas(env.data.source, 'MODULE app', `${label} source 内容`);
  }
  assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host source');
  assertEq(normEnv(w), normEnv(h), 'Workbench vs Host source');
  const c2 = cli(dirs.cli, ['source'].concat(cliModel(), ['--module', 'lib']));
  const h2 = C.host.invoke('workspace.source', { workspaceId: C.hostWs, module: 'lib' });
  assertEq(c2.env.ok, true, 'CLI source --module lib');
  assertEq(c2.env.data.module, 'lib');
  assertEq(normEnv(c2.env), normEnv(h2), 'CLI vs Host source lib');
});

test('CONS-11 只读不改 revision/实例/数据表：四端复核', async () => {
  const hBefore = C.host.invoke('query.run', {
    workspaceId: C.hostWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC',
  });
  C.host.invoke('objects.list', { workspaceId: C.hostWs });
  C.host.invoke('table.read', { workspaceId: C.hostWs, name: 'Item' });
  C.host.invoke('analyze.impact', { workspaceId: C.hostWs, target: 'Score' });
  C.host.invoke('analyze.prove', { workspaceId: C.hostWs, relation: 'High', tuple: [1, 5] });
  C.host.invoke('save.list', { workspaceId: C.hostWs });
  const hAfter = C.host.invoke('query.run', {
    workspaceId: C.hostWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC',
  });
  assertEq(hAfter.revision, 0, 'Host 只读后 revision 仍为 0');
  assertEq(hAfter.data.rows, hBefore.data.rows, 'Host 只读后数据表不变');
  assertEq(hAfter.data.rows, [], 'Host Score 初始为空');

  const wBefore = await invokeHttp(C.wb.port, 'query.run', {
    workspaceId: C.wbWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC',
  });
  await invokeHttp(C.wb.port, 'save.list', { workspaceId: C.wbWs });
  await invokeHttp(C.wb.port, 'analyze.prove', { workspaceId: C.wbWs, relation: 'High', tuple: [1, 5] });
  const wAfter = await invokeHttp(C.wb.port, 'query.run', {
    workspaceId: C.wbWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC',
  });
  assertEq(wAfter.revision, 0, 'Workbench 只读后 revision 仍为 0');
  assertEq(wAfter.data.rows, wBefore.data.rows, 'Workbench 只读后数据表不变');
  assertEq(wAfter.data.rows, [], 'Workbench Score 初始为空');

  const mBefore = await mcpEnv(C.mcp, 'chalk_query', {
    workspaceId: C.mcpWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC',
  });
  await mcpEnv(C.mcp, 'chalk_list_objects', { workspaceId: C.mcpWs });
  await mcpEnv(C.mcp, 'chalk_workspace_list', {});
  const mAfter = await mcpEnv(C.mcp, 'chalk_query', {
    workspaceId: C.mcpWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC',
  });
  assertEq(mAfter.revision, 0, 'MCP 只读后 revision 仍为 0');
  assertEq(mAfter.data.rows, mBefore.data.rows, 'MCP 只读后数据表不变');
  assertEq(mAfter.data.rows, [], 'MCP Score 初始为空');
  // 审计文件由写工具路径按需写入；只读调用不得产生任何审计记录（目录是否预建不作要求）
  const auditDir = path.join(dirs.mcp, '.chalk-audit');
  const auditLines = fs.existsSync(auditDir)
    ? fs.readdirSync(auditDir).flatMap((f) => {
      const p = path.join(auditDir, f);
      return fs.statSync(p).isFile() ? fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    })
    : [];
  assertEq(auditLines, [], 'MCP 写入前不应产生审计记录');

  const beforeFiles = listFiles(dirs.cli).map((rel) => `${rel}:${shaFile(path.join(dirs.cli, rel))}`);
  cli(dirs.cli, ['query'].concat(cliModel(), ['--query', 'SELECT i.id AS id FROM Item AS i ORDER BY i.id ASC']));
  cli(dirs.cli, ['objects'].concat(cliModel()));
  cli(dirs.cli, ['impact'].concat(cliModel(), ['--target', 'Score']));
  const afterFiles = listFiles(dirs.cli).map((rel) => `${rel}:${shaFile(path.join(dirs.cli, rel))}`);
  assertEq(afterFiles, beforeFiles, 'CLI 只读调用不得新增/改动文件');
});

// ---------------------------------------------------------------------------
// 写对比
// ---------------------------------------------------------------------------

test('CONS-12 写一致性：四端同命令（同 args/expectedRevision/requestId）结果 diff/rngDraws/revision 深度相等', async () => {
  const c = cli(dirs.cli, ['run'].concat(
    cliModel(),
    ['--execute', '--command', 'ScoreUp', '--args', JSON.stringify(EXEC_ARGS),
      '--expected-revision', '0', '--request-id', EXEC_REQ, '--save-out', SAVE_REL]
  ));
  assertEq(c.status, 0, `CLI execute 退出码: ${JSON.stringify(c.env).slice(0, 400)}`);
  assertEq(c.env.ok, true, 'CLI execute ok');
  const w = await invokeHttp(C.wb.port, 'command.execute', {
    workspaceId: C.wbWs, command: 'ScoreUp', args: EXEC_ARGS, expectedRevision: 0, requestId: EXEC_REQ, confirm: true,
  });
  assertEq(w.ok, true, `Workbench execute ok: ${JSON.stringify(w).slice(0, 400)}`);
  const mApp = await mcpApprove(C.mcp, 'execute_command', {
    workspaceId: C.mcpWs, command: 'ScoreUp', args: EXEC_ARGS, expectedRevision: 0, requestId: EXEC_REQ,
  });
  const m = mApp.envelope;
  assertMcpEnvelope(m, 'execute_command', 'MCP execute_command');
  assertEq(m.ok, true, `MCP execute ok: ${JSON.stringify(m).slice(0, 400)}`);
  const h = C.host.invoke('command.execute', {
    workspaceId: C.hostWs, command: 'ScoreUp', args: EXEC_ARGS, expectedRevision: 0, requestId: EXEC_REQ,
  });
  assertEq(h.ok, true, `Host execute ok: ${JSON.stringify(h).slice(0, 400)}`);

  const pick = (env) => {
    const r = env.data.result;
    assert(r && typeof r === 'object', '缺少 data.result');
    return {
      status: r.status, command: r.command, operation: r.operation, requestId: r.requestId,
      revisionBefore: r.revisionBefore, revisionAfter: r.revisionAfter,
      diff: r.diff, rngDraws: r.rngDraws,
    };
  };
  const expectResult = {
    status: 'committed', command: 'ScoreUp', operation: 'AddScore', requestId: EXEC_REQ,
    revisionBefore: 0, revisionAfter: 1,
    diff: [{ table: 'Score', added: [[1, 5]], removed: [], changed: [] }],
    rngDraws: [],
  };
  assertEq(pick(c.env), expectResult, 'CLI result');
  assertEq(pick(w), expectResult, 'Workbench result');
  assertEq(pick(m), expectResult, 'MCP result');
  assertEq(pick(h), expectResult, 'Host result');
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.revision, 1, `${label} 执行后 revision`);
  }
  assert(c.env.data.saved && c.env.data.saved.savePath === SAVE_REL, `CLI saved 元数据: ${JSON.stringify(c.env.data.saved)}`);
});

test('CONS-13 四端各自保存：存档文件 tables/actionLog/rng/revision/checksum 深度相等', async () => {
  assert(fs.existsSync(path.join(dirs.cli, SAVE_REL)), 'CLI 存档文件应存在');
  const w = await invokeHttp(C.wb.port, 'save.save', {
    workspaceId: C.wbWs, expectedRevision: 1, requestId: SAVE_REQ, savePath: SAVE_REL, confirm: true,
  });
  assertEq(w.ok, true, `Workbench save.save ok: ${JSON.stringify(w).slice(0, 400)}`);
  const mApp = await mcpApprove(C.mcp, 'save_snapshot', {
    workspaceId: C.mcpWs, savePath: SAVE_REL, expectedRevision: 1, requestId: SAVE_REQ,
  });
  const m = mApp.envelope;
  assertMcpEnvelope(m, 'save_snapshot', 'MCP save_snapshot');
  assertEq(m.ok, true, `MCP save_snapshot ok: ${JSON.stringify(m).slice(0, 400)}`);
  const h = C.host.invoke('save.save', {
    workspaceId: C.hostWs, expectedRevision: 1, requestId: SAVE_REQ, savePath: SAVE_REL,
  });
  assertEq(h.ok, true, `Host save.save ok: ${JSON.stringify(h).slice(0, 400)}`);
  for (const [label, env] of [['Workbench', w], ['MCP', m], ['Host', h]]) {
    assertEq(env.data.savePath, SAVE_REL, `${label} savePath`);
    assertEq(env.data.revision, 1, `${label} 存档 revision`);
  }
  const docs = {};
  for (const k of ['cli', 'wb', 'mcp', 'host']) {
    docs[k] = JSON.parse(fs.readFileSync(path.join(dirs[k], SAVE_REL), 'utf8'));
  }
  assertEq(docs.wb, docs.cli, 'Workbench 存档 vs CLI 存档');
  assertEq(docs.mcp, docs.cli, 'MCP 存档 vs CLI 存档');
  assertEq(docs.host, docs.cli, 'Host 存档 vs CLI 存档');
  assertEq(docs.cli.format, 'chalk-save');
  assertEq(docs.cli.formatVersion, 1);
  assertEq(docs.cli.schemaVersion, 1);
  assertEq(docs.cli.revision, 1);
  assertEq(docs.cli.tables, { Score: [[1, 5]], Stash: [] }, '存档仅存档表且含 Score 行');
  assertEq(docs.cli.actionLog.length, 1, 'actionLog 深度相等且恰 1 条');
  assertEq(docs.cli.actionLog[0].requestId, EXEC_REQ);
  assertEq(docs.cli.actionLog[0].diff, [{ table: 'Score', added: [[1, 5]], removed: [], changed: [] }]);
  assertEq(docs.cli.rng, { seed: 0, state: 0 });
  C.saveHashAfterWrite = {};
  for (const k of ['cli', 'wb', 'mcp', 'host']) {
    C.saveHashAfterWrite[k] = shaFile(path.join(dirs[k], SAVE_REL));
    assertEq(C.saveHashAfterWrite[k], C.saveHashAfterWrite.cli, `${k} 存档字节一致`);
  }
});

test('CONS-14 save.list/inspect/verify/replay：CLI/Workbench/Host 一致；MCP 无只读存档工具（登记偏差）', async () => {
  const cList = cli(dirs.cli, ['save', 'list'].concat(cliModel(), ['--save-in', SAVE_REL]));
  const wList = await invokeHttp(C.wb.port, 'save.list', { workspaceId: C.wbWs });
  const hList = C.host.invoke('save.list', { workspaceId: C.hostWs });
  for (const [label, env] of [['CLI', cList.env], ['Workbench', wList], ['Host', hList]]) {
    assertEq(env.ok, true, `${label} save.list ok`);
    assertEq(env.data.saves.length, 1, `${label} save.list 1 项`);
    assertEq(env.data.saves[0].saveId, SAVE_REL, `${label} saveId`);
    assertEq(env.data.saves[0].valid, true, `${label} item.valid`);
    assertEq(env.data.saves[0].revision, 1, `${label} item.revision`);
    assertEq(env.data.saves[0].actionLogCount, 1, `${label} item.actionLogCount`);
  }
  assertEq(normEnv(cList.env), normEnv(hList), 'CLI vs Host save.list');
  assertEq(normEnv(wList), normEnv(hList), 'Workbench vs Host save.list');

  const cIns = cli(dirs.cli, ['save', 'inspect'].concat(cliModel(), ['--save', SAVE_REL]));
  const wIns = await invokeHttp(C.wb.port, 'save.inspect', { workspaceId: C.wbWs, savePath: SAVE_REL });
  const hIns = C.host.invoke('save.inspect', { workspaceId: C.hostWs, savePath: SAVE_REL });
  for (const [label, env] of [['CLI', cIns.env], ['Workbench', wIns], ['Host', hIns]]) {
    assertEq(env.ok, true, `${label} save.inspect ok`);
    assertEq(env.data.saveId, SAVE_REL, `${label} inspect saveId`);
    assertEq(env.data.schemaVersion, 1, `${label} inspect schemaVersion`);
    assertEq(env.data.revision, 1, `${label} inspect revision`);
    assertEq(env.data.tables, { Score: 1, Stash: 0 }, `${label} inspect tables`);
    assertEq(env.data.actionLogCount, 1, `${label} inspect actionLogCount`);
    assertEq(env.data.checksum, cIns.env.data.checksum, `${label} inspect checksum`);
  }
  assertEq(normEnvNoRev(cIns.env), normEnvNoRev(hIns), 'CLI vs Host save.inspect（信封 revision 除外，data 全等比）');
  assertEq(normEnv(wIns), normEnv(hIns), 'Workbench vs Host save.inspect');
  assertEq(cIns.env.revision, 0, 'CLI save.inspect 为独立新进程、信封 revision=0');
  assertEq(hIns.revision, 1, 'Host 长驻实例信封 revision=1');

  const cVer = cli(dirs.cli, ['save', 'verify'].concat(cliModel(), ['--save', SAVE_REL]));
  const wVer = await invokeHttp(C.wb.port, 'save.verify', { workspaceId: C.wbWs, savePath: SAVE_REL });
  const hVer = C.host.invoke('save.verify', { workspaceId: C.hostWs, savePath: SAVE_REL });
  for (const [label, env] of [['CLI', cVer.env], ['Workbench', wVer], ['Host', hVer]]) {
    assertEq(env.ok, true, `${label} save.verify ok`);
    assertEq(env.data.valid, true, `${label} verify valid`);
    assertEq(env.data.checksumOk, true, `${label} verify checksumOk`);
    assertEq(env.data.contractOk, true, `${label} verify contractOk`);
    assertEq(env.data.invariantsOk, true, `${label} verify invariantsOk`);
    assertEq(env.data.diagnostics, [], `${label} verify diagnostics`);
  }
  assertEq(normEnvNoRev(cVer.env), normEnvNoRev(hVer), 'CLI vs Host save.verify（信封 revision 除外，data 全等比）');
  assertEq(normEnv(wVer), normEnv(hVer), 'Workbench vs Host save.verify');

  const cRep = cli(dirs.cli, ['replay'].concat(cliModel(), ['--save-in', SAVE_REL, '--save', SAVE_REL]));
  const wRep = await invokeHttp(C.wb.port, 'save.replay', { workspaceId: C.wbWs, savePath: SAVE_REL });
  const hRep = C.host.invoke('save.replay', { workspaceId: C.hostWs, savePath: SAVE_REL });
  for (const [label, env] of [['CLI', cRep.env], ['Workbench', wRep], ['Host', hRep]]) {
    assertEq(env.ok, true, `${label} save.replay ok`);
    assertEq(env.data.steps, 1, `${label} replay steps`);
    assertEq(env.data.revision, 1, `${label} replay revision`);
    assertEq(env.data.verified.steps, 1, `${label} replay verified.steps（重放步数）`);
    assertEq(env.data.verified.tables, ['Score', 'Stash'], `${label} replay verified.tables`);
    assertEq(env.data.verified.rng, true, `${label} replay verified.rng`);
    assertEq(env.data.verified.revision, true, `${label} replay verified.revision`);
    assertEq(env.data.verified.actionLog, true, `${label} replay verified.actionLog`);
    assertEq(env.data.verified.factsPerStep, true, `${label} replay verified.factsPerStep`);
  }
  assertEq(normEnv(cRep.env), normEnv(hRep), 'CLI vs Host save.replay');
  assertEq(normEnv(wRep), normEnv(hRep), 'Workbench vs Host save.replay');

  // MCP 偏差：只读工具面不含 save.*；写后状态经 chalk_query 仍一致
  const tl = await C.mcp.request('tools/list', metaFor({}));
  const names = tl.result.tools.map((t) => t.name);
  assert(!names.some((n) => /^chalk_save|save[._](list|inspect|verify|replay)/.test(n)), 'MCP 不应有只读 save.* 工具');
  const mQ = await mcpCall(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC' });
  assertEq(mQ.result.structuredContent.data.rows, [[1, 5]], 'MCP 写后状态应一致');
});

test('CONS-15 写后读取：query.run/table.read Score 四端一致；prove High(1,5) 三面一致（已可证）', async () => {
  const sql = 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC';
  const cQ = cli(dirs.cli, ['query'].concat(cliModel(), ['--save-in', SAVE_REL, '--query', sql]));
  const wQ = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sql });
  const mQ = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sql });
  const hQ = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sql });
  for (const [label, env] of [['CLI', cQ.env], ['Workbench', wQ], ['MCP', mQ], ['Host', hQ]]) {
    assertEq(env.ok, true, `${label} 写后 query ok`);
    assertEq(env.data.rows, [[1, 5]], `${label} 写后 Score 行`);
    assertEq(env.revision, 1, `${label} 写后 revision`);
  }
  assertEq(normEnv(cQ.env), normEnv(hQ), 'CLI vs Host 写后 query');
  assertEq(normEnv(wQ), normEnv(hQ), 'Workbench vs Host 写后 query');
  assertEq(normEnv(fromMcp(mQ)), normEnv(hQ), 'MCP vs Host 写后 query');

  const cT = cli(dirs.cli, ['table'].concat(cliModel(), ['--save-in', SAVE_REL, '--name', 'Score', '--order-by', 'id:asc']));
  const wT = await invokeHttp(C.wb.port, 'table.read', { workspaceId: C.wbWs, name: 'Score', orderBy: [{ column: 'id', dir: 'asc' }] });
  const mT = await mcpEnv(C.mcp, 'chalk_read_table', { workspaceId: C.mcpWs, name: 'Score', orderBy: [{ column: 'id', dir: 'asc' }] });
  const hT = C.host.invoke('table.read', { workspaceId: C.hostWs, name: 'Score', orderBy: [{ column: 'id', dir: 'asc' }] });
  for (const [label, env] of [['CLI', cT.env], ['Workbench', wT], ['MCP', mT], ['Host', hT]]) {
    assertEq(env.ok, true, `${label} 写后 table.read ok`);
    assertEq(env.data.rows, [[1, 5]], `${label} 写后 Score 表行`);
  }
  assertEq(normEnv(cT.env), normEnv(hT), 'CLI vs Host 写后 table.read');
  assertEq(normEnv(wT), normEnv(hT), 'Workbench vs Host 写后 table.read');
  assertEq(normEnv(fromMcp(mT)), normEnv(hT), 'MCP vs Host 写后 table.read');

  const cPr = cli(dirs.cli, ['prove'].concat(cliModel(), ['--save-in', SAVE_REL, '--relation', 'High', '--tuple', '[1,5]']));
  const wPr = await invokeHttp(C.wb.port, 'analyze.prove', { workspaceId: C.wbWs, relation: 'High', tuple: [1, 5] });
  const hPr = C.host.invoke('analyze.prove', { workspaceId: C.hostWs, relation: 'High', tuple: [1, 5] });
  for (const [label, env] of [['CLI', cPr.env], ['Workbench', wPr], ['Host', hPr]]) {
    assertEq(env.ok, true, `${label} 写后 prove ok`);
    assertEq(env.data.proven, true, `${label} 写后 prove 应为 true`);
    assert(typeof env.data.nodes === 'number' && env.data.nodes > 0, `${label} 写后 prove nodes 应 >0`);
  }
  assertEq(normEnv(cPr.env), normEnv(hPr), 'CLI vs Host 写后 prove');
  assertEq(normEnv(wPr), normEnv(hPr), 'Workbench vs Host 写后 prove');
});

test('CONS-16 过期 revision：四端同报 E_STALE_REVISION 且无状态变化', async () => {
  const staleArgs = { who: 2, k: 3 };
  const staleData = { expectedRevision: 0, currentRevision: 1 };
  const c = cli(dirs.cli, ['run'].concat(
    cliModel(),
    ['--execute', '--save-in', SAVE_REL, '--command', 'ScoreUp', '--args', JSON.stringify(staleArgs),
      '--expected-revision', '0', '--request-id', STALE_REQ]
  ));
  assertEq(c.status, 1, `CLI stale 退出码应为 1: ${JSON.stringify(c.env)}`);
  const w = await invokeHttp(C.wb.port, 'command.execute', {
    workspaceId: C.wbWs, command: 'ScoreUp', args: staleArgs, expectedRevision: 0, requestId: STALE_REQ, confirm: true,
  });
  const mFrame = await mcpCall(C.mcp, 'execute_command', {
    workspaceId: C.mcpWs, command: 'ScoreUp', args: staleArgs, expectedRevision: 0, requestId: STALE_REQ,
  });
  assert(!mFrame.error, `MCP stale 应为工具结果: ${JSON.stringify(mFrame.error)}`);
  assertEq(mFrame.result.resultType, 'complete', 'MCP stale 直接 complete（不进入 elicitation）');
  const m = mFrame.result.structuredContent;
  assertMcpEnvelope(m, 'execute_command', 'MCP stale');
  const h = C.host.invoke('command.execute', {
    workspaceId: C.hostWs, command: 'ScoreUp', args: staleArgs, expectedRevision: 0, requestId: STALE_REQ,
  });
  for (const [label, env] of [['CLI', c.env], ['Workbench', w], ['Host', h]]) {
    assertEnvelope(env, `${label} stale`);
    assertEq(env.ok, false, `${label} stale ok:false`);
    assertEq(env.kind, 'error', `${label} stale kind`);
    assertEq(env.code, 'E_STALE_REVISION', `${label} stale code`);
    assertEq(env.data, staleData, `${label} stale data`);
    assertEq(env.revision, 1, `${label} stale 信封 revision`);
  }
  assertEq(m.ok, false, 'MCP stale ok:false');
  assertEq(m.kind, 'error', 'MCP stale kind');
  assertEq(m.code, 'E_STALE_REVISION', 'MCP stale code');
  assertEq(m.data, staleData, 'MCP stale data');
  assertEq(m.revision, 1, 'MCP stale 信封 revision');
  assertEq(normEnv(c.env), normEnv(h), 'CLI vs Host stale 错误信封');
  assertEq(normEnv(w), normEnv(h), 'Workbench vs Host stale 错误信封');
  assertEq(normEnv(fromMcp(m)), normEnv(h), 'MCP vs Host stale 错误信封');
  const sql = 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC';
  const cQ = cli(dirs.cli, ['query'].concat(cliModel(), ['--save-in', SAVE_REL, '--query', sql]));
  const wQ = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sql });
  const mQ = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sql });
  const hQ = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sql });
  for (const [label, env] of [['CLI', cQ.env], ['Workbench', wQ], ['MCP', mQ], ['Host', hQ]]) {
    assertEq(env.revision, 1, `${label} stale 后 revision 仍为 1`);
    assertEq(env.data.rows, [[1, 5]], `${label} stale 后 Score 不变`);
  }
  for (const k of ['cli', 'wb', 'mcp', 'host']) {
    assertEq(shaFile(path.join(dirs[k], SAVE_REL)), C.saveHashAfterWrite[k], `${k} 存档文件不应被 stale 写改动`);
  }
});

test('CONS-17 统一错误结构：13 字段信封 + 错误码一致（无 ORDER BY 的 LIMIT / 未知表 / 未知命令）', async () => {
  const sqlLimit = 'SELECT i.id AS id FROM Item AS i LIMIT 1';
  const sqlNoTable = 'SELECT x.id AS id FROM NoSuchTable AS x';

  const cA = cli(dirs.cli, ['query'].concat(cliModel(), ['--save-in', SAVE_REL, '--query', sqlLimit]));
  const wA = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sqlLimit });
  const mA = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sqlLimit });
  const hA = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sqlLimit });
  for (const [label, env] of [['CLI', cA.env], ['Workbench', wA], ['Host', hA]]) {
    assertEnvelope(env, `${label} LIMIT`);
    assertEq(env.ok, false, `${label} LIMIT ok:false`);
    assertEq(env.code, 'E_SEM_LIMIT_ORDER', `${label} LIMIT code`);
  }
  assertMcpEnvelope(mA, 'chalk_query', 'MCP LIMIT');
  assertEq(mA.ok, false, 'MCP LIMIT ok:false');
  assertEq(mA.code, 'E_SEM_LIMIT_ORDER', 'MCP LIMIT code');
  assertEq(normEnv(cA.env), normEnv(hA), 'CLI vs Host LIMIT 错误信封');
  assertEq(normEnv(wA), normEnv(hA), 'Workbench vs Host LIMIT 错误信封');
  assertEq(normEnv(fromMcp(mA)), normEnv(hA), 'MCP vs Host LIMIT 错误信封');

  const cB = cli(dirs.cli, ['query'].concat(cliModel(), ['--save-in', SAVE_REL, '--query', sqlNoTable]));
  const wB = await invokeHttp(C.wb.port, 'query.run', { workspaceId: C.wbWs, query: sqlNoTable });
  const mB = await mcpEnv(C.mcp, 'chalk_query', { workspaceId: C.mcpWs, query: sqlNoTable });
  const hB = C.host.invoke('query.run', { workspaceId: C.hostWs, query: sqlNoTable });
  for (const [label, env] of [['CLI', cB.env], ['Workbench', wB], ['MCP', mB], ['Host', hB]]) {
    assertEq(env.ok, false, `${label} 未知表 ok:false`);
    assertEq(env.code, 'E_SEM_UNDEFINED', `${label} 未知表 code`);
  }
  assertEq(normEnv(cB.env).code, normEnv(hB).code, 'CLI vs Host 未知表');
  assertEq(normEnv(wB).code, normEnv(hB).code, 'Workbench vs Host 未知表');
  assertEq(normEnv(fromMcp(mB)).code, normEnv(hB).code, 'MCP vs Host 未知表');

  const cC = cli(dirs.cli, ['dry-run'].concat(cliModel(), ['--save-in', SAVE_REL, '--command', 'NoSuchCommand', '--args', '{}']));
  const wC = await invokeHttp(C.wb.port, 'command.dryRun', { workspaceId: C.wbWs, command: 'NoSuchCommand', args: {} });
  const mC = await mcpEnv(C.mcp, 'chalk_dry_run', { workspaceId: C.mcpWs, command: 'NoSuchCommand', args: {} });
  const hC = C.host.invoke('command.dryRun', { workspaceId: C.hostWs, command: 'NoSuchCommand', args: {} });
  for (const [label, env] of [['CLI', cC.env], ['Workbench', wC], ['MCP', mC], ['Host', hC]]) {
    assertEq(env.ok, false, `${label} 未知命令 ok:false`);
    assertEq(env.code, 'E_COMMAND_UNKNOWN', `${label} 未知命令 code`);
  }
  assertEq(normEnv(cC.env), normEnv(hC), 'CLI vs Host 未知命令信封');
  assertEq(normEnv(wC), normEnv(hC), 'Workbench vs Host 未知命令信封');
  assertEq(normEnv(fromMcp(mC)), normEnv(hC), 'MCP vs Host 未知命令信封');
});

// ---------------------------------------------------------------------------
// CLI `save migrate` 与 Workbench/Host 一致（契约版本透传）
// ---------------------------------------------------------------------------

const MIG_SPEC = {
  format: 'chalk-migrations',
  version: 1,
  schemas: {
    1: { Score: ['id', 'n'] },
    2: { Score: ['id', 'n'] },
  },
  migrations: [{
    from: 1,
    to: 2,
    description: 'Score.n: 2 -> 7',
    ops: [{ op: 'mapValues', table: 'Score', column: 'n', map: { 2: 7 }, default: 0 }],
  }],
};

function seal(doc) {
  const body = {};
  for (const k of Object.keys(doc)) if (k !== 'checksum') body[k] = doc[k];
  return Object.assign({}, body, { checksum: checksumOf(body) });
}

const MIG_V1_SAVE = seal({
  format: 'chalk-save',
  formatVersion: 1,
  schemaVersion: 1,
  languageVersion: '0.9-r1',
  systemVersion: '1.0',
  contentPack: { name: 'mig', version: 1 },
  tables: { Score: [[1, 2]] },
  rng: { seed: 0, state: 0 },
  revision: 0,
  actionLog: [],
});

function writeMigFixture(dir) {
  fs.mkdirSync(path.join(dir, 'migrations'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'saves'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'mig.chalk'),
    'MODULE mig\nSAVE TABLE Score { KEY(id) id Int, n Int };\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'content.chalkc'), 'CONTENT PACK "mig" VERSION 1;\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'migrations', 'chalk-migrations.json'),
    JSON.stringify(MIG_SPEC, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'saves', 'old.save.json'),
    JSON.stringify(MIG_V1_SAVE, null, 2) + '\n', 'utf8');
}

test('CONS-18 CLI save migrate 与 Workbench/Host 一致（dryRun/执行/迁后 verify；--schema-version 透传）', async () => {
  const mig = {
    cli: path.join(TMP_ABS, 'mig-cli'),
    wb: path.join(TMP_ABS, 'mig-wb'),
    host: path.join(TMP_ABS, 'mig-host'),
  };
  for (const k of Object.keys(mig)) writeMigFixture(mig[k]);
  const OLD_REL = 'saves/old.save.json';
  const oldHash = {};
  for (const k of Object.keys(mig)) oldHash[k] = shaFile(path.join(mig[k], OLD_REL));

  let wbMig = null;
  let hostMig = null;
  let wbWs = null;
  let hostWs = null;
  try {
    wbMig = await createWorkbenchServer({ root: mig.wb, port: 0, enableWrite: true, schemaVersion: 2 });
    const wbOpen = await invokeHttp(wbMig.port, 'workspace.open', {
      systemPaths: ['mig.chalk'], contentPaths: ['content.chalkc'],
    });
    assertEq(wbOpen.ok, true, `WB mig open: ${JSON.stringify(wbOpen).slice(0, 300)}`);
    wbWs = wbOpen.workspaceId;
    hostMig = createHost({ rootDir: mig.host, allowWrite: true, schemaVersion: 2 });
    const hostOpen = hostMig.invoke('workspace.open', {
      systemPaths: ['mig.chalk'], contentPaths: ['content.chalkc'],
    });
    assertEq(hostOpen.ok, true, `Host mig open: ${JSON.stringify(hostOpen).slice(0, 300)}`);
    hostWs = hostOpen.workspaceId;

    const cliMigModel = ['--system', 'mig.chalk', '--content', 'content.chalkc', '--schema-version', '2'];
    // ---- dryRun ----
    const cDry = cli(mig.cli, ['save', 'migrate'].concat(cliMigModel,
      ['--save', OLD_REL, '--to-version', '2', '--dry-run', '--expected-revision', '0', '--request-id', 'mig-dry']));
    assertEq(cDry.status, 0, `CLI migrate dryRun: ${JSON.stringify(cDry.env).slice(0, 300)}`);
    const wDry = await invokeHttp(wbMig.port, 'save.migrate', {
      workspaceId: wbWs, savePath: OLD_REL, toVersion: 2, dryRun: true, expectedRevision: 0, requestId: 'mig-dry', confirm: true,
    });
    const hDry = hostMig.invoke('save.migrate', {
      workspaceId: hostWs, savePath: OLD_REL, toVersion: 2, dryRun: true, expectedRevision: 0, requestId: 'mig-dry',
    });
    for (const [label, env] of [['CLI', cDry.env], ['Workbench', wDry], ['Host', hDry]]) {
      assertEq(env.ok, true, `${label} migrate dryRun ok`);
      assertEq(env.data.fromVersion, 1, `${label} dryRun fromVersion`);
      assertEq(env.data.toVersion, 2, `${label} dryRun toVersion`);
      assertEq(env.data.result, 'dry-run', `${label} dryRun result`);
      assertEq(env.data.steps.length, 1, `${label} dryRun steps`);
      assertEq(env.data.steps[0].from, 1, `${label} dryRun step.from`);
      assertEq(env.data.steps[0].to, 2, `${label} dryRun step.to`);
      assertEq(env.data.steps[0].ops, ['mapValues'], `${label} dryRun step.ops`);
    }
    assertEq(normEnv(cDry.env), normEnv(hDry), 'CLI vs Host migrate dryRun');
    assertEq(normEnv(wDry), normEnv(hDry), 'Workbench vs Host migrate dryRun');
    const dryChecksum = hDry.data.checksum;
    for (const k of Object.keys(mig)) {
      assertEq(shaFile(path.join(mig[k], OLD_REL)), oldHash[k], `${k} dryRun 后原档字节不变`);
    }

    // ---- 执行迁移 ----
    const cGo = cli(mig.cli, ['save', 'migrate'].concat(cliMigModel,
      ['--save', OLD_REL, '--to-version', '2', '--expected-revision', '0', '--request-id', 'mig-go']));
    assertEq(cGo.status, 0, `CLI migrate exec: ${JSON.stringify(cGo.env).slice(0, 300)}`);
    const wGo = await invokeHttp(wbMig.port, 'save.migrate', {
      workspaceId: wbWs, savePath: OLD_REL, toVersion: 2, dryRun: false, expectedRevision: 0, requestId: 'mig-go', confirm: true,
    });
    const hGo = hostMig.invoke('save.migrate', {
      workspaceId: hostWs, savePath: OLD_REL, toVersion: 2, dryRun: false, expectedRevision: 0, requestId: 'mig-go',
    });
    for (const [label, env] of [['CLI', cGo.env], ['Workbench', wGo], ['Host', hGo]]) {
      assertEq(env.ok, true, `${label} migrate exec ok`);
      assertEq(env.data.result, 'migrated', `${label} migrate result`);
      assertEq(env.data.checksum, dryChecksum, `${label} migrate checksum 应与 dryRun 一致`);
    }
    assertEq(normEnv(cGo.env), normEnv(hGo), 'CLI vs Host migrate exec');
    assertEq(normEnv(wGo), normEnv(hGo), 'Workbench vs Host migrate exec');
    const docs = {
      cli: JSON.parse(fs.readFileSync(path.join(mig.cli, OLD_REL), 'utf8')),
      wb: JSON.parse(fs.readFileSync(path.join(mig.wb, OLD_REL), 'utf8')),
      host: JSON.parse(fs.readFileSync(path.join(mig.host, OLD_REL), 'utf8')),
    };
    assertEq(docs.cli, docs.wb, 'CLI 迁移后存档 vs Workbench');
    assertEq(docs.cli, docs.host, 'CLI 迁移后存档 vs Host');
    assertEq(docs.cli.schemaVersion, 2, '迁移后 schemaVersion');
    assertEq(docs.cli.tables, { Score: [[1, 7]] }, '迁移后表数据');
    assertEq(docs.cli.revision, 0, '迁移后 revision');
    assertEq(docs.cli.actionLog, [], '迁移后 actionLog 仍为空');

    // ---- 迁后 verify（三面一致）----
    const cVer = cli(mig.cli, ['save', 'verify'].concat(cliMigModel, ['--save', OLD_REL]));
    const wVer = await invokeHttp(wbMig.port, 'save.verify', { workspaceId: wbWs, savePath: OLD_REL });
    const hVer = hostMig.invoke('save.verify', { workspaceId: hostWs, savePath: OLD_REL });
    for (const [label, env] of [['CLI', cVer.env], ['Workbench', wVer], ['Host', hVer]]) {
      assertEq(env.ok, true, `${label} 迁后 verify ok`);
      assertEq(env.data.valid, true, `${label} 迁后 verify valid`);
      assertEq(env.data.diagnostics, [], `${label} 迁后 verify diagnostics`);
      assertEq(env.data.saveId, OLD_REL, `${label} 迁后 verify saveId`);
    }
    // 迁后 inspect 确认 schemaVersion=2（三面一致）
    const cIns = cli(mig.cli, ['save', 'inspect'].concat(cliMigModel, ['--save', OLD_REL]));
    const wIns = await invokeHttp(wbMig.port, 'save.inspect', { workspaceId: wbWs, savePath: OLD_REL });
    const hIns = hostMig.invoke('save.inspect', { workspaceId: hostWs, savePath: OLD_REL });
    for (const [label, env] of [['CLI', cIns.env], ['Workbench', wIns], ['Host', hIns]]) {
      assertEq(env.ok, true, `${label} 迁后 inspect ok`);
      assertEq(env.data.schemaVersion, 2, `${label} 迁后 inspect schemaVersion`);
    }
    assertEq(normEnv(cIns.env), normEnv(hIns), 'CLI vs Host 迁后 inspect');
    assertEq(normEnv(wIns), normEnv(hIns), 'Workbench vs Host 迁后 inspect');
    assertEq(normEnv(cVer.env), normEnv(hVer), 'CLI vs Host 迁后 verify');
    assertEq(normEnv(wVer), normEnv(hVer), 'Workbench vs Host 迁后 verify');

    // ---- CLI 参数校验：非法 --schema-version 非 0 退出；未知 save 子命令 ----
    const cBad = cli(mig.cli, ['save', 'migrate'].concat(
      ['--system', 'mig.chalk', '--content', 'content.chalkc', '--schema-version', '0',
        '--save', OLD_REL, '--to-version', '2', '--dry-run']));
    assertEq(cBad.status, 1, `非法 --schema-version 应退出码 1: ${JSON.stringify(cBad.env)}`);
    assertEq(cBad.env.ok, false, '非法 --schema-version ok:false');
    assertHas(cBad.env.message, 'schema-version', '非法 --schema-version 错误信息');
    const cBadSub = cli(mig.cli, ['save', 'bogus'].concat(cliModel()));
    assertEq(cBadSub.status, 1, `未知 save 子命令应退出码 1: ${JSON.stringify(cBadSub.env)}`);
    assertHas(cBadSub.env.message, '未知 save 子命令', '未知 save 子命令提示');
  } finally {
    if (wbMig) await wbMig.close();
    if (hostMig && hostWs) { try { hostMig.invoke('workspace.close', { workspaceId: hostWs }); } catch (e) { /* ignore */ } }
  }
});

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

function cleanup() {
  removeTmpDir(TMP_ABS);
}

async function main() {
  removeTmpDir(TMP_ABS, { quiet: true });
  for (const k of Object.keys(dirs)) writeFixture(dirs[k]);

  try {
    C.host = createHost({ rootDir: dirs.host });
    const hOpen = C.host.invoke('workspace.open', {
      systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'], seed: 0,
    });
    if (!hOpen.ok) throw new Error(`Host open 失败: ${JSON.stringify(hOpen).slice(0, 400)}`);
    C.hostWs = hOpen.workspaceId;

    C.wb = await createWorkbenchServer({ root: dirs.wb, port: 0, enableWrite: true });
    const wOpen = await invokeHttp(C.wb.port, 'workspace.open', {
      systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'], seed: 0,
    });
    if (!wOpen.ok) throw new Error(`Workbench open 失败: ${JSON.stringify(wOpen).slice(0, 400)}`);
    C.wbWs = wOpen.workspaceId;

    const env = Object.assign({}, process.env);
    for (const k of Object.keys(env)) if (k.startsWith('CHALK_')) delete env[k];
    env.CHALK_ROOT = dirs.mcp;
    env.CHALK_MCP_STATE_SECRET = 'consistency-test-secret';
    // 外层显式固定语言版本时（如 0.1 全量回归 CHALK_LANG=0.1），MCP 子进程须与 CLI/Workbench/Host 同版本
    if (process.env.CHALK_LANG) env.CHALK_LANG = process.env.CHALK_LANG;
    const child = spawn(process.execPath, [MCP_SERVER, '--enable-write'], { env, stdio: ['pipe', 'pipe', 'pipe'] });
    C.mcp = new McpClient(child);
    const mOpen = await mcpCall(C.mcp, 'chalk_open', {
      systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'], seed: 0,
    });
    if (mOpen.error) throw new Error(`MCP open 协议错误: ${JSON.stringify(mOpen.error)}`);
    const mSc = mOpen.result.structuredContent;
    if (!mSc.ok) throw new Error(`MCP open 失败: ${JSON.stringify(mSc).slice(0, 400)}`);
    C.mcpWs = mSc.workspaceId;

    let total = 0;
    let passed = 0;
    let failed = 0;
    console.log('Consistency (CLI / Workbench / MCP / Host)');
    for (const t of tests) {
      total++;
      try {
        await t.fn();
        passed++;
        console.log(`  ok ${total}: ${t.name}`);
      } catch (e) {
        failed++;
        console.log(`  FAIL ${total}: ${t.name}`);
        const detail = e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n        ') : String(e);
        console.log(`        ${detail}`);
      }
    }
    console.log(`CONSISTENCY total=${total} passed=${passed} failed=${failed}`);
    return failed === 0 ? 0 : 1;
  } finally {
    try {
      if (C.mcp) await C.mcp.shutdown();
    } catch (e) { /* ignore */ }
    try {
      if (C.wb) await C.wb.close();
    } catch (e) { /* ignore */ }
    try {
      if (C.host && C.hostWs) C.host.invoke('workspace.close', { workspaceId: C.hostWs });
    } catch (e) { /* ignore */ }
    cleanup();
  }
}

main().then((code) => {
  process.exitCode = code;
}).catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  cleanup();
  process.exitCode = 1;
});
