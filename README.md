# CHALK — 面向游戏规则及其组合的声明式语言（0.1）

**CHALK 是描述「游戏规则」的声明式语言**：人把游戏规则写成规则声明，唯一的解释器把它变成确定的数据结构与计算过程；再由统一的 Host API 支撑 CLI、类 Navicat 的 Workbench 与 AI 友好的 MCP Server。类比 SQL：`CREATE TABLE` 建出的是表，CHALK 的规则声明建出的是游戏规则——语义唯一，给定输入与种子行为确定可复现。

> 立项理念、五条公理、`Rule` 数据结构与术语口径见 **[docs/CHARTER.md](docs/CHARTER.md)**；下一步方向见 **[docs/CHALK-0.2-PLAN.md](docs/CHALK-0.2-PLAN.md)**；完整文档地图见 [docs/README.md](docs/README.md)。

> **当前版本：0.1（开发基线，不是正式发布）** — 2026-12-27 冻结，2026-12-28 校正版本口径（见 [docs/VERSIONING.md](docs/VERSIONING.md)）。下一版本 **0.2** 以「规则数据模型 + 规则组合」为主轴，先证据后语法。



> **0.1 能力边界**：已实现静态表、存档表、操作指令、声明式规则、类 SQL 查询与受限元编程的解释执行，以及约束/事务/存档/迁移/重放与三端接口；**规则修饰与组合（多来源修饰、叠加/覆盖/互斥/禁止/优先级、移除重算、有效值来源解释）尚未成为一等语义**，只能以普通表 + 视图 + 规则手工建模。0.1 因此归类为「基础规则引擎 + 确定性执行/存档工程基线」，缺口见 [0.1 阶段总结](docs/CHALK-0.1-STAGE-SUMMARY.md)、[复盘整改报告](docs/CHALK-0.1-REVIEW-RECTIFICATION.md) 与 [R6](docs/archive/phase-reports/R6.md) §6（BL-50…BL-55）。

## 四个交付物

1. **CHALK 语言**：0.1 冻结规范（164 条款 + 勘误 E-01…E-14 + LIM-01…LIM-12 + 条款↔测试互查表）、示例与一致性测试。
2. **游戏规则解释器与运行时**：解释器直解（**无编译阶段、无 IR/字节码/执行产物**），含静态检查、规则/查询求值、操作事务、存档/迁移/重放；对外提供 Host API v1（21 方法）。
3. **CHALK Workbench**：类 Navicat 的可视化工作台（对象树、表数据、查询编辑器、COMMAND dry-run/执行确认、diff、证明/解释/影响、存档管理）；不是拖拽式游戏制作器。
4. **CHALK MCP Server**：面向 AI 代理的 MCP 接口（2026-07-28 无状态协议）；默认只读 9 工具，写工具默认关闭、显式开启并逐次审批，所有调用经 Host API 并写审计日志。

## 0.1 结论一览

- **已验证（工程）**：四交付物可用、可复跑；7 套规则模型（`buy-item`/`battle`/`quest` + `card`/`dnd`/`mud`/`pokemon`）运行在同一引擎、同一 Host API 上；三端（CLI/Workbench/MCP）经 Host 一致；确定性存档/重放/迁移/并发互斥/证明/影响可用。
- **未证明（不作结论）**：规则组合表达完备、跨项目复用收益、治理收益、比传统开发更高效；MCP 真实第三方 AI 客户端联调未完成（LIM-09 / BL-35，验收 A18 部分通过）。
- **不在范围**：动作游戏、实时调度、动画、物理；内置 PHASE/事件/定时器；内置游戏概念关键字。

## 快速开始与回归基线

环境：Node.js 22 LTS 及以上（实测 v22.23.4 与 v24.18.0；零第三方依赖、无根 `package.json`/`node_modules`、CommonJS；测试为自建 runner）。

