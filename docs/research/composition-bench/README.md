# CHALK 0.2 · WP1 规则组合基准集（三反例）

> **用途**：用 0.1 现有（冻结）语义复跑「覆盖并列 / 叠加层数 / 移除重算」三个最小反例，量化「模式绕过成本」与「不可表达 / 歧义点」，为 [WP7 Rule 数据结构](../16-RULE-DATA-MODEL.md) 的字段提供可跑证据。
> **对应**：[CHALK-0.2-PLAN](../../CHALK-0.2-PLAN.md) WP1（BL-50）/ WP7（BL-51）。
> **边界**：只读取/演示 0.1 冻结语义，**不改 `src/`、不构成新功能提案**；独立运行，不并入冻结回归计数（避免 19 项口径漂移）。

## 运行

```bash
node docs/research/composition-bench/run.js
```

零第三方依赖，基于 Host API（`src/host/api.js`），固定 `seed=20261228`。每个 case 目录含 `system.chalk`（规则）+ `content.chalkc`（数据）。

## 三例实跑结果（2026-12-28，Node v22.14.0）

| 反例 | 数据 | 实测输出 | 判定 |
|---|---|---|---|
| **A 覆盖并列** | hero1 两条同为 `priority=5` 的 override（500 / 300）；hero2 单条 900；hero3 无 | hero1 → `[300, 500]`（两解）；hero2 → 900；hero3 → 100 | **不可表达**：并列无消解，运行时**静默多解** |
| **B 叠加层数** | hero1 放 4 层，每层 +10；hero2 无 | hero1 → 140（若"最多 3 层"期望 130）；hero2 → 200 | **模式绕过**：总和可算，但层数上限(`cap(n)`)/刷新/超层阻断**不可表达** |
| **C 移除重算** | hero1 的 buff amount=50，初始 inactive | before 100 → attachBuff → 150 → detachBuff → 100（attach/detach 均 ok） | **部分可表达**：重算成立，但**无 provenance**（说不出 150=100+50） |

## 逐例标注（表达方式 / 判定 / 绕行代价 / 0.2 字段）

### A 覆盖并列（override-tie）
- **0.1 表达**：`Modifier` 表 + `OverrideTop`(MAX priority) + `OverridePick`(JOIN 回连) + 2 条 `EffectiveAtk` 分支。
- **判定**：**不可表达**——同 `priority` 并列时 `OverridePick` 产多行，`EffectiveAtk` 多解，运行时静默给出两个有效值。
- **绕行代价**：1 表 + 2 视图 + 2 规则；隐含约定「priority 必须唯一」但**无任何检查**（违反即静默歧义）。
- **0.2 字段**：`Composition.tie_break` + 装载期 `E_OVERRIDE_TIE`。

### B 叠加层数（stacking）
- **0.1 表达**：`Buff` 表「每层一行」+ `StackSum`(SUM) + 2 条 `EffectiveAtk`。
- **判定**：**模式绕过**——层数=行数、总和=SUM，但「每层值×层数」「叠加上限」「刷新策略」无一等语义，超层无法阻断。
- **绕行代价**：1 表 + 1 视图 + 2 规则；每层需手工插一行；cap/刷新只能在应用层另写逻辑。
- **0.2 字段**：`Instance.stacks` + `Composition.stacking(cap(n))/refresh`。

### C 移除重算（removal-recalc）
- **0.1 表达**：`SAVE TABLE BuffState(active)` + `OPERATION` 的 `set` 布尔 + 2 条 `EffectiveAtk`。
- **判定**：**部分可表达**——附着/移除靠 `set` 布尔、视图随之重算成立；但没有修饰「实例」概念、没有 `provenance`，多 buff 无法逐条解释「值由谁贡献、被谁挡」。
- **绕行代价**：1 存档表 + 2 操作 + 2 规则；每个 buff 占一行，无法回答来源分解。
- **0.2 字段**：`Lifecycle{attach,detach,expire}` + `Result{contributions,winners,blocked,provenance}` + 依赖边失效传播。

## 后续

- 本集当前覆盖 3/10 类组合；其余（加 / 乘 / 取最值 / 互斥 / 禁止 / 条件生效 / 优先级）在 WP1 扩展时补齐并逐例标注。
- 待 WP7 草案定稿后再决定是否接入 `run-all` 与同步文档计数；**当前不接入**，以保持 0.1 基线 `--with-verify` 19 项口径不变。