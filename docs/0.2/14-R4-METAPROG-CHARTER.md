# 14 R4 元编程扩展立项书：结构化字段块实参（S-08）

> 编号：14（R4 立项配套）｜状态：**已立项并完成 R4 收口（2026-12-31，依 DEC-10 / DEC-14 执行；负责人已确认 §12 六项按建议默认；R4-1 S-08 草案、R4-2 实现、R4-3 正式套件 `tests-v0.3/`、R4-4 RM-45 三臂成本对照、R4-5 规范收口已落地；Gate R4 达成）**｜版本：v1.1（立项定稿；§11 证据随 R4-1…R4-5 回填）
> 上游：[10 研发路线图](10-ROADMAP.md) §6（R4：RM-41…45、Gate R4）、§8（R6：0.3 候选）；[11 决策清单](11-DECISIONS.md) DEC-10（元编程轴与能力上限）、DEC-14（四条缺口扩展取舍）、DEC-13（`TYPE` 结构值维持 LIM-03）、DEC-23（`template.js` 不裁剪）、DEC-16（版本兼容 J1+J3）、DEC-04（0.1 冻结）；[03 核心原语](03-CORE-PRIMITIVES.md)（M-07/M-09/M-10/M-11、H1–H4、I1–I5、NB-01…16）；[04 分层](04-LAYERING.md) RES-04-04/15；[08 架构影响报告](08-ARCHITECTURE-IMPACT.md) RES-08-09（EXP-09 代价）；[13 0.2 规范草案](13-SPEC-0.2-DRAFT.md) §8 未纳入表；[GOALS](../CHALK-0.2-GOALS.md) §0/§4.3/§5.2；[VERSIONING](../VERSIONING.md) §3（先证据与 ADR，再规范草案与实现）
> 配套 ADR：[ADR-0026](../adr/0026-r4-structured-field-block-args.md)（**Accepted**，2026-12-31 负责人确认 §12 后转）；S-08 草案：[15-SPEC-0.3-S08-DRAFT.md](15-SPEC-0.3-S08-DRAFT.md)
> 性质：**立项书**——锁定范围、目标版本、硬边界、验收与测试计划；R4-0 阶段只落文档，不改 `src/`、不加测试、不改现行规范正文；R4-1/R4-2 已按本文件与 [15 S-08 草案](15-SPEC-0.3-S08-DRAFT.md) 落地（2026-12-31），R4-3…R4-5 已完成（`tests-v0.3/` 正式套件 T-40 12/12 + T-41 6/6 = 18/18、规范收口 [CHALK-SPEC-v0.3.md](../spec/CHALK-SPEC-v0.3.md) 与 [RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md)），**Gate R4 达成**（§8.4）。
> 证据目录：[data/r4/README.md](data/r4/README.md)

---

## 0. 一页纸结论

| 项 | 立项结论 |
|---|---|
| **选定扩展项** | **结构化字段块实参**（DEC-14 决议 B 收敛形态）：`APPLY` 可传字段列表块 `{ id Int PRIMARY KEY, hp Int, ... }`；模板体内 `TABLE $t { $fields }`（可与字面列混写）；展开期在 **AST 层**把块结构化拼入 `TableDecl` 的列与键，生成新表 |
| **做哪条缺口** | M-09 字段块实参（`M09-fragment-block`）+ M-07 模板片段参数的**字段块分支**（`M07-fragment-expr` 的条件/效果片段仍挂账）→ 对应路线图 **RM-42**（并入 RM-41 的字段块分支） |
| **目标语言版本** | 建议新开 **0.3** edition（`languageVersion: "0.3"`，`--lang 0.3` / `CHALK_LANG=0.3` / `createHost({ lang: '0.3' })`）；**默认仍 0.1**；**0.1 / 0.2 冻结面零改动**（0.2 已内部发布，不原地改） |
| **不做（挂账）** | 条件/效果/语句块片段（M-07 其余部分）、编译期条件/迭代（M-10 / RM-43）、宏（M-11 / RM-44）、`TYPE` 结构值（DEC-13 维持 LIM-03）、已定义表追加字段组（NB-08）、文本宏/二次解析（NB-03）、运行期 eval（NB-01） |
| **硬边界** | H1–H4 全过（装载期 / 只生成既有声明 / AST 结构化 / 静态有界）；NB-02/03/05/06/08 不触碰；**0 新关键字、0 新错误码、0 新 Host API** |
| **验收（Gate R4）** | 1 项缺口扩展以「新规范条款（S-08）+ 新测试（`tests-v0.3/` T-40 12 用例）+ 全量回归（0.1 20/20、0.2 78/78、0.3 新套件全绿）+ 表达成本对照（RM-45）」落地；RM-43/44 有决策记录（不做 + 复核条件） |
| **本轮交付** | 本立项书、ADR-0026、路线图/决策/README/GOALS/VERSIONING 状态同步、`data/r4/README.md`；文档门禁绿 |

---

## 1. 背景与依据

### 1.1 决定链（已决，不重开）

| 来源 | 结论 |
|---|---|
| DEC-10 | 方向 = 三门一体（元编程 + 声明式规则 + 关系查询）；上限 = 不改解释器源码、不做运行期 eval、装载期卫生、静态有界（H1–H4 / I1–I5）；扩展取舍按 DEC-14 |
| DEC-14 | **采纳 B 的收敛形态**：首批只做 1 项原型 = **结构化字段块实参**（模板参数支持字段列表块、AST 层结构化替换，用于生成表/类型的字段；**不追加到已定义表**——NB-08 仅增不改）；条件/效果/语句块片段、编译期条件迭代、宏继续挂账 R4+；每项须过 H1–H4、NB-02/03/05/06 与新测试 |
| DEC-13 | `TYPE` 结构值维持不做（LIM-03）；仅当"函数式规则"立项时再评估 |
| DEC-23 | `template.js` 不裁剪，保留为元编程基线（08 EXP-09：消融 10/20 套件失败；模板不可承载条件糖） |
| 13 §8 | 模板片段/类型模板/编译期生成/宏未纳入 0.2；DEC-10/14 已决：首批仅"结构化字段块实参"（R4） |
| 10 R4 | R4 以「11 DEC-10 选定项至少 1 项以过 H1–H4 + 新测试 + 表达成本对照落地」为 Gate；规划「规范新版本」 |

### 1.2 能力缺口（现状 E1/E2）

