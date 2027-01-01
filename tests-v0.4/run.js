#!/usr/bin/env node
'use strict';

// CHALK 0.4 版本套件入口（独立于 0.1 tests/、0.2 tests-v0.2/、0.3 tests-v0.3/ 与 R5 tests-r5/）。
// 用法：node tests-v0.4/run.js
// 退出码：0 = 全部通过；1 = 有失败。
//
// 套件清单：
//   T-54 模板生成枚举值源名可见（DEC-12 / 0.4 S-10）—— T-54-01…04
//   T-55 模板命名空间与限定名（0.4 S-11 / DEC-25 / RM-61 LIM-05）—— T-55-01…05
//   T-56 目标宏 MACRO（0.4 S-12 / DEC-26 / RM-61）—— T-56-01…04
//   T-57 编译期 IF / FOR（0.4 S-13 / DEC-27 / RM-61）—— T-57-01…04
//   T-58 规则体析取 OR + 受限批量写 E1（0.4 S-14/S-15 / DEC-28 / RM-63）—— T-58-01…04
//   T-59 L2 标准库 lib/（0.4 S-16 / DEC-29 / RM-62）—— T-59-01…03
//   T-60 R6 工具链与第六样本（RM-64/65 / DEC-30）—— T-60-01…05
//   T-61 0.4 发布包与发布校验（0.4 内部发布；含对外包边界）—— T-61-01…09
//   T-62 五类游戏 0.4 示例（G3 复核）—— T-62-01…05
//   T-63 MCP legacy `initialize` 适配层（ADR-0033）—— T-63-01…10
//   T-64 0.4 示例集（gomoku / blackjack / workshop / darkhand）—— T-64-01…05

const SUITES = [
  { id: 'T-54', title: '模板生成枚举值源名可见（DEC-12 / 0.4 S-10）', file: './t54-enum-source.js' },
  { id: 'T-55', title: '模板命名空间与限定名（0.4 S-11 / DEC-25 / RM-61 LIM-05）', file: './t55-namespace.js' },
  { id: 'T-56', title: '目标宏 MACRO（0.4 S-12 / DEC-26 / RM-61）', file: './t56-macro.js' },
  { id: 'T-57', title: '编译期 IF / FOR（0.4 S-13 / DEC-27 / RM-61）', file: './t57-compilegen.js' },
  { id: 'T-58', title: '规则体析取 OR + 受限批量写 E1（0.4 S-14/S-15 / DEC-28 / RM-63）', file: './t58-rm63.js' },
  { id: 'T-59', title: 'L2 标准库 lib/（0.4 S-16 / DEC-29 / RM-62）', file: './t59-lib.js' },
  { id: 'T-60', title: 'R6 工具链与第六样本（RM-64/65 / DEC-30）', file: './t60-r6.js' },
  { id: 'T-61', title: '0.4 发布包与发布校验（0.4 内部发布；含对外包边界）', file: './t61-package04.js' },
  { id: 'T-62', title: '五类游戏 0.4 示例（G3 复核）', file: './t62-five-games.js' },
  { id: 'T-63', title: 'MCP legacy initialize 适配层（ADR-0033）', file: './t63-mcp-legacy-init.js' },
  { id: 'T-64', title: '0.4 示例集（gomoku / blackjack / workshop / darkhand）', file: './t64-examples.js' },
];

async function main() {
  const t0 = Date.now();
  let total = 0;
  let passed = 0;
  let failed = 0;
  const failedIds = [];
  console.log(`CHALK 0.4 版本套件（tests-v0.4，独立于 0.1/0.2/0.3/R5 套件）  套件 ${SUITES.length} 项`);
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
  console.log(`v0.4 SUITE suites=${SUITES.length} total=${total} passed=${passed} failed=${failed} elapsedMs=${Date.now() - t0}`);
  if (failed) console.log(`FAILED: ${failedIds.join(', ')}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
