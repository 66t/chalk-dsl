# CHALK Rule 数据结构（L1 概念规格 · v1）

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

> **状态：v1 定稿（2026-12-29）**。依据项目负责人 2026-12-29 批准：决策门 D-01…D-09 按 [CHALK-0.2-PLAN](../../../history/CHALK-0.2-PLAN.md) §5 建议默认执行（D-02 为「先修订后接受」）。本文件是 **kind / policy / Rule 五元组 / 关系边 / 三层 / 组合代数**的唯一权威表。
> **边界**：只做**概念与规范层（L1）**；不改运行时、不改 0.1 冻结面、不新增 `.chalk` 语法。L2 结构投影原型（M1 · P-3）与 L3 语言语法（M2 · P-6 决策门之后）另行立项；落盘执行 IR 仍被 [ADR-0001](../../../../adr/0001-C1-interpreter-not-compiler.md) 禁止（[ADR-0021](../adr/0021-rule-artifact-vs-execution-ir.md) 已 Accepted）。
> **来源**：[ADR-0021](../adr/0021-rule-artifact-vs-execution-ir.md)（Accepted）、[ADR-0022](../adr/0022-page-rulebase-structure.md)（Accepted）、[CHARTER](../../../../CHARTER.md) 五公理、[CHALK-0.2-PLAN](../../../history/CHALK-0.2-PLAN.md) §2、[静态消歧与错误码提案](17-RULE-STATIC-DISAMBIGUATION.md)。
> **证据**：[composition-bench](../../../../research/composition-bench/README.md) 10 类 12 例在 0.1 现有语义下的实跑（10 pattern / 1 unsupported / 1 partial），逐例打标见 §9。

---

## 0. 一页纸

CHALK 0.1 的四构件（`RULE` / `VIEW` / `CONSTRAINT` / `OPERATION`）已实现「基础规则由统一语言描述、由同一运行时解释执行」，但**规则本身还不是有类型的语义对象**：没有种类维度、没有规则间关系、没有组合策略、没有 Definition/Instance/Result 分离。这是规则组合难以成为一等语义的根因。

0.2 把 `Rule` 建为可组合、可裁决、可溯源的一等数据结构：

- **一条 DSL 规则声明 → 一份确定的规则数据结构**（类比 `CREATE TABLE` 建出一张表）；
- **解释器在 Rule 数据结构上求值**：`Definition → Instance → Result`；
- **歧义在装载期/静态期消灭**：要么唯一归约，要么直接报语义错误（[17 号](17-RULE-STATIC-DISAMBIGUATION.md)）；**绝不把书写顺序当默认语义**。

本稿字段是「三反例 + 12 例基准」所需的最小集；每个字段都有案例支撑。

---

## 1. 单一权威 kind 目录（D-01）

`Meaning.kind` 只有以下 **6 类**（全仓唯一权威表；旧口径映射见 §1.1）：

| kind | layer | 人的语义 | 0.1 载体 | 允许的 `policy` | 参与声明层组合 |
|---|---|---|---|---|---|
| `FACT` | declarative | 基础事实（EDB：表行 / 内容） | `TABLE` 行 / `.chalkc` | `none` / `union` | 否（仅集合成员关系，不做代数合成） |
| `DERIVE` | declarative | 派生事实（Horn/Datalog 谓词） | `RULE` / `VIEW` | `union` | 是（同名/同 Subject 并集，顺序无关） |
| `MODIFY` | declarative | 数值/状态修饰：加值、乘倍率、夹紧/封顶、覆盖 | **0.1 无原生**（表+视图+规则手工模拟） | `add` / `mul` / `max` / `min` / `override` | 是（§5 组合代数） |
| `GATE` | declarative | 准入/禁入判定：可用、不可用、互斥、禁止 | `RULE`（如 `CanUseSkill`）/ `CONSTRAINT` | `union` / `forbid` / `mutex` | 是（判定集合；禁入/互斥优先于准入） |
| `INVARIANT` | declarative | 不变量约束：必须成立的底线 | `CONSTRAINT` | `union`（求值时逐条校验） | 否（校验，不产生值） |
| `EFFECT` | operational | 状态转移/副作用 | `OPERATION` 的 `EFFECTS` | 不适用 | 否（由操作层显式顺序承载） |

