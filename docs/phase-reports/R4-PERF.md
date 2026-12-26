# CHALK R4-7 性能基准记录（等值索引 · JOIN 哈希连接）

> 依据：`docs/spec/CHALK-R4-SUBSET.md` §9（性能与索引：§9.1 确定性优化、§9.2 基准与报告）。
> 命令：`node tests/perf-bench.js`（机器可读：`node tests/perf-bench.js --json`）。
> 日期：2026-12-27（两次独立采样；基准输出 ISO 时间 2026-12-26T22:36Z 对应本地 2026-12-27）。
> 环境：Windows 10.0.19045，Node **v24.18.0**，PowerShell 7.5.2，单机单进程，无并发负载控制。

## 1. 基准数据与工作负载

固定种子 `0x5eed1234` 的 LCG 生成固定内容包（每次运行数据完全一致）：

| 项 | 规模 |
|---|---|
| `Users(id, grp, score)`（静态表） | 1200 行，`grp ∈ [0,20)`，`score ∈ [0,1000)` |
| `Orders(id, uid, amount)`（静态表） | 1000 行，`uid ∈ [1,1200]` |
| `Edge(a, b)`（静态表，链 1→2→…→41） | 40 行 |
| 规则 | `Reach` 传递闭包（基础 + 递归两条规则）、`Group7(id) { Users(id, 7, s) }` |
| 命令 | `BumpUp(id, k) -> Bump(id, k)`（`add Counter(id, k)`），执行 30 次 |

工作负载（每次运行执行 1 次操作；预热 1 次不计入样本）：

| id | 内容 |
|---|---|
| `eq-where` | `SELECT u.id, u.score FROM Users AS u WHERE u.grp = 7 ORDER BY u.id ASC LIMIT 1000`（经 Host `query.run`，含解析/分析/规则求值） |
| `join-eq` | `Orders AS o JOIN Users AS u ON u.id = o.uid`（等值哈希连接） |
| `rule-closure` | `SELECT a, b FROM Reach ORDER BY a, b`（规则不动点传递闭包，820 行） |
| `rule-lookup` | `SELECT g.id FROM Group7 AS g ORDER BY g.id`（规则体内字面量 `Users(id, 7, s)` 走等值索引，66 行） |
| `command-execute` | Host `command.execute` 执行 `BumpUp(id=i, k=2)`（`expectedRevision`/`requestId` 递增） |
| `save-build-validate` | `buildSave → serializeSave → parseSave → validateSave`（含约束/不变量检查） |
| `save-replay` | `replaySave` 全量重放 31 步 actionLog（diff/rng/表/事实逐项比对） |

## 2. 结果（P50 / P95，ms；两次采样范围）

| 工作负载 | 次数 | P50（采样1 / 采样2） | P95（采样1 / 采样2） | 正确性 | 宽松上限（P95） |
|---|---|---|---|---|---|
| `eq-where` | 15 | 12.071 / 12.249 | 12.576 / 14.456 | ok | ≤ 500ms |
| `join-eq` | 15 | 17.207 / 17.736 | 19.641 / 19.704 | ok | ≤ 500ms |
| `rule-closure` | 7 | 13.159 / 13.567 | 22.497 / 13.781 | ok | ≤ 2000ms |
| `rule-lookup` | 15 | 10.869 / 10.788 | 16.288 / 11.581 | ok | ≤ 500ms |
| `command-execute` | 30 | 20.717 / 21.325 | 23.786 / 24.231 | ok | ≤ 500ms |
| `save-build-validate` | 15 | 11.017 / 11.277 | 11.425 / 11.867 | ok | ≤ 1000ms |
| `save-replay` | 5 | 641.112 / 651.597 | 646.297 / 680.748 | ok | ≤ 3000ms |

说明：

- 查询类工作负载经 Host `query.run` 端到端计时，含查询解析/静态分析、`evaluateRules`（该模型每次查询都会重算 `Reach` 闭包）与分页信封构造，因此 10–20ms 量级属于固定开销，而非索引退化；索引收益体现在步数与候选行规模上（见 §3）。
- `save-replay` 单次 ~0.65s 是 31 步逐条命令重放 + 每步 diff/rng/存档表/事实比对的全量校验成本（R4-3 硬化要求），远低于宽松上限；未做跳过优化。
- 正确性校验全部通过：查询结果与 JS 独立计算的期望逐行相等；命令执行返回 `ok` 且 revision 连续 +1；存档校验后 `Counter` 行数等于 actionLog 步数；重放 `verified.factsPerStep/revision` 为真且 `steps === actionLog.length`。

