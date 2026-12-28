# CHALK R1 冻结子集（R1-M0 产物）

> 状态：**R1-M0 冻结稿（2026-12-27）；R1 实现与自验见 `docs/archive/phase-reports/R1.md`；审查返工见 `docs/archive/phase-reports/R1-REWORK.md`（2026-12-27 修订 A01–A12 及复审整改 A13–A16）**
> 依据：`docs/archive/spec/CHALK-SPEC-v0.1-draft.md`（语义）、ADR-0001…0015、`docs/research/07-PROTOTYPE-AND-PHASE-PLAN.md`、`docs/research/09-THREE-CASE-SEMANTIC-DRAFTS.md`、`docs/research/13-HOST-API-AND-CLIENT-MAPPING.md`
> 约束：解释器直解（C1）；不设 Compiler/IR/字节码/目标代码/编译产物文件。R1 只冻结最小纵切所需子集；未列入本文的能力不得在 R1 实现（进 R2 backlog）。
> 证据标记：`【已冻结】` 为 R1-M0 决定；`【事实】` 为仓库既有条款；`【R2+】` 为明确后置。

---

## 1. R1-M0 关闭的待决项

| 编号 | 决定 | 理由 |
|---|---|---|
| O-9 | 【已冻结】R1 只提供确定性整数随机原语 `RANDOM(lo, hi)`（`Int` 闭区间，`lo <= hi`）；`ROLL` 词法不进入 R1。PRNG 见 §7。 | 三案例 R1 切片不需要随机；保留最小可测原语，避免浮点/多骰语义提前固化。 |
| O-10 | 【已冻结】`dry-run` **不执行** `WHERE`、不消耗随机、不应用 `EFFECTS`、不改状态/日志；只求值 `REQUIRES` 并报告可用性与绑定摘要。 | 与 `SPEC-TX-004`、文档 13 `command.dryRun` 一致。 |
| O-11 | 【已冻结】重放比较口径：每步结果码（`committed`/`unavailable`/错误码）、存档表全量行、RNG 状态与 `revision`；不比较派生关系（由规则确定性保证）。首个不一致即停止并返回步骤号。R1 实现以日志 `diff` 逐条重建影子表，逐步与重放运行时的全量存档表比对（见 §7）。 | 与 `SPEC-PERSIST-005`、ADR-0015（无 phase）一致。 |
| O-15 | 【已冻结】`OPERATION` 与 `COMMAND` 语义分开：`COMMAND` 无执行体，只做参数映射；同一模块内**所有顶层对象名不得重名**（表、枚举、规则关系、约束、操作、命令），多规则可共享同一规则关系名（同 arity）。外部请求优先按 `COMMAND` 动词解析；R1 兼容按 `OPERATION` 名直接请求，但两者同名仍报静态错误。 | 避免命名歧义；兼容 smoke 脚本的 `--execute BuyItem` 写法。 |
| 语法/词法 | 【已冻结】见 §2–§3：声明/查询关键字大写、效果动词 `add/del/set` 小写、标识符大小写敏感；`KEY`/`PRIMARY KEY` 必须声明；R1 不做无键表。 | 采用 D10 候选 A（SQL 风），并消除文档 9 中 `add/del/set` 小写与声明关键字大写的歧义。 |
| 内容包 | 【已冻结】`.chalkc` 为纯数据格式：`CONTENT PACK "<name>" VERSION <int>;` + `Table: (row), (row);`；不得出现规则/查询/操作/命令。 | 对应 `SPEC-TBL-002`；同时允许内容包为存档表提供初始行（`SPEC-SAVE-006`）。 |
| R1 Host API 最小集 | 【已冻结】`workspace.validate`、`workspace.open`（可用 `--new` 语义）、`workspace.close`、`objects.list`、`objects.describe`、`table.read`、`query.run`、`command.dryRun`、`command.execute`、`analyze.explainUnavailable`、`save.save`、`save.load`、`save.replay`。 | 文档 13 §6；`prove/impact/inspect/verify/migrate/list` 后置。 |

---

## 2. 词法（冻结）

