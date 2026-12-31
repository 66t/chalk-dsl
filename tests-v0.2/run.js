#!/usr/bin/env node
'use strict';

// CHALK 0.2 新版本测试套件入口（R2/RM-21 建立；独立于 0.1 的 tests/）。
// 用法：node tests-v0.2/run.js [--verbose]
// 退出码：0 = 全部通过；1 = 有失败。
//
// 套件清单（编号与 13 §7 测试骨架对应；编号定稿不改号，新增用例用递增号）：
//   T-14 版本策略（S-VER）—— R2/RM-21 已建
//   T-06 条件糖（S-06）    —— R2/RM-22 已建（T-06-12 组合归 RM-23）
//   T-07 边界函数（S-07）  —— R2/RM-23 已建
//   T-31 示例迁移（R3/RM-31）—— 7 套示例 + 井字棋新游戏（examples-v0.2/）
//   T-32 golden 期望迁移（R3/RM-32）—— tests-v0.2/golden/（钳 0 期望 + 与 0.1 行为等价 + 0.1 归档保留）
//   T-33 文档/演示/插件样本同步（R3/RM-33）—— 0.1 文档版本注记 + 插件样本 0.2 迁移 + 0.2 边界演示
//   T-35 0.2 发布校验（R3/RM-35）—— 单文件规范 + 发布说明 + 发布包 + 版本口径同步 + 0.1 冻结面 + 证据收口
// 0.1 套件（tests/）不在此入口，由 `node scripts/run-all.js --with-verify` 跑（G-0.1）。

const PENDING = [];

const SUITES = [
  { id: 'T-14', title: '版本策略（S-VER）', file: './t14-version.js' },
  { id: 'T-06', title: '条件糖（S-06）', file: './t06-cond.js' },
  { id: 'T-07', title: '边界函数（S-07）', file: './t07-boundary.js' },
  { id: 'T-31', title: '示例迁移（R3/RM-31）', file: './t31-examples.js' },
  { id: 'T-32', title: 'golden 期望迁移（R3/RM-32）', file: './t32-golden.js' },
  { id: 'T-33', title: '文档/演示/插件样本同步（R3/RM-33）', file: './t33-docs.js' },
  { id: 'T-35', title: '0.2 发布校验（R3/RM-35）', file: './t35-release.js' },
];

function main() {
  const t0 = Date.now();
  let total = 0;
  let passed = 0;
  let failed = 0;
  const failedIds = [];

  console.log(`CHALK 0.2 测试套件（tests-v0.2，独立于 0.1 tests/）  套件 ${SUITES.length} 项`);

  for (const s of SUITES) {
    const mod = require(s.file);
    const results = mod.run();
    const bad = results.filter(r => !r.ok);
    total += results.length;
    passed += results.length - bad.length;
    failed += bad.length;
    for (const r of results) {
      if (!r.ok) failedIds.push(r.id);
      console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.id} - ${r.title}${r.ok ? '' : ' :: ' + r.detail}`);
    }
    console.log(`[${s.id}] ${s.title}: total=${results.length} passed=${results.length - bad.length} failed=${bad.length}`);
  }

  for (const p of PENDING) console.log(`[pending] ${p.id} ${p.title} —— 待 ${p.plan}`);
  console.log(`v0.2 SUITE suites=${SUITES.length} total=${total} passed=${passed} failed=${failed} elapsedMs=${Date.now() - t0}`);
  if (failed) console.log(`FAILED: ${failedIds.join(', ')}`);
  process.exit(failed ? 1 : 0);
}

main();