- **0.1 / 0.2 模板参数只有两类**：标识符（`Top1`、`AuxView`）与字面量（int/float/string/bool/`@enum`/负数）（TPL-02；M-09 探针 `M09-args`：四类实参全通过）。**无片段类实参**。
- **字段块缺口（M-09）**：`M09-fragment-block` 字段块 `$fields` 出现在列类型位置 → 解析期 `E_PARSE_EXPECTED`。
- **片段参数缺口（M-07）**：`M07-fragment-expr` `$cond` 作规则目标 → 解析期 `E_PARSE_EXPECTED`；`M07-fragment-string` 字符串条件片段 → `E_PARSE_EXPECTED`（NB-03 证据）。
- **模板体条件/迭代（M-10）**：`M10-cond-gen` 模板体内 `IF $flag { ... }` → `E_PARSE_UNEXPECTED`。
- **宏（M-11）**：`M11-macro` `MACRO ...` → `E_PARSE_UNEXPECTED`；`M11-if-then` → `E_PARSE_EXPECTED`。
- **今日复现（2026-12-31，0.1 与 0.2 一致）**：

  | 探针（内存装载，`loadModel`） | 结果 |
  |---|---|
  | 基线 `TEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END` + `APPLY T(X);` | 0.1 / 0.2 均通过（模型 valid） |
  | 模板体 `TABLE $t { $fields }` + `APPLY T(X, { id Int PRIMARY KEY, hp Int });` | 0.1 / 0.2：`E_PARSE_EXPECTED`「期望列类型，实际 '}'」@ 列类型位置（`期望列类型，实际 '}'`） |
  | `APPLY T(X, { id Int PRIMARY KEY, hp Int });`（块作实参） | 0.1 / 0.2：`E_PARSE_EXPECTED`「APPLY 实参只允许标识符或字面量，实际 '{'」 |

- **痛点**：同一组字段（如 `id / hp / max_hp / atk / def`）在多个表重复书写；现有唯一路径是「每个字段集合写一份整表模板 + 多处 `APPLY`」（`M08-type-table-template` 已证可生成整表），字段一变要改多份模板或调用点多处字面量，正是 DEC-14 所说的字段块实参缺口。
- **08 RES-08-09 代价**：模板子系统不可裁剪（消融 10/20 套件失败），也不能承载条件糖；扩展最可能触碰 parser 模板声明 + `template.js`（485 行）替换模型 + `analyzer.js` 诊断来源链；模板限制常量 16/200/2000、`tests/r3` 依赖面（`TEMPLATE` 43 / `APPLY` 70 处，08 基线）。

### 1.3 05 五游戏 / 示例侧的需求信号

- 0.2 示例与新游戏接入（`examples-v0.2/` 8 套）中，多表共享字段组（角色/属性/状态类表）是反复出现的结构；`tictactoe/` 新游戏接入时亦复用 `KEY(...)` + 固定字段表。字段块实参让「字段集合」成为模板的一次性参数，而不是复制粘贴的列清单。
- 表达成本对照样本将由 RM-45 在 09 号文档框架下新建（字段块模板 vs 手写多表 / 多整表模板），不以行数单一结论，沿用 09 的多维口径（行数 / 概念增量 / 维护点 / 错误率）。

---

## 2. 目标与非目标

### 2.1 目标（可验收）

1. **语法（0.3）**：`APPLY` 实参新增字段块形态 `{ FieldEntry, ... }`（字段声明 + 可选 `PRIMARY KEY` + `KEY(...)` 条目）；模板体内 `TABLE / SAVE TABLE` 的字段列表可出现字段块形参 `$fields`（可与字面列混写，每表至多一处块形参）。
2. **语义（结构化替换）**：字段块在解析期成为结构化 AST 节点（`FieldBlock`），展开期在 AST 层拼接 `ColumnDecl` 与键条目；**不拼字符串、不二次解析、不递归求值**（TPL-04 口径延续）；生成表与手写同字段表在 analyzer / eval / prove / canonical 层**不可区分**。
3. **统一识别（I1–I5）**：生成表被 `SELECT` / `VIEW` / `RULE` / `CONSTRAINT` / `OPERATION` / `COMMAND` / `prove` / `save` / Host API 全链路识别。
4. **有界（H4）**：既有常量 16/200/2000 整块保留；新增 `MAX_FIELD_BLOCK_ITEMS = 64`（每块条目上限）；超限给确定错误码（`E_TEMPLATE_LIMIT`，0 新码）。
5. **版本（0.3）**：`languageVersion: "0.3"` 新 edition 承载；0.1 / 0.2 行为与冻结面零改动；同文件在 0.1 / 0.2 下被拒（沿用既有 `E_PARSE_EXPECTED`）。
6. **证据**：`tests-v0.3/` T-40 12 用例 + 全量回归 + RM-45 成本对照 + 改动面统计（08 风格）。

### 2.2 非目标（明确不做 / 挂账）

| 项 | 处置 | 复核条件 |
|---|---|---|
| 条件 / 效果 / 语句块片段（M-07 的 `$cond` 等） | **不做，挂账** | 出现「规则体片段」的 E1 需求证据且静态有界方案过 H4；另按 DEC-10 流程立项 |
| 编译期条件 / 迭代生成（M-10 / RM-43） | **不做，挂账** | 出现需按条件/循环生成多宣言的 E1 证据、且静态上界与错误码方案过 H4；另立项 |
| 宏（M-11 / RM-44） | **不做，挂账** | 出现非文本、装载期结构化脱糖的宏级复用需求，且过 H1–H4、NB-03/06；另立项 |
| `TYPE` 结构值 / 类型字段（E-4a / LIM-03） | **不做**（DEC-13） | 仅在"函数式规则"立项时再评估；本轮「类型模板/字段块」在首批中**只落表字段块**（当前语言只有 `TABLE / SAVE TABLE` 有字段） |
| 已定义表追加字段组 / 表扩展 | **不做**（NB-08 仅增不改） | 永不通过字段块实现；若确需表扩展，须另回到 03/11 重开 |
| 文本宏 / 生成物再解析 / 拼字符串 | **禁止**（NB-03 / H3） | 无 |
| 运行期 eval / 反射 / 按存档动态生成 | **禁止**（NB-01 / H1） | 无 |
| 包 / 插件 / 迁移 / 发布 | **不在 Gate R4** | Rider 插件对 0.3 语法支持、0.3 发布包与文档迁移归后续任务（另记） |
| 存档自动迁移 / J2 双版本并存 | **不做**（沿用 DEC-16） | J3 离线重标工具仍归 R5/RM-52 |

---

## 3. 范围与 RM 映射（路线图 §6）

| RM | 路线图任务 | 本立项处置 | 交付物 |
|---|---|---|---|
| **RM-41** | 模板片段参数（条件/效果/字段块） | **部分做**：只做**字段块**分支（并入 RM-42 主线）；条件/效果/语句块片段不做（见 §2.2 挂账） | 并入 RM-42 的设计 / 实现 / 测试 |
| **RM-42** | 类型模板 / 字段块（M-09 扩展） | **主线做**：结构化字段块实参（表字段块参数化生成；「类型」侧因 LIM-03 不涉及） | 规范条款 S-08、实现（4 文件）、`tests-v0.3/` T-40、证据 |
| **RM-43** | 编译期条件 / 迭代生成（M-10） | **不做，挂账**（决策记录见 §2.2） | 本文件记录 |
| **RM-44** | 宏（M-11） | **不做，挂账**（同上） | 本文件记录 |
| **RM-45** | 元编程扩展的表达成本与回归对照（09 回填） | **做** | 09 新增对照节 + 08 风格改动面统计 |

