# CHALK R2 冻结子集（关系查询层与查询 API）

> 状态：**R2 冻结稿 v0.1-draft9（2026-12-27，R2-M1 冻结；R2-M4 回填示例期望值；R2 审查返工与复审整改 A01–A14 口径澄清）**。在 `CHALK-R1-SUBSET.md` 之上的增量：只新增查询层能力与查询 API 字段；R1 全部冻结语义保持有效。
> 依据：`docs/archive/plans/GRL-PROJECT-PLAN.md` §5.4（R2 WBS/验收/围栏）、`docs/archive/spec/CHALK-SPEC-v0.1-draft.md`（§6 查询、`SPEC-QUERY-001…021`、`SPEC-RULE-001/005/006/014`）。
> 约束：解释器直解（C1）；不设 Compiler/IR/字节码/产物。**先改规范 + 再改实现**；未列入本文的能力不得在 R2 实现（记入 R3/R4 或 v0.2 backlog）。
> 证据标记：`【冻结】`=R2 决定；`【事实】`=沿用 R1/规范；`【不做】`=明确排除。

---

## 1. 增量范围与围栏

| WBS | 内容 | 本文对应 |
|---|---|---|
| R2-1 | 查询语法与 AST：`GROUP BY`、`HAVING`、`UNION`、`FROM` 子查询/视图、聚合、`IN`/`EXISTS`/标量子查询、`VIEW` 声明 | §2、§3 |
| R2-2 | 查询静态检查：名称/类型、分组规则、聚合位置、`ORDER BY`/`LIMIT`、子查询约束、视图环与递归单调性、纯度 | §4 |
| R2-3 | 查询求值：Scan/Filter/Project/Join/Aggregate/Sort/Limit/Union/Exists/In/ScalarSubquery、集合语义、无 NULL | §5 |
| R2-4 | 视图与递归视图；视图被规则/操作/查询引用 | §5.4、§5.5 |
| R2-5 | 查询嵌入规则/操作：视图原子、标量子查询、`EXISTS`/`IN`（规则目标级见 §5.6） | §5.6 |
| R2-6 | 结构化查询 API：`query.run` 列类型、行数、`truncated`/`nextCursor`、耗时、上限；`objects.*`/`table.read` 识别视图 | §6 |
| R2-7 | 规范示例逐字测试（本文 `chalk-model`/`chalk-example` 块）+ `tests/conformance` 特性矩阵 | §7 |
| R2-8 | Workbench 查询组件原型（非生产，`prototypes/`，只调 Host API） | §8 |

**【不做】**：Workbench 生产 UI；MCP 服务端；模板/宏/模块（R3）；SQL DML/DDL、NULL、外连接（`LEFT/RIGHT/FULL`）、窗口函数、`WITH RECURSIVE`、`INTERSECT/EXCEPT`、`UNION ALL`、`AVG`、`LIKE`/`BETWEEN`/`IS`、参数化查询 `$param`、位置序号 `ORDER BY 1`、`HAVING` 内子查询相关引用、性能优化/索引、SQL 兼容性扩语法。

---

## 2. 词法与语法增量

### 2.1 关键字增量【冻结】

新增关键字：`GROUP`、`HAVING`、`UNION`、`VIEW`。区分大小写；新增后这些大写词不得再作标识符（R1 三案例与测试未使用它们）。

聚合函数名 `COUNT`、`SUM`、`MIN`、`MAX`、`PRODUCT` **不是关键字**：仅在查询的聚合位置（§4.3）按 `IDENT "("` 形式识别为聚合调用；其他位置按未知函数报 `E_SEM_UNDEFINED`。

### 2.2 语法增量【冻结】

