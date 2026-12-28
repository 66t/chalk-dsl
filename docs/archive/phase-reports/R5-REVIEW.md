# R5 首轮审查报告（独立复核）

> 审查日期：2026-12-27
> 审查对象：`docs/ACCEPTANCE.md`、`docs/RELEASE-NOTES-v0.1.md`、`docs/archive/phase-reports/R5.md`、`docs/archive/phase-reports/R6.md`、`docs/spec/CHALK-SPEC-v0.1.md`、`docs/MCP-SESSION-LOG.md`、`docs/MCP-INTEGRATION.md`、`docs/WORKBENCH-HANDTEST.md`、`docs/WORKBENCH-MANUAL.md`、`README.md`、`docs/README.md`、`scripts/verify/verify-r5.mjs`；实现/测试 `scripts/run-all.js`、`scripts/package-workbench.js`、`scripts/demo-three-cases.js`、`tests/golden/run.js`、`tests/conformance/spec-v0.1.js`、`tests/mcp/run.js`、`tests/workbench/e2e.js`、`tests/consistency/run.js`、`workbench/`、`src/`（只读核对）；产物 `tests/shots/*.png`（8 张）。
> 审查方式：静态交叉阅读（冻结规范条款 ↔ 实现 ↔ 测试 ↔ 验收/发布文档）+ 全量实跑基线（14 套件、verify-r1..r5、ACCEPTANCE 内全部 CLI 复验命令、打包与启动冒烟）+ 自写独立探针（真实 stdio 拉起 MCP 只读/写模式两个会话并逐帧比对日志与审计、规范点算、打包字节与提交树对照、链接扫描、截图核验）。
> 审查者：妙手（CatPaw）内部独立子代理（与实现者无共享上下文）；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；Windows 10 + PowerShell 7.5；工作目录 `E:\秘契资料\研究课题\[引擎]DRPG`（零第三方依赖、CommonJS）。
> 落盘说明：①全部探针/夹具置于 `tests/.tmp-r5-review-x1/`（工作区内），复核完成后已整体删除；②实跑 `node scripts/package-workbench.js` 生成的 `dist/` 已删除（`ls -d dist` 不存在）；③**除新增本报告外未修改任何实现/测试/规范/文档**，未执行任何 git 写操作，未改 git config；④按审查任务口径，流程内的未收尾状态——`R5.md` 仍标「进行中」、`R5-REVIEW.md`（本报告）/`R5-REWORK.md`/`R5-CLOSURE-REVIEW.md` 未齐、`verify-r5.mjs` 未跟踪、`scripts/run-all.js` 与 `docs/MCP-SESSION-LOG.md` 有未提交改动、`verify-r5.mjs` 关于收尾文档的检查失败——**不计为缺陷**，只在 §5 如实记录；⑤`scripts/verify/verify-r5.mjs` 在本次审查开始时即为工作区未跟踪文件（`git status --short` 可见），非本次新增；⑥以下所有数字均为本次本人实跑所得。

---

## 1. 结论先行

**总评：有条件通过（首轮）。**

【事实】R5 的产物与证据链经本人独立复跑**基本闭合**（§2.2/§3/§4）：14 套件全绿（`FULL-REGRESSION PASS suites=14 passed=14 failed=0`）、一致性 507/507（含 `spec-v0.1 22/22`）、黄金集 10 用例/106 步双跑字节一致、三案例演示 48 步/291 断言、MCP 33/33、Workbench E2E 37/37、三端一致性 18/18、静态扫描 25 文件 0 命中、verify-r1..r4 = 52/27/49/73 全 0 失败、verify-r5 = `49 passed, 8 failed`（8 项恰好全是收尾文档类）；规范 v0.1 冻结完整（164 条款 / E-01…E-10 / LIM-01…LIM-12 / §22 互查表 164 行 256 条证据，R5 期间 `src/`、`workbench/` 零改动，规范文件仅 R5-3 一次触碰）；打包可跑并可启动冒烟；8 张截图真实非占位；**两个真实 stdio MCP 会话（17 帧 + 13 帧 / 审计 9 行）我能独立复现，日志不是手写的**；A18 的「真实 AI 客户端联调」缺口被如实声明为部分通过并登记 LIM-09 / R6 `BL-35`，**未发现任何伪造输出或夸大结论**。

【事实】本次独立复核确认 **阻断 0、高 0、中 0、低 7（A01–A07），合计 7 项**。全部为文档口径、交叉引用、计数同步与脚本打印层面的瑕疵，**不触及语言语义、规范冻结文本、运行时代码、数据真实性**；但 A01（打包字节数的提交归属标注）与 A02（ACCEPTANCE 中 `buy.save.json` / `buy2.save.json` 路径不一致）会让「照抄文档复跑」的人对不上数，建议随 R5-8 收尾一并修正后关闭：

