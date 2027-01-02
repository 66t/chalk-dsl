'use strict';

// CHALK 0.5 条件效果回归套件入口。
const SUITES = [
  { id: 'T-65', title: '条件效果（0.5 edition，S-17）', file: './t65-cond-effects.js' },
];

function main() {
  const t0 = Date.now();
  let total = 0, passed = 0, failed = 0;
  const failedIds = [];
  console.log('CHALK 0.5 条件效果测试套件（tests-v0.5）');
  for (const s of SUITES) {
    const results = require(s.file).run();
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
  console.log(`v0.5 SUITE suites=${SUITES.length} total=${total} passed=${passed} failed=${failed} elapsedMs=${Date.now() - t0}`);
  if (failed) console.log(`FAILED: ${failedIds.join(', ')}`);
  process.exit(failed ? 1 : 0);
}

main();
