# CHALK 独立审计索引（2026-12-31）

审计日期：2026-12-31　对象：仓库当时 HEAD `3496715` 时点（审计时产品版本 0.3 内部发布；语言版本 0.1 默认 / 0.2 / 0.3 / 0.4）。后续修复、证据重建与处置见 [A5 附录 C](A5-release-0.4.md) 与 [A6 立项意图大审查](../2027-01-01/A6-charter-alignment.md)
方式：4 个独立审计智能体并行，各自只读仓库、在系统临时目录实跑，只写自己的报告：

| 编号 | 角色 | 关注点 | 报告 |
|---|---|---|---|
| A1 | 第一次接触 CHALK 的外部使用者 | 只读文档，从零用 0.3 写规则模型并跑通 | `docs/audit/2026-12-31/A1-newcomer.md` |
| A2 | 规范符合性审计员 | 错误码 / Host API / 信封 / S-08 / S-09 / 逐字内嵌 / 不变量 | `docs/audit/2026-12-31/A2-spec-conformance.md` |
| A3 | 对抗测试者 | 字段块边界、版本门控、可见性绕过、J3 重标、确定性、健壮性 | `docs/audit/2026-12-31/A3-adversarial.md` |
| A4 | 发布包与工具链使用者 | 打包 → 解压独立使用 → 包内文档 → J3 → Workbench → MCP | `docs/audit/2026-12-31/A4-toolchain.md` |

## 总评

- **语言内核是稳的**：0.3/0.4 语义、错误码 104 条、Host API 21 方法、信封 13 字段、三处逐字内嵌（v0.2⊂v0.3、v0.1⊂v0.2、v0.3⊂v0.4）全部实测符合规范；对抗测试没有 P0，没有数据错误、没有越权（除下述旗标拼写问题）、没有崩溃、没有非确定性、没有内部错误。
- **问题集中在「交付物外壳」而不是「引擎」**：0.3 发布包只带核心、不带文档/证据/R5 套件，包内跑套件红；面向使用者的 0.3 材料只有测试夹具；教程与默认语言版本口径打架；CLI 有一个渲染 bug 与一个旗标 fail-open。
- **离核心目标仍差一大段**：R6 五项任务 0 项启动（见下节），标准库、宏/编译期展开、表达缺口、插件 0.3/0.4 语法、0.4 发布包都还没做。

## 一、距离核心目标还差多少（量化）

核心目标（`docs/CHALK-0.2-GOALS.md` §0）：元编程（定义语言构件）+ 声明式规则 + 关系查询，单一解释器、无游戏专用关键字；唯一验收：用语言自身把不同游戏定义出来、跑起来、可重放。四个交付物：语言、解释器与运行时、Workbench、MCP。

| 轴 | 目标 | 现状 | 差 |
|---|---|---|---|
| 元编程（RM-61 / G1） | 03 边界 M-01…M-12 全达到 | 0.2 的 G1 只到「研究/论证完成」；语言落地的只有 0.3 字段块实参（S-08）一项 | 宏（RM-44）挂账、编译期条件/迭代（RM-43）挂账、模板/类型模板完整形态、模块与命名空间（LIM-05）未做；**R6 五件事 5/5 未启动** |
| 标准库（RM-62） | `lib/<topic>.chalk`、显式 `IMPORT`、vendored；网格/阶段机/资源结算 | 只有 0.1 受限模板基线，仓库无 `lib/` | 起步 0 |
| 规则/查询表达（RM-63） | 规则体析取、批量写、聚合、排序/连续段 | DEC-17/18/20 推迟到 R6 | 4 项结构缺口 0/4；另 LIM-01（无 NULL/外连接/窗口/`UNION` 等）、LIM-03（`TYPE` 无结构值）仍在 |
| 工具链（RM-64） | Rider 插件产品化、错误信息与 `prove` 可视化、调试 | Rider 插件 0.2.1（JUnit 22/22），支持到 0.2 语言面 | 缺 0.3 字段块与 0.4 `VISIBLE WHEN`/`VIEWER` 语法；错误信息/可视化/调试未做 |
| 验证样本（RM-65） | 第 6 个游戏接入回归 | 无 | 0；且示例目录 0.1=7 套、0.2=8 套、**0.3=0、0.4=0** |
| 版本交付 | 每个收口版本有规范+说明+示例+测试+发布包 | 0.1 冻结；0.2 内部发布；0.3 内部发布（发布包存在但包内容不完整，见 P0-1/P0-2）；0.4 规范收口但无发布包、无独立发布校验、无证据 | 0.4 内部发布 0；0.3/0.4 示例 0；插件 0.3/0.4 语法 0；默认语言版本仍 0.1；0.1 存档无升到 0.2+ 的路径（J1 拒 + J3 只允许 0.2+ 向上重标） |
| 对外发布前置 | 第三方 MCP 客户端联调、跨平台、1.0 出口判据 | MCP 仅进程内 JSON-RPC 测过（LIM-09）；平台仅 Windows 10（LIM-12）；1.0 判据未定义 | 3 项均 0 |

一句话：**已实现的 4 个语言版本（0.1–0.4）里，语言能力只覆盖了「元编程」这一轴的第一波（1 项语法：字段块实参）；R6 五项任务 0 项启动；12 条 LIM 限制一条未消；0.3 是唯一有发布包的当前版本，而它刚被审计出包内容不完整。**

## 二、审计结果总览

