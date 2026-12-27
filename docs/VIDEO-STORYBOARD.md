# 分镜表 · 《重新思考游戏开发：一种面向游戏规则的声明式语言》

- 成片：`video/chalk-documentary-1080p.mp4` · 1920×1080 · 30 FPS · H.264 (High, yuv420p) + AAC 48 kHz 立体声 · 时长 20:00（1200.00 s，36000 帧）
- 表格列：时间码 / 镜头 ID / 章节 / 旁白（字幕同文）/ 屏幕内容（来自 script.js 的 shot）/ 动效与状态变化（场景实现要点）/ 依据（源码或实跑输出；`#2` 表示同一场景的第二段状态 `p.stage`）
- 动效约定：`S.seg(t, a, b)` 缓入缓出；金色 = 关键证据/结论，青色 = 规则与求值，红色 = 错误与约束，绿 = 通过/提交，紫 = 分析/证明

## 00 · 冷开场（00:00 – 00:36）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 00:00.000 – 00:12.960（13.0s） | `o1` | 每一条游戏规则，最终都要变成机器能执行的指令。可是规则本身，能不能就是一种语言？ | 黑场淡入：细网格浮现，一行 DSL 文本从右侧写入；标题「CHALK」逐字点亮，下方副标题展开。 | 三段递进：金色渐变大标题 CHALK（0.2s）→ 中英副标题 → 四交付物 chips → `DSL → INTERPRETER → GAME RUNTIME` 三骨架；背景有极淡的真实 system.chalk 代码行缓慢漂移 | video/scenes/open.js · 片名与三骨架；代码底纹取自 examples/battle/system.chalk |
| 00:12.960 – 00:24.350（11.4s） | `o2` | 这是 CHALK —— 一门为游戏规则而设计的声明式语言，以及它的解释器、工作台和 AI 接口。 | 标题定格；四个交付物标签（语言 / 解释器与运行时 / Workbench / MCP）依次落位。 | 三段递进：金色渐变大标题 CHALK（0.2s）→ 中英副标题 → 四交付物 chips → `DSL → INTERPRETER → GAME RUNTIME` 三骨架；背景有极淡的真实 system.chalk 代码行缓慢漂移 | video/scenes/open.js · 片名与三骨架；代码底纹取自 examples/battle/system.chalk |
| 00:24.350 – 00:36.370（12.0s） | `o3` | 这是一次关于它如何被设计、如何被解释、又如何把规则变成游戏系统的完整讲述。 | 背景浮现三段式骨架「DSL → Interpreter → Game Runtime」；镜头推入，切入第一章。 | 三段递进：金色渐变大标题 CHALK（0.2s）→ 中英副标题 → 四交付物 chips → `DSL → INTERPRETER → GAME RUNTIME` 三骨架；背景有极淡的真实 system.chalk 代码行缓慢漂移 | video/scenes/open.js · 片名与三骨架；代码底纹取自 examples/battle/system.chalk |

## 01 · 问题的产生（00:36 – 02:10）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 00:36.370 – 00:52.690（16.3s） | `c1-1` | 先从一个熟悉的场景开始：做一款回合制角色扮演游戏。角色有生命、法力、攻击、防御；有技能、装备、战斗、升级、商店，还有存档。 | 中心节点「RPG 规则」向外长出七个系统节点（属性/技能/装备/战斗/升级/商店/存档），连线带数据流光点。 | 中心节点「RPG 规则系统」先亮，7 个卫星节点（属性/技能/装备/战斗/升级/商店/存档）按 0.12s 间隔弹出，虚线连接上有流动光点；底部结论条最后出现 | 第 1 章：七个模块围绕「RPG 规则系统」 |
| 00:52.690 – 01:09.760（17.1s） | `c1-2` | 在传统做法里，这些规则写成了程序。角色释放火球，程序依次检查：轮到谁了，目标还活着吗，法力够不够，伤害怎么算，血怎么扣，下一个行动的是谁。 | 右侧出现命令式函数体，左侧流程节点逐个被点亮高亮；下方计数器显示「关联检查点 6」。 | 左侧 6 步命令式代码逐行揭示，右侧步骤清单同步打勾，已耦合检查点计数器递增（数字由 0 起） | 第 1 章：命令式脚本示意（非本仓库代码，仅作反例） |
| 01:09.760 – 01:27.040（17.3s） | `c1-3` | 规则和代码于是长在了一起。改一个公式要翻遍调用它的地方，改一条规则要同步改文档；策划脑子里的规则，和程序真正执行的规则，会一点点分叉。 | 左右两栏「规则说明」与「实现代码」并排；一次改动产生涟漪，右侧多处文件同时闪烁；随后两栏文字开始错位、变红。 | 左侧设计文档写「攻击 + 24 − 防御」，右侧 4 个文件逐个出现，其中 ui.js 显示「攻击 + 24 − 防御」以外的实现，红色差异框点亮 | 第 1 章：设计文档与 ui.js 的偏移（示意） |
| 01:27.040 – 01:42.820（15.8s） | `c1-4` | 更难的是复用。下一款游戏还是回合制，只是伤害公式、行动顺序变了——底层逻辑却几乎要重写一遍，因为规则从来没有被单独拿出来过。 | 三张游戏卡纵向排列，每张内部都有克隆出来的同类模块（战斗/背包/存档）；重复块被红色标注，最后汇成「复制 · 分叉 · 重写」。 | 三张 GAME 卡片并列弹出，每张内部都有被复制的模块（背包/任务/战斗），复制箭头依次画出，卡片边缘出现重复副本 | 第 1 章：模块复制示意 |
| 01:42.820 – 01:56.520（13.7s） | `c1-5` | 注意，这不是程序员不够努力。问题在于，游戏规则是一种知识，而它被困在了一种只适合描述计算的媒介里。 | 一张写满规则的「设计文档」被关进标着「代码」的玻璃框里；文档上的公式与代码行互相拉扯、变灰。 | 玻璃框内的设计文档被周围代码行围住，框体透明度随 t 加深，说明文档读不到执行态 | 第 1 章：设计文档被代码围住（示意） |
| 01:56.520 – 02:10.890（14.4s） | `c1-6` | 所以我们换一个问题：如果游戏规则本身，就是一份能被机器读懂、检查、执行的精确描述，会怎么样？ | 全屏问题文字逐字浮现；问号裂开，露出三个关键词：可读 · 可查 · 可执行。章节转场。 | 核心问题分三行出现：可读 / 可查 / 可执行，底部金色结论条 | 第 1 章：核心问题（可读 / 可查 / 可执行） |

