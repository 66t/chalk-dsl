#!/usr/bin/env node
'use strict';

// R3 MCP 只读骨架端到端测试（CHALK-R3-SUBSET §9）
//
// 以子进程方式拉起 `src/mcp/server.js`（CHALK_ROOT 指向临时夹具目录），通过 stdio
// 逐行收发 JSON-RPC 2.0，断言：
//   - stdout 只含合法 JSON-RPC 帧（逐行可解析、id 保留、日志只在 stderr）；
//   - server/discover + tools/list（恰好 9 个只读工具，无写工具）；
//   - 9 个工具全部经 Host API 只读执行（含模板生成物、analyze.impact、workspace.list）；
//   - Host 业务错误是正常 tool result（isError:false / ok:false / code）；
//   - 未知工具与写工具调用一律 JSON-RPC -32602 E_MCP_UNKNOWN_TOOL；
//   - resources/list + resources/read（summary/objects/object/source）与错误码约定：
//       非法 URI 形态 → data.code = 'E_MCP_UNKNOWN_RESOURCE'
//       合法 URI 但工作区/对象/模块/文件不可用 → data.code = 'E_MCP_RESOURCE_NOT_FOUND'
//       缺 uri → data.code = 'E_MCP_INVALID_PARAMS'
//   - 只读性：夹具文件哈希不变、目录无新增文件、revision 不增长；
//   - stdin EOF 退出码 0；非法 CHALK_ROOT 退出码非 0。
//
// 运行：node tests/mcp/run.js

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const SERVER = path.join(ROOT, 'src', 'mcp', 'server.js');

const TMP_REL = `tests/.tmp-mcp-${process.pid}`;
const TMP_ABS = path.join(ROOT, TMP_REL);
const FIXTURE_ABS = path.join(TMP_ABS, 'fixture');

// ---------------------------------------------------------------------------
// 极简测试 runner（支持 async）
// ---------------------------------------------------------------------------

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}

// ---------------------------------------------------------------------------
// 夹具（临时目录）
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
  'VIEW HighView AS SELECT h.id AS id FROM High AS h;',
  '',
  'OPERATION Add(who: Int, k: Int) {',
  '  EFFECTS { add Score(who, k); }',
  '};',
  '',
  'COMMAND Up(who: Int, k: Int) -> Add(who, k);',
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
  'CONTENT PACK "mcp" VERSION 1;',
  'Item: (1, "Sword", 20), (2, "Potion", 5);',
  '',
].join('\n');

function writeFixture() {
  fs.mkdirSync(FIXTURE_ABS, { recursive: true });
  fs.writeFileSync(path.join(FIXTURE_ABS, 'main.chalk'), MAIN_SRC, 'utf8');
  fs.writeFileSync(path.join(FIXTURE_ABS, 'lib.chalk'), LIB_SRC, 'utf8');
  fs.writeFileSync(path.join(FIXTURE_ABS, 'content.chalkc'), CONTENT_SRC, 'utf8');
}

function hashDir(dir) {
  const entries = [];
  const walk = (d, prefix) => {
    for (const name of fs.readdirSync(d).sort()) {
      const abs = path.join(d, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      const st = fs.statSync(abs);
      if (st.isDirectory()) walk(abs, rel);
      else entries.push(`${rel}:${crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex')}`);
    }
  };
  walk(dir, '');
  return crypto.createHash('sha256').update(entries.join('\n')).digest('hex');
}

// ---------------------------------------------------------------------------
// stdio 客户端（顺序收发：服务端严格按行处理，帧顺序与请求顺序一致）
// ---------------------------------------------------------------------------

const PROTOCOL_META = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientCapabilities': {},
  'io.modelcontextprotocol/clientInfo': { name: 'chalk-mcp-test', version: '0.1.0' },
};

function withMeta(params) {
  return Object.assign({ _meta: JSON.parse(JSON.stringify(PROTOCOL_META)) }, params || {});
}

class McpClient {
  constructor(child) {
    this.child = child;
    this.frames = [];
    this.waiters = [];
    this.lines = [];
    this.frameCount = 0;
    this.badLines = [];
    this.idLog = [];
    this.responseIds = [];
    this.nextId = 100;
    this.stderrText = '';
    this.rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
    this.rl.on('line', (line) => this.onLine(line));
    child.stderr.on('data', (d) => { this.stderrText += d.toString('utf8'); });
  }

  onLine(line) {
    this.lines.push(line);
    let frame;
    try {
      frame = JSON.parse(line);
    } catch (e) {
      this.badLines.push({ line, error: String(e && e.message) });
      return;
    }
    this.frames.push(frame);
    this.frameCount++;
    this.responseIds.push(frame.id === undefined ? null : frame.id);
    this.flush();
  }

  flush() {
    while (this.waiters.length && this.frames.length) {
      const w = this.waiters.shift();
      w(this.frames.shift());
    }
  }

  nextFrame(timeoutMs = 5000) {
    if (this.frames.length) return Promise.resolve(this.frames.shift());
    return new Promise((resolve, reject) => {
      const wrapped = (f) => { clearTimeout(timer); resolve(f); };
      const timer = setTimeout(() => {
        const i = this.waiters.indexOf(wrapped);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error(`等待 stdout 响应超时（${timeoutMs}ms）`));
      }, timeoutMs);
      this.waiters.push(wrapped);
    });
  }

  sendRawLine(line) {
    this.child.stdin.write(line + '\n');
  }

  async request(method, params, explicitId) {
    const id = explicitId === undefined ? this.nextId++ : explicitId;
    this.idLog.push(id);
    this.sendRawLine(JSON.stringify({ jsonrpc: '2.0', id, method, params: params || {} }));
    const frame = await this.nextFrame();
    if (frame.id !== id) {
      throw new Error(`响应 id 不匹配: 期望 ${id}，实际 ${frame.id}（method=${method}）`);
    }
    return frame;
  }
}

