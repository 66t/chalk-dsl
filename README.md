# CHALK — 面向游戏规则及其组合的声明式语言（0.1）

CHALK 以游戏领域为出发点，对**游戏规则及其组合关系**进行形式化描述、求值和执行：以游戏对象（用户定义的数据）为基础，用同一门语言描述**基础规则**与规则之间的**修饰/组合关系**，求值得到有效属性、有效状态与允许操作；由解释器直接装载执行，再经统一 Host API 支撑 CLI、类 Navicat 的 Workbench 与 AI 友好的 MCP Server。项目治理与工具链是这种语言带来的工程价值，不是语言本身的全部研究对象。

> **当前版本：0.1（开发基线，不是正式发布）** — 2026-12-27 冻结，2026-12-28 校正版本号（原内部称 v1.0 → 0.1；v1.1 backlog → 0.2，见 [docs/VERSIONING.md](docs/VERSIONING.md)）。下一版本 **0.2** 以规则修饰与组合为主题，先证据后语法：[docs/CHALK-0.2-PLAN.md](docs/CHALK-0.2-PLAN.md)。

> **0.1 能力边界**：已实现静态表、存档表、操作指令、声明式规则、类 SQL 查询与受限元编程的解释执行，约束/事务/存档/迁移/重放与三端接口；**规则修饰与组合（多来源属性修饰、叠加/覆盖/互斥/禁止/优先级、移除重算、有效值来源解释）尚未成为一等语义**，只能由用户以普通表 + 视图 + 规则手工建模。0.1 因此归类为「基础规则引擎 + 确定性执行/存档工程基线」，缺口与 v0.2 议程见 [阶段总结](docs/CHALK-0.1-STAGE-SUMMARY.md)、[复盘整改报告](docs/CHALK-0.1-REVIEW-RECTIFICATION.md) 与 [R6](docs/phase-reports/R6.md) §6（BL-50…BL-55）。

## 四个交付物

1. **CHALK 语言**：0.1 冻结规范（164 条款 + 勘误 E-01…E-13 + LIM-01…LIM-12 + 条款↔测试互查表）、示例与一致性测试。
2. **游戏规则解释器与运行时**：解释器直解（**无编译阶段、无 IR/字节码/目标代码产物**），含静态检查、规则/查询求值、操作事务、存档/迁移/重放；对外提供 Host API v1（21 方法）。
3. **CHALK Workbench**：类 Navicat 的可视化工作台（对象树、表数据、查询编辑器、COMMAND dry-run/执行确认、diff、证明/解释/影响、存档管理）；不是拖拽式游戏制作器。
4. **CHALK MCP Server**：面向 AI 代理的 MCP 接口（2026-07-28 无状态协议）；默认只读 9 工具，写工具默认关闭、显式开启并逐次审批，所有调用经 Host API 并写审计日志。

## 0.1 结论一览

- **已验证（工程）**：四交付物可用、可复跑；规范条款↔测试有 256 条证据；7 套规则模型（`buy-item`/`battle`/`quest` + `card`/`dnd`/`mud`/`pokemon`）运行在同一引擎、同一 Host API 上；三端（CLI/Workbench/MCP）经 Host 一致；确定性存档/重放/迁移/并发互斥/证明/影响可用。
- **未证明（不作结论）**：规则组合表达完备、跨项目复用收益、治理收益、比传统开发更高效；MCP 真实第三方 AI 客户端联调未完成（LIM-09 / BL-35，验收 A18 部分通过）。
- **不在范围**：动作游戏、实时调度、动画、物理；内置 PHASE/事件/定时器；内置游戏概念关键字。

## 快速开始与回归基线

环境：Node.js 22 LTS 及以上（实测 v22.23.4 与 v24.18.0；零第三方依赖、无根 `package.json`/`node_modules`、CommonJS；测试为自建 runner，不使用 `node:test`）。

