#!/usr/bin/env node
'use strict';

/**
 * 阶段 B · 浏览器级首次打开冒烟（Chrome headless + CDP，零第三方依赖）
 *
 * 运行：node tests/workbench/first-open-smoke.js
 *
 * 用真实示例 examples/buy-item 的 system.chalk + content.chalkc 拷入工作区的 examples-v0.4/，
 * 启动可写 Workbench，在真实浏览器里验证：
 *   1) 首页「规则工程」列出示例 buy-item、模式徽标「可写」；
 *   2) 点开示例直接进入规则书：内容区有 Item、状态区有 Player/Inventory、动作区有 buy、源码区是 system.chalk；
 *   3) 初始为第 0 步。
 *
 * 该脚本不并入 run-all 的 0.1 冻结 20 项口径（依赖本机 Chrome/Edge，属产品冒烟）。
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
function assert(cond, label, detail) {
  if (!cond) throw new Error(`断言失败: ${label}${detail ? '（' + detail + '）' : ''}`);
  checks++;
}

async function main() {
  const browser = findBrowser();
  if (!browser) {
    process.stdout.write('FIRST-OPEN-SMOKE SKIP reason=未找到本机 Chrome/Edge\n');
    return;
  }
  fs.mkdirSync(path.join(ROOT_DIR, 'examples-v0.4', 'buy-item'), { recursive: true });
  for (const name of ['system.chalk', 'content.chalkc']) {
    fs.copyFileSync(path.join(EXAMPLE_DIR, name), path.join(ROOT_DIR, 'examples-v0.4', 'buy-item', name));
  }
  const wb = await createWorkbenchServer({ root: ROOT_DIR, port: 0, enableWrite: true });
  let chrome = null;
  try {
    chrome = await launchBrowser(browser);
    const cdp = chrome.cdp;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: wb.url + '/' });
    await cdp.waitFor("document.readyState === 'complete' && !!document.querySelector('#example-list .proj-card')", '首页示例加载');

    const home = await cdp.eval(`({
      title: document.title,
      cards: [].map.call(document.querySelectorAll('#example-list .proj-card'), function (b) { return b.textContent; }),
      badge: document.getElementById('mode-badge').textContent
    })`);
    assert(home.title.indexOf('规则书工作台') >= 0, '页面标题', home.title);
    assert(home.cards.some((t) => t.indexOf('buy-item') >= 0), '首页示例含 buy-item', home.cards.join('|'));
    assert(home.badge === '可写', '默认可写徽标', home.badge);

    await cdp.eval("(function(){var list=[].slice.call(document.querySelectorAll('#example-list .proj-card'));list[0].click();return true;})()");
    await cdp.waitFor("document.getElementById('project-title').textContent === 'buy-item'", '打开 buy-item 工程');
    await cdp.waitFor("document.getElementById('book-main').textContent.indexOf('Item') >= 0", '内容区加载 Item');
    assert((await cdp.eval("document.getElementById('step-badge').textContent")) === '第 0 步', '初始第 0 步');

    await cdp.eval("document.querySelector('#section-nav button[data-section=state]').click()");
    await cdp.waitFor("document.getElementById('book-main').textContent.indexOf('Inventory') >= 0 && document.getElementById('book-main').textContent.indexOf('Player') >= 0", '状态区加载 Player/Inventory');

    await cdp.eval("document.querySelector('#section-nav button[data-section=actions]').click()");
    await cdp.waitFor("!!document.querySelector('[data-testid=action-card]')", '动作列表加载 buy');

    await cdp.eval("document.querySelector('#section-nav button[data-section=source]').click()");
    await cdp.waitFor("!!document.getElementById('source-input') && document.getElementById('source-input').value.indexOf('OPERATION BuyItem') >= 0", '源码区加载 system.chalk');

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