## 3. 索引 vs 线性回退（同负载对照）

同一数据、同一查询、同一求值上限（`limit = 5_000_000`），仅 `makeCtx({ disableIndex })` 不同（`src/interp/eval.js` 的对照开关，默认关闭）：

| 工作负载 | 结果等价 | 行数 | 索引路径步数 | 线性回退步数 |
|---|---|---|---|---|
| `eq-where` | 是 | 66 | 47,806 | 914,354 |
| `join-eq` | 是 | 1000 | 49,274 | 2,114,822 |
| `rule-closure` | 是 | 820 | 48,554 | 915,102 |
| `rule-lookup` | 是 | 66 | 45,472 | 912,020 |

- 行内容（含顺序）与 `total` 完全相等，确认索引只减少候选扫描、不改变语义与结果顺序（稳定排序不变）。
- 步数（`tick`）按候选行计（规范 §9.1）：线性回退下每次规则求值都全表扫描；索引路径约为其 1/19–1/43（`eq-where`/`rule-lookup` 的对照差异主要来自规则求值部分；`join-eq` 差异来自哈希连接 vs 嵌套循环）。
- 线性回退仍保留在代码路径中（`disableIndex` 或非等值条件自动回退嵌套循环），不改变 `MAX_QUERY_ROWS`/`evalLimit` 默认值。

## 4. 实现摘要（R4-7）

- **等值索引**（`src/interp/eval.js`）：
  - `valueKey(v)` 带类型标签（`n:`/`s:`/`b:`/`z:`/`o:`，`-0` 归一为 `0`），避免类型混淆；
  - `indexedColumnBuckets(pred, rows, col, ctx)` 按 `(pred#col)` 缓存于 `ctx.eqIndex`，以「行数组引用 + 行数」失效：不动点迭代中文档数组增长/替换时自动重建（旧桶不泄漏语义）；
  - `atomArgConstraint` 识别已绑定变量与字面量约束；`atomCandidates` 取第一个有约束列上的桶，实际匹配仍由 `matchAtom` 完整复核；否定原子含未绑定变量时退回线性扫描以保留 `E_EVAL_UNBOUND` 诊断；
  - `solveGoals` 正原子与否定原子循环改为遍历候选行，`tick` 按候选行计。
- **JOIN 等值哈希连接**：
  - `joinEqPlan(on, src)` 识别 `右表别名.列 = 左表达式`（或对称），左表达式不得引用右表别名、不得含子查询（`exprRefsRight` 保守拒绝裸列名与右表同名列的情况）；
  - 按右列建桶保持 `relRows` 相对顺序，对每个左行用 `valueKey(evalExpr(leftExpr, base, ctx))` 取候选；每个候选仍执行 `tick` + `extendBindings` + 完整 `evalExpr(join.on, nb, ctx) === true` 复核；
  - 非等值/含子查询条件回退原嵌套循环，结果顺序一致。

## 5. 波动与稳健性

- 两次采样 P50 偏差：查询类 ≤ 5%（0.18–0.6ms）、`command-execute` ≤ 3%、`save-replay` ≤ 1.7%；`rule-closure` 仅 7 次样本且单次 ~13ms，P95 在两次采样间出现 22.5ms / 13.8ms 的尾差（首次采样某一次运行受系统调度/GC 抖动）。
- 因此正确性断言为硬断言（任何一项失败即退出码 1），性能仅设置宽松上限（P95 上限为观测值的 10–100 倍以上），只用于拦截数量级退化，不把环境抖动变成失败。
- 结果不引入墙钟作为语义：基准计时仅用于报告；求值预算仍为确定性的 `evalLimit` 步数。

## 6. 复现

```powershell
Set-Location -LiteralPath 'E:\秘契资料\研究课题\[引擎]DRPG'
node tests/perf-bench.js          # 人读表格；退出码 0 = PASS
node tests/perf-bench.js --json   # 机器可读 JSON
```

脚本在 `tests/.tmp-perf-bench` 下生成夹具并在结束时（含失败路径 `finally`）删除，不留临时文件。