各角色发现数：A1 无 P0 / 4 P1 / 7 P2；A2 无 P0 / 1 P1（偶发，复跑未复现）/ 5 P2；A3 无 P0 / 3 P1 / 6 P2；A4 2 P0 / 3 P1 / 2 P2。

### P0（2 条，均来自 A4，同一根因：发布包只带核心）

| 编号 | 发现 | 证据摘要 |
|---|---|---|
| A4-P0-1 | 解压 0.3 发布包后 `node tests-v0.3/run.js` 只有 **19/26**（7 条失败：T-41-03/04/06、T-42-01/05/06/08） | 包内缺 `docs/adr/0026-*.md`、`docs/0.2/README.md`、`docs/0.2/data/r4/`、`docs/0.2/data/release-0.3/`、`tests-r5/run.js` |
| A4-P0-2 | 解压后 `tests-v0.2` **71/78**、`run-all --with-verify` **11/20**（无 verify 11/15）、`tests-r5/` 整目录不存在 | 缺 `docs/0.2/data/**`、`docs/spec/CHALK-R2-SUBSET.md`、`docs/research/composition-bench/`、`prototypes/workbench-query/`、`docs/screenshots/`、`docs/WORKBENCH-HANDTEST.md`；全部缺失目标在仓库里都存在（98/98），属包内容不完整 |

> 打包机制本身没问题：`PACK PASS files=282 bytes=4071582 zipEntries=283`，`PACK SMOKE` 5 步全 ok，MANIFEST 逐文件 sha256 / `filesDigest` / `layout` 12 项全对得上。修复方向是扩大 `INCLUDE_FILES` 白名单（或改为「docs 全量 + tests-r5 + prototypes」）并重跑包内套件，或在发布说明/README 里明确「包只含核心，套件验收须在仓库内跑」——前者更符合「发布包可自验」的承诺。

### P1（11 条，已按主题合并）

| 编号 | 来源 | 发现 | 复核 |
|---|---|---|---|
| 1 | A4-P1-1 | 包内文档 **317/594 相对链接断裂**（98 个不同目标，全部在仓库存在）；`RELEASE-NOTES-v0.3.md` 自身 13/38 断；包自带 `check-doc-links.js` 退出 1 | 未单独复核，与 P0 同根因 |
| 2 | A4-P1-2 | `tests-r5/` 不在包内，却被 4 处文档当「快速开始/验证入口」 | 同根因 |
| 3 | A4-P1-3 | Workbench 内置手册 `/manual.html` 404：包带 `docs/manual/index.html`，服务读 `docs/manual/workbench.html`（Workbench E2E 36/37） | 同根因 |
| 4 | A1-P1-1 | `docs/CHALK-TUTORIAL.md` §11.4/§13.3 的 5 条「可照抄」命令全部失败（示例已按 0.2 迁移，命令未加 `--lang 0.2`；教程全文无 `--lang`） | 未复核 |
| 5 | A1-P1-2 | 默认 0.1 下写 0.3 模板报 `E_PARSE_EXPECTED: 期望列类型，实际 '}'`，定位在模板体 `$fields`，无「需 `--lang 0.3`」提示 | 未复核 |
| 6 | A1-P1-3 | `explain` 文本输出 `available: undefined -> undefined`（`src/cli.js:221` 取 `env.data.command`/`operation`，成功信封无这两个字段） | **已复核，属实** |
| 7 | A1-P1-4 | 面向使用者的 0.3 材料只有发布说明 10 行片段与测试夹具；README/docs README 同时挂 0.1 教程、0.2 方向、0.3 发布三套「现行」叙事 | 已见 `docs/README.md` 两处口径冲突 |
| 8 | A2-F-1 | 一次 `run-all --with-verify` 实测 **19/20**，唯一失败 `tests/consistency/run.js` CONS-11「MCP 写入前不应产生审计文件」（偶发） | **复跑 20/20 通过**；属偶发时序/残留问题，根因未定位 |
| 9 | A3-P1-01 | 字段块生成表多键冲突报 `E_SEM_DUPLICATE` 时缺模板前缀与 `related`（`keys.push` 未附 `expandedFrom`）；违背 S-08 A.3.4/A.5.2 与 TPL-10 | 与 A1-P2-8 独立互相印证 |
| 10 | A3-P1-02 | `VIEWER` 出现在规则/约束/操作原子项报 `E_PARSE_EXPECTED`、命令参数映射报 `E_SEM_BAD_COMMAND`；按 S-09-03 应为 `E_SEM_UNDEFINED` | 未复核 |
| 11 | A3-P1-03 | CLI `parseArgv` 静默忽略未知 `--` 选项：`--lang 0.4 --visiblity <file>`（拼错）→ 策略不加载、返回全量行、退出 0，**fail-open** | **已复核，属实**（`--visiblity` 被接受，`valid: true`，exit 0） |

### P2（20 条，详见各报告）