let client = null;
let exitPromise = null;
let wsId = null;
let fixtureHashBefore = null;

async function toolCall(name, args) {
  const frame = await client.request('tools/call', withMeta({ name, arguments: args || {} }));
  return frame;
}

function envKeys() {
  return ['apiVersion', 'citations', 'code', 'data', 'diagnostics', 'kind', 'message',
    'nextCursor', 'ok', 'phase', 'revision', 'tool', 'truncated', 'workspaceId'];
}

function assertEnvelope(sc, tool, label) {
  assert(sc && typeof sc === 'object', `${label}: structuredContent 缺失`);
  assertEq(Object.keys(sc).sort(), envKeys(), `${label}: structuredContent 应为 Host 信封 13 字段 + tool`);
  assertEq(sc.tool, tool, `${label}: tool 字段`);
  assertEq(sc.apiVersion, '1.0', `${label}: apiVersion`);
  assertEq(typeof sc.ok, 'boolean', `${label}: ok 类型`);
  assertEq(typeof sc.truncated, 'boolean', `${label}: truncated 类型`);
  assert(Array.isArray(sc.citations), `${label}: citations 类型`);
  assert(Array.isArray(sc.diagnostics), `${label}: diagnostics 类型`);
}

// ===========================================================================
// 测试用例
// ===========================================================================

test('MCP-01 server/discover 返回 2026-07-28、serverInfo 与 capabilities', async () => {
  const frame = await client.request('server/discover', withMeta({}), 1);
  assertEq(frame.jsonrpc, '2.0');
  assertEq(frame.id, 1);
  assert(!frame.error, `不应为错误帧: ${JSON.stringify(frame.error)}`);
  const r = frame.result;
  assert(r && typeof r === 'object', '缺少 result');
  assertEq(r.resultType, 'complete');
  assertEq(r.protocolVersion, '2026-07-28');
  assert(r.serverInfo && typeof r.serverInfo.name === 'string' && r.serverInfo.name.length > 0, 'serverInfo.name 缺失');
  assert(typeof r.serverInfo.version === 'string' && r.serverInfo.version.length > 0, 'serverInfo.version 缺失');
  assert(r.capabilities && r.capabilities.tools && typeof r.capabilities.tools === 'object', 'capabilities.tools 缺失');
  assert(r.capabilities.resources && typeof r.capabilities.resources === 'object', 'capabilities.resources 缺失');
  assertEq(r.capabilities.tools.listChanged, false);
  assertEq(r.capabilities.resources.subscribe, false);
  // 能力宣告与实现一致：不宣告未实现的 prompts（prompts/list 会返回 -32601）
  assertEq(Object.keys(r.capabilities).sort(), ['resources', 'tools'], 'capabilities 只应宣告 tools/resources');
});

test('MCP-02 tools/list 恰含 9 个只读工具且无任何写工具', async () => {
  const EXPECTED = [
    'chalk_validate', 'chalk_open', 'chalk_list_objects', 'chalk_describe_object',
    'chalk_read_table', 'chalk_query', 'chalk_dry_run', 'chalk_impact', 'chalk_workspace_list',
  ];
  const FORBIDDEN = [
    'command.execute', 'save.save', 'save.load', 'save.replay', 'workspace.close',
    'execute_command', 'save_snapshot', 'load_save', 'execute', 'save',
  ];
  const frame = await client.request('tools/list', withMeta({}));
  assert(!frame.error, `tools/list 不应报错: ${JSON.stringify(frame.error)}`);
  const r = frame.result;
  assertEq(r.resultType, 'complete');
  assert(Array.isArray(r.tools), 'tools 应为数组');
  assertEq(r.tools.map((t) => t.name), EXPECTED, '工具名集合/顺序');
  assertEq(r.nextCursor, null);
  for (const t of r.tools) {
    assertEq(Object.keys(t).sort(), ['description', 'inputSchema', 'name'], `${t.name} 字段`);
    assert(typeof t.description === 'string' && t.description.length > 0, `${t.name} description`);
    assert(t.inputSchema && t.inputSchema.type === 'object', `${t.name} inputSchema.type`);
    assert(t.inputSchema.properties && typeof t.inputSchema.properties === 'object', `${t.name} inputSchema.properties`);
    assert(!FORBIDDEN.includes(t.name), `tools/list 不应出现写工具 ${t.name}`);
  }
});

