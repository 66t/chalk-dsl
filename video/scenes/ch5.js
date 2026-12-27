'use strict';
/**
 * 第 05 章 · 从语言到游戏系统
 * 全部数据来自 examples/battle 的真实运行结果（seed 20261227）。
 */
const S = require('../kit');
const { C, FONT, W, H } = S;

function dots(g, x1, y1, x2, y2, t, color, n = 2, o = {}) {
  for (let i = 0; i < n; i++) {
    S.flowDot(g, x1, y1, x2, y2, t, {
      color, speed: o.speed || 0.42, offset: i / n + (o.off || 0), r: o.r || 3.2,
      alpha: o.alpha == null ? 1 : o.alpha,
    });
  }
}

function headBadge(g, x, y, text, color, alpha = 1) {
  S.chip(g, x, y, text, color, { size: 15, h: 30, padX: 12, alpha });
}

function bullets(g, x, y, items, o = {}) {
  const size = o.size || 20;
  const lh = o.lh || 34;
  const col = o.color || C.ink2;
  let yy = y;
  items.forEach((it, i) => {
    const k = S.seg(o.t == null ? 1 : o.t, (o.t0 || 0) + i * 0.12, (o.t0 || 0) + 0.5 + i * 0.12);
    if (k <= 0.01) { yy += lh; return; }
    S.dot(g, x + 6, yy - 7, 3.2, o.dot || C.gold, 0.85 * k);
    yy += S.para(g, it, x + 22, yy, o.maxW || 420, { size, color: col, weight: 500, lineH: lh, alpha: k });
    yy += (o.gap == null ? 8 : o.gap);
  });
  return yy;
}