**Gate R4**（路线图原文）：「至少 1 项缺口扩展以"新规范条款 + 新测试 + 全量回归 + 成本对照"落地；其余项有决策记录（做/不做/延期）。」→ 本立项以 RM-42 + RM-45 满足，RM-43/44 在本文件留决策记录。

### 3.1 R4 任务拆分（立项后执行顺序）

| 步 | 任务 | 前置 | 产出 | 验收 |
|---|---|---|---|---|
| R4-0 | **立项**（2026-12-31，✅） | DEC-10/14 | 本文件、ADR-0026、状态同步、`data/r4/` | 文档门禁绿；负责人确认 §12（已确认，按建议默认） |
| R4-1 | 立项确认 → ADR-0026 转 **Accepted**；S-08 规范草案（增量条款 + 测试骨架 T-40）（✅） | R4-0 | `ADR-0026 Accepted`；[15-SPEC-0.3-S08-DRAFT.md](15-SPEC-0.3-S08-DRAFT.md) v1.0 | 条款覆盖 §5–§8；无 `待研究` 占位 |
| R4-2 | 实现：edition 0.3 + 字段块解析/展开（RM-42）（✅ 2026-12-31） | R4-1 | `src/` 4 文件 +130/−15 行（`lang.js` / `ast.js` / `parser.js` / `template.js`）；探针 `data/r4/rm42-probe.*` 23/23；摘要 `rm42-summary.json` | 0.1 全量 20/20、0.2 套件 78/78 不回归；0.3 冒烟通过（`rm42-probe.txt`） |
| R4-3 | 测试套件 `tests-v0.3/`（T-40-01…12）（✅ 2026-12-31） | R4-2 | `tests-v0.3/run.js` + `t40-fieldblock.js` + `lib/harness.js` + `fixtures/t40/{syntax,base-block}.chalk(c)` + `README.md`；证据 `rm42-v03-suite.txt`、`rm42-landing-map.md` | T-40 **12/12**；0.2 套件 78/78 复跑通过；0.1 未动 |
| R4-4 | RM-45 表达成本对照 + 改动面统计（✅ 2026-12-31） | R4-3 | [09 §12](09-EXPRESSION-COST.md) 新节 + [rm45-cost.md](data/r4/rm45-cost.md) + `rm45-cost.js/json` + `cost/` 三臂样本 | 有效行 31 vs 104/113；行为等价 sha256 三臂一致；改一处 4/4 vs 1/4；新增表 +1 vs +23/+26；改动面 4 文件 +130/−15 |
| R4-5 | 规范收口：`docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A S-08 + 卷 B v0.2 全文逐字内嵌，照 RM-35 模式）+ 版本口径同步（✅ 2026-12-31） | R4-4 | 规范文件、[RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md)、`src/cli.js` 用法 `--lang <0.1\|0.2\|0.3>`、`tests-v0.3/t41-release.js`（T-41-01…06）、README/ROADMAP/DECISIONS/VERSIONING/GOALS 同步 | 逐字内嵌校验相等；0.3 套件 **18/18**；**Gate R4 达成**；0.2 发布物料不变 |

---

## 4. 现状基线（引用与实测）

| 事实 | 值 / 证据 |
|---|---|
| 模板语法与体约束 | TPL-01：`TEMPLATE Name($p1, …) BEGIN 语句* END`；体只允许 `TYPE/ENUM/TABLE/VIEW/RULE/CONSTRAINT/OPERATION/COMMAND` 与 `APPLY` |
| 实参形态 | TPL-02：标识符或字面量（int/float/string/bool/`@enum`/负数）；空实参合法；数量不符 `E_TEMPLATE_ARITY` |
| 替换分位置 | TPL-03：名称位置须标识符（字面量 → `E_TEMPLATE_ARG`）；表达式位置按上下文替换；`LIMIT` 仅非负 `Int` 字面量 |
| 结构化非文本宏 | TPL-04：实参原样注入、不拼接、不二次解析；未声明 `$x` → `E_TEMPLATE_ARG` |
| 展开先于 sema | TPL-05：`loadModules → expandModules → analyzeSystem`（`src/core/loader.js`）；生成物进同一符号表 |
| 限制 | TPL-06：体 ≤ 200（`E_TEMPLATE_LIMIT`）；生成顶层声明总数 ≤ 2000（`E_TEMPLATE_LIMIT`）；嵌套深度 ≤ 16（`E_TEMPLATE_DEPTH`）；边界值通过（RES-03-01 整块保留） |
| 循环 | TPL-07：`E_TEMPLATE_CYCLE`，优先于深度 |
| 卫生改名 | TPL-08：模板体内直接书写的顶层声明名与内部引用改为 `<Orig>__<TemplateName>_<n>`；列名/形参/头变量等局部名不改名；`$p` 注入的名字不改名 |
| 诊断 | TPL-10：生成物 `span` 指向 `APPLY` 调用点；`message` 带模板前缀；`related` 含 `expansion` / `template-decl` 帧 |
| 语言版本门控 | `src/core/lang.js` 单一来源：`0.1 → "0.9-r1"`、`0.2 → "0.2"`；`is02()` 控制 IF/ELSE 分支与标量 `MAX/MIN/CLAMP`（parser/analyzer/eval）；默认 0.1 |
| 模板体实现规模 | `src/sema/template.js` 485 行；`src/core/parser.js` `parseTemplateDecl` / `parseApplyDecl` / `parseApplyArg` / `parseTableDecl` |
| 测试依赖面 | `tests/r3/run.js`（模板/模块/卫生/限制）；0.1 全量 20/20；0.2 套件 78/78（含 T-14/T-06/T-07/T-31…T-35） |
| 0 新码约束现状 | 错误码全集 104 码（`docs/ERROR-CODES.md`），模板族 `E_TEMPLATE_ARG/ARITY/CYCLE/DEPTH/LIMIT/UNDEFINED`、模块族 `E_MODULE_*` |

---

## 5. 设计草案 v1.0（RM-42 实现与规范草案的依据）

> 本节是立项级设计草案：锁定语法形态、AST 边界、卫生/作用域规则、限制与错误码映射；规范条款文字在 R4-1 的 S-08 草案中定稿。**实现阶段不得越出本节范围**；若发现必须偏离，回到本文件与 ADR-0026 记录。

### 5.1 语言版本与开关（建议新开 0.3）

- `src/core/lang.js` 的 `EDITIONS` 增 `'0.3': { id: '0.3', languageVersion: '0.3', reserved: ['IF', 'ELSE'] }`（**沿用 0.2 保留字，不新增关键字**；字段块只用既有 `{ } , ; KEY PRIMARY` 记号）。
- **特性门控语义**：0.3 是 0.2 的**超集**——0.2 语言面（条件糖、标量边界函数、`languageVersion: "0.2"` 的存档策略）在 0.3 下同样生效。实现时把 `is02()` 的语义明确为「具备 0.2 语言面」（0.2 / 0.3 均为真）或新增 `has02()` 并更新 3 处调用（`parser` 的关键字判定经 `reserved()` 自动成立；`analyzer.js:146,183`、`eval.js:273,277`），另增 `is03()` 供字段块解析/展开门控。**0.1 恒为假**。
- 选择顺序不变：显式 `--lang` / `createHost({ lang })` > `CHALK_LANG` > 默认 **0.1**。
- 0.2 冻结口径：0.3 上线后，0.1 套件仍 20/20、0.2 套件仍 78/78、0.2 规范/发布包/示例/插件 0.2.1 不改。

### 5.2 语法（EBNF，0.3 生效）

```ebnf
(* TEMPLATE 体内沿用 TPL-01；仅新增「字段块实参」与「表体块形参」两处 *)
ApplyArg     ::= Ident | Literal | "$" param | FieldBlock
FieldBlock   ::= "{" FieldItem ( Sep FieldItem )* [ Sep ] "}"
Sep          ::= "," | ";"                              (* 与表体一致，可省 *)
FieldItem    ::= Ident TypeName [ "PRIMARY KEY" ] | "KEY" "(" Ident ( "," Ident )* ")"
               (* 与 TableDecl 体条目同形：列声明 或 KEY 子句 *)