```bash
# 一条命令全量回归：14 套件/门禁（三端一致性 18、黄金集 10 用例/106 步、静态扫描、三案例演示等）
# 输出末行：FULL-REGRESSION PASS suites=14 passed=14 failed=0
# 加 --with-verify 追加 verify-r1..r5（19 项）→ suites=19 passed=19 failed=0
node scripts/run-all.js
node scripts/run-all.js --with-verify

# 分项入口
node tests/run.js                       # R1 核心：56/56
node tests/golden/run.js                # 黄金集：10 用例/106 步，双跑字节一致
node tests/conformance/run.js           # 一致性总入口：514/514
node tests/conformance/spec-v0.1.js     # 0.1 规范校验：22/22（冻结标记/条款/互查表/逐字示例）
node tests/r3/run.js                    # R3 语言层：49/49
node tests/r4/run.js                    # R4 内核（存档/迁移/重放/并发/证明）：215/215
node tests/mcp/run.js                   # MCP：33/33（只读 23 + 受控写 10）
node tests/workbench/e2e.js             # Workbench E2E：37/37
node tests/consistency/run.js           # 三端一致性：18/18
node tests/examples/run.js              # 跨类型示例：12/12
node prototypes/workbench-query/e2e.js  # R2 查询组件原型 E2E：20/20
node tests/perf-bench.js                # 性能基准
node scripts/scan-no-game-terms.js      # 静态扫描：SCAN PASS files=25 hits=0
node scripts/demo-three-cases.js        # 三案例演示：48 步 / 291 断言（seed=20261227）
node tests/book/verify-book.js          # 《CHALK 语言之书》示例校验：BOOK-VERIFY pass=22 fail=0

# 阶段自验（verify-r0 为历史收口脚本，已校准至当前仓库事实）
node docs/phase-reports/verify-r1.mjs   # 52/52
node docs/phase-reports/verify-r2.mjs   # 27/27
node docs/phase-reports/verify-r3.mjs   # 49/49
node docs/phase-reports/verify-r4.mjs   # 73/73
node docs/phase-reports/verify-r5.mjs   # 64/64

# 规则组合探针（0.1 现状证据）
node docs/phase-reports/composition-probe/run.js
#   effective attack: [[1,138],[2,80],[3,500],[4,250]]
#   can attack before: [[1],[2],[3],[4]] / stun committed: true revision: 1 / can attack after: [[2],[3],[4]]

# 工具
node scripts/package-workbench.js       # 打包 Workbench（缺省 dist/chalk-workbench-v0.1 + MANIFEST + 启动冒烟）
node workbench/server.js --root examples/buy-item --port 8787            # 仅监听 127.0.0.1；只读缺省
node workbench/server.js --root examples/buy-item --port 8787 --enable-write
node src/cli.js --help
```

测试夹具放在仓库内 `tests/.tmp-*` 并在套件结束时清理（`tests/helpers/tmp-clean.js`）；若宿主拦截批量删除导致清尾失败，请在普通终端复跑。

## 目录结构

```text
src/                  解释器与运行时（20 文件，约 1.03 万行；无 Compiler/IR/产物）
  cli.js              唯一 require: ./host/api；支持 --json
  core/               lexer / parser / ast / loader / canonical / diagnostics
  sema/               analyzer / modules（IMPORT/EXPORT DAG）/ template（模板展开与卫生改名）
  interp/             eval（表达式/关系/规则/查询/视图求值）
  runtime/            runtime / rng / diff（事务、确定性随机、diff）
  persist/            save / replay（存档、校验和、影子表重放）
  host/               api.js（Host API v1；API_VERSION='1.0'，21 方法）
  mcp/                server.js（MCP 2026-07-28：只读 9 工具 + 4 写工具）
workbench/            Workbench（原生前端无构建；server.js + public/，仅经 Host API）
tests/                回归与一致性：run.js、conformance/、golden/、r3/、r4/、mcp/、workbench/、consistency/、examples/、book/、perf-bench.js、helpers/
examples/             7 套规则模型：buy-item / battle / quest / card / dnd / mud / pokemon
prototypes/           workbench-query（R2 查询组件原型，非生产，仅经 Host API + e2e）
scripts/              run-all.js、demo-three-cases.js、package-workbench.js、scan-no-game-terms.js
migrations/           迁移示例声明
docs/                 规范/企划/手册/阶段报告/研究/ADR/论文（见下）
archive/              M0–M4 legacy 源码与旧 DRPG MAKER 只读快照（不参与构建）
video/                纪录片成片 + 可复现工程源码（构建物不入库）
```