**layer 派生规则**（强约束，不可单独覆盖）：`EFFECT → operational`；其余五类 → `declarative`。声明层解集与书写顺序无关；操作层顺序由 `OPERATION` 显式序列承担，**不得回流为声明层的隐式覆盖顺序**（勘误 E-14）。

### 1.1 与旧口径的映射

| 旧口径 | 映射到唯一 kind 目录 |
|---|---|
| **四构件**（`RULE` / `VIEW` / `CONSTRAINT` / `OPERATION`） | `RULE` → `DERIVE`（派生）/ `GATE`（准入判定）/ `MODIFY`（修饰计算，0.1 需手工模拟）；`VIEW` → `DERIVE`；`CONSTRAINT` → `INVARIANT`（不变量）/ `GATE`（准入禁入判定）；`OPERATION` → `EFFECT` 的载体（`COMMAND` 是调用接口，不是规则） |
| **CHARTER §6 七类**（属性定义 / 派生 / 修饰 / 状态约束 / 操作许可 / 状态转移 / 事件响应） | 属性定义 → `FACT` + `DERIVE`；派生 → `DERIVE`；修饰 → `MODIFY`；状态约束 → `INVARIANT`；操作许可 → `GATE`；状态转移 → `EFFECT`；事件响应 → **未建模**（0.1 无事件/PHASE，0.2 不引入） |
| **原 16 号五类**（`FACT / DERIVE / MODIFY / GUARD / EFFECT`） | `FACT / DERIVE / MODIFY / EFFECT` 保留；`GUARD` 拆为 `GATE`（准入/禁入）与 `INVARIANT`（不变量）——与负责人原话的四类规则种类（派生事实 / 修饰 / 准入 / 不变量）一致 |

### 1.2 `policy` 权威枚举（闭合）

`Composition.policy` 只有 **9 个取值**：

`none` | `union` | `add` | `mul` | `max` | `min` | `override` | `forbid` | `mutex`

- **`Conditional` / `Stacking` / `Lifecycle` 不是 `policy`**：分别由 `Applicability.when`、`Composition.stacking`、`Composition.lifecycle` 字段承载（CHARTER §6 旧 CombinePolicy 行以此表为准，见 [CHARTER](../../../../CHARTER.md) §6）。
- 每种 `kind` 只允许上表声明的 policy 子集（§1）；越界组合在装载期报 `E_POLICY_CONFLICT`（提案，见 17 号）。
- `FACT` 的 `policy` 只为 `none`/`union`（EDB 标记，D-07）。
- 禁止把 `add`/`mul` 等写成通用函数调用；它们的语义由 §5 的组合代数固定。

---

## 2. Rule 五元组（字段表 · 定稿）

`Rule` = `Identity` + `Subject` + `Applicability` + `Meaning` + `Composition`（五元组），外加 `Provenance`（溯源，独立但非五元组之一）。