test('MCP-03 tools/call chalk_open 打开夹具工作区（Host 信封 + tool）', async () => {
  const frame = await toolCall('chalk_open', { systemPaths: ['main.chalk'], contentPaths: ['content.chalkc'] });
  assert(!frame.error, `chalk_open 不应是协议错误: ${JSON.stringify(frame.error)}`);
  const r = frame.result;
  assertEq(r.resultType, 'complete');
  assertEq(r.isError, false);
  const sc = r.structuredContent;
  assertEnvelope(sc, 'chalk_open', 'chalk_open');
  assertEq(sc.ok, true, `chalk_open 应成功: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.revision, 0);
  assert(/^ws_/.test(String(sc.workspaceId)), `workspaceId 形状: ${sc.workspaceId}`);
  assertEq(sc.data.revision, 0);
  assertEq(sc.data.system.languageVersion, '0.9-r1');
  assertEq(sc.data.contentPack.name, 'mcp');
  // content[0].text 与 structuredContent 完全一致（序列化 JSON）
  assertEq(r.content.length, 1);
  assertEq(r.content[0].type, 'text');
  assertEq(JSON.parse(r.content[0].text), sc);
  wsId = sc.workspaceId;
});

test('MCP-04 tools/call chalk_query 只读查询 Item（内容包数据）', async () => {
  const frame = await toolCall('chalk_query', {
    workspaceId: wsId,
    query: 'SELECT i.id AS id, i.kind AS kind, i.price AS price FROM Item AS i ORDER BY i.id ASC',
  });
  const r = frame.result;
  assertEq(r.resultType, 'complete');
  assertEq(r.isError, false);
  const sc = r.structuredContent;
  assertEnvelope(sc, 'chalk_query', 'chalk_query');
  assertEq(sc.ok, true, `chalk_query 应成功: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.workspaceId, wsId);
  assertEq(sc.revision, 0);
  assertEq(sc.data.columns.map((c) => c.name), ['id', 'kind', 'price']);
  assertEq(sc.data.rows, [[1, 'Sword', 20], [2, 'Potion', 5]]);
  assertEq(sc.data.rowCount, 2);
  assertEq(JSON.parse(r.content[0].text), sc);
});

test('MCP-05 chalk_list_objects 含模板生成物 Stash/StashView 及全部对象', async () => {
  const frame = await toolCall('chalk_list_objects', { workspaceId: wsId });
  const sc = frame.result.structuredContent;
  assertEnvelope(sc, 'chalk_list_objects', 'chalk_list_objects');
  assertEq(sc.ok, true, `chalk_list_objects 应成功: ${JSON.stringify(sc.diagnostics)}`);
  const items = sc.data.items;
  assert(Array.isArray(items), 'items 应为数组');
  // 恰为 8 个对象（无模板内部泄漏）：command/operation/rule/save-table×2/table/view×2
  assertEq(
    items.map((x) => `${x.kind}:${x.name}`),
    ['command:Up', 'operation:Add', 'rule:High', 'save-table:Score', 'save-table:Stash',
      'table:Item', 'view:HighView', 'view:StashView'],
    '对象清单（kind:name）'
  );
  const find = (kind, name) => items.find((x) => x.kind === kind && x.name === name);
  assert(find('table', 'Item'), '缺少表 Item');
  assert(find('save-table', 'Score'), '缺少存档表 Score');
  assert(find('rule', 'High'), '缺少规则 High');
  assert(find('view', 'HighView'), '缺少视图 HighView');
  assert(find('operation', 'Add'), '缺少操作 Add');
  assert(find('command', 'Up'), '缺少命令 Up');
  // 模板展开生成物（跨模块 APPLY Metrics(Stash, StashView)）
  const stash = find('save-table', 'Stash');
  const stashView = find('view', 'StashView');
  assert(stash, '缺少模板生成的 SAVE TABLE Stash');
  assert(stashView, '缺少模板生成的 VIEW StashView');
  assertEq(stash.module, 'app', '模板生成物应归属调用方模块 app');
  assertEq(stashView.module, 'app', '模板生成物应归属调用方模块 app');
  assertEq(sc.data.total, items.length);
});

test('MCP-06 chalk_describe_object 描述 Item 表（列/键/来源）', async () => {
  const frame = await toolCall('chalk_describe_object', { workspaceId: wsId, kind: 'table', name: 'Item' });
  const sc = frame.result.structuredContent;
  assertEnvelope(sc, 'chalk_describe_object', 'chalk_describe_object');
  assertEq(sc.ok, true, `chalk_describe_object 应成功: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.data.kind, 'table');
  assertEq(sc.data.name, 'Item');
  assertEq(sc.data.columns.map((c) => c.name), ['id', 'kind', 'price']);
  assertEq(sc.data.columns.map((c) => c.type), ['Int', 'String', 'Int']);
  assertEq(sc.data.keys, ['id']);
  assertEq(sc.data.module, 'app');
  // 生成物也可描述
  const gen = await toolCall('chalk_describe_object', { workspaceId: wsId, kind: 'save-table', name: 'Stash' });
  const gsc = gen.result.structuredContent;
  assertEq(gsc.ok, true, `描述生成物 Stash 应成功: ${JSON.stringify(gsc.diagnostics)}`);
  assertEq(gsc.data.kind, 'save-table');
  assertEq(gsc.data.storage, 'save');
  assertEq(gsc.data.columns.map((c) => c.name), ['id', 'v']);
});

test('MCP-07 chalk_read_table 以结构化排序读取 Item 分页', async () => {
  const frame = await toolCall('chalk_read_table', {
    workspaceId: wsId,
    name: 'Item',
    orderBy: [{ column: 'id', dir: 'asc' }],
    limit: 10,
  });
  const sc = frame.result.structuredContent;
  assertEnvelope(sc, 'chalk_read_table', 'chalk_read_table');
  assertEq(sc.ok, true, `chalk_read_table 应成功: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.data.kind, 'table');
  assertEq(sc.data.name, 'Item');
  assertEq(sc.data.rows, [[1, 'Sword', 20], [2, 'Potion', 5]]);
  assertEq(sc.data.rowCount, 2);
  assertEq(sc.data.total, 2);
  assertEq(sc.truncated, false);
  // 结构化 filter
  const filtered = await toolCall('chalk_read_table', {
    workspaceId: wsId,
    name: 'Item',
    filter: { column: 'price', op: '>=', value: 10 },
    columns: ['id', 'price'],
  });
  const fsc = filtered.result.structuredContent;
  assertEq(fsc.ok, true);
  assertEq(fsc.data.columns.map((c) => c.name), ['id', 'price']);
  assertEq(fsc.data.rows, [[1, 20]]);
});

