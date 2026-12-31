# P-5 收口：Result 有效值来源解释（0.2 M2）

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../docs/CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../docs/CHALK-0.2-CLEANUP-LEDGER.md)。

- 状态：**已收口（2026-12-29，M2）**——原型实现与三套模式库示例实证齐备；只读原型，不改 0.1 Host API `explain` / `prove` / `impact` 既有语义。
- 对应：[CHALK-0.2-PLAN.md](../../docs/archive/history/CHALK-0.2-PLAN.md) §2.4 **P-5**（Result 有效值解释，原 WP4）与 §6 出口判据 4；语义权威：[16-RULE-DATA-MODEL.md](../../docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md) v1 §5/§6；消歧与求值期处置：[17-RULE-STATIC-DISAMBIGUATION.md](../../docs/archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md) §2/§4；交付形态与 M-01…M-03 裁定：[ADR-0024](../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md)。
- 实现：`eval.js`（`evaluate` / `explainResult`）、模式库示例（`patterns/attribute`、`patterns/skill`、`patterns/state` 的逐场景解释）、探针 `eval-probe.js`（107/107）与 `patterns/probe.js`（72/72）。
- 文件说明：0.2 计划中 P-5 的原定产出名为 `docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md`，该独立文件**未落盘**——`scripts/verify/verify-r0.mjs` 冻结 `docs/research` 顶层 `.md` 为 16 篇；P-5 收口文档改落于本文件（与 P-7 映射表落于 `prototypes/rule-model/` 的处理一致）。

## 1. 交付物与输出契约

`evaluate(rb, state)` 的 `Result`（16 号 §6）：

| 字段 | 形状 | 含义 | 确定性 |
|---|---|---|---|
| `value` | number / null（`union` 为集合数组） | 该 Subject 的有效值 | 与 Instance/Rule/edge 书写顺序无关 |
| `contributions[]` | `{ruleId, sourceRef, value, factor, ratio, scale, rank, tier, policy, stacks, provenance}` | 实际进入求值的来源贡献（每层一条）；`forbid` 命中时被清空 | 稳定排序（canonical） |
| `winners[]` | `{ruleId, sourceRef, reason, ...}` | 各 tier 的胜出者；跨 tier `override` 时低 tier 胜出者被移出并记入 `blocked` | 稳定排序 |
| `blocked[]` | `{ruleId, sourceRef, reason, ...}` | 被挡来源及原因：`cap` / `forbid` / `condition` / `tie` / `override` / `mutex`；`cap` 带 `stacks`（溢出层数） | 稳定排序 |
| `provenance` | `{subject, base, tiers[], sources[]}` | 基础值、逐 tier 管线日志、来源定位（`file/line/col/expandChain`） | 稳定排序；快照可复现 |

顶层：`{ ok, diagnostics[], results{subject -> Result}, instanceFingerprint, resultFingerprint }`。`ok=false` 时 `resultFingerprint=null`，`diagnostics` 给出码与信息（`E_OVERRIDE_TIE` / `E_INVARIANT` / `E_POLICY_CONFLICT` / `E_LIFECYCLE_INVALID` / `E_SEM_UNDEFINED`）。

`explainResult(res, subjectKey)` 的文本行契约（中文可读，供人与 AI 直接阅读）：

| 行 | 触发条件 | 示例 |
|---|---|---|
| `Subject <key>` | 始终 | `Subject Attribute:Hero.atk` |
| `基础值: <base 或 无>` | 始终 | `基础值: 100` |
| `tier <n> / <policy>: <k> 条胜出 → <值>` | 每个经过的 tier | `tier 1 / mul: 2 条胜出 → 450` |
| `贡献: 无（空集不隐式兜底）` | 无 tier 日志（无贡献） | 空集场景 |
| `来源贡献:` + `  + <ruleId> (<sourceRef>) [tier n, <policy>, value=… / ratio=…/scale=… / factor=…, stacks=…] @file:line` | 有贡献且非 fail-closed | 见 §3 |
| `有效值: <值>` | 始终 | `有效值: 450` |
| `胜出者: …` / `被挡: <rule>[<reason>], …` | 始终（无则 `无`） | `被挡: main.GuardOverride(guardian)[tie]` |
| `求值失败: <code> <message>; …` | `ok=false` | `求值失败: E_INVARIANT mutex 互斥冲突…` |

## 2. 已收口的硬口径（与 ADR-0024 一致）

