# CHALK 0.4 版本说明（Version Notes — 内部发布）

| 项 | 值 |
|---|---|
| 版本 | **0.4**（0.4 规范版本在 R5-2 收口、R6 完成语言面与生态，2026-12-31 **内部发布**；0.x 期间属**内部版本，未对外发布**，**不是 1.0、不是正式发布**；默认语言版本自 2027-01-01 起为 0.4，0.1 需显式回退；版本口径见 [VERSIONING.md](VERSIONING.md) §14） |
| 语言版本字段 | `languageVersion = "0.4"`（0.1 为 `"0.9-r1"`、0.2 为 `"0.2"`、0.3 为 `"0.3"`；`format` / `formatVersion` / `schemaVersion` / `systemVersion` 不变，存档信封不增字段） |
| 规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（`SPEC-VERSION: 0.4`、`RELEASED: 2026-12-31`；**单文件**：卷 A 0.4 增补条款 S-09 + S-10（DEC-12 补落）+ S-11 模板命名空间与限定名 + S-12 目标宏 `MACRO` + S-13 编译期 `IF`/`FOR`（DEC-25/26/27，RM-61 补齐）+ S-14 规则体析取 `OR` + S-15 受限批量写 E1（DEC-28，RM-63）+ S-16 L2 标准库约定（DEC-29，RM-62）+ 卷 B v0.3 规范全文逐字内嵌，卷 B 内含 v0.2 与 v0.1 基线全文） |
| 立项/设计 | [0.2/17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md)（R5-2 设计书）、[ADR-0028](adr/0028-r5-visibility-lang-predicate.md)（**Accepted**，2026-12-31）、[11 DEC-19 / DEC-24 / DEC-25 / DEC-26 / DEC-27 / DEC-28 / DEC-29 / DEC-30](0.2/11-DECISIONS.md)、[10 §7 RM-55 / §8 RM-61 / RM-62…65](0.2/10-ROADMAP.md)、[lib/README.md](../lib/README.md) |
| 基线 | [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)（0.3 内部发布，R4-5 收口 + R4 后续发布包）、[spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)（0.2 内部发布）与 [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md)（FROZEN 2026-12-27）**冻结面零改动**（DEC-04） |
| 默认语言版本 | **0.4**（自 2027-01-01，决策 D-DEL-1 / ADR-0029；0.1 为冻结基线需 `--lang 0.1` 显式回退；一个进程只跑一个版本） |
| 发布状态 | **内部发布（内部版本，未对外发布）**：0.4 发布包 `node scripts/package-release-04.js` → `dist/chalk-0.4.0/`（`MANIFEST.json`）+ `dist/chalk-0.4.0.zip`，包自包含（`docs` 全量 + `tests-r5` + `tests-v0.4` + `tests-p2` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计），并在 zip 解压副本上冒烟 15 步（0.1 / 0.2 / 0.3 / 0.4 validate + 0.3 字段块命令执行 + 0.4 命令提交 + 0.4 `prove` 文本证明树 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内 0.4 核心套件 29/29 + 包内阶段 1 套件 6/6 + 包内文档链接 0 断链 + Workbench 手册页在位）；内部构建/测试包含内部过程材料，**不直接对外交付**，对外分发包由 `node scripts/package-release-04-external.js` 按 `docs/README.md` 对外清单产出（不含 `tests*`、`prototypes/`、`docs/0.2/`、`docs/archive/`、`docs/trial/`，含 `LICENSE`/`NOTICE`）；0.4 示例 `examples-v0.4/`、L2 标准库 `lib/`、Rider 插件 0.4.0 与 CLI `prove` 文本证明树已提供；0.2 / 0.3 既有物料保持原样未改（0.3 内部发布：发布包 `scripts/package-release-03.js` 身份与命令不变，重建内容随当前仓库增长，历史证据为时点记录） |
| 运行环境 | Node.js 22 LTS 及以上；零第三方依赖、无根 `package.json` / `node_modules`、CommonJS；测试为自建零依赖 runner |
| 实测平台 | Windows 10；Linux / macOS 未实测（LIM-12） |

> **2027-01-01 后续口径（[ADR-0029](adr/0029-product-delivery-decisions.md) / [VERSIONING §14](VERSIONING.md)）**：本文件记录的 2026-12-31「0.4 内部发布」为历史时点事实，正文不改写。自 2027-01-01 起：① 默认语言版本已切到 **0.4**（即上文「默认仍为 0.1」的历史表述以本注记为准；0.1 需显式 `--lang 0.1` 回退）；② Workbench 边界确定为「结构编辑写入 `.chalk` 源文件、数据写入只走 `COMMAND`」；③ 项目方决定**四件交付物（语言规范、解释器、Rider 插件、类 Navicat 可视化工具）以 0.4 为基线对外发行**，对外发行是新的里程碑，需完成 `NEXT-STEPS.md`「产品交付计划」的对外交付清单后才可对外宣称「已对外发行」（BL-40 外部评审签字仍未执行，对外材料须如实标注）。在对外交付清单完成前，外部材料写「0.4（内部发布，对外发行准备中）」。

> **2027-01-01 阶段 1 收口补记（P2-1）**：`table --filter '<json>'` 的 JSON 形状已写入 CLI `--help` 与 [HOST-API-V1.md §4.3](HOST-API-V1.md)：叶子 `{"column":"owner","op":"=","value":2}`（`op ∈ = <> < <= > >= IN`），组合 `{"and":[…,…]}` / `{"or":[…,…]}`；叶子缺 `column` / `op` / `value` 报 `E_ARG_TYPE` 并点名字段（不再落成「未知列: undefined」），未知列仍报 `未知列: <列名>`。

