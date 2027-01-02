'use strict';

// T-63 MCP legacy `initialize` 适配层（ADR-0033；2027-01-01 阶段 3 / S3-4）。
//   T-63-01 默认关闭：不带 --legacy-init 时 initialize 仍 -32601（data.supported=['2026-07-28']），缺 _meta 仍 -32602
//   T-63-02 握手形状：--legacy-init 下 initialize 返回 protocolVersion/capabilities/serverInfo/instructions（无 resultType/ttlMs/cacheScope/_meta）；
//            重复 initialize → -32600 already_initialized；缺 protocolVersion → -32602 E_MCP_INVALID_PARAMS
//   T-63-03 版本协商：请求受支持版本原样回显（2024-11-05）；请求未知版本回落到最新支持版本（2025-11-25）
//   T-63-04 只读全链路（2025-11-25）：通知无回帧；tools/list 9（无现代缓存字段/resultType）；ping → {}；
//            chalk_open / chalk_query（isError:false、structuredContent 与 content 文本一致）；resources/list + read（裁剪缓存字段）；
//            未知方法 -32601 E_MCP_UNKNOWN_METHOD；stdout 全部为合法 JSON-RPC 帧
//   T-63-05 旧版本形状（2024-11-05）：工具结果去掉 structuredContent（仅 isError/content，text 内仍是完整信封）；tools/list 仍可用
//   T-63-06 受控写 accept（2025-11-25）：写工具 description 带 Legacy session 说明；tools/call 期间服务端发 elicitation/create（srv-N，无 mode）；
//            回 accept → 提交 place（revision 0→1、Cell 5→6 行、approvalId）；审计 approval_requested + executed
//   T-63-07 受控写 decline（2025-06-18）：回 decline → isError:true、E_APPROVAL_REQUIRED/declined、revision 0、Cell 5 行；审计 declined
//   T-63-08 写但未声明 elicitation：不发送 elicitation 请求，工具结果 E_APPROVAL_REQUIRED/client_capability_missing；状态不变；审计 approval_rejected
//   T-63-09 写审批超时：CHALK_MCP_APPROVAL_TTL_MS 到期未收到响应 → E_APPROVAL_REQUIRED/timeout；状态不变；审计 approval_requested + approval_rejected
//   T-63-10 双代际共存：同一 --legacy-init 进程内，带 2026-07-28 _meta 的请求仍走现代路径（discover 缓存字段 / modern tools/list），
//            legacy 握手后 legacy 请求走裁剪路径，现代请求不受影响

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT, makeTmpDir, removeTmpDir } = require('./lib/harness');
const { McpStdioClient } = require('./lib/mcp-stdio');

