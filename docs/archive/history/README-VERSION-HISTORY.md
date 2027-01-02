# CHALK — 面向游戏规则的声明式语言（0.4 内部发布）

**CHALK 是描述「游戏规则」的声明式语言**：人把游戏规则写成规则声明，唯一的解释器把它变成确定的数据结构与计算过程；再由统一的 Host API 支撑 CLI、类 Navicat 的 Workbench 与 AI 友好的 MCP Server。类比 SQL：`CREATE TABLE` 建出的是表，CHALK 的规则声明建出的是游戏规则——语义唯一，给定输入与种子行为确定可复现。

> 立项理念与术语口径见 **[docs/CHARTER.md](../../CHARTER.md)**（⚠ 其中 §4/§8 已按 2026-12-30 方向修订挂起）；**先看哪里**：新读者 → [docs/CHALK-TUTORIAL.md](../../CHALK-TUTORIAL.md)（0.1 入门 + §14.6 版本增量）与 [examples-v0.3/README.md](../../../examples-v0.3/README.md)（0.3 最小闭环）；查当前版本 → 下方版本段与 [docs/README.md](DOCS-STATUS-LEDGER-2026-12-31.md)「状态速查」；[docs/CHALK-0.2-GOALS.md](../../CHALK-0.2-GOALS.md) 是 2026-12-30 的 0.2 方向校正记录（R1–R3 已按其收口），不再作为现行版本口径；完整文档地图见 [docs/README.md](DOCS-STATUS-LEDGER-2026-12-31.md)（旧方向文档已物理归档到 `docs/archive/superseded/2026-12-30/`，历史评审/快照移到根 `archive/`）。

