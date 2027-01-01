#!/usr/bin/env node
'use strict';

// 第二轮总控审查：独立 MCP stdio 探针。只读取示例并发起一次未获批准的写请求；
// 官方形状重试会被拒绝，因此不会修改示例存档。审计日志写入本进程临时目录。

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn } = require('child_process');

const AUDIT_DIR = __dirname;
const ROOT = path.resolve(AUDIT_DIR, '..', '..', '..');
const FIXTURE = path.join(ROOT, 'examples-v0.4', 'tictactoe');
const SERVER = path.join(ROOT, 'src', 'mcp', 'server.js');
const outArgIndex = process.argv.indexOf('--out');
const outPath = outArgIndex >= 0 ? path.resolve(ROOT, process.argv[outArgIndex + 1] || '') : null;
if (outArgIndex >= 0 && !process.argv[outArgIndex + 1]) throw new Error('--out 需要文件路径');

// 服务端要求审计路径必须位于 CHALK_ROOT 内；在示例目录创建并清理专属临时目录。
const tempDir = fs.mkdtempSync(path.join(FIXTURE, '.tmp-round2-mcp-'));
const child = spawn(process.execPath, [SERVER, '--enable-write'], {
  cwd: ROOT,
  env: Object.assign({}, process.env, {
    CHALK_ROOT: FIXTURE,
    CHALK_MCP_AUDIT: path.join(tempDir, 'mcp-audit.jsonl'),
    CHALK_MCP_STATE_SECRET: 'round2-ephemeral-probe-key',
  }),
  stdio: ['pipe', 'pipe', 'pipe'],
});

const pending = new Map();
const rawFrames = [];
let stderr = '';
let nextId = 1;
const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
rl.on('line', (line) => {
  let frame;
  try { frame = JSON.parse(line); } catch (error) { return; }
  rawFrames.push(frame);
  const resolve = pending.get(frame.id);
  if (resolve) {
    pending.delete(frame.id);
    resolve(frame);
  }
});
child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });

function request(method, params) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`请求 ${id} (${method}) 超时`));
    }, 10000);
    pending.set(id, (frame) => { clearTimeout(timer); resolve(frame); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params || {} }) + '\n');
  });
}

function meta(capabilities) {
  return {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28',
    'io.modelcontextprotocol/clientCapabilities': capabilities || {},
    'io.modelcontextprotocol/clientInfo': { name: 'round2-independent-probe', version: '1.0' },
  };
}

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== 'object') return value;
  const result = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === 'requestState' && typeof item === 'string') result[key] = `<redacted:${item.length} chars>`;
    else result[key] = redact(item);
  }
  return result;
}

function cacheFields(frame) {
  const result = frame && frame.result ? frame.result : {};
  return { ttlMs: result.ttlMs === undefined ? null : result.ttlMs, cacheScope: result.cacheScope === undefined ? null : result.cacheScope };
}

