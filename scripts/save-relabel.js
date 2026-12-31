#!/usr/bin/env node
'use strict';

// CHALK R5-3 / RM-52：J3 离线重标工具（DEC-16）——独立离线脚本，不经 Host API、不读模型。
// 语义未变档判定与纯内存重标在 src/persist/relabel.js；本脚本负责参数解析与文件 IO。
//
// 用法：
//   node scripts/save-relabel.js --save <save.json> --to <0.2|0.3|0.4> (--out <out.json> | --in-place)
//                                [--dry-run] [--root <dir>] [--json]
// 退出码：0 = 成功（含同版本 unchanged）；1 = 错误。
// 错误码沿用既有 E_*（0 新错误码）：E_MIGRATION_OP / E_SAVE_FORMAT / E_SAVE_CHECKSUM / E_SAVE_CONTRACT / E_ARG_TYPE。

const fs = require('fs');
const path = require('path');
const { API_VERSION } = require('../src/host/api');
const { relabelSave } = require('../src/persist/relabel');
const { parseSave, serializeSave } = require('../src/persist/save');

const USAGE = `CHALK 存档离线重标工具（R5-3/RM-52，DEC-16 J3）

用法:
  node scripts/save-relabel.js --save <save.json> --to <0.2|0.3|0.4> (--out <out.json> | --in-place | --dry-run) [--root <dir>] [--json]

说明:
  - 仅对语义未变档升档重标：0.2→0.3、0.2→0.4、0.3→0.4（同版本为幂等空操作）；
    只改写信封 languageVersion 并重算 checksum；表数据/rng/revision/actionLog 一律不动。
  - 0.1→0.2+ 属语义变化档、任何降级均拒绝（E_MIGRATION_OP）；不自动迁移。
  - 信封级校验不读模型；重标后用目标版本引擎的 save.load / save.replay 校验。
  - 离线运行：不经 Host API、不需要 --system/--content。
  - --root <dir> 为相对路径解析基准（默认 cwd），不是沙箱；输出路径可指向任意位置。
  - 错误（非 --json）写 stderr；--json 时 13 字段错误信封写 stdout。
`;

function argErr(message) {
  const e = new Error(message);
  e.code = 'E_ARG_TYPE';
  e.phase = 'host';
  return e;
}

function okEnvelope(data) {
  return {
    ok: true, kind: null, code: null, message: null, data: data || {},
    revision: 0, workspaceId: null, phase: null,
    truncated: false, nextCursor: null, citations: [], diagnostics: [],
    apiVersion: API_VERSION,
  };
}

function errEnvelope(code, message, phase, data) {
  const p = phase || 'host';
  return {
    ok: false, kind: 'error', code, message, data: data || {},
    revision: 0, workspaceId: null, phase: p,
    truncated: false, nextCursor: null, citations: [],
    diagnostics: [{ severity: 'error', code, message, file: null, line: null, col: null, related: [], phase: p }],
    apiVersion: API_VERSION,
  };
}

function parseArgv(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') { flags.help = true; continue; }
    if (a.startsWith('--')) {
      const body = a.slice(2);
      const eq = body.indexOf('=');
      if (eq >= 0) flags[body.slice(0, eq)] = body.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) flags[body] = argv[++i];
      else flags[body] = true;
    } else {
      throw argErr(`未知位置参数: ${a}`);
    }
  }
  return flags;
}

function toDisplayPath(rootDir, absPath) {
  const rel = path.relative(rootDir, absPath).split(path.sep).join('/');
  return rel === '' ? '.' : rel;
}

/**
 * 文件级离线重标：读入 → parseSave → relabelSave → 写出（changed 且非 dryRun 才写）。
 * 参数：{ rootDir, savePath, to, outPath, inPlace, dryRun }
 */