> **当前版本：0.4（内部发布，R5-2 规范收口 + R6 元编程/生态补齐 + R6 后续 0.4 发布包，2026-12-31；不是 1.0、不是正式发布、未对外发布）** — 0.1 为冻结基线（2026-12-27，`languageVersion: "0.9-r1"`）原样保留可复跑，0.2、0.3 为前一内部发布版本（0.3 内部发布见下）；默认语言版本仍为 0.1，0.2（`languageVersion: "0.2"`）、0.3（`languageVersion: "0.3"`）与 0.4（`languageVersion: "0.4"`）分别经 `--lang 0.2` / `--lang 0.3` / `--lang 0.4`（或 `CHALK_LANG`）启用（版本口径见 [docs/VERSIONING.md](../../VERSIONING.md)）。
>
> **0.2 方向校正（2026-12-30）**：旧 0.2 计划（「规则数据模型 + 规则组合」为主轴）与 ADR-0024（「0.2 不新增语言语法」）**已作废**，不再作为依据。现行 **0.2 目标**：把 CHALK 校准为贴合游戏设计思维的**游戏规则元语言**——修正 HP/边界语义（`MAX(0, HP−Damage)`，不回滚）、解决 IF/ELSE 条件表达繁琐、以俄罗斯方块/中国象棋/国际象棋/斗地主/炸金花五类游戏验证通用性，并完成核心最小化与架构评估。
> 入口：[反馈分析](../../CHALK-0.2-FEEDBACK-ANALYSIS.md) · [0.2 目标](../../CHALK-0.2-GOALS.md) · [清理台账](../../CHALK-0.2-CLEANUP-LEDGER.md)
>
> **0.2 内部发布（2026-12-31，R3 收口）**：0.2 规范版本由 R1 定稿（[13](../../0.2/13-SPEC-0.2-DRAFT.md) v1.0）→ R2 实现（版本门控 + `IF/ELSE` 条件糖 + 标量 `MAX/MIN/CLAMP`）→ R3 迁移收口——[单文件规范 v0.2](../../spec/CHALK-SPEC-v0.2.md)（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌）、[发布说明 RELEASE-NOTES-v0.2.md](../../RELEASE-NOTES-v0.2.md)、`examples-v0.2/`（7 套迁移 + 井字棋）、`tests-v0.2/` **78/78**（T-14 / T-06 / T-07 / T-31 / T-32 / T-33 / T-35）、0.2 golden 13 用例 / 127 步、Rider 插件 **0.2.1**（JUnit 22/22）、发布包 `node scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip`）；0.1 冻结面与 `run-all --with-verify` 20/20 保持；**Gate R3 达成**。
>
> **R4 元编程扩展（2026-12-31；R4-1…R4-5 完成，0.3 edition 已实现并收口，R4 后续内部发布）**：按 DEC-10（元编程轴与能力上限）/ DEC-14（四条缺口取舍）立项并落地**元编程扩展第一波：结构化字段块实参**——`APPLY` 可传字段块 `{ id Int PRIMARY KEY, hp Int, ... }`，模板体 `TABLE $t { $fields }`（可与字面列混写），展开期在 AST 层把块拼入表列与键；只用于新建表（不追加已定义表）。**新开 0.3 edition**（`languageVersion: "0.3"`，0.3 ⊇ 0.2，默认仍 0.1；0.1 / 0.2 冻结面零改动），0 新关键字 / 0 新错误码 / 0 新 Host API，`MAX_FIELD_BLOCK_ITEMS = 64`。范围：RM-42 主线 + RM-45 成本对照；RM-43（编译期条件/迭代）、RM-44（宏）不做挂账。立项书 [docs/0.2/14-R4-METAPROG-CHARTER.md](../../0.2/14-R4-METAPROG-CHARTER.md)、[ADR-0026](../../adr/0026-r4-structured-field-block-args.md)（**Accepted**）、S-08 草案 [docs/0.2/15-SPEC-0.3-S08-DRAFT.md](../../0.2/15-SPEC-0.3-S08-DRAFT.md)；实现 `lang.js`/`ast.js`/`parser.js`/`template.js` 4 文件 +130/−15 行；探针 `docs/0.2/data/r4/rm42-probe.*` 23/23、0.2 套件 78/78、0.1 全量 20/20；**R4-3 完成**：正式套件 [tests-v0.3/README.md](../../../tests-v0.3/README.md)（`node tests-v0.3/run.js`，T-40-01…12 **12/12**，证据 `docs/0.2/data/r4/rm42-v03-suite.txt`，落点映射 `rm42-landing-map.md`）；**R4-4 完成**：RM-45 三臂成本对照——字段块模板 31 有效行 vs 手写 104（−70.2%）/ 多整表模板 113（−72.6%），行为副本 4→1、改一处 4/4 vs 1/4、新增实体表 +1 vs +23/+26、共享字段 4/4/4 持平，三臂行为等价 sha256 一致 `8693e8f1…`，08 风格改动面统计 4 文件 +130/−15 / analyzer 零改动（证据 `docs/0.2/data/r4/rm45-cost.{md,json}` + `cost/` 三臂样本，09 §12）。**R4-5 完成 / Gate R4 达成**：规范收口 [CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md) 单文件（卷 A S-08 + 卷 B v0.2 全文逐字内嵌）与 [RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md)（内部版本、未对外发布）；`tests-v0.3/` 增 T-41-01…06 发布校验 → **18/18**（T-40 12 + T-41 6）；`src/cli.js` 用法 `--lang <0.1|0.2|0.3>`；0.1 全量 20/20、0.2 78/78、0.3 18/18；默认语言版本仍 0.1（R4 收口当时产品版本记 0.2 内部发布）；**Gate R4 达成**。**R4 后续 · 0.3 发布包（2026-12-31，0.3 内部发布）**：`node scripts/package-release-03.js` → `dist/chalk-0.3.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest` + `languageVersions`）+ `dist/chalk-0.3.0.zip`（包自包含（docs 全量 + `tests-r5` + `prototypes` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计）；打包后在 zip 解压副本上冒烟 10 步：0.1 / 0.2 / 0.3 validate + 0.3 字段块命令执行 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内文档链接 0 断链 + Workbench 手册页在位）；[RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md) 改为内部发布口径（内部版本，未对外发布）；`tests-v0.3/` 增 T-42 发布包校验（8）→ **26/26**（T-40 12 + T-41 6 + T-42 8）；J3 离线重标由 R5-3/RM-52 提供（`scripts/save-relabel.js`）；证据 [docs/0.2/data/release-0.3/](../../0.2/data/release-0.3/README.md)；0.1 全量 20/20、0.2 78/78、R5 34/34、0.3 26/26；0.4 发布包未做。
>
> **R5-1 可见性 H1（2026-12-31，RM-51 完成）**：按 DEC-07 / DEC-19 实现**宿主层读时过滤**（H1）——Host 构造 `visibility`（`{ tables: { 表名: 归属列 } }`）+ `viewer`（`"*"` 为裁判视角），配置策略后 7 个受约束读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）缺视角报 `E_ARG_MISSING`；过滤在派生只读 Runtime 快照上完成，**语言层零改动**；`save.save` 永远写全量、`save.replay` 全量重放、`save.load` 幂等指纹含 `viewer`、`save.verify` 对非裁判视角脱敏诊断；CLI `--visibility`/`--viewer`、MCP `CHALK_VISIBILITY`/`CHALK_VIEWER`（工具 schema 不暴露 viewer）、Workbench `createWorkbenchServer({ visibility, viewer })` / `--visibility` / `--viewer` 固定视角。**0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变**；0.1 / 0.2 / 0.3 冻结面零改动；正式套件 [tests-r5/](../../../tests-r5/README.md) **T-51-01…15 = 15/15**（独立于 0.1/0.2/0.3）、0.1 全量 20/20、0.2 78/78、0.3 18/18；设计书 [docs/0.2/16-R5-VISIBILITY-HOST.md](../../0.2/16-R5-VISIBILITY-HOST.md)、[ADR-0027](../../adr/0027-r5-visibility-host-read-filter.md)（**Accepted**）、证据 `docs/0.2/data/r5/`；后续 R5 = RM-52 J3 迁移工具等。
>
> **R5-2 可见性 H2（2026-12-31，RM-55 完成，0.4 edition）**：依 DEC-19 选项 B 单独立项（DEC-24）实现**语言可见性谓词**——表体 `VISIBLE WHEN <Bool 谓词>`（至多一处）+ 保留字 `VIEWER`（请求者标量）；新开 **0.4 edition**（`languageVersion: "0.4"`，0.4 ⊇ 0.3，默认仍 0.1；0.1–0.3 同写法 `E_PARSE_EXPECTED`）；`VIEWER` 仅在 `phase:'query'`（actor 模式）生效，写命令/约束/`save.save`/`save.replay`/`save.load` 运行时/`save.verify` 完整性判定为**系统模式（全量）**；与 H1 叠加取 AND；Host `viewer` 兼作 actor 透传只读 Runtime，模型含谓词时 7 受约束出口缺视角 `E_ARG_MISSING`；`objects.describe` 附 `visibleWhen` 文本；CLI `--lang`/`--viewer`、MCP `CHALK_LANG`/`CHALK_VIEWER`、Workbench `lang`/`--lang` 适配（0.4 下可仅给 viewer 作 actor）。**0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变**；0.1 / 0.2 / 0.3 冻结面零改动；正式套件 [tests-r5/](../../../tests-r5/README.md) **T-52-01…12 = 12/12**（R5 合计 **27/27**）、0.1 全量 20/20、0.2 78/78、0.3 18/18；设计书 [docs/0.2/17-R5-VISIBILITY-LANG.md](../../0.2/17-R5-VISIBILITY-LANG.md)、[ADR-0028](../../adr/0028-r5-visibility-lang-predicate.md)（**Accepted**）、规范 [docs/spec/CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)（S-09）、[RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md)（0.4 规范内部收口、未对外发布）、证据 `docs/0.2/data/r5/`。
>
> **R6 其余关闭（2026-12-31；RM-61 补齐已先行落 0.4 S-11/S-12/S-13）：0.4 再落 S-14 规则体析取 `OR` + S-15 受限批量写 E1（RM-63 / DEC-28）、S-16 L2 标准库 `lib/`（RM-62 / DEC-29），并完成 RM-64 工具链（Rider 插件 0.4.0 + CLI `prove` 文本证明树）与 RM-65 第六游戏样本（DEC-30）**：`lib/<topic>.chalk` 四主题（`geo`/`grid`/`stage`/`resources`）+ `lib/README.md`；`examples-v0.4/minesweeper`（第六游戏样本）+ `examples-v0.4/tictactoe` + `examples-v0.3/tictactoe`；`tests-v0.4/` 增 T-58/T-59/T-60 → **29/29**（T-54 4 + T-55 5 + T-56 4 + T-57 4 + T-58 4 + T-59 3 + T-60 5）；0 新错误码（104 行）/ 0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）/ 0 新 Host 方法（21）/ 信封 13 字段不变；0.1–0.3 冻结面与 0.4 卷 B 逐字内嵌零改动；既有套件保持 0.1 20/20、0.2 78/78、0.3 26/26、R5 34/34。聚合（P-02-10）与排序连续段（P-02-12）按 DEC-28 关闭不做（[ROADMAP §8](../../0.2/10-ROADMAP.md)、[DECISIONS](../../0.2/11-DECISIONS.md)）。
>
> **0.4 内部发布（2026-12-31，R6 后续）**：0.4 发布包 `node scripts/package-release-04.js` → `dist/chalk-0.4.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest` + `languageVersions` 0.1–0.4）+ `dist/chalk-0.4.0.zip`（包自包含：`docs` 全量（不含 `docs/audit` 过程审计）+ `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页）；打包后在 zip 解压副本上冒烟 14 步（0.1 / 0.2 / 0.3 / 0.4 validate + 0.3 字段块命令执行 + 0.4 命令执行 + 0.4 `prove` 证明树 + `demo-boundary-02` + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内 0.4 核心套件 29/29 + 包内文档链接 0 断链 + 手册页在位）；0.4 套件 `node tests-v0.4/run.js` **37/37**（核心 29/29 = T-54…T-60 + 发布校验 T-61 8）；规范 [CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)、版本说明 [RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md)（内部发布口径）、标准库 [lib/README.md](../../../lib/README.md)、样本 [examples-v0.4/README.md](../../../examples-v0.4/README.md)、测试 [tests-v0.4/README.md](../../../tests-v0.4/README.md)、证据 [docs/0.2/data/release-0.4/](../../0.2/data/release-0.4/README.md)。默认语言版本仍 0.1，0.4 经 `--lang 0.4` 显式启用；0.2 / 0.3 发布物料保持原样未改：旧打包脚本身份（包名/版本/`languageVersions`）与命令不变，但包含清单随当前仓库增长（0.3 重建带入 v0.4 规范/说明/打包脚本等，0.2 重建带入 0.3/0.4 打包脚本），重建内容不等于历史包，历史证据数字为时点记录（见 [docs/0.2/data/release-0.4/README.md](../../0.2/data/release-0.4/README.md)）。



> **0.1 能力边界**：已实现静态表、存档表、操作指令、声明式规则、类 SQL 查询与受限元编程的解释执行，以及约束/事务/存档/迁移/重放与三端接口。0.1 归类为「基础规则引擎 + 确定性执行/存档工程基线」；已知边界（修饰/组合无原生语义、无 IF/ELSE 条件结构、边界截断缺通用能力、无事件/定时器）见 [0.1 阶段总结](../../CHALK-0.1-STAGE-SUMMARY.md)。⚠ 旧 0.2 曾把「规则修饰与组合」定为主线，该方向已于 2026-12-30 校正，见 [0.2 目标](../../CHALK-0.2-GOALS.md)。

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
# 一条命令全量回归：15 套件/门禁（末行 FULL-REGRESSION PASS suites=15 passed=15 failed=0；含 0.1 规则组合历史基准）
node scripts/run-all.js
# 追加阶段自验 verify-r1..r5（20 项）→ FULL-REGRESSION PASS suites=20 passed=20 failed=0
node scripts/run-all.js --with-verify

# 0.2 新版本套件（独立于 0.1 tests/）→ v0.2 SUITE suites=7 total=78 passed=78 failed=0
node tests-v0.2/run.js
# 0.3 套件（独立于 0.1 tests/ 与 0.2 tests-v0.2/）→ v0.3 SUITE suites=3 total=26 passed=26 failed=0
node tests-v0.3/run.js
# 0.4 套件（独立于 0.1/0.2/0.3/R5 套件）→ v0.4 SUITE suites=8 total=37 passed=37 failed=0
node tests-v0.4/run.js
# R5 宿主层可见性套件（独立于 0.1/0.2/0.3 套件）→ r5 SUITE suites=3 total=34 passed=34 failed=0
node tests-r5/run.js
# 0.3 最小示例（字段块模板 + 存档表 + 规则/视图/约束/操作/命令）
node src/cli.js validate --lang 0.3 --system examples-v0.3/library/system.chalk --content examples-v0.3/library/content.chalkc
node src/cli.js query --lang 0.3 --system examples-v0.3/library/system.chalk --content examples-v0.3/library/content.chalkc --query "SELECT * FROM OpenLoan"
# 0.2 边界演示 / 0.2 发布包（0.2 冻结物料）/ 0.3 发布包（0.3 内部发布）
node scripts/demo-boundary-02.js
node scripts/package-release.js
node scripts/package-release-03.js
# 0.4 发布包（0.4 内部发布）：dist/chalk-0.4.0/ + dist/chalk-0.4.0.zip + zip 解压副本冒烟 14 步
node scripts/package-release-04.js

# 分项入口
node tests/run.js                       # R1 核心：58/58
node tests/golden/run.js                # 黄金集：10 用例/106 步，双跑字节一致
node tests/conformance/run.js           # 一致性总入口：514/514
node tests/conformance/spec-v0.1.js     # 0.1 规范校验：22/22（冻结标记/条款/互查表/逐字示例）
node tests/r3/run.js                    # R3 语言层：49/49
node tests/r4/run.js                    # R4 内核：225/225
node docs/research/composition-bench/run.js # 0.1 属性/组合历史基准：12/12（已并入 run-all；不属 0.2 新方向度量）
node tests/mcp/run.js                   # MCP：33/33（只读 23 + 受控写 10）
node tests/workbench/e2e.js             # Workbench E2E：37/37
node tests/consistency/run.js           # 三端一致性：18/18
node tests/examples/run.js              # 跨类型示例：12/12
node prototypes/workbench-query/e2e.js  # R2 查询组件原型 E2E：20/20
node prototypes/rule-model/probe.js     # ⚠已挂起：旧 0.2 P-3 L2 规则模型原型 92/92（仅历史证据）
node prototypes/rule-model/eval-probe.js # ⚠已挂起：旧 0.2 组合求值/来源解释原型 107/107（仅历史证据）
node prototypes/rule-model/patterns/run.js   # ⚠已挂起：旧 0.2 模式库三套示例（17 场景，历史证据）
node prototypes/rule-model/patterns/probe.js # ⚠已挂起：旧 0.2 模式库探针 72/72（历史证据）
node docs/archive/superseded/2026-12-30/research/comparison/run.js    # ⛔已作废：旧 0.2 属性修饰切片对照 33/33（仅历史记录，停止招募/执行）
CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/archive/superseded/2026-12-30/research/comparison/execution/probe.js # ⛔已作废：旧 F-5 执行 harness 自测（仅历史记录）
node tests/workbench/first-open-smoke.js # F-6 浏览器级首次打开冒烟：12/12（需本机 Chrome/Edge）
node tests/perf-bench.js                # 性能基准
node scripts/scan-no-game-terms.js      # 静态扫描：SCAN PASS files=28 hits=0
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

最小 CI 定义在 [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml)（`windows-latest` + Node 22，零 npm 依赖），触发为 `push`（`master`/`main`）、`pull_request`、`workflow_dispatch`，依次执行 4 步：`run-all --with-verify`（15 套件 + verify-r1..r5 = 20 项）、`check-doc-links`、`scan-no-game-terms`、`verify-r0`。记录见 [CI-AND-RERUN.md](CI-AND-RERUN.md) §4。

**核验条件**（本机无 `gh`/token 时以 GitHub REST API 返回的 `conclusion` 为准，不下载 step 原始日志）：

| 核验项 | 通过判据 | 查看命令 |
|---|---|---|
| 工作流已注册 | `chalk-ci` 在工作流列表中且 `state=active`（id `471840432`） | `curl -s https://api.github.com/repos/66t/chalk-dsl/actions/workflows` |
| 本次提交有运行 | 最近 runs 中存在 `event=push` 且 `head_sha` = `git rev-parse HEAD` 的记录 | `curl -s "https://api.github.com/repos/66t/chalk-dsl/actions/runs?per_page=5"` |
| Run 结论 | 该 run `status=completed` 且 `conclusion=success` | 同上（取该记录的 `id`） |
| Job 结论 | `regression (22.x)`（`windows-latest`）`conclusion=success` | `curl -s https://api.github.com/repos/66t/chalk-dsl/actions/runs/<id>/jobs` |
| Step 结论 | `Full regression (run-all --with-verify, 20 items)`、`Doc links (0 broken)`、`Static scan (no game terms)`、`R0 self-check` 均为 `success` | 同上（`jobs[].steps[].conclusion`） |

