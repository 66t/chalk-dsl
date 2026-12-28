# CHALK R5 返工记录（首轮独立审查整改）

> 日期：2026-12-27
> 依据：`docs/archive/phase-reports/R5-REVIEW.md`（首轮独立审查，结论「有条件通过（首轮）」）§1 发现与 §4.7 建议。
> 范围：仅整改 R5-REVIEW 的 7 项「低」级发现（A01–A07）及 §4.7 的脚本质量建议；**不改变功能语义、不触碰冻结规范、不改 `src/` 与 `workbench/`**（R5 功能冻结）。零新增错误码、零第三方依赖。改动面：文档口径/计数/交叉引用（`docs/ACCEPTANCE.md`、`docs/RELEASE-NOTES-v0.1.md`、`docs/WORKBENCH-HANDTEST.md`、`docs/archive/phase-reports/R5.md`、`README.md`、`docs/README.md`）、测试脚本打印健壮性小改（`tests/golden/run.js`）、回归入口接入（`scripts/run-all.js`）、自验脚本（`scripts/verify/verify-r5.mjs`）。

## 1. 首轮审查发现回顾

审查结论：**阻断 0、高 0、中 0、低 7（A01–A07）**；全部为文档口径、交叉引用、计数同步与脚本打印层面的瑕疵，不触及语言语义、规范冻结文本、运行时代码、数据真实性。审查建议：R5-8 收尾时修 A01–A06、改 A07、给 verify-r5 增补可拦检查、重跑 `verify-r5.mjs` 与 `run-all.js --with-verify`（目标 `suites=19 passed=19 failed=0`）后进入关闭复审。

| 编号 | 级别 | 发现 | 处置 |
|---|---|---|---|
| A01 | 低 | 打包 `bytes`/`filesDigest` 标注与提交态错位一版（把 643,269 标成「R5-5 实测」、645,648 标成「R5-7 复跑」；按提交树 R5-5 应为 644,671、R5-7 应为 646,610，645,648 是 R5-6 提交态） | 已返工（文档按提交态归属 + 标注当次输出性质） |
| A02 | 低 | ACCEPTANCE A6 命令带 `--save-out tests/.tmp-acc/buy.save.json`，输出却是 `saveId":"tests/.tmp-acc/buy2.save.json"`；A2 `save verify` 复验对象 `buy2.save.json` 无命令创建 | 已返工（统一为 `buy.save.json`，按真实输出重写） |
| A03 | 低 | RELEASE-NOTES §7 以花括号通配 `R{1,2,3,4}-{REVIEW,REWORK,CLOSURE-REVIEW}.md` 引用，含 3 个不存在文件（`R1-REVIEW.md`、`R1-CLOSURE-REVIEW.md`、`R2-REVIEW.md`） | 已返工（逐个展开列举现存文件） |
| A04 | 低 | ACCEPTANCE §3 表头称「规范 §21 冻结原文」但 12 行是压缩改写；RELEASE-NOTES §4 把 LIM-10 转述为「手测文档可作迁移模板」（规范原文「手测清单为模板」） | 已返工（表头改「压缩转述」；LIM-10 恢复原文口径） |
| A05 | 低 | ACCEPTANCE §1 总表 A13 缺「仅 Windows 10 实测」限定；「换环境复跑记录」未进 §4 未完成项 | 已返工（总表补限定；§4 登记为未做 / LIM-12） |
| A06 | 低 | `--with-verify` 已扩为 verify-r1..r5（19 项），但 `README.md` / `docs/README.md` / `docs/ACCEPTANCE.md` 仍写 18 项；verify-r5 未校验该计数 | 已返工（四份文档同步为 19 项；verify-r5 新增计数一致性检查） |
| A07 | 低 | `tests/golden/run.js` 摘要行 `doubleRun=byte-identical` 无条件打印，双跑分歧时会与 FAIL 明细矛盾 | 已返工（按 `doubleFail` 实际结果输出） |

## 2. 整改明细

### A01 打包字节数提交态归属（低）

