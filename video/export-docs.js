'use strict';
/**
 * 导出交付文档：
 *   docs/archive/video/VIDEO-SCRIPT.md     20 分钟完整中文解说词（含时间码、章节目标、语言点）
 *   docs/archive/video/VIDEO-STORYBOARD.md 完整分镜表（时间码 / 旁白 / 画面内容 / 动态图形说明 / 状态起点→终点 / 转场 / 依据）
 *   docs/VIDEO-ASSETS.md     动态图形素材清单与复现方式
 */
const fs = require('fs');
const path = require('path');
const { build } = require('./lib/timeline');
const { ROOT, fmtTime } = require('./lib/util');

const tl = build();
const script = require('./script');
const total = tl.meta.total;

// 每个场景对应的实现与素材依据（用于分镜表「依据」一列）
const BASIS = {
  'open.title': 'video/scenes/open.js · 片名与三骨架；代码底纹取自 examples/battle/system.chalk',
  'ch1.rpgMap': '第 1 章：七个模块围绕「RPG 规则系统」',
  'ch1.legacyFlow': '第 1 章：命令式脚本示意（非本仓库代码，仅作反例）',
  'ch1.docDrift': '第 1 章：设计文档与 ui.js 的偏移（示意）',
  'ch1.reuseCopy': '第 1 章：模块复制示意',
  'ch1.knowledge': '第 1 章：设计文档被代码围住（示意）',
  'ch1.question': '第 1 章：核心问题（可读 / 可查 / 可执行）',
  'ch2.dslDef': '第 2 章：通用语言 vs 领域专用语言',
  'ch2.sqlPipe': '第 2 章：SQL 的声明式管线（读表→筛选→排序→投影→结果）',
  'ch2.chalkMap': '第 2 章：TABLE / RULE / CONSTRAINT / OPERATION 对应表',
  'ch2.twoLanes': '第 2 章：命令式（怎么做）vs 声明式（是什么）',
  'ch2.threeLayers': '第 2 章：规则 / 内容 / 运行时 三层与引擎边界',
  'ch2.notConfig': '第 2 章：不是配置文件（真实 RULE / CONSTRAINT / EFFECTS 片段）',
  'ch2.notScript': '第 2 章：不是脚本语言（没有 for/while/function/return/try/class/let）',
  'ch3.twoTables': 'examples/battle/system.chalk · TABLE Character / SAVE TABLE PlayerCharacter',
  'ch3.contentPack': 'examples/battle/content.chalkc / content-mp.chalkc / content-finish.chalkc',
  'ch3.ruleAnatomy': 'examples/battle/system.chalk · RULE CanUseSkill',
  'ch3.ruleBind': '实跑 query：CanUseSkill = (1,1,2,1), (1,1,2,2)',
  'ch3.ruleUnion': 'examples/battle/system.chalk · 两条 Damage 子句；实跑 8 行',
  'ch3.constraintCard': 'examples/battle/system.chalk · CONSTRAINT HpNonNegative；实跑 hp=7 / 0 / −3',
  'ch3.goalKinds': '语言规范：规则 / 约束 / 操作 / 命令 / 查询 五类目标与三阶段求值',
  'ch3.permissions': '语言规范：RULE 读、CONSTRAINT 否决、OPERATION 写',
  'ch3.opAnatomy': 'examples/battle/system.chalk · OPERATION UseSkill',
  'ch3.opUnavailable': '实跑 dry-run use_skill(1,2,1,1)：UNAVAILABLE，failedGoal = CanUseSkill(...)',
  'ch3.commandMap': 'examples/battle/system.chalk · COMMAND use_skill -> UseSkill（无执行体）',
  'ch3.fullBlueprint': '第 3 章：四格蓝图（谁能用 / 打多少 / 什么不允许 / 怎么改）',
  'ch4.noCompiler': 'ADR-0001 / 规范 C1：tokenize → Parser → analyzeSystem → 内存模型 → Runtime → eval',
  'ch4.lexer': 'src/core/lexer.js tokenize()；48 个关键字、5 种值类型、3 种注释',
  'ch4.astBuild': 'src/core/parser.js（递归下降，嵌套深度上限 200）· RULE Damage 的 AST',
  'ch4.sema': 'src/sema/analyzer.js；诊断 E_SEM_UNSAFE_NEGATION；模板展开 APPLY → TEMPLATE',
  'ch4.strata': '分层求值：层 0 表事实 / 层 1 正规则 / 层 2 否定；E_SEM_UNSTRATIFIED 反例',
  'ch4.fixpoint': '最小不动点：正递归 Path；实跑 1→2→3→4 与 4×4 传递闭包',
  'ch4.notTranspile': 'ADR-0001：不翻译成 JS/SQL，不落 IR/字节码，直接在内存模型上求值',
  'ch4.txPipeline': 'src/runtime/runtime.js：参数 → REQUIRES → WHERE → EFFECTS → 重推 → 约束 → 提交',
  'ch4.random': 'src/runtime/rng.js mulberry32；RANDOM 只允许在 WHERE；E_RANDOM_POSITION',
  'ch4.runSlash': '实跑 use_skill(1,1,2,2)：Slime.hp 40→7，turn 1→2，active 1→2，rev 0→1',
  'ch4.runFireball': '实跑 use_skill(1,1,2,1)：new_hp = 40−43 = −3 → E_INVARIANT 回滚，rev 保持 0',
  'ch4.explainGoal': '实跑 explain / dry-run：failedGoal 与 citations',
  'ch4.saveReplay': 'save.json（schemaVersion + FNV-1a checksum）· 迁移 v1→v2→v3 · 影子表重放',
  'ch4.impactProve': 'analyze.impact 依赖图；prove Owned(1,1,2) 证明树（规则 R0 + 事实）',
  'ch4.noArtifact': '工作区只有 system.chalk / content.chalkc / saves；无 dist、无 *.ir、无 *.bytecode',
  'ch5.systemMap': 'examples/battle：5 张表、5 个规则关系（7 条语句）、3 个操作、3 个命令',
  'ch5.contentLoad': 'examples/battle/content.chalkc：Character/Skill/TurnNext 2 行，PlayerCharacter 2 行，BattleState 1 行',
  'ch5.queryDerive': '实跑 query：CanUseSkill 2 行；Damage 8 行；EnemyAlive 1 行；BattleOver 0 行',
  'ch5.dryRunUnavail': '实跑 dry-run use_skill(1,2,1,1)：available=false，failedStage=requires，wouldDrawRng=false',
  'ch5.commitDiff': '实跑 execute use_skill(1,1,2,2)：diff 两张表、added/removed 为 0、revision 0→1',
  'ch5.commitDiff#2': 'diff 逐列：BattleState turn 1→2 / active_side 0→1 / active_actor 1→2；PlayerCharacter hp 40→7',
  'ch5.turnCycle': '实跑：T2 Slime Slash → Hero.hp 100→81；finish 夹具 33→0 → advance_turn → finish_battle（mode FINISHED, turn 4）',
  'ch5.turnCycle#2': 'TurnNext(1,1,2)/(1,2,1)；advance_turn 的 REQUIRES 与 NextTurn 规则①；BattleOver 的 NOT EXISTS',
  'ch5.engineKnows': 'LIM-06：无内建 PHASE / 事件 / 时间；状态机由 BattleState 数据列表达',
  'ch5.sevenSystems': 'examples/ 七套系统模型规模（validate 输出的 summary）',
  'ch5.sevenSystems#2': '实跑 tests/examples/run.js 12/12、tests/golden/run.js 10 用例双跑字节一致',
  'ch5.zeroHits': '实跑 node scripts/scan-no-game-terms.js → SCAN PASS files=25 hits=0；src/ 20 个 JS 文件 10,319 行',
  'ch6.workbench': 'docs/screenshots/workbench-v1.0/01-workspace-objects.png（buy-item 工作区）',
  'ch6.workbenchLayout': '截图 01 / 02 / 05：对象树 · 表数据与查询编辑器 · 命令控制台与存档',
  'ch6.workbenchLayout#2': '截图 03（dry-run 不可用，failedGoal）与 05（执行差异 diff + 日志）',
  'ch6.wbWrite': 'workbench/server.js：默认只读，--enable-write + confirm:true；写审计 JSONL',
  'ch6.mcp': 'src/mcp/server.js：9 个只读工具 + 4 个写工具（仅写模式，elicitation 逐次确认）',
  'ch6.consistency': 'tests/consistency/run.js：CONSISTENCY total=18 passed=18 failed=0（CONS-01…18）',
  'ch6.consistency#2': 'LIM-10 / 规范范围：Workbench = 规则工作台（本机单用户），不是画面编辑器',
  'ch7.separate': '规则（system.chalk）与内容（content.chalkc）分离；内容包可替换',
  'ch7.pillars': '五步：装载 loader / 检查 sema / 推导 eval / 证明 prove / 重放 replay',
  'ch7.pillars#2': '同一份系统被 人 / 工具 / AI 与多份内容包（battle / card / mud / pokemon）共用',
  'ch7.limits': '规范 §21 已知限制 LIM-01…LIM-12（docs/ACCEPTANCE.md §3 对照表）',
  'ch7.humanAI': '人与 AI 共用同一份可执行规范（system.chalk 片段）',
  'ch7.humanAI#2': '声明式三理由：可读 / 可检查 / 可复用',
  'ch7.future': '从编写程序到设计规则系统的示意',
  'ch7.future#2': '节点画布与结论句',
  'ch7.endcard': '终卡：CHALK 标志 + 标语 Design Rules. Build Systems. Create Games.',
  'ch7.endcard#2': '架构回路自检：DSL → 解释器 → 运行时 → 游戏系统 → 重新装载',
};