1. **A01（低）** 打包的 `bytes`/`filesDigest` 被标注为「R5-5 实测 643,269」「R5-7 复跑 645,648」，但按仓库提交树逐字节重算：R5-5 提交态（7aa443a）应为 **644,671**，R5-7 提交态（94a1362 = HEAD）应为 **646,610**（本人实跑一致）。645,648 恰是 R5-6 提交（1917303）的全量；643,269 是 R5-5 树配 R5-4 版 `README.md` 的中间态——两次测量都发生在「当次 README 修订之前」，标注错位一版（差 1,402 / 962 字节）。
2. **A02（低）** ACCEPTANCE A6 印出的命令带 `--save-out tests/.tmp-acc/buy.save.json`，紧随其后的输出却是 `saveId":"tests/.tmp-acc/buy2.save.json"`；A2 的 `save verify` 用的 `buy2.save.json` 没有任何一条所印命令会创建它。同字节副本这一处理本身诚实（:147 披露），但埋在括注里。
3. **A03（低）** RELEASE-NOTES §7（:133）以花括号通配引用 `docs/archive/phase-reports/R{1,2,3,4}-{REVIEW,REWORK,CLOSURE-REVIEW}.md`，其中 `R1-REVIEW.md`、`R1-CLOSURE-REVIEW.md`、`R2-REVIEW.md` **三个文件不存在**（R1/R2 只有 REWORK / CLOSURE-REVIEW）。链接扫描不展开花括号，故未被 verify-r5 拦住。
4. **A04（低）** ACCEPTANCE §3 表头写「限制摘要（规范 §21 冻结原文）」，但 12 行全是压缩改写而非逐字（如 LIM-09 省去 `docs/archive/phase-reports/R5.md` 指向）；RELEASE-NOTES §4（:110）把 LIM-10 转述为「手测文档可作迁移模板」，规范原文是「手测清单为模板」。冻结规范本身未被改。
5. **A05（低）** ACCEPTANCE §1 总表 A13 只写「**通过**」，未带「仅 Windows 10 实测」限定（正文 :380 与 RELEASE-NOTES:82 都带了）；企划书 §5.13（:1277）A13 证据提示含「换环境复跑记录」，该未做项未进 §4 未完成项。
6. **A06（低，预计随 R5-8 自行消除）** `scripts/run-all.js` 的未提交改动已把 `--with-verify` 追加项扩为 verify-r1..r5（19 项），但 `README.md:22/:79`、`docs/README.md:126`、`docs/ACCEPTANCE.md:12/:36/:394` 仍写「verify-r1..r4（18 项）」；`ACCEPTANCE.md:495` 前向引用的「`R5.md` §5 R5-8 与 §7」尚未落盘。verify-r5 目前不校验该计数。
7. **A07（低，脚本健壮性）** `tests/golden/run.js:314` 的摘要行 `doubleRun=byte-identical` 是无条件字面量：若未来双跑分歧，摘要行会与 FAIL 明细自相矛盾（退出码仍正确为 1）。

【建议】按以下顺序收尾（均不阻断 v0.1 冻结，属「有条件」中的条件）：

1. **R5-8 收尾时修 A01–A06**：A01 改标注或按提交态重测（5 处：`README.md:79`、`R5.md:42/:213/:217/:265/:329`、`WORKBENCH-HANDTEST.md:91/:94`）；A02 统一路径（改命令 或 重跑换输出，二选一并保持一致）；A03 展开花括号列举；A04 改表头措辞并恢复 LIM-10 原文；A05 总表补限定 + §4 加一行；A06 把 18→19 / r4→r5 同步四份文档；
2. **A07** 改一行：`doubleRun=${doubleFail ? 'MISMATCH' : 'byte-identical'}`；
3. **verify-r5 增补 3–4 条检查**（见 §4.7 建议），把 A01/A03/A06 这类"文档与仓库状态不一致"变成脚本可拦；
4. 上述完成后重跑 `verify-r5.mjs`（目标 57/57 或按新增检查后的满项数）与 `run-all.js --with-verify`（目标 `suites=19 passed=19 failed=0`），再进入 R5 关闭复审；
5. **A18 与签字**：A1–A17 我已独立验证；A18 的真实 AI 客户端子项请项目方按 `LIM-09` / `BL-35` 书面决定接受（或另排期补齐），v0.1 发布签字与外部独立评审仍属 `R6.md` `BL-40`（企划书 §5.7 要求），不在本轮内部审查范围。

---

## 2. 审查基线与已执行命令

### 2.1 规范与验收基线（关键锚点，行号为现状）

| 锚点 | 位置 | 审查关注点 |
|---|---|---|
| 验收项总表 A1–A18（阶段映射） | `docs/archive/plans/GRL-PROJECT-PLAN.md:1259-1284`（§5.13） | A13 行 `:1277`「同种子重放、两次运行字节一致、**换环境复跑记录**」；A18 行 `:1282`「…+ **真实客户端联调日志**」 |
| v0.1 验收清单 A1–A18 | `docs/archive/plans/GRL-PROJECT-PLAN.md:1319-1336`（§6） | A18（`:1336`）末句「至少 1 个真实 AI 客户端联调记录」——本轮**仅部分满足** |
| R5 WBS（R5-0…R5-8） | `docs/archive/plans/GRL-PROJECT-PLAN.md:1043-1050`、`:1049`（R5-7 验收与发布材料） | 每条有命令/真实输出/结论、无「未验证/待补」（`:1057`） |
| 规范 v0.1 冻结文本 | `docs/spec/CHALK-SPEC-v0.1.md`（164 条款） | §20 逐字示例 19 条 + 15 个 chalk 文件块（6 组模型 / 7 个不同 model id）；§21 LIM 表 `:702-713`（12 行）；§22 互查表 `:717-887`（164 行 / 256 条证据） |
| 勘误 | 规范 E-01…E-10（10 行） | 勘误为规范内既有文本，R5 未二次改写 |
| 验收记录 | `docs/ACCEPTANCE.md`（495 行） | §0 一键复验 `:9-36`；§1 总表 `:47-61` + 诚实声明 `:61`；§2 A1–A18 逐条 `:64-465`；§3 LIM 对照 `:467-484`；§4 未完成项 `:486-491`；§5 复验脚本 `:493-495` |
| 发布说明 | `docs/RELEASE-NOTES-v0.1.md` | 「候选发布（待项目方签字）」；§3 A 表 `:80-…`；§4 LIM 摘要 `:100-…`；§7 引用 `:133` |
| v0.2 backlog | `docs/archive/phase-reports/R6.md` | 18 条 BL，含 `BL-35`（MCP 第三方客户端互操作 / 需 ADR，`:40`）、`BL-40`（外部评审与签字，`:46`） |
| 自验脚本 | `scripts/verify/verify-r5.mjs`（57 项检查） | 见 §4.7 |

