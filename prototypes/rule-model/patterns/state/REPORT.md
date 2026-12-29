# 模式库示例检查报告 · state — 状态（State：叠层增益、到期移除、显式 rank 覆盖）

> 由 `node prototypes/rule-model/patterns/run.js --write` 生成；确定性输出，请勿手改。
> 0.1 冻结语法（R1–R4 子集）+ L1 sidecar 标注 → L2 Rulebase → `checkRulebase` → `evaluate` → `explainResult`；不落盘、非执行 IR、不改 0.1 冻结面。

防御有效值：基础值 → tier 0 add 叠层（cap(3) 硬上限 / REFRESH / lifecycle=ATTACH）→ tier 1 add 限时（EXPIRE + ttl）→ tier 2 mul → tier 5 override（explicit_rank）→ tier 6 GATE forbid；ATTACH/DETACH/EXPIRE 事件驱动并重算 provenance。

## 0. 文件

| 文件 | 路径 |
|---|---|
| 0.1 系统 | `prototypes/rule-model/patterns/state/system.chalk` |
| 内容包 | `prototypes/rule-model/patterns/state/content.chalkc` |
| L1 sidecar 标注 | `prototypes/rule-model/patterns/state/annotations.json` |
| 内存 Instance / 事件场景 | `prototypes/rule-model/patterns/state/scenarios.json` |

## 1. 0.1 声明与 L2 投影

- 0.1 模型：表 5 静态 / 0 存档，规则关系 5，视图 4，约束 0，操作 0，命令 0；内容包 pattern-state v1
- L2 投影：Page main；Rule 14 条；RelationEdge 20 条；Rulebase 指纹 `fnv1a:5d7653a0`