## 02 · 为什么是专用语言（02:10 – 04:01）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 02:10.890 – 02:22.940（12.0s） | `c2-1` | 这样的语言，叫领域专用语言，DSL。它不追求什么都能写，它只把一类问题，说到足够精确。 | 「通用语言」大圆与「领域语言」小圆对比；小圆聚焦到「游戏规则」，外圈灰化。 | 左栏通用语言（C/Java/JS）与右栏 DSL 例子对照，CHALK 行以金色高亮；右下「受限·精确·可检查」 | 第 2 章：通用语言 vs 领域专用语言 |
| 02:22.940 – 02:40.080（17.1s） | `c2-2` | 最好的参照是 SQL。查数据时，我们不写循环、不写指针，只声明：从哪张表取，按什么条件筛，怎么排序、怎么分组。至于怎么做到，交给数据库。 | 顶部一条 SELECT 语句；下方关系代数流水线（扫描→筛选→连接→排序→结果行）自动运转，语句片段与流水线阶段用连线对应。 | SELECT 语句 → 读取表 → 筛选 → 排序 → 投影 → 结果表，五段流水线依次点亮，光点沿链路移动；左侧 Item 表两行数据，右侧结果表逐行浮现 | 第 2 章：SQL 的声明式管线（读表→筛选→排序→投影→结果） |
| 02:40.080 – 02:55.980（15.9s） | `c2-3` | CHALK 借的就是这种分工。你不写游戏循环，而是声明：世界由哪些表构成，哪些关系成立，哪些变化被允许。至于怎么执行，交给解释器。 | 四块声明（TABLE / RULE / CONSTRAINT / OPERATION）对齐四个含义（结构 / 推论 / 约束 / 事务），再统一汇入「解释器」。 | 四行 TABLE / RULE / CONSTRAINT / OPERATION 依次从左滑入，右侧「解释器」竖栏常亮；每行写出它在 CHALK 里的含义 | 第 2 章：TABLE / RULE / CONSTRAINT / OPERATION 对应表 |
| 02:55.980 – 03:14.550（18.6s） | `c2-4` | 传统程序告诉计算机怎么做：输入、判断、循环、修改、输出。声明式规则告诉计算机世界是什么样：结构、推论、约束、事务。这是两种完全不同的思考方式。 | 上下两条轨道：上轨命令式（输入→判断→循环→修改→输出）滚动经过；下轨声明式（结构→推论→约束→事务）稳定成形，二者并置对比。 | 上轨命令式（步骤、赋值、循环）灰色向前，下轨声明式（事实、规则、约束）金色稳定；两条轨道对比光点速度 | 第 2 章：命令式（怎么做）vs 声明式（是什么） |
| 03:14.550 – 03:32.240（17.7s） | `c2-5` | 这里有三个必须分开的东西：规则、内容、运行时。规则定义系统怎么运转；内容提供这个世界里具体有什么；运行时只提供通用执行能力，它不认识任何玩法。 | 三层水平剖面：规则（system.chalk）/ 内容（content.chalkc）/ 运行时（Runtime）；层间有明确边界线与「不越界」标记。 | 规则 / 内容 / 运行时三层堆叠，边界标注移到右侧右对齐并加 ▼；引擎层被红框标出「引擎不认识」 | 第 2 章：规则 / 内容 / 运行时 三层与引擎边界 |
| 03:32.240 – 03:46.940（14.7s） | `c2-6` | 所以 CHALK 不是配置格式。配置描述数据；它描述的是规则本身——什么条件成立，什么变化被允许，违反什么就不许提交。 | 左侧 JSON 配置块被打叉并淡出；右侧淡入 RULE / CONSTRAINT / EFFECTS 三段真实代码，关键词高亮。 | 左侧 JSON 配置被划叉；右侧三段真实 CHALK（RULE / CONSTRAINT / EFFECTS）逐段展开 | 第 2 章：不是配置文件（真实 RULE / CONSTRAINT / EFFECTS 片段） |
| 03:46.940 – 04:01.600（14.7s） | `c2-7` | 它也不是脚本语言的语法糖。规则里没有函数调用，没有循环，没有副作用；它只有声明，以及这些声明之间可检查的关系。 | 一行行命令式关键字（for / while / function / return / try）被逐一抹去；留下的只有 RULE / CONSTRAINT / OPERATION / COMMAND 四个词。 | for / while / function / return / try / class / let 逐条划掉（红线生长），留下 TABLE / RULE / CONSTRAINT / OPERATION 四个声明词 | 第 2 章：不是脚本语言（没有 for/while/function/return/try/class/let） |

## 03 · 认识这门语言（04:01 – 07:18）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 04:01.600 – 04:15.160（13.6s） | `c3-1` | 先看数据。CHALK 有两种表：TABLE 是静态表，像图鉴和配置，只在装载时来自内容，运行期只读，也不进存档。 | TABLE Character 表卡展开：列名、类型、主键；右侧三枚徽标「内容包装载 / 运行期只读 / 不进存档」。 | stage 1：TABLE Character 列逐行出现（id/name/max_hp/max_mp/atk/def/speed），三个徽标说明「内容包装载」「运行期只读」「不进存档」；stage 2：右侧 SAVE TABLE PlayerCharacter 出现，底部居中 chip「两个物理命名空间」 | examples/battle/system.chalk · TABLE Character / SAVE TABLE PlayerCharacter |
| 04:15.160 – 04:28.660（13.5s） | `c3-2` | SAVE TABLE 是存档表，会被操作改写，也会被保存下来。同一个世界里，这两种表是物理上分开的两类东西。 | 第二张表 PlayerCharacter 展开；两张表分列左右，中间出现一道分隔与「两个物理命名空间」标注。 | stage 1：TABLE Character 列逐行出现（id/name/max_hp/max_mp/atk/def/speed），三个徽标说明「内容包装载」「运行期只读」「不进存档」；stage 2：右侧 SAVE TABLE PlayerCharacter 出现，底部居中 chip「两个物理命名空间」 | examples/battle/system.chalk · TABLE Character / SAVE TABLE PlayerCharacter |
| 04:28.660 – 04:42.810（14.1s） | `c3-3` | 内容是另一份文件，扩展名 chalkc。它只有表名和行，没有规则、没有命令。同一套规则换一份内容，就是另一个世界。 | content.chalkc 的头部与若干行数据；行被拆成值块飞入对应表；底部切换内容包「battle → content-mp → content-finish」，表行随之改变。 | content.chalkc 三份变体（battle / mp / finish）以卡片并列，Slime hp 依次为 40 / 50 / 33，突出「只改数据、不改规则」 | examples/battle/content.chalkc / content-mp.chalkc / content-finish.chalkc |
| 04:42.810 – 04:56.970（14.2s） | `c3-4` | 接下来是规则。RULE 不改变世界，它声明一种关系：哪些元组成立。你可以把它理解成一张永远最新、但只读的虚拟表。 | RULE CanUseSkill 源码居中；头部、目标列表、比较三类元素用括线标注；右侧「只读 / 只推 / 不改」印章落下。 | RULE CanUseSkill 源码逐行高亮：头原子、三个表原子、七个比较分别标注含义 | examples/battle/system.chalk · RULE CanUseSkill |
| 04:56.970 – 05:17.390（20.4s） | `c3-5` | 读一条规则，不是从上到下执行，而是：找出让右边所有目标同时成立的绑定。这张 CanUseSkill 把五张表连起来，再要求：模式是行动阶段，施法者是当前行动者，双方存活，法力足够。 | 五个表原子依次亮起并入栈，变量名用颜色连线到同一绑定；比较目标逐条打勾；最终在右侧推出 (1, 2, 1) 与 (1, 2, 2) 两行结果。 | 按 5 组高亮推进：BattleState / 施法者 / 目标 / Skill，右侧变量绑定表同步填值；7 条比较逐条打勾，最后推出 `CanUseSkill = {(1,1,2,1),(1,1,2,2)}` | 实跑 query：CanUseSkill = (1,1,2,1), (1,1,2,2) |
| 05:17.390 – 05:35.510（18.1s） | `c3-6` | 伤害规则写了两条。同名同元数的规则取并集：基础伤害等于攻击加威力减防御；大于零就取原值，否则保底一点。没有 if，没有 else——两条规则，两条条件。 | 上下两条 Damage 子句，各自的条件与结论高亮；两条箭头汇入右侧并集结果表（八行伤害值）。 | 两条 Damage 子句并列，中间 ∪ 符号亮起，下方 8 行结果表按 actor×target×skill 逐行展开（37/27/43/33/29/19/35/25） | examples/battle/system.chalk · 两条 Damage 子句；实跑 8 行 |
| 05:35.510 – 05:51.150（15.6s） | `c3-7` | CONSTRAINT 说出绝不允许发生的事。这里只有一句：任何角色的生命值小于零，就是违反。它不需要你记得在哪里检查，每次提交引擎都会验证。 | CONSTRAINT HpNonNegative 卡片居中；左侧「hp < 0 → 禁止」图示；右侧一枚盾牌，提交闸门处逐一校验。 | HpNonNegative 卡片 + 盾牌图标；提交闸门前三格演示 hp=7 通过、hp=0 通过、hp=−3 触发 E_INVARIANT 回滚 | examples/battle/system.chalk · CONSTRAINT HpNonNegative；实跑 hp=7 / 0 / −3 |
| 05:51.150 – 06:06.550（15.4s） | `c3-8` | 规则的右边是目标：表原子、比较、赋值、否定、子查询。变量要么被正原子绑定，要么由赋值算出；否定不能引入新变量。 | 五类目标做成五张卡片（原子 / 比较 / 赋值 / 否定 / 子查询）排开；下方「三阶段」条：正原子 → 赋值 → 比较与否定。 | 五类目标（规则/约束/操作/命令/查询）横排，三阶段求值（正原子不动点 → 赋值不动点 → 比较与否定）依次点亮 | 语言规范：规则 / 约束 / 操作 / 命令 / 查询 五类目标与三阶段求值 |
| 06:06.550 – 06:20.510（14.0s） | `c3-9` | 分工在语义上就定死了：规则只读、只推、不改；约束只在事务的检查点生效；操作是唯一能改写世界的地方。 | 三块面板：RULE（读取世界）、CONSTRAINT（否决提交）、OPERATION（改写世界）；权限标签与箭头清晰分开。 | 三栏透视：RULE 只读 / CONSTRAINT 只能否决 / OPERATION 才能写；箭头方向区分读与写 | 语言规范：RULE 读、CONSTRAINT 否决、OPERATION 写 |
| 06:20.510 – 06:37.730（17.2s） | `c3-10` | 最后是 OPERATION，一次事务。REQUIRES 写前提；WHERE 算中间值，随机数只允许出现在这里；EFFECTS 写世界怎么改：扣法力、扣血、把行动权交给下一个人。 | UseSkill 操作三区着色：REQUIRES / WHERE / EFFECTS；每区右侧伸出注释箭头；RANDOM 用金色锁标记在 WHERE 区。 | OPERATION UseSkill 逐段展开：参数签名、REQUIRES 7 条、WHERE 2 条赋值、EFFECTS 3 个 set；右栏三块说明 | examples/battle/system.chalk · OPERATION UseSkill |
| 06:37.730 – 06:49.510（11.8s） | `c3-11` | 如果前提不成立，这次操作不会抛异常，而是返回不可用，并告诉你卡在第一条不满足的目标上。 | REQUIRES 逐条检查动画：通过的打勾，第一条失败的变红并放大；右侧输出 UNAVAILABLE 与 failedGoal。 | REQUIRES 第一条 CanUseSkill 失败（红叉），右侧终端输出 UNAVAILABLE + failedGoal，其余 6 条不再求值 | 实跑 dry-run use_skill(1,2,1,1)：UNAVAILABLE，failedGoal = CanUseSkill(...) |
| 06:49.510 – 07:03.030（13.5s） | `c3-12` | COMMAND 是它对外的名字。玩家说 use_skill，映射到操作 UseSkill；它没有执行体，只有参数的一一映射。 | 左「use_skill(battle, actor, target, skill)」→ 右「UseSkill(battle, actor, target, skill)」四条参数线连缀；下方注明「无执行体」。 | 四个参数 chip 在左右两块之间水平飞过箭头（一一映射），COMMAND 无执行体；右侧显示映射结果 | examples/battle/system.chalk · COMMAND use_skill -> UseSkill（无执行体） |
| 07:03.030 – 07:18.740（15.7s） | `c3-13` | 把这些放在一起，就是一条技能释放的完整规则：谁可以用、打多少、什么结果不允许、世界怎么改变。没有一行过程式代码。 | 蓝图四象限拼合：谁能用(CanUseSkill) / 打多少(Damage×2) / 什么不允许(HpNonNegative) / 怎么改(UseSkill EFFECTS)；再与源码列并置。 | 四格蓝图：谁能用（规则）/ 打多少（规则）/ 什么不允许（约束）/ 怎么改（操作）；底部「0 行过程式代码」 | 第 3 章：四格蓝图（谁能用 / 打多少 / 什么不允许 / 怎么改） |