- **根因**：`WORKBENCH-HANDTEST.md` §3 表与 `R5.md` §5 R5-5 段落记录的是「当次运行时」的 `PACK PASS` 输出，但运行发生在当次 `README.md` 修订并提交**之前**；`README.md` 与发布说明又按「R5-5 实测 / R5-7 复跑」转述，导致 `bytes` 与提交哈希错位一版（差 1,402 / 962 字节）。`R5-6` 的 645,648 确实存在，只是属于 R5-6 提交（`1917303`）。
- **返工**（不改实测记录本身，只把归属说清；同时保留「以退出码 0 + `PACK PASS` + `PACK SMOKE` 为准」的判据）：
  - `docs/WORKBENCH-HANDTEST.md` §3 表（`bytes=643269` 行）与脚注：保留当次输出原样，脚注写明「上表为 R5-5 当次运行输出（当时 `README.md` 尚为 R5-4 版，故为 643,269 字节）」，并列出提交态对应：R5-5（`7aa443a`）644,671、R5-6（`1917303`）645,648、R5-7（`94a1362`）646,610 字节（`filesDigest=e708424d7f506b5c…`、`manifestSha256=b5284b60e5d002ed…`）；补「字节数随文档更新变化」。
  - `docs/archive/phase-reports/R5.md`：§4 行 5、§5 R5-5 注、§5 R5-7 A16/A17 行、§6 R5-5 #1 与 §6 R5-7 #1/#2 全部改为「当次输出 + 提交态对应」（R5-7 提交态 `94a1362` 复跑 = `bytes=646610 … filesDigest=e708424d7f506b5c manifestSha256=b5284b60e5d002ed`；R5-6 基线 645,648）。
  - `README.md` 自验段：`PACK PASS` 条目按提交态标注 R5-5 `7aa443a` 53 文件/644,671、R5-6 `1917303` 645,648、R5-7 `94a1362` 646,610，并写「完整性以 `MANIFEST.json` 为准」。
  - `docs/ACCEPTANCE.md` A17 说明：实测基线仍为 R5-6 提交（`1917303`）原样输出（645,648 / `f05b3c54…`），按提交态列出 R5-5 / R5-6 / R5-7 三值，并注明「R5-8 及之后随 `README.md` 更新再次变化，以当次实跑为准」。
- **回归锁定**：verify-r5 新增 A01 检查——三处文档须含 `644,671`/`645,648`/`646,610` 且含「随文档」声明，同时不含旧错位表述（`R5-5 实测为 53 文件 / 643,269`、`R5-7 复跑为 645,648` 等）。

### A02 ACCEPTANCE A6/A2 存档路径一致（低）

- **根因**：A6 的 `execute --save-out` 输出中 `saveId`/`savePath` 指向 `buy2.save.json`（当时为与 A2 复验分开跑出的另一份输出），但印出的命令是 `buy.save.json`；A2 的 `save verify` 又以 `buy2.save.json` 为对象——「同字节副本」的处理写在括注里，读者照抄命令会对不上号。
- **返工**：按**同一文件**口径统一（不引入副本概念）：
  - A6 命令保持 `--save-out tests/.tmp-acc/buy.save.json`，输出 JSON 改为真实输出的 `"saveId":"tests/.tmp-acc/buy.save.json","savePath":"tests/.tmp-acc/buy.save.json"`（`checksum":"fnv1a:068a06b3"`、`revision":1`、`formatVersion":1` 不变），括注改为「`saved.savePath` 即 A2 `save verify` 的复验对象；`replay` 与 A11 `prove` 亦读取该存档」。
  - A2 `save verify` 命令与输出中的 `saveId` 均改为 `tests/.tmp-acc/buy.save.json`（`valid/checksumOk/contractOk/invariantsOk` 均为 `true`、`diagnostics:[]` 不变），括注改为「复验对象即 A6 的 `execute --save-out tests/.tmp-acc/buy.save.json` 所落盘的同一文件」。
  - **实测复验**（2026-12-27 实跑 `node src/cli.js` 四条命令）：execute → `"saved":{"saveId":"tests/.tmp-acc/buy.save.json","savePath":"tests/.tmp-acc/buy.save.json","checksum":"fnv1a:068a06b3","revision":1,"formatVersion":1}`；`save verify` → `"data":{"saveId":"tests/.tmp-acc/buy.save.json","valid":true,"checksumOk":true,"contractOk":true,"invariantsOk":true,"diagnostics":[]}`；`save replay` 与 `analyze prove` 输出与文档一致。夹具目录 `tests/.tmp-acc` 跑后已清理。