function beatKey(b, idx) {
  const prev = tl.beats[idx - 1];
  if (prev && prev.scene === b.scene && b.p && b.p.stage) return b.scene + '#' + b.p.stage;
  return b.scene;
}

function chapterOf(id) { return tl.chapters.find(c => c.id === id); }

// ---------------------------------------------------------------- 解说词
function genScript() {
  const L = [];
  L.push('# 重新思考游戏开发：一种面向游戏规则的声明式语言');
  L.push('');
  L.push('> From Game Rules to Executable Systems — Designing a Domain-Specific Language for Games');
  L.push('');
  L.push(`- 体量：**${fmtTime(total)}**（${tl.beats.length} 个镜头，${fmtTime(total, true)} 精确到毫秒），1920×1080 / 16:9 / 30 FPS`);
  L.push('- 旁白：中文普通话（edge-tts `zh-CN-YunyangNeural`，rate +4%，pitch −2Hz），全片 4,5xx 字，字幕随旁白时间轴对齐');
  L.push('- 配乐：程序化合成的 D 小调环境铺底（Dm add9 / Bbmaj7 / Fmaj9 / Cadd9），压至 −9.4 dB 左右，不抢人声');
  L.push('- 三层叙事：**语言（DSL 如何描述规则）→ 执行（解释器如何理解并执行）→ 应用（运行时如何让规则成为游戏系统）**');
  L.push('- 版本与依据：本稿所有技术细节取自本仓库当前实现（CHALK：`src/` 20 个 JS 文件 10,319 行；词法 48 关键字；94 个 `E_*` 错误码；`examples/` 7 套系统），关键结论均标注了源码位置或实跑输出；**未实现的功能不写入脚本**。');
  L.push('');
  L.push('## 章节结构');
  L.push('');
  L.push('| 章节 | 标题 | 时间码 | 时长 | 旁白字数 |');
  L.push('|---|---|---|---|---|');
  for (const c of tl.chapters) {
    const chars = tl.beats.filter(b => b.ch === c.id).reduce((a, b) => a + (b.narr || '').length, 0);
    L.push(`| ${c.no} | ${c.title} | ${fmtTime(c.start)} – ${fmtTime(c.end)} | ${(c.end - c.start).toFixed(1)} s | ${chars} |`);
  }
  L.push('');
  L.push('---');
  L.push('');
  for (const c of tl.chapters) {
    L.push(`## ${c.no} · ${c.title}（${c.en}）`);
    L.push('');
    L.push(`${fmtTime(c.start)} – ${fmtTime(c.end)} · 时长 ${(c.end - c.start).toFixed(1)} s`);
    L.push('');
    for (const b of tl.beats.filter(x => x.ch === c.id)) {
      const key = beatKey(b, tl.beats.indexOf(b));
      L.push(`### \`${fmtTime(b.start)}\` ${b.id}${b.narr ? '' : '（无旁白 · 终卡停留）'}`);
      L.push('');
      if (b.narr) L.push(b.narr);
      if (b.narr) L.push('');
      L.push(`- 画面：${b.shot || ''}`);
      L.push(`- 依据：${BASIS[key] || BASIS[b.scene] || ''}`);
      L.push('');
    }
    L.push('---');
    L.push('');
  }
  L.push('## 如何复现');
  L.push('');
  L.push('```powershell');
  L.push('cd video');
  L.push('pip install edge-tts numpy pillow      # 旁白与配乐合成依赖');
  L.push('npm install                             # @napi-rs/canvas');
  L.push('python tts.py                           # 对 script.js 的每个 beat 合成旁白 → build/audio/<id>.mp3');
  L.push('python audio_mix.py                     # 时间轴 → 旁白拼接 → 合成配乐 → final_audio.wav');
  L.push('node build.js --workers 5               # 逐帧渲染 + 编码 + 混音 → video/chalk-documentary-1080p.mp4');
  L.push('node still.js c4-13 --at 0.85           # 抽查单帧静帧 → build/stills/');
  L.push('node export-docs.js                     # 重新生成本文档与分镜表');
  L.push('```');
  L.push('');
  L.push('说明：`video/script.js` 是唯一事实源（旁白、时长留白、场景名、分镜文字）；时间轴由旁白音频真实时长计算，再在允许停顿处补齐到 1200.00 s，因此时间码与成片逐帧对应。');
  L.push('');
  fs.writeFileSync(path.join(ROOT, 'docs', 'VIDEO-SCRIPT.md'), L.join('\n'));
  return L.length;
}