> **2027-01-01 第二轮审计整改（P0-1…P2-3，基线封存见 `NEXT-STEPS.md` 与 [ADR-0032](adr/0032-license-and-round2-delivery-decisions.md)）**：① MCP 2026-07-28 合规（MRTR 对象映射、`ttlMs`/`cacheScope`、删除 `ping`、`isError:true`，ADR-0031）；② 默认语言版本文档口径统一为 0.4（0.1 显式回退）；③ 发布包边界拆分：内部构建包补 `tests-p2` 与 15 步冒烟、MANIFEST 增 `gitRevisionFull`/`dirty`/`sourceDigest`，对外分发包由 `scripts/package-release-04-external.js` 按对外清单产出；④ `LICENSE`（MIT）与 `NOTICE` 补齐；⑤ Rider 插件 0.4.0 **移除** 0.2 时期 `annotations.json` 规则标注 sidecar 模型（JUnit 20/20：`SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8）；⑥ Workbench 0.4.0 增结构编辑写回 `.chalk`（`/api/source*`，写模式 + `confirm:true` + 语言层校验，`tests/workbench/structure-edit.js` 7/7）；⑦ G3 五类游戏在 0.4 下复核（`examples-v0.4/five-games/`，`tests-v0.4` T-62 5/5）。

> **2027-01-01 阶段 1 收口补记（P2-3…P2-6）**：① 重复取值旗标报 `E_ARG_TYPE`（`重复旗标: --viewer`），布尔开关（`--json --json`）可重复；② `--request-id` 幂等作用域 = 同一实例 `(workspaceId, instanceId, requestId)`：同实例幂等，经 `--save-in` / `save.load` 换实例后同 requestId 不命中幂等、正常执行（规范 §A.5 S-09-05 第 7 条；`L4-E7` 期望同步修正）；③ `--visibility` 缺 `--viewer` 与取值旗标缺值改报 `E_ARG_MISSING`，预检顺序 未知旗标 → 重复旗标 → 必填缺失 → 值类型；④ `--viewer` 解析规则入 CLI `--help` 与 [HOST-API-V1.md §3.5/§3.6](HOST-API-V1.md)：`1` 数字、`alice` 字符串、`'"1"'` 字符串 `"1"`、`true` 布尔、`'*'` 裁判、`1e999` → `E_ARG_TYPE`、`NaN` 按字符串。

## 1. 0.4 做了什么

0.4 是 R5-2（可见性 H2，RM-55）、DEC-12 补落（S-10）、RM-61 补齐（S-11/S-12/S-13）与 R6 其余（RM-62/63/64/65：S-14/S-15/S-16、工具链与第六样本）的语言版本承载：在 0.3 冻结面上新增**八类**语言语义——**表级语言可见性谓词（S-09，R5-2）**、**模板生成枚举值源名可见（S-10，DEC-12）**、**模板命名空间与限定名（S-11，DEC-25）**、**目标宏 `MACRO`（S-12，DEC-26）**、**编译期 `IF` / `FOR`（S-13，DEC-27）**、**规则体析取 `OR`（S-14，DEC-28）**、**受限批量写 E1（S-15，DEC-28）**、**L2 标准库约定（S-16，DEC-29）**，0.4 ⊇ 0.3。H1（R5-1，宿主层读时过滤）保持不变，二者可叠加（AND）。规范于 R5-2 收口、R6 补齐元编程与生态（RM-61 补齐 + RM-62…65），随后补齐 0.4 发布包与发布说明（本文件），完成 **0.4 内部发布**。

**语言表面（0 新错误码、0 新 Host API 方法、0 新信封字段；保留字仍为 `IF` / `ELSE` / `VIEWER`，`MACRO` / `FOR` 为上下文关键字不进保留字表）**

- **S-09-01 表体 `VISIBLE WHEN`**（规范卷 A §A.2）：静态表与存档表表体可写至多一处 `VISIBLE WHEN <Bool 谓词>`；重复 → `E_SEM_DUPLICATE`；`TEMPLATE` 体内 → `E_PARSE_UNEXPECTED`；0.1 / 0.2 / 0.3 仍拒绝（`E_PARSE_EXPECTED`，提示需要 0.4）；`VISIBLE` 非关键字，未紧跟 `WHEN` 时仍可作列名。
- **S-09-02 保留字 `VIEWER`**（§A.2）：0.4 保留字为 `IF` / `ELSE` / `VIEWER`；`VIEWER` 为谓词内的请求者标量（AST `Actor`），在 0.1–0.3 中仍是普通标识符；谓词外使用 `VIEWER` → `E_SEM_UNDEFINED`。
- **S-09-03 谓词语义与校验**（§A.3）：行级 Bool 表达式，裸列名绑定本表列；`Actor` 与任意标量（`Int`/`Float`/`String`/`Bool`）可比较，运行时严格相等（不同型即不等）；表限定列/未知列/模板参数 → `E_SEM_UNDEFINED`；子查询 → `E_SEM_SUBQUERY`；非 Bool → `E_TYPE_MISMATCH`；`RANDOM` → `E_RANDOM_POSITION`。
- **S-09-04 actor 模式 vs 系统模式**（§A.4）：仅 `phase:'query'` 的读路径按 actor 过滤（`table.read` / `query.run` / `analyze.prove` 及视图/规则/JOIN/聚合/`COUNT(*)`）；写（`command.dryRun`/`execute`）、约束检查、`save.save`、`save.load` 运行时、`save.replay`、`save.verify` 完整性判定为系统模式（全量，不裁剪）；裁判视角 `"*"` 跳过谓词与策略。
- **S-09-05 宿主门槛与三端**（§A.5）：宿主策略或模型含 `VISIBLE WHEN` 时，7 个受约束读出口缺 `viewer` → `E_ARG_MISSING`；与 H1 取 AND；0.4 无策略/无谓词时 `viewer` 可单独作 actor；CLI `--lang <0.1|0.2|0.3|0.4>`（0.4 可仅 `--viewer`）、MCP `CHALK_LANG=0.4` + 可仅 `CHALK_VIEWER`、Workbench `lang`/`--lang` + 可仅 `viewer`；`objects.describe` 对含谓词表附 `visibleWhen` 文本（无行数据）。**2027-01-01 修订（P0-1/P0-2，§A.5 第 6 条）**：`--visibility` / `CHALK_VISIBILITY` / Workbench `--visibility` 策略文件须位于装载根内并按模型路径同口径做词法 + `realpath` 校验（越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE`，不回显文件内容）；策略 `tables` 指向未知表名/列、视图或规则一律 `E_ARG_TYPE` fail-closed（取代旧「未知表名忽略」口径）。
- **S-09-06 版本与存档**（§A.6）：新增 edition `0.4`（`languageVersion: "0.4"`；`is02()/is03()` 含 0.4、新增 `is04()`）；0.4 写档 `"0.4"`；读旧档沿用 J1（`E_SAVE_FORMAT`）；存档始终全量；默认语言版本自 2027-01-01 起为 0.4（0.1 为冻结基线需显式 `--lang 0.1` 回退）。
- **S-10 模板生成枚举值源名可见（DEC-12，§A.10；2026-12-31 补落）**：0.4 下模板展开生成 `ENUM $e { ... }` 时，**枚举类型名**仍按 TPL-08 卫生改名（`Mode__Gen_1`），**枚举值不参与卫生改名**、保留源名（`On`/`Off`）；模板体内枚举字面量同样不改名；内容包写 `@On`/`@Off`，查询与规则结果返回 `"On"`/`"Off"`。**0.1–0.3 保持旧行为**（枚举值随模板卫生改名、内容包须写 `@On__Gen_1`），冻结不改。枚举值全局唯一（TYP-06）：0.4 下同名源值（同模板多次 APPLY 或调用方同名）→ 既有 `E_SEM_DUPLICATE`；不提供内部唯一后缀映射。**0 新关键字 / 0 新错误码 / 0 新 Host 方法 / 信封 13 字段不变。**
- **S-11 模板命名空间与限定名（DEC-25，§A.11；RM-61 LIM-05）**：0.4 起每个模块拥有独立模板命名空间（跨模块同名模板允许；同模块重名仍 `E_SEM_DUPLICATE`）；`IMPORT "..." AS alias` 绑定别名（同模块别名重复 `E_SEM_DUPLICATE`），`APPLY alias.Tpl(...)` 限定引用（目标须导出；0.1–0.3 写限定名 → `E_PARSE_EXPECTED` 含版本提示）；非限定引用先本模块命名空间、再全图唯一已导出模板（多模块导出同名 → `E_SEM_DUPLICATE` 提示改用 `别名.模板名`；未导出 / 无模板 → `E_TEMPLATE_UNDEFINED`）；嵌套 `APPLY` 按书写模板所属模块解析；循环判定按 `ownerRel::name`。**0.1–0.3 保持全图唯一与非限定旧行为。**
- **S-12 目标宏 `MACRO`（DEC-26，§A.12；RM-61）**：顶层上下文关键字 `MACRO Name($p, ...) = { 目标, ... };`（不在保留字表；0.1–0.3 不识别、顶层按标识符报 `E_PARSE_UNEXPECTED`）；模块内局部、不导出、不进顶层命名空间；`RULE` 体 / `CONSTRAINT` 体 / `OPERATION` `REQUIRES` 体内 `Name(项, ...)` 装载期结构化替换展开（可嵌套；不得取反 → `E_TEMPLATE_ARG`）；有界：宏体 ≤ 200 目标、展开链深度 ≤ 16、单声明展开生成目标总数 ≤ 2000、循环 `E_TEMPLATE_CYCLE`、实参个数 `E_TEMPLATE_ARITY`、宏/形参/顶层重名 `E_SEM_DUPLICATE`。**0 新错误码。**
- **S-13 编译期 `IF` / `FOR`（DEC-27，§A.13；RM-61）**：模板体内 `IF <静态条件> { 语句* } [ELSE { 语句* }]`（`IF`/`ELSE` 为既有保留字；静态条件只看字面量实参与字面量：算术/比较/枚举 `=`/`<>`/逻辑/一元负号，结果须 Bool；0.2/0.3 仍 `E_PARSE_UNEXPECTED 模板体不支持的语句 IF`、0.1 `IF` 非关键字）与 `FOR $x IN { 项, ... } { 语句* }`（上下文关键字 `FOR`，后跟 `$x` 才识别；项数 ≤ 64；每迭代独立卫生改名 `<名>__<模板名>_<序号>`；0.1–0.3 模板体报 `ident "FOR"`）；有界：嵌套 ≤ 16（`E_TEMPLATE_DEPTH`）、模板体语句总数递归计分支 ≤ 200、生成声明 ≤ 2000（`E_TEMPLATE_LIMIT`）；非字面量实参 / 非布尔 / 除零 / 标识符条件 `E_TEMPLATE_ARG`。**0 新错误码 / 0 新保留字。**
- **S-14 规则体析取 `OR`（DEC-28，§A.14；RM-63）**：0.4 `RULE` 体内目标之间可写 `OR` 作析取分隔（`OR` 最低优先级，合取 `,` 高于 `OR`；可与 `IF` / `ELSE` 条件糖任意组合；`CONSTRAINT` / `OPERATION REQUIRES` 体不做）；装载期按 DNF 脱糖为**同名多条规则**（并集语义、SCC 最小不动点、证明节点与手写同名多规则一致）；**0.1 / 0.2 / 0.3 规则体目标间 `OR` 仍 `E_PARSE_UNEXPECTED`**（`期望表达式，实际 'OR'`）；0.4 开头 / 结尾悬空 `OR` → `E_PARSE_EXPECTED`（`OR 之前需要目标` / `OR 之后需要目标`）；`OR` 为既有关键字（**0 新关键字 / 0 新错误码**）。
- **S-15 受限批量写 E1（DEC-28，§A.15；RM-63）**：0.4 下操作 `EFFECTS` 非空且**全部**为 `add` / `del`（无 `set`）时，`REQUIRES` 多解**逐解执行**——对同一草稿依次叠加各解的 `WHERE` 绑定与 `EFFECTS`，整批**一次提交**（单次 `revision` 推进、**一条 diff**、同一 `requestId` 幂等）；批内任一效果失败（`E_EFFECT_KEY_EXISTS` / `E_EFFECT_CONFLICT` / `E_INVARIANT` 等）→ **整批回滚**；**含 `set`** 的操作仍要求 `REQUIRES` 唯一绑定（`E_AMBIGUOUS_BINDING`）；**0.1–0.3 保持唯一绑定守卫**；`dryRun` 仍报首解 `available` 与首解 `bindings` 摘要；**0 新错误码 / 0 新关键字 / 0 新 Host 方法**。聚合（P-02-10）与排序连续段（P-02-12）经复核**关闭不做**（保持 F3 两段式与视图 + 辅助规则写法，DEC-28）。
- **S-16 L2 标准库约定（DEC-29，§A.16；RM-62）**：仓库根 `lib/<topic>.chalk` 按主题一模块（`MODULE <topic>` + `EXPORT` + `TEMPLATE`，只导出模板生成器、不声明表数据/运行时对象）；显式 `IMPORT "…/lib/<topic>.chalk" AS <alias>;` + 0.4 限定 `APPLY <alias>.<Tpl>(...)`；**不自动装载**、不引入核心原语 / 关键字 / 错误码 / Host 方法；**vendored**（复制进项目随模型走）；首批四主题 [lib/geo.chalk](../lib/geo.chalk)（走法偏移表 + 历史日志）、[lib/grid.chalk](../lib/grid.chalk)（网格格子 + 邻接规则）、[lib/stage.chalk](../lib/stage.chalk)（阶段机状态表）、[lib/resources.chalk](../lib/resources.chalk)（资源表 + 资源规则 + 结算操作/命令），约定见 [lib/README.md](../lib/README.md)；`scripts/package-release-03.js` 白名单纳入 `lib` 与 `examples-v0.4`。