## 文档导览

| 文档 | 内容 |
|---|---|
| [docs/CHALK-0.1-STAGE-SUMMARY.md](docs/CHALK-0.1-STAGE-SUMMARY.md) | **0.1 阶段总结**：能力基线、证据、边界、本轮整改、遗留 |
| [docs/CHALK-0.2-PLAN.md](docs/CHALK-0.2-PLAN.md) | **0.2 开发计划**：WP1–WP6、出口判据、不做清单、风险 |
| [docs/VERSIONING.md](docs/VERSIONING.md) | 版本口径：产品 0.1/0.2、规范、Host API v1、契约字段、版本纪律 |
| [docs/spec/CHALK-SPEC-v0.1.md](docs/spec/CHALK-SPEC-v0.1.md) | **0.1 唯一规范性总纲**（164 条款 / E-01…E-13 / LIM-01…LIM-12 / 互查表） |
| [docs/HOST-API-V1.md](docs/HOST-API-V1.md) | Host API v1 契约（21 方法、13 字段信封、错误码、分页、路径沙箱） |
| [docs/GRL-PROJECT-PLAN.md](docs/GRL-PROJECT-PLAN.md) | 主企划书 v1.2（§0.6 目标修订、阶段计划、验收 A1–A18、防跑偏） |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | 验收记录 A1–A18 逐条实测（A1–A17 通过、A18 部分通过） |
| [docs/RELEASE-NOTES-v0.1.md](docs/RELEASE-NOTES-v0.1.md) | 0.1 版本说明（开发基线；交付内容、快速开始、验收结论、兼容性、证据索引） |
| [docs/CHALK-0.1-REVIEW-RECTIFICATION.md](docs/CHALK-0.1-REVIEW-RECTIFICATION.md) | 复盘整改报告（逐条核实、文档审计、目标调整、探针、路线） |
| [docs/adr/0020-v0.1-review-goal-realignment.md](docs/adr/0020-v0.1-review-goal-realignment.md) | ADR-0020：目标层级与规则组合研究议程 |
| [docs/phase-reports/composition-probe/](docs/phase-reports/composition-probe/README.md) | 规则组合能力探针（可复跑 97 行模型 + 结果 + 能/不能说明） |
| [docs/phase-reports/R5.md](docs/phase-reports/R5.md) · [R0](docs/phase-reports/R0.md)…[R4](docs/phase-reports/R4.md) | 阶段报告（WBS/验收/自验/偏差/审查返工闭环） |
| [docs/phase-reports/R6.md](docs/phase-reports/R6.md) | 0.2 backlog（24 条 = 18 + BL-50…BL-55；非排期承诺） |
| [docs/CHALK-PROJECT-MANAGEMENT-PAPER.md](docs/CHALK-PROJECT-MANAGEMENT-PAPER.md) · [Word](docs/CHALK-PROJECT-MANAGEMENT-PAPER.docx) | 论文《面向游戏规则组合的声明式语言研究——以 CHALK 为例》（2026-12-28 重写） |
| [docs/CHALK-BOOK.md](docs/CHALK-BOOK.md) · [docs/manual/index.html](docs/manual/index.html) | 《CHALK 语言之书》5 部 16 章；单页网页教程 14 章 |
| [docs/WORKBENCH-MANUAL.md](docs/WORKBENCH-MANUAL.md) · [WORKBENCH-HANDTEST.md](docs/WORKBENCH-HANDTEST.md) | Workbench 用户手册；真实 Chrome 手测 26/26 + 截图 |
| [docs/MCP-INTEGRATION.md](docs/MCP-INTEGRATION.md) · [MCP-SESSION-LOG.md](docs/MCP-SESSION-LOG.md) | MCP 接入说明；真实 stdio 联调日志 |
| [docs/README.md](docs/README.md) | 完整文档索引（当前主文档 / 阶段产出 / 历史基线 / 需求原文） |
| [docs/VIDEO-RESEARCH.md](docs/VIDEO-RESEARCH.md) · [VIDEO-SCRIPT.md](docs/VIDEO-SCRIPT.md) · [VIDEO-STORYBOARD.md](docs/VIDEO-STORYBOARD.md) | 20 分钟纪录片配套（成片 `video/chalk-documentary-1080p.mp4`，2026-12-27 制作，片中旧称 v1.0 对应当前 0.1） |

