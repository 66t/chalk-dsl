# 文档索引

## 当前主文档

| 文档 | 状态 | 说明 |
|---|---|---|
| [GRL-PROJECT-PLAN.md](GRL-PROJECT-PLAN.md) | v1.2 决策稿 | **唯一主企划书**：四个交付物、M+ 档位、R0–R5 阶段 WBS/围栏/验收、A1–A18、防跑偏机制、风险与待批决策；§0.6 为 2026-12-28 目标修订 |
| [CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md) | **0.1 阶段总结（2026-12-28）** | 0.1 是什么/不是什么、交付物、回归证据、能力边界、本轮整改、遗留与 0.2 移交 |
| [CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md) | **0.2 开发计划（草案）** | WP1 组合基准集（BL-50）、WP2 外部对照（BL-54）、WP3 修饰/优先级语义决策（BL-51/52）、WP4 有效值可解释性（BL-53）、WP5 口径复核（BL-55）、WP6 基线维护；出口判据与不做清单 |
| [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) | **0.1 版本说明（开发基线）** | 0.1 是内部开发基线、不是正式发布；交付内容、快速开始、验收结论、已知限制（含领域能力边界）、兼容性、证据索引 |
| [VERSIONING.md](VERSIONING.md) | **版本口径（2026-12-28 校正）** | 产品 0.1/0.2、规范 `SPEC-VERSION: 0.1`、Host API v1（`API_VERSION='1.0'`）、内容/存档契约字段、历史 `v1.0→v0.1` / `v1.1→v0.2` / `v0.9-draftN→v0.1-draftN` 说明与历史快照范围 |

> **版本口径校正（2026-12-28）**：现行文本统一为 **0.1**（下一版本 0.2）；下文各阶段小节中出现的 “R5 候选发布 / 发布签字 / 原 v1.0 称谓之历史记录” 均为 2026-12-27 当时叙述，0.1 不进入发布签字流程（详见 [VERSIONING.md](VERSIONING.md)）。`archive/`、`video/` 成片与 R5 阶段报告作为历史快照不改写。

## v0.1 复盘与方向整改（2026-12-28）

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [CHALK-0.1-REVIEW-RECTIFICATION.md](CHALK-0.1-REVIEW-RECTIFICATION.md) | **整改报告** | 领导 v0.1 复盘逐条核实（接受/限定）、核心开发文档审计、项目目标调整（游戏对象 → 基础规则 → 规则修饰与组合 → 求值）、v0.1 能力归属、Dota 2 式组合探针证据、v0.2 研究路线；不改冻结语义 |
| [adr/0020-v0.1-review-goal-realignment.md](adr/0020-v0.1-review-goal-realignment.md) | **Accepted（2026-12-28）** | 目标层级与叙述顺序调整；v0.1 重新归类为基础规则引擎 + 工程基线；新增 R6 BL-50…BL-55；任何语法扩展先基准/ADR |
| [phase-reports/composition-probe/](phase-reports/composition-probe/README.md) | **可复跑探针** | 用 v0.1 现有语义表达加法/百分比/覆盖/无修饰兜底/眩晕禁止，记录必须手写的建模约定与缺口；`node docs/phase-reports/composition-probe/run.js` |
| [phase-reports/R6.md](phase-reports/R6.md) | v0.2 backlog（§6 新增） | 总数 24 条；§6 BL-50…BL-55：组合基准、修饰语义、优先级/冲突、有效值可解释性、外部对照、口径复核（原 §6/§7 维护规则顺延为 §7） |

## 使用教程

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [manual/index.html](manual/index.html) | **新增（2026-12-27）** | 面向使用者的单页网页教程（W3C 技术报告版式：顶栏、侧栏全文目录、状态框、注释/警告框、表格与代码高亮、移动端抽屉目录；单文件零外部资源）：14 章覆盖快速开始、语言核心（类型/表/规则/约束/操作）、查询与视图、模块与模板、工作区/存档/重放/迁移、四个入口（CLI/Workbench/MCP/Host API）、错误诊断、酒馆悬赏完整实战、LIM-01…LIM-12 边界与语法速查；示例取自仓库并经实跑核对 |

## 技术纪录片（20 分钟教学视频）

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [../video/chalk-documentary-1080p.mp4](../video/chalk-documentary-1080p.mp4) | **成片（2026-12-27）** | 《重新思考游戏开发：一种面向游戏规则的声明式语言》；20:00、1920×1080、30 FPS、H.264 High/yuv420p + AAC 48 kHz 立体声、141.7 MB；78 个动态分镜 + 中文普通话旁白 + 中文字幕（[SRT](../video/chalk-documentary.srt)），以 `examples/battle` 实跑为主线，严格区分「语言 / 解释器 / 运行时」三层与已实现/未实现能力 |
| [VIDEO-RESEARCH.md](VIDEO-RESEARCH.md) | **研究报告** | 源码调查：目录与规模、DSL 语法与语义、Parser/Sema/Interpreter/Runtime 实际流程、7 套真实执行案例、Workbench/MCP/CLI 工具面、与经典编译器架构的差异及未实现功能 |
| [VIDEO-SCRIPT.md](VIDEO-SCRIPT.md) | **20 分钟解说词** | 78 段旁白、章节目标、时间码、术语与画面依据；`video/script.js` 为唯一事实源 |
| [VIDEO-STORYBOARD.md](VIDEO-STORYBOARD.md) | **完整分镜表** | 逐镜头时间码 / 旁白 / 屏幕内容 / 动效与状态起止 / 源码或实跑依据 |
| `video/`（工程源码） | **可复现工程** | `script.js`（分镜与旁白）、`kit.js` + `scenes/*.js`（78 个 Canvas 动态图形）、`build.js`（分段并发渲染 + ffmpeg 混流）、`tts.py`（edge-tts）、`audio_mix.py`（程序化配乐）、`export-docs.js`（导出解说词/分镜表）；`video/build/` 与 `video/*.mp4` 为本地生成物，按 `.gitignore` 不入库 |

