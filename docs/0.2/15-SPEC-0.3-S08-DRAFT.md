# 15 CHALK 0.3 规范增量草案：S-08 结构化字段块实参（R4-1）

> 编号：15（R4 配套，0.3 规范增量草案）｜状态：**R4 工作稿 v1.3（2026-12-31；R4-1 草案 + R4-2 实现 + R4-3 正式套件 `tests-v0.3/` T-40 12/12 + R4-4 RM-45 三臂成本对照 + R4-5 规范收口：S-08 已并入 `docs/spec/CHALK-SPEC-v0.3.md`，本文件保留为历史工作稿；不是已发布规范，对外不得引作发布规范）**｜版本：v1.3
> 上游：[14 R4 元编程扩展立项书](14-R4-METAPROG-CHARTER.md) §5 / §8、[ADR-0026](../adr/0026-r4-structured-field-block-args.md)（Accepted，2026-12-31）、[10 研发路线图](10-ROADMAP.md) §6（R4）、[11 决策清单](11-DECISIONS.md)（DEC-10 / DEC-14 / DEC-13 / DEC-16 / DEC-04）、[03 核心原语](03-CORE-PRIMITIVES.md)（H1–H4、I1–I5、NB-01…16）、[08 架构影响报告](08-ARCHITECTURE-IMPACT.md)（RES-08-09）、[13 0.2 规范草案](13-SPEC-0.2-DRAFT.md) §5（版本与存档策略）
> 基线：`docs/spec/CHALK-SPEC-v0.2.md` 与 v0.1 规范**冻结不动**（DEC-04）；本文件只描述 0.3 相对 0.2 的增量（S-08-01…06），未涉及部分沿用 v0.2 规范（= 卷 A 0.2 增补 + v0.1 全文）。
> 状态标注：`R4-1 定稿草案` / `R4-2 已实现`。**R4-5 已收口**：单文件 `docs/spec/CHALK-SPEC-v0.3.md`（卷 A 承载本文件 S-08-01…06 条款 + 卷 B v0.2 全文逐字内嵌，逐字比对相等）与 `docs/RELEASE-NOTES-v0.3.md` 已落盘；本文件保留为 R4 工作稿与变更记录。
> 证据：`docs/0.2/data/r4/`（`rm40-probe.*` 基线、`rm42-summary.json` 摘要、`rm42-v03-suite.txt` 正式套件 **18/18**（T-40 12 + T-41 6）、`rm42-landing-map.md` 条款↔测试↔实现映射、`rm45-cost.*`）。

---

## 1. 范围与定位

本草案定义语言版本 **0.3**（`languageVersion: "0.3"`）相对 0.2 的**唯一新增语言表面**：**结构化字段块实参**（S-08）。

- **0.3 是 0.2 的超集**：0.2 语言面（条件糖 S-06、标量边界函数 S-07、`languageVersion: "0.2"` 的存档策略）在 0.3 下同样生效；保留字沿用 `IF` / `ELSE`，**不新增关键字**。
- **默认语言版本仍为 0.1**（选择顺序 `--lang` / `createHost({ lang })` > `CHALK_LANG` > 默认 0.1 不变）；0.3 需显式启用。
- **0.1 / 0.2 冻结面零改动**：同一写法在 0.1 / 0.2 下保持既有 `E_PARSE_EXPECTED`（见 `rm40-probe.txt`）；0.2 规范、发布包、`tests-v0.2/`、`examples-v0.2/`、Rider 插件 0.2.1 均不改。
- **明确不做**（挂账，复核条件见 14 §2.2）：条件 / 效果 / 语句块片段、编译期条件 / 迭代（RM-43）、宏（RM-44）、`TYPE` 结构值（DEC-13 维持 LIM-03）、已定义表追加字段组（NB-08）、文本宏 / 二次解析（NB-03）、运行期 eval（NB-01）、J2 双版本并存（DEC-16）。

---

## 2. 变更摘要表（R4-1 定稿草案）