## 04 · 解释器如何工作（07:18 – 11:55）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 07:18.740 – 07:33.350（14.6s） | `c4-1` | 现在看执行。先说清楚一个设计决定：CHALK 没有编译器，也不生成字节码或任何中间产物。它装载之后，直接解释。 | 完整链路 Source → Lexer → Parser → AST → 语义分析 → 装载模型 → 解释器 → 运行时 → 状态；上方幽灵节点 Compiler / IR / Bytecode 被划掉，角落标注 ADR-0001。 | 幽灵 Compiler / IR 框被划叉；主链路 7 节点（tokenize → Parser → analyzeSystem → 内存模型 → Runtime → eval）依次点亮，括注装载期 / 运行期 | ADR-0001 / 规范 C1：tokenize → Parser → analyzeSystem → 内存模型 → Runtime → eval |
| 07:33.350 – 07:48.260（14.9s） | `c4-2` | 第一步，词法分析。源码被切成一个个记号：关键字、标识符、字面量、运算符。每个记号都记着它来自哪一行、哪一列。 | 源码行下方扫过一道光带，切出彩色记号块；记号块飞到下方，变成带 type / value / line:col 的卡片。 | stage 1：扫描光带扫过源码 `RULE Damage(...) { raw = atk + power - def }`，20 个记号卡（类型/词素/行:列）两行 10 列依次弹出；stage 2：48 关键字网格 + 5 种值类型 + 三种注释 + 「没有 NULL」红 chip | src/core/lexer.js tokenize()；48 个关键字、5 种值类型、3 种注释 |
| 07:48.260 – 08:01.510（13.3s） | `c4-3` | CHALK 的关键字只有四十八个，大小写敏感；整数必须落在安全范围里，浮点是双精度，没有空值，注释有三种写法。 | 记号卡片收拢成三组：关键字 48 / 字面量（Int 安全范围、Float、String）/ 注释三种；右侧「无 NULL」提示。 | stage 1：扫描光带扫过源码 `RULE Damage(...) { raw = atk + power - def }`，20 个记号卡（类型/词素/行:列）两行 10 列依次弹出；stage 2：48 关键字网格 + 5 种值类型 + 三种注释 + 「没有 NULL」红 chip | src/core/lexer.js tokenize()；48 个关键字、5 种值类型、3 种注释 |
| 08:01.510 – 08:17.510（16.0s） | `c4-4` | 第二步，语法分析。递归下降，把记号流组装成抽象语法树。表、规则、约束、操作，每一种声明都变成有结构的节点。 | 记号流进入解析器；AST 自顶向下逐层长出：System → RuleDecl → Head / Body → Atom / Compare；嵌套深度上限 200 的护栏标记。 | 记号流向上汇聚成 Parser，右侧 AST 树自顶向下展开（System → RuleDecl → Head / Body → Atom×3 / Assign / Compare），标注嵌套深度上限 200 | src/core/parser.js（递归下降，嵌套深度上限 200）· RULE Damage 的 AST |
| 08:17.510 – 08:32.230（14.7s） | `c4-5` | 第三步，语义分析，也是最重的一步。名字与类型是否一致，变量是否都被绑定，否定是否安全，规则体里有没有无法收敛的算术。 | 六项检查清单逐条打勾（重名/类型/绑定/否定安全/有界算术/聚合位置）；每项旁边冒出对应错误码（E_SEM_UNBOUND、E_SEM_UNSAFE_NEGATION…）。 | stage 1：六项检查逐条打勾；stage 2：诊断卡 `E_SEM_UNSAFE_NEGATION`（带文件/行/列/related）与模板展开帧 `APPLY → TEMPLATE → <generated>` | src/sema/analyzer.js；诊断 E_SEM_UNSAFE_NEGATION；模板展开 APPLY → TEMPLATE |
| 08:32.230 – 08:46.750（14.5s） | `c4-6` | 这些检查都在装载期完成，并且带着与源码一致的行列定位；模板展开出来的代码，也会把错误指回调用点和模板声明。 | 清单一侧弹出诊断卡片：file / line / col / code / related（展开帧）；高亮的错误位置在源码中闪烁。 | stage 1：六项检查逐条打勾；stage 2：诊断卡 `E_SEM_UNSAFE_NEGATION`（带文件/行/列/related）与模板展开帧 `APPLY → TEMPLATE → <generated>` | src/sema/analyzer.js；诊断 E_SEM_UNSAFE_NEGATION；模板展开 APPLY → TEMPLATE |
| 08:46.750 – 09:03.030（16.3s） | `c4-7` | 它还要画出规则之间的依赖图：同一层可以正递归；如果一条规则否定地依赖另一条，就必须排在更高的层；含否定的环，直接在装载期拒绝。 | 规则依赖图：Path→Path 正递归自环标为同层；BattleOver 经 NOT EXISTS 指向 EnemyAlive 的否定边被标红并要求升层；右侧输出 strata = 2。 | 三层带：层 0 表事实、层 1 正规则、层 2 否定（BattleOver → NOT EXISTS → EnemyAlive）；正递归 Path 自环；strata = 2；反例 `E_SEM_UNSTRATIFIED` | 分层求值：层 0 表事实 / 层 1 正规则 / 层 2 否定；E_SEM_UNSTRATIFIED 反例 |
| 09:03.030 – 09:22.690（19.7s） | `c4-8` | 装载完成，世界就绪。此后每一次查询、每一次试运行、每一次提交之前，解释器都会把所有规则重新推导一遍。用最小不动点：从已知事实出发，反复应用规则，直到没有新元组。 | 左侧表事实，右侧规则；轮次计数器跳动 R1 / R2 / R3；每一轮新元组以绿色飞入结果关系，重复元组被丢弃；最后显示「fixed point」。 | stage 1：EDB 事实 / 规则列表 / IDB 两列派生，轮次 R0–R4 推进；stage 2：Path 传递闭包 1→2→3→4，4×4 闭包矩阵逐格点亮，evalLimit 200000（约 66 条边） | 最小不动点：正递归 Path；实跑 1→2→3→4 与 4×4 传递闭包 |
| 09:22.690 – 09:35.550（12.9s） | `c4-9` | 顺序无关，结果唯一，而且可以直接表达传递闭包。求值有步数预算，超过就报错，不会死循环。 | 切换为 Path 传递闭包：链 1→2→3→4 逐轮扩张出 (1,2)(2,3)(3,4) → (1,3)(2,4) → (1,4)；步数预算条与 evalLimit 标注出现。 | stage 1：EDB 事实 / 规则列表 / IDB 两列派生，轮次 R0–R4 推进；stage 2：Path 传递闭包 1→2→3→4，4×4 闭包矩阵逐格点亮，evalLimit 200000（约 66 条边） | 最小不动点：正递归 Path；实跑 1→2→3→4 与 4×4 传递闭包 |
| 09:35.550 – 09:49.310（13.8s） | `c4-10` | 注意，它不是把规则翻译成 SQL，也不是翻译成 JavaScript。规则保留声明的形态，在内存模型上直接求值。 | 中央规则 AST 分别尝试指向 SQL / JS 的箭头被划掉；第三条路指向「内存装载模型 → 求值」，被点亮。 | 「翻译成 JS / SQL」的箭头被划叉，源码直接进入内存模型求值 | ADR-0001：不翻译成 JS/SQL，不落 IR/字节码，直接在内存模型上求值 |
| 09:49.310 – 10:08.090（18.8s） | `c4-11` | 然后是一次操作。参数校验、求值前提、计算中间值、在草稿上应用效果、重新推导规则和视图、检查全部约束。任何一步失败，整个事务回滚，世界零变化。 | 七步事务闸门：参数 → REQUIRES → WHERE → EFFECTS(草稿) → 重推规则 → 约束 → 提交；下方回滚回路从任意一步折返，草稿作废。 | 七道闸门横向排列依次通过（参数 → REQUIRES → WHERE → EFFECTS → 重推规则 → 检查约束 → 提交）；下方左「已提交世界」右「草稿世界」对照，提交时草稿原子合并、revision + 1；底部红色虚线回滚箭头 | src/runtime/runtime.js：参数 → REQUIRES → WHERE → EFFECTS → 重推 → 约束 → 提交 |
| 10:08.090 – 10:20.530（12.4s） | `c4-12` | 随机数只在 WHERE 里抽取，并且只在提交成功时写进动作日志；回滚不消耗随机，所以重放可以确定。 | RANDOM(1,20) 位于 WHERE；mulberry32 抽取值滑入动作日志的 rngDraws；失败分支上抽取被划掉「作废」。 | RANDOM 只允许出现在 WHERE；mulberry32 流程（seed → state → 抽取 → rngDraws 落账）；`E_RANDOM_POSITION` 反例 | src/runtime/rng.js mulberry32；RANDOM 只允许在 WHERE；E_RANDOM_POSITION |
| 10:20.530 – 10:37.660（17.1s） | `c4-13` | 我们拿真实示例跑一遍。Hero 用 Slash 攻击 Slime：伤害是二十加十五减二，三十三；Slime 的生命从四十变成七；回合加一，行动权交给 Slime。 | 真实命令输出（committed）；左：HP/MP 条与公式 20+15−2=33；右：diff 面板逐行点亮（hp 40→7，turn 1→2，active_actor 1→2）。 | Hero / Slime 的 HP、MP 条随结算变化：`atk 20 + power 15 − def 2 = 33`，Slime 40→7，右侧真实 committed 输出与 diff 卡 | 实跑 use_skill(1,1,2,2)：Slime.hp 40→7，turn 1→2，active 1→2，rev 0→1 |
| 10:37.660 – 10:53.400（15.7s） | `c4-14` | 如果换成火球呢？伤害四十三，超过四十点生命，算出负三。约束 HpNonNegative 立刻拦住，整次事务回滚，什么都没变。 | HP 条向下冲过零点、闪红；约束卡片弹出「E_INVARIANT · HpNonNegative」；整条事务轨道倒放回起点，revision 仍为 0。 | HP 条冲过零到 −3，盾牌亮起 `E_INVARIANT 约束违反: HpNonNegative`，四条回滚项依次出现，HP 条弹回 40 | 实跑 use_skill(1,1,2,1)：new_hp = 40−43 = −3 → E_INVARIANT 回滚，rev 保持 0 |
| 10:53.400 – 11:07.780（14.4s） | `c4-15` | 失败也不是一句模糊的报错。前提不成立时，系统给出第一条不满足的目标，原样写出；为什么打不了，答案就在规则里。 | UseSkill 的 REQUIRES 列表：前几条打勾，CanUseSkill(...) 高亮为失败；终端输出 UNAVAILABLE 与 failedGoal；右侧引用 chips（Skill / PlayerCharacter / BattleState）。 | failedGoal 高亮 + citations 列表 + 「为什么 CanUseSkill 不成立」的逐条反例 | 实跑 explain / dry-run：failedGoal 与 citations |
| 11:07.780 – 11:27.280（19.5s） | `c4-16` | 同一套机制还带来三件事：存档、迁移和重放。存档带版本号和校验和；迁移按声明的步骤逐跳升级；重放用影子表把每一步的改动再套一遍，和历史逐字节比对。 | 三栏：存档卡（schemaVersion / checksum / actionLog）→ 迁移链 1→2→3；影子表逐步 applyDiff，每一步出现 verify ✓；最终「replay verified」。 | save.json（schemaVersion / checksum FNV-1a）→ 迁移 v1→v2→v3 三张卡 → 影子表逐步重放，verified 打勾 | save.json（schemaVersion + FNV-1a checksum）· 迁移 v1→v2→v3 · 影子表重放 |
| 11:27.280 – 11:44.240（17.0s） | `c4-17` | 对 AI 来说，它不需要猜。影响分析回答：改这张表会波及哪些规则、约束和命令；证明树回答：这个推论，究竟由哪些事实和规则推出来。 | 左：影响图（PlayerCharacter → CanUseSkill / Damage / HpNonNegative / UseSkill / use_skill）；右：证明树 Owned(1,1,2) ← 规则 R0 + 事实 Inventory[1,1,2]。 | impact 依赖图扩散；右侧 `Owned(1,1,2)` 证明树（规则 R0 + 事实 `Inventory[1,1,2]`，`proven: true · nodes: 2`） | analyze.impact 依赖图；prove Owned(1,1,2) 证明树（规则 R0 + 事实） |
| 11:44.240 – 11:55.950（11.7s） | `c4-18` | 而这一切都不需要编译产物：源码就是唯一的真相，装载即可运行，改了立刻生效。 | 文件夹里只有 system.chalk、content.chalkc 与一个校验和；「dist/」「build/」「*.ir」「*.bytecode」幽灵文件被划掉。 | 工作区只有 system.chalk / content.chalkc / saves；`dist/`、`build/`、`*.ir`、`*.bytecode` 幽灵文件被划叉；编辑→保存→再敲命令→重新装载→立即生效 | 工作区只有 system.chalk / content.chalkc / saves；无 dist、无 *.ir、无 *.bytecode |

