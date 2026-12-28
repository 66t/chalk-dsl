# 规则组合能力探针（v0.1 现状证据）

> 用途：为 `docs/CHALK-0.1-REVIEW-RECTIFICATION.md` 与 ADR-0020 提供可复跑证据。
> 范围：只验证 v0.1 现有语义能表达什么、哪些地方必须靠建模约定绕过；**不修改 v0.1 冻结语义，不构成新功能提案**。

## 运行

```bash
node docs/archive/phase-reports/composition-probe/run.js
node src/cli.js validate --system docs/archive/phase-reports/composition-probe/system.chalk --content docs/archive/phase-reports/composition-probe/content.chalkc
```

## 模型覆盖

- 基础属性：`Hero.base_atk`
- 多来源修饰行：`Modifier(kind = flat | pct | override, value, priority)`
- 有效攻击力：`EffectiveAtk` 由 4 条规则与 4 个 `VIEW` 组合（加法/百分比/覆盖/无修饰兜底）
- 状态禁止：`HeroState.stunned` + `CanAttack` 规则 + `stun` 命令

## 实测输出（2026-12-28，Node v22.23.4）

```
effective attack: [[1,138],[2,80],[3,500],[4,250]]
can attack before: [[1],[2],[3],[4]]
stun committed: true revision: 1
can attack after: [[2],[3],[4]]
```

## 能说明什么

1. **基础组合可表达**：加法（20+30）、百分比（115×80）、按最高 `priority` 覆盖、无修饰角色兜底，均能用现有 `VIEW` + `RULE` 组合表达。
2. **但依赖大量手工编码约定**：
   - 百分比需约定缩放（`115` 表示 +15%，`factor = 115×80 = 9200`，除数 `10000` 写在规则里）；
   - 无修饰角色必须额外写 `NOT HasFlat(...)` 等兜底规则（无外连接/NULL，聚合视图对空组不产行）；
   - 覆盖优先级需先 `MAX(priority)` 再回连取 `value`；同优先级并列未定义；
   - 修饰的附着/移除、层数/刷新、互斥、光环范围、持续时间、事件响应均没有一等语义，需用户另建表与操作。
3. **不能说明什么**：不能据此判断"CHALK 已支持 Dota 2 式 Modifier 体系"；它只证明现有原语具备一定的组合表达能力，且证明成本与语义约定由建模者承担。

完整模型见同目录 `system.chalk`（97 行）与 `content.chalkc`（4 行）。
