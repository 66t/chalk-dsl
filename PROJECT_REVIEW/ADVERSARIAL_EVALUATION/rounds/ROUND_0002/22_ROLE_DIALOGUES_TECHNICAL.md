# ROUND_0002 · 22 角色访谈整理

> 日期：2026-12-28
> 来源：[roles/](roles/) 下 22 份 JSON 的最终结构化评价。
> 性质：按角色最终结果重排的可读访谈，**不是逐字原始聊天记录，也不包含工具轨迹或内部思考**。
> 独立性：22 个角色在同一底层模型上独立上下文运行，没有互相看到对方的本轮结果；不是 22 个独立人类专家。
> 后续：[V2/V3 复核](verification/)；[V4 正式裁决](V4_FORMAL.md)。
> 链接：证据中的仓库路径已重基到本文件位置，便于点击；原始 JSON 仍保留原路径。

## 立场分布

| 裁决 | 数量 | 角色 |
|---|---:|---|
| C — 理论路线可能成立，产品价值未证实 | 14 | A2、A3、A6、A7、U4、U7、D1、D2、D3、D4、V1、V2、V3、V4 |
| D — 当前目标场景传统方案更好 | 8 | A1、A4、A5、U1、U2、U3、U5、U6 |
| A / B / E | 0 | — |

> C 与 D 不是事实表决，也不等同于“项目应停止”。D 多为“此刻采用/迁移不划算”的场景判断；没有角色选 E。

## 名录

| 角色 | 阵营 | 裁决/置信度 | 结论摘要 |
|---|---|---|---|
| A1 传统游戏开发者 | 反对者 | D / medium | 同题对照为零、迁移收益未成立：当前证据下传统 Lua/C#/引擎脚本仍是默认方案 |
| A2 程序语言研究者 | 反对者 | C / high | L1 还不构成可判定的组合语义：字段与权威术语/§5 相互矛盾，跨 policy、tier、tie、stacking 在边界上无唯一结果；它可作为 WP2/WP3 的研究输入，但不能直接进入 G3 或被当成语言保证。 |
| A3 企业软件工程师 | 反对者 | C / medium | 0.1 工程基线可信，但规则资产的版本/存档/审计闭环未成立：规则一升版旧档即不可迁；0.2 在解决存档契约前不应把组合语义推入语言层。 |
| A4 独立游戏开发者 | 反对者 | D / medium | 在 2026-12 的个人/小团队 Unity/Godot 项目里，CHALK 省不下规则代码：它要随游戏带 Node 运行时，而最可能省钱的组合语义还只能手工编排。当前场景传统引擎代码更便宜，我按 D 拒绝，等一次 120 分钟限时实测再改判。 |
| A5 技术负责人 | 反对者 | D / medium | 在“接手与退出”证据出现前，不应把 0.2 的组合语义升为语言层：12/12 组合案例仍靠手写模式，19/19 绿门禁不含 WP1 也盖不住 analyze.prove 的赋值型失败，维护主体只有单一仓库身份。 |
| A6 AI 编程实践者 | 反对者 | C / medium | AI 用 CHALK 的正确率、影响范围与验证成本没有任何同题对照；当前可执行面在赋值型规则、语义歧义与语义影响分析上仍断裂，“AI 更可控”只是路线而非证据。 |
| A7 项目经济性评估者 | 反对者 | C / high | 0.2 的产出换不来用户：真实用户与市场证据为 0，而 ADR-0021 又把 L2/L3 排除在 0.2 之外；应先把范围缩到「模式库+文档+一次预注册对照」，冻结 L2/L3/WP4 的下一笔投入。 |
| U1 传统工具依赖者 | 使用者 | D / medium | U1 立场：对我这类已有成熟 Unity/Godot/RPG Maker 管线、只想改规则并按时交付的人，现在继续用旧工具更划算；CHALK 0.1 在我要改的规则上仍会静默多解、说不清有效值来源，迁移也没有通路。这是对我这一使用场景的 D，不是对整条技术路线的否定。 |
| U2 低技术理解能力策划 | 使用者 | D / medium | U2：0.1 不能“不写代码”完成属性/装备规则——没有新建入口、没有装备示例，最危险的覆盖并列还静默返回两个值；按 U2 场景判 D（传统工具更好），技术路线本身未被证伪。 |
| U3 急躁型独立开发者 | 使用者 | D / medium | 先快后断：示例级首次成功在秒级（validate 75ms；dry-run 第 2 次尝试 66ms），放弃点在“给自己的属性加多来源修饰”——12/12 基准全是手工模式，prove 对赋值型有效值报错；就“今天做出可玩功能”的路由我判 D。 |
| U4 完美主义系统设计师 | 使用者 | C / medium | 工程基线可复跑，但真实冲突/移除探针显示唯一值与来源均失手；0.2 草案的字段、来源与层级边界未闭合，组合场景下我会回流脚本/表格。 |
| U5 容易受意见影响的使用者 | 使用者 | D / medium | 【U5·使用者】D（仅对我这类用户与当前时点）：找不到任何“别人怎么评价”——没有外部对照、没有真实用户、没有提问渠道；照文档跑第一条命令就在 Windows PowerShell 5.1 报 E_ARG_TYPE，组合基准头条 PASS 12/12 实为 0 例原生支持。最稳的选择是暂不采用、留用并回流同事推荐的 Lua/C# 规则系统；若项目只能先做一个动作，让非技术用户照 README 跑通第一条命令。 |
| U6 挫败型初学者 | 使用者 | D / medium | 在现有入口下，我这个背景的人无法独立完成「基础值＋加值」的简单属性：没有可照做的短教程、漏空集兜底不报错、prove 只抛内部防御码；我会先求助，同一类失败第二次就回流 Excel。判定 D 只针对我的背景和这个任务。 |
| U7 交付导向的工作室策划 | 使用者 | C / medium | 我判 C：0.1 的「改规则→查影响→跑回归」已有可用底座（impact 传递依赖实测可用、12 例组合基准可复跑），但「改完能确认为什么变了」（prove 失败 / explain 只是 dry-run / WP4 未产出）与「改动不会静默漏检」（规则改动不触发存档契约、组合基准不在单命令门禁）两处未闭环，交付价值尚未被证明。 |
| D1 项目负责人 | 项目答辩 | C / high | 目标与边界不变：本轮只能为工程基线与 WP1 反例清单答辩；组合能力、有效值解释、产品价值均未成立，项目方立场 C（最终交 V4 裁决）。 |
| D2 规则语言研究者 | 项目答辩 | C / medium | 规则五元组与 Definition/Instance/Result 三分作为方向成立，0.1 执行基线可信（项目记录 19/19，本轮只读未复跑；WP1 12 例固定预期 12/12 命中，但 verdict 全部是 pattern/unsupported/partial，不能当原生组合能力）；0.2 的 kind/policy/tier/Instance/关系边尚未形成唯一可判定语义，WP2/WP4 未产出，真实用户与市场证据为零。个人判 C：规则语言与执行路线可保留，产品价值未证实。真实缺口至少三个：kind 多义、跨规则 policy/tier 缺合并规则、Instance/Result 无运行时载体且 analyze.prove 对赋值型规则失败。 |
| D3 技术架构师 | 项目答辩 | C / medium | 0.1 工程执行可信、技术路线未断，但 0.2 迄今只有研究与基准产出、没有新增运行能力：原生组合=0、Instance/贡献分解=0、prove 对赋值型真值失败、WP2/WP4 未产出、ADR-0021/0022 仍 Proposed，且无真实用户证据。诚实答辩结论为 C；当前只宜走 L1 文档+内存只读投影，Instance 不宜落 SAVE TABLE。 |
| D4 产品体验负责人 | 项目答辩 | C / medium | 0.1 的工程基线与诊断骨架可信，但"首次打开、有效值解释、组合建模"三处用户体验缺口会直接挡住真实任务；没有用户证据，产品价值仍未闭合，判 C。 |
| V1 实验设计者 | 独立验证 | C / medium | 仓库内至今没有任何「CHALK vs 传统工具」的对照实验，C（理论路线可能成立、产品价值未证实）只能维持、不能上移到 B；我给出 EXP-0002（4 例固定输入 + 独立冻结验收表）与 EXP-0003（脚本预演/SIM）作为可立即执行的下一步。 |
| V2 实验执行者 | 独立验证 | C / medium | 执行复核：WP1 基准 12/12 可复跑，但赋值型派生真值的 analyze.prove 全部失败；12/12 PASS 不构成组合能力或可解释性证据，当前只支持 C。 |
| V3 证据审查者 | 独立验证 | C / high | 证据审查：有条件通过（仅 0.1 工程基线与 WP1 覆盖部分可复现）；项目总体判断 C——理论路线可能成立，产品价值未证实。 |
| V4 最终裁决者 | 独立验证 | C / medium | 0.1 工程基线可信、WP1 组合基准 12/12 真实可复跑；但组合语义仍靠手工模式、ADR 未决、WP2/WP4 缺失、无用户/市场证据。判 C（路线可能成立，产品价值未证实），未达 A/B，也不足以判 D/E。 |

---

## A1 · 传统游戏开发者 · 反对者 · D / medium

> **角色定位**：A1「传统游戏开发者」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A1：** 同题对照为零、迁移收益未成立：当前证据下传统 Lua/C#/引擎脚本仍是默认方案

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A1：** 以下是我最想让项目方看到的 5 条发现：

1. **T-01 的核心属性合成在 0.1 仍要穷举组合：add-mul 用 2^2=4 个分支规则覆盖两种修饰的有/无，模型 57 行、6 条 RULE、2 条 VIEW。相同输入与查询断言下，我实跑的传统引擎脚本（Node 代理）9 行得到同样 4 个结果。该脚本不含静态检查/存档，因此只证明初始表达与查询口径没有成本优势，不证明 CHALK 全面更差。可证伪预测（推演）：新增第三种修饰维度后，分支从 4 增至 8，至少新增 4 条规则、1 个视图并改 2 处 /10000 缩放。**
   - 证据：docs/research/composition-bench/cases/add-mul/system.chalk：57 行，6 RULE（第 28–56 行为 2 条 Has 辅助 + 4 条分支）、2 VIEW；`node docs/research/composition-bench/run.js` 实测 `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`，add-mul 期望 [1,360],[2,300],[3,120],[4,100]；`node -e` 9 行脚本实测输出 1 360 / 2 300 / 3 120 / 4 100；README 逐例标注第 128 行写明「每增加一个有/无条件就增多分支」；本机 `lua/luajit` 不可用、dotnet 编译会写盘（本轮禁止），故 C#/Lua 侧为推演。
   - 类型：推断；严重度：高
2. **最需要解释的赋值型派生值无法用 analyze.prove 证明：对 add-mul 的 EffectiveAtk(1,360) 实测返回 E_EVAL_TYPE，且 file/line 为 null。「可解释/可验证」在这个旗舰组合案例上不可用，调试只能靠查询输出反推。**
   - 证据：本机复核命令：`node -e` 以 allowWrite:false 打开 add-mul 工作区后调用 analyze.prove {relation:'EffectiveAtk', tuple:[1,360]}，返回 {"ok":false,"code":"E_EVAL_TYPE","message":"赋值不得覆盖已绑定变量: atk","file":null,"line":null,...}；add-mul 的 4 条分支规则全部用 `atk = ...` 赋值；同一事实见 PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md §2.7 与 issues/OPEN/ADV-0013。
   - 类型：事实主张；严重度：高
3. **与 Unity/C#/Lua 的集成不是已有能力，只有 Node 进程边界：运行时为零依赖 CommonJS；CLI 每条命令独立装载工作区；MCP 是自定义 2026-07-28 stdio 协议，常见第三方客户端无法握手；仓库无任何 .cs/.lua 绑定。现有引擎要调用 CHALK，只能自建 Node 侧车子进程或移植约 1.03 万行解释器，且无任何集成成本估算。**
   - 证据：README.md 第 28 行（Node 22、零依赖、CommonJS）与第 76 行（src 20 文件约 1.03 万行）；src/host/api.js 为 require 模块；`node src/cli.js --help` 显示每个子命令都要 --system/--content 后退出；docs/MCP-INTEGRATION.md 第 82 行「这些客户端当前无法直接握手」；`glob **/*.cs` 与 `glob **/*.lua` 均返回 0 个文件；docs/CHALK-0.2-PLAN.md 第 85 行 WP2 六方案不含任何传统脚本/引擎脚本基线。
   - 类型：事实主张；严重度：高
4. **迁移成本既无对照组也无通道：仓库里的「迁移」只是存档 schema 的 6 种声明式 op、不支持自定义代码迁移，更不存在 Lua/C# 规则导入器。WP2 的 6 个对照对象全是其他规则/声明式系统，恰好漏掉反对者要对比的传统脚本；T-01 的传统工具对照明确写「计划，尚未执行」，T-02 仍是 PENDING。**
   - 证据：docs/spec/CHALK-SPEC-v0.1.md SAVE-10（第 250 行）与 LIM-08（第 721 行）：仅 renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue，无自定义代码迁移；migrations/chalk-migrations.json 为 0 字节；docs/CHALK-0.2-PLAN.md 第 85 行对照清单为 Dota 2 Modifier/Drools/VGDL/Ludii/boardgame.io/Machinations；docs/research/ 下不存在 14-EXTERNAL-COMPARISON.md 与 15-EFFECTIVE-VALUE-EXPLAINABILITY.md（按 ^(14|15)- 枚举为空）；tasks/T-01_RPG_ATTRIBUTES_EQUIPMENT.md 第 48–57 行；tasks/T-02_SKILLS_STATUS.md 第 13 行 PENDING。
   - 类型：事实主张；严重度：高
5. **需要事件/时间调度或任意算法兜底的规则会退回宿主代码：0.1 明确没有内置 PHASE/事件/时间触发，迁移遇到复杂转换时文档要求「在应用层做完再导回」。T-02 的冷却、持续、触发、结束效果没有独立可复跑基准，最可能的结果是 C#/Lua 与 CHALK 双轨维护，直接削弱公理 E（同一份规则制品）。**
   - 证据：docs/spec/CHALK-SPEC-v0.1.md 第 52 行 E-04 与第 163 行 OP-14（无内置 PHASE/事件/时间触发）；docs/CHALK-BOOK.md 第 2692 行 LIM-08「复杂转换用多次声明的 op 组合，或在应用层做完再导回」；docs/CHALK-0.2-PLAN.md §5 不做清单（未经验证的 PHASE/事件/定时器）；T-02 第 13/38 行（PENDING，计划优先 Lua 或 TypeScript 对照）。
   - 类型：推断；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**A1：** 我的 9 行 Node 脚本只是查表求和，没有静态类型、约束、事务、存档/重放、三端一致性和可检查性；CHALK 的 57 行买的是「规则可校验、可重放、可被设计师/AI 当作制品」，这恰是公理 D/E 的价值，不能只用行数抹掉。同时 0.2 还在 G1 证据阶段，此时要求它拿出迁移收益，等于用尚未交付的版本否定立项；Node 侧车在工具链里也常见，未必不可接受。若 L1/L2 落地后 prove/explain 可用，或同题对照显示变更成本更低，我可能把结论从 D 上调到 C。

**主持人：** 什么证据会改变你的判断？

**A1：** 在至少两个真实任务（T-01 装备/技能百分比/状态覆盖；T-02 冷却/触发/结束效果）上、同输入同验收同开发者水平：①首次实现与两次需求变更（新增第三种修饰、叠加上限/刷新）的改动点数与耗时，CHALK 不高于 Lua/C#；②analyze.prove 能对 EffectiveAtk 类赋值规则给出可读贡献分解且错误定位到 file/line；③给出 C#/Unity 或 Lua 宿主的集成样例与每次规则求值开销，且不要求团队维护第二套规则。三项同时成立，我把 D 改为至少 C 并承认局部优势。

**主持人：** 你希望项目下一步做什么？

**A1：** 下一轮由 V1/V2 按 T-01 §5 建一个可复跑实验：用同一份装备/状态数据，对比 Lua 版与 CHALK 版在「新增第三种修饰」和「叠加上限」两次变更上的改动点数、调试定位与 prove 结果，原始命令与输出入库；我依据该实验维持或撤回 D。

---

## A2 · 程序语言研究者 · 反对者 · C / high

> **角色定位**：A2「程序语言研究者」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A2：** L1 还不构成可判定的组合语义：字段与权威术语/§5 相互矛盾，跨 policy、tier、tie、stacking 在边界上无唯一结果；它可作为 WP2/WP3 的研究输入，但不能直接进入 G3 或被当成语言保证。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**high**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A2：** 以下是我最想让项目方看到的 5 条发现：

1. **L1 的『稳健』字段与 §5 语义冲突，且引用不存在的字段：`policy` 枚举（union/add/mul/max/min/override/forbid/mutex）不等于 CHARTER §6 的 CombinePolicy（Add/Mul/Max/Min/Override/Mutex/Conditional/Stacking/Lifecycle）；§1.1 使用枚举外的 `none`，§5.1 使用 §1 没有的 `priority`/`rank`，§5.3 使用 §1 没有的 `Lifecycle{attach,detach,expire}`。另外 `policy=mutex` 放在单条规则上缺少第二个操作数，与 §2 的 `excludes` 边关系未定义。按现表 WP7 的『12 例逐例标注』无法完成。备选：先出枚举/字段对齐决策（改 L1 或修订 CHARTER §6）、补 kind×policy 合法性矩阵，并明确 mutex 只走 excludes 边或给出操作数定义。**
   - 证据：docs/research/16-RULE-DATA-MODEL.md:36,39-40,49,108-112,123,173；docs/CHARTER.md:55,89；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md:143（D2/D6/D7/D8 无批准记录）。只读 grep：对 `tie_break`、`stacking`、`tier`（词边界）等字段在 `src/` 与 `docs/spec/CHALK-SPEC-v0.1.md` 均为 0 命中；`git rev-parse --short HEAD` → `1af3a40`。
   - 类型：事实主张；严重度：严重
2. **`tier` 的『静态可判定无环』不成立：§1 将其定义为每条规则的 `Int`，§5.5 却要求装载期拓扑检查并报 `E_TIER_CYCLE`。每条规则给定整数后偏序天然无环，该错误码按现 schema 永不触发；若 tier 实际是规则间关系，则类型应为关系/边而非 `Int`。跨 tier 算子也未定义：base=100、tier1 加 50、tier2 加 30，『低 tier 先合成、高 tier 覆盖/再合成』可同时读成 180 与 130（推演，L1 无实现）。可证伪实验 EXP-L1-02（推演，未执行）：若存在 L1-合法输入触发 E_TIER_CYCLE，我的『空转』判断被证伪；否则须把 tier 限定为 override 专用并给出跨 tier 合成表。**
   - 证据：docs/research/16-RULE-DATA-MODEL.md:37,131,166；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md:143 记 D8 等无批准记录；只读 grep 0 命中表明当前无实现/测试可复跑该检查。
   - 类型：推断；严重度：高
3. **同一 Subject 命中不同 `policy` 的规则时没有合成函数，WP1 的 add-mul 即最小反例（推演，L1 无实现）：base=100、规则 A `policy=add` 加 50、规则 B `policy=mul` 乘 2、同 tier，结果可在 300（先加后乘）与 250（先乘后加）之间摆动；§1 的 policy 是逐规则字段，§5 只定义同一 policy 的代数。`add-mul` README 已承认『先加后乘是模型里写死的约定，不是语言给出的组合顺序』。可证伪实验 EXP-L1-01（推演，未执行）：项目若给出跨 policy 合并函数（或规定同一 Subject 只能有一个 policy 并在装载期报 `E_POLICY_CONFLICT`），且两种书写次序复跑同一结果，本反例被证伪。备选：Subject 级 policy 唯一 + 冲突错误码，或一份可测试的 policy 合成优先级表。**
   - 证据：docs/research/composition-bench/README.md:128；docs/research/composition-bench/cases/add-mul/system.chalk:35；docs/research/16-RULE-DATA-MODEL.md:36,104。只读核验（Node v22.14.0；未跑 run.js:55 硬编码 allowWrite:true）：以 `createHost({allowWrite:false})` 经 `workspace.open`/`query.run` 复跑，add-mul → `[[1,360],[2,300],[3,120],[4,100]]`；该值来自手写 `(base+flat)*factor/10000`，不是 L1 的合成语义。
   - 类型：推断；严重度：高
4. **`override` 并列的静态/运行期划分没有判定域与算法，字段也不闭合：§5.1 以『同优先级』为前提但 §1 无 `priority`；`explicit_rank` 要求 `rank` 唯一但 §1 无 `rank`；`deterministic_id` 依赖的 id 唯一性/作用域未定。活动实例可由内容、操作与存档产生（D4 未决），因此『装载期可判定的并列』集合未定义；文本只处理『不同值』并列，同值并列的 `winners[]` 仍不唯一（推演，L1 无实现）。`E_OVERRIDE_TIE` 不在 104 码注册表/测试中。备选：取消装载期承诺、统一在求值期报错并入 `Result.blocked`；或明确静态域仅含 EDB/常量并定义其余运行期行为。**
   - 证据：docs/research/16-RULE-DATA-MODEL.md:108-112,158-162；docs/ERROR-CODES.md 无 `E_OVERRIDE_TIE`；docs/spec/CHALK-SPEC-v0.1.md:72,282（SCO-05 封闭 104 码、ERR-01 双向校验）；`grep E_OVERRIDE_TIE tests/` 0 命中。只读核验：override-tie → `[[1,300],[1,500],[2,900],[3,100]]`（allowWrite:false），证明 0.1 实际静默多解；L1 仍须决定静态/运行期归属。
   - 类型：推断；严重度：高
