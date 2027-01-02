'use strict';

// 0.5 版本套件公共夹具：CLI 子进程调用（显式控制语言版本）+ 临时目录。
// 不继承调用方的 CHALK_LANG；目录独立于 tests/、tests-v0.2/、tests-v0.3/、tests/v0.4/ 与 tests/r5/。

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const TMP_ROOT_REL = 'tests/v0.5';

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
  const dir = typeof tmp === 'string' ? tmp : (tmp && tmp.abs);
  if (!dir) return true;
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 }); } catch (_) { /* 沙箱清理兜底 */ }
  return !fs.existsSync(dir);
}

function runCli(args, options = {}) {
  const env = Object.assign({}, process.env);
  delete env.CHALK_LANG;
  if (options.lang != null) env.CHALK_LANG = options.lang;
  const r = spawnSync(process.execPath, [CLI, '--root', options.root || ROOT].concat(args), {
    cwd: ROOT, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024,
  });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch (_) { json = null; }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', json };
}

module.exports = { ROOT, CLI, toRel, makeTmpDir, removeTmpDir, runCli };
