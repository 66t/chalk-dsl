# CHALK 解释器 → Rule 数据结构映射表（L1/L2 · P-7）

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../docs/CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../docs/CHALK-0.2-CLEANUP-LEDGER.md)。

> **状态：v1（2026-12-29，M1 · P-7 交付）**。依据 [CHALK-0.2-PLAN](../../docs/archive/history/CHALK-0.2-PLAN.md) §2.4 P-7；字段与语义权威 [16-RULE-DATA-MODEL.md](../../docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md) v1；静态消歧 [17-RULE-STATIC-DISAMBIGUATION.md](../../docs/archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)；L2 投影与求值原型 [README.md](README.md)。
> **边界**：本文件是**映射与代码落点清单**，不改 0.1 冻结面、不新增语法、不引入可落盘执行 IR（[ADR-0001](../../docs/adr/0001-C1-interpreter-not-compiler.md)、[ADR-0021](../../docs/archive/superseded/2026-12-30/adr/0021-rule-artifact-vs-execution-ir.md) Accepted；D-04 已批 `Instance` 暂不落盘）。

---

## 0. 一页纸

```text
DSL 文本 (.chalk / .chalkc)
  ├─ S1 词法        tokenize()                     → Token[]
  ├─ S2 语法        parseSystem()/parseContent()   → SystemAst / ContentAst
  ├─ S3 模块/模板   loadModules() + expandModules()→ ModuleGraph + 展开后 decls
  ├─ S4 语义与投影  analyzeSystem()                → flat model（内存）
  ├─ S5 Definition  projectModel()  [P-3]          → Rulebase / Page / Rule / RelationEdge
  ├─ S6 静态消歧    checkRulebase() [P-3]          → {ok, diagnostics[]}
  ├─ S7 Instance    applyEvents()/normalizeState() [P-4] → 内存 Instance 集合（由事实/事件驱动）
  └─ S8 Result      evaluate()/explainResult() [P-4/P-5] → {value, contributions, winners, blocked, provenance}
```

- **0.1 已实现 S1–S4 + Horn 最小不动点/视图求值/约束/事务/存档**；**S5–S8 在 M1 独立原型中验证**，尚未回流 `src/`（M2 · P-6 [ADR-0024](../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md) 已裁定 0.2 不新增语言语法、留模式库 + 静态检查器，故 S5–S8 继续不进 `src/`）。
- `LoadModel` / Host API 21 方法**只产生内存对象**；`save` 落盘的是存档态（`SAVE TABLE` 行 + contract），不是 `Rulebase` 或求值计划；不存在可执行 IR/字节码落盘点。

---

## 1. 逐段映射与代码落点

| 段 | 输入 → 输出结构 | 0.1 代码落点 | 0.2 原型落点（P-3/P-4/P-5） | 产物是否落盘 |
|---|---|---|---|---|
| **S1 词法** | `src` → `Token{type,value,line,col,offset,end}` | `src/core/lexer.js:tokenize`（KEYWORDS 55 项） | 复用 0.1，不另造词法器 | 否 |
| **S2 语法** | `Token[]` → `Ast.System` / `Ast.ContentPack` / `Ast.Query` | `src/core/parser.js:parseSystem/parseContent/parseQuery`、`src/core/ast.js` | 复用 0.1 AST | 否 |
| **S3 模块与模板** | `IMPORT` 图 → `ModuleGraph` → 展开后 `decls` + `provenance.expandChain` | `src/sema/modules.js:loadModules`、`src/sema/template.js:expandModules` | `Rule.provenance.expandChain` 承接展开链；`Page.name`/`file` 承接模块 | 否 |
| **S4 语义与 flat model** | `SystemAst + ContentAst` → `{tables, types, rules, ruleGroups, views, constraints, operations, commands, strata, evalPlan, depGraph, contentPack, contract}` | `src/sema/analyzer.js:analyzeSystem`、`buildEvalPlan`、`src/core/loader.js:loadModel` | `projectModel(model, {annotations})` 的输入；**不修改** flat model | 否 |
| **S5 Definition（L2）** | flat model + sidecar → `Rulebase{format:'chalk-rulebase-l2/1', pages, edges, subjects, contract, fingerprint}`，`Rule` 五元组 + Provenance | 无对应结构（0.1 flat model 无 kind/policy/边） | `prototypes/rule-model/rulebase.js:projectModel` | **否（仅内存）** |
| **S6 静态消歧** | `Rulebase` → `{ok, diagnostics[]}`（6 提案码 + `E_SEM_UNDEFINED`） | 0.1 语义检查在 `analyzeSystem`（104 码，冻结不动） | `prototypes/rule-model/check.js:checkRulebase`（SD-01…08/10/12） | 否 |
| **S6b 影响分析** | `Rulebase + ref` → `{direct, affected, chain, pages, subjects}` | `src/host/api.js:computeImpact`（基于 flat model 引用图） | `prototypes/rule-model/impact.js:impactOf`（基于 8 种 `RelationEdge`） | 否 |
| **S7 Instance（原型）** | `Rulebase + base + events` → `Instance{ruleId, subject, sourceRef, value, factor/ratio/scale, stacks, lifecycleState, when, rank, provenance}` | 0.1 无 Instance 概念；事实表行由 `src/interp/eval.js` 的 `ctx` 直接读 | `prototypes/rule-model/eval.js:normalizeState / applyEvents` | **否（D-04）** |
| **S8 Result（原型）** | `Rulebase + Instance` → `{value, contributions[], winners[], blocked[], provenance}` | 0.1 `query/table/run/prove/explain` 输出行/证明树；无贡献分解 | `prototypes/rule-model/eval.js:evaluate`、`explainResult` | 否（只读诊断） |