## 05 · 从语言到游戏系统（11:55 – 15:21）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 11:55.950 – 12:14.130（18.2s） | `c5-1` | 单条规则说明不了整套系统。真正的游戏是一组规则互相咬合：静态表提供角色与技能，存档表保存战斗状态，规则推出可用性和伤害，操作把一次释放变成事务。 | 分层系统图：静态表（上）/ 规则 / 操作 / 存档表（下）；节点间依赖箭头，命令从左侧入口进入。 | 四行分层：静态表（蓝）→ 规则（青/金/蓝/紫/红）→ 操作 → 存档表（金）；三条总线与流动光点；左侧 COMMAND 面板指向操作；底部回环「下一轮求值：存档表再次成为规则的输入」 | examples/battle：5 张表、5 个规则关系（7 条语句）、3 个操作、3 个命令 |
| 12:14.130 – 12:26.720（12.6s） | `c5-2` | 看这条完整链路。内容包装载进来，Character、Skill、TurnNext、PlayerCharacter、BattleState 五张表就位。 | content.chalkc 的五行数据依次飞入五张表卡片；静态表标蓝、存档表标金；行计数 2/2/2/2/1 落位。 | stage 1：左侧 content.chalkc 逐行打字，右侧 5 张表卡片按行飞入并弹出行数（2/2/2/2/1）；stage 2：静态表标「只读」，两张存档表逐列展开，金色 chip 标出「会被改写」的列，底部三列注明每个可写列的写入来源 | examples/battle/content.chalkc：Character/Skill/TurnNext 2 行，PlayerCharacter 2 行，BattleState 1 行 |
| 12:26.720 – 12:38.990（12.3s） | `c5-3` | 每一行都只是值；表没有默认行为，没有隐藏状态。所有会变化的东西，都必须在存档表里有一列。 | 镜头拉近两张存档表，逐列标注「会被改写」；静态表列被标「只读」；底部出现「没有隐藏状态」。 | stage 1：左侧 content.chalkc 逐行打字，右侧 5 张表卡片按行飞入并弹出行数（2/2/2/2/1）；stage 2：静态表标「只读」，两张存档表逐列展开，金色 chip 标出「会被改写」的列，底部三列注明每个可写列的写入来源 | examples/battle/content.chalkc：Character/Skill/TurnNext 2 行，PlayerCharacter 2 行，BattleState 1 行 |
| 12:38.990 – 12:51.870（12.9s） | `c5-4` | 第一步，问世界：现在谁能出什么招？CanUseSkill 推出两组可用组合；Damage 推出所有攻防搭配的伤害。 | 查询语句与结果表并排：CanUseSkill 两行 (1,2,1)(1,2,2)；Damage 八行伤害表逐行浮现。 | stage 1：两条 SELECT 常驻；CanUseSkill 2 行、Damage 8 行逐行浮现（高亮循环扫过 8 行），公式卡与四个真实伤害值；红色提示「自伤组合也在表里」；stage 2：表 / 规则 / 操作三列引用图，按目标规则着色，光点沿依赖边流动，操作汇总到提交闸门再到约束 HpNonNegative | 实跑 query：CanUseSkill 2 行；Damage 8 行；EnemyAlive 1 行；BattleOver 0 行 |
| 12:51.870 – 13:04.090（12.2s） | `c5-5` | 规则之间的关系不是调用，而是引用：CanUseSkill 引用表，UseSkill 引用规则，约束在事务末尾统一检查。 | 引用图：CanUseSkill ← 五张表；UseSkill → CanUseSkill / Damage / NextTurn；HpNonNegative 悬挂在提交闸门后。 | stage 1：两条 SELECT 常驻；CanUseSkill 2 行、Damage 8 行逐行浮现（高亮循环扫过 8 行），公式卡与四个真实伤害值；红色提示「自伤组合也在表里」；stage 2：表 / 规则 / 操作三列引用图，按目标规则着色，光点沿依赖边流动，操作汇总到提交闸门再到约束 HpNonNegative | 实跑 query：CanUseSkill 2 行；Damage 8 行；EnemyAlive 1 行；BattleOver 0 行 |
| 13:04.090 – 13:18.390（14.3s） | `c5-6` | 第二步，试运行。Slime 想放火球，但它没有法力。解释器只求值前提，不改世界，返回不可用，以及卡在哪一条。 | 命令 use_skill(1,2,1,1) → dry-run 面板；显示 actor_mp = 0 < mp_cost = 10；结果「不可用 · CanUseSkill(...)」，revision 0 未变。 | 命令与 dry-run 终端；左侧七条比较逐条代入（3 条红叉，`actor_mp >= mp_cost` 0 ≥ 10 高亮）；右侧真实 JSON 输出（available:false / failedStage:requires / failedGoal），「世界没有变」四条 | 实跑 dry-run use_skill(1,2,1,1)：available=false，failedStage=requires，wouldDrawRng=false |
| 13:18.390 – 13:32.740（14.4s） | `c5-7` | 第三步，提交。Hero 的 Slash 通过全部前提，扣血、换手，revision 从零变成一，动作日志记下这次提交。 | 执行闸门通过；revision 0 → 1；diff 卡片逐条展开。 | stage 1：8 条前提与绑定逐条打勾，WHERE、EFFECTS（11 行代码）打字机揭示，revision 0 → 1 计数，diff 卡按表分组逐列显示 1→2 / 0→1 / 1→2 与 40→7，底部 actionLog 与 requestId；stage 2：两张表的前后对照表（changed 行金框、unchanged 灰字）+ 统计 added 0 / removed 0 / changed 2 行 + 返回信封节选 | 实跑 execute use_skill(1,1,2,2)：diff 两张表、added/removed 为 0、revision 0→1 |
| 13:32.740 – 13:45.140（12.4s） | `c5-8` | 这一步的返回值不是一句成功，而是一份按表分组的差异：哪些行新增、删除，哪些列从什么变成什么。 | diff 放大：PlayerCharacter 的 hp 40→7；BattleState 的 turn 1→2、active_side 0→1、active_actor 1→2；added/removed 为零。 | stage 1：8 条前提与绑定逐条打勾，WHERE、EFFECTS（11 行代码）打字机揭示，revision 0 → 1 计数，diff 卡按表分组逐列显示 1→2 / 0→1 / 1→2 与 40→7，底部 actionLog 与 requestId；stage 2：两张表的前后对照表（changed 行金框、unchanged 灰字）+ 统计 added 0 / removed 0 / changed 2 行 + 返回信封节选 | diff 逐列：BattleState turn 1→2 / active_side 0→1 / active_actor 1→2；PlayerCharacter hp 40→7 |
| 13:45.140 – 14:02.980（17.8s） | `c5-9` | 第四步，继续打。Slime 行动，Hero 再行动；目标血量归零时，advance_turn 跳过阵亡者，规则 BattleOver 成立，finish_battle 把模式写成结束。 | 回合时间线：T1 Slime hp 40→7 → T2 Slime 攻击 Hero；随后 Hero 击杀 Slime(33) → 行动者阵亡 → advance_turn 跳过 → BattleOver → mode = FINISHED。 | stage 1：上行 T1 / T2 两张卡（Slime.hp 40→7、Hero.hp 100→81）与光点；下行收尾夹具四卡（击杀 33→0 → advance_turn → BattleOver → finish_battle）逐张点亮；底部最终存档 `(1, 4, "FINISHED", 0, 1)`、actionLog 3 条、replay verified；stage 2：TurnNext 环（Hero 存活 / Slime 已阵亡，红色叉与虚线环）、当前行动者 = 2 红 chip、右栏 advance_turn 的 6 行求值记录、BattleOver 代码与 EnemyAlive = ∅、规则②脚注 | 实跑：T2 Slime Slash → Hero.hp 100→81；finish 夹具 33→0 → advance_turn → finish_battle（mode FINISHED, turn 4） |
| 14:02.980 – 14:18.550（15.6s） | `c5-10` | 当被击杀的人恰好是下一个行动者，它会先以零血上场，再由 advance_turn 跳过。这个状态机，是规则作者用数据列和命令写出来的。 | 放大 TurnNext 环：1→2→1；hp=0 的节点用虚线框标「已阵亡」；advance_turn 的规则②路径高亮。 | stage 1：上行 T1 / T2 两张卡（Slime.hp 40→7、Hero.hp 100→81）与光点；下行收尾夹具四卡（击杀 33→0 → advance_turn → BattleOver → finish_battle）逐张点亮；底部最终存档 `(1, 4, "FINISHED", 0, 1)`、actionLog 3 条、replay verified；stage 2：TurnNext 环（Hero 存活 / Slime 已阵亡，红色叉与虚线环）、当前行动者 = 2 红 chip、右栏 advance_turn 的 6 行求值记录、BattleOver 代码与 EnemyAlive = ∅、规则②脚注 | TurnNext(1,1,2)/(1,2,1)；advance_turn 的 REQUIRES 与 NextTurn 规则①；BattleOver 的 NOT EXISTS |
| 14:18.550 – 14:35.600（17.0s） | `c5-11` | 注意：引擎不知道什么是回合，什么是技能，什么算死亡。状态机是数据列，胜负是规则，推进状态是命令。这三样东西，全部由规则作者写出来。 | 中央大字「引擎不认识：回合 / 技能 / 死亡」；三列对应：状态机=数据列，胜负=规则，推进=命令。 | 中央「引擎不认识」+ 五个域名 chip（回合/技能/死亡/战斗/伤害）被红线划过；三栏：状态机 = 数据列 / 胜负 = 规则 / 推进 = 命令 | LIM-06：无内建 PHASE / 事件 / 时间；状态机由 BattleState 数据列表达 |
| 14:35.600 – 14:52.820（17.2s） | `c5-12` | 这正是它能跨类型的原因。同一套解释器，跑七套规则系统：经济和背包、回合战斗、任务、卡牌、地牢探索、属性克制与进化、桌面跑团的检定。 | 七张卡片依次翻出，每张带类型标签与模型规模（表 / 规则 / 约束 / 操作 / 命令 / 分层）。 | stage 1：7 张系统卡（4+3 布局）依次弹出，每张含中文标签、表/规则/约束/操作/命令/分层规模与 examples 路径，第 8 格为共用流水线；stage 2：7 张卡收缩为左右两列节点，向中心「同一解释器 · 同一 Host API」汇聚并带走流动光点，底部 examples 12/12 与 golden 10/10 | examples/ 七套系统模型规模（validate 输出的 summary） |
| 14:52.820 – 15:05.460（12.6s） | `c5-13` | 七套系统共用同一个装载、检查、求值、事务和重放引擎，语言里没有为任何一种玩法开过后门。 | 七张卡片向中心汇聚到「同一解释器 · 同一 Host API」；底部一行通过测试：examples 12/12，golden 10/10。 | stage 1：7 张系统卡（4+3 布局）依次弹出，每张含中文标签、表/规则/约束/操作/命令/分层规模与 examples 路径，第 8 格为共用流水线；stage 2：7 张卡收缩为左右两列节点，向中心「同一解释器 · 同一 Host API」汇聚并带走流动光点，底部 examples 12/12 与 golden 10/10 | 实跑 tests/examples/run.js 12/12、tests/golden/run.js 10 用例双跑字节一致 |
| 15:05.460 – 15:21.560（16.1s） | `c5-14` | 我们还做了一次静态扫描：在引擎源码里搜索游戏专用词，命中为零。换一套规则，不需要改引擎一行；换一份内容，连规则都不用改。 | 扫描光带掠过 src/ 文件清单，正则关键字滚动；终点打出 SCAN PASS files=25 hits=0；下方「改内容 0 行规则 / 换规则 0 行引擎」。 | 左侧 src/ 20 个文件双列清单，金色扫描线自上而下扫过并逐行打勾；右侧终端输出 `SCAN PASS files=25 hits=0`、31 个 GAME_TERMS chips 全部灰化、两条更硬规则（无 IO require / 前端不 import 引擎）；底部两条 callout「改内容 → 0 行规则改动 / 换规则 → 0 行引擎改动」 | 实跑 node scripts/scan-no-game-terms.js → SCAN PASS files=25 hits=0；src/ 20 个 JS 文件 10,319 行 |

