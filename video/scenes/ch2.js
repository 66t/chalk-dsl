'use strict';
const S = require('../kit');
const { C, FONT, W, H } = S;

module.exports = {
  // ------------------------------------------------------------ 2.1 什么是 DSL
  dslDef(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '领域专用语言：不追求什么都能写', 'DOMAIN-SPECIFIC LANGUAGE');
    const focus = S.seg(t, 1.2, 2.4);

    // 左：通用语言
    S.panel(g, 96, 210, 800, 660, { title: '通用编程语言', tag: 'GENERAL-PURPOSE', accent: C.dim, fill: 'rgba(12,16,24,0.88)', alpha: 0.55 + 0.45 * (1 - focus * 0.3) });
    const gp = ['JavaScript', 'Python', 'C++', 'Java', 'Rust', 'Go'];
    gp.forEach((s, i) => {
      S.chip(g, 136 + (i % 3) * 250, 300 + Math.floor(i / 3) * 74, s, C.dim, { size: 24, mono: true, alpha: 0.9 * (1 - focus * 0.45), padX: 22 });
    });
    S.txt(g, '什么都能写', 132, 506, { size: 36, color: C.ink2, weight: 800, alpha: 1 - focus * 0.4 });
    ['灵活：图灵完备，可以表达任何计算', '通用：不偏向任何领域', '代价：游戏规则只能靠“约定”维持', '语法能表达过程，却不能直接声明一条规则'].forEach((s, i) => {
      S.txt(g, '· ' + s, 136, 566 + i * 52, { size: 23, color: C.dim, weight: 500, alpha: (1 - focus * 0.3) });
    });

    // 右：DSL
    const pn = S.panel(g, 976, 210, 848, 660, { title: '领域专用语言 · DSL', tag: 'DOMAIN-SPECIFIC', accent: C.gold, fill: 'rgba(16,19,24,0.94)', alpha: 0.55 + 0.45 * S.seg(t, 0.4, 1.2), borderA: 0.55, glow: 20 * focus });
    const ex = [['SQL', '向数据库声明要什么', 0], ['正则', '声明一串文本的形状', 2], ['HTML / CSS', '声明文档结构与样式', 1], ['CHALK', '声明游戏规则系统', 3]];
    ex.forEach((e, i) => {
      const k = S.seg(t, 0.6 + i * 0.3, 1.2 + i * 0.3);
      const y = 296 + i * 94;
      const hot = e[0] === 'CHALK' && focus > 0.3;
      S.fillRR(g, 1012, y, 776, 76, 10, hot ? S.rgba(C.gold, 0.13) : 'rgba(255,255,255,0.03)', hot ? S.rgba(C.gold, 0.6) : 'rgba(255,255,255,0.08)', 1.3);
      S.txt(g, e[0], 1040, y + 48, { size: 30, color: hot ? C.gold2 : C.ink2, weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, e[1], 1290, y + 46, { size: 23, color: hot ? C.ink : C.dim, weight: 500, alpha: k });
      if (hot) S.txt(g, '← 本片', 1764, y + 46, { size: 18, color: C.gold, weight: 700, align: 'right', alpha: k * focus });
    });
    S.txt(g, '受限 · 精确 · 可检查', 1012, 724, { size: 34, color: C.gold2, weight: 800, alpha: S.seg(t, 2.0, 2.8) });
    S.txt(g, '它不把问题变成代码，而是把一类问题说到没有歧义。', 1012, 780, { size: 24, color: C.ink2, weight: 500, alpha: S.seg(t, 2.2, 3.0) });
    S.callout(g, 'DSL：不是更弱的语言，是更精确的语言', 1012, 838, { size: 22, color: C.gold, alpha: S.seg(t, 2.6, 3.4) });
  },

  // ------------------------------------------------------------ 2.2 SQL：声明 vs 机制
  sqlPipe(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '参照：SQL 把“要什么”和“怎么做”分开了', 'DECLARE THE RESULT — NOT THE PROCEDURE');
    S.codeBox(g, 300, 196, 1320, 136, [
      'SELECT name, price FROM Item',
      ' WHERE price <= 50 ORDER BY price DESC',
    ], { title: '一条查询：只声明结果的条件与顺序', tag: 'SQL', accent: C.gold, size: 32, lineH: 46, padTop: 16, headH: 40 });

    const stages = [
      ['读取表', 'Item 全表扫描', C.blue],
      ['筛选', 'price <= 50', C.teal],
      ['排序', 'price DESC', C.violet],
      ['投影', 'name, price', C.orange],
      ['结果', 'rows: 2', C.gold],
    ];
    const bw = 292, gap = 88, x0 = (W - (bw * stages.length + gap * (stages.length - 1))) / 2;
    stages.forEach((s, i) => {
      const k = S.seg(t, 0.5 + i * 0.45, 1.1 + i * 0.45);
      const bx = x0 + i * (bw + gap);
      S.node(g, bx, 408, bw, 96, s[0], s[1], s[2], { alpha: k, titleSize: 27, subSize: 17, subMono: true, glow: i === 4 ? 18 : 0 });
      if (i < stages.length - 1) {
        S.arrow(g, bx + bw + 8, 456, bx + bw + gap - 8, 456, { color: C.gold, alpha: k, dash: [7, 7], phase: -t * 42, lw: 2.2 });
      }
    });
    // 数据流动：源表 → 结果
    const src = [['1', 'Potion', 10], ['2', 'Sword', 100], ['3', 'Iron Shield', 45], ['4', 'Bomb', 60]];
    S.tableBox(g, 140, 580, 470, ['id', 'name', 'price'], src, { title: 'Item（3 行符合条件）', accent: C.blue, rowH: 38, size: 20 });
    const res = [['Iron Shield', 45], ['Potion', 10]];
    S.tableBox(g, 1310, 580, 470, ['name', 'price'], res, { title: '查询结果', accent: C.gold, rowH: 38, size: 20, reveal: S.seg(t, 2.8, 3.8) * 2 });
    S.arrow(g, 630, 720, 1290, 720, { color: C.gold, alpha: 0.7, dash: [8, 8], phase: t * 50, lw: 2 });
    S.txt(g, '不写循环 · 不写指针 · 不关心索引与连接顺序', 960, 790, { size: 24, color: C.ink2, weight: 500, align: 'center', alpha: S.seg(t, 2.4, 3.4), alpha: S.seg(t, 2.4, 3.4) });
    S.chip(g, 700, 826, '你声明的：结果', C.gold, { size: 22, });
    S.chip(g, 1000, 826, '数据库决定的：执行方式', C.blue, { size: 22 });
    S.callout(g, '声明式 = 描述「成立什么」，把「怎么做到」交给引擎', 960, 936, { size: 25, color: C.gold, align: 'center', alpha: S.seg(t, 3.0, 3.8) });
  },

  // ------------------------------------------------------------ 2.3 CHALK 借什么
  chalkMap(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, 'CHALK 借的是同一种分工', 'DECLARE THE RULES — THE INTERPRETER EXECUTES');
    const rows = [
      ['TABLE', '世界由哪些表构成', 'TABLE Character { id Int PRIMARY KEY  atk Int }', C.blue],
      ['RULE', '哪些关系成立', 'RULE Damage(actor, target, skill, dmg) { ... }', C.violet],
      ['CONSTRAINT', '哪些状态不被允许', 'CONSTRAINT HpNonNegative { ..., hp < 0 }', C.red],
      ['OPERATION', '哪些变化被允许', 'OPERATION UseSkill(...) { REQUIRES ... EFFECTS ... }', C.gold],
    ];
    rows.forEach((r, i) => {
      const k = S.seg(t, 0.35 + i * 0.55, 1.0 + i * 0.55);
      const y = 214 + i * 118;
      S.panel(g, 96, y, 1456, 100, { accent: r[3], alpha: k, fill: 'rgba(13,18,27,0.9)', r: 10 });
      S.txt(g, r[0], 120, y + 60, { size: 28, color: r[3], weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, r[1], 400, y + 60, { size: 27, color: C.ink, weight: 700, alpha: k });
      S.txt(g, r[2], 720, y + 58, { size: 19, color: C.dim, weight: 500, font: FONT.mono, alpha: k, maxW: 830 });
      S.arrow(g, 1566, y + 50, 1612, y + 50, { color: r[3], alpha: k, progress: S.seg(t, 2.4 + i * 0.12, 2.9 + i * 0.12) * 0.95, lw: 1.8 });
    });
    // 右侧收敛：交给解释器
    const k = S.seg(t, 2.2, 3.2);
    S.panel(g, 1624, 206, 200, 452, { accent: C.gold, alpha: k, fill: 'rgba(18,16,12,0.94)', glow: 22, title: '解释器', titleSize: 22 });
    ['装载', '推导', '检查', '事务'].forEach((s, i) => {
      S.txt(g, s, 1724, 330 + i * 78, { size: 26, color: C.gold2, weight: 700, align: 'center', alpha: k });
      if (i < 3) S.line(g, 1672, 350 + i * 78, 1776, 350 + i * 78, S.rgba(C.gold, 0.25), 1);
    });
    S.txt(g, '不写游戏循环 · 不写事件分发 · 不写存档代码', 96, 732, { size: 25, color: C.ink2, weight: 600, alpha: S.seg(t, 3.0, 3.8) });
    S.codeBox(g, 96, 766, 1728, 156, [
      '# 你写下的，是规则；不是「怎么跑」',
      'RULE CanUseSkill(battle, actor, target, skill) { ... }',
      'OPERATION UseSkill(...) { REQUIRES CanUseSkill(...)  EFFECTS { set ... } }',
    ], { accent: C.gold, size: 22, lineH: 38, noLine: true, alpha: S.seg(t, 3.2, 4.0) });
  },

  // ------------------------------------------------------------ 2.4 两条轨道
  twoLanes(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '两种思考方式：怎么做 vs 成立什么', 'IMPERATIVE vs DECLARATIVE');
    // 上轨 命令式
    S.panel(g, 96, 206, 1728, 300, { title: '命令式程序 · 告诉计算机怎么做', tag: 'HOW', accent: C.blue, fill: 'rgba(12,17,26,0.9)' });
    const imp = ['输入', '判断', '循环', '修改', '输出'];
    imp.forEach((s, i) => {
      const x = 150 + i * 326;
      S.node(g, x, 300, 240, 88, s, ['input()', 'if / else', 'for / while', 'state = …', 'print()'][i], C.blue, { alpha: 0.95, titleSize: 30, subSize: 17, subMono: true });
      if (i < 4) S.arrow(g, x + 244, 344, x + 322, 344, { color: C.blue, lw: 2, dash: [6, 7], phase: -t * 46, alpha: 0.8 });
    });
    S.txt(g, '顺序、分支、副作用都由你安排；改一条规则，要找到它在流程里的位置。', 128, 462, { size: 22, color: C.dim, weight: 500 });

    // 下轨 声明式
    S.panel(g, 96, 548, 1728, 340, { title: '声明式规则 · 告诉计算机世界是什么样', tag: 'WHAT', accent: C.gold, fill: 'rgba(18,17,13,0.92)', borderA: 0.55, glow: 16 });
    const dec = [['结构', 'TABLE / SAVE TABLE', C.blue], ['推论', 'RULE / VIEW', C.violet], ['约束', 'CONSTRAINT', C.red], ['事务', 'OPERATION / COMMAND', C.gold]];
    dec.forEach((s, i) => {
      const x = 130 + i * 424;
      const k = S.seg(t, 0.8 + i * 0.35, 1.5 + i * 0.35);
      S.node(g, x, 640, 380, 108, s[0], s[1], s[2], { alpha: k, titleSize: 34, subSize: 17, subMono: true, glow: 12 });
      if (i < 3) {
        const pts = [[x + 384, 694], [x + 420, 630], [x + 420, 760], [x + 384, 694]];
        S.arrow(g, x + 386, 694, x + 420, 694, { color: C.gold, lw: 1.6, alpha: 0.5 * k, head: false });
      }
    });
    S.txt(g, '不描述步骤，只描述：哪些表、哪些推论、哪些禁止、哪些原子变化。', 128, 802, { size: 24, color: C.ink2, weight: 600, alpha: S.seg(t, 2.4, 3.2) });
    S.callout(g, '顺序、递归、回滚、存档 —— 由引擎按语义负责', 128, 860, { size: 22, color: C.gold, alpha: S.seg(t, 2.8, 3.6) });
  },

  // ------------------------------------------------------------ 2.5 三层分离
  threeLayers(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '三个必须分开的东西：规则 · 内容 · 运行时', 'RULE SET  /  CONTENT  /  RUNTIME');
    const layers = [
      ['规则  system.chalk', '定义系统怎么运转', 'TABLE  RULE  CONSTRAINT  OPERATION  COMMAND', 'DRPG 的「物理定律」', C.gold],
      ['内容  content.chalkc', '提供这个世界里具体有什么', 'Character: (1, "Hero", 100, 30, 20, 8, 10)', '某个世界的「具体事实」', C.teal],
      ['运行时  Runtime', '只提供通用执行能力', '装载 · 求值 · 事务 · 随机 · 存档 · 重放', '一台不挑游戏的「执行机」', C.blue],
    ];
    layers.forEach((L, i) => {
      const k = S.seg(t, 0.3 + i * 0.55, 1.1 + i * 0.55);
      const y = 210 + i * 206;
      S.panel(g, 96, y, 1420, 172, { accent: L[4], alpha: k, fill: 'rgba(13,18,27,0.93)', borderA: 0.55, glow: i === 0 ? 0 : 0 });
      S.txt(g, L[0], 128, y + 60, { size: 35, color: L[4], weight: 800, alpha: k });
      S.txt(g, L[1], 128, y + 102, { size: 25, color: C.ink, weight: 600, alpha: k });
      S.txt(g, L[2], 128, y + 142, { size: 21, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
      S.txt(g, L[3], 1480, y + 60, { size: 22, color: C.ink2, weight: 600, align: 'right', alpha: k });
    });
    // 边界标注（放在层与层的间隙右侧，不压住正文）
    const b1 = S.seg(t, 1.6, 2.3), b2 = S.seg(t, 2.3, 3.0);
    S.line(g, 118, 392, 118 + 1376 * b1, 392, S.rgba(C.gold, 0.55), 1.5);
    S.txt(g, '装载时读入 · 运行期只读  ▼', 1496, 386, { size: 16, color: C.gold, weight: 700, alpha: b1, font: FONT.mono, align: 'right' });
    S.line(g, 118, 598, 118 + 1376 * b2, 598, S.rgba(C.blue, 0.55), 1.5);
    S.txt(g, '只执行规则，不认识任何玩法  ▼', 1496, 592, { size: 16, color: C.blue, weight: 700, alpha: b2, font: FONT.mono, align: 'right' });
    // 右侧「引擎不知道」
    const kk = S.seg(t, 2.6, 3.4);
    S.panel(g, 1556, 210, 268, 580, { accent: C.red, alpha: kk, fill: 'rgba(20,13,15,0.9)' });
    S.txt(g, '引擎不认识', 1584, 278, { size: 26, color: C.red, weight: 800, alpha: kk });
    ['火球', '回合', '暴击', '经验', '地图', 'Boss'].forEach((s, i) => {
      S.txt(g, s, 1584, 346 + i * 62, { size: 30, color: S.rgba(C.red, 0.85), weight: 700, font: FONT.mono, alpha: kk });
      S.line(g, 1582, 358 + i * 62, 1700, 358 + i * 62, S.rgba(C.red, 0.5), 2);
    });
    S.callout(g, '玩法由规则写出来，不是引擎内置的', 96, 900, { size: 23, color: C.gold, alpha: S.seg(t, 3.2, 3.9) });
  },

  // ------------------------------------------------------------ 2.6 不是配置格式
  notConfig(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '它不是配置格式：配置描述数据，它描述规则', 'NOT A CONFIG FILE');
    const gone = S.seg(t, 0.8, 1.8);
    // 左：JSON 配置
    g.save(); g.globalAlpha = 1 - gone * 0.72;
    S.codeBox(g, 96, 214, 700, 560, [
      '{',
      '  "type": "fireball",',
      '  "mp_cost": 10,',
      '  "power": 25,',
      '  "damage": "atk + power - def"',
      '}',
    ], { title: 'JSON 配置 · 只有数据', tag: 'CONFIG', accent: C.dim, size: 25, lineH: 46, noLine: true });
    S.txt(g, '谁来检查合法性？谁保证最低伤害？谁负责回滚？', 128, 808, { size: 21, color: C.dim, weight: 500, alpha: 1 - gone * 0.5 });
    g.restore();
    if (gone > 0.2) {
      g.save(); g.globalAlpha = gone;
      S.cross(g, 446, 494, 170, C.red, 0.75);
      S.fillRR(g, 128, 760, 420, 56, 10, S.rgba(C.red, 0.14), S.rgba(C.red, 0.55), 1.4);
      S.txt(g, '配置：是什么  ·  不回答「能不能」', 140, 796, { size: 21, color: C.red, weight: 700 });
      g.restore();
    }
    // 中间箭头
    const ak = S.seg(t, 1.0, 1.9);
    S.arrow(g, 820, 470, 900, 470, { color: C.gold, lw: 2.4, progress: ak, alpha: 1 - gone * 0.35 });
    S.txt(g, '不止描述', 860, 448, { size: 17, color: C.gold, weight: 700, align: 'center', alpha: ak });
    S.txt(g, '还要约束', 860, 508, { size: 17, color: C.gold, weight: 700, align: 'center', alpha: ak });

    // 右：规则三段（真实语法）
    const k = S.seg(t, 1.4, 2.4);
    S.codeBox(g, 930, 206, 878, 330, [
      'RULE Damage(actor, target, skill, dmg) {',
      '    Character(actor, _, _, _, atk, _, _)',
      '    Character(target, _, _, _, _, def, _)',
      '    Skill(skill, _, _, power, _)',
      '    raw = atk + power - def',
      '    raw > 0,  dmg = raw',
      '}',
      'RULE Damage(actor, target, skill, dmg) { ... raw <= 0, dmg = 1 }',
    ], { title: 'RULE · 条件成立，推论就成立', accent: C.violet, size: 19, lineH: 34, reveal: 9 * S.seg(t, 1.3, 2.6) });
    if (t > 1.9) {
      S.codeBox(g, 930, 560, 420, 250, [
        'CONSTRAINT HpNonNegative {',
        '    PlayerCharacter(_, _, _, hp, _)',
        '    hp < 0',
        '}',
      ], { title: 'CONSTRAINT · 禁止', accent: C.red, size: 18, lineH: 34, alpha: S.seg(t, 1.9, 2.5) });
      S.codeBox(g, 1378, 560, 430, 250, [
        'EFFECTS {',
        '    set PlayerCharacter(b, target)',
        '        { hp = target_hp - damage }',
        '}',
      ], { title: 'EFFECTS · 允许的变化', accent: C.gold, size: 18, lineH: 34, alpha: S.seg(t, 2.2, 2.8) });
    }
    S.callout(g, '规则 = 数据 + 条件 + 变化 + 约束，全部可检查', 96, 916, { size: 24, color: C.gold, alpha: S.seg(t, 3.2, 4.0), alpha: S.seg(t, 3.2, 4.0) });
  },

  // ------------------------------------------------------------ 2.7 也不是脚本语法糖
  notScript(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '也不是脚本语言的语法糖', 'NO LOOPS · NO FUNCTIONS · NO SIDE EFFECTS');
    const killed = [['for', 0.35], ['while', 0.7], ['function', 1.05], ['return', 1.4], ['try / catch', 1.75], ['class', 2.1], ['let / var', 2.45]];
    const bx = 150;
    killed.forEach((k, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 150 + col * 420, y = 216 + row * 112;
      const dead = S.seg(t, k[1] + 0.5, k[1] + 0.95);
      S.fillRR(g, x, y, 370, 82, 10, 'rgba(255,255,255,0.035)', 'rgba(255,255,255,0.10)', 1.2);
      S.txt(g, k[0], x + 28, y + 54, { size: 34, color: dead > 0.3 ? C.ghost : C.ink2, weight: 700, font: FONT.mono, alpha: 1 - dead * 0.55 });
      if (dead > 0) {
        g.save(); g.globalAlpha = dead;
        S.line(g, x + 18, y + 42, x + 18 + (330) * dead, y + 42, C.red, 3.2);
        g.restore();
      }
    });
    // 右侧留下的四个词
    const keep = [['RULE', '声明推论', C.violet], ['CONSTRAINT', '声明禁止', C.red], ['OPERATION', '声明事务', C.gold], ['COMMAND', '对外的名字', C.teal]];
    S.txt(g, '留下的只有声明', 1070, 250, { size: 26, color: C.dim, weight: 600, alpha: S.seg(t, 1.4, 2.2) });
    keep.forEach((k, i) => {
      const kk = S.seg(t, 2.0 + i * 0.3, 2.6 + i * 0.3);
      S.node(g, 1070, 286 + i * 118, 740, 96, k[0], k[1], k[2], { alpha: kk, mono: true, highlight: true, glow: 14, titleSize: 34, subSize: 20 });
    });
    S.callout(g, '没有控制流，没有副作用：只有可检查的关系与事务', 150, 902, { size: 24, color: C.gold, alpha: S.seg(t, 3.4, 4.2) });
  },
};
