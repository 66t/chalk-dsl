'use strict';

// 0.4 版本套件公共夹具：CLI 子进程调用（显式控制语言版本）+ 临时目录。
// 不继承调用方的 CHALK_LANG：每个用例自己声明语言版本（默认 0.1），避免环境污染。
// 目录独立于 0.1 tests/、0.2 tests-v0.2/、0.3 tests-v0.3/ 与 R5 tests/r5/。

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const TMP_ROOT_REL = 'tests/v0.4';

function toRel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function makeTmpDir(name) {
  const rel = `${TMP_ROOT_REL}/.tmp-${name}-${process.pid}`;
  const abs = path.join(ROOT, rel);
  try { fs.rmSync(abs, { recursive: true, force: true }); } catch (_) { /* 忽略旧残留 */ }
  fs.mkdirSync(abs, { recursive: true });
  return { rel, abs };
}

// 临时目录清理：失败重试（退避）+ 逐项回退 + 去只读位（chmod）；最终仍失败才告警（不让套件崩）。
// Windows 上杀毒/索引/刚退出的子进程句柄会让一次性 rmSync 偶发 EBUSY/EPERM，故多次退避重试；
// 若检测到运行环境注入的批量删除拦截（safe-delete guard，错误信息含 SAFE_DELETE_BULK），
// 重试无意义，立刻停止并告警（提示在非拦截环境或 CODEBUDDY_SAFE_DELETE_ENABLED=0 下运行）。
function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (_) { /* 忽略 */ }
}

function removeTmpDir(tmp) {
  const dir = typeof tmp === 'string' ? tmp : (tmp && tmp.abs);
  if (!dir) return true;
  const exists = () => { try { return fs.existsSync(dir); } catch (_) { return true; } };
  const forceChmod = (p, mode) => { try { fs.chmodSync(p, mode); return true; } catch (_) { return false; } };
  const isGuardErr = (e) => /SAFE_DELETE_BULK|safe-delete/i.test(String((e && e.message) || e || ''));
  let blocked = null;
  // 逐项删除：失败时去只读位再试一次（仍失败由外层循环重试；遇拦截立刻中止）
  const walkRm = (d) => {
    if (blocked) return;
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
    for (const ent of entries) {
      const abs = path.join(d, ent.name);
      if (ent.isDirectory()) {
        walkRm(abs);
        if (blocked) return;
        try { fs.rmdirSync(abs); } catch (e) {
          if (isGuardErr(e)) { blocked = e; return; }
          if (forceChmod(abs, 0o777)) { try { fs.rmdirSync(abs); } catch (_) { /* 外层重试 */ } }
        }
      } else {
        try { fs.unlinkSync(abs); } catch (e) {
          if (isGuardErr(e)) { blocked = e; return; }
          if (forceChmod(abs, 0o666)) { try { fs.unlinkSync(abs); } catch (_) { /* 外层重试 */ } }
        }
      }
    }
    if (blocked) return;
    try { fs.rmdirSync(d); } catch (e) {
      if (isGuardErr(e)) { blocked = e; return; }
      if (forceChmod(d, 0o777)) { try { fs.rmdirSync(d); } catch (_) { /* 外层重试 */ } }
    }
  };
  const ATTEMPTS = 8;
  for (let i = 0; i < ATTEMPTS; i++) {
    if (!exists()) return true;
    // 先整树 rmSync（比逐项快一到两个数量级，大包目录尤其明显），带内建重试
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 }); }
    catch (e) { if (isGuardErr(e)) blocked = e; }
    if (!exists()) return true;
    if (blocked) break;
    try { walkRm(dir); } catch (e) { if (isGuardErr(e)) blocked = e; }
    if (!exists()) return true;
    if (blocked) break;
    forceChmod(dir, 0o777);
    sleepSync(40 * (i + 1));
  }
  if (!exists()) return true;
  try {
    const why = blocked
      ? '被运行环境的批量删除拦截阻止（safe-delete guard；可在非拦截环境或 CODEBUDDY_SAFE_DELETE_ENABLED=0 下重跑以清理）'
      : `已重试 ${ATTEMPTS} 次`;
    process.stderr.write(`[harness] 警告：临时目录未能清理（${why}）: ${dir}\n`);
  } catch (_) { /* 忽略 */ }
  return false;
}

/**
 * 跑 CLI（--json）：options.lang 是环境变量 CHALK_LANG（不传即 0.1 默认）；
 * 需要测 --lang 旗标时直接写进 args。
 */
function runCli(args, options = {}) {
  const env = Object.assign({}, process.env);
  delete env.CHALK_LANG;
  if (options.lang != null) env.CHALK_LANG = options.lang;
  const r = spawnSync(process.execPath, [CLI].concat(args), {
    cwd: ROOT, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024,
  });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch (e) { json = null; }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', json };
}

module.exports = { ROOT, CLI, toRel, makeTmpDir, removeTmpDir, runCli };