5. **`stacking`/`ttl`/`Instance` 的可判定条件缺失，重放确定性不可证：§5.2 列出 `ADD_STACK/REFRESH/IGNORE`，§1 只有 `stacking: none|cap(n)|stack`，没有 `refresh` 字段；对 cap(3) 的第 4 次施加，可能是 130（封顶）、130 并刷新时长、或报错，文本不能选一（推演）。`stacking=none` 称重复施加视为刷新，但刷新所需的 `ttl`（仅 ScopeSpec）与 `window` 关系未定义。§5.3 的 `Lifecycle{attach,detach,expire}` 不在 §1；`Instance` 无 id/唯一性，重复 attach 是新实例、叠层还是刷新未定义；D4 未决使 stack/lifecycle 是否进存档未定。备选：补 `refresh`/`Lifecycle` 字段、定义 Instance 稳定键与唯一约束、绑定 window/ttl、并把 Instance 纳入 SAVE 或明确降级语义。**
   - 证据：docs/research/16-RULE-DATA-MODEL.md:39-40,91-94,116-123,162。只读运行 stacking → `[[1,140],[2,200]]`（4 层无 cap，每层加 10；allowWrite:false）；`grep` 在 `src/` 对相关字段 0 命中，`tests/` 未见对应错误码，说明没有静态/运行期检查可复跑。
   - 类型：推断；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**A2：** 最强反方：这五条只证明『L1 不能当规范』，不能证明项目应判得比 C 更差；C 的缺证原因是真实用户/市场证据尚未取得，属于门禁阶段事实。L1 明示 DRAFT、把 D1–D8 列为待决，WP1 也如实把覆盖并列标为 unsupported；项目恰恰是在按『先证据后语法』做对的事。以草稿的未定义性要求 G3 前闭合，等于把 WP3 的职责提前成 WP7 的验收，可能拖慢唯一主线。更公平的读法是：这些缺口只禁止把 L1 当作『语言保证』，不妨碍它继续作为 WP2/WP3 的研究输入；我应保留『L1 需要语义判定表』，而不是『L1 不可用』。

**主持人：** 什么证据会改变你的判断？

**A2：** 要撤销我对 L1 的阻断判断：下一版须（a）用有记录的决策对齐 CHARTER §6 与 `policy` 枚举并补齐/删除字段；（b）给出跨 policy 与跨 tier 的唯一合成或明确报错，附同题复跑断言；（c）给出 tie 的静态判定域与 Instance 持久化（D4）结论；（d）WP1 12/12 案例可逐例标注。要改变项目分类 C→B，必须有真实目标用户完成任务的记录；C→D 需要 WP2 证明传统方案在同一任务上全面占优。L1 修好本身不足以把 C 变为 B。

**主持人：** 你希望项目下一步做什么？

**A2：** 下一轮由项目方书面裁决 EXP-L1-01 并落一条可复跑断言：在 `docs/research/composition-bench/` 增加同 Subject 同 tier 的 add(+50) 与 mul(×2) 最小例，明确唯一结果或明确错误码，写入 runner 断言；该条关闭前 G3 不启动，避免把未定义语义带进规范。

---

## A3 · 企业软件工程师 · 反对者 · C / medium

> **角色定位**：A3「企业软件工程师」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A3：** 0.1 工程基线可信，但规则资产的版本/存档/审计闭环未成立：规则一升版旧档即不可迁；0.2 在解决存档契约前不应把组合语义推入语言层。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A3：** 以下是我最想让项目方看到的 5 条发现：