**实现与改动面**

- 语言层 7 文件：`src/core/lang.js`（0.4 edition、`is04`）、`src/core/ast.js`（`TableDecl.visibleWhen`、`Actor`）、`src/core/parser.js`（`VISIBLE WHEN` 子句、`VIEWER`）、`src/sema/analyzer.js`（`checkVisibilityPredicate`、`Actor` 可比较、谓词类型校验）、`src/interp/eval.js`（`actor` 上下文、`readRelation` 谓词过滤、`filterVisibleRows`）、`src/runtime/runtime.js`（`actor` 仅 query 相位透传、`readTable` 统一走 `readRelation`、`exprText`）、`src/interp/prove.js`（`actor` 透传）。
- DEC-12 补落（S-10）：`src/sema/template.js` 的 `collectTemplateDeclaredNames` / `cloneDecl(EnumDecl)` / `cloneLit(EnumLit)` 按 `is04()` 门控（仅 0.4 保留枚举值源名；0.1–0.3 旧行为不变）；analyzer/eval/persist/host 零改动；新增 `tests-v0.4/`（T-54-01…04 = 4/4）。
- RM-61 补齐（S-11/S-12/S-13，DEC-25/26/27）：`src/core/ast.js`（`QualifiedName`、`MacroDecl`）、`src/core/parser.js`（限定模板名；顶层上下文关键字 `MACRO` + `inMacro` 参数上下文；模板体 `IF`/`FOR` 与 `parseCompileIf`/`parseCompileFor`）、`src/sema/modules.js`（`imp.resolvedRel`）、`src/sema/template.js`（按模块模板命名空间 `tplByOwner` / `aliasMap` / `exportedByName`、`legacyFind` / `resolveUnqualified` / `resolveQualified`、`tplKey` 与 `env.ownerMod`、静态条件 `staticVal`/`staticCond`、`expandTemplateItems`、`MAX_FOR_ITEMS`）、新增 `src/sema/macro.js`（`expandMacros`：按模块宏表、重名与顶层重名校验、结构化替换、循环/深度/元数/总数上限）、`src/core/loader.js`（模板展开后调用宏展开）；analyzer/eval/runtime/persist/host 零改动。
- 宿主/三端 4 文件：`src/host/api.js`（`actorSurface`、`modelHasVisibility`、`_resolveViewer`、`_readView` actor、`_visibleCounts` 叠加谓词、`objects.describe` `visibleWhen`、`analyze.prove` actor）、`src/cli.js`（`--lang` 0.4、0.4 可单 `--viewer`；R6 新增 `prove` 文本证明树 `printProve` / `printProofTree` / `proofNodeLine`）、`src/mcp/server.js`（`CHALK_LANG`、0.4 可单 `CHALK_VIEWER`）、`workbench/server.js`（`lang`/`--lang`、0.4 可单 `viewer`）。
- R6 其余（RM-62/63/64/65，DEC-28/29/30）：S-14 `src/core/parser.js`（`parseRuleGoalBlock` 目标间 `OR` 临时 `OrGoal` 标记、`expandRuleBranches` 的 `containsOrMarker` / `expandDnf` / `dnfSequence` / `ifAlternatives` DNF 脱糖）；S-15 `src/runtime/runtime.js`（`_checkRequires` 的 `batchAllowed` + `solutions` 返回、`_executeResolved` 逐解 `WHERE` + `_applyEffects` 叠加到同一 `draft`）；S-16 `lib/geo.chalk` / `lib/grid.chalk` / `lib/stage.chalk` / `lib/resources.chalk` + `lib/README.md`（纯库文件、核心零改动）；RM-64 插件 `plugins/rider-chalk` 升 0.4.0（`ChalkTokenTypes.kt` 加 `VIEWER`、`ChalkCompletionContributor.kt` 加 `MACRO`/`IF`/`FOR`、`ChalkParser.kt` 补 0.3 字段块实参/形参 + 0.4 表体 `VISIBLE WHEN`、限定模板名、顶层 `MACRO`、模板体编译期 `IF`/`FOR`、`Syntax040Test.kt` 8 用例，JUnit 30/30（2026-12-31 时点；2027-01-01 整改移除 sidecar 后为 20/20））+ CLI `prove` 树；RM-65 `examples-v0.4/minesweeper`（第六游戏样本：lib/grid + lib/geo + 字段块 + `MACRO` + 枚举源名 + 限定 APPLY，5 命令）、`examples-v0.4/tictactoe`（0.4 迁移：规则体 `OR` + `MACRO`）、`examples-v0.3/tictactoe`（0.3 字段块游戏样本）；新增 `tests-v0.4/` T-58-01…04 + T-59-01…03 + T-60-01…05（0.4 套件 **29/29**）；`scripts/package-release-03.js` 白名单含 `lib` / `examples-v0.4`；analyzer/eval/prove 的语义零改动（S-14 为解析期脱糖）。
- 新增夹具 `tests-r5/fixtures/visibility/hidden04.chalk`（0.4 样本）与正式套件 `tests-r5/t52-visibility-lang.js`（T-52-01…12）；`tests-r5/lib/harness.js` 复制 `hidden04.chalk`；`tests-r5/run.js` 加载 T-52；`tests-v0.3/t40-fieldblock.js` / `t41-release.js` 同步 0.4 edition 列表与 CLI 文案断言。
- 规范与文档：`docs/spec/CHALK-SPEC-v0.4.md`、本文件、`docs/0.2/17-R5-VISIBILITY-LANG.md`、`docs/adr/0028-r5-visibility-lang-predicate.md`、`docs/HOST-API-V1.md` §3.6、`docs/MCP-INTEGRATION.md`、`docs/WORKBENCH-MANUAL.md`、`docs/0.2/10-ROADMAP.md`（RM-55）、`docs/0.2/11-DECISIONS.md`（DEC-24）、`README.md` / `docs/README.md` / `docs/0.2/README.md` / `docs/CHALK-0.2-GOALS.md` / `docs/VERSIONING.md`、`docs/0.2/data/r5/`（`rm55-*`）。