module.exports = {
  // ============================================================ 5.1 整套系统的地图
  systemMap(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '整套系统：五张表、五条关系、三个操作', 'THE WHOLE SYSTEM — examples/battle · system.chalk + content.chalkc');

    // 左侧命令入口
    S.panel(g, 76, 206, 224, 610, { title: 'COMMAND', tag: '3', accent: C.teal, fill: 'rgba(10,15,22,0.94)', titleSize: 17, titleMono: true });
    const cmds = [['use_skill', '→ UseSkill'], ['advance_turn', '→ AdvanceTurn'], ['finish_battle', '→ FinishBattle']];
    cmds.forEach((c, i) => {
      const k = S.seg(t, 0.5 + i * 0.25, 0.9 + i * 0.25);
      const y = 292 + i * 96;
      S.txt(g, c[0], 96, y, { size: 18, color: C.ink, weight: 700, font: FONT.mono, alpha: k });
      S.txt(g, c[1], 96, y + 26, { size: 14, color: C.teal, weight: 500, font: FONT.mono, alpha: k * 0.9 });
    });
    S.txt(g, '参数一一映射', 96, 640, { size: 15, color: C.faint, weight: 500, alpha: S.seg(t, 1.3, 1.8) });
    S.txt(g, '没有执行体', 96, 668, { size: 15, color: C.faint, weight: 500, alpha: S.seg(t, 1.3, 1.8) });
    S.arrow(g, 300, 598, 336, 598, { color: C.teal, lw: 2, alpha: S.seg(t, 1.4, 1.9), progress: S.seg(t, 1.4, 1.9) });

    // 行坐标
    const rowStatic = { y: 206, h: 104 }, rowRule = { y: 372, h: 112 }, rowOp = { y: 546, h: 104 }, rowSave = { y: 712, h: 104 };
    // 静态表
    const statics = [
      ['Character', '静态表 · 7 列 · 2 行'],
      ['Skill', '静态表 · 5 列 · 2 行'],
      ['TurnNext', '静态表 · 行动顺序环 · 2 行'],
    ];
    statics.forEach((s, i) => {
      const k = S.seg(t, 0.2 + i * 0.12, 0.7 + i * 0.12);
      S.node(g, 340 + i * 504, rowStatic.y, 476, rowStatic.h, s[0], s[1], C.blue, { alpha: k, mono: true, subSize: 15, titleSize: 24 });
    });
    // 规则
    const rules = [
      ['CanUseSkill', '4 元 · 引用 3 张表', C.teal],
      ['Damage', '4 元 · 2 条子句取并集', C.gold],
      ['NextTurn', '4 元 · 2 条子句', C.blue],
      ['EnemyAlive', '2 元 · 引用 2 张表', C.violet],
      ['BattleOver', '2 元 · NOT EXISTS', C.red],
    ];
    rules.forEach((r, i) => {
      const k = S.seg(t, 0.9 + i * 0.1, 1.4 + i * 0.1);
      S.node(g, 340 + i * 296, rowRule.y, 280, rowRule.h, r[0], r[1], r[2], { alpha: k, mono: true, subSize: 13, titleSize: 21 });
      S.txt(g, 'RULE', 340 + i * 296 + 14, rowRule.y + 22, { size: 11, color: r[2], weight: 700, font: FONT.mono, alpha: k * 0.8, ls: 1 });
    });
    // 操作
    const ops = [
      ['UseSkill', '操作 · 7 条 REQUIRES', C.gold],
      ['AdvanceTurn', '操作 · 跳过已阵亡者', C.orange],
      ['FinishBattle', '操作 · 写入终态', C.red],
    ];
    ops.forEach((o, i) => {
      const k = S.seg(t, 2.0 + i * 0.14, 2.5 + i * 0.14);
      S.node(g, 340 + i * 504, rowOp.y, 476, rowOp.h, o[0], o[1], o[2], { alpha: k, mono: true, subSize: 15, titleSize: 24 });
      S.txt(g, 'OPERATION', 340 + i * 504 + 14, rowOp.y + 22, { size: 11, color: o[2], weight: 700, font: FONT.mono, alpha: k * 0.8, ls: 1 });
    });
    // 存档表
    const saves = [
      ['PlayerCharacter', '存档表 · 每个参战者一行 · hp / mp', C.gold],
      ['BattleState', '存档表 · 一行 · turn / mode / active_*', C.gold],
    ];
    saves.forEach((s, i) => {
      const k = S.seg(t, 2.6 + i * 0.14, 3.1 + i * 0.14);
      S.node(g, 340 + i * 756, rowSave.y, 728, rowSave.h, s[0], s[1], s[2], { alpha: k, mono: true, subSize: 15, titleSize: 24 });
      S.txt(g, 'SAVE TABLE', 340 + i * 756 + 14, rowSave.y + 22, { size: 11, color: s[2], weight: 700, font: FONT.mono, alpha: k * 0.8, ls: 1 });
    });

    // 连线：静态表 → 规则
    const busA = S.seg(t, 1.1, 1.8);
    S.line(g, 480, 342, 480 + (1664 - 480) * busA, 342, S.rgba(C.blue, 0.45), 1.6);
    statics.forEach((s, i) => S.line(g, 578 + i * 504, 310, 578 + i * 504, 342, S.rgba(C.blue, 0.45), 1.6, busA));
    rules.forEach((r, i) => {
      const cx = 480 + i * 296;
      const k = S.seg(t, 1.4 + i * 0.06, 1.8 + i * 0.06);
      S.arrow(g, cx, 342, cx, rowRule.y - 2, { color: r[2], lw: 1.8, alpha: 0.75, progress: k });
      if (k >= 1) dots(g, cx, 342, cx, rowRule.y, t, r[2], 1, { speed: 0.7, off: i * 0.17, r: 2.8 });
    });

    // 连线：规则 → 操作
    const busB = S.seg(t, 2.2, 2.8);
    S.line(g, 480, 514, 480 + (1664 - 480) * busB, 514, S.rgba(C.violet, 0.4), 1.6);
    rules.forEach((r, i) => S.line(g, 480 + i * 296, 484, 480 + i * 296, 514, S.rgba(r[2], 0.4), 1.4, busB));
    ops.forEach((o, i) => {
      const cx = 578 + i * 504;
      const k = S.seg(t, 2.5 + i * 0.08, 2.9 + i * 0.08);
      S.arrow(g, cx, 514, cx, rowOp.y - 2, { color: o[2], lw: 1.8, alpha: 0.8, progress: k });
      if (k >= 1) dots(g, cx, 514, cx, rowOp.y, t, o[2], 1, { speed: 0.75, off: i * 0.21, r: 2.8 });
    });

    // 连线：操作 → 存档表
    const busC = S.seg(t, 3.1, 3.7);
    S.line(g, 704, 682, 704 + (1460 - 704) * busC, 682, S.rgba(C.gold, 0.45), 1.6);
    ops.forEach((o, i) => S.line(g, 578 + i * 504, 650, 578 + i * 504, 682, S.rgba(o[2], 0.45), 1.5, busC));
    saves.forEach((s, i) => {
      const cx = 704 + i * 756;
      const k = S.seg(t, 3.4 + i * 0.08, 3.8 + i * 0.08);
      S.arrow(g, cx, 682, cx, rowSave.y - 2, { color: C.gold, lw: 2, alpha: 0.85, progress: k });
      if (k >= 1) dots(g, cx, 682, cx, rowSave.y, t, C.gold, 2, { speed: 0.8, off: i * 0.3, r: 3 });
    });

    // 回环：存档表 → 下一轮求值
    const loopA = S.seg(t, 4.2, 4.9);
    if (loopA > 0.01) {
      S.line(g, 1460, 816, 1460, 882, S.rgba(C.gold2, 0.5), 1.6, loopA);
      S.line(g, 1460, 882, 1460 - (1460 - 420) * loopA, 882, S.rgba(C.gold2, 0.5), 1.6);
      S.arrow(g, 420, 882, 352, 820, { color: C.gold2, lw: 1.8, alpha: 0.8, progress: S.seg(t, 4.6, 5.0) });
      S.txt(g, '下一轮求值：存档表再次成为规则的输入', 760, 912, { size: 19, color: C.gold2, weight: 600, alpha: S.seg(t, 4.7, 5.2) });
      if (loopA >= 1) dots(g, 1460, 882, 420, 882, t, C.gold2, 3, { speed: 0.5, r: 3 });
    }
  },

  // ============================================================ 5.2 / 5.3 内容包装载
  contentLoad(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '装载：一份内容包，五张表就位', 'CONTENT PACK — examples/battle/content.chalkc');
      S.codeBox(g, 96, 206, 800, 436, [
        'CONTENT PACK "battle" VERSION 1;',
        '',
        'Character: (1, "Hero", 100, 30, 20, 8, 10),',
        '           (2, "Slime", 40, 0, 12, 2, 5);',
        'Skill: (1, "Fireball", 10, 25, "magic"),',
        '       (2, "Slash", 0, 15, "physical");',
        'TurnNext: (1, 1, 2), (1, 2, 1);',
        'PlayerCharacter: (1, 1, 0, 100, 30),',
        '                 (1, 2, 1, 40, 0);',
        'BattleState: (1, 1, "ACTION", 0, 1);',
      ], { title: 'content.chalkc', tag: '9 行内容', accent: C.teal, size: 19, lineH: 33, reveal: 0.4 + t * 1.2 });
      S.txt(g, '每一行就是一个元组，按列顺序填值；不写列名（整表装载，不支持部分列）', 96, 690, { size: 18, color: C.dim, weight: 500, alpha: S.seg(t, 3.4, 4.0), maxW: 800 });

      const cards = [
        ['Character', 'TABLE', C.blue, 'id · name · max_hp · max_mp · atk · def · speed', '2 行'],
        ['Skill', 'TABLE', C.blue, 'id · name · mp_cost · power · kind', '2 行'],
        ['TurnNext', 'TABLE', C.blue, 'battle_id · actor_id · next_actor_id', '2 行'],
        ['PlayerCharacter', 'SAVE TABLE', C.gold, 'battle_id · actor_id · side · hp · mp', '2 行'],
        ['BattleState', 'SAVE TABLE', C.gold, 'battle_id · turn · mode · active_side · active_actor', '1 行'],
      ];
      cards.forEach((c, i) => {
        const t0 = 0.7 + i * 0.52;
        const k = S.seg(t, t0, t0 + 0.45);
        if (k <= 0.01) return;
        const x = 940 + (1 - k) * 46, y = 206 + i * 122, w = 884, h = 104;
        const active = t > t0 && t < t0 + 0.75;
        S.panel(g, x, y, w, h, {
          accent: c[2], alpha: k, fill: 'rgba(12,17,26,0.94)', r: 12,
          border: S.rgba(c[2], active ? 0.9 : 0.35), glow: active ? 16 : 0,
        });
        S.txt(g, c[0], x + 22, y + 44, { size: 26, color: C.ink, weight: 700, font: FONT.mono, alpha: k });
        S.chip(g, x + w - 18, y + 16, c[1], c[2], { size: 14, h: 28, padX: 10, align: 'right', alpha: k * 0.95 });
        S.txt(g, c[3], x + 22, y + 78, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: k * 0.95 });
        const kk = S.seg(t, t0 + 0.25, t0 + 0.6);
        S.txt(g, c[4], x + w - 24, y + 80, { size: 26, color: c[2], weight: 800, font: FONT.mono, align: 'right', alpha: kk });
      });
      S.callout(g, '内容包只装数据：每一行是一个值，没有行为、没有默认值', 96, 886, { size: 24, color: C.teal, alpha: S.seg(t, 3.6, 4.2) });
    } else {
      S.sceneTitle(g, '哪些会变，哪些不会：列被分成两类', 'WRITABLE COLUMNS — 静态表只读 · 存档表可写');
      const st = [
        ['Character', '静态表 · 2 行'],
        ['Skill', '静态表 · 2 行'],
        ['TurnNext', '静态表 · 2 行'],
      ];
      st.forEach((s, i) => {
        const k = S.seg(t, 0.2 + i * 0.1, 0.6 + i * 0.1);
        S.node(g, 96 + i * 568, 206, 544, 84, s[0], s[1], C.blue, { alpha: k, mono: true, titleSize: 22, subSize: 14 });
        S.chip(g, 96 + i * 568 + 544 - 16, 220, '只读', C.blue, { size: 14, h: 28, padX: 10, align: 'right', alpha: k });
      });

      S.tableBox(g, 96, 334, 800, ['battle_id', 'actor_id', 'side', 'hp', 'mp'], [
        [1, 1, 0, 100, 30], [1, 2, 1, 40, 0],
      ], { title: 'PlayerCharacter', tag: 'SAVE TABLE', accent: C.gold, size: 22, rowH: 42, hdrH: 40, h: 196, alpha: S.seg(t, 0.8, 1.3), reveal: Math.max(0, (t - 0.9) * 2.2) });
      S.chip(g, 96, 548, '会被改写：hp · mp', C.gold, { size: 18, h: 36, padX: 14, alpha: S.seg(t, 1.5, 2.1) });
      S.txt(g, '键 (battle_id, actor_id)；其余列只作为数据被读取', 96, 610, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 1.7, 2.3) });

      S.tableBox(g, 936, 334, 840, ['battle_id', 'turn', 'mode', 'active_side', 'active_actor'], [
        [1, 1, '"ACTION"', 0, 1],
      ], { title: 'BattleState', tag: 'SAVE TABLE', accent: C.gold, size: 22, rowH: 42, hdrH: 40, h: 154, alpha: S.seg(t, 1.1, 1.6), reveal: Math.max(0, (t - 1.2) * 2.2) });
      S.chip(g, 936, 548, '会被改写：turn · mode · active_side · active_actor', C.gold, { size: 18, h: 36, padX: 14, alpha: S.seg(t, 1.8, 2.4) });
      S.txt(g, '主键 battle_id；一局战斗只有一行', 936, 610, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 2.0, 2.6) });

      S.panel(g, 96, 650, 1728, 200, { title: '所有会变化的东西，都必须在存档表里有一列', tag: 'NO HIDDEN STATE', accent: C.gold, fill: 'rgba(13,17,24,0.94)', alpha: S.seg(t, 2.3, 2.9) });
      const cols = [
        ['hp', 'use_skill → EFFECTS', 'set PlayerCharacter { hp = new_hp }'],
        ['turn · active_side · active_actor', 'use_skill / advance_turn → EFFECTS', 'set BattleState { turn, active_* }'],
        ['mode', 'finish_battle → EFFECTS', 'set BattleState { mode = "FINISHED" }'],
      ];
      const colX = [124, 640, 1168];
      cols.forEach((c, i) => {
        const k = S.seg(t, 2.6 + i * 0.22, 3.1 + i * 0.22);
        const x = colX[i];
        S.txt(g, c[0], x, 748, { size: 22, color: C.gold2, weight: 700, font: FONT.mono, alpha: k, maxW: 430 });
        S.txt(g, c[1], x, 786, { size: 16, color: C.ink2, weight: 600, font: FONT.mono, alpha: k, maxW: 420 });
        S.txt(g, c[2], x, 816, { size: 15, color: C.dim, weight: 500, font: FONT.mono, alpha: k, maxW: 430 });
        if (i > 0) S.line(g, x - 28, 722, x - 28, 826, 'rgba(255,255,255,0.07)', 1, k);
      });
      S.callout(g, '表没有默认行为，没有隐藏状态：读不到的，就写不出来', 96, 902, { size: 23, color: C.gold, alpha: S.seg(t, 3.3, 3.9) });
    }
  },

  // ============================================================ 5.4 / 5.5 先问世界
  queryDerive(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '第一步 · 问世界：规则推出了什么', 'QUERY — 每次查询前，evaluateRules() 全量重推');
      S.codeBox(g, 96, 206, 800, 148, [
        'SELECT battle, actor, target, skill FROM CanUseSkill',
        'SELECT actor, target, skill, dmg FROM Damage',
      ], { title: 'query', tag: '只读', accent: C.teal, size: 18, lineH: 32, reveal: 2 });

      S.tableBox(g, 96, 370, 800, ['battle', 'actor', 'target', 'skill'], [
        [1, 1, 2, 1], [1, 1, 2, 2],
      ], { title: 'CanUseSkill', tag: '2 行', accent: C.violet, size: 24, rowH: 42, hdrH: 40, h: 196, reveal: Math.max(0, (t - 0.7) * 1.8) });
      S.txt(g, 'Hero(1) → Slime(2)：Fireball(1) 与 Slash(2) 都满足七个条件', 96, 598, { size: 19, color: C.ink2, weight: 500, alpha: S.seg(t, 1.5, 2.1) });

      S.panel(g, 96, 622, 800, 258, { title: '这不是函数调用，是从事实里推出来的', tag: 'DERIVED', accent: C.violet, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 1.7, 2.3) });
      bullets(g, 124, 708, [
        '表里的事实：BattleState、PlayerCharacter、Skill 三张表的元组',
        '七条比较逐一代入：mode、actor、side、hp、mp',
        '没有任何人“调用” CanUseSkill：它是一条规则，成立与否由数据决定',
      ], { t, t0: 1.9, size: 18, lh: 30, maxW: 748, gap: 10, dot: C.violet });

      S.tableBox(g, 944, 206, 880, ['actor', 'target', 'skill', 'dmg'], [
        [1, 1, 1, 37], [1, 1, 2, 27], [1, 2, 1, 43], [1, 2, 2, 33],
        [2, 1, 1, 29], [2, 1, 2, 19], [2, 2, 1, 35], [2, 2, 2, 25],
      ], { title: 'Damage', tag: '8 行 · 2 条子句并集', accent: C.gold, size: 22, rowH: 34, hdrH: 40, h: 384, reveal: Math.max(0, (t - 0.6) * 2.6), hlRow: t > 2.8 ? Math.floor((t - 2.8) * 1.1) % 8 : -1 });

      S.panel(g, 944, 602, 880, 112, { accent: C.gold, fill: 'rgba(15,14,11,0.94)', alpha: S.seg(t, 2.0, 2.6) });
      S.txt(g, 'raw = atk + power − def', 968, 652, { size: 23, color: C.gold2, weight: 700, font: FONT.mono, alpha: S.seg(t, 2.1, 2.7) });
      S.txt(g, 'raw > 0 → dmg = raw　｜　raw ≤ 0 → dmg = 1（保底 1 点）', 968, 692, { size: 18, color: C.ink2, weight: 500, font: FONT.mono, alpha: S.seg(t, 2.4, 3.0), maxW: 840 });
      S.txt(g, 'Hero→Slime：20+25−2 = 43 ／ 20+15−2 = 33　　Slime→Hero：12+25−8 = 29 ／ 12+15−8 = 19', 944, 760, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 2.8, 3.4), maxW: 880 });

      S.panel(g, 944, 786, 880, 94, { accent: C.red, fill: 'rgba(18,12,13,0.92)', alpha: S.seg(t, 3.1, 3.7) });
      S.txt(g, '注意 (1,1,·) 与 (2,2,·) 也在表里：规则没写 actor <> target，它就不会被排除。', 968, 842, { size: 17, color: C.ink2, weight: 500, alpha: S.seg(t, 3.2, 3.8), maxW: 840 });
    } else {
      S.sceneTitle(g, '规则之间不是调用，是引用', 'REFERENCES — 操作 → 规则 → 表，单向依赖');

      const T = [
        ['Skill', C.blue], ['BattleState', C.gold], ['PlayerCharacter', C.gold], ['Character', C.blue], ['TurnNext', C.blue],
      ];
      T.forEach((r, i) => {
        S.node(g, 96, 230 + i * 82, 260, 64, r[0], null, r[1], { mono: true, titleSize: 20, alpha: 0.55 + 0.45 * S.seg(t, i * 0.05, 0.4 + i * 0.05) });
      });
      const R = [
        ['CanUseSkill', C.teal], ['Damage', C.gold], ['NextTurn', C.blue], ['EnemyAlive', C.violet], ['BattleOver', C.red],
      ];
      R.forEach((r, i) => {
        S.node(g, 540, 230 + i * 96, 320, 72, r[0], null, r[1], { mono: true, titleSize: 22, alpha: 0.55 + 0.45 * S.seg(t, 0.25 + i * 0.06, 0.65 + i * 0.06) });
      });
      // 表 → 规则（按规则颜色）
      const E = [
        [0, 0, C.teal], [0, 1, C.gold],
        [1, 0, C.teal], [1, 3, C.violet], [1, 4, C.red],
        [2, 0, C.teal], [2, 2, C.blue], [2, 3, C.violet],
        [3, 1, C.gold],
        [4, 2, C.blue],
      ];
      E.forEach((e, i) => {
        const x1 = 356, y1 = 262 + e[0] * 82, x2 = 540, y2 = 266 + e[1] * 96;
        const k = S.seg(t, 0.8 + i * 0.05, 1.25 + i * 0.05);
        S.arrow(g, x1, y1, x2, y2, { color: e[2], lw: 1.4, alpha: 0.55, progress: k });
        if (k >= 1) S.flowDot(g, x1, y1, x2, y2, t, { color: e[2], speed: 0.35, offset: (i * 0.13) % 1, r: 2.6, alpha: 0.8 });
      });

      // 操作
      const O = [
        ['UseSkill', '7 条 REQUIRES', C.gold, 230],
        ['AdvanceTurn', '3 条条件 + NextTurn', C.orange, 340],
        ['FinishBattle', 'BattleOver', C.red, 450],
      ];
      O.forEach((o, i) => {
        S.node(g, 1000, o[3], 340, 80, o[0], o[1], o[2], { mono: true, titleSize: 23, subSize: 14, alpha: S.seg(t, 1.5 + i * 0.12, 2.0 + i * 0.12) });
      });
      const OE = [
        [272, 266, C.teal], [272, 362, C.gold], [272, 458, C.blue],
        [382, 458, C.blue],
        [492, 650, C.red],
      ];
      OE.forEach((e, i) => {
        const k = S.seg(t, 1.9 + i * 0.08, 2.35 + i * 0.08);
        S.arrow(g, 1000, e[0], 862, e[1], { color: e[2], lw: 1.6, alpha: 0.7, progress: k });
        if (k >= 1) S.flowDot(g, 1000, e[0], 862, e[1], t, { color: e[2], speed: 0.4, offset: (i * 0.21) % 1, r: 2.8, alpha: 0.85 });
      });

      // 提交闸门与约束
      const gk = S.seg(t, 2.5, 3.0);
      S.panel(g, 1000, 620, 340, 62, { accent: C.gold, fill: 'rgba(16,14,11,0.95)', alpha: gk, borderA: 0.55 });
      S.txt(g, '提交闸门', 1022, 650, { size: 21, color: C.gold2, weight: 700, alpha: gk });
      S.txt(g, 'EFFECTS 写草稿之后', 1022, 672, { size: 13, color: C.dim, weight: 500, alpha: gk });
      [272, 382, 492].forEach((oy, i) => {
        S.line(g, 1340, oy, 1376, oy, S.rgba(C.gold, 0.5), 1.5, gk);
      });
      S.line(g, 1376, 272, 1376, 651, S.rgba(C.gold, 0.5), 1.5, gk);
      S.arrow(g, 1376, 651, 1344, 651, { color: C.gold, lw: 1.8, alpha: gk, progress: S.seg(t, 2.8, 3.1) });
      S.arrow(g, 1170, 684, 1170, 734, { color: C.red, lw: 2, alpha: S.seg(t, 3.1, 3.5), progress: S.seg(t, 3.1, 3.5) });
      S.txt(g, '命中 → E_INVARIANT 回滚', 1204, 712, { size: 14, color: C.red, weight: 600, alpha: S.seg(t, 3.2, 3.6) });
      S.node(g, 1000, 738, 340, 82, 'HpNonNegative', 'CONSTRAINT · hp < 0 即违反', C.red, { mono: true, titleSize: 22, subSize: 13, alpha: S.seg(t, 3.0, 3.5), alpha2: 1 });

      S.panel(g, 1410, 206, 414, 430, { title: '怎么读这张图', tag: 'LEGEND', accent: C.teal, fill: 'rgba(12,17,26,0.94)' });
      bullets(g, 1434, 300, [
        '操作不调用函数：REQUIRES 里直接写规则名或表名',
        '规则只读表和其它规则，从不写状态',
        '同名规则取并集：Damage 两条子句合出一张表',
        '否定只放在分层允许的位置：BattleOver 依赖 NOT EXISTS',
        '约束不挂在操作里：提交末尾统一检查，命中即回滚',
      ], { t, t0: 1.0, size: 18, lh: 28, maxW: 368, gap: 12, dot: C.teal });
      S.callout(g, '引用是数据依赖，不是控制流 —— 所以 analyze.impact 能静态算出影响面', 96, 892, { size: 23, color: C.teal, alpha: S.seg(t, 3.4, 4.0) });
    }
  },

  // ============================================================ 5.6 试运行：不可用
  dryRunUnavail(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '第二步 · 试运行：只求值前提，不改世界', 'DRY-RUN — use_skill(1, 2, 1, 1)：Slime 想放 Fireball');
    S.termBox(g, 96, 206, 860, 118, [
      { t: '$ chalk dry-run use_skill \'{"battle":1,"actor":2,"target":1,"skill":1}\'', c: 'cmd' },
      { t: 'Slime(2) 想用 Fireball(1) 打 Hero(1)', c: 'dim' },
    ], { title: 'command · dry-run', tag: 'revision 0', accent: C.orange, size: 17, lineH: 30, visible: t > 0.3 ? 2 : 1, alpha: S.seg(t, 0.1, 0.4) });

    S.panel(g, 96, 350, 860, 522, { title: 'CanUseSkill(1, 2, 1, 1)：七条比较逐条代入', tag: '3 条不成立', accent: C.red, fill: 'rgba(12,17,26,0.94)' });
    const rows = [
      ['mode = "ACTION"', '"ACTION" = "ACTION"', true],
      ['actor = active_actor', '2 = 1', false],
      ['actor_side = active_side', '1 = 0', false],
      ['target_side <> actor_side', '0 <> 1', true],
      ['actor_hp > 0', '40 > 0', true],
      ['target_hp > 0', '100 > 0', true],
      ['actor_mp >= mp_cost', '0 >= 10', false],
    ];
    rows.forEach((r, i) => {
      const k = S.seg(t, 0.6 + i * 0.28, 1.05 + i * 0.28);
      if (k <= 0.01) return;
      const y = 436 + i * 60;
      const hot = i === 6;
      if (hot && t > 2.7) {
        S.fillRR(g, 112, y - 32, 828, 48, 8, S.rgba(C.red, 0.1), S.rgba(C.red, 0.4), 1.2);
      } else if (!r[2]) {
        S.fillRR(g, 112, y - 32, 828, 48, 8, S.rgba(C.red, 0.05), S.rgba(C.red, 0.18), 1);
      }
      S.txt(g, r[0], 132, y, { size: 21, color: r[2] ? C.ink : C.red, weight: 600, font: FONT.mono, alpha: k });
      S.txt(g, r[1], 560, y, { size: 21, color: r[2] ? C.dim : C.red, weight: 600, font: FONT.mono, alpha: k });
      if (r[2]) S.check(g, 896, y - 8, 22, C.green, k);
      else S.cross(g, 896, y - 8, 22, C.red, k);
    });

    S.termBox(g, 990, 206, 834, 330, [
      { t: '$ chalk dry-run use_skill ...', c: 'cmd' },
      { t: '{', c: 'dim' },
      { t: '  "available": false,', c: 'out' },
      { t: '  "status": "unavailable",', c: 'err' },
      { t: '  "failedStage": "requires",', c: 'out' },
      { t: '  "failedGoal": "CanUseSkill(battle, actor, target, skill)",', c: 'err' },
      { t: '  "wouldDrawRng": false', c: 'out' },
      { t: '}', c: 'dim' },
    ], { title: 'chalk dry-run', tag: 'UNAVAILABLE', accent: C.orange, size: 18, lineH: 31, visible: Math.max(1, Math.floor((t - 0.5) * 4) + 1), alpha: S.seg(t, 0.15, 0.45) });

    S.panel(g, 990, 570, 834, 250, { title: '世界没有变', tag: 'revision = 0', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: S.seg(t, 2.1, 2.7) });
    bullets(g, 1016, 656, [
      '只求值 REQUIRES：EFFECTS 一行都没执行',
      '草稿没有创建，PlayerCharacter / BattleState 原样',
      'wouldDrawRng = false：失败不消耗随机',
      '失败精确到目标：failedGoal = CanUseSkill(...)',
    ], { t, t0: 2.2, size: 18, lh: 28, maxW: 780, gap: 4, dot: C.green, color: C.ink2 });

    S.callout(g, '试运行与真正执行走同一套前提求值：先问“能不能”，再问“改什么”', 96, 910, { size: 22, color: C.gold, alpha: S.seg(t, 3.0, 3.6) });
  },

  // ============================================================ 5.7 / 5.8 提交与差异
  commitDiff(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '第三步 · 提交：闸门全过，世界才改变', 'EXECUTE — use_skill(1, 1, 2, 2) · Slash · expectedRevision 0');

      S.panel(g, 96, 206, 616, 560, { title: 'UseSkill(1, 1, 2, 2) · 前提与绑定', tag: '全部满足', accent: C.teal, fill: 'rgba(12,17,26,0.94)' });
      const req = [
        ['CanUseSkill(1, 1, 2, 2)', '成立'],
        ['BattleState → turn', '1'],
        ['施法者 → actor_mp', '30'],
        ['目标 → target_hp', '40'],
        ['Skill(2) → mp_cost', '0'],
        ['Damage(1, 2, 2) → damage', '33'],
        ['NextTurn(1, 1) → next_actor', '2'],
        ['NextTurn(1, 1) → next_side', '1'],
      ];
      req.forEach((r, i) => {
        const k = S.seg(t, 0.3 + i * 0.22, 0.75 + i * 0.22);
        const y = 302 + i * 56;
        S.txt(g, r[0], 120, y, { size: 19, color: C.ink, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, r[1], 560, y, { size: 20, color: C.gold2, weight: 700, font: FONT.mono, alpha: k, align: 'right' });
        if (i === 0) S.check(g, 676, y - 8, 20, C.green, k);
        else S.dot(g, 682, y - 7, 3, C.teal, 0.9 * k);
      });

      S.codeBox(g, 738, 206, 438, 148, [
        'new_mp = actor_mp - mp_cost',
        'new_hp = target_hp - damage',
      ], { title: 'WHERE', tag: '30 − 0 ／ 40 − 33', accent: C.teal, size: 17, lineH: 30, alpha: S.seg(t, 1.6, 2.1) });
      S.txt(g, 'new_mp = 30　new_hp = 7', 760, 338, { size: 16, color: C.gold2, weight: 600, font: FONT.mono, alpha: S.seg(t, 2.0, 2.5) });

      S.codeBox(g, 738, 364, 438, 296, [
        'set PlayerCharacter(battle, target) {',
        '    hp = new_hp',
        '}',
        'set PlayerCharacter(battle, actor) {',
        '    mp = new_mp',
        '}',
        'set BattleState(battle) {',
        '    turn = turn + 1,',
        '    active_actor = next_actor,',
        '    active_side = next_side',
        '}',
      ], { title: 'EFFECTS', tag: '三步都在草稿上', accent: C.gold, size: 15, lineH: 21, alpha: S.seg(t, 2.1, 2.6), reveal: Math.max(0, (t - 2.2) * 3.2) });

      S.panel(g, 738, 668, 438, 94, { accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: S.seg(t, 3.4, 3.9), borderA: 0.6 });
      const rk = S.seg(t, 3.5, 4.1);
      S.txt(g, 'revision', 758, 716, { size: 18, color: C.dim, weight: 500, font: FONT.mono, alpha: rk });
      S.txt(g, '0', 870, 720, { size: 36, color: C.ink, weight: 800, font: FONT.mono, alpha: rk });
      S.arrow(g, 910, 708, 974, 708, { color: C.green, lw: 2.4, alpha: rk, progress: rk });
      S.txt(g, '1', 996, 720, { size: 36, color: C.green, weight: 800, font: FONT.mono, alpha: rk });
      S.txt(g, 'committed', 1158, 714, { size: 16, color: C.green, weight: 700, font: FONT.mono, alpha: S.seg(t, 4.0, 4.4), align: 'right' });

      S.panel(g, 1200, 206, 624, 560, { title: 'diff · 按表分组', tag: 'committed', accent: C.green, fill: 'rgba(12,17,26,0.94)' });
      const dk = S.seg(t, 3.6, 4.2);
      S.txt(g, 'BattleState', 1224, 300, { size: 21, color: C.gold, weight: 700, font: FONT.mono, alpha: dk });
      S.chip(g, 1800, 280, 'key [1]', C.gold, { size: 13, h: 26, padX: 8, align: 'right', alpha: dk });
      const b1 = [['turn', 1, 2], ['active_side', 0, 1], ['active_actor', 1, 2]];
      b1.forEach((r, i) => {
        const k = S.seg(t, 3.75 + i * 0.16, 4.15 + i * 0.16);
        const y = 342 + i * 38;
        S.txt(g, r[0], 1240, y, { size: 18, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, String(r[1]), 1560, y, { size: 19, color: C.faint, weight: 600, font: FONT.mono, alpha: k, align: 'right' });
        S.txt(g, '→', 1590, y, { size: 18, color: C.gold, alpha: k });
        S.txt(g, String(r[2]), 1620, y, { size: 20, color: C.gold2, weight: 700, font: FONT.mono, alpha: k });
      });
      S.line(g, 1224, 464, 1800, 464, 'rgba(255,255,255,0.07)', 1, dk);
      S.txt(g, 'PlayerCharacter', 1224, 502, { size: 21, color: C.gold, weight: 700, font: FONT.mono, alpha: dk });
      S.chip(g, 1800, 482, 'key [1,2]', C.gold, { size: 13, h: 26, padX: 8, align: 'right', alpha: dk });
      S.txt(g, 'hp', 1240, 544, { size: 18, color: C.dim, weight: 500, font: FONT.mono, alpha: dk });
      S.txt(g, '40', 1560, 544, { size: 19, color: C.faint, weight: 600, font: FONT.mono, alpha: dk, align: 'right' });
      S.txt(g, '→', 1590, 544, { size: 18, color: C.gold, alpha: dk });
      S.txt(g, '7', 1620, 544, { size: 20, color: C.gold2, weight: 700, font: FONT.mono, alpha: dk });
      S.line(g, 1224, 574, 1800, 574, 'rgba(255,255,255,0.07)', 1, dk);
      S.txt(g, 'added 0 · removed 0 · changed 2 行', 1224, 610, { size: 18, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 4.3, 4.8) });
      S.txt(g, 'actionLog +1 条（use_skill → committed）', 1224, 650, { size: 17, color: C.green, weight: 600, font: FONT.mono, alpha: S.seg(t, 4.5, 5.0) });
      S.txt(g, 'revisionBefore 0 → revisionAfter 1 · requestId b-1', 1224, 690, { size: 15, color: C.faint, weight: 500, font: FONT.mono, alpha: S.seg(t, 4.6, 5.1) });

      S.callout(g, '返回值是一份结构化差异 + 新的 revision；失败时则什么都没有', 96, 900, { size: 23, color: C.green, alpha: S.seg(t, 4.6, 5.2) });
    } else {
      S.sceneTitle(g, '差异长什么样：逐表、逐键、逐列', 'DIFF — before → after · 与 rev 0 的真值比较');

      const diffTable = (x, y, w, table, key, rows, t0) => {
        const h = 60 + rows.length * 44 + 46;
        const k = S.seg(t, t0, t0 + 0.5);
        S.panel(g, x, y, w, h, { title: table, tag: 'key ' + key, accent: C.gold, fill: 'rgba(12,17,26,0.94)', alpha: k });
        rows.forEach((r, i) => {
          const rk = S.seg(t, t0 + 0.25 + i * 0.1, t0 + 0.6 + i * 0.1);
          const yy = y + 82 + i * 44;
          const changed = r[1] !== r[2];
          if (changed) S.fillRR(g, x + 16, yy - 28, w - 32, 38, 6, S.rgba(C.gold, 0.09), S.rgba(C.gold, 0.28), 1);
          S.txt(g, r[0], x + 34, yy, { size: 20, color: changed ? C.ink : C.dim, weight: 500, font: FONT.mono, alpha: rk });
          S.txt(g, String(r[1]), x + w * 0.58, yy, { size: 20, color: changed ? C.dim : C.faint, weight: 600, font: FONT.mono, alpha: rk, align: 'right' });
          S.txt(g, '→', x + w * 0.58 + 26, yy, { size: 19, color: changed ? C.gold : C.ghost, alpha: rk });
          S.txt(g, String(r[2]), x + w * 0.58 + 60, yy, { size: 21, color: changed ? C.gold2 : C.faint, weight: changed ? 700 : 500, font: FONT.mono, alpha: rk });
          if (changed) S.chip(g, x + w - 20, yy - 24, 'changed', C.gold, { size: 12, h: 24, padX: 8, align: 'right', alpha: rk });
          else S.txt(g, 'unchanged', x + w - 24, yy, { size: 13, color: C.ghost, weight: 500, font: FONT.mono, align: 'right', alpha: rk * 0.9 });
        });
        S.line(g, x + 20, y + h - 44, x + w - 20, y + h - 44, 'rgba(255,255,255,0.07)', 1, k);
        S.txt(g, 'added 0 · removed 0 · changed 1 行', x + 24, y + h - 16, { size: 15, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
      };

      diffTable(96, 206, 860, 'BattleState', '[1]', [
        ['battle_id', 1, 1], ['turn', 1, 2], ['mode', '"ACTION"', '"ACTION"'], ['active_side', 0, 1], ['active_actor', 1, 2],
      ], 0.4);
      diffTable(980, 206, 844, 'PlayerCharacter', '[1,2]', [
        ['battle_id', 1, 1], ['actor_id', 2, 2], ['side', 1, 1], ['hp', 40, 7], ['mp', 0, 0],
      ], 1.1);

      S.panel(g, 96, 562, 560, 196, { title: '两份变更，零增删', tag: 'SUMMARY', accent: C.green, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 1.8, 2.3) });
      S.stat(g, 140, 672, '0', 'added', C.dim, { numSize: 46 });
      S.stat(g, 300, 672, '0', 'removed', C.dim, { numSize: 46 });
      S.stat(g, 470, 672, '2', 'changed 行', C.gold, { numSize: 46 });

      S.termBox(g, 700, 562, 1120, 196, [
        { t: '{ "status": "committed", "revisionBefore": 0, "revisionAfter": 1,', c: 'out' },
        { t: '  "requestId": "b-1", "rngDraws": [],', c: 'out' },
        { t: '  "diff": [ { "table": "BattleState", "added": [], "removed": [],', c: 'out' },
        { t: '              "changed": [ { "key": [1], "changes": [ ... ] } ] },', c: 'out' },
        { t: '            { "table": "PlayerCharacter", ... } ] }', c: 'out' },
      ], { title: '返回信封（节选）', tag: 'revision 0 → 1', accent: C.green, size: 17, lineH: 29, alpha: S.seg(t, 2.0, 2.6) });

      S.callout(g, '前端、CLI、AI 都按这同一份差异更新：没有第二种“状态来源”', 96, 830, { size: 23, color: C.gold, alpha: S.seg(t, 2.8, 3.4) });
      S.txt(g, 'changed 只列被改写的列；added / removed 为零 —— 这次提交只动了两行的若干列', 96, 884, { size: 19, color: C.dim, weight: 500, alpha: S.seg(t, 3.0, 3.6) });
    }
  },

  // ============================================================ 5.9 / 5.10 继续打：回合与收尾
  turnCycle(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '第四步 · 继续打：状态机在数据列里转起来', 'TURN CYCLE — content.chalkc 交替出手 · content-finish.chalkc 击杀收尾');

      S.chip(g, 96, 196, '主流程 · content.chalkc', C.gold, { size: 15, h: 30, padX: 12, alpha: S.seg(t, 0.15, 0.5) });
      const turnCard = (x, y, w, h, title, cmd, big, state, t0, color) => {
        const k = S.seg(t, t0, t0 + 0.5);
        if (k <= 0.01) return;
        S.panel(g, x, y + (1 - k) * 18, w, h, { accent: color, fill: 'rgba(12,17,26,0.94)', alpha: k });
        S.txt(g, title, x + 24, y + 42, { size: 24, color: color, weight: 800, alpha: k });
        S.txt(g, cmd, x + 24, y + 74, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, big, x + 24, y + 130, { size: 34, color: C.gold2, weight: 800, font: FONT.mono, alpha: k });
        S.txt(g, state, x + 24, y + 170, { size: 17, color: C.ink2, weight: 500, font: FONT.mono, alpha: k * 0.95 });
      };
      turnCard(96, 240, 740, 196, 'T1 · Hero → Slime', 'use_skill(1, 1, 2, 2) · Slash', 'Slime.hp  40 → 7', 'BattleState: turn 1→2 · active 2 · side 1 · rev 0→1', 0.35, C.gold);
      S.arrow(g, 842, 336, 910, 336, { color: C.gold, lw: 2.2, alpha: S.seg(t, 1.0, 1.3), progress: S.seg(t, 1.0, 1.4) });
      if (t > 1.4) dots(g, 842, 336, 910, 336, t, C.gold, 2, { speed: 0.9 });
      turnCard(916, 240, 740, 196, 'T2 · Slime → Hero', 'use_skill(1, 2, 1, 2) · Slash', 'Hero.hp  100 → 81', 'BattleState: turn 2→3 · active 1 · side 0 · rev 1→2', 1.35, C.gold2);

      S.chip(g, 96, 470, '收尾夹具 · content-finish.chalkc（Slime hp = 33）', C.orange, { size: 15, h: 30, padX: 12, alpha: S.seg(t, 2.2, 2.6) });
      const chain = [
        ['击杀', 'use_skill(1,1,2,2)', ['Slime.hp 33 → 0', 'turn 2 · active 2（hp 0）'], C.gold, 2.3],
        ['跳过', 'advance_turn(1)', ['跳过已阵亡的行动者', 'turn 3 · active 1 · side 0'], C.orange, 2.8],
        ['胜负', 'BattleOver(1, 0)', ['NOT EXISTS EnemyAlive', '成立：EnemyAlive = ∅'], C.violet, 3.3],
        ['收尾', 'finish_battle(1)', ['mode → "FINISHED"', 'turn 4 · revision 3'], C.green, 3.8],
      ];
      chain.forEach((c, i) => {
        const x = 96 + i * 443, y = 516, w = 399, h = 180;
        const k = S.seg(t, c[4], c[4] + 0.45);
        if (k <= 0.01) return;
        S.panel(g, x, y, w, h, { accent: c[3], fill: 'rgba(12,17,26,0.94)', alpha: k });
        S.txt(g, c[0], x + 20, y + 38, { size: 22, color: c[3], weight: 800, alpha: k });
        S.txt(g, c[1], x + 20, y + 70, { size: 17, color: C.ink, weight: 600, font: FONT.mono, alpha: k });
        S.txt(g, c[2][0], x + 20, y + 112, { size: 19, color: C.gold2, weight: 600, font: FONT.mono, alpha: k });
        S.txt(g, c[2][1], x + 20, y + 150, { size: 16, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        if (i < 3) {
          const ak = S.seg(t, c[4] + 0.2, c[4] + 0.55);
          S.arrow(g, x + w + 4, y + 90, x + w + 38, y + 90, { color: c[3], lw: 2, alpha: ak, progress: ak });
        }
      });

      S.panel(g, 96, 726, 1728, 170, { title: '最终存档状态', tag: 'revision 3 · seed 20261227', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: S.seg(t, 4.4, 5.0) });
      S.txt(g, 'BattleState: (1, 4, "FINISHED", 0, 1)', 124, 812, { size: 25, color: C.gold2, weight: 700, font: FONT.mono, alpha: S.seg(t, 4.5, 5.1) });
      S.txt(g, 'actionLog: 3 条（use_skill → advance_turn → finish_battle）', 124, 856, { size: 18, color: C.ink2, weight: 500, font: FONT.mono, alpha: S.seg(t, 4.7, 5.3) });
      S.txt(g, 'replay: steps 3 · verified.factsPerStep = true', 1000, 812, { size: 18, color: C.green, weight: 600, font: FONT.mono, alpha: S.seg(t, 4.8, 5.4) });
      S.txt(g, '终态：mode ≠ "ACTION" → BattleOver 不再成立，三条命令全部 UNAVAILABLE', 1000, 856, { size: 17, color: C.dim, weight: 500, alpha: S.seg(t, 5.0, 5.6), maxW: 800 });
    } else {
      S.sceneTitle(g, '为什么“跳过”是写出来的：环、阵亡、下一位', 'TURN RING — NextTurn 的两条子句');

      // 左：环
      const nk = S.seg(t, 0.2, 0.8);
      S.node(g, 200, 300, 300, 110, 'Hero · actor 1', 'side 0 · hp 100 · 存活', C.blue, { alpha: nk, titleSize: 24, subSize: 16 });
      S.node(g, 200, 640, 300, 110, 'Slime · actor 2', 'side 1 · hp 0 · 已阵亡', C.red, { alpha: S.seg(t, 0.5, 1.1) * 0.92, titleSize: 24, subSize: 16 });
      S.cross(g, 476, 660, 24, C.red, S.seg(t, 0.9, 1.3));

      const ak1 = S.seg(t, 0.9, 1.4), ak2 = S.seg(t, 1.3, 1.8);
      S.arrow(g, 500, 360, 500, 640, { color: C.gold, lw: 2.4, curve: -130, alpha: ak1, progress: ak1 });
      S.arrow(g, 200, 690, 200, 410, { color: C.gold, lw: 2.4, curve: -110, alpha: ak2, progress: ak2 });
      S.txt(g, 'TurnNext(1,1,2)', 580, 510, { size: 15, color: C.gold, weight: 600, font: FONT.mono, alpha: ak1 });
      S.txt(g, 'TurnNext(1,2,1)', 20, 604, { size: 15, color: C.gold, weight: 600, font: FONT.mono, alpha: ak2 });
      if (ak1 > 0.9) S.flowDot(g, 500, 380, 500, 620, t, { color: C.gold, speed: 0.6, r: 4, alpha: 0.9 });
      if (ak2 > 0.9) S.flowDot(g, 200, 670, 200, 430, t, { color: C.gold, speed: 0.6, off: 0.5, r: 4, alpha: 0.9 });

      S.chip(g, 350, 512, '当前行动者 = 2', C.red, { size: 17, h: 36, padX: 14, align: 'center', alpha: S.seg(t, 1.5, 2.0), mono: true });
      S.txt(g, 'hp = 0', 350, 580, { size: 17, color: C.red, weight: 600, font: FONT.mono, align: 'center', alpha: S.seg(t, 1.7, 2.2) });
      S.txt(g, 'use_skill 把行动权交给 NextTurn(1, 1) 选出的 2；而 2 在本次提交中被击杀。', 96, 830, { size: 15, color: C.dim, weight: 500, alpha: S.seg(t, 1.9, 2.5), maxW: 620 });

      // 右上：advance_turn
      S.panel(g, 760, 206, 1064, 330, { title: 'advance_turn(1)：跳过已阵亡的当前行动者', tag: 'rev 1 → 2', accent: C.orange, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 2.0, 2.6) });
      const lines = [
        ['REQUIRES', 'BattleState(1, 2, "ACTION", 1, 2)', 'turn = 2 · active = 2'],
        ['REQUIRES', 'PlayerCharacter(1, 2, _, active_hp, _)', 'active_hp = 0'],
        ['REQUIRES', 'active_hp <= 0', '0 ≤ 0 成立'],
        ['REQUIRES', 'NextTurn(1, 2, next_actor, next_side)', '规则① TurnNext(1,2,1) ∧ hp(1)=100>0 → (1, 0)'],
        ['WHERE', 'new_turn = turn + 1', '2 + 1 = 3'],
        ['EFFECTS', 'set BattleState(1) { turn, active_actor, active_side }', '(1, 3, "ACTION", 0, 1)'],
      ];
      lines.forEach((l, i) => {
        const k = S.seg(t, 2.2 + i * 0.28, 2.6 + i * 0.28);
        const y = 296 + i * 40;
        S.txt(g, l[0], 784, y, { size: 14, color: i < 4 ? C.orange : (i === 4 ? C.teal : C.gold), weight: 700, font: FONT.mono, alpha: k, ls: 1 });
        S.txt(g, l[1], 890, y, { size: 17, color: C.ink, weight: 500, font: FONT.mono, alpha: k, maxW: 470 });
        S.txt(g, l[2], 1400, y, { size: 16, color: C.gold2, weight: 600, font: FONT.mono, alpha: k, maxW: 400 });
      });

      // 右下：BattleOver 与收尾
      S.panel(g, 760, 560, 1064, 300, { title: 'BattleOver 成立 → finish_battle 收尾', tag: 'rev 2 → 3', accent: C.violet, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 3.6, 4.2) });
      S.codeBox(g, 780, 622, 566, 196, [
        'RULE BattleOver(battle, active_side) {',
        '    BattleState(battle, _, "ACTION", active_side, _)',
        '    NOT EXISTS EnemyAlive(battle, active_side)',
        '}',
      ], { accent: C.violet, size: 16, lineH: 32, alpha: S.seg(t, 3.7, 4.2), noLine: true, padX: 16, fill: 'rgba(10,13,20,0.7)' });
      const rl = [
        'EnemyAlive(1, 0) = ∅：side = 1 的 Slime hp = 0',
        'finish_battle(1) → mode = "FINISHED" · turn = 4',
        '终态：BattleOver 不再成立，三条命令全部不可用',
      ];
      rl.forEach((s, i) => {
        const k = S.seg(t, 4.1 + i * 0.3, 4.5 + i * 0.3);
        S.txt(g, s, 1372, 664 + i * 44, { size: 17, color: i === 2 ? C.dim : C.ink2, weight: 500, alpha: k, maxW: 430 });
      });
      S.txt(g, '多于一人在环上时，规则②会沿 TurnNext 继续顺延：TurnNext(b, actor, skipped) ∧ hp(skipped) ≤ 0 ∧ TurnNext(b, skipped, next) ∧ hp(next) > 0', 784, 842, { size: 15, color: C.faint, weight: 500, alpha: S.seg(t, 4.8, 5.4), maxW: 1010 });
    }
  },

  // ============================================================ 5.11 引擎不认识这些词
  engineKnows(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '引擎不认识：回合、技能、死亡', 'NO DOMAIN CONCEPTS — 它只认识表、规则、约束、操作、命令');

    S.panel(g, 300, 206, 1320, 150, { accent: C.red, fill: 'rgba(16,11,13,0.94)', alpha: S.seg(t, 0.2, 0.8) });
    S.txt(g, '引擎不认识', 344, 300, { size: 42, color: C.ink, weight: 800, alpha: S.seg(t, 0.3, 0.9) });
    const words = ['回合', '技能', '死亡', '战斗', '伤害'];
    g.save();
    g.font = `600 30px ${FONT.sans}`;
    const ww = g.measureText('回合').width;
    g.restore();
    words.forEach((w, i) => {
      const x = 690 + i * 176;
      const k = S.seg(t, 0.7 + i * 0.16, 1.15 + i * 0.16);
      S.chip(g, x, 256, w, C.red, { size: 30, h: 52, padX: 18, alpha: k, mono: false });
      if (k > 0.6) S.line(g, x + 10, 282, x + 10 + ww + 36, 282, S.rgba(C.red, 0.8), 2.6, S.seg(t, 1.0 + i * 0.16, 1.4 + i * 0.16));
    });
    S.txt(g, '源码 10,319 行，扫描 31 个游戏词 —— 0 命中', 344, 340, { size: 16, color: C.faint, weight: 500, font: FONT.mono, alpha: S.seg(t, 1.5, 2.1) });

    const cols = [
      {
        x: 96, color: C.gold, title: '状态机 = 数据列', code: ['SAVE TABLE BattleState {', '    turn, mode,', '    active_side, active_actor', '}'],
        note: '没有内置 PHASE，也没有“结束回合”的语法。',
        items: ['turn', 'mode', 'active_side', 'active_actor'],
      },
      {
        x: 700, color: C.violet, title: '胜负 = 规则', code: ['RULE EnemyAlive(b, side)', 'RULE BattleOver(b, side) {', '  NOT EXISTS EnemyAlive(...)', '}'],
        note: '“谁赢了”不是引擎字段，是一条规则的结果。',
        items: ['EnemyAlive', 'BattleOver'],
      },
      {
        x: 1304, color: C.teal, title: '推进 = 命令', code: ['COMMAND use_skill(...)', 'COMMAND advance_turn(b)', 'COMMAND finish_battle(b)'], note: '下一步做什么，写在命令与操作的 EFFECTS 里。',
        items: ['use_skill', 'advance_turn', 'finish_battle'],
      },
    ];
    cols.forEach((c, i) => {
      const k = S.seg(t, 0.9 + i * 0.3, 1.5 + i * 0.3);
      if (k <= 0.01) return;
      S.panel(g, c.x, 400, 520, 366, { title: c.title, accent: c.color, fill: 'rgba(12,17,26,0.94)', alpha: k, titleSize: 26, headH: 56 });
      if (i === 0) {
        c.items.forEach((it, j) => {
          S.txt(g, it, c.x + 32, 500 + j * 34, { size: 21, color: C.gold2, weight: 600, font: FONT.mono, alpha: k, maxW: 450 });
        });
      } else if (i === 1) {
        c.items.forEach((it, j) => {
          S.txt(g, '◆ ' + it, c.x + 32, 500 + j * 38, { size: 22, color: C.violet, weight: 700, font: FONT.mono, alpha: k });
        });
        S.txt(g, 'BattleOver = mode "ACTION" ∧ ¬∃ EnemyAlive(b, active_side)', c.x + 32, 590, { size: 16, color: C.ink2, weight: 500, font: FONT.mono, alpha: k, maxW: 460 });
      } else {
        c.items.forEach((it, j) => {
          S.txt(g, it, c.x + 32, 500 + j * 40, { size: 22, color: C.teal, weight: 700, font: FONT.mono, alpha: k, maxW: 460 });
        });
        S.txt(g, 'EFFECTS 只 set 数据列，不调用任何“引擎能力”', c.x + 32, 634, { size: 16, color: C.ink2, weight: 500, alpha: k, maxW: 460 });
      }
      S.line(g, c.x + 24, 664, c.x + 496, 664, 'rgba(255,255,255,0.07)', 1, k);
      S.para(g, c.note, c.x + 32, 704, 456, { size: 18, color: C.dim, weight: 500, lineH: 28, alpha: k });
    });

    S.callout(g, '一个回合制战斗，就是这样被写出来的 —— 引擎一行没改', 96, 890, { size: 25, color: C.gold, alpha: S.seg(t, 2.2, 2.8) });
  },

  // ============================================================ 5.12 / 5.13 七套规则系统
  sevenSystems(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '同一套解释器，跑七套规则系统', 'EXAMPLES — 七种玩法，同一语言，同一运行时');

      const sys = [
        ['battle', '回合制战斗', '静态表 3 · 存档表 2', '规则 7 条 / 5 关系 · 约束 1', '操作 3 · 命令 3 · 分层 2', C.gold],
        ['buy-item', '经济与背包', '静态表 1 · 存档表 2', '规则 1 条 / 1 关系 · 约束 2', '操作 1 · 命令 1 · 分层 1', C.green],
        ['quest', '任务与前置', '静态表 4 · 存档表 4', '规则 6 条 / 6 关系 · 约束 3', '操作 2 · 命令 2 · 分层 2', C.blue],
        ['card', '卡牌对战', '静态表 2 · 存档表 2', '规则 2 条 / 2 关系 · 约束 2', '操作 2 · 命令 2 · 视图 1', C.pink],
        ['mud', '地牢探索', '静态表 4 · 存档表 3', '规则 4 条 / 3 关系 · 约束 3', '操作 2 · 命令 2 · 分层 2', C.cyan],
        ['pokemon', '属性克制与进化', '静态表 5 · 存档表 3', '规则 10 条 / 8 关系 · 约束 3', '操作 4 · 命令 4 · 分层 1', C.orange],
        ['dnd', '桌面跑团检定', '静态表 3 · 存档表 4', '规则 11 条 / 7 关系 · 约束 6', '操作 11 · 命令 11 · 分层 2', C.violet],
      ];
      sys.forEach((s, i) => {
        const colI = i % 4, rowI = Math.floor(i / 4);
        const x = 96 + colI * 426, y = 206 + rowI * 350;
        const t0 = 0.3 + i * 0.32;
        const k = S.seg(t, t0, t0 + 0.45);
        if (k <= 0.01) return;
        const yy = y + (1 - k) * 20;
        S.panel(g, x, yy, 402, 326, { accent: s[5], fill: 'rgba(12,17,26,0.94)', alpha: k });
        S.txt(g, s[0], x + 24, yy + 52, { size: 30, color: s[5], weight: 800, font: FONT.mono, alpha: k });
        S.txt(g, s[1], x + 24, yy + 90, { size: 21, color: C.ink, weight: 600, alpha: k });
        S.line(g, x + 24, yy + 112, x + 378, yy + 112, 'rgba(255,255,255,0.07)', 1, k);
        S.txt(g, s[2], x + 24, yy + 150, { size: 17, color: C.ink2, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, s[3], x + 24, yy + 184, { size: 17, color: C.ink2, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, s[4], x + 24, yy + 218, { size: 17, color: C.ink2, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, 'examples/' + s[0], x + 24, yy + 296, { size: 15, color: C.faint, weight: 500, font: FONT.mono, alpha: k });
      });
      const lk = S.seg(t, 2.7, 3.3);
      if (lk > 0.01) {
        const x = 1374, y = 556;
        S.panel(g, x, y, 402, 326, { title: '共用同一条流水线', accent: C.teal, fill: 'rgba(10,16,18,0.94)', alpha: lk, titleSize: 20 });
        const steps = ['装载 loader', '检查 sema', '求值 eval', '事务 runtime', '重放 persist'];
        steps.forEach((s, j) => {
          const k = S.seg(t, 3.0 + j * 0.16, 3.4 + j * 0.16);
          S.txt(g, s, x + 28, y + 92 + j * 42, { size: 20, color: j === 0 ? C.teal : C.ink2, weight: 600, font: FONT.mono, alpha: k });
          if (j < steps.length - 1) S.line(g, x + 38, y + 104 + j * 42, x + 38, y + 128 + j * 42, S.rgba(C.teal, 0.4), 1.4, k);
        });
      }
    } else {
      S.sceneTitle(g, '七套系统，一个解释器', 'ONE RUNTIME — 装载 · 检查 · 求值 · 事务 · 重放');

      S.node(g, 660, 372, 600, 220, '同一解释器 · 同一 Host API', '装载 · 检查 · 求值 · 事务 · 重放', C.gold, { glow: 26, titleSize: 30, subSize: 18, subMono: false, alpha: S.seg(t, 0.2, 0.8), mono: false });

      const L = [['battle', '回合制战斗', C.gold], ['buy-item', '经济与背包', C.green], ['quest', '任务与前置', C.blue], ['card', '卡牌对战', C.pink]];
      const Rr = [['mud', '地牢探索', C.cyan], ['pokemon', '属性克制与进化', C.orange], ['dnd', '桌面跑团检定', C.violet]];
      const drawSide = (arr, x, y0, step, side) => {
        arr.forEach((s, i) => {
          const y = y0 + i * step;
          const k = S.seg(t, 0.5 + i * 0.14 + (side === 'R' ? 0.07 : 0), 0.95 + i * 0.14);
          S.node(g, x, y, 300, 72, s[0], s[1], s[2], { mono: true, titleSize: 21, subSize: 14, alpha: k });
          const sx = side === 'L' ? x + 300 : x, tx = side === 'L' ? 656 : 1264;
          const ky = y + 36, ty = 482 + (i - 1) * 36;
          const ak = S.seg(t, 1.2 + i * 0.12, 1.7 + i * 0.12);
          S.arrow(g, sx, ky, tx, ty, { color: s[2], lw: 1.8, alpha: 0.6, progress: ak });
          if (ak >= 1) S.flowDot(g, sx, ky, tx, ty, t, { color: s[2], speed: 0.45, offset: (i * 0.23) % 1, r: 3.4, alpha: 0.9 });
        });
      };
      drawSide(L, 84, 210, 100, 'L');
      drawSide(Rr, 1536, 262, 100, 'R');

      S.panel(g, 560, 660, 800, 132, { title: '回归测试', tag: '全部通过', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: S.seg(t, 2.2, 2.8) });
      S.stat(g, 610, 778, '12/12', 'examples · 跨类型示例', C.green, { numSize: 44 });
      S.stat(g, 1020, 778, '10/10', 'golden · 双跑字节一致', C.teal, { numSize: 44 });
      S.callout(g, '语言里没有为任何一种玩法开过后门：换一套规则，不需要改引擎一行', 96, 896, { size: 23, color: C.gold, alpha: S.seg(t, 3.0, 3.6) });
    }
  },

  // ============================================================ 5.14 静态扫描
  zeroHits(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '静态扫描：引擎源码里搜不到一个游戏词', 'SCAN — node scripts/scan-no-game-terms.js → exit 0');

    const files = [
      'src/cli.js', 'src/core/ast.js', 'src/core/canonical.js', 'src/core/diagnostics.js', 'src/core/lexer.js',
      'src/core/loader.js', 'src/core/parser.js', 'src/host/api.js', 'src/interp/eval.js', 'src/interp/prove.js',
      'src/mcp/server.js', 'src/persist/migrate.js', 'src/persist/replay.js', 'src/persist/save.js', 'src/runtime/diff.js',
      'src/runtime/rng.js', 'src/runtime/runtime.js', 'src/sema/analyzer.js', 'src/sema/modules.js', 'src/sema/template.js',
    ];
    const pk = S.seg(t, 0.2, 0.7);
    S.panel(g, 96, 206, 700, 600, { title: 'src/ · 20 个 JS 文件', tag: '10,319 行', accent: C.blue, fill: 'rgba(12,17,26,0.94)', alpha: pk });
    const scan = ((t - 0.6) / 3.2) * files.length; // 扫描行
    const cur = Math.min(files.length - 1, Math.max(0, Math.floor(scan)));
    files.forEach((f, i) => {
      const col = i < 10 ? 0 : 1, row = i % 10;
      const x = 120 + col * 342, y = 300 + row * 46;
      const passed = scan > i + 0.4;
      const active = i === cur && scan < files.length;
      if (active) S.fillRR(g, x - 8, y - 24, 316, 34, 6, S.rgba(C.gold, 0.14), S.rgba(C.gold, 0.4), 1);
      S.txt(g, f, x + (active ? 18 : 0), y, { size: 16, color: active ? C.gold2 : (passed ? C.ink2 : C.dim), weight: active ? 700 : 500, font: FONT.mono, alpha: pk });
      if (passed) S.check(g, x + 300, y - 6, 14, C.green, 0.8);
    });
    const sweepY = 270 + ((scan % 10) / 10) * 460;
    if (scan < files.length) S.line(g, 104, sweepY, 788, sweepY, S.rgba(C.gold, 0.5), 1.6, S.seg(t, 0.5, 0.8));

    S.termBox(g, 860, 206, 964, 168, [
      { t: '$ node scripts/scan-no-game-terms.js', c: 'cmd' },
      { t: 'SCAN PASS files=25 hits=0', c: 'ok' },
    ], { title: 'scan', tag: 'exit 0', accent: C.green, size: 21, lineH: 38, visible: t > 0.5 ? 2 : 1, alpha: S.seg(t, 0.15, 0.5) });

    const terms = ['mud', 'card', 'cards', 'pokemon', 'dnd', 'buy-item', 'sword', 'potion', 'battle', 'quest', 'monster', 'hp', 'mana',
      'gold', 'inventory', 'player', 'players', 'dungeon', 'guild', 'loot', 'spell', 'npc', 'hero', 'enemy', 'shop', 'coin',
      'combat', 'armor', 'weapon', 'attack', 'damage'];
    const tk = S.seg(t, 0.8, 1.4);
    S.panel(g, 860, 396, 964, 304, { title: 'GAME_TERMS · 31 个游戏词，全部不命中', tag: '0 hits', accent: C.gold, fill: 'rgba(12,17,26,0.94)', alpha: tk });
    terms.forEach((w, i) => {
      const col = i % 7, row = Math.floor(i / 7);
      const k = S.seg(t, 1.0 + i * 0.025, 1.3 + i * 0.025);
      const x = 880 + col * 132, y = 466 + row * 36;
      S.chip(g, x, y, w, C.faint, { size: 15, h: 28, padX: 9, alpha: k * 0.95, mono: true });
    });
    S.txt(g, '大小写不敏感、词边界匹配；命中任意一个即 exit 1 —— 实测 0 命中', 884, 674, { size: 16, color: C.dim, weight: 500, alpha: S.seg(t, 2.2, 2.8) });

    S.panel(g, 860, 712, 964, 164, { title: '另外两条更硬的规则', accent: C.teal, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 1.8, 2.4) });
    bullets(g, 886, 792, [
      '引擎核心（core / sema / interp / runtime / persist）不得 require fs、net、child_process 等 IO',
      'workbench 前端不得 import 引擎，不得出现 require / process / innerHTML / 外链',
    ], { t, t0: 2.0, size: 17, lh: 28, maxW: 900, gap: 8, dot: C.teal });

    S.callout(g, '改内容 → 0 行规则改动', 96, 916, { size: 23, color: C.green, alpha: S.seg(t, 2.8, 3.3) });
    S.callout(g, '换规则 → 0 行引擎改动', 640, 916, { size: 23, color: C.gold, alpha: S.seg(t, 3.1, 3.6) });
  },
};
