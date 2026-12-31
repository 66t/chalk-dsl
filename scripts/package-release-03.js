#!/usr/bin/env node
'use strict';

/**
 * CHALK 0.3 发布包打包脚本（0.3 内部发布；R4-5 规范收口后的 0.3 发布物料）
 *
 * 形态：零第三方依赖——把 0.3 内部发布所需的最小自包含文件集合拷贝到目标目录，
 * 生成带逐文件 SHA-256 的 MANIFEST.json，并打成同名 zip（dist/chalk-0.3.0.zip）；
 * 默认对打包结果做一次真实冒烟（0.1/0.2/0.3 CLI validate + 0.3 字段块命令执行 + 0.2 边界演示）。
 *
 * 与 0.2 打包脚本（scripts/package-release.js）相互独立：0.2 发布物料保持原样、可复跑可复建，
 * 本脚本只服务 0.3 内部发布；不修改 0.2 脚本与其清单。
 *
 * 用法：node scripts/package-release-03.js [--out <dir>] [--no-smoke] [--json]
 *   --out <dir>  输出目录（缺省 dist/chalk-0.3.0；相对仓库根解析）；zip 落在同级 <dir>.zip
 *   --no-smoke   跳过打包后冒烟
 *   --json       输出 JSON 摘要
 *
 * 约束：不写入输出目录（及其 zip）之外的任何位置；目标目录已存在且不是本脚本产物（缺 MANIFEST.json）则拒绝覆盖。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PACKAGE_NAME = 'chalk';
const PACKAGE_VERSION = '0.3.0';
const RELEASE_VERSION = '0.3';
const RELEASE_STATUS = 'internal-release';
const MANIFEST_SCHEMA = 'chalk-release-package/1';
const DEFAULT_OUT_REL = `dist/${PACKAGE_NAME}-${PACKAGE_VERSION}`;

/** 运行 / 测试 / 示例 / 插件源码所需目录（递归收集，过滤构建产物与临时目录）。 */
const INCLUDE_DIRS = ['src', 'workbench', 'examples', 'examples-v0.2', 'migrations', 'tests', 'tests-v0.2', 'tests-v0.3', 'scripts', 'plugins'];

/** 随包文档与根文件（白名单，按相对仓库根的 POSIX 路径）。 */
const INCLUDE_FILES = [
  'README.md',
  'docs/README.md',
  'docs/RELEASE-NOTES-v0.3.md',
  'docs/RELEASE-NOTES-v0.2.md',
  'docs/RELEASE-NOTES-v0.1.md',
  'docs/VERSIONING.md',
  'docs/HOST-API-V1.md',
  'docs/ERROR-CODES.md',
  'docs/spec/CHALK-SPEC-v0.1.md',
  'docs/spec/CHALK-SPEC-v0.2.md',
  'docs/spec/CHALK-SPEC-v0.3.md',
  'docs/CHALK-TUTORIAL.md',
  'docs/CHALK-BOOK.md',
  'docs/WORKBENCH-MANUAL.md',
  'docs/MCP-INTEGRATION.md',
  'docs/manual/index.html',
  'docs/0.2/13-SPEC-0.2-DRAFT.md',
  'docs/0.2/14-R4-METAPROG-CHARTER.md',
  'docs/0.2/15-SPEC-0.3-S08-DRAFT.md',
  'docs/0.2/10-ROADMAP.md',
  'docs/0.2/11-DECISIONS.md',
  'docs/0.2/09-EXPRESSION-COST.md',
];

/** 必含文件（缺一则拒绝打包）。 */
const REQUIRED = [
  'src/core/lang.js',
  'src/cli.js',
  'src/persist/relabel.js',
  'scripts/save-relabel.js',
  'docs/spec/CHALK-SPEC-v0.3.md',
  'docs/spec/CHALK-SPEC-v0.2.md',
  'docs/RELEASE-NOTES-v0.3.md',
  'examples-v0.2/battle/system.chalk',
  'tests-v0.3/run.js',
  'tests-v0.3/t42-package.js',
  'tests-v0.3/fixtures/t40/base-block.chalk',
  'tests-v0.3/fixtures/t40/base-block.chalkc',
  'scripts/package-release-03.js',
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
      if (/^tests\/shots\/.*\.json$/.test(rel)) continue;
      out.push(rel);
    }
  }
  return out;
}

