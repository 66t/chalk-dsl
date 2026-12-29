> **已作废（SUPERSEDED / 禁用，2026-12-30）**
> 本文是旧的 0.2 开发计划（P 线 Rule 数据结构 + F 线产品化；P-1…P-7、F-1…F-8、M0–M3、D-01…D-09），其目标、优先级与结论已被 2026-12-30 的两份反馈否定（参见 `docs/CHALK-0.2-FEEDBACK-ANALYSIS.md`）。
> **禁止再作为开发依据。** 现行 0.2 目标见 `docs/CHALK-0.2-GOALS.md`；清理台账见 `docs/CHALK-0.2-CLEANUP-LEDGER.md`。本文仅作历史记录保存。

---

# CHALK 0.2 开发计划（理念贯彻 × 0.1 问题清账 · 双线并行）

> 基线：CHALK **0.1**（开发基线；冻结面 = 规范 164 条款 + Host API v1 21 方法 + 存档格式 + 20 项回归（run-all 15 套件 + verify-r1..r5 5 项；2026-12-29 并入 WP1 后））。下一版本 **0.2**。
> 依据：项目负责人 2026-12-29 指示（0.2 完全按核心开发理念贯彻，并与解决 0.1 问题并行）；[CHARTER.md](../../../CHARTER.md) 五公理与 `Rule` 五元组；[ADR-0020](../../../adr/0020-v0.1-review-goal-realignment.md)、[ADR-0021](adr/0021-rule-artifact-vs-execution-ir.md)、[ADR-0022](adr/0022-page-rulebase-structure.md)、[ADR-0023](../../../adr/0023-save-version-contract.md)；[ROUND_0002 问题清单](../../../../archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)；[WP1 基准](../../../research/composition-bench/README.md)；[16-RULE-DATA-MODEL](research/16-RULE-DATA-MODEL.md)（v1 定稿）、[17-RULE-STATIC-DISAMBIGUATION](research/17-RULE-STATIC-DISAMBIGUATION.md)（静态消歧提案）。
> 决策门：2026-12-29 项目负责人批准 D-01…D-09 **全部按建议默认**（D-02 为「先修订后接受」，修订记录见 ADR-0021/0022 文末）；见 §5。
> 总原则：**先证据后语法、0.1 冻结面不动、不引入执行 IR/字节码**；任何新语义须有证据与 Accepted ADR，落语言须另立规范版本。
> 主线（两条并行）：**P 线——把「规则」做成可组合、可裁决、可解释的一等数据结构**；**F 线——0.1 问题清账与外部验证**。

---

## 0. 一页纸

0.1 把「游戏对象 + 基础规则 + 确定性执行/存档」做扎实了，但没有做到「规则是一等数据结构」。0.2 就做两件事，且并行：

| 线 | 一句话 | 解决什么 |
|---|---|---|
| **P 线（理念）** | 设计并落地 `Rule` 数据结构，使一条 DSL 规则声明确定地建出一份规则数据结构，解释器在其上完成 `Definition → Instance → Result` | 公理 A（规则即数据）、B、C、D、E 的工程兑现；规则修饰/组合成为一等语义 |
| **F 线（清账）** | 修 0.1 的已知问题并补齐外部证据：证明、版本契约、WP1 证据、产品可用性、同题对照、CI/复现 | ROUND_0002 的 B2/B3/P1-1…P1-5 与工程债 |

四个里程碑：

| 里程碑 | 主题 | P 线 | F 线 | 出口判据 |
|---|---|---|---|---|
| **M0** 收口与定形 | 把「规则数据结构」写成唯一权威，把可验证基线补齐 | P-1、P-2 | F-1、F-2、F-3、F-4 | L1 定稿 + 12 例打标通过 + 单一 kind 目录批准 + ADR 状态明确 + prove/D9 有结论 + 回归全绿 |
| **M1** 原型 | 让 Rule 数据结构**真的在运行时被使用**（独立原型，不改 0.1） | P-3、P-4、P-5、P-7 | F-5 准备、F-6 | 3–5 例唯一值 + 可读解释；并列/叠层/移除有确定语义；0.1 回归不变绿 |
| **M2** 决策与解释 | 决定进语言还是留模式库；有效值解释可读 | P-6、P-5 收口 | F-5 执行、F-7 | WP3 ADR Accepted；实现与决策一致；≥3 例来源分解；回归全绿 |
| **M3** 验证与收口 | 外部证据 + 0.2 发布物 | 保持回归 | F-5 收口、F-7、F-8 | 0.2 出口判据逐条通过；对照/用户结果如实记录；文档版本一致 |

> **M1 进展（2026-12-29）**：**P-3、P-4、P-5、P-7 完成**（P 线 M1 交付齐备）——[prototypes/rule-model/](../../../../prototypes/rule-model/README.md) 已含 L2 内存投影 `Rule/RelationEdge/Page/Rulebase` + 静态消歧检查 SD-01…SD-08/10/12 + 影响分析（`probe.js` → `RULE-MODEL PROBE PASS checks=92 failed=0`），以及在 `Rulebase` 上的 `Definition → Instance → Result` 组合求值与来源解释（`eval.js` + `fixtures/eval-cases.json` + `eval-probe.js` → `RULE-EVAL PROBE PASS checks=107 failed=0`）：10 个求值夹具覆盖 add 多重修饰、空集不兜底、tier 跨 policy 管线（360）、override 并列 fail-closed / explicit_rank / tier 优先级、stacking cap(n)+REFRESH / stack+ADD_STACK、when 条件、forbid；lifecycle 夹具覆盖 ATTACH→DETACH 失效传播与 provenance 更新；≥3 例可读解释含基础值/来源贡献/胜负/被挡；顺序无关、`page-model` 19/19 保持；**P-7** [解释器映射表](../../../../prototypes/rule-model/INTERPRETER-MAPPING.md) 记录 S1–S8 逐段输出结构与代码落点、三层对应，并如实登记 M-01…M-03 规格待裁定项（已由 M2 · P-6 [ADR-0024](adr/0024-p6-modifier-composition-delivery.md) 裁定并同步原型）；不落盘、非 IR、不改 0.1 冻结面、不进 `run-all` 的 20 项口径。**F 线 M1 同步完成**：**F-5 对照任务包**（[research/comparison/](research/comparison/README.md)：EXP-0002 任务卡 + ORACLE 11 向量 + 3 个可执行实现交叉核对 `COMPARISON-HARNESS PASS implementations=3 vectors=11 checks=33 failed=0`；Lua 参考未执行、CHALK 0.1 记为不可直接表达；真实用户计时/错误率留待 M2，D-09 ≥2 人）与 **F-6 产品可用性小修**（Workbench 默认 `system.chalk` + 自动探测、顶栏「手册」→ `/manual.html` 内置手册、E2E 夹具改用 `system.chalk` 且保持 0.1 冻结 37/37、浏览器级首次打开冒烟 `FIRST-OPEN-SMOKE PASS checks=12 failed=0`、PowerShell 5.1 `--args` 两种实测写法入文档；0.1 冻结面与 20 项回归口径不变）。下一步：**F-5 真实用户任务执行与 P-6 决策门（M2）、F-7 生态接入**。