### 2.2 已执行的审查命令与结果（全部本人实跑，2026-12-27）

| # | 命令 | 结果行（本人实跑） |
|---|---|---|
| 1 | `node scripts/run-all.js` | `FULL-REGRESSION PASS suites=14 passed=14 failed=0 elapsedMs=15502`（文档记 15347，计时正常波动） |
| 2 | `node scripts/run-all.js --verbose` | 14 套件逐项 PASS：`[1] SUMMARY total=56 passed=56 failed=0 skipped=0`、`[2] EXAMPLES-TESTS total=12 passed=12 failed=0`、`[3] GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`、`[4] CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0`、`[5] R3-TESTS total=49 passed=49 failed=0`、`[6] R4: 214/214 passed`、`[7] MCP-TESTS total=33 passed=33 failed=0`、`[8] WORKBENCH-E2E total=37 passed=37 failed=0`、`[9] CONSISTENCY total=18 passed=18 failed=0`、`[10] R2 查询原型 E2E 共 20 项：通过 20，失败 0`、`[11] PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7`、`[12] SCAN PASS files=25 hits=0`、`[13] SCAN-SELF-TEST total=16 failed=0`、`[14] DEMO PASS：三案例 48 步，291 项断言全部通过（seed=20261227）` |
| 3 | `node tests/conformance/run.js` | `CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0`，其中 `[spec-v0.1] 22/22` |
| 4 | `node scripts/verify/verify-r1.mjs` / `verify-r2.mjs` / `verify-r3.mjs` | `52 passed, 0 failed` / `27 passed, 0 failed` / `49 passed, 0 failed` |
| 5 | `node scripts/verify/verify-r4.mjs` | `R4 SELF-CHECK: 73 passed, 0 failed` |
| 6 | `node scripts/verify/verify-r5.mjs`（清理临时目录后） | `R5 SELF-CHECK: 49 passed, 8 failed`；8 项 FAIL 全部为收尾文档类（R5.md 完成状态 / 无「待落盘」/ §7 已填 / R5-REVIEW / R5-REWORK / R5-CLOSURE-REVIEW 存在性 / README 与 docs/README 收尾同步） |
| 7 | `node scripts/run-all.js --with-verify` | `FULL-REGRESSION FAIL suites=19 passed=18 failed=1`（唯一失败套件 = verify-r5 的收尾文档类检查；其中 1 项系我自己的临时目录触发，删除后已单独复跑 verify-r5 回落 49/8） |
| 8 | `node scripts/package-workbench.js`（跑完删除 `dist/`） | `PACK PASS files=53 bytes=646610 out=dist/chalk-workbench-v0.1 filesDigest=e708424d7f506b5c manifestSha256=b5284b60e5d002ed` + `PACK SMOKE mode=readonly modeStatus=200 writeMethods=0 indexStatus=200` |
| 9 | `git cat-file -s <c>:README.md` / `:docs/WORKBENCH-MANUAL.md`（3f59b7f / 7aa443a / 1917303 / 94a1362） | README = 19716 / 21118 / 22095 / 23057；手册恒 22032 → 打包总量 644,671 / 645,648 / 646,610（见 A01） |
| 10 | ACCEPTANCE 内全部 CLI 命令（`workspace validate` 正/负例、`query` 负/正例、`command dry-run` 不可用/可用、`execute --save-out`、`save verify`、`save replay`、`analyze explain`、`analyze impact`、`analyze prove`） | 逐条输出与 `docs/ACCEPTANCE.md` 一致（JSON 单行压缩后字段与值逐一相符；唯一差异 `elapsedMs` 0↔1，文档已注明随机器波动） |
| 11 | 自写探针：真实 stdio 拉起 `node src/mcp/server.js` 两段会话（只读 17 帧 / `--enable-write` 13 帧 + 审计） | 与 `docs/MCP-SESSION-LOG.md` 关键帧逐项一致，审计 JSONL **恰 9 行**且动作序列一致（详见 §4.4） |
| 12 | 截图核验：`tests/shots/*.png`（8 张） | 8 个互不相同的真实 PNG，尺寸/字节与 `docs/WORKBENCH-HANDTEST.md` §2 表逐一相符（无占位、无 0 字节） |
| 13 | 链接扫描（`docs/**`、`README.md` 内相对链接） | 165 条、0 断链（花括号通配不在扫描口径内 → 见 A03） |
| 14 | 规范点算（自写脚本） | §22：164 行 / 164 个不同 ID / 256 条证据项（241 条 `路径 :: 文本` 锚 + 15 条仅路径）/ 恰 160 行含文本锚、4 行仅路径；E 行 10；LIM 行 12 |
| 15 | `git log --oneline -- src workbench` / `-- docs/spec/CHALK-SPEC-v0.1.md` / `-- tests/conformance/spec-v0.1.js` | `src`/`workbench` 最后触碰 `c1dc091`（R4-12）→ **R5 八个提交（8478d5c…94a1362）零改动**；规范与 spec-v0.1.js 仅 `6fe1826`（R5-3）触碰一次 |
| 16 | `grep -c`/`ls docs/archive/phase-reports/` | R6.md BL 行恰 18 条（BL-01..04、10、11、20..22、30..35、40..42），`BL-35`/`BL-40` 在列；phase-reports 目录清单见 A03 |
| 17 | 清理核验 | `rm -rf tests/.tmp-r5-review-x1 dist` 后 `git status --porcelain` 仅余原有未提交项（`M docs/MCP-SESSION-LOG.md`、`M scripts/run-all.js`、`?? scripts/verify/verify-r5.mjs`）+ 本报告 |