- A1：教程 §12 `annotations.json` 已不被任何版本读取；教程关键字/函数表停在 0.1（48 关键字、无 `IF/ELSE`、无 `--lang`）；`validate` 文本输出不显示语言版本；`E_SEM_DUPLICATE` 消息残留内部里程碑名「在 R1」；`--root` 报错不提修法；`docs/README.md` 状态自相矛盾；发布说明快速开始把新人引到测试夹具。
- A2：`HOST-API-V1.md:20` 称 `languageVersion` 恒为 `0.9-r1`（实际随 edition 变化）；`objects.describe` 不做可见性策略列校验（与 fail-closed 措辞不符）；块内键条目缺 `expandedFrom`；5 处「有条款无测试」（S-08-06、S-09-06、S-09-04 约束全量、S-08-01/02 负例、S-09-02 `VIEWER` 在 0.3 作普通名）；「`BEGIN/END` 各恰 1 处」在裸子串检索下是 3（标记形式确为 1，无需改实现）。
- A3：`save.inspect` 未知表行数对非裁判视角泄露；`save-relabel --dry-run` 单独用被拒但提示说可用；无命令 `--json` / `--help --json` 输出人类文本；缺值旗标静默回落默认值；`__proto__`/`constructor`/`toString` 同名标识符误判；非法 UTF-8 内容被静默替换为 U+FFFD。
- A4：J3 同版本重标不落盘、`--root` 不是沙箱、错误只走 stdout；CLI 输出路径沙箱与 Workbench/MCP 隐性前置增加首次上手摩擦。

## 三、有效的部分（确认工作正常）

- 0.3 字段块实参 `validate → execute → query → save → load → replay → save verify` 全链路；0.3 ⊇ 0.2（`IF/ELSE` + `CLAMP` 在 0.3 下可用）。
- 0.4 `VISIBLE WHEN` / `VIEWER`：0.1–0.3 拒绝、0.4 合法；写/约束/存档为系统模式全量；7 受约束出口缺视角 `E_ARG_MISSING`；普通 viewer 过滤、`--viewer "*"` 全量；query 子查询/JOIN/聚合/prove/filter/describe/inspect/load 各路径均未绕过。
- 错误码 104 条（104 唯一码 = `src/` 94 + workbench 10，双向差集 0）、Host API 21 方法名与顺序、信封 13 字段（成功/文件缺失/语法错误三条路径）。
- 三处逐字内嵌严格相等；v0.1 164 条款与 `FROZEN: 2026-12-27` 在位；v0.3 文件内 v0.4 标题/卷 A/卷 B 标题各 1 次。
- J3 `0.2→0.3` 重标 → 0.3 `load/inspect/verify` 全绿；0.1 存档重标与降级均 `E_MIGRATION_OP`；重标后篡改一字节校验失败。
- 确定性（同命令双跑字节一致）、退出码 0/1/2、无崩溃、无 `E_INTERNAL`。
- Workbench 默认只读 + 0.3 `workspace.validate` 可用；MCP 9 个只读工具（含 `CHALK_LANG=0.3`）。
- 套件当前全绿：`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20（本次复跑）。

## 四、建议修复顺序

1. ~~**修 0.3 发布包内容不完整（A4 P0）**~~ **已修（2026-12-31，第 1 项）**：扩大打包白名单（docs 全量（不含 `docs/audit`）+ `tests-r5` + `prototypes` + 手册页），让「解压后包内自验」成立；同步重跑 `package-release-03.js` 与 T-42 证据数字；修 Workbench 手册路径。关闭 A4-P0-1、A4-P0-2、A4-P1-1、A4-P1-2、A4-P1-3（见下「六、修复记录」）。
2. ~~**CLI 三个快修（半天）**~~ **已修（2026-12-31，第 2 项）**：`explain` 文本渲染（A1-P1-3）；未知旗标报错（A3-P1-03，安全口径）；`--lang` 版本门控报错追加 hint 与当前版本（A1-P1-2）。关闭 A1-P1-2、A1-P1-3、A3-P1-03（见「六、修复记录」）。
3. ~~**P1 规范符合性（A3-P1-01/02 + A2 F-4）**~~ **已修（2026-12-31，第 3 项）**：块内键条目补 `expandedFrom`、多键诊断补模板前缀与 `related`；`VIEWER` 错位错误码统一为 `E_SEM_UNDEFINED`；「5 处有条款无测试」一并补齐。
4. ~~**面向使用者的 0.3 材料**~~ **已修（2026-12-31，第 3 项）**：新建 `examples-v0.3/`（`library` 最小闭环）并进发布包；修教程 `--lang`/关键字表/`annotations.json`；收敛 README 与 `docs/README.md` 的「现行」口径；`validate` 文本输出显示语言版本。
5. ~~**排查 CONS-11 偶发**~~ **已修（2026-12-31，第 3 项）**：临时目录名加时间戳避免 PID 复用残留；断言改为「MCP 写入前不应产生审计记录（审计日志无写入）」；`run-all` 收尾清理 `.chalk-tmp`。
6. **再回主轴**：0.4 内部发布 → R6（RM-61/62/63）→ 1.0 出口判据。**（补记）DEC-12 审计记录与实现不一致对账已完成（2026-12-31，第 4 项：0.4 S-10 补落 + `tests-v0.4/` T-54 4/4）**。

## 五、审计环境与证据

- 仓库根：`E:/秘契资料/研究课题/[引擎]DRPG`，HEAD `3496715`，Node v22.23.4，Windows + git bash。
- 各角色临时产物（未清理，供复查）：`C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/`（A1 的温室苗床模型）、`.../a2/`、`.../a3/`（攻击探针）、`.../a4/`（打包产物、解压目录、链接扫描与 MCP 探针脚本）。
- 审计期间仓库只新增本目录下 5 个文件（4 份报告 + 本索引）；未修改任何源码、测试、规范或发布物料。
- 本索引写入后门禁：`check-doc-links` `files=206 checked=1513 broken=0`、`scan-no-game-terms` `files=27 hits=0`。

## 六、修复记录

### 第 1 项：0.3 发布包自包含（2026-12-31）

- 修复：`scripts/package-release-03.js` 纳入 `docs` 全量（排除 `docs/audit/` 过程审计）、`tests-r5`、`prototypes` 与根/归档/CI 文件；`docs/manual/workbench.html` 进包（Workbench `/manual.html` 不再 404）；打包后冒烟改为在 **zip 解压副本** 上跑 10 步：既有 5 步 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 T-40+T-41 18/18 + 包内 `check-doc-links` 0 断链 + 手册页在位。
- 断言：`tests-v0.3/t42-package.js` T-42-02/03/04/08 同步扩强（layout/verify 新键、docs 全量/排除、手册页、解压自验证据 `rel03-self-in-package.txt`）；`tests-v0.3/lib/harness.js` 清理改整树 `rmSync`（T-42 清理耗时从 ~400s 降到秒级）。
- 重建与证据：`node scripts/package-release-03.js` → `PACK PASS files=1004 bytes=11663368 zipBytes=5369005 zipEntries=1005 filesDigest=ab00e7bf67473a47…` + 10 步 `PACK SMOKE` 全 ok；`docs/0.2/data/release-0.3/` 重写/新增 `rel03-self-in-package.txt`（解压副本内 `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链）。
- 同步：`docs/spec/CHALK-SPEC-v0.3.md` 卷 A / `docs/spec/CHALK-SPEC-v0.4.md` 卷 B 重建 / `docs/RELEASE-NOTES-v0.3.md` / `README.md` / `docs/README.md` / `docs/0.2/README.md` / `docs/CHALK-0.2-GOALS.md` / `docs/VERSIONING.md` / `docs/0.2/10-ROADMAP.md` / `tests-v0.3/README.md`。
- 关闭：A4-P0-1、A4-P0-2、A4-P1-1、A4-P1-2、A4-P1-3。仍开放：P1 其余 8 条、P2 20 条；第 1 项修复只改交付物外壳，未触碰 0.1 冻结面与 0.2 发布物料。
- 门禁：`check-doc-links` `broken=0`、`scan-no-game-terms` `hits=0`。