## 06 · 规则工作台与 AI 接口（15:21 – 17:13）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 15:21.560 – 15:37.570（16.0s） | `c6-1` | 规则能被解释器读懂，也就能被工具读懂。CHALK Workbench，是一个面向规则系统的可视化工作台，像数据库客户端一样组织对象、数据与命令。 | 浏览器框内载入真实工作台界面（buy-item），镜头从整体推近左侧面板并高亮标题。 | 左侧介绍面板 + 右侧浏览器框（真实截图 01，裁剪顶部 66%）；t>2.4s 在截图左侧画出金色虚线框标出「工作区 + 对象树」 | docs/screenshots/workbench-v0.1/01-workspace-objects.png（buy-item 工作区） |
| 15:37.570 – 15:57.830（20.3s） | `c6-2` | 左边是对象树：静态表、存档表、视图、约束、操作、命令，按模块标注；中间是表数据和查询编辑器；右边是命令试运行、执行差异、证明、影响分析与存档管理。 | 同截图分三栏加标注框：对象树 / 表数据 + 查询编辑器 / 命令控制台 · 解析影响证明 · 存档面板。 | stage 1：三张竖面板并排，分别是截图 01 / 02 / 05，各配标题与一句说明；stage 2：截图 03 与 05 左右对照，标出 failedGoal 与 confirm:true 两枚 chip，底部说明试运行与提交的参数纪律 | 截图 01 / 02 / 05：对象树 · 表数据与查询编辑器 · 命令控制台与存档 |
| 15:57.830 – 16:13.520（15.7s） | `c6-3` | 你可以在查询编辑器里写 SQL 风格的查询，也可以试运行一条命令：不可用时看到具体失败目标；执行前必须确认，成功后看到按表分组的差异。 | 切换两张真实截图：03 不可用（failedGoal）与 05 执行差异（diff + 日志）；确认对话框缩略浮现。 | stage 1：三张竖面板并排，分别是截图 01 / 02 / 05，各配标题与一句说明；stage 2：截图 03 与 05 左右对照，标出 failedGoal 与 confirm:true 两枚 chip，底部说明试运行与提交的参数纪律 | 截图 03（dry-run 不可用，failedGoal）与 05（执行差异 diff + 日志） |
| 16:13.520 – 16:29.350（15.8s） | `c6-4` | 写操作默认关闭。打开之后，每一次写仍然要逐次确认，并记录审计。这与 MCP 的权限模型是同一套：默认只读，写操作显式开启。 | 「只读模式」徽标与「写模式（逐次确认）」徽标切换；confirm 对话框示意；旁列审计字段（requestId / revision / tool / decision）。 | 左栏「默认：只读模式」绿盾 + 允许/禁止工具清单；中间 `--enable-write` 箭头点亮写模式，4 个写工具 chip 弹出，随后确认对话框（command / args / expectedRevision / requestId + 取消 / 确认执行）出现；右栏审计字段逐条出现 | workbench/server.js：默认只读，--enable-write + confirm:true；写审计 JSONL |
| 16:29.350 – 16:46.820（17.5s） | `c6-5` | AI 代理通过 MCP 使用同一组能力：校验、浏览对象、读表、查询、试运行、影响分析、存档与迁移。它不直接读文件，所有调用都经过 Host API。 | AI Agent ↔ MCP Server ↔ Host API ↔ 工作区；工具 chips：chalk_validate / query / dry_run / impact（只读，绿）+ execute_command / save_snapshot（写，金，需 elicitation）。 | 四节点链路 AI Agent → MCP Server → Host API → 工作区，节点依次点亮并有流动光点；下方两栏：9 个只读工具（绿）/ 4 个写工具（金，仅写模式）与两条限制说明 | src/mcp/server.js：9 个只读工具 + 4 个写工具（仅写模式，elicitation 逐次确认） |
| 16:46.820 – 17:02.300（15.5s） | `c6-6` | CLI、Workbench、MCP，加底层的 Host API，同一份输入必须得到同一份结果。这是仓库里的一致性测试，一直在守的边界。 | 四端（CLI / Workbench / MCP / Host）同输入汇聚到同一结果指纹；「CONSISTENCY 18/18」逐项打勾。 | 四端（CLI / Workbench / MCP / Host API）连线汇聚到「同一夹具 · 同一种子」，再指向结果面板的大数字 18 / 18；下方 CONS-01…CONS-18 十八格逐格打勾 | tests/consistency/run.js：CONSISTENCY total=18 passed=18 failed=0（CONS-01…18） |
| 17:02.300 – 17:13.760（11.5s） | `c6-7` | 需要说明的是，它是规则工作台，不是游戏画面编辑器；画面和规则，本来就该分开。 | 「Workbench = 规则工作台」与「不是：低代码游戏制作器 / 画面编辑器」左右对照。 | 左右对照「Workbench = 规则工作台」（五条绿勾）与「不是」（四条红叉），中缝出现「边界」金色 chip 与竖线 | LIM-10 / 规范范围：Workbench = 规则工作台（本机单用户），不是画面编辑器 |

