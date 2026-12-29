# 错误方向倒查与清理台账（2026-12-30）

> 依据：`docs/requirements/提示词2.txt`、`docs/requirements/提示词3.txt` 与 [CHALK-0.2-FEEDBACK-ANALYSIS.md](CHALK-0.2-FEEDBACK-ANALYSIS.md)；现行目标见 [CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md)。
> 范围：**文档 / 决策 / 研究稿 / 原型 / 索引的状态处置**。不改 0.1 冻结规范、不改 `src/`、不改测试行为（旧语义的代码修正列入 §4 待办，归属 0.2 新规范版本）。
> 判定日期：2026-12-30。

---

## 0. 判定标准

| 状态 | 含义 | 处置方式 |
|---|---|---|
| **⛔ 已作废（SUPERSEDED / 禁用）** | 其目标、计划或结论已被反馈直接否定；继续沿用会把项目拉回错误方向 | 从现行索引与权威链移除；**物理移入 `docs/archive/superseded/2026-12-30/`**（归档副本内相对链接已重写，原路径不再保留，仅旧计划保留占位页）；禁止再作为开发依据 |
| **⚠ 已挂起（SUSPENDED）** | 不是"全部错误"，但属于旧 0.2 主线的产出，原定优先级与"权威"地位失效 | 停止推进；撤销"唯一权威/现行交付"地位；仅作**现状审计输入与历史证据**；**已物理移入 `docs/archive/superseded/2026-12-30/`**（`prototypes/rule-model/` 因探针相对路径留在原位冻结） |
| **ℹ 部分取代** | 事实部分仍有效，方向/议程部分被取代 | 保留原文，加横幅指明哪些章节失效 |
| **✅ 保留（RETAINED）** | 0.1 冻结基线、工程基础设施、仍有效的事实性材料 | 不改；必要时在索引中保留有效入口 |

判定依据（对应反馈）：

1. 是否把 **Rule 内部结构/组合代数/模式库**当作 0.2 主线，而把语言表面（IF/ELSE、边界处理）后置或排除；
2. 是否把目标锁定在 **RPG/属性修饰切片**，未覆盖五类游戏与跨类型通用性；
3. 是否基于「**0.2 不新增语言语法**」的结论；
4. 是否把「**HP 为负 → 约束回滚**」编码为正确设计；
5. 是否以「设计文档/理论论证」代替真实可执行案例作为完成依据。

---

## 1. 处置总表

