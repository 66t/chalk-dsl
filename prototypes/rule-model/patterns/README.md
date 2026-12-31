# 模式库（P-6 后续实现）· 属性 / 技能 / 状态三套示例 + 静态检查器接入

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../docs/CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../docs/CHALK-0.2-CLEANUP-LEDGER.md)。

> 对应：[CHALK-0.2-PLAN.md](../../../docs/archive/history/CHALK-0.2-PLAN.md) M2 · P-6 后续实现项；决策依据：[ADR-0024](../../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md) 决定 1.3 / 1.4（**留模式库 + 静态检查器，0.2 不新增语言语法**）。
> 语义权威：[16-RULE-DATA-MODEL.md](../../../docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md) v1；静态消歧：[17-RULE-STATIC-DISAMBIGUATION.md](../../../docs/archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)。
> 性质：**只读原型**——0.1 冻结语法（R1–R4 子集）写示例；`checkRulebase` / `evaluate` / `explainResult` 只读运行；不改 `src/`、不改 0.1 冻结面、不落盘规则制品、不生成执行 IR、不进 `run-all` 的 20 项口径。

## 1. 运行

```bash
# 三套示例 + 静态检查器（17 个场景）
node prototypes/rule-model/patterns/run.js
# 期望末行：RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0

# 重新生成每套示例的 REPORT.md（确定性输出，无时间戳/绝对路径）
node prototypes/rule-model/patterns/run.js --write

# 机器可读报告（纯数据）
node prototypes/rule-model/patterns/run.js --json

# 可复跑探针：0.1 validate + 投影 + 静态检查 + 场景断言 + 报告一致性 + 负例 + 约定告警 + 模板 + 既有探针保持
node prototypes/rule-model/patterns/probe.js
# 期望末行：RULE-PATTERNS PROBE PASS checks=72 failed=0
```

## 2. 目录

| 路径 | 作用 |
|---|---|
| `attribute/` | **示例 01 · 属性修饰**：`system.chalk` + `content.chalkc` + `annotations.json`（L1 sidecar）+ `scenarios.json`（内存 Instance）+ `REPORT.md`（生成报告） |
| `skill/` | **示例 02 · 技能**：消耗修正（add/mul/override）+ 使用准入（GATE union/forbid/mutex） |
| `state/` | **示例 03 · 状态**：叠层 `cap(3)`/REFRESH、限时 `EXPIRE`/ttl、`explicit_rank` 覆盖、ATTACH/DETACH/EXPIRE 重算 |
| `_template/` | **模式库模板**：复制为新模式的骨架（0.1 语法 + sidecar + 场景；探针验证 0.1 validate 与检查/求值通过） |
| `negative/cases.json` | **静态检查器接入负例**：在真实示例 sidecar 上施加最小 patch，断言 `checkRulebase` 报出对应提案码 |
| `run.js` | 运行器 / 静态检查器接入点：装载 → 投影 → `checkRulebase` → 场景 `evaluate`/`explainResult` → 报告与告警 |
| `conventions.js` | 隐含约定检查项（`W_PATTERN_*` **告警**，非错误码） |
| `probe.js` | 可复跑探针（72 checks） |

## 3. 三套示例与覆盖

每套示例都是**完整的 0.1 模型**（`src/cli.js validate` 0 诊断）+ **L1 sidecar 标注**（把 0.1 声明映射为 `Rule` 的 Subject / Meaning.kind / Composition / Applicability）+ **内存 Instance 场景**（`scenarios.json`：基础值 / 上下文 / Instance / 生命周期事件 → 断言 + `explainResult` 文本）。

