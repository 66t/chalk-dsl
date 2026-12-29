# 文档索引

> 收紧后的文档制度：**主文档四类**——理念（[CHARTER.md](CHARTER.md)）、计划（[CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md)）、规范与契约（`spec/` + `HOST-API-V1.md` + `ERROR-CODES.md`）、决策（`adr/`）；其余为参考、0.1 验收快照或 `archive/` 归档。同一事实只在一个权威出处定义，别处只引用。

## 1. 先读这几篇

| 文档 | 说明 |
|---|---|
| [CHARTER.md](CHARTER.md) | **立项理念与方向**：五条公理（规则即数据 / 声明优先 / 无歧义·唯一执行 / 贴人思维 / 消除沟通噪音）、三层划分（声明层 / 数据层 / 操作层）、`Rule` 五元组结构、术语统一表、冲突登记 C1–C5 |
| [CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md) | **0.2 开发计划（理念贯彻 × 0.1 问题清账 · 双线并行）**：P 线 P-1…P-7（Rule 数据结构/静态消歧/结构投影/最小求值/来源解释/语言门控/解释器映射）、F 线 F-1…F-8（口径/证明/D9/WP1/对照/产品小修/生态/收口）、M0–M3 里程碑、9 个决策门、出口判据、不做清单、与旧 WP1–WP7 映射 |
| [VERSIONING.md](VERSIONING.md) | 版本口径：产品 0.1/0.2、规范 `SPEC-VERSION: 0.1`、Host API v1（`API_VERSION='1.0'`）、契约字段、版本纪律 |
| [CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md) | 0.1 阶段总结：是什么 / 不是什么、交付物、回归证据、能力边界、移交 0.2 的遗留 |

## 2. 规范与契约（现行有效）

| 文档 | 说明 |
|---|---|
| [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) | **0.1 唯一规范性总纲**：164 条款、勘误 E-01…E-14、LIM-01…LIM-12、19 个逐字示例块、条款↔测试互查表 |
| [spec/CHALK-R1-SUBSET.md](spec/CHALK-R1-SUBSET.md) · [R2](spec/CHALK-R2-SUBSET.md) · [R3](spec/CHALK-R3-SUBSET.md) · [R4](spec/CHALK-R4-SUBSET.md) | 各阶段冻结子集（增量覆盖；被规范总纲与一致性测试引用） |
| [HOST-API-V1.md](HOST-API-V1.md) | Host API v1 契约：21 方法、13 字段信封、诊断、游标、写约束、幂等 |
| [ERROR-CODES.md](ERROR-CODES.md) | 错误码全集 104 码矩阵（定义来源 / 正例 / 反例 / 覆盖率；由 `tests/conformance/error-codes.js --write-doc` 生成） |

## 3. 决策记录

[adr/README.md](adr/README.md) 为总表（`docs/archive/` 下文件为历史快照，不随后续口径校准改写）（当前 22 Accepted + 1 Proposed：ADR-0019 MCP 协议一致性）。
本轮方向相关：[ADR-0020](adr/0020-v0.1-review-goal-realignment.md)（目标层级）、[ADR-0021](adr/0021-rule-artifact-vs-execution-ir.md)（规则制品 vs 执行中间表示；`Rule` 一等结构）、[ADR-0022](adr/0022-page-rulebase-structure.md)（`Rule`/`Page`/`Rulebase` 三层）、[ADR-0023](adr/0023-save-version-contract.md)（存档版本契约 D9）、[ADR-0001](adr/0001-C1-interpreter-not-compiler.md)（解释器直解，边界经 ADR-0021 澄清）。

## 4. 使用与交付材料