## 研究论文（2026-12-28 复盘后重写）

| 文档 | 状态 | 说明 |
|---|---|---|
| [CHALK-PROJECT-MANAGEMENT-PAPER.md](CHALK-PROJECT-MANAGEMENT-PAPER.md) / [.docx](CHALK-PROJECT-MANAGEMENT-PAPER.docx) | **修订版（2026-12-28）** | 《面向游戏规则组合的声明式语言研究——以 CHALK 为例》：按领导复盘意见重写摘要/引言/问题界定/核心主张/实证评估/结论；新增「游戏对象—基础规则—规则修饰与组合—规则求值」模型、Dota 2 式组合探针、与 SQL/Drools/VGDL/Ludii 等对比、证据边界表；工程落地章（RACI/变更流程/门禁）降权保留；原 2026-12-27 治理版不再作为引用依据 |

## 需求输入

| 文档 | 说明 |
|---|---|
| [requirements/需求文本A-项目目标与研究方向.txt](requirements/需求文本A-项目目标与研究方向.txt) | 需求文本 A：项目目标、研究方向、案例与成果清单 |
| [requirements/需求文本B-三门一体方向稿.txt](requirements/需求文本B-三门一体方向稿.txt) | 需求文本 B：最新收紧方向（静态表 / 存档数据 / 操作指令 + 规则与查询） |

## 历史/基线文档（M0–M4）

> M0–M4 源码与 61 项旧测试已归档到 `archive/legacy-chalk-m0-m4/`，不再作为当前实现。旧示例 `examples/{card,dnd,mud,pokemon}` 已于 **R5-2 改写为冻结子集语法**（不再使用 legacy 关键字），与三必验案例同库同引擎，索引见 [examples/README.md](../examples/README.md)；R1 的验收范围说明以 `phase-reports/R1.md` 为准（历史记录不改写）。

| 文档 | 状态 | 说明 |
|---|---|---|
| [spec/CHALK-SPEC.md](spec/CHALK-SPEC.md) | 历史基线规范 | M0–M4 legacy 实现部分的规范；新语言规范见 `CHALK-SPEC-v0.1-draft.md` / `CHALK-R1-SUBSET.md`，不能把旧实现承诺当现状 |
| [spec/COMPILER-RUNTIME.md](spec/COMPILER-RUNTIME.md) | 历史基线文档 | 文件名保留；实现形态已确定为解释器直解，R1 无 Compiler/IR 阶段（`compiler.js` 仅在归档中） |
| [NEW-PROJECT-PLAN.md](NEW-PROJECT-PLAN.md) | 历史规划 | 现有 CHALK M0–M4 的规划与边界原则；路线图由主企划书替代 |
| [M3-M6-PLAN.md](M3-M6-PLAN.md) | 旧路线 | M5/M6 建议暂停，等待 R0 结论 |
| [LANGUAGE-RESEARCH.md](LANGUAGE-RESEARCH.md) | 第一轮研究 | SQL/Datalog/Alloy 等语言研究，可作为 R0 起点 |
| [LEGACY-REVIEW.md](LEGACY-REVIEW.md) | 历史复盘 | 旧 DRPG MAKER 偏差与教训，仍作为约束引用 |

## R0 产出（自验通过，2026-12-27）

> 总体状态见 [research/README.md](research/README.md) 台账：**R0 自验通过（项目方 2026-12-27 指示「不需要外部签字，你能跑通就行」，以可复跑自验为准；外部独立评审未进行、项目方豁免）**；ADR-0001…0015 全部 Accepted（D10=A、D11=B、ADR-0015 三项全收）；全量内部审查（[R0-AUDIT-REPORT.md](phase-reports/R0-AUDIT-REPORT.md)）的 Must 已整改：B-02/B-03/B-04 文档层关闭，B-01（R0-8 未检索 backlog）与 B-05（D11 历史证据不可复跑、fixtures 非官方 schema）作为已披露的已知限制保留，不冒称已解决。自验证据：`verify-r0.mjs` 7/0、`tests/run.js` 61/0、CLI validate 0 错误。