- **关键字（区分大小写）**：
  `TABLE`, `SAVE`, `TYPE`, `ENUM`, `KEY`, `PRIMARY`, `RULE`, `CONSTRAINT`, `OPERATION`, `COMMAND`, `REQUIRES`, `WHERE`, `EFFECTS`, `SELECT`, `DISTINCT`, `FROM`, `JOIN`, `ON`, `ORDER`, `BY`, `ASC`, `DESC`, `LIMIT`, `AS`, `NOT`, `EXISTS`, `IN`, `AND`, `OR`, `CONTENT`, `PACK`, `VERSION`；
  效果动词（小写、区分大小写）：`add`, `del`, `set`；
  布尔字面量：`true`, `false`。
- **标识符**：`[A-Za-z_][A-Za-z0-9_]*`（含 `_` 单独作为匿名变量）；大小写敏感；不得等于关键字/效果动词/布尔字面量。
- **字面量**：十进制安全整数（`-(2^53-1)..(2^53-1)`，超界报 `E_LEX_INTEGER_RANGE`）；IEEE-754 binary64 浮点（小数形式；缺少小数部分数字报 `E_LEX_FLOAT_FORMAT`，溢出为非有限值报 `E_LEX_FLOAT_RANGE`；R1 不接受 `NaN`/`Infinity`）；双引号字符串（`\"`、`\\`、`\n`、`\t` 转义，不得跨行）；`@name` 枚举值字面量。
- **注释**：`#` 与 `//` 到行尾；`--` 到行尾（SQL 风）。注意 `--` 优先于减号/负号：`5--3` 记为整数 `5` + 注释（结果 5），需写 `5 - -3`。
- **运算符**：仅 `=`、`<>`、`<`、`<=`、`>`、`>=`；`==` 拆为两个 `=`（解析报 `E_PARSE_UNEXPECTED`），`!=` 的 `!` 非法（`E_LEX_UNEXPECTED_CHAR`）。
- **空白**：空格/制表/回车/换行均只是分隔；语句分隔符 `;` 可选，块内 `,` 可选作为目标分隔。
- **位置**：所有 token 带 `file/line/col`（1 起）。

---

## 3. 语法（EBNF 摘要，R1 可解析范围）

```ebnf
system      := { typeDecl | enumDecl | tableDecl | ruleDecl | constraintDecl | operationDecl | commandDecl } ;
typeDecl    := "TYPE" IDENT ";"? ;
enumDecl    := "ENUM" IDENT "{" IDENT { "," IDENT } "}" ";"? ;
tableDecl   := [ "SAVE" ] "TABLE" IDENT "{" columnDecl { columnDecl } keyDecl "}" ";"? ;
columnDecl  := IDENT typeName [ "PRIMARY" "KEY" ] ;
keyDecl     := "KEY" "(" IDENT { "," IDENT } ")" ;          (* 至少一行键；多 key 不进入 R1 *)
ruleDecl    := "RULE" IDENT "(" varList ")" "{" goalList "}" ";"? ;
constraint  := "CONSTRAINT" IDENT "{" goalList "}" ";"? ;
goalList    := { goal [ "," ] } ;
goal        := atom | negAtom | expr compareOp expr ;
negAtom     := "NOT" [ "EXISTS" ] IDENT "(" termList ")" ;
atom        := IDENT "(" termList ")" ;
operation   := "OPERATION" IDENT "(" [ params ] ")" "{"
                 [ "REQUIRES" "{" goalList "}" ]
                 [ "WHERE" "{" { binding [ "," ] } "}" ]
                 [ "EFFECTS" "{" { effect [ "," ] } "}" ]
               "}" ";"? ;
binding     := IDENT "=" expr ;
effect      := "add" IDENT "(" [ exprList ] ")"
             | "del" IDENT "(" exprList ")"
             | "set" IDENT "(" exprList ")" "." IDENT "=" expr
             | "set" IDENT "(" exprList ")" "{" IDENT "=" expr { "," IDENT "=" expr } "}" ;
command     := "COMMAND" IDENT "(" [ params ] ")" "->" IDENT "(" exprList ")" ";"? ;
params      := IDENT ":" typeName { "," IDENT ":" typeName } ;
term        := IDENT | "_" | literal ;
literal     := INT | FLOAT | STRING | "true" | "false" | "@" IDENT ;
expr        := orExpr ;                                    (* 仅查询/WHERE/effect 使用 *)
orExpr      := andExpr { "OR" andExpr } ;
andExpr     := notExpr { "AND" notExpr } ;
notExpr     := [ "NOT" ] cmpExpr ;
cmpExpr     := addExpr [ compareOp addExpr ] ;
addExpr     := mulExpr { ("+" | "-") mulExpr } ;
mulExpr     := unaryExpr { ("*" | "/" | "%") unaryExpr } ;
unaryExpr   := [ "-" | "NOT" ] primary ;
primary     := literal | IDENT [ "(" [ exprList ] ")" ] | IDENT "." IDENT | "(" expr ")" ;

query       := "SELECT" [ "DISTINCT" ] selectList
               "FROM" tableRef { "JOIN" tableRef "ON" expr }
               [ "WHERE" expr ]
               [ "ORDER" "BY" orderItem { "," orderItem } ]
               [ "LIMIT" INT ] ";"? ;
selectList  := "*" | selectItem { "," selectItem } ;
selectItem  := expr [ [ "AS" ] IDENT ] ;
tableRef    := IDENT [ [ "AS" ] IDENT ] ;
orderItem   := expr [ "ASC" | "DESC" ] ;

content     := "CONTENT" "PACK" STRING "VERSION" INT ";"? { tableRows } ;
tableRows   := IDENT ":" [ row { "," row } ] ";"? ;
row         := "(" literal { "," literal } ")" ;
```

