# CHALK 语言与运行时规范 v0.4（0.4 规范版本）

SPEC-VERSION: 0.4
RELEASED: 2026-12-31（R5-2 规范收口；R6 补齐元编程与生态；R6 后续 0.4 发布包 → 0.4 内部发布）
LANGUAGE-VERSION: "0.4"
BASE: docs/spec/CHALK-SPEC-v0.3.md（0.3 规范内部收口 2026-12-31；卷 B 逐字内嵌）
INCREMENT: docs/0.2/17-R5-VISIBILITY-LANG.md（R5-2 设计书；卷 A S-09）+ 0.2/11 DEC-12（S-10 模板生成枚举值源名可见，2026-12-31 补落）+ 0.2/11 DEC-25/26/27（S-11 模板命名空间与限定名、S-12 目标宏 `MACRO`、S-13 编译期 `IF`/`FOR`；RM-61 补齐，2026-12-31）+ 0.2/11 DEC-28/29/30（S-14 规则体析取 `OR`、S-15 受限批量写 E1、S-16 L2 标准库约定；R6 其余 RM-62/63/64/65，2026-12-31）

> 状态：**v0.4 规范版本（R5-2 收口 2026-12-31；R6 补齐元编程与生态；R6 后续 0.4 发布包 → 0.4 内部发布）**。0.x 期间属**内部版本**，不是 1.0、不是正式发布；对外版本口径见 [VERSIONING.md](../VERSIONING.md)（产品当前版本记 **0.4 内部发布**；默认语言版本仍为 0.1——2026-12-31 收口时点口径，2027-01-01 起默认 0.4，见下注）。
> **2027-01-01 口径（[ADR-0029](../adr/0029-product-delivery-decisions.md) / [VERSIONING §14](../VERSIONING.md)）**：默认语言版本已切到 **0.4**（`--lang 0.4` 不再必需；0.1 冻结基线 / 0.2 / 0.3 经 `--lang` / `CHALK_LANG` / `createHost({lang})` 显式回退）；四件交付物（语言规范、解释器、Rider 插件、类 Navicat 可视化工具）以 0.4 为基线对外发行（对外交付清单完成前外部材料写「0.4（内部发布，对外发行准备中）」）。本文件卷 A 正文中「默认语言版本仍为 0.1」「默认仍 0.1」等均为 2026-12-31 0.4 规范收口时点的历史表述，一律以本注记为准；卷 B（v0.3 逐字内嵌）不动。
> 本文件是 CHALK 在 v0.4 的**单文件规范正文**：**卷 A** 为 0.4 增补条款（规范性、优先）；**卷 B** 为 v0.3 规范全文（逐字内嵌；卷 B 内含其卷 A 0.3 增补条款与其卷 B v0.2 规范全文，v0.2 卷 B 再内含 v0.1 冻结基线全文）。
> 判读优先级：卷 A（0.4 增补）> 卷 B 卷 A（0.3 增补条款）> 卷 B 卷 B 卷 A（0.2 增补条款）> 卷 B 卷 B 卷 B（v0.1 冻结基线）；未被上层覆盖的条款继续有效。
> 机器校验：0.4 套件 `node tests/v0.4/run.js`（T-54-01…04 + T-55-01…05 + T-56-01…04 + T-57-01…04 + T-58-01…04 + T-59-01…03 + T-60-01…05 = 核心 **29/29** + T-61-01…08 发布包校验 8 用例 = **37/37**）；R5 套件 `node tests/r5/run.js`（T-51-01…15 + T-52-01…12 + T-53-01…07，**34/34**）；0.3 套件 `node tests-v0.3/run.js`（**26/26**）；0.2 套件 `node tests-v0.2/run.js`（**78/78**）；0.1 套件 `node scripts/run-all.js --with-verify`（**20/20**）。
> 来源：17 R5 语言可见性设计书（原链接 `../0.2/17-R5-VISIBILITY-LANG.md` 已归档）、[ADR-0028](../adr/0028-r5-visibility-lang-predicate.md)（Accepted，2026-12-31）、R5 证据索引（原链接 `../0.2/data/r5/README.md` 已归档）、16 号设计书（原链接 `../0.2/16-R5-VISIBILITY-HOST.md` 已归档）（H1，同属 R5）；S-10 来源 11 决策清单（原链接 `../0.2/11-DECISIONS.md` 已归档） DEC-12（2026-12-31 补落）；S-11/S-12/S-13 来源 DEC-25/26/27（2026-12-31，RM-61 补齐）；S-14/S-15 来源 DEC-28（RM-63）；S-16 与 L2 标准库来源 DEC-29（RM-62）；R6 收口记录 DEC-30（RM-64/65）。

---

## 0. 本文件结构

| 卷 | 章节 | 内容 | 性质 |
|---|---|---|---|
| 卷 A | A.1–A.17 | 0.4 增补条款：范围与变更摘要、`VISIBLE WHEN` / `VIEWER` 语法（S-09-01/02）、谓词语义与校验（S-09-03）、读路径 actor 与系统模式（S-09-04）、宿主门槛与三端（S-09-05）、版本与存档（S-09-06）、测试互查、未纳入项、变更记录、模板生成枚举值源名可见（S-10-01…03，DEC-12）、模板命名空间与限定名（S-11-01…03，DEC-25）、目标宏 `MACRO`（S-12-01…02，DEC-26）、编译期 `IF` / `FOR`（S-13-01…03，DEC-27）、规则体析取 `OR`（S-14-01…03，DEC-28）、受限批量写 E1（S-15-01…02，DEC-28）、L2 标准库约定（S-16-01，DEC-29）、MCP 2026-07-28 协议合规修正（A.17，ADR-0031）与可选 legacy `initialize` 适配层（A.17-07，ADR-0033） | **规范性**；与卷 B 冲突处以卷 A 为准 |
| 卷 B | v0.3 全文 | v0.3 规范全文（`SPEC-VERSION: 0.3`，0.3 内部发布 2026-12-31）：其卷 A 为 0.3 增补条款（S-08 结构化字段块实参），其卷 B 为 v0.2 规范全文（内含 v0.1 冻结基线全文） | 逐字内嵌（块与 `docs/spec/CHALK-SPEC-v0.3.md` 全文逐字相等；`BEGIN`/`END` 标记各恰 1 处，T-52-12 校验），不改 |

---

# 卷 A · 0.4 增补条款（规范性）

## A.1 范围与变更摘要

### A.1.1 范围

0.4 相对 0.3 的新增语言表面与语义**仅限**：

1. **语言可见性谓词（S-09）**：表声明（`TABLE` / `SAVE TABLE`）表体子句 `VISIBLE WHEN <Bool 谓词>`（每表至多一处）；
2. **请求者标量保留字 `VIEWER`（S-09）**：仅在 `VISIBLE WHEN` 谓词内合法的标量表达式（AST `Actor`），表示本次读取请求的视角/操作者标量；
3. 对应的**求值边界**（读路径 actor 模式 / 写、约束、存档、重放系统模式）、**宿主门槛与三端配置**、**版本与存档**条款；
4. **模板生成枚举值源名可见（S-10，DEC-12）**：模板展开生成枚举时**枚举类型名**仍卫生改名、**枚举值保留源名**，内容包/查询用源名（仅 0.4 生效；0.1–0.3 保持 TPL-08 旧行为）。
5. **模板命名空间与限定名（S-11，DEC-25 / RM-61 LIM-05）**：每模块独立模板命名空间（跨模块同名模板允许）；`APPLY <别名>.<模板名>(...)` 限定引用（别名由 `IMPORT "<path>" AS <alias>` 绑定）；非限定引用先查书写模块自身命名空间，再查全图唯一已导出模板；嵌套 `APPLY` 按书写模板所属模块解析。
6. **目标宏 `MACRO`（S-12，DEC-26）**：顶层上下文关键字 `MACRO <Name>($p, ...) = { 目标, ... };`；模块内局部、不导出、不进顶层命名空间；`RULE` 体 / `CONSTRAINT` 体 / `OPERATION` `REQUIRES` 体内 `<宏名>(项, ...)` 于装载期结构化替换展开（可嵌套）；有界（宏体 ≤ 200 目标、展开链深度 ≤ 16、单声明展开生成目标总数 ≤ 2000、循环 `E_TEMPLATE_CYCLE`）。
7. **编译期 `IF` / `FOR`（S-13，DEC-27）**：`TEMPLATE` 体内 `IF <静态条件> { 语句* } [ELSE { 语句* }]` 与 `FOR $x IN { 项, ... } { 语句* }`；静态条件只看字面量实参与字面量（算术/比较/枚举 `=`/`<>`/逻辑/一元负号）；`FOR` 每迭代独立卫生改名；有界（项数 ≤ 64、嵌套深度 ≤ 16、模板体语句总数（递归计分支）≤ 200、生成声明 ≤ 2000）。
8. **规则体析取 `OR`（S-14，DEC-28 / RM-63）**：`RULE` 体内目标之间可写 `OR` 作为析取分隔（`OR` 优先级低于合取 `,`；可与 `IF` / `ELSE` 条件糖任意组合）；装载期按 DNF 脱糖为同名多条规则（并集），不改运行时求值 / 证明 / 分析器；`OR` 是既有关键字（0.1–0.3 规则体内 `OR` 仍不合法）；开头 / 结尾悬空 `OR` → `E_PARSE_EXPECTED`。
9. **受限批量写 E1（S-15，DEC-28 / RM-63）**：0.4 下操作 `EFFECTS` **全部**为 `add` / `del`（无 `set`）时，`REQUIRES` 多解逐解执行（对同一草稿依次叠加，同一提交 / 一条 diff / 幂等 / 批内任一错误整批回滚）；含 `set` 的操作仍要求 `REQUIRES` 对 `WHERE` / `EFFECTS` 引用变量唯一绑定（`E_AMBIGUOUS_BINDING`）；0.1–0.3 保持唯一绑定守卫。
10. **L2 标准库约定（S-16，DEC-29 / RM-62）**：`lib/<topic>.chalk` 按主题一模块（`MODULE <topic>` + `EXPORT` + `TEMPLATE`）；显式 `IMPORT "…/lib/<topic>.chalk" AS <alias>;` + 0.4 限定 `APPLY <alias>.<Tpl>(...)`；不自动装载、不引入核心原语、vendored 可直接复制；0 新关键字 / 错误码 / Host 方法。

**0.4 是 0.3 的超集**：0.3 语言面（字段块实参）与 0.2 语言面（条件糖、标量边界函数、版本策略）在 0.4 下全部保留并同样生效；0.4 保留字为 `IF` / `ELSE` / `VIEWER`（`VISIBLE` / `WHEN` 不是关键字；`MACRO` / `FOR` 为**上下文关键字**，不进入保留字表；0.1 / 0.2 / 0.3 中 `VIEWER` 仍是普通标识符；`OR` 是 0.1 起既有逻辑关键字）。

**不在 0.4 范围**（见 A.8）：写路径/约束/存档/重放的视角裁剪；跨表谓词、子查询、`RANDOM`、表限定列名、`TEMPLATE` 体内表体谓词；条件效果；**含 `set` 的批量写**、规则内聚合、排序连续段（视图 + 辅助规则写法已够用）；J2 双版本并存（DEC-16）；J3 离线重标工具（已由 R5-3 / RM-52 另行提供）；跨模块宏导出或宏模板化、编译期条件/迭代读取运行时数据（变量/列/函数/查询/运行时状态）或图灵完备展开；宏与编译期语句的形式化类型系统 / 递归生成。

**协议面不变**：Host API v1（21 方法）、MCP 工具面（只读 9 + 写 4，schema 不暴露 `viewer`）、Workbench 路由与权限、错误码集合（104 码）在 0.4 **均不新增、不修改**；**0 新错误码**、**0 新 Host API 方法**、信封 13 字段不变。

### A.1.2 变更摘要

| 编号 | 变更 | 0.3 现状 | 0.4 规范 | 实现 |
|---|---|---|---|---|
| **S-09-01** | 表体 `VISIBLE WHEN` 子句 | 表体只允许列声明与键子句；写 `VISIBLE WHEN` 报 `E_PARSE_EXPECTED` | 0.4 表体（静态表 / 存档表）可写至多一处 `VISIBLE WHEN <Expr>`；重复 `E_SEM_DUPLICATE`；`TEMPLATE` 体内 `E_PARSE_UNEXPECTED`；0.1–0.3 仍 `E_PARSE_EXPECTED` | `parser.js` / `ast.js` |
| **S-09-02** | 保留字 `VIEWER` | 普通标识符 | 0.4 保留字（`IF` / `ELSE` / `VIEWER`）；`VIEWER` 为谓词内请求者标量（AST `Actor`）；谓词外使用 `E_SEM_UNDEFINED` | `lang.js` / `parser.js` |
| **S-09-03** | 谓词语义与校验 | 无 | 行级 Bool 谓词；裸列名绑定本表列；`Actor` 与任意标量可比较（运行时严格相等）；表限定列/未知列 → `E_SEM_UNDEFINED`；子查询 → `E_SEM_SUBQUERY`；非 Bool → `E_TYPE_MISMATCH`；`RANDOM` → `E_RANDOM_POSITION` | `analyzer.js` |
| **S-09-04** | 求值：actor / 系统模式 | 无 | 仅 `phase:'query'` 的读路径按 actor 过滤（`table.read` / `query.run` / `analyze.prove` 与视图/规则/JOIN/聚合/`COUNT(*)`）；写、约束、`save.save`、`save.load` 运行时、`save.replay`、`save.verify` 完整性判定为系统模式（全量）；`"*"` 跳过谓词 | `eval.js` / `runtime.js` / `prove.js` |
| **S-09-05** | 宿主门槛与三端 | H1：仅宿主策略 `visibility` | 宿主策略或模型含 `VISIBLE WHEN` 时，7 受约束读出口缺 `viewer` → `E_ARG_MISSING`；与 H1 取 AND；0.4 无策略/无谓词时 `viewer` 可单独作 actor；CLI `--lang 0.4` + 可单 `--viewer`；MCP `CHALK_LANG=0.4` + 可单 `CHALK_VIEWER`；Workbench `lang`/`--lang` + 可单 `viewer`；`objects.describe` 附 `visibleWhen` 文本 | `host/api.js` / `cli.js` / `mcp/server.js` / `workbench/server.js` |
| **S-09-06** | 版本与存档 | `languageVersion: "0.3"` | 新增 edition `0.4`（`languageVersion: "0.4"`；`is02()/is03()/is04()`）；0.4 写档 `"0.4"`；读旧档沿用 J1（`E_SAVE_FORMAT`）；存档信封不增字段；存档始终全量；默认语言版本仍 0.1 | `lang.js` |
| **S-10-01** | 模板生成枚举值保留源名（DEC-12） | 模板生成枚举值随类型一起卫生改名（`On__Gen_1`） | 0.4 下枚举类型名仍按 TPL-08 改名（`Mode__Gen_1`），**枚举值不参与卫生改名**，保留源名（`On`/`Off`）；模板体内枚举字面量同样不改名；0.1–0.3 保持旧行为 | `template.js`（`is04()` 门控） |
| **S-10-02** | 内容包/查询用源名 | 内容包必须写 `@On__Gen_1`，查询返回 `"On__Gen_1"` | 0.4 内容包写 `@On`/`@Off`，查询/规则结果返回 `"On"`/`"Off"`；`enumValueType` 按源名登记；0.1–0.3 不变 | `template.js` / `analyzer.js`（既有链路） |
| **S-10-03** | 全局唯一性与边界 | 枚举值改名后互不冲突 | 枚举值全局唯一（TYP-06）：0.4 源名占用全局值名，重复（同模板多次 APPLY / 调用方同名）→ 既有 `E_SEM_DUPLICATE`；不提供内部唯一后缀映射；0 新错误码 | `analyzer.js`（既有校验） |
| **S-11-01** | 模板命名空间按模块隔离（DEC-25 / LIM-05） | 模板名全装载图唯一，跨模块同名 → `E_SEM_DUPLICATE` | 0.4 起各模块独立模板命名空间，跨模块同名模板允许；循环判定键为 `ownerRel::name`；同模块重名仍 `E_SEM_DUPLICATE`；0.1–0.3 保持全局唯一 | `template.js` / `modules.js` |
| **S-11-02** | 限定名 `别名.模板名` 与别名绑定 | 无（`APPLY T(...)` 仅非限定名） | 0.4 支持 `APPLY <alias>.<Tpl>(...)`（别名由 `IMPORT "..." AS <alias>` 绑定；同模块别名重复 `E_SEM_DUPLICATE`；目标须导出）；0.1–0.3 同写法 `E_PARSE_EXPECTED` + 版本提示 | `parser.js` / `ast.js`（`QualifiedName`）/ `template.js` |
| **S-11-03** | 模板名解析顺序与可见性 | 0.1–0.3：全图唯一导出查找 | 非限定：先本模块命名空间，再全图已导出（须唯一，多导出 `E_SEM_DUPLICATE` 提示限定；未导出/无命中 `E_TEMPLATE_UNDEFINED`）；限定：须已绑定别名、目标模块存在该模板且导出（否则 `E_TEMPLATE_UNDEFINED`）；嵌套 `APPLY` 按书写模板所属模块（`ownerMod`）解析与查别名 | `template.js` |
| **S-12-01** | 目标宏声明 `MACRO`（DEC-26） | 无（`MACRO` 为普通标识符；顶层出现 → `E_PARSE_UNEXPECTED`） | 0.4 顶层上下文关键字 `MACRO Name($p, ...) = { 目标, ... };`；模块内局部、不导出、不进顶层命名空间；形参重复 / 宏名重复 / 与同模块顶层声明重名 `E_SEM_DUPLICATE`；宏体目标数 ≤ 200（`MAX_MACRO_BODY`） | `parser.js` / `ast.js`（`MacroDecl`）/ `macro.js` |
| **S-12-02** | 宏调用装载期展开 | 无 | `RULE` 体 / `CONSTRAINT` 体 / `OPERATION` `REQUIRES` 体内 `Name(项, ...)` 装载期结构化替换展开（可嵌套）；实参个数 `E_TEMPLATE_ARITY`；未声明形参 / 取反调用 `E_TEMPLATE_ARG`；循环 `E_TEMPLATE_CYCLE`；深度 > 16 `E_TEMPLATE_DEPTH`；单声明展开生成目标 > 2000 `E_TEMPLATE_LIMIT`；0 新错误码 | `macro.js` / `loader.js` |
| **S-13-01** | 编译期 `IF` / `ELSE`（DEC-27） | 0.2/0.3 保留字但不属模板体允许语句；0.1 非关键字 | 0.4 模板体 `IF <静态条件> { 语句* } [ELSE { 语句* }]`；条件只看字面量实参与字面量（算术/比较/枚举 `=`/`<>`/逻辑/一元负号），结果须 Bool；非字面量实参 / 非布尔 / 除零 / 运行时要素 `E_TEMPLATE_ARG`；0.2/0.3 `E_PARSE_UNEXPECTED`（`模板体不支持的语句 IF`）；0.1 模板体期望声明关键字 | `parser.js` / `template.js` |
| **S-13-02** | 编译期 `FOR` | 无（`FOR` 为普通标识符） | 0.4 模板体 `FOR $x IN { 项, ... } { 语句* }`（上下文关键字，后跟 `$x` 才识别）；项为标识符/字面量/枚举字面量/`$p` 转发（空列表 `E_PARSE_EXPECTED`）；每迭代独立卫生改名（`<名>__<模板名>_<序号>`）；项数 ≤ 64（`MAX_FOR_ITEMS`，超出 `E_TEMPLATE_LIMIT`）；0.1–0.3 模板体期望声明关键字 | `parser.js` / `template.js` |
| **S-13-03** | 编译期有界性 | 模板体语句 ≤ 200、生成声明 ≤ 2000（既有） | IF/FOR 嵌套 ≤ 16（`E_TEMPLATE_DEPTH`）；模板体语句总数（含分支体内递归计入）≤ 200（`E_TEMPLATE_LIMIT`）；展开生成顶层声明 ≤ 2000（既有）；0 新错误码 / 0 新保留字 | `template.js` |
| **S-14-01** | 规则体析取 `OR`（DEC-28 / RM-63） | `RULE` 体内 `OR` 仅作逻辑运算符出现在比较表达式内；目标之间写 `OR` → `E_PARSE_UNEXPECTED`（`期望表达式，实际 'OR'`） | 0.4 `RULE` 体内目标之间可写 `OR` 作析取分隔（`OR` 最低优先级，合取 `,` 高于 `OR`；可与 `IF` / `ELSE` 条件糖任意组合）；`OR` 为 0.1 起既有逻辑关键字，0 新关键字；`CONSTRAINT` / `OPERATION REQUIRES` 体不收（仍 `E_PARSE_UNEXPECTED`） | `parser.js` |
| **S-14-02** | 析取装载期脱糖 | 无 | 装载期 `expandRuleBranches` 按 DNF（分配律）把含 `OR` 的规则体展开为**同名多条规则**（并集语义，SCC 最小不动点、证明节点与 0.1–0.3 同名多规则一致）；`IF` 分支与 `OR` 段的组合按分配律展开 | `parser.js` |
| **S-14-03** | 析取边界与错误 | 无 | 0.1–0.3 规则体内目标间 `OR` 仍 `E_PARSE_UNEXPECTED`；0.4 开头 / 结尾悬空 `OR` → `E_PARSE_EXPECTED`（`OR 之前需要目标` / `OR 之后需要目标`）；0 新错误码 | `parser.js` |
| **S-15-01** | 受限批量写 E1（DEC-28 / RM-63） | 操作 `REQUIRES` 多解一律 `E_AMBIGUOUS_BINDING`（对 `WHERE` / `EFFECTS` 引用变量要求唯一绑定） | 0.4 下 `EFFECTS` 非空且**全部**为 `add` / `del`（无 `set`）时，`REQUIRES` 多解**逐解执行**：对同一草稿依次叠加各解的 `WHERE` 绑定与 `EFFECTS`；`REQUIRES` 单解 / 空解行为不变；0.1–0.3 保持唯一绑定守卫 | `runtime.js`（`is04()` 门控） |
| **S-15-02** | 批量写原子性、幂等与边界 | 无 | 整批一次提交：一条 diff、同一 `revision` 推进、同一 `requestId` 幂等 / 回滚；批内任一效果失败（同键冲突 `E_EFFECT_KEY_EXISTS` / `E_EFFECT_CONFLICT`、约束 / 不变量 `E_INVARIANT`）→ 整批回滚（草稿未提交）；含 `set` 的操作仍要求唯一绑定（`E_AMBIGUOUS_BINDING`）；`dryRun` 仍报首解 `available` 与首解 `bindings` 摘要；0 新错误码 | `runtime.js` |
| **S-16-01** | L2 标准库约定（DEC-29 / RM-62） | 无（标准库模式此前仅作实验：走法/形状 + 历史日志） | `lib/<topic>.chalk` 按主题一文件（`MODULE <topic>` + `EXPORT` + `TEMPLATE`，不含表数据 / 运行时声明）；显式 `IMPORT "…/lib/<topic>.chalk" AS <alias>;` + 0.4 限定 `APPLY <alias>.<Tpl>(...)`；不自动装载、不引入核心原语 / 关键字 / 错误码 / Host 方法；vendored（复制进项目随模型走，版本随仓库）；首批四主题 `lib/geo.chalk` / `lib/grid.chalk` / `lib/stage.chalk` / `lib/resources.chalk` | `lib/*.chalk` + `lib/README.md` |

---

## A.2 S-09-01 / S-09-02：语法（0.4 生效）

### A.2.1 产生式

```ebnf
// 在卷 B 表体产生式基础上增量；其余产生式不变
TableBodyItem ::= ... | "VISIBLE" "WHEN" Expr     // 仅 0.4；每表至多一处
PrimaryExpr   ::= ... | "VIEWER"                  // 0.4 保留字；语义上仅 VISIBLE WHEN 内合法
```

- 以上两处扩展**仅在 0.4 语言版本下**生效（`src/core/lang.js` 的 edition `0.4` 与 `is04()` 门控）。
- **`VISIBLE` / `WHEN` 不是关键字**：词法表不变；解析器仅当表体内相邻两个标识符恰为 `VISIBLE` `WHEN` 时按子句解析。`VISIBLE` 未紧跟 `WHEN` 时仍按普通列名解析（0.1–0.4 均可作列名）。
- **`VIEWER`（0.4 保留字）**：0.4 下词法层识别为关键字，表达式主位置解析为 `Actor` 节点；0.1 / 0.2 / 0.3 下仍是普通标识符（既有模型中的 `VIEWER` 名称不受影响）。
- 0.1 / 0.2 / 0.3 写 `VISIBLE WHEN` → 既有 `E_PARSE_EXPECTED`（消息含当前版本与「请加 `--lang 0.4` 或设置 `CHALK_LANG=0.4`」提示）；0.4 `TEMPLATE` 体内表体写 `VISIBLE WHEN` → 既有 `E_PARSE_UNEXPECTED`；同一表重复声明 → 既有 `E_SEM_DUPLICATE`。

### A.2.2 示例

```chalk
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

要点：

- `Deck` 的谓词含常量分支 `holder = 0`：公共牌对任意视角可见；
- `Hand` 的谓词只允许 owner 为本次 `VIEWER` 的行可见；
- 谓词只声明可见性，不改变写入、键约束、存档/重放语义（见 A.4）。

---

## A.3 S-09-03：谓词语义与校验（规范性）

1. **绑定与类型**：谓词是行级 Bool 表达式，按当前表列名直接绑定行值（裸列名）；合法构成：列名、字面量、枚举字面量、比较/逻辑/算术、标量函数、`VIEWER`（`Actor`）。谓词整体类型必须为 `Bool`（`inferExpr` 结果非 `Bool` 且非未知 → `E_TYPE_MISMATCH`）。
2. **`Actor` 可比较性**：`Actor` 可与 `Actor` 或任意标量类型（`Int` / `Float` / `String` / `Bool`）比较（`isComparable` 扩展）；运行时严格相等（`valuesEqual`）：不同型即不等（列 `Int` 时 `VIEWER=1` 匹配，`VIEWER="1"`、`VIEWER=true` 不匹配）。
3. **禁止形态**：
   - 表限定列名（如 `Hand.owner`）→ `E_SEM_UNDEFINED`（消息含「表限定」）；
   - 子查询（`ScalarSubquery` / `EXISTS` / `IN (SELECT ...)`）→ `E_SEM_SUBQUERY`；
   - `RANDOM` → `E_RANDOM_POSITION`（`allowRandom:false`）；
   - 未知列 / 模板参数 → `E_SEM_UNDEFINED`（模板内谓词已在解析期拒，见 A.2）；
   - `VIEWER` 出现在 `VISIBLE WHEN` 之外（查询 WHERE、视图、规则等）→ `E_SEM_UNDEFINED`（`VIEWER 只能用于 VISIBLE WHEN 谓词`）。
4. **元数据**：`objects.describe` 对声明了谓词的 `table` / `save-table` 附加 `visibleWhen` 字段（谓词表达式文本，如 `"(owner = VIEWER)"`、`"((holder = VIEWER) OR (holder = 0))"`）；无谓词表不带该字段；元数据不含行数据、不因视角改写。
5. **0 新错误码**：全部复用既有错误码（`E_PARSE_EXPECTED` / `E_PARSE_UNEXPECTED` / `E_SEM_DUPLICATE` / `E_TYPE_MISMATCH` / `E_SEM_UNDEFINED` / `E_SEM_SUBQUERY` / `E_RANDOM_POSITION` / `E_ARG_MISSING` / `E_ARG_TYPE`）。

---

## A.4 S-09-04：求值——actor 模式与系统模式（规范性）

| 模式 | 触发条件 | 谓词行为 |
|---|---|---|
| **actor 模式** | 读路径构造的只读 `Runtime` 上下文 `phase:'query'` 且 `actor !== undefined`（`viewer` 非 `"*"`）；`proveTuple` 传 `actor` | `readRelation` 对含 `visibleWhen` 的表按谓词逐行过滤（`evalExpr(...) === true`），`ctx.visRows` 按表缓存 `{rows, out}`；未含谓词的表不受影响 |
| **系统模式** | `actor === undefined`（`"*"` 裁判视角、未传 viewer、写路径/约束上下文 `phase:'command'`、`save.*` 校验与重放） | 不调用谓词；行全量可见 |

1. **读路径**：`table.read`、`query.run`、`analyze.prove` 在 actor 模式下求值；视图、规则、JOIN、聚合、`COUNT(*)`、`filter`/`orderBy`/`columns`/分页均基于过滤后的可见行（与 H1 同一口径）。隐藏元组不可证：`proven:false`、`proof:null`、`nodes:0`，证明载荷不含他人行值。
2. **写路径（系统模式）**：`command.dryRun` / `command.execute` 的绑定、约束检查、REQUIRES 求值、EFFECTS 与全量运行时一致；actor 不限制写操作（可见性只裁剪读语义）。
3. **存档/重放（系统模式）**：`save.save` 写全量（含不可见行，不记录策略/视角）；`save.load` 运行时全量载入（载入后读路径再按 actor 裁剪），仅 `summary.tables` 计数按视角；`save.inspect` 的 `tables` 计数按视角并叠加语言谓词；`save.replay` 全量重放、输出无行数据、各视角一致；`save.verify` 完整性在完整存档上判定，非裁判视角仍脱敏 `diagnostics[].message`（保留 `code`）。
4. **H1 ∧ H2 叠加**：宿主策略列过滤与语言谓词同时存在于读路径时取交集（先宿主归属列过滤，再语言谓词过滤；计数出口同理）；裁判视角 `"*"` 跳过两者（全量）。
5. **只读**：actor 过滤不改写运行时、不推进 `revision`；游标绑定与过期语义不变。

---

## A.5 S-09-05：宿主门槛与三端适配（规范性）

1. **门槛**：宿主配置 `visibility` **或** 模型任一表声明了 `visibleWhen` 时，7 个受约束读出口（`table.read` / `query.run` / `analyze.prove` / `objects.describe` / `save.inspect` / `save.verify` / `save.load`）缺 `viewer` → `E_ARG_MISSING`（`phase:'host'`；模型谓词时消息为「模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）」；同时有策略时为策略消息）。
2. **viewer 双角色**：`viewer` 同时作为宿主视角（H1）与语言谓词的 `VIEWER`（H2 actor）；标量范围与 H1 相同（非空字符串 / 有限数字 / 布尔；`"*"` 为裁判视角）；固定视角不可被逐调用覆盖（`E_ARG_TYPE`）。
3. **0.4 可选 actor**：0.4 且无策略/无谓词时，`viewer` 可单独传入（作 actor，不裁剪）也可不传；`< 0.4` 且无策略时传 `viewer` 仍 `E_ARG_TYPE`（未配置可见性策略（visibility），viewer 不可用）。`0.4` 无策略也可构造 `createHost({ lang:'0.4', viewer })` 固定 actor。
4. **三端**：
   - CLI：`--lang <0.1|0.2|0.3|0.4>`（或 `CHALK_LANG`）；0.4 下可仅 `--viewer <v>`；非 0.4 仅 `--viewer` 仍报 `E_ARG_TYPE`（`--viewer 需要同时提供 --visibility <策略文件>`）；`--visibility` 缺 `--viewer` → `E_ARG_MISSING`（消息含 `--viewer`）；取值旗标缺值 → `E_ARG_MISSING`。CLI 预检顺序：未知旗标（`E_ARG_TYPE`）→ 重复取值旗标（`E_ARG_TYPE`，`重复旗标: --<名>`；`--json` 等布尔开关幂等可重复）→ 必填缺失（`E_ARG_MISSING`）→ 值类型（`E_ARG_TYPE`）。`--viewer <v>` 解析：`'*'` 为裁判视角；可 JSON 解析为数字 / 布尔 / 非空字符串时取解析值（`1` → 数字 `1`、`true` → 布尔 `true`、`'"1"'` → 字符串 `"1"`），否则按原文字符串（`alice` → `"alice"`、`NaN` → `"NaN"`）；非有限数字（`1e999`）→ `E_ARG_TYPE`；
   - MCP：`CHALK_LANG=0.4` 且仅 `CHALK_VIEWER` 允许（固定 actor）；非 0.4 仍须 `CHALK_VISIBILITY` 与 `CHALK_VIEWER` 成对；工具 schema 不暴露 `viewer`；
   - Workbench：`createWorkbenchServer({ lang:'0.4', viewer })` / CLI `--lang 0.4 --viewer <v>` 允许单给 `viewer`；非 0.4 仍须成对；未知 `lang` 拒绝。
5. **不要求视角**：`objects.list`、`workspace.validate/open/close/list/source`、`command.dryRun/execute`、`analyze.explainUnavailable/impact`、`save.save/replay/list/migrate`（与 H1 一致）。
6. **H1 策略文件与配置 fail-closed（2027-01-01 修订）**：`--visibility` / `CHALK_VISIBILITY` / Workbench `--visibility` 策略文件按装载根解析，与模型路径同一词法 + `realpath` `isInside` 校验；越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE`，且不回显越界文件内容。策略 `tables` 指向视图/规则、列不存在、**表名不存在**均 → `E_ARG_TYPE`（成员与裁判视角、受约束读出口与 `objects.describe` 一致拒绝），不得在不报错的情况下使策略失效；此条取代 16 号设计书 §2.1「不存在的表忽略」旧口径。
7. **`requestId` 幂等作用域（2027-01-01 澄清，不改实现）**：写请求幂等键为 `(workspaceId, instanceId, requestId)`（OP-12 / HOST-06）；`instanceId` 为工作区打开的运行时实例标识，`save.load` 换实例（SAVE-06），CLI 每次 `--save-in` 亦为新实例。故同一 `requestId` 只在**同一实例**内幂等：同实例同参重放返回首次结果且不再执行、同实例异参 `E_HOST_DUPLICATE_REQUEST`；**跨实例**（不同 `--save-in` / `save.load` 换实例后）复用同一 `requestId` 不命中幂等、按新实例正常执行（不报 duplicate；`actionLog` 会记录新的条目）。`save.save` / `save.migrate` 幂等键含 `revision`（同实例同 revision 才命中）；`save.load` 幂等指纹含 `viewer`（同实例同 `requestId` 换视角 → `E_HOST_DUPLICATE_REQUEST`）。

---

## A.6 S-09-06：版本与存档

### A.6.1 版本标识

| 语言版本 | 规范文件 | `languageVersion` | 说明 |
|---|---|---|---|
| 0.1 | `CHALK-SPEC-v0.1.md`（FROZEN 2026-12-27） | `"0.9-r1"` | 冻结基线 |
| 0.2 | `CHALK-SPEC-v0.2.md`（内部发布） | `"0.2"` | 条件糖 / 边界函数 |
| 0.3 | `CHALK-SPEC-v0.3.md`（0.3 内部发布） | `"0.3"` | 结构化字段块实参 |
| **0.4** | **本文件**（`SPEC-VERSION: 0.4`；卷 A S-09 + S-10 + S-11 + S-12 + S-13 + S-14 + S-15 + S-16 + 卷 B v0.3 全文逐字内嵌） | `"0.4"` | 语言可见性谓词（`VISIBLE WHEN` / `VIEWER`）+ 模板生成枚举值源名可见（S-10，DEC-12）+ 模板命名空间与限定名（S-11，DEC-25）+ 目标宏 `MACRO`（S-12，DEC-26）+ 编译期 `IF` / `FOR`（S-13，DEC-27）+ 规则体析取 `OR`（S-14，DEC-28）+ 受限批量写 E1（S-15，DEC-28）+ L2 标准库约定（S-16，DEC-29）；默认语言版本仍 0.1 |

- 0.1 / 0.2 / 0.3 规范文本不动（DEC-04）；默认语言版本仍 0.1；`--lang 0.4` / `CHALK_LANG=0.4` / `createHost({ lang: '0.4' })` 显式启用；一个进程单语言版本（DEC-16）。

### A.6.2 存档兼容（J1）

- 0.4 引擎新写档 `languageVersion: "0.4"`；读 0.1 / 0.2 / 0.3 档沿用 J1 策略（`E_SAVE_FORMAT`，不新增错误码）；J3 离线重标工具已由 R5-3 / RM-52 另行提供（`scripts/save-relabel.js`），不属于 0.4 语言面。
- 存档信封字段不增、不改；存档不记录策略/视角/谓词过滤结果，始终保存全量运行时；重放仍全量。

### A.6.3 版本纪律