| 目录/文档 | 当前状态 | 说明 |
|---|---|---|
| [research/README.md](research/README.md) | 台账 | R0 WBS/9 项验收对照、剩余工作与验证记录 |
| [research/01–07](research/) | 草稿（01–04/06 已整改） | 问题定义、领域模型、规则模型、执行语义、技术架构、候选语言、原型与阶段计划 |
| [research/08-REFERENCE-RESEARCH.md](research/08-REFERENCE-RESEARCH.md) | **v0.5（完成；受限结论，backlog 已披露）** | 2026-12-27 整改：纠正“五组”来源为需求文本 A 第 422–441 行；补五组×清单覆盖矩阵、借鉴等级/理由/D 映射与未检索 backlog；不称五组全覆盖；未获取原文/未检索项作为已知限制保留 |
| [research/09–11](research/) | 草稿（整改） | 三案例语义稿 v0.2（重写：绑定/diff/约束/回滚/六类适配分析，纸面推演）；对抗评审 v1.2（AR-11 历史证据降级、AR-12 待评审收口）；Workbench IA v0.2（D11 选 B；历史原型 + 44 项安全用例已清理、当前不可复跑） |
| [research/12–13](research/) | 草稿（整改） | MCP 规范与安全 v0.3（官方 latest=2026-07-28 已核实并锁定，ADR-0013 Accepted）、Host API 与三端映射 v0.2（写字段/分页/错误对齐；H-1 随 ADR-0015 关闭） |
| [research/fixtures/mcp/](research/fixtures/mcp/) | 示意夹具（12 JSON + README） | `server/discover`、`tools/list`、`read_table`/`query`、`execute_command` MRTR 重试、`E_STALE_REVISION`、未知工具错误；**非官方 schema 验证结果**，`requestState` 为占位 |
| [spec/CHALK-SPEC-v0.1-draft.md](spec/CHALK-SPEC-v0.1-draft.md) | v0.1-draft9 | R0 语义整改草案 + R1/R2 冻结与实现状态同步 + R1 审查返工（A01–A12）+ R2 冻结与审查返工/复审整改（A01–A14 口径：`SELECT *` 列名、SCC 求值顺序、聚合实参内非相关标量子查询、`HAVING`/`GROUP BY` 不解析别名、`total` 口径、嵌套深度上限）；R2 关键字/词法/错误码以 `CHALK-R2-SUBSET.md` 为准 |
| [adr/README.md](adr/README.md) | 19 Accepted + 1 Proposed | ADR-0001…0018 与 0020 Accepted（0002–0015 D10=A、D11=B；0016 R3 Host API v1 冻结；0017/0018 R4 Host 只追加与 MCP 受控写；0020 v0.1 复盘整改）；ADR-0019 MCP 协议一致性修正 Proposed 待确认 |
| [phase-reports/R0.md](phase-reports/R0.md) | **自验通过收口稿（2026-12-27）** | 项目方指示以自验跑通为准；9/9 自验通过；附规范锚点/命令/输出摘要、重估与风险 owner；外部独立评审未进行（项目方豁免）；已知限制见 §4 |
| [phase-reports/R0-AUDIT-REPORT.md](phase-reports/R0-AUDIT-REPORT.md) | 审查历史 + §10 整改复核 + §11 自验通过收口 | §1–§10 保留原审查「不通过」与整改记录；§11 记录项目方指令、自验命令输出与自验通过收口；非外部独立评审 |
| [phase-reports/verify-r0.mjs](phase-reports/verify-r0.mjs) | 只读自验脚本 | `node docs/phase-reports/verify-r0.mjs` → `R0 SELF-CHECK: 7 passed, 0 failed`；核对文档/ADR/规范锚点/工具映射/fixtures/边界目录 |

## R1 产出（自验通过；审查 A01–A12 返工 + 复审 A13–A16 整改，待项目方确认，2026-12-27）

> 总体状态：**R1 实现与自验可复跑通过；首轮独立复核（A01–A12，结论不通过）已逐项返工，独立复审确认 A01–A12 真实修复，仅遗留 1 中（A13）+ 3 低（A14–A16）已整改并复验；待项目方确认是否关闭 R1 并进入 R2**。自验证据：`node tests/run.js` → `SUMMARY total=54 passed=54 failed=0 skipped=0`；`node docs/phase-reports/verify-r1.mjs` → `R1 SELF-CHECK: 52 passed, 0 failed`。复核证据与复现见 [R1-AUDIT-REPORT.md](phase-reports/R1-AUDIT-REPORT.md)；返工与复审整改见 [R1-REWORK.md](phase-reports/R1-REWORK.md)。（后续进展：R2 已实现并内部闭环，见下节。）

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [spec/CHALK-R1-SUBSET.md](spec/CHALK-R1-SUBSET.md) | **R1-M0 冻结稿** | R1 语法/语义/错误码/Host API 最小集/存档与重放口径；含 O-9/O-10/O-11/O-15 决定与 R2+ 明确不做清单 |
| [phase-reports/R1.md](phase-reports/R1.md) | **自验通过稿（2026-12-27，返工+复审整改后）** | R1 WBS 对照、8 项验收真实输出、三案例命令、已知限制/偏差、自验结论；审查与返工/复审整改摘要 |
| [phase-reports/R1-AUDIT-REPORT.md](phase-reports/R1-AUDIT-REPORT.md) | **审查不通过（历史记录）** | 首轮独立复核 A01–A12：2 阻断（A01/A02）、3 高（A03/A04/A05）及若干中/低；含可复现证据、八项验收逐项复核与整改顺序；未修改源码 |
| [phase-reports/R1-REWORK.md](phase-reports/R1-REWORK.md) | **返工记录（已复审整改）** | A01–A12 逐项处置与回归证据；规范决策登记；复审遗留 A13–A16 整改与复验（§5）；未纳入本轮返工的已知边界 |
| [phase-reports/R1-LEGACY-TEST-MAPPING.md](phase-reports/R1-LEGACY-TEST-MAPPING.md) | 完成 | 旧 61 项测试逐条映射（改写 31 / 替代 11 / 后置 16 / 废弃 3；无静默删除）；旧源码保留在 `archive/legacy-chalk-m0-m4/` |
| [phase-reports/verify-r1.mjs](phase-reports/verify-r1.mjs) | 可复跑脚本 | 回归摘要 + 形态扫描 + CLI Host 边界 + 三案例 validate/execute/replay/不可用/回滚 + 存档分离 + 映射/报告检查；`R1 SELF-CHECK: 52 passed, 0 failed` |