1. **空集不隐式兜底**：无贡献时有效值 = 基础值，`contributions=[]`、`winners=[]`，解释显式写「空集不隐式兜底」（16 号 D11）。
2. **唯一执行 / fail-closed**：值依赖 `override` 并列（`tie_break=error`）报 `E_OVERRIDE_TIE` 并列出并列 `blocked[tie]`；`mutex` 多来源命中报 `E_INVARIANT`；绝不按书写顺序取先或取后。
3. **书写顺序无关**：Instance / Rule / RelationEdge 换序不改变 `resultFingerprint`（`eval-probe.js` [3] 与 `patterns/probe.js` 重跑确定性）。
4. **tier 升序管线**：低 tier 先、高 tier 后；同 Subject 同 tier 混用 policy 在装载期报 `E_POLICY_CONFLICT`，求值期再兜底一次。
5. **max/min 贡献级唯一口径（M-01）**：先取本 tier 候选贡献极值，再 `acc + pick`；`acc === null` 时保持 `null`，不猜基础值。
6. **叠层硬上限（M-03）**：`none` 同来源刷新；`stack` 共享层数可配 `ADD_STACK`；`cap(n)` 硬上限、默认 `REFRESH`、溢出记 `blocked[cap]`；`cap(n)+ADD_STACK` 由 `checkRulebase` 报 `E_STACKING_CONFLICT`。
7. **禁止优先**：`forbid` 命中时其他贡献记为 `blocked[forbid]`、`contributions` 清空，`value` 回到基础值。
8. **生命周期与 provenance**：`ATTACH/DETACH/EXPIRE` 事件驱动内存 Instance；`DETACH/EXPIRE` 沿 `depends_on/derives/modifies` 保守闭包传播失效、重算并更新 `provenance`；被移除来源不残留（`patterns/state` 的 `detach-recalc`、`expire-after`）。
9. **来源贡献显式化**：`mul` 的 `ratio/scale`（或 `factor`）与 `add` 的 `value` 在贡献与解释中原样呈现（`ratio=150/scale=100`），不再以 `/10000` 隐藏。

## 3. 来源分解实例（真实输出，≥3 例）

复跑 `node prototypes/rule-model/patterns/run.js` 或查看三套示例的 `REPORT.md` 可获得以下原文（`patterns/*/REPORT.md`）。

### 例 1 · 属性多重修饰 + 百分比乘区（`attribute/flat-pct`）

```text
Subject Attribute:Hero.atk
基础值: 100
tier 0 / add: 2 条胜出 → 150
tier 1 / mul: 2 条胜出 → 450
来源贡献:
  + main.EffectiveAtk (buff) [tier 0, add, value=30, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.EffectiveAtk (gear) [tier 0, add, value=20, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:50
  + main.PctMod (p1) [tier 1, mul, ratio=150/scale=100, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:67
  + main.PctMod (p2) [tier 1, mul, ratio=200/scale=100, stacks=1] @prototypes/rule-model/patterns/attribute/system.chalk:67
有效值: 450
胜出者: main.PctMod(p1), main.PctMod(p2), main.EffectiveAtk(buff), main.EffectiveAtk(gear)
被挡: 无
```

### 例 2 · 禁止优先（`attribute/sealed-forbid`）

```text
Subject Attribute:Hero.atk
基础值: 100
tier 6 / forbid: 1 条胜出 → 100
有效值: 100
胜出者: main.Sealed(seal)
被挡: main.EffectiveAtk(gear)[forbid], main.PctMod(p1)[forbid]
```

### 例 3 · 显式 rank 覆盖并列（`state/override-rank`）

```text
Subject Attribute:Hero.def
基础值: 100
tier 0 / add: 1 条胜出 → 110
tier 2 / mul: 1 条胜出 → 165
tier 5 / override: 1 条胜出 → 250
来源贡献:
  + main.GuardStack (guard#1) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:66
  + main.GuardPct (p1) [tier 2, mul, ratio=150/scale=100, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:74
  + main.GuardOverride (guardian) [tier 5, override, value=180, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:78
  + main.GuardOverride (fortress) [tier 5, override, value=250, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:78
有效值: 250
胜出者: main.GuardOverride(fortress)
被挡: main.GuardPct(p1)[override], main.GuardStack(guard#1)[override], main.GuardOverride(guardian)[tie]
```

### 例 4 · 移除重算与 provenance 清空（`state/detach-recalc`）

