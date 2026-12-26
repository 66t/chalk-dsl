#!/usr/bin/env node
'use strict';

// CHALK R3 MCP 只读骨架（CHALK-R3-SUBSET §9）
//
// - 传输：stdio，按行分隔的 JSON-RPC 2.0 文本；stdout 只写协议帧，日志只写 stderr。
// - 协议：2026-07-28 无状态（不实现 initialize），每请求可带
//   params._meta['io.modelcontextprotocol/protocolVersion']；缺失也不报错。
// - 能力：server/discover、tools/list、tools/call、resources/list、resources/read（+ ping）。
// - 工具：9 个只读工具，全部薄透传到 Host API v1（createHost({ rootDir, allowWrite:false })）；
//   明确不注册任何写工具（command.execute / save.save / save.load / save.replay / workspace.close）。
// - 资源：chalk://workspace/{id}/summary、/objects、/object/{kind}/{name}、/source/{module}。
//
// 本文件不直接触碰 sema/runtime/persist：除「模块源码资源」按 CHALK_ROOT 安全读取（realpath 越界校验）
// 外，所有模型/数据访问一律经 Host invoke。

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const util = require('util');

const { createHost, API_VERSION } = require('../host/api.js');

const PROTOCOL_VERSION = '2026-07-28';
const SERVER_INFO = { name: 'chalk-mcp', version: '1.0.0' };

const WORKSPACE_URI_PREFIX = 'chalk://workspace/';

// ---------------------------------------------------------------------------
// 工具表（只读；顺序即 tools/list 输出顺序，确定性）
// ---------------------------------------------------------------------------

