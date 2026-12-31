#!/usr/bin/env node
'use strict';

// R5 自验脚本：一条命令跑全量回归（scripts/run-all.js --verbose）并解析各套件结果，
// 校验 R5 全部交付产物（规范 v0.1 / 三案例 / 跨类型 / 黄金集 / 全量回归入口 / Workbench 打包与手测 /
// MCP 接入与联调 / 验收记录 / 发布说明 / v0.2 backlog）、文档口径一致性与 R5 报告收尾状态。
// 运行：node scripts/verify/verify-r5.mjs
// 维护提示：
// - 下列常量随冻结面变化需同步维护：§22 互查表 164 行（≥160 行带文本锚）、LIM 12 行、E 13 行、
//   golden 10 用例、R6 24 条 BL（18 + 2026-12-28 复盘整改 BL-50…BL-55）、MCP 33 项（只读 23 + 受控写 10）、截图 8 张、verify-r5 追加后共 20 项（2026-12-29 起 run-all 并入 0.2 WP1 基准：14→15 套件；R1 56→58、R4 215→225）。
// - 最后两项（tests/.tmp* 残留）在审查/返工期间的临时目录下会报失败，以清理后的结果为准。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) {
    passed++;
    const shown = detail === undefined ? '' : (typeof detail === 'string' ? detail.replace(/\s+/g, ' ').slice(0, 220) : JSON.stringify(detail).slice(0, 220));
    console.log(`  ok ${passed}: ${name}${shown ? ` [${shown}]` : ''}`);
  } else {
    failures.push({ name, detail });
    console.log(`  FAIL: ${name}${detail === undefined ? '' : ` -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
}

function runNode(args) {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const lines = (text) => text.replace(/\r\n/g, '\n').split('\n');

console.log('R5 self-check');

// ---------- 1. 一条命令全量回归（run-all.js --verbose，解析各套件摘要） ----------
const all = runNode(['scripts/run-all.js', '--verbose']);
const A = all.stdout.replace(/\r\n/g, '\n');
const tailLine = A.trim().split('\n').filter(Boolean).slice(-1)[0] || '';
check('一条命令全量回归 scripts/run-all.js --verbose 全绿（15 套件，0 失败）',
  all.status === 0 && /FULL-REGRESSION PASS suites=15 passed=15 failed=0/.test(tailLine), tailLine);
const suiteLines = A.split('\n').filter(l => /^\s*\[\s*\d+\/\d+\]\s+(PASS|FAIL)\s/.test(l));
check('run-all 逐套件 15 行均 PASS（无 FAIL 行）',
  suiteLines.length === 15 && suiteLines.every(l => /\] PASS /.test(l)), `suiteLines=${suiteLines.length}`);

function has(re, label) {
  const m = A.match(re);
  check(label, !!m, m ? m[0] : 'no match');
  return m;
}
has(/SUMMARY total=58 passed=58 failed=0 skipped=0/, 'R1 核心套件 58/58（0 failed / 0 skipped）');
has(/EXAMPLES-TESTS total=12 passed=12 failed=0/, 'R5-2 跨类型示例 12/12');
has(/GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical/, 'R5-4 黄金集 10 用例/106 步、双跑字节一致');
has(/CONFORMANCE total=514 passed=514 failed=0 coverageFailures=0/, '一致性总入口 514/514（0 coverageFailures）');
has(/\[spec-examples\] total=17 passed=17 failed=0/, 'R2 规范示例 17/17');
has(/\[matrix\] total=94 passed=94 failed=0 features=13 coverageFailures=0/, 'R2 特性矩阵 94/94（13 features）');
has(/\[r3-spec-examples\] total=14 passed=14 failed=0/, 'R3 规范示例 14/14');
has(/\[host-v1\] total=119 passed=119 failed=0/, 'Host API v1 契约 119/119');
has(/\[error-codes\] total=212 passed=212 failed=0/, '错误码矩阵 212/212');
has(/\[spec-v0.1\] total=22 passed=22 failed=0/, 'R5-3 规范 v0.1 校验 22/22（冻结标记/条款/互查表/逐字示例）');
has(/R3-TESTS total=49 passed=49 failed=0/, 'R3 语言层 49/49');
has(/R4: 225\/225 passed/, 'R4 内核 225/225');
has(/MCP-TESTS total=33 passed=33 failed=0/, 'MCP 33/33（只读 23 + 受控写 10）');
has(/WORKBENCH-E2E total=37 passed=37 failed=0/, 'Workbench E2E 37/37');
has(/CONSISTENCY total=18 passed=18 failed=0/, '三端一致性 18/18');
has(/共 20 项：通过 20，失败 0/, 'R2 原型 E2E 20/20');
has(/PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7 scales=4/, '性能基准通过（7 负载 / 4 索引对照 / 7 预算 / 4 规模档：1 万与 10 万行）');
has(/SCAN PASS files=28 hits=0/, '静态扫描 0 命中（28 文件；R2/RM-21 新增 src/core/lang.js 25 → 26，R5-3/RM-52 新增 src/persist/relabel.js 26 → 27，RM-61 补齐新增 src/sema/macro.js 27 → 28）');
has(/SCAN-SELF-TEST total=16 failed=0/, '静态扫描自测 16/16');
has(/DEMO PASS：三案例 48 步，291 项断言全部通过（seed=20261227）/, 'R5-1 三案例演示 48 步/291 断言（seed=20261227）');

// 阶段自验脚本（verify-r4 会级联跑 verify-r1..r3，确保前序相位的自验在 R5 冻结下仍全过）
const v4 = runNode(['scripts/verify/verify-r4.mjs']);
const v4m = v4.stdout.match(/R4 SELF-CHECK: (\d+) passed, (\d+) failed/);
check('verify-r4.mjs 在 R5 冻结下全过（0 failed；含级联 verify-r1..r3）',
  v4.status === 0 && !!v4m && v4m[2] === '0', v4m ? v4m[0] : v4.stdout.slice(-300));

// ---------- 2. R5 产物存在性与关键契约 ----------
check('规范 v0.1 存在且冻结标记正确（SPEC-VERSION: 0.1 / FROZEN: 2026-12-27）',
  exists('docs/spec/CHALK-SPEC-v0.1.md')
  && /SPEC-VERSION:\s*0\.1/.test(read('docs/spec/CHALK-SPEC-v0.1.md'))
  && /FROZEN:\s*2026-12-27/.test(read('docs/spec/CHALK-SPEC-v0.1.md')));
const spec = read('docs/spec/CHALK-SPEC-v0.1.md');
const limIds = Array.from({ length: 12 }, (_, i) => `LIM-${String(i + 1).padStart(2, '0')}`);
check('规范 §21 已知限制 LIM-01…LIM-12 齐全（每项一行）',
  limIds.every(id => new RegExp(`^\\| ${id} \\|`, 'm').test(spec)), limIds.filter(id => !new RegExp(`^\\| ${id} \\|`, 'm').test(spec)));
const errIds = Array.from({ length: 13 }, (_, i) => `E-${String(i + 1).padStart(2, '0')}`);
check('规范勘误表 E-01…E-13 齐全', errIds.every(id => spec.includes(id)),
  errIds.filter(id => !spec.includes(id)));
const r5SpecSec22 = spec.slice(spec.indexOf('## 22. 条款↔测试互查表'));
const sec22Rows = lines(r5SpecSec22).filter(l => /^\| [A-Z]{2,4}-\d{2} \|/.test(l));
const sec22WithEv = sec22Rows.filter(l => l.includes('::'));
check('规范含条款↔测试互查表（§22）：164 条条款行，其中 ≥160 行带 `路径 :: 文本` 证据',
  spec.indexOf('## 22. 条款↔测试互查表') > 0 && sec22Rows.length === 164 && sec22WithEv.length >= 160,
  `rows=${sec22Rows.length} withEvidence=${sec22WithEv.length}`);
check('tests/conformance/spec-v0.1.js 存在且已接入 conformance 入口',
  exists('tests/conformance/spec-v0.1.js') && /spec-v0\.1/.test(read('tests/conformance/run.js')));

check('黄金集：cases.json 10 个用例 + expected/ 10 份期望文件 + run.js',
  exists('tests/golden/cases.json') && exists('tests/golden/run.js')
  && (() => { try { const j = JSON.parse(read('tests/golden/cases.json')); return (Array.isArray(j) ? j : (j.cases || [])).length === 10; } catch (e) { return false; } })()
  && fs.readdirSync(path.join(ROOT, 'tests/golden/expected')).filter(f => f.endsWith('.json')).length === 10,
  fs.existsSync(path.join(ROOT, 'tests/golden/expected')) ? fs.readdirSync(path.join(ROOT, 'tests/golden/expected')).filter(f => f.endsWith('.json')).length : 'no expected dir');

const runAllText = read('scripts/run-all.js');
check('run-all.js：15 套件 + --verbose / --with-verify + verify-r1..r5 接入',
  /--verbose/.test(runAllText) && /--with-verify/.test(runAllText)
  && /verify-r\$\{n\}\.mjs/.test(runAllText) && /\[1, 2, 3, 4, 5\]/.test(runAllText)
  && (runAllText.match(/script: 'tests\//g) || []).length >= 10);

check('三案例 README 与跨类型示例齐全（7 套规则系统）',
  ['examples/buy-item/README.md', 'examples/battle/README.md', 'examples/quest/README.md', 'examples/README.md'].every(exists)
  && ['card', 'dnd', 'mud', 'pokemon'].every(n => exists(`examples/${n}/system.chalk`))
  && exists('scripts/demo-three-cases.js'));
const exReadme = read('examples/README.md');
check('examples/README.md 覆盖 7 套规则系统索引',
  ['buy-item', 'battle', 'quest', 'card', 'dnd', 'mud', 'pokemon'].every(n => exReadme.includes(n)));

check('Workbench 交付：打包脚本 + 用户手册 + 手测记录 + 8 张截图',
  exists('scripts/package-workbench.js') && exists('docs/WORKBENCH-MANUAL.md') && exists('docs/WORKBENCH-HANDTEST.md')
  && Array.from({ length: 8 }, (_, i) => String(i + 1).padStart(2, '0'))
    .every(n => {
      const dir = path.join(ROOT, 'docs/screenshots/workbench-v0.1');
      if (!fs.existsSync(dir)) return false;
      const f = fs.readdirSync(dir).find(x => x.startsWith(`${n}-`) && x.endsWith('.png'));
      return !!f && fs.statSync(path.join(dir, f)).size > 50000;
    }),
  fs.existsSync(path.join(ROOT, 'docs/screenshots/workbench-v0.1')) ? fs.readdirSync(path.join(ROOT, 'docs/screenshots/workbench-v0.1')) : 'no screenshots dir');
const manual = read('docs/WORKBENCH-MANUAL.md');
const handtest = read('docs/WORKBENCH-HANDTEST.md');
check('手册含七步旅程与打包/模式说明；手测记录含 26/26 与 PACK 输出',
  /node scripts\/package-workbench\.js/.test(manual) && /--enable-write/.test(manual) && /排查/.test(manual)
  && /HANDTEST PASS checks=26 passed=26 failed=0/.test(handtest) && /PACK PASS/.test(handtest) && /PACK SMOKE/.test(handtest));

check('MCP 交付：接入说明 + 联调日志（两段会话、审计 9 行、LIM-09 尝试记录）',
  exists('docs/MCP-INTEGRATION.md') && exists('docs/MCP-SESSION-LOG.md'));
const mcpDoc = read('docs/MCP-INTEGRATION.md');
const mcpLog = read('docs/MCP-SESSION-LOG.md');
check('MCP-INTEGRATION.md 覆盖协议版本/9 只读 + 4 写工具/审批/审计/限额/客户端配置',
  /2026-07-28/.test(mcpDoc) && /CHALK_ROOT/.test(mcpDoc) && /elicitation\/create/.test(mcpDoc)
  && /requestState/.test(mcpDoc) && /chalk_validate/.test(mcpDoc) && /execute_command/.test(mcpDoc)
  && /mcpServers/.test(mcpDoc) && /LIM-09/.test(mcpDoc));
check('MCP-SESSION-LOG.md 覆盖只读 17 帧 / 写模式 13 帧 / 审计 9 行 / 真实客户端未完成（BL-35）',
  /17/.test(mcpLog) && /13/.test(mcpLog) && /9 行/.test(mcpLog) && /initialize/.test(mcpLog)
  && /-32601/.test(mcpLog) && /BL-35/.test(mcpLog) && /LIM-09/.test(mcpLog) && /未完成/.test(mcpLog));
const mcpTestIds = (read('tests/mcp/run.js').match(/test\('MCP-[A-Z0-9]+/g) || []).map(s => s.slice(6));
check('MCP 测试计数口径一致：tests/mcp/run.js 恰 33 项（只读 23：MCP-01…MCP-23；受控写 10：MCP-W01…W09、W99），文档无「只读 22 / W01–W11」误写',
  mcpTestIds.length === 33
  && mcpTestIds.filter(id => /^MCP-\d+$/.test(id)).length === 23
  && mcpTestIds.filter(id => /^MCP-W/.test(id)).length === 10
  && /只读 23/.test(mcpLog) && /W01–W09、W99/.test(mcpLog) && !/只读 22|W01–W11/.test(mcpLog),
  `total=${mcpTestIds.length} read=${mcpTestIds.filter(id => /^MCP-\d+$/.test(id)).length} write=${mcpTestIds.filter(id => /^MCP-W/.test(id)).length}`);

// ---------- 3. R5-7 验收与发布材料 ----------
check('ACCEPTANCE.md 存在且包含 A1–A18 逐条小节',
  exists('docs/ACCEPTANCE.md')
  && Array.from({ length: 18 }, (_, i) => `### A${i + 1} `).every(h => read('docs/ACCEPTANCE.md').includes(h)),
  Array.from({ length: 18 }, (_, i) => `### A${i + 1} `).filter(h => !read('docs/ACCEPTANCE.md').includes(h)));
const acc = read('docs/ACCEPTANCE.md');
check('ACCEPTANCE.md 关键实测口径在文中（run-all 15/15、GOLDEN 10/106、MCP 33/33、CONSISTENCY 18/18、DEMO 48/291）',
  /FULL-REGRESSION PASS suites=15 passed=15 failed=0/.test(acc)
  && /GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical/.test(acc)
  && /MCP-TESTS total=33 passed=33 failed=0/.test(acc)
  && /CONSISTENCY total=18 passed=18 failed=0/.test(acc)
  && (/48 步，291 项断言/.test(acc) || /48 步 \/ 291 断言/.test(acc)));
check('ACCEPTANCE.md 诚实声明：A1–A17 通过、A18 部分通过、不声称全部通过',
  /A1–A17/.test(acc) && /A18/.test(acc) && /部分通过/.test(acc)
  && /不能声称 A1–A18 全部通过/.test(acc) && /LIM-09/.test(acc) && /BL-35/.test(acc) && /项目方/.test(acc));
check('ACCEPTANCE.md 含 LIM-01…LIM-12 对照表与未完成项处置（owner）',
  limIds.every(id => acc.includes(id)) && /未完成项与处置/.test(acc) && /Owner/.test(acc) && /运行时 \+ QA|运行时\+QA/.test(acc));

check('RELEASE-NOTES-v0.1.md 存在：0.1 开发基线（非正式发布）、交付内容、快速开始、验收结论、兼容性、证据索引',
  exists('docs/RELEASE-NOTES-v0.1.md'));
const rel = read('docs/RELEASE-NOTES-v0.1.md');
check('RELEASE-NOTES-v0.1.md 口径：开发基线 / 不是正式发布 / A18 部分通过 / LIM-09 / BL-35 / BL-40 / v0.2 backlog',
  /开发基线/.test(rel) && /不是正式发布/.test(rel) && /部分通过/.test(rel) && /LIM-09/.test(rel) && /BL-35/.test(rel) && /BL-40/.test(rel)
  && /R6\.md/.test(rel) && /项目方/.test(rel) && /兼容性注意/.test(rel) && /证据索引/.test(rel));

const r6 = read('docs/archive/phase-reports/R6.md');
const blRows = lines(r6).filter(l => /^\|\s*BL-\d+\s*\|/.test(l));
check('R6.md（v0.2 backlog）含 BL-35 与 BL-40 条目（当前 24 条，含复盘整改 BL-50…BL-55）',
  /^\|\s*BL-35\s*\|/m.test(r6) && /^\|\s*BL-40\s*\|/m.test(r6) && blRows.length === 24
  && ['BL-50', 'BL-51', 'BL-52', 'BL-53', 'BL-54', 'BL-55'].every(id => new RegExp('^\\|\\s*' + id + '\\s*\\|', 'm').test(r6)), blRows.length);

check('R5.md 已同步 R5-7 验收与发布材料（ACCEPTANCE / RELEASE-NOTES 引用）',
  /R5-7/.test(read('docs/archive/phase-reports/R5.md'))
  && /docs\/ACCEPTANCE\.md/.test(read('docs/archive/phase-reports/R5.md'))
  && /docs\/RELEASE-NOTES-v0\.1\.md/.test(read('docs/archive/phase-reports/R5.md')));

// ---------- 4. R5 报告与索引收尾状态（finalize 后应全过） ----------
const r5md = read('docs/archive/phase-reports/R5.md');
check('R5.md 状态为完成（关闭）', />\s*状态：\*\*(完成|已关闭)/.test(r5md), (r5md.match(/>\s*状态：.*/) || [''])[0]);
check('R5.md WBS 无「待做 / 待落盘」残留', !/\|\s*(待做|待落盘)\s*\|/.test(r5md) && !/待落盘/.test(lines(r5md).slice(0, 60).join('\n')));
check('R5.md §7 审查与关闭已填写（R5-REVIEW / R5-REWORK / R5-CLOSURE-REVIEW 引用）',
  /R5-REVIEW\.md/.test(r5md) && /R5-REWORK\.md/.test(r5md) && /R5-CLOSURE-REVIEW\.md/.test(r5md)
  && !/## 7\. 审查与关闭\s*\n\s*待落盘/.test(r5md));
check('R5-REVIEW.md 存在（首轮独立审查记录，非空）',
  exists('docs/archive/phase-reports/R5-REVIEW.md') && read('docs/archive/phase-reports/R5-REVIEW.md').length > 500);
check('R5-REWORK.md 存在（返工记录，非空）',
  exists('docs/archive/phase-reports/R5-REWORK.md') && read('docs/archive/phase-reports/R5-REWORK.md').length > 500);
check('R5-CLOSURE-REVIEW.md 存在（关闭复审，含通过/关闭结论）',
  exists('docs/archive/phase-reports/R5-CLOSURE-REVIEW.md') && /(通过|关闭)/.test(read('docs/archive/phase-reports/R5-CLOSURE-REVIEW.md'))
  && read('docs/archive/phase-reports/R5-CLOSURE-REVIEW.md').length > 500);

const rootReadme = read('README.md');
check('README.md 同步 R5 产物与收尾（ACCEPTANCE / RELEASE-NOTES / verify-r5 / R5 报告）',
  ['docs/ACCEPTANCE.md', 'docs/RELEASE-NOTES-v0.1.md', 'verify-r5.mjs', 'docs/archive/phase-reports/R5.md'].every(s => rootReadme.includes(s)));
const docsReadme = read('docs/README.md');
check('docs/README.md 同步 R5 产物与收尾（ACCEPTANCE / RELEASE-NOTES / R5-REVIEW / R5-REWORK / R5-CLOSURE-REVIEW / verify-r5）',
  ['ACCEPTANCE.md', 'RELEASE-NOTES-v0.1.md', 'R5-REVIEW.md', 'R5-REWORK.md', 'R5-CLOSURE-REVIEW.md', 'verify-r5.mjs'].every(s => docsReadme.includes(s))
  && !/R5-0…R5-7 已完成，R5-8 进行中/.test(docsReadme));

// ---------- 4b. 返工项回归锁定（R5-REVIEW A01–A07） ----------
const goldenSrc = read('tests/golden/run.js');
check('A07：tests/golden/run.js 摘要行按实际双跑结果输出（非无条件 byte-identical）',
  /let doubleFail = 0;/.test(goldenSrc) && /doubleFail\+\+;/.test(goldenSrc)
  && /doubleRun=\$\{doubleFail \? 'MISMATCH' : 'byte-identical'\}/.test(goldenSrc)
  && !/doubleRun=byte-identical`/.test(goldenSrc));
check('A01：打包字节数按提交态标注（R5-5 644,671 / R5-6 645,648 / R5-7 646,610）且保留「随文档变化」声明',
  ['644,671', '645,648', '646,610'].every(s => r5md.includes(s))
  && /随文档/.test(acc) && /随文档/.test(r5md) && /随文档/.test(handtest)
  && !/R5-5 实测为 53 文件 \/ 643,269/.test(acc)
  && !/R5-7 复跑为 645,648/.test(r5md) && !/R5-5 为 53 文件\/643,269/.test(rootReadme));
check('A02：ACCEPTANCE 命令与输出路径一致（统一 tests/.tmp-acc/buy.save.json，无 buy2 副本）',
  !/buy2\.save\.json/.test(acc)
  && /--save-out tests\/\.tmp-acc\/buy\.save\.json/.test(acc)
  && /"saveId":"tests\/\.tmp-acc\/buy\.save\.json"/.test(acc)
  && /"savePath":"tests\/\.tmp-acc\/buy\.save\.json"/.test(acc)
  && /--save tests\/\.tmp-acc\/buy\.save\.json/.test(acc));
const relRefs = Array.from(new Set(rel.match(/\bR[0-5](?:-[A-Z0-9-]+)?\.md\b/g) || []));
const relMissing = relRefs.filter(f => !exists(`docs/archive/phase-reports/${f}`));
check('A03：RELEASE-NOTES 引用的 phase-reports 文件均存在（展开列举，无花括号通配）',
  !/R\{[^}]+\}/.test(rel) && relRefs.length >= 12 && relMissing.length === 0
  && ['R5-REVIEW.md', 'R5-REWORK.md', 'R5-CLOSURE-REVIEW.md'].every(f => relRefs.includes(f)),
  relMissing.length ? relMissing : `refs=${relRefs.length}`);
check('A04：ACCEPTANCE §3 表头改为压缩转述（非冻结原文）；RELEASE-NOTES LIM-10 与规范原文口径一致',
  !/限制摘要（规范 §21 冻结原文）/.test(acc) && /压缩转述/.test(acc)
  && /手测清单为模板/.test(rel) && !/手测文档可作迁移模板/.test(rel));
check('A05：ACCEPTANCE A13 总表带「仅 Windows 10 实测」限定，§4 登记换环境复跑未做',
  /\| A13 确定性与跨平台 \|[^\n]*通过（仅 Windows 10 实测）/.test(acc) && /换环境复跑/.test(acc));
const verifyN = ((runAllText.match(/for \(const n of \[([^\]]+)\]\)/) || [null, ''])[1].split(',').filter(s => s.trim()).length);
const withVerifyTotal = 15 + verifyN;
check('A06：--with-verify 计数同步（run-all 15 + verify-r1..r5 = 20 项；README / docs/README / ACCEPTANCE / RELEASE-NOTES 一致，无 18 项旧表述；R5 报告为历史快照保留当时 19 项口径）',
  verifyN === 5 && withVerifyTotal === 20
  && /verify-r1\.\.r5（20 项）/.test(rootReadme) && /verify-r1\.\.r5（20 项）/.test(docsReadme)
  && /verify-r1\.\.r5/.test(acc) && /20 项/.test(acc)
  && /verify-r1\.\.r5（20 项）/.test(rel) && /19 项/.test(r5md)
  && !/verify-r1\.\.r4（18 项）/.test(rootReadme) && !/verify-r1\.\.r4（18 项）/.test(docsReadme)
  && !/追加 verify-r1\.\.r4，共 18 项/.test(acc)
  && !/--with-verify`?\s*→\s*18\/18/.test(r5md)
  && !/verify-r1\.\.r4\.mjs`（18 项/.test(r5md),
  `verifyN=${verifyN} total=${withVerifyTotal}`);

// ---------- 5. 边界与临时文件 ----------
check('无 package.json / node_modules（零第三方依赖）',
  !exists('package.json') && !exists('node_modules'));
check('临时验收夹具目录 tests/.tmp-acc 已清理', !exists('tests/.tmp-acc'));
const leftovers = fs.readdirSync(path.join(ROOT, 'tests')).filter(f => /^\.tmp/.test(f));
check('tests/ 下无临时驱动/夹具残留（.tmp*）', leftovers.length === 0, leftovers);

console.log(`R5 SELF-CHECK: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`FAILED: ${f.name}`);
  process.exit(1);
}