### 第 2 项：CLI 三快修（2026-12-31）

- `explain` 文本渲染（A1-P1-3）：`src/cli.js` 新增 `printExplain`，按 Host 信封实际字段输出 `available: true|false` / `failedStage` / `failedGoal` / `bindings` / `wouldDrawRng`（与 `--json` 同源），不再打印 `available: undefined -> undefined`；不可用路径同样输出说明并以退出码 2 结束。
- 未知旗标拒绝（A3-P1-03）：`src/cli.js` 增加已知选项白名单（36 个旗标）与 `checkKnownFlags`；未知选项一律 `E_ARG_TYPE` 退出 1（`--json` 输出 13 字段错误信封），并给出近似旗标提示（`--visiblity` → `是否想用 --visibility？`）；校验先于 Host/工作区创建，`--lang 0.4 --visiblity ...` 不再 fail-open。
- `--lang` 版本门控提示（A1-P1-2）：`src/core/parser.js` 的 `versionHint` 统一输出「需要语言版本 x（当前 y）；请加 `--lang x` 或设置 `CHALK_LANG=x`」；用于 0.1/0.2 下的模板体表字段块形参、`APPLY` 字段块实参与 0.4 下的 `VISIBLE WHEN`；错误码仍为 `E_PARSE_EXPECTED`（104 码不变）。
- 回归断言：`tests-v0.3/t40-fieldblock.js` T-40-10 增 hint / 当前版本断言（0.1 / 0.2 两条路径 + APPLY 块）；`tests-v0.3/t41-release.js` T-41-04 增 CLI 三快修断言（explain 可用/不可用文本无 `undefined`、未知旗标 `E_ARG_TYPE` 且提示 visibility、`--visiblity` 在 0.4 被拒、合法 `--visibility` 仍被识别、门控提示含当前版本与 `--lang 0.3`）。
- 文档同步：`docs/spec/CHALK-SPEC-v0.3.md`（A.5.2、T-40-10、T-41-04 行）、`docs/spec/CHALK-SPEC-v0.4.md`（S-09 门控提示行 + 卷 B 逐字重建）、`docs/0.2/17-R5-VISIBILITY-LANG.md`、`tests-v0.3/README.md`。
- 关闭：A1-P1-2、A1-P1-3、A3-P1-03。仍开放：P1 其余 5 条（A1-P1-1 教程命令、A1-P1-4 0.3 材料/叙事、A2-F-1 CONS-11 偶发、A3-P1-01 块内键诊断、A3-P1-02 VIEWER 错误码）与 P2 20 条。
- 回归：`tests-v0.3` 26/26（T-40 12 + T-41 6 + T-42 8）、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20；`check-doc-links` `broken=0`、`scan-no-game-terms` `hits=0`。


### 第 3 项：剩余 P1 5 条 + P2 20 条（2026-12-31，合并收口）

- 规范符合性（P1）：
  - A3-P1-01 / A1-P2-8 / A2-F-4：`src/sema/template.js` 三处键条目附 `expandedFrom`（块内键、`PRIMARY KEY` 隐式键、模板体字面键）；`src/sema/analyzer.js` 多键诊断改为「表 X 只允许一个功能键（PRIMARY KEY 与 KEY(...) 不能并存）」，因键条目带 `expandedFrom` 自动加「模板 T 展开产物:」前缀与 `related: expansion,template-decl`；T-40-02 断言前缀/无「在 R1」/related。
  - A3-P1-02：`VIEWER` 只能用于 `VISIBLE WHEN` 谓词——`src/core/parser.js` `parseTerm` 与 `src/sema/analyzer.js` 命令参数映射统一报 `E_SEM_UNDEFINED`（覆盖规则/约束/操作原子项与命令映射）；T-52-03 补 4 例。
