'use strict';
/**
 * 第 07 章 · 它意味着什么
 */
const S = require('../kit');
const { C, FONT, W, H } = S;

function bullets(g, x, y, items, o = {}) {
  const size = o.size || 19;
  const lh = o.lh || 30;
  let yy = y;
  items.forEach((it, i) => {
    const k = S.seg(o.t == null ? 1 : o.t, (o.t0 || 0) + i * 0.14, (o.t0 || 0) + 0.5 + i * 0.14);
    S.dot(g, x + 6, yy - 7, 3.4, o.dot || C.gold, 0.9 * k);
    yy += S.para(g, it, x + 22, yy, o.maxW || 420, { size, color: o.color || C.ink2, weight: 500, lineH: lh, alpha: k });
    yy += (o.gap == null ? 9 : o.gap);
  });
  return yy;
}

module.exports = {
  // ============================================================ 7.1 分开的两件事
  separate(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '把两件事分开：规则成为规范，内容成为数据', 'SEPARATION — 规则不动，内容常换');

    const axis = 880;
    const lk = S.seg(t, 0.2, 0.7);
    S.line(g, axis, 220, axis, 880, S.rgba(C.gold, 0.55 * lk), 2);
    S.chip(g, axis, 208, '规则 / 内容 边界', C.gold, { size: 15, h: 30, padX: 12, align: 'center', alpha: lk, filled: true, fillA: 0.92 });

    // 左：规则
    S.panel(g, 96, 250, 728, 610, { title: '规则（系统定义）', tag: 'system.chalk', accent: C.gold, fill: 'rgba(15,14,11,0.95)', alpha: lk });
    S.txt(g, '一份可检查的规范', 128, 352, { size: 30, color: C.gold2, weight: 800, alpha: S.seg(t, 0.4, 0.9) });
    const code = [
      'TABLE Character { id Int PRIMARY KEY ... }',
      'SAVE TABLE PlayerCharacter { ... hp Int ... }',
      'RULE CanUseSkill(battle, actor, target, skill) { ... }',
      'RULE Damage(actor, target, skill, dmg) { ... }',
      'CONSTRAINT HpNonNegative { ... hp < 0 }',
      'OPERATION UseSkill(...) { REQUIRES ... EFFECTS ... }',
      'COMMAND use_skill(...) -> UseSkill(...)',
    ];
    S.codeBox(g, 120, 380, 680, 300, code, { accent: C.gold, size: 15, lineH: 33, alpha: 0.96, noLine: true, padX: 16, fill: 'rgba(8,10,14,0.8)' });
    S.txt(g, '纹丝不动', 128, 764, { size: 34, color: C.green, weight: 800, alpha: S.seg(t, 1.4, 2.0) });
    S.txt(g, '规则只写“怎么算、什么不允许”，不写任何具体角色', 128, 806, { size: 17, color: C.dim, weight: 500, alpha: S.seg(t, 1.6, 2.2), maxW: 660 });

    // 右：内容
    const rk = S.seg(t, 0.6, 1.1);
    S.panel(g, 936, 250, 888, 610, { title: '内容（数据）', tag: 'content.chalkc', accent: C.teal, fill: 'rgba(10,15,17,0.95)', alpha: rk });
    S.txt(g, '可以随时替换的数据', 968, 352, { size: 30, color: C.teal, weight: 800, alpha: S.seg(t, 0.8, 1.3) });

    const packs = [
      ['content.chalkc', 'Slime hp 40 · Hero atk 20', C.teal],
      ['content-mp.chalkc', 'Slime hp 50（验证扣蓝）', C.cyan],
      ['content-finish.chalkc', 'Slime hp 33（刚好被击杀）', C.orange],
      ['另一套角色 / 地图 / 道具', '只要列和类型对得上', C.blue],
    ];
    const cyc = Math.min(packs.length - 1, Math.floor(Math.max(0, t - 1.1) / 2.0));
    packs.forEach((p, i) => {
      const y = 400 + i * 98;
      const active = i === cyc;
      const k = S.seg(t, 1.0 + i * 2.0, 1.5 + i * 2.0);
      if (k <= 0.01) return;
      S.panel(g, 972, y, 816, 78, {
        accent: p[2], fill: active ? S.rgba(p[2], 0.1) : 'rgba(10,14,20,0.9)', alpha: k * (active ? 1 : 0.62),
        borderA: active ? 0.9 : 0.25, glow: active ? 14 : 0, r: 10,
      });
      S.txt(g, p[0], 996, y + 34, { size: 20, color: active ? C.ink : C.dim, weight: 700, font: FONT.mono, alpha: k });
      S.txt(g, p[1], 996, y + 62, { size: 15, color: active ? p[2] : C.faint, weight: 500, alpha: k });
      if (active) S.chip(g, 1766, y + 24, '加载中', p[2], { size: 13, h: 26, padX: 8, align: 'right', alpha: k * 0.95 });
    });
    S.txt(g, '换一份内容包：0 行规则改动', 968, 810, { size: 21, color: C.teal, weight: 700, alpha: S.seg(t, 1.6, 2.2) });

    S.callout(g, '内容总在变，规则需要被信任：分开，才能各自演化', 96, 910, { size: 25, color: C.gold, alpha: S.seg(t, 2.4, 3.0) });
  },

  // ============================================================ 7.2 / 7.3 五步循环与三类使用者
  pillars(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '一份规则，可以被解析、推导、证明、重放', 'PILLARS — 规则 = 可执行规范');

      const cx = 540, cy = 540, R = 246;
      const steps = [
        ['装载', 'loader', C.blue],
        ['推导', 'eval', C.teal],
        ['证明', 'prove', C.violet],
        ['重放', 'replay', C.gold],
        ['检查', 'sema', C.green],
      ];
      const pos = steps.map((s, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, s, i };
      });
      // 先画连接（在节点下方）
      pos.forEach((pt, i) => {
        const nx = pos[(i + 1) % 5];
        const k = S.seg(t, 0.3 + i * 0.12, 0.8 + i * 0.12);
        S.arrow(g, pt.x, pt.y, nx.x, nx.y, { color: pt.s[2], lw: 2, alpha: 0.55 * k, progress: k });
      });
      pos.forEach((pt, i) => {
        const k = S.seg(t, 0.2 + i * 0.1, 0.65 + i * 0.1);
        S.node(g, pt.x - 100, pt.y - 40, 200, 80, pt.s[0], pt.s[1], pt.s[2], { alpha: k, titleSize: 25, subSize: 15, subMono: true, mono: false });
        if (k >= 1) S.flowDot(g, pt.x, pt.y, pos[(i + 1) % 5].x, pos[(i + 1) % 5].y, t, { color: pt.s[2], speed: 0.5, offset: i * 0.2, r: 4 });
      });
      S.chip(g, cx, cy - 22, '规则 = 可执行规范', C.gold, { size: 24, h: 46, padX: 20, align: 'center', alpha: S.seg(t, 0.9, 1.4), glow: 0 });

      S.panel(g, 1080, 230, 744, 600, { title: '每一步做什么', tag: 'ENGINES', accent: C.gold, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 0.8, 1.3) });
      const desc = [
        ['装载 loader', 'system.chalk / content.chalkc / 存档 → 内存模型', C.blue],
        ['检查 sema', '语法、名字、类型、安全、否定分层、模板展开 → 诊断带行列', C.green],
        ['推导 eval', '每次查询、试运行、提交前重推全部规则（最小不动点）', C.teal],
        ['证明 prove', '给一个元组，返回由规则与事实构成的证明树', C.violet],
        ['重放 replay', '存档 + 动作日志 → 影子表逐步重算，逐字节比对', C.gold],
      ];
      desc.forEach((d, i) => {
        const k = S.seg(t, 1.0 + i * 0.2, 1.4 + i * 0.2);
        const y = 306 + i * 100;
        S.dot(g, 1128, y + 2, 5, d[2], k);
        S.txt(g, d[0], 1152, y + 8, { size: 22, color: d[2], weight: 700, alpha: k });
        S.para(g, d[1], 1152, y + 40, 640, { size: 17, color: C.ink2, weight: 500, lineH: 26, alpha: k });
      });
    } else {
      S.sceneTitle(g, '一份系统，被三类使用者与多份内容共用', 'REUSE — 同一份定义，不同的读者');

      // 中心：系统
      const ck = S.seg(t, 0.4, 1.0);
      S.panel(g, 700, 350, 520, 250, { title: 'system.chalk', tag: '一份规则系统', accent: C.gold, fill: 'rgba(17,15,11,0.96)', alpha: ck, glow: 20 });
      const code = ['TABLE / SAVE TABLE × 5', 'RULE × 5（7 条语句）', 'CONSTRAINT × 1', 'OPERATION × 3 · COMMAND × 3'];
      code.forEach((s, i) => {
        S.txt(g, s, 730, 448 + i * 34, { size: 18, color: i === 0 ? C.gold2 : C.ink2, weight: 500, font: FONT.mono, alpha: S.seg(t, 0.6 + i * 0.1, 1.0 + i * 0.1) });
      });

      // 左：三类使用者
      const users = [
        ['人', '读 / 写 / 评审', C.ink],
        ['工具', '检查 / 求值 / 差异', C.teal],
        ['AI', '读定义 / 改规则 / 运行', C.violet],
      ];
      users.forEach((u, i) => {
        const y = 244 + i * 128;
        const k = S.seg(t, 0.2 + i * 0.16, 0.65 + i * 0.16);
        S.node(g, 96, y, 360, 92, u[0], u[1], u[2], { alpha: k, titleSize: 28, subSize: 16 });
        const ak = S.seg(t, 0.8 + i * 0.14, 1.25 + i * 0.14);
        S.arrow(g, 460, y + 46, 694, 475, { color: u[2], lw: 1.8, alpha: 0.6 * ak, progress: ak, curve: 0 });
        if (ak >= 1) S.flowDot(g, 460, y + 46, 694, 475, t, { color: u[2], speed: 0.45, offset: i * 0.27, r: 3.4 });
      });

      // 右：内容包
      const packs = ['battle', 'card', 'mud', 'pokemon'];
      packs.forEach((s, i) => {
        const y = 232 + i * 106;
        const k = S.seg(t, 1.0 + i * 0.16, 1.45 + i * 0.16);
        S.node(g, 1500, y, 324, 78, s, 'content pack', C.blue, { alpha: k, mono: true, titleSize: 22, subSize: 13, subMono: true });
        const ak = S.seg(t, 1.5 + i * 0.14, 1.95 + i * 0.14);
        S.arrow(g, 1500, y + 39, 1226, 490, { color: C.blue, lw: 1.6, alpha: 0.5 * ak, progress: ak, dash: [6, 5] });
        if (ak >= 1) S.flowDot(g, 1500, y + 39, 1226, 490, t, { color: C.blue, speed: 0.4, offset: i * 0.2, r: 3, alpha: 0.9 });
      });
      S.chip(g, 1500, 190, '多份内容包', C.blue, { size: 15, h: 30, padX: 12, alpha: S.seg(t, 1.0, 1.5) });
      S.chip(g, 96, 190, '三类使用者', C.ink, { size: 15, h: 30, padX: 12, alpha: S.seg(t, 0.3, 0.8) });

      S.callout(g, '一份规则系统，可以被人读、被工具检查、被 AI 修改，也可以被另一套完全不同的内容复用', 96, 880, { size: 23, color: C.gold, alpha: S.seg(t, 2.6, 3.2) });
    }
  },

  // ============================================================ 7.4 已知限制
  limits(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '它也有清楚的边界（写进规范，而不是藏在实现里）', 'KNOWN LIMITS — 规范 §21 · LIM-01 … LIM-12');

    const items = [
      ['LIM-01', '查询：无 NULL / 外连接 / 窗口函数 / UNION ALL / AVG / LIKE 等', C.blue],
      ['LIM-02', '上限：结果行 ≤ 100000 · evalLimit 200000 · 嵌套 200，超限 E_EVAL_LIMIT', C.blue],
      ['LIM-03', 'TYPE 只登记名字，没有可实例化的结构值', C.teal],
      ['LIM-04', '模板是结构化替换：体 ≤ 200 · 深度 ≤ 16 · 生成声明 ≤ 2000', C.teal],
      ['LIM-05', '导出模板对全装载图可见，无命名空间隔离；顶层普通声明不跨模块', C.teal],
      ['LIM-06', '无内建 PHASE / 事件 / 时间；随机只有整数 RANDOM(lo, hi)', C.violet],
      ['LIM-07', '本地单写者：并发写 E_HOST_CONCURRENT_WRITE，无多进程写锁与隔离级别', C.gold],
      ['LIM-08', '迁移只有 6 种数据 op，不支持自定义代码迁移', C.gold],
      ['LIM-09', 'MCP：真实第三方客户端未联调（2026-07-28 无状态协议，不实现 initialize）', C.orange],
      ['LIM-10', 'Workbench MVP：仅 127.0.0.1、单用户、无认证，功能以七步旅程为限', C.orange],
      ['LIM-11', '性能基准非 SLA；无索引、无查询优化器', C.red],
      ['LIM-12', '仅本地文件系统工作区与存档目录；无网络传输（MCP 仅 stdio）', C.red],
    ];
    const pk = S.seg(t, 0.2, 0.7);
    S.panel(g, 96, 206, 860, 650, { title: '规范里的「已知限制」', tag: '12 条', accent: C.gold, fill: 'rgba(12,17,26,0.94)', alpha: pk });
    S.panel(g, 980, 206, 844, 650, { title: '逐条对照（LIM-07 … LIM-12）', tag: '§21', accent: C.gold, fill: 'rgba(12,17,26,0.94)', alpha: pk });
    items.forEach((it, i) => {
      const col = i < 6 ? 0 : 1;
      const row = i % 6;
      const x = col === 0 ? 120 : 1004;
      const y = 290 + row * 94;
      const k = S.seg(t, 0.35 + i * 0.12, 0.8 + i * 0.12);
      if (k <= 0.01) return;
      S.chip(g, x, y - 22, it[0], it[2], { size: 15, h: 28, padX: 9, alpha: k, mono: true });
      S.para(g, it[1], x + 108, y, col === 0 ? 640 : 620, { size: 17, color: C.ink2, weight: 500, lineH: 26, alpha: k });
      if (row < 5) S.line(g, x, y + 66, x + (col === 0 ? 812 : 796), y + 66, 'rgba(255,255,255,0.05)', 1, k * 0.9);
    });
    S.chip(g, 96, 878, '写明边界，而不是隐藏边界', C.gold, { size: 22, h: 42, padX: 16, alpha: S.seg(t, 2.4, 3.0) });
    S.txt(g, '规范冻结版 · 164 条编号条款 · 错误码 212 个（含子码）· 证据可逐条追溯', 96, 934, { size: 16, color: C.faint, weight: 500, alpha: S.seg(t, 2.6, 3.2) });
  },

  // ============================================================ 7.5 / 7.6 人与 AI
  humanAI(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '人用自然语言讨论，用 DSL 定义；AI 读写同一份定义', 'HUMAN ↔ SPEC ↔ AI — 同一份可执行的规范');

      // 左：人
      const lk = S.seg(t, 0.2, 0.7);
      S.panel(g, 96, 250, 440, 600, { title: '人 · 自然语言', tag: '需求与讨论', accent: C.ink2, fill: 'rgba(12,15,21,0.94)', alpha: lk });
      const says = ['“血量不能变成负数”', '“击杀后，轮到的人要跳过”', '“没蓝的时候不能放技能”', '“加一个新角色，不改规则”'];
      says.forEach((s, i) => {
        const k = S.seg(t, 0.4 + i * 0.5, 0.85 + i * 0.5);
        if (k <= 0.01) return;
        const y = 336 + i * 104;
        S.fillRR(g, 124, y, 384, 72, 14, S.rgba(C.ink2, 0.07), S.rgba(C.ink2, 0.25), 1.2);
        S.txt(g, s, 146, y + 44, { size: 19, color: C.ink, weight: 500, alpha: k });
      });

      // 中：规范
      const ck = S.seg(t, 0.8, 1.3);
      S.panel(g, 676, 236, 568, 628, { title: 'DSL · 形式规范', tag: 'system.chalk', accent: C.gold, fill: 'rgba(17,15,11,0.96)', alpha: ck, glow: 18 });
      const code = [
        'CONSTRAINT HpNonNegative {',
        '    PlayerCharacter(_, _, _, hp, _), hp < 0',
        '}',
        '',
        'RULE NextTurn(battle, actor, next_actor, next_side) {',
        '    TurnNext(battle, actor, skipped)',
        '    PlayerCharacter(battle, skipped, _, skipped_hp, _)',
        '    skipped_hp <= 0',
        '    ...',
        '}',
        '',
        'RULE CanUseSkill(battle, actor, target, skill) {',
        '    ... actor_mp >= mp_cost',
        '}',
      ];
      S.codeBox(g, 700, 304, 520, 500, code, { accent: C.gold, size: 15, lineH: 31, alpha: 0.96, noLine: true, padX: 18, fill: 'rgba(8,10,14,0.78)' });
      S.txt(g, '每一句需求，都有一条可执行的对应物', 676, 902, { size: 20, color: C.gold2, weight: 700, align: 'center', alpha: S.seg(t, 1.6, 2.2) });

      // 右：AI
      const rk = S.seg(t, 1.2, 1.7);
      S.panel(g, 1384, 250, 440, 600, { title: 'AI · 同一份定义', tag: '读写运行', accent: C.violet, fill: 'rgba(12,14,22,0.94)', alpha: rk });
      const acts = [
        ['读', '解析 / 证明 / 影响分析', C.violet],
        ['写', '改规则 → 校验 → 试运行 → 差异', C.violet],
        ['运行', '命令提交 / 存档重放', C.violet],
      ];
      acts.forEach((a, i) => {
        const k = S.seg(t, 1.4 + i * 0.3, 1.85 + i * 0.3);
        const y = 344 + i * 160;
        S.txt(g, a[0], 1416, y, { size: 30, color: a[2], weight: 800, alpha: k });
        S.para(g, a[1], 1416, y + 40, 360, { size: 17, color: C.ink2, weight: 500, lineH: 26, alpha: k });
      });
      S.txt(g, '不靠“记忆”，靠同一份文件', 1416, 834, { size: 16, color: C.violet, weight: 600, alpha: S.seg(t, 2.2, 2.8) });

      // 双向箭头
      const a1 = S.seg(t, 0.7, 1.2), a2 = S.seg(t, 1.1, 1.6), a3 = S.seg(t, 1.5, 2.0);
      S.arrow(g, 540, 470, 670, 470, { color: C.gold, lw: 2.2, alpha: 0.7 * a1, progress: a1 });
      S.arrow(g, 670, 560, 540, 560, { color: C.gold, lw: 2.2, alpha: 0.7 * a1, progress: a1, dash: [6, 5] });
      S.arrow(g, 1250, 470, 1378, 470, { color: C.violet, lw: 2.2, alpha: 0.7 * a2, progress: a2 });
      S.arrow(g, 1378, 560, 1250, 560, { color: C.violet, lw: 2.2, alpha: 0.7 * a2, progress: a2, dash: [6, 5] });
      S.txt(g, '写成定义', 605, 452, { size: 13, color: C.gold, weight: 600, align: 'center', alpha: a1 });
      S.txt(g, '校验 / 试运行', 605, 600, { size: 13, color: C.gold, weight: 600, align: 'center', alpha: a1 });
      S.txt(g, '读', 1314, 452, { size: 13, color: C.violet, weight: 600, align: 'center', alpha: a2 });
      S.txt(g, '改', 1314, 600, { size: 13, color: C.violet, weight: 600, align: 'center', alpha: a3 });
      if (a3 > 0.9) S.flowDot(g, 1250, 490, 1378, 490, t, { color: C.violet, speed: 0.5, r: 3.6 });
    } else {
      S.sceneTitle(g, '为什么是声明式：可读、可检查、可复用', 'DECLARATIVE — 声明比命令更容易被理解，也更容易被验证');

      // 退场的命令式灰影
      const fade = 1 - S.seg(t, 0.4, 1.8);
      if (fade > 0.02) {
        const ghosts = [
          ['for (const e of enemies) {', '  if (e.hp <= 0) continue;', '  e.hp -= dmg(e);', '}'],
          ['function useSkill(actor, target) {', '  if (actor.mp < cost) return false;', '  target.hp = Math.max(0, ...);', '}'],
        ];
        ghosts.forEach((gl, i) => {
          const x = i === 0 ? 96 : 1320;
          S.codeBox(g, x, 320, 504, 220, gl, { accent: C.faint, size: 16, lineH: 30, alpha: 0.55 * fade, noLine: true, fill: 'rgba(9,11,16,0.7)' });
        });
      }

      const ck = S.seg(t, 0.5, 1.0);
      S.panel(g, 620, 240, 680, 150, { accent: C.gold, fill: 'rgba(17,15,11,0.96)', alpha: ck, glow: 22 });
      S.txt(g, 'DECLARATIVE', 960, 314, { size: 50, color: C.gold2, weight: 800, font: FONT.mono, align: 'center', alpha: ck, ls: 6 });
      S.txt(g, '声明式', 960, 360, { size: 22, color: C.gold, weight: 700, align: 'center', alpha: ck });

      const reasons = [
        ['可读', '规则像条款：一条规则一行读下来，不用在脑袋里“执行”循环', C.blue],
        ['可检查', '冲突、未定义、不安全否定、分层问题，在装载期就能报错', C.teal],
        ['可复用', '换内容不改规则；换规则不改引擎；同一条规则能被证明与重放', C.violet],
      ];
      reasons.forEach((r, i) => {
        const x = 96 + i * 588, y = 470, w = 548, h = 360;
        const k = S.seg(t, 1.4 + i * 0.3, 1.9 + i * 0.3);
        if (k <= 0.01) return;
        S.panel(g, x, y + (1 - k) * 18, w, h, { accent: r[2], fill: 'rgba(12,17,26,0.94)', alpha: k, title: r[0], titleSize: 34, headH: 76 });
        S.para(g, r[1], x + 30, y + 156, w - 60, { size: 21, color: C.ink2, weight: 500, lineH: 34, alpha: k });
        S.line(g, x + 30, y + h - 76, x + w - 30, y + h - 76, 'rgba(255,255,255,0.07)', 1, k);
        const tag = ['不写“怎么做”，写“是什么”', '约束即检查，检查即报错', '一份定义，三处使用'][i];
        S.txt(g, tag, x + 30, y + h - 34, { size: 16, color: r[2], weight: 600, alpha: k });
      });

      S.callout(g, '声明比命令更容易被理解，也更容易被验证', 96, 892, { size: 25, color: C.gold, alpha: S.seg(t, 2.4, 3.0) });
    }
  },

  // ============================================================ 7.7 / 7.8 未来
  future(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '也许，工具的形态会变：从编写程序，到设计规则', 'SHIFT — 工具的重心在移动');

      const fade = 1 - 0.62 * S.seg(t, 1.0, 3.0);
      const rise = S.seg(t, 0.6, 2.2);
      // 左：代码窗口
      S.codeBox(g, 96, 250 + (1 - fade) * 40, 640, 560, [
        '// 战斗流程',
        'function useSkill(actor, target, skill) {',
        '  if (actor.mp < skill.cost) return;',
        '  const dmg = Math.max(1, actor.atk + skill.power - target.def);',
        '  target.hp = Math.max(0, target.hp - dmg);',
        '  actor.mp -= skill.cost;',
        '  nextTurn();',
        '}',
        '',
        '// 血量约束、回合跳过、胜负判定……',
        '// 都散落在这样的函数里',
      ], { title: '编写程序', tag: 'IMPERATIVE', accent: C.faint, size: 16, lineH: 32, alpha: fade, noLine: true, fill: 'rgba(9,11,16,0.86)' });

      // 右：规则画布
      const rx = 1184, ry = 250 + (1 - rise) * 46;
      S.panel(g, rx, ry, 640, 560, { title: '设计规则系统', tag: 'DECLARATIVE', accent: C.gold, fill: 'rgba(15,14,11,0.94)', alpha: 0.35 + 0.65 * rise, borderA: 0.65 });
      const rn = (x, y, title, sub, color, t0) => {
        const k = S.seg(t, t0, t0 + 0.45);
        if (k <= 0.01) return;
        S.node(g, x, y, 270, 84, '', null, color, { alpha: k, titleSize: 1, glow: 0 });
        S.txt(g, title, x + 135, y + 42, { size: 21, color: C.ink, weight: 700, font: FONT.mono, align: 'center', alpha: k, maxW: 250 });
        S.txt(g, sub, x + 135, y + 66, { size: 12, color, weight: 600, font: FONT.mono, align: 'center', alpha: k * 0.95, ls: 1 });
      };
      rn(1204, 316, 'Character', 'TABLE', C.blue, 0.9);
      rn(1530, 316, 'CanUseSkill', 'RULE', C.teal, 1.1);
      rn(1530, 436, 'Damage', 'RULE', C.gold, 1.3);
      rn(1530, 556, 'UseSkill', 'OPERATION', C.gold, 1.5);
      rn(1204, 672, 'HpNonNegative', 'CONSTRAINT', C.red, 1.7);
      const ek = (t0) => S.seg(t, t0, t0 + 0.4);
      S.arrow(g, 1478, 358, 1526, 358, { color: C.blue, lw: 1.8, alpha: 0.75 * ek(1.6), progress: ek(1.6) });
      S.arrow(g, 1460, 402, 1526, 468, { color: C.blue, lw: 1.8, alpha: 0.75 * ek(1.8), progress: ek(1.8) });
      S.arrow(g, 1556, 404, 1512, 420, { color: C.teal, lw: 1.6, alpha: 0.7 * ek(2.0), progress: ek(2.0), head: false });
      S.arrow(g, 1512, 420, 1512, 556, { color: C.teal, lw: 1.6, alpha: 0.7 * ek(2.0), progress: ek(2.1) });
      S.arrow(g, 1665, 522, 1665, 552, { color: C.gold, lw: 1.8, alpha: 0.75 * ek(2.2), progress: ek(2.2) });
      S.arrow(g, 1556, 644, 1478, 700, { color: C.red, lw: 1.8, alpha: 0.75 * ek(2.4), progress: ek(2.4) });
      S.txt(g, 'HpNonNegative 挂在提交末尾：命中即回滚', 1204, 786, { size: 14, color: C.dim, weight: 500, alpha: S.seg(t, 2.6, 3.0) });

      // 中间：移动的箭头
      const ak = S.seg(t, 0.4, 1.2);
      S.arrow(g, 770, 540, 1154, 540, { color: C.gold, lw: 3, alpha: ak, progress: ak, headSize: 16 });
      if (ak >= 1) S.flowDot(g, 770, 540, 1154, 540, t, { color: C.gold2, speed: 0.55, r: 5 });
      S.chip(g, 960, 500, '工具的重心在移动', C.gold, { size: 20, h: 40, padX: 16, align: 'center', alpha: S.seg(t, 0.8, 1.4), filled: true, fillA: 0.92, ink: '#0b0f16' });

      S.txt(g, '不是不写代码，而是把“规则”从代码里拿出来，单独成为一份可检查、可执行的声明', 96, 892, { size: 21, color: C.ink2, weight: 500, alpha: S.seg(t, 2.6, 3.2), maxW: 1728 });
    } else {
      S.sceneTitle(g, '方向已经清楚', 'A FORMAL LANGUAGE FOR RULES — 规则，是人与机器共同的语言');

      // 全屏节点网络，缓慢漂移
      const net = [
        [200, 250], [480, 180], [760, 300], [1120, 200], [1420, 280], [1680, 220],
        [300, 470], [640, 500], [980, 460], [1300, 520], [1600, 480],
        [180, 700], [520, 760], [860, 700], [1180, 770], [1500, 720], [1720, 820],
        [420, 880], [1080, 880], [1400, 900],
      ];
      const a0 = 0.25 + 0.3 * S.seg(t, 0, 1.5);
      net.forEach((n, i) => {
        const dx = Math.sin(t * 0.35 + i * 1.7) * 14, dy = Math.cos(t * 0.28 + i * 1.1) * 10;
        const col = [C.gold, C.teal, C.blue, C.violet][i % 4];
        S.dot(g, n[0] + dx, n[1] + dy, 4.5, col, a0 * 0.9, 10);
      });
      for (let i = 0; i < net.length - 1; i++) {
        if (i % 3 === 0) continue;
        const a = net[i], b = net[i + 1];
        const k = S.seg(t, 0.2 + i * 0.04, 1.0 + i * 0.04);
        S.line(g, a[0], a[1], b[0], b[1], S.rgba(C.teal, 0.16 * k), 1.2);
      }

      const k = S.seg(t, 0.8, 1.8);
      g.save(); g.globalAlpha *= k;
      const grd = g.createRadialGradient(960, 520, 60, 960, 520, 900);
      grd.addColorStop(0, 'rgba(8,11,16,0.92)'); grd.addColorStop(0.55, 'rgba(8,11,16,0.78)'); grd.addColorStop(1, 'rgba(8,11,16,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      g.restore();

      S.txt(g, '规则，是人与机器', 960, 490, { size: 74, color: C.ink, weight: 800, align: 'center', alpha: S.seg(t, 1.0, 1.9) });
      S.txt(g, '共同的语言。', 960, 596, { size: 74, color: C.gold2, weight: 800, align: 'center', alpha: S.seg(t, 1.5, 2.4) });
      S.txt(g, 'A FORMAL LANGUAGE FOR RULES', 960, 668, { size: 18, color: C.gold, weight: 600, font: FONT.mono, align: 'center', alpha: S.seg(t, 2.0, 2.7), ls: 4 });
      S.line(g, 860, 704, 1060, 704, S.rgba(C.gold, 0.6), 2, S.seg(t, 2.1, 2.8));
    }
  },

  // ============================================================ 7.9 / 7.10 终卡
  endcard(g, t, dur, p) {
    const stage = p.stage || 1;
    S.bg(g, { grid: stage === 1 });
    if (stage === 1) {
      const k = S.seg(t, 0.2, 1.2);
      g.save();
      g.globalAlpha *= k;
      g.font = `800 200px ${FONT.sans}`;
      g.textAlign = 'center';
      const lg = g.createLinearGradient(560, 0, 1360, 0);
      lg.addColorStop(0, '#c9974c'); lg.addColorStop(0.5, '#f6ddab'); lg.addColorStop(1, '#d9a85a');
      g.fillStyle = lg;
      g.shadowColor = 'rgba(217,168,90,0.35)'; g.shadowBlur = 40;
      g.fillText('CHALK', W / 2, 480);
      g.restore();
      S.txt(g, '面向游戏规则的声明式语言', 960, 560, { size: 34, color: C.ink, weight: 600, align: 'center', alpha: S.seg(t, 0.6, 1.4) });
      S.txt(g, 'Design Rules.  Build Systems.  Create Games.', 960, 640, { size: 30, color: C.gold2, weight: 600, font: FONT.mono, align: 'center', alpha: S.seg(t, 1.0, 1.8) });
      S.line(g, 760, 692, 1160, 692, S.rgba(C.gold, 0.5), 1.4, S.seg(t, 1.2, 2.0));
      S.txt(g, '设计规则 · 构建系统 · 创造游戏', 960, 744, { size: 22, color: C.dim, weight: 500, align: 'center', alpha: S.seg(t, 1.4, 2.2) });
      S.txt(g, '语言 · 解释器与运行时 · Workbench · MCP', 960, 858, { size: 18, color: C.faint, weight: 500, align: 'center', alpha: S.seg(t, 1.8, 2.6), ls: 1 });
    } else {
      // 架构自检：DSL → 解释器 → 运行时 → 游戏系统，再沿回路返回
      const cyc = (t * 0.34) % 1;
      const nodes = [
        ['DSL 规则', 'TABLE · RULE · OPERATION', C.gold],
        ['解释器', 'parse → analyze → eval', C.teal],
        ['运行时', '事务 · 约束 · 差异 · RNG', C.violet],
        ['游戏系统', '规则写出来的玩法', C.blue],
      ];
      const bw = 360, bh = 120, gap = 96, x0 = (W - (4 * bw + 3 * gap)) / 2, y = 360;
      const cx = [0, 1, 2, 3].map(i => x0 + i * (bw + gap) + bw / 2);
      // 回路（节点下方）
      const ay = y + bh + 130;
      const rk = S.seg(t, 0.5, 1.0);
      S.arrow(g, cx[3], y + bh + 6, cx[0], y + bh + 6, { color: C.gold, lw: 1.6, alpha: 0.0 });
      const curveY = ay;
      g.save(); g.globalAlpha *= rk * 0.6; g.strokeStyle = C.gold; g.lineWidth = 1.8; g.setLineDash([7, 6]);
      g.beginPath(); g.moveTo(cx[3], y + bh + 8);
      g.quadraticCurveTo((cx[0] + cx[3]) / 2, curveY + 60, cx[0], y + bh + 8);
      g.stroke(); g.restore();
      S.txt(g, '改一份定义 → 重新装载 → 下一轮', W / 2, curveY + 64, { size: 17, color: C.dim, weight: 500, align: 'center', alpha: rk });

      nodes.forEach((n, i) => {
        const x = x0 + i * (bw + gap);
        const k = S.seg(t, 0.2 + i * 0.16, 0.7 + i * 0.16);
        S.node(g, x, y, bw, bh, '', null, n[2], { alpha: k, titleSize: 1, glow: 0 });
        S.txt(g, n[0], x + bw / 2, y + 56, { size: 30, color: C.ink, weight: 700, align: 'center', alpha: k });
        S.txt(g, n[1], x + bw / 2, y + 88, { size: 14, color: n[2], weight: 600, font: FONT.mono, align: 'center', alpha: k * 0.95 });
        if (i < 3) {
          const ak = S.seg(t, 0.4 + i * 0.16, 0.9 + i * 0.16);
          S.arrow(g, x + bw + 4, y + bh / 2, x + bw + gap - 4, y + bh / 2, { color: n[2], lw: 2, alpha: ak, progress: ak });
        }
      });
      // 循环光点：沿四节点行进，再沿下方曲线返回
      const k0 = S.seg(t, 0.5, 1.0);
      if (k0 > 0.5) {
        let pp;
        const u = cyc;
        if (u < 0.82) {
          const f = u / 0.82 * 3;
          const i = Math.min(2, Math.floor(f));
          pp = [S.lerp(cx[i], cx[i + 1], f - i), y + bh / 2];
        } else {
          const f = (u - 0.82) / 0.18;
          const p0 = [cx[3], y + bh + 8], p1 = [(cx[0] + cx[3]) / 2, curveY + 60], p2 = [cx[0], y + bh + 8];
          const a = (1 - f) * (1 - f), b = 2 * (1 - f) * f, c = f * f;
          pp = [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]];
        }
        S.dot(g, pp[0], pp[1], 5, C.gold2, k0, 18);
      }
      S.txt(g, 'DSL → 解释器 → 运行时 → 游戏系统', 960, 286, { size: 22, color: C.dim, weight: 600, font: FONT.mono, align: 'center', alpha: S.seg(t, 0.6, 1.2) });
      S.txt(g, '设计规则，构建系统，创造游戏。', 960, 760, { size: 40, color: C.ink, weight: 700, align: 'center', alpha: S.seg(t, 0.8, 1.5) });

      // 片尾淡出
      const fo = S.seg(t, Math.max(1.5, dur - 1.4), dur - 0.1);
      if (fo > 0.01) { g.save(); g.fillStyle = `rgba(5,7,10,${fo})`; g.fillRect(0, 0, W, H); g.restore(); }
    }
  },
};