---

## 2. 声明 → Rule 的映射规则（与 P-3 一致）

| 0.1 声明 | `Meaning.kind` / `layer` | `Composition.policy` 缺省 | `Subject.target` 缺省 | 代码落点 |
|---|---|---|---|---|
| `TABLE` / `SAVE TABLE` | `FACT` / declarative | `none`（EDB，不作代数合成） | `Table:<name>` | `rulebase.js` TABLE 段 |
| `RULE` 组（同名子句合并） | `DERIVE` / declarative | `union` | `Relation:<name>` | `rulebase.js` RULE 段 |
| `VIEW` | `DERIVE` / declarative | `union` | `Relation:<name>` | `rulebase.js` VIEW 段 |
| `CONSTRAINT` | `INVARIANT` / declarative | `union` | `State:<首个受约束谓词>` | `rulebase.js` CONSTRAINT 段 |
| `OPERATION` | `EFFECT` / operational | `none`（不参与声明层组合） | `State:<被写表>` | `rulebase.js` OPERATION 段 |
| `TYPE` / `ENUM` | 非 Rule → `Page.schema` | — | — | `rulebase.js` schema 段 |
| `COMMAND` | 非 Rule（调用接口）→ `Page.commands` | — | — | `rulebase.js` COMMAND 段 |

- L1 标注（`MODIFY` / `GATE` / `policy` / `tier` / `tie_break` / `stacking` / `refresh` / `lifecycle` / `when`）在 0.1 语法中无载体，由 `cases/*.json` 与 `fixtures/eval-cases.json` 的 sidecar 注入；**这是 L3 语法落位前的过渡输入，不是持久化格式**。
- 8 种 `RelationEdge` 由 `projectModel` 从 `depGraph`、约束引用、操作写表、同 Subject MODIFY 组确定性生成；`overrides`/`combines_with` 按稳定 `id` 排序建边。

---

## 3. 0.1 现有流水线 → Definition / Instance / Result 的对应关系

### 3.1 0.1 实际求值路径（冻结面，不改）

1. `src/host/api.js:createHost` / `Host.loadModel` → `src/core/loader.js:loadModel`（仅内存 flat model）。
2. `src/sema/analyzer.js:analyzeSystem` 输出 `strata` 与 `evalPlan`；`src/interp/eval.js:evalPlanOf` 按 `evalPlan` 逐层执行：
   - `runRuleFixpoint`（Horn 最小不动点，`solveGoals`）→ `derived[name]` 元组集合；
   - 视图求值（`evalAggregateCall` / `evalExpr` / `solveGoals`）；
   - 约束校验、`OPERATION` 事务与 `SAVE TABLE` 状态变更。
3. `src/host/api.js` 的 `query/table/objects/prove/explain/impact` 将上述内存结果按 API 契约返回；`src/persist/save.js` 仅落盘存档态（行 + contract + checksum），`src/persist/replay.js` 重放命令。

### 3.2 对应到三层（概念映射，非代码改动）

| 三层 | 0.1 中的对应物 | 差异 / 缺口（0.2 动机） |
|---|---|---|
| **Definition** | flat model（`tables/rules/views/constraints/operations`）+ `evalPlan` | 无 kind/policy/关系边/组合字段；`evalPlan` 是求值顺序，不是规则制品 |
| **Instance** | 事实表行（`TABLE` / `.chalkc` / `SAVE TABLE` 当前行）与 `ctx` 绑定 | 无「某条规则被激活的实例/层数/生命周期/适用条件」对象；D-04 暂不落盘 |
| **Result** | `derived` 元组集合 + `query/table` 行 + `prove` 证明树 | 无 `contributions / winners / blocked / provenance` 的有效值分解；组合语义靠手工表/视图模拟 |

### 3.3 从 0.1 事实生成 Instance 的映射约定（P-4 原型与未来实现的接口）