| 编号 | 条款 | 类型 | 0.2 现状 | 0.3 增量 | 实现落点（R4-2） |
|---|---|---|---|---|---|
| **S-08-01** | 字段块实参语法 | 核心语法（L1，装载期） | `APPLY` 实参只允许标识符 / 字面量；`{` → `E_PARSE_EXPECTED` | `APPLY` 实参第 4 种形态 `FieldBlock`；块内与表体条目同形；空块拒绝 | `parser.js` `parseApplyArg` / `parseFieldBlock`；`ast.js` `FieldBlock` |
| **S-08-02** | 模板体表字段块形参 | 核心语法（L1，装载期） | 模板表体列项 `$p` 只作列名 / 类型名 | 模板体内 `TABLE` / `SAVE TABLE` 字段列表条目位 `$p` 为块形参占位；可与字面列混写；每表至多一处 | `parser.js` `parseTableDecl`（`ParamRef(mode='block')`） |
| **S-08-03** | 展开语义（结构化拼接） | 核心语义（装载期） | 无 | 按书写顺序把块内列与键拼入 `TableDecl`；块转发合法；生成表与手写等价表在下游不可区分 | `template.js` 绑定 `kind:'block'`；`cloneDecl(TableDecl)` |
| **S-08-04** | 卫生与作用域 | 语义说明 | TPL-08 卫生改名；`$p` 注入名不改名 | 块内列名 / 键名 / 类型名原样注入（调用方作用域）；模板体内同名声明已卫生改名不捕获；诊断照 TPL-10 | `template.js` 块拼接保留原样名；`expandedFrom` / `span` |
| **S-08-05** | 有界与错误码 | 语义说明 | 16 / 200 / 2000；模板族 6 码 | 新增 `MAX_FIELD_BLOCK_ITEMS = 64`（每块书写条目数）；每表至多一处块形参；既有 16 / 200 / 2000 保留；**0 新错误码** | `template.js` 常量 `MAX_FIELD_BLOCK_ITEMS` + 绑定处限制 + `E_TEMPLATE_ARG` / `E_TEMPLATE_LIMIT` |
| **S-08-06** | 版本与存档 | 版本政策 | `languageVersion: "0.2"`；J1 + J3 策略 | `languageVersion: "0.3"`；0.3 写档 `"0.3"`，读 0.1 / 0.2 档 `E_SAVE_FORMAT`（J1）；J3 归 R5 / RM-52；信封不增字段；默认仍 0.1 | `lang.js` edition 0.3；`persist/save.js` 读 `languageVersion()` 自动生效 |

---

## 3. S-08-01 / S-08-02：语法（0.3 生效）

```ebnf
(* 在 TPL-01…03 基础上，仅扩两处既有产生式的可选形态 *)
ApplyArg      ::= Ident | Literal | "$" param | FieldBlock
FieldBlock    ::= "{" FieldItem ( Sep FieldItem )* [ Sep ] "}"
Sep           ::= "," | ";"                              (* 与表体一致，可省 *)
FieldItem     ::= Ident TypeName [ "PRIMARY KEY" ] | "KEY" "(" Ident ( "," Ident )* ")"

TableBodyItem ::= ColumnDecl | KeyClause | "$" param     (* 仅 TEMPLATE 体内的表声明可写 "$" param *)
```

### 3.1 字段块实参（S-08-01）

- 字段块**只在 `APPLY` 实参位置**被解析（含模板体内嵌套 `APPLY` 的实参位置）；其他位置写 `{ ... }` 仍按既有规则报 `E_PARSE_EXPECTED`。
- 块内条目与 `TableDecl` 体条目同形：列声明 `名 类型 [PRIMARY KEY]` 或键子句 `KEY(a, b, ...)`；条目间分隔符与表体一致（`,` / `;`，可省）。
- 块内标识符位置**不接受 `$param`**（调用点没有模板作用域）、不接受字面量 / 枚举字面量 / 表达式；否则 `E_PARSE_EXPECTED`，`span` 指向块内违规位置。
- **空块 `{}` 拒绝**：`E_PARSE_EXPECTED`（"字段块至少需要一个字段或 KEY"）。
- `PRIMARY KEY` 列的键条目由列声明 `primary` 标志在展开期生成（与手写表体 `id Int PRIMARY KEY` 的键生成口径一致）；**块条目计数只数书写条目**（列条目 + 显式 `KEY(...)` 条目）。
- 0.1 / 0.2 下：`APPLY T(X, { ... })` 的解析路径不变，报既有 `E_PARSE_EXPECTED`。