**交付物**

| 交付 | 位置 | 状态 |
|---|---|---|
| 0.4 单文件规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（卷 A S-09 + S-10 + S-11 + S-12 + S-13 + S-14 + S-15 + S-16 + A.17 MCP 合规与 A.17-07 legacy 适配层 + 卷 B v0.3 全文逐字内嵌） | 内部收口（2026-12-31）；S-10 补落；S-11/S-12/S-13 RM-61 补齐；S-14/S-15/S-16 R6 其余（RM-62/63） |
| 0.4 版本说明 | 本文件 | 内部发布（内部版本，未对外发布） |
| 0.4 发布包 | `node scripts/package-release-04.js` → `dist/chalk-0.4.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest` + `gitRevisionFull` + `dirty` + `sourceDigest` + `languageVersions` + `layout` + `verify`）+ `dist/chalk-0.4.0.zip`（条目 = 文件数 + MANIFEST）；`dist/` 不入库、可复建 | 内部构建/测试包（含 `tests-p2`，冒烟 15 步）；对外交付用 `scripts/package-release-04-external.js` |
| 设计书 / ADR | [17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md) · [ADR-0028](adr/0028-r5-visibility-lang-predicate.md)（Accepted）；S-11/S-12/S-13 见 [11 DEC-25/26/27](0.2/11-DECISIONS.md)；S-14/S-15/S-16 与工具链/样本见 DEC-28/29/30；MCP 2026-07-28 合规 [ADR-0031](adr/0031-mcp-2026-07-28-conformance-round2.md)、legacy `initialize` 适配层 [ADR-0033](adr/0033-mcp-legacy-initialize-adapter.md)（opt-in `--legacy-init`） | 已落盘 |
| 测试套件 | `tests-r5/`：T-51（15）+ T-52（12）+ T-53（7）→ **34/34**；`tests-v0.4/`：T-54（4）+ T-55（5）+ T-56（4）+ T-57（4）+ T-58（4）+ T-59（3）+ T-60（5）= 核心 **29/29**，加 T-61（9，发布包与发布校验，含对外包边界）+ T-62（5，G3 五类游戏 0.4 复核）→ **43/43**（2026-12-31 时点为 37/37，2027-01-01 整改后 43/43），加 T-63（10，MCP legacy `initialize` 适配层，ADR-0033）→ **53/53**（10 套件，2027-01-01 S3-4 后），加 T-64（5，0.4 示例集并入 `examples-v0.4/`：gomoku / blackjack / workshop / darkhand）→ **58/58**（11 套件） | 独立于 0.1/0.2/0.3 |
| L2 标准库 | [lib/README.md](../lib/README.md)：`lib/geo.chalk`、`lib/grid.chalk`、`lib/stage.chalk`、`lib/resources.chalk` | 已落盘（RM-62） |
| 0.4 示例 | [examples-v0.4/README.md](../examples-v0.4/README.md)：`minesweeper/`（第六游戏样本）、`tictactoe/`（0.4 迁移）、`five-games/`（G3 五类游戏复核）、`gomoku/` / `blackjack/` / `workshop/` / `darkhand/`（0.4 示例集，带完整注释）；[examples-v0.3/tictactoe/](../examples-v0.3/tictactoe/system.chalk)（0.3 字段块样本） | 已落盘（RM-65 / T-64） |
| 工具链 | Rider / IDEA 插件 `plugins/rider-chalk` **0.4.0**（0.3 字段块 + 0.4 `VISIBLE WHEN`/`VIEWER`/限定模板名/`MACRO`/编译期 `IF`/`FOR`；JUnit 20/20：`SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8；0.2 sidecar 模型已移除）；CLI `prove` 文本证明树；Workbench 0.4.0（结构编辑写 `.chalk`，`/api/source*`） | 已落盘（RM-64；2027-01-01 整改） |
| 证据 | [data/r5/README.md](0.2/data/r5/README.md)：`rm55-summary.json`、`rm55-suite.txt`（以及 R5-1 `rm51-*`）；R6 证据 = `tests-v0.4/run.js` 29/29 + 插件 JUnit 30/30（2026-12-31 时点；2027-01-01 整改移除 sidecar 后为 20/20，`plugins/rider-chalk` 测试）；**0.4 发布证据** [data/release-0.4/README.md](0.2/data/release-0.4/README.md)（`rel04-summary.json`、`rel04-pack.txt`、`rel04-v04-suite.txt`、`rel04-self-in-package.txt`、`rel04-landing-map.md`）；**2027-01-01 整改证据** [data/round2-fix/README.md](0.2/data/round2-fix/README.md) | 已落盘 |
| R5 后续 / R6 | R5-3/RM-52 J3 离线重标工具已实现（`scripts/save-relabel.js`，T-53 7/7；见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)）；RM-53 不立项 / RM-54 已由 DEC 关闭；Gate R5 达成；**R6 六项（RM-61 补齐 + RM-62/63/64/65）全部关闭** | 已落盘 |

**未纳入 0.4**（见规范卷 A §A.8）：写路径/约束/存档/重放的视角裁剪；跨表谓词、子查询、`RANDOM`、表限定列名、`TEMPLATE` 体内表体谓词；条件效果；**含 `set` 的批量写**（E1 只允许全 `add`/`del` 的操作逐解执行）、规则内聚合（P-02-10，DEC-28 关闭）、排序连续段（P-02-12，DEC-28 关闭）；J2 双版本并存（DEC-16）；跨模块宏导出 / 宏模板化、编译期 `IF`/`FOR` 读取运行时数据、无界或递归展开。**J3 离线重标工具已于 R5-3/RM-52 实现**（`scripts/save-relabel.js`，见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)），不属于 0.4 规范本身。**R6 其余任务（RM-62 标准库、RM-63 表达缺口、RM-64 工具链、RM-65 第 6 样本）已在 2026-12-31 落地 / 关闭**（RM-61 补齐见 `a06fb55`）；**0.4 发布包与发布校验（`scripts/package-release-04.js`、`tests-v0.4/t61-package04.js` T-61-01…08）已随 0.4 内部发布补齐**。

## 2. 快速开始

```bash
# 1) 0.4 套件（S-09 可见性 / S-10 枚举值源名 / S-11 命名空间 / S-12 宏 / S-13 编译期 IF·FOR / S-14 规则体 OR / S-15 受限批量写 / S-16 标准库 / RM-64·65 工具链与样本 / T-61 发布包与发布校验）—— 期望 v0.4 SUITE suites=8 total=37 passed=37 failed=0
node tests-v0.4/run.js

# 1b) R5 套件（宿主层可见性 H1 + 语言可见性 H2 + J3 离线重标）—— 期望 r5 SUITE suites=3 total=34 passed=34 failed=0
node tests-r5/run.js

# 2) 0.3 套件（0.3 内部发布）—— 期望 26/26
node tests-v0.3/run.js

# 3) 0.2 套件（0.2 冻结面）—— 期望 78/78
node tests-v0.2/run.js

# 4) 0.1 全量回归（0.1 冻结面 20 项口径不变）—— 期望 20/20
node scripts/run-all.js --with-verify

# 5) 用 0.4 语言版本读 0.4 样本（默认语言版本 0.4；0.1 需显式 --lang 0.1）
node src/cli.js table --lang 0.4 --viewer 1 --system tests-r5/fixtures/visibility/hidden04.chalk --content tests-r5/fixtures/visibility/content.chalkc --name Hand --json
CHALK_LANG=0.4 CHALK_VIEWER=1 CHALK_ROOT=tests-r5/fixtures/visibility node src/mcp/server.js