- **回归锁定**：verify-r5 新增 A02 检查——ACCEPTANCE 全文无 `buy2.save.json`，且含 `--save-out tests/.tmp-acc/buy.save.json`、`"saveId":"tests/.tmp-acc/buy.save.json"`、`"savePath":"tests/.tmp-acc/buy.save.json"`、`--save tests/.tmp-acc/buy.save.json`。
- **同步**：`R5.md` §6 R5-7 #2 记录「A2/A6/A11 统一 `buy.save.json`（初稿 `buy2.save.json` 已更正，见 `R5-REWORK.md` A02）」。

### A03 RELEASE-NOTES §7 审查记录引用展开（低）

- **根因**：花括号通配 `R{1,2,3,4}-{REVIEW,REWORK,CLOSURE-REVIEW}` 覆盖了 3 个实际不存在的文件（R1 无 REVIEW/CLOSURE-REVIEW，R2 无 REVIEW；两者命名分别为 `R1-AUDIT-REPORT.md` 与 `R2-AUDIT-REPORT.md`），且链接扫描不展开花括号，verify-r5 未拦住。
- **返工**：`docs/RELEASE-NOTES-v0.1.md` §7 审查与返工记录行改为逐个列举实际文件：
  - `R1：R1-AUDIT-REPORT.md / R1-REWORK.md；R2：R2-AUDIT-REPORT.md / R2-REWORK.md / R2-CLOSURE-REVIEW.md；R3：R3-REVIEW.md / R3-REWORK.md / R3-CLOSURE-REVIEW.md；R4：R4-REVIEW.md / R4-REWORK.md / R4-CLOSURE-REVIEW.md；R5：R5-REVIEW.md / R5-REWORK.md / R5-CLOSURE-REVIEW.md（均位于 docs/archive/phase-reports/）`。
- **回归锁定**：verify-r5 新增 A03 检查——提取 RELEASE-NOTES 中所有 `R[0-5]…\.md` 引用（去重）要求 ≥12 个、全部在 `docs/archive/phase-reports/` 存在、且含 `R5-REVIEW.md`/`R5-REWORK.md`/`R5-CLOSURE-REVIEW.md`，同时全文不得再出现 `R{…}` 花括号通配。

### A04 LIM 表述名实一致（低）

- **根因**：`docs/ACCEPTANCE.md` §3 表头「限制摘要（规范 §21 冻结原文）」与 12 行压缩改写不符；`docs/RELEASE-NOTES-v0.1.md` §4 把 LIM-10 转述成「手测文档可作迁移模板」，偏离规范 §21 原文「手测清单为模板（`docs/archive/phase-reports/R5.md`）」。
- **返工**（**不改冻结规范** `docs/spec/CHALK-SPEC-v0.1.md`，只修引用方措辞）：
  - ACCEPTANCE §3 表头改：`| 编号 | 限制摘要（R5 压缩转述；冻结原文见规范 §21） | R5 补证/对应 |`；脚注写明「本表为压缩转述（非逐字引用），R5-5/R5-6 补证后的对照说明见右列，不修改冻结规范」。
  - RELEASE-NOTES §4 LIM-10 行改为：`Workbench 仅 127.0.0.1、单用户、无认证；手测清单为模板（规范 §21 LIM-10 原文口径）；页面功能以七步旅程为限`。