### 3.2 表字段块形参（S-08-02）

- 模板体内（`TEMPLATE … BEGIN … END`）的 `TABLE` / `SAVE TABLE` 字段列表条目位置，`$p` 作为**块形参占位项**（解析为 `ParamRef(mode='block')`），可与字面列、`KEY(...)` 子句混写，顺序即书写顺序。
- **每张表声明至多一处块形参条目**（v1 收敛）：同一表体内出现两处 → `E_TEMPLATE_ARG`（定位 `APPLY` 调用点 + 展开帧）。
- **0.3 ⊇ 0.2 兼容**：`$p` 后紧跟另一个名称（标识符或 `$param`）时，仍按 0.2 既有形态解析为「参数列名 + 参数类型」（如 `TABLE $t { $c $ty }`）；块形参只在 `$p` 独立成条目（后接 `,` / `;` / `}` / `KEY` 等）时成立。
- 模板体外（顶层表）写 `$p` 仍报既有 `E_PARSE_UNEXPECTED`（"模板参数 $… 只能出现在 TEMPLATE 体内"）；0.1 / 0.2 下模板内表体 `$p` 维持 R3 既有解析（列名 / 类型位置）。
- `$p` 出现在其他位置（名称位置、表达式位置、`LIMIT` 位置、`APPLY` 目标模板名、`KEY(...)` 键列引用等）时，若绑定为字段块 → `E_TEMPLATE_ARG`（见 §6）。

### 3.3 示例

```chalk
MODULE main

TEMPLATE StatsTable($name, $fields) BEGIN
  TABLE $name { $fields }
END

APPLY StatsTable(HeroStats, { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int })
APPLY StatsTable(BossStats, { id Int, hp Int, max_hp Int, atk Int, def Int, rage Int, KEY(id) })
```

（`HeroStats` 用 `PRIMARY KEY` 成键，`BossStats` 用块内 `KEY(id)` 成键：键写法**二者择一**——块内 `PRIMARY KEY` 与 `KEY(...)` 不得并存，块内键与模板体字面键同样不得并存，否则由既有 analyzer 规则报 `E_SEM_DUPLICATE`（「只允许一个功能键」，S-08 不改该规则）；模板体不再写 `KEY`，键的存在性与唯一性仍由 analyzer 既有规则校验。）

---

## 4. S-08-03：语义与展开（规范性）

装载期顺序不变（TPL-05）：`loadModules → expandModules → analyzeSystem`（`src/core/loader.js`）。字段块在**展开期**于 AST 层处理，**不拼字符串、不二次解析、不递归求值**（TPL-04 口径延续）。

1. **绑定**（`template.js` `expandApply`）：`APPLY` 实参为 `FieldBlock` → `spec = { kind: 'block', items }`；实参为 `ParamRef`（模板体内嵌套 `APPLY` 的 `$p`）→ 复制外层绑定，**块转发合法**（`APPLY Inner($n, $fields)`），不复制源码文本、不重复解析；条目数 > 64 → `E_TEMPLATE_LIMIT`（在绑定处检查，**未使用的块实参也检查**）。
2. **表声明克隆**（`template.js` `cloneDecl(TableDecl)`）：逐项处理模板体表字段列表：
   - 普通列 → 现状（`name` 经 `resolvePlainName`、`type` 经 `resolveTopName` 卫生改名、`primary` 复制）；
   - 块形参占位项 → 查绑定：`kind !== 'block'` → `E_TEMPLATE_ARG`（"参数 `$x` 在表字段位置需要字段块实参，实际是标识符 / 字面量"）；`kind === 'block'` → **按书写顺序**拼入块内条目的克隆：`ColumnDecl`（`name` / `type` 原样、`primary` 复制）与键条目（显式 `KEY(...)` 列序列；`primary` 列生成单列键）；
   - 表体字面声明的键（`PRIMARY KEY` / `KEY(...)`）按 R3 既有口径原序追加；
   - 拼入项的 `span` 保留**块内条目自身位置**（`APPLY` 实参里的字段 / KEY 位置），并带 `expandedFrom`（来源链）；整表 `span` 仍指向 `APPLY` 调用点。