```ebnf
system      := { ...R1 声明 | viewDecl } ;
viewDecl    := "VIEW" IDENT "AS" query ";"? ;

query       := selectCore { "UNION" selectCore } [ "ORDER" "BY" orderItem { "," orderItem } ] [ "LIMIT" INT ] ;
selectCore  := "SELECT" [ "DISTINCT" ] selectList
               "FROM" tableRef { "JOIN" tableRef "ON" expr }
               [ "WHERE" expr ]
               [ "GROUP" "BY" exprList ]
               [ "HAVING" expr ] ;
tableRef    := IDENT [ [ "AS" ] IDENT ]
             | "(" query ")" [ "AS" ] IDENT ;          (* 派生表别名必填 *)
selectItem  := expr [ [ "AS" ] IDENT ] ;               (* R1 已有 *)
expr        := ... 同 R1，且：
cmpExpr     := addExpr [ compareOp addExpr
                       | [ "NOT" ] "IN" "(" ( query | exprList ) ")" ] ;
primary     := ... | "EXISTS" "(" query ")" | "(" query ")" | aggCall ;
aggCall     := ( "COUNT" | "SUM" | "MIN" | "MAX" | "PRODUCT" ) "(" ( "*" | expr ) ")" ;
```

- 单个 `query`（无 `UNION`）的 `ORDER BY`/`LIMIT` 仍写作 `SELECT … ORDER BY … LIMIT …`（与 R1 相同）；`UNION` 时 `ORDER BY`/`LIMIT` 属于整体，各分支不得自带 `ORDER BY`/`LIMIT`（出现即 `E_PARSE_UNEXPECTED`）。
- `NOT IN` 归一化为 `NOT (x IN (...))`；`NOT EXISTS (query)` 为 `Exists` 节点取反。规则目标位置允许 `EXISTS (query)`、`NOT EXISTS (query)` 与含标量子查询的比较/赋值目标。
- 括号子查询作标量表达式时必须是「1 列」查询（静态检查，§4.5）；作为表达式 primary 时 `(` 后紧跟 `SELECT` 才按子查询解析。
- `COUNT(*)` 中 `*` 仅允许 `COUNT`；`SUM(*)、MIN(*)、MAX(*)、PRODUCT(*)` 报 `E_SEM_ARITY`。

---

## 3. 顶点/节点增量（AST）

- `ViewDecl{name, query, span}`；`SelectCore` 即 `Query` 节点，字段：`distinct, select, from, joins, where, groupBy, having, unions, orderBy, limit, span`。
- 表达式节点：`Call`（聚合调用，`args` 可为 `[Star]`）、`Star`、`ScalarSubquery{query}`、`Exists{query, negated}`、`In{lhs, items|null, query|null, negated}`。
- 所有节点保留 `span(file,line,col)`；静态分析结果写回节点：`sources`、`columns`（`{name,type}`）、`selectAliases`、`isAggregate`。

---

## 4. 静态检查【冻结】

### 4.1 名称与命名空间

- `VIEW` 名进入顶层命名空间（与表/类型/规则/约束/操作/命令/其他视图重名报 `E_SEM_DUPLICATE`）。
- `FROM`/`JOIN` 来源可为：表（静态/存档）、规则关系、视图、派生表。视图列 = 其查询输出列（名称来自首分支输出列名，必须唯一）。
- `SELECT *` 的输出列名为各来源列的列名（**不带表别名前缀**，与显式 `SELECT col` 的默认列名一致）；展开后列名重复报 `E_SEM_DUPLICATE`（多来源同名列的 `SELECT *` 因此被拒绝，需显式列出并取别名）。
- 派生表必须有别名；其列名必须唯一（重复报 `E_SEM_DUPLICATE`）；别名的列解析同表别名（`t.col` / 裸列名，裸名在多来源冲突时报 `E_SEM_UNDEFINED`）。
- 查询可读 表/规则关系/视图；聚合不出现在规则/约束/操作表达式中（视图原子替代，§5.6）。

### 4.2 视图依赖与递归视图

