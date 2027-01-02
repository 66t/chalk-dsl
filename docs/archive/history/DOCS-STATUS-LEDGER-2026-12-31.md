# 文档地图

> **一个入口，三档即可**：① 现在做什么（方向）→ ② 按什么干（规范 / 契约 / 决策）→ ③ 怎么用与历史（手册 / 验收 / 归档）。
> 制度：**现行权威少而集中；同一事实只写一处；作废或挂起的东西物理移入 `docs/archive/superseded/` 或根 `archive/`，不再留在现行目录里干扰判断。**

## 0. 先看哪里（当前：0.4 内部发布；0.3 / 0.2 为既有内部发布版本可复跑）

**当前入口**：

| 文档 | 作用 |
|---|---|
| [../README.md](README-VERSION-HISTORY.md) | 仓库总览、当前版本口径、快速开始与回归基线 |
| [../examples-v0.3/README.md](../../../examples-v0.3/README.md) · [../examples-v0.3/library/](../../../examples-v0.3/library/system.chalk) | 0.3 最小可运行闭环（字段块模板 + 存档表 + 规则/视图/约束/操作/命令） |
| [CHALK-TUTORIAL.md](../../CHALK-TUTORIAL.md) | 语言入门（0.1 主体；§14.6 汇总 0.2/0.3/0.4 增量） |
| [spec/CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md) · [RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md) | 当前内部发布版本（0.3）的规范与发布说明 |
| [spec/CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md) · [RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md) | 0.4 规范与发布说明（**0.4 内部发布**，2026-12-31；发布包 `node scripts/package-release-04.js` → `dist/chalk-0.4.0/` + `.zip`，证据 [data/release-0.4/](../../0.2/data/release-0.4/README.md)） |

**0.2 方向三篇（2026-12-30 生效，R1–R3 已按其收口；作为历史方向记录保留，不再是「现行三篇」）**：

| 文档 | 作用 |
|---|---|
| [CHALK-0.2-GOALS.md](../../CHALK-0.2-GOALS.md) | **现行 0.2 目标与范围**（§0 为一页纸开发方向，rev.2）：方向 = 面向游戏规则的元编程语言（三门一体：元编程 + 声明式规则 + 关系查询）；四个目标 G1–G4、设计硬约束、验收标准、六阶段与 11 份交付、10 项待确认决策 |
| [CHALK-0.2-FEEDBACK-ANALYSIS.md](../../CHALK-0.2-FEEDBACK-ANALYSIS.md) | 两份反馈到底在说什么（rev.2 校正）：上位方向是需求文本B 的元编程/三门一体；HP 边界、IF/ELSE 是纠偏条目与语言表面专项，不是方向轴 |
| [CHALK-0.2-CLEANUP-LEDGER.md](../../CHALK-0.2-CLEANUP-LEDGER.md) | 清理台账：哪些方向被判定错误、作废/挂起/保留清单、HP 与条件表达的旧语义落点、索引同步记录 |

> **正确方向一句话（rev.2）**：把 CHALK 做成**面向游戏规则的元编程语言**——同一门语言里元编程（用语言定义表/类型/操作/规则结构、规则模板、类型模板、宏、编译期展开、模块复用，产物被查询与规则直接识别，不改解释器源码）+ 声明式规则 + 关系查询三门一体；核心小、可组合、不加游戏专用关键字；用俄罗斯方块、中国象棋、国际象棋、斗地主、炸金花五类可执行规则在**零改解释器**下验证通用性。**HP 边界语义（07）与 IF/ELSE（06）只是语言表面专项，不是 0.2 的方向，也不排第一。**旧方向（Rule 五元组 / 规则组合代数 / 属性修饰切片 / "0.2 不新增语言语法"）已作废。

## 1. 状态速查（2026-12-31；当前版本 0.4 内部发布）