### 2.3 自写探针与清理

- `tests/.tmp-r5-review-x1/`：`bad2.chalk`/`static.chalk`(+`chalkc`) 供 validate/query 负例；`buy.save.json`/`buy2.save.json` 供 A6/A2 复验；`mcp-probe.mjs`/`mcp-probe-ro.mjs` 为 MCP 两个会话的独立驱动（逐行 JSON-RPC 文本帧，子进程真实拉起）；`mcp-ws/`、`mcp-ro/` 为 `examples/buy-item/` 的工作副本。
- 清理：复核结束后整体删除；`dist/` 已删除。**仓库内无本次遗留**。
- 一处本人探针自造错误（写模式探针里我传错 Inventory 查询的列参返回 `undefined`）与实现无关，修正后其余 12 帧与日志逐字一致——如实记录，不计为文档问题。

---

## 3. 诚实性核对表（文档声明 → 本人复核结果 → 结论）

| # | 文档声明（位置） | 本人复核（命令/依据） | 结论 |
|---|---|---|---|
| 1 | A1–A17 通过、A18 部分通过（ACCEPTANCE:61、:54-59；RELEASE-NOTES §3） | 逐条重跑对应命令（§2.2 #1-#10） | **属实**；A18 未夸大（明写「不能声称 A1–A18 全部通过」） |
| 2 | 14 套件 14/14（ACCEPTANCE §0、R5.md:265、README:79） | `run-all.js --verbose`：14/14 全 PASS，逐套件摘要与文档一致 | **属实** |
| 3 | 黄金集 10 用例/106 步、双跑字节一致、逐用例校验和表（R5.md §5 R5-4、ACCEPTANCE A13/A16） | `tests/golden/run.js`：`cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`；逐用例 checksum/bytes 与表一致 | **属实**（但摘要行无条件打印，见 A07） |
| 4 | 一致性 507/507，含 `spec-v0.1 22/22`（R5.md:265、ACCEPTANCE A4） | `tests/conformance/run.js`：507/507，`[spec-v0.1] 22/22` | **属实** |
| 5 | 三案例演示 48 步 / 291 断言（R5.md、README:79） | `demo-three-cases.js`：`DEMO PASS：三案例 48 步，291 项断言全部通过（seed=20261227）` | **属实** |
| 6 | MCP 33/33、Workbench E2E 37/37、三端一致性 18/18 | 直接运行三套 | **属实** |
| 7 | 静态扫描 25 文件 0 命中、自测 16/16 | `scan-no-game-terms.js`：`SCAN PASS files=25 hits=0`；`SCAN-SELF-TEST total=16 failed=0` | **属实** |
| 8 | `src/` 20 文件 10,158 行、R4 后零改动（README:79、R5.md） | 自写脚本点算文件数与物理行数；`git log -- src workbench` 最新触碰为 R4-12 | **属实** |
| 9 | 规范 164 条款 / E-01…E-10 / LIM-01…LIM-12 / §22 每行至少一条证据 | 自写脚本点算：§22 164 行 164 ID、256 条证据（241 文本锚 + 15 仅路径）、160 行含锚；E 10、LIM 12 | **属实**（数量与文档自述一致） |
| 10 | 规范 v0.1 冻结、R5 未改（ACCEPTANCE:484） | `git log -- docs/spec/CHALK-SPEC-v0.1.md`：仅 R5-3 一次提交；工作树无改动 | **属实** |
| 11 | JSON 引用为压缩单行（R5.md:330） | 重跑 ACCEPTANCE 全部 CLI 命令，压缩后字段/值与输出逐一相符（仅 `elapsedMs` 波动） | **属实**（压缩无害、有交代） |
| 12 | `save verify` 复验用 `buy2.save.json`，系 `buy.save.json` 的同字节副本（ACCEPTANCE:147、R5.md:330） | 我用 A6 原命令生成存档并复制同字节副本后复跑 `save verify`，输出一致（除 `saveId`/`elapsedMs`） | **处理方式属实**，但表述埋没在括注，所印命令与 `saveId` 不一致（A02） |
| 13 | 8 张真实 Chrome 截图（HANDTEST §2、ACCEPTANCE A17） | 逐张核验 PNG 头/尺寸/字节互异且与表一致 | **属实**（非占位） |
| 14 | HANDTEST 26/26（真实 Chrome §6.6 七步） | 驱动已删，我无法重跑；有 8 张截图 + 完整记录 + 模板；与 `WORKBENCH-E2E 37/37` 交叉一致 | **未发现矛盾**；属「不可完全复跑」，如实记载 |
| 15 | MCP 两段会话 17 帧 / 13 帧 + 审计 9 行（MCP-SESSION-LOG §1-§4） | 自写 stdio 探针独立复现：会话 A 17 帧、会话 B 13 帧 + 审计恰 9 行；关键字段（protocol 2026-07-28、`-32601`/`-32602`、9/13 工具、11 资源、`nonce_used`、`E_STALE_REVISION`、`fnv1a:189d41c4`、diff `[[1,1,2]]` / gold 50→30）逐一相符 | **属实、可复现** |
| 16 | MCP 只读 23 / 受控写 10（MCP-SESSION-LOG 工作树修订） | `MCP-TESTS total=33`，23+10=33 自洽；只读 9 工具/写模式 13 工具与我的探针一致 | **属实**（该修订正确） |
| 17 | 打包 53 文件；「R5-5 为 643,269」「R5-7 复跑 645,648」（README:79、R5.md:42/:213/:217/:265/:329、HANDTEST:91/:94、ACCEPTANCE:437） | 实跑：53 文件 / **646,610**；按提交树重算：R5-5=644,671、R5-6=645,648、R5-7=646,610 | **53 文件属实；两个字节数的归属标注不实**（A01） |
| 18 | R6 backlog 18 条、含 BL-35 / BL-40 | `grep` 点算：18 行 BL，二者在列，来源与处置与 ACCEPTANCE §4 对应 | **属实** |
| 19 | 链接 0 断链（docs/README 索引完整） | 165 条相对链接 0 断链；8 张截图在 MANUAL 与 HANDTEST 均被引用 | **属实**（花括号通配未在扫描口径 → A03） |
| 20 | 零第三方依赖 / 无 package.json / node_modules | 目录检查 + verify-r5 检查 48 | **属实** |
| 21 | verify-r5 自检 `49 passed, 8 failed`（R5.md §5 R5-8 口径） | 清理临时目录后复跑：`R5 SELF-CHECK: 49 passed, 8 failed`，8 项全为收尾文档类 | **属实**（脚本可失败、非自证式） |
| 22 | 「无未验证占位」（ACCEPTANCE:394） | 全文仅 :384/:394 两处出现「未验证」且为引用验收要求本身 | **属实** |