> **M2 进展（2026-12-29 · P-6 决策门）**：**P-6 Accepted ADR 已完成**——[ADR-0024](adr/0024-p6-modifier-composition-delivery.md) 裁定「修饰/组合语义留**模式库 + 静态检查器**，0.2 不新增语言语法」，回答冲突/并列/叠层/生命周期语义，并裁定 M-01（`max/min` 贡献级唯一口径）、M-02（内存事件配对）、M-03（`cap(n)` 硬上限、`ADD_STACK` 仅 `stacking=stack`）；原型 `eval.js` / `check.js` / `fixtures/eval-cases.json` / `eval-probe.js` 已同步对齐，`eval-probe.js` → `RULE-EVAL PROBE PASS checks=107 failed=0`，0.1 冻结面与 20 项回归不变。ADR §8 登记的 P-6 后续实现项：**模式库 + 模板 + 属性/技能/状态三套完整示例与检查器接入**；P-5 收口；M2 其余项为 F-5 真实用户执行（D-09 ≥2 人）、F-7 生态接入。

> **M2 进展（2026-12-29 · P-6 后续实现 + P-5 收口）**：**模式库与静态检查器接入已交付**——[prototypes/rule-model/patterns/](../../../../prototypes/rule-model/patterns/README.md) 含 `attribute`（属性修饰）/`skill`（技能消耗与准入）/`state`（状态叠层/到期/显式 rank 覆盖）三套完整示例（0.1 冻结语法 `system.chalk`+`content.chalkc` + L1 sidecar + 内存 Instance/事件场景 + 生成 `REPORT.md`，均经 0.1 `validate` 0 诊断）、模板 `_template/`、7 个 `negative/cases.json` 负例验证 `checkRulebase` 提案码捕获，以及 `W_PATTERN_*` 隐含约定检查项（`/10000`、空集兜底、先加后乘、priority 唯一性、叠层上限/刷新、禁与允许、移除重算）；`patterns/run.js` → `RULE-PATTERNS RUN patterns=3 scenarios=17 warnings=0 failed=0`、`patterns/probe.js` → `RULE-PATTERNS PROBE PASS checks=72 failed=0`。**P-5 收口完成**——[EXPLAINABILITY.md](../../../../prototypes/rule-model/EXPLAINABILITY.md) 固化 `Result`/`explainResult` 契约、9 条硬口径、5 例真实来源分解与已知边界（`mul` 贡献优先显示 `ratio=/scale=`）。0.1 冻结面与 20 项回归不变。M2 剩余：**F-5 真实用户任务执行（D-09 ≥2 人，需真实参与者）**、**F-7 生态接入**；之后 F-8 版本物（M3）。

> **M2 进展（2026-12-29 · F-5 执行包）**：**真实用户执行包已就绪，参与者 0 / 2**——[execution/](research/comparison/execution/README.md) 含盲化任务书（[PARTICIPANT-PACKET.md](research/comparison/execution/PARTICIPANT-PACKET.md)：规格补全 `codes`/fail-closed 与 `sealed` 输出形状、提交契约、E1/E2、收尾问卷、CHALK 0.2 走查问题，不含期望值）、主试手册（[FACILITATOR.md](research/comparison/execution/FACILITATOR.md)：准入、90–110 分钟流程、计分口径、盲法/作废规则、入库边界）、`harness.js`（`start/submit/phase/annotate/report`；`submit` 只打印 PASS/FAIL 与差异字段，不打印期望值；`report` 生成 `RESULTS.md`）、[ORACLE-EVOLUTION.json](research/comparison/execution/ORACLE-EVOLUTION.json)（E1 叠层上限 3→5；E2 并列改为 `ref` 字典序最大者胜出并追加 1 个顺序无关并列向量，E2 共 12 向量）与 [RECRUIT.md](research/comparison/execution/RECRUIT.md) 招募文案；`probe.js` → `F5-EXEC PROBE PASS checks=27 failed=0`（仅机制自测，不是用户数据）。**下一步**：项目方转发招募文案给 2 名技术策划/独立开发者，按 FACILITATOR 执行后以 `harness.js report` 回填 `TASK-CARD.md` §4；在此之前 F-5 未闭环、B3 未关闭。**2026-12-29 模拟演练（非用户数据）**：按项目负责人指示，以 2 名 AI 智能体模拟参与者（S1：Node 过程式脚本 176 行；S2：配置表 + 通用求值器 217 行）按盲化任务书跑完 `harness.js` 全流程（base 11/11 → E1 11/11 → E2 12/12，各 0 返工；走查意愿 6/10、7/10 为 AI 模拟），记录见 [execution/SIMULATION.md](research/comparison/execution/SIMULATION.md)；产出为**流程验证 + 任务书 9 项规格歧义（`pct` 非整数取整、刷新 `when`、满层 `cap`/`condition` 优先级、带 `when` 的 `DETACH` 等，建议真实执行前修订）+ 模式库走查缺口**；不改变「真实参与者 0 / 2、B3 未关闭、F-5 未闭环」。

