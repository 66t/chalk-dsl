#!/usr/bin/env node
'use strict';

// CHALK R4-8 静态扫描（规范：docs/spec/CHALK-R4-SUBSET.md §10）
// 用法：node scripts/scan-no-game-terms.js [--json] [--self-test]
// 退出码：0 = 无命中；1 = 有命中（或自检失败）。

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JSON_OUT = process.argv.includes('--json');
const SELF_TEST = process.argv.includes('--self-test');

// ---------- 规则 1：游戏词表（大小写不敏感、词边界匹配） ----------
const GAME_TERMS = [
  'mud', 'card', 'cards', 'pokemon', 'dnd', 'buy-item',
  'sword', 'potion', 'battle', 'quest', 'monster', 'hp', 'mana',
  'gold', 'inventory', 'player', 'players',
  'dungeon', 'guild', 'loot', 'spell', 'npc', 'hero', 'enemy',
  'shop', 'coin', 'combat', 'armor', 'weapon', 'attack', 'damage',
];

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const GAME_TERM_PATTERNS = GAME_TERMS.map(term => ({
  term,
  re: new RegExp('\\b' + escapeRegExp(term) + '\\b', 'gi'),
}));

function lineOfIndex(text, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

function pushHit(hits, rule, file, text, idx, word) {
  hits.push({ rule, file, line: lineOfIndex(text, idx), word });
}

function scanGameTerms(file, text, hits) {
  for (const p of GAME_TERM_PATTERNS) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(text)) !== null) {
      pushHit(hits, 'game-terms', file, text, m.index, m[0]);
      if (m[0].length === 0) p.re.lastIndex++;
    }
  }
}