---

## 4. 逐类复核记录

### 4.1 规范 v0.1 冻结完整性

- **文本冻结**：`git log --oneline -- docs/spec/CHALK-SPEC-v0.1.md` 仅 `6fe1826`（R5-3）一次提交，工作树无改动。R5-4…R5-7 未再触碰规范，`tests/conformance/spec-v0.1.js` 同样仅 R5-3 提交过。
- **结构点算**（自写脚本，§2.2 #14）：§22 互查表 164 行 / 164 个不同 ID（无重复、无缺行）、256 条证据项（241 条带文本锚、15 条仅路径——规范 `:719` 说明「每条路径存在且文本在该文件中命中」为检查器口径，仅路径项同样过检）；E 行 10（E-01…E-10）；LIM 行 12（LIM-01…LIM-12）。
- **逐字示例**：§20 的 19 条可执行示例 + 15 个 chalk 文件块（6 组模型 / 7 个不同 model id，含 `m-bad` / `m-badrule` 两个反例）经 `tests/conformance/spec-v0.1.js`（22 项）全部通过——这是**可执行冻结**，比文字冻结更强。
- **R5-5/R5-6 補证是否改了冻结文本**：**没有**。R5-5 只在 `WORKBENCH-MANUAL/HANDTEST` 与 `ACCEPTANCE §3` 补证；R5-6 只在 `MCP-INTEGRATION/MCP-SESSION-LOG` 与 `ACCEPTANCE §3/§4`、`R6 BL-35` 补证。规范 LIM-09 原文（`:710`「真实第三方 MCP 客户端联调环境在 R5 不具备…」）与 LIM-10 原文（`:711`「手测清单为模板（`docs/archive/phase-reports/R5.md`）」）仍在原处，语态为规范落盘时的「补证前」口径——`ACCEPTANCE.md:484` 已声明这层关系，**不构成改动冻结文本**。仅 **A04** 的措辞问题（表头声称"原文"、发布说明 §4 转述偏离）需要修。

### 4.2 黄金集与全量回归

- `scripts/run-all.js`（14 套件）本人实跑全绿（§2.2 #2）；`--verbose` 下逐套件耗时与摘要正常，`elapsedMs` 与文档差 ~150ms 属计时波动（文档自述 15347）。
- `tests/golden/run.js`：10 用例 / 106 步、每用例在全新 Host + 新工作区独立执行两次并比对期望文件字节、`seed=20261227` 固定；我实跑与 `R5.md` §5 R5-4 的逐用例 checksum/bytes 表一一对应。`tests/golden/` 目录含 `cases.json`、`expected/*.json`（10 个）、`run.js`、`README.md`，结构与文档一致。
- 一条不影响结论的脚本瑕疵：`tests/golden/run.js:314` 的摘要行 `doubleRun=byte-identical` 无条件打印（**A07**），失败路径退出码仍为 1。
- `scripts/run-all.js` 工作树未提交改动仅把 `--with-verify` 追加项由 `[1,2,3,4]` 改为 `[1,2,3,4,5]`（+注释文案），逻辑无误；相应地 `--with-verify` 现为 19 套件（§2.2 #7）。文档计数同步问题见 **A06**。