> **M2 进展（2026-12-29 · F-7 插件完成）**：`plugins/rider-chalk` 从「游离资产」转为 **0.2 正式编辑器资产**——[插件 README](../../../../plugins/rider-chalk/README.md) 与根/README 索引登记完成，版本升至 **0.2.0**：补齐此前 `plugin.xml` 已注册但缺失的 `ChalkCliValidateAction`（调用 `src/cli.js validate` 并支持诊断定位）、修复内置 JSON 插件缺失的 Gradle 依赖（`bundledPlugin("com.intellij.modules.json")`）、`RuleChecks` 可空 PSI 与结构视图 `presentation` 编译错误，并新增 9 项 JUnit 覆盖 L1 常量、补全上下文、0.1 解析、L1 sidecar 注解器正/负例、JSON→CHALK 引用与 CLI 端到端校验；`./gradlew test buildPlugin` → **11/11 JUnit 通过**、`BUILD SUCCESSFUL`、安装包 `chalk-rider-0.2.0.zip`（84 class，含 24 个规则标注类）。0.1 冻结面与 `run-all` 20 项口径不变；插件独立 Gradle 构建，不进 `run-all`。

> **M0 执行结果（2026-12-29）**：P-1 [16 号 v1](research/16-RULE-DATA-MODEL.md) 定稿（单一六类 kind + policy 9 值 + 12 例打标）；P-2 [17 号](research/17-RULE-STATIC-DISAMBIGUATION.md) 消歧清单与 6 个提案错误码（与 0.1 104 码 0 冲突）；F-1 口径归一 + ADR-0021/0022 Accepted（D-02 先修订后接受）+ ADR-0023 Accepted；F-2 prove 赋值型修复（R1 58/58、R4 225/225）；F-3 D9 决策 + 3 跳迁移样例；F-4 WP1 去硬编码/并入 run-all/等价性属性测试/最小 CI/独立复跑记录。`run-all --with-verify` → **20/20**（15 套件 + verify 5 项）；`check-doc-links` 0 断链；`scan-no-game-terms` 0 命中。残余（非 M0 出口阻塞）：第二人盲标、真实第二人复核、L2/L3 原型（M1/M2）。

---

## 1. 出发点：DSL 是游戏规则的抽象

### 1.1 从「建表」到「建规则」

一切程序都是数据结构与计算过程的抽象；DSL 要做两件事：**让写规则的人直观地把游戏规则组织成 DSL**，**让解释器把 DSL 变成确定的数据结构与计算过程**。

| | SQL | CHALK |
|---|---|---|
| 一条声明建出什么 | `CREATE TABLE` → 一张**表**（结构 + 约束 + 数据） | 规则声明 → 一条/一组**规则制品**（`Rule` / `Page` / `Rulebase`） |
| 产物是否确定 | 语句 → 确定的表结构 | 声明 → 确定的规则语义（语义唯一；给定输入与种子结果确定、可重放） |
| 解释器做什么 | 通用查询/事务执行 | 通用规则求值：Horn 最小不动点 + 组合代数 + 约束 + 事务 + 存档/重放 |
| 人的转换成本 | 人只需描述表 | 人只需描述规则（不需要替解释器写「怎么算」） |

三条推论（0.2 的出发点）：

1. **「规则」必须是一等数据结构**：可保存、可读、可检查、可组合、可 diff、可解释，而不是只以「文本片段/执行步骤」存在（公理 A）。
2. **一条 DSL 只能执行为一种规则语义**：歧义必须在装载期/静态期消灭——要么唯一归约，要么直接报错，绝不把「碰巧的书写顺序」当默认语义（公理 C、B）。
3. **转换过程必须贴合人的思维**：如果写常见规则（多来源加减、百分比、覆盖、叠层、移除重算）仍需人替机器做手工约定，那就不如直接写传统代码（公理 D 是生死线）；规则制品本身是人与人、人与 AI 直接传递的对象（公理 E）。

### 1.2 「贯彻开发理念」的工程判据

| 公理 | 0.2 的可检验工程判据 | 对应任务 |
|---|---|---|
| A 规则即数据 | 运行时真的读取/校验/求值一个 `Rule` 数据结构（不是旁挂分析数据）；Rule 记录可逐例标注、可结构检查 | P-1、P-3、P-4 |
| B 声明优先 | 声明层结果与书写顺序无关；组合先后由静态可判定的 `tier` 偏序与 `policy` 决定，不由文本先后决定 | P-1、P-2、P-4 |
| C 无语义歧义·唯一执行 | 同优先级并列、tier 环、叠层冲突等在装载期报错或唯一归约；给定数据/种子结果唯一且可重放 | P-2、P-4 |
| D 贴合人的思维 | 用户写的规则不含「除以 10000」「空集兜底」「手动 JOIN 回连」等机器约定；单位/比例/叠层/生命周期是规则对象的显式字段 | P-1、P-6、F-5 |
| E 消除沟通噪音 | 同一份规则制品同时供人读、AI 读写、解释器执行与解释输出；术语、错误码、解释树同一口径 | P-5、F-1 |

### 1.3 0.2 要回答的问题

1. `Rule` 数据结构的唯一权威定义是什么（五元组 + kind 目录 + 关系边 + 组合策略 + 三层）？
2. 如何保证「一段声明 → 一种规则语义」在静态期成立（消歧规则与错误）？
3. 解释器如何把 DSL 变成该数据结构，并在其上完成组合求值与来源解释（不引入执行 IR）？
4. 修饰与组合以什么形态交付：语言构造、模式库/检查器，还是二者组合？
5. 0.1 的既有问题在贯彻理念后哪些被解决、哪些必须并行独立处理？（见 §3.2）

---

## 2. P 线：把「规则」做成数据结构

### 2.1 Rule 数据结构的四层形状

1. **规则记录 `Rule`（最小语义单元）** —— 五元组 + Provenance：
   - **Identity**：`id`、`version`、`page`、来源（文件/span/模块）。
   - **Subject**：`target.kind`（`Table | Row | Attribute | Relation | Action | State`）、`target.key`。
   - **Applicability**：`when`（声明式条件 + 派生事实条件）；`window`（生效窗口，默认 `ALWAYS`；0.1 无事件/时间，先作元数据）。
   - **Meaning**：`kind` + `layer`（声明层/操作层）+ `spec`。
   - **Composition**：`policy`（union/add/mul/max/min/override/forbid/mutex…）、`tier`（静态偏序）、`tie_break`（error/explicit_rank/deterministic_id）、`stacking`（none/cap(n)/stack + refresh）、`ttl`、`orderIndependence=true`（仅声明层）。
   - **Provenance**：`source{file, span}`、`expandChain`。