| 资产 | 旧定位 | 判定 | 处置（本轮已执行） | 现行替代 / 去向 |
|---|---|---|---|---|
| `docs/CHALK-0.2-PLAN.md` | 0.2 唯一开发计划（P 线 Rule 数据结构 + F 线产品化；P-1…P-7、F-1…F-8、M0–M3、D-01…D-09） | **⛔ 已作废** | 正文移至 [docs/archive/superseded/2026-12-30/CHALK-0.2-PLAN.md](archive/superseded/2026-12-30/CHALK-0.2-PLAN.md)（加作废横幅、链接已重写）；原路径改为**作废占位页** | [CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md) |
| `docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md` | Accepted：修饰/组合留模式库，**0.2 不新增语言语法**；三套模式库示例与检查器接入为 0.2 交付 | **⛔ 已作废** | 标题下加作废横幅；[adr/README.md](adr/README.md) 状态改为 Superseded | 新方向要求 0.2 解决语言表面（IF/ELSE、边界）；具体方案见 06/07 号交付 |
| `docs/archive/superseded/2026-12-30/adr/0021-rule-artifact-vs-execution-ir.md` | Accepted：`Rule` 统一一等结构（五元组 + 六类 kind + 关系边 + 组合算子 + 三层） | **⚠ 已挂起（待复核）** | 加挂起横幅；adr/README 改状态 | 在 08 号架构影响评估中复核「保留/调整/暂停」 |
| `docs/archive/superseded/2026-12-30/adr/0022-page-rulebase-structure.md` | Accepted：`Rule → Page → Rulebase` 三层容器 | **⚠ 已挂起（待复核）** | 加挂起横幅；adr/README 改状态 | 同上（08 号） |
| `docs/adr/0020-v0.1-review-goal-realignment.md` | Accepted：v0.1 复盘 + 「v0.2 以规则组合为研究主题」 | **ℹ 部分取代** | 加横幅：0.1 复盘事实有效，v0.2 方向表述作废 | [CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md) |
| `docs/adr/0025-named-binding-atoms.md` | 命名绑定（按列名取值）已实现；因与 ADR-0024 冲突标注为"后续语言版本" | **✅ 保留（纳入审计）** | 加说明：ADR-0024 作废后，命名绑定作为已实现的**语言表面减负样例**保留，待 06 号统一评估 | 方向一致，保留 |
| `docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md` | L1「唯一权威表」（kind/policy/五元组/三层/组合代数） | **⚠ 已挂起** | 加挂起横幅；撤销"当前权威"地位 | 仅作审计输入；结论在 02/03/08 号复核 |
| `docs/archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md` | 静态消歧清单与错误码提案（SD-01…12） | **⚠ 已挂起** | 同上 | 同上 |
| `prototypes/rule-model/**`（`probe.js`、`eval.js`、`check.js`、`patterns/` 三套模式库、`EXPLAINABILITY.md`、`INTERPRETER-MAPPING.md`） | 旧 0.2 M1/M2 原型：L2 规则模型、组合求值、来源解释、属性/技能/状态模式库 | **⚠ 已挂起（冻结）** | README / patterns / EXPLAINABILITY / INTERPRETER-MAPPING 加挂起横幅；不再推进、不再作为方向依据 | 保留作历史证据与审计输入；不进 `src/`、不进 `run-all` |
| `docs/archive/superseded/2026-12-30/research/comparison/**`（EXP-0002 属性修饰切片对照、真实用户执行包、模拟演练） | 旧 0.2 F-5：目标用户任务 = 属性修饰切片；招募 2 名真实用户 | **⛔ 已作废** | README / TASK-CARD / execution/README 加作废横幅；**停止真实用户招募与执行** | 任务切片错误；0.2 新验证以 05 号五游戏 + 09 号新旧对照为准 |
| `docs/research/composition-bench/**`（WP1 10 类 12 例，已并入 `run-all`） | 旧 0.2 WP1：规则组合基准，作为 0.2 目标度量 | **✅ 保留为历史证据（降级）** | 不改代码/不改回归（保持 0.1 基线 20/20 口径）；仅撤销其"0.2 方向度量"地位 | 只证明 0.1 在属性修饰上的能力边界；不作新方向验收依据 |
| `docs/CHALK-0.1-REVIEW-RECTIFICATION.md` | 2026-12-28 复盘整改报告：§3.2 四层模型、§4 规则组合探针、§5.2 「v0.2 研究阶段」 | **ℹ 部分取代** | 加横幅：0.1 复盘事实有效；把 0.2 定为"规则修饰与组合"的方向部分作废 | [CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md) |
| `docs/CHARTER.md` | 五公理、三层划分、`Rule` 五元组、"主线只有一个命题：规则成为可组合的一等数据结构" | **ℹ 部分挂起（待重写）** | 顶部加「方向修订（2026-12-30）」块；§4、§8 标注挂起待重写；§1 定位、§2 五公理、§3 三层划分、§5/§6 口径仍有效 | 0.2 期间以 GOALS 为方向权威；CHARTER 重写列入 01 号交付 |
| `docs/CHALK-TUTORIAL.md`、`docs/CHALK-BOOK.md`、`docs/manual/index.html` | 0.1 上手教程/语言之书/网页手册 | **✅ 保留（加校正注记）** | TUTORIAL/BOOK 顶部加"0.2 方向校正注记"，点明 HP 回滚与多规则拆写属已判定错误设计，0.2 修正（正文暂不改，避免破坏 0.1 基线） | 0.2 新规范落地后按新语义重写相关章节 |
| `docs/CHALK-0.1-STAGE-SUMMARY.md`、`docs/ACCEPTANCE.md`、`docs/RELEASE-NOTES-v0.1.md`、`docs/spec/**` | 0.1 冻结规范与验收快照 | **✅ 保留** | 不改（冻结/历史快照） | 0.2 新语义另立规范版本 |
| `examples/**`、`tests/**`、`src/**`、`workbench/`、`src/mcp/`、`scripts/**` | 0.1 基线实现与回归 | **✅ 保留（行为不动）** | 本轮不改；HP 旧语义编码位置在 §4 列出，待 0.2 新规范版本处置 | 0.1 基线保持 `run-all --with-verify` 20/20 |
| `docs/README.md`、根 `README.md`、`docs/adr/README.md`、`docs/research/README.md` | 文档入口与索引 | **🛠 已同步修订** | 把 0.2 入口指向 GOALS/FEEDBACK-ANALYSIS/CLEANUP-LEDGER；旧 0.2 资产在索引中标注作废/挂起；ADR 状态计数修正 | 见 §5 |
| `docs/requirements/提示词2.txt`、`docs/requirements/提示词3.txt` | 反馈输入原文 | **✅ 保留** | 作为 0.2 需求输入归档保留 | — |
| `docs/requirements/**`、`docs/archive/**`、根 `archive/PROJECT_REVIEW/**`、`archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md` | 原始需求 / 历史评估 / 归档 | **✅ 保留（历史）** | 2026-12-30 第二轮把旧提示词、analysis、PROJECT_REVIEW、旧总览物理移入归档；正文不改 | — |
| `docs/archive/analysis-2026-12-30/**`（2026-12-30 00:00 前的三份深度分析） | 反馈前对旧方向的项目分析 | **ℹ 历史快照** | 不删；其"0.2 主线=Rule 数据结构/模式库"的判断不再代表现行目标 | 以 GOALS 为准 |

