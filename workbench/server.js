'use strict';

/**
 * CHALK Workbench · 本地 HTTP 服务（规则书工作台应用层：工程 / 对局会话 / 历史）
 *
 * 依据：docs/spec/CHALK-R3-SUBSET.md §10、CHALK-R4-SUBSET.md §8、docs/HOST-API-V1.md、
 *       ADR-0029（D-DEL-2：结构编辑写入 .chalk 源文件，数据写入只走 COMMAND）。
 *
 * 边界（硬约束）：
 *  - 静态文件（workbench/public/）；POST /api/invoke 原样透传 Host API v1；
 *    GET /api/mode 模式自描述（当前模式与白名单）；
 *    /api/source* 结构编辑（只作用于工作区根内既有 `.chalk` 源文件：GET 读取、POST validate 语言层校验不落盘、
 *    POST save 校验通过后原子写回；0 新 Host 方法、0 新错误码，写盘不经过 Host）；
 *  - 应用层端点（只搬运 Host 方法，不改写规则语义）：
 *      GET  /api/projects        内置示例（examples-v0.4）+ 自建规则书（projects/）+ 最近打开
 *      POST /api/project/open    以 Host workspace.validate/open 打开工程，并在写模式下为初始局面存快照（save.save）
 *      POST /api/project/new     新建规则书目录与最小模板（仅写模式）
 *      POST /api/session/execute 以 Host command.execute 执行动作（写前确认），成功一步 = 一条历史并自动存快照
 *      POST /api/session/goto    以 Host save.load 退回某一步（写前确认），之后的历史与快照被移除
 *      POST /api/session/replay  以 Host save.replay 重放校验某一步
 *      GET  /api/session         当前会话（工程 / 步 / 当前步 / revision）
 *    应用数据（历史快照、最近打开）位于工作区根 `.chalk-workbench/`，由 .gitignore 忽略；
 *  - 只读/写模式：READONLY_METHODS 17 个只读/会话方法；WRITE_METHODS 4 个写方法
 *    （command.execute / save.save / save.load / save.migrate）只在写模式放行；
 *  - 白名单外的任何方法（含写方法在只读模式下、未知方法）一律 403 E_WB_READONLY，且**不**调用 Host；
 *  - 写模式（CLI 缺省即写模式；嵌入默认只读，可用 --readonly / createWorkbenchServer({enableWrite:true}) 切换）：
 *    /api/invoke 的写方法要求 input.confirm === true；应用层写入端点同样要求 body.confirm === true，
 *    否则 403 E_WB_CONFIRM_REQUIRED；confirm 在转发 Host 前剥离；Host 以 allowWrite:true 构造；
 *  - 结构编辑（/api/source/save）同样只在写模式可用且要求 confirm === true；先经语言层校验
 *    （src/core/loader.js loadModel，当前语言版本），校验失败不落盘；只允许 `.chalk`、仅工作区根内既有文件、
 *    路径做词法 + realpath 双重越界校验；数据写入仍只经 Host `command.execute` 等写方法，不经此端点；
 *  - 只读模式 Host 以 allowWrite:false 构造，作为第二道防线；
 *  - 仅监听 127.0.0.1；不写日志文件（只 stdout/stderr）；无第三方依赖。
 *
 * 用法：node workbench/server.js --root <dir> --port <n> [--readonly] [--schema-version <n>]
 *       --schema-version 透传 Host 当前系统契约版本（缺省 1），用于迁移链路联调/演示。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { createHost, API_VERSION, loadVisibilityPolicyFile } = require('../src/host/api.js');
const { loadModel, modelSummary } = require('../src/core/loader.js');
const projectsLib = require('../src/app/projects.js');

const PUBLIC_DIR = path.resolve(__dirname, 'public');
const MANUAL_ABS = path.resolve(__dirname, '..', 'docs', 'manual', 'workbench.html');
const HOST_BIND = '127.0.0.1';
const DEFAULT_PORT = 8787;
const MAX_BODY = 1024 * 1024; // 1 MiB
const MAX_SOURCE_BYTES = 256 * 1024; // 结构编辑：单个 .chalk 源文件上限 256 KiB

/**
 * 只读白名单（17 个只读/会话 Host 方法）；服务端为权威判定点。
 * R3 11 个 + R4 追加 workspace.source / save.list / save.inspect / save.verify / analyze.prove /
 * save.replay（只读重放，R4 §4.2/§8.2；规范回写见 CHALK-R4-SUBSET.md §8.1）。
 */
const READONLY_METHODS = Object.freeze([
  'workspace.validate',
  'workspace.open',
  'workspace.close',
  'workspace.list',
  'workspace.source',
  'objects.list',
  'objects.describe',
  'table.read',
  'query.run',
  'command.dryRun',
  'analyze.explainUnavailable',
  'analyze.impact',
  'analyze.prove',
  'save.list',
  'save.inspect',
  'save.verify',
  'save.replay',
]);
const READONLY_SET = new Set(READONLY_METHODS);

/** 写方法白名单（仅写模式启用；HTTP 层须 input.confirm === true）。 */
const WRITE_METHODS = Object.freeze([
  'command.execute',
  'save.save',
  'save.load',
  'save.migrate',
]);
const WRITE_SET = new Set(WRITE_METHODS);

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
        err.code = 'E_WB_LIMIT';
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

