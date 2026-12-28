# R2 审查返工与复审整改记录（A01–A14）

> 日期：2026-12-27
> 输入：`docs/archive/phase-reports/R2-AUDIT-REPORT.md`（首轮独立审查结论：不通过；A01–A10）
> 范围：仅 R2 冻结子集（`docs/spec/CHALK-R2-SUBSET.md`）内整改；不引入 R3 能力；解释器直解（C1）与零第三方依赖不变
> 执行：妙手（CatPaw）；本记录为返工自验，复审结论另见 `R2.md` §7 与后续复审记录
> 环境：Node.js v24.18.0；工作目录为仓库根

---

## 1. 返工后复验命令与结果

```text
node tests/run.js
→ SUMMARY total=54 passed=54 failed=0 skipped=0

node tests/conformance/run.js
→ [spec-examples] total=17 passed=17 failed=0
→ [matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0
→ [api] total=29 passed=29 failed=0
→ CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0

node prototypes/workbench-query/e2e.js
→ 共 20 项：通过 20，失败 0

node scripts/verify/verify-r2.mjs
→ R2 SELF-CHECK: 27 passed, 0 failed
```

- 特性矩阵 78 → 92（返工 A01–A06）+ 2（复审 A11/A13）＝ 94 例；API 契约 25 → 28（返工 A03/A04/A05）+ 1（复审 A11）＝ 29；规范示例 17 项不变。
- 规范：`CHALK-R2-SUBSET.md` / `CHALK-SPEC-v0.1-draft.md` 升至 `v0.1-draft9`（含复审 A11–A14 口径回填）。

---

## 2. 逐项处置（A01–A10）