3. **产物**：既有 `TableDecl`（`columns: ColumnDecl[]`、`keys: [{ columns, span }]`、`storage` 同模板体 `TABLE` / `SAVE TABLE`）。**生成表与手写同字段表在 analyzer / eval / prove / canonical / save 层等价且不可区分**；`FieldBlock` / `ParamRef(block)` 节点不残留到展开产物。
4. **下游零改动**：analyzer 既有校验（列重复 `E_SEM_DUPLICATE`、无键 / 空键 `E_SEM_NO_KEY`、多键 `E_SEM_DUPLICATE`、键列重复 `E_SEM_DUPLICATE`、键列不存在 `E_SEM_UNDEFINED`、未知类型 `E_TYPE_UNKNOWN`）直接在生成表上生效；诊断经 `expandedFrom` 透出模板前缀（"模板 T 展开产物: "）与 `related` 展开帧（`expansion` + `template-decl`，TPL-10）。

---

## 5. S-08-04：卫生与作用域

- 块内**列名与键列名**是局部名：**原样注入、不改名**（与 TPL-08 局部名口径一致）。
- 块内**类型名**按**调用方模块作用域**解析：**原样注入、不参与模板卫生改名**（与 TPL-02/TPL-04 标识符实参注入名不改名一致）。模板体内声明的同名顶层类型在展开期已被卫生改名为 `<Orig>__<Tpl>_<n>`，**不会捕获**字段块里的调用方类型名；调用方写了不存在的类型 → 展开后 analyzer 报 `E_TYPE_UNKNOWN`（`span` 指向块内列条目）。
- 块实参内的类型名不复用模板内的 `$p` 名称空间：字段块不是模板体语句，不存在「模板内参数替换」；其类型名就是调用方书写的标识符。
- 生成物仍带既有来源链 `expandedFrom`（`template`、`frames`、`templateDecl`）；诊断消息前缀与 `related` 照 TPL-10。

---

## 6. S-08-05：有界与错误码

### 6.1 限制常量（`src/sema/template.js`）

| 常量 | 值 | 适用 | 超限错误码 |
|---|---|---|---|
| `MAX_FIELD_BLOCK_ITEMS`（新） | **64** | 每个字段块实参的**书写条目数**（列 + 显式 `KEY(...)`；`PRIMARY KEY` 的隐式键不重复计数） | `E_TEMPLATE_LIMIT`（绑定处，含未使用的块实参；`span` 指向块 `{`，`related` 含外层展开帧） |
| `MAX_TEMPLATE_BODY` | 200 | 模板体语句数（不变） | `E_TEMPLATE_LIMIT` |
| `MAX_GENERATED_DECLS` | 2000 | 展开生成的顶层声明总数（不变） | `E_TEMPLATE_LIMIT` |
| `MAX_TEMPLATE_DEPTH` | 16 | 嵌套展开深度（不变；环优先 `E_TEMPLATE_CYCLE`） | `E_TEMPLATE_DEPTH` / `E_TEMPLATE_CYCLE` |

每张表声明至多一处块形参条目（v1 限制；不是常量）：两处 → `E_TEMPLATE_ARG`。边界值（64 条目、200 体、2000 声明、16 层）通过。

### 6.2 错误码映射（**0 新错误码**）

