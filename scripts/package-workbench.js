#!/usr/bin/env node
'use strict';

/**
 * CHALK Workbench 本地 Web 打包脚本（R5-5；D11=B 本地 Web）
 *
 * 形态：零构建、零第三方依赖——把运行所需的最小文件集合拷贝到目标目录并生成
 * 带 SHA-256 清单的 MANIFEST.json 与 start 脚本；默认对打包结果做两次真实启动冒烟
 * （缺省写模式启动、--readonly 只读启动，分别 GET /api/mode 与 GET / 校验）。
 *
 * 用法：node scripts/package-workbench.js [--out <dir>] [--no-smoke] [--json]
 *   --out <dir>  输出目录（缺省 dist/chalk-workbench-v0.4；相对仓库根解析）
 *   --no-smoke   跳过打包后启动冒烟
 *   --json       以 JSON 输出结果摘要
 *
 * 约束：不写入 dist 之外的任何位置；若目标目录已存在且不像本脚本产物（缺 MANIFEST.json）则拒绝覆盖。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PACKAGE_NAME = 'chalk-workbench';
const PACKAGE_VERSION = '0.4.0';
const MANIFEST_SCHEMA = 'chalk-workbench-package/1';
const DEFAULT_OUT_REL = `dist/${PACKAGE_NAME}-v0.4`;

/** 运行所需文件集合（目录递归 / 单文件），按相对仓库根的 POSIX 路径输出。 */
const INCLUDE_DIRS = ['src', 'workbench', 'lib', 'examples-v0.4', 'examples'];
const INCLUDE_FILES = ['migrations/chalk-migrations.json', 'README.md', 'docs/WORKBENCH-MANUAL.md', 'docs/manual/workbench.html'];
/** workbench 目录只打包运行所需文件（不含版本库元数据/临时文件）。 */
const WORKBENCH_ALLOW = new Set(['workbench/server.js', 'workbench/public/index.html', 'workbench/public/app.js', 'workbench/public/styles.css']);

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walkFiles(relDir, out) {
  const abs = path.join(ROOT, relDir);
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = `${relDir}/${ent.name}`;
    if (ent.isDirectory()) walkFiles(rel, out);
    else if (ent.isFile()) out.push(rel);
  }
  return out;
}

function collectFiles() {
  const set = new Set(INCLUDE_FILES.filter((rel) => fs.existsSync(path.join(ROOT, rel))));
  for (const dir of INCLUDE_DIRS) {
    for (const rel of walkFiles(dir, [])) {
      if (dir === 'workbench' && !WORKBENCH_ALLOW.has(rel)) continue;
      if (/\.tmp$/i.test(rel) || rel.includes('/.tmp')) continue;
      set.add(rel);
    }
  }
  return Array.from(set).sort();
}

function parseArgv(argv) {
  const out = { out: path.join(ROOT, DEFAULT_OUT_REL), noSmoke: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') {
      const v = argv[++i];
      if (!v) throw new Error('--out 需要目录参数');
      out.out = path.resolve(v);
    } else if (a.startsWith('--out=')) {
      out.out = path.resolve(a.slice('--out='.length));
    } else if (a === '--no-smoke') {
      out.noSmoke = true;
    } else if (a === '--json') {
      out.json = true;
    } else if (a === '--help' || a === '-h') {
      out.help = true;
    } else {
      throw new Error(`未知参数: ${a}`);
    }
  }
  return out;
}

const USAGE = `用法: node scripts/package-workbench.js [--out <dir>] [--no-smoke] [--json]
  --out <dir>  输出目录（缺省 ${DEFAULT_OUT_REL}）
  --no-smoke   跳过打包后启动冒烟
  --json       输出 JSON 摘要
`;

function isOwnPackage(dir) {
  const mf = path.join(dir, 'MANIFEST.json');
  if (!fs.existsSync(mf)) return false;
  try {
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    return m && m.schema === MANIFEST_SCHEMA;
  } catch (e) {
    return false;
  }
}