| 编号 | 严重度 | 处置结论 | 代码/规范/测试变更 | 回归用例与证据 |
|---|---|---|---|---|
| A01 | 阻断 | 已修（统一求值计划改为 SCC 粒度拓扑序：依赖规则关系的视图只在相应规则 SCC 收敛后求值一次；非递归视图改为覆盖写入、不再与旧值做单调并集） | `src/sema/analyzer.js`：新增迭代式 Kosaraju `sccDependencyOrder(keys, adj)` 与 `buildEvalPlan()`，`model.evalPlan` 每层给出 `order: [{kind:'rules', ids, recursive} \| {kind:'views', names, recursive}]`，被依赖者在前；规则 SCC 迭代到不动点，非递归视图节点一次求值（`evalQueryAst` 结果覆盖），递归视图 SCC 迭代并集到不动点后 `sort(compareRow)`；混合环依旧 `E_SEM_VIEW_RECURSION`。`src/interp/eval.js`：`evalPlanOf` 兼容旧 `{stratum, ruleIds, views}` 形态；新增 `runRuleFixpoint`（迭代超 `ctx.limit` 报 `E_EVAL_LIMIT`）与 `runViewNode`。规范 §4.2/§5.7 写明 SCC 拓扑序与「不得对中间态求值或并入」。 | 新增 `M-VIEW-P6`（`VIEW Has14`（`EXISTS` 读规则传递闭包 `P`）→ `[[1, true]]`）、`M-VIEW-P7`（`VIEW Four` 标量聚合子查询读 `P` → `[[1,4],[2,4],[3,4]]`）；返工期临时脚本曾以视图/规则声明序互换、多轮规则迭代的额外场景自验（该脚本按 A09 删除，正式回归以 M-VIEW-P6/P7 为准）。 |
| A02 | 高 | 已修（聚合查询的 WHERE / JOIN ON 中相关子查询同样拒绝） | `src/sema/analyzer.js`：非聚合上下文构造 `nonAggCtx()` 增 `trackSub: true`，使 WHERE / JOIN ON 子查询的相关列解析被登记并触发聚合查询判定的 `E_SEM_AGG_GROUP`。规范 §4.3 该条（「聚合查询中，相关子查询不得引用当前层列」）本就覆盖全查询，本次为分析器补齐。 | 新增 `M-GROUP-N4`（聚合查询 WHERE 中 `EXISTS` 引用 `i.id` → `E_SEM_AGG_GROUP`）、`M-GROUP-N5`（聚合查询 JOIN ON 中 `EXISTS` 引用 `i.id` → `E_SEM_AGG_GROUP`）；`M-SUBQ-P6` 非聚合相关标量仍正常。 |
| A03 | 高 | 已修（`SELECT *` 输出列名取来源列名，不带表别名前缀；展开后重名报 `E_SEM_DUPLICATE`） | `src/sema/analyzer.js`：星号展开处按来源列名输出 `{name: c.name, type: c.type}` 并以 `starSeen` 去重，重复报 `E_SEM_DUPLICATE`；视图/派生表/查询共用该路径。规范 §4.1 写明列名口径与重名错误。 | 新增 `SHOP` 夹具 `VIEW ItemAll AS SELECT * FROM Item AS i`；`M-VIEW-P4`（`SELECT a.id AS id, a.name AS nm FROM ItemAll AS a`）、`M-VIEW-P5`（`SELECT * FROM ItemAll AS a ORDER BY a.id`）、`M-VIEW-N4`（`SELECT * FROM A JOIN B` 同名列 `x` → `E_SEM_DUPLICATE`）；`API-OBJ-4`（`objects.describe ItemAll` 列名 `id/name/kind/price`）；`API-VALIDATE-1` 视图计数 4 → 5、`API-OBJ-1` 名单加入 `ItemAll`。 |
| A04 | 中 | 已修（嵌套深度护栏 200 → `E_PARSE_UNEXPECTED`；实现栈溢出统一归 `E_EVAL_LIMIT`，不再出现 `E_INTERNAL`） | `src/core/parser.js`：`MAX_NESTING = 200`，解析期对括号/一元运算/子查询等嵌套构造计数（见 §5 A11 统一）；`parseSystem`/`parseQuery` 结束处 `checkNesting()` 以显式栈复核 AST 深度，超限 `E_PARSE_UNEXPECTED`。`src/host/api.js` `_err` 与 `src/runtime/runtime.js` `_errorResult`：`RangeError` 堆栈溢出归一为 `E_EVAL_LIMIT`（消息「求值嵌套深度超过实现上限」）。规范 §7 增护栏条款。 | 新增 `API-ERR-4`（1000 层括号 → `code:"E_PARSE_UNEXPECTED"`、`phase:"query"`；用例断言 code/phase，不断言 `diagnostics[0].file`）；返工期临时脚本另验证 300 层括号同路径拒绝（同上；边界见 A11 的 `API-ERR-5`）。 |
| A05 | 中 | 已修（`workspace.validate` 与 `workspace.open` 同口径透传 `evalLimit`） | `src/host/api.js`：`workspace.validate` 构造 `Runtime` 时传 `evalLimit: input.evalLimit`。规范 §7 增该条。 | 新增 `API-VALIDATE-2`：发散递归视图 `inf.chalk` + `workspace.validate({evalLimit: 300})` → `E_EVAL_LIMIT` 且消息含 `300`。 |
| A06 | 中 | 已修（补齐矩阵盲区：`ORDER BY <字面量>` 常量键、递归视图禁令 `NOT IN`/一元 `NOT`/标量子查询自引用、聚合出现在 JOIN ON / GROUP BY） | 测试：`tests/conformance/matrix.js` 新增/修正 9 例——`M-ORDER-P3` 改为 `ORDER BY 1 DESC`（常量键，完整行升序 `[[1],[2],[3],[4]]`）、`M-ORDER-P4`（`ORDER BY 2 DESC` 同为常量键，不按第 2 列）、`M-REC-N7`（`NOT IN` 子查询）、`M-REC-N8`（一元 `NOT`）、`M-REC-N9`（标量子查询引用本 SCC）、`M-AGG-N6`（JOIN ON 中 `COUNT(*)`）、`M-AGG-N7`（`GROUP BY COUNT(*)`）、`M-HAVING-N3`（`HAVING n >= 2` 引用别名）。规范 §4.3 补「`HAVING`/`GROUP BY` 不解析 `SELECT` 别名」。 | 上述 9 例全过；矩阵 92/92、`coverageFailures=0`。 |
| A07 | 低 | 已修 | `docs/archive/phase-reports/R2.md`：§6 `verify-r2` 实跑数字由占位改为 `R2 SELF-CHECK: 27 passed, 0 failed`；§5 特性矩阵回填返工后全部用例 id 与计数（矩阵 92、API 28、CONFORMANCE 137）；§7 写入首轮审查/返工/复审状态；WBS 审查行与头部状态同步。 | 文档实跑复核（见 §1）；`verify-r2.mjs` 第 25 项「R2.md 存在且特性矩阵已回填」保持通过。 |
| A08 | 低 | 已定口径（保留 `E_SEM_UNDEFINED`，规范明示） | `CHALK-R2-SUBSET.md` §4.3：`HAVING`/`GROUP BY` 不解析 `SELECT` 别名（按来源列解析；引用别名报 `E_SEM_UNDEFINED`），别名仅在 `ORDER BY` 优先解析（§4.4）。实现不改。 | `M-HAVING-N3` 断言 `E_SEM_UNDEFINED`；`M-ORDER-P2` 别名优先仍通过。 |
| A09 | 低 | 已修（返工结束即删） | 删除仓库根临时脚本 `tmp-r2-smoke.js`、`tmp-r2-edge.js`、`tmp-r2-rework.js`（返工自验完成后）；`tests/conformance/.tmp-*` 由测试自身 `finally` 清理。 | 收尾复跑前 `ls` 根目录无 `tmp-r2-*.js`。 |
| A10 | 低 | 已修（规范明示 `total` 口径） | `CHALK-R2-SUBSET.md` §6：`total` 为结果总行数（即查询经 `ORDER BY`/`LIMIT` 后的结果行数，与 `table.read` 同口径）。实现不变（`API-PAGE-1/2` 已断言 `total === 4`）。 | `API-QUERY-5`、`API-PAGE-1`、`API-PAGE-2` 保持通过。 |