1. **版本升级与旧存档是死结：规范要求改规则/静态表必须提升 systemVersion，但 save.migrate 只迁 schemaVersion、终点仍按当前 systemVersion 校验；升版则旧档（连 noop 迁移）被拒，不升版则旧档照常加载、新规则可能静默套在旧档上。**
   - 证据：只读实测（node -e，全程内存、未写盘；examples/buy-item）：生成 systemVersion=1.0、schemaVersion=1 的合法存档；换用 systemVersion=2.0 的同一模型后，validateSave 与 schemaVersion 1→2 的 noop 迁移链均返回 E_SAVE_CONTRACT『存档 systemVersion=1.0 与当前系统 2.0 不兼容』。代码：[save.js:222-225](<../../../../src/persist/save.js#L222-L225>) 硬校验 systemVersion；[migrate.js:310](<../../../../src/persist/migrate.js#L310>) 仅改 schemaVersion、[migrate.js:324](<../../../../src/persist/migrate.js#L324>) 以当前模型终检；[api.js:1670-1672](<../../../../src/host/api.js#L1670-L1672>) 的 Host 调用也不带 systemVersion 覆盖。规范：[CHALK-SPEC-v0.1.md:254-258](<../../../../docs/spec/CHALK-SPEC-v0.1.md#L254-L258>) 要求规则/静态表变更必须提升 systemVersion，且存档只记身份字段（modelDigest 列 0.2 backlog）；[CHALK-R4-SUBSET.md:117](<../../../../docs/spec/CHALK-R4-SUBSET.md#L117>) 明确迁移保持 systemVersion 不变。systemVersion 还是调用方在 workspace.open 手动传入的标签（[HOST-API-V1.md:77](<../../../../docs/HOST-API-V1.md#L77>)，无内容摘要绑定），忘升版即落入静默路径。可证伪点：若只提升 systemVersion、不改表结构，经任一现有迁移或选项能加载旧档，本断言即被推翻。
   - 类型：事实主张；严重度：严重
2. **存档的语言版本被写死为 0.9-r1，与产品/规范版本 0.1 脱节；languageVersion 不相等即 E_SAVE_FORMAT 硬拒，迁移链无权改写它，所以语言语义一升版，0.1 存档就没有迁移入口。**
   - 证据：只读实测（node -e）：把合法存档的 languageVersion 改为 0.10-r2 并重算 checksum，validateSave 返回 E_SAVE_FORMAT『不支持的 languageVersion: 0.10-r2』。代码：[save.js:9](<../../../../src/persist/save.js#L9>) 常量 LANGUAGE_VERSION='0.9-r1'，[save.js:192](<../../../../src/persist/save.js#L192>) 严格相等校验；[CHALK-R4-SUBSET.md:117](<../../../../docs/spec/CHALK-R4-SUBSET.md#L117>) 规定迁移保持 languageVersion 不变；[VERSIONING.md:10-15](<../../../../docs/VERSIONING.md#L10-L15>) 产品/规范版本为 0.1，且把回档字段语言版本明确区别于产品版本。结论：0.2 若改变语义，只能继续沿用 0.9-r1（存档版本名不副实）或让全部 0.1 旧档在格式校验阶段失败。
   - 类型：事实主张；严重度：高
3. **审计到不了规则变更与存档影响面：存档不记录规则库标识/摘要，analyze.impact 只沿模型依赖图返回规则/视图/约束/操作/命令、不返回存档；产品唯一的审计日志只在 MCP 写模式产生，approvalId 由调用方自填，无签名或哈希链，也答不了『谁批准了这次规则变更』。**
   - 证据：存档只记 systemVersion/contentPack/languageVersion/schemaVersion，不携带规则正文/静态表/内容摘要，modelDigest 列入 0.2 backlog（[CHALK-SPEC-v0.1.md:241](<../../../../docs/spec/CHALK-SPEC-v0.1.md#L241>)、[:256](<../../../../docs/spec/CHALK-SPEC-v0.1.md#L256>)）；analyze.impact 的返回字段仅 directlyAffected/transitivelyAffected/affectedRules/affectedViews/affectedOperations/affectedCommands，R4 只追加 upstream/affectedConstraints/queries（[HOST-API-V1.md:121-129](<../../../../docs/HOST-API-V1.md#L121-L129>)），模型依赖图里没有存档文件；审计日志为工作区根内 JSONL、仅 MCP 写模式产生（[CHALK-R4-SUBSET.md:271-275](<../../../../docs/spec/CHALK-R4-SUBSET.md#L271-L275>)），approvalId 是调用方传入并在成功时回显的不透明串（[CHALK-R4-SUBSET.md:171](<../../../../docs/spec/CHALK-R4-SUBSET.md#L171>)），checksum 为 FNV-1a 非签名（SPEC:256）。代码核实：`git grep -l -i audit -- src` 只命中 src/mcp/server.js。
   - 类型：事实主张；严重度：高
4. **多人协作与五年维护责任没有可核验的承接结构：仓库全部提交只有单一作者身份，无 CODEOWNERS/CONTRIBUTING/CI，规则模型的 version/provenance 也没有作者、评审、回滚引用；五年后由谁维护解释器与工具链仍无答案。**
   - 证据：只读命令：`git rev-list --count HEAD` → 28；`git log --format='%an <%ae>' | Group-Object` → 28 次全部为 CHALK Dev <chalk@local>；`Test-Path .github` → False，且无 .gitlab-ci.yml；Git 跟踪清单中没有根 package.json、CODEOWNERS、CONTRIBUTING、CHANGELOG、SECURITY、LICENSE（仅 docs/VERSIONING.md 等无关命中）；.codeartsdoer 只是代码索引/配置，不含 pipeline；`git grep -n 维护者\|长期维护\|交接 -- docs README.md ':!docs/archive'` 只命中评估提示词，项目自身没有维护责任说明。规则模型 [16-RULE-DATA-MODEL.md:26-43](<../../../../docs/research/16-RULE-DATA-MODEL.md#L26-L43>) 的 Identity.version 只是 Int，Provenance 仅 source/expandChain，无 author/reviewer/rollback。本轮受只读约束未复跑会写临时目录的 run-all，仅采信 CURRENT_STATE 的 19/19 记录，这也说明回归只能在单机手工复跑。
   - 类型：推断；严重度：高
5. **决定存档兼容的 0.2 版本契约缺少权威落点：CHARTER/ADR-0022 把 Rulebase 定义为存档、迁移、重放的唯一单位，但 Host API 与实现里没有 Rulebase；D4（Instance 是否落 SAVE TABLE）仍待评，D2/D6/D7/D8 标『已定』却无批准记录，16 号稿唯一指向版本规则的 ADR-0018 §14.1 并不存在。**
   - 证据：`git grep -n Rulebase -- src docs/HOST-API-V1.md` 无命中；CHARTER §4 规定 Rulebase 为装载、执行、存档、迁移、重放的唯一单位（[CHARTER.md:59](<../../../../docs/CHARTER.md#L59>)）；[16-RULE-DATA-MODEL.md:27](<../../../../docs/research/16-RULE-DATA-MODEL.md#L27>) 写『规则版本（systemVersion 变更须升级，见 ADR-0018 §14.1）』，但 [0018-R4-mcp-controlled-write.md](<../../../../docs/adr/0018-R4-mcp-controlled-write.md>) 实为 MCP 受控写决策、仅 6 个二级节，无 §14.1，该契约实际在 [CHALK-SPEC-v0.1.md:254](<../../../../docs/spec/CHALK-SPEC-v0.1.md#L254>) §14.1；D4 待评（16 号 L162），D2/D6/D7/D8 标已定（L160、L164-L166）；ADR-0021/0022 状态行均为 Proposed，[CURRENT_STATE.md:142-143](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L142-L143>) 也记录其未获确认且上述『已定』无批准记录。
   - 类型：事实主张；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**A3：** 最强反方论点：这些都是被公开披露、且有意后置的边界，不是冒充已完成的能力。0.1 明确是开发基线、ADR-0021/0022 仍是 Proposed，门禁在 G3/G5 之前冻结语言层；规范 §14.1 已选择 fail-closed，并明说 modelDigest 留到 0.2；项目也明确不把审批流/工单/CI 当语言卖点。企业完全可以继续用 git 分支、代码评审和 CI 管规则文件，只在大版本边界保留旧服务器承载旧档——在大版本边界不兼容存档是行业常态。按这个口径，『升版即旧档不可迁』是升级策略而不是隐藏缺陷；把它当成当前阶段必须解决的事，可能高估了 0.1 应承担的义务，C 的结论也许已经足够保守。

**主持人：** 什么证据会改变你的判断？

**A3：** 若 16 号草案把 D4 与『跨 systemVersion/languageVersion 存档策略』写成 Accepted 决策，并给出 v1→v2（规则变更、schema 变更、语言版本变更）可复跑的 load/migrate/replay 矩阵，同时 Rulebase 制品带 owner/reviewer/回滚记录、仓库有可执行 CI 和至少一名非作者评审记录，我会降为条件性反对（B）。最低可接受保障（缺一即反对进入 G5）：（1）D9 存档兼容策略 Accepted，且用 WP1 的 removal-recalc/mutex 案例给出 v1→v2 三结果实测；（2）Rulebase 落入存档标识（或明确的摘要）并能按 owner/reviewer 追溯；（3）CI 自动重跑 0.1 回归与兼容矩阵，不再依赖单机手工复跑。

**主持人：** 你希望项目下一步做什么？

**A3：** 下一步只做一个动作：在 G3 前用 WP1 的 removal-recalc 存档补做并固化 v1→v2 的只读兼容实验（load / migrate / replay 三结果，含 systemVersion 与 languageVersion 两种升法），把 D4 与跨版本存档策略合成一张 D9 决策卡（附本轮 E_SAVE_CONTRACT/E_SAVE_FORMAT 实测）交项目负责人拍板；D9 未 Accepted 前，冻结所有涉及 Instance 落盘（D4）与语言版本升级的 L3 提案。

---

## A4 · 独立游戏开发者 · 反对者 · D / medium

> **角色定位**：A4「独立游戏开发者」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A4：** 在 2026-12 的个人/小团队 Unity/Godot 项目里，CHALK 省不下规则代码：它要随游戏带 Node 运行时，而最可能省钱的组合语义还只能手工编排。当前场景传统引擎代码更便宜，我按 D 拒绝，等一次 120 分钟限时实测再改判。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A4：** 以下是我最想让项目方看到的 5 条发现：

1. **仓库没有可交付进游戏引擎的接入路径：解释器仅有 Node 实现，无编译/IR/代码导出，CLI 无 compile/export/init；仓库没有 Unity/Godot/RPG Maker 绑定或可被引擎工程引用的包；文档里唯一的嵌入指引是「Host API（Node 侧 createHost）」。**
   - 证据：[README.md:16](<../../../../README.md#L16>)（解释器直解、无编译阶段/无 IR/执行产物）；`node src/cli.js --help` 只列 validate/objects/table/query/run/save/load/replay/explain/impact/prove/source，无 compile/export/init；[CHALK-BOOK.md:2205](<../../../../docs/CHALK-BOOK.md#L2205>)「嵌入自己的游戏/服务 | Host API（Node 侧 createHost）」；`Get-ChildItem src,workbench,scripts,examples -Recurse -File -Include *.cs,*.gd,*.unity,*.tscn,*.cpp,*.py` 无输出；根目录 `Get-ChildItem -Force -File` 无 package.json；docs 搜索 `Unity|Godot|RPG Maker` 无接入说明命中。
   - 类型：事实主张；严重度：严重
2. **采用 CHALK 唯一可能省钱的组合语义，在 0.1 仍要自己手写：基准 12/12 全部靠表+视图+规则+约束+操作编排，没有一例是原生修饰/组合；覆盖并列会静默给两个有效值，叠层没有上限/刷新，百分比分母靠 /10000 约定。**
   - 证据：[composition-bench/README.md:133](<../../../../docs/research/composition-bench/README.md#L133>)「12 个案例全部依赖表/视图/规则/约束/操作的手工编排；没有一例是 0.1 的原生修饰/组合能力」、[composition-bench/README.md:51](<../../../../docs/research/composition-bench/README.md#L51>) override-tie 两解 `[300,500]`、[composition-bench/README.md:110](<../../../../docs/research/composition-bench/README.md#L110>) 4 层无上限、[composition-bench/README.md:134](<../../../../docs/research/composition-bench/README.md#L134>) `/10000`；我实跑 `node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`（PASS 也把已知缺陷写成预期，见 [composition-bench/README.md:138](<../../../../docs/research/composition-bench/README.md#L138>)）。
   - 类型：事实主张；严重度：高
3. **我的反对线可证伪，但项目至今没有交过这份记录：在真实 Godot/Unity 工程里用 120 分钟完成 add-mul + 3 层上限 + 并列覆盖；若 ≤120 分钟完成、且把上限 3→5 的重测快于引擎代码对照，我就撤回 D。现有实测只覆盖最小规则，不足以代表这条线。**
   - 证据：[A4_INDIE_DEVELOPER.md:14](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/agents/opponents/A4_INDIE_DEVELOPER.md#L14>) 的改判条件正是两小时内独立完成代表任务；[OPERATING_WORKFLOW.md:22-23](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/OPERATING_WORKFLOW.md#L22-L23>) G7/G8 未开始；[CURRENT_STATE.md:145](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L145>) 无真实目标用户证据；我实际做的内存探针只覆盖最小伤害规则（23 行、2 表、3 条 RULE；直接 `loadModel`+`Runtime`，非 CLI/Host 完整入口）→ `system lines=23 elapsedMs=10.3 ok=true rows=[[1,1,1,14],[1,2,1,15],[2,1,1,12],[2,2,1,13]]`；官方战斗示例 [examples/battle/system.chalk](<../../../../examples/battle/system.chalk>) 为 176 行、7 条 RULE。本轮只读限制下无法建 Godot/Unity 工程，120 分钟实验未执行，对耗时的判断为推演。
   - 类型：推断；严重度：高
4. **当前门禁与计划给不出可依赖的组合语义时间表：G1 未通过、G2–G4 未开始、WP2/WP4 无产物、ADR-0021/0022 仍为 Proposed、0.2 明确把语言层（L3 语法）排除在外，且这些工作包没有日期。**
   - 证据：[OPERATING_WORKFLOW.md:16-20](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/OPERATING_WORKFLOW.md#L16-L20>)（G1 未通过、G2/G3/G4 未开始、G5 冻结）；[CHALK-0.2-PLAN.md:73](<../../../../docs/CHALK-0.2-PLAN.md#L73>)（L3 语言层不在 0.2）；[CURRENT_STATE.md:134-135](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L134-L135>)（WP2/WP4 文件不存在）；[CURRENT_STATE.md:142](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L142>)（ADR 仍 Proposed）；[16-RULE-DATA-MODEL.md:157-163](<../../../../docs/research/16-RULE-DATA-MODEL.md#L157-L163>)（D1/D3/D4/D5 未决）。
   - 类型：事实主张；严重度：高
5. **调试与解释链在最需要它的赋值型规则上断了：查具体派生值（如伤害 15）时证明内核报 `E_EVAL_TYPE 赋值不得覆盖已绑定变量`，所以「这个有效值怎么来的」拿不到证明；而优先级写错时反而静默多解。**
   - 证据：我以内存最小战斗模型直接调用 [src/interp/prove.js](<../../../../src/interp/prove.js>) 的 `proveTuple`（与 Host 的 `analyze.prove` 同内核）探针 `Damage(1,2,1,15)` → 抛出 code=`E_EVAL_TYPE`，phase=`query`，message=`赋值不得覆盖已绑定变量: dmg`；与 [CURRENT_STATE.md:116-126](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L116-L126>) 记录的 `analyze.prove` 失败一致，[CURRENT_STATE.md:135](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L135>) 显示 WP4 无产物；并列静默多解见 [composition-bench/README.md:51](<../../../../docs/research/composition-bench/README.md#L51>)。
   - 类型：事实主张；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**A4：** 最硬的反方不是文档多，而是我刚才那条 23 行、10.3ms 的探针和 `inline.chalk:5:5` 这类精确诊断：CHALK 对单条规则的启动成本确实低，19/19 回归、确定性存档/重放、`explain/impact` 也是实打实的资产。若这个团队做的是规则密集的 DRPG、只发 PC、且本来就接受随包一个 Node 进程，那么 0.1 的手工模式可以先封装成模板/模块，等 0.2 组合语义落地再切换；传统引擎代码同样要自己写一遍修饰逻辑与来源追踪。我的 D 主要押在「随游戏带 Node + 跨语言调试」这项成本上，而这一项我没有亲自计时，这是本结论最大的软点。

**主持人：** 什么证据会改变你的判断？

**A4：** 不等 0.2 全部完成，只要一条可复跑记录：真实 Unity/Godot 工程随包接入 CHALK（或给出可发布的官方路径）；120 分钟内完成 add-mul + cap(3) + 并列覆盖；把 cap 3→5 的重测耗时低于同任务引擎代码；并列覆盖报错而非给两解。四项同时成立，我从 D 改判 B（特定场景有价值）；若只到「能装载/能查询」或需要重写规则，维持 D。

**主持人：** 你希望项目下一步做什么？

**A4：** 做一次 120 分钟限时实验（独立目录，不改仓库）：在 Godot 4 空工程接入 CHALK，写 add-mul + 叠层 cap(3) + 覆盖并列战斗规则，记录总耗时、接入胶水代码行数、失败/放弃点与 cap 3→5 的重测耗时；以「≤120 分钟完成且改规则快于 GDScript 对照」为通过判据，失败即维持 D。

---

## A5 · 技术负责人 · 反对者 · D / medium

> **角色定位**：A5「技术负责人」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A5：** 在“接手与退出”证据出现前，不应把 0.2 的组合语义升为语言层：12/12 组合案例仍靠手写模式，19/19 绿门禁不含 WP1 也盖不住 analyze.prove 的赋值型失败，维护主体只有单一仓库身份。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A5：** 以下是我最想让项目方看到的 5 条发现：

1. **长期维护主体不可验证：仓库全部提交只有一个身份、两天历史，且无 CI、无所有权/支持文档；任何接手者都没有维护历史可依，bus factor 证据为 1。**
   - 证据：命令 `git -C <repo> shortlog -sne --all` 输出 `28 CHALK Dev <chalk@local>`；`git log --format=%ad --date=short | Sort-Object -Unique` 只有 2026-12-27 与 2026-12-28；`.github` 不存在，`CODEOWNERS.md`/`CONTRIBUTING.md`/`SUPPORT.md`/`package.json` 均 Test-Path=False；`scripts/run-all.js` 常驻 14 个套件、`--with-verify` 追加 5 个共 19 个，只能人工在本机执行；`git ls-files` 计 docs 148 个文件、门禁 `DOC-LINKS checked=216`；CURRENT_STATE §4.5 亦记“无 CI 配置、历史只在 Windows 10 实测”。
   - 类型：事实主张；严重度：高
2. **0.2 组合语义的维护面不止“多几个字段”：D4 尚未决定 Instance 是否写入 SAVE TABLE，而现有迁移清单为空；一旦落地，存档格式、replay、Host API、MCP、Workbench 与一致性检查都要同步承担，退出成本无法估算。**
   - 证据：`docs/research/16-RULE-DATA-MODEL.md` §4 写明 Instance 是否持久化见 D4，§8 D4 为“待评存档/replay 确定性”；`migrations/chalk-migrations.json` 实际内容为 {"format":"chalk-migrations","version":1,"migrations":[]}（0 条迁移）；`src/persist/migrate.js` 14,288 字节、`save.js`/`replay.js` 各约 15KB；README 记 Host API 21 方法、`tests/consistency/run.js` 三端一致 18/18、MCP 33/33、Workbench E2E 37/37。以上为对“维护面会扩张”的推断，尚无真实跨版本迁移运行数据。
   - 类型：推断；严重度：高
3. **“模式库+文档”至少已覆盖全部 10 个计划类别：12 个基准合计约 486 行 system.chalk，全部靠表/视图/规则/约束/操作手工编排，没有一例是 0.1 原生修饰/组合语义；因此新增语言语义的增量价值尚未被证明。**
   - 证据：只读聚合（`Get-ChildItem docs/research/composition-bench/cases -Directory` 后对每个 `system.chalk` 计数）：12 例、总 486 行（含注释与空行），RULE 0–6 条、VIEW 0–2 条；`docs/research/composition-bench/README.md` §关键限制 1 明言“12 个案例全部依赖表/视图/规则/约束/操作的手工编排”，且 1 例 unsupported（override-tie）、1 例 partial（removal-recalc）。文档只有 `docs/CHARTER.md` §8 的“不做”清单与 `docs/spec/CHALK-SPEC-v0.1.md` LIM-01…LIM-12 的技术限制，没有“何种项目不应采用 CHALK / 如何退出”的采纳规则，也没有弃用与支持周期政策（SUPPORT.md 不存在）。
   - 类型：推断；严重度：高
4. **“19/19 全绿”不能保护 0.2：WP1 runner 未并入 run-all，且 analyze.prove 对赋值型规则的基础失败不在任何回归用例中；我预测未参与作者在 8 小时内无法仅凭仓库文档修好它并保持门禁全绿。**
   - 证据：`scripts/run-all.js` SUITES 只有 14 个、WP1 不在其中（README §边界/§后续亦写“不并入 run-all、仍待决定”）；我的只读探针（`node -e` 加载 `src/host/api.js`，`createHost({rootDir:'docs/research/composition-bench/cases/add',allowWrite:false})`，不执行命令/不保存）调用 `analyze.prove` 证明 EffectiveAtk，对 [1,150] 与 [2,100] 两次都返回 `ok:false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk`；`tests/r4/run.js` 第 66 行的证明夹具是 `RULE High(id,n){Score(id,n), n>=10}`（比较型），未覆盖赋值型。证伪实验（本轮未执行，属推演）：让未接触仓库的开发者只读 README/SPEC/ADR，在 8 小时内复现并修复该失败、跑通 19 套件及 WP1 12/12；成功则我的维护成本判断被高估，失败则冻结语言扩展。
   - 类型：事实主张；严重度：高
5. **决策权威有债：ADR-0021/0022 仍是 Proposed，但 16 号 DRAFT 已把 D2/D6/D7/D8 标为“已定”且无批准记录，D4 又直接决定存档与重放；维护者无法分清哪些是约束、哪些只是提案。**
   - 证据：`docs/adr/0021-rule-artifact-vs-execution-ir.md` 第 3 行与 `docs/adr/0022-page-rulebase-structure.md` 第 3 行均为 `状态：Proposed（待项目方确认）`；`docs/research/16-RULE-DATA-MODEL.md` 第 3 行仍写 DRAFT，第 160–166 行 D2/D6/D7/D8 标 `已定（2026-12-28）`、D1/D3/D4/D5 仍待评；CURRENT_STATE §4.2 也记“当前仓库没有对应的批准记录可供核对”；CHALK-0.2-PLAN 要求 WP3 决策必须是 Accepted 或明确 Rejected。
   - 类型：事实主张；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**A5：** 最强反方：我在用“没有记录”代替“成本测量”。28 个同身份提交且集中在两天，更像单人研究原型而非真实团队交付，不能据此推断长期维护必然失败；0.1 是零第三方依赖、411KB 源码、单一 run-all、19 套件可复跑的薄实现，维护成本可能低于我的判断。12 个基准合计 486 行是 fixture 而非生产规则集，“模式库已够”也可能低估了每个项目重复实现 /10000 缩放、空集兜底与并列自检的长期成本；统一语义一份实现可能比 N 份 SQL 模式更便宜。并且 12 例中仍有 unsupported/partial，恰好说明模式库把语义缺口转嫁给了建模者。若这些成立，我的 D 应降为 C，窄场景甚至 B。

**主持人：** 什么证据会改变你的判断？

**A5：** 1）8 小时无原作者接手实验通过（或两名独立维护者能在同样时间内修复证明缺陷并保持门禁全绿）；2）出现跨 Windows/Linux 的 CI，19 套件与 WP1 12 例、证明链覆盖纳入同一门禁；3）ADR-0021/0022 获 Accepted 且 D1/D3/D4/D5 有可追溯记录；4）给出“何时不使用 CHALK”的采纳边界、退出/迁移方案与弃用政策；5）有真实用户与维护成本（变更耗时、缺陷修复时间）数据。满足 1–3 我从 D 改为 C，出现 5 再评估 B；仅以“以后会重构/社区会维护”不作数。

**主持人：** 你希望项目下一步做什么？

**A5：** 立一项 EXP 并作为 G1 前置门禁执行：指定未参与作者、只提供仓库文档，8 小时内复现并修复 analyze.prove 赋值型失败、跑通 19 套件与 WP1 12/12，并交出一页“何时不用 CHALK / 如何退出”边界草案；超时或需原作者指导即判失败，随后冻结 0.2 的 L2/L3，只交付模式库+文档。

---

## A6 · AI 编程实践者 · 反对者 · C / medium

> **角色定位**：A6「AI 编程实践者」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A6：** AI 用 CHALK 的正确率、影响范围与验证成本没有任何同题对照；当前可执行面在赋值型规则、语义歧义与语义影响分析上仍断裂，“AI 更可控”只是路线而非证据。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A6：** 以下是我最想让项目方看到的 5 条发现：

1. **A6 的核心命题（同一修改任务下 AI 用 CHALK 是否比 Lua/C# 少改错、更易验证）目前是 0 次同题对照；仓库里唯一的“AI 生成/修复稳定性”分数来自桌面评审自评，不是模型实测。**
   - 证据：见 [06-CANDIDATE-LANGUAGE-DESIGNS.md:196-208](<../../../../docs/research/06-CANDIDATE-LANGUAGE-DESIGNS.md#L196-L208>)：评分写明“基于 R0 桌面评审，非用户测试数据”，所选候选 A 的“AI 生成/修复稳定性”自评 5、B/C 为 3。[CHALK-0.2-PLAN.md:85](<../../../../docs/CHALK-0.2-PLAN.md#L85>) 的 WP2 六个对照对象是 Dota 2 Modifier、Drools、VGDL、Ludii、boardgame.io、Machinations：没有 Lua/C#/TypeScript 基线，也没有 AI 臂；`docs/research/14-*.md`、`15-*.md` 均不存在。我复跑 `node docs/research/composition-bench/run.js` 得 `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`，但这是 12 个手写案例的固定断言，[README.md:13-17](<../../../../docs/research/composition-bench/README.md#L13-L17>) 可证其不含 AI 生成/修复记录。
   - 类型：事实主张；严重度：严重
2. **派生值验证链断裂：`analyze.prove` 对赋值型规则失败，而 12 个基准案例的 EffectiveAtk 都含 `atk = ...` 赋值分支；MCP 的 13 个工具里也没有 prove。**
   - 证据：只读实测：`PROVE HasFlat [1] ok=true proven=true nodes=2`，同一工作区 `PROVE EffectiveAtk [1,360] ok=false E_EVAL_TYPE 赋值不得覆盖已绑定变量: atk`；同一工作区查询 `[[1,360],[2,300],[3,120],[4,100]]`。`grep 'atk = ' docs/research/composition-bench/cases/*/system.chalk` 在 12 个案例共命中 23 处。工具面见 [server.js:64-272](<../../../../src/mcp/server.js#L64-L272>)：9 个 `chalk_*` 只读工具 + execute_command/save_snapshot/load_save/migrate_save 4 个状态/存档写工具，无 prove；WP4 产物也缺失（[CHALK-0.2-PLAN.md:87](<../../../../docs/CHALK-0.2-PLAN.md#L87>)、`docs/research/15-*.md` 不存在）。
   - 类型：事实主张；严重度：高
3. **影响分析是 CHALK 对 AI 最实的优势，但实测只做到装载后对当前模型的语法依赖闭包；16 号设想的类型化规则关系与组合策略影响尚不可执行，改规则前无法问“如果改这条规则会怎样”。**
   - 证据：只读实测 `analyze.impact`：target=Modifier 返回 `affectedRules:[EffectiveAtk,HasFlat,HasPct]`、`affectedViews:[FlatSum,PctProduct]`；target=EffectiveAtk 返回 upstream 为 HasFlat/HasPct/Hero/Modifier/FlatSum/PctProduct。[api.js:157-318](<../../../../src/host/api.js#L157-L318>) 的 computeImpact 只遍历 `model.depGraph` 的 rules/views；[16-RULE-DATA-MODEL.md:1-6](<../../../../docs/research/16-RULE-DATA-MODEL.md#L1-L6>) 标 DRAFT，§2/§5 的关系边与 policy 仍是 L1；[0021](<../../../../docs/adr/0021-rule-artifact-vs-execution-ir.md#L3>)、[0022](<../../../../docs/adr/0022-page-rulebase-structure.md#L3>) 仍是 Proposed。
   - 类型：推断；严重度：高
4. **对 AI 而言，手工约定会把一次小改动扩散为多分支同步修改；且“测试全绿”可以把已知缺陷当成功。可证伪预测：同一模型同提示，T1 在 add-mul 增加第三个百分比因子、T2 给 stacking 加“第 4 次施加被拒绝”硬 cap、T3 给 override-tie 加同优先级装载期拒绝（0.1 模式均可实现），CHALK 0.1 与等价 Lua 每任务每臂各 10 次；我预测 T1 首错率不低于 Lua、T2/T3 修复轮次不更少，若 CHALK 在 ≥2/3 任务首次通过率更高且轮次中位数更低，我撤回“当前无净优势”。**
   - 证据：[add-mul/system.chalk:31-57](<../../../../docs/research/composition-bench/cases/add-mul/system.chalk#L31-L57>) 用四条规则与 `/10000` 手工拼“先加后乘”；[README.md:130-138](<../../../../docs/research/composition-bench/README.md#L130-L138>) 明确列出百分比缩放、因子数变化、空集兜底都需手工改写，并写明“runner 的 PASS 只表示实际观测符合本基准的固定预期，包括把已知缺陷写成预期”；[run.js:142-150](<../../../../docs/research/composition-bench/run.js#L142-L150>) 把 override-tie 的双解 `[1,300],[1,500]` 与 `ambiguousHeroes:['1']` 写成 expected。实验指标预注册为：隐藏边界用例首次通过率、validate/fix 轮次、改动文件与行数、回归失败数、总验证时间。
   - 类型：推断；严重度：高
5. **对 AI 最危险的是“合法但歧义”：同优先级覆盖多解时 `workspace.validate` 仍返回 valid:true、diagnostics:[]，AI 无法靠 CHALK 自身诊断发现自己写错，只能自造测试或人工审查。**
   - 证据：只读实测 override-tie 案例：`VALIDATE true {"valid":true,"diagnostics":[]}`，随后 `TIE_QUERY [[1,300],[1,500]]`。[README.md:51](<../../../../docs/research/composition-bench/README.md#L51>) 记为 unsupported（静默多解）；[16-RULE-DATA-MODEL.md:106-112](<../../../../docs/research/16-RULE-DATA-MODEL.md#L106-L112>) 的 `tie_break=error` 仍是待接受设计。[diagnostics.js:24-48](<../../../../src/core/diagnostics.js#L24-L48>) 表明硬错误能带 code/file/line/col，但一次错误只产出一条诊断，且不覆盖这类语义歧义。
   - 类型：事实主张；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**A6：** 你在犯你指控项目方的同一错误：把“没测到优势”当成“没有优势”。这 5 条证据全是 CHALK 的内部质量/接口缺口，没有一条是同一模型、同一任务的 Lua/C# 对照；Lua/C# 的 AI 修改同样会静默改错、缺来源解释、靠人补测试。反过来看，CHALK 已有实测可用的 impact 闭包、封闭错误码与 file/line/col、19/19 确定性回归与事务回滚，这些正是 AI 修改的可验证底座；`analyze.prove` 对赋值规则的失败是 WP4 已排期的单点缺陷，不是路线不成立。按你自己的标准，“当前无净优势”这句话还不足以成立，最多只能说“尚未证明”。

**主持人：** 什么证据会改变你的判断？

**A6：** 下列任一稳定结果会改变我：同模型 T1–T3 对照显示 CHALK 首次正确率更高、修复轮次更少；prove 覆盖赋值型有效值并对 AI 暴露；impact 能沿类型化关系/组合策略在修改前给出闭包；validate 能对并列、缩放、空集等语义问题报错或给出机读告警。若对照显示 Lua 在这些任务上更少错、更少轮次，我改判 D。

**主持人：** 你希望项目下一步做什么？

**A6：** 现在执行 T1–T3 的预注册同题对照（CHALK 0.1 vs Lua，同模型同提示、每任务每臂 10 次、验收用例先冻结），把首错率、修复轮次、改动范围、回归失败数、验证时间写入实验记录；在该记录出现前，所有“AI 更准确/更可控”的表述只能写“未验证”。

---

## A7 · 项目经济性评估者 · 反对者 · C / high

> **角色定位**：A7「项目经济性评估者」（反对者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**A7：** 0.2 的产出换不来用户：真实用户与市场证据为 0，而 ADR-0021 又把 L2/L3 排除在 0.2 之外；应先把范围缩到「模式库+文档+一次预注册对照」，冻结 L2/L3/WP4 的下一笔投入。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**high**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**A7：** 以下是我最想让项目方看到的 5 条发现：

1. **首个目标用户与首个任务仍未选定：问题定义把游戏程序员、规则/系统设计师、AI 助手、客户端引擎四类并列，没有优先级、使用场景规模或买单方；真实用户样本与市场数据均为 0。经济性上无法回答「谁先为哪件事少付多少成本」。**
   - 证据：docs/research/01-PROBLEM-DEFINITION.md:50-60（四类用户并列，无优先排序/场景规模）；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/metrics/METRIC_DEFINITIONS.md:13-14（真实用户样本 0、市场数据 0）；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/issues/OPEN/ADV-0010_no-real-user-evidence.md:1-17（OPEN）；glob 检索 `**/*目标用户*`、`**/*user*research*` 均无结果。
   - 类型：事实主张；严重度：严重
2. **项目目标在「研究」与「产品」之间没有选定，却同时背两套标准：原始需求的最终交付是语言设计理论/形式化模型/执行架构/工程路线，评价标准是 10 个研究问题；实际却已交付四个产品级交付物（语言/解释器/Workbench/MCP），列表里的服务端、MCP 和版本说明都按产品工程在做；而 0.2 的 ADR-0021 又把 L2/L3 排除在承诺之外，等于用研究稿续产品线。研究侧缺 WP2 外部对照，产品侧用户/市场为 0，两边都未闭环。**
   - 证据：docs/requirements/需求文本A-项目目标与研究方向.txt:723-738（最终交付为理论/模型/架构/路线，评价为 10 个研究问题）；docs/adr/0021-rule-artifact-vs-execution-ir.md:3（Proposed）、:29（0.2 只交付 L1，L2/L3 另立 ADR）；docs/CHALK-0.2-PLAN.md:95-103（0.2 出口判据全为文档与回归）；README.md:13-18（四个产品级交付物）；`Test-Path docs/research/14-EXTERNAL-COMPARISON.md` → False。
   - 类型：推断；严重度：严重
3. **替代品选错、迁移成本空白：WP2 只对照 Dota 2 Modifier、Drools、VGDL、Ludii、boardgame.io、Machinations，不含实际替代品 Lua/C#/引擎脚本/Excel；唯一计划中的 Lua 对照（T-01 §5）尚未执行；仓库现有「迁移」只覆盖存档数据的 6 种通用 op，不覆盖用户既有规则代码迁入 CHALK。因此「用户为什么不继续用现有工具」没有数据，切换成本无法进 ROI。**
   - 证据：docs/CHALK-0.2-PLAN.md:85（WP2 六方案，无 Lua/C#/Excel）；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/tasks/T-01_RPG_ATTRIBUTES_EQUIPMENT.md:48-57（Lua 对照仍是计划）、:78（对照与用户任务仍待执行）；docs/spec/CHALK-SPEC-v0.1.md:721（LIM-08 仅 6 种存档迁移 op）；`Test-Path docs/research/14-EXTERNAL-COMPARISON.md` → False。
   - 类型：事实主张；严重度：高
4. **反对把 0.2 加码为 L2/L3 语言投入，也反对把「模式库+文档」说成已被证明的答案：WP1 12 例中 10 pattern、1 unsupported（覆盖并列）、1 partial（移除重算），且无一是 0.1 原生组合；连加法玩具例也要 26 行 system.chalk（add-mul 48 行）。建议先做可证伪对照（推演，未执行）：A=CHALK 0.1+WP1 模式库/文档，B=Lua，各 3 名有 Lua 经验的执行者完成 T-01 的 8 项，再做两次变更（加第三乘法来源、加最多 3 层上限）；预注册阈值：A 组 0 静默多解且变更中位时间≤1.5×B，则 0.2 不得加码 L2/L3（缩范围成立）；若 A 组出现静默多解或>1.5×B，则我的「缩范围即可」判断被证伪，只批准覆盖并列+层数上限两个最小构造的 ADR。**
   - 证据：docs/research/composition-bench/README.md:25-58（verdict 表）、:131-138（12 例均手工编排、约定由建模者承担）；实跑 `node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`；PowerShell 统计 cases：add 26、mul 27、override-tie 35、add-mul 48 行（system.chalk，另 content 3–5 行）；实验本身未执行，标「推演」。
   - 类型：推断；严重度：高
5. **投入产出与停止规则未建立：累计约 3.59 万行代码/测试（src+workbench+tests）与 3.04 万行 docs，换来的真实用户/市场数据是 0；0.2 计划中检索不到工时、预算、成本、机会成本、停止或收缩字样，出口判据全是文档与回归；门禁 G1–G8 全为内部或模拟证据，真实市场门 G9 排最后且「尚未验证」。最可能的失败方式不是被否决，而是以「下一份研究稿」无限期续期。**
   - 证据：PowerShell 实测：src 9,609 行/20 文件、workbench 2,832/4、tests 23,501/31（合计 35,942）、docs 30,382/153；`grep -n '人日|工时|预算|成本|机会成本|投入|放弃|停止|收缩' docs/CHALK-0.2-PLAN.md` → 0 命中；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/OPERATING_WORKFLOW.md:24（G9 尚未验证）；docs/CHALK-0.2-PLAN.md:95-103（出口判据）；METRIC_DEFINITIONS.md:13-16（真实用户 0、市场 0、模拟用户 0）。
   - 类型：事实主张；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**A7：** 最强反驳是：该项目原始交付本就是研究（需求 A:738 明写理论/形式化模型/执行架构/工程路线），不是商业产品；在可用能力尚未成形时要求用户采用，等于拿产品标准处死研究。0.1 的确定性重放、存档/迁移/回放、三端同源 Host API 是 Lua 直接拿不到的工程资产；0.2 的 L1 元模型、12 例基准、外部对照是任何未来构造的前置投资。而「模式库+文档」会把静默多解、/10000 缩放、空集兜底这些约定重新推回建模者身上，可能比「慢一点做对」更伤采用意愿。若存在「AI 读写规则 + 可审计重放」这类细分场景，用户买的是可验证性而不是省行数，我的行数/时间对照会低估价值。

**主持人：** 什么证据会改变你的判断？

**A7：** 出现任一即可改判：(1) 3–5 名真实目标用户（至少 1 名 RPG 系统设计师+1 名游戏程序员）在不看项目方说明的情况下完成 T-01，并留下采用/复用意愿与迁移成本数据；(2) WP2 用实际替代品（Lua/C#/引擎脚本）做同任务同断言对照，任一关键任务显示 CHALK 减少时间或错误，或提供无法替代的确定性/审计价值；(3) 出现一个用户可见的 0.2 交付物（如覆盖并列报错、来源分解）被 ≥3 个目标用户实际用于生产规则，并有工时节省与维护成本数据；(4) 项目明确只以研究论文/形式化模型为产出并据此重定验收（届时我撤回产品价值裁决，改按研究产出与机会成本评估）。

**主持人：** 你希望项目下一步做什么？

**A7：** 建立并执行 EXP-0002：对 T-01 的 8 项需求做 A=CHALK 0.1+WP1 模式库/文档、B=Lua 对照（各 3 名有 Lua 经验的执行者，记录首次正确时间、两次变更时间、静默多解数、模型行数），实验前把阈值「A 组 0 静默多解且变更中位时间≤1.5×B」写入 G2，并在结果出来前不批 WP3/WP4 与 L2/L3 投入。

---

## U1 · 传统工具依赖者 · 使用者 · D / medium

> **角色定位**：U1「传统工具依赖者」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U1：** U1 立场：对我这类已有成熟 Unity/Godot/RPG Maker 管线、只想改规则并按时交付的人，现在继续用旧工具更划算；CHALK 0.1 在我要改的规则上仍会静默多解、说不清有效值来源，迁移也没有通路。这是对我这一使用场景的 D，不是对整条技术路线的否定。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U1：** 以下是我最想让项目方看到的 5 条发现：

1. **我按 T-01/T-03 的真实子任务「同优先级覆盖必须唯一或明确报错」操作，0.1 失败：查询返回两个有效值，接口仍 ok:true、无告警；WP1 runner 把这个两解写成预期并显示 PASS。**
   - 证据：命令：node src/cli.js query --system docs/research/composition-bench/cases/override-tie/system.chalk --content docs/research/composition-bench/cases/override-tie/content.chalkc --query "SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC, atk ASC" --json → ok:true，rows=[[1,300],[1,500],[2,900],[3,100]]；node docs/research/composition-bench/run.js → COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228；docs/research/composition-bench/README.md:51、:89 明确标该例为 unsupported（静默多解）。
   - 类型：事实主张；严重度：严重
2. **我按 T-01 第 8 条要求「解释有效值由哪些基础值与修饰贡献构成」时，0.1 无法回答：explain 只返回可用性与空 bindings，prove 对赋值型派生值直接报 E_EVAL_TYPE（退出码 1），我只能滚回去看脚本/加日志。**
   - 证据：命令1：node src/cli.js explain --system docs/research/composition-bench/cases/removal-recalc/system.chalk --content .../content.chalkc --command attachBuff --args '{\"hero\":1}' --json → ok:true，data={\"available\":true,\"bindings\":{}}（该方法是 analyze.explainUnavailable，不提供数值来源分解）。命令2：node src/cli.js prove --system docs/research/composition-bench/cases/add/system.chalk --content .../add/content.chalkc --relation EffectiveAtk --tuple '[1,150]' --json → ok:false，code=E_EVAL_TYPE，message=「赋值不得覆盖已绑定变量: atk」，[exit code: 1]。对应缺口见 docs/research/composition-bench/README.md:137 与 CURRENT_STATE.md §2.7。
   - 类型：事实主张；严重度：高
3. **迁移没有通路：仓库里没有任何 C#/GDScript/Lua 代码或引擎接入样例，docs 中 Unity/Godot/RPG Maker 零命中（Lua 只在「未检索」参考清单里），也不存在面向采纳者的迁移指南；项目自己的整改记录还承认七套示例不等于真实项目迁移，且「改规则可能要求内容升版或迁移」。**
   - 证据：glob **/*.{cs,gd,gdscript,lua} → No files found；glob docs/**/*MIGRAT* → No files found；grep docs 模式 'Unity|Godot|RPG Maker|RPGMaker|Lua|C#' 只命中 docs/research/01-PROBLEM-DEFINITION.md:29、08-REFERENCE-RESEARCH.md（均非接入样例）；docs/CHALK-0.1-REVIEW-RECTIFICATION.md:41「改规则可能要求内容升版或迁移」、:43「不等于七个真实项目迁移成功，也不等于复用节省工时」；README.md:28 起步要求 Node.js 22，现有 CLI/Workbench/MCP 全经 Host API（src/host/api.js）。另：本轮未在本机用 Unity/Godot/Lua 实现同一任务，迁移工时的差异判断是推演，不是实测。
   - 类型：事实主张；严重度：高
4. **项目自评的公理 D（贴合人的思维）在修饰/组合上「不达标」：这类规则只能以表+视图+规则手工编排。add 例需要 1 表 + 1 视图 + 3 条规则并另写空集兜底，mul 固定两个因子并用 /10000 缩放；12 例中没有任何一例是原生组合语义。对我这种不准备学新规则语言的用户，迁移意味着先重写、再替项目补手工约定。**
   - 证据：docs/CHARTER.md:24「不达标：修饰/组合需手工建模（探针约 97 行、/10000 缩放、哨兵兜底）」；docs/research/composition-bench/cases/add/system.chalk:2-32（表 Hero/Modifier + AddSum 视图 + HasAdd + 两条 EffectiveAtk 兜底）；docs/research/composition-bench/README.md:133「没有一例是 0.1 的原生修饰/组合能力」、:134 百分比/10000 缩放说明、:71、:134 空集兜底说明。
   - 类型：事实主张；严重度：高
5. **0.1 并非不可用：12 例基准全部可复跑，装卸重算（T-01 第 2 条）在 runner 中通过，impact 能对存档表 BuffState 列出受影响的规则/操作/命令。这构成我愿意第二次尝试的最低条件——先给出与现有引擎同任务、同断言的并排对照和接入样例；否则我继续用旧工具。**
   - 证据：node docs/research/composition-bench/run.js → COMPOSITION-BENCH PASS cases=12 passed=12 failed=0（removal-recalc 的固定预期见 docs/research/composition-bench/run.js:172-180：100→150→100）；node src/cli.js impact --system docs/research/composition-bench/cases/removal-recalc/system.chalk --content .../content.chalkc --target save-table:BuffState --json → affectedRules=[\"EffectiveAtk\"]、affectedOperations=[\"AttachBuff\",\"DetachBuff\"]、affectedCommands=[\"attachBuff\",\"detachBuff\"]；但同命令下 queries=[]，说明查询影响面仍需用户显式提供。
   - 类型：推断；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**U1：** 支持 CHALK 的一方会说：同一任务在 0.1 上 12 例已全部可跑，impact 还能定位到 Attach/Detach 与对应命令，说明规则修改并不需要动引擎；而我的两个失败点（并列多解、无来源分解）正是 0.2 的 WP3/WP4 已知缺口，ADR-0021/0022 若 Accepted 后补上 tie_break 与 Result 分解，我只需写表/规则和改内容，不必改代码。反倒是我在 Unity 里自己实现叠加/覆盖/互斥/重算，会重复造轮子并留下无测试的手工约定。我的 D 只说明「此刻从我的项目迁移不划算」，不证明 CHALK 对新建项目、换引擎或需要跨页复用的团队更差。

**主持人：** 什么证据会改变你的判断？

**U1：** 若同时出现三件事，我会从 RESISTANT 变为 CURIOUS 并安排第二次尝试：(1) ADR-0021/0022 变为 Accepted，且 0.2 落地 override 默认报错 E_OVERRIDE_TIE、stacking/refresh、移除重算与 Result.contributions/provenance；(2) 至少一个 Unity(C#) 或 Godot(GDScript) 的引擎内接入样例，并提供同任务、同输入、同断言的并排对照记录；(3) 对照显示改一条规则的改动点与定位时间不高于现有脚本，且不增加必须额外跑的 Node 旁路成本。任一项缺失，我继续用旧工具。

**主持人：** 你希望项目下一步做什么？

**U1：** 本轮不迁移：我继续在现有 Unity/Godot 项目里用旧脚本完成同类规则修改；同时把复测条件写成一条准入项交给项目方——先提供「同优先级覆盖 + 卸装重算」在现有引擎与 CHALK 上的并排对照和接入样例，拿到后再约第二次尝试。

---

## U2 · 低技术理解能力策划 · 使用者 · D / medium

> **角色定位**：U2「低技术理解能力策划」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U2：** U2：0.1 不能“不写代码”完成属性/装备规则——没有新建入口、没有装备示例，最危险的覆盖并列还静默返回两个值；按 U2 场景判 D（传统工具更好），技术路线本身未被证伪。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U2：** 以下是我最想让项目方看到的 5 条发现：

1. **0.1 产品没有提供“新建规则/属性/装备”的可见入口：Workbench 只能打开、校验、浏览、查询、执行已有命令；CLI 也没有新建/编辑命令。要写装备规则只能离开产品编辑 .chalk 文本。**
   - 证据：workbench/public/index.html 的控件清单只有工作区、对象树、只读表格、查询、命令、分析、存档面板，没有规则/属性编辑控件；对 workbench/public/app.js grep “新建|新增|创建” 无命中。workbench/server.js:40-67 的 17 个只读方法 + 4 个写方法（command.execute / save.save / save.load / save.migrate）中没有创建或修改规则源的方法。实跑 `node src/cli.js --help`（Node v22.14.0，HEAD 1af3a40）列出的 validate/objects/table/query/run/save/load/replay/explain/impact/prove/source 也无新建/编辑。docs/WORKBENCH-MANUAL.md:19-20、223-224 明写不直接读写 .chalk、静态/存档表只读、无编辑/撤销、查询编辑器无语法高亮/自动补全。受只读约束未启动服务做点击级走查，此项入口缺失依据静态控件与方法清单，属静态核验。
   - 类型：事实主张；严重度：严重
2. **示例层面也没有可照抄的“装备”：7 套示例不含装备模型；最近的范例是组合基准 add（表+视图+2 条规则）和 removal-recalc（表+存档表+2 规则+2 操作+2 命令）。U2 必须先把“装备”翻译成 Modifier/BuffState 等表，且漏写无装备兜底时表现为静默少行。**
   - 证据：实跑 `grep 装备 examples/` → No matches found；examples/README.md 的 7 套系统（buy-item/battle/quest/card/mud/pokemon/dnd）无装备。docs/research/composition-bench/cases/add/system.chalk:1-32 需 Hero+Modifier 两表、AddSum 视图、HasAdd、两条 EffectiveAtk（28-32 行为 NOT HasAdd 兜底）；removal-recalc/system.chalk:1-38 另需 Hero+BuffState、2 规则、2 操作、2 命令。只读查询 `node src/cli.js query --system docs/research/composition-bench/cases/add/system.chalk --content docs/research/composition-bench/cases/add/content.chalkc --query "SELECT h.id AS hero, h.base_atk + s.total AS atk FROM Hero AS h JOIN AddSum AS s ON h.id = s.hero ORDER BY h.id ASC" --json` 只返回 [[1,150]]（hero2 因无修饰被内连接丢掉），而完整 add 模型返回 [[1,150],[2,100]]。未实际新建装备模型（只读约束），“漏写兜底→不报错只少行”是由此对照的推演。
   - 类型：推断；严重度：高
3. **覆盖并列这种高风险情况不报错，而是一次返回两个有效值；基准 runner 把两解写成固定预期后仍报 PASS。U2 极易把其中一个数当成实际规则结果。**
   - 证据：实跑 `node docs/research/composition-bench/run.js`：第 5/12 例 override-tie 输出 rows [[1,300],[1,500],[2,900],[3,100]]、byHero {1:[300,500]}、ambiguousHeroes ['1']，末尾 `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`。docs/research/composition-bench/README.md:86-90 判 unsupported、117-118 记“静默多解”、138 注明 runner 的 PASS 只表示命中固定预期；docs/research/16-RULE-DATA-MODEL.md:110 仅建议 tie_break=error（未实现）；docs/CHARTER.md:98 的 C1 仍待项目方确认；CURRENT_STATE.md:142 记 ADR-0021/0022 仍 Proposed。
   - 类型：事实主张；严重度：高
4. **“规则种类”有三套并存口径，U2 无法判断“装备加攻”该归哪类：CHARTER §4 的 kind 是 RULE/VIEW/CONSTRAINT/OPERATION，§6 与 0.2 计划是七类游戏语义，16 号草案的 kind 是五类 fact/derive/modify/guard/effect；ADR-0022 又用七类作为 role。**
   - 证据：docs/CHARTER.md:54 把 RULE/VIEW/CONSTRAINT/OPERATION 作为 kind 取值；:90 的“规则种类”是七类（属性定义/派生/修饰/状态约束/操作许可/状态转移/事件响应），且 §6 标为“强制口径”。docs/CHALK-0.2-PLAN.md:31 同样用七类。docs/research/16-RULE-DATA-MODEL.md:33、45-53 的 kind 是五类 fact/derive/modify/guard/effect，:160 的 D2 记“已定”五类。docs/adr/0022-page-rulebase-structure.md:35 另用七类作 role。CURRENT_STATE.md:143 指出 D2/D6/D7/D8 没有批准记录，CHARTER 与 0.2 计划未回改，四构件/七类/五类三套口径未收口。
   - 类型：事实主张；严重度：高
5. **U2 想确认“这个 150 为什么来”时，证明功能对赋值型属性规则直接失败，还给出实现层错误；其他错误虽有中文，也用“表或关系”这类非策划词汇，不能给出改法。**
   - 证据：实跑 `node src/cli.js prove --system docs/research/composition-bench/cases/add/system.chalk --content docs/research/composition-bench/cases/add/content.chalkc --relation EffectiveAtk --tuple '[1,150]' --json` → ok:false、code E_EVAL_TYPE、message “赋值不得覆盖已绑定变量: atk”、phase query，diagnostics 的 file/line/col 均为 null；同一模型 `node src/cli.js query ... --query "SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC" --json` 返回 [[1,150],[2,100]]；与 CURRENT_STATE.md:116-127 的复核一致。另实跑两错：`--query "SELECT hero, atk FROM EffectiveAttack ORDER BY hero ASC"` → E_SEM_UNDEFINED “未声明的表或关系: EffectiveAttack”；examples/buy-item 上 `--query "SELECT id FROM Player LIMIT 1"` → E_SEM_LIMIT_ORDER “LIMIT 必须与 ORDER BY 同时出现”。
   - 类型：事实主张；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**U2：** 项目可能根本没把 U2 这种“不写代码”的人当目标：docs/archive/plans/GRL-PROJECT-PLAN.md:1523 写着“不承诺拖拽式低代码/非程序员零代码创作；Workbench 面向能读写规则/查询/命令的用户”。CHALK 是声明式语言，改 .chalk 不等于传统编程；7 套示例和《CHALK 语言之书》可能已足够让“能读写规则”的策划上手。更关键的是本轮没有真实用户，也没做 U2 与传统工具的同一任务对照，用入口缺失直接判 D 可能把非目标角色当成目标用户；按证据强度，C（理论可能、产品价值未证实）更稳。

**主持人：** 什么证据会改变你的判断？

**U2：** 若我能在 Workbench 里不编辑 .chalk 就从零做出“两件装备各 +20/+30、卸下一件后回到 130”并看到查询结果，“规则种类”收敛为一套口径，同优先级覆盖默认报错，且 prove 能给出“基础 100 + 装备 30 = 130”的可读分解，我会从 D 改判 C（或 B）；若再做同任务对照显示比 Excel+程序翻译用时更短、错误更少，才是 B 的必要证据。

**主持人：** 你希望项目下一步做什么？

**U2：** 先跑一次只读的 U2 走查并登记：`node workbench/server.js --root examples/buy-item --port 8787` 启动后，只用界面完成“找新建属性/装备入口 → 打开工作区 → 尝试新增两件装备并卸下”，把第一个卡点（默认 main.chalk 的 E_ARG_MISSING、无新建控件、必须改 .chalk、无撤销）连截图/错误码写入 T-01，再决定是否为 Workbench 增补新建入口。

---

## U3 · 急躁型独立开发者 · 使用者 · D / medium

> **角色定位**：U3「急躁型独立开发者」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U3：** 先快后断：示例级首次成功在秒级（validate 75ms；dry-run 第 2 次尝试 66ms），放弃点在“给自己的属性加多来源修饰”——12/12 基准全是手工模式，prove 对赋值型有效值报错；就“今天做出可玩功能”的路由我判 D。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U3：** 以下是我最想让项目方看到的 5 条发现：

1. **首次失败出现在按文档复制命令时：Windows PowerShell 把 --args 的 JSON 双引号剥掉，dry-run 直接报 E_ARG_TYPE；我第二次加反斜杠转义才成功。**
   - 证据：examples/buy-item/README.md 第 84 行与 `node src/cli.js --help` 都只写 `--args '<json>'`。实跑 `node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}' --json` → `ok=false code=E_ARG_TYPE message=--args 不是合法 JSON 对象: Expected property name or '}'`；改为 `--args '{\"player\":1,\"item\":1,\"quantity\":3}'` → `available=true`，命令耗时 66ms。错误信息未提示需要转义。
   - 类型：事实主张；严重度：中
2. **现有模型能秒级给出可见结果，首次“看见结果”本身不是障碍。**
   - 证据：`node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --json` → `ok=true, valid=true`，耗时 75ms；`node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`，耗时 124ms；运行前后 `git status --porcelain` 无新增文件。
   - 类型：事实主张；严重度：低
3. **我的核心需求（多来源修饰、装备加成）在 0.1 没有任何原生语义，必须手写表、视图、规则；这也是我推演的放弃点：12 例全部是 pattern/unsupported/partial。**
   - 证据：docs/research/composition-bench/README.md 第 25–41 行判定表（10 类 + add-mul：10 例 pattern、override-tie 为 unsupported 静默多解、removal-recalc 为 partial）；第 60–129 行写明 add-mul 需 1 表+2 视图+6 规则并写死“先加后乘”，mul 依赖因子数固定的 `/10000`，stacking 无上限；`node docs/research/composition-bench/run.js` 实跑 12/12 通过只证明“预期含缺陷”。docs/research/16-RULE-DATA-MODEL.md §6 承认 0.1 无 stacks/provenance。
   - 类型：事实主张；严重度：高
4. **能算不能解释：对由规则体赋值产生的派生值，query 给得出 150，prove 却直接失败，命中我“调试看不到原因”的放弃条件。**
   - 证据：`node src/cli.js prove --system docs/research/composition-bench/cases/add/system.chalk --content docs/research/composition-bench/cases/add/content.chalkc --relation EffectiveAtk --tuple '[1,150]' --json` → `ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk`；同模型 `node src/cli.js query ... --query "SELECT hero, atk FROM EffectiveAtk" --json` → rows `[[1,150],[2,100]]`。WP4 产物 `docs/research/15-*` 不存在（glob 无匹配）；docs/adr/0021-rule-artifact-vs-execution-ir.md 第 3 行状态为 Proposed。
   - 类型：事实主张；严重度：高
5. **入门路径是“跑别人的例子”，不是“写自己的第一条规则”：README 快速开始全是测试/演示命令；最小的自建程序在 3,070 行的《CHALK 语言之书》第 79 行，完整从零实战在第 2391 行。按我的档案（读长文档即放弃），我推演会在“给自己的属性加修饰”这一步回退 Lua/C#。**
   - 证据：README.md 第 26–69 行“快速开始与回归基线”只有 `node scripts/run-all.js`、各 tests 与演示命令，无自建示例；文件统计 `node -e` 读 docs/CHALK-BOOK.md = 3070 行 / 96978 字符，docs/spec/CHALK-SPEC-v0.1.md = 899 行 / 62689 字符；docs/CHALK-BOOK.md 第 79 行“1.1 最小的程序”、第 2391 行“第 15 章 实战：酒馆悬赏”；docs/research/composition-bench/README.md 第 146–150 行把“12 例元模型标注”列为尚未完成。
   - 类型：推断；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**U3：** 对我 D 判断的最强反方是：本次核验里 validate/dry-run/基准全部在 0.1 秒内跑通，12/12 基准说明十类组合确实都能用现有语义建出来（虽然要手工），我遇到的唯一硬失败是文档引号写法，改一行文档即可；WP1 刚补齐，WP2/WP4 与 ADR 决策尚未做，用“0.2 研究中途”的状态判 D 对项目不公平。若换一个只做商店/战斗/任务、不涉及多来源修饰的独立开发者，今天很可能就能跑出可玩原型——那时该是 B 或 C。

**主持人：** 什么证据会改变你的判断？

**U3：** 出现任一条我会从 D 改到 B/C 并愿意回访：(1) README 首页给出 Windows PowerShell 可直接粘贴的 5 分钟路径（复制 buy-item → 给属性加 +20 修饰 → dry-run 看到结果），并修正 `--args` 写法；(2) WP4 原型能对 `atk=150` 输出“基础 100 + gear 20 + buff 30”这类贡献分解；(3) 有可复用的修饰模式库，add/mul 不必再写 `/10000` 与空集兜底规则。反之，若首次失败仍是引号类文档错误、到 G7 仍无两分钟级入门，我维持 D。

**主持人：** 你希望项目下一步做什么？

**U3：** 项目方补一个 Windows 可直接复制粘贴的 5 分钟最小修饰示例：复制 examples/buy-item，加一条“+20 攻”修饰规则，给出 validate / dry-run / query 三条命令及 Windows 下正确的 `--args` 写法（或改为参数文件），并在本机 PowerShell 实测；验收标准 = 读者不看其它文档、5 分钟内首次成功，且失败时报错能直接指出下一步。

---

## U4 · 完美主义系统设计师 · 使用者 · C / medium

> **角色定位**：U4「完美主义系统设计师」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U4：** 工程基线可复跑，但真实冲突/移除探针显示唯一值与来源均失手；0.2 草案的字段、来源与层级边界未闭合，组合场景下我会回流脚本/表格。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U4：** 以下是我最想让项目方看到的 5 条发现：

1. **0.1 的冲突没有统一裁决出口：同优先级覆盖查询静默返回两个有效值；互斥冲突的 dryRun 返回 available，提交时才被不变量拒绝。**
   - 证据：命令：`node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`；运行前后 `git status --porcelain` 均只有既有未跟踪 `PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/`。另以只读 Host 探针打开 `docs/research/composition-bench/cases/override-tie`，`SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC, atk ASC` → `[[1,300],[1,500],[2,900],[3,100]]`；打开 `cases/mutex` 对冲突操作 `applyState{hero:1,state:2}` 调 `command.dryRun` → `ok:true`；而 `docs/research/composition-bench/run.js:151-160` 断言 execute 必为 `E_INVARIANT`。规则见 `cases/override-tie/system.chalk:22-40`；`docs/spec/CHALK-SPEC-v0.1.md:152`（OP-03）规定 dryRun 只求值 REQUIRES。README 已把并列两解作为固定预期（`docs/research/composition-bench/README.md:31-32`）。
   - 类型：事实主张；严重度：高
2. **移除重算的数值链路成立，但来源/证明链路在真实元组上失败；且对假元组 prove 正常返回 `proven:false`，现有「对赋值型规则失败」的描述边界过宽。**
   - 证据：只读 Host 探针打开 `docs/research/composition-bench/cases/removal-recalc`（`allowWrite:false`）：初始档中 `analyze.prove(EffectiveAtk,[1,100])`（该元组成立）→ `ok:false, code:E_EVAL_TYPE, message:赋值不得覆盖已绑定变量: atk`；同档 `analyze.prove(EffectiveAtk,[1,150])`（元组为假）→ `ok:true, proven:false`。另在内存态（未调用 save，`git status` 无新增）执行 attachBuff 后查询得 `[[1,150],[2,200]]`，再 prove(1,150) 同样返回 `E_EVAL_TYPE`。根因见 `src/interp/prove.js:198-210`（赋值拒绝已绑定变量）与 `:254-263`（证明前先按头元组绑定）；`docs/spec/CHALK-SPEC-v0.1.md:126`（RULE-01 允许规则体赋值）与 `:234`（RUN-05 承诺证明树）未声明该限制；现状描述见 `PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md:116-126`。
   - 类型：事实主张；严重度：高
3. **16 号草案在语义章节使用了 §1 未声明的字段/取值（rank、refresh、none、Lifecycle），且 policy 枚举与 CHARTER §6 强制术语表不一致，WP7 的逐例打标没有唯一字段可填。**
   - 证据：`docs/research/16-RULE-DATA-MODEL.md:36` 的 policy 枚举；`:38` 的 tie_break 含 explicit_rank；`:110-112` 却使用未声明的 `rank`；`:117` cap 后的重复施加使用未声明的 `refresh`（ADD_STACK/REFRESH/IGNORE）；`:123` 使用 `Lifecycle`；`:49` 称 FACT 的 policy 仅 `union/none`，而 `:36` 枚举无 `none`；`:32` 与 `:40` 的 `window`/`ttl` 并存且关系未定义。`docs/CHARTER.md:89` 的 CombinePolicy 为 Add/Mul/Max/Min/Override/Mutex/Conditional/Stacking/Lifecycle（含 Conditional/Stacking/Lifecycle，无 forbid），16 §1 则未含 Conditional/Stacking/Lifecycle、却新增 forbid/union。
   - 类型：事实主张；严重度：高
4. **来源层级未闭合：16 号以仍为 Proposed 的 ADR 为来源、把 D2/D6/D7/D8 标成「已定」却无批准记录，并引用未进入错误码表的 E_OVERRIDE_TIE/E_TIER_CYCLE。**
   - 证据：`docs/adr/0021-rule-artifact-vs-execution-ir.md:3` 与 `docs/adr/0022-page-rulebase-structure.md:3` 状态均为 `Proposed（待项目方确认）`；`docs/research/16-RULE-DATA-MODEL.md:5` 将其列为来源、`:160-166` 写「已定（2026-12-28）」；`PROJECT_REVIEW/ADVERSARIAL_EVALUATION/decisions/DECISION_LOG.md:13` 的 PENDING-01 明确「16 号部分 D 项写已定但无批准记录」；对 `docs/ERROR-CODES.md` 执行 `grep E_OVERRIDE_TIE|E_TIER_CYCLE` 无命中，这两个码只出现在 `16-RULE-DATA-MODEL.md:110/131/166` 与 `composition-bench/README.md:90`。
   - 类型：事实主张；严重度：中
5. **tier 的「静态无环偏序」没有定义不可比规则与「同 tier」的关系；跨 tier 的「先合成」对混合 policy 仍会决定数值，「不是执行顺序」在结果上相抵。**
   - 证据：`docs/research/16-RULE-DATA-MODEL.md:131` 同时规定「跨 tier 由偏序决定合成先后（低 tier 先合成、高 tier 覆盖/再合成）；同 tier 走 policy」，但没有定义偏序边、不可比规则处理与混合 policy 的合成公式；`:166` 却把 D8 记为已定。用基准数字构造反例：`docs/research/composition-bench/cases/add-mul/system.chalk:35` 固定 `(base+flat)*factor/10000`，`cases/add-mul/content.chalkc:2` 给出 base=100、flat=20、pct=150×200 → 360；若按「先乘后加」则为 100×3+20=320。两种读法在本草案中都未被排除（推演，未改动模型）。
   - 类型：推断；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**U4：** 最强反方是 D，不是 C：按我的角色放弃条件，本轮已真实撞上三条——同优先级并列无唯一值、移除后无来源分解、tier 语义未定；在组合规则这个目标场景，传统脚本/表格用显式顺序与日志当天就能给出确定、可查的结果。WP1 的 12/12 只证明「能用表/视图/规则手工绕过并固化预期」，没有证明 CHALK 比写代码更省、更可靠；C 对研究阶段留了太多余地，D 更贴近使用者的当下选择。

**主持人：** 什么证据会改变你的判断？

**U4：** 若 WP2 外部对照与同任务对照实验（同模型、同输入、同验收）显示：U4 能在 CHALK 里以更少手工约定完成 add-mul/同优先级冲突/attach-detach，并拿到与数值一致、可逐条核对且决定性的来源分解，同时 tie_break/tier/refresh 在装载期有唯一规则，我上调到 B；若对照显示传统代码在修改安全、调试、可解释性上更省，或到 G3 这些未定义语义仍在，我下调到 D。

**主持人：** 你希望项目下一步做什么？

**U4：** 给 override-tie 补一份一页「冲突输出形状」规格：在 tie_break=error 下二选一并写明——整次查询/装载失败并返回错误信封 + E_OVERRIDE_TIE（不返回有效值），或返回结果并用 Result.blocked 列出并列 ruleId；同时标出装载期/运行期的判定分界并把该码登记进 ERROR-CODES。验收：同一输入只有一种可观察输出，且 16 号、ERROR-CODES、composition-bench README 三处引用一致。

---

## U5 · 容易受意见影响的使用者 · 使用者 · D / medium

> **角色定位**：U5「容易受意见影响的使用者」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U5：** 【U5·使用者】D（仅对我这类用户与当前时点）：找不到任何“别人怎么评价”——没有外部对照、没有真实用户、没有提问渠道；照文档跑第一条命令就在 Windows PowerShell 5.1 报 E_ARG_TYPE，组合基准头条 PASS 12/12 实为 0 例原生支持。最稳的选择是暂不采用、留用并回流同事推荐的 Lua/C# 规则系统；若项目只能先做一个动作，让非技术用户照 README 跑通第一条命令。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U5：** 以下是我最想让项目方看到的 5 条发现：

1. **照项目文档跑第一条 Windows CLI 命令会在默认 Windows PowerShell 5.1 下失败：单引号 JSON 里的双引号被 Shell 剥掉，返回 E_ARG_TYPE；而项目全部实测都在 PowerShell 7.5，README 与版本说明从未声明 Shell 版本要求。**
   - 证据：本轮只读实跑（`node --version`→`v22.14.0`；`git rev-parse --short HEAD`→`1af3a40`）：`$PSVersionTable.PSVersion`→`5.1.19041.6456`、`PSEdition=Desktop`。按 `examples/buy-item/README.md:84` 原样执行 `node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}' --json` → `ok:false, code:E_ARG_TYPE, message:--args 不是合法 JSON 对象`；同 Shell 的 argv 探针显示 node 收到的是 `{a:1}`（双引号已被剥）；把 `--args` 改为反斜杠转义双引号的写法后同一命令 → `ok:true, available:true, bindings:{gold:50,price:10}`。文档出处：`docs/CHALK-BOOK.md:1000` 同样用单引号包 JSON；`docs/ACCEPTANCE.md:6` 实测环境是 PowerShell 7.5 + Node v24.18.0；`README.md:28`、`docs/RELEASE-NOTES-v0.1.md:9-10` 只写 Windows/Node，未写 Shell 版本；`docs/CHALK-BOOK.md:1346` 提过 PowerShell 引号转义，但 `--args` 示例未采用。
   - 类型：事实主张；严重度：高
2. **组合基准的对外标题是 `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0`，但 12 例实为 10 例 pattern、1 例 unsupported（覆盖并列静默多解）、1 例 partial，0 例是 0.1 原生组合能力，且 unsupported 例仍以退出码 0 通过。**
   - 证据：本轮实跑 `node docs/research/composition-bench/run.js` → 逐例标题：add/mul/max/min/mutex/forbid/conditional/stacking/priority/add-mul=pattern、override-tie=unsupported、removal-recalc=partial；末行 `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`，`EXIT=0`。脚本只调用 query/command、不调用 save（写盘仅在 `src/host/api.js:1265,1677` 的 save 路径），运行后 `git --no-optional-locks status --porcelain` 无新增文件。`docs/research/composition-bench/README.md:133` 写明“没有一例是 0.1 的原生修饰/组合能力”，`:138` 写明 PASS 只表示“实际观测符合本基准的固定预期，包括把已知缺陷写成预期”。
   - 类型：事实主张；严重度：高
3. **仓库没有外部方案对照、没有真实用户证据、没有对外提问/反馈渠道；我这类“先看别人怎么评价”的用户在现有材料里找不到任何社会性依据。**
   - 证据：`docs/research/` 文件清单（glob `docs/research/*`）只有 01–13、16 与 README，无 `14-EXTERNAL-COMPARISON.md`、无 `15-EFFECTIVE-VALUE-EXPLAINABILITY.md`；`PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md:142,145` 记 ADR-0021/0022 为 Proposed、无真实用户/市场/第三方 MCP 证据；`docs/adr/0021-rule-artifact-vs-execution-ir.md:3`、`docs/adr/0022-page-rulebase-structure.md:3` 状态均 Proposed；`PROJECT_REVIEW/ADVERSARIAL_EVALUATION/OPERATING_WORKFLOW.md` 的 G2/G4 为“未开始”、G8 为“尚未验证”；grep `README.md` 的 社区/论坛/Issues/提问/反馈渠道 0 命中，grep `docs` 的 github.com/discord/slack/反馈渠道 仅命中 `docs/research/08-REFERENCE-RESEARCH.md:27` 的外部资料链接，无支持入口。未实测（推演/引用）：19/19 全量回归与三案例演示会写 `tests/.tmp-*`（`README.md:71`；`scripts/demo-three-cases.js:21,532` 有 mkdirSync），只读约束下未运行。
   - 类型：事实主张；严重度：高
4. **“为什么是这个值”的链路对赋值型规则不可靠：同一关系 prove(1,100) 报 E_EVAL_TYPE，prove(1,150) 却返回 ok=true/proven=false；explain 的失败原因只有表达式、没有实际数值。**
   - 证据：本轮实跑 `node src/cli.js prove --system docs/research/composition-bench/cases/removal-recalc/system.chalk --content docs/research/composition-bench/cases/removal-recalc/content.chalkc --relation EffectiveAtk --tuple '[1,100]' --json` → `ok:false, code:E_EVAL_TYPE, message:赋值不得覆盖已绑定变量: atk`；同命令 `--tuple '[1,150]'` → `ok:true, proven:false, nodes:0`。`node src/cli.js explain --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":2,"quantity":1}' --json` → `ok:false, kind:unavailable, failedGoal:gold >= (price * quantity), bindings:{}`，没有 gold=50、price=100 等实际值。`docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md` 不存在（WP4 未产出）。
   - 类型：事实主张；严重度：中
5. **以 U5 的角色，本轮我会“不采用、留用并回流传统工具”：让我失去信任的是项目自己的文档与首次命令/ prove 的失败，而不是我读到的他人评价——因为我也没找到任何他人评价。**
   - 证据：触发怀疑的文档：`README.md:7`（0.1 是开发基线、不是正式发布）、`README.md:11`（规则修饰与组合尚未成为一等语义，只能以普通表+视图+规则手工建模）、`docs/CHARTER.md:24`（公理 D 判定“不达标”）、`docs/CHALK-0.2-PLAN.md:5`（先证据后语法，0.2 尚无新语法）；失败记录见上方 F1/F4 的命令输出。路径改变：从“照教程跑通”变为“停手、只读文档、等别人评价”；写自己的 `.chalk` 模型属推演（本轮只读约束，未执行）。回流：按角色档案的替代工具，当前选同事推荐的 Lua/C# 或现成规则系统。
   - 类型：推断；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**U5：** 我可能越权把“没有社会证据”投成了 D：CHALK 明确是 0.1 开发基线，G2–G4/G8 都还没开始，缺外部对照与真实用户是时点问题，只能推出 C（尚未证实），推不出“传统更好”；而且我唯一的硬失败是 PowerShell 5.1 的引号转义（换写法即通过），validate/query 均成功，19/19 有可复跑证据——U5 的稳妥应是“等”，不是“回流”。

**主持人：** 什么证据会改变你的判断？

**U5：** ① 出现非项目成员的实测或访谈记录（G7/G8），显示新手能照文档独立完成任务；② WP2 外部对照落地，能指向可复现的外部案例或同事口中的“他人评价”；③ README/手册的首条 Windows 命令在 PowerShell 5.1 实测通过，或明示需 PowerShell 7；④ 0.2 至少一个 Accepted ADR 给出组合语义（并列默认报错、层数/移除重算可解释），且 prove/explain 能给出带实际数值的来源分解。

**主持人：** 你希望项目下一步做什么？

**U5：** 做一次“新手 10 分钟首跑”复测并把结果公开：在 Windows PowerShell 5.1 + Node 22 上照抄 `examples/buy-item/README.md:82-88` 的全部命令，修掉引号/版本说明使其可原样复制，并把 `validate → dry-run → query` 的实跑输出作为第一条“他人可复现的成功案例”；验收=首条命令 0 报错、3 条命令内看到一次成功与一次失败原因、全程无需口头求助。

---

## U6 · 挫败型初学者 · 使用者 · D / medium

> **角色定位**：U6「挫败型初学者」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U6：** 在现有入口下，我这个背景的人无法独立完成「基础值＋加值」的简单属性：没有可照做的短教程、漏空集兜底不报错、prove 只抛内部防御码；我会先求助，同一类失败第二次就回流 Excel。判定 D 只针对我的背景和这个任务。

- 裁决：**D — 当前目标场景传统方案更好**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U6：** 以下是我最想让项目方看到的 5 条发现：

1. **在现有入口下，我这个背景的人不能独立完成一个「基础值＋两个加值来源」的简单属性设计：找不到可照做的短教程，Workbench 也不能编辑规则；只读约束下我没能实际写文件，这一步按推演标注。我仍愿意在有照做模板时再试一次。**
   - 证据：README.md:26-69 的『快速开始』是 14 条回归/打包命令，不是任务教程；docs/WORKBENCH-MANUAL.md:17-22 写明 Workbench『不直接读写 .chalk / .chalkc』且『静态表与存档表在界面上均无编辑控件』；docs/CHALK-BOOK.md 全文检索『修饰』『加值』『有效攻击力』0 命中（书共 3069 行，见 CHALK-BOOK.md:1）；现成可跑的加值例子在 docs/research/composition-bench/cases/add/system.chalk:1-32（32 行＝2 表＋1 视图＋3 规则），另有归档的 composition-probe，都不在 examples/ 入门示例。推演：我要么读 3069 行书，要么自己找到 research 目录里的研究稿。
   - 类型：推断；严重度：高
2. **漏写空集兜底不会报错，只会静默少一行；我这种『反复点同一个查询』的初学者会把少一行当成功。**
   - 证据：实跑 `node src/cli.js query --system docs/research/composition-bench/cases/add/system.chalk --content docs/research/composition-bench/cases/add/content.chalkc --query "SELECT hero, total FROM AddSum ORDER BY hero ASC"` → 只有 `1 | 50`（rows: 1/1）；同模型 `SELECT id, hero_id, source, value FROM Modifier ORDER BY id ASC` → 只有 hero_id=1 的 20/30 两行；而 `SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC` → 150 与 100 两行，hero2=100 完全依赖 add/system.chalk:28-32 的 `NOT HasAdd` 兜底规则。推演：删掉这 3 行兜底后 hero2 会从 EffectiveAtk 静默消失，命令仍退出 0、无诊断。
   - 类型：推断；严重度：高
3. **我想问『为什么是 150』时，prove 报的是『赋值不得覆盖已绑定变量: atk』——可我在规则里写的 `atk = base + total` 正是我一直用来定义结果列的写法，我看不出哪里『覆盖』了；这里我会停下求助，再撞一次同类失败就不再用 prove 解释规则（推演）。**
   - 证据：实跑 `node src/cli.js prove --system docs/research/composition-bench/cases/add/system.chalk --content docs/research/composition-bench/cases/add/content.chalkc --relation EffectiveAtk --tuple "[1,150]"` → `ERROR E_EVAL_TYPE: 赋值不得覆盖已绑定变量: atk`，退出码 1；docs/ERROR-CODES.md:126 定义 `E_EVAL_TYPE` 是『内核防御性错误码，静态分析不可达路径不会产生』；docs/research/composition-bench/README.md:117 已记录该失败。对照：同机 dry-run 的不可用信息是可读的 `UNAVAILABLE (gold >= (price * quantity))`（买 Sword、50 金），问题集中在『解释为什么』这条路径。
   - 类型：事实主张；严重度：严重
4. **照抄书里标注为 powershell 的命令，在唯一已验证系统的默认 Shell（Windows PowerShell 5.1）里会先死在 JSON 引号上；换成转义写法同一命令就通，说明这是照做路径的问题。**
   - 证据：docs/CHALK-BOOK.md:46 说明 `powershell` 代码块是命令，CHALK-BOOK.md:998-1003 写的是 `--args '{"player":1,"item":2,"quantity":1}'`；本机 `$PSVersionTable` = 5.1.19041.6456，逐字执行 `node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":2,"quantity":1}'` → `ERROR E_ARG_TYPE: --args 不是合法 JSON 对象: Expected property name or '}' ...`，退出码 1；改用反引号转义内层双引号后，同一模型输出 `UNAVAILABLE (gold >= (price * quantity))`，退出码 2。推断：PS 5.1 向原生程序传参时剥离内层双引号，书里没有提示这一兼容问题。
   - 类型：事实主张；严重度：中
5. **首批输出就有我不认识的标签（rules=3/2、strata、arity），正中我档案里『术语堆叠』的放弃条件；不过拼写类错误能自己按名字改回来。**
   - 证据：实跑 `node src/cli.js validate`（add 案例）→ `tables: static=2, save=0; rules=3/2; constraints=0; operations=0; commands=0; strata=2`；`node src/cli.js objects` → `[rule] EffectiveAtk - 2 条规则 · arity 2`。CHALK-BOOK.md:52-61 首个示例输出直接出现 `strata=1` 却未解释，直到 CHALK-BOOK.md:747 才讲分层；validate 首屏 `rules=1/1` 的斜杠含义在输出处无说明。可恢复的反面证据：`SELECT heros FROM Hero` → `ERROR E_SEM_UNDEFINED: 未知列: heros`；`SELECT * FROM Modifers` → `ERROR E_SEM_UNDEFINED: 未声明的表或关系: Modifers`。
   - 类型：事实主张；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**U6：** 最有力的反方是：如果允许我写文件，我完全可以复制 docs/research/composition-bench/cases/add/system.chalk 的 32 行，把 A/B、100、20/30 改掉就得到 150，十分钟内完成；Workbench 不编辑规则是 0.1 刻意的安全边界，prove 失败是已登记的已知缺陷且 WP4 未开工，把这些当成『传统方案更好』，可能只是把『新版本还没做完』误判成『路线不成立』。书从第 1 章起也确实有表/规则/约束的照做教学，简单属性规则并非不可学。

**主持人：** 什么证据会改变你的判断？

**U6：** 若（1）examples/ 下有一页 20–30 行的『照做』入门（基础值＋加值＋空集兜底＋预期输出），（2）书里的 PowerShell 示例在 Windows PowerShell 5.1 上逐字可跑，或直接改用 Workbench 并给出替代写法，（3）prove 对赋值型派生值失败时提示『已知限制＋可用的替代查询』而不是内核码，我会把判定从 D 改为 C；若还允许我实际写一次文件并完成，可能到 B。

**主持人：** 你希望项目下一步做什么？

**U6：** 新增 examples/beginner-attr（Hero 基础 100＋两条加值 20/30＋空集兜底），并在 README 给出 Windows PowerShell 5.1 可直接粘贴的 validate/query/prove 三条命令及预期输出，由一名 U6 背景的用户逐字复跑并记下卡点。

---

## U7 · 交付导向的工作室策划 · 使用者 · C / medium

> **角色定位**：U7「交付导向的工作室策划」（使用者）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**U7：** 我判 C：0.1 的「改规则→查影响→跑回归」已有可用底座（impact 传递依赖实测可用、12 例组合基准可复跑），但「改完能确认为什么变了」（prove 失败 / explain 只是 dry-run / WP4 未产出）与「改动不会静默漏检」（规则改动不触发存档契约、组合基准不在单命令门禁）两处未闭环，交付价值尚未被证明。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**U7：** 以下是我最想让项目方看到的 5 条发现：

1. **「改完是否生效、为什么是这个值」没有工具可核对的证据：analyze.prove 对赋值型规则直接报 E_EVAL_TYPE；名为 explain 的命令实际只做命令可用性 dry-run；WP4 有效值解释未产出。**
   - 证据：实测（只读）：`node src/cli.js query --system docs/research/composition-bench/cases/stacking/system.chalk --content docs/research/composition-bench/cases/stacking/content.chalkc --query "SELECT * FROM EffectiveAtk"` → rows [[1,140],[2,200]]；同一模型 `node src/cli.js prove ... --relation EffectiveAtk --tuple "[1,140]"` → ok:false, code=E_EVAL_TYPE, message=「赋值不得覆盖已绑定变量: atk」。`node src/cli.js explain ... --command attachBuff --args '{"hero":1}' --json`（经 cmd）→ {available:true, bindings:{}, wouldDrawRng:false}；src/cli.js:404-412 把 explain 接到 analyze.explainUnavailable，src/runtime/runtime.js:324-348 只返回 dry-run 可用性。docs/research/ 实测只有 01–13、16 号，无 14/15 号产物（CURRENT_STATE.md:135 亦记文件不存在）。
   - 类型：事实主张；严重度：高
2. **规则改动没有契约拦截：只要不提升 systemVersion，旧存档照常装载，差异要到后续查询或 replay 的 E_SAVE_REPLAY_MISMATCH 才暴露；迁移表为空，没有可用迁移路径。**
   - 证据：docs/spec/CHALK-SPEC-v0.1.md:258 明写「修改规则、静态表或内容包初始行时必须提升 systemVersion……未提升时不会在契约阶段被拦截，差异会在后续查询结果或 save.replay 的 E_SAVE_REPLAY_MISMATCH 中暴露」；src/persist/save.js:221-225 只比对 save.systemVersion 与当前系统版本（schemaVersion 走 212-219 的 E_MIGRATION_REQUIRED）；migrations/chalk-migrations.json 实测为 {"format":"chalk-migrations","version":1,"migrations":[]}。
   - 类型：事实主张；严重度：高
3. **组合基准 12 例不在单命令回归门禁内：run-all 的 14 套件（--with-verify 19 项）不含 composition-bench，是否并入仍待项目负责人决定；因此「改一条规则跑一遍确认没坏」在组合类需求上不成立。**
   - 证据：scripts/run-all.js:23-43 的 SUITES 列表无 composition-bench；docs/research/composition-bench/README.md:5 与 150 明写「不并入 0.1 冻结回归的 19 项计数」「是否并入、何时并入，由项目负责人决定」；实测 `node docs/research/composition-bench/run.js` → COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228（只能手动跑）；CURRENT_STATE.md:181 G1 仍未通过。本轮为只读约束未复跑 run-all，此处以脚本套件清单与 CURRENT_STATE 记录为据。
   - 类型：事实主张；严重度：中
4. **需求→规则没有可核对的中间物：规则元模型无需求 ID 字段，仓库无 REQ 级关联；WP7 要求的 12 例逐例打标未完成；ADR-0021/0022 仍 Proposed、D1/D3/D4/D5 未决，交付给程序的规则结构/存档方案（如 Instance 是否落 SAVE TABLE）仍有返工面。**
   - 证据：`grep 'REQ-|需求编号|traceab' docs/` 无命中；docs/research/16-RULE-DATA-MODEL.md:3 状态 DRAFT，§1 字段表（24-43 行）无需求引用字段，§8 决策点（159-166 行）D1 tie_break 默认值、D3 Composition 表面形式、D4 Instance 落存档、D5 provenance 均未决；docs/research/composition-bench/README.md:148「补 12 例的 WP7 元模型标注（尚未完成）」；CURRENT_STATE.md:142 ADR-0021/0022 仍 Proposed（docs/adr/README.md 汇总行同）。
   - 类型：事实主张；严重度：中
5. **修改影响查询实测可用（沿表→视图→规则传递，并列出受影响约束、操作、命令），但只到静态依赖层，回答不了「改后哪个数值变了」；结合 0.1 无原生组合语义（叠加上限不会自动截断），推演一条「最多 3 层」需求交付至少需改写表/视图/规则→impact→手动跑 bench/run-all→升 systemVersion→口头确认五步；本轮无真实团队，与程序的沟通次数无法实测（推演）。**
   - 证据：实测：`node src/cli.js impact ... --target Buff`（stacking）→ directlyAffected view StackSum，transitivelyAffected rules EffectiveAtk/HasStack；`--target BuffState`（removal-recalc）→ affectedRules EffectiveAtk、affectedOperations AttachBuff/DetachBuff、affectedCommands attachBuff/detachBuff；`--target MutexPair`（mutex）→ affectedConstraints MutexViolation（src/host/api.js:1203-1218）。4 层仍得 140 见上条 query 实测与 docs/research/composition-bench/README.md:108-112（无 cap/刷新/超层阻断）；逐例转换代价见 README 逐例标注（如 add-mul 需 6 条规则）。角色档案 U7 第 11、14-16、18 行（漏更新关联规则的风险、放弃条件、沟通次数为必录项）。全部命令执行后 `git status --porcelain` 仅显示 `?? PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/`，未写盘。
   - 类型：推断；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**U7：** 最强的反方是「应判 B 而不是 C」：0.1 的交付工程底座在同类研究项目里少见地扎实——黄金集 10 用例/106 步双跑字节一致、规范与错误码一致性 514 项、三端一致性 18/18、replay/迁移/并发互斥齐全，statically 我实测 impact 能把 Buff 的改动沿视图追到 EffectiveAtk、把 BuffState 的改动追到约束/操作/命令；12 例基准逐例断言可复跑。这些正构成我要的「改规则→查影响→跑回归」闭环，prove 失败只是已登记的单一缺陷（ADV-0013）、WP4 也在计划内。把「还没接真实用户」折算成「交付价值未证实」，可能低估了它在规则修改/验证这一特定场景已经产生的价值；按 B 的定义（特定规则组织、修改、协作或验证场景中有价值），项目方完全有理由要求上调。

**主持人：** 什么证据会改变你的判断？

**U7：** 若 G4 交付 ≥3 例可读的有效值来源分解、且 prove 对赋值型规则可用（stacking 的 140 能给出 100+10×4 的来源），同时至少 1 个真实工作室用 CHALK 完成一条组合需求（如「最多 3 层」）的需求→规则→impact→回归→存档交接且中途不需要口头转译，我会从 C 上调到 B。若 0.2 落地后组合规则仍要手工 /10000 与多分支兜底、需求变更仍靠人肉定位、prove/WP4 继续缺位，则我对组合类需求会退到 D：回退电子表格+需求文档+Jira+程序实现，只在基础规则与存档/回放/回归这一层留下 CHALK。

**主持人：** 你希望项目下一步做什么？

**U7：** 给项目方的下一步验收动作：在 G4 前用一条只读命令证明「改完能确认」——对 stacking 用例跑 `node src/cli.js prove --system docs/research/composition-bench/cases/stacking/system.chalk --content docs/research/composition-bench/cases/stacking/content.chalkc --relation EffectiveAtk --tuple "[1,140]"`，要求不再返回 E_EVAL_TYPE 且同一次结果能读出 100 + 10×4 的来源分解；未达成前，README 与对外材料不得出现「有效值可解释/可证明」的表述。

---

## D1 · 项目负责人 · 项目答辩 · C / high

> **角色定位**：D1「项目负责人」（项目答辩）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**D1：** 目标与边界不变：本轮只能为工程基线与 WP1 反例清单答辩；组合能力、有效值解释、产品价值均未成立，项目方立场 C（最终交 V4 裁决）。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**high**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**D1：** 以下是我最想让项目方看到的 5 条发现：

1. **答辩边界与目标口径不变：目标仍是让规则成为可组合、可解释的一等数据结构，范围仍限于 L1 证据与 ADR，G3 前不新增语法、不改运行时、不落 IR；在 G1 通过前维持 WP1 不并入 0.1 冻结的 19 项计数。项目方只对“工程基线的文档口径 + WP1 的 12 个反例可复跑”答辩，不确认组合能力、有效值解释与产品价值；立场为 C，最终裁决交 V4。**
   - 证据：docs/CHARTER.md §8（主线与不做）及 §4 边界；docs/CHALK-0.2-PLAN.md 总原则“先证据后语法”与 §2.6 分层；docs/research/composition-bench/README.md:5（不并入 19 项、是否并入由项目负责人决定）；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/OPERATING_WORKFLOW.md §1（G1 未过、G5 冻结）；CURRENT_STATE.md §5。本轮真实只读核验：`git rev-parse --short HEAD` → 1af3a40；`git status --porcelain` → 仅 `?? PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/`（未读其内容）；`node scripts/check-doc-links.js` → `files=100 checked=216 broken=0`；`node scripts/scan-no-game-terms.js` → `files=25 hits=0`；`node --version` → v22.14.0。全量 19/19 本轮未重跑（测试需临时根写盘，遵守只读约束），依据 CURRENT_STATE.md §2.1/§7 的 EVD-0001/0012/0014。
   - 类型：推断；严重度：中
2. **组合能力缺口是真实的：WP1 12 例全部依赖表/视图/规则/约束/操作手工编排，没有一例是 0.1 原生修饰/组合语义；覆盖并列 unsupported（同优先级静默多解），移除重算 partial（无贡献分解），叠加层数仅能表示“每层一行 + SUM”，cap/刷新未证明。**
   - 证据：docs/research/composition-bench/README.md:131-138“关键限制”第 1、4 条，及 :86-90（override-tie）、:108-117（stacking、removal-recalc）逐例判定；本轮 glob 实测 composition-bench/cases 下 12 个案例目录、24 个 system.chalk/content.chalkc 文件；run.js:196 使用 assert.deepStrictEqual、:215 失败置 process.exitCode=1（assert 存在已核验）。12/12 PASS 本轮未重跑（避免临时根写盘），证据来自 EVD-0013 与 README。
   - 类型：事实主张；严重度：严重
3. **G1 未通过、G2/G3 未开始：WP2 的 14-EXTERNAL-COMPARISON.md 与 WP4 的 15-EFFECTIVE-VALUE-EXPLAINABILITY.md 不存在；16 号 L1 仍为 DRAFT，12 例逐例打标未完成，D1/D3/D4/D5 未决；其引用的 ADR-0021/0022 仍为 Proposed（ADR-README 口径为 19 Accepted、3 Proposed）。**
   - 证据：本轮 `git ls-files docs/research/` 无 14-/15-；`git ls-files` 无 .github/、azure-pipelines、.gitlab-ci、Jenkinsfile；glob docs/research/*.md 仅见 01–13、16，无 14/15；docs/research/16-RULE-DATA-MODEL.md:3 标注 DRAFT、§8 列出 D1/D3/D4/D5 为待定/待评；grep 实测 docs/adr/0021-rule-artifact-vs-execution-ir.md:3 与 docs/adr/0022-page-rulebase-structure.md:3 均为“状态：Proposed（待项目方确认）”；docs/adr/README.md:5；CURRENT_STATE.md §3、§4、§7。
   - 类型：事实主张；严重度：高
4. **有效值解释的现有能力不足以支撑 WP4：analyze.prove 对“规则体赋值产生派生值”的规则报 E_EVAL_TYPE（赋值不得覆盖已绑定变量），连证明树都不产生，更不能替代“基础值 + 修饰贡献”的来源分解。**
   - 证据：src/interp/prove.js:203-204（头变量已被绑定后遇 assignment 即 proveErr）与 src/interp/eval.js:496（同错误）；CURRENT_STATE.md §2.7 记录实际调用返回 `ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk`；PROJECT_REVIEW/ADVERSARIAL_EVALUATION/issues/OPEN/ADV-0013_prove-assignment-failure.md:11,27-28,38,79。本轮为源码路径与既有运行记录核验，未重跑该 API 调用。
   - 类型：事实主张；严重度：高
5. **产品价值层没有真实证据：无真实目标用户、无市场/采用/付费/维护成本数据、无真实第三方 MCP 客户端联调；G7/G8/G9 未开始或尚未验证；仓库没有 CI 配置，持续复现仍仅依赖本机 Windows 单环境。**
   - 证据：OPERATING_WORKFLOW.md §1 门禁表 G7/G8/G9（未开始/尚未验证）；CURRENT_STATE.md §4 第 4–5 条；本轮 `git ls-files` 检索 CI 配置文件无结果、glob `.github/**` 无文件。
   - 类型：事实主张；严重度：严重

**主持人：** 你自己这个结论的最强反方论点是什么？

**D1：** 最强反方：0.1 全量回归 19/19、文档链接 216/0、扫描 0 命中且 G0 已收口，WP1 已覆盖 10/10 类、12 例入库，这已证明“语言可执行、规则可检查”的工程底座与“先证据后语法”的方法成立；WP2/WP4 未产出、ADR 未批只是 0.2 起步阶段的正常未完成项，不是能力反证。把尚未到期的研究项算作项目当前价值不足，等于用路线图/时间表代替验收标准，按“工程可信 + 方向成立”应评 B 而非 C。这一反方迫使我承认：C 评的是当前可证实的能力与价值，不是判定路线必然失败；但它不能把“尚未证明”改写成“已证明”。

**主持人：** 什么证据会改变你的判断？

**D1：** 上调到 B 需同时具备：G1 通过（WP7 的 12 例逐例完成 kind/layer/policy/stacking/tier 打标）、WP2 六方案五维对照完成且每条有来源与核对日期；并至少有一项真实用户或外部对照证据，证明同一任务下组合建模成本/可解释性明显优于传统写法。下调到 D 的条件：WP1/WP2 证明 10 类组合的模式绕过代价不低于直接写代码，或真实用户任务持续失败、无留存。仅 ADR 变为 Accepted 或仅修复 prove，都不足以改判。

**主持人：** 你希望项目下一步做什么？

**D1：** 下一轮开工前，D1 以项目负责人身份对 ADR-0021、ADR-0022 出具书面 Accepted 或 Rejected 决定（含日期与理由），记入 decisions/DECISION_LOG.md 并同步 docs/adr/README.md 状态计数；验收：两 ADR 不再处于 Proposed、ADR 状态行与 README 计数一致、16 号草案对两者的引用状态与决定一致，并复跑 `node scripts/check-doc-links.js` 仍为 216/0。

---

## D2 · 规则语言研究者 · 项目答辩 · C / medium

> **角色定位**：D2「规则语言研究者」（项目答辩）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**D2：** 规则五元组与 Definition/Instance/Result 三分作为方向成立，0.1 执行基线可信（项目记录 19/19，本轮只读未复跑；WP1 12 例固定预期 12/12 命中，但 verdict 全部是 pattern/unsupported/partial，不能当原生组合能力）；0.2 的 kind/policy/tier/Instance/关系边尚未形成唯一可判定语义，WP2/WP4 未产出，真实用户与市场证据为零。个人判 C：规则语言与执行路线可保留，产品价值未证实。真实缺口至少三个：kind 多义、跨规则 policy/tier 缺合并规则、Instance/Result 无运行时载体且 analyze.prove 对赋值型规则失败。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**D2：** 以下是我最想让项目方看到的 5 条发现：

1. **`kind` 在项目内有四套不兼容取值，规则语义分类尚未唯一：CHARTER §4 用 `RULE/VIEW/CONSTRAINT/OPERATION` 作 kind 取值，CHARTER §6 又把 Rule Kind 定义为 7 个语义种类；ADR-0022 把 9 个结构种类命名为 kind、把语义种类改叫 role；16 草案用 kind 表示 5 个语义种类（fact/derive/modify/guard/effect）并把 D2 标为已定。五元组与三层划分可保留，但 `Meaning.kind` 必须先收敛为一个经批准的定义。**
   - 证据：证据：[CHARTER.md §4](<../../../../docs/CHARTER.md#L54>)、[CHARTER.md §6](<../../../../docs/CHARTER.md#L90>)；[ADR-0022](<../../../../docs/adr/0022-page-rulebase-structure.md#L34-L35>)（状态：Proposed）、[ADR-0021](<../../../../docs/adr/0021-rule-artifact-vs-execution-ir.md#L19>)（状态：Proposed）；[16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md#L33>) 的 kind 取值、[D2 条目](<../../../../docs/research/16-RULE-DATA-MODEL.md#L160>) 与[验收条件](<../../../../docs/research/16-RULE-DATA-MODEL.md#L172>)。
   - 类型：事实主张；严重度：高
2. **`Composition.policy` 的枚举与全项目 CombinePolicy 词表不闭合：CHARTER §6 为 9 个值（Add/Mul/Max/Min/Override/Mutex/Conditional/Stacking/Lifecycle）；16 为 8 个值（union/add/mul/max/min/override/forbid/mutex），Conditional/Stacking/Lifecycle 分别移到 when/stacking/ttl，forbid 进入 policy；16 内部 §1.1 与 D7 允许 `none`，但 §1 枚举没有 `none`；§5.2 与 WP1 README 使用 `refresh`，§1 的 stacking 枚举没有 `refresh`。术语层未统一，WP7 的“术语与 CHARTER §6 一致”验收条件当前无法满足。**
   - 证据：证据：[CHARTER.md §6 CombinePolicy](<../../../../docs/CHARTER.md#L89>)；[16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md#L36>) 的 policy 枚举、[stacking 枚举](<../../../../docs/research/16-RULE-DATA-MODEL.md#L39>)、[FACT 行](<../../../../docs/research/16-RULE-DATA-MODEL.md#L49>)、[refresh 段](<../../../../docs/research/16-RULE-DATA-MODEL.md#L117>)、[D7](<../../../../docs/research/16-RULE-DATA-MODEL.md#L165>)、[验收条件](<../../../../docs/research/16-RULE-DATA-MODEL.md#L172>)；[composition-bench/README.md](<../../../../docs/research/composition-bench/README.md#L37>) 与[叠加层数](<../../../../docs/research/composition-bench/README.md#L112>)。
   - 类型：事实主张；严重度：中
3. **组合语义缺的是跨规则合并规则，tier/rank 又与数据层优先级对不上。16 把 policy/tier/tie_break 放在单条 Rule 上，却没有定义同一 Subject 多条规则（不同 policy 或不同 tie_break）如何合成；`explicit_rank` 引用的 `rank` 字段在 §1 字段表中不存在；tier 是 Rule 级静态 Int，而 WP1 的 priority/override-tie 把优先级存放在内容数据 `Modifier.priority`。按 §1 现有字段，至少 priority/override-tie/add-mul 无法唯一标注（推演）；若把 add/mul 拆成两条 Rule，“先加后乘”的先后只能由 tier 决定（写进单条规则则绕过组合算子），而 §5.5 只给“低先合成、高覆盖/再合成”而未给出跨 policy 合成函数。不新增语法的模式库路线已有 12 例基础，但 /10000、空集兜底、先加后乘等约定尚未固化为模式库文档。**
   - 证据：证据：[16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md#L36-L38>)（policy/tier/tie_break）、[Instance 字段](<../../../../docs/research/16-RULE-DATA-MODEL.md#L91>)、[explicit_rank](<../../../../docs/research/16-RULE-DATA-MODEL.md#L111>)、[tier 段](<../../../../docs/research/16-RULE-DATA-MODEL.md#L131>)；[priority/system.chalk](<../../../../docs/research/composition-bench/cases/priority/system.chalk#L8-L27>)、[priority/content.chalkc](<../../../../docs/research/composition-bench/cases/priority/content.chalkc#L3>)、[add-mul/system.chalk](<../../../../docs/research/composition-bench/cases/add-mul/system.chalk#L31-L36>)；[composition-bench/README.md](<../../../../docs/research/composition-bench/README.md#L128>) 与[关键限制](<../../../../docs/research/composition-bench/README.md#L133-L135>)；[CURRENT_STATE.md](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md#L180-L181>)（G1 未通过、WP7 打标未完成）。本轮实跑 `node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`，但输出含 override-tie hero1 两解 [300,500]、removal-recalc 100→150→100、stacking 4 层 140，verdict 为 pattern/unsupported/partial。推演：同 Subject 两条规则 policy 分别为 add/mul 且同 tier 时草案无唯一合成结果；若改用 tier 分先后，§5.5 仍未给出跨 policy 的合成函数。
   - 类型：推断；严重度：高
4. **16 对 Definition/Instance/Result 的区分方向成立：Definition 是 Rule 集合，Instance 是当前存档/上下文下激活的规则实例 `{ruleId,subject,sourceRef,stacks,params,lifecycleState}`，Result 是有效值/结论加来源解释树 `{value,contributions,winners,blocked,provenance}`，贡献在 `Result.contributions`；但 0.1 中只有 Definition 与查询结果，Instance 与结构化 Result 尚无运行时载体，D4（是否落 SAVE TABLE）未决。0.1 的 removal-recalc 只把附着状态存成 BuffState 布尔列；本轮复现 `analyze.prove(EffectiveAtk(1,150))` 在内存态 attachBuff 后返回 E_EVAL_TYPE，实际可证的赋值型元组也拿不到证明树。WP4 的来源分解因此没有运行时输入（推演：即使修复 prove，证明树也不等于 contributions 分解）。**
   - 证据：证据：[16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md#L91-L96>)、[移除重算行](<../../../../docs/research/16-RULE-DATA-MODEL.md#L141>)、[D4/D5](<../../../../docs/research/16-RULE-DATA-MODEL.md#L162-L163>)；[removal-recalc/system.chalk](<../../../../docs/research/composition-bench/cases/removal-recalc/system.chalk#L7-L38>)、[content.chalkc](<../../../../docs/research/composition-bench/cases/removal-recalc/content.chalkc#L3>)；[composition-bench/README.md](<../../../../docs/research/composition-bench/README.md#L114-L118>)。本轮命令：`allowWrite:false` 下 `analyze.prove(EffectiveAtk(1,100))` → `{"ok":false,"code":"E_EVAL_TYPE","message":"赋值不得覆盖已绑定变量: atk"}`；内存态 `attachBuff` 后 `analyze.prove(EffectiveAtk(1,150))` → 同一错误；未 save、未写盘（执行后 `git status --porcelain` 无 tracked 变更）。另检索 `src/` 无 `policy|tier|tie_break|stacks|RuleKind|CombinePolicy` 命中，0.1 运行时没有这些 0.2 字段的载体。
   - 类型：事实主张；严重度：高
5. **RelationEdge 的边集、方向和记录形状至少有四套口径，不能作为静态冲突检查与失效传播的唯一依据。CHARTER §4/ADR-0021 是 depends-on/modifies/references/constrains/excludes/overrides/combines-with；ADR-0022 是 depends-on/reads/guards/requires/writes/invokes（0.2 再加 modifies/overrides）且形状为 {type,target}；16 是 depends_on/derives/modifies/overrides/excludes/constrains/combines_with，形状为 {from,to,edge}；`derives` 与 `depends_on` 的方向未定义。**
   - 证据：证据：[CHARTER.md §4](<../../../../docs/CHARTER.md#L57>)；[ADR-0021](<../../../../docs/adr/0021-rule-artifact-vs-execution-ir.md#L28>)；[ADR-0022](<../../../../docs/adr/0022-page-rulebase-structure.md#L41>)；[16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md#L61-L71>) 与[失效传播](<../../../../docs/research/16-RULE-DATA-MODEL.md#L123>)；[probe.js](<../../../../prototypes/page-model/probe.js#L117-L121>) 的 {type,target} 形状。
   - 类型：事实主张；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**D2：** 我判 C 的最强反方是：C 的“语言/技术路线合理”只被 0.1 的执行、确定性与模式复跑（项目既有 19/19，本轮 WP1 12/12）支撑；0.2 的规则结构只有 DRAFT 与 Proposed ADR（E2），而本轮的 kind/policy/tier/Instance/关系边矛盾恰落在研究主线上。把 0.1 的 E3 用来给 0.2 的规则模型背书，等于偷换结论；按证据等级，对 0.2 规则语言层应判 INSUFFICIENT 而非 C。再把 12 例全为手工约定、WP2 外部对照为空计入，D（传统方案更好）也未被排除。因此我的 C 可能偏宽，不是偏严。

**主持人：** 什么证据会改变你的判断？

**D2：** 若下一轮用同一字段表把 12 例（尤其 add-mul/override-tie）逐例唯一标注并通过、kind/policy/tier/rank 的语义落入 Accepted ADR，则 C 的“理论合理”从可能升为有据；但要升到 B，仍需 WP2 对照与一个特定场景的真实用户证据（当前 E4=0）。反之，若 add-mul 在 §1 现有字段下连唯一填法都写不出，规则语言层应判 INSUFFICIENT 而非 C（全局 E 还需多轮同族反例与外部对照）；若后续对照显示传统脚本在这些场景更简单可靠，则应考虑 D。

**主持人：** 你希望项目下一步做什么？

**D2：** 下一轮做一个只读的 G1 打标实验：用 `docs/research/16-RULE-DATA-MODEL.md` §1 现有字段给 WP1 12 例逐例填一行（Identity/Subject/Applicability/kind/layer/policy/tier/tie_break/Instance/Result），先做 `add-mul` 与 `override-tie` 两个最小反例；出现两种合理填法或无法唯一求值就记 WP7 不通过并列出冲突字段。

---

## D3 · 技术架构师 · 项目答辩 · C / medium

> **角色定位**：D3「技术架构师」（项目答辩）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**D3：** 0.1 工程执行可信、技术路线未断，但 0.2 迄今只有研究与基准产出、没有新增运行能力：原生组合=0、Instance/贡献分解=0、prove 对赋值型真值失败、WP2/WP4 未产出、ADR-0021/0022 仍 Proposed，且无真实用户证据。诚实答辩结论为 C；当前只宜走 L1 文档+内存只读投影，Instance 不宜落 SAVE TABLE。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**D3：** 以下是我最想让项目方看到的 5 条发现：

1. **0.1 的规则组合是建模模式而非语言语义：WP1 的 12 例全部由表/视图/规则/约束/操作手工编排（10 pattern、1 partial、1 unsupported），规则组结构也没有 kind/composition 字段；0.2 当前没有可直接调用的组合能力。**
   - 证据：`node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`；判定见 [composition-bench/README.md](<../../../../docs/research/composition-bench/README.md>)；[16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md>) §0/§2.1；[analyzer.js](<../../../../src/sema/analyzer.js>) 第614-621行 ruleGroups 仅含 name/module/arity/columns/rules/deps。自测规模：add-mul 57 行、6 条 RULE、2 个 VIEW。0.1 19/19 取自 [CURRENT_STATE.md](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md>)（本轮未复跑 run-all，因其性能套件会写临时目录）；HEAD 核对为 1af3a40，工作区仅 rounds/ROUND_0002 未跟踪。
   - 类型：事实主张；严重度：高
2. **analyze.prove 对赋值型规则推导出的真值必然在证明搜索阶段报 E_EVAL_TYPE；这是现有实现缺陷，不是输入错误；即便修复，证明树也不等于 WP4 要的『基础值+各修饰贡献』分解。**
   - 证据：只读探针（HEAD 1af3a40）：add 例 `prove(1,150)`、`prove(2,100)` 均 `ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk`；removal-recalc 初始 `prove(1,100)` 失败，`attachBuff` 后 `prove(1,150)` 失败；非真值元组返回 `ok=true proven=false`。根因见 [prove.js](<../../../../src/interp/prove.js>) 第95-108行（按元组头预绑定变量）与第203-204行（赋值禁止覆盖已绑定变量）。
   - 类型：事实主张；严重度：高
3. **存档/重放是组合语义的硬边界：把 Instance 落 SAVE TABLE 或把页指纹写入存档契约都必须升级 format/languageVersion 并补迁移；组合语义一旦改变命令接受/回滚，旧存档 replay 会按规范报 E_SAVE_REPLAY_MISMATCH，而不是自动兼容。**
   - 证据：[save.js](<../../../../src/persist/save.js>) 第9-11行（languageVersion=0.9-r1、formatVersion=1）与第12-19行固定顶层键；[CHALK-SPEC-v0.1.md](<../../../../docs/spec/CHALK-SPEC-v0.1.md>) SAVE-01/SAVE-11、§14.1 与勘误 E-13（改规则/静态表/内容须升 systemVersion；迁移不改写 actionLog，表结构/数据被改后 replay 不一致须如实报 E_SAVE_REPLAY_MISMATCH）；[ADR-0022](<../../../../docs/adr/0022-page-rulebase-structure.md>) 第76行『页指纹写入存档契约（需 save 版本迁移）』。只读探针：removal-recalc 执行 1 条命令后存档 624 字节、顶层键固定、replay 1 步 verified 全 true。
   - 类型：事实主张；严重度：高
4. **性能风险不在小规模查询，而在步数预算与来源集合规模：0.1 现成模式组合的查询极快，但通用组合层必须像现有求值一样计入 tick/evalLimit 并采用确定性排序；否则会绕过 LIM-02 的确定性终止，且默认 200k 步下 10 万行扫描已超限，大规模组合尚未实测。**
   - 证据：只读探针：add-mul 查询 300 次 P50=0.138ms、P95=0.416ms；[eval.js](<../../../../src/interp/eval.js>) 第68-77行 tick；[perf-bench.js](<../../../../tests/perf-bench.js>) 的 7 工作负载、4 项索引/线性回退对照、2 规模档×2 负载与宽松 P95 上限；[CHALK-SPEC-v0.1.md](<../../../../docs/spec/CHALK-SPEC-v0.1.md>) LIM-02/LIM-11。『通用组合层可能退化为二次扫描、大规模未测』为本轮推演，非实测。
   - 类型：推断；严重度：中
5. **按 16 号草案，静态可检查的是 tier 无环、kind/layer 一致、显式 rank 唯一、可静态判定的常量并列；运行期才需要并列取值、cap 刷新与 Instance 的 detach/生命周期——这些字段 0.1 都没有，仍属提案。最小安全增量是选项 A（L1 文档+内存只读投影）；选项 B（运行时组合+Instance 落盘）成本与风险高一个量级，须先有 G3 的 Accepted ADR。**
   - 证据：静态/运行期依据见 [16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md>) §5.1/§5.2/§5.5；[eval.js](<../../../../src/interp/eval.js>) 的 evaluateRules 每次查询重建 derived，0.1 无物化缓存，所以移除后重算本来成立，真正缺的是 Instance 与贡献分解。范围依据 [CHALK-0.2-PLAN.md](<../../../../docs/CHALK-0.2-PLAN.md>) §2.6/§5（L2/L3 后置、G5 冻结、禁落盘执行 IR）与 HOST-01 21 方法只追加；[ADR-0021](<../../../../docs/adr/0021-rule-artifact-vs-execution-ir.md>)/[ADR-0022](<../../../../docs/adr/0022-page-rulebase-structure.md>) 状态仍为 Proposed。成本为推演：A 约 2–5 人日（12 例打标+可选 L2 投影+回归），B 约 2–4 人周起步（解析/分析/求值/存档/迁移/测试）；风险：A 零行为变化但零新能力，B 触及既有 replay 契约。page-model 探针本轮实跑 `RESULT: PASS (checks=19, failed=0)`；WP2/WP4 报告文件当前不存在（Test-Path 均为 False）。
   - 类型：推断；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**D3：** 最强反方：工程证据可能已经足够支撑 B——0.1 的 19/19 回归、12/12 组合基准、19/19 page-model 投影证明它是一台可信的确定性规则解释器与可复用模式库。若目标用户需要的是规则工作台而非语言级修饰，那么『组合未一等化』只是实现路径，不是产品价值缺口；按这个收窄的产品定义，C 是把语言愿景当成了价值标尺。同时我主张 Instance 不落盘，可能恰好否定了用户真正需要的存档能力。

**主持人：** 什么证据会改变你的判断？

**D3：** 上修到 B 需要同时看到：①真实目标用户（非模拟）用 0.1+WP1 模式完成至少两类任务并留存记录；②G3 有 Accepted ADR（模式库或语言构造均可），ADR-0021/0022 转 Accepted；③prove 修复后 WP4 至少 3 例给出可读贡献分解，且存档/replay 不受影响。下修到 D 的条件：组合语义必须改动 0.1 冻结面/存档格式且无可行迁移，或 WP4 只能靠破坏性改动实现。

**主持人：** 你希望项目下一步做什么？

**D3：** 做 D4 只读实验：在 [prototypes/](<../../../../prototypes/>) 新增只读探针（不改 src、不新增存档字段），用现有 Host API 把 removal-recalc 的 2 条规则投影为 Definition/Instance/Result，Instance 仅从 BuffState 表内存重建；验收：`node prototypes/instance-projection/probe.js` 输出 100→150→100 来源分解，save 顶层键不变、replay 1 步 verified 全 true、`node scripts/run-all.js --with-verify` 仍 19/19。默认建议 D4=『Instance 不落 SAVE TABLE』；若必须落盘，先出语言版本升级、迁移与旧档 replay 预期。

---

## D4 · 产品体验负责人 · 项目答辩 · C / medium

> **角色定位**：D4「产品体验负责人」（项目答辩）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**D4：** 0.1 的工程基线与诊断骨架可信，但"首次打开、有效值解释、组合建模"三处用户体验缺口会直接挡住真实任务；没有用户证据，产品价值仍未闭合，判 C。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**D4：** 以下是我最想让项目方看到的 5 条发现：

1. **首次打开示例就会失败：Workbench 系统文件默认值是 main.chalk，而仓库随附 7 套示例（含手册使用的 examples/buy-item）全部叫 system.chalk；Workbench E2E 夹具自建 main.chalk，恰好掩盖了这一点。**
   - 证据：文件 workbench/public/index.html:25（value="main.chalk"）；命令 Get-ChildItem examples 输出 7 套目录，系统文件均为 system.chalk（card: system.chalk + duel.chalkc 等）；tests/workbench/e2e.js:46、347-359（夹具写 main.chalk 并以此打开）；docs/WORKBENCH-MANUAL.md:147 与 210 明写需把默认占位改成 system.chalk，否则打开工作区报 E_ARG_MISSING。
   - 类型：事实主张；严重度：高
2. **界面内没有可发现的学习入口：Workbench 无任何指向手册/帮助的链接，面板编号与布局顺序不一致（1、4、2、3、5、6）；说明只在仓库文档里，且 7 套示例中 4 套没有 README。**
   - 证据：grep workbench/public/index.html：唯一 href 是 /styles.css；h2 顺序为 1.工作区、4.命令控制台、2.对象树、3.查询编辑器、5.解释/影响/证明、6.存档面板；docs/WORKBENCH-MANUAL.md:140-185 为『七步旅程』（界面中不存在第 7 步编号）；命令 Get-ChildItem examples：card、dnd、mud、pokemon 仅有 .chalk/.chalkc、无 README（battle、buy-item、quest 有）。
   - 类型：事实主张；严重度：中
3. **『这个有效值从哪来』是 CHALK 承诺的核心用户任务，但赋值型派生规则只能看到结果、不能证明：查询给出 atk=360，prove 以 E_EVAL_TYPE 失败，Workbench『证明』面板复用同一 analyze.prove，没有来源分解可替代。**
   - 证据：只读核验（HEAD 1af3a40，未写存档、未复跑 19/19）：node src/cli.js query --system docs/research/composition-bench/cases/add-mul/system.chalk --content docs/research/composition-bench/cases/add-mul/content.chalkc --query "SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC" → 1|360、2|300、3|120、4|100，EXIT=0；同模型 node src/cli.js prove ... --relation EffectiveAtk --tuple '[1,360]' → "ERROR E_EVAL_TYPE: 赋值不得覆盖已绑定变量: atk"，EXIT=1；workbench/public/app.js:1568 调 analyze.prove；docs/research/composition-bench/README.md:117、137 与 CURRENT_STATE.md:116-126 记录同一边界。
   - 类型：事实主张；严重度：高
4. **多来源修饰这一最常见建模任务没有原生语义，只能手工搭表/视图/规则，并依赖语言不保证的约定（factor=100、/10000、空集 NOT HasX 兜底）；覆盖并列会静默给出两个有效值，工具内不会提示『这是歧义』。**
   - 证据：docs/research/composition-bench/README.md:131-138（12 例全部依赖表/视图/规则手工编排，无一例是 0.1 原生组合；factor 以 100=1.0 编码、乘积分母按因子数量变化、单因子沿用 /10000 会截断为 1；空集需兜底）、:51 与 :86-90（override-tie 实跑 hero1=[300,500] 两个有效值、判定 unsupported）；docs/CHARTER.md:24（公理 D 标『不达标』：修饰/组合需手工建模，探针约 97 行、/10000 缩放、哨兵兜底）。
   - 类型：事实主张；严重度：高
5. **任务级体验没有可复跑的回归保护：可自动复跑的 Workbench 证据是 HTTP 级 E2E + DOM 契约，真实浏览器点击由临时手测脚本完成且不入库；因此 37/37 全绿与首次打开、错误恢复类问题可以并存。**
   - 证据：docs/WORKBENCH-MANUAL.md:221（无浏览器点击级自动化测试，R5-5 手测脚本不入库）、:224-227 已知限制；docs/WORKBENCH-HANDTEST.md:12、81（Chrome headless 驱动脚本临时、已删除）；tests/workbench/e2e.js 为 HTTP 级且默认夹具 main.chalk；CURRENT_STATE.md:46 报 Workbench E2E 37/37、:53 报 19/19。
   - 类型：推断；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**D4：** CHALK 0.1 对外承诺的边界本来就是『规则引擎 + 类 Navicat 诊断工作台』，不是编辑器；改一次路径、把组合语义留给 0.2 都是已公开边界。硬证据也在：19/19 回归、37/37 Workbench E2E、26 项真实 Chrome 手测、104 个错误码的结构化诊断（code+phase+行列表位+diagnostics）、只读默认与写操作确认门。对已读文档的规则设计者，打开工作区→查询→dry-run→确认→diff→存档/重放这条主线确实能走通；因此按『0.1 冻结面可信』的标准，C 可能偏低，B 也有依据。F3 的 prove 失败只发生在赋值型派生规则上，不排除普通事实型规则（如 Owned(1,1,2)，手测 proven=true）的证明仍然可用；F1/F2 是可用性细节而非能力缺失。

**主持人：** 什么证据会改变你的判断？

**D4：** 若下一轮出现可复跑的任务证据——至少两类目标用户在只读手册之外完成『打开示例→执行 buy→解释 gold 50→30 的来源→改一处规则后重开』，且 F3 的 prove 失败有明确的恢复路径（或提供贡献/来源分解），F4 的隐含约定在工具内被显式提示，我就会从 C 上调到 B；只有 G8 真实用户留下独立成功任务记录时，才具备支持 A 的依据。反之，如果 G7 记录到新手在首次打开或 prove 失败处直接放弃，则维持 C，并应把『可发现性/错误恢复』升为 0.2 的前置阻塞项而非后续优化。

**主持人：** 你希望项目下一步做什么？

**D4：** 下一轮执行一次 G7 前置模拟用户任务并留档：让一名未读手册的规则设计者仅凭 README 启动 Workbench（不预改默认 main.chalk），打开 examples/buy-item，完成『buy(2)→回答 gold 从 50 变 30 的来源→修改一处规则后重开』；验收=保留首次打开的错误码/截图、找到手册所走路径、prove 失败后的实际处置，产出 1 份含命令输出的 RUN 记录与至少 2 张缺陷卡（不改 src、不宣称为市场验证）。

---

## V1 · 实验设计者 · 独立验证 · C / medium

> **角色定位**：V1「实验设计者」（独立验证）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**V1：** 仓库内至今没有任何「CHALK vs 传统工具」的对照实验，C（理论路线可能成立、产品价值未证实）只能维持、不能上移到 B；我给出 EXP-0002（4 例固定输入 + 独立冻结验收表）与 EXP-0003（脚本预演/SIM）作为可立即执行的下一步。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**V1：** 以下是我最想让项目方看到的 5 条发现：

1. **基线可核验且与 CURRENT_STATE 一致：HEAD=1af3a40，工作区只有本轮新增的 rounds/ROUND_0002 目录，Node v22.14.0，WP2/WP4 产物（14、15 号）仍缺失；但 19/19 与 12/12 本轮未由我复跑（run.js 用 allowWrite:true 打开 case 目录、run-all 使用临时根），属引用 EVD-0013/0014，不是本轮实测。**
   - 证据：只读命令（cwd=仓库根）：`git rev-parse --short HEAD` → `1af3a40`；`git status --porcelain` → `?? PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/`；`node --version` → `v22.14.0`；`Get-ChildItem docs\research -File` 列出 01…13 与 16，无 14/15；`Get-ChildItem docs\research\composition-bench\cases` → 12 个目录（add, add-mul, conditional, forbid, max, min, mul, mutex, override-tie, priority, removal-recalc, stacking）。与 PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md:11、:130-139、:174-181 一致。
   - 类型：事实主张；严重度：中
2. **0.2 的并列消解与 tier 语义目前只存在于文档：`E_OVERRIDE_TIE`/`E_TIER_CYCLE` 在 `src/**` 0 命中，ADR-0021/0022 状态行仍为 Proposed。因此本轮任何以「验证 tie_break/tier 是否成立」为目标的实验都不可执行，只能做纸面推演；可实测的只有 0.1 现有语义下的缺口与代价。**
   - 证据：`Select-String -Path src,docs -Recurse -Include *.js,*.md -Pattern 'E_OVERRIDE_TIE|E_TIER_CYCLE'` → 仅 5 处，全在 docs：docs/research/16-RULE-DATA-MODEL.md:110,131,139,166 与 docs/research/composition-bench/README.md:90；src 下 0 处。`Select-String` 两 ADR 的「状态」行 → docs/adr/0021-rule-artifact-vs-execution-ir.md:3 与 docs/adr/0022-page-rulebase-structure.md:3 均为「- 状态：Proposed（待项目方确认）」。对应 ORPERATING_WORKFLOW.md:16（G1 未通过）与 :20（G5 冻结）。
   - 类型：事实主张；严重度：高
3. **现有实验档案里没有任何「CHALK vs 传统工具」的对照计划：plans 只有基线审计，runs 只有基线与 prove 探针，且 METRIC_DEFINITIONS 中「规则模型行数/手工约定数」没有对照分量、「真实用户样本=0」。即：当前既支持不了、也反对不了「相对传统工具更高效」这一核心价值主张。**
   - 证据：`Get-ChildItem PROJECT_REVIEW\ADVERSARIAL_EVALUATION\experiments -Recurse` → EXP-0001-baseline-audit.md；RUN-0001-baseline.md、RUN-0002-prove-probe.md；RESULTS 仅 RESULT-0001-baseline.md。`metrics\METRIC_DEFINITIONS.md:12-13` 的规则模型行数只写探针约 97 行与三案例 41/31/38 行，真实用户样本=0；同文件 :20 明确「不能只用一个指标推出产品价值」。EXP-0001 全文（PLANS\EXP-0001-baseline-audit.md:5）只声明「不验证产品价值」。
   - 类型：事实主张；严重度：高
4. **不能把 `run.js` 的 expected 表当作对照实验验收表：它把 override-tie 已知缺陷（hero1 两个值）写成通过条件，且 benchmark 未并入 run-all（不是门禁）。若沿用，EXP 会把「静默多解」判为 PASS，验收失效。**
   - 证据：docs/research/composition-bench/run.js:87-96 采集 byHero 多值、:143-149 把 expected 写为 `{rows:[[1,300],[1,500],[2,900],[3,100]], byHero:{1:[300,500]}, ambiguousHeroes:['1']}`，:196 assert.deepStrictEqual(actual, expected) 即以缺陷为预期；:55 `createHost({rootDir: dir, allowWrite: true})`；`Select-String scripts\run-all.js -Pattern 'composition-bench'` 0 命中（SUITES 见 :23-42）。README.md:138 亦写明「runner 的 PASS 只表示实际观测符合固定预期，包括把已知缺陷写成预期」。另：`analyze.prove` 对赋值型规则返回 `E_EVAL_TYPE`（RUN-0002-prove-probe.md:45-46），故验收不能用证明树，只能用查询输出与差异判定。
   - 类型：事实主张；严重度：高
5. **本轮交付两个对照实验设计：EXP-0002（可立即执行）固定输入 = composition-bench 的 add(31行)/add-mul(56行)/stacking(31行)/override-tie(41行) 四个 case + 同一内容数据的手写 JavaScript 参考实现，seed=20261228、Node v22.14.0、Windows；验收表运行前冻结且不沿用 run.js：A1 add-mul 输出 [[1,360],[2,300],[3,120],[4,100]]；A2 override-tie 必须唯一值或显式错误码（≥2 值且 ok=true 判 FAIL）且重复 3 次字节一致；A3 若任务书给 cap(3)，第 4 次施加后须 ≤130 或显式拒绝（当前得 140→FAIL）；A4 与 JS 实现输出差异=0。指标：通过用例数/4、模型件计数（表/视图/规则/约束/操作）、隐含约定数（checklist：/10000、空集兜底、priority 唯一、整数截断）、3 项固定变更（加 flat 来源／因子 2→1／新增同优先级来源）的 diff 行数、3 次复跑一致性、返工次数；时间只记录不作结论（操作者是作者）。样本 4 例×2 实现=8 数据点。EXP-0003（脚本预演/SIM）：用仓库外新输入（Hero base 120 + 3 条修饰，避免抄 add-mul 答案）写 30 分钟任务书，从零完成工作区并回答「哪条来源贡献多少」（WP4 探测），验收同 A1 口径、贡献分解允许「无法回答」并记原因；指标为完成率、首次正确耗时、文档查阅次数、求助次数、放弃点、错误数；先 1 次 AI dry-run 只验证脚本可执行与无歧义（标 SIM），再 2 名参与者（1 熟悉 CHALK、1 传统开发背景），两者均不得作为用户证据或宣布 G7/G8 通过。**
   - 证据：输入与规模取自只读清单：`Get-ChildItem docs\research\composition-bench\cases -Recurse -File` → add 31 行、add-mul 56 行、stacking 31 行、override-tie 41 行（system.chalk）；固定内容数据见 add-mul/content.chalkc:2-3（Hero base 100、6 条 Modifier）。验收口径依据 docs/research/composition-bench/README.md:133-138 与 docs/research/16-RULE-DATA-MODEL.md:106-119（当前 0.1 无 tie_break/cap/来源分解）；证据等级按 EVIDENCE_POLICY.md:11-31，EXP-0002 只能产生 E3（特定条件下行为），EXP-0003 的 AI 部分为 SIM。
   - 类型：推断；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**V1：** 最强反方：这组实验对 C→B 的判断几乎没有信息增益，反而拖延主线。理由：①所谓「传统工具」的对照实现仍由项目方自己写、由作者执行，CHALK 侧与 JS 侧出自同一只手，本质是自证，仍停在 E2/E3，无法支持「更高效」；②G1 已有 12 例证据、真正卡住的是 G2 外部对照与 G8 真实用户，再做一个实验只是在已有 3 个反例上重新量化已知缺口；③EXP-0002 的 A2/A3 验收点（并列必须报错、cap 截断）本身就是 ADR-0021/0022 里未获 Accepted 的 D1/D3 决策，实验会在决策未定时提前把某个语义写成验收标准，可能反过来绑死 WP3。

**主持人：** 什么证据会改变你的判断？

**V1：** 若 EXP-0002 由非项目作者（独立实现者）执行、验收表预注册且不沿用 run.js 的预期表，且结果是 0.1 在 4 例上验收通过率低（A2/A3 均 FAIL）、隐含约定 ≥3、3 项变更的 diff 行数不优于手写 JS，则「0.1 已能用模式绕过达到同等表达」的说法应被下调，C 中「理论成立」的部分需要补上「当前 0.1 语言层对组合无贡献」的限定，甚至逼近 D；反之若 0.1 能以不超过手写实现的行数与零隐含约定通过 A1–A4，则现有「模式绕过代价」结论需要修订。另：若实验必须依赖未接受的 D1/D3 才能写出验收标准，则说明正确顺序是先做 G2 外部对照、而不是继续加基准。

**主持人：** 你希望项目下一步做什么？

**V1：** 由项目负责人批准并写入 `experiments/PLANS/EXP-0002-composition-cost.md`（先用一份手工契约固定 A1–A4 验收 JSON 与隐含约定 checklist），下一轮交 V2 以非作者身份执行并产出 RUN-0003；本轮不执行任何写盘或跑测。

---

## V2 · 实验执行者 · 独立验证 · C / medium

> **角色定位**：V2「实验执行者」（独立验证）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**V2：** 执行复核：WP1 基准 12/12 可复跑，但赋值型派生真值的 analyze.prove 全部失败；12/12 PASS 不构成组合能力或可解释性证据，当前只支持 C。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**V2：** 以下是我最想让项目方看到的 5 条发现：

1. **执行基线可复现：HEAD=1af3a40、分支 master、已跟踪工作区无改动；WP1 基准实际运行 12/12 通过、退出码 0，运行未在 .chalk-tmp 或工作区留下新文件。**
   - 证据：命令：Set-Location -LiteralPath 'E:\秘契资料\研究课题\[引擎]DRPG'; git rev-parse --short HEAD → 1af3a40；git log -1 → '1af3a40 2026-12-28 18:15:13 +0800 docs: 补全 WP1 规则组合基准（10 类/12 例）'；git --no-optional-locks status --porcelain → 仅 '?? PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/'（非我创建，我未读取）。命令：node docs/research/composition-bench/run.js → 末行 'COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228'，EXIT=0；.chalk-tmp 目录项 before=0 after=0。按只读约束未运行可能写盘的 node scripts/run-all.js --with-verify，故 19/19 与 216/0 本轮未由我独立复现。
   - 类型：事实主张；严重度：高
2. **analyze.prove 对所有由赋值型规则产生的真值元组均报 E_EVAL_TYPE；假值元组反而返回 ok=true、proven=false。WP1 多个案例 query 显示存在的有效值当前无法生成证明。**
   - 证据：命令：node -e 以 createHost({allowWrite:false}) + workspace.open({systemPaths:['system.chalk'],contentPaths:['content.chalkc'],seed:20261228}) 打开各案例，对 query 返回的 EffectiveAtk 真值元组调 analyze.prove。原始结果：add [1,150] 与 [2,100] → ok=false code=E_EVAL_TYPE；override-tie [1,300] 与 [1,500] → E_EVAL_TYPE；stacking [1,140] 与 [2,200] → E_EVAL_TYPE；removal-recalc query 返回 [[1,100],[2,200]]，[1,100] → E_EVAL_TYPE，而同一工作区的假值 [1,150] → ok=true, proven=false；composition-probe（node docs/archive/phase-reports/composition-probe/run.js 输出 effective attack: [[1,138],[2,80],[3,500],[4,250]]）中 [1,138] → E_EVAL_TYPE。message 为“赋值不得覆盖已绑定变量: atk”。与 CURRENT_STATE §2.7、ADV-0013 一致，但实际触发条件是“真值元组”，假值走 proven=false，失败语义不一致。
   - 类型：事实主张；严重度：严重
3. **WP1 的 12/12 PASS 是“实际输出等于固定预期”的回归，不是组合能力或可解释性门禁；将 PASS 读作“12 项能力已支持”会高估项目。**
   - 证据：docs/research/composition-bench/run.js 第184–200行用 assert.deepStrictEqual 比对写死的 expected，随后对每例打印 PASS；实测第5例输出 byHero "1":[300,500]（两解）同时打印 'PASS: actual matches expected'，其 verdict 为 unsupported。README §关键限制第6条自认 PASS 包含把已知缺陷写成预期。grep 显示 runner 只调用 workspace.open/query.run/command.execute，未调用 analyze.prove/explain，即 12/12 不覆盖有效值可解释性。
   - 类型：推断；严重度：高
4. **WP7 的 12 例逐例元模型打标尚未完成，16 号草案只覆盖 3 个反例；G1 的“模型能标注全部案例”判据未满足。**
   - 证据：docs/research/16-RULE-DATA-MODEL.md §6（第135–143行）仅为覆盖并列/叠加层数/移除重算三反例表；该文件 §9 第2条要求“WP1 全部基准案例能用 §1 五元组要素逐例标注”，当前 12 例（add/mul/max/min/override-tie/mutex/forbid/conditional/stacking/removal-recalc/priority/add-mul）未逐例填表。对这 12 个案例名的 grep 仅命中“三反例”相关 2 处；CURRENT_STATE §7 亦承认“WP7 的 12 例逐例元模型打标…仍未完成”。
   - 类型：事实主张；严重度：高
5. **WP2、WP4 无任何产物文件，ADR-0021/0022 仍为 Proposed；G2/G4 未开始，G3 的决策前置不存在。**
   - 证据：命令：Test-Path -LiteralPath 'docs/research/14-EXTERNAL-COMPARISON.md' → False；'docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md' → False。Select-String docs/adr/0021-rule-artifact-vs-execution-ir.md、docs/adr/0022-page-rulebase-structure.md 均命中“状态：Proposed（待项目方确认）”。docs/CHALK-0.2-PLAN.md WP2/WP4 产物栏上述两文件即其要求产物。
   - 类型：事实主张；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**V2：** 最强反方：这些结论项目方已主动登记（CURRENT_STATE §2.7、EVD-0011、ADV-0013、WP1 README），WP1 的设计目的本来就是暴露 0.1 的缺陷，我做的只是复现已知事实，没有发现隐瞒或伪造；而且 G1–G4 从未宣称通过。因此“prove 全失败”并不能说明项目执行不诚实或路线错误，反而显示其证据纪律，把它作为 C 的下修压力是过度解读。

**主持人：** 什么证据会改变你的判断？

**V2：** 若下一轮（1）analyze.prove 对 WP1 全部 EffectiveAtk 真值元组返回 ok=true 且 proof 非空，并有贡献分解；（2）16 号完成 12 例逐例打标、ADR-0021/0022 转为 Accepted；（3）WP2 六方案对照与 WP4 ≥3 例来源分解交付；（4）取得真实用户任务数据，则我会从 C 上调至 B。反之，若我发现 19/19 回归不可复跑、或文档宣称与实测不符，则下调至 D。

**主持人：** 你希望项目下一步做什么？

**V2：** 下一轮 V2 在只读条件下复测 analyze.prove：用与 F2 相同的 createHost/workspace.open 命令，对 add、override-tie、stacking、removal-recalc 各案例 query 返回的全部 EffectiveAtk 真值元组（约 10 个）逐个调用 analyze.prove，记录 ok/code/proof 节点数；全部 ok=true 且 proof 非空前，WP4 及“有效值可解释”不得标为已验证。

---

## V3 · 证据审查者 · 独立验证 · C / high

> **角色定位**：V3「证据审查者」（独立验证）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**V3：** 证据审查：有条件通过（仅 0.1 工程基线与 WP1 覆盖部分可复现）；项目总体判断 C——理论路线可能成立，产品价值未证实。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**high**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**V3：** 以下是我最想让项目方看到的 5 条发现：

1. **WP1 的 12 例本轮可真实复跑，但 runner 的 PASS 只断言“实测输出＝固定预期”，不验证能力，也不验证 verdict；其中“覆盖并列”的歧义判定还是硬编码。**
   - 证据：本轮命令 `node docs/research/composition-bench/run.js`（Node v22.14.0）输出 `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`，运行前后 `git status` 未变。查看 docs/research/composition-bench/run.js:87-96，`ambiguousHeroes:['1']` 是常量而非从 rows 推导；:142-150 把 unsupported 的两解 `[300,500]` 写为 expected；:196 每例仅一次 `assert.deepStrictEqual`；:197-199 只打印 pattern/unsupported/partial，未断言。README:138 与 EVIDENCE_REGISTER(EVD-0013) 已自认该限制，但“逐例断言通过”不能被读成“0.1 具备组合语义”。
   - 类型：事实主张；严重度：中
2. **按《CHALK-0.2-PLAN》的 WP1 完成判据，WP1 尚未完成：缺逐例源码行数/代价标注、未接入 run-all、WP7 逐例打标未做；“10/10 类别、12 例、逐例断言通过”只是覆盖与可跑性达成。**
   - 证据：docs/CHALK-0.2-PLAN.md:83-84 要求“逐例标注…+ 行数/规则数/视图数/隐含约定清单”“接入回归”以及“WP1 全部基准案例能…逐例标注”；对 docs/research/composition-bench/README.md 搜索“行数”0 命中，只有规则/视图/表数量；CURRENT_STATE.md:181-182 自认 12 例打标未完成、基准未并入 run-all。
   - 类型：事实主张；严重度：中
3. **项目事实基线文档内部口径冲突且未记录当前 HEAD：CURRENT_STATE 的 §7 已写 WP1 10/10、12 例，但 §3/§4 仍写 3/10、3 例；OPERATING_WORKFLOW 仍标本轮为 ROUND_0001。**
   - 证据：`git rev-parse HEAD` → `1af3a40`（提交标题“docs: 补全 WP1 规则组合基准（10 类/12 例）”）。CURRENT_STATE.md:132“只有 3/10 类，3 例”、:138“只有 3 个基准”、:143“WP1 只完成 3/10”与 :176-183 的 §7 相互矛盾；:11 只记 c8b636f/07d27d9，未记录 1af3a40。OPERATING_WORKFLOW.md:113 写“当前轮：ROUND_0001”。
   - 类型：事实主张；严重度：中
4. **`analyze.prove` 对“头变量在规则体部赋值”的规则确实失败：查询能得到有效元组，但证明返回 E_EVAL_TYPE；这构成 WP4 的实质性前置缺口。**
   - 证据：本轮只读复现（removal-recalc 案例，attachBuff 后，Node v22.14.0）：`query.run` 查询 `SELECT hero, atk FROM EffectiveAtk WHERE hero = 1` → `[[1,150]]`；`analyze.prove {relation:'EffectiveAtk',tuple:[1,150]}` → `ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk`；同案例 `[1,100]` 返回 `ok=true proven=false`，说明并非全局崩溃，而是赋值型规则无法被证明。EVIDENCE_REGISTER.md:18（EVD-0011）记录一致，README:117/137 已注明。
   - 类型：事实主张；严重度：高
5. **G0 与仓库状态的可查项真实：文档链接 0 断链、静态扫描 0 命中、07d27d9 提交存在；WP2/WP4 的 14/15 号产物确实缺失，ADR-0021/0022 仍为 Proposed；但 0.1 的 19/19 全量回归本轮未由独立验证方复跑，属未复核。**
   - 证据：`node scripts/check-doc-links.js` → `DOC-LINKS files=100 checked=216 broken=0`；`node scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`；`git show --stat 07d27d9` 可查；`Test-Path docs/research/14-EXTERNAL-COMPARISON.md`、`15-EFFECTIVE-VALUE-EXPLAINABILITY.md` 均为 False；docs/adr/0021、0022 首部均“状态：Proposed（待项目方确认）”；OPERATING_WORKFLOW.md:22-24 记 G7 未开始、G8/G9 尚未验证。19/19 仅见 EVIDENCE_REGISTER.md:21（EVD-0014）；因只读约束（run-all 会创建临时目录），本轮我未运行 `node scripts/run-all.js --with-verify`，该条只能记为待复核。
   - 类型：事实主张；严重度：中

**主持人：** 你自己这个结论的最强反方论点是什么？

**V3：** 项目方可以有力地反驳：本轮所有缺陷都已在 README、CURRENT_STATE、EVIDENCE_REGISTER 与关卡表中主动登记——unsupported 被编码为预期、未并入 run-all、WP7 打标未做、`analyze.prove` 赋值失败、无用户/市场证据、G1 未通过，均未隐藏也未伪称通过。证据审查要抓的是“隐瞒与夸大”，这些材料反而主动给出了对项目不利的结论；因此证据完整性应判“通过”，“WP1 未完成”只是把“有产物”与“通过完成判据”混为一谈，属文档编排问题而非证据造假。再说 0.1 的 19/19、WP1 的 12/12 都是可复跑的真实输出，一个研究阶段项目在 G1 未过时就要求用户/市场证据，是用产品验收标准苛责研究阶段；C 的判断本身也正是项目文档的自我定位。

**主持人：** 什么证据会改变你的判断？

**V3：** 若下一轮出现以下任一情况，我会改变立场：(1) 由 V2 在可写环境复跑 `node scripts/run-all.js --with-verify` 并保留完整 stdout（含 19/19 或失败/超时），与 EVD-0014 一致；(2) 补齐 WP7 的 12 例逐例打标与行数/规则数/视图数/代价清单，并记录 bench 是否并入 run-all 的决策；(3) `analyze.prove` 对赋值型规则修复并有回归断言；(4) 出现至少 2 类模拟用户（含失败/放弃）或真实用户的任务记录。若出现真实场景的可重复优势数据，可上调至 B；若用户任务显示高放弃率或传统方案显著更优，则下调至 D/E。

**主持人：** 你希望项目下一步做什么？

**V3：** V2 在允许写盘的隔离环境中复跑 `node scripts/run-all.js --with-verify`，记录 HEAD 1af3a40 与完整 stdout，与 EVD-0014 逐项对照；若结果不一致，立即开问题卡并暂停对外引用“19/19”。

---

## V4 · 最终裁决者 · 独立验证 · C / medium

> **角色定位**：V4「最终裁决者」（独立验证）。

**主持人：** 请先用一句话给出你此刻对项目的判断。

**V4：** 0.1 工程基线可信、WP1 组合基准 12/12 真实可复跑；但组合语义仍靠手工模式、ADR 未决、WP2/WP4 缺失、无用户/市场证据。判 C（路线可能成立，产品价值未证实），未达 A/B，也不足以判 D/E。

- 裁决：**C — 理论路线可能成立，产品价值未证实**
- 置信度：**medium**

**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。

**V4：** 以下是我最想让项目方看到的 5 条发现：

1. **仓库锚点与公布事实一致：HEAD 为 1af3a40，工作区除本轮未跟踪目录外干净，可作为独立核验的稳定基准。**
   - 证据：在仓库根执行 `git rev-parse --short HEAD` → `1af3a40`；`git status --porcelain` → `?? PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/`。这与 [CURRENT_STATE.md](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md>) 中"审计时"的 c8b636f 不矛盾。本轮未读取 rounds/ 下任何报告，也未读取其他角色本轮输出。
   - 类型：事实主张；严重度：低
2. **WP1 的 10/10 计划类别、12 例逐例断言可真实复跑通过；同时证明 0.1 仍无原生并列消解——runner 的 PASS 把"静默两解"写成固定预期，记录的是已知缺陷而非语言能力。**
   - 证据：`node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`；override-tie 实际输出 `rows=[[1,300],[1,500],[2,900],[3,100]]`、`ambiguousHeroes:["1"]`；mutex 冲突返回 `E_INVARIANT`；removal 输出 100→150→100。另 `node scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`；`node scripts/check-doc-links.js` → `DOC-LINKS files=100 checked=216 broken=0`。详见 [composition-bench/README.md](<../../../../docs/research/composition-bench/README.md>)。
   - 类型：事实主张；严重度：中
3. **0.2 主线的上游决策仍未收口，且 G2/G4 的必需产物不存在：ADR-0021/0022 仍是 Proposed，14/15 号研究文件缺失，16 号仍为 DRAFT。**
   - 证据：`Select-String` 查两份 ADR → 均为 `状态：Proposed（待项目方确认）`；`Test-Path docs/research/14-EXTERNAL-COMPARISON.md` 与 `15-EFFECTIVE-VALUE-EXPLAINABILITY.md` 均为 `False`；`glob docs/research/**/*.md` 不含 14/15。对照 [CHALK-0.2-PLAN.md](<../../../../docs/CHALK-0.2-PLAN.md>) 的 WP2/WP4 与 [16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md>) 的状态字段。
   - 类型：事实主张；严重度：高
4. **`analyze.prove` 对赋值型规则产生的派生值确实失败；0.1 目前无法为"有效攻击力"这类派生值给出证明路径，直接压住 WP4 有效值解释。**
   - 证据：对 add 案例内联调用 Host：`host.invoke('analyze.prove',{workspaceId,relation:'EffectiveAtk',tuple:[1,150]})` → `{"ok":false,"code":"E_EVAL_TYPE","message":"赋值不得覆盖已绑定变量: atk"}`（Node v22.14.0）。与 [CURRENT_STATE.md](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md>) §2.7 一致；[composition-bench/README.md](<../../../../docs/research/composition-bench/README.md>) 第 10 例也标注该风险。
   - 类型：事实主张；严重度：高
5. **现有证据只成立"工程基线可信 + 路线自洽 + 组合能力仍是模式绕过"，不支持 A/B/D；"规则即数据"的理论路线尚可，但产品价值与相对传统方案的优越性都未验证，故独立裁决为 C；WP1 的 runner PASS 也不能把组合语义问题改为 RESOLVED。**
   - 证据：无真实用户与市场证据（[CURRENT_STATE.md](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md>) §4 第 4 条、[OPERATING_WORKFLOW.md](<../../../../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/OPERATING_WORKFLOW.md>) G7–G9 均"未开始/尚未验证"）；WP2 无外部对照，无法支持 A/B/D；WP4 未产出且 prove 失败。受只读约束我**未**重跑 `node scripts/run-all.js --with-verify`（会创建测试临时根），因此 19/19 采用本轮给定事实与项目记录，不作为我独立复跑结果；我独立复跑的是 runner、静态扫描和链接检查。
   - 类型：推断；严重度：高

**主持人：** 你自己这个结论的最强反方论点是什么？

**V4：** 最强反方论点指向 E 而非 D：[CHARTER.md](<../../../../docs/CHARTER.md>) §2 自己把公理 D（贴合人的思维）的 0.1 现状写成"不达标"——多来源修饰/组合必须靠表、视图、哨兵兜底和 `/10000` 缩放手工编排（[composition-bench/README.md](<../../../../docs/research/composition-bench/README.md>) "关键限制"第 1、2 条）。如果产品价值的主要载体本身就是组合语义，而 0.1 交付后仍只能模式绕过，则"理论可能成立"的 C 可能是偏宽容的表述，核心方向应重审。另一反方是 D：传统代码更直接，但项目尚无 WP2 对照实验，我不能在没有对照数据时判 D。

**主持人：** 什么证据会改变你的判断？

**V4：** 若两类以上真实用户在组合/维护任务中完成并偏好 CHALK，且 WP2 外部对照显示其成本或正确率优于 Dota 2 Modifier、Drools、传统代码等，可从 C 升 B；再出现留存/付费证据可升 A。若 WP1/WP2 显示组合只能靠新增语法继续把手工约定推给使用者，或受控对照显示传统方案在正确率与成本上显著更好，应改判 E 或 D。仅把 ADR-0021/0022 与 D1/D3/D4/D5 收口、补全 12 例标注，只能加强 C 的理论前提，不能跳过用户证据升 A。

**主持人：** 你希望项目下一步做什么？

**V4：** 项目方在下一轮补齐 [16-RULE-DATA-MODEL.md](<../../../../docs/research/16-RULE-DATA-MODEL.md>) 的 WP1 12 例逐例元模型对照表：每例填 `kind/layer/policy/tier/stacking/ttl/Instance/Result`，并附 `node docs/research/composition-bench/run.js` 复跑 12/12 的记录；验收标准 = 12 行全部非空且能对应到 `docs/research/composition-bench/cases/` 的案例目录。在该表完成前，G1 保持未通过，组合语义相关问题不得自判 RESOLVED。

---

## 说明

- 本文件由 `tools/build-dialogues.js` 从角色 JSON 生成，便于阅读；原始可核对记录仍是 `roles/*.json`。
- 22 个角色没有互相辩论；V4 的跨角色正式裁决另行完成，见 `V4_FORMAL.md`。
- 22 个角色均为 AI 模拟（SIM），不是真实用户或外部独立评审；真实用户证据仍为 0。