2. **关系边 `RelationEdge`** —— `{from, to, edge}`：`depends_on / derives / modifies / overrides / excludes / blocks / constrains / combines_with`（`excludes` 与 `blocks` 的边界在 P-1 收敛：互斥归 `excludes`，禁止/拦截归 `blocks` 或 `constrains`）。
3. **容器** —— `Page`（规则页）：按机制聚合的规则组，可局部启停、版本冻结、影响分析；`Rulebase`（规则库）：跨页装配的权威规则制品，可落盘、可 diff、可做静态冲突检查；**严格区别于内存中的求值计划/执行态**。
4. **三层求值** —— `Definition`（规则声明与组合策略）／`Instance`（当前存档/上下文下激活实例：来源、层数、生命周期）／`Result`（`{value, contributions[], winners[], blocked[], provenance}`）。

> 完整字段表与取值域见 [16-RULE-DATA-MODEL](research/16-RULE-DATA-MODEL.md)。该稿当前为 DRAFT，且其中 D2/D6/D7/D8 标「已定」但无批准记录（见 ROUND_0002 B1）；本计划把它们全部视为**待确认提案**，由 P-1 收敛为唯一权威版本并写回 16 号 v1。

### 2.2 单一权威 kind 目录（P-1 的首个交付）

现状（ROUND_0002 B1）：kind 至少四套口径——CHARTER §4 四构件、CHARTER §6 七类、ADR-0022 结构种类、16 号五类。0.2 必须收敛成**一张表**。候选（待 D-01 批准）：

| kind | layer | 人的语义 | 0.1 载体 | 参与组合 |
|---|---|---|---|---|
| `FACT` | 声明（数据） | 基础事实（EDB，表行/内容） | `TABLE` 行 / `.chalkc` | 否（union/none；不是规则） |
| `DERIVE` | 声明 | 派生事实（Horn/Datalog 谓词） | `RULE` / `VIEW` | union |
| `MODIFY` | 声明 | 数值/状态修饰：加值、乘倍率、夹紧/封顶、覆盖 | 无原生（表+视图+规则手工模拟） | add/mul/max/min/override |
| `GATE` | 声明 | 准入/禁入判定：可用、不可用、互斥、禁止 | `RULE`（如 `CanUseSkill`）/ `CONSTRAINT` | union/forbid/mutex |
| `INVARIANT` | 声明 | 不变量约束：必须成立的底线 | `CONSTRAINT` | union（求值校验） |
| `EFFECT` | 操作 | 状态转移/副作用 | `OPERATION` 的 `EFFECTS` | 不参与声明层组合；由操作显式顺序承载 |

与旧口径的映射（P-1 写入术语表）：

- **四构件**：`RULE` → DERIVE/GATE/MODIFY（按语义），`VIEW` → DERIVE，`CONSTRAINT` → INVARIANT/GATE，`OPERATION` → EFFECT 的载体（`COMMAND` 是调用接口）。
- **CHARTER §6 七类**：属性定义 → FACT/DERIVE；派生 → DERIVE；修饰 → MODIFY；状态约束 → INVARIANT；操作许可 → GATE；状态转移 → EFFECT；事件响应 → **未建模**（0.1 无事件/PHASE，0.2 不引入）。
- **16 号五类**：`FACT/DERIVE/MODIFY/EFFECT` 保留；`GUARD` 拆为 `GATE`（准入/禁入）与 `INVARIANT`（不变量），与负责人原话的四个规则种类一致。

### 2.3 组合算子与静态消歧

组合策略（`Composition.policy` 等）与 WP1 的 10 类基准一一对应：

| 基准类别 | 0.1 判定 | 0.2 语义承载 | 静态/运行期确定性要求 |
|---|---|---|---|
| 加法 add | pattern | `policy=add` | 来源逐条计入 contributions；空集无兜底分支 |
| 乘法 mul | pattern | `policy=mul` | 因子与单位显式（ratio/scale 字段），不再靠 `/10000` 约定 |
| 最值 max/min | pattern | `policy=max/min` | 空集/并列行为明确 |
| 覆盖 override | **unsupported** | `policy=override` + `tier` + `tie_break` | 同 tier 默认 `tie_break=error`；装载期可判则报 `E_OVERRIDE_TIE`；显式 rank 消解或确定性 id 回退都不是书写顺序 |
| 互斥 mutex | pattern | `policy=mutex` | 冲突由不变量拒绝（`E_INVARIANT` 层级）或声明期静态报错 |
| 禁止 forbid | pattern | `policy=forbid`（GATE/DENY） | 禁止优先于允许，被挡者进 `Result.blocked` |
| 条件生效 conditional | pattern | `Applicability.when` | 条件求值点固定（装载/求值时一次），不猜上下文 |
| 叠加层数 stacking | pattern（cap 未证） | `stacking=none/cap(n)/stack` + `refresh` | 层数进 Instance；上限行为显式（ADD_STACK/REFRESH/IGNORE） |
| 移除重算 removal-recalc | **partial** | `Lifecycle` + `ttl` + RelationEdge 失效传播 | detach 触发重算并更新 provenance |
| 优先级 priority | pattern | `tier` 静态偏序（无环） | 跨 tier 由偏序；环/不可判定报 `E_TIER_CYCLE`；不与书写顺序挂钩 |

> 上述枚举与错误码（`E_OVERRIDE_TIE`、`E_TIER_CYCLE` 等）是**设计提案**，不在 0.1 中；P-2 负责把它们写成静态检查清单与最小错误码提案。
> 语义确定性七项检查不变：语法唯一、引用唯一、类型唯一、种类明确、组合明确、求值顺序明确、不猜设计意图。

### 2.4 P 任务表

