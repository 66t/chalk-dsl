# rule-model 原型（L2 结构投影 · P-3）

> 对应：[CHALK-0.2-PLAN.md](../../docs/CHALK-0.2-PLAN.md) M1 · **P-3**（结构投影 L2）；字段与语义权威：[16-RULE-DATA-MODEL.md](../../docs/research/16-RULE-DATA-MODEL.md) v1；静态消歧：[17-RULE-STATIC-DISAMBIGUATION.md](../../docs/research/17-RULE-STATIC-DISAMBIGUATION.md)；结构决策：[ADR-0021](../../docs/adr/0021-rule-artifact-vs-execution-ir.md)、[ADR-0022](../../docs/adr/0022-page-rulebase-structure.md)。
> 性质：**只读原型**——不改 `src/`、不改 0.1 冻结面、不写盘、不生成执行 IR/字节码；**不进入 `run-all` 的 20 项计数**（口径与 `prototypes/page-model` 相同）。

## 运行

```bash
node prototypes/rule-model/probe.js
# 期望末行：RULE-MODEL PROBE PASS checks=92 failed=0
node prototypes/page-model/probe.js
# 既有形状探针保持：RESULT: PASS (checks=19, failed=0)
```

## 它做什么

把 0.1 `loadModel` 的 flat model 投影为 **纯内存**的 `Rulebase -> Page -> Rule` + `RelationEdge` 对象（L2 结构），并在此结构上做静态检查与影响分析：

| 文件 | 作用 |
|---|---|
| `rulebase.js` | `projectModel(model, {annotations})`：投影 `Rule`（Identity/Subject/Applicability/Meaning/Composition + Provenance）、`RelationEdge`（8 种边）、`Page`、`Rulebase.contract` 与页指纹 |
| `check.js` | `checkRulebase(rb)`：静态消歧检查，产出 `{ok, diagnostics[]}`（6 个提案码 + `E_SEM_UNDEFINED`），**不写回** `docs/ERROR-CODES.md` |
| `impact.js` | `impactOf(rb, ref)`：沿 `RelationEdge` 求受影响闭包（规则 / Subject / 页），返回 `{direct, affected, chain, pages, subjects}` |
| `cases/*.json` | 4 个 WP1 案例的 L1 sidecar 标注（来自 16 号 §8 逐例打标表），补足 0.1 声明里没有的 MODIFY / override / stacking / lifecycle 语义 |
| `probe.js` | 可复跑探针（92 checks）：4 例结构投影与检查 + 静态歧义负数夹具 + 影响分析 + 确定性与换序不变 + 既有 page-model 19/19 |

## 0.1 声明 → L2 kind 的投影规则（结构性、不猜语义）

| 0.1 声明 | L2 `Rule` | `meaning.kind` / `layer` | 默认 `policy` | Subject 缺省 |
|---|---|---|---|---|
| `TABLE` / `SAVE TABLE` | 1 条 `FACT`（EDB） | `FACT` / declarative | `none` | `Table:<name>` |
| `RULE`（规则组，同名子句合并） | 1 条 | `DERIVE` / declarative（可被标注为 `MODIFY`/`GATE`） | `union` | `Relation:<name>` |
| `VIEW` | 1 条 | `DERIVE` / declarative | `union` | `Relation:<name>` |
| `CONSTRAINT` | 1 条 | `INVARIANT` / declarative | `union` | `State:<首个受约束谓词>` |
| `OPERATION` | 1 条 | `EFFECT` / operational | `none`（`orderIndependence=false`） | `State:<被写表>` |
| `TYPE` / `ENUM` | 不是 Rule，入 `Page.schema` | — | — | — |
| `COMMAND` | 不是 Rule（调用接口），入 `Page.commands` | — | — | — |

- **sidecar 标注**（`cases/<name>.json`）：键为声明名，可给 `subject.target`、`meaning.kind`、`composition.*`（`policy/tier/tie_break/rank/stacking/refresh/lifecycle/ttl`）与 `applicability.when`。0.1 语法没有这些字段；这是 L3 语法落位前（M2 · P-6）的过渡输入，**不是持久化格式**。
- `override` 且未显式给 `tie_break` 时缺省为 `error`（D-03）；`MODIFY` 未给 `policy` 时为 `null`，由静态检查报 `E_POLICY_CONFLICT`（SD-01，不猜）。
- `higher_than`（`composition.higher_than`，17 号 SD-05 的相对偏序）为原型可选字段，用于环检测；16 号 §2 字段表未单列该字段（数字 `tier` 为主序）。

