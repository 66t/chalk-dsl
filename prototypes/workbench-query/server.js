'use strict';

/**
 * R2-8 查询组件原型 · 本地 HTTP 桥（非生产）
 *
 * 边界（docs/spec/CHALK-R2-SUBSET.md §8）：
 *  - 只 require Node 内置模块与 src/host/api.js；不含任何 CHALK 词法/语法/求值/模型代码；
 *  - 不直接读写模型/内容包/存档文件——文件访问与求值全部由 Host API 负责；
 *  - 只绑定 127.0.0.1，只读本目录白名单静态文件，不执行任意命令。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { createHost } = require('../../src/host/api');

const STATIC_DIR = __dirname;
const DEFAULT_ROOT = path.resolve(__dirname, '../..');

// 静态文件白名单：唯一可被读取的本目录文件，天然防路径穿越
const STATIC_FILES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/app.js': 'app.js',
  '/style.css': 'style.css',
};
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const MAX_BODY = 1024 * 1024; // 请求体上限 1MB

function normalizePort(v) {
  const n = Number(v);
  if (v == null || v === '' || !Number.isInteger(n) || n < 0 || n > 65535) return 0;
  return n;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        const err = new Error('请求体过大');
        err.code = 'E_BRIDGE_TOO_LARGE';
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => {
      const err = new Error('读取请求体失败');
      err.code = 'E_BRIDGE_BAD_BODY';
      reject(err);
    });
  });
}

// 只透传白名单入参，并注入桥内会话的 workspaceId
function pick(session, body, keys) {
  const input = { workspaceId: session.workspaceId || undefined };
  for (const k of keys) {
    if (body[k] !== undefined) input[k] = body[k];
  }
  return input;
}

/**
 * 启动桥。
 * @param {{port?:number, rootDir?:string}} options
 * @returns {Promise<{url:string, port:number, rootDir:string, close:()=>Promise<void>}>}
 */
function startBridge(options = {}) {
  const rootDir = path.resolve(options.rootDir || process.env.CHALK_BRIDGE_ROOT || DEFAULT_ROOT);
  const wantPort = normalizePort(options.port != null ? options.port : process.env.CHALK_BRIDGE_PORT);
  // 只读 Host：原型只做查询/读取，不需要写能力
  const host = createHost({ rootDir, allowWrite: false });
  const session = { workspaceId: null };

  // 桥级错误（仅用于非 Host 场景：非法 JSON、未知路径等）
  const bridgeErr = (code, message) => ({ ok: false, kind: 'bridge', code, message, data: {}, phase: 'bridge' });

  const sendJson = (res, status, obj) => {
    const buf = Buffer.from(JSON.stringify(obj), 'utf8');
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': String(buf.length),
      'Cache-Control': 'no-store',
    });
    res.end(buf);
  };

  // Host 方法透传表：直接回 Host 包络，不改写错误码/字段
  const routes = {
    '/api/open': (body) => {
      if (session.workspaceId) {
        try { host.invoke('workspace.close', { workspaceId: session.workspaceId }); } catch (e) { /* 忽略 */ }
        session.workspaceId = null;
      }
      const env = host.invoke('workspace.open', {
        systemPaths: body.systemPaths,
        contentPaths: body.contentPaths == null ? [] : body.contentPaths,
      });
      if (env.ok && env.data && typeof env.data.workspaceId === 'string') {
        session.workspaceId = env.data.workspaceId;
      }
      return env;
    },
    '/api/close': () => {
      const env = host.invoke('workspace.close', { workspaceId: session.workspaceId || undefined });
      if (env.ok) session.workspaceId = null;
      return env;
    },
    '/api/query': (body) => host.invoke('query.run', pick(session, body, ['query', 'limit', 'cursor'])),
    '/api/objects': (body) => (body.name && body.kind
      ? host.invoke('objects.describe', pick(session, body, ['kind', 'name']))
      : host.invoke('objects.list', pick(session, body, ['kinds', 'filter', 'limit', 'cursor']))),
    '/api/table': (body) => host.invoke('table.read', pick(session, body, ['name', 'limit', 'cursor', 'orderBy', 'filter', 'columns'])),
  };

  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;

    // ---- 静态文件（GET） ----
    if (req.method === 'GET') {
      const file = STATIC_FILES[pathname];
      if (!file) return sendJson(res, 404, bridgeErr('E_BRIDGE_NOT_FOUND', `未知路径: ${pathname}`));
      let buf;
      try {
        buf = fs.readFileSync(path.join(STATIC_DIR, file));
      } catch (e) {
        return sendJson(res, 404, bridgeErr('E_BRIDGE_NOT_FOUND', `静态文件缺失: ${file}`));
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Content-Length': String(buf.length),
        'Cache-Control': 'no-store',
      });
      return res.end(buf);
    }

    if (req.method !== 'POST') return sendJson(res, 405, bridgeErr('E_BRIDGE_METHOD', '只支持 GET/POST'));

    // ---- API（POST + JSON） ----
    const handler = routes[pathname];
    if (!handler) return sendJson(res, 404, bridgeErr('E_BRIDGE_NOT_FOUND', `未知路径: ${pathname}`));

    readBody(req).then((raw) => {
      let body;
      try {
        body = raw.trim() ? JSON.parse(raw) : {};
      } catch (e) {
        return sendJson(res, 400, bridgeErr('E_BRIDGE_BAD_JSON', '请求体不是合法 JSON'));
      }
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return sendJson(res, 400, bridgeErr('E_BRIDGE_BAD_JSON', '请求体必须是 JSON 对象'));
      }
      let env;
      try {
        env = handler(body);
      } catch (e) {
        env = bridgeErr('E_BRIDGE_INTERNAL', '桥内部错误');
      }
      return sendJson(res, 200, env);
    }).catch((err) => {
      const status = err && err.code === 'E_BRIDGE_TOO_LARGE' ? 413 : 400;
      sendJson(res, status, bridgeErr((err && err.code) || 'E_BRIDGE_BAD_BODY', (err && err.message) || '读取请求体失败'));
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(wantPort, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        url: `http://127.0.0.1:${port}`,
        port,
        rootDir,
        close: () => new Promise((done) => {
          if (session.workspaceId) {
            try { host.invoke('workspace.close', { workspaceId: session.workspaceId }); } catch (e) { /* 忽略 */ }
            session.workspaceId = null;
          }
          server.close(() => done());
        }),
      });
    });
  });
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = argv[++i];
    else if (a === '--root') out.rootDir = argv[++i];
  }
  return out;
}

if (require.main === module) {
  startBridge(parseArgs(process.argv.slice(2))).then((b) => {
    console.log(`listening on ${b.url}`);
  }).catch((e) => {
    console.error(`bridge start failed: ${e && e.message ? e.message : e}`);
    process.exitCode = 1;
  });
}

module.exports = { startBridge };
