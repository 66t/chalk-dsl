# CHALK 0.2 · WP1 规则组合基准集（10 类 / 12 例）

> **用途**：用 0.1 现有（冻结）语义复跑规则组合基准，区分「直接表达 / 模式绕过 / 不可表达 / 部分可表达」，量化模式绕过的模型代价、隐含约定与语义缺口，为 [16-RULE-DATA-MODEL](../../archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md)（L1 v1 定稿）的字段与 12 例打标提供可跑证据。
> **对应**：[CHALK-0.2-PLAN](../../archive/history/CHALK-0.2-PLAN.md) P-1（打标）/ F-4（加固与并入）；[17-RULE-STATIC-DISAMBIGUATION](../../archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)（消歧清单）。
> **边界**：只演示 0.1 冻结语义，**不改 `src/`、不构成新功能提案**；已按 **D-07（2026-12-29）并入 `run-all`**：run-all 14→**15 套件**，`--with-verify` 19→**20 项**（0.1 四件套的语义/错误码/测试基线本身未改）。runner 已去硬编码（`deriveAmbiguous` 推导多值英雄、逐例源码行数/计数实测打印 `METRICS` 行）。
> **⚠ 2026-12-30 方向校正**：本基准已**降级为 0.1 历史证据**（仍随回归复跑，但不再作为 0.2 目标度量）；其引用的 16/17 研究稿已挂起并归档到 `docs/archive/superseded/2026-12-30/research/`。现行 0.2 方向见 [../../CHALK-0.2-GOALS.md](../../CHALK-0.2-GOALS.md)。

## 运行

```powershell
node docs/research/composition-bench/run.js
```

零第三方依赖，基于 Host API（`src/host/api.js`），固定 `seed=20261228`。每个 case 目录包含 `system.chalk`（规则）与 `content.chalkc`（数据）。runner 对每个案例断言**固定预期输出**，实际结果不一致即退出码 1；末尾输出：

```text
COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228
```

`categories=11` 是 10 个计划类别 + `add-mul` 组合附加例。`verdict` 是证据判定，不是“0.1 已支持该能力”：

- **pattern**：0.1 必须用表/视图/规则/约束/操作手工编排，存在隐含约定。
- **unsupported**：当前模型下无法给出唯一、可解释的结果。
- **partial**：部分行为成立，但关键语义缺失。

## 覆盖情况

| 计划类别 | 案例 | 判定 |
|---|---|---|
| 加法 | `add` | pattern |
| 乘法 | `mul` | pattern |
| 取最值 | `max`、`min`（2 例） | pattern |
| 覆盖 | `override-tie` | **unsupported**：同优先级静默多解 |
| 互斥 | `mutex` | pattern：约束 + 操作 |
| 禁止 | `forbid` | pattern：规则分支 |
| 条件生效 | `conditional` | pattern |
| 叠加层数 | `stacking` | pattern：总层数可算，cap/刷新未证明 |
| 移除重算 | `removal-recalc` | **partial**：可重算，无来源分解 |
| 优先级 | `priority` | pattern：用数据列模拟 |
| 附加（跨类别） | `add-mul` | pattern：显式“先加后乘” |

**结果：计划 10/10 类覆盖，12 例可复跑；至少 3 个高代价/缺口案例（覆盖并列、叠加层数、移除重算），另有 1 个 6 规则组合例 `add-mul`。**

## 逐例源码度量（F-4 实测，`METRICS` 行）

> `systemLines` = `system.chalk` 非空非注释行数；`contentLines` = `content.chalkc` 非空非注释行数；其余为 runner 解析出的声明计数（`saveTables` 已含在 `tables` 中）。数值为当前案例源码实测，改案例须同步重跑。