### 4.3 Workbench、打包与手测

- **打包可跑**：`node scripts/package-workbench.js` 成功，输出 `PACK PASS files=53 bytes=646610 …` + `PACK SMOKE mode=readonly modeStatus=200 writeMethods=0 indexStatus=200`。脚本只写 `--out` 目标（`scripts/package-workbench.js:16/:190-198`），产物集合 = `src/` + `workbench/` 4 文件 + `examples/` + `migrations/chalk-migrations.json` + `README.md` + `docs/WORKBENCH-MANUAL.md` + 两个启动器（`cmd` 50 字节 / `sh` 66 字节）；`MANIFEST.json` 含 `schema=chalk-workbench-package/1`、`gitRevision`、`node`、`layout`、`start`、`totals`、`filesDigest`、53 条 `files[{path,bytes,sha256}]`。冒烟真实拉起包内 `workbench/server.js` 并 GET `/api/mode` 与 `/`。
- **打包数字口径**：见 **A01**。我按仓库提交树重算：`src/`、`workbench/`、`examples/`、`migrations/` 与启动器在 R5 各提交间不变，随提交变化的只有 `README.md` 与 `docs/WORKBENCH-MANUAL.md`（手册自 R5-5 起恒 22032 字节，README 在 R5-5/R5-6/R5-7 三次提交各 +1,402 / +977 / +962 字节）。因此：R5-5 提交（7aa443a）= 644,671；R5-6 提交（1917303）= 645,648（= 文档所称「R5-7 复跑」值）；R5-7 提交（94a1362 = HEAD）= 646,610（= 我实跑）；643,269 恰是 7aa443a 树配 3f59b7f（R5-4）版 README 的中间态。**结论：两次「实测」都是真实运行输出，只是都发生在当次 README 修订之前，标注「R5-5 实测 / R5-7 复跑」错位一版。**`ACCEPTANCE.md:441` 已写明「以退出码 0 + PACK PASS + PACK SMOKE 为准，字节数随文档更新变化」，故不影响验收判定。
- **打包后清理**：`dist/` 已删除，`.gitignore` 已含 `dist/`（HANDTEST:94 所述属实）。
- **手测**：`docs/WORKBENCH-HANDTEST.md` 26 项逐条有前置/步骤/期望/结果，§2 的 8 张截图表与 `tests/shots/*.png` 实际尺寸/字节一一相符，8 张内容互异（我逐张读取确认非占位/非空白）；§3 的 E2E/打包复跑表数字来自真实跑（其中打包字节同 A01 口径问题）。**不可重跑性如实记录**：手测驱动脚本运行后已删除（文档 §1/§3 自述），我无法独立重跑 26/26；这与文档自述一致，不记为缺陷，但复跑性弱于其余证据链，已写入 §3 #14。
- **手册**：`docs/WORKBENCH-MANUAL.md` 9 节结构完整，启动参数表/打包产物启动/`GET /api/mode` 自检/只读 17 与写 4 方法/`confirm:true`/六面板/七步旅程/限制与故障排查齐备，与 `workbench/` 实现口径一致（`--enable-write`、`--root`、`--port`、`--schema-version`）。

### 4.4 MCP（自动化 + 真实 stdio 会话）

- 自动化：`MCP-TESTS total=33 passed=33 failed=0`（只读 23 + 受控写 10，合计与 33 自洽；`docs/MCP-SESSION-LOG.md` 工作树的修订把旧稿「只读 22 / W01–W11」改为「只读 23：MCP-01…MCP-23；受控写 10：W01–W09、W99」，修订本身正确）。
- **真实会话独立复现**（自写 stdio 探针，子进程真实拉起 `src/mcp/server.js`，逐行 JSON-RPC 文本帧）：
  - 会话 A（默认只读，17 帧）：`server/discover` → `protocolVersion=2026-07-28`、`serverInfo={chalk-mcp,1.0.0}`、capabilities 与日志一致；`tools/list` 恰 9 个只读工具；`initialize` → `-32601 E_MCP_UNKNOWN_METHOD`；版本 `2025-06-18` → `-32602`（`expected 2026-07-28, got 2025-06-18`）；`chalk_open` → `ws_1` rev 0；`chalk_validate` valid=true；`describe_object`（BuyItem）参数/`requiresRefs`/效果/位置与日志一致；`chalk_query` → `[[1,50]]`；`chalk_dry_run` buy(1,1,6) `UNAVAILABLE/failedStage=requires`、buy(1,1,2) `ok=true bindings={gold:50,price:10} wouldDrawRng=false`；`resources/list` 11 个；`resources/read summary` 含 `contentTrust:"untrusted-data"`；路径穿越 `source/..%2F..%2Fetc%2Fpasswd` → `-32602 E_MCP_RESOURCE_NOT_FOUND`；只读模式调 `execute_command` → `-32602 Unknown tool`；`chalk_workspace_list` rev 仍 0；`audit=off`（未生成 `.chalk-audit/`）。
  - 会话 B（`--enable-write`，13 帧 + 审计）：`tools/list` 13 个；未声明 elicitation → `E_APPROVAL_REQUIRED reason=client_capability_missing` 且未执行；首调 buy(1,1,2) → `input_required` + `elicitation/create` + 签名 `requestState`，rev 仍 0；`decline` → `reason=declined`；新首调 → `accept` → `ok=true status=committed`，`revision 0→1`，diff `Inventory added [[1,1,2]]`、`Player gold 50→30`、`rngDraws=[]`；重放同一 `requestState` → `reason=nonce_used`；`expectedRevision:0` 过期 → `E_STALE_REVISION(0,1)`；`save_snapshot` 两调确认后落盘 `saves/mcp-session.save.json`，`checksum:"fnv1a:189d41c4"`。审计 JSONL **恰 9 行**，动作序列（`approval_rejected` / `approval_granted`(×?) / `approval_declined` …/ `committed` / `denied`）与日志 §4 表逐行一致。
  - 结论：`docs/MCP-SESSION-LOG.md` 的帧是真实可复现的，「非手写示意」属实；§5 的「真实客户端未完成」与 `LIM-09` / `BL-35` 一致，未发现夸大。
