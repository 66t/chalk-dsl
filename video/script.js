'use strict';

/**
 * 《重新思考游戏开发：一种面向游戏规则的声明式语言》—— 解说词与分镜数据（唯一事实源）。
 * 用途：
 *   - tts.py        读取 beats[].id / narr / voice 合成旁白
 *   - build.js      结合音频时长计算时间轴并渲染
 *   - export-docs.js 导出 docs/archive/video/VIDEO-SCRIPT.md（完整解说词）与 docs/archive/video/VIDEO-STORYBOARD.md（分镜表）
 *
 * 约定：
 *   - 每个 beat 是「一段旁白 + 一个场景状态」；场景由 scenes/ 下的同名函数绘制 draw(g, t, dur, p, x)
 *   - lead：旁白前的留白秒数；tail：旁白后的留白秒数（场景继续运动）
 *   - pad：是否允许在总时长不足 20 分钟时自动追加停顿（微停顿，不超过 2.2s）
 */

const chapters = [
  { id: 'open', no: '00', title: '冷开场', en: 'COLD OPEN' },
  { id: 'ch1', no: '01', title: '问题的产生', en: 'THE PROBLEM' },
  { id: 'ch2', no: '02', title: '为什么是专用语言', en: 'WHY A DSL' },
  { id: 'ch3', no: '03', title: '认识这门语言', en: 'THE LANGUAGE' },
  { id: 'ch4', no: '04', title: '解释器如何工作', en: 'THE INTERPRETER' },
  { id: 'ch5', no: '05', title: '从语言到游戏系统', en: 'FROM RULES TO SYSTEMS' },
  { id: 'ch6', no: '06', title: '规则工作台与 AI 接口', en: 'TOOLING' },
  { id: 'ch7', no: '07', title: '它意味着什么', en: 'WHAT IT MEANS' },
];

