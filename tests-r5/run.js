#!/usr/bin/env node
'use strict';

// CHALK R5 宿主层测试套件入口（R5-1 可见性 H1 建立；独立于 0.1 tests/、0.2 tests-v0.2/ 与 0.3 tests-v0.3/）。
// 用法：node tests-r5/run.js
// 退出码：0 = 全部通过；1 = 有失败。
//
// 套件清单（编号与 docs/0.2/16-R5-VISIBILITY-HOST.md §7 / 17-R5-VISIBILITY-LANG.md §7 测试互查对应；编号定稿不改号）：
//   T-51 宿主层可见性读时过滤（R5-1，RM-51）—— T-51-01…15
//   T-52 语言可见性谓词（R5-2，RM-55；0.4 edition）—— T-52-01…12
//   T-53 J3 离线重标工具（R5-3，RM-52）—— T-53-01…07
// 0.1 套件（tests/）由 `node scripts/run-all.js --with-verify` 跑；
// 0.2 套件（tests-v0.2/）由 `node tests-v0.2/run.js` 跑；0.3 套件（tests-v0.3/）由 `node tests-v0.3/run.js` 跑（三者均不在此入口）。

const SUITES = [
  { id: 'T-51', title: '宿主层可见性读时过滤（R5-1，RM-51）', file: './t51-visibility.js' },
  { id: 'T-52', title: '语言可见性谓词（R5-2，RM-55；0.4 edition）', file: './t52-visibility-lang.js' },
  { id: 'T-53', title: 'J3 离线重标工具（R5-3，RM-52）', file: './t53-save-relabel.js' },
];

async function main() {
  const t0 = Date.now();
  let total = 0;
  let passed = 0;
  let failed = 0;
  const failedIds = [];

  console.log(`CHALK R5 宿主层测试套件（tests-r5，独立于 0.1 tests/、0.2 tests-v0.2/ 与 0.3 tests-v0.3/）  套件 ${SUITES.length} 项`);

  for (const s of SUITES) {
    const mod = require(s.file);
    const results = await mod.run();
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

  console.log(`r5 SUITE suites=${SUITES.length} total=${total} passed=${passed} failed=${failed} elapsedMs=${Date.now() - t0}`);
  if (failed) console.log(`FAILED: ${failedIds.join(', ')}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e && e.stack ? e.stack : String(e));
  process.exit(1);
});