```bash
# 一条命令全量回归：15 套件/门禁（末行 FULL-REGRESSION PASS suites=15 passed=15 failed=0；含 0.2 WP1 规则组合基准）
node scripts/run-all.js
# 追加阶段自验 verify-r1..r5（20 项）→ FULL-REGRESSION PASS suites=20 passed=20 failed=0
node scripts/run-all.js --with-verify

# 分项入口
node tests/run.js                       # R1 核心：58/58
node tests/golden/run.js                # 黄金集：10 用例/106 步，双跑字节一致
node tests/conformance/run.js           # 一致性总入口：514/514
node tests/conformance/spec-v0.1.js     # 0.1 规范校验：22/22（冻结标记/条款/互查表/逐字示例）
node tests/r3/run.js                    # R3 语言层：49/49
node tests/r4/run.js                    # R4 内核：225/225
node docs/research/composition-bench/run.js # 0.2 WP1 组合基准：12/12（已并入 run-all）
node tests/mcp/run.js                   # MCP：33/33（只读 23 + 受控写 10）
node tests/workbench/e2e.js             # Workbench E2E：37/37
node tests/consistency/run.js           # 三端一致性：18/18
node tests/examples/run.js              # 跨类型示例：12/12
node prototypes/workbench-query/e2e.js  # R2 查询组件原型 E2E：20/20
node prototypes/rule-model/probe.js     # 0.2 P-3 L2 规则模型原型：92/92（不改 0.1、不进 run-all）
node prototypes/rule-model/eval-probe.js # 0.2 P-4/P-5/P-6 组合求值、来源解释与裁定回归原型：107/107
node prototypes/rule-model/patterns/run.js   # 0.2 P-6 模式库：属性/技能/状态三套示例 + 静态检查器接入（17 场景）
node prototypes/rule-model/patterns/probe.js # 0.2 模式库探针：72/72（0.1 validate + 检查器负例 + 约定告警 + 模板）
node docs/research/comparison/run.js    # 0.2 F-5 EXP-0002 同题对照校验台：33/33（3 实现 × 11 向量）
CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/research/comparison/execution/probe.js # F-5 真实用户执行 harness 自测：27/27（仅机制，不是用户数据）
node tests/workbench/first-open-smoke.js # F-6 浏览器级首次打开冒烟：12/12（需本机 Chrome/Edge）
node tests/perf-bench.js                # 性能基准
node scripts/scan-no-game-terms.js      # 静态扫描：SCAN PASS files=25 hits=0
node scripts/demo-three-cases.js        # 三案例演示：48 步 / 291 断言（seed=20261227）
node tests/book/verify-book.js          # 《CHALK 语言之书》示例校验：BOOK-VERIFY pass=22 fail=0
node scripts/check-doc-links.js         # 文档链接检查：DOC-LINKS PASS（0 断链）

# Rider / IDEA 插件 0.2.0（独立 Gradle 构建，不进 run-all；JDK 21）
cd plugins/rider-chalk && JAVA_HOME="C:/Program Files/Java/jdk-21" ./gradlew test buildPlugin --console=plain
# 期望：11/11 JUnit 通过，BUILD SUCCESSFUL；安装包见 plugins/rider-chalk/README.md

# 阶段自验（scripts/verify/；verify-r0 为 R0 历史收口脚本）
node scripts/verify/verify-r1.mjs       # 52/52
node scripts/verify/verify-r2.mjs       # 27/27
node scripts/verify/verify-r3.mjs       # 49/49
node scripts/verify/verify-r4.mjs       # 73/73
node scripts/verify/verify-r5.mjs       # 64/64

# 规则组合探针（0.1 现状证据，归档目录内可复跑）
node docs/archive/phase-reports/composition-probe/run.js

# 工具
node scripts/package-workbench.js       # 打包 Workbench（缺省 dist/chalk-workbench-v0.1 + MANIFEST + 启动冒烟）
node workbench/server.js --root examples/buy-item --port 8787            # 仅监听 127.0.0.1；只读缺省
node workbench/server.js --root examples/buy-item --port 8787 --enable-write
node src/cli.js --help
```

测试夹具放在仓库内 `tests/.tmp-*` 并在套件结束时清理（`tests/helpers/tmp-clean.js`）；若宿主拦截批量删除导致清尾失败，请在普通终端复跑。