- 0.4 内部发布：0.4 规范（R5-2 收口 + R6 补齐）于 2026-12-31 内部发布（内部版本，未对外发布）；0.4 发布包 `node scripts/package-release-04.js` → `dist/chalk-0.4.0/` + `dist/chalk-0.4.0.zip`；0.4 示例迁移（`examples-v0.4/`）、L2 标准库 `lib/`、Rider 插件 0.4.0 与 CLI `prove` 文本证明树已在 R6（RM-62…65）落地。0.4 证据摘要为定稿构建的时点值（见 `docs/0.2/data/release-0.4/README.md`）；0.2 / 0.3 旧打包脚本未改、身份与命令不变，但重建内容随当前仓库增长（不等于历史包），历史证据为时点记录。
- 0.1 冻结面（`docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、0.1 golden）与 0.2 / 0.3 既有资产保持不动；既有套件 0.1 20/20、0.2 78/78、0.3 26/26、R5 34/34 保持通过；0.4 套件 `tests/v0.4/` 核心 T-54 + T-55 + T-56 + T-57 + T-58 + T-59 + T-60 **29/29** + 发布校验 T-61 **8/8** = **37/37**。
- S-10 版本边界：模板生成枚举值源名可见**仅 0.4 生效**；0.1 / 0.2 / 0.3 维持 TPL-08 卫生改名（DEC-12 原定随 0.2 落地但 R2 漏做，0.2/0.3 已发布冻结不原地改；0.4 为未对外发布版本，补落于此并在 11 DEC-12 记录对账）。
- S-11 / S-12 / S-13 版本边界：模板命名空间与限定名、目标宏 `MACRO`、编译期 `IF` / `FOR` **仅 0.4 生效**（DEC-25/26/27，RM-61 补齐）；0.1 / 0.2 / 0.3 保持旧行为（跨模块同名模板仍全局唯一、`MACRO` / `FOR` 为普通标识符、模板体不接受 `IF` / `FOR`），冻结不改；S-11 的 `ownerRel::name` 循环判定在 0.1–0.3 全局唯一口径下与旧行为等价。
- S-14 / S-15 / S-16 版本边界：规则体析取 `OR` 与受限批量写 E1 **仅 0.4 生效**（DEC-28，RM-63）；0.1 / 0.2 / 0.3 规则体内目标间 `OR` 仍 `E_PARSE_UNEXPECTED`、批量写仍唯一绑定 `E_AMBIGUOUS_BINDING`，冻结不改；L2 标准库（S-16，DEC-29，RM-62）是 `lib/` 文件与文档约定（不引入新语义），其消费端依赖 0.4 限定模板名（S-11）与 0.3 字段块（S-08），在旧版本校验对应文件时按既有版本门控报错。

---

## A.7 测试互查（条款 ↔ 测试）

| 用例 | 覆盖 | 对应条款 | 状态 |
|---|---|---|---|
| **T-52-01** | 0.4 edition 元信息（`list`/`languageVersion`/`reserved`/`is02`/`is03`/`is04`）、未知版本拒绝、打开 0.4 样本 `languageVersion: "0.4"` | S-09-06 | 已建（`t52-visibility-lang.js`） |
| **T-52-02** | `VISIBLE WHEN` 语法门控：0.4 通过；0.1/0.2/0.3 `E_PARSE_EXPECTED`；`TEMPLATE` 体内 `E_PARSE_UNEXPECTED`；重复 `E_SEM_DUPLICATE`；`VISIBLE` 作列名；0.4 ⊇ 0.3 | S-09-01 | 已建 |
| **T-52-03** | 谓词语义校验：非 Bool / 未知列 / 表限定列 / 谓词外 `VIEWER` / 子查询 / `RANDOM` | S-09-02/03 | 已建 |
| **T-52-04** | `table.read` 按 actor 过滤（存档表/静态表/视图/规则、裁判全量、严格相等、String/Bool 列、分页/信封） | S-09-03/04 | 已建 |
| **T-52-05** | `query.run` 在可见行上求值（行/`COUNT(*)`/`MAX`/JOIN/视图/规则/静态表）、缺视角 `E_ARG_MISSING` | S-09-04/05 | 已建 |
| **T-52-06** | `analyze.prove` 隐藏元组不可证（`proof:null`/`nodes:0`）、可见可证、裁判全量 | S-09-04 | 已建 |
| **T-52-07** | 含谓词模型 7 受约束出口缺 viewer → `E_ARG_MISSING`；`objects.describe` `visibleWhen` 元数据；0.4 可单设 actor；`<0.4` 仍拒无策略 viewer | S-09-05 | 已建 |
| **T-52-08** | 系统模式：`dryRun`/`execute` 操作他人行、`save.save` 全量、`inspect`/`load` 计数、`verify` 全量判定 + 脱敏、`replay` 一致、H1∧H2 交集 | S-09-04/05 | 已建 |
| **T-52-09** | CLI `--lang 0.4` + 单 `--viewer`（/`CHALK_LANG=0.4`）、`--help` 文案、非 0.4 成对校验、与 `--visibility` 叠加 | S-09-05/06 | 已建 |
| **T-52-10** | MCP `CHALK_LANG=0.4` + 单 `CHALK_VIEWER`、schema 无 `viewer`、缺 viewer `E_ARG_MISSING`、与 `CHALK_VISIBILITY` 叠加、非 0.4 启动失败 | S-09-05 | 已建 |
| **T-52-11** | Workbench `lang`/`--lang` + 单 `viewer`、`/api/invoke` 过滤、逐请求覆盖拒绝、与 `visibility` 叠加、非法 lang 拒绝 | S-09-05 | 已建 |
| **T-52-12** | 不变量（API 1.0 / 21 方法 / 13 字段信封 / 104 错误码）与规范/文档/证据同步（本文件结构：卷 B 逐字内嵌 v0.3、标记各恰 1 处、块内容与 v0.3 全文逐字相等；17 号、ADR-0028、HOST-API §3.6、`rm55-*`） | 全部 | 已建 |
| **T-54-01** | 0.4 正例：模板生成枚举类型名仍改名、枚举值保留源名；内容包 `@On`/`@Off` 可装载；查询/规则返回源名；模型映射一致 | S-10-01/02 | 已建（`tests/v0.4/t54-enum-source.js`） |
| **T-54-02** | 版本边界：0.1/0.2/0.3 保持改名（内容包须写 `@On__Gen_1`，`@On` → `E_CONTENT_TYPE`）；0.4 相反；默认仍 0.1 | S-10-01，TPL-08 | 已建 |
| **T-54-03** | 0.4 源名占用全局值名：同模板两次 APPLY → `E_SEM_DUPLICATE`；0.1–0.3 仍可并存；枚举类型名仍卫生改名 | S-10-03 | 已建 |
| **T-54-04** | 不变量（0 新关键字/104 错误码/21 Host 方法）与记录同步（DEC-12、S-10、RELEASE-NOTES-v0.4、ROADMAP、tests/v0.4 README）；0.4 卷 B 仍与 v0.3 逐字相等 | 全部 | 已建 |
| **T-55-01** | 0.4 正例：限定名 `别名.模板名`（`lib.Helper` / `lib.Shared` / `ex.Shared`）通过，跨模块同名模板共存，生成表/列正确 | S-11-01/02 | 已建（`tests/v0.4/t55-namespace.js`） |
| **T-55-02** | 版本边界：0.1/0.2/0.3 限定名 `E_PARSE_EXPECTED`（含版本提示）、跨模块同名 `E_SEM_DUPLICATE`；0.4 dup03 / dup04 通过；默认仍 0.1 | S-11-01/02 | 已建 |
| **T-55-03** | 错误路径：多模块导出同名未限定 `E_SEM_DUPLICATE`；未导出 / 未绑定别名 / 模块内无此模板 `E_TEMPLATE_UNDEFINED`；IMPORT 别名重复 `E_SEM_DUPLICATE` | S-11-02/03 | 已建 |
| **T-55-04** | 解析优先与嵌套可见性：本模块模板优先（遮蔽导入导出）；全图唯一导出可非限定引用；嵌套 `APPLY` 按书写模板所属模块解析 | S-11-03 | 已建 |
| **T-55-05** | 不变量与记录同步（0 新关键字/104 错误码/21 Host 方法；S-11、DEC-25、发布说明、ROADMAP、README）；0.4 卷 B 逐字相等 | 全部 | 已建 |
| **T-56-01** | 0.4 正例：`RULE` / `CONSTRAINT` / `OPERATION REQUIRES` 宏展开（嵌套宏 `Cheap → InRange/Positive`）；查询 `Affordable` 命中；宏不进顶层命名空间 | S-12-01/02 | 已建（`tests/v0.4/t56-macro.js`） |
| **T-56-02** | 版本边界：0.1/0.2/0.3 顶层 `MACRO` → `E_PARSE_UNEXPECTED`（`ident "MACRO"`）；`MACRO` 作表名 0.1/0.4 均可用；默认仍 0.1 | S-12-01 | 已建 |
| **T-56-03** | 错误与上限：实参个数 `E_TEMPLATE_ARITY`；未声明形参 / 取反调用 `E_TEMPLATE_ARG`；宏名 / 形参 / 顶层声明重名 `E_SEM_DUPLICATE`；循环 `E_TEMPLATE_CYCLE`；体 200 / 深度 16 / 总数 2000 上限 | S-12-01/02 | 已建 |
| **T-56-04** | 不变量与记录同步（S-12、DEC-26、发布说明、ROADMAP、README）；0.4 卷 B 逐字相等 | 全部 | 已建 |
| **T-57-01** | 0.4 正例：`IF`/`ELSE` 按字面量实参静态选支、`FOR` 迭代生成声明（gen04）；静态逻辑算术与枚举条件；每迭代独立卫生改名；查询 `Alpha` 命中 | S-13-01/02 | 已建（`tests/v0.4/t57-compilegen.js`） |
| **T-57-02** | 版本边界：0.1 `IF` 非关键字；0.2/0.3 `模板体不支持的语句 IF`；0.1–0.3 `FOR` → 模板体期望声明关键字（`ident "FOR"`）；默认仍 0.1 | S-13-01/02 | 已建 |
| **T-57-03** | 错误与上限：IF 非字面量实参 / 非布尔 / 标识符 / 除零 `E_TEMPLATE_ARG`；FOR 65 项 `E_TEMPLATE_LIMIT`；嵌套 16 通过、17 `E_TEMPLATE_DEPTH`；体语句 201 `E_TEMPLATE_LIMIT` | S-13-01/02/03 | 已建 |
| **T-57-04** | 不变量与记录同步（S-13、DEC-27、发布说明、ROADMAP、README）；0.4 卷 B 逐字相等 | 全部 | 已建 |
| **T-58-01** | 0.4 正例：规则体 `OR` 脱糖为同名多条规则（`Choice` 2 条 / 查询并集）、`IF` 分支内 `OR`（`Pos` 3 条）、`IF` 与 `OR` 混合（`Nested` 2 条）、跨目标 `OR`（`Cross` 2 条）；普通规则与 `OR` 规则并存并集 | S-14-01/02 | 已建（`tests/v0.4/t58-rm63.js`） |
| **T-58-02** | 版本边界与错误：0.1/0.2/0.3 规则体目标间 `OR` → `E_PARSE_UNEXPECTED`（`期望表达式，实际 'OR'`）；0.4 开头 / 结尾悬空 `OR` → `E_PARSE_EXPECTED`；默认仍 0.1 | S-14-01/03 | 已建 |
| **T-58-03** | 受限批量写 E1：`CopyAll` / `RemoveAll` / `MoveAll`（全 `add`/`del`）0.4 多解逐解叠加为一条 diff / 一次提交 / 幂等、`dryRun` 首解、`BumpAll`（含 `set`）仍 `E_AMBIGUOUS_BINDING`、0.1–0.3 仍 `E_AMBIGUOUS_BINDING`、批内键冲突 `E_EFFECT_KEY_EXISTS` 整批回滚 | S-15-01/02 | 已建 |
| **T-58-04** | 不变量与记录同步（S-14/S-15、DEC-28、发布说明、ROADMAP、README）；0.4 卷 B 逐字相等 | 全部 | 已建 |
| **T-59-01** | 0.4 正例：`lib/geo.chalk` + `lib/grid.chalk` 经限定 APPLY 与字段块生成偏移表 / 日志 / 格子 / 邻接规则（列串、复合键、`Near` 四方向并集、模板声明数 8）；`Near` / `StepRule` / `WalletRule` 查询 | S-16-01，S-11，S-08 | 已建（`tests/v0.4/t59-lib.js`） |
| **T-59-02** | 结算与版本边界（`lib/stage.chalk` + `lib/resources.chalk`）：`pay` 成功写回 `Wallet.amount`、不足 `unavailable`；0.3 对限定 APPLY 报版本门控；空内容包 validate 通过 | S-16-01，S-11 | 已建 |
| **T-59-03** | 约定与记录同步：`lib/<topic>.chalk` / 显式 `IMPORT AS` / vendored 约定文档在位、四模块 `MODULE`+`EXPORT`+`TEMPLATE`、0.3 发布包白名单含 `lib`；0.4 规范 S-16 / A.16、DEC-29、发布说明、ROADMAP、README；卷 B 逐字相等 | 全部 | 已建 |
| **T-60-01** | CLI `prove` 文本证明树：`proven: true` + `rule … (#R…)` + `fact … [save-table]` 树形输出；不可证 `proven: false … nodes: 0`；`--json` 信封 13 字段不变 | A.7 / 工具链（RM-64） | 已建（`tests/v0.4/t60-r6.js`） |
| **T-60-02** | 第六游戏样本 `examples-v0.4/minesweeper`（lib/grid + lib/geo + 字段块 + MACRO + 枚举源名 + 限定 APPLY）：0.4 validate、`SafeHidden` / `Near` 查询、`open` / `flag` / `open_mine` 提交、`claim_win` 不可用；0.3 / 0.1 版本门控 | RM-65，S-16 | 已建 |
| **T-60-03** | `examples-v0.4/tictactoe`（规则体 `OR` + `MACRO`）：0.4 validate、`Win` 查询、`place` 提交；0.3 对 `MACRO` 报语法错 | RM-65，S-14 | 已建 |
| **T-60-04** | `examples-v0.3/tictactoe`（字段块模板游戏样本）：0.3 validate、`Win` 查询、`place` 提交；0.2 对字段块报版本门控 | RM-65 | 已建 |
| **T-60-05** | Rider 插件 0.4.0（`build.gradle.kts` 版本、`Syntax040Test` 用例、0.3/0.4 语法支持点）与记录同步（DEC-30、RELEASE-NOTES、ROADMAP、examples README）；0.4 卷 B 逐字相等 | RM-64/65，DEC-30 | 已建 |

---

## A.8 未纳入 0.4 的项

- 写路径/约束/存档/重放的视角裁剪（明确采用系统模式，见 A.4）；
- 谓词内子查询、跨表引用、`RANDOM`、表限定列名、模板参数、`TEMPLATE` 体内表体谓词；
- 行级/列级权限模型、密码学隔离、多视角并发服务；
- `save.migrate` 的视角门槛；`workspace.source` 的源码级可见性；
- 条件效果、**含 `set` 的批量写**（E1 只允许全 `add`/`del` 的操作逐解执行；含 `set` 仍唯一绑定）、规则内聚合（P-02-10，DEC-30 关闭）、排序连续段（P-02-12，DEC-30 关闭，保持视图 + 辅助规则 / 固定规则并集写法）、J2 双版本并存（DEC-16）、J3 离线重标工具（已由 R5-3 / RM-52 另行提供）；
- 生成枚举值的「源名 + 内部唯一后缀映射」（S-10 取 DEC-12 选项 A 的「不经卫生改名」子形态；0.4 下同名源值按既有 TYP-06 报 `E_SEM_DUPLICATE`）；0.1–0.3 的枚举值改名行为不改；
- 跨模块宏导出 / 宏模板化 / 宏类型参数；编译期 `IF` / `FOR` 读取变量、列、函数、查询或运行时状态；无界展开或递归生成（宏与编译期语句均为有界静态展开）。

---

## A.9 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2027-01-01 | **0.4 示例集并入 `examples-v0.4/` 与 T-64（非语言条款，无条款变更）** | 新增 `examples-v0.4/{gomoku,blackjack,workshop,darkhand}/`（五子棋 / 21 点 / 工坊经营 / 暗牌对决，带完整中文注释；仅使用既有 0.1–0.4 语言面：`MACRO`、`IF / ELSE IF / ELSE`、`JOIN` + `SUM` 视图、`OR`、`ship_all` 受限批量写 E1、`VISIBLE WHEN … VIEWER`）与 `tests/v0.4/t64-examples.js` T-64-01…05（validate / query / prove / run、版本门控、不变量与记录同步）；0.4 套件 **58/58**（11 套件）；**0 新错误码 / 0 新保留字 / 0 新 Host 方法 / 信封 13 字段不变**；卷 B 未动 |
| 2026-12-31 | **R5-2 0.4 规范收口（RM-55）** | 本文件建立：卷 A 承载 S-09-01…06（语法 / 语义与校验 / actor 与系统模式 / 宿主门槛与三端 / 版本与存档 / 测试互查）；卷 B 逐字内嵌 v0.3 规范全文（含其 v0.2 / v0.1 基线）；`RELEASE-NOTES-v0.4.md`；`17-R5-VISIBILITY-LANG.md`；`ADR-0028`（Accepted）；`src/cli.js` 用法 `--lang <0.1|0.2|0.3|0.4>`；`tests/r5/` 增 T-52-01…12（R5 套件 27/27）；0 新错误码 / 0 新 Host 方法 / 信封 13 字段不变 |
| 2026-12-31 | **DEC-12 补落：S-10 模板生成枚举值源名可见（0.4 生效）** | 复核发现 DEC-12「随 0.2/R2 修复」在 R2 漏做（0.1–0.4 仍走 `env.renames` 外泄 `On__Gen_1`）；0.2/0.3 已发布冻结不原地改，于未对外发布的 0.4 以卷 A S-10-01…03 补落（枚举类型名仍卫生改名、枚举值保留源名；0.1–0.3 保持旧行为；重复源值按 TYP-06 `E_SEM_DUPLICATE`）；`src/sema/template.js` `is04()` 门控；新增 `tests/v0.4/` T-54-01…04 = 4/4；`RELEASE-NOTES-v0.4.md` / 11 DEC-12 / 10 RM-61 / VERSIONING / 审计索引同步；卷 B 未动；0 新错误码/关键字/Host 方法 |
| 2026-12-31 | **RM-61 补齐：S-11 模板命名空间与限定名 + S-12 目标宏 + S-13 编译期 IF/FOR（0.4 生效）** | 补全 RM-61 其余三项（LIM-05 命名空间隔离、`MODULE` 语义完善、宏/编译期生成），均仅 0.4 生效：卷 A 新增 A.11（S-11-01…03，DEC-25）、A.12（S-12-01…02，DEC-26）、A.13（S-13-01…03，DEC-27）；`src/core/ast.js`（`QualifiedName`、`MacroDecl`）、`parser.js`（限定模板名、`MACRO` / `FOR` 上下文关键字、模板体 `IF`/`FOR`、`inMacro`）、`src/sema/modules.js`（`imp.resolvedRel`）、`template.js`（模块级模板命名空间与解析、静态条件与编译期迭代、宏声明收集）、新增 `src/sema/macro.js`、`loader.js` 接宏展开；新增 `tests/v0.4/` T-55-01…05 + T-56-01…04 + T-57-01…04（0.4 套件 **17/17**）；卷 B 未动；0 新错误码 / 0 新保留字 / 0 新 Host 方法 / 信封不变 |
| 2026-12-31 | **R6 其余收口：S-14 规则体析取 `OR` + S-15 受限批量写 E1 + S-16 L2 标准库约定（RM-62/63/64/65）** | 均仅 0.4 生效、0 新错误码 / 0 新保留字 / 0 新 Host 方法：卷 A 新增 A.14（S-14-01…03，DEC-28：规则体目标间 `OR`，装载期 DNF 脱糖为同名多条规则，`parser.js`）、A.15（S-15-01…02，DEC-28：`EFFECTS` 全为 `add`/`del` 时 `REQUIRES` 多解逐解叠加为同一提交/一条 diff/幂等/整批回滚，`runtime.js`），A.16（S-16-01，DEC-29：`lib/<topic>.chalk` 标准库约定与首批四主题 `lib/geo.chalk` / `lib/grid.chalk` / `lib/stage.chalk` / `lib/resources.chalk`）；同步更新 A.1 / A.6 / A.7 / A.8；`examples-v0.4/minesweeper`（第六游戏样本）、`examples-v0.4/tictactoe`、`examples-v0.3/tictactoe`；Rider 插件 0.4.0 语法支持 + CLI `prove` 文本证明树（RM-64）；新增 `tests/v0.4/` T-58-01…04 + T-59-01…03 + T-60-01…05（0.4 套件 **29/29**）；卷 B 未动 |
| 2026-12-31 | **卷 B 重建与逐字校验（R4 后续同步）** | 卷 B 由当前 `CHALK-SPEC-v0.3.md` 全文严格重建：卷 B 起止标记注释（`<!-- BEGIN SPEC-V0.3 … -->` / `<!-- END SPEC-V0.3 … -->`）各恰 1 处，块内文本与 v0.3 全文逐字相等；清除内嵌块中的 2 份重复 v0.4 前置块（头部 + 卷 A + 卷 B 标题 + 标记）与 2 处断句（LEX-09 / LEX-11）；同步 0.3 内部发布状态与回归数字（0.3 套件 26/26、R5 34/34、0.1 20/20、0.2 78/78）；`tests/r5/t52-visibility-lang.js` T-52-12 增卷 B 逐字断言；0 条款变更 |
| 2026-12-31 | **0.4 内部发布：0.4 发布包与发布校验（R6 后续）** | 0.4 发布包 `scripts/package-release-04.js` → `dist/chalk-0.4.0/`（`MANIFEST.json`）+ `dist/chalk-0.4.0.zip`（包自包含；zip 解压副本冒烟 14 步）；`RELEASE-NOTES-v0.4.md` 改为内部发布口径；新增 `tests/v0.4/t61-package04.js` T-61-01…08（8 用例）→ 0.4 套件 **37/37**（核心 29/29 + T-61 8）；版本口径 `docs/VERSIONING.md` §13；证据 `docs/0.2/data/release-0.4/`；`packSmoke` 剥离外部 `CHALK_LANG`；0.2/0.3 旧包口径改述（脚本未改）；卷 B 逐字内嵌未动 |

## A.10 S-10：模板生成枚举值源名可见（DEC-12；0.4 生效）

### A.10.1 规则

1. **S-10-01（值保留源名）**：0.4 下模板展开生成 `ENUM $e { ... }` 时，**枚举类型名**仍按 TPL-08 卫生改名（`<Orig>__<TemplateName>_<n>`），但**枚举值不参与卫生改名**，保留模板中书写的源名；模板体内直接书写的枚举字面量同样不改名（与生成枚举值保留源名一致）。
2. **S-10-02（内容包与查询可见性）**：生成枚举值在内容包（`.chalkc`）、查询结果与规则结果中以源名书写/返回（`@On` / `"On"`）；模型的 `enumValueType` 与枚举 `values` 以源名登记，表列类型仍指向改名后的枚举类型名。
3. **S-10-03（全局唯一性与边界）**：CHALK 枚举值全局唯一（TYP-06）；源名可见即占用全局值名。同一模板多次 `APPLY` 生成同名枚举值，或调用方已声明同名枚举值 → 既有 `E_SEM_DUPLICATE`（消息形如 `枚举值全局重复: @On`）。0.4 不提供「源名 + 内部唯一后缀映射」；需多次生成不同枚举值时，模板应以不同源值或参数区分。
4. **版本边界**：S-10 仅在 0.4 生效；0.1 / 0.2 / 0.3 保持 TPL-08 旧行为（枚举值随模板卫生改名，内容包须写改名值），冻结不改。**0 新关键字、0 新错误码（104）、0 新 Host 方法（21）、信封 13 字段不变。**
5. **实现**：`src/sema/template.js` 的 `collectTemplateDeclaredNames` / `cloneDecl(EnumDecl)` / `cloneLit(EnumLit)` 按 `is04()` 门控；analyzer / eval / persist / host 零改动。

### A.10.2 示例

```chalk
TEMPLATE Gen($t, $e)
BEGIN
  ENUM $e { On, Off };
  TABLE $t { id Int PRIMARY KEY, mode $e };
END
APPLY Gen(Device, Mode);
```

- **0.4**：枚举类型名 `Mode__Gen_1`，枚举值 `On` / `Off`；内容包 `Device: (1, @On), (2, @Off);`；查询返回 `"On"` / `"Off"`。
- **0.1–0.3**：枚举值 `On__Gen_1` / `Off__Gen_1`；内容包须写 `@On__Gen_1` / `@Off__Gen_1`，查询返回改名值（旧行为保留）。

### A.10.3 测试

`tests/v0.4/run.js`（`t54-enum-source.js`）T-54-01…04 = **4/4**：正例（模型/校验/查询/规则）、版本边界（0.1–0.3 旧行为 / 0.4 新行为 / 默认 0.1）、重复值 `E_SEM_DUPLICATE` 与枚举类型名仍改名、不变量与文档记录同步（含卷 B 逐字校验）。

## A.11 S-11：模板命名空间与限定名（DEC-25 / RM-61 LIM-05；0.4 生效）

### A.11.1 规则

1. **S-11-01（每模块独立模板命名空间）**：0.4 起每个模块拥有**独立的模板命名空间**：同一模板名可在不同模块各自定义与使用（不再按全装载图全局唯一）。同一模块内模板重名仍为既有 `E_SEM_DUPLICATE`（`模块 X 模板名重复`）。模板展开的循环判定键为 `ownerRel::name`（所属模块相对路径 + 模板名），跨模块同名模板不再互相判环；0.1–0.3 下 `ownerRel::name` 与旧的按名判行等价。**0.1 / 0.2 / 0.3 保持全装载图唯一**：跨模块同名模板 → `E_SEM_DUPLICATE`（`模板名跨模块重复: <name>`）。
2. **S-11-02（别名绑定与限定引用）**：`IMPORT "<path>" AS <alias>;` 的 `alias` 绑定目标模块（每条 IMPORT 记录解析后的目标模块 rel）；同模块内 IMPORT 别名重复 → `E_SEM_DUPLICATE`（`模块 X 的 IMPORT 别名重复: <alias>`）。`APPLY <alias>.<Tpl>(...)` 为仅 0.4 合法的新形态（AST `QualifiedName`），解析到别名目标模块中名为 `<Tpl>` 且已 `EXPORT` 的模板。0.1 / 0.2 / 0.3 写 `alias.Tpl(...)` → `E_PARSE_EXPECTED`（消息含「限定模板名（别名.模板名）需要语言版本 0.4（当前 X）」与 `--lang 0.4` / `CHALK_LANG=0.4` 提示）。
3. **S-11-03（解析顺序与可见性）**：
   - **非限定 `APPLY Tpl(...)`（0.4）**：先查书写该 `APPLY` 的模块**自身**模板命名空间（本模块模板优先，无论是否 `EXPORT`；本模块模板遮蔽导入导出的同名模板）→ 未命中则查全装载图所有**已导出**模板：恰一处命中则使用；多处命中（导出同名歧义）→ `E_SEM_DUPLICATE`（消息列出候选模块并提示用 `别名.模板名` 限定引用）；唯一命中但未导出（即仅存在于别的模块且未导出）→ `E_TEMPLATE_UNDEFINED`（`模板 X 未导出，不能从模块 Y 使用`）；无命中 → `E_TEMPLATE_UNDEFINED`（`未找到模板: X`）。
   - **限定 `APPLY alias.Tpl(...)`（0.4）**：别名须由书写该 `APPLY` 的模块经 `IMPORT ... AS alias` 绑定（否则 `E_TEMPLATE_UNDEFINED`：`模块 X 未绑定别名 alias…`）；目标模块须存在该模板（否则 `E_TEMPLATE_UNDEFINED`：`模块 Z 没有模板 Tpl`）；且该模板须从目标模块 `EXPORT`（否则 `E_TEMPLATE_UNDEFINED`：`模板 Tpl 未从模块 Z 导出，不能从模块 X 使用`）。
   - **嵌套 `APPLY`**（模板体内 `APPLY`）的解析与别名查找以**书写该模板的模块**（`ownerMod`）为上下文，而非调用方模块：被调用模板体内的非限定引用在 `ownerMod` 的模板命名空间与导出集中解析，`alias.Tpl` 使用 `ownerMod` 的别名绑定。模板体仍不可引用另一个模板的外部私有模板（按 `ownerMod` 可见性判定）。
4. **版本边界**：S-11 仅 0.4 生效；0.1 / 0.2 / 0.3 语义与诊断不变（全局唯一 + 非限定查找，`legacyFind`）。`MODULE` / `EXPORT` / `IMPORT ... AS` 语法本身 0.1 起已有，不变。
5. **0 新错误码**：复用 `E_PARSE_EXPECTED` / `E_SEM_DUPLICATE` / `E_TEMPLATE_UNDEFINED`；**0 新关键字**（复用 `.` 与既有别名绑定语法）。
6. **实现**：`src/sema/modules.js` 为每条 `ImportDecl` 记录 `resolvedRel`（别名 → 目标模块 rel）；`src/sema/template.js` 建立按模块模板表（`tplByOwner`：模块 rel → 模板名 → 模板）、`aliasMap`（模块 rel → 别名 → 目标 rel）与 `exportedByName`；`legacyFind`（0.1–0.3 原逻辑）与 `resolveUnqualified` / `resolveQualified`（0.4）分派；`expandApply` 框架记录 `tplKey` 并把 `ownerMod` 写入模板体展开环境。

### A.11.2 示例

```chalk
// lib.chalk
MODULE lib
EXPORT Shared;
TEMPLATE Shared($t) BEGIN TABLE $t { id Int PRIMARY KEY, tag String } END
TEMPLATE Private($t) BEGIN TABLE $t { id Int PRIMARY KEY } END
```

```chalk
// extra.chalk
MODULE extra
EXPORT Shared;
TEMPLATE Shared($t) BEGIN TABLE $t { id Int PRIMARY KEY, extra Int } END
```

```chalk
// app.chalk
MODULE app
IMPORT "lib.chalk" AS lib;
IMPORT "extra.chalk" AS ex;
APPLY lib.Shared(LogA);
APPLY ex.Shared(LogB);
APPLY Helper(Device);        // 非限定：本模块无 Helper 时回退全图唯一导出
```

- **0.4**：`LogA` 列 `id` / `tag String`，`LogB` 列 `id` / `extra Int`（跨模块同名模板各按自身实现生成）；若 `app` 写 `APPLY Shared(...)` 非限定 → 因 `lib.Shared` 与 `extra.Shared` 均导出 → `E_SEM_DUPLICATE`（提示 `别名.模板名`）；若 `app` 自己声明 `TEMPLATE Shared` → 非限定 `APPLY Shared` 命中本模块，`APPLY lib.Shared` 仍命中 `lib` 导出。
- **0.1–0.3**：`lib.Shared` 写法 → `E_PARSE_EXPECTED`（需要语言版本 0.4）；`lib.Shared` 与 `extra.Shared` 同时存在 → 跨模块同名 `E_SEM_DUPLICATE`。

### A.11.3 测试

`tests/v0.4/run.js`（`t55-namespace.js`）T-55-01…05 = **5/5**：0.4 限定名正例（三表生成与列）、版本边界（0.1–0.3 限定名版本提示、跨模块同名保留全局唯一、0.4 dup03/dup04 通过、默认 0.1）、错误路径（歧义 / 未导出 / 未绑定别名 / 无此模板 / 别名重复）、解析优先与嵌套可见性（本模块优先、唯一导出回退、嵌套 APPLY 按书写模板所属模块解析）、不变量与文档记录同步（含卷 B 逐字校验）。

---

## A.12 S-12：目标宏 `MACRO`（DEC-26 / RM-61；0.4 生效）

### A.12.1 规则

1. **S-12-01（声明形态与作用域）**：顶层声明 `MACRO <Name>($p1, $p2, ...) = { <目标>, ... };`。`MACRO` 为**上下文关键字**（不在关键字 / 保留字表；仅当 0.4 顶层出现 `MACRO <标识符> (` 时识别），**0.1–0.3 不识别**（`MACRO` 仍为普通标识符，顶层 `MACRO ...` 报 `E_PARSE_UNEXPECTED`：`顶层期望声明关键字，实际 ident "MACRO"`）。宏是**模块内局部定义**：不导出、不进入全局 / 顶层命名空间（宏名不占用表 / 规则 / 类型等顶层名称，也不生成任何模型对象，不进生成声明计数）。同一模块内宏名重复、宏名与该模块顶层声明重名、宏形参重复（`$名`，重复 → `E_SEM_DUPLICATE` `宏 X 形参重复`）均为 `E_SEM_DUPLICATE`。宏体是规则体同形的目标列表（原子、比较、否定等）；宏体目标数 ≤ **200**（`MAX_MACRO_BODY`，超出 → `E_TEMPLATE_LIMIT`）。宏体内 `$形参` 合法（参数上下文），未声明形参 → `E_TEMPLATE_ARG`。
2. **S-12-02（调用与装载期展开）**：在 `RULE` 体、`CONSTRAINT` 体、`OPERATION` 的 `REQUIRES` 体中，目标位置出现 `<宏名>(实参, ...)` 即视为宏调用，在装载期（模板展开之后，`expandMacros`）按 AST 结构化替换展开为宏体目标的实参代入副本（形参 `$p` 按位置替换为调用实参，宏体内其余部分深拷贝）。宏体可再含宏调用（嵌套展开，实参经替换后继续展开）。宏调用**不得取反**（`NOT <宏名>(...)`）→ `E_TEMPLATE_ARG`。实参个数不符 → `E_TEMPLATE_ARITY`；递归 / 循环展开 → `E_TEMPLATE_CYCLE`（消息含调用链，如 `A -> B -> A`）；展开链深度 > **16**（`MAX_MACRO_DEPTH`）→ `E_TEMPLATE_DEPTH`；单条规则 / 约束 / 操作体展开生成的目标总数 > **2000**（`MAX_MACRO_GOALS`）→ `E_TEMPLATE_LIMIT`。
3. **版本边界**：宏仅在 0.4 识别与展开；0.1 / 0.2 / 0.3 下 `MACRO` 是普通标识符（顶层 `MACRO` 为 `E_PARSE_UNEXPECTED`），也可继续作表名 / 列名等（上下文关键字不占保留字）。
4. **0 新错误码 / 0 新保留字**：复用 `E_TEMPLATE_ARG` / `E_TEMPLATE_ARITY` / `E_TEMPLATE_CYCLE` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_LIMIT` / `E_SEM_DUPLICATE` / `E_PARSE_UNEXPECTED`；`MACRO` 为上下文关键字，`lang.reserved()` 不变（`IF` / `ELSE` / `VIEWER`）。
5. **实现**：`src/core/parser.js` 的 `parseMacroDecl`（顶层 `MACRO <标识符> (` 识别）与 `inMacro` 参数上下文；`src/core/ast.js` 新增 `MacroDecl`；`src/sema/template.js` 把 `MacroDecl` 从顶层声明循环折入 `macros` 列表（不进 `allDecls`）；新增 `src/sema/macro.js` 的 `expandMacros`（按模块分组宏表、重名与顶层重名校验、结构化替换、展开与上限）；`src/core/loader.js` 在模板展开后调用。

### A.12.2 示例

```chalk
TABLE Unit { id Int PRIMARY KEY, hp Int, cost Int };
TABLE Store { id Int PRIMARY KEY, price Int };
MACRO InRange($v, $lo, $hi) = { $v >= $lo, $v <= $hi };
MACRO Positive($x) = { $x > 0 };
MACRO Cheap($v) = { InRange($v, 1, 5), Positive($v) };
RULE Affordable(u) { Unit(u, hp, cost), Store(s, price), Cheap(price), cost >= price };
```

- **0.4**：`Cheap(price)` 装载期展开为 `price >= 1, price <= 5, price > 0`；`Affordable` 规则体为 2 原子 + 4 比较；内容包 `Unit: (1,10,7), (2,20,3); Store: (1,4), (2,20);` 下 `SELECT * FROM Affordable` 返回 `[[1]]`。宏亦可用于 `CONSTRAINT` 体（如 `CONSTRAINT NoDebt { Wallet(w, g), Negative(g) };`）与 `OPERATION ... REQUIRES`（如 `Enough(amount, g)`）。
- **0.1–0.3**：顶层 `MACRO` → `E_PARSE_UNEXPECTED`（`顶层期望声明关键字，实际 ident "MACRO"`），`MACRO` 可作普通表名。

### A.12.3 测试

`tests/v0.4/run.js`（`t56-macro.js`）T-56-01…04 = **4/4**：0.4 正例（`RULE` / `CONSTRAINT` / `OPERATION REQUIRES` 展开、嵌套宏、查询命中、宏不进顶层命名空间）、版本边界（0.1–0.3 不识别、`MACRO` 作表名、默认 0.1）、错误与上限（`E_TEMPLATE_ARITY` / `E_TEMPLATE_ARG` / `E_SEM_DUPLICATE` / `E_TEMPLATE_CYCLE` / 体 200 / 深度 16 / 总数 2000）、不变量与文档记录同步（含卷 B 逐字校验）。

---

## A.13 S-13：编译期 `IF` / `FOR`（DEC-27 / RM-61；0.4 生效）

### A.13.1 规则

1. **S-13-01（编译期 `IF` / `ELSE`）**：`TEMPLATE` 体内新增 `IF <静态条件> { 语句* } [ELSE { 语句* }]`（嵌套任意层）。`IF` / `ELSE` 为 0.2 起既有保留字（`IF` 属模板体允许语句仅在 0.4 放开；0.4 不新增保留字）：0.1 下 `IF` 非关键字（模板体按标识符报 `E_PARSE_UNEXPECTED`：`模板体期望声明关键字，实际 ident "IF"`）；0.2 / 0.3 下 `IF` 是保留字但不属模板体允许语句 → `E_PARSE_UNEXPECTED`（`模板体不支持的语句 IF`）；0.4 起合法。**静态条件**只由**字面量实参**（形参 `$p` 的调用实参为字面量或枚举字面量）与字面量构成，支持：数值算术（`+ - * / %` 与一元负号）、数值比较（`< <= > >=`）、通用相等（`=` / `<>`；两端皆枚举字面量时按枚举值名比较）、逻辑 `AND` / `OR`（短路）/ `NOT`；不读取变量、列、函数、查询或运行时状态。条件求值结果必须为 Bool（否则 `E_TEMPLATE_ARG`：`模板 X 的编译期 IF 条件结果不是布尔值`）；引用非字面量实参 → `E_TEMPLATE_ARG`（`编译期 IF 条件只看字面量实参`）；出现标识符等运行时要素 → `E_TEMPLATE_ARG`（`只能由字面量实参与字面量构成`）；除零 / 除数为零 / 非有限数 → `E_TEMPLATE_ARG`。求值为真展开 then 分支，为假展开 else 分支（无 else 则跳过）；分支体内的声明仍参与模板级卫生改名（`collectTemplateDeclaredNames` 递归收集 `IfStmt` 分支）。
2. **S-13-02（编译期 `FOR`）**：`FOR $x IN { <项>, ... } { 语句* }`。`FOR` 为**上下文关键字**（不在关键字 / 保留字表；仅当模板体内出现 `FOR` 后跟参数 `$x` 时识别）；0.1–0.3 不识别（模板体报 `E_PARSE_UNEXPECTED`：`模板体期望声明关键字，实际 ident "FOR"`）。`$x` 为迭代变量（须 `$` 前缀，否则 `E_PARSE_EXPECTED`）；项列表非空（空列表 `E_PARSE_EXPECTED`：`FOR 列表不能为空`），项可为标识符、字面量、枚举字面量或 `$参数` 转发。每次迭代把 `$x` 绑定到该项并在循环体声明 / 目标中替换；**每次迭代使用独立的卫生改名后缀**（`<原声明名>__<模板名>_<展开序号>`，序号展开期递增），故循环体内声明的同名对象在各迭代互不冲突（如 `FOR $p IN { 1, 2 }` 内声明表 `Log` → `Log__H_2`、`Log__H_3`）；循环项数 ≤ **64**（`MAX_FOR_ITEMS`，超出 → `E_TEMPLATE_LIMIT`：`FOR 列表项数 N 超过上限 64`）。
3. **S-13-03（有界性与计数）**：编译期 `IF` / `FOR` 嵌套深度 ≤ **16**（`MAX_TEMPLATE_DEPTH`，超出 → `E_TEMPLATE_DEPTH`：`编译期 IF/FOR 嵌套深度超过上限 16`）；模板体语句总数**含 IF / FOR 分支体内递归计入** ≤ **200**（`MAX_TEMPLATE_BODY`，超出 → `E_TEMPLATE_LIMIT`：`模板 X 体语句数 N 超过上限 200`）；展开生成顶层声明总数 ≤ **2000**（`MAX_GENERATED_DECLS`，既有）；**0 新错误码**（复用 `E_TEMPLATE_ARG` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_LIMIT` / `E_PARSE_EXPECTED` / `E_PARSE_UNEXPECTED`）。
4. **版本边界**：S-13 仅 0.4 生效；0.1 / 0.2 / 0.3 模板体内 `IF` / `FOR` 按上文拒绝（0.1 的 `IF` 与 0.1–0.3 的 `FOR` 走标识符路径），默认语言版本仍 0.1。
5. **实现**：`src/core/parser.js`（`parseTemplateStmtInto` 分派、`parseCompileIf` / `parseCompileFor` / `parseTemplateStmtBlock`；`IfStmt` / `ForStmt` 为展开期临时节点，不进持久 AST / 规范化 / analyzer）；`src/sema/template.js`（`collectTemplateDeclaredNames` 对 `IfStmt` 递归 / `ForStmt` 跳过、`collectLoopBodyNames`、`countTemplateStatements` 递归计数、`staticVal` / `toBool` / `staticCond`、`expandTemplateItems` 递归展开）。

### A.13.2 示例

```chalk
TABLE Base { id Int PRIMARY KEY, v Int };
TEMPLATE Gen($flag, $n, $ty) BEGIN
  IF $flag {
    FOR $p IN { Alpha, Beta } {
      TABLE $p { id Int PRIMARY KEY, n $ty }
    }
  } ELSE {
    IF $n >= 3 { TABLE Big { id Int PRIMARY KEY, n $ty } } ELSE { TABLE Small { id Int PRIMARY KEY, n $ty } }
  }
END
APPLY Gen(true, 1, Int);
APPLY Gen(false, 5, Int);
APPLY Gen(false, 2, Int);
```

- **0.4**：生成 `Base`、`Alpha`、`Beta`（FOR 迭代生成，列 `id:Int, n:Int`）与模板级声明 `Big__Gen_4`、`Small__Gen_5`（`IF $n >= 3` 选支）；`Alpha: (1, 10), (2, 20);` 可校验并查询返回 `[[1,10],[2,20]]`。
- **0.2 / 0.3**：`E_PARSE_UNEXPECTED`（`模板体不支持的语句 IF`）；**0.1**：`模板体期望声明关键字，实际 ident "IF"`；仅含 `FOR` 的模板在 0.1–0.3 为 `模板体期望声明关键字，实际 ident "FOR"`。

### A.13.3 测试

`tests/v0.4/run.js`（`t57-compilegen.js`）T-57-01…04 = **4/4**：0.4 正例（`gen04` 五表与列、查询 `Alpha`；FOR 迭代变量作表名与独立卫生改名；静态算术/比较/逻辑与枚举条件）、版本边界（0.1 / 0.2 / 0.3 的 `IF` 与 `FOR` 拒绝消息、默认 0.1）、错误与上限（IF 非字面量实参 / 非布尔 / 标识符 / 除零；FOR 64 通过、65 拒绝；嵌套 16 通过、17 拒绝；体语句 201 拒绝）、不变量与文档记录同步（含卷 B 逐字校验）。

---

## A.14 S-14：规则体析取 `OR`（DEC-28 / RM-63；0.4 生效）

### A.14.1 规则

1. **S-14-01（语法）**：0.4 下 `RULE` 体内目标之间可写 `OR` 作为析取分隔（`目标 (OR 目标)+`）。优先级：合取 `,` 高于 `OR`，即 `A(x), B(y) OR B(x), A(y)` 读作 `(A(x) ∧ B(y)) ∨ (B(x) ∧ A(y))`。`OR` 是 0.1 起既有的逻辑关键字（保留字表不变，**0 新关键字**）。`IF` / `ELSE IF` / `ELSE` 条件糖的分支体内同样可写 `OR`，且 `OR` 可与 `IF` 分支任意组合。`CONSTRAINT` 体与 `OPERATION` `REQUIRES` 体**不做**目标级 `OR`（与 0.1–0.3 相同，目标间写 `OR` 仍 `E_PARSE_UNEXPECTED`）。0.1 / 0.2 / 0.3 的 `RULE` 体内目标间写 `OR` 仍 `E_PARSE_UNEXPECTED`（`期望表达式，实际 'OR'`）。比较表达式内的 `OR`（如 `IF x > 0 OR x < -5`）仍按逻辑运算符解析，不受影响。
2. **S-14-02（装载期 DNF 脱糖）**：装载期（`parseRuleGoalBlock` 产出临时 `OrGoal` 标记后，由 `expandRuleBranches`）对含 `OR` 的规则体按 DNF 展开：按 `OR` 切成备选段 → 每段是合取目标列表 → 与 `IF` 分支按分配律组合（`IF c { X } ELSE { Y }` 的每个分支与前后合取目标 / `OR` 段做笛卡尔积），每个析取支生成一条同名 `Ast.RuleDecl`。结果为**同名多条规则**的并集，运行时求值（`evaluateRules` 同名规则并集、SCC 最小不动点）、证明树（`prove` 的规则节点）与模型计数均与手写同名多规则等价；不含 `OR` 的规则体走旧展开路径（0.1–0.3 完全不变）。
3. **S-14-03（边界与错误）**：0.4 规则体开头 `OR …` → `E_PARSE_EXPECTED`（`OR 之前需要目标`）；结尾 `… OR }` → `E_PARSE_EXPECTED`（`OR 之后需要目标`）；连续 `OR OR` 同前者；`CONSTRAINT` / `OPERATION REQUIRES` 体目标间 `OR` → 既有 `E_PARSE_UNEXPECTED`。**0 新错误码**。
4. **版本边界**：S-14 仅 0.4 生效；0.1–0.3 行为与诊断不变（`E_PARSE_UNEXPECTED`）；默认语言版本仍 0.1。
5. **实现**：`src/core/parser.js` 的 `parseRuleGoalBlock`（0.4 识别目标间 `OR`，写入解析期临时标记 `OrGoal`）、`expandRuleBranches`（`containsOrMarker` / `expandDnf` / `dnfSequence` / `ifAlternatives`）；`OrGoal` 为解析期临时节点，不进持久 AST、规范化、analyzer、eval、prove。

### A.14.2 示例

```chalk
TABLE A { x Int PRIMARY KEY }; TABLE B { x Int PRIMARY KEY }; TABLE C { x Int PRIMARY KEY };
RULE Choice(x) { A(x) OR B(x) };
RULE Pos(x) { IF x > 0 { A(x) OR B(x) } ELSE { C(x) } };
RULE Nested(x) { A(x) IF x > 1 { B(x) } ELSE { C(x) } };
RULE Cross(x, y) { A(x), B(y) OR B(x), A(y) };
```

- **0.4**（`A: (1), (2); B: (2), (3); C: (0), (1), (5);`）：`Choice` 展开为 2 条同名规则，`Pos` 3 条，`Nested` 2 条，`Cross` 2 条；查询 `Choice` = `[[1],[2],[3]]`，`Pos` = `[[0],[1],[2],[3]]`，`Nested` = `[[1],[2]]`，`Cross` = `[[1,2],[1,3],[2,1],[2,2],[2,3],[3,1],[3,2]]`。
- **0.1–0.3**：`E_PARSE_UNEXPECTED`（`期望表达式，实际 'OR'`）；0.4 开头 / 结尾悬空 `OR` → `E_PARSE_EXPECTED`。

### A.14.3 测试

`tests/v0.4/run.js`（`t58-rm63.js`）T-58-01/02（与 T-58-04 同步断言）= 规则体析取正例（计数 / 查询 / `IF` 与 `OR` 组合 / 普通规则并存并集）与版本边界 / 悬空错误；`t60-r6.js` T-60-03 在 `examples-v0.4/tictactoe` 上以一条 `OR` 规则表达 8 条获胜线。

---

## A.15 S-15：受限批量写 E1（DEC-28 / RM-63；0.4 生效）

### A.15.1 规则

1. **S-15-01（条件与逐解执行）**：仅 0.4。操作（`OPERATION`）的 `EFFECTS` 非空且**每一条**效果都是 `add` 或 `del`（不含 `set`）时，`REQUIRES` 的多个不同解不再视为歧义，而是**逐解执行**：对每个解依次计算本解的 `WHERE` 赋值（`RANDOM` 仅在此处求值），并把本解的 `EFFECTS` 依次叠加到同一份草稿表上。`REQUIRES` 唯一解 / 无解（不可用）的行为与 0.1–0.3 相同。**含任一 `set` 效果**的操作仍遵循 0.1–0.3 的唯一绑定守卫：`REQUIRES` 对 `WHERE` / `EFFECTS` 引用变量不唯一 → `E_AMBIGUOUS_BINDING`。
2. **S-15-02（原子性、提交与幂等）**：整批视为**一次提交**——单次 `revision` 推进、**一条 diff**（按表聚合 `added` / `removed` / `changed`）、同一 `requestId` 幂等与回滚语义不变；任一解的效果失败（`add` 同键 `E_EFFECT_KEY_EXISTS`、`E_EFFECT_CONFLICT`、等 `E_EFFECT_*`；约束 / 不变量 `E_INVARIANT`）→ **整批回滚**（草稿丢弃，运行时与提交前一致，批内已叠加的效果也不落盘）；批内两解 `add` 同一键即 `E_EFFECT_KEY_EXISTS` 整批回滚。`dryRun` 仍报首解的 `available` 与首解 `bindings` 摘要（不模拟整批效果）。**0 新错误码 / 0 新关键字 / 0 新 Host 方法**。
3. **版本边界**：S-15 仅 0.4 生效；0.1–0.3 对所有操作保持唯一绑定守卫（同一模型在 0.3 下 `copyAll` → `E_AMBIGUOUS_BINDING`，且 `REQUIRES` 多解 — 即使全是 `add`/`del` — 仍拒绝）；默认语言版本仍 0.1。
4. **实现**：`src/runtime/runtime.js` 的 `_checkRequires`（`is04()` 下计算 `batchAllowed = effects.length > 0 && effects.every(e => e.op === 'add' || e.op === 'del')`，返回 `solutions` 列表）与 `_executeResolved`（按 `req.solutions` 逐解执行 `WHERE` 与 `_applyEffects` 到同一 `draft`，随后既有约束检查、`diffTables`、提交 / 回滚）；其余运行时路径（`dryRun`、`response`、幂等指纹、存档落盘）不变。

### A.15.2 示例

```chalk
SAVE TABLE Box { id Int PRIMARY KEY, v Int }
SAVE TABLE Log { id Int PRIMARY KEY, v Int }
SAVE TABLE Pair { id Int PRIMARY KEY, v Int }
OPERATION CopyAll(min: Int) {
  REQUIRES { Box(id, v), v >= min }
  EFFECTS { add Log(id, v) }
}
OPERATION RemoveAll(min: Int) {
  REQUIRES { Box(id, v), v >= min }
  EFFECTS { del Box(id) }
}
OPERATION MoveAll(min: Int) {
  REQUIRES { Box(id, v), v >= min }
  EFFECTS { add Pair(id, v), del Box(id) }
}
OPERATION BumpAll(min: Int) {
  REQUIRES { Box(id, v), v >= min }
  EFFECTS { set Box(id).v = v + 1 }
}
COMMAND copyAll(min: Int) -> CopyAll(min)
COMMAND removeAll(min: Int) -> RemoveAll(min)
COMMAND moveAll(min: Int) -> MoveAll(min)
COMMAND bumpAll(min: Int) -> BumpAll(min)
```

- **0.4**（`Box: (1,10), (2,20), (3,5); Log/Pair 空`）：
  - `copyAll(min=10)` → 提交，diff `Log added [[1,10],[2,20]]`（两解一条 diff，`revision 0→1`）；
  - `removeAll(min=10)` → 提交，diff `Box removed [[1,10],[2,20]]`；
  - `moveAll(min=10)` → 提交，一条 diff 同时含 `Box removed` 与 `Pair added`；
  - `bumpAll(min=10)`（含 `set`）→ `E_AMBIGUOUS_BINDING`；
  - `copyAll` 遇 `Log` 已含键 `[2]`（内容包预置 `Log: (2, 99)`）→ `E_EFFECT_KEY_EXISTS`，`Log` 仍 `[[2,99]]`（整批回滚）；
  - `dryRun copyAll(min=10)` → `status:'available'`、`bindings:{id:1,v:10}`（首解摘要）。
- **0.1–0.3**：`copyAll(min=10)` → `E_AMBIGUOUS_BINDING`（`REQUIRES 对变量 id 产生多组不同绑定`）。

### A.15.3 测试

`tests/v0.4/run.js`（`t58-rm63.js`）T-58-03/04 = 批量写正例（`copyAll` / `removeAll` / `moveAll` 的单 diff、单提交、幂等、`dryRun` 首解）、`bumpAll` 含 `set` 仍 `E_AMBIGUOUS_BINDING`、0.1–0.3 保持 `E_AMBIGUOUS_BINDING`、批内键冲突整批回滚。DEC-17/20 的 F1/F3 两段式前提不变（批量写不引入新原语，E2 多操作原子批未做）。

---

## A.16 S-16：L2 标准库约定（DEC-29 / RM-62；0.4 生效）

### A.16.1 规则

1. **S-16-01（文件、命名与形态）**：标准库位于仓库根 `lib/`，按主题一文件 **`lib/<topic>.chalk`**；每个文件是一个模块：`MODULE <topic>` + `EXPORT <模板名, ...>;` + 一个或多个 `TEMPLATE`。库文件**只导出模板**（生成器），不声明表数据、不声明运行时对象（操作 / 命令 / 枚举 / 约束由调用方 `APPLY` 生成或自行声明）。库**不自动装载**、不引入核心原语 / 关键字 / 错误码 / Host 方法。文档 `lib/README.md` 记约定、四模块清单与最小示例。
2. **导入与调用**：调用方显式 `IMPORT "<相对路径>/lib/<topic>.chalk" AS <alias>;`，以 0.4 限定模板名 `APPLY <alias>.<Tpl>(...)` 调用（S-11-02）；相对路径按书写文件解析为仓库 / 项目内路径；调用方可重复 `APPLY` 同一库模板（如四方向 `AdjacentTemplate` 生成同名规则并集）。0.1–0.3 写限定 `APPLY` 按 S-11-02 报 `E_PARSE_EXPECTED` 版本门控（库模板的字段块形参在 0.2 下亦按 S-08 报版本门控），冻结不改。
3. **vendored**：约定按「**vendored 库**」使用——需要时把 `lib/<topic>.chalk` 复制进项目随模型走（版本随仓库，不承诺跨版本 ABI）；库模板签名变化直接体现为调用方 `APPLY` 的形参 / 字段块检查错误（校验期暴露，无运行时魔法）。库不依赖 `MODULE` 自动装载或包管理器。
4. **首批四主题**：
   - **`lib/geo.chalk`**（`MODULE geo`）：`MoveTemplate($step, $rule)` 生成静态偏移表（`kind String, dx Int, dy Int, KEY (kind, dx, dy)`）与同值规则 `$rule(kind, dx, dy) { $step(kind, dx, dy) }`；`LogTemplate($log, $fields)` 生成历史日志存档表（`seq Int PRIMARY KEY, $fields`）。
   - **`lib/grid.chalk`**（`MODULE grid`）：`CellTemplate($cell, $fields)` 生成网格存档表（`x Int, y Int, $fields, KEY (x, y)`）；`AdjacentTemplate($near, $occupied, $dx, $dy)` 生成邻接规则（`$near(x, y, nx, ny) { $occupied(x, y), $occupied(nx, ny), nx = x + $dx, ny = y + $dy }`；多次 APPLY 四方向即得同名规则并集）。
   - **`lib/stage.chalk`**（`MODULE stage`）：`StageTable($state, $fields)` 生成阶段机状态存档表（`id Int PRIMARY KEY, phase String, round Int, $fields`）。
   - **`lib/resources.chalk`**（`MODULE resources`）：`ResourceTable($res)` 生成资源表（`owner Int, kind String, amount Int, KEY (owner, kind)`）；`ResourceRule($res, $rule)` 生成资源规则 `$rule(owner, kind, amount) { $res(owner, kind, amount) }`；`SettleTemplate($res, $op, $cmd)` 生成结算操作 `OPERATION $op(owner: Int, kind: String, delta: Int) { REQUIRES { $res(owner, kind, amount) amount + delta >= 0 } WHERE { next = amount + delta } EFFECTS { set $res(owner, kind).amount = next } }` 与命令 `COMMAND $cmd(owner: Int, kind: String, delta: Int) -> $op(owner, kind, delta)`。
5. **边界**：**0 新关键字 / 0 新错误码 / 0 新保留字 / 0 新 Host 方法**；库完全由既有 0.2 / 0.3 / 0.4 语言面书写（模板、字段块、限定名、边界比较）；`scripts/package-release-03.js` 打包白名单含 `lib` 与 `examples-v0.4`。
6. **实现**：`lib/geo.chalk`、`lib/grid.chalk`、`lib/stage.chalk`、`lib/resources.chalk`、`lib/README.md`；核心代码零改动（纯库文件）。

### A.16.2 示例

```chalk
MODULE app
IMPORT "../../lib/grid.chalk" AS grid;
IMPORT "../../lib/resources.chalk" AS res;
ENUM CellState { Hidden, Opened };
APPLY grid.CellTemplate(Cell, { state CellState, mine Bool });
APPLY grid.AdjacentTemplate(Near, Occupied, 1, 0);
APPLY res.ResourceTable(Wallet);
APPLY res.ResourceRule(Wallet, WalletRule);
APPLY res.SettleTemplate(Wallet, Pay, pay);
RULE Occupied(x, y) { Cell(x, y, _, _) };
```

- **0.4**：生成 `Cell(x:Int,y:Int,state:CellState,mine:Bool)` 存档表、`Near` 邻接规则（四次方向 APPLY 生成 4 条同名规则并集）、`Wallet(owner:Int,kind:String,amount:Int)` 存档表、`WalletRule` 规则、`Pay` 操作与 `pay` 命令；`pay(owner=1, kind="gold", delta=-50)` 余额不足 → `available:false` / `kind:'unavailable'`，`delta=-5` 时 `Wallet.amount 10→5`（diff `changed key [1,"gold"] column amount`）。
- **0.1–0.3**：限定 `APPLY grid.CellTemplate(...)` → `E_PARSE_EXPECTED`（`限定模板名（别名.模板名）需要语言版本 0.4（当前 0.3）…`）；0.2 下模板体字段块形参 `$fields` → 版本门控。完整样本见 `tests/v0.4/fixtures/t59/`、`examples-v0.4/minesweeper/`、`examples-v0.4/tictactoe/`。

### A.16.3 测试

`tests/v0.4/run.js`（`t59-lib.js`）T-59-01…03 = **3/3**：0.4 正例（geo + grid 生成表 / 列 / 复合键 / 四方向邻接规则并集、模板声明数 8、三条查询）、结算与版本边界（stage + resources：`pay` 写回与 `unavailable`、0.3 版本门控、空内容包通过）、约定与记录同步（五文件在位、四模块 `MODULE`+`EXPORT`+`TEMPLATE`、`lib/README.md` 约定词、0.3 发布包白名单含 `lib`、规范 S-16 / A.16、DEC-29、发布说明、ROADMAP、README、卷 B 逐字相等）；`t60-r6.js` T-60-02 以 `examples-v0.4/minesweeper` 验证 lib 在第六游戏样本上的复用。

---

## A.17 MCP 2026-07-28 协议合规修正（2027-01-01，ADR-0031；覆盖卷 B §17）

> 依据：[ADR-0031](../adr/0031-mcp-2026-07-28-conformance-round2.md)（第二轮总控审计 P0-1）。本节为规范性；与卷 B §17（MCP-01/MCP-03/MCP-07/MCP-12）冲突处以本节为准。不新增语言语义、Host API 方法、工具清单或错误码。

### A.17.1 规则

1. **A.17-01（缓存字段与分页）**：`server/discover`、`tools/list`、`resources/list`、`resources/read` 结果按 `CacheableResult` 必须携带 `ttlMs`（非负数字，毫秒）与 `cacheScope`（`"public"` 或 `"private"`）；分页结果无下一页时**省略** `nextCursor`（不得输出 `null`）。
2. **A.17-02（删除 `ping`）**：2026-07-28 已删除 `ping` 方法；调用 `ping` 按未知方法返回 JSON-RPC `-32601`（`data.code:"E_MCP_UNKNOWN_METHOD"`、`data.method:"ping"`）。请求 `_meta` 必填规则不变（覆盖 `server/discover`/`tools/list`/`tools/call`/`resources/*`）。
3. **A.17-03（工具结果错误语义）**：`tools/call` 成功返回 `isError:false`；工具执行/业务失败（Host 信封 `ok:false`，如 `E_ARG_*`、`E_STALE_REVISION`、`E_APPROVAL_REQUIRED`、`E_MCP_AUDIT_FAILED` 等）返回 `resultType:"complete"`、`isError:true`，并保留 `structuredContent` 的 13 字段 Host 信封与 `content[0].text`。工具参数 schema 校验失败、未知工具、缺少/非法 `_meta`、版本不符、缺客户端能力、资源不存在、限额等仍为 JSON-RPC error。
4. **A.17-04（MRTR 映射形状）**：`input_required` 的 `inputRequests` 为对象映射 `{ "elicit_<nonce12>": { "method": "elicitation/create", "params": { "mode": "form", "message": "…", "requestedSchema": { … } } } }`；重试的 `inputResponses` 为同键对象映射 `{ "elicit_<nonce12>": { "action": "accept", "content": { "decision": "accept" } } }`。客户端重试的 JSON-RPC `id` 必须与首调不同。
5. **A.17-05（缺失输入重发）**：重试未提供 `inputResponses` 或缺少对应键时，服务端消费旧 nonce 并**重新返回** `resultType:"input_required"`（新 `requestState` 与新 `inputRequests` 键），不返回错误；`inputResponses` 为非对象/数组等畸形结构返回 JSON-RPC `-32602`（`data.code:"E_MCP_INVALID_PARAMS"`、`data.field:"inputResponses"`、`data.reason:"invalid_type"`）；`decline`/`cancel`/不匹配仍返回 `E_APPROVAL_REQUIRED`（`data.reason:"declined"`/`"response_mismatch"`）。
6. **A.17-06（不变量）**：0 新错误码（104 行）、0 新保留字（`IF`/`ELSE`/`VIEWER`）、0 新 Host 方法（21）、13 字段信封、工具清单（只读 9 + 写 4）不变。
7. **A.17-07（可选 legacy `initialize` 适配层，opt-in，ADR-0033）**：默认关闭时行为同 A.17-01…06，逐字段不变（`initialize` 仍 `-32601`、缺 `_meta` 仍 `-32602`）。仅当启动参数 `--legacy-init` 或环境变量 `CHALK_MCP_LEGACY_INIT=1` 时启用：
   - `initialize` 在单个 stdio 连接内处理一次；支持版本列表 `2025-11-25`、`2025-06-18`、`2025-03-26`、`2024-11-05`，客户端请求其一则原样协商，否则回落到 `2025-11-25`；结果不带 `resultType` / `ttlMs` / `cacheScope` / `_meta`；重复 `initialize` → JSON-RPC `-32600`（`data.reason:"already_initialized"`）；`protocolVersion` 缺失/非字符串 → `-32602`。
   - legacy 会话内、未携带 2026-07-28 `_meta.protocolVersion` 的请求无需现代 `_meta`：`tools/list`、`tools/call`、`resources/list`、`resources/read` 复用现代处理器并裁剪 `resultType` / `ttlMs` / `cacheScope`；版本为 `2025-03-26` 或 `2024-11-05` 时再裁剪 `structuredContent`（`content[0].text` 仍为完整 Host 信封 JSON）；`ping` 返回 `{}`；其它方法 `-32601`。
   - legacy 受控写不弱化：写工具仍仅在 `--enable-write` 时注册；每次写调用复用前置检查与审计，客户端在 `initialize` 的 `capabilities.elicitation` 声明能力时，服务端在 `tools/call` 期间发 2025-era 服务端→客户端请求 `elicitation/create`（`id` 形如 `srv-N`，`params` 含 `message` 与 `requestedSchema`（`decision ∈ {accept,decline}`），不带 2026-07-28 的 `mode` 字段），仅 `action:"accept"` 且 `content.decision:"accept"` 且未超时/未过期才执行 Host 写方法；`declined` / `cancelled` / `timeout` / `elicitation_error` / `response_mismatch` / `expired` 及未声明能力（`client_capability_missing`）均返回工具结果 `isError:true`、`E_APPROVAL_REQUIRED`（`data.reason` 取对应值），状态不变。
   - 双代际共存：同一 `--legacy-init` 进程内携带现代 `_meta.protocolVersion` 的请求仍走 2026-07-28 现代路径（含 `server/discover`、缓存字段、MRTR），legacy 握手不影响现代客户端。
   - 不变量：0 新错误码（`data.reason` 为既有错误 `data` 的字符串字段，不新增错误码行）、0 新保留字、0 新 Host 方法、13 字段信封不变。

### A.17.2 测试与证据

`tests/mcp/run.js` 33/33（断言官方映射、缓存字段、`ping` 拒绝、`isError:true`、缺失输入重发与畸形 `inputResponses`；默认路径）、`tests/consistency/run.js` 18/18、`tests/conformance/run.js` 514/514；`tests/v0.4/t63-mcp-legacy-init.js` 10/10（T-63-01…10：默认关闭、握手与版本协商、legacy 只读全链路与裁剪、受控写 accept/decline/未声明能力/超时、双代际共存；`node tests/v0.4/run.js` 合计 58/58，含 T-64 示例集 5 项）；官方客户端 SDK 联调 `scripts/mcp-client-interop.mjs` 29/29（`docs/0.2/data/mcp-interop/interop-report.json`，legacy 证据 `docs/0.2/data/mcp-legacy-init/`）；独立探针 `docs/audit/2027-01-01/round2-mcp-probe-after.js` → `round2-mcp-probe-after.json`（官方映射重试执行成功、`ping` 返回 `-32601`、四类结果均带缓存字段、业务错误 `isError:true`）。

---

# 卷 B · v0.3 规范全文（逐字内嵌，0.3 内部发布 2026-12-31）

> 说明：以下为 CHALK-SPEC-v0.3.md（原链接 `CHALK-SPEC-v0.3.md` 已归档） 的**逐字副本**（不改一字、不调编号；其内部含 v0.3 的卷 A 增补条款与其卷 B v0.2 规范全文，v0.2 卷 B 再含 v0.1 冻结基线全文）。v0.4 的新增与变更条款见卷 A；卷 A 与卷 B 冲突处以卷 A 为准。卷 B 起止标记注释（`<!-- BEGIN SPEC-V0.3 … -->` 与 `<!-- END SPEC-V0.3 … -->`）各恰 1 处，块内文本与 `CHALK-SPEC-v0.3.md` 全文逐字相等（不改一字；由 `tests/r5/t52-visibility-lang.js` T-52-12 机器校验）。

<!-- BEGIN SPEC-V0.3 VERBATIM -->
# CHALK 语言与运行时规范 v0.3（0.3 规范版本）

SPEC-VERSION: 0.3
RELEASED: 2026-12-31（R4 收口；R4 后续 0.3 内部发布）
LANGUAGE-VERSION: "0.3"
BASE: docs/spec/CHALK-SPEC-v0.2.md（0.2 内部发布 2026-12-31；卷 B 逐字内嵌）
INCREMENT: docs/0.2/15-SPEC-0.3-S08-DRAFT.md（v1.2，R4 工作稿；R4-5 收口并入本文件）

> 状态：**v0.3 规范版本（内部发布，2026-12-31）**：R4-5 规范收口 + R4 后续 0.3 发布包（`scripts/package-release-03.js`）。0.x 期间属**内部版本，未对外发布**，不是 1.0、不是正式发布；版本口径见 [VERSIONING.md](../VERSIONING.md)（默认语言版本仍为 0.1）。
> 本文件是 CHALK 在 v0.3 的**单文件规范正文**：**卷 A** 为 0.3 增补条款（规范性、优先）；**卷 B** 为 v0.2 规范全文（逐字内嵌；卷 B 内含其卷 A 0.2 增补条款与其卷 B v0.1 冻结基线全文）。
> 判读优先级：卷 A（0.3 增补）> 卷 B 卷 A（0.2 增补条款）> 卷 B 卷 B（v0.1 冻结基线）；未被上层覆盖的条款继续有效。
> 机器校验：0.3 套件 `node tests-v0.3/run.js`（T-40-01…12 + T-41-01…06 + T-42-01…08，**26/26**）；R5 套件 `node tests/r5/run.js`（**34/34**）；0.2 套件 `node tests-v0.2/run.js`（**78/78**）；0.1 套件 `node scripts/run-all.js --with-verify`（**20/20**）。
> 来源：15 S-08 草案（原链接 `../0.2/15-SPEC-0.3-S08-DRAFT.md` 已归档）（R4 工作稿，保留为历史记录）、14 R4 立项书（原链接 `../0.2/14-R4-METAPROG-CHARTER.md` 已归档）、[ADR-0026](../adr/0026-r4-structured-field-block-args.md)（Accepted，2026-12-31）、R4 证据索引（原链接 `../0.2/data/r4/README.md` 已归档）、0.3 发布证据（原链接 `../0.2/data/release-0.3/README.md` 已归档）。

---

## 0. 本文件结构

| 卷 | 章节 | 内容 | 性质 |
|---|---|---|---|
| 卷 A | A.1–A.9 | 0.3 增补条款：范围与变更摘要、字段块实参语法（S-08-01）、表字段块形参（S-08-02）、展开语义（S-08-03）、卫生与作用域（S-08-04）、有界与错误码（S-08-05）、版本与存档（S-08-06）、测试互查、未纳入项、变更记录 | **规范性**；与卷 B 冲突处以卷 A 为准 |
| 卷 B | 0.2 全文 | v0.2 规范全文（`SPEC-VERSION: 0.2`，0.2 内部发布 2026-12-31）：其卷 A 为 0.2 增补条款（S-06 条件糖、S-07 标量边界函数、S-VER 版本策略、迁移要求、测试互查、未纳入项、变更记录），其卷 B 为 v0.1 冻结基线全文（164 条款 / 104 错误码 / Host API v1 21 方法 / 勘误 E-01…E-14 / 已知限制 LIM-01…LIM-12） | 逐字内嵌（2026-12-31），不改 |

---

# 卷 A · 0.3 增补条款（规范性）

## A.1 范围与变更摘要

### A.1.1 范围

0.3 相对 0.2 的新增语言表面与语义**仅限**：

1. **结构化字段块实参（S-08）**：`APPLY` 实参的第 4 种形态 `FieldBlock`（块内为表字段条目：列声明与键子句）；
2. **模板体表字段块形参（S-08）**：模板体内 `TABLE` / `SAVE TABLE` 字段列表条目位的 `$param` 占位项（可与字面列 / 键子句混写）；
3. 对应的**展开语义**（AST 层结构化拼接）、**卫生与作用域**、**有界与错误码**、**版本与存档**条款。

**0.3 是 0.2 的超集**：0.2 语言面（卷 B 卷 A 的 S-06 条件糖、S-07 标量边界函数与边界语义三分、S-VER 版本标识与 J1 + J3 兼容策略）在 0.3 下全部保留并同样生效；0.3 不新增关键字（保留字沿用 `IF` / `ELSE`）。

**不在 0.3 范围**（见 A.8）：条件 / 效果 / 语句块片段；编译期条件 / 迭代（RM-43，挂账）；通用宏（RM-44，挂账）；`TYPE` 结构值（DEC-13 / LIM-03 维持）；已定义表追加字段组（NB-08）；文本宏 / 二次解析（NB-03）；运行期求值 / `eval`（NB-01）；J2 双版本并存（DEC-16）；J3 离线重标工具（已由 R5-3 / RM-52 另行提供，不在 0.3 语言面）；0.3 示例迁移 / Rider 插件对 0.3 语法的支持（后续任务，不在 Gate R4）；0.3 发布包与发布说明属 R4 后续交付（已完成，见 A.7.5）。

**协议面不变**：Host API v1（21 方法）、MCP 工具面、Workbench 路由与权限、错误码集合（104 码）在 0.3 **均不新增、不修改**；**0 新错误码**、**0 新 Host API 方法**、关键字表保持 50 个（48 + `IF` / `ELSE`）。

### A.1.2 变更摘要

| 编号 | 变更 | 0.2 现状 | 0.3 规范 | 实现 |
|---|---|---|---|---|
| **S-08-01** | `APPLY` 字段块实参 | 实参只允许标识符 / 字面量 / `$param`；`{` → `E_PARSE_EXPECTED` | `ApplyArg` 第 4 形态 `FieldBlock`：`{` 表字段条目 `}`；条目与表体同形（`Ident TypeName [PRIMARY KEY]` / `KEY(...)`）；空块拒绝 | R4-2（`parser.js` / `ast.js`） |
| **S-08-02** | 模板体表字段块形参 | 表体列项 `$p` 只作列名 / 类型名 | 模板体内 `TABLE` / `SAVE TABLE` 字段列表条目位 `$p` 为块形参占位（可与字面列 / 键混写；每表至多一处；`$c $ty` 既有形态保留） | R4-2（`parser.js`） |
| **S-08-03** | 展开语义（结构化拼接） | 无 | 展开期在 AST 层按书写顺序拼入块内列与键；块可经 `$param` 转发；生成表与手写同字段表在下游不可区分 | R4-2（`template.js`） |
| **S-08-04** | 卫生与作用域 | TPL-08 卫生改名；`$p` 注入名不改名 | 块内列名 / 键名 / 类型名原样注入（调用方作用域）；模板体内同名声明已卫生改名、不捕获；诊断照 TPL-10 | R4-2（`template.js`） |
| **S-08-05** | 有界与错误码 | 16 / 200 / 2000；模板族 6 码 | 新增 `MAX_FIELD_BLOCK_ITEMS = 64`（每块书写条目数，含未使用块实参；超限 `E_TEMPLATE_LIMIT`）；每表至多一处块形参；既有 16 / 200 / 2000 保留；**0 新错误码** | R4-2（`template.js`） |
| **S-08-06** | 版本与存档 | `languageVersion: "0.2"`；J1 + J3 | `languageVersion: "0.3"`；0.3 写档 `"0.3"`；读 0.1 / 0.2 档 `E_SAVE_FORMAT`（J1）；J3 归 R5 / RM-52；存档信封不增字段；默认语言版本仍 0.1 | R4-2（`lang.js`） |

---

## A.2 S-08-01 / S-08-02：语法（0.3 生效）

### A.2.1 产生式

```ebnf
(* 在卷 B 的 TPL-01…03 基础上，仅扩两处既有产生式的可选形态；其余产生式不变 *)
ApplyArg      ::= Ident | Literal | "$" param | FieldBlock
FieldBlock    ::= "{" FieldItem ( Sep FieldItem )* [ Sep ] "}"
Sep           ::= "," | ";"                              (* 与表体一致，可省 *)
FieldItem     ::= Ident TypeName [ "PRIMARY KEY" ] | "KEY" "(" Ident ( "," Ident )* ")"

TableBodyItem ::= ColumnDecl | KeyClause | "$" param     (* 仅 TEMPLATE 体内的表声明可写 "$" param *)
```

- 以上两处扩展**仅在 0.3 语言版本下**生效（`src/core/lang.js` 的 edition `0.3` 与 `is03()` 门控）。
- 0.1 / 0.2 下 `APPLY T(X, { ... })` 与模板体 `TABLE $t { $fields }` 的解析路径不变，仍报既有 `E_PARSE_EXPECTED`（0.1 / 0.2 冻结面零改动，DEC-04）。

### A.2.2 字段块实参（S-08-01）

- **位置**：`FieldBlock` 只允许出现在 `APPLY` 实参位置（含模板体内嵌套 `APPLY` 的实参位置）。其他任何位置写 `{ ... }` 仍按既有规则处理（报既有 `E_PARSE_EXPECTED` 等错误码）。
- **条目形态**：块内条目与表体（`TableDecl`）条目同形——列声明 `名 类型 [PRIMARY KEY]`，或键子句 `KEY (列, …)`；条目间分隔符与表体一致（`,` / `;`，可省）。
- **标识符位置**：块内列名、类型名、键列名只接受标识符；**不接受** `$param`（调用点没有模板作用域）、字面量、枚举字面量或表达式；违规报 `E_PARSE_EXPECTED`，`span` 指向块内违规位置。
- **空块拒绝**：`{}`（无条目）报 `E_PARSE_EXPECTED`（消息「字段块至少需要一个字段或 KEY」），`span` 指向 `{`。
- **键条目**：块内列声明的 `PRIMARY KEY` 标志在展开期生成单列键（与手写表体 `id Int PRIMARY KEY` 的键生成口径一致，见 MDL-03 / MDL-06）；块内显式 `KEY(...)` 子句按书写顺序成为键条目。`PRIMARY KEY` 列的隐式键**不重复计数**于块条目数。
- **计数**：块条目数只数书写条目（列条目 + 显式 `KEY(...)` 条目），见 A.5。
- **偏差对照**：块内列 / 键生成后仍受 analyzer 既有语义约束（见 A.3.4）；S-08 不修改「每张表恰有一个功能键」等既有规则。

### A.2.3 表字段块形参（S-08-02）

- **位置**：在模板体（`TEMPLATE … BEGIN … END`）内的 `TABLE` / `SAVE TABLE` 字段列表中，条目位置的 `$p` 为**块形参占位**（解析为块模式的 `param` 引用节点）；该条目可与字面列、`KEY(...)` 子句混写，顺序即书写顺序。
- **每表至多一处**：同一表声明的字段列表中出现两处及以上块形参条目 → `E_TEMPLATE_ARG`（消息含「模板 T」与 `$p`，定位 `APPLY` 调用点 + 展开帧）。
- **与 0.2 兼容（消歧）**：`$p` 后紧跟另一个名称（标识符或 `$param`）时，仍按 0.2 既有形态解析为「参数列名 + 参数类型」（如 `TABLE $t { $c $ty }`）；块形参只在 `$p` 独立成条目（后接 `,` / `;` / `}` / `KEY` 等）时成立。0.2 合法写法在 0.3 下保持合法。
- **模板体外**：顶层表声明写 `$p` 仍报既有 `E_PARSE_UNEXPECTED`（模板参数只能出现在 `TEMPLATE` 体内）。0.1 / 0.2 下模板内表体 `$p` 维持卷 B 既有解析（列名 / 类型位置）。
- **位置约束**：作为块形参绑定的 `$p` 只能用于表字段列表条目位；若同一模板参数以字段块实参绑定而被用于名称位置、表达式位置、目标位置、`LIMIT` 位置、`APPLY` 目标模板名或 `KEY(...)` 键列引用 → `E_TEMPLATE_ARG`（见 A.5.2）。

### A.2.4 示例

```chalk
MODULE main

TEMPLATE StatsTable($name, $fields) BEGIN
  TABLE $name { $fields }
END

APPLY StatsTable(HeroStats, { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int })
APPLY StatsTable(BossStats, { id Int, hp Int, max_hp Int, atk Int, def Int, rage Int, KEY(id) })
```

要点：

- `HeroStats` 由 `PRIMARY KEY` 生成单列键 `id`；`BossStats` 由块内 `KEY(id)` 显式成键；两表列序均为块内书写顺序。
- 键写法**二者择一**：块内 `id Int PRIMARY KEY` 与块内 `KEY(id)` 不得并存，块内键与表体字面键（`PRIMARY KEY` / `KEY(...)`）同样不得并存——生成多个功能键会由 analyzer 既有规则报 `E_SEM_DUPLICATE`（「只允许一个功能键」，S-08 不改该规则）。
- 模板体 `TABLE $t { $fields }` 中 `$fields` 为块形参占位；若无键来源（块内与表体均无 `PRIMARY KEY` / `KEY`），analyzer 既有规则报 `E_SEM_NO_KEY`。

---

## A.3 S-08-03：展开语义（规范性）

装载期顺序不变（TPL-05）：`loadModules → expandModules → analyzeSystem`。字段块在**展开期**于 AST 层处理，**不拼字符串、不二次解析、不递归求值**（TPL-04 口径延续）。

1. **绑定**：`APPLY` 实参为 `FieldBlock` → 该形参绑定为块绑定（`{ kind: 'block', items }`）；模板体内嵌套 `APPLY` 的实参为 `$p`（参数引用）→ 复制外层绑定，**块转发合法**（如 `APPLY Inner($n, $fields)`），不复制源码文本、不重复解析；绑定阶段即检查块条目数上限（A.5.1，未使用的块实参同样检查）。
2. **表声明克隆**（`cloneDecl(TableDecl)`）：逐项处理表字段列表：
   - 字面列：列名按 R3 既有口径（局部名不改名）、类型名按卫生改名解析、`primary` 标志复制；按书写位置进入生成表 `columns`。
   - 块形参占位项：检查该形参绑定——非块绑定（标识符 / 字面量）→ `E_TEMPLATE_ARG`（「表字段位置需要字段块实参」）；块绑定 → 按块内书写顺序把条目克隆入生成表：
     - 列条目 → 生成 `ColumnDecl`（`name` / `type` 原样、`primary` 复制），追加到 `columns`；`primary` 为真时同时追加单列键条目 `{ columns: [name] }`；
     - 显式 `KEY(...)` 条目 → 追加键条目 `{ columns: [...] }`。
   - 生成表 `keys` 的顺序固定为：**块内键条目（按块内书写顺序，含 `PRIMARY KEY` 生成的单列键）在前 → 模板体字面键条目（按模板体书写顺序，含字面 `PRIMARY KEY` 与字面 `KEY(...)`）在后**；生成表 `columns` 的顺序为模板体字面列与块内列按书写位置交错后的顺序。
   - 拼入项的 `span` 保留**块内条目自身位置**（`APPLY` 实参里的字段 / `KEY` 位置），并带 `expandedFrom` 来源链；模板体字面列与字面键条目的 `span` 沿用 TPL-10（调用点）；整表 `span` 指向 `APPLY` 调用点。
3. **产物**：既有 `TableDecl`（`columns`、`keys`、`storage` 同模板体 `TABLE` / `SAVE TABLE`）。**生成表与手写同字段表在 analyzer / eval / prove / canonical / save 层等价且不可区分**；`FieldBlock` 与块模式 `param` 引用节点不残留到展开产物。
4. **下游零改动**：analyzer 既有校验（列重复、无键 / 空键、多键、键列重复、键列不存在、未知类型等，见卷 B MDL-03 与错误码全集）直接在生成表上生效；诊断经来源链透出模板前缀（「模板 T 展开产物: 」）与 `related` 展开帧（`expansion` + `template-decl`，TPL-10）。
5. **不改变既有键规则**：S-08 不改变「每张表恰有一个功能键」语义；块内 `PRIMARY KEY` 与显式 `KEY(...)` 并存、或块内键与表体字面键并存，生成的多个功能键仍由既有 analyzer 规则报 `E_SEM_DUPLICATE`；同表两处块形参条目在展开期报 `E_TEMPLATE_ARG`。

---

## A.4 S-08-04：卫生与作用域

- 块内**列名与键列名**是局部名：**原样注入、不改名**（与 TPL-08 局部名口径一致）。
- 块内**类型名**按**调用方模块作用域**解析：**原样注入、不参与模板卫生改名**（与 TPL-02 / TPL-03 标识符实参注入名不改名一致）。模板体内声明的同名顶层类型在展开期已被卫生改名为 `<Orig>__<Tpl>_<n>`，**不捕获**块内类型名；调用方书写不存在的类型 → 展开后 analyzer 报 `E_TYPE_UNKNOWN`（`span` 指向块内列条目）。
- 块实参内的类型名不属于模板参数名称空间：字段块不是模板体语句，不做模板内参数替换；其类型名即调用方书写的标识符。
- 生成物带既有来源链 `expandedFrom`（`template`、`frames`、`templateDecl`）；诊断消息前缀与 `related` 照 TPL-10（`related` 含 `expansion` 帧；语义错误另含 `template-decl`）。位置 / 形态错误定位 `APPLY` 调用点（含调用方参数名），模板名由 `related` 的 `expansion` 帧给出；模板级错误（同表两处块条目）消息含「模板 T」与 `$p`。

---

## A.5 S-08-05：有界与错误码

### A.5.1 限制常量（`src/sema/template.js`）

| 常量 | 值 | 适用 | 超限错误码 |
|---|---|---|---|
| `MAX_FIELD_BLOCK_ITEMS`（新增） | **64** | 每个字段块实参的**书写条目数**（列条目 + 显式 `KEY(...)` 条目；`PRIMARY KEY` 的隐式键不重复计数） | `E_TEMPLATE_LIMIT`（绑定处，含未使用的块实参；`span` 指向块 `{`，`related` 含外层展开帧） |
| `MAX_TEMPLATE_BODY` | 200 | 模板体语句数（不变） | `E_TEMPLATE_LIMIT` |
| `MAX_GENERATED_DECLS` | 2000 | 展开生成的顶层声明总数（不变） | `E_TEMPLATE_LIMIT` |
| `MAX_TEMPLATE_DEPTH` | 16 | 嵌套展开深度（不变；环优先 `E_TEMPLATE_CYCLE`） | `E_TEMPLATE_DEPTH` / `E_TEMPLATE_CYCLE` |

每张表声明至多一处块形参条目（v1 收敛，非常量）：两处及以上 → `E_TEMPLATE_ARG`。边界值（块 64 条目、体 200 语句、生成声明 2000 条、深度 16 层）均通过；越界一条（65 / 201 / 2001 / 17）报对应错误码。

### A.5.2 错误码映射（**0 新错误码**）

| 场景 | 错误码（沿用） | 阶段 / 定位 |
|---|---|---|
| 0.1 / 0.2 下写 `APPLY T(X, { ... })` 或模板体 `TABLE $t { $fields }` | `E_PARSE_EXPECTED` | load（解析）；现状不变（版本门控反证）；消息含当前版本与「请加 `--lang 0.3` 或设置 `CHALK_LANG=0.3`」提示（定位在块形参 / 块 `{`） |
| 0.3 下块实参形态非法（空块、缺类型、`$param` / 字面量作字段名等） | `E_PARSE_EXPECTED` | load；`span` 指向块内违规位置（空块指向 `{`） |
| 块实参用于名称位置（表名 / 类型名 / 规则名等） | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧；消息「名称位置需要标识符实参，实际是字段块」 |
| 块实参用于表达式 / 目标位置 | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧（「表达式位置 / 目标位置需要标识符或字面量实参，实际是字段块」） |
| 块实参用于 `LIMIT` 位置 | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧（「LIMIT 位置需要非负整数实参」） |
| 块实参作 `APPLY` 目标模板名 | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧（「APPLY 的目标模板名必须为标识符实参」） |
| 块实参用于 `KEY($fields)` 等键列引用 | `E_TEMPLATE_ARG` | load；按名称位置口径 |
| 标识符 / 字面量实参绑定到表字段块位置 | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧（「表字段位置需要字段块实参，实际是标识符 / 字面量」） |
| 同一表体内出现多处块形参条目 | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧（「表字段列表只能出现一处字段块形参」） |
| 模板体使用了未声明的参数（含块形参） | `E_TEMPLATE_ARG` | load；不变 |
| 字段块条目数 > 64 | `E_TEMPLATE_LIMIT` | load；绑定处（含未使用的块实参） |
| 模板体 > 200 / 生成声明 > 2000 / 深度 > 16 / 环 | `E_TEMPLATE_LIMIT` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_CYCLE` | load；不变 |
| 生成表列重复 / 多键 / 键列重复 | `E_SEM_DUPLICATE` | load（sema）；`span` 指向块内条目或调用点；`related` 展开帧 |
| 生成表无键 / 键列为空 | `E_SEM_NO_KEY` | load（sema）；同上 |
| 块内类型名不存在 | `E_TYPE_UNKNOWN` | load（sema）；`span` 指向块内列条目 |
| 键列引用不存在的列 | `E_SEM_UNDEFINED` | load（sema）；`span` 指向生成表（`APPLY` 调用点） |

**不新增**：关键字（50 个不变：48 + `IF` / `ELSE`）、错误码（104 个不变）、Host API 方法（21 个不变）、MCP 工具、Workbench 路由。

---

## A.6 S-08-06：版本与存档

### A.6.1 版本标识

| 字段 / 对象 | 0.1 值 | 0.2 值 | 0.3 值 | 说明 |
|---|---|---|---|---|
| `languageVersion`（存档顶层 / 工作区模型） | `"0.9-r1"` | `"0.2"` | **`"0.3"`** | 严格相等比对；`format`（`"chalk-save"`）、`formatVersion`（`1`）、`schemaVersion`（缺省 `1`）、`systemVersion` **不变**；存档信封**不增字段** |
| 规范文件 | `CHALK-SPEC-v0.1.md`（FROZEN 2026-12-27） | `CHALK-SPEC-v0.2.md`（内部发布） | **本文件**（SPEC-VERSION 0.3，单文件：卷 A S-08 + 卷 B v0.2 逐字内嵌） | 0.1 / 0.2 规范文本不动（DEC-04） |
| 产品版本 | 0.1 | 0.2（内部发布） | 0.3（**内部发布**，2026-12-31：R4-5 规范收口 + R4 后续 0.3 发布包；不是 1.0、不是正式发布，见 [VERSIONING.md](../VERSIONING.md)） | 默认语言版本仍 **0.1** |

**实现接触点**：版本单一来源 `src/core/lang.js`（`EDITIONS['0.3'] = { id: '0.3', languageVersion: '0.3', reserved: ['IF', 'ELSE'] }`）；`is02()` 语义为「具备 0.2 语言面」（0.2 / 0.3 为真、0.1 为假），新增 `is03()`（仅 0.3 为真，用于字段块解析 / 展开门控）；`src/persist/save.js`、`src/sema/analyzer.js`、`src/core/loader.js`、`src/host/api.js` 均读它。选择入口：CLI `--lang 0.3`、环境变量 `CHALK_LANG=0.3`、Host `createHost({ lang: '0.3' })`；**默认 0.1**；一个进程只跑一个语言版本（**不做** J2 双版本并存，DEC-16）。

### A.6.2 存档兼容（J1；J3 由 R5-3 / RM-52 提供）

- **J1**：0.3 引擎读 `languageVersion` 为 `"0.9-r1"`（0.1 档）或 `"0.2"`（0.2 档）的存档 → `save.load` / `save.replay` 一律 `E_SAVE_FORMAT`（「不支持的 languageVersion」），位于 SAVE-02 固定校验顺序的「版本」步（先于契约 / 校验和）；不新增错误码。
- **J3（离线重标工具）**：语义未变的 0.2 档离线重标为 `"0.3"` 并重算 `checksumOf` 后，0.3 引擎可读；工具由 **R5-3 / RM-52** 另行提供（`src/persist/relabel.js` + 独立离线脚本 `scripts/save-relabel.js`，不经 Host/CLI；允许表 `0.2→0.3`、`0.2→0.4`、`0.3→0.4`；`0.1→0.2+` 与降级 `E_MIGRATION_OP`），**不属于 0.3 语言面**。
- **语义已变档不自动迁移**：改按 0.3 规则重建后新建档；`save.migrate` 只做 6 类表数据 op，不做语言版本迁移。
- **新写档**：0.3 引擎写出的存档 `languageVersion` 恒为 `"0.3"`。
- **内容包**：`.chalkc` 无 `languageVersion` 字段（PKG-01）；0.1 / 0.2 内容包是纯数据，0.3 引擎按 0.3 语言装载，无需版本处理。
- **0.3 无新增迁移工作**：0.1 / 0.2 的示例、测试、文档、发布包均不改（DEC-04）；0.3 语法仅在 0.3 下可用，不需迁移既有示例。

### A.6.3 反向兼容格（3 引擎 × 3 档）

| 引擎 \ 存档 | 0.1 档（`"0.9-r1"`） | 0.2 档（`"0.2"`） | 0.3 档（`"0.3"`） |
|---|---|---|---|
| **0.1 引擎** | 通过（J0 基线） | `E_SAVE_FORMAT` | `E_SAVE_FORMAT` |
| **0.2 引擎** | `E_SAVE_FORMAT`（J1） | 通过（0.2 新写档恒为 `"0.2"`） | `E_SAVE_FORMAT` |
| **0.3 引擎** | `E_SAVE_FORMAT`（J1）；J3 重标后（仅语义未变档）可通过 | `E_SAVE_FORMAT`（J1）；J3 重标后（仅语义未变档）可通过 | 通过（0.3 新写档恒为 `"0.3"`） |

### A.6.4 版本纪律

- 0.1 冻结面（`docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、0.1 golden）与 0.2 冻结面（`docs/spec/CHALK-SPEC-v0.2.md`、`tests-v0.2/`、`examples-v0.2/`、0.2 发布物料、Rider 插件 0.2.1）均不动（DEC-04）；0.1 套件保持 20/20、0.2 套件保持 78/78 可复跑。
- 0.3 使用独立测试套件 `tests-v0.3/`；0.3 发布包与发布说明由 R4 后续交付（`scripts/package-release-03.js` → `dist/chalk-0.3.0/` + `.zip` + `MANIFEST.json`；包自包含：`docs` 全量 + `tests/r5` + `prototypes` + 手册页，不含 `docs/audit`；在 zip 解压副本上冒烟 10 步）；证据 `docs/0.2/data/release-0.3/`；0.3 示例迁移 / Rider 插件 0.3 语法支持仍为后续任务（A.8），不改动 0.1 / 0.2 物料。

---

## A.7 测试互查（条款 ↔ 测试）

> 0.3 套件入口 `node tests-v0.3/run.js`（独立于 0.1 `tests/` 与 0.2 `tests-v0.2/`）。编号定稿不改号，新增用例用递增号。测试骨架与落点映射见 rm42-landing-map.md（原链接 `../0.2/data/r4/rm42-landing-map.md` 已归档）。

### A.7.1 门槛

| 编号 | 门槛 | 现状（R4 收口，2026-12-31） |
|---|---|---|
| **G-0.1** | 0.1 套件 `node scripts/run-all.js --with-verify` 保持 **20/20**（0.1 冻结面不动；DEC-04） | 已满足（20/20） |
| **G-0.2** | `node scripts/check-doc-links.js` 0 断链、`node scripts/scan-no-game-terms.js` 0 命中 | 已满足（见 R4 证据索引（原链接 `../0.2/data/r4/README.md` 已归档） §6） |
| **G-0.3** | conformance 514/514、r4 225/225 | 已满足（0.1 套件内复跑） |
| **G-0.4** | 0.2 套件 `node tests-v0.2/run.js` 保持 **78/78**（0.2 冻结面不动） | 已满足（78/78） |
| **G-0.5** | 0.3 套件 `node tests-v0.3/run.js`：T-40-01…12、T-41-01…06 与 T-42-01…08 全过 | 已满足（**26/26**：T-40 12 + T-41 6 + T-42 8；T-42 为 R4 后续 0.3 发布包校验） |

### A.7.2 S-08 结构化字段块实参（T-40）

| 编号 | 断言要点 | 条款 | 状态 |
|---|---|---|---|
| **T-40-01** | 语法正例：`TEMPLATE T($t,$f) BEGIN TABLE $t { $f } END` + `APPLY T(X,{ id Int PRIMARY KEY, hp Int, atk Int })` → valid，列序 `id,hp,atk`、键 `id`；`SELECT` 可读（0.3） | S-08-01 / 03 | 已建（`t40-fieldblock.js`） |
| **T-40-02** | 键条目：块内 `KEY(a,b)` 与 `PRIMARY KEY`；`TABLE $t { id Int PRIMARY KEY, $f }` 与 `TABLE $t { id Int, $f, KEY(id) }` 混写形态的列序 / 键顺序；`PRIMARY KEY` 与显式 `KEY` 并存仍 → `E_SEM_DUPLICATE`（既有 R1 规则，S-08 不改） | S-08-01 / 02 / 03 | 已建 |
| **T-40-03** | `SAVE TABLE $t { $f }` 生成存档表；CLI 执行-存档-加载-重放与宿主打开存档一致（I3 / I4） | S-08-02 / 03 / 06 | 已建 |
| **T-40-04** | 多次 `APPLY`、同模板不同块、`ident` + `block` + 字面量实参混用；卫生序号独立；`$c $ty` 参数列名 / 类型形态保留 | S-08-02 / 03 / 04 | 已建 |
| **T-40-05** | 嵌套转发 `APPLY Inner($n,$f)`；外层 / 内层卫生改名独立；块只解析一次（AST 仅一处 `FieldBlock`） | S-08-03 / 04 | 已建 |
| **T-40-06** | 结构化白盒：AST 含 `FieldBlock`（`items` = 列声明 / `KeyClause`）；模板体 `$f` 为块形参；无字符串拼接 / 二次解析路径；块实参用于名称 / 表达式 / `LIMIT` 位 → `E_TEMPLATE_ARG` | S-08-01 / 02 / 03 / 05 | 已建 |
| **T-40-07** | 参数形态错误：`ident` / 字面量传字段位 → `E_TEMPLATE_ARG`；块传名称位 → `E_TEMPLATE_ARG`；表体两处块条目 → `E_TEMPLATE_ARG`；空块 → `E_PARSE_EXPECTED`；位置 / 形态错误消息含参数名、模板名由 `related` 的 `expansion` 帧给出，模板级错误消息含「模板 T」与 `$p`；`related` 含 `expansion`（语义错误另含 `template-decl`） | S-08-01 / 02 / 05 | 已建 |
| **T-40-08** | 限制边界：块 64 通过、65 → `E_TEMPLATE_LIMIT`（未使用块实参也检查）；体 200 / 201、生成声明 2000 / 2001、深度 16 / 17、环保持原码 | S-08-05 | 已建 |
| **T-40-09** | 语义错误透出：重复列 / 未知类型 / 无键 / 未声明键列 / 键列重复 → 对应 `E_SEM_*` / `E_TYPE_UNKNOWN`；`span` 与 `related` 符合 TPL-10 | S-08-03 / 04 / 05 | 已建 |
| **T-40-10** | 版本门控：同源 0.3 通过；0.1 / 0.2 被拒（`E_PARSE_EXPECTED`，消息含 `--lang 0.3` 与当前版本 `0.1` / `0.2`；表体块形参与 `APPLY` 字段块两条路径均提示）；入口 `--lang` / `CHALK_LANG` / `createHost({lang})`；0.1 模板样本与 0.2 代表夹具（条件糖 `t06/sugar.chalk`、边界函数 `t07/hp.chalk`）在 0.3 下仍通过（0.3 ⊇ 0.2） | S-08-01 / 02 / 06 | 已建 |
| **T-40-11** | 统一识别 I1–I5：规则引用生成物 / 否定 + 分层 / 视图 / 约束 `E_INVARIANT` / 操作与命令改表 / 宿主 API 信封 / `prove` / `workspace.open` 与摘要计数 | S-08-03 | 已建 |
| **T-40-12** | 确定性与等价：同模型两次装载 canonical 字节一致；字段块生成表与手写同字段表规范化结果逐项一致（去 `span` / `expandedFrom`） | S-08-03 / 04 | 已建 |

### A.7.3 合规要点（I1–I5）

| 编号 | 要求 | 断言载体 |
|---|---|---|
| **I1** 规则引用生成物 | 规则原子引用字段块生成的表并派生 | T-40-11（`Strong`、`prove`） |
| **I2** 查询 / 视图 | 列名 / 列序 = 块内书写顺序；`VIEW` 可封装生成表 | T-40-01、T-40-11 |
| **I3** 约束 / 操作 / 命令 | `CONSTRAINT` 对生成表（含 `SAVE TABLE`）生效并回滚 `E_INVARIANT`；`OPERATION` / `COMMAND` 可写生成表 | T-40-03、T-40-11 |
| **I4** 宿主 API | `query.run` / `analyze.prove` / `command.execute` 经 Host 信封；`workspace.open` / `validate` 摘要计数含生成物 | T-40-11 |
| **I5** 分层 / 否定 / 限制 | 生成表参与依赖分层与否定安全；限制 16 / 200 / 2000 与 64 对生成物同等生效 | T-40-08、T-40-11 |

### A.7.4 规范收口与发布校验（T-41）

> 用例文件 `tests-v0.3/t41-release.js`（R4-5，照 RM-35 的 T-35 模式）。

| 编号 | 断言要点 | 条款 / 对象 | 状态 |
|---|---|---|---|
| **T-41-01** | 单文件规范：头部标记（`SPEC-VERSION: 0.3` / `RELEASED` / `LANGUAGE-VERSION: "0.3"`）+ 卷 A / 卷 B 标记唯一 + 卷 B 与 `CHALK-SPEC-v0.2.md` 全文逐字相等 | 本文件 | 已建 |
| **T-41-02** | 卷 A 条款要点：A.1–A.9 齐备；S-08-01…06、EBNF、`FieldBlock`、`MAX_FIELD_BLOCK_ITEMS`、64、错误码映射、0 新错误码、J1 + J3、T-40 / T-41 互查 | S-08-01…06 | 已建 |
| **T-41-03** | `RELEASE-NOTES-v0.3.md`：内部发布口径（内部版本 / 未对外发布 / 不是 1.0 / 不是正式发布）、交付、快速开始、0.2 → 0.3 启用与迁移、验证结论、已知限制、证据索引；关键链接目标存在 | 发布说明 | 已建 |
| **T-41-04** | 版本口径与状态同步：`VERSIONING` / `README` / `docs/README` / `docs/0.2/README` / `10-ROADMAP` / `14` / `15` / `GOALS` / `data/r4/README` / `rm42-summary.json`；`src/cli.js` 用法 `--lang <0.1|0.2|0.3|0.4>`；默认仍 0.1；CLI 三快修回归：`explain` 文本渲染（可用/不可用均无 `undefined`）、未知旗标拒绝（`--visiblity` → `E_ARG_TYPE`；`--visibility` 仍识别）、`--lang` 版本门控提示（0.1 / 0.2 含 `--lang 0.3` 与当前版本） | S-08-06 | 已建 |
| **T-41-05** | 冻结面保持：v0.1 规范 164 条款 / `FROZEN`；v0.2 规范 `SPEC-VERSION: 0.2` 且卷 B 与 v0.1 逐字相等；`RELEASE-NOTES-v0.2.md` 未改；`examples/`、`examples-v0.2/`、`tests/`、`tests-v0.2/`、`tests-v0.3/` 在位；默认语言版本 0.1 | DEC-04 | 已建 |
| **T-41-06** | Gate R4 证据：`rm42-summary.json` 的 `gateR4` 判据全达成、`release` 记录与 `followUps`；`rm42-landing-map.md` / `rm42-v03-suite.txt` 在位；`14` §8.1 检查单全勾；路线图含 Gate R4 达成判定 | Gate R4 | 已建 |

### A.7.5 0.3 发布包与发布校验（T-42，R4 后续）

> 用例文件 `tests-v0.3/t42-package.js`（R4 后续：0.3 内部发布，照 RM-35 的 T-35 模式）。

| 编号 | 断言要点 | 条款 / 对象 | 状态 |
|---|---|---|---|
| **T-42-01** | `RELEASE-NOTES-v0.3.md`：内部发布口径（内部发布 / 内部版本 / 未对外发布 / 不是 1.0 / 不是正式发布）、交付、快速开始、0.2 → 0.3 启用与迁移、验证结论、已知限制、证据索引；关键链接目标存在 | 发布说明 | 已建 |
| **T-42-02** | 发布包：`scripts/package-release-03.js --out <tmp> --no-smoke --json` 退出 0；MANIFEST `schema: chalk-release-package/1` / `name: chalk` / `version: 0.3.0` / `releaseVersion: 0.3` / `releaseStatus: internal-release` / `languageVersions.default: 0.1` / `available: ["0.1","0.2","0.3"]` / `layout` / `verify`；逐文件 SHA-256 与 `filesDigest` 重算；必含与排除（自包含 `docs` 全量（含 0.2 证据）/ `tests/r5` / `prototypes` / 手册页；不含构建产物 / `.tmp-` / `docs/audit`）；`layout` 增 `testsR5` / `docs` / `prototypes`，`verify` 增 `suiteR5` / `docLinks`；zip 条目 = 文件数 + MANIFEST（前缀 `chalk-0.3.0/`） | 发布包 | 已建 |
| **T-42-03** | 包内冒烟：0.1 validate（`"0.9-r1"`）、0.2 validate（battle rules 7 / constraints 0 / `"0.2"`）、0.3 validate（`base-block` 字段块夹具：静态表 1 / 存档表 1 / 规则 2 / 约束 1 / 操作 2 / 命令 2）、0.3 `execute take`（`Bag.count 2→1`，`committed`）、`demo-boundary-02` 通过；另：包内 `docs/manual/workbench.html` 在位、包内 `check-doc-links` 0 断链、包内 0.3 核心套件（T-40 + T-41）18/18 | 发布包 | 已建 |
| **T-42-04** | 打包脚本 CLI：`--help` 用法含本脚本名；带冒烟实跑输出 `PACK PASS` + `PACK SMOKE` 10 步全 ok（5 步既有 + `suite-v0.2` / `suite-r5` / `suite-v0.3-core` / `doc-links` / `manual-html`；冒烟在 zip 解压副本上跑）；拒绝覆盖非本脚本产物目录 | 脚本行为 | 已建 |
| **T-42-05** | 版本口径与状态同步：`VERSIONING`（§9 0.3 内部发布）/ `README` / `docs/README` / `docs/0.2/README` / `10-ROADMAP` / `GOALS` / `RELEASE-NOTES-v0.4` / `tests-v0.3/README` / `tests/r5/README`；默认仍 0.1 | S-08-06 / 发布物料 | 已建 |
| **T-42-06** | 0.1 / 0.2 冻结面保持：v0.1 规范 164 条款 / `FROZEN`；v0.2 规范卷 B 与 v0.1 逐字相等；`RELEASE-NOTES-v0.2.md` 未改；`scripts/package-release.js` 仍不含 0.3 物料；0 新错误码（104 行）；既有套件与夹具在位 | DEC-04 | 已建 |
| **T-42-07** | 0.2 发布物料可复建：`scripts/package-release.js` 仍产出 `chalk-0.2.0`（`available: ["0.1","0.2"]`、无 0.3 规范 / 说明、zip 条目 = 文件数 + 1） | 0.2 冻结物料 | 已建 |
| **T-42-08** | 证据与发布收口：`docs/0.2/data/release-0.3/` 的 `rel03-summary.json` / `rel03-pack.txt` / `rel03-v01-full-reg.txt` / `rel03-v02-suite.txt` / `rel03-self-in-package.txt` / `rel03-landing-map.md` / `README.md` 在位有内容（`rel03-self-in-package.txt` 含解压副本 26/26、78/78、34/34、20/20、`broken=0` 汇总行）；summary 记 0.3 套件 26/26（12 / 6 / 8）、0.2 78/78、0.1 全量 20/20、R5 34/34；`packageSelfCheck` 记解压副本 10 步冒烟与包内 0.3 26/26、0.2 78/78、R5 34/34、全量 20/20、文档链接 0 断链、手册页 | 证据 | 已建 |

---

## A.8 未纳入 0.3 的项

| 项 | 状态 | 决策 / 去向 |
|---|---|---|
| 条件 / 效果 / 语句块片段（字段块以外的块形实参） | 不做 | 14 §2.2 非目标；R4 只做字段块 |
| 编译期条件 / 迭代 | 挂账 | RM-43（复核条件见 14 §2.2 / 10-ROADMAP（原链接 `../0.2/10-ROADMAP.md` 已归档）） |
| 通用宏 | 挂账 | RM-44（同上） |
| `TYPE` 结构值 | 不做（维持 0.1 口径） | DEC-13 / LIM-03（`TYPE` 仅登记类型名） |
| 已定义表追加字段组 | 不做 | NB-08（只增不改）；S-08 仅用于新建表 |
| 文本宏 / 二次解析 | 不做 | NB-03；全程 AST 结构化替换 |
| 运行期求值 / `eval` | 不做 | NB-01 |
| 图灵完备 / 无界展开 | 不做 | NB-02 / NB-05；静态有界（64 / 200 / 2000 / 16） |
| J2 双版本并存 | 不做 | DEC-16（单进程单版本） |
| J3 离线重标工具 | 不在 0.3 语言面（已另行提供） | R5-3 / RM-52：`src/persist/relabel.js` + `scripts/save-relabel.js`（仅 `0.2→0.3` / `0.2→0.4` / `0.3→0.4` 语义未变升档） |
| 可见性 / 隐藏信息 | 未纳入 0.3 | R5-1 H1 宿主读时过滤已落地（语言层零改动）；R5-2 H2 语言谓词为 0.4 edition（0.3 不含） |
| 0.3 发布包 | 已完成（R4 后续，0.3 内部发布） | `scripts/package-release-03.js` → `dist/chalk-0.3.0/` + `.zip` + `MANIFEST.json`；包自包含（`docs` 全量 + `tests/r5` + `prototypes` + 手册页）+ zip 解压副本冒烟 10 步；`RELEASE-NOTES-v0.3.md`；T-42 8/8；证据 `docs/0.2/data/release-0.3/` |
| 0.3 示例迁移 / Rider 插件 0.3 语法支持 | 后续任务 | 不在 Gate R4（14 §2.2 / §7）；0.3 语法暂仅 CLI / Host 核心支持 |
| 0.1 / 0.2 冻结面文本或行为修改 | 禁止 | DEC-04 |

---

## A.9 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | R4-0 立项 | 14 立项书（原链接 `../0.2/14-R4-METAPROG-CHARTER.md` 已归档） + [ADR-0026](../adr/0026-r4-structured-field-block-args.md)（Proposed）；只落文档不改 `src/` |
| 2026-12-31 | R4-1 / R4-2 | ADR-0026 Accepted；15 草案 v1.0；0.3 edition + 字段块实参实现（`lang.js` / `ast.js` / `parser.js` / `template.js` 4 文件 +130/−15 行）；探针 23/23；0.1 20/20、0.2 78/78 |
| 2026-12-31 | R4-3 | `tests-v0.3/` 正式套件 T-40-01…12：**12/12**（`rm42-v03-suite.txt`）；落点映射 `rm42-landing-map.md` |
| 2026-12-31 | R4-4 | RM-45 三臂成本对照（09 §12（原链接 `../0.2/09-EXPRESSION-COST.md` 已归档）、rm45-cost.md（原链接 `../0.2/data/r4/rm45-cost.md` 已归档））；08 风格改动面统计回填 |
| 2026-12-31 | **R4-5 0.3 规范收口** | 本文件建立：卷 A 承载 S-08-01…06（语法 / 展开 / 卫生 / 有界与错误码 / 版本与存档 / 测试互查 / 未纳入项）；卷 B 逐字内嵌 v0.2 规范全文（含其 v0.1 冻结基线）；`RELEASE-NOTES-v0.3.md`；`src/cli.js` 用法 `--lang <0.1|0.2|0.3>`；`tests-v0.3/` 增 T-41 发布校验（6 用例），0.3 套件 **18/18**；15 号草案 v1.3 修正示例并标注收口；**Gate R4 达成** |
| 2026-12-31 | **R4 后续：0.3 发布包（0.3 内部发布）** | 新增 `scripts/package-release-03.js`（`dist/chalk-0.3.0/` + `.zip` + `MANIFEST.json`，打包后冒烟 5 步：0.1 / 0.2 / 0.3 validate + 0.3 字段块命令执行 + 0.2 边界演示）与 `tests-v0.3/t42-package.js`（T-42-01…08），0.3 套件 **26/26**；`RELEASE-NOTES-v0.3.md` 改为**内部发布**口径；本文件头部 / A.1.1 / A.6.1–A.6.4 / A.7.1 / A.7.4 / A.7.5 / A.8 同步（卷 B 逐字内嵌不动）；J3 由 R5-3 / RM-52 提供；版本口径与状态同步（`VERSIONING.md` §9、README / docs README / 0.2 README / ROADMAP / GOALS / `RELEASE-NOTES-v0.4`）；证据 `docs/0.2/data/release-0.3/`；0.1 / 0.2 冻结面与 0.2 发布物料不变（0.2 套件 78/78、0.1 全量 20/20、R5 34/34） |
| 2026-12-31 | **R4 后续：发布包自包含（独立审计 P0 修复）** | 0.3 发布包补齐 `docs` 全量（不含 `docs/audit`）/ `tests/r5` / `prototypes` / 少量归档与 CI 文件；冒烟改为在 zip 解压副本上跑 10 步（5 步既有 + 包内 0.2 套件 78/78 + R5 套件 34/34 + 0.3 核心套件 18/18 + 文档链接 0 断链 + Workbench 手册页在位）；`MANIFEST` `layout` 增 `testsR5` / `docs` / `prototypes`，`verify` 增 `suiteR5` / `docLinks`；T-42-02/03/04/08 断言同步（自包含、10 步冒烟、`packageSelfCheck`）；解压后 `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests/r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链；证据 `docs/0.2/data/release-0.3/`；`tests-v0.3/lib/harness.js` 清理改整树 `rmSync`；0.1 / 0.2 冻结面与 0.2 发布物料不变 |

---

# 卷 B · v0.2 规范全文（逐字内嵌，0.2 内部发布 2026-12-31）

> 说明：以下为 CHALK-SPEC-v0.2.md（原链接 `CHALK-SPEC-v0.2.md` 已归档） 的**逐字副本**（不改一字、不调编号；其内部含 v0.2 的卷 A 增补条款与其卷 B v0.1 冻结基线全文）。v0.3 的新增与变更条款见卷 A；卷 A 与卷 B 冲突处以卷 A 为准。

<!-- BEGIN SPEC-V0.2 VERBATIM -->
# CHALK 语言与运行时规范 v0.2（0.2 内部发布）

SPEC-VERSION: 0.2
RELEASED: 2026-12-31（0.2 内部发布）
LANGUAGE-VERSION: "0.2"
BASE: docs/spec/CHALK-SPEC-v0.1.md（FROZEN 2026-12-27；卷 B 逐字内嵌）
INCREMENT: docs/0.2/13-SPEC-0.2-DRAFT.md（v1.0，R1 定稿；R3 收口并入本文件）

> 状态：**v0.2 内部发布（R3 收口，2026-12-31）**。0.x 期间属**内部发布**，不是 1.0、不是正式发布；对外口径见 [VERSIONING.md](../VERSIONING.md)。
> 本文件是 CHALK 在 v0.2 的**单文件规范正文**：**卷 A** 为 0.2 增补条款（规范性、优先）；**卷 B** 为 v0.1 冻结基线全文（逐字内嵌，164 条条款编号不变，DEC-04）。
> 判读优先级：卷 A > 卷 B；卷 B 未被卷 A 覆盖的部分继续有效。
> 机器校验：0.2 套件 `node tests-v0.2/run.js`（T-14 / T-06 / T-07 / T-31 / T-32 / T-33 / T-35，**78/78**）；0.1 套件 `node scripts/run-all.js --with-verify` 保持 **20/20**；发布包 `node scripts/package-release.js`。
> 发布材料：RELEASE-NOTES-v0.2.md（原链接 `../RELEASE-NOTES-v0.2.md` 已归档）、13 号规范版本草案（原链接 `../0.2/13-SPEC-0.2-DRAFT.md` 已归档）（R1 定稿原件，保留为历史工作稿）。

---

## 0. 本文件结构

| 卷 | 章节 | 内容 | 性质 |
|---|---|---|---|
| 卷 A | A.1–A.8 | 0.2 相对 v0.1 的增补条款：范围与变更摘要、条件糖（S-06）、标量边界函数（S-07）、版本标识与 0.1 兼容（S-VER）、迁移要求、测试互查、未纳入项、变更记录 | **规范性**；与卷 B 冲突处以卷 A 为准 |
| 卷 B | §1–§22 | v0.1 冻结基线全文（164 条款 / 104 错误码 / Host API v1 21 方法 / 勘误 E-01…E-14 / 已知限制 LIM-01…LIM-12） | 冻结（2026-12-27）；逐字内嵌，不改 |

---

# 卷 A · 0.2 增补条款（规范性）

## A.1 范围与变更摘要

### A.1.1 范围

0.2 相对 0.1 的新增语言表面与语义仅限：

1. **条件糖（S-06）**：`IF / ELSE IF / ELSE` 规则体目标块，脱糖为同名互补 `RULE`；
2. **边界函数（S-07）**：标量 `MAX(a,b)`、`MIN(a,b)`、`CLAMP(x,lo,hi)`；
3. **边界语义三分**的说明性条款（计算 / 截断 / 不变量；不新增执行机制）；
4. **0.1 兼容**：版本标识、旧档处理与迁移要求（A.4 / A.5）；
5. **测试互查**（A.6）。

**不在 0.2 范围**（见 A.7）：条件效果、目标型 IF 条件、`CASE`、析取 `OR`、批量写、规则内聚合、可见性、模板/宏扩展、J2 双版本并存、HP 特例、版本迁移工具的具体实现（J3 工具归 R5/RM-52）。

**协议面不变**：Host API v1（21 方法）、MCP 2026-07-28 工具面、Workbench 路由与权限、错误码集合（104 码）在 0.2 **均不新增、不修改**；0 新错误码、0 新方法。

### A.1.2 变更摘要

| 编号 | 变更 | 0.1 现状 | 0.2 规范 | 实现 |
|---|---|---|---|---|
| **S-06-01** | 规则体条件块 `IF / ELSE IF / ELSE` | 同名多规则 + 互补比较 | 表层 `IF` 块，parser 脱糖为同名互补 `RULE`（L1 核心糖） | R2/RM-22 |
| **S-07-01** | 标量边界函数 `MAX / MIN / CLAMP` | `MAX/MIN` 仅聚合；`MAX(0,x)` 报 `E_SEM_AGG_POSITION` | 2 参 `MAX/MIN` 标量 + 3 参 `CLAMP`（形态 C4；无 HP 特例） | R2/RM-23 |
| **S-07-02** | `MAX/MIN` 聚合/标量分派 | 按名判聚合 | 1 参查询聚合不变；2 参标量；规则体 1 参与非 2 参仍 `E_SEM_AGG_POSITION` | R2/RM-23 |
| **S-07-03** | 计算 / 截断 / 不变量三分（说明性） | 约束被当业务边界（HP 回滚） | 三分职责；`CONSTRAINT` 只拦真正非法的提交状态 | R3 迁移 |
| **S-07-04** | 错误码 | — | **0 个新错误码**：沿用 `E_TYPE_MISMATCH` / `E_SEM_ARITY` / `E_SEM_AGG_POSITION` | R2/RM-23 |
| **S-VER** | 版本标识与旧档兼容 | `languageVersion: "0.9-r1"`，严格相等比对 | `languageVersion: "0.2"` + 策略 A（J1 拒旧档 + J3 离线重标） | R2/RM-21 |
| **S-06-02** | 条件效果（`EFFECTS` 内 `IF`） | 只能 `REQUIRES` | **未纳入** 0.2 首批（DEC-21） | — |

---

## A.2 S-06：条件糖（`IF / ELSE IF / ELSE`）

### A.2.1 词法

- 关键字表新增 `IF`、`ELSE`（48 → 50）；`ELSE IF` 为两 token 组合（中间允许空白/换行），不新增 `ELSEIF` 关键字。
- `IF` / `ELSE` **仅在 0.2 语言版本下**为保留字（`src/core/lang.js` 的 `reserved`）；0.1 冻结面（`examples/`、`tests/`、`docs/spec/CHALK-SPEC-v0.1.md`）无标识符占用。
- `IF` / `ELSE` 不得作表 / 列 / 规则 / 操作 / 命令 / 变量 / 枚举名；`ELSE` 后只接 `IF` 或 `{`（否则 `E_PARSE_EXPECTED`，带 `line/col`）。

### A.2.2 语法

```ebnf
RuleDecl  ::= "RULE" Name "(" [ ArgList ] ")" "{" RuleItem* "}"
RuleItem  ::= Goal | IfBlock
IfBlock   ::= "IF" Condition "{" RuleItem* "}"
              ( "ELSE" "IF" Condition "{" RuleItem* "}" )*
              [ "ELSE" "{" RuleItem* "}" ]
```

- `IfBlock` **仅允许**出现在 `RULE` 体顶层（`RuleItem` 位置）；不得出现在 `EFFECTS`、`WHERE`、`CONSTRAINT`、查询 `SELECT`、模板体。
- `Condition` 一期（0.2）限定为**单个比较目标** `a op b`，`op ∈ {=, <>, <, <=, >, >=}`；操作数与 0.1 表达式相同（前序目标已绑定变量、字面量、枚举、常量）。禁止复合布尔表达式（`AND/OR/NOT` 组合）作条件。
- 不引入 `CASE`、`THEN`、`ELSEIF`；析取 `OR` 不引入。
- 嵌套 `IfBlock` 合法（`RuleItem` 递归）。

### A.2.3 语义与脱糖

设规则体为 `P  IF c1 {B1} ELSE IF c2 {B2} … ELSE {Bn}  S`（`P`/`B*`/`S` 为合取目标序列，`ci` 为条件）：

```text
RULE R(h) { P IF c1 {B1} ELSE IF c2 {B2} … ELSE {Bn} S }
  ⇒ RULE R(h) { P  c1  B1  S }
    RULE R(h) { P ¬c1  c2  B2  S }
    ...
    RULE R(h) { P ¬c1 … ¬c(n-1)  Bn  S }
```

- `¬ci` 为语法取反：比较翻转操作符（`=`↔`<>`、`<`↔`>=`、`<=`↔`>`）。
- 无 `ELSE`：不生成最后一条补集分支；条件均不满足时该规则**无解**（不是默认值、不是错误）。
- 嵌套 `IfBlock`：对外层展开后的每条规则递归展开至无 `IfBlock`。
- 脱糖产物是**既有 `Ast.RuleDecl` 与既有目标种类**；不新增持久 AST 节点；`canonical.js` / `analyzer.js` / `eval.js` / `prove.js` 不识别 `IfBlock`。
- 产物源跨度取分支条件 / 分支块源位置（用于诊断与 `prove` 归因）。

### A.2.4 作用域与绑定

| 规则 | 规范要求 |
|---|---|
| 条件变量已绑定 | `Condition` 中变量必须由 `IF` 之前的 `P` 绑定（或为字面量 / 枚举 / 常量）；否则 `validate` 报 `E_SEM_UNBOUND` |
| 块后共享 | `S` 对全部分支生效（合取） |
| 分支出口一致 | 若 `S` 或外层使用某变量，该变量必须在**每条**分支被绑定；否则 `validate` 报 `E_SEM_UNBOUND`（既有诊断；脱糖后逐条规则自然生效）。**0.2 不新增 `E_SEM_BRANCH_BINDING`**（DEC-02） |
| 头变量 | 头变量为规则输出，不得在 `IF` 条件中作输入（与 0.1 模型一致） |
| 嵌套 | 允许；条件只能引用其外层已绑定变量 |

### A.2.5 默认值、集合与多解

- **无隐式默认值**：省略 `ELSE` = 该分支无解；不引入 `NULL` / `COALESCE`。
- **分支互斥**：同一绑定下至多一个分支成立（由累积否定前缀保证）；不存在"声明顺序优先"。
- **分支内多解**：与普通规则同语义（查询多行；操作 `EFFECTS` 多解仍 `E_AMBIGUOUS_BINDING`）。

### A.2.6 确定性、安全与证明

| 项 | 要求 |
|---|---|
| 书写顺序无关（K1） | 展开后与手写同名规则并集不可区分；声明重排结果一致 |
| 分层 / 否定安全（K2） | 展开产物为普通规则，照常受 `E_SEM_UNSAFE_NEGATION` / `E_SEM_UNSTRATIFIED` 检查 |
| 确定性重放（K3） | 纯装载期变换，不读 RNG / 时间 / 文件；同源每次展开逐字节一致 |
| 幂等 / 版本（K4） | 不新增存档字段、不改提交流水线、不改 `diff` / 幂等指纹（`languageVersion` 按 A.4 统一升版，与糖无关） |
| 可证明（K5） | `prove R(...)` 按糖后规则名与分支目标给出证明树 |
| 诊断质量（K6） | 糖面语法错误带 `IF` token 源跨度；分支内语义错误带分支内源跨度 |

### A.2.7 错误与诊断

- 语法面：`IF` 后非可比较表达式、块不闭合、`ELSE` 后非 `IF` / `{` → `E_PARSE_EXPECTED`，带位置。
- 语义面：沿用 `E_SEM_UNBOUND`、`E_SEM_UNSAFE_NEGATION`、`E_SEM_UNSTRATIFIED`、`E_AMBIGUOUS_BINDING`；`E_SEM_BRANCH_BINDING` **0.2 不新增**。
- `IF` 出现在非 `RULE` 体顶层位置（`EFFECTS` / `WHERE` / `CONSTRAINT` / `SELECT` / 模板体）→ 解析期 `E_PARSE_*`，带位置。

### A.2.8 条件效果（未纳入）

0.2 **不包含** `EFFECTS` 内 `IF`（DEC-21：首批不做）。

---

## A.3 S-07：标量边界函数（`MAX / MIN / CLAMP`）

### A.3.1 定义

```text
MAX(a, b)        = a >= b ? a : b
MIN(a, b)        = a <= b ? a : b
CLAMP(x, lo, hi) ≡ MIN(MAX(x, lo), hi)
```

### A.3.2 类型、元数、位置、求值

| 项 | 规范 |
|---|---|
| 类型 | 实参与返回值均为数值（0.1 数值类型为 `Int`）；非数值 → `E_TYPE_MISMATCH`（带 `line/col`） |
| 元数 | 标量 `MAX/MIN` 必须 2 参；`CLAMP` 必须 3 参。`CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 非 2 参（1 参、3 参及以上）→ 沿用既有聚合语境诊断 `E_SEM_AGG_POSITION` |
| 位置 | 所有标量表达式位置：规则体比较 / 赋值、操作 `WHERE` / `EFFECTS` 表达式、查询 `SELECT` / `HAVING` / `ORDER BY` 的标量表达式 |
| 求值 | 严格求值、纯函数、无副作用、无 RNG / 时间；同参同果（K3） |
| 嵌套 | 可嵌套；实参内不得含聚合（查询语境聚合仍限聚合位置） |
| `lo > hi` | 不报错：按等价式 `MIN(MAX(x,lo),hi)` 求值（结果恒为 `hi`）；调用方负责 `lo <= hi`。0.2 不做字面量静态检查 |
| 布尔 / 逻辑 | 数值函数，非短路算子，不参与 `AND/OR/NOT` 语义 |

### A.3.3 与聚合的分派

- 查询语境的分组聚合位置中，1 参 `MAX(expr)` / `MIN(expr)` 仍为聚合，语义与 0.1 完全一致（`AGG_FUNCS` 保留）。
- 2 参 `MAX(a,b)` / `MIN(a,b)` 在任何标量表达式位置（含查询的标量位置）为标量函数，**不再报 `E_SEM_AGG_POSITION`**。
- 规则体内 1 参 `MAX(expr)` / `MIN(expr)` 及**非 2 参**（3 参及以上）`MAX/MIN` 仍报 `E_SEM_AGG_POSITION`（0.1 契约保持）。
- `CLAMP` 不是聚合函数，不进入 `AGG_FUNCS`；聚合位置误用由既有位置规则约束。

### A.3.4 错误码矩阵（0 新错误码）

| 情形 | 0.2 规范 |
|---|---|
| `MAX("a",1)` / `CLAMP(x,lo,"x")` 类型错误 | `E_TYPE_MISMATCH`（带位置） |
| `CLAMP(x,lo)` / `CLAMP(x)` 元数错 | `E_SEM_ARITY`（"CLAMP 需要 3 个参数 (x, lo, hi)，实际 2"） |
| 规则体 `MAX(x)`（1 参） | `E_SEM_AGG_POSITION`（0.1 契约保留） |
| 规则体 `MAX(a,b,c)`（3 参） | `E_SEM_AGG_POSITION`（非 2 参不视为标量，DEC-03 定案） |
| `CLAMP` 出现在聚合位置 | `E_SEM_AGG_POSITION`（既有位置诊断） |
| 其余 | 全部沿用 0.1 的 104 码中的 `E_TYPE_MISMATCH` / `E_SEM_ARITY` / `E_SEM_AGG_POSITION`，均带 `line/col` |

### A.3.5 边界语义三分（说明性）

规范示例与说明采用三分模型：**计算**（`WHERE` 表达式，不判定合法性）→ **截断 / 钳制**（`CLAMP/MIN/MAX` 映射到合法域；或 `REQUIRES` 守卫拒绝执行）→ **不变量**（`CONSTRAINT` 只拦非法状态；违反 `E_INVARIANT` 回滚）。

- 业务溢出（如超额伤害）**不是**不变量违反，不得用 `CONSTRAINT` 回滚表达；规范示例使用 `CLAMP`。
- 卷 B（0.1 冻结）§20.4 "`hurt(9999)` → `E_INVARIANT`" 等逐字示例属 0.1 冻结文本，**不在 0.1 原地修改**；0.2 以 `examples-v0.2/` 与 `tests-v0.2/golden/` 的钳 0 语义示例替代（DEC-04）。

---

## A.4 S-VER：版本标识与 0.1 兼容

### A.4.1 版本标识

| 字段 / 对象 | 0.1 值 | 0.2 值 | 说明 |
|---|---|---|---|
| `languageVersion`（存档顶层 / 工作区模型） | `"0.9-r1"` | **`"0.2"`** | 严格相等比对；`format`（`"chalk-save"`）、`formatVersion`（`1`）、`schemaVersion`（缺省 `1`）、`systemVersion` **不变** |
| 规范文件 | `docs/spec/CHALK-SPEC-v0.1.md`（SPEC-VERSION 0.1，冻结） | **本文件**（SPEC-VERSION 0.2，单文件合并：卷 A 增量 + 卷 B 基线全文） | 0.1 规范文本不动（DEC-04） |
| 产品版本 | 0.1 | **0.2**（0.2 内部发布，R3 收口；0.x 期间不得称 1.0 / 正式版） | [VERSIONING.md](../VERSIONING.md) |

**实现接触点**：版本单一来源 `src/core/lang.js`（`0.1 → "0.9-r1"`、`0.2 → "0.2"`、`reserved: ['IF','ELSE']`）；`src/persist/save.js`、`src/sema/analyzer.js`、`src/core/loader.js`、`src/host/api.js` 均读它。选择入口：CLI `--lang`、环境变量 `CHALK_LANG`、Host `createHost({ lang })`；默认 **0.1**；一个进程只跑一个语言版本（**不做** J2 双版本并存）。

### A.4.2 兼容策略（A：J1 + J3）

- **J1（0.2 引擎读 0.1 档 → 拒绝）**：`languageVersion` 为 `"0.9-r1"` 的 0.1 存档在 0.2 引擎 `save.load` / `save.replay` 一律 `E_SAVE_FORMAT`（"不支持的 languageVersion"），位于 SAVE-02 固定校验顺序的"版本"步（先于契约 / 校验和）；不新增错误码。
- **J3（离线重标工具，仅语义未变档）**：离线把 `languageVersion` 重标为 `"0.2"` 并重算 `checksumOf`（排除 `checksum` 字段的规范 JSON、FNV-1a，SAVE-01 / SAVE-03），新引擎 `save.load` / `save.replay` 通过。工具是独立离线脚本（不改 `migrate.js` 的 6 类表数据 op、不动 `actionLog`）；实现归 **R5/RM-52**，接口要求见 T-14-02。
- **语义已变档不自动迁移**：条件糖与边界钳制会改变部分命令在 0.2 下的状态结果（0.1 约束回滚 vs 0.2 `CLAMP` 钳制；见 A.3.5）。此类档不适用 J3；须按 0.2 规则重建模型 / 内容后新建档。
- **内容包**：`.chalkc` 无 `languageVersion` 字段（PKG-01）；0.1 内容包是纯数据，0.2 引擎按 0.2 语言装载，无需版本处理。

### A.4.3 反向兼容格（2 引擎 × 2 档）

| 引擎 \ 存档 | 0.1 档（`"0.9-r1"`） | 0.2 档（`"0.2"`） |
|---|---|---|
| **0.1 引擎** | 通过（J0 基线） | `E_SAVE_FORMAT`（严格相等比对推导） |
| **0.2 引擎** | **J1**：`E_SAVE_FORMAT`；**J3** 重标后（仅语义未变档）load / replay 通过 | 通过（0.2 新写档恒为 `"0.2"`） |

### A.4.4 版本纪律

- 0.1 冻结面（`docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、0.1 golden、`src/` 基线语义）不动；0.1 套件保持可复跑（20/20）。
- 0.2 使用独立测试套件 `tests-v0.2/` 与独立迁移示例 `examples-v0.2/`；0.1 的 `tests/` 与 `examples/` 原样保留为归档基线。
- 版本口径同步见 [VERSIONING.md](../VERSIONING.md)；0.2 发布材料见 RELEASE-NOTES-v0.2.md（原链接 `../RELEASE-NOTES-v0.2.md` 已归档）。

---

## A.5 迁移要求（R3 执行结果）

| 对象 | 迁移内容 | 状态（2026-12-31，R3 收口） |
|---|---|---|
| 示例 5 套 + 新游戏 | HP / 边界规则改 `CLAMP/MIN/MAX`；条件分支改 `IF/ELSE`；删除溢出类回滚约束 | **已关闭**：`examples-v0.2/` 7 套（battle / card / pokemon / dnd 改写，quest / buy-item / mud 原样兼容）+ `tictactoe/` 新游戏；`T-31-01…09` 9/9 |
| 测试 / golden | 0.2 新套件按钳制语义生成期望；0.1 golden 归档保留、0.1 套件不修改 | **已关闭**：`tests-v0.2/golden/` 13 用例 / 127 步；`T-32-01…08` 8/8；0.1 golden 10 文件未动 |
| 文档 / 教程 / 手册 / 演示 / 插件样本 | 同步新写法 + 版本注记；0.1 文档不改原文 | **已关闭**：教程 / 书 / 手册加「0.2 版本注记」16 点；插件样本迁移；`scripts/demo-boundary-02.js`；`T-33-01…07` 7/7 |
| 关键字 / 工具 | `IF/ELSE` 高亮 / 补全 / 诊断；`MAX/MIN/CLAMP` 提示与校验 | **已关闭**：Rider 插件 0.2.1，`Syntax02Test` 10 用例，JUnit 22/22（`chalk-rider-0.2.1.zip`） |
| 内容包 | `.chalkc` 无版本字段，0.1 内容包在 0.2 引擎按 0.2 语言可读（PKG-01） | 兼容（无需迁移） |
| 0.1 存档 | **不迁移**：J1 拒绝（`E_SAVE_FORMAT`）；语义未变档可用 J3 离线重标（R5/RM-52）；语义已变档明示不自动迁移、重建后新建档 | J1 已测（T-14-01）；J3 归 R5/RM-52 |

---

## A.6 测试互查（条款↔测试）

> 0.2 套件入口 `node tests-v0.2/run.js`（独立于 0.1 `tests/`）。编号定稿不改号，新增用例用递增号。0.1 门槛（G-0.1）由 `node scripts/run-all.js --with-verify` 保持 20/20。

### A.6.1 门槛

| 编号 | 门槛 | 现状（R3 收口） |
|---|---|---|
| **G-0.1** | `node scripts/run-all.js --with-verify` 保持 **20/20**（0.1 套件与冻结面不动；DEC-04） | 已满足（20/20） |
| **G-0.2** | `node scripts/check-doc-links.js` 0 断链、`node scripts/scan-no-game-terms.js` 0 命中 | 已满足 |
| **G-0.3** | conformance 514/514、r4 225/225 | 已满足（0.1 套件内复跑） |
| **G-0.4** | 0.2 新版本套件：T-14 / T-06 / T-07 / T-31 / T-32 / T-33 / T-35 全过 | 已满足（**78/78**） |

### A.6.2 S-06 条件糖（T-06）

| 编号 | 断言要点 | 状态 |
|---|---|---|
| **T-06-01** | 样本等价（旧写法 vs 糖写法）：`Total`、`CheckTotal`、`NextTurn`、`Damage`、`LegalMove`、`HandRank`、`LinePoints` 输出逐项一致 | 已建（`t06-cond.js`） |
| **T-06-02** | 否定 / 分层安全（K2）：脱糖产物照常受 `E_SEM_UNSAFE_NEGATION` / `E_SEM_UNSTRATIFIED` 检查 | 已建 |
| **T-06-03** | 书写顺序无关（K1）：声明重排结果与手写同名规则并集一致 | 已建 |
| **T-06-04** | 嵌套 `IfBlock`：递归展开至无 `IfBlock` | 已建 |
| **T-06-05** | 无 `ELSE` = 无解 | 已建 |
| **T-06-06** | 条件变量未绑 → `E_SEM_UNBOUND` | 已建 |
| **T-06-07** | 分支出口不一致 → 既有 `E_SEM_UNBOUND`（不新增 `E_SEM_BRANCH_BINDING`） | 已建 |
| **T-06-08** | 糖面语法错误带位置（K6）：`bad-if` → `E_PARSE_EXPECTED` 且 `line/col` 非空 | 已建 |
| **T-06-09** | 非顶层 `IF` 被拒：`EFFECTS` / `WHERE` / `CONSTRAINT` / `SELECT` / 模板体 → `E_PARSE_*` | 已建 |
| **T-06-10** | 可证明（K5）：`prove R(...)` 按糖后规则名与分支目标给出证明树 | 已建 |
| **T-06-11** | 确定性重放与存档不变（K3/K4） | 已建 |
| **T-06-12** | 组合样本（`IF/ELSE` + `MIN`） | 已建 |

### A.6.3 S-07 边界函数（T-07）

| 编号 | 断言要点 | 状态 |
|---|---|---|
| **T-07-01** | `MAX(3,5)=5`、`MIN(3,5)=3`、相等、负数、大数 | 已建（`t07-boundary.js`） |
| **T-07-02** | `CLAMP` 三态 `-5→0`、`5→5`、`15→10`；`lo=hi`；嵌套；`lo>hi` 按等价式（结果 `hi`，不报错） | 已建 |
| **T-07-03** | 表达式位置：规则赋值 / 比较、`EFFECTS` 右值、查询 `SELECT` / `HAVING` / `ORDER BY` 标量位置 | 已建 |
| **T-07-04** | 元数 / 类型错误：`CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 非 2 参 → `E_SEM_AGG_POSITION`；非数值 → `E_TYPE_MISMATCH`；聚合位置误用 `CLAMP` → `E_SEM_AGG_POSITION`；均带 `line/col` | 已建 |
| **T-07-05** | 聚合契约不变：查询 1 参 `MAX/MIN` 聚合与 0.1 一致（含 conformance 聚合负例） | 已建 |
| **T-07-06** | HP 下限：溢出伤害钳 0 提交、无 `E_INVARIANT`、revision+1 | 已建 |
| **T-07-07** | HP 上限：治疗 `CLAMP` 到 `max_hp` | 已建 |
| **T-07-08** | MP 守卫：`mp < cost` → `UNAVAILABLE`（非 `E_INVARIANT`） | 已建 |
| **T-07-09** | 护盾吸收：盾 5 伤 8 → 盾 0 HP−3；盾 5 伤 3 → 盾 2 HP 不变；盾 0 伤 8 → HP−8 钳 0 | 已建 |
| **T-07-10** | 库存 / 金币：`gold < price*qty` → `UNAVAILABLE`；内容负值 → `E_INVARIANT` 回滚（真不变量） | 已建 |
| **T-07-11** | 封顶守卫 vs 钳制：`REQUIRES raw <= cap` 超额 `UNAVAILABLE`；`MIN(raw,cap)` 超额提交为 cap | 已建 |
| **T-07-12** | 回归门槛：全量 `run-all --with-verify` 20/20；0.2 套件含上列测试；links / scan 0 | 已建 |

### A.6.4 S-VER 版本策略（T-14）

| 编号 | 断言要点 | 状态 |
|---|---|---|
| **T-14-01** | J1：0.2 引擎 `load` / `replay` 0.1 档 → `E_SAVE_FORMAT`，先于契约 / 校验和 | 已建（`t14-version.js`） |
| **T-14-02** | J3：语义未变 0.1 档重标 `"0.2"` + `checksumOf` 重算 → `load` / `replay` 通过 | **归 R5/RM-52**（离线工具，0.2 不提供） |
| **T-14-03** | 语义已变档不自动迁移：`save.migrate` 拒绝 + 重建新写档为 `"0.2"` | 已建 |
| **T-14-04** | 0.2 新写档 `languageVersion === "0.2"`；模型摘要 / `save.inspect` / 存档回显一致 | 已建 |
| **T-14-05** | 反向格：0.1 引擎读 0.2 档 → `E_SAVE_FORMAT` | 已建 |
| **T-14-06** | 版本选择入口：`--lang 0.2` ≡ `CHALK_LANG=0.2`；默认 0.1；未知版本 → `E_ARG_TYPE` | 已建 |

### A.6.5 R3 迁移与发布（T-31 / T-32 / T-33 / T-35 + 插件）

| 组 | 文件 | 覆盖 | 状态 |
|---|---|---|---|
| **T-31** | `tests-v0.2/t31-examples.js` | `examples-v0.2/` 8 套装载校验、迁移台账、IF/ELSE 等价与 CLAMP 钳 0、原样兼容 3 套、`tictactoe` 新游戏、0.1 门控 | 9/9 |
| **T-32** | `tests-v0.2/t32-golden.js` | 0.2 golden 13 用例 / 127 步（钳 0 对照 + 0.1↔0.2 同名逐步骤等价 + 0.1 归档保留 + `tictactoe`） | 8/8 |
| **T-33** | `tests-v0.2/t33-docs.js` | 0.1 文档版本注记、原文保留、插件样本迁移与门控、0.2 边界演示、0.1 基线演示、落点映射 | 7/7 |
| **T-35** | `tests-v0.2/t35-release.js` | v0.2 单文件规范（卷 A/卷 B 逐字内嵌）、RELEASE-NOTES-v0.2、发布包脚本与 MANIFEST/zip、版本口径同步、0.1 冻结面保持 | 已建 |
| 插件 | `plugins/rider-chalk`（Gradle 独立验证） | `Syntax02Test` 10 用例：`IF/ELSE/ELSE IF` 解析 / 补全 / 校验，`MAX/MIN/CLAMP` 补全 / 着色 / 校验 | JUnit 22/22 |

---

## A.7 未纳入 v0.2 的项

| 项 | 状态 | 决策 / 去向 |
|---|---|---|
| 条件效果（`EFFECTS` 内 `IF`） | 未纳入 | DEC-21：首批不做；E-A 为 R2/RM-24 条件性（未立项） |
| 目标型 IF 条件（原子 / `EXISTS` / `IN`） | 未纳入（二期） | DEC-02：一期只比较型 |
| `E_SEM_BRANCH_BINDING` | 未纳入 | DEC-02：0.2 不新增（既有 `E_SEM_UNBOUND` 兜底） |
| `CASE` 表达式 | 不引入 | DEC-02 |
| 规则体析取 `OR` | 不做 | DEC-15 |
| 批量写（`add/del` 逐解） | 未纳入 | DEC-17（E1 列 R4 候选） |
| 规则内 / 规则头聚合 | 未纳入 | DEC-18（保持 F3 两段式） |
| 可见性 / 隐藏信息 | 未纳入（归宿主） | DEC-07/19（R5） |
| 模板片段 / 类型模板 / 编译期生成 / 宏 | 未纳入 | DEC-10/14（R4） |
| 版本迁移工具 / J2 双版本 | J3 工具 R5/RM-52；J2 不做 | DEC-16 |
| HP / 游戏专用关键字 / 特例 | 不做 | GOALS §0；07 §4.2 |
| 0.1 冻结面文本修改 | 禁止 | DEC-04 |

---

## A.8 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | R1 定稿（13 v1.0） | 条件糖 S-06 + 边界函数 S-07 + 三分说明 + 版本 / 兼容（`languageVersion = "0.2"`、J1+J3）+ 迁移要求 + 测试骨架（G-0.1…0.4、T-06 / T-07 / T-14）；0 新错误码 |
| 2026-12-31 | R2/RM-21…26 | 版本门控 `src/core/lang.js` + `--lang` / `CHALK_LANG` / `createHost({lang})`；条件糖脱糖（parser）；标量 `MAX/MIN/CLAMP`（analyzer + eval）；T-14 18 / T-06 12 / T-07 16，套件 46/46；0.1 全量 20/20 |
| 2026-12-31 | R3/RM-31…34 | `examples-v0.2/` 7 套迁移 + `tictactoe/`；`tests-v0.2/golden/` 13 用例 / 127 步；0.1 文档加「0.2 版本注记」；插件样本迁移；`scripts/demo-boundary-02.js`；Rider 插件 0.2.1（JUnit 22/22）；套件 70/70（R3 中段；收口 78/78） |
| 2026-12-31 | **R3/RM-35 0.2 内部发布** | v0.2 规范由"版本文件（v0.1 全文 + 13 增量）"收口为**单文件正文**（卷 A 增量条款 + 卷 B v0.1 全文逐字内嵌）；`RELEASE-NOTES-v0.2.md`；发布包脚本 `scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip` + `MANIFEST.json`）；新增 `T-35`；0.1 冻结面保持 20/20；**Gate R3 达成** |

---

# 卷 B · v0.1 冻结基线全文（逐字内嵌，FROZEN 2026-12-27）

> 说明：以下为 CHALK-SPEC-v0.1.md（原链接 `CHALK-SPEC-v0.1.md` 已归档） 的**逐字副本**（不改一字、不调编号，164 条款编号保持）。v0.2 的新增与变更条款见卷 A；卷 A 与卷 B 冲突处以卷 A 为准。

<!-- BEGIN SPEC-V0.1 VERBATIM -->
# CHALK 语言与运行时规范 v0.1（冻结）

SPEC-VERSION: 0.1
FROZEN: 2026-12-27

> 状态：**v0.1 冻结（R5-3）**。本文是 CHALK 在 v0.1 的**唯一规范性总纲**：把 R1–R4 四个阶段冻结的增量子集合并为一份带编号的规范，补齐勘误、条款↔测试互查表与逐字示例，并登记已知限制。
> 冻结政策：自 2026-12-27 起 v0.1 **功能冻结**——语言语义、查询语义、存档格式、Host API、MCP 协议面、Workbench 路由与权限均只接受勘误级澄清（不改变可观察行为）；任何新增能力进入 v0.2 backlog（见 `docs/archive/phase-reports/R5.md`），不得在 v0.1 分支静默实现。
> 机器校验：`node tests/conformance/spec-v0.1.js`（冻结标记、条款编号完整性、互查表证据可解析、示例块逐字执行）。

---

## 1. 文档控制

### 1.1 规范性引用

| 文档 | 角色 |
|---|---|
| `docs/spec/CHALK-R1-SUBSET.md` | R1 最小纵切子集（词法/语法/表/规则/约束/操作/命令/存档/PRNG/重放） |
| `docs/spec/CHALK-R2-SUBSET.md` | R2 查询层（GROUP BY/HAVING/UNION/子查询/聚合/视图/递归视图）与查询 API |
| `docs/spec/CHALK-R3-SUBSET.md` | R3 模块/导入导出/模板/APPLY/展开/卫生/限制 |
| `docs/spec/CHALK-R4-SUBSET.md` | R4 存档加固/迁移/重放加固/并发/Host API 补充/MCP 受控写/Workbench MVP/性能/扫描/一致性/错误码 |
| `docs/HOST-API-V1.md` | Host API v1 契约（21 方法、信封、诊断、游标、写约束、幂等） |
| `docs/ERROR-CODES.md` | 错误码全集（104 码，含层级、产生源、正负例） |
| `docs/archive/spec/CHALK-SPEC-v0.1-draft.md` | 历史语义草稿（仅作设计意图参考，**非规范**） |

### 1.2 判读优先级

1. 本文（v0.1）条款与勘误表；
2. R1–R4 冻结子集（按其增量覆盖关系，后者覆盖前者中与之冲突的表述）；
3. `docs/HOST-API-V1.md` 与 `docs/ERROR-CODES.md`（协议面与错误码）；
4. `CHALK-SPEC-v0.1-draft.md` 与 `docs/research/*`（仅作意图参考，冲突时不生效）。

### 1.3 条款编号规则

- 条款形如 `- **PREFIX-NN**`，`PREFIX` 为领域助记（`SCO` 范围、`LEX` 词法、`TYP` 类型、`MDL` 模型、`PKG` 内容包、`RULE` 规则、`CON` 约束、`OP` 操作命令、`QRY` 查询、`VW` 视图、`MOD` 模块、`TPL` 模板、`RUN` 运行时、`SAVE` 存档、`HOST` Host API、`ERR` 错误、`MCP` MCP、`WB` Workbench、`NFR` 非功能）。
- 每个条款编号在正文恰出现一次，且在「§22 条款↔测试互查表」有且仅有一行；每行证据形如 `路径 :: 测试名/用例 id`，由 `tests/conformance/spec-v0.1.js` 逐条校验路径存在且文本命中。
- 编号一经发布不改号；废弃条款保留编号并标注作废原因（v0.1 无废弃条款）。

### 1.4 变更政策

- v0.1 内允许：勘误表追加（E-xx）、条款文字澄清不改变可观察行为、证据指针更新。
- 任何改变可观察行为（语法/静态检查/求值/存档格式/错误码/协议面/HTTP 面）的改动 → 必须走 ADR + v0.2，不得以"修 bug"名义进入 v0.1。
- 规范与实现不一致时：以实现缺陷论处（修实现），除非登记勘误并明确以条款为准。

### 1.5 勘误表

| 编号 | 涉及文档 | 原表述/问题 | v0.1 口径（以此为准） |
|---|---|---|---|
| E-01 | R2 §5 与 `CHALK-SPEC-v0.1-draft.md` §6 | v0.1-draft 草稿对空集聚合未区分各聚合函数 | 以 R2 §5.2 为准：空集 `COUNT=0`、`SUM=0`、`PRODUCT=1`；`MIN/MAX` 报 `E_EVAL_EMPTY_MINMAX` |
| E-02 | R4 §2.1 / R1 §7 | 存档 `formatVersion` 与 `schemaVersion` 混用 | `formatVersion` 恒为 `1`（格式版本）；`schemaVersion` 独立、缺省 `1`，由 `save.migrate` 推进；两者不得互相替代 |
| E-03 | R4 迁移草稿 | 草稿中出现 `options.migrationRequiredCode` 可配项 | 未实现也不实现：schemaVersion 不符统一 `E_MIGRATION_REQUIRED` |
| E-04 | R1/R3 草稿 | 曾讨论"内置 PHASE/事件触发" | 无内置阶段/事件/时间调度（ADR-0015）；阶段推进必须由显式 `COMMAND`/`OPERATION` 改变存档表；`R5-1` 案例以 `advance_turn` 命令演示 |
| E-05 | R4 §8.1 | Workbench 只读白名单写作 11 个 | 实际为 **17** 个只读/会话方法（追加 `workspace.source`、`save.list`、`save.inspect`、`save.verify`、`save.replay`、`analyze.prove` 等）；写方法 4 个由 `--enable-write` 开启 |
| E-06 | R1 草稿 | "内容行重复"曾单列错误码 | 并入 `E_CONTENT_KEY`（内容包键唯一与跨块全局去重均报此码） |
| E-07 | R1 §6 示例 | 信封示例写 `apiVersion: "0.9-r1"` | v0.1 实际 `API_VERSION = '1.0'`，方法共 21 个（R1 12 → R2/R3 15 → R4 追加至 21）；R1 示例仅作历史快照 |
| E-08 | R4 §12 | 列出过 `E_EXPAND_*` 错误族名 | 不存在该族：模板展开错误码为 `E_TEMPLATE_*`（`E_TEMPLATE_ARG/ARITY/CYCLE/DEPTH/LIMIT/UNDEFINED`），装载为 `E_MODULE_*`；错误码全集以 `docs/ERROR-CODES.md` 与 `tests/conformance/error-codes.js`（104 码）为准 |
| E-09 | R3 §3.2 | 模块可见性像"严格命名空间" | 为 R3 冻结的简化口径：模板全局唯一、导出模板对整个装载图可见（传递合并）；顶层普通声明不跨模块可见 |
| E-10 | R2 §2.1 | 聚合函数名是否关键字的表述易混 | `COUNT/SUM/MIN/MAX/PRODUCT` **不是关键字**，仅在聚合位置按 `IDENT "("` 识别；其他位置按未知函数报 `E_SEM_UNDEFINED` |
| E-11 | R4 §7 / MCP-01、MCP-07、MCP-12 | 原条款把缺省 `_meta` 写作“按 2026-07-28 兼容”、版本不符写 `-32602`、缺 elicitation 写 `E_APPROVAL_REQUIRED` 信封、`server/discover` 返回 `protocolVersion/serverInfo` 顶层字段 | 按官方 **MCP 2026-07-28** 规范纠正（ADR-0019）：①`server/discover` 返回 `resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`、`instructions`；②每请求 `params._meta` 必填 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`（对象），缺任一 `-32602`（`data.code:"E_MCP_INVALID_PARAMS"`、`data.missing[]`）；③版本不符 `-32022`（`data:{supported,requested}`）；④客户端未声明 elicitation 能力的写调用 `-32021`（`data.requiredCapabilities`）；⑤`initialize` `-32601` 且 `data.supported:["2026-07-28"]` |
| E-12 | QRY-14 / QRY-15 / ERR-03 / HOST-05 / MCP-10 | 实现曾把 `evalLimit` 非正/非整数静默回落或透传（`"abc"` 被接受、`0` 被 `\|\|` 吞成 200000）；求值期错误经 `Runtime._errorResult` → `Host._wrapRaw` 丢失 `file/line/col/related`（`E_EVAL_DIV_ZERO` 等诊断位置为 null）；`E_EVAL_LIMIT` 无规则名/迭代数归因 | 以实现对齐既有条款：①`evalLimit` 缺省/`null` 为 200000，显式值必须是正安全整数（`Number.isSafeInteger(v) && v>=1`），否则 Host `workspace.validate`/`workspace.open` 报 `E_ARG_TYPE`（`phase:'load'`、`data.parameter:'evalLimit'`），MCP 读工具按 `-32602`（`E_MCP_INVALID_PARAMS`、`data.field:'evalLimit'`、`data.reason:'invalid_range'`）拒绝，Runtime 构造器同口径拒绝；②求值期错误（查询/命令 `WHERE`/规则/视图）诊断保留触发点 `file/line/col/related` 与 `phase`；③`E_EVAL_LIMIT` 的 `data` 附归因：`reason` ∈ `eval-steps`/`rule-fixpoint-iterations`/`view-recursion-iterations`/`query-rows`/`nesting-depth`，并附 `steps`/`limit`（或 `rules`/`rule`/`iteration`，或 `views`/`view`，或 `rows`）；步数超限 `message` 附当前规则/视图名与迭代轮次；`workspace.validate` 的 `data` 仍为 `{valid:false,diagnostics,summary:null}`，归因见 `message` 与诊断 |
| E-13 | SAVE-11 / WB-08 | 原文“迁移完成后的存档可 `save.verify`、`save.replay` 通过”与 R4 子集 §3.2 / 测试（R4-MIG-26、Workbench G09）不一致 | 以 R4 子集 §3.2“历史日志不重写”为准：迁移完成后 `save.verify` 通过（契约与不变量成立）；`save.replay` 以当前模型重放原 `actionLog`——表数据/当前模型与日志一致（如 `ops: []` 的元数据迁移，R4-MIG-32）时通过，表结构或存档表数据被迁移改变时如实报 `E_SAVE_REPLAY_MISMATCH`（如 R4-MIG-26、G09），不是迁移缺陷 |
| E-14 | RULE-01 / RULE-02 / `research/03-RULE-MODEL.md` §3.6 | RULE-01 第③阶段写作“比较/否定按书写顺序求值”，字面易被读成“规则解集依赖书写顺序”，与 RULE-02“否定写在正原子之前不改变语义”及研究稿 §3.6“求值顺序与书写顺序无关”相抵 | 以**规则解集与书写顺序无关**为准：RULE-01 的 ①②③ 是求值实现顺序（用于确定性步数计费与首个失败目标归因），不构成语义优先级；正原子、赋值、比较/否定、否定目标的书写先后均不改变解集。**顺序依赖只存在于操作层与查询排序**：`OPERATION.WHERE` 赋值绑定序列（OP-01/OP-04）、`RANDOM` 抽取序列（OP-13）、`ORDER BY`（QRY-03）。此条为措辞澄清，不改变任何可观察行为（见 [CHARTER.md](../CHARTER.md) §3、ADR-0021） |

---

## 2. 范围与一致性

- **SCO-01** CHALK 由解释器直解：不设 Compiler/IR/字节码/目标代码/编译产物文件；`src/` 下不存在 `compiler`、`ir`、`bytecode`、`artifacts` 目录或 `compiler.js`。
- **SCO-02** 三个必验案例（`examples/buy-item`、`examples/battle`、`examples/quest`）是语言纵切的验收基线：必须可装载、可查询、可执行、可回滚、可存档与重放；其脚本化演示为 `scripts/demo-three-cases.js`。
- **SCO-03** 四端一致性：CLI、Workbench、MCP、Host 四个入口对同一工作区/同一请求必须给出一致结果（见 `tests/consistency/run.js` 的 18 项 `CONS-01`…`CONS-18`；MCP 不提供的只读能力按登记偏差处理）。
- **SCO-04** 工程边界：`src/` 中不得出现游戏领域术语；核心层（lexer/parser/sema/interp/persist/runtime）不得引用 `fs/child_process/net/http`；MCP 服务端不得直读文件；Workbench 服务端仅经 Host API 且方法白名单化。由 `scripts/scan-no-game-terms.js` 静态扫描。
- **SCO-05** 错误码为封闭集合：全部可观察错误必须属于 `docs/ERROR-CODES.md` 注册的 104 个码之一；`tests/conformance/error-codes.js` 对 `src/`、规范文档与注册表做双向静态提取校验。

---

## 3. 词法与语法

- **LEX-01** 关键字区分大小写：`TABLE, SAVE, TYPE, ENUM, KEY, PRIMARY, RULE, CONSTRAINT, OPERATION, COMMAND, REQUIRES, WHERE, EFFECTS, SELECT, DISTINCT, FROM, JOIN, ON, ORDER, BY, ASC, DESC, LIMIT, AS, NOT, EXISTS, IN, AND, OR, CONTENT, PACK, VERSION`（R1）；`GROUP, HAVING, UNION, VIEW`（R2）；`MODULE, IMPORT, EXPORT, TEMPLATE, APPLY, BEGIN, END`（R3）。效果动词 `add`/`del`/`set` 与布尔字面量 `true`/`false` 为小写且区分大小写。
- **LEX-02** 标识符 `[A-Za-z_][A-Za-z0-9_]*`，大小写敏感；`_` 单独出现为匿名变量；标识符不得等于关键字/效果动词/布尔字面量。
- **LEX-03** 整数字面量为十进制安全整数（`-(2^53-1)..(2^53-1)`），超界报 `E_LEX_INTEGER_RANGE`。
- **LEX-04** 浮点字面量为 IEEE-754 binary64 小数形式；缺少小数部分数字报 `E_LEX_FLOAT_FORMAT`，溢出非有限值报 `E_LEX_FLOAT_RANGE`；不接受 `NaN`/`Infinity`。
- **LEX-05** 字符串字面量双引号包裹，支持 `\"`、`\\`、`\n`、`\t` 转义，不得跨行；非法转义 `E_LEX_INVALID_ESCAPE`，未闭合 `E_LEX_UNTERMINATED_STRING`。
- **LEX-06** 枚举值字面量写作 `@name`；其类型由声明中对应枚举决定，非法值 `E_TYPE_ENUM`。
- **LEX-07** 注释三种：`#`、`//`、`--` 均到行尾；`--` 优先于减号（`5--3` 记为 `5` 加注释）。
- **LEX-08** 比较运算符仅 `=`, `<>`, `<`, `<=`, `>`, `>=`；`==` 拆为两个 `=` 导致 `E_PARSE_UNEXPECTED`，`!` 为 `E_LEX_UNEXPECTED_CHAR`；`!=`/`==` 不属于本语言。
- **LEX-09** `$name` 记号只在 `TEMPLATE` 体内合法；模块顶层或内容包中出现 → `E_PARSE_UNEXPECTED`；`$` 后非标识符起始 → `E_LEX_UNEXPECTED_CHAR`。
- **LEX-10** 语句分隔符 `;` 可选；引用项/目标之间的 `,` 可选处按各产生式处理；所有 token 携带 `file/line/col`（1 起）。
- **LEX-11** `$p` 与相邻词法拼接（如 `Foo_$p`）不支持：`$` 前必须是词法边界，自然报 `E_LEX_UNEXPECTED_CHAR` 或 `E_PARSE_UNEXPECTED`，不作验收点。

---

## 4. 类型与值

- **TYP-01** 值类型为 `Int`、`Float`、`String`、`Bool` 与用户 `ENUM`；**无 NULL**；未声明类型 `E_TYPE_UNKNOWN`。
- **TYP-02** `=`/`<>` 两侧类型须兼容（数值互比、同类型 `String`/`Bool`/`Enum` 互比）；`<`/`<=`/`>`/`>=` 仅限数值，用于 `String`/`Bool` 等报 `E_TYPE_MISMATCH`（查询、规则、约束、`table.read` 过滤器同口径）。
- **TYP-03** 算术在安全整数/有限浮点范围外溢出报 `E_EVAL_OVERFLOW`；除零/取模零报 `E_EVAL_DIV_ZERO`；整数除法向零截断。
- **TYP-04** 排序兄弟比较器：数值按大小、`String` 按 Unicode 码点、`Bool` 按 `false < true`、`Enum` 按声明顺序；`ORDER BY` 同键按完整结果行稳定排序。
- **TYP-05** `TYPE Name;` 在 v0.1 仅登记类型名，不产生可实例化结构值（结构值不属于 v0.1）。
- **TYP-06** `ENUM` 值全局唯一（同一枚举内重复 → `E_SEM_DUPLICATE`）；类型不匹配（含枚举字面量用于他型）报 `E_TYPE_MISMATCH`/`E_TYPE_ENUM`。

---

## 5. 模型声明与内容包

### 5.1 表声明

- **MDL-01** 静态表 `TABLE T { … }` 的行只能来自内容包，运行期只读；对静态表的任何写效果（`add/del/set`）装载期报 `E_WRITE_STATIC`。
- **MDL-02** 存档表 `SAVE TABLE T { … }` 的行来自内容包初始行与操作效果，进入存档；构造存档时不得包含静态表行。
- **MDL-03** 每张表必须恰有一个键：列内 `PRIMARY KEY` 或表级 `KEY (c1, c2, …)`；无键报 `E_SEM_NO_KEY`，键列重复/不存在报静态错误。
- **MDL-04** 顶层命名空间唯一：表、枚举、规则关系、视图、约束、操作、命令、模板名共享同一命名空间，重名报 `E_SEM_DUPLICATE`。
- **MDL-05** 规则体不得写表（`E_SEM_RULE_WRITES_TABLE`）；规则头不得出现 `_`（`E_SEM_UNBOUND`），头变量重复报 `E_SEM_DUPLICATE`。
- **MDL-06** 列声明顺序即位置顺序（用于规则原子、内容行、`add` 全列与查询 `SELECT *` 列名）；`KEY (…)` 顺序即功能键顺序（用于 `del/set` 键参数）。

### 5.2 内容包

- **PKG-01** 内容包 `.chalkc` 是纯数据格式：`CONTENT PACK "<name>" VERSION <int>;` + `Table: (row), (row);`；仅允许字面量行；出现规则/查询/操作/命令等非数据语法报 `E_PARSE_INVALID_CONTENT`。
- **PKG-02** 内容校验错误族 `E_CONTENT_*`，均带 `file/line/col`：表不存在 `E_CONTENT_TABLE`、列数不符 `E_CONTENT_ARITY`、类型不符 `E_CONTENT_TYPE`、键重复 `E_CONTENT_KEY`。
- **PKG-03** 键唯一性在**全部同表 CONTENT 块之间全局去重**（分块合法、跨块重复仍报 `E_CONTENT_KEY`）。
- **PKG-04** 内容装载完成后立即求值约束（含规则派生）：违反报 `E_CONTENT_INVARIANT`（`phase: 'load'`），工作区不打开。
- **PKG-05** 内容包不参与模块装载与模板展开：不可 `IMPORT`（`E_MODULE_IMPORT`），不可写 `$param`（`E_PARSE_UNEXPECTED`）。

---

## 6. 规则

- **RULE-01** 规则 `RULE Name(v1, …) { goals }` 体按三阶段标注：①正原子不动点（与书写顺序无关）→②赋值不动点（`lhs = rhs`，`lhs` 未绑定命名变量、`rhs` 变量均已绑定）→③比较/否定按书写顺序求值；赋值不得覆盖已绑定变量。
- **RULE-02** 否定目标（`NOT P(…)` / `NOT EXISTS (…)`）不得引入新绑定；求值时变量必须已由正原子/赋值绑定，否则装载期 `E_SEM_UNSAFE_NEGATION`。否定目标写在正原子之前不改变语义（仍按绑定后检查）。
- **RULE-03** 规则头变量必须安全绑定，未绑定报 `E_SEM_UNBOUND`；同一规则头重复变量 `E_SEM_DUPLICATE`。
- **RULE-04** 否定分层：存在通过否定/聚合派生形成的环 → `E_SEM_UNSTRATIFIED`；分层按 SCC 拓扑序求值。
- **RULE-05** 正递归规则按最小不动点求值（传递闭包语义）；每轮并入新元组直到收敛，超过求值预算报 `E_EVAL_LIMIT`。
- **RULE-06** 多条同名同元数规则共享一个规则关系，其外延为各规则结果的并集。
- **RULE-07** 规则体内算术必须"有界"（由正原子/赋值界定的变量与安全运算）；无界递归算术增长报 `E_SEM_UNBOUNDED_ARITH`；未绑定变量 `E_SEM_UNBOUND`。
- **RULE-08** `NOT EXISTS P(…)` 与 `NOT P(…)` 等价；规则目标允许 `EXISTS (query)`、`NOT EXISTS (query)` 及含非相关标量子查询的比较/赋值。
- **RULE-09** 规则关系只读、可被规则（分层/递归）、视图、查询、操作 `REQUIRES`/`WHERE`/`EFFECTS` 引用；关系列名与类型由头变量推导（长依赖链推导不设轮数上限）。
- **RULE-10** 规则体/约束体/操作表达式中的子查询必须非相关（不得引用规则变量/操作参数），否则 `E_SEM_SUBQUERY`；聚合不出现在规则/约束/操作表达式中（`E_SEM_AGG_POSITION`）。

---

## 7. 约束

- **CON-01** `CONSTRAINT Name { goals }` 语义：若存在使全部目标为真的变量绑定，则约束被违反；操作事务在提交前重导全部规则并检查全部约束，任一违反 → `E_INVARIANT` 并整体回滚（状态/日志/revision/RNG 均不变）。
- **CON-02** 约束在内容装载/存档载入时同样检查：分别报 `E_CONTENT_INVARIANT`（`phase: 'load'`）与 `E_SAVE_INVARIANT`（`phase: 'save'`）。
- **CON-03** 约束体遵循 RULE-01 三阶段与安全规则（否定需绑定 `E_SEM_UNSAFE_NEGATION`）；禁止聚合（`E_SEM_AGG_POSITION`）、随机（`E_RANDOM_POSITION`）与写效果。
- **CON-04** 约束可经规则关系派生（如 `CONSTRAINT NonNeg { Derived(_, x), x < 0 }`）；空集上不触发（无绑定即无违反）。

---

## 8. 操作、命令与事务

- **OP-01** `OPERATION Name(params) { REQUIRES{} WHERE{} EFFECTS{} }` 事务顺序固定：参数校验 → `REQUIRES`（全部目标须有绑定，否则 `unavailable`）→ `WHERE` 绑定（可含 `RANDOM`）→ 草稿上应用 `EFFECTS` → 重新推导规则/视图 → 检查全部约束 → 提交（revision+1，追加 actionLog，落 RNG 抽取）或回滚。
- **OP-02** 不可用（`UNAVAILABLE`）返回 `ok:false, kind:'unavailable'`，`data` 含 `failedStage` 与 `failedGoal`（首个未满足目标），状态零变化；`analyze.explainUnavailable` 给出同一首个失败目标与 `citations`。
- **OP-03** `command.dryRun` 只求值 `REQUIRES`：不执行 `WHERE`、不消耗随机、不改状态/日志、不递增 revision；返回可用性、绑定摘要与当前 revision。
- **OP-04** 绑定分为三类：`REQUIRES` 正原子绑定（全量不动点）、`WHERE` 的 `IDENT = expr` 赋值、效果参数表达式。`RANDOM(lo, hi)`（闭区间整数，`lo <= hi`）仅允许出现在 `WHERE`；其他位置（查询/视图/规则/约束/REQUIRES/EFFECTS）报 `E_RANDOM_POSITION`；参数非法 `E_EVAL_RANDOM`。
- **OP-05** 变量绑定出现多义（同名变量可被多个绑定源赋值且不一致）报 `E_AMBIGUOUS_BINDING`；已绑定变量不得被重新绑定（`E_SEM_REBIND`）。
- **OP-06** 效果形式：`add T(全列…)`、`del T(键列…)`、`set T(键列…) { 列 = expr, … }`（表格形式一次更新多列，仍算一次 `(表, 键)` 写入）；键列顺序按 `KEY` 声明顺序。
- **OP-07** 效果运行期错误族：目标已存在 `E_EFFECT_KEY_EXISTS`、无匹配 `E_EFFECT_NO_MATCH`、多匹配 `E_EFFECT_MULTI_MATCH`、同事务重复写同键/冲突 `E_EFFECT_CONFLICT`；均回滚。
- **OP-08** `set` 不得更新键列：装载期报 `E_SEM_KEY_UPDATE`（改键须 `del` + `add`）。
- **OP-09** `COMMAND name(params) -> Op(args)` 无执行体，只做参数映射：实参只能是命令参数变量且一一映射；结构/遗漏/重复报 `E_SEM_BAD_COMMAND`，数量不符 `E_SEM_ARITY`，类型不符 `E_TYPE_MISMATCH`。外部请求优先按 `COMMAND` 名解析；R1 兼容按 `OPERATION` 名直接请求。
- **OP-10** 命令参数校验：缺失 `E_ARG_MISSING`、多余/非法 `E_ARG_TYPE`、数量不符 `E_ARG_ARITY`、未知命令 `E_COMMAND_UNKNOWN`（均在执行前拒绝，无副作用）。
- **OP-11** 运行期算术错误（`E_EVAL_OVERFLOW`/`E_EVAL_DIV_ZERO`）与约束违反同样整体回滚：不留下部分效果、不递增 revision、不追加 actionLog、不消耗 RNG。
- **OP-12** 写请求幂等键为 `(workspaceId, instanceId, requestId)`：同键同参重放返回首次结果且不再执行；同键异参报 `E_HOST_DUPLICATE_REQUEST`。
- **OP-13** 随机确定性：PRNG 为 mulberry32（`state = (state + 0x6D2B79F5) >>> 0` 及标准混合步骤，`value = lo + (u % (hi - lo + 1))`）；同一 seed 与调用序列产生同一抽取序列；抽取记录进入 actionLog 与新存档。
- **OP-14** v0.1 无内置 `PHASE`/事件/时间触发（ADR-0015）：阶段推进必须由显式命令改写存档列完成。

---

## 9. 查询

- **QRY-01** 查询管道：`FROM`（表/规则关系/视图/派生表）→ `JOIN … ON`（内连接）→ `WHERE` → 分组/聚合 → `HAVING` → 投影 → 分支内集合去重（`SELECT` 恒为集合语义，`DISTINCT` 同义）→ `UNION` 去重合并 → `ORDER BY` → `LIMIT`。
- **QRY-02** `WHERE` 必须为 `Bool`；空输入不逐行求值行表达式（空集上除零等不触发）；行级错误仅在非空行上出现（`E_EVAL_DIV_ZERO` 等）。
- **QRY-03** `ORDER BY` 可为来源列、`SELECT` 别名（别名优先于来源列）、聚合调用（聚合查询内）、常量；`UNION` 时 `ORDER BY` 只能引用输出列名/别名。
- **QRY-04** `LIMIT` 必须与 `ORDER BY` 同在（顶层判定），否则 `E_SEM_LIMIT_ORDER`；非 `UNION` 的 `ORDER BY`/`LIMIT` 属于该查询，`UNION` 各分支不得自带。
- **QRY-05** 聚合函数 `COUNT/SUM/MIN/MAX/PRODUCT` 仅允许出现在最外层 `SELECT` 列表、`HAVING`、`ORDER BY`（及其子表达式内）；出现在 `WHERE`、`JOIN ON`、`GROUP BY`、聚合实参内部、规则/约束/操作中报 `E_SEM_AGG_POSITION`。
- **QRY-06** 分组规则：有 `GROUP BY` 时 `SELECT/HAVING/ORDER BY` 中聚合外的列引用必须与某 `GROUP BY` 项解析到同一来源（按解析后结构相等）；无 `GROUP BY` 的聚合查询不得出现裸列引用；`SELECT *` 在聚合查询中非法；`HAVING` 仅用于聚合查询且须为 `Bool`；违反均报 `E_SEM_AGG_GROUP`。
- **QRY-07** 空集聚合语义：`COUNT=0`、`SUM=0`、`PRODUCT=1`；`MIN`/`MAX` 报 `E_EVAL_EMPTY_MINMAX`（见勘误 E-01）。
- **QRY-08** `COUNT(*)` 中 `*` 仅允许 `COUNT`；`SUM(*)/MIN(*)/MAX(*)/PRODUCT(*)` 报 `E_SEM_ARITY`；`SUM/PRODUCT/MIN/MAX` 实参须为 `Int`/`Float`（否则 `E_TYPE_MISMATCH`），结果类型与实参同型；`COUNT` 结果为 `Int`。
- **QRY-09** `HAVING` 不解析 `SELECT` 别名（引用别名报 `E_SEM_UNDEFINED`）；`GROUP BY` 项不得含聚合或子查询；分组类型不限（按值严格相等）。
- **QRY-10** `UNION`：各分支列数相同（否则 `E_SEM_ARITY`）；逐列类型相同或同为数值（`Int`+`Float` 提升为 `Float`，否则 `E_TYPE_MISMATCH`）；结果列名取首分支；每个分支内部列名须唯一（`E_SEM_DUPLICATE`）。
- **QRY-11** 子查询静态规则：标量子查询恰 1 列（否则 `E_SEM_SUBQUERY`）；`IN (子查询)` 恰 1 列且与左值类型可比较（`E_TYPE_MISMATCH`）；`IN (值列表)` 非空（`E_SEM_ARITY`）；`EXISTS` 输出列数不限、结果 `Bool`；`FROM`/`JOIN` 派生表不得引用外层（`E_SEM_SUBQUERY`）。
- **QRY-12** 相关子查询可在外层非聚合查询的 `SELECT/WHERE/HAVING/ON` 及子查询内引用外层来源列；内层来源遮蔽同名别名，裸列名先内层再外层，外层多义报 `E_SEM_UNDEFINED`；聚合查询中相关子查询不得引用当前层列（`E_SEM_AGG_GROUP`）。
- **QRY-13** 查询/视图/子查询必须纯净：不得含 `RANDOM`（`E_RANDOM_POSITION`）、不得含写效果或操作调用；聚合调用出现在非聚合位置按 QRY-05 处理。
- **QRY-14** 求值预算 `evalLimit`（默认 200000 步）与结果行上限 100000、嵌套深度上限 200：超限报 `E_EVAL_LIMIT`（确定性终止，不依赖墙钟）。
- **QRY-15** `query.run` 返回结构化结果：`columns[{name,type}]`、`rows`、`total`、`rowCount`、`truncated`、`nextCursor`（截断时）、`elapsedMs`、`revision`；查询错误在 `phase: 'query'` 下列出诊断（含行列）。
- **QRY-16** `SELECT *` 输出列名为各来源列名（不带表别名前缀），展开后列名重复报 `E_SEM_DUPLICATE`；派生表别名必填、列名须唯一。

---

## 10. 视图

- **VW-01** `VIEW Name AS query;` 声明只读关系：名称进入顶层命名空间（重名 `E_SEM_DUPLICATE`）；列为其查询输出列（来自首分支输出列名，须唯一）。
- **VW-02** 视图可被规则原子、操作 `REQUIRES`、查询 `FROM`、`table.read`、`objects.*` 引用；视图只读，对视图写报 `E_SEM_UNDEFINED`（不是表）。
- **VW-03** 依赖图含规则关系与视图两类节点；规则关系与视图混在同一环报 `E_SEM_VIEW_RECURSION`（只允许纯规则环或纯视图环）。
- **VW-04** 递归视图（SCC 内）必须：顶层为 `UNION` 且首分支不引用本 SCC 视图；整个查询无聚合、无 `EXISTS`/`NOT EXISTS`/`NOT IN`/一元 `NOT`、无引用本 SCC 的标量子查询；顶层无 `ORDER BY`/`LIMIT`；违反报 `E_SEM_VIEW_RECURSION`。
- **VW-05** 求值：递归视图按最小不动点（超限 `E_EVAL_LIMIT`）；非递归视图按依赖拓扑序求值一次并在本次求值上下文缓存（依赖规则关系的视图须在相应规则不动点收敛后求值）。

---

## 11. 模块系统

- **MOD-01** 模块头位于声明之前：`MODULE <Ident>` 至多一条且必须是首条语句；`IMPORT` 必须在一切声明之前；违反报 `E_PARSE_UNEXPECTED`。缺省模块名：入口为 `"main"`，被导入文件取文件名去扩展。
- **MOD-02** `IMPORT <string 路径> [AS <Ident>]`：路径必须是字符串字面量，相对当前文件所在目录解析，不得越出装载根（越界/不存在/非字符串/导入内容包均报 `E_MODULE_IMPORT`，`phase: 'load'`，span 指向该 `IMPORT`）。
- **MOD-03** 依赖图 `A → B`（A 导入 B）出现环（含自导入）→ `E_MODULE_CYCLE`（定位触发环的 `IMPORT`），`related` 给出环上各节点真实 `IMPORT` 位置（`kind:'import-cycle'`）。
- **MOD-04** 同一文件按规范化相对路径去重只装载一次；装载顺序为导入语句后序（被依赖者先，入口最后）。
- **MOD-05** `EXPORT T1, T2, …` 列出的模板名必须在本模块有对应 `TEMPLATE` 声明，否则 `E_MODULE_EXPORT`（定位在 `EXPORT` 行）。
- **MOD-06** 装载图中所有模块的模板进入同一张全局模板表，模板名全局唯一；跨模块或同模块重名均 `E_SEM_DUPLICATE`（定位后一份，`related` 含前一份 `template-decl`）。
- **MOD-07** 可见性（R3 简化口径，见勘误 E-09）：模块 M 可 `APPLY` 模板 T 当且仅当 `T.ownerModule === M` 或 `T.exported`；书写嵌套 `APPLY` 的"模块"是外层模板的所属模块；不可见报 `E_TEMPLATE_UNDEFINED`；已导出模板对全装载图可见（传递合并，不要求直接 `IMPORT`）。
- **MOD-08** 展开产物归属调用方模块（顶层 `APPLY` 归所在模块；模板体内嵌套 `APPLY` 归最外层调用方）；模块顶层普通声明不跨模块可见。
- **MOD-09** 模块内普通声明仍进全局命名空间并带 `module` 归属标注；`workspace.list` 返回模块清单与 summary。

---

## 12. 模板

- **TPL-01** 模板语法 `TEMPLATE Name($p1, $p2, …) BEGIN 语句* END`：形参可空、名去重（重名 `E_SEM_DUPLICATE`）；模板体只允许 `TYPE/ENUM/TABLE/VIEW/RULE/CONSTRAINT/OPERATION/COMMAND` 与 `APPLY`；不允许 `MODULE/IMPORT/EXPORT`、嵌套 `TEMPLATE`、裸查询/裸表达式（`E_PARSE_UNEXPECTED`）；缺 `END` 报 `E_PARSE_EXPECTED`。
- **TPL-02** `APPLY Name(args)` 可出现在模板体或模块顶层（声明之间），顺序不影响语义；实参只允许标识符或字面量（int/float/string/bool/`@enum`/负数值）；空实参表合法；实参数量不符 `E_TEMPLATE_ARITY`。
- **TPL-03** 参数替换分位置：名称位置（类型/枚举/枚举值/表/列/键列引用/规则名/规则头变量/视图/约束/操作/操作形参/命令/目标谓词名/`APPLY` 目标与嵌套实参）只接受标识符，传字面量报 `E_TEMPLATE_ARG`；表达式位置按上下文替换为列引用、变量引用或字面量；`LIMIT` 位置仅接受非负 `Int` 字面量，其他 `E_TEMPLATE_ARG`。
- **TPL-04** 模板是结构化替换而非文本宏：实参原样注入、不拼接、不二次解析、不代入第二个模板再解释；`$p` 不递归求值；模板体内出现未声明 `$x` 报 `E_TEMPLATE_ARG`；未使用的形参合法。
- **TPL-05** 展开在语义分析、约束检查、操作执行之前完成；解释器看不到模板；展开产物进入既有 `analyzeSystem` 走完整 sema，违规以既有 `E_SEM_*` 码报在生成物上。
- **TPL-06** 展开限制（均在展开期、`phase: 'load'`）：模板体语句数 ≤ 200（`E_TEMPLATE_LIMIT`，即使未被 APPLY 也检查）；单次装载展开生成的顶层声明总数 ≤ 2000（`E_TEMPLATE_LIMIT`）；嵌套展开深度 ≤ 16（顶层 `APPLY` 为深度 1，超限 `E_TEMPLATE_DEPTH`）；边界值（200/2000/16）通过。
- **TPL-07** 展开调用栈上再次出现同一模板 → `E_TEMPLATE_CYCLE`（定位回边 `APPLY`，`related` 帧由外到内）；环优先于深度限制（进入第 N+1 次展开前先查栈）。
- **TPL-08** 卫生改名：模板体内直接书写的顶层声明名（类型/枚举/枚举值/表/规则/视图/约束/操作/命令）与内部引用同步改名为 `<Orig>__<TemplateName>_<n>`，`n` 为本次装载全局展开序号（每次 `APPLY` 自增）；列名/操作形参/规则头变量等局部名不改名。
- **TPL-09** 由 `$p` 实参注入的标识符与字面量（含 `@Enum` 字面量）一律不改名：调用方枚举字面量永远指调用方作用域；模板体内直接书写的枚举字面量仍卫生改名。
- **TPL-10** 展开产物 `span` 定位到 `APPLY` 调用点（嵌套生成的保持最内层调用点）；生成物诊断 `message` 带模板前缀，`related` 含 `expansion`/`template-decl` 帧（嵌套时由外到内）。
- **TPL-11** 展开生成的规则参与既有分层（strata）与依赖图（`depGraph.rules`），与手写声明等同；模板展开不读取运行时数据/文件/网络/时间/随机。

---

## 13. 运行时工作区

- **RUN-01** 工作区持有 `workspaceId/instanceId/revision`；只读操作（validate/查询/读取/dryRun/describe/prove/impact）不改变 revision、实例与数据表；每次成功写使 revision 单调 +1。
- **RUN-02** 单写者并发互斥：同一工作区并发写 → `E_HOST_CONCURRENT_WRITE`；符号链接/相对路径越出工作区根 → `E_HOST_PATH_OUTSIDE_WORKSPACE`。
- **RUN-03** `command.dryRun`、`analyze.explainUnavailable`、`analyze.prove`、`save.verify`、`save.inspect` 均无副作用（不消耗 RNG、不写盘、不改 revision）。
- **RUN-04** `analyze.impact` 返回目标对象的上游/下游、受影响规则/视图/约束/操作/命令（含模板生成物，标注模块归属）；未知对象 `E_SEM_UNDEFINED`，缺 `target` 报 `E_ARG_MISSING`。
- **RUN-05** `analyze.prove` 对"关系+元组"给出证明树（节点带规则/事实来源）；不可证时如实返回不可证结论（不伪造证明）。
- **RUN-06** Host 只读模式（`allowWrite:false`）下全部写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`）返回 `E_PERMISSION_DENIED`，不触达运行时。

---

## 14. 存档、迁移与重放

- **SAVE-01** 存档为 JSON，顶层键：`format`、`formatVersion`（恒为 `1`）、`languageVersion`、`systemVersion`、`contentPack`、`tables`、`rng`、`revision`、`actionLog`、`checksum`，可选 `schemaVersion`（缺省 `1`）；见勘误 E-02。
- **SAVE-02** 载入校验按固定 13 步顺序执行（格式 → 版本 → 契约 → 校验和 → 表/列/类型 → 键唯一 → 约束 → …），首个失败即返回对应 `E_SAVE_FORMAT`/`E_SAVE_CONTRACT`/`E_SAVE_CHECKSUM`/`E_SAVE_INVARIANT` 等；顺序可观察。
- **SAVE-03** `checksum` 为 `fnv1a`（对排除 `checksum` 字段的规范 JSON 计算）；篡改任一语义字段 → `E_SAVE_CHECKSUM`。
- **SAVE-04** 存档 `tables` 不含静态表行；`rng` 含 `seed/state`；`actionLog` 逐步记录（含结果码、diff、rngDraws）。
- **SAVE-05** `save.save` 必填 `workspaceId/expectedRevision/requestId`；`savePath` 可省略或须位于工作区根内；输出确定性（同状态同请求同内容）且幂等（同 requestId 不重复写）。
- **SAVE-06** `save.load` 替换当前工作区实例：`instanceId` 改变、`revision` 保留存档值、`actionLog` 取存档内容；参数缺失/文件不存在有专用错误码。
- **SAVE-07** `save.replay` 只读重放：不改变活动工作区、不写盘、不递增 revision；空日志重放合法。
- **SAVE-08** 重放比较项：每步结果码（`committed`/`unavailable`/错误码）、`revision`、`rngDraws`、RNG 状态、存档表全量行、`diff`，以及终点状态；首个不一致立即停止并报 `E_SAVE_REPLAY_MISMATCH`（含步骤号），成功返回 `{verified:true, steps, tables, rng, revision, actionLog, factsPerStep}`。
- **SAVE-09** 存档 `schemaVersion` 与当前 Host `schemaVersion` 不符 → `E_MIGRATION_REQUIRED`（见勘误 E-03；`options.migrationRequiredCode` 不存在）。
- **SAVE-10** 迁移规格文件 `migrations/chalk-migrations.json`（`format: 'chalk-migrations'`, `version: 1`，`migrations[]` 含 `from/to/ops`，可选 `schemas`）；操作仅 `renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue`；错误族 `E_MIGRATION_FORMAT/NO_PATH/OP/VERSION/REQUIRED`；无路径 → `E_MIGRATION_NO_PATH`。
- **SAVE-11** `save.migrate` 支持 `dryRun`（无副作用预览步骤/目标版本）；执行时原子写（临时文件 + 改名），失败原档不变（每步诊断）且**不改写 actionLog**；迁移完成后的存档可 `save.verify` 通过；`save.replay` 以当前模型重放原 `actionLog`，一致时通过、不一致时如实报 `E_SAVE_REPLAY_MISMATCH`（见勘误 E-13）。
- **SAVE-12** 存档只读操作族：`save.list`（列表）、`save.inspect`（概览）、`save.verify`（校验结论与诊断）均无副作用；只读模式下可用。

### 14.1 版本契约与重放语义（v0.1 澄清）

- 存档只记录身份字段 `systemVersion`、`contentPack{name,version}`、`languageVersion` 与 `schemaVersion`，不携带规则正文、静态表行或内容摘要（`modelDigest` 列入 v0.2 backlog）；`checksum` 为 FNV-1a，只用于发现意外损坏/字段篡改，不是密钥签名。
- `save.replay` 使用**当前工作区模型**（当前规则、当前静态表与内容包初始行）加存档内 `rng.seed/state` 与 `actionLog` 重建并重放；`save.verify`/`save.load` 只比对上述身份字段与存档表契约（SAVE-02/SAVE-04）。
- 因此修改规则、静态表或内容包初始行时必须提升 `systemVersion`（规则/系统语义变化）或 `contentPack.version`（内容变化）；未提升时不会在契约阶段被拦截，差异会在后续查询结果或 `save.replay` 的 `E_SAVE_REPLAY_MISMATCH` 中暴露。
- 迁移不改写 `actionLog`（R4 子集 §3.2）；改变表结构/存档表数据的迁移后 `save.replay` 如实报 `E_SAVE_REPLAY_MISMATCH`，仅不改变重放所依赖表数据的迁移可通过（勘误 E-13）。
- `evalLimit` 入参：缺省/`null` → 200000；显式值须为正安全整数（否则 Host `E_ARG_TYPE`/`phase:'load'`，MCP 读工具 `-32602 E_MCP_INVALID_PARAMS`）；求值期诊断定位与 `E_EVAL_LIMIT` 归因见勘误 E-12。

---

## 15. Host API

- **HOST-01** `API_VERSION = '1.0'`，共 21 个方法，顺序冻结（只追加）：`workspace.validate`、`workspace.open`、`workspace.close`、`workspace.list`、`objects.list`、`objects.describe`、`table.read`、`query.run`、`command.dryRun`、`command.execute`、`analyze.explainUnavailable`、`analyze.impact`、`save.save`、`save.load`、`save.replay`、`workspace.source`、`save.list`、`save.inspect`、`save.verify`、`save.migrate`、`analyze.prove`。
- **HOST-02** 统一 13 字段信封：成功 `ok:true` + `data`，失败 `ok:false` + `kind`（`error`/`unavailable`）+ `code`/`message`/`phase`/`diagnostics`/`data` 等；四端（CLI/Workbench/MCP/Host）对外结构一致。
- **HOST-03** 诊断对象 8 字段（`code/message/phase/file/line/col/related/severity` 口径）；`related` 可携带 `import-cycle`/`template-decl`/`expansion` 链。
- **HOST-04** 游标绑定 `(hostId, workspaceId, instanceId, revision)`：跨 Host 使用报 `E_HOST_STALE_CURSOR`，工作区关闭/重载/变更后旧游标失效。
- **HOST-05** 写方法参数校验严格：必填缺失/含 `undefined`/类型错按 `E_ARG_*`/`E_TYPE_MISMATCH` 报错而非 `E_INTERNAL`；未绑定诊断定位到真实变量位置。
- **HOST-06** 写幂等三元组 `(workspaceId, instanceId, requestId)`；`expectedRevision` 必须等于当前 revision，否则 `E_STALE_REVISION` 且无状态变化；`requestId` 冲突 `E_HOST_DUPLICATE_REQUEST`。
- **HOST-07** 一切路径参数（`systemPaths/contentPaths/savePath/saveId`）受工作区沙箱校验：越出工作区根/符号链接逃逸报 `E_HOST_PATH_OUTSIDE_WORKSPACE`。
- **HOST-08** 过期 revision：四端一致报 `E_STALE_REVISION` 且无状态变化；客户端不得自动重试掩盖冲突。
- **HOST-09** 存档相关方法参数与返回符合 `HOST-API-V1.md`：`save.list/inspect/verify/replay/migrate` 在只读模式下可用（`migrate` 的写语义经写模式门控）。
- **HOST-10** 只读模式为默认安全姿态：`workspace.validate/open`、查询、读取、dryRun、解释/影响/证明、只读存档方法可用；写方法一律 `E_PERMISSION_DENIED`。
- **HOST-11** CLI 为 Host API 的薄封装：`validate`、`run --json`、`query`、`table`、`objects`、`save`、`load`、`replay`、`migrate` 子命令与 Host 结果一致；`--json` 输出机器可读信封。

---

## 16. 错误模型

- **ERR-01** 错误码全集 104 个，注册表 `docs/ERROR-CODES.md` 与 `tests/conformance/error-codes.js` 双向校验：`src/` 引用的每个码在注册表存在，注册表每码有产生源及正/负例测试。
- **ERR-02** 每个错误带 `phase`（`lex`/`parse`/`load`/`query`/`command`/`save`/`host` 等）且与来源阶段一致：静态错在装载期报告；`query.run` 的查询错误 `phase: 'query'`；命令执行错误 `phase: 'command'`；存档错误 `phase: 'save'`。
- **ERR-03** 诊断定位：主诊断 `file/line/col` 指向触发点（模板生成物指向 `APPLY` 调用点）；`related` 链用于环、重名、展开帧等次要位置；错误不携带不可信 HTML/脚本。
- **ERR-04** 未知/未注册内部缺陷以 `E_INTERNAL` 兜底（不得静默成功）；参数类问题不得落入 `E_INTERNAL`。

---

## 17. MCP 服务端

- **MCP-01** 协议版本 `2026-07-28`（无状态，见勘误 E-11）：`server/discover` 返回 `DiscoverResult`——`resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`（`{name:"chalk-mcp", version:"1.0.0"}`）与 `instructions`；每个请求（`server/discover`/`tools/list`/`tools/call`/`resources/*`/`ping`）的 `params._meta` 必填 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`（对象，可为 `{}`；`clientInfo` 可选），缺任一报 JSON-RPC `-32602`（`data.code:"E_MCP_INVALID_PARAMS"`、`data.missing[]`；`clientCapabilities` 非对象则 `data.reason:"invalid_type"`）；`protocolVersion` 不等于 `2026-07-28` 报 `-32022`（`UnsupportedProtocolVersionError`，`data:{supported:["2026-07-28"], requested}`）。
- **MCP-02** 默认只读：`tools/list` 恰为 9 个只读工具（`chalk_open`、`chalk_query`、`chalk_list_objects`、`chalk_describe_object`、`chalk_read_table`、`chalk_validate`、`chalk_dry_run`、`chalk_impact`、`chalk_workspace_list`），不含任何写/会话/shell/fs/网络工具；未知工具名 → `-32602 E_MCP_UNKNOWN_TOOL`。
- **MCP-03** 只读工具全部经 Host API（打开/查询/列举/描述/读表/校验/dryRun/影响/工作区列表），返回 `structuredContent = {…Host 信封, tool}` 且 `content[0].text = JSON.stringify(structuredContent)`；业务错误为正常 tool result（`isError:false`，`ok:false`，带码）。
- **MCP-04** 只读性：只读工具调用不改变 revision、不改夹具文件、不在工作区写产物。
- **MCP-05** 资源：`resources/list` 暴露 summary/objects/object/source；`resources/read` 返回标准 `contents`；source 资源经 `workspace.source`（单条上限 64KiB，超限截断并标注 `truncated:true`）；未知资源 `E_MCP_UNKNOWN_RESOURCE` / 找不到 `E_MCP_RESOURCE_NOT_FOUND`。
- **MCP-06** 写模式开启（`--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1`，任一为真）后 `tools/list` 追加 4 个写工具（共 13）：`execute_command`、`save_snapshot`、`load_save`、`migrate_save`；输入 schema 严格（`additionalProperties:false`、必填、类型校验），违规 `-32602 E_MCP_INVALID_PARAMS`。
- **MCP-07** 写工具每次调用须走 MRTR + elicitation 逐次确认：首次调用返回 `resultType:'input_required'` 的 `elicitation/create`（`decision: accept|decline`）与 `requestState`，服务端不执行；业务上已失败（stale/不存在/不可用/无迁移路径/存档非法）则直接返回 Host 信封且不弹确认；客户端未声明 elicitation 能力 → JSON-RPC `-32021`（`MissingRequiredClientCapabilityError`，`data.requiredCapabilities.elicitation = {form:{}}`，并附 `data.code:'E_APPROVAL_REQUIRED'`、`data.reason:'client_capability_missing'`、`data.tool`；不发放 `requestState`、审计 `approval_rejected`）；`decline`/响应缺失/不匹配/篡改/过期/nonce 重放 → `E_APPROVAL_REQUIRED`（对应 `reason`）且不执行，`declined` 消费 nonce。
- **MCP-08** `requestState = "v1." + b64url(canonicalJson(payload)) + "." + b64url(HMAC-SHA256(secret, signingInput))`，`payload` 含 `tool/argsDigest/workspaceId/expectedRevision/requestId/nonce/exp`；HMAC 比较用常量时间；nonce 一次性，TTL 默认 120000ms（`CHALK_MCP_APPROVAL_TTL_MS`）；确认通过后带 `approvalId` 调用 Host 并一次性消费 nonce。
- **MCP-09** 审计：仅写模式写审计；`CHALK_MCP_AUDIT` 指定路径（相对工作区根，默认 `.chalk-audit/mcp-audit.jsonl`，越界启动失败）；JSONL 每行 15 字段；覆盖 `approval_requested/approval_rejected/declined/executed/denied`；不记录整份存档与 args 明文；审计写失败 → `E_MCP_AUDIT_FAILED` 拒绝写（不静默降级）。
- **MCP-10** 限额：单行请求 ≤ 1 MiB（`CHALK_MCP_MAX_LINE`，超限 `-32600 E_MCP_LIMIT_EXCEEDED`）、每会话 `tools/call` ≤ 500（`CHALK_MCP_MAX_CALLS`，超限 `-32000 E_MCP_LIMIT_EXCEEDED`）、结果序列化 ≤ 1 MiB（`CHALK_MCP_MAX_RESULT_BYTES`，超限 `-32000 E_MCP_RESULT_TOO_LARGE`）、`chalk_open` 的 `evalLimit` 钳制到 `CHALK_MCP_MAX_EVAL_LIMIT`（默认 200000）。
- **MCP-11** 不可信内容防护：工作区/存档来源的工具结果与资源外层 `structuredContent` 追加 `contentTrust:'untrusted-data'`；命中疑似注入模式（忽略大小写）追加 `warnings:[{code:'E_MCP_UNTRUSTED_CONTENT', message, pattern}]`；工具语义不因文本内指令改变。
- **MCP-12** 协议健壮性与进程行为：未知方法 `-32601`（`data.code:"E_MCP_UNKNOWN_METHOD"`）、坏 JSON `-32700`、非法请求 `-32600 E_MCP_INVALID_REQUEST`、`initialize` 不支持（`-32601`，`data.supported:["2026-07-28"]`，message 列出支持版本）；缺少/非法必填 `_meta` 为 `-32602`（见 MCP-01），未知/未注册工具为 `-32602 E_MCP_UNKNOWN_TOOL`；stdout 只输出合法 JSON-RPC 帧（逐行可解析、id 保留、无多余日志）；stdin EOF 退出码 0；非法 `CHALK_ROOT` 非 0 退出且 stdout 无输出。
- **MCP-13** 写工具执行语义与 Host 一致：`execute_command` 原子生效（revision+1、diff/rngDraws 返回、同 requestId 幂等）；`save_snapshot` 写档（覆盖须在摘要中提示）；`load_save` 替换实例；`migrate_save` 支持 `dryRun` 无副作用预览与确认后原子迁移（`schemaVersion` 推进）。

---

## 18. Workbench

- **WB-01** 默认只读：`GET/HEAD /api/mode` 返回 `{ok:true, mode:'readonly', enableWrite:false, readonlyMethods:[17 个], writeMethods:[], apiVersion:'1.0'}`；只读/会话白名单 17 个方法（见勘误 E-05），其余方法不进白名单。
- **WB-02** 只读模式下任何写方法（即使带 `confirm:true`）与未知方法一律 `403 E_WB_READONLY`（白名单判定先于 confirm 门，不触达 Host，不产生副作用）。
- **WB-03** 写模式（`--enable-write` 或 `createWorkbenchServer({enableWrite:true})`）：`/api/mode` 报告 `mode:'write'` 与 4 个写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`）；写方法必须带 `confirm === true`，否则 `403 E_WB_CONFIRM_REQUIRED`（不触达 Host）；通过后剥离 `confirm` 再转发。
- **WB-04** 七步旅程经 `POST /api/invoke` 完成：打开/校验 → 对象树（含模块与模板生成物、静态表只读）→ 查询编辑器（列类型、行数、耗时、truncated/nextCursor、诊断行列）→ 命令控制台（dryRun 摘要 + 确认对话框含当前 revision + 客户端 `requestId` + diff/rngDraws 结果面板）→ 证明/解释/影响面板 → 存档面板（list/inspect/verify/save/load/migrate 预览/确认/replay）→ 边界。
- **WB-05** 网络与请求约束：仅监听 `127.0.0.1`；同源校验（跨源 403，无 CORS 通配头）；`Content-Type: application/json`；请求体 ≤ 1 MiB（超大 413）；非法 JSON/缺 method/类型错 400；非法参数或不存在根目录时 CLI 非 0 退出。
- **WB-06** 前端静态资产安全：无外链、无 `innerHTML`、无 `eval`；写方法仅经统一 `invokeWrite`（带 `confirm:true`）路径；静态文件路径白名单，拒绝目录列举与越界路径。
- **WB-07** Workbench 不写盘：只读 Journey 后夹具目录哈希不变、无日志/存档/缓存产物；服务端不直接读写数据文件，全程经 Host API，不引用 `src/core|sema|interp|persist`。
- **WB-08** 存档面板与迁移：写模式下 `save.save → save.list/inspect/verify/replay` 全程一致；`save.load` 确认门与实例替换；`save.migrate` 先 dryRun 预览，失败原档不变，成功后迁后 verify 通过；replay 与不重写的 actionLog 一致时通过、不一致时如实报 `E_SAVE_REPLAY_MISMATCH`（见勘误 E-13）。
- **WB-09** 契约版本透传：CLI `--schema-version <n>`（≥1 安全整数，非法值非 0 退出）经 `createWorkbenchServer({schemaVersion})` 透传 Host（缺省 1），与 MCP `CHALK_SCHEMA_VERSION` 同口径。
- **WB-10** 页面自描述：`GET /` 返回含只读/只写徽标（`mode-badge`）与 25 个 `data-testid` 的页面；前端依据 `/api/mode` 渲染并决定写入口可用性。

---

## 19. 非功能约束

- **NFR-01** 静态扫描（`scripts/scan-no-game-terms.js`）：`src/` 25 个文件零游戏领域术语（词边界匹配）；核心层禁 `fs/child_process/net/http`；MCP 服务端不直读文件；Workbench 服务端方法白名单化；扫描结果 0 命中。
- **NFR-02** 无编译产物（SCO-01）：`src/` 不含 `compiler/ir/bytecode/artifacts` 目录或 `compiler.js`；解释器直解。
- **NFR-03** 性能基线：查询/规则不动点/命令执行/存档读写有基准脚本与阈值记录（`docs/archive/phase-reports/R4.md` 性能节）；基线为参考性指标（非 SLA）。
- **NFR-04** 四端一致性 18 项（CONS-01…CONS-18）：validate/objects/describe/table.read/query.run/dryRun/explainUnavailable/impact/prove/source/只读性/写一致性/存档一致性/存档只读族/写后读取/过期 revision/错误信封/迁移一致性。
- **NFR-05** 规范示例逐字测试：R1/R2（`tests/conformance/spec-examples.js`）、R3（`tests/conformance/r3-spec-examples.js`）与本文（`tests/conformance/spec-v0.1.js`）的 `chalk-*` 代码块均被抽取并逐字执行。
- **NFR-06** 一致性与回归入口：`node tests/conformance/run.js` 汇总特性矩阵、示例、Host v1、错误码与本文校验；`node tests/run.js`、`node tests/r3/run.js`、`node tests/r4/run.js`、`node tests/mcp/run.js`、`node tests/workbench/e2e.js`、`node tests/consistency/run.js`、`node tests/examples/run.js` 逐层覆盖。

---

## 20. 逐字示例

> 本节所有代码块由 `tests/conformance/spec-v0.1.js` 抽取并**逐字执行**：
> - `chalk-file`：写入临时模型目录（`id` 为模型名，`path` 为文件相对路径，`entry` 标记入口文件）；
> - `chalk-open`：以该模型调用 `workspace.open`，`expect=error:CODE` 断言装载期（`phase:'load'`）失败；
> - `chalk-query`：在同一模型的共享只读工作区上执行 `query.run`，`expect=rows` 断言结果形状，`rows=` 断言精确行；
> - `chalk-flow`：在**全新**工作区上按行执行 `EXEC <command> <json args> => ok|unavailable|error:CODE` 与 `QUERY <query> => <json rows>|rows|error:CODE`（每次 EXEC 使用上一步返回的 revision 与独立 requestId）。

### 20.1 核心纵切（模型 `m-core`）

```chalk-file id=m-core path=system.chalk entry
ENUM Kind { sword, potion }

TABLE Item {
  id Int PRIMARY KEY
  name String
  kind Kind
  price Int
}

SAVE TABLE Hero {
  id Int PRIMARY KEY
  gold Int
  hp Int
}

SAVE TABLE Bag {
  hero Int
  item Int
  qty Int
  KEY (hero, item)
}

RULE Affordable(h, i) {
  Hero(h, gold, _),
  Item(i, _, _, price),
  gold >= price
}

CONSTRAINT NonNegativeGold {
  Hero(_, gold, _),
  gold < 0
}

OPERATION Buy(hero: Int, item: Int, qty: Int) {
  REQUIRES {
    Hero(hero, gold, _),
    Item(item, _, _, price),
    qty > 0,
    gold >= price * qty
  }
  WHERE {
    total = price * qty
  }
  EFFECTS {
    set Hero(hero) { gold = gold - total },
    add Bag(hero, item, qty)
  }
}

COMMAND buy(hero: Int, item: Int, qty: Int) -> Buy(hero, item, qty)
```

```chalk-file id=m-core path=content.chalkc
CONTENT PACK "core" VERSION 1;
Item: (1, "Sword", @sword, 20), (2, "Potion", @potion, 5);
Hero: (1, 30, 100);
```

初始状态查询（规则关系、静态表、存档表；`TABLE` 与 `SAVE TABLE` 同口径可查）：

```chalk-query id=Q-CORE-1 model=m-core expect=rows rows=[[1,"Sword",20],[2,"Potion",5]]
SELECT id, name, price FROM Item ORDER BY id ASC
```

```chalk-query id=Q-CORE-2 model=m-core expect=rows rows=[[1,1],[1,2]]
SELECT h, i FROM Affordable ORDER BY h ASC, i ASC
```

```chalk-query id=Q-CORE-3 model=m-core expect=rows rows=[[30]]
SELECT gold FROM Hero WHERE id = 1
```

事务流程：成功扣款 → 余额不足不可用 → 数量非法不可用 → 状态不变：

```chalk-flow id=F-CORE model=m-core
QUERY SELECT gold FROM Hero WHERE id = 1 => [[30]]
EXEC buy {"hero":1,"item":1,"qty":1} => ok
QUERY SELECT gold FROM Hero WHERE id = 1 => [[10]]
QUERY SELECT hero, item, qty FROM Bag ORDER BY hero ASC, item ASC => [[1,1,1]]
EXEC buy {"hero":1,"item":1,"qty":1} => unavailable
EXEC buy {"hero":1,"item":2,"qty":3} => unavailable
EXEC buy {"hero":1,"item":1,"qty":0} => unavailable
QUERY SELECT gold FROM Hero WHERE id = 1 => [[10]]
```

### 20.2 规则、否定与视图（模型 `m-rule`）

```chalk-file id=m-rule path=system.chalk entry
TABLE Edge {
  a Int
  b Int
  KEY (a, b)
}

SAVE TABLE Seed {
  n Int PRIMARY KEY
}

RULE Path(x, y) { Edge(x, y) }
RULE Path(x, y) { Path(x, z), Edge(z, y) }

RULE HasEdge(n) { Edge(n, _) }

RULE Isolated(n) {
  Seed(n),
  NOT HasEdge(n)
}

VIEW Near AS SELECT p.x AS a, COUNT(*) AS cnt FROM Path AS p GROUP BY p.x;
```

```chalk-file id=m-rule path=content.chalkc
CONTENT PACK "graph" VERSION 1;
Edge: (1, 2), (2, 3), (3, 4), (10, 11);
Seed: (1), (4), (7), (10);
```

递归最小不动点：`1` 经 `2,3` 可达 `4`：

```chalk-query id=Q-RULE-1 model=m-rule expect=rows rows=[[2],[3],[4]]
SELECT y FROM Path WHERE x = 1 ORDER BY y ASC
```

分层否定（`Seed` 中 `4` 与 `7` 无出边，不在 `HasEdge` 内）：

```chalk-query id=Q-RULE-2 model=m-rule expect=rows rows=[[4],[7]]
SELECT n FROM Isolated ORDER BY n ASC
```

视图分组聚合（`Path` 为规则关系）：

```chalk-query id=Q-RULE-3 model=m-rule expect=rows rows=[[1,3],[2,2],[3,1],[10,1]]
SELECT a, cnt FROM Near ORDER BY a ASC
```

### 20.3 查询层（模型 `m-query`）

```chalk-file id=m-query path=system.chalk entry
TABLE Sale {
  id Int PRIMARY KEY
  kind String
  price Int
}

SAVE TABLE Wallet {
  id Int PRIMARY KEY
  balance Int
}

SAVE TABLE Cart {
  wallet Int
  sale Int
  KEY (wallet, sale)
}
```

```chalk-file id=m-query path=content.chalkc
CONTENT PACK "shop" VERSION 1;
Sale: (1, "a", 10), (2, "a", 20), (3, "b", 5);
Wallet: (1, 30), (2, 5);
Cart: (1, 1), (1, 3), (2, 2);
```

分组 + `HAVING` + `ORDER BY`：

```chalk-query id=Q-QUERY-1 model=m-query expect=rows rows=[["a",2,30],["b",1,5]]
SELECT kind, COUNT(*) AS n, SUM(price) AS total FROM Sale GROUP BY kind HAVING COUNT(*) >= 1 ORDER BY kind ASC
```

`IN (子查询)` 与集合去重：

```chalk-query id=Q-QUERY-2 model=m-query expect=rows rows=[[1],[2]]
SELECT c.wallet FROM Cart AS c WHERE c.sale IN (SELECT s.id FROM Sale AS s WHERE s.kind = "a") ORDER BY c.wallet ASC
```

相关标量子查询：

```chalk-query id=Q-QUERY-3 model=m-query expect=rows rows=[[1,2],[2,1]]
SELECT k.id AS wallet, (SELECT COUNT(*) FROM Cart AS c WHERE c.wallet = k.id) AS items FROM Wallet AS k ORDER BY wallet ASC
```

空集聚合（`COUNT=0`、`SUM=0`、`PRODUCT=1`，见勘误 E-01）：

```chalk-query id=Q-QUERY-4 model=m-query expect=rows rows=[[0,0,1]]
SELECT COUNT(*) AS n, SUM(price) AS s, PRODUCT(price) AS p FROM Sale WHERE price > 100
```

`UNION` 去重合并与整体 `ORDER BY`：

```chalk-query id=Q-QUERY-5 model=m-query expect=rows rows=[[1],[2]]
SELECT id AS x FROM Sale WHERE id = 1 UNION SELECT id AS x FROM Sale WHERE id = 2 ORDER BY x ASC
```

静态错误（`LIMIT` 需 `ORDER BY`；分组列非法）：

```chalk-query id=Q-QUERY-E1 model=m-query expect=error:E_SEM_LIMIT_ORDER
SELECT id AS i FROM Sale LIMIT 2
```

```chalk-query id=Q-QUERY-E2 model=m-query expect=error:E_SEM_AGG_GROUP
SELECT kind, id FROM Sale GROUP BY kind
```

运行期错误（空集 `MIN`）：

```chalk-query id=Q-QUERY-E3 model=m-query expect=error:E_EVAL_EMPTY_MINMAX
SELECT MIN(price) AS m FROM Sale WHERE price > 100
```

### 20.4 随机、约束与固定种子（模型 `m-rng`）

```chalk-file id=m-rng path=system.chalk entry
ENUM Mood { calm, angry }

SAVE TABLE Hero {
  id Int PRIMARY KEY
  hp Int
  mood Mood
}

CONSTRAINT HpNonNeg {
  Hero(_, hp, _),
  hp < 0
}

OPERATION Roll() {
  REQUIRES { Hero(1, hp, _) }
  WHERE { r = RANDOM(1, 6) }
  EFFECTS { set Hero(1) { hp = hp + r } }
}

OPERATION Hurt(n: Int) {
  REQUIRES {
    Hero(1, hp, _),
    n > 0
  }
  EFFECTS { set Hero(1) { hp = hp - n } }
}

OPERATION Calm() {
  EFFECTS { set Hero(1) { mood = @calm } }
}

COMMAND roll() -> Roll()
COMMAND hurt(n: Int) -> Hurt(n)
COMMAND calm() -> Calm()
```

```chalk-file id=m-rng path=content.chalkc
CONTENT PACK "rng" VERSION 1;
Hero: (1, 10, @calm);
```

固定种子 `20261227`：`RANDOM(1, 6)` 的首次抽取为 `2`（`stateAfter = 1851827040`），故 `hp: 10 → 12`；随后 `hurt(9999)` 违反约束整体回滚（`E_INVARIANT`，hp 仍 12）；`hurt(0)` 不可用：

```chalk-flow id=F-RNG model=m-rng seed=20261227
QUERY SELECT hp, mood FROM Hero WHERE id = 1 => [[10,"calm"]]
EXEC roll => ok
QUERY SELECT hp FROM Hero WHERE id = 1 => [[12]]
EXEC hurt {"n":9999} => error:E_INVARIANT
QUERY SELECT hp FROM Hero WHERE id = 1 => [[12]]
EXEC hurt {"n":0} => unavailable
EXEC calm => ok
QUERY SELECT mood FROM Hero WHERE id = 1 => [["calm"]]
```

### 20.5 模块、模板与卫生（模型 `m-meta`）

```chalk-file id=m-meta path=lib.chalk
MODULE lib
EXPORT Counter

TEMPLATE Counter($tbl, $capRule, $cap)
BEGIN
  SAVE TABLE $tbl {
    id Int PRIMARY KEY
    n Int
  }
  CONSTRAINT $capRule {
    $tbl(_, n),
    n > $cap
  }
END
```

```chalk-file id=m-meta path=main.chalk entry
MODULE app
IMPORT "lib.chalk"

APPLY Counter(Hits, HitsCap, 5)

OPERATION Inc() {
  REQUIRES { Hits(1, n) }
  WHERE { next = n + 1 }
  EFFECTS { set Hits(1) { n = next } }
}

COMMAND inc() -> Inc()
```

```chalk-file id=m-meta path=hits.chalkc
CONTENT PACK "counter" VERSION 1;
Hits: (1, 0);
```

模板生成的是普通存档表与普通约束：`n` 从 0 递增到上限 5，第 6 次 `inc` 违反上限约束被回滚：

```chalk-flow id=F-META model=m-meta
QUERY SELECT n FROM Hits WHERE id = 1 => [[0]]
EXEC inc => ok
EXEC inc => ok
EXEC inc => ok
EXEC inc => ok
EXEC inc => ok
QUERY SELECT n FROM Hits WHERE id = 1 => [[5]]
EXEC inc => error:E_INVARIANT
QUERY SELECT n FROM Hits WHERE id = 1 => [[5]]
```

### 20.6 装载期负例（模型 `m-bad`、`m-badrule`）

内容包跨块/同块键重复 → `E_CONTENT_KEY`：

```chalk-file id=m-bad path=system.chalk entry
TABLE Hero {
  id Int PRIMARY KEY
  gold Int
}
```

```chalk-file id=m-bad path=dup.chalkc
CONTENT PACK "dup" VERSION 1;
Hero: (1, 10), (1, 20);
```

```chalk-open id=O-BAD-KEY model=m-bad expect=error:E_CONTENT_KEY
open
```

不安全否定 → `E_SEM_UNSAFE_NEGATION`：

```chalk-file id=m-badrule path=system.chalk entry
TABLE Edge {
  a Int
  b Int
  KEY (a, b)
}

RULE Bad(x) {
  NOT Edge(x, _)
}
```

```chalk-file id=m-badrule path=edge.chalkc
CONTENT PACK "edge" VERSION 1;
Edge: (1, 2);
```

```chalk-open id=O-BAD-NEG model=m-badrule expect=error:E_SEM_UNSAFE_NEGATION
open
```

---

## 21. 已知限制

以下为 v0.1 有意保留的边界，不属于缺陷；新增需求进 v0.2 backlog（`docs/archive/phase-reports/R5.md` 登记）。

| 编号 | 领域 | 限制 |
|---|---|---|
| LIM-01 | 查询 | 无 NULL、外连接、窗口函数、`UNION ALL`、`INTERSECT/EXCEPT`、`AVG`、`LIKE/BETWEEN/IS`、参数化查询、序号 `ORDER BY 1`（R2 围栏） |
| LIM-02 | 查询 | 单次查询结果行上限 100000、求值步数预算 `evalLimit` 默认 200000、嵌套深度 200；超限确定性报 `E_EVAL_LIMIT`。求值按朴素不动点/逐行扫描计数：默认预算下链式传递闭包约 66 条边（≤66 通过、67 即 `E_EVAL_LIMIT`），10 万行单表扫描/`COUNT(*)` 亦超默认预算；大闭包或大数据量需提高 `evalLimit` 或拆分输入（`perf-bench` 1 万/10 万规模档实测见 `tests/perf-bench.js`） |
| LIM-03 | 类型 | `TYPE` 仅登记类型名，无可实例化结构值；无浮点/布尔以外的复合标量 |
| LIM-04 | 模板 | 结构化替换而非文本宏；实参不能拼接语法碎片；模板体语句 ≤ 200、展开深度 ≤ 16、生成声明 ≤ 2000 |
| LIM-05 | 模块 | 导出模板对全装载图可见（R3 简化口径 E-09），无命名空间隔离；顶层普通声明不跨模块可见 |
| LIM-06 | 运行时 | 无内置 PHASE/事件/时间调度（ADR-0015），阶段推进须显式命令；随机仅整数闭区间 `RANDOM(lo, hi)` |
| LIM-07 | 并发 | 本地单写者模型：同工作区并发写互斥（`E_HOST_CONCURRENT_WRITE`），无多进程写锁/事务隔离级别 |
| LIM-08 | 迁移 | 仅支持 `renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue`；不支持自定义代码迁移 |
| LIM-09 | MCP | 真实第三方 MCP 客户端联调环境在 R5 不具备：协议面以进程内 JSON-RPC 驱动（`tests/mcp/run.js`）验证，已在 `docs/archive/phase-reports/R5.md` 如实登记；只读工具不含 `explainUnavailable`/`workspace.source`/存档只读族（CONS-07/10/14 登记偏差） |
| LIM-10 | Workbench | MVP：仅 `127.0.0.1`、单用户、无认证；手测清单为模板（`docs/archive/phase-reports/R5.md`）；页面功能以七步旅程为限 |
| LIM-11 | 性能 | 性能基线为参考性基准（非 SLA），数值随机器变化；无索引/查询优化器 |
| LIM-12 | CLI/宿主 | 仅支持本地文件系统工作区与本地存档目录；无远程存储/网络同步 |

---

## 22. 条款↔测试互查表

> 证据格式：`路径 :: 文本`（`<br>` 分隔多条）。检查器要求每个条款 ID 恰一行、每行至少一条证据、每条路径存在且文本在该文件中命中。

| ID | 主题 | 证据 |
|---|---|---|
| SCO-01 | 解释器直解、无编译产物 | `tests/run.js :: shape: no compiler/IR/bytecode/artifacts directories or compiler.js under src` |
| SCO-02 | 三案例必验 | `tests/run.js :: three example models load with expected summaries`<br>`scripts/demo-three-cases.js` |
| SCO-03 | 四端一致性 | `tests/consistency/run.js :: CONS-01 workspace.validate 四端同结果（valid/summary）`<br>`tests/consistency/run.js :: CONS-18 CLI save migrate 与 Workbench/Host 一致（dryRun/执行/迁后 verify；--schema-version 透传）` |
| SCO-04 | 静态扫描与工程边界 | `scripts/scan-no-game-terms.js`<br>`docs/archive/phase-reports/R4.md :: scan-no-game-terms` |
| SCO-05 | 错误码封闭集合 | `tests/conformance/error-codes.js`<br>`docs/ERROR-CODES.md :: E_EVAL_EMPTY_MINMAX` |
| LEX-01 | 关键字集合与大小写 | `src/core/lexer.js`<br>`tests/run.js :: lexer: comments, escapes, literals and spans` |
| LEX-02 | 标识符规则 | `tests/run.js :: lexer: comments, escapes, literals and spans` |
| LEX-03 | 整数安全范围 | `tests/run.js :: lexer errors: unexpected char, unterminated string, invalid escape, ranges, float format` |
| LEX-04 | 浮点字面量 | `tests/run.js :: lexer errors: unexpected char, unterminated string, invalid escape, ranges, float format` |
| LEX-05 | 字符串与转义 | `tests/run.js :: lexer errors: unexpected char, unterminated string, invalid escape, ranges, float format` |
| LEX-06 | 枚举值字面量 | `tests/run.js :: sema: unknown types / enum invalid literal / rule writes table` |
| LEX-07 | 注释三种 | `tests/run.js :: lexer: comments, escapes, literals and spans` |
| LEX-08 | 比较运算符集合 | `tests/run.js :: rework A06/A07: 大小比较仅数值（String/Bool 仅 =/<>）；==/!= 不属于 R1` |
| LEX-09 | `$name` 仅模板体内 | `tests/r3/run.js :: R3-A01 $param 在 TEMPLATE 体外出现 → E_PARSE_UNEXPECTED`<br>`tests/r3/run.js :: R3-E13 A05：内容包内 $param → E_PARSE_UNEXPECTED（行名/数据值/名称/版本位置）` |
| LEX-10 | 可选分号与位置 | `tests/run.js :: parser: semicolons optional; functions/expressions/query parse` |
| LEX-11 | `$p` 不拼接 | `docs/spec/CHALK-R3-SUBSET.md :: 前必须是词法边界` |
| TYP-01 | 值类型与无 NULL | `tests/run.js :: sema: unknown types / enum invalid literal / rule writes table` |
| TYP-02 | 比较口径 | `tests/run.js :: rework A06/A07: 大小比较仅数值（String/Bool 仅 =/<>）；==/!= 不属于 R1` |
| TYP-03 | 溢出与除零 | `tests/run.js :: query: safe arithmetic overflow and integer division truncation` |
| TYP-04 | 排序比较器 | `tests/run.js :: query: JOIN / WHERE / ORDER BY alias / DESC / LIMIT / set dedupe` |
| TYP-05 | TYPE 仅登记名 | `tests/run.js :: sema: unknown types / enum invalid literal / rule writes table` |
| TYP-06 | 枚举唯一与类型 | `tests/run.js :: sema: unknown types / enum invalid literal / rule writes table` |
| MDL-01 | 静态表只读 | `tests/run.js :: sema: unknown types / enum invalid literal / rule writes table` |
| MDL-02 | 存档表进存档 | `tests/run.js :: host: save.save / save.load preserve revision, change instanceId, no log append` |
| MDL-03 | 恰一个键 | `tests/run.js :: sema: tables require exactly one key; duplicate top-level names rejected` |
| MDL-04 | 顶层命名空间唯一 | `tests/run.js :: sema: tables require exactly one key; duplicate top-level names rejected` |
| MDL-05 | 规则不写表/头约束 | `tests/run.js :: sema: unknown types / enum invalid literal / rule writes table`<br>`tests/run.js :: sema: rule safety (unbound / unsafe negation) and unstratified / unbounded arith` |
| MDL-06 | 列序与键序 | `src/sema/analyzer.js`<br>`tests/run.js :: rework A01: set 更新键列静态拒绝；del+add 改键合法且存档可校验` |
| PKG-01 | 内容包语法 | `tests/run.js :: parser errors: top-level unexpected / content non-data` |
| PKG-02 | 内容校验错误族 | `tests/run.js :: sema: content contract errors (table/arity/key)` |
| PKG-03 | 跨块去重 E_CONTENT_KEY | `tests/run.js :: rework A03: 跨 CONTENT 块重复键报 E_CONTENT_KEY；分块无重复可装载` |
| PKG-04 | 初始约束 E_CONTENT_INVARIANT | `tests/examples/run.js :: E_CONTENT_INVARIANT` |
| PKG-05 | 内容包不参与模块/模板 | `tests/r3/run.js :: R3-B04 导入内容包文件 → E_MODULE_IMPORT`<br>`tests/r3/run.js :: R3-E13 A05：内容包内 $param → E_PARSE_UNEXPECTED（行名/数据值/名称/版本位置）` |
| RULE-01 | 三阶段标注 | `tests/run.js :: rework A02: 规则/约束目标顺序不改变赋值与比较语义；赋值不得覆盖已绑定变量` |
| RULE-02 | 否定安全 | `tests/run.js :: rework A04: 否定目标写在正原子之前仍按绑定后检查；真正不安全否定报 E_SEM_UNSAFE_NEGATION` |
| RULE-03 | 头变量安全 | `tests/run.js :: sema: rule safety (unbound / unsafe negation) and unstratified / unbounded arith` |
| RULE-04 | 分层否定 | `tests/run.js :: rules: negation strata and multiple rules sharing head union` |
| RULE-05 | 最小不动点 | `tests/run.js :: rules: positive recursion computes transitive closure (least fixed point)` |
| RULE-06 | 多规则共享头并集 | `tests/run.js :: rules: negation strata and multiple rules sharing head union` |
| RULE-07 | 无界算术 | `tests/run.js :: sema: rule safety (unbound / unsafe negation) and unstratified / unbounded arith` |
| RULE-08 | NOT EXISTS 等价与目标子查询 | `docs/spec/CHALK-R2-SUBSET.md :: NOT EXISTS` |
| RULE-09 | 规则关系引用与长链推导 | `tests/run.js :: rework A05: 长规则依赖链类型推导不受 16 轮上限影响`<br>`tests/conformance/matrix.js :: M-VIEW-P1` |
| RULE-10 | 相关子查询与聚合位置 | `tests/run.js :: sema: operation / command / query static errors`<br>`docs/spec/CHALK-R2-SUBSET.md :: E_SEM_AGG_POSITION` |
| CON-01 | 约束违反回滚 | `tests/run.js :: case battle: step 5 invariant rollback leaves zero changes` |
| CON-02 | 装载/存档约束检查 | `tests/run.js :: save: format/checksum/contract/invariant errors` |
| CON-03 | 约束体纯度 | `docs/spec/CHALK-R2-SUBSET.md :: E_RANDOM_POSITION`<br>`tests/run.js :: sema: operation / command / query static errors` |
| CON-04 | 约束经规则派生 | `tests/run.js :: constraint: empty aggregate semantics not used; constraints violate via derivation` |
| OP-01 | 事务顺序 | `tests/run.js :: case buy-item: full verification flow (steps 1-7)` |
| OP-02 | 不可用形状与解释 | `tests/run.js :: host: command dryRun/unavailable/explainUnavailable`<br>`tests/run.js :: case battle: step 2 unavailable in initial state` |
| OP-03 | dryRun 无副作用 | `tests/run.js :: random: deterministic mulberry32 sequence; dry-run no draw; rollback zero consumption` |
| OP-04 | 绑定与 RANDOM 位置 | `tests/run.js :: random: deterministic mulberry32 sequence; dry-run no draw; rollback zero consumption` |
| OP-05 | 歧义绑定 | `tests/run.js :: transaction: args errors, unknown command, ambiguous binding, overflow/div-zero rollback` |
| OP-06 | 效果形式与键列 | `tests/run.js :: rework A01: set 更新键列静态拒绝；del+add 改键合法且存档可校验` |
| OP-07 | 效果冲突错误族 | `tests/run.js :: effects: set/del no match, duplicate write conflict, multi-match guard` |
| OP-08 | set 键列静态拒绝 | `tests/run.js :: rework A01: set 更新键列静态拒绝；del+add 改键合法且存档可校验` |
| OP-09 | COMMAND 一对一映射 | `tests/run.js :: sema: operation / command / query static errors` |
| OP-10 | 参数校验与未知命令 | `tests/run.js :: transaction: args errors, unknown command, ambiguous binding, overflow/div-zero rollback` |
| OP-11 | 运行期错误整体回滚 | `tests/run.js :: transaction: args errors, unknown command, ambiguous binding, overflow/div-zero rollback` |
| OP-12 | 写幂等与冲突 | `tests/run.js :: rework A08: command.execute / save.save / save.load requestId 幂等与参数冲突` |
| OP-13 | 随机确定性 mulberry32 | `tests/run.js :: random: deterministic mulberry32 sequence; dry-run no draw; rollback zero consumption` |
| OP-14 | 无内置 PHASE | `tests/run.js :: R5-1: battle fireball mp cost; kill -> advance_turn -> finish_battle (no built-in PHASE)` |
| QRY-01 | 查询管道与集合语义 | `tests/run.js :: query: JOIN / WHERE / ORDER BY alias / DESC / LIMIT / set dedupe` |
| QRY-02 | WHERE 与空输入 | `tests/run.js :: query: empty input never evaluates row expressions; division by zero only on rows` |
| QRY-03 | ORDER BY 别名与稳定排序 | `tests/run.js :: query: JOIN / WHERE / ORDER BY alias / DESC / LIMIT / set dedupe` |
| QRY-04 | LIMIT 需 ORDER BY | `tests/conformance/matrix.js :: M-LIMIT-N1`<br>`tests/run.js :: host: query.run errors, pagination, phase=query` |
| QRY-05 | 聚合位置 | `tests/conformance/matrix.js :: M-AGG-N1` |
| QRY-06 | 分组规则 | `tests/conformance/matrix.js :: M-GROUP-N1` |
| QRY-07 | 空集聚合语义 | `docs/spec/CHALK-R2-SUBSET.md :: E_EVAL_EMPTY_MINMAX` |
| QRY-08 | COUNT(*) 与聚合类型 | `docs/spec/CHALK-R2-SUBSET.md :: COUNT(*)`<br>`tests/conformance/matrix.js :: M-AGG-N1` |
| QRY-09 | HAVING 与 GROUP BY 约束 | `tests/conformance/matrix.js :: M-HAVING-N1` |
| QRY-10 | UNION 规则 | `tests/conformance/matrix.js :: M-UNION-N1` |
| QRY-11 | 子查询静态规则 | `tests/conformance/matrix.js :: M-SUBQ-N1` |
| QRY-12 | 相关子查询遮蔽 | `tests/conformance/matrix.js :: M-SUBQ-P3` |
| QRY-13 | 查询纯度 | `docs/spec/CHALK-R2-SUBSET.md :: E_RANDOM_POSITION` |
| QRY-14 | 求值预算与上限 | `docs/spec/CHALK-R2-SUBSET.md :: E_EVAL_LIMIT` |
| QRY-15 | query.run 结果结构 | `tests/run.js :: host: query.run errors, pagination, phase=query` |
| QRY-16 | SELECT * 与派生表 | `tests/conformance/matrix.js :: M-DIST-N1`<br>`docs/spec/CHALK-R2-SUBSET.md :: 派生表必须有别名` |
| VW-01 | VIEW 声明与命名空间 | `tests/conformance/matrix.js :: M-VIEW-P1` |
| VW-02 | 视图引用与只读 | `tests/conformance/matrix.js :: M-VIEW-P2` |
| VW-03 | 规则/视图混环 | `tests/conformance/matrix.js :: M-REC-N1`<br>`docs/spec/CHALK-R2-SUBSET.md :: E_SEM_VIEW_RECURSION` |
| VW-04 | 递归视图三条件 | `docs/spec/CHALK-R2-SUBSET.md :: E_SEM_VIEW_RECURSION`<br>`tests/conformance/matrix.js :: M-REC-P1` |
| VW-05 | 视图求值与缓存 | `tests/conformance/matrix.js :: M-REC-P2` |
| MOD-01 | 模块头位置与缺省名 | `tests/r3/run.js :: R3-A02 MODULE 必须是第一条语句`<br>`tests/r3/run.js :: R3-A03 IMPORT 必须在声明之前`<br>`tests/r3/run.js :: R3-B11 模块名默认：入口 main，被导入文件取文件名去扩展` |
| MOD-02 | IMPORT 解析与越界 | `tests/r3/run.js :: R3-B02 IMPORT 目标不存在 → E_MODULE_IMPORT（span 指向 IMPORT）`<br>`tests/r3/run.js :: R3-B03 IMPORT 路径越出装载根 → E_MODULE_IMPORT`<br>`tests/r3/run.js :: R3-B09 子目录 IMPORT 相对当前文件目录解析`<br>`tests/r3/run.js :: R3-E14 A06：IMPORT 路径非字符串字面量 → E_MODULE_IMPORT（phase load，span 指向 IMPORT）` |
| MOD-03 | 环检测 | `tests/r3/run.js :: R3-B01 自导入成环 → E_MODULE_CYCLE + related 为真实 IMPORT 位置`<br>`tests/r3/run.js :: R3-E07 A07：多文件环的 related 给出各文件互异行号上的真实 IMPORT 位置` |
| MOD-04 | 去重与后序装载 | `tests/r3/run.js :: R3-B08 导出模板经传递导入可见；菱形导入同一文件只装一次（后序：被依赖者在前，入口最后）` |
| MOD-05 | EXPORT 校验 | `tests/r3/run.js :: R3-B05 EXPORT 不存在的模板 → E_MODULE_EXPORT` |
| MOD-06 | 模板名全局唯一 | `tests/r3/run.js :: R3-B06 模板名跨模块重复 → E_SEM_DUPLICATE（定位后一份，related 含前一份声明）`<br>`tests/r3/run.js :: R3-E08 A07：同模块模板重名 → E_SEM_DUPLICATE（定位后一份，related 含前一份）` |
| MOD-07 | 可见性规则 | `tests/r3/run.js :: R3-B07 未导出模板跨模块 APPLY → E_TEMPLATE_UNDEFINED`<br>`tests/r3/run.js :: R3-E01 A01：导出模板体内调用同模块私有辅助模板合法；生成物归属顶层调用方`<br>`tests/r3/run.js :: R3-E02 A01：嵌套 APPLY 的可见性按书写方模块（外层模板所属模块）判定 —— 访问其他模块未导出模板仍报 E_TEMPLATE_UNDEFINED`<br>`tests/r3/run.js :: R3-E03 A01：外层模板可嵌套调用其他模块已导出模板（书写方模块可见）` |
| MOD-08 | 展开产物归属 | `tests/r3/run.js :: R3-E01 A01：导出模板体内调用同模块私有辅助模板合法；生成物归属顶层调用方` |
| MOD-09 | 模块清单与标注 | `tests/r3/run.js :: R3-B10 普通顶层声明跨模块合并进全局命名空间，带 module 归属`<br>`tests/r3/run.js :: R3-D02 workspace.list 返回已开工作区与模块清单` |
| TPL-01 | 模板语法与体约束 | `tests/r3/run.js :: R3-A04 模板体内不允许嵌套 TEMPLATE`<br>`tests/r3/run.js :: R3-A05 模板体内不允许 IMPORT/MODULE/EXPORT`<br>`tests/r3/run.js :: R3-A06 模板形参重复 → E_SEM_DUPLICATE`<br>`tests/r3/run.js :: R3-A07 模板体缺 END → E_PARSE_EXPECTED` |
| TPL-02 | APPLY 与实参形态 | `tests/r3/run.js :: R3-C01 卫生改名：模板体内顶层名 <Orig>__<Template>_<n>，引用一致，$p 注入名不改`<br>`tests/r3/run.js :: R3-C02 嵌套 APPLY：内层展开独立序号、内层卫生改名、$p 沿调用链传递` |
| TPL-03 | 参数替换分位置 | `tests/r3/run.js :: R3-C05 名称位置传字面量 → E_TEMPLATE_ARG`<br>`tests/r3/run.js :: R3-C06 LIMIT $p：非负 Int 字面量生效；负数/字符串 → E_TEMPLATE_ARG` |
| TPL-04 | 结构化替换与未声明参数 | `docs/spec/CHALK-R3-SUBSET.md :: 结构化替换`<br>`tests/r3/run.js :: R3-C04 模板体引用未声明 $x → E_TEMPLATE_ARG` |
| TPL-05 | 展开先于 sema | `tests/r3/run.js :: R3-D01 展开生成的 SAVE 表/规则/操作/命令可经 Host 打开并查询`<br>`tests/r3/run.js :: R3-C10 生成物 sema 错误：span 指向 APPLY 调用点，message 带模板前缀，related 含展开帧与模板声明` |
| TPL-06 | 展开限制 | `tests/r3/run.js :: R3-C07 模板展开深度：16 层通过，17 层 → E_TEMPLATE_DEPTH`<br>`tests/r3/run.js :: R3-C08 模板体语句数 > 200 → E_TEMPLATE_LIMIT（即使未被 APPLY）；恰好 200 通过`<br>`tests/r3/run.js :: R3-C09 展开生成的顶层声明总数 > 2000 → E_TEMPLATE_LIMIT；恰好 2000 通过` |
| TPL-07 | 循环优先于深度 | `tests/r3/run.js :: R3-E10 A09：E_TEMPLATE_CYCLE 单元断言（span 指向回边 APPLY，related 帧由外到内）`<br>`tests/r3/run.js :: R3-E11 A09：环优先于深度（16 层后代回 T1 / 自递归 T16 均报 E_TEMPLATE_CYCLE 而非 DEPTH）` |
| TPL-08 | 卫生改名规则 | `tests/r3/run.js :: R3-C03 ENUM 展开：枚举类型名与枚举值同步卫生改名` |
| TPL-09 | 实参不改名 | `tests/r3/run.js :: R3-E04 A02：$p 注入的枚举字面量不改名 —— 与模板内部同名枚举值不冲突`<br>`tests/r3/run.js :: R3-E05 A02：$p 注入的枚举字面量不得被模板内部同名枚举静默捕获（应报 E_TYPE_MISMATCH）`<br>`tests/r3/run.js :: R3-E06 A02：模板体内直接书写的枚举字面量仍按卫生改名（对内层类型成立；对调用方类型则 E_TYPE_MISMATCH）` |
| TPL-10 | 生成物定位与 related 链 | `tests/r3/run.js :: R3-C11 嵌套展开出错：message 前缀用最内层模板，related 帧由外到内` |
| TPL-11 | 生成物参与分层 | `tests/r3/run.js :: R3-E12 A09：展开生成物进入 strata 与 depGraph.rules（生成规则被当作普通声明参与分层）` |
| RUN-01 | revision 语义 | `tests/consistency/run.js :: CONS-11 只读不改 revision/实例/数据表：四端复核`<br>`tests/consistency/run.js :: CONS-12 写一致性：四端同命令（同 args/expectedRevision/requestId）结果 diff/rngDraws/revision 深度相等` |
| RUN-02 | 并发互斥与沙箱 | `tests/run.js :: rework A11: RNG 负例、workspace busy 并发互斥、符号链接越界` |
| RUN-03 | 无副作用分析 | `tests/run.js :: host: command dryRun/unavailable/explainUnavailable` |
| RUN-04 | analyze.impact | `tests/r3/run.js :: R3-D03 analyze.impact：对展开生成的表，直接受影响规则/传递受影响视图/操作/命令`<br>`tests/r3/run.js :: R3-D04 analyze.impact：未知对象 → E_SEM_UNDEFINED；缺 target → E_ARG_MISSING` |
| RUN-05 | analyze.prove | `tests/r4/run.js :: R4-PRV-1`<br>`tests/consistency/run.js :: CONS-09 analyze.prove 写入前：CLI/Workbench/Host 一致（High(1,5) 不可证）` |
| RUN-06 | 只读模式拒绝写 | `tests/run.js :: host: read-only mode permits open/query/dryRun but denies writes` |
| SAVE-01 | 存档顶层字段 | `tests/r4/run.js :: R4-SAVE-1`<br>`tests/run.js :: save: format/checksum/contract/invariant errors` |
| SAVE-02 | 13 步校验顺序 | `tests/r4/run.js :: R4-LOAD-1` |
| SAVE-03 | checksum fnv1a | `tests/run.js :: save: format/checksum/contract/invariant errors` |
| SAVE-04 | 存档内容与日志 | `tests/run.js :: host: save.save / save.load preserve revision, change instanceId, no log append` |
| SAVE-05 | save.save 参数与确定性 | `tests/run.js :: host: save paths confined to workspace; save args required; save output deterministic/idempotent` |
| SAVE-06 | save.load 实例替换 | `tests/run.js :: host: save.save / save.load preserve revision, change instanceId, no log append` |
| SAVE-07 | save.replay 只读 | `tests/run.js :: host: replay empty log and save.replay does not mutate active workspace` |
| SAVE-08 | 重放比较与首个不一致 | `tests/run.js :: replay: tampered tables/args/diff -> E_SAVE_REPLAY_MISMATCH at first step` |
| SAVE-09 | E_MIGRATION_REQUIRED | `docs/spec/CHALK-R4-SUBSET.md :: E_MIGRATION_REQUIRED`<br>`tests/r4/run.js :: R4-LOAD-1` |
| SAVE-10 | 迁移规格与 ops | `tests/r4/run.js :: R4-MIG-1`<br>`migrations/chalk-migrations.json` |
| SAVE-11 | dryRun 与原子写 | `tests/r4/run.js :: R4-EXE-1`<br>`tests/r4/run.js :: R4-MIG-31` |
| SAVE-12 | 存档只读族 | `tests/r4/run.js :: R4-LIST-1`<br>`tests/r4/run.js :: R4-INS-1`<br>`tests/r4/run.js :: R4-VER-1` |
| HOST-01 | API_VERSION 与 21 方法 | `tests/r3/run.js :: R3-D05 Host API v1：API_VERSION=1.0，前 15 个方法冻结（R4 起只追加至 21）含 workspace.list 与 analyze.impact`<br>`docs/HOST-API-V1.md :: API_VERSION` |
| HOST-02 | 13 字段信封 | `tests/consistency/run.js :: CONS-17 统一错误结构：13 字段信封 + 错误码一致（无 ORDER BY 的 LIMIT / 未知表 / 未知命令）` |
| HOST-03 | 诊断 8 字段与 related | `tests/run.js :: host: validate valid/invalid and open/close errors` |
| HOST-04 | 游标绑定 | `tests/run.js :: rework A09: 游标绑定 Host 实例，跨 Host 使用报 E_HOST_STALE_CURSOR` |
| HOST-05 | 参数严格校验 | `tests/run.js :: rework A13: Host 写参数缺失/含 undefined 不报 E_INTERNAL；未绑定诊断定位真实变量` |
| HOST-06 | 写幂等与 expectedRevision | `tests/run.js :: rework A08: command.execute / save.save / save.load requestId 幂等与参数冲突`<br>`tests/run.js :: case buy-item: idempotency and stale revision` |
| HOST-07 | 路径沙箱 | `tests/run.js :: host: save paths confined to workspace; save args required; save output deterministic/idempotent` |
| HOST-08 | 过期 revision 四端一致 | `tests/consistency/run.js :: CONS-16 过期 revision：四端同报 E_STALE_REVISION 且无状态变化` |
| HOST-09 | 存档方法契约 | `tests/r4/run.js :: R4-INS-1`<br>`tests/r4/run.js :: R4-VER-1`<br>`tests/r4/run.js :: R4-RPL-1` |
| HOST-10 | 只读模式默认安全 | `tests/r4/run.js :: R4-RO-1`<br>`tests/run.js :: host: read-only mode permits open/query/dryRun but denies writes` |
| HOST-11 | CLI 薄封装 | `tests/run.js :: rework A10: CLI 子进程覆盖 objects 列表/描述、table 过滤、save、load`<br>`tests/run.js :: cli: spawn validate / run --json / query / replay` |
| ERR-01 | 错误码注册表双向校验 | `docs/ERROR-CODES.md :: E_EVAL_EMPTY_MINMAX`<br>`tests/conformance/error-codes.js` |
| ERR-02 | phase 归属 | `tests/run.js :: host: query.run errors, pagination, phase=query` |
| ERR-03 | 诊断定位与 related | `tests/r3/run.js :: R3-C11 嵌套展开出错：message 前缀用最内层模板，related 帧由外到内` |
| ERR-04 | E_INTERNAL 兜底 | `tests/run.js :: rework A13: Host 写参数缺失/含 undefined 不报 E_INTERNAL；未绑定诊断定位真实变量` |
| MCP-01 | 协议版本与发现 | `tests/mcp/run.js :: MCP-01 server/discover 返回 2026-07-28、serverInfo 与 capabilities`<br>`tests/mcp/run.js :: MCP-18 协议健壮性：ping / 无 _meta / 版本不符 / initialize(-32601) / 未知方法 / 坏 JSON(-32700)` |
| MCP-02 | 默认 9 只读工具 | `tests/mcp/run.js :: MCP-02 tools/list 恰含 9 个只读工具且无任何写工具`<br>`tests/mcp/run.js :: MCP-13 未知工具 → JSON-RPC -32602 E_MCP_UNKNOWN_TOOL（message/ tool 字段）`<br>`tests/mcp/run.js :: MCP-14 写/会话工具未注册：command.execute / save.* / workspace.close 不可调用` |
| MCP-03 | 只读工具经 Host | `tests/mcp/run.js :: MCP-03 tools/call chalk_open 打开夹具工作区（Host 信封 + tool）`<br>`tests/mcp/run.js :: MCP-05 chalk_list_objects 含模板生成物 Stash/StashView 及全部对象`<br>`tests/mcp/run.js :: MCP-12 Host 业务错误是正常 tool result（isError:false / ok:false / code）` |
| MCP-04 | 只读性 | `tests/mcp/run.js :: MCP-20 只读性：revision 未增长、夹具哈希不变、目录无写产物` |
| MCP-05 | 资源暴露与读取 | `tests/mcp/run.js :: MCP-15 resources/list 暴露 summary/objects/object/source 资源`<br>`tests/mcp/run.js :: MCP-16 resources/read summary/objects/object/source 返回标准 contents`<br>`tests/mcp/run.js :: MCP-17 非法/未知资源 URI → JSON-RPC -32602（E_MCP_UNKNOWN_RESOURCE / E_MCP_RESOURCE_NOT_FOUND）` |
| MCP-06 | 写模式 13 工具与 schema 校验 | `tests/mcp/run.js :: MCP-W01 写工具默认不注册；--enable-write / CHALK_MCP_ENABLE_WRITE=1 追加 4 个写工具（共 13）`<br>`tests/mcp/run.js :: MCP-23 tools/call 按 inputSchema 校验：多余字段/缺必填/类型不符/非字符串 name 均 -32602 E_MCP_INVALID_PARAMS` |
| MCP-07 | MRTR 逐次确认 | `tests/mcp/run.js :: MCP-W02 写模式：缺 elicitation 能力 → E_APPROVAL_REQUIRED(client_capability_missing)，不执行`<br>`tests/mcp/run.js :: MCP-W03 首调返回 input_required（elicitation 形状 + HMAC requestState 载荷），不改状态`<br>`tests/mcp/run.js :: MCP-W05 拒绝/篡改/缺失响应/参数不一致/过期/stale 预检均不执行；declined 消费 nonce，mismatch 不消费` |
| MCP-08 | requestState 与 nonce | `tests/mcp/run.js :: MCP-W04 确认接受：原子执行 revision 0→1、diff/rngDraws 正确、approvalId 贯通、审计 executed、nonce 一次性`<br>`docs/spec/CHALK-R4-SUBSET.md :: HMAC-SHA256` |
| MCP-09 | 审计日志 | `tests/mcp/run.js :: MCP-W08 审计不可写 → E_MCP_AUDIT_FAILED 拒绝写；CHALK_MCP_AUDIT 越界启动失败`<br>`tests/mcp/run.js :: MCP-W99 写会话收尾：stdin EOF → 退出码 0，审计 JSONL 每行 15 字段` |
| MCP-10 | 限额 | `tests/mcp/run.js :: MCP-W09 限额与注入：行长/调用数/结果大小/evalLimit 钳制/源码截断/注入警告` |
| MCP-11 | 不可信内容防护 | `docs/spec/CHALK-R4-SUBSET.md :: contentTrust`<br>`tests/mcp/run.js :: MCP-W09 限额与注入：行长/调用数/结果大小/evalLimit 钳制/源码截断/注入警告` |
| MCP-12 | 协议健壮性与进程行为 | `tests/mcp/run.js :: MCP-19 stdout 只含合法 JSON-RPC 帧（逐行可解析、id 保留、无多余输出）`<br>`tests/mcp/run.js :: MCP-21 stdin EOF → 退出码 0（干净关闭）`<br>`tests/mcp/run.js :: MCP-22 非法 CHALK_ROOT → 非 0 退出码且 stdout 无输出` |
| MCP-13 | 写工具执行语义 | `tests/mcp/run.js :: MCP-W06 save_snapshot 写档（含覆盖提示）与 load_save 重载（实例替换）；参数/文件缺失校验`<br>`tests/mcp/run.js :: MCP-W07 migrate_save：dryRun 预览不改文件；确认后原子迁移（schemaVersion 1→2）` |
| WB-01 | 默认只读与 17 白名单 | `tests/workbench/e2e.js :: A05 只读模式 GET/HEAD /api/mode：mode=readonly、writeMethods=[]、17 个只读方法`<br>`tests/workbench/e2e.js :: B12 R4 只读白名单方法抵达 Host：workspace.source/save.list/inspect/verify/replay/analyze.prove` |
| WB-02 | 只读模式写拒绝 | `tests/workbench/e2e.js :: C01 写方法与未知方法一律 403 + E_WB_READONLY（不调用 Host）`<br>`tests/workbench/e2e.js :: C02 被拒写之后：源码哈希不变、revision 仍 0、Score 表 0 行`<br>`tests/workbench/e2e.js :: C03 只读模式写方法即使带 confirm:true 仍 403 E_WB_READONLY（白名单判定先于 confirm 门）` |
| WB-03 | 写模式 confirm 门 | `tests/workbench/e2e.js :: G01 写模式 GET /api/mode：mode=write、writeMethods 4 个、只读白名单与只读服务一致`<br>`tests/workbench/e2e.js :: G02 写模式 confirm 门：写方法缺 confirm:true → 403 E_WB_CONFIRM_REQUIRED（不触达 Host）` |
| WB-04 | 七步旅程 | `tests/workbench/e2e.js :: B01 workspace.validate → 200 ok:true valid:true`<br>`tests/workbench/e2e.js :: B07 query.run Item → 2 行（列/行/耗时）`<br>`tests/workbench/e2e.js :: B09 command.dryRun Up {who:1,k:2} → available:true 且不改 revision`<br>`tests/workbench/e2e.js :: G05 command.execute（confirm + expectedRevision + requestId）：提交、diff、同 requestId 幂等、改参重复拒绝` |
| WB-05 | 网络与请求约束 | `tests/workbench/e2e.js :: D01 非法 JSON / 缺 method / 错误类型 / 过大请求体 → 400/413`<br>`tests/workbench/e2e.js :: D02 跨源请求被拒绝（403），无 CORS 通配头`<br>`tests/workbench/e2e.js :: E01 CLI：node workbench/server.js --root <dir> --port 0 打印 URL 并只监听 127.0.0.1`<br>`tests/workbench/e2e.js :: E02 CLI：非法参数与不存在的根目录以非 0 退出码结束` |
| WB-06 | 静态资产安全 | `tests/workbench/e2e.js :: A03 静态路径穿越与目录列举被拒绝`<br>`tests/workbench/e2e.js :: A04 前端静态检查：无外链/innerHTML/eval；写方法仅经 invokeWrite（confirm:true）` |
| WB-07 | 不写盘与只经 Host | `tests/workbench/e2e.js :: F02 Workbench 不写盘：夹具目录仅含 3 个源文件（无日志/存档/缓存）` |
| WB-08 | 存档面板与迁移 | `tests/workbench/e2e.js :: G07 save.save → save.list / inspect / verify / replay 全程一致`<br>`tests/workbench/e2e.js :: G08 第二次命令推进 revision=2 → save.load 确认门与回载（替换当前实例）`<br>`tests/workbench/e2e.js :: G09 save.migrate：旧档列表/校验 → dryRun 预览 → 失败原档不变 → 执行 → 迁后校验/重放` |
| WB-09 | schemaVersion 透传 | `tests/workbench/e2e.js :: G10 CLI --enable-write --schema-version 2：写模式启动与自描述；非法版本非 0 退出`<br>`tests/workbench/e2e.js :: G03 写模式 workspace.open：revision 0、Host schemaVersion 2、跨源仍拒绝` |
| WB-10 | 页面自描述 | `tests/workbench/e2e.js :: A01 GET / 返回 200 HTML，引用 app.js/styles.css，含只读徽标与页面标记`<br>`tests/workbench/e2e.js :: A02 GET /app.js 与 /styles.css 返回 200 且 Content-Type 正确` |
| NFR-01 | 静态扫描 | `scripts/scan-no-game-terms.js` |
| NFR-02 | 无编译产物 | `tests/run.js :: shape: no compiler/IR/bytecode/artifacts directories or compiler.js under src` |
| NFR-03 | 性能基线 | `docs/archive/phase-reports/R4.md` |
| NFR-04 | 一致性 18 项 | `tests/consistency/run.js :: CONS-15 写后读取：query.run/table.read Score 四端一致；prove High(1,5) 三面一致（已可证）` |
| NFR-05 | 规范示例逐字测试 | `tests/conformance/spec-examples.js`<br>`tests/conformance/r3-spec-examples.js`<br>`tests/conformance/spec-v0.1.js` |
| NFR-06 | 汇总与回归入口 | `tests/conformance/run.js`<br>`tests/run.js`<br>`tests/examples/run.js` |
<!-- END SPEC-V0.1 VERBATIM -->
<!-- END SPEC-V0.2 VERBATIM -->
<!-- END SPEC-V0.3 VERBATIM -->
