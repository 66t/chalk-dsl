'use strict';

// R5 宿主层套件公共夹具：CLI / MCP 子进程调用（显式清理 CHALK_* 环境）、临时目录、HTTP 请求。
// 独立于 0.1 tests/、0.2 tests-v0.2/ 与 0.3 tests-v0.3/。

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const MCP_SERVER = path.join(ROOT, 'src', 'mcp', 'server.js');
const TMP_ROOT_REL = 'tests/r5';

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

// 临时目录清理：失败重试（退避）+ 逐项回退 + 去只读位（chmod）；最终仍失败才告警（不让套件崩）。
// Windows 上杀毒/索引/刚退出的子进程句柄会让一次性 rmSync 偶发 EBUSY/EPERM，故多次退避重试；
// 若检测到运行环境注入的批量删除拦截（safe-delete guard，错误信息含 SAFE_DELETE_BULK），
// 重试无意义，立刻停止并告警（提示在非拦截环境或 CODEBUDDY_SAFE_DELETE_ENABLED=0 下运行）。
function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (_) { /* 忽略 */ }
}

function removeTmpDir(tmp) {
  const dir = typeof tmp === 'string' ? tmp : (tmp && tmp.abs);
  if (!dir) return true;
  const exists = () => { try { return fs.existsSync(dir); } catch (_) { return true; } };
  const forceChmod = (p, mode) => { try { fs.chmodSync(p, mode); return true; } catch (_) { return false; } };
  const isGuardErr = (e) => /SAFE_DELETE_BULK|safe-delete/i.test(String((e && e.message) || e || ''));
  let blocked = null;
  // 逐项删除：失败时去只读位再试一次（仍失败由外层循环重试；遇拦截立刻中止）
  const walkRm = (d) => {
    if (blocked) return;
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
    for (const ent of entries) {
      const abs = path.join(d, ent.name);
      if (ent.isDirectory()) {
        walkRm(abs);
        if (blocked) return;
        try { fs.rmdirSync(abs); } catch (e) {
          if (isGuardErr(e)) { blocked = e; return; }
          if (forceChmod(abs, 0o777)) { try { fs.rmdirSync(abs); } catch (_) { /* 外层重试 */ } }
        }
      } else {
        try { fs.unlinkSync(abs); } catch (e) {
          if (isGuardErr(e)) { blocked = e; return; }
          if (forceChmod(abs, 0o666)) { try { fs.unlinkSync(abs); } catch (_) { /* 外层重试 */ } }
        }
      }
    }
    if (blocked) return;
    try { fs.rmdirSync(d); } catch (e) {
      if (isGuardErr(e)) { blocked = e; return; }
      if (forceChmod(d, 0o777)) { try { fs.rmdirSync(d); } catch (_) { /* 外层重试 */ } }
    }
  };
  const ATTEMPTS = 8;
  for (let i = 0; i < ATTEMPTS; i++) {
    if (!exists()) return true;
    // 先整树 rmSync（比逐项快一到两个数量级，大包目录尤其明显），带内建重试
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 }); }
    catch (e) { if (isGuardErr(e)) blocked = e; }
    if (!exists()) return true;
    if (blocked) break;
    try { walkRm(dir); } catch (e) { if (isGuardErr(e)) blocked = e; }
    if (!exists()) return true;
    if (blocked) break;
    forceChmod(dir, 0o777);
    sleepSync(40 * (i + 1));
  }
  if (!exists()) return true;
  try {
    const why = blocked
      ? '被运行环境的批量删除拦截阻止（safe-delete guard；可在非拦截环境或 CODEBUDDY_SAFE_DELETE_ENABLED=0 下重跑以清理）'
      : `已重试 ${ATTEMPTS} 次`;
    process.stderr.write(`[harness] 警告：临时目录未能清理（${why}）: ${dir}\n`);
  } catch (_) { /* 忽略 */ }
  return false;
}

/** 复制夹具到临时根目录（CLI/MCP 子进程以 --root / CHALK_ROOT 指向它）。 */
function copyVisibilityFixtures(tmpAbs) {
  const src = path.join(ROOT, 'tests/r5', 'fixtures', 'visibility');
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