- `docs/MCP-INTEGRATION.md` 的协议面/环境变量/9 与 13 工具/兼容性提示与实测一致。
- A18 判定：协议、安全、审批、审计、限额、幂等、非重放全部通过（自动化 33 + 真实 stdio 两会话）；**「至少 1 个真实 AI 客户端联调记录」未取得**——ACCEPTANCE:59/:61/:445/:465/:490 如实标部分通过并登记 `LIM-09` / `R6 BL-35`，**未伪造**，但 v0.1 是否带此限制发布须项目方书面决定（`BL-40`）。

### 4.5 验收与发布文档（ACCEPTANCE / RELEASE-NOTES / R5.md / README / docs README / MCP-SESSION-LOG）

- **ACCEPTANCE.md（495 行）**：A1–A18 每条含验收条件、命令块、实测输出、结论；§0 给一键复验；§1 总表 + 诚实声明；§3 LIM 对照 12 行 + 冻结声明（:484）；§4 未完成项 2 行（A18 子项、外部评审/签字）；§5 指向 verify-r5。**诚信面**：未夸大、未藏缺口。**瑕疵**：A02（A6/A2 路径）、A04（表头）、A05（A13 总表限定）、A06（:12/:36/:394 计数与 :495 前向引用）。
- **RELEASE-NOTES-v0.1.md**：标题即「候选发布（待项目方签字）」，未僭称已发布；§3 A 表与 ACCEPTANCE 同步（A13 带「Windows 10 实测」限定，:82）；§4 LIM 摘要 12 行；§7 引用 **A03**（花括号含 3 个不存在文件）；§4 LIM-10 转述 **A04**。
- **R5.md**：状态仍「进行中（2026-12-27 开工）」，R5-0…R5-7 标完成、R5-8 待落盘，§5 证据叙述与 §6 偏差（R5-3/R5-4/R5-5/R5-6/R5-7 各一组）与实测相符；**A01** 的字节数问题出现在 :42/:213/:217/:265/:329。
- **README.md / docs/README.md**：R5 产物已索引（ACCEPTANCE、RELEASE-NOTES、MANUAL、HANDTEST、MCP-INTEGRATION、MCP-SESSION-LOG、R6）；`--with-verify` 计数未同步（**A06**）；docs/README 的 verify-r5 收尾项因三个未产出文档而 FAIL（流程内状态）。
- **MCP-SESSION-LOG.md**：§1–§4 实测记录（我已复现）、§5 如实记录未完成与原因、工作树修订（22→23 / W01–W11→W01–W09、W99 + BL-35 引用）正确。
- **R6.md**：18 条 BL，6 个分区（语言与查询 / 引擎与性能 / 存档迁移重放 / 客户端 / 工程与流程 / 维护规则），`BL-35`（`:40`）与 `BL-40`（`:46`）在列且与 ACCEPTANCE §4 呼应；维护规则 3 条明确「本条目不改变已冻结语义/协议」。

### 4.6 索引与链接

- 相对链接扫描：`docs/**` + `README.md` 共 165 条、**0 断链**；8 张截图在 `WORKBENCH-MANUAL.md` 与 `WORKBENCH-HANDTEST.md` 均被引用（不存在孤儿图）。
- 扫描口径不覆盖花括号通配 → **A03** 的三个不存在文件未被拦住；建议 verify-r5 增一条「phase-reports 引用文件存在性」检查（含展开花括号）。
- `docs/README.md` 索引已列 R5 全部产物；未产出的 R5-REVIEW/R5-REWORK/R5-CLOSURE-REVIEW 属流程内状态（§5）。

### 4.7 verify-r5.mjs 质量与自检结果

