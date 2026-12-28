# R2 关闭前独立复核报告（CLOSURE REVIEW）

> 日期：2026-12-27
> 复核者：独立审查子代理（妙手 / CatPaw），非 R2 实现方
> 范围：R2 冻结子集（`docs/spec/CHALK-R2-SUBSET.md`，口令 `v0.1-draft9`）关闭前的独立复核
> 环境：Node.js v24.18.0；工作目录 `E:\秘契资料\研究课题\[引擎]DRPG`；零第三方依赖；CommonJS
> 只读声明：本次复核**未修改** `src/`、`tests/`、`prototypes/`、`docs/spec/`、`docs/archive/phase-reports/R2*.md` 等任何既有文件；仓库内仅新增本文件。所有对抗性探针脚本写在系统临时目录（`%TEMP%\r2-closure-review\`）并在复核完成后删除。
> 声明：**本复核为内部独立子代理，不是项目方签字**；是否关闭 R2 并进入 R3 仍由项目方决定。

---

## 1. 结论

**通过。** R2 可以在内部口径下关闭并进入 R3。

- 5 条必跑命令全部真实执行、全部通过，`R2.md` §6 与 `R2-REWORK.md` §1 声称的 8 个数字（54、17、94、29、140、20、52、27）与本次实跑逐项一致，无一处夸大。
- 首轮审查 A01–A10 与复审 A11–A14 的处置点，经独立读码 + 独立探针复现，**行为均成立**；未发现 A01–A16 之外的新增功能缺陷，也未发现回归。
- 发现 2 项 **低** 严重度的**措辞/文档**问题（C01、C02），均不影响实现正确性与用例结论，不构成关闭阻断；**无 阻断 / 高 / 中 级别问题，无功能性缺陷**。

---

## 2. 实跑命令与真实输出

以下均为本次复核真实执行结果（`Set-Location -LiteralPath 'E:\秘契资料\研究课题\[引擎]DRPG'` 后在仓库根执行）。

### 2.1 `node tests/run.js`（R1 冻结语义回归）

```text
ok 53 - shape: no compiler/IR/bytecode/artifacts directories or compiler.js under src
ok 54 - cli: spawn validate / run --json / query / replay
SUMMARY total=54 passed=54 failed=0 skipped=0
```

### 2.2 `node tests/conformance/run.js`（R2 一致性）

```text
[spec-examples] total=17 passed=17 failed=0
[coverage] SELECT DISTINCT: pos=2 neg=1
[coverage] FROM: pos=3 neg=2
[coverage] JOIN ON: pos=2 neg=2
[coverage] WHERE: pos=2 neg=1
[coverage] GROUP BY: pos=3 neg=6
[coverage] HAVING: pos=2 neg=3
[coverage] ORDER BY: pos=4 neg=1
[coverage] LIMIT: pos=3 neg=1
[coverage] UNION: pos=3 neg=3
[coverage] 聚合: pos=5 neg=7
[coverage] IN/EXISTS/标量子查询: pos=7 neg=7
[coverage] 视图: pos=7 neg=4
[coverage] 递归视图: pos=4 neg=9
[matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0
[api] total=29 passed=29 failed=0
CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0
```

### 2.3 `node prototypes/workbench-query/e2e.js`（原型 E2E）

```text
PASS boundary.server-requires 只允许内置模块与 Host API
PASS boundary.no-external-urls 前端无 CDN/外链
共 20 项：通过 20，失败 0
```

### 2.4 `node scripts/verify/verify-r1.mjs`

```text
  ok 51: R1 报告存在
  ok 52: R1 冻结子集存在
R1 SELF-CHECK: 52 passed, 0 failed
```

### 2.5 `node scripts/verify/verify-r2.mjs`（27 项完整输出，用于核对 C01）

```text
R2 self-check
  ok 1: R1 回归 tests/run.js 全绿（0 failed / 0 skipped） [SUMMARY total=54 passed=54 failed=0 skipped=0]
  ok 2: R2 一致性 tests/conformance/run.js 全过且覆盖率无缺 [CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0]
  ok 3: 规范示例逐字执行 ≥15 条且 0 失败 [[spec-examples] total=17 passed=17 failed=0]
  ok 4: 特性矩阵 13 项 Must 全过、0 覆盖率缺口 [[matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0]
  ok 5: 查询 API 契约用例全过 [[api] total=29 passed=29 failed=0]
  ok 6: 原型 E2E 全过（20 项，0 失败） [共 20 项：通过 20，失败 0]
  ok 7: src 下无 Compiler/IR/字节码/产物目录或 compiler.js [[]]
  ok 8: src 源码不含 compiler/bytecode/artifact 实现引用 [[]]
  ok 9: src 顶层仅 core/sema/interp/runtime/persist/host + cli.js
  ok 10: 无生产 workbench/ 与 src/mcp/
  ok 11: 无 package.json / node_modules（零第三方依赖）
  ok 12: 原型源码不 require core/sema/interp/runtime/persist，也不含解析/求值符号 [[]]
  ok 13: 原型 server.js 仅 require Host API 与 Node 内置模块 [["../../src/host/api","fs","http","path","url"]]
  ok 14: 原型前端 app.js/index.html 不直接读写文件（仅经 Host API 传路径） [[]]
  ok 15: src/cli.js 仅 require ./host/api [["./host/api"]]
  ok 16: CHALK-R2-SUBSET.md 标注 v0.1-draft9
  ok 17: CHALK-SPEC-v0.1-draft.md 头部为 v0.1-draft9 且版本史含该行
  ok 18: E_SEM_AGG_POSITION 在规范 §7 与实现中均出现
  ok 19: E_SEM_AGG_GROUP 在规范 §7 与实现中均出现
  ok 20: E_SEM_SUBQUERY 在规范 §7 与实现中均出现
  ok 21: E_SEM_VIEW_RECURSION 在规范 §7 与实现中均出现
  ok 22: E_EVAL_SUBQUERY 在规范 §7 与实现中均出现
  ok 23: E_EVAL_EMPTY_MINMAX 在规范 §7 与实现中均出现
  ok 24: R2 规范示例块数 ≥ 17
  ok 25: R2.md 存在且特性矩阵已回填
  ok 26: API_VERSION 保持 0.9-r1（仅增字段） [0.9-r1]
  ok 27: Host 方法数保持 13（未新增方法） [13]
R2 SELF-CHECK: 27 passed, 0 failed
```

---

## 3. 数字逐项对照表

| # | 数字 | 含义（来源） | 报告/规范声称 | 本次实跑 | 对照结论 |
|---|---|---|---|---|---|
| 1 | 54 | `tests/run.js` 用例数（`R2.md` §6、`R2-REWORK.md` §1） | `total=54 passed=54 failed=0 skipped=0` | `SUMMARY total=54 passed=54 failed=0 skipped=0` | 一致 |
| 2 | 17 | 规范示例逐字执行条数（`R2.md` §5/§6） | `[spec-examples] total=17 passed=17 failed=0` | `[spec-examples] total=17 passed=17 failed=0` | 一致 |
| 3 | 94 | 特性矩阵用例数（`R2.md` §5/§6） | `[matrix] total=94 passed=94 features=13 coverageFailures=0` | `[matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0`；独立按 `id: 'M-...'` 计数亦为 94 | 一致 |
| 4 | 29 | 查询 API 契约用例数（`R2.md` §6、`R2-REWORK.md` §1） | `[api] total=29 passed=29 failed=0` | `[api] total=29 passed=29 failed=0`；独立按 `check('API-...')` 调用计数亦为 29 | 一致 |
| 5 | 140 | 一致性总用例数（= 17 + 94 + 29） | `CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0` | `CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0` | 一致（17+94+29=140 自洽） |
| 6 | 20 | 原型 E2E 项数（`R2.md` §6） | `共 20 项：通过 20，失败 0` | `共 20 项：通过 20，失败 0` | 一致 |
| 7 | 52 | `verify-r1.mjs` 检查项数 | `R1 SELF-CHECK: 52 passed, 0 failed` | `R1 SELF-CHECK: 52 passed, 0 failed` | 一致 |
| 8 | 27 | `verify-r2.mjs` 检查项数 | `R2 SELF-CHECK: 27 passed, 0 failed` | 输出恰好 27 行 `ok N`，`R2 SELF-CHECK: 27 passed, 0 failed` | 一致 |
| 9 | 47 / 47 | 特性矩阵正例 / 负例数（`R2.md` §5 补充段） | 正例 47、负例 47 | 逐特性 `[coverage]` 求和：pos = 2+3+2+2+3+2+4+3+3+5+7+7+4 = **47**；neg = 1+2+2+1+6+3+1+1+3+7+7+4+9 = **47** | 一致 |
| 10 | 13 | Must 特性条数 | `features=13`，13 项全覆盖 | `features=13 coverageFailures=0`；`R2.md` 特性矩阵表 13 行 | 一致 |

结论：`R2.md` §6 与 `R2-REWORK.md` §1 的 8 个报告数字**无一处与实跑输出不符**。

---

## 4. 对抗验证清单

方式：先读 `src/core/parser.js`、`src/sema/analyzer.js`、`src/interp/eval.js`、`src/runtime/runtime.js`、`src/host/api.js` 对应实现，再在系统临时目录写探针脚本（`createHost({ rootDir: <临时目录> })`，不触碰仓库内任何 fixture），对行为做独立复现。

探针汇总（便于核对下文条目归属）：

| 探针 | 面 | 形式 | 结果 |
|---|---|---|---|
| probe1 | A01/A02/A03/A05/A13 + UNION/ORDER BY/分页/递归视图/视图装载约束 | 断言 | `total=88 passed=88 failed=0` |
| probe2 | 嵌套深度边界（查询/规则/约束/操作/视图/派生表/标量子查询/超大嵌套） | 断言 | `total=43 passed=43 failed=0` |
| probe3 | 深度边界逐上下文对照表 | 观察输出 | 见 A04/A11 条目 |
| probe4 | 视图生命周期/写入后刷新/互递归视图/ORDER BY 细节/`evalLimit`/300 行分页 | 断言 | `total=22 passed=22 failed=0` |
| probe5 | 错误包络 `phase`/`diagnostics.file`/各类错误码 | 观察输出 | 见 §4.7 |
| probe6/7 | `table.read` 过滤形状、CLI `query`/`query --limit`/错误路径/`validate --json` | 观察输出 | 见 §4.7 |
| probe8 | 相关子查询/UNION ORDER BY/GROUP BY 细节等自由探索 | 观察输出 | 见「自由探索项」表 |
| probe9 | 分页游标绑定与失效 | 观察输出 | 见「自由探索项」表（分页游标语义行） |
| probe10 | 平铺 `+` 链在 SELECT 项 / WHERE 比较 / 规则 RHS 的边界 | 观察输出 | 见 C02 |

### A01 — 规则不动点中间态不进入视图；非递归视图不被并入旧结果

实现读码：`analyzer.js::sccDependencyOrder`（迭代 Kosaraju，返回依赖在前的 SCC）+ `buildEvalPlan()`；`eval.js::runRuleFixpoint()` 对规则 SCC 迭至最小不动点，`runViewNode()` 对非递归视图**覆盖赋值**（`views[name] = evalQueryAst(...).rows`），对递归视图 SCC 取并集至不再增长后 `sort(compareRow)`；`runtime.query()` 每次调用都重跑 `evaluateRules(ctx)`（无陈旧视图缓存）。

| 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|
| 传递闭包 `RULE P` 三规则（基/传递/自环），视图 `V` = `SELECT … FROM P`；同一模型写**两种声明顺序**（declA：视图声明在规则前；declB：视图全部前置并逆序） | `A01-closure-declA`：直接查询 55 行 / 视图 `V` 55 行 / JS 参照 55 行，`视图==参照:true`；`A01-closure-declB` 同样 55/55/55 且 `true`；`A01-decl-order-independent`：`SumA=[[450]] SumB=[[450]] rowsEqual=true` | 符合 §4.2（依赖规则关系的视图在不动点收敛后一次求值，无中间态、与声明顺序无关） |
| 聚合视图 `SUM`/`COUNT` 读规则关系；**连续两次** `query.run` | `A01-aggview-declA/B`：`SUM 直接=[[450]] 视图=[[450]] 再次=[[450]] 参照=450`；`A01-cntview-declA/B`: `COUNT 视图=[[55]] 参照=55`；`A01-stability-declA/B`：两次调用一致 `true` | 符合（非递归视图每次调用重算并覆盖，不累积旧结果；两次调用结果一致） |
| 截断型视图 `TopA`（`ORDER BY … LIMIT 1`）与 `FirstRow`（`LIMIT 1`）读规则关系 | `A01-truncview-declA/B`：`TopA=[[10]] 参照=[[10]]`；`A01-truncview2-declA/B`：`FirstRow=[[1,12]] 参照=[[1,12]]` | 符合（截断视图在收敛后的闭包上求值，与直接查询一致） |
| 规则原子读**视图**（规则→视图链）与规则读**聚合视图** | `A01-rule-reads-view-declA/B`：`规则 Q 读视图 PC=[[1],[2],[3]] 参照=[[1],[2],[3]]`；`A01-rule-reads-aggview-declA/B`：`[[450]]` | 符合（拓扑序中视图先于引用它的规则层求值） |
| 写操作后视图是否刷新：`VIEW Gold`/`VIEW RichV` 读 SAVE 表，`command.execute` 改表后再查 | `VIEW-initial :: Gold=[[1,10],[2,30]] RichV=[[2]]` → `CMD-exec :: revision=1` → `VIEW-refresh-after-write :: Gold=[[1,35],[2,30]] RichV=[[1],[2]]`；`VIEW-stable-across-calls :: 两次一致:true`；`VIEW-join-rule-view :: RichGold=[[1,35],[2,30]]`；`RULE-atom-reads-view :: ItemSome=[[1],[2]]` | 符合（视图随工作区状态重算；规则读视图同样有效） |

### A02 — 聚合查询 `WHERE`/`JOIN ON` 等处的相关子查询 → `E_SEM_AGG_GROUP`

| 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|
| 聚合查询（`GROUP BY i.kind` 或全表聚合）中，`WHERE` 内相关子查询引用当前层列 | `A02-agg-where-correlated :: err code=E_SEM_AGG_GROUP phase=query msg=聚合查询中不得含引用当前层列的相关子查询` | 符合 §4.3 / §7 |
| 同上，但相关子查询写在 `JOIN … ON` | `A02-agg-joinon-correlated :: E_SEM_AGG_GROUP phase=query` | 符合 |
| 同上，写在 `HAVING` | `A02-agg-having-correlated :: E_SEM_AGG_GROUP phase=query` | 符合 |
| 同上，写在 `SELECT` 项 | `A02-agg-select-correlated :: E_SEM_AGG_GROUP phase=query` | 符合 |
| 同上，写在 `ORDER BY` | `A02-agg-orderby-correlated :: E_SEM_AGG_GROUP phase=query` | 符合 |
| 对照正例：**非聚合**查询的 `WHERE` 相关标量子查询；**聚合**查询 `WHERE` 内的**非相关**子查询 | `A02-nonagg-correlated-ok :: ok rows=[[1],[2]] total=2`；`A02-agg-where-uncorrelated-ok :: ok rows=[[3]] total=1` | 符合（只拒相关，不误伤非相关/非聚合） |

实现读码补充：`analyzer.js::analyzeCore` 末尾用 `level.subqueries` 与 `sub.__refLevels.has(level.id)` 判定相关，覆盖 SELECT/WHERE/JOIN ON/HAVING/ORDER BY/聚合实参全部位置，而非只拦 WHERE。

### A03 — `VIEW … SELECT *` 列名不带别名前缀；多来源同名列 → `E_SEM_DUPLICATE`

用例：`TABLE Item { id, name, kind, price }`，`VIEW ItemAll AS SELECT * FROM Item AS i`。

| 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|
| `objects.describe` 查 `ItemAll` | `columns=[{"name":"id","type":"Int"},{"name":"name","type":"String"},{"name":"kind","type":"String"},{"name":"price","type":"Int"}]`，`definition="SELECT * FROM Item AS i"` | 符合 §4.1（列名为来源列名，无 `i.` 前缀） |
| `table.read` 读该视图 | `columns` 同上，`kind=view`，`rows=4` | 符合 |
| `query.run`：`SELECT * FROM ItemAll AS a ORDER BY a.id ASC`（视图上的 `*`） | `columns` 同上；`rows=[[1,"Sword","weapon",20],[2,"Potion","consumable",5],[3,"Shield","armor",15],[4,"Herb","consumable",3]]` | 符合 |
| 用列名按名取值 `SELECT a.id AS id, a.name AS nm FROM ItemAll AS a ORDER BY id ASC` | `ok rows=[[1,"Sword"],[2,"Potion"],[3,"Shield"],[4,"Herb"]] cols=[id:Int, nm:String] total=4` | 符合 |
| 多来源同名：`SELECT * FROM A AS a JOIN B AS b ON a.x = b.x`（A、B 均有列 `x`） | `A03-star-dup-columns :: err E_SEM_DUPLICATE phase=query msg=查询结果列名重复: x` | 符合（展开后重名报 `E_SEM_DUPLICATE`） |
| 派生表与表同名：`SELECT * FROM (SELECT a.x AS x FROM A AS a) AS d JOIN B AS b ON d.x = b.x` | `A03-star-dup-derived :: err E_SEM_DUPLICATE phase=query` | 符合 |
| 视图套视图：`SELECT * FROM Rich AS r ORDER BY r.id ASC`（`Rich` 列为 `id, price`） | `ok rows=[[1,20],[3,15]] cols=[id:Int, price:Int] total=2` | 符合 |

另：`objects.list` + `kinds:['view']` 返回 `views=["ItemAll","Rich"]`（`OBJECTS-list-views`），视图被正确识别为独立对象种类。

### A04 / A11 — 嵌套深度边界（200/201）与「绝不回落 `E_INTERNAL`」

实现读码：`parser.js` 中 `MAX_NESTING = 200`；解析期计数 `enterNesting()` 只对「括号 / 一元 `NOT`、`-` / `EXISTS` / `IN` 子查询 / 标量子查询」各 +1；后置 `checkNesting(sys)` 迭代（非递归）遍历 AST，`EXPR_KINDS = {Binary, Unary, Call, In, Exists, ScalarSubquery, Column, Lit, EnumLit, Var, Star}` 的节点 `nd = inExpr ? d+1 : 1`，`Query` 节点 `nd = d+1`，`Compare`/结构节点不计；`api.js::_err` 把 `RangeError`（调用栈溢出）映射为 `E_EVAL_LIMIT`（"求值嵌套深度超过实现上限"）。

| 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|
| 查询 `WHERE ((((i.id = 1))))` 括号 200 / 201 / 202 / 1000 / 20000 / 100000 / 300000 层 | 200 → `ok rows=[[1]]`；201/202/1000/20000 → `E_PARSE_UNEXPECTED phase=query msg=语法嵌套深度超过上限 200`；100000、300000 → 同为 `E_PARSE_UNEXPECTED`（无 `E_INTERNAL`，进程不崩） | 符合 §7（200 可解析、201 拒绝；超深归解析码） |
| 规则 RHS `p = ((((p))))` 199/200/201 层（`workspace.validate`） | `rule RHS 199→ok、200→ok、201→E_PARSE_UNEXPECTED phase=load`（`API-ERR-5` 另行覆盖 200/201 查询与规则双面） | 符合（查询与规则同边界） |
| `CONSTRAINT` 目标、`OPERATION WHERE` 绑定、`OPERATION EFFECTS add`、`VIEW WHERE` 内括号 1/199/200/201 | CONSTRAINT：200 → 装载通过（另有内容不变量检查 `E_CONTENT_INVARIANT`，非解析码）、201 → `E_PARSE_UNEXPECTED`；OPERATION WHERE：200 → ok、201 → `E_PARSE_UNEXPECTED`；OPERATION EFFECTS：200 → 解析通过（语义报 `E_WRITE_STATIC`，非解析码）、201 → `E_PARSE_UNEXPECTED`；VIEW WHERE：200 → ok、201 → `E_PARSE_UNEXPECTED` | 符合（各上下文解析边界一致，均为 200/201） |
| 一元 `NOT` 链 50/190/196/197/198/199/200/2000 | 50–198 → ok；199 → `E_PARSE_UNEXPECTED 语法嵌套深度超过上限 200`；2000 → 同码 | 符合规范 §7 的说明（NOT 链因 AST 深度含运算与叶子，约 198 层即达上限） |
| 嵌套派生表 10/100/190/197/198/199/200/300/1000/3000 层 | ≤199 → `ok rows=[[1],[3]]`；≥200 → `E_PARSE_UNEXPECTED` | 符合（`Query` 节点每层 +1，实现与规范一致） |
| 嵌套标量子查询 5/50/98/99/100/101/500 | 5 → ok；50 → `E_EVAL_LIMIT 求值步数超过上限 200000`；98+ → `E_PARSE_UNEXPECTED` | 符合（深度先于步数上限拦截；均为规范内错误码，无 `E_INTERNAL`） |
| 巨型括号串 100000 / 300000 层 | 均 `E_PARSE_UNEXPECTED phase=query`，未出现 `E_INTERNAL`、未出现栈溢出裸崩 | 符合 §7 与「`E_INTERNAL` 不得作为用户输入回落」 |
| 平铺 `+` 链：SELECT 项 199/200/201；WHERE 比较内 199/200/201；规则 RHS 200/201 | SELECT 项：200 ok / 201 `E_PARSE_UNEXPECTED`；规则 RHS：200 ok / 201 `E_PARSE_UNEXPECTED`；WHERE 比较内（带/不带括号同）：199 ok / 200 `E_PARSE_UNEXPECTED` | 实现符合规范口径 (b) 的规则（比较在查询里是 `Binary` 表达式节点，占一层）；规范 §7 的示例措辞不精确 → 见 **C02** |

### A05 — `workspace.validate` 透传 `evalLimit`

实现读码：`api.js::workspace.validate` 将 `input.evalLimit` 传入 `new Runtime({...})`，与 `workspace.open` 路径一致。

| 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|
| 递归规则 + 递归视图模型，`workspace.validate` 传 `evalLimit: 300` | `A05-validate-evalLimit :: err code=E_EVAL_LIMIT phase=load msg=求值步数超过上限 300` | 符合 §7（`validate` 透传 `evalLimit` 并在装载期求值） |
| 同一模型改用 `workspace.open`，同样 `evalLimit: 300` | `A05-open-same-limit :: err code=E_EVAL_LIMIT phase=load msg=求值步数超过上限 300` | 符合（两条路径同口径） |
| `evalLimit` 取 1 / 300 / 5000 | `limit=1 → E_EVAL_LIMIT/求值步数超过上限 1；limit=5000 → E_EVAL_LIMIT/求值步数超过上限 5000`（阈值被真实回显，非写死文案） | 符合 |
| `query.run` 传 `evalLimit: 2` 的极小查询 | `LIM-query-evalLimit :: code=E_EVAL_LIMIT phase=query msg=求值步数超过上限 2`；默认上限下同查询 `ok rows=[[1],[2]] total=2` | 符合 §6 |

### A13 — 聚合实参内非相关标量子查询允许；相关 → `E_SEM_AGG_GROUP`；嵌套聚合/位置错 → `E_SEM_AGG_POSITION`

| 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|
| `SELECT SUM((SELECT MAX(i2.price) FROM Item AS i2)) AS s FROM Item AS i` | `A13-agg-arg-scalar-subq :: ok rows=[[80]] total=1`（4 行各累加 20） | 符合 §4.3 / A13 口径 |
| `SELECT SUM(i.price + (SELECT MAX(i2.price) FROM Item AS i2)) AS s FROM Item AS i` | `A13-agg-arg-expr-subq :: ok rows=[[123]] total=1`（Σprice 43 + 4×20） | 符合（`SUM((SELECT …))` 与 `SUM(x + (SELECT …))` 同口径） |
| `SELECT COUNT((SELECT MAX(i2.price) FROM Item AS i2)) AS n FROM Item AS i` | `A13-agg-arg-subq-count :: ok rows=[[4]] total=1` | 符合 |
| `SELECT MIN((SELECT MIN(i2.price) FROM Item AS i2)) AS m, MAX((SELECT MAX(i2.price) FROM Item AS i2)) AS x, PRODUCT((SELECT MAX(i3.price) FROM Item AS i3)) AS p FROM Item AS i` | `A13-agg-arg-subq-minmaxprod :: ok rows=[[3,20,160000]] total=1`（`MIN`=3、`MAX`=20、`PRODUCT`=20⁴） | 符合（五个聚合的实参位置口径一致） |
| 聚合实参内**相关**标量子查询（引用当前层列） | `A13-agg-arg-correlated :: err E_SEM_AGG_GROUP phase=query` | 符合（相关仍拒） |
| 嵌套聚合 `SUM(COUNT(*))`、`WHERE` 中聚合、`GROUP BY` 中聚合 | `A13-nested-agg` / `A13-agg-in-where` / `A13-agg-in-groupby` 均 `E_SEM_AGG_POSITION phase=query msg=聚合 COUNT 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套` | 符合 §4.3 / §7 |
| `SUM(*)` | `A13-sum-star :: err E_SEM_ARITY phase=query msg=只有 COUNT 允许 * 参数` | 符合 |

### 自由探索项（规范未逐条列用例的语义面）

| 检查点 | 用例输入摘要 | 观察到真实输出 | 是否符合规范 |
|---|---|---|---|
| UNION 类型提升 | `SELECT 1 AS x FROM Item UNION SELECT 2.5 AS x FROM Item ORDER BY x ASC` | `UNION-promote-type :: type=Float rows=[[1],[2.5]]` | 符合 §4.4（Int 与 Float 混合提升为 Float） |
| UNION 数值去重 | `SELECT i.id AS x FROM Item AS i UNION SELECT 1.0 AS x FROM Item ORDER BY x ASC` | `UNION-dedup-numeric :: ok rows=[[1],[2],[3],[4]] cols=[x:Float] total=4`（`1` 与 `1.0` 去重） | 符合（集合语义 + 提升后按数值相等去重） |
| UNION 同型 | `SELECT i.id AS x FROM Item AS i UNION SELECT i.price AS x FROM Item AS i ORDER BY x ASC` | `UNION-int-only :: type=Int rows=[[1],[2],[3],[4],[5],[15],[20]]` | 符合（不无条件提升） |
| UNION 列数不等 | 2 列 ∪ 1 列 | 本次探针**未单独构造**（该负例由矩阵用例 `M-UNION-N1` 覆盖，`[matrix] 94/94` 通过）；不计入本次独立实测证据 | 仅记录，不作本次独立结论 |
| UNION 类型不当 | String ∪ Int | `UNION-type-mismatch :: E_TYPE_MISMATCH msg=UNION 第 1 列类型不一致: String / Int` | 符合 §7 |
| UNION 分支自带 ORDER BY | `SELECT id AS x FROM Item ORDER BY x ASC UNION SELECT player_id AS x FROM Bag` | `UNION-branch-orderby :: E_PARSE_UNEXPECTED msg=查询末尾有多余内容 'UNION'` | 符合 §2/§4.4（排序只能是整体末尾的 `ORDER BY`） |
| UNION 出现在派生表 | `SELECT x FROM (… UNION …) AS t` | `UNION-derived-table :: ok rows=[[1],[2.5]] type=Float` | 符合 |
| UNION 整体 ORDER BY 作用域 | `SELECT i.id AS a FROM Item UNION SELECT b.item_id AS bb FROM Bag ORDER BY bb ASC` / `ORDER BY a ASC`（首分支输出列名）/ `ORDER BY 1 DESC` / `ORDER BY a + 1 ASC` | 非首分支列名 → `E_SEM_UNDEFINED 未知列: bb`；首分支输出列名 → `ok [[1],[2],[3]]`；常量键 → `ok [[1],[2],[3]]`；表达式 → `ok [[1],[2],[3]]` | 符合（整体 ORDER BY 只能引用输出列名/常量/表达式，不能引用分支内部列） |
| UNION 分支含聚合 | `SELECT i.kind AS k, COUNT(*) AS n FROM Item AS i GROUP BY i.kind UNION SELECT i.kind AS k, 0 AS n FROM Item AS i WHERE i.price > 100 ORDER BY k ASC` | `UNION 分支聚合 → ok [["armor",1],["consumable",1],["weapon",1]]` | 符合 |
| ORDER BY 别名优先于来源列 | `SELECT i.kind AS price, i.id AS id FROM Item AS i ORDER BY price ASC, id ASC` | `ORDER-alias-priority :: rows=[["armor",3],["consumable",2],["consumable",4],["weapon",1]] cols=[price:String, id:Int]`（按别名 `price` = `kind` 字符串排序，而非来源数值列 `i.price`） | 符合 §4.4（别名优先） |
| ORDER BY 中的常量键 | `SELECT i.id AS id FROM Item AS i ORDER BY 1 DESC`；`SELECT i.id AS id, i.price AS price FROM Item AS i ORDER BY 2 DESC` | `ORDER-const-key :: rows=[[1],[2],[3],[4]]`；`ORDER-const-key2 :: rows=[[1,20],[2,5],[3,15],[4,3]]`（两例均按完整行升序决胜，`DESC` 不改变决胜序，也不把 `2` 当作第 2 列） | 符合 §4.4（INTEGER 字面量为常量键，不是位置引用；决胜按完整行升序 `compareRow`） |
| ORDER BY 其他类型/位置 | Bool 排序、String 降序、未投影来源列排序、WHERE 后排序、按聚合排序、别名降序 | `ORDER-bool-set :: [[false],[true]]`；`ORDER-string-desc :: [["c"],["b"],["a"]]`；`ORDER-source-col-not-selected :: [[3,0.5],[1,1.5],[2,2.5]]`；`ORDER-after-where :: [["a"],["c"]]`；`ORDER-by-agg :: [[1,1],[2,1],[3,1]]`；`ORDER-alias-desc :: [[3,1],[2,1],[1,1]]` | 符合（确定性全序） |
| `HAVING`/`GROUP BY` 不解析 SELECT 别名 | `HAVING n > 1`；`GROUP BY k`（`k` 为 SELECT 别名） | `HAVING-alias-undefined :: E_SEM_UNDEFINED 未知列: n`；`GROUP BY 别名引用 → E_SEM_UNDEFINED 未知列: k` | 符合 §4.3（别名仅 `ORDER BY` 优先） |
| 递归视图最小不动点（传递闭包） | `VIEW Reach … UNION … FROM Reach`（自引用），对比 JS 参照实现；双分支版 `Reach2` | `REC-view-fixpoint :: Reach=7 行 / 参照 7 行 equal=true`；`REC-view-two-branch :: Reach2=7 行 equal=true`；`REC-view-stability :: 两次一致:true`；`REC-view-count :: [[7]]` | 符合 §4.2（最小不动点） |
| **互递归视图** SCC（两个视图互相引用）与声明顺序 | 模型 A：`A` 引用 `B`、`B` 引用 `A` 的传递闭包；分别以 A-B 与 B-A 两种声明顺序装载 | `MUT-view-scc :: A=[[1],[2],[5],[102]] B=[[2],[3],[6]]`；`MUT-order-independent :: A序1=[[1],[2],[5],[102]] A序2=[[1],[2],[5],[102]]；B序1=[[2],[3],[6]] B序2=[[2],[3],[6]]` | 符合 §4.2（视图 SCC 取并集至不动点，结果与声明顺序无关） |
| 递归视图约束负例（10 项） | 无 UNION、含聚合、含 `NOT EXISTS`、含 `NOT IN`、一元 `NOT`、顶层 `ORDER BY`、顶层 `LIMIT`、基分支自引用、标量子查询引用本 SCC、规则/视图混环 | 全部 `E_SEM_VIEW_RECURSION phase=load`，消息分别指出具体违例点（如「递归视图 R 的基分支不得引用递归环中的视图 R」「规则关系 P 与视图 R 构成混合递归环（只允许纯规则环或纯视图环）」） | 符合 §4.2 / §7 |
| 视图其他约束 | 视图重名、写视图（`add ItemAll(...)`） | `VIEW-dup-name :: E_SEM_DUPLICATE phase=load msg=视图名重复或与其他对象冲突: E`；`WRITE-view-rejected :: code=E_SEM_UNDEFINED msg=效果引用了未知表: ItemAll` | 符合（视图不可写） |
| `total` 口径 | `LIMIT 2` 且 `ORDER BY … DESC`；`LIMIT 0`；`limit` 超上限；首页 + 次页；非聚合返回 2 行 | `PAGE-total-after-limit :: total=2 rows=[[4],[3]]`（`total` = 经 `ORDER BY`/`LIMIT` 后的结果行数，不是基表行数）；`PAGE-total-limit-zero :: ok rows=[] total=0`；`PAGE-limit-clamp :: rowCount=4 total=4`；`PAGE-first :: rowCount=2 total=4 truncated=true revision=0` 后 `PAGE-second :: rows=[[3],[4]] total=4`；`PAGE-large-total :: total=300 rowCount=100 truncated=true` | 符合 §6 |
| 分页游标语义 | 300 行 3 页走完；写操作后用旧游标；跨工作区复用游标；`limit` 非正整数 | `PAGE-walk-all :: pages=3 unique=300`（无重复/无遗漏）；`写后用旧游标 → E_HOST_STALE_CURSOR msg=游标已失效（host/workspace/instance/revision 不匹配）`；`跨工作区游标 → E_HOST_STALE_CURSOR`；`PAGE-limit-nonpositive :: E_ARG_TYPE msg=limit 必须为正整数`；写后重查 `rows=[[1,15],[2,20]] total=5 revision=1` | 符合 §6（游标绑定 `(host, workspace, instance, revision)`） |
| 查询只读性 | `query.run` 前后 `revision`；查询内 `RANDOM` | `QUERY-readonly :: revision=0/0 elapsedMs=0`；`QUERY-no-revision-change :: revision=1`（不变）；`RANDOM` 出现在 SELECT/WHERE → `E_RANDOM_POSITION phase=query msg=RANDOM 只能出现在 OPERATION.WHERE` | 符合 §6（查询不改状态、不抽随机数） |
| 空集聚合 Plan A 与 MIN/MAX | `SELECT COUNT(*), SUM(i.price), PRODUCT(i.price) FROM Item AS i WHERE i.price > 100`（空集）；`MIN(i.price)` 空集（直接与标量子查询内） | `EMPTY-agg-A :: ok rows=[[0,0,1]]`（COUNT 0 / SUM 0 / PRODUCT 1）；`EMPTY-minmax :: E_EVAL_EMPTY_MINMAX 空集上求值 MIN`；`EMPTY-scalar-minmax :: E_EVAL_EMPTY_MINMAX`；`EMPTY-groupby-zero-rows :: ok rows=[] total=0` | 符合 §5.3（空集方案 A；无 GROUP BY 的聚合查询恒返回 1 行，有 GROUP BY 返回 0 行） |
| `IN`/`NOT IN` 空集、标量子查询基数 | `x IN (空子查询)`、`x NOT IN (空子查询)`；0 行 / 多行标量子查询 | `IN-empty-false :: rows=[] total=0`；`NOTIN-empty-true :: rows=[[1],[2],[3],[4]] total=4`；`SCALAR-zero-rows :: E_EVAL_SUBQUERY … 实际 0 行`；`SCALAR-multi-rows :: E_EVAL_SUBQUERY … 实际 4 行` | 符合 §4.5 |
| 聚合查询 `SELECT *`、`*` 与聚合混写 | `SELECT * FROM Item … GROUP BY`；`SELECT *, COUNT(*)` | `STAR-agg-group :: E_SEM_AGG_GROUP msg=聚合查询不允许 SELECT *`；`STAR-plus-agg-parse :: E_PARSE_EXPECTED msg=期望 FROM，实际 ','` | 符合 |
| 比较运算符拼写 | `==`、`!=` | `CMP-eqeq-rejected :: == → E_PARSE_UNEXPECTED；!= → E_LEX_UNEXPECTED_CHAR` | 符合（规范仅 `=`、`<>` 等） |

### 4.7 错误包络、诊断位置与 CLI 通道（观察输出）

- 语法/语义错误（`SELECT FROM Item`、`WHERE` 后缺表达式、未知列、列名重复、`E_SEM_AGG_GROUP`、`E_SEM_LIMIT_ORDER`、`E_SEM_AGG_POSITION`、`E_TYPE_MISMATCH`、`E_RANDOM_POSITION`）：全部 `ok=false`，包络 `phase="query"`，`diagnostics[0].file="<query>"` 且带整数 `line`/`col`（例：`semantic-undef :: code=E_SEM_UNDEFINED diag.file="<query>" line=1 col=8`）。
- 运行期求值错误（`E_EVAL_SUBQUERY`、`E_EVAL_EMPTY_MINMAX`）：`ok=false`、`phase="query"`、`code` 正确，`diagnostics` 为空（无源码位置）——符合预期（值依赖型错误无单一源位置），不构成缺陷。
- Host 层错误：`objects.describe` 查不存在的视图 → `E_SEM_UNDEFINED phase=host msg=未找到视图: Nope`；`table.read` 传非法过滤形状 `{price:20}` → `E_ARG_TYPE phase=host msg=未知列: undefined`（正确形状 `{column, op, value}` 可用，且在视图上生效）。
- CLI（仓库内既有只读 fixture `prototypes/workbench-query/fixtures/shop.chalk`）：`query`（普通/聚合/视图）`exit=0`，`query --limit` 分页 `exit=0`，错误查询 `exit=1` 且输出结构化错误，`validate --json` `exit=0` 并给出 `summary.views=4` 等字段。
- 说明：probe5 中有两行标签为占位误标（`semantic-view-recursion` 实为一条合法非递归视图查询、`write-in-query` 实为 `SELECT 1 AS x` 的合法只读查询），是我探针标签写错，输出 `ok=true` 与规范一致，不是产品缺陷。

### 4.8 仓库洁净度（只读约束自检）

- 复核前后均扫描：仓库内不存在 `*probe*`、`tmp-*`、`.tmp-*`、`r2-closure-review` 等临时文件；`docs/archive/phase-reports/` 原有 13 个文件未被改动，仅新增本报告。
- 项目目录在父级 git 仓库中整体为未跟踪状态（`git status --short .` 仅输出 `?? ./`），这是复核前既有状态；不因本次复核产生任何修改。因此洁净度以文件系统扫描为准。
- 全部探针脚本与临时工作区位于 `%TEMP%\r2-closure-review\`，已在复核完成后删除。

---

## 5. 发现的问题清单

**功能性缺陷：无（阻断 0、高 0、中 0、低（功能性）0）。** 以下 2 项均为**低**严重度**文档/措辞**问题，不影响实现行为与用例结论，不阻断关闭。

| 编号 | 严重度 | 类型 | 问题 | 复现方式 | 建议 |
|---|---|---|---|---|---|
| C01 | 低 | 文档措辞 | `R2.md` §6 与 `R2-REWORK.md` §5（A14 行、§5.1）称「数字类检查项 ok 1–8、12–15、26–27 回显证据 / 纯布尔、存在性断言仅回显检查项名」，与真实输出不符：实际回显被校验数字的是 **ok 1–6、26、27**；ok 7、8、12、14 打印的是空数组证据 `[[]]`（存在性断言，非数字），ok 13、15 打印 require 列表；且「纯布尔/存在性断言仅回显检查项名」也不准确（它们同样回显了 `[[]]`/require 列表）。 | `node scripts/verify/verify-r2.mjs` 逐行比对（见本文 §2.5） | 两处改为「ok 1–6、26、27 回显被校验数字；ok 7、8、12–15 回显存在性匹配结果（空数组 `[[]]` 或 require 列表）；其余为纯文本断言」 |
| C02 | 低 | 规范措辞 | `CHALK-R2-SUBSET.md` §7 (b) 的示例与断言「`a + a + …` 平铺 200 项可解析、201 项拒绝」+「该口径与表达式所在上下文（查询 `WHERE`、规则目标、约束、操作表达式、视图）无关，边界一致」不精确：括号类嵌套确为各上下文 200/201 一致；但平铺 `+` 链**位于查询 `WHERE` 比较内**（`WHERE (a+a+…) = 1`，带括号与否同）时边界是 **199 过 / 200 拒**，因为比较在查询里是 `Binary` 表达式节点并占 1 层（规则目标用结构节点 `Compare`，操作数各自为表达式根，故规则 RHS 为 200/201）。实现严格符合 (b) 的规则文字，仅规范示例措辞会被误读为「任何位置 200/201」。 | 探针 probe10：`SELECT` 项 200→ok、201→`E_PARSE_UNEXPECTED`；规则 RHS 200→ok、201→`E_PARSE_UNEXPECTED`；`WHERE (chain)=1` 与 `WHERE chain=1` 均为 199→ok、200→`E_PARSE_UNEXPECTED` | 规范 §7 示例后补一句：平铺链的边界取决于它上方是否还有比较等表达式节点（查询 `WHERE` 条件整体为一个表达式根，比较占一层，故 `WHERE` 内平铺链为 199/200；置于 `SELECT` 项或规则 RHS 为 200/201）；「边界一致」限定于括号类解析期嵌套计数 |

补充说明（不计为问题，供记录）：`R2.md` §7 与 `R2-REWORK.md` §5.1 对 A15/A16 的处置已落地（`CHALK-SPEC-v0.1-draft.md` 头部为 `v0.1-draft9` 并含返工+复审整改措辞，`verify-r2` ok 16/17 通过），本次复核未见这两项回退。

---

## 6. 复核方法与局限

- **已做**：通读 `CHALK-R2-SUBSET.md`（v0.1-draft9，307 行）、`R2.md`、`R2-REWORK.md`、`R2-AUDIT-REPORT.md` 关键章节；对 `parser.js` / `analyzer.js` / `eval.js` / `runtime.js` / `api.js` 的相关实现逐点读码；实跑 5 条官方命令；在系统临时目录另写 10 个独立探针（153 条断言 + 多组观察输出）复现 A01–A05、A11、A13 及 UNION/ORDER BY/递归视图/分页游标/错误包络/CLI 通道；独立计数用例数（矩阵 94、API 29、coverage 47/47）。
- **未做（诚实声明）**：未做性能/压力基准（除深度与 `evalLimit` 边界外的规模测试）；未对 `tests/` 内 140 条用例的正确性做逐条语义审查（只核对了计数、覆盖面与失败数为 0）；未验证 R3 任何能力（不在本次范围）；未在 Windows 以外的平台运行。
- **编号说明**：本报告问题编号从 **C01** 起，与首轮/复审编号（A01–A16）不冲突，可独立引用。

---

**声明：本复核为内部独立子代理的关闭前复核，不是项目方签字。** 结论「通过」仅代表 R2 在本报告所列范围与限制下可关闭并进入 R3，最终是否关闭由项目方确认。