| 元组 | 字段 | 取值 / 类型 | 说明 | 状态 |
|---|---|---|---|---|
| **Identity** | `id` | `RuleId`（稳定字符串，如 `combat.crit_damage` / `R12`） | 唯一标识；同 page 内不得重复（`E_RULE_ID_DUPLICATE`） | 定稿 |
| | `version` | Int | 规则版本；语义变更须与 `systemVersion` 协同（ADR-0023 / D-05） | 定稿 |
| | `page` | `PageId` | 所属规则页（§4） | 定稿 |
| **Subject** | `target.kind` | `Table \| Row \| Attribute \| Relation \| Action \| State` | 作用对象槽位；**不硬编码领域词** | 定稿 |
| | `target.key` | String | 具体槽位键（如 `Hero.atk`、`CanUseSkill`） | 定稿 |
| **Applicability** | `when` | `PredicateExpr`（缺省 `true`） | 声明式适用条件；可含量化/存在性；求值点固定（装载或求值时一次），不猜上下文 | 定稿 |
| | `window` | `ScopeSpec`（缺省 `ALWAYS`） | 生效窗口；**0.2 仅作元数据**，不引入事件/时间调度（LIM-06） | 定稿 |
| **Meaning** | `kind` | 6 类（§1） | 语义种类 | 定稿 |
| | `layer` | `declarative \| operational` | 由 `kind` 派生（§1） | 定稿 |
| | `spec` | `MeaningSpec` | 含义本体：常量 / 公式 / 关系头 / 校验表达式 | 定稿 |
| **Composition** | `policy` | 9 值（§1.2）；缺省见 [17 号](17-RULE-STATIC-DISAMBIGUATION.md) SD-01（`MODIFY` 必须显式） | 多来源命中同一 Subject 的合成代数（§5） | 定稿 |
| | `tier` | Int（缺省 `0`） | 组合层级（**非执行顺序**）：跨 tier 按升序偏序合成；同 tier 由 `policy`+`tie_break` 决定；须静态无环（§5.5） | 定稿 |
| | `tie_break` | `error \| explicit_rank \| deterministic_id`（缺省 `error`） | `policy=override` 并列消解策略（§5.2） | 定稿 |
| | `rank` | Int?（`tie_break=explicit_rank` 时必填） | 同 Subject 同 tier 内唯一；重复/缺失按 `E_OVERRIDE_TIE` | 定稿 |
| | `stacking` | `none \| stack \| cap(n)`（缺省 `none`） | 叠加：`cap(n)` 最多 n 层；`stack` 无上限 | 定稿 |
| | `refresh` | `ADD_STACK \| REFRESH \| IGNORE`（缺省 `REFRESH`） | `cap(n)` 达上限时重复施加的行为 | 定稿 |
| | `lifecycle` | `PERSISTENT \| ATTACH \| DETACH \| EXPIRE`（缺省 `PERSISTENT`） | 附着/移除/过期（§5.4） | 定稿 |
| | `ttl` | `ScopeSpec?`（缺省 null） | 生命周期作用域（与 `window` 呼应；0.2 仅作元数据/原型字段） | 定稿 |
| | `orderIndependence` | `true`（强制） | **仅声明层**；解集与书写顺序无关，恒为真 | 定稿 |
| **Provenance** | `source` | `{file, span:[start,end]}` | 回指源码/模块/模板展开链 | 定稿 |
| | `expandChain` | `[TemplateId]` | 模板/宏展开链（若经展开而来） | 定稿 |

---

## 3. 规则归因与关系边（RelationEdge · 8 种）

每条 `RelationEdge` = `{from, to, edge}`：

| edge | 含义 | 与相邻边的边界 |
|---|---|---|
| `depends_on` | 派生依赖（有效攻击力依赖基础攻击力） | 引用式依赖；被依赖者失效触发重算 |
| `derives` | 派生产出（`depends_on` 的反向边） | — |
| `modifies` | 修饰（装备/状态修饰属性） | 指向被修饰的 Subject |
| `overrides` | 覆盖（高 tier 取代低 tier 的取值） | 必须与 `tier` 配合；同 tier 走 `tie_break` |
| `excludes` | **互斥**：两个状态/规则不可共存 | 冲突由约束/校验拒绝（`E_INVARIANT` 层级或装载期静态报错） |
| `blocks` | **禁止/拦截**：单向禁止某效果或准入 | 禁止优先于准入；被挡者进 `Result.blocked`（原因 `forbid`） |
| `constrains` | 受哪条不变量约束 | 指向 `INVARIANT` 规则 |
| `combines_with` | 同 Subject 聚合（加法/乘法/取最值/覆盖） | 同 Subject 同 tier 的聚合关系 |

`RelationEdge` 是静态冲突检查（装载期）与失效传播（`DETACH` 触发重算）的依据，被 §5 的组合代数与 §6 的 `Result` 引用。

---

## 4. 规则页与规则库（Page / Rulebase）

- **`Rule`（规则记录）**：最小语义单元（§2）。
- **`Page`（规则页）**：按机制或系统聚合的一组 `Rule`（如「战斗伤害页」「状态词条页」）；支持局部启用/禁用、版本冻结、影响分析。
- **`Rulebase`（规则库）**：跨页装配的权威规则制品，可落盘、可 diff、可做静态冲突检查；**严格区分于内存中的求值计划/执行态**（守 ADR-0001/0021：禁落盘执行 IR）。

三层都是「规则制品」；L2 只做内存结构投影（ADR-0022），L3 语法后置。

---

## 5. 组合代数与确定性

### 5.1 同 Subject 组合算法（tier 升序管线）

对同一 `Subject` 的全部声明层规则：

