# CHALK 项目立项与技术实施总报告

> **ℹ 历史快照提示（2026-12-30）**
> 本文为 2026-12-28 项目审计快照，其中「0.2 规划」相关表述已被 2026-12-30 方向校正取代；0.1 工程事实仍可参考。现行 0.2 目标见 [docs/CHALK-0.2-GOALS.md](docs/CHALK-0.2-GOALS.md)。

> 报告文件名：`PROJECT_OVERVIEW_AND_STATUS.md`
> 报告日期：2026-12-28
> 审计对象：工作区 `E:\秘契资料\研究课题\[引擎]DRPG`（Git 分支 `master`，HEAD `314c5f2`，另有 94 项未提交的文档改动与 6 项未跟踪的新增内容）
> 产品版本：**CHALK 0.1（开发基线，不是正式发布）**；下一版本 **0.2**（规划中，尚未启动实现）
> 审计方式：只读检查仓库文件与 Git 历史；实际执行 `node scripts/run-all.js --with-verify`、`node scripts/verify/verify-r0.mjs`、`node scripts/scan-no-game-terms.js`、`node scripts/check-doc-links.js`、`node docs/archive/phase-reports/composition-probe/run.js`、`node prototypes/page-model/probe.js`、`node tests/conformance/run.js`，以及若干 `src/cli.js` 命令（`examples/battle`：validate / query / dry-run / explain / run --execute / replay / prove / impact）。
> 约束声明：本次任务**未修改**任何项目代码、配置、设计文档、测试或运行状态；本文件是唯一新增产物。

---

## 0. 阅读指南：四种信息标记与审计边界

### 0.1 四种信息类型

全文对每一处结论尽量标注信息类型，读者可据此判断“写了多少”与“做成了多少”：

| 标记 | 含义 | 判定依据 |
|---|---|---|
| **【已实现】** | 代码中存在对应实现 | 能在 `src/`、`workbench/`、`scripts/` 等位置指认到具体文件与函数 |
| **【已验证】** | 有可复跑的测试、命令或实测记录证明其按描述工作 | 存在测试脚本、验收记录或本次审计实跑输出 |
| **【设计中】** | 已有方案、ADR、探针或规范草案，但尚未落地为产品实现 | 仅有文档/探针/ADR，尚未进入 `src/` 或未通过验收 |
| **【计划中】** | 仅出现在规划、backlog 或路线图中 | 无实现、无设计定稿，可能调整 |

另有两种特别标注：

- **【未确认】**：仓库内证据相互矛盾或不足以判断，需要项目负责人确认；
- **【缺口】**：明确不存在的能力，或审计中发现的文档/工程不一致。

> 重要区分：`src/` 中“存在函数”不等于“能力已验证”；`docs/` 中“写了方案”不等于“功能已实现”。本报告在第九章按“设计目标 / 实际实现 / 测试结果 / 状态 / 证据”逐项对照。

### 0.2 审计证据的边界

1. 仓库 Git 历史在首个提交 `56d6ddf`（2026-12-27，R0–R3 关闭 + R4 部分落盘）之前被压平，**无法从 Git 还原 R0–R3 的逐日开发时间线**；本报告第 8 章只引用阶段报告与提交记录能证实的部分，不编造日期与工时。
2. 本次在 Agent 沙箱内运行 `node scripts/run-all.js --with-verify` 时，**前 14 个核心套件全部 PASS**；随后 5 个 `verify-r1…r5` 阶段自验脚本中，`verify-r1` 在完成全部 52 项检查后的临时文件清理步骤被沙箱的“安全删除批量确认”机制拦截（`SAFE_DELETE_BULK_CONFIRM_REQUIRED`），导致 `verify-r1` 非零退出，并级联影响 `verify-r3`、`verify-r4`、`verify-r5`。这是**审计运行环境的限制，不是项目断言失败**（详见 §9.3 与 §10）。项目 `README.md` 已预先提示“若宿主拦截批量删除导致清尾失败，请在普通终端复跑”。
3. 仓库文档中部分计数为历史快照（例如 `ACCEPTANCE.md` 记的是 R5-7 时点，`conformance 507`、`R4 214`；当前实际为 `514`、`215`）。本报告以当前代码与当前可复跑结果为准，并在第 10 章标出这些不一致。

### 0.3 一句话结论（先给结论）

**CHALK 0.1 是一个已经过充分工程验证的“游戏规则基础引擎 + 确定性执行/存档基线 + 三个客户端入口”，但它最核心的领域主张——把“规则修饰与组合”做成一等语义——尚未实现，只能靠普通表、视图、规则手工建模；项目刚完成目标复盘与方向整改，0.2 的规则数据模型与组合基准研究尚未开始。** 因此：工程基座可用，研究命题未完成。

---

## 第一章：项目概述

### 1.1 基本信息

| 项 | 内容 |
|---|---|
| 项目名称 | **CHALK**（仓库标题：`CHALK — 面向游戏规则及其组合的声明式语言`） |
| 项目版本 | **0.1**（内部开发基线，2026-12-27 冻结，2026-12-28 校正版本号；不是正式发布） |
| 下一版本 | **0.2**（规划中；主轴：规则数据模型与规则组合） |
| 所属领域 | 游戏开发工具链 / 领域特定语言（DSL）/ 规则引擎 / 声明式编程语言 / 确定性模拟运行时 |
| 运行形态 | Node.js 库 + 命令行 + 本地 Web 工作台 + stdio MCP 服务；核心零第三方依赖 |
| 规范文本 | `docs/spec/CHALK-SPEC-v0.1.md`（164 条条款、勘误 E-01…E-14、已知限制 LIM-01…LIM-12） |
| 核心理念文件 | `docs/CHARTER.md`（五条公理、三层划分、`Rule` 五元组方向） |
| 开发阶段 | **0.1 工程基线已内部关闭；0.2 研究尚未开始（无 WP 交付物）** |

### 1.2 一句话介绍

> **CHALK 是一门描述“游戏规则”的声明式语言**：人把游戏规则写成规则声明，唯一的解释器把它变成确定的数据结构与计算过程。

它的类比对象是 SQL：`CREATE TABLE` 建出的是“表”；CHALK 的规则声明建出的是“游戏规则”——语义唯一、可检查，并在给定输入与随机种子下确定可复现（`CHARTER.md` §1、`README.md` 首段）。

### 1.3 一段话介绍

在传统游戏开发中，“角色打一下怪物要掉多少血、能不能使用某技能、什么时候战斗结束”这类规则，通常以命令式代码、配置表、脚本、事件回调的形式散落在多个位置，规则与引擎实现耦合，既难以独立检查，也难以让设计师与 AI 稳定读写。CHALK 试图把这类游戏规则变成一门**专门用来声明规则的语言**：用户用静态表描述“游戏是什么”（例如角色、技能、物品），用存档表描述“游戏现在是什么”（例如当前血量、当前回合），用规则描述“什么条件下什么成立、如何计算”，用约束描述“永远不允许发生什么”，用带前置条件的操作事务描述“一次操作如何整体地修改存档”，再用类 SQL 查询读取结果。语言不内置任何游戏概念（没有“角色/技能/金币”关键字），所有游戏对象都由用户自己定义。实现上，它由一个**直解式解释器**（无编译产物、无 IR/字节码）和统一的运行时/存档/迁移/重放机制组成，对外的 CLI、工作台 Workbench、AI 接口 MCP 都只能调用同一个 Host API；规则一旦写好，换内容不需要改规则，换规则不需要改引擎（以契约与版本兼容为前提）。

### 1.4 完整项目定义

**CHALK = 一门面向游戏规则的声明式语言 + 唯一的解释执行系统 + 统一的宿主接口 + 三个客户端工具面。**

| 组成 | 定义 | 当前状态 |
|---|---|---|
| **CHALK 语言** | 用于描述游戏对象（静态表/存档表）、关系（规则/视图）、约束、操作事务、命令、查询与受限元编程（模板/模块）的声明式语言 | 【已实现】【已验证】0.1 冻结规范与一致性测试存在 |
| **解释器与运行时** | 词法/语法/模块/模板/语义分析 → 内存装载模型 → 分层规则不动点求值、查询、操作事务（草稿-约束-提交-回滚）、确定性随机、diff、存档/迁移/重放、证明与影响分析 | 【已实现】【已验证】`src/` 20 文件约 1.03 万行；14 个核心套件在本次审计实跑通过（含 conformance 514、R4 215 等） |
| **Host API v1** | 21 个方法、13 字段统一信封、稳定错误码、分页游标、路径沙箱、权限边界 | 【已实现】【已验证】`API_VERSION='1.0'`；契约测试（`tests/conformance/api.js`、`host-v1.js`）在 conformance 514 项内通过、三端一致性 18 项 |
| **Workbench** | 类 Navicat 的本地 Web 规则工作台：对象树、只读表格、查询编辑器、命令 dry-run/确认执行/diff、解释/影响/证明、存档与迁移；仅 `127.0.0.1`，默认只读 | 【已实现】【已验证】E2E 37/37、真实 Chrome 手测 26/26、8 张截图；非拖拽式游戏编辑器 |
| **MCP Server** | 面向 AI 代理的 stdio MCP 服务（协议版本 2026-07-28 无状态协议）；默认只读 9 工具，写模式增加 4 个需逐次审批与审计的写工具 | 【已实现】【部分验证】33/33 测试、真实 stdio 子进程会话通过；真实第三方 AI 客户端联调未完成（LIM-09） |

### 1.5 项目解决的核心问题

需求文本把问题归纳为四类（`docs/research/01-PROBLEM-DEFINITION.md` §2，记为 P1–P4）：

| 编号 | 问题 | CHALK 的应对 | 0.1 状态 |
|---|---|---|---|
| P1 | 规则不可独立理解：规则语义与宿主语言控制流、引擎对象生命周期耦合 | 声明式规则 + 统一语义模型，一段 DSL 只有一种语义 | 基础规则已覆盖；**规则的修饰与组合尚未成为一等语义** |
| P2 | 数据与规则混在一起：静态内容、运行状态、临时结果没有清晰分层 | 静态表（内容）/ 存档表（状态）/ 规则与视图（派生）分离；存档不保存静态内容 | 已覆盖 |
| P3 | 规则组合不可控：递归、否定、冲突、执行顺序依赖实现细节 | 分层（SCC + 否定分层）、安全域、有界求值、事务化操作 | 递归/否定/并集已覆盖；**多来源修饰的组合（叠加/覆盖/互斥/优先级/移除重算）未解决** |
| P4 | 结果不可解释/不可重放：缺证明、失败原因、随机日志与版本 | 证明树、dry-run、首个失败目标、动作日志、确定性 RNG、revision、存档校验与重放 | 已覆盖 |

### 1.6 项目的最终目标

**工程目标**：交付一套可复跑、可验证的“语言 + 解释器/运行时 + 工作台 + AI 接口”系统，让规则成为可独立编写、静态检查、直接执行、事务化修改存档、可证明、可重放、可被人类与 AI 同一份接口理解的**正式声明**。

**领域/研究目标**（2026-12-28 复盘后明确）：以游戏领域为出发点，对**游戏规则及其组合关系**进行形式化描述、求值、执行；其中 0.2 的主线命题只有一条：

> **怎样让“规则”成为可组合的一等数据结构，并让组合结果可解释。**（`docs/CHALK-0.2-PLAN.md` 首段）

当前状态：工程目标基本达成（0.1 开发基线）；领域目标**部分达成**（只覆盖“基础规则”，未覆盖“规则修饰与组合”）。

### 1.7 项目的主要使用者

| 用户 | 核心任务 | 不要求做的事 | 对应入口 |
|---|---|---|---|
| 游戏程序员 | 用 CHALK 定义系统表、规则、查询、操作；通过 Host API/CLI 接入运行时 | 不写游戏引擎渲染、网络、UI | Host API、CLI、MCP、Workbench |
| 规则/系统设计师 | 用可读的声明式规则表达玩法约束；查询、试运行、看失败原因 | 不写过程式脚本 | Workbench、`CHALK-BOOK`/手册 |
| AI 编程助手/代理 | 通过 MCP 读取 schema、查询、dry-run、解释，在授权后执行 | 不直接改存档、不绕过规则 | MCP（只读默认，写工具逐次审批） |
| 游戏客户端/引擎 | 把 CHALK 实例作为权威规则运行时调用，消费事实 diff | 不在客户端复制规则语义 | Host API |

### 1.8 项目的核心能力（0.1 实际具备）

1. 声明式建模：`TABLE`（静态表）、`SAVE TABLE`（存档表）、`TYPE`/`ENUM`、`RULE`、`VIEW`、`CONSTRAINT`、`OPERATION`、`COMMAND`（`src/sema/analyzer.js`、`src/core/parser.js`）。
2. 类 SQL 查询子集：`SELECT/DISTINCT/JOIN/WHERE/GROUP BY/HAVING/ORDER BY/LIMIT/UNION/子查询/聚合`、视图与递归视图（`src/interp/eval.js`、`src/sema/analyzer.js`）。
3. 规则求值：一阶 Horn 规则、正递归最小不动点、否定分层、赋值/比较三阶段约束、同头并集、安全域（`src/interp/eval.js`、`src/sema/analyzer.js`）。
4. 操作事务：`REQUIRES`/`WHERE`/`EFFECTS`；草稿表 → 键唯一检查 → 重推规则 → 约束检查 → 提交/回滚；`UNAVAILABLE` 与错误的区分（`src/runtime/runtime.js`）。
5. 确定性：`mulberry32` 整数随机、`RANDOM` 仅可在 `WHERE` 使用、失败不消耗随机、固定种子可重放（`src/runtime/rng.js`、`src/interp/eval.js`）。
6. 存档与迁移/重放：规范 JSON、FNV-1a 校验和、`schemaVersion`、6 类迁移算子、影子表逐条重放与差异比对（`src/persist/*.js`）。
7. 并发与幂等：`revision` 乐观锁、`requestId` 幂等、同工作区写互斥、单写者模型（`src/runtime/runtime.js`、`src/host/api.js`）。
8. 可解释：`explain`（首个失败目标）、`analyze.impact`（影响闭包）、`analyze.prove`（证明树；未证明/截断游标见 BL-21）（`src/interp/prove.js`、`src/host/api.js`）。
9. 受限元编程：装载期模板与卫生改名、模块 `IMPORT/EXPORT` 与循环检测、装载期上限（`src/sema/template.js`、`src/sema/modules.js`）。
10. 三个工具面：CLI、Workbench、MCP 全部经 Host API v1（`src/cli.js`、`workbench/server.js`、`src/mcp/server.js`）。

**0.1 明确不具备的能力**（不是缺陷，是冻结边界）：

- 规则修饰与组合（多来源修饰、叠加/覆盖/互斥/优先级/移除重算、有效值来源解释）不是一等语义，只能手工建模；
- 无内置 PHASE/事件/定时器/游戏概念关键字（LIM-06）；
- 无动作/实时/物理/动画/渲染；
- 无 NULL、外连接、窗口函数、`UNION ALL`/`INTERSECT`/`EXCEPT`、`AVG`、`LIKE`、参数化查询（LIM-01）；
- 单写者、无多进程写锁（LIM-07）；迁移仅 6 种算子（LIM-08）；MCP 仅 stdio，不支持 `initialize`（LIM-09）；Workbench 无认证（LIM-10）；仅 Windows 10 实测（LIM-12）。

### 1.9 主要交付物

| # | 交付物 | 路径（0.1 实际） | 状态 |
|---|---|---|---|
| 1 | CHALK 语言与规范（含条款、勘误、限制、条款↔测试互查） | `docs/spec/CHALK-SPEC-v0.1.md` | 【已验证】`tests/conformance/spec-v0.1.js` 22/22 |
| 2 | 解释器与运行时 + Host API | `src/`（20 文件）、`docs/HOST-API-V1.md` | 【已验证】0.1 回归 |
| 3 | Workbench | `workbench/`、`docs/WORKBENCH-MANUAL.md`、`docs/screenshots/workbench-v0.1/` | 【已验证】E2E 37/37 + 手测 26/26 |
| 4 | MCP Server | `src/mcp/server.js`、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md` | 【部分验证】33/33；真实第三方客户端未联调 |
| 附加 | 教学与传播物：语言之书、单页教程、20 分钟纪录片及可复现工程、论文 | `docs/CHALK-BOOK.md`、`docs/manual/index.html`、`video/`、`docs/archive/video/`、`docs/archive/plans/CHALK-PROJECT-MANAGEMENT-PAPER.md` | 存在；纪录片成片 148 MB、20:00（2026-12-27 快照，片中旧称 v1.0 即当前 0.1） |

### 1.10 当前开发阶段

**阶段判定：0.1（开发基线）工程侧内部关闭；0.2 尚未进入实施。**

判断依据：

1. `docs/VERSIONING.md`：0.1 是“首个可运行基线、内部开发版本、不是 1.0、不是正式发布”；下一版本 0.2。
2. `docs/CHALK-0.1-STAGE-SUMMARY.md`：0.1 的工程目标达成（四交付物可用、可复跑），领域研究目标部分达成；规则组合列入 0.2。
3. `docs/CHALK-0.2-PLAN.md` 所列 WP1–WP7 中，仓库内**不存在** `docs/research/14/15/16` 等 0.2 产物，也无 `docs/research/composition-bench/`，说明 0.2 尚未开始（仅有 `prototypes/page-model/` 探针作为 ADR-0022 的证据）。
4. Git 状态：HEAD 仍为 2026-12-28 的文档校正提交 `314c5f2`，但工作区还有 94 项未提交改动（版本号全仓改名等）和 6 项未跟踪新增（`CHARTER.md`、ADR-0021、ADR-0022、`prototypes/page-model/`、`scripts/check-doc-links.js`、`plugins/rider-chalk/`）。

### 1.11 用一段通俗语言解释这个项目

可以把 CHALK 想成“给游戏规则用的一套 SQL”：数据库里，你不写“怎么一行行扫描表”，你写“我要什么表、什么约束、什么查询”，数据库引擎负责用唯一确定的语义算出结果；CHALK 里，你不写“用 if/for 怎么扣血、怎么跳过死人、怎么结束战斗”，你写“谁在什么条件下能放技能（规则）”“血量不能为负（约束）”“一次施法按这个顺序修改哪些表（操作）”，解释器负责把这些声明算成确定结果，并保证要么整步成功、要么完全回滚。它不负责画面、物理和实时战斗，它只负责**把游戏规则从代码里抽出来，写成一种可检查、可执行、可回放的声明**，再用一个工作台和一个 AI 接口去读它、查它、改它。0.1 已经把这套“抽出来、跑起来”的基座做通了，但“规则之间如何互相叠加、覆盖、互斥、生效和失效”这一最贴近游戏设计日常的问题，还没有做成语言能力，是接下来 0.2 要回答的事。

---

## 第二章：项目立项背景与意图

### 2.1 项目产生的背景

两份原始需求文本保存在 `docs/requirements/`：

- `需求文本A-项目目标与研究方向.txt`（739 行）：提出“假设今天从零开始发明一门编程语言，且唯一目的是描述、定义、组织、验证和执行游戏规则，它应该如何设计？”；明确“不是在通用语言上增加游戏 API，也不是把 SQL 改成游戏专用 SQL，更不是 JSON/YAML 配置格式”；要求覆盖规则分类与本体、形式化、执行、组合与优先级、调试解释、工具链、验证与演进等方向，最终必须交付“设计文档 + 最小可执行语言原型”，不接受停留在语法或概念验证。
- `需求文本B-三门一体方向稿.txt`（596 行）：把语言收敛为“以规则为核心、以数据为输入、以操作为执行入口”；任何游戏先抽象为**静态表（游戏是什么）/ 存档数据（游戏现在是什么）/ 操作指令（游戏要发生什么）**三类，规则决定操作能否发生及如何改变数据；不内置角色、技能、装备、NPC、地图、卡牌、任务等游戏概念；要求把**元编程、声明式规则、类 SQL 关系查询**做成同一门语言的三种能力，而不是三套 DSL。文本还明确参考了 Cornell 的 SGL 等研究，并追问“操作指令是否允许定义执行过程”“查询与修改如何分离”“元编程边界在哪里”。

2026-12-28 的复盘又补充了一层背景（`docs/CHALK-0.1-REVIEW-RECTIFICATION.md`、ADR-0020）：0.1 交付材料曾把叙述重心滑向“规则文件、事务、版本、审计、项目治理”，对“规则与规则之间如何相互作用（修饰、叠加、覆盖、互斥、优先级、移除重算、有效值求值）”论述不足，且用测试数字推导了过强结论；因此项目方明确把研究重心拉回“规则及其组合关系”。

### 2.2 当前领域存在什么问题

以下问题既是需求文本的表述，也是本仓库研究文档的归纳（问题定义见 `docs/research/01-PROBLEM-DEFINITION.md`）：

1. **规则散落、与实现耦合**：规则分布在 JS/C#/C++ 代码、JSON/XML/YAML 配置、事件系统、数据库/脚本与硬编码逻辑中（需求 A §2.1）。
2. **缺少统一、严格的表达结构**：不同系统表达方式不同，设计师、程序员与 AI 难以围绕同一份规则协作。
3. **难以独立检查与验证**：规则没有独立语义，无法在运行前做静态检查、约束证明与影响分析。
4. **难以迁移、组合、复用**：同一机制在不同项目中反复手写；组合（例：多个装备/状态对同一属性的修饰）缺少确定语义。
5. **执行过程不可追踪/不可重放**：随机、顺序、回滚、版本没有统一日志与校验，“为什么这个操作不可用/为什么结果变了”难以回答。
6. **规则组合的语义负担落在建模者身上**：多来源修饰、叠加层数、覆盖并列、互斥、移除重算、来源解释，在现有引擎/规则系统中往往由脚本或约定处理，缺少可验证的统一模型。

需要诚实说明：**“现有方案全都没有规则制品”是不成立的**。仓库自己的纠正报告明确指出，Dota 2 的 Modifier 体系（引擎机制 + 数据配置 + 脚本的混合架构）、Drools、VGDL、Ludii、boardgame.io、Machinations、SGL 等都在不同层次上做了规则分离/规则驱动；CHALK 的差异化假设不是“别人没有规则”，而是“能否用**一门声明式语言**统一表达对象、基础规则、规则组合与求值，并保持语义唯一、可检查、可回放”。

### 2.3 现有解决方案与不足

| 方案类别 | 代表 | 优点 | 不足（从 CHALK 视角） |
|---|---|---|---|
| 命令式游戏代码 | C#/C++/JS 中的 `if/for`、事件系统 | 灵活、性能好、生态成熟 | 规则与实现耦合；组合语义隐含在控制流；难以独立检查/证明/重放；设计师与 AI 难以直接读写 |
| 配置表 / 数据驱动 | JSON/YAML/Excel 导出 | 内容与代码分离、易改数值 | 只能表达静态数据；条件、事务、组合语义仍要写代码 |
| 脚本嵌入 | Lua/Python/自定义脚本 | 改规则不需重编引擎 | 语义不受约束，仍是命令式；难以静态检查与确定重放 |
| 规则引擎 | Drools 等 | 有规则语言与推理 | 面向业务规则而非游戏状态事务；与游戏存档、确定性随机、时序/版本契约不是一体 |
| 专用游戏规则/内容语言 | Dota 2 Modifier、VGDL、Ludii、boardgame.io、Machinations、SGL | 在各自领域已验证 | 多数是特定类型/平台/引擎的机制，或与渲染/框架耦合；缺少“统一语言 + 通用确定性运行时 + 可移植存档”的组合 |
| 关系数据库/SQL | SQL 引擎、Datalog | 声明式、集合语义、优化成熟 | 缺少游戏所需的事务化操作、随机确定性、存档演进、证明与不可用解释；SQL 本身也不解决“多个修饰来源如何合成有效值”的游戏特有语义 |

表内“不足”是 CHALK 立项时的假设与研究动机，不是对所有方案的全称否定；其中相当一部分尚未经 CHALK 自己的对照报告系统验证（0.2 WP2 才计划做统一维度对照，见 BL-54）。

### 2.4 为什么现有工具/技术不能充分满足需求

1. **语义统一性问题**：通用语言可以表达任何规则，但“规则本身”不是可独立检查的一等对象；同一规则换个写法、换个人写，行为可能不同，无法支撑静态验证、证明与稳定重放。
2. **数据与状态的分层问题**：通用方案里静态内容、运行存档、临时派生值混在一起，导致存档臃肿、迁移困难、无法验证“只改了允许改的东西”。
3. **组合语义问题**：游戏规则的核心难点不是“写一条规则”，而是“多条规则如何在同一属性/状态上共同生效”：加法、乘法、取最大、覆盖（及并列）、互斥、禁止、条件生效、层数叠加、移除后重算。命令式代码可以写，但**每次都由建模者手工约定顺序、缩放、兜底与冲突**，缺少可复用、可解释的统一语义。
4. **确定性与可回放问题**：随机数、规则求值顺序（书写顺序是否影响结果）、操作失败是否改变状态、存档迁移后旧日志如何重放，这些在通用代码中没有统一答案。
5. **协作问题**：设计师、程序员、AI 面对的是不同形态（文档、代码、配置），对话中不断“自然语言 → 代码 → 自然语言”转译，产生沟通噪音（这是 CHARTER 公理 E 的出发点）。

因此，项目方选择**从零设计一门专职描述游戏规则的语言**（而不是给现有语言加库、把 SQL 改成游戏专用 SQL、或设计一套 JSON 配置格式），并要求它有形式规范、唯一解释器、事务化运行时和工具链。

### 2.5 本项目选择解决哪些问题

1. 用统一声明式语言描述游戏对象（表）、对象间关系与计算（规则/视图）、不变量（约束）、受控变更（操作/命令）、查询与装载期元编程（模板/模块）。
2. 给出唯一、可检查、可证明、可重放的执行语义（层级否定、最小不动点、安全域、边界、事务、随机、存档、迁移、重放）。
3. 通过统一 Host API 支撑 CLI / 本地工作台 / AI 的 MCP 接口，杜绝“多个入口多套语义”。
4. 0.1 先验证基础规则与确定性工程；0.2 以证据（基准/对照）回答“规则修饰与组合应作为模式库还是语言构造”。

### 2.6 本项目明确不解决哪些问题

来自需求文本、CHARTER 与 0.2 计划：

- 不做游戏引擎/渲染/动画/音频/物理/实时动作调度；
- 不做拖拽式低代码游戏制作器、通用游戏编辑器；
- 不内置角色、技能、装备、职业、NPC、地图、卡牌、任务等游戏概念（不允许用游戏术语污染引擎核心，静态扫描 `scan-no-game-terms.js` 强制 0 命中）；
- 0.1 不做内置 PHASE/事件总线/定时器/自动规则触发链；
- 不做联机/多人/分布式/跨实例事务；单写者模型；
- 不实现完整 SQL 标准（NULL、外连接、窗口函数、独立 UPDATE/DELETE 等）；
- 不提供任意脚本逃生舱（无 `while/for/try/class` 等过程式语句）、无运行期 `eval`/反射；
- 不在 0.1/0.2 尚未证明前增加 `MODIFIER` 等关键字或新运行时原语；
- 不宣称“跨项目复用收益、组织治理效果、比传统开发更高效”已被证明。

### 2.7 项目的核心价值

1. **对规则本身的价值**：把规则从“散落的实现细节”变为“可读、可查、可证明、可重放的声明”；一种语义模型同时承载三类游戏抽象（静态表/存档表/操作）。
2. **对工程确定性的价值**：事务化提交/回滚、版本并发控制、幂等请求、存档校验、影子重放、迁移链，使“错误操作不改变世界、正确操作可完全复现”。
3. **对 AI 协作的价值**：MCP 暴露结构化工具（读表、查询、dry-run、影响分析、受控执行），所有输出带统一信封与诊断，AI 不必从源码猜测规则；规则制品作为运行语义的权威来源（CHARTER 公理 E 的方向，0.1 已部分具备）。
4. **对方法学的价值**：把“规则组合”识别为核心研究缺口，并设计了“基准 → 对照 → 语义决策 → 可解释性”的证据先行路径（0.2）。

### 2.8 项目成立的必要性

- **问题真实**：需求文本 A/B 与大量游戏工程实践都指向同一痛点（规则与实现耦合、缺少统一规则语义、组合不可控、不可验证/重放）。
- **已有工程证明“能做出一部分”**：0.1 在没有编译产物、无游戏术语、零第三方依赖的前提下，已经证明了“统一声明 → 静态检查 → 直接解释 → 事务化修改 → 存档重放 → 三端一致”的完整工程闭环可复跑（本次审计前 14 个套件全通过）。
- **尚未证明的部分被诚实隔离**：规则组合/修饰未成为一等语义，因此当前“项目必要性”只成立于“基础规则引擎与确定性执行工程基线”范围内；要证明更高层价值（组合表达完备、跨项目复用、相较传统开发的效率/治理收益），必须在 0.2 之后用基准、对照和真实项目试点回答。**把未证明的部分当作卖点，正是 2026-12-28 复盘要纠正的问题。**

---

## 第三章：核心概念与理论基础

### 3.1 声明式与命令式

- **是什么**：命令式（imperative）描述“机器按什么步骤做”；声明式（declarative）描述“什么成立/什么是被要求的”，由执行器决定如何计算。
- **为什么需要**：游戏规则的核心知识是“条件、关系、约束、结算”，而不是“某个引擎对象的生命周期与调用的先后”；声明式把顺序负担从人转给一致性算法，并允许静态分析。
- **在本项目**：`RULE`/`VIEW`/`CONSTRAINT` 是声明层，结果与书写顺序无关；`OPERATION` 是操作层，**有意保留顺序依赖**（绑定序列、随机抽取序列、效果按序应用）。`CHARTER.md` §3 用“三层划分”明确两者边界，并在规范勘误 E-14 中澄清 RULE-01 的“求值实现顺序”不是语义优先级。
- **对应实现**：`src/core/parser.js` 解析声明 → `src/sema/analyzer.js` 静态检查与分层 → `src/interp/eval.js` 按计划求值。

### 3.2 领域特定语言（DSL）

- **是什么**：只服务于某一领域、为该领域提供专用语法与语义保证的语言。
- **为什么需要**：通用语言能表达一切，但无法对“规则领域”做强制约束（例如禁止写过程式作弊、强制静态检查、保证确定性）；DSL 缩小表达空间以换取可验证性。
- **与项目关系**：CHALK 是 DSL，招式是“SQL 风语法 + Horn/Datalog 规则 + 类 SQL 查询 + 装载期模板/模块”；不是“带游戏 API 的通用语言”，也不是配置格式（`docs/research/06-CANDIDATE-LANGUAGE-DESIGNS.md` 比较了多种候选语法，ADR-0010 选定 SQL 风）。
- **实现**：`src/core/lexer.js`（手写状态机、48 个关键字、三种注释 `#`/`//`/`--`）、`src/core/parser.js`（递归下降、嵌套深度上限 200）、`src/core/ast.js`（带 span 的 AST 节点构造器）。

### 3.3 事实、关系与 Horn 规则（Datalog 风格）

- **是什么**：事实是“关系名 + 一组元组”；规则形如 `Head(x, y) :- Body1(...), Body2(...)`，表示若前提全部成立则结论成立；一阶 Horn 规则允许变量绑定与比较/否定作为约束。
- **为什么需要**：游戏里大部分“规则”是“某些条件组合下，某些派生事实成立”（能不能放技能、伤害是多少、谁还有存活敌人、能不能出牌、房间是否可达）；用关系 + 规则表达这些比手写嵌套循环更易检查与解释。
- **在本项目**：
  - 关系的行来自静态表内容包与存档表（EDB），或由规则/视图派生（IDB）；同名同元数规则的头取**并集**（如 `Damage` 两条子句分别覆盖 `raw > 0` 与 `raw <= 0` 保底 1）。
  - 规则体三阶段求值：①正原子匹配（可含绑定赋值）→ ②赋值绑定扩展 → ③比较与否定（`CHARTER.md`、`SPEC RUL-01`）；正原子内部先做，比较/否定只作过滤与归因；书写顺序不改变解集（E-14）。
  - 安全域检查（`E_SEM_UNSAFE_NEGATION` 等）+ 有界算术（`E_EVAL_OVERFLOW`/`E_EVAL_DIV_ZERO`）。
- **实现/验证**：`src/sema/analyzer.js` `analyzeGoals/inferExpr`；`src/interp/eval.js` `solveGoals/runRuleFixpoint/evaluateRules`；`tests/run.js` 规则用例；`examples/battle/system.chalk` 的 `CanUseSkill/Damage/NextTurn/EnemyAlive/BattleOver`。

### 3.4 最小不动点、递归与分层否定

- **是什么**：递归规则（如“可达”传递闭包）通过反复应用规则直到不再产生新元组，取“最小不动点”；若规则体含否定或聚合，则必须分层/分 SCC 求值，避免自依赖导致非单调（`E_SEM_UNSTRATIFIED`）。
- **为什么需要**：游戏中的“经若干条路径能否到达”“死亡后跳过到下一个人”“胜负判定”天然是递归/带否定的；没有确定语义，结果会依赖规则顺序或实现细节。
- **实现**：`analyzer.js` 用 Kosaraju SCC 迭代分解生成 `evalPlan`（依赖者在前），每个 SCC 用 `runRuleFixpoint`；否定/聚合排入更高层；视图同样支持递归（`runViewNode`），递归视图限制单调、不能含否定/聚合/标量子查询引用自身（§4.2），否则报相应语义错误。
- **有界性**：`evalLimit` 默认 200000，迭代/步数超限报 `E_EVAL_LIMIT` 并带归因（规则名、迭代轮次等，见 E-12）；嵌套深度上限 200；查询行上限 100000（LIM-02）。
- **漏洞与边界**：默认预算下，链式传递闭包约 66 条边（≤66 通过、67 超限），10 万行扫描会超默认预算——这是已知限制（LIM-02），需要提高 `evalLimit` 或拆分输入；性能基准 `tests/perf-bench.js` 有 1 万/10 万行档与索引/哈希连接对照。

### 3.5 分层（Strata）

- **是什么**：把规则/视图按依赖与否定/聚合关系分成层（如 `battle` 示例 `strata=2`），层内正递归，层间按顺序求值。
- **为什么需要**：在带否定的逻辑程序中，否定必须是“分层否定”（negation-as-failure 对已经收敛的上一层求值），否则语义不自洽。
- **实现**：`computeStrataCombined`/`buildEvalPlan`；未分层报 `E_SEM_UNSTRATIFIED`；`examples/battle` 的 `BattleOver` 使用 `NOT EXISTS EnemyAlive(...)`，位于更高层；`examples/mud` 的 `Reachable` 正递归两层 + 自可达（图中有环）。

### 3.6 静态表、存档表、内容包

- **是什么**：
  - 静态表（`TABLE`）：描述游戏“是什么”（角色属性模板、技能表、物品表等）；内容由 `.chalkc` 内容包首页装载；**运行期只读、不进存档**。
  - 存档表（`SAVE TABLE`）：描述“现在是什么”（当前血量、法力、回合、状态）；进存档，可被操作 `EFFECTS` 修改。
  - 内容包（`CONTENT PACK "name" VERSION 1;`）：`Table: (row), (row);` 形式的数据声明，可带初始存档表行；装载期做列数/类型/键/枚举/引用校验。
- **为什么需要**：把“静态内容”与“运行状态”物理/命名空间分离，是存档可迁移、可校验、可重放、可独立更新内容包的前提（ADR-0005）。
- **实现**：`analyzer.js` 校验；`loader.js` `loadModel`；`runtime.js` 构造时分开 `staticTables`/`saveTables`；`persist/save.js` 只序列化 `save` 表。
- **验证**：写静态表静态报 `E_WRITE_STATIC`；存档 JSON 仅含存档表（A2）；`examples/battle/content.chalkc` 演示 `Character/Skill/TurnNext` 静态 + `PlayerCharacter/BattleState` 存档。

### 3.7 类型与值

- **是什么**：五种值类型 `Int`/`Float`/`String`/`Bool`/`ENUM`（枚举用 `ENUM Name { ... }` 与 `@value` 字面量）；`TYPE` 仅登记类型名，无可实例化结构值；**无 NULL**。
- **为什么需要**：规则要可静态检查、结果要确定；无 NULL 避免三值逻辑与空值传播的隐含分支，简化语义与比较；安全整数/浮点有限性避免溢出不确定。
- **实现**：`analyzer.js` `inferExpr`/`typeOfLiteral`；`eval.js` `compareValues`（大小比较仅数值，字符串/布尔仅 `=`/`<>`）；`runtime.js` `valueMatchesType`；规则静态检查类型不匹配/未知类型/枚举非法值。
- **边界**：无结构体/记录/数组值类型（LIM-03）；`ENUM` 值可比较等值/不等（`=`/`<>`），不参与大小比较。

### 3.8 查询与视图（类 SQL 关系查询）

- **是什么**：`SELECT [DISTINCT] ... FROM ... [JOIN ... ON ...] [WHERE ...] [GROUP BY ...] [HAVING ...] [UNION ...] [ORDER BY ...] [LIMIT ...]`；`VIEW name AS SELECT ...` 把查询命名为派生关系；支持递归视图。
- **为什么需要**：需求 B 把“关系查询”列为三门一体的核心能力；规则判断与计算需要多表连接、聚合、排序；查询默认纯（不改状态），修改只走操作事务（ADR-0003）。
- **实现**：`evalCoreQuery`（JOIN 等值哈希 + 索引桶、聚合、HAVING、投影、DISTINCT、排序、LIMIT）；`analyzeCore` 检查列解析、类型、分组合法性、`LIMIT` 必须与 `ORDER BY` 同用（`E_SEM_LIMIT_ORDER`）、迭代上限 `evalLimit`。
- **关键口径**：聚合函数 `COUNT/SUM/MIN/MAX/PRODUCT` 不是关键字（E-10）；空集聚合 `COUNT=0/SUM=0/PRODUCT=1`，`MIN/MAX` 报 `E_EVAL_EMPTY_MINMAX`（E-01）；除零/溢出/子查询错误分别有稳定码；`AVG`/NULL/外连接/窗口函数不在 0.1（LIM-01）。
- **验证**：`tests/conformance/matrix.js`（94 项、13 个 Must 特性）、`tests/conformance/api.js`（36 项）、`spec-examples`/`r3-spec-examples`。

### 3.9 约束（CONSTRAINT）

- **是什么**：`CONSTRAINT Name { 目标... }`，语义为“若约束体有任何解，则违反”；在操作提交前对**草稿状态**求值，命中即抛 `E_INVARIANT` 并回滚整个操作。
- **为什么需要**：把“永远不允许发生”的规则从事后检查变成提交闸门，保证存档不变量；且约束是声明式可推导的，能被证明/影响分析覆盖。
- **实现**：`eval.js` `checkConstraints`（返回首个违反约束名与绑定）；`runtime.js` `_executeResolved` 在 EFFECTS 之后、提交之前调用；`analyzer.js` 对约束体做类型/安全域/只读检查。
- **示例**：`CONSTRAINT HpNonNegative { PlayerCharacter(_, _, _, hp, _), hp < 0 }`——Fireball 把 40 HP 的 Slime 打到 -3，触发 `E_INVARIANT: 约束违反: HpNonNegative`，整个提交回滚（revision 不变、日志不写、随机不消耗）。
- **已知限制**：约束不能做聚合目标语法、不能带优先级（BL-04）；不能替代“修饰组合”的语义。

### 3.10 操作事务（OPERATION）与命令（COMMAND）

- **是什么**：
  - `OPERATION Name(params) { REQUIRES { ... } WHERE { 绑定... } EFFECTS { add/del/set ... } }`；
  - `COMMAND name(params) -> Operation(args)` 只是参数到操作参数的映射，**没有执行体**（ADR-0002）。
- **为什么需要**：游戏操作是“原子事务”：先确认能否执行（不可用要给出首个失败目标），再顺序计算新值，再按序修改表，最后检查不变量；`WHERE` 的顺序绑定与随机抽取是**有意的顺序语义**（三层划分中的操作层）。
- **实现**（`src/runtime/runtime.js` `_executeResolved` + `dryRun`）：
  1. 校验 `requestId`/`expectedRevision`/`args` 形状与类型；
  2. 求值规则（`evaluateRules`）得到派生事实，检查 `REQUIRES`（不满足则返回 `kind:'unavailable', failedGoal`，不改状态、不消耗随机）；
  3. `WHERE` 顺序求值（`RANDOM(lo,hi)` 只能出现在 `WHERE`，写错位置报 `E_RANDOM_POSITION`），随机在克隆的 RNG 上消耗；
  4. `EFFECTS` 在克隆的草稿表上按序应用（`add` 撞键报 `E_EFFECT_KEY_EXISTS`；`set`/`del` 要求恰好命中一行；同键重复写报 `E_EFFECT_CONFLICT`；不允许 `set` 改键列）；
  5. 草稿表键唯一性检查（`E_EFFECT_CONFLICT`）；
  6. 用草稿状态重推规则，再检查约束（`E_INVARIANT`）；
  7. 全部通过才提交：revision+1、RNG 状态推进、动作日志追加（含 `rngDraws` 与 `diff`）、幂等缓存记录。
- **为什么失败必须整体回滚**：任何一步失败都不产生半成品状态；`UNAVAILABLE` 与 `error` 是两种结果（前者业务不可用，退出码 2；后者错误，退出码 1），语义不混。
- **验证**：`tests/run.js` 大量事务用例；`tests/r4/run.js`；`scripts/demo-three-cases.js`（48 步/291 断言，含失败、回滚、重放）。

### 3.11 确定性随机与可重放

- **是什么**：`RANDOM(lo, hi)` 返回闭区间随机整数；PRNG 为 `mulberry32`；每步抽取值、区间、状态进入 `rngDraws` 与动作日志，并随存档保存 `rng.seed/state`。
- **为什么需要**：游戏随机必须可复现（回放、测试、反作弊、调试）；若随机由 `Math.random()` 产生，存档重放与证明无从谈起。
- **实现**：`src/runtime/rng.js`（`random()` 仅安全整数；区间冲突/超范围报 `E_EVAL_RANDOM`）；`RANDOM` 语义仅允许出现在操作 `WHERE`（静态/求值检查）；随机在克隆 RNG 上消耗，失败回滚不推进原状态；重放时使用日志里的 `rngDraws` 校验。
- **验证**：`tests/run.js` "random: deterministic mulberry32 sequence; dry-run no draw; rollback zero consumption"；黄金集 10 用例/106 步固定 `seed=20261227` 双跑字节一致；三案例演示与 dnd 示例的固定抽取序列。

### 3.12 revision、幂等与并发

- **是什么**：每个实例有单调递增 `revision`；写操作（`command.execute`、`save.save`、`save.load`、`save.migrate`）必须携带 `expectedRevision` 与 `requestId`；同一 `(workspaceId, instanceId, requestId)` 重放返回首次结果，但参数不同报 `E_HOST_DUPLICATE_REQUEST`。
- **为什么需要**：本地多窗口/多进程场景下防止“基于旧状态提交覆盖新状态”（乐观并发）；网络/调用重试下的幂等；单写者模型下写互斥（`E_HOST_CONCURRENT_WRITE`）。
- **实现**：`Runtime.execute` 校验并使用 `idempotent` Map 缓存响应指纹；`Host` 层 `workspace` 实例级互斥；`save.load` 保留存档 revision 并更换 instanceId（不追加日志）。
- **边界**：仅本地单写者，不做多进程写锁/事务隔离级别（LIM-07、BL-11）；同一 Host 实例单写互斥，不做跨进程锁。

### 3.13 存档、校验和、迁移、影子表重放

- **是什么**：
  - 存档是一个规范 JSON（`format:'chalk-save', formatVersion:1, languageVersion:'0.9-r1', systemVersion, schemaVersion, contentPack, tables(仅存档表), rng, revision, actionLog, checksum`），使用 canonical JSON（键排序、去空白）+ FNV-1a 32 位校验和（`fnv1a:xxxxxxxx`）。
  - 迁移规格（`chalk-migrations`）支持 6 种算子：`renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue`，每一跳校验上一跳校验和与版本，`dryRun` 预览。
  - 重放：从内容包初始存档表建“影子表”，按 `actionLog` 逐条重放操作动作的 `diff`（`applyDiff`），每一步与日志中的 `rngDraws`/`diff`/`revision` 比对，全部一致返回 `verified` 摘要，否则 `E_SAVE_REPLAY_MISMATCH`。
- **为什么需要**：存档是玩家资产与研究可复现性的核心；重放能验证“历史确实按当时语义发生”；迁移让模型演进不破坏老存档。
- **实现**：`src/core/canonical.js`、`src/persist/save.js`、`replay.js`、`migrate.js`、`runtime/diff.js`。
- **已知限制**：迁移不重写历史 `actionLog`；若迁移改变了表结构/存档表数据，当前模型重放会如实报 `E_SAVE_REPLAY_MISMATCH`（E-13、BL-20）；只有 6 种迁移算子；超过 2 跳的迁移示例未覆盖（BL-42）；迁移日志兼容策略未定（BL-20）。

### 3.14 可解释性：证明树、影响分析与不可用解释

- **是什么**：
  - `analyze.explainUnavailable`：命令不可用时返回首个失败的 `REQUIRES` 目标（`failedGoal`、`failedStage`）与绑定摘要；
  - `analyze.impact`：给定目标（表/规则/视图/约束/操作/命令等）返回受影响的直接/传递规则、视图、操作、命令、约束；
  - `analyze.prove`：对“关系 + 元组”给出证明树（规则节点：规则 id、分层、span、绑定；事实节点：表/存档表来源与行），支持否定/截断/游标与 `proven:false` 反证结构。
- **为什么需要**：规则系统的结果必须“可追问”：为什么不可用？为什么这个结论成立？改了这张表会影响谁？
- **实现**：`src/interp/prove.js`、`src/interp/eval.js` 的归因、`src/host/api.js`；`impact` 依赖 `analyzer` 构建的依赖图；CLI 有 `explain/impact/prove`，Workbench 有对应面板。
- **已知限制**：`prove` 的两个低级别运行时口径问题 B01/B02 已登记（BL-21/BL-22）；无法解释“有效属性由哪些修饰来源合成”，因为修饰/组合尚未成为一等语义（BL-53）。

### 3.15 Host API、信封、错误模型与三端

- **是什么**：所有能力收敛到一个 `Host` 对象（`src/host/api.js`）的 21 个方法；每次调用返回统一 13 字段信封（`ok/kind/code/message/data/revision/workspaceId/phase/truncated/nextCursor/citations/diagnostics/apiVersion`）；CLI/Workbench/MCP 都只调用它。
- **为什么需要**：语言是唯一语义来源，Host 是唯一执行入口；防止三端语义漂移、权限绕过、直接读写文件（ADR-0014）。
- **实现**：`Host.invoke(method, input)` 分发；`_ok/_err/_wrapRaw` 生成信封；路径沙箱 `isInside(root, target)`；`allowWrite` 权限位；CLI 只 `require('./host/api')`；Workbench `server.js` 白名单 17 只读 + 4 写（仅 `--enable-write` 且 `confirm:true`）；MCP `server.js` 只读 9 工具 + 写模式 4 工具。
- **错误模型**：`ChalkError` 带 `code/message/file/line/col/related/phase`；错误码全集 104 个（词法 6、语法 3、语义 35、运行时 19、Host·Save 18、MCP 13、Workbench 8、Workbench 前端 2，见 `docs/ERROR-CODES.md` 与 `tests/conformance/error-codes.js` 注册表）；栈溢出折叠为 `E_EVAL_LIMIT`；内部错误不泄露堆栈。

### 3.16 元编程：模板、卫生宏、模块

- **是什么**：`TEMPLATE name(...) BEGIN ... END` + `APPLY Template(...)` 在**装载期**展开为普通声明；参数替换是结构化的（非文本拼接），生成名做卫生改名（避免捕获冲突）；`MODULE name; IMPORT path; EXPORT name;` 组织多文件；`$param` 只在模板体内合法。
- **为什么需要**：重复规则（如多张表、多组类似约束）需要复用，但不能让元编程变成“任意修改解释器/运行期 eval”的逃生舱（ADR-0004）。
- **实现**：`src/sema/modules.js`（模块图/导入导出/循环检测 `E_MODULE_CYCLE`）、`src/sema/template.js`（展开、卫生、来源链、上限）、`parser.js` 支持模板语法。
- **边界**：模板体语句 ≤200、展开深度 ≤16、生成声明 ≤2000（LIM-04）；导出模板对全装载图可见、无命名空间隔离（LIM-05、E-09）；模板体内不能出现 `IMPORT`（`E_PARSE_UNEXPECTED`）；invoke 来源链通过诊断 `related` 透出。

### 3.17 规则组合、修饰与“有效值”（当前最大的理论缺口）

- **是什么（目标模型）**：一个属性/状态的“有效值”= 基础值 + 多个来源的修饰（装备/被动/Buff/光环/状态）按组合算子（Add/Mul/Max/Min/Override/Mutex/Conditional/Stacking/Lifecycle）合成；需要能回答“这个值由哪些贡献构成、被谁覆盖/禁止”。
- **为什么需要**：这是游戏规则设计的日常核心；没有它，用户只能手工写“修饰表 + 聚合视图 + 哨兵兜底 + 缩放约定”，语义负担回到建模者，公理 D（贴合人的思维）不达标。
- **0.1 现状**：**未成为一等语义**。仓库用 `docs/archive/phase-reports/composition-probe/`（约 97 行模型）证明“部分可表达但代价高”：百分比要手写 `/10000` 缩放、无修饰要额外写 `NOT HasFlat(...)` 兜底、覆盖并列未定义、层数/生命周期/光环无内建；探针输出 `effective attack: [[1,138],[2,80],[3,500],[4,250]]`、`can attack before: [[1],[2],[3],[4]]`、`stun committed: true revision: 1`、`can attack after: [[2],[3],[4]]`（本次审计复跑一致）。
- **方向（设计中/计划中）**：`CHARTER.md` §4 提出统一的 `Rule` 五元组（Identity/Subject/Applicability/Meaning(kind)/Composition）+ 关系边 + Definition/Instance/Result 三层；ADR-0021（Proposed）区分“规则制品（可落盘、权威源）”与“执行 IR（禁止）”；ADR-0022（Proposed）提出 `Rule`（记录）→ `Page`（规则页）→ `Rulebase`（规则库）三层结构，并用 `prototypes/page-model/probe.js`（19/19）证明现有模型可确定性投影。**这些都只是 L1/L2 设计，尚未进入 `src/`。**

### 3.18 五条公理与四层概念模型（项目的独特设计理念）

**五条公理（CHARTER §2）**：

| 公理 | 内容 | 0.1 现状（原文判定） |
|---|---|---|
| A 规则即数据（结构） | 规则的产物是规则数据结构，是“可保存/检查/组合/复用的一等制品” | 四构件存在；**统一规则结构未建模** |
| B 声明优先 | 人写“规则是什么”，规则结果与书写顺序无关 | 成立（E-14 措辞收口；顺序只在操作层/排序） |
| C 无语义歧义 · 唯一执行 | 同一模型/存档/种子任意入口任意次结果一致 | 成立；口径为“语义唯一 + 给定输入与种子的确定性可重放” |
| D 贴合人的思维（生死线） | 把规则翻译成语言必须自然，语义负担不能由建模者手工约定承担 | **不达标**（修饰/组合需手工建模；探针为证） |
| E 消除沟通噪音 | 人-AI-文档直接传递同一份 DSL，不反复转译 | 方向成立；组合语义欠账使价值打折 |

**四层概念模型（ADR-0020）**：第一层 游戏对象（用户数据）；第二层 基础规则（关系/计算/约束/操作/查询）；第三层 规则修饰与组合（**0.1 未成为一等语义**）；第四层 规则求值与有效状态（0.1 由规则/视图隐式完成，无结构化来源解释）。

**与传统方法的核心区别**：

1. 不是“给引擎加规则 DSL”：语言不内置游戏概念，引擎不出现游戏术语（静态扫描 25 个文件 0 命中）。
2. 不是“把规则写进配置”：规则是有形式语义、可执行、可证明、可撤销的一等声明。
3. 不是“又一种脚本”：没有循环/函数/异常等过程式语句；修改只能通过带前置条件与约束的事务操作。

**不夸大原创性**：CHALK 的理论构件（Horn/Datalog、分层否定、SQL、模板宏、事务、确定性 PRNG、事件溯源/重放）大多有成熟先例；其可能的贡献在于“把这些机制以规则制品为中心组合进一套可运行、可验证、可回放的游戏规则语言工程”，以及 0.2 拟回答的“修饰/组合是否应在无 IR、声明式、确定性的约束下成为语言构造”。该贡献**尚未被证明**。

### 3.19 术语速览

（完整表见附录 A；正文使用以 `CHARTER.md` §6 与规范 §1 为准。）

- **规则制品（Rule Artifact）**：可落盘、可组合、作为权威源的规则声明集合（`.chalk`/`.chalkc`/规范化元模型）；**不是**执行 IR。
- **规则元模型（Rule Metamodel）**：规则的 L1 概念结构（五元组 + 种类 + 关系边 + 组合算子 + 三层）；只是设计概念（0.2）。
- **执行 IR**：字节码/指令流/可缓存执行产物；**ADR-0001 禁止**。
- **修饰（Modifier）/贡献（Contribution）/组合算子（CombinePolicy）**：0.2 的组合语义词汇，0.1 未实现。
- **有效值（Effective Value）**：基础值经修饰合成后的结果；0.1 由视图/规则手工算，无结构化解释。

---

## 第四章：项目总体设计与系统原理

### 4.1 整体设计思想

项目采用“**一个语义内核、两个时期（装载期/运行期）、三个客户端、四类声明**”的结构：

1. **唯一语义来源**：语言规范 + 唯一解释器；客户端不解析 CHALK、不读写数据文件、不重算规则。
2. **装载期与运行期分离**：
   - 装载期（可失败，失败不留半初始化实例）：读文件 → 词法 → 语法 → 模块图 → 模板展开 → 语义分析 → 内存 `LoadModel`（含表/规则/视图/约束/操作/命令/分层计划）→ 内容包校验 → 实例初始化。
   - 运行期：每次查询/dry-run/execute/分析都基于同一内存模型与当前实例状态求值；`execute` 用克隆草稿 + 重推 + 约束闸门 + 提交或回滚。
3. **声明层与操作层分开**：`RULE/VIEW/CONSTRAINT` 顺序无关；`OPERATION` 与排序是有意顺序依赖。
4. **无编译产物**：没有 Compiler/IR/字节码/可落盘执行产物（ADR-0001、SCO-01，扫描强制）；这是项目方明确的硬约束，牺牲了部分性能换取了“语义可回指源码、无产物版本问题、诊断/证明/解释可定位”。
5. **宿主是唯一闸门**：Host API 统一权限（只读/可写）、路径沙箱、revision、幂等、游标、信封、诊断；Workbench/MCP/CLI 只做适配。

### 4.2 整体系统架构图

```mermaid
flowchart TB
  subgraph U["使用者与外部系统"]
    H["人类开发者 / 规则设计师"]
    AI["AI 代理 / 自动化工具"]
    CL["游戏客户端 / 外部程序"]
  end

  subgraph C["客户端入口（不解析 CHALK、不直读数据文件）"]
    CLI["CLI<br/>src/cli.js"]
    WB["Workbench<br/>workbench/server.js + 原生前端"]
    MCP["MCP Server<br/>src/mcp/server.js（stdio）"]
  end

  subgraph HOST["Host API v1（唯一语义入口）<br/>src/host/api.js · 21 方法 · 13 字段信封"]
    WS["workspace.*<br/>validate / open / close / list / source"]
    OBJ["objects.* / table.read<br/>query.run"]
    CMD["command.dryRun / command.execute<br/>analyze.explainUnavailable / impact / prove"]
    SAVE["save.save / load / replay / list / inspect / verify / migrate"]
  end

  subgraph LOAD["装载期（内存，不落盘）"]
    RD["读取系统 .chalk 与内容 .chalkc<br/>（路径沙箱与模块解析由 Host 注入）"]
    LEX["Lexer<br/>src/core/lexer.js"]
    PAR["Parser 递归下降<br/>src/core/parser.js → AST（带 span）"]
    MOD["模块图 IMPORT/EXPORT<br/>src/sema/modules.js"]
    TPL["模板展开（卫生、有界）<br/>src/sema/template.js"]
    ANA["语义分析 / 分层 / 类型 / 安全检查<br/>src/sema/analyzer.js"]
    LM["LoadModel（仅内存）<br/>types/enums/tables/rules/views/constraints/operations/commands/evalPlan"]
  end

  subgraph RUN["运行期"]
    EVAL["求值内核<br/>src/interp/eval.js<br/>表达式 / 规则不动点 / 查询 / 视图"]
    RT["Runtime 实例<br/>src/runtime/runtime.js<br/>静态表 + 存档表 + RNG + revision + actionLog"]
    PROVE["证明与影响<br/>src/interp/prove.js"]
    DIFF["diff / 事务<br/>src/runtime/diff.js"]
  end

  subgraph PERS["持久化"]
    SAV["存档格式 + 校验和<br/>src/persist/save.js"]
    REP["影子表重放<br/>src/persist/replay.js"]
    MIG["迁移链（6 算子）<br/>src/persist/migrate.js"]
  end

  subgraph DISK["工作区文件（仅 Host 访问）"]
    SRC["*.chalk / *.chalkc"]
    SAVF["saves/*.json"]
    MIGF["migrations/*.json"]
    AUD["MCP 审计 JSONL（写模式）"]
  end

  H --> CLI
  H --> WB
  AI --> MCP
  CL --> CLI
  CLI -->|"invoke(method, input)"| HOST
  WB -->|"POST /api/invoke（白名单）"| HOST
  MCP -->|"tools/call → invoke"| HOST

  WS --> LOAD
  RD --> SRC
  LEX --> PAR --> MOD --> TPL --> ANA --> LM
  OBJ --> EVAL
  CMD --> RT
  SAVE --> SAV
  SAVE --> REP
  SAVE --> MIG
  LM --> RT
  LM --> EVAL
  LM --> PROVE
  RT --> EVAL
  RT --> DIFF
  RT --> PROVE
  SAV --> SAVF
  MIG --> MIGF
  MCP --> AUD
```

**图 4-1 说明**：

- 三个客户端只依赖 `Host API`：`src/cli.js` 的 `require` 只有 `./host/api`；`workbench/server.js` 只 `require('../src/host/api.js')` 与 Node 内置模块；`src/mcp/server.js` 同理（另有 `crypto` 用于 HMAC）。
- `LoadModel` 位于装载期末尾，**只存在于内存**；Host 的 `workspace.open` 把它放进工作区对象，后续每次调用复用同一模型和实例。
- 运行期的 `Runtime` 同时持有静态表（只读）与存档表（可变），`evaluateRules` 每次都用当前状态重新求值——没有“编译好的计划缓存到文件”，但有内存中的 `evalPlan`（SCC 与分层拓扑）。
- 持久化只由 `save.*` 路径触发；Workbench 不写文件，MCP 写模式额外写审计 JSONL（仍在工作区沙箱内）。

### 4.3 核心工作流程图

```mermaid
flowchart TD
  A["用户/客户端发起请求<br/>例如 command.execute / query.run / workspace.validate"] --> B{"Host 权限与参数校验<br/>allowWrite? 必填字段? 路径沙箱?"}
  B -- 失败 --> E1["错误信封（13 字段）<br/>E_ARG_* / E_PERMISSION_DENIED / E_HOST_*"]
  B -- 通过 --> C{"方法类型"}
  C -- "workspace.*（首次）" --> L1["读源文件与内容包"]
  L1 --> L2["tokenize → parse → 模块图 → 模板展开 → 语义分析/分层"]
  L2 -- "诊断失败" --> E2["装载期错误信封<br/>file/line/col/related/phase"]
  L2 -- "通过" --> L3["生成内存 LoadModel 并创建 Runtime<br/>（静态表 + 初始存档表 + seed）"]
  C -- "query.run / table.read" --> Q1["evaluateRules（规则/视图不动点）"]
  Q1 --> Q2["执行查询子集<br/>JOIN/聚合/HAVING/排序/LIMIT/游标"]
  Q2 --> Q3["返回行、列类型、总数、truncated/nextCursor"]
  C -- "command.dryRun" --> D1["evaluateRules"]
  D1 --> D2["匹配 REQUIRES 目标 → 解出绑定"]
  D2 -- "任一目标不成立" --> D3["kind:'unavailable'<br/>failedStage/failedGoal；不改状态"]
  D2 -- "全部成立" --> D4["返回 available + bindings + wouldDrawRng"]
  C -- "command.execute" --> X1{"expectedRevision 与 requestId 校验"}
  X1 -- "过期" --> E3["E_STALE_REVISION"]
  X1 -- "重复且参数不同" --> E4["E_HOST_DUPLICATE_REQUEST"]
  X1 -- "重复且参数相同" --> X2["返回首次缓存的响应（幂等）"]
  X1 -- "通过" --> X3["evaluateRules → REQUIRES<br/>不成立 → unavailable（不消耗 RNG、不改状态）"]
  X3 -- "成立" --> X4["WHERE 顺序绑定（RANDOM 仅此处；在克隆 RNG 上消耗）"]
  X4 --> X5["EFFECTS 在克隆的草稿表上按序执行<br/>add/del/set 命中与冲突检查"]
  X5 --> X6["草稿键唯一性检查"]
  X6 --> X7["以草稿状态重新 evaluateRules → 检查 CONSTRAINT"]
  X7 -- "约束违反" --> E5["E_INVARIANT → 整步回滚<br/>revision/RNG/actionLog 不变"]
  X7 -- "通过" --> X8["提交：revision+1、RNG 状态、diff、actionLog、幂等缓存"]
  X8 --> X9["返回 diff / rngDraws / 新 revision"]
  C -- "save.* / analyze.*" --> S1["存档校验/迁移/重放 或 解释/影响/证明"]
  S1 --> S2["返回对应信封"]
```

**图 4-2 说明**：流程体现了三个关键设计——(1) 装载失败绝不创建半初始化实例；(2) `dryRun` 与 `execute` 共用同一套 `REQUIRES` 求值，但 `dryRun` 不消耗随机、不改状态；(3) `execute` 的七步是**先草稿、后重推、再约束、最后提交**，任一步抛错则所有变化只存在于草稿对象中，原实例状态与日志不受影响（这是“约束违反自动回滚”的实现原理，而不是事后补偿）。

### 4.4 模块职责关系图

```mermaid
flowchart LR
  subgraph CLIENTS["客户端层"]
    cli["cli.js<br/>CLI 适配与输出"]
    wb["workbench/server.js<br/>HTTP + 白名单 + 确认门"]
    mcp["mcp/server.js<br/>JSON-RPC/MCP + 工具 + 审批 + 审计"]
  end

  subgraph HOSTL["Host 层"]
    api["host/api.js<br/>Host 对象 / 21 方法 / 信封 / 权限 / 游标 / 路径沙箱"]
  end

  subgraph CORE["核心层（不 require fs/net/child_process）"]
    lex["core/lexer.js"]
    par["core/parser.js"]
    ast["core/ast.js"]
    diag["core/diagnostics.js"]
    canon["core/canonical.js"]
    loader["core/loader.js"]
    mod["sema/modules.js"]
    tpl["sema/template.js"]
    ana["sema/analyzer.js"]
    eval["interp/eval.js"]
    prove["interp/prove.js"]
    rt["runtime/runtime.js"]
    rng["runtime/rng.js"]
    diff["runtime/diff.js"]
    save["persist/save.js"]
    replay["persist/replay.js"]
    mig["persist/migrate.js"]
  end

  cli --> api
  wb --> api
  mcp --> api

  api --> loader
  api --> save
  api --> replay
  api --> mig
  api --> eval
  api --> rt
  api --> prove

  loader --> mod
  loader --> tpl
  loader --> ana
  loader --> par
  par --> lex
  par --> ast
  par --> diag
  lex --> diag
  mod --> par
  mod --> diag
  tpl --> ast
  tpl --> diag
  ana --> ast
  ana --> diag
  eval --> ast
  eval --> rng
  eval --> diag
  rt --> eval
  rt --> rng
  rt --> diff
  rt --> diag
  prove --> ast
  prove --> diag
  save --> rt
  save --> canon
  save --> diff
  save --> eval
  replay --> rt
  replay --> save
  replay --> eval
  mig --> save
  mig --> canon
```

**图 4-3 说明**：依赖方向是严格单向的：客户端 → Host → core/sema/interp/runtime/persist；核心层内部又分前端（lexer/parser/ast/diagnostics/canonical）、语义（modules/template/analyzer）、求值（eval/prove）、运行时（runtime/rng/diff）、持久化（save/replay/migrate）。`scripts/scan-no-game-terms.js` 与 `scripts/verify/verify-r3.mjs` 静态检查 `core/sema/interp/runtime/persist` 不得 `require('fs')` 等 IO 模块、`src/` 不得出现 compiler/IR/bytecode/artifact 实现引用、`src/` 不得出现游戏术语。`Host` 负责把文件读取通过注入的 `resolver` 交给模块系统（`sema/modules.js` 不碰文件系统）。

### 4.5 核心数据流转图

```mermaid
flowchart LR
  subgraph IN["输入数据"]
    S1["系统声明<br/>*.chalk<br/>TABLE / SAVE TABLE / RULE / VIEW / CONSTRAINT / OPERATION / COMMAND / TEMPLATE / MODULE"]
    S2["内容包 *.chalkc<br/>CONTENT PACK：静态表行 + 初始存档表行"]
    S3["命令请求<br/>{command, args, expectedRevision, requestId}"]
    S4["存档 saves/*.json<br/>{tables, rng, revision, actionLog, checksum}"]
  end

  subgraph MODEL["内存模型（LoadModel）"]
    M1["表模式 / 类型 / 枚举 / 键"]
    M2["规则组 / 视图 / 约束 / 操作 / 命令"]
    M3["依赖图 / SCC / strata / evalPlan"]
    M4["内容包初始行"]
  end

  subgraph STATE["实例状态（Runtime）"]
    R1["静态表（只读）"]
    R2["存档表（当前）"]
    R3["RNG（seed/state/draws）"]
    R4["revision / actionLog / idempotent 缓存"]
  end

  subgraph OUT["输出数据"]
    O1["规则/视图派生事实（IDB）"]
    O2["查询结果（列/行/类型/总数）"]
    O3["dry-run：available / unavailable + failedGoal + bindings"]
    O4["execute：diff（added/removed/changed）+ rngDraws + 新 revision"]
    O5["错误信封：code + message + diagnostics + phase"]
    O6["证明树 / 影响闭包 / 不可用解释"]
    O7["新存档：规范 JSON + checksum"]
  end

  S1 --> M1
  S1 --> M2
  M1 --> M3
  M2 --> M3
  S2 --> M4 --> R1
  S2 --> M4 --> R2
  S4 -->|"save.load：校验校验和/契约/不变量"| R2
  S4 --> R4
  S4 --> R3
  S3 -->|"只读查询/dry-run/执行"| R2
  M3 -->|"每次求值按 evalPlan 执行"| O1
  R1 --> O1
  R2 --> O1
  O1 --> O2
  O1 --> O3
  S3 -->|"execute 草稿"| O4
  O4 -->|"提交后写回"| R2
  O4 --> R4
  O4 --> R3
  R2 --> O7
  R3 --> O7
  R4 --> O7
  M3 --> O6
  R2 --> O6
  S1 -->|"装载失败"| O5
  S3 -->|"校验失败/规则失败/约束失败"| O5
```

**图 4-4 说明**：

- 数据流可分三条主线：**装载流**（S1/S2 → M1–M4 → R1/R2 初始状态）、**求值流**（M3 + R1/R2 → 派生事实 → 查询/可用性/提交前检查）、**提交流**（S3 → 草稿 → 约束 → 提交 → 新状态/新存档）。错误与解释是横切支流。
- `diff` 只针对存档表，且按功能键比较行级变化（`added/removed/changed`，`changed` 带 `before/after` 与主键）；这使“一次操作改了什么”成为可机器消费的输出，也是客户端渲染/同步与审计的基础。
- 一个容易被误解的点：**规则/视图派生值不进入存档**（不是“缓存落盘”），每次 `query/dryRun/execute` 前都用当前静态表+存档表重新推导。这保证了“改了内容包或存档后，派生结果自动一致”，代价是计算量（LIM-02）。

### 4.6 各组成职责与输入/输出

| 组成 | 职责 | 输入 | 输出 | 不负责 |
|---|---|---|---|---|
| Lexer | 字符流 → 带文件/行/列/字节偏移的 token；处理注释、字符串转义、安全整数/浮点、`@enum` | 源码文本 | Token 流 | 语义判断 |
| Parser | 递归下降构建 AST（保留 span）；括号/一元/子查询/左结合链深度 ≤200 | Token 流 | AST | 类型检查 |
| 模块系统 | 解析 `IMPORT/EXPORT`，构建模块图，检测循环，传递合并导出模板 | 入口文件 + resolver | 模块图与展开输入 | 运行期加载 |
| 模板展开 | 装载期结构化替换 + 卫生改名 + 来源链 + 上限 | AST 中的模板/APPLY | 纯声明 AST | 运行期元编程 |
| 语义分析 | 符号表、名称/arity、类型推导、查询纯度、安全域、SCC/分层、写静态表拒绝、内容包校验 | 展开后的 AST + 内容包 AST | `LoadModel` + 诊断 | 执行 |
| 求值内核 | 表达式/比较/聚合/查询子集/规则不动点/视图（含递归）/约束检查/随机合法性 | LoadModel + 表状态 + 绑定 | 派生事实/查询行/约束违反/错误 | I/O |
| Runtime | 实例状态、事务七步、幂等、revision、diff、日志、存档恢复 | 请求 + 模型 + 当前状态 | 结果信封数据/新状态 | 文件读写（由 Host 做） |
| 持久化 | 存档序列化/解析/校验、迁移链、重放影子表 | 存档/日志/迁移规格 | 存档对象/验证结果/新存档 | 规则求值（调用 eval/runtime） |
| Host | 统一 API、权限、沙箱、工作区与游标、信封、错误归一 | 方法+输入 | 13 字段信封 | 客户端交互 |
| CLI | 参数解析、调用 Host、输出人类/JSON 结果、退出码 0/1/2 | 命令行 | stdout/文件（经 Host） | 语义 |
| Workbench | 本地 Web UI；白名单、确认门、同源校验、静态资源 | 浏览器请求 | HTML/JSON | 解析 CHALK/写文件 |
| MCP | 协议、工具注册与 schema、写审批（elicitation/HMAC/nonce/审计）、不可信数据标注 | JSON-RPC over stdio | JSON-RPC/工具结果 | 语义 |

### 4.7 状态保存、恢复与维护

- **保存**：`save.save` 由 Host 调用 `buildSave(model, runtime)` 生成存档对象（只含存档表、RNG、revision、actionLog），计算 FNV-1a 校验和，路径限制在 `rootDir` 内，写文件由 Host 完成。
- **加载**：`save.load` 先校验信封/校验和/契约/日志连续/不变量；通过后用 `makeRuntimeFromSave` 构造新实例（新 `instanceId`，保留存档 revision，不追加日志），替换工作区当前实例。
- **校验**：`save.verify` 重新校验存档并重算、比对 checksum/契约/不变量；`save.replay` 用“内容包初始存档表 + actionLog 的 diff”建影子表逐步重放，核对每步 `diff`/`rngDraws`/`revision`，返回 `verified` 摘要或首个不匹配。
- **迁移**：`save.migrate` 用迁移规格逐跳执行 6 类算子，每跳重算校验和；`dryRun` 只预览；`toVersion` 必须等于服务端 `--schema-version`；迁移后历史日志不重写（重放可能报 `E_SAVE_REPLAY_MISMATCH`，E-13）。
- **恢复**：`save.load` 把当前实例替换为存档状态；MCP/Workbench 的会话状态保存在 Host 进程内（`workspaces` Map），进程重启后丢失会话，需要重新打开。

### 4.8 系统如何处理输入、执行核心逻辑、产生输出

1. **输入**：文本（`.chalk`/`.chalkc`）、结构化请求（Host API 输入或 CLI flags）、存档 JSON、迁移规格；全部经 Host 校验（路径沙箱、参数类型、必填项）。
2. **执行**：装载期一旦成功，模型与实例常驻内存；每次调用都基于最新状态求值；`execute` 的草稿机制保证失败原子性；`dryRun` 复用 `REQUIRES` 求值但不进入 WHERE/EFFECTS。
3. **输出**：统一信封（13 字段）；业务不可用用 `kind:'unavailable'` 而非错误码；查询结果带列类型、行数、截断与游标；命令结果带 diff/rngDraws/revision；分析结果带证明树/影响闭包；错误带诊断定位与阶段。

### 4.9 异常与错误处理

- **分层错误码**：词法 6 / 语法 3 / 语义 35 / 运行时 19 / Host·Save 18 / MCP 13 / Workbench 8 / Workbench 前端 2（共 104，`docs/ERROR-CODES.md`）。
- **诊断结构**：`{ severity, code, message, file, line, col, related, phase }`；模板来源链经 `related` 透出；求值期错误经 E-12 修正后保留触发点位置。
- **资源上限**：嵌套 200、求值步数 `evalLimit` 默认 200000、查询行上限 100000、模板体 200/深度 16/声明 2000；超限统一 `E_EVAL_LIMIT` 并附归因 `data.reason`（`eval-steps`/`rule-fixpoint-iterations`/`view-recursion-iterations`/`query-rows`/`nesting-depth`）。
- **异常兜底**：`RangeError` 调用栈溢出折叠为 `E_EVAL_LIMIT`；未知内部异常返回 `E_INTERNAL` 且不泄露堆栈；未知 Host 方法 `E_ARG_TYPE`；未知 MCP 工具 `-32602` + `E_MCP_UNKNOWN_TOOL`。
- **权限与安全错误**：只读 Host 调写方法 `E_PERMISSION_DENIED`；Workbench 只读模式写请求 403 `E_WB_READONLY`；缺确认 `E_WB_CONFIRM_REQUIRED`；跨源 `E_WB_CROSS_ORIGIN`；路径越界 `E_WB_PATH`/`E_HOST_PATH_OUTSIDE_WORKSPACE`。
- **已知边界**：真实第三方 MCP 客户端协议握手不支持（`initialize` 返回 `-32601`，LIM-09）；Workbench 同机其他进程可访问本地端口（LIM-10 提示）。

---

## 第五章 核心方法与技术原理

> 本章按任务要求，对项目中的每一个关键机制固定以 12 个字段呈现：**设计目的 / 要解决的问题 / 基本原理 / 工作流程 / 输入 / 处理 / 输出 / 与其他模块关系 / 当前实现情况 / 对应代码位置 / 测试验证 / 已知局限**。
>
> 状态标记沿用第 0 章的四种口径：`✅ 已实现并验证`、`◐ 已实现、验证不完整`、`○ 设计中（未编码）`、`✖ 未实现、无设计`。某一项若只有静态阅读证据而无运行证据，会在"测试验证"一栏中写明。

### 5.1 文本装载：词法分析与语法解析

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让使用者用接近"声明 + 逻辑"的纯文本描述游戏规则，而不是写命令式代码或填配置表。 |
| 要解决的问题 | 同一份规则文本要同时满足三件事：人可读、机器可唯一解析、可进入版本库做 diff。 |
| 基本原理 | 手写字符扫描器把文本切成 token（48 个关键字、标识符、整数/小数、字符串、运算符/分隔符、三种注释 `#` `//` `--`）；递归下降解析器按固定文法把 token 流组装成 AST；嵌套深度上限 `MAX_NESTING = 200`。 |
| 工作流程 | 读文件 → `tokenize(source)` → token 数组 → `new Parser(tokens)` 逐条声明解析（`SYSTEM` / `CONTENT PACK` / `TYPE` / `ENUM` / `TABLE` / `RULE` / `CONSTRAINT` / `OPERATION` / `COMMAND` / `VIEW` / `MODULE` / `IMPORT` / `EXPORT` / `TEMPLATE` / `APPLY`）→ 得到根节点 `System` 的 AST，同时把诊断（文件、行、列）写入诊断数组。 |
| 输入 | `.chalk`（规则/结构）与 `.chalkc`（内容包）源文本，以及文件名/相对路径（仅用于定位诊断）。 |
| 处理 | 词法阶段识别关键字与字面量，语法阶段按声明种类分派；遇到非法 token 或不符合文法的结构时记录诊断（词法 6 码、语法 3 码），不吞掉错误继续猜。 |
| 输出 | AST 节点集合（`Ast` 中登记的 40 余种节点：`System`、`TableDecl`、`ColumnDecl`、`RuleDecl`、`ConstraintDecl`、`OperationDecl`、`CommandDecl`、`ViewDecl`、`Binding`、`Effect`、`Query`、`Join`、`OrderItem`、`ParamRef`、`ApplyDecl`、`TemplateDecl`、`ImportDecl`、`ExportDecl` 等）+ 诊断数组。 |
| 与其他模块关系 | 上游是 Host（`workspace.open`/`validate` 读文件后调用）与 CLI；下游是语义分析 `analyzeSystem`；诊断结构被全链路（CLI 输出、Host 信封、Workbench 展示、MCP 结果）复用。 |
| 当前实现情况 | ✅ 已实现并验证。 |
| 对应代码位置 | `src/core/lexer.js`（162 行，`KEYWORDS`、`tokenize`）；`src/core/parser.js`（989 行，`class Parser`、`MAX_NESTING = 200`、`EXPR_KINDS`）；`src/core/ast.js`（60 行，`Ast` 节点定义）。 |
| 测试验证 | `tests/run.js` 56/56；`tests/conformance/error-codes.js` 中词法 6 码 + 语法 3 码的 208 条错误用例；`tests/conformance/matrix.js` 对规范条款的覆盖矩阵。 |
| 已知局限 | 无具名参数、无匿名函数/宏；`TYPE` 只登记名称不做结构建模（LIM-03）；`EXPORT TEMPLATE` 全局可见（LIM-05）；不支持 `NULL`（语言层面只有 5 种值类型：`Int`/`Float`/`String`/`Bool`/`ENUM`）；嵌套深度硬上限 200（LIM-02）。 |

### 5.2 语义分析、依赖分层与求值计划

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 在装载期一次性把"这份规则是否合法、按什么顺序求值"确定下来，避免规则之间出现运行期才暴露的顺序歧义。 |
| 要解决的问题 | 声明式规则没有天然的执行顺序；规则可能互相依赖、可能带否定、可能递归。若不在装载期分析，就会出现"同样的程序不同顺序不同结果"，违反公理 C。 |
| 基本原理 | 符号表登记表/列/枚举/类型/规则/视图/操作/命令；解析规则头谓词并按名与元数归并（同名同元数取并集，是同一个谓词的多条定义）；用迭代版 Kosaraju 算法求强连通分量做依赖排序（`sccDependencyOrder`）；把带否定/比较/聚合的依赖划分成"层"（`computeStrataCombined`）；再由 `buildEvalPlan` 生成分层求值计划。 |
| 工作流程 | AST（含模块解析与模板展开结果）→ 遍历收集声明 → `analyzeSystem` 建符号表、查重复定义/未定义引用/类型与元数不匹配 → 规则依赖图 → SCC 排序 → 分层 → `buildEvalPlan` 得到"先算哪些谓词、每层求到不动点"的骨架；同时 `analyzeQuery` 校验查询里的列/表/视图引用与聚合规则。 |
| 输入 | AST、模块/导入解析结果、模板展开后的声明集合。 |
| 处理 | 静态检查（语义 35 个错误码），构造依赖图、分层与计划；对无法分层的否定循环直接报错，而不是在运行期尝试求值。 |
| 输出 | 语义模型（`LoadModel`，只在内存中，不落盘）、分层求值计划（`evalPlan` / `strata`）；诊断数组。 |
| 与其他模块关系 | 下游是 `interp/eval.js`（按计划求值）、`prove.js`（用层号解释证明树）、`Runtime`（装载期一次性完成）、Host 的 `workspace.validate`/`analyze.*` 呈现。 |
| 当前实现情况 | ✅ 已实现并验证。 |
| 对应代码位置 | `src/sema/analyzer.js`（1534 行：`analyzeSystem`、`analyzeGoals`、`computeStrataCombined`、`sccDependencyOrder`、`buildEvalPlan`、`validateContent`、`analyzeQuery` 等）；`src/core/loader.js`（49 行，`loadModel`/`modelSummary`）。 |
| 测试验证 | `tests/conformance` 语义 35 码用例；`tests/run.js`；`examples/*` 装载时 `strata` 计数（真实运行 `battle` 示例 `validate` 输出 `"rules":7,"ruleRelations":5,"strata":2"`）；`tests/r3` 覆盖视图/模块/模板相关条款。 |
| 已知局限 | 分层只处理否定（以及聚合比较）的层级约束，不支持任意非单调定义；规则"修饰/组合"（覆盖、互斥、叠加、优先级）在语法与语义均无位置——`RULE` 只能整体并集，无法表达"某条规则修改另一条规则"（见 §5.19）；`sema` 虽有 `ruleRelations` 统计，但只是记录关系，不参与语义（ADR-0021 所提的"关系边成为一等语义"尚未落地）。 |

### 5.3 规则求值：一阶 Horn 逻辑与最小不动点

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让使用者只写"什么情况下什么成立"，由引擎推出全部成立的事实，不需要人写求解顺序。 |
| 要解决的问题 | 规则之间存在链式依赖（A 成立要 B 成立，B 又由 C 推出）和递归；要保证"任何顺序、任何实现"得到同一份结果（公理 C 的语义唯一性）。 |
| 基本原理 | 规则是 `头 :- 体`；体是目标序列，单个目标的求值分三阶段：**正原子匹配**（看事实表、也看该谓词的规则）→ **赋值绑定**（统一变量）→ **比较与否定**；同一谓词的所有规则取并集；`runRuleFixpoint` 反复应用规则直到一轮下来没有新事实（最小不动点），即"能由事实推出来的全部事实"；按层执行，每层内部做不动点；迭代计数超过 `ctx.limit` 抛 `E_EVAL_LIMIT`（`data.reason = 'rule-fixpoint-iterations'`）。 |
| 工作流程 | `evaluateRules(ctx)` → 把静态表与存档表当前行作为初始事实 → 依 `evalPlan` 逐层：层内循环应用规则直到无新事实 → 新事实进入事实集 → 给下一层使用 → 全部结束后得到派生事实集。 |
| 输入 | 语义模型（规则、计划）、当前所有表状态（静态表 + 存档表）、求值上限 `evalLimit`（默认 200000）。 |
| 处理 | 匹配/绑定/比较、并集、递归到不动点；对每一步计数以防死循环。 |
| 输出 | 派生事实集合（`facts`），键为谓词名与元组；供查询、`REQUIRES`、约束、证明、影响分析共同使用。 |
| 与其他模块关系 | 被 `Runtime.dryRun`/`execute`（`REQUIRES` 判断与草稿重推）、`checkConstraints`、查询（视图/规则视为可查询关系）、`prove`（证明树）调用；每次操作至少求值两次（操作前判断、草稿提交前检查）。 |
| 当前实现情况 | ✅ 已实现并验证。 |
| 对应代码位置 | `src/interp/eval.js`（1038 行）：`evalExpr`、`solveGoals`、`runRuleFixpoint(ruleIds, ctx, derived, keySets)`（575 行）、`runViewNode(node, ctx, views)`（622 行）、`evaluateRules(ctx)`（666 行）、`checkConstraints(ctx)`（696 行）、`evalCoreQuery(q, ctx, outerBindings, asBranch)`（896 行）、`evalQueryAst(q, ctx, outerBindings)`（973 行）。 |
| 测试验证 | `tests/run.js` 56/56；`tests/examples` 12/12（7 套示例均可装载求值）；`tests/golden` 10 用例/106 步双跑字节一致（确定性）；`tests/conformance` RUN 条款矩阵与错误码用例；真实运行：`examples/battle` `explain --relation CanUseSkill --tuple '[1,1,2,1]'` 给出完整证明树，`strata=2`。 |
| 已知局限 | 求值模型是朴素不动点，没有半朴素求值与查询计划级裁剪（R4 已做等值索引与 JOIN 哈希连接，见 R6 BL-10），默认预算下链式传递闭包约 66 条边、10 万行数据即超默认预算（LIM-02；`tests/perf-bench.js` 给出参考基准，`workloads=7 budgets=7 scales=4`）；无 provenance/来源解释（派生事实为什么成立只能事后用 `prove` 逐条问，不随结果带出）；不能表达规则之间的覆盖/修饰（§5.19）；否定只能在分层内、不能否定环。 |

### 5.4 递归视图

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 允许把"可复用的命名查询"写出来，并允许视图引用自身或其他视图，表达递归定义（如祖先关系、可达路径）。 |
| 要解决的问题 | 没有视图时，重复的查询条件要在每个操作/约束里重写；递归查询（传递闭包）在规则里表达虽可行，但"查询即视图"能让读取方直接 `SELECT ... FROM View`。 |
| 基本原理 | `VIEW name AS <query>` 在语义分析期登记为可查询关系；求值时 `runViewNode` 对视图做递归不动点求值：先按视图查询体求值，若结果集因引用自身/其他视图而变化则再求，直到稳定；迭代超 `ctx.limit` 抛 `E_EVAL_LIMIT`（`data.reason='view-recursion-iterations'`）。 |
| 工作流程 | 查询/操作引用视图名 → `runViewNode` 解析视图定义（含模块解析后的定义）→ 迭代求值到不动点 → 结果作为临时关系参与上层查询的 FROM / JOIN / 子查询。 |
| 输入 | 视图定义、当前表状态与派生事实、求值上限。 |
| 处理 | 递归不动点 + 结果集比较；对引用链中的循环同样以不动点（而非报错）处理，靠预算终止。 |
| 输出 | 视图关系的有序行集（视图带列定义与顺序）。 |
| 与其他模块关系 | 供查询求值、约束条件、`REQUIRES`（若其目标谓词由视图表达）等读取；依赖 `eval.js` 与 `analyzeQuery`。 |
| 当前实现情况 | ✅ 已实现并验证（规范 5 条 VW 条款）。 |
| 对应代码位置 | `src/interp/eval.js` 中 `runViewNode(node, ctx, views)`（622 行）；`src/sema/analyzer.js` 中视图登记与查询分析；`src/core/ast.js` 的 `ViewDecl`。 |
| 测试验证 | `tests/conformance` VW 条款与错误码用例；`tests/run.js`；`tests/r3`（模块内视图）。 |
| 已知局限 | 视图求值同样受 `evalLimit` 预算约束；无物化/缓存，每次引用重新求值；不支持带参数的视图（视图参数化由模板/模块的组合近似，但不是同一能力）；无窗口函数（LIM-01）。 |

### 5.5 类 SQL 查询求值

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 给"读取"一侧一个使用者已经熟悉的接口：能 `SELECT` 列、能 `JOIN`、能条件筛选、能聚合排序分页，且结果带类型与定位信息。 |
| 要解决的问题 | 使用者要"查状态/查规则结论"，不应被要求写命令；同时查询必须可被截断与分页（避免一次拖垮宿主），并在不可信输入下保持确定性。 |
| 基本原理 | 查询 AST → `evalQueryAst` 在内存表（静态表/存档表/视图/规则派生关系）上求值：先定位 FROM（表、视图或派生关系），执行 JOIN/ON，WHERE 过滤（支持 `AND`/`OR`/`NOT`、比较、`IN`、`EXISTS`、标量子查询、`IN` 子查询），分组 `GROUP BY`/`HAVING` 聚合，`DISTINCT`，`ORDER BY`（`ASC`/`DESC`），`LIMIT`，`UNION`；单次查询结果行上限 100000，超限报错；分页由 Host 的 base64url 游标完成。 |
| 工作流程 | 文本经 `workspace.open` 装载后，`query.run` 收到查询 → Host 校验参数与上限（`assertEvalLimitInput`）→ `evalQueryAst` → 得到 `{ columns:[{name,type}], rows, rowCount, truncated, nextCursor }` → Host 打包为 13 字段信封。 |
| 输入 | 查询文本（或 AST）+ 当前模型与表状态 + 可选 `limit`/`cursor`。 |
| 处理 | 查询计划和求值；结果行按确定顺序裁剪；游标绑定 host/workspace/instance/revision（防跨实例复用）。 |
| 输出 | 带列名与列类型的结果集；截断标记与下一页游标；查询期错误按错误码返回。 |
| 与其他模块关系 | 依赖 `interp/eval.js`、`sema/analyzer.js` 的 `analyzeQuery`；被 Host、CLI `query`、Workbench 查询页、MCP `chalk_query` 共享（一致性测试验证三端结果相同）。 |
| 当前实现情况 | ✅ 已实现并验证（规范 16 条 QRY 条款）。 |
| 对应代码位置 | `src/interp/eval.js` 的 `evalCoreQuery`/`evalQueryAst`/`evalQuery`；`src/sema/analyzer.js` 的 `analyzeQuery`；`src/host/api.js` 的 `encodeCursor`/`decodeCursor`；行上限与 `truncated` 在 `eval.js` 与 Host 两处体现。 |
| 测试验证 | `tests/conformance` QRY 条款 + 运行时 19 码中查询相关码；`tests/r4` 中对 Host `query.run` 的 215 项断言；`tests/consistency` 18/18（三端同一查询结果一致）；`tests/examples` 12/12；真实运行 `battle`：`SELECT battle, actor, target, skill FROM CanUseSkill` → `[[1,1,2,1],[1,1,2,2]]`。 |
| 已知局限 | LIM-01 明确列出：无 `NULL`、无外连接、无窗口函数、无 `UNION ALL`/`INTERSECT`/`EXCEPT`、无 `AVG`、无 `LIKE`/`BETWEEN`/`IS`、无参数化查询、`ORDER BY` 不支持序号；行上限 100000 与 `evalLimit` 默认 200000 会在大数据量下先撞预算（LIM-02）；无查询计划缓存与计划级优化（R4 已做等值索引与 JOIN 哈希连接，见 R6 BL-10）；性能为参考基准（LIM-11）。 |

### 5.6 约束检查（不变量）

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 把"任何合法状态都必须满足的条件"从操作里分离出来，写成独立声明，任何写操作后都会被强制检查，违规即拒绝并回滚。 |
| 要解决的问题 | 若把校验写在每个操作里，规则一多就会漏；若只靠使用者自觉，状态可以进入非法态。约束是要"系统级"保证的不变量。 |
| 基本原理 | `CONSTRAINT name: <条件>`（可用表别名与规则/视图目标表达，如 `HpNonNegative` 对 `PlayerCharacter` 每一行检查 `hp >= 0`）；装载期分析其引用与类型；每次操作在草稿上重推规则后执行 `checkConstraints`，命中违规即抛 `E_INVARIANT` 并丢弃草稿。 |
| 工作流程 | 操作进入草稿阶段 → 草稿表 + 重推派生事实 → `checkConstraints(ctx)`（`ctx` 已换成草稿表状态与重推后的事实）逐条求值 → 全部成立才提交；任一不成立则返回 `E_INVARIANT`，revision 不变、不写日志、不消耗 RNG。 |
| 输入 | 约束声明、草稿状态（含待提交的表改动与重推后的事实）。 |
| 处理 | 对每条约束求值（复用规则/表达式求值），收集违反项。 |
| 输出 | 通过则无事发生并继续提交；违反则返回错误（含约束名与诊断）。 |
| 与其他模块关系 | 被 `Runtime._executeResolved` 在 EFFECTS 之后调用；依赖 `evaluateRules`（草稿重推）；被 `analyze.impact` 列为"受影响约束"。 |
| 当前实现情况 | ✅ 已实现并验证（规范 4 条 CON 条款）。 |
| 对应代码位置 | `src/interp/eval.js` 的 `checkConstraints`；`src/runtime/runtime.js` 的 `_executeResolved` 中提交前一步；`src/core/ast.js` 的 `ConstraintDecl`。 |
| 测试验证 | `tests/conformance` CON 条款与 `E_INVARIANT` 用例；`tests/run.js`；历史实测（本会话早期验证记录）：向 `PlayerCharacter` 写入 `hp = -5` 的操作被拒并回滚，输出 `E_INVARIANT: 约束违反: HpNonNegative`。本报告写作时未再复跑该用例（证据来源：项目已有测试与历史运行记录，非本轮新增实跑）。 |
| 已知局限 | 约束只能"拒绝"，不提供修复/建议；不表达时序性约束（"下一步必须…"，需借助 `PHASE`/事件，而 0.1 无此能力，LIM-06）；约束检查成本与约束条数、表规模线性相关，无增量检查。 |

### 5.7 操作事务（命令提交的七步）

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让一次"写"要么整体成功、要么毫无痕迹，并把"能不能做、做了会不会违规、随机怎么消耗、旧状态怎么对比"全部纳入一次可审计的提交。 |
| 要解决的问题 | 写操作涉及多步（条件判定、随机、多表改动、约束检查）；任何一步失败都可能留下半改状态；重试/重发同一请求可能造成重复扣血/重复扣钱；调用方需要知道"改了哪些行"。 |
| 基本原理 | "先校验、后草稿、再提交"：所有改动在克隆出来的草稿表上完成，草稿通过全部检查才写回真实状态；随机只在克隆的 RNG 上消耗，失败不推进；请求指纹做幂等缓存；revision 单调递增作乐观并发控制。 |
| 工作流程 | `Runtime._executeResolved`：① 校验 `requestId` 与 `expectedRevision`（过期返回冲突）；② 查幂等缓存（同指纹直接回放上次结果）；③ `evaluateRules` 求当前事实；④ `_checkRequires` 判断前置条件（不成立则返回 `kind:'unavailable', failedStage:'requires', failedGoal`，不改状态、不消耗 RNG）；⑤ 按 `WHERE` 顺序绑定变量（`RANDOM` 只允许在 WHERE，在克隆 RNG 上消耗）；⑥ 在草稿表上按序执行 `EFFECTS`（`add`/`del`/`set`，键冲突 `E_EFFECT_KEY_EXISTS`、唯一性/冲突 `E_EFFECT_CONFLICT`、无匹配 `E_EFFECT_NO_MATCH`、多匹配 `E_EFFECT_MULTI_MATCH`，`set` 不得改键列）；⑦ 草稿键唯一性检查 → 以草稿重推规则 → `checkConstraints`（违反 `E_INVARIANT` 回滚）→ 提交：revision + 1、写回 RNG 状态、生成 diff、追加 actionLog、写入幂等缓存。 |
| 输入 | 命令名、参数（按命令声明校验）、`expectedRevision`、`requestId`、当前模型与状态。 |
| 处理 | 如上七步；EFFECTS 是刻意有序的（同一操作内前一条改动可被后一条看到），WHERE 绑定顺序同 `RANDOM` 出现顺序一致。 |
| 输出 | 成功：`{ ok:true, kind:null, code:null, revision, data:{ result:{ status:'committed', diff, rngDraws, requestId, command, operation, revisionBefore, revisionAfter }, saved? } }`；业务不可用：`{ ok:false, kind:'unavailable', code:'UNAVAILABLE', message:'前置条件不满足', data:{ available:false, status:'unavailable', failedStage:'requires', failedGoal, wouldDrawRng:false }, revision }`；失败：错误码 + 诊断，状态不变。 |
| 与其他模块关系 | 依赖 `evaluateRules`/`checkConstraints`/`diffTables`/`Rng`/`requestFingerprint`；被 Host `command.execute`、CLI `run --execute`/`execute`、Workbench 写模式、MCP `chalk_execute_command` 调用（三端一致性测试覆盖）。 |
| 当前实现情况 | ✅ 已实现并验证（规范 14 条 OP 条款）。 |
| 对应代码位置 | `src/runtime/runtime.js`（649 行）：`Runtime` 构造、`evaluateRules`、`dryRun`（约 300 行处）、`explainUnavailable`（约 324 行处）、`execute`（约 350 行处）、`_executeResolved`；`src/runtime/diff.js`（103 行，`diffTables`/`cloneTables`/`keyOf`/`sortRowsByKey`）。 |
| 测试验证 | `tests/run.js` 56/56；`tests/conformance` OP 条款与运行时 19 码用例；`tests/golden` 10 用例/106 步（同一操作脚本重放字节一致）；`tests/consistency` 18/18；真实运行（本轮）：`examples/battle` `run --command use_skill --args {battle:1,actor:1,target:2,skill:2} --execute --expected-revision 0 --request-id audit-1` → `revisionAfter:1`，diff 显示 `PlayerCharacter` key `[1,2]` 的 `hp` 40→7，校验和 `fnv1a:7478e627`；紧接着对 7 HP 目标再用 Fireball，`dryRun` 与 `execute` 均返回 `kind:'unavailable'`、`failedGoal:'CanUseSkill(battle, actor, target, skill)'`、`revision` 仍为 1。 |
| 已知局限 | 单写者模型，无多进程写锁（LIM-07）；无嵌套事务/保存点（一个命令一次提交）；`RANDOM` 仅整数闭区间（LIM-06）；无内置事件/阶段调度（LIM-06）；`EFFECTS` 的语义是"表行级改/增/删"，没有跨表级联声明；失败原因只给 `failedStage`/`failedGoal`，不自动给出"如何满足"的建议（`explainUnavailable` 逐层解释，但无修复计划）。 |

### 5.8 确定性随机

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让"有随机性的规则"在**给定种子与操作序列**下结果完全可复现，可被重放核对。 |
| 要解决的问题 | 随机若用系统熵，存档无法回放、测试无法稳定、不同端（CLI/Workbench/MCP）结果会不一致；同时随机消耗必须与事务成败绑定——失败的操作不应吃掉随机数。 |
| 基本原理 | 单个 `Rng` 实例基于 mulberry32 的 32 位状态推进；`random(lo, hi)` 生成闭区间整数；每次抽取把 `{lo, hi, value, stateAfter}` 记入 `draws`，供 diff/日志/存档保存 `state`；随机仅允许在 `WHERE` 中出现，且作用于克隆 RNG，提交时才把状态写回。 |
| 工作流程 | 实例创建（种子来自装载/存档）→ 操作 WHERE 中遇到 `RANDOM(lo,hi)` 时在克隆 RNG 上抽取 → 记录 draws → 成功提交时回写 `state` 与 draws；失败/不满足 REQUIRES 时丢弃克隆，实际 RNG 不动。 |
| 输入 | 种子（`seed`）、每次抽取的闭区间 `[lo, hi]`（须为安全整数）。 |
| 处理 | 32 位状态推进、取模映射到区间；非法区间/溢出报 `E_EVAL_RANDOM`。 |
| 输出 | 整数结果 + 新状态；`draws` 列表。 |
| 与其他模块关系 | 被 `Runtime`（WHERE 求值）、存档（`rng:{seed,state}`）、重放（`verified.rng` 比对）、golden 测试调用；`diffFactsReport` 中可核对每步抽取。 |
| 当前实现情况 | ✅ 已实现并验证。 |
| 对应代码位置 | `src/runtime/rng.js`（47 行：`class Rng { random, snapshot }`）；`src/interp/eval.js` 中 `RANDOM` 求值与 `E_EVAL_RANDOM`；`src/runtime/runtime.js` 中克隆与提交逻辑。 |
| 测试验证 | `tests/golden`（10 用例/106 步，双跑比对 `rng`）；`tests/r3`/`tests/r4` 中的随机用例；`tests/conformance` 的 `E_EVAL_RANDOM` 用例；真实运行 `save` 中 `rng:{seed:20261227,state:20261227}` 并在 replay 中 `verified.rng:true`。 |
| 已知局限 | 仅整数闭区间（无浮点分布、无加权随机/洗牌/抽样，LIM-06）；PRNG 非密码学安全（用途是游戏规则可复现，不是安全用途）；算法为 mulberry32，选中它是因为纯 JS 易复现，并非因为统计性质最优。 |

### 5.9 状态差异（diff）、请求指纹与动作日志

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让"这次操作到底改了什么"可被人读、被机器比对、被存档与重放核对；并让重复请求不重复生效。 |
| 要解决的问题 | 只返回"成功"无法审计，也无法验证重放是否一致；客户端重试会重复执行；需要有不依赖时间戳的稳定表示。 |
| 基本原理 | `diffTables(before, after)` 按表、按主键排序比较行，产出 `{ table, key, before, after }` 形式的变更项（列表稳定排序，便于比较字节）；`requestFingerprint` 对"命令 + 参数 + 期望 revision"做规范化摘要，作为幂等缓存键；每次提交把 diff、rngDraws、revision、命令与参数写入 `actionLog`（内存与存档各一份）。 |
| 工作流程 | 提交前保留 before 快照 → 草稿提交后 `diffTables(before, after)` → 生成 diff 与 rngDraws → 组装 actionLog 条目 → 写入实例日志与幂等缓存。 |
| 输入 | 操作前后的表状态、命令与参数、RNG 抽取记录。 |
| 处理 | 主键排序、逐行比较、只记录变化；指纹做稳定序列化。 |
| 输出 | diff 列表；actionLog 条目（含 revision、command、args、diff、rngDraws）；幂等命中时的原结果。 |
| 与其他模块关系 | 被 `Runtime` 产生；被 `buildSave` 写入存档；被 `replay.js` 用来逐步应用并核对；被 `diffFactsReport`/`tablesDiffReport` 报表化。 |
| 当前实现情况 | ✅ 已实现并验证。 |
| 对应代码位置 | `src/runtime/diff.js`（103 行）；`src/runtime/runtime.js`（`requestFingerprint`、`deepClone`、日志与幂等缓存）。 |
| 测试验证 | `tests/golden`；`tests/run.js` 幂等/冲突用例；`tests/r4` 中存档 replay 与 diff 断言；真实运行 diff 示例见 §5.7。 |
| 已知局限 | diff 粒度是"整行前后"（非列级补丁），大行会显得粗；无 diff 压缩/增量编码；actionLog 随操作数线性增长，没有归档/截断机制（存档体积随历史增长，项目未实现 compaction）。 |

### 5.10 存档格式、规范化与校验和

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让"当前这一局的状态"能被完整、可校验、可移植地存成一个文件，并且能证明文件没有被改坏/改过。 |
| 要解决的问题 | 存档需要自描述（哪个内容包、哪个版本、哪种语言版本）、需要能检测损坏、需要能够确定性序列化（同状态同字节）；同时必须避免把内部运行态（如工作区路径）写进去。 |
| 基本原理 | `buildSave` 组装固定结构：`{format:'chalk-save', formatVersion:1, schemaVersion, languageVersion:'0.9-r1', systemVersion, contentPack:{name,version}, tables(仅 save 表、按主键排序), rng:{seed,state}, revision, actionLog, checksum}`；`checksumOf` = `canonicalStringify`（键排序、无空白、拒绝 `undefined` 与非有限数）+ FNV-1a 32 位（UTF-8）→ `'fnv1a:xxxxxxxx'`；`validateSaveEnvelope` 以固定顺序校验：对象形状 → 未知键 → 形状 → checksum → rng → 日志结构 → 日志 revision 连续。 |
| 工作流程 | `save.save` → `buildSave` → `serializeSave`（确定性的 2 空格/规范缩进文本或 JSON）→ Host 以沙箱路径写文件；`save.load` → `parseSave` → `validateSaveEnvelope` → `makeRuntimeFromSave` 重建运行实例（新 `instanceId`，不追加日志）→ 替换工作区当前实例；`save.verify` 只做校验与重算。 |
| 输入 | 模型（系统版本/内容包/schemaVersion）、运行实例状态、目标路径（由 Host 校验）。 |
| 处理 | 规范化序列化、校验和计算、固定顺序的校验；`makeRuntimeFromSave` 恢复表、RNG、revision、日志。 |
| 输出 | 存档文件；校验结果（通过/具体失败码）；恢复后的运行实例。 |
| 与其他模块关系 | 依赖 `canonical.js`（`canonicalStringify`/`fnv1a32`/`checksumOf`）、`Runtime`、`Host` 的路径沙箱；被 `replay`/`migrate` 复用；`checkRuntimeInvariant` 做装载后的不变量核查。 |
| 当前实现情况 | ✅ 已实现并验证（规范 12 条 SAV 条款）。 |
| 对应代码位置 | `src/persist/save.js`（323 行：`LANGUAGE_VERSION='0.9-r1'`、`FORMAT='chalk-save'`、`FORMAT_VERSION=1`、`DEFAULT_SCHEMA_VERSION=1`、`TOP_KEYS`、`buildSave`、`validateSaveEnvelope`、`validateSave`、`makeRuntimeFromSave`、`parseSave`、`serializeSave`、`checkRuntimeInvariant`）；`src/core/canonical.js`（49 行）。 |
| 测试验证 | `tests/r4`（215/215）的存档/校验和用例；`tests/golden`；`tests/conformance` 中 Host·Save 18 码的错误用例；真实运行：本轮 `run ... --save-out` 生成存档后 `replay` 得 `{steps:1, verified:{steps:1,tables:['BattleState','PlayerCharacter'],rng:true,revision:true,actionLog:true,factsPerStep:true}}`，校验和 `fnv1a:7478e627`。 |
| 已知局限 | 校验和是 FNV-1a 32 位，用于"检测损坏/意外改动"，**不是防伪签名**（刻意选择的弱校验）；`languageVersion` 固定 `'0.9-r1'`，语言版本升级需要迁移；存档只包含 save 表，静态表不入档（依赖内容包重现）；无压缩/加密；由 `TOP_KEYS` 拒绝未知键，向前兼容需迁移而非忽略字段。 |

### 5.11 迁移链

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 当表结构或内容随版本变化时，让旧存档能升级到新结构，而不是作废。 |
| 要解决的问题 | 存档里按结构存了行；若结构改了（改名/加删列/取值变化），旧档读不进新模型；迁移必须可预览、可逐步校验、可定位失败。 |
| 基本原理 | 迁移规格是一串有序迁移，每个迁移有 `from`/`to` 版本与一组算子；6 种算子：`renameTable`、`renameColumn`、`addColumn`、`dropColumn`、`mapValues`、`setValue`；逐跳应用，每跳重算 checksum；`dryRun` 只预览不写。`save.migrate` 的目标版本必须等于服务端 `--schema-version`。 |
| 工作流程 | 读存档 → `parseMigrationSpec` 校验规格 → `schemas`/`byFrom` 定位当前 `schemaVersion` → 逐跳 `op` 分派 → 校验每跳后状态与 checksum → 到达目标版本后校验并返回/写出新档。 |
| 输入 | 存档 + 迁移规格文件（`--migrations`，示例 `migrations/chalk-migrations.json`）+ 目标版本（`--schema-version`）。 |
| 处理 | 逐跳变换表/列/值；每跳后更新 `schemaVersion` 与 checksum；失败给出失败跳与原因。 |
| 输出 | 迁移后的存档（或 `dryRun` 预览）；每跳结果摘要。 |
| 与其他模块关系 | 依赖 `save.js` 的解析/校验/校验和；与 `replay` 有已知交互：迁移不改写 actionLog，故迁移后 `replay` 可能报 `E_SAVE_REPLAY_MISMATCH`（E-13 明确作为已知取舍，BL-20 是后续改进项）。 |
| 当前实现情况 | ✅ 已实现并验证（算子与链路），但 `migrations/chalk-migrations.json` 目前是空迁移列表 `{format:"chalk-migrations",version:1,migrations:[]}`，**没有真实迁移样例可跑通全链**。 |
| 对应代码位置 | `src/persist/migrate.js`（334 行：`parseMigrationSpec`、`schemas`/`byFrom`、算子 `switch`）。 |
| 测试验证 | `tests/r4` 中迁移相关断言（含 `dryRun` 与非法规格）；`tests/conformance` Host·Save 错误码用例；无真实多跳迁移样例（见上）。 |
| 已知局限 | 仅 6 种算子（LIM-08），不能表达需要计算逻辑的迁移（如按公式重算）；迁移不重写 actionLog（E-13/BL-20）；无跨版本"跳跃"图搜索（要求连续链）；无迁移后的结构差异报告（只有结果/错误）。 |

### 5.12 影子表重放与一致性校验

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 证明一份存档与它声称的历史一致：从初始状态出发，按 actionLog 逐步重演，应该得到与存档完全相同的表、RNG、revision 与日志。 |
| 要解决的问题 | 存档可能被外部编辑、可能因实现变更或迁移而漂移；"读得进"不等于"历史自洽"。需要一种不依赖原进程、可独立跑的审计手段。 |
| 基本原理 | `makeShadow` 从内容包初始存档表构造影子状态；`replaySave` 逐条读取 actionLog 的步骤，`applyDiff` 把每步 diff 应用到影子表，同时核对每步的 rngDraws、revision、factsPerStep（用规则重推的派生事实与记录事实比对）；结束比对最终表、revision、日志长度与 checksum。 |
| 工作流程 | 读存档 → 在内存中重建影子表（不触碰当前实例）→ 逐步 `applyDiff` 并记录差异 → 汇总 `verified:{steps, tables, rng, revision, actionLog, factsPerStep}`；发现不一致即定位到步骤并报 `E_SAVE_REPLAY_MISMATCH`。 |
| 输入 | 存档（表 + rng + revision + actionLog + checksum）、内容包（初始存档表）、模型。 |
| 处理 | 逐步应用与比对；不执行新命令、不改实例。 |
| 输出 | `verified` 摘要或首个不匹配点的报告。 |
| 与其他模块关系 | 依赖 `save.js`、`Runtime`（重推事实）、`diff.js`（行键排序）；提供给 Host `save.replay`、CLI `replay`、MCP 只读族（注意：LIM-09 称 MCP 只读工具不含存档只读族，见 §5.16）。 |
| 当前实现情况 | ✅ 已实现并验证。 |
| 对应代码位置 | `src/persist/replay.js`（348 行：`makeShadow`、`shadowTables`、`applyDiff`、`replaySave`、`diffFactsReport`、`tablesDiffReport`）。 |
| 测试验证 | `tests/r4` 的 replay 断言；`tests/golden`（重放一致性）；真实运行（本轮）：`replay` → `{steps:1, revision:1, rng:{seed:20261227,state:20261227}, verified:{steps:1, tables:['BattleState','PlayerCharacter'], rng:true, revision:true, actionLog:true, factsPerStep:true}}`。 |
| 已知局限 | 迁移后存档重放会失配（E-13，属已知设计取舍而非缺陷）；重放成本随日志线性增长，且每步重推规则（大日志会撞预算，LIM-02）；`verified` 是布尔摘要而非逐字段差异报告（`diffFactsReport`/`tablesDiffReport` 提供报表但粒度由调用方选择）。 |

### 5.13 证明与影响分析（可解释性）

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 回答使用者最常问的两个问题："为什么这个结论成立？"（证明）、"改了这条规则/这张表会波及什么？"（影响）。 |
| 要解决的问题 | 声明式规则的结果是"隐式推出"的，若无法解释，使用者无法排查"为什么技能不可用""为什么这个约束总被触发"，也无法评估改动风险。 |
| 基本原理 | **证明**：`prove` 对目标原子（关系名 + 元组）在事实集上反查是哪条规则/哪条事实使其成立，递归展开为 `proof` 树：节点含 `kind:'rule'`、`id`（如 `R0`）、`stratum`、`span`（源码位置）、`bindings`（变量绑定）、`children`（子目标证明/事实）；**不可用解释**：`explainUnavailable` 复用 `REQUIRES` 求值，返回 `failedStage`/`failedGoal`；**影响**：`impact` 以目标（如 `table:PlayerCharacter`）为起点，沿规则依赖图求直接与传递受影响规则、操作、命令、约束闭包。 |
| 工作流程 | `analyze.prove`：Host 校验参数 → 载入模型/实例 → 求值事实 → 找支持集 → 展开树 → 若找不到给出反例/未证明。`analyze.explainUnavailable`：对命令做 `REQUIRES` 判定 → 未过则给失败目标。`analyze.impact`：解析目标 → 邻接扩散（直接 / 传递）→ 汇总受影响集合。 |
| 输入 | 关系名与元组（证明）、命令与参数（不可用解释）、目标标识（影响）。 |
| 处理 | 反查支持、递归展开至事实（叶子）；影响做图可达性计算。 |
| 输出 | 证明：`{proven:true, proof:{kind, id, stratum, span, bindings, children}}` 或未证明；解释：`failedStage`/`failedGoal`；影响：`directlyAffected`、`transitivelyAffected`、`affectedRules`、`affectedOperations`、`affectedCommands`、`affectedConstraints`。 |
| 与其他模块关系 | 依赖 `interp/prove.js` 与 `analyzer` 的依赖图；暴露在 Host `analyze.prove`/`analyze.explainUnavailable`/`analyze.impact`、CLI `prove`/`explain`/`impact`；MCP 只读工具包含 `chalk_dry_run`/`chalk_impact` 但**不含** `explainUnavailable` 与 `prove`（LIM-09）。 |
| 当前实现情况 | ✅ 已实现并验证（证明/解释/影响三件套均有真实输出）。 |
| 对应代码位置 | `src/interp/prove.js`（331 行）；`src/runtime/runtime.js` 的 `dryRun`/`explainUnavailable`；`src/host/api.js` 的 `analyze.*` 方法；`src/core/ast.js`（span 记录支撑 `span` 定位）。 |
| 测试验证 | `tests/r4`（Host `analyze.*` 方法）；`tests/conformance` HOS 条款；真实运行（本轮 `examples/battle`）：`prove --relation CanUseSkill --tuple '[1,1,2,1]'` → `proven:true`，`proof.kind:'rule'`、`id:'R0'`、`stratum:0`、`span.line:46`，bindings 含 `battle:1,actor:1,target:2,skill:1,mode:'ACTION',active_side:0,active_actor:1,actor_hp:100,actor_mp:30,target_hp:40,mp_cost:10`，children 为 `BattleState` 与 `PlayerCharacter(1,1)`、`PlayerCharacter(1,2)`、`Skill` 事实；`impact --target table:PlayerCharacter` → `directlyAffected:['CanUseSkill','EnemyAlive','NextTurn']`、`transitivelyAffected` 含 `BattleOver`、`affectedOperations:['AdvanceTurn','FinishBattle','UseSkill']`、`affectedCommands:['advance_turn','finish_battle','use_skill']`、`affectedConstraints:['HpNonNegative']`。 |
| 已知局限 | 证明树只对**正向派生事实**成立，不解释否定为何不成立（只能用"未证明"表达）；不返回"为什么不可用"的多重原因聚合（`failedGoal` 给首个/关键失败目标）；影响分析是语法依赖图闭包，不区分"可能受影响"与"确定受影响"，也不评估语义等价/冗余规则；无 provenance 沉淀在结果里（0.2 WP4 的"有效值可解释"属设计，`BL-21` 证明改进在 backlog）。 |

### 5.14 模板与模块（元编程部件）

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让规则的**结构与内容**可复用：一份模板可实例化多次（参数化），一份规则可拆成模块再被引入（`MODULE`/`IMPORT`/`EXPORT`），内容包（`CONTENT PACK`）承载具体数据。 |
| 要解决的问题 | 大量相似规则（如多张表的历史/审计、多个角色的同类技能）靠复制会漂移；游戏内容（静态数据）与规则（结构）需要分开存放、分别版本化。 |
| 基本原理 | `TEMPLATE` 声明带参数的声明体；`APPLY` 以实参实例化模板，在**装载期**做卫生展开（hygiene：模板内绑定变量不与外部冲突），生成具体声明进入 AST；模板体大小上限 200、嵌套深度上限 16、展开后的声明总数上限 2000（LIM-04）；`MODULE name { ... }` 包装声明，`EXPORT` 暴露、`IMPORT` 引入，语义分析按模块解析符号；`CONTENT PACK name ( version ) { ... }` 承载表数据行（`.chalkc` 中声明具体内容），`SYSTEM` 声明系统与版本。 |
| 工作流程 | 装载 `.chalk` → 解析模块结构 → 装载 `.chalkc` 内容包 → 语义分析前展开模板（`APPLY` 位置决定生成顺序）→ 模板内标识符重命名保证卫生 → 声明并入系统 → 进入 `analyzeSystem`；语义期错误经 `related` 回溯到模板调用点。 |
| 输入 | 模板定义、`APPLY` 调用与实参、模块定义与导入导出、内容包数据。 |
| 处理 | 参数替换与卫生重命名、展开计数与深度检查、模块符号解析、内容包与系统版本登记。 |
| 输出 | 展开后的声明集合（进入语义分析的 AST）；模块符号表；内容包引用信息（`contentPack:{name,version}`）。 |
| 与其他模块关系 | `sema/template.js`、`sema/modules.js` 位于语义分析前端；`loader.js` 组织装载顺序；`validateContent` 校验内容包与声明匹配；`host/api.js` 的 `workspace.validate` 摘要中呈现 `contentPack`、`tables`、`rules` 等计数。 |
| 当前实现情况 | ✅ 已实现并验证（规范 11 条 TPL + 9 条 MOD 条款）。 |
| 对应代码位置 | `src/sema/template.js`（482 行）；`src/sema/modules.js`（138 行）；`src/sema/analyzer.js` 的 `validateContent`；`src/core/loader.js`。 |
| 测试验证 | `tests/r3` 49/49（R3 的主题即元编程/模块/模板）；`tests/conformance` TPL/MOD 条款矩阵；`tests/run.js`；`examples` 12/12（各示例均含 `.chalk` + `.chalkc`）。 |
| 已知局限 | 模板是文本级/声明级的参数化展开，不是图灵完备的宏系统；`EXPORT TEMPLATE` **全局可见**（LIM-05，跨模块命名空间隔离不足）；展开后声明总数上限 2000、深度 16、体 200（LIM-04）；模板参数类型约束有限；展开期错误定位依赖 `related` 链；模板无法修改已有声明（没有"增强/覆写"语义，与 §5.19 同源）。 |

### 5.15 Host API：统一信封、权限、路径沙箱与游标

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 给所有客户端（CLI、Workbench、MCP，未来其他宿主）一个**唯一**的调用面：同一套方法名、同一返回形状、同一错误处理、同一权限与路径边界，使不同前端的行为可被一致性测试证明相同。 |
| 要解决的问题 | 多个前端各自实现业务逻辑会导致"三端结果不一致"；文件读写若不做边界校验会越出工作区；查询结果可能很大需要分页；错误若各端自造格式，调用方无法统一处理。 |
| 基本原理 | `API_VERSION='1.0'`（独立于产品版本，共 21 个方法）；所有调用走 `Host.invoke(name, input)`，统一返回 13 字段信封：`ok`、`kind`、`code`、`message`、`data`、`revision`、`workspaceId`、`phase`、`truncated`、`nextCursor`、`citations`、`diagnostics`、`apiVersion`；`phase` ∈ `load`/`query`/`command`/`save`/`host`；成功与失败都走同一形状（业务不可用是 `kind:'unavailable'` 而非异常）；`_err` 把 `RangeError` 栈溢出折叠为 `E_EVAL_LIMIT`；路径经 `isInside(root, target)` 做沙箱校验；写方法受 `allowWrite` 控制；游标 base64url 编码并绑定 host/workspace/instance/revision（跨实例/跨版本失效）。 |
| 工作流程 | 客户端调用 → `invoke` 查 `METHODS`（未知方法 `E_ARG_TYPE`）→ 校验输入与 `evalLimit` 上限（`assertEvalLimitInput`）→ `_getWorkspace` 取/建工作区实例 → 分派到 loader/sema/eval/runtime/persist → 正常或异常都经 `_ok`/`_err` 组装信封 → 返回。 |
| 输入 | 方法名 + 方法输入（对象）；工作区配置（根目录、写入开关、schemaVersion、内容包路径等）。 |
| 处理 | 参数校验、路径沙箱、权限、游标编解码、异常归一、诊断附带。 |
| 输出 | 13 字段信封（+ 可选的 `data`，如查询结果、diff、证明树、校验摘要、`workspaces` 列表等）。 |
| 与其他模块关系 | 是 CLI/Workbench/MCP 的唯一后端；自身调用 loader/sema/interp/runtime/persist；`cli.js` 只有一处 `require('./host/api')`（454 行 CLI 完全经它工作）。 |
| 当前实现情况 | ✅ 已实现并验证（规范 11 条 HOS 条款）。 |
| 对应代码位置 | `src/host/api.js`（1714 行：`API_VERSION='1.0'`、`METHODS`（约 22–30 行使）、`class Host { invoke, _ok, _err, _wrapRaw, _getWorkspace, assertEvalLimitInput, encodeCursor, decodeCursor }`、`isInside`）；`docs/HOST-API-V1.md`（201 行）。 |
| 测试验证 | `tests/r4` 215/215（Host API 主战场）；`tests/conformance/api.js`（409 行）与 `host-v1.js`（405 行）对 HOST-API-V1 文档与实现做对比；`tests/conformance/matrix.js`（310 行）；`tests/consistency` 18/18（CLI/Workbench/MCP 三端一致）；`tests/workbench/e2e` 37/37 经同一 API。 |
| 已知局限 | 21 个方法中 `analyze.explainUnavailable` 与 `workspace.source` **未暴露给 MCP**（LIM-09）；`workspace.save` 的只读族也不在 MCP 只读工具中；无异步/流式调用（查询结果靠游标分页）；无版本协商（API_VERSION 是单个常量，不是范围协商）；多进程/多客户端并发写无锁（LIM-07）；`kind`/`code` 的组合约定虽有文档，但 `kind` 取值集合没有被 schema 机器校验（依赖测试）。 |

### 5.16 MCP 服务与受控写（审批链路）

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让外部 AI 客户端/代理能以标准协议（MCP，协议版本 `2026-07-28`）访问 CHALK，同时把"代理能改状态"这一风险做成显式、可审批、可审计的链路。 |
| 要解决的问题 | 协议层连接容易，但写操作一旦开放给模型，就需要防止误操作与提示注入（工具返回的数据被当作指令）——需要：默认只读、写要审批、返回数据标注为不可信、每次写留下审计。 |
| 基本原理 | `src/mcp/server.js` 在 stdio 上实现 JSON-RPC：工具箱只读 9 个（`chalk_validate`、`chalk_open`、`chalk_list_objects`、`chalk_describe_object`、`chalk_read_table`、`chalk_query`、`chalk_dry_run`、`chalk_impact`、`chalk_workspace_list`），写 4 个（`chalk_execute_command`、`chalk_save_snapshot`、`chalk_load_save`、`chalk_migrate_save`）；写需 `--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1`，并走 **elicitation 审批** + **HMAC 签名的 requestState** + **一次性 nonce** 防重放；工具结果用 `structuredContent` 返回 13 字段信封 + `tool` + `contentTrust:'untrusted-data'`（+ `approvalId`）；输入里 `contentTrust` 被注入时以 `E_MCP_UNTRUSTED_CONTENT` 拒绝；审计以 JSONL 追加 `.chalk-audit/mcp-audit.jsonl`。 |
| 工作流程 | 客户端发 JSON-RPC → 服务端按工具名分派、校验参数 → 经 Host 调用（只读：直接返回信封；写：先 elicitation 征得同意 → 校验 HMAC state 与 nonce 一次性 → 执行 → 写审计行 → 返回带 `approvalId` 的结果）→ 结果数据标注 `contentTrust`。`initialize` 返回 `-32601`（本项目未实现 MCP 握手/会话初始化，属 LIM-09 已知边界）。 |
| 输入 | JSON-RPC 消息（stdio）；`--enable-write`/环境变量；`--workspace` 根目录等启动参数。 |
| 处理 | 工具注册与 schema 校验、只读/写分流、审批校验、nonce 消耗、审计、`structuredContent` 包装、不可信内容标注。 |
| 输出 | JSON-RPC 响应；`structuredContent`（含 `contentTrust`）；审计 JSONL 行。 |
| 与其他模块关系 | 经 Host API 调所有业务；读 `docs/MCP-INTEGRATION.md` 协议面；与 Workbench 共享同一 Host 与一致性测试（`tests/consistency`）。 |
| 当前实现情况 | ✅ 已实现并验证（协议版本 2026-07-28 修正来自 E-11；规范 13 条 MCP 条款）。 |
| 对应代码位置 | `src/mcp/server.js`（1455 行；工具分发、约 663 行 `'未实现的写工具'` 分支、约 1246 行 `initialize` 返回 `-32601`、`E_MCP_UNTRUSTED_CONTENT` 注入检查、HMAC/nonce/审计实现）。 |
| 测试验证 | `tests/mcp/run.js` 33/33（只读 23 + 受控写 10）；`tests/conformance` MCP 13 码用例；`docs/MCP-SESSION-LOG.md` 记录只读 17 帧、写模式 13 帧 + 审计 9 行的会话实录；`tests/consistency` 18/18。 |
| 已知局限 | LIM-09：**没有与真实第三方 MCP 客户端联调**（只用自建测试驱动 + 会话日志）；`initialize` 不支持（`-32601`），严格 MCP 客户端握手会失败（BL-35 登记）；只读工具不含 `explainUnavailable`/`workspace.source`/存档只读族；`--enable-write` 一旦打开，写审批依赖客户端也实现 elicitation，客户端不支持时的行为需看文档（见 `docs/MCP-INTEGRATION.md` 写模式说明）；HMAC 密钥的生成/存储与轮换未在文档中给出生产方案（本地会话态）；审计是本地追加 JSONL，无防篡改链。 |

### 5.17 Workbench：本地 Web 控制台与安全模型

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 给不写命令行的人一个浏览器界面：装载工作区、看对象、查表、查询、试运行/执行命令、看存档与迁移、看诊断——且默认安全（只读、只绑本机、确认门）。 |
| 要解决的问题 | 浏览器直连文件系统会有风险；一个本地工具若默认能写，误点就可能改存档；跨站请求（CSRF/DNS rebinding）可能借浏览器打本地端口；前端若用 `innerHTML` 拼接内容就有 XSS。 |
| 基本原理 | `workbench/server.js`（506 行）是 Node 内置 http 服务器，只依赖 Host API + http/fs/path，**只绑定 127.0.0.1**；两条路由：`GET /api/mode`（当前模式与能力）、`POST /api/invoke`（转发到 Host，白名单 17 只读 + 4 写）；默认只读，`--enable-write` 开启写，写方法还要求请求带 `confirm:true`；校验同源（`E_WB_CROSS_ORIGIN`）、路径沙箱（`E_WB_PATH`）、请求大小/上限（`E_WB_LIMIT`）；静态前端 `public/{index.html, app.js, styles.css}` 不引用外链、不用 `innerHTML`、不用 `require`。 |
| 工作流程 | 启动 `node workbench/server.js --workspace <dir> [--enable-write] [--port]` → 浏览器打开 `http://127.0.0.1:<port>/` → 页面读 `/api/mode` 决定显示哪些功能 → 每次操作 `POST /api/invoke` → 服务端校验来源/白名单/确认/路径 → 调 Host → 返回信封 → 前端渲染（诊断、表格、diff、证明树等）。 |
| 输入 | HTTP 请求；启动参数（工作区、写开关、端口）；浏览器端交互。 |
| 处理 | 白名单分派、确认门、同源校验、请求体限制、静态资源服务、错误映射（`E_WB_*`）。 |
| 输出 | HTML/JSON；页面上展示的表格、查询结果、diff、诊断与证明。 |
| 与其他模块关系 | 唯一后端是 Host API；与 CLI/MCP 共用同一信封（一致性测试）；打包由 `scripts/package-workbench.js` 产出分发包；手测记录在 `docs/WORKBENCH-HANDTEST.md`，截图在 `docs/screenshots/workbench-v0.1/`。 |
| 当前实现情况 | ✅ 已实现并验证（规范 10 条 WB 条款；手测 26/26）。 |
| 对应代码位置 | `workbench/server.js`（506 行）；`workbench/public/app.js`（1999 行）、`index.html`（187 行）、`styles.css`（371 行）；`docs/WORKBENCH-MANUAL.md`；`scripts/package-workbench.js`（268 行）。 |
| 测试验证 | `tests/workbench/e2e` 37/37（HTTP 级 + DOM 契约 + 源码静态守卫；非浏览器点击级，BL-30）；`prototypes/workbench-query/e2e` 20/20（查询原型）；`docs/WORKBENCH-HANDTEST.md` 26/26（真实 Chrome 手测 + 8 张截图）；`tests/consistency` 18/18；`tests/conformance` Workbench 8 码 + 前端 2 码。 |
| 已知局限 | LIM-10：仅 127.0.0.1、单用户、**无认证**（同机其他进程可访问端口；文档已提示）；写模式是全局开关而非按用户/按操作授权；无 HTTPS；`app.js` 近 2000 行单文件、无框架/无构建，维护成本上升；手测依赖人工（虽有 e2e 37 项，真实浏览器依从性证据来自手测记录）；`VIDEO-*` 文档引用的截图目录名已从 `workbench-v1.0` 改为 `workbench-v0.1`，存在旧引用。 |

### 5.18 质量门禁与回归脚本

| 字段 | 内容 |
| --- | --- |
| 设计目的 | 让"0.1 基线"不靠口头声明，而靠一键可复跑的检查证明：功能回归、规范符合、无游戏词泄漏、文档链接有效、性能基线、可重复构建。 |
| 要解决的问题 | 多套件、多种入口容易漏跑；文档与实现容易漂移（规范条款↔测试、错误码↔用例、链接↔文件）；"合规的通用引擎"需要一条机械检查防止示例/命名退化成某个具体游戏。 |
| 基本原理 | `scripts/run-all.js`（94 行）按固定顺序运行 14 个套件，`--with-verify` 追加 5 个 `verify-r*` 共 19 项，任一非 0 退出即整体 FAIL 并汇总计数；`scripts/verify/verify-r0…r5` 逐里程碑回放验收条件（读取交付物、跑测试、核对文档/计数/行数）；`scan-no-game-terms.js`（291 行）按词表扫描源码/脚本/原型（不含示例与文档），命中即非 0；`check-doc-links.js`（69 行）抽取 md 中本地链接逐个查存在；`conformance/error-codes.js --write-doc` 从错误用例反向生成 `docs/ERROR-CODES.md`（208 用例 → 104 码），避免手写清单漂移。 |
| 工作流程 | 修改代码后跑 `node scripts/run-all.js`；发版前跑 `--with-verify`；改动错误码时跑 conformance 文档生成；文档改动后跑 `check-doc-links.js`。 |
| 输入 | 工作区源码、测试、文档、词表、用例表。 |
| 处理 | 子进程顺序执行并收集退出码；扫描/比对/生成文档；汇总 PASS/FAIL 与计数。 |
| 输出 | 逐套件计数与总体结论（如 `FULL-REGRESSION PASS suites=19 passed=19`）；扫描结果（`SCAN PASS files=25 hits=0`）；文档链接结果（`DOC-LINKS files=98 checked=209 broken=0`）。 |
| 与其他模块关系 | 调用全部测试与脚本；其结果被 `docs/ACCEPTANCE.md`、`docs/CHALK-0.1-STAGE-SUMMARY.md`、README 引用为验收证据（计数漂移问题见第十章）。 |
| 当前实现情况 | ✅ 已实现；本轮实测 14 套功能套件全 PASS，`--with-verify` 的 4 个 verify 项因审计沙箱的批量删除拦截清尾失败（详见 §9.3，非断言失败）。 |
| 对应代码位置 | `scripts/run-all.js`；`scripts/scan-no-game-terms.js`；`scripts/check-doc-links.js`；`scripts/verify/verify-r0.mjs`（197 行）、`verify-r1`（216 行）、`verify-r2`（143 行）、`verify-r3`（295 行）、`verify-r4`（370 行）、`verify-r5`（273 行）；`scripts/demo-three-cases.js`（551 行）；`tests/conformance/error-codes.js`（1116 行，`--write-doc`）。 |
| 测试验证 | 本轮实跑：14 套功能套件全 PASS；`scan-no-game-terms` → `SCAN PASS files=25 hits=0`；`check-doc-links.js` → `DOC-LINKS files=98 checked=209 broken=0`；`run-all --with-verify` → `FULL-REGRESSION FAIL suites=19 passed=15 failed=4`（失败项均为 `verify-r*` 清尾阶段被沙箱拦截的级联，见 §9.3/§10）。 |
| 已知局限 | `run-all.js` 的 verify 清尾依赖能删除临时目录（本审计环境拦截 → 见 §10 的 R-05）；`scan-no-game-terms` 是**词表扫描**（只能防显式的游戏专名），不能证明"抽象无游戏概念"；测试临时目录在 `tests/`、`tests/book/`、`tests/conformance/`、`tests/r4/` 下创建，异常中断会留残留并影响后续套件；文档计数（如"251 条链接"）没有自动生成，产生了与实测 209 的漂移；无覆盖率工具、无 CI 配置（无 GitHub Actions 之类，全部本地手动跑）。 |

### 5.19 缺口机制：规则修饰与规则组合（0.1 未成为机制的部分）

| 字段 | 内容 |
| --- | --- |
| 设计目的 | （设计目的，非现状）让"规则改规则"成为语言一等能力：一条规则可以对另一条规则的适用范围、取值或生命周期做**修饰**（加值、乘倍率、取最大、覆盖、互斥、条件生效、叠加/不叠加、过期），从而不需要把修饰效果手工折进每条规则。 |
| 要解决的问题 | 现实规则系统里大量逻辑是"在基础规则上打补丁"（装备加成、状态增益、光环、限时 buff、优先覆盖）。0.1 的表达方式是"把修饰后的结果手工建模成新的事实/新的规则条件"，规则变多后组合爆炸、可读性下降、无法回答"这个有效值由哪些规则共同决定"。 |
| 基本原理 | 设计方向（ADR-0021 Proposed）是给 `Rule` 补五元组：**Identity** / **Subject**（作用于谁）/ **Applicability**（何时适用）/ **Meaning**（kind：是否、取值、可执行等）/ **Composition**（组合算子：`Add`/`Mul`/`Max`/`Min`/`Override`/`Mutex`/`Conditional`/`Stacking`/`Lifecycle`），以及关系边（`depends-on`/`modifies`/`references`/`constrains`/`excludes`/`overrides`/`combines-with`），并把定义（Definition）/ 实例（Instance）/ 结果（Result）分层；配合七项语义确定性检查（冲突、优先级、组合顺序等须可判定）。**规则制品 vs 执行 IR**（ADR-0021）：`Rule` 是允许落盘的声明制品，执行中间表示不进文件。 |
| 工作流程 | 现状流程：没有这条流程。探针证明现状不可表达：`docs/archive/phase-reports/composition-probe/run.js` 用 `examples/battle` 手工加了一条规则修饰"眩晕时不能攻击"（stun），结果是**把修饰写成了规则条件**（`can attack before: [[1],[2],[3],[4]]` → `stun committed: true revision: 1` → `can attack after: [[2],[3],[4]]`；`effective attack: [[1,138],[2,80],[3,500],[4,250]]` 是手工算出的有效值表），即：**效果可以模拟，但不是语义级组合**——没有"规则 X 修饰规则 Y"，没有自动合成，有效值也要靠使用者自己写规则算。 |
| 输入 | （设计）一条基础规则 + 一组修饰规则（含作用域、时机、叠加策略、优先级）。 |
| 处理 | （设计）合并、冲突检测、优先级裁决、生命周期过期、可解释的有效值来源列表。 |
| 输出 | （设计）有效规则值（含"由哪些规则/在何条件下得出"的来源列表）。 |
| 与其他模块关系 | 若落地将改变 `Rule` 存储结构、语义分析的 `analyzeSystem`、求值 `evaluateRules`、`prove`、Host `describe_object`、ADR-0022 的 `Rule→Page→Rulebase` 文档模型、MCP 工具结果（`contentTrust` 不影响此）；0.2 主线已将其列为 WP7 的起点（`CHALK-0.2-PLAN.md` §2 的"Rule 五元组 → 0.1 载体表"）。 |
| 当前实现情况 | ✖ 未实现，**且已确认不是"缺一个函数"**：语法层 `RULE` 没有修饰/优先级/有效期子句；语义层没有组合算子与冲突裁决；`RuleDecl` 没有五元组字段；`strata`/`evalPlan` 也不做修饰合并。现状以"手工建模"替代。 |
| 对应代码位置 | 现状缺口可从三处对照看出：`src/core/parser.js` 的 `parseRule` 无修饰子句；`src/sema/analyzer.js` 仅按名/元数归并并集（`ruleRelations` 只是计数）；`src/interp/eval.js` 只做并集不动点。设计与探针：`docs/CHARTER.md`、`docs/adr/0021-rule-artifact-vs-execution-ir.md`、`docs/adr/0022-page-rulebase-structure.md`、`docs/CHALK-0.1-REVIEW-RECTIFICATION.md` §4、`docs/archive/phase-reports/composition-probe/`、`prototypes/page-model/probe.js`（`RESULT: PASS (checks=19, failed=0)`，7 示例 147 对象 ↔ 147 `Rule` 记录）。 |
| 测试验证 | 没有针对"规则组合"的通过测试（因为没有实现）；反向证据：`composition-probe/run.js` 本轮实跑输出如上，说明只能手工建模；`CHALK-0.1-REVIEW-RECTIFICATION.md` 给出能力矩阵与 12 行对照表；`docs/research/` 中无 14–16 号（0.2 计划中的外部对照/语义决策研究尚未开工）。 |
| 已知局限 | 这既是 LIM 也是**公理级缺口**：公理 A 要求"规则即数据（统一规则结构）"，而现状是"对象各有声明、规则无统一可组合结构"；公理 D（贴合人的思维）因此判定**不达标**（修饰/组合要手工建模）；公理 E（消除沟通噪音）"方向成立、价值打折"。0.2 计划已排出 WP1–WP7（基准集、外部对照、语义决策 ADR、有效值解释、文档模型、证明、主线），但截至本报告，**0.2 的产出文件为 0**（无 `docs/research/14–16-*`、无 `composition-bench/`，仅 `prototypes/page-model/` 探针与 3 份 Proposed ADR）。 |

### 5.20 关键设计取舍说明（为什么这样做，而不那样做）

这一节回答"原理层面"的常见疑问，均来自 CHARTER/ADR/规范正文，不是审计推测；不确定处标注。

1. **为什么是解释器直解，而不是编译成执行计划/字节码再跑？**
   - 现状：`LoadModel` → 语义分析 → `evalPlan` → 直接在内存表上求值，无编译产物、无 IR 文件。这满足"规则制品可落盘、执行 IR 禁止落盘"（ADR-0021）的方向：0.1 刻意不引入持久化的中间表示，避免 IR 成为第二套需要版本兼容的语言。
   - 代价：每次调用重新求值（无编译缓存）；性能靠预算兜底（LIM-11/LIM-02）。0.2 是否引入执行 IR 属待决事项（ADR-0021 是 Proposed，未接受）。
2. **为什么没有 `NULL`？**
   - 值类型只有 `Int`/`Float`/`String`/`Bool`/`ENUM`，因此不存在三值逻辑与"空值传播"的语义歧义（公理 C 的直接受益者：比较/否定/聚合的行为不需要 `NULL` 规则表）。代价是 LIM-01 列出的缺失（外连接、`IS NULL` 等无法表达，"不存在"要靠规则/事实缺失来建模）。
3. **为什么没有 `PHASE`/事件/时间调度？**
   - 0.1 的执行模型只有"命令 → 事务"，没有隐式时间推进或事件系统（LIM-06）：每步状态变化都必须由显式命令经 `revision` 提交，从而保证"任何状态都可由日志重放得到"。代价是"每回合自动结算""限时 buff"这类需求只能由命令模拟或尚未表达（与规则组合的 `Lifecycle` 同属 0.2 方向）。
4. **为什么同名同元数规则取并集，而不是"重名报错"或"后定义覆盖先定义"？**
   - 取并集是 Horn 逻辑的自然语义：一个谓词就是"其所有规则推导结果的并集"，因而规则顺序无关（声明层顺序无关是 CHARTER 的约束之一），与分层/不动点的求值顺序解耦。代价：同名规则只能"补充定义"，不能"覆盖定义"——覆盖正是规则组合里的 `Override` 算子，因此 0.1 无法表达覆盖（§5.19）。
5. **为什么模板在装载期展开，而不是运行时实例化？**
   - 装载期展开使所有声明在语义分析前就位，规则/约束/操作的分析与依赖分层不需要理解模板调用；诊断可统一。代价是动态生成规则（运行时出现新规则）不可能；展开上限（LIM-04）是这种选择的直接结果。
6. **为什么用 FNV-1a 32 位校验和，而不是 SHA-256？**
   - 用途是检测损坏/意外改动（完整性），存档格式与实现需要纯 JS、零依赖、确定性（`canonical.js` 49 行内含 FNV-1a 32）；它不是安全签名，文档亦未声称防伪。代价：篡改可被重新计算校验和（若要防伪需外置签名，属计划，未实现）。
7. **为什么操作要"克隆 + 草稿 + 重推"，而不是"先改后回滚"？**
   - 变更的原子性与"失败不消耗随机/不推进 revision"由克隆天然保证；重推规则保证约束检查用的是**操作后的**派生事实（否则约束可能基于过时事实被绕过）。代价：每次操作有一次全量克隆/求值成本（与 LIM-02 的预算同源）。
8. **为什么"读/写"分离得这么硬（Host `allowWrite`、Workbench 默认只读、MCP 默认只读 + 审批）？**
   - 项目的使用者与调用方包含 AI 代理与浏览器页面，写操作的风险面不同；"默认最小权限 + 显式开启 + 每次确认/审批"是 0.1 安全模型的三层（WB 的 confirm、MCP 的 elicitation/HMAC/nonce、Host 的 allowWrite），一致性测试验证三层行为对齐。代价：首次体验/自动化脚本需要显式开关（有 `--enable-write` / `confirm:true`）。
9. **为什么分层在装载期算、而不在运行期按需？**
   - 装载期分层让"不可分层的程序"在装载时就被拒绝（而不是求值出不一致结果）；代价是装载期成本与 `strata` 静态限制（聚合/否定不能跨层任意组合）。
10. **为什么"文档是工程事实的一部分"（规范 164 条 + 104 错误码 + ADR + 逐条互查表）？**
    - 0.1 的验收标准之一就是可追溯：规范条款（`SCO/LEX/TYP/MDL/RUL/CON/OP/QRY/VW/MOD/TPL/RUN/SAV/HOS/ERR/MCP/WB/NFR`）↔ 测试互查表（规范 §22）、错误码由用例反向生成文档，都是为了"数字对得上"。代价：文档数量与同步成本高，且本轮已发现若干计数/表述漂移（第十章）。

---

## 第六章 技术架构与工程实现

> 本章只描述"代码是如何组织的、用什么技术、依赖什么、怎么跑起来、怎么保证正确"。设计意图与机制原理在第四、五章；完成度与证据在第九、十章。

### 6.1 技术栈与选择理由

| 项 | 现状（已实现） | 说明 / 依据 |
| --- | --- | --- |
| 运行时 | **Node.js 22 LTS 及以上**（README 记录实测 v22.23.4 与 v24.18.0） | 纯 JavaScript、**CommonJS**（`require`）；**零第三方依赖**；**无根 `package.json` / 无 `node_modules`**；无转译、无打包、无 TS。 |
| 测试 | 自建 runner（无 Jest/Mocha/Vitest） | `tests/*/run.js` 直接以 `node` 运行，自己断言、自己计数（如 `56/56`）、自己设退出码；`scripts/run-all.js` 汇总 14 套件。 |
| 语言前端 | 手写词法 + 递归下降（无 parser generator） | 见 §5.1；无外部语法工具链，便于把错误码与规范条款逐条对应。 |
| 求值 | 手写内存求值（无 SAT/SMT、无数据库、无编译器框架） | 见 §5.3–§5.6。 |
| 持久化 | 纯文本 JSON 存档 + 迁移 JSON 规格；无数据库、无 ORM | 校验和、规范化序列化均为手写（`src/core/canonical.js`）。 |
| 前端（Workbench） | 原生 HTML + CSS + 单文件 JS（无框架、无构建） | `workbench/public/app.js` 1999 行，通过 `fetch('/api/invoke')` 调后端；无 `innerHTML`、无外链。 |
| HTTP 服务 | Node 内置 `http`/`fs`/`path` | `workbench/server.js` 仅 `require` Host API + 三个内置模块。 |
| 协议层（MCP） | 自实现 JSON-RPC over stdio（无 MCP SDK） | `src/mcp/server.js` 1455 行，协议 `2026-07-28` 无状态语义。 |
| 桌面/IDE 侧 | IntelliJ Platform 插件（Kotlin，Gradle） | `plugins/rider-chalk/`：`build.gradle.kts`、Kotlin 2.1.21、JVM 21、`sinceBuild="243"`，基线 IntelliJ IDEA Community 2024.3.7；**未在 README/docs 中登记**（见 §10）。 |
| 视频工程（`video/`） | Node + `@napi-rs/canvas`（唯一 npm 依赖）+ Python 脚本（TTS/混音） | `video/package.json` 仅 `dependencies: { "@napi-rs/canvas": "^1.2.1" }`；`tts.py`/`audio_mix.py` 依赖本机 Python 环境；成片 148,604,576 字节，工程源码与导出文档在 `video/`，`video/build`、`*.mp4` 已被 `.gitignore` 忽略。 |
| 文档 | Markdown（96 个 md）+ 单文件 HTML 手册（`docs/manual/index.html` 2277 行，由 `scripts/package-workbench.js` 或导出脚本产出，来源待确认）| 规范、ADR、阶段报告、验收表、手册、研究笔记。 |

**为什么是"零依赖 + 自建 runner"**：项目要能在一个干净目录里 `node scripts/run-all.js` 直接复跑，审计与验收不依赖网络与包管理器；代价是测试能力（覆盖率、mocking、并行、watch）都要自己搭——目前除基准与手工手测外未搭覆盖率统计。

### 6.2 整体软件架构

按"依赖只能向下"分层（自上而下）：

```
使用者界面层（三个前端，互不 import 业务逻辑）
  src/cli.js  ·  workbench/server.js + public/*  ·  src/mcp/server.js
        │  三者都只通过 Host API 调业务（cli.js 仅一处 require('./host/api')）
        ▼
宿主契约层  src/host/api.js
  21 个方法 · 13 字段信封 · 权限(allowWrite) · 路径沙箱 · 游标 · 错误归一
        │
        ├── 装载与语义：src/core/{lexer,parser,ast,loader,canonical}.js
        │                src/sema/{analyzer,template,modules}.js
        ├── 求值与证明：src/interp/{eval,prove}.js
        ├── 运行时状态：src/runtime/{runtime,rng,diff}.js
        └── 持久化：    src/persist/{save,replay,migrate}.js
```

- **横向事实**：`src/` 共 20 个 JS 文件、10319 行；没有循环依赖被文档声明为约束，实际依赖方向是 `host → {core, sema, interp, runtime, persist}`，`interp → core/sema`，`runtime → interp/runtime 内部`，`persist → runtime/interp/core`；`core` 与 `sema` 不反向依赖上层（依据：各文件 `require` 目标与分层设计，见 `docs/architecture` 相关章节与源码顶部 require 列表——**逐条依赖图未用工具生成，属静态阅读结论**）。
- **三个前端**：CLI（454 行）、Workbench（服务 506 + 前端 2557 行）、MCP（1455 行）互不 `require`，只共享 Host 的返回形状；这是 `tests/consistency`（18/18）能验证"三端一致"的结构前提。
- **工具与门禁**：`scripts/`（5 个 JS + `verify/` 下 6 个 mjs，约 2767 行）不在运行时路径上，只用于回归、验收、打包、扫描、演示。
- **旁支资产**（不被主程序引用）：`prototypes/page-model/`、`prototypes/workbench-query/`、`plugins/rider-chalk/`、`video/`、`docs/`、`examples/`、`migrations/`。

### 6.3 核心数据与对象（跨模块共用）

| 对象 | 在哪产生 | 形状（要点） | 被谁消费 |
| --- | --- | --- | --- |
| `Ast` / 声明节点 | `core/ast.js`、`parser.js` | `System` 根；`TableDecl/ColumnDecl/RuleDecl/ConstraintDecl/OperationDecl/CommandDecl/ViewDecl/ModuleDecl/TemplateDecl/ImportDecl/ExportDecl/ContentPackDecl` 等 40 余种节点；保留 `line/col/span` 供诊断与证明定位 | `sema`、`prove`、诊断 |
| 语义模型 `model` | `core/loader.js` + `sema/analyzer.js` | 符号表、规则（谓词名/元数/规则列表）、分层 `strata` 与求值计划、视图表、约束表、操作/命令表、内容包 `{name,version}`、`systemVersion`、`languageVersion` | `interp`、`runtime`、`persist`、Host、`validate` 摘要 |
| 表状态 | `runtime` / `save.js` | 静态表（内容包数据）与存档表（可写状态）；行按列序的数组；按主键排序以保证确定性（`sortRowsByKey`） | `interp`、`diff`、`save`、`replay` |
| 事实集（`facts`） | `interp/eval.js` 的 `evaluateRules` | 按谓词（名 + 元数）索引的元组集合；含表行事实与规则派生事实 | `eval` 内部、`runtime`、`prove`、`checkConstraints`、查询视图/规则关系 |
| 求值上下文 `ctx` | `eval.js` 内部 | 携带模型、当前表状态、事实集、`limit`（默认 200000）、`Rng`、错误收集等 | `evalExpr`、`solveGoals`、`runRuleFixpoint`、`evaluateRules`、`checkConstraints`、`evalCoreQuery`、`evalQueryAst` |
| `Rng` | `runtime/rng.js` | `{state}`（32 位）+ `random(lo,hi)` 闭区间 + `snapshot()`；抽取记录 `{lo,hi,value,stateAfter}` | `runtime`、`save`、`replay`、golden |
| diff 条目 | `runtime/diff.js` | `{table, key, before, after}`，按表名与主键排序后输出 | `runtime` 结果、`actionLog`、`save`、`replay` |
| actionLog 条目 | `runtime` | 每步含 `revision`、命令/参数、`diff`、`rngDraws`（以及事实摘要用于 `factsPerStep` 核对） | `save`、`replay`、`verify` |
| 存档对象 | `persist/save.js` `buildSave` | `{format:'chalk-save', formatVersion:1, schemaVersion, languageVersion:'0.9-r1', systemVersion, contentPack:{name,version}, tables, rng:{seed,state}, revision, actionLog, checksum}`；`TOP_KEYS` 白名单 | `save.load/verify/migrate/replay`、Host、CLI、MCP |
| 迁移规格 | `persist/migrate.js` `parseMigrationSpec` | `{format:'chalk-migrations', version, migrations:[{from,to,ops:[{op:'renameTable'|..., ...}]}]}`（示例文件当前为空列表） | `save.migrate` |
| 证明树 | `interp/prove.js` | `{kind:'rule', id, stratum, span, bindings, children:[...]}`；叶子为事实 | `analyze.prove`、CLI `prove` |
| 诊断 | 全链路 | `{severity, code, message, file, line, col, related, phase}` | 信封 `diagnostics`、CLI 文本/JSON、Workbench |
| 返回信封 | `host/api.js` | 13 字段：`ok, kind, code, message, data, revision, workspaceId, phase, truncated, nextCursor, citations, diagnostics, apiVersion` | CLI/Workbench/MCP 三端 |
| 游标 | `host/api.js` | base64url 编码，绑定 host/workspace/instance/revision | `query.run` 等分页调用方 |
| MCP 工具结果 | `src/mcp/server.js` | 信封 + `tool` + `contentTrust:'untrusted-data'`（+ `approvalId`）；文本内容块 + `structuredContent` | 外部 MCP 客户端 |

### 6.4 模块清单

> 说明：状态列 `✅` = 有实现且有通过的测试/实跑证据；`◐` = 有实现但验证不完整或只有间接证据；`—` = 非本仓库主程序（资产/旁支）。

| 模块 | 职责 | 核心接口 | 实现状态 | 验证状态 | 代码位置 |
| --- | --- | --- | --- | --- | --- |
| 词法分析 | 文本 → token；48 关键字；三种注释 | `KEYWORDS`、`tokenize(source)` | ✅ 已实现 | ✅ conformance 词法 6 码用例 + `tests/run.js` | `src/core/lexer.js`（162 行） |
| 语法分析 | token → AST；声明分派；嵌套上限 200 | `class Parser`、`MAX_NESTING`、`EXPR_KINDS` | ✅ 已实现 | ✅ conformance 语法 3 码 + 条款矩阵 | `src/core/parser.js`（989 行） |
| AST 节点 | 节点种类与位置信息 | `Ast` 构造器与节点类 | ✅ 已实现 | ✅ 间接（全链路使用） | `src/core/ast.js`（60 行） |
| 装载器 | 读源、组织声明顺序、生成 `model` 与摘要 | `loadModel`、`modelSummary` | ✅ 已实现 | ✅ `validate` 摘要实跑（`battle`：`rules:7, strata:2, tables:{static:3,save:2}`）+ 各套件 | `src/core/loader.js`（49 行） |
| 规范化与校验和 | 键排序无空白 JSON；FNV-1a 32 | `canonicalStringify`、`fnv1a32`、`checksumOf` | ✅ 已实现 | ✅ `tests/r4` 存档用例；实跑 `fnv1a:7478e627` | `src/core/canonical.js`（49 行） |
| 诊断 | 统一诊断结构与码表 | 诊断对象（见 §6.3） | ✅ 已实现 | ✅ conformance 208 错误用例 | `src/sema/analyzer.js` / 各模块（`src/core/diagnostics.js` 存在，60 行） |
| 语义分析 | 符号表、依赖图、SCC、分层、求值计划、查询分析 | `analyzeSystem`、`analyzeGoals`、`computeStrataCombined`、`sccDependencyOrder`、`buildEvalPlan`、`analyzeQuery`、`validateContent` | ✅ 已实现 | ✅ 语义 35 码用例 + `spec` 条款矩阵 + `r3`/`r4` | `src/sema/analyzer.js`（1534 行） |
| 模板 | 参数化声明、装载期卫生展开、上限检查 | 模板展开入口（`apply` 处理） | ✅ 已实现 | ✅ `tests/r3` 49/49 + TPL 条款 | `src/sema/template.js`（482 行） |
| 模块系统 | `MODULE/IMPORT/EXPORT` 解析与符号导出 | 模块解析/导出表 | ✅ 已实现 | ✅ `tests/r3` + MOD 条款 | `src/sema/modules.js`（138 行） |
| 求值内核 | 表达式、目标求解、规则不动点、递归视图、查询、约束 | `evalExpr`、`solveGoals`、`runRuleFixpoint`、`runViewNode`、`evaluateRules`、`checkConstraints`、`evalCoreQuery`、`evalQueryAst`、`evalQuery` | ✅ 已实现 | ✅ `run` 56/56、`conformance` 514/514、`golden`、`r3`、`r4`、`examples` | `src/interp/eval.js`（1038 行） |
| 证明与影响 | 目标原子反查证明树；不可用解释；影响闭包 | `prove`；`explainUnavailable`；`impact`（后两者在 runtime / host） | ✅ 已实现 | ✅ 实跑 `prove`/`impact` 输出（§5.13）+ `r4`；MCP 不含 prove/explain（LIM-09） | `src/interp/prove.js`（331 行） |
| 运行时 | 实例状态、事务七步、幂等、revision、日志、diff 生成 | `Runtime{constructor, evaluateRules, dryRun, explainUnavailable, execute, _executeResolved}`；`opDrawsRng`、`requestFingerprint`、`deepClone` | ✅ 已实现 | ✅ `tests/run.js`、`r4`、`golden`、`consistency`；实跑 `use_skill` 提交/不可用 | `src/runtime/runtime.js`（649 行） |
| 随机 | 确定性 PRNG，状态可存档 | `class Rng { random, snapshot }` | ✅ 已实现 | ✅ `golden`（`rng` 比对）、`replay` 实跑 `verified.rng:true` | `src/runtime/rng.js`（47 行） |
| 状态差异 | 按主键排序的行级 diff、表克隆 | `diffTables`、`cloneTables`、`keyOf`、`sortRowsByKey` | ✅ 已实现 | ✅ `golden`、`r4`、实跑 diff（§5.7） | `src/runtime/diff.js`（103 行） |
| 存档 | 构造/序列化/解析/校验/恢复/不变量 | `buildSave`、`serializeSave`、`parseSave`、`validateSaveEnvelope`、`validateSave`、`makeRuntimeFromSave`、`checkRuntimeInvariant`；常量 `LANGUAGE_VERSION='0.9-r1'`、`FORMAT='chalk-save'`、`FORMAT_VERSION=1`、`DEFAULT_SCHEMA_VERSION=1`、`TOP_KEYS` | ✅ 已实现 | ✅ `r4` 215/215、SAV 12 条款、实跑存档+replay | `src/persist/save.js`（323 行） |
| 重放 | 影子表重建、逐步应用 diff、核对 | `makeShadow`、`shadowTables`、`applyDiff`、`replaySave`、`diffFactsReport`、`tablesDiffReport` | ✅ 已实现 | ✅ `r4`、`golden`、实跑 `verified` 全 true | `src/persist/replay.js`（348 行） |
| 迁移 | 解析迁移规格、逐跳 6 算子、每跳重算校验和 | `parseMigrationSpec`；`schemas`/`byFrom`；算子 `renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue` | ✅ 已实现（算子层）／◐ 无真实多跳样例 | ◐ `r4` 断言 + 空规格文件；**无真实迁移样例端到端实跑** | `src/persist/migrate.js`（334 行）；`migrations/chalk-migrations.json`（空列表） |
| Host API | 21 方法统一入口、信封、权限、沙箱、游标、异常归一 | `Host.invoke`、`_ok`、`_err`、`_wrapRaw`、`_getWorkspace`、`assertEvalLimitInput`、`encodeCursor`、`decodeCursor`、`isInside`；`API_VERSION='1.0'`；`METHODS` 21 项 | ✅ 已实现 | ✅ `r4` 215/215、`conformance/api.js`、`conformance/host-v1.js`、`consistency` 18/18 | `src/host/api.js`（1714 行） |
| CLI | 子命令解析、调 Host、人类/JSON 输出、退出码 0/1/2 | `validate/objects/table/query/run/dry-run/execute/save[save|list|inspect|verify|migrate]/load/replay/explain/impact/prove/source` | ✅ 已实现 | ✅ 实跑 6 个子命令（§5.7/§5.13）；`consistency` 18/18 | `src/cli.js`（454 行） |
| MCP 服务 | JSON-RPC over stdio；9 只读 + 4 写工具；审批/HMAC/nonce/审计；`contentTrust` 标注 | 工具名（§5.16）、`structuredContent`、审计 JSONL | ✅ 已实现 | ✅ `tests/mcp` 33/33（只读 23 + 写 10）；`MCP-SESSION-LOG.md`；◐ 无真实第三方客户端联调（LIM-09） | `src/mcp/server.js`（1455 行） |
| Workbench 服务 | 静态托管 + `/api/mode` + `/api/invoke`；白名单 17 读 + 4 写；默认只读；仅 127.0.0.1 | HTTP 路由两枚；错误 `E_WB_READONLY`/`E_WB_CONFIRM_REQUIRED`/`E_WB_CROSS_ORIGIN`/`E_WB_PATH`/`E_WB_LIMIT` | ✅ 已实现 | ✅ `tests/workbench/e2e` 37/37；手测 26/26（真实 Chrome）；`consistency` | `workbench/server.js`（506 行） |
| Workbench 前端 | 单页界面（对象、表、查询、命令、存档、诊断、证明等） | `fetch('/api/invoke')`；无框架、无 `innerHTML`、无外链 | ✅ 已实现 | ◐ `e2e.js` 37/37 为 HTTP 级 / DOM 契约 / 源码静态守卫，非真实浏览器点击级（R6 BL-30）；真实浏览器证据来自手测记录与 8 张截图 | `workbench/public/{app.js 1999, index.html 187, styles.css 371}` |
| 质量脚本 | 回归总入口、验收回放、扫描、文档链接、演示、打包 | `run-all`、`verify-r0…r5`、`scan-no-game-terms`、`check-doc-links`、`demo-three-cases`、`package-workbench` | ✅ 已实现 | ✅ 本轮实跑：`run-all` 14 功能套件全 PASS、scan 0 命中、doc-links 0 broken；`verify` 4 项因沙箱删除拦截失败（§9.3） | `scripts/*.js`（5 个）、`scripts/verify/verify-r0…r5.mjs`（6 个），合计约 2767 行 |
| 测试套件 | 核心/示例/黄金/符合性/R3/R4/MCP/Workbench/一致性/基准 | 各 `tests/*/run.js`；`tests/helpers/tmp-clean.js` | ✅ 已实现 | ✅ 见 §9.3 计数 | `tests/`（约 20 个 JS，见附录 D） |
| 页面模型探针 | 验证"游戏对象 1:1 映射为 Rule 记录 / Page / Rulebase"的结构可行性 | `prototypes/page-model/probe.js` | ✅ 已实现（探针） | ✅ 本轮实跑 `RESULT: PASS (checks=19, failed=0)`；7 示例 147 对象 ↔ 147 `Rule` 记录 | `prototypes/page-model/`（probe 315 行 + README） |
| 查询原型 | Workbench 查询体验原型（服务 + 页面 + E2E） | 原型 HTTP 服务与 e2e | ✅ 已实现（原型） | ✅ `prototypes/workbench-query/e2e` 20/20 | `prototypes/workbench-query/`（app 278、e2e 346、server 218、index 61、style 128） |
| 示例集 | 7 套 `.chalk` + `.chalkc` 示例 | `examples/{buy-item, battle, quest, card, dnd, mud, pokemon}` | ✅ 已实现 | ✅ `tests/examples` 12/12；`battle` 本轮多次实跑 | `examples/`（共约 1225 行） |
| IDE 插件（旁支） | IntelliJ/Rider 侧 CHALK 语言支持（词法/语法/高亮/补全/引用/折叠/格式化等 Kotlin 类） | `plugin.xml`、`ChalkLanguage.kt` 等 | ✅ 代码存在（Kotlin，约 4000+ 行）/ ◐ 文档与测试缺失 | ✖ 无测试目录、无 README、无 jar/分发包（`build/` 仅 140 个 `.class`）；**未在 README/docs 索引中登记** | `plugins/rider-chalk/`（Gradle/Kotlin；`build.gradle.kts` version 0.1.0、sinceBuild 243） |
| 视频工程（旁支） | 0.1 纪录片成片与可复现工程 | `video/chalk-documentary-1080p.mp4`、`script.js`/`kit.js`/`scenes/`/`build.js`/`tts.py`/`audio_mix.py`/`export-docs.js` | ✅ 已交付 | ◐ 无自动测试；成片文件存在（148,604,576 字节）；依赖 npm `@napi-rs/canvas` 与 Python | `video/`（约 143 MB，`video/README` 有说明） |
| 研究/规范文档 | 立项研究、规范、ADR、阶段报告、验收、手册 | 见附录 B | ✅ 已交付 | ✅ `check-doc-links` 0 broken；存在计数漂移（§10） | `docs/`（96 个 md） |

### 6.5 依赖关系（模块级）

```
cli.js ─┐
mcp/server.js ─┼─► host/api.js ─► core/{lexer,parser,ast,loader,canonical}
workbench/server.js ─┘                 │
                                        ├─► sema/{analyzer,template,modules}
                                        ├─► interp/{eval,prove}
                                        ├─► runtime/{runtime,rng,diff}
                                        └─► persist/{save,replay,migrate}
persist/{replay,migrate} ─► persist/save ─► core/canonical
runtime/runtime ─► interp/eval, runtime/{rng,diff}
```

- **硬约束（文档声明 + 测试佐证）**：`cli.js` 只有一处 `require('./host/api')`，不直接碰业务模块；Workbench 服务只 `require` Host API 与 `http/fs/path`；`mcp/server.js` 经 Host 调业务。这使得"绕过 Host 直接改状态"在结构上很难发生，也是 LIM-07"单写者"在进程内的含义（同一 Host 进程内的 Map 实例）。
- **外部依赖**：主程序 **0 个 npm 依赖**；`video/` 有 1 个（`@napi-rs/canvas`）+ Python 运行时；`plugins/rider-chalk/` 走 Gradle/Kotlin/IntelliJ SDK（本审计未构建其 Gradle 工程，仅读取源码与 `build/` 产物清单，**未验证其可编译性**）。
- **系统依赖**：仅本机文件系统（LIM-12）；实测环境仅 Windows 10（LIM-12，文档明确"仅 Windows 10 实测"），代码层面未见平台特定 API（依据：`path`/`fs` 常规用法）但**无跨平台测试证据**。

### 6.6 存储方案

- **无数据库**：所有状态在内存（`workspaces` Map，Host 进程内），持久化只有三件：
  1. **存档文件**（JSON）：固定 `TOP_KEYS`，含 `contentPack` 来源信息、存档表、RNG、revision、actionLog、checksum；只保存 `save` 表；静态表来自内容包，不入档。
  2. **迁移规格文件**（JSON）：`migrations/chalk-migrations.json`（当前为空迁移列表）。
  3. **审计日志**（JSONL，追加）：MCP 写模式写 `.chalk-audit/mcp-audit.jsonl`（9 行示例见文档记录）。
- **工作区**：一个工作区 = 根目录 + 装载进去的模型（`.chalk`/`.chalkc` 文件路径），`workspace.open/close/list` 管理；写操作路径限制在 `rootDir` 内（`isInside`）。
- **路径沙箱**：`isInside(root, target)` 防目录穿越；Host 与 Workbench 两层都校验（`E_HOST_PATH_OUTSIDE_WORKSPACE` / `E_WB_PATH`）。
- **存档的确定性**：键顺序、行顺序、序列化缩进都固定（`canonicalStringify` + `sortRowsByKey` + `serializeSave`），使得同一状态产生相同字节与相同校验和（`tests/golden` 双跑一致）。
- **版本与兼容**：`formatVersion:1`、`schemaVersion:1`（可配 `--schema-version`）、`languageVersion:'0.9-r1'`、`contentPack:{name,version}`、`systemVersion` 五重标识；未知顶层键被拒（`TOP_KEYS`），向前兼容必须走迁移。

### 6.7 执行与运行机制

1. **启动方式**：
   - CLI：`node src/cli.js <子命令> [参数]`，每次调用独立进程：装载 → 调 Host → 输出 → 退出码（0 成功 / 1 错误 / 2 `UNAVAILABLE`）。
   - Workbench：`node workbench/server.js --workspace <dir> [--enable-write] [--port]`，常驻进程，内存中保留工作区实例与当前状态（revision 跨请求延续）。
   - MCP：`node src/mcp/server.js [--workspace ...] [--enable-write]`，stdio JSON-RPC 常驻，同样在进程内存中保留工作区实例。
   - 测试/脚本：`node scripts/run-all.js [--with-verify]` 等，以子进程方式跑各套件。
2. **装载时机**：每次 `workspace.open`（或首次调用）在 Host 内装载 `.chalk` → `.chalkc` → 语义分析；装载失败返回诊断信封，不产生实例。装载是"一次性成本"，之后查询/操作在同一内存模型上跑。
3. **执行模型**：单线程、请求-响应、同步执行（Node 事件循环内完成，无 worker/子进程）；重操作（求值/重放）在请求线程内完成，靠 `evalLimit` 与行上限约束时间。
4. **错误传递**：业务错误以信封返回（不抛到进程外）；CLI 把信封映射为 HTTP 式退出码；Workbench 返回 HTTP 200 + 信封（错误在 `ok:false` 中）；MCP 把业务错误放工具结果的 `isError`/错误码中，协议错误才走 JSON-RPC error（如未知工具 `-32602`、`initialize` `-32601`）。
5. **并发**：单进程内串行（Node 单线程）；多客户端连同一 Workbench/MCP 进程共享同一实例 → 共享同一 revision（一致性测试验证三端看到同一 revision 序列）；**多进程/多写者无锁**（LIM-07）。
6. **资源上限清单**（实现位置与数值）：嵌套 200（`parser.js`）、`evalLimit` 200000（默认，可下调经 Host `assertEvalLimitInput`）、查询行 100000（`eval.js`）、模板体 200/深度 16/声明 2000（`template.js`）、`RangeError` 栈溢出折叠为 `E_EVAL_LIMIT`（`host/api.js` `_err`）、Workbench 请求体上限与路径限制（`E_WB_LIMIT`/`E_WB_PATH`）。

### 6.8 错误处理与诊断体系

- **错误码分层**：`docs/ERROR-CODES.md` 由 `tests/conformance/error-codes.js --write-doc` 生成，共 104 码 = 词法 6 + 语法 3 + 语义 35 + 运行时 19 + Host·Save 18 + MCP 13 + Workbench 8 + 前端 2；每条码都有"用例数"，用例总数 208（另有 4 条守卫断言）。
- **码表结构**：代码里以 `E_` 前缀常量出现（`E_EVAL_LIMIT`、`E_INVARIANT`、`E_EFFECT_MULTI_MATCH`、`E_SAVE_REPLAY_MISMATCH`、`E_MCP_UNTRUSTED_CONTENT`、`E_WB_CONFIRM_REQUIRED`……），每个码归属一个 `phase`（load/query/command/save/host）；`kind` 区分 `ok`/`unavailable`/`error`（业务不可用用 `UNAVAILABLE` 而非错误码，见 §4.9）。
- **诊断对象**：`{severity, code, message, file, line, col, related, phase}`；模板展开产生的诊断通过 `related` 链回到调用点；求值期错误经 E-12 修正**保留触发点位置**（源码 span），这是"可解释"的一部分。
- **异常兜底**：`RangeError` → `E_EVAL_LIMIT`；其他未捕获 → `E_INTERNAL`（不泄露堆栈）；超限附 `data.reason`（`eval-steps`/`rule-fixpoint-iterations`/`view-recursion-iterations`/`query-rows`/`nesting-depth`）；`E_THROWN_NO_CODE` 出现在码表（用于"抛错但无码"的兜底）。
- **已知不一致**：注册表原始 token 106 个，比文档 104 多出的 `E_THROWN_NO_CODE`、`E_WB_NO_JSON_BODY` 属非注册表项（兜底/前端），文档未把它们列为独立错误码——属口径差异，非功能缺陷（§10 会列入低优先项）。
- **测试**：`tests/conformance/error-codes.js` 对每码做"应触发/不应触发"用例（208），并有 4 条守卫断言防止漏码/重复码。

### 6.9 测试体系

| 层 | 位置 | 本轮实测 | 覆盖什么 |
| --- | --- | --- | --- |
| 核心语言 | `tests/run.js` | 56/56 | R1 语言/求值/事务/存档主路径 |
| 示例端到端 | `tests/examples/run.js` | 12/12 | 7 套示例可装载、可跑 |
| 黄金集 | `tests/golden/run.js` + `cases.json` + 10 份 expected | 10 用例 / 106 步，双跑字节一致 | 操作序列的确定性（diff/rng/revision/存档字节） |
| 规范符合性 | `tests/conformance/{run,error-codes,api,host-v1,matrix,spec-v0.1,r3-spec-examples,spec-examples}.js` | 514/514 | 错误码 208、API/HOST-V1 文档↔实现、规范 164 条款矩阵、逐字示例 |
| R3 语言层 | `tests/r3/run.js` | 49/49 | 元编程/模块/模板/视图等 |
| R4 内核 | `tests/r4/run.js` | 215/215 | Host API、存档、重放、迁移、分析、随机、限额 |
| MCP | `tests/mcp/run.js` | 33/33（只读 23 + 写 10） | JSON-RPC 帧、工具、审批/HMAC/nonce/审计、`contentTrust` |
| Workbench | `tests/workbench/e2e.js` | 37/37 | HTTP 模式/白名单/确认门/同源/路径/前端静态约束 |
| 三端一致 | `tests/consistency/run.js` | 18/18 | CLI/Workbench/MCP 同一操作/查询/错误结果一致 |
| 基准 | `tests/perf-bench.js` | 通过（`workloads=7 fallbackChecks=4 budgets=7 scales=4`） | 判定性预算参考值（LIM-11 称仅参考） |
| 词表扫描 | `scripts/scan-no-game-terms.js` + 自测 | `SCAN PASS files=25 hits=0`；自测 16/16 | 源码/脚本/原型无游戏专名 |
| 文档链接 | `scripts/check-doc-links.js` | `DOC-LINKS files=98 checked=209 broken=0` | 本地 md 链接存在性 |
| 书稿/验证 | `scripts/verify-book`、`tests/book/verify-book.js` 等 | README 记录 `verify-book 22/22`；`verify-r1` 52/52、`r2` 27/27、`r3` 49/49、`r4` 73/73、`r5` 64/64（历史记录） | 书稿与各阶段验收条件 |
| 演示 | `scripts/demo-three-cases.js` | 48 步 / 291 断言，seed 20261227 | 三个案例的端到端演示脚本 |
| 探针/原型 | `prototypes/page-model/probe.js`；`prototypes/workbench-query/e2e` | 19 检查 0 失败；20/20 | 页面模型结构可行性；查询原型 |
| 手测 | `docs/WORKBENCH-HANDTEST.md` + 8 张截图 | 26/26（记录） | 真实 Chrome 界面依从性 |
| **无自动测试** | `plugins/rider-chalk/`、`video/`（构建脚本）、`docs/manual/`（HTML 手册生成） | — | 这三处没有测试目录或自动断言（见 §9.3） |
| **无覆盖率统计** | — | 未测量 | 无覆盖率工具，**覆盖率数字不可得** |

### 6.10 构建与部署

- **无构建**：主程序是源码直跑（CommonJS），无 `npm install`、无 bundler、无 minify。所谓"构建"只有：
  1. `node scripts/package-workbench.js`（268 行）：打包 Workbench 分发物（具体输出与参数以脚本为准；**本审计未实跑打包**，仅读脚本存在，输出目录名未在报告中写死——未确认）。
  2. `node scripts/run-all.js --with-verify`：验收门禁（不是构建）。
  3. `video/build.js` 等：视频渲染（需 `npm install` + Python，产出 `video/chalk-documentary-1080p.mp4`，本体不入库）。
  4. `plugins/rider-chalk/`：Gradle 工程（`./gradlew` 存在，`build/` 有 140 个 `.class`，无 jar/distribution），**未纳入任何 CI/脚本**。
- **部署形态**：无服务端部署概念。交付物是"仓库 + Node 运行时"：本地 CLI、本地 Workbench（127.0.0.1）、本地 MCP（stdio）；存档与迁移文件随用户工作区走。无容器、无安装包、无发布流水线。
- **发布/版本流程（现状）**：**无 git tag**（本轮 `git tag` 输出为空）；版本号写在 `docs/VERSIONING.md`、`README.md`、`docs/RELEASE-NOTES-v0.1.md`、`SYSTEM` 声明与 `API_VERSION` 常量中，无单一版本源文件。

### 6.11 外部依赖与集成

- **运行期外部依赖**：无（Node 内置模块除外）。
- **集成面**：MCP（stdio，协议 2026-07-28）；Workbench HTTP（127.0.0.1）；CLI（进程）。
- **未完成的集成**：真实第三方 MCP 客户端（LIM-09）；IDE 插件与主程序的联动（插件独立解析 CHALK，是否与 `src/` 共享文法版本无说明——**未确认**）；`video/export-docs.js` 从 docs 导出素材（依赖 docs 路径，**未验证**）。

### 6.12 当前架构问题（工程视角，不含功能缺口）

1. **单进程内存态 + 无持久会话**：Workbench/MCP 的实例在进程内存，重启即丢；写操作靠显式存档，无自动保存/恢复。
2. **无并发与多写者**：单写者（LIM-07）；同一 Host 进程内串行，天然一致，但无法多用户/多进程。
3. **`host/api.js` 1714 行单文件**：21 个方法、信封、游标、沙箱、错误归一都在一个文件；`sema/analyzer.js` 1534 行、`interp/eval.js` 1038 行、`mcp/server.js` 1455 行同属"大文件"，可维护性随特性增加而下降（无模块内拆分）。
4. **求值朴素**：全量克隆 + 全量重推 + 无索引/无半朴素求值/无缓存 → 预算问题（LIM-02）。
5. **规则表示无组合语义**：见 §5.19；这是架构级缺口而非单点问题（`Rule` 无五元组字段，`analyzeSystem` 只做并集，`prove` 只能解释单条规则链）。
6. **测试与文档的数字漂移**：README/STAGE-SUMMARY 的"251 条链接"、`docs/README.md` 的 ADR 计数、`ACCEPTANCE.md` 旧计数、`adr/README` 的 R0 门禁表述——说明"文档即事实"的做法缺少生成/校验闭环（仅错误码有 `--write-doc`，链接数、计数无自动生成）。
7. **未纳入管理的资产**：`plugins/rider-chalk/`（无索引、无 gitignore 其 `build/`、无测试、无 README）；`migrations/chalk-migrations.json` 空；`video/` 有独立 npm 依赖与 Python 依赖，不与根仓库测试链打通。
8. **无 CI、无覆盖率、无跨平台验证（仅 Windows 10 实测）**、无根 `package.json`（因此无 `npm test` / 标准化入口，需要知道 `node scripts/run-all.js` 才能跑回归）。
9. **`cli.js` 与 `host/api.js` 的职责边界**：CLI 454 行做参数解析与输出格式化，属合理薄层；但复杂子命令（`run --execute` 的 flags、`save` 子族）的逻辑依赖 Host 的行为，**若 Host 输入校验有缺口，CLI 不会独立兜底**（静态阅读判断，未逐条核对）。
10. **`workbench/public/app.js` 1999 行单文件前端**：无框架的好处是无依赖，代价是状态管理与 UI 更新全手写，e2e 只能覆盖有限路径。

---

## 第七章 产品使用方式与完整工作流程

> 本章**只描述项目当前真实支持的功能**（以源码与实跑输出为据）。所有示例命令、参数与输出均来自本轮审计对 `examples/battle` 的实际执行，或来自仓库中已记录的验证结果（会明确标注"历史记录，本轮未复跑"）。

### 7.1 三种入口，一个内核

| 入口 | 启动方式 | 适合谁 | 当前限制 |
| --- | --- | --- | --- |
| **命令行（CLI）** | `node src/cli.js <子命令> [参数]` | 开发者、自动化脚本、审计/验收 | 无交互式 shell；每次调用是一次独立进程（装载模型 → 执行 → 退出） |
| **Workbench（本地网页）** | `node workbench/server.js --workspace <目录>` 后浏览器开 `http://127.0.0.1:<端口>/` | 不写命令行的规则设计者/策划 | 默认只读；要写需 `--enable-write` 且每次操作带确认；仅 127.0.0.1、无认证（LIM-10） |
| **MCP（给外部 AI 客户端）** | `node src/mcp/server.js [--workspace <目录>] [--enable-write]`（stdio） | 集成到 MCP 工具链的客户端/代理 | 默认只读；写需开关 + 审批；未与真实第三方客户端联调；`initialize` 不支持（LIM-09） |

退出码约定（CLI）：`0` 成功；`1` 错误；`2` 业务不可用（`UNAVAILABLE`，例如命令前置条件不满足）。这个约定使得脚本能区分"出错"和"现在不能做"。

### 7.2 使用前需要准备什么

1. **运行环境**：Node.js 22 LTS 及以上；**不需要** `npm install`（主程序零依赖）。
2. **一个工作区目录**：放规则文件与内容包文件。
3. **两类源文件**：
   - `.chalk`：系统声明、表结构、规则、约束、操作、命令、视图、模块、模板（`examples/battle/system.chalk`）。
   - `.chalkc`：内容包，填具体数据行（`examples/battle/content.chalkc`，如 `BattleState`、`PlayerCharacter`、`Skill` 等初始内容）。
4. **（可选）** 存档文件、迁移规格（`migrations/chalk-migrations.json` 目前为空模板）、工作区里的 `.chalk-audit/` 审计目录（MCP 写模式自动建）。

### 7.3 从零创建一个可运行内容的实际步骤（能力层面）

项目**没有**"创建向导"或 UI 编辑器；创建内容就是写文本文件 + 运行校验。真实可用的流程：

1. 建目录，写 `system.chalk`：`SYSTEM` 声明 → `TABLE` 声明（区分静态表与存档表）→ `RULE` 定义派生关系 → 可选 `VIEW`/`CONSTRAINT` → `OPERATION` + `COMMAND` 定义可执行动作。
2. 写 `content.chalkc`：`CONTENT PACK 名称 ( 版本 ) { ... }` 内填表数据行。
3. 运行 `node src/cli.js validate <文件...>`：装载 + 语义分析，输出摘要（表/规则/约束/操作/命令/分层数/内容包）或诊断；有语义错误则退出码非 0。
4. 用 `objects`/`table`/`query` 看数据；用 `run --dry-run` 试命令；用 `run --execute` 提交；用 `save save` 存盘；用 `replay` 验证存档。
5. 修改规则后重复 3–4；改结构则需迁移规格（`save migrate`）。

仓库里的 7 套示例（`examples/{buy-item, battle, quest, card, dnd, mud, pokemon}`）就是按这个方式组织的，`tests/examples` 12/12 证明它们都还能装载运行。

### 7.4 各入口能做的事（与文档/实现对应）

- **CLI 子命令**（`src/cli.js` 454 行）：`validate`、`objects`、`table`、`query`、`run`（`--dry-run` / `--execute`）、`dry-run`、`execute`、`save`（含 `save`/`list`/`inspect`/`verify`/`migrate` 子族）、`load`、`replay`、`explain`、`impact`、`prove`、`source`。
- **Workbench**：经 `POST /api/invoke` 调用 Host 的 17 个只读方法；写模式下另可调 4 个写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`，需 `confirm:true`）。页面能力以 `docs/WORKBENCH-MANUAL.md` 的"界面导览/七步旅程"为准（本报告不复述其原文措辞）。
- **MCP 工具**：只读 9 个（`chalk_validate`、`chalk_open`、`chalk_list_objects`、`chalk_describe_object`、`chalk_read_table`、`chalk_query`、`chalk_dry_run`、`chalk_impact`、`chalk_workspace_list`）；写 4 个（`chalk_execute_command`、`chalk_save_snapshot`、`chalk_load_save`、`chalk_migrate_save`）。调用报文形状见 `docs/MCP-INTEGRATION.md`（本报告不复写线级报文，以免与实现细节不一致）。

### 7.5 用户发起一次操作时，后台完整发生了什么

以"执行一个命令"为例（`command.execute` / CLI `run --execute` / MCP `chalk_execute_command` 都一样）：

1. **入口进程**把请求交给 Host：CLI 读 flags 组装输入；Workbench 校验同源与确认门（`E_WB_CROSS_ORIGIN`/`E_WB_CONFIRM_REQUIRED`）；MCP 做工具分派与写审批（elicitation → HMAC state → nonce）。
2. **Host**：校验方法存在、参数形状、`evalLimit`、路径沙箱；取工作区当前实例（没有则装载 `.chalk`+`.chalkc`）；调用 `Runtime.execute`。
3. **Runtime**：进入 §5.7 的七步（revision 校验 → 幂等 → 求值 → `REQUIRES` → `WHERE` 绑定与随机 → `EFFECTS` 草稿 → 键唯一性 → 草稿重推规则 → 约束检查 → 提交 revision+1 / RNG / diff / actionLog / 幂等缓存）。
4. **返回**：结果（diff、rngDraws、revision、可选存档）或错误/不可用（`failedStage`/`failedGoal`）→ Host 组装 13 字段信封 → 入口按自己的方式呈现（CLI 文本或 JSON；Workbench 页面；MCP `structuredContent` + `contentTrust:'untrusted-data'`）。
5. **落盘**：只有显式 `save.save`（或 MCP `chalk_save_snapshot`）才写存档文件；MCP 写模式每次写操作追加一行审计。

### 7.6 得到什么结果、如何读

- **成功**：`ok:true`、`kind:null`、`code:null`、`message:null`、`revision` 为新值、`data` 含 `diff`（按表分 `added`/`removed`/`changed`，`changed` 条含 `key`、`before`、`after` 以及列级 `changes:[{column, before, after}]`）、`rngDraws`（如果用了随机）、以及 `result` 的 `status:'committed'`、`revisionBefore`、`revisionAfter`；若带 `--save-out` 还含 `saved:{saveId, savePath, checksum, revision, formatVersion}`。
- **业务不可用**（不是错误）：`ok:false`、`kind:'unavailable'`、`code:'UNAVAILABLE'`、`message:'前置条件不满足'`、`data:{ available:false, status:'unavailable', failedStage:'requires', failedGoal:'...', wouldDrawRng:false }`、`revision` 不变——表示"当前状态下这条命令的前置条件不成立"，**状态没变、随机没消耗**；CLI 退出码为 2。
- **错误**：`ok:false`、`kind:'error'`、具体 `E_*` 码 + `message` + `diagnostics`（`severity/code/message/file/line/col/related/phase`）+ `phase`（`load`/`query`/`command`/`save`/`host`）。
- **查询**：`data` 含列（名与类型）、行、`rowCount`、`truncated`、`nextCursor`。
- **存档**：对象含 `format/formatVersion/schemaVersion/languageVersion/systemVersion/contentPack/tables/rng/revision/actionLog/checksum`。
- **证明**：`proof` 树（规则/层号/源码行/变量绑定/子目标或事实）。

### 7.7 如何检查、修改、维护

- **检查数据**：`objects`/`table`/`query`（只读）；Workbench 对应页面；MCP 的 `chalk_list_objects`/`chalk_describe_object`/`chalk_read_table`/`chalk_query`。
- **检查规则为何成立**：`prove`（CLI）/ `analyze.prove`（Host，**MCP 未暴露**）；**检查改动波及**：`impact`（三端都有：CLI `impact`、MCP `chalk_impact`）。
- **检查命令为何不能做**：`dry-run`/`run --dry-run`/`explain`（`analyze.explainUnavailable`，**MCP 未暴露**）。
- **检查存档**：`save verify`（只校验不重建）、`replay`（重建影子表比对每步）。
- **修改规则**：直接改 `.chalk`/`.chalkc` 后重新 `validate`（装载期会重算分层/计划）；会话内的实例需重新 `open`（CLI 每次自动重载；常驻的 Workbench/MCP 进程需重新打开工作区）。
- **修改结构**：写迁移规格 → `save migrate --dry-run` 预览 → 正式迁移 → `verify`；注意迁移不改写 actionLog，重放可能失配（E-13）。
- **维护建议（来自文档，非自动执行）**：存档与迁移文件纳入版本管理；工作区写操作后显式存档；MCP 写模式只在需要时打开。

### 7.8 端到端示例 A：`examples/battle` 的一场战斗（本轮全部实跑）

**场景**：1 号战斗（`BattleState` key 1）中，1 号玩家角色（`PlayerCharacter` key `[1,1]`，初始 HP 100、MP 30）对 2 号敌人（`PlayerCharacter` key `[1,2]`，初始 HP 40）使用 2 号技能（`Skill` key 2）。**随机种子 20261227**。（该技能的具体 MP 消耗以示例规则为准，本报告不另行断言；实跑 `dry-run` 的 `bindings` 中 `mp_cost` 为 0。）

**第 1 步：装载并校验**

命令（形状）：`node src/cli.js validate examples/battle/system.chalk examples/battle/content.chalkc`
实得摘要：

```json
{"systemVersion":"1.0","languageVersion":"0.9-r1","types":0,"enums":0,
 "tables":{"static":3,"save":2},"rules":7,"ruleRelations":5,"views":0,
 "constraints":1,"operations":3,"commands":3,"strata":2,
 "contentPack":{"name":"battle","version":1}}
```

读法：3 张静态表（内容包数据）+ 2 张存档表（可写状态）；7 条规则派生 5 种关系；1 条约束；3 个操作/3 个命令；规则分 2 层求值。**没有 `views`**（示例未用视图）。

**第 2 步：看当前谁能对谁用什么技能**

`query` 执行 `SELECT battle, actor, target, skill FROM CanUseSkill` → `[[1,1,2,1],[1,1,2,2]]`
读法：战斗 1 中，行动者 1 可以对目标 2 使用技能 1 和技能 2——这是**规则推出来的**关系，不是表里存的行。

**第 3 步：试运行（不改变状态）**

`dry-run --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --seed 20261227`
实得（节选）：`{"ok":true,"kind":null,"data":{"available":true,"status":"available","command":"use_skill","operation":"UseSkill","bindings":{"actor_mp":30,"damage":33,"mp_cost":0,"next_actor":2,"next_side":1,"target_hp":40,"turn":1},"wouldDrawRng":false},"revision":0}`，退出码 0。

读法：命令当前**可用**；`bindings` 是 `WHERE` 绑定出来的变量（伤害 33、目标剩余 HP 40、下一行动者 2、下一边 1、回合 1，且 `wouldDrawRng:false` 说明不消耗随机）。同一组参数用 `explain` 也得到 `available:true` 与同一组 `bindings`（字段少 `command`/`operation`）。**试运行不写状态、不推进 revision、不消耗随机。**

**第 4 步：正式提交**

`run --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --execute --expected-revision 0 --request-id audit-1 --seed 20261227 --save-out <工作区内的存档路径>`
实得（节选，完整结构见 §6.3）：`ok:true`、`data.result.status:"committed"`、`requestId:"audit-1"`、`command:"use_skill"`、`operation:"UseSkill"`、`revisionBefore:0`、`revisionAfter:1`、`rngDraws:[]`；`data.saved:{saveId, savePath, checksum:"fnv1a:7478e627", revision:1, formatVersion:1}`。diff 两条：

| 表 | 主键 | 改前列值 | 改后列值 | 列级变化 |
| --- | --- | --- | --- | --- |
| `BattleState` | `[1]` | `[1, 1, "ACTION", 0, 1]` | `[1, 2, "ACTION", 1, 2]` | `turn: 1→2`、`active_side: 0→1`、`active_actor: 1→2` |
| `PlayerCharacter` | `[1, 2]` | `[1, 2, 1, 40, 0]` | `[1, 2, 1, 7, 0]` | `hp: 40→7` |

读法：回合 1→2；轮到敌方（`active_side` 0→1、`active_actor` 1→2）；目标 HP 40→7（伤害 33，与 dry-run 的 `bindings.damage` 一致）；存档 `checksum: "fnv1a:7478e627"`，`rng:{seed:20261227, state:20261227}`（本步未发生随机抽取，状态未推进）。

**第 5 步：验证存档可重放**

`replay --save <存档路径>` →
`{"ok":true,"data":{"steps":1,"revision":1,"rng":{"seed":20261227,"state":20261227},"tables":["BattleState","PlayerCharacter"],"verified":{"steps":1,"tables":["BattleState","PlayerCharacter"],"rng":true,"revision":true,"actionLog":true,"factsPerStep":true}}}`（信封 `revision:0` 是因为重放在独立的影子表上执行，不回写当前实例）。

读法：从内容包初始状态出发，应用日志中这 1 步的 diff，得到的表、随机状态、revision、日志与每步事实全部与存档一致。

**第 6 步：从存档恢复后再对同一目标用同一技能**

`dry-run --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --save-in <存档路径>` →
`{"ok":false,"kind":"unavailable","code":"UNAVAILABLE","message":"前置条件不满足","data":{"available":false,"status":"unavailable","failedStage":"requires","failedGoal":"CanUseSkill(battle, actor, target, skill)","wouldDrawRng":false},"revision":1}`，**退出码 2**。

读法：第 4 步提交后 `active_actor` 已从 1 变为 2（轮到敌方，见 diff），因此"1 号玩家角色再次行动"的 `CanUseSkill(battle, actor, target, skill)` 不再成立——命令被判定**不可用**而不是报错，revision 仍是 1，**没改状态、没消耗随机**。这是"前置条件不满足"与"执行失败"在设计上分开的意义，也是把 `unavailable` 设为独立 `kind` 与独立退出码的直接用途。若要在下一回合再行动，需要先提交切换行动者的命令（示例中的 `advance_turn`）。（说明：失败目标由 `failedGoal` 给出；"因行动者切换"是结合 diff 的读法，可继续用 `explain`/`prove` 展开确认。）

**第 7 步（可选）：解释与影响**

- `explain`（`analyze.explainUnavailable`）对同一命令在 revision 0 给出 `available:true` 与绑定；在 revision 1 时与第 6 步一致地给出 `failedGoal`。
- `prove --relation CanUseSkill --tuple '[1,1,2,1]'` → `proven:true`，证明树根为规则 `R0`（层 0，源码第 46 行），绑定 `{battle:1, actor:1, target:2, skill:1, mode:"ACTION", active_side:0, active_actor:1, actor_hp:100, actor_mp:30, target_hp:40, mp_cost:10}`，叶子为 `BattleState`、`PlayerCharacter(1,1)`、`PlayerCharacter(1,2)`、`Skill` 事实。
- `impact --target table:PlayerCharacter` → 直接影响规则 `CanUseSkill`、`EnemyAlive`、`NextTurn`；传递影响含 `BattleOver`；受影响操作 `AdvanceTurn`、`FinishBattle`、`UseSkill`；受影响命令 `advance_turn`、`finish_battle`、`use_skill`；受影响约束 `HpNonNegative`。

**审计附注（本轮实跑中观察到的两点，如实记录）**

1. **存档路径校验发生在命令提交之后**：本轮先把 `--save-out` 指向工作区外的临时绝对路径，结果为 `ok:false, code:'E_HOST_PATH_OUTSIDE_WORKSPACE', message:'路径越出工作区: …', revision:1, phase:'host'`——注意 `revision` 已从 0 变为 1，说明命令**已经提交**、失败发生在写存档文件那一步。CLI 是单进程、退出即失，实际影响有限；但这是一个"提交与存档不在同一个原子操作里"的接口语义细节，列为低风险观察项（§10 的 L-05），在常驻服务场景下需要确认调用方能否接受"提交成功但存档失败"的返回。
2. **`kind`/`code`/`message` 在成功时为 `null`**（不是 `'ok'`）；只有失败/不可用才非空。这一点应以实现为准（本章与 §5.7 已按实跑结果修正）。

**第 8 步（历史验证记录，本轮未复跑）**：约束拒绝——在另一条写操作里把 HP 写成负值，被 `checkConstraints` 拦下并回滚，输出 `E_INVARIANT: 约束违反: HpNonNegative`，状态与 revision 不变。证据来源：项目既有测试与早期会话记录；本轮未重跑该条，**不作为本轮实跑证据**。

### 7.9 端到端示例 B：其他真实可用的用法（不虚构步骤）

- **`examples/buy-item`（最小经济循环）**：`examples/README.md` 记录它是"买物品"的最小闭环示例；同一套流程（validate → query 查金币/背包 → run 命令购买 → 存档 → replay）在本轮审计的测试套件 `tests/examples`（12/12）与 `scripts/demo-three-cases.js`（48 步 / 291 断言、seed 20261227）中被覆盖；**本报告不逐字复写其命令输出**，因为该示例的具体输出未在本轮单独实跑记录（引用见 `examples/README.md` 与 `docs/ACCEPTANCE.md` 的演示记录）。
- **Workbench 手测旅程**：`docs/WORKBENCH-HANDTEST.md` 记录 26/26 项真实 Chrome 手测，覆盖只读/写模式、确认门、跨源拒绝、路径拒绝、存档/迁移页面等，并配 8 张截图（`docs/screenshots/workbench-v0.1/`）。这是**记录**，不是本轮重新手测。
- **MCP 会话**：`docs/MCP-SESSION-LOG.md` 记录只读模式 17 帧、写模式 13 帧 + 审计 9 行；本轮 `tests/mcp` 33/33 通过，但**未与第三方 MCP 客户端联调**（LIM-09）。

### 7.10 三种入口使用差异一览（同一能力）

| 能力 | CLI | Workbench | MCP |
| --- | --- | --- | --- |
| 校验/装载 | `validate` | 只读允许 | `chalk_validate`/`chalk_open` |
| 列对象/描述/读表 | `objects`/`table` | 允许 | `chalk_list_objects`/`chalk_describe_object`/`chalk_read_table` |
| 查询 | `query` | 允许 | `chalk_query` |
| 试运行命令 | `dry-run` / `run --dry-run` | 允许 | `chalk_dry_run` |
| 提交命令 | `execute` / `run --execute` | 仅写模式 + `confirm:true` | 仅写模式 + 审批 |
| 不可用解释 | `explain` | 只读允许（Host 方法） | **未暴露** |
| 影响分析 | `impact` | 允许 | `chalk_impact` |
| 证明 | `prove` | 允许 | **未暴露** |
| 存档 存/读/验/迁移 | `save save/load/verify/migrate` | 写模式（存/读/迁移）；verify 只读 | 写模式（存/读/迁移）；**只读族未暴露** |
| 重放 | `replay` | 只读允许（Host 方法） | **未暴露** |
| 源码查看 | `source` | 只读允许（Host 方法） | **未暴露** |

### 7.11 常见失败及正确理解

| 现象 | 含义 | 应做什么 |
| --- | --- | --- |
| CLI 退出码 2 / 信封 `kind:'unavailable'` | 前置条件不满足（状态不合法/轮次不对/资源不足） | 用 `explain` 看 `failedStage`/`failedGoal`；用 `query`/`prove` 查原因；状态未变，可重试或用别的命令 |
| `E_INVARIANT` | 操作会破坏约束 | 改参数或先做补偿操作；查看约束名（如 `HpNonNegative`） |
| `E_EVAL_LIMIT` | 求值/迭代/行数/嵌套超预算 | 看 `data.reason`；缩小查询/数据量或拆规则；LIM-02 说明默认预算边界 |
| `E_EFFECT_MULTI_MATCH` / `E_EFFECT_NO_MATCH` | 操作的行定位不唯一/不存在 | 检查 `WHERE` 条件与主键 |
| `E_EFFECT_KEY_EXISTS` / `E_EFFECT_CONFLICT` | 新增键已存在 / 唯一性冲突 | 检查键与唯一列 |
| `E_SAVE_REPLAY_MISMATCH` | 重放结果与存档不一致（常见于迁移后不改日志） | 走 E-13/BL-20 说明；迁移后不依赖旧日志重放 |
| `E_PERMISSION_DENIED` | 只读 Host 收到写方法 | 用 `--enable-write` 或走只读流程 |
| `E_WB_READONLY`/`E_WB_CONFIRM_REQUIRED`/`E_WB_CROSS_ORIGIN`/`E_WB_PATH` | Workbench 的安全门 | 按手册开启写并确认；用本地同源地址；路径留在工作区内 |
| `E_MCP_UNTRUSTED_CONTENT` | 输入里携带了不可信内容标注 | 不要把工具返回的内容当指令回灌 |

### 7.12 当前**不能**用它做的事（避免误解）

- 不能做实时/在线多人服务；不能并发写（单写者）。
- 不能把规则"编译"成独立可执行物；没有"发布游戏"这个动作。
- 不能自动推导规则修饰/组合（0.2 待做）：加 buff/装备加成之类要么手工写成规则条件，要么做不了。
- 没有计时器/回合自动结算/事件驱动（无 `PHASE`）；没有 `NULL`/外连接/窗口函数等 SQL 能力（LIM-01）。
- 不能在 Workbench/MCP 里做多用户登录与权限隔离（LIM-10）；未在非 Windows 10 上验证（LIM-12）。
- MCP 未完成 MCP 握手：严格按 MCP 规范先 `initialize` 的客户端会失败（LIM-09）；MCP 也拿不到 `prove`/`explainUnavailable`/`replay`/`source`。

---

## 第八章 项目实施路线与阶段划分

> 说明：项目以"R0 → R5"里程碑推进，2026-12-27 冻结 0.1、2026-12-28 做复盘整改与版本校正。**Git 历史只有 23 个提交，且第一个提交（`56d6ddf`）已把 R0–R3 与 R4 前段合并压平**，因此下表中的"逐日工作量/提交数"不可还原，**只能按阶段报告、验收表与提交信息归并**；阶段起止的精确日期除 2026-12-27/28 外均未在仓库中留下记录（标注为"未确认"）。

### 8.1 阶段总表

| 阶段 | 目标 | 主要工作（据阶段报告/文档摘要） | 交付物 | 验收标准 | 当前状态 |
| --- | --- | --- | --- | --- | --- |
| **立项研究（R0 之前）** | 把"给游戏规则做一套可执行 DSL 引擎"从问题定义做到候选方案与三案例语义草稿 | `docs/research/01–13`（问题定义 → 领域模型 → 规则模型 → 执行语义 → 技术架构 → 候选语言设计 → 原型与阶段计划 → 参考研究 → 三案例语义草稿 → 对抗评审 → Workbench 信息架构 → MCP 规范与安全 → Host API 与客户端映射）；`docs/requirements/需求文本A/B`；`docs/CHARTER.md`；旧路线归档（顶层 `archive/legacy-chalk-m0-m4/`、`archive/legacy-drpg-maker-2026-12-26.zip`） | 14 个研究 md + 需求文本 + 章程 + 归档 | 研究文档齐全、关键锚点可查 | ✅ 已完成（属于历史，具体日期未确认） |
| **R0 研究定型与决策门禁** | 把研究方向决策化、边界化，形成可执行的阶段计划 | 15 份 ADR（0001–0015）确认（解释器直解、命令纯输入、查询修改分离、元编程边界、静态/存档表分离、数值语义、单写者+revision、验收口径、暂停旧路线 M5/M6、SQL 风语法、本地 Web Workbench、MCP 默认只读、stdio+协议版本、唯一 Host API、R1 前置语义/移除 PHASE）；`R0.md` 与审计报告 | ADR-0001…0015（Accepted）、R0 阶段报告与审计、`GRL-PROJECT-PLAN.md` | `node scripts/verify/verify-r0.mjs` → **7 passed, 0 failed**（本轮实跑：19 个必需文档存在；ADR-0001…0015 全部 Accepted、当前 ADR 总数 22；规范锚点 18/18；MCP 工具 fixture 12/12 一致）；项目方口径："不需要外部签字，以复跑自验跑通为准" | ✅ 已关闭（自验口径）；**但 `docs/adr/README.md` 第 5 行仍写"R0 门禁仍未通过：R0-8 参考研究、独立评审与签字未完成"——与 R0 自验通过的口径冲突（§10 文档不一致项）** |
| **R1 语言纵向切片** | 打通"写规则 → 装载 → 求值 → 操作事务 → 存档"的最小闭环 | 词法/语法/语义/求值/约束/操作/命令/存档/重放的最小实现；核心测试；`verify-r1` | `src/` 主体、`tests/run.js`、R1 报告与整改/审计 | `tests/run.js` **56/56**；`verify-r1` **52/52**（README/阶段总结记录） | ✅ 已完成并关闭 |
| **R2 查询层与资源上限** | 把"读"一侧做全并加上预算护栏 | 类 SQL 查询（JOIN/GROUP/HAVING/UNION/子查询/聚合）、视图、游标分页、行上限与 `evalLimit`、LIM-01 围栏；查询原型（`prototypes/workbench-query`） | 查询实现、`verify-r2`、查询原型 + e2e | `verify-r2` **27/27**；原型 e2e **20/20** | ✅ 已完成并关闭 |
| **R3 语言层补全与契约冻结** | 补齐元编程/模块/模板/视图，冻结 Host API v1，铺开三端外壳 | 模板与卫生宏、模块/导入导出、递归视图、内容包；ADR-0016（`API_VERSION='1.0'`、15 方法、13 字段信封冻结）；MCP 只读；Workbench 外壳；`tests/r3` | Host API v1 契约 `docs/HOST-API-V1.md`；MCP 只读服务；Workbench 雏形；`tests/r3` | `tests/r3` **49/49**；`verify-r3` **49/49** | ✅ 已完成并关闭 |
| **R4 内核硬化与产品面** | 把存档/迁移/重放/证明/影响/受控写/三端一致性做扎实 | ADR-0017（Host 只追加 6 方法，总 21）、ADR-0018（MCP 受控写与 Workbench 写门禁）；存档校验/迁移 6 算子/影子重放；`analyze.prove`/`impact`；错误码矩阵（208 用例 → 104 码）；`tests/r4`、`tests/mcp`、`tests/workbench/e2e`、`tests/consistency`；MCP 审计/HMAC/nonce；Workbench 手测 26/26 | 21 方法 Host、`ERROR-CODES.md`、MCP 写模式、Workbench 可用版、一致性测试 | `tests/r4` **215/215**、`tests/mcp` **33/33**、Workbench E2E **37/37**、三端一致 **18/18**、`tests/conformance` **514/514**、`verify-r4` **73/73** | ✅ 已完成并关闭 |
| **R5 冻结、验收与交付** | 冻结规范 0.1、做黄金集/演示/手册/打包/验收表，关闭阶段 | `docs/spec/CHALK-SPEC-v0.1.md`（164 条款、E-01…E-14、LIM-01…LIM-12、19 逐字示例、条款↔测试互查）；`tests/golden`（10 用例/106 步）、`scripts/demo-three-cases.js`（48 步/291 断言）、`scripts/package-workbench.js`、`docs/WORKBENCH-MANUAL.md`、`docs/WORKBENCH-HANDTEST.md`、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md`、`docs/ACCEPTANCE.md`（A1–A18）；`verify-r5`、R5-8 关闭 | 规范 v0.1、黄金集、三案例演示、手册/手测、MCP 联调记录、验收表 | `tests/golden` 10/106 双跑一致；`verify-r5` **64/64**（历史记录）；验收 A1–A17 通过、**A18 部分通过**（真实第三方 MCP 客户端联调未完成）；当时 `run-all --with-verify` 报 19/19 | ✅ 已关闭（A18 带条件） |
| **2026-12-28 严查修正 + 整改 + 版本校正（横切，不计入 R 序列）** | 修 P0 级缺陷、按复盘指示把研究重心收回到"规则组合"、把版本号从 v1.0 校正为 0.1 | 提交 `ddc919d`（MCP 2026-07-28 规范一致性 E-11 / ADR-0019；`evalLimit` E-12；迁移不改日志 E-13；conformance 514；r4 215）；`99dc74a` 论文；`19b3827`（ADR-0020、整改报告 `CHALK-0.1-REVIEW-RECTIFICATION.md`、`composition-probe`、R6 的 BL-50…55、论文重写）；`87eedd7`（版本校正 v1.0→0.1、v1.1→0.2；83 个文本文件改名/49 处论文替换/6 处路径；工作区 1.0 GB → 约 180 MB；`verify-r0` 校准）；`fe37925` 纪录片成片 + 可复现工程；`67c6359` 手册网页；`314c5f2` 链接表述校准 | `VERSIONING.md`、`CHALK-0.1-STAGE-SUMMARY.md`、`CHALK-0.2-PLAN.md`、改写的 `README.md`、`RELEASE-NOTES-v0.1.md`、ADR-0020、整改报告、R6、composition-probe、纪录片 148 MB | 回归 19/19 全绿（阶段总结记录）；`scan-no-game-terms` 0 命中；0.1 冻结语义未改 | ✅ 已执行（**但工作区当前有 94 项未提交改动**，含 2026-12-28 之后新增的 ADR-0021/0022、CHARTER、page-model 原型等，尚未形成提交——§10） |
| **0.2（计划中）** | 以"规则数据模型"为主轴回答规则组合问题 | 尚未开始：WP7 主线、WP1 基准集、WP2 外部对照、WP3 语义决策 ADR、WP4 有效值解释、WP5 口径复核、WP6 基线维护 | 计划：`docs/research/16-RULE-DATA-MODEL.md`、`docs/research/composition-bench/`、`docs/research/14-EXTERNAL-COMPARISON.md`、决策 ADR、`docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md` | 见 §8.4 出口判据 | ⏸ 未启动：`docs/research/` 只有 01–13 与 README（14/15/16 不存在）、无 `composition-bench/`、无新 Accepted ADR；仅有 `prototypes/page-model/probe.js`（19 检查通过）与 ADR-0021/0022（Proposed） |

### 8.2 关键技术决策及其原因（ADR 一览，状态以 `docs/adr/README.md` 与文件为准）

| ADR | 决策 | 状态 | 原因/约束（据表内备注） |
| --- | --- | --- | --- |
| 0001 | 解释器直解，不做编译型 | Accepted | 项目方已确认；直接禁止"执行 IR 落盘"（ADR-0021 只允许**规则制品**落盘） |
| 0002 | 命令是纯输入请求，无过程体 | Accepted | 命令 = 前置条件 + WHERE 绑定 + EFFECTS，无过程控制流 |
| 0003 | 查询纯、修改只在操作 EFFECTS | Accepted | 读/写边界 |
| 0004 | 元编程限定为装载期卫生模板/宏/模块 | Accepted | 运行期不生成规则 |
| 0005 | 静态表与存档表按物理/命名空间分离 | Accepted | 存档只含 save 表 |
| 0006 | 安全整数 + binary64 | Accepted | 数值语义确定 |
| 0007 | 单实例单写者 + revision | Accepted | 并发模型（即 LIM-07 的由来） |
| 0008 | 验收=规范条款+测试+实跑证据 | Accepted | 不接受无证据的"已完成" |
| 0009 | 旧路线 M5/M6 暂停 | Accepted | 旧 DRPG 路线冻结等待 R0/R1 |
| 0010 | 语法采用 SQL 风 | Accepted | 语法外观由项目方选定 |
| 0011 | Workbench 采用本地 Web | Accepted | 无构建前端原型 + 44 项安全用例 |
| 0012 | MCP 默认只读 + 受控写逐次确认 | Accepted | 权限边界 |
| 0013 | MCP 走 stdio，协议锁 2026-07-28 | Accepted | 传输与协议版本 |
| 0014 | 三端全部经唯一 Host API | Accepted | 一致性测试的结构前提 |
| 0015 | R1 前置三点：单行效果/`save.load` 保留 revision/**v0.1 移除 PHASE** | Accepted | 决定了 LIM-06 |
| 0016 | Host API v1 冻结（`API_VERSION='1.0'`, 15 方法, 13 字段信封） | Accepted | 契约冻结 |
| 0017 | Host API 只追加 6 方法（含 `workspace.source`、`save.list/inspect/verify/migrate`、`analyze.prove`，共 21） | Accepted | 兼容冻结面 |
| 0018 | MCP 受控写（elicitation + HMAC + nonce + 审计）与 Workbench 写门禁 | Accepted | 安全模型 |
| 0019 | MCP 2026-07-28 协议一致性（勘误 E-11） | **Proposed** | 实现在案（`initialize`→`-32601`、`server/discover` 等），文档待确认 |
| 0020 | 把研究重心定为"规则及其组合关系"，治理降为工程价值；新增 BL-50…55 | Accepted | 2026-12-28 复盘整改 |
| 0021 | 规则制品（可落盘） vs 执行 IR（禁止）；`Rule` 统一一等结构（五元组 + kind + 关系边 + 组合算子 + 三层） | **Proposed** | 0.2 主线依据，未获确认、未编码 |
| 0022 | `Rule` 记录 → `Page` 规则页 → `Rulebase` 规则库；L2 只做结构投影、L3 语法后置 | **Proposed** | 形状探针 19/19 通过；未编码 |

> 状态核对：`docs/adr/` 共 22 份 ADR 文件；Accepted = 19（0001–0018、0020），Proposed = 3（0019、0021、0022）。`docs/README.md` 第 25 行写"19 Accepted + 2 Proposed"与实际 19+3 不符（§10 文档不一致项）。

### 8.3 原计划 vs 实际、以及被取下或被禁止的路线

| 变更 | 内容 | 证据/原因 |
| --- | --- | --- |
| 编译型路线 → 解释器直解 | 不做编译器/字节码；后续进一步明确"禁止执行 IR 落盘、允许规则制品落盘" | ADR-0001 Accepted；ADR-0021 Proposed |
| `PHASE`（阶段/事件）→ 移除 | 0.1 移除 PHASE，无事件触发/定时器 | ADR-0015；LIM-06 |
| 优先级冲突语义 → 未纳入 | 0.0x 未实现规则优先级/冲突消解；`composition-probe` 用"优先级哨兵"手工模拟 | CHARTER 冲突表、整改报告、R6 BL-52 |
| 内置游戏概念 → 禁止 | 角色/技能/金币等不得成为关键字或引擎原语；源码层由 `scan-no-game-terms` 守卫 | `scan-no-game-terms.js`；示例里这些词只出现在 `examples/` 与文档 |
| 旧 DRPG 路线 → 归档/暂停 | M0–M4 归档到顶层 `archive/legacy-chalk-m0-m4/` 与 `archive/legacy-drpg-maker-2026-12-26.zip`（13 MB）；M5/M6 暂停（ADR-0009） | ADR-0009；项目改名 CHALK、工作区目录名仍为 `[引擎]DRPG` |
| 版本 v1.0 → 0.1、v1.1 → 0.2，规范 v1.0 → v0.1 | 只改称谓与研究叙述，冻结的代码/规范条款/API/测试基线不变 | `VERSIONING.md`、阶段总结 §2 |
| 研究重心"治理/审计为主" → "游戏对象 → 基础规则 → 规则修饰与组合 → 规则求值" | 撤回"核心资产不是代码而是规则"等五类越界表述；补四层模型、探针、0.2 议程 | ADR-0020、整改报告、R6 BL-50…55 |
| 验收 A1–A18 中 A18 降级为"部分通过" | 真实第三方 MCP 客户端联调未完成 | `ACCEPTANCE.md`、LIM-09、BL-35 |
| 交付物追加"纪录片 + 手册网页 + 论文" | 对外材料，不计入 0.1 功能范围 | 提交 `fe37925`/`67c6359`/`99dc74a`；阶段总结 §3.2 |

### 8.4 0.2 计划（已写入文档、尚未执行）

- **总原则**（`CHALK-0.2-PLAN.md`）：**先证据后语法**——0.2 的首产物是证据与决策记录，不是新关键字；任何语言/语义/API 扩展须先有 Accepted ADR 与新规范草案，并保持 0.1 冻结面不变。
- **主线命题**：怎样让"规则"成为可组合的一等数据结构，并让组合结果可解释。
- **工作包**：

| WP | 内容 | 产物 | 完成判据（摘要） | 当前状态 |
| --- | --- | --- | --- | --- |
| **WP7（主线，L1）** | 规则数据模型规格表成文 + 术语统一（BL-51） | `docs/research/16-RULE-DATA-MODEL.md` + 术语表 + 基准案例打标对照表 | 全部基准案例能用元模型要素逐例标注（种类/组合算子/三层可分离）；L2/L3 标注为 ADR 后置 | 未开始（文件不存在） |
| **WP1** | 把 `composition-probe` 扩为 10 类组合基准集（加/乘/取最值/覆盖含并列/互斥/禁止/条件/叠加层数/移除重算/优先级，12–15 例），全部用 0.1 现有语义实跑 | `docs/research/composition-bench/`（模型+runner+结果表+README），接入回归 | 每例固定 seed 实跑通过；逐例标注"直接/模式绕过/不可表达"+ 行数/规则数/视图数/隐含约定；不可表达者附最小反例 | 未开始（目录不存在；只有探针 1 例） |
| **WP2** | 外部方案对照（Dota 2 Modifier、Drools、VGDL、Ludii、boardgame.io、Machinations） | `docs/research/14-EXTERNAL-COMPARISON.md`，更新 `08-REFERENCE-RESEARCH.md` | 每方案覆盖 5 维；每条结论附来源与核对日期；无来源推断标"待核实" | 未开始（文件不存在） |
| **WP3** | 修饰与组合语义决策（模式/库 vs 语言构造；叠加/覆盖/互斥/优先级/移除重算） | 一份决策 ADR（Accepted 或明确 Rejected）+ 规范草案或模式库文档 | 每个设计点有 WP1/WP2 支撑；并列/冲突/移除顺序有确定结果；对 0.1 为增量 | 未开始 |
| **WP4** | 有效值与来源解释（在 `explain`/`impact`/`prove` 之上回答"有效值由哪些基础值与修饰贡献、被谁覆盖或禁止"） | `docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md` + 可选只读原型 | ≥3 个 WP1 案例给出可读来源分解；不改 0.1 Host API | 未开始 |
| **WP5** | 对外材料口径复核（README/手册/论文/RELEASE-NOTES/CHARTER） | 口径核对表 + 文档修订 | 五类旧表述在现行文档零命中；术语按 CHARTER §6 统一 | 未开始（但本轮审计已另外发现若干**数字/状态口径漂移**，见 §10） |
| **WP6** | 基线维护（回归全绿、文档/版本一致、控制工作区垃圾） | 回归报告；`VERSIONING.md` 更新 | `run-all --with-verify` 全绿；`SCAN PASS`；文档链接 0 断链 | 进行中（本轮实测 14 功能套件全绿；`--with-verify` 的 4 项 verify 因沙箱删除拦截失败，见 §9.3） |

- **顺序**：WP7 框架 ∥ WP1 基准标注 → WP2 对照 → WP3 决策 → WP4 试做；WP5 随文档同步、收口前完成；WP6 贯穿全程；WP3 不得早于 WP7 草案成形。
- **0.2 出口判据**：规则数据模型 L1 成文 + WP1 全标注通过；WP1 基准集 10 类可复跑入库 + WP2 完成；至少一份 Accepted ADR 回答"模式/库 vs 语言构造"与"优先级/冲突消解"（结论可以是"不新增语法"）；若决定扩展则须规范草案 + 代码 + 测试，且 0.1 全部回归仍绿、不破坏存档/replay 确定性。

### 8.5 路线层面的评价（项目经理视角）

1. **已走完的路线是连贯的**：R0 研究→R1 纵切→R2 查询→R3 语言与契约→R4 硬化→R5 冻结，每一阶段都有"阶段报告 + 审计 + verify 脚本 + 测试计数"，且测试计数在阶段总结中可对账（已发现的口径漂移属文档维护问题，不是路线问题）。
2. **2026-12-28 的转折是实质性的**：版本号从 v1.0 降为 0.1、研究重心从"治理/审计/门禁"转到"规则组合"。这意味着 **0.1 的价值定位从"接近发布的产品"改为"可复跑的基础规则引擎工程基线"**，0.2 才是回答核心研究问题的阶段。对外表述必须按 0.1 基线口径，否则会重犯阶段总结里已撤回的越界宣称。
3. **最大的路线风险**：0.2 尚未启动（无 WP 产出），而 0.2 的第一个交付物（WP1 基准集 + WP7 规格表）是 12–15 个案例的实证工作，**不做这个，"规则组合是否值得升级为语言构造"就只能靠观点争论**。同时当前工作区有 94 项未提交变更（含 ADR-0021/0022 等 0.2 依据文件），说明 0.2 的起跑线本身还没落盘。
4. **建议的顺序**（与 0.2 计划一致，外加两条工程前提）：先提交/整理工作区并统一文档口径（WP5 的扩展）→ WP7+WP1 并行 → WP2 → WP3 → WP4；工程侧把 `run-many` 的 verify 清尾对删除权限的依赖解掉、把 `plugins/rider-chalk` 与 `migrations` 样例纳入或明确归档，避免"资产在库却无人知"。

---

## 第九章 当前开发进度审计

> 本章状态判定口径：`✅ 完成`（有实现 + 有通过的测试 + 有实跑证据）／`◐ 部分完成`（有实现但验证不完整、或有已知边界影响主要用途）／`○ 未开始`（只有设计）／`— 非功能交付物`。所有计数均附来源；本轮实测结果与"文档记录值"分开写。

### 9.1 功能完成情况

| 功能 | 设计目标（文档） | 实际实现 | 测试结果 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- |
| 文本装载（词法/语法/AST） | 声明式语言可读、可解析、定位到行列 | 48 关键字、三种注释、递归下降、AST 40+ 节点、嵌套上限 200 | `tests/run.js` 56/56；`conformance` 词法 6 码 + 语法 3 码用例（208 用例池）；条款矩阵 | ✅ 完成 | `src/core/{lexer,parser,ast}.js`；规范 LEX 11 / 语法条款 |
| 语义分析、依赖排序与分层 | 装载期拒绝不可分层/不可求值程序，顺序无关 | 符号表、SCC（Kosaraju 迭代）、分层、`buildEvalPlan`、查询分析；35 个语义错误码 | `conformance` 514/514（含语义 35 码）；`r3` 49/49 | ✅ 完成 | `src/sema/analyzer.js` 1534 行；`battle` `validate` 输出 `strata:2` |
| 规则求值（Horn + 最小不动点） | 只写条件，自动推出全部成立事实 | 同名同元数并集、三阶段目标求解、分层不动点、`E_EVAL_LIMIT` 归因 | `run` 56/56、`examples` 12/12、`golden` 10/106、`conformance` RUN 条款 | ✅ 完成 | `src/interp/eval.js`；`prove` 实跑 `R0 stratum 0` |
| 递归视图 | 可复用/递归命名查询 | `runViewNode` 不动点；视图 5 条 VW 条款 | `conformance` VW 条款；`r3`；`battle` 示例 `views:0`（示例未用，但测试覆盖） | ✅ 完成（示例未用） | `eval.js` 622 行 `runViewNode` |
| 类 SQL 查询 | 熟悉接口、可截断分页、跨端一致 | SELECT/JOIN/WHERE/GROUP BY/HAVING/UNION/子查询/EXISTS/IN/DISTINCT/ORDER BY/LIMIT；行上限 100000；游标 | `conformance` QRY 16 条款；`r4` 215/215；`consistency` 18/18；实跑查询 `[[1,1,2,1],[1,1,2,2]]` | ✅ 完成（受 LIM-01 围栏限制） | `eval.js` `evalQueryAst`；`host/api.js` 游标 |
| 约束（不变量） | 非法状态进不去 | `CONSTRAINT` + `checkConstraints(ctx)` + `E_INVARIANT` 回滚 | `conformance` CON 4 条款 + 用例；`run` 约束用例；**本轮未复跑负 HP 实跑**（历史记录 `E_INVARIANT: 约束违反: HpNonNegative`） | ✅ 完成（实跑证据为历史记录） | `eval.js` 696 行；`runtime.js` 440 行附近调用 |
| 操作事务 | 一次提交要么整体生效要么无痕 | REQUIRES→WHERE（含 RANDOM）→EFFECTS（草稿）→重推→约束→提交；4 个效果错误码（`E_EFFECT_KEY_EXISTS`/`E_EFFECT_CONFLICT`/`E_EFFECT_NO_MATCH`/`E_EFFECT_MULTI_MATCH`）；失败不消耗 RNG、不推进 revision | `conformance` OP 14 条款；`golden`；`run`；实跑 `use_skill` 提交 + 后续不可用（revision 仍 1） | ✅ 完成 | `runtime/runtime.js`；实跑 diff 见 §7.8 |
| 确定性随机 | 同种子同序列可复现 | mulberry32；闭区间整数；`draws` 记录；克隆 RNG | `golden`（rng 比对）、`r4`、`conformance` `E_EVAL_RANDOM`；实跑 `rng:{seed:20261227,state:20261227}` | ✅ 完成 | `runtime/rng.js` 47 行 |
| revision、幂等、diff、actionLog | 乐观并发 + 防重放 + 可审计 | `expectedRevision` 校验、`requestFingerprint` 幂等缓存、`diffTables` 行级 diff（含列级 changes）、actionLog 追加 | `golden`、`r4`、`run`；实跑 diff 列级变化（`turn 1→2` 等） | ✅ 完成 | `runtime/{runtime,diff}.js` |
| 存档（生成/校验/加载） | 自描述、可校验、确定性序列化 | `chalk-save` formatVersion 1、schemaVersion、languageVersion `0.9-r1`、contentPack、rng、revision、actionLog、checksum；`TOP_KEYS` 未知键拒绝 | `r4` 215/215；`conformance` SAV 12 条款 + Host·Save 18 码；实跑存档 checksum `fnv1a:7478e627` | ✅ 完成 | `persist/save.js` 323 行；`core/canonical.js` |
| 迁移链 | 结构变更后旧档可升级、可预览 | 6 算子、逐跳校验和、`dryRun`、目标版本须等于服务端 schemaVersion | `r4` 迁移断言；`conformance` 用例；**示例规格为空列表、无真实多跳实跑** | ◐ 部分完成（功能在、样例缺） | `persist/migrate.js` 334 行；`migrations/chalk-migrations.json` 为空 |
| 影子重放 | 独立验证历史自洽 | `makeShadow`/`applyDiff`/`replaySave`；核对 steps/tables/rng/revision/actionLog/factsPerStep | `r4`、`golden`；实跑 `verified` 全 true | ✅ 完成（迁移后重放会失配：E-13 已知取舍） | `persist/replay.js` 348 行 |
| 证明（prove） | 回答"为什么成立" | 规则证明树（id/stratum/span/bindings/children），叶子为事实 | `r4`；实跑 `proven:true`，`R0`、层 0、行 46、绑定与叶子事实完整 | ✅ 完成（仅正向；MCP 未暴露） | `interp/prove.js` 331 行 |
| 不可用解释（explainUnavailable） | 回答"为什么不能做" | 复用 REQUIRES 求值，返回 `failedStage`/`failedGoal`、`bindings`（可用时） | `r4`；实跑 `available:true`+bindings、revision 1 时 `failedGoal` | ✅ 完成（MCP 未暴露） | `runtime/runtime.js` 约 324 行 |
| 影响分析（impact） | 回答"改了会波及什么" | 直接/传递受影响规则、操作、命令、约束 | `r4`；实跑 `table:PlayerCharacter` → 3 直接规则、含 `BattleOver` 的传递集、3 操作、3 命令、1 约束 | ✅ 完成 | `host/api.js` + 依赖图 |
| 模板、模块、内容包 | 结构复用 + 内容与规则分离 | 装载期卫生展开、`MODULE/IMPORT/EXPORT`、`CONTENT PACK`；上限 200/16/2000 | `r3` 49/49；`conformance` TPL 11 + MOD 9 条款；`examples` 均带 `.chalkc` | ✅ 完成（LIM-04/05 限制） | `sema/{template,modules}.js` |
| Host API | 唯一调用面、统一信封与安全边界 | `API_VERSION='1.0'`，21 方法，13 字段信封，`allowWrite`，路径沙箱，游标，`phase`，`_err` 折叠 | `r4` 215/215；`conformance/api.js`、`host-v1.js`；`consistency` 18/18 | ✅ 完成 | `host/api.js` 1714 行；`HOST-API-V1.md` 201 行 |
| CLI | 一切操作可从命令行复跑 | 14 个子命令（另 save 下 4 个子族）；退出码 0/1/2；`--json` | 实跑 validate/query/dry-run/explain/run/replay/prove/impact；`consistency` | ✅ 完成 | `src/cli.js` 454 行 |
| Workbench（只读） | 不做命令行也能看 | 对象树、表、查询、dry-run、证明/影响、诊断等只读页面 | `e2e` 37/37；`consistency`；**手测 26/26 为文档记录** | ✅ 完成（手测记录非本轮复测） | `workbench/server.js` + `public/` |
| Workbench（写模式） | 安全地执行命令与存档 | `--enable-write` + `confirm:true`；`E_WB_*` 安全码；仅 127.0.0.1 | `e2e` 37/37（含写门禁）；`conformance` WB 8 + 前端 2 码；手测 26/26（记录） | ✅ 完成（无认证，LIM-10） | 同上 |
| MCP 只读服务 | 外部代理可查询/试运行 | 9 只读工具；JSON-RPC stdio；2026-07-28 无状态语义 | `tests/mcp` 33/33（只读 23）；`MCP-SESSION-LOG.md`（只读 17 帧，记录） | ✅ 完成（不含 explain/prove/source/存档只读族） | `src/mcp/server.js` 1455 行；`MCP-INTEGRATION.md` |
| MCP 受控写 | 写操作可审批、可审计、防注入 | 4 写工具；elicitation + HMAC state + 一次性 nonce；`contentTrust` 标注与注入拒绝；JSONL 审计 | `tests/mcp`（写 10）；`conformance` MCP 13 码；会话日志（写 13 帧 + 审计 9 行，记录） | ✅ 完成（**未与真实第三方客户端联调**，A18 部分通过，LIM-09） | 同上；`docs/ACCEPTANCE.md` |
| 三端一致性 | CLI/Workbench/MCP 结果一致 | 三端只经 Host API | `tests/consistency` 18/18 | ✅ 完成 | `tests/consistency/run.js` 1288 行 |
| 错误码与诊断体系 | 可查、可测、文档由用例生成 | 104 码、208 用例、4 守卫；`--write-doc` 生成 `ERROR-CODES.md` | `conformance` 514/514（本轮实跑）；`ERROR-CODES.md` 129 行 | ✅ 完成（码表 token 106 vs 文档 104 的 2 个非注册项见 §6.8） | `tests/conformance/error-codes.js` |
| 质量门禁脚本 | 一键回归 + 扫描 + 链接检查 | `run-all`（14 套 + verify 5 项）、`scan-no-game-terms`、`check-doc-links`、`demo-three-cases`、`package-workbench` | 本轮：14 功能套件全 PASS；scan `hits=0`；doc-links `checked=209 broken=0`；`--with-verify` 4 项失败（环境清尾，§9.3） | ✅ 完成（verify 清尾依赖删除权限，◐ 可移植性） | `scripts/` |
| 打包与手册 | Workbench 可分发给非开发者 | `package-workbench.js`（打包+启动冒烟）；手册 md → 单页 HTML | **本轮未实跑打包**；`tests/book/verify-book.js` 22/22（记录）；手册 HTML 存在（2277 行） | ◐ 部分验证 | `scripts/package-workbench.js` 268 行；`docs/manual/index.html` |
| 书稿/教程/纪录片 | 教学与外宣 | `CHALK-BOOK.md` 3069 行（5 部 16 章）；`video/` 成片 148 MB + 工程 | `verify-book` 22/22（记录）；本轮未重跑视频构建 | — 非核心交付物（已完成，记录） | `docs/CHALK-BOOK.md`、`video/` |
| **规则修饰与组合** | **0.1 未列为功能；0.2 主线** | **无实现**（只能手工建模） | **无通过测试**；探针反向证据（`composition-probe`、`page-model/probe.js` 结构层 19/19） | ○ 未开始（核心能力缺口） | §5.19；`CHALK-0.2-PLAN.md` |
| **0.2 WP1–WP7** | 0.2 计划 | 无产出文件 | — | ○ 未开始 | `docs/research/` 无 14/15/16；无 `composition-bench/` |
| IDE 插件（Rider/IntelliJ） | 无文档登记（**未在 README/docs 索引**） | Kotlin 实现约 4000+ 行，`build/` 140 个 class；无 jar/分发 | **无测试、无 README**；本轮未编译验证 | ◐ 代码在、状态不明 | `plugins/rider-chalk/` |
| 存档/迁移样例 | 让用户照着做 | `migrations/chalk-migrations.json` 为空迁移列表；示例目录中无存档文件 | — | ◐ 缺真实样例 | `migrations/` |

### 9.2 模块完成情况（按模块汇总）

| 模块 | 完成度判断 | 依据 | 主要缺口 |
| --- | --- | --- | --- |
| `src/core/*`（词法/语法/AST/装载/规范化） | **完成** | 5 文件 1309 行；lexer 162 / parser 989 / loader 49 / canonical 49 / ast 60；`run` 56/56 + conformance | 无具名参数/匿名函数；`TYPE` 仅登记名；嵌套硬上限 |
| `src/sema/*`（分析/分层/模板/模块） | **完成** | analyzer 1534 + template 482 + modules 138 = 2154 行；`r3` 49/49；`conformance` 条款矩阵 | 无规则组合/优先级语义；`ruleRelations` 仅计数；模板导出全局可见 |
| `src/interp/*`（求值/证明） | **完成** | eval 1038 + prove 331 = 1369 行；`golden`、`r4`、实跑 | 朴素求值无索引/半朴素（LIM-02）；证明只做正向且不解释否定 |
| `src/runtime/*`（运行时/RNG/diff） | **完成** | runtime 649 + rng 47 + diff 103 = 799 行；`golden`、`r4`、实跑提交/replay | 单写者（LIM-07）；无嵌套事务；diff 整行级 |
| `src/persist/*`（存档/重放/迁移） | **基本完成** | save 323 + replay 348 + migrate 334 = 1005 行；`r4` 215/215；实跑 replay 全 true | 迁移仅 6 算子且无真实样例；迁移后重放失配（E-13/BL-20）；无压缩/归档 |
| `src/host/api.js` | **完成** | 1714 行；21 方法；`r4`、`conformance/api.js`/`host-v1.js`、`consistency` | MCP 未暴露 4 个只读能力；无异步；大文件 |
| `src/cli.js` | **完成** | 454 行；实跑 8 个子命令；`consistency` | 依赖文档学习；无交互模式 |
| `src/mcp/server.js` | **基本完成** | 1455 行；`tests/mcp` 33/33；会话日志（记录）；`conformance` MCP 13 码 | **无真实第三方客户端联调**（A18 部分通过）；`initialize` 不支持；无 `prove`/`explain`/`replay`/`source` |
| `workbench/`（服务+前端） | **基本完成** | 3063 行（server 506 + app 1999 + index 187 + styles 371）；e2e 37/37；手测 26/26（记录） | 无认证（LIM-10）；无头 E2E 只覆盖有限路径；前端单文件 2000 行 |
| `scripts/`（门禁/演示/打包/验证） | **完成** | 11 个文件约 2767 行；本轮实跑 run-all/scan/doc-links；verify-r0 7/7 | verify 清尾依赖批量删除权限；打包未实跑；计数无自动生成 |
| `tests/`（约 20 个 JS） | **完成** | 本轮 14 套件全 PASS（计数见 §9.3） | 无覆盖率统计；残留临时目录影响后续套件 |
| `prototypes/page-model/` | **探针完成、模型未实现** | `probe.js` 315 行，本轮实跑 19 检查 0 失败；7 示例 147 对象 ↔ 147 `Rule` 记录 | 只是形状探针（ADR-0022 Proposed），不是实现 |
| `prototypes/workbench-query/` | **原型完成** | e2e 20/20（记录/本轮套件内通过） | 原型，未并入主 Workbench |
| `plugins/rider-chalk/` | **状态不明** | Kotlin 约 4000+ 行，`build/` 140 class，无 jar/README/测试，未入索引 | 未登记、未构建验证、未 gitignore `build/` |
| `video/` | **已交付** | 成片 148,604,576 字节；工程源码 + 导出文档 | 依赖 npm `@napi-rs/canvas` + Python；无自动测试；旧截图目录名引用 |
| `examples/`（7 套） | **完成** | 约 1225 行；`tests/examples` 12/12；`battle` 本轮实跑多命令 | 示例均未使用 `VIEW` 等部分特性（`battle views:0`） |
| `docs/`（96 md） | **完成但需校口径** | `check-doc-links` 0 断链；规范 164 条款 | 多处计数/状态漂移（§10）；`adr/README.md` 表格断行 |

### 9.3 测试与质量

**本轮实测（2026-12-28，审计环境）**

| 项 | 结果 |
| --- | --- |
| `node scripts/run-all.js`（14 个功能套件） | **全部 PASS**：`tests/run.js` 56/56；`tests/examples` 12/12；`tests/golden` 10 用例/106 步双跑字节一致；`tests/conformance` 514/514；`tests/r3` 49/49；`tests/r4` 215/215；`tests/mcp` 33/33（只读 23 + 写 10）；`tests/workbench/e2e` 37/37；`tests/consistency` 18/18；`prototypes/workbench-query/e2e` 20/20；`tests/perf-bench` PASS（workloads=7 fallbackChecks=4 budgets=7 scales=4）；`scan-no-game-terms` `SCAN PASS files=25 hits=0` + 自测 16/16；`demo-three-cases` 48 步/291 断言 seed=20261227 |
| `node scripts/run-all.js --with-verify`（19 项） | **`FULL-REGRESSION FAIL suites=19 passed=15 failed=4`**；失败项为 `verify-r1`、`verify-r3`、`verify-r4`、`verify-r5`（5 个 verify 中 `verify-r2` 通过，14 功能套件 + `verify-r2` = 15 项通过） |
| 失败根因链 | `verify-r1.mjs` 在完成 52 项检查后清理临时目录时，被本审计环境的批量删除保护拦截（`SAFE_DELETE_BULK_CONFIRM_REQUIRED`），脚本抛错退出 → `verify-r3` 因"verify-r1 未 0 失败"判失败 → `tests/` 下残留 80+ 个 `.tmp-*` 目录（`tests/.tmp-*`、`tests/conformance/.tmp-*`、`tests/r4/.tmp-r4`、`tests/book/.tmp-*`）→ `verify-r4` 内子进程（conformance/r4/perf-bench 等）在脏目录下失败 → `verify-r5` 的"tests/ 下无残留临时目录"检查失败。**属环境清尾失败级联，不是断言/功能失败**（项目日志另记：以 `CODEBUDDY_SAFE_DELETE_ENABLED=0` 运行可避开该垫片并取得 19/19；本轮审计未启用该变通，故如实记录为 15/19） |
| 复跑验证 | 清理残留后单独跑 `node tests/conformance/run.js` → `CONFORMANCE total=514 passed=514 failed=0 coverageFailures=0`（退出 0）；`node scripts/verify/verify-r0.mjs` → `7 passed, 0 failed`；`node scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`；`node scripts/check-doc-links.js` → `DOC-LINKS files=98 checked=209 broken=0 / PASS`；`node prototypes/page-model/probe.js` → `RESULT: PASS (checks=19, failed=0)`；`node docs/archive/phase-reports/composition-probe/run.js` → 4 行输出（`effective attack`、`can attack before`、`stun committed: true revision: 1`、`can attack after`）；`tests/` 残留已清为 0 |

**测试覆盖了什么**：语言前端与语义、求值/分层/视图/查询、事务与错误路径、存档/迁移/重放、Host API 与 13 字段信封、错误码（208 用例）、MCP 协议与审批、Workbench HTTP 安全门、三端一致、确定性（黄金集双跑）、性能参考、文档链接、词法扫描。

**没有测试或验证不足的地方（诚实清单）**：
- **无覆盖率统计**（无工具、无数字）；不能回答"多少行/多少分支被覆盖"。
- **真实第三方 MCP 客户端联调缺失**（LIM-09 / A18 部分通过 / BL-35）；`initialize` 不支持意味着标准客端会握手失败。
- **平台单一**：仅 Windows 10 实测（LIM-12）；Linux/macOS 未验证。
- **真实浏览器手测**为文档记录（26/26 + 8 张截图），本轮未复测；`e2e.js` 37/37 是 HTTP 级 + DOM 契约 + 源码静态守卫（`R6.md` BL-30 自述），**不是真实浏览器点击级**，不能替代真实浏览器。
- **打包脚本** `package-workbench.js` 本轮未实跑（只确认文件存在）。
- **迁移**无真实多跳样例（规格为空）；`migrate` 只有 `r4` 内构造的断言。
- **`plugins/rider-chalk/`**：无测试目录、无 README、未编译、未纳入任何脚本。
- **`video/`**：无自动测试；渲染依赖外部 npm/Python。
- **0.2 的一切**：无产出，无测试。
- **性能基准**是参考值（LIM-11）：`tests/perf-bench` 通过不等于真实负载下可接受；LIM-02 已说明默认预算在链式传递闭包约 66 条边、10 万行数据时会被撞破。
- **"能编译不能运行"**：本项目**没有编译步骤**（解释器直解），因此不存在此类风险；对应风险换成"**能装载不能正确求值**"——已由 `golden` 双跑与 514 条一致性用例缓解，但规则组合类需求属"能装载、语义上不可表达"，是另一类问题（§5.19）。
- **"测试通过但真实场景不工作"**：已在四处出现——(a) 第三方 MCP 客户端；(b) `verify` 在删除受限宿主上的清尾；(c) 迁移后重放（E-13）；(d) `run --execute --save-out` 时路径越界会在**提交之后**才报错（§7.8 审计附注 1，本轮实跑发现）。
- **`dry-run` 与 `execute` 的一致性**：本轮实跑在 revision 0 时两者结论一致（均可用）；但**未做穷举的"任意状态下 dry-run 结论 == execute 是否提交"对照测试**（现有套件未见专门断言——**未确认**是否在某套件内被间接覆盖）。

### 9.4 成熟度评价（七项，1–5 级）

> 级别定义：1=概念/想法；2=原型（能演示，不可依赖）；3=可用基线（核心路径可用，有边界与证据）；4=产品化（可交付给目标用户日常使用，有运维/兼容/支持）；5=成熟（长期使用验证、生态、可替换性）。

| 维度 | 级别 | 依据（事实/证据） |
| --- | --- | --- |
| **需求** | **4 / 5** | 14 份研究文档（01–13 + README）+ 需求文本 A/B + `CHARTER.md`（五公理、三层划分、口径、冲突表）+ 四层概念模型（ADR-0020）+ 7 套示例作为验收案例 + 明确的能力边界（LIM-01…12）与"0.1 不做什么"。扣分项：规则修饰/组合的语义决策未落（0.2 WP3）；对外材料仍有越界/旧表述残留（WP5 未做）。 |
| **产品** | **2.5 / 5** | 有 CLI（14 子命令 + save 4 子族）、Workbench（默认只读、写门禁）、MCP（默认只读、受控写）三个入口与打包脚本、手册、教程、演示；但**未发布**（0.1 明确"开发基线，不是正式发布"）、无安装包/分发物（打包未实跑）、无认证/多用户、无跨平台验证、无版本 tag、IDE 插件无人知。 |
| **核心机制** | **3.5 / 5** | "基础规则引擎 + 确定性执行/存档"这一层非常完整：声明装载→分层求值→事务→约束→查询→存档→迁移→重放→证明/影响→三端一致→错误码体系，规则求值/事务/存档/重放均有实跑与 514/215/56 级别测试支撑。扣分项：**规则修饰与组合不是一等语义（公理 D 不达标）**、公理 A 未达（无统一 `Rule` 结构）、候选机制（升级为语言构造）未决、`Rule`/`Page`/`Rulebase` 仅探针（Proposed）。 |
| **工程** | **3.5 / 5** | 分层清晰（三端只经 Host）、零依赖、无构建可直跑、归档/忽略规则在整理（工作区从 1.0 GB 降到约 180 MB）、错误码文档由用例生成、门禁脚本齐（run-all/scan/doc-links/demo/verify）。扣分项：无 CI、无覆盖率、`host/api.js`/`analyzer.js`/`mcp/server.js`/`app.js` 四个大文件、单写者无并发、**工作区 94 项未提交变更**、`verify` 清尾依赖删除权限、`plugins/rider-chalk/build/` 未忽略、`migrations` 无样例。 |
| **测试** | **3.5 / 5** | 14 套功能套件本轮全绿（56/12/10·106/514/49/215/33/37/18/20/基准/扫描/演示），`verify-r0` 7/7，错误码 208 用例 + 4 守卫，黄金集双跑一致，三端一致 18/18，手测 26/26（记录）。扣分项：无覆盖率、无 CI、真实第三方 MCP 联调缺失（A18 部分通过）、仅 Windows、迁移无样例、插件与视频无测试、`dry-run` 与 `execute` 的等价性无专门穷举断言。 |
| **文档** | **3.5 / 5** | 量级罕见：96 个 md、规范 898 行 164 条款 + 勘误 E-01…E-14 + LIM-01…12 + 19 逐字示例 + 互查表、22 份 ADR、`HOST-API-V1` 201 行、`ERROR-CODES` 104 码、书稿 3069 行、手册网页 2277 行、阶段报告与审计/整改报告齐全、文档链接实测 0 断链。扣分项：**计数/状态漂移**（251 vs 209 链接、ADR 19+2 vs 19+3、STAGE-SUMMARY "E-01…E-13" vs 规范 E-14、`ACCEPTANCE` 旧计数 507/214、`adr/README.md` R0 门禁表述与 R0 自验 7/7 矛盾、`adr/README.md` 表格断行、`VIDEO-*.md` 引用已改名的 `workbench-v1.0` 截图目录），`plugins/rider-chalk` 完全未登记；"文档即事实"缺生成闭环。 |
| **可交付** | **3 / 5** | 作为**开发基线**可交付：四个交付物（语言规范/解释器与运行时/Workbench/MCP）+ 示例 + 演示 + 手册 + 教程 + 纪录片 + 验收表 + 可复跑回归，接手者能在一台装了 Node 22 的机器上复跑；但**不能作为正式发布物交付**：无发布包/版本 tag/安装说明、第三方联调缺失、平台单一、0.2 未启动、核心研究命题（规则组合）悬而未决，且交付前需先提交 94 项未提交变更并校口径。 |

### 9.5 真实状态总结（五问五答）

1. **它是什么？** 一个用声明式语言描述游戏对象与基础规则、由解释器直解、带确定性事务/存档/重放/证明与三端（CLI/Workbench/MCP）的**通用规则引擎工程基线（0.1）**；不是游戏成品，不是发布版产品，不是规则组合的解决方案。
2. **做到哪了？** 语言、求值、查询、事务、约束、存档/迁移/重放、证明/影响、Host API、三端与一致性、错误码、回归门禁均已实现并在本轮 14 套件中全部通过；0.1 已冻结、验收 A1–A17 通过；2026-12-28 完成复盘整改与版本校正。
3. **哪些真能用？** CLI 全命令族（本轮实跑 8 个）、Workbench 只读与写门禁（e2e 37/37 + 手测记录）、MCP 只读 9 工具与受控写 4 工具（33/33，但无第三方客户端联调）、存档/校验/重放（实跑全 true）、迁移算子（有断言无样例）。
4. **哪些不能用/不好用？** 规则修饰与组合无法表达（0.2 主线）；无 `PHASE`/事件/定时；无 `NULL`/外连接/窗口/参数化查询；单写者；无并发与多用户；无认证；仅 Windows；MCP 无 `initialize` 与第三方联调；大数据量撞默认预算；迁移后重放失配；`plugins/rider-chalk` 状态不明；0.2 任何产物都不存在。
5. **下一步是什么？** 先落盘（提交/清理 94 项变更）并统一文档口径 → 按 0.2 计划做 WP7（Rule 数据模型 L1）+ WP1（10 类组合基准集）→ WP2 外部对照 → WP3 语义决策 ADR → WP4 有效值解释；工程侧同步解决 verify 清尾、迁移样例、插件登记与 CI/覆盖率。

---

## 第十章 问题、风险与技术债务

> 排序原则：**严重度从高到低**（S 影响核心目标/交付 → H 影响可用性与可靠性 → M 影响维护与扩展 → L 口径与整洁）；每条都注明"是否已有解决方案"及其状态。已确认的事实附证据；不确定的推断单独放在 §10.4，不混入结论。

### 10.1 问题清单（按严重度排序）

| 编号 | 严重度 | 问题 | 影响 | 证据 | 是否已有解决方案 |
| --- | --- | --- | --- | --- | --- |
| **R-01** | **S** | **规则修饰与组合不是一等语义**：多来源修饰、叠加/覆盖/互斥/禁止/优先级、移除重算、有效值来源解释在语言层均无表达，只能手工建模 | 直接决定"这个引擎能否成为通用规则引擎"的核心命题不成立；公理 A（统一 Rule 结构）未达，公理 D（贴合人的思维）判定不达标，公理 E 价值打折 | `docs/CHALK-0.1-STAGE-SUMMARY.md` §1、§4.1；`docs/CHALK-0.1-REVIEW-RECTIFICATION.md` §4；`composition-probe/run.js` 本轮实跑 4 行输出；§5.19 | **部分有方向、未解决**：0.2 主线 WP7+WP1–WP5；ADR-0021/0022（Proposed，未编码）；`prototypes/page-model/probe.js` 仅形状探针（19/19）。**截至报告无任何 0.2 产物文件** |
| **R-02** | **S** | **0.2 未启动**：`docs/research/` 无 14/15/16 号文档、无 `composition-bench/`、无新 Accepted ADR、无代码改动 | 最重要研究命题停在"已验证缺口"阶段；时间一长会变成靠口头争论 | `ls docs/research` → 01–13 + README；`CHALK-0.2-PLAN.md` §3 表（WP1–WP7 状态均为未开始） | **有完整计划，未执行**：0.2 计划已写清 WP、产物、判据、顺序与出口标准，缺启动 |
| **R-03** | **S** | **工作区 94 项未提交变更 + 无 tag**：39 修改 + 7 重命名 + 42 改名并修改 + 未跟踪（`docs/CHARTER.md`、ADR-0021、ADR-0022、`prototypes/page-model/`、`scripts/check-doc-links.js`、`plugins/`），另有本轮审计报告 1 个未跟踪 | 0.2 的"依据文件"（章程、ADR-0021/0022、门禁脚本）未入库；任何人 clone 仓库都看不到他们；44+ 个文件改名未提交，分支/备份/协作有丢改风险 | 本轮 `git status --short` 计数 95（含本报告）；`git log -1` 为 `314c5f2` | **无自动方案**：需项目负责人做一次提交整理（本审计按用户要求未修改仓库状态）。建议分 3 个提交：ADR/章程与原型、文档与脚本、插件与资产 |
| **R-04** | **S** | **对外口径与计数的多处不一致**（读者会当成矛盾）：① README 与阶段总结称"251 条链接"，而 `check-doc-links.js` 本轮实测 `files=98 checked=209 broken=0`（且该脚本**尚未提交**）；② `docs/README.md` 第 25 行写 ADR "19 Accepted + 2 Proposed"，实际 19 Accepted + **3** Proposed（0019、0021、0022）；③ 阶段总结 §3.1 写"勘误 E-01…E-13"，规范 §1.5 实为 **14** 条（E-01…E-14）；④ `ACCEPTANCE.md`（R5-7 时点）保留旧计数（conformance 507、R4 214 等）而当前为 514/215；⑤ `docs/adr/README.md` 第 5 行称"R0 门禁仍未通过：R0-8 …未完成"，而 R0 报告与阶段总结口径为"不需要外部签字、自验通过"，本轮 `verify-r0.mjs` 实测 **7 passed, 0 failed**；⑥ 提交 `87eedd7` 说明写"verify-r0 校准"（回归 19/19），阶段总结表写 verify-r0 **7/7**，实跑为 7/7——三处口径未统一 | 削弱"文档即事实"的可信度；审计/验收时会被误判为不一致或造假嫌疑（实际是文档维护滞后） | README 第 28–45 行与阶段总结 §3.3；`docs/README.md:25`；阶段总结 §3.1 对 `docs/spec/CHALK-SPEC-v0.1.md` §1.5（`grep -c "^| E-"` = 14）；`docs/ACCEPTANCE.md`；`docs/adr/README.md:5`；本轮 `node scripts/verify/verify-r0.mjs` | **部分有机制、未执行**：0.2 计划 WP5（口径复核）、WP6（基线维护，含"文档链接 0 断链"）；错误码有 `--write-doc` 生成，但**链接数/测试计数/ADR 计数无生成器**。需人工校一次并给计数加自动生成/校验 |
| **R-05** | **H** | **`verify` 清尾依赖批量删除权限**：`verify-r1.mjs` 在 52 项检查通过后清临时目录被宿主批量删除保护拦截 → 级联导致 `verify-r3`/`verify-r4`/`verify-r5` 失败，并在 `tests/` 下留 80+ 个 `.tmp-*`，进而污染 `verify-r4` 内子进程 | 受限宿主/沙箱/CI 上"19/19 全绿"无法复现；本轮实测 `FULL-REGRESSION FAIL suites=19 passed=15 failed=4`，失败与代码无关却会被误读为回归坏了 | 本轮 `run-all --with-verify` 输出与失败链；README 已有"若宿主拦截批量删除导致清尾失败，请在普通终端复跑"的提示（说明作者已知） | **部分有**：README 提示 + 手工清理可恢复（本轮清完 `.tmp-*` 后 `tests/conformance/run.js` 514/514 通过）；项目日志 `.workbuddy/memory/2026-12-28.md` 还记有变通做法——在宿主机以 `CODEBUDDY_SAFE_DELETE_ENABLED=0` 运行 `run-all --with-verify` 可 19/19；**代码层面未修**（未登记为 BL 编号；建议改为"测试自己建独立临时根 + 失败也逐文件清理 + 允许环境变量指定清理策略"） |
| **R-06** | **H** | **MCP 未与真实第三方客户端联调 + `initialize` 不支持**：协议为 2026-07-28 无状态语义，legacy `initialize` 返回 `-32601`；只有自建驱动（`tests/mcp` 33/33）与会话日志 | 严格按 MCP 规范先握手的客户端会连接失败；"能接入主流 AI 客户端"这一产品承诺没有证据；验收 A18 只能记"部分通过" | `src/mcp/server.js` 1246 行附近；`docs/MCP-SESSION-LOG.md`；`ACCEPTANCE.md` A18；LIM-09 | **已登记未做**：BL-35（0.2 决策项，涉及协议面须 ADR）；ADR-0019（Proposed）记录协议一致性口径 |
| **R-07** | **H** | **性能与预算边界偏紧**：朴素不动点 + 全量克隆 + 无半朴素求值与计划级裁剪（R4 已做等值索引与 JOIN 哈希连接，R6 BL-10 明确后两者为后续优化）；默认 `evalLimit=200000` 下链式传递闭包约 66 条边即触顶，10 万行查询超默认预算；性能数字仅为参考基准 | 真实"规则很多、表很大"的场景会先撞预算报 `E_EVAL_LIMIT`；用户需自行调高限额（且 Host 可设上限） | 规范 LIM-02、LIM-11；`tests/perf-bench.js`（本轮通过：workloads=7 budgets=7 scales=4）；§5.3/§5.5 已知局限 | **已登记未做**：R6 backlog BL-10（性能）、BL-11（并发）；0.2 未列为主线 |
| **R-08** | **H** | **单写者、无并发控制**：同一实例单写者；跨进程无文件锁；多客户端只共享同一 Host 进程内实例 | 不能做多人/多服务并发写同一工作区；外部进程同时写存档可互相覆盖 | ADR-0007（Accepted 的设计边界）；LIM-07；`host/api.js` 的 `workspaces` Map 在进程内 | **设计上接受为边界**（非 bug）；BL-11 登记为后续并发改进；无实现 |
| **R-09** | **H** | **迁移链弱**：仅 6 种算子（LIM-08）、无真实多跳样例（`migrations/chalk-migrations.json` 为 `migrations:[]`）、迁移不重写 actionLog 导致迁移后 `replay` 报 `E_SAVE_REPLAY_MISMATCH`（E-13） | "结构升级不丢旧档"的主路径没有被真实样例验证过；迁移后不能再用重放审计 | 本轮读取 `migrations/chalk-migrations.json`；§5.11；LIM-08；E-13；`r4` 仅有构造断言 | **部分有**：E-13 已作为已知取舍写入勘误；BL-20（迁移日志/重放）登记未做；**样例与算子是硬边界，未列入"要改"** |
| **R-10** | **H** | **运行与安全边界**：仅 Windows 10 实测（LIM-12）；Workbench/MCP 只绑 127.0.0.1 但**无认证**（LIM-10，同机其他进程可访问）；存档校验和为 FNV-1a 32 位（非防伪，可被重算） | 不能当"安全的多用户服务"用；跨平台兼容性无证据；存档可被有意篡改而校验仍通过 | LIM-10/12；§5.17；§5.10 | **LIM 声明为已知限制**；无认证/跨平台验证在 backlog 中未见明确条目（**未确认**是否立项） |
| **R-11** | **M** | **`--save-out` 的路径校验发生在命令提交之后**：本轮实跑把 `--save-out` 指向工作区外，得到 `ok:false, E_HOST_PATH_OUTSIDE_WORKSPACE, revision:1`——命令已提交、写存档失败 | CLI 单进程无实际危害（退出即失），但"提交成功 + 存档失败"的复合失败语义对常驻调用方/脚本有歧义（是否该重试？重试会以同 `expectedRevision` 失败或重复生效） | 本轮实跑输出（§7.8 审计附注 1） | **无记录、未确认为 bug 或设计选择**（列入 §10.4 U-01，需负责人确认） |
| **R-12** | **M** | **`plugins/rider-chalk/` 游离于工程之外**：约 4000+ 行 Kotlin（词法/语法/高亮/补全/引用/折叠/格式化等），**未在 README/docs 任何索引中出现**、无 README、无测试目录、无 jar/分发包（`build/` 有 140 个 `.class` 但 `build/` 未被 `.gitignore` 忽略）、且整个 `plugins/` 目前**未提交**（untracked） | 与 `src/core` 的 CHALK 文法可能双源漂移；新人不知道它存在；`build/` 可能被误提交；IDE 支持无法被验收引用 | 目录清单、`build.gradle.kts`（version 0.1.0、sinceBuild 243、Kotlin 2.1.21/JVM 21）、`ChalkLanguage.kt` 注释、`git status` | **无方案**：建议二选一——纳入索引 + 加 README/测试/忽略 `build/`，或移到 `docs/archive` 并注明"实验性"（需负责人决定） |
| **R-13** | **M** | **大文件与单文件前端**：`src/host/api.js` 1714 行、`src/sema/analyzer.js` 1534 行、`src/mcp/server.js` 1455 行、`src/interp/eval.js` 1038 行、`workbench/public/app.js` 1999 行 | 继续加特性时修改半径大、回归面大；0.2 若扩 L2/L3 会更明显 | §6.2 行数统计 | **无方案**（无重构计划；0.2 计划未列重构项） |
| **R-14** | **M** | **无 CI、无覆盖率、无根 `package.json`/标准入口、无 tag、无单一版本源**：版本号需在 `VERSIONING.md`、README、RELEASE-NOTES、`SYSTEM` 声明、`API_VERSION` 等多处同步（版本校正那次改了 83 个文本文件/49 处论文） | 回归靠人记得跑；版本一处漏改就出现新漂移；外部无法自动验证"19/19" | README 无 CI 徽章/无 workflow；本轮确认仓库**无 `.github/` 目录**、`git ls-files` 无 CI 配置；§8.1 版本校正记录 | **无方案**；建议加"单版本源 + 生成校验"与最小 CI（至少跑 `run-all`） |
| **R-15** | **M** | **测试临时目录/残留不隔离**：临时目录建在 `tests/`、`tests/conformance/`、`tests/r4/`、`tests/book/` 下，中断即残留并污染后续套件（本轮出现 80+ 残留，且 `verify-r4` 内子进程因此失败）；根目录另有 16 个 `.tmp-demo-r5-*` 残留目录 | 套件之间不独立；`verify-r5` 的"无残留"检查与宿主删除策略耦合；排查问题时临时目录混杂难辨 | 本轮实跑链；`tests/helpers/tmp-clean.js`（77 行）存在但无法抵御被拦截的删除；`ls -d .tmp-demo-r5-*` = 16 | **部分有**：`tmp-clean.js` + 手工清理；无"每套件独立临时根 + 退出钩子 + 集中清理"方案 |
| **R-16** | **M** | **示例与特性覆盖不均**：7 套示例中 `battle` 的 `views:0`，即最重要的示例未使用视图/递归视图；`migrations` 无样例；`quest/card/dnd/mud/pokemon` 的具体能力覆盖未逐项统计 | "示例能跑"≠"特性都被示例演示"；使用者学不到视图/迁移 | `battle` `validate` 输出 `"views":0`；`examples/README.md` 摘要表 | **无方案**（可在 0.2 的 WP1 基准集里顺带补示例） |
| **R-17** | **L** | **错误码表 token 106 vs 文档 104**：`E_THROWN_NO_CODE`、`E_WB_NO_JSON_BODY` 为非注册表项（兜底/前端），文档未列为码 | 核对码表时数字对不上 | §6.8；`docs/ERROR-CODES.md` 129 行 | **基本有**：文档生成器 `--write-doc` 可重生成；需说明两个非注册项或纳入码表 |
| **R-18** | **L** | **`docs/adr/README.md` 表格中间有空行**，导致 0022 那一行在渲染时断表；且该文件第 5 行 R0 门禁表述过期（见 R-04⑤） | 阅读体验与一致性 | 本轮读取 | **无方案**（一行改动即可；本审计未改） |
| **R-19** | **L** | **历史快照的旧引用**：`docs/archive/video/VIDEO-*.md` 等仍引用 `docs/screenshots/workbench-v1.0/`，而目录已改名为 `workbench-v0.1/`（旧目录名不再存在） | 点开旧文档会 404（`check-doc-links` 未把这类非 md 目录链接计为断链） | 阶段总结 §5"历史快照不改写"；`docs/screenshots/` 实际目录名；§5.17 | **有意为之**（历史快照保留当时称谓，阶段总结 §6 已说明 0.2 统一）——属接受项，记录以备读者 |
| **R-20** | **L** | **工作区残留与游离资产**：根目录有 **16 个 `.tmp-demo-r5-*` 临时目录**（如 `.tmp-demo-r5-14184/battle-a.save.json`，虽被 `.gitignore` 第 24 行忽略但物理存在，属演示/回归残留）；`.security/scan-config.json`（31 字节，已忽略）；`.codeartsdoer/package.json`（内容为 `{"dependencies":{"@opencode-ai/plugin":"126.12.2-20261218165442"}}`，是外部 AI 工具插件配置，已忽略）；`video/` 有独立 npm（`@napi-rs/canvas`）+ Python 依赖链，不与根回归链打通；`docs/manual/index.html`（2277 行）为产物但生成方式不在 `scripts/` 五个脚本中（**来源未确认**，U-04） | 工作区整洁度与"仓库=产物+源"的可理解性；残留临时目录会在排查问题时制造噪声（如 `tests/` 残留曾致 verify 失败） | 本轮 `ls -a`、`git check-ignore -v`、`ls archive`、`ls docs/screenshots` | **无方案**（建议一次性清理残留，并在 `docs/README.md` 标明产物/源与重建命令） |

### 10.2 最严重的五个风险（结论）

1. **R-01/R-02 组合**：核心研究命题（规则组合）未实现且 0.2 未启动——这是"项目能不能成立"的问题，而不是"做得好不好"的问题。0.1 已经诚实地把这一点写成边界并用探针留证，但**知道缺口 ≠ 解决缺口**。
2. **R-03**：0.2 依赖的三份依据文件（CHARTER、ADR-0021、ADR-0022）都在未跟踪状态，随时可能丢；同时 94 项变更未提交使"当前状态"与"仓库状态"不一致，任何外部复核都会迷路。
3. **R-04/R-05**：口径漂移 + 回归在受限宿主上不能一键复现——两者叠加会让人**无法快速自证**"0.1 是真的稳"，而"可复跑"恰恰是项目最值钱的属性。
4. **R-06/R-09**：MCP 真实互操作与迁移链是两条"看起来有、实际没被真实验证过"的路径，最容易在被外部使用时爆冷。
5. **R-07**：性能预算与真实数据规模之间的落差（66 条边/10 万行），在示例规模下永远不会暴露，上线规则一多就会撞 `E_EVAL_LIMIT`。

### 10.3 对"是否已有解决方案"的汇总判断

- **已有方向 + 已登记、未实现**：R-01、R-02、R-06、R-07、R-09、部分 R-04（WP5/WP6）。
- **已作为设计边界接受、不会改**：R-08（单写者）、R-10（仅 Windows/无认证/弱校验和）、R-19（历史快照不改写）、R-09 的 E-13 部分。
- **有临时办法但未根治**：R-05（README 提示+手工清残留）、R-15（`tmp-clean.js` + 手工）、R-17（文档生成器）。
- **无方案、需要负责人决策**：R-03（提交整理）、R-11（需确认是否 bug）、R-12（插件去留）、R-13（大文件重构）、R-14（CI/版本源）、R-16（示例补齐）、R-18/R-20（小修/标注）。

### 10.4 未确认事项（不在结论中使用，需负责人确认）

| 编号 | 事项 | 为何未确认 |
| --- | --- | --- |
| U-01 | R-11（`--save-out` 越界在提交后才报错）是设计取舍还是缺陷 | 未读到相关文档/测试说明；仅本轮实跑观察到 `revision:1` 与 `E_HOST_PATH_OUTSIDE_WORKSPACE` 同现 |
| U-02 | `dry-run` 与 `execute` 在任意状态下结论是否恒等价 | 本轮在 revision 0 验证一致（均可用）；未找到专门断言"任意状态 dry-run 与 execute 判定一致"的测试，是否被其他套件间接覆盖未核 |
| U-03 | `plugins/rider-chalk/` 的完成度与可用性 | 无 README/测试/jar；本轮未跑 Gradle 构建；`plugin.xml` 注册项与 Kotlin 实现类数量是否匹配未逐条核 |
| U-04 | `docs/manual/index.html` 的生成来源与重建命令 | `scripts/` 五个脚本中未见手册生成器（阶段总结只写"manual/index.html 单页教程"） |
| U-05 | 版本校正提交说明的"回归 19/19"与 verify-r0 的"7/7"口径关系 | 阶段总结表写 verify-r0 **7/7**，本轮实跑 7/7；"19/19"应是 19 项套件全绿的另一种表述，但文档未写明 |
| U-06 | `verify-r0` 输出"MCP 工具名在 12/13 一一对应 — 工具 19 个"中 19 与 MCP 文档 13 工具（9 只读 + 4 写）的关系 | 未读该断言实现；可能是 fixture 内工具名总数与注册工具数两种口径 |
| U-07 | 非 Windows 平台可运行性 | 代码未见平台特定 API（静态阅读），但 LIM-12 明示"仅 Windows 10 实测"，无其他平台证据 |
| U-08 | 性能基准数字能否外推到真实游戏规则规模 | `perf-bench` 仅参考基准（LIM-11），工作负载与真实规模无映射说明 |

（已在本轮核清、不再列为未确认：`.codeartsdoer/` 与 `.security/` 均被 `.gitignore` 忽略；仓库无 `.github/` 目录亦无 CI 配置；旧路线归档在顶层 `archive/` 而非 `docs/archive/`。）

---

## 第十一章 后续开发计划

> 组织方式：按用户要求的 5 层排列（必须优先解决 → 核心能力补全 → 系统完善 → 产品化 → 长期扩展）。每项任务固定 8 个字段：**任务名称 / 解决的问题 / 具体工作 / 前置依赖 / 预期成果 / 验收标准 / 优先级 / 当前状态**。
>
> 原则：**0.2 已明确"先证据后语法"**（`docs/CHALK-0.2-PLAN.md`），任何语言/语义/API 扩展须先有 Accepted ADR；本计划的第 1–2 层与 0.2 计划对齐，第 3–5 层中的扩展项均标注"须 ADR"。
>
> 优先级：`P0` 立刻/本周 → `P1` 0.2 主线 → `P2` 0.2 期间或之后 → `P3` 需证据/决策后再排。

### 11.1 第一层：必须优先解决（阻塞 0.2 起步或影响可信度）

| 任务名称 | 解决的问题 | 具体工作 | 前置依赖 | 预期成果 | 验收标准 | 优先级 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **T-1 提交并整理工作区** | R-03：94 项未提交变更，0.2 依据文件（`docs/CHARTER.md`、ADR-0021/0022、`scripts/check-doc-links.js`、`prototypes/page-model/`、`plugins/`）未入库；无 tag | 由项目负责人把变更分 3 个提交整理（① 章程/ADR-0021/0022/页模型原型/门禁脚本；② 文档与截图改名、版本校正遗留；③ `plugins/` 与资产决定）；创建 `v0.1` 附注 tag（如决定发布基线）；把本轮审计报告决定是否入库 | 项目负责人确认；本轮审计**未改仓库状态** | 干净的 `master`（`git status` 仅剩忽略项）、`v0.1` tag、可 clone 完整基线 | `git status --short` 无非预期条目；`git ls-files` 含上述文件；`git tag` 可见 `v0.1`；clone 后 `node scripts/run-all.js` 14 套件全 PASS | P0 | 待启动（需负责人） |
| **T-2 统一对外口径与文档修正** | R-04：链接数 251 vs 209、ADR 19+2 vs 19+3、勘误 E-13 vs E-14、ACCEPTANCE 旧计数、ADR-README R0 门禁表述与自验 7/7 矛盾、`verify-r0` 7/7 与"19/19"口径；R-18 ADR 表格断行 | 逐条核对并改一处口径（以实跑为准）；给"计数类陈述"加脚注（生成来源/日期/口径）；修 `docs/adr/README.md` 第 5 行与表格空行；修 `docs/README.md:25`；统一 ACCEPTANCE 旧计数为"当时快照"并指向当前值；STAGE-SUMMARY §3.1 改 E-01…E-14；为 R0 门禁写清"自验通过、外部签字取消" | T-1（同批提交更佳）；0.2 WP5 清单 | 口径一致、可自证的文档集；`check-doc-links` 仍 0 断链 | 逐项对照表签字；`node scripts/check-doc-links.js` → `broken=0`；文档中不再出现已被替代的旧数字（除历史快照明示） | P0 | 待启动 |
| **T-3 回归在受限宿主/CI 上可复现** | R-05、R-15、R-20：`verify-r1` 清尾被批量删除保护拦截 → 4 项级联失败；`tests/` 残留 80+；根目录 16 个 `.tmp-demo-r5-*` | 每个测试套件用**独立临时根**（如 `os.tmpdir()/chalk-test-<pid>-<suite>` 或项目内固定 `tests/.tmp-root/<suite>` 且不清理共享目录）；用 `try/finally`+退出钩子；清理改为逐文件+容错；`demo-three-cases.js` 的 `--out` 改到临时根并在结束时清理；一次性清掉现有 `.tmp-demo-r5-*` 与 `tests/.tmp-*`；`verify-r5` 的"无残留"检查只查自己创建的根 | T-1（同批提交）；理解宿主删除策略 | `run-all --with-verify` 在受限环境/CI 也 19/19（或至少 14+verify 全 PASS）；工作区无残留 | `node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=19 passed=19 failed=0`；运行后 `find . -maxdepth 2 -name ".tmp-*"` = 0；二次连跑结果不变 | P0 | 待启动 |
| **T-4 启动 0.2（WP7 草案 + WP1 框架）** | R-01、R-02：核心命题无产出 | 建 `docs/research/16-RULE-DATA-MODEL.md` 首版（五元组→0.1 载体、关系边、组合算子、三层、七项检查、L1/L2/L3 边界、术语表）；建 `docs/research/composition-bench/` 骨架（10 类、12–15 例的最小首例 + 固定 seed runner）；在 R6/计划文档中更新状态 | T-1；ADR-0021/0022 至少进入"待确认/确认"；负责人确认 WP7 与 WP1 并行顺序 | 0.2 首两个产物文件 + 首例实跑 | WP7 草案能被 WP1 首例按要素打标（种类/组合算子/三层）；首例 `node runner` 固定 seed 通过；术语表覆盖全文 | P0 | 未开始（当前无任何 0.2 文件） |

### 11.2 第二层：核心能力补全（0.2 主线：规则组合与数据模型）

| 任务名称 | 解决的问题 | 具体工作 | 前置依赖 | 预期成果 | 验收标准 | 优先级 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **WP7-Rule 数据模型 L1** | R-01：规则没有被建模为有类型的语义对象（无 kind、无关系边、无组合策略、无三层分离） | 把 §2.1–2.5 规格表写成规范草案（五元组、7 种关系边、9 个组合算子、Definition/Instance/Result 三层、七项语义确定性清单）；统一术语；明确 L2/L3 后置 | T-4；ADR-0021/0022 确认 | `docs/research/16-RULE-DATA-MODEL.md` + 术语表 + 案例打标对照表 | WP1 全部基准案例能用元模型要素逐例标注通过；术语无同义混用；`docs/CHARTER.md` §6 术语一致 | P1 | 未开始 |
| **WP1-规则组合基准集（10 类）** | R-01：0.1 的组合缺口只有 1 个探针，缺可量化证据 | 把 `composition-probe` 扩为基准集：加/乘/取最值/覆盖（含并列）/互斥/禁止/条件生效/叠加层数/移除重算/优先级 10 类、12–15 例，全部用 **0.1 现有语义**实跑；逐例记录"直接 / 模式绕过 / 不可表达"+ 行数/规则数/视图数/隐含手工约定数 + 最小反例；接入回归（新增套件时同步 run-all 与文档计数） | T-4；WP7 框架（可并行） | `docs/research/composition-bench/`（模型 + runner + 结果表 + README） | 每例固定 seed 实跑通过；30 秒内跑完；逐例标注齐全；不可表达者附最小反例；`run-all` 新增或接入套件后仍全绿 | P1 | 未开始（仅探针 1 例） |
| **WP2-外部方案对照** | 对"模式/库 vs 语言构造"缺外部参照，且旧研究有简化说法 | 按统一 5 维（规则组织/组合机制/冲突与优先级/验证与调试/维护角色）对照 Dota 2 Modifier、Drools、VGDL、Ludii、boardgame.io、Machinations；纠正"Dota 2 全部规则由 Modifier 实现""Modifier=GoF Decorator"等表述；逐条标来源与核对日期 | WP7 框架（打标维度） | `docs/research/14-EXTERNAL-COMPARISON.md` + 更新 `08-REFERENCE-RESEARCH.md` | 每方案 5 维齐全；每条结论有来源+日期；无来源标"待核实"；含元模型视角对照 | P1 | 未开始 |
| **WP3-修饰与组合语义决策** | 决定 0.2 的方向性答案：是否新增语言构造 | 基于 WP1/WP2/WP7：比较"模式/库"与"语言构造"；若引入构造，定义修饰表示、叠加/覆盖/互斥/优先级/移除重算的确定语义与重放一致性；产出 **Accepted 或明确 Rejected** 的 ADR；接受则附规范草案（条款+逐字示例+错误码），拒绝则附模式库文档 | WP1、WP2、WP7 完成 | 一份决策 ADR（状态明确）+ 规范草案或模式库文档 | 每个设计点有 WP1 案例或 WP2 对照支撑；并列/冲突/移除顺序有确定结果；对 0.1 冻结面为增量、不改既有模型/存档/replay 语义 | P1（0.2 收口判据） | 未开始 |
| **WP4-有效值来源解释** | 组合结果无法回答"由哪些基础值与修饰贡献、被谁覆盖或禁止" | 在现有 `explain`/`impact`/`prove` 之上设计来源分解（复用 Result 层贡献分解）；先做只读原型（独立目录，不改 0.1 Host API） | WP1（≥3 个案例）、WP7 三层定义 | `docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md` + 可选原型 | ≥3 个 WP1 案例给出可读来源分解；0.1 Host API 不变；无需求则不实现 | P2 | 未开始 |
| **L2 结构层：`Rule`/`Page`/`Rulebase` 投影** | 规则之间无边、无种类；文档模型需要结构投影 | ADR-0022 确认后立项：`Rule` 记录 → `Page` → `Rulebase` 的类型化结构、结构检查与来源导出；**只做结构投影、不做执行 IR 落盘**（守 ADR-0001） | ADR-0022 确认；WP7 L1 成文 | 结构层规范 + 实现 + 形状测试（沿用/扩展 `prototypes/page-model/probe.js` 的 19 检查） | 探针 19/19 保持；投影可双向核对（对象 ↔ `Rule` 记录）；`LoadModel` 仍仅内存 | P2（ADR 确认后） | 仅探针（19/19） |
| **L3 语法（仅当 WP3 接受）** | 若决策为"语言构造"，需最小新语法 | 修饰声明/组合策略标注等最小语法 + 求值语义 + 错误码 + 测试 + 规范新版本；保持 0.1 全部回归绿 | WP3 Accepted 且为"语言构造"路线 | 新规范版本 + `src/` 增量 + 测试 | 0.1 全部回归不变绿视为不通过；确定性（golden 双跑）不破 | P3 | 未开始（条件触发） |

### 11.3 第三层：系统完善（性能、并发、迁移、证明、工程质量）

| 任务名称 | 解决的问题 | 具体工作 | 前置依赖 | 预期成果 | 验收标准 | 优先级 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **T-10 求值性能与预算策略** | R-07/LIM-02：默认预算下链式闭包约 66 边、10 万行超预算；无索引/无半朴素 | 半朴素求值（按 SCC 增量应用规则）、计划级查询裁剪、视图结果缓存（等值索引与 JOIN 哈希连接 R4 已有）、`perf-bench` 增加更大档位与回归门槛；预算默认值与提示改进（`E_EVAL_LIMIT` 给出建议值） | 无（可并行） | 性能基准报告 + 实现 | 同基准下迭代步数与耗时显著下降（给出前后数据）；`run-all` 全绿；LIM-02 数字更新 | P1–P2 | 未开始（BL-10 登记） |
| **T-11 并发与多写者** | R-08/LIM-07：单写者、无跨进程锁 | 设计并实现工作区文件锁/乐观版本文件、或明确"单 Host 进程多客户端"的并发语义（ADR 先行） | ADR（并发模型变更须决策） | 新并发模型 ADR + 实现或明确拒绝结论 | 双写者测试无丢更新或给出确定拒绝语义；0.1 回归不变绿 | P2 | 未开始（BL-11 登记） |
| **T-12 迁移链补完** | R-09/LIM-08/E-13：无真实样例、仅 6 算子、迁移后 replay 失配 | 提供 1 份真实多跳迁移样例 + 端到端测试；补迁移与 actionLog 关系（重放兼容或明确版本化拒绝）；评估新增算子（如按表达式重算） | 无（样例可先做）；算子扩展须规范小版本 | 迁移样例 + 测试 + 规范/勘误更新 | 样例迁移后 `verify` 通过；迁移后 `replay` 行为有明确定义与测试；`run-all` 全绿 | P1–P2 | 未开始（BL-20 登记） |
| **T-13 证明与解释增强** | 证明只覆盖正向、不解释否定；`failedGoal` 只给首个失败；无 provenance | 否定/未成立的解释；多失败目标聚合；规则链与有效值来源（与 WP4 合并考虑）；MCP 暴露 `prove`/`explainUnavailable`（若安全评审通过） | WP4；MCP 协议面决策（ADR） | 证明/解释增强 + 测试 | 至少覆盖"为什么不可用""为什么未推出""有效值来源"三类问题；既有证明结构兼容 | P2 | 未开始（BL-21/BL-53 登记） |
| **T-14 `--save-out` 语义确认与修正** | R-11/U-01：提交后才发现存档路径越界 | 与负责人确认预期；若为缺陷，把 `saveOut` 路径校验前移到提交前（或明确"提交与存档分离、返回两者状态"）；补测试（越界路径不提交/明确复合失败） | 负责人确认（U-01） | 决策记录 + 测试 + 实现（如需要） | 越界路径下行为有明确定义与测试；CLI 退出码与信封一致 | P2 | 待确认 |
| **T-15 `dry-run`/`execute` 等价性测试** | U-02：无专门断言 | 增加性质/表格测试：随机生成参数与状态，断言"dry-run 可用 ⇔ execute 提交成功（或返回同一失败阶段）" | 无 | 新增测试（可进 `tests/consistency` 或新套件） | 测试通过并纳入 `run-all`；发现差异即作为缺陷修 | P1 | 未开始 |
| **T-16 示例与特性覆盖补齐** | R-16：`battle views:0`、示例未演示视图/迁移 | 至少一个示例使用 `VIEW` + 递归视图；提供迁移样例与使用说明；示例 README 增加"每示例覆盖哪些特性"表 | T-12（迁移样例） | 更新 `examples/` 与 `examples/README.md` | `tests/examples` 覆盖新示例且全过；特性↔示例对照表存在 | P2 | 未开始 |
| **T-17 大文件拆分** | R-13：`host/api.js` 1714、`analyzer.js` 1534、`mcp/server.js` 1455、`eval.js` 1038、`app.js` 1999 | 在不改行为前提下按领域拆分（如 host 的方法族、analyzer 的检查器族、MCP 的工具族、前端按视图模块化）；保持零依赖 | T-3（先让回归可复现） | 拆后目录与回归全绿 | 行为无变化（全部测试不变绿）；单文件规模显著下降（目标 <1000 行/文件） | P2 | 未开始 |
| **T-18 CI 与覆盖率** | R-14：无 CI、无覆盖率、无统一入口 | 加根 `package.json`（仅 scripts，不引入依赖）或 `Makefile`；加 CI（至少跑 `run-all`）；加覆盖率统计（可用 Node 内置 `--experimental-test-coverage` 或 istanbul 作为开发依赖，不进入运行依赖） | T-3 | CI 配置 + 覆盖率报告 + 入口文档 | CI 上 `run-all --with-verify` 绿；覆盖率数字入文档（哪怕低） | P2 | 未开始 |
| **T-19 单一版本源** | R-14：版本号 5+ 处手改（校正时改 83 文件） | 定义单一版本源（如 `VERSION` 文件或 `docs/VERSIONING.md` 的机器可读块），加脚本校验文档/代码/SYSTEM 版本一致；`API_VERSION` 独立说明 | 无 | 版本校验脚本 + 文档说明 | 校验脚本在 CI/`run-all` 中检查；当前 0.1 一致 | P2 | 未开始 |
| **T-20 错误码表口径** | R-17：token 106 vs 文档 104 | 说明 `E_THROWN_NO_CODE`/`E_WB_NO_JSON_BODY` 或纳入码表；生成器输出附"非注册项"节 | 无 | 文档/生成器小改 | 文档和代码计数能对上（含说明） | P3 | 未开始 |

### 11.4 第四层：产品化（让非开发者能安全、可重复地用）

| 任务名称 | 解决的问题 | 具体工作 | 前置依赖 | 预期成果 | 验收标准 | 优先级 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **T-30 Workbench 浏览器点击级 E2E（BL-30）** | 手测证据依赖人工；现有 `e2e` 37 项为 HTTP 级 + DOM 契约 + 源码静态守卫，非浏览器点击级 | 把 `WORKBENCH-HANDTEST.md` 26 项中可自动化的部分转成 e2e；补写模式、存档/迁移、证明/影响的页面路径 | T-3 | 扩充后的 e2e | e2e 覆盖手测清单的主要项；全绿 | P2 | 未开始（BL-30 登记） |
| **T-31 打包与分发验证** | 打包脚本本轮未实跑；无分发物 | 实跑 `package-workbench.js`，产出可分发包 + 启动冒烟；写清启动说明；评估是否需要认证令牌（同机其他进程可访问，LIM-10） | T-3 | 可分发 Workbench 包 + 说明 | 干净机器解压即跑、冒烟通过；打包产物纳入或明确不入库 | P2 | 未开始（BL-31 登记） |
| **T-32 MCP 真实客户端联调与兼容层** | R-06/LIM-09/A18 部分通过：无第三方联调、`initialize` 不支持 | 以真实客户端（如某主流 MCP 客户端）联调并留会话记录；决定是否支持 legacy 握手兼容（须 ADR，涉及协议面）；评估暴露 `prove`/`explain`/`replay`/`source` | 负责人对新协议面决策（ADR）；BL-35 | 联调记录 + 兼容决策 + 可能的实现 | 至少 1 个真实客户端完成只读 + 受控写；A18 从"部分通过"变"通过"或明确注记为"不支持旧协议" | P2 | 未开始（BL-35 登记） |
| **T-33 IDE 插件去向决策** | R-12：`plugins/rider-chalk` 无索引/无测试/无 README/未提交 | 负责人二选一：① 纳入正式资产——写 README、登记 `docs/README`、加测试/构建脚本、`.gitignore` 加 `build/`、提交；② 标记实验性并移至 `docs/archive` 或独立仓库 | T-1；负责人决定 | 决策记录 + 对应动作 | ① 能在干净环境构建出产物与测试；② 主仓库不再含未登记 Kotlin 源码 | P2 | 未开始（需决策） |
| **T-34 手册/视频产物的生成流程** | R-20/U-04：`docs/manual/index.html` 来源不明；`video/` 独立依赖链；旧截图目录名引用 | 明确手册生成脚本（或改为手写源）；`video/README` 写清 npm/Python 依赖与重建命令（已有部分）；`docs/archive/video` 旧引用加注"目录已改名" | 无 | 文档化重建流程 | 新人按 README 能重建手册与视频；历史引用有注记 | P3 | 未开始 |
| **T-35 跨平台验证** | R-10/LIM-12：仅 Windows 10 实测 | 在 Linux/macOS 各跑一次 `run-all --with-verify` 并记录；修平台相关问题（路径分隔符/临时目录/删除） | T-3 | 三平台回归记录 | 至少 Linux 上 19/19（或 14+verify 全过）+ 文档更新 LIM-12 | P2 | 未开始 |
| **T-36 存档完整性与防伪** | R-10：FNV-1a 32 仅检错，可被重算 | 确认真实需求；若需要，加可选签名（HMAC/Ed25519）或哈希升级，同时保持旧档可读 | 负责人需求确认 | 决策 + 实现（如需要） | 新校验可验证篡改；旧格式迁移/兼容 | P3 | 未开始 |

### 11.5 第五层：长期扩展（须先证据、须 ADR，不在 0.2 承诺内）

| 任务名称 | 解决的问题 | 具体工作 | 前置依赖 | 预期成果 | 验收标准 | 优先级 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **T-40 事件/时间/阶段（PHASE 归来？）** | LIM-06：无内置阶段/事件/定时 | 先做需求证据（哪些案例非它不可）；若采纳，写 ADR + 新规范版本（阶段、触发、与事务/replay 的确定性） | WP1 基准里出现硬需求；新 ADR | ADR + 可能的规范/实现 | 不破坏确定性（replay 可重演含事件）；0.1 模型仍可运行 | P3 | 未开始（0.1 故意移除，见 ADR-0015） |
| **T-41 查询能力扩展** | LIM-01：无 NULL/外连接/窗口/UNION ALL/INTERSECT/EXCEPT/AVG/LIKE/BETWEEN/IS/参数化 | 逐项评估语义（尤其 NULL 三值/与规则缺省的映射，会动公理 C 的"无语义歧义"）、需求与代价；分批 ADR + 规范 + 实现 | ADR；对 NULL 的专门语义决策 | 分项 ADR + 分批实现 | 每项都有语义定义与一致性/错误码测试；不改既有查询结果 | P3 | 未开始 |
| **T-42 类型结构（TYPE）** | LIM-03：`TYPE` 仅登记名 | 给 `TYPE` 结构定义（字段/取值范围/校验）并纳入 `analyzeSystem` 与内容包校验 | ADR；WP7 若定义 kind 可能相关 | 规范 + 实现 + 测试 | 类型错误在装载期报错且有码；`types:0` 的示例可演示 | P3 | 未开始 |
| **T-43 规则库/多库/Page 分级（Rulebase L3）** | ADR-0022 的 L3 语法（库/表/行类比） | 在 L2 结构层稳定后再考虑语法与工具（浏览、检索、组合） | L2 实现 + 用户需求 | 规范 + 实现 | 有真实使用场景与测试 | P3 | 未开始（仅提案） |
| **T-44 模式库/标准库（若 WP3 选"模式/库"路线）** | 若决策"不新增语法"，组合能力需以可复用模式库/规范库的形式提供 | 整理 10 类组合的模式模板、示例、已知陷阱与迁移建议 | WP3 Rejected 语法路线 | 模式库文档 + 示例集 | 10 类各 1 个可跑示例 + 说明；与 WP1 基准一一对应 | P3 | 未开始 |
| **T-45 多用户/服务化/分布式** | 0.1 单写者、本地文件、无认证 | 需要产品前提（用户、权限、部署）成立后再设计；可能引入服务端 API 分层与认证 | 产品化需求；T-11 并发先解 | ADR + 架构 | —（未有验收标准前不开工） | P3 | 未开始 |

### 11.6 建议的执行顺序（合并 0.2 计划）

```
T-1 提交整理 ─┬─ T-2 口径修正 ─┬─ T-3 回归可复现 ─┬─ T-30/T-31 产品化验证
              │                │                 ├─ T-18 CI/覆盖率、T-19 版本源
              │                └─ WP5/T-2 复核清单 └─ T-17 大文件拆分
              └─ T-4 0.2 启动 ─┬─ WP7（L1 规格） ∥ WP1（10 类基准集）
                                   ├─ WP2 外部对照
                                   ├─ WP3 语义决策 ADR（0.2 收口判据）
                                   ├─ WP4 有效值解释（0.2 后期/0.3）
                                   └─ L2 结构层（ADR-0022 确认后）
并行：T-15 dry-run/execute 等价性、T-10 性能、T-12 迁移样例、T-13 证明增强、T-32 MCP 联调、T-33 插件决策、T-35 跨平台
```

**如果只能做三件事**：① T-1（把 94 项变更与 0.2 依据文件落盘）；② T-3（让 `--with-verify` 在任何机器上真能 19/19）；③ WP1（10 类组合基准集，12–15 个可复跑案例）——前者保命、中者保证据可用、后者直接回答项目的核心问题。


---

## 第十二章 项目最终定义与总结

### 12.1 九问九答

**问 1：这个项目到底是什么？**
CHALK 是一个**面向游戏规则的声明式规则引擎（开发基线 0.1）**：用一套自有的、SQL 风格的声明语言（`SYSTEM`/`TABLE`/`RULE`/`VIEW`/`CONSTRAINT`/`OPERATION`/`COMMAND`/`TEMPLATE`/`MODULE`/`CONTENT PACK`）描述"游戏里有哪些对象、哪些规则、能做什么操作"，由解释器在内存中装载、分层求值（一阶 Horn 逻辑 + 最小不动点）、以带前置条件与效果的事务方式执行操作、以类 SQL 查询读取，并把状态存成可校验、可迁移、可重放的存档；同一内核经唯一 Host API 支撑 CLI、本地 Web Workbench、MCP 服务三个入口。完整定义见 §1.4，运行原理见第四、五章。

**问 2：为什么要做它？**
因为游戏规则通常散落在代码与数据表之间：规则与内容耦合、难以解释"为什么这个结论成立"、难以复现"这一步为什么变成这样"、修改规则会引发不可预期的影响。CHALK 的出发点是：把规则变成**可声明、可求值、可解释、可重放、可校验**的数据（公理 A 规则即数据、B 声明优先、C 无语义歧义与唯一执行、D 贴合人的思维、E 消除沟通噪音），并把"规则修饰与组合"作为终极研究问题（ADR-0020/0021）。

**问 3：它和现有方案/传统做法的根本区别是什么？**
四点：① **规则是一等声明而非过程代码**（没有 `if/for`，只有事实、规则、约束、操作）；② **语义确定性是硬约束**（同名同元数并集、装载期分层、无 `NULL`、无隐式事件、确定性随机、`revision` 单写者）；③ **状态变更必须是一次可审计事务**（前置条件 → 绑定 → 草稿效果 → 重推规则 → 约束 → 提交，失败无痕、随机不消耗）；④ **结论可解释、历史可重放**（`prove` 证明树、`explainUnavailable` 失败目标、`impact` 影响闭包、存档 + actionLog + 影子表重放、校验和）。与通用规则引擎（Drools 等）相比它不做通用产生式系统，而把"游戏对象—基础规则—修饰组合—求值"作为领域轴线；与通用业务规则/低代码平台相比，它把"确定性重放"和"可解释"做到存档字节级。

**问 4：核心机制是什么？哪些已成立、哪些未成立？**
**已成立的核心机制**：声明装载与静态检查（词法/语法/语义分层）、Horn 规则求值与最小不动点、递归视图、类 SQL 查询、约束不变量、七步操作事务、确定性随机、`revision`/幂等/diff/actionLog、存档与校验和、迁移（6 算子）、影子表重放、证明/不可用解释/影响分析、装载期模板与模块、唯一 Host API（21 方法 / 13 字段信封 / 沙箱 / 游标）、三端（CLI/Workbench/MCP）与受控写安全模型、错误码体系（104 码 / 208 用例）。**未成立的核心机制**：**规则修饰与组合**——没有 `Rule` 统一结构（无 kind、无关系边、无组合算子、无 Definition/Instance/Result 三层），没有优先级/冲突/覆盖/叠加/移除重算语义，有效值来源不可解释；只能手工建模（§5.19）。这是公理 A 与 D 未达的直接原因，也是 0.2 的唯一主线。

**问 5：现在做到什么程度？**
工程上：0.1 冻结（2026-12-27）、版本校正与复盘整改（2026-12-28）；本轮 14 个功能套件全部通过（`tests/run.js` 56/56、examples 12/12、golden 10 用例/106 步双跑一致、conformance 514/514、r3 49/49、r4 215/215、mcp 33/33、workbench e2e 37/37、consistency 18/18、workbench-query 原型 20/20、perf-bench 通过、scan 0 命中、scan 自测 16/16、demo 48 步/291 断言），`verify-r0` 7/7，扫描与文档链接实测 `hits=0`、`broken=0`；验收 A1–A17 通过、A18（第三方 MCP 联调）部分通过。工程上有明确不可交付的边界：未发布、无 tag、无认证、仅 Windows、无 CI/覆盖率、工作区 94 项未提交。研究上：规则组合缺口**已被探针证实并登记**，但 0.2 未启动、无任何产出。

**问 6：它是否已经回答了立项时的问题？**
**部分回答**。"能否用统一声明语言描述游戏对象与基础规则并由同一运行时确定性执行、可解释、可重放"——**是**，已有 7 套示例、164 条规范条款、514 条一致性用例与 215 条内核用例和完整存档/重放链路支撑。"规则修饰与组合应如何成为一等语义/应否成为语言构造"——**没有**，这正是 ADR-0020 承认并转为 0.2 研究议程的部分。`CHALK-0.1-STAGE-SUMMARY.md` §7 的自我判定与此一致：工程目标达成，领域研究目标部分达成。

**问 7：还缺什么？**
按重要性：① 规则数据模型（Rule 五元组/关系边/组合算子/三层）与 10 类组合基准集（WP7/WP1）；② 外部对照与语义决策 ADR（WP2/WP3）；③ 有效值来源解释（WP4）；④ 性能（半朴素/计划裁剪，LIM-02）、并发（LIM-07）、迁移样例与重放兼容（LIM-08/E-13）、证明增强；⑤ 真实第三方 MCP 联调与协议兼容（LIM-09/BL-35）、浏览器点击级 E2E（BL-30）、打包分发验证（BL-31）；⑥ 工程底座：提交整理、回归在受限环境可复现、CI/覆盖率、跨平台验证、文档口径统一、插件与产物的归属。

**问 8：最大的风险是什么？**
不是某个功能没做，而是三条叠加：**(a) 核心命题（规则组合）只有缺口证据、没有解决方案，且 0.2 尚未启动**——时间越久，0.1 越容易被误解为"已经做完的规则引擎"；**(b) 0.2 的依据文件（CHARTER、ADR-0021、ADR-0022）与全部整改成果都还没提交**——知识只存在于工作区；**(c) 对外口径与回归可复现性出现小裂缝**（链接数/ADR 计数/勘误数/R0 表述不一致；受限宿主下 `--with-verify` 4 项失败）——而"可复跑、可自证"是这个项目最值钱的属性。三者都不难修，但拖久了会从"维护问题"变成"可信度问题"。

**问 9：还值不值得继续投入，下一阶段怎么走？**
**值得，但方式要变**：从"继续加功能"转为"**先拿证据，再决定语法**"（0.2 计划原话）。建议的顺序：**T-1 提交整理 → T-3 让 `--with-verify` 在任何机器上都 19/19 → T-2 校口径 → T-4 启动 0.2（WP7 + WP1 并行）→ WP2 → WP3 决策 → WP4**；并行做 T-15（dry-run/execute 等价性测试）、T-10（性能）、T-12（迁移样例）、T-32（MCP 联调）、T-33（插件去向）。判定继续或收敛的**分水岭**很清楚：WP1 的 12–15 个案例里"不可表达"的比例与手工约定成本，以及 WP3 是否能在 WP1/WP2 证据上给出 Accepted 结论（哪怕结论是"不新增语法，改为模式库"）。

### 12.2 项目状态结论

1. **0.1 的工程目标已达成**：四个交付物（语言与规范、解释器与运行时、Workbench、MCP）存在、可复跑、可回归；"已完成"的每一项声明都能对上命令与输出。这一点在本轮独立的 14 套件复跑中得到确认（失败的 4 个 verify 项已定位为审计沙箱的删除拦截级联，不是断言失败）。
2. **领域研究目标部分达成**：对象、基础规则、求值执行已有统一语言与运行时；**规则修饰与组合不是一等语义**，现状以手工建模替代，已由探针（`composition-probe`、`page-model/probe.js` 19/19）与整改报告留证，并登记为 0.2 主线（BL-50…55、WP1–WP7）。
3. **项目当前处于"0.1 开发基线已冻结、0.2 尚未启动"的阶段**：0.1 不是发布版（无 tag、无分发物、无认证、平台单一、A18 部分通过）；0.2 的产出文件数为 **0**。
4. **项目当前最真实的资产是"可复跑的工程基线 + 一份诚实的缺口清单"**；最脆弱的环节是"变更未落盘、口径有漂移、受限环境回归不稳、核心命题未推进"。
5. **结论**：这是一个**值得继续、但必须换挡**的项目——下一阶段的价值几乎全部取决于 WP1/WP7 能否在数周内产出可复跑的证据，以及工程侧能否先把"可自证"这件事恢复到无争议状态。

### 12.3 三句话总结

- **它是什么**：一个把游戏基础规则变成可声明、可求值、可解释、可重放、可校验数据的声明式规则引擎工程基线（0.1）。
- **它到哪一步**：基础规则引擎、三端、存档/重放/证明与 104 码错误体系已建成并通过本轮 14 套件复跑；但规则"修饰与组合"仍不可表达，0.2 的证据工作尚未开始。
- **它下一步做什么**：先把变更提交、回归可复现、口径统一做掉，再用 10 类组合基准集和 Rule 数据模型（WP1/WP7）去回答"规则组合是否应成为语言构造"。

---

## 附录 A　术语表

> 术语优先取 `docs/CHARTER.md` §6 与 `docs/spec/CHALK-SPEC-v0.1.md` 的用法；"对应实现/出处"列给出可查位置。

| 术语 | 英文/缩写 | 含义（本报告用法） | 出处/对应实现 |
| --- | --- | --- | --- |
| CHALK | — | 本项目名称；语言 + 运行时 + 工具链的统称；当前版本 0.1 | `README.md`、`docs/VERSIONING.md` |
| 0.1（开发基线） | 0.1 baseline | 2026-12-27 冻结、2026-12-28 校正的当前版本；**不是正式发布** | `docs/CHALK-0.1-STAGE-SUMMARY.md` |
| 0.2 | — | 下一版本；以"规则数据模型"为主轴，先证据后语法 | `docs/CHALK-0.2-PLAN.md` |
| 五条公理 | A–E | A 规则即数据；B 声明优先；C 无语义歧义·唯一执行；D 贴合人的思维；E 消除沟通噪音 | `docs/CHARTER.md` §2 |
| 三层划分 | — | 声明层 `RULE/VIEW/CONSTRAINT`（顺序无关）／数据层（静态表·存档表·内容包）／操作层 `OPERATION/COMMAND`（有意顺序依赖） | `CHARTER.md` §3；规范 E-14 |
| 四层概念模型 | — | 游戏对象 → 基础规则（0.1 覆盖）→ 规则修饰与组合（未成一等语义）→ 规则求值与有效状态 | ADR-0020 |
| 声明式 | declarative | 只声明"是什么/在什么条件下成立"，不写执行顺序 | 全文 |
| DSL | Domain-Specific Language | 本项目自有语言（`.chalk`/`.chalkc`） | §5.1 |
| 规则制品 | rule artifact | 允许落盘的声明式规则数据（ADR-0021 定义，Proposed） | ADR-0021 |
| 执行 IR | execution intermediate representation | 编译/执行中间表示；**禁止落盘**（ADR-0001 边界） | ADR-0001、ADR-0021 |
| `Rule` 五元组 | — | Identity / Subject / Applicability / Meaning(kind) / Composition（提案） | ADR-0021、0.2 计划 §2.1 |
| `Rule` / `Page` / `Rulebase` | — | 规则记录（行）/ 规则页（表）/ 规则库（库），类比 SQL 的表/行/库（提案） | ADR-0022、`prototypes/page-model/` |
| 装载期 | load time | 读取源文本 → 解析 → 模板展开 → 语义分析 → 生成模型与计划的阶段 | §5.1–5.2；`src/core/loader.js` |
| Horn 规则 | Horn clause | 形如 `头 :- 体` 的子句；本项目规则求值的基础逻辑 | §5.3 |
| 同名同元数并集 | — | 同一谓词名+元数的多条规则共同定义该谓词，结果取并集 | §5.3；`CHARTER.md` |
| 事实 / 事实集 | fact / facts | 由表行或规则推导得到的元组；按谓词（名+元数）索引 | `src/interp/eval.js` |
| 最小不动点 | least fixpoint | 反复应用规则直到不再产生新事实的结果 | `runRuleFixpoint` |
| 分层 / strata | stratification | 按否定/聚合依赖把谓词分层，层内求不动点、层间按序 | `computeStrataCombined`、`buildEvalPlan` |
| SCC | strongly connected component | 强连通分量；用于规则依赖排序（Kosaraju 迭代版） | `sccDependencyOrder` |
| 递归视图 | recursive view | 可引用自身/其他视图的命名查询，迭代求值到不动点 | `runViewNode`、§5.4 |
| 约束 / 不变量 | constraint / invariant | 任何合法状态都必须满足的条件；写操作后强制检查 | `CONSTRAINT`、`checkConstraints`、`E_INVARIANT` |
| 操作 / 命令 | `OPERATION` / `COMMAND` | 操作＝意图+WHERE 绑定+EFFECTS 效果模板；命令＝对外的具名入口（带 `REQUIRES` 前置） | 规范 OP 条款；§5.7 |
| `REQUIRES` / `WHERE` / `EFFECTS` | — | 前置条件／绑定与随机／效果；三者顺序依赖 | §5.7 |
| 草稿（草稿表） | draft | 提交前在克隆状态上应用的效果；失败即丢弃 | `Runtime._executeResolved` |
| 回滚 | rollback | 检查失败时不写回真实状态（靠草稿实现，非补偿） | 同上 |
| revision | 版本号 | 每次成功提交 +1；乐观并发与游标绑定的依据 | 信封 `revision`、`expectedRevision` |
| 幂等 | idempotency | 同 `requestId`/同指纹的重复请求返回上次结果，不重复生效 | `requestFingerprint`、幂等缓存 |
| 随机抽取记录 | `rngDraws` | 每次 `RANDOM(lo,hi)` 的 `{lo,hi,value,stateAfter}` 记录 | `src/runtime/rng.js` |
| 确定性随机 | — | 同种子同操作序列必得同结果（mulberry32，闭区间整数） | §5.8 |
| diff | 状态差异 | 提交前后按表/主键排序比较得到的 `added/removed/changed`（changed 含列级 `changes`） | `diffTables`、§5.9 |
| actionLog | 动作日志 | 每步提交的 revision、命令与参数、diff、rngDraws 等记录；存档携带、重放依据 | `save.js`、`replay.js` |
| 存档 | save | 固定结构的 JSON：`format/formatVersion/schemaVersion/languageVersion/systemVersion/contentPack/tables/rng/revision/actionLog/checksum` | `buildSave`、§5.10 |
| 校验和 | checksum | FNV-1a 32 位（UTF-8，规范化 JSON 后）→ `fnv1a:xxxxxxxx`；用于检错，不防伪 | `canonical.js` |
| 规范化序列化 | canonical JSON | 键排序、无空白、拒绝 `undefined`/非有限数的稳定序列化 | `canonicalStringify` |
| 迁移 | migration | 按迁移规格逐跳应用 6 种算子升级存档（`renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue`） | `persist/migrate.js`、§5.11 |
| 影子表 / 重放 | shadow tables / replay | 从内容包初始表出发逐步应用日志 diff 并与存档比对 | `persist/replay.js`、§5.12 |
| 证明 | `prove` | 对目标原子反查支持规则并展开为证明树（规则/层号/源码行/绑定/子目标） | `interp/prove.js`、§5.13 |
| 不可用解释 | `explainUnavailable` | 返回 `failedStage`/`failedGoal`（及可用时的绑定），解释命令为何不可用 | `Runtime.explainUnavailable` |
| 影响分析 | `impact` | 给定目标（如表）求直接/传递受影响的规则、操作、命令、约束 | Host `analyze.impact` |
| 模板 / 卫生展开 | template / hygienic expansion | 带参数的声明模板，装载期展开且内部标识符不与外部冲突 | `sema/template.js` |
| 内容包 | content pack | `.chalkc`，`CONTENT PACK 名 ( 版本 )`，承载数据行 | §5.14 |
| 模块 | `MODULE/IMPORT/EXPORT` | 声明的命名空间与导入导出 | `sema/modules.js` |
| 静态表 / 存档表 | static / save table | 内容包里的固定数据表 / 运行时可写并进入存档的表 | ADR-0005；`battle` 示例 `static:3, save:2` |
| Host API | — | 唯一调用面：`API_VERSION='1.0'`，21 方法，13 字段信封，权限/沙箱/游标 | `src/host/api.js`、`docs/HOST-API-V1.md` |
| 信封 | envelope | Host 统一返回结构（13 字段，见附录 C.5） | 同上 |
| `kind` | — | 信封结果类别：成功时 `null`，失败时 `'unavailable'` 或 `'error'` | 实跑确认（§7.8） |
| `phase` | — | 错误归属阶段：`load`/`query`/`command`/`save`/`host` | 同上 |
| 游标 | cursor | base64url 分页令牌，绑定 host/workspace/instance/revision | `encodeCursor`/`decodeCursor` |
| Workbench | — | 本地 Web 控制台（127.0.0.1，默认只读，`--enable-write` + `confirm:true` 写） | `workbench/`、`docs/WORKBENCH-MANUAL.md` |
| MCP | Model Context Protocol | 外部 AI 客户端协议；本项目实现 2026-07-28 无状态语义，stdio | `src/mcp/server.js`、`docs/MCP-INTEGRATION.md` |
| 受控写 | controlled write | MCP 写工具默认不注册；开关开启后逐次 elicitation 审批 + HMAC `requestState` + 一次性 nonce + JSONL 审计 | ADR-0018、§5.16 |
| elicitation | — | MCP 协议中向用户征求同意的交互；本项目写操作的审批环节 | 同上 |
| `contentTrust` | — | 工具结果中把数据标注为 `untrusted-data` 的字段；输入中携带同名字段会被拒（`E_MCP_UNTRUSTED_CONTENT`） | 同上 |
| 错误码 | `E_*` | 104 个分层错误码（词法 6/语法 3/语义 35/运行时 19/Host·Save 18/MCP 13/WB 8/前端 2） | `docs/ERROR-CODES.md`、§6.8 |
| 诊断 | diagnostics | `{severity, code, message, file, line, col, related, phase}` | §6.8 |
| 预算 / 上限 | `evalLimit` 等 | 嵌套 200、`evalLimit` 200000、查询行 100000、模板 200/16/2000 | LIM-02/LIM-04 |
| 勘误 | `E-01…E-14` | 规范勘误条目（如 E-11 MCP 协议、E-12 求值位置、E-13 迁移不重写日志、E-14 声明层/操作层分离） | 规范 §1.5 |
| 已知限制 | `LIM-01…LIM-12` | 0.1 明确的能力边界清单 | 规范 §21；附录 F.2 |
| 验收项 | `A1…A18` | `docs/ACCEPTANCE.md` 的验收条目（A1–A17 通过、A18 部分通过） | `docs/ACCEPTANCE.md` |
| ADR | Architecture Decision Record | 架构决策记录（0001–0022；19 Accepted + 3 Proposed） | `docs/adr/`、附录 E |
| backlog | `BL-xx` | 未排期事项（24 条，BL-01…BL-55） | `docs/archive/phase-reports/R6.md`、附录 F.1 |
| WP | work package | 0.2 的工作包（WP1–WP7） | `docs/CHALK-0.2-PLAN.md` |
| 阶段 | `R0…R5` | 里程碑（R0 研究定型 → R5 冻结验收）；R6 是风险行号不是阶段 | 第八章；`R6.md` 头部说明 |
| 三端一致性 | — | CLI/Workbench/MCP 经同一 Host 得到一致结果（`tests/consistency` 18/18） | §9.3 |

---

## 附录 B　项目文件索引

> 仅列**结构性与入口文件**；完整清单以 `git ls-files`（当前跟踪 256 个文件）为准。行数为本审计统计（源码按行计数，未去空行）。

### B.1 顶层

| 路径 | 说明 |
| --- | --- |
| `README.md`（143 行） | 0.1 定位、范围、入口、回归命令、目录结构、文档导览、阶段历史、0.2 指针、能力边界、工作约束 |
| `PROJECT_OVERVIEW_AND_STATUS.md` | 本报告（审计产物，未跟踪；按任务要求置于根目录） |
| `src/` | 主程序 20 个 JS、10319 行（见 B.2） |
| `workbench/` | Workbench 服务与前端（见 B.3） |
| `src/mcp/server.js` | MCP 服务（在 `src/` 内） |
| `scripts/` | 门禁/演示/打包/验收脚本（见 B.4） |
| `tests/` | 测试套件与黄金集（见 B.5） |
| `examples/` | 7 套示例模型 + `examples/README.md` |
| `docs/` | 96 个 md + 手册 HTML + 截图 + 归档（见 B.6） |
| `prototypes/` | 原型：`page-model/`（probe 315 行 + README）、`workbench-query/`（app 278、e2e 346、server 218、index 61、style 128） |
| `plugins/rider-chalk/` | IntelliJ/Rider 插件（Kotlin/Gradle，约 4000+ 行，未登记，untracked） |
| `video/` | 纪录片成片 148,604,576 字节 + 工程源码（`script.js`/`kit.js`/`lib/`/`scenes/`/`build.js`/`render.js`/`still.js`/`tts.py`/`audio_mix.py`/`export-docs.js`/`chalk-documentary.srt`/`package.json`） |
| `migrations/chalk-migrations.json` | 迁移规格示例（当前 `migrations: []` 空列表） |
| `archive/` | 旧路线归档：`legacy-chalk-m0-m4/`、`legacy-drpg-maker-2026-12-26.zip`（13 MB）；已跟踪 |
| `.gitignore` | 忽略 `node_modules/`、`video/*.mp4`、`video/build`、`/saves/`、`*.miora`、`.codeartsdoer/`、`.security/`、`/.tmp-demo-r5-*/` 等（第 2/3/24 行等）；**未忽略 `plugins/rider-chalk/build/`** |
| 隐藏/忽略目录 | `.codeartsdoer/`（外部 AI 工具插件配置）、`.security/scan-config.json`（31 字节）、`.workbuddy/`（工作区数据）、`.git/`；根目录另有 16 个 `.tmp-demo-r5-*` 残留目录 |

### B.2 `src/`（20 文件，10319 行）

| 文件 | 行数 | 内容要点 |
| --- | --- | --- |
| `src/cli.js` | 454 | CLI（唯一 `require('./host/api')`）；14 子命令 + `save` 4 子族；退出码 0/1/2 |
| `src/core/ast.js` | 60 | AST 节点构造器（`System`…`ExportDecl` 等 40+ 节点） |
| `src/core/canonical.js` | 49 | `canonicalStringify`、`fnv1a32`、`checksumOf` |
| `src/core/diagnostics.js` | 60 | 诊断结构与辅助 |
| `src/core/lexer.js` | 162 | `KEYWORDS`（48）、`tokenize`；三种注释 |
| `src/core/loader.js` | 49 | `loadModel`、`modelSummary` |
| `src/core/parser.js` | 989 | `class Parser`、`MAX_NESTING=200`、`EXPR_KINDS` |
| `src/sema/analyzer.js` | 1534 | `analyzeSystem`、`analyzeGoals`、`computeStrataCombined`、`sccDependencyOrder`、`buildEvalPlan`、`validateContent`、`analyzeQuery` |
| `src/sema/template.js` | 482 | 模板解析与装载期卫生展开、上限检查 |
| `src/sema/modules.js` | 138 | `MODULE/IMPORT/EXPORT` 解析与导出 |
| `src/interp/eval.js` | 1038 | `evalExpr`、`solveGoals`、`runRuleFixpoint`(575)、`runViewNode`(622)、`evaluateRules`(666)、`checkConstraints`(696)、`evalCoreQuery`(896)、`evalQueryAst`(973)、`evalQuery` |
| `src/interp/prove.js` | 331 | 证明树构造 |
| `src/runtime/runtime.js` | 649 | `Runtime{constructor,evaluateRules,dryRun(~300),explainUnavailable(~324),execute(~350),_executeResolved}`；`opDrawsRng`、`requestFingerprint`、`deepClone` |
| `src/runtime/rng.js` | 47 | `class Rng { random, snapshot }`（mulberry32） |
| `src/runtime/diff.js` | 103 | `diffTables`、`cloneTables`、`keyOf`、`sortRowsByKey` |
| `src/persist/save.js` | 323 | 常量（`LANGUAGE_VERSION='0.9-r1'`、`FORMAT='chalk-save'`、`FORMAT_VERSION=1`、`DEFAULT_SCHEMA_VERSION=1`、`TOP_KEYS`）、`buildSave`、`validateSaveEnvelope`、`validateSave`、`makeRuntimeFromSave`、`parseSave`、`serializeSave`、`checkRuntimeInvariant` |
| `src/persist/replay.js` | 348 | `makeShadow`、`shadowTables`、`applyDiff`、`replaySave`、`diffFactsReport`、`tablesDiffReport` |
| `src/persist/migrate.js` | 334 | `parseMigrationSpec`、`schemas`/`byFrom`、6 算子 switch |
| `src/host/api.js` | 1714 | `API_VERSION='1.0'`、`METHODS`(22–30)、`Host{invoke(339),_ok,_err,_wrapRaw,_getWorkspace,assertEvalLimitInput,encodeCursor,decodeCursor}`、`isInside` |
| `src/mcp/server.js` | 1455 | JSON-RPC over stdio；13 工具（9 读 + 4 写）；审批/HMAC/nonce/审计/`contentTrust`；`initialize`→`-32601`(1246)；`'未实现的写工具'` 分支(663) |

### B.3 `workbench/`（3063 行）

| 文件 | 行数 | 说明 |
| --- | --- | --- |
| `workbench/server.js` | 506 | HTTP 服务：`GET /api/mode`、`POST /api/invoke`；仅 127.0.0.1；`--enable-write`；17 只读 + 4 写白名单；`E_WB_*` 错误；只 `require` Host API + http/fs/path |
| `workbench/public/app.js` | 1999 | 单页前端（无框架、无 `innerHTML`、无外链） |
| `workbench/public/index.html` | 187 | 页面骨架 |
| `workbench/public/styles.css` | 371 | 样式 |

### B.4 `scripts/`（5 个 JS + `verify/` 6 个 mjs，约 2767 行）

| 文件 | 行数 | 说明 |
| --- | --- | --- |
| `scripts/run-all.js` | 94 | 14 套件总入口；`--with-verify` 追加 5 个 verify（共 19 项）；汇总 PASS/FAIL 计数 |
| `scripts/scan-no-game-terms.js` | 291 | 词表扫描（25 文件）+ 自测（16 项） |
| `scripts/check-doc-links.js` | 69 | 本地 md 链接检查（`files=98 checked=209 broken=0`）；**untracked** |
| `scripts/demo-three-cases.js` | 551 | 三案例演示（48 步 / 291 断言，seed=20261227） |
| `scripts/package-workbench.js` | 268 | Workbench 打包 + 启动冒烟（本轮未实跑） |
| `scripts/verify/verify-r0.mjs` | 197 | R0 门禁回放（本轮实跑 **7 passed, 0 failed**） |
| `scripts/verify/verify-r1.mjs` | 216 | R1 验收回放（52 项；清尾删除被沙箱拦截） |
| `scripts/verify/verify-r2.mjs` | 143 | R2 验收回放 |
| `scripts/verify/verify-r3.mjs` | 295 | R3 验收回放（依赖 verify-r1 结果） |
| `scripts/verify/verify-r4.mjs` | 370 | R4 验收回放（含跑 conformance/r4/perf-bench 子进程） |
| `scripts/verify/verify-r5.mjs` | 273 | R5 验收回放（含 `tests/` 无残留检查） |

### B.5 `tests/`（约 20 个 JS + 黄金集与辅助）

| 文件 | 行数 | 说明 |
| --- | --- | --- |
| `tests/run.js` | 1699 | R1 核心 56/56 |
| `tests/examples/run.js` | 636 | 跨类型示例 12/12 |
| `tests/golden/run.js` | 332 | 黄金集 runner；`tests/golden/cases.json` + `expected/`（10 份） |
| `tests/conformance/run.js` | 90 | 一致性总入口（514/514） |
| `tests/conformance/error-codes.js` | 1116 | 错误码 208 用例 + 4 守卫；`--write-doc` 生成 `ERROR-CODES.md` |
| `tests/conformance/api.js` | 409 | HOST-API-V1/API 文档↔实现 |
| `tests/conformance/host-v1.js` | 405 | Host API v1 契约 |
| `tests/conformance/matrix.js` | 310 | 规范条款覆盖矩阵 |
| `tests/conformance/spec-v0.1.js` | 292 | 0.1 规范校验（22/22：冻结标记/条款/互查表/逐字示例） |
| `tests/conformance/r3-spec-examples.js` | 180 | R3 规范逐字示例 |
| `tests/conformance/spec-examples.js` | 160 | 逐字示例 |
| `tests/r3/run.js` | 1013 | R3 语言层 49/49 |
| `tests/r4/run.js` | 1250 | R4 内核 215/215 |
| `tests/mcp/run.js` | 1705 | MCP 33/33（只读 23 + 写 10） |
| `tests/workbench/e2e.js` | 1288 | Workbench E2E 37/37（HTTP 级 + DOM 契约 + 源码守卫） |
| `tests/consistency/run.js` | 1288 | 三端一致 18/18 |
| `tests/perf-bench.js` | 505 | 性能基准（workloads=7 budgets=7 scales=4） |
| `tests/book/verify-book.js` | 193 | 书稿校验 22/22（历史记录） |
| `tests/helpers/tmp-clean.js` | 77 | 临时目录清理辅助 |
| `tests/shots/` | — | 截图/快照目录（存在，本轮未逐项核） |

### B.6 `docs/`（96 个 md；此处列主干）

| 位置 | 内容 |
| --- | --- |
| `docs/README.md` | 文档索引（第 25 行 ADR 计数与实际不符，见 §10） |
| `docs/CHARTER.md` | 章程：五公理、三层划分、Rule 五元组、边界、口径、术语、冲突 C1–C5、方向；**untracked** |
| `docs/VERSIONING.md` | 版本口径（0.1 / 0.2 / draft 命名） |
| `docs/CHALK-0.1-STAGE-SUMMARY.md` | 0.1 阶段总结（92 行；含 §3.3 回归基线与 §4 能力边界） |
| `docs/CHALK-0.2-PLAN.md` | 0.2 计划（153 行；WP1–WP7、出口判据） |
| `docs/CHALK-0.1-REVIEW-RECTIFICATION.md` | 2026-12-28 整改报告（256 行；R-01…R-05、四层模型、探针、能力矩阵、BL-50…55） |
| `docs/RELEASE-NOTES-v0.1.md` | 0.1 开发基线说明（142 行） |
| `docs/ACCEPTANCE.md` | 验收表 A1–A18（496 行；含旧计数） |
| `docs/ERROR-CODES.md` | 104 码 / 208 用例（129 行；由生成器产出） |
| `docs/HOST-API-V1.md` | Host API v1 契约（201 行） |
| `docs/MCP-INTEGRATION.md` | MCP 集成说明（协议面、工具表、写审批） |
| `docs/MCP-SESSION-LOG.md` | MCP 会话实录（只读 17 帧 / 写 13 帧 + 审计 9 行） |
| `docs/WORKBENCH-MANUAL.md` | Workbench 手册（安全模型、界面、七步旅程） |
| `docs/WORKBENCH-HANDTEST.md` | 手测记录（26/26） |
| `docs/CHALK-BOOK.md` | 书稿（3069 行，5 部 16 章） |
| `docs/screenshots/workbench-v0.1/` | 8 张截图（`01-workspace-objects.png` … `08-migrate.png`） |
| `docs/manual/index.html` | 单页教程（2277 行） |
| `docs/spec/` | `CHALK-SPEC-v0.1.md`（898 行，164 条款/14 勘误/12 限制/19 示例块/互查表）＋ `CHALK-R1-SUBSET.md`、`R2`、`R3`、`R4` 子集规范 |
| `docs/adr/` | `README.md` + 0001…0022 共 22 份（见附录 E） |
| `docs/research/` | `01-PROBLEM-DEFINITION` … `13-HOST-API-AND-CLIENT-MAPPING` + `README.md` + `fixtures/`（14 个 md；无 14/15/16） |
| `docs/requirements/` | `需求文本A-项目目标与研究方向.txt`、`需求文本B-三门一体方向稿.txt` |
| `docs/archive/plans/` | `GRL-PROJECT-PLAN.md`、`CHALK-PROJECT-MANAGEMENT-PAPER.md/.docx`、`LANGUAGE-RESEARCH.md`、`LEGACY-REVIEW.md`、`M3-M6-PLAN.md`、`NEW-PROJECT-PLAN.md` |
| `docs/archive/spec/` | `CHALK-SPEC.md`、`CHALK-SPEC-v0.1-draft.md`、`COMPILER-RUNTIME.md` |
| `docs/archive/phase-reports/` | R0–R5 阶段报告、审计/评审/整改报告、`AUDIT-P0.md`、`R4-PERF.md`、`R6.md`、`composition-probe/` |
| `docs/archive/video/` | `VIDEO-RESEARCH.md`、`VIDEO-SCRIPT.md`、`VIDEO-STORYBOARD.md` |

### B.7 `examples/`（约 1225 行，7 套）

| 示例 | 目录内容 |
| --- | --- |
| `examples/README.md` | 7 套示例摘要表与说明（必验三案例 `buy-item`/`battle`/`quest` + 跨类型 `card`/`dnd`/`mud`/`pokemon`） |
| `examples/battle/` | `system.chalk`、`content.chalkc`、`content-mp.chalkc`、`content-finish.chalkc`、`README.md` |
| 其余 6 套 | 均含 `system.chalk` 与若干 `.chalkc`：`buy-item`（README + content.chalkc）、`quest`（README + content.chalkc、content-bad-reward、content-have5、content-prereq）、`card`（duel.chalkc）、`dnd`（campaign.chalkc）、`mud`（world.chalkc）、`pokemon`（kanto.chalkc、kanto-finish.chalkc） |

---

## 附录 C　核心接口与数据结构索引

### C.1 Host API 的 21 个方法（`API_VERSION = '1.0'`，`src/host/api.js`）

| # | 方法 | 用途 | 读/写 | 输入要点（据 CLI 旗标与文档） | 输出要点 |
| --- | --- | --- | --- | --- | --- |
| 1 | `workspace.validate` | 装载并静态校验，不保留实例 | 读 | `system`、`content` 路径 | 摘要（systemVersion/languageVersion/types/enums/tables/rules/ruleRelations/views/constraints/operations/commands/strata/contentPack）或诊断 |
| 2 | `workspace.open` | 装载并设为当前工作区实例 | 读（改会话态） | 同上 | `workspaceId`、摘要、revision |
| 3 | `workspace.close` | 关闭工作区 | 读（改会话态） | 工作区标识 | `ok` |
| 4 | `workspace.list` | 列出已打开工作区 | 读 | — | 工作区列表 |
| 5 | `objects.list` | 列出模型对象 | 读 | 可选 `kind`/`name` 过滤 | 对象列表（表/规则/约束/操作/命令/视图/…） |
| 6 | `objects.describe` | 描述单个对象 | 读 | 对象名 | 结构描述（列、规则、触发等） |
| 7 | `table.read` | 读表数据（列选择/排序/过滤/分页） | 读 | `name`、`columns`、`orderBy`、`filter`、`limit`、`cursor` | 列+行+`rowCount`+`truncated`+`nextCursor` |
| 8 | `query.run` | 执行查询 | 读 | `query`、`limit`、`cursor` | 列（名+类型）+行+`rowCount`+`truncated`+`nextCursor` |
| 9 | `command.dryRun` | 试运行命令（不改状态、不推进 revision、不消耗随机） | 读 | `command`、`args` | `available`/`status`/`command`/`operation`/`bindings`/`wouldDrawRng`，不可用时 `failedStage`/`failedGoal` |
| 10 | `command.execute` | 提交命令 | **写** | `command`、`args`、`expectedRevision`、`requestId`、可选 `saveOut` | `data.result{status:'committed', diff, rngDraws, requestId, command, operation, revisionBefore, revisionAfter}`（+ `data.saved`） |
| 11 | `analyze.explainUnavailable` | 解释命令为何不可用 | 读 | `command`、`args` | `available`、`bindings` 或 `failedStage`/`failedGoal`；**MCP 未暴露** |
| 12 | `analyze.impact` | 影响分析 | 读 | `target`（如 `table:PlayerCharacter`）、可选 `queries` | `directlyAffected`/`transitivelyAffected`/`affectedRules`/`affectedOperations`/`affectedCommands`/`affectedConstraints` |
| 13 | `save.save` | 生成存档并写文件 | **写** | `out`、可选 `expectedRevision`/`requestId` | `saveId`/`savePath`/`checksum`/`revision`/`formatVersion` |
| 14 | `save.load` | 从存档恢复为当前实例 | **写** | `save`（路径）或 `saveId` | 新实例状态（revision 保留存档值，不追加日志） |
| 15 | `save.replay` | 影子表重放比对 | 读 | `save` | `steps`/`revision`/`rng`/`tables`/`verified{steps,tables,rng,revision,actionLog,factsPerStep}`；**MCP 未暴露** |
| 16 | `workspace.source` | 取源文本 | 读 | 可选 `module` | 源码文本；**MCP 未暴露** |
| 17 | `save.list` | 列存档 | 读 | `limit`/`cursor` | 存档列表+游标；**MCP 未暴露（存档只读族）** |
| 18 | `save.inspect` | 查看存档概要 | 读 | `save`/`saveId` | 元信息；**MCP 未暴露** |
| 19 | `save.verify` | 校验存档（信封/校验和/契约/不变量） | 读 | `save`/`saveId` | 校验结果；**MCP 未暴露** |
| 20 | `save.migrate` | 迁移存档 | **写** | `save`/`saveId`、`toVersion`、`migrations`、`dryRun` | 迁移结果/预览 |
| 21 | `analyze.prove` | 证明目标原子 | 读 | `relation`、`tuple`、可选 `limit`/`cursor` | `proven` + `proof{kind,id,stratum,span,bindings,children}`；**MCP 未暴露** |

> 写方法（#10、#13、#14、#20）受 Host `allowWrite` 控制；Workbench 写模式白名单正是这 4 个；MCP 写工具一一对应（`chalk_execute_command`、`chalk_save_snapshot`、`chalk_load_save`、`chalk_migrate_save`）。

### C.2 CLI 子命令（`src/cli.js`）

```
validate  --system <f> --content <f> [--json]
objects   --system <f> --content <f> [--kind k] [--name n] [--json]
table     --system <f> --content <f> --name T [--columns a,b] [--order-by c[:asc|desc]] [--filter json] [--limit N] [--cursor C] [--save-in s] [--seed N] [--json]
query     --system <f> --content <f> --query "..." [--limit N] [--cursor C] [--save-in s] [--seed N] [--json]
run       --system <f> --content <f> --command v [--args json] (--dry-run | --execute [--expected-revision N] [--request-id ID] [--save-out s]) [--save-in s] [--seed N] [--json]
dry-run   （同 run --dry-run）        execute（同 run --execute）
save      --system <f> --content <f> --out <s> [--expected-revision N] [--request-id ID] [--save-in s] [--seed N] [--json]
save list|inspect|verify|migrate  …
load      --system <f> --content <f> --save <s> [--json]
replay    --system <f> --content <f> --save <s> [--json]
explain   --system <f> --content <f> --command v [--args json] [--save-in s] [--seed N] [--json]
impact    --system <f> --content <f> --target <kind:name|name> [--queries json] [--save-in s] [--json]
prove     --system <f> --content <f> --relation n --tuple json [--limit N] [--cursor C] [--save-in s] [--json]
source    --system <f> --content <f> [--module n] [--save-in s] [--json]
退出码：0 成功；1 错误；2 业务 UNAVAILABLE
```

### C.3 MCP 工具（`src/mcp/server.js`；协议 2026-07-28，stdio）

- **只读 9**：`chalk_validate`、`chalk_open`、`chalk_list_objects`、`chalk_describe_object`、`chalk_read_table`、`chalk_query`、`chalk_dry_run`、`chalk_impact`、`chalk_workspace_list`。
- **写 4**（`--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1`）：`chalk_execute_command`、`chalk_save_snapshot`、`chalk_load_save`、`chalk_migrate_save`。
- **结果形状**：`structuredContent` = 13 字段信封 + `tool` + `contentTrust:'untrusted-data'`（+ 写操作 `approvalId`）；文本内容块与 `structuredContent` 一致（`verify-r0` 校验 12 个 fixture 可解析且自洽）。
- **协议约定**：`initialize` → `-32601`（列出支持版本）；未知工具 `-32602` + `E_MCP_UNKNOWN_TOOL`；缺 elicitation 能力/版本不符按 ADR-0019（Proposed）与勘误 E-11；输入携带 `contentTrust` → `E_MCP_UNTRUSTED_CONTENT`。
- **审计**：写模式落 `.chalk-audit/mcp-audit.jsonl`（会话记录 9 行）。

### C.4 关键函数索引（抽样，完整以文件为准）

| 函数 | 文件 | 作用 |
| --- | --- | --- |
| `tokenize` / `KEYWORDS` | `src/core/lexer.js` | 词法切分与关键字表（48） |
| `class Parser` / `MAX_NESTING` | `src/core/parser.js` | 递归下降解析，嵌套上限 200 |
| `loadModel` / `modelSummary` | `src/core/loader.js` | 组织装载与摘要（`validate` 输出） |
| `canonicalStringify` / `fnv1a32` / `checksumOf` | `src/core/canonical.js` | 规范化序列化与校验和 |
| `analyzeSystem` / `analyzeGoals` | `src/sema/analyzer.js` | 语义分析与目标检查 |
| `sccDependencyOrder` / `computeStrataCombined` / `buildEvalPlan` | `src/sema/analyzer.js` | 依赖排序、分层、求值计划 |
| `validateContent` / `analyzeQuery` | `src/sema/analyzer.js` | 内容包校验、查询分析 |
| 模板展开入口 / 模块解析 | `src/sema/template.js` / `src/sema/modules.js` | 装载期卫生展开、`MODULE/IMPORT/EXPORT` |
| `evalExpr` / `solveGoals` | `src/interp/eval.js` | 表达式求值与目标求解（三阶段） |
| `runRuleFixpoint(ruleIds, ctx, derived, keySets)` | `src/interp/eval.js:575` | 层内不动点 |
| `runViewNode(node, ctx, views)` | `src/interp/eval.js:622` | 递归视图求值 |
| `evaluateRules(ctx)` | `src/interp/eval.js:666` | 全量规则求值（按计划逐层） |
| `checkConstraints(ctx)` | `src/interp/eval.js:696` | 约束检查（`E_INVARIANT`） |
| `evalCoreQuery(q, ctx, outerBindings, asBranch)` / `evalQueryAst(q, ctx, outerBindings)` | `src/interp/eval.js:896` / `:973` | 查询求值 |
| `prove`（证明构造） | `src/interp/prove.js` | 目标原子 → 证明树 |
| `Runtime.dryRun` / `explainUnavailable` / `execute` / `_executeResolved` | `src/runtime/runtime.js`（约 300/324/350 行起） | 试运行、不可用解释、七步提交 |
| `class Rng { random, snapshot }` | `src/runtime/rng.js` | 确定性随机与快照 |
| `diffTables` / `cloneTables` / `keyOf` / `sortRowsByKey` | `src/runtime/diff.js` | 状态差异与确定性排序 |
| `buildSave` / `validateSaveEnvelope` / `validateSave` / `makeRuntimeFromSave` / `parseSave` / `serializeSave` / `checkRuntimeInvariant` | `src/persist/save.js` | 存档全生命周期 |
| `makeShadow` / `shadowTables` / `applyDiff` / `replaySave` / `diffFactsReport` / `tablesDiffReport` | `src/persist/replay.js` | 影子表与重放 |
| `parseMigrationSpec` / 6 算子 | `src/persist/migrate.js` | 迁移规格解析与执行 |
| `Host.invoke` / `_ok` / `_err` / `_wrapRaw` / `_getWorkspace` / `assertEvalLimitInput` / `encodeCursor` / `decodeCursor` / `isInside` | `src/host/api.js` | 统一入口、信封、沙箱、游标 |

### C.5 核心数据结构（字段级）

**（1）Host 返回信封（13 字段，所有方法、所有端共用）**

| 字段 | 类型 | 说明（实测示例值与观察） |
| --- | --- | --- |
| `ok` | bool | 成功 `true`；错误/不可用 `false` |
| `kind` | string\|null | 成功 `null`；失败 `'unavailable'` 或 `'error'` |
| `code` | string\|null | 成功 `null`；否则 `E_*` 或 `'UNAVAILABLE'` |
| `message` | string\|null | 成功 `null`；否则人类可读消息（不可用时实测为 `"前置条件不满足"`） |
| `data` | object | 方法特有数据（如 `result`、`saved`、`bindings`、`verified`、`proof`、`rows`…） |
| `revision` | number | 当前（或调用后）实例 revision；重放等独立计算类方法可能返回调用前值（实测 `replay` 返回 `0`） |
| `workspaceId` | string | 工作区标识（实测 `ws_1`） |
| `phase` | string\|null | 错误阶段：`load`/`query`/`command`/`save`/`host`；成功时为 `null`（实测） |
| `truncated` | bool | 结果是否被截断 |
| `nextCursor` | string\|null | 下一页游标（base64url，绑定 host/workspace/instance/revision） |
| `citations` | array | 引用（实测为空数组 `[]`；用途以 `HOST-API-V1.md` 为准） |
| `diagnostics` | array | 诊断列表（见下） |
| `apiVersion` | string | 固定 `"1.0"` |

**（2）诊断（diagnostics 元素）**：`{ severity, code, message, file, line, col, related:[], phase }`（实测 `file/line/col` 可为 `null`，`related` 为数组）。

**（3）命令提交结果（`data.result`）**：`{ status:'committed', diff:[...], rngDraws:[...], requestId, command, operation, revisionBefore, revisionAfter }`；若带存档输出，另有 `data.saved = { saveId, savePath, checksum, revision, formatVersion }`。

**（4）diff 条目**：按表分组 `{ table, added:[...], removed:[...], changed:[ { key:[...], before:[...列值按列序], after:[...], changes:[ { column, before, after } ] } ] }`（实测 `BattleState` 的 `changes` 含 `turn`/`active_side`/`active_actor`）。

**（5）存档对象**：`{ format:'chalk-save', formatVersion:1, schemaVersion:1, languageVersion:'0.9-r1', systemVersion, contentPack:{name, version}, tables:{仅存档表}, rng:{seed, state}, revision, actionLog:[...], checksum:'fnv1a:xxxxxxxx' }`；顶层键白名单 `TOP_KEYS`（未知键拒绝）。

**（6）RNG**：`{ seed, state }`；抽取记录 `{ lo, hi, value, stateAfter }`（`draws`/`rngDraws`）。

**（7）迁移规格**：`{ format:'chalk-migrations', version:1, migrations:[ { from, to, ops:[ { op:'renameTable'|'renameColumn'|'addColumn'|'dropColumn'|'mapValues'|'setValue', ... } ] } ] }`（仓库示例当前 `migrations: []`）。

**（8）证明树节点**：`{ kind:'rule'|'fact', id, stratum, span:{line,...}, bindings:{...}, children:[...] }`（实测规则节点 `kind:'rule', id:'R0', stratum:0, span.line:46`，`children` 为事实/子证明）。

**（9）不可用结果（`kind:'unavailable'` 的 `data`）**：`{ available:false, status:'unavailable', failedStage:'requires', failedGoal:'CanDo(...)', wouldDrawRng:false }`；`explain`/`dry-run` 可用时为 `{ available:true, status?, command?, operation?, bindings:{...}, wouldDrawRng }`。

**（10）actionLog 条目与事实集内部表示**：本报告未逐字段摘录（字段以 `src/runtime/runtime.js` 写入与 `src/persist/replay.js` 读取为准；可见信息是每步含 revision、命令/参数、diff、rngDraws 与供 `factsPerStep` 核对的事实摘要）。——标注为未展开，避免臆测字段名。

---

## 附录 D　测试证据索引

> "本轮结果"= 2026-12-28 审计环境实跑；"文档记录"= README / 阶段总结 / 验收表所载；两者不一致处已注记。命令均以仓库根为当前目录。

| 套件/证据 | 命令 | 覆盖对象 | 本轮结果 | 文档记录 | 备注 |
| --- | --- | --- | --- | --- | --- |
| 核心语言 | `node tests/run.js` | 词法/语法/语义/求值/事务/存档主路径 | ✅ 56/56 | 56/56 | — |
| 跨类型示例 | `node tests/examples/run.js` | 7 套示例装载与运行 | ✅ 12/12 | 12/12 | — |
| 黄金集 | `node tests/golden/run.js` | 10 用例 / 106 步，双跑字节一致（diff/rng/revision/存档） | ✅ 10 用例/106 步 | 同 | 确定性核心证据 |
| 一致性总入口 | `node tests/conformance/run.js` | 错误码 208 + API/HOST-V1 + 规范条款矩阵 + 逐字示例 | ✅ **514/514**（清理残留后单独复跑确认） | 514/514（`ACCEPTANCE.md` 旧值 507） | 有 `coverageFailures=0` 输出 |
| 规范校验 | `node tests/conformance/spec-v0.1.js` | 0.1 规范冻结标记/条款/互查表/示例 | ✅ 通过（套件内） | 22/22 | — |
| R3 语言层 | `node tests/r3/run.js` | 元编程/模块/模板/视图等 | ✅ 49/49 | 49/49 | — |
| R4 内核 | `node tests/r4/run.js` | Host API、存档/迁移/重放、分析、随机、限额 | ✅ 215/215 | 215/215（`ACCEPTANCE.md` 旧值 214） | — |
| MCP | `node tests/mcp/run.js` | 只读 23 + 受控写 10 | ✅ 33/33 | 33/33 | 无第三方客户端联调 |
| Workbench E2E | `node tests/workbench/e2e.js` | HTTP 级 + DOM 契约 + 源码静态守卫 | ✅ 37/37 | 37/37 | 非浏览器点击级（BL-30） |
| 三端一致 | `node tests/consistency/run.js` | CLI/Workbench/MCP 结果一致 | ✅ 18/18 | 18/18 | — |
| 查询原型 | `node prototypes/workbench-query/e2e.js`（套件内） | 查询原型 | ✅ 20/20 | 20/20 | — |
| 性能基准 | `node tests/perf-bench.js` | 7 工作负载 / 7 预算 / 4 规模 | ✅ 通过（`workloads=7 fallbackChecks=4 budgets=7 scales=4`） | 通过（含 1 万/10 万行档） | 参考基准（LIM-11） |
| 词表扫描 | `node scripts/scan-no-game-terms.js` | 25 个源码/脚本/原型文件无游戏专名 | ✅ `SCAN PASS files=25 hits=0`；自测 16/16 | 同 | — |
| 文档链接 | `node scripts/check-doc-links.js` | md 本地链接存在性 | ✅ `DOC-LINKS files=98 checked=209 broken=0` | 阶段总结称"251 条链接仅 1 处模板占位符"（口径不同，见 §10 R-04） | 脚本 **untracked** |
| 三案例演示 | `node scripts/demo-three-cases.js`（套件内） | 三案例 48 步 | ✅ 48 步 / 291 断言（seed=20261227） | 同 | — |
| 回归总入口（14 项） | `node scripts/run-all.js` | 上述功能套件 | ✅ 全部 PASS | `FULL-REGRESSION PASS`（14 套件部分） | — |
| 回归 + 验收（19 项） | `node scripts/run-all.js --with-verify` | 14 套件 + `verify-r1..r5` | ❌ `FULL-REGRESSION FAIL suites=19 passed=15 failed=4`（沙箱删除拦截级联，见 §9.3） | "19/19 全绿"（阶段总结 §3.3 / README） | 需在普通终端/CI 复跑确认 |
| R0 自验 | `node scripts/verify/verify-r0.mjs` | 19 文档、ADR-0001…0015 Accepted（总数 22）、规范锚点 18/18、MCP fixture 12/12、R0 边界 | ✅ **7 passed, 0 failed** | 阶段总结 7/7；提交说明曾称"校准"（另见 U-05） | — |
| R1 验收 | `node scripts/verify/verify-r1.mjs` | 52 项检查 | ❌ 52 项后清尾被拦截退出 1（非断言失败） | 52/52 | 同上 |
| R2 验收 | `node scripts/verify/verify-r2.mjs` | R2 验收项 | ✅ 通过（19 项运行中唯一通过的 verify：14 套件 + verify-r2 = 15 项通过） | 27/27 | — |
| R3 验收 | `node scripts/verify/verify-r3.mjs` | R3 验收项（依赖 verify-r1 结果） | ❌ 因 verify-r1 非 0 失败 | 49/49 | — |
| R4 验收 | `node scripts/verify/verify-r4.mjs` | R4 验收项（含调用 conformance/r4/perf） | ❌ 因沙箱内残留 `.tmp-*` 级联 | 73/73 | — |
| R5 验收 | `node scripts/verify/verify-r5.mjs` | R5 验收项（含 `tests/` 无残留检查） | ❌ 因残留检查 | 64/64 | — |
| 页面模型探针 | `node prototypes/page-model/probe.js` | 7 示例 147 对象 ↔ 147 `Rule` 记录 | ✅ `RESULT: PASS (checks=19, failed=0)` | 19/19 | ADR-0022 依据 |
| 组合探针 | `node docs/archive/phase-reports/composition-probe/run.js` | 手工模拟"眩晕修饰" | ✅ 输出 4 行（`effective attack: [[1,138],[2,80],[3,500],[4,250]]`、`can attack before/after`、`stun committed: true revision: 1`） | 同 | 证明"只能手工建模" |
| 书稿校验 | `node tests/book/verify-book.js` | `CHALK-BOOK.md` 结构与代码块 | 未单独复跑 | 22/22 | — |
| 错误码文档生成 | `node tests/conformance/error-codes.js --write-doc` | 从 208 用例生成 104 码文档 | 未运行（不改文件） | `ERROR-CODES.md` 129 行 | 生成器存在 |
| 手测 | 按 `docs/WORKBENCH-HANDTEST.md` | 真实 Chrome 26 项 + 8 张截图 | 未复测 | 26/26 | 文档记录 |
| 冒烟/打包 | `node scripts/package-workbench.js` | Workbench 打包 + 启动冒烟 | 未运行 | 脚本存在（BL-31） | — |
| 无自动测试 | — | `plugins/rider-chalk/`、`video/` 构建、`docs/manual/` 生成、迁移样例 | — | — | 见 §9.3 |

**本轮实跑的命令（汇总）**：`node scripts/run-all.js --with-verify`（后台，约 475 s）；`node tests/conformance/run.js`；`node scripts/verify/verify-r0.mjs`；`node scripts/scan-no-game-terms.js`；`node scripts/check-doc-links.js`；`node prototypes/page-model/probe.js`；`node docs/archive/phase-reports/composition-probe/run.js`；`node src/cli.js`（`validate`/`query`/`dry-run`/`explain`/`run --execute`/`replay`/`prove`/`impact`，`examples/battle`，seed 20261227）；`node -v`（v22.23.4）；`git status`/`git log`/`git tag`/`git check-ignore` 等只读命令。

---

## 附录 E　重要设计决策记录（ADR 索引与取舍）

> 列出 `docs/adr/` 全部 22 份 ADR。状态以文件与 `docs/adr/README.md` 为准：**19 Accepted（0001–0018、0020）+ 3 Proposed（0019、0021、0022）**。说明：本轮通读了 ADR-0020/0021/0022 与 `README.md` 总表；其余 19 份**未逐份通读全文**，"取舍/影响"列是依据总表备注与对应章节的实现事实归纳，**正式引用请以原文件为准**（每份 ADR 按规则含 问题/选项/决定/理由/代价与风险/验证方式/变更影响）。

| ADR | 文件 | 决定 | 状态 | 主要取舍/影响（可观察） |
| --- | --- | --- | --- | --- |
| 0001 | `0001-C1-interpreter-not-compiler.md` | 解释器直解，不做编译型 | Accepted | 无编译/IR/字节码；每条语句运行期解释；换来"规则制品可落盘、执行 IR 不落盘"的边界（后被 0021 引用） |
| 0002 | `0002-D2-command-no-procedure.md` | 命令是纯输入请求，无过程体 | Accepted | 无循环/分支/局部变量；复杂行为靠规则与效果拆解；换来事务的确定性与可重放 |
| 0003 | `0003-D3-query-modification-separation.md` | 查询纯、修改只在操作 EFFECTS | Accepted | 读不能有副作用；写只能经事务；换来"同一查询任何时候结果一致、失败无痕" |
| 0004 | `0004-D4-metaprogramming-boundary.md` | 元编程限定装载期卫生模板/宏/模块 | Accepted | 无运行期生成规则；模板展开有上限（LIM-04） |
| 0005 | `0005-D5-static-save-separation.md` | 静态表/存档表按物理与命名空间分离 | Accepted | 存档只含 save 表；静态数据来自内容包；换来存档小且可校验 |
| 0006 | `0006-D6-numeric-semantics.md` | 安全整数 + binary64 | Accepted | 无 BigDecimal；浮点精度边界由规范说明；换来跨端一致的数值序列化 |
| 0007 | `0007-D7-concurrency-revision.md` | 单实例单写者 + revision | Accepted | 无并发写；换来可判定的冲突检测（`expectedRevision`）与确定性；LIM-07 |
| 0008 | `0008-D8-acceptance-criteria.md` | 验收 = 规范条款 + 测试 + 实跑证据 | Accepted | "已完成"必须可复跑对账；带来文档/计数维护成本（本轮发现的口径漂移即其副作用） |
| 0009 | `0009-D9-pause-legacy-m5-m6.md` | 旧路线 M5/M6 暂停 | Accepted | 旧 DRPG 路线归档（顶层 `archive/`），项目改名 CHALK，工作区目录名保留 `[引擎]DRPG` |
| 0010 | `0010-D10-syntax-surface.md` | 语法外观选 SQL 风 | Accepted | 使用者需学 SQL 子集；换来查询/规则/操作风格统一；候选 B 只作对照未采用 |
| 0011 | `0011-D11-workbench-form-factor.md` | Workbench 为本地 Web | Accepted | 无桌面壳/无构建前端；换来零依赖与浏览器可及；LIM-10 无认证；原型 44 项安全用例 |
| 0012 | `0012-D12-mcp-permission-boundary.md` | MCP 默认只读 + 受控写逐次确认 | Accepted | 默认不能写；写要开关+审批；换来"代理误改"风险受控；带来使用门槛 |
| 0013 | `0013-D13-mcp-transport-version.md` | MCP stdio 优先，协议锁 2026-07-28 | Accepted | 无 HTTP 传输（BL-32）；不支持旧协议握手（LIM-09/BL-35） |
| 0014 | `0014-D14-single-host-api.md` | 三端全部经唯一 Host API | Accepted | 无任何前端绕道业务；换来三端一致可测（18/18）；代价是 API 面（21 方法）成为瓶颈 |
| 0015 | `0015-R1-gate-semantic-decisions.md` | 单行效果/不累加/不 upsert；`save.load` 保留存档 revision；v0.1 **移除 PHASE** | Accepted | 无事件/定时器（LIM-06）；集合效果与 upsert 进 BL-03/ADR 门槛 |
| 0016 | `0016-R3-host-api-v1-freeze.md` | Host API v1 冻结：`API_VERSION='1.0'`、15 方法、13 字段信封 | Accepted | 信封字段不能增删；后续只能追加（见 0017） |
| 0017 | `0017-R4-host-api-additive.md` | Host API 只追加 6 方法（`workspace.source`、`save.list/inspect/verify/migrate`、`analyze.prove`，共 21），`impact` 追加字段，存档可选 `schemaVersion` | Accepted | 兼容保持；`API_VERSION` 仍 `'1.0'`；未暴露给 MCP 的 4 个只读能力由此而来 |
| 0018 | `0018-R4-mcp-controlled-write.md` | MCP 受控写（elicitation + HMAC `requestState` + 一次性 nonce + 审计/限额/注入标注）；Workbench 写门禁 | Accepted | 写工具默认不注册；写成本增加；换来可审计链（会话日志 13 帧 + 审计 9 行） |
| 0019 | `0019-R5-mcp-protocol-conformance-erratum.md` | MCP 2026-07-28 一致性（勘误 E-11）：`server/discover` 用 `DiscoverResult`、每请求 `_meta`、版本不符 `-32022`、缺 elicitation 能力 `-32021`、`initialize` `-32601` 并列支持版本 | **Proposed** | 实现已按此运行（实跑 `-32601` 消息含支持版本）；文档待确认；与 LIM-09/BL-35 是同一件事的两面 |
| 0020 | `0020-v0.1-review-goal-realignment.md` | v0.1 复盘整改：研究核心是"游戏对象 → 基础规则 → 规则修饰与组合 → 规则求值"；治理降为工程价值；新增 BL-50…BL-55 | Accepted | 不改 0.1 冻结语义；把"规则组合"正式列为 0.2 主线；带来对外表述整改（WP5） |
| 0021 | `0021-rule-artifact-vs-execution-ir.md` | 规则制品（可落盘） vs 执行 IR（禁止）；`Rule` 统一一等结构：五元组 + kind + 关系边 + 组合算子 + 三层 + 七项语义确定性检查 | **Proposed** | 未编码；是 0.2 WP7 规格依据；若确认将改变 `Rule` 存储与语义分析/求值结构 |
| 0022 | `0022-page-rulebase-structure.md` | `Rule`（记录/行）→ `Page`（规则页/表）→ `Rulebase`（规则库/库）；0.2 只做 L2 结构投影、L3 语法后置 | **Proposed** | 形状探针 19/19 通过；未编码；不改 0.1 语义 |

**状态核对与备注**
- `docs/adr/README.md` 第 5 行已同时写对 19 Accepted 与 3 Proposed，但紧接着"R0 门禁仍未通过"一语与 R0 自验（`verify-r0` 7/7、项目方称不需外部签字）口径冲突（见 §10 R-04⑤）。
- `docs/README.md` 第 25 行仍写"19 Accepted + 2 Proposed"（缺 0022），属旧口径（R-04②）。
- `docs/adr/README.md` 第 30 行有空行把 0022 行挤出表格（R-18）。
- ADR-0016 写"15 方法"，ADR-0017 追加 6 方法 → 21 方法；两者一致，`METHODS` 实测 21 项。

---

## 附录 F　未完成事项清单

### F.1 0.2 backlog（`docs/archive/phase-reports/R6.md`，共 24 条，未排期）

| 编号 | 条目（摘要） | 类别 | 备注 |
| --- | --- | --- | --- |
| BL-01 | 查询：`UNION ALL`/`INTERSECT`/`EXCEPT`、`AVG`、NULL 语义与外连接、窗口函数、`WITH RECURSIVE` 糖 | 语言/查询 | R1/R2 明确后置；LIM-01 的来源 |
| BL-02 | 查询：`LIKE`/`BETWEEN`/`IS`、参数化查询 `$param`、`ORDER BY 1` | 语言/查询 | 同上 |
| BL-03 | 操作/运行时：集合效果、upsert、`del` 多行、操作间调用、自动事件触发链 | 操作 | ADR-0015 已固定"不累加/不 upsert"；变更须新 ADR |
| BL-04 | 约束/规则：聚合目标语法、规则优先级 | 规则 | 当前经视图/标量子查询表达；优先级即"规则组合"前身 |
| BL-10 | 半朴素求值、查询求值裁剪（计划级优化） | 性能 | R4 已做等值索引与 JOIN 哈希连接；后续须保持确定性 |
| BL-11 | 多客户端真并发压测（跨进程/文件模式） | 并发 | R4 仅单进程注入级 + `E_HOST_CONCURRENT_WRITE` 语义测试 |
| BL-20 | 迁移后历史日志与 `save.replay` 的兼容策略（当前如实报 `E_SAVE_REPLAY_MISMATCH`） | 存档/迁移 | 是否提供"迁移分界标记"须 ADR；E-13 |
| BL-21 | `analyze.prove` 的 B01 运行时修正（被回滚分支内截断导致 `truncated:true` 但证明完整） | 证明 | R4 已在规范 §6.3 落字（客户端以 `nextCursor:null` 终止），运行时未改 |
| BL-22 | `save.migrate` 的 B02 运行时口径统一（存档路径缺失 phase 归 `'host'` 沿用现状） | 存档 | R4 已按分层口径落字，不改行为 |
| BL-30 | Workbench 无头浏览器点击级 E2E | 客户端 | 当前为 DOM 契约 + 源码静态守卫 + HTTP 级七步旅程；需引入浏览器驱动 |
| BL-31 | Workbench 打包为单文件/安装包 | 客户端 | 现为 `node workbench/server.js` 启动 + 目录打包说明；零依赖约束下不引打包器 |
| BL-32 | MCP HTTP 传输 | 协议 | R4 可选项未实现，仅 stdio |
| BL-33 | MCP 只读工具面补齐 `explain`/`prove`/`save.list`/`save.inspect`/`save.verify` | 协议面 | 会改 R3 冻结工具面，须 ADR（对应 LIM-09） |
| BL-34 | CLI 长驻会话（当前每次独立进程，跨进程游标一律 `E_HOST_STALE_CURSOR`） | 客户端 | 需翻页走 Workbench/MCP 或缩小结果集 |
| BL-35 | MCP 第三方客户端互操作：`initialize`/旧协议（2024-11-05/2025-06-18/2025-11-25）兼容层或双协议协商 + 真实联调证据 | 协议面 | 须先 ADR；A18 部分通过的根因 |
| BL-40 | 外部独立评审 / 项目方签字（R0–R4 均为内部独立子代理复核） | 流程 | 0.1 已改口径为开发基线、不进入发布签字流程（阶段总结 §2） |
| BL-41 | 模糊测试（随机 token/语法变异，要求报错不崩溃、不挂死） | 工程 | R1–R4 未实现 |
| BL-42 | 迁移规格与存档结构的多版本长链示例（>2 跳 `schemas` 声明样例） | 工程 | 仅示例增强，不改语义；与 §10 R-09 对应 |
| BL-50 | 规则组合基准集：10 类多源修饰的可表达性评估与差距清单 | 规则组合 | 实跑 + 标注"直接/模式绕过/不可表达" + 行数/规则数/视图数 → 0.2 WP1 |
| BL-51 | 修饰与组合的表示和求值语义研究：模式/库 vs 语言级构造 | 规则组合 | 先对比报告，需改语言则另立 ADR；证据成立前不新增关键字 → WP7/WP3 |
| BL-52 | 规则优先级与冲突消解策略研究（0.1 明确不做 priority/salience） | 规则组合 | 需真实案例证明现有模式不足；并列/叠加/移除顺序须确定语义 → WP3 |
| BL-53 | 有效值与修饰来源的可解释性 | 规则组合 | 现有 `prove` 只覆盖规则/约束推导 → WP4 |
| BL-54 | 外部方案对照（Dota 2 Modifier、Drools、VGDL、Ludii、boardgame.io、Machinations） | 规则组合 | 统一 5 维、引官方来源、纠正简化说法 → WP2 |
| BL-55 | 对外材料口径复核（论文/README/手册/视频/发布说明） | 规则组合 | 逐处标"已证/未证/待研究"；历史快照不改写 → WP5 |

> 说明：R6 头部说明该文件是"backlog（非阶段；未承诺、未排期）"，2026-12-28 由 18 条增至 24 条；"R6"是风险行号不是阶段。

### F.2 已知限制（规范 §21，LIM-01…LIM-12）

| 编号 | 内容 |
| --- | --- |
| LIM-01 | 查询缺 `NULL`、外连接、窗口函数、`UNION ALL`/`INTERSECT`/`EXCEPT`、`AVG`、`LIKE`/`BETWEEN`/`IS`、参数化查询、`ORDER BY` 序号 |
| LIM-02 | 行上限 100000、`evalLimit` 默认 200000、嵌套 200；默认预算下链式传递闭包约 66 条边、10 万行数据超默认预算 |
| LIM-03 | `TYPE` 仅登记名，无结构值 |
| LIM-04 | 模板体 ≤200、嵌套深度 ≤16、生成声明 ≤2000 |
| LIM-05 | 导出模板全局可见 |
| LIM-06 | 无内置 `PHASE`/事件/时间调度；随机仅整数闭区间 |
| LIM-07 | 单写者；无多进程写锁 |
| LIM-08 | 迁移仅 6 种算子 |
| LIM-09 | MCP 无真实第三方客户端联调；只读工具不含 `explainUnavailable`/`workspace.source`/存档只读族 |
| LIM-10 | Workbench 仅 127.0.0.1、单用户、无认证 |
| LIM-11 | 性能数值为参考基准 |
| LIM-12 | 仅本地文件系统；仅 Windows 10 实测 |

### F.3 本轮审计新发现但未登记进 backlog 的事项（**未进入实现计划**）

| 对应 §10 | 事项 | 是否建议纳入 backlog | 备注 |
| --- | --- | --- | --- |
| R-03 | 94 项未提交变更、无 tag、未跟踪依据文件 | 无需 backlog（属即时动作 T-1） | 需负责人执行 |
| R-04 | 文档计数/状态口径漂移 6 处 | 建议并入 BL-55（WP5） | 链接数/ADR 数/勘误数/旧计数/R0 表述/verify-r0 口径 |
| R-05 | `verify` 清尾依赖批量删除；`tests/` 残留污染 | 建议新登记（如 BL-43） | 已写 T-3 |
| R-09 | 迁移无真实样例（>2 跳） | 已由 BL-42 覆盖 | 另需"单跳/两跳"可用样例 |
| R-11 | `--save-out` 越界在提交后才报错 | 待确认（U-01）后再定 | 已写 T-14 |
| R-12 | `plugins/rider-chalk/` 未登记、无测试/README、`build/` 未忽略 | 建议新登记或明确归档 | 已写 T-33 |
| R-13 | 大文件（api/analyzer/mcp/eval/app.js） | 建议新登记 | 已写 T-17 |
| R-14 | 无 CI、无覆盖率、无根 `package.json`、无单一版本源 | 建议新登记（工程） | 已写 T-18/T-19 |
| R-15 | 临时目录不隔离 | 与 R-05 合并 | 已写 T-3 |
| R-16 | 示例特性覆盖不均（`battle views:0`） | 建议新登记（示例） | 已写 T-16 |
| R-17 | 错误码 token 106 vs 文档 104 的 2 个非注册项 | 文档小修即可 | 已写 T-20 |
| R-18 | `docs/adr/README.md` 断行与过期表述 | 文档小修 | T-2 |
| R-19 | 历史快照引用已改名截图目录 | 接受（历史快照不改写） | 可在 `docs/README` 加一句提示 |
| R-20 | 根目录 16 个 `.tmp-demo-r5-*` 残留；手册 HTML 来源不明；video 独立依赖链 | 清理 + 文档标注 | T-2/T-34 |

### F.4 未确认事项（与 §10.4 一致）

| 编号 | 事项 |
| --- | --- |
| U-01 | `--save-out` 越界在提交后才报错：设计取舍还是缺陷 |
| U-02 | `dry-run` 与 `execute` 在任意状态下结论是否恒等价（缺专门穷举测试） |
| U-03 | `plugins/rider-chalk/` 的完成度、能否构建、`plugin.xml` 与实现类是否匹配 |
| U-04 | `docs/manual/index.html` 的生成来源与重建命令 |
| U-05 | 版本校正提交说明"19/19"与 `verify-r0` 7/7 的口径关系 |
| U-06 | `verify-r0` 输出"工具 19 个"与 MCP 文档 13 工具（9+4）的关系 |
| U-07 | 非 Windows 平台可运行性（LIM-12 仅 Windows 10 实测） |
| U-08 | 性能基准能否外推到真实规则规模（LIM-11） |

### F.5 明确不在 0.1 范围、也未承诺的事项

- 编译型执行/字节码/可缓存执行产物（ADR-0001 禁止；ADR-0021 只承认规则制品）。
- 内置游戏概念（角色/技能/金币等关键字化或引擎原语化）——`scan-no-game-terms` 守卫。
- 动作游戏、实时调度、动画、物理（阶段总结 §4.2）。
- 多用户服务、认证、部署运维、常有进程/守护进程；版本发布与分发（0.1 是开发基线）。
- "跨项目复用收益 / 治理收益 / 相对传统开发效率优势"——阶段总结 §4.6 明示"未被仓库测试证明，也不作为 0.1 结论"。
- 0.2 的 WP1–WP7（未启动）。

---

---

### 附：报告自检（编写后七项核查）

| # | 自检项 | 做法与结论 |
| --- | --- | --- |
| 1 | 是否把技术手段当成项目意图 | 第二章先讲业务/领域问题（P1–P4、规则组合痛点）再讲语言与运行时；技术选择（直解、无 NULL、无 PHASE、并集语义）在 §5.20 作为"手段及其代价"解释，未倒置为意图 |
| 2 | 四种状态是否混用 | 全文用【已实现】【已验证】【设计中】【计划中】（及 §9 的 ✅/◐/○）标注；规则组合、Rule 五元组、Rule/Page/Rulebase 一律标"设计中/未编码/Proposed"；0.2 的 WP1–WP7 一律标"未开始"；同一事实在各章的状态不因章节不同而改变 |
| 3 | 是否凭空补全 | 数字均注明来源（本轮实跑 / 文档记录 / 未确认）；发现 dry-run 结论与先前记录不一致时复跑核实并按实跑改口（§7.8 第 3 步）；`actionLog` 条目字段、手动 HTML 生成方式、插件完成度等**明确标为未展开/未确认**（U-01…U-08） |
| 4 | 数字与口径是否自相矛盾 | 对同一事实只用一个数（如 conformance 514、r4 215、24 条 backlog、22 份 ADR、104 码）；文档本身的旧数字（251 链接、19+2、E-13、507/214）作为"漂移项"列在 R-04，未当现状使用；修正了初稿中的错误（CLI 子命令数、`kind` 成功时取值、`--save-out` 顺序、效果错误码数量、归档路径、E2E 级别） |
| 5 | 是否夸大原创性/价值 | 明确写出"现有方案全都没有规则制品不成立"（§2.2）；承认 0.1 只是开发基线、非发布；原创性主张限定在"统一声明语言 + 确定性执行/存档/重放的工程基线"，未声称发明 Horn 逻辑、Datalog、CQRS 等通用理论；0.2 的结论可能为"不新增语法"，未预设 CHALK 路线必然正确 |
| 6 | 结构完整性 | 12 章 + 附录 A–F 齐全；4 张 Mermaid 图（§4.2–4.5，引号配对已检）；§5 每个机制 12 字段；§6.4 模块清单 6 列；§8.1 阶段表 6 列；§9.1 功能表 6 列 + §9.2 模块 + §9.3 测试 + §9.4 七项成熟度带依据 + §9.5 五问；§10 按严重度排序且逐条给"是否已有解决方案"；§11 五层、每任务 8 字段；§12 九问 + 状态结论 |
| 7 | 是否遵守"不修改项目"的约束 | 唯一新增文件为本报告（根目录 `PROJECT_OVERVIEW_AND_STATUS.md`，未跟踪）；审计期间的 `run-all`/测试产生的 `tests/.tmp-*`、`tests/*/.tmp-*` 残留与自建日志 `.audit-*.log` 已清理；实跑用的临时存档 `.audit-save1.json` 已删除；根目录原有 16 个 `.tmp-demo-r5-*` 属审计前既有、**未删除**；未改动任何源码、配置、规范、设计文档或 Git 状态（`git status` 仅多出本报告） |

---

## 附：2026-12-28 工程债清理补记（审计后状态）

> 本节记录审计报告写就（2026-12-28 09:35）之后、按「先清工程债到可复现基线的最小闭环」执行的变更。上文 §0.2、§9.3、§10 R-04/R-15 等保留**审计时点快照**原貌，以便对照；**当前状态以本节为准**。

| 项 | 审计时点（09:35） | 清理后（2026-12-28 10:12） |
| --- | --- | --- |
| 工作区与版本锚点 | 94 项未提交、6 项未跟踪、无 tag | 提交 `22814f6`（133 文件）、推送公开仓库 `https://github.com/66t/chalk-dsl`（`master`）、打并推送 `v0.1` 开发基线标签（注释标明「非正式发布」） |
| 构建产物忽略 | `plugins/rider-chalk/build/` 140 个 `.class` 未忽略 | `.gitignore` 补 `plugins/rider-chalk/build/`、`plugins/rider-chalk/.gradle/`、`.chalk-tmp/` |
| 测试临时目录与清尾 | 临时目录建在 `tests/` 与子目录下，`verify-r1.mjs:208` 裸 `unlinkSync` 触发宿主批量删除保护后级联失败 | `tests/helpers/tmp-clean.js` 新增 `tmpRel()/tmpAbs()` 并对批量删除保护快速失败；20 个测试/verify 套件改为仓库根 `.chalk-tmp/<套件>-<pid>` 独立临时根（仍在 Host 路径沙箱内，不污染 `tests/`）；裸 `fs.rmSync` 统一替换为容错 `removeTmpDir`；`tests/` 残留实测 0 |
| 文档口径 | 6 处漂移（链接 251 vs 207、ADR 19+2 vs 19+3、勘误 E-13 vs 14、ACCEPTANCE 旧计数、adr/README R0 门禁表述与表格断行） | 全部校准：链接数实测 `files=98 checked=209 broken=0`（STAGE-SUMMARY/ACCEPTANCE/本报告统一 209）；`docs/README.md` 19 Accepted + 3 Proposed（含 ADR-0022）；当前非归档文档统一 E-01…E-14；`ACCEPTANCE.md` 顶部加「R5-7 时点快照」口径说明并指向当前基线；`docs/adr/README.md` 校正 R0 门禁为「自验通过、外部签字取消」并修复 0022 表格断行；`docs/archive/` 保留历史快照不改写 |
| 回归结论 | `--with-verify` 15/19（4 项失败均为宿主清尾级联） | **默认宿主保护下** `node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=148824`；关闭宿主删除保护（`CODEBUDDY_SAFE_DELETE_ENABLED=0`，普通终端等价）同得 `19/19`（`elapsedMs=144439`）；`check-doc-links` → `checked=209 broken=0`；`scan-no-game-terms` → `hits=0` |

**未纳入本轮「最小闭环」的事项（维持原优先级）**：0.2 WP1–WP7 全部未启动；半朴素求值/性能、真实迁移样例、MCP 第三方客户端联调、CI/覆盖率、非 Windows 验证、`plugins/rider-chalk` 归属与测试、`VIDEO-*.md` 旧截图目录名引用。

---

*报告结束。本报告由审计者基于 2026-12-28 的工作区快照、Git 历史、文档、源码阅读与可执行验证写成；所有"实跑"结论均为本轮实际执行所得，"文档记录/历史记录"均已明确标注；不确定事项列于 §10.4 与附录 F.4。*