---

## 3. 设计要点（A01 返工）

- **问题根因**：原 `evalPlan` 只给「层 → 规则列表 / 视图列表」，求值时先跑全部规则（在不动点循环内直接读取 `ctx.views` 中的视图），再按名字顺序求视图；当视图依赖规则关系时，视图读到的是规则迭代中的中间态；非递归视图又采用「与旧结果并集合并」导致中间态结果残留。
- **修复后语义**（与 `CHALK-R2-SUBSET.md` §4.2/§5.7 一致）：
  1. 每层节点 = 该层规则组（按规则名分组）+ 该层视图；节点间边 = 规则/视图依赖（同层，去自环）；自依赖记为 `selfLoop`。
  2. 迭代式 Kosaraju 求 SCC 并按依赖在前（Kosaraju 逆后序反过来）输出。
  3. 规则 SCC：`runRuleFixpoint` 迭代到稳定（每轮所有规则求一遍，只并入新元组）；结果写入 `derived`/`ctx.derived`。
  4. 视图 SCC：混合 → 建计划前已报 `E_SEM_VIEW_RECURSION`；单视图非递归 → 求值一次并**覆盖** `ctx.views[name]`；递归（SCC 长度 > 1 或自环）→ 每轮按视图名求值并入 `seen` 集合去重，直至无新增，最后 `sort(compareRow)` 规范输出顺序。
  5. 递归视图在 SCC 内有多个视图时，按名字顺序轮转，均在同一 SCC 内收敛。
- **兼容**：`evalPlanOf` 仍接受旧 `{stratum, ruleIds, views}` 形态（无 `order` 时的回退顺序），但分析器已只产出带 `order` 的计划。

---

## 4. 未纳入本轮返工的已知边界

- 结果列数上界、递归视图收敛后的 `sort` 复杂度为 O(n log n)、每轮全量重算视图：符合 R2「不做性能优化/索引」围栏。
- 嵌套深度上限 200 为当前实现护栏值，仅列于 §7 错误码条款，不影响语法。
- 首轮审查与本次返工均为妙手（CatPaw）内部复核/返工，不虚构外部评审或项目方签字；R2 是否关闭并进入 R3 由项目方确认（按「返工 → 复审直至通过」继续内部复审）。

---

## 5. 复审（独立子代理）反馈与整改（A11–A14）

复审方式：由首轮审查子代理（独立上下文）实跑四条自验命令，对 A01–A10 逐项构造新对抗用例复验（视图→多轮规则闭包/规则互递归 SCC/跨层/视图链/聚合·否定·`LIMIT` 视图/规则原子与 `REQUIRES` 读视图；聚合查询 SELECT/WHERE/ON/HAVING/ORDER BY 相关子查询；`SELECT *` 各上下文列名与重名；100/199/200/201/1000 层括号与 1000 层 `NOT` 走 `query.run`/`workspace.open`/CLI；`evalLimit` 1/300/5000/200000），结论：**有条件通过**——A01–A06、A08–A10 核心修复经独立复现成立，无回归、未越界；遗留 A07 部分（`R2.md` 计数）与 1 中（A13）+ 3 低（A11、A12、A14）。首轮审查报告已由复审者落盘为 `docs/archive/phase-reports/R2-AUDIT-REPORT.md`。