- **回归锁定**：verify-r5 新增 A04 检查——ACCEPTANCE 不得再出现「限制摘要（规范 §21 冻结原文）」，「压缩转述」须存在；RELEASE-NOTES 须含「手测清单为模板」且不含「手测文档可作迁移模板」。

### A05 A13 限定与换环境复跑登记（低）

- **根因**：ACCEPTANCE §1 总表 A13 行结论只写「通过」，未带正文与发布说明都有的「仅 Windows 10 实测」限定；企划书 §5.13 A13 证据提示含「换环境复跑记录」，实际未做且未进 §4 未完成项。
- **返工**：
  - ACCEPTANCE §1 总表 A13 行：结论改为 `**通过（仅 Windows 10 实测）**`，证据列补「跨平台换环境复跑未做（LIM-12，见 §4）」。
  - ACCEPTANCE §4 未完成项新增一行：`| A13 跨平台「换环境复跑记录」（Linux/macOS） | 未做 | 本轮全部实测仅在 Windows 10（19045）+ PowerShell 7.5 完成；无第二套环境可用 | 按 LIM-12 登记为已知限制（RELEASE-NOTES-v0.1.md §5 已注明）；如需多平台矩阵，进 R6.md 维护规则跟踪 | QA / 发布执行 |`。
- **回归锁定**：verify-r5 新增 A05 检查——总表 A13 行须匹配 `通过（仅 Windows 10 实测）`，且全文含「换环境复跑」。

### A06 `--with-verify` 计数同步为 19 项（低）

- **根因**：`scripts/run-all.js` 工作树改动已把 `--with-verify` 追加脚本扩为 `verify-r1..r5`（14 + 5 = 19 项），四份文档仍写 18 项；`verify-r5.mjs` 也不校验该计数，导致「脚本改了、文档没跟上」无人拦。
- **返工**：
  - `README.md`（自验命令段与「已验证基线」段）：`--with-verify` 一律写「verify-r1..r5（19 项）」；自验命令块补 `node scripts/verify/verify-r5.mjs` 与「R5 交付与回归」注释。
  - `docs/README.md`：`run-all.js` 行同步「`--with-verify` 19 项（追加 verify-r1..r5）」。
  - `docs/ACCEPTANCE.md`：§0 命令注释、实测基线说明、A14 子项与 §5 复验脚本处统一为 19 项（14 套件 + verify-r1..r5；R5-4 时 18 项实测作为历史保留并标明时点）。
  - `docs/RELEASE-NOTES-v0.1.md` §7 一键回归行改为「`--with-verify`（追加 verify-r1..r5（19 项））」。
  - `docs/archive/phase-reports/R5.md` §4 行 2 改为「19 项（追加 verify-r1..r5；R5-8 接入 verify-r5.mjs 后实跑结果见 §5 R5-8）」。
- **回归锁定**：verify-r5 新增 A06 检查——从 `scripts/run-all.js` 源码解析 `for (const n of [...])` 数组长度（须为 5，14 + 5 = 19），并校验 `README.md`、`docs/README.md`、`docs/ACCEPTANCE.md`、`docs/RELEASE-NOTES-v0.1.md`、`docs/archive/phase-reports/R5.md` 均写 19 项且不再残留 `verify-r1..r4（18 项）`/`共 18 项`/`→ 18/18` 旧表述。
- **另**：`scripts/run-all.js` 已接入 `verify-r5.mjs`（`for (const n of [1, 2, 3, 4, 5])`），`--with-verify` 现为 19 项。

### A07 黄金集摘要行按实际双跑结果输出（低）

- **根因**：`tests/golden/run.js` 摘要行把 `doubleRun=byte-identical` 写死为字面量，双跑不一致时虽会 `failed++` 并以 1 退出，但摘要行会与 `FAIL - <id> :: 双跑输出不一致` 明细自相矛盾。
- **返工**（`tests/golden/run.js`，3 处小改，不改用例/期望文件/退出码语义）：
  - 新增 `let doubleFail = 0;`；
  - 双跑不一致分支在 `failed++;` 后 `doubleFail++;`；
  - 摘要行改为 ``console.log(`GOLDEN cases=${manifest.cases.length} steps=${totalSteps} passed=${passed} failed=${failed} doubleRun=${doubleFail ? 'MISMATCH' : 'byte-identical'}`);``。