## R2 产出（实现/自验/一致性完成；审查 A01–A10 返工 + 复审 A11–A14 整改，最终复审通过；待项目方确认，2026-12-27）

> 总体状态：**R2 实现、自验、一致性测试可复跑通过；首轮独立审查（A01–A10，1 阻断+2 高+3 中+4 低，结论不通过）逐项返工，复审（A11–A14，结论有条件通过）整改后经同一独立审查子代理最终复审通过（另提 A15/A16 低危措辞已修订）；内部口径 A01–A16 全部闭环**。复验证据：`node tests/run.js` → 54/54/0/0；`node tests/conformance/run.js` → `CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0`（规范示例 17、特性矩阵 94（正/负 47/47，13 项 Must 全覆盖）、查询 API 契约 29）；`node prototypes/workbench-query/e2e.js` → `共 20 项：通过 20，失败 0`；`node docs/phase-reports/verify-r2.mjs` → `R2 SELF-CHECK: 27 passed, 0 failed`。审查与返工见 [R2-AUDIT-REPORT.md](phase-reports/R2-AUDIT-REPORT.md)、[R2-REWORK.md](phase-reports/R2-REWORK.md)。

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [spec/CHALK-R2-SUBSET.md](spec/CHALK-R2-SUBSET.md) | **R2 冻结稿 `v0.1-draft9`** | R2 查询 Must 子集、视图/递归视图、查询嵌入规则/操作、查询 API 契约、错误码与嵌套深度护栏；含 A01–A14 口径澄清 |
| [phase-reports/R2.md](phase-reports/R2.md) | **内部闭环（2026-12-27，待项目方确认）** | R2 WBS/里程碑、9 项验收、特性矩阵、执行证据、审查→返工→复审→最终复审闭环（A01–A16） |
| [phase-reports/R2-AUDIT-REPORT.md](phase-reports/R2-AUDIT-REPORT.md) | **首轮审查不通过（历史记录）** | 独立复核 A01–A10（1 阻断+2 高+3 中+4 低）的事实、复现用例与整改建议；附返工前基线数字；未修改源码 |
| [phase-reports/R2-REWORK.md](phase-reports/R2-REWORK.md) | **返工与复审整改记录** | A01–A10 处置（§2–§4）、复审 A11–A14 整改（§5）、最终复审通过与 A15/A16 修订（§5.1）；未纳入本轮返工的已知边界 |
| [phase-reports/verify-r2.mjs](phase-reports/verify-r2.mjs) | 可复跑脚本 | R1 回归 + R2 一致性 + 原型 E2E + 实现形态（C1 直解无 Compiler/IR/产物）+ 原型边界 + 规范同步 + 6 个新错误码落地 + API 版本/方法面；`R2 SELF-CHECK: 27 passed, 0 failed` |
| [tests/conformance/](../tests/conformance) | 一致性测试集 | `spec-examples.js`（17）、`matrix.js`（94）、`api.js`（29）、`run.js`；逐例经 Host API 执行 |
| [prototypes/workbench-query/](../prototypes/workbench-query) | 原型（非生产） | Workbench 查询组件原型 + `e2e.js`（20 项）；仅经 Host API，不引用 `src/` 解析/求值 |

## R3 产出（2026-12-27 关闭：首轮审查 A01–A09 返工 → 复审有条件通过 → N01–N05 收尾完成）

