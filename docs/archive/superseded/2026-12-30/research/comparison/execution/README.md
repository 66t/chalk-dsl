# F-5 真实用户执行包（EXP-0002 · M2）

> **⛔ 已作废（SUPERSEDED / 禁用，2026-12-30 方向校正）**
> 本文的结论或目标已被 2026-12-30 两份反馈否定，**禁止再作为开发依据或对外口径**；仅作历史记录保存。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../../../CHALK-0.2-GOALS.md)；反馈分析见 [CHALK-0.2-FEEDBACK-ANALYSIS.md](../../../../../../CHALK-0.2-FEEDBACK-ANALYSIS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

> 用途：把 [EXP-0002 任务卡](../TASK-CARD.md) 执行成 **真实目标用户** 的证据——2 名技术策划 / 独立开发者（D-06、D-09）按同一份盲化任务书完成属性修饰切片、两项规则演进（E1/E2），记录耗时、行数、首次通过向量数、返工轮次与卡点，并走查 CHALK 0.2 模式库给出反馈。
> 依据：[CHALK-0.2-PLAN M2](../../../../../history/CHALK-0.2-PLAN.md)（F-5 执行）、[CURRENT_ISSUES B3](../../../../../../../archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)。
> **执行状态：真实参与者 0 / 2**——任务书、盲法计分工具、演进向量与招募文案已就绪；真实参与者尚未执行，`RESULTS.md` 与 TASK-CARD §4 仍为空。另有 2 名 **AI 智能体模拟参与者**（S1 / S2，非用户证据）按盲化任务书走完全流程，记录见 [SIMULATION.md](SIMULATION.md)：仅验证机制与暴露任务书歧义，不改变 0 / 2、不关闭 B3。

## 文件

| 文件 | 说明 |
|---|---|
| [PARTICIPANT-PACKET.md](PARTICIPANT-PACKET.md) | 盲化任务书（规格、输出契约、提交方式、E1/E2、收尾问卷、CHALK 0.2 走查问题）；**不含期望值**，可交给参与者 |
| [FACILITATOR.md](FACILITATOR.md) | 主试手册：参与者准入、90–110 分钟流程、计分口径、盲法、异常处理、入库与证据边界 |
| [RECRUIT.md](RECRUIT.md) | 可直接转发的招募文案（短版 / 正式版 + 发送前检查） |
| [SIMULATION.md](SIMULATION.md) | AI 智能体模拟演练记录（S1 / S2：流程走通 + 任务书 9 项规格歧义 + 模式库走查反馈）；**非真实用户数据**，不填 TASK-CARD §4、不生成 `RESULTS.md` |
| `harness.js` | 主试工具：`start` 登记与计时 / `submit` 盲法计分 / `phase` 复制并进入 E1·E2 / `annotate` 备注 / `report` 生成记录表 |
| [ORACLE-EVOLUTION.json](ORACLE-EVOLUTION.json) | E1（`cap(3)→cap(5)`）与 E2（并列改为 `ref` 字典序最大者胜出）的预期覆盖；E2 追加 1 个与输入顺序无关的并列向量（E2 共 12 向量） |
| `probe.js` | harness 自测：在 `.chalk-tmp` 用参数化机器人验证计分、盲法输出、返工计数、演进 churn 与报告（不写入 `runs/`，不是用户数据） |
| `runs/` | 本地原始记录（已 `.gitignore`）；每个参与者一个代号目录，含 `session.json` 与 `solve*/` |

## 自检

```bash
CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/archive/superseded/2026-12-30/research/comparison/execution/probe.js
# 期望末行：F5-EXEC PROBE PASS checks=27 failed=0
```

自测只证明机制可用（11 基础向量 + E1 11 向量 + E2 12 向量可由独立实现通过、失败输出不泄露期望值、返工与 churn 统计正确），**不构成任何用户证据**。

## 主试操作（摘要，详见 FACILITATOR.md）

```bash
H=docs/archive/superseded/2026-12-30/research/comparison/execution/harness.js
node $H start --id P1 --background "系统策划 / 4 年" --approach "表格配置 + 求值器" --consent
node $H submit --id P1                 # 第 1 次 → 首次通过向量数；不打印期望值
node $H submit --id P1                 # 返工直到 11/11 或时间盒结束
node $H phase  --id P1 --stage E1      # 复制 solve → solve-e1 并开始 E1 计时
node $H submit --id P1 --stage E1
node $H phase  --id P1 --stage E2      # 复制 solve-e1 → solve-e2
node $H submit --id P1 --stage E2
node $H annotate --id P1 --blockers "..." --chalk "..." --feedback "..."
node $H report --out docs/archive/superseded/2026-12-30/research/comparison/execution/RESULTS.md
```

## 计分口径速览

- **完成耗时**：`start` 到首次全过 `submit` 的墙钟分钟；**改动/新增行数**：阶段目录非空行（代码 + 配置，排除 `submission.json` 与 README）；**首次通过向量数**：第 1 次提交的通过数；**返工轮次**：首次全过时的尝试序号 − 1；**E1/E2 变更行数**：与上一阶段目录的行级 LCS diff（`+新增 / -删除`）。
- 评分只比对 `{ ok, value, codes, contributions, winners, blocked }`；`contributions/winners/blocked` 顺序无关，额外字段忽略。

## 证据边界

- 本目录当前只交付**执行能力**；在 `RESULTS.md` 出现 2 名真实参与者的记录之前，F-5 未闭环、B3 未关闭，不能宣称 0.2 已可收口。`SIMULATION.md` 的智能体模拟同样不构成用户证据。
- 参与者用自己熟悉的方案完成任务，不要求使用 CHALK；**不能据此宣称「CHALK 优于表格/脚本」**。阶段 C 的走查反馈是真实用户对 0.2 模式库的定性意见（意愿分与障碍），与 Task A 的耗时/错误率分开报告。
- 样本 2 名不构成统计显著；若参与者提前接触评分文件或主试介入实现，该记录作废并补招。
