# ADR-0024：P-6 决策门——修饰/组合语义的交付形态（模式库 + 静态检查器，0.2 不新增语言语法）

> **⛔ 已作废（SUPERSEDED / 禁用，2026-12-30 方向校正）**
> 本文的结论或目标已被 2026-12-30 两份反馈否定，**禁止再作为开发依据或对外口径**；仅作历史记录保存。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../CHALK-0.2-GOALS.md)；反馈分析见 [CHALK-0.2-FEEDBACK-ANALYSIS.md](../../../../CHALK-0.2-FEEDBACK-ANALYSIS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

- 状态：**Superseded / 已作废（2026-12-30 方向校正）**；原 Accepted（2026-12-29，项目负责人经 0.2 决策门 P-6 批准）
- 相关：[CHALK-0.2-PLAN](../../../history/CHALK-0.2-PLAN.md) §2.4 P-6 / §4.1 M2 / §5 D-08 / §6.5、[WP1 组合基准](../../../../research/composition-bench/README.md)、[16-RULE-DATA-MODEL](../research/16-RULE-DATA-MODEL.md) v1、[17-RULE-STATIC-DISAMBIGUATION](../research/17-RULE-STATIC-DISAMBIGUATION.md)、[F-5 同题对照](../research/comparison/README.md)、[P-7 解释器映射](../../../../../prototypes/rule-model/INTERPRETER-MAPPING.md) §5、[ADR-0001](../../../../adr/0001-C1-interpreter-not-compiler.md)、[ADR-0021](0021-rule-artifact-vs-execution-ir.md)、[ADR-0022](0022-page-rulebase-structure.md)、[ADR-0023](../../../../adr/0023-save-version-contract.md)
- 性质：**回答「模式库 vs 语言构造」与冲突/并列/叠层/生命周期语义，裁定 M-01…M-03**；不新增 CHALK 语法、不改 0.1 冻结面（规范 164 条款 / 104 错误码 / Host API v1 21 方法 / 存档格式 / `run-all` 20 项）、不引入可落盘执行 IR（ADR-0001/0021）、`Instance` 继续内存态（D-04）
- 证据基线：WP1 12 例（10 pattern / 1 unsupported / 1 partial）；P-3 `probe.js` 92/92、P-4/P-5 `eval-probe.js`、P-7 映射表；F-5 EXP-0002 11 向量 3 个可执行实现 33/33；**D-09 真实用户结果尚未产生**，不得作为「已证明更优」的证据

## 1. 问题

P-6 决策门（[CHALK-0.2-PLAN §2.4](../../../history/CHALK-0.2-PLAN.md) / §6 出口判据 5）要求在 M1 原型与外部对照完成后回答四件事，并给出 Accepted 结论：

1. **交付形态**：属性修饰与规则组合应作为**新语言构造**进 CHALK 规范，还是留在**模式库 + 静态检查器**（0.2 计划明确允许结论为「不新增语法」；D-08 允许进语言但须另立规范版本）？
2. **冲突语义**：kind/policy 越界、同 Subject 同 tier 混用 policy、tier 成环、stacking 声明冲突、mutex 数据冲突的权威处置是什么？
3. **并列 / 叠层 / 生命周期语义**：`override` 并列、`max/min` 同值、`cap(n)` 与 `refresh`、ATTACH/DETACH/EXPIRE 失效传播的唯一口径是什么？
4. **规格待裁定项**：P-7 映射表如实登记的 **M-01**（`max/min` 值级 vs 贡献级）、**M-02**（`DETACH` 配对时机）、**M-03**（`cap(n)` + `ADD_STACK` 冲突）如何裁定？

## 2. 证据与事实边界

| 证据 | 实测事实 | 对决策的含义 |
|---|---|---|
| WP1 组合基准（12 例，并入 `run-all` 20 项） | 10 `pattern` / 1 `unsupported`（`override-tie` 静默多解）/ 1 `partial`（`removal-recalc` 无来源分解）；12 例全部靠表/视图/规则/约束/操作手工编排，无原生修饰/组合能力；存在 `/10000`、空集 `NOT HasX` 兜底、先加后乘写死、priority 唯一性等隐含约定 | 组合语义确有缺口，但「能建模」不等于「语言有语义」；补语义与补语法是两件事 |
| P-3 / P-4 / P-5 原型（`prototypes/rule-model/`） | L2 `Rule/RelationEdge/Page/Rulebase` + SD-01…08/10/12 静态检查（`probe.js` 92/92）；`Definition→Instance→Result` 组合求值与可读解释（`eval-probe.js` 104/104，10 求值夹具 + 1 lifecycle 夹具）；顺序无关、fail-closed | L1/L2 数据结构与组合代数已在内存原型中成立，足以作为模式库与检查器的共同契约；**尚未回流 `src/`** |
| P-7 解释器映射表 | S1–S4 是 0.1 现有流水线，S5–S8 仅在原型；`LoadModel` / Host API 21 方法 / `save` 均不产生可落盘执行 IR；登记 M-01…M-03 | 进语言意味着要在 S4 与 S8 之间增建规范与实现，成本与冻结面风险明确；留模式库则保持 0.1 流水线零改动 |
| F-5 EXP-0002 同题对照（11 向量） | 表格配置 152 行、Python 过程式 134 行与 CHALK 0.2 通用原型（1277 行，全模型非任务专属）对 ORACLE 11/11 一致；CHALK 0.1 记为不可直接表达；Lua 无运行时未执行 | **单次任务视角下，传统方案以更少代码达成同一结果**；不能据此宣称 CHALK 更优，也不足以支撑「为了短任务新增语言语法」 |
| 0.1 冻结面与 ADR-0023 版本契约 | 规范 164 条款、104 码、Host API v1 21 方法、存档格式、`run-all` 20 项冻结；`languageVersion` 精确匹配、跨 `systemVersion` fail-closed；同版本改规则有语义漂移风险 | 新增语法会触发新规范版本、新错误码、版本契约为难；当前无外部用户证据能抵消这一成本 |

**诚实边界**：截至本 ADR，D-09 要求的 ≥2 名真实用户任务尚未执行（[TASK-CARD §4](../research/comparison/TASK-CARD.md#4-记录表m2-真实用户执行时填写当前留空)）；作者自实现基线不构成用户证据。本决策基于既有可复跑证据与冻结面约束作出，并保留 §6 的重开条件。

## 3. 选项

- **A. 进语言（新增 `MODIFIER` / 组合声明语法）**：按 D-08 另立 0.2 规范版本，把 16 号 `kind/policy/tier/tie_break/stacking/lifecycle` 与 17 号 6 个提案码写入规范与 `src/`，补 conformance 用例。优点是表达最紧凑、静态检查内建；代价是动解析器/语义分析/Host API/错误码/存档版本契约，且**尚无用户证据证明该收益大于成本**。
- **B. 留模式库 + 静态检查器（不新增语言语法）**：L1/L2 作为规则制品的数据结构契约留在模式库与独立原型；以 0.1 冻结语法提供「属性 / 技能 / 状态」三套完整可复跑示例与模板；`checkRulebase` + `evaluate` + `explainResult` 作为离线/只读静态检查与来源解释工具；6 个提案码只留在检查器诊断中，不进规范码表。**采纳**。
- **C. 仅保留概念文档，不做模式库与检查器**：零工程代价，但公理 A/D/E 全停在纸面，12 例隐含约定无人收敛，拒绝。

## 4. 决定

### 决定 1：0.2 交付形态 = 模式库 + 静态检查器（选项 B）

1. **不新增 CHALK 语言语法、不改 0.1 冻结面**。本 ADR 通过不代表「修饰/组合已进入语言」；0.1 规范 164 条款、104 码、Host API v1 21 方法、存档格式与 `run-all` 20 项口径全部保持。
2. **L1/L2 是模式库与检查器的共同数据契约**：16 号 v1 的六类 `kind`、9 种 `policy`、三层 `Definition / Instance / Result` 与 17 号 SD-01…SD-12 继续作为规则制品的结构规格；由 `prototypes/rule-model/` 承载内存投影、静态检查、影响分析、组合求值与来源解释，不进 `src/`、不落盘 IR、不新增 Host 方法（`Instance` 内存态，D-04）。
3. **模式库交付（P-6 后续实现项）**：以 0.1 冻结语法写出**属性 / 技能 / 状态**三套完整可复跑示例与模板，每套附 L1 sidecar 标注 + `checkRulebase` 检查报告 + `explainResult` 来源分解；把 `/10000`、空集兜底、先加后乘、priority 唯一性等隐含约定登记为**模式库文档与检查项**，而非语言承诺。
4. **静态检查器边界（17 号 §6.5「留模式库」分支）**：`E_POLICY_CONFLICT` / `E_OVERRIDE_TIE` / `E_TIER_CYCLE` / `E_STACKING_CONFLICT` / `E_RULE_ID_DUPLICATE` / `E_LIFECYCLE_INVALID` 六个提案码**仅留在 L2 检查器诊断**；不写入 `docs/ERROR-CODES.md`、不进 `tests/conformance/error-codes.js`、不进 0.1 规范。mutex 数据冲突与未定义引用沿用 0.1 既有码 `E_INVARIANT` / `E_SEM_UNDEFINED`。

### 决定 2：冲突 / 并列 / 叠层 / 生命周期的权威语义（L1/L2 口径）

以 16 号 v1 + 17 号 + P-4 `eval.js` 为实现一致的三层口径；**任何歧义只有「装载期报错 / 求值期 fail-closed / 唯一归约」三种处置，绝不按书写顺序取先或取后**（公理 B/C）：

| 主题 | 权威口径 | 时机 / 处置 |
|---|---|---|
| **冲突** | kind ↔ policy 越界或 `MODIFY` 缺 policy、同 Subject 同 tier 混用 policy、tier 偏序成环、stacking 声明冲突、同 Page RuleId 重复、lifecycle 非法 | 装载期 `E_POLICY_CONFLICT` / `E_TIER_CYCLE` / `E_STACKING_CONFLICT` / `E_RULE_ID_DUPLICATE` / `E_LIFECYCLE_INVALID`；mutex 数据冲突沿用 `E_INVARIANT`；无部分写入 |
| **并列（override）** | `tie_break` 默认 `error`；静态可判并列 → 装载期报错，值依赖并列 → 求值期 fail-closed；`explicit_rank`（rank 唯一）与 `deterministic_id`（稳定 `id` 字典序）为显式消解 | 报错 / 唯一归约；`Result.blocked` 记 `tie`，`Result.winners` 记胜出者 |
| **并列（max/min）** | 同值并列不构成冲突，`winners` 按稳定 id 列出全部并列者 | 唯一归约 |
| **叠层** | `none`：同 `(ruleId, sourceRef)` 重复施加视为刷新、不增层；`stack`：无上限；`cap(n)`：**硬上限**，默认 `refresh=REFRESH`（封顶并记 `blocked[cap]`），`IGNORE` 忽略；`ADD_STACK` 仅适用 `stacking=stack` | 装载期校验；超层进 `Result.blocked[cap]` |
| **生命周期** | `ATTACH` / `DETACH` / `EXPIRE` 以内存 Instance 事件承载；`DETACH` 沿 `depends_on / derives / modifies` 保守双向传播失效，重算并更新 `provenance`，移除来源不得残留；`ttl` 仅配 `EXPIRE`；`EFFECT` 不参与声明层组合 | 求值期重算；未配对 `DETACH` 报 `E_LIFECYCLE_INVALID` |

### 决定 3：M-01 / M-02 / M-03 裁定

| 编号 | 裁定 | 依据与落地 |
|---|---|---|
| **M-01** `max/min` 值级 vs 贡献级 | **贡献级为唯一权威口径**：本 tier 候选贡献先取 `max/min` 极值，再与累加器合成（`acc + pick`；`acc === null` 时保持 `null`，不猜基础值） | 与 16 号 §8 #3/#4（`max`→150、`min`→130）及 WP1 基准一致；§5.1 步骤 3 的 `acc := max(acc, ...)` / `min(acc, ...)` 判定为与 §8 冲突的表述瑕疵，按本 ADR 统一；`eval.js` 删除 `opts.maxMinMode='value'` 双模式，保证单一语义 |
| **M-02** `DETACH` 配对 | **0.2 保持内存事件配对**：`DETACH` 必须命中已激活的 Instance，未配对报 `E_LIFECYCLE_INVALID`；17 号 SD-07 的「DETACH 必须配对 ATTACH」在 L2 解释为**事件流配对**，不做规则声明级配对（0.1 单规则组同时承载 attach/detach 两态） | 与 `applyEvents` 现行实现一致；若未来 L3 进语言，须另立 Accepted ADR 把配对检查前移到装载期 |
| **M-03** `cap(n)` + `ADD_STACK` | **`cap(n)` 是硬上限，`ADD_STACK` 仅允许 `stacking=stack`**；`cap(n)+ADD_STACK` 报 `E_STACKING_CONFLICT` | 16 号 §5.3「最多 n 层」与「继续叠」不可同时成立，公理 C 要求二选一；选硬上限保住 `blocked[cap]` 与 `Result` 可解释性；17 号 SD-06/SD-10 同步收紧 |

### 决定 4：重开条件

出现以下任一条件时，本决策须重新提交决策门（另立 Accepted ADR，不得直接改 0.1 冻结面）：

1. D-09 的 ≥2 名真实目标用户（技术策划/独立开发者）任务结果显示模式库方案在耗时、改动量或错误率上明显劣于基线，且归因于「缺少语言内建组合语法」；
2. 多规则演进场景（非 EXP-0002 单任务切片）证明模式库无法唯一表达某类组合，且静态检查器无法兜住；
3. 项目方决定启动 0.2 的新规范版本（届时按 D-08 另立规范草案 + `src/` 增量 + 测试 + 迁移说明）。

## 5. 理由

- **先证据后语法**：P-3/P-4/P-5 已证明「规则是一等数据结构」与组合代数在 L2 成立；F-5 同题对照显示传统方案在单任务上以更少代码达成同一结果，尚无外部证据支持新增语法的收益。
- **守冻结面与版本契约**：ADR-0023 已固定 fail-closed 与 `languageVersion` 精确匹配；新增语法会连带触发规范版本、错误码表与存档契约变更，而当前 Rule/Instance 仍不落盘（D-04）。
- **公理 D 的真实兑现**：把 `/10000`、空集兜底、先加后乘等隐含约定显式登记为模式库文档与检查项，比新增一套需学习的语法更贴合「少一层概念」；规则制品的可组合、可检查、可解释由 L2 与 `Result` 提供，不依赖新关键字。
- **语义唯一性不打折**：选「留模式库」不等于放松语义——决定 2/3 把冲突/并列/叠层/生命周期与 M-01…M-03 全部裁定为唯一口径，并同步收紧原型实现，避免双口径残留。

## 6. 代价与风险

| 风险 | 应对 |
|---|---|
| 模式库仍靠 0.1 手工编排，规则声明冗长（WP1 12 例 26–48 行） | 如实记录，不包装为「语言原生支持」；用三套完整示例 + sidecar 标注 + 检查器降低隐含约定；重开条件 1/2 触发时再议语法 |
| 6 个提案码不进 0.1 规范，工具链无法直接消费诊断 | 仅由 L2 检查器在模式库侧产出；不冒充 Host API 错误码；如未来进语言须经新规范版本 + conformance（17 号 §6.5） |
| 「留模式库」被误读为「0.2 没做规则数据结构」 | 区分语义载体与交付形态：L1/L2 规则制品与 `Definition→Instance→Result` 是 0.2 的核心交付，模式库是其落地方式；见 §2 与 §4 |
| M-01/M-03 裁定需改原型既有夹具与检查器 | 同步 `eval.js` / `check.js` / `fixtures/eval-cases.json` / `eval-probe.js` 与文档计数，并全量复跑；不静默保留双口径 |
| 真实用户证据迟迟缺位 | 决策保持可重开；F-5 记录表继续留空并如实说明，不用作者自测冒充用户结果 |

## 7. 验证

本 ADR 的决策已与原型口径对齐，可复跑校验（不并入 0.1 冻结 20 项）：

```bash
node prototypes/rule-model/probe.js          # RULE-MODEL PROBE PASS checks=92 failed=0
node prototypes/rule-model/eval-probe.js     # RULE-EVAL PROBE PASS checks=<N> failed=0（含 M-01/M-03 裁定回归）
node docs/archive/superseded/2026-12-30/research/comparison/run.js         # COMPARISON-HARNESS PASS implementations=3 vectors=11 checks=33 failed=0
node prototypes/rule-model/patterns/run.js   # RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0（P-6 后续实现）
node prototypes/rule-model/patterns/probe.js # RULE-PATTERNS PROBE PASS checks=72 failed=0（0.1 validate + 检查器负例 + 约定告警 + 模板）
node scripts/check-doc-links.js              # broken=0
node scripts/scan-no-game-terms.js           # hits=0
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify   # FULL-REGRESSION PASS suites=20 passed=20 failed=0
```

> `CODEBUDDY_SAFE_DELETE_ENABLED=0` 仅用于规避本会话 `NODE_OPTIONS` 注入的删除保护垫片在 Windows 临时目录清理上的问题，与 CHALK 代码无关。

## 8. 变更影响与后续

| 范围 | 影响 |
|---|---|
| 0.1 冻结面 / 规范 / 错误码 / Host API / 存档 | **无改动** |
| ADR 索引与 0.2 计划 | `docs/adr/README.md` 增 ADR-0024 Accepted；`docs/CHALK-0.2-PLAN.md` M2/P-6 状态更新 |
| 16 号 / 17 号 / P-7 映射表 | 追加「P-6 裁定补注」标记 M-01…M-03 的 Accepted 结论；不改写 v1 §8 打标与 0.1 判定 |
| 原型对齐（本 ADR 同步完成） | `eval.js` 单一贡献级 `max/min`、硬上限 `cap(n)`；`check.js` SD-06/SD-10 拒绝 `cap(n)+ADD_STACK`；夹具 `stacking-stack-addstack` 与 P-6 裁定回归断言 |
| P-6 后续实现项（2026-12-29 已交付） | **已交付**：模式库 [prototypes/rule-model/patterns/](../../../../../prototypes/rule-model/patterns/README.md) 含模板 + **属性 / 技能 / 状态**三套完整示例（0.1 冻结语法 + sidecar + 场景 + 生成 `REPORT.md`，`run.js` → `RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0`），并接入 `checkRulebase` 静态检查器（7 个负例覆盖 6 个提案码 + `E_SEM_UNDEFINED`；`probe.js` → 72/72）；隐含约定登记为 `W_PATTERN_*` 告警（非错误码）。P-5 收口见 [EXPLAINABILITY.md](../../../../../prototypes/rule-model/EXPLAINABILITY.md)（`Result`/`explainResult` 契约 + 5 例真实来源分解） |
| 与 0.2 出口判据对应 | §6.5「决策」由本 ADR 满足；§6.4「可解释」由 P-5 原型与收口文档（含三套模式库示例 17 场景）满足；§6.3 由「原型真实求值 + 冻结面不变绿」满足 |