| 编号 | 任务（原 WP） | 交付物 | 验收 |
|---|---|---|---|
| **P-1** | Rule 数据结构 L1 定稿（原 WP7） | `16-RULE-DATA-MODEL.md` v1（单一 kind 目录、policy 枚举闭合、五元组/关系边/三层/确定性七项、D1–D8 逐项结论）；12 例 WP1 打标表 | 12/12 例可按字段唯一标注；kind/policy 全仓只有一个权威表；L2/L3 明确标注边界；ADR-0021/0022 状态获批准或修订 |
| **P-2** | 静态确定性规则与错误码提案 | 装载期消歧规则清单 + 错误码提案（`E_OVERRIDE_TIE`/`E_TIER_CYCLE`/叠层冲突…）；「歧义 → 报错还是唯一归约」判定表 | 每类歧义有确定处置；与 0.1 错误码 104 码不冲突（新增码仅作提案） |
| **P-3** | 结构投影 L2（原 ADR-0022） | `prototypes/rule-model/`：内存 `Rule/RelationEdge/Page/Rulebase` 投影 + 静态检查 + 影响分析；不落盘、非 IR | 以现有 `.chalk` 模型投影出对象并经 3 例结构检查；`prototypes/page-model/probe.js` 19/19 保持 |
| **P-4** | 最小组合求值原型 | 同一独立原型上实现 Definition → Instance → Result：add/mul/override(+tie)/priority(tier)/stacking(cap)/lifecycle(removal) | 3–5 例（覆盖并列/叠层 cap/移除重算/多重修饰/优先级）给出唯一值；0.1 回归不变绿；不触碰冻结面 |
| **P-5** | Result 有效值解释（原 WP4） | `Result{value, contributions, winners, blocked, provenance}` 输出（原型/只读诊断）；收口文档 [prototypes/rule-model/EXPLAINABILITY.md](../../../../prototypes/rule-model/EXPLAINABILITY.md)（原定 `docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md` 未独立落盘，`docs/research` 顶层 .md 保持 16 篇冻结计数） | ≥3 例给出「基础值 + 各来源贡献 + 谁赢/谁被挡」；只读，不改 0.1 Host API 既有方法语义 |
| **P-6** | L3 最小语言表面（门控） | WP3 ADR 的结论：进语言 → 新规范草案（条款 + 逐字示例 + 错误码）+ `src/` 增量 + 测试（新规范版本）；留模式库 → 模式库 + 模板 + 属性/技能/状态三套完整示例；两种都须带静态检查器 | 由 M2 决策门放行；每设计点能引用 WP1/WP2 证据；0.1 回归全绿；破坏性变更另立版本与迁移说明 |
| **P-7** | 解释器映射表 | 记录「DSL 文本 → AST → Rule 数据结构（Definition）→ 求值（Instance）→ Result」每一步的输出结构与代码落点；明确不产生可落盘 IR | 映射覆盖 0.1 现有流水线与 P-3/P-4 原型；`LoadModel` 仅内存；ADR-0001/0021 边界不越线 |

### 2.5 流水线：DSL → 数据结构 → 计算过程

```mermaid
flowchart LR
  S["DSL 文本<br/>.chalk / .chalkc"] --> L["词法 / 语法<br/>Lexer → Parser → AST"]
  L --> A["语义与静态检查<br/>引用 / 类型 / 分层 / 静态消歧"]
  A --> D["Rule 数据结构（Definition）<br/>Rule 记录 + RelationEdge + Page/Rulebase 投影"]
  D --> E["求值<br/>Horn 最小不动点 + 组合代数 + 约束"]
  E --> R["Result<br/>有效值 + contributions + winners + blocked + provenance"]
  D --> X["静态检查 / 影响分析 / 来源解释"]
  D -. "规则制品可落盘、可 diff（非执行 IR）" .-> F["规则制品文件"]
```

说明：

- 0.1 已有 S→L→A→E 的主干；0.2 在 A 与 E 之间显式化 **Rule 数据结构**，E 的输出显式化为 **Result**；
- 原型阶段（M1）结构落于 `prototypes/rule-model/`；若 M2 决策为「进语言」，规范化条款由 P-6 承接，且不改变 0.1 冻结面。

---

## 3. F 线：0.1 问题清账（与 P 线并行）

### 3.1 问题来源

- ROUND_0002（22 角色评审 → V2/V3 复核 → V4 裁决 C/medium）：[CURRENT_ISSUES.md](../../../../archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)
- 审计发现（[archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md](../../../../archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md) 与补记）
- WP1 基准实测（[composition-bench](../../../research/composition-bench/README.md)）：10 类 12 例，10 pattern / 1 unsupported / 1 partial

### 3.2 关键分析：贯彻理念后，0.1 的问题哪些解决了

判定：✅ 理念直接解决（P 线交付即解）／◐ 部分解决（理念给框架，仍需决策或工程收口）／✗ 不解决（必须独立 F 线任务）／⚠ 理念会放大或依赖决策。