async function main() {
  const discover = await request('server/discover', { _meta: meta() });
  const tools = await request('tools/list', { _meta: meta() });
  const ping = await request('ping', { _meta: meta() });
  const opened = await request('tools/call', {
    _meta: meta(),
    name: 'chalk_open',
    arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] },
  });
  const openEnvelope = opened.result && opened.result.structuredContent;
  if (!openEnvelope || !openEnvelope.ok) throw new Error(`无法打开示例: ${JSON.stringify(opened)}`);
  const workspaceId = openEnvelope.workspaceId;

  const businessError = await request('tools/call', {
    _meta: meta(),
    name: 'chalk_query',
    arguments: { workspaceId: 'ws_does_not_exist', query: 'SELECT 1 AS one' },
  });

  const commandArgs = {
    workspaceId,
    command: 'place',
    args: { x: 2, y: 1, m: 'O' },
    expectedRevision: 0,
    requestId: 'round2-official-shape-retry',
  };
  const initialWrite = await request('tools/call', {
    _meta: meta({ elicitation: { form: {} } }),
    name: 'execute_command',
    arguments: commandArgs,
  });
  const initialResult = initialWrite.result || {};
  const firstInput = Array.isArray(initialResult.inputRequests) ? initialResult.inputRequests[0] : null;
  if (!firstInput || typeof firstInput.requestId !== 'string') {
    throw new Error(`未取得当前实现的 elicitation 标识: ${JSON.stringify(initialWrite)}`);
  }

  // 按官方 InputResponses 映射构造重试；JSON-RPC id 由 request() 自动递增，与首调不同。
  const officialRetry = await request('tools/call', {
    _meta: meta({ elicitation: { form: {} } }),
    name: 'execute_command',
    arguments: commandArgs,
    requestState: initialResult.requestState,
    inputResponses: {
      [firstInput.requestId]: { action: 'accept', content: { decision: 'accept' } },
    },
  });

  const resources = await request('resources/list', { _meta: meta() });
  const summary = await request('resources/read', {
    _meta: meta(),
    uri: `chalk://workspace/${workspaceId}/summary`,
  });
  const finalState = await request('tools/call', {
    _meta: meta(),
    name: 'chalk_read_table',
    arguments: { workspaceId, name: 'Cell', limit: 100 },
  });
  const finalEnvelope = finalState.result && finalState.result.structuredContent;
  const finalRows = finalEnvelope && finalEnvelope.data && Array.isArray(finalEnvelope.data.rows)
    ? finalEnvelope.data.rows
    : null;

  const observations = {
    discoverCacheFields: cacheFields(discover),
    toolsListCacheFields: cacheFields(tools),
    resourcesListCacheFields: cacheFields(resources),
    resourcesReadCacheFields: cacheFields(summary),
    pingAccepted: !ping.error,
    pingResult: ping.result || null,
    initialInputRequestsShape: Array.isArray(initialResult.inputRequests) ? 'array' : typeof initialResult.inputRequests,
    initialInputRequestKeys: firstInput ? Object.keys(firstInput) : [],
    officialRetryUsedNewJsonRpcId: officialRetry.id !== initialWrite.id,
    officialRetryResultType: officialRetry.result ? officialRetry.result.resultType : null,
    officialRetryIsError: officialRetry.result ? officialRetry.result.isError : null,
    officialRetryEnvelopeOk: officialRetry.result && officialRetry.result.structuredContent
      ? officialRetry.result.structuredContent.ok : null,
    officialRetryEnvelopeCode: officialRetry.result && officialRetry.result.structuredContent
      ? officialRetry.result.structuredContent.code : null,
    officialRetryReason: officialRetry.result && officialRetry.result.structuredContent
      && officialRetry.result.structuredContent.data
      ? officialRetry.result.structuredContent.data.reason : null,
    businessErrorIsError: businessError.result ? businessError.result.isError : null,
    businessErrorEnvelopeOk: businessError.result && businessError.result.structuredContent
      ? businessError.result.structuredContent.ok : null,
    businessErrorEnvelopeCode: businessError.result && businessError.result.structuredContent
      ? businessError.result.structuredContent.code : null,
    finalRevision: finalEnvelope ? finalEnvelope.revision : null,
    finalCellCount: finalRows ? finalRows.length : null,
    writeExecuted: finalRows ? finalRows.some((row) => row[0] === 2 && row[1] === 1 && row[2] === 'O') : null,
  };

  const evidence = {
    schema: 'chalk-round2-mcp-probe/1',
    protocolVersion: '2026-07-28',
    server: 'src/mcp/server.js --enable-write',
    fixture: 'examples-v0.4/tictactoe',
    officialReferences: [
      'https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr',
      'https://modelcontextprotocol.io/specification/2026-07-28/server/tools',
      'https://modelcontextprotocol.io/specification/2026-07-28/changelog',
    ],
    observations,
    frames: {
      discover: redact(discover),
      toolsList: redact(tools),
      ping: redact(ping),
      businessError: redact(businessError),
      initialWrite: redact(initialWrite),
      officialRetry: redact(officialRetry),
      resourcesList: redact(resources),
      resourcesRead: redact(summary),
      finalState: redact(finalState),
    },
    note: 'requestState 仅做长度脱敏；探针没有保存临时状态密钥或审计日志。',
  };
  const text = JSON.stringify(evidence, null, 2) + '\n';
  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, text, { encoding: 'utf8', flag: 'wx' });
    process.stdout.write(`MCP-PROBE WROTE ${path.relative(ROOT, outPath)}\n`);
  } else {
    process.stdout.write(text);
  }
  process.stdout.write(`MCP-PROBE SUMMARY ${JSON.stringify(observations)}\n`);
}

main().catch((error) => {
  process.exitCode = 1;
  process.stderr.write(`${error && error.stack ? error.stack : error}\n`);
}).finally(async () => {
  try { rl.close(); } catch (_) { /* ignore */ }
  try { child.stdin.end(); } catch (_) { /* ignore */ }
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
  if (child.exitCode === null) child.kill();
  fs.rmSync(tempDir, { recursive: true, force: true });
  if (process.exitCode) process.stderr.write(`SERVER STDERR\n${stderr}\n`);
});