| 案例 | system 行 | content 行 | 表 | 存档表 | 规则 | 视图 | 约束 | 操作 | 命令 |
|---|---|---|---|---|---|---|---|---|---|
| `add` | 26 | 3 | 2 | 0 | 3 | 1 | 0 | 0 | 0 |
| `mul` | 26 | 3 | 2 | 0 | 3 | 1 | 0 | 0 | 0 |
| `max` | 26 | 3 | 2 | 0 | 3 | 1 | 0 | 0 | 0 |
| `min` | 26 | 3 | 2 | 0 | 3 | 1 | 0 | 0 | 0 |
| `override-tie` | 33 | 3 | 2 | 0 | 3 | 2 | 0 | 0 | 0 |
| `mutex` | 45 | 5 | 3 | 1 | 0 | 0 | 1 | 2 | 2 |
| `forbid` | 47 | 4 | 2 | 1 | 4 | 1 | 0 | 2 | 2 |
| `conditional` | 32 | 4 | 2 | 1 | 3 | 1 | 0 | 0 | 0 |
| `stacking` | 26 | 3 | 2 | 0 | 3 | 1 | 0 | 0 | 0 |
| `removal-recalc` | 32 | 3 | 1 | 1 | 2 | 0 | 0 | 2 | 2 |
| `priority` | 33 | 3 | 2 | 0 | 3 | 2 | 0 | 0 | 0 |
| `add-mul` | 48 | 3 | 2 | 0 | 6 | 2 | 0 | 0 | 0 |

**隐含约定（逐例）**：`add`/`max`/`min` 的「空集无来源」靠 `NOT HasX` 兜底；`mul` 依赖 `/10000` 分母约定且因子数变化须改写；`override-tie` 依赖「priority 必须唯一」而模型无检查（静默多解）；`mutex` 的互斥对是静态数据表、冲突由约束在提交时拦；`forbid` 把禁止逻辑写死在 `sealed` 分支；`conditional` 的条件只是查询 `WHERE`、无求值点/未生效原因结构；`stacking` 每层一行、无 cap/刷新/超层阻断；`removal-recalc` 用布尔列控制生效、无贡献分解；`priority` 的优先级只是数据列约定；`add-mul` 的「先加后乘」写死在视图里。

## 12 例实跑结果（2026-12-28，Node v22.14.0）

| 案例 | 输入要点 | 实测输出 | 判定 |
|---|---|---|---|
| `add` | hero1 基础 100，两来源 +20/+30；hero2 无修饰 | hero1→150；hero2→100 | pattern |
| `mul` | hero1 基础 100，因子 150×200；hero2 无修饰 | hero1→300；hero2→100 | pattern |
| `max` | hero1 两个候选 30/50；hero2 无 | hero1→150；hero2→100 | pattern |
| `min` | hero1 两个候选 30/50；hero2 无 | hero1→130；hero2→100 | pattern |
| `override-tie` | hero1 两条同 priority=5 覆盖 500/300；hero2 单条 900；hero3 无 | hero1→`[300,500]` 两解；hero2→900；hero3→100 | **unsupported（静默多解）** |
| `mutex` | hero1/2 已有状态 1；尝试加互斥状态 2 | 冲突被 `E_INVARIANT` 拒绝；移除状态 1 后可加状态 2；final `[[1,2],[2,1]]` | pattern |
| `forbid` | hero1/2 加值 +20；seal hero1 | 120/120 → seal 后 100/120 → unseal 后 120/120 | pattern |
| `conditional` | hero1 hp=30、hero2 hp=80；阈值 50，+20 | hero1→120；hero2→100 | pattern |
| `stacking` | hero1 四层每层 +10；hero2 无 | hero1→140；hero2→200 | pattern（4 层无上限） |
| `removal-recalc` | hero1 buff 50；attach/detach | 100→150→100；操作均成功 | **partial**（无来源分解） |
| `priority` | hero1 priority 1/5 覆盖 500/250；hero2 单条 900；hero3 无 | hero1→250；hero2→900；hero3→100 | pattern |
| `add-mul` | base+flat 再乘两因子；4 种有无组合 | hero1 360；hero2 300；hero3 120；hero4 100 | pattern（6 条规则） |

## 逐例标注（表达方式 / 代价 / 隐含约定 / 0.2 字段）

> 代价为相对基础 `Hero` 表新增的模型件；规则数含判定辅助规则（如 `HasX`），不把 `Hero` 本身重复计入。代价是手工统计，不是性能指标。