## 关系边（8 种，来自 16 号 §3）

- `depends_on`：规则/视图/约束/操作对其引用的规则节点（含 `FACT` 表）的依赖；
- `constrains`：被不变量守护的规则 → `INVARIANT` 规则；
- `modifies`：`MODIFY` 规则 → `subject:<Kind>:<key>`；`EFFECT` 操作 → 其写入的状态表；
- `combines_with`：同 Subject 的 `MODIFY` 规则两两成边（确定性排序，每对一条）；
- `overrides`：同 Subject、`policy=override` 且 `tier` 不同时，高 tier → 低 tier；
- `excludes` / `blocks` / `derives`：已定义但 4 个结构例未用到（留给 P-4 的 mutex / forbid 标注与后续案例）。

## 静态消歧检查（对齐 17 号 §3）

已实现：SD-01（kind↔policy 合法性 / MODIFY 缺省）、SD-02（同 Subject 同 tier 混 policy）、SD-03/SD-04（override 并列、`tie_break`/`rank` 合法性与重复）、SD-05（`higher_than` 相对偏序成环）、SD-06（stacking 不一致、`refresh` 仅 `cap(n)`）、SD-07（lifecycle 枚举、`ttl` 搭配、EFFECT 不得声明声明层 lifecycle）、SD-08（同 Page RuleId 重复）、SD-10（并入 SD-03/06/07 的冗余声明检查）、SD-12（悬空边、`excludes` 非对称、`overrides` 同 tier 无消解）。

未启用（如实标注，不猜）：
- **SD-07 的「`DETACH` 必须配对 `ATTACH`」**：0.1 单个规则组同时承载 attach/detach 两态，配对语义需 P-4 的 `Instance` 生命周期模型；L2 只记录 `lifecycle` 字段。
- **SD-09（`when` 闭合与求值点）/ SD-11（空集语义）**：属求值期，归 P-4；L2 只存 `applicability.when` 原样。

诊断码只用于原型内部；**不改 0.1 的 104 码**、不改 conformance 用例。

## 影响分析（`impactOf`）

- `depends_on` 反向传播（B 变 → 依赖 B 的 A 受影响）；
- `modifies` 正向传播（改规则/操作 → 其 Subject 或写入目标受影响）；反向仅对 `subject:` 节点生效（改 Subject → 修饰它的规则受影响）；
- `overrides` / `combines_with` / `constrains` / `blocks` / `excludes` / `derives` 双向受影响。
- 返回 `{ref, start, direct, affected, chain, pages, subjects}`，全部稳定排序；两次调用结果逐字节一致。

## 探针结果（2026-12-29 实测）

- **4 个结构例**：`add`、`stacking`、`override-tie`、`removal-recalc`——每个都做投影无损（声明 ↔ Rule 计数）、五元组形状、默认映射（TABLE→FACT / VIEW→DERIVE / OPERATION→EFFECT）、标注后的 `MODIFY` 字段、`depends_on`/`modifies` 边、静态检查 0 诊断、指纹确定；
- **负数夹具**：6 个提案码（`E_POLICY_CONFLICT` / `E_OVERRIDE_TIE` / `E_TIER_CYCLE` / `E_STACKING_CONFLICT` / `E_RULE_ID_DUPLICATE` / `E_LIFECYCLE_INVALID`）+ `E_SEM_UNDEFINED` 均可触发；
- **确定性与书写顺序无关**：注释/空行、规则声明换序、同组子句换序都不改指纹；改一处语义（`base + total` → `base + total + 1`）必改指纹；
- **影响分析**：`main.AttachBuff → BuffState → EffectiveAtk`（2 跳）；`chain.Base → Mid → Top`（传递闭包）；按 Subject 查询命中 `EffectiveAtk`；
- **回归**：`prototypes/page-model/probe.js` 仍 `RESULT: PASS (checks=19, failed=0)`。

## 边界与不做

- **不落盘**：没有规则制品文件格式（`Rulebase` 只在内存；落盘制品需另立 ADR，且不得成为执行 IR —— 守 ADR-0001/0021）；
- **不是执行器**：不实现 `Definition → Instance → Result` 的组合求值（那是 **P-4**）；不碰 Host API、Workbench、MCP；
- **不写语法**：不新增 `.chalk` 关键字/注解语法（L3 由 M2 · P-6 决策门）；
- **不改冻结面**：0.1 规范 164 条款、Host API 21 方法、存档格式、104 错误码、既有回归全部不动。