## CI 与 GitHub Actions 核验

最小 CI 定义在 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)（`windows-latest` + Node 22，零 npm 依赖），触发为 `push`（`master`/`main`）、`pull_request`、`workflow_dispatch`，依次执行 4 步：`run-all --with-verify`（15 套件 + verify-r1..r5 = 20 项）、`check-doc-links`、`scan-no-game-terms`、`verify-r0`。记录见 [docs/CI-AND-RERUN.md](docs/CI-AND-RERUN.md) §4。

**核验条件**（本机无 `gh`/token 时以 GitHub REST API 返回的 `conclusion` 为准，不下载 step 原始日志）：

| 核验项 | 通过判据 | 查看命令 |
|---|---|---|
| 工作流已注册 | `chalk-ci` 在工作流列表中且 `state=active`（id `471840432`） | `curl -s https://api.github.com/repos/66t/chalk-dsl/actions/workflows` |
| 本次提交有运行 | 最近 runs 中存在 `event=push` 且 `head_sha` = `git rev-parse HEAD` 的记录 | `curl -s "https://api.github.com/repos/66t/chalk-dsl/actions/runs?per_page=5"` |
| Run 结论 | 该 run `status=completed` 且 `conclusion=success` | 同上（取该记录的 `id`） |
| Job 结论 | `regression (22.x)`（`windows-latest`）`conclusion=success` | `curl -s https://api.github.com/repos/66t/chalk-dsl/actions/runs/<id>/jobs` |
| Step 结论 | `Full regression (run-all --with-verify, 20 items)`、`Doc links (0 broken)`、`Static scan (no game terms)`、`R0 self-check` 均为 `success` | 同上（`jobs[].steps[].conclusion`） |

**已核验记录（2026-12-29）**：run `52342247573`（push `6d11080`）与 run `52342955657`（push `b304cd5`）均 `completed` / `success`，job `regression (22.x)` 及全部 step 均 `success`；同 HEAD 从远端干净克隆本地复跑 `run-all --with-verify` → `FULL-REGRESSION PASS suites=20 passed=20 failed=0`，`check-doc-links` / `scan-no-game-terms` / `verify-r0` 均通过。残余：第二人类复核（见 [docs/CI-AND-RERUN.md](docs/CI-AND-RERUN.md)）。

Rider / IDEA 插件 0.2.0 使用独立工作流 [`.github/workflows/rider-plugin-ci.yml`](.github/workflows/rider-plugin-ci.yml)：JDK 21 + Node 22，在插件/CLI/模式库变更时运行 `./gradlew test buildPlugin`（11/11 JUnit）；不阻塞主 `chalk-ci` 的 20 项回归口径。

## 目录结构

```text
src/                  解释器与运行时（20 文件，约 1.03 万行；无 Compiler/IR/产物）
  cli.js              唯一 require: ./host/api；支持 --json
  core/               lexer / parser / ast / loader / canonical / diagnostics
  sema/               analyzer / modules（IMPORT/EXPORT DAG）/ template（模板展开与卫生改名）
  interp/             eval（表达式/关系/规则/查询/视图求值）、prove
  runtime/            runtime / rng / diff（事务、确定性随机、diff）
  persist/            save / replay / migrate（存档、校验和、影子表重放、迁移）
  host/               api.js（Host API v1；API_VERSION='1.0'，21 方法）
  mcp/                server.js（MCP 2026-07-28：只读 9 工具 + 4 写工具）
workbench/            Workbench（原生前端无构建；server.js + public/，仅经 Host API）
tests/                回归与一致性：run.js、conformance/、golden/、r3/、r4/、mcp/、workbench/、consistency/、examples/、book/、perf-bench.js、helpers/
examples/             7 套规则模型：buy-item / battle / quest / card / dnd / mud / pokemon
prototypes/           workbench-query（R2 查询组件原型）、rule-model（0.2 P-3/P-4/P-5/P-6 规则模型原型：投影/静态检查/影响分析/组合求值/来源解释/模式库三套示例与检查器接入/P-5 收口）、page-model（三层形状探针 19/19）
plugins/              rider-chalk（JetBrains Rider/IDEA 插件 0.2.0，见 plugins/rider-chalk/README.md；独立 Gradle 构建，不进 run-all）
scripts/              run-all.js、demo-three-cases.js、package-workbench.js、scan-no-game-terms.js、check-doc-links.js
  verify/             verify-r0…verify-r5.mjs（阶段自验脚本）
migrations/           迁移示例声明
docs/                 理念/计划/规范/契约/ADR/手册/验收快照/研究稿/归档（见 docs/README.md）
archive/              M0–M4 legacy 源码与旧 DRPG MAKER 只读快照（不参与构建）
video/                纪录片成片 + 可复现工程源码（构建物不入库）
```