| 文档 / 产物 | 说明 |
|---|---|
| [CHALK-BOOK.md](CHALK-BOOK.md) | 《CHALK 语言之书》5 部 16 章（毕业案例「酒馆悬赏」由 `tests/book/verify-book.js` 抽码实跑校验） |
| [manual/index.html](manual/index.html) | 单页网页教程（14 章，零外部资源） |
| [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md) · [WORKBENCH-HANDTEST.md](WORKBENCH-HANDTEST.md) · [screenshots/workbench-v0.1/](screenshots/workbench-v0.1/) | Workbench 用户手册；真实 Chrome 手测 26/26；8 张截图 |
| [MCP-INTEGRATION.md](MCP-INTEGRATION.md) · [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) | MCP 接入说明；真实 stdio 联调日志（第三方客户端联调未完成：BL-35 / LIM-09） |
| [requirements/](requirements/) | 需求输入原文（需求文本 A / B） |
| [research/README.md](research/README.md) | R0 研究稿台账（01–13 + MCP fixtures）；`research/03-RULE-MODEL.md` 为规则模型研究稿 |
| [research/16-RULE-DATA-MODEL.md](research/16-RULE-DATA-MODEL.md) · [research/17-RULE-STATIC-DISAMBIGUATION.md](research/17-RULE-STATIC-DISAMBIGUATION.md) · [research/composition-bench/](research/composition-bench/README.md) | 0.2 Rule 数据结构 L1 v1（单一 kind 目录 / 五元组 / 组合代数 / 12 例打标）；静态消歧清单与错误码提案（6 个提案码，不进 0.1 104 码）；WP1 规则组合基准（10 类 12 例，已并入 run-all） |
| [prototypes/rule-model/](../prototypes/rule-model/README.md) · [模式库与三套示例](../prototypes/rule-model/patterns/README.md) · [解释器映射表](../prototypes/rule-model/INTERPRETER-MAPPING.md) · [P-5 收口](../prototypes/rule-model/EXPLAINABILITY.md) | 0.2 M1 · P-3/P-4/P-5/P-7 + M2 · P-6 裁定对齐与后续实现：L2 内存规则模型原型（`Rule/RelationEdge/Page/Rulebase` 投影 + 静态消歧检查 + 影响分析 + `Definition→Instance→Result` 组合求值与来源解释；`probe.js` → 92/92、`eval-probe.js` → 107/107）；属性/技能/状态三套模式库示例 + 模板 + `checkRulebase` 静态检查器接入（`patterns/run.js` 17 场景、`patterns/probe.js` 72/72）；P-5 收口契约与真实来源分解；不落盘、非 IR、不改 0.1 |
| [adr/0024-p6-modifier-composition-delivery.md](adr/0024-p6-modifier-composition-delivery.md) | 0.2 M2 · P-6 Accepted ADR：修饰/组合语义留模式库 + 静态检查器（0.2 不新增语言语法）；裁定冲突/并列/叠层/生命周期与 M-01…M-03 |
| [research/comparison/](research/comparison/README.md) · [任务卡](research/comparison/TASK-CARD.md) · [ORACLE](research/comparison/ORACLE.json) · [执行包](research/comparison/execution/README.md) | 0.2 M1–M2 · F-5：EXP-0002 同题对照任务包（属性修饰切片；11 向量 / 3 个可执行实现交叉核对 33/33；Lua 参考未执行、CHALK 0.1 记为不可直接表达）；M2 真实用户执行包（盲化任务书 + 主试手册 + `harness.js` 计时/盲法计分 + E1/E2 演进向量 + 招募文案；`probe.js` 27/27 仅验证机制）；**真实参与者 0 / 2，耗时/错误率待真实执行** |
| [manual/workbench.html](manual/workbench.html) | Workbench 同服务内置手册（顶栏「手册」入口 → `/manual.html`；面板索引、七步旅程位置、PowerShell 5.1 `--args` 传参、常见错误码） |
| [plugins/rider-chalk/README.md](../plugins/rider-chalk/README.md) | 0.2 F-7/F-8 Rider / IDEA 插件 0.2.0：0.1 冻结语法支持 + L1 `annotations.json` 校验/补全/跳转 + CLI 校验动作；11/11 JUnit 与 `buildPlugin` 通过 |

## 5. 0.1 验收与快照（对外口径以本组为准）

| 文档 | 说明 |
|---|---|
| [ACCEPTANCE.md](ACCEPTANCE.md) | 验收记录 A1–A18 逐条实测（A1–A17 通过、A18 部分通过；LIM 对照与未完成项 owner） |
| [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) | 0.1 版本说明（**开发基线，不是正式发布**）：交付内容、快速开始、验收结论、兼容性、证据索引 |
| [CHALK-0.1-REVIEW-RECTIFICATION.md](CHALK-0.1-REVIEW-RECTIFICATION.md) | 2026-12-28 复盘整改报告（逐条核实、探针证据、目标层级调整） |
| [CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md) | 0.1 阶段总结（见 §1） |
| [archive/phase-reports/R6.md](archive/phase-reports/R6.md) | 0.2 backlog（24 条；§6 为 BL-50…BL-55） |
| [CI-AND-RERUN.md](CI-AND-RERUN.md) | 最小 CI（`.github/workflows/ci.yml`）与干净克隆独立复跑记录（2026-12-29，F-4） |