| 编号 | 0.1 问题 / 现象 | 判定 | 理念如何起作用 / 为何不解决 | 归线 |
|---|---|---|---|---|
| **B1** | G1/L1 语义未闭合：kind 四套口径、policy 枚举与 CHARTER 不一致、tier/tie_break/stacking/Instance/跨 policy 合成未定义；ADR-0021/0022 仍 Proposed | ◐ | Rule 数据结构就是解药，但「有框架」不等于「已闭合」：必须 P-1 收敛为单一权威表、12 例逐例打标、ADR 获批准 | P-1（+ D-01/D-02 决策） |
| **B2** | `analyze.prove` 对赋值型规则真值报 `E_EVAL_TYPE: 赋值不得覆盖已绑定变量: atk` | ✗（并揭示两个不同能力） | 理念不会自动修 proof 实现；且「证明真值」≠「解释有效值」。P-5 的 `Result.contributions/winners/blocked/provenance` 是替代解释路径，但 proof 自身仍须 F-2 修复或限界 | F-2 + P-5 |
| **B3** | 无同题对照、无真实用户、无目标用户；22 个 AI 角色不能代替市场证据 | ✗ | 数据结构与理念不产生外部证据；必须 F-5（EXP-0002 + 用户任务），且先由 D-06 定目标用户/首个任务 | F-5 |
| **P1-1 / D9** | 升 `systemVersion` 旧档被 `E_SAVE_CONTRACT` 拒绝；迁移只迁 `schemaVersion`；`languageVersion` 固定 `0.9-r1`；改规则不升版本旧档会套新语义 | ⚠ | 理念不修契约；且 Rule/Instance 若落盘或语言版本升级会放大问题。需 F-3 的 4 格兼容矩阵与决策，P-1 定义 Instance 落盘字段边界 | F-3 + P-1（D-04） |
| **P1-2** | WP1 完成度：runner 硬编码 `ambiguousHeroes`、无逐例源码行数、未并入 run-all、无 WP7 打标 | ◐ | P-1 的逐例打标正是 WP1 的验收方式；硬编码/行数/并入回归属 F-4 工程任务 | P-1 + F-4 |
| **P1-3** | Workbench 默认 `main.chalk` 与示例 `system.chalk` 不符；E2E 夹具自建 `main.chalk` 掩盖；无浏览器级首次打开冒烟 | ✗ | 首次使用/产品细节，与规则语义无关 | F-6 |
| **P1-4** | 仅 Node 运行时；无 Unity/Godot/RPG Maker 绑定；CLI 每命令独立装载；无代码迁移导入器 | ✗（理念提供接口面） | Rule 制品/静态投影/Result 解释能为接入提供稳定契约，但接入样例与 120 分钟成本实验仍是独立任务 | F-7（样例）+ F-5（对照） |
| **P1-5** | 单作者、无 CI、无 CODEOWNERS；评估轮未独立复跑 19/19、37/37 | ✗ | 治理/可复现性问题，理念不能替代 | F-4 |
| **比例/单位语义** | 百分比 `/10000`、单因子截断、乘积分母随因子数变；空集兜底 | ✅ | P-1 把 `mul` 的 ratio/scale 与单位显式化为字段，P-5 在 contributions 展示；属于「贴合人思维」的直接兑现 | P-1、P-5 |
| **P2 PowerShell** | `--args` JSON 引号在 PowerShell 5.1 被剥 | ✗ | 文档/参数文件问题 | F-6 |
| **P2 Workbench 帮助** | 无手册链接、编号不直观 | ✗ | 产品细节 | F-6 |
| **P2 MCP 真实客户端** | LIM-09、A18 部分通过；无真实第三方客户端联调 | ✗ | 生态协议问题 | F-7（ADR + 一次联调/记录） |
| **P2 审计身份** | 审计日志无哈希链/签名/审批人身份（0.2+ 范围） | ✗ | 记录到下一版本，不进 0.2 主线 | 记录 |
| **工程债** | 文档计数/索引/ADR 表状态漂移；`plugins/rider-chalk` 游离；`migrations` 空示例；video 独立依赖；无 `package.json`；仅 Windows 10 实测；审计报告体量大且过期 | ✗ | 工程/生态问题；F-1、F-7/F-8 分批处理 | F-1、F-8 |

**结论**：贯彻理念（P 线）直接解决的是「**语义缺口类**」问题——B1 的主体（闭合后）、比例/单位约定、组合确定性、有效值来源解释；它**不解决**外部证据（B3）、工程治理（P1-5）、产品细节（P1-3、PowerShell）、协议生态（MCP）与版本契约（D9，且后者会被放大）。所以必须双线并行：**P 线不阻塞 F 线，F 线也不等待 P 线。**

### 3.3 F 任务表

| 编号 | 任务（原 WP） | 内容 / 交付物 | 验收 |
|---|---|---|---|
| **F-1** | 口径归一 | 单一 kind 目录（配合 P-1）；文档索引/链接/ADR 表/计数校准；清理旧快照与过期审计报告的入口指引；术语按 CHARTER §6 | `check-doc-links` 0 断链；文档中「当前状态」只指向 README/CHARTER/本计划；无同义混用 |
| **F-2** | 证明修复 | 修 `analyze.prove` 赋值型真值（变量绑定）；补用例（证明树/反证/截断游标）；修不了则给出明确限制与替代解释路径 | 赋值型真值 `proven:true` 且真值/假值用例通过；新增测试入回归；0.1 回归全绿 |
| **F-3** | D9 版本契约 | 4 格兼容矩阵（升/不升 `systemVersion` × `schemaVersion`/`languageVersion`）；给出建议决策（fail-closed / 版本迁移 / 旧版本隔离）；补迁移样例 2–3 跳 | 矩阵有确定结论并记录（PENDING-05 关闭或转为 ADR）；迁移样例实跑通过；replay 行为写明 |
| **F-4** | 证据基础加固 | WP1 去硬编码 + 逐例源码行数/隐含约定；决定并入 `run-all`（建议并入，保持 19→20 并同步计数）；最小 CI（跑回归 + 链接 + 扫描）；非作者复跑记录；dry-run/execute 等价性属性测试 | `run-all` 全绿（含 WP1 若并入）；CI 跑通一次；非作者复跑输出入库；等价性测试覆盖典型命令 |
| **F-5** | 同题对照与用户任务（EXP-0002） | 目标用户/首个任务定稿（D-06）；CHALK vs Lua/表格/脚本同题对照（耗时/改动/错误率）；2 名真实用户任务记录（若可触达）；AI 写 DSL 评测（一次通过率/歧义率/返工轮次，可选） | 对照脚本/记录可复跑；如实报告（更好或没有更好）；无夸大结论 |
| **F-6** | 产品可用性小修 | Workbench 默认文件/自动探测 `system.chalk` + 浏览器级首次打开冒烟；帮助/手册入口；PowerShell `--args` 文档或参数文件 | 首次打开冒烟通过；E2E 不再靠自建 `main.chalk` 掩盖；文档写明 PowerShell 用法 |
| **F-7** | 生态与接入 | MCP 互操作决策 + 一次真实客户端联调（或记录不可得原因并更新 A18）；选一个目标引擎做最小接入样例（BL-20 迁移样例视 F-3 结论补齐）；跨平台（Linux/macOS）一次成功复跑记录 | 每项有可复跑/可查记录；A18 状态更新；接入样例可独立运行 |
| **F-8** | 收口与版本物 | `VERSIONING.md` 更新（0.2）、`RELEASE-NOTES`、README/索引对齐；`plugins/rider-chalk` 归属决策（补 README/索引/测试或归档）；清理游离资产；tag `v0.2`（需负责人批准） | 0.2 出口判据逐条通过；工作区干净；文档计数与脚本输出一致；标签/发布说明经确认 |

---

## 4. 并行节奏与里程碑

