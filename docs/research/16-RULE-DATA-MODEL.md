# CHALK Rule 数据结构（L1 概念规格 · 0.2 草案）

> **状态：DRAFT / 0.2 主线草案（WP7 · BL-51）**。本文件只做**概念与规范层（L1）**的字段定义，**不改运行时、不碰 0.1 冻结面**；L2 结构投影（内存可检查的 Rule/Page/Rulebase 视图）与 L3 语言语法（显式修饰声明、组合算子关键字）须在 ADR 确认后另行立项，不在本稿内定稿。
>
> **口径提示（2026-12-29）**：本稿 §8 中 D2/D6/D7/D8 写的「已定」为上一轮草案表述，尚未获项目负责人批准（见 ROUND_0002 B1 与 [CHALK-0.2-PLAN](../CHALK-0.2-PLAN.md) §5 决策门 D-01/D-02）；其中 kind 目录存在「四构件 / CHARTER §6 七类 / 本稿五类」口径分歧，收敛提案（六类 `FACT/DERIVE/MODIFY/GATE/INVARIANT/EFFECT`）见 0.2-PLAN §2.1–§2.2，落地由 P-1 负责写回本文件 v1。
>
> **来源**：[ADR-0021](../adr/0021-rule-artifact-vs-execution-ir.md)（规则制品 vs 执行 IR）、[ADR-0022](../adr/0022-page-rulebase-structure.md)（Page / Rulebase 三层结构）、[CHALK-0.2-PLAN](../CHALK-0.2-PLAN.md) §2、[CHARTER](../CHARTER.md) 五公理。
> **证据**：[composition-bench](composition-bench/README.md) 三反例（覆盖并列 / 叠加层数 / 移除重算）在 0.1 现有语义下的实跑标注。本稿字段的"稀缺三簇"（`override.tie_break` / `stacking` / `Lifecycle+Result`）即由这三例反向证成。

---

## 0. 一页纸

CHALK 0.1 的四构件（`RULE` / `VIEW` / `CONSTRAINT` / `OPERATION`）已实现「基础规则由统一语言描述、由同一运行时解释执行」，但**规则本身还不是有类型的语义对象**：没有种类维度、没有规则间关系、没有组合策略、没有 Definition/Instance/Result 分离。这是规则组合难以成为一等语义的根因。

0.2 要把 `Rule` 建为可组合、可裁决、可溯源的一等数据结构。核心判据仍是 CHARTER：**声明层与书写顺序无关，任何歧义必须在装载期/静态期消灭（唯一归约或直接报错），绝不把"碰巧按书写顺序覆盖"当成默认语义。**

本稿的字段是"能承载三反例所需信息的最小集"，不是完整产品模型；每个字段标注「稳健 / 待定」，待定项见 §8 决策点。

---

## 1. Rule 五元组（L1 规格）

`Rule` = `Identity` + `Subject` + `Applicability` + `Meaning` + `Composition`（五元组），外加 `Provenance`（溯源，独立但非五元组之一）。

