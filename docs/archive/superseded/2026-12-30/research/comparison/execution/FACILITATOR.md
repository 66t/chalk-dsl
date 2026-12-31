# F-5 真实用户执行 · 主试手册

> 用途：让 2 名真实目标用户（技术策划 / 独立开发者，D-06）按同一份盲化任务书完成 EXP-0002，产出可核对的耗时、行数、首次通过向量数、返工轮次与卡点，填入 [TASK-CARD §4](../TASK-CARD.md#4-记录表m2-真实用户执行时填写当前留空)。
> 依据：[CHALK-0.2-PLAN](../../../../../history/CHALK-0.2-PLAN.md) F-5、决策门 D-06 / D-09；[CURRENT_ISSUES B3](../../../../../../../archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)。
> **红线**：只能用真实参与者的数据；不得用作者自测、AI 角色或模拟运行冒充用户结果（[TASK-CARD §5](../TASK-CARD.md#5-证据边界禁止夸大)）。本执行包只把流程做成可执行，**不会自动产生用户证据**。

## 1. 参与者

- **人数**：≥2 名（D-09 已批）。建议 2 名背景不同（如一名偏表格/配置、一名偏脚本），但允许相同；如实记录。
- **画像**：技术策划 / 数值策划 / 独立开发者；有规则配置表、公式脚本或小型 DSL 的维护经验；**不要求会 CHALK**。
- **准入**：未事先读过本仓库的 `ORACLE.json`、`baselines/`、`prototypes/`、`run.js`；同一人只做一次；独立完成（主试不写代码、不口授实现）。
- **激励**：由项目方按 D-09 安排（金额/形式自行决定），不写入仓库敏感信息。
- **代号**：匿名 `P1` / `P2`；背景只写岗位与经验年限（如「系统策划 / 4 年」）。

## 2. 材料与目录

| 文件 | 给谁看 | 说明 |
|---|---|---|
| [PARTICIPANT-PACKET.md](PARTICIPANT-PACKET.md) | 参与者 | 盲化任务书：规格、输出契约、提交方式、E1/E2、问卷、走查问题；**不含期望值** |
| `harness.js` | 主试运行 | 登记 / 计时 / 计分 / 分组复制 / 备注 / 报告；评分输出**不打印期望值** |
| [ORACLE-EVOLUTION.json](ORACLE-EVOLUTION.json) | 仅主试/评分 | E1/E2 的预期覆盖与新增向量（勿给参与者） |
| `../ORACLE.json`、`../baselines/`、`../run.js` | 仅主试 | 基础 11 向量预期与传统基线（勿给参与者） |
| `runs/`（已 `.gitignore`） | 主试本机 | 每个参与者的 `session.json` 与 `solve*/`；**不提交原始答题**，只把汇总表写入 `RESULTS.md` 与 TASK-CARD §4 |
| `probe.js` | 主试自检 | 用临时机器人验证 harness 机制（不写入真实 `runs/`，不是用户数据） |

自检 harness：`CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/archive/superseded/2026-12-30/research/comparison/execution/probe.js` → `F5-EXEC PROBE PASS checks=27 failed=0`。

## 3. 会话流程（建议 90–110 分钟）

会话前：确认参与者未读过评分文件（招募阶段用 [RECRUIT 版本 C](RECRUIT.md#版本-c--盲测前确认发送任务书之前) 书面确认，回复原文去标识后记入 `annotate --notes`）；准备计时环境；把 [PARTICIPANT-PACKET.md](PARTICIPANT-PACKET.md) 交给参与者（可打印/另存，不要给整个仓库目录）；口头确认匿名记录与随时退出（`--consent`）。

| 时间 | 环节 | 主试操作 |
|---|---|---|
| 0–5 min | 说明、知情同意 | 只讲流程与边界，**不提示实现思路**；确认参与者只使用 `solve/` |
| 5 min | 开始 Task A | `node docs/archive/superseded/2026-12-30/research/comparison/execution/harness.js start --id P1 --background "系统策划 / 4 年" --approach "表格配置 + 求值器" --consent` |
| 5–55 min | Task A 实现（建议时间盒 50 min，可延长一次并记录） | 参与者写 `runs/P1/solve/`；主试不介入代码 |
| 首次提交 | 首次通过向量数 | `node docs/archive/superseded/2026-12-30/research/comparison/execution/harness.js submit --id P1`（只读结果给参与者，只报 PASS/FAIL 与差异字段，**不报期望值**） |
| 返工 | 直到 11/11 或时间盒结束 | 每次修改后再次 `submit`；记录返工轮次；超时则停，记录「未完成（最高 x/11）」 |
| 演进 E1 | 复制并改动 | `phase --id P1 --stage E1` → 参与者在 `runs/P1/solve-e1/` 修改 → `submit --id P1 --stage E1` |
| 演进 E2 | 复制并改动 | `phase --id P1 --stage E2` → 在 `runs/P1/solve-e2/` 修改 → `submit --id P1 --stage E2` |
| 收尾问卷 | 5–10 min | 按 [PARTICIPANT-PACKET §6](PARTICIPANT-PACKET.md#6-收尾问卷口头作答主试记录) 口头提问；用 `annotate` 记录 |
| 阶段 C 走查 | 10–15 min | 展示 `prototypes/rule-model/patterns/attribute/` 的源文件、`annotations.json`、`REPORT.md`；运行 `node prototypes/rule-model/patterns/run.js` 看检查与解释；按 §7 提问；`annotate --chalk "..."` |
| 收尾 | 2 min | 记录卡点、协助情况；`report --out docs/archive/superseded/2026-12-30/research/comparison/execution/RESULTS.md` |

`--approach` 的取值按参与者实际方案如实写，例如：`表格配置+求值器`、`Python 过程式脚本`、`Node 过程式脚本`、`其他：<说明>`。会话中若参与者换方案，用 `annotate --approach "..."` 更新并在备注说明。

**备注记录**：
```bash
node docs/archive/superseded/2026-12-30/research/comparison/execution/harness.js annotate --id P1 \
  --blockers "并列规则需要重读规格两遍" \
  --assistance "未使用 AI/搜索" \
  --feedback "<收尾问卷要点>" \
  --chalk "<走查要点与 0-10 分意愿>"
```

## 4. 计分口径（由 harness 自动计算）

| 指标 | 口径 |
|---|---|
| 完成耗时（分钟） | `stageStarts.base` 到第一次 `passed === total` 的 `submit` 的墙钟分钟（1 位小数）；未完成则记录最后尝试耗时与最高通过数 |
| 改动/新增行数 | 阶段目录内**非空行**总数，统计代码与配置数据（`.js/.py/.lua/.json/.csv/.tsv/.yaml/.yml/.toml/.ini/.ts/.cs/.gd/.go/.rs/.java/.c/.cpp/.h`），**排除** `submission.json`、`README*`、`node_modules` 等（口径与 `run.js` 统计基线行数一致：配置表 + 求值器都计入） |
| 首次通过向量数 | 该阶段**第 1 次** `submit` 的通过数 / 向量总数（基础 11；E2 为 12） |
| 返工轮次 | 首次达到全过时的尝试序号 − 1（第 1 次即全过 = 0）；未全过记 `—` |
| 变更行数（E1/E2） | 与上一阶段目录做行级 LCS diff：`+新增 / -删除（变更文件数）`；`submission.json` 与 README 不计 |
| 卡点 / 反馈 | 主试根据收尾问卷与现场观察用 `annotate` 记录，按原文摘要，不做美化 |

向量比对只看 `{ ok, value, codes, contributions, winners, blocked }`；`contributions` / `winners` / `blocked` 排序不限，额外字段（如 `explain`）忽略。`blocked` 只比较 `{ref, reason}`。

## 5. 盲法与防泄漏

- 参与者只看 [PARTICIPANT-PACKET.md](PARTICIPANT-PACKET.md)，不打开 `ORACLE.json`、`ORACLE-EVOLUTION.json`、`baselines/`、`prototypes/`、`run.js`、`harness.js` 源码（`harness.js` 由主试运行）。
- 评分输出只有 `PASS/FAIL + 字段名`，永不打印期望值；失败时主试也不口述期望值。
- 阶段 C 的 CHALK 2.0 走查放在 Task A + E1/E2 之后，避免提前提示「模式库 / 检查器 / 来源解释」思路。
- 若参与者已提前看过评分文件、或主试介入了实现：该记录**标注失效**（在 `annotate --notes` 写明），另行补招；不得把无效记录计入 TASK-CARD §4。

## 6. 异常与边界

| 情况 | 处理 |
|---|---|
| 参与者弃权 / 超时 | 保留已产生的尝试记录；报告按实际显示「未完成（最高 x/11）」；不补写结果 |
| 使用 AI 助手或搜索 | 允许，按实际在 `--assistance` 记录（协变量）；不得替参与者写代码 |
| 运行环境缺 Python/Lua 等 | 参与者可换实现语言；`submission.json` 指定命令；问题记入卡点 |
| 规格歧义被参与者指出 | 现场只做「按任务书字面理解」的澄清，不改题；把歧义记入 `--feedback`，后续修订任务书（修订须在两名参与者之间保持一致后再继续） |
| 会话中断 | 重跑 `submit` 不会重置 `stageStarts`；尝试记录保留 |
| 重复代号 | `start` 会拒绝；换代号或手动移除 `runs/<代号>`（仅主试操作） |

## 7. 入库与证据边界

1. 两名参与者完成后运行：
   ```bash
   node docs/archive/superseded/2026-12-30/research/comparison/execution/harness.js report --out docs/archive/superseded/2026-12-30/research/comparison/execution/RESULTS.md
   ```
   生成 `RESULTS.md`（基础表 + 演进表 + 反馈摘要）。
2. 把 `RESULTS.md` 基础表两行**如实**填入 [TASK-CARD §4](../TASK-CARD.md#4-记录表m2-真实用户执行时填写当前留空)；同步 `docs/archive/superseded/2026-12-30/research/comparison/README.md`、`docs/CHALK-0.2-PLAN.md`、`CURRENT_ISSUES.md`（B3 是否可关闭由证据是否齐备决定）。
3. **不得夸大**：样本 2 名不构成统计显著；参与者不用 CHALK 完成任务，不能据此说「CHALK 更短/更快/更好」。阶段 C 的走查反馈是真实用户对 0.2 模式的定性意见（意愿分、障碍），与 Task A 的耗时/错误率分开报告。若结果没有显示更好，如实记录并停下重想（对照包 README 已写明）。
4. `runs/` 为本地原始记录，已被 `.gitignore` 忽略；是否脱敏后归档由参与者同意与项目方决定。
5. 证据边界：本执行包 + `probe.js` 只证明评分/计时/演进机制可复跑，**不产生任何用户数据**；在 `RESULTS.md` 出现两名真实参与者之前，F-5 未闭环、B3 未关闭。
