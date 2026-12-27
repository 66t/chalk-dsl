#!/usr/bin/env node
'use strict';

// 一致性入口：R2 规范示例逐字执行（§9）+ 特性矩阵（13 项 Must）+ 查询 API 契约
// + R3 规范示例（CHALK-R3-SUBSET §11）+ Host API v1 契约（HOST-API-V1.md）
// + R4-5 错误码覆盖矩阵（error-codes.js：注册表正反例 + 静态提取 + 文档一致性）
// + R5-3 规范 v0.1（spec-v0.1.js：冻结标记 + 条款编号/互查表完整 + 证据可解析 + 示例逐字执行）。
// 用法：node tests/conformance/run.js

const { runSpecExamples } = require('./spec-examples.js');
const { runMatrix } = require('./matrix.js');
const { runApi } = require('./api.js');
const { runSpecExamples: runR3SpecExamples } = require('./r3-spec-examples.js');
const { runHostV1 } = require('./host-v1.js');
const { runErrorCodes } = require('./error-codes.js');
const { runSpecV1 } = require('./spec-v0.1.js');

async function main() {
  let total = 0;
  let passed = 0;

  const spec = runSpecExamples();
  const specFail = spec.filter(r => !r.ok);
  total += spec.length;
  passed += spec.length - specFail.length;
  for (const r of specFail) console.log(`FAIL - spec ${r.id} :: ${r.detail}`);
  console.log(`[spec-examples] total=${spec.length} passed=${spec.length - specFail.length} failed=${specFail.length}`);

  const mtx = runMatrix();
  const mtxFail = mtx.filter(r => !r.ok);
  total += mtx.length;
  passed += mtx.length - mtxFail.length;
  for (const r of mtxFail) console.log(`FAIL - ${r.id} [${r.feature}] :: ${r.detail}`);
  const byFeature = new Map();
  for (const r of mtx) {
    if (!byFeature.has(r.feature)) byFeature.set(r.feature, { pos: 0, neg: 0 });
    const f = byFeature.get(r.feature);
    if (/-N\d+$/.test(r.id)) f.neg++; else f.pos++;
  }
  let covFail = 0;
  for (const [feature, f] of byFeature) {
    const enough = f.pos >= 2 && f.neg >= 1;
    if (!enough) covFail++;
    console.log(`[coverage] ${feature}: pos=${f.pos} neg=${f.neg}${enough ? '' : ' (不足)'}`);
  }
  console.log(`[matrix] total=${mtx.length} passed=${mtx.length - mtxFail.length} failed=${mtxFail.length} features=${byFeature.size} coverageFailures=${covFail}`);

  const api = runApi();
  const apiFail = api.filter(r => !r.ok);
  total += api.length;
  passed += api.length - apiFail.length;
  for (const r of apiFail) console.log(`FAIL - ${r.id} :: ${r.detail}`);
  console.log(`[api] total=${api.length} passed=${api.length - apiFail.length} failed=${apiFail.length}`);

  const r3spec = runR3SpecExamples();
  const r3specFail = r3spec.filter(r => !r.ok);
  total += r3spec.length;
  passed += r3spec.length - r3specFail.length;
  for (const r of r3specFail) console.log(`FAIL - r3-spec ${r.id} :: ${r.detail}`);
  console.log(`[r3-spec-examples] total=${r3spec.length} passed=${r3spec.length - r3specFail.length} failed=${r3specFail.length}`);

  const h1 = runHostV1();
  const h1Fail = h1.filter(r => !r.ok);
  total += h1.length;
  passed += h1.length - h1Fail.length;
  for (const r of h1Fail) console.log(`FAIL - ${r.id} :: ${r.detail}`);
  console.log(`[host-v1] total=${h1.length} passed=${h1.length - h1Fail.length} failed=${h1Fail.length}`);

  const ec = await runErrorCodes();
  const ecFail = ec.filter(r => !r.ok);
  total += ec.length;
  passed += ec.length - ecFail.length;
  for (const r of ecFail) console.log(`FAIL - ${r.id} :: ${r.detail}`);
  console.log(`[error-codes] total=${ec.length} passed=${ec.length - ecFail.length} failed=${ecFail.length}`);

  const v1 = runSpecV1();
  const v1Fail = v1.filter(r => !r.ok);
  total += v1.length;
  passed += v1.length - v1Fail.length;
  for (const r of v1Fail) console.log(`FAIL - spec-v1 ${r.id} :: ${r.detail}`);
  console.log(`[spec-v0.1] total=${v1.length} passed=${v1.length - v1Fail.length} failed=${v1Fail.length}`);

  console.log(`CONFORMANCE total=${total} passed=${passed} failed=${total - passed} coverageFailures=${covFail}`);
  process.exit(total === passed && covFail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