> 总体状态：**R3 已关闭（2026-12-27）**：语言层（模板/卫生宏/模块/展开诊断/上限）、Host API v1 冻结（`API_VERSION='1.0'`、15 方法、13 字段信封）、MCP 只读骨架（9 只读工具，无写工具，入参 schema 严格校验）、Workbench 只读外壳（写方法 403 `E_WB_READONLY`）。独立审查：首轮不通过（`R3-REVIEW.md` A01–A09）→ 逐项返工 → 复审有条件通过（`R3-CLOSURE-REVIEW.md`，N01 中 + N02–N05 低）→ 收尾完成并关闭。关闭时复验证据：`node tests/run.js` → 54/54/0/0；`node tests/conformance/run.js` → `CONFORMANCE total=273 passed=273 failed=0 coverageFailures=0`；`node tests/r3/run.js` → 49/49；`node tests/mcp/run.js` → 23/23；`node tests/workbench/e2e.js` → 24/24；`node docs/phase-reports/verify-r3.mjs` → `R3 SELF-CHECK: 49 passed, 0 failed`。返工与相位口径同步见 [R3-REWORK.md](phase-reports/R3-REWORK.md)。

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [spec/CHALK-R3-SUBSET.md](spec/CHALK-R3-SUBSET.md) | **R3 冻结子集（v0.1-draft1）** | 模板/卫生宏/模块语法与语义、诊断与上限、Host API v1 摘要（§8 与 HOST-API-V1.md 逐格机械核对）、MCP/Workbench 只读骨架、§11 可执行示例（14 个执行结果） |
| [HOST-API-V1.md](HOST-API-V1.md) | **冻结契约（v1）** | 15 方法、信封 13 字段、诊断 8 字段、Host 错误码、`workspace.list`/`analyze.impact` 语义、对象形状、分页游标、路径沙箱、契约测试清单 |
| [adr/0016-R3-host-api-v1-freeze.md](adr/0016-R3-host-api-v1-freeze.md) | Accepted（2026-12-27） | Host API v1 冻结：15 方法、信封 13 字段、仅增 2 个只读方法、`languageVersion` 仍 `0.9-r1` |
| [phase-reports/R3.md](phase-reports/R3.md) | **完成（2026-12-27 关闭）** | R3 WBS、9 项验收证据、自验结果、实现偏差与 R4 遗留（MCP 源码资源例外、MCP 不支持 close、无 explain 工具、Workbench 附加错误码等）、审查→返工→复审→关闭记录（§7） |
| [phase-reports/R3-REWORK.md](phase-reports/R3-REWORK.md) | 返工记录 | 规范修正 S1–S6、verify-r1/r2 相位口径最小同步、一致性入口接线、首轮审查 A01–A09 返工（§5.1）、复审 N01–N05 收尾（§5.2）、关闭结论 |
| [phase-reports/R3-REVIEW.md](phase-reports/R3-REVIEW.md) | 首轮独立审查记录（不通过） | A01–A09 事实/复现/返工清单 |
| [phase-reports/R3-CLOSURE-REVIEW.md](phase-reports/R3-CLOSURE-REVIEW.md) | 第二轮独立复审（有条件通过） | A01–A09 返工复核、N01–N05 新发现与关闭建议（复审后 N01–N05 已全部收尾，见 R3.md §7） |
| [phase-reports/verify-r3.mjs](phase-reports/verify-r3.mjs) | 可复跑脚本 | 全量套件 + C1 形态 + 引擎无 fs + MCP/Workbench 边界 + Host API v1 冻结文档（§8 摘表与反引号标识符整格核对）+ R3 报告状态；`R3 SELF-CHECK: 49 passed, 0 failed` |
| [tests/r3/run.js](../tests/r3/run.js) | R3 语言层单测 | 49 项：模板/卫生/模块/诊断/上限/Host 适配（含 E01–E14 返工新增） |
| [tests/mcp/run.js](../tests/mcp/run.js) | MCP 测试 | 23 项：discover/tools/resources/只读/hash 不变/stdout 仅协议帧/入参 schema 校验 |
| [tests/workbench/e2e.js](../tests/workbench/e2e.js) | Workbench E2E | 24 项：静态/只读 API/写方法 403/交互与静态安全/CLI 监听地址 |
| [src/mcp/server.js](../src/mcp/server.js) | 生产代码 | MCP 只读骨架（stdio JSON-RPC 2026-07-28，无第三方依赖） |
| [workbench/](../workbench) | 生产代码 | Workbench 只读外壳（`server.js` + `public/{index.html,app.js,styles.css}`） |

## R4 产出（完成并关闭，2026-12-27）

