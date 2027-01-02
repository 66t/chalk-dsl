# CHALK 0.1 阶段总结（2026-12-28）

> 版本口径：当前版本 **0.1**（开发基线，2026-12-27 冻结，2026-12-28 校正版本号与整改，见 [VERSIONING.md](VERSIONING.md)）。下一版本 **0.2**，见 [CHALK-0.2-PLAN.md](archive/history/CHALK-0.2-PLAN.md)。
> 本总结只陈述可复跑的事实与已披露的边界；测试数字只证明其覆盖的工程行为，不推出治理、复用或效率结论。

## 1. 一句话结论

**0.1 是一个可复跑的「基础规则引擎 + 确定性执行/存档工程基线」**：用统一语言描述游戏对象与基础规则（表 / 规则 / 约束 / 操作事务 / 类 SQL 查询 / 受限元编程），由解释器直解执行，经同一 Host API 支撑 CLI、Workbench、MCP 三端，并带存档、迁移、重放、证明、影响分析与一致性回归。**规则修饰与组合（多来源修饰、叠加/覆盖/互斥/禁止/优先级、移除重算、有效值来源解释）在 0.1 中不是一等语义**，只能由用户在模型中手工编排，已用探针记录现状，列入 0.2 研究议程。

## 2. 版本号与定位校正

| 项 | 校正前（2026-12-27 及以前） | 校正后（2026-12-28） |
|---|---|---|
| 版本 | 内部材料称 v1.0（冻结）；「候选发布，待项目方签字」 | **0.1 开发基线**（冻结面不变）；不进入发布签字流程 |
| 下一版本 backlog | v1.1 | **0.2** |
| 规范 | `CHALK-SPEC-v1.0.md` / `SPEC-VERSION: 1.0` | `CHALK-SPEC-v0.1.md` / `SPEC-VERSION: 0.1` |
| 早期草案 | `CHALK-SPEC-v0.9.md`（v0.9-draft9） | `CHALK-SPEC-v0.1-draft.md`（v0.1-draft9） |
| 研究重心 | 规则制品、事务、版本、审计、治理为主，规则组合论述不足 | **游戏对象 → 基础规则 → 规则修饰与组合 → 规则求值**（ADR-0020）；治理是工程价值而非全部研究对象 |

变更依据：领导 2026-12-27 复盘（见 [CHALK-0.1-REVIEW-RECTIFICATION.md](archive/history/CHALK-0.1-REVIEW-RECTIFICATION.md)、[ADR-0020](adr/0020-v0.1-review-goal-realignment.md)）与项目方 2026-12-28 版本口径指示。0.1 的代码、规范条款、Host API 与测试基线未因此改变，只校正称谓、研究叙述与派生产物。

## 3. 交付物与能力基线

### 3.1 四个交付物

| 交付物 | 0.1 内容 | 入口 |
|---|---|---|
| 语言与规范 | 164 条编号条款、勘误 E-01…E-14、已知限制 LIM-01…LIM-12、19 个逐字示例块、256 条条款↔测试证据 | [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) |
| 解释器与运行时 | 解释器直解（无编译/IR/字节码）；`src/` 20 个文件；前端静态检查、分层 Horn 规则与分层否定、约束、操作事务/回滚、类 SQL 查询（GROUP BY/HAVING/UNION/子查询/聚合/视图与递归视图）、模板与卫生宏、模块、存档/迁移/重放/并发互斥、explain/impact/prove | [HOST-API-V1.md](HOST-API-V1.md)、`src/cli.js` |
| Workbench | 本地 Web，对象树、表数据、查询编辑器、命令 dry-run/执行确认/diff、证明/影响、存档与迁移；默认只读，写模式须 `--enable-write` + 逐次确认；仅监听 `127.0.0.1` | `workbench/server.js`、[WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md) |
| MCP Server | stdio，MCP 2026-07-28 无状态协议；默认只读 9 工具；`--enable-write` 追加 4 写工具（elicitation 审批 + HMAC requestState + 一次性 nonce + JSONL 审计）；33 个测试项（只读 23 + 受控写 10） | `src/mcp/server.js`、[MCP-INTEGRATION.md](MCP-INTEGRATION.md) |

### 3.2 示例与工具链