TableBodyItem ::= ColumnDecl | KeyClause | "$" param     (* 仅 TEMPLATE 体内的表声明可写 "$" param *)
```

- **字段块字面量只允许出现在 `APPLY` 实参位置**（含模板体内嵌套 `APPLY` 的实参位置）；其他位置写 `{ ... }` 仍按既有解析报错（`E_PARSE_EXPECTED`）。
- **`$fields` 形参只允许出现在模板体内 `TABLE` / `SAVE TABLE` 的字段列表条目位置**（`TABLE $t { $fields }`、`TABLE $t { id Int PRIMARY KEY, $fields }`、`SAVE TABLE $t { $fields }`）。
- **每张表声明至多出现一处块形参条目**（v1 收敛；写两处 → `E_TEMPLATE_ARG`）。
- **空块 `{}` 拒绝**：`E_PARSE_EXPECTED`（"字段块至少需要一个字段或 KEY"）。
- **块内条目数 ≤ 64**：超出 → `E_TEMPLATE_LIMIT`（见 §6）。
- **0.1 / 0.2 下**：`APPLY T(X, { ... })` 与 `TABLE $t { $fields }` 保持现状报 `E_PARSE_EXPECTED`（今日探针基线，§1.2）；**0.3 专用**。

示例：

```chalk
MODULE main

TEMPLATE StatsTable($name, $fields) BEGIN
  TABLE $name { $fields }
END