| 项 | 状态 | 位置 |
|---|---|---|
| **当前版本** | **0.4 内部发布**（`languageVersion: "0.4"`，默认仍 0.1；不是 1.0、不是正式发布、未对外发布）；**0.3 内部发布**（`languageVersion: "0.3"`）与 0.2 为前一内部发布版本 | [../README.md](README-VERSION-HISTORY.md)、[VERSIONING.md](../../VERSIONING.md)、[spec/CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md)、[spec/CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)、[data/release-0.4/](../../0.2/data/release-0.4/README.md) |
| **面向使用者材料** | 0.3 最小示例 [../examples-v0.3/](../../../examples-v0.3/README.md)（library：字段块模板 + 存档表 + 规则/视图/约束/操作/命令）；教程 [CHALK-TUTORIAL.md](../../CHALK-TUTORIAL.md)；0.3 发布说明 [RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md) | `examples-v0.3/`、`docs/` |
| 0.1 冻结基线（规范 / 实现 / 测试 / 验收） | **保留不动**；`run-all --with-verify` 20/20 | `docs/spec/`、`docs/ACCEPTANCE.md`、`src/`、`tests/` |
| 0.2 方向校正 | **已完成** | 本目录三篇 0.2 文档 |
| 错误方向文档物理归档 | **已完成**（2026-12-30 第二轮） | `docs/archive/superseded/2026-12-30/`、`docs/archive/prompts/`、`docs/archive/analysis-2026-12-30/`、根 `archive/` |
| 0.2 的 01–13 交付文档 | **01 已完成**（§9.2 已按 rev.2 纠偏）；**02 已完成**（13 槽位 + 24 条候选原语）；**08 已完成**（EXP-01…10 全部执行、RES-08-01…10、20 模块判定对账、三个核心锚点、E-4a…d 复核；报告 `08-ARCHITECTURE-IMPACT.md`）；**03 已完成（U1–U6 已判）**（M-01…M-12 全部「保留基线」，缺口挂账；M-SET 30 探针 25 确认/5 观察；U3 不做清单 16 条闭合、11 条越界反例 11/11 被拒；U4 27 候选删除测试——保留核心 20 / 移出标准库 2 / 留宿主 2 / 不做 2 / 待定 1，四类结构缺口 4/4，13 探针 13/13；U5 C-03 成本表 27/27（概念增量/样本与替代成本/可读性三档/对比 B，底表 `C03-files.tsv`）；U6 四项相邻边界归属表态 + §8.2 六条判定规则）；**04 已完成（U1–U6 已判）**（层模型 L1/L2/L3/M/H；DEC-05 三层假设判「部分成立需修正」；27 候选 + M-01…M-12 + NB-01…16 100% 落层；依赖规则 D-04-01…08；6 步落层流程 4/4 对齐 03；L2 以 `.chalk` 模块交付、0 新关键字；PR-04 探针 7/7）；**05 已完成（五游戏×两实现+新游戏接入，11 探针 0 mismatch）**；**06 已完成**（IF/ELSE 与条件表达模型：四方案 A/B/C/D 对比、推荐 B 结构化条件糖，DEC-02 建议②；条件效果三选项）；**07 已完成**（边界语义：三分模型、C4 推荐、规范变更草案）；**09 已完成**（表达成本对比：05 A/B、06 条件糖、07 边界三组双实现，多维评价）；**10 已完成**（路线图 R0–R6：决策→规范草案→阶段五原型→迁移→元编程扩展）；**11 已完成并决议**（决策清单 DEC-01…23：选项/建议/影响/**决议**；全部按建议采纳、可追认；一页纸总表 23/23）；**12 已完成（v1.1 收尾）**（阶段五组合原型 A1+C4：`ARM-s5.patch` **+124 −7**；09 样本 19/19、组合样本 3/3、全量回归 20/20；负例 5/5 符合草案或已定案——修 2 条偏差、1 条按 DEC-03 定案沿用既有诊断）；**13 已完成并 R1 定稿（v1.0）**（0.2 规范版本草案定稿：S-06 条件糖、S-07 边界函数、S-VER 版本策略（`languageVersion = "0.2"`，A：J1+J3，反向兼容格）、迁移要求、测试骨架 G-0.1…0.4 / T-06 / T-07 / T-14、未纳入项；§9.1 六问决议 + §9.3 定稿结论）；**08 补**：EXP-03 C2 全量回归 20/20 已补跑 | `docs/0.2/`：[0.2 收口总览](../../0.2/README.md)、[01 审计方案](../../0.2/01-AUDIT-PLAN.md)、[01 方向校正与能力审计报告](../../0.2/01-DIRECTION-CORRECTION.md)、[02 游戏规则共通结构研究](../../0.2/02-COMMON-STRUCTURE.md)、[03 核心原语与元编程边界评估方案](../../0.2/03-CORE-PRIMITIVES-PLAN.md)、[03 报告](../../0.2/03-CORE-PRIMITIVES.md)（U1–U6 已判，03 完结）、[04 分层方案](../../0.2/04-LAYERING-PLAN.md)、[04 分层报告](../../0.2/04-LAYERING.md)（U1–U6 已判，04 完结：层模型 L1/L2/L3/M/H、DEC-05 判定、27/M/NB 归属总表、D-04-01…08、6 步落层流程、RES-04-01…20）、[05 五游戏方案](../../0.2/05-FIVE-GAMES-PLAN.md) + [05 报告](../../0.2/05-FIVE-GAMES.md)、[08 架构影响评估方案](../../0.2/08-ARCHITECTURE-IMPACT-PLAN.md) + [08 报告](../../0.2/08-ARCHITECTURE-IMPACT.md)（RES-08-01…10、20 模块判定、核心锚点、E-4a…d）、[06 IF/ELSE 与条件表达模型](../../0.2/06-IF-ELSE-MODEL.md)（四方案对比；推荐 B 结构化条件糖；EXP-01/A1 原型）、[07 HP 与边界语义](../../0.2/07-HP-BOUNDARY-SEMANTICS.md)（计算/截断/不变量三分；C4 同名按元数推荐；规范变更草案）、[09 表达成本对比](../../0.2/09-EXPRESSION-COST.md)（三组双实现；多维评价；6 样本 + 3 输出）、[10 研发路线图](../../0.2/10-ROADMAP.md)（R0–R6、RM 任务、Gate、风险）、[11 决策清单](../../0.2/11-DECISIONS.md)（DEC-01…23；一页纸总表；依赖与回复顺序）、[12 阶段五原型](../../0.2/12-STAGE5-PROTOTYPE.md)（组合原型 A1 条件糖 + C4 边界函数；19/19、3/3、20/20、负例诊断）、[13 0.2 规范草案](../../0.2/13-SPEC-0.2-DRAFT.md)（R1 定稿 v1.0；S-06/S-07/S-VER/迁移/测试骨架）+ `data/`（扫描输出、8 组试写、`exp03/` M-SET/U3-SET/U4-SET 探针与输出 + `C03-files.tsv`、`exp04/` PR-04 探针与输出、`exp08/` 实验数据：`out/` 33 文件、`specimens/`、`EXP-01…10` 预注册/结果卡/臂补丁、`stage5/` 组合原型：`ARM-s5.patch`、`S5-exp09.json`、`S5-combo.json`、`S5-reg.txt`、`S5-diag.json`、`specimens/`） |
| 0.2 收口与 R1–R4 主轴（rev.2；历史记录） | **0.2 完结**（01–13 交付 + DEC-01…23 决议闭环 + 阶段五原型 v1.1 去偏差 + C2 全量回归补齐；总览见 [0.2/README.md](../../0.2/README.md)）；**R1 已完成**（13 定稿 v1.0 + 测试骨架 + `languageVersion = "0.2"`）；**R2 已启动**（2026-12-31）：**RM-21 完成**（`src/core/lang.js` 版本门控；[CHALK-SPEC-v0.2.md](../../spec/CHALK-SPEC-v0.2.md) 版本文件；`tests-v0.2/` 套件 T-14 18/18；0.1 套件 20/20）；**RM-21/22/23/26 已完成**（版本门控 + `IF/ELSE` 条件糖 + 标量 `MAX/MIN/CLAMP` + 09 主干实测回填与全量回归；0.2 套件 46/46、0.1 全量 20/20；证据 `docs/0.2/data/r2/`），**Gate R2 达成**；**R3 已启动 / RM-31 完成**（2026-12-31：`examples-v0.2/` 7 套迁移 + 井字棋新游戏；`tests-v0.2/t31-examples.js` 9/9）；**RM-32 完成**（`tests-v0.2/golden/` 13 用例 / 127 步按钳制语义生成期望，T-32 8/8；0.2 套件 63/63、0.1 全量 20/20）；**RM-33 完成**（0.1 文档加「0.2 版本注记」不改原文；插件样本 `chalk-demo/battle` 迁移 0.2；`scripts/demo-boundary-02.js` 0.2 边界演示；T-33 7/7；0.2 套件 70/70、0.1 全量 20/20）；**RM-34 完成**（Rider 插件 0.2.1：`IF/ELSE/ELSE IF` 高亮/解析/补全、`MAX/MIN/CLAMP` 补全/着色/校验；`Syntax02Test` 10 用例、JUnit 22/22，`chalk-rider-0.2.1.zip`）；**RM-35 完成 / Gate R3 达成**（2026-12-31：v0.2 规范收口为[单文件](../../spec/CHALK-SPEC-v0.2.md)（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌）+ [RELEASE-NOTES-v0.2.md](../../RELEASE-NOTES-v0.2.md) + 发布包 `scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip` + `MANIFEST.json`）+ `T-35` 8/8；0.2 套件 **78/78**、0.1 全量 20/20、JUnit 22/22）；**0.2 内部发布**；**R4 已立项并进入实现**（2026-12-31：依 DEC-10/DEC-14「结构化字段块实参」——[14 立项书](../../0.2/14-R4-METAPROG-CHARTER.md) + [ADR-0026](../../adr/0026-r4-structured-field-block-args.md) **Accepted** + [15 S-08 草案](../../0.2/15-SPEC-0.3-S08-DRAFT.md)；**R4-1/R4-2 完成**：新开 0.3 edition，实现 4 文件 +130/−15 行，探针 23/23、0.2 套件 78/78、0.1 全量 20/20，默认仍 0.1、0.1/0.2 冻结；**R4-3 完成**：`tests-v0.3/` 正式套件 T-40-01…12 **12/12**（`rm42-v03-suite.txt`）；**R4-4 完成**：RM-45 三臂成本对照（字段块模板 31 有效行 vs 手写 104 / 整表模板 113；行为等价 sha256 一致；改一处 4/4 vs 1/4；新增表 +1 vs +23/+26；08 风格改动面统计 4 文件 +130/−15；[09 §12](../../0.2/09-EXPRESSION-COST.md) + `data/r4/rm45-cost.md`）；RM-42 主线 + RM-45 成本对照，RM-43/44 挂账；0 新关键字/错误码/Host API）；**R4-5 完成 / Gate R4 达成**：`docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A S-08 + 卷 B v0.2 逐字内嵌）+ `docs/RELEASE-NOTES-v0.3.md` + `tests-v0.3/` T-41 发布校验（0.3 套件 **18/18** = T-40 12 + T-41 6）+ `src/cli.js` 用法 `--lang <0.1|0.2|0.3>`；**（R4-5 当时口径：0.3 规范内部收口、未对外发布，产品版本仍 0.2 内部发布）**。**后续已推进**：R5-1/R5-2/R5-3 完成（R5 套件 34/34、**Gate R5 达成**；`--lang <0.1|0.2|0.3|0.4>`）、0.3 发布包完成（**0.3 内部发布**、0.3 套件 **26/26**）、0.4 规范内部收口（未对外发布）；当前状态以本表上方「当前版本」行与 [../README.md](README-VERSION-HISTORY.md) 为准，R6 六项（RM-61…65）已于 2026-12-31 全部关闭（0.4 S-10…S-16、`lib/`、`examples-v0.4/`、Rider 插件 0.4.0、`tests-v0.4` 29/29） | [0.2 收口总览](../../0.2/README.md)、[14 R4 立项书](../../0.2/14-R4-METAPROG-CHARTER.md)、[15 S-08 草案](../../0.2/15-SPEC-0.3-S08-DRAFT.md)、[CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md)、[RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md)、[examples-v0.2/README.md](../../../examples-v0.2/README.md)、[11 决策清单](../../0.2/11-DECISIONS.md)、[GOALS §0 近期执行顺序](../../CHALK-0.2-GOALS.md) |
| R5 可见性（R5-1，2026-12-31） | **已完成 RM-51**：H1 宿主读时过滤（7 受约束出口 `table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`，缺视角 `E_ARG_MISSING`；`save.save`/`save.replay` 全量；`save.load` 幂等指纹含 `viewer`；`save.verify` 非裁判视角脱敏）+ CLI/MCP/Workbench 固定视角；0 新错误码/0 新 Host 方法/信封不变；语言层与 0.1/0.2/0.3 冻结面零改动；`tests-r5/` **T-51-01…15 = 15/15**；证据 `docs/0.2/data/r5/` | [16-R5-VISIBILITY-HOST.md](../../0.2/16-R5-VISIBILITY-HOST.md)、[ADR-0027](../../adr/0027-r5-visibility-host-read-filter.md)（Accepted）、[tests-r5/](../../../tests-r5/README.md) |
| R5-2 可见性 H2（2026-12-31，RM-55，0.4 edition） | **已完成 RM-55**：依 DEC-19 选项 B 单独立项（DEC-24）实现语言可见性谓词 `VISIBLE WHEN <Bool 谓词>` + `VIEWER`（0.4 edition，4 层：表体谓词/DEC 立项/actor vs 系统模式/与 H1 叠加 AND）；0 新错误码/0 新 Host 方法/信封不变；0.1–0.3 拒绝新语法；0.1/0.2/0.3 冻结面零改动；`tests-r5/` **T-52-01…12 = 12/12**（R5 合计 27/27）；证据 `docs/0.2/data/r5/` | [17-R5-VISIBILITY-LANG.md](../../0.2/17-R5-VISIBILITY-LANG.md)、[ADR-0028](../../adr/0028-r5-visibility-lang-predicate.md)（Accepted）、[CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)、[RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md) |
| R5-3 J3 离线重标（2026-12-31，RM-52） | **已完成 RM-52**：J3 离线重标工具 `scripts/save-relabel.js`（`src/persist/relabel.js` + 独立离线脚本，不经 Host、不读模型）：仅语义未变升档 0.2→0.3、0.2→0.4、0.3→0.4，只改 `languageVersion`+`checksum`；0.1→0.2+ 与降级 `E_MIGRATION_OP`；0 新错误码/0 新 Host 方法/信封不变；`tests-r5/` **T-53-01…07 = 7/7**（R5 合计 34/34）；**Gate R5 达成**；证据 `docs/0.2/data/r5/` | [18-R5-SAVE-RELABEL.md](../../0.2/18-R5-SAVE-RELABEL.md)、[tests-r5/](../../../tests-r5/README.md) |
| 0.3 发布包（R4 后续，2026-12-31） | **已完成（0.3 内部发布）**：发布包 `node scripts/package-release-03.js` → `dist/chalk-0.3.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest` + `languageVersions`）+ `dist/chalk-0.3.0.zip`（包自包含（docs 全量 + `tests-r5` + `prototypes` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计）；打包后在 zip 解压副本上冒烟 10 步：0.1 / 0.2 / 0.3 validate + 0.3 字段块命令执行 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内文档链接 0 断链 + Workbench 手册页在位）；[RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md) 改为内部发布口径（内部版本，未对外发布）；`tests-v0.3/` 增 T-42 发布包校验（8）→ **26/26**（T-40 12 + T-41 6 + T-42 8）；J3 离线重标由 R5-3/RM-52 提供（`scripts/save-relabel.js`）；0.1 全量 20/20、0.2 78/78、R5 34/34；默认语言版本仍 0.1；0.4 发布包未做；证据 [data/release-0.3/](../../0.2/data/release-0.3/README.md) | [RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md)、[spec/CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md)、[tests-v0.3/](../../../tests-v0.3/README.md) |
| 0.4 发布包（R6 后续，2026-12-31） | **已完成（0.4 内部发布）**：发布包 `node scripts/package-release-04.js` → `dist/chalk-0.4.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest` + `languageVersions` 0.1–0.4）+ `dist/chalk-0.4.0.zip`（包自包含：docs 全量 + `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计；zip 解压副本冒烟 14 步）；`RELEASE-NOTES-v0.4.md` 内部发布口径；`tests-v0.4/` 增 T-61 发布包校验（8）→ **37/37**（核心 29/29 + T-61 8）；0.1 全量 20/20、0.2 78/78、0.3 26/26、R5 34/34；默认语言版本仍 0.1；证据 [data/release-0.4/](../../0.2/data/release-0.4/README.md) | [RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md)、[spec/CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)、[tests-v0.4/](../../../tests-v0.4/README.md) |

**已作废（禁止作为开发依据）**

- 旧 0.2 开发计划：[archive/superseded/2026-12-30/CHALK-0.2-PLAN.md](../superseded/2026-12-30/CHALK-0.2-PLAN.md)；原路径 [CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md) 仅作占位指引。
- [ADR-0024](../superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md)（"0.2 不新增语言语法"）。
- 属性修饰切片对照与真实用户执行包：[research/comparison/](../superseded/2026-12-30/research/comparison/README.md)（停止招募/执行）。

**已挂起（仅作审计输入 / 历史证据，不再推进）**

- [ADR-0021](../superseded/2026-12-30/adr/0021-rule-artifact-vs-execution-ir.md)、[ADR-0022](../superseded/2026-12-30/adr/0022-page-rulebase-structure.md)（Rule 五元组 / Page-Rulebase）。
- [16-RULE-DATA-MODEL.md](../superseded/2026-12-30/research/16-RULE-DATA-MODEL.md)、[17-RULE-STATIC-DISAMBIGUATION.md](../superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)。
- [prototypes/rule-model/](../../../prototypes/rule-model/README.md) 及其三套模式库（代码留在原位冻结，因探针可独立复跑；不进 `run-all`）。
- [docs/archive/analysis-2026-12-30/](../analysis-2026-12-30)（反馈前的三份深度分析，历史快照）。

**保留的有效资产**

- 0.1 规范与契约、验收快照与阶段报告、示例与回归基线、工程基础设施。
- [ADR-0025](../../adr/0025-named-binding-atoms.md)（命名绑定：已实现的语言表面减负样例，纳入 0.2 审计）。
- [research/composition-bench/](../../research/composition-bench/README.md)（降级为 0.1 历史证据，仍参与回归）。

## 2. 规范与契约（现行有效）

| 文档 | 说明 |
|---|---|
| [spec/CHALK-SPEC-v0.1.md](../../spec/CHALK-SPEC-v0.1.md) | **0.1 唯一规范性总纲**：164 条款、勘误 E-01…E-14、LIM-01…LIM-12、19 个逐字示例块、条款↔测试互查表。⚠ §20.4 的 HP 约束示例属旧语义，由 0.2 新规范版本修正（不原地改冻结文本，见清理台账 §4） |
| [spec/CHALK-SPEC-v0.2.md](../../spec/CHALK-SPEC-v0.2.md) | **0.2 规范（0.2 内部发布 2026-12-31）**：单文件，卷 A 0.2 增补条款 + 卷 B v0.1 冻结基线全文逐字内嵌；`languageVersion = "0.2"`、J1+J3、迁移与测试骨架；发布说明 [RELEASE-NOTES-v0.2.md](../../RELEASE-NOTES-v0.2.md) |
| [spec/CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md) | **0.3 规范（0.3 内部发布 2026-12-31）**：单文件，卷 A 0.3 增补条款 S-08 结构化字段块实参 + 卷 B v0.2 规范全文逐字内嵌；`languageVersion = "0.3"`（0.3 ⊇ 0.2，默认仍 0.1）、J1+J3；发布说明 [RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md)、发布包 `scripts/package-release-03.js`（`dist/chalk-0.3.0/` + `.zip`）、证据 [data/release-0.3/](../../0.2/data/release-0.3/README.md) |
| [spec/CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md) | **0.4 规范（0.4 内部发布 2026-12-31）**：单文件，卷 A 0.4 增补条款 S-09 语言可见性谓词（`VISIBLE WHEN` / `VIEWER`，R5-2/RM-55）、S-10 模板生成枚举值源名（DEC-12）、S-11 模板命名空间/限定名、S-12 目标宏 `MACRO`、S-13 编译期 `IF`/`FOR`（RM-61）、S-14 规则体析取 `OR` / S-15 受限批量写 E1（RM-63/DEC-28）、S-16 L2 标准库约定（RM-62/DEC-29）+ 卷 B v0.3 规范全文逐字内嵌；`languageVersion = "0.4"`（0.4 ⊇ 0.3，默认仍 0.1）、J1+J3；发布说明 [RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md)、发布包 `scripts/package-release-04.js`（`dist/chalk-0.4.0/` + `.zip`）、证据 [data/release-0.4/](../../0.2/data/release-0.4/README.md) |
| [spec/CHALK-R1-SUBSET.md](../../spec/CHALK-R1-SUBSET.md) · [R2](../../spec/CHALK-R2-SUBSET.md) · [R3](../../spec/CHALK-R3-SUBSET.md) · [R4](../../spec/CHALK-R4-SUBSET.md) | 各阶段冻结子集（增量覆盖，被规范总纲与一致性测试引用） |
| [HOST-API-V1.md](../../HOST-API-V1.md) | Host API v1 契约：21 方法、13 字段信封、诊断、游标、写约束、幂等 |
| [ERROR-CODES.md](../../ERROR-CODES.md) | 错误码全集 104 码矩阵（由 `tests/conformance/error-codes.js --write-doc` 生成） |
| [VERSIONING.md](../../VERSIONING.md) | 版本口径：产品 0.1 / 0.2 / 0.3 / 0.4（0.4 当前内部发布；0.3 / 0.2 此前内部发布）、规范 `SPEC-VERSION: 0.1 / 0.2 / 0.3 / 0.4`、Host API v1（`API_VERSION='1.0'`）、契约字段、版本纪律 |

## 3. 理念与决策

| 文档 | 说明 |
|---|---|
| [CHARTER.md](../../CHARTER.md) | 立项理念与术语：五条公理、三层划分、术语表、冲突登记；⚠ §4（Rule 五元组）与 §8（旧 0.2 方向）已挂起待重写，0.2 期间以 GOALS 为方向权威 |
| [adr/README.md](../../adr/README.md) | 决策总表：**现行 23 项 = 22 Accepted + 1 Proposed**（ADR-0019）；另有 3 项旧方向决策已移入归档（2 Suspended：ADR-0021/0022；1 Superseded：ADR-0024） |

## 4. 使用材料与 0.1 验收快照（保留）

| 文档 / 产物 | 说明 |
|---|---|
| [CHALK-TUTORIAL.md](../../CHALK-TUTORIAL.md) · [CHALK-BOOK.md](../../CHALK-BOOK.md) · [manual/index.html](../../manual/index.html) | 0.1 入门教程、语言之书、单页网页教程；顶部已加 2026-12-30 校正注记（HP 回滚与多规则拆写属已判定错误设计，0.2 修正） |
| [WORKBENCH-MANUAL.md](../../WORKBENCH-MANUAL.md) · [WORKBENCH-HANDTEST.md](../../WORKBENCH-HANDTEST.md) · [screenshots/workbench-v0.1/](../../screenshots/workbench-v0.1) | Workbench 用户手册；真实 Chrome 手测 26/26；8 张截图 |
| [MCP-INTEGRATION.md](../../MCP-INTEGRATION.md) · [MCP-SESSION-LOG.md](../../MCP-SESSION-LOG.md) | MCP 接入说明与真实 stdio 联调日志（第三方客户端联调未完成：BL-35 / LIM-09） |
| [ACCEPTANCE.md](../../ACCEPTANCE.md) · [RELEASE-NOTES-v0.1.md](../../RELEASE-NOTES-v0.1.md) | 0.1 验收记录 A1–A18；0.1 版本说明（开发基线，不是正式发布） |
| [CHALK-0.1-STAGE-SUMMARY.md](../../CHALK-0.1-STAGE-SUMMARY.md) · [CHALK-0.1-REVIEW-RECTIFICATION.md](CHALK-0.1-REVIEW-RECTIFICATION.md) · [CI-AND-RERUN.md](CI-AND-RERUN.md) | 0.1 阶段总结、复盘整改（方向部分被取代，事实部分有效）、CI 与干净克隆复跑记录 |
| [requirements/](../../requirements) | 原始需求（需求文本 A / B）与 0.2 反馈原文（提示词2 / 提示词3） |
| [research/README.md](../../research/README.md) | R0 研究台账（01–13 + fixtures；`composition-bench` 为 0.1 历史证据）；16/17 与 `comparison/` 已移出至归档 |
| [plugins/rider-chalk/README.md](../../../plugins/rider-chalk/README.md) | Rider / IDEA 插件 0.2.1（22/22 JUnit；支持 0.2 语言面 `IF/ELSE`、`MAX/MIN/CLAMP` 高亮/补全/校验；可安装包 `chalk-rider-0.2.1.zip`） |

## 5. 目录结构一览

```text
docs/
  README.md                      本图（唯一入口）
  CHALK-0.2-{GOALS,FEEDBACK-ANALYSIS,CLEANUP-LEDGER}.md   现行 0.2 权威三篇
  CHALK-0.2-PLAN.md              ⛔ 旧计划占位页（正文在 archive/superseded/）
  CHARTER.md  VERSIONING.md
  spec/                          0.1 冻结规范 + 0.2/0.3 单文件规范 + 分阶段子集
  adr/                           现行 ADR（22 项）+ README 总表
  requirements/                  需求原文 + 0.2 反馈原文
  research/                      R0 研究稿 01–13 + composition-bench + fixtures
  manual/  screenshots/          Workbench 手册与截图
  archive/
    phase-reports/               R0–R6 阶段报告与审查/返工/复审
    plans/  spec/  video/        历史企划、规范草稿、纪录片稿
    prompts/                     旧流程元提示词（提示词.txt / 对抗.txt / CHALK规则.txt）
    analysis-2026-12-30/         反馈前的三份深度分析（历史快照）
    superseded/2026-12-30/       ⛔ 错误方向归档：旧 0.2 计划、ADR-0021/0022/0024、研究 16/17、comparison
archive/                         （仓库根）PROJECT_REVIEW/（旧多智能体评审，115 文件）、PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md、legacy-chalk-m0-m4/、旧项目 zip
```

## 6. 阶段历史（R0–R5 均内部关闭，报告在归档）

阶段自验脚本在 [`scripts/verify/`](../../../scripts/verify)：`verify-r1.mjs` … `verify-r5.mjs`，随 `node scripts/run-all.js --with-verify` 一起跑（**verify-r1..r5（20 项）**：run-all 15 套件 + verify 5 项，末行 `FULL-REGRESSION PASS suites=20 passed=20 failed=0`）。

- R0：`research/` 台账 + `archive/phase-reports/R0.md`、`R0-AUDIT-REPORT.md`（自验 7/7）。
- R1–R3：实现与自验 + 审查/返工/复审闭环（`R1-AUDIT-REPORT.md`、`R1-REWORK.md`、`R2-AUDIT-REPORT.md`、`R2-REWORK.md`、`R2-CLOSURE-REVIEW.md`、`R3-REVIEW.md`、`R3-REWORK.md`、`R3-CLOSURE-REVIEW.md`）。
- R4：总体状态：**R4 完成**（2026-12-27 关闭）。R4-12 产物：`verify-r4.mjs`、`R4-REVIEW.md` → `R4-REWORK.md` → `R4-CLOSURE-REVIEW.md`、三端一致性 [tests/consistency/run.js](../../../tests/consistency/run.js)、性能 `R4-PERF.md`、错误码矩阵 [ERROR-CODES.md](../../ERROR-CODES.md)。
- R5：完成（2026-12-27 关闭）；产物 `ACCEPTANCE.md`、`RELEASE-NOTES-v0.1.md`、`R5-REVIEW.md`、`R5-REWORK.md`、`R5-CLOSURE-REVIEW.md`、`verify-r5.mjs`。

| 阶段报告 | 状态 |
|---|---|
| [phase-reports/R4.md](../phase-reports/R4.md) | 完成（2026-12-27 关闭）：WBS / 验收 / 自验 / 偏差 / 审查闭环 |
| [phase-reports/R5.md](../phase-reports/R5.md) | 完成（2026-12-27 关闭）；R5-8 自验见 `verify-r5.mjs` |

## 7. 归档区（只读历史，口径以本文件 / GOALS / VERSIONING / 现行规范为准）

| 归档 | 内容 |
|---|---|
| [archive/phase-reports/](../phase-reports) | R0–R6 报告、审查/返工/复审、`AUDIT-P0.md`、`R1-LEGACY-TEST-MAPPING.md`、`composition-probe/`（可复跑） |
| [archive/plans/](../plans) | 历史规划与论文（`GRL-PROJECT-PLAN.md`、`M3-M6-PLAN.md`、`NEW-PROJECT-PLAN.md` 等） |
| [archive/spec/](../spec) | 历史规范草稿（`CHALK-SPEC.md`、`COMPILER-RUNTIME.md`、`CHALK-SPEC-v0.1-draft.md`） |
| archive/video/ | 20 分钟纪录片配套稿（已于 2027-01-01 按项目方决定删除） |
| [archive/prompts/](../prompts) | 旧流程元提示词（研发组织、对抗评估、审计提示词） |
| [archive/analysis-2026-12-30/](../analysis-2026-12-30) | 反馈前三份深度分析（Markdown + 自包含 HTML） |
| [archive/superseded/2026-12-30/](../superseded/2026-12-30) | **错误方向归档**：旧 0.2 计划、ADR-0021/0022/0024、16/17 研究稿、`comparison` 切片对照与执行包 |
| 根 `archive/PROJECT_REVIEW/` | 历史多智能体评审与对抗评估全套档案（不在 `docs/` 内，不参与文档链接检查） |
| 根 `archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md` | 2026-12-28 项目全景与状态快照（334KB，历史） |

> 文档链接检查：`node scripts/check-doc-links.js` → `DOC-LINKS PASS`（0 断链）；归档内相对链接已按新位置重写，便于查阅。