P-4 原型中 Instance 由夹具显式给出，以便独立验证组合代数；把 0.1 解释器接到 `evaluate()` 时，按以下确定性映射生成 Instance（**不猜语义、不按书写顺序**）：

1. 每条 `FACT` 表行 / `.chalkc` 内容行 → 对应 `FACT` 规则的集合成员实例（不作代数合成）；
2. 每条 `RULE` / `VIEW` 派生元组 → 对应 `DERIVE` 规则的 `union` 实例（`sourceRef` 回指规则与元组）；
3. 当规则经 L1 标注为 `MODIFY` / `GATE` 时，其满足 `when` 的每条推导结果 → 一条 `Instance{ruleId, subject, sourceRef, value/factor, stacks, lifecycleState, provenance}`；同一 `sourceRef` 重复施加按 `stacking` 展开层数；
4. `ATTACH` / `DETACH` / `EXPIRE` 来自操作层显式事件（`OPERATION` 的 `EFFECTS` 或存档态变化），按 `applyEvents` 传播失效并重算；
5. `EFFECT`（operational）不产生 Instance，其副作用仍由 0.1 操作层事务直接执行（勘误 E-14）。

---

## 4. 确定性、失败关闭与边界

- **书写顺序无关**：S5 `Rulebase` 按 `id` 排序、AST/子句集合用 `hashOrderFree`；S8 `Result` 全字段稳定排序，`canonicalStringify` 指纹；P-4 探针已实测 Instance/Rule/edge 逆序不改变 `resultFingerprint`。
- **静态 vs 求值期**：静态可判歧义由 S6 `checkRulebase`（17 号 SD-01…12）在装载期报；值依赖歧义由 S8 `evaluate` fail-closed 报 `E_OVERRIDE_TIE` / `E_INVARIANT`（沿用 0.1 码），无部分写入，与 0.1 事务语义一致。
- **不产生可落盘 IR**：S5–S8 全部是内存对象；`Rulebase` 是规则制品的结构投影，不是字节码/求值计划；`save` 存档格式与 104 错误码均不改（ADR-0023 / D-04 / D-05）。

---

## 5. 映射时发现的规格待裁定项（已由 M2 · P-6 [ADR-0024](../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md) 裁定）

| 编号 | 位置 | 现象 | Accepted 裁定口径 | 原型对齐 |
|---|---|---|---|---|
| **M-01** | 16 号 §5.1 步骤 3 vs §8 #3/#4 | §5.1 写 `max`/`min`：`acc := max(acc, ...)`（值级）；§8 打标 `max` 为 `base 100 + 候选最大 50 = 150`、`min` 为 `130`（贡献级） | **贡献级唯一口径**：先取候选极值再与 `acc` 合成（`acc + pick`）；§5.1 表述瑕疵以 §8 与 ADR-0024 为准 | `eval.js` 已删除 `opts.maxMinMode='value'` 双模式；`eval-probe.js` [5] 回归 `100 + max(30,50) = 150` |
| **M-02** | 17 号 SD-07「DETACH 必须配对 ATTACH」 | 0.1 单个规则组同时承载 attach/detach 两态；P-3 只能存 `lifecycle` 字段 | **0.2 内存事件配对**：`DETACH` 必须命中已激活 Instance，未配对报 `E_LIFECYCLE_INVALID`；不做规则声明级配对；前移检查留待未来 L3 另立 ADR | 与 `applyEvents` 现行实现一致；16 号 §11 / 17 号 §9 补注 |
| **M-03** | 16 号 §5.3 `cap(n)` + `refresh=ADD_STACK` | §5.3 同时写「最多 n 层」与「ADD_STACK 继续叠」 | **`cap(n)` 硬上限**；`ADD_STACK` 仅允许 `stacking=stack`，`cap(n)+ADD_STACK` 报 `E_STACKING_CONFLICT` | `check.js` SD-06/SD-10 收紧；夹具改 `stacking-stack-addstack`；`eval-probe.js` [5] 回归静态拒绝 |

> 交付形态同步裁定：0.2 采用**模式库 + 静态检查器，不新增语言语法**（ADR-0024 决定 1）；6 个提案码只留在 L2 检查器，不进 0.1 规范 104 码。

---

## 6. 验收对照（P-7）

1. 覆盖 0.1 现有流水线（S1–S4 + `evalPlanOf`/`runRuleFixpoint`/Host API）与 P-3/P-4 原型（S5–S8），每段给出输出结构与代码落点；
2. 明确 `LoadModel`、Host API 21 方法、`save` 均只产生内存对象或存档态，不产生可落盘执行 IR；
3. 三层定义与 0.1 对应物、缺口逐项对齐；
4. 三条规格待裁定项如实登记，不自行改 16 号 v1 或 17 号 v1；
5. 不改 0.1 冻结面（规范 164 条款、104 错误码、存档格式、Host API、run-all 20 项）。