- 建视图依赖图（含规则关系与视图两类节点；规则/约束/操作对视图的引用也计入边；规则体子查询（标量/`EXISTS`/`IN`）引用的视图/规则关系同样计入规则依赖边，其目标含否定时该边按否定边分层）。**规则关系与视图混在同一环内报 `E_SEM_VIEW_RECURSION`**（环判定先于类型推导进行；R2 只允许纯规则环或纯视图环）。
- 视图环内（递归 SCC）的视图必须满足全部：
  1. 顶层必为 `UNION`，且**首分支不引用本 SCC 内任何视图**（基例）；
  2. 整个查询（含全部子查询）不得出现聚合调用、`EXISTS`/`NOT EXISTS`、`NOT IN`、`NOT` 一元、标量子查询引用本 SCC 视图；
  3. 顶层不得有 `ORDER BY`/`LIMIT`（列在最终查询处排序/截断）。
  违反任一条报 `E_SEM_VIEW_RECURSION`（带视图名与行列）。
- 递归视图按最小不动点求值：每轮把各分支结果并入，直至无新行；迭代或求值步数超上限报 `E_EVAL_LIMIT`。
- 非递归视图按依赖拓扑序求值一次并缓存于本次求值上下文；同一视图在规则/操作/查询内共享同一结果。具体地：同层内以「规则 SCC / 视图 SCC」为节点按依赖拓扑序执行（被依赖者在前）——依赖规则关系的视图必在相应规则最小不动点**收敛之后**才求值一次，不得对规则/视图的中间态求值或把中间态结果并入最终结果。
- 视图可被规则原子（按列位置 `V(a, b)`）、操作 `REQUIRES`、查询 `FROM`、`table.read`、`objects.*` 引用；视图只读，写视图报 `E_SEM_UNDEFINED`（不是表）。

### 4.3 聚合与分组

- 聚合仅允许出现在：查询最外层 `SELECT` 列表、`HAVING`、`ORDER BY`；以及这些位置的子表达式内。出现在 `WHERE`、`JOIN ON`、`GROUP BY`、聚合实参内部、规则/约束/操作/REQUIRES/WHERE 绑定/EFFECTS 报 `E_SEM_AGG_POSITION`。
- 类型：`COUNT(*)`/`COUNT(expr)` → `Int`；`SUM`/`PRODUCT`/`MIN`/`MAX` 实参必须为 `Int` 或 `Float`（否则 `E_TYPE_MISMATCH`），结果类型与实参同类型。
- 聚合实参内允许**非相关**标量子查询（逐行求值，每组内为常量）；不论直接作实参（`SUM((SELECT …))`）还是嵌在算式中（`SUM(x + (SELECT …))`）同口径，均合法；引用当前层列的相关子查询按本节末条报 `E_SEM_AGG_GROUP`（A13 统一）。
- 聚合查询判定：本层 `GROUP BY` 存在，或 `SELECT`/`HAVING`/`ORDER BY` 出现聚合调用。
- 分组规则（违反报 `E_SEM_AGG_GROUP`）：
  - 有 `GROUP BY`：`SELECT`/`HAVING`/`ORDER BY` 中任何**不在聚合实参内**的列引用，必须与某个 `GROUP BY` 项**解析到同一来源**（判定按解析后的来源身份：同一 `FROM`/`JOIN` 来源的同一列；`SELECT` 别名与来源列区分，别名引用只能与同为别名的项匹配；同名不同来源不视为同组；字面量/枚举/相同树形的运算与常量保持结构相同判定——即按解析后表达式的结构相等）；常量表达式不要求分组；`GROUP BY` 项本身不得含聚合或子查询。
  - 无 `GROUP BY` 的聚合查询：`SELECT`/`HAVING`/`ORDER BY` 中不得出现任何列引用（聚合实参内除外）；常量子树允许。`SELECT *` 在聚合查询中报 `E_SEM_AGG_GROUP`。
  - `HAVING` 只能用于聚合查询（否则 `E_SEM_AGG_GROUP`）；类型必须为 `Bool`。`HAVING`/`GROUP BY` 不解析 `SELECT` 别名（按来源列解析；引用别名报 `E_SEM_UNDEFINED`）；别名仅在 `ORDER BY` 优先解析（§4.4）。
  - 聚合查询中，相关子查询不得引用当前层列（报 `E_SEM_AGG_GROUP`）；非相关子查询允许。