function copyFile(rel, outDir) {
  const src = path.join(ROOT, rel);
  const dst = path.join(outDir, ...rel.split('/'));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function writeLaunchers(outDir) {
  const cmd = '@echo off\r\nnode "%~dp0..\\workbench\\server.js" %*\r\n';
  const sh = '#!/bin/sh\nexec node "$(dirname "$0")/../workbench/server.js" "$@"\n';
  fs.mkdirSync(path.join(outDir, 'bin'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'bin', 'chalk-workbench.cmd'), cmd, 'utf8');
  fs.writeFileSync(path.join(outDir, 'bin', 'chalk-workbench.sh'), sh, 'utf8');
}

function startServerSmoke(outDir, extraArgs, expectMode) {
  return new Promise((resolve, reject) => {
    const serverPath = path.join(outDir, 'workbench', 'server.js');
    const rootDir = path.join(outDir, 'examples-v0.4', 'tictactoe');
    const child = spawn(process.execPath, [serverPath, '--root', rootDir, '--port', '0'].concat(extraArgs || []), {
      cwd: outDir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let done = false;
    const timer = setTimeout(() => finish(new Error(`打包冒烟超时（stdout=${stdout.trim()} stderr=${stderr.trim()}）`)), 10000);

    function finish(err, result) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { child.kill(); } catch (e) { /* ignore */ }
      if (err) reject(err);
      else resolve(result);
    }

    child.stdout.on('data', async (chunk) => {
      if (done) return;
      stdout += chunk.toString('utf8');
      const m = stdout.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (!m) return;
      try {
        const base = `http://127.0.0.1:${m[1]}`;
        const modeResp = await fetch(`${base}/api/mode`);
        const mode = await modeResp.json();
        const indexResp = await fetch(`${base}/`);
        const html = await indexResp.text();
        const expectWrite = expectMode === 'write';
        const methods = Array.isArray(mode.writeMethods) ? mode.writeMethods : [];
        finish(null, {
          ok: modeResp.status === 200 && mode.ok === true && mode.mode === expectMode
            && (expectWrite ? methods.length > 0 : methods.length === 0)
            && indexResp.status === 200 && html.includes('CHALK 规则书工作台'),
          modeStatus: modeResp.status,
          mode: mode.mode,
          writeMethods: methods,
          indexStatus: indexResp.status,
        });
      } catch (e) {
        finish(e);
      }
    });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    child.on('error', (e) => finish(e));
    child.on('exit', (code) => {
      if (!done && !stdout.includes('http://127.0.0.1:')) {
        finish(new Error(`打包冒烟提前退出 code=${code} stderr=${stderr.trim()}`));
      }
    });
  });
}

async function main() {
  let args;
  try {
    args = parseArgv(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`${e.message}\n${USAGE}`);
    process.exit(2);
  }
  if (args.help) {
    process.stdout.write(USAGE);
    return;
  }
  if (!fs.existsSync(path.join(ROOT, 'docs', 'WORKBENCH-MANUAL.md'))) {
    process.stderr.write('缺少 docs/WORKBENCH-MANUAL.md，无法打包（用户手册必须随包）\n');
    process.exit(1);
  }
  const outDir = args.out;
  if (fs.existsSync(outDir)) {
    const entries = fs.readdirSync(outDir);
    if (entries.length > 0 && !isOwnPackage(outDir)) {
      process.stderr.write(`目标目录已存在且不是本脚本产物（缺 MANIFEST.json），拒绝覆盖: ${outDir}\n`);
      process.exit(1);
    }
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outDir, { recursive: true });

  const rels = collectFiles();
  const files = [];
  let totalBytes = 0;
  for (const rel of rels) {
    copyFile(rel, outDir);
    const buf = fs.readFileSync(path.join(ROOT, rel));
    totalBytes += buf.length;
    files.push({ path: rel, bytes: buf.length, sha256: sha256(buf) });
  }
  writeLaunchers(outDir);
  for (const rel of ['bin/chalk-workbench.cmd', 'bin/chalk-workbench.sh']) {
    const buf = fs.readFileSync(path.join(outDir, ...rel.split('/')));
    totalBytes += buf.length;
    files.push({ path: rel, bytes: buf.length, sha256: sha256(buf) });
  }
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  let gitRev = null;
  try {
    const r = require('child_process').spawnSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' });
    if (r.status === 0) gitRev = (r.stdout || '').trim();
  } catch (e) { /* git 不可用时忽略 */ }
  const filesDigest = sha256(files.map((f) => `${f.sha256}  ${f.path}\n`).join(''));
  const manifest = {
    schema: MANIFEST_SCHEMA,
    name: PACKAGE_NAME,
    version: PACKAGE_VERSION,
    gitRevision: gitRev,
    node: process.version,
    layout: {
      server: 'workbench/server.js',
      launchers: ['bin/chalk-workbench.cmd', 'bin/chalk-workbench.sh'],
      manual: 'docs/WORKBENCH-MANUAL.md',
      examples: 'examples-v0.4/',
    },
    start: {
      default: 'bin/chalk-workbench.cmd --root examples-v0.4/tictactoe --port 8787',
      readonly: 'bin/chalk-workbench.cmd --root examples-v0.4/tictactoe --port 8787 --readonly',
      url: 'http://127.0.0.1:8787',
    },
    totals: { files: files.length, bytes: totalBytes },
    filesDigest,
    files,
  };
  fs.writeFileSync(path.join(outDir, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  let smoke = null;
  let smokeReadonly = null;
  if (!args.noSmoke) {
    smoke = await startServerSmoke(outDir, [], 'write');
    if (!smoke.ok) {
      process.stderr.write(`PACK FAIL: 打包后启动冒烟（缺省写模式）未通过 ${JSON.stringify(smoke)}\n`);
      process.exit(1);
    }
    smokeReadonly = await startServerSmoke(outDir, ['--readonly'], 'readonly');
    if (!smokeReadonly.ok) {
      process.stderr.write(`PACK FAIL: 打包后启动冒烟（--readonly）未通过 ${JSON.stringify(smokeReadonly)}\n`);
      process.exit(1);
    }
  }

  const manifestSha = sha256(fs.readFileSync(path.join(outDir, 'MANIFEST.json')));
  const relOut = path.relative(ROOT, outDir).split(path.sep).join('/');
  if (args.json) {
    process.stdout.write(JSON.stringify({ out: relOut, files: manifest.totals.files, bytes: totalBytes, filesDigest, manifestSha256: manifestSha, smoke, smokeReadonly }, null, 2) + '\n');
  } else {
    process.stdout.write(`PACK PASS files=${manifest.totals.files} bytes=${totalBytes} out=${relOut} filesDigest=${filesDigest.slice(0, 16)} manifestSha256=${manifestSha.slice(0, 16)}\n`);
    if (smoke) process.stdout.write(`PACK SMOKE mode=${smoke.mode} modeStatus=${smoke.modeStatus} writeMethods=${smoke.writeMethods.length} indexStatus=${smoke.indexStatus}\n`);
    if (smokeReadonly) process.stdout.write(`PACK SMOKE readonly mode=${smokeReadonly.mode} modeStatus=${smokeReadonly.modeStatus} writeMethods=${smokeReadonly.writeMethods.length} indexStatus=${smokeReadonly.indexStatus}\n`);
  }
}

main().catch((e) => {
  process.stderr.write(`PACK FAIL: ${e && e.stack ? e.stack : e}\n`);
  process.exit(1);
});