## 文档导览

| 文档                                                                                                        | 内容                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [docs/CHARTER.md](docs/CHARTER.md)                                                                        | **立项理念与方向**：五条公理、三层划分、`Rule` 数据结构、术语表、冲突登记                                                                      |
| [docs/CHALK-0.2-PLAN.md](docs/CHALK-0.2-PLAN.md)                                                          | **0.2 开发计划**：规则数据模型（WP7）为主线，WP1–WP6、出口判据、不做清单                                                                   |
| [docs/spec/CHALK-SPEC-v0.1.md](docs/spec/CHALK-SPEC-v0.1.md)                                              | **0.1 唯一规范性总纲**（164 条款 / E-01…E-14 / LIM-01…LIM-12 / 互查表）                                                       |
| [docs/HOST-API-V1.md](docs/HOST-API-V1.md)                                                                | Host API v1 契约（21 方法、13 字段信封、错误码、分页、路径沙箱）                                                                       |
| [docs/ERROR-CODES.md](docs/ERROR-CODES.md)                                                                | 错误码全集 104 码矩阵                                                                                                   |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)                                                                  | 验收记录 A1–A18 逐条实测（A1–A17 通过、A18 部分通过）                                                                            |
| [docs/RELEASE-NOTES-v0.1.md](docs/RELEASE-NOTES-v0.1.md)                                                  | 0.1 版本说明（开发基线；交付内容、快速开始、验收结论、兼容性、证据索引）                                                                          |
| [docs/CHALK-0.1-STAGE-SUMMARY.md](docs/CHALK-0.1-STAGE-SUMMARY.md)                                        | 0.1 阶段总结（基线、证据、边界、遗留）                                                                                           |
| [docs/CHALK-0.1-REVIEW-RECTIFICATION.md](docs/CHALK-0.1-REVIEW-RECTIFICATION.md)                          | 复盘整改报告（逐条核实、探针证据、目标调整）                                                                                          |
| [docs/adr/README.md](docs/adr/README.md)                                                                  | 架构决策记录总表（ADR-0020 目标层级；ADR-0021 规则制品 vs 执行 IR）                                                                  |
| [docs/archive/phase-reports/R6.md](docs/archive/phase-reports/R6.md)                                      | 0.2 backlog（24 条 = 18 + BL-50…BL-55；非排期承诺）                                                                      |
| [docs/CI-AND-RERUN.md](docs/CI-AND-RERUN.md)                                                              | 最小 CI（`.github/workflows/ci.yml`）与干净克隆独立复跑记录；§4 为 GitHub Actions 首跑实测（run `52342247573`、`52342955657`）           |
| [docs/CHALK-BOOK.md](docs/CHALK-BOOK.md) · [docs/manual/index.html](docs/manual/index.html)               | 《CHALK 语言之书》5 部 16 章；单页网页教程 14 章                                                                                |
| [docs/WORKBENCH-MANUAL.md](docs/WORKBENCH-MANUAL.md) · [docs/MCP-INTEGRATION.md](docs/MCP-INTEGRATION.md) | Workbench 用户手册（手测见 [HANDTEST](docs/WORKBENCH-HANDTEST.md)）；MCP 接入说明（联调见 [SESSION-LOG](docs/MCP-SESSION-LOG.md)） |
| [docs/archive/](docs/archive/)                                                                            | 归档：R0–R5 报告与审查/返工/复审、主企划书、历史规范、论文、视频稿                                                                           |
| [docs/README.md](docs/README.md)                                                                          | 完整文档索引（主文档 / 规范契约 / 决策 / 交付材料 / 验收快照 / 归档）                                                                      |
| [plugins/rider-chalk/README.md](plugins/rider-chalk/README.md)                                            | Rider / IDEA 插件 0.2.0（L1 规则标注 sidecar 校验/补全/跳转、CLI 校验动作、构建与安装）                                                      |

