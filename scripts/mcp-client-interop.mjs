#!/usr/bin/env node
// CHALK MCP 官方客户端 SDK 联调驱动（2027-01-01，阶段 3 / S3-2）
//
// 作用：用官方 @modelcontextprotocol/client（v2，实现 MCP 2026-07-28）通过真实 stdio
// 子进程连接 src/mcp/server.js，跑只读 / 受控写 / 缺少 elicitation 能力三组现代会话，
// 以及 legacy 2025-era 会话（ADR-0033 适配层：--legacy-init 下 initialize 握手 + 服务端发起
// elicitation/create 的受控写；另含现代 pinned 客户端连 --legacy-init 服务器的共存检查），
// 输出可复核的 JSON 报告与可读日志。本脚本自身零依赖，第三方 SDK 由 --sdk 指向
// 仓库外部已安装的 node_modules 目录（仓库保持零第三方依赖，不生成 package.json）。
//
// 用法：
//   npm install --prefix <外部目录> @modelcontextprotocol/client@2.6.0
//   node scripts/mcp-client-interop.mjs --sdk <外部目录>/node_modules \
//        [--out docs/0.2/data/mcp-interop/interop-report.json] [--fixture examples-v0.4/tictactoe]
//
// 退出码：0 = 全部检查通过；1 = 存在失败检查或运行异常。

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

function parseArgs(argv) {
  const out = { sdk: null, out: null, fixture: 'examples-v0.4/tictactoe' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--sdk') out.sdk = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--fixture') out.fixture = argv[++i];
    else if (a === '--help' || a === '-h') {
      process.stdout.write('用法: node scripts/mcp-client-interop.mjs --sdk <node_modules 目录> [--out <report.json>] [--fixture <dir>]\n');
      process.exit(0);
    } else {
      throw new Error(`未知参数: ${a}`);
    }
  }
  return out;
}

async function loadSdk(sdkDir) {
  let clientDir = null;
  let pkg = null;
  if (sdkDir) {
    const abs = path.resolve(sdkDir);
    clientDir = fs.existsSync(path.join(abs, 'client', 'package.json'))
      ? path.join(abs, 'client')
      : path.join(abs, '@modelcontextprotocol', 'client');
    const pkgPath = path.join(clientDir, 'package.json');
    if (!fs.existsSync(pkgPath)) {
      throw new Error(`--sdk 目录下未找到 @modelcontextprotocol/client/package.json: ${pkgPath}`);
    }
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const { Client } = await import(pathToFileURL(path.join(clientDir, 'dist', 'index.mjs')).href);
    const { StdioClientTransport } = await import(pathToFileURL(path.join(clientDir, 'dist', 'stdio.mjs')).href);
    return { Client, StdioClientTransport, pkg, clientDir };
  }
  const mod = await import('@modelcontextprotocol/client');
  const stdio = await import('@modelcontextprotocol/client/stdio');
  pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', '@modelcontextprotocol', 'client', 'package.json'), 'utf8'));
  return { Client: mod.Client, StdioClientTransport: stdio.StdioClientTransport, pkg, clientDir: null };
}

function shortError(error) {
  return {
    name: error && error.constructor ? error.constructor.name : typeof error,
    code: error && error.code !== undefined ? error.code : null,
    message: error && error.message ? String(error.message) : String(error),
    data: error && error.data !== undefined ? error.data : null,
  };
}

function makeCheck(checks, name, ok, detail) {
  checks.push({ name, ok: !!ok, detail });
}