> 总体状态：**R4 完成**：R4-1…R4-11 全部落盘并通过全量回归（存档硬化/迁移链/重放硬化/revision 并发/Host 只追加扩展/影响与 `analyze.prove`/性能与索引/静态扫描 `SCAN PASS files=25 hits=0`/104 码错误码矩阵 212/212/MCP 受控写 33/33/Workbench MVP 37/37/三端一致性 CONS-01…CONS-18 18/18）；R4-12 自验 `verify-r4.mjs` 73/73 + 独立审查 `R4-REVIEW.md`（首轮不通过：A01 中 + A02–A04 低）→ 返工 `R4-REWORK.md` → 独立关闭复审 `R4-CLOSURE-REVIEW.md`（通过关闭，B01/B02 低级非阻断已落字）闭环。最终快照：`node tests/r4/run.js` → 214/214；`node tests/run.js` → 54/54；`node tests/conformance/run.js` → 485/485；`node tests/conformance/error-codes.js` → 212/212；`node tests/mcp/run.js` → 33/33；`node tests/workbench/e2e.js` → 37/37；`node tests/consistency/run.js` → 18/18；`node docs/phase-reports/verify-r3.mjs` → 49/49；`node docs/phase-reports/verify-r4.mjs` → 73/73。详见 [phase-reports/R4.md](phase-reports/R4.md)。

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [spec/CHALK-R4-SUBSET.md](spec/CHALK-R4-SUBSET.md) | v0.1-draft1 | R4 子集规范：存档硬化/迁移/重放/revision、Host 只追加 6 方法、性能、静态扫描、MCP 受控写（§7）、Workbench MVP（§8）、三端一致性（§11）、错误码（§12） |
| [adr/0017-R4-host-api-additive.md](adr/0017-R4-host-api-additive.md) | Accepted | Host API 只追加扩展（15 → 21 方法，不改 R3 冻结语义） |
| [adr/0018-R4-mcp-controlled-write.md](adr/0018-R4-mcp-controlled-write.md) | Accepted | MCP 受控写（默认只读、显式开启、逐次 elicitation 确认、HMAC requestState、审计、限额） |
| [phase-reports/R4.md](phase-reports/R4.md) | **完成（2026-12-27 关闭）** | R4 WBS/验收/自验最终结果/偏差登记；§7 审查（R4-REVIEW）→ 返工（R4-REWORK）→ 独立关闭复审（R4-CLOSURE-REVIEW，通过）闭环 |
| [phase-reports/R4-REVIEW.md](phase-reports/R4-REVIEW.md) | 首轮独立审查（不通过） | 阻断 0/高 0/中 1（A01 `analyze.prove` 循环分支 + `nextCursor` 自环）/低 3（A02 `/api/mode` 同源、A03 迁移 `ops` 顺序、A04 规格缺失 phase） |
| [phase-reports/R4-REWORK.md](phase-reports/R4-REWORK.md) | 返工完成 | A01–A04 整改 + 测试固化（R4 214/214、E2E A05 +5 断言）+ 全量回归无退化 |
| [phase-reports/R4-CLOSURE-REVIEW.md](phase-reports/R4-CLOSURE-REVIEW.md) | 独立关闭复审（通过关闭） | A01–A04 独立探针复核均已关闭；新发现 B01/B02 低级非阻断已落字；15 组回归全绿 |
| [phase-reports/verify-r4.mjs](phase-reports/verify-r4.mjs) | 可复跑脚本 | 全量套件 + 形态/边界/全部件 + Host API 只追加 + R4 契约 + 文档/规范同步 + 收尾状态；`R4 SELF-CHECK: 73 passed, 0 failed` |
| [phase-reports/R4-PERF.md](phase-reports/R4-PERF.md) | 完成 | 性能基准与索引/哈希连接对照口径 |
| [phase-reports/R4-ERROR-CODES.md](phase-reports/R4-ERROR-CODES.md) | 完成 | 错误码覆盖矩阵（104 码：定义来源 / 正例 / 反例 / 覆盖层级；由 tests/conformance/error-codes.js 注册表生成） |
| [tests/r4/run.js](../tests/r4/run.js) | 214 项全过 | 存档/迁移/重放/并发/只读 Host/影响/证明（R4-12 返工新增循环证明与规格缺失断言） |
| [tests/mcp/run.js](../tests/mcp/run.js) | 33 项全过 | 只读 23 + 受控写 10（W01–W09/W99） |
| [tests/conformance/error-codes.js](../tests/conformance/error-codes.js) | 212 项全过 | 104 码正反例 + 静态提取/文档一致性/形态守卫；已接入 `tests/conformance/run.js` |
| [tests/consistency/run.js](../tests/consistency/run.js) | 18 项全过 | R4-11 三端一致性：CLI/Workbench/MCP/Host 同夹具同种子 CONS-01…CONS-18（独立入口） |
| [scripts/scan-no-game-terms.js](../scripts/scan-no-game-terms.js) | 完成 | 静态扫描 0 命中；`--self-test` 16/16 |

## R5 产出（R5 完成并内部关闭，2026-12-27）

