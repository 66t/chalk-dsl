#!/usr/bin/env node
'use strict';

/**
 * Workbench 任务级旅程（阶段 B：重做交互后的验收）
 *
 * 运行：node tests/workbench/journey.js
 *
 * 两部分：
 *  A. 无浏览器：工程入口 / 预演 / 执行 / 历史退回 / 重放 / 改规则 / 新建规则书 的 HTTP 级任务流，
 *     以及页面静态契约（四区 + 历史 + 试跑台；无旧 API 面板）。
 *  B. 真实浏览器（本机 Chrome/Edge，找不到则 SKIP）：同一条用户任务
 *     打开示例 → 看四区 → 动作预演 → 执行 → 看变化 → 历史退回 → 源码改错→行内诊断→改对→保存。
 *
 * 零第三方依赖；夹具在 tests/.tmp-wbjourney-<pid>，结束清理。
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { removeTmpDir, tmpAbs } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createWorkbenchServer } = require(path.join(ROOT, 'workbench', 'server.js'));

const TMP = tmpAbs(`wbjourney-${process.pid}`);
const EXAMPLE_SRC = path.join(ROOT, 'examples-v0.4', 'tictactoe');
const SHOT_DIR = process.env.WB_SHOT_DIR ? path.resolve(process.env.WB_SHOT_DIR) : null;

const CHROME_CANDIDATES = [
  process.env.CHALK_BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    try { if (fs.statSync(p).isFile()) return p; } catch (_) { /* continue */ }
  }
  return null;
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

let checks = 0;
function assert(cond, label) {
  if (!cond) throw new Error(`断言失败: ${label}`);
  checks++;
}
function assertEq(a, b, label) {
  if (a !== b) throw new Error(`断言失败: ${label}（期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}）`);
  checks++;
}

function request(port, method, urlPath, body, headers) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body), 'utf8');
    const h = Object.assign({}, headers || {});
    if (payload) {
      h['Content-Type'] = 'application/json';
      h['Content-Length'] = String(payload.length);
    }
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers: h }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (_) { json = null; }
        resolve({ status: res.statusCode, body: text, json, headers: res.headers });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function getJson(port, p, headers) {
  return request(port, 'GET', p, undefined, headers);
}
function postJson(port, p, body, headers) {
  return request(port, 'POST', p, body, headers);
}

const HOME_TESTIDS = [
  'project-home', 'recent-list', 'project-list', 'example-list',
  'new-project-name', 'btn-new-project', 'mode-badge', 'step-badge',
  'confirm-dialog', 'confirm-accept', 'section-nav', 'history-list', 'history-detail', 'book-main',
];

// ================================================================ A. HTTP 任务流