---

## 2. 为什么判定"旧 0.2 方向"是错误方向（倒查结论）

旧 0.2 方向不是某一个文档写错了，而是**一条自洽但目标错位的主线**：

```
目标切片（RPG 属性修饰）
   → 主要矛盾被定义为"规则修饰/组合没有一等语义"
   → 主线投入 Rule 五元组 / kind / policy / 静态消歧 / 组合代数 / 来源解释 / 模式库
   → 得出"0.2 不新增语言语法"（ADR-0024）
   → 语言表面保持 0.1：IF/ELSE 要写两条规则，HP 负数靠约束回滚
   → 验证又只看"属性修饰切片"（EXP-0002）
```

反馈指出四个断裂点：

1. **对象错位**：目标用户要写的是五类不同游戏，不是只有 RPG 属性修饰；旧主线没有把"跨类型通用性"当作验证对象。
2. **优先级错位**：规则内部结构越做越厚，语言表面（条件、边界、默认值、集合）却难用；公理 D「贴合人的思维」没有兑现。
3. **结论错位**：把"修饰语义不进语言"当作 0.2 的终点；反馈明确要求 0.2 解决条件表达与边界处理，不能靠模式库和事务回滚兜底。
4. **方法错位**：允许以原型/设计文档/模拟演练当作方向成立的证据；反馈要求真实可执行案例 + 两种实现 + 表达成本对照 + 独立审查。

因此：**作废的是"目标/优先级/结论"（旧计划、ADR-0024、切片对照）；挂起的是"按旧主线产出的结构与原型"（16/17、ADR-0021/0022、rule-model 原型）；保留的是 0.1 基线、事实性证据与工程资产。** 这样既清掉了错误方向，又没有把仍有审计价值的证据一并毁掉。

---

## 3. 已执行的清理动作（文件级）