1. 按 `tier` 升序分组；**同 Subject 同 tier 的规则必须使用同一 `policy`**，否则装载期报 `E_POLICY_CONFLICT`（不猜先后）。
2. 每组内按 `policy` 归约：
   - `union` / `none`：并集/集合成员（`DERIVE`/`GATE`/`INVARIANT`）；
   - `add`：Σ 贡献值；
   - `mul`：Π 因子（因子与单位显式，不再靠 `/10000` 约定；比例字段 `ratio/scale` 属 L3 语法，L1 规定其为显式字段而非隐含约定）；
   - `max` / `min`：取最值（并列值相同则不冲突，`winners` 按稳定 id 列出全部并列者）；
   - `override`：取高优先者的值；同 tier 并列按 `tie_break`（§5.2）；
   - `forbid`：禁止优先——若任一 forbid 命中，则该 Subject 的结果为「禁止」并记入 `Result.blocked`；
   - `mutex`：互斥对不可共存；冲突由不变量/校验拒绝（`E_INVARIANT` 层级）或装载期静态报错。
3. 跨 tier 合成：低 tier 先，高 tier 后；每 tier 的归约结果作为输入作用于累加器 `acc`：
   - `add`：`acc := acc + Σ`；`mul`：`acc := acc × Π`；`max`：`acc := max(acc, ...)`；`min`：`acc := min(acc, ...)`；`override`：`acc := 胜出值`；
   - `forbid`：命中则整个 Subject 结果被禁止（`blocked` 说明原因）；
   - `union`：集合并入。
4. **空集语义不做隐藏兜底**：`add` 无来源 = 无贡献（`acc` 保持基础值，`contributions=[]`）；`mul` 无因子 = 不施加；`max/min` 无候选 = 无结果；是否给默认值由规则显式声明，不由解释器猜。
5. `Definition` 的每条规则贡献都进入 `Result.contributions`（§6）；任何一步都不依赖书写顺序、文件名顺序、声明先后或对象遍历顺序。

### 5.2 覆盖并列（`tie_break`，D-03 默认 `error`）

`policy=override` 且同 Subject、同 tier 出现**不同值的多条规则**时：

- `tie_break=error`（**默认**）：装载期可静态判定并列 → 报 `E_OVERRIDE_TIE`；仅运行期可判（值依赖）→ 求值报错，`Result.blocked` 列出并列 `ruleId`。绝不按书写顺序覆盖。
- `tie_break=explicit_rank`：按显式 `rank` 取唯一；`rank` 重复或缺失 → `E_OVERRIDE_TIE`。
- `tie_break=deterministic_id`：按稳定 `id` 字典序确定性取一（非书写顺序）。

### 5.3 叠加层数（`stacking`）

- `stack`：`Instance.stacks` 逐层计数，每层贡献显式（值 × 层数或每层独立贡献）；无上限。
- `cap(n)`：最多 n 层；达上限后的重复施加按 `refresh`：`ADD_STACK` 继续叠 / `REFRESH` 刷新时长并封顶 / `IGNORE` 忽略（缺省 `REFRESH`）。
- `none`：不叠层，重复施加视为刷新（不增加层数）。

0.1 无法原生表达层数上限与刷新（详见 [composition-bench](../../../../research/composition-bench/README.md) 的 `stacking` 与 `override-tie` 标注）。

### 5.4 移除重算（`lifecycle`）

`lifecycle`（`ATTACH`/`DETACH`/`EXPIRE`）+ `ttl` 驱动 `Instance` 增删；`DETACH` 触发沿 `RelationEdge(depends_on / modifies / derives)` 的失效传播，重算相关 `Result` 并更新 `provenance`。被移除的贡献不得残留（`Result.contributions` 为空）。

### 5.5 层级 `tier`（静态偏序）

`tier` 表达「谁在组合上高于谁」，**不是执行顺序**。跨 tier：低 tier 先合成、高 tier 覆盖/再合成；同 tier：走 `policy` 代数，并列由 `tie_break` 决。`tier` 必须构成**静态可判定的无环偏序**（装载期拓扑检查）；出现环或不可判定（如显式 `higher_than` 相对偏序成环）→ 报 `E_TIER_CYCLE`。数字 tier 天然无环；相对偏序的成环检测规则与错误码见 [17 号](17-RULE-STATIC-DISAMBIGUATION.md)。

### 5.6 语义确定性检查（七项，与 17 号对应）

语法结构唯一；标识符引用唯一；类型推导唯一；规则种类明确；组合方式明确；求值顺序明确；不按上下文猜设计意图。

---

## 6. 三层求值分离（Definition / Instance / Result）

