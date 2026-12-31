'use strict';

// 0.4 版本套件公共夹具：CLI 子进程调用（显式控制语言版本）+ 临时目录。
// 不继承调用方的 CHALK_LANG：每个用例自己声明语言版本（默认 0.1），避免环境污染。
// 目录独立于 0.1 tests/、0.2 tests-v0.2/、0.3 tests-v0.3/ 与 R5 tests-r5/。

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const TMP_ROOT_REL = 'tests-v0.4';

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