- 7 套规则模型：`buy-item`、`battle`、`quest`（必验三案例）+ `card`、`dnd`、`mud`、`pokemon`（跨类型，统一引擎、统一 Host API）。
- `scripts/`：`run-all.js`（一条命令全量回归）、`demo-three-cases.js`（三案例 48 步/291 断言，固定 seed）、`package-workbench.js`（打包 + 启动冒烟）、`scan-no-game-terms.js`（静态扫描与自测）。
- 教学与对外材料：[CHALK-BOOK.md](CHALK-BOOK.md)（5 部 16 章，`tests/book/verify-book.js` 22/22）、[manual/index.html](manual/index.html)（单页教程）、20 分钟纪录片 `video/chalk-documentary-1080p.mp4`（**已于 2027-01-01 按项目方决定删除**）、论文 [CHALK-PROJECT-MANAGEMENT-PAPER.md](archive/plans/CHALK-PROJECT-MANAGEMENT-PAPER.md)（2026-12-28 重写）。

### 3.3 回归基线（0.1 收口实测）

`node scripts/run-all.js --with-verify` → **`FULL-REGRESSION PASS suites=20 passed=20 failed=0`**（15 套件 + verify-r1..r5；2026-12-29 起并入 0.2 WP1 基准，原 19 项基线）：

| 套件 | 结果 | 套件 | 结果 |
|---|---|---|---|
| R1 核心（`tests/run.js`） | 58/58 | R4 内核（`tests/r4/run.js`） | 225/225 |
| 跨类型示例（`tests/examples/run.js`） | 12/12 | R4 MCP（`tests/mcp/run.js`） | 33/33 |
| 黄金集（`tests/golden/run.js`） | 10 用例/106 步，双跑字节一致 | Workbench E2E（`tests/workbench/e2e.js`） | 37/37 |
| 一致性（`tests/conformance/run.js`） | 514/514 | 三端一致性（`tests/consistency/run.js`） | 18/18 |
| R3 语言层（`tests/r3/run.js`） | 49/49 | R2 原型 E2E（`prototypes/workbench-query`） | 20/20 |
| 规范校验（`tests/conformance/spec-v0.1.js`） | 22/22 | 性能基准（`tests/perf-bench.js`） | 通过（含 1 万/10 万行档） |
| 静态扫描 | `SCAN PASS files=25 hits=0`，自测 16/16 | 三案例演示 | 48 步 / 291 断言（seed=20261227） |
| verify-r1 / r2 / r3 | 52/52、27/27、49/49 | verify-r4 / r5 | 73/73、64/64 |
| verify-r0（历史收口自验，2026-12-28 校准） | 7/7 | 文档本地链接 | 216 条本地链接检查、0 处断链（`node scripts/check-doc-links.js`，2026-12-28 G0 收口复跑） |

附加证据：`docs/archive/phase-reports/composition-probe/run.js` 输出
`effective attack: [[1,138],[2,80],[3,500],[4,250]]`、`can attack before: [[1],[2],[3],[4]]`、`stun committed: true revision: 1`、`can attack after: [[2],[3],[4]]`。

## 4. 能力边界（0.1 明确不做什么）

1. **规则修饰与组合不是一等语义**：多来源属性修饰可用「修饰表 + 聚合视图（SUM/PRODUCT/MAX）+ 规则优先级」手工表达，但单位换算靠约定（`/10000`）、无修饰兜底靠优先级哨兵、覆盖并列无确定语义、修饰生命周期与来源解释需模型自行编排；缺口清单见探针与 R6 BL-50…BL-55。
2. **无内置 PHASE / 事件触发 / 定时器**（LIM-06）；无内置游戏概念（角色/技能/金币等不作为关键字或原语）；不做动作游戏、实时调度、动画、物理。
3. **查询子集围栏**：无 NULL/外连接/窗口函数/UNION ALL/INTERSECT/EXCEPT/AVG/LIKE/BETWEEN/IS/参数化查询（LIM-01）；单写者模型（LIM-07）；迁移仅 6 种 op（LIM-08）。
4. **MCP**：无 `initialize`、不兼容仅支持 2024/2025 协议的客户端；真实第三方 AI 客户端联调未完成（LIM-09 / BL-35），验收 A18 记为“部分通过”。
5. **运行环境**：仅 Windows 10 实测（LIM-12），Node.js 22 LTS 及以上；零第三方依赖（根目录无 `package.json`/`node_modules`）。
6. **未验证事项**：跨项目复用收益、治理收益、相对传统开发的效率优势均未被仓库测试证明，也不作为 0.1 结论。