| 编号 | 严重度 | 事实 | 处置 | 复验证据 |
|---|---|---|---|---|
| A11 | 低 | §7 只写「嵌套深度上限 200」，实际兼具解析期计数与 AST 深度两种口径：无括号的 199 项算术平铺链会被 AST 深度拒；同一 200 层括号在 `query.run` 被拒、在规则内通过（边界差 1） | `src/core/parser.js`：解析期计数改为只对「括号 / 一元的 `NOT`/`-` / `EXISTS` / `IN` 子查询 / 标量子查询」每个嵌套构造 +1（`parseExpr` 不再计入，`parsePrimary` 括号分支、`parseInTail` 子查询、`parsePrimary` EXISTS 分支各 `enterNesting()/finally`）；`checkNesting` 改为从**表达式根**起算（`EXPR_KINDS` 根计 1、表达式内逐层 +1、`Query` 节点 +1、结构节点不计），与上下文（查询/规则/约束/操作/视图）无关；规范 §7 写明两道口径与示例 | 新增 `API-ERR-5`：查询 200 层括号 → 正常（`[[1]]`）、201 层 → `E_PARSE_UNEXPECTED`；规则 RHS 200 层括号 `workspace.validate` 正常、201 层 → `E_PARSE_UNEXPECTED`；独立探针实测平铺 `price + …` 200 项正常、201 项拒绝；`API-ERR-4`（1000 层）仍通过 |
| A12 | 低 | `R2.md` §5 写负例 43（实测 47）；§7 写「02 阻断/高」与首轮实际（1 阻断 + 2 高 + 3 中 + 4 低）不符；`R2-REWORK.md` 称 `API-ERR-4` 断言 `file:"<query>"`，实际只断言 `code`/`phase` | `R2.md` §5 改为「94 例（正例 47、负例 47）」，§7 改为「1 阻断 + 2 高 + 3 中 + 4 低」；本记录 A04 行改写为实际断言；确认 `R2-AUDIT-REPORT.md` §3 的严重度表与本记录一致 | 文字与 `tests/conformance/api.js` `API-ERR-4`断言逐项核对一致 |
| A13 | 中 | `SUM((SELECT …))` 报 `E_SEM_AGG_POSITION`，而 `SUM(x + (SELECT …))` 被接受，同一聚合实参内子查询口径不一致且规范未写 | 定口径为「**允许非相关标量子查询**」并统一实现：`src/sema/analyzer.js` 删除聚合实参直接为子查询的 `E_SEM_AGG_POSITION` 拒绝，由本层最终聚合判定统一处理——非相关标量子查询逐行求值（每组为常量）；引用当前层列的相关子查询仍报 `E_SEM_AGG_GROUP`。规范 §4.3 新增该条 | 新增 `M-AGG-P5`（`SUM((SELECT MAX(i2.price) FROM Item AS i2))` → `[[80]]`）、`M-GROUP-N6`（`SUM((SELECT MAX(b.qty) FROM Bag AS b WHERE b.player_id = i.id))` → `E_SEM_AGG_GROUP`）；`M-SUBQ*`、`M-AGG*` 其余用例保持通过 |
| A14 | 低 | `verify-r2.mjs` 成功路径不回显被校验数字（`detail` 仅失败时打印），报告数字无法机读复核 | `scripts/verify/verify-r2.mjs` `check()`：成功时也打印 `[证据摘要]`（回显范围以 §5.2 C01 校正后为准：ok 1–6、26、27 为数字类并回显被校验数字；ok 7、8、12–15 回显存在性/依赖匹配结果（`[[]]` 或 require 列表）；其余为纯文本断言） | `node scripts/verify/verify-r2.mjs` 输出 27 行 `ok N: <检查项>`（带 `[证据摘要]` 的见左列说明）与 `R2 SELF-CHECK: 27 passed, 0 failed` |

复审整改后复验（2026-12-27 实跑）：

```text
node tests/run.js                     → SUMMARY total=54 passed=54 failed=0 skipped=0
node tests/conformance/run.js         → CONFORMANCE total=140 passed=140 failed=0 coverageFailures=0（17/94/29）
node prototypes/workbench-query/e2e.js → 共 20 项：通过 20，失败 0
node scripts/verify/verify-r2.mjs → R2 SELF-CHECK: 27 passed, 0 failed
node scripts/verify/verify-r1.mjs → R1 SELF-CHECK: 52 passed, 0 failed
```

### 5.1 最终复审（同一独立审查子代理，2026-12-27）