| 层 | 含义 | 关键字段 |
|---|---|---|
| **Definition** | 规则声明与组合策略 | §2 的 `Rule` 集合 + §3 的 `RelationEdge` + §4 的 `Page/Rulebase` |
| **Instance** | 当前存档/上下文下激活的规则实例 | `{ruleId, subject, sourceRef, stacks, params, lifecycleState}` |
| **Result** | 有效值/有效结论 + 来源解释树 | `{value, contributions[], winners[], blocked[], provenance}` |

- **D-04：`Instance` 暂不落 `SAVE TABLE`** —— M1 原型内存态为主；是否落盘留待后续 ADR，且必须与 D-05 / ADR-0023 的版本契约联动。
- `Result.contributions[]` 逐条给出「哪条规则的哪种修饰贡献了多少」；`winners[]` 给覆盖胜出者；`blocked[]` 给被互斥/禁止/条件未满足挡下者及原因（`forbid` / `mutex` / `tie` / `condition` / `cap`）；`provenance` 给来源分解树（回指 ruleId 与 source span）。`EFFECT`（operational）不产生 `Instance`，其副作用由操作层事务直接执行。
- **D-05：`Result` 与 `provenance` 在 0.2 只做只读原型（P-5）**，不改变 0.1 Host API 既有方法语义、不加冻结面方法。
- 三层不得坍缩为单一字段。

---

## 7. 决策点 D1–D12（v1 结论）

| ID | 决策 | v1 结论（2026-12-29 批准，D-02 先修订后接受） | 影响 |
|---|---|---|---|
| D1 | `override.tie_break` 默认值 | `error`（D-03 批准） | 并列默认报错，不按书写顺序 |
| D2 | `Meaning.kind` 枚举 | **六类**（D-01 批准）：`FACT / DERIVE / MODIFY / GATE / INVARIANT / EFFECT` + `layer` 派生 | 影响基准打标与 L2 投影 |
| D3 | `Composition` 形态 | L1 内嵌于统一 `Rule` 记录；L3 是否另设 `MODIFIER` 等关键字留 M2/P-6 决策（本稿不写语法） | 不影响 0.1 冻结面 |
| D4 | `Instance` 落盘 | **否**（D-04 批准）：M1 原型内存态为主，后续另立 ADR 且联动 D-05 | 存档格式/重放/迁移 |
| D5 | `Result.provenance` 落地 | 仅只读原型（P-5），不改 0.1 Host API 语义 | 可解释性交付节奏 |
| D6 | `effect` 归属 | 纳入 `Rule` 但 `layer=operational`，不参与声明层 `policy` 解集合并（E-14） | 声明/操作两层分离 |
| D7 | `fact` 边界 | 算 `kind` 但标 EDB、`policy` 仅 `none/union`、不作代数合成 | 规则 / 数据边界 |
| D8 | `tier` 语义 | 静态偏序、无环可判定；环/不可判定 → `E_TIER_CYCLE`（D-03 批准） | 优先级可判定，不退化为执行顺序 |
| D9 | **同 Subject 同 tier 混合 policy** | 报 `E_POLICY_CONFLICT`（装载期）；不同 tier 才允许跨 policy 管线（§5.1） | 闭合「跨 policy 合成」缺口 |
| D10 | **`refresh` 缺省值** | `REFRESH`（封顶并刷新时长） | 叠加达上限行为确定 |
| D11 | **空集/无修饰默认值** | 不做隐式兜底；由规则显式声明；`Result` 如实给出空贡献 | 消除「空集约定」 |
| D12 | **`tie_break=deterministic_id`** | 合法但非默认；排序键为稳定 `id`（非源码位置/书写顺序） | 确定性回退可审计 |

> D9–D12 是 P-1 为闭合 5.1 组合代数新增的定稿结论（均落在 [17 号](17-RULE-STATIC-DISAMBIGUATION.md) 的消歧清单中）；未改动 0.1 冻结面，L2/L3 实现仍待 M1/M2 证据与 ADR。

---

## 8. 12 例 WP1 基准逐例打标（验收：12/12 可按字段唯一标注）

> 案例文件：`docs/research/composition-bench/cases/<name>/`（`system.chalk` + `content.chalkc`）；0.1 判定沿用 [composition-bench README](../../../../research/composition-bench/README.md)（10 pattern / 1 unsupported / 1 partial）。下表的 `Subject` / `Meaning.kind` / `Composition` 是**目标语义标注（L1）**，不是「0.1 已原生支持」。