/** 同源校验的统一拒绝逻辑：跨源时写 403 E_WB_CROSS_ORIGIN 并返回 true。 */
function rejectCrossOrigin(req, res) {
  if (isSameOrigin(req)) return false;
  sendJson(res, 403, wbErr('E_WB_CROSS_ORIGIN', '拒绝跨源请求（仅同源可用）'));
  return true;
}

function normalizePort(value) {
  if (value == null || value === '') return DEFAULT_PORT;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 65535) {
    throw new Error(`端口非法: ${value}（需为 0..65535 的整数）`);
  }
  return n;
}

// ---------------------------------------------------------------- 结构编辑（.chalk 源文件）

function isInsideDir(root, abs) {
  const rel = path.relative(root, abs);
  return rel !== '' && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

function sha256Hex(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

/**
 * 解析结构编辑目标：仅工作区根内已存在的 `.chalk` 源文件。
 * 返回 { abs, rel, realRoot } 或 { status, code, message }。
 */
function resolveChalkSourcePath(rootDir, rawRel) {
  if (typeof rawRel !== 'string' || rawRel.trim() === '') {
    return { status: 400, code: 'E_ARG_MISSING', message: '缺少源文件路径 path' };
  }
  const p = rawRel.trim();
  if (p.indexOf('\0') !== -1 || p.indexOf('\\') !== -1 || p.indexOf(':') !== -1) {
    return { status: 403, code: 'E_WB_PATH', message: '源文件路径非法' };
  }
  if (p[0] === '/') return { status: 403, code: 'E_WB_PATH', message: '只接受工作区内的相对路径' };
  for (const seg of p.split('/')) {
    if (seg === '' || seg === '.' || seg === '..') {
      return { status: 403, code: 'E_WB_PATH', message: '路径穿越被拒绝' };
    }
  }
  if (!/\.chalk$/.test(p)) return { status: 403, code: 'E_WB_PATH', message: '结构编辑只允许 .chalk 源文件' };
  let realRoot;
  try { realRoot = fs.realpathSync(rootDir); } catch (e) {
    return { status: 500, code: 'E_WB_INTERNAL', message: '工作区根不可访问' };
  }
  const lex = path.resolve(realRoot, p);
  if (!isInsideDir(realRoot, lex)) return { status: 403, code: 'E_WB_PATH', message: '路径越出工作区' };
  let realFile;
  try { realFile = fs.realpathSync(lex); } catch (e) {
    return { status: 404, code: 'E_WB_PATH', message: '源文件不存在' };
  }
  if (!isInsideDir(realRoot, realFile)) return { status: 403, code: 'E_WB_PATH', message: '路径越出工作区' };
  if (!/\.chalk$/.test(realFile)) return { status: 403, code: 'E_WB_PATH', message: '结构编辑只允许 .chalk 源文件' };
  let st;
  try { st = fs.statSync(realFile); } catch (e) {
    return { status: 404, code: 'E_WB_PATH', message: '源文件不存在' };
  }
  if (!st.isFile()) return { status: 403, code: 'E_WB_PATH', message: '不是文件' };
  const rel = path.relative(realRoot, realFile).split(path.sep).join('/');
  return { abs: realFile, rel, realRoot };
}

function validationFailure(code, message, extra) {
  const diag = {
    severity: 'error', code: code || 'E_PARSE_EXPECTED', message: message || '校验失败',
    file: null, line: null, col: null, related: [], phase: 'load',
  };
  if (extra && typeof extra === 'object') {
    if (extra.file != null) diag.file = extra.file;
    if (extra.line != null) diag.line = extra.line;
    if (extra.col != null) diag.col = extra.col;
    if (extra.phase) diag.phase = extra.phase;
    if (Array.isArray(extra.related)) diag.related = extra.related;
  }
  return {
    ok: false, valid: false, code: code || 'E_PARSE_EXPECTED', message: message || '校验失败',
    diagnostics: [diag], summary: null,
  };
}

/**
 * 语言层校验候选 `.chalk` 源码（不落盘）：以候选源码替换目标文件，其余模块按工作区根读取。
 * 使用当前语言版本（与 Host 同一进程级单一来源），与 `workspace.validate` 同口径的装载/分析路径。
 */
function validateChalkSource(realRoot, rel, source) {
  const targetAbs = path.resolve(realRoot, rel);
  const resolver = (spec) => {
    if (typeof spec !== 'string' || spec === '' || spec.indexOf('\0') !== -1
      || spec.indexOf('\\') !== -1 || spec.indexOf(':') !== -1) {
      throw Object.assign(new Error('源文件路径非法'), { code: 'E_WB_PATH' });
    }
    const lex = path.resolve(realRoot, spec);
    if (!isInsideDir(realRoot, lex)) {
      throw Object.assign(new Error('路径越出工作区'), { code: 'E_HOST_PATH_OUTSIDE_WORKSPACE' });
    }
    let real;
    try { real = fs.realpathSync(lex); } catch (e) {
      throw Object.assign(new Error(`文件不存在: ${spec}`), { code: 'E_ARG_MISSING' });
    }
    if (!isInsideDir(realRoot, real)) {
      throw Object.assign(new Error('路径越出工作区'), { code: 'E_HOST_PATH_OUTSIDE_WORKSPACE' });
    }
    const rrel = path.relative(realRoot, real).split(path.sep).join('/');
    if (real === targetAbs) return { rel, source };
    return { rel: rrel, source: fs.readFileSync(real, 'utf8') };
  };
  try {
    const model = loadModel({
      systemSource: source, systemFile: rel, contentSource: null, resolver,
    });
    return { ok: true, valid: true, code: null, message: null, diagnostics: [], summary: modelSummary(model) };
  } catch (e) {
    if (e && typeof e.code === 'string' && /^E_[A-Z0-9_]+$/.test(e.code)) {
      return validationFailure(e.code, e.message || '校验失败', {
        file: e.file == null ? rel : e.file, line: e.line, col: e.col, phase: e.phase, related: e.related,
      });
    }
    return validationFailure('E_WB_INTERNAL', '校验过程发生内部错误', { file: rel });
  }
}

/** 原子写回 `.chalk`：同目录临时文件 + rename（不创建新文件，仅覆盖既有源文件）。 */
function writeChalkSourceAtomic(abs, source) {
  const dir = path.dirname(abs);
  const tmp = path.join(dir, `.${path.basename(abs)}.wb-tmp-${process.pid}-${Date.now()}`);
  try {
    fs.writeFileSync(tmp, source, 'utf8');
    fs.renameSync(tmp, abs);
  } catch (e) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
    throw e;
  }
}

// ---------------------------------------------------------------- server

/**
 * 启动 Workbench 只读服务。
 * @param {{root?:string, rootDir?:string, port?:number|string, enableWrite?:boolean,
 *          schemaVersion?:number}} options
 *        root/rootDir：Host 工作区沙箱根（默认 process.cwd()）；port：缺省 8787，0 表示临时端口；
 *        enableWrite：true 时开启写模式（Host allowWrite:true + WRITE_METHODS 需 confirm:true）；
 *        schemaVersion：可选，透传 Host 当前系统契约版本（>=1 安全整数；缺省沿用 Host 默认 1）
 * @returns {Promise<{server:object, port:number, url:string, root:string, host:object,
 *                    readonlyMethods:string[], writeMethods:string[], enableWrite:boolean,
 *                    close:()=>Promise<void>}>}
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

  const enableWrite = options.enableWrite === true;
  const hostOpts = { rootDir, allowWrite: enableWrite };
  if (options.schemaVersion != null) {
    if (!Number.isSafeInteger(options.schemaVersion) || options.schemaVersion < 1) {
      return Promise.reject(new Error(`schemaVersion 非法: ${options.schemaVersion}（需为 >=1 的安全整数）`));
    }
    hostOpts.schemaVersion = options.schemaVersion;
  }
  // R5-2/RM-55：语言版本（0.4 默认 / 0.1 回退需显式；显式 lang > 环境变量 CHALK_LANG > 0.4）
  if (options.lang != null) {
    const langId = String(options.lang);
    if (!SUPPORTED_LANGS.includes(langId)) {
      return Promise.reject(new Error(`不支持的语言版本: ${langId}（可选 ${SUPPORTED_LANGS.join(' / ')}）`));
    }
    hostOpts.lang = langId;
  }
  const envLang = (process.env.CHALK_LANG && process.env.CHALK_LANG.trim()) || '0.4';
  const effectiveLang = options.lang != null ? String(options.lang) : envLang;
  // R5/RM-51 + R5-2/RM-55：可见性策略 + 固定视角（进程级锁定；逐请求不可覆盖，Host 侧拒绝不同 viewer）
  // 非 0.4：visibility 与 viewer 必须成对；0.4：viewer 可单独作 VISIBLE WHEN 的 VIEWER actor
  if (options.visibility != null) {
    if (options.viewer == null) {
      return Promise.reject(new Error('visibility 需要同时提供 viewer（"*" 表示裁判视角）'));
    }
    let policy = options.visibility;
    if (typeof policy === 'string') {
      try {
        policy = loadVisibilityPolicyFile(rootDir, policy);
      } catch (e) {
        return Promise.reject(new Error(`visibility ${e.message}`));
      }
    }
    hostOpts.visibility = policy;
    hostOpts.viewer = options.viewer;
  } else if (options.viewer != null) {
    if (effectiveLang !== '0.4') {
      return Promise.reject(new Error('viewer 需要同时提供 visibility 策略（或使用 lang 0.4 将 viewer 作 VISIBLE WHEN 的 VIEWER）'));
    }
    hostOpts.viewer = options.viewer;
  }
  // 第二道防线：只读模式 Host 以 allowWrite:false 构造（写方法在 Host 侧也会被 E_PERMISSION_DENIED 拒绝）
  let host;
  try {
    host = createHost(hostOpts);
  } catch (e) {
    return Promise.reject(e);
  }

  // ------------------------------------------------------------ 应用层：规则工程 / 对局会话 / 历史
  // 产品对象只有三个：工程（规则书）、对局（当前局面 + 步骤）、历史（快照）。
  // 这一层只搬运 Host 的只读/写方法并把结果记成「步」；不改写规则语义，也不新增 Host 方法。
  let session = null; // { project, workspaceId, revision, steps:[...], currentStep }
  let recentMemory = []; // 只读模式不落盘，仅在内存记住本次会话打开过的工程
  let appSeq = 0;

  function appRequestId(prefix) {
    appSeq += 1;
    return `wb-${prefix}-${process.pid}-${Date.now()}-${appSeq}`;
  }

  /** 读 JSON 请求体；失败时已写出响应并返回 null。 */
  async function readJsonBody(req, res) {
    let raw;
    try {
      raw = await readBody(req);
    } catch (e) {
      const tooLarge = e && e.code === 'E_WB_LIMIT';
      sendJson(res, tooLarge ? 413 : 400,
        wbErr(tooLarge ? 'E_WB_LIMIT' : 'E_ARG_TYPE', (e && e.message) || '读取请求体失败'));
      return null;
    }
    if (raw.trim() === '') return {};
    let body;
    try {
      body = JSON.parse(raw);
    } catch (e) {
      sendJson(res, 400, wbErr('E_ARG_TYPE', '请求体不是合法 JSON'));
      return null;
    }
    if (body === null) return {};
    if (typeof body !== 'object' || Array.isArray(body)) {
      sendJson(res, 400, wbErr('E_ARG_TYPE', '请求体必须是 JSON 对象'));
      return null;
    }
    return body;
  }

  /** Host 失败信封 → 应用层失败响应（保留 message/kind/data/diagnostics，不泄漏额外字段）。 */
  function appFailFromEnv(res, status, env, extra) {
    const out = {
      ok: false,
      kind: (env && env.kind) || 'error',
      code: (env && env.code) || null,
      message: (env && env.message) || null,
      data: (env && env.data) || {},
      revision: env && env.revision != null ? env.revision : 0,
      diagnostics: (env && Array.isArray(env.diagnostics)) ? env.diagnostics : [],
      citations: (env && Array.isArray(env.citations)) ? env.citations : [],
      apiVersion: API_VERSION,
    };
    if (extra && typeof extra === 'object') Object.assign(out, extra);
    return sendJson(res, status, out);
  }

  async function handleProjectsGet(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    const examples = projectsLib.listExamples(rootDir);
    const userProjects = projectsLib.listUserProjects(rootDir);
    const recent = enableWrite ? projectsLib.listRecent(rootDir) : recentMemory;
    return sendJson(res, 200, {
      ok: true, write: enableWrite, examples, projects: userProjects, recent, apiVersion: API_VERSION,
    });
  }

  async function handleProjectOpen(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    const body = await readJsonBody(req, res);
    if (body == null) return;
    const desc = projectsLib.resolveProject(rootDir, body.id);
    if (desc.error) {
      return sendJson(res, 400, {
        ok: false, stage: 'resolve', code: 'E_WB_PATH', message: desc.error, diagnostics: [], apiVersion: API_VERSION,
      });
    }
    const input = { systemPaths: [desc.system] };
    if (desc.content) input.contentPaths = [desc.content];
    const v = host.invoke('workspace.validate', input);
    if (!v.ok) {
      return sendJson(res, 422, {
        ok: false, stage: 'validate', code: v.code || null, message: v.message || '规则书未通过校验',
        diagnostics: Array.isArray(v.diagnostics) ? v.diagnostics : [], apiVersion: API_VERSION,
      });
    }
    if (session && session.workspaceId) {
      try { host.invoke('workspace.close', { workspaceId: session.workspaceId }); } catch (e) { /* ignore */ }
      session = null;
    }
    const o = host.invoke('workspace.open', input);
    if (!o.ok) return appFailFromEnv(res, 422, o, { stage: 'open' });
    const wsId = o.data.workspaceId;
    const revision = o.revision != null ? o.revision : 0;
    const steps = [{
      step: 0, command: null, args: null, operation: null, revision,
      diff: [], rngDraws: [], snapshot: null,
    }];
    if (enableWrite) {
      projectsLib.resetHistory(rootDir, desc.id);
      const snapRel = projectsLib.stepSnapshotRel(desc.id, 0);
      const sv = host.invoke('save.save', {
        workspaceId: wsId, savePath: snapRel, expectedRevision: revision, requestId: appRequestId('init'),
      });
      if (sv.ok) steps[0].snapshot = snapRel;
    }
    const project = {
      id: desc.id, name: desc.name, description: desc.description || '',
      system: desc.system, content: desc.content,
      language: (o.data.system && o.data.system.languageVersion) || null,
    };
    session = { project, workspaceId: wsId, revision, steps, currentStep: 0 };
    if (enableWrite) {
      projectsLib.rememberRecent(rootDir, desc);
    } else {
      recentMemory = [{ id: desc.id, name: desc.name, system: desc.system, openedAt: new Date().toISOString() }]
        .concat(recentMemory.filter((r) => r.id !== desc.id)).slice(0, 8);
    }
    return sendJson(res, 200, {
      ok: true,
      data: {
        project, workspaceId: wsId, revision, steps, currentStep: 0, write: enableWrite,
        system: o.data.system || null, contentPack: o.data.contentPack || null,
      },
      apiVersion: API_VERSION,
    });
  }

  async function handleProjectNew(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    const body = await readJsonBody(req, res);
    if (body == null) return;
    if (!enableWrite) {
      return sendJson(res, 403, wbErr('E_WB_READONLY', '只读模式不能新建规则书'));
    }
    const created = projectsLib.createProject(rootDir, body.name);
    if (created.error) {
      return sendJson(res, 400, { ok: false, code: 'E_WB_PATH', message: created.error, apiVersion: API_VERSION });
    }
    return sendJson(res, 200, {
      ok: true,
      data: { project: { id: created.id, name: created.name, system: created.system, content: created.content } },
      apiVersion: API_VERSION,
    });
  }

  async function handleSessionExecute(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    const body = await readJsonBody(req, res);
    if (body == null) return;
    if (!enableWrite) return sendJson(res, 403, wbErr('E_WB_READONLY', '只读模式不能执行动作'));
    if (body.confirm !== true) return sendJson(res, 403, wbErr('E_WB_CONFIRM_REQUIRED', '执行动作需要确认'));
    if (!session) return sendJson(res, 400, wbErr('E_ARG_MISSING', '尚未打开规则书'));
    if (typeof body.command !== 'string' || body.command === '') {
      return sendJson(res, 400, wbErr('E_ARG_MISSING', '缺少动作名 command'));
    }
    const args = (body.args && typeof body.args === 'object' && !Array.isArray(body.args)) ? body.args : {};
    const env = host.invoke('command.execute', {
      workspaceId: session.workspaceId, command: body.command, args,
      expectedRevision: session.revision, requestId: appRequestId('cmd'),
    });
    if (!env.ok) return appFailFromEnv(res, 200, env);
    const result = (env.data && env.data.result) || {};
    session.revision = env.revision != null ? env.revision : session.revision;
    session.steps = session.steps.slice(0, session.currentStep + 1);
    const stepIdx = session.steps.length;
    projectsLib.removeSnapshotsFrom(rootDir, session.project.id, stepIdx);
    const step = {
      step: stepIdx,
      command: body.command,
      args,
      operation: result.operation || null,
      revisionBefore: result.revisionBefore == null ? null : result.revisionBefore,
      revisionAfter: result.revisionAfter == null ? null : result.revisionAfter,
      revision: session.revision,
      diff: Array.isArray(result.diff) ? result.diff : [],
      rngDraws: Array.isArray(result.rngDraws) ? result.rngDraws : [],
      snapshot: null,
    };
    const snapRel = projectsLib.stepSnapshotRel(session.project.id, stepIdx);
    const sv = host.invoke('save.save', {
      workspaceId: session.workspaceId, savePath: snapRel,
      expectedRevision: session.revision, requestId: appRequestId('snap'),
    });
    if (sv.ok) step.snapshot = snapRel;
    session.steps.push(step);
    session.currentStep = stepIdx;
    return sendJson(res, 200, {
      ok: true,
      data: { step, steps: session.steps, currentStep: stepIdx, revision: session.revision },
      apiVersion: API_VERSION,
    });
  }

  async function handleSessionGoto(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    const body = await readJsonBody(req, res);
    if (body == null) return;
    if (!enableWrite) return sendJson(res, 403, wbErr('E_WB_READONLY', '只读模式不能退回步骤'));
    if (body.confirm !== true) return sendJson(res, 403, wbErr('E_WB_CONFIRM_REQUIRED', '退回步骤需要确认'));
    if (!session) return sendJson(res, 400, wbErr('E_ARG_MISSING', '尚未打开规则书'));
    const stepNo = Number(body.step);
    if (!Number.isInteger(stepNo) || stepNo < 0 || stepNo >= session.steps.length) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '步骤不存在'));
    }
    const target = session.steps[stepNo];
    if (!target || target.step !== stepNo) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '步骤不存在'));
    }
    if (!target.snapshot) {
      return sendJson(res, 200, { ok: false, code: null, message: '这一步没有可退回的记录', apiVersion: API_VERSION });
    }
    const env = host.invoke('save.load', {
      workspaceId: session.workspaceId, savePath: target.snapshot,
      expectedRevision: session.revision, requestId: appRequestId('goto'),
    });
    if (!env.ok) return appFailFromEnv(res, 200, env);
    session.revision = env.revision != null ? env.revision : session.revision;
    session.steps = session.steps.slice(0, stepNo + 1);
    session.currentStep = stepNo;
    projectsLib.removeSnapshotsFrom(rootDir, session.project.id, stepNo + 1);
    return sendJson(res, 200, {
      ok: true,
      data: { steps: session.steps, currentStep: stepNo, revision: session.revision },
      apiVersion: API_VERSION,
    });
  }

  async function handleSessionReplay(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    const body = await readJsonBody(req, res);
    if (body == null) return;
    if (!session) return sendJson(res, 400, wbErr('E_ARG_MISSING', '尚未打开规则书'));
    const stepNo = Number(body.step);
    if (!Number.isInteger(stepNo) || stepNo < 0 || stepNo >= session.steps.length) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '步骤不存在'));
    }
    const target = session.steps[stepNo];
    if (!target || !target.snapshot) {
      return sendJson(res, 200, { ok: false, code: null, message: '这一步没有可重放的记录', apiVersion: API_VERSION });
    }
    const env = host.invoke('save.replay', { workspaceId: session.workspaceId, savePath: target.snapshot });
    return sendJson(res, 200, env);
  }

  async function handleSessionGet(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    if (!session) return sendJson(res, 200, { ok: true, data: null, apiVersion: API_VERSION });
    return sendJson(res, 200, {
      ok: true,
      data: {
        project: session.project, workspaceId: session.workspaceId, revision: session.revision,
        steps: session.steps, currentStep: session.currentStep, write: enableWrite,
      },
      apiVersion: API_VERSION,
    });
  }

  async function handleInvoke(req, res) {
    if (rejectCrossOrigin(req, res)) return;
    let raw;
    try {
      raw = await readBody(req);
    } catch (e) {
      const tooLarge = e && e.code === 'E_WB_LIMIT';
      return sendJson(res, tooLarge ? 413 : 400,
        wbErr(tooLarge ? 'E_WB_LIMIT' : 'E_ARG_TYPE', (e && e.message) || '读取请求体失败'));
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
    const isWrite = WRITE_SET.has(method);
    if (!isWrite && !READONLY_SET.has(method)) {
      return sendJson(res, 403, wbErr('E_WB_READONLY',
        `Workbench 拒绝方法: ${method}（不在允许的白名单内）`));
    }
    let forwarded = input;
    if (isWrite) {
      if (!enableWrite) {
        return sendJson(res, 403, wbErr('E_WB_READONLY',
          `只读模式拒绝写方法: ${method}（使用 --enable-write 开启写模式）`));
      }
      if (input.confirm !== true) {
        return sendJson(res, 403, wbErr('E_WB_CONFIRM_REQUIRED',
          `写方法 ${method} 需要 HTTP 层确认：input.confirm === true`));
      }
      // 剥离 confirm 后再转发 Host（Host 仍校验 expectedRevision/requestId 等）
      forwarded = Object.assign({}, input);
      delete forwarded.confirm;
    }

    let env;
    try {
      env = host.invoke(method, forwarded);
    } catch (e) {
      return sendJson(res, 500, wbErr('E_WB_INTERNAL', '调用 Host 时发生内部错误'));
    }
    if (!env || typeof env !== 'object') {
      return sendJson(res, 500, wbErr('E_WB_INTERNAL', 'Host 未返回信封'));
    }
    // 允许的方法：原样回传 Host 信封（不改写字段/错误码）
    return sendJson(res, 200, env);
  }

  async function handleSourceGet(req, res, urlObj) {
    if (rejectCrossOrigin(req, res)) return;
    const resolved = resolveChalkSourcePath(rootDir, urlObj.searchParams.get('path'));
    if (resolved.code) return sendJson(res, resolved.status, wbErr(resolved.code, resolved.message));
    let source;
    try {
      source = fs.readFileSync(resolved.abs, 'utf8');
    } catch (e) {
      return sendJson(res, 404, wbErr('E_WB_PATH', '源文件不可读'));
    }
    return sendJson(res, 200, {
      ok: true, kind: 'source', path: resolved.rel, source,
      bytes: Buffer.byteLength(source, 'utf8'), sha256: sha256Hex(source),
    });
  }

  async function handleSourcePost(req, res, pathname) {
    if (rejectCrossOrigin(req, res)) return;
    let raw;
    try {
      raw = await readBody(req);
    } catch (e) {
      const tooLarge = e && e.code === 'E_WB_LIMIT';
      return sendJson(res, tooLarge ? 413 : 400,
        wbErr(tooLarge ? 'E_WB_LIMIT' : 'E_ARG_TYPE', (e && e.message) || '读取请求体失败'));
    }
    let body;
    try {
      body = raw.trim() === '' ? null : JSON.parse(raw);
    } catch (e) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '请求体不是合法 JSON'));
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', '请求体必须是 JSON 对象 { path, source, confirm? }'));
    }
    const isSave = pathname === '/api/source/save';
    if (isSave) {
      if (!enableWrite) {
        return sendJson(res, 403, wbErr('E_WB_READONLY',
          '只读模式拒绝结构编辑写回（使用 --enable-write 开启写模式）'));
      }
      if (body.confirm !== true) {
        return sendJson(res, 403, wbErr('E_WB_CONFIRM_REQUIRED',
          '结构编辑写回需要 HTTP 层确认：confirm === true'));
      }
    }
    const resolved = resolveChalkSourcePath(rootDir, body.path);
    if (resolved.code) return sendJson(res, resolved.status, wbErr(resolved.code, resolved.message));
    if (typeof body.source !== 'string') {
      return sendJson(res, 400, wbErr('E_ARG_TYPE', 'source 必须是字符串'));
    }
    const bytes = Buffer.byteLength(body.source, 'utf8');
    if (bytes > MAX_SOURCE_BYTES) {
      return sendJson(res, 413, wbErr('E_WB_LIMIT', `源文件过大（上限 ${MAX_SOURCE_BYTES} 字节）`));
    }
    const v = validateChalkSource(resolved.realRoot, resolved.rel, body.source);
    if (!isSave) {
      return sendJson(res, 200, {
        ok: v.ok, kind: v.ok ? 'validate' : 'error', valid: v.valid,
        code: v.code, message: v.message, diagnostics: v.diagnostics, summary: v.summary,
        path: resolved.rel, bytes, written: false, apiVersion: API_VERSION,
      });
    }
    if (!v.ok) {
      return sendJson(res, 422, {
        ok: false, kind: 'error', valid: false, code: v.code, message: v.message,
        diagnostics: v.diagnostics, summary: null, path: resolved.rel, bytes,
        written: false, apiVersion: API_VERSION,
      });
    }
    try {
      writeChalkSourceAtomic(resolved.abs, body.source);
    } catch (e) {
      return sendJson(res, 500, wbErr('E_WB_INTERNAL', '写入源文件失败'));
    }
    return sendJson(res, 200, {
      ok: true, kind: 'save', valid: true, written: true, path: resolved.rel, bytes,
      sha256: sha256Hex(body.source), summary: v.summary, diagnostics: [], apiVersion: API_VERSION,
    });
  }

  const server = http.createServer((req, res) => {
    let urlObj;
    let pathname;
    try {
      urlObj = new URL(req.url, 'http://127.0.0.1');
      pathname = urlObj.pathname;
    } catch (e) {
      return sendJson(res, 400, wbErr('E_WB_PATH', '非法请求路径'));
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/mode') {
      // 规范 §8.1：/api/mode 与 /api/invoke 同受同源校验约束
      if (rejectCrossOrigin(req, res)) return;
      // R4-10：只读自描述（不含任何写能力），前端据此显示只读/可写徽标并启用写入口
      const info = {
        ok: true,
        mode: enableWrite ? 'write' : 'readonly',
        enableWrite,
        readonlyMethods: READONLY_METHODS.slice(),
        writeMethods: enableWrite ? WRITE_METHODS.slice() : [],
        apiVersion: API_VERSION,
      };
      if (req.method === 'HEAD') {
        const buf = Buffer.from(JSON.stringify(info), 'utf8');
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': String(buf.length),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        return res.end();
      }
      return sendJson(res, 200, info);
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/manual.html') {
      if (rejectCrossOrigin(req, res)) return;
      let buf;
      try {
        buf = fs.readFileSync(MANUAL_ABS);
      } catch (e) {
        return sendJson(res, 404, wbErr('E_WB_PATH', '手册文件不存在'));
      }
      res.writeHead(200, {
        'Content-Type': MIME['.html'],
        'Content-Length': String(buf.length),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(req.method === 'HEAD' ? undefined : buf);
    }

    if (req.method === 'GET' && pathname === '/api/projects') {
      return handleProjectsGet(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }
    if (req.method === 'GET' && pathname === '/api/session') {
      return handleSessionGet(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }
    if (req.method === 'POST' && pathname === '/api/project/open') {
      return handleProjectOpen(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }
    if (req.method === 'POST' && pathname === '/api/project/new') {
      return handleProjectNew(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }
    if (req.method === 'POST' && pathname === '/api/session/execute') {
      return handleSessionExecute(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }
    if (req.method === 'POST' && pathname === '/api/session/goto') {
      return handleSessionGoto(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }
    if (req.method === 'POST' && pathname === '/api/session/replay') {
      return handleSessionReplay(req, res).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }

    if (req.method === 'GET' && pathname === '/api/source') {
      return handleSourceGet(req, res, urlObj).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }

    if (req.method === 'POST' && (pathname === '/api/source/validate' || pathname === '/api/source/save')) {
      return handleSourcePost(req, res, pathname).catch(() => {
        try { sendJson(res, 500, wbErr('E_WB_INTERNAL', '服务内部错误')); } catch (e) { /* 响应已发出 */ }
      });
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      const resolved = resolveStaticPath(req.url);
      if (resolved.error) {
        return sendJson(res, resolved.status, wbErr('E_WB_PATH', resolved.error));
      }
      let buf;
      try {
        buf = fs.readFileSync(resolved.abs);
      } catch (e) {
        return sendJson(res, 404, wbErr('E_WB_PATH', '静态文件不存在'));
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
        enableWrite,
        readonlyMethods: READONLY_METHODS.slice(),
        writeMethods: enableWrite ? WRITE_METHODS.slice() : [],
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

const SUPPORTED_LANGS = ['0.1', '0.2', '0.3', '0.4'];
const USAGE = `用法: node workbench/server.js [--root <dir>] [--port <n>] [--readonly] [--schema-version <n>]
                       [--lang <0.1|0.2|0.3|0.4|0.5>] [--visibility <file> --viewer <v>]
  --root <dir>          Host 工作区沙箱根目录（缺省为当前目录）
  --port <n>            监听端口（缺省 ${DEFAULT_PORT}；0 表示临时端口）
  --readonly            只读启动：只浏览/校验，不提供执行、保存与退回（缺省为可写，每次写入在界面确认）
  --enable-write        与缺省一致（可写）；保留以兼容旧启动脚本
  --schema-version <n>  Host 当前系统契约版本（>=1 整数，缺省 1；用于迁移链路联调）
  --lang <id>           语言版本（0.1 / 0.2 / 0.3 / 0.4；缺省 0.4，亦可设环境变量 CHALK_LANG；R5-2/RM-55）
  --visibility <file>   可见性策略 JSON（{ "tables": { "表名": "归属列" } }；按 --root 解析且须位于工作区内，
                        越界 E_HOST_PATH_OUTSIDE_WORKSPACE；未知表名/列 fail-closed；R5/RM-51）
  --viewer <v>          固定视角（数字/字符串/布尔，"*" 为裁判视角；非 0.4 须与 --visibility 同时给出；
                        0.4 下可单独作 VISIBLE WHEN 谓词的 VIEWER）
仅监听 ${HOST_BIND}；缺省可写（写前逐次确认）；--readonly 只读。
`;

/** R5：--viewer 值解析：'*' 裁判；可解析为 JSON 数字/布尔/字符串则用解析值，否则按原文字符串。 */
function parseViewerValue(raw) {
  const s = String(raw);
  if (s === '*') return '*';
  try {
    const v = JSON.parse(s);
    if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length > 0)) return v;
  } catch (_) { /* 非 JSON：按字符串 */ }
  return s;
}

function parseSchemaVersionArg(value) {
  if (value == null || value === '') throw new Error('--schema-version 需要版本号');
  if (!/^\d+$/.test(String(value))) throw new Error(`schema-version 非法: ${value}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`schema-version 非法: ${value}`);
  return n;
}

function parsePortArg(value) {
  if (value == null || value === '') throw new Error('--port 需要端口号');
  if (!/^\d+$/.test(String(value))) throw new Error(`端口非法: ${value}`);
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 65535) throw new Error(`端口非法: ${value}`);
  return n;
}

function parseArgv(argv) {
  const out = { root: process.cwd(), port: DEFAULT_PORT, help: false, enableWrite: false, readonly: false, schemaVersion: null, lang: null, visibility: null, viewer: null };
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
    } else if (a === '--enable-write') {
      out.enableWrite = true;
    } else if (a === '--readonly') {
      out.readonly = true;
    } else if (a === '--schema-version') {
      out.schemaVersion = parseSchemaVersionArg(argv[++i]);
    } else if (a.startsWith('--schema-version=')) {
      out.schemaVersion = parseSchemaVersionArg(a.slice('--schema-version='.length));
    } else if (a === '--lang') {
      const v = argv[++i];
      if (v == null || v === '') throw new Error('--lang 需要语言版本值（0.1 / 0.2 / 0.3 / 0.4）');
      if (!SUPPORTED_LANGS.includes(v)) throw new Error(`--lang 需要语言版本值（0.1 / 0.2 / 0.3 / 0.4）: ${v}`);
      out.lang = v;
    } else if (a.startsWith('--lang=')) {
      const v = a.slice('--lang='.length);
      if (!v) throw new Error('--lang 需要语言版本值（0.1 / 0.2 / 0.3 / 0.4）');
      if (!SUPPORTED_LANGS.includes(v)) throw new Error(`--lang 需要语言版本值（0.1 / 0.2 / 0.3 / 0.4）: ${v}`);
      out.lang = v;
    } else if (a === '--visibility') {
      const v = argv[++i];
      if (v == null || v === '') throw new Error('--visibility 需要策略文件路径');
      out.visibility = v;
    } else if (a.startsWith('--visibility=')) {
      const v = a.slice('--visibility='.length);
      if (!v) throw new Error('--visibility 需要策略文件路径');
      out.visibility = v;
    } else if (a === '--viewer') {
      const v = argv[++i];
      if (v == null || v === '') throw new Error('--viewer 需要视角值');
      out.viewer = parseViewerValue(v);
    } else if (a.startsWith('--viewer=')) {
      const v = a.slice('--viewer='.length);
      if (!v) throw new Error('--viewer 需要视角值');
      out.viewer = parseViewerValue(v);
    } else if (a === '--help' || a === '-h') {
      out.help = true;
    } else {
      throw new Error(`未知参数: ${a}`);
    }
  }
  if (out.visibility != null && out.viewer == null) {
    throw new Error('--visibility 与 --viewer 必须同时提供（--viewer "*" 表示裁判视角）');
  }
  if (out.visibility == null && out.viewer != null) {
    const envLang = (process.env.CHALK_LANG && process.env.CHALK_LANG.trim()) || '0.4';
    const effectiveLang = out.lang != null ? out.lang : envLang;
    if (effectiveLang !== '0.4') {
      throw new Error('--visibility 与 --viewer 必须同时提供（--viewer "*" 表示裁判视角；0.4 下 --viewer 可单独作 VISIBLE WHEN 的 VIEWER）');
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
  const bootOpts = { root: args.root, port: args.port, enableWrite: !args.readonly };
  if (args.schemaVersion != null) bootOpts.schemaVersion = args.schemaVersion;
  if (args.lang != null) bootOpts.lang = args.lang;
  if (args.visibility != null) {
    bootOpts.visibility = args.visibility;
    bootOpts.viewer = args.viewer;
  } else if (args.viewer != null) {
    bootOpts.viewer = args.viewer;
  }
  createWorkbenchServer(bootOpts).then((wb) => {
    process.stdout.write(wb.enableWrite
      ? `CHALK Workbench 已启动（写模式：写入前逐次确认）: ${wb.url}\n`
      : `CHALK Workbench 已启动（只读模式）: ${wb.url}\n`);
    process.stdout.write(`工作区根目录: ${wb.root}\n`);
    if (args.schemaVersion != null) process.stdout.write(`系统契约版本: ${args.schemaVersion}\n`);
    if (args.lang != null) process.stdout.write(`语言版本: ${args.lang}\n`);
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
  WRITE_METHODS,
  DEFAULT_PORT,
  PUBLIC_DIR,
};
