# CHALK 持续对抗评估系统

> 建立日期：2026-12-28
> 当前轮次：ROUND_0002（V4 正式裁决 C / medium；22/22 面板已返回；V2/V3 对 A3/D4 的复核完成；G0 已收口；WP1 已补 10/10 类/12 例）
> 适用基线：CHALK 0.1 开发基线；0.2 规则数据模型与规则组合研究
> 依据：用户输入的三份文件（`docs/提示词.txt`、`docs/对抗.txt`、`docs/CHALK规则.txt`）与仓库现有材料建立

## 先看什么

| 你想知道 | 先读 |
|---|---|
| 这个系统是什么、谁说了算 | [SYSTEM_CHARTER.md](SYSTEM_CHARTER.md) |
| 阶段门禁、轮次、任务与状态流转 | [OPERATING_WORKFLOW.md](OPERATING_WORKFLOW.md) |
| 证据等级、模拟用户与真实用户的边界 | [EVIDENCE_POLICY.md](EVIDENCE_POLICY.md) |
| 项目此刻的事实基线 | [CURRENT_STATE.md](CURRENT_STATE.md) |
| 已有哪些角色、怎么调用 | [AGENT_REGISTRY.md](AGENT_REGISTRY.md) |
| 已有证据编号与原始出处 | [EVIDENCE_REGISTER.md](EVIDENCE_REGISTER.md) |
| 第一批可执行任务 | [tasks/TASK_CATALOG.md](tasks/TASK_CATALOG.md) |
| 第一批问题 | [issues/OPEN/](issues/OPEN/) |
| 项目当前问题清单（ROUND_0002 后） | [CURRENT_ISSUES.md](CURRENT_ISSUES.md) |
| 下一版产品切片提案 | [NEXT_PRODUCT_PLAN.md](rounds/ROUND_0002/NEXT_PRODUCT_PLAN.md) |
| 首轮安排 | [rounds/ROUND_0001/PLAN.md](rounds/ROUND_0001/PLAN.md) |

## 首轮记录

- [G0 收口报告](G0_REPORT.md)
- [ROUND_0001 报告（进行中）](rounds/ROUND_0001/ROUND_REPORT.md)
- [ROUND_0001 计划](rounds/ROUND_0001/PLAN.md)
- [A1 反对意见](rounds/ROUND_0001/OPPONENT_A1.md)
- [A2 语义审查](rounds/ROUND_0001/OPPONENT_A2.md)
- [ROUND_0002 面板结果](rounds/ROUND_0002/PANEL_RESULTS.md)
- [ROUND_0002 面板综合](rounds/ROUND_0002/PANEL_SYNTHESIS.md)
- [ROUND_0002 22 角色开会记录（大白话）](rounds/ROUND_0002/22_ROLE_DIALOGUES.md)
- [ROUND_0002 V4 正式裁决](rounds/ROUND_0002/V4_FORMAL.md)
- [V2 复核报告](rounds/ROUND_0002/verification/V2_REPORT.md)
- [V3 证据审查](rounds/ROUND_0002/verification/V3_REPORT.md)
- [基线运行记录](experiments/RUNS/RUN-0001-baseline.md)
- [`analyze.prove` 复核记录](experiments/RUNS/RUN-0002-prove-probe.md)

## 当前已经建立

- 长期章程与四个阵营（反对者、使用者、项目答辩、独立验证）。
- 22 个角色档案：7 名反对者、7 名使用者、4 名答辩者、4 名验证者。
- 适用于 CHALK 0.2 的阶段门禁与每轮评估流程。
- 统一证据协议，解决 `提示词.txt` 与 `对抗.txt` 中 E0–E4 口径不一致的问题。
- 2026-12-28 的可复跑事实基线：0.1 全量回归 19/19、静态扫描 0 命中、文档链接 216/0、WP1 10/10 类/12 例逐例断言。
- 16 个来自现有仓库证据的问题卡、3 个对抗任务。
- ROUND_0001 的首轮计划与基线结果；ROUND_0002 的 22 角色面板结果（14 C / 8 D）与综合。

## 怎么继续运行

任何一轮都从基线开始，不直接开始辩论：

```powershell
Set-Location -LiteralPath 'E:\秘契资料\研究课题\[引擎]DRPG'
node scripts/run-all.js --with-verify
node docs/research/composition-bench/run.js
node docs/archive/phase-reports/composition-probe/run.js
node prototypes/page-model/probe.js
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
git status --short
```

执行顺序与判据以 [OPERATING_WORKFLOW.md](OPERATING_WORKFLOW.md) 为准；证据写法以 [EVIDENCE_POLICY.md](EVIDENCE_POLICY.md) 为准。

## 边界

1. 本目录是评估与治理档案，**不是修改正式代码的授权**。
2. 反对者、使用者、项目方、验证者不得由同一段对话自行宣布完成；本轮无法隔离时，必须标明“同模型、同上下文，非独立证据”。
3. AI 模拟用户只能产生模拟行为记录，不能进入真实用户证据集，也不能支持市场结论。
4. 失败实验、被拒绝方案、被推翻的判断必须保留；历史陈述不得覆盖重写。
5. 项目方向、版本范围、预算、是否继续投入，由项目负责人决定；评估系统可以提供建议和否决性证据，不替代人类决策。