async function partA() {
  const root = path.join(TMP, 'root');
  copyDir(EXAMPLE_SRC, path.join(root, 'examples-v0.4', 'tictactoe'));
  const wb = await createWorkbenchServer({ root, port: 0, enableWrite: true });
  const wbR = await createWorkbenchServer({ root, port: 0 });
  const port = wb.port;
  try {
    // --- 页面静态契约 ---
    const html = (await getJson(port, '/')).body;
    for (const tid of HOME_TESTIDS) {
      assert(html.includes(`data-testid="${tid}"`), `首页契约缺少 data-testid=${tid}`);
    }
    assert(html.includes('内容') && html.includes('状态') && html.includes('规则')
      && html.includes('动作') && html.includes('源码'), '规则书四区导航');
    assert(!html.includes('对象树') && !html.includes('命令控制台') && !html.includes('存档面板'),
      '旧 API 面板不再出现');
    assert(!html.includes('MVP'), '标题不带 MVP');
    assert(!/https?:\/\//i.test(html), '页面不得含外链');

    const js = (await getJson(port, '/app.js')).body;
    assert(!/innerHTML|outerHTML|insertAdjacentHTML|\beval\s*\(|new\s+Function|document\.write/.test(js),
      'app.js 不得使用 HTML 注入与动态求值');
    assert(!/require\s*\(/.test(js) && !/\bimport\s/.test(js), 'app.js 不得 require/import');
    assert(!/https?:\/\//i.test(js), 'app.js 不得含外链');
    for (const marker of ["'/api/project/open'", "'/api/session/execute'", "'/api/session/goto'",
      "'/api/session/replay'", "'/api/source/'", '/api/source?path=', 'openConfirm']) {
      assert(js.includes(marker), `app.js 缺少 ${marker}`);
    }

    // --- 工程列表 ---
    const list = await getJson(port, '/api/projects');
    assertEq(list.status, 200, 'GET /api/projects 状态');
    assert(list.json.ok === true, 'GET /api/projects ok');
    const ex = list.json.examples.find((e) => e.id === 'examples-v0.4/tictactoe');
    assert(Boolean(ex), '示例列表含井字棋');
    assertEq(ex.name, '井字棋', '示例中文名');

    // --- 打开工程（含校验 + 初始局面快照） ---
    const opened = await postJson(port, '/api/project/open', { id: 'examples-v0.4/tictactoe' });
    assertEq(opened.status, 200, '打开工程状态');
    assert(opened.json.ok === true, `打开工程 ok（${opened.json.message || ''}）`);
    const pd = opened.json.data;
    assertEq(pd.project.name, '井字棋', '工程名');
    assertEq(pd.project.language, '0.4', '工程语言版本');
    assertEq(pd.revision, 0, '初始 revision');
    assertEq(pd.steps.length, 1, '初始 1 步');
    assertEq(pd.steps[0].step, 0, '第 0 步');
    assert(pd.steps[0].snapshot && fs.existsSync(path.join(root, ...pd.steps[0].snapshot.split('/'))),
      '第 0 步快照已落盘');
    const wsId = pd.workspaceId;

    const recent = await getJson(port, '/api/projects');
    assert(recent.json.recent.some((r) => r.id === 'examples-v0.4/tictactoe'), '最近打开已记录');

    // --- 预演：不可用 ---
    const dryNo = await postJson(port, '/api/invoke', {
      method: 'command.dryRun', input: { workspaceId: wsId, command: 'place', args: { x: 0, y: 0, m: 'O' } },
    });
    assertEq(dryNo.json.ok, false, '已占格预演 ok=false');
    assertEq(dryNo.json.kind, 'unavailable', '预演 kind=unavailable');
    assert(String(dryNo.json.data.failedGoal).includes('NOT Filled'), '失败条件给出 NOT Filled');

    // --- 写前确认门 ---
    const noConfirm = await postJson(port, '/api/session/execute', {
      command: 'place', args: { x: 2, y: 2, m: 'O' },
    });
    assertEq(noConfirm.status, 403, '缺 confirm 被拒绝');
    assertEq(noConfirm.json.code, 'E_WB_CONFIRM_REQUIRED', '缺 confirm 码');

    // --- 执行不可用动作：不产生步、不推进 revision ---
    const badExec = await postJson(port, '/api/session/execute', {
      command: 'place', args: { x: 0, y: 0, m: 'O' }, confirm: true,
    });
    assertEq(badExec.json.ok, false, '不可用动作执行失败');
    assertEq(badExec.json.kind, 'unavailable', '不可用动作 kind');
    const st0 = await getJson(port, '/api/session');
    assertEq(st0.json.data.steps.length, 1, '失败执行不新增步');
    assertEq(st0.json.data.revision, 0, '失败执行不推进 revision');

    // --- 执行成功 ---
    const exec1 = await postJson(port, '/api/session/execute', {
      command: 'place', args: { x: 2, y: 2, m: 'O' }, confirm: true,
    });
    assertEq(exec1.status, 200, '执行状态');
    assert(exec1.json.ok === true, `执行 ok（${exec1.json.message || ''}）`);
    const step1 = exec1.json.data.step;
    assertEq(step1.step, 1, '执行后为第 1 步');
    assertEq(step1.command, 'place', '步骤记录动作');
    assertEq(step1.diff.length, 1, 'diff 一张表');
    assertEq(step1.diff[0].table, 'Cell', 'diff 表名');
    assertEq(JSON.stringify(step1.diff[0].added), JSON.stringify([[2, 2, 'O']]), 'diff 新增行');
    assert(step1.snapshot && fs.existsSync(path.join(root, ...step1.snapshot.split('/'))), '第 1 步快照已落盘');
    assertEq(exec1.json.data.steps.length, 2, '历史 2 步');

    const readAfter = await postJson(port, '/api/invoke', {
      method: 'table.read', input: { workspaceId: wsId, name: 'Cell', limit: 50 },
    });
    assertEq(readAfter.json.data.total, 6, '执行后 Cell 6 行');

    // --- 重放校验 ---
    const rep = await postJson(port, '/api/session/replay', { step: 1 });
    assert(rep.json.ok === true, `重放校验 ok（${rep.json.message || ''}）`);
    assertEq(rep.json.data.steps, 1, '重放 1 步');
    assertEq(rep.json.data.verified.rng, true, '重放 rng 一致');
    assertEq(rep.json.data.verified.revision, true, '重放 revision 一致');

    // --- 退回第 0 步 ---
    const noConfirmGoto = await postJson(port, '/api/session/goto', { step: 0 });
    assertEq(noConfirmGoto.status, 403, '退回缺 confirm 被拒绝');
    const goto0 = await postJson(port, '/api/session/goto', { step: 0, confirm: true });
    assert(goto0.json.ok === true, `退回 ok（${goto0.json.message || ''}）`);
    assertEq(goto0.json.data.currentStep, 0, '退回后当前第 0 步');
    assertEq(goto0.json.data.revision, 0, '退回后 revision 回到 0');
    assertEq(goto0.json.data.steps.length, 1, '退回后未来步骤被移除');
    assert(!fs.existsSync(path.join(root, ...step1.snapshot.split('/'))), '退回后第 1 步快照被移除');
    const readBack = await postJson(port, '/api/invoke', {
      method: 'table.read', input: { workspaceId: wsId, name: 'Cell', limit: 50 },
    });
    assertEq(readBack.json.data.total, 5, '退回后 Cell 回到 5 行');

    // --- 重做一步 ---
    const execAgain = await postJson(port, '/api/session/execute', {
      command: 'place', args: { x: 1, y: 2, m: 'X' }, confirm: true,
    });
    assert(execAgain.json.ok === true, '退回后可再次执行');
    assertEq(execAgain.json.data.step.step, 1, '重做后仍为第 1 步');

    // --- 改规则：校验失败给行号，合法保存可重开 ---
    const sysPath = path.join(root, 'examples-v0.4', 'tictactoe', 'system.chalk');
    const goodSrc = fs.readFileSync(sysPath, 'utf8');
    const badSrc = goodSrc + '\nRULE Broken(x) { MissingTable(x) }\n';
    const vBad = await postJson(port, '/api/source/validate', { path: 'examples-v0.4/tictactoe/system.chalk', source: badSrc });
    assertEq(vBad.json.ok, false, '非法源码校验失败');
    const diag = (vBad.json.diagnostics || [])[0] || {};
    assert(typeof diag.line === 'number' && diag.line >= 1, '诊断带行号');
    assert(fs.readFileSync(sysPath, 'utf8') === goodSrc, '校验不落盘');
    const saveBad = await postJson(port, '/api/source/save', {
      path: 'examples-v0.4/tictactoe/system.chalk', source: badSrc, confirm: true,
    });
    assertEq(saveBad.status, 422, '非法源码保存被拒绝');
    assert(fs.readFileSync(sysPath, 'utf8') === goodSrc, '非法保存不落盘');

    const goodEdit = goodSrc.replace('COMMAND place(x: Int, y: Int, m: String) -> Place(x, y, m)',
      '# 旅程修改：动作别名\nCOMMAND place(x: Int, y: Int, m: String) -> Place(x, y, m)');
    const saveGood = await postJson(port, '/api/source/save', {
      path: 'examples-v0.4/tictactoe/system.chalk', source: goodEdit, confirm: true,
    });
    assertEq(saveGood.status, 200, '合法源码保存状态');
    assert(saveGood.json.ok === true, '合法源码保存 ok');
    const reopen = await postJson(port, '/api/project/open', { id: 'examples-v0.4/tictactoe' });
    assert(reopen.json.ok === true, '改后重开工程 ok');
    assertEq(reopen.json.data.steps.length, 1, '重开后历史归零');

    // --- 新建规则书并执行模板动作 ---
    const created = await postJson(port, '/api/project/new', { name: '旅程测试' });
    assertEq(created.status, 200, '新建规则书状态');
    assert(created.json.ok === true, `新建规则书 ok（${created.json.message || ''}）`);
    assertEq(created.json.data.project.id, 'projects/旅程测试', '新工程 id');
    const dup = await postJson(port, '/api/project/new', { name: '旅程测试' });
    assertEq(dup.status, 400, '同名新建被拒绝');
    const openNew = await postJson(port, '/api/project/open', { id: 'projects/旅程测试' });
    assert(openNew.json.ok === true, `新工程可打开（${openNew.json.message || ''}）`);
    const bump = await postJson(port, '/api/session/execute', {
      command: 'bump', args: { id: 1 }, confirm: true,
    });
    assert(bump.json.ok === true, `模板动作可用（${bump.json.message || ''}）`);
    const changed = bump.json.data.step.diff[0].changed[0];
    assertEq(changed.changes[0].column, 'n', '模板动作改 n');
    assertEq(changed.changes[0].before, 0, '模板动作改前 0');
    assertEq(changed.changes[0].after, 1, '模板动作改后 1');

    // --- 跨源拒绝 ---
    for (const [method, urlPath, body] of [
      ['GET', '/api/projects', undefined],
      ['POST', '/api/project/open', { id: 'examples-v0.4/tictactoe' }],
      ['POST', '/api/session/execute', { command: 'place', args: {}, confirm: true }],
      ['POST', '/api/session/goto', { step: 0, confirm: true }],
      ['POST', '/api/session/replay', { step: 0 }],
      ['POST', '/api/project/new', { name: 'x' }],
    ]) {
      const r = await request(port, method, urlPath, body, { Origin: 'http://evil.example' });
      assertEq(r.status, 403, `跨源 ${method} ${urlPath} 状态`);
      assertEq(r.json.code, 'E_WB_CROSS_ORIGIN', `跨源 ${method} ${urlPath} 码`);
    }

    // --- 只读服务的写入口一律拒绝 ---
    const roOpen = await postJson(wbR.port, '/api/project/open', { id: 'examples-v0.4/tictactoe' });
    assert(roOpen.json.ok === true, '只读服务可打开浏览');
    assertEq(roOpen.json.data.steps[0].snapshot, null, '只读模式不写快照');
    const roExec = await postJson(wbR.port, '/api/session/execute', { command: 'place', args: {}, confirm: true });
    assertEq(roExec.status, 403, '只读服务执行被拒');
    assertEq(roExec.json.code, 'E_WB_READONLY', '只读服务执行码');
    const roNew = await postJson(wbR.port, '/api/project/new', { name: 'x' });
    assertEq(roNew.status, 403, '只读服务新建被拒');
    const roMode = await getJson(wbR.port, '/api/mode');
    assertEq(roMode.json.mode, 'readonly', '只读服务自描述');
  } finally {
    try { await wb.close(); } catch (_) { /* ignore */ }
    try { await wbR.close(); } catch (_) { /* ignore */ }
  }
}

// ================================================================ B. 浏览器任务流（CDP）

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(String(ev.data)); } catch (_) { return; }
      if (!msg || typeof msg.id !== 'number') return;
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else p.resolve(msg.result || {});
    });
  }
  static connect(wsUrl) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.addEventListener('open', () => resolve(new Cdp(ws)), { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP 连接失败')), { once: true });
    });
  }
  send(method, params) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面脚本异常: ' + JSON.stringify(r.exceptionDetails));
    return r.result && r.result.value;
  }
  async waitFor(expression, label, timeoutMs = 12000) {
    const t0 = Date.now();
    let lastErr = null;
    while (Date.now() - t0 < timeoutMs) {
      try {
        const v = await this.eval(expression);
        if (v) return v;
      } catch (e) { lastErr = e; }
      await sleep(120);
    }
    const text = await this.eval('document.body ? document.body.innerText.slice(0, 1200) : ""').catch(() => '');
    throw new Error(`等待超时: ${label}${lastErr ? ' / ' + lastErr.message : ''}\n页面文本: ${text}`);
  }
  async shot(name) {
    if (!SHOT_DIR) return;
    try {
      const r = await this.send('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      fs.writeFileSync(path.join(SHOT_DIR, name + '.png'), Buffer.from(r.data, 'base64'));
    } catch (_) { /* 截图失败不影响断言 */ }
  }
}