test('MCP-08 chalk_validate 校验夹具源码（valid:true）', async () => {
  const frame = await toolCall('chalk_validate', {
    systemPaths: ['main.chalk'],
    contentPaths: ['content.chalkc'],
  });
  const sc = frame.result.structuredContent;
  assertEnvelope(sc, 'chalk_validate', 'chalk_validate');
  assertEq(sc.ok, true, `chalk_validate 应成功: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.data.valid, true);
  assertEq(sc.data.diagnostics, []);
  assertEq(sc.data.summary.tables.save, 2);
  assertEq(sc.data.summary.views, 2);
  assertEq(sc.workspaceId, null);
});

test('MCP-09 chalk_dry_run 预演 COMMAND Up（不改状态、不消耗 RNG）', async () => {
  const frame = await toolCall('chalk_dry_run', { workspaceId: wsId, command: 'Up', args: { who: 1, k: 5 } });
  const r = frame.result;
  assertEq(r.isError, false);
  const sc = r.structuredContent;
  assertEnvelope(sc, 'chalk_dry_run', 'chalk_dry_run');
  assertEq(sc.ok, true, `chalk_dry_run 应成功（可用）: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.data.available, true);
  assertEq(sc.data.status, 'available');
  assertEq(sc.data.command, 'Up');
  assertEq(sc.data.operation, 'Add');
  assertEq(sc.data.wouldDrawRng, false);
  assertEq(sc.revision, 0, 'dry-run 不应改 revision');
});

test('MCP-10 chalk_impact 返回 Score 的下游规则/视图/操作/命令', async () => {
  const frame = await toolCall('chalk_impact', { workspaceId: wsId, target: 'Score' });
  const sc = frame.result.structuredContent;
  assertEnvelope(sc, 'chalk_impact', 'chalk_impact');
  assertEq(sc.ok, true, `chalk_impact 应成功: ${JSON.stringify(sc.diagnostics)}`);
  const d = sc.data;
  assertEq(d.target, 'Score');
  assert(d.directlyAffected.some((x) => x.kind === 'rule' && x.name === 'High'),
    `directlyAffected 应含 rule:High: ${JSON.stringify(d.directlyAffected)}`);
  assert(d.transitivelyAffected.some((x) => x.kind === 'view' && x.name === 'HighView'),
    `transitivelyAffected 应含 view:HighView: ${JSON.stringify(d.transitivelyAffected)}`);
  assert(d.affectedRules.includes('High'), `affectedRules 应含 High: ${JSON.stringify(d.affectedRules)}`);
  assert(d.affectedViews.includes('HighView'), `affectedViews 应含 HighView: ${JSON.stringify(d.affectedViews)}`);
  assert(d.affectedOperations.includes('Add'), `affectedOperations 应含 Add: ${JSON.stringify(d.affectedOperations)}`);
  assert(d.affectedCommands.includes('Up'), `affectedCommands 应含 Up: ${JSON.stringify(d.affectedCommands)}`);
  // kind:name 写法与裸名一致
  const frame2 = await toolCall('chalk_impact', { workspaceId: wsId, target: 'save-table:Score' });
  const sc2 = frame2.result.structuredContent;
  assertEq(sc2.ok, true);
  assertEq(sc2.data.directlyAffected, d.directlyAffected);
  assertEq(sc2.data.affectedCommands, d.affectedCommands);
});

test('MCP-11 chalk_workspace_list 返回已打开工作区（模块后序 + summary）', async () => {
  const frame = await toolCall('chalk_workspace_list', {});
  const sc = frame.result.structuredContent;
  assertEnvelope(sc, 'chalk_workspace_list', 'chalk_workspace_list');
  assertEq(sc.ok, true, `chalk_workspace_list 应成功: ${JSON.stringify(sc.diagnostics)}`);
  assertEq(sc.workspaceId, null);
  const list = sc.data.workspaces;
  assertEq(list.length, 1, '应恰有 1 个已打开工作区（validate 不登记工作区）');
  const ws = list[0];
  assertEq(ws.workspaceId, wsId);
  assertEq(ws.revision, 0);
  assertEq(ws.systemFile, 'main.chalk');
  assertEq(ws.contentFile, 'content.chalkc');
  assertEq(ws.modules.map((m) => m.name), ['lib', 'app'], '模块装载后序：lib 先，入口 app 最后');
  assertEq(ws.modules.find((m) => m.name === 'app').entry, true);
  assertEq(ws.modules.find((m) => m.name === 'lib').entry, false);
  assertEq(ws.modules.find((m) => m.name === 'lib').file, 'lib.chalk');
  assertEq(ws.modules.find((m) => m.name === 'app').file, 'main.chalk');
  assert(ws.summary && ws.summary.tables.save === 2, `summary.tables.save 应为 2: ${JSON.stringify(ws.summary)}`);
  assertEq(ws.summary.views, 2);
  assertEq(ws.summary.rules, 1);
});

