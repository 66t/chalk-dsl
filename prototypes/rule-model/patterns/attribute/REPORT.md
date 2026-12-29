# 模式库示例检查报告 · attribute — 属性修饰（Attribute Modifier）

> 由 `node prototypes/rule-model/patterns/run.js --write` 生成；确定性输出，请勿手改。
> 0.1 冻结语法（R1–R4 子集）+ L1 sidecar 标注 → L2 Rulebase → `checkRulebase` → `evaluate` → `explainResult`；不落盘、非执行 IR、不改 0.1 冻结面。

攻击力有效值：基础值 → tier 0 add（多重加值）→ tier 1 mul（显式 ratio/scale 百分比乘区）→ tier 5 override；sealed 时 GATE forbid 优先；when 条件按固定上下文一次求值。

## 0. 文件

| 文件 | 路径 |
|---|---|
| 0.1 系统 | `prototypes/rule-model/patterns/attribute/system.chalk` |
| 内容包 | `prototypes/rule-model/patterns/attribute/content.chalkc` |
| L1 sidecar 标注 | `prototypes/rule-model/patterns/attribute/annotations.json` |
| 内存 Instance / 事件场景 | `prototypes/rule-model/patterns/attribute/scenarios.json` |

## 1. 0.1 声明与 L2 投影

- 0.1 模型：表 3 静态 / 0 存档，规则关系 7，视图 3，约束 0，操作 0，命令 0；内容包 pattern-attribute v1
- L2 投影：Page main；Rule 13 条；RelationEdge 25 条；Rulebase 指纹 `fnv1a:59ac3c4b`

| RuleId | 0.1 声明 | kind | policy | tier | stacking | refresh | lifecycle | tie_break / rank | Subject |
|---|---|---|---|---|---|---|---|---|---|
| `main.AttrMod` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:AttrMod` |
| `main.AttrOverride` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:AttrOverride` |
| `main.EffectiveAtk` | RULE | MODIFY | add | 0 | none | — | PERSISTENT | — | `Attribute:Hero.atk` |
| `main.FlatSum` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:FlatSum` |
| `main.HasFlat` | RULE | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:HasFlat` |
| `main.HasPct` | RULE | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:HasPct` |
| `main.Hero` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:Hero` |
| `main.OverrideMod` | RULE | MODIFY | override | 5 | none | — | PERSISTENT | error | `Attribute:Hero.atk` |
| `main.OverridePick` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:OverridePick` |
| `main.PctMod` | RULE | MODIFY | mul | 1 | none | — | PERSISTENT | — | `Attribute:Hero.atk` |
| `main.PctProduct` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:PctProduct` |
| `main.RageAtk` | RULE | MODIFY | add | 0 | none | — | PERSISTENT | — | `Attribute:Hero.atk` |
| `main.Sealed` | RULE | GATE | forbid | 6 | none | — | PERSISTENT | — | `Attribute:Hero.atk` |

## 2. 静态检查（`checkRulebase`）

**PASS** — 0 条诊断（kind↔policy、同 Subject 同 tier 单一 policy、override 并列、tier 无环、叠层、生命周期、RuleId 唯一、RelationEdge 完整性）。

## 3. 场景求值与来源解释（`evaluate` / `explainResult`）

### flat-pct — 多重加值 + 百分比乘区（tier 0 add → tier 1 mul，显式 ratio/scale）

- 结果：PASS（ok=true）
- `Attribute:Hero.atk`：value=450，contributions=4，winners=4，blocked=0

```text
Subject Attribute:Hero.atk
基础值: 100
tier 0 / add: 2 条胜出 → 150
tier 1 / mul: 2 条胜出 → 450
来源贡献:
  + main.EffectiveAtk (buff) [tier 0, add, value=30, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.EffectiveAtk (gear) [tier 0, add, value=20, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.PctMod (p1) [tier 1, mul, ratio=150/scale=100, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:67
  + main.PctMod (p2) [tier 1, mul, ratio=200/scale=100, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:67
有效值: 450
胜出者: main.PctMod(p1), main.PctMod(p2), main.EffectiveAtk(buff), main.EffectiveAtk(gear)
被挡: 无
```

### add-empty — 空集不隐式兜底（无任何修饰来源时有效值 = 基础值）

- 结果：PASS（ok=true）
- `Attribute:Hero.atk`：value=100，contributions=0，winners=0，blocked=0

```text
Subject Attribute:Hero.atk
基础值: 100
贡献: 无（空集不隐式兜底）
有效值: 100
胜出者: 无
被挡: 无
```

### override-tier — 高 tier 覆盖（tier 5 override 覆盖低 tier 结果，低 tier 来源记 blocked[override]）

- 结果：PASS（ok=true）
- `Attribute:Hero.atk`：value=400，contributions=5，winners=1，blocked=4（override, override, override, override）

```text
Subject Attribute:Hero.atk
基础值: 100
tier 0 / add: 2 条胜出 → 150
tier 1 / mul: 2 条胜出 → 450
tier 5 / override: 1 条胜出 → 400
来源贡献:
  + main.EffectiveAtk (buff) [tier 0, add, value=30, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.EffectiveAtk (gear) [tier 0, add, value=20, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.PctMod (p1) [tier 1, mul, ratio=150/scale=100, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:67
  + main.PctMod (p2) [tier 1, mul, ratio=200/scale=100, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:67
  + main.OverrideMod (curse) [tier 5, override, value=400, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:77
有效值: 400
胜出者: main.OverrideMod(curse)
被挡: main.EffectiveAtk(buff)[override], main.EffectiveAtk(gear)[override], main.PctMod(p1)[override], main.PctMod(p2)[override]
```

### sealed-forbid — 禁止优先（sealed 命中时全部修饰记 blocked[forbid]，有效值回到基础值）

- 结果：PASS（ok=true）
- `Attribute:Hero.atk`：value=100，contributions=0，winners=1，blocked=2（forbid, forbid）

```text
Subject Attribute:Hero.atk
基础值: 100
tier 6 / forbid: 1 条胜出 → 100
有效值: 100
胜出者: main.Sealed(seal)
被挡: main.EffectiveAtk(gear)[forbid], main.PctMod(p1)[forbid]
```

### when-hit — 条件命中（when hp < 50 成立时 RageAtk 生效）

- 结果：PASS（ok=true）
- `Attribute:Hero.atk`：value=140，contributions=2，winners=2，blocked=0

```text
Subject Attribute:Hero.atk
基础值: 100
tier 0 / add: 2 条胜出 → 140
来源贡献:
  + main.EffectiveAtk (gear) [tier 0, add, value=20, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.RageAtk (rage) [tier 0, add, value=20, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:62
有效值: 140
胜出者: main.EffectiveAtk(gear), main.RageAtk(rage)
被挡: 无
```

### when-miss — 条件未命中（hp = 80 时 RageAtk 不生效，记 blocked[condition]）

- 结果：PASS（ok=true）
- `Attribute:Hero.atk`：value=120，contributions=1，winners=1，blocked=1（condition）

```text
Subject Attribute:Hero.atk
基础值: 100
tier 0 / add: 1 条胜出 → 120
来源贡献:
  + main.EffectiveAtk (gear) [tier 0, add, value=20, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
有效值: 120
胜出者: main.EffectiveAtk(gear)
被挡: main.RageAtk(rage)[condition]
```

## 4. 隐含约定检查项（模式库告警，非错误码）

**PASS** — 0 条告警（mul 显式 factor/ratio+scale；add→mul 分相；override 显式 tie_break；空集证据；无 10000 约定）。