- 面向使用者材料（P1 A1-P1-4、A1-P2-*）：
  - 新建 `examples-v0.3/`（`README.md` + `library/system.chalk` + `library/content.chalkc`）：`TEMPLATE Ledger($t,$fields)` + `SAVE TABLE $t { $fields }` 两次 `APPLY` 生成 `Loan`/`Reserve`，含规则 `DueSoon`、视图 `OpenLoan`、约束 `CopiesNonNegative`、操作 `Renew`（`CLAMP`）、命令 `renew`；validate/query/explain/run dry-run 实测通过。打包 `INCLUDE_DIRS`/`REQUIRED`/`layout.examplesV03`，T-42-02 必含断言。
  - `docs/CHALK-TUTORIAL.md`：§2.1/§15 补 `--lang`/`CHALK_LANG`/`--root`/`--save-in`；§11.4/§13.3 的 5 条 `battle/` 命令补 `--lang 0.2`；§12 改「旁挂文件，0.1/0.2/0.3 解释器均不读取」；§14.4 标 0.1 口径并新增 §14.6（0.2/0.3/0.4 增量，关键字 48→50→51）；validate 样例带 `(languageVersion=0.9-r1)`；结语删 `CHALK-0.2-PLAN.md` 指向。
  - `README.md` / `docs/README.md`：新增「先看哪里 / 当前版本」口径（0.3 内部发布；0.4 规范内部收口未对外发布），0.2 方向三篇与「下一步：0.2」标为历史记录；保留 T-41/T-42 全部关键字断言。
  - `docs/RELEASE-NOTES-v0.3.md`：§2 第 5 步改跑 `examples-v0.3/library`（validate/query/explain/dry-run）；补 MCP `CHALK_ROOT`/`CHALK_LANG` 与 Workbench `--lang` 入口；`--root` 口径改「相对路径解析基准、不是安全沙箱」；`examples-v0.3` 交付物行；多键诊断文案更新。
  - `docs/HOST-API-V1.md`：`languageVersion` 随 edition（`0.9-r1`/`0.2`/`0.3`/`0.4`）；`visibility` 列校验含 `objects.describe` fail-closed。
  - `docs/spec/CHALK-SPEC-v0.4.md`：A.9 与卷 B 说明改用「起止标记注释（`<!-- BEGIN SPEC-V0.3 … -->` / `<!-- END SPEC-V0.3 … -->`）」，裸 `BEGIN/END SPEC-V0.3 VERBATIM` 子串各恰 1（T-52-12 仍通过；卷 B 未改）。
- CLI 与工具（P2）：
  - A3-P2-04：`VALUE_FLAGS`（30 个取值旗标）缺值报 `E_ARG_TYPE`（不再静默回落默认值）；A3-P2-03：`--json` 无命令返回 13 字段错误信封、`--help --json` 返回 13 字段成功信封（`data.usage`）。
  - A1-P2-7：`validate` 文本输出 `valid: true (languageVersion=…)`；A1-P2-10：`--help` 标明「0.3 当前内部发布，0.4 未对外发布」。
  - A4-P2-1 / A3-P2-02：`scripts/save-relabel.js` `--dry-run` 可单独使用（`outPath: null`）、非 `--json` 错误写 stderr（含 parseArgv 错误）、同版本同 `unchanged: …（未写文件）`、USAGE 说明 `--root` 口径；T-53-04 补断言。
  - A1-P2-9 / A4-P2-2：路径越界错误补修法（`--root` / `CHALK_ROOT` / 输出须位于工作区内）；`scripts/run-all.js` 收尾清理 `.chalk-tmp`。
  - A2-F-1：`tests/consistency/run.js` 临时目录名加时间戳（避免 PID 复用旧目录残留）；CONS-11 断言改为「审计日志无写入（无审计记录）」。
- 宿主与健壮性（P2）：
  - A2-F-3：`objects.describe` 调用 `this._visibilitySpec(ws)` 做策略列校验（fail-closed `E_ARG_TYPE`）；T-52-08 断言。
  - A3-P2-01：`save.inspect` 对当前 schemaVersion 的存档做模型契约校验（非存档表/未知表 `E_SAVE_CONTRACT`）；schemaVersion 不一致的待迁移旧档保持可 inspect（R4 迁移测试依赖）；T-52-08 断言。
  - A3-P2-05：模型/运行时/派发表/视图派生/存档克隆改无原型对象（`Object.create(null)`）或 `defineProperty`，`__proto__`/`toString`/`constructor` 等可作表/列/规则/视图/操作/命令名并正常查询/存档/装载；T-41-04 断言。
  - A3-P2-06：`readUtf8Strict`（`TextDecoder('utf-8', { fatal: true })`）拒绝非法 UTF-8 为 `E_LEX_UNEXPECTED_CHAR`；T-41-04 断言。
