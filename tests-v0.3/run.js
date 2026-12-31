#!/usr/bin/env node
'use strict';

// CHALK 0.3 新版本测试套件入口（R4/RM-42 建立；独立于 0.1 的 tests/ 与 0.2 的 tests-v0.2/）。
// 用法：node tests-v0.3/run.js [--verbose]
// 退出码：0 = 全部通过；1 = 有失败。
//
// 套件清单（编号与 15-SPEC-0.3-S08-DRAFT §8 测试骨架对应；编号定稿不改号，新增用例用递增号）：
//   T-40 结构化字段块实参（S-08，0.3 edition）—— R4-3 已建（T-40-01…12）
//   T-41 规范收口与发布校验（R4-5）—— T-41-01…06
//   T-42 0.3 发布包与发布校验（R4 后续：0.3 内部发布）—— T-42-01…08
// 0.1 套件（tests/）由 `node scripts/run-all.js --with-verify` 跑；
// 0.2 套件（tests-v0.2/）由 `node tests-v0.2/run.js` 跑（两者均不在此入口）。

const SUITES = [
  { id: 'T-40', title: '结构化字段块实参（S-08，0.3）', file: './t40-fieldblock.js' },
  { id: 'T-41', title: '规范收口与发布校验（0.3，R4-5）', file: './t41-release.js' },
  { id: 'T-42', title: '0.3 发布包与发布校验（R4 后续：0.3 内部发布）', file: './t42-package.js' },
];

function main() {
  const t0 = Date.now();
  let total = 0;
  let passed = 0;
  let failed = 0;
  const failedIds = [];

  console.log(`CHALK 0.3 测试套件（tests-v0.3，独立于 0.1 tests/ 与 0.2 tests-v0.2/）  套件 ${SUITES.length} 项`);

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

  console.log(`v0.3 SUITE suites=${SUITES.length} total=${total} passed=${passed} failed=${failed} elapsedMs=${Date.now() - t0}`);
  if (failed) console.log(`FAILED: ${failedIds.join(', ')}`);
  process.exit(failed ? 1 : 0);
}

main();