const beats = [
  // ============================================================ 00 冷开场
  {
    id: 'o1', ch: 'open', scene: 'open.title', lead: 1.6, tail: 1.2, pad: true,
    narr: '每一条游戏规则，最终都要变成机器能执行的指令。可是规则本身，能不能就是一种语言？',
    shot: '黑场淡入：细网格浮现，一行 DSL 文本从右侧写入；标题「CHALK」逐字点亮，下方副标题展开。',
  },
  {
    id: 'o2', ch: 'open', scene: 'open.title', lead: 0.6, tail: 1.4, pad: true, p: { stage: 2 },
    narr: '这是 CHALK —— 一门为游戏规则而设计的声明式语言，以及它的解释器、工作台和 AI 接口。',
    shot: '标题定格；四个交付物标签（语言 / 解释器与运行时 / Workbench / MCP）依次落位。',
  },
  {
    id: 'o3', ch: 'open', scene: 'open.title', lead: 0.6, tail: 2.2, pad: true, p: { stage: 3 },
    narr: '这是一次关于它如何被设计、如何被解释、又如何把规则变成游戏系统的完整讲述。',
    shot: '背景浮现三段式骨架「DSL → Interpreter → Game Runtime」；镜头推入，切入第一章。',
  },

  // ============================================================ 01 问题的产生
  {
    id: 'c1-1', ch: 'ch1', scene: 'ch1.rpgMap', lead: 0.7, tail: 0.8, pad: true,
    narr: '先从一个熟悉的场景开始：做一款回合制角色扮演游戏。角色有生命、法力、攻击、防御；有技能、装备、战斗、升级、商店，还有存档。',
    shot: '中心节点「RPG 规则」向外长出七个系统节点（属性/技能/装备/战斗/升级/商店/存档），连线带数据流光点。',
  },
  {
    id: 'c1-2', ch: 'ch1', scene: 'ch1.legacyFlow', lead: 0.6, tail: 1.2, pad: true,
    narr: '在传统做法里，这些规则写成了程序。角色释放火球，程序依次检查：轮到谁了，目标还活着吗，法力够不够，伤害怎么算，血怎么扣，下一个行动的是谁。',
    shot: '右侧出现命令式函数体，左侧流程节点逐个被点亮高亮；下方计数器显示「关联检查点 6」。',
  },
  {
    id: 'c1-3', ch: 'ch1', scene: 'ch1.docDrift', lead: 0.7, tail: 1.4, pad: true,
    narr: '规则和代码于是长在了一起。改一个公式要翻遍调用它的地方，改一条规则要同步改文档；策划脑子里的规则，和程序真正执行的规则，会一点点分叉。',
    shot: '左右两栏「规则说明」与「实现代码」并排；一次改动产生涟漪，右侧多处文件同时闪烁；随后两栏文字开始错位、变红。',
  },
  {
    id: 'c1-4', ch: 'ch1', scene: 'ch1.reuseCopy', lead: 0.6, tail: 1.3, pad: true,
    narr: '更难的是复用。下一款游戏还是回合制，只是伤害公式、行动顺序变了——底层逻辑却几乎要重写一遍，因为规则从来没有被单独拿出来过。',
    shot: '三张游戏卡纵向排列，每张内部都有克隆出来的同类模块（战斗/背包/存档）；重复块被红色标注，最后汇成「复制 · 分叉 · 重写」。',
  },
  {
    id: 'c1-5', ch: 'ch1', scene: 'ch1.knowledge', lead: 0.8, tail: 1.4, pad: true,
    narr: '注意，这不是程序员不够努力。问题在于，游戏规则是一种知识，而它被困在了一种只适合描述计算的媒介里。',
    shot: '一张写满规则的「设计文档」被关进标着「代码」的玻璃框里；文档上的公式与代码行互相拉扯、变灰。',
  },
  {
    id: 'c1-6', ch: 'ch1', scene: 'ch1.question', lead: 1.2, tail: 2.6, pad: true,
    narr: '所以我们换一个问题：如果游戏规则本身，就是一份能被机器读懂、检查、执行的精确描述，会怎么样？',
    shot: '全屏问题文字逐字浮现；问号裂开，露出三个关键词：可读 · 可查 · 可执行。章节转场。',
  },

  // ============================================================ 02 为什么是专用语言
  {
    id: 'c2-1', ch: 'ch2', scene: 'ch2.dslDef', lead: 0.6, tail: 1.0, pad: true,
    narr: '这样的语言，叫领域专用语言，DSL。它不追求什么都能写，它只把一类问题，说到足够精确。',
    shot: '「通用语言」大圆与「领域语言」小圆对比；小圆聚焦到「游戏规则」，外圈灰化。',
  },
  {
    id: 'c2-2', ch: 'ch2', scene: 'ch2.sqlPipe', lead: 0.6, tail: 1.2, pad: true,
    narr: '最好的参照是 SQL。查数据时，我们不写循环、不写指针，只声明：从哪张表取，按什么条件筛，怎么排序、怎么分组。至于怎么做到，交给数据库。',
    shot: '顶部一条 SELECT 语句；下方关系代数流水线（扫描→筛选→连接→排序→结果行）自动运转，语句片段与流水线阶段用连线对应。',
  },
  {
    id: 'c2-3', ch: 'ch2', scene: 'ch2.chalkMap', lead: 0.6, tail: 1.2, pad: true,
    narr: 'CHALK 借的就是这种分工。你不写游戏循环，而是声明：世界由哪些表构成，哪些关系成立，哪些变化被允许。至于怎么执行，交给解释器。',
    shot: '四块声明（TABLE / RULE / CONSTRAINT / OPERATION）对齐四个含义（结构 / 推论 / 约束 / 事务），再统一汇入「解释器」。',
  },
  {
    id: 'c2-4', ch: 'ch2', scene: 'ch2.twoLanes', lead: 0.6, tail: 1.4, pad: true,
    narr: '传统程序告诉计算机怎么做：输入、判断、循环、修改、输出。声明式规则告诉计算机世界是什么样：结构、推论、约束、事务。这是两种完全不同的思考方式。',
    shot: '上下两条轨道：上轨命令式（输入→判断→循环→修改→输出）滚动经过；下轨声明式（结构→推论→约束→事务）稳定成形，二者并置对比。',
  },
  {
    id: 'c2-5', ch: 'ch2', scene: 'ch2.threeLayers', lead: 0.7, tail: 1.5, pad: true,
    narr: '这里有三个必须分开的东西：规则、内容、运行时。规则定义系统怎么运转；内容提供这个世界里具体有什么；运行时只提供通用执行能力，它不认识任何玩法。',
    shot: '三层水平剖面：规则（system.chalk）/ 内容（content.chalkc）/ 运行时（Runtime）；层间有明确边界线与「不越界」标记。',
  },
  {
    id: 'c2-6', ch: 'ch2', scene: 'ch2.notConfig', lead: 0.6, tail: 1.2, pad: true,
    narr: '所以 CHALK 不是配置格式。配置描述数据；它描述的是规则本身——什么条件成立，什么变化被允许，违反什么就不许提交。',
    shot: '左侧 JSON 配置块被打叉并淡出；右侧淡入 RULE / CONSTRAINT / EFFECTS 三段真实代码，关键词高亮。',
  },
  {
    id: 'c2-7', ch: 'ch2', scene: 'ch2.notScript', lead: 0.6, tail: 1.6, pad: true,
    narr: '它也不是脚本语言的语法糖。规则里没有函数调用，没有循环，没有副作用；它只有声明，以及这些声明之间可检查的关系。',
    shot: '一行行命令式关键字（for / while / function / return / try）被逐一抹去；留下的只有 RULE / CONSTRAINT / OPERATION / COMMAND 四个词。',
  },

  // ============================================================ 03 认识这门语言
  {
    id: 'c3-1', ch: 'ch3', scene: 'ch3.twoTables', lead: 0.6, tail: 1.0, pad: true, p: { stage: 1 },
    narr: '先看数据。CHALK 有两种表：TABLE 是静态表，像图鉴和配置，只在装载时来自内容，运行期只读，也不进存档。',
    shot: 'TABLE Character 表卡展开：列名、类型、主键；右侧三枚徽标「内容包装载 / 运行期只读 / 不进存档」。',
  },
  {
    id: 'c3-2', ch: 'ch3', scene: 'ch3.twoTables', lead: 0.5, tail: 1.4, pad: true, p: { stage: 2 },
    narr: 'SAVE TABLE 是存档表，会被操作改写，也会被保存下来。同一个世界里，这两种表是物理上分开的两类东西。',
    shot: '第二张表 PlayerCharacter 展开；两张表分列左右，中间出现一道分隔与「两个物理命名空间」标注。',
  },
  {
    id: 'c3-3', ch: 'ch3', scene: 'ch3.contentPack', lead: 0.6, tail: 1.4, pad: true,
    narr: '内容是另一份文件，扩展名 chalkc。它只有表名和行，没有规则、没有命令。同一套规则换一份内容，就是另一个世界。',
    shot: 'content.chalkc 的头部与若干行数据；行被拆成值块飞入对应表；底部切换内容包「battle → content-mp → content-finish」，表行随之改变。',
  },
  {
    id: 'c3-4', ch: 'ch3', scene: 'ch3.ruleAnatomy', lead: 0.6, tail: 1.0, pad: true, p: { stage: 1 },
    narr: '接下来是规则。RULE 不改变世界，它声明一种关系：哪些元组成立。你可以把它理解成一张永远最新、但只读的虚拟表。',
    shot: 'RULE CanUseSkill 源码居中；头部、目标列表、比较三类元素用括线标注；右侧「只读 / 只推 / 不改」印章落下。',
  },
  {
    id: 'c3-5', ch: 'ch3', scene: 'ch3.ruleBind', lead: 0.6, tail: 2.0, pad: true,
    narr: '读一条规则，不是从上到下执行，而是：找出让右边所有目标同时成立的绑定。这张 CanUseSkill 把五张表连起来，再要求：模式是行动阶段，施法者是当前行动者，双方存活，法力足够。',
    shot: '五个表原子依次亮起并入栈，变量名用颜色连线到同一绑定；比较目标逐条打勾；最终在右侧推出 (1, 2, 1) 与 (1, 2, 2) 两行结果。',
  },
  {
    id: 'c3-6', ch: 'ch3', scene: 'ch3.ruleUnion', lead: 0.5, tail: 1.6, pad: true,
    narr: '伤害规则写了两条。同名同元数的规则取并集：基础伤害等于攻击加威力减防御；大于零就取原值，否则保底一点。没有 if，没有 else——两条规则，两条条件。',
    shot: '上下两条 Damage 子句，各自的条件与结论高亮；两条箭头汇入右侧并集结果表（八行伤害值）。',
  },
  {
    id: 'c3-7', ch: 'ch3', scene: 'ch3.constraintCard', lead: 0.6, tail: 1.4, pad: true,
    narr: 'CONSTRAINT 说出绝不允许发生的事。这里只有一句：任何角色的生命值小于零，就是违反。它不需要你记得在哪里检查，每次提交引擎都会验证。',
    shot: 'CONSTRAINT HpNonNegative 卡片居中；左侧「hp < 0 → 禁止」图示；右侧一枚盾牌，提交闸门处逐一校验。',
  },
  {
    id: 'c3-8', ch: 'ch3', scene: 'ch3.goalKinds', lead: 0.6, tail: 1.4, pad: true,
    narr: '规则的右边是目标：表原子、比较、赋值、否定、子查询。变量要么被正原子绑定，要么由赋值算出；否定不能引入新变量。',
    shot: '五类目标做成五张卡片（原子 / 比较 / 赋值 / 否定 / 子查询）排开；下方「三阶段」条：正原子 → 赋值 → 比较与否定。',
  },
  {
    id: 'c3-9', ch: 'ch3', scene: 'ch3.permissions', lead: 0.6, tail: 1.4, pad: true,
    narr: '分工在语义上就定死了：规则只读、只推、不改；约束只在事务的检查点生效；操作是唯一能改写世界的地方。',
    shot: '三块面板：RULE（读取世界）、CONSTRAINT（否决提交）、OPERATION（改写世界）；权限标签与箭头清晰分开。',
  },
  {
    id: 'c3-10', ch: 'ch3', scene: 'ch3.opAnatomy', lead: 0.6, tail: 1.2, pad: true,
    narr: '最后是 OPERATION，一次事务。REQUIRES 写前提；WHERE 算中间值，随机数只允许出现在这里；EFFECTS 写世界怎么改：扣法力、扣血、把行动权交给下一个人。',
    shot: 'UseSkill 操作三区着色：REQUIRES / WHERE / EFFECTS；每区右侧伸出注释箭头；RANDOM 用金色锁标记在 WHERE 区。',
  },
  {
    id: 'c3-11', ch: 'ch3', scene: 'ch3.opUnavailable', lead: 0.6, tail: 1.4, pad: true,
    narr: '如果前提不成立，这次操作不会抛异常，而是返回不可用，并告诉你卡在第一条不满足的目标上。',
    shot: 'REQUIRES 逐条检查动画：通过的打勾，第一条失败的变红并放大；右侧输出 UNAVAILABLE 与 failedGoal。',
  },
  {
    id: 'c3-12', ch: 'ch3', scene: 'ch3.commandMap', lead: 0.5, tail: 1.4, pad: true,
    narr: 'COMMAND 是它对外的名字。玩家说 use_skill，映射到操作 UseSkill；它没有执行体，只有参数的一一映射。',
    shot: '左「use_skill(battle, actor, target, skill)」→ 右「UseSkill(battle, actor, target, skill)」四条参数线连缀；下方注明「无执行体」。',
  },
  {
    id: 'c3-13', ch: 'ch3', scene: 'ch3.fullBlueprint', lead: 0.7, tail: 2.4, pad: true,
    narr: '把这些放在一起，就是一条技能释放的完整规则：谁可以用、打多少、什么结果不允许、世界怎么改变。没有一行过程式代码。',
    shot: '蓝图四象限拼合：谁能用(CanUseSkill) / 打多少(Damage×2) / 什么不允许(HpNonNegative) / 怎么改(UseSkill EFFECTS)；再与源码列并置。',
  },

  // ============================================================ 04 解释器如何工作
  {
    id: 'c4-1', ch: 'ch4', scene: 'ch4.noCompiler', lead: 0.7, tail: 1.4, pad: true,
    narr: '现在看执行。先说清楚一个设计决定：CHALK 没有编译器，也不生成字节码或任何中间产物。它装载之后，直接解释。',
    shot: '完整链路 Source → Lexer → Parser → AST → 语义分析 → 装载模型 → 解释器 → 运行时 → 状态；上方幽灵节点 Compiler / IR / Bytecode 被划掉，角落标注 ADR-0001。',
  },
  {
    id: 'c4-2', ch: 'ch4', scene: 'ch4.lexer', lead: 0.5, tail: 1.2, pad: true, p: { stage: 1 },
    narr: '第一步，词法分析。源码被切成一个个记号：关键字、标识符、字面量、运算符。每个记号都记着它来自哪一行、哪一列。',
    shot: '源码行下方扫过一道光带，切出彩色记号块；记号块飞到下方，变成带 type / value / line:col 的卡片。',
  },
  {
    id: 'c4-3', ch: 'ch4', scene: 'ch4.lexer', lead: 0.5, tail: 1.2, pad: true, p: { stage: 2 },
    narr: 'CHALK 的关键字只有四十八个，大小写敏感；整数必须落在安全范围里，浮点是双精度，没有空值，注释有三种写法。',
    shot: '记号卡片收拢成三组：关键字 48 / 字面量（Int 安全范围、Float、String）/ 注释三种；右侧「无 NULL」提示。',
  },
  {
    id: 'c4-4', ch: 'ch4', scene: 'ch4.astBuild', lead: 0.5, tail: 1.6, pad: true,
    narr: '第二步，语法分析。递归下降，把记号流组装成抽象语法树。表、规则、约束、操作，每一种声明都变成有结构的节点。',
    shot: '记号流进入解析器；AST 自顶向下逐层长出：System → RuleDecl → Head / Body → Atom / Compare；嵌套深度上限 200 的护栏标记。',
  },
  {
    id: 'c4-5', ch: 'ch4', scene: 'ch4.sema', lead: 0.5, tail: 1.2, pad: true, p: { stage: 1 },
    narr: '第三步，语义分析，也是最重的一步。名字与类型是否一致，变量是否都被绑定，否定是否安全，规则体里有没有无法收敛的算术。',
    shot: '六项检查清单逐条打勾（重名/类型/绑定/否定安全/有界算术/聚合位置）；每项旁边冒出对应错误码（E_SEM_UNBOUND、E_SEM_UNSAFE_NEGATION…）。',
  },
  {
    id: 'c4-6', ch: 'ch4', scene: 'ch4.sema', lead: 0.5, tail: 1.6, pad: true, p: { stage: 2 },
    narr: '这些检查都在装载期完成，并且带着与源码一致的行列定位；模板展开出来的代码，也会把错误指回调用点和模板声明。',
    shot: '清单一侧弹出诊断卡片：file / line / col / code / related（展开帧）；高亮的错误位置在源码中闪烁。',
  },
  {
    id: 'c4-7', ch: 'ch4', scene: 'ch4.strata', lead: 0.5, tail: 1.8, pad: true,
    narr: '它还要画出规则之间的依赖图：同一层可以正递归；如果一条规则否定地依赖另一条，就必须排在更高的层；含否定的环，直接在装载期拒绝。',
    shot: '规则依赖图：Path→Path 正递归自环标为同层；BattleOver 经 NOT EXISTS 指向 EnemyAlive 的否定边被标红并要求升层；右侧输出 strata = 2。',
  },
  {
    id: 'c4-8', ch: 'ch4', scene: 'ch4.fixpoint', lead: 0.6, tail: 1.6, pad: true, p: { stage: 1 },
    narr: '装载完成，世界就绪。此后每一次查询、每一次试运行、每一次提交之前，解释器都会把所有规则重新推导一遍。用最小不动点：从已知事实出发，反复应用规则，直到没有新元组。',
    shot: '左侧表事实，右侧规则；轮次计数器跳动 R1 / R2 / R3；每一轮新元组以绿色飞入结果关系，重复元组被丢弃；最后显示「fixed point」。',
  },
  {
    id: 'c4-9', ch: 'ch4', scene: 'ch4.fixpoint', lead: 0.5, tail: 1.6, pad: true, p: { stage: 2 },
    narr: '顺序无关，结果唯一，而且可以直接表达传递闭包。求值有步数预算，超过就报错，不会死循环。',
    shot: '切换为 Path 传递闭包：链 1→2→3→4 逐轮扩张出 (1,2)(2,3)(3,4) → (1,3)(2,4) → (1,4)；步数预算条与 evalLimit 标注出现。',
  },
  {
    id: 'c4-10', ch: 'ch4', scene: 'ch4.notTranspile', lead: 0.5, tail: 1.4, pad: true,
    narr: '注意，它不是把规则翻译成 SQL，也不是翻译成 JavaScript。规则保留声明的形态，在内存模型上直接求值。',
    shot: '中央规则 AST 分别尝试指向 SQL / JS 的箭头被划掉；第三条路指向「内存装载模型 → 求值」，被点亮。',
  },
  {
    id: 'c4-11', ch: 'ch4', scene: 'ch4.txPipeline', lead: 0.6, tail: 1.8, pad: true,
    narr: '然后是一次操作。参数校验、求值前提、计算中间值、在草稿上应用效果、重新推导规则和视图、检查全部约束。任何一步失败，整个事务回滚，世界零变化。',
    shot: '七步事务闸门：参数 → REQUIRES → WHERE → EFFECTS(草稿) → 重推规则 → 约束 → 提交；下方回滚回路从任意一步折返，草稿作废。',
  },
  {
    id: 'c4-12', ch: 'ch4', scene: 'ch4.random', lead: 0.5, tail: 1.4, pad: true,
    narr: '随机数只在 WHERE 里抽取，并且只在提交成功时写进动作日志；回滚不消耗随机，所以重放可以确定。',
    shot: 'RANDOM(1,20) 位于 WHERE；mulberry32 抽取值滑入动作日志的 rngDraws；失败分支上抽取被划掉「作废」。',
  },
  {
    id: 'c4-13', ch: 'ch4', scene: 'ch4.runSlash', lead: 0.6, tail: 2.0, pad: true,
    narr: '我们拿真实示例跑一遍。Hero 用 Slash 攻击 Slime：伤害是二十加十五减二，三十三；Slime 的生命从四十变成七；回合加一，行动权交给 Slime。',
    shot: '真实命令输出（committed）；左：HP/MP 条与公式 20+15−2=33；右：diff 面板逐行点亮（hp 40→7，turn 1→2，active_actor 1→2）。',
  },
  {
    id: 'c4-14', ch: 'ch4', scene: 'ch4.runFireball', lead: 0.6, tail: 2.2, pad: true,
    narr: '如果换成火球呢？伤害四十三，超过四十点生命，算出负三。约束 HpNonNegative 立刻拦住，整次事务回滚，什么都没变。',
    shot: 'HP 条向下冲过零点、闪红；约束卡片弹出「E_INVARIANT · HpNonNegative」；整条事务轨道倒放回起点，revision 仍为 0。',
  },
  {
    id: 'c4-15', ch: 'ch4', scene: 'ch4.explainGoal', lead: 0.6, tail: 1.8, pad: true,
    narr: '失败也不是一句模糊的报错。前提不成立时，系统给出第一条不满足的目标，原样写出；为什么打不了，答案就在规则里。',
    shot: 'UseSkill 的 REQUIRES 列表：前几条打勾，CanUseSkill(...) 高亮为失败；终端输出 UNAVAILABLE 与 failedGoal；右侧引用 chips（Skill / PlayerCharacter / BattleState）。',
  },
  {
    id: 'c4-16', ch: 'ch4', scene: 'ch4.saveReplay', lead: 0.6, tail: 1.8, pad: true,
    narr: '同一套机制还带来三件事：存档、迁移和重放。存档带版本号和校验和；迁移按声明的步骤逐跳升级；重放用影子表把每一步的改动再套一遍，和历史逐字节比对。',
    shot: '三栏：存档卡（schemaVersion / checksum / actionLog）→ 迁移链 1→2→3；影子表逐步 applyDiff，每一步出现 verify ✓；最终「replay verified」。',
  },
  {
    id: 'c4-17', ch: 'ch4', scene: 'ch4.impactProve', lead: 0.6, tail: 2.0, pad: true,
    narr: '对 AI 来说，它不需要猜。影响分析回答：改这张表会波及哪些规则、约束和命令；证明树回答：这个推论，究竟由哪些事实和规则推出来。',
    shot: '左：影响图（PlayerCharacter → CanUseSkill / Damage / HpNonNegative / UseSkill / use_skill）；右：证明树 Owned(1,1,2) ← 规则 R0 + 事实 Inventory[1,1,2]。',
  },
  {
    id: 'c4-18', ch: 'ch4', scene: 'ch4.noArtifact', lead: 0.5, tail: 2.2, pad: true,
    narr: '而这一切都不需要编译产物：源码就是唯一的真相，装载即可运行，改了立刻生效。',
    shot: '文件夹里只有 system.chalk、content.chalkc 与一个校验和；「dist/」「build/」「*.ir」「*.bytecode」幽灵文件被划掉。',
  },

  // ============================================================ 05 从语言到游戏系统
  {
    id: 'c5-1', ch: 'ch5', scene: 'ch5.systemMap', lead: 0.6, tail: 1.2, pad: true,
    narr: '单条规则说明不了整套系统。真正的游戏是一组规则互相咬合：静态表提供角色与技能，存档表保存战斗状态，规则推出可用性和伤害，操作把一次释放变成事务。',
    shot: '分层系统图：静态表（上）/ 规则 / 操作 / 存档表（下）；节点间依赖箭头，命令从左侧入口进入。',
  },
  {
    id: 'c5-2', ch: 'ch5', scene: 'ch5.contentLoad', lead: 0.5, tail: 1.4, pad: true,
    narr: '看这条完整链路。内容包装载进来，Character、Skill、TurnNext、PlayerCharacter、BattleState 五张表就位。',
    shot: 'content.chalkc 的五行数据依次飞入五张表卡片；静态表标蓝、存档表标金；行计数 2/2/2/2/1 落位。',
  },
  {
    id: 'c5-3', ch: 'ch5', scene: 'ch5.contentLoad', lead: 0.5, tail: 1.2, pad: true, p: { stage: 2 },
    narr: '每一行都只是值；表没有默认行为，没有隐藏状态。所有会变化的东西，都必须在存档表里有一列。',
    shot: '镜头拉近两张存档表，逐列标注「会被改写」；静态表列被标「只读」；底部出现「没有隐藏状态」。',
  },
  {
    id: 'c5-4', ch: 'ch5', scene: 'ch5.queryDerive', lead: 0.5, tail: 1.6, pad: true, p: { stage: 1 },
    narr: '第一步，问世界：现在谁能出什么招？CanUseSkill 推出两组可用组合；Damage 推出所有攻防搭配的伤害。',
    shot: '查询语句与结果表并排：CanUseSkill 两行 (1,2,1)(1,2,2)；Damage 八行伤害表逐行浮现。',
  },
  {
    id: 'c5-5', ch: 'ch5', scene: 'ch5.queryDerive', lead: 0.5, tail: 1.2, pad: true, p: { stage: 2 },
    narr: '规则之间的关系不是调用，而是引用：CanUseSkill 引用表，UseSkill 引用规则，约束在事务末尾统一检查。',
    shot: '引用图：CanUseSkill ← 五张表；UseSkill → CanUseSkill / Damage / NextTurn；HpNonNegative 悬挂在提交闸门后。',
  },
  {
    id: 'c5-6', ch: 'ch5', scene: 'ch5.dryRunUnavail', lead: 0.5, tail: 1.6, pad: true,
    narr: '第二步，试运行。Slime 想放火球，但它没有法力。解释器只求值前提，不改世界，返回不可用，以及卡在哪一条。',
    shot: '命令 use_skill(1,2,1,1) → dry-run 面板；显示 actor_mp = 0 < mp_cost = 10；结果「不可用 · CanUseSkill(...)」，revision 0 未变。',
  },
  {
    id: 'c5-7', ch: 'ch5', scene: 'ch5.commitDiff', lead: 0.5, tail: 1.6, pad: true, p: { stage: 1 },
    narr: '第三步，提交。Hero 的 Slash 通过全部前提，扣血、换手，revision 从零变成一，动作日志记下这次提交。',
    shot: '执行闸门通过；revision 0 → 1；diff 卡片逐条展开。',
  },
  {
    id: 'c5-8', ch: 'ch5', scene: 'ch5.commitDiff', lead: 0.5, tail: 1.4, pad: true, p: { stage: 2 },
    narr: '这一步的返回值不是一句成功，而是一份按表分组的差异：哪些行新增、删除，哪些列从什么变成什么。',
    shot: 'diff 放大：PlayerCharacter 的 hp 40→7；BattleState 的 turn 1→2、active_side 0→1、active_actor 1→2；added/removed 为零。',
  },
  {
    id: 'c5-9', ch: 'ch5', scene: 'ch5.turnCycle', lead: 0.5, tail: 1.8, pad: true,
    narr: '第四步，继续打。Slime 行动，Hero 再行动；目标血量归零时，advance_turn 跳过阵亡者，规则 BattleOver 成立，finish_battle 把模式写成结束。',
    shot: '回合时间线：T1 Slime hp 40→7 → T2 Slime 攻击 Hero；随后 Hero 击杀 Slime(33) → 行动者阵亡 → advance_turn 跳过 → BattleOver → mode = FINISHED。',
  },
  {
    id: 'c5-10', ch: 'ch5', scene: 'ch5.turnCycle', lead: 0.5, tail: 1.6, pad: true, p: { stage: 2 },
    narr: '当被击杀的人恰好是下一个行动者，它会先以零血上场，再由 advance_turn 跳过。这个状态机，是规则作者用数据列和命令写出来的。',
    shot: '放大 TurnNext 环：1→2→1；hp=0 的节点用虚线框标「已阵亡」；advance_turn 的规则②路径高亮。',
  },
  {
    id: 'c5-11', ch: 'ch5', scene: 'ch5.engineKnows', lead: 0.6, tail: 1.8, pad: true,
    narr: '注意：引擎不知道什么是回合，什么是技能，什么算死亡。状态机是数据列，胜负是规则，推进状态是命令。这三样东西，全部由规则作者写出来。',
    shot: '中央大字「引擎不认识：回合 / 技能 / 死亡」；三列对应：状态机=数据列，胜负=规则，推进=命令。',
  },
  {
    id: 'c5-12', ch: 'ch5', scene: 'ch5.sevenSystems', lead: 0.5, tail: 1.4, pad: true, p: { stage: 1 },
    narr: '这正是它能跨类型的原因。同一套解释器，跑七套规则系统：经济和背包、回合战斗、任务、卡牌、地牢探索、属性克制与进化、桌面跑团的检定。',
    shot: '七张卡片依次翻出，每张带类型标签与模型规模（表 / 规则 / 约束 / 操作 / 命令 / 分层）。',
  },
  {
    id: 'c5-13', ch: 'ch5', scene: 'ch5.sevenSystems', lead: 0.5, tail: 1.4, pad: true, p: { stage: 2 },
    narr: '七套系统共用同一个装载、检查、求值、事务和重放引擎，语言里没有为任何一种玩法开过后门。',
    shot: '七张卡片向中心汇聚到「同一解释器 · 同一 Host API」；底部一行通过测试：examples 12/12，golden 10/10。',
  },
  {
    id: 'c5-14', ch: 'ch5', scene: 'ch5.zeroHits', lead: 0.5, tail: 2.2, pad: true,
    narr: '我们还做了一次静态扫描：在引擎源码里搜索游戏专用词，命中为零。换一套规则，不需要改引擎一行；换一份内容，连规则都不用改。',
    shot: '扫描光带掠过 src/ 文件清单，正则关键字滚动；终点打出 SCAN PASS files=25 hits=0；下方「改内容 0 行规则 / 换规则 0 行引擎」。',
  },

  // ============================================================ 06 规则工作台与 AI 接口
  {
    id: 'c6-1', ch: 'ch6', scene: 'ch6.workbench', lead: 0.6, tail: 1.6, pad: true,
    narr: '规则能被解释器读懂，也就能被工具读懂。CHALK Workbench，是一个面向规则系统的可视化工作台，像数据库客户端一样组织对象、数据与命令。',
    shot: '浏览器框内载入真实工作台界面（buy-item），镜头从整体推近左侧面板并高亮标题。',
  },
  {
    id: 'c6-2', ch: 'ch6', scene: 'ch6.workbenchLayout', lead: 0.5, tail: 1.8, pad: true, p: { stage: 1 },
    narr: '左边是对象树：静态表、存档表、视图、约束、操作、命令，按模块标注；中间是表数据和查询编辑器；右边是命令试运行、执行差异、证明、影响分析与存档管理。',
    shot: '同截图分三栏加标注框：对象树 / 表数据 + 查询编辑器 / 命令控制台 · 解析影响证明 · 存档面板。',
  },
  {
    id: 'c6-3', ch: 'ch6', scene: 'ch6.workbenchLayout', lead: 0.5, tail: 1.6, pad: true, p: { stage: 2 },
    narr: '你可以在查询编辑器里写 SQL 风格的查询，也可以试运行一条命令：不可用时看到具体失败目标；执行前必须确认，成功后看到按表分组的差异。',
    shot: '切换两张真实截图：03 不可用（failedGoal）与 05 执行差异（diff + 日志）；确认对话框缩略浮现。',
  },
  {
    id: 'c6-4', ch: 'ch6', scene: 'ch6.wbWrite', lead: 0.5, tail: 1.4, pad: true,
    narr: '写操作默认关闭。打开之后，每一次写仍然要逐次确认，并记录审计。这与 MCP 的权限模型是同一套：默认只读，写操作显式开启。',
    shot: '「只读模式」徽标与「写模式（逐次确认）」徽标切换；confirm 对话框示意；旁列审计字段（requestId / revision / tool / decision）。',
  },
  {
    id: 'c6-5', ch: 'ch6', scene: 'ch6.mcp', lead: 0.5, tail: 1.6, pad: true,
    narr: 'AI 代理通过 MCP 使用同一组能力：校验、浏览对象、读表、查询、试运行、影响分析、存档与迁移。它不直接读文件，所有调用都经过 Host API。',
    shot: 'AI Agent ↔ MCP Server ↔ Host API ↔ 工作区；工具 chips：chalk_validate / query / dry_run / impact（只读，绿）+ execute_command / save_snapshot（写，金，需 elicitation）。',
  },
  {
    id: 'c6-6', ch: 'ch6', scene: 'ch6.consistency', lead: 0.5, tail: 1.8, pad: true,
    narr: 'CLI、Workbench、MCP，加底层的 Host API，同一份输入必须得到同一份结果。这是仓库里的一致性测试，一直在守的边界。',
    shot: '四端（CLI / Workbench / MCP / Host）同输入汇聚到同一结果指纹；「CONSISTENCY 18/18」逐项打勾。',
  },
  {
    id: 'c6-7', ch: 'ch6', scene: 'ch6.consistency', lead: 0.5, tail: 1.4, pad: true, p: { stage: 2 },
    narr: '需要说明的是，它是规则工作台，不是游戏画面编辑器；画面和规则，本来就该分开。',
    shot: '「Workbench = 规则工作台」与「不是：低代码游戏制作器 / 画面编辑器」左右对照。',
  },

  // ============================================================ 07 它意味着什么
  {
    id: 'c7-1', ch: 'ch7', scene: 'ch7.separate', lead: 0.6, tail: 1.6, pad: true,
    narr: '回到最初的问题。游戏开发里，内容总在变，而规则需要被信任。CHALK 做的，是把这两件事分开：规则成为一份可检查的规范，内容成为可以随时替换的数据。',
    shot: '左「规则（系统定义）」右「内容（数据）」被一条边界隔开；内容侧换卡（角色/地图/道具）时，规则侧纹丝不动。',
  },
  {
    id: 'c7-2', ch: 'ch7', scene: 'ch7.pillars', lead: 0.5, tail: 1.6, pad: true,
    narr: '规则可以被解析、被推导、被证明、被重放；内容可以在不改规则的前提下增删。引擎只提供通用能力，它不认识任何一款具体的游戏。',
    shot: '环形五步：装载 → 推导 → 证明 → 重放 → 检查，光点循环；中心「规则 = 可执行规范」。',
  },
  {
    id: 'c7-3', ch: 'ch7', scene: 'ch7.pillars', lead: 0.5, tail: 1.4, pad: true, p: { stage: 2 },
    narr: '而一份规则系统，可以被人读、被工具检查、被 AI 修改，也可以被另一套完全不同的内容复用。',
    shot: '同一系统卡向外接出三类使用者（人 / 工具 / AI）与多份内容包（battle / card / mud / pokemon）。',
  },
  {
    id: 'c7-4', ch: 'ch7', scene: 'ch7.limits', lead: 0.6, tail: 1.8, pad: true,
    narr: '它也有清楚的边界：没有编译器和中间产物，没有空值，没有外连接和窗口函数，求值有步数上限，单个实例只有一个写者。这些写在规范和已知限制里，而不是藏在实现里。',
    shot: '「已知限制」列表逐条翻出（LIM-01…），右侧对应规范章节标记 §21；末尾落款「写明边界，而不是隐藏边界」。',
  },
  {
    id: 'c7-5', ch: 'ch7', scene: 'ch7.humanAI', lead: 0.5, tail: 1.8, pad: true, p: { stage: 1 },
    narr: '人类用自然语言讨论需求，用 DSL 写下精确定义；AI 读同一份定义，修改、检查、运行。两者之间不再靠反复解释来对齐，而是靠同一份可执行的规范。',
    shot: '左「人 · 自然语言」→ 中「DSL · 形式规范」（中心发光）← 右「AI · 读写同一份定义」；上方需求气泡，下方可执行规范。',
  },
  {
    id: 'c7-6', ch: 'ch7', scene: 'ch7.humanAI', lead: 0.5, tail: 1.4, pad: true, p: { stage: 2 },
    narr: '这也是为什么它选择声明式：声明比命令更容易被理解，也更容易被验证。',
    shot: '中央「DECLARATIVE」两侧展开三条理由：可读 / 可检查 / 可复用；命令式的灰影退场。',
  },
  {
    id: 'c7-7', ch: 'ch7', scene: 'ch7.future', lead: 0.5, tail: 1.8, pad: true, p: { stage: 1 },
    narr: '如果游戏规则可以像数据库结构一样被声明、检查和执行，那么未来的游戏工具，也许会从编写程序，转向设计和组织规则系统。',
    shot: '左侧「编写程序」代码窗口逐渐退后；右侧「设计规则系统」节点画布升起；中间箭头标注「工具的重心在移动」。',
  },
  {
    id: 'c7-8', ch: 'ch7', scene: 'ch7.future', lead: 0.5, tail: 1.8, pad: true, p: { stage: 2 },
    narr: '这个问题的答案还没有写完，但方向已经清楚：规则应当成为一种可以被共同使用的形式化语言。',
    shot: '右侧节点画布铺满全屏，汇成一句话：「规则，是人与机器共同的语言。」',
  },
  {
    id: 'c7-9', ch: 'ch7', scene: 'ch7.endcard', lead: 0.8, tail: 3.0, pad: true, p: { stage: 1 },
    narr: '设计规则，构建系统，创造游戏。这是 CHALK。',
    shot: '终卡：CHALK 标志 + 标语 Design Rules. Build Systems. Create Games.；底部一行小字：语言 · 解释器与运行时 · Workbench · MCP。',
  },
  {
    id: 'c7-10', ch: 'ch7', scene: 'ch7.endcard', lead: 0.4, tail: 4.0, pad: true, p: { stage: 2 },
    narr: '',
    shot: '终卡停留：架构自检动画（DSL → 解释器 → 运行时 → 游戏系统）循环一周后淡出至黑。',
  },
];

module.exports = {
  meta: {
    title: '重新思考游戏开发：一种面向游戏规则的声明式语言',
    subtitle: 'From Game Rules to Executable Systems — Designing a Domain-Specific Language for Games',
    width: 1920, height: 1080, fps: 30, targetSeconds: 1200,
    tagline: 'Design Rules. Build Systems. Create Games.',
  },
  chapters,
  beats,
};