function collectFiles() {
  const set = new Set(INCLUDE_FILES.filter((rel) => fs.existsSync(path.join(ROOT, rel))));
  for (const dir of INCLUDE_DIRS) {
    for (const rel of walkFiles(dir, [])) {
      if (!/\.tmp-/i.test(rel)) set.add(rel);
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

const USAGE = `用法: node scripts/package-release-03.js [--out <dir>] [--no-smoke] [--json]
  --out <dir>  输出目录（缺省 ${DEFAULT_OUT_REL}）；zip 落在同级 <dir>.zip
  --no-smoke   跳过打包后冒烟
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

// ------------------------------------------------------------------ ZIP（store/deflate + CRC32；时间戳固定，重建字节一致）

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

// 固定 DOS 时间：2026-12-31 00:00:00（让同内容重建得到相同 zip）
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 31;

function buildZip(entries) {
  // entries: [{ name, data }]，name 用 POSIX 相对路径（含包目录前缀）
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
    local.writeUInt16LE(20, 4);       // version needed
    local.writeUInt16LE(0x0800, 6);   // UTF-8 names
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
    cd.writeUInt16LE(20, 4);          // version made by
    cd.writeUInt16LE(20, 6);          // version needed
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(DOS_TIME, 12);
    cd.writeUInt16LE(DOS_DATE, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);          // extra len
    cd.writeUInt16LE(0, 32);          // comment len
    cd.writeUInt16LE(0, 34);          // disk
    cd.writeUInt16LE(0, 36);          // internal attr
    cd.writeUInt32LE(0, 38);          // external attr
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

// ------------------------------------------------------------------ 冒烟

function runNode(cwd, args, env) {
  const r = spawnSync(process.execPath, args, {
    cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    env: Object.assign({}, process.env, env || {}),
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function parseJson(text) {
  try { return JSON.parse(text); } catch (e) { return null; }
}

function packSmoke(outDir) {
  const steps = [];
  const fail = (name, detail) => ({ ok: false, steps, failed: { name, detail } });

  // 1) 0.1 默认：examples/buy-item validate
  const v01 = runNode(outDir, ['src/cli.js', 'validate', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json'], { CHALK_LANG: '' });
  const j01 = parseJson(v01.stdout);
  const s01 = j01 && j01.data && j01.data.summary;
  const ok01 = v01.status === 0 && j01 && j01.ok === true && j01.data && j01.data.valid === true && s01 && s01.languageVersion === '0.9-r1';
  steps.push({ name: 'validate-0.1', ok: ok01, languageVersion: s01 ? s01.languageVersion : null });
  if (!ok01) return fail('validate-0.1', v01.stdout.slice(0, 300) + v01.stderr.slice(0, 300));

  // 2) 0.2 显式：examples-v0.2/battle validate
  const v02 = runNode(outDir, ['src/cli.js', 'validate', '--lang', '0.2', '--system', 'examples-v0.2/battle/system.chalk', '--content', 'examples-v0.2/battle/content.chalkc', '--json'], { CHALK_LANG: '' });
  const j02 = parseJson(v02.stdout);
  const s02 = j02 && j02.data && j02.data.summary;
  const ok02 = v02.status === 0 && j02 && j02.ok === true && j02.data && j02.data.valid === true && s02
    && s02.languageVersion === '0.2' && s02.rules === 7 && s02.constraints === 0;
  steps.push({ name: 'validate-0.2', ok: ok02, languageVersion: s02 ? s02.languageVersion : null });
  if (!ok02) return fail('validate-0.2', v02.stdout.slice(0, 300) + v02.stderr.slice(0, 300));

  // 3) 0.3 显式：字段块夹具 validate（静态表 1 / 存档表 1 / 规则 2 / 约束 1 / 操作 2 / 命令 2）
  const v03 = runNode(outDir, ['src/cli.js', 'validate', '--lang', '0.3', '--system', 'tests-v0.3/fixtures/t40/base-block.chalk', '--content', 'tests-v0.3/fixtures/t40/base-block.chalkc', '--json'], { CHALK_LANG: '' });
  const j03 = parseJson(v03.stdout);
  const s03 = j03 && j03.data && j03.data.summary;
  const ok03 = v03.status === 0 && j03 && j03.ok === true && j03.data && j03.data.valid === true && s03
    && s03.languageVersion === '0.3' && s03.tables && s03.tables.static === 1 && s03.tables.save === 1
    && s03.rules === 2 && s03.constraints === 1 && s03.operations === 2 && s03.commands === 2;
  steps.push({ name: 'validate-0.3', ok: ok03, languageVersion: s03 ? s03.languageVersion : null });
  if (!ok03) return fail('validate-0.3', v03.stdout.slice(0, 300) + v03.stderr.slice(0, 300));

  // 4) 0.3 字段块生成的 SAVE TABLE 命令执行：Bag.count 2 → 1（committed，无落盘写）
  const ex03 = runNode(outDir, ['src/cli.js', 'execute', '--lang', '0.3', '--system', 'tests-v0.3/fixtures/t40/base-block.chalk', '--content', 'tests-v0.3/fixtures/t40/base-block.chalkc', '--command', 'take', '--args', '{"b":1}', '--json'], { CHALK_LANG: '' });
  const je03 = parseJson(ex03.stdout);
  const res03 = je03 && je03.data && je03.data.result;
  const chg = res03 && Array.isArray(res03.diff) && res03.diff[0] && Array.isArray(res03.diff[0].changed) && res03.diff[0].changed[0];
  const okEx03 = ex03.status === 0 && je03 && je03.ok === true && res03 && res03.status === 'committed'
    && chg && Array.isArray(chg.changes) && chg.changes[0] && chg.changes[0].column === 'count'
    && chg.changes[0].before === 2 && chg.changes[0].after === 1;
  steps.push({ name: 'execute-0.3', ok: okEx03 });
  if (!okEx03) return fail('execute-0.3', ex03.stdout.slice(0, 400) + ex03.stderr.slice(0, 300));

  // 5) 0.2 边界演示（包内 0.2 回归）
  const demo = runNode(outDir, ['scripts/demo-boundary-02.js'], {});
  const okDemo = demo.status === 0 && demo.stdout.includes('DEMO PASS');
  steps.push({ name: 'demo-boundary-02', ok: okDemo });
  if (!okDemo) return fail('demo-boundary-02', demo.stdout.slice(-300) + demo.stderr.slice(-300));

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
    process.stderr.write(`PACK FAIL: 缺少发布必需文件: ${missing.join(', ')}\n`);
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

  let gitRev = null;
  try {
    const r = spawnSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' });
    if (r.status === 0) gitRev = (r.stdout || '').trim();
  } catch (e) { /* git 不可用时忽略 */ }
  const filesDigest = sha256(files.map((f) => `${f.sha256}  ${f.path}\n`).join(''));
  const manifest = {
    schema: MANIFEST_SCHEMA,
    name: PACKAGE_NAME,
    version: PACKAGE_VERSION,
    releaseVersion: RELEASE_VERSION,
    releaseStatus: RELEASE_STATUS,
    languageVersions: {
      default: '0.1',
      available: ['0.1', '0.2', '0.3'],
      sourceEditions: ['0.1', '0.2', '0.3', '0.4'],
      saveField: { '0.1': '0.9-r1', '0.2': '0.2', '0.3': '0.3', '0.4': '0.4' },
    },
    gitRevision: gitRev,
    node: process.version,
    layout: {
      spec: 'docs/spec/CHALK-SPEC-v0.3.md',
      specBase: 'docs/spec/CHALK-SPEC-v0.2.md',
      specV01: 'docs/spec/CHALK-SPEC-v0.1.md',
      releaseNotes: 'docs/RELEASE-NOTES-v0.3.md',
      cli: 'src/cli.js',
      examplesV01: 'examples/',
      examplesV02: 'examples-v0.2/',
      testsV01: 'tests/',
      testsV02: 'tests-v0.2/',
      testsV03: 'tests-v0.3/',
      plugin: 'plugins/rider-chalk/',
      j3Relabel: 'scripts/save-relabel.js',
    },
    verify: {
      suiteV03: 'node tests-v0.3/run.js',
      suiteV02: 'node tests-v0.2/run.js',
      fullRegressionV01: 'node scripts/run-all.js --with-verify',
      demoBoundaryV02: 'node scripts/demo-boundary-02.js',
      saveRelabel: 'node scripts/save-relabel.js',
    },
    totals: { files: files.length, bytes: totalBytes },
    filesDigest,
    files,
  };
  fs.writeFileSync(path.join(outDir, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  // zip：包内全部文件 + MANIFEST.json，前缀取输出目录名
  const pkgBase = path.basename(outDir);
  const zipPath = `${outDir}.zip`;
  const zipEntries = files.map((f) => ({ name: `${pkgBase}/${f.path}`, data: fs.readFileSync(path.join(outDir, ...f.path.split('/'))) }));
  zipEntries.push({ name: `${pkgBase}/MANIFEST.json`, data: fs.readFileSync(path.join(outDir, 'MANIFEST.json')) });
  const zipBuf = buildZip(zipEntries);
  fs.writeFileSync(zipPath, zipBuf);

  let smoke = null;
  if (!args.noSmoke) {
    smoke = packSmoke(outDir);
    if (!smoke.ok) {
      process.stderr.write(`PACK FAIL: 打包后冒烟未通过 ${JSON.stringify(smoke)}\n`);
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
    files: manifest.totals.files,
    bytes: totalBytes,
    zipEntries: zipEntries.length,
    zipBytes: zipBuf.length,
    filesDigest,
    manifestSha256: manifestSha,
    zipSha256: zipSha,
    smoke,
  };
  if (args.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(`PACK PASS files=${result.files} bytes=${totalBytes} out=${relOut} zip=${relZip} zipBytes=${zipBuf.length} zipEntries=${zipEntries.length} filesDigest=${filesDigest.slice(0, 16)} manifestSha256=${manifestSha.slice(0, 16)}\n`);
    if (smoke) process.stdout.write(`PACK SMOKE ${smoke.steps.map((s) => `${s.name}=${s.ok ? 'ok' : 'FAIL'}`).join(' ')}\n`);
  }
}

main().catch((e) => {
  process.stderr.write(`PACK FAIL: ${e && e.stack ? e.stack : e}\n`);
  process.exit(1);
});