## 07 · 它意味着什么（17:13 – 20:00）

| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |
|---|---|---|---|---|---|
| 17:13.760 – 17:31.330（17.6s） | `c7-1` | 回到最初的问题。游戏开发里，内容总在变，而规则需要被信任。CHALK 做的，是把这两件事分开：规则成为一份可检查的规范，内容成为可以随时替换的数据。 | 左「规则（系统定义）」右「内容（数据）」被一条边界隔开；内容侧换卡（角色/地图/道具）时，规则侧纹丝不动。 | 中轴「规则 / 内容 边界」竖线与 chip；左侧规则面板（真实 system.chalk 骨架，7 行）稳定不动并亮出「纹丝不动」；右侧内容包 4 张卡片每隔 2s 轮换高亮，标注「加载中」与「换一份内容包：0 行规则改动」 | 规则（system.chalk）与内容（content.chalkc）分离；内容包可替换 |
| 17:31.330 – 17:47.170（15.8s） | `c7-2` | 规则可以被解析、被推导、被证明、被重放；内容可以在不改规则的前提下增删。引擎只提供通用能力，它不认识任何一款具体的游戏。 | 环形五步：装载 → 推导 → 证明 → 重放 → 检查，光点循环；中心「规则 = 可执行规范」。 | 左侧五节点环形（装载 → 推导 → 证明 → 重放 → 检查）依次弹出，连线与流动光点循环，中心「规则 = 可执行规范」；右侧五步说明逐条出现 | 五步：装载 loader / 检查 sema / 推导 eval / 证明 prove / 重放 replay |
| 17:47.170 – 17:59.010（11.8s） | `c7-3` | 而一份规则系统，可以被人读、被工具检查、被 AI 修改，也可以被另一套完全不同的内容复用。 | 同一系统卡向外接出三类使用者（人 / 工具 / AI）与多份内容包（battle / card / mud / pokemon）。 | 左「三类使用者」（人 / 工具 / AI）与右「多份内容包」（battle / card / mud / pokemon）同时指向中央 system.chalk，附依赖与光点 | 同一份系统被 人 / 工具 / AI 与多份内容包（battle / card / mud / pokemon）共用 |
| 17:59.010 – 18:17.640（18.6s） | `c7-4` | 它也有清楚的边界：没有编译器和中间产物，没有空值，没有外连接和窗口函数，求值有步数上限，单个实例只有一个写者。这些写在规范和已知限制里，而不是藏在实现里。 | 「已知限制」列表逐条翻出（LIM-01…），右侧对应规范章节标记 §21；末尾落款「写明边界，而不是隐藏边界」。 | 双栏 12 条 LIM-01…LIM-12 依次出现（每条带色标 chip 与说明），底线「写明边界，而不是隐藏边界」与规范版本注记 | 规范 §21 已知限制 LIM-01…LIM-12（docs/ACCEPTANCE.md §3 对照表） |
| 18:17.640 – 18:36.220（18.6s） | `c7-5` | 人类用自然语言讨论需求，用 DSL 写下精确定义；AI 读同一份定义，修改、检查、运行。两者之间不再靠反复解释来对齐，而是靠同一份可执行的规范。 | 左「人 · 自然语言」→ 中「DSL · 形式规范」（中心发光）← 右「AI · 读写同一份定义」；上方需求气泡，下方可执行规范。 | 左「人 · 自然语言」四个需求气泡逐个弹出，中间「DSL · 形式规范」代码卡（CONSTRAINT / RULE 真实片段）发光，右「AI · 同一份定义」读/写/运行三块；双向箭头与标签分阶段出现 | 人与 AI 共用同一份可执行规范（system.chalk 片段） |
| 18:36.220 – 18:46.140（9.9s） | `c7-6` | 这也是为什么它选择声明式：声明比命令更容易被理解，也更容易被验证。 | 中央「DECLARATIVE」两侧展开三条理由：可读 / 可检查 / 可复用；命令式的灰影退场。 | 命令式灰影代码窗随 t 淡出；中央 DECLARATIVE / 声明式面板；下方三张理由卡（可读 / 可检查 / 可复用）依次升起 | 声明式三理由：可读 / 可检查 / 可复用 |
| 18:46.140 – 19:01.480（15.3s） | `c7-7` | 如果游戏规则可以像数据库结构一样被声明、检查和执行，那么未来的游戏工具，也许会从编写程序，转向设计和组织规则系统。 | 左侧「编写程序」代码窗口逐渐退后；右侧「设计规则系统」节点画布升起；中间箭头标注「工具的重心在移动」。 | 左侧命令式代码窗口逐渐变暗下沉；右侧节点画布升起，Character / CanUseSkill / Damage / UseSkill / HpNonNegative 五个节点与边依次出现；中央金色箭头「工具的重心在移动」 | 从编写程序到设计规则系统的示意 |
| 19:01.480 – 19:13.440（12.0s） | `c7-8` | 这个问题的答案还没有写完，但方向已经清楚：规则应当成为一种可以被共同使用的形式化语言。 | 右侧节点画布铺满全屏，汇成一句话：「规则，是人与机器共同的语言。」 | 全屏节点网络缓慢漂移并连线，径向暗幕收拢，中心两行大字「规则，是人与机器 / 共同的语言。」与英文小注 + 金线 | 节点画布与结论句 |
| 19:13.440 – 19:23.900（10.5s） | `c7-9` | 设计规则，构建系统，创造游戏。这是 CHALK。 | 终卡：CHALK 标志 + 标语 Design Rules. Build Systems. Create Games.；底部一行小字：语言 · 解释器与运行时 · Workbench · MCP。 | 金色渐变 CHALK 标题（发光）→ 中文定位 → 英文标语 → 金线 → 中文标语 → 底部「语言 · 解释器与运行时 · Workbench · MCP」逐层淡入 | 终卡：CHALK 标志 + 标语 Design Rules. Build Systems. Create Games. |
| 19:23.900 – 20:00.000（36.1s） | `c7-10` | （无旁白） | 终卡停留：架构自检动画（DSL → 解释器 → 运行时 → 游戏系统）循环一周后淡出至黑。 | 架构回路：四个节点（DSL 规则 → 解释器 → 运行时 → 游戏系统）与下方虚线回路，光点沿节点行进再沿回路返回；底部「设计规则，构建系统，创造游戏。」；末尾 1.4s 淡出至黑 | 架构回路自检：DSL → 解释器 → 运行时 → 游戏系统 → 重新装载 |