| # | 动作 | 文件 |
|---|---|---|
| 1 | 新建方向权威文档 | `docs/CHALK-0.2-FEEDBACK-ANALYSIS.md`、`docs/CHALK-0.2-GOALS.md`、`docs/CHALK-0.2-CLEANUP-LEDGER.md` |
| 2 | 旧 0.2 计划归档 + 原路径占位 | `docs/archive/superseded/2026-12-30/CHALK-0.2-PLAN.md`（含作废横幅，内部相对链接已重写）；`docs/CHALK-0.2-PLAN.md` 改为作废占位页 |
| 3 | ADR 加状态横幅 | 0021、0022（挂起）；0024（作废）；0020（部分取代）；0025（保留说明） |
| 4 | 研究稿加横幅 | `docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md`、`17-RULE-STATIC-DISAMBIGUATION.md`（挂起） |
| 5 | 切片对照作废 | `docs/archive/superseded/2026-12-30/research/comparison/README.md`、`TASK-CARD.md`、`execution/README.md`（作废横幅；停止招募/执行） |
| 6 | 旧原型挂起 | `prototypes/rule-model/README.md`、`patterns/README.md`、`EXPLAINABILITY.md`、`INTERPRETER-MAPPING.md`（挂起横幅） |
| 7 | 部分取代注记 | `docs/CHALK-0.1-REVIEW-RECTIFICATION.md`、`docs/adr/0020-...md`、`archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md` |
| 8 | CHARTER 方向修订 | `docs/CHARTER.md` 顶部加方向修订块；§4、§8 标题标注挂起待重写 |
| 9 | 教程/书校正注记 | `docs/CHALK-TUTORIAL.md`、`docs/CHALK-BOOK.md` 顶部加注（HP 回滚 / 多规则拆写为已判定错误设计） |
| 10 | 索引同步 | `docs/README.md`、`docs/adr/README.md`、`docs/research/README.md`、根 `README.md` |
| 11 | 回归校验 | `node scripts/check-doc-links.js`、`node scripts/scan-no-game-terms.js`，并确认 0.1 回归基线未受影响 |

> 说明：旧计划正文中有大量历史链接；为保证 `check-doc-links` 仍为 0 断链，归档副本中的相对链接已按新位置重写，原路径保留占位页承接旧链接。0.1 冻结规范、`src/`、测试与示例本轮**未改**。


### 3.1 第二轮：物理归档与索引收敛（2026-12-30，用户指令「文档太多，整理并归档错误文档」）

第一轮只在原路径加横幅/占位，旧方向文档仍散落在现行目录；第二轮执行**物理移动**，使现行目录只剩有效文档与 0.1 基线：

| 去向 | 移入内容 | 说明 |
|---|---|---|
| `docs/archive/superseded/2026-12-30/adr/` | `0021-rule-artifact-vs-execution-ir.md`、`0022-page-rulebase-structure.md`、`0024-p6-modifier-composition-delivery.md` | 旧方向 ADR 移出 `docs/adr/`；`adr/README.md` 仍保留总表索引与状态 |
| `docs/archive/superseded/2026-12-30/research/` | `16-RULE-DATA-MODEL.md`、`17-RULE-STATIC-DISAMBIGUATION.md` | 旧 Rule 数据结构/静态消歧研究稿；`verify-r0.mjs` 的 research 计数同步 16→14 |
| `docs/archive/superseded/2026-12-30/research/comparison/` | 属性修饰切片对照全套（ORACLE / 3 基线 / 执行包 / harness / probe） | 停止招募/执行；`run.js`/`probe.js` 根路径与 `.gitignore` 输出目录已同步，历史复跑能力保留 |
| `docs/archive/prompts/` | `提示词.txt`、`对抗.txt`、`CHALK规则.txt` | 旧流程元提示词（研发组织/对抗评估/审计），非当前需求 |
| `docs/archive/analysis-2026-12-30/` | 反馈前三份深度分析（Markdown + 自包含 HTML + `_build.js`） | 历史快照，不再代表现行方向 |
| `docs/requirements/` | `提示词2.txt`、`提示词3.txt` | 0.2 反馈原文归入需求目录，与需求文本 A/B 并列 |
| 根 `archive/PROJECT_REVIEW/`（115 文件） | 旧多智能体评审 / 对抗评估全套档案 | 移出仓库根目录；不在 `docs/` 内，不参与文档链接检查 |
| 根 `archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md` | 2026-12-28 项目全景与状态快照（334KB） | 移出仓库根目录；历史快照 |
| 原位冻结 | `prototypes/rule-model/**` | 代码原型需保持相对 require 路径以可复跑；仅文档标注挂起，不进 `run-all` |

