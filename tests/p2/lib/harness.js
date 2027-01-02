'use strict';

// P2 文档 / CLI 收口套件公共夹具：CLI 子进程调用（显式清理 CHALK_* 环境）、临时目录。
// 独立于 0.1 tests/、0.2 tests-v0.2/、0.3 tests-v0.3/、0.4 tests/v0.4/ 与 R5 tests/r5/。

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const TMP_ROOT_REL = 'tests/p2';

function toRel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function makeTmpDir(name) {
  const rel = `${TMP_ROOT_REL}/.tmp-${name}-${process.pid}`;
  const abs = path.join(ROOT, rel);
  try { fs.rmSync(abs, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 }); } catch (_) { /* 忽略旧残留 */ }
  fs.mkdirSync(abs, { recursive: true });
  return { rel, abs };
}

function removeTmpDir(tmp) {
  const dir = typeof tmp === 'string' ? tmp : (tmp && tmp.abs);
  if (!dir) return true;
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 }); } catch (_) { /* 忽略 */ }
  if (fs.existsSync(dir)) {
    try { process.stderr.write(`[harness] 警告：临时目录未能清理: ${dir}\n`); } catch (_) { /* 忽略 */ }
    return false;
  }
  return true;
}

/** 构造干净环境：清除全部 CHALK_*，再叠加 extra。 */
function cleanEnv(extra) {
  const env = Object.assign({}, process.env);
  for (const k of Object.keys(env)) if (k.startsWith('CHALK_')) delete env[k];
  return Object.assign(env, extra || {});
}

function runCli(args, options = {}) {
  const env = cleanEnv(options.env || {});
  const r = spawnSync(process.execPath, [CLI].concat(args), {
    cwd: options.cwd || ROOT, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024,
  });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch (e) { json = null; }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', json };
}

module.exports = {
  ROOT, CLI, TMP_ROOT_REL,
  toRel, makeTmpDir, removeTmpDir, cleanEnv, runCli,
};