补充冻结：

- 规则/约束的 `goal` 用 `=` 时，分析器按三阶段顺序标注（`SPEC-RULE-003/004`）：
  1. **正原子不动点**：反复扫描未否定原子直至不再绑定新变量（书写顺序无关）；
  2. **赋值不动点**：反复扫描 `lhs = rhs`，当 `lhs` 是尚未绑定的命名变量且 `rhs` 变量均已绑定（且 `rhs` 求值不抛 `E_SEM_UNBOUND`）时标注为 `assign` 并绑定 `lhs`（`lhs` 已绑定则保持为比较；`_` 不能作赋值左值；各赋值间书写顺序无关）；
  3. **其余目标**：`=` 若已被前两阶段绑定左值则标注 `compare`；`compare` 与否定原子此时要求所有命名变量已绑定（否则 `E_SEM_UNBOUND` / `E_SEM_UNSAFE_NEGATION`），并按书写顺序求值。
  赋值目标求值时不得覆盖已绑定变量（分析器已保证仅对未绑定左值赋值；求值器以 `E_EVAL_TYPE` 防御）。
- `NOT EXISTS Pred(...)` 等价于 `NOT Pred(...)`；否定目标不得引入新绑定。
- 规则体与约束体目标顺序不决定语义（见上文三阶段标注）：正原子与赋值阶段均与书写顺序无关；比较/否定只作用于已绑定变量。
- 比较运算：`=`/`<>` 两侧类型须兼容（`Int`/`Float` 数值互比，`String`、`Bool`、`Enum` 同类互比，`Bool` 结果）；`<`/`<=`/`>`/`>=` **仅限数值**，对 `String`/`Bool` 等报 `E_TYPE_MISMATCH`（查询、规则、约束、`table.read` 过滤器同口径）。
- 规则头不得出现匿名变量 `_`（报 `E_SEM_UNBOUND`）；头变量重复报 `E_SEM_DUPLICATE`。
- `OPERATION.WHERE` 只允许 `IDENT = expr` 绑定；`expr` 可含 `RANDOM(lo, hi)`（仅此位置；查询/规则/约束/REQUIRES/EFFECTS 中出现随机报 `E_RANDOM_POSITION`）。
- `COMMAND` 的参数映射必须是一一映射：`-> Op(...)` 的每个实参只能是命令参数变量（不得用 `_`、字面量、表达式或重复变量），且每个命令参数恰被映射一次；映射结构/遗漏/重复报 `E_SEM_BAD_COMMAND`，实参数量与操作参数数量不符报 `E_SEM_ARITY`，类型不符报 `E_TYPE_MISMATCH`。
- `EFFECTS` 的 `add` 按列顺序提供全部列；`del`/`set` 的括号参数只提供**功能键列（按 key 声明顺序）**。`set` 表格形式可一次更新多列，仍算一次 `(表, 功能键)` 写入。`set` 不得更新键列：装载期报 `E_SEM_KEY_UPDATE`（需改键请 `del` + `add`）；运行期防御报 `E_EFFECT_CONFLICT`。
- `SELECT *` 仅允许单表或 JOIN 时展开所有来源列；`LIMIT` 必须同时有 `ORDER BY`（否则 `E_SEM_LIMIT_ORDER`）。R1 不做 `GROUP BY/HAVING/UNION/子查询/聚合/视图/递归查询`（R2+）；递归只通过 RULE 表达。
- `TYPE` 声明在 R1 仅登记类型名、不产生可实例化结构值（结构体 R2+）；`ENUM` 值全局唯一，`@name` 的类型由声明决定。