- `GROUP BY` 项类型不限（`Int/Float/String/Bool/Enum` 按值相等分组）。

### 4.4 ORDER BY / LIMIT / UNION 静态检查

- `LIMIT` 必须与 `ORDER BY` 同在（顶层判定），否则 `E_SEM_LIMIT_ORDER`。
- `ORDER BY` 表达式可为：来源列、`SELECT` 别名（`selectAliases` 优先于来源列）、聚合调用（聚合查询内）、常量；类型不限（String 码点序 / Bool false<true / 数值大小）。
- 非 `UNION`：`ORDER BY` 可引用来源列与输出别名；`UNION`：`ORDER BY` 只能引用输出列名/别名（不得引用分支来源列）。
- `UNION` 各分支：列数必须相同（否则 `E_SEM_ARITY`）；逐列类型必须相同或同为数值（`Int`+`Float` 提升为 `Float`，否则 `E_TYPE_MISMATCH`）；结果列名取首分支。
- 每个分支内部仍各自执行 `SELECT` 结果列名唯一检查（`E_SEM_DUPLICATE`）。

### 4.5 子查询静态检查

- 标量子查询：必须恰 1 个输出列（否则 `E_SEM_SUBQUERY`）；类型为该列类型。
- `IN (子查询)`：子查询必须恰 1 列，且该列与左值类型可比较（`E_TYPE_MISMATCH`）；`IN (expr, ...)`：每个项与左值类型可比较；值列表不得为空（`E_SEM_ARITY`）。
- `EXISTS (子查询)`：结果 `Bool`；子查询输出列数不限。
- 相关子查询：`FROM`/`JOIN` 派生表**不得**引用外层（`E_SEM_SUBQUERY`）；`WHERE`/`SELECT`/`HAVING`/`ON`/标量/`IN`/`EXISTS` 内可引用外层来源列（内层来源遮蔽同名别名；裸列名先内层、再外层，外层多义报 `E_SEM_UNDEFINED`）。
- 子查询不得随机（`E_RANDOM_POSITION`）、不得写入。
- 规则/约束/操作表达式中的子查询必须**非相关**（不得引用规则变量/操作参数），否则 `E_SEM_SUBQUERY`。

### 4.6 纯度

- 查询（含视图、子查询）不得含 `RANDOM`（`E_RANDOM_POSITION`）、不得含写效果/操作调用；这些语法在查询中不存在（`E_PARSE_UNEXPECTED`/`E_SEM_UNDEFINED`）。

---

## 5. 求值语义【冻结】

### 5.1 查询管道

`FROM`（表/规则关系/视图/派生表）→ `JOIN … ON`（内连接）→ `WHERE`（Bool 为真保留）→ 分组/聚合（§5.2）→ `HAVING` → 投影 → 分支内集合去重（`SELECT` 恒为集合语义，`DISTINCT` 显式同义）→ `UNION` 去重合并 → `ORDER BY` → `LIMIT`。

### 5.2 聚合

- 分组键：`GROUP BY` 各项求值结果（值相等按 `compareValues === 0` 的严格相等语义，数值 `1` 与 `1.0` 相等；无 NULL）。
- 无 `GROUP BY` 的聚合查询：整个输入为 1 组（即使 0 行，见 §5.3）。
- 每组的聚合值：`COUNT` → 组内行数（`Int`）；`SUM` → 组内实参之和（空组 0）；`PRODUCT` → 组内实参之积（空组 1）；`MIN`/`MAX` → 组内最小/最大（实参按数值比较）；`Int` 聚合溢出安全整数报 `E_EVAL_OVERFLOW`。
- 组内表达式求值顺序按输入行顺序（无 `ORDER BY` 时输入行按来源稳定顺序），`SUM`/`PRODUCT` 的整数结合与顺序无关（溢出仍按求值顺序即时检测）。
- 投影：非聚合输出表达式以「组内任一行的绑定 + 聚合结果」求值；§4.3 已保证非聚合列均为分组键（同组内值相同）。

