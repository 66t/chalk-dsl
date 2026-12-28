# R2 首轮审查报告（独立复核）

> 审查日期：2026-12-27
> 审查对象：`docs/spec/CHALK-R2-SUBSET.md`（R2 冻结稿 `v0.1-draft8`，返工前版本）、`src/` R2 实现（`core/parser.js`、`sema/analyzer.js`、`interp/eval.js`、`runtime/runtime.js`、`host/api.js`、`cli.js`）、`tests/run.js`、`tests/conformance/*`、`prototypes/workbench-query/*`、`docs/archive/phase-reports/R2.md`、`scripts/verify/verify-r2.mjs`。
> 审查方式：静态阅读 + 实跑现有回归/一致性/原型 E2E/自验脚本 + 独立构造对抗性用例复现疑点；**本审查未修改任何 `src/`、测试、示例或规范源码**。
> 审查者：妙手（CatPaw）内部独立子代理复核；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；Windows + PowerShell；工作目录为仓库根 `E:\秘契资料\研究课题\[引擎]DRPG`。
> 落盘说明：本文件为项目方在返工完成后要求补录的首轮审查记录；正文结论「不通过」与 A01–A10（严重度/事实/复现用例/整改建议）与首轮给出的一致，未作美化或改动。文中所有实测数字均为**返工前（`v0.1-draft8`）基线**实测值；返工后的复核数字不在本文件内。首轮使用的临时对抗脚本按 A09 已在返工期间删除，故下文记录的是用例输入与观察到的缺陷类别（不虚构未保存的原始输出）。

---

## 1. 结论先行

**总评：不通过（需返工后复审）。**

【事实】四条自验命令在返工前可以复跑并通过：

- `node tests/run.js` → `SUMMARY total=54 passed=54 failed=0 skipped=0`
- `node tests/conformance/run.js` → `[spec-examples] total=17 passed=17 failed=0`、`[matrix] total=78 passed=78 failed=0 features=13 coverageFailures=0`、`[api] total=25 passed=25 failed=0`、`CONFORMANCE total=120 passed=120 failed=0 coverageFailures=0`
- `node prototypes/workbench-query/e2e.js` → `共 20 项：通过 20，失败 0`
- `node scripts/verify/verify-r2.mjs` → `R2 SELF-CHECK: 27 passed, 0 failed`

【事实】但本次独立复核确认了 **1 项阻断级、2 项高严重度、3 项中严重度、4 项低严重度**问题（A01–A10）。其中阻断项会让引擎的**视图与规则统一求值结果依赖规则迭代的中间态**：

1. 依赖规则关系的视图在规则最小不动点**尚未收敛**时就被求值，视图结果可为残缺的中间态（A01）；
2. 非递归视图采用「与旧结果并集合并」，中间态结果会**残留**进最终结果，导致同一定义在不同调用下行数不稳定（A01）。

【事实】另有：聚合查询 `WHERE`/`JOIN ON` 中的相关子查询未被拒绝（A02，高）；`VIEW ... SELECT *` 输出列名带表别名前缀 `e.a`，与 `col` 口径不一致（A03，高）。

【事实】`docs/archive/phase-reports/R2.md` 的「实现、自验、一致性测试完成」表述**不能维持为通过**：现有 54 项 R1 回归与 137/120 项一致性用例通过，只证明已写测试覆盖的路径通过；本次独立复核证明上述未覆盖路径存在语义内核正确性缺陷（A01）、静态检查缺口（A02）与规范/实现口径分歧（A03/A08/A10）。

【建议】整改优先级：

