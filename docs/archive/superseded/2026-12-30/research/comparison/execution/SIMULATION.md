# F-5 智能体模拟执行记录（SIMULATION · 非真实用户证据）

> **性质：AI 智能体模拟参与者（S1 / S2）按盲化任务书跑完执行包全流程的演练记录；不是真实用户数据。**
> 本文件**不是** `RESULTS.md`：不填 [TASK-CARD §4](../TASK-CARD.md#4-记录表m2-真实用户执行时填写当前留空) 的真实用户记录表，**不关闭 B3、不满足 D-09、不视为 F-5 闭环**。
> 触发：项目负责人 2026-12-29 指示「F-5 真实用户执行，用智能体模拟」。
> 红线口径：[FACILITATOR.md](FACILITATOR.md) §0 规定「不得用作者自测、AI 角色或模拟运行冒充用户结果」。本文所有数字均只作**流程演练与任务书反馈**，禁止在对外材料中当作真实用户耗时/错误率/采纳意愿引用。

## 1. 目的与边界

**目的**（模拟能产出的价值）：

1. 端到端走通执行包与 `harness.js`：`start → submit → phase E1 → submit → phase E2 → submit → annotate → report`，确认盲法输出只报 `PASS/FAIL + 字段名`、不回显期望值；
2. 检验盲化任务书对「第一次见、没读过仓库」的独立实现者是否可解、有哪些歧义或未定义边界；
3. 用「第一次见」的视角检验 CHALK 0.2 模式库走查的 6 个问题（`REPORT.md` 可读性、标注成本、接入障碍）；
4. 为真实用户执行前的任务书修订提供依据。

**明确不做**：不产生人类耗时/错误率/学习成本数据；不代替真实用户；不写入 `execution/runs/`；不生成 `RESULTS.md`；不改 `ORACLE.json` / `ORACLE-EVOLUTION.json`。

## 2. 方法

- **参与者**：2 个相互独立的 AI 子代理（不共享上下文），各自只获得 `PARTICIPANT-PACKET.md` 文本、自己的交付目录 `solve*/` 与 scratch 目录；提示中明确禁止读取 `ORACLE*.json`、`baselines/`、`prototypes/`、`run.js`、`harness.js` 等任何仓库其它路径；走查材料在 E2 完成后才展示。
- **登记**：`S1`（模拟背景：技术策划 / 3 年；方案：Node 过程式脚本）、`S2`（模拟背景：独立开发者 / 5 年；方案：配置表 + 通用求值器），`--assistance "AI 智能体模拟参与者（非真实用户）"`。
- **主试**：由本会话运行 `harness.js`，用 `F5_RUNS_DIR=.chalk-tmp/f5-sim-runs`（已 `.gitignore`）与真实 `execution/runs/` 隔离；每阶段只提交 1 次。
- **走查**：E2 结束后向两名模拟参与者展示 `prototypes/rule-model/patterns/attribute/`（`system.chalk` / `content.chalkc` / `annotations.json` / `scenarios.json` / `REPORT.md`）并让其运行 `node prototypes/rule-model/patterns/run.js`，按任务书 §6 / §7 作答。

## 3. 结果（AI 模拟，非用户数据）

### 3.1 Task A 基础实现（对照 TASK-CARD §4 口径；仅模拟）

| 参与者（模拟） | 模拟背景 | 方案 | 交付非空行数 | 首次通过 | 返工轮次 | 产物 |
|---|---|---|---|---|---|---|
| S1 | 技术策划 / 3 年 | Node 过程式脚本 | 176 | 11/11 | 0 | `solution.js`（单文件；BigInt 有理数连乘 pct；取整取向下取整） |
| S2 | 独立开发者 / 5 年 | 配置表 + 通用求值器 | 217 | 11/11 | 0 | `rules.json` + `evaluate.js` + `submission.json`（pct 取整取四舍五入；cap 写配置） |

> `harness.js submit` 两行原始输出：`ATTEMPT S1 stage=base #1 passed=11/11 ... loc=176`、`ATTEMPT S2 stage=base #1 passed=11/11 ... loc=217`，均 `STAGE base COMPLETE reworkRounds=0`。
> 耗时字段（harness 记录约 2.3 分钟）是**子代理墙钟时间**，与人类耗时无可比性，不得引用为人类数据。两位模拟参与者自评 5/5 同理不代表人类。

### 3.2 规则演进 E1 / E2（harness 行级 diff 口径）

| 参与者（模拟） | 阶段 | 实际改动 | 变更行数（+新增 / -删除） | 首次通过 | 返工 |
|---|---|---|---|---|---|
| S1 | E1（cap 3→5） | `MAX_STACK_LAYERS` 常量 3→5 | +1 / -1（1 文件） | 11/11 | 0 |
| S1 | E2（并列取字典序最大 ref） | 重写 override 段，移除 fail-closed 路径 | +19 / -21（1 文件） | 12/12 | 0 |
| S2 | E1（cap 3→5） | `rules.json` 的 `stack.capacity` 3→5 | +1 / -1（1 文件） | 11/11 | 0 |
| S2 | E2（并列取字典序最大 ref） | `rules.json` 改 `tiePolicy` + 增 `tieLoserReason`；`evaluate.js` 覆盖分支 | +12 / -2（2 文件） | 12/12 | 0 |

两方案均**首次提交全过、0 返工**；这只说明「AI 一次写出 11 向量全过的实现是可行的」，**不说明任务对人类简单，也不说明 CHALK 更好/更差**。

## 4. 模拟暴露的规格歧义（本轮最有价值的产出）

两名模拟参与者独立实现后，问卷都主动报告了同一批「任务书未写死」的边界。它们在现有 11 + 1 个向量上未被触发（结果全整数、无这些组合），但真实用户完全可能遇到：

| # | 条款 | 歧义 / 未定义 | S1 的处理 | S2 的处理 | 现有向量是否触发 |
|---|---|---|---|---|---|
| 1 | §2.4 | `pct` 连乘结果非整数时如何取整（§3 只要求 `value` 为整数） | 向下取整 | 四舍五入 | 否（潜在分叉） |
| 2 | §2.2 / §2.6 | 同 `ref` 再次 `ATTACH` 只「刷新 `value`」：`when` 是否一并刷新 | 保留首次占层的 `when` | 刷新 | 否 |
| 3 | §2.2 / §2.6 | 已满层时新 `ref` 且带 `when`（不满足）：先记 `cap` 还是先判 `condition` | 未触发 | 未触发 | 否 |
| 4 | §2.2 | 带 `when` 的 `DETACH` 事件如何处理（是否执行） | 未定义 | 条件不满足则跳过且不记 blocked | 否 |
| 5 | §2.5 / §3 | 高层并列（tie）或高层覆盖时，低层胜出者是否补记 `blocked[override]` | 不补记 | 不补记 | 否（两者一致但属猜测） |
| 6 | §2.5 | 同 tier 同值取首个：未胜出的同值重复条目是否记 `blocked` | 不记 | 不记 | 否 |
| 7 | §2.5 | override 生效时，`flat` / `stacks` / `pct` 是否也记 `blocked[override]`（§2.5 只点名「低层胜出者」） | 不记 | 不记 | 否 |
| 8 | §3 | 重复 `blocked` 是否去重；多次 `cap` 尝试是否逐条记录 | 逐条保留 | 逐条保留 | 否 |
| 9 | §2.6 | `when` 的 `var` 缺失或类型不一致时如何处理 | 未定义 | 未定义 | 否 |

**建议（待项目方决定，本轮未改任务书/ORACLE）**：真实用户执行前把 1–4、9 在任务书中写死（1 需决定取整方式或声明「测试输入保证整数」；4 可明确「带 `when` 的 `DETACH`：条件不满足则忽略该事件」）；同时保持两名真实参与者使用**同一修订版**任务书，必要时为 1–4 补 ORACLE 向量并同步 `run.js` / `baselines` / `prototypes` 对照实现。修订任务书会改变题面，须在真实执行**之前**完成。

## 5. CHALK 0.2 模式库走查反馈（模拟）

模拟参与者的意愿分（**AI 模拟，不是真实用户**）：S1 **6/10**、S2 **7/10**。要点：

- **能看懂的**：`REPORT.md` 每个场景的 value、来源贡献（ruleId、tier、value/ratio/scale、stacks、`.chalk` 行号）、胜出者、被挡原因可读；`static=PASS` 0 诊断 + `conventions=PASS`。
- **困惑 / 缺口**：
  1. `sealed-forbid` 场景 `winners=1` 而 `contributions=0`，不熟悉 GATE 的人容易把「胜出者」误读为「参与值的来源」；
  2. `override-tier` 的「来源贡献」列 5 条（含被覆盖的 4 条），而 Task A 契约 `contributions` 只含最高覆盖胜出 `ref`——同名不同义，REPORT 未说明；
  3. `attribute` 6 个场景 `stacking` 全为 `none`：没有叠层 cap / 刷新 / `DETACH`、没有运行期 `tie_break=error`（`ok:false` / `value:null` / `E_OVERRIDE_TIE`）示例 → 只看 attribute 无法看到 E1 关键行为；**建议真实走查时同时展示 `state` 模式**（含 cap/refresh/expire/rank），并在 REPORT 或走查说明里标出「覆盖并列」的拒收样例；
  4. `annotations.json` 5 条规则 59 行需手写，且与 `system.chalk` 结构信息双写，改 E1/E2 时容易漂移；S1 明确「只愿作为一次性迁移 sidecar」，S2 认为小规模可接受、上百规则成本高；两者都建议**从声明生成骨架 / 默认值继承 / schema 校验**，而不是纯手写；
  5. **最大障碍**（两人一致）：**无法直接接现有引擎 / 工作流**——0.1 只有声明，L1 靠 sidecar，运行需把实例/事件映射成 `scenarios.json` 的 Rulebase 结构，落地还要适配层；其次是标注手工同步与编辑器无补全/校验。
- **对 E1/E2 方式的评价**：模式库对「改语义」有静态检查兜底（`tie_break` / `tier` 改错会尽早暴露）是优点；但 `attribute` 当前 `stacking` 全是 `none`，E1 在模式库侧不是「改一个常量」而是「先扩 annotation 模型、检查器和场景」；E2 更贴合（`tie_break` 已是显式字段，但需检查器/求值器支持新枚举）。S1 结论：模式库适合稳定规则治理，不适合快速试验期频繁改规则。

## 6. 结论与边界

- **流程**：执行包与 `harness.js` 端到端可用；`start/submit/phase/annotate/report` 全跑通；`--consent`、`--assistance`、盲法输出（仅 `PASS/FAIL` + 字段名）、阶段复制、行数/LCS 变更统计均正常。
- **隔离**：原始记录只在 `.chalk-tmp/f5-sim-runs/`（gitignored）；`execution/runs/` 未被写入；未生成 `RESULTS.md`；`TASK-CARD.md` §4 真实用户表保持为空。
- **口径不变**：真实参与者仍 **0 / 2**；D-09 未满足；F-5 未闭环；B3 未关闭。本文件所有数字禁止被引用为「CHALK 优于/劣于传统方案」或「用户耗时/错误率」的证据。
- **下一步**：项目方按 [RECRUIT.md](RECRUIT.md) 招募 2 名真实参与者；执行前先按 §4 的决定修订任务书（同一版本给两人），然后按 [FACILITATOR.md](FACILITATOR.md) 执行并生成 `RESULTS.md`。