## 阶段历史（R0–R5，均已内部关闭）

| 阶段 | 内容 | 结果 |
|---|---|---|
| R0 | 问题界定、领域/规则模型、参考研究、ADR-0001…0015、语言草案 v0.1-draft | 自验 7/7（脚本已于 2026-12-28 校准） |
| R1 | 最小纵切：表/规则/约束/操作事务/查询/存档/重放/Host API/CLI | 56/56，verify-r1 52/52 |
| R2 | 查询层：GROUP BY/HAVING/UNION/子查询/聚合/视图/递归视图；查询组件原型 | 一致性 514/514 的一部分，verify-r2 27/27 |
| R3 | 模板/卫生宏/模块、Host API v1 冻结（15 方法）、MCP 只读、Workbench 只读外壳 | 49/49，verify-r3 49/49 |
| R4 | 存档硬化/迁移链/重放硬化/revision 并发/Host 追加至 21 方法/证明与影响/性能/扫描/MCP 受控写/Workbench 写模式/三端一致性。**R4 完成并内部关闭**（`R4-REVIEW.md` → `R4-REWORK.md` → `R4-CLOSURE-REVIEW.md`，verify-r4.mjs 73/73） | 215/215、33/33、37/37、18/18 |
| R5 | 三案例完整版、跨类型示例、规范 0.1 冻结、黄金集、`run-all.js`、Workbench 打包/手册/手测、MCP 联调、验收 A1–A18、版本说明。**R5 完成并内部关闭**（verify-r5.mjs 64/64） | A1–A17 通过、A18 部分通过；`run-all --with-verify` 19/19 |

历史阶段报告中的“候选发布 / 发布签字”为 2026-12-27 当时表述，0.1 校正后不再使用；阶段报告作为历史记录保留，口径以 [VERSIONING.md](docs/VERSIONING.md) 与 [0.1 阶段总结](docs/CHALK-0.1-STAGE-SUMMARY.md) 为准。

## 下一步：0.2

1. **WP1 基准集（BL-50）**：把规则组合探针扩展为 10 类修饰/组合、12–15 例可复跑基准，逐例标注“直接 / 模式绕过 / 不可表达”与代价。
2. **WP2 外部对照（BL-54）**：Dota 2 Modifier、Drools、VGDL、Ludii、boardgame.io、Machinations 统一维度对比（官方来源）。
3. **WP3 语义决策（BL-51/52）**：模式/库 vs 语言构造；优先级与冲突消解；结论先落 ADR，必要时才写规范草案与增量实现。
4. **WP4 有效值可解释性（BL-53）**：有效属性/状态来源分解的需求与原型。
5. **WP5 口径复核（BL-55）**、**WP6 基线维护**。
细节与出口判据见 [docs/CHALK-0.2-PLAN.md](docs/CHALK-0.2-PLAN.md)；未入 0.2 主线的条目留在 [R6.md](docs/phase-reports/R6.md)。

## 工作约束（已写死在企划书）

- 语言是唯一语义来源，解释器是唯一执行入口；CLI / Workbench / MCP 都只能调用同一个 Host API。
- Workbench 与 MCP 不解析 CHALK、不直接读写 `.chalk` / `.chalkc` / 存档文件、不绕过 COMMAND 与约束。
- 不把游戏专用概念（角色、技能、地图、金币等）做成语言内置关键字或运行时原语；案例只能使用同一语言、同一数据模型、同一解释器。
- 任何「已完成」声明都必须绑定可复跑命令与真实输出；测试不允许以 skipped 或删除断言伪装通过。
- 0.1 冻结面只接受勘误级澄清；任何新语义进入 0.2+，先证据与 ADR，不在 `src/` 静默实现。
