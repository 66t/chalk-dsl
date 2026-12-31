# rule-model 原型（L2 结构投影 · P-3 / P-4 / P-5 / P-7 · P-6 裁定对齐与模式库 · P-5 收口）

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../docs/CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../docs/CHALK-0.2-CLEANUP-LEDGER.md)。

> 对应：[CHALK-0.2-PLAN.md](../../docs/archive/history/CHALK-0.2-PLAN.md) M1 · **P-3**（结构投影 L2）、**P-4**（最小组合求值）、**P-5**（Result 来源解释）、**P-7**（解释器映射表），M2 · **P-6** 裁定对齐 + 后续实现（[模式库](patterns/README.md)）、**P-5 收口**（[EXPLAINABILITY.md](EXPLAINABILITY.md)）；字段与语义权威：[16-RULE-DATA-MODEL.md](../../docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md) v1；静态消歧：[17-RULE-STATIC-DISAMBIGUATION.md](../../docs/archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)；结构决策：[ADR-0021](../../docs/archive/superseded/2026-12-30/adr/0021-rule-artifact-vs-execution-ir.md)、[ADR-0022](../../docs/archive/superseded/2026-12-30/adr/0022-page-rulebase-structure.md)；交付形态与 M-01…M-03 裁定：[ADR-0024](../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md)。
> 性质：**只读原型**——不改 `src/`、不改 0.1 冻结面、不写盘、不生成执行 IR/字节码；**不进入 `run-all` 的 20 项计数**（口径与 `prototypes/page-model` 相同）。

## 运行