1. 先修 A01（统一求值计划改为 SCC 粒度拓扑序、非递归视图禁止与中间态并集合并）；
2. 再修 A02（聚合查询 `WHERE`/`JOIN ON` 相关子查询拒绝）、A03（`SELECT *` 列名口径与重名拒收）；
3. 再修 A04（深嵌套不得落 `E_INTERNAL`）、A05（`workspace.validate` 透传 `evalLimit`）、A06（补矩阵盲区）；
4. 对 A07–A10（报告证据/计数、`HAVING` 别名口径、仓库根临时脚本、`query.run` 的 `total` 口径）逐项给出书面口径并清理，不要留作隐性行为；
5. 修复后补对应回归用例，重跑四条命令与本报告复现用例，更新 `R2.md`，再复审。

---

## 2. 审查基线与已执行命令

### 2.1 规范基线

- `docs/spec/CHALK-R2-SUBSET.md`（返工前头部为 `v0.1-draft8`）：
  - 第 3 行：未列入本文的能力不得在 R2 实现；`constraints：解释器直解（C1）；不设 Compiler/IR/字节码/产物`；
  - §4.1 第 78 行：`SELECT *` 输出列名口径（首轮该处只写「列名取来源列名」，实现却输出别名前缀，检查见 A03）；
  - §4.2 第 91 行：非递归视图**按依赖拓扑序求值一次并缓存**、**不得对规则/视图的中间态求值或把中间态结果并入最终结果**；
  - §4.3 第 102–103 行：`HAVING`/`GROUP BY` 与 `SELECT` 别名关系、聚合查询中相关子查询禁令；
  - §4.4 第 109 行：`ORDER BY` 常量键、别名优先；
  - §5.7 第 170 行：视图与规则统一依赖求值计划；
  - §6 第 179 行：`query.run` 的 `total` 字段；
  - §7：新增 6 个错误码与「不得回落 `E_INTERNAL`」口径。
- `docs/archive/spec/CHALK-SPEC-v0.1-draft.md`：`SPEC-QUERY-001…021`、`SPEC-RULE-001/005/006/014`。
- `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.4（R2 围栏与验收 1–9 条）。

### 2.2 已执行的审查命令

```text
node -v
→ v24.18.0

node tests/run.js
→ SUMMARY total=54 passed=54 failed=0 skipped=0

node tests/conformance/run.js
→ [spec-examples] total=17 passed=17 failed=0
→ [matrix] total=78 passed=78 failed=0 features=13 coverageFailures=0
→ [api] total=25 passed=25 failed=0
→ CONFORMANCE total=120 passed=120 failed=0 coverageFailures=0

node prototypes/workbench-query/e2e.js
→ 共 20 项：通过 20，失败 0