const FIXTURE = path.join(ROOT, 'examples-v0.4', 'tictactoe');
const MODERN_META = {
  _meta: {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28',
    'io.modelcontextprotocol/clientCapabilities': {},
  },
};
const OPEN_ARGS = { systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'] };
const PLACE_ARGS = { command: 'place', args: { x: 2, y: 1, m: 'O' } };

function initParams(protocolVersion, capabilities) {
  return {
    protocolVersion,
    capabilities: capabilities || {},
    clientInfo: { name: 't63-legacy-init', version: '1.0.0' },
  };
}

function auditEnv(name) {
  return { CHALK_MCP_AUDIT: `.audit/${name}.jsonl` };
}

function readAudit(rootDir, name) {
  const p = path.join(rootDir, '.audit', `${name}.jsonl`);
  if (!fs.existsSync(p)) return [];
  return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

function envelopeOf(toolResult) {
  assert.ok(toolResult && Array.isArray(toolResult.content) && toolResult.content[0], '工具结果应有 content[0]');
  return JSON.parse(toolResult.content[0].text);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

async function run() {
  const tmp = makeTmpDir('t63');
  const root = path.join(tmp.abs, 'fixture');
  fs.mkdirSync(root, { recursive: true });
  for (const f of ['system.chalk', 'content.chalkc']) {
    fs.copyFileSync(path.join(FIXTURE, f), path.join(root, f));
  }
  const mk = (argv, env, onServerRequest) => new McpStdioClient({
    root, argv: argv || [], env: env || {}, onServerRequest,
  }).start();

  // ---------- T-63-01 ----------
  t('T-63-01/default-off', '默认关闭：initialize 仍 -32601（supported=[2026-07-28]），无 _meta 请求仍 -32602', async () => {
    const c = mk([]);
    try {
      const init = await c.request('initialize', initParams('2025-11-25'));
      assert.ok(init.error, '默认模式应拒绝 initialize');
      assert.strictEqual(init.error.code, -32601);
      assert.deepStrictEqual(init.error.data.supported, ['2026-07-28']);
      assert.strictEqual(init.error.data.code, 'E_MCP_UNKNOWN_METHOD');
      const tl = await c.request('tools/list', {});
      assert.ok(tl.error && tl.error.code === -32602 && tl.error.data.code === 'E_MCP_INVALID_PARAMS', '无 _meta 应 -32602');
    } finally {
      await c.close();
    }
  });

  // ---------- T-63-02 ----------
  t('T-63-02/handshake', '--legacy-init 握手形状与参数校验；重复 initialize 拒绝', async () => {
    const c = mk(['--legacy-init']);
    try {
      const init = await c.request('initialize', initParams('2025-11-25'));
      assert.ok(init.result, `应返回 result，实际 ${JSON.stringify(init.error)}`);
      const r = init.result;
      assert.strictEqual(r.protocolVersion, '2025-11-25');
      assert.deepStrictEqual(r.capabilities, { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false } });
      assert.deepStrictEqual(r.serverInfo, { name: 'chalk-mcp', version: '0.1.0' });
      assert.ok(typeof r.instructions === 'string' && /CHALK declarative/.test(r.instructions));
      for (const k of ['resultType', 'ttlMs', 'cacheScope', '_meta']) {
        assert.ok(!Object.prototype.hasOwnProperty.call(r, k), `legacy initialize 结果不应含 ${k}`);
      }
      const again = await c.request('initialize', initParams('2025-11-25'));
      assert.ok(again.error && again.error.code === -32600, '重复 initialize 应 -32600');
      assert.strictEqual(again.error.data.code, 'E_MCP_INVALID_REQUEST');
      assert.strictEqual(again.error.data.reason, 'already_initialized');
    } finally {
      await c.close();
    }
    const c2 = mk(['--legacy-init']);
    try {
      const bad = await c2.request('initialize', { capabilities: {} });
      assert.ok(bad.error && bad.error.code === -32602 && bad.error.data.code === 'E_MCP_INVALID_PARAMS', '缺 protocolVersion 应 -32602');
      assert.strictEqual(bad.error.data.field, 'protocolVersion');
    } finally {
      await c2.close();
    }
  });

  // ---------- T-63-03 ----------
  t('T-63-03/version-negotiation', '受支持版本原样回显；未知版本回落到最新支持版本', async () => {
    const c1 = mk(['--legacy-init']);
    try {
      const r1 = await c1.request('initialize', initParams('2024-11-05'));
      assert.ok(r1.result, `2024-11-05 应被接受: ${JSON.stringify(r1.error)}`);
      assert.strictEqual(r1.result.protocolVersion, '2024-11-05');
    } finally {
      await c1.close();
    }
    const c2 = mk(['--legacy-init']);
    try {
      const r2 = await c2.request('initialize', initParams('2024-10-07'));
      assert.ok(r2.result, `未知版本应回落到最新支持版本: ${JSON.stringify(r2.error)}`);
      assert.strictEqual(r2.result.protocolVersion, '2025-11-25');
    } finally {
      await c2.close();
    }
  });

  // ---------- T-63-04 ----------
  t('T-63-04/readonly-flow', 'legacy 只读全链路：9 工具/裁剪字段/ping/工具调用/资源/未知方法/无脏帧', async () => {
    const c = mk(['--legacy-init']);
    try {
      const init = await c.request('initialize', initParams('2025-11-25'));
      assert.strictEqual(init.result.protocolVersion, '2025-11-25');
      c.notify('notifications/initialized');
      c.notify('notifications/whatever');

      const tl = await c.request('tools/list', {});
      assert.strictEqual(tl.result.tools.length, 9);
      for (const k of ['resultType', 'ttlMs', 'cacheScope']) {
        assert.ok(!Object.prototype.hasOwnProperty.call(tl.result, k), `legacy tools/list 不应含 ${k}`);
      }
      assert.ok(!tl.result.tools.some((x) => x.name === 'execute_command'), '只读会话不应列出写工具');

      const ping = await c.request('ping', {});
      assert.deepStrictEqual(ping.result, {});

      const open = await c.request('tools/call', { name: 'chalk_open', arguments: OPEN_ARGS });
      assert.strictEqual(open.result.isError, false);
      for (const k of ['resultType', 'ttlMs', 'cacheScope']) {
        assert.ok(!Object.prototype.hasOwnProperty.call(open.result, k), `legacy 工具结果不应含 ${k}`);
      }
      const sc = open.result.structuredContent;
      assert.ok(sc && sc.ok === true && sc.workspaceId === 'ws_1' && sc.revision === 0);
      assert.strictEqual(open.result.content[0].text, JSON.stringify(sc), 'content 文本应与 structuredContent 一致');

      const query = await c.request('tools/call', {
        name: 'chalk_query',
        arguments: { workspaceId: 'ws_1', query: 'SELECT c.x AS x FROM Cell AS c' },
      });
      assert.strictEqual(query.result.isError, false);
      assert.strictEqual(query.result.structuredContent.data.rows.length, 3);

      const rl = await c.request('resources/list', {});
      assert.ok(rl.result.resources.length > 0);
      for (const k of ['resultType', 'ttlMs', 'cacheScope']) {
        assert.ok(!Object.prototype.hasOwnProperty.call(rl.result, k), `legacy resources/list 不应含 ${k}`);
      }
      const rr = await c.request('resources/read', { uri: rl.result.resources[0].uri });
      assert.strictEqual(rr.result.contents.length, 1);
      for (const k of ['resultType', 'ttlMs', 'cacheScope']) {
        assert.ok(!Object.prototype.hasOwnProperty.call(rr.result, k), `legacy resources/read 不应含 ${k}`);
      }

      const unknown = await c.request('prompts/list', {});
      assert.ok(unknown.error && unknown.error.code === -32601 && unknown.error.data.code === 'E_MCP_UNKNOWN_METHOD');

      assert.strictEqual(c.badLines.length, 0, `stdout 存在非法帧: ${c.badLines[0] || ''}`);
      assert.ok(c.frames.every((f) => f.id !== undefined), '每帧都应带 id（通知不应产生响应帧）');
    } finally {
      await c.close();
    }
  });

  // ---------- T-63-05 ----------
  t('T-63-05/old-version-shape', '2024-11-05 工具结果不带 structuredContent，content 文本仍是完整信封', async () => {
    const c = mk(['--legacy-init']);
    try {
      const init = await c.request('initialize', initParams('2024-11-05'));
      assert.strictEqual(init.result.protocolVersion, '2024-11-05');
      const tl = await c.request('tools/list', {});
      assert.strictEqual(tl.result.tools.length, 9);
      const open = await c.request('tools/call', { name: 'chalk_open', arguments: OPEN_ARGS });
      assert.strictEqual(open.result.isError, false);
      assert.deepStrictEqual(Object.keys(open.result).sort(), ['content', 'isError']);
      const env = envelopeOf(open.result);
      assert.strictEqual(env.ok, true);
      assert.strictEqual(env.workspaceId, 'ws_1');
      assert.strictEqual(env.contentTrust, 'untrusted-data');
    } finally {
      await c.close();
    }
  });

  // ---------- T-63-06 ----------
  t('T-63-06/write-accept', 'legacy 受控写 accept：服务端 elicitation/create → 提交 place（rev 0→1，Cell 5→6），审计完整', async () => {
    const elicitations = [];
    const c = mk(['--enable-write', '--legacy-init'], auditEnv('accept'), (msg) => {
      elicitations.push(msg);
      return { action: 'accept', content: { decision: 'accept' } };
    });
    try {
      const init = await c.request('initialize', initParams('2025-11-25', { elicitation: { form: {} } }));
      assert.ok(init.result, `initialize 应成功: ${JSON.stringify(init.error)}`);
      c.notify('notifications/initialized');
      const tl = await c.request('tools/list', {});
      assert.strictEqual(tl.result.tools.length, 13);
      const execDef = tl.result.tools.find((x) => x.name === 'execute_command');
      assert.ok(execDef && /Legacy session:/.test(execDef.description), '写工具 description 应带 Legacy session 说明');

      const open = await c.request('tools/call', { name: 'chalk_open', arguments: OPEN_ARGS });
      const ws = open.result.structuredContent.workspaceId;
      const cmd = await c.request('tools/call', {
        name: 'execute_command',
        arguments: { workspaceId: ws, ...PLACE_ARGS, expectedRevision: 0, requestId: 't63-accept-1' },
      });
      assert.strictEqual(elicitations.length, 1, '应恰好发 1 次 elicitation/create');
      const el = elicitations[0];
      assert.strictEqual(el.method, 'elicitation/create');
      assert.ok(/^srv-\d+$/.test(String(el.id)), `服务端请求 id 应为 srv-N，实际 ${el.id}`);
      assert.ok(!Object.prototype.hasOwnProperty.call(el.params, 'mode'), 'legacy elicitation 请求不应带 mode 字段');
      assert.ok(/Confirm write: COMMAND place at revision 0/.test(el.params.message));
      assert.deepStrictEqual(el.params.requestedSchema.required, ['decision']);

      assert.strictEqual(cmd.result.isError, false);
      assert.ok(!Object.prototype.hasOwnProperty.call(cmd.result, 'resultType'));
      const sc = cmd.result.structuredContent;
      assert.ok(sc && sc.ok === true && sc.revision === 1, `写应提交: ${JSON.stringify(sc && sc.code)}`);
      assert.strictEqual(sc.data.result.status, 'committed');
      assert.ok(/^[0-9a-f]{16}$/.test(sc.approvalId), 'approvalId 应为 16 位十六进制');

      const tbl = await c.request('tools/call', { name: 'chalk_read_table', arguments: { workspaceId: ws, name: 'Cell', limit: 50 } });
      assert.strictEqual(tbl.result.structuredContent.data.rows.length, 6);
      assert.strictEqual(tbl.result.structuredContent.revision, 1);
    } finally {
      await c.close();
    }
    const audit = readAudit(root, 'accept');
    const actions = audit.map((e) => e.action);
    assert.ok(actions.includes('approval_requested') && actions.includes('executed'), `审计动作应含审批与执行: ${actions.join(',')}`);
    const execEntry = audit.find((e) => e.action === 'executed');
    assert.strictEqual(execEntry.ok, true);
    assert.strictEqual(execEntry.revisionBefore, 0);
    assert.strictEqual(execEntry.revisionAfter, 1);
    assert.strictEqual(execEntry.tool, 'execute_command');
    assert.ok(/^[0-9a-f]{16}$/.test(execEntry.approvalId));
    const reqEntry = audit.find((e) => e.action === 'approval_requested');
    assert.strictEqual(reqEntry.approvalId, execEntry.approvalId, 'approval_requested 与 executed 的 approvalId 应一致');
  });

  // ---------- T-63-07 ----------
  t('T-63-07/write-decline', 'legacy 受控写 decline：E_APPROVAL_REQUIRED/declined，状态不变，审计 declined', async () => {
    const c = mk(['--enable-write', '--legacy-init'], auditEnv('decline'), () => ({ action: 'decline', content: { decision: 'decline' } }));
    try {
      const init = await c.request('initialize', initParams('2025-06-18', { elicitation: {} }));
      assert.ok(init.result, `initialize 应成功: ${JSON.stringify(init.error)}`);
      assert.strictEqual(init.result.protocolVersion, '2025-06-18');
      const open = await c.request('tools/call', { name: 'chalk_open', arguments: OPEN_ARGS });
      const ws = open.result.structuredContent.workspaceId;
      const dec = await c.request('tools/call', {
        name: 'execute_command',
        arguments: { workspaceId: ws, ...PLACE_ARGS, expectedRevision: 0, requestId: 't63-decline-1' },
      });
      assert.strictEqual(dec.result.isError, true);
      const sc = dec.result.structuredContent;
      assert.ok(sc && sc.ok === false && sc.code === 'E_APPROVAL_REQUIRED', `应拒写: ${JSON.stringify(sc && sc.code)}`);
      assert.strictEqual(sc.data.reason, 'declined');
      assert.strictEqual(sc.revision, 0);
      const tbl = await c.request('tools/call', { name: 'chalk_read_table', arguments: { workspaceId: ws, name: 'Cell', limit: 50 } });
      assert.strictEqual(tbl.result.structuredContent.data.rows.length, 5);
      assert.strictEqual(tbl.result.structuredContent.revision, 0);
    } finally {
      await c.close();
    }
    const actions = readAudit(root, 'decline').map((e) => e.action);
    assert.deepStrictEqual(actions, ['approval_requested', 'declined']);
  });

  // ---------- T-63-08 ----------
  t('T-63-08/write-without-elicitation', 'legacy 写但客户端未声明 elicitation：不发请求，E_APPROVAL_REQUIRED/client_capability_missing', async () => {
    const c = mk(['--enable-write', '--legacy-init'], auditEnv('nocap'), () => {
      throw new Error('不应向未声明 elicitation 能力的客户端发 elicitation/create');
    });
    try {
      const init = await c.request('initialize', initParams('2025-11-25', {}));
      assert.ok(init.result);
      const open = await c.request('tools/call', { name: 'chalk_open', arguments: OPEN_ARGS });
      const ws = open.result.structuredContent.workspaceId;
      const res = await c.request('tools/call', {
        name: 'execute_command',
        arguments: { workspaceId: ws, ...PLACE_ARGS, expectedRevision: 0, requestId: 't63-nocap-1' },
      });
      assert.strictEqual(c.serverRequests.length, 0, '不应发出服务端请求');
      assert.strictEqual(res.result.isError, true);
      const sc = res.result.structuredContent;
      assert.ok(sc && sc.code === 'E_APPROVAL_REQUIRED' && sc.data.reason === 'client_capability_missing', JSON.stringify(sc && sc.code));
      assert.strictEqual(sc.revision, 0);
      const tbl = await c.request('tools/call', { name: 'chalk_read_table', arguments: { workspaceId: ws, name: 'Cell', limit: 50 } });
      assert.strictEqual(tbl.result.structuredContent.data.rows.length, 5);
    } finally {
      await c.close();
    }
    const actions = readAudit(root, 'nocap').map((e) => e.action);
    assert.deepStrictEqual(actions, ['approval_rejected']);
  });

  // ---------- T-63-09 ----------
  t('T-63-09/write-timeout', 'legacy 写审批超时：未收到响应 → E_APPROVAL_REQUIRED/timeout，状态不变', async () => {
    const c = mk(['--enable-write', '--legacy-init'], Object.assign(auditEnv('timeout'), { CHALK_MCP_APPROVAL_TTL_MS: '400' }), () => null);
    try {
      const init = await c.request('initialize', initParams('2025-11-25', { elicitation: {} }));
      assert.ok(init.result);
      const open = await c.request('tools/call', { name: 'chalk_open', arguments: OPEN_ARGS });
      const ws = open.result.structuredContent.workspaceId;
      const started = Date.now();
      const res = await c.request('tools/call', {
        name: 'execute_command',
        arguments: { workspaceId: ws, ...PLACE_ARGS, expectedRevision: 0, requestId: 't63-timeout-1' },
      });
      const elapsed = Date.now() - started;
      assert.ok(c.serverRequests.length === 1, '应先发 1 次 elicitation/create');
      assert.ok(elapsed >= 300, `应等待审批超时（约 400ms），实际 ${elapsed}ms`);
      assert.strictEqual(res.result.isError, true);
      const sc = res.result.structuredContent;
      assert.ok(sc && sc.code === 'E_APPROVAL_REQUIRED' && sc.data.reason === 'timeout', JSON.stringify(sc && sc.data));
      assert.strictEqual(sc.revision, 0);
      const tbl = await c.request('tools/call', { name: 'chalk_read_table', arguments: { workspaceId: ws, name: 'Cell', limit: 50 } });
      assert.strictEqual(tbl.result.structuredContent.data.rows.length, 5);
    } finally {
      await c.close();
    }
    const actions = readAudit(root, 'timeout').map((e) => e.action);
    assert.deepStrictEqual(actions, ['approval_requested', 'approval_rejected']);
  });

  // ---------- T-63-10 ----------
  t('T-63-10/modern-coexists', '双代际共存：同一进程内现代 _meta 请求仍走 2026-07-28 路径，legacy 请求走裁剪路径', async () => {
    const c = mk(['--legacy-init']);
    try {
      const disc = await c.request('server/discover', MODERN_META);
      assert.ok(disc.result, `现代 discover 应成功: ${JSON.stringify(disc.error)}`);
      assert.deepStrictEqual(disc.result.supportedVersions, ['2026-07-28']);
      assert.strictEqual(disc.result.ttlMs, 3600000);
      assert.strictEqual(disc.result.cacheScope, 'public');

      const modernTools = await c.request('tools/list', MODERN_META);
      assert.strictEqual(modernTools.result.ttlMs, 300000);
      assert.strictEqual(modernTools.result.cacheScope, 'public');
      assert.strictEqual(modernTools.result.resultType, 'complete');
      assert.strictEqual(modernTools.result.tools.length, 9);

      const init = await c.request('initialize', initParams('2025-11-25'));
      assert.ok(init.result && init.result.protocolVersion === '2025-11-25');

      const legacyTools = await c.request('tools/list', {});
      assert.ok(!Object.prototype.hasOwnProperty.call(legacyTools.result, 'ttlMs'));
      assert.strictEqual(legacyTools.result.tools.length, 9);

      const modernAfter = await c.request('tools/list', MODERN_META);
      assert.strictEqual(modernAfter.result.ttlMs, 300000);
      assert.strictEqual(modernAfter.result.resultType, 'complete');
    } finally {
      await c.close();
    }
  });

  const results = [];
  for (const tc of TESTS) {
    try {
      await tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 400) });
    }
  }
  removeTmpDir(tmp);
  return results;
}

if (require.main === module) {
  run().then((rs) => {
    for (const r of rs) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.id} - ${r.title}${r.ok ? '' : ' :: ' + r.detail}`);
    const bad = rs.filter((r) => !r.ok).length;
    console.log(`t63 total=${rs.length} passed=${rs.length - bad} failed=${bad}`);
    process.exit(bad ? 1 : 0);
  }).catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
}

module.exports = { run };