### 5.3 空集聚合（`SPEC-QUERY-016` 取 A）

- 含 `GROUP BY` 且输入为空 → 0 行。
- 无 `GROUP BY` 的聚合查询且输入为空 → 恰 1 行：`COUNT=0`、`SUM=0`、`PRODUCT=1`；若该行任一处实际求值到 `MIN`/`MAX` → 报 `E_EVAL_EMPTY_MINMAX`（不返回部分结果）。
- 标量子查询 `(SELECT MIN(x) …)` 在空集上同样报 `E_EVAL_EMPTY_MINMAX`。

### 5.4 集合操作与去重

- 表/视图/规则关系/派生表/`SELECT` 分支/`UNION` 结果均无重复行；行集合相等按逐列值相等。
- `UNION` 输出列类型按 §4.4 提升后，数值按数值相等去重（`1` 与 `1.0` 视为同一行值）。

### 5.5 排序与截断

- `ORDER BY`：逐键按 `compareValues`（String 码点、Bool `false<true`、数值大小）比较，`DESC` 仅反转该键方向；键全相同按**完整结果行升序**（`compareRow`）决胜 → 全序、稳定、跨平台一致。
- 无 `ORDER BY`：实现按完整结果行升序输出（不承诺语义顺序）。
- `LIMIT n` 在排序与去重后截取前 `n` 行（`n >= 0`；`n = 0` 返回 0 行）。

### 5.6 子查询求值

- 相关子查询：外层当前行绑定作为子查询求值的初始绑定；内层来源对同名别名遮蔽外层；每外层行重新求值（逐行求值，`SPEC-QUERY-017`）。
- 标量子查询：结果必须恰 1 行 1 列；0 行或多行均报 `E_EVAL_SUBQUERY`（无 NULL 语义，不得取首行）。聚合子查询在空集上返回 1 行（§5.3）。
- `EXISTS`：结果行数 > 0 为真；`NOT EXISTS` 取反；空集为假。
- `IN`：左值与子查询单列结果（或值列表）中任一项相等为真；空集/空列表为假（空列表静态拒绝）；`NOT IN` 取反（空集 → 真）。
- 求值步数统一计入 `E_EVAL_LIMIT`。

### 5.7 规则/操作/视图统一

- 视图与规则关系共同参与统一依赖求值计划：无混环时按依赖拓扑序求值（规则层最小不动点照旧；递归视图最小不动点）；规则/约束/操作/查询共享同一求值上下文中的视图结果。层内拓扑序以 SCC 为粒度：规则 SCC（迭代到不动点）与视图节点（非递归一次 / 递归 SCC 不动点）按「被依赖者在前」排序执行，详见 §4.2。
- 规则体原子可指向视图（按视图列顺序一元一位匹配）；`REQUIRES` 同。
- 规则/约束/操作表达式（比较、赋值、`WHERE` 绑定、`REQUIRES`、效果表达式）可含**非相关**标量子查询、`EXISTS (query)` 与 `IN (子查询/列表)`；它们按 §5.6 求值，规则目标层的 `EXISTS (query)` / `NOT EXISTS (query)` 作为布尔目标过滤绑定。
- 规则体/约束/`REQUIRES` 不新增「聚合绑定目标」语法；聚合派生通过（a）聚合视图原子或（b）非相关标量聚合子查询表达，空集语义按 §5.3 查询层口径（对 `SPEC-QUERY-016` 该句的修订：原「规则中空集聚合使目标不成立」不再适用独立聚合目标，改为标量子查询按查询层空集口径；`MIN/MAX` 空集报 `E_EVAL_EMPTY_MINMAX`）。