test('MCP-12 Host 业务错误是正常 tool result（isError:false / ok:false / code）', async () => {
  // 1) 坏查询（未知关系）
  let frame = await toolCall('chalk_query', { workspaceId: wsId, query: 'SELECT m.x FROM Missing m' });
  assert(!frame.error, `业务错误不应是协议错误: ${JSON.stringify(frame.error)}`);
  let r = frame.result;
  assertEq(r.resultType, 'complete');
  assertEq(r.isError, false);
  let sc = r.structuredContent;
  assertEnvelope(sc, 'chalk_query', 'chalk_query(bad query)');
  assertEq(sc.ok, false);
  assert(typeof sc.code === 'string' && /^E_/.test(sc.code), `应带稳定错误码: ${sc.code}`);
  assertEq(sc.phase, 'query');
  assertEq(sc.revision, 0);
  assert(Array.isArray(sc.diagnostics) && sc.diagnostics.length >= 1, '应带诊断');
  assertEq(r.content[0].type, 'text');
  assertEq(JSON.parse(r.content[0].text), sc);
  // 2) 未知工作区
  frame = await toolCall('chalk_query', { workspaceId: 'ws_nope', query: 'SELECT i.id FROM Item AS i' });
  assert(!frame.error, `未知工作区不应是协议错误: ${JSON.stringify(frame.error)}`);
  r = frame.result;
  assertEq(r.resultType, 'complete');
  assertEq(r.isError, false);
  sc = r.structuredContent;
  assertEnvelope(sc, 'chalk_query', 'chalk_query(unknown ws)');
  assertEq(sc.ok, false);
  assertEq(sc.code, 'E_HOST_UNKNOWN_WORKSPACE');
  assertEq(sc.workspaceId, 'ws_nope');
  // 3) Host 层缺必填参数（chalk_validate 既无 workspaceId 也无 systemPaths；schema 未声明 required）
  //    → 由 Host 返回业务错误 E_ARG_MISSING（正常 tool result）
  frame = await toolCall('chalk_validate', {});
  assert(!frame.error, `Host E_ARG_MISSING 不应是协议错误: ${JSON.stringify(frame.error)}`);
  sc = frame.result.structuredContent;
  assertEq(frame.result.isError, false);
  assertEq(sc.ok, false);
  assertEq(sc.code, 'E_ARG_MISSING');
  // 4) 而 inputSchema 声明了 required 的字段缺失 → MCP 层即拒（-32602），见 MCP-23
});

test('MCP-13 未知工具 → JSON-RPC -32602 E_MCP_UNKNOWN_TOOL（message/ tool 字段）', async () => {
  const frame = await toolCall('delete_table', { workspaceId: wsId });
  assert(frame.result === undefined, '未知工具不应返回 result');
  assert(frame.error, '缺少 error');
  assertEq(frame.error.code, -32602);
  assertEq(frame.error.message, 'Unknown tool: delete_table');
  assertEq(frame.error.data.code, 'E_MCP_UNKNOWN_TOOL');
  assertEq(frame.error.data.tool, 'delete_table');
});

test('MCP-14 写/会话工具未注册：command.execute / save.* / workspace.close 不可调用', async () => {
  for (const name of ['command.execute', 'save.save', 'save.load', 'save.replay', 'workspace.close']) {
    const frame = await toolCall(name, {
      workspaceId: wsId, command: 'Up', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'req_1',
    });
    assert(frame.error, `${name} 不应可调用`);
    assertEq(frame.error.code, -32602, `${name} 错误码`);
    assertEq(frame.error.message, `Unknown tool: ${name}`);
    assertEq(frame.error.data.code, 'E_MCP_UNKNOWN_TOOL');
    assertEq(frame.error.data.tool, name);
  }
});

test('MCP-15 resources/list 暴露 summary/objects/object/source 资源', async () => {
  const frame = await client.request('resources/list', withMeta({}));
  assert(!frame.error, `resources/list 不应报错: ${JSON.stringify(frame.error)}`);
  const r = frame.result;
  assertEq(r.resultType, 'complete');
  assert(Array.isArray(r.resources), 'resources 应为数组');
  const uris = r.resources.map((x) => x.uri);
  const expected = [
    `chalk://workspace/${wsId}/summary`,
    `chalk://workspace/${wsId}/objects`,
    `chalk://workspace/${wsId}/object/table/Item`,
    `chalk://workspace/${wsId}/object/save-table/Score`,
    `chalk://workspace/${wsId}/object/save-table/Stash`,
    `chalk://workspace/${wsId}/object/rule/High`,
    `chalk://workspace/${wsId}/object/view/HighView`,
    `chalk://workspace/${wsId}/object/view/StashView`,
    `chalk://workspace/${wsId}/object/operation/Add`,
    `chalk://workspace/${wsId}/object/command/Up`,
    `chalk://workspace/${wsId}/source/lib`,
    `chalk://workspace/${wsId}/source/app`,
  ];
  for (const u of expected) assert(uris.includes(u), `resources/list 缺少 ${u}`);
  assertEq(new Set(uris).size, uris.length, '资源 URI 不得重复');
  for (const res of r.resources) {
    assert(typeof res.uri === 'string' && res.uri.startsWith('chalk://workspace/'), `资源 URI 形态: ${res.uri}`);
    assert(typeof res.name === 'string' && res.name.length > 0, `资源 name: ${res.uri}`);
    assert(typeof res.description === 'string', `资源 description: ${res.uri}`);
    assert(typeof res.mimeType === 'string', `资源 mimeType: ${res.uri}`);
  }
  assertEq(r.resources.find((x) => x.uri === `chalk://workspace/${wsId}/summary`).mimeType, 'application/json');
  assertEq(r.resources.find((x) => x.uri === `chalk://workspace/${wsId}/object/table/Item`).mimeType, 'application/json');
  assertEq(r.resources.find((x) => x.uri === `chalk://workspace/${wsId}/source/lib`).mimeType, 'text/plain');
});

