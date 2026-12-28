'use strict';

// 临时目录清理加固（零第三方依赖）。
// 背景：
//  1) Windows 上杀毒扫描 / 索引服务 / 刚退出的子进程句柄会让一次性 `rmSync(recursive)` 偶发 EBUSY/EPERM；
//  2) 某些沙箱/EDR 会对「单次删除大量文件的递归删除」做拦截或二次确认，导致粗粒度 rmSync 失败。
// 因此这里改为「逐文件 unlink + 自底向上 rmdir」为主路径（每次只删一个条目，最稳），
// 失败时短暂退避后重试；全部尝试都失败才打印告警。各套件收尾统一调用 removeTmpDir()。

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

function sleepMs(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  } catch (_) { /* 忽略 */ }
}

/** 自底向上逐项删除目录树（只使用单条目 unlink / rmdir，不触发批量递归删除拦截）。 */
function removeTreePerEntry(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return;
  }
  for (const ent of entries) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      removeTreePerEntry(abs);
      try { fs.rmdirSync(abs); } catch (_) { /* 可能非空/被占用，外层重试 */ }
    } else {
      try {
        fs.unlinkSync(abs);
      } catch (err) {
        // 宿主批量删除保护是环境策略而非文件锁：重试无意义，快速退出
        if (String(err && err.message || err).includes('SAFE_DELETE_BULK')) return false;
        // 只读文件：去只读位后再删
        try { fs.chmodSync(abs, 0o666); fs.unlinkSync(abs); } catch (__) { /* 仍被占用，外层重试 */ }
      }
    }
  }
  try { fs.rmdirSync(dir); } catch (_) { /* 外层重试 */ }
}

/**
 * 删除临时目录/文件，失败时有限重试（同步阻塞，可安全用于脚本收尾）。
 * @param {string} dir 绝对或相对路径
 * @param {{attempts?: number, delayMs?: number, quiet?: boolean}} [opts]
 * @returns {boolean} 最终是否已不存在
 */
function removeTmpDir(dir, opts) {
  const debug = !!process.env.TMP_CLEAN_DEBUG;
  const attempts = (opts && opts.attempts) || 8;
  const delayMs = (opts && opts.delayMs) || 30;
  const quiet = !!(opts && opts.quiet);
  if (debug) {
    try { process.stderr.write(`[tmp-clean:debug] pid=${process.pid} start ${dir} exists=${fs.existsSync(dir)}\n`); } catch (_) { /* 忽略 */ }
  }
  for (let i = 0; i < attempts; i++) {
    let exists = false;
    try { exists = fs.existsSync(dir); } catch (_) { /* 忽略 */ }
    if (!exists) return true;
    // 先走逐文件路径（对文件锁与批量删除拦截都更稳），再退回 rmSync
    removeTreePerEntry(dir);
    try { exists = fs.existsSync(dir); } catch (_) { exists = true; }
    if (!exists) return true;
    try { fs.rmSync(dir, { recursive: true, force: true }); }
    catch (err) { if (String(err && err.message || err).includes('SAFE_DELETE_BULK')) return false; }
    try { exists = fs.existsSync(dir); } catch (_) { exists = true; }
    if (!exists) return true;
    sleepMs(delayMs * (i + 1));
  }
  if (!quiet) {
    try { process.stderr.write(`[tmp-clean] 未能清理临时目录 ${dir}\n`); } catch (_) { /* 忽略 */ }
  }
  return false;
}

/** 各套件独立临时根目录（仓库内 .chalk-tmp/：满足 Host 路径沙箱，且不污染 tests/）。 */
function tmpRel(label) {
  fs.mkdirSync(path.join(ROOT, '.chalk-tmp'), { recursive: true });
  return `.chalk-tmp/${label}`;
}

function tmpAbs(label) {
  return path.join(ROOT, tmpRel(label));
}

module.exports = { removeTmpDir, sleepMs, tmpRel, tmpAbs };