结论：**通过**。A11–A14 逐项确认修复（各上下文深度边界一致：括号 200 过/201 拒、平铺 `+` 200/201、`NOT` 链 198/199、派生表嵌套 198/199；1000–50000 层均 `E_PARSE_UNEXPECTED`/`E_EVAL_LIMIT`，无 `E_INTERNAL`；`SUM/COUNT/MIN/MAX/PRODUCT((SELECT …))` 与非相关算式组合求值正确，相关仍 `E_SEM_AGG_GROUP`，嵌套聚合与 WHERE/ON/GROUP BY 聚合仍 `E_SEM_AGG_POSITION`；`R2.md` 计数与严重度表述与实测/审计报告一致；`verify-r2` 数字类检查项均回显证据）；A01–A10 无回退；无越界、无临时文件。复审另提 2 项低危措辞（A15、A16），已顺手修订：

| 编号 | 严重度 | 事实 | 处置 |
|---|---|---|---|
| A15 | 低 | `R2-REWORK.md` A14 行与 `R2.md` §6 称「每条/27 行均回显证据」措辞过度（12 行为纯布尔/存在性断言，仅回显名称）；`CHALK-SPEC-v0.1-draft.md` 头部仍写「审查返工 A01–A10」 | 两处改为「数字类检查项回显证据（ok 1–8、12–15、26–27）」（范围仍不准确，已由 §5.2 C01 最终校正）；规范头部改为「审查返工与复审整改 A01–A14 口径澄清」 |
| A16 | 低 | 派生表嵌套约 3000+ 层时解析器栈溢出归 `E_EVAL_LIMIT`（`phase=load`），§7 将回退写在「求值层」与阶段略有出入 | `CHALK-R2-SUBSET.md` §7 改为「若仍因实现栈限制溢出（解析或求值阶段），统一归为 `E_EVAL_LIMIT`，不得回落为 `E_INTERNAL`」 |

A15/A16 为文档/措辞级修订，不涉及代码与测试语义；修订后四条命令仍如上实跑全绿（只改 md，无需改代码）。

### 5.2 关闭前独立复核（新独立子代理，2026-12-27）反馈与返工（C01–C02）

复核方式：启用一名全新上下文的独立审查子代理（只读），实跑 5 条必跑命令并逐项比对 8 个报告数字，并对 A01–A05/A11/A13 修复点构造新探针复现；报告见 `docs/archive/phase-reports/R2-CLOSURE-REVIEW.md`。结论：**通过**（无功能性缺陷），仅 2 项低危文档措辞 C01/C02，已逐项返工：

| 编号 | 严重度 | 事实 | 处置 | 复验证据 |
|---|---|---|---|---|
| C01 | 低 | `R2.md` §6、`R2-REWORK.md` A14/§5.1 称「数字类检查项 ok 1–8、12–15、26–27 回显数字证据」与实跑不符：实际回显数字的是 ok 1–6、26、27；ok 7、8、12、14 打印空数组 `[[]]`，ok 13、15 打印 require 列表；其余为纯文本 | `R2.md` §6、本记录 A14 行与 §5.1 A15 行改为逐段准确描述：「ok 1–6、26、27 回显被校验数字；ok 7、8、12–15 回显存在性/依赖匹配结果（`[[]]` 或 require 列表）；其余为纯文本断言」 | 逐行比对 `node scripts/verify/verify-r2.mjs` 输出（27 行）与修订后文字一致 |
| C02 | 低 | `CHALK-R2-SUBSET.md` §7 (b) 示例「`a + a + …` 平铺 200 项可解析、201 项拒绝」+「与上下文无关、边界一致」易误读：括号类解析期计数确为各上下文 200/201；但平铺 `+` 链位于查询 `WHERE` 比较内（条件整体为表达式根，比较占 1 层）时边界为 199/200，置于 `SELECT` 项或规则 RHS 才是 200/201（实现严格符合 (b) 规则文字） | `CHALK-R2-SUBSET.md` §7 (b) 与 `CHALK-SPEC-v0.1-draft.md` draft9 行补一句：括号类解析期计数各上下文一致（200/201）；AST 深度边界取决于表达式在 AST 中的实际层级（`WHERE` 内平铺链 199/200，`SELECT` 项或规则 RHS 200/201） | 复核探针：`SELECT` 项 200→ok、201→`E_PARSE_UNEXPECTED`；规则 RHS 200→ok、201→`E_PARSE_UNEXPECTED`；`WHERE (chain)=1` 与 `WHERE chain=1` 均为 199→ok、200→`E_PARSE_UNEXPECTED` |

C01/C02 仅涉文档措辞，不涉代码/测试语义；修订后 `tests/run.js`、`tests/conformance/run.js`、`verify-r2.mjs` 仍全绿（见 `R2-CLOSURE-REVIEW.md` §2 原实跑记录与 `R2.md` §6）。
