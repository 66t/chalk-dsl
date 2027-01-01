#!/usr/bin/env node
'use strict';

// CHALK 阶段 1 / P2 收口套件入口（独立于 0.1 tests/、0.2 tests-v0.2/、0.3 tests-v0.3/、0.4 tests-v0.4/ 与 R5 tests-r5/）。
// 用法：node tests-p2/run.js
// 退出码：0 = 全部通过；1 = 有失败。
//
// 套件清单：
//   T-63 阶段 1 文档 / CLI 收口（P2-1…P2-6）—— P2-01…06

const SUITES = [
  { id: 'T-63', title: '阶段 1 文档 / CLI 收口（P2-1…P2-6）', file: './t63-p2.js' },
];

async function main() {
  const t0 = Date.now();
  let total = 0;
  let passed = 0;
  let failed = 0;
  const failedIds = [];

  console.log(`CHALK 阶段 1 / P2 收口套件（tests-p2，独立于 0.1/0.2/0.3/0.4/R5 套件）  套件 ${SUITES.length} 项`);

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

  console.log(`p2 SUITE suites=${SUITES.length} total=${total} passed=${passed} failed=${failed} elapsedMs=${Date.now() - t0}`);
  if (failed) console.log(`FAILED: ${failedIds.join(', ')}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e && e.stack ? e.stack : String(e));
  process.exit(1);
});