| 元组 | 字段 | 取值 / 类型 | 说明 | 状态 |
|---|---|---|---|---|
| **Identity** | `id` | `RuleId` | 稳定标识（如 `combat.crit_damage`） | 稳健 |
| | `version` | Int | 规则版本（`systemVersion` 变更须升级，见 ADR-0018 §14.1） | 稳健 |
| | `page` | `PageId` | 所属规则页（见 §3） | 稳健 |
| **Subject** | `target.kind` | `Table \| Row \| Attribute \| Relation \| Action \| State` | 作用对象槽位（表/行/主键/属性/关系/动作/状态），**不硬编码"英雄/技能"等领域词** | 稳健 |
| | `target.key` | String | 具体槽位键（如 `Hero.atk`、`CanUseSkill`） | 稳健 |
| **Applicability** | `when` | `PredicateExpr` | 适用条件（声明式、顺序无关；可含量化/存在性），承载 0.1 的 Horn 子句体 | 稳健 |
| | `window` | `ScopeSpec` | 生效窗口/生命周期（默认 `ALWAYS`），与 `compose.ttl` 呼应 | 待定 |
| **Meaning** | `kind` | `FACT \| DERIVE \| MODIFY \| GUARD \| EFFECT` | 语义种类，见 §1.1 | 稳健 |
| | `layer` | `declarative \| operational` | 所属层：声明层（fact/derive/modify/guard）参与解集；操作层（effect）不参与解集合并 | 稳健 |
| | `spec` | `MeaningSpec` | 含义本体：常量 / 公式 / 关系头 / 校验表达式 | 稳健 |
| **Composition** | `policy` | `union \| add \| mul \| max \| min \| override \| forbid \| mutex` | 多来源命中同一 Subject 的合成代数，见 §5 | 稳健 |
| | `tier` | Int（静态偏序） | 组合层级（**非手写执行顺序**）；跨 tier 由偏序决定、同 tier 走 `policy`+`tie_break`，须**静态可判定无环**，见 §5.5 | 待定 |
| | `tie_break` | `error \| explicit_rank \| deterministic_id` | `policy=override` 并列消解策略，见 §5.1 | 待定 |
| | `stacking` | `none \| cap(n) \| stack` | 叠加：`cap(n)`=最多 n 层、`stack`=无上限逐层叠，见 §5.2 | 待定 |
| | `ttl` | `ScopeSpec?` | 生命周期/作用域（回合/状态若涉及，显式声明而非暗藏） | 待定 |
| | `orderIndependence` | `true`（强制） | **仅声明层**：解集与书写顺序无关，恒为真；操作层 effect 的顺序由 `OPERATION` 显式序列承担 | 稳健 |
| **Provenance** | `source` | `{file, span:[start,end]}` | 回指源码/模块/模板展开链，用于溯源 | 稳健 |
| | `expandChain` | `[TemplateId]` | 模板/宏展开链（若经展开而来） | 待定 |

### 1.1 Meaning.kind × layer 与 0.1 构件的对应

| kind | layer | 语义 | 0.1 载体 | 备注 |
|---|---|---|---|---|
| `FACT` | declarative | 基础事实（EDB） | `TABLE` 行 / `content` | **不参与组合**：`policy` 仅 `union/none`，不作代数合成；与"数据"区分但可被统一寻址 |
| `DERIVE` | declarative | 派生事实（IDB，Horn/Datalog 谓词） | `RULE` / `VIEW` | 求值得事实元组 |
| `MODIFY` | declarative | 数值/状态修饰（加值、乘倍率、夹紧/封顶、覆盖） | 0.1 无（用户以表+视图手工建模） | 0.2 关键缺口 |
| `GUARD` | declarative | 准入/禁入 + 不变量约束（合并原 GATE + INVARIANT） | `RULE`（如 `CanAttack`）/ `CONSTRAINT` | 约束性判定，不产生新值 |
| `EFFECT` | operational | 操作效果（状态转移 / 副作用） | `OPERATION` 的 `EFFECTS` | **操作层**：不参与声明层 `policy` 解集合并；由 `OPERATION` 显式序列承载顺序 |

> `layer` 随 `kind` 派生并强约束：`EFFECT` → `operational`，其余 → `declarative`。声明层解集与书写顺序无关（CHARTER §3 / 勘误 E-14）；`OPERATION` 是 `EFFECT` 规则的操作载体，其顺序由操作层显式表达，**不得回流为声明层的隐式覆盖顺序**。

---

## 2. 规则归因与关系边（RelationEdge）

没有边的规则集合只能靠人脑记冲突。每条 `RelationEdge` = `{from, to, edge}`：

| edge | 含义 |
|---|---|
| `depends_on` | 派生依赖（有效攻击力依赖基础攻击力） |
| `derives` | 派生产出（反向） |
| `modifies` | 修饰（装备/状态修饰属性） |
| `overrides` | 覆盖（高优先取代低优先） |
| `excludes` | 互斥（两状态不可共存） |
| `constrains` | 受哪条不变量约束 |
| `combines_with` | 同源聚合（加法/乘法/取最值） |