- 有条款无测试（A2-F-5a…e）：T-40-03 补 0.3 读 0.1/0.2 档 `E_SAVE_FORMAT`；T-40-07 补块内 `$param`/字面量作列名 `E_PARSE_EXPECTED`、顶层表 `$f` `E_PARSE_UNEXPECTED`；T-52-02 补 0.1/0.2/0.3 下 `VIEWER` 作列名正例、0.4 拒绝；T-52-03 补 `VIEWER` 错位；T-52-08 补含 `CONSTRAINT` 的 0.4 模型隐藏行违反仍 `E_INVARIANT`、0.4 读 0.3 档 `E_SAVE_FORMAT`。
- 回归：`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` `broken=0`、`scan-no-game-terms` `hits=0`；发布包重建 `PACK PASS files=1007 bytes=11710545 zipBytes=5384962 zipEntries=1008 filesDigest=34121faf9d5787dd…` + 10 步冒烟 ok；解压副本独立自验 see `rel03-self-in-package.txt`。
- 关闭：A1-P1-1、A1-P1-4、A2-F-1、A3-P1-01、A3-P1-02（剩余 5 条 P1）与 P2 20 条（A1-P2-5…11、A2-F-2…6、A3-P2-01…06、A4-P2-1/2）。至此 2026-12-31 审计 P0/P1/P2 全部关闭。

### 第 4 项（补记）：DEC-12 审计记录与实现不一致对账（2026-12-31）

- **发现**：复核 0.2 决策清单与实现，发现 **DEC-12** 记录为「已决议：采纳 A，随 0.2 新版本修复模板生成枚举值卫生改名外泄；实现放 R2」，但实际 `src/sema/template.js` 的 `EnumLit`/`EnumDecl` 仍走 `env.renames`：0.1–0.4（含 R2 后各版本）全部仍把生成枚举值改名为 `On__Gen_1` 并外泄到内容包/查询；`10-ROADMAP` R6/RM-61 也仍把「模板生成枚举值改名外泄」列为待做。即**审计/决议记录与实现不一致（R2 漏做，且规范层 13/v0.2 亦未含对应条款）**。
- **处置**：不改写 0.2/0.3 已发布冻结面（版本纪律）；在**未对外发布的 0.4** 以卷 A **S-10-01…03** 补落 DEC-12 选项 A 的「不经卫生改名」子形态——0.4 下模板生成枚举**类型名**仍按 TPL-08 卫生改名（`Mode__Gen_1`），**枚举值保留源名**（`On`/`Off`），模板体内枚举字面量同样不改名；内容包写 `@On`/`@Off`、查询/规则结果返回 `"On"`/`"Off"`；0.1–0.3 保持旧行为；0.4 下同名源值（同模板多次 APPLY / 调用方同名）按 TYP-06 报既有 `E_SEM_DUPLICATE`（不提供内部唯一后缀映射）。0 新错误码 / 0 新关键字 / 0 新 Host 方法 / 信封 13 字段不变。
- **实现与证据**：`src/sema/template.js` 三处 `is04()` 门控（`collectTemplateDeclaredNames` / `cloneDecl(EnumDecl)` / `cloneLit(EnumLit)`），analyzer/eval/persist/host 零改动；新增独立套件 `tests-v0.4/`（`node tests-v0.4/run.js`，T-54-01…04 = **4/4**：0.4 正例、0.1–0.3 版本边界、重复值 `E_SEM_DUPLICATE`、不变量与记录同步）。
- **记录对账**：`docs/0.2/11-DECISIONS.md` DEC-12 增「落地（2026-12-31，对账补落）」并改状态为「已决议并落地（0.4 S-10，原定 0.2/R2 漏做已对账）」；`docs/spec/CHALK-SPEC-v0.4.md` 卷 A 增 S-10 与 A.10；`docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/10-ROADMAP.md` RM-61（移除待做、注已落 0.4）、`docs/VERSIONING.md` §10 同步；0.4 卷 B 逐字内嵌 v0.3 未动。
- **回归**：`tests-v0.4` 4/4、`tests-r5` 34/34、`tests-v0.3` 26/26、`tests-v0.2` 78/78、`run-all --with-verify` 20/20、`check-doc-links` 0 断链、`scan-no-game-terms` 0 命中。

### 第 5 项（补记）：RM-61 补齐（0.4 S-11/S-12/S-13，2026-12-31，提交 `a06fb55`）