**同期索引/校验变更**：重写 `docs/README.md` 为单一文档地图；`docs/CHALK-0.2-GOALS.md` 增 §0 一页纸开发方向与进度行；`docs/adr/README.md`、`docs/research/README.md`、`docs/research/composition-bench/README.md`、根 `README.md` 同步新路径与状态；全仓 Markdown/HTML 相对链接按移动映射重写（`check-doc-links` 0 断链）。0.1 规范、`src/`、测试、示例行为未改。**校验结果**：`check-doc-links` 128 文件 / 534 链接 / 0 断链；`scan-no-game-terms` files=25 hits=0；`run-all --with-verify` 20/20（129844ms）；归档后的 `comparison/run.js` 复跑仍为 33/33。

---

## 4. 错误语义待修正清单（0.2 新规范版本范围，本轮只登记）

> 反馈要求"检查现有教程、示例、规范及测试中是否存在相同问题"。以下是倒查出的全部主要落点；**本轮不改**（0.1 冻结面与 20 项回归保持），归属 0.2 的 07 号（HP/边界语义）与 06 号（条件表达）交付。

### 4.1 「HP 为负 → 约束回滚」被编码为正确设计

| 位置 | 现状 | 待 0.2 处置 |
|---|---|---|
| `examples/battle/system.chalk` | `CONSTRAINT HpNonNegative { ... hp < 0 }` + `new_hp = target_hp - damage` | 改为 `MAX(0, hp - damage)` 语义；约束只拦真正非法状态；补超额伤害测试（10 被打 30 → 0） |
| `examples/card/system.chalk` | `enemy_hp < 0` 约束 + `new_hp = enemy_hp - power` | 同上 |
| `examples/dnd/system.chalk` | `HeroState(hp) < 0`、`Monster(hp) < 0` 两条约束 + `new_hp = hp - damage` / `hp - tick` | 同上 |
| `examples/pokemon/system.chalk` | `Monster hp < 0` 约束 + `new_hp = hp - dmg` | 同上 |
| `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` | 同一 battle 模型复制件 | 同步修正 |
| `docs/spec/CHALK-SPEC-v0.1.md` §20.4（`m-rng` 示例 `HpNonNeg` + `Hurt(n)` → `hp = hp - n`） | 冻结规范示例同样把超额扣血交给约束 | **不改冻结文本**；0.2 新规范版本给出边界处理条款与修正示例 |
| `docs/CHALK-TUTORIAL.md` §10/§11/§13 | 教"约束是兜底安全网…扣血变负会拦下回滚"；`UseSkill` 的 `new_hp` 未截断 | 0.2 按新语义重写教程相关章节（已加顶部注记） |
| `docs/CHALK-BOOK.md` 第 15 章等（`new_hp = mhp - atk`、`E_INVARIANT HpNonNegative`、约束示例） | 同上 | 同上（已加顶部注记） |
| `docs/manual/index.html` | 含 `HpNonNegative` 约束示例与"三条约束/数据护栏"表述 | 0.2 重生成手册 |
| `examples/battle/README.md` §1/§4.3/§6、`examples/README.md` | 把"溢出伤害不钳制→约束回滚"写为设计，并为演示编造"恰好击杀"夹具 | 0.2 改为正常边界语义与真超杀用例 |
| `scripts/demo-three-cases.js`（回滚分支用 HpNonNegative） | 以"不变量回滚"作为演示亮点 | 0.2 改为边界截断演示；保留不变量回滚用于真正非法状态（如负 MP 写入） |
| `tests/run.js`、`tests/examples/run.js` | 断言 HP 负值时 `E_INVARIANT` 回滚 | 0.1 用例保持；0.2 新增修正语义用例（新规范版本下切换） |
| `tests/golden/expected/battle-rollback.json`、`battle-finish.json`、`card-duel.json`、`dnd-chain.json`、`pokemon-finish.json` | 黄金集字节快照含 `HpNonNegative` 回滚结果 | 同上 |
| `docs/research/09-THREE-CASE-SEMANTIC-DRAFTS.md`、`docs/archive/**`、`video/**` | 历史研究/成片/归档中同样的写法 | 历史快照不改；索引注明以 0.2 新规范为准 |