---

## 6. 结构化查询 API 与对象面【冻结】

- `query.run` 成功 `data`：`{ columns:[{name,type}], rows, rowCount, total, truncated, nextCursor, revision, elapsedMs }`；`columns[i].type` 为静态推导类型（`Int/Float/Bool/String/Enum 名`）；`rows` 为当前页；`total` 为结果总行数（即查询经 `ORDER BY`/`LIMIT` 后的结果行数，与 `table.read` 同口径）；`truncated/nextCursor` 沿用 Host 分页（`limit` 默认 100、最大 1000，游标绑定 `(hostId, workspaceId, instanceId, revision)`）；`elapsedMs` 为本次求值耗时（非负整数毫秒，不参与确定性断言）。
- 查询只读：不改 `revision`、不写日志、不消耗 RNG；失败返回统一错误包络（错误码来自 §7 表，`phase:"query"`）。
- 结果行数/求值步数上限：`evalLimit`（默认 200000）超出报 `E_EVAL_LIMIT`；单次查询结果总行数上限 `100000`（超出同样 `E_EVAL_LIMIT`）。
- `objects.list` 增加视图对象（`kind:"view"`，`name`），`objects.describe` 返回视图 `columns`（名称+类型）与 `definition`（视图声明 `AS` 之后的原始查询源码文本）；`table.read` 可读视图（`kind:"view"`）；`query.run` 语法错误带 `file:"<query>"`/行列/`phase:"query"`。
- `src/cli.js query` 透传新能力（无需新子命令）。

---

## 7. 错误码增量【冻结】

| 族 | 新增码 | 触发 |
|---|---|---|
| 语义 | `E_SEM_AGG_POSITION` | 聚合出现在非法位置（§4.3） |
| 语义 | `E_SEM_AGG_GROUP` | 分组规则/HAVING/聚合查询列引用违规（§4.3） |
| 语义 | `E_SEM_SUBQUERY` | 标量子查询列数≠1、派生表引用外层、规则/操作内相关子查询（§4.5） |
| 语义 | `E_SEM_VIEW_RECURSION` | 规则/视图混环；递归视图非单调/含否定/聚合/带 ORDER BY/LIMIT/首分支递归（§4.2） |
| 求值 | `E_EVAL_SUBQUERY` | 标量子查询运行时 0 行或多行（§5.6） |
| 求值 | `E_EVAL_EMPTY_MINMAX` | 空集上 `MIN`/`MAX` 被求值（§5.3） |

沿用 R1 码：`E_SEM_LIMIT_ORDER`、`E_SEM_DUPLICATE`、`E_SEM_UNDEFINED`、`E_SEM_ARITY`、`E_TYPE_MISMATCH`、`E_RANDOM_POSITION`、`E_EVAL_LIMIT`、`E_EVAL_OVERFLOW`、`E_EVAL_TYPE`、`E_PARSE_EXPECTED`、`E_PARSE_UNEXPECTED`。

- 嵌套深度上限（实现护栏，A04/A11）：上限 200，两道口径取严，超出报 `E_PARSE_UNEXPECTED`：
  - (a) 解析期嵌套构造计数：每层括号、一元运算（`NOT`/`-`）、`EXISTS`/`IN`/标量子查询各 +1（200 层括号可解析，201 层拒绝）；
  - (b) 解析后 AST 深度：表达式根（父节点非表达式）计 1，表达式内每嵌入一层运算/调用/一元/子查询 +1，`Query` 节点（嵌套子查询、`FROM` 派生表）每层 +1，结构节点（系统/规则/视图/查询外壳等）不计；该口径与表达式所在上下文类型（查询、规则、约束、操作、视图）无关，但边界取决于表达式在该上下文的 AST 层级（澄清，C02）：括号类解析期计数各上下文一致（200 层括号可解析、201 层拒绝）；平铺 `a + a + …` 链置于 `SELECT` 项或规则 RHS 时为 200 项可解析、201 项拒绝，置于查询 `WHERE` 条件内（条件整体是一个表达式根，比较占 1 层，带括号与否相同）时为 199 项可解析、200 项拒绝；NOT 链因 AST 深度含运算与叶子，约 198 层即达上限。
  - 若仍因实现栈限制溢出（解析或求值阶段），统一归为 `E_EVAL_LIMIT`，不得回落为 `E_INTERNAL`。