> 阶段目标：三端验收、打包与 v0.1 冻结（功能冻结；新需求入 [phase-reports/R6.md](phase-reports/R6.md)）。R5-0…R5-8 全部完成：R5-8（`verify-r5.mjs` 自验 + 独立审查 `R5-REVIEW.md` → 返工 `R5-REWORK.md` → 关闭复审 `R5-CLOSURE-REVIEW.md`）已闭环；详见 [phase-reports/R5.md](phase-reports/R5.md)。
> **验收口径**：A1–A17 通过；A18 部分通过（真实第三方 AI 客户端联调未完成，按 LIM-09 / R6 `BL-35` 登记）；v0.1 退出判定待项目方书面裁决。

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) | **v0.1 冻结（R5-3；E-11 严查回写；E-12/E-13 审计 P0 回写）** | 唯一规范性总纲：164 条编号条款（SCO/LEX/TYP/MDL/PKG/RULE/CON/OP/QRY/VW/MOD/TPL/RUN/SAVE/HOST/ERR/MCP/WB/NFR）、勘误表 E-01…E-13（E-11 = MCP 2026-07-28 协议一致性，ADR-0019；E-12 = 求值诊断定位与 `E_EVAL_LIMIT` 归因、`evalLimit` 校验；E-13 = 迁移后 replay 口径）、§14.1 版本契约与重放语义、已知限制 LIM-01…LIM-12（LIM-02 写明默认预算下递归闭合约 66 边上限）、6 模型 19 个逐字执行示例块、条款↔测试互查表（256 条证据）；`SPEC-VERSION: 0.1` / `FROZEN: 2026-12-27` |
| [tests/conformance/spec-v0.1.js](../tests/conformance/spec-v0.1.js) | 22 项全过 | 冻结标记 + 条款编号/互查表完整 + 证据可解析 + 逐字示例执行；已接入 `tests/conformance/run.js`（总 514） |
| [phase-reports/AUDIT-P0.md](phase-reports/AUDIT-P0.md) | **审计 P0 整改记录** | 导师视角审计 §7 P0 五条：`evalLimit` 校验、求值期诊断定位与 `E_EVAL_LIMIT` 归因、E-12/E-13、版本契约 §14.1、规模上限（66 边/10 万行）与 `perf-bench` 1 万/10 万行规模档；conformance 514/514、R4 215/215、perf-bench `scales=4` |
| [tests/golden/](../tests/golden) | **黄金集（R5-4）** | `cases.json`（7 套示例 10 用例/106 步，固定 `seed=20261227`）+ `expected/`（10 份固定期望输出，含存档 `sha256` + 完整存档文档）+ `run.js`（每用例独立双跑字节一致；`GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`） |
| [scripts/run-all.js](../scripts/run-all.js) | **一条命令全量回归（R5-4）** | 顺序执行 14 个套件/门禁（含三端一致性 18、黄金集、扫描 0 命中、三案例演示），末行 `FULL-REGRESSION PASS suites=14 passed=14 failed=0`；`--with-verify` 追加 verify-r1..r5（19 项） |
| [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md) | **Workbench 用户手册 v0.1（R5-5）** | 启动/打包（D11=B 本地 Web，零构建；源码启动 + 打包目录 + `MANIFEST.json`/启动脚本）、只读/可写模式与安全边界、界面导览、§6.6 七步旅程操作（buy-item 示例）、错误排查、已知限制 |
| [WORKBENCH-HANDTEST.md](WORKBENCH-HANDTEST.md) | **§6.6 手测记录 + 模板（R5-5）** | 真实 Chrome（headless=new + CDP）七步旅程 26/26 通过 + 8 张截图 [screenshots/workbench-v0.1/](screenshots/workbench-v0.1/)；E2E 复跑与打包冒烟记录；可复用空白手测模板 |
| [scripts/package-workbench.js](../scripts/package-workbench.js) | **Workbench 打包（R5-5）** | 复制最小运行集 + `bin/` 启动脚本 + `MANIFEST.json`（逐文件 sha256）并做真实启动冒烟：`PACK PASS` + `PACK SMOKE mode=readonly`（字节数与 `filesDigest` 随 `README.md`/手册更新变化，完整性以包内 `MANIFEST.json` 为准；`dist/` 为生成物不入库） |
| [MCP-INTEGRATION.md](MCP-INTEGRATION.md) | **MCP 接入说明（R5-6）** | 2026-07-28 无状态协议面、环境变量表、9 只读 + 4 写工具清单与结果信封、资源、MRTR/`elicitation` 逐次确认与审计、安全与限额、第三方客户端配置形态与兼容性限制、排查表 |
| [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) | **MCP 联调日志（R5-6）** | 真实 stdio 子进程两段会话（默认只读 17 帧 / `--enable-write` 13 帧 + 审计 9 行）逐帧实测；§6.7 场景对照；真实第三方 AI 客户端**未完成**的尝试记录与 LIM-09 登记 |
| [ACCEPTANCE.md](ACCEPTANCE.md) | **验收记录 A1–A18（R5-7）** | 一键复验 + 总表（A1–A17 通过；A18 部分通过）+ A1–A18 逐条验收条件/命令/实测输出/结论 + LIM-01…LIM-12 对照 + 未完成项与处置（owner：运行时+QA；R6 `BL-35`；签字 `BL-40`） |
| [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) | **v0.1 版本说明（R5-7，2026-12-28 校正为开发基线）** | 版本/冻结日/运行环境、交付内容、快速开始、验收结论（A1–A17 通过、A18 部分通过）、领域能力边界、已知限制、兼容性注意、0.2 backlog 指向、证据索引；不是正式发布 |
| [phase-reports/R5.md](phase-reports/R5.md) | **完成（2026-12-27 关闭）** | R5 WBS 与状态、三案例/跨类型/规范 v0.1/黄金集与全量回归/Workbench 打包与手测/MCP 接入与联调/验收与发布材料/R5-8 自验与关闭证据、已知限制与偏差登记；§7 审查（`R5-REVIEW.md`）→ 返工（`R5-REWORK.md`）→ 独立关闭复审（`R5-CLOSURE-REVIEW.md`，通过）闭环 |
| [phase-reports/verify-r5.mjs](phase-reports/verify-r5.mjs) | 可复跑脚本（R5-8） | 实跑 `run-all.js --verbose` 与 `verify-r4.mjs`（级联 r1–r3）+ 规范冻结/LIM/E/§22、黄金集、run-all 接入、三案例与跨类型、Workbench 打包/手册/手测/截图、MCP 文档与测试计数、验收/发布/backlog 口径、收尾状态、A01–A07 回归锁定（7 条）、边界与临时文件检查（共 64 项）；`R5 SELF-CHECK: 64 passed, 0 failed` |
| [phase-reports/R5-REVIEW.md](phase-reports/R5-REVIEW.md) | 首轮独立审查（有条件通过） | 阻断 0/高 0/中 0/低 7（A01 打包字节归属、A02 ACCEPTANCE 存档路径、A03 发布说明花括号通配、A04 LIM 表头/转述、A05 A13 限定、A06 `--with-verify` 计数、A07 golden 摘要行无条件打印） |
| [phase-reports/R5-REWORK.md](phase-reports/R5-REWORK.md) | 返工记录 | A01–A07 逐项处置、`verify-r5.mjs` 增补 7 条回归锁定（检查 57 → 64）、复跑结果与无退化确认；关闭复审新发现 A08/A09 处置 |
| [phase-reports/R5-CLOSURE-REVIEW.md](phase-reports/R5-CLOSURE-REVIEW.md) | 独立关闭复审（通过关闭） | R5-REVIEW A01–A07 逐项复核全部关闭；新发现 A08/A09（低级，不阻断，已在 R5-8 终稿处理）；独立复跑基线、遗留与关闭建议 |