## 附录 A · 动态图形清单（12+ 个教学动画）

| 编号 | 动画 | 所在镜头 | 教学目的 |
|---|---|---|---|
| A01 | 语法拆解（词法记号卡 + 类型/词素/行列） | c4-2 | 看懂一行规则如何被切成记号，每个记号带位置 |
| A02 | 语法树（AST）构建 | c4-4 | 看到声明式语句的树结构，而非控制流图 |
| A03 | 规则绑定与推出（7 条比较 → 元组） | c3-5 | 规则不是函数调用：变量在同一头原子内共享绑定 |
| A04 | 同名规则并集（两条子句 → 8 行） | c3-6 | 并集语义与「没有写出来的条件就不生效」 |
| A05 | 三层否定与分层求值 | c4-7 | 否定为何必须分层、反例如何被拒绝 |
| A06 | 最小不动点（正递归 Path 闭包） | c4-8 / c4-9 | 递归规则如何在有限轮次内收敛 |
| A07 | 事务七道闸门与草稿世界 | c4-11 | 提交的原子性：任意一步失败即回滚 |
| A08 | RPG 伤害计算与 HP / MP 条结算 | c4-13 | atk + power − def 的真实数值；diff 怎样表达变化 |
| A09 | 约束触发 E_INVARIANT 与回滚 | c4-14 | 约束是兜底：越过零即整事务作废，世界回到 40 HP |
| A10 | 完整战斗状态机（回合 / 跳过阵亡者 / 收尾） | c5-9 / c5-10 | 状态机由数据列 + 规则 + 命令写出来，引擎不认识回合 |
| A11 | 错误定位与不可用解释（failedGoal） | c3-11 / c5-6 | 失败不是一句 error，而是精确到目标与比较 |
| A12 | 系统地图与规则引用图 | c5-1 / c5-5 | 整套系统的结构：表、规则、操作如何单向依赖 |
| A13 | 内容包装载与可写列标注 | c5-2 / c5-3 | 静态表只读、存档表可写；没有隐藏状态 |
| A14 | 跨类型七套系统与静态扫描 0 命中 | c5-12 / c5-14 | 同一解释器跨类型复用，语言里没有后门 |
| A15 | 存档、迁移与影子表重放 | c4-16 | 确定性：存档字节、迁移链与重放逐字节一致 |
| A16 | 证明树与影响分析 | c4-17 | 结论可追溯到规则与事实；改动的静态影响面 |
| A17 | 工具链总览（Workbench / MCP / 一致性） | c6-1 … c6-7 | 规则被工具读懂：界面、AI 接口与一致性守门 |