- `workspace.validate` 与 `workspace.open` 同口径透传 `evalLimit`（A05）。

---

## 8. Workbench 查询组件原型（R2-8，非生产）

- 位置：`prototypes/workbench-query/`（**不进 `workbench/`、不进 `src/`**）。
- 形态：静态页面（结果网格、分页/截断按钮、列名+类型、耗时、错误条）+ 本地 HTTP 桥（`server.js` 仅 `require('../../src/host/api')`，提供 `POST /api/query.run` 等透传）+ 启动说明 `README.md`。
- 禁止：原型内不得出现 CHALK 词法/语法/求值/模型代码；不得读写 `.chalk`/`.chalkc`/存档；只经 Host API。
- E2E 骨架：`prototypes/workbench-query/e2e.js` 起临时端口 → 调桥 `query.run`（含分页/错误路径）→ 断言网格数据形状；静态扫描原型源码不含解析/求值。

---

## 9. 规范示例（逐字测试块，R2-7）

> 以下块由 `tests/conformance/spec-examples.js` 从本文件**逐字**提取并执行：`chalk-model` 装载为内联模型，`chalk-example` 经 Host `query.run` 执行并比对 `expect`（`rows`：成功且输出形状合法，块带 `rows=<紧凑 JSON>` 时按序逐行深等；`error:码`：失败且 `code` 相符、`phase:"query"`；`unavailable` 不适用于查询）。

```chalk-model id=r2shop
TYPE Gold
TABLE Item { id Int PRIMARY KEY name String kind String price Int }
TABLE Tag { item_id Int tag String PRIMARY KEY }
SAVE TABLE Player { id Int PRIMARY KEY gold Int }
SAVE TABLE Bag { player_id Int item_id Int qty Int KEY(player_id, item_id) }
RULE Owned(p, i, q) { Bag(p, i, q) }
RULE Affordable(p, i) { Player(p, g), Item(i, n, k, pr), g >= pr }
VIEW Rich AS SELECT p.id AS player, p.gold AS gold FROM Player AS p WHERE p.gold >= 20
VIEW Expensive AS SELECT i.id AS item, i.price AS price FROM Item AS i WHERE i.price >= 15
VIEW BigSpend AS SELECT i.kind AS kind, SUM(b.qty * i.price) AS amount FROM Bag AS b JOIN Item AS i ON b.item_id = i.id GROUP BY i.kind HAVING SUM(b.qty * i.price) >= 10
CONTENT PACK "r2shop" VERSION 1;
Item: (1, "Sword", "weapon", 20), (2, "Potion", "consumable", 5), (3, "Shield", "armor", 15), (4, "Herb", "consumable", 3);
Tag: (1, "metal"), (1, "sharp"), (2, "liquid");
Player: (1, 30), (2, 8);
Bag: (1, 1, 1), (1, 2, 2), (2, 2, 1);
```

```chalk-example id=EX-GROUP-1 model=r2shop expect=rows rows=[["armor",1,15],["consumable",2,8],["weapon",1,20]]
SELECT i.kind AS kind, COUNT(*) AS n, SUM(i.price) AS total_price FROM Item AS i GROUP BY i.kind ORDER BY kind ASC
```