node scripts/verify/verify-r2.mjs
→ R2 SELF-CHECK: 27 passed, 0 failed
```

【事实】另以临时 `node -` / 临时脚本直接调用 `src/host/api.js` 的 Host API（`workspace.open`/`workspace.validate`/`query.run`/`objects.describe`/`table.read`/`command.execute`）构造对抗用例；临时脚本置于系统临时目录并在复现后删除，未在仓库内留下文件（首轮遗留的根目录脚本另见 A09）。

---

## 3. 问题总表

| 编号 | 严重度 | 问题 | 规范依据 | 影响验收项 |
|---|---|---|---|---|
| A01 | **阻断** | 规则不动点迭代的中间态被视图求值；非递归视图与旧结果并集合并导致中间态残留 | §4.2 第 91 行、§5.7 第 170 行 | 验收 3/4；R2-3/R2-4 |
| A02 | 高 | 聚合查询的 `WHERE`/`JOIN ON` 中的相关子查询未被拒（`E_SEM_AGG_GROUP` 缺失） | §4.3 第 103 行 | 验收 2；R2-2 |
| A03 | 高 | `VIEW ... SELECT *` 输出列名带表别名前缀（`e.a`），`objects.describe`/`table.read`/`query.run` 同源错名 | §4.1 第 78 行、§6 第 179 行 | 验收 1/5；R2-2/R2-6 |
| A04 | 中 | 深嵌套表达式的解析/求值落入 `E_INTERNAL`（规范要求解析期 `E_PARSE_UNEXPECTED`、求值期 `E_EVAL_LIMIT`） | §7 | 验收 5；R2-1 |
| A05 | 中 | `workspace.validate` 忽略入参 `evalLimit`，与 `workspace.open` 不同口径 | §7；R1 argv 契约 | 验收 5；R2-6 |
| A06 | 中 | 特性矩阵盲区：`ORDER BY` 常量键、递归视图禁令 `NOT IN`/一元 `NOT`/标量子查询自引用、聚合出现在 `JOIN ON`/`GROUP BY` 无负例 | §4.3/§4.4/§5.4；计划 §5.4 验收 1 | 验收 1；R2-7 |
| A07 | 低 | `R2.md` §5/§6 证据与计数陈旧、`verify-r2` 成功路径不给数字，报告数字无法复核 | 报告真实性（验收 9） | 验收 9；R2-7 |
| A08 | 低 | `HAVING` 引用 `SELECT` 别名口径未写入规范（实现报 `E_SEM_UNDEFINED`，报告与规范均未明示） | §4.3 第 102 行 | 验收 2 |
| A09 | 低 | 仓库根遗留 `tmp-r2-*.js` 临时脚本（`tmp-r2-smoke.js`/`tmp-r2-edge.js`/`tmp-r2-rework.js`） | 工作区洁净/可交付 | 验收 9 |
| A10 | 低 | `query.run` 的 `total` 口径未在规范写明（与 `table.read` 是否同口径） | §6 第 179 行 | 验收 5；R2-6 |

---

## 4. 阻断级问题

### A01【阻断】视图在规则不动点迭代的中间态被求值，且非递归视图与旧结果并集合并

【事实】`CHALK-R2-SUBSET.md` §4.2 第 91 行要求：「非递归视图按依赖拓扑序求值一次并缓存于本次求值上下文……依赖规则关系的视图必在相应规则最小不动点**收敛之后**才求值一次，不得对规则/视图的中间态求值或把中间态结果并入最终结果」；§5.7 第 170 行进一步要求统一依赖求值计划。

【事实】返工前实现与该条冲突：

- `src/sema/analyzer.js` 产出的求值计划只到「层 → 该层规则列表 / 该层视图列表」粒度（没有层内 SCC 拓扑序），规则组与视图之间**没有独立的执行节点**；
- `src/interp/eval.js` 的规则求值在不动点循环内直接读取 `ctx.views`，而 `ctx.views` 由「先跑完全部规则、再按视图名顺序求值」填充，因此**视图要么在规则未收敛的上下文里被读取，要么与规则同批求值而读到中间态**；
- 非递归视图的结果是**并入**（与旧值并集合并）而非一次求值后覆盖，中间态的较小/较旧结果会留在最终结果里。

【事实】复现手段（首轮构造的对抗用例，均在 `e2e`/`conformance` 现有用例之外）：

```chalk
TABLE E { a Int b Int KEY(a, b) }
RULE P(a, b) { E(a, b) }
RULE P(a, b) { P(a, c), E(c, b) }          # 传递闭包：需要多轮不动点
VIEW PC    AS SELECT p.a AS a, p.b AS b FROM P AS p
VIEW Total AS SELECT SUM(p.b) AS s FROM P AS p        # 聚合视图
VIEW Top   AS SELECT p.a AS a FROM P AS p ORDER BY a DESC LIMIT 1   # 截断视图
RULE Q(a)  { PC(a, 4) }                     # 规则原子引用视图
OPERATION Bump() { REQUIRES { Total(v) } EFFECTS { ... } }   # REQUIRES 引用视图
```

数据 `E: (1,2),(2,3),(3,4),(10,11)`，完整闭包 7 行、`Total.s = 31`、`Top.a = 10`。

【事实】观察到的缺陷类别（返工前）：

- `Total`/`Top`/`PC` 的结果可为规则迭代中间态的残缺值（行数少于闭包、`SUM` 偏小、`Top` 非最大 `a`）；
- `Top`（`ORDER BY ... LIMIT 1`）这类**非单调**视图在「与旧结果并集合并」下可返回多于 1 行（两次不同中间态的结果都被并入）；
- 依赖视图的规则（`RULE Q`）与 `REQUIRES { Total(v) }` 会继承同一中间态，可用性判定与派生结果随之漂移；
- 同一视图在同一次求值内的多处引用之间、以及两次 `query.run` 之间结果可能不一致。

【事实】影响：

- 违反 §4.2 第 91 行与 §5.7 第 170 行，属语义内核正确性缺陷（不是性能或测试覆盖问题）；
- 结论依赖「规则要迭代几轮」，即受数据与声明顺序影响，违背「最小不动点 + 顺序无关」的 R2 冻结口径；
- 视图是 R2 的一等能力（查询、规则、`REQUIRES`、`objects.*`、`table.read` 均可达），该缺陷会污染所有依赖路径。

【建议】

1. 把求值计划细化到「层内按依赖 SCC 拓扑序的节点序列（被依赖者在前）」：规则 SCC 迭代到不动点后再推进到依赖它的视图节点；
2. 非递归视图节点**一次求值并覆盖写入**，禁止与旧值并集合并；递归视图 SCC 才做「并入 + 去重 + 收敛」，并给出规范输出顺序；
3. 补回归用例：视图依赖多轮不动点的规则关系、规则互递归 SCC、规则依赖视图、视图链、视图含聚合/否定/`ORDER BY LIMIT`、规则体原子引用视图、`REQUIRES` 读视图；
4. 在 `CHALK-R2-SUBSET.md` §4.2/§5.7 明确 SCC 拓扑序与「不得对中间态求值或并入」的判定口径（本次规范第 91 行已有该口径，实现需对齐）。

---

## 5. 高严重度问题

### A02【高】聚合查询 `WHERE`/`JOIN ON` 中的相关子查询未被拒绝

【事实】`CHALK-R2-SUBSET.md` §4.3 第 103 行：「聚合查询中，相关子查询不得引用当前层列（报 `E_SEM_AGG_GROUP`）；非相关子查询允许」；§4.5 允许 `WHERE`/`SELECT`/`HAVING`/`ON` 中的相关引用。两条合并后，聚合查询中**任何位置**的相关子查询都必须报 `E_SEM_AGG_GROUP`。

【事实】返工前 `src/sema/analyzer.js` 的 `WHERE`/`JOIN ON` 分析上下文（非聚合表达式上下文）**未开启子查询登记**，只有 `SELECT`/`HAVING`/`ORDER BY` 路径登记了子查询，因此聚合查询的 `WHERE`/`JOIN ON` 相关子查询漏判、直接通过静态检查。

【事实】复现用例：

```sql
SELECT COUNT(*) AS n FROM Item AS i
WHERE EXISTS (SELECT b.item_id FROM Bag AS b WHERE b.item_id = i.id)

