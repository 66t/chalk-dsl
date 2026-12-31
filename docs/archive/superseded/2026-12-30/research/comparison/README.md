# CHALK 0.2 · F-5 同题对照任务包（EXP-0002 · M1 准备）

> **⛔ 已作废（SUPERSEDED / 禁用，2026-12-30 方向校正）**
> 本文的结论或目标已被 2026-12-30 两份反馈否定，**禁止再作为开发依据或对外口径**；仅作历史记录保存。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../../CHALK-0.2-GOALS.md)；反馈分析见 [CHALK-0.2-FEEDBACK-ANALYSIS.md](../../../../../CHALK-0.2-FEEDBACK-ANALYSIS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

> **用途**：把「无同题对照、无真实用户证据」（[CURRENT_ISSUES B3](../../../../../../archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)）转成可复跑、可交给真实参与者的固定任务，避免用 AI 角色结论或自测计时冒充市场证据。
> **依据**：[CHALK-0.2-PLAN](../../../../history/CHALK-0.2-PLAN.md) F-5、D-06（目标用户=技术策划/独立开发者；首个任务=属性修饰切片）、D-09（M2 前至少 2 名真实用户）；[TASK-CARD](TASK-CARD.md)；[ORACLE](ORACLE.json)；[WP1 组合基准](../../../../../research/composition-bench/README.md)。
> **阶段**：M1 交付「任务卡 + 传统基线 + 可复跑校验台」；M2 已备好**真实用户执行包**（[execution/](execution/README.md)：盲化任务书 + 主试手册 + `harness.js` 计时/计分 + E1/E2 演进向量 + 招募文案）；**真实参与者 0 / 2**，当前无任何用户结果。另有 2 名 **AI 智能体模拟演练**（S1 / S2，[execution/SIMULATION.md](execution/SIMULATION.md)）：走通流程、暴露任务书 9 项规格歧义与模式库走查反馈，**非用户证据、不关闭 B3**。

## 运行

```bash
node docs/archive/superseded/2026-12-30/research/comparison/run.js
# 期望末行：COMPARISON-HARNESS PASS implementations=3 vectors=11 checks=33 failed=0
```

零第三方依赖（Python 基线需本机 `python3`）。对 [ORACLE.json](ORACLE.json) 的 11 个向量逐一执行三个可执行实现，断言 `{ ok, value, codes, contributions, winners, blocked }` 完全一致；不并入 `run-all` 的 0.1 冻结 20 项口径（含外部 `python3` 依赖）。

## 参与实现与实测事实（2026-12-29）

| 实现 | 本机执行 | 任务专属源码行数 | 能力对照（来自规格与实测） |
|---|---|---|---|
| CHALK 0.2 规则模型原型（`prototypes/rule-model/`） | 是 | 1277（P-3/P-4/P-5 引擎合计，非任务专属） | 真实 `Rulebase` + 静态消歧 + `Definition→Instance→Result` + 11/11 可读 `explainResult`；未进语言、不落盘 IR |
| 表格配置 + 通用求值器（`baselines/table-config/`） | 是 | 152（152 非空行：配置 9 + 求值器 143） | 规则以数据表声明，通用求值器解释；11/11 通过 |
| 过程式脚本（`baselines/python-script/`） | 是 | 134 | 面向单任务的过程式实现；11/11 通过 |
| Lua 参考（`baselines/lua/`） | **否（本机无 Lua 运行时）** | 149 | 仅源码参考，未执行、不计入「已验证通过」 |
| CHALK 0.1 冻结语义 | 基准可跑，本任务不可直接实现 | — | 无原生 fail-closed tie / cap / 贡献分解，见 [composition-bench](../../../../../research/composition-bench/README.md) 的 10 pattern / 1 unsupported / 1 partial |

**如实结论（单次任务视角）**：就这 11 个向量而言，表格配置和过程式脚本各用 130–150 行即可给出与 CHALK 0.2 原型一致的结果；当前 CHALK 0.2 原型是通用规则模型（1277 行）而非任务专用代码，**不能据此宣称「CHALK 更短/更快/更好」**。CHALK 0.2 的差异在于把规则做成可检查、可组合、可解释的一等数据结构，其价值需由 M2 的真实用户任务与多规则演进场景检验；若检验结果没有更好，应如实记录并停下重想。

## 为什么 M1 只做任务包

- D-06 已定目标用户与首个任务，但 D-09 要求 M2 前至少 2 名真实用户；作者自实现 baseline 与自测计时**不构成**用户证据。
- 对照必须在 M1 原型可用后执行（0.2 计划 §4.2）；本包先把规格、ORACLE、传统基线与记录表固定，避免执行阶段临时改题。
- 记录表留在 [TASK-CARD §4](TASK-CARD.md#4-记录表m2-真实用户执行时填写当前留空)，M2 招募后按真实参与者填写耗时、改动行数、首次通过向量数与返工轮次。

## M2 执行包（F-5 执行，0 / 2 名参与者）

- 入口：[execution/README.md](execution/README.md)。参与者读 [PARTICIPANT-PACKET.md](execution/PARTICIPANT-PACKET.md)（盲化规格 + 输出契约 + E1/E2 + 问卷 + CHALK 0.2 走查问题，不含期望值）；主试按 [FACILITATOR.md](execution/FACILITATOR.md) 执行（建议 90–110 分钟/人）；招募文案见 [RECRUIT.md](execution/RECRUIT.md)，由项目方转发给 2 名技术策划 / 独立开发者（D-06、D-09）。
- 工具：`execution/harness.js`（`start / submit / phase / annotate / report`）——`submit` 只打印 `PASS/FAIL` 与差异字段，不打印期望值；`phase` 复制上一阶段目录并进入演进；`report` 从 `runs/<代号>/session.json` 汇总生成 `RESULTS.md` 与 TASK-CARD §4 所需两行。
- 演进向量：[ORACLE-EVOLUTION.json](execution/ORACLE-EVOLUTION.json)（E1：叠层上限 3→5；E2：并列改为 `ref` 字典序最大者胜出并新增 1 个与输入顺序无关的并列向量，E2 共 12 向量）。
- 自测：`CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/archive/superseded/2026-12-30/research/comparison/execution/probe.js` → `F5-EXEC PROBE PASS checks=27 failed=0`（参数化机器人验证机制，不写入 `runs/`，**不是用户数据**）。
- 状态：`runs/` 已被 `.gitignore` 忽略；尚无 `RESULTS.md`；`TASK-CARD.md` §4 仍为空。**在两名真实参与者完成前，F-5 未闭环、B3 未关闭。**
- 模拟演练（非用户数据）：[execution/SIMULATION.md](execution/SIMULATION.md)——2 名 AI 智能体模拟参与者按盲化任务书完成 base（11/11）→ E1（11/11）→ E2（12/12），均 0 返工；仅证明流程可跑通并暴露规格歧义（详见该文件 §4）。不改变上述 0 / 2 与 B3 口径。

## 与相邻证据的关系

- [composition-bench](../../../../../research/composition-bench/README.md)：0.1 冻结语义下的 10 类 12 例能力边界（已并入 run-all）；本包是其「同题对照」延伸。
- [INTERPRETER-MAPPING](../../../../../../prototypes/rule-model/INTERPRETER-MAPPING.md)：0.2 原型与 0.1 流水线的映射；本包 `chalk02` 实现直接调用 `rule-model` 的 `check.js` / `eval.js` / `explainResult`。
- [16-RULE-DATA-MODEL](../16-RULE-DATA-MODEL.md)、[17-RULE-STATIC-DISAMBIGUATION](../17-RULE-STATIC-DISAMBIGUATION.md)：字段与静态消歧口径；本包 11 向量只在内存构造 Rulebase，不落盘 IR。