## 5. 本轮（2026-12-28）整改与纠偏

| 项 | 动作 | 产物 |
|---|---|---|
| 研究重心纠偏 | 撤回“核心资产不是代码而是规则”等五类越界表述；补四层模型、规则组合探针与 v0.2 研究议程 | 整改报告、ADR-0020、composition-probe、R6 §6 BL-50…BL-55、重写论文与 Word 版 |
| 版本口径校正 | v1.0→0.1、v1.1→v0.2、v0.9-draftN→v0.1-draftN；规范/说明/ADR/截图/测试文件同步改名；`SPEC-VERSION`、`PACKAGE_VERSION`、MCP server 版本同步 | [VERSIONING.md](VERSIONING.md)；83 个文本文件 + 6 处路径改名 + Word 论文 49 处替换 |
| 文档梳理 | 重写根 `README.md` 为 0.1 定位/范围/入口/边界；更新 `docs/README.md` 索引、`RELEASE-NOTES-v0.1.md` 改为 0.1 开发基线说明、GRL 与 R6/论文/手册口径；历史快照统一加注不改写 | README、[docs/README.md](archive/history/DOCS-STATUS-LEDGER-2026-12-31.md)、[RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md)、[GRL-PROJECT-PLAN.md](archive/plans/GRL-PROJECT-PLAN.md) |
| 代码与工作区清理 | 删除外部工具 `.miora` 文件 2 个、可重建视频产物（`video/build` 683 MB、`video/node_modules` 38 MB、`video/audio`）、空 `saves/`、冗余 `.gitkeep`；`.gitignore` 增补 `*.miora` 与 `/saves/`；工作区 1.0 GB → 约 180 MB（保留 142 MB 成片） | `.gitignore`、工作区 |
| 自验脚本校准 | `verify-r0.mjs` 的 R0 历史断言（ADR 恰 15 个、无 workbench）校准为当前事实（20 个 ADR、workbench 属 R4），7/7 通过 | `scripts/verify/verify-r0.mjs` |
| 结论 | 回归 20/20 全绿（2026-12-29 并入 WP1 后；此前为 19/19）；`scan-no-game-terms` 0 命中；0.1 冻结语义、Host API、错误码与测试基线未改 | — |

## 6. 遗留与移交 0.2

| 类别 | 条目 | 去向 |
|---|---|---|
| 规则组合研究 | BL-50 基准集、BL-51 修饰表示与求值语义、BL-52 优先级/冲突、BL-53 有效值可解释、BL-54 外部方案对照、BL-55 口径复核 | [CHALK-0.2-PLAN.md](archive/history/CHALK-0.2-PLAN.md) WP1–WP5 |
| MCP 互操作 | BL-35：第三方客户端握手/旧协议兼容与真实联调证据 | 0.2 决策项（涉及协议面须 ADR） |
| 工程 backlog | BL-01…BL-04、BL-10、BL-11、BL-20…BL-22、BL-30…BL-34、BL-40…BL-42（共 24 条，含 BL-50…55） | [phase-reports/R6.md](archive/phase-reports/R6.md) |
| 发布/评审 | BL-40：外部独立评审与发布级签字推迟到 0.2 之后的发布候选 | 不在 0.1 处理 |
| 历史快照 | 成片、R5 报告等保留当时称谓；如重制纪录片或重写阶段报告在 0.2 统一 | `video/`、`docs/archive/phase-reports/R5*.md` |

## 7. 0.1 是否达成

- **工程目标**：达成。四个交付物可用、可复跑、可回归；所有“已完成”声明绑定命令与实测输出。
- **领域研究目标**：部分达成。对象、基础规则与求值执行已有统一语言与运行时；**规则修饰与组合仍需 0.2 以证据回答**（模式/库 vs 语言构造）。
- **对外宣称**：0.1 是开发基线，不是正式发布；不使用“1.0”“已发布”“治理成立”“跨项目复用已验证”等表述。