// ---------- 规则 2：引擎核心目录不得 require IO 模块 ----------
const IO_DIRS = ['src/core/', 'src/sema/', 'src/interp/', 'src/runtime/', 'src/persist/'];
const IO_MODULES = /^(?:node:)?(?:fs(?:\/promises)?|child_process|net|http|https|dgram)$/;
const REQUIRE_RE = /require\s*\(\s*(['"])([^'"]+)\1\s*\)/g;
const DYNAMIC_REQUIRE_RE = /require\s*\(\s*([^'"\s)])/g;

function scanEngineIo(file, text, hits) {
  REQUIRE_RE.lastIndex = 0;
  let m;
  while ((m = REQUIRE_RE.exec(text)) !== null) {
    if (IO_MODULES.test(m[2])) pushHit(hits, 'engine-io', file, text, m.index, m[2]);
  }
  DYNAMIC_REQUIRE_RE.lastIndex = 0;
  while ((m = DYNAMIC_REQUIRE_RE.exec(text)) !== null) {
    pushHit(hits, 'engine-io', file, text, m.index, 'dynamic-require');
  }
}

// ---------- 规则 3：workbench/public 前端不得触碰引擎/Node/外链 ----------
const PUBLIC_FORBIDDEN = [
  { word: 'engine-import', re: /(?:require\s*\(\s*['"]|from\s+['"]|import\s*\(\s*['"])[^'"]*(?:src\/|core\/|sema\/|interp\/|runtime\/|persist\/|host\/)/g },
  { word: 'require(', re: /\brequire\s*\(/g },
  { word: 'import ', re: /\bimport\s+[\w{*'"]/g },
  { word: 'fs', re: /\bfs\b/g },
  { word: 'process', re: /\bprocess\b/g },
  { word: 'innerHTML', re: /\binnerHTML\s*=/g },
  { word: 'http(s)://', re: /https?:\/\//g },
];

function scanPublic(file, text, hits) {
  for (const p of PUBLIC_FORBIDDEN) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(text)) !== null) {
      pushHit(hits, 'workbench-public', file, text, m.index, p.word);
      if (m[0].length === 0) p.re.lastIndex++;
    }
  }
}

// ---------- 规则 4：src/mcp/server.js 不直读工作区文件 + require 白名单 ----------
const MCP_FILE = 'src/mcp/server.js';
const MCP_REQUIRE_WHITELIST = ['../host/api.js', 'crypto', 'fs', 'path', 'readline', 'util'];
const MCP_FORBIDDEN = [
  { word: 'readFileSync', re: /\breadFileSync\b/g },
  { word: 'createReadStream', re: /\bcreateReadStream\b/g },
  { word: 'fs.open', re: /\bfs\.open(?:Sync)?\b/g },
  { word: 'readFile', re: /\breadFile\b/g },
];

function scanMcpServer(file, text, hits) {
  for (const p of MCP_FORBIDDEN) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(text)) !== null) {
      pushHit(hits, 'mcp-server', file, text, m.index, p.word);
    }
  }
  REQUIRE_RE.lastIndex = 0;
  let m;
  while ((m = REQUIRE_RE.exec(text)) !== null) {
    if (!MCP_REQUIRE_WHITELIST.includes(m[2])) {
      pushHit(hits, 'mcp-server', file, text, m.index, 'require:' + m[2]);
    }
  }
  DYNAMIC_REQUIRE_RE.lastIndex = 0;
  while ((m = DYNAMIC_REQUIRE_RE.exec(text)) !== null) {
    pushHit(hits, 'mcp-server', file, text, m.index, 'dynamic-require');
  }
}

// ---------- 规则 5：workbench/server.js require 白名单 + 仅绑定 127.0.0.1 ----------
const WB_SERVER_FILE = 'workbench/server.js';
// 2027-01-01 结构编辑（ADR-0032 D3）：放行 crypto（sha256）与 ../src/core/loader.js（语言层校验）；仍仅绑定 127.0.0.1
// 2027-01-02 规则书工作台应用层：放行 ../src/app/projects.js（工程/历史快照的纯文件存取，只用 fs/path，不碰引擎）
const WB_SERVER_REQUIRE_WHITELIST = ['http', 'fs', 'path', 'crypto', '../src/host/api.js', '../src/core/loader.js', '../src/app/projects.js'];

function scanWorkbenchServer(file, text, hits) {
  REQUIRE_RE.lastIndex = 0;
  let m;
  while ((m = REQUIRE_RE.exec(text)) !== null) {
    if (!WB_SERVER_REQUIRE_WHITELIST.includes(m[2])) {
      pushHit(hits, 'workbench-server', file, text, m.index, 'require:' + m[2]);
    }
  }
  DYNAMIC_REQUIRE_RE.lastIndex = 0;
  while ((m = DYNAMIC_REQUIRE_RE.exec(text)) !== null) {
    pushHit(hits, 'workbench-server', file, text, m.index, 'dynamic-require');
  }
  // 仅绑定 127.0.0.1
  const bindOk = /HOST_BIND\s*=\s*['"]127\.0\.0\.1['"]/.test(text);
  if (!bindOk) {
    const idx = text.indexOf('HOST_BIND');
    pushHit(hits, 'workbench-server', file, text, idx >= 0 ? idx : 0, 'host-bind');
  }
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/\.listen\s*\(/.test(lines[i]) && !/HOST_BIND/.test(lines[i])) {
      const offset = lines.slice(0, i).join('\n').length + (i > 0 ? 1 : 0);
      pushHit(hits, 'workbench-server', file, text, offset, 'listen-without-127.0.0.1');
    }
  }
  const zeroRe = /['"]0\.0\.0\.0['"]/g;
  while ((m = zeroRe.exec(text)) !== null) {
    pushHit(hits, 'workbench-server', file, text, m.index, 'listen-0.0.0.0');
  }
}

// ---------- 文件遍历 ----------
function walk(root, relDir, out) {
  const abs = path.join(root, relDir);
  if (!fs.existsSync(abs)) return;
  const entries = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const ent of entries) {
    const rel = relDir ? relDir + '/' + ent.name : ent.name;
    if (ent.isDirectory()) walk(root, rel, out);
    else if (ent.isFile()) out.push(rel);
  }
}

function scanAll(root) {
  const hits = [];
  const scanned = { files: 0, rules: [] };

  // 规则 1：src/ 全部源码
  const srcFiles = [];
  walk(root, 'src', srcFiles);
  scanned.rules.push('game-terms(src/**)');
  for (const rel of srcFiles) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    scanned.files++;
    const before = hits.length;
    scanGameTerms(rel, text, hits);
    if (IO_DIRS.some(d => rel.startsWith(d))) {
      if (before === hits.length) scanned.rules.push('engine-io:' + rel);
      scanEngineIo(rel, text, hits);
    }
  }

  // 规则 3：workbench/public/**
  const pubFiles = [];
  walk(root, 'workbench/public', pubFiles);
  scanned.rules.push('workbench-public(workbench/public/**)');
  for (const rel of pubFiles) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    scanned.files++;
    scanPublic(rel, text, hits);
  }

  // 规则 4：src/mcp/server.js
  const mcpAbs = path.join(root, MCP_FILE);
  scanned.rules.push('mcp-server(' + MCP_FILE + ')');
  if (fs.existsSync(mcpAbs)) {
    scanned.files++;
    scanMcpServer(MCP_FILE, fs.readFileSync(mcpAbs, 'utf8'), hits);
  } else {
    hits.push({ rule: 'mcp-server', file: MCP_FILE, line: 1, word: 'missing-file' });
  }

  // 规则 5：workbench/server.js
  const wbAbs = path.join(root, WB_SERVER_FILE);
  scanned.rules.push('workbench-server(' + WB_SERVER_FILE + ')');
  if (fs.existsSync(wbAbs)) {
    scanned.files++;
    scanWorkbenchServer(WB_SERVER_FILE, fs.readFileSync(wbAbs, 'utf8'), hits);
  } else {
    hits.push({ rule: 'workbench-server', file: WB_SERVER_FILE, line: 1, word: 'missing-file' });
  }

  hits.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1
    : (a.line !== b.line ? a.line - b.line : (a.word < b.word ? -1 : a.word > b.word ? 1 : 0))));
  return { hits, scanned };
}

// ---------- 自检（内存夹具，不写盘）：每条规则至少触发一次，干净样本零命中 ----------
function selfTest() {
  const cases = [];
  function expectHit(name, fn, word) {
    const hits = [];
    fn(hits);
    cases.push({ name, ok: hits.some(h => h.word.toLowerCase() === String(word).toLowerCase()), hits: hits.map(h => h.word) });
  }
  function expectClean(name, fn) {
    const hits = [];
    fn(hits);
    cases.push({ name, ok: hits.length === 0, hits: hits.map(h => h.word) });
  }
  expectHit('game-terms.sword', h => scanGameTerms('src/x.js', '// use a Sword here\n', h), 'Sword');
  expectHit('game-terms.word-boundary', h => { scanGameTerms('src/x.js', 'const discarded = 1; // cards\n', h); }, 'cards');
  expectClean('game-terms.clean', h => scanGameTerms('src/x.js', 'const item = { score: 1, level: 2 };\n', h));
  expectHit('engine-io.fs', h => scanEngineIo('src/core/x.js', "const fs = require('fs');\n", h), 'fs');
  expectHit('engine-io.node-prefix', h => scanEngineIo('src/sema/x.js', "require('node:child_process');\n", h), 'node:child_process');
  expectClean('engine-io.clean', h => scanEngineIo('src/core/x.js', "const p = require('./parser.js');\n", h));
  expectHit('public.innerHTML', h => scanPublic('workbench/public/app.js', 'el.innerHTML = x;\n', h), 'innerHTML');
  expectHit('public.http', h => scanPublic('workbench/public/index.html', '<script src="https://evil.example/x.js"></script>\n', h), 'http(s)://');
  expectHit('public.require', h => scanPublic('workbench/public/app.js', "const c = require('../src/core/a.js');\n", h), 'require(');
  expectClean('public.clean', h => scanPublic('workbench/public/app.js', "fetch('/api/invoke');\n", h));
  expectHit('mcp.readFileSync', h => scanMcpServer(MCP_FILE, "const t = fs.readFileSync(p, 'utf8');\n", h), 'readFileSync');
  expectHit('mcp.require-whitelist', h => scanMcpServer(MCP_FILE, "require('child_process');\n", h), 'require:child_process');
  expectClean('mcp.clean', h => scanMcpServer(MCP_FILE, "require('crypto');\nrequire('../host/api.js');\nfs.appendFileSync(p, 'x');\n", h));
  expectHit('wb.listen', h => scanWorkbenchServer(WB_SERVER_FILE, "server.listen(port, () => {});\n", h), 'listen-without-127.0.0.1');
  expectHit('wb.require', h => scanWorkbenchServer(WB_SERVER_FILE, "require('../src/runtime/runtime.js');\n", h), 'require:../src/runtime/runtime.js');
  expectClean('wb.clean', h => scanWorkbenchServer(WB_SERVER_FILE, "const HOST_BIND = '127.0.0.1';\nrequire('http');\nserver.listen(p, HOST_BIND);\n", h));
  const failed = cases.filter(c => !c.ok);
  return { ok: failed.length === 0, total: cases.length, failed: failed.length, cases };
}

// ---------- 主流程 ----------
function main() {
  if (SELF_TEST) {
    const st = selfTest();
    if (JSON_OUT) process.stdout.write(JSON.stringify(st, null, 2) + '\n');
    else {
      for (const c of st.cases) console.log(`${c.ok ? 'ok' : 'FAIL'} ${c.name}${c.ok ? '' : ' hits=' + JSON.stringify(c.hits)}`);
      console.log(`SCAN-SELF-TEST total=${st.total} failed=${st.failed}`);
    }
    process.exitCode = st.ok ? 0 : 1;
    return;
  }

  const res = scanAll(ROOT);
  const out = {
    tool: 'scan-no-game-terms',
    root: ROOT,
    ok: res.hits.length === 0,
    files: res.scanned.files,
    rules: res.scanned.rules,
    gameTermsCount: GAME_TERMS.length,
    hits: res.hits,
  };
  if (JSON_OUT) {
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  } else {
    for (const h of res.hits) console.log(`${h.file}:${h.line}:${h.word} [${h.rule}]`);
    console.log(`SCAN ${out.ok ? 'PASS' : 'FAIL'} files=${out.files} hits=${res.hits.length}`);
  }
  process.exitCode = out.ok ? 0 : 1;
}

main();