APPLY StatsTable(HeroStats, { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int })
APPLY StatsTable(BossStats, { id Int, hp Int, max_hp Int, atk Int, def Int, rage Int, KEY(id) })
```

（`HeroStats` 用 `PRIMARY KEY` 成键、`BossStats` 用块内 `KEY(id)` 成键：键写法**二者择一**，块内 `PRIMARY KEY` 与 `KEY(...)` 并存、或块内键与表体字面键并存会生成多个功能键，由既有 analyzer 规则报 `E_SEM_DUPLICATE`（「只允许一个功能键」，S-08 不改该规则）；模板体不再写 `KEY`，键的存在性仍由 analyzer 既有规则 `E_SEM_NO_KEY` 校验。）

**实现注记（R4-2，2026-12-31）**：① 表体块形参用前瞻消歧——`$p` 后紧跟另一个名称（标识符或 `$param`，如 0.2 既有的 `TABLE $t { $c $ty }`）时仍按列名/类型参数解析，`$p` 独立成条目（后接 `,` / `;` / `}` / `KEY` 等）才作块形参，保证 0.3 ⊇ 0.2；② `PRIMARY KEY` 的键条目在展开期由列 `primary` 标志生成（与手写表体同口径），`MAX_FIELD_BLOCK_ITEMS = 64` 只数书写条目（列 + 显式 `KEY(...)`）；③ 字段块实参也可传给「模板体内不使用」的形参（绑定处仍检查 64 上限）。

### 5.3 AST 与展开算法

- **AST 新增一个节点构造**：`Ast.FieldBlock(items, span)`，`items` 为 `ColumnDecl`（含 `primary`）与键条目（`{ kind: 'KeyClause', columns: [Ident…], span }`）的序列；仅出现在 `ApplyDecl.args` 中（mode 标注，如 `ParamRef(mode='block')` 在表体列位）。
- **解析期**（`parser.js`，仅 `is03()`）：
  - `parseApplyArg()` 遇 `{` → `parseFieldBlock()`：按表体条目语法解析字段/`PRIMARY KEY`/`KEY(...)`；标识符位置不接受 `$param`（调用点没有模板作用域；嵌套 `APPLY` 里的 `$fields` 是 `parseApplyArg` 既有 `param` 分支，不是块字面量）。
  - `parseTableDecl()` 在模板体内（`inTemplate`）列项位置遇 `param` → 产出 `ParamRef(mode='block')` 占位项（**不是**列名/类型）；其他位置行为不变。
- **展开期**（`template.js`）：
  1. **绑定**：`APPLY` 实参为 `FieldBlock` → `spec = { kind: 'block', items }`；实参为 `ParamRef` → 复制外层绑定（**块转发** `APPLY Inner($n, $fields)` 合法且不复制源码文本）；实参校验：块条目数 > 64 → `E_TEMPLATE_LIMIT`（在绑定处检查，未使用也查）。
  2. **表声明克隆**：`cloneDecl(TableDecl)` 逐项处理表体：
     - 普通列 → 现状（`name/type/primary`；类型经 `resolveTopName` 走卫生改名）；
     - `ParamRef(mode='block')` → 查绑定：`kind !== 'block'` → `E_TEMPLATE_ARG`（"参数 `$x` 在表字段位置需要字段块实参，实际是标识符/字面量"）；`kind === 'block'` → **按原顺序拼入**块内列的克隆（`ColumnDecl`：`name` 原样、`type` 原样、`primary` 复制）与该块产生的键条目；
     - 表体多块条目 → `E_TEMPLATE_ARG`。
     - 拼入项的 `span` 保留**块内条目自身位置**（在 `APPLY` 实参里，便于定位）；整表仍带 `expandedFrom`（`ef` 来源链）与 `module` 归属；模板体内字面列的 `span` 仍按 TPL-10 指向 `APPLY` 调用点。
  3. **卫生与作用域**：
     - 块内**列名与键列名**是局部名：原样注入、不改名（同 TPL-08 局部名与 TPL-02 `$p` 注入名口径）。
     - 块内**类型名**按**调用方模块作用域**解析：原样注入、不参与模板卫生改名（与标识符实参注入名不改名一致）；模板体内声明的同名类型已被卫生改名为 `<Orig>__<Tpl>_<n>`，**不会捕获**字段块里的调用方类型名；调用方写了不存在的类型 → 展开后 analyzer 报 `E_TYPE_UNKNOWN`（span 指向块内类型名）。
     - 块内若写 `@enum` 字面量、表达式或模板体类型名 → 语法层不接受（字段块条目只允许 `Ident Type [PRIMARY KEY]` / `KEY(...)`）。
  4. **不新增第二遍解析、不做字符串拼接、不做求值**；生成物为既有 `TableDecl`（`columns: ColumnDecl[]`、`keys: [{columns, span}]`）。
- **下游零改动**：analyzer/eval/prove/canonical/save/host 不识别 `FieldBlock`（展开后不残留）；`analyzer.js` 既有校验（列重复 `E_SEM_DUPLICATE`、无键 `E_SEM_NO_KEY`、多键 `E_SEM_DUPLICATE`、键列不存在 `E_SEM_UNDEFINED`、未知类型 `E_TYPE_UNKNOWN`）直接在生成表上生效；诊断经既有 `expandedFrom` 来源链透出模板前缀与展开帧。

### 5.4 语义要点（须写入 S-08 条款）

| 编号（拟） | 内容 |
|---|---|
| **S-08-01** | 字段块实参语法（§5.2 EBNF）：`APPLY` 实参第 4 种形态；仅 0.3；块内为表体条目同形（列声明 / `PRIMARY KEY` / `KEY(...)`）；空块拒绝 |
| **S-08-02** | 模板体表字段块形参：`$p` 可作 `TABLE/SAVE TABLE` 字段列表条目（可与字面列混写；每表至多一处）；其他位置使用 → `E_TEMPLATE_ARG` |
| **S-08-03** | 展开语义：按书写顺序结构化拼入 `ColumnDecl` 与键条目；生成表与手写等价表在 sema/eval/prove/canonical/save 层等价；块转发（嵌套 `APPLY` 传 `$fields`）合法 |
| **S-08-04** | 卫生与作用域：列名/键名原样；类型名按调用方作用域原样注入；模板体内同名顶层声明经卫生改名不捕获；模板前缀与展开帧诊断照 TPL-10 |
| **S-08-05** | 有界：`MAX_FIELD_BLOCK_ITEMS = 64`（每块条目数，含 KEY 条目）；既有 16/200/2000 整块保留；0 新错误码（映射见 §6） |
| **S-08-06** | 版本：`languageVersion: "0.3"`；0.3 为 0.2 超集；0.1/0.2 下同一写法被拒；默认仍 0.1；存档策略沿用 13 §5（J1 拒旧档 + J3 归 R5/RM-52） |

### 5.5 错误码映射（0 新错误码）

| 场景 | 错误码（沿用） | 阶段 / 定位 |
|---|---|---|
| 0.1 / 0.2 下写 `APPLY T(X, { ... })` 或 `TABLE $t { $fields }` | `E_PARSE_EXPECTED` | load（解析）；现状不变（版本门控反证） |
| 0.3 下块实参形态非法（空块、缺类型、字符串作字段名等） | `E_PARSE_EXPECTED` | load；span 指向块内违规位置 |
| 块实参用于名称 / 表达式 / `LIMIT` 等非字段位置 | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧 |
| 标识符 / 字面量实参绑定到表字段块位置 | `E_TEMPLATE_ARG` | load；同上（消息注明"需要字段块实参"） |
| 同一表体内出现多处块形参条目 | `E_TEMPLATE_ARG` | load；同上（v1 限制） |
| 字段块条目数 > 64 | `E_TEMPLATE_LIMIT` | load；绑定处（含未使用的块实参）；related 含展开帧 |
| 模板体 > 200 / 生成顶层声明 > 2000 / 深度 > 16 / 环 | `E_TEMPLATE_LIMIT` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_CYCLE` | load；不变（边界值仍通过） |
| 生成表列重复 / 键列重复 / 多键 | `E_SEM_DUPLICATE` | load（sema）；span 指向块内条目或调用点；related 展开帧 |
| 生成表无键 / 键列为空 | `E_SEM_NO_KEY` | load（sema）；同上 |
| 块内类型名不存在 | `E_TYPE_UNKNOWN` | load（sema）；span 指向块内类型名 |
| 键列引用不存在的列 | `E_SEM_UNDEFINED` | load（sema）；同上 |

**不新增**：关键字（48 + IF/ELSE = 50 不变）、错误码（104 不变）、Host API 方法（21 不变）、MCP 工具、Workbench 路由。

### 5.6 版本与兼容（建议默认，待 §12 确认）

- **`languageVersion: "0.3"`**；新规范版本由 R4 收口建立（单文件 `CHALK-SPEC-v0.3.md`：卷 A 0.3 增补条款 S-08 + 卷 B v0.2 全文逐字内嵌；0.2 规范冻结）。
- **存档**：0.3 引擎新写档 `languageVersion: "0.3"`；读 0.1/0.2 档 → `E_SAVE_FORMAT`（J1，同 13 §5 策略）；语义未变档可离线重标（J3，归 R5/RM-52，0.3 不提供）；语义已变档不自动迁移；`format` / `formatVersion` / `schemaVersion` / `systemVersion` 不变；**不增存档信封字段**。
- **内容包**：`.chalkc` 无版本字段，不变。
- **默认语言版本**：仍为 **0.1**；0.3 需显式启用。
- **0.2 发布物料**：`CHALK-SPEC-v0.2.md`、`RELEASE-NOTES-v0.2.md`、`dist/chalk-0.2.0*`、`tests-v0.2/`、`examples-v0.2/`、插件 0.2.1 均不改（0.3 不影响其可复跑/可复建）。

---

## 6. 硬边界审查（H1–H4）与不做清单（NB）

| 边界 | 审查结论 | 理由 |
|---|---|---|
| **H1 时机** | 通过 | 仅装载/展开期（parse + expand）；无运行期 eval、无反射、无按存档/随机/时间生成；块实参只来自源码字面量 |
| **H2 对象** | 通过 | 只生成既有 `TableDecl`（列 + 键），产物是核心既有声明；不定义求值语义、不触运行时/解释器内部；表仍是静态表或存档表任一既有种类 |
| **H3 结构化** | 通过 | 解析期成 `FieldBlock` AST，展开期拼 `ColumnDecl`；不拼字符串、不二次解析、不做模板第二遍解释（TPL-04 延续） |
| **H4 有界** | 通过 | 块实参是源码有限字面量；新增 `MAX_FIELD_BLOCK_ITEMS = 64` + 每表至多一处块条目；既有 16/200/2000 保留；超限确定错误码；无递归/无迭代/无编译期求值 |

| NB | 结论 | 说明 |
|---|---|---|
| NB-01 运行期 eval/反射 | 不触碰 | 无运行期路径 |
| NB-02 图灵完备编译期 | 不触碰 | 字段块无表达式/无计算/无条件；只是字面量结构化数据 |
| NB-03 文本宏/拼源码/二次解析 | 不触碰 | H3；块是 AST 节点，非文本；`{ ... }` 字面量内也不做字符串展开 |
| NB-04 改解释器/求值钩子 | 不触碰 | 仅 parser/template（+ lang 版本表）；analyzer/eval/runtime 零改动 |
| NB-05 无界展开 | 不触碰 | 常量 64 + 16/200/2000；静态可判定 |
| NB-06 改写 parser 产生式/二阶生成 | 不触碰 | 只扩 `APPLY` 实参与表体条目两处既有产生式的可选形态；不引入用户自定义产生式、模板体仍禁嵌套 `TEMPLATE` |
| NB-07 标准库冒充元编程 | 不触碰 | 是语言机制（模板参数种类扩展），非标准库构件 |
| NB-08 改旧（表扩展/追加字段组） | 不触碰 | 字段块只用于**新建表**（模板生成）；已定义表重声明仍 `E_SEM_DUPLICATE`；无 ALTER/追加通道 |

---

## 7. 统一识别（I1–I5）预期与证据映射

| 项 | 预期 | 映射测试 |
|---|---|---|
| I1 规则引用生成物 | 规则原子引用字段块生成的表、按列序/命名绑定匹配；`prove` 可证 | T-40-11 |
| I2 查询 / 视图 | `SELECT ... FROM 生成表` 列名/列序=块内书写顺序；`VIEW` 可封装生成表 | T-40-01 / T-40-11 |
| I3 约束 / 操作 / 命令 | `CONSTRAINT` 引用生成表可回滚 `E_INVARIANT`；`OPERATION`/`COMMAND` 可写生成表（`SAVE TABLE` 生成物） | T-40-11（含 `SAVE TABLE` 用例） |
| I4 宿主 API | `query.run` / `analyze.prove` / `run` 经 Host 信封返回；`workspace.open` 摘要计数正确（tables 数含生成表） | T-40-11 |
| I5 分层 / 否定 / 限制 | 生成表参与依赖分层/否定安全；限制 16/200/2000/64 对生成物同等生效；边界值通过 | T-40-08 |

---

## 8. 验收标准与测试计划（Gate R4）

### 8.1 R4 收口检查单（DoD）

- [x] ADR-0026 转 Accepted；本文件 §12 要点确认（2026-12-31 负责人确认，按建议默认：0.3 edition / 仅新建表 / 语法 / 64 条目 / 0 新码关键字 API / 默认仍 0.1）
- [x] 规范条款 S-08-01…06 进入 `docs/spec/CHALK-SPEC-v0.3.md`（卷 A + 卷 B v0.2 逐字内嵌校验相等）与测试互查表（A.7 T-40 / T-41）
- [x] 实现：`src/core/lang.js`、`src/core/ast.js`、`src/core/parser.js`、`src/sema/template.js`（+130/−15 行）；**不改** lexer/analyzer/eval/runtime/prove/canonical/save/host（`is02()` 语义以旧名扩展为「具备 0.2 语言面」，未改名、未改逻辑）
- [x] 测试：`tests-v0.3/run.js` + `t40-fieldblock.js` **T-40-01…12 全过**；`t41-release.js` **T-41-01…06 全过**（套件 **18/18**）
- [x] 回归：`node scripts/run-all.js --with-verify` **20/20**；`node tests-v0.2/run.js` **78/78**；`node tests-v0.3/run.js` **18/18**；`check-doc-links` 0 断链；`scan-no-game-terms` 0 命中
- [x] RM-45：09 新节（字段块对照：手写多表 / 多整表模板 / 字段块模板 三臂，行数/概念/维护点/回归/错误率）+ 08 风格改动面统计（逐文件 +/- 行、触达锚点、core 锚点保持）——见 [09 §12](09-EXPRESSION-COST.md) 与 [data/r4/rm45-cost.md](data/r4/rm45-cost.md)
- [x] 规范收口：`CHALK-SPEC-v0.3.md` 单文件 + `RELEASE-NOTES-v0.3.md` + `src/cli.js` 用法 `--lang <0.1|0.2|0.3>` + 版本口径（VERSIONING/README/ROADMAP/DECISIONS/GOALS）+ 证据 `data/r4/`（`rm42-summary.json` `release` 与 `gateR4`）
- [x] 挂账决策记录（RM-43/44 不做 + 复核条件）；0.1/0.2 冻结面核对（v0.1 规范、0.2 规范与发布物料、examples、tests、tests-v0.2、examples-v0.2 未改；T-41-05 回归守护）

### 8.2 测试骨架 T-40（`tests-v0.3/t40-fieldblock.js`，12 用例）

| 用例 | 断言要点 |
|---|---|
| **T-40-01** | 语法正例：`TEMPLATE T($t,$f) BEGIN TABLE $t { $f } END` + `APPLY T(X,{ id Int PRIMARY KEY, hp Int, atk Int })` → validate valid，生成表列序 `id,hp,atk`、键 `id`；`SELECT` 可读（0.3） |
| **T-40-02** | 键条目：块内 `KEY(a,b)` 与 `PRIMARY KEY` 两种写法；混合 `TABLE $t { id Int PRIMARY KEY, $f, KEY(id) }` 形态的键合并且顺序正确 |
| **T-40-03** | `SAVE TABLE` 生成：`SAVE TABLE $t { $f }` 生成存档表；Host 打开/存档保存-加载-重放 一致（I3/I4 线索） |
| **T-40-04** | 多次 `APPLY` / 多实参组合：同模板以不同块生成两张表（字段不同、卫生序号独立）；`$name` 标识符 + `$f` 块 + 字面量实参混用 |
| **T-40-05** | 嵌套与转发：外层模板把 `$f` 转发 `APPLY Inner($n,$f)`；外层/内层各自卫生改名独立；块只解析一次 |
| **T-40-06** | 结构化证明（白盒）：AST 含 `FieldBlock`；不含任何字符串拼接/二次解析路径；模板体 `$f` 仅出现在表字段位；`$f` 用于名称/表达式/`LIMIT` 位 → `E_TEMPLATE_ARG` |
| **T-40-07** | 参数形态错误：ident/lit 传字段位 → `E_TEMPLATE_ARG`；块传名称位 → `E_TEMPLATE_ARG`；表体两处块条目 → `E_TEMPLATE_ARG`；消息含参数名/模板名；related 含展开帧 |
| **T-40-08** | 限制边界：块条目数 64 通过、65 → `E_TEMPLATE_LIMIT`（未使用的块实参也检查）；模板体 200/201、生成声明 2000/2001、深度 16/17、环均保持原码 |
| **T-40-09** | 语义错误透出：块内重复列 / 未知类型 / 无键 / 未声明键列 / 键列重复 → `E_SEM_DUPLICATE` / `E_TYPE_UNKNOWN` / `E_SEM_NO_KEY` / `E_SEM_UNDEFINED`，span 与 related 符合 TPL-10 口径 |
| **T-40-10** | 版本门控：同源在 0.3 通过；在 0.1 与 0.2 被拒（`E_PARSE_EXPECTED`）；0.1/0.2 既有模板样本（`tests/r3` 代表子集）在 0.3 下仍通过（0.3 ⊇ 0.2） |
| **T-40-11** | 统一识别 I1–I5：规则/否定+分层/视图/约束 `E_INVARIANT`/操作与命令改表/宿主 API 信封/`prove`/`workspace.open` 计数 |
| **T-40-12** | 确定性与等价：同一模型两次装载 canonical 输出字节一致；字段块生成表与手写同字段表规范化结果逐项一致（去 `expandedFrom`/span） |

### 8.3 全量回归门禁

| 套件 | 要求 |
|---|---|
| `node scripts/run-all.js --with-verify`（0.1，20 项） | **20/20** |
| `node tests-v0.2/run.js`（0.2，78 用例） | **78/78**（含 T-35 发布校验；`rm35` 证据不变） |
| `node tests-v0.3/run.js`（0.3 新套件） | 全绿（T-40 12/12 + 后续版本用例） |
| `node scripts/check-doc-links.js` / `scan-no-game-terms.js` | 0 断链 / 0 命中 |

### 8.4 Gate R4 达成判定（2026-12-31）

Gate R4 原文（[10-ROADMAP.md](10-ROADMAP.md) §6）：「至少 1 项缺口扩展以"新规范条款 + 新测试 + 全量回归 + 成本对照"落地；其余项有决策记录（做/不做/延期）。」

| # | 判据 | 结论 | 证据 |
|---|---|---|---|
| ① 新规范条款 | 卷 A S-08-01…06 并入 `docs/spec/CHALK-SPEC-v0.3.md`（卷 B v0.2 逐字内嵌） | **达成** | 规范 A.1–A.9；T-41-01/02 |
| ② 新测试 | `tests-v0.3/` T-40-01…12（12/12）+ T-41-01…06（6/6）= **18/18** | **达成** | `rm42-v03-suite.txt` |
| ③ 全量回归 | 0.1 **20/20**、0.2 **78/78**、0.3 **18/18**；`check-doc-links` 0 断链、`scan-no-game-terms` 0 命中 | **达成** | `rm42-reg-v01.txt`、`rm42-reg-v02.txt`、`data/r4/README.md` §6 |
| ④ 成本对照 | RM-45 三臂对照（有效行 31 vs 104/113；行为等价 sha256 一致；改一处 4/4 vs 1/4；新增表 +1 vs +23/+26）+ 08 风格改动面统计（4 文件 +130/−15） | **达成** | [09 §12](09-EXPRESSION-COST.md)、[rm45-cost.md](data/r4/rm45-cost.md) |
| ⑤ 其余项决策记录 | RM-43（编译期条件/迭代）、RM-44（宏）不做 + 复核条件 | **达成** | 本文件 §2.2；[10 §6](10-ROADMAP.md) |

**结论：Gate R4 达成（2026-12-31），R4 收口。** 0.3 规范版本内部收口（[CHALK-SPEC-v0.3.md](../spec/CHALK-SPEC-v0.3.md) + [RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md)），默认语言版本仍 0.1、产品当前版本仍记 0.2 内部发布；后续为 R5（宿主能力：可见性 H1、J3 工具 RM-52）与非 Gate 后续项（0.3 发布包 / 示例迁移 / 插件 0.3 语法支持）。

---

## 9. 预计改动面（08 风格；原型后回填实测）

| 文件 | 现状 | 预计改动 | 触碰的 08 锚点 |
|---|---|---|---|
| `src/core/lang.js` | 2 个 edition；`is02()` | +0.3 edition（reserved 沿用 IF/ELSE）；`is02` 语义明确为「具备 0.2 语言面」或增 `has02()`；新增 `is03()`（约 +15 行） | 版本单一来源（RM-21 建立） |
| `src/core/ast.js` | 无块节点 | 新增 `FieldBlock` 构造（约 +8 行） | — |
| `src/core/parser.js` | `parseApplyArg` 四类实参；`parseTableDecl` 列项 | `parseApplyArg` 接 `{` → `parseFieldBlock`（仅 0.3）；`parseTableDecl` 模板内列项接 `$param(mode='block')`（约 +45 行） | parser 模板声明/APPLY 语法区 |
| `src/sema/template.js` | 绑定 ident/lit；`cloneDecl(TableDecl)` 列/键 | 绑定 `block`；转发；表体拼接；块条目数 64 校验；每表一块；span/来源链（约 +70 行） | `template.js` 替换模型（08：56–486） |
| `src/sema/analyzer.js` / `src/interp/eval.js` | `is02()` 门控 | 仅 `is02` 语义改名同步（若采用 `has02()`）；**逻辑不变** | analyzer 来源链（08：7–16）不动 |
| 不改 | `lexer.js`（无新关键字）、`runtime.js`、`prove.js`、`canonical.js`、`persist/save.js`（读 `lang.languageVersion` 自动生效）、`host/api.js`、`mcp/`、`workbench/` | 0 | 核心锚点（绑定固定点 / eval 求解器 / runtime 流水线）保持 |

预计合计：**4 文件 / +130…160 行**（含注释）；实测值在 RM-45 回填（预计 ≤ 08 估算，因为不碰 analyzer 诊断逻辑与 eval/runtime）。

---

## 10. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 版本扩散（0.1/0.2/0.3 三代并存，维护面增大） | 回归/文档负担 | 单一进程单版本；0.3 独立套件与规范；默认仍 0.1；0.1/0.2 冻结面由门禁锁定（20/20、78/78）；不启用 J2 并存 |
| `is02()` 语义扩大导致 0.2 行为漂移 | 0.2 回归 | `is02()` 改名为「具备 0.2 语言面」时逐点核对 3 处调用；0.2 套件 78/78 作为门禁；不使用 0.3 时结果必须逐字节不变 |
| 字段块类型名捕获/卫生错误 | 生成表类型错指 | 明确「类型名按调用方作用域原样注入、模板体内同名声明已改名不捕获」；T-40-09/12 覆盖同名冲突用例；规范 S-08-04 |
| 语法歧义（`{` 在 APPLY 实参与其他代码块） | 0.1/0.2 兼容 | 块字面量仅在 0.3 的 `APPLY` 实参位解析；其他位置规则不变；门禁 T-40-10 验证 0.1/0.2 拒绝 + 0.3 接受 |
| 诊断定位退化（块内错误指到模板体） | 可用性 | 拼入项保留块内条目 span + `expandedFrom`；T-40-09 断言 span/related/message 前缀 |
| 限制被绕过（多个块、超大块、多次 APPLY） | H4 | 每块 ≤64、每表至多一块、既有 200/2000/16；T-40-08 边界值测试（通过/拒绝双向） |
| 范围蔓延（把条件/迭代/宏带入 R4） | 超出时间盒、触 H4 | 本文件 §2.2 非目标 + 挂账复核条件；Gate R4 只要求 1 项；任何扩项回到 11 另立项 |
| 工具链不同步（Rider 0.2.1 不识别 0.3） | 编辑体验暂时降级 | 记后续任务（非 Gate R4）；发布说明/文档注明 0.3 语法暂仅 CLI/核心支持 |
| 回滚 | — | 字段块全程由 0.3 edition 门控；撤掉 `'0.3'` edition 即回到 0.2 状态，0.1/0.2 无残留 |

---

## 11. 证据与归档

- 立项阶段（本轮）：本文件、ADR-0026、状态同步文档、`data/r4/README.md`、基线探针 `data/r4/rm40-probe.js` / `rm40-probe.txt`（0.1/0.2 双跑：字段块实参与表体块形参均 `E_PARSE_EXPECTED`，标识符实参模板通过与 §1.2 一致）；无代码证据（不触碰 `src/`/测试/规范正文）。
- 实现与收口阶段（`docs/0.2/data/r4/`）：
  - **已落盘（R4-1/R4-2，2026-12-31）**：[15 S-08 草案](15-SPEC-0.3-S08-DRAFT.md) v1.1、`rm42-summary.json`（改动文件/行数、探针/套件与回归数字、限制常量、版本门控结论）、`rm42-probe.js` / `rm42-probe.txt`（实现冒烟 23/23）、`rm42-reg-v01.txt`（0.1 全量 **20/20**）、`rm42-reg-v02.txt`（0.2 套件 **78/78**）；
  - **已落盘（R4-3，2026-12-31）**：`rm42-v03-suite.txt`（`node tests-v0.3/run.js`：**v0.3 SUITE suites=1 total=12 passed=12 failed=0**）、`rm42-landing-map.md`（S-08 条款 ↔ T-40 用例 ↔ 实现点 ↔ 夹具/证据）、`rm42-summary.json` 的 `suiteV03` 段；套件本体 `tests-v0.3/{run.js,t40-fieldblock.js,README.md,lib/harness.js}` + `tests-v0.3/fixtures/t40/{syntax,base-block}.chalk(c)`（独立于 0.1 `tests/` 与 0.2 `tests-v0.2/`）；
  - **已落盘（R4-4，2026-12-31）**：[rm45-cost.md](data/r4/rm45-cost.md)（RM-45 三臂成本对照报告 + 08 风格改动面统计）、`rm45-cost.js` / `rm45-cost.json`（三臂计数 + 行为等价 sha256 一致 `8693e8f1…` + 改一处/新增表实验）、`docs/0.2/data/r4/cost/{arm-a-hand,arm-b-whole,arm-c-block}/system.chalk` + `content.chalkc`；[09 §12](09-EXPRESSION-COST.md) 新节 RES-09-07…10；[08 变更记录](08-ARCHITECTURE-IMPACT.md) R4 回填行；
  - **已落盘（R4-5，2026-12-31）**：规范收口 [docs/spec/CHALK-SPEC-v0.3.md](../spec/CHALK-SPEC-v0.3.md) 单文件（卷 A S-08 + 卷 B v0.2 全文逐字内嵌，逐字比对相等；78733 字符）与 [docs/RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md)；`src/cli.js` 用法 `--lang <0.1|0.2|0.3>`；`tests-v0.3/t41-release.js` T-41-01…06；`rm42-v03-suite.txt` **18/18**（T-40 12 + T-41 6）；`rm42-summary.json` 增 `release` / `gateR4` / `followUps`；`rm42-landing-map.md` §5；**Gate R4 达成**（§8.4）。

---

## 12. 立项要点（2026-12-31 负责人已确认：按建议默认全部通过）

| # | 要点 | 建议（默认） | 备选 / 说明 |
|---|---|---|---|
| 1 | 承载版本 | **新开 0.3 edition（`languageVersion: "0.3"`）**；默认仍 0.1；0.1/0.2 冻结 | 并入 0.2 修订需改已内部发布的 0.2 规范/套件/发布包，不建议；保留 0.2 冻结可避免重发 |
| 2 | 范围 | 字段块只用于 **`TABLE` / `SAVE TABLE` 新建表**的列与键；不做 `TYPE` 结构值、不做表追加 | `TYPE` 无结构（LIM-03/DEC-13）；追加字段组违反 NB-08 |
| 3 | 语法 | `APPLY T(name, { Field Type [PRIMARY KEY], KEY(a,b) ... })`；模板体 `TABLE $t { $fields }`（可与字面列混写，每表至多一处块形参）；空块拒绝 | 块内分隔符与表体一致（逗号/分号可省） |
| 4 | 限制常量 | 新增 **`MAX_FIELD_BLOCK_ITEMS = 64`**（每块条目数）；既有 16/200/2000 保留；超限 `E_TEMPLATE_LIMIT` | 若需更紧可改 32；不改错误码集合 |
| 5 | 错误码 / 关键字 / API | **0 新错误码、0 新关键字、0 新 Host API / MCP / Workbench 路由** | 全部沿用既有码（§5.5） |
| 6 | 默认语言版本 | **保持 0.1** | 切默认版本是单独决定，不在 R4 |

> **确认记录（2026-12-31）**：负责人回复「按这个清单进入 R4-1/R4-2，转 Accepted」——§12 六项全部按建议默认通过：① 新开 0.3 edition（默认仍 0.1、0.1/0.2 冻结）；② 字段块只用于 `TABLE` / `SAVE TABLE` 新建表；③ 语法 `APPLY T(name, { Field Type [PRIMARY KEY], KEY(a,b) ... })` + `TABLE $t { $fields }`；④ `MAX_FIELD_BLOCK_ITEMS = 64`；⑤ 0 新错误码 / 关键字 / Host API；⑥ 默认语言版本仍 0.1。ADR-0026 已转 Accepted，R4-1/R4-2 已落地。