---

## 4. 语义子集

### 4.1 表与内容

- 静态表（`TABLE`）行只来自内容包，运行期只读；存档表（`SAVE TABLE`）行来自内容包初始行或操作效果，进入存档。
- R1 每张表必须有恰一个 `PRIMARY KEY` 或一个 `KEY (...)`（无键表报 `E_SEM_NO_KEY`）；键列不得重复/不存在；`set/del` 依赖该键定位。
- 内容包只允许字面量行；校验表存在、列数、类型、键唯一（**跨全部同表 CONTENT 块全局去重**，重复报 `E_CONTENT_KEY`）、行不重复、枚举值合法；错误族 `E_CONTENT_*`，带文件/行/列。
- 存档序列化不得包含静态表行（`SPEC-CORE-002`/`SPEC-PERSIST-002`）。

### 4.2 查询（R1 子集）

- 单表或 `JOIN ... ON` 内连接；`WHERE` 必须为 `Bool`；`ORDER BY` 支持表达式、`ASC/DESC`、同键按完整结果行稳定排序；`LIMIT` 需 `ORDER BY`。
- 比较口径与规则一致：`=`/`<>` 两侧类型须兼容；`<`/`<=`/`>`/`>=` 仅限数值（对 `String`/`Bool` 报 `E_TYPE_MISMATCH`）；`ORDER BY` 对 `String` 按 Unicode 码点比较、`Bool` 按 `false < true`、数值按大小；`==`/`!=` 不属于 R1。
- 查询可读静态表、存档表、规则派生关系；纯函数，不做随机/写入。
- 结果列有名称与确定类型；R1 结果按集合去重（`SPEC-QUERY-010`）；无 `ORDER BY` 时实现按完整行稳定排序输出（不承诺语义顺序）。
- 逐行求值；只有实际求值的表达式产生运行时错误（`SPEC-QUERY-017`）。
- R1 不实现聚合；`SELECT` 中函数仅允许查询外部不允许 `RANDOM`。

### 4.3 规则

- 规则头定义派生关系；不得与表同名（`SPEC-RULE-002`）。
- 安全域：头变量必须由正原子/赋值绑定；否定/比较变量必须先绑定（否定目标写在正原子之前也按三阶段标注先完成绑定，再检查安全性；仍不安全报 `E_SEM_UNSAFE_NEGATION`）；匿名 `_` 不参与。
- 依赖图分层：正依赖 `stratum(head) >= stratum(dep)`；负依赖 `stratum(head) > stratum(dep)`；含负边的环报 `E_SEM_UNSTRATIFIED`。
- 同层（含正递归）按最小不动点求值，直到无新元组；结果与规则书写顺序无关；步骤上限报 `E_EVAL_LIMIT`。
- 类型推导按依赖槽位不动点迭代，轮数上限为 `类型槽位数 + 1`（含规则关系列数）；不收敛报 `E_TYPE_UNKNOWN`，不对长依赖链设固定小上限。
- 递归 SCC 内不得有否定；头变量不得仅由算术赋值构造（负例报 `E_SEM_UNSTRATIFIED`/`E_SEM_UNBOUNDED_ARITH`）。
- R1 不做聚合、规则优先级、操作间调用/自动规则触发（`SPEC-RULE-010`、`SPEC-TX-009`）。