## 阶段历史（R0–R5 均已内部关闭）

| 阶段 | 内容                                                                                                                                                                            | 结果                                               |
| -- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| R0 | 问题界定、领域/规则模型、参考研究、ADR-0001…0015、语言草案                                                                                                                                          | 自验 7/7                                           |
| R1 | 最小纵切：表/规则/约束/操作事务/查询/存档/重放/Host API/CLI                                                                                                                                       | 58/58，verify-r1 52/52                            |
| R2 | 查询层：GROUP BY/HAVING/UNION/子查询/聚合/视图/递归视图；查询组件原型                                                                                                                               | verify-r2 27/27                                  |
| R3 | 模板/卫生宏/模块、Host API v1 冻结（15 方法）、MCP 只读、Workbench 只读外壳                                                                                                                         | 49/49，verify-r3 49/49                            |
| R4 | 存档硬化/迁移链/重放硬化/revision 并发/Host 追加至 21 方法/证明与影响/性能/扫描/MCP 受控写/Workbench 写模式/三端一致性。**R4 完成**并内部关闭（`R4-REVIEW.md` → `R4-REWORK.md` → `R4-CLOSURE-REVIEW.md`，verify-r4.mjs 73/73） | 225/225、33/33、37/37、18/18                        |
| R5 | 三案例完整版、跨类型示例、规范 0.1 冻结、黄金集、`run-all.js`、Workbench 打包/手册/手测、MCP 联调、验收 A1–A18、版本说明。**R5 完成**并内部关闭（verify-r5.mjs 64/64）                                                          | A1–A17 通过、A18 部分通过；`run-all --with-verify` 20/20（2026-12-29 并入 WP1 后） |

阶段报告已归档：[docs/archive/phase-reports/R5.md](docs/archive/phase-reports/R5.md)（含 R0–R5 全部报告、审查与返工记录）。旧表述「候选发布 / 发布签字」为 2026-12-27 当时口径，现行口径以 [docs/VERSIONING.md](docs/VERSIONING.md) 为准。

## 下一步：0.2

1. **规则数据模型（WP7，主线）**：`Rule` 五元组 + kind + 关系边 + 组合算子 + 三层分离 → L1 规范草案与基准案例标注。
2. **WP1 基准集（BL-50）**：把规则组合探针扩为 10 类修饰/组合、12–15 例可复跑基准。
3. **WP2 外部对照（BL-54）**、**WP3 语义决策（BL-51/52）**、**WP4 有效值可解释性（BL-53）**、**WP5 口径复核（BL-55）**、**WP6 基线维护**。  
   细节与出口判据见 [docs/CHALK-0.2-PLAN.md](docs/CHALK-0.2-PLAN.md)。

## 工作约束

- 语言是唯一语义来源，解释器是唯一执行入口；CLI / Workbench / MCP 都只能调用同一个 Host API。
- Workbench 与 MCP 不解析 CHALK、不直接读写 `.chalk` / `.chalkc` / 存档文件、不绕过 COMMAND 与约束。
- 不把游戏专用概念（角色、技能、地图、金币等）做成语言内置关键字或运行时原语；案例只能使用同一语言、同一数据模型、同一解释器。
- 任何「已完成」声明都必须绑定可复跑命令与真实输出；测试不允许以 skipped 或删除断言伪装通过。
- 0.1 冻结面只接受勘误级澄清（如 E-14）；任何新语义进入 0.2+，先证据与 ADR，不在 `src/` 静默实现。