| RuleId | 0.1 声明 | kind | policy | tier | stacking | refresh | lifecycle | tie_break / rank | Subject |
|---|---|---|---|---|---|---|---|---|---|
| `main.GuardOverride` | RULE | MODIFY | override | 5 | none | — | PERSISTENT | explicit_rank / 5 | `Attribute:Hero.def` |
| `main.GuardOverrideRow` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:GuardOverrideRow` |
| `main.GuardPct` | RULE | MODIFY | mul | 2 | none | — | PERSISTENT | — | `Attribute:Hero.def` |
| `main.GuardPctRow` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:GuardPctRow` |
| `main.GuardStack` | RULE | MODIFY | add | 0 | cap(3) | REFRESH | ATTACH | — | `Attribute:Hero.def` |
| `main.GuardStackRow` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:GuardStackRow` |
| `main.Hero` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:Hero` |
| `main.PctProduct` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:PctProduct` |
| `main.RankPick` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:RankPick` |
| `main.Sealed` | RULE | GATE | forbid | 6 | none | — | PERSISTENT | — | `Attribute:Hero.def` |
| `main.StackSum` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:StackSum` |
| `main.TimedGuard` | RULE | MODIFY | add | 1 | none, ttl=2 | — | EXPIRE | — | `Attribute:Hero.def` |
| `main.TimedGuardRow` | TABLE | FACT | none | 0 | none | — | PERSISTENT | — | `Table:TimedGuardRow` |
| `main.TimedSum` | VIEW | DERIVE | union | 0 | none | — | PERSISTENT | — | `Relation:TimedSum` |

## 2. 静态检查（`checkRulebase`）

**PASS** — 0 条诊断（kind↔policy、同 Subject 同 tier 单一 policy、override 并列、tier 无环、叠层、生命周期、RuleId 唯一、RelationEdge 完整性）。

## 3. 场景求值与来源解释（`evaluate` / `explainResult`）

### stack-cap-refresh — 叠层封顶：4 次 ATTACH 只生效 3 层（cap(3) / REFRESH），第 4 层记 blocked[cap]

- 结果：PASS（ok=true）
- `Attribute:Hero.def`：value=130，contributions=3，winners=3，blocked=1（cap）
- 事件失效传播：invalidated=[Attribute:Hero.def, main.GuardOverride, main.GuardOverrideRow, main.GuardPct, main.GuardPctRow, main.GuardStack, main.GuardStackRow, main.PctProduct, main.RankPick, main.StackSum, main.TimedGuard, main.TimedGuardRow, main.TimedSum, subject:Attribute:Hero.def]；affected=13；chain=13

```text
Subject Attribute:Hero.def
基础值: 100
tier 0 / add: 3 条胜出 → 130
来源贡献:
  + main.GuardStack (guard#1) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:66
  + main.GuardStack (guard#2) [tier 0, add, value=10, stacks=2] @prototypes/rule-model/patterns/state/system.chalk:66
  + main.GuardStack (guard#3) [tier 0, add, value=10, stacks=3] @prototypes/rule-model/patterns/state/system.chalk:66
有效值: 130
胜出者: main.GuardStack(guard#1), main.GuardStack(guard#2), main.GuardStack(guard#3)
被挡: main.GuardStack(guard#4)[cap]
```

### detach-recalc — 移除重算：3 层生效后 DETACH guard#2，重算为 2 层 120，移除来源不残留

- 结果：PASS（ok=true）
- `Attribute:Hero.def`：value=120，contributions=2，winners=2，blocked=0
- 事件失效传播：invalidated=[Attribute:Hero.def, main.GuardOverride, main.GuardOverrideRow, main.GuardPct, main.GuardPctRow, main.GuardStack, main.GuardStackRow, main.PctProduct, main.RankPick, main.StackSum, main.TimedGuard, main.TimedGuardRow, main.TimedSum, subject:Attribute:Hero.def]；affected=13；chain=13

```text
Subject Attribute:Hero.def
基础值: 100
tier 0 / add: 2 条胜出 → 120
来源贡献:
  + main.GuardStack (guard#1) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:66
  + main.GuardStack (guard#3) [tier 0, add, value=10, stacks=2] @prototypes/rule-model/patterns/state/system.chalk:66
有效值: 120
胜出者: main.GuardStack(guard#1), main.GuardStack(guard#3)
被挡: 无
```

### expire-attached — 限时增益生效：ATTACH aura#1（lifecycle=EXPIRE，ttl=2）→ 115

- 结果：PASS（ok=true）
- `Attribute:Hero.def`：value=115，contributions=1，winners=1，blocked=0
- 事件失效传播：invalidated=[Attribute:Hero.def, main.GuardOverride, main.GuardOverrideRow, main.GuardPct, main.GuardPctRow, main.GuardStack, main.GuardStackRow, main.PctProduct, main.RankPick, main.StackSum, main.TimedGuard, main.TimedGuardRow, main.TimedSum, subject:Attribute:Hero.def]；affected=13；chain=13

```text
Subject Attribute:Hero.def
基础值: 100
tier 1 / add: 1 条胜出 → 115
来源贡献:
  + main.TimedGuard (aura#1) [tier 1, add, value=15, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:70
有效值: 115
胜出者: main.TimedGuard(aura#1)
被挡: 无
```

### expire-after — 到期移除：EXPIRE aura#1 后重算，provenance 清空

- 结果：PASS（ok=true）
- `Attribute:Hero.def`：value=100，contributions=0，winners=0，blocked=0
- 事件失效传播：invalidated=[Attribute:Hero.def, main.GuardOverride, main.GuardOverrideRow, main.GuardPct, main.GuardPctRow, main.GuardStack, main.GuardStackRow, main.PctProduct, main.RankPick, main.StackSum, main.TimedGuard, main.TimedGuardRow, main.TimedSum, subject:Attribute:Hero.def]；affected=13；chain=13

```text
Subject Attribute:Hero.def
基础值: 100
贡献: 无（空集不隐式兜底）
有效值: 100
胜出者: 无
被挡: 无
```

### override-rank — 显式 rank 消解并列：两来源 rank 2/8 → rank 8 胜出 250，低 tier 胜出者与并列者记 blocked

- 结果：PASS（ok=true）
- `Attribute:Hero.def`：value=250，contributions=4，winners=1，blocked=3（override, override, tie）
- 事件失效传播：invalidated=[Attribute:Hero.def, main.GuardOverride, main.GuardOverrideRow, main.GuardPct, main.GuardPctRow, main.GuardStack, main.GuardStackRow, main.PctProduct, main.RankPick, main.StackSum, main.TimedGuard, main.TimedGuardRow, main.TimedSum, subject:Attribute:Hero.def]；affected=13；chain=13

```text
Subject Attribute:Hero.def
基础值: 100
tier 0 / add: 1 条胜出 → 110
tier 2 / mul: 1 条胜出 → 165
tier 5 / override: 1 条胜出 → 250
来源贡献:
  + main.GuardStack (guard#1) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:66
  + main.GuardPct (p1) [tier 2, mul, ratio=150/scale=100, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:74
  + main.GuardOverride (guardian) [tier 5, override, value=180, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:78
  + main.GuardOverride (fortress) [tier 5, override, value=250, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:78
有效值: 250
胜出者: main.GuardOverride(fortress)
被挡: main.GuardPct(p1)[override], main.GuardStack(guard#1)[override], main.GuardOverride(guardian)[tie]
```

### sealed-forbid — 禁止优先：sealed 命中时增益全部记 blocked[forbid]，有效值回到 100

- 结果：PASS（ok=true）
- `Attribute:Hero.def`：value=100，contributions=0，winners=1，blocked=1（forbid）
- 事件失效传播：invalidated=[Attribute:Hero.def, main.GuardOverride, main.GuardOverrideRow, main.GuardPct, main.GuardPctRow, main.GuardStack, main.GuardStackRow, main.PctProduct, main.RankPick, main.StackSum, main.TimedGuard, main.TimedGuardRow, main.TimedSum, subject:Attribute:Hero.def]；affected=13；chain=13

```text
Subject Attribute:Hero.def
基础值: 100
tier 6 / forbid: 1 条胜出 → 100
有效值: 100
胜出者: main.Sealed(seal)
被挡: main.GuardStack(guard#1)[forbid]
```

## 4. 隐含约定检查项（模式库告警，非错误码）

**PASS** — 0 条告警（mul 显式 factor/ratio+scale；add→mul 分相；override 显式 tie_break；空集证据；无 10000 约定）。