| # | 案例 | Subject | Meaning.kind | layer | Composition（policy / tier / tie_break / stacking / lifecycle） | RelationEdge | Result 关键字段 | 0.1 载体与判定 |
|---|---|---|---|---|---|---|---|---|
| 1 | `add` | `Attribute Hero.atk` | `MODIFY` | declarative | `add` / 0 / — / none / PERSISTENT | `modifies`、`combines_with` | `value=150`；`contributions=[+20,+30]`；无来源兜底不隐式 | Modifier 表 + Sum 视图 + 3 规则；pattern |
| 2 | `mul` | `Attribute Hero.atk` | `MODIFY` | declarative | `mul` / 0 / — / none / PERSISTENT | `modifies`、`combines_with` | `value=300`；因子与单位显式（`ratio/scale`） | PRODUCT 视图（`/10000` 约定）+ 3 规则；pattern |
| 3 | `max` | `Attribute Hero.atk` | `MODIFY` | declarative | `max` / 0 / — / none / PERSISTENT | `modifies`、`combines_with` | `value=150`；`winners=[候选30,50中的最大者]` | MAX 视图 + 3 规则；pattern |
| 4 | `min` | `Attribute Hero.atk` | `MODIFY` | declarative | `min` / 0 / — / none / PERSISTENT | `modifies`、`combines_with` | `value=130`；`winners=[最小候选]` | MIN 视图 + 3 规则；pattern |
| 5 | `override-tie` | `Attribute Hero.atk` | `MODIFY` | declarative | `override` / 0 / **`error`** / none / PERSISTENT | `overrides`、`excludes` → `combines_with` | `blocked=[并列 ruleId]`；装载期可判 `E_OVERRIDE_TIE` | Top/Pick 视图产多行、**静默多解**；**unsupported** |
| 6 | `mutex` | `State AppliedState(hero,state)` | `GATE` + `INVARIANT` | declarative | `mutex` / 0 / — / none / PERSISTENT（不变量 `union`） | `excludes`、`constrains` | 冲突 `E_INVARIANT`；`blocked=[state2, 原因 mutex]` | 2 静态表 + 存档表 + 约束 + 2 操作/命令；pattern |
| 7 | `forbid` | `Action ApplyModifier` / `Attribute Hero.atk` | `GATE`（`forbid`） | declarative | `forbid` / 0 / — / none / PERSISTENT | `blocks` | seal 后 `value=100`；`blocked=[来源 seal, 原因 forbid]` | 规则内 `sealed` 分支 + 2 操作/命令；pattern |
| 8 | `conditional` | `Attribute Hero.atk` | `MODIFY`（`GATE` 条件） | declarative | `add` / 0 / — / none / PERSISTENT；`when: hp < 50` | `modifies` | `value=120`（hero1）；hero2 条件不满足 → `blocked` 记 `condition` | Modifier + HeroState 视图 JOIN + 3 规则；pattern |
| 9 | `stacking` | `Attribute Hero.atk` | `MODIFY` | declarative | `add` / 0 / — / **`stack`（无上限；cap(n) 演示 `REFRESH`）** / PERSISTENT | `modifies`、`combines_with` | `value=140`（4 层）；`Instance.stacks=4`；每层一条 contribution | 每层一行 + SUM 视图 + 3 规则；cap/刷新无原生；pattern |
| 10 | `removal-recalc` | `Attribute Hero.atk` | `MODIFY` | declarative | `add` / 0 / — / none / **`ATTACH`→`DETACH`**、`ttl` | `modifies` → `depends_on` | attach→150、detach→100；`provenance` 随重算更新；移除后无残留贡献 | 存档表布尔列 + 2 规则 + 2 操作/命令；**partial**（无贡献分解；prove 赋值型已由 M0 F-2 修复） |
| 11 | `priority` | `Attribute Hero.atk` | `MODIFY` | declarative | `override` / **tier=1 与 5** / `error` / none / PERSISTENT | `overrides` | `value=250`（tier 5 胜出）；`winners=[tier5]`；`blocked=[tier1 被覆盖]` | priority 数据列 + 2 视图 + 3 规则；pattern（优先级是数据约定） |
| 12 | `add-mul` | `Attribute Hero.atk` | `MODIFY` | declarative | **tier 0 `add` + tier 1 `mul`**（跨 policy 管线）/ — / none / PERSISTENT | `modifies`、`combines_with` | hero1 `value=360`；`contributions` 按 tier 列出加值与两因子 | 1 表 + 2 视图 + 6 规则（先加后乘写死）；pattern |