- **规模与结果**：57 项检查；清理后 `49 passed, 8 failed`，8 项**恰好**全是收尾文档类（R5.md 完成/无「待落盘」/§7 已填、三个收尾文档存在性、README 与 docs/README 收尾同步）。本报告落盘后「R5-REVIEW.md 存在」一项转为通过（见 §5 尾注）。
- **可失败性**：脚本在本次审查中真实失败过（8 项），不是"永不失败"的自证式装饰；且它会**实跑** `run-all.js --verbose` 与 `verify-r4.mjs`（后者级联 verify-r1..r3），并从仓库文件重算规范计数（§22 行数/锚数、E/LIM 行数、golden 期望文件数、MCP 工具 id 数），而不是只 grep 文档。
- **我未发现自欺式断言或明显笔误**；检查 34–47 与 7 项未通过的收尾文档类检查以关键词存在性为主（只能证明「文中出现了这句话」，不能证明叙述真实）——本次我用独立复跑补齐了这层（§3）。
- **口径偏脆/可改进处（非缺陷，建议随收尾一并做）**：
  1. 检查 45 要求 R6 恰 18 条 BL 行；检查 27 要求 §22 恰 164 行且 `≥160` 行带文本锚（现值恰 160，贴阈值）；检查 33 要求 8 张截图文件名固定；检查 38 写死 MCP 33 项 = 只读 23 + 受控写 10。收尾期若新增一条 BL 或调整锚，需同步脚本——建议在脚本头注明这些是"随冻结面变化需维护的常量"。
  2. 检查 49/50 对 `tests/` 下 `.tmp*` 敏感：我自己的审查目录曾使检查 50 多报 1 项失败（清理后回落 49/8）——属预期行为，建议在脚本头注明「审查/返工期间以清理后的结果为准」。
  3. **未覆盖本次发现的 A01/A03/A06**：建议新增 4 条——(a) phase-reports 引用文件存在性（展开 `R{1,2,3,4}-{…}` 花括号）；(b) `run-all.js` 追加的 verify 脚本数 == README/docs README/ACCEPTANCE 所述项数（抓 18/19 脱节）；(c) 若文档保留 PACK 字节数，则按当前树重算 `bytes` 并与文档比对（或统一改为「以实跑为准」不带数字）；(d) `tests/golden/run.js` 摘要行不得无条件打印 `byte-identical`（源码级断言）。
  4. verify-r5 的文档类检查建议区分「必须」与「提示」，避免收尾期的关键词漂移造成误报。

---

## 5. 不计为缺陷的流程内状态（如实记录）

1. **`docs/archive/phase-reports/R5.md` 仍标「进行中」**，R5-8 标「待落盘」，§7 为「待落盘」——R5-8 未做完的应有状态。
2. **`R5-REVIEW.md`（本报告）/`R5-REWORK.md`/`R5-CLOSURE-REVIEW.md` 尚未齐**——审查-返工-关闭复审流程尚未走完；本报告为首轮审查落盘。
3. **`scripts/verify/verify-r5.mjs` 未跟踪、`scripts/run-all.js` 与 `docs/MCP-SESSION-LOG.md` 有未提交改动**——R5-8 的产物与修订尚未提交，属流程内状态（`git status --porcelain` 仅此三项 + 本报告）。
4. **`verify-r5.mjs` 的 8 项失败**——全部为收尾文档类检查，属预期；本报告落盘后「R5-REVIEW.md 存在」一项预期转 ok（我在落盘后复跑了 verify-r5 以确认，结果见本节尾注）。
5. **`run-all.js --with-verify` 当前 `suites=19 passed=18 failed=1`**——唯一失败套件即 verify-r5 的收尾文档类检查；收尾完成后应为 `19/19`。该计数的文档同步见 **A06**（列在 findings，不属流程 tolerated 项，故此处只交叉引用）。
6. **手测驱动脚本已删除**——HANDTEST 自述如此，导致 26/26 不可由我独立重跑；已在 §3 #14 如实记载，不计为缺陷。
7. **计时/`elapsedMs` 波动**——`run-all` 15502 vs 文档 15347、`query` 正例 `elapsedMs` 0 vs 1，属机器波动，文档已注明。
8. **审查期间的清理**——`tests/.tmp-r5-review-x1/` 与 `dist/` 已删除，`git status` 无本次残留。

> 尾注（落盘后复跑 verify-r5 的实测结果）：`R5 SELF-CHECK: 50 passed, 7 failed`——「R5-REVIEW.md 存在（首轮独立审查记录，非空）」一项由 FAIL 转 ok；余下 7 项仍为收尾文档类（R5.md 完成状态 / 无「待落盘」/ §7 已填 / R5-REWORK / R5-CLOSURE-REVIEW / README 与 docs/README 收尾同步）。

---

## 6. 声明

1. 本报告是 **妙手（CatPaw）内部独立子代理** 在 R5 阶段做的首轮独立复核，**不是项目方签字，也不是外部独立评审**（对应 `docs/archive/phase-reports/R6.md` `BL-40`）；v0.1 退出/发布判定权在项目方。
2. 本次审查**未修改任何实现、测试、规范、文档**，**未执行任何 git 写操作**，**未改 git config**；除新增 `docs/archive/phase-reports/R5-REVIEW.md` 外仓库无其他改动；审查期间在 `tests/.tmp-r5-review-x1/` 与 `dist/` 生成的探针/夹具已全部删除。
3. 本报告所有数字均为本人实跑所得（§2.2），未把实现者自验数字当作证据；无法独立复跑的项（HANDTEST 26/26、8 张截图的拍摄过程）已在 §3 #14 如实标注。
4. 结论级别：**有条件通过（首轮）**。条件 = ① R5-8 收尾时修正 A01–A06 并补 verify-r5 覆盖（§4.7 建议）；② 修 A07；③ 项目方就 A18 真实 AI 客户端子项按 `LIM-09`/`BL-35` 书面决定接受或另排期；④ v0.1 发布签字与外部独立评审另按 `BL-40` 走。
5. 审查者：妙手（CatPaw）；审查日期：2026-12-27；报告路径：`docs/archive/phase-reports/R5-REVIEW.md`。