### 4.2 普通条件分支被迫拆成多条同名规则 + `NOT` 兜底

| 位置 | 现状 | 待 0.2 处置 |
|---|---|---|
| `examples/battle/system.chalk` `Damage`（2 条规则）、`NextTurn`（2 条规则） | `raw > 0` / `raw <= 0` 拆两条；`next_hp > 0` / `skipped_hp <= 0` 拆两条 | 0.2 用新条件表达重写为对照样例（演示简洁性提升） |
| `examples/` 其余模型、`prototypes/rule-model/patterns/` 三套模式库 | 同样依赖多条规则 + `NOT HasFlat` 兜底 | 作为 09 号新旧表达成本对比的"旧写法"样本 |
| `docs/CHALK-TUTORIAL.md` §8、`docs/CHALK-BOOK.md` 规则章节 | 以多规则并集作为主要教学方式，未展示条件分支 | 0.2 与新条件表达同步修订 |

> 口径：以上"错误"指**用旧能力去承担本应由语言表面解决的职责是错误设计**；0.1 的实现行为本身不判为 bug，保持冻结基线可复跑。0.2 需以**新规范版本 + 新用例 + 新旧对照**完成迁移，不静默改写 0.1 历史证据。

---

## 5. 索引同步记录

- `docs/README.md`：新增「0.0 方向校正（2026-12-30，当前生效）」；首读表把旧 0.2 计划换成 GOALS；研究/原型/对照条目标注作废/挂起；ADR 状态计数校正为 **21 Accepted + 2 Suspended + 1 Superseded + 1 Proposed**（共 25 项）。
- `docs/adr/README.md`：总述与表中 0020/0021/0022/0024/0025 行更新（0021/0022 = Suspended，0024 = Superseded/Repealed，0020 = Superseded in part）。
- `docs/research/README.md`：新增 2026-12-30 补记（16/17 挂起、comparison 作废、composition-bench 降级保留）。
- 根 `README.md`：顶部 0.2 入口与方向说明改为 GOALS/FEEDBACK-ANALYSIS/CLEANUP-LEDGER；标注旧计划与 ADR-0024 作废。
- `docs/CHARTER.md`：顶部方向修订块 + §4/§8 挂起标注。
- **第二轮（物理归档后）**：`docs/README.md` 重写为「方向三篇 → 规范契约 → 决策 → 使用材料 → 0.1 验收 → 归档」单一入口；`docs/adr/README.md` 改为「现行 22 项（21 Accepted + 1 Proposed）+ 归档 3 项（2 Suspended + 1 Superseded）」并保留归档链接；`docs/research/README.md` 计数改为 14 并注明 16/17/comparison 去向；根 `README.md` 更新目录树与文档导览；`scripts/verify/verify-r0.mjs` 的 `research_md` 断言同步为 14（R0 必需文档清单不变）。

---

## 6. 后续复核点（不属本轮）

1. 01 号《方向校正报告》需对旧 0.2 资产逐项给出最终"保留 / 调整 / 暂停"意见（本轮先按作废/挂起/保留处置，均可逆）。
2. 08 号《架构影响评估》需明确 ADR-0021/0022 的 Rule/Page/Rulebase 与 16/17 号字段中哪些保留为内部 IR/审计结构、哪些因过度设计而废弃。
3. 07 号完成后，按新规范版本修订 §4.1 的示例/测试/教程/手册；0.1 基线继续保留为历史版本证据。
4. 06 号完成后，按新条件表达重写 §4.2 的对照样例，并产出 09 号新旧表达成本对比。
5. 任何恢复使用旧方向资产的决定，都必须走新的 Accepted ADR，并说明反馈中哪条约束已不成立。