## 6. 阶段历史（R0–R5 均内部关闭，报告在归档）

阶段自验脚本已迁至 [`scripts/verify/`](../scripts/verify/)：`node scripts/verify/verify-r1.mjs` … `verify-r5.mjs`，随 `node scripts/run-all.js --with-verify` 一起跑（**verify-r1..r5（20 项）**：run-all 15 套件 + verify 5 项，末行 `FULL-REGRESSION PASS suites=20 passed=20 failed=0`）。

- R0：`research/` 台账 + `archive/phase-reports/R0.md`、`R0-AUDIT-REPORT.md`（自验 7/7）。
- R1–R3：实现与自验 + 独立审查/返工/复审闭环（`R1-AUDIT-REPORT.md`、`R1-REWORK.md`、`R2-AUDIT-REPORT.md`、`R2-REWORK.md`、`R2-CLOSURE-REVIEW.md`、`R3-REVIEW.md`、`R3-REWORK.md`、`R3-CLOSURE-REVIEW.md`）。
- R4：总体状态：**R4 完成**（2026-12-27 关闭）。R4-12 产物：`scripts/verify/verify-r4.mjs`、审查闭环 `R4-REVIEW.md` → `R4-REWORK.md` → `R4-CLOSURE-REVIEW.md`、三端一致性 [tests/consistency/run.js](../tests/consistency/run.js)、性能 [R4-PERF.md](archive/phase-reports/R4-PERF.md)、错误码矩阵 [ERROR-CODES.md](ERROR-CODES.md)。

| 阶段报告 | 状态 |
|---|---|
| [phase-reports/R4.md](archive/phase-reports/R4.md) | 完成（2026-12-27 关闭）：WBS / 验收 / 自验 / 偏差 / 审查闭环 |
| [phase-reports/R5.md](archive/phase-reports/R5.md) | 完成（2026-12-27 关闭）；R5-8 自验见 `scripts/verify/verify-r5.mjs` |
| R5-REVIEW.md · R5-REWORK.md · R5-CLOSURE-REVIEW.md | 均在 `archive/phase-reports/`；首轮有条件通过 → 返工 → 关闭复审通过 |
| verify-r4.mjs · verify-r5.mjs | 已迁至 `scripts/verify/`；`verify-r5.mjs` 64/64、`verify-r4.mjs` 73/73 |

## 7. 归档（`docs/archive/`，只读历史，不改写）

| 目录 | 内容 |
|---|---|
| [archive/phase-reports/](archive/phase-reports/) | R0–R6 报告、审查/返工/复审记录、`AUDIT-P0.md`、`R1-LEGACY-TEST-MAPPING.md`、`composition-probe/`（可复跑探针，`node docs/archive/phase-reports/composition-probe/run.js`） |
| [archive/plans/](archive/plans/) | 历史规划与论文：[GRL-PROJECT-PLAN.md](archive/plans/GRL-PROJECT-PLAN.md)（v1.2 唯一主企划书，现行角色由 CHARTER + 0.2-PLAN 取代）、`LEGACY-REVIEW.md`、`M3-M6-PLAN.md`、`NEW-PROJECT-PLAN.md`、`LANGUAGE-RESEARCH.md`、`CHALK-PROJECT-MANAGEMENT-PAPER.md/.docx` |
| [archive/spec/](archive/spec/) | 历史规范：[CHALK-SPEC.md](archive/spec/CHALK-SPEC.md)（legacy v1.0 基线）、`COMPILER-RUNTIME.md`、`CHALK-SPEC-v0.1-draft.md`（v0.1-draft9 草稿，非规范） |
| [archive/video/](archive/video/) | 20 分钟纪录片配套稿（`VIDEO-RESEARCH/SCRIPT/STORYBOARD.md`；成片 `video/chalk-documentary-1080p.mp4`，片中旧称 v1.0 对应当前 0.1） |
| `archive/legacy-chalk-m0-m4/`（仓库根） | M0–M4 legacy 源码与 61 项旧测试只读基线；另有旧项目 zip 快照 |

> 归档文档中的路径与计数为当时快照；口径以本文件、[CHARTER.md](CHARTER.md) 与 [VERSIONING.md](VERSIONING.md) 为准。文档链接检查：`node scripts/check-doc-links.js` → `DOC-LINKS PASS`。