| 示例 | Subject | 规则与组合 | 场景（数量） |
|---|---|---|---|
| `attribute` 属性修饰 | `Attribute:Hero.atk` | `EffectiveAtk`/`RageAtk`：`MODIFY add` tier 0；`PctMod`：`MODIFY mul` tier 1（实例显式 `ratio/scale`）；`OverrideMod`：`MODIFY override` tier 5（`tie_break=error`）；`Sealed`：`GATE forbid` tier 6；`RageAtk` 带 `when hp < 50` | `flat-pct`（100 + (20+30) → ×1.5×2 = **450**）、`add-empty`（**100**，不兜底）、`override-tier`（**400**，低 tier 4 来源 `blocked[override]`）、`sealed-forbid`（**100**，`blocked[forbid]`）、`when-hit`（**140**）、`when-miss`（**120**，`blocked[condition]`） |
| `skill` 技能 | `Attribute:Skill.cost`、`Action:use_skill` | 消耗：`CostAdd` tier 0 add、`CostMul` tier 1 mul（`ratio 50/scale 100`）、`CostOverride` tier 5 override；准入：`CanUseSkill` GATE union tier 0、`Blocked` GATE forbid tier 1、`Busy` GATE mutex tier 2 | `allow`（30+10→×0.5 = **20**）、`forbid`（准入 `CanUseSkill` `blocked[forbid]`，仅 `Blocked` 胜出）、`mutex-conflict`（两个 `Busy` 来源 → **`E_INVARIANT`** fail-closed）、`override-cost`（**15**，低 tier 2 来源 `blocked[override]`）、`no-cost-mod`（**30**，空集） |
| `state` 状态 | `Attribute:Hero.def` | `GuardStack`：add tier 0，`stacking=cap(3)` / `refresh=REFRESH` / `lifecycle=ATTACH`；`TimedGuard`：add tier 1，`EXPIRE` / `ttl=2`；`GuardPct`：mul tier 2；`GuardOverride`：override tier 5，`explicit_rank` / `rank=5`；`Sealed`：forbid tier 6 | `stack-cap-refresh`（4 层封顶 3 → **130**，`blocked[cap]`）、`detach-recalc`（DETACH 后 **120**，`guard#2` 不残留）、`expire-attached`（**115**）、`expire-after`（**100**，provenance 清空）、`override-rank`（rank 8 胜出 **250**，`[tie]`+`[override]`）、`sealed-forbid`（**100**，`[forbid]`） |

每套示例生成 `REPORT.md`，包含：0.1 声明 → L2 投影表（kind/policy/tier/stacking/refresh/lifecycle/tie_break/Subject）、`checkRulebase` 结果、逐场景断言与 `explainResult` 原文、隐含约定告警结果。

## 4. 模板用法

1. 复制 `_template/` 为新目录（如 `prototypes/rule-model/patterns/mine/`）。
2. `system.chalk`：用 0.1 冻结语法写表 / 视图 / 规则；`content.chalkc`：写内容包数据。
3. `annotations.json`：按 `main.<声明名>` 给 `subject` / `meaning.kind` / `composition.*` / `applicability.when`；`MODIFY` 必须显式 `policy`，`override` 必须显式 `tie_break`。
4. `scenarios.json`：给出 `base` / `context` / `instances`（或 `events`：`ATTACH`/`DETACH`/`EXPIRE`）与 `expect.bySubject` 断言；至少保留一个空集场景（`add-empty` 式）。
5. 运行 `node prototypes/rule-model/patterns/run.js mine --write`；0 失败 0 告警即接入完成。
6. 模板本身由 `probe.js` 持续校验（0.1 validate、`checkRulebase`、2 个场景、0 告警）。

## 5. 隐含约定登记（模式库文档 + 检查项，不是语言承诺）

对照 ADR-0024 决定 1.3：把 0.1 手工编排里的隐含约定显式登记。检查项只产出 `W_PATTERN_*` **告警**；确定性判定仍由 `checkRulebase`（装载期）与 `evaluate`（求值期 fail-closed）负责。

| # | 隐含约定（0.1 常见写法） | 问题 | 模式库显式写法 | 检查项 / 检查器 |
|---|---|---|---|---|
| 1 | `/ 10000` 百分比（`pct = 150` 表示 ×1.5） | 分母随因子数/来源口径变化（WP1 隐含约定） | `mul` 实例显式 `ratio` + `scale`（或 `factor`） | `W_PATTERN_MUL_EXPLICIT`（mul 来源缺显式 factor/ratio+scale）；`W_PATTERN_SCALE_LITERAL`（0.1 源文本出现 `10000`） |
| 2 | 空集兜底分支（`NOT HasX` → 默认值） | 无来源时猜默认值，违反 D11 | 无贡献时有效值 = 基础值，`contributions=0`；不写兜底修饰 | `W_PATTERN_EMPTY_SET`（至少一个空集场景证据：`value = base` 且 `contributions = 0`）；`evaluate` 空集不隐式兜底 |
| 3 | 先加后乘写死在同一规则里 | 组合顺序靠表达式写法，不可检、不可换序 | `add` 与 `mul` 分属不同 tier 且 `tier(add) < tier(mul)` | `W_PATTERN_PIPELINE_ORDER`（add 最高 tier 不低于 mul 最低 tier 时告警）；同 tier 混 policy 由 `checkRulebase` 报 `E_POLICY_CONFLICT` |
| 4 | priority 并列靠「唯一/先写」 | 书写顺序被当成语义（公理 B/C） | `override` 显式 `tie_break=error`（值依赖并列 fail-closed）或 `explicit_rank`（整数 rank）或 `deterministic_id` | `W_PATTERN_OVERRIDE_TIE`（sidecar 未显式声明 `tie_break`）；`checkRulebase` SD-03/SD-04；求值期 `E_OVERRIDE_TIE` |
| 5 | 禁与允许的先后 | 禁止是否优先不明确 | `forbid` 优先于全部修饰；被挡来源记 `blocked[forbid]` | `evaluate`（`E_INVARIANT` 仅用于 `mutex` 冲突）；`checkRulebase` SD-01/SD-02 |
| 6 | 叠层上限与刷新混用 | 「最多 n 层」与「继续叠」同时成立是歧义 | `cap(n)` 硬上限（默认 `REFRESH`）；`ADD_STACK` 仅限 `stacking=stack` | `checkRulebase` SD-06/SD-10（`E_STACKING_CONFLICT`）；`blocked[cap]` |
| 7 | 移除靠手工删除 + 重算 | 失效传播与 provenance 残留无人检查 | 内存 `ATTACH/DETACH/EXPIRE` 事件流；`DETACH/EXPIRE` 沿 `depends_on/derives/modifies` 失效传播并重算 | `checkRulebase` SD-07（`E_LIFECYCLE_INVALID`）；`evaluate` / `applyEvents`（未配对 `DETACH` 报 `E_LIFECYCLE_INVALID`） |

