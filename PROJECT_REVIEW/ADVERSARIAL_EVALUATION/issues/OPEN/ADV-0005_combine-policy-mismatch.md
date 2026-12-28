# ADV-0005 组合算子列表与 CHARTER 不一致

> 状态：OPEN
> 初始提出：基线审查（lead）；建议独立复核：A2、D2
> 证据：EVD-0008（E2）
> 关联任务：T-03
> 严重度：高（初步判断）

## 原始质疑

`docs/CHARTER.md` §6 的 `CombinePolicy` 列为 Add / Mul / Max / Min / Override / Mutex / Conditional / Stacking / Lifecycle。
`docs/research/16-RULE-DATA-MODEL.md` §1 的 `Composition.policy` 列为 `union | add | mul | max | min | override | forbid | mutex`，并把 `stacking`、`tier`、`tie_break`、`ttl` 拆成独立字段。`Conditional` 在 policy 中消失，`forbid` 新增，`Stacking/Lifecycle` 从算子变为其他字段。两套列表没有映射与裁定。

## 具体场景

- “禁止状态使某条规则不生效”在 CHARTER 属于 `Forbid`/条件生效，16 号草案既有 `forbid`，又有 `GUARD`/`Applicability`；分类边界不清。
- “条件生效”是 policy 还是 applicability？如果两者都能表达，是否会重复且行为不同？
- 16 号 §5 声称与 10 类组合基准“对应”，但 `Conditional` 未出现在 policy，`Stacking`/`Lifecycle` 被拆出，对应关系不完整。

## 当前证据

- CHARTER §6 与 16 号 §1 文本（EVD-0008）。
- 0.2 计划 §2.3 的组合算子列表也包含 Conditional/Stacking/Lifecycle，与 16 号草案存在口径差。
- 现有 3 个基准没有覆盖 Conditional；互斥仅以探针中的眩晕/否定间接涉及。

## 影响范围

- 10 类基准与 L1 打标的一致性。
- 后续是否增加关键字/字段的决策边界。
- 用户预期：同一个规则组合问题，被归为 policy、applicability 还是 guard，会影响语义与实现位置。

## 传统替代方案

传统代码不要求统一算子列表；但若进入 DSL，统一词汇是必要条件。可参考 Drools 的 activation/priority、游戏 Modifier 的 add/mul/override，但不可直接照搬，需来源与边界。

## 项目方答辩

- **现有书面立场**：16 号草案将“组合策略”与“层数/生命周期”分层，意图避免所有问题都塞进 policy；但未给出与 CHARTER 术语表的替代关系。
- **本轮新答辩**：待 D2 解释；不能同时引用两套列表而不说明哪个生效。

## 备选解决方案

1. 以 CHARTER 九算子为准，16 号草案的字段作为实现分解（保留外部名称）。
2. 以 16 号草案为准，修订 CHARTER 术语表，并说明拆字段的理由。
3. 建立“问题维度 → 字段”映射表：计算方式 / 冲突 / 条件 / 数量控制 / 生命周期，再映射到 policy 与独立字段。
4. 暂缓“算子”定名，先完成 10 类基准与案例打标，避免命名倒逼设计。

## 成本与副作用

- 改术语表有文档迁移成本。
- 拆字段更贴近语义，但用户可能需要理解更多字段。
- 映射表增加文档量，但可防止关键字驱动设计。
- 若过早定名，可能把案例硬塞进现有分类。

## 实验计划

- 用 10 类组合基准逐例标注“政策字段 / 条件 / 层数 / 生命周期 / 关系边”；
- 检查是否有案例需要同时落入多个字段且字段冲突；
- 对照 CHARTER 与 16 号列表，列出每一个不一致。

## 实验结果

- 当前仅 3 例可标注；`Forbid`/`Conditional` 无独立基准证据。
- 20 项现有语义与 0.2 计划的关系需逐条核对。

## 反向攻击

- 是否有必要为“每个组合现象”保留一个独立 policy？可能正是“关键字驱动设计”。
- 如果把 Conditional 放进 Applicability，是否会导致同一规则既“适用”又“被禁止”的歧义？
- 如果 `forbid` 与 `guard` 重叠，是否应合并，或明确哪层生效？

## 最终裁决

待 V4；当前不能判 RESOLVED。

## 后续行动

- 在 T-03 的 WP1 扩展中，先按“问题维度”打标，再决定术语；
- D2 提交两套列表的差异说明，作为 G3 输入；
- 不因命名争议阻塞基准执行。