# 5b) 0.4 示例（第六游戏样本 minesweeper / 0.4 tictactoe）与 0.3 字段块示例
node src/cli.js validate --lang 0.4 --system examples-v0.4/minesweeper/system.chalk --content examples-v0.4/minesweeper/content.chalkc --json
node src/cli.js validate --lang 0.4 --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc --json
node src/cli.js validate --lang 0.3 --system examples-v0.3/tictactoe/system.chalk --content examples-v0.3/tictactoe/content.chalkc --json
node src/cli.js query --lang 0.4 --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc --query "SELECT * FROM Win" --json
# 0.4 示例集（五子棋 / 21 点 / 工坊经营 / 暗牌对决；完整命令见 examples-v0.4/README.md）
node src/cli.js validate --lang 0.4 --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc --json

# 5c) CLI prove 文本证明树（RM-64；--json 仍 13 字段信封）
node src/cli.js prove --lang 0.4 --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc --relation Win --tuple '["X"]'

# 6) 生成 0.4 内部构建/测试包（dist/chalk-0.4.0/ + dist/chalk-0.4.0.zip；含 MANIFEST；自包含 docs 全量 + tests-r5 + tests-v0.4 + tests-p2 + prototypes + lib + examples-v0.4 + 手册页；在 zip 解压副本上冒烟 15 步）
node scripts/package-release-04.js
#    解压后独立自验（把 dist/chalk-0.4.0.zip 解压到任意目录后在该目录执行；期望全绿）：
#    node tests-v0.4/run.js；node tests-v0.3/run.js（26/26）；node tests-v0.2/run.js（78/78）；node tests-r5/run.js（34/34）；node tests-p2/run.js（6/6）
#    node scripts/run-all.js --with-verify（20/20）；node scripts/check-doc-links.js（0 断链）
# 6b) 生成 0.4 对外分发包（按 docs/README.md 对外清单；不含 tests*/prototypes/docs.0.2/docs.archive/docs.trial；含 LICENSE/NOTICE）
node scripts/package-release-04-external.js

# 7) 文档门禁
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
```

0.4 规范要点速查：[spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 卷 A（A.1 范围与变更摘要 / A.2 语法 / A.3 语义与校验 / A.4 actor 与系统模式 / A.5 宿主门槛与三端 / A.6 版本与存档 / A.7 测试互查 / A.8 未纳入项 / A.9 变更记录 / A.10 S-10 枚举值源名 / A.11 S-11 模板命名空间与限定名 / A.12 S-12 目标宏 `MACRO` / A.13 S-13 编译期 `IF`/`FOR` / A.14 S-14 规则体析取 `OR` / A.15 S-15 受限批量写 E1 / A.16 S-16 L2 标准库约定）。

## 3. 0.3 → 0.4 启用与迁移

### 3.1 启用 0.4

| 入口 | 0.1（冻结基线，需显式） | 0.4（自 2027-01-01 默认） |
|---|---|---|
| CLI | `node src/cli.js ...` | `node src/cli.js --lang 0.4 ...`（或 `CHALK_LANG=0.4`）；0.4 下可仅 `--viewer <v>` |
| 环境变量 | 不设 / `CHALK_LANG=0.1` | `CHALK_LANG=0.4`（MCP 同时用 `CHALK_VIEWER` 固定 actor） |
| Host API | `createHost(...)` | `createHost({ lang: '0.4' })`；可配 `viewer`（0.4 单给）与 `visibility` |

默认语言版本自 2027-01-01 起为 0.4（0.1 冻结基线需显式 `--lang 0.1` 回退）；0.4 是 0.3 的超集，0.3 写法（字段块实参）与 0.2 写法（`IF/ELSE`、`MAX/MIN/CLAMP`）在 0.4 下同样有效；同一 `VISIBLE WHEN` 写法在 0.1 / 0.2 / 0.3 下被拒（`E_PARSE_EXPECTED`），必须显式选择 0.4。

### 3.2 用法：把可见性写进模型（0.4）或留在宿主（0.1–0.4 均可）

```chalk
# 0.4 写法：表自带可见性谓词（读路径按 VIEWER 过滤；写/存档全量）
TABLE Deck {
    slot Int PRIMARY KEY
    card Int
    holder Int
    VISIBLE WHEN holder = VIEWER OR holder = 0
}
SAVE TABLE Hand {
    owner Int
    card  Int
    KEY (owner, card)
    VISIBLE WHEN owner = VIEWER
}
```

- 读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe` 与 `save.inspect/verify/load` 的计数）接受 `viewer`（CLI `--viewer`、MCP `CHALK_VIEWER`、Workbench `viewer`）；`"*"` 为裁判视角（全见）。
- 与 H1 宿主策略同时存在时取交集（AND）；存档/重放/写路径永久全量。
- 未提供 `viewer` 时含谓词模型的受约束读出口报 `E_ARG_MISSING`；写命令/存档不受影响。

### 3.3 存档、内容包与工具

