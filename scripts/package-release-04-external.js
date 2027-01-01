#!/usr/bin/env node
'use strict';

/**
 * CHALK 0.4 对外分发包打包脚本（阶段 4 / P1-2；按 docs/README.md「对外文档清单」与「不进对外包」边界拆分）
 *
 * 内部构建/测试包（scripts/package-release-04.js）含 tests 各套件目录、prototypes/、docs/0.2/、docs/archive/、docs/trial/ 等内部材料，
 * 只用于内部验证与复跑，不直接对外交付。本脚本产出**对外分发包**：仅含四件交付物运行/使用所需文件与对外文档，
 * 不含内部过程材料（tests 各套件目录、prototypes/、video/、archive/、docs/0.2/**、docs/archive/**、docs/audit/**、docs/trial/**）。
 *
 * 用法：node scripts/package-release-04-external.js [--out <dir>] [--no-smoke] [--json]
 *   --out <dir>  输出目录（缺省 dist/chalk-0.4.0-external；zip 落在同级 <dir>.zip）
 *   --no-smoke   跳过 zip 解压副本冒烟
 *   --json       输出 JSON 摘要
 *
 * 口径：对外交付清单完成前（BL-40 未签字）状态为「0.4（内部发布，对外发行准备中）」，不得称已对外发行/1.0。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PACKAGE_NAME = 'chalk';
const PACKAGE_VERSION = '0.4.0';
const RELEASE_VERSION = '0.4';
const RELEASE_STATUS = 'external-package';
const DELIVERY_STAGE = '0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）';
const MANIFEST_SCHEMA = 'chalk-release-package/1';
const DEFAULT_OUT_REL = `dist/${PACKAGE_NAME}-${PACKAGE_VERSION}-external`;

const INCLUDE_DIRS = [
  'src', 'lib', 'workbench', 'migrations', 'plugins/rider-chalk',
  'examples', 'examples-v0.2', 'examples-v0.3', 'examples-v0.4',
  'docs/spec', 'docs/adr', 'docs/manual', 'docs/requirements',
];

const INCLUDE_FILES = [
  'README.md', 'LICENSE', 'NOTICE', '.gitattributes',
  'docs/README.md', 'docs/CHARTER.md', 'docs/CHALK-0.2-GOALS.md', 'docs/CHALK-TUTORIAL.md',
  'docs/HOST-API-V1.md', 'docs/ERROR-CODES.md', 'docs/VERSIONING.md',
  'docs/WORKBENCH-MANUAL.md', 'docs/MCP-INTEGRATION.md',
  'docs/RELEASE-NOTES-v0.1.md', 'docs/RELEASE-NOTES-v0.2.md',
  'docs/RELEASE-NOTES-v0.3.md', 'docs/RELEASE-NOTES-v0.4.md',
  'scripts/save-relabel.js',
];

/** 明确不进对外包的前缀（内部过程材料与测试/原型；内部构建包才包含它们）。 */
const EXTERNAL_EXCLUDED = [
  'tests/', 'tests-v0.2/', 'tests-v0.3/', 'tests-v0.4/', 'tests-r5/', 'tests-p2/',
  'prototypes/', 'video/', 'archive/',
  'docs/0.2/', 'docs/archive/', 'docs/audit/', 'docs/trial/',
  'scripts/package-release-04.js', 'scripts/package-release-04-external.js',
  'scripts/package-release.js', 'scripts/package-release-03.js',
];

const REQUIRED = [
  'LICENSE', 'NOTICE', 'README.md',
  'src/cli.js', 'src/host/api.js', 'src/core/lang.js',
  'lib/README.md', 'lib/geo.chalk',
  'docs/spec/CHALK-SPEC-v0.4.md', 'docs/RELEASE-NOTES-v0.4.md',
  'docs/HOST-API-V1.md', 'docs/ERROR-CODES.md', 'docs/WORKBENCH-MANUAL.md',
  'docs/manual/workbench.html',
  'examples-v0.4/tictactoe/system.chalk', 'examples-v0.4/tictactoe/content.chalkc',
  'examples-v0.4/five-games/tetris/system.chalk',
  'examples-v0.4/gomoku/system.chalk', 'examples-v0.4/gomoku/content.chalkc',
  'examples-v0.4/blackjack/system.chalk', 'examples-v0.4/blackjack/content.chalkc',
  'examples-v0.4/workshop/system.chalk', 'examples-v0.4/workshop/content.chalkc',
  'examples-v0.4/darkhand/system.chalk', 'examples-v0.4/darkhand/content.chalkc',
  'workbench/server.js', 'workbench/public/index.html',
  'plugins/rider-chalk/README.md',
];