async function launchBrowser(browserPath, userDir) {
  const child = spawn(browserPath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${userDir}`,
    '--window-size=1280,860', 'about:blank',
  ], { stdio: 'ignore' });
  const portFile = path.join(userDir, 'DevToolsActivePort');
  const t0 = Date.now();
  let port = 0;
  while (Date.now() - t0 < 15000) {
    try {
      const text = fs.readFileSync(portFile, 'utf8');
      port = Number(text.split(/\r?\n/)[0]);
      if (Number.isInteger(port) && port > 0) break;
    } catch (_) { /* 尚未写出 */ }
    await sleep(60);
  }
  if (!port) throw new Error('Chrome DevToolsActivePort 未生成');
  const targets = await httpGetJson(`http://127.0.0.1:${port}/json/list`);
  const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) throw new Error('未找到 CDP page 目标');
  const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
  return { child, cdp };
}

async function partB() {
  const browserPath = findBrowser();
  if (!browserPath) {
    process.stdout.write('JOURNEY-BROWSER SKIP reason=未找到本机 Chrome/Edge\n');
    return;
  }
  const root = path.join(TMP, 'browser-root');
  copyDir(EXAMPLE_SRC, path.join(root, 'examples-v0.4', 'tictactoe'));
  const wb = await createWorkbenchServer({ root, port: 0, enableWrite: true });
  let chrome = null;
  try {
    chrome = await launchBrowser(browserPath, path.join(TMP, 'chrome'));
    const cdp = chrome.cdp;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: wb.url + '/' });
    await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('#example-list .proj-card')", '首页示例加载');
    await cdp.shot('01-home');

    const homeText = await cdp.eval('document.body.innerText');
    assert(homeText.includes('规则工程') && homeText.includes('井字棋'), '首页展示示例井字棋');
    assert(!/Host|revision|requestId|--lang|API/.test(homeText), '首页不出现后台术语');

    // 打开示例
    await cdp.eval("(function(){var b=[].slice.call(document.querySelectorAll('#example-list .proj-card')).filter(function(x){return x.textContent.indexOf('井字棋')>=0;})[0]; b.click(); return true;})()");
    await cdp.waitFor("document.getElementById('project-title').textContent === '井字棋'", '工程标题');
    await cdp.waitFor("!document.getElementById('view-project').classList.contains('hidden') && document.getElementById('book-main').textContent.includes('Board')", '内容区');
    await cdp.shot('02-content');
    assertEq(await cdp.eval("document.getElementById('mode-badge').textContent"), '可写', '模式徽标');
    assertEq(await cdp.eval("document.getElementById('step-badge').textContent"), '第 0 步', '步骤徽标');

    // 状态区
    await cdp.eval("document.querySelector('#section-nav button[data-section=state]').click()");
    await cdp.waitFor("document.getElementById('book-main').textContent.includes('Cell') && document.getElementById('book-main').textContent.includes('X')", '状态区显示格子');
    await cdp.shot('03-state');

    // 规则区（含对象 §错误映射容器）
    await cdp.eval("document.querySelector('#section-nav button[data-section=rules]').click()");
    await cdp.waitFor("document.getElementById('book-main').textContent.includes('Win') && document.getElementById('book-main').textContent.includes('Filled')", '规则区');
    await cdp.shot('04-rules');

    // 动作区：选择 place
    await cdp.eval("document.querySelector('#section-nav button[data-section=actions]').click()");
    await cdp.waitFor("!!document.querySelector('[data-testid=action-card]')", '动作列表');
    await cdp.eval("document.querySelector('[data-testid=action-card]').click()");
    await cdp.waitFor("!!document.getElementById('arg-x') && !!document.getElementById('btn-dry-run')", '试跑台表单');
    await cdp.shot('05-actions-empty');

    // 预演：不可用
    await cdp.eval("document.getElementById('arg-x').value='0';document.getElementById('arg-y').value='0';document.getElementById('arg-m').value='O';document.getElementById('btn-dry-run').click();true");
    await cdp.waitFor("document.getElementById('dryrun-view').textContent.includes('不能做') && document.getElementById('dryrun-view').textContent.includes('Filled')", '预演不可用');
    assertEq(await cdp.eval("document.getElementById('btn-execute').disabled"), true, '不可用时执行按钮禁用');
    await cdp.shot('06-preview-no');

    // 预演：可用 → 执行 → 确认
    await cdp.eval("document.getElementById('arg-x').value='2';document.getElementById('arg-y').value='2';document.getElementById('arg-m').value='O';document.getElementById('btn-dry-run').click();true");
    await cdp.waitFor("document.getElementById('dryrun-view').textContent.includes('可以做')", '预演可用');
    assertEq(await cdp.eval("document.getElementById('btn-execute').disabled"), false, '可用时执行按钮可用');
    await cdp.eval("document.getElementById('btn-execute').click();true");
    await cdp.waitFor("!document.getElementById('confirm-dialog').classList.contains('hidden')", '确认框');
    await cdp.shot('07-confirm');
    await cdp.eval("document.getElementById('confirm-accept').click();true");
    await cdp.waitFor("document.getElementById('diff-view').textContent.includes('Cell') && document.getElementById('diff-view').textContent.includes('新增行') && document.getElementById('diff-view').textContent.includes('mark = O')", '变化清单可读');
    await cdp.waitFor("document.getElementById('step-badge').textContent === '第 1 步'", '步骤推进');
    await cdp.waitFor("document.querySelectorAll('#history-list .history-item').length === 2", '历史 2 条');
    await cdp.shot('08-executed');

    // 状态区已更新（切到状态区看到新行）
    await cdp.eval("document.querySelector('#section-nav button[data-section=state]').click()");
    await cdp.waitFor("document.getElementById('book-main').textContent.includes('6 行')", '状态表 6 行');
    await cdp.eval("document.querySelector('#section-nav button[data-section=actions]').click()");
    await cdp.waitFor("!!document.querySelector('[data-testid=action-card]')", '返回动作区');

    // 历史退回：选初始局面 → 退回 → 确认
    await cdp.eval("document.querySelectorAll('#history-list .history-item')[0].click();true");
    await cdp.waitFor("!!document.getElementById('btn-goto-step')", '退回按钮');
    await cdp.shot('09-history');
    await cdp.eval("document.getElementById('btn-goto-step').click();true");
    await cdp.waitFor("!document.getElementById('confirm-dialog').classList.contains('hidden')", '退回确认框');
    await cdp.eval("document.getElementById('confirm-accept').click();true");
    await cdp.waitFor("document.getElementById('step-badge').textContent === '第 0 步' && document.querySelectorAll('#history-list .history-item').length === 1", '退回完成');
    await cdp.eval("document.querySelector('#section-nav button[data-section=state]').click()");
    await cdp.waitFor("document.getElementById('book-main').textContent.includes('5 行')", '退回后状态表 5 行');

    // 源码：改错 → 行内诊断 → 改对 → 保存
    await cdp.eval("document.querySelector('#section-nav button[data-section=source]').click()");
    await cdp.waitFor("!!document.getElementById('source-input') && document.getElementById('source-input').value.includes('MODULE tictactoe')", '源码编辑器');
    await cdp.eval(`(function(){
      var ta = document.getElementById('source-input');
      ta.value = ta.value + '\\nRULE Broken(x) { MissingTable(x) }\\n';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await cdp.waitFor("document.getElementById('source-status').textContent.indexOf('错误') >= 0 && document.querySelectorAll('#source-diags .diag-item').length >= 1", '行内诊断');
    await cdp.waitFor("document.querySelectorAll('#source-gutter .gl-err').length >= 1", '行号标错');
    await cdp.shot('10-source-error');
    await cdp.eval(`(function(){
      var ta = document.getElementById('source-input');
      ta.value = ta.value.replace('\\nRULE Broken(x) { MissingTable(x) }\\n', '\\n# 旅程注释\\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await cdp.waitFor("document.getElementById('source-status').textContent.indexOf('校验通过') >= 0", '改对后校验通过');
    assertEq(await cdp.eval("document.getElementById('btn-source-save').disabled"), false, '保存按钮可用');
    await cdp.eval("document.getElementById('btn-source-save').click();true");
    await cdp.waitFor("!document.getElementById('confirm-dialog').classList.contains('hidden')", '保存确认');
    await cdp.eval("document.getElementById('confirm-accept').click();true");
    await cdp.waitFor("document.getElementById('source-status').textContent.indexOf('未保存') < 0 && document.getElementById('source-status').textContent.indexOf('校验通过') >= 0", '保存完成');
    assert(fs.readFileSync(path.join(root, 'examples-v0.4', 'tictactoe', 'system.chalk'), 'utf8').includes('旅程注释'),
      '规则书文件已写回');

    // 主流程不带后台术语
    const finalText = await cdp.eval('document.body.innerText');
    for (const term of ['revision', 'requestId', 'expectedRevision', '--enable-write', 'confirm:true', 'Host API']) {
      assert(!finalText.includes(term), `主流程不得出现术语 ${term}`);
    }
    process.stdout.write(`JOURNEY-BROWSER PASS checks=${checks}\n`);
  } finally {
    if (chrome) {
      try { chrome.cdp.ws.close(); } catch (_) { /* ignore */ }
      try { chrome.child.kill(); } catch (_) { /* ignore */ }
      await new Promise((r) => {
        const t = setTimeout(r, 1500);
        chrome.child.once('exit', () => { clearTimeout(t); r(); });
      });
    }
    try { await wb.close(); } catch (_) { /* ignore */ }
  }
}

(async () => {
  try {
    await partA();
    await partB();
    process.stdout.write(`WORKBENCH-JOURNEY PASS checks=${checks} failed=0\n`);
  } catch (e) {
    process.stderr.write(`WORKBENCH-JOURNEY FAIL ${e && e.stack ? e.stack : e}\n`);
    process.exitCode = 1;
  } finally {
    removeTmpDir(TMP, { quiet: true });
  }
})();
