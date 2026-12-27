'use strict';
const S = require('../kit');
const { C, FONT, W, H } = S;

module.exports = {
  // ------------------------------------------------------------ 1.1 RPG 系统地图
  rpgMap(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '一个熟悉的场景：回合制 RPG', 'EVERY RULE LIVES INSIDE THE CODE');
    const cx = 960, cy = 548;
    const items = [
      ['角色属性', 'HP · MP · ATK · DEF', C.blue],
      ['技能', '消耗 · 威力 · 类型', C.violet],
      ['装备', '武器 · 防具 · 数值', C.teal],
      ['战斗', '回合 · 伤害 · 行动权', C.gold],
      ['升级', '经验 · 等级 · 成长', C.green],
      ['商店', '价格 · 库存 · 交易', C.orange],
      ['存档', '快照 · 版本 · 重放', C.pink],
    ];
    const R = 7, rx = 690, ry = 318;
    // 连接弧线
    items.forEach((it, i) => {
      const a = (-90 + i * (360 / R)) * Math.PI / 180;
      const nx = cx + Math.cos(a) * rx, ny = cy + Math.sin(a) * ry * 0.92;
      const k = S.seg(t, 0.35 + i * 0.16, 1.0 + i * 0.16);
      if (k <= 0) return;
      const ex = nx - Math.cos(a) * 105, ey = ny - Math.sin(a) * 46;
      S.arrow(g, cx + Math.cos(a) * 128, cy + Math.sin(a) * 58, ex, ey, { color: it[2], alpha: 0.55 * k, lw: 1.6, progress: k, head: false, dash: [5, 7], phase: -t * 26 });
      S.flowDot(g, cx + Math.cos(a) * 128, cy + Math.sin(a) * 58, ex, ey, t, { color: it[2], speed: 0.35, offset: i * 0.17, alpha: k, r: 3.5 });
    });
    // 中心
    const ck = S.seg(t, 0, 0.7);
    S.node(g, cx - 150, cy - 62, 300, 124, 'RPG 规则系统', '同一个世界，七套互相牵连的规则', C.gold, { alpha: ck, glow: 30, titleSize: 28, subSize: 15, r: 16 });
    // 卫星
    items.forEach((it, i) => {
      const a = (-90 + i * (360 / R)) * Math.PI / 180;
      const nx = cx + Math.cos(a) * rx, ny = cy + Math.sin(a) * ry * 0.92;
      const k = S.seg(t, 0.5 + i * 0.16, 1.15 + i * 0.16);
      S.node(g, nx - 105, ny - 46, 210, 92, it[0], it[1], it[2], { alpha: k, titleSize: 23, subSize: 13, r: 12 });
    });
    // 底部注
    const na = S.seg(t, 2.6, 3.6);
    S.callout(g, '技能、装备、战斗、升级、商店、存档 —— 没有一个是孤立的', 110, 892, { size: 24, color: C.gold, alpha: na });
  },

  // ------------------------------------------------------------ 1.2 传统命令式流程
  legacyFlow(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '传统做法：把规则写成程序', 'IMPERATIVE — YOU DESCRIBE HOW', { color: C.red });
    const steps = [
      ['① 轮到谁了？', 'mode = "ACTION" · actor = active_actor'],
      ['② 目标还活着吗？', 'hp > 0 · 站在对面阵营'],
      ['③ 法力够不够？', 'mp >= skill.mp_cost'],
      ['④ 伤害怎么算？', 'atk + power - def，最低 1'],
      ['⑤ 血怎么扣？', 'hp -= dmg；还要记得查 hp < 0'],
      ['⑥ 下一个行动者是谁？', 'nextActor(...) · 跳过阵亡者'],
    ];
    const code = [
      'function useSkill(battle, actor, target, skill) {',
      '  const st = battleState[battle];',
      '  if (st.mode !== "ACTION") return NO;',
      '  if (st.activeActor !== actor) return NO;',
      '  const caster = party[battle][actor];',
      '  const foe = party[battle][target];',
      '  if (caster.hp <= 0 || foe.hp <= 0) return NO;',
      '  if (caster.mp < skill.mp_cost) return NO;',
      '  const dmg = Math.max(1, caster.atk + skill.power - foe.def);',
      '  caster.mp -= skill.mp_cost;',
      '  foe.hp -= dmg;',
      '  if (foe.hp < 0) throw new Error("HP < 0");',
      '  st.turn += 1;',
      '  st.activeActor = nextActor(battle, actor);',
      '  st.activeSide = sideOf(battle, st.activeActor);',
      '  return { dmg, hp: foe.hp };',
      '}',
    ];
    const stepLines = [[2, 3], [6], [7], [8], [9, 10, 11], [12, 13, 14]];
    const stepAt = (i) => 0.7 + i * 1.55;

    // 左侧步骤
    steps.forEach((s, i) => {
      const k = S.seg(t, stepAt(i), stepAt(i) + 0.5);
      const y = 214 + i * 110;
      const active = t >= stepAt(i) && t < stepAt(i + 1);
      S.panel(g, 96, y, 600, 88, { accent: active ? C.gold : C.line2, alpha: k * (active ? 1 : 0.62), fill: active ? 'rgba(30,24,14,0.92)' : 'rgba(14,19,28,0.9)', borderA: active ? 0.9 : 0.5, r: 10 });
      S.txt(g, s[0], 122, y + 38, { size: 25, color: active ? C.gold2 : C.ink2, weight: 700, alpha: k });
      S.txt(g, s[1], 122, y + 66, { size: 17, color: C.dim, weight: 500, alpha: k, font: FONT.mono });
      if (active) S.flowDot(g, 96, y + 44, 696, y + 44, t, { color: C.gold, speed: 0.9 });
    });

    // 右侧代码
    let activeStep = -1;
    for (let i = 0; i < steps.length; i++) if (t >= stepAt(i)) activeStep = i;
    const hl = activeStep >= 0 ? stepLines[activeStep] : [];
    const activeLine = activeStep >= 0 ? stepLines[activeStep][0] : -1;
    S.codeBox(g, 736, 190, 1100, 700, code, {
      title: 'battle.js — 命令式实现（示意）', tag: 'JavaScript', accent: C.red, size: 21, lineH: 36,
      highlight: hl, hlColor: C.gold, activeLine, hlAlpha: 0.9,
      mark: [{ line: 11, from: 2, to: 20, color: C.red, alpha: 0.35 }],
    });
    const matched = steps.filter((_, i) => t >= stepAt(i)).length;
    S.txt(g, '已耦合的检查点', 760, 926, { size: 18, color: C.dim, weight: 500 });
    S.txt(g, `${matched} / 6`, 960, 928, { size: 28, color: C.red, weight: 800, font: FONT.mono });
    S.txt(g, '这些规则只存在于这段程序里，换一个游戏就要重写。', 1130, 926, { size: 20, color: C.ink2, weight: 500 });
  },

  // ------------------------------------------------------------ 1.3 规则与实现漂移
  docDrift(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '规则与代码长在一起：改一处，翻全身', 'DRIFT BETWEEN SPEC AND CODE', { color: C.red });
    const drift = S.seg(t, 2.4, 4.6);

    // 左：设计文档
    const L = S.panel(g, 96, 206, 760, 660, { title: '规则说明 · 设计文档', tag: 'DESIGN DOC', accent: C.teal });
    S.txt(g, '火球术 Fireball', 128, 300, { size: 30, color: C.ink, weight: 800 });
    const lines = [
      ['法力消耗', '10'],
      ['伤害公式', '攻击 + 25 − 防御'],
      ['最低伤害', '1'],
      ['命中后', '扣除法力与生命'],
      ['然后', '行动权交给下一个存活角色'],
    ];
    lines.forEach((l, i) => {
      const y = 372 + i * 78;
      S.fillRR(g, 120, y - 36, 712, 62, 8, 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.06)', 1);
      S.txt(g, l[0], 140, y + 2, { size: 22, color: C.dim, weight: 500 });
      S.txt(g, l[1], 360, y + 2, { size: 24, color: C.ink, weight: 600, font: FONT.mono });
    });
    S.txt(g, '策划的心里话：火球就是“烧一下，很疼”。', 128, 826, { size: 20, color: C.faint, weight: 500 });

    // 右：实现代码（多文件）
    const files = [
      ['skill.js', ['power: 25', 'mp_cost: 10'], false],
      ['battle.js', ['raw = atk + power - def', 'if (raw <= 0) raw = 1', 'hp -= dmg'], false],
      ['ui.js', ['tip = "攻击 + 24 − 防御"', 'label = "火球术 · 10 MP"'], true],
      ['turn.js', ['next = nextActor(battle, actor)'], false],
    ];
    files.forEach((f, i) => {
      const y = 206 + i * 168;
      const bad = f[2] && drift > 0.5;
      const pn = S.panel(g, 960, y, 880, 150, { accent: bad ? C.red : C.blue, fill: 'rgba(11,15,23,0.94)' });
      S.txt(g, f[0], 986, y + 34, { size: 21, color: bad ? C.red : C.blue, weight: 700, font: FONT.mono });
      f[1].forEach((ln, j) => {
        S.txt(g, ln, 1004, y + 70 + j * 32, { size: 20, color: bad ? S.rgba(C.red, 0.95) : C.ink2, weight: 500, font: FONT.mono });
      });
      if (bad) {
        S.txt(g, '与文档不一致', 1806, y + 34, { size: 17, color: C.red, weight: 700, align: 'right', alpha: drift });
        S.cross(g, 1790, y + 112, 20, C.red, drift);
      }
    });

    // 中间：涟漪与断裂
    const cx = 896;
    S.txt(g, '改动', cx, 220, { size: 18, color: C.gold, weight: 700, align: 'center', alpha: 0.9 });
    for (let i = 0; i < 4; i++) {
      const ph = ((t * 0.8 + i * 0.25) % 1);
      g.save(); g.globalAlpha = (1 - ph) * 0.5; g.strokeStyle = C.gold; g.lineWidth = 1.5;
      g.beginPath(); g.arc(cx, 420, 16 + ph * 110, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    S.arrow(g, cx, 470, cx, 640, { color: C.gold, lw: 2, dash: [6, 6], phase: t * 30, alpha: 0.7 });
    S.arrow(g, cx, 640, cx, 470, { color: C.red, lw: 2, dash: [6, 6], phase: -t * 30, alpha: 0.5 * drift });

    // 底部结论
    S.callout(g, drift > 0.5 ? '一次公式改动 → 四个文件 + 一份文档，漂移从此开始' : '一处规则说明，散落在四份实现里', 96, 920, { size: 24, color: drift > 0.5 ? C.red : C.gold });
  },

  // ------------------------------------------------------------ 1.4 复用：被复制的逻辑
  reuseCopy(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '更难的是复用：规则从未被单独拿出来', 'COPY · FORK · REWRITE', { color: C.red });
    const games = [
      ['GAME A', '回合制 RPG · 2024', ['战斗', '背包', '存档', '数值'], C.blue],
      ['GAME B', '回合制 RPG 2 · 2026', ['战斗', '背包', '存档', '数值'], C.violet],
      ['GAME C', '战棋 · 新项目', ['战斗', '背包', '存档', '数值'], C.teal],
    ];
    games.forEach((gm, i) => {
      const y = 208 + i * 200;
      const k = S.seg(t, 0.3 + i * 0.4, 1.1 + i * 0.4);
      const pn = S.panel(g, 96, y, 880, 168, { accent: gm[3], alpha: k, fill: 'rgba(13,18,27,0.93)' });
      S.txt(g, gm[0], 124, y + 42, { size: 26, color: gm[3], weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, gm[1], 250, y + 42, { size: 20, color: C.dim, weight: 500, alpha: k });
      // 模块块
      const mods = [['战斗', 'useSkill / damage / turn'], ['背包', 'inventory / equip'], ['存档', 'save / load'], ['数值', 'atk / def / hp']];
      mods.forEach((m, j) => {
        const x = 120 + j * 208;
        S.fillRR(g, x, y + 62, 196, 88, 8, S.rgba(C.red, 0.08), S.rgba(C.red, 0.4), 1.2);
        S.txt(g, m[0], x + 14, y + 92, { size: 22, color: C.ink, weight: 700, alpha: k });
        S.txt(g, m[1], x + 14, y + 122, { size: 14, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        // 复制记号
        if (i > 0) {
          const tag = i === 1 ? 'v1.1' : 'v1.2';
          S.txt(g, tag, x + 182, y + 84, { size: 13, color: C.red, weight: 700, font: FONT.mono, align: 'right', alpha: k * 0.9 });
        }
      });
      // 左侧「每张卡各自实现」标
      S.txt(g, i === 0 ? '原始实现' : '复制 + 改几行', 950, y + 90, { size: 17, color: i === 0 ? C.faint : C.red, weight: 600, font: FONT.mono, alpha: k });
    });

    // 右侧统计
    const k = S.seg(t, 2.2, 3.2);
    S.panel(g, 1090, 208, 736, 560, { accent: C.gold, alpha: k, fill: 'rgba(13,18,27,0.9)' });
    S.txt(g, '三款游戏里的「战斗」逻辑', 1126, 262, { size: 24, color: C.ink, weight: 700, alpha: k });
    ['useSkill() — 复制自 A', 'damage() — 公式改了 2 行', 'turn() — 顺序重写', 'save/load — 再写一遍'].forEach((s, i) => {
      const kk = S.seg(t, 2.5 + i * 0.25, 3.1 + i * 0.25);
      S.txt(g, '✕', 1128, 322 + i * 52, { size: 22, color: C.red, weight: 800, alpha: kk });
      S.txt(g, s, 1166, 322 + i * 52, { size: 23, color: C.ink2, weight: 500, font: FONT.mono, alpha: kk });
    });
    S.stat(g, 1128, 626, '3', '份互相分叉的规则实现', C.red, { alpha: k });
    S.stat(g, 1420, 626, '0', '份可以共享的规则定义', C.gold, { alpha: k });
    S.callout(g, '下一款游戏还是回合制，却要从头再写一遍', 1120, 722, { size: 21, color: C.gold, alpha: k });
  },

  // ------------------------------------------------------------ 1.5 规则是一种知识
  knowledge(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '规则是一种知识，但被关在错误的媒介里', 'KNOWLEDGE TRAPPED IN CODE', { color: C.gold });
    const closed = S.seg(t, 1.6, 3.2);
    // 文档卡
    S.panel(g, 380, 190, 820, 610, { title: '设计文档 · 规则知识', tag: 'WHAT THE DESIGNER MEANS', accent: C.teal, fill: 'rgba(12,18,26,0.95)' });
    const doc = [
      ['暴击', '攻击 × 1.5，概率 20%'],
      ['火球', '消耗 10 法力，伤害 = 攻击 + 25 − 防御'],
      ['死亡', '生命不能低于 0，否则本次行动作废'],
      ['行动顺序', '按速度排序，跳过已阵亡者'],
      ['存档', '保存所有会变化的状态'],
    ];
    doc.forEach((d, i) => {
      const y = 292 + i * 92;
      S.txt(g, String(i + 1).padStart(2, '0'), 412, y, { size: 17, color: C.faint, weight: 700, font: FONT.mono });
      S.txt(g, d[0], 452, y, { size: 25, color: C.gold2, weight: 700 });
      S.txt(g, d[1], 640, y, { size: 22, color: C.ink2, weight: 500, alpha: 1 - closed * 0.75 });
      S.line(g, 404, y + 22, 1172, y + 22, 'rgba(255,255,255,0.05)', 1);
    });
    // 玻璃框：代码
    g.save();
    g.globalAlpha = 0.3 + closed * 0.7;
    g.setLineDash([10, 8]);
    S.fillRR(g, 336, 156, 908, 690, 18, S.rgba('#080c12', 0.2 + closed * 0.86), S.rgba(C.red, 0.35 + closed * 0.5), 2);
    g.restore();
    S.txt(g, '程序代码 · 唯一真正执行的东西', 360, 186, { size: 19, color: C.red, weight: 700, font: FONT.mono, alpha: 0.75 + closed * 0.25 });
    // 代码碎片环绕
    const frags = ['if (foe.hp < 0) throw ...', 'raw = Math.max(1, a + p - d)', 'crit = Math.random() < 0.2', 'nextActor(battle, actor)', 'save(game) /* 哪些字段？ */'];
    frags.forEach((s, i) => {
      const y = 268 + i * 88;
      S.txt(g, s, 340, y, { size: 19, color: S.rgba(C.red, 0.7), weight: 500, font: FONT.mono, alpha: closed });
    });
    // 两侧
    S.arrow(g, 300, 500, 380, 500, { color: C.gold, lw: 2, progress: S.seg(t, 0.8, 1.6) });
    S.txt(g, '人话', 292, 488, { size: 20, color: C.dim, weight: 600, align: 'right' });
    S.arrow(g, 1300, 500, 1380, 500, { color: C.red, lw: 2, progress: S.seg(t, 0.8, 1.6) });
    S.txt(g, '代码', 1392, 488, { size: 20, color: C.red, weight: 600 });
    S.para(g, '同一件事，两种语言；中间没有可检查的桥。', 1392, 528, 430, { size: 22, color: C.ink2, lineH: 36, alpha: closed });
    S.callout(g, '问题不在努力，而在媒介', 340, 900, { size: 26, color: C.gold, alpha: S.seg(t, 2.6, 3.4) });
  },

  // ------------------------------------------------------------ 1.6 核心问题
  question(g, t, dur) {
    S.bg(g, { dim: true });
    const cx = W / 2;
    S.txt(g, 'SO, WHAT IF…', cx, 250, { size: 20, color: C.gold, weight: 700, align: 'center', ls: 8, font: FONT.mono, alpha: S.seg(t, 0.2, 0.9) });
    const l1 = S.seg(t, 0.5, 1.4);
    S.txt(g, '如果游戏规则本身，就是一份', cx, 380, { size: 56, color: C.ink, weight: 800, align: 'center', alpha: l1 });
    S.txt(g, '能被机器读懂、检查、执行的精确描述？', cx, 470, { size: 56, color: C.gold2, weight: 800, align: 'center', alpha: S.seg(t, 1.2, 2.2) });
    S.line(g, cx - 260 * S.seg(t, 1.8, 2.8), 520, cx + 260 * S.seg(t, 1.8, 2.8), 520, S.rgba(C.gold, 0.5), 1.5);
    const kws = [['可读', 'HUMANS READ IT', C.teal], ['可查', 'TOOLS CHECK IT', C.blue], ['可执行', 'MACHINES RUN IT', C.gold]];
    kws.forEach((k, i) => {
      const kk = S.seg(t, 2.6 + i * 0.35, 3.2 + i * 0.35);
      const x = cx - 380 + i * 380;
      S.node(g, x - 150, 600, 300, 120, k[0], k[1], k[2], { alpha: kk, glow: 20, titleSize: 38, subSize: 15 });
      if (i < 2) S.arrow(g, x + 152, 660, x + 228, 660, { color: C.gold, lw: 2, alpha: kk, dash: [6, 6], phase: t * 40 });
    });
    S.txt(g, '于是我们开始设计一门语言。', cx, 830, { size: 30, color: C.ink2, weight: 600, align: 'center', alpha: S.seg(t, 3.6, 4.4) });
  },
};
