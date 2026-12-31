'use strict';

// 0.3 版本套件公共夹具：CLI 子进程调用（显式控制语言版本）+ 临时目录。
// 不继承调用方的 CHALK_LANG：每个用例自己声明语言版本（默认 0.1），避免环境污染。

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const TMP_ROOT_REL = 'tests-v0.3';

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

function removeTmpDir(tmp) {
  // 先整树 rmSync（Windows 上比逐文件 unlink 快一到两个数量级；大包目录尤其明显）；
  // 失败/残留时回退到逐项删除（Windows 偶发 EBUSY/EPERM；失败只告警、不让套件崩）。
  try { fs.rmSync(tmp.abs, { recursive: true, force: true }); } catch (_) { /* 回退 */ }
  if (!fs.existsSync(tmp.abs)) return;
  const walkRm = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const ent of entries) {
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) { walkRm(abs); try { fs.rmdirSync(abs); } catch (_) { /* 忽略 */ } }
      else { try { fs.unlinkSync(abs); } catch (_) { /* 忽略 */ } }
    }
    try { fs.rmdirSync(dir); } catch (_) { /* 忽略 */ }
  };
  try { walkRm(tmp.abs); } catch (_) { /* 忽略 */ }
  try { fs.rmSync(tmp.abs, { recursive: true, force: true }); } catch (_) { /* 忽略 */ }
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