### 1. 加法（add）
- **0.1 表达**：1 个 `Modifier` 表 + 1 个 `AddSum` 视图（SUM）+ 3 条规则。
- **结果**：150 / 100。
- **判定**：pattern。空集必须另写 `NOT HasAdd` 兜底。
- **0.2 字段**：`Composition.policy=add`；`Result.contributions` 需列出两来源。

### 2. 乘法（mul）
- **0.1 表达**：1 个表 + 1 个 `PRODUCT` 视图 + 3 条规则；本模型固定两个因子，分母 `/10000`。
- **结果**：300 / 100。
- **判定**：pattern。因子个数一变，分母/分支就要随之改写；这是手工缩放约定。
- **0.2 字段**：`Composition.policy=mul`；因子来源与顺序。

### 3. 取最大值（max）
- **0.1 表达**：1 个表 + 1 个 `MAX` 视图 + 3 条规则。
- **判定**：pattern。空集需兜底。
- **0.2 字段**：`Composition.policy=max`；`Result.winners`。

### 4. 取最小值（min）
- **0.1 表达**：1 个表 + 1 个 `MIN` 视图 + 3 条规则。
- **判定**：pattern。空集需兜底。
- **0.2 字段**：`Composition.policy=min`；`Result.winners`。

### 5. 覆盖并列（override-tie）
- **0.1 表达**：1 个表 + 2 个视图（Top/Pick）+ 3 条规则；同优先级时 `OverridePick` 产多行。
- **判定**：**unsupported**（静默多解）。隐藏约定是“priority 必须唯一”，但模型里没有检查。
- **A2 复核补充**：另加 TOP 视图 + 约束可做“模型侧检测”，但那仍是用户自己补的检查，不是语言内建 tie_break；且不消除有效值多解。见 `docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md` §5.1。
- **0.2 字段**：`tie_break` + 装载期 `E_OVERRIDE_TIE`。

### 6. 互斥（mutex）
- **0.1 表达**：2 个静态表（状态定义、互斥对）+ 1 个存档表 + 1 条约束 + 2 个操作 + 2 个命令。
- **结果**：冲突操作被 `E_INVARIANT` 拒绝；移除后可建立新的互斥状态。
- **判定**：pattern。互斥关系由建模者手工定义；冲突在提交时由约束拦住。
- **0.2 字段**：`RelationEdge.excludes`、`policy=mutex`；冲突报告与 `Result.blocked`。

### 7. 禁止（forbid）
- **0.1 表达**：1 个表 + 1 个存档表 + 1 个视图 + 4 条规则 + 2 个操作 + 2 个命令；禁止逻辑写在 `sealed` 分支里。
- **判定**：pattern。不存在通用 `Forbid`；每个禁止场景都要重写规则。
- **0.2 字段**：`policy=forbid`；`Result.blocked` 与原因。

### 8. 条件生效（conditional）
- **0.1 表达**：2 个表（Modifier、HeroState）+ 1 个视图（JOIN 状态过滤）+ 3 条规则。
- **判定**：pattern。条件只是查询 `WHERE`；条件求值点、未生效原因没有结构化输出。
- **0.2 字段**：`Applicability.when`；`Result` 需报告条件未满足。

### 9. 叠加层数（stacking）
- **0.1 表达**：1 个表（每层一行）+ 1 个 SUM 视图 + 3 条规则。
- **判定**：pattern。总加值可算；**cap(n)、刷新、超层阻断、以“层”为单位的值×层数没有一等语义**。本案例 4 层得 140；若规则为“最多 3 层”，当前模型不会自动截到 130。
- **A2 复核补充**：拒绝型 cap 可用视图 `COUNT` + 约束/`REQUIRES` 阻断第 4 次；本基准检验的是软上限/保留前 n 层/刷新，而不是“完全无法拒绝”。
- **0.2 字段**：`Instance.stacks`、`stacking`、`refresh`、`ttl`。