```bash
node prototypes/rule-model/probe.js
# 期望末行：RULE-MODEL PROBE PASS checks=92 failed=0
node prototypes/rule-model/eval-probe.js
# 期望末行：RULE-EVAL PROBE PASS checks=107 failed=0（含 P-3 92/92 与 page-model 19/19）
node prototypes/rule-model/patterns/run.js
# 三套模式库示例 + 静态检查器接入：期望末行 RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0
node prototypes/rule-model/patterns/run.js --write
# 重新生成 patterns/{attribute,skill,state}/REPORT.md（确定性输出）
node prototypes/rule-model/patterns/probe.js
# 模式库探针：期望末行 RULE-PATTERNS PROBE PASS checks=72 failed=0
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
| `eval.js` | P-4/P-5：`normalizeState` / `applyEvents` / `evaluate` / `explainResult`，在 `Rulebase` 上做 `Definition → Instance → Result` 组合求值与来源解释 |
| `fixtures/eval-cases.json` | 10 个求值夹具 + 1 个 lifecycle 夹具（引用 0.1 案例源码与 sidecar 标注；Instance/事件仅内存态） |
| `eval-probe.js` | 可复跑探针（107 checks）：10 个求值夹具 + ATTACH/DETACH 失效传播与重算 + 顺序无关 + P-5 解释样例 + P-6 裁定回归（M-01/M-03）+ 既有探针保持 |
| `INTERPRETER-MAPPING.md` | **P-7**：DSL 文本 → AST → Definition(Rulebase) → Instance → Result 逐段映射与 0.1 代码落点、三层对应、规格待裁定项（M-01…M-03，已由 ADR-0024 裁定） |
| `patterns/`（[README](patterns/README.md)） | **P-6 后续实现**：模式库 + 模板 + **属性 / 技能 / 状态**三套完整示例（0.1 冻结语法 + sidecar 标注 + 场景 + 生成的 `REPORT.md`）+ `checkRulebase` 静态检查器接入（含 `negative/cases.json`）+ 隐含约定检查项（`W_PATTERN_*` 告警）；`run.js` / `probe.js` → 72/72 |
| `EXPLAINABILITY.md` | **P-5 收口**：`Result` 字段契约、`explainResult` 文本行契约、硬口径、≥3 例真实来源分解（取自模式库示例）、与 `prove/explain/impact` 的关系、已知边界 |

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

## P-4 最小组合求值 & P-5 Result 来源解释

`eval.js` 把 P-3 的 `Rulebase`（Definition）当作**真实求值输入**，在其上按 16 号 §5/§6 与 17 号 §2/§4 做三层求值：

```js
const { applyEvents, evaluate, explainResult } = require('./eval');
const applied = applyEvents(rb, { base: { 'Attribute:Hero.atk': 100 }, instances: [] }, [
  { type: 'ATTACH', ruleId: 'main.EffectiveAtk', sourceRef: 'buff#1', value: 50 },
]);
const res = evaluate(rb, applied.state);
// res = { ok, results: { [subject]: { value, contributions[], winners[], blocked[], provenance } },
//         diagnostics[], instanceFingerprint, resultFingerprint }
console.log(explainResult(res, 'Attribute:Hero.atk'));
```

| 能力 | 口径 |
|---|---|
| `tier` 管线 | 升序分组；同 Subject 同 tier 单一 policy（静态已检，求值期再兜底）；低 tier 先、高 tier 后 |
| `add` / `mul` | Σ 贡献 / Π 因子；`mul` 支持显式 `factor` 或 `ratio`/`scale`（不再靠 `/10000` 约定）；空集不隐式兜底（D11） |
| `max` / `min` | **ADR-0024 M-01 贡献级唯一口径**：取最大/最小**贡献**后与 acc 合成（`acc + pick`）；已删除 `opts.maxMinMode='value'` 双模式 |
| `override` | `tie_break=error`（默认）遇不同值并列 → 求值期 fail-closed `E_OVERRIDE_TIE`，`Result.blocked` 列并列 `ruleId`；`explicit_rank` 按 rank；`deterministic_id` 按稳定 `id`；跨 tier 高者覆盖低者并把低者记入 `blocked[override]` |
| `stacking` | `none`：仅同一来源重复施加视为刷新，不同来源各自贡献；`stack`：同规则共享无上限层数（可配 `ADD_STACK`）；**ADR-0024 M-03**：`cap(n)` 硬上限，超上限按 `REFRESH`/`IGNORE` 封顶并记 `blocked[cap]`，`cap(n)+ADD_STACK` 由 `check.js` 报 `E_STACKING_CONFLICT` |
| `lifecycle` | `ATTACH` / `DETACH` / `EXPIRE` 事件驱动内存 Instance；`DETACH` 沿 `depends_on`/`derives`/`modifies` 保守闭包传播失效，返回 `invalidated`/`chain`/`affected`/`subjects`；重算后 `contributions`/`provenance` 无残留 |
| `when` | 常量折叠或基于固定 `context` 的一次性谓词求值；不满足记 `blocked[condition]`；未绑定变量沿用 `E_SEM_UNDEFINED` |
| `forbid` / `mutex` | 禁止优先于准入（`blocked[forbid]`）；`mutex` 数据命中沿用 `E_INVARIANT` fail-closed |
| 确定性与顺序无关 | Instance / Rule / edge 换序不改 `resultFingerprint`；诊断与 `Result` 全字段稳定排序，canonical JSON 指纹 |

> 注意：`override-tie-eval` 的 `E_OVERRIDE_TIE` 是**求值期**歧义（单条规则的不同 Instance 值依赖并列）；静态并列（同 Subject 同 tier 两条 override 规则）由 P-3 `check.js` 的 SD-03 在装载期报同一提案码。两者均不写入 0.1 的 104 错误码。

**评估覆盖（10 例 + 1 lifecycle）**：`add-multi`（多重修饰）、`add-empty`（空集无兜底）、`add-mul-pipeline`（tier 0 add + tier 1 mul → 360）、`override-tie-eval`（fail-closed）、`override-rank`、`priority-tier`（tier 5 胜出）、`stacking-cap-refresh`（4 层封顶 3 → 130）、`stacking-stack-addstack`（4 层生效 → 140）、`conditional-when`（命中/未命中）、`forbid-gate`；`removal-recalc`（ATTACH 150 → DETACH 100，失效链覆盖 `BuffState` / `AttachBuff` / `DetachBuff`，provenance 清空）；另含 P-6 裁定回归：M-01 `max` 贡献级 100+50=150、M-03 `cap(3)+ADD_STACK` 静态拒绝。

**探针结果（2026-12-29 实测）**：`eval-probe.js` → `RULE-EVAL PROBE PASS checks=107 failed=0`；`probe.js` 92/92 与 `page-model` 19/19 保持。

## P-6 后续实现：模式库 + 静态检查器接入 & P-5 收口

ADR-0024 裁定 0.2 留「模式库 + 静态检查器」后，本轮补齐其后续实现项：

- **三套完整示例**（`patterns/attribute` 属性修饰、`patterns/skill` 技能消耗与准入、`patterns/state` 状态叠层/到期/显式 rank 覆盖）：每套均为 0.1 冻结语法的完整模型（`src/cli.js validate` 0 诊断）+ L1 sidecar 标注 + 内存 Instance/事件场景 + 生成的 `REPORT.md`（L2 投影表、`checkRulebase` 结果、逐场景 `explainResult` 原文、约定告警）。合计 **17 个场景**覆盖 add / mul（显式 `ratio/scale`）/ max·min 贡献级口径 / override（error、explicit_rank）/ stacking（cap(3) REFRESH、stack ADD_STACK）/ 生命周期 ATTACH·DETACH·EXPIRE / when 条件 / forbid 优先 / mutex 冲突（`E_INVARIANT`）/ 多 Subject（消耗 + 准入）。
- **模板** `patterns/_template/`：复制即用的骨架，探针验证 0.1 validate、`checkRulebase`、2 个场景（含空集）与 0 告警。
- **静态检查器接入**：`patterns/run.js` 对每套示例跑 `projectModel` → `checkRulebase` → `evaluate` → `explainResult`；`patterns/negative/cases.json` 的 7 个负例（缺 policy、同 tier 混 policy、tier 环、ttl 错配、`cap(3)+ADD_STACK`、explicit_rank 重复、未定义 higher_than 引用）验证 6 个提案码 + `E_SEM_UNDEFINED` 可被检查器捕获。提案码仍只在 L2 检查器内，不进 0.1 的 104 码。
- **隐含约定登记**（[patterns/README §5](patterns/README.md)）：`/10000` 百分比、空集兜底、先加后乘、priority 唯一性、禁与允许先后、叠层上限/刷新、移除重算；每项给出模式库显式写法、`W_PATTERN_*` 检查项（告警，非错误码）与 `checkRulebase`/`evaluate` 判定。
- **P-5 收口**（[EXPLAINABILITY.md](EXPLAINABILITY.md)）：`Result` 字段与 `explainResult` 文本契约、9 条硬口径、5 例真实来源分解（含 GATE Subject 值形状与 `detach-recalc` provenance 清空）、与 `prove/explain/impact` 边界；`explainResult` 对 `mul` 贡献优先显示 `factor=` / `ratio=/scale=`。
- **实测**：`patterns/run.js` → `RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0`；`patterns/probe.js` → `RULE-PATTERNS PROBE PASS checks=72 failed=0`；`eval-probe.js` 107/107、`probe.js` 92/92、`comparison` 33/33 保持。

## 边界与不做

- **不落盘**：没有规则制品文件格式（`Rulebase` 与 Instance 只在内存；落盘制品需另立 ADR，且不得成为执行 IR —— 守 ADR-0001/0021；D-04 已批 `Instance` 暂不落盘）；
- **不是完整执行器**：不解释 0.1 的 Horn 子句/视图/SQL 文本，也不执行 `OPERATION` 事务；Instance 由夹具提供，求值只消费 `Rule` 的 five-tuple/组合字段（0.1 解释器到 Instance 的映射由 **P-7** 记录）；不碰 Host API、Workbench、MCP；
- **不写语法**：不新增 `.chalk` 关键字/注解语法（P-6 已由 [ADR-0024](../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md) 裁定 0.2 留模式库 + 静态检查器）；
- **不改冻结面**：0.1 规范 164 条款、Host API 21 方法、存档格式、104 错误码、既有回归全部不动。