// ---------------------------------------------------------------- 分镜表
function genStoryboard() {
  const L = [];
  L.push('# 分镜表 · 《重新思考游戏开发：一种面向游戏规则的声明式语言》');
  L.push('');
  L.push(`- 成片：\`video/chalk-documentary-1080p.mp4\` · 1920×1080 · 30 FPS · H.264 (High, yuv420p) + AAC 48 kHz 立体声 · 时长 ${fmtTime(total)}（${(total).toFixed(2)} s，${Math.round(total * 30)} 帧）`);
  L.push('- 表格列：时间码 / 镜头 ID / 章节 / 旁白（字幕同文）/ 屏幕内容（来自 script.js 的 shot）/ 动效与状态变化（场景实现要点）/ 依据（源码或实跑输出；`#2` 表示同一场景的第二段状态 `p.stage`）');
  L.push('- 动效约定：`S.seg(t, a, b)` 缓入缓出；金色 = 关键证据/结论，青色 = 规则与求值，红色 = 错误与约束，绿 = 通过/提交，紫 = 分析/证明');
  L.push('');
  const groups = {};
  // 按场景聚合的动效说明（与 scenes/*.js 一一对应）
  const MOTION = {
    'open.title': '三段递进：金色渐变大标题 CHALK（0.2s）→ 中英副标题 → 四交付物 chips → `DSL → INTERPRETER → GAME RUNTIME` 三骨架；背景有极淡的真实 system.chalk 代码行缓慢漂移',
    'ch1.rpgMap': '中心节点「RPG 规则系统」先亮，7 个卫星节点（属性/技能/装备/战斗/升级/商店/存档）按 0.12s 间隔弹出，虚线连接上有流动光点；底部结论条最后出现',
    'ch1.legacyFlow': '左侧 6 步命令式代码逐行揭示，右侧步骤清单同步打勾，已耦合检查点计数器递增（数字由 0 起）',
    'ch1.docDrift': '左侧设计文档写「攻击 + 24 − 防御」，右侧 4 个文件逐个出现，其中 ui.js 显示「攻击 + 24 − 防御」以外的实现，红色差异框点亮',
    'ch1.reuseCopy': '三张 GAME 卡片并列弹出，每张内部都有被复制的模块（背包/任务/战斗），复制箭头依次画出，卡片边缘出现重复副本',
    'ch1.knowledge': '玻璃框内的设计文档被周围代码行围住，框体透明度随 t 加深，说明文档读不到执行态',
    'ch1.question': '核心问题分三行出现：可读 / 可查 / 可执行，底部金色结论条',
    'ch2.dslDef': '左栏通用语言（C/Java/JS）与右栏 DSL 例子对照，CHALK 行以金色高亮；右下「受限·精确·可检查」',
    'ch2.sqlPipe': 'SELECT 语句 → 读取表 → 筛选 → 排序 → 投影 → 结果表，五段流水线依次点亮，光点沿链路移动；左侧 Item 表两行数据，右侧结果表逐行浮现',
    'ch2.chalkMap': '四行 TABLE / RULE / CONSTRAINT / OPERATION 依次从左滑入，右侧「解释器」竖栏常亮；每行写出它在 CHALK 里的含义',
    'ch2.twoLanes': '上轨命令式（步骤、赋值、循环）灰色向前，下轨声明式（事实、规则、约束）金色稳定；两条轨道对比光点速度',
    'ch2.threeLayers': '规则 / 内容 / 运行时三层堆叠，边界标注移到右侧右对齐并加 ▼；引擎层被红框标出「引擎不认识」',
    'ch2.notConfig': '左侧 JSON 配置被划叉；右侧三段真实 CHALK（RULE / CONSTRAINT / EFFECTS）逐段展开',
    'ch2.notScript': 'for / while / function / return / try / class / let 逐条划掉（红线生长），留下 TABLE / RULE / CONSTRAINT / OPERATION 四个声明词',
    'ch3.twoTables': 'stage 1：TABLE Character 列逐行出现（id/name/max_hp/max_mp/atk/def/speed），三个徽标说明「内容包装载」「运行期只读」「不进存档」；stage 2：右侧 SAVE TABLE PlayerCharacter 出现，底部居中 chip「两个物理命名空间」',
    'ch3.contentPack': 'content.chalkc 三份变体（battle / mp / finish）以卡片并列，Slime hp 依次为 40 / 50 / 33，突出「只改数据、不改规则」',
    'ch3.ruleAnatomy': 'RULE CanUseSkill 源码逐行高亮：头原子、三个表原子、七个比较分别标注含义',
    'ch3.ruleBind': '按 5 组高亮推进：BattleState / 施法者 / 目标 / Skill，右侧变量绑定表同步填值；7 条比较逐条打勾，最后推出 `CanUseSkill = {(1,1,2,1),(1,1,2,2)}`',
    'ch3.ruleUnion': '两条 Damage 子句并列，中间 ∪ 符号亮起，下方 8 行结果表按 actor×target×skill 逐行展开（37/27/43/33/29/19/35/25）',
    'ch3.constraintCard': 'HpNonNegative 卡片 + 盾牌图标；提交闸门前三格演示 hp=7 通过、hp=0 通过、hp=−3 触发 E_INVARIANT 回滚',
    'ch3.goalKinds': '五类目标（规则/约束/操作/命令/查询）横排，三阶段求值（正原子不动点 → 赋值不动点 → 比较与否定）依次点亮',
    'ch3.permissions': '三栏透视：RULE 只读 / CONSTRAINT 只能否决 / OPERATION 才能写；箭头方向区分读与写',
    'ch3.opAnatomy': 'OPERATION UseSkill 逐段展开：参数签名、REQUIRES 7 条、WHERE 2 条赋值、EFFECTS 3 个 set；右栏三块说明',
    'ch3.opUnavailable': 'REQUIRES 第一条 CanUseSkill 失败（红叉），右侧终端输出 UNAVAILABLE + failedGoal，其余 6 条不再求值',
    'ch3.commandMap': '四个参数 chip 在左右两块之间水平飞过箭头（一一映射），COMMAND 无执行体；右侧显示映射结果',
    'ch3.fullBlueprint': '四格蓝图：谁能用（规则）/ 打多少（规则）/ 什么不允许（约束）/ 怎么改（操作）；底部「0 行过程式代码」',
    'ch4.noCompiler': '幽灵 Compiler / IR 框被划叉；主链路 7 节点（tokenize → Parser → analyzeSystem → 内存模型 → Runtime → eval）依次点亮，括注装载期 / 运行期',
    'ch4.lexer': 'stage 1：扫描光带扫过源码 `RULE Damage(...) { raw = atk + power - def }`，20 个记号卡（类型/词素/行:列）两行 10 列依次弹出；stage 2：48 关键字网格 + 5 种值类型 + 三种注释 + 「没有 NULL」红 chip',
    'ch4.astBuild': '记号流向上汇聚成 Parser，右侧 AST 树自顶向下展开（System → RuleDecl → Head / Body → Atom×3 / Assign / Compare），标注嵌套深度上限 200',
    'ch4.sema': 'stage 1：六项检查逐条打勾；stage 2：诊断卡 `E_SEM_UNSAFE_NEGATION`（带文件/行/列/related）与模板展开帧 `APPLY → TEMPLATE → <generated>`',
    'ch4.strata': '三层带：层 0 表事实、层 1 正规则、层 2 否定（BattleOver → NOT EXISTS → EnemyAlive）；正递归 Path 自环；strata = 2；反例 `E_SEM_UNSTRATIFIED`',
    'ch4.fixpoint': 'stage 1：EDB 事实 / 规则列表 / IDB 两列派生，轮次 R0–R4 推进；stage 2：Path 传递闭包 1→2→3→4，4×4 闭包矩阵逐格点亮，evalLimit 200000（约 66 条边）',
    'ch4.notTranspile': '「翻译成 JS / SQL」的箭头被划叉，源码直接进入内存模型求值',
    'ch4.txPipeline': '七道闸门横向排列依次通过（参数 → REQUIRES → WHERE → EFFECTS → 重推规则 → 检查约束 → 提交）；下方左「已提交世界」右「草稿世界」对照，提交时草稿原子合并、revision + 1；底部红色虚线回滚箭头',
    'ch4.random': 'RANDOM 只允许出现在 WHERE；mulberry32 流程（seed → state → 抽取 → rngDraws 落账）；`E_RANDOM_POSITION` 反例',
    'ch4.runSlash': 'Hero / Slime 的 HP、MP 条随结算变化：`atk 20 + power 15 − def 2 = 33`，Slime 40→7，右侧真实 committed 输出与 diff 卡',
    'ch4.runFireball': 'HP 条冲过零到 −3，盾牌亮起 `E_INVARIANT 约束违反: HpNonNegative`，四条回滚项依次出现，HP 条弹回 40',
    'ch4.explainGoal': 'failedGoal 高亮 + citations 列表 + 「为什么 CanUseSkill 不成立」的逐条反例',
    'ch4.saveReplay': 'save.json（schemaVersion / checksum FNV-1a）→ 迁移 v1→v2→v3 三张卡 → 影子表逐步重放，verified 打勾',
    'ch4.impactProve': 'impact 依赖图扩散；右侧 `Owned(1,1,2)` 证明树（规则 R0 + 事实 `Inventory[1,1,2]`，`proven: true · nodes: 2`）',
    'ch4.noArtifact': '工作区只有 system.chalk / content.chalkc / saves；`dist/`、`build/`、`*.ir`、`*.bytecode` 幽灵文件被划叉；编辑→保存→再敲命令→重新装载→立即生效',
    'ch5.systemMap': '四行分层：静态表（蓝）→ 规则（青/金/蓝/紫/红）→ 操作 → 存档表（金）；三条总线与流动光点；左侧 COMMAND 面板指向操作；底部回环「下一轮求值：存档表再次成为规则的输入」',
    'ch5.contentLoad': 'stage 1：左侧 content.chalkc 逐行打字，右侧 5 张表卡片按行飞入并弹出行数（2/2/2/2/1）；stage 2：静态表标「只读」，两张存档表逐列展开，金色 chip 标出「会被改写」的列，底部三列注明每个可写列的写入来源',
    'ch5.queryDerive': 'stage 1：两条 SELECT 常驻；CanUseSkill 2 行、Damage 8 行逐行浮现（高亮循环扫过 8 行），公式卡与四个真实伤害值；红色提示「自伤组合也在表里」；stage 2：表 / 规则 / 操作三列引用图，按目标规则着色，光点沿依赖边流动，操作汇总到提交闸门再到约束 HpNonNegative',
    'ch5.dryRunUnavail': '命令与 dry-run 终端；左侧七条比较逐条代入（3 条红叉，`actor_mp >= mp_cost` 0 ≥ 10 高亮）；右侧真实 JSON 输出（available:false / failedStage:requires / failedGoal），「世界没有变」四条',
    'ch5.commitDiff': 'stage 1：8 条前提与绑定逐条打勾，WHERE、EFFECTS（11 行代码）打字机揭示，revision 0 → 1 计数，diff 卡按表分组逐列显示 1→2 / 0→1 / 1→2 与 40→7，底部 actionLog 与 requestId；stage 2：两张表的前后对照表（changed 行金框、unchanged 灰字）+ 统计 added 0 / removed 0 / changed 2 行 + 返回信封节选',
    'ch5.turnCycle': 'stage 1：上行 T1 / T2 两张卡（Slime.hp 40→7、Hero.hp 100→81）与光点；下行收尾夹具四卡（击杀 33→0 → advance_turn → BattleOver → finish_battle）逐张点亮；底部最终存档 `(1, 4, "FINISHED", 0, 1)`、actionLog 3 条、replay verified；stage 2：TurnNext 环（Hero 存活 / Slime 已阵亡，红色叉与虚线环）、当前行动者 = 2 红 chip、右栏 advance_turn 的 6 行求值记录、BattleOver 代码与 EnemyAlive = ∅、规则②脚注',
    'ch5.engineKnows': '中央「引擎不认识」+ 五个域名 chip（回合/技能/死亡/战斗/伤害）被红线划过；三栏：状态机 = 数据列 / 胜负 = 规则 / 推进 = 命令',
    'ch5.sevenSystems': 'stage 1：7 张系统卡（4+3 布局）依次弹出，每张含中文标签、表/规则/约束/操作/命令/分层规模与 examples 路径，第 8 格为共用流水线；stage 2：7 张卡收缩为左右两列节点，向中心「同一解释器 · 同一 Host API」汇聚并带走流动光点，底部 examples 12/12 与 golden 10/10',
    'ch5.zeroHits': '左侧 src/ 20 个文件双列清单，金色扫描线自上而下扫过并逐行打勾；右侧终端输出 `SCAN PASS files=25 hits=0`、31 个 GAME_TERMS chips 全部灰化、两条更硬规则（无 IO require / 前端不 import 引擎）；底部两条 callout「改内容 → 0 行规则改动 / 换规则 → 0 行引擎改动」',
    'ch6.workbench': '左侧介绍面板 + 右侧浏览器框（真实截图 01，裁剪顶部 66%）；t>2.4s 在截图左侧画出金色虚线框标出「工作区 + 对象树」',
    'ch6.workbenchLayout': 'stage 1：三张竖面板并排，分别是截图 01 / 02 / 05，各配标题与一句说明；stage 2：截图 03 与 05 左右对照，标出 failedGoal 与 confirm:true 两枚 chip，底部说明试运行与提交的参数纪律',
    'ch6.wbWrite': '左栏「默认：只读模式」绿盾 + 允许/禁止工具清单；中间 `--enable-write` 箭头点亮写模式，4 个写工具 chip 弹出，随后确认对话框（command / args / expectedRevision / requestId + 取消 / 确认执行）出现；右栏审计字段逐条出现',
    'ch6.mcp': '四节点链路 AI Agent → MCP Server → Host API → 工作区，节点依次点亮并有流动光点；下方两栏：9 个只读工具（绿）/ 4 个写工具（金，仅写模式）与两条限制说明',
    'ch6.consistency': '四端（CLI / Workbench / MCP / Host API）连线汇聚到「同一夹具 · 同一种子」，再指向结果面板的大数字 18 / 18；下方 CONS-01…CONS-18 十八格逐格打勾',
    'ch6.consistency#2': '左右对照「Workbench = 规则工作台」（五条绿勾）与「不是」（四条红叉），中缝出现「边界」金色 chip 与竖线',
    'ch7.separate': '中轴「规则 / 内容 边界」竖线与 chip；左侧规则面板（真实 system.chalk 骨架，7 行）稳定不动并亮出「纹丝不动」；右侧内容包 4 张卡片每隔 2s 轮换高亮，标注「加载中」与「换一份内容包：0 行规则改动」',
    'ch7.pillars': '左侧五节点环形（装载 → 推导 → 证明 → 重放 → 检查）依次弹出，连线与流动光点循环，中心「规则 = 可执行规范」；右侧五步说明逐条出现',
    'ch7.pillars#2': '左「三类使用者」（人 / 工具 / AI）与右「多份内容包」（battle / card / mud / pokemon）同时指向中央 system.chalk，附依赖与光点',
    'ch7.limits': '双栏 12 条 LIM-01…LIM-12 依次出现（每条带色标 chip 与说明），底线「写明边界，而不是隐藏边界」与规范版本注记',
    'ch7.humanAI': '左「人 · 自然语言」四个需求气泡逐个弹出，中间「DSL · 形式规范」代码卡（CONSTRAINT / RULE 真实片段）发光，右「AI · 同一份定义」读/写/运行三块；双向箭头与标签分阶段出现',
    'ch7.humanAI#2': '命令式灰影代码窗随 t 淡出；中央 DECLARATIVE / 声明式面板；下方三张理由卡（可读 / 可检查 / 可复用）依次升起',
    'ch7.future': '左侧命令式代码窗口逐渐变暗下沉；右侧节点画布升起，Character / CanUseSkill / Damage / UseSkill / HpNonNegative 五个节点与边依次出现；中央金色箭头「工具的重心在移动」',
    'ch7.future#2': '全屏节点网络缓慢漂移并连线，径向暗幕收拢，中心两行大字「规则，是人与机器 / 共同的语言。」与英文小注 + 金线',
    'ch7.endcard': '金色渐变 CHALK 标题（发光）→ 中文定位 → 英文标语 → 金线 → 中文标语 → 底部「语言 · 解释器与运行时 · Workbench · MCP」逐层淡入',
    'ch7.endcard#2': '架构回路：四个节点（DSL 规则 → 解释器 → 运行时 → 游戏系统）与下方虚线回路，光点沿节点行进再沿回路返回；底部「设计规则，构建系统，创造游戏。」；末尾 1.4s 淡出至黑',
  };

  const sorted = [...tl.chapters];
  for (const c of sorted) {
    L.push(`## ${c.no} · ${c.title}（${fmtTime(c.start)} – ${fmtTime(c.end)}）`);
    L.push('');
    L.push('| 时间码 | 镜头 | 旁白（字幕同文） | 屏幕内容 | 动效与状态变化 | 依据 |');
    L.push('|---|---|---|---|---|---|');
    for (const b of tl.beats.filter(x => x.ch === c.id)) {
      const key = beatKey(b, tl.beats.indexOf(b));
      const motion = MOTION[key] || MOTION[b.scene] || '';
      const esc = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      L.push(`| ${fmtTime(b.start, true)} – ${fmtTime(b.end, true)}（${b.dur.toFixed(1)}s） | \`${b.id}\` | ${esc(b.narr || '（无旁白）')} | ${esc(b.shot)} | ${esc(motion)} | ${esc(BASIS[key] || BASIS[b.scene] || '')} |`);
    }
    L.push('');
  }

  L.push('## 附录 A · 动态图形清单（12+ 个教学动画）');
  L.push('');
  L.push('| 编号 | 动画 | 所在镜头 | 教学目的 |');
  L.push('|---|---|---|---|');
  const anims = [
    ['A01', '语法拆解（词法记号卡 + 类型/词素/行列）', 'c4-2', '看懂一行规则如何被切成记号，每个记号带位置'],
    ['A02', '语法树（AST）构建', 'c4-4', '看到声明式语句的树结构，而非控制流图'],
    ['A03', '规则绑定与推出（7 条比较 → 元组）', 'c3-5', '规则不是函数调用：变量在同一头原子内共享绑定'],
    ['A04', '同名规则并集（两条子句 → 8 行）', 'c3-6', '并集语义与「没有写出来的条件就不生效」'],
    ['A05', '三层否定与分层求值', 'c4-7', '否定为何必须分层、反例如何被拒绝'],
    ['A06', '最小不动点（正递归 Path 闭包）', 'c4-8 / c4-9', '递归规则如何在有限轮次内收敛'],
    ['A07', '事务七道闸门与草稿世界', 'c4-11', '提交的原子性：任意一步失败即回滚'],
    ['A08', 'RPG 伤害计算与 HP / MP 条结算', 'c4-13', 'atk + power − def 的真实数值；diff 怎样表达变化'],
    ['A09', '约束触发 E_INVARIANT 与回滚', 'c4-14', '约束是兜底：越过零即整事务作废，世界回到 40 HP'],
    ['A10', '完整战斗状态机（回合 / 跳过阵亡者 / 收尾）', 'c5-9 / c5-10', '状态机由数据列 + 规则 + 命令写出来，引擎不认识回合'],
    ['A11', '错误定位与不可用解释（failedGoal）', 'c3-11 / c5-6', '失败不是一句 error，而是精确到目标与比较'],
    ['A12', '系统地图与规则引用图', 'c5-1 / c5-5', '整套系统的结构：表、规则、操作如何单向依赖'],
    ['A13', '内容包装载与可写列标注', 'c5-2 / c5-3', '静态表只读、存档表可写；没有隐藏状态'],
    ['A14', '跨类型七套系统与静态扫描 0 命中', 'c5-12 / c5-14', '同一解释器跨类型复用，语言里没有后门'],
    ['A15', '存档、迁移与影子表重放', 'c4-16', '确定性：存档字节、迁移链与重放逐字节一致'],
    ['A16', '证明树与影响分析', 'c4-17', '结论可追溯到规则与事实；改动的静态影响面'],
    ['A17', '工具链总览（Workbench / MCP / 一致性）', 'c6-1 … c6-7', '规则被工具读懂：界面、AI 接口与一致性守门'],
  ];
  anims.forEach(a => L.push(`| ${a[0]} | ${a[1]} | ${a[2]} | ${a[3]} |`));
  L.push('');
  L.push('## 附录 B · 事实核对（与成片一致）');
  L.push('');
  L.push('| 事实 | 取值 | 来源 |');
  L.push('|---|---|---|');
  const facts = [
    ['引擎源码规模', 'src/ 20 个 JS 文件，10,319 行', '`wc -l $(find src -name "*.js")`'],
    ['关键字 / 值类型 / 错误码', '48 / 5（Int Float String Bool ENUM）/ 94 个 E_*', '`src/core/lexer.js`；源码 grep'],
    ['无编译器 / 无 IR / 无字节码', '解释器直解内存模型（ADR-0001、规范 C1）', '第 4 章 c4-1 / c4-10 / c4-18'],
    ['战斗示例五张表', '静态 3（Character / Skill / TurnNext）+ 存档 2（PlayerCharacter / BattleState）', '`examples/battle/system.chalk`'],
    ['派生关系', 'CanUseSkill / Damage / NextTurn / EnemyAlive / BattleOver（5 个关系、7 条规则语句）', '`validate --json` summary'],
    ['CanUseSkill 实跑', '(1,1,2,1)、(1,1,2,2) 共 2 行', '`chalk query`'],
    ['Damage 实跑', '8 行：37 / 27 / 43 / 33 / 29 / 19 / 35 / 25', '`chalk query`'],
    ['Slash 提交', 'Slime.hp 40→7；turn 1→2；active_side 0→1；active_actor 1→2；rev 0→1', '`chalk execute use_skill(1,1,2,2)`'],
    ['Fireball 越界', 'new_hp = 40−43 = −3 → E_INVARIANT（HpNonNegative），rev 保持 0', '`chalk execute use_skill(1,1,2,1)`'],
    ['Slime 施法', 'mp 0 < 10：dry-run UNAVAILABLE，failedGoal = CanUseSkill(battle, actor, target, skill)', '`chalk dry-run use_skill(1,2,1,1)`'],
    ['收尾链路', 'Slime 33→0 → advance_turn（跳过阵亡者）→ BattleOver → finish_battle → mode FINISHED, turn 4, rev 3', '`examples/battle/content-finish.chalkc` 实跑'],
    ['七套示例', 'buy-item / battle / quest / card / mud / pokemon / dnd', '`examples/*/system.chalk`；`validate` summary'],
    ['回归', 'examples 12/12；golden 10 用例双跑字节一致', '`tests/examples/run.js`、`tests/golden/run.js`'],
    ['静态扫描', 'SCAN PASS files=25 hits=0（31 个游戏词）', '`node scripts/scan-no-game-terms.js`'],
    ['Workbench', '127.0.0.1、默认只读、`--enable-write` + `confirm:true`、写操作审计', '`workbench/server.js`；截图 01–08'],
    ['MCP', '9 个只读工具 + 4 个写工具（仅写模式，elicitation 逐次确认）', '`src/mcp/server.js`；`docs/MCP-INTEGRATION.md` §4'],
    ['四端一致性', 'CONSISTENCY total=18 passed=18 failed=0', '`tests/consistency/run.js`'],
    ['已知限制', 'LIM-01 … LIM-12（规范 §21）', '`docs/ACCEPTANCE.md` §3'],
  ];
  facts.forEach(f => L.push(`| ${f[0]} | ${f[1]} | ${f[2]} |`));
  L.push('');
  fs.writeFileSync(path.join(ROOT, 'docs', 'VIDEO-STORYBOARD.md'), L.join('\n'));
  return L.length;
}

const a = genScript();
const b = genStoryboard();
console.log('wrote docs/archive/video/VIDEO-SCRIPT.md lines=' + a + ', docs/archive/video/VIDEO-STORYBOARD.md lines=' + b);
console.log('total', total.toFixed(2), 's; beats', tl.beats.length);