**打标唯一性说明**：每例的 `Meaning.kind` 由规则体语义唯一决定（数值修饰→`MODIFY`；准入/互斥/禁止→`GATE`；底线约束→`INVARIANT`；派生谓词→`DERIVE`）；`policy` 由「多来源如何合成」唯一决定；`tier` 仅在需表达「先加后乘」「优先级高低」时非零。若有第二人给出不同标注，按 [17 号](17-RULE-STATIC-DISAMBIGUATION.md) §5 的冲突记录流程处理，不降低标注精度。

---

## 9. L2 / L3 边界与不做

- **本稿是 L1**：不改 `src/`、不改 0.1 冻结面、不引入执行 IR/字节码（ADR-0001/0021）。
- **L2（M1 · P-3）**：内存 `Rule/RelationEdge/Page/Rulebase` 结构投影，可检查、可静态冲突检查、可影响分析；不落盘、非执行 IR。
- **L3（M2 · P-6 决策）**：显式修饰/组合关键字语法须另立 Accepted ADR；结论允许是「不新增语法，留在模式库 + 检查器」；本稿不新增任何 `.chalk` 语法。
- **排除**：动作/实时调度/动画/物理；内置 PHASE/事件/定时器/游戏概念关键字；Dota 2 机制一比一复刻（仅作参照）。

---

## 10. 验收判据（本稿成立标志）

1. §1–§6 规格表自洽；kind / policy / 术语与 [CHARTER](../../../../CHARTER.md) §6 统一表一致、无同义混用；
2. WP1 12 例全部按 §8 唯一标注（12/12）；
3. 三反例在 [composition-bench](../../../../research/composition-bench/README.md) 实跑通过并给出「直接/绕过/不可表达」判定；
4. L2/L3 明确标注为后置，0.1 冻结面零改动；
5. 静态消歧规则与错误码提案见 [17-RULE-STATIC-DISAMBIGUATION.md](17-RULE-STATIC-DISAMBIGUATION.md)；ADR-0021/0022 Accepted，决策记录见 `DECISION_LOG.md`。

---

## 11. P-6 裁定补注（2026-12-29，[ADR-0024](../adr/0024-p6-modifier-composition-delivery.md) Accepted）

本补注只登记 M2 · P-6 决策门对表述歧义的裁定，不改写 v1 §1–§8 的字段表、12 例打标与 0.1 判定，也不新增 `.chalk` 语法：

| 项 | 裁定 | 对本文的影响 |
|---|---|---|
| **M-01**（§5.1 步骤 3 vs §8 #3/#4） | **贡献级为唯一口径**：`max/min` 先在本 tier 候选贡献中取极值，再与 `acc` 合成（`acc + pick`；`acc === null` 保持 `null`） | §5.1 步骤 3 的 `acc := max(acc, ...)` / `min(acc, ...)` 判定为与 §8 冲突的表述瑕疵，以 §8 打标（150/130）与 ADR-0024 为准；`eval.js` 已删除 `opts.maxMinMode='value'` 双模式 |
| **M-03**（§5.3 `cap(n)` + `ADD_STACK`） | **`cap(n)` 是硬上限**；`refresh=ADD_STACK` 仅允许 `stacking=stack`，`cap(n)+ADD_STACK` 报 `E_STACKING_CONFLICT` | §5.3「`cap(n)`：`ADD_STACK` 继续叠」判定为与「最多 n 层」冲突的表述，以硬上限 + `blocked[cap]` 为准；17 号 SD-06/SD-10 同步收紧 |
| **M-02**（§5.4 / 17 号 SD-07） | 0.2 保持内存 Instance 事件配对，未配对 `DETACH` 报 `E_LIFECYCLE_INVALID`；配对检查前移留待未来 L3 另立 ADR | 与 §5.4 现行实现一致；§9 的 L3 条款保持后置 |

交付形态一并确认：0.2 采用**模式库 + 静态检查器，不新增语言语法**（ADR-0024 决定 1）。后续落地：模式库三套示例（属性/技能/状态）+ 模板 + `checkRulebase` 接入见 [prototypes/rule-model/patterns/](../../../../../prototypes/rule-model/patterns/README.md)；有效值来源解释收口见 [prototypes/rule-model/EXPLAINABILITY.md](../../../../../prototypes/rule-model/EXPLAINABILITY.md)。
