#!/usr/bin/env node
'use strict';

/**
 * CHALK 0.4 发布包打包脚本（0.4 内部发布；R6 收口后的 0.4 发布物料）
 *
 * 形态：零第三方依赖——把 0.4 内部发布所需的自包含文件集合（运行/测试/示例/L2 标准库/插件/全套文档/R5 套件/原型）
 * 拷贝到目标目录，生成带逐文件 SHA-256 的 MANIFEST.json，并打成同名 zip（dist/chalk-0.4.0.zip）；
 * 默认对**从 zip 解压出的副本**做一次真实冒烟（0.1/0.2/0.3/0.4 CLI validate + 0.3 字段块命令执行 +
 * 0.4 命令提交 + 0.4 prove 文本证明树 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 +
 * 包内 0.3 核心套件 18/18 + 包内 0.4 核心套件 29/29 + 包内文档链接 0 断链 + Workbench 手册页在位）。
 *
 * 与 0.2 打包脚本（scripts/package-release.js）、0.3 打包脚本（scripts/package-release-03.js）相互独立：
 * 0.2 / 0.3 发布物料保持原样、可复跑可复建，本脚本只服务 0.4 内部发布；不修改 0.2 / 0.3 脚本与其清单。
 *
 * 用法：node scripts/package-release-04.js [--out <dir>] [--no-smoke] [--json]
 *   --out <dir>  输出目录（缺省 dist/chalk-0.4.0；相对仓库根解析）；zip 落在同级 <dir>.zip
 *   --no-smoke   跳过打包后冒烟
 *   --json       输出 JSON 摘要
 *
 * 约束：不写入输出目录（及其 zip）之外的任何位置；目标目录已存在且不是本脚本产物（缺 MANIFEST.json）则拒绝覆盖。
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
const RELEASE_STATUS = 'internal-release';
const MANIFEST_SCHEMA = 'chalk-release-package/1';
const DEFAULT_OUT_REL = `dist/${PACKAGE_NAME}-${PACKAGE_VERSION}`;

/** 运行 / 测试 / 示例 / L2 标准库 / 插件 / 文档 / R5 套件 / 原型所需目录（递归收集，过滤构建产物与临时目录）。 */
const INCLUDE_DIRS = [
  'src', 'lib', 'workbench', 'examples', 'examples-v0.2', 'examples-v0.3', 'examples-v0.4', 'migrations',
  // tests-v0.4 随包进包（0.4 套件 58/58；包内冒烟跑 T-54…T-60 核心 29/29）
  'tests', 'tests-v0.2', 'tests-v0.3', 'tests-v0.4', 'tests-r5', 'tests-p2',
  'scripts', 'plugins', 'prototypes', 'docs',
];

/** 随包根文件与少量归档/CI 文件（按相对仓库根的 POSIX 路径；docs 已按目录整收，无需逐条列）。 */
const INCLUDE_FILES = [
  'README.md',
  'LICENSE',
  'NOTICE',
  '.gitattributes',
  '.github/workflows/ci.yml',
  '.github/workflows/rider-plugin-ci.yml',
  'archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md',
  'archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md',
];

/** 不进发布包的 docs 子树（仓库内审计报告属过程材料，不随发布包分发）。 */
const EXCLUDE_PREFIXES = ['docs/audit/'];