function relabelSaveFile(options = {}) {
  const rootDir = options.rootDir || process.cwd();
  const savePathRaw = options.savePath;
  if (typeof savePathRaw !== 'string' || !savePathRaw) throw argErr('save-relabel 需要 --save <save.json>');
  const outRaw = options.outPath;
  if (outRaw !== undefined && (typeof outRaw !== 'string' || !outRaw)) throw argErr('--out 需要输出文件路径');
  if (outRaw !== undefined && options.inPlace) throw argErr('--out 与 --in-place 不能同时使用');
  if (outRaw === undefined && !options.inPlace && !options.dryRun) {
    throw argErr('save-relabel 需要 --out <out.json> 或 --in-place（或用 --dry-run 仅查看结果）');
  }

  const absIn = path.isAbsolute(savePathRaw) ? savePathRaw : path.resolve(rootDir, savePathRaw);
  const absOut = options.inPlace
    ? absIn
    : (outRaw === undefined ? null : (path.isAbsolute(outRaw) ? outRaw : path.resolve(rootDir, outRaw)));

  let text;
  try {
    text = fs.readFileSync(absIn, 'utf8');
  } catch (e) {
    throw argErr(`无法读取存档文件: ${toDisplayPath(rootDir, absIn)} (${e && e.code ? e.code : e.message})`);
  }
  const parsed = parseSave(text);
  const res = relabelSave(parsed, { to: options.to });

  const dryRun = Boolean(options.dryRun);
  const written = Boolean(res.changed && !dryRun);
  if (written) {
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, serializeSave(res.save), 'utf8');
  }

  return {
    savePath: toDisplayPath(rootDir, absIn),
    outPath: absOut ? toDisplayPath(rootDir, absOut) : null,
    changed: res.changed,
    from: res.from,
    to: res.to,
    languageVersionBefore: res.languageVersionBefore,
    languageVersionAfter: res.languageVersionAfter,
    checksumBefore: res.checksumBefore,
    checksumAfter: res.checksumAfter,
    dryRun,
    written,
    inPlace: Boolean(options.inPlace),
  };
}

function humanOutput(env) {
  if (!env.ok) {
    console.error(`ERROR ${env.code}: ${env.message}`);
    return;
  }
  const d = env.data;
  if (d.changed) {
    console.log(`relabel: ${d.from} -> ${d.to} (languageVersion ${d.languageVersionBefore} -> ${d.languageVersionAfter})`);
    console.log(`checksum: ${d.checksumBefore} -> ${d.checksumAfter}`);
    console.log(d.dryRun ? `dry-run: ${d.savePath} 未改写` : `written: ${d.outPath}`);
  } else {
    console.log(`unchanged: ${d.savePath} 已是 ${d.to}（未写文件）`);
  }
}

function main(argv) {
  let flags;
  try {
    flags = parseArgv(argv);
  } catch (e) {
    // 参数错误：--json 时 13 字段错误信封写 stdout；否则错误写 stderr
    if (argv.includes('--json')) console.log(JSON.stringify(errEnvelope('E_ARG_TYPE', e.message, 'host')));
    else console.error(`ERROR E_ARG_TYPE: ${e.message}`);
    return 1;
  }
  if (flags.help) {
    console.log(USAGE);
    return 0;
  }
  let env;
  try {
    if (flags.save === true) throw argErr('save-relabel 需要 --save <save.json>');
    if (flags.to === true) throw argErr('save-relabel 需要 --to <0.2|0.3|0.4>');
    if (flags.out === true) throw argErr('--out 需要输出文件路径');
    const inPlaceRaw = flags['in-place'];
    const inPlace = inPlaceRaw === true || inPlaceRaw === 'true';
    const dryRun = flags['dry-run'] === true || flags['dry-run'] === 'true';
    const rootDir = typeof flags.root === 'string' ? flags.root : process.cwd();
    const data = relabelSaveFile({
      rootDir,
      savePath: typeof flags.save === 'string' ? flags.save : undefined,
      to: typeof flags.to === 'string' ? flags.to : undefined,
      outPath: typeof flags.out === 'string' ? flags.out : undefined,
      inPlace,
      dryRun,
    });
    env = okEnvelope(data);
  } catch (e) {
    if (e && typeof e.code === 'string' && /^E_[A-Z0-9_]+$/.test(e.code)) {
      env = errEnvelope(e.code, e.message, e.phase, e.data);
    } else {
      env = errEnvelope('E_ARG_TYPE', e && e.message ? e.message : String(e), 'host');
    }
  }
  if (flags.json) console.log(JSON.stringify(env, null, 2));
  else humanOutput(env);
  return env.ok ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { main, relabelSaveFile, parseArgv, USAGE };
