'use strict';
const S = require('../kit');
const { C, FONT, W, H } = S;

const RULE_CAN = [
  'RULE CanUseSkill(battle, actor, target, skill) {',
  '    BattleState(battle, _, mode, active_side, active_actor)',
  '    PlayerCharacter(battle, actor, actor_side, actor_hp, actor_mp)',
  '    PlayerCharacter(battle, target, target_side, target_hp, _)',
  '    Skill(skill, _, mp_cost, _, _)',
  '    mode = "ACTION"',
  '    actor = active_actor',
  '    actor_side = active_side',
  '    target_side <> actor_side',
  '    actor_hp > 0',
  '    target_hp > 0',
  '    actor_mp >= mp_cost',
  '}',
];

const OP_USE = [
  'OPERATION UseSkill(battle: Int, actor: Int, target: Int, skill: Int) {',
  '    REQUIRES {',
  '        CanUseSkill(battle, actor, target, skill)',
  '        BattleState(battle, turn, _, _, _)',
  '        PlayerCharacter(battle, actor, _, _, actor_mp)',
  '        PlayerCharacter(battle, target, _, target_hp, _)',
  '        Skill(skill, _, mp_cost, _, _)',
  '        Damage(actor, target, skill, damage)',
  '        NextTurn(battle, actor, next_actor, next_side)',
  '    }',
  '    WHERE {',
  '        new_mp = actor_mp - mp_cost',
  '        new_hp = target_hp - damage',
  '    }',
  '    EFFECTS {',
  '        set PlayerCharacter(battle, actor) { mp = new_mp }',
  '        set PlayerCharacter(battle, target) { hp = new_hp }',
  '        set BattleState(battle) {',
  '            turn = turn + 1,',
  '            active_actor = next_actor,',
  '            active_side = next_side',
  '        }',
  '    }',
  '}',
];

function colRows(g, x, y, w, cols, o = {}) {
  // 表结构卡：一行一列 [名字, 类型, 标记]
  S.panel(g, x, y, w, o.h || 360, { title: o.title, tag: o.tag, accent: o.accent, fill: o.fill || 'rgba(13,18,27,0.94)', alpha: o.alpha, headH: 44, glow: o.glow });
  cols.forEach((c, i) => {
    const yy = y + 62 + i * (o.rowH || 38);
    S.txt(g, c[0], x + 24, yy + 22, { size: 21, color: C.ink, weight: 600, font: FONT.mono, alpha: o.alpha });
    S.txt(g, c[1], x + w * 0.55, yy + 22, { size: 20, color: C.teal, weight: 600, font: FONT.mono, alpha: o.alpha });
    if (c[2]) S.chip(g, x + w - 20, yy + 2, c[2], o.accent, { size: 14, h: 26, padX: 10, align: 'right', alpha: o.alpha });
    if (i < cols.length - 1) S.line(g, x + 16, yy + 34, x + w - 16, yy + 34, 'rgba(255,255,255,0.05)', 1);
  });
}

