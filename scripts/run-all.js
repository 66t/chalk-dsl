#!/usr/bin/env node
'use strict';

/**
 * CHALK v0.1 一条命令全量回归入口（R5-4 / 验收 A14「一条命令跑全测试」）
 *
 * - 顺序执行全部测试套件与静态门禁（含三端一致性 tests/consistency/run.js、黄金集 tests/golden/run.js），
 *   全部经子进程真实执行，逐套件判定退出码；任一失败整条命令退出码 1。
 * - 零第三方依赖；可在任意 cwd 运行（按脚本位置定位仓库根）。
 * - 用法：
 *     node scripts/run-all.js                 默认：紧凑输出（每套件一行 PASS/FAIL + 摘要末行）
 *     node scripts/run-all.js --verbose       打印每个套件的全部输出
 *     node scripts/run-all.js --with-verify   追加阶段自验脚本（verify-r1..r5.mjs，内部会复跑部分套件）
 */

const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const { removeTmpDir } = require(path.join(ROOT, 'tests', 'helpers', 'tmp-clean.js'));
const VERBOSE = process.argv.includes('--verbose');
const WITH_VERIFY = process.argv.includes('--with-verify');
// 0.1 冻结回归固定走 0.1（默认语言版本自 2027-01-01 起为 0.4；0.1 需显式选择）。
const CHILD_ENV = Object.assign({}, process.env, { CHALK_LANG: '0.1' });

const SUITES = [
  { name: 'R1 核心套件', script: 'tests/run.js' },
  { name: 'R5-2 跨类型示例', script: 'tests/examples/run.js' },
  { name: 'R5-4 黄金集', script: 'tests/golden/run.js' },
  { name: '0.2 WP1 规则组合基准（10 类 12 例）', script: 'docs/research/composition-bench/run.js' },
  { name: 'R2–R5 一致性总入口（含 spec-v0.1 22 / 错误码 212）', script: 'tests/conformance/run.js' },
  { name: 'R3 语言层（模板/模块/诊断/上限）', script: 'tests/r3/run.js' },
  { name: 'R4 内核（存档/迁移/重放/并发/证明/影响）', script: 'tests/r4/run.js' },
  { name: 'R4 MCP（只读 + 受控写）', script: 'tests/mcp/run.js' },
  { name: 'R4 Workbench E2E（只读 + 写模式七步旅程）', script: 'tests/workbench/e2e.js' },
  { name: 'R4 三端一致性（CLI/Workbench/MCP/Host）', script: 'tests/consistency/run.js' },
  { name: 'R2 查询原型 E2E', script: 'prototypes/workbench-query/e2e.js' },
  { name: 'R4 性能基准', script: 'tests/perf-bench.js' },
  { name: '静态扫描（无游戏术语/引擎边界）', script: 'scripts/scan-no-game-terms.js' },
  { name: '静态扫描自测', script: 'scripts/scan-no-game-terms.js', extraArgs: ['--self-test'] },
  { name: 'R5-1 三案例完整版演示', script: 'scripts/demo-three-cases.js' },
];

if (WITH_VERIFY) {
  for (const n of [1, 2, 3, 4, 5]) {
    SUITES.push({ name: `R${n} 阶段自验脚本`, script: `scripts/verify/verify-r${n}.mjs` });
  }
}

function lastNonEmptyLine(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1] : '';
}

function main() {
  const t0 = Date.now();
  const results = [];
  const total = SUITES.length;
  console.log(`CHALK 全量回归（v0.1 冻结）  套件 ${total} 项${WITH_VERIFY ? '（含阶段自验脚本）' : ''}`);

  for (let i = 0; i < SUITES.length; i++) {
    const s = SUITES[i];
    const args = [s.script].concat(s.extraArgs || []);
    const st = Date.now();
    const r = spawnSync(process.execPath, args, {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: CHILD_ENV,
    });
    const ms = Date.now() - st;
    const ok = r.status === 0 && !r.error;
    const stdout = r.stdout || '';
    const stderr = r.stderr || '';
    const summary = lastNonEmptyLine(stdout) || lastNonEmptyLine(stderr) || '(no output)';
    results.push({ name: s.name, script: s.script, ok, ms, status: r.status, stdout, stderr, summary });
    const tag = `[${String(i + 1).padStart(2, ' ')}/${total}]`;
    console.log(`${tag} ${ok ? 'PASS' : 'FAIL'}  ${s.name}  (${ms}ms)  ${summary}`);
    if (VERBOSE && stdout.trim()) {
      for (const line of stdout.replace(/\r\n/g, '\n').split('\n')) console.log(`        ${line}`);
    }
    if (!ok) {
      console.log(`        --- ${s.script} 输出尾部 ---`);
      const out = `${stdout}\n${stderr}`.replace(/\r\n/g, '\n').split('\n').filter(l => l.trim() !== '');
      const tail = VERBOSE ? out : out.slice(-60);
      for (const line of tail) console.log(`        ${line}`);
      if (r.error) console.log(`        子进程错误: ${r.error.message}`);
    }
  }

  // 收尾：清理各子套件可能遗留的 .chalk-tmp（例如被宿主拦截删除的残留）
  try { removeTmpDir(path.join(ROOT, '.chalk-tmp'), { attempts: 2, quiet: true }); } catch (e) { /* 清理失败不影响结果 */ }
  const failed = results.filter(x => !x.ok);
  const totalMs = Date.now() - t0;
  if (failed.length) {
    console.log(`FULL-REGRESSION FAIL suites=${total} passed=${total - failed.length} failed=${failed.length} elapsedMs=${totalMs}`);
    for (const f of failed) console.log(`  - ${f.name} (${f.script}) status=${f.status}`);
    process.exit(1);
  }
  console.log(`FULL-REGRESSION PASS suites=${total} passed=${total} failed=0 elapsedMs=${totalMs}`);
}

main();
