'use strict';

/**
 * CHALK R3-8 Workbench 只读外壳 · 本地 HTTP 服务
 *
 * 依据：docs/spec/CHALK-R3-SUBSET.md §10、docs/HOST-API-V1.md。
 *
 * 边界（硬约束）：
 *  - 后端只做两件事：静态文件（workbench/public/）；POST /api/invoke 透传 Host API v1；
 *  - 白名单外的任何方法（含 command.execute、save.save/load/replay、未知方法）一律 403，
 *    返回 code:'E_WB_READONLY'，且**不**调用 Host；
 *  - Host 以 createHost({ rootDir, allowWrite:false }) 构造，作为第二道防线；
 *  - 仅监听 127.0.0.1；不写任何文件、不写日志文件（只 stdout/stderr）；无第三方依赖。
 *
 * 用法：node workbench/server.js --root <dir> --port <n>
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const { createHost, API_VERSION } = require('../src/host/api.js');

const PUBLIC_DIR = path.resolve(__dirname, 'public');
const HOST_BIND = '127.0.0.1';
const DEFAULT_PORT = 8787;
const MAX_BODY = 1024 * 1024; // 1 MiB

/** 只读白名单（15 个 Host 方法中的 11 个只读/会话方法）；服务端为权威判定点。 */
const READONLY_METHODS = Object.freeze([
  'workspace.validate',
  'workspace.open',
  'workspace.close',
  'workspace.list',
  'objects.list',
  'objects.describe',
  'table.read',
  'query.run',
  'command.dryRun',
  'analyze.explainUnavailable',
  'analyze.impact',
]);
const READONLY_SET = new Set(READONLY_METHODS);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// ---------------------------------------------------------------- helpers

function wbErr(code, message) {
  return {
    ok: false,
    kind: 'error',
    code,
    message,
    phase: 'workbench',
    apiVersion: API_VERSION,
  };
}

function sendJson(res, status, obj) {
  const buf = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(buf.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(buf);
}

function sendText(res, status, text) {
  const buf = Buffer.from(text, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': String(buf.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(buf);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    req.on('data', (c) => {
      if (settled) return;
      size += c.length;
      if (size > MAX_BODY) {
        settled = true;
        const err = new Error('请求体过大');
        err.code = 'E_WB_TOO_LARGE';
        reject(err);
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', () => {
      if (settled) return;
      settled = true;
      const err = new Error('读取请求体失败');
      err.code = 'E_ARG_TYPE';
      reject(err);
    });
  });
}

/**
 * 把请求 URL 路径解析为 workbench/public 下的静态文件。
 * 拒绝：非法编码、NUL、反斜杠、盘符/协议冒号、任何 `..` 段（含 %2e%2e 解码后）、
 *       以及解析结果落出 public 目录（纵深防御）。目录不列举（404）。
 */
function resolveStaticPath(rawUrl) {
  const rawPath = String(rawUrl == null ? '/' : rawUrl).split('#')[0].split('?')[0];
  if (rawPath === '' || rawPath[0] !== '/') return { status: 403, error: '非法请求路径' };
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch (e) {
    return { status: 400, error: 'URL 编码非法' };
  }
  if (decoded.indexOf('\0') !== -1) return { status: 400, error: '非法路径' };
  if (decoded.indexOf('\\') !== -1) return { status: 403, error: '路径穿越被拒绝' };
  if (decoded.indexOf(':') !== -1) return { status: 403, error: '不接受绝对路径' };
  for (const seg of decoded.split('/')) {
    if (seg === '..') return { status: 403, error: '路径穿越被拒绝' };
  }
  // 原始路径里出现任何大小写的 %2e%2e 同样拒绝（即使解码结果落在合法段内）
  if (/%2e%2e/i.test(rawPath)) return { status: 403, error: '路径穿越被拒绝' };

  const rel = decoded === '/' || decoded === '' ? '/index.html' : decoded;
  const abs = path.resolve(PUBLIC_DIR, '.' + rel);
  if (abs !== PUBLIC_DIR && !abs.startsWith(PUBLIC_DIR + path.sep)) {
    return { status: 403, error: '路径穿越被拒绝' };
  }
  const ext = path.extname(abs).toLowerCase();
  if (!MIME[ext]) return { status: 404, error: '未知静态资源' };
  let st;
  try {
    st = fs.statSync(abs);
  } catch (e) {
    return { status: 404, error: '静态文件不存在' };
  }
  if (!st.isFile()) return { status: 404, error: '静态文件不存在' }; // 不列举目录
  return { abs, ext };
}

