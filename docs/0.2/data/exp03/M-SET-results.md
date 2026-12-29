# 03 M-SET 探针结果（0.1 现状实测）

> 对应方案：[03-CORE-PRIMITIVES-PLAN.md](../../03-CORE-PRIMITIVES-PLAN.md) §4.3（M-SET 预注册探针）、§3.2（P1 现状探针）
> 执行日期：2026-12-30｜基线：`docs/0.2/data/exp03/` 建立时工作树（commit 见 03 报告 §2）；本目录只读运行，未改 `src/`、`docs/spec/`、`tests/`、`examples/`
> 复跑：`node scripts/audit/03-probe.js`（全量）或 `node scripts/audit/03-probe.js --id M07-rule-template`；原始信封在 `out/<id>.json`，汇总在 `out/M-SET-results.{json,txt}`
> 性质：**只记录 0.1 现状实测**，不构成 03 判定（判定在 `03-CORE-PRIMITIVES.md` U1/U2）。探针只用 0.1 现有语法。

---

## 0. 结果摘要

- 探针 **30 个**（覆盖 M-01…M-12）：预注册判定 **MATCH 25**、**OBSERVE 5**（预注册未定或实测补出）、**MISMATCH 0**（修正探针后）。
- **预注册被推翻 2 条**：
  1. **M-05② 跨模块直接引用非模板声明**：预注册预期"不可见/报错"，实测 **`valid`**——导入模块的表与规则可被入口模块直接引用（`M05-cross-ref`）。与 MOD-09"普通声明进全局命名空间"一致，MOD-08 "模块顶层普通声明不跨模块可见"的措辞需在 03 报告中标注核对。
  2. **M-04 输入参数化谓词**：预注册只说"预期写不出"；实测确认"无数据来源的输入参数"报 `E_SEM_UNBOUND`，但同时发现**规则调用可带常量/变量实参**（过滤/连接），即"参数化谓词"需拆成"外部输入参数"（不支持）与"关系连接/过滤"（支持）两件事。
- **表述修正 2 条**：M-07/M-09 的"片段参数"不是在 `APPLY` 处报 `E_TEMPLATE_ARG`，而是在**模板体解析期**报 `E_PARSE_EXPECTED`（`$cond` 不能作规则目标、`$fields` 不能作字段块）；M-02 的 `TYPE` 可声明为列类型（sema 通过），但内容包无法给该列赋值（`E_CONTENT_TYPE`：期望 `Gold`，实际 `Int`）——即 TYPE 仅有类型名，无可实例化值（LIM-03 实证）。
- **关键新增观察 3 条**：M-08 模板生成的枚举值被卫生改名为 `On__Gen_1`/`Off__Gen_1`，内容包必须用改名后的值引用；M-12 模板生成的表/视图/规则/约束/操作/命令全部被同类构件识别（查询、证明、执行、约束拦截均通过）；M-03 `COMMAND` 后带执行体直接 `E_PARSE_UNEXPECTED`。

---

## 1. 逐项结果（M-01…M-12）

> 预期列引 03-P §4.3 原文；实测为 `cli --json` 返回的 `ok/valid/code/diagnostics`（E1）。

### M-01 用户自定义表结构

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M01-basic` | `validate` 通过 | `valid:true`；summary：tables static=2、save=1（TABLE / SAVE TABLE / 复合 `KEY`）；content pack 行装载正常 | **确认** |

证据：`probes/M01-basic.chalk`、`out/M01-basic.json`。

### M-02 用户自定义数据类型

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M02-enum` | `ENUM` 可用（列类型 + 规则内 `@Potion` 字面量） | `valid:true`；enums=1、rules=2、tables static=1/save=1；`Item(id, _, _, @Potion)` 与 `Purse(p, gold)` 比较通过 | **确认** |
| `M02-type-decl` | `TYPE` 声明登记名 | `valid:true`；types=1 | **确认** |
| `M02-type-column` | 待实测 | **系统** `valid:true`（types=1，列 `amount Gold` 通过 sema）；**带数据** `Price: (1, 10)` → `E_CONTENT_TYPE`：`表 Price.amount 期望 Gold，实际 Int` | **观察（语义细化）** |

判读：`TYPE` 可作列类型声明，但没有任何字面量可满足该列（内容包给 `Int` 被拒），所以"用户自定义结构值/复合标量"并不存在（与 TYP-05/LIM-03 一致）。