- **0.4 存档**：0.4 引擎新写档 `languageVersion: "0.4"`；读 0.3 及更早档 → `E_SAVE_FORMAT`（J1）；离线重标工具已实现（R5-3/RM-52：`node scripts/save-relabel.js`，仅语义未变升档 0.2→0.3/0.4、0.3→0.4，见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)）。存档始终全量，不记录策略/视角/谓词。
- **内容包**：`.chalkc` 无版本字段，原样可用。
- **工具**：Rider / IDEA 插件已升 **0.4.0**（R6/RM-64）：解析 / 高亮 / 补全 / 容错覆盖 0.3 字段块实参与 `$fields` 形参、0.4 表体 `VISIBLE WHEN` / `VIEWER`、限定模板名 `别名.模板名`、顶层上下文宏 `MACRO`、模板体编译期 `IF`/`FOR`（JUnit 20/20：`SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8；0.2 sidecar 模型已移除）；CLI `prove` 文本输出直接打印证明树（`proven: true|false` 摘要行 + `rule` / `fact` 树形节点与来源；`--json` 仍为 13 字段信封）。编辑器语义校验仍以 CLI / Host 核心为准。

### 3.4 0.4 写法速览：`OR` / `MACRO` / `lib`

```chalk
// 0.4：规则体析取 OR（DNF 脱糖为同名多条规则）+ MACRO + L2 标准库限定 APPLY
MODULE app
IMPORT "../../lib/grid.chalk" AS grid;
APPLY grid.CellTemplate(Cell, { state CellState, mine Bool });
APPLY grid.AdjacentTemplate(Near, Occupied, 1, 0);
APPLY grid.AdjacentTemplate(Near, Occupied, -1, 0);
MACRO InBoard($x, $y) = { $x >= 0, $x < 5, $y >= 0, $y < 5 };
RULE Win(m) {
  Cell(0, 0, m), Cell(1, 0, m), Cell(2, 0, m)
  OR Cell(0, 1, m), Cell(1, 1, m), Cell(2, 1, m)
  OR Cell(0, 0, m), Cell(0, 1, m), Cell(0, 2, m)
}
```

- `OR` 仅在 0.4 的 `RULE` 体内可用（0.1–0.3 仍 `E_PARSE_UNEXPECTED 期望表达式，实际 'OR'`；`CONSTRAINT` / `OPERATION REQUIRES` 体不做）。
- 受限批量写：操作 `EFFECTS` 全为 `add` / `del`（无 `set`）时 `REQUIRES` 多解逐解叠加为一次提交（一条 diff、幂等、整批回滚）；含 `set` 仍 `E_AMBIGUOUS_BINDING`（0.1–0.3 全保持）。
- `lib/` 四主题（`geo` / `grid` / `stage` / `resources`）经 `IMPORT ... AS alias` + 0.4 限定 `APPLY alias.Tpl(...)` 使用，不自动装载、可 vendored 复制；详见 [lib/README.md](../lib/README.md) 与 [examples-v0.4/README.md](../examples-v0.4/README.md)。

## 4. 验证与验收结论

| 验证项 | 结论 | 证据 |
|---|---|---|
| 0.4 套件 `node tests-v0.4/run.js` | **58/58**（11 套件：T-54 4 + T-55 5 + T-56 4 + T-57 4 + T-58 4 + T-59 3 + T-60 5 = 核心 29/29；T-61 发布包与发布校验 9 项；T-62 五类游戏 0.4 复核 5 项；T-63 MCP legacy `initialize` 适配层 10 项（T-63-01 默认关闭 / 02 握手与版本协商 / 03 2024-11-05 与回落 / 04 legacy 只读裁剪 / 05 2024-11-05 结果形状 / 06 写 accept / 07 decline / 08 未声明能力 / 09 超时 / 10 双代际共存）；T-64 0.4 示例集 5 项（T-64-01 五子棋 / 02 21 点 / 03 工坊经营与批量写 E1 / 04 暗牌对决与视角 / 05 不变量与记录同步）；2026-12-31 时点 37/37，整改后 43/43，S3-4 后 53/53，T-64 后 58/58） | `tests-v0.4/t54-enum-source.js`、`t55-namespace.js`、`t56-macro.js`、`t57-compilegen.js`、`t58-rm63.js`、`t59-lib.js`、`t60-r6.js`、`t61-package04.js`、`t62-five-games.js`、`t63-mcp-legacy-init.js`、`t64-examples.js` |
| 0.4 内部构建/测试包 `node scripts/package-release-04.js` | `dist/chalk-0.4.0/` + `dist/chalk-0.4.0.zip`；`PACK PASS` + `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok validate-0.4=ok execute-0.4=ok prove-0.4=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok suite-v0.4-core=ok suite-p2=ok doc-links=ok manual-html=ok`（15 步：0.1/0.2/0.3/0.4 validate + 0.3 字段块执行 + 0.4 命令提交 + 0.4 `prove` 文本树 + 0.2 边界演示 + 包内 0.2 套件 78/78 + R5 套件 34/34 + 0.3 核心套件 18/18 + 0.4 核心套件 29/29 + 阶段 1 套件 6/6 + 文档链接 0 断链 + 手册页在位） | `data/round2-fix/pack04-internal.txt`、`docs/0.2/data/release-0.4/rel04-pack.txt`（2026-12-31 时点） |
| 0.4 对外分发包 `node scripts/package-release-04-external.js` | `dist/chalk-0.4.0-external/` + `.zip`；`releaseStatus=external-package`、`deliveryStage=0.4（内部发布，对外发行准备中）`；无 `tests*`/`prototypes/`/`docs/0.2/`/`docs/archive/`/`docs/trial/`；含 `LICENSE`/`NOTICE`；冒烟 `validate-0.4-tictactoe`、`validate-0.4-tetris`、`execute-0.4-place`、`license-notice` | `data/round2-fix/pack04-external.txt`、`tests-v0.4/t61-package04.js` T-61-09 |
| T-64 0.4 示例集（gomoku / blackjack / workshop / darkhand） | T-64-01…05 全部通过：四示例 0.4 validate 汇总与 contentPack；五子棋 `Winner`/`Five` 查询、`prove Five`、`place` 提交、占位/越界 `unavailable`（`NOT Filled(x, y)` / `x < 7`）、0.3 顶层 `MACRO` → `E_PARSE_UNEXPECTED`；21 点连抽 Q/5/K（`HandTotal` 15→25、`Status` `HIT`→`BUST`）、爆牌 `NOT Bust(owner)`、`stand` `PLAYING`→`SETTLED`、0.1 `IF` → `E_PARSE_EXPECTED`；工坊 `produce`/`sell` 多表事务（金币 10→26）、`ship_all` 批量写 E1（一事务 / 一条 diff / revision 3→4）、`buy` 与原料不足 `unavailable`、`StockTotal` 汇总；暗牌 `--viewer 1`/`2` 各 3 行、`*` 4 行、缺 `--viewer` `E_ARG_MISSING` 失败关闭、摊牌前 `Higher` 为空 / 摊牌后 `[[2,1]]`、`settle` 后 `reveal` 不可用；不变量与记录同步（104 码 / 21 方法 / 保留字不变） | `tests-v0.4/t64-examples.js`、`examples-v0.4/{gomoku,blackjack,workshop,darkhand}/`、`examples-v0.4/README.md` |
| T-63 MCP legacy `initialize` 适配层（S3-4） | T-63-01…10 全部通过：默认关闭时 `initialize` `-32601`、无 `_meta` `-32602`；`--legacy-init` 握手（版本列表 2025-11-25/2025-06-18/2025-03-26/2024-11-05、未知回落 2025-11-25、重复 `-32600`）；legacy 会话免 `_meta` 且裁剪 `resultType`/`ttlMs`/`cacheScope`（2025-06-18 之前去 `structuredContent`）、`ping → {}`；写审批 `elicitation/create`（`id="srv-N"`、无 `mode`）仅 accept 执行（revision 0→1、Cell 5→6、审计 `approval_requested`+`executed`），decline/超时/未声明能力 `isError:true` `E_APPROVAL_REQUIRED`（`data.reason`）状态不变；双代际共存；0 新错误码/保留字/Host 方法 | `tests-v0.4/t63-mcp-legacy-init.js`、`tests-v0.4/lib/mcp-stdio.js`、`docs/0.2/data/mcp-legacy-init/` |
| T-61 发布包与发布校验 | T-61-01…09 全部通过：发布说明口径与链接、MANIFEST（含 `gitRevisionFull`/`dirty`/`sourceDigest`）/zip/逐文件 SHA-256/`filesDigest`/必含与排除（含 `lib/`、`examples-v0.4/`、`tests-v0.4/`、`tests-p2/`、证据）、包内 0.4 冒烟、`PACK SMOKE` 15 步实跑（含 `suite-p2` 6/6）、版本口径同步、冻结面（0.1/0.2/0.3 逐字内嵌与 104 错误码）、0.2/0.3 打包脚本身份不变、历史证据在位（非占位、与 pack 摘要一致）、对外分包（无 tests*/prototypes 等内部材料、LICENSE/NOTICE 在位、4 步冒烟） | `tests-v0.4/t61-package04.js`、`data/release-0.4/README.md`、`data/round2-fix/README.md` |
| R5 套件 `node tests-r5/run.js` | **34/34**（T-51 15 + T-52 12 + T-53 7；R5-2 时 27/27） | `data/r5/rm55-suite.txt`（T-52 阶段证据）、`data/r5/rm52-suite.txt`（T-53 阶段证据） |
| T-52 语言可见性谓词 | T-52-01…12 全部通过；0 新错误码 / 0 新 Host 方法 / 信封 13 字段 | `tests-r5/t52-visibility-lang.js`、`data/r5/rm55-summary.json` |
| T-55 模板命名空间与限定名（S-11） | T-55-01…05 全部通过：限定名正例、0.1–0.3 版本边界、错误路径、本模块优先/嵌套按书写模板模块解析、不变量与文档同步 | `tests-v0.4/t55-namespace.js` |
| T-56 目标宏 `MACRO`（S-12） | T-56-01…04 全部通过：RULE/CONSTRAINT/REQUIRES 展开与嵌套、0.1–0.3 不识别、错误与上限（200/16/2000）、不变量与文档同步 | `tests-v0.4/t56-macro.js` |
| T-57 编译期 `IF`/`FOR`（S-13） | T-57-01…04 全部通过：gen04 静态选支与 FOR 迭代、0.1–0.3 拒绝消息、错误与上限（64/16/200）、不变量与文档同步 | `tests-v0.4/t57-compilegen.js` |
| T-58 规则体析取与批量写（S-14/S-15） | T-58-01…04 全部通过：`OR` DNF 脱糖计数与查询、`IF`/`OR` 组合、0.1–0.3 `E_PARSE_UNEXPECTED` 与 0.4 悬空 `OR`、`copyAll`/`removeAll`/`moveAll` 单 diff 单提交幂等、`bumpAll` 含 `set` 仍 `E_AMBIGUOUS_BINDING`、批内键冲突整批回滚、不变量与文档同步 | `tests-v0.4/t58-rm63.js` |
| T-59 L2 标准库（S-16） | T-59-01…03 全部通过：`lib/geo.chalk` + `lib/grid.chalk` 生成表/列/复合键/四方向 `Near` 并集与查询、`lib/stage.chalk` + `lib/resources.chalk` 的 `pay` 写回 / `unavailable` / 0.3 门控、约定文档与打包白名单、不变量与文档同步 | `tests-v0.4/t59-lib.js` |
| T-60 工具链与第六样本（RM-64/65） | T-60-01…05 全部通过：CLI `prove` 文本树（`proven: true` + `rule`/`fact` 节点；不可证 `nodes: 0`；`--json` 13 字段）、`examples-v0.4/minesweeper`（0.4 validate / 查询 / 命令 / 0.3 门控）、`examples-v0.4/tictactoe`（`OR`+`MACRO`）、`examples-v0.3/tictactoe`（0.3 字段块）、插件 0.4.0 与记录同步 | `tests-v0.4/t60-r6.js` |
| Rider / IDEA 插件 JUnit | **20/20**（`SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8；`./gradlew test buildPlugin`；2026-12-31 时点为 30/30，2027-01-01 整改移除 0.2 sidecar `RuleAnnotationsTest` 10 项）；插件版本 0.4.0；产物 `%TEMP%/chalk-rider-build/distributions/chalk-rider-0.4.0.zip` | `plugins/rider-chalk/src/test/kotlin/dev/chalk/rider/Syntax040Test.kt`、`plugins/rider-chalk/README.md` |
| 0.3 套件 `node tests-v0.3/run.js` | **26/26**（T-40 12 + T-41 6 + T-42 8；R4 后续 0.3 发布包后；仅同步 0.4 列表与 CLI 文案断言） | `data/release-0.3/rel03-v03-suite.txt` |
| 0.2 套件 `node tests-v0.2/run.js` | **78/78**（0.2 冻结面不动） | 回归基线 |
| 0.1 全量 `node scripts/run-all.js --with-verify` | **20/20**（0.1 冻结面不动） | 回归基线 |
| 规范逐字内嵌 | 卷 B 块内文本 === `CHALK-SPEC-v0.3.md` 全文（逐字相等；`BEGIN`/`END SPEC-V0.3 VERBATIM` 各恰 1 处；v0.4 标题/卷 A/卷 B 标题各只出现 1 次）；T-52-12 断言 | `tests-r5/t52-visibility-lang.js` T-52-12 |
| 文档门禁 | `check-doc-links` 0 断链、`scan-no-game-terms` 0 命中 | `data/r5/README.md` |