```mermaid
flowchart TB
  subgraph M0["M0 收口与定形"]
    direction LR
    P1["P-1 Rule L1 定稿<br/>P-2 静态消歧规则"] --- F1["F-1 口径归一<br/>F-2 证明修复<br/>F-3 D9 契约<br/>F-4 证据加固"]
  end
  subgraph M1["M1 原型（独立目录，不改 0.1）"]
    direction LR
    P2["P-3 结构投影<br/>P-4 组合求值<br/>P-5 来源解释<br/>P-7 解释器映射"] --- F2["F-5 对照准备<br/>F-6 产品小修"]
  end
  subgraph M2["M2 决策与解释"]
    direction LR
    P3["P-6 语言/模式库决策<br/>P-5 收口"] --- F3["F-5 对照执行<br/>F-7 生态接入"]
  end
  subgraph M3["M3 验证与收口"]
    direction LR
    P4["P 线保持回归全绿"] --- F4["F-5 收口<br/>F-7 收口<br/>F-8 版本物"]
  end
  M0 --> M1 --> M2 --> M3
```

### 4.1 里程碑定义

| 里程碑 | 目标 | P 线交付 | F 线交付 | 出口门禁 |
|---|---|---|---|---|
| **M0 收口与定形** | 规则语义唯一权威 + 可验证基线 | P-1（16 号 v1、单一 kind 目录、12 例打标）、P-2（消歧清单与错误码提案） | F-1 口径归一、F-2 证明修复、F-3 D9 矩阵与决策、F-4 WP1 加固/CI/复跑 | 12/12 例打标唯一；kind/policy 只有一个权威表且获 D-01/D-02 批准；prove 真值用例绿；D9 有结论；`run-all` 全绿（若并入 WP1 则 20/20） |
| **M1 原型** | Rule 数据结构真的被运行时使用 | P-3 结构投影、P-4 最小求值（add/mul/override+tie/priority/stacking cap/lifecycle）、P-5 解释原型、P-7 映射表 | F-5 对照任务包（任务卡/传统基线脚本）、F-6 产品小修 | 3–5 例唯一值 + 可读贡献/胜负；并列不再静默多解；叠层 cap 生效；移除重算有 provenance；0.1 回归不变绿；原型不落盘 IR |
| **M2 决策与解释** | 决定进语言还是留模式库；有效值解释可读 | P-6 决策 ADR（Accepted；两种结论都允许）+ 对应实现/模式库；P-5 收口（≥3 例） | F-5 对照执行（含真实用户如可触达）、F-7 生态接入 | 决策 ADR Accepted 且有 WP1/WP2 证据支撑；实现/模式库与决策一致；≥3 例来源分解可读；0.1 回归全绿 |
| **M3 验证与收口** | 外部证据 + 0.2 交付物 | 保持 0.1 回归全绿；按决策补文档/规范 | F-5 收口（如实报告）、F-7 收口、F-8 版本物与清理 | 0.2 出口判据（§6）逐条通过；工作区干净；文档/版本/计数一致；无未决 PENDING（或明确转 0.3） |

### 4.2 并行原则

1. **M0 内 P-1 与 F-2/F-3 无依赖**：证明修复与 D9 契约不需要等 Rule L1；P-2 的消歧清单依赖 P-1 的字段闭合，但可与 F-1 并行。
2. **F-4（WP1 加固/CI/复跑）贯穿 M0**，为 M1 原型提供「改不坏 0.1」的安全网。
3. **F-5 的对照必须在 M1 原型可用后执行**（否则无新能力可测）；但任务设计、传统基线脚本、用户招募准备可在 M0/M1 提前做。
4. **P-6 必须等 M1 原型与 WP2 外部对照**（外部对照在 M1–M2 间完成），不在 M0 落语法。
5. 任一里程碑若一条线出口未达，不整体停摆：未达线内继续，已达线只做只读准备，不得越过决策门改冻结面。

---

## 5. 决策门（需要项目负责人拍板）

| 编号 | 决策 | 建议默认 | 影响 | 状态 |
|---|---|---|---|---|
| **D-01** | 单一权威 kind 目录：六类 `FACT/DERIVE/MODIFY/GATE/INVARIANT/EFFECT`（把 GUARD 拆开），还是 16 号的五类（GUARD 合并） | 六类（与负责人原话四类规则 + FACT/EFFECT 一致） | P-1 全表、WP1 打标、L2/L3 | **已批（2026-12-29，按建议默认）** |
| **D-02** | ADR-0021/0022 是否 Accepted；16 号 D1–D8 逐项批准 | 先修订后接受（按 P-1 结论） | M0 出口；L2/L3 是否可立项 | **已批（2026-12-29，先修订后接受：ADR-0021/0022 → Accepted，修订记录见文末；D1–D8 全批）** |
| **D-03** | `tie_break` 默认 `error`；`tier` 静态偏序 | 默认 error | 覆盖并列语义 | **已批（2026-12-29）** |
| **D-04** | `Instance` 是否落 `SAVE TABLE`（联动 D9 / `languageVersion`） | M1 原型内存态为主，暂不落盘 | 存档格式/重放/迁移 | **已批（2026-12-29，暂不落盘）** |
| **D-05** | D9 版本契约：fail-closed / 版本迁移 / 旧版本隔离 | fail-closed + 明确升级路径 | 存档/迁移/replay | **已批（2026-12-29）；结论见 [ADR-0023](../../../adr/0023-save-version-contract.md)，PENDING-05 关闭** |
| **D-06** | 首个目标用户与首个任务（技术策划/独立开发者 vs 其他；属性/装备/状态修饰切片） | 技术策划/独立开发者 + 属性修饰切片 | F-5 对照与用户任务 | **已批（2026-12-29，技术策划/独立开发者 + 属性修饰切片）** |
| **D-07** | WP1 是否并入 `run-all` | 并入，套件数 19→20 并同步全部文档计数 | 回归口径与文档 | **已批（2026-12-29，并入：run-all 14→15 套件，含 verify 共 19→20 项）** |
| **D-08** | L3 是否允许在 0.2 内落地（若 WP3 ADR 判「进语言」） | 允许（新规范版本，不改 0.1 冻结面）；若判「留模式库」则交付模式库 + 检查器 | 0.2 是否含语言增量 | **已批（2026-12-29，允许在 0.2 内落地，仍须 M2 决策门 + 新规范版本）** |
| **D-09** | 真实用户验证投入（时间/激励/招募） | M2 前至少 2 名目标用户 | F-5 能否闭环 | **已批（2026-12-29，M2 前至少 2 名真实用户）** |

---