- **实测复跑**：`node tests/golden/run.js` → `GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`（与改前一致）。
- **回归锁定**：verify-r5 新增 A07 检查（源码级）——`tests/golden/run.js` 须含 `let doubleFail = 0;`、`doubleFail++;`、`doubleRun=${doubleFail ? 'MISMATCH' : 'byte-identical'}`，且不得再出现无条件字面量 `doubleRun=byte-identical` 后紧跟反引号。

## 3. 审查 §4.7 建议项落字

- **脚本头注（建议 1、2）**：`scripts/verify/verify-r5.mjs` 顶部新增「维护提示」注释块——列出随冻结面变化需同步维护的常量（§22 互查表 164 行且 ≥160 行带文本锚、LIM 12 行、E 10 行、golden 10 用例、R6 18 条 BL、MCP 33 项 = 只读 23 + 受控写 10、截图 8 张、`--with-verify` 19 项），并注明「最后两项（`tests/.tmp*` 残留）在审查/返工期间的临时目录下会报失败，以清理后的结果为准」。
- **新增可拦检查（建议 3，实际新增 7 条，脚本检查数 57 → 64）**：`// ---------- 4b. 返工项回归锁定（R5-REVIEW A01–A07） ----------` 段落，分别对应 A07（源码级）、A01、A02、A03、A04、A05、A06（见 §2 各条「回归锁定」）。其中 (a) 对应 A03（phase-reports 引用存在性，且禁用花括号通配）；(b) 对应 A06（run-all 追加脚本数 == 文档所述项数）；(c) 对应 A01（三处提交态字节数 + 禁旧错位表述，并保留「以实跑为准」）；(d) 对应 A07（golden 摘要行不得无条件打印）。
- **「必须」与「提示」区分（建议 4）**：本轮未引入「提示」级别（verify-r5 仍为单一 `check` 计数，全部可失败）；改为在头注声明哪些是「随冻结面固定值常量」、哪些检查对 `.tmp*` 敏感，避免误解。如后续需要软告警，留到 R6。

## 4. 返工后全量回归（2026-12-27，Node v24.18.0 / Windows 10 / PowerShell 7.5）

| 命令 | 结果 |
|---|---|
| `node tests/golden/run.js` | `GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`（A07 修复后复跑） |
| `node scripts/run-all.js` | `FULL-REGRESSION PASS suites=14 passed=14 failed=0 elapsedMs=15501` |
| `node scripts/verify/verify-r1.mjs` / `verify-r2.mjs` / `verify-r3.mjs` / `verify-r4.mjs` | `52/0`、`27/0`、`49/0`、`73/0`（本轮未触碰其覆盖面，未退化） |
| `node scripts/verify/verify-r5.mjs`（返工后、收尾文档未落盘时） | 检查总数 **64**（原 57 + 4b 段 7 条）；`R5 SELF-CHECK: 58 passed, 6 failed`（当时 R5-REWORK 尚未落盘）→ 落盘后 59/5 → 关闭复审落盘后 61/3——失败项全部为收尾文档态，**无一项为返工项回归失败** |
| `node scripts/verify/verify-r5.mjs`（R5-8 终稿后） | `R5 SELF-CHECK: 64 passed, 0 failed` |
| `node scripts/run-all.js --with-verify`（R5-8 终稿后） | `FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=89584`（14 套件 + verify-r1..r5；其中 R5 自验 64/64） |

## 5. 关闭复审输入清单