/** 必含文件（缺一则拒绝打包）。 */
const REQUIRED = [
  'src/core/lang.js',
  'src/cli.js',
  'src/persist/relabel.js',
  'scripts/save-relabel.js',
  'docs/spec/CHALK-SPEC-v0.4.md',
  'docs/spec/CHALK-SPEC-v0.3.md',
  'docs/spec/CHALK-SPEC-v0.2.md',
  'docs/RELEASE-NOTES-v0.4.md',
  'docs/RELEASE-NOTES-v0.3.md',
  'lib/README.md',
  'lib/geo.chalk',
  'lib/grid.chalk',
  'lib/stage.chalk',
  'lib/resources.chalk',
  'examples-v0.2/battle/system.chalk',
  'examples-v0.3/library/system.chalk',
  'examples-v0.3/library/content.chalkc',
  'examples-v0.3/tictactoe/system.chalk',
  'examples-v0.3/tictactoe/content.chalkc',
  'examples-v0.4/README.md',
  'examples-v0.4/minesweeper/system.chalk',
  'examples-v0.4/minesweeper/content.chalkc',
  'examples-v0.4/tictactoe/system.chalk',
  'examples-v0.4/tictactoe/content.chalkc',
  'examples-v0.4/gomoku/system.chalk',
  'examples-v0.4/gomoku/content.chalkc',
  'examples-v0.4/blackjack/system.chalk',
  'examples-v0.4/blackjack/content.chalkc',
  'examples-v0.4/workshop/system.chalk',
  'examples-v0.4/workshop/content.chalkc',
  'examples-v0.4/darkhand/system.chalk',
  'examples-v0.4/darkhand/content.chalkc',
  'tests-v0.4/run.js',
  'tests-v0.4/t61-package04.js',
  'tests-v0.4/fixtures/t59/app.chalk',
  'tests-v0.3/run.js',
  'tests-v0.3/t42-package.js',
  'tests-v0.3/fixtures/t40/base-block.chalk',
  'tests-v0.3/fixtures/t40/base-block.chalkc',
  'tests-r5/run.js',
  'tests-p2/run.js',
  'docs/manual/workbench.html',
  'docs/0.2/data/release-0.4/README.md',
  'scripts/package-release-04.js',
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
      if (/\.tmp-/i.test(rel)) continue;
      if (EXCLUDE_PREFIXES.some((pre) => rel.startsWith(pre))) continue;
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

const USAGE = `用法: node scripts/package-release-04.js [--out <dir>] [--no-smoke] [--json]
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

/** 把本脚本写出的 zip 解压到 destDir（store/deflate；本地文件头已带完整大小与 CRC，无需中央目录）。 */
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

// ------------------------------------------------------------------ 冒烟

function runNode(cwd, args, env) {
  // 冒烟步骤不继承外部 CHALK_LANG（如 `CHALK_LANG=0.4 node scripts/package-release-04.js`）：
  // 语言版本一律由各步显式 --lang 指定（0.1 步骤显式 --lang 0.1；默认语言版本自 2027-01-01 起为 0.4）。
  const childEnv = Object.assign({}, process.env);
  delete childEnv.CHALK_LANG;
  if (env) Object.assign(childEnv, env);
  const r = spawnSync(process.execPath, args, {
    cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    env: childEnv,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function parseJson(text) {
  try { return JSON.parse(text); } catch (e) { return null; }
}

function packSmoke(outDir) {
  const steps = [];
  const fail = (name, detail) => ({ ok: false, steps, failed: { name, detail } });
  // 子套件失败时保留失败断言行（FAIL ...）与汇总行，避免只截到末尾的成功输出而丢失原因
  const suiteDetail = (run, tail) => {
    const lines = String(run.stdout || '').split(/\r?\n/);
    const fails = lines.filter((l) => /^FAIL /.test(l)).slice(-6);
    const sums = lines.filter((l) => /SUITE |FAILED:/.test(l)).slice(-3);
    const rest = String(run.stdout || '').slice(-(tail || 300));
    return fails.concat(sums, [rest, String(run.stderr || '').slice(-300)]).join(' | ');
  };

  // 1) 0.1 显式：examples/buy-item validate（默认语言版本为 0.4；0.1 需显式 --lang 0.1）
  const v01 = runNode(outDir, ['src/cli.js', 'validate', '--lang', '0.1', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json'], { CHALK_LANG: '' });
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

  // 5) 0.4 显式：第六游戏样本 examples-v0.4/minesweeper validate（枚举 2 / 静态 1 / 存档 3 / 规则 9 / 规则关系 6 / 操作 5 / 命令 5 / 内容包 minesweeper）
  const v04 = runNode(outDir, ['src/cli.js', 'validate', '--lang', '0.4', '--system', 'examples-v0.4/minesweeper/system.chalk', '--content', 'examples-v0.4/minesweeper/content.chalkc', '--json'], { CHALK_LANG: '' });
  const j04 = parseJson(v04.stdout);
  const s04 = j04 && j04.data && j04.data.summary;
  const ok04 = v04.status === 0 && j04 && j04.ok === true && j04.data && j04.data.valid === true && s04
    && s04.languageVersion === '0.4' && s04.enums === 2
    && s04.tables && s04.tables.static === 1 && s04.tables.save === 3
    && s04.rules === 9 && s04.ruleRelations === 6 && s04.operations === 5 && s04.commands === 5
    && s04.contentPack && s04.contentPack.name === 'minesweeper' && s04.contentPack.version === 1;
  steps.push({ name: 'validate-0.4', ok: ok04, languageVersion: s04 ? s04.languageVersion : null });
  if (!ok04) return fail('validate-0.4', v04.stdout.slice(0, 300) + v04.stderr.slice(0, 300));

  // 6) 0.4 命令执行：tictactoe place(2,1,"O") 提交 → Cell added [[2,1,"O"]]（committed，无落盘写）
  const ex04 = runNode(outDir, ['src/cli.js', 'run', '--lang', '0.4', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--command', 'place', '--args', '{"x":2,"y":1,"m":"O"}', '--execute', '--expected-revision', '0', '--request-id', 'pack-smoke-04', '--json'], { CHALK_LANG: '' });
  const je04 = parseJson(ex04.stdout);
  const res04 = je04 && je04.data && je04.data.result;
  const d0 = res04 && Array.isArray(res04.diff) && res04.diff[0];
  const added = d0 && Array.isArray(d0.added) && d0.added[0];
  const okEx04 = ex04.status === 0 && je04 && je04.ok === true && res04 && res04.status === 'committed'
    && d0.table === 'Cell' && Array.isArray(added) && added[0] === 2 && added[1] === 1 && added[2] === 'O';
  steps.push({ name: 'execute-0.4', ok: okEx04 });
  if (!okEx04) return fail('execute-0.4', ex04.stdout.slice(0, 400) + ex04.stderr.slice(0, 300));

  // 7) 0.4 prove 文本证明树：tictactoe Win ["X"] → proven: true + rule Win 树形节点
  const pv04 = runNode(outDir, ['src/cli.js', 'prove', '--lang', '0.4', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--relation', 'Win', '--tuple', '["X"]'], { CHALK_LANG: '' });
  const okPv04 = pv04.status === 0
    && /^proven: true\s+relation: Win\s+tuple: \["X"\]\s+nodes: 4$/m.test(pv04.stdout)
    && /rule Win \["X"\] \(#R\d+ stratum=\d+\)/.test(pv04.stdout);
  steps.push({ name: 'prove-0.4', ok: okPv04 });
  if (!okPv04) return fail('prove-0.4', pv04.stdout.slice(0, 300) + pv04.stderr.slice(0, 200));

  // 8) 0.2 边界演示（包内 0.2 回归）
  const demo = runNode(outDir, ['scripts/demo-boundary-02.js'], {});
  const okDemo = demo.status === 0 && demo.stdout.includes('DEMO PASS');
  steps.push({ name: 'demo-boundary-02', ok: okDemo });
  if (!okDemo) return fail('demo-boundary-02', demo.stdout.slice(-300) + demo.stderr.slice(-300));

  // 9) 包内 0.2 套件：78/78（发布说明声称，解压后须自证）
  const runV02 = runNode(outDir, ['tests-v0.2/run.js'], {});
  const okV02 = runV02.status === 0 && /v0\.2 SUITE suites=7 total=78 passed=78 failed=0/.test(runV02.stdout);
  steps.push({ name: 'suite-v0.2', ok: okV02 });
  if (!okV02) return fail('suite-v0.2', suiteDetail(runV02, 400));

  // 10) 包内 R5 套件：34/34
  const runR5 = runNode(outDir, ['tests-r5/run.js'], {});
  const okR5 = runR5.status === 0 && /r5 SUITE suites=3 total=34 passed=34 failed=0/.test(runR5.stdout);
  steps.push({ name: 'suite-r5', ok: okR5 });
  if (!okR5) return fail('suite-r5', suiteDetail(runR5, 400));

  // 11) 包内 0.3 核心套件：T-40 + T-41 = 18/18（T-42 会递归调用 0.3 打包脚本且耗时，不在此重跑；
  //     解压后完整 26/26 由 `node tests-v0.3/run.js` 验收）
  const coreCode = "const a=require('./tests-v0.3/t40-fieldblock.js').run();const b=require('./tests-v0.3/t41-release.js').run();const all=a.concat(b);const failed=all.filter(x=>!x.ok);console.log('V03-CORE total='+all.length+' passed='+(all.length-failed.length)+' failed='+failed.length);if(failed.length){for(const f of failed)console.log('FAIL '+f.id+' :: '+f.detail);process.exit(1);}";
  const runCore = runNode(outDir, ['-e', coreCode], {});
  const okCore = runCore.status === 0 && runCore.stdout.includes('V03-CORE total=18 passed=18 failed=0');
  steps.push({ name: 'suite-v0.3-core', ok: okCore });
  if (!okCore) return fail('suite-v0.3-core', suiteDetail(runCore, 400));

  // 12) 包内 0.4 核心套件：T-54…T-60 = 29/29（T-61 会递归调用 0.4 打包脚本，不在此重跑；
  //     解压后完整 37/37 由 `node tests-v0.4/run.js` 验收）
  const core04Code = "const names=['t54-enum-source.js','t55-namespace.js','t56-macro.js','t57-compilegen.js','t58-rm63.js','t59-lib.js','t60-r6.js'];const all=[];for(const n of names){all.push(...require('./tests-v0.4/'+n).run());}const failed=all.filter(x=>!x.ok);console.log('V04-CORE total='+all.length+' passed='+(all.length-failed.length)+' failed='+failed.length);if(failed.length){for(const f of failed)console.log('FAIL '+f.id+' :: '+f.detail);process.exit(1);}";
  const runCore04 = runNode(outDir, ['-e', core04Code], {});
  const okCore04 = runCore04.status === 0 && runCore04.stdout.includes('V04-CORE total=29 passed=29 failed=0');
  steps.push({ name: 'suite-v0.4-core', ok: okCore04 });
  if (!okCore04) return fail('suite-v0.4-core', suiteDetail(runCore04, 400));

  // 13) 包内阶段 1 收口套件（tests-p2）：6/6（P2-01…P2-06，补「阶段 1 完成」的包内可复跑闭环）
  const runP2 = runNode(outDir, ['tests-p2/run.js'], {});
  const okP2 = runP2.status === 0 && /p2 SUITE suites=1 total=6 passed=6 failed=0/.test(runP2.stdout);
  steps.push({ name: 'suite-p2', ok: okP2 });
  if (!okP2) return fail('suite-p2', suiteDetail(runP2, 400));

  // 14) 包内文档链接门禁：0 断链
  const runLinks = runNode(outDir, ['scripts/check-doc-links.js'], {});
  const okLinks = runLinks.status === 0 && /broken=0/.test(runLinks.stdout);
  steps.push({ name: 'doc-links', ok: okLinks });
  if (!okLinks) return fail('doc-links', runLinks.stdout.slice(-400) + runLinks.stderr.slice(-300));

  // 15) Workbench 内置手册页在位（server 读 docs/manual/workbench.html）
  const manualAbs = path.join(outDir, 'docs', 'manual', 'workbench.html');
  const okManual = fs.existsSync(manualAbs) && fs.statSync(manualAbs).size > 1000;
  steps.push({ name: 'manual-html', ok: okManual });
  if (!okManual) return fail('manual-html', 'docs/manual/workbench.html 缺失或过小');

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
  // 源摘要（P0-2）：仅覆盖交付源输入（解释器/库/Workbench/0.4 示例/脚本/规范/插件），不含测试与证据
  const SOURCE_DIGEST_SCOPE = ['src/', 'lib/', 'workbench/', 'examples-v0.4/', 'scripts/', 'docs/spec/', 'plugins/rider-chalk/'];
  const sourceDigest = sha256(files
    .filter((f) => SOURCE_DIGEST_SCOPE.some((p) => f.path.startsWith(p)))
    .map((f) => `${f.sha256}  ${f.path}\n`).join(''));
  const manifest = {
    schema: MANIFEST_SCHEMA,
    name: PACKAGE_NAME,
    version: PACKAGE_VERSION,
    releaseVersion: RELEASE_VERSION,
    releaseStatus: RELEASE_STATUS,
    languageVersions: {
      default: '0.4',
      available: ['0.1', '0.2', '0.3', '0.4'],
      sourceEditions: ['0.1', '0.2', '0.3', '0.4'],
      saveField: { '0.1': '0.9-r1', '0.2': '0.2', '0.3': '0.3', '0.4': '0.4' },
    },
    gitRevision: gitRev,
    gitRevisionFull: gitRevFull,
    dirty,
    sourceDigest,
    sourceDigestScope: SOURCE_DIGEST_SCOPE,
    node: process.version,
    layout: {
      spec: 'docs/spec/CHALK-SPEC-v0.4.md',
      specBase: 'docs/spec/CHALK-SPEC-v0.3.md',
      specV01: 'docs/spec/CHALK-SPEC-v0.1.md',
      releaseNotes: 'docs/RELEASE-NOTES-v0.4.md',
      cli: 'src/cli.js',
      lib: 'lib/',
      examplesV01: 'examples/',
      examplesV02: 'examples-v0.2/',
      examplesV03: 'examples-v0.3/',
      examplesV04: 'examples-v0.4/',
      testsV01: 'tests/',
      testsV02: 'tests-v0.2/',
      testsV03: 'tests-v0.3/',
      testsV04: 'tests-v0.4/',
      testsR5: 'tests-r5/',
      testsP2: 'tests-p2/',
      docs: 'docs/',
      prototypes: 'prototypes/',
      plugin: 'plugins/rider-chalk/',
      j3Relabel: 'scripts/save-relabel.js',
    },
    verify: {
      suiteV04: 'node tests-v0.4/run.js',
      suiteV03: 'node tests-v0.3/run.js',
      suiteV02: 'node tests-v0.2/run.js',
      suiteR5: 'node tests-r5/run.js',
      suiteP2: 'node tests-p2/run.js',
      fullRegressionV01: 'node scripts/run-all.js --with-verify',
      demoBoundaryV02: 'node scripts/demo-boundary-02.js',
      docLinks: 'node scripts/check-doc-links.js',
      saveRelabel: 'node scripts/save-relabel.js',
      prove: 'node src/cli.js prove',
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
    // 冒烟在「zip 解压出的副本」上跑（验证 zip 本身与包内容自包含），不污染输出目录
    const smokeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chalk-pack04-smoke-'));
    try {
      extractZip(zipBuf, smokeRoot);
      smoke = packSmoke(path.join(smokeRoot, pkgBase));
    } finally {
      try { fs.rmSync(smokeRoot, { recursive: true, force: true }); } catch (e) { /* Windows 偶发占用时保留 */ }
    }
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
