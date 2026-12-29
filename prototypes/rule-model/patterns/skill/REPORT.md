# 模式库示例检查报告 · skill — 技能（Skill：消耗修正 + 使用准入）

> 由 `node prototypes/rule-model/patterns/run.js --write` 生成；确定性输出，请勿手改。
> 0.1 冻结语法（R1–R4 子集）+ L1 sidecar 标注 → L2 Rulebase → `checkRulebase` → `evaluate` → `explainResult`；不落盘、非执行 IR、不改 0.1 冻结面。

技能消耗：基础消耗 → tier 0 add → tier 1 mul → tier 5 override；使用准入：GATE union（CanUseSkill）+ GATE forbid（Blocked，禁止优先）+ GATE mutex（Busy，多来源并存 fail-closed E_INVARIANT）。

## 0. 文件

| 文件 | 路径 |
|---|---|
| 0.1 系统 | `prototypes/rule-model/patterns/skill/system.chalk` |
| 内容包 | `prototypes/rule-model/patterns/skill/content.chalkc` |
| L1 sidecar 标注 | `prototypes/rule-model/patterns/skill/annotations.json` |
| 内存 Instance / 事件场景 | `prototypes/rule-model/patterns/skill/scenarios.json` |

## 1. 0.1 声明与 L2 投影

- 0.1 模型：表 6 静态 / 0 存档，规则关系 8，视图 2，约束 0，操作 0，命令 0；内容包 pattern-skill v1
- L2 投影：Page main；Rule 16 条；RelationEdge 22 条；Rulebase 指纹 `fnv1a:06986e4f`

| RuleId | 0.1 声明 | kind | policy | tier | stacking | refresh | lifecycle | tie_break / rank | Subject |
|---|---|---|---|---|---|---|---|---|---|
| `main.BlockSource` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:BlockSource` |
| `main.Blocked` | RULE | GATE | forbid | 1 | none | — | PERSISTENT | — | `Action:use_skill` |
| `main.Busy` | RULE | GATE | mutex | 2 | none | — | PERSISTENT | — | `Action:use_skill` |
| `main.BusySource` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:BusySource` |
| `main.CanUseSkill` | RULE | GATE | union | 0 | none | — | PERSISTENT | — | `Action:use_skill` |
| `main.CostAdd` | RULE | MODIFY | add | 0 | none | — | PERSISTENT | — | `Attribute:Skill.cost` |
| `main.CostLock` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:CostLock` |
| `main.CostMod` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:CostMod` |
| `main.CostMul` | RULE | MODIFY | mul | 1 | none | — | PERSISTENT | — | `Attribute:Skill.cost` |
| `main.CostOverride` | RULE | MODIFY | override | 5 | none | — | PERSISTENT | error | `Attribute:Skill.cost` |
| `main.CostSum` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:CostSum` |
| `main.HasCostAdd` | RULE | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:HasCostAdd` |
| `main.HasCostPct` | RULE | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:HasCostPct` |
| `main.PctProduct` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:PctProduct` |
| `main.Player` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:Player` |
| `main.Skill` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:Skill` |

## 2. 静态检查（`checkRulebase`）

**PASS** — 0 条诊断（kind↔policy、同 Subject 同 tier 单一 policy、override 并列、tier 无环、叠层、生命周期、RuleId 唯一、RelationEdge 完整性）。

## 3. 场景求值与来源解释（`evaluate` / `explainResult`）

### allow — 技能可用：消耗经 tier 0 add → tier 1 mul 修正为 20；准入 GATE union 通过

- 结果：PASS（ok=true）
- `Action:use_skill`：value=[true]，contributions=1，winners=1，blocked=0
- `Attribute:Skill.cost`：value=20，contributions=2，winners=2，blocked=0

```text
Subject Action:use_skill
基础值: "无"
tier 0 / union: 1 条胜出 → [true]
来源贡献:
  + main.CanUseSkill (adept) [tier 0, union, value=true, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:91
有效值: [true]
胜出者: main.CanUseSkill(adept)
被挡: 无
```