/** 同源校验：浏览器带 Origin 时必须与 Host 头一致且为本机地址；缺 Origin 视为本机非浏览器客户端。 */
function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (origin == null) return true;
  if (origin === 'null') return false;
  let o;
  try {
    o = new URL(origin);
  } catch (e) {
    return false;
  }
  if (o.protocol !== 'http:') return false;
  const hostHeader = req.headers.host || '';
  if (!hostHeader || o.host !== hostHeader) return false;
  return o.hostname === '127.0.0.1' || o.hostname === 'localhost';
}

function normalizePort(value) {
  if (value == null || value === '') return DEFAULT_PORT;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 65535) {
    throw new Error(`端口非法: ${value}（需为 0..65535 的整数）`);
  }
  return n;
}

// ---------------------------------------------------------------- server

/**
 * 启动 Workbench 只读服务。
 * @param {{root?:string, rootDir?:string, port?:number|string}} options
 *        root/rootDir：Host 工作区沙箱根（默认 process.cwd()）；port：缺省 8787，0 表示临时端口
 * @returns {Promise<{server:object, port:number, url:string, root:string, host:object,
 *                    readonlyMethods:string[], close:()=>Promise<void>}>}
 */
function createWorkbenchServer(options = {}) {
  const rootDir = path.resolve(options.root != null ? options.root
    : (options.rootDir != null ? options.rootDir : process.cwd()));
  let wantPort;
  try {
    wantPort = normalizePort(options.port);
  } catch (e) {
    return Promise.reject(e);
  }
  let rootStat = null;
  try {
    rootStat = fs.statSync(rootDir);
  } catch (e) {
    return Promise.reject(new Error(`工作区根目录不存在: ${rootDir}`));
  }
  if (!rootStat.isDirectory()) {
    return Promise.reject(new Error(`工作区根不是目录: ${rootDir}`));
  }

  // 第二道防线：只读 Host（写方法在 Host 侧也会被 E_PERMISSION_DENIED 拒绝）
  const host = createHost({ rootDir, allowWrite: false });

  async function handleInvoke(req, res) {
    if (!isSameOrigin(req)) {
      return sendJson(res, 403, wbErr('E_WB_CROSS_ORIGIN', '拒绝跨源请求（仅同源可用）'));
    }
    let raw;
    try {
      raw = await readBody(req);
    } catch (e) {
      const tooLarge = e && e.code === 'E_WB_TOO_LARGE';
      return sendJson(res, tooLarge ? 413 : 400,
        wbErr(tooLarge ? 'E_WB_TOO_LARGE' : 'E_ARG_TYPE', (e && e.message) || '读取请求体失败'));
    }
    let body;
    try {
      body = raw.trim() === '' ? null : JSON.parse(raw);
    } catch (e) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '请求体不是合法 JSON'));
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '请求体必须是 JSON 对象 { method, input }'));
    }
    const method = body.method;
    if (method == null || method === '') {
      return sendJson(res, 400, wbErr('E_ARG_MISSING', '缺少 method'));
    }
    if (typeof method !== 'string') {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', 'method 必须是字符串'));
    }
    const input = body.input == null ? {} : body.input;
    if (typeof input !== 'object' || Array.isArray(input)) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', 'input 必须是对象'));
    }

    // 白名单判定在调用 Host 之前：不在白名单内的方法绝不会触达 Host
    if (!READONLY_SET.has(method)) {
      return sendJson(res, 403, wbErr('E_WB_READONLY',
        `只读模式拒绝方法: ${method}（Workbench 只允许只读 Host 方法）`));
    }

    let env;
    try {
      env = host.invoke(method, input);
    } catch (e) {
      return sendJson(res, 500, wbErr('E_WB_INTERNAL', '调用 Host 时发生内部错误'));
    }
    if (!env || typeof env !== 'object') {
      return sendJson(res, 500, wbErr('E_WB_INTERNAL', 'Host 未返回信封'));
    }
    // 允许的方法：原样回传 Host 信封（不改写字段/错误码）
    return sendJson(res, 200, env);
  }

  const server = http.createServer((req, res) => {
    let pathname;
    try {
      pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    } catch (e) {
      return sendText(res, 400, '非法请求路径');
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      const resolved = resolveStaticPath(req.url);
      if (resolved.error) {
        return sendText(res, resolved.status, resolved.error);
      }
      let buf;
      try {
        buf = fs.readFileSync(resolved.abs);
      } catch (e) {
        return sendText(res, 404, '静态文件不存在');
      }
      res.writeHead(200, {
        'Content-Type': MIME[resolved.ext] || 'application/octet-stream',
        'Content-Length': String(buf.length),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(req.method === 'HEAD' ? undefined : buf);
    }

    if (req.method === 'POST' && pathname === '/api/invoke') {
      return handleInvoke(req, res).catch(() => {
        try {
          sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误'));
        } catch (e) { /* 响应已发出 */ }
      });
    }

    if (req.method === 'POST') {
      return sendJson(res, 404, wbErr('E_WB_NOT_FOUND', `未知路径: ${pathname}`));
    }
    return sendJson(res, 405, wbErr('E_WB_METHOD', '只支持 GET/HEAD/POST'));
  });

  return new Promise((resolve, reject) => {
    const onError = (err) => reject(err);
    server.once('error', onError);
    server.listen(wantPort, HOST_BIND, () => {
      server.removeListener('error', onError);
      const port = server.address().port;
      const url = `http://${HOST_BIND}:${port}`;
      resolve({
        server,
        port,
        url,
        root: rootDir,
        host,
        readonlyMethods: READONLY_METHODS.slice(),
        close: () => new Promise((done) => {
          // 关闭残留的内存工作区（只动内存会话，不写盘）
          try {
            for (const id of Array.from(host.workspaces.keys())) {
              try { host.invoke('workspace.close', { workspaceId: id }); } catch (e) { /* ignore */ }
            }
          } catch (e) { /* ignore */ }
          server.close(() => done());
          if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        }),
      });
    });
  });
}

// ---------------------------------------------------------------- CLI

const USAGE = `用法: node workbench/server.js [--root <dir>] [--port <n>]
  --root <dir>   Host 工作区沙箱根目录（缺省为当前目录）
  --port <n>     监听端口（缺省 ${DEFAULT_PORT}；0 表示临时端口）
仅监听 ${HOST_BIND}；只读模式。
`;

function parsePortArg(value) {
  if (value == null || value === '') throw new Error('--port 需要端口号');
  if (!/^\d+$/.test(String(value))) throw new Error(`端口非法: ${value}`);
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 65535) throw new Error(`端口非法: ${value}`);
  return n;
}