test('MCP-16 resources/read summary/objects/object/source 返回标准 contents', async () => {
  const read = async (uri) => {
    const frame = await client.request('resources/read', withMeta({ uri }));
    assert(!frame.error, `读取 ${uri} 失败: ${JSON.stringify(frame.error)}`);
    const r = frame.result;
    assertEq(r.resultType, 'complete');
    assert(Array.isArray(r.contents) && r.contents.length === 1, `${uri}: contents 形状`);
    const c = r.contents[0];
    assertEq(c.uri, uri, `${uri}: contents[0].uri`);
    assert(typeof c.mimeType === 'string' && c.mimeType.length > 0, `${uri}: mimeType`);
    assert(typeof c.text === 'string', `${uri}: text`);
    return c;
  };

  // summary
  const sum = await read(`chalk://workspace/${wsId}/summary`);
  assertEq(sum.mimeType, 'application/json');
  const sumObj = JSON.parse(sum.text);
  assertEq(sumObj.workspaceId, wsId);
  assertEq(sumObj.revision, 0);
  assertEq(sumObj.systemFile, 'main.chalk');
  assertEq(sumObj.contentFile, 'content.chalkc');
  assertEq(sumObj.modules.map((m) => m.name), ['lib', 'app']);
  assertEq(sumObj.summary.tables.save, 2);
  assertEq(sumObj.summary.views, 2);

  // objects
  const objs = await read(`chalk://workspace/${wsId}/objects`);
  assertEq(objs.mimeType, 'application/json');
  const objsObj = JSON.parse(objs.text);
  assertEq(objsObj.workspaceId, wsId);
  assertEq(objsObj.total, 8, 'objects.total');
  assertEq(objsObj.items.length, objsObj.total);
  assert(objsObj.items.some((x) => x.kind === 'save-table' && x.name === 'Stash'), 'objects 应含生成物 Stash');

  // object detail（手写 + 模板生成物）
  const item = await read(`chalk://workspace/${wsId}/object/table/Item`);
  assertEq(item.mimeType, 'application/json');
  const itemObj = JSON.parse(item.text);
  assertEq(itemObj.workspaceId, wsId);
  assertEq(itemObj.revision, 0);
  assertEq(itemObj.object.kind, 'table');
  assertEq(itemObj.object.name, 'Item');
  assertEq(itemObj.object.columns.map((c) => c.name), ['id', 'kind', 'price']);
  assert(itemObj.object.span && itemObj.object.span.file === 'main.chalk', '对象详情应带 span 来源');

  const stash = await read(`chalk://workspace/${wsId}/object/save-table/Stash`);
  const stashObj = JSON.parse(stash.text);
  assertEq(stashObj.object.kind, 'save-table');
  assertEq(stashObj.object.name, 'Stash');
  assertEq(stashObj.object.columns.map((c) => c.name), ['id', 'v']);

  // source（模块源码，逐字等于夹具文件）
  const lib = await read(`chalk://workspace/${wsId}/source/lib`);
  assertEq(lib.mimeType, 'text/plain');
  assertEq(lib.text, LIB_SRC, 'source/lib 应逐字等于 lib.chalk');
  const app = await read(`chalk://workspace/${wsId}/source/app`);
  assertEq(app.mimeType, 'text/plain');
  assertEq(app.text, MAIN_SRC, 'source/app 应逐字等于 main.chalk');
});

test('MCP-17 非法/未知资源 URI → JSON-RPC -32602（E_MCP_UNKNOWN_RESOURCE / E_MCP_RESOURCE_NOT_FOUND）', async () => {
  const cases = [
    [`chalk://workspace/${wsId}/nope`, 'E_MCP_UNKNOWN_RESOURCE'],
    ['chalk://spec/1', 'E_MCP_UNKNOWN_RESOURCE'],
    ['file:///etc/passwd', 'E_MCP_UNKNOWN_RESOURCE'],
    [`chalk://workspace/${wsId}/object/table`, 'E_MCP_UNKNOWN_RESOURCE'],
    ['chalk://workspace/ws_nope/summary', 'E_MCP_RESOURCE_NOT_FOUND'],
    ['chalk://workspace/ws_nope/objects', 'E_MCP_RESOURCE_NOT_FOUND'],
    [`chalk://workspace/${wsId}/object/table/Missing`, 'E_MCP_RESOURCE_NOT_FOUND'],
    [`chalk://workspace/${wsId}/object/view/Item`, 'E_MCP_RESOURCE_NOT_FOUND'],
    [`chalk://workspace/${wsId}/source/Nope`, 'E_MCP_RESOURCE_NOT_FOUND'],
    // 路径遍历尝试：模块名解码后不在模块表内，且绝不允许越出 CHALK_ROOT
    [`chalk://workspace/${wsId}/source/..%2F..%2Fsecret.txt`, 'E_MCP_RESOURCE_NOT_FOUND'],
  ];
  for (const [uri, code] of cases) {
    const frame = await client.request('resources/read', withMeta({ uri }));
    assert(frame.error, `期望错误: ${uri}`);
    assertEq(frame.error.code, -32602, uri);
    assertEq(frame.error.data.code, code, `${uri}: data.code`);
    assertEq(frame.error.data.uri, uri, `${uri}: data.uri`);
    assert(frame.result === undefined, `${uri}: 不应有 result`);
  }
  // 缺 uri → E_MCP_INVALID_PARAMS
  const frame = await client.request('resources/read', withMeta({}));
  assert(frame.error);
  assertEq(frame.error.code, -32602);
  assertEq(frame.error.data.code, 'E_MCP_INVALID_PARAMS');
});