---

## R5 交付后严查修正（2026-12-27）

> 来源：对 R5 候选发布的独立审查发现的主要缺口与风险，逐项「严查 + 完善」。不改变 v0.1 已冻结的语言/API 能力面，仅做协议一致性修正、测试健壮性加固与文档入册。

| 文档/产物 | 状态 | 说明 |
|---|---|---|
| [CHALK-BOOK.md](CHALK-BOOK.md) | **入册（此前未跟踪）** | 《CHALK 语言之书》5 部 16 章（3,068 行）：从最小程序到四入口与 v0.1 边界；第 15 章「酒馆悬赏」为毕业案例（完整 `system.chalk` + `content.chalkc` + 十条实跑命令） |
| [tests/book/verify-book.js](../tests/book/verify-book.js) | **新增校验脚本** | 抽书中围栏代码实跑：结构（16 章/5 部/围栏下限）+ 第 1 章最小程序（validate/query）+ 第 15 章酒馆悬赏十条命令逐条核对（valid/rows/UNAVAILABLE 退出码 2/s1 与 s2 校验和/rngDraws/replay/prove/E_STALE_REVISION）→ `BOOK-VERIFY pass=22 fail=0`，书内输出与实跑逐字对齐 |
| [tests/helpers/tmp-clean.js](../tests/helpers/tmp-clean.js) | **新增清理加固** | 逐条目 `unlink`/`rmdir` + 重试 + 失败告警（`[tmp-clean]`），补齐 17 处套件/脚本/自验脚本的收尾；修正 `tests/run.js` 的 `cleanup()` 只删文件不删子目录的缺陷；`.gitignore` 兜底 `tests/**/.tmp-*/`、`.tmp-demo-r5-*/` |
| [adr/0019-R5-mcp-protocol-conformance-erratum.md](adr/0019-R5-mcp-protocol-conformance-erratum.md) | **Proposed（待项目方确认）** | MCP 2026-07-28 协议一致性修正记录：`server/discover` 改 `DiscoverResult`、每请求必填 `_meta`（缺 → `-32602`）、版本不符 `-32022`、缺 elicitation 能力 `-32021`、`initialize` `-32601` 并列 `data.supported` |
| [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) | 条款文字 + 勘误 E-11 | MCP-01 / MCP-07 / MCP-12 按官方规范改写；[CHALK-R4-SUBSET.md](spec/CHALK-R4-SUBSET.md) §7.2/§7.5 标注 E-11 回写；[MCP-INTEGRATION.md](MCP-INTEGRATION.md) §3/§6/§9/§10 同步；[MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §7 追加复测逐帧（历史帧保留不改写） |
| [ACCEPTANCE.md](ACCEPTANCE.md) / [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) | 口径同步 | A18 协议子项按 E-11 复测结论更新（结论仍为「部分通过」）；运行环境改为「Node.js 22 LTS 及以上（实测 v22.23.4 与 v24.18.0）」，更正「需 Node 24 / 使用 `node:test`」的旧表述（全仓不使用 `node:test`） |

---

## 归档

- `archive/legacy-chalk-m0-m4/`：M0–M4 legacy 源码与 61 项旧测试，只读基线，不参与 R1 构建。
- `archive/legacy-drpg-maker-2026-12-26.zip`：旧项目完整只读快照，不参与构建，不维护。