```text
Subject Attribute:Skill.cost
基础值: 30
tier 0 / add: 1 条胜出 → 40
tier 1 / mul: 1 条胜出 → 20
来源贡献:
  + main.CostAdd (surcharge) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:65
  + main.CostMul (discount) [tier 1, mul, ratio=50/scale=100, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:77
有效值: 20
胜出者: main.CostMul(discount), main.CostAdd(surcharge)
被挡: 无
```

### forbid — 禁止优先：沉默来源命中时，准入侧 CanUseSkill 被挡，仅 Blocked 胜出

- 结果：PASS（ok=true）
- `Action:use_skill`：value=null，contributions=0，winners=1，blocked=1（forbid）
- `Attribute:Skill.cost`：value=20，contributions=2，winners=2，blocked=0

```text
Subject Action:use_skill
基础值: null
tier 1 / forbid: 1 条胜出 → null
有效值: null
胜出者: main.Blocked(silence)
被挡: main.CanUseSkill(adept)[forbid]
```

```text
Subject Attribute:Skill.cost
基础值: 30
tier 0 / add: 1 条胜出 → 40
tier 1 / mul: 1 条胜出 → 20
来源贡献:
  + main.CostAdd (surcharge) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:65
  + main.CostMul (discount) [tier 1, mul, ratio=50/scale=100, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:77
有效值: 20
胜出者: main.CostMul(discount), main.CostAdd(surcharge)
被挡: 无
```

### mutex-conflict — 互斥冲突：两个 Busy 来源并存 → fail-closed E_INVARIANT（不按书写顺序取一个）

- 结果：PASS（ok=false，codes=E_INVARIANT）
- `Action:use_skill`：value=[true]，contributions=3，winners=1，blocked=2（mutex, mutex）

```text
Subject Action:use_skill
基础值: "无"
tier 0 / union: 1 条胜出 → [true]
来源贡献:
  + main.Busy (action#1) [tier 2, mutex, value=true, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:104
  + main.Busy (action#2) [tier 2, mutex, value=true, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:104
  + main.CanUseSkill (adept) [tier 0, union, value=true, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:91
有效值: [true]
胜出者: main.CanUseSkill(adept)
被挡: main.Busy(action#1)[mutex], main.Busy(action#2)[mutex]
求值失败: E_INVARIANT mutex 互斥冲突（Action:use_skill）: main.Busy, main.Busy
```

### override-cost — 覆盖消耗：tier 5 override（法力锁定）覆盖前序结果，低 tier 胜出者记 blocked[override]

- 结果：PASS（ok=true）
- `Attribute:Skill.cost`：value=15，contributions=3，winners=1，blocked=2（override, override）

```text
Subject Attribute:Skill.cost
基础值: 30
tier 0 / add: 1 条胜出 → 40
tier 1 / mul: 1 条胜出 → 20
tier 5 / override: 1 条胜出 → 15
来源贡献:
  + main.CostAdd (surcharge) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:65
  + main.CostMul (discount) [tier 1, mul, ratio=50/scale=100, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:77
  + main.CostOverride (mana_lock) [tier 5, override, value=15, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:87
有效值: 15
胜出者: main.CostOverride(mana_lock)
被挡: main.CostAdd(surcharge)[override], main.CostMul(discount)[override]
```

### no-cost-mod — 空集不隐式兜底：无任何消耗修正时有效消耗 = 基础消耗 30

- 结果：PASS（ok=true）
- `Attribute:Skill.cost`：value=30，contributions=0，winners=0，blocked=0

```text
Subject Attribute:Skill.cost
基础值: 30
贡献: 无（空集不隐式兜底）
有效值: 30
胜出者: 无
被挡: 无
```

## 4. 隐含约定检查项（模式库告警，非错误码）

**PASS** — 0 条告警（mul 显式 factor/ratio+scale；add→mul 分相；override 显式 tie_break；空集证据；无 10000 约定）。