test('MCP-18 协议健壮性：ping / 无 _meta / 版本不符 / initialize(-32601) / 未知方法 / 坏 JSON(-32700)', async () => {
  // ping
  let frame = await client.request('ping', {});
  assertEq(frame.result, {});
  // 不带 _meta 仍正常响应（无状态容忍）
  frame = await client.request('tools/list', {});
  assertEq(frame.result.tools.length, 9);
  // 版本号不符不崩（仅 stderr 诊断）
  frame = await client.request('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2025-11-25' } });
  assertEq(frame.result.tools.length, 9);
  // initialize 不实现 → -32601
  frame = await client.request('initialize', withMeta({
    protocolVersion: '2026-07-28', capabilities: {}, clientInfo: { name: 'legacy-client', version: '0' },
  }));
  assert(frame.error, 'initialize 应报错（不实现握手）');
  assertEq(frame.error.code, -32601);
  assertEq(frame.error.data.code, 'E_MCP_UNKNOWN_METHOD');
  assertEq(frame.error.data.method, 'initialize');
  // 其它未知方法 → -32601
  frame = await client.request('prompts/list', withMeta({}));
  assertEq(frame.error.code, -32601);
  assertEq(frame.error.data.method, 'prompts/list');
  // 坏 JSON 行 → -32700（id 为 null）
  client.sendRawLine('{"jsonrpc":"2.0","id":999,"method":');
  const bad = await client.nextFrame();
  assertEq(bad.jsonrpc, '2.0');
  assertEq(bad.id, null);
  assertEq(bad.error.code, -32700);
  assertEq(bad.error.data.code, 'E_MCP_PARSE_ERROR');
  // 通知帧（无 id）不产生响应帧：发 notifications/initialized 后紧跟 ping，只应收到 ping 的响应
  client.sendRawLine(JSON.stringify({
    jsonrpc: '2.0', method: 'notifications/initialized', params: withMeta({}),
  }));
  frame = await client.request('ping', {});
  assertEq(frame.result, {});
});

test('MCP-19 stdout 只含合法 JSON-RPC 帧（逐行可解析、id 保留、无多余输出）', async () => {
  assertEq(client.badLines.length, 0, `存在非法 stdout 行: ${JSON.stringify(client.badLines.slice(0, 3))}`);
  assert(client.lines.length > 0, 'stdout 无任何输出');
  for (const line of client.lines) {
    assertEq(line, line.trim(), 'stdout 行不得带首尾空白');
    assert(line.length > 0, 'stdout 不得有空行');
    assert(!line.includes('\n') && !line.includes('\r'), 'stdout 帧不得内嵌换行');
    const f = JSON.parse(line);
    assertEq(f.jsonrpc, '2.0', '每帧 jsonrpc 必须为 2.0');
    assertEq(typeof f, 'object');
    assert(f.result !== undefined || f.error !== undefined, '帧必须含 result 或 error');
    assertEq(f.result !== undefined && f.error !== undefined, false, '帧不能同时含 result 与 error');
  }
  assertEq(client.lines.length, client.frameCount, '所有 stdout 行都应可解析为 JSON 帧');
  // 所有带 id 的请求都在响应中按序原样保留 id（坏 JSON 帧的 id=null 除外）
  const respIds = client.responseIds.filter((x) => x !== null);
  assertEq(respIds, client.idLog, '响应 id 序列应与请求 id 序列一致');
  // 日志只写 stderr
  assert(client.stderrText.includes('[chalk-mcp]'), 'stderr 应有日志输出');
});

test('MCP-20 只读性：revision 未增长、夹具哈希不变、目录无写产物', async () => {
  // revision 仍为 0
  const frame = await toolCall('chalk_workspace_list', {});
  const sc = frame.result.structuredContent;
  assertEq(sc.ok, true);
  assertEq(sc.data.workspaces.length, 1);
  assertEq(sc.data.workspaces[0].revision, 0, '只读工具调用不得增长 revision');
  // 夹具目录只含三个源文件（无存档/临时文件/写产物）
  assertEq(fs.readdirSync(FIXTURE_ABS).sort(), ['content.chalkc', 'lib.chalk', 'main.chalk']);
  // 夹具文件哈希前后一致
  assertEq(hashDir(FIXTURE_ABS), fixtureHashBefore, '夹具目录内容发生了未预期变化');
  // 夹具源码未被改写（也无 SAVE 产物写入）
  assertEq(fs.readFileSync(path.join(FIXTURE_ABS, 'main.chalk'), 'utf8'), MAIN_SRC);
  assertEq(fs.readFileSync(path.join(FIXTURE_ABS, 'lib.chalk'), 'utf8'), LIB_SRC);
  assertEq(fs.readFileSync(path.join(FIXTURE_ABS, 'content.chalkc'), 'utf8'), CONTENT_SRC);
});

