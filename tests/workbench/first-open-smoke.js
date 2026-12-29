#!/usr/bin/env node
'use strict';

/**
 * F-6 · 浏览器级首次打开冒烟（Chrome headless + CDP，零第三方依赖）
 *
 * 运行：node tests/workbench/first-open-smoke.js
 *
 * 用真实示例 examples/buy-item 的 system.chalk + content.chalkc 作工作区根（不自建 main.chalk），
 * 启动 Workbench 只读服务，在真实浏览器里验证：
 *   1) 默认系统文件 system.chalk、自动探测 content.chalkc、只读徽标、手册入口；
 *   2) 点击「打开工作区」后建立实例、revision 0、对象树与表格选择器加载真实示例；
 *   3) 只读表格浏览读取 Item，前端渲染出真实行数据；
 *   4) 内置手册页可打开。
 *
 * 该脚本不并入 run-all 的 0.1 冻结 20 项口径（依赖本机 Chrome/Edge，属 F-6 产品冒烟）。
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { createWorkbenchServer } = require(path.resolve(__dirname, '..', '..', 'workbench', 'server.js'));
const { removeTmpDir, tmpAbs } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const EXAMPLE_DIR = path.join(ROOT, 'examples', 'buy-item');
const TMP = tmpAbs(`wb-first-open-${process.pid}`);
const ROOT_DIR = path.join(TMP, 'root');
const CHROME_DIR = path.join(TMP, 'chrome');

const CANDIDATES = [
  process.env.CHALK_BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

function findBrowser() {
  for (const p of CANDIDATES) {
    try { if (fs.statSync(p).isFile()) return p; } catch (_) { /* continue */ }
  }
  return null;
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ---------------------------------------------------------------- CDP 客户端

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
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')), { once: true });
    });
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (r.exceptionDetails) {
      throw new Error(`浏览器脚本异常: ${JSON.stringify(r.exceptionDetails)}`);
    }
    return r.result && r.result.value;
  }

  async waitFor(expression, label, timeoutMs = 12000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try {
        const v = await this.eval(expression);
        if (v) return v;
      } catch (_) { /* 页面尚未就绪 */ }
      await sleep(120);
    }
    throw new Error(`等待超时: ${label}`);
  }
}

function waitForDevToolsPort() {
  const portFile = path.join(CHROME_DIR, 'DevToolsActivePort');
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    try {
      const text = fs.readFileSync(portFile, 'utf8');
      const port = Number(text.split(/\r?\n/)[0]);
      if (Number.isInteger(port) && port > 0) return port;
    } catch (_) { /* 尚未写出 */ }
    sleep(50);
  }
  throw new Error('Chrome DevToolsActivePort 未生成');
}

async function launchBrowser(browserPath) {
  const child = spawn(browserPath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--remote-debugging-port=0', `--user-data-dir=${CHROME_DIR}`,
    'about:blank',
  ], { stdio: 'ignore' });
  const port = waitForDevToolsPort();
  const targets = await httpGetJson(`http://127.0.0.1:${port}/json/list`);
  const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) throw new Error('未找到 CDP page 目标');
  const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
  return { child, cdp };
}

// ---------------------------------------------------------------- 主流程

let checks = 0;
function assert(cond, label) {
  if (!cond) throw new Error(`断言失败: ${label}`);
  checks++;
}