```chalk-example id=EX-HAVING-1 model=r2shop expect=rows rows=[["consumable",2]]
SELECT kind, COUNT(*) AS n FROM Item GROUP BY kind HAVING COUNT(*) >= 2 ORDER BY kind ASC
```

```chalk-example id=EX-UNION-1 model=r2shop expect=rows rows=[[1],[2],[3]]
SELECT id AS x FROM Item WHERE price >= 15 UNION SELECT item_id AS x FROM Bag ORDER BY x ASC
```

```chalk-example id=EX-SUB-FROM-1 model=r2shop expect=rows rows=[["consumable",2]]
SELECT t.kind AS kind, t.cnt AS cnt FROM (SELECT kind, COUNT(*) AS cnt FROM Item GROUP BY kind) AS t WHERE t.cnt >= 2 ORDER BY kind ASC
```

```chalk-example id=EX-EXISTS-1 model=r2shop expect=rows rows=[[1],[2]]
SELECT p.id AS pid FROM Player AS p WHERE EXISTS (SELECT b.item_id FROM Bag AS b WHERE b.player_id = p.id) ORDER BY pid ASC
```

```chalk-example id=EX-IN-1 model=r2shop expect=rows rows=[[1],[2]]
SELECT i.id AS iid FROM Item AS i WHERE i.id IN (SELECT b.item_id FROM Bag AS b WHERE b.player_id = 1) ORDER BY iid ASC
```

```chalk-example id=EX-SCALAR-1 model=r2shop expect=rows rows=[[1,2],[2,1]]
SELECT p.id AS pid, (SELECT COUNT(*) FROM Bag AS b WHERE b.player_id = p.id) AS items FROM Player AS p ORDER BY pid ASC
```

```chalk-example id=EX-VIEW-1 model=r2shop expect=rows rows=[[1,30]]
SELECT player, gold FROM Rich ORDER BY gold DESC
```

```chalk-example id=EX-VIEW-AGG-1 model=r2shop expect=rows rows=[["consumable",15],["weapon",20]]
SELECT kind, amount FROM BigSpend ORDER BY kind ASC
```

```chalk-example id=EX-EMPTY-AGG-1 model=r2shop expect=rows rows=[[0,0,1]]
SELECT COUNT(*) AS n, SUM(i.price) AS s, PRODUCT(i.price) AS p FROM Item AS i WHERE i.price > 100
```

```chalk-example id=EX-EMPTY-MINMAX-1 model=r2shop expect=error:E_EVAL_EMPTY_MINMAX
SELECT MIN(i.price) AS m FROM Item AS i WHERE i.price > 100
```

```chalk-example id=EX-LIMIT-ERR-1 model=r2shop expect=error:E_SEM_LIMIT_ORDER
SELECT i.id AS iid FROM Item AS i LIMIT 2
```

```chalk-example id=EX-AGG-GROUP-ERR-1 model=r2shop expect=error:E_SEM_AGG_GROUP
SELECT i.kind AS kind, i.name AS nm FROM Item AS i GROUP BY i.kind
```

```chalk-example id=EX-SCALAR-MULTI-1 model=r2shop expect=error:E_EVAL_SUBQUERY
SELECT p.id AS pid, (SELECT i.price FROM Item AS i) AS x FROM Player AS p
```

```chalk-example id=EX-RANDOM-ERR-1 model=r2shop expect=error:E_RANDOM_POSITION
SELECT RANDOM(1, 6) AS r FROM Item AS i
```

```chalk-example id=EX-UNION-ARITY-ERR-1 model=r2shop expect=error:E_SEM_ARITY
SELECT id FROM Item UNION SELECT player_id, item_id FROM Bag
```

```chalk-example id=EX-FROM-SUBQ-ERR-1 model=r2shop expect=error:E_SEM_SUBQUERY
SELECT t.x AS x FROM Player AS p JOIN (SELECT b.item_id AS x FROM Bag AS b WHERE b.player_id = p.id) AS t ON t.x = p.id
```