### M-03 用户自定义操作指令

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M03-op-command` | `OPERATION`+`COMMAND` 声明可用；执行扣钱 | `valid:true`（operations=1、commands=1、rules=1）；`execute buy {w:1,it:1}` → `ok:true`，diff：`Wallet[1].gold 100 → 90`，revision 0→1 | **确认** |
| `M03-command-body` | COMMAND 后带过程体预期不支持 | `E_PARSE_UNEXPECTED` @22:48：`顶层期望声明关键字，实际 '{'`（在 `COMMAND ... -> BuyItem(w, it) {` 处） | **确认（只做参数映射，无执行体；OP-09 一致）** |

### M-04 用户自定义规则结构

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M04-rules` | 普通 `RULE` 形状可用 | `valid:true`；rules=2 | **确认** |
| `M04-input-pred` | 输入参数谓词 `CanPlace(id,px,py)` 写不出 | `E_SEM_UNBOUND` @14:5：`比较左侧变量未绑定: px`（`px >= 0` 中 px 无正原子/赋值绑定） | **确认** |
| `M04-input-call` | 未预注册 | `valid:true`；`prove Probe [1]` → `proven:true`；`prove Probe [2]` → `proven:false`（`RULE Probe(id) { CanPlaceAt(id, 3, 4) }` 按 (3,4) 过滤） | **观察（新增：规则调用支持常量实参）** |
| `M04-input-var` | 原预设"未绑定变量实参应报错"（预注册未列） | `valid:true`（`RULE ProbeVar(id, px) { CanPlaceAt(id, px, 4) }` 作为连接；`px` 由被调规则头绑定） | **观察（新增：变量实参作连接）；原预设不成立，已改标 observe** |

判读："带输入参数的谓词"在 0.1 里**只能以关系形式**调用：实参可以是常量（过滤）或由正原子绑定的变量（连接），不能是"调用方给定、无表可查"的自由输入。

### M-05 模块与复用

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M05-template-export` | 导出模板 + 跨模块 `APPLY` 通过 | `valid:true`（生成 `TABLE Item`，static=1） | **确认** |
| `M05-cross-ref` | 预注册预期"直接引用非模板声明不可见/报错" | **`valid:true`**；summary：tables static=2、rules=3（`LibTable`/`LibRule` 来自 lib，被 app 的 `UseLibRule`/`UseLibTable` 直接引用） | **预注册被推翻**（实测可见可用；MOD-09 全局命名空间） |
| `M05-dup-template` | 跨模块模板重名报错 | `E_SEM_DUPLICATE` @4:1：`模板名跨模块重复: T（已定义于 .../lib.chalk:4:1）` | **确认** |

### M-06 参数化声明模板

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M06-template-basic` | 生成表/规则/视图 + 嵌套 `APPLY` + 卫生改名 | `valid:true`；tables static=5（`Helper`、`Helper__Aux_1`、`Helper__Aux_2`、`Mine`、`Mine2`）、rules=2、views=2；`AuxView__Aux_1` 等规则名按卫生改名 | **确认** |
| `M06-cycle` | 模板环展开报错 | `E_TEMPLATE_CYCLE` @6:3：`模板展开循环: Loop -> Loop` | **确认** |
| `M06-depth17` | 深度 17 报错 | `E_TEMPLATE_DEPTH` @19:24：`模板展开深度超过上限 16（在 T17）` | **确认** |
| `M06-body201` | 模板体 201 条语句即使未 APPLY 也报错 | `E_TEMPLATE_LIMIT` @3:1：`模板 Big 体语句数 201 超过上限 200` | **确认** |

### M-07 规则模板

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M07-rule-template` | 整条 `RULE` 由模板生成通过 | `valid:true`；rules=1（`CanBuy`，头变量 `pid,iid,qty` 由生成原子绑定；表/钱包/购物车三表注入） | **确认** |
| `M07-fragment-string` | 条件/效果片段作参数 → `E_TEMPLATE_ARG` 或语法不支持 | `E_PARSE_EXPECTED` @14:3：`期望规则目标（原子、EXISTS、IN 或比较）`（模板体第 14 行 `$cond`） | **确认（语法不支持；错误码为解析期，非 `E_TEMPLATE_ARG`）** |
| `M07-fragment-expr` | 同上（表达式实参） | 同上：`E_PARSE_EXPECTED` @14:3（先于 `APPLY` 实参检查） | **同上** |

### M-08 类型模板 / 字段组模板

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M08-type-table-template` | 模板生成整表 / `TYPE` / `ENUM` 可；表不可扩展 | `valid:true`；types=1、enums=1、tables static=1（`Device`，`Marker__Gen_1`，`Mode`） | **确认** |
| `M08-generated-enum-ref` | 未预注册（由内容包失败引出） | `valid:true`；内容包用 `@On__Gen_1`/`@Off__Gen_1` 可装载；`query` 返回 `[[1,"On__Gen_1"],[2,"Off__Gen_1"]]`，列类型 `Mode` | **观察（卫生改名外泄到内容包）** |
| `M08-extend-table` | 给已定义表追加字段组不支持 | 重声明同名 `TABLE` → `E_SEM_DUPLICATE` @9:1：`表名重复: Item`；0.1 关键字表亦无表扩展/字段组语法（E2：LEX-01） | **确认（无表扩展机制）** |

### M-09 模板参数种类扩展

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M09-args` | 标识符 / 字面量 / `@enum` / 负数四类实参可用 | `valid:true`；enums=1、rules=2、views=1（`APPLY Top(Top1, 1)`、`Tag(HighOnes, @High, 5)`、`Above(AboveNeg, -1)` 全通过） | **确认** |
| `M09-fragment-block` | 字段/片段块实参不可 | `E_PARSE_EXPECTED` @13:3：`期望列类型，实际 '}'`（`$fields` 行在模板体内不被当作字段块） | **确认（语法层面不支持）** |

### M-10 编译期代码生成

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M10-unrolled` | 无循环/条件，只能多写 `APPLY` | `valid:true`；rules=3（3 个 `APPLY` 各生成 1 条 `PriceRule` 实例） | **确认（只能手工展开）** |
| `M10-cond-gen` | 模板体内条件生成不支持 | `E_PARSE_UNEXPECTED` @11:3：`模板体期望声明关键字，实际 ident "IF"` | **确认** |

### M-11 宏（表层语法 → 核心 AST）

| 探针 | 预期 | 实测 | 判定 |
|---|---|---|---|
| `M11-macro` | `MACRO` 声明不支持 | `E_PARSE_UNEXPECTED` @3:1：`顶层期望声明关键字，实际 ident "MACRO"` | **确认** |
| `M11-if-then` | 规则体内 `IF ... THEN` 不支持 | `E_PARSE_EXPECTED` @16:8：`期望规则目标（原子、EXISTS、IN 或比较）`（`IF` 行） | **确认** |

### M-12 构件组合与统一识别

`M12-identify`：`TEMPLATE Ledger` 生成 `SAVE TABLE Stash`、`RULE StashRow`、`VIEW StashView`、`CONSTRAINT StashNonNeg`、`OPERATION PutStash`、`COMMAND CmdPut`；手写 `BigStash`/`Linked` 引用生成规则与表。

| 检查 | 步骤 | 实测 | 判定 |
|---|---|---|---|
| 装载 | `validate` | `valid:true`；rules=3、views=1、constraints=1、operations=1、commands=1 | 通过 |
| I1 规则引用 | 手写 `RULE Linked { BigStash(o); Stash(o, amt) }` | 随 `validate` 通过 | 通过 |
| I2/i4 查询生成表 | `query SELECT ... FROM Stash` | `ok:true`，列 `owner:Int, amount:Int`，行 `[[1,50]]` | 通过 |
| I2 查询生成视图 | `query SELECT ... FROM StashView` | `ok:true`，行 `[[1,50]]` | 通过 |
| I1 证明生成规则 | `prove StashRow [1,50]` | `ok:true`、`proven:true` | 通过 |
| I3 执行生成命令 | `run CmdPut {who:1,v:60} --execute` | `ok:true`，diff：`Stash[1].amount 50 → 110` | 通过 |
| I3 生成约束拦截 | `run CmdPut {who:1,v:-100} --execute` | `ok:false`、`E_INVARIANT`、`约束违反: StashNonNeg`（无 diff，未提交） | 通过 |
| I5 展开与手写等同 | 生成规则参与分层/否定检查 | 随 `validate` 通过（strata=1；无额外报错） | 通过 |
| 宿主 API（I4） | CLI 经 Host API 打开/查询/执行 | 上述 query/prove/run 均经 `host/api` 返回信封 | 通过 |

判定：**确认**——模板产物被查询、规则、约束、操作/命令、证明与宿主识别，H5 的 I1–I5 在 0.1 基线上成立。

---

## 2. 预注册的修订（被推翻 / 需精确化）

| # | 预注册原文（03-P §4.3） | 实测 | 处理 |
|---|---|---|---|
| 1 | **M-05②** 模块 B 直接引用模块 A 的表/规则"预期不可见（MOD-08/LIM-05）" | `valid:true`，跨模块引用可用（`M05-cross-ref`） | 记 `预注册被推翻`；U1/U2 报告须记录"普通声明跨模块可见可用（MOD-09 全局命名空间）"，并核对 MOD-08 措辞与行为的差异（不原地改 0.1 规范，写入 03 报告 + 视需要进 11） |
| 2 | **M-04** "输入参数谓词预期写不出"（笼统） | 无数据来源的自由输入 → `E_SEM_UNBOUND`；常量/变量实参调用 → 合法（过滤/连接） | 精确化为两条事实；03 报告 M-04 判定须区分"输入参数"与"关系调用" |
| 3 | **M-07** 片段参数"预期 `E_TEMPLATE_ARG` 或语法不支持" | 在模板体解析期即 `E_PARSE_EXPECTED`（`$cond` 作规则目标），未到 `APPLY` 实参检查 | 修订为"语法不支持（解析期）"，移除 `E_TEMPLATE_ARG` 预期 |
| 4 | **M-09** 片段（字段块）"预期不可" | 同样在解析期 `E_PARSE_EXPECTED`（列类型位置） | 同 3 |
| 5 | **M-02** "TYPE 作列类型行为待实测" | 系统通过（列可声明为 `Gold`）、内容包赋值被拒（`E_CONTENT_TYPE`） | 记录为"仅登记名、无值可实例化"（LIM-03 实证）；不视为推翻 |

---

## 3. 探针自身瑕疵与修正记录（透明留痕）

| 探针 | 首次实测 | 原因 | 修正 |
|---|---|---|---|
| `M02-enum` | `E_SEM_UNBOUND: gold`（第 21 行） | 探针缺陷：`gold` 只出现在比较里、无正原子绑定 | 增 `SAVE TABLE Purse` 绑定 `gold` 后再比较；重跑 `valid:true` |
| `M07-rule-template` | `E_SEM_UNBOUND` | 同上：`qty` 只出现在 `qty > 0` | 增 `SAVE TABLE CartLine(player_id,item_id,qty)` 并让规则头 `qty` 由购物车原子绑定；重跑 `valid:true` |
| `M08-type-table-template` | `E_CONTENT_TYPE: 未知枚举值 @On` | 探针假设错：模板生成的枚举值被卫生改名（`On__Gen_1`） | 拆成系统探针（空内容包，expect valid）+ `M08-generated-enum-ref`（用 `@On__Gen_1`/`@Off__Gen_1` 引用） |
| `M04-input-var` | `valid:true`（原 runner 标 expect=error → 1 处 MISMATCH） | 探针语义不是"未绑定自由输入"，而是"变量实参作连接" | 改标 `observe` 并更名标题；不视为 0.1 缺陷 |

> 以上修正只改探针文件/runner 标注，未改 0.1 源码、规范与测试；修正后的全量结果：30 探针 → MATCH 25、OBSERVE 5、MISMATCH 0。

---

## 4. 文件清单

```text
docs/0.2/data/exp03/
  README.md                 目录约定（见同目录）
  M-SET-results.md          本文件（预期→实测对照与修订）
  probes/                   30 条探针的源文件（.chalk + .chalkc，仅 0.1 语法；含 3 个模块目录型探针）
  out/<id>.json             每个探针的 CLI 调用与完整信封（30 个）
  out/M-SET-results.json    汇总 JSON（含 expect/actual/match/steps）
  out/M-SET-results.txt     汇总表（TSV）
```

复跑：`node scripts/audit/03-probe.js`（只读仓库、只写 `out/`；不进 `run-all`）。