### 4.4 约束

- 约束体返回“违规绑定”：存在任一解即违反；提交前对**重新派生后的草稿**全量检查；违反报 `E_INVARIANT`，整体回滚（`SPEC-CON-002`）。
- 新实例初始化与存档加载后也检查约束；失败分别报 `E_CONTENT_INVARIANT`/`E_SAVE_INVARIANT`，不产生半初始化实例。

### 4.5 操作事务

按 `SPEC-TX-001` 顺序：参数校验 → `REQUIRES` → `WHERE` → 草稿 `EFFECTS` → 重新派生 → 约束检查 → 提交/回滚。

- `REQUIRES` 无解：`UNAVAILABLE`，无状态/随机/日志变化。
- `REQUIRES` 多解：对 `WHERE/EFFECTS` 引用到的命名变量投影，若存在多组不同绑定 → `E_AMBIGUOUS_BINDING`；匿名变量不参与。
- `WHERE` 顺序绑定；RANDOM 抽取记录到草稿；任何失败回退 RNG。
- `EFFECTS`：`add` 键已存在 → `E_EFFECT_KEY_EXISTS`；`set/del` 0 命中 → `E_EFFECT_NO_MATCH`、多命中 → `E_EFFECT_MULTI_MATCH`；同一 `(表, 功能键)` 重复写入 → `E_EFFECT_CONFLICT`；写静态表在装载期报 `E_WRITE_STATIC`；`set` 更新键列在装载期报 `E_SEM_KEY_UPDATE`（运行期防御报 `E_EFFECT_CONFLICT`）；提交前对草稿全部存档表做键唯一性扫描，重复报 `E_EFFECT_CONFLICT` 并回滚。
- 任何 T2–T6 失败：状态、RNG、日志、diff 零变化；不写日志。
- 成功提交：`revision+1`；diff 稳定排序 `{table, added, removed, changed}`；日志追加 `{requestId, command, args, rngDraws, diff, revisionBefore, revisionAfter, result:"committed"}`（`diff` 为同次提交的稳定排序 diff，供存档契约校验与重放逐步重建影子表；见 §7）。
- **幂等与重复请求（修订 A08）**：
  - `command.execute`：同 `(workspaceId, instanceId, requestId)` 且请求指纹（`command/args/expectedRevision`）一致时返回首次响应（不重复执行）；同 `requestId` 指纹不一致报 `E_HOST_DUPLICATE_REQUEST`。`instanceId` 在 `save.load` 后更换，旧幂等键/游标失效。
  - `save.save`：同 `(workspaceId, instanceId, revision, requestId)` 且 `(savePath, expectedRevision)` 一致时返回首次响应；同键参数不一致报 `E_HOST_DUPLICATE_REQUEST`。
  - `save.load`：同 `(workspaceId, requestId)` 且 `(savePath, expectedRevision)` 一致、且当前实例仍是该次 load 的结果实例时返回首次响应；同 `requestId` 参数不一致报 `E_HOST_DUPLICATE_REQUEST`；若实例已因后续写入/加载而前进，则同 `requestId` 不再命中幂等，按新请求正常校验 `expectedRevision`。

---

## 5. 错误码（R1 冻结清单）