| 场景 | 错误码（沿用） | 阶段 / 定位 |
|---|---|---|
| 0.1 / 0.2 下写 `APPLY T(X, { ... })` 或 `TABLE $t { $fields }` | `E_PARSE_EXPECTED` | load（解析）；现状不变（版本门控反证） |
| 0.3 下块实参形态非法（空块、缺类型、`$p` / 字面量作字段名等） | `E_PARSE_EXPECTED` | load；`span` 指向块内违规位置 |
| 块实参用于名称位置（表名 / 类型名 / 规则名等） | `E_TEMPLATE_ARG` | load；定位 `APPLY` 调用点 + 展开帧；消息"名称位置需要标识符实参，实际是字段块" |
| 块实参用于表达式 / 目标位置 | `E_TEMPLATE_ARG` | load；同上（"表达式位置 / 目标位置需要标识符或字面量实参，实际是字段块"） |
| 块实参用于 `LIMIT` 位置 | `E_TEMPLATE_ARG` | load；同上（"LIMIT 位置需要非负整数实参"） |
| 块实参作 `APPLY` 目标模板名 | `E_TEMPLATE_ARG` | load；同上（"APPLY 的目标模板名必须为标识符实参"） |
| 块实参用于 `KEY($fields)` 等键列引用 | `E_TEMPLATE_ARG` | load；经名称位置口径 |
| 标识符 / 字面量实参绑定到表字段块位置 | `E_TEMPLATE_ARG` | load；同上（"表字段位置需要字段块实参，实际是标识符 / 字面量"） |
| 同一表体内出现多处块形参条目 | `E_TEMPLATE_ARG` | load；同上（"表字段列表只能出现一处字段块形参"） |
| 模板体使用了未声明的参数（含块形参） | `E_TEMPLATE_ARG` | load；不变 |
| 字段块条目数 > 64 | `E_TEMPLATE_LIMIT` | load；绑定处（含未使用的块实参） |
| 模板体 > 200 / 生成声明 > 2000 / 深度 > 16 / 环 | `E_TEMPLATE_LIMIT` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_CYCLE` | load；不变 |
| 生成表列重复 / 多键 / 键列重复 | `E_SEM_DUPLICATE` | load（sema）；`span` 指向块内条目或调用点；`related` 展开帧 |
| 生成表无键 / 键列为空 | `E_SEM_NO_KEY` | load（sema）；同上 |
| 块内类型名不存在 | `E_TYPE_UNKNOWN` | load（sema）；`span` 指向块内列条目 |
| 键列引用不存在的列 | `E_SEM_UNDEFINED` | load（sema）；`span` 指向生成表（`APPLY` 调用点） |

**不新增**：关键字（50 个不变：48 + `IF` / `ELSE`）、错误码（104 不变）、Host API 方法（21 不变）、MCP 工具、Workbench 路由。

---

## 7. S-08-06：版本与存档

- **版本标识**：0.3 edition `languageVersion: "0.3"`（`src/core/lang.js` 单一来源）；0.1 仍 `"0.9-r1"`、0.2 仍 `"0.2"`。
- **门控语义**：`is02()` =「具备 0.2 语言面」（0.2 / 0.3 为真，0.1 为假），故 `analyzer.js`（`MAX/MIN/CLAMP` 标量、`CLAMP` 别名）与 `eval.js` 无条件糖 / 边界函数门控在 0.3 下自动生效；`is03()` 仅用于字段块解析 / 展开门控（parser / template）。
- **0.3 与 0.2 关系**：0.3 ⊇ 0.2；0.2 语言面全部保留，新增仅 S-08。
- **存档**：0.3 引擎新写档 `languageVersion: "0.3"`；读 0.1 / 0.2 档 → `E_SAVE_FORMAT`（J1，同 13 §5 策略）；语义未变的旧档离线重标（J3）归 R5 / RM-52，0.3 不提供；语义已变的档不自动迁移；`format` / `formatVersion` / `schemaVersion` / `systemVersion` 不变，**档案信封不增字段**。
- **内容包**：`.chalkc` 无版本字段，不变。
- **默认语言版本**：仍为 **0.1**；0.3 需显式 `--lang 0.3` / `CHALK_LANG=0.3` / `createHost({ lang: '0.3' })`。
- **0.3 发布物料**（R4-5 收口）：`docs/spec/CHALK-SPEC-v0.3.md`（单文件：卷 A S-08 + 卷 B v0.2 全文逐字内嵌）；`docs/RELEASE-NOTES-v0.3.md`（建议）；0.3 发布包 / 示例 / 测试套件为后续任务（Gate R4 不要求发布包；0.2 发布物料保持原样可复跑 / 可复建）。

---

## 8. 测试骨架与条款互查（T-40，R4-3 落 `tests-v0.3/`）

| 用例 | 断言要点 | 条款 |
|---|---|---|
| **T-40-01** | 语法正例：`TEMPLATE T($t,$f) BEGIN TABLE $t { $f } END` + `APPLY T(X,{ id Int PRIMARY KEY, hp Int, atk Int })` → valid，列序 `id,hp,atk`、键 `id`；`SELECT` 可读（0.3） | S-08-01 / 03 |
| **T-40-02** | 键条目：块内 `KEY(a,b)` 与 `PRIMARY KEY`；`TABLE $t { id Int PRIMARY KEY, $f }` 与 `TABLE $t { id Int, $f, KEY(id) }` 混合形态列序 / 键顺序；`PRIMARY KEY` 与显式 `KEY` 并存仍 → `E_SEM_DUPLICATE`（既有 R1 规则，S-08 不改） | S-08-01 / 02 / 03 |
| **T-40-03** | `SAVE TABLE $t { $f }` 生成存档表；Host 打开 / 存档保存-加载-重放一致（I3 / I4） | S-08-02 / 03 / 06 |
| **T-40-04** | 多次 `APPLY`、同模板不同块、`ident` + `block` + 字面量实参混用；卫生序号独立 | S-08-03 / 04 |
| **T-40-05** | 嵌套转发 `APPLY Inner($n,$f)`；外层 / 内层卫生改名独立；块只解析一次 | S-08-03 / 04 |
| **T-40-06** | 结构化白盒：AST 含 `FieldBlock`（`items` = `ColumnDecl` / `KeyClause`）；无字符串拼接 / 二次解析路径；`$f` 用于名称 / 表达式 / `LIMIT` 位 → `E_TEMPLATE_ARG` | S-08-01 / 03 |
| **T-40-07** | 参数形态错误：`ident` / 字面量传字段位 → `E_TEMPLATE_ARG`；块传名称位 → `E_TEMPLATE_ARG`；表体两处块条目 → `E_TEMPLATE_ARG`；位置/形态错误消息含参数名、模板名由 `related` 的 `expansion` 帧给出（模板级错误消息含「模板 T」与 `$p`）；`related` 含 `expansion`（语义错误另含 `template-decl`） | S-08-02 / 05 |
| **T-40-08** | 限制边界：块 64 通过、65 → `E_TEMPLATE_LIMIT`（未使用块实参也检查）；体 200 / 201、声明 2000 / 2001、深度 16 / 17、环保持原码 | S-08-05 |
| **T-40-09** | 语义错误透出：重复列 / 未知类型 / 无键 / 未声明键列 / 键列重复 → 对应 `E_SEM_*` / `E_TYPE_UNKNOWN`；`span` 与 `related` 符合 TPL-10 | S-08-03 / 04 / 05 |
| **T-40-10** | 版本门控：同源 0.3 通过；0.1 / 0.2 被拒（`E_PARSE_EXPECTED`）；入口 `--lang` / `CHALK_LANG` / `createHost({lang})`；0.1 模板样本与 0.2 代表夹具（条件糖 `t06/sugar.chalk`、边界函数 `t07/hp.chalk`）在 0.3 下仍通过（0.3 ⊇ 0.2） | S-08-01 / 02 / 06 |
| **T-40-11** | 统一识别 I1–I5：规则 / 否定 + 分层 / 视图 / 约束 `E_INVARIANT` / 操作与命令改表 / 宿主 API 信封 / `prove` / `workspace.open` 计数 | S-08-03 |
| **T-40-12** | 确定性与等价：同模型两次装载 canonical 字节一致；字段块生成表与手写同字段表规范化结果逐项一致（去 `expandedFrom` / `span`） | S-08-03 / 04 |

R4-2 已用等价探针（`data/r4/rm42-probe.js` 与 `rm42-summary.json`）验证上述要点；**R4-3 已落正式套件**：`tests-v0.3/run.js` + `tests-v0.3/t40-fieldblock.js`（12 用例）+ `fixtures/t40/`，结果 **12/12**（`data/r4/rm42-v03-suite.txt`），条款↔用例↔实现映射见 `data/r4/rm42-landing-map.md`。

---

## 9. 实现落点（R4-2，2026-12-31）

| 文件 | 改动 | 关键锚点（函数） |
|---|---|---|
| `src/core/lang.js` | `EDITIONS` 增 `0.3`（`reserved: ['IF','ELSE']`）；`is02()` = 具备 0.2 语言面；新增 `is03()` | `EDITIONS` / `is02` / `is03` |
| `src/core/ast.js` | 新增 `FieldBlock(items, span)` 构造 | `Ast.FieldBlock` |
| `src/core/parser.js` | `parseApplyArg` 在 0.3 下遇 `{` → `parseFieldBlock()`；`parseTableDecl` 模板体内列项位块形参 → `ParamRef(mode='block')`（带 `$c $ty` 兼容前瞻） | `parseApplyArg` / `parseFieldBlock` / `parseTableDecl` |
| `src/sema/template.js` | `MAX_FIELD_BLOCK_ITEMS = 64`；绑定 `spec = { kind:'block', items }` 与限制检查；`cloneDecl(TableDecl)` 结构化拼接列与键（保留块内 `span` + `expandedFrom`）；块实参非法位置 `E_TEMPLATE_ARG` | `MAX_FIELD_BLOCK_ITEMS` / `expandApply` / `cloneDecl` / `cloneExpr` / `cloneTerm` / `resolveTopName` |

不改：`lexer.js`（无新关键字；reserved 经 `lang.reserved()` 自动取 `IF/ELSE`）、`analyzer.js`、`eval.js`、`runtime.js`、`prove.js`、`canonical.js`、`persist/save.js`（读 `languageVersion()` 自动写 `"0.3"`）、`host/api.js`、`mcp/`、`workbench/`。

---

## 10. 未决与后续

- **R4-3**（✅ 2026-12-31）：`tests-v0.3/` 正式套件（T-40-01…12）与夹具；`rm42-v03-suite.txt` **12/12**；落点映射 `rm42-landing-map.md`。
- **R4-4**（✅ 2026-12-31）：RM-45 三臂对照（手写多表 104 有效行 / 多整表模板 113 / 字段块模板 31；行为等价 sha256 一致；改一处 4/4 vs 1/4；新增表 +1 vs +23/+26）+ 08 风格改动面统计（4 文件 +130/−15，analyzer 零改动）；[09 §12](09-EXPRESSION-COST.md)、[rm45-cost.md](data/r4/rm45-cost.md)。
- **R4-5**（✅ 2026-12-31）：规范收口——`docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A 承载 S-08-01…06 + 卷 B v0.2 全文逐字内嵌）；`docs/RELEASE-NOTES-v0.3.md`；`src/cli.js` 用法文案 `--lang <0.1|0.2|0.3>`；`tests-v0.3/t41-release.js` T-41-01…06 发布校验（0.3 套件 **18/18** = T-40 12 + T-41 6）；版本口径与状态文档同步；**Gate R4 达成**。
- **后续（非 Gate R4）**：Rider 插件对 0.3 语法支持；0.3 发布包 / 示例迁移（如需要）；J3 离线重标（R5/RM-52）。

---

## 11. 变更记录

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-12-31 | v1.0 | R4-1 初稿：S-08-01…06 条款、T-40 互查、错误码表、版本与存档；R4-2 实现落点回填（4 文件，见 §9） |
| 2026-12-31 | v1.1 | R4-3 正式套件落地：T-40-01…12 在 `tests-v0.3/` 12/12（`rm42-v03-suite.txt`）；§8 T-40-02/07/10 措辞与实现事实对齐（两个功能键仍 `E_SEM_DUPLICATE`、消息/related 口径、0.3 兼容样本）；`rm42-landing-map.md` 落盘 |
| 2026-12-31 | v1.2 | R4-4 RM-45 三臂成本对照回填：§10 R4-4 标完成并引 [09 §12](09-EXPRESSION-COST.md) / [rm45-cost.md](data/r4/rm45-cost.md)；S-08 条款本身不变（成本对照不改变规范语义） |
| 2026-12-31 | v1.3 | R4-5 规范收口：S-08 并入单文件 `docs/spec/CHALK-SPEC-v0.3.md`（卷 A + 卷 B v0.2 逐字内嵌）与 `docs/RELEASE-NOTES-v0.3.md`；§3.3 示例修正（`BossStats` 改为单一键写法 `KEY(id)`，不再与 `PRIMARY KEY` 并存——原示例会触发既有 `E_SEM_DUPLICATE`）；§10 R4-5 标完成；Gate R4 达成 |