## 附录 B · 事实核对（与成片一致）

| 事实 | 取值 | 来源 |
|---|---|---|
| 引擎源码规模 | src/ 20 个 JS 文件，10,319 行 | `wc -l $(find src -name "*.js")` |
| 关键字 / 值类型 / 错误码 | 48 / 5（Int Float String Bool ENUM）/ 94 个 E_* | `src/core/lexer.js`；源码 grep |
| 无编译器 / 无 IR / 无字节码 | 解释器直解内存模型（ADR-0001、规范 C1） | 第 4 章 c4-1 / c4-10 / c4-18 |
| 战斗示例五张表 | 静态 3（Character / Skill / TurnNext）+ 存档 2（PlayerCharacter / BattleState） | `examples/battle/system.chalk` |
| 派生关系 | CanUseSkill / Damage / NextTurn / EnemyAlive / BattleOver（5 个关系、7 条规则语句） | `validate --json` summary |
| CanUseSkill 实跑 | (1,1,2,1)、(1,1,2,2) 共 2 行 | `chalk query` |
| Damage 实跑 | 8 行：37 / 27 / 43 / 33 / 29 / 19 / 35 / 25 | `chalk query` |
| Slash 提交 | Slime.hp 40→7；turn 1→2；active_side 0→1；active_actor 1→2；rev 0→1 | `chalk execute use_skill(1,1,2,2)` |
| Fireball 越界 | new_hp = 40−43 = −3 → E_INVARIANT（HpNonNegative），rev 保持 0 | `chalk execute use_skill(1,1,2,1)` |
| Slime 施法 | mp 0 < 10：dry-run UNAVAILABLE，failedGoal = CanUseSkill(battle, actor, target, skill) | `chalk dry-run use_skill(1,2,1,1)` |
| 收尾链路 | Slime 33→0 → advance_turn（跳过阵亡者）→ BattleOver → finish_battle → mode FINISHED, turn 4, rev 3 | `examples/battle/content-finish.chalkc` 实跑 |
| 七套示例 | buy-item / battle / quest / card / mud / pokemon / dnd | `examples/*/system.chalk`；`validate` summary |
| 回归 | examples 12/12；golden 10 用例双跑字节一致 | `tests/examples/run.js`、`tests/golden/run.js` |
| 静态扫描 | SCAN PASS files=25 hits=0（31 个游戏词） | `node scripts/scan-no-game-terms.js` |
| Workbench | 127.0.0.1、默认只读、`--enable-write` + `confirm:true`、写操作审计 | `workbench/server.js`；截图 01–08 |
| MCP | 9 个只读工具 + 4 个写工具（仅写模式，elicitation 逐次确认） | `src/mcp/server.js`；`docs/MCP-INTEGRATION.md` §4 |
| 四端一致性 | CONSISTENCY total=18 passed=18 failed=0 | `tests/consistency/run.js` |
| 已知限制 | LIM-01 … LIM-12（规范 §21） | `docs/ACCEPTANCE.md` §3 |