const SKIP_DIR_NAMES = new Set(['build', 'dist', '.gradle', '.intellijPlatform', '.idea', 'node_modules', '__pycache__', '.git', '.chalk-tmp']);
const SKIP_FILE_RE = /(\.log|\.tmp|\.bak|\.bkp)$/i;

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function skipDir(name) {
  return SKIP_DIR_NAMES.has(name) || name.startsWith('.tmp');
}

function walkFiles(relDir, out) {
  const abs = path.join(ROOT, relDir);
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = `${relDir}/${ent.name}`;
    if (ent.isDirectory()) {
      if (skipDir(ent.name)) continue;
      walkFiles(rel, out);
    } else if (ent.isFile()) {
      if (SKIP_FILE_RE.test(ent.name)) continue;
      out.push(rel);
    }
  }
  return out;
}

function collectFiles() {
  const set = new Set(INCLUDE_FILES.filter((rel) => fs.existsSync(path.join(ROOT, rel))));
  for (const dir of INCLUDE_DIRS) {
    for (const rel of walkFiles(dir, [])) {
      if (/\.tmp-/i.test(rel)) continue;
      if (EXTERNAL_EXCLUDED.some((pre) => (pre.endsWith('/') ? rel.startsWith(pre) : rel === pre))) continue;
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
      out.out = path.resolve(ROOT, v);
    } else if (a.startsWith('--out=')) {
      out.out = path.resolve(ROOT, a.slice('--out='.length));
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

const USAGE = `用法: node scripts/package-release-04-external.js [--out <dir>] [--no-smoke] [--json]
  --out <dir>  输出目录（缺省 ${DEFAULT_OUT_REL}）；zip 落在同级 <dir>.zip
  --no-smoke   跳过 zip 解压副本冒烟
  --json       输出 JSON 摘要
`;

function isOwnPackage(dir) {
  const mf = path.join(dir, 'MANIFEST.json');
  if (!fs.existsSync(mf)) return false;
  try {
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    return m && m.schema === MANIFEST_SCHEMA && m.releaseStatus === RELEASE_STATUS;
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

// ------------------------------------------------------------------ ZIP（与 package-release-04.js 同实现：store/deflate + CRC32；固定时间戳）

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 31;

function buildZip(entries) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    let method = 8;
    let comp = zlib.deflateRawSync(data, { level: 9 });
    if (comp.length >= data.length) { method = 0; comp = data; }
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, comp);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(DOS_TIME, 12);
    cd.writeUInt16LE(DOS_DATE, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat(chunks.concat([cdBuf, eocd]));
}

function extractZip(zipBuf, destDir) {
  let p = 0;
  let count = 0;
  while (p + 4 <= zipBuf.length && zipBuf.readUInt32LE(p) === 0x04034b50) {
    const method = zipBuf.readUInt16LE(p + 8);
    const compSize = zipBuf.readUInt32LE(p + 18);
    const uncompSize = zipBuf.readUInt32LE(p + 22);
    const nameLen = zipBuf.readUInt16LE(p + 26);
    const extraLen = zipBuf.readUInt16LE(p + 28);
    const name = zipBuf.slice(p + 30, p + 30 + nameLen).toString('utf8');
    if (name.includes('..') || path.isAbsolute(name)) throw new Error(`zip 条目路径非法: ${name}`);
    const dataStart = p + 30 + nameLen + extraLen;
    const comp = zipBuf.slice(dataStart, dataStart + compSize);
    const data = method === 0 ? comp : zlib.inflateRawSync(comp);
    if (data.length !== uncompSize) throw new Error(`zip 条目解压大小不符: ${name}`);
    const outPath = path.join(destDir, ...name.split('/'));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, data);
    p = dataStart + compSize;
    count++;
  }
  if (count === 0) throw new Error('zip 解压未读到任何条目');
  return count;
}

// ------------------------------------------------------------------ 冒烟（解压副本）

function runNode(cwd, args) {
  const childEnv = Object.assign({}, process.env);
  delete childEnv.CHALK_LANG;
  const r = spawnSync(process.execPath, args, {
    cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: childEnv,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function parseJson(text) {
  try { return JSON.parse(text); } catch (e) { return null; }
}

function externalSmoke(outDir) {
  const steps = [];
  const fail = (name, detail) => ({ ok: false, steps, failed: { name, detail } });

  // 1) 0.4 validate：tictactoe
  const v04 = runNode(outDir, ['src/cli.js', 'validate', '--lang', '0.4', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--json']);
  const j04 = parseJson(v04.stdout);
  const ok04 = v04.status === 0 && j04 && j04.ok === true && j04.data && j04.data.valid === true
    && j04.data.summary && j04.data.summary.languageVersion === '0.4';
  steps.push({ name: 'validate-0.4-tictactoe', ok: ok04 });
  if (!ok04) return fail('validate-0.4-tictactoe', v04.stdout.slice(0, 300) + v04.stderr.slice(0, 300));

  // 2) 0.4 validate：五类游戏示例之一（tetris）
  const vf = runNode(outDir, ['src/cli.js', 'validate', '--lang', '0.4', '--system', 'examples-v0.4/five-games/tetris/system.chalk', '--content', 'examples-v0.4/five-games/tetris/content.chalkc', '--json']);
  const jf = parseJson(vf.stdout);
  const okf = vf.status === 0 && jf && jf.ok === true && jf.data && jf.data.valid === true;
  steps.push({ name: 'validate-0.4-tetris', ok: okf });
  if (!okf) return fail('validate-0.4-tetris', vf.stdout.slice(0, 300) + vf.stderr.slice(0, 300));

  // 3) 0.4 命令执行：tictactoe place
  const ex = runNode(outDir, ['src/cli.js', 'run', '--lang', '0.4', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--command', 'place', '--args', '{"x":2,"y":1,"m":"O"}', '--execute', '--expected-revision', '0', '--request-id', 'ext-smoke-04', '--json']);
  const je = parseJson(ex.stdout);
  const res = je && je.data && je.data.result;
  const okEx = ex.status === 0 && je && je.ok === true && res && res.status === 'committed';
  steps.push({ name: 'execute-0.4-place', ok: okEx });
  if (!okEx) return fail('execute-0.4-place', ex.stdout.slice(0, 400) + ex.stderr.slice(0, 300));

  // 4) 法务材料在位
  const okLic = fs.existsSync(path.join(outDir, 'LICENSE')) && fs.existsSync(path.join(outDir, 'NOTICE'));
  steps.push({ name: 'license-notice', ok: okLic });
  if (!okLic) return fail('license-notice', 'LICENSE / NOTICE 缺失');

  return { ok: true, steps };
}

// ------------------------------------------------------------------ main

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
  const missing = REQUIRED.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  if (missing.length) {
    process.stderr.write(`PACK FAIL: 缺少对外分发包必需文件: ${missing.join(', ')}\n`);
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
  // 防御：任何排除前缀都不得进入对外包
  const leaked = files.filter((f) => EXTERNAL_EXCLUDED.some((pre) => (pre.endsWith('/') ? f.path.startsWith(pre) : f.path === pre)));
  if (leaked.length) {
    process.stderr.write(`PACK FAIL: 对外包混入内部材料: ${leaked.slice(0, 10).map((f) => f.path).join(', ')}\n`);
    process.exit(1);
  }

  let gitRev = null;
  let gitRevFull = null;
  let dirty = null;
  try {
    const r = spawnSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' });
    if (r.status === 0) gitRev = (r.stdout || '').trim();
    const rf = spawnSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
    if (rf.status === 0) gitRevFull = (rf.stdout || '').trim();
    const rst = spawnSync('git', ['-C', ROOT, 'status', '--porcelain'], { encoding: 'utf8' });
    if (rst.status === 0) dirty = (rst.stdout || '').trim() !== '';
  } catch (e) { /* git 不可用时忽略 */ }
  const filesDigest = sha256(files.map((f) => `${f.sha256}  ${f.path}\n`).join(''));
  const SOURCE_DIGEST_SCOPE = ['src/', 'lib/', 'workbench/', 'examples-v0.4/', 'docs/spec/', 'plugins/rider-chalk/'];
  const sourceDigest = sha256(files
    .filter((f) => SOURCE_DIGEST_SCOPE.some((p) => f.path.startsWith(p)))
    .map((f) => `${f.sha256}  ${f.path}\n`).join(''));
  const manifest = {
    schema: MANIFEST_SCHEMA,
    name: PACKAGE_NAME,
    version: PACKAGE_VERSION,
    releaseVersion: RELEASE_VERSION,
    releaseStatus: RELEASE_STATUS,
    deliveryStage: DELIVERY_STAGE,
    languageVersions: {
      default: '0.4',
      available: ['0.1', '0.2', '0.3', '0.4'],
      sourceEditions: ['0.1', '0.2', '0.3', '0.4'],
    },
    gitRevision: gitRev,
    gitRevisionFull: gitRevFull,
    dirty,
    sourceDigest,
    sourceDigestScope: SOURCE_DIGEST_SCOPE,
    node: process.version,
    layout: {
      spec: 'docs/spec/CHALK-SPEC-v0.4.md',
      releaseNotes: 'docs/RELEASE-NOTES-v0.4.md',
      cli: 'src/cli.js',
      lib: 'lib/',
      examplesV04: 'examples-v0.4/',
      workbench: 'workbench/',
      plugin: 'plugins/rider-chalk/',
      license: 'LICENSE',
      notice: 'NOTICE',
    },
    excludedPrefixes: EXTERNAL_EXCLUDED,
    verify: {
      validate: 'node src/cli.js validate --lang 0.4 --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc --json',
      run: 'node src/cli.js run --lang 0.4 --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc --command place --args \'{"x":2,"y":1,"m":"O"}\' --execute --expected-revision 0 --json',
      workbench: 'node workbench/server.js --root examples-v0.4/tictactoe --port 8787',
    },
    totals: { files: files.length, bytes: totalBytes },
    filesDigest,
    files,
  };
  fs.writeFileSync(path.join(outDir, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const pkgBase = path.basename(outDir);
  const zipPath = `${outDir}.zip`;
  const zipEntries = files.map((f) => ({ name: `${pkgBase}/${f.path}`, data: fs.readFileSync(path.join(outDir, ...f.path.split('/'))) }));
  zipEntries.push({ name: `${pkgBase}/MANIFEST.json`, data: fs.readFileSync(path.join(outDir, 'MANIFEST.json')) });
  const zipBuf = buildZip(zipEntries);
  fs.writeFileSync(zipPath, zipBuf);

  let smoke = null;
  if (!args.noSmoke) {
    const smokeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chalk-ext04-smoke-'));
    try {
      extractZip(zipBuf, smokeRoot);
      smoke = externalSmoke(path.join(smokeRoot, pkgBase));
    } finally {
      try { fs.rmSync(smokeRoot, { recursive: true, force: true }); } catch (e) { /* Windows 偶发占用时保留 */ }
    }
    if (!smoke.ok) {
      process.stderr.write(`PACK FAIL: 对外包冒烟未通过 ${JSON.stringify(smoke)}\n`);
      process.exit(1);
    }
  }

  const manifestSha = sha256(fs.readFileSync(path.join(outDir, 'MANIFEST.json')));
  const zipSha = sha256(zipBuf);
  const relOut = path.relative(ROOT, outDir).split(path.sep).join('/');
  const relZip = path.relative(ROOT, zipPath).split(path.sep).join('/');
  const result = {
    out: relOut,
    zip: relZip,
    releaseStatus: RELEASE_STATUS,
    files: manifest.totals.files,
    bytes: totalBytes,
    zipEntries: zipEntries.length,
    zipBytes: zipBuf.length,
    filesDigest,
    sourceDigest,
    manifestSha256: manifestSha,
    zipSha256: zipSha,
    smoke,
  };
  if (args.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(`PACK PASS files=${result.files} bytes=${totalBytes} out=${relOut} zip=${relZip} zipBytes=${zipBuf.length} zipEntries=${zipEntries.length} filesDigest=${filesDigest.slice(0, 16)} manifestSha256=${manifestSha.slice(0, 16)}\n`);
    process.stdout.write(`PACK EXT_STATUS=${RELEASE_STATUS} deliveryStage=${DELIVERY_STAGE}\n`);
    if (smoke) process.stdout.write(`PACK SMOKE ${smoke.steps.map((s) => `${s.name}=${s.ok ? 'ok' : 'FAIL'}`).join(' ')}\n`);
  }
}

main().catch((e) => {
  process.stderr.write(`PACK FAIL: ${e && e.stack ? e.stack : e}\n`);
  process.exit(1);
});