`RelationEdge` 是静态冲突检查（装载期）与失效传播（`detach` 触发重算）的依据，被 §4 的 `Result` 层与 §5 的并列/层级语义引用。

---

## 3. 规则页与规则库（Page / Rulebase）

- **Page（规则页）**：按机制或系统聚合的一组 `Rule`（如「战斗伤害页」「状态词条页」）。支持局部启用/禁用、版本冻结、影响分析。
- **Rulebase（规则库）**：跨页装配的权威规则制品，可落盘、可 diff、可做静态冲突检查；**严格区分于内存中的求值计划/执行态**（守 ADR-0001：禁执行 IR/字节码）。

两层都是「规则制品」（可组合、可检查），不是执行产物。

---

## 4. 三层求值分离（Definition / Instance / Result）

| 层 | 含义 | 关键字段 |
|---|---|---|
| **Definition** | 规则声明与组合策略 | 即 §1 的 `Rule` 集合 |
| **Instance** | 当前存档/上下文下激活的规则实例 | `{ruleId, subject, sourceRef, stacks, params, lifecycleState}` |
| **Result** | 有效值/有效结论 + 来源解释树 | `{value, contributions[], winners[], blocked[], provenance}` |

- `Instance.stacks/params/lifecycleState` 是「叠加层数（`stacking`）」「附着-移除」的落点；是否持久化到 `SAVE TABLE`（影响存档/replay）见决策点 D4。
- `Result.contributions[]` 逐条给出「哪条规则的哪种修饰贡献了多少」，`winners[]` 给覆盖胜出者，`blocked[]` 给被互斥/禁止挡下者及原因。这是「138 不是凭空得来」的可解释性基座。
- `EFFECT`（operational）不产生 `Instance`，其副作用由操作层事务直接执行，不进入声明层解集。

三层不得坍缩为单一字段。

---

## 5. 组合算子与确定性

`policy` 承载代数合成（`add / mul / max / min / override / forbid / mutex / union`）；层数由 `stacking`、生命周期由 `ttl`、优先级由 `tier` 分别承载。与 WP1 的 10 类组合基准对应：加 / 乘 / 最值 / 覆盖（含并列）/ 互斥 / 禁止 / 条件生效 / 层数 / 移除重算 / 优先级。本稿以三反例证成其中最稀缺的三处：

### 5.1 覆盖并列（Override Tie）

`policy=override` 时，若多条规则对同一 Subject 给出**同优先级**的不同值：

- `tie_break=error`（**建议默认**）：装载期若可静态判定并列 → 直接报 `E_OVERRIDE_TIE`；运行期并列 → 求值报错并在 `Result.blocked` 列出并列 `ruleId`。符合「绝不按书写顺序覆盖」。
- `tie_break=explicit_rank`：以显式 `rank` 字段消解，`rank` 必须唯一，否则仍报错。
- `tie_break=deterministic_id`：按 `id`/`source` 等稳定键的字典序确定性取一，仍非书写顺序。

### 5.2 叠加层数（Stacking）

`stacking=stack`：`Instance.stacks` 逐层计数，「每层贡献 = 每层值 × 层数」，无上限。
`stacking=cap(n)`：最多 n 层，达上限后的重复施加按 `refresh` 处理（`ADD_STACK` 继续叠 / `REFRESH` 刷新时长并封顶 / `IGNORE` 忽略）。
`stacking=none`：不叠层，重复施加视为刷新。
0.1 无法表达层数与上限（详见 composition-bench）。

### 5.3 移除重算（Removal Recalc）

`ttl` / `Lifecycle{attach, detach, expire}` 驱动 `Instance` 增删；`detach` 触发沿 `RelationEdge(depends_on/modifies)` 的失效传播，重算相关 `Result` 并更新 `provenance`。

### 5.4 语义确定性清单（七项）

语法结构唯一；标识符引用唯一；类型推导唯一；规则种类明确；组合方式明确；求值顺序明确；不按上下文猜设计意图。

### 5.5 组合层级 tier（静态偏序）