**R5-2 / RM-55 判据**（[10-ROADMAP.md](0.2/10-ROADMAP.md) §7；**2026-12-31 时点判据**）：0.4 edition（`VISIBLE WHEN` + `VIEWER`）语法/语义/求值边界/宿主门槛/三端/版本与存档条款（S-09-01…06，卷 A）；正式套件 T-52-01…12 12/12（R5-2 时 R5 套件 27/27，R5-3 后 34/34）；既有套件 0.1 20/20、0.2 78/78、0.3 26/26 保持；0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变；判据时点默认语言版本为 0.1（自 2027-01-01 起为 0.4）、产品版本 0.3 内部发布（R4 后续发布包）；0.4 规范内部收口、未对外发布。

**RM-61 补齐判据**（[10-ROADMAP.md](0.2/10-ROADMAP.md) §8；**2026-12-31 时点判据**）：S-11（模板命名空间与限定名，DEC-25）、S-12（目标宏 `MACRO`，DEC-26）、S-13（编译期 `IF`/`FOR`，DEC-27）三组条款落于 0.4 卷 A（A.11–A.13），加 DEC-12 补落 S-10；`tests-v0.4/` T-54 4/4 + T-55 5/5 + T-56 4/4 + T-57 4/4 = **17/17**；0 新错误码（104 行）/0 新保留字（0.4 仍为 `IF` / `ELSE` / `VIEWER`，`MACRO` / `FOR` 为上下文关键字）/0 新 Host 方法（21）/信封 13 字段不变；0.1–0.3 冻结面零改动（既有套件 0.1 20/20、0.2 78/78、0.3 26/26、R5 34/34 保持）；判据时点默认语言版本为 0.1（自 2027-01-01 起为 0.4）、0.4 未对外发布。

**R6 其余判据**（[10-ROADMAP.md](0.2/10-ROADMAP.md) §8，2026-12-31）：**RM-62** = S-16 L2 标准库约定 + `lib/` 四主题（`lib/geo.chalk` / `grid.chalk` / `stage.chalk` / `resources.chalk`）+ `lib/README.md`，T-59 3/3，`examples-v0.4/minesweeper` 复用；**RM-63** = S-14 规则体析取 `OR` + S-15 受限批量写 E1（T-58 4/4），聚合（P-02-10）与排序连续段（P-02-12）复核关闭（DEC-28）；**RM-64** = Rider 插件 0.4.0（0.3/0.4 语言面，JUnit 30/30）+ CLI `prove` 文本证明树；**RM-65** = 第六游戏样本 `examples-v0.4/minesweeper` + `examples-v0.4/tictactoe` + `examples-v0.3/tictactoe`（T-60 5/5）；`tests-v0.4/` 合计 **29/29**；0 新错误码（104 行）/0 新保留字/0 新 Host 方法（21）/信封 13 字段不变；0.1–0.3 冻结面零改动（0.1 20/20、0.2 78/78、0.3 26/26、R5 34/34 保持）。

## 5. 已知限制与残余