async function main() {
  const args = parseArgs(process.argv);
  const sdk = await loadSdk(args.sdk);
  const { Client, StdioClientTransport } = sdk;
  const fixture = path.resolve(ROOT, args.fixture);
  const server = path.join(ROOT, 'src', 'mcp', 'server.js');
  if (!fs.existsSync(path.join(fixture, 'system.chalk'))) throw new Error(`夹具缺失: ${fixture}/system.chalk`);

  const checks = [];
  const logs = [];
  const stderrChunks = [];
  const tmpDir = fs.mkdtempSync(path.join(fixture, '.tmp-mcp-interop-'));
  const auditPath = path.join(tmpDir, 'mcp-audit.jsonl');
  const secret = 'chalk-mcp-interop-ephemeral-secret';

  const log = (line) => { logs.push(line); process.stdout.write(line + '\n'); };

  function makeTransport(extraArgs) {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [server, ...extraArgs],
      cwd: ROOT,
      env: {
        ...process.env,
        CHALK_ROOT: fixture,
        CHALK_MCP_AUDIT: auditPath,
        CHALK_MCP_STATE_SECRET: secret,
      },
      stderr: 'pipe',
    });
    transport.stderr.on('data', (chunk) => stderrChunks.push(chunk.toString('utf8')));
    return transport;
  }

  function makeClient(name, capabilities) {
    const options = {
      versionNegotiation: { mode: { pin: '2026-07-28' } },
    };
    if (capabilities) options.capabilities = capabilities;
    return new Client({ name, version: '1.0.0' }, options);
  }

  const envelopeSummary = (result) => {
    const sc = result && result.structuredContent ? result.structuredContent : null;
    return {
      isError: result ? result.isError : null,
      resultType: result && result.resultType ? result.resultType : null,
      ok: sc ? sc.ok : null,
      code: sc ? sc.code : null,
      message: sc ? sc.message : null,
      revision: sc ? sc.revision : null,
      envelopeKeys: sc ? Object.keys(sc) : [],
      contentTextMatchesStructured: !!(result && Array.isArray(result.content) && result.content[0]
        && sc && result.content[0].text === JSON.stringify(sc)),
    };
  };

  const report = {
    schema: 'chalk-mcp-client-interop/1',
    generatedAt: new Date().toISOString(),
    node: process.version,
    platform: `${process.platform} ${os.release()}`,
    sdk: {
      name: sdk.pkg.name,
      version: sdk.pkg.version,
      license: sdk.pkg.license || null,
      description: sdk.pkg.description || null,
      specLine: 'v2；实现 MCP 2026-07-28（无状态 / server/discover / MRTR）',
    },
    fixture: args.fixture.replace(/\\/g, '/'),
    server: 'src/mcp/server.js',
    driver: 'scripts/mcp-client-interop.mjs',
    sessions: {},
    checks,
    ok: false,
  };

  log(`[interop] sdk=${sdk.pkg.name}@${sdk.pkg.version} node=${process.version} fixture=${report.fixture}`);

  try {
    // ------------------------------------------------------------------
    // 会话 A：只读客户端（未声明 elicitation 能力），默认只读服务
    // ------------------------------------------------------------------
    {
      const transport = makeTransport([]);
      const client = makeClient('chalk-mcp-interop-readonly');
      await client.connect(transport);
      const era = client.getProtocolEra();
      const protocol = client.getNegotiatedProtocolVersion();
      const serverVersion = client.getServerVersion();
      const discover = await client.discover();
      const tools = await client.listTools();
      const names = tools.tools.map((t) => t.name);
      const validate = await client.callTool({
        name: 'chalk_validate',
        arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] },
      });
      const open = await client.callTool({
        name: 'chalk_open',
        arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] },
      });
      const workspaceId = open.structuredContent && open.structuredContent.workspaceId;
      const table = await client.callTool({
        name: 'chalk_read_table',
        arguments: { workspaceId, name: 'Cell', limit: 50 },
      });
      const query = await client.callTool({
        name: 'chalk_query',
        arguments: {
          workspaceId,
          query: 'SELECT c.x AS x, c.y AS y, c.mark AS mark FROM Cell AS c ORDER BY c.x ASC, c.y ASC',
        },
      });
      const dryRun = await client.callTool({
        name: 'chalk_dry_run',
        arguments: { workspaceId, command: 'place', args: { x: 2, y: 1, m: 'O' } },
      });
      const impact = await client.callTool({
        name: 'chalk_impact',
        arguments: { workspaceId, target: 'Cell' },
      });
      const resources = await client.listResources();
      const summaryUri = resources.resources[0] ? resources.resources[0].uri : null;
      const resource = await client.readResource({ uri: summaryUri });
      const resourceText = resource.contents[0] ? resource.contents[0].text : null;
      let resourceDoc = null;
      try { resourceDoc = JSON.parse(resourceText); } catch (e) { resourceDoc = null; }

      const businessError = await client.callTool({
        name: 'chalk_query',
        arguments: { workspaceId: 'ws_does_not_exist', query: 'SELECT c.x AS x FROM Cell AS c' },
      });

      let unknownTool = null;
      try {
        await client.callTool({ name: 'shell_exec', arguments: { cmd: 'whoami' } });
        unknownTool = { returned: true };
      } catch (error) {
        unknownTool = { returned: false, error: shortError(error) };
      }

      let ping = null;
      try {
        await client.ping();
        ping = { returned: true };
      } catch (error) {
        ping = { returned: false, error: shortError(error) };
      }

      await client.close();

      const sA = {
        era,
        negotiatedProtocol: protocol,
        serverVersion,
        discover: {
          supportedVersions: discover.supportedVersions,
          ttlMs: discover.ttlMs,
          cacheScope: discover.cacheScope,
          serverInfoMeta: discover._meta ? discover._meta['io.modelcontextprotocol/serverInfo'] : null,
          capabilities: discover.capabilities,
          instructionsPrefix: discover.instructions ? discover.instructions.slice(0, 60) : null,
        },
        toolsList: {
          count: names.length,
          names,
          ttlMs: tools.ttlMs,
          cacheScope: tools.cacheScope,
          hasNextCursor: Object.prototype.hasOwnProperty.call(tools, 'nextCursor'),
          hasWriteTools: names.includes('execute_command'),
        },
        validate: {
          ...envelopeSummary(validate),
          valid: validate.structuredContent && validate.structuredContent.data ? validate.structuredContent.data.valid : null,
          summaryKeys: validate.structuredContent && validate.structuredContent.data && validate.structuredContent.data.summary
            ? Object.keys(validate.structuredContent.data.summary) : null,
        },
        open: {
          ...envelopeSummary(open),
          workspaceId,
          instanceId: open.structuredContent ? open.structuredContent.instanceId : null,
        },
        readTable: {
          ...envelopeSummary(table),
          rowCount: table.structuredContent && table.structuredContent.data && Array.isArray(table.structuredContent.data.rows)
            ? table.structuredContent.data.rows.length : null,
        },
        query: {
          ...envelopeSummary(query),
          rowCount: query.structuredContent && query.structuredContent.data && Array.isArray(query.structuredContent.data.rows)
            ? query.structuredContent.data.rows.length : null,
          columnNames: query.structuredContent && query.structuredContent.data && Array.isArray(query.structuredContent.data.columns)
            ? query.structuredContent.data.columns.map((c) => (typeof c === 'string' ? c : c && c.name)) : null,
        },
        dryRun: {
          ...envelopeSummary(dryRun),
          status: dryRun.structuredContent && dryRun.structuredContent.data ? dryRun.structuredContent.data.status : null,
          wouldDrawRng: dryRun.structuredContent && dryRun.structuredContent.data ? dryRun.structuredContent.data.wouldDrawRng : null,
        },
        impact: {
          ...envelopeSummary(impact),
          dataKeys: impact.structuredContent && impact.structuredContent.data ? Object.keys(impact.structuredContent.data) : null,
        },
        resourcesList: {
          count: resources.resources.length,
          firstUri: summaryUri,
          ttlMs: resources.ttlMs,
          cacheScope: resources.cacheScope,
          hasNextCursor: Object.prototype.hasOwnProperty.call(resources, 'nextCursor'),
        },
        resourceRead: {
          uri: resource.contents[0] ? resource.contents[0].uri : null,
          mimeType: resource.contents[0] ? resource.contents[0].mimeType : null,
          ttlMs: resource.ttlMs,
          cacheScope: resource.cacheScope,
          parsedKeys: resourceDoc ? Object.keys(resourceDoc) : null,
          contentTrust: resourceDoc ? resourceDoc.contentTrust : null,
        },
        businessError: {
          threw: false,
          ...envelopeSummary(businessError),
        },
        unknownTool,
        ping,
      };
      report.sessions.readOnly = sA;

      makeCheck(checks, 'readonly.era-modern', era === 'modern' && protocol === '2026-07-28', { era, protocol });
      makeCheck(checks, 'readonly.discover-cache-fields', discover.ttlMs === 3600000 && discover.cacheScope === 'public'
        && Array.isArray(discover.supportedVersions) && discover.supportedVersions.includes('2026-07-28'),
        { ttlMs: discover.ttlMs, cacheScope: discover.cacheScope, supportedVersions: discover.supportedVersions });
      makeCheck(checks, 'readonly.tools-list-9', names.length === 9 && !names.includes('execute_command')
        && tools.ttlMs === 300000 && tools.cacheScope === 'public'
        && !Object.prototype.hasOwnProperty.call(tools, 'nextCursor'),
        { count: names.length, ttlMs: tools.ttlMs, cacheScope: tools.cacheScope });
      makeCheck(checks, 'readonly.validate-ok', validate.isError === false && validate.structuredContent && validate.structuredContent.ok === true
        && sA.validate.valid === true, { isError: validate.isError, valid: sA.validate.valid });
      makeCheck(checks, 'readonly.open-ok', open.isError === false && open.structuredContent && open.structuredContent.ok === true && workspaceId === 'ws_1'
        && sA.open.revision === 0, { workspaceId, revision: sA.open.revision });
      makeCheck(checks, 'readonly.read-table-5-rows', table.isError === false && sA.readTable.rowCount === 5, { rowCount: sA.readTable.rowCount });
      makeCheck(checks, 'readonly.query-5-rows', query.isError === false && query.structuredContent && query.structuredContent.ok === true
        && sA.query.rowCount === 5, { rowCount: sA.query.rowCount, columns: sA.query.columnNames });
      makeCheck(checks, 'readonly.dry-run-ok', dryRun.isError === false && dryRun.structuredContent && dryRun.structuredContent.ok === true,
        { ok: sA.dryRun.ok, status: sA.dryRun.status });
      makeCheck(checks, 'readonly.impact-ok', impact.isError === false && impact.structuredContent && impact.structuredContent.ok === true,
        { ok: sA.impact.ok, dataKeys: sA.impact.dataKeys });
      makeCheck(checks, 'readonly.resources-cache-fields', resources.ttlMs === 0 && resources.cacheScope === 'private'
        && resource.ttlMs === 0 && resource.cacheScope === 'private' && resources.resources.length > 0,
        { count: resources.resources.length, listTtl: resources.ttlMs, readTtl: resource.ttlMs });
      makeCheck(checks, 'readonly.resource-summary-untrusted', resourceDoc !== null && resourceDoc.contentTrust === 'untrusted-data',
        { parsedKeys: resourceDoc ? Object.keys(resourceDoc) : null, contentTrust: resourceDoc ? resourceDoc.contentTrust : null });
      makeCheck(checks, 'readonly.business-error-isError-true', businessError.isError === true
        && businessError.structuredContent && businessError.structuredContent.ok === false
        && businessError.structuredContent.code === 'E_HOST_UNKNOWN_WORKSPACE',
        { isError: businessError.isError, code: sA.businessError.code });
      makeCheck(checks, 'readonly.unknown-tool-jsonrpc-error', unknownTool && unknownTool.returned === false
        && unknownTool.error && unknownTool.error.code === -32602 && unknownTool.error.data && unknownTool.error.data.code === 'E_MCP_UNKNOWN_TOOL',
        unknownTool);
      makeCheck(checks, 'readonly.ping-not-supported-by-client', ping && ping.returned === false
        && ping.error && ping.error.code === 'METHOD_NOT_SUPPORTED_BY_PROTOCOL_VERSION',
        ping);

      log(`[readonly] era=${era} tools=${names.length} queryRows=${sA.query.rowCount} resources=${resources.resources.length} businessError.isError=${businessError.isError}`);
    }

    // ------------------------------------------------------------------
    // 会话 B：写模式客户端（声明 elicitation form 能力 + 注册处理器）
    // ------------------------------------------------------------------
    {
      const transport = makeTransport(['--enable-write']);
      const client = makeClient('chalk-mcp-interop-write', { elicitation: { form: {} } });
      const elicitationRequests = [];
      let decision = 'accept';
      client.setRequestHandler('elicitation/create', async (request) => {
        elicitationRequests.push({
          mode: request.params.mode,
          message: request.params.message,
          requestedSchema: request.params.requestedSchema,
          decisionReturned: decision,
        });
        return {
          action: decision === 'accept' ? 'accept' : 'decline',
          content: { decision },
        };
      });
      await client.connect(transport);
      const tools = await client.listTools();
      const names = tools.tools.map((t) => t.name);
      const open = await client.callTool({
        name: 'chalk_open',
        arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] },
      });
      const workspaceId = open.structuredContent.workspaceId;

      const acceptResult = await client.callTool({
        name: 'execute_command',
        arguments: {
          workspaceId,
          command: 'place',
          args: { x: 2, y: 1, m: 'O' },
          expectedRevision: 0,
          requestId: 'interop-accept-1',
        },
      });
      const afterAccept = await client.callTool({
        name: 'chalk_read_table',
        arguments: { workspaceId, name: 'Cell', limit: 50 },
      });
      const acceptRows = afterAccept.structuredContent.data.rows;
      const placeCommitted = acceptRows.some((r) => r[0] === 2 && r[1] === 1 && r[2] === 'O');

      decision = 'decline';
      const declineResult = await client.callTool({
        name: 'execute_command',
        arguments: {
          workspaceId,
          command: 'place',
          args: { x: 0, y: 2, m: 'O' },
          expectedRevision: 1,
          requestId: 'interop-decline-1',
        },
      });
      const afterDecline = await client.callTool({
        name: 'chalk_read_table',
        arguments: { workspaceId, name: 'Cell', limit: 50 },
      });
      const declineRows = afterDecline.structuredContent.data.rows;

      await client.close();

      const auditLines = fs.existsSync(auditPath)
        ? fs.readFileSync(auditPath, 'utf8').split('\n').filter(Boolean).map((line) => {
          try { return JSON.parse(line); } catch (e) { return { raw: line }; }
        })
        : [];
      const auditActions = auditLines.map((e) => e.action || e.event || e.type || null);

      const sB = {
        toolsList: { count: names.length, names, writeTools: names.filter((n) => ['execute_command', 'save_snapshot', 'load_save', 'migrate_save'].includes(n)) },
        open: { ...envelopeSummary(open), workspaceId },
        elicitAccept: {
          elicitationRequestCount: elicitationRequests.length ? 1 : 0,
          elicitation: elicitationRequests[0] || null,
          result: envelopeSummary(acceptResult),
          approvalId: acceptResult.structuredContent ? acceptResult.structuredContent.approvalId : null,
          writeResultStatus: acceptResult.structuredContent && acceptResult.structuredContent.data && acceptResult.structuredContent.data.result
            ? acceptResult.structuredContent.data.result.status : null,
          revisionAfter: afterAccept.structuredContent.revision,
          rowCountAfter: acceptRows.length,
          placeCommitted,
        },
        elicitDecline: {
          elicitation: elicitationRequests[1] || null,
          result: envelopeSummary(declineResult),
          data: declineResult.structuredContent ? declineResult.structuredContent.data : null,
          revisionAfter: afterDecline.structuredContent.revision,
          rowCountAfter: declineRows.length,
          stateUnchanged: declineRows.length === acceptRows.length,
        },
        audit: {
          lineCount: auditLines.length,
          actions: auditActions,
          fileInsideRoot: true,
        },
      };
      report.sessions.write = sB;

      makeCheck(checks, 'write.tools-list-13', names.length === 13 && sB.toolsList.writeTools.length === 4,
        { count: names.length, writeTools: sB.toolsList.writeTools });
      makeCheck(checks, 'write.mrtr-elicit-accept', elicitationRequests.length === 2
        && elicitationRequests[0].mode === 'form'
        && elicitationRequests[0].requestedSchema
        && elicitationRequests[0].requestedSchema.required.includes('decision')
        && acceptResult.isError === false && acceptResult.structuredContent && acceptResult.structuredContent.ok === true
        && sB.elicitAccept.writeResultStatus === 'committed'
        && afterAccept.structuredContent.revision === 1 && acceptRows.length === 6 && placeCommitted,
        {
          elicits: elicitationRequests.length,
          status: sB.elicitAccept.writeResultStatus,
          revisionAfter: sB.elicitAccept.revisionAfter,
          rowCountAfter: sB.elicitAccept.rowCountAfter,
        });
      makeCheck(checks, 'write.mrtr-elicit-decline', declineResult.isError === true
        && declineResult.structuredContent && declineResult.structuredContent.ok === false
        && declineResult.structuredContent.code === 'E_APPROVAL_REQUIRED'
        && sB.elicitDecline.data && sB.elicitDecline.data.reason === 'declined'
        && afterDecline.structuredContent.revision === 1 && declineRows.length === 6,
        {
          isError: declineResult.isError,
          code: sB.elicitDecline.result.code,
          reason: sB.elicitDecline.data ? sB.elicitDecline.data.reason : null,
          revisionAfter: sB.elicitDecline.revisionAfter,
        });
      makeCheck(checks, 'write.audit-jsonl-written', auditLines.length >= 2 && auditActions.some((a) => typeof a === 'string' && a.length > 0),
        { lineCount: auditLines.length, actions: auditActions });

      log(`[write] tools=${names.length} elicits=${elicitationRequests.length} accept.rev=${sB.elicitAccept.revisionAfter} decline.isError=${declineResult.isError} auditLines=${auditLines.length}`);
    }

    // ------------------------------------------------------------------
    // 会话 C：写模式但客户端未声明 elicitation 能力 → 协议级 -32021
    // ------------------------------------------------------------------
    {
      const transport = makeTransport(['--enable-write']);
      const client = makeClient('chalk-mcp-interop-nocap');
      await client.connect(transport);
      const open = await client.callTool({
        name: 'chalk_open',
        arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] },
      });
      const workspaceId = open.structuredContent.workspaceId;
      let error = null;
      let returned = null;
      try {
        const res = await client.callTool({
          name: 'execute_command',
          arguments: {
            workspaceId,
            command: 'place',
            args: { x: 2, y: 1, m: 'O' },
            expectedRevision: 0,
            requestId: 'interop-nocap-1',
          },
        });
        returned = envelopeSummary(res);
      } catch (e) {
        error = shortError(e);
      }
      const after = await client.callTool({
        name: 'chalk_read_table',
        arguments: { workspaceId, name: 'Cell', limit: 50 },
      });
      await client.close();
      const sC = {
        error,
        returned,
        revisionAfter: after.structuredContent.revision,
        rowCountAfter: after.structuredContent.data.rows.length,
      };
      report.sessions.missingCapability = sC;
      makeCheck(checks, 'nocap.elicitation-capability-required',
        error !== null && error.code === -32021 && error.name === 'MissingRequiredClientCapabilityError'
        && error.data && error.data.requiredCapabilities && error.data.requiredCapabilities.elicitation
        && sC.revisionAfter === 0 && sC.rowCountAfter === 5,
        { error, revisionAfter: sC.revisionAfter, rowCountAfter: sC.rowCountAfter });
      log(`[nocap] threw=${error ? error.name + '(' + error.code + ')' : 'no'} revisionAfter=${sC.revisionAfter} rows=${sC.rowCountAfter}`);
    }

    // ------------------------------------------------------------------
    // 会话 D：legacy 2025-era 客户端（GET 官方 SDK versionNegotiation.mode='legacy'）
    // 服务器以 --legacy-init 启用 ADR-0033 适配层；客户端走 initialize 握手 + 无 _meta 请求。
    // ------------------------------------------------------------------
    {
      const client = new Client({ name: 'chalk-mcp-interop-legacy-read', version: '1.0.0' }, {
        versionNegotiation: { mode: 'legacy' },
      });
      await client.connect(makeTransport(['--legacy-init']));
      const era = client.getProtocolEra();
      const negotiated = client.getNegotiatedProtocolVersion();
      const serverVersion = client.getServerVersion();
      const tools = await client.listTools();
      const names = tools.tools.map((t) => t.name);
      const open = await client.callTool({ name: 'chalk_open', arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] } });
      const workspaceId = open.structuredContent && open.structuredContent.workspaceId;
      const query = await client.callTool({
        name: 'chalk_query',
        arguments: { workspaceId, query: 'SELECT c.x AS x, c.y AS y, c.mark AS mark FROM Cell AS c ORDER BY c.x ASC, c.y ASC' },
      });
      const resources = await client.listResources();
      const firstUri = resources.resources[0] ? resources.resources[0].uri : null;
      const read = await client.readResource({ uri: firstUri });
      let doc = null;
      try { doc = JSON.parse(read.contents[0].text); } catch (e) { doc = null; }
      let pingOk = false;
      try { await client.ping(); pingOk = true; } catch (e) { pingOk = false; }
      await client.close();

      const sD = {
        era,
        negotiatedProtocol: negotiated,
        serverVersion,
        toolsList: { count: names.length, names, hasWriteTools: names.includes('execute_command') },
        open: { ...envelopeSummary(open), workspaceId },
        query: {
          ...envelopeSummary(query),
          rowCount: query.structuredContent && query.structuredContent.data && Array.isArray(query.structuredContent.data.rows)
            ? query.structuredContent.data.rows.length : null,
        },
        resourcesList: { count: resources.resources.length, firstUri },
        resourceRead: { contentTrust: doc ? doc.contentTrust : null },
        pingOk,
      };
      report.sessions.legacyRead = sD;

      makeCheck(checks, 'legacy.era-legacy', era === 'legacy' && negotiated === '2025-11-25'
        && serverVersion && serverVersion.name === 'chalk-mcp',
        { era, negotiated, serverVersion });
      makeCheck(checks, 'legacy.read-tools-9', names.length === 9 && !sD.toolsList.hasWriteTools,
        { count: names.length });
      makeCheck(checks, 'legacy.read-flow', open.isError === false && sD.open.ok === true && workspaceId === 'ws_1'
        && query.isError === false && sD.query.ok === true && sD.query.rowCount === 5,
        { workspaceId, queryRows: sD.query.rowCount, openIsError: open.isError });
      makeCheck(checks, 'legacy.resources-and-ping', resources.resources.length > 0
        && read.contents.length === 1 && sD.resourceRead.contentTrust === 'untrusted-data' && pingOk === true,
        { resources: resources.resources.length, contentTrust: sD.resourceRead.contentTrust, pingOk });

      log(`[legacy-read] era=${era} negotiated=${negotiated} tools=${names.length} rows=${sD.query.rowCount} resources=${resources.resources.length} ping=${pingOk}`);
    }

    // ------------------------------------------------------------------
    // 会话 E：legacy 写模式客户端（声明 elicitation 能力 + 注册 elicitation/create 处理器）
    // 服务端在 tools/call 期间发 elicitation/create（2025-era 服务端发起），accept 才提交，decline 不改状态。
    // ------------------------------------------------------------------
    {
      const client = new Client({ name: 'chalk-mcp-interop-legacy-write', version: '1.0.0' }, {
        capabilities: { elicitation: { form: {} } },
        versionNegotiation: { mode: 'legacy' },
      });
      const elicitationRequests = [];
      let decision = 'accept';
      client.setRequestHandler('elicitation/create', async (request) => {
        elicitationRequests.push({
          hasMode: !!(request.params && Object.prototype.hasOwnProperty.call(request.params, 'mode')),
          message: request.params ? request.params.message : null,
          requestedSchema: request.params ? request.params.requestedSchema : null,
        });
        return { action: decision === 'accept' ? 'accept' : 'decline', content: { decision } };
      });
      await client.connect(makeTransport(['--enable-write', '--legacy-init']));
      const era = client.getProtocolEra();
      const tools = await client.listTools();
      const names = tools.tools.map((t) => t.name);
      const open = await client.callTool({ name: 'chalk_open', arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] } });
      const workspaceId = open.structuredContent.workspaceId;

      const acceptResult = await client.callTool({
        name: 'execute_command',
        arguments: { workspaceId, command: 'place', args: { x: 2, y: 1, m: 'O' }, expectedRevision: 0, requestId: 'interop-legacy-accept-1' },
      });
      const afterAccept = await client.callTool({ name: 'chalk_read_table', arguments: { workspaceId, name: 'Cell', limit: 50 } });
      const acceptRows = afterAccept.structuredContent.data.rows;
      const placeCommitted = acceptRows.some((r) => r[0] === 2 && r[1] === 1 && r[2] === 'O');

      decision = 'decline';
      const declineResult = await client.callTool({
        name: 'execute_command',
        arguments: { workspaceId, command: 'place', args: { x: 0, y: 2, m: 'O' }, expectedRevision: 1, requestId: 'interop-legacy-decline-1' },
      });
      const afterDecline = await client.callTool({ name: 'chalk_read_table', arguments: { workspaceId, name: 'Cell', limit: 50 } });
      const declineRows = afterDecline.structuredContent.data.rows;
      await client.close();

      const auditLines = fs.existsSync(auditPath)
        ? fs.readFileSync(auditPath, 'utf8').split('\n').filter(Boolean).map((line) => {
          try { return JSON.parse(line); } catch (e) { return { raw: line }; }
        })
        : [];
      const auditActions = auditLines.map((e) => e.action || null);

      const sE = {
        era,
        toolsList: { count: names.length, writeTools: names.filter((n) => ['execute_command', 'save_snapshot', 'load_save', 'migrate_save'].includes(n)) },
        elicitAccept: {
          elicitationRequestCount: elicitationRequests.length >= 1 ? 1 : 0,
          elicitation: elicitationRequests[0] || null,
          result: envelopeSummary(acceptResult),
          approvalId: acceptResult.structuredContent ? acceptResult.structuredContent.approvalId : null,
          writeResultStatus: acceptResult.structuredContent && acceptResult.structuredContent.data && acceptResult.structuredContent.data.result
            ? acceptResult.structuredContent.data.result.status : null,
          revisionAfter: afterAccept.structuredContent.revision,
          rowCountAfter: acceptRows.length,
          placeCommitted,
        },
        elicitDecline: {
          elicitation: elicitationRequests[1] || null,
          result: envelopeSummary(declineResult),
          data: declineResult.structuredContent ? declineResult.structuredContent.data : null,
          revisionAfter: afterDecline.structuredContent.revision,
          rowCountAfter: declineRows.length,
          stateUnchanged: declineRows.length === acceptRows.length,
        },
        audit: { lineCount: auditLines.length, actions: auditActions },
      };
      report.sessions.legacyWrite = sE;

      makeCheck(checks, 'legacy.write-tools-13', era === 'legacy' && names.length === 13 && sE.toolsList.writeTools.length === 4,
        { era, count: names.length });
      makeCheck(checks, 'legacy.write-elicit-accept', elicitationRequests.length === 2
        && elicitationRequests[0].hasMode === false
        && elicitationRequests[0].requestedSchema && elicitationRequests[0].requestedSchema.required.includes('decision')
        && acceptResult.isError === false && acceptResult.structuredContent && acceptResult.structuredContent.ok === true
        && sE.elicitAccept.writeResultStatus === 'committed'
        && sE.elicitAccept.revisionAfter === 1 && acceptRows.length === 6 && placeCommitted,
        { elicits: elicitationRequests.length, status: sE.elicitAccept.writeResultStatus, revisionAfter: sE.elicitAccept.revisionAfter, rows: sE.elicitAccept.rowCountAfter });
      makeCheck(checks, 'legacy.write-elicit-decline', declineResult.isError === true
        && declineResult.structuredContent && declineResult.structuredContent.ok === false
        && declineResult.structuredContent.code === 'E_APPROVAL_REQUIRED'
        && sE.elicitDecline.data && sE.elicitDecline.data.reason === 'declined'
        && sE.elicitDecline.revisionAfter === 1 && declineRows.length === 6,
        { isError: declineResult.isError, code: sE.elicitDecline.result.code, reason: sE.elicitDecline.data ? sE.elicitDecline.data.reason : null });
      makeCheck(checks, 'legacy.audit-jsonl', auditActions.includes('approval_requested')
        && auditActions.includes('executed') && auditActions.includes('declined'),
        { actions: auditActions });

      log(`[legacy-write] era=${era} tools=${names.length} elicits=${elicitationRequests.length} accept.rev=${sE.elicitAccept.revisionAfter} rows=${acceptRows.length} decline.reason=${sE.elicitDecline.data ? sE.elicitDecline.data.reason : null}`);
    }

    // ------------------------------------------------------------------
    // 会话 F：legacy 写模式但客户端未声明 elicitation → 工具结果错误 E_APPROVAL_REQUIRED，不执行
    // ------------------------------------------------------------------
    {
      const client = new Client({ name: 'chalk-mcp-interop-legacy-nocap', version: '1.0.0' }, {
        versionNegotiation: { mode: 'legacy' },
      });
      await client.connect(makeTransport(['--enable-write', '--legacy-init']));
      const open = await client.callTool({ name: 'chalk_open', arguments: { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] } });
      const workspaceId = open.structuredContent.workspaceId;
      const res = await client.callTool({
        name: 'execute_command',
        arguments: { workspaceId, command: 'place', args: { x: 2, y: 1, m: 'O' }, expectedRevision: 0, requestId: 'interop-legacy-nocap-1' },
      });
      const after = await client.callTool({ name: 'chalk_read_table', arguments: { workspaceId, name: 'Cell', limit: 50 } });
      await client.close();
      const sF = {
        result: envelopeSummary(res),
        data: res.structuredContent ? res.structuredContent.data : null,
        revisionAfter: after.structuredContent.revision,
        rowCountAfter: after.structuredContent.data.rows.length,
      };
      report.sessions.legacyNoCap = sF;
      makeCheck(checks, 'legacy.write-without-elicitation', res.isError === true
        && res.structuredContent && res.structuredContent.ok === false
        && res.structuredContent.code === 'E_APPROVAL_REQUIRED'
        && sF.data && sF.data.reason === 'client_capability_missing'
        && sF.revisionAfter === 0 && sF.rowCountAfter === 5,
        { isError: res.isError, code: sF.result.code, reason: sF.data ? sF.data.reason : null, revisionAfter: sF.revisionAfter });
      log(`[legacy-nocap] isError=${res.isError} code=${sF.result.code} reason=${sF.data ? sF.data.reason : null} revisionAfter=${sF.revisionAfter}`);
    }

    // ------------------------------------------------------------------
    // 会话 G：现代 pinned 客户端连 --legacy-init 服务器 → 仍按 2026-07-28 现代路径（适配层不改变现代行为）
    // ------------------------------------------------------------------
    {
      const client = makeClient('chalk-mcp-interop-modern-on-legacy-server');
      await client.connect(makeTransport(['--legacy-init']));
      const era = client.getProtocolEra();
      const protocol = client.getNegotiatedProtocolVersion();
      const discover = await client.discover();
      const tools = await client.listTools();
      await client.close();
      const sG = {
        era,
        negotiatedProtocol: protocol,
        discoverSupportedVersions: discover.supportedVersions,
        discoverTtlMs: discover.ttlMs,
        toolsCount: tools.tools.length,
        toolsTtlMs: tools.ttlMs,
        toolsCacheScope: tools.cacheScope,
      };
      report.sessions.modernOnLegacyInit = sG;
      makeCheck(checks, 'modern.pin-on-legacy-init-server', era === 'modern' && protocol === '2026-07-28'
        && Array.isArray(discover.supportedVersions) && discover.supportedVersions.includes('2026-07-28')
        && discover.ttlMs === 3600000 && tools.tools.length === 9
        && tools.ttlMs === 300000 && tools.cacheScope === 'public',
        sG);
      log(`[modern-on-legacy] era=${era} protocol=${protocol} tools=${tools.tools.length} ttlMs=${tools.ttlMs}`);
    }

    report.serverStderr = stderrChunks.join('').split('\n').filter(Boolean);
    report.ok = checks.every((c) => c.ok);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const failed = checks.filter((c) => !c.ok);
  log(`[interop] checks=${checks.length} failed=${failed.length} ok=${report.ok}`);
  if (args.out) {
    const outAbs = path.resolve(ROOT, args.out);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, JSON.stringify(report, null, 2) + '\n', 'utf8');
    log(`[interop] report written: ${args.out}`);
  }
  if (!report.ok) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(`MCP-INTEROP FAILED: ${error && error.stack ? error.stack : error}\n`);
  process.exitCode = 1;
});