`tier` 表达「谁在组合上高于谁」，**不是执行顺序**。跨 tier：由偏序决定合成先后（低 tier 先合成、高 tier 覆盖/再合成）；同 tier：走 `policy` 代数，并列由 `tie_break` 决。`tier` 必须构成**静态可判定的无环偏序**（装载期拓扑检查），出现环或不可判定 → 报错 `E_TIER_CYCLE`。这样「层级」可读、可查，且不引入隐式执行顺序。

---

## 6. 三反例标注（映射 composition-bench 实测）

| 反例 | 0.1 现状（探针怎么绕） | 不可表达/歧义点 | 本稿锁定的字段 |
|---|---|---|---|
| 覆盖并列 | `MAX(priority)` + `JOIN` 回连取 value | 同 `priority` → 多解歧义；默认按解集无序 | `tie_break` + 装载期 `E_OVERRIDE_TIE` |
| 叠加层数 | `Modifier` 无 `stacks`，靠重复行 + `SUM` | 无层数×每层值；无上限/刷新 | `Instance.stacks` + `stacking(cap(n)/stack)` + `refresh` |
| 移除重算 | `OPERATION set` 布尔 + 视图实时重算 | 无 `Instance` 移除概念；无 `provenance`/失效传播 | `Lifecycle` + `Result{contributions,winners,blocked,provenance}` |

逐例「直接表达 / 模式绕过 / 不可表达」与代价（行数/规则数/视图数/隐含约定）见 `composition-bench/README.md` 结果表。

---

## 7. 边界与不做

- **本稿是 L1 概念层**：不改 `src/`、不改 0.1 冻结面、不引入执行 IR/字节码（守 ADR-0001）。
- **L2/L3 后置**：结构投影、显式修饰/组合关键字语法须另立 Accepted ADR；本文不新增任何 `.chalk` 语法。
- **排除**：动作/实时调度/动画/物理；内置 PHASE/事件/定时器/游戏概念关键字；Dota 2 机制一比一复刻（Dota 2 Modifier 仅作参照）。

---

## 8. 决策点

| ID | 决策 | 结论 / 建议 | 影响 |
|---|---|---|---|
| D1 | `override.tie_break` 默认值 | `error`（建议） | 决定"并列"是默认报错还是显式消解 |
| D2 | `Meaning.kind` 枚举 | **已定（2026-12-28）**：五类 `fact/derive/modify/guard/effect` + `layer` 维 | 影响基准案例打标粒度 |
| D3 | `Composition` 是 `Rule` 内嵌字段还是独立 `MODIFIER` 声明类型 | 待评写法的自然度 | 影响 DSL 表面与解释器解析 |
| D4 | `Instance` 是否落 `SAVE TABLE` | 待评存档/replay 确定性 | 影响存档格式与重放 |
| D5 | `Result.provenance` 0.2 是否落地 | 仅只读原型（WP4） | 影响可解释性交付节奏 |
| D6 | `effect`（操作效果）归属 | **已定（2026-12-28）**：纳入 `Rule` 但 `layer=operational`，不参与声明层 `policy` 解集合并 | 守住声明/操作两层分离（E-14） |
| D7 | `fact`（基础事实）边界 | **已定（2026-12-28）**：算 `kind` 但标 EDB、`policy` 仅 `union/none`、不作代数合成 | 规则 / 数据边界 |
| D8 | `compose.tier` 语义 | **已定（2026-12-28）**：静态偏序、无环可判定（见 §5.5），否则 `E_TIER_CYCLE` | 优先级可判定、不退化为执行顺序 |

---

## 9. 验收判据（本稿成立标志）

1. §1–§5 规格表自洽，术语与 CHARTER §6 统一表一致、无同义混用；
2. WP1 全部基准案例能用 §1 五元组要素（含 `kind`/`layer`/`policy`/`stacking`/`tier`）逐例标注；
3. 三反例在 composition-bench 实跑通过并给出「直接/绕过/不可表达」判定；
4. L2/L3 明确标注为 ADR 后置，0.1 冻结面零改动。