```text
Subject Attribute:Hero.def
基础值: 100
tier 0 / add: 2 条胜出 → 120
来源贡献:
  + main.GuardStack (guard#1) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/state/system.chalk:66
  + main.GuardStack (guard#3) [tier 0, add, value=10, stacks=2] @prototypes/rule-model/patterns/state/system.chalk:66
有效值: 120
胜出者: main.GuardStack(guard#1), main.GuardStack(guard#3)
被挡: 无
```

> `stacks` 在贡献/解释中表示**层序**（该来源是第几层贡献）；`guard#2` 被 DETACH 后不出现在贡献与解释中。完整来源增量见场景的 `invalidated` / `chain`。

### 例 5 · 准入禁止 + 消耗仍可解释（`skill/forbid`，多 Subject）

```text
Subject Action:use_skill
基础值: null
tier 1 / forbid: 1 条胜出 → null
有效值: null
胜出者: main.Blocked(silence)
被挡: main.CanUseSkill(adept)[forbid]
Subject Attribute:Skill.cost
基础值: 30
tier 0 / add: 1 条胜出 → 40
tier 1 / mul: 1 条胜出 → 20
来源贡献:
  + main.CostAdd (surcharge) [tier 0, add, value=10, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:65
  + main.CostMul (discount) [tier 1, mul, ratio=50/scale=100, stacks=1] @prototypes/rule-model/patterns/skill/system.chalk:77
有效值: 20
胜出者: main.CostMul(discount), main.CostAdd(surcharge)
被挡: 无
```

## 4. 与 `prove` / `explain` / `impact` 的关系

| 能力 | 回答的问题 | 层 | 边界 |
|---|---|---|---|
| 0.1 `analyze.prove` | 「某谓词/事实是否可证、证明树/反证是什么」 | 0.1 规则逻辑 | 已由 F-2 修复赋值型真值；证明 ≠ 有效值来源分解 |
| 0.1 Host API `explain` / `impact` | 0.1 事务/诊断与影响分析 | 0.1 Host API v1 | 语义不变；不替代 P-5 |
| 0.2 P-5 `Result` + `explainResult` | 「有效值是多少、每个来源贡献了多少、谁胜出、谁被挡、为什么」 | L2 规则模型原型 | 只读；仅内存 Rulebase + Instance；**不是 Host API 方法**，不落盘、不生成执行 IR |

本轮只新增/调整原型导出与说明：`explainResult` 对 `mul` 来源优先显示 `factor=`，其次 `ratio=/scale=`，最后 `value=`（更贴合 16 号「比例/单位显式」）；不涉及 `src/` 与 Host API。

## 5. 验证

```bash
node prototypes/rule-model/eval-probe.js                      # RULE-EVAL PROBE PASS checks=107 failed=0
node prototypes/rule-model/patterns/probe.js                  # RULE-PATTERNS PROBE PASS checks=72 failed=0
node prototypes/rule-model/patterns/run.js                    # RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0
node prototypes/rule-model/patterns/run.js --write            # 重新生成三套 REPORT.md
node prototypes/rule-model/probe.js                           # RULE-MODEL PROBE PASS checks=92 failed=0
node docs/archive/superseded/2026-12-30/research/comparison/run.js                          # COMPARISON-HARNESS PASS implementations=3 vectors=11 checks=33 failed=0
node scripts/check-doc-links.js                               # broken=0
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify   # suites=20 passed=20 failed=0
```

## 6. 已知边界（如实登记）

1. **GATE Subject 的值形状**：`GATE union`（如 `Action:use_skill` 的 `CanUseSkill`）的 `Result.value` 是一元集合数组（如 `[true]`）；`forbid` 命中时 `value=null`（`Action` 无基础值）。准入判定应看 `winners` / `blocked`，不应把 `value` 当数值标量。
2. **Instance 不落盘**：`Instance` / 事件仅内存态（D-04），解释中的 `@file:line` 来自 sidecar 投影的规则声明位置；Instance 的 `sourceRef` 是场景提供的来源标识。
3. **原型范围**：不解释 0.1 的 Horn 子句/视图/SQL 文本，不执行 `OPERATION` 事务（见 [INTERPRETER-MAPPING.md](INTERPRETER-MAPPING.md)）；`explainResult` 只消费 `Result`。
4. **未做真实用户验证**：P-5 的解释可读性目前由作者可复跑证据与三套模式库示例支撑；真实目标用户结果按 D-09 留待 F-5 执行，不用自测冒充用户数据。
5. **不新增错误码**：`E_OVERRIDE_TIE` 等 6 个提案码仍只在 L2 检查/求值器诊断中，不写入 0.1 的 104 码。