- **范围**：R6/RM-61 其余三项在未对外发布的 **0.4** 落地（均仅 `is04()` 生效，0.1–0.3 冻结面零改动）：**S-11** 模板命名空间与限定名（DEC-25；`IMPORT ... AS alias` + `APPLY alias.Tpl(...)`、每模块独立模板命名空间、非限定先本模块再全图唯一导出、嵌套 APPLY 按书写模板所属模块解析、循环判定 `ownerRel::name`）；**S-12** 目标宏 `MACRO`（DEC-26；顶层上下文词、模块内局部不导出、`RULE`/`CONSTRAINT`/`OPERATION REQUIRES` 体内装载期结构化替换展开，有界：体 ≤ 200 / 深度 ≤ 16 / 单声明展开目标 ≤ 2000 / 循环 `E_TEMPLATE_CYCLE`）；**S-13** 编译期 `IF`/`FOR`（DEC-27；模板体内静态条件与 `FOR $x IN { 项… }`，条件只看字面量实参与字面量，`FOR` 每迭代独立卫生改名，有界：项 ≤ 64 / 嵌套 ≤ 16 / 体语句递归计分支 ≤ 200 / 生成声明 ≤ 2000）。
- **版本口径**：**0 新错误码（104 行）/ 0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`，`MACRO`/`FOR` 为上下文词）/ 0 新 Host 方法（21）/ 信封 13 字段不变**；0.4 卷 A 增 A.11/A.12/A.13；`tests-v0.4/` T-54 4 + T-55 5 + T-56 4 + T-57 4 = **17/17**。
- **记录**：`docs/spec/CHALK-SPEC-v0.4.md`（S-11/S-12/S-13、A.11–A.13）、`docs/0.2/11-DECISIONS.md`（DEC-25/26/27，v1.9）、`docs/0.2/10-ROADMAP.md`（§8/§14）、`docs/RELEASE-NOTES-v0.4.md`、`docs/VERSIONING.md` §11。

### 第 6 项：R6 其余收口（2026-12-31，RM-62/63/64/65，DEC-28/29/30）

- **语言语义（仅 0.4，`is04()` 门控）**：**S-14** 规则体析取 `OR`（RM-63/DEC-28）——`RULE` 体内 `OR` 作目标分隔、合取 `,` 高于 `OR`、装载期 DNF 脱糖为同名多条规则取并集（并可与条件糖 `IF` 组合），0.4 悬空 `OR` 报 `E_PARSE_EXPECTED`、0.1–0.3 仍 `E_PARSE_UNEXPECTED`；**S-15** 受限批量写 E1（RM-63/DEC-28）——操作 `EFFECTS` 非空且全为 `add`/`del` 时 `REQUIRES` 多解逐解叠加到同一草稿（一次提交、一条 diff、幂等、批内冲突整批回滚），含 `set` 仍唯一绑定 `E_AMBIGUOUS_BINDING`；**S-16** L2 标准库约定（RM-62/DEC-29）——`lib/<topic>.chalk`（`MODULE` + `EXPORT` + `TEMPLATE`）、显式 `IMPORT ... AS`、0.4 限定 `APPLY alias.Tpl(...)`、不自动装载、vendored；落地 `lib/geo.chalk`/`grid.chalk`/`stage.chalk`/`resources.chalk` + `lib/README.md`。DEC-28 同时关闭聚合（P-02-10）与排序连续段（P-02-12）不做。
- **工具链与样本**：`src/cli.js` `prove` 文本输出证明树（`proven:` 摘要 + 树形 fact/rule 节点；`--json` 信封 13 字段不变）；Rider 插件 **0.4.0**（0.3 字段块实参/形参 + 0.4 `VISIBLE WHEN`/`VIEWER`/限定模板名/`MACRO`/编译期 `IF`/`FOR`，`Syntax040Test` 8 用例 → **JUnit 30/30**）；`examples-v0.4/minesweeper`（第六游戏样本）、`examples-v0.4/tictactoe`、`examples-v0.3/tictactoe`、`examples-v0.4/README.md`。
- **版本口径与不变量**：0 新错误码（104 行）/ 0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）/ 0 新 Host 方法（21）/ 信封 13 字段不变；0.1–0.3 冻结面与 0.4 卷 B 逐字内嵌未动；`docs/0.2/11-DECISIONS.md` 升 **v2.0**（DEC-01…30）；`tests-v0.4/` 增 T-58 4 + T-59 3 + T-60 5 → **29/29**（T-54 4 + T-55 5 + T-56 4 + T-57 4 + T-58 4 + T-59 3 + T-60 5）；`scripts/package-release-03.js` 白名单增 `lib` 与 `examples-v0.4`（T-42 8/8 仍通过）。
- **回归**：`tests-v0.4` 29/29、`tests-v0.3` 26/26（含 T-42 实跑打包）、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链、`scan-no-game-terms` `files=28 hits=0`；Rider 插件 JUnit 30/30。
- **记录**：`docs/spec/CHALK-SPEC-v0.4.md`（S-14/S-15/S-16、A.14/A.15/A.16、A.1/A.6/A.7/A.8/A.9）、`docs/0.2/11-DECISIONS.md`（DEC-28/29/30 与 DEC-17/18 注记）、`docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/10-ROADMAP.md`（§8/§14）、`docs/VERSIONING.md` §12、`tests-v0.4/README.md`、`plugins/rider-chalk/README.md`、`examples-v0.4/README.md`、`examples-v0.3/README.md`、`README.md`/`docs/README.md`/`docs/0.2/README.md`。**R6 六项全部关闭**（0.4 发布包仍为后续任务）。

### 第 7 项：0.4 发布包（R6 后续，2026-12-31，0.4 内部发布）

- **范围**：按 0.3 发布包模式补齐 0.4 内部发布物料——`scripts/package-release-04.js`（`dist/chalk-0.4.0/` + `MANIFEST.json` + `dist/chalk-0.4.0.zip`；`languageVersions.available` 0.1–0.4；包自包含：`docs` 全量（不含 `docs/audit`）+ `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页；在 zip 解压副本上冒烟 14 步：0.1/0.2/0.3/0.4 validate + 0.3 字段块执行 + 0.4 命令执行 + 0.4 `prove` 证明树 + `demo-boundary-02` + 包内 0.2 78/78、R5 34/34、0.3 核心 18/18、0.4 核心 29/29 + 文档链接 0 断链 + 手册页在位）；`tests-v0.4/t61-package04.js` T-61-01…08（接入 `tests-v0.4/run.js`，0.4 套件 **37/37** = 核心 29/29 + T-61 8）。
- **文档同步**：`docs/RELEASE-NOTES-v0.4.md` 内部发布口径；`docs/VERSIONING.md` §13；`README.md`、`docs/README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`（§7.3/§14）、`docs/CHALK-0.2-GOALS.md`、`docs/spec/CHALK-SPEC-v0.4.md` 卷 A（头部/A.6.3/A.8/A.9；卷 B 未动）、`tests-v0.4/README.md`、`src/cli.js` `--help` 文案（0.4 当前内部发布 / 0.3 已内部发布）与 `tests-v0.3/t41-release.js` 断言同步。
- **证据**：`docs/0.2/data/release-0.4/`（README、rel04-summary.json、rel04-pack.txt、rel04-v04-suite.txt、rel04-v03-suite.txt、rel04-v02-suite.txt、rel04-v01-full-reg.txt、rel04-self-in-package.txt、rel04-landing-map.md）；解压副本内自验 `tests-v0.4` 37/37、`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链。
- **回归**：`tests-v0.4` 37/37、`tests-v0.3` 26/26（含 T-42 实跑打包）、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链、`scan-no-game-terms` `files=28 hits=0`；Rider 插件未改动（JUnit 30/30 保持）。
- **口径**：0.4 内部发布（internal-release，内部版本，未对外发布，不是 1.0/不是正式发布）；0 新错误码（104 行）/ 0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）/ 0 新 Host 方法（21）/ 信封 13 字段不变；0.1 冻结面、0.2/0.3 发布物料与 0.4 卷 B 逐字内嵌未动。

### 第 8 项（独立审计）：0.4 发布包独立审计（2026-12-31）

- **报告**：`docs/audit/2026-12-31/A5-release-0.4.md`（只读审计；对象为提交 `404e413` 与 `dist/chalk-0.4.0(.zip)`）。
- **结论**：4 条 P1 / 4 条 P2 / 5 条 P3（观察）；引擎与语言面未发现新问题。
  - **P1-1** 现存 `dist/chalk-0.4.0` 与 `.zip` 是证据定稿前的构建：包内 `rel04-summary.json` 为全 0 占位、`rel04-self-in-package.txt` 为 `PENDING …` 种子、`rel04-pack.txt` 为更早一次构建且与包自身 MANIFEST 矛盾。
  - **P1-2** `packSmoke` 步骤 8–14 继承父环境：`CHALK_LANG=0.4 node scripts/package-release-04.js` 必失败（exit 1；包内 `tests-r5` 29/34，5 条红）；T-61 夹具主动删 `CHALK_LANG`，测不到。
  - **P1-3** 证据摘要与当前树重建已漂移（bytes/zipBytes/filesDigest 三者皆变：`12160102→12162425`、`5563528→5564809`、`f2c83ea5…→abe38f6e…`），T-61-08 仅正则/字段断言，全 0 也能过。
  - **P1-4** 旧包「可复建」名不副实：0.3 重建 1007→**1078 文件**（+71）且包内自带 `rel03-summary`（1007）与包自身矛盾；0.2 重建 265→**271 文件**（+6）并混入 03/04 打包脚本。
  - **P2**：`MANIFEST.gitRevision=cd10712` 落后 HEAD `404e413` 且不记录脏工作区；文档残留「0.4 发布包未做/未对外发布/仍为后续任务」（CHANGE-NOTICE、17 号、ADR-0028、VERSIONING §7/§12）；CI 不跑 0.4 及 0.2/0.3/R5 套件与打包脚本；Windows 临时目录清理静默失败（77 个 `.tmp-*` 残留，7 个 T-61 目录约 440 MB）。
  - **P3（观察）**：zip 无 ZIP64/CRC 校验；`isOwnPackage` 只认 schema；`REQUIRED` 仅 35 项；`core04Code` 缺模块间 reset；本索引头部状态过期；Git Bash `unzip` 中文名乱码。
- **核对无问题**：包清单与 git 跟踪对账（1083 − 5 `docs/audit` = 1078，0 未跟踪混入）；MANIFEST 逐文件 sha/first digest 全对；zip 与目录同源、`unzip -t` 通过；宿主 `tests-v0.4` 37/37、`check-doc-links` `broken=0`（208/1603）、`scan-no-game-terms` `files=28 hits=0`。
- **修复建议顺序**：重建 dist（提交后）→ 冒烟剥离 `CHALK_LANG` → T-61 补非占位/重建一致性断言与证据口径说明 → 旧包口径改述 → 文档过期表述清理 → CI/清理/小项。

### 第 9 项：0.4 发布包审计处置（2026-12-31，修复提交 `2ff743c`）

- **范围**：按用户决定「按口径改述，旧包先别动」修 P1-1…4 与 P2 文档过期表述；详见 `A5-release-0.4.md` 附录 C。
- **代码/测试**：`scripts/package-release-04.js` 冒烟剥离外部 `CHALK_LANG`；T-61-04 在 `CHALK_LANG=0.4` 下带冒烟实跑；T-61-08 增非占位/真实数字/pack↔summary 一致性断言。
- **证据与 dist**：解压副本自验重跑（新构建 `791e3e3a…`：37/37、26/26、78/78、34/34、20/20、0 断链）；`rel04-pack.txt` / `rel04-summary.json` 更新（`files=1078 bytes=12171465 zipBytes=5568258 filesDigest=37522ba4…`）；提交后干净树最终重建 `dist/chalk-0.4.0(.zip)`（`gitRevision=2ff743c`，`bytes=12171471 zipBytes=5568252 filesDigest=8091009c…`，`PACK SMOKE` 14 步 ok）。
- **口径**：0.4 证据为定稿构建时点摘要（与 `rel04-pack.txt` 一致，包内以 `MANIFEST.json` 与实际文件为准）；0.2 / 0.3 旧打包脚本未改、身份与命令不变，重建随仓库增长、不等于历史包（旧包物料保持原样）。
- **未处置（留后续）**：`MANIFEST.gitRevision`/脏工作区、CI 覆盖、Windows `.tmp-*` 清理残留、P3 观察项。