async function main() {
  const browser = findBrowser();
  if (!browser) {
    process.stdout.write('FIRST-OPEN-SMOKE SKIP reason=未找到本机 Chrome/Edge\n');
    return;
  }
  fs.mkdirSync(ROOT_DIR, { recursive: true });
  for (const name of ['system.chalk', 'content.chalkc']) {
    fs.copyFileSync(path.join(EXAMPLE_DIR, name), path.join(ROOT_DIR, name));
  }
  const wb = await createWorkbenchServer({ root: ROOT_DIR, port: 0 });
  let chrome = null;
  try {
    chrome = await launchBrowser(browser);
    const cdp = chrome.cdp;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: wb.url + '/' });
    await cdp.waitFor("document.readyState === 'complete' && !!document.getElementById('input-system')", '页面加载');

    const init = await cdp.eval(`({
      system: document.getElementById('input-system').value,
      content: document.getElementById('input-content').value,
      badge: document.getElementById('readonly-badge').textContent,
      help: document.getElementById('help-link').getAttribute('href'),
      ws: document.getElementById('ws-status').textContent
    })`);
    assert(init.system === 'system.chalk', '默认系统文件 system.chalk（实际 ' + init.system + '）');
    assert(init.badge === '只读模式', '只读徽标');
    assert(init.help === '/manual.html', '手册入口');
    assert(init.ws === '未打开工作区', '初始未打开工作区');

    // 自动探测回填内容包（由 workspace.validate 决定，不做教程提示）
    const probed = await cdp.waitFor("document.getElementById('input-content').value === 'content.chalkc'", '自动探测 content.chalkc', 6000);
    assert(Boolean(probed), '自动探测 content.chalkc');

    await cdp.eval("document.getElementById('btn-open').click()");
    await cdp.waitFor("document.getElementById('ws-status').textContent.includes('ws_1')", '打开工作区 ws_1');
    await cdp.waitFor("document.getElementById('object-tree').textContent.includes('Inventory')", '对象树加载 buy-item 真实对象');
    const opened = await cdp.eval(`({
      rev: document.getElementById('rev-badge').textContent,
      tree: document.getElementById('object-tree').textContent,
      tableOptions: document.getElementById('table-select').options.length,
      msg: document.getElementById('workspace-message').textContent,
      summary: document.getElementById('session-summary').textContent
    })`);
    assert(opened.rev === 'revision 0', 'revision 0');
    assert(opened.tree.includes('Item') && opened.tree.includes('Player') && opened.tree.includes('buy'), '对象树含 Item/Player/buy');
    assert(opened.tableOptions > 3, '表格选择器含真实表/视图');
    assert(opened.msg.includes('已打开工作区'), '打开结果状态');
    assert(opened.summary.includes('systemVersion'), '会话摘要显示系统版本');

    await cdp.eval("document.getElementById('table-select').value = 'table::Item'; document.getElementById('btn-table-read').click()");
    await cdp.waitFor("document.getElementById('table-result').textContent.includes('Potion')", '只读表格读取 Item 行');
    const grid = await cdp.eval("document.getElementById('table-result').textContent");
    assert(grid.includes('Sword') && grid.includes('2 行'), '表格渲染 2 行 Potion/Sword');

    await cdp.send('Page.navigate', { url: wb.url + '/manual.html' });
    await cdp.waitFor("document.readyState === 'complete' && document.body.textContent.includes('CHALK Workbench · 手册')", '内置手册页加载');
    const manual = await cdp.eval("document.title + '|' + (document.getElementById('help-link') ? '1' : '0')");
    assert(manual.includes('CHALK Workbench · 手册') && manual.endsWith('|1'), '手册标题与返回入口');

    process.stdout.write(`FIRST-OPEN-SMOKE PASS checks=${checks} failed=0 browser=${path.basename(browser)}\n`);
  } finally {
    if (chrome) {
      try { chrome.cdp.ws.close(); } catch (_) { /* ignore */ }
      try { chrome.child.kill(); } catch (_) { /* ignore */ }
      await new Promise((r) => {
        const t = setTimeout(r, 2000);
        chrome.child.once('exit', () => { clearTimeout(t); r(); });
      });
    }
    try { await wb.close(); } catch (_) { /* ignore */ }
    removeTmpDir(TMP, { quiet: true });
  }
}

main().catch((e) => {
  process.stderr.write(`FIRST-OPEN-SMOKE FAIL ${e && e.stack ? e.stack : e}\n`);
  process.exit(1);
});