## 6. 出口判据（0.2 完成定义）

1. **Rule 数据结构（L1）**：唯一权威 kind/policy 表；16 号 v1；12/12 WP1 案例可唯一打标；术语统一；L2/L3 边界明确。
2. **结构投影与静态确定性**：内存投影（Rule → Page → Rulebase）可检查；覆盖并列/tier 环/叠层冲突有确定处置（报错或唯一归约）。
3. **运行时使用**：P-3/P-4 原型中规则对象是真实求值输入（非旁挂数据）；或（若 D-08 允许）已按新规范落入语言并测试；0.1 全部回归不变绿。
4. **可解释**：≥3 例 `Result` 输出 `value + contributions + winners + blocked + provenance`；与 `prove/explain/impact` 的关系写清。
5. **决策**：≥1 份 Accepted ADR 回答「模式库 vs 语言构造」与冲突/并列/叠层/生命周期语义（结论可以是「不新增语法」）。
6. **证据与清账**：F-2 证明修复（或限界声明）；F-3 D9 矩阵与结论；F-4 回归含 WP1（若 D-07 同意）+ CI + 非作者复跑；F-5 同题对照报告（如实）；F-6 首次打开冒烟；F-7 生态记录；F-8 版本物。
7. **口径与工程**：`run-all --with-verify` 全绿；`check-doc-links` 0 断链；`scan` 0 命中；工作区干净；文档/版本/索引一致；无未登记游离资产。

---

## 7. 明确不做（0.2 范围外）

- 动作游戏、实时调度、动画、物理、渲染；内置 PHASE/事件/定时器/游戏概念关键字。
- 通用游戏编辑器/拖拽式制作器；Workbench 保持类 Navicat 规则工作台定位（仅做 F-6 小修）。
- 推倒重写解释器或 0.1 冻结面；落盘执行 IR/字节码/可缓存执行产物（守 ADR-0001）。
- 未经验证的新关键字与组合语法（M2 决策门之前不写 `MODIFIER` 等语法、不改 0.1 运行时求值语义）。
- 把治理平台功能当语言卖点；Dota 2 逐机制复刻；真实第三方 MCP 客户端全量兼容（只做 F-7 决策与一次联调/记录）。
- 0.2 不做多用户/云服务/分布式/账号权限；不做全量重构五个巨型文件；性能优化仅当组合规模基准证明必要时才做。

---

## 8. 风险与约束

| 风险 | 影响 | 应对 |
|---|---|---|
| 把「规则元模型」误当执行 IR | 撞 ADR-0001 | 术语统一（CHARTER §6）；只谈制品/元模型；L2 只读内存投影，禁止落盘执行产物 |
| 元模型过度设计/字段膨胀 | 倒逼冻结面、返工 | P-1 只收「三反例 + WP1 全部案例」需要的字段；每新增一类有案例支撑；D-01 收敛 |
| WP1 12 例被误读为「0.1 已支持组合」 | 对外口径越界 | F-1 口径：PASS = 观测符合固定预期；10 pattern / 1 unsupported / 1 partial 如实标注 |
| 先定语法后补证据 | 返工、冻结面被破坏 | M2 决策门；P-6 必须等 M1 原型与 WP2；证据入 ADR |
| F 线被 P 线吞没/反之 | 外部证据缺位或基线破坏 | 双线各有独立出口判据；M0 两线同时启动；F-4 安全网先行 |
| 决策门久拖 | M0/M2 卡住 | §5 每条给出建议默认；未决时按建议默认做**研究/原型**，不越线改冻结面；正式批准前标 DRAFT |
| 对照/用户证据不理想 | 价值主张受挫 | 如实记录；若无更好，停下重想而不是包装 |
| 文档/计数再漂移 | 自证裂缝 | F-1 单一权威；F-4 把链接/扫描纳入回归；收口前全量复核 |

---

## 9. 与旧 WP1–WP7、backlog、ROUND_0002 的映射

| 旧编号 | 旧内容 | 新归属 |
|---|---|---|
| WP1（BL-50）组合基准 | 10 类 12 例（已在 `docs/research/composition-bench/`） | 证据输入 → P-1 打标（原「WP7 打标」）+ F-4 加固/并入回归 |
| WP7（BL-51）规则数据模型 L1 | 16 号 DRAFT | → P-1（定稿）；单一 kind 目录为 D-01 |
| WP2（BL-54）外部对照 | `14-EXTERNAL-COMPARISON.md` | → M1–M2（P-6 决策输入）；F-5 传统基线纳入 |
| WP3（BL-51/52）修饰与组合语义决策 | ADR | → P-6（M2 决策门） |
| WP4（BL-53）有效值来源解释 | 15 号（未独立落盘）+ 原型 + P-5 收口 | → P-5 |
| WP5（BL-55）对外材料口径复核 | 口径核对表 | → F-1（文档/术语/口径） |
| WP6 基线维护 | 回归/链接/扫描 | → F-4 + F-8 |
| ADR-0021/0022、`page-model` 探针 | 结构边界 / 形状探针 19/19 | → P-3（L2 投影原型） |
| ROUND_0002 B1/B2/B3 | L1 未闭合 / prove 赋值型 / 无外部证据 | → B1: P-1 + D-01/02；B2: F-2 + P-5；B3: F-5 + D-06 |
| ROUND_0002 P1-1…P1-5 | D9 / WP1 / Workbench / 引擎接入 / 可复现性 | → F-3 / F-4 / F-6 / F-7 / F-4 |
| PENDING-01/04/05/06 | ADR 批准 / 用户投入 / D9 / 产品切片 | → 决策门 D-02 / D-09 / D-05 / D-06 |

---

## 10. 启动前检查

1. 0.1 基线：`node scripts/run-all.js --with-verify` → `suites=20 passed=20 failed=0`（2026-12-29 起并入 WP1；原 19 项基线）；`node scripts/scan-no-game-terms.js` → `hits=0`。
2. 文档：`node scripts/check-doc-links.js` → `broken=0`。
3. 探针/基准可复跑：`node docs/archive/phase-reports/composition-probe/run.js`、`node docs/research/composition-bench/run.js`（12/12）、`node prototypes/page-model/probe.js`（19/19）。
4. 本计划与 §5 决策门经负责人阅；未批准项保持「提案」标注，不得写成已定。