module.exports = {
  // ------------------------------------------------------------ 3.1 / 3.2 两种表
  twoTables(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    S.sceneTitle(g, stage === 1 ? '数据：静态表 TABLE' : '数据：存档表 SAVE TABLE', 'TWO KINDS OF TABLES — SPLIT AT THE CORE');
    const lw = stage === 1 ? 980 : 820;
    const lx = 96;
    // 静态表
    S.panel(g, lx, 206, lw, 600, { title: 'system.chalk', tag: 'STATIC TABLE', accent: C.blue, fill: 'rgba(12,17,26,0.94)' });
    S.txt(g, 'TABLE Character {', lx + 28, 302, { size: 26, color: C.gold, weight: 700, font: FONT.mono });
    const cols = [['id', 'Int', 'PRIMARY KEY'], ['name', 'String', ''], ['max_hp', 'Int', ''], ['max_mp', 'Int', ''], ['atk', 'Int', ''], ['def', 'Int', ''], ['speed', 'Int', '']];
    const tt = S.seg(t, 0.2, 1.2);
    cols.forEach((c, i) => {
      const y = 330 + i * 48;
      const k = S.seg(t, 0.3 + i * 0.09, 0.8 + i * 0.09);
      S.txt(g, c[0], lx + 64, y + 26, { size: 24, color: C.ink, weight: 600, font: FONT.mono, alpha: k });
      S.txt(g, c[1], lx + 300, y + 26, { size: 24, color: C.teal, weight: 600, font: FONT.mono, alpha: k });
      if (c[2]) S.txt(g, c[2], lx + 440, y + 26, { size: 19, color: C.blue, weight: 700, font: FONT.mono, alpha: k });
    });
    S.txt(g, '}', lx + 28, 330 + 7 * 48 + 6, { size: 26, color: C.gold, weight: 700, font: FONT.mono });
    S.txt(g, '角色模板：图鉴、配置、规则表都长这样', lx + 28, 762, { size: 21, color: C.dim, weight: 500, alpha: tt });

    if (stage === 1) {
      // 右侧：三枚徽标 + 内容行
      const rx = 1120, rw = 700;
      const badges = [
        ['来源', '内容包 content.chalkc 装载', '装载时写入，之后不再变', C.teal],
        ['运行期', '只读：操作不能写静态表', '写静态表 → E_WRITE_STATIC', C.blue],
        ['存档', '不进入存档快照', '换一份内容包 = 另一个世界', C.gold],
      ];
      badges.forEach((b, i) => {
        const k = S.seg(t, 1.2 + i * 0.45, 1.8 + i * 0.45);
        const y = 210 + i * 150;
        S.panel(g, rx, y, rw, 126, { accent: b[3], alpha: k, fill: 'rgba(12,17,26,0.92)' });
        S.chip(g, rx + 20, y + 18, b[0], b[3], { size: 18, h: 32, padX: 14, alpha: k });
        S.txt(g, b[1], rx + 130, y + 42, { size: 23, color: C.ink, weight: 700, alpha: k });
        S.txt(g, b[2], rx + 24, y + 92, { size: 19, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
      });
      S.txt(g, 'Character 的内容行（来自 content.chalkc）', rx, 690, { size: 19, color: C.dim, weight: 600, alpha: S.seg(t, 2.8, 3.5) });
      S.codeBox(g, rx, 704, rw, 104, ['Character: (1, "Hero", 100, 30, 20, 8, 10),', '           (2, "Slime", 40, 0, 12, 2, 5);'], { accent: C.teal, size: 19, lineH: 32, noLine: true, alpha: S.seg(t, 2.8, 3.5) });
    } else {
      // 第二张表：存档表
      const rx = 952, rw = 868;
      const k2 = S.seg(t, 0.2, 1.1);
      S.panel(g, rx, 206, rw, 600, { title: 'system.chalk', tag: 'SAVE TABLE', accent: C.gold, fill: 'rgba(18,16,12,0.94)', alpha: k2, glow: 20 });
      S.txt(g, 'SAVE TABLE PlayerCharacter {', rx + 28, 302, { size: 26, color: C.gold, weight: 700, font: FONT.mono, alpha: k2, maxW: rw - 56 });
      const scols = [['battle_id', 'Int', ''], ['actor_id', 'Int', 'KEY'], ['side', 'Int', ''], ['hp', 'Int', ''], ['mp', 'Int', '']];
      scols.forEach((c, i) => {
        const y = 330 + i * 48;
        const k = S.seg(t, 0.4 + i * 0.12, 0.95 + i * 0.12);
        S.txt(g, c[0], rx + 64, y + 26, { size: 24, color: C.ink, weight: 600, font: FONT.mono, alpha: k });
        S.txt(g, c[1], rx + 300, y + 26, { size: 24, color: C.teal, weight: 600, font: FONT.mono, alpha: k });
        if (c[2]) S.txt(g, c[2], rx + 450, y + 26, { size: 19, color: C.gold, weight: 700, font: FONT.mono, alpha: k });
      });
      S.txt(g, '}', rx + 28, 330 + 5 * 48 + 6, { size: 26, color: C.gold, weight: 700, font: FONT.mono, alpha: k2 });
      S.txt(g, '战斗中的角色：HP / MP 随操作变化', rx + 28, 640, { size: 21, color: C.dim, weight: 500, alpha: k2 });
      ['初始值可来自内容包', '可被 EFFECTS 改写（set / add / del）', '随存档保存、可被重放'].forEach((s, i) => {
        const kk = S.seg(t, 1.4 + i * 0.35, 2.0 + i * 0.35);
        S.txt(g, '· ' + s, rx + 28, 690 + i * 36, { size: 21, color: C.gold2, weight: 600, alpha: kk });
      });
      // 中间分隔
      const sk = S.seg(t, 0.8, 1.6);
      S.line(g, 930, 236, 930, 236 + 540 * sk, S.rgba(C.gold, 0.45), 1.5);
      S.chip(g, 930, 822, '两个物理命名空间', C.gold, { size: 20, h: 38, padX: 16, align: 'center', alpha: sk });
      S.callout(g, '静态表只读、不进存档；存档表可写、会进存档', 96, 892, { size: 24, color: C.gold, alpha: S.seg(t, 2.6, 3.4) });
    }
  },

  // ------------------------------------------------------------ 3.3 内容包
  contentPack(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '内容：另一份文件，只有表名和行', 'content.chalkc — PURE DATA');
    const lines = [
      'CONTENT PACK "battle" VERSION 1;',
      '',
      'Character: (1, "Hero", 100, 30, 20, 8, 10), (2, "Slime", 40, 0, 12, 2, 5);',
      'Skill: (1, "Fireball", 10, 25, "magic"), (2, "Slash", 0, 15, "physical");',
      'TurnNext: (1, 1, 2), (1, 2, 1);',
      'PlayerCharacter: (1, 1, 0, 100, 30), (1, 2, 1, 40, 0);',
      'BattleState: (1, 1, "ACTION", 0, 1);',
    ];
    S.codeBox(g, 96, 206, 980, 330, lines, { title: 'examples/battle/content.chalkc', tag: '.chalkc', accent: C.teal, size: 18, lineH: 38, reveal: 7 * S.seg(t, 0.2, 1.6) + (S.seg(t, 0.2, 1.6) >= 1 ? 99 : 0) });
    S.chip(g, 112, 560, '只有表名和行', C.teal, { size: 21, h: 40, padX: 18 });
    S.chip(g, 372, 560, '没有规则', C.red, { size: 21, h: 40, padX: 18 });
    S.chip(g, 552, 560, '没有命令', C.red, { size: 21, h: 40, padX: 18 });

    // 内容包切换：battle → content-mp → content-finish（真实夹具：Slime 当前 hp 40 → 50 → 33）
    const variants = [['content.chalkc', 40, '初始'], ['content-mp.chalkc', 50, 'Slime 血量 50：火球（43）命中后仍存活'], ['content-finish.chalkc', 33, 'Slime 血量 33：Slash（33）恰好击杀']];
    const vi = Math.min(2, Math.floor(S.seg(t, 2.2, 4.4) * 2.999));
    const v = variants[vi];
    const k = S.seg(t, 1.6, 2.2);
    S.panel(g, 1112, 206, 712, 480, { title: '装载后：同一个系统，不同的内容', tag: 'SAME RULES', accent: C.gold, alpha: k, fill: 'rgba(13,18,27,0.93)' });
    ['content.chalkc', 'content-mp.chalkc', 'content-finish.chalkc'].forEach((s, i) => {
      const on = i === vi;
      S.fillRR(g, 1136, 268 + i * 50, 664, 40, 8, on ? S.rgba(C.gold, 0.14) : 'rgba(255,255,255,0.02)', on ? S.rgba(C.gold, 0.5) : 'rgba(255,255,255,0.06)', 1.2);
      S.txt(g, (on ? '▸ ' : '  ') + s, 1150, 295 + i * 50, { size: 20, color: on ? C.gold2 : C.dim, weight: on ? 700 : 500, font: FONT.mono });
    });
    S.tableBox(g, 1136, 434, 664, [{ k: 'battle_id' }, { k: 'actor_id' }, { k: 'side' }, { k: 'hp', type: 'Int' }, { k: 'mp' }],
      [[1, 1, 0, 100, 30], [1, 2, 1, v[1], 0]], { title: 'PlayerCharacter（存档表 · 当前行）', accent: C.gold, rowH: 38, size: 20, hlRow: 1, hlColor: v[1] === 50 ? C.blue : v[1] === 33 ? C.green : C.gold, h: 176 });
    S.txt(g, v[2], 1136, 660, { size: 20, color: C.ink2, weight: 600, alpha: k });
    S.callout(g, '同一套规则 + 换一份内容 = 另一个世界', 96, 880, { size: 26, color: C.gold, alpha: S.seg(t, 3.0, 3.8) });
  },

  // ------------------------------------------------------------ 3.4 规则是什么
  ruleAnatomy(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '规则 RULE：声明「哪些元组成立」', 'A RELATION — NOT A PROCEDURE');
    const pn = S.codeBox(g, 96, 200, 1080, 660, RULE_CAN, { title: 'examples/battle/system.chalk', tag: 'RULE', accent: C.violet, size: 21, lineH: 40, reveal: 13 * S.seg(t, 0.2, 1.6) });
    // 标注括线
    const k1 = S.seg(t, 1.8, 2.6), k2 = S.seg(t, 2.6, 3.4), k3 = S.seg(t, 3.4, 4.2);
    const lineY = (n) => 200 + 42 + 12 + n * 40 + 12;
    // 头
    if (k1 > 0) {
      g.save(); g.strokeStyle = C.violet; g.lineWidth = 2; g.globalAlpha = k1;
      g.beginPath(); g.moveTo(112, lineY(0)); g.lineTo(112, lineY(0) + 26); g.lineTo(1180 * 0 + 1170, lineY(0) + 26); g.stroke();
      g.restore();
      S.txt(g, '头：它推出哪个关系（4 个变量）', 1210, 300, { size: 21, color: C.violet, weight: 700, alpha: k1 });
      S.txt(g, '每满足一次右边，就往这个关系里放一行', 1210, 330, { size: 17, color: C.dim, weight: 500, alpha: k1 });
    }
    // 正原子
    if (k2 > 0) {
      S.txt(g, '正原子：去表里找行，并绑定变量', 1210, 400, { size: 21, color: C.blue, weight: 700, alpha: k2 });
      S.txt(g, 'BattleState / PlayerCharacter / Skill', 1210, 430, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: k2 });
      ['_ 匿名变量：不关心这一列', '同名变量 = 同一个值'].forEach((s, i) => S.txt(g, '· ' + s, 1210, 464 + i * 30, { size: 17, color: C.ink2, weight: 500, alpha: k2 }));
    }
    // 比较
    if (k3 > 0) {
      S.txt(g, '比较与等式：约束已有绑定', 1210, 562, { size: 21, color: C.gold, weight: 700, alpha: k3 });
      S.txt(g, 'mode = "ACTION" · 双方存活 · 法力足够', 1210, 592, { size: 17, color: C.dim, weight: 500, alpha: k3 });
    }
    // 只读印章
    const st = S.seg(t, 4.4, 5.2);
    S.panel(g, 1206, 640, 600, 170, { accent: C.red, alpha: st, fill: 'rgba(20,13,15,0.9)' });
    ['只读', '只推', '不改'].forEach((s, i) => {
      S.txt(g, s, 1250 + i * 180, 722, { size: 38, color: C.red, weight: 800, alpha: st });
      if (i < 2) S.line(g, 1380 + i * 180, 694, 1380 + i * 180, 748, S.rgba(C.red, 0.35), 1.5);
    });
    S.txt(g, '写规则关系 → E_SEM_RULE_WRITES_TABLE', 1250, 774, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: st });
  },

  // ------------------------------------------------------------ 3.5 规则如何被绑定（合一）
  ruleBind(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '读一条规则：让右边所有目标同时成立', 'MATCH · BIND · CHECK → DERIVE');
    const d = dur || 18;
    // 左：规则源码（小）
    const atomAt = [0.06, 0.13, 0.2, 0.27, 0.34].map(f => f * d / 1.0); // 绝对秒（按 beat 时长缩放）
    const T = (s) => Math.min(d * 0.82, s);
    S.codeBox(g, 84, 196, 830, 690, RULE_CAN, { title: 'RULE CanUseSkill', accent: C.violet, size: 19, lineH: 35, startLine: 0 });
    // 五组高亮：4 个原子 + 比较区
    const groups = [
      { a: T(0.5), b: T(2.0), lines: [1], color: C.blue, label: 'BattleState 绑定 mode / active_*' },
      { a: T(2.0), b: T(3.5), lines: [2], color: C.violet, label: 'PlayerCharacter(actor)' },
      { a: T(3.5), b: T(5.0), lines: [3], color: C.pink, label: 'PlayerCharacter(target)' },
      { a: T(5.0), b: T(6.5), lines: [4], color: C.teal, label: 'Skill 绑定 mp_cost' },
    ];
    const cur = groups.find(g2 => t >= g2.a && t < g2.b) || (t >= groups[3].b ? { lines: [5, 6, 7, 8, 9, 10, 11], color: C.gold, label: '比较与等式：全部成立' } : null);
    if (cur) {
      S.fillRR(g, 92, 196 + 42 + 12 + cur.lines[0] * 35 - 24 + 0, 814, cur.lines.length * 35 + 6, 6, S.rgba(cur.color, 0.13), null);
      g.save(); g.fillStyle = cur.color; g.fillRect(96, 196 + 42 + 12 + cur.lines[0] * 35 - 24, 4, cur.lines.length * 35 + 6); g.restore();
    }
    // 中：绑定表
    const x = 950, w = 380;
    S.panel(g, x, 196, w, 690, { title: '变量绑定', tag: 'BINDINGS', accent: C.blue, fill: 'rgba(12,17,26,0.94)' });
    const binds = [
      ['battle', '1', 0.5], ['actor', '1', 2.0], ['target', '2', 3.6], ['skill', '1', 5.1],
      ['mode', '"ACTION"', 0.8], ['active_actor', '1', 1.0], ['active_side', '0', 1.1],
      ['actor_side', '0', 2.2], ['actor_hp', '100', 2.4], ['actor_mp', '30', 2.6],
      ['target_side', '1', 3.8], ['target_hp', '40', 4.0], ['mp_cost', '10', 5.2],
    ];
    binds.forEach((b, i) => {
      const k = S.seg(t, T(b[2]), T(b[2]) + 0.5);
      const y = 300 + i * 41;
      S.txt(g, b[0], x + 26, y, { size: 19, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
      S.txt(g, '= ' + b[1], x + 200, y, { size: 20, color: C.gold2, weight: 700, font: FONT.mono, alpha: k });
    });
    // 右：比较检查 + 结果
    const rx = 1366, rw = 458;
    S.panel(g, rx, 196, rw, 356, { title: '比较目标', tag: 'CHECKS', accent: C.gold, fill: 'rgba(13,18,27,0.94)' });
    const conds = [['mode = "ACTION"', 6.6], ['actor = active_actor', 6.8], ['actor_side = active_side', 7.0], ['target_side <> actor_side', 7.2], ['actor_hp > 0', 7.4], ['target_hp > 0', 7.6], ['actor_mp >= mp_cost', 7.8]];
    conds.forEach((c, i) => {
      const k = S.seg(t, T(c[1]), T(c[1]) + 0.4);
      const pass = k > 0.5;
      const y = 304 + i * 36;
      S.check(g, rx + 34, y - 6, 16, C.green, 1);
      S.txt(g, c[0], rx + 58, y, { size: 18, color: pass ? C.green : C.dim, weight: 600, font: FONT.mono, alpha: 0.35 + 0.65 * k });
      if (pass) S.txt(g, '✓', rx + rw - 34, y, { size: 18, color: C.green, weight: 800, align: 'right' });
    });
    // 结论
    const ok = S.seg(t, T(8.2), T(8.8));
    S.panel(g, rx, 568, rw, 318, { title: '推出的元组', tag: 'DERIVED', accent: C.violet, fill: 'rgba(16,14,24,0.94)', glow: 18 * ok });
    const rk = S.seg(t, T(8.4), T(9.0));
    S.tableBox(g, rx + 14, 610, rw - 28, ['battle', 'actor', 'target', 'skill'], [[1, 2, 1, 1], [1, 2, 1, 2]], { accent: C.violet, rowH: 36, size: 18, noTitle: true, reveal: rk * 2 + 0.01, h: 150 });
    S.txt(g, 'CanUseSkill = {(1,2,1,1), (1,2,1,2)}', rx + 20, 858, { size: 20, color: C.violet, weight: 700, font: FONT.mono, alpha: ok });
    S.callout(g, '不是从上到下执行，而是找一个让所有目标同时成立的绑定', 84, 908, { size: 22, color: C.gold, alpha: S.seg(t, T(9.2), T(10.0)) });
  },

  // ------------------------------------------------------------ 3.6 多子句 = 并集
  ruleUnion(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '两条 Damage 规则：同名同元数，取并集', 'CLAUSES ⇒ UNION — NO IF / ELSE');
    const c1 = [
      'RULE Damage(actor, target, skill, dmg) {',
      '    Character(actor, _, _, _, atk, _, _)',
      '    Character(target, _, _, _, _, def, _)',
      '    Skill(skill, _, _, power, _)',
      '    raw = atk + power - def',
      '    raw > 0',
      '    dmg = raw',
      '}',
    ];
    const c2 = [
      'RULE Damage(actor, target, skill, dmg) {',
      '    Character(actor, _, _, _, atk, _, _)',
      '    Character(target, _, _, _, _, def, _)',
      '    Skill(skill, _, _, power, _)',
      '    raw = atk + power - def',
      '    raw <= 0',
      '    dmg = 1',
      '}',
    ];
    const a1 = S.seg(t, 0.2, 1.0), a2 = S.seg(t, 1.0, 1.8);
    S.codeBox(g, 90, 200, 800, 310, c1, { title: '子句 1：基础伤害为正', accent: C.green, size: 19, lineH: 32, highlight: [5], hlColor: C.green, alpha: a1, hlAlpha: S.seg(t, 2.2, 2.9) });
    S.codeBox(g, 90, 520, 800, 310, c2, { title: '子句 2：否则保底 1 点', accent: C.orange, size: 19, lineH: 32, highlight: [5], hlColor: C.orange, alpha: a2, hlAlpha: S.seg(t, 2.6, 3.3) });

    // 中间：公式与并集符号
    const mk = S.seg(t, 2.0, 2.8);
    S.txt(g, '∪', 960, 520, { size: 90, color: C.gold, weight: 300, align: 'center', alpha: mk });

    // 右：并集结果表
    const rx = 1050, rw = 780;
    S.panel(g, rx, 200, rw, 630, { title: 'Damage(actor, target, skill, dmg) — 并集结果', tag: '8 行', accent: C.violet, alpha: S.seg(t, 2.4, 3.2), fill: 'rgba(15,14,24,0.94)' });
    const rows = [[1, 1, 1, 37], [1, 1, 2, 27], [1, 2, 1, 43], [1, 2, 2, 33], [2, 1, 1, 29], [2, 1, 2, 19], [2, 2, 1, 35], [2, 2, 2, 25]];
    const show = S.seg(t, 3.0, 4.6) * 8;
    S.tableBox(g, rx + 14, 250, rw - 28, ['actor', 'target', 'skill', 'dmg'], rows, { accent: C.violet, rowH: 40, size: 21, reveal: show, hlRow: 3, hlColor: C.gold });
    // 公式注释
    S.txt(g, 'Hero → Slime · Fireball：20 + 25 − 2 = 43', rx + 30, 640, { size: 21, color: C.gold2, weight: 600, font: FONT.mono, alpha: S.seg(t, 4.0, 4.8) });
    S.txt(g, 'Hero → Slime · Slash：20 + 15 − 2 = 33', rx + 30, 678, { size: 21, color: C.gold2, weight: 600, font: FONT.mono, alpha: S.seg(t, 4.2, 5.0) });
    S.txt(g, '任何一条子句能推出，就成立；两条都不成立，就不存在这一行。', rx + 30, 736, { size: 19, color: C.dim, weight: 500, alpha: S.seg(t, 4.6, 5.4) });
    S.callout(g, '没有 if，没有 else：两条规则，两条条件', 960, 880, { size: 25, color: C.gold, align: 'center', alpha: S.seg(t, 3.4, 4.2) });
  },

  // ------------------------------------------------------------ 3.7 约束
  constraintCard(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '约束 CONSTRAINT：说出「绝不允许」', 'INVARIANTS — CHECKED ON EVERY COMMIT');
    // 左：语义
    S.panel(g, 96, 206, 560, 600, { title: '含义', tag: 'MEANING', accent: C.red, fill: 'rgba(18,13,15,0.93)' });
    S.txt(g, '如果存在一行', 128, 300, { size: 24, color: C.dim, weight: 500 });
    S.txt(g, 'PlayerCharacter(_, _, _, hp, _)', 128, 340, { size: 23, color: C.ink, weight: 700, font: FONT.mono });
    S.txt(g, '并且', 128, 384, { size: 24, color: C.dim, weight: 500 });
    S.txt(g, 'hp < 0', 128, 424, { size: 26, color: C.red, weight: 800, font: FONT.mono });
    S.txt(g, '那么这次提交', 128, 490, { size: 24, color: C.dim, weight: 500 });
    S.txt(g, '是非法的。', 128, 534, { size: 34, color: C.red, weight: 800 });
    S.shield(g, 430, 660, 150, C.red, 0.9, 0.1);
    S.txt(g, 'HpNonNegative', 430, 666, { size: 20, color: C.red, weight: 700, align: 'center', font: FONT.mono });

    // 中：代码
    S.codeBox(g, 700, 206, 560, 260, ['CONSTRAINT HpNonNegative {', '    PlayerCharacter(_, _, _, hp, _),', '    hp < 0', '}'], { title: 'system.chalk', tag: 'CONSTRAINT', accent: C.red, size: 21, lineH: 40 });

    // 右：提交闸门
    S.panel(g, 1300, 206, 530, 600, { title: '提交闸门', tag: 'CHECK', accent: C.gold, fill: 'rgba(13,18,27,0.93)' });
    const gate = (x, y, label, v, tone) => {
      S.fillRR(g, x, y, 460, 76, 10, S.rgba(tone, 0.10), S.rgba(tone, 0.45), 1.3);
      S.txt(g, 'hp =', x + 22, y + 48, { size: 22, color: C.dim, weight: 500, font: FONT.mono });
      S.txt(g, String(v), x + 116, y + 50, { size: 32, color: tone, weight: 800, font: FONT.mono });
      S.txt(g, label, x + 440, y + 46, { size: 20, color: tone, weight: 700, align: 'right' });
    };
    const ph = (t * 0.35) % 1;
    gate(1336, 304, '通过 ✓', 7, C.green);
    gate(1336, 402, '通过 ✓', 0, C.green);
    gate(1336, 500, '违反 ✕ 回滚', -3, C.red);
    S.txt(g, '每一次提交，引擎都会重推规则，再统一检查全部约束。', 1336, 646, { size: 20, color: C.ink2, weight: 500, alpha: S.seg(t, 1.8, 2.6) });
    S.txt(g, 'E_INVARIANT · data.constraint = "HpNonNegative"', 1336, 700, { size: 18, color: C.red, weight: 600, font: FONT.mono, alpha: S.seg(t, 2.2, 3.0) });
    S.callout(g, '不需要你记得在哪里检查：约束是系统的一部分', 96, 874, { size: 25, color: C.gold, alpha: S.seg(t, 2.6, 3.4) });
  },

  // ------------------------------------------------------------ 3.8 目标种类与三阶段
  goalKinds(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '规则体的五类目标，与三阶段求值', 'GOALS & THE THREE-PHASE EVALUATION');
    const cards = [
      ['表原子', 'PlayerCharacter(b, a, _, hp, _)', '从表里找行并绑定', C.blue, 0.3],
      ['比较', 'actor_mp >= mp_cost', '约束已有的绑定', C.gold, 0.6],
      ['赋值', 'raw = atk + power - def', '左值未绑定时算出它', C.teal, 0.9],
      ['否定', 'NOT EXISTS EnemyAlive(b, s)', '先绑定，再排除', C.red, 1.2],
      ['子查询', 'EXISTS (SELECT ... )', '非相关，或出现在表达式中', C.violet, 1.5],
    ];
    cards.forEach((c, i) => {
      const k = S.seg(t, c[4], c[4] + 0.6);
      const x = 96 + i * 350;
      S.panel(g, x, 206, 330, 236, { accent: c[3], alpha: k, fill: 'rgba(13,18,27,0.93)' });
      S.chip(g, x + 18, 254, c[0], c[3], { size: 19, h: 34, padX: 14, alpha: k });
      S.txt(g, c[1], x + 18, 330, { size: 16, color: C.ink, weight: 600, font: FONT.mono, alpha: k, maxW: 296 });
      S.txt(g, c[2], x + 18, 392, { size: 18, color: C.dim, weight: 500, alpha: k, maxW: 296 });
    });
    // 三阶段
    const phases = [
      ['① 正原子不动点', '反复扫描正原子，直到没有新变量', '与书写顺序无关', C.blue],
      ['② 赋值不动点', 'lhs 未绑定且右侧已绑定 → 绑定 lhs', '与书写顺序无关', C.teal],
      ['③ 比较与否定', '要求变量已绑定，按书写顺序求值', '否定不能引入新变量', C.gold],
    ];
    phases.forEach((p, i) => {
      const k = S.seg(t, 2.0 + i * 0.55, 2.7 + i * 0.55);
      const x = 96 + i * 590;
      S.panel(g, x, 500, 550, 220, { accent: p[3], alpha: k, fill: 'rgba(13,18,27,0.93)', glow: i === 0 ? 14 : 0 });
      S.txt(g, p[0], x + 26, 566, { size: 30, color: p[3], weight: 800, alpha: k });
      S.txt(g, p[1], x + 26, 618, { size: 21, color: C.ink, weight: 500, alpha: k, maxW: 500 });
      S.txt(g, p[2], x + 26, 672, { size: 20, color: C.dim, weight: 500, alpha: k });
      if (i < 2) S.arrow(g, x + 556, 610, x + 586, 610, { color: C.gold, alpha: k, lw: 2 });
    });
    S.codeBox(g, 96, 762, 1728, 132, [
      'RULE Bad(x) { NOT Edge(x, _) }      # x 只出现在否定里 → E_SEM_UNSAFE_NEGATION',
      'RULE Isolated(n) { Seed(n), NOT HasEdge(n) }   # 先由正原子绑定 n，再否定 —— 合法',
    ], { accent: C.red, size: 21, lineH: 36, noLine: true, alpha: S.seg(t, 3.4, 4.2) });
  },

  // ------------------------------------------------------------ 3.9 三种权限
  permissions(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '分工写进语义：谁能读、谁能否决、谁能改', 'READ · VETO · WRITE');
    const cols = [
      ['RULE', '读取世界，推出新事实', ['只读：不修改任何表', '只能引用，不能写', '写表 → E_SEM_RULE_WRITES_TABLE'], '读', C.violet],
      ['CONSTRAINT', '在提交前否决非法状态', ['只检查，不修改', '命中即 E_INVARIANT', '整次事务回滚'], '否决', C.red],
      ['OPERATION', '唯一能改写世界的地方', ['REQUIRES 前提 · WHERE 中间值', 'EFFECTS：add / del / set', '在草稿上改，通过才提交'], '写', C.gold],
    ];
    cols.forEach((c, i) => {
      const k = S.seg(t, 0.3 + i * 0.4, 1.0 + i * 0.4);
      const x = 96 + i * 590;
      S.panel(g, x, 206, 550, 470, { accent: c[4], alpha: k, fill: 'rgba(13,18,27,0.93)', glow: 16 * (i === 2 ? 1 : 0) });
      S.txt(g, c[0], x + 26, 268, { size: 32, color: c[4], weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, c[1], x + 26, 318, { size: 23, color: C.ink, weight: 700, alpha: k, maxW: 500 });
      c[2].forEach((s, j) => S.txt(g, '· ' + s, x + 26, 384 + j * 48, { size: 20, color: C.ink2, weight: 500, alpha: k, maxW: 500 }));
      S.chip(g, x + 440, 244, c[3], c[4], { size: 24, h: 46, padX: 22, align: 'right', alpha: k });
    });
    // 底部：世界状态与权限箭头
    S.panel(g, 96, 712, 1728, 186, { accent: C.line2, fill: 'rgba(10,14,21,0.9)' });
    S.txt(g, '世界状态', 132, 766, { size: 20, color: C.dim, weight: 600 });
    ['静态表（只读）', '存档表（可变）'].forEach((s, i) => S.chip(g, 132 + i * 220, 786, s, i === 0 ? C.blue : C.gold, { size: 19, h: 40, padX: 16 }));
    S.arrow(g, 640, 806, 920, 806, { color: C.violet, lw: 2, dash: [6, 6], phase: -t * 30 });
    S.txt(g, 'RULE 读取 → 推出关系', 780, 792, { size: 18, color: C.violet, weight: 700, align: 'center' });
    S.arrow(g, 1260, 806, 980, 806, { color: C.gold, lw: 2.4, dash: [6, 6], phase: t * 30 });
    S.txt(g, 'OPERATION 只在草稿上改写', 1120, 792, { size: 18, color: C.gold, weight: 700, align: 'center' });
    S.shield(g, 942, 806, 46, C.red, 0.95, 0.14);
    S.txt(g, '约束在提交前统一检查', 942, 882, { size: 18, color: C.red, weight: 700, align: 'center' });
    S.txt(g, '唯一写入口：EFFECTS', 1312, 852, { size: 18, color: C.gold, weight: 700, align: 'center' });
  },

  // ------------------------------------------------------------ 3.10 操作的三段结构
  opAnatomy(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '操作 OPERATION：一次事务的三段结构', 'REQUIRES · WHERE · EFFECTS');
    S.codeBox(g, 84, 194, 1120, 760, OP_USE, { title: 'examples/battle/system.chalk', tag: 'OPERATION', accent: C.gold, size: 18, lineH: 28, reveal: 25 * S.seg(t, 0.1, 1.4) });
    // 三段高亮带
    const zones = [
      { a: 0.9, b: 1.8, lines: [1, 2, 3, 4, 5, 6, 7, 8], color: C.blue, title: 'REQUIRES · 前提', desc: '所有目标须有绑定；无解 → 不可用' },
      { a: 1.9, b: 2.6, lines: [10, 11, 12], color: C.teal, title: 'WHERE · 中间值', desc: '按顺序绑定；RANDOM 只允许出现在这里' },
      { a: 2.7, b: 3.6, lines: [14, 15, 16, 17, 18, 19, 20, 21], color: C.gold, title: 'EFFECTS · 写世界', desc: 'add / del / set；在草稿上执行' },
    ];
    zones.forEach((z, i) => {
      const k = S.seg(t, z.a, z.b);
      if (k <= 0) return;
      const top = 194 + 42 + 12 + z.lines[0] * 28 - 24;
      const hgt = (z.lines[z.lines.length - 1] - z.lines[0] + 1) * 28 + 2;
      g.save(); g.globalAlpha = k;
      S.fillRR(g, 90, top, 1108, hgt, 8, S.rgba(z.color, 0.07), S.rgba(z.color, 0.35), 1.2);
      g.restore();
      S.panel(g, 1230, 206 + i * 186, 600, 168, { accent: z.color, alpha: k, fill: 'rgba(13,18,27,0.93)' });
      S.txt(g, z.title, 1256, 258 + i * 186, { size: 26, color: z.color, weight: 800, alpha: k });
      S.txt(g, z.desc, 1256, 296 + i * 186, { size: 19, color: C.ink2, weight: 500, alpha: k, maxW: 548 });
    });
    // RANDOM 锁
    const rk = S.seg(t, 2.2, 2.9);
    S.chip(g, 1230, 776, 'RANDOM(lo, hi) 只允许出现在 WHERE', C.gold, { size: 18, h: 40, padX: 16, alpha: rk });
    S.txt(g, '按 WHERE 顺序抽取；失败不消耗随机 · 提交才写入动作日志', 1230, 848, { size: 17, color: C.dim, weight: 500, alpha: rk });
  },

  // ------------------------------------------------------------ 3.11 不可用与失败目标
  opUnavailable(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '前提不成立：不可用，并指出卡在哪一条', 'UNAVAILABLE — NOT AN EXCEPTION');
    const reqs = [
      ['CanUseSkill(battle, actor, target, skill)', false, 'Slime mp = 0 < Fireball mp_cost = 10'],
      ['BattleState(battle, turn, _, _, _)', true, ''],
      ['PlayerCharacter(battle, actor, _, _, actor_mp)', true, ''],
      ['PlayerCharacter(battle, target, _, target_hp, _)', true, ''],
      ['Skill(skill, _, mp_cost, _, _)', true, ''],
      ['Damage(actor, target, skill, damage)', true, ''],
      ['NextTurn(battle, actor, next_actor, next_side)', true, ''],
    ];
    S.panel(g, 96, 206, 940, 640, { title: 'UseSkill · REQUIRES（按书写顺序检查）', tag: 'dry-run use_skill(1, 2, 1, 1)', accent: C.blue, fill: 'rgba(12,17,26,0.94)' });
    reqs.forEach((r, i) => {
      const k = S.seg(t, 0.4 + i * 0.28, 0.9 + i * 0.28);
      const y = 300 + i * 70;
      const bad = !r[1] && k > 0.8;
      if (bad) {
        S.fillRR(g, 118, y - 40, 896, 60, 8, S.rgba(C.red, 0.12), S.rgba(C.red, 0.5), 1.4);
      }
      if (k > 0.3) {
        if (r[1]) { S.check(g, 146, y - 8, 18, C.green, k); }
        else { S.cross(g, 146, y - 8, 18, bad ? C.red : C.dim, k); }
      }
      S.txt(g, r[0], 176, y, { size: 21 - (bad ? 0 : 0), color: bad ? C.red : (r[1] ? C.ink2 : C.faint), weight: bad ? 700 : 500, font: FONT.mono, alpha: k });
      if (bad) S.txt(g, '← 第一条不满足的目标', 118 + 890, y + 34, { size: 17, color: C.red, weight: 700, align: 'right', alpha: k });
    });
    // 右侧输出
    S.termBox(g, 1084, 206, 740, 360, [
      { t: '› dry-run use_skill(1, 2, 1, 1)', c: 'cmd' },
      { t: 'available: false', c: 'err' },
      { t: 'failedStage: "requires"', c: 'dim' },
      { t: 'failedGoal: CanUseSkill(battle, actor, target, skill)', c: 'err' },
      { t: 'revision: 0  (未变化)', c: 'ok' },
    ], { title: '解释器返回', accent: C.red, size: 19, lineH: 40, visible: 5, typed: 150 * S.seg(t, 1.8, 3.4) });
    S.panel(g, 1084, 592, 740, 254, { accent: C.teal, fill: 'rgba(12,17,26,0.93)', title: '为什么是 CanUseSkill 失败？', titleSize: 20 });
    S.txt(g, 'Slime 的 mp = 0，而 Fireball 的 mp_cost = 10', 1110, 690, { size: 21, color: C.ink, weight: 600, alpha: S.seg(t, 2.6, 3.2) });
    S.txt(g, 'actor_mp >= mp_cost  不成立  →  整个规则没有绑定', 1110, 730, { size: 19, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 2.8, 3.4) });
    S.txt(g, 'dry-run 不求值 WHERE、不抽随机、不改世界', 1110, 786, { size: 19, color: C.teal, weight: 600, alpha: S.seg(t, 3.0, 3.6) });
    S.callout(g, '不可用不是异常，是业务结果：revision 不变，世界零变化', 96, 900, { size: 22, color: C.gold, alpha: S.seg(t, 3.2, 4.0) });
  },

  // ------------------------------------------------------------ 3.12 COMMAND 映射
  commandMap(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, 'COMMAND：对外的名字，没有执行体', 'NAME MAPPING — ONE PARAMETER FOR ONE PARAMETER');
    const lx = 96, rx = 1150, w = 720, y0 = 232, bh = 250;
    const kL = S.seg(t, 0.2, 1.0), kR = S.seg(t, 0.9, 1.7);
    S.codeBox(g, lx, y0, w, bh, ['COMMAND use_skill(', '    battle: Int, actor: Int,', '    target: Int, skill: Int)', '  -> UseSkill(battle, actor, target, skill)'], { title: '玩家 / 客户端看到的', tag: 'COMMAND', accent: C.teal, size: 22, lineH: 42, alpha: kL, noLine: true });
    S.codeBox(g, rx, y0, w, bh, ['OPERATION UseSkill(', '    battle: Int, actor: Int,', '    target: Int, skill: Int) {', '    REQUIRES { ... }   EFFECTS { ... }', '}'], { title: '系统里真正定义的事务', tag: 'OPERATION', accent: C.gold, size: 22, lineH: 42, alpha: kR, noLine: true });

    const params = [['battle', C.blue], ['actor', C.violet], ['target', C.pink], ['skill', C.teal]];
    const gapL = lx + w, gapR = rx;
    params.forEach((p, i) => {
      const k = S.seg(t, 1.6 + i * 0.3, 2.3 + i * 0.3);
      const y = 320 + i * 52;
      S.arrow(g, gapL + 14, y, gapR - 14, y, { color: p[1], lw: 1.8, progress: k, alpha: 0.85 });
      S.flowDot(g, gapL + 14, y, gapR - 14, y, t, { color: p[1], speed: 0.45, offset: i * 0.25, alpha: k * 0.9 });
      S.chip(g, (gapL + gapR) / 2, y - 17, p[0], p[1], { size: 18, h: 34, padX: 12, align: 'center', alpha: k, mono: true, fill: 'rgba(10,14,21,0.95)' });
    });
    // 说明
    S.panel(g, 96, 540, 1728, 150, { accent: C.line2, fill: 'rgba(12,17,26,0.9)' });
    ['没有执行体', '参数一一映射', '一个操作可以有多个命令名'].forEach((s, i) => {
      const k = S.seg(t, 2.6 + i * 0.3, 3.2 + i * 0.3);
      S.check(g, 146 + i * 560, 616, 18, C.green, k);
      S.txt(g, s, 176 + i * 560, 624, { size: 25, color: C.ink, weight: 600, alpha: k });
    });
    S.txt(g, '缺参数 → E_ARG_MISSING    类型不符 → E_ARG_TYPE    未知命令 → E_COMMAND_UNKNOWN', 132, 764, { size: 20, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 3.2, 4.0) });
    S.codeBox(g, 96, 792, 1728, 76, ['COMMAND buy(player: Int, item: Int, quantity: Int) -> BuyItem(player, item, quantity)'], { accent: C.teal, size: 20, lineH: 30, noLine: true, padTop: 18, alpha: S.seg(t, 3.0, 3.8) });
    S.callout(g, '操作名说「做什么」，命令名说「玩家怎么说」', 96, 930, { size: 25, color: C.gold, alpha: S.seg(t, 3.6, 4.4) });
  },

  // ------------------------------------------------------------ 3.13 蓝图拼合
  fullBlueprint(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '合起来：一条技能释放的完整规则', 'FOUR DECLARATIONS — ZERO IMPERATIVE CODE');
    const q = [
      ['谁能用', 'CanUseSkill', '前提：行动权、阵营、存活、法力', C.blue, 0.3],
      ['打多少', 'Damage × 2', '两条子句取并集，保底 1 点', C.violet, 0.8],
      ['什么不允许', 'HpNonNegative', '生命值不得为负，否则回滚', C.red, 1.3],
      ['怎么改', 'UseSkill · EFFECTS', '扣法力、扣血、交接行动权', C.gold, 1.8],
    ];
    q.forEach((c, i) => {
      const k = S.seg(t, c[4], c[4] + 0.7);
      const col = i % 2, row = Math.floor(i / 2);
      const x = 96 + col * 610, y = 200 + row * 240;
      S.panel(g, x, y, 580, 214, { accent: c[3], alpha: k, fill: 'rgba(13,18,27,0.94)', glow: 18 * k });
      S.chip(g, x + 22, y + 22, c[0], c[3], { size: 19, h: 34, padX: 14, alpha: k });
      S.txt(g, c[1], x + 24, y + 116, { size: 32, color: c[3], weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, c[2], x + 24, y + 162, { size: 20, color: C.ink2, weight: 500, alpha: k, maxW: 530 });
    });
    // 中央连接
    const kc = S.seg(t, 2.4, 3.2);
    S.node(g, 1320, 330, 480, 180, 'UseSkill', '一条完整规则 = 4 类声明', C.gold, { alpha: kc, glow: 26, titleSize: 44, subSize: 19 });
    [[620, 380, 1310, 400], [620, 620, 1310, 510], [1220, 350, 1310, 390], [1220, 610, 1310, 470]].forEach((a, i) => {
      S.arrow(g, a[0] + 8, a[1], a[2], a[3], { color: C.gold, alpha: kc * 0.8, lw: 1.8, curve: 30, dash: [6, 7], phase: -t * 30 });
    });
    // 右下：没有过程式代码
    const kn = S.seg(t, 3.2, 4.0);
    S.panel(g, 1320, 540, 480, 190, { accent: C.green, alpha: kn, fill: 'rgba(11,19,15,0.92)' });
    S.txt(g, '0', 1352, 646, { size: 78, color: C.green, weight: 800, font: FONT.mono, alpha: kn });
    S.txt(g, '行过程式代码', 1444, 610, { size: 26, color: C.green, weight: 700, alpha: kn });
    S.txt(g, '没有 if / else，没有循环，没有副作用', 1444, 652, { size: 18, color: C.ink2, weight: 500, alpha: kn, maxW: 330 });
    S.callout(g, '这就是一门规则语言里的「一个功能」', 96, 900, { size: 26, color: C.gold, alpha: S.seg(t, 3.6, 4.3) });
  },
};