| 族 | R1 码 |
|---|---|
| 词法 | `E_LEX_UNEXPECTED_CHAR`、`E_LEX_UNTERMINATED_STRING`、`E_LEX_INTEGER_RANGE`、`E_LEX_FLOAT_FORMAT`、`E_LEX_FLOAT_RANGE`、`E_LEX_INVALID_ESCAPE` |
| 解析 | `E_PARSE_UNEXPECTED`、`E_PARSE_EXPECTED`、`E_PARSE_INVALID_CONTENT` |
| 语义/类型 | `E_SEM_UNDEFINED`、`E_SEM_DUPLICATE`、`E_SEM_ARITY`、`E_SEM_UNBOUND`、`E_SEM_UNSAFE_NEGATION`、`E_SEM_UNSTRATIFIED`、`E_SEM_UNBOUNDED_ARITH`、`E_SEM_NO_KEY`、`E_SEM_KEY_UPDATE`、`E_SEM_LIMIT_ORDER`、`E_SEM_REBIND`、`E_SEM_RULE_WRITES_TABLE`、`E_SEM_BAD_COMMAND`、`E_WRITE_STATIC`、`E_RANDOM_POSITION`、`E_TYPE_MISMATCH`、`E_TYPE_UNKNOWN`、`E_TYPE_ENUM` |
| 内容 | `E_CONTENT_TABLE`、`E_CONTENT_ARITY`、`E_CONTENT_TYPE`、`E_CONTENT_KEY`、`E_CONTENT_INVARIANT` |
| 命令/参数 | `E_COMMAND_UNKNOWN`、`E_ARG_MISSING`、`E_ARG_TYPE`、`E_ARG_ARITY` |
| 求值 | `E_EVAL_OVERFLOW`、`E_EVAL_DIV_ZERO`、`E_EVAL_LIMIT`、`E_EVAL_TYPE`、`E_EVAL_UNBOUND`、`E_EVAL_RANDOM` |
| 效果/事务 | `E_EFFECT_KEY_EXISTS`、`E_EFFECT_NO_MATCH`、`E_EFFECT_MULTI_MATCH`、`E_EFFECT_CONFLICT`、`E_AMBIGUOUS_BINDING`、`E_INVARIANT`、`E_STALE_REVISION` |
| 存档/重放 | `E_SAVE_FORMAT`、`E_SAVE_CHECKSUM`、`E_SAVE_CONTRACT`、`E_SAVE_INVARIANT`、`E_SAVE_REPLAY_MISMATCH` |
| Host | `E_HOST_UNKNOWN_WORKSPACE`、`E_HOST_PATH_OUTSIDE_WORKSPACE`、`E_HOST_STALE_CURSOR`、`E_HOST_DUPLICATE_REQUEST`、`E_HOST_CONCURRENT_WRITE`、`E_PERMISSION_DENIED`、`E_INTERNAL` |

- `UNAVAILABLE` 不是错误：`ok:false, kind:"unavailable"`，带 `failedStage`/`failedGoal`。
- 本清单每个错误码在 `src/` 中有可达抛出点；原「内容行重复」旧码已从冻结清单删除并并入 `E_CONTENT_KEY`（内容行重复即功能键重复），R1 不单列。
- 诊断结构遵循 `SPEC-DIAG-001`；不返回堆栈/敏感绝对路径。

---

## 6. Host API 最小响应与分页（冻结）

所有 Host 方法返回统一包络：

```json
{
  "ok": true, "kind": null, "code": null, "message": null,
  "data": {}, "revision": 0, "workspaceId": "ws_1", "phase": null,
  "truncated": false, "nextCursor": null, "citations": [],
  "diagnostics": [], "apiVersion": "0.9-r1"
}
```

- `phase`：`load | query | command | save | host`；失败时必填。
- 写方法 `command.execute`、`save.save`、`save.load` 必须带 `expectedRevision` + `requestId`；缺 `expectedRevision` 报 `E_ARG_MISSING`，不匹配报 `E_STALE_REVISION`。
- 游标：base64url(JSON `{h, w, i, r, o}`)（Host 实例标识 hostId、workspaceId、instanceId、revision、offset）；`h` 不匹配或跨 workspace/instance/revision 均报 `E_HOST_STALE_CURSOR`；`limit` 默认 100、最大 1000。
- R1 最小方法：`workspace.validate/open/close`、`objects.list/describe`、`table.read`、`query.run`、`command.dryRun/execute`、`analyze.explainUnavailable`、`save.save/load/replay`。
- `command.dryRun` 成功 `data` 含 `available:true, command, operation, bindings`，并带 `wouldDrawRng`（静态判定：`OPERATION.WHERE` 是否含 `RANDOM`，不执行 `WHERE`）；不可用（`kind:"unavailable"`）时 `data` 含 `available:false, failedStage:"requires", failedGoal`，同样带 `wouldDrawRng`；`analyze.explainUnavailable` 返回同级字段。
- `command.execute` 成功 `data={status:"committed", diff, rngDraws, requestId, command, operation, revisionBefore, revisionAfter}`（顶层 `revision` 为 `revisionAfter`）；`save.load` 成功后 `revision` 等于存档 revision、更换 `instanceId`、不追加日志。