## 6. 静态检查器接入

- **正向**：`run.js` 对每套示例做 `projectModel({annotations})` → `checkRulebase(rb)`；三套示例均 **0 诊断**（报告中「2. 静态检查」）。
- **负向**（`negative/cases.json`，探针执行）：

| 负例 | 施加的 patch | 期望提案码 |
|---|---|---|
| `attribute-missing-policy` | `main.EffectiveAtk` 的 `policy` 置空 | `E_POLICY_CONFLICT`（SD-01：MODIFY 不得猜） |
| `attribute-policy-mix` | `main.RageAtk` 改 `policy=max`（同 Subject 同 tier 与 `add` 混用） | `E_POLICY_CONFLICT`（SD-02） |
| `attribute-tier-cycle` | `EffectiveAtk.higher_than=[RageAtk]` 且 `RageAtk.higher_than=[EffectiveAtk]` | `E_TIER_CYCLE`（SD-05） |
| `skill-ttl-mismatch` | `main.CostAdd` 改 `lifecycle=ATTACH` + `ttl=3` | `E_LIFECYCLE_INVALID`（SD-07） |
| `state-cap-addstack` | `main.GuardStack` 改 `refresh=ADD_STACK`（`cap(3)` 硬上限） | `E_STACKING_CONFLICT`（SD-06/M-03） |
| `state-rank-duplicate` | `main.GuardPct` 改为同 tier 5 的 override 且 `rank=5` | `E_OVERRIDE_TIE`（SD-03 重复 rank） |
| `state-undefined-ref` | `main.GuardStack.higher_than="NoSuchRule"` | `E_SEM_UNDEFINED` |

- 诊断码边界（ADR-0024 决定 1.4）：`E_POLICY_CONFLICT` / `E_OVERRIDE_TIE` / `E_TIER_CYCLE` / `E_STACKING_CONFLICT` / `E_RULE_ID_DUPLICATE` / `E_LIFECYCLE_INVALID` 六个提案码**仅留在 L2 检查器诊断**；不写入 `docs/ERROR-CODES.md`、不进 `tests/conformance/error-codes.js`、不改 0.1 规范 164 条款与 104 码；`mutex` 数据冲突沿用 `E_INVARIANT`。
- `W_PATTERN_*` 是模式库侧告警（`conventions.js`），既不是提案码也不是 0.1 错误码，`checkRulebase` 不产出它们。

## 7. 边界与不做

- **不新增语法**：`annotations.json` 是 sidecar 过渡输入，不是持久化格式、不是执行 IR（ADR-0021/0022/0024；D-04 `Instance` 仍为内存态）。
- **0.1 冻结面不动**：规范 164 条款、104 错误码、Host API v1 21 方法、存档格式、`run-all` 20 项口径全部不变；示例只是被 0.1 工具链校验的普通 `.chalk` 模型。
- **不是完整执行器**：`evaluate` 只消费 `Rule` 的结构与 sidecar 字段；示例的 0.1 规则（Horn 子句/视图）用于证明模型符合冻结语法，0.2 原型不重新解释其 SQL/子句文本（见 [P-7 映射表](../INTERPRETER-MAPPING.md)）。
- **GATE Subject 的值形状**：`union` 的 `Action` subject 在 `Result.value` 中可能是一元集合（如 `[true]`），`forbid` 时 `value=null`；判定看 `winners` / `blocked`（详见 [P-5 收口](../EXPLAINABILITY.md)）。
