'use strict';

// T-63 用极简 MCP stdio 客户端：真实子进程 + 逐行 JSON-RPC 2.0 文本帧。
// 支持：客户端请求（按 id 等待响应）、通知、服务端→客户端请求（如 legacy elicitation/create）的应答/忽略。
// 不依赖任何第三方库；环境里清除全部 CHALK_* 后按用例注入。

const path = require('path');
const { spawn } = require('child_process');
const readline = require('readline');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SERVER = path.join(ROOT, 'src', 'mcp', 'server.js');

function cleanEnv(extra) {
  const env = Object.assign({}, process.env);
  for (const k of Object.keys(env)) if (k.startsWith('CHALK_')) delete env[k];
  return Object.assign(env, extra || {});
}

class McpStdioClient {
  /**
   * @param {object} opts
   * @param {string} opts.root  CHALK_ROOT（工作区根目录）
   * @param {string[]} [opts.argv]  server 额外参数（如 '--enable-write' / '--legacy-init'）
   * @param {object} [opts.env]   额外环境变量（CHALK_*）
   * @param {function} [opts.onServerRequest] 服务端→客户端请求处理器：返回 result 对象；返回 null 表示故意不回复
   */
  constructor(opts) {
    this.root = opts.root;
    this.argv = opts.argv || [];
    this.env = opts.env || {};
    this.onServerRequest = typeof opts.onServerRequest === 'function' ? opts.onServerRequest : null;
    this.serverRequests = [];
    this.frames = [];
    this.badLines = [];
    this.stderr = '';
    this.pending = new Map();
    this.nextId = 0;
    this.closed = false;
  }

  start() {
    this.child = spawn(process.execPath, [SERVER, ...this.argv], {
      cwd: ROOT,
      env: cleanEnv(Object.assign({ CHALK_ROOT: this.root }, this.env)),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child.stderr.on('data', (d) => { this.stderr += d.toString('utf8'); });
    this.rl = readline.createInterface({ input: this.child.stdout });
    this.rl.on('line', (line) => this._onLine(line));
    this.exitPromise = new Promise((resolve) => {
      this.child.on('exit', (code, signal) => resolve({ code, signal }));
    });
    return this;
  }

  _write(obj) {
    if (this.closed || !this.child || !this.child.stdin.writable) return;
    this.child.stdin.write(JSON.stringify(obj) + '\n');
  }

  _onLine(line) {
    const trimmed = String(line).trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (e) {
      this.badLines.push(trimmed);
      return;
    }
    this.frames.push(msg);
    // 服务端→客户端请求（有 method 且有 id）
    if (msg && typeof msg === 'object' && typeof msg.method === 'string' && msg.id !== undefined) {
      this.serverRequests.push(msg);
      this._answerServerRequest(msg);
      return;
    }
    // 客户端请求的响应
    if (msg && typeof msg === 'object' && msg.id !== undefined && this.pending.has(msg.id)) {
      const p = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      p.resolve(msg);
    }
  }

  async _answerServerRequest(msg) {
    let result = null;
    try {
      if (this.onServerRequest) result = await this.onServerRequest(msg);
      else result = { action: 'decline', content: { decision: 'decline' } };
    } catch (e) {
      this._write({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: String((e && e.message) || e) } });
      return;
    }
    if (result === null || result === undefined) return; // 故意不回复（超时用例）
    if (result && typeof result === 'object' && result.__error) {
      this._write({ jsonrpc: '2.0', id: msg.id, error: result.__error });
      return;
    }
    this._write({ jsonrpc: '2.0', id: msg.id, result });
  }

  request(method, params, options = {}) {
    const id = ++this.nextId;
    const timeoutMs = options.timeoutMs === undefined ? 15000 : options.timeoutMs;
    const frame = { jsonrpc: '2.0', id, method };
    if (params !== undefined) frame.params = params;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`请求超时（${timeoutMs}ms）: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (msg) => { clearTimeout(timer); resolve(msg); },
      });
      this._write(frame);
    });
  }

  notify(method, params) {
    const frame = { jsonrpc: '2.0', method };
    if (params !== undefined) frame.params = params;
    this._write(frame);
  }

  async close() {
    this.closed = true;
    try { this.child.stdin.end(); } catch (e) { /* 忽略 */ }
    const res = await Promise.race([
      this.exitPromise,
      new Promise((resolve) => setTimeout(() => {
        try { this.child.kill(); } catch (e) { /* 忽略 */ }
        resolve({ code: null, signal: 'SIGKILL', timeout: true });
      }, 5000)),
    ]);
    try { this.rl.close(); } catch (e) { /* 忽略 */ }
    return res;
  }
}

module.exports = { McpStdioClient, cleanEnv };
