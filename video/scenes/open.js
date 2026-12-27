'use strict';
const S = require('../kit');
const { C, FONT, W, H } = S;

function gradientText(g, text, x, y, font, gradTop, gradBot, spacing = 0, align = 'center') {
  g.save();
  g.font = font;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  if (spacing) g.letterSpacing = spacing + 'px';
  const lg = g.createLinearGradient(0, y - 130, 0, y + 20);
  lg.addColorStop(0, gradTop); lg.addColorStop(0.55, '#e3b56b'); lg.addColorStop(1, gradBot);
  g.fillStyle = lg;
  g.shadowColor = 'rgba(217,168,90,0.35)'; g.shadowBlur = 40;
  g.fillText(text, x, y);
  g.restore();
}

module.exports = {
  title(g, t, dur, p, x) {
    const stage = p.stage || 1;
    S.bg(g);

    // 背景：两侧渐远的代码行（极淡）
    const ghost = [
      'TABLE Character { id Int PRIMARY KEY  name String  atk Int  def Int }',
      'RULE CanUseSkill(battle, actor, target, skill) { ... }',
      'RULE Damage(actor, target, skill, dmg) { raw = atk + power - def  dmg = raw }',
      'CONSTRAINT HpNonNegative { PlayerCharacter(_, _, _, hp, _), hp < 0 }',
      'OPERATION UseSkill(battle: Int, actor: Int, target: Int, skill: Int) { ... }',
      'COMMAND use_skill(battle: Int, actor: Int, target: Int, skill: Int) -> UseSkill(...)',
      'SAVE TABLE BattleState { battle_id Int PRIMARY KEY  turn Int  mode String }',
      'SELECT actor, target, skill, dmg FROM Damage ORDER BY actor ASC',
    ];
    g.save();
    g.font = `500 19px ${FONT.mono}`;
    g.fillStyle = 'rgba(120,150,190,0.10)';
    for (let i = 0; i < ghost.length; i++) {
      const drift = (t * 14 + i * 37) % (W + 600) - 300;
      g.fillText(ghost[i], ((i % 2 === 0 ? drift : W - drift - 900) + W) % (W + 200) - 100, 250 + i * 88);
    }
    g.restore();

    // 中央竖线 + 角标
    const appear = S.seg(t, 0.1, 0.9);
    g.save();
    g.globalAlpha = 0.5 * appear;
    g.strokeStyle = S.rgba(C.gold, 0.3); g.lineWidth = 1;
    [[110, 130, 1, 1], [W - 110, 130, -1, 1], [110, H - 160, 1, -1], [W - 110, H - 160, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      g.beginPath(); g.moveTo(cx + 34 * sx, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + 34 * sy); g.stroke();
    });
    g.restore();

    // 顶部小标
    const ka = S.seg(t, 0.3, 1.0);
    S.txt(g, 'DRPG  ·  TECHNICAL DOCUMENTARY  ·  2026', W / 2, 214, { size: 19, color: C.gold, weight: 600, align: 'center', ls: 6, font: FONT.mono, alpha: ka });
    S.line(g, W / 2 - 150 * ka, 238, W / 2 + 150 * ka, 238, S.rgba(C.gold, 0.4), 1);

    // 主标题 CHALK
    const wmIn = S.seg(t, 0.5, 1.5);
    if (wmIn > 0) {
      g.save();
      g.globalAlpha = wmIn;
      const sc = 1 + (1 - wmIn) * 0.08;
      g.translate(W / 2, 470);
      g.scale(sc, sc);
      gradientText(g, 'CHALK', 0, 20, `800 198px ${FONT.mono}`, '#fbf0d6', '#b8862f', 26, 'center');
      g.restore();
    }

    // 副标题
    const sub = S.seg(t, 1.4, 2.4);
    S.txt(g, '重新思考游戏开发', W / 2, 610, { size: 46, color: C.ink, weight: 800, align: 'center', alpha: sub });
    S.txt(g, '一种面向游戏规则的声明式语言', W / 2, 668, { size: 34, color: C.gold2, weight: 600, align: 'center', alpha: sub, ls: 3 });
    S.txt(g, 'From Game Rules to Executable Systems — Designing a DSL for Games', W / 2, 716, { size: 21, color: C.dim, weight: 500, align: 'center', alpha: S.seg(t, 1.9, 2.8), font: FONT.mono, ls: 1 });

    // 四个交付物
    if (stage >= 2) {
      const items = [['CHALK 语言', C.gold], ['解释器与运行时', C.blue], ['Workbench 工作台', C.teal], ['MCP · AI 接口', C.violet]];
      const total = items.length * 236 - 16;
      const base = W / 2 - total / 2;
      S.line(g, W / 2 - total / 2 - 30, 804, W / 2 + total / 2 + 30, 804, 'rgba(255,255,255,0.08)', 1);
      items.forEach(([s, c], i) => {
        const k = S.seg(t, 0.5 + i * 0.25, 1.2 + i * 0.25);
        const cx = base + i * 236 + 110;
        S.chip(g, cx, 778 + (1 - k) * 10, s, c, { size: 22, align: 'center', alpha: k, padX: 22, h: 50 });
      });
    }

    // 三段骨架
    if (stage >= 3) {
      const k = S.seg(t, 0.4, 1.6);
      const boxes = [['DSL', '规则声明', C.gold], ['INTERPRETER', '装载 · 求值 · 事务', C.blue], ['GAME RUNTIME', '游戏系统', C.teal]];
      const bw = 300, bh = 86, gap = 120;
      const x0 = W / 2 - (bw * 3 + gap * 2) / 2;
      boxes.forEach(([a, b, c], i) => {
        const bx = x0 + i * (bw + gap);
        const kk = S.seg(t, 0.4 + i * 0.28, 1.1 + i * 0.28);
        S.node(g, bx, 782, bw, bh, a, b, c, { alpha: kk, mono: true, titleSize: 22, subSize: 15, glow: i === 1 ? 18 : 0 });
        if (i < 2) {
          S.arrow(g, bx + bw + 12, 782 + bh / 2, bx + bw + gap - 12, 782 + bh / 2, { color: C.gold, alpha: kk, dash: [7, 6], phase: t * 30, progress: kk });
        }
      });
    }
  },
};