- 脚本修正：`tests/golden/run.js`（A07，3 处）、`scripts/run-all.js`（既有未提交改动：`--with-verify` 接入 `verify-r5`，19 项）。
- 自验脚本：`scripts/verify/verify-r5.mjs`（头注维护提示 + 4b 段 7 条回归锁定，检查 57 → 64）。
- 文档更正：`docs/ACCEPTANCE.md`（A6/A2 路径统一、§3 表头、A13 限定、§4 新增未完成项、§0/A14/§5 计数 19 项、A17 打包字节归属）、`docs/RELEASE-NOTES-v0.1.md`（§4 LIM-10 原文口径、§7 引用逐个列举、§7 计数 19 项）、`docs/WORKBENCH-HANDTEST.md`（§3 脚注打包字节归属）、`docs/archive/phase-reports/R5.md`（§4 行 2/行 5、§5 R5-5/R5-7 注、§6 R5-5/R5-7 偏差）、`README.md`、`docs/README.md`，以及本文件与 `R5-CLOSURE-REVIEW.md`。
- 未改动：`src/`、`workbench/`、`docs/spec/CHALK-SPEC-v0.1.md`、`tests/conformance/spec-v0.1.js`、`tests/` 其余套件与期望文件、`docs/archive/phase-reports/R5-REVIEW.md`（保持审查原样）。
- 未新增错误码、未新增依赖；除上述文件外无其它改动；夹具目录 `tests/.tmp-acc` 与 `dist/` 已清理。

结论：首轮审查 A01–A07 已全部整改并由 `verify-r5.mjs` 的 7 条脚本级检查固化，全量回归无退化；提交独立子代理做关闭复审（`R5-CLOSURE-REVIEW.md`），通过后进入 `R5.md` 终稿与 R5-8 提交。

## 6. 关闭复审结果与新发现处置（A08 / A09）

关闭复审报告：`docs/archive/phase-reports/R5-CLOSURE-REVIEW.md`（2026-12-27，另一位妙手内部独立子代理；**非项目方签字、非外部评审**）。结论：**通过（关闭）**——A01–A07 经其逐项核对与独立实跑确认全部关闭；无阻断/高/中问题，无伪造或夸大；同时记录 2 项新的低级发现（不阻断关闭）：

| 编号 | 级别 | 发现 | 处置 |
|---|---|---|---|
| A08 | 低（收尾时点） | `docs/README.md` 已先写「R5 完成并内部关闭 / R5-0…R5-8 全部完成」并链接 `R5-CLOSURE-REVIEW.md`，而落盘前 `docs/archive/phase-reports/R5.md` 仍「进行中」、`README.md` 下一步仍写「R5 进行中…R5-8 进行中」 | 已在 R5-8 终稿对齐：`docs/archive/phase-reports/R5.md` 状态改「完成（2026-12-27 关闭）」、WBS R5-8 落实、新增 §5 R5-8 与 §6 R5-8、§7 填写审查→返工→关闭复审记录；`README.md` 头部状态/阶段证据/进展/下一步同步为 R5 完成口径，并与 `docs/README.md` 一致 |
| A09 | 低（措辞） | `docs/archive/phase-reports/R5.md` §6「### R5-4」偏差 #1 仍写「`--with-verify` 追加 `verify-r1..r4.mjs`（18 项…）」，与现行 19 项不一致；verify-r5 的 A06 检查未覆盖此句 | 已改为「R5-4 时追加 `verify-r1..r4`（18 项），R5-8 接入 `verify-r5.mjs` 后共 19 项」；verify-r5 的 A06 检查追加禁用断言 `!/verify-r1\.\.r4\.mjs`（18 项/.test(r5md)`（检查总数仍 64），防止旧措辞回流 |

> 关闭复审记录的流程内实跑：本报告落盘前 `R5 SELF-CHECK: 59 passed, 5 failed`，`R5-CLOSURE-REVIEW.md` 落盘后 `61 passed, 3 failed`（余 3 项为 `R5.md` 状态/WBS/§7 收尾态），`--with-verify` 当时 `suites=19 passed=18 failed=1`（唯一失败 = verify-r5 收尾态检查）——均属 R5-8 收尾前的预期；R5-8 终稿完成后的实测（目标 `64 passed, 0 failed` 与 `suites=19 passed=19 failed=0`）见 `docs/archive/phase-reports/R5.md` §5 R5-8 与 §7。