test('MCP-23 tools/call 按 inputSchema 校验：多余字段/缺必填/类型不符/非字符串 name 均 -32602 E_MCP_INVALID_PARAMS', async () => {
  const expectInvalid = (frame, label, field, reason) => {
    assert(frame.result === undefined, `${label}: 不应有 result`);
    assert(frame.error, `${label}: 应为协议错误`);
    assertEq(frame.error.code, -32602, `${label}: JSON-RPC code`);
    assertEq(frame.error.data.code, 'E_MCP_INVALID_PARAMS', `${label}: data.code`);
    if (field !== undefined) assertEq(frame.error.data.field, field, `${label}: data.field`);
    if (reason !== undefined) assertEq(frame.error.data.reason, reason, `${label}: data.reason`);
  };

  // 1) 未声明字段（additionalProperties:false）被拒，不静默忽略
  let f = await toolCall('chalk_query', { workspaceId: wsId, query: 'SELECT 1 AS one', bogus: 1 });
  expectInvalid(f, '多余字段', 'bogus', 'unknown_property');
  assertEq(f.error.data.tool, 'chalk_query');
  f = await toolCall('chalk_workspace_list', { unexpected: true });
  expectInvalid(f, 'workspace_list 多余字段', 'unexpected', 'unknown_property');

  // 2) 缺失 schema 必填字段 → MCP 层拒（而非透传到 Host）
  f = await toolCall('chalk_query', { workspaceId: wsId });
  expectInvalid(f, '缺 query', 'query', 'missing_required');
  assertEq(f.error.data.tool, 'chalk_query');
  f = await toolCall('chalk_open', {});
  expectInvalid(f, 'chalk_open 缺 systemPaths', 'systemPaths', 'missing_required');

  // 3) 顶层类型不符 / 数组元素类型不符
  f = await toolCall('chalk_query', { workspaceId: 42, query: 'SELECT 1 AS one' });
  expectInvalid(f, 'workspaceId 类型', 'workspaceId', 'invalid_type');
  assertEq(f.error.data.expected, 'string');
  assertEq(f.error.data.actual, 'integer');
  f = await toolCall('chalk_validate', { systemPaths: ['main.chalk', 7] });
  expectInvalid(f, 'systemPaths 元素类型', 'systemPaths[1]', 'invalid_item_type');
  f = await toolCall('chalk_query', { workspaceId: wsId, query: 'SELECT 1 AS one', limit: '5' });
  expectInvalid(f, 'limit 类型', 'limit', 'invalid_type');

  // 4) 非字符串 name 不做 String() 强转（数组/对象/null 一律拒）
  for (const badName of [['chalk_query'], { name: 'chalk_query' }, null, 123]) {
    f = await client.request('tools/call', withMeta({ name: badName, arguments: {} }));
    expectInvalid(f, `name=${JSON.stringify(badName)}`, 'name', 'invalid_type');
  }

  // 5) 合法调用不受影响（对照）
  const okFrame = await toolCall('chalk_query', { workspaceId: wsId, query: 'SELECT i.id AS id FROM Item AS i ORDER BY i.id ASC', limit: 1 });
  assert(!okFrame.error, `合法调用不应报错: ${JSON.stringify(okFrame.error)}`);
  assertEq(okFrame.result.structuredContent.ok, true);
});

test('MCP-21 stdin EOF → 退出码 0（干净关闭）', async () => {
  client.child.stdin.end();
  const { code, signal } = await exitPromise;
  assertEq(signal, null, `不应被信号终止: ${signal}`);
  assertEq(code, 0, `stdin EOF 后退出码应为 0，实际 ${code}`);
  assert(client.stderrText.includes('[chalk-mcp]'), 'stderr 应有日志');
});

test('MCP-22 非法 CHALK_ROOT → 非 0 退出码且 stdout 无输出', async () => {
  const missingRoot = path.join(TMP_ABS, 'no-such-root');
  const r = spawnSync(process.execPath, [SERVER], {
    env: Object.assign({}, process.env, { CHALK_ROOT: missingRoot }),
    input: '',
    encoding: 'utf8',
    timeout: 15000,
  });
  assert(r.status !== 0, `期望非 0 退出码，实际 status=${r.status}`);
  assertEq(r.stdout, '', '启动失败时 stdout 不应有任何输出');
  assert(/CHALK_ROOT/.test(r.stderr), `stderr 应说明 CHALK_ROOT 失败: ${r.stderr}`);
});

// ===========================================================================
// 执行
// ===========================================================================

async function runAll() {
  writeFixture();
  fixtureHashBefore = hashDir(FIXTURE_ABS);

  const child = spawn(process.execPath, [SERVER], {
    env: Object.assign({}, process.env, { CHALK_ROOT: FIXTURE_ABS }),
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  exitPromise = new Promise((resolve) => {
    child.on('exit', (code, signal) => resolve({ code, signal }));
  });
  client = new McpClient(child);

  let passed = 0;
  let failed = 0;
  const failures = [];

  try {
    for (const t of tests) {
      try {
        await t.fn();
        passed++;
        console.log(`ok ${passed + failed} - ${t.name}`);
      } catch (e) {
        failed++;
        failures.push({ name: t.name, error: e });
        console.log(`FAIL ${passed + failed} - ${t.name}`);
        console.log(`    ${e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n    ') : e}`);
      }
    }
  } finally {
    try { if (child.exitCode === null && !child.killed) child.kill(); } catch (e) { /* ignore */ }
    try { client.rl.close(); } catch (e) { /* ignore */ }
    try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }

  console.log(`MCP-TESTS total=${passed + failed} passed=${passed} failed=${failed}`);
  if (failed > 0) {
    for (const f of failures) {
      console.log(`  - ${f.name}: ${f.error && f.error.message ? f.error.message.split('\n')[0] : f.error}`);
    }
  }
  process.exit(failed > 0 ? 1 : 0);
}

runAll().catch((e) => {
  console.log(`FAIL - runner: ${e && e.stack ? e.stack : e}`);
  console.log('MCP-TESTS total=0 passed=0 failed=1');
  try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  process.exit(1);
});