**已核验记录（2026-12-29）**：run `52342247573`（push `6d11080`）与 run `52342955657`（push `b304cd5`）均 `completed` / `success`，job `regression (22.x)` 及全部 step 均 `success`；同 HEAD 从远端干净克隆本地复跑 `run-all --with-verify` → `FULL-REGRESSION PASS suites=20 passed=20 failed=0`，`check-doc-links` / `scan-no-game-terms` / `verify-r0` 均通过。残余：第二人类复核（见 [CI-AND-RERUN.md](CI-AND-RERUN.md)）。

Rider / IDEA 插件 0.2.0 使用独立工作流 [`.github/workflows/rider-plugin-ci.yml`](../../../.github/workflows/rider-plugin-ci.yml)：JDK 21 + Node 22，在插件/CLI/模式库变更时运行 `./gradlew test buildPlugin`（11/11 JUnit）；不阻塞主 `chalk-ci` 的 20 项回归口径。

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
examples-v0.2/        0.2 迁移示例（7 套迁移 + 井字棋）；examples-v0.3/ 0.3 字段块模板示例（library 最小闭环）
prototypes/           workbench-query（R2 查询组件原型）、rule-model（⚠已挂起：旧 0.2 P-3/P-4/P-5/P-6 规则模型/组合求值/模式库原型，仅历史证据）、page-model（三层形状探针 19/19）
plugins/              rider-chalk（JetBrains Rider/IDEA 插件 0.2.0，见 plugins/rider-chalk/README.md；独立 Gradle 构建，不进 run-all）
scripts/              run-all.js、demo-three-cases.js、package-workbench.js、scan-no-game-terms.js、check-doc-links.js
  verify/             verify-r0…verify-r5.mjs（阶段自验脚本）