### 10. 移除重算（removal-recalc）
- **0.1 表达**：1 个存档表 + 2 条规则 + 2 个操作 + 2 个命令；用布尔列控制生效。
- **判定**：**partial**。attach/detach 后查询能重算；没有规则实例、没有贡献分解、没有 provenance。
- **复核补充**：本机对 `EffectiveAtk(1,150)` 调 `analyze.prove` 曾返回 `E_EVAL_TYPE`（赋值不得覆盖已绑定变量，见 `archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/issues/OPEN/ADV-0013_prove-assignment-failure.md`）。**M0 F-2 已修复**：`src/interp/prove.js` 对体赋值定义的头部变量延后校验，现 `EffectiveAtk(1,150)` proven true（绑定 `{hero:1,base:100,active:false,amt:50,atk:150}`，回归见 `tests/r4/run.js` R4-PRV-27…34）；但证明树仍不等于「基础 100 + Buff 50」的贡献分解。
- **0.2 字段**：`Lifecycle`、`Result.contributions/winners/blocked/provenance`。

### 11. 优先级（priority）
- **0.1 表达**：1 个表 + 2 个视图 + 3 条规则；用 priority 列选最高。
- **判定**：pattern。并列仍无解；优先级本身只是数据约定，不是语言优先级。
- **0.2 字段**：`tier` / `tie_break`（注意 tier 的语义争议见 ADV-0014）。

### 12. 加法 + 乘法（add-mul）
- **0.1 表达**：1 个表 + 2 个视图 + 6 条规则（“有/无 flat × 有/无 pct”四种分支 + 2 个辅助判定）。
- **结果**：360 / 300 / 120 / 100。
- **判定**：pattern。**先加后乘**是模型里写死的约定，不是语言给出的组合顺序；每增加一个有/无条件就增多分支。
- **0.2 字段**：`policy` 混合语义、合成顺序、`Result` 分解。

## 关键限制

1. **“能建模”不等于“语言有语义”**：12 个案例全部依赖表/视图/规则/约束/操作的手工编排；没有一例是 0.1 的原生修饰/组合能力。
2. **百分比缩放**：`factor` 以 100 = 1.0 编码，乘积分母按因子数量变化。当前 `mul` 和 `add-mul` 使用两个因子、除以 10000；单因子沿用 /10000 会截断为 1。这是模式绕过的约定，不是语言保证。若以单因子实现，需增加按 `COUNT` 分支的规则。
3. **空集/默认值**：每个聚合视图为空时都要另写 `NOT HasX` 兜底；规则数量随分支膨胀。
4. **并列/冲突**：覆盖并列无解；互斥需要显式约束；禁止/条件需要显式分支。
5. **来源解释**：0.1 能重算，但无结构化贡献；本机 `analyze.prove` 对赋值型规则还不可用。
6. **runner 的“PASS”** 只表示“实际观测符合本基准的固定预期”，包括把已知缺陷写成预期（如 `override-tie` 的两解）。它不能替代 WP3 的语义决策，也不能证明产品价值。

## 与 16 号（原 WP7）的关系

- [16 号](../../archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md) L1 已 **v1 定稿（2026-12-29）**：12 例逐例打标见其 §8（Subject / `Meaning.kind` / layer / `Composition` / `RelationEdge` / `Result` 字段 / 0.1 载体与判定）。
- 12 例打标由第一作者完成并自检唯一性（单作者）；**第二人盲标尚未执行**，冲突处理流程见 [17 号 §5](../../archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)。
- 打标复核记录（第二人盲标）：**尚无记录**（按流程执行后在此表追加：日期 / 案例 / 字段 / 双方标注 / 定性 / 裁定）。

## 打标复核记录

| 日期 | 案例 | 字段 | 第一作者标注 | 第二人标注 | 定性 | 裁定 |
|---|---|---|---|---|---|---|
| （尚未执行第二人盲标） | — | — | — | — | — | — |

## 后续

- 第二人盲标 12 例并按 [17 号 §5](../../archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md) 记录冲突（M0 末 / M1 初）。
- 准备 WP2 六方案外部对照。
- 已并入 `run-all`（D-07，2026-12-29）：run-all 15 套件 / `--with-verify` 20 项；不再单独维持 19 项口径。