| 项 | 说明 |
|---|---|
| 0.4 内部发布口径 | 0.4 为**内部发布**（内部版本，**未对外发布**）；0.x 期间不得称 1.0 / 正式发布 / 已发布；默认语言版本自 2027-01-01 起为 0.4（决策 D-DEL-1；0.1 需显式 `--lang 0.1` / `CHALK_LANG=0.1` / `createHost({lang:'0.1'})` 回退）；对外口径为「0.4（内部发布，对外发行准备中）」，BL-40 外部评审签字未执行 |
| 0.4 发布物料 | 内部构建/测试包与发布说明（`scripts/package-release-04.js`、`RELEASE-NOTES-v0.4.md`）：自包含（`docs` 全量 + `tests-v0.2` + `tests-v0.3` + `tests-v0.4` + `tests-r5` + `tests-p2` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页），解压后可跑 `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`tests-p2` 6/6、`run-all --with-verify` 20/20、`check-doc-links` 0 断链；**对外分发包**由 `scripts/package-release-04-external.js` 单独产出（按 `docs/README.md` 对外清单；不含 `tests*`/`prototypes/`/`docs/0.2/`/`docs/archive/`/`docs/trial/`；含 `LICENSE`/`NOTICE`）；0.4 示例（`examples-v0.4/minesweeper`、`examples-v0.4/tictactoe`、`examples-v0.4/five-games/`）、`lib/` 标准库、Rider 插件 0.4.0、Workbench 0.4.0 与 CLI `prove` 文本树已随包；0.2 / 0.3 物料保持原样未改（0.3 发布包见 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md)；旧打包脚本身份与命令不变，重建内容随仓库增长、不等于历史包） |
| 证据与旧包口径 | 0.4 证据摘要（[rel04-summary.json](0.2/data/release-0.4/rel04-summary.json) 的 `files` / `bytes` / `zipBytes` / `filesDigest`）为定稿构建的**时点值**，与 [rel04-pack.txt](0.2/data/release-0.4/rel04-pack.txt) 的 `PACK PASS` 行一致；证据文件位于包内，证据更新后重建会得到新的摘要，复建核对以包内 `MANIFEST.json` 与实际文件为准。0.2 / 0.3 旧打包脚本未改、包名与命令身份不变，但清单随当前仓库增长，重建内容不等于历史包，历史证据数字为对应时点记录 |
| 谓词范围 | 仅行级 Bool 表达式；不支持跨表引用、子查询、`RANDOM`、表限定列名、模板参数；`TEMPLATE` 体内表体不支持 `VISIBLE WHEN` |
| 语义边界 | 可见性裁剪仅作用于读路径（`phase:'query'`）；写/约束/存档/重放始终全量；读路径过滤不是密码学隔离，多视角并发服务应由部署方固定单一视角 |
| 存储与迁移 | 0.4 新写档 `languageVersion: "0.4"`；J1 拒读旧档；J3 离线重标工具已实现（R5-3/RM-52，见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)）；`save.migrate` 未纳入视角门槛 |
| 平台与工具 | 仅在 Windows 10 + Node 22 实测（LIM-12）；Rider 插件 0.4.0 按「版本并集容错」覆盖 0.1–0.4 语法（0.3 字段块、0.4 `VISIBLE WHEN`/`VIEWER`/限定模板名/`MACRO`/编译期 `IF`/`FOR`），语义校验仍以 CLI / Host 核心为准；`prove` 文本树最多 200 行（超出标记截断，游标见 `--json`） |
| MCP 客户端兼容 | 官方 2026-07-28 客户端 SDK `@modelcontextprotocol/client@2.6.0`（v2，真实 stdio）已实测 **29/29** 检查（现代三组：只读 / 写 MRTR 确认与拒绝 / 未声明 elicitation `-32021`；legacy 四组：只读 / 写 `elicitation/create` accept+decline / 未声明能力 `client_capability_missing` / 现代客户端连 `--legacy-init` 服务器仍为 `2026-07-28`；证据 [data/mcp-interop/README.md](0.2/data/mcp-interop/README.md) 与 [data/mcp-legacy-init/README.md](0.2/data/mcp-legacy-init/README.md)，记录 [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §8–§9）；**legacy `initialize` 适配层为显式 opt-in**（`--legacy-init` / `CHALK_MCP_LEGACY_INIT=1`，ADR-0033），默认仍为 2026-07-28 无状态协议（`initialize` `-32601`），桌面 AI 宿主（Claude Desktop / Cursor / VS Code 等）按 2024/2025 协议握手时需开启该开关，且**桌面宿主应用的人工实测仍未执行**（S3-5）；LIM-09 只读工具缺口不变 |
| 生成枚举值源名（S-10） | 0.4 起模板生成枚举值保留源名（DEC-12）；**0.1–0.3 仍为改名值**（0.2 已发布冻结，DEC-12 原定 R2 落地未做，0.4 补落）；0.4 下枚举值全局唯一，重复源值按既有 `E_SEM_DUPLICATE` 拒绝；不提供「源名 + 内部唯一后缀映射」 |
| 模板命名空间（S-11） | 0.4 只隔离**模板**命名空间（每个模块独立）；普通声明（表/规则/类型等）仍按 MOD-08 全局命名空间（DEC-11 不改）；限定名仅支持 `IMPORT ... AS alias` 已绑定别名，不支持链式/模块路径限定；**0.1–0.3 仍全图唯一**（跨模块同名 `E_SEM_DUPLICATE`） |
| 目标宏（S-12） | 0.4 宏为模块内局部、不导出、不进顶层命名空间；仅可在 `RULE` 体、`CONSTRAINT` 体、`OPERATION` `REQUIRES` 体内调用；**不得取反**（`NOT M(...)` → `E_TEMPLATE_ARG`）；有界（体 ≤ 200、深度 ≤ 16、单声明展开目标 ≤ 2000）；**0.1–0.3 不识别 `MACRO`**（可作普通标识符） |
| 编译期生成（S-13） | 0.4 `IF`/`FOR` 仅进行**有界静态展开**：条件只看字面量实参与字面量（不读变量/列/函数/查询/运行时）；`FOR` 项数 ≤ 64、嵌套 ≤ 16、模板体语句递归计分支 ≤ 200、生成声明 ≤ 2000；**0.1–0.3 模板体拒绝 `IF`/`FOR`**（0.1 `IF` 非关键字；`FOR` 上下文关键字仅 0.4 识别） |
| 规则体析取（S-14） | 仅 0.4 生效且仅 `RULE` 体目标间（`CONSTRAINT` / `OPERATION REQUIRES` 体不做）；装载期 DNF 脱糖为同名多条规则（证明树按展开后的规则节点呈现）；0.1–0.3 仍 `E_PARSE_UNEXPECTED` |
| 受限批量写（S-15） | 仅 0.4 生效；仅当 `EFFECTS` 非空且全为 `add`/`del`（无 `set`）时 `REQUIRES` 多解逐解叠加；含 `set` 仍 `E_AMBIGUOUS_BINDING`；多操作原子批（E2）未做；0.1–0.3 保持唯一绑定守卫 |
| L2 标准库（S-16） | `lib/<topic>.chalk` 为约定 + 模板生成器（不自动装载、不引入核心原语）；首批仅 `geo` / `grid` / `stage` / `resources` 四主题；按 vendored 复制使用，不承诺跨版本 ABI；库消费者依赖 0.4 限定名（0.1–0.3 校验按 S-11 门控报错） |
| 历史限制 | 0.1 限制见 [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) §4；0.2 见 [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md) §5；0.3 见 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md) §5；0.4 未撤销其中任何一项 |

## 6. 证据索引

| 内容 | 位置 |
|---|---|
| 0.4 单文件规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) |
| R5-2 设计书 / ADR | [0.2/17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md) · [adr/0028-r5-visibility-lang-predicate.md](adr/0028-r5-visibility-lang-predicate.md) |
| R5-1 设计书 / ADR（H1 基线） | [0.2/16-R5-VISIBILITY-HOST.md](0.2/16-R5-VISIBILITY-HOST.md) · [adr/0027-r5-visibility-host-read-filter.md](adr/0027-r5-visibility-host-read-filter.md) |
| 决策清单 DEC-01…30 | [0.2/11-DECISIONS.md](0.2/11-DECISIONS.md) |
| 路线图与 RM-55 / RM-61 / RM-62…65 | [0.2/10-ROADMAP.md](0.2/10-ROADMAP.md) |
| R5 证据索引 | [0.2/data/r5/README.md](0.2/data/r5/README.md)（`rm55-summary.json`、`rm55-suite.txt`、`rm51-*`） |
| R5 测试套件说明 | [tests-r5/README.md](../tests-r5/README.md) |
| L2 标准库 | [lib/README.md](../lib/README.md)（`geo` / `grid` / `stage` / `resources`；`lib/geo.chalk` 走法与历史日志、`lib/grid.chalk` 网格与邻接、`lib/stage.chalk` 阶段机、`lib/resources.chalk` 资源结算） |
| 0.4 示例 | [examples-v0.4/README.md](../examples-v0.4/README.md)（`minesweeper/` 第六游戏样本、`tictactoe/` 0.4 迁移、`five-games/` G3 五类游戏复核、`gomoku/` / `blackjack/` / `workshop/` / `darkhand/` 0.4 示例集）；[examples-v0.3/README.md](../examples-v0.3/README.md)（`tictactoe/` 字段块样本） |
| Rider 插件 0.4.0 | [plugins/rider-chalk/README.md](../plugins/rider-chalk/README.md)（JUnit 20/20；`Syntax040Test` 8 用例；0.2 sidecar 模型已移除） |
| HOST-API 契约 | [HOST-API-V1.md](HOST-API-V1.md) §3.5（H1）/ §3.6（H2） |
| 集成手册 | [MCP-INTEGRATION.md](MCP-INTEGRATION.md) · [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md) |
| 0.3 基线版本说明与规范 | [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md) · [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md) |
| 0.2 / 0.1 基线 | [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md) · [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) |
| 0.4 套件（S-10…S-16 / RM-61·62·63·64·65 / T-61 / T-63 / T-64） | [tests-v0.4/README.md](../tests-v0.4/README.md)（T-54-01…04、T-55-01…05、T-56-01…04、T-57-01…04、T-58-01…04、T-59-01…03、T-60-01…05、T-61-01…09、T-62-01…05、T-63-01…10、T-64-01…05 = 58/58；2026-12-31 时点 37/37，整改后 43/43，S3-4 后 53/53） |
| 2027-01-01 第二轮整改证据 | [data/round2-fix/README.md](0.2/data/round2-fix/README.md)（`pack04-internal.txt`、`pack04-external.txt`、`suites.txt`、`rider-gradle.txt`、`workbench-structure-edit.txt`） |
| MCP 官方客户端 SDK 联调（2027-01-01，阶段 3 S3-2 + S3-4） | [data/mcp-interop/README.md](0.2/data/mcp-interop/README.md)（`@modelcontextprotocol/client@2.6.0` 现代三组 + legacy 四组会话 **29/29** 检查；`interop.log`、`interop-report.json`、`sdk-install.json`；驱动 `scripts/mcp-client-interop.mjs`） |
| MCP legacy `initialize` 适配层证据（2027-01-01，阶段 3 S3-4） | [data/mcp-legacy-init/README.md](0.2/data/mcp-legacy-init/README.md)（T-63 raw 帧 10/10 `t63.txt`；SDK legacy 会话 29/29 `interop.log`/`interop-report.json`；ADR-0033） |
| 0.4 发布证据（2026-12-31） | [data/release-0.4/README.md](0.2/data/release-0.4/README.md)（`rel04-summary.json`、`rel04-pack.txt`、`rel04-v04-suite.txt`、`rel04-v03-suite.txt`、`rel04-v02-suite.txt`、`rel04-v01-full-reg.txt`、`rel04-self-in-package.txt`、`rel04-landing-map.md`） |
| 版本口径 | [VERSIONING.md](VERSIONING.md) §13 |