const TOOL_DEFS = [
  {
    name: 'chalk_validate',
    method: 'workspace.validate',
    description: 'Validate CHALK sources (systemPaths/contentPaths) or re-validate an open workspace (workspaceId). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string' },
        systemPaths: { type: 'array', items: { type: 'string' } },
        contentPaths: { type: 'array', items: { type: 'string' } },
        evalLimit: { type: 'integer' },
        systemVersion: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_open',
    method: 'workspace.open',
    description: 'Open a CHALK workspace under CHALK_ROOT and return workspaceId/instanceId/revision. Session only; writes no files.',
    inputSchema: {
      type: 'object',
      required: ['systemPaths'],
      properties: {
        systemPaths: { type: 'array', items: { type: 'string' } },
        contentPaths: { type: 'array', items: { type: 'string' } },
        savePath: { type: 'string' },
        newInstance: { type: 'boolean' },
        seed: { type: 'integer' },
        evalLimit: { type: 'integer' },
        systemVersion: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_list_objects',
    method: 'objects.list',
    description: 'List model objects (type/enum/table/save-table/rule/view/constraint/operation/command) with pagination. Read-only.',
    inputSchema: {
      type: 'object',
      required: ['workspaceId'],
      properties: {
        workspaceId: { type: 'string' },
        kinds: { type: 'array', items: { type: 'string' } },
        filter: { type: 'string' },
        limit: { type: 'integer' },
        cursor: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_describe_object',
    method: 'objects.describe',
    description: 'Describe one object: columns/keys/definition/dependencies/effects/span. Read-only.',
    inputSchema: {
      type: 'object',
      required: ['workspaceId', 'kind', 'name'],
      properties: {
        workspaceId: { type: 'string' },
        kind: { type: 'string' },
        name: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_read_table',
    method: 'table.read',
    description: 'Read a table/view page through structured filters/orderBy/columns. No client-built SQL. Read-only.',
    inputSchema: {
      type: 'object',
      required: ['workspaceId', 'name'],
      properties: {
        workspaceId: { type: 'string' },
        name: { type: 'string' },
        filter: { type: 'object' },
        orderBy: { type: 'array' },
        columns: { type: 'array', items: { type: 'string' } },
        limit: { type: 'integer' },
        cursor: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_query',
    method: 'query.run',
    description: 'Run a read-only CHALK query and return columns/rows with pagination. Read-only.',
    inputSchema: {
      type: 'object',
      required: ['workspaceId', 'query'],
      properties: {
        workspaceId: { type: 'string' },
        query: { type: 'string' },
        limit: { type: 'integer' },
        cursor: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_dry_run',
    method: 'command.dryRun',
    description: 'Dry-run a COMMAND (availability/bindings) without changing state or drawing RNG. Read-only.',
    inputSchema: {
      type: 'object',
      required: ['workspaceId', 'command'],
      properties: {
        workspaceId: { type: 'string' },
        command: { type: 'string' },
        args: { type: 'object' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_impact',
    method: 'analyze.impact',
    description: 'Compute the static impact closure of an object (affected rules/views/operations/commands). Read-only.',
    inputSchema: {
      type: 'object',
      required: ['workspaceId', 'target'],
      properties: {
        workspaceId: { type: 'string' },
        target: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'chalk_workspace_list',
    method: 'workspace.list',
    description: 'List open workspaces (workspaceId, revision, files, modules, model summary). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
];

const TOOL_MAP = new Map(TOOL_DEFS.map((t) => [t.name, t]));

// ---------------------------------------------------------------------------
// tools/call 入参最小校验（对齐已发布的 inputSchema；类型级细节仍由 Host 兜底）
// ---------------------------------------------------------------------------

function schemaTypeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}

/**
 * 返回 null（通过）或 { field, reason, expected?, actual? }（不通过）。
 * 校验项：required 缺失、additionalProperties:false 下未声明字段、顶层声明类型、数组元素类型。
 */
function validateArgs(schema, args) {
  const props = (schema && schema.properties) || {};
  for (const key of (schema && schema.required) || []) {
    if (args[key] === undefined) {
      return { field: key, reason: 'missing_required', expected: (props[key] && props[key].type) || null };
    }
  }
  for (const key of Object.keys(args)) {
    if (!Object.prototype.hasOwnProperty.call(props, key)) {
      return { field: key, reason: 'unknown_property' };
    }
    const val = args[key];
    if (val === undefined) continue;
    const spec = props[key] || {};
    if (!spec.type) continue;
    const actual = schemaTypeOf(val);
    const typeOk = actual === spec.type || (spec.type === 'number' && actual === 'integer');
    if (!typeOk) {
      return { field: key, reason: 'invalid_type', expected: spec.type, actual };
    }
    if (spec.type === 'array' && spec.items && spec.items.type) {
      for (let i = 0; i < val.length; i++) {
        const itemActual = schemaTypeOf(val[i]);
        if (itemActual !== spec.items.type) {
          return { field: `${key}[${i}]`, reason: 'invalid_item_type', expected: spec.items.type, actual: itemActual };
        }
      }
    }
  }
  return null;
}

function mcpInvalidParams(id, message, data) {
  return rpcError(id, -32602, message, Object.assign({ code: 'E_MCP_INVALID_PARAMS' }, data || {}));
}

// 明确不注册的 Host 方法（写/会话类；不出现在 tools/list，也不可调用）
const UNREGISTERED_METHODS = [
  'command.execute', 'save.save', 'save.load', 'save.replay', 'workspace.close',
];

// ---------------------------------------------------------------------------
// JSON-RPC 帧辅助
// ---------------------------------------------------------------------------

function rpcResult(id, result) {
  return { jsonrpc: '2.0', id: id === undefined ? null : id, result };
}

function rpcError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: '2.0', id: id === undefined ? null : id, error };
}

function cloneJson(v) {
  return JSON.parse(JSON.stringify(v));
}

// ---------------------------------------------------------------------------
// 路径与 URI 辅助
// ---------------------------------------------------------------------------

function isInside(root, target) {
  const rel = path.relative(root, target);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel));
}

/** 解析 chalk://workspace/<id>/<suffix>；返回 null 表示非法/未知形态的资源 URI。 */
function parseResourceUri(uri) {
  if (typeof uri !== 'string') return null;
  if (!uri.startsWith(WORKSPACE_URI_PREFIX)) return null;
  const rest = uri.slice(WORKSPACE_URI_PREFIX.length);
  if (!rest || rest.includes('?') || rest.includes('#')) return null;
  const parts = rest.split('/');
  const dec = (s) => {
    if (typeof s !== 'string' || s === '') return null;
    try {
      return decodeURIComponent(s);
    } catch (e) {
      return null;
    }
  };
  const wsId = dec(parts[0]);
  if (!wsId) return null;
  if (parts.length === 2 && parts[1] === 'summary') {
    return { workspaceId: wsId, kind: 'summary' };
  }
  if (parts.length === 2 && parts[1] === 'objects') {
    return { workspaceId: wsId, kind: 'objects' };
  }
  if (parts.length === 4 && parts[1] === 'object') {
    const objectKind = dec(parts[2]);
    const name = dec(parts[3]);
    if (!objectKind || !name) return null;
    return { workspaceId: wsId, kind: 'object', objectKind, name };
  }
  if (parts.length === 3 && parts[1] === 'source') {
    const moduleName = dec(parts[2]);
    if (!moduleName) return null;
    return { workspaceId: wsId, kind: 'source', module: moduleName };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Server 工厂
// ---------------------------------------------------------------------------

/**
 * @param {object} options { host, rootDir, log? }
 * host 必须是 createHost({ rootDir, allowWrite:false }) 返回的只读 Host。
 */
function createMcpServer(options = {}) {
  const host = options.host;
  if (!host || typeof host.invoke !== 'function') {
    throw new Error('createMcpServer 需要 Host 实例');
  }
  const rootDir = path.resolve(options.rootDir || process.cwd());
  const log = typeof options.log === 'function' ? options.log : () => {};

  // ---------- 资源辅助（全部经 Host，源码除外） ----------

  function listWorkspaces() {
    const env = host.invoke('workspace.list', {});
    if (!env || !env.ok || !env.data || !Array.isArray(env.data.workspaces)) return null;
    return env.data.workspaces;
  }

  function collectObjects(workspaceId, maxPages = 20) {
    const items = [];
    let total = 0;
    let revision = 0;
    let cursor = null;
    let errorEnv = null;
    for (let page = 0; page < maxPages; page++) {
      const input = { workspaceId, limit: 1000 };
      if (cursor) input.cursor = cursor;
      const env = host.invoke('objects.list', input);
      if (!env.ok) { errorEnv = env; break; }
      const data = env.data || {};
      if (Array.isArray(data.items)) items.push(...data.items);
      total = data.total == null ? items.length : data.total;
      revision = env.revision;
      if (env.truncated && env.nextCursor) cursor = env.nextCursor;
      else { cursor = null; break; }
    }
    return { items, total, revision, error: errorEnv };
  }

  /** 在 rootDir 内安全解析可读文件（realpath + 越界校验）；越界/不存在/非文件 → null。 */
  function resolveReadableFile(relPath) {
    if (typeof relPath !== 'string' || !relPath) return null;
    let realRoot;
    try {
      realRoot = fs.realpathSync(rootDir);
    } catch (e) {
      return null;
    }
    const lex = path.resolve(realRoot, relPath);
    if (!isInside(realRoot, lex)) return null;
    let real;
    try {
      real = fs.realpathSync(lex);
    } catch (e) {
      return null;
    }
    if (!isInside(realRoot, real)) return null;
    let st;
    try {
      st = fs.statSync(real);
    } catch (e) {
      return null;
    }
    if (!st.isFile()) return null;
    return real;
  }

  function resourceNotFound(id, uri, reason, hostCode) {
    return rpcError(id, -32602, `Resource not found: ${uri}`, {
      code: 'E_MCP_RESOURCE_NOT_FOUND',
      uri,
      reason: reason || '资源不存在或不可用',
      hostCode: hostCode || null,
    });
  }

  // ---------- 方法处理器 ----------

  function handleDiscover(id) {
    return rpcResult(id, {
      resultType: 'complete',
      protocolVersion: PROTOCOL_VERSION,
      serverInfo: { name: SERVER_INFO.name, version: SERVER_INFO.version },
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
    });
  }

  function handleToolsList(id) {
    return rpcResult(id, {
      resultType: 'complete',
      tools: TOOL_DEFS.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: cloneJson(t.inputSchema),
      })),
      nextCursor: null,
    });
  }

  function handleToolsCall(id, params) {
    const rawName = params && params.name;
    // JSON-RPC 类型严格：非字符串 name 一律拒绝，不做 String() 强转
    if (typeof rawName !== 'string') {
      const actual = rawName === undefined ? 'undefined' : schemaTypeOf(rawName);
      return mcpInvalidParams(id, 'Invalid params: name 必须是字符串', { field: 'name', reason: 'invalid_type', expected: 'string', actual });
    }
    const toolName = rawName;
    const tool = TOOL_MAP.get(toolName);
    if (!tool) {
      return rpcError(id, -32602, `Unknown tool: ${toolName}`, {
        code: 'E_MCP_UNKNOWN_TOOL',
        tool: toolName,
      });
    }
    let args = params ? params.arguments : undefined;
    if (args === undefined || args === null) args = {};
    if (typeof args !== 'object' || Array.isArray(args)) {
      return mcpInvalidParams(id, 'Invalid params: arguments 必须是对象', { tool: toolName });
    }
    // 按已发布的 inputSchema 做最小校验：required 缺失 / 未声明字段 / 顶层类型不符 → -32602
    const bad = validateArgs(tool.inputSchema, args);
    if (bad) {
      const detail = bad.reason === 'missing_required'
        ? `缺少必填字段 ${bad.field}`
        : bad.reason === 'unknown_property'
          ? `未声明的字段 ${bad.field}（additionalProperties 为 false）`
          : bad.reason === 'invalid_item_type'
            ? `字段 ${bad.field} 元素类型应为 ${bad.expected}，实际 ${bad.actual}`
            : `字段 ${bad.field} 类型应为 ${bad.expected}，实际 ${bad.actual}`;
      return mcpInvalidParams(id, `Invalid params: ${detail}`, Object.assign({ tool: toolName }, bad));
    }
    // 薄透传到 Host API v1；业务错误（ok:false）是正常 tool result，不是协议错误。
    const env = host.invoke(tool.method, args);
    const structuredContent = Object.assign({}, env, { tool: tool.name });
    return rpcResult(id, {
      resultType: 'complete',
      isError: false,
      content: [{ type: 'text', text: JSON.stringify(structuredContent) }],
      structuredContent,
    });
  }

  function handleResourcesList(id) {
    const resources = [];
    const workspaces = listWorkspaces() || [];
    for (const ws of workspaces) {
      const wsId = ws.workspaceId;
      resources.push({
        uri: `chalk://workspace/${wsId}/summary`,
        name: `workspace ${wsId} summary`,
        description: '工作区摘要（modelSummary / revision / 文件）',
        mimeType: 'application/json',
      });
      resources.push({
        uri: `chalk://workspace/${wsId}/objects`,
        name: `workspace ${wsId} objects`,
        description: '工作区对象清单（objects.list）',
        mimeType: 'application/json',
      });
      const collected = collectObjects(wsId);
      for (const item of collected.items) {
        resources.push({
          uri: `chalk://workspace/${wsId}/object/${item.kind}/${item.name}`,
          name: `${item.kind}:${item.name}`,
          description: item.summary || `对象 ${item.kind}:${item.name}`,
          mimeType: 'application/json',
        });
      }
      for (const m of ws.modules || []) {
        resources.push({
          uri: `chalk://workspace/${wsId}/source/${m.name}`,
          name: `module ${m.name}`,
          description: `模块源码（${m.file}${m.entry ? '，入口' : ''}）`,
          mimeType: 'text/plain',
        });
      }
    }
    return rpcResult(id, { resultType: 'complete', resources, nextCursor: null });
  }

  function handleResourcesRead(id, params) {
    const uri = params && params.uri;
    if (typeof uri !== 'string' || !uri) {
      return rpcError(id, -32602, 'Invalid params: 缺少 uri', { code: 'E_MCP_INVALID_PARAMS' });
    }
    const parsed = parseResourceUri(uri);
    if (!parsed) {
      return rpcError(id, -32602, `Unknown resource: ${uri}`, {
        code: 'E_MCP_UNKNOWN_RESOURCE',
        uri,
      });
    }
    const workspaces = listWorkspaces();

    if (parsed.kind === 'summary') {
      if (!workspaces) return resourceNotFound(id, uri, '无法枚举工作区');
      const ws = workspaces.find((w) => w.workspaceId === parsed.workspaceId);
      if (!ws) return resourceNotFound(id, uri, '未找到工作区');
      const payload = {
        workspaceId: ws.workspaceId,
        revision: ws.revision,
        systemFile: ws.systemFile,
        contentFile: ws.contentFile,
        modules: ws.modules,
        summary: ws.summary,
      };
      return rpcResult(id, {
        resultType: 'complete',
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
      });
    }

    if (parsed.kind === 'objects') {
      const collected = collectObjects(parsed.workspaceId);
      if (collected.error) {
        return resourceNotFound(id, uri, collected.error.message, collected.error.code);
      }
      const payload = {
        workspaceId: parsed.workspaceId,
        revision: collected.revision,
        total: collected.total,
        items: collected.items,
      };
      return rpcResult(id, {
        resultType: 'complete',
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
      });
    }

    if (parsed.kind === 'object') {
      const env = host.invoke('objects.describe', {
        workspaceId: parsed.workspaceId,
        kind: parsed.objectKind,
        name: parsed.name,
      });
      if (!env.ok) {
        return resourceNotFound(id, uri, env.message, env.code);
      }
      const payload = {
        workspaceId: parsed.workspaceId,
        revision: env.revision,
        object: env.data,
      };
      return rpcResult(id, {
        resultType: 'complete',
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
      });
    }

    if (parsed.kind === 'source') {
      if (!workspaces) return resourceNotFound(id, uri, '无法枚举工作区');
      const ws = workspaces.find((w) => w.workspaceId === parsed.workspaceId);
      if (!ws) return resourceNotFound(id, uri, '未找到工作区');
      const mod = (ws.modules || []).find((m) => m.name === parsed.module);
      if (!mod) return resourceNotFound(id, uri, `未找到模块: ${parsed.module}`);
      const abs = resolveReadableFile(mod.file);
      if (!abs) {
        return resourceNotFound(id, uri, '模块路径越出工作区根或不可读', 'E_MCP_PATH_OUTSIDE_ROOT');
      }
      let text;
      try {
        text = fs.readFileSync(abs, 'utf8');
      } catch (e) {
        return resourceNotFound(id, uri, '模块文件读取失败');
      }
      return rpcResult(id, {
        resultType: 'complete',
        contents: [{ uri, mimeType: 'text/plain', text }],
      });
    }

    return rpcError(id, -32602, `Unknown resource: ${uri}`, {
      code: 'E_MCP_UNKNOWN_RESOURCE',
      uri,
    });
  }

  // ---------- 帧分发 ----------

  function handleRequest(msg) {
    if (msg === null || typeof msg !== 'object' || Array.isArray(msg)) {
      return rpcError(null, -32600, 'Invalid Request', { code: 'E_MCP_INVALID_REQUEST' });
    }
    const hasId = Object.prototype.hasOwnProperty.call(msg, 'id');
    const id = hasId ? msg.id : null;
    const method = msg.method;
    if (typeof method !== 'string' || !method) {
      return rpcError(id, -32600, 'Invalid Request: method 缺失', { code: 'E_MCP_INVALID_REQUEST' });
    }
    if (!hasId) {
      // JSON-RPC 通知（如 notifications/initialized）：不产生响应帧
      log(`[chalk-mcp] 忽略通知: ${method}`);
      return null;
    }
    if (msg.params !== undefined && (typeof msg.params !== 'object' || msg.params === null || Array.isArray(msg.params))) {
      return rpcError(id, -32602, 'Invalid params: params 必须是对象', { code: 'E_MCP_INVALID_PARAMS' });
    }
    const params = msg.params && typeof msg.params === 'object' ? msg.params : {};

    // 无状态协议：_meta 协议版本仅作诊断记录，不实现 initialize；版本不符也不崩。
    const meta = params._meta;
    if (meta && typeof meta === 'object') {
      const pv = meta['io.modelcontextprotocol/protocolVersion'];
      if (typeof pv === 'string' && pv !== PROTOCOL_VERSION) {
        log(`[chalk-mcp] 注意: 客户端 protocolVersion=${pv}，服务端=${PROTOCOL_VERSION}（仍按无状态协议处理）`);
      }
    }

    try {
      switch (method) {
        case 'server/discover':
          return handleDiscover(id);
        case 'tools/list':
          return handleToolsList(id);
        case 'tools/call':
          return handleToolsCall(id, params);
        case 'resources/list':
          return handleResourcesList(id);
        case 'resources/read':
          return handleResourcesRead(id, params);
        case 'ping':
          return rpcResult(id, {});
        default:
          // 含 initialize：2026-07-28 无状态，不实现 initialize
          return rpcError(id, -32601, `Method not found: ${method}`, {
            code: 'E_MCP_UNKNOWN_METHOD',
            method,
          });
      }
    } catch (e) {
      log(`[chalk-mcp] 处理 ${method} 异常: ${e && e.stack ? e.stack : e}`);
      return rpcError(id, -32603, 'Internal error', { code: 'E_MCP_INTERNAL' });
    }
  }

  function handleLine(line) {
    if (typeof line !== 'string') return null;
    const trimmed = line.trim();
    if (!trimmed) return null;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (e) {
      log(`[chalk-mcp] JSON 解析失败: ${e.message}`);
      return rpcError(null, -32700, 'Parse error', { code: 'E_MCP_PARSE_ERROR' });
    }
    return handleRequest(msg);
  }

  return { handleRequest, handleLine, rootDir };
}

// ---------------------------------------------------------------------------
// CLI 入口（stdio）
// ---------------------------------------------------------------------------

function main() {
  const log = (...parts) => {
    try {
      process.stderr.write(util.format(...parts) + '\n');
    } catch (e) { /* stderr 不可写时静默 */ }
  };

  const envRoot = process.env.CHALK_ROOT;
  const rootDir = envRoot && envRoot.trim() ? path.resolve(envRoot.trim()) : process.cwd();
  let st;
  try {
    st = fs.statSync(rootDir);
  } catch (e) {
    log(`[chalk-mcp] fatal: CHALK_ROOT 不可用: ${rootDir} (${e.message})`);
    process.exitCode = 1;
    return;
  }
  if (!st.isDirectory()) {
    log(`[chalk-mcp] fatal: CHALK_ROOT 不是目录: ${rootDir}`);
    process.exitCode = 1;
    return;
  }

  let host;
  try {
    // 只读 Host：写方法一律 E_PERMISSION_DENIED（与「不注册写工具」形成双保险）
    host = createHost({ rootDir, allowWrite: false });
  } catch (e) {
    log(`[chalk-mcp] fatal: Host 初始化失败: ${e && e.message}`);
    process.exitCode = 1;
    return;
  }

  const server = createMcpServer({ host, rootDir, log });
  log(`[chalk-mcp] 启动 protocol=${PROTOCOL_VERSION} hostApi=${API_VERSION} rootDir=${rootDir} allowWrite=false tools=${TOOL_DEFS.length}`);

  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
    terminal: false,
  });

  rl.on('line', (line) => {
    let resp = null;
    try {
      resp = server.handleLine(line);
    } catch (e) {
      log(`[chalk-mcp] 帧处理异常: ${e && e.stack ? e.stack : e}`);
      resp = rpcError(null, -32603, 'Internal error', { code: 'E_MCP_INTERNAL' });
    }
    if (resp) {
      // stdout 只允许协议帧：每请求恰好一行紧凑 JSON（JSON.stringify 不含裸换行）
      process.stdout.write(JSON.stringify(resp) + '\n');
    }
  });

  rl.on('close', () => {
    log('[chalk-mcp] stdin 已关闭（EOF），正常退出');
    process.exitCode = 0;
  });

  process.stdout.on('error', (e) => {
    if (e && e.code === 'EPIPE') return;
    log(`[chalk-mcp] stdout 错误: ${e && e.message}`);
  });

  process.on('uncaughtException', (e) => {
    log(`[chalk-mcp] fatal: ${e && e.stack ? e.stack : e}`);
    process.exit(1);
  });
}

module.exports = {
  PROTOCOL_VERSION,
  SERVER_INFO,
  TOOL_DEFS,
  TOOL_MAP,
  UNREGISTERED_METHODS,
  parseResourceUri,
  createMcpServer,
  main,
};

if (require.main === module) main();