SELECT COUNT(*) AS n FROM Item AS i
JOIN Bag AS b ON EXISTS (SELECT x.item_id FROM Bag AS x WHERE x.item_id = i.id)
```

返工前两条查询均可执行（不报 `E_SEM_AGG_GROUP`），与 §4.3 第 103 行冲突。

【事实】影响：

- 聚合查询的分组语义（每组一行）与相关子查询的逐行语义混用，规范选择的是「保守拒绝」，实现却放行，属于静态检查缺口；
- 同一类相关引用在 `SELECT`/`HAVING` 被拒、在 `WHERE`/`JOB ON` 被接受，静态口径自相矛盾，调用方（Workbench/MCP 生成器）无法据规范预测结果。

【建议】把「登记子查询」统一到所有非聚合表达式上下文（`WHERE`、`JOIN ON`、`GROUP BY`、`ORDER BY`、`HAVING`、聚合实参），并在聚合查询判定成立后统一检查「子查询引用当前层列 → `E_SEM_AGG_GROUP`」；补 `WHERE`/`JOIN ON`/`SELECT`/`HAVING`/`ORDER BY` 五个位置的正负用例，同时保留非聚合相关子查询的正例。

---

### A03【高】`VIEW ... SELECT *` 输出列名带表别名前缀

【事实】`CHALK-R2-SUBSET.md` §4.1 第 78 行规定 `SELECT *` 的输出列名为**来源列名**（与显式 `SELECT col` 的默认列名一致），不带表别名前缀；重名报 `E_SEM_DUPLICATE`。

【事实】返工前 `src/sema/analyzer.js` 的星号展开按「别名.列名」生成列名，于是：

```chalk
VIEW ItemAll AS SELECT * FROM Item AS i     # 列名成为 i.id / i.name / i.kind / i.price
```

由此派生的问题：

- `objects.describe` 的 `columns` 返回 `i.id` 等带前缀列名；
- `table.read` 视图的 `columns`、`query.run` 的 `data.columns` 同源带前缀；
- `SELECT a.id AS id FROM ItemAll AS a`（按正常列名引用视图列）静态检查报错 `E_SEM_UNDEFINED`；`SELECT * FROM ItemAll AS a ORDER BY a.id` 同样失败；
- `SELECT *` 展开后的重名检查按带前缀名比较，无法识别「多来源同名列」的真正冲突（例如 `SELECT * FROM A JOIN B` 两表都有 `x` 时列名不再相等）。

【事实】影响：视图是 R2 冻结的一等对象，其列名进入 `columns[]`、`objects.describe`、`table.read` 三个对外契约面；错误列名让按名访问的调用方（含原型 Workbench 的表格列渲染、后续 MCP 工具）无法用规范列名取数；也与「显式 `SELECT col` 默认列名」口径不一致。

【建议】

1. 星号展开按来源列名输出，并对展开结果做重名检查（重复报 `E_SEM_DUPLICATE`），视图/派生表/查询/UNION 分支共用该路径；
2. 在 §4.1 明确「多来源同名列的 `SELECT *` 被拒绝，需显式列出并取别名」；
3. 补 `M-VIEW-P4/P5`（按规范列名访问视图与 `SELECT * FROM 视图`）、`M-VIEW-N4`（多来源同名列拒绝）、`API-OBJ-4`（`objects.describe` 列名）等用例。

---

## 6. 中严重度问题

### A04【中】深嵌套表达式落入 `E_INTERNAL`

【事实】`CHALK-R2-SUBSET.md` §7 规定：嵌套深度上限为 200，解析期超出报 `E_PARSE_UNEXPECTED`；若因实现栈限制溢出，求值层统一归 `E_EVAL_LIMIT`，**不得回落 `E_INTERNAL`**。

【事实】返工前：

- `src/core/parser.js` 对表达式递归没有深度护栏（无 `MAX_NESTING`/`enterNesting`/`checkNesting`）；
- 深括号、长 `NOT` 链、深算术链、深层派生表嵌套会一路递归到 JS 栈溢出，抛出 `RangeError`；
- `src/host/api.js` 的 `_err` 与 `src/runtime/runtime.js` 的 `_errorResult` 只识别 `ChalkError`，`RangeError` 落入兜底分支，返回 `code:"E_INTERNAL"`。

【事实】复现用例（经 `query.run`）：`SELECT i.id AS id FROM Item AS i WHERE ((((…i.id…)))) = 1`（1000 层括号）、`NOT NOT …（1000 层）(i.id = 1)`、`i.price + i.price + …`（500 项）、嵌套派生表 100/250 层；返工前这些路径要么抛出未捕获的 `RangeError`，要么返回 `E_INTERNAL`（**非**规范错误码）。

【事实】影响：`E_INTERNAL` 是「实现缺陷」信号，用户输入（查询文本、系统文件）不应导致它；CLI/Workbench 用它区分「语法错」与「引擎错」，落入 `E_INTERNAL` 会让前端给出错误提示、日志丢失可诊断性；规范第 200 行明确禁止该回落。

【建议】解析期加深度护栏并统一报 `E_PARSE_UNEXPECTED`（表达式递归入口计数 + AST 显式栈遍历覆盖左结合长链）；求值/Host 层把栈溢出 `RangeError` 归一为 `E_EVAL_LIMIT`；在 §7 写明护栏值与两条归一规则；补 `API-ERR-4`（1000 层括号）与 `workspace.open`（系统文件内深嵌套）两类用例。

---

### A05【中】`workspace.validate` 忽略 `evalLimit`

【事实】`workspace.open` 把 `input.evalLimit` 传给 `Runtime`（`new Runtime(model, { seed, instanceId, evalLimit: input.evalLimit })`），而 `workspace.validate` 构造 `Runtime` 时**没有传 `evalLimit`**，落回默认 200000。

【事实】复现：构造发散递归视图模型

```chalk
VIEW Inf AS SELECT e.a AS x FROM E AS e UNION SELECT i.x + 1 AS x FROM Inf AS i
```

`workspace.open({…, evalLimit: 300})` 报 `E_EVAL_LIMIT 求值步数超过上限 300`，但 `workspace.validate({…, evalLimit: 300})` 以默认 200000 步执行（耗时明显不同，且错误消息里的上限是 200000 而非 300）；同一个 `evalLimit` 入参在两条只读入口得到两种口径。

【事实】影响：`validate` 与 `open` 是同一份装载/不变量自检逻辑的两条入口，口径不一致会让「先 validate 再 open」的调用方出现「validate 通过、open 立刻失败」的假阳/假阴；也违反 §7「与 `workspace.open` 同口径」的要求（该条为返工后补写，本次复核以其为准）。

【建议】`workspace.validate` 构造 `Runtime` 时透传 `input.evalLimit`；补 API 用例（小上限 `E_EVAL_LIMIT` 且消息含入参上限、大上限正常、与 `open` 同口径）；在 §7 明示。

---

### A06【中】特性矩阵盲区

【事实】计划 §5.4 验收 1 要求「每项 Must 有 ≥2 正例 + ≥1 负例」；R2 冻结稿 §4.3/§4.4/§5.4 有若干明确条款在 `tests/conformance/matrix.js` 中**没有任何用例**（返工前矩阵 78 例）：

- `ORDER BY` 常量键：§4.4 第 109 行允许「常量」为排序键且**非位置引用**；矩阵用 `ORDER BY 1 DESC`/`ORDER BY 2 DESC` 之外没有其它用例断言「下标不会被当作列位置」。返工前 `M-ORDER-P3` 写的是按列排序，`ORDER BY <整数字面量>` 语义（常量键 + 完整行决胜）无断言；
- 递归视图禁令：§4.2 第 87–88 行禁止环内出现 `NOT IN`、一元 `NOT`、标量子查询引用本 SCC；矩阵只有 `NOT EXISTS`（`M-REC-N3`）与聚合（`M-REC-N2`），上述三种无负例；
- 聚合位置：§4.3 第 96 行把 `JOIN ON`、`GROUP BY` 列为非法聚合位置，矩阵只有 `WHERE`（`M-AGG-N3`）与嵌套聚合（`M-AGG-N4`）负例；
- `HAVING` 与 `SELECT` 别名的关系（见 A08）无对应用例。

【事实】影响：这些条款属于 R2 冻结语义的一部分，规范写了、实现是否做到无从验证；被测特性数「13 项 Must 全覆盖」由覆盖率脚本按 feature 计数得出，**feature 内具体条款的盲区不会体现在 `coverageFailures`**，容易得出「13/13 全过」的误导性结论。

【建议】按规范条款逐条补例（至少：`M-ORDER-P3/P4` 常量键、`M-REC-N7/N8/N9`、`M-AGG-N6/N7`、`M-GROUP-N4/N5`、`M-HAVING-N3`），并在 §5 矩阵表中按「条款」而不是「feature」标注覆盖；`coverageFailures` 的判定可考虑增加「负例按错误码分类计数」。

---

## 7. 低严重度问题

### A07【低】`R2.md` 证据/计数陈旧，`verify-r2` 成功路径不给数字

【事实】

- `docs/archive/phase-reports/R2.md` §6「执行证据」对 `verify-r2.mjs` 只写「通过」，未给出该脚本实际打印的 `R2 SELF-CHECK: N passed, M failed` 数字；`scripts/verify/verify-r2.mjs:17-25` 的 `check(name, cond, detail)` 在成功时只打印 `ok N: <名称>`，`detail` 仅在失败时输出，因此报告中的自验数字**无法与脚本输出逐项对照**；
- `R2.md` §5 特性矩阵的用例计数/清单为回填前口径，与 `tests/conformance/matrix.js` 实跑（`[matrix] total=78 passed=78 failed=0 features=13 coverageFailures=0`）无逐条对应；`R2.md` §1 WBS 与头部状态仍写「完成/待审查」，与「已进入独立审查」不符；
- 结论：报告的数字类证据（用例数、通过数）缺少可复跑的来源行。

【建议】回填实跑输出原文（`SUMMARY …`、`CONFORMANCE …`、`共 N 项…`、`R2 SELF-CHECK: …`）；`verify-r2.mjs` 建议在成功时也回显被校验数字（如 `ok 1: … [SUMMARY total=54 passed=54 …]`），使报告数字可机读复核。

### A08【低】`HAVING` 引用 `SELECT` 别名的口径未写明

【事实】`CHALK-R2-SUBSET.md` §4.3 第 102 行（返工前）只说 `HAVING` 必须用于聚合查询且类型为 `Bool`，未规定 `HAVING` 中引用 `SELECT` 别名时的行为；实现（`src/sema/analyzer.js` 的 `HAVING` 分析上下文不加载 `selectAliases`）通过裸列名解析报 `E_SEM_UNDEFINED`，而 `ORDER BY` 是别名优先（§4.4 第 109 行）。同一别名在 `ORDER BY` 可解析、在 `HAVING` 报未定义，规范未写。

【事实】影响：调用方/生成器无法从规范判断「`HAVING n >= 2`」是否合法；实现报的错误码会被误读为「拼写错误」。这是**口径选择**而非实现 bug，但必须在冻结规范中落字。

【建议】在 §4.3 与 §4.4 各写一句：`HAVING`/`GROUP BY` 不解析 `SELECT` 别名（按来源列解析，引用别名报 `E_SEM_UNDEFINED`），别名仅在 `ORDER BY` 优先解析；补 `M-HAVING-N3` 之类用例把该口径钉住。

### A09【低】仓库根遗留 `tmp-r2-*.js` 临时脚本

【事实】返工期间在仓库根新增了三个临时自验脚本：`tmp-r2-smoke.js`、`tmp-r2-edge.js`、`tmp-r2-rework.js`；它们不在 `tests/` 也不被任何脚本引用，属于一次性验证脚本，与「零第三方依赖、目录洁净、可交付」的仓库口径不符，且无测试断言保护的脚本容易被误当作回归证据。

【事实】影响：污染仓库根；若被后续审查者/CI 全量扫描，可能被误计入实现或测试计数；也可能被 `git add .` 误提交。

【建议】返工结束前删除全部 `tmp-r2-*.js`；一次性对抗用例要么进 `tests/conformance`（带断言），要么删除；仓库根只保留 `README.md`、`docs/`、`examples/`、`prototypes/`、`saves/`、`src/`、`tests/` 等常驻目录。

### A10【低】`query.run` 的 `total` 口径未在规范写明

【事实】`CHALK-R2-SUBSET.md` §6 第 179 行给出 `query.run` 成功 `data` 字段表包含 `total`，但未定义 `total` 的语义：是「结果的完整行数（`ORDER BY`/`LIMIT` 之后）」还是「分页前的行数」、是否与 `table.read` 同口径。实现按「结果总行数（与 `table.read` 同口径）」返回，`API-QUERY-5`/`API-PAGE-1/2` 断言了 `total === 4`（分页 2+2），但规范没写，读者只能从测试反推。

【事实】影响：`total` 是分页游标的使用前提（`truncated` 与 `nextCursor` 的语义依赖它）；规范缺失会在 MCP/Workbench 侧造成「`total` 是表行数还是结果行数」的分歧。

【建议】在 §6 写明：`total` 为结果总行数（即查询经 `ORDER BY`/`LIMIT` 后的结果行数，与 `table.read` 同口径）；补 `LIMIT` 场景下 `total` 的断言（如 `LIMIT 2` 时 `total=2`）。

---

## 8. 建议整改清单（建议顺序）

> 以下均为【建议】，本次审查未改源码，等待项目方决定是否按此整改。

1. **A01**：求值计划改为层内 SCC 粒度拓扑序；非递归视图一次求值覆盖、禁止并集合并；补 6 类回归用例（视图依赖规则闭包/互递归 SCC、规则依赖视图、视图链、聚合/否定/`LIMIT` 视图、规则原子与 `REQUIRES` 引用视图）。
2. **A02**：所有非聚合表达式上下文登记子查询；聚合查询统一判 `E_SEM_AGG_GROUP`；补 `WHERE`/`JOIN ON`/`SELECT`/`HAVING`/`ORDER BY` 五处正负例。
3. **A03**：星号展开取来源列名 + 重名 `E_SEM_DUPLICATE`；补 `M-VIEW-P4/P5/N4`、`API-OBJ-4`，并在 §4.1 写明多来源重名拒绝。
4. **A04**：解析期深度护栏 `E_PARSE_UNEXPECTED`（表达式入口 + AST 栈遍历）；`RangeError` 栈溢出归一 `E_EVAL_LIMIT`；补 `API-ERR-4` 与 `workspace.open` 路径用例。
5. **A05**：`workspace.validate` 透传 `evalLimit`；补 `API-VALIDATE-2`。
6. **A06**：补 9 例矩阵盲区（`M-ORDER-P3/P4`、`M-REC-N7/N8/N9`、`M-AGG-N6/N7`、`M-GROUP-N4/N5`、`M-HAVING-N3`）。
7. **A07–A10**：回填实跑数字并让 `verify-r2` 回显数字；`HAVING`/`GROUP BY` 别名口径入规范；删除根目录临时脚本；`total` 口径入规范。
8. 整改后复跑四条自验命令 + 本报告 A01–A05 复现用例，更新 `R2.md`（标注审查状态与返工证据）后再做一次复审。

---

## 9. 审查边界声明

- 本报告只覆盖 **R2 冻结子集**（`CHALK-R2-SUBSET.md` 返工前 `v0.1-draft8`）与 `src/` 对应实现；未评审 R3/R4 能力、MCP 服务端、生产 Workbench UI。
- 本审查**未修改** `src/`、`tests/`、`examples/`、`prototypes/`、`docs/spec/` 或任何报告文件；所有对抗用例脚本置于系统临时目录并在复现后删除（首轮遗留的根目录脚本见 A09）。
- 本审查为**内部独立子代理复核**，不是项目方签字，也不是外部独立评审；是否整改、接受或豁免由项目方决定。
- 前述计数与输出均为返工前（`v0.1-draft8`）实测；返工后的复核结论另见后续复审记录，不写入本文件。

---

- 本审查报告由妙手（CatPaw）生成于 2026-12-27；未修改源码。
