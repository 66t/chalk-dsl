'use strict';

// R5 宿主层套件公共夹具：CLI / MCP 子进程调用（显式清理 CHALK_* 环境）、临时目录、HTTP 请求。
// 独立于 0.1 tests/、0.2 tests-v0.2/ 与 0.3 tests-v0.3/。

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const MCP_SERVER = path.join(ROOT, 'src', 'mcp', 'server.js');
const TMP_ROOT_REL = 'tests-r5';

function toRel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function makeTmpDir(name) {
  const rel = `${TMP_ROOT_REL}/.tmp-${name}-${process.pid}`;
  const abs = path.join(ROOT, rel);
  try { fs.rmSync(abs, { recursive: true, force: true }); } catch (_) { /* 忽略旧残留 */ }
  fs.mkdirSync(abs, { recursive: true });
  return { rel, abs };
}

function removeTmpDir(tmp) {
  const walkRm = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const ent of entries) {
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) { walkRm(abs); try { fs.rmdirSync(abs); } catch (_) { /* 忽略 */ } }
      else { try { fs.unlinkSync(abs); } catch (_) { /* 忽略 */ } }
    }
    try { fs.rmdirSync(dir); } catch (_) { /* 忽略 */ }
  };
  try { walkRm(tmp.abs); } catch (_) { /* 忽略 */ }
  try { fs.rmSync(tmp.abs, { recursive: true, force: true }); } catch (_) { /* 忽略 */ }
}

/** 复制夹具到临时根目录（CLI/MCP 子进程以 --root / CHALK_ROOT 指向它）。 */
function copyVisibilityFixtures(tmpAbs) {
  const src = path.join(ROOT, 'tests-r5', 'fixtures', 'visibility');
  for (const name of ['hidden.chalk', 'hidden04.chalk', 'content.chalkc', 'policy.json']) {
    fs.copyFileSync(path.join(src, name), path.join(tmpAbs, name));
  }
}

/** 构造干净环境：清除全部 CHALK_*，再叠加 extra。 */
function cleanEnv(extra) {
  const env = Object.assign({}, process.env);
  for (const k of Object.keys(env)) if (k.startsWith('CHALK_')) delete env[k];
  return Object.assign(env, extra || {});
}

function runCli(args, options = {}) {
  const env = cleanEnv(options.env || {});
  const r = spawnSync(process.execPath, [CLI].concat(args), {
    cwd: options.cwd || ROOT, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024,
  });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch (e) { json = null; }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', json };
}

/**
 * 以子进程方式跑 MCP 无状态协议（每请求带 _meta）；输入若干 { method, params } 请求。
 * 返回 { status, stdout, stderr, responses }。
 */
function runMcp({ root, env, requests }) {
  const PROTOCOL_VERSION = '2026-07-28';
  const lines = requests.map((req, i) => {
    const meta = {
      'io.modelcontextprotocol/protocolVersion': PROTOCOL_VERSION,
      'io.modelcontextprotocol/clientCapabilities': {},
    };
    const params = Object.assign({}, req.params || {}, { _meta: meta });
    return JSON.stringify({ jsonrpc: '2.0', id: i + 1, method: req.method, params });
  }).join('\n') + '\n';
  const childEnv = cleanEnv(Object.assign({ CHALK_ROOT: root }, env || {}));
  const r = spawnSync(process.execPath, [MCP_SERVER], {
    cwd: ROOT, encoding: 'utf8', env: childEnv, input: lines, maxBuffer: 32 * 1024 * 1024,
  });
  const responses = [];
  for (const line of (r.stdout || '').split('\n')) {
    if (!line.trim()) continue;
    try { responses.push(JSON.parse(line)); } catch (e) { responses.push({ parseError: line }); }
  }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', responses };
}

/** 工具调用结果里的 MCP content[0].text JSON（服务端把 Host 信封序列化为文本）。 */
function toolEnvelope(resp) {
  if (!resp || !resp.result || !Array.isArray(resp.result.content) || !resp.result.content[0]) return null;
  try { return JSON.parse(resp.result.content[0].text); } catch (e) { return null; }
}

function httpJson(port, pathname, options = {}) {
  return new Promise((resolve, reject) => {
    const method = options.method || 'GET';
    const body = options.body === undefined ? null : Buffer.from(JSON.stringify(options.body), 'utf8');
    const headers = Object.assign({}, options.headers || {});
    if (body) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(body.length);
    }
    const req = http.request({ host: '127.0.0.1', port, path: pathname, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (e) { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, body: text, json });
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

module.exports = {
  ROOT, CLI, MCP_SERVER, TMP_ROOT_REL,
  toRel, makeTmpDir, removeTmpDir, copyVisibilityFixtures,
  cleanEnv, runCli, runMcp, toolEnvelope, httpJson,
};