---

## 7. 存档格式、PRNG 与重放（冻结）

- **PRNG**：32 位状态 `s`（无符号）。种子 `seed` 取安全整数后 `s = seed >>> 0`。每次抽取：`s = (s + 0x6D2B79F5) >>> 0; t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); u = (t ^ (t >>> 14)) >>> 0;`（mulberry32 单步）；`RANDOM(lo,hi) = lo + (u % (hi - lo + 1))`。状态只随实际抽取推进；失败回滚/RNG 草稿丢弃即零消耗；`dry-run` 不抽取。
- **存档 JSON**（稳定排序）：
  `{ format:"chalk-save", formatVersion:1, languageVersion:"0.9-r1", systemVersion, contentPack:{name,version}, tables:{SaveTable:[row,...]}, rng:{seed,state}, revision, actionLog:[...], checksum:"fnv1a:xxxxxxxx" }`；无 `phase`、无静态表、无派生关系。
- **校验和**：对去掉 `checksum` 键后的 canonical JSON（对象键排序、行/表稳定排序、无多余空白）做 FNV-1a 32 位，十六进制 8 位前缀 `fnv1a:`。篡改报 `E_SAVE_CHECKSUM`；格式报 `E_SAVE_FORMAT`；契约/类型/键报 `E_SAVE_CONTRACT`；约束违反报 `E_SAVE_INVARIANT`。
- **动作日志**：成功提交条目固定为 `{requestId, command, args, rngDraws, diff, revisionBefore, revisionAfter, result:"committed"}`；`actionLog` 的 revision 链必须从 `0` 连续递增且末条 `revisionAfter === 存档 revision`，否则存档契约报 `E_SAVE_CONTRACT`。
- **重放**：从内容包初始行 + 存档种子重建实例，按 `actionLog` 逐步执行（`expectedRevision` 取日志步前 revision，`requestId` 同日志）。另以内容包初始行建立影子存档表；每步按日志 `diff` 的 `added/removed/changed` 应用到影子表（`changed.before` 必须与影子表当前行一致），与重放运行时重新派生后的全量存档表比较；同时比较结果必须为 `committed`、`revisionAfter`、`rngDraws` 与 RNG 状态（无抽取时状态不变）。任一不一致立即返回 `E_SAVE_REPLAY_MISMATCH`，带 `step`/`reason`/`expected`/`actual`。全部步骤后与目标存档比较全量存档表、RNG（seed/state）、`revision` 与 `actionLog`；不比较派生关系。重放不写回原存档；不一致报 `E_SAVE_REPLAY_MISMATCH`（Host `save.replay` 以 `ok:false` 返回）。

---

## 8. 明确不在 R1（R2+）

- 查询：`GROUP BY/HAVING`、聚合（`COUNT/SUM/MIN/MAX/PRODUCT/AVG`）、子查询、`UNION/INTERSECT/EXCEPT`、视图、相关子查询、递归视图、`ORDER BY` 完整 SQL 语义、参数化查询（`$param`）。
- 操作：集合效果、upsert、`del` 多行、操作间调用、自动事件/规则触发链、内置阶段机（v0.1 已删除）。
- 系统：模块导入导出、模板/宏（R3）、迁移链（R4）、性能优化、索引、Workbench/MCP 生产代码。
- 分析：`prove/impact/inspect/verify/list/migrate` 完整实现（R2/R3/R4）。