function parseArgv(argv) {
  const out = { root: process.cwd(), port: DEFAULT_PORT, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') {
      const v = argv[++i];
      if (v == null || v === '') throw new Error('--root 需要目录参数');
      out.root = path.resolve(v);
    } else if (a.startsWith('--root=')) {
      out.root = path.resolve(a.slice('--root='.length));
    } else if (a === '--port') {
      out.port = parsePortArg(argv[++i]);
    } else if (a.startsWith('--port=')) {
      out.port = parsePortArg(a.slice('--port='.length));
    } else if (a === '--help' || a === '-h') {
      out.help = true;
    } else {
      throw new Error(`未知参数: ${a}`);
    }
  }
  return out;
}

if (require.main === module) {
  let args;
  try {
    args = parseArgv(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`${e.message}\n${USAGE}`);
    process.exit(2);
  }
  if (args.help) {
    process.stdout.write(USAGE);
    process.exit(0);
  }
  createWorkbenchServer({ root: args.root, port: args.port }).then((wb) => {
    process.stdout.write(`CHALK Workbench 只读服务已启动: ${wb.url}\n`);
    process.stdout.write(`工作区根目录: ${wb.root}\n`);
    const shutdown = () => {
      wb.close().then(() => process.exit(0), () => process.exit(1));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((e) => {
    process.stderr.write(`启动失败: ${e && e.message ? e.message : e}\n`);
    process.exit(1);
  });
}

module.exports = {
  createWorkbenchServer,
  READONLY_METHODS,
  DEFAULT_PORT,
  PUBLIC_DIR,
};