migrations/           迁移示例声明
docs/                 理念/方向/规范/契约/ADR/手册/验收快照/研究稿/归档（见 docs/README.md；当前版本状态 + 规范 + 归档区）
archive/              只读历史：M0–M4 legacy 源码、旧 DRPG MAKER zip、PROJECT_REVIEW/（旧多智能体评审 115 文件）、PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md（旧全景快照）
video/                纪录片成片 + 可复现工程源码（2026-12-27 快照；已于 2027-01-01 按项目方决定删除）
```

## 文档导览

| 文档                                                                                                        | 内容                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [docs/CHALK-0.2-GOALS.md](../../CHALK-0.2-GOALS.md)                                                        | **现行 0.2 目标与范围**（§0 一页纸方向，rev.2）：元编程/元语言主轴（三门一体）、条件表达与边界语义专项、五游戏可执行验证、核心最小化与架构评估、验收标准与 11 份交付物                      |
| [docs/CHALK-0.2-FEEDBACK-ANALYSIS.md](../../CHALK-0.2-FEEDBACK-ANALYSIS.md)                                | 2026-12-30 反馈分析（rev.2）：上位方向 = 需求文本B 元编程；提示词2/3 是纠偏清单、不是方向书；旧 0.2 方向为何被判定错误                      |
| [docs/CHALK-0.2-CLEANUP-LEDGER.md](../../CHALK-0.2-CLEANUP-LEDGER.md)                                      | 错误方向清理台账：作废/挂起/保留清单、HP 与条件表达的旧语义落点、索引同步记录                                                              |
| [docs/CHARTER.md](../../CHARTER.md)                                                                        | **立项理念与术语**：五条公理、三层划分、术语表、冲突登记（⚠ §4/§8 旧方向已挂起待重写）                                                                 |
| [CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md)                                                          | ⛔ **已作废**：旧 0.2 计划（仅占位；正文见 [归档](../superseded/2026-12-30/CHALK-0.2-PLAN.md)，禁止作为依据）                                   |
| [docs/spec/CHALK-SPEC-v0.1.md](../../spec/CHALK-SPEC-v0.1.md)                                              | **0.1 唯一规范性总纲**（164 条款 / E-01…E-14 / LIM-01…LIM-12 / 互查表）                                                       |
| [docs/spec/CHALK-SPEC-v0.2.md](../../spec/CHALK-SPEC-v0.2.md) · [docs/spec/CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md) · [docs/spec/CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md) · [docs/RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md) · [docs/RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md) | 0.2 规范（0.2 内部发布）、0.3 规范（0.3 内部发布 2026-12-31；卷 A S-08 + 卷 B v0.2 逐字内嵌）与 0.4 规范（0.4 规范内部收口，未对外发布；卷 A S-09 语言可见性谓词 + 卷 B v0.3 逐字内嵌）单文件；版本说明 |
| [docs/HOST-API-V1.md](../../HOST-API-V1.md)                                                                | Host API v1 契约（21 方法、13 字段信封、错误码、分页、路径沙箱）                                                                       |
| [docs/ERROR-CODES.md](../../ERROR-CODES.md)                                                                | 错误码全集 104 码矩阵                                                                                                   |
| [docs/ACCEPTANCE.md](../../ACCEPTANCE.md)                                                                  | 验收记录 A1–A18 逐条实测（A1–A17 通过、A18 部分通过）                                                                            |
| [docs/RELEASE-NOTES-v0.1.md](../../RELEASE-NOTES-v0.1.md)                                                  | 0.1 版本说明（开发基线；交付内容、快速开始、验收结论、兼容性、证据索引）                                                                          |
| [docs/CHALK-0.1-STAGE-SUMMARY.md](../../CHALK-0.1-STAGE-SUMMARY.md)                                        | 0.1 阶段总结（基线、证据、边界、遗留）                                                                                           |
| [CHALK-0.1-REVIEW-RECTIFICATION.md](CHALK-0.1-REVIEW-RECTIFICATION.md)                          | 复盘整改报告（逐条核实、探针证据、目标调整）                                                                                          |
| [docs/adr/README.md](../../adr/README.md)                                                                  | 架构决策记录总表：现行 25 项（24 Accepted + 1 Proposed）；旧方向 3 项（ADR-0021/0022 挂起、ADR-0024 作废）已归档                                                     |
| [docs/archive/phase-reports/R6.md](../phase-reports/R6.md)                                      | 0.2 backlog（24 条 = 18 + BL-50…BL-55；非排期承诺）                                                                      |
| [CI-AND-RERUN.md](CI-AND-RERUN.md)                                                              | 最小 CI（`.github/workflows/ci.yml`）与干净克隆独立复跑记录；§4 为 GitHub Actions 首跑实测（run `52342247573`、`52342955657`）           |
| [docs/CHALK-BOOK.md](../../CHALK-BOOK.md) · [docs/manual/index.html](../../manual/index.html)               | 《CHALK 语言之书》5 部 16 章；单页网页教程 14 章                                                                                |
| [docs/WORKBENCH-MANUAL.md](../../WORKBENCH-MANUAL.md) · [docs/MCP-INTEGRATION.md](../../MCP-INTEGRATION.md) | Workbench 用户手册（手测见 [HANDTEST](../../WORKBENCH-HANDTEST.md)）；MCP 接入说明（联调见 [SESSION-LOG](../../MCP-SESSION-LOG.md)） |
| [docs/archive/](..)                                                                            | 归档：R0–R5 报告与审查/返工/复审、主企划书、历史规范、论文、视频稿；`superseded/2026-12-30/`（旧计划 / 旧 ADR / 研究 16–17 / comparison）、`prompts/`（旧元提示词）、`analysis-2026-12-30/`（反馈前分析） |
| [archive/PROJECT_REVIEW/](../../../archive/PROJECT_REVIEW) · [archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md](../../../archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md) | 旧多智能体评审档案（115 文件）与 2026-12-28 项目全景快照（历史，只读） |
| [docs/README.md](DOCS-STATUS-LEDGER-2026-12-31.md)                                                                          | **完整文档地图（唯一入口）**：方向三篇 → 规范契约 → 决策 → 使用材料 → 0.1 验收 → 归档                                                                      |
| [plugins/rider-chalk/README.md](../../../plugins/rider-chalk/README.md)                                            | Rider / IDEA 插件 0.2.0（L1 规则标注 sidecar 校验/补全/跳转、CLI 校验动作、构建与安装）                                                      |

## 阶段历史（R0–R5 均已内部关闭）

| 阶段 | 内容                                                                                                                                                                            | 结果                                               |
| -- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| R0 | 问题界定、领域/规则模型、参考研究、ADR-0001…0015、语言草案                                                                                                                                          | 自验 7/7                                           |
| R1 | 最小纵切：表/规则/约束/操作事务/查询/存档/重放/Host API/CLI                                                                                                                                       | 58/58，verify-r1 52/52                            |
| R2 | 查询层：GROUP BY/HAVING/UNION/子查询/聚合/视图/递归视图；查询组件原型                                                                                                                               | verify-r2 27/27                                  |
| R3 | 模板/卫生宏/模块、Host API v1 冻结（15 方法）、MCP 只读、Workbench 只读外壳                                                                                                                         | 49/49，verify-r3 49/49                            |
| R4 | 存档硬化/迁移链/重放硬化/revision 并发/Host 追加至 21 方法/证明与影响/性能/扫描/MCP 受控写/Workbench 写模式/三端一致性。**R4 完成**并内部关闭（`R4-REVIEW.md` → `R4-REWORK.md` → `R4-CLOSURE-REVIEW.md`，verify-r4.mjs 73/73） | 225/225、33/33、37/37、18/18                        |
| R5 | 三案例完整版、跨类型示例、规范 0.1 冻结、黄金集、`run-all.js`、Workbench 打包/手册/手测、MCP 联调、验收 A1–A18、版本说明。**R5 完成**并内部关闭（verify-r5.mjs 64/64）                                                          | A1–A17 通过、A18 部分通过；`run-all --with-verify` 20/20（2026-12-29 并入 WP1 后） |

阶段报告已归档：[docs/archive/phase-reports/R5.md](../phase-reports/R5.md)（含 R0–R5 全部报告、审查与返工记录）。旧表述「候选发布 / 发布签字」为 2026-12-27 当时口径，现行口径以 [docs/VERSIONING.md](../../VERSIONING.md) 为准。

## 0.2 方向校正记录（2026-12-30，rev.2；R1–R3 已按其收口，历史参考）

> **口径**：本节记录 0.2 的立项方向与目标来历，不是当前版本说明。0.2 已内部发布（R3 收口）、0.3 已内部发布（R4-5 + 发布包）、0.4 规范内部收口（未对外发布）；**当前状态以文首版本段与 [docs/README.md](DOCS-STATUS-LEDGER-2026-12-31.md) 状态速查为准**。

**方向**（[需求文本B](../../requirements/需求文本B-三门一体方向稿.txt)）：面向游戏规则的**元编程语言**——元编程（用语言定义表/类型/操作/规则结构、规则模板、类型模板、宏、编译期展开、模块复用；产物被查询与规则直接识别；不改解释器源码）+ 声明式规则 + 关系查询，三门一体。

1. **元语言与元编程能力（主轴）**：核心原语最小化（删除测试 + 表达成本）；元编程能力边界（0.1 模板子系统 `TEMPLATE/APPLY` 是基线，扩展到规则模板/类型模板/宏/编译期展开/模块复用到哪一步）；三层结构（核心 / 元编程与通用构件·标准库 / 具体游戏规则）。
2. **语言表面与语义校正（专项，不是方向）**：条件表达（06：规则体内 IF/ELSE、条件返回值、默认值）；状态边界（07：`HP_new = MAX(0, HP_old − Damage)`，计算/截断/不变量三分，通用边界能力，不做 HP 特例）——**07 不先做，排在 03/04 之后**。
3. **跨类型验证**：俄罗斯方块、中国象棋、国际象棋、斗地主、炸金花，各出最小可执行规则案例与两种实现（核心直写 / 核心 + 元编程模板·通用构件），要求零改解释器、零游戏专用关键字。
4. **架构影响与路线**：08 评估现有架构（EXP-09 模板/元编程子系统为元编程轴基线）+ 下一步路线图 + 决策清单。
5. **方法**：现状审计（01 已完成）→ 02 共通结构 → 03 核心与元编程边界 → 04 分层 → 05 五游戏原型 → 06/07 专项 → 09 表达成本 → 10 路线图 → 11 决策；任何语言变更必须有真实可执行案例验证。

**立即顺序（2026-12-30 rev.2 起）**：**02 共通规则结构 → 03 核心原语与元编程边界 → 04 分层**；08 架构影响并行收尾。结论出来前不写新语法、不改 0.1 冻结面、不重写解释器。旧 Rule 数据结构 / 组合代数 / 切片对照不再作为 0.2 主线。

**11 份交付物清单与验收标准见 [docs/CHALK-0.2-GOALS.md](../../CHALK-0.2-GOALS.md)。** 旧计划（Rule 数据模型 + 规则组合）与 ADR-0024 已作废：见 [清理台账](../../CHALK-0.2-CLEANUP-LEDGER.md)。

## 工作约束

- 语言是唯一语义来源，解释器是唯一执行入口；CLI / Workbench / MCP 都只能调用同一个 Host API。
- Workbench 与 MCP 不解析 CHALK、不直接读写 `.chalk` / `.chalkc` / 存档文件、不绕过 COMMAND 与约束。
- 不把游戏专用概念（角色、技能、地图、金币等）做成语言内置关键字或运行时原语；案例只能使用同一语言、同一数据模型、同一解释器。
- 任何「已完成」声明都必须绑定可复跑命令与真实输出；测试不允许以 skipped 或删除断言伪装通过。
- 0.1 冻结面只接受勘误级澄清（如 E-14）；任何新语义进入 0.2+，先证据与 ADR，不在 `src/` 静默实现。
