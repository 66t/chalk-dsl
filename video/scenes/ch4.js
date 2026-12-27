'use strict';
const S = require('../kit');
const { C, FONT, W, H } = S;

function miniTable(g, x, y, w, title, cols, rows, color, o = {}) {
  S.panel(g, x, y, w, o.h || 190, { title, accent: color, fill: 'rgba(12,17,26,0.94)', titleSize: 19, headH: 40, alpha: o.alpha });
  S.tableBox(g, x + 12, y + 48, w - 24, cols, rows, { accent: color, rowH: o.rowH || 30, size: o.size || 17, noLine: true });
}

module.exports = {
  // ------------------------------------------------------------ 4.1 没有编译器
  noCompiler(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '先说清楚：没有编译器，装载之后直接解释', 'NO COMPILER · NO IR · NO BYTECODE — ADR-0001');
    // 幽灵：编译器与产物
    const ghostK = S.seg(t, 0.6, 1.8);
    g.save(); g.globalAlpha = 0.55 * ghostK;
    S.fillRR(g, 1120, 206, 700, 126, 14, 'rgba(40,20,22,0.35)', S.rgba(C.red, 0.45), 1.4);
    S.txt(g, 'Compiler', 1160, 262, { size: 34, color: C.red, weight: 800, font: FONT.mono });
    S.txt(g, '→ IR → 字节码 / 目标代码 / dist 产物', 1160, 304, { size: 21, color: S.rgba(C.red, 0.85), weight: 600, font: FONT.mono });
    S.cross(g, 1450, 268, 150, C.red, 0.9);
    g.restore();
    S.txt(g, '这条路，本项目有意不走', 1120, 362, { size: 21, color: C.red, weight: 700, alpha: ghostK });

    // 主链路
    const nodes = [
      ['源码', '.chalk + .chalkc', C.teal],
      ['Lexer', '记号流', C.blue],
      ['Parser', '抽象语法树', C.violet],
      ['语义分析', '标注 / 计划', C.pink],
      ['装载模型', '内存中的系统', C.gold],
      ['解释器', '求值 AST', C.orange],
      ['运行时', '事务 / 状态', C.green],
    ];
    const bw = 216, gap = 42, x0 = 72, y = 448, bh = 130;
    nodes.forEach((n, i) => {
      const k = S.seg(t, 0.3 + i * 0.22, 0.9 + i * 0.22);
      const x = x0 + i * (bw + gap);
      S.node(g, x, y, bw, bh, n[0], n[1], n[2], { alpha: k, glow: i === 5 ? 22 : 0, titleSize: 26, subSize: 15, subMono: true, r: 12 });
      if (i < nodes.length - 1) {
        const ax = x + bw + 6, bx = x + bw + gap - 6;
        S.arrow(g, ax, y + bh / 2, bx, y + bh / 2, { color: C.gold, alpha: k, lw: 2, dash: [6, 6], phase: -t * 40 });
        S.flowDot(g, ax, y + bh / 2, bx, y + bh / 2, t, { color: C.gold, speed: 0.7, offset: i * 0.13, alpha: k });
      }
    });
    // 阶段括注
    const k1 = S.seg(t, 1.8, 2.5);
    S.line(g, x0, y - 26, x0 + 5 * (bw + gap) - gap + bw, y - 26, S.rgba(C.blue, 0.5 * k1), 1.5);
    S.txt(g, '装载期：读入 → 记号 → AST → 检查 → 内存模型（每次命令都重新装载）', x0, y - 38, { size: 19, color: C.blue, weight: 600, alpha: k1 });
    S.line(g, x0 + 5 * (bw + gap), y - 26, x0 + 6 * (bw + gap) + bw, y - 26, S.rgba(C.green, 0.5 * k1), 1.5);
    S.txt(g, '运行期：直接遍历已标注 AST / 内存模型求值', x0 + 5 * (bw + gap), y - 38, { size: 19, color: C.green, weight: 600, alpha: k1 });

    // 说明卡
    S.panel(g, 72, 640, 1728, 236, { accent: C.gold, fill: 'rgba(12,17,26,0.92)', alpha: S.seg(t, 2.2, 3.0) });
    S.txt(g, '有真正的前端，没有编译后端', 108, 704, { size: 30, color: C.gold2, weight: 800, alpha: S.seg(t, 2.2, 3.0) });
    const pts = [
      ['保留：', '词法、语法、AST、语义分析、分层、求值计划 —— 全部静态完成'],
      ['没有：', 'IR、字节码、目标代码、构建目录 —— 源码就是唯一的真相'],
      ['结果：', '改完保存，再敲命令就是最新结果；不需要「构建」这一步'],
    ];
    pts.forEach((p, i) => {
      const k = S.seg(t, 2.4 + i * 0.25, 3.0 + i * 0.25);
      S.txt(g, p[0], 108, 766 + i * 38, { size: 21, color: C.gold, weight: 700, alpha: k });
      S.txt(g, p[1], 190, 766 + i * 38, { size: 21, color: C.ink2, weight: 500, alpha: k });
    });
    S.txt(g, '设计决定 C1 / ADR-0001：interpreter, not compiler', 1560, 704, { size: 17, color: C.dim, weight: 600, font: FONT.mono, align: 'right', alpha: S.seg(t, 2.6, 3.4) });
  },

  // ------------------------------------------------------------ 4.2 / 4.3 词法分析
  lexer(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    S.sceneTitle(g, stage === 1 ? '第一步 · 词法分析：把文本切成记号' : '词法与字面量：48 个关键字，五种值', 'LEXER — src/core/lexer.js tokenize()');
    const src = 'RULE Damage(actor, target, skill, dmg) { raw = atk + power - def }';
    const toks = S.tokenizeLine(src).filter(x => x.c !== 'ws');
    const total = toks.length;
    const x0 = 110, y0 = 270, size = 30;
    g.save(); g.font = `600 ${size}px ${FONT.mono}`;
    const chW = g.measureText('M').width;
    g.restore();
    const scan = stage === 1 ? S.seg(t, 0.2, 1.6) : 1;
    const nShow = Math.floor(scan * total + 0.001);
    // 源码行
    g.save();
    g.font = `600 ${size}px ${FONT.mono}`;
    let cx = x0;
    let idx = 0;
    // 重新按字符绘制（保留空格）
    let ci = 0;
    for (const tk of S.tokenizeLine(src)) {
      const col = S.tokenizeLine(src)[0] && null;
      const c = tk.c === 'kw' ? '#e7b56b' : tk.c === 'type' ? '#5fd0c0' : tk.c === 'fn' ? '#84b6ff' : tk.c === 'anon' ? '#7d8ca0' : tk.c === 'sym' ? '#9aa8bb' : C.ink;
      if (tk.c !== 'ws') {
        const visible = idx < nShow;
        const active = idx === nShow - 1 && scan < 1;
        if (active) { g.fillStyle = S.rgba(C.gold, 0.22); g.fillRect(x0 + ci * chW - 2, y0 - 30, tk.t.length * chW + 4, 42); }
        g.fillStyle = visible ? c : 'rgba(160,170,185,0.22)';
        g.fillText(tk.t, x0 + ci * chW, y0);
        idx++;
      } else {
        g.fillStyle = 'rgba(0,0,0,0)';
      }
      ci += tk.t.length;
    }
    g.restore();
    S.txt(g, 'system.chalk:1:1', x0, y0 - 46, { size: 17, color: C.faint, weight: 500, font: FONT.mono });
    // 扫描光带
    if (scan < 1) {
      const sx = x0 + scan * src.length * chW;
      S.line(g, sx, y0 - 40, sx, y0 + 18, S.rgba(C.gold, 0.8), 2);
    }

    if (stage === 1) {
      // 记号卡列表（两行，每行 10 个，共 20 个记号）
      const show = Math.min(total, nShow);
      toks.slice(0, show).forEach((tk, i) => {
        const colI = i % 10, rowI = Math.floor(i / 10);
        const x = 96 + colI * 178, y = 368 + rowI * 178;
        const k = S.clamp((scan * total - i) * 1.2);
        const color = tk.c === 'kw' ? C.gold : tk.c === 'fn' ? C.blue : tk.c === 'anon' ? C.faint : C.teal;
        const typeName = { kw: 'KEYWORD', fn: 'IDENT', type: 'TYPE', sym: 'PUNCT', num: 'INT', anon: 'WILDCARD', id: 'IDENT', str: 'STRING' }[tk.c] || 'TOKEN';
        S.panel(g, x, y, 166, 152, { accent: color, alpha: k, fill: 'rgba(12,17,26,0.93)', r: 10 });
        S.txt(g, typeName, x + 12, y + 28, { size: 12, color, weight: 700, font: FONT.mono, alpha: k, ls: 1 });
        S.txt(g, tk.t.length > 9 ? tk.t.slice(0, 9) + '…' : tk.t, x + 12, y + 76, { size: 23, color: C.ink, weight: 700, font: FONT.mono, alpha: k });
        S.txt(g, '1:' + (i + 1), x + 12, y + 114, { size: 14, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, 'line · col', x + 12, y + 134, { size: 11, color: C.faint, weight: 500, font: FONT.mono, alpha: k * 0.8 });
      });
      S.txt(g, '每个记号都带着：类型 · 词素 · 文件 · 行 · 列 · 字节偏移', 96, 820, { size: 23, color: C.ink2, weight: 600, alpha: S.seg(t, 2.4, 3.2) });
      S.txt(g, '手写状态机逐字符扫描，注释 / 字符串 / 安全整数 / 浮点 / @枚举 都在这里一次分清', 96, 868, { size: 19, color: C.dim, weight: 500, alpha: S.seg(t, 2.8, 3.6) });
    } else {
      // 关键字与字面量
      const kws = 'TABLE SAVE TYPE ENUM KEY PRIMARY RULE CONSTRAINT OPERATION COMMAND REQUIRES WHERE EFFECTS SELECT DISTINCT FROM JOIN ON ORDER BY ASC DESC LIMIT AS NOT EXISTS IN AND OR GROUP HAVING UNION VIEW CONTENT PACK VERSION MODULE IMPORT EXPORT TEMPLATE APPLY BEGIN END add del set true false'.split(' ');
      S.panel(g, 96, 350, 1060, 330, { title: '关键字 KEYWORDS', tag: '48 个', accent: C.gold, fill: 'rgba(12,17,26,0.93)', alpha: S.seg(t, 0.2, 0.9) });
      kws.forEach((w, i) => {
        const colI = i % 8, rowI = Math.floor(i / 8);
        const k = S.seg(t, 0.3 + i * 0.02, 0.6 + i * 0.02);
        S.txt(g, w, 120 + colI * 128, 442 + rowI * 34, { size: 19, color: S.rgba(C.gold, 0.9), weight: 700, font: FONT.mono, alpha: k });
      });
      S.panel(g, 1190, 350, 640, 330, { title: '字面量与类型', tag: '5 TYPES', accent: C.teal, fill: 'rgba(12,17,26,0.93)', alpha: S.seg(t, 0.6, 1.2) });
      const lits = [['Int', '安全整数：±(2^53−1)，越界报错'], ['Float', 'IEEE-754 binary64'], ['String', '双引号，Unicode'], ['Bool', 'true / false'], ['ENUM', '@value 枚举字面量']];
      lits.forEach((l, i) => {
        const k = S.seg(t, 0.8 + i * 0.14, 1.3 + i * 0.14);
        S.txt(g, l[0], 1218, 438 + i * 44, { size: 22, color: C.teal, weight: 700, font: FONT.mono, alpha: k });
        S.txt(g, l[1], 1330, 438 + i * 44, { size: 20, color: C.ink2, weight: 500, alpha: k });
      });
      S.chip(g, 1190, 700, '没有 NULL', C.red, { size: 22, h: 44, padX: 18, alpha: S.seg(t, 1.7, 2.3) });
      S.txt(g, '每行都有值；想表达“可选”，用单独的表、单独的列，或枚举里的一个值。', 1190, 786, { size: 20, color: C.ink2, weight: 500, alpha: S.seg(t, 1.9, 2.6), maxW: 620 });
      S.txt(g, '注释三种：  # 行尾    // 行尾    -- 行尾（SQL 风格，注意 5--3 是 5 加注释）', 96, 762, { size: 21, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 1.4, 2.2), maxW: 1060 });
      S.callout(g, '词法层就把「什么算一个记号」定死：没有歧义，没有上下文猜测', 96, 880, { size: 24, color: C.gold, alpha: S.seg(t, 2.2, 3.0) });
    }
  },

  // ------------------------------------------------------------ 4.4 语法分析 → AST
  astBuild(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '第二步 · 语法分析：递归下降，组装抽象语法树', 'PARSER — src/core/parser.js · Parser (recursive descent)');
    // 左：记号流
    S.panel(g, 84, 206, 300, 700, { title: '记号流', tag: 'TOKENS', accent: C.blue, fill: 'rgba(12,17,26,0.94)' });
    const toks = ['RULE', 'Damage', '(', 'actor', ',', 'target', ',', 'skill', ',', 'dmg', ')', '{', 'raw', '=', 'atk', '+', 'power', '-', 'def', '}'];
    toks.forEach((tk, i) => {
      const y = 270 + i * 30;
      const k = S.seg(t, 0.1 + i * 0.05, 0.5 + i * 0.05);
      S.txt(g, String(i).padStart(2, '0'), 104, y, { size: 13, color: C.faint, weight: 500, font: FONT.mono, alpha: k });
      S.txt(g, tk, 140, y, { size: 19, color: /^[A-Z]/.test(tk) ? C.gold : (tk === 'Damage' ? C.blue : C.ink2), weight: 700, font: FONT.mono, alpha: k });
    });
    // 中：Parser
    const pk = S.seg(t, 0.6, 1.3);
    S.node(g, 416, 470, 220, 130, 'Parser', '递归下降 · 自顶向下', C.violet, { alpha: pk, glow: 16, titleSize: 30, subSize: 15 });
    S.arrow(g, 388, 540, 412, 540, { color: C.violet, lw: 2, alpha: pk });
    // 右：AST 树
    S.panel(g, 680, 196, 1148, 730, { accent: C.violet, fill: 'rgba(11,15,23,0.92)', title: '抽象语法树 Abstract Syntax Tree', tag: 'AST', titleSize: 20 });
    const tree = [
      { d: 0, x: 700, y: 262, t: 'System', s: 'program', c: C.gold, at: 0.5 },
      { d: 1, x: 700, y: 346, t: 'RuleDecl', s: 'Damage / 4 args', c: C.violet, at: 0.8 },
      { d: 2, x: 700, y: 430, t: 'Head', s: 'actor target skill dmg', c: C.blue, at: 1.1 },
      { d: 2, x: 700, y: 514, t: 'Body', s: '6 goals', c: C.teal, at: 1.3 },
      { d: 3, x: 700, y: 598, t: 'Atom', s: 'Character(actor, _, _, _, atk, _, _)', c: C.blue, at: 1.6 },
      { d: 3, x: 700, y: 664, t: 'Atom', s: 'Character(target, _, _, _, _, def, _)', c: C.blue, at: 1.8 },
      { d: 3, x: 700, y: 730, t: 'Atom', s: 'Skill(skill, _, _, power, _)', c: C.blue, at: 2.0 },
      { d: 3, x: 700, y: 796, t: 'Assign', s: 'raw = atk + power - def', c: C.teal, at: 2.2 },
      { d: 3, x: 700, y: 862, t: 'Compare', s: 'raw > 0', c: C.gold, at: 2.4 },
    ];
    tree.forEach((n, i) => {
      const k = S.seg(t, 0.3 + n.at * 0.5, 0.8 + n.at * 0.5);
      if (k <= 0) return;
      const bx = 720 + n.d * 82;
      if (n.d > 0) {
        const py = tree.find(m => m.d === n.d - 1 && m.y < n.y);
        if (py) {
          g.save(); g.globalAlpha = k * 0.6; g.strokeStyle = S.rgba(C.violet, 0.55); g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(720 + (n.d - 1) * 82 + 36, py.y + 8); g.lineTo(720 + (n.d - 1) * 82 + 36, py.y + 34); g.lineTo(720 + n.d * 82 - 8, n.y + 24); g.stroke(); g.restore();
        }
      }
      S.fillRR(g, bx, n.y - 16, 520, 52, 9, S.rgba(n.c, 0.10), S.rgba(n.c, 0.45 * k), 1.2);
      S.txt(g, n.t, bx + 14, n.y + 16, { size: 20, color: n.c, weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, n.s, bx + 132, n.y + 16, { size: 17, color: C.ink2, weight: 500, font: FONT.mono, alpha: k, maxW: 372 });
    });
    S.chip(g, 700, 902, '嵌套深度上限 200 → 超限 E_PARSE_UNEXPECTED', C.red, { size: 17, h: 34, padX: 12, alpha: S.seg(t, 3.0, 3.6) });
    S.txt(g, '每种声明都是一个有类型的节点，不是原始 JSON 对象。', 1240, 900, { size: 20, color: C.gold2, weight: 600, alpha: S.seg(t, 3.2, 3.9) });
  },

  // ------------------------------------------------------------ 4.5 / 4.6 语义分析
  sema(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    S.sceneTitle(g, '第三步 · 语义分析：装载期的全部检查', 'SEMANTIC ANALYSIS — src/sema/analyzer.js analyzeSystem()');
    if (stage === 1) {
      const checks = [
        ['名称与作用域', '重名 / 未声明', 'E_SEM_DUPLICATE · E_SEM_UNDEFINED'],
        ['类型一致', '列、运算、比较、赋值', 'E_TYPE_MISMATCH'],
        ['变量绑定（安全）', '正原子绑定 / 赋值 / 否定不引入新变量', 'E_SEM_UNBOUND · E_SEM_UNSAFE_NEGATION'],
        ['有界算术', '递归里不能无限长数值', 'E_SEM_UNBOUNDED_ARITH'],
        ['聚合位置', '只能在查询 / 视图的 SELECT / HAVING', 'E_SEM_AGG_POSITION'],
        ['规则只读', '规则与约束不能写表', 'E_SEM_RULE_WRITES_TABLE'],
      ];
      S.panel(g, 96, 206, 1728, 640, { accent: C.pink, fill: 'rgba(13,17,26,0.93)', title: '装载期检查（全部通过才装载）', tag: 'artifact: model', titleSize: 21 });
      checks.forEach((c, i) => {
        const k = S.seg(t, 0.4 + i * 0.42, 0.9 + i * 0.42);
        const y = 306 + i * 88;
        if (t < 0.4 + i * 0.42 + 0.5) { /* 未到 */ }
        S.fillRR(g, 124, y - 42, 1672, 72, 10, 'rgba(255,255,255,0.025)', 'rgba(255,255,255,0.06)', 1);
        S.check(g, 162, y - 4, 20, C.green, k);
        S.txt(g, c[0], 200, y + 2, { size: 26, color: C.ink, weight: 700, alpha: k });
        S.txt(g, c[1], 560, y + 2, { size: 20, color: C.dim, weight: 500, alpha: k });
        S.txt(g, c[2], 1760, y + 1, { size: 17, color: C.red, weight: 600, font: FONT.mono, align: 'right', alpha: k });
      });
      S.callout(g, '装载期拒绝 = 永远进不了运行期；错误不是运行到才炸', 96, 904, { size: 24, color: C.gold, alpha: S.seg(t, 3.0, 3.8) });
    } else {
      // 右侧诊断卡 + 源码定位
      S.codeBox(g, 96, 206, 860, 300, [
        'RULE Isolated(n) {',
        '    Seed(n)',
        '    NOT HasEdge(n, x)',
        '}',
      ], { title: 'system.chalk', tag: '源码', accent: C.pink, size: 23, lineH: 44, highlight: [2], hlColor: C.red, mark: [{ line: 2, from: 18, to: 19, color: C.red, alpha: 1 }], alpha: S.seg(t, 0.2, 0.9) });
      // 诊断卡
      const k = S.seg(t, 0.7, 1.5);
      S.panel(g, 1000, 206, 824, 300, { accent: C.red, alpha: k, fill: 'rgba(20,13,15,0.93)', title: '诊断 diagnostic', tag: 'error', titleSize: 21 });
      S.txt(g, 'E_SEM_UNSAFE_NEGATION', 1030, 320, { size: 28, color: C.red, weight: 800, font: FONT.mono, alpha: k });
      S.txt(g, '否定目标变量未绑定: x', 1030, 362, { size: 23, color: C.ink, weight: 600, alpha: k });
      ['file', 'line', 'col', 'phase', 'related'].forEach((f, i) => {
        const v = ['system.chalk', '3', '17', 'load', '[]'][i];
        S.txt(g, f, 1030 + (i % 3) * 260, 424 + Math.floor(i / 3) * 40, { size: 17, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, v, 1090 + (i % 3) * 260, 424 + Math.floor(i / 3) * 40, { size: 18, color: C.gold2, weight: 700, font: FONT.mono, alpha: k });
      });
      // 模板展开定位
      const k2 = S.seg(t, 1.8, 2.6);
      S.panel(g, 96, 540, 1728, 250, { accent: C.violet, alpha: k2, fill: 'rgba(13,16,26,0.93)', title: '模板展开时：错误指向调用点，related 带着展开帧', tag: 'R3 · TEMPLATE / APPLY', titleSize: 21 });
      const frames = [
        ['system.chalk:42:5', 'APPLY DamageRule(Enemy, 20)', '调用点', C.gold],
        ['templates.chalk:7:9', 'TEMPLATE DamageRule($t, $p) { … }', '模板声明', C.violet],
        ['<generated> DamageRule__DamageRule_1', 'hygienic rename 卫生改名', '生成物', C.teal],
      ];
      frames.forEach((f, i) => {
        const kk = S.seg(t, 2.0 + i * 0.22, 2.6 + i * 0.22);
        const x = 128 + i * 570;
        S.fillRR(g, x, 634, 536, 108, 10, S.rgba(f[3], 0.08), S.rgba(f[3], 0.4), 1.2);
        S.txt(g, f[0], x + 20, 674, { size: 17, color: f[3], weight: 700, font: FONT.mono, alpha: kk });
        S.txt(g, f[1], x + 20, 708, { size: 17, color: C.ink, weight: 600, font: FONT.mono, alpha: kk, maxW: 500 });
        S.txt(g, f[2], x + 516, 674, { size: 15, color: C.dim, weight: 600, align: 'right', alpha: kk });
        if (i < 2) S.arrow(g, x + 540, 688, x + 566, 688, { color: C.violet, alpha: kk, lw: 1.8 });
      });
      S.callout(g, '行列定位 + 展开帧：错误永远指回人写的那一行', 96, 886, { size: 24, color: C.gold, alpha: S.seg(t, 2.8, 3.6) });
    }
  },

  // ------------------------------------------------------------ 4.7 依赖图与分层
  strata(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '依赖图与分层：正递归可以，否定环不行', 'DEPENDENCY GRAPH · STRATIFIED NEGATION → E_SEM_UNSTRATIFIED');
    // 左：图（三带）
    S.panel(g, 96, 206, 1120, 700, { accent: C.violet, fill: 'rgba(11,15,23,0.93)', title: '规则依赖图（分层）', tag: 'analyzer.js · computeStrataCombined()', titleSize: 20 });
    // 层带
    const bands = [['层 0 · 事实表', 812, C.teal], ['层 1 · 正规则 / 正递归', 560, C.blue], ['层 2 · 否定依赖', 306, C.red]];
    bands.forEach((b, i) => {
      const k = S.seg(t, 0.2 + i * 0.3, 0.8 + i * 0.3);
      S.fillRR(g, 116, b[1] - 44, 1080, 100, 10, S.rgba(b[2], 0.05), S.rgba(b[2], 0.22 * k), 1);
      S.txt(g, b[0], 132, b[1] - 12, { size: 17, color: b[2], weight: 700, font: FONT.mono, alpha: k });
    });
    // 节点
    const nd = (x, y, w, title, color, at) => {
      const k = S.seg(t, at, at + 0.5);
      S.node(g, x, y, w, 56, title, '', color, { alpha: k, titleSize: 20, mono: true, glow: 0, bar: false });
      return { x, y, w, cx: x + w / 2, cy: y + 28, k };
    };
    // 层 0 表
    const t1 = nd(140, 824, 190, 'PlayerCharacter', C.teal, 0.3);
    const t2 = nd(350, 824, 160, 'BattleState', C.teal, 0.4);
    const t3 = nd(530, 824, 110, 'Skill', C.teal, 0.5);
    const t4 = nd(660, 824, 130, 'TurnNext', C.teal, 0.6);
    // 层 1 规则
    const r1 = nd(150, 572, 200, 'CanUseSkill', C.blue, 0.9);
    const r2 = nd(390, 572, 160, 'Damage', C.blue, 1.0);
    const r3 = nd(590, 572, 160, 'NextTurn', C.blue, 1.1);
    const r4 = nd(790, 572, 180, 'EnemyAlive', C.blue, 1.2);
    // 层 2 规则
    const r5 = nd(800, 318, 170, 'BattleOver', C.red, 1.8);
    // 边
    const edges = [
      [t1, r1, C.blue], [t2, r1, C.blue], [t3, r1, C.blue],
      [t1, r2, C.blue],
      [t4, r3, C.blue], [t1, r3, C.blue],
      [t1, r4, C.blue],
      [r4, r5, C.red, true],
    ];
    edges.forEach((e, i) => {
      const a = e[0], b = e[1];
      const k = S.seg(t, 1.2 + i * 0.12, 1.7 + i * 0.12);
      const x1 = a.cx, y1 = a.y, x2 = b.cx, y2 = b.y + 56;
      S.arrow(g, x1, y1, x2, y2, { color: e[2], alpha: k * 0.75, lw: e[3] ? 2.4 : 1.4, progress: k, dash: e[3] ? [7, 6] : null, phase: e[3] ? t * 30 : 0, curve: e[3] ? 0 : 0, head: true });
      if (e[3]) S.txt(g, 'NOT EXISTS', x2 + 8, (y1 + y2) / 2, { size: 15, color: C.red, weight: 700, font: FONT.mono, alpha: k });
    });
    // 自递归标记
    const kk = S.seg(t, 1.8, 2.4);
    g.save(); g.globalAlpha = kk * 0.8; g.strokeStyle = C.blue; g.lineWidth = 2;
    g.beginPath(); g.arc(250, 566, 24, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.restore();
    S.txt(g, '正递归：Path ← Path + Edge（同层）', 150, 526, { size: 16, color: C.blue, weight: 600, font: FONT.mono, alpha: kk });

    // 右：结果
    const rx = 1260, rw = 564;
    S.panel(g, rx, 206, rw, 300, { accent: C.gold, fill: 'rgba(13,18,27,0.94)', title: 'validate 输出', tag: 'summary', titleSize: 20 });
    S.txt(g, 'strata', rx + 30, 330, { size: 22, color: C.dim, weight: 500, font: FONT.mono });
    S.txt(g, '2', rx + 150, 346, { size: 84, color: C.gold2, weight: 800, font: FONT.mono, alpha: S.seg(t, 2.2, 2.9) });
    S.txt(g, '层内可正递归', rx + 240, 306, { size: 21, color: C.green, weight: 600, alpha: S.seg(t, 2.4, 3.0) });
    S.txt(g, '跨层只能否定低层', rx + 240, 342, { size: 21, color: C.ink2, weight: 500, alpha: S.seg(t, 2.6, 3.2) });
    S.txt(g, '含否定环 → 直接拒绝', rx + 240, 378, { size: 21, color: C.red, weight: 600, alpha: S.seg(t, 2.8, 3.4) });
    // 反例
    S.panel(g, rx, 532, rw, 250, { accent: C.red, fill: 'rgba(20,13,15,0.92)', title: '反例：含否定的环', titleSize: 20, alpha: S.seg(t, 3.0, 3.7) });
    S.codeBox(g, rx + 14, 588, rw - 28, 116, ['RULE A(x) { NOT B(x) }', 'RULE B(x) { A(x) }'], { accent: C.red, size: 20, lineH: 36, noLine: true, alpha: S.seg(t, 3.0, 3.7) });
    S.txt(g, 'E_SEM_UNSTRATIFIED', rx + 30, 758, { size: 22, color: C.red, weight: 800, font: FONT.mono, alpha: S.seg(t, 3.4, 4.0) });
    S.callout(g, '求值顺序与书写顺序无关：层与最小不动点决定一切', 96, 932, { size: 23, color: C.gold, alpha: S.seg(t, 3.8, 4.5) });
  },

  // ------------------------------------------------------------ 4.8 / 4.9 最小不动点
  fixpoint(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '每一条查询、每一次提交前：把所有规则重推一遍', 'RULE EVALUATION — src/interp/eval.js runRuleFixpoint()');
      // 左：事实
      S.panel(g, 96, 206, 540, 640, { accent: C.teal, fill: 'rgba(12,17,26,0.94)', title: '已知事实 EDB（表）', tag: 'read-only here', titleSize: 20 });
      const facts = [['BattleState', '(1, 1, "ACTION", 0, 1)'], ['PlayerCharacter', '(1, 1, 0, 100, 30)'], ['PlayerCharacter', '(1, 2, 1, 40, 0)'], ['Character', '(1, "Hero", 20, 8)'], ['Character', '(2, "Slime", 12, 2)'], ['Skill', '(1, "Fireball", 10, 25)']];
      facts.forEach((f, i) => {
        S.txt(g, f[0], 120, 296 + i * 58, { size: 17, color: C.teal, weight: 700, font: FONT.mono });
        S.txt(g, f[1], 120, 322 + i * 58, { size: 17, color: C.ink2, weight: 500, font: FONT.mono });
      });
      // 中：规则应用
      S.panel(g, 664, 206, 400, 640, { accent: C.blue, fill: 'rgba(12,17,26,0.94)', title: '全部规则（按层）', tag: 'evaluateRules()', titleSize: 20 });
      ['CanUseSkill', 'Damage  (2 子句)', 'NextTurn  (2 子句)', 'EnemyAlive', 'BattleOver', '约束 HpNonNegative'].forEach((s, i) => {
        const k = S.seg(t, 0.4 + i * 0.18, 0.9 + i * 0.18);
        S.txt(g, '▸ ' + s, 692, 306 + i * 52, { size: 22, color: C.ink, weight: 600, font: FONT.mono, alpha: k });
      });
      S.arrow(g, 640, 520, 660, 520, { color: C.blue, lw: 2, dash: [5, 5], phase: -t * 30 });
      // 右：派生关系（每轮增长）
      S.panel(g, 1096, 206, 728, 640, { accent: C.violet, fill: 'rgba(15,14,25,0.94)', title: '派生关系 IDB（每轮只增不减）', tag: 'derived', titleSize: 20 });
      const rounds = [[0, 0], [1, 2], [2, 6], [3, 8], [4, 8]];
      const ri = Math.min(rounds.length - 1, Math.floor(S.seg(t, 0.6, 3.6) * 4.999));
      const derived = ['CanUseSkill(1,2,1,1)', 'CanUseSkill(1,2,1,2)', 'Damage(1,2,1,43)', 'Damage(1,2,2,33)', 'Damage(2,1,1,29)', 'Damage(2,1,2,19)', 'NextTurn(1,2,1,0)', 'NextTurn(2,1,0,1)', 'EnemyAlive(1,0)', 'BattleOver(1,0)'];
      derived.forEach((d, i) => {
        const k = S.seg(t, 0.7 + i * 0.12, 1.1 + i * 0.12);
        const col = i % 2, row = Math.floor(i / 2);
        S.txt(g, d, 1122 + col * 352, 292 + row * 50, { size: 18, color: i < 6 ? C.violet : C.blue, weight: 600, font: FONT.mono, alpha: k, maxW: 340 });
      });
      // 轮次指示
      const rc = rounds[ri];
      S.fillRR(g, 1120, 736, 680, 84, 10, S.rgba(C.gold, 0.08), S.rgba(C.gold, 0.4), 1.3);
      S.txt(g, '轮次 R' + ri, 1144, 788, { size: 26, color: C.gold, weight: 800, font: FONT.mono });
      S.txt(g, ri < 4 ? `新增 ${rc[1]} 个元组` : '本轮无新元组 → 到达最小不动点', 1320, 788, { size: 22, color: ri < 4 ? C.ink : C.green, weight: 600 });
      S.txt(g, '重复直到 changed = false', 1320, 812, { size: 15, color: C.dim, weight: 500, font: FONT.mono });
      S.callout(g, '顺序无关 · 结果唯一 —— 同一份规则，谁来算都一样', 96, 900, { size: 25, color: C.gold, alpha: S.seg(t, 3.6, 4.4) });
    } else {
      S.sceneTitle(g, '正递归：传递闭包，以及步数预算', 'LEAST FIXPOINT — Path(x, y) ← Edge(x, y) | Path(x, z), Edge(z, y)');
      // 图
      const pts = [[220, 340], [420, 340], [620, 340], [820, 340]];
      const edgeList = [[0, 1, 'Edge(1,2)'], [1, 2, 'Edge(2,3)'], [2, 3, 'Edge(3,4)']];
      S.panel(g, 96, 206, 1000, 380, { accent: C.blue, fill: 'rgba(11,15,23,0.93)', title: '有向图：1 → 2 → 3 → 4', titleSize: 20 });
      edgeList.forEach((e, i) => {
        const a = pts[e[0]], b = pts[e[1]];
        S.arrow(g, a[0] + 44, a[1], b[0] - 44, b[1], { color: C.blue, lw: 2.4 });
        S.txt(g, e[2], (a[0] + b[0]) / 2, a[1] - 22, { size: 17, color: C.blue, weight: 600, font: FONT.mono, align: 'center' });
      });
      pts.forEach((p2, i) => {
        const on = S.seg(t, 0.3 + i * 0.1, 0.7 + i * 0.1);
        S.node(g, p2[0] - 40, p2[1] - 30, 80, 60, String(i + 1), '', C.gold, { alpha: on, titleSize: 28, mono: true, bar: false });
      });
      // 轮次
      const rr = [
        ['R1', 'Path = {(1,2), (2,3), (3,4)}', 0.8, C.teal],
        ['R2', 'Path += {(1,3), (2,4)}', 1.6, C.blue],
        ['R3', 'Path += {(1,4)}', 2.4, C.violet],
        ['R4', '没有新元组 → 不动点', 3.2, C.green],
      ];
      S.panel(g, 1136, 206, 688, 380, { accent: C.teal, fill: 'rgba(12,17,26,0.94)', title: '迭代过程（朴素不动点）', titleSize: 20 });
      rr.forEach((r, i) => {
        const k = S.seg(t, r[2], r[2] + 0.55);
        const y = 292 + i * 68;
        S.chip(g, 1164, y - 22, r[0], r[3], { size: 19, h: 36, padX: 12, alpha: k, mono: true });
        S.txt(g, r[1], 1250, y + 2, { size: 22, color: i === 3 ? C.green : C.ink, weight: 600, font: FONT.mono, alpha: k });
      });
      // 闭包矩阵
      S.panel(g, 96, 612, 1000, 270, { accent: C.gold, fill: 'rgba(13,18,27,0.93)', title: 'Path 闭包（4×4，含 1↔4 环则含自可达）', titleSize: 20 });
      const pairs = [[1, 2], [2, 3], [3, 4], [1, 3], [2, 4], [1, 4]];
      const gx = 140, gy = 678, cw = 58;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const has = pairs.some(p => p[0] === r + 1 && p[1] === c + 1);
          const order = pairs.findIndex(p => p[0] === r + 1 && p[1] === c + 1);
          const on = has ? S.seg(t, 0.8 + order * 0.45, 1.2 + order * 0.45) : 0;
          S.fillRR(g, gx + c * cw, gy + r * 42, cw - 6, 36, 6, has ? S.rgba(C.gold, 0.35 * on) : 'rgba(255,255,255,0.03)', has ? S.rgba(C.gold, 0.6 * on) : 'rgba(255,255,255,0.06)', 1);
          S.txt(g, has ? '●' : '·', gx + c * cw + (cw - 6) / 2, gy + r * 42 + 25, { size: 18, color: has ? C.gold2 : C.faint, align: 'center', alpha: has ? on : 0.5 });
        }
      }
      // 预算
      S.panel(g, 1136, 612, 688, 270, { accent: C.orange, fill: 'rgba(20,15,10,0.92)', title: '步数预算：evalLimit', titleSize: 20 });
      S.txt(g, '默认 200000', 1164, 700, { size: 26, color: C.orange, weight: 800, font: FONT.mono });
      S.txt(g, '每次查询 / 试运行 / 提交都重新计数；超限 → E_EVAL_LIMIT', 1164, 744, { size: 19, color: C.ink2, weight: 500, maxW: 630 });
      S.txt(g, '不会死循环：约 66 条边的链式闭包是默认预算的边界', 1164, 796, { size: 19, color: C.dim, weight: 500, maxW: 630 });
      S.txt(g, '大闭包需显式调高 evalLimit 或拆分输入（LIM-02）', 1164, 840, { size: 19, color: C.dim, weight: 500, maxW: 630 });
    }
  },

  // ------------------------------------------------------------ 4.10 不是翻译成 SQL/JS
  notTranspile(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '不是把规则翻译成 SQL，也不是翻译成 JavaScript', 'NO TRANS PILLATION — THE RULE STAYS A RULE');
    S.codeBox(g, 700, 210, 520, 250, [
      'RULE Damage(actor, target, skill, dmg) {',
      '    raw = atk + power - def',
      '    raw > 0, dmg = raw',
      '}',
    ], { accent: C.violet, size: 20, lineH: 38, title: 'AST · RuleDecl', tag: 'declarative', noLine: true });
    // 三条去向
    const targets = [
      ['翻译成 SQL', 'SELECT ... CASE WHEN ...', false, C.red, 200, 0.5],
      ['翻译成 JavaScript', 'function damage(...) { ... }', false, C.red, 560, 0.7],
      ['在装载模型上直接求值', 'evaluateRules() · solveGoals()', true, C.green, 830, 1.0],
    ];
    targets.forEach((x, i) => {
      const y = x[4];
      const k = S.seg(t, x[5], x[5] + 0.8);
      S.panel(g, 100, y, 520, 130, { accent: x[3], fill: 'rgba(13,18,27,0.93)', alpha: k });
      S.txt(g, x[0], 128, y + 52, { size: 28, color: x[3], weight: 800, alpha: k });
      S.txt(g, x[1], 128, y + 96, { size: 19, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
      S.arrow(g, 960, 340, 640, y + 62, { color: x[3], lw: 2.2, progress: k, alpha: 0.8, curve: 30 });
      if (!x[2]) { S.cross(g, 360, y + 64, 110, C.red, 0.75 * k); S.txt(g, '不生成目标语言', 470, y + 116, { size: 17, color: C.red, weight: 700, align: 'right', alpha: k }); }
    });
    // 右侧：内存模型
    const k = S.seg(t, 1.6, 2.4);
    S.panel(g, 1310, 210, 514, 730, { accent: C.green, fill: 'rgba(10,18,15,0.93)', title: '内存装载模型', tag: 'loaded model', alpha: k });
    ['表与列（静态 / 存档）', '规则与视图（依赖层 / 计划）', '约束（检查点）', '操作与命令（REQUIRES / WHERE / EFFECTS）', '求值计划（SCC 拓扑序）'].forEach((s, i) => {
      const kk = S.seg(t, 1.8 + i * 0.18, 2.4 + i * 0.18);
      S.check(g, 1344, 320 + i * 76, 18, C.green, kk);
      S.txt(g, s, 1376, 327 + i * 76, { size: 21, color: C.ink, weight: 600, alpha: kk, maxW: 420 });
    });
    S.txt(g, '源码 → 模型 → 求值：规则始终以声明形态存在，不落到别的语言里。', 1318, 860, { size: 19, color: C.gold2, weight: 600, alpha: S.seg(t, 2.6, 3.3), maxW: 500 });
    S.callout(g, '一旦翻译成别的语言，语义就没法逐条保证了', 100, 920, { size: 23, color: C.gold, alpha: S.seg(t, 2.8, 3.6) });
  },

  // ------------------------------------------------------------ 4.11 事务七步
  txPipeline(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '一次操作提交：七道闸门，全过才提交', 'TRANSACTION — REQUIRES → WHERE → DRAFT → RULES → CONSTRAINTS → COMMIT');
    const steps = [
      ['参数校验', '类型 / 个数 / 未知命令', C.dim],
      ['REQUIRES', '求值全部前提；无解 = 不可用', C.blue],
      ['WHERE', '按顺序绑定；RANDOM 只在这里', C.teal],
      ['EFFECTS', '在草稿上 add / del / set', C.gold],
      ['重推规则', 'evaluateRules() 全量重算', C.violet],
      ['检查约束', 'checkConstraints() 全部约束', C.red],
      ['提交', 'revision+1 · 动作日志 · RNG 抽取', C.green],
    ];
    const bw = 226, gap = 22, x0 = 80, y = 204, bh = 92;
    // 行进位置：0..7（7 = 完成）
    const prog = S.seg(t, 0.3, 4.6) * 7;
    steps.forEach((s, i) => {
      const x = x0 + i * (bw + gap);
      const passed = prog >= i + 0.6;
      const active = prog >= i && prog < i + 1;
      S.panel(g, x, y, bw, bh, { accent: s[2], fill: active ? S.rgba(s[2], 0.14) : 'rgba(12,17,26,0.94)', borderA: active ? 0.95 : 0.4, alpha: 0.5 + 0.5 * S.seg(t, i * 0.1, i * 0.1 + 0.4), glow: active ? 18 : 0, r: 10 });
      S.txt(g, String(i + 1), x + 14, y + 38, { size: 22, color: s[2], weight: 800, font: FONT.mono });
      S.txt(g, s[0], x + 46, y + 38, { size: 24, color: passed ? C.ink : C.ink2, weight: 700 });
      S.txt(g, s[1], x + 14, y + 70, { size: 13, color: C.dim, weight: 500, alpha: 0.95, maxW: bw - 24 });
      if (passed) S.check(g, x + bw - 26, y + 30, 16, C.green, 1);
      if (i < steps.length - 1) S.arrow(g, x + bw + 2, y + bh / 2, x + bw + gap - 2, y + bh / 2, { color: passed ? s[2] : C.ghost, lw: 1.8 });
    });

    // 世界状态：已提交 vs 草稿
    const committed = prog >= 6.6;
    const drafted = prog >= 3.4;
    S.panel(g, 80, 342, 840, 520, { accent: C.green, fill: 'rgba(10,17,14,0.93)', title: '已提交世界（committed）', tag: 'revision = ' + (committed ? '1' : '0'), titleSize: 21 });
    S.panel(g, 1000, 342, 840, 520, { accent: C.gold, fill: 'rgba(17,15,11,0.93)', title: '草稿世界（draft）', tag: '私有 · 未提交', titleSize: 21 });
    const row = (g2, x, y, label, val, color) => {
      S.txt(g2, label, x, y, { size: 21, color: C.dim, weight: 500, font: FONT.mono });
      S.txt(g2, val, x + 300, y, { size: 24, color, weight: 700, font: FONT.mono });
    };
    row(g, 120, 450, 'Hero.mp', '30', C.ink);
    row(g, 120, 504, 'Slime.hp', committed ? '7' : '40', committed ? C.gold2 : C.ink);
    row(g, 120, 558, 'BattleState.turn', committed ? '2' : '1', committed ? C.gold2 : C.ink);
    row(g, 120, 612, 'active_actor', committed ? '2 (Slime)' : '1 (Hero)', committed ? C.gold2 : C.ink);
    row(g, 120, 700, 'actionLog', committed ? '+1 条 (use_skill → committed)' : '空', committed ? C.green : C.faint);
    S.bar(g, 120, 760, 720, 16, committed ? 7 / 40 : 1, C.gold);
    S.txt(g, committed ? 'Slime hp 7 / 40' : 'Slime hp 40 / 40', 120, 806, { size: 18, color: C.dim, weight: 500, font: FONT.mono });

    // 草稿内容
    row(g, 1040, 450, 'Hero.mp', drafted ? '30 → 30  (Slash 不耗蓝)' : '30', C.ink);
    row(g, 1040, 504, 'Slime.hp', drafted ? '40 → 7' : '40', drafted ? C.gold2 : C.ink);
    row(g, 1040, 558, 'BattleState.turn', drafted ? '1 → 2' : '1', drafted ? C.gold2 : C.ink);
    row(g, 1040, 612, 'active_actor', drafted ? '1 → 2' : '1', drafted ? C.gold2 : C.ink);
    S.txt(g, drafted ? 'new_hp = target_hp - damage = 40 - 33 = 7' : '（尚未应用效果）', 1040, 690, { size: 20, color: drafted ? C.teal : C.faint, weight: 600, font: FONT.mono });
    S.txt(g, committed ? '草稿已合并：原子替换，revision + 1' : (drafted ? '草稿：规则重推 + 约束检查进行中' : '草稿：等待 EFFECTS'), 1040, 760, { size: 22, color: committed ? C.green : C.gold, weight: 700 });

    // 回滚路径
    const rk = S.seg(t, 3.2, 4.2);
    S.arrow(g, 1260, 916, 660, 916, { color: C.red, lw: 2.2, dash: [8, 7], phase: t * 40, alpha: rk, head: true });
    S.txt(g, '任意一步失败：回滚（草稿作废 · revision 不变 · RNG 不消耗）', 96, 910, { size: 20, color: C.red, weight: 700, alpha: rk, maxW: 1100 });
  },

  // ------------------------------------------------------------ 4.12 随机只在 WHERE
  random(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '随机：只在 WHERE 抽取，只在提交时落账', 'DETERMINISTIC RNG — mulberry32 · src/runtime/rng.js');
    S.codeBox(g, 96, 206, 780, 250, [
      'OPERATION Cast(...) {',
      '    REQUIRES { ... }',
      '    WHERE {  roll = RANDOM(1, 20)  }   # 只允许这里',
      '    EFFECTS { ... }',
      '}',
    ], { title: 'RANDOM(lo, hi)：整数闭区间', tag: 'WHERE only', accent: C.teal, size: 21, lineH: 40, highlight: [2], hlColor: C.teal });
    // 随机流程
    const y = 500;
    const boxes = [['种子 seed', '20261227', C.blue], ['mulberry32', 'state → next()', C.violet], ['WHERE 抽取', 'value = 15 · stateAfter', C.teal], ['动作日志', 'rngDraws 记录', C.gold], ['重放', '同种子 → 同序列', C.green]];
    boxes.forEach((b, i) => {
      const x = 96 + i * 350;
      const k = S.seg(t, 0.4 + i * 0.35, 1.0 + i * 0.35);
      S.node(g, x, y, 300, 104, b[0], b[1], b[2], { alpha: k, titleSize: 25, subSize: 16, subMono: true });
      if (i < 4) S.arrow(g, x + 304, y + 52, x + 346, y + 52, { color: C.gold, alpha: k, dash: [6, 6], phase: -t * 40 });
    });
    S.codeBox(g, 96, 636, 880, 168, ['{ "lo": 1, "hi": 20, "value": 15,', '  "stateAfter": 1851827040 }'], { title: '动作日志里的抽取记录（示意值）', accent: C.gold, size: 20, lineH: 36, noLine: true, alpha: S.seg(t, 2.0, 2.7) });
    // 规则
    S.panel(g, 1004, 636, 820, 168, { accent: C.red, fill: 'rgba(20,13,15,0.9)', alpha: S.seg(t, 2.4, 3.1), title: '放在别处 → 装载期直接拒绝', titleSize: 20 });
    S.txt(g, '查询 / 视图 / 规则 / 约束 / REQUIRES / EFFECTS', 1030, 736, { size: 21, color: C.ink, weight: 600, alpha: S.seg(t, 2.5, 3.2) });
    S.txt(g, '→ E_RANDOM_POSITION    dry-run：wouldDrawRng = true（不真抽）', 1030, 778, { size: 18, color: C.red, weight: 600, font: FONT.mono, alpha: S.seg(t, 2.7, 3.4) });
    S.callout(g, '随机是事务的一部分：失败回滚不消耗，提交才记账 → 重放必然一致', 96, 896, { size: 24, color: C.gold, alpha: S.seg(t, 3.2, 4.0) });
  },

  // ------------------------------------------------------------ 4.13 真实示例：Slash 提交
  runSlash(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '实跑：Hero 用 Slash 攻击 Slime', 'REAL RUN — examples/battle · command use_skill(1, 1, 2, 2)');
    const hit = S.seg(t, 1.0, 2.2);
    // 左：战斗舞台
    S.panel(g, 96, 206, 820, 660, { accent: C.gold, fill: 'rgba(11,15,23,0.93)', title: '战斗现场', tag: 'battle 1 · ACTION', titleSize: 20 });
    // Hero
    S.fillRR(g, 130, 290, 350, 420, 14, S.rgba(C.blue, 0.06), S.rgba(C.blue, 0.35), 1.3);
    S.txt(g, 'Hero', 156, 340, { size: 34, color: C.blue, weight: 800, font: FONT.mono });
    S.txt(g, 'actor = 1 · side 0', 156, 372, { size: 17, color: C.dim, weight: 500, font: FONT.mono });
    S.txt(g, 'HP', 156, 440, { size: 18, color: C.dim, weight: 600 });
    S.bar(g, 200, 424, 250, 22, 1, C.green);
    S.txt(g, '100 / 100', 460, 442, { size: 20, color: C.ink, weight: 600, font: FONT.mono, align: 'right' });
    S.txt(g, 'MP', 156, 500, { size: 18, color: C.dim, weight: 600 });
    S.bar(g, 200, 484, 250, 22, 1, C.blue);
    S.txt(g, '30 / 30', 460, 502, { size: 20, color: C.ink, weight: 600, font: FONT.mono, align: 'right' });
    S.txt(g, 'ATK 20 · DEF 8', 156, 600, { size: 22, color: C.gold2, weight: 600, font: FONT.mono });
    S.txt(g, '使用 Slash  (mp_cost 0 · power 15)', 156, 650, { size: 18, color: C.teal, weight: 600 });
    // Slime
    S.fillRR(g, 540, 290, 340, 420, 14, S.rgba(C.red, 0.05), S.rgba(C.gold, 0.35), 1.3);
    S.txt(g, 'Slime', 566, 340, { size: 34, color: C.gold, weight: 800, font: FONT.mono });
    S.txt(g, 'actor = 2 · side 1', 566, 372, { size: 17, color: C.dim, weight: 500, font: FONT.mono });
    S.txt(g, 'HP', 566, 440, { size: 18, color: C.dim, weight: 600 });
    const hpNow = S.lerp(40, 7, hit);
    S.bar(g, 610, 424, 200, 22, hpNow / 40, hit > 0 ? C.orange : C.green);
    S.txt(g, String(Math.round(hpNow)) + ' / 40', 850, 442, { size: 22, color: hit > 0.5 ? C.orange : C.ink, weight: 700, font: FONT.mono, align: 'right' });
    S.txt(g, 'DEF 2 · hp 40 → 7', 566, 600, { size: 22, color: C.gold2, weight: 600, font: FONT.mono });
    S.txt(g, 'mp = 0（本来就放不了火球）', 566, 650, { size: 18, color: C.dim, weight: 500 });
    // 伤害公式
    const fk = S.seg(t, 0.5, 1.2);
    S.panel(g, 130, 736, 750, 104, { accent: C.gold, fill: 'rgba(17,15,11,0.92)', alpha: fk });
    S.txt(g, 'Damage 规则', 152, 774, { size: 16, color: C.gold, weight: 700, font: FONT.mono, alpha: fk });
    S.txt(g, 'atk 20  +  power 15  −  def 2  =  33', 152, 818, { size: 26, color: C.ink, weight: 700, font: FONT.mono, alpha: fk });

    // 右：终端输出
    S.termBox(g, 960, 206, 864, 330, [
      { t: '› execute use_skill --args {battle:1, actor:1, target:2, skill:2}', c: 'cmd' },
      { t: 'status: "committed"', c: 'ok' },
      { t: 'revisionBefore: 0   revisionAfter: 1', c: 'dim' },
      { t: 'diff PlayerCharacter:  [1,2]  hp: 40 → 7', c: 'out' },
      { t: 'diff BattleState:      turn 1 → 2', c: 'out' },
      { t: '                       active_side 0 → 1', c: 'out' },
      { t: '                       active_actor 1 → 2', c: 'out' },
      { t: 'actionLog: +1  (use_skill → committed)', c: 'dim' },
    ], { title: '真实输出（精简）', accent: C.green, size: 18, lineH: 34, typed: 200 * S.seg(t, 1.2, 3.4) });
    // diff 卡
    S.panel(g, 960, 566, 864, 300, { accent: C.gold, fill: 'rgba(13,18,27,0.94)', title: '按表分组的差异 diff', titleSize: 20, alpha: S.seg(t, 2.4, 3.0) });
    const rows = [['PlayerCharacter', '[1, 2]', 'hp', '40', '7'], ['BattleState', '[1]', 'turn', '1', '2'], ['BattleState', '[1]', 'active_side', '0', '1'], ['BattleState', '[1]', 'active_actor', '1', '2']];
    rows.forEach((r, i) => {
      const k = S.seg(t, 2.5 + i * 0.2, 3.0 + i * 0.2);
      const y = 654 + i * 46;
      S.txt(g, r[0], 992, y, { size: 18, color: C.blue, weight: 600, font: FONT.mono, alpha: k });
      S.txt(g, r[1], 1230, y, { size: 18, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
      S.txt(g, r[2], 1320, y, { size: 18, color: C.ink, weight: 600, font: FONT.mono, alpha: k });
      S.txt(g, r[3] + ' → ' + r[4], 1540, y, { size: 19, color: C.gold2, weight: 700, font: FONT.mono, alpha: k });
    });
  },

  // ------------------------------------------------------------ 4.14 约束拦截 → 回滚
  runFireball(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '换成火球：43 点伤害，撞上约束，整次回滚', 'E_INVARIANT — THE WHOLE TRANSACTION ROLLS BACK');
    const cast = S.seg(t, 0.4, 1.1);
    const crash = S.seg(t, 1.4, 2.1);
    const rb = S.seg(t, 2.5, 3.6);
    const hp = S.lerp(40, -3, cast) + (S.lerp(0, 43, rb));
    S.panel(g, 96, 206, 860, 660, { accent: C.red, fill: 'rgba(16,12,15,0.93)', title: '战斗现场（同一起点）', tag: 'battle 1 · ACTION', titleSize: 20 });
    S.txt(g, 'Hero', 140, 306, { size: 32, color: C.blue, weight: 800, font: FONT.mono });
    S.txt(g, 'Fireball：mp_cost 10 · power 25', 140, 344, { size: 19, color: C.teal, weight: 600 });
    S.txt(g, 'Hero MP', 140, 420, { size: 18, color: C.dim, weight: 600 });
    S.bar(g, 140, 436, 380, 22, (30 - 10 * cast * (1 - rb)) / 30, C.blue);
    S.txt(g, (30 - 10 * Math.round(cast * (1 - rb))) + ' / 30', 560, 456, { size: 20, color: C.ink, weight: 600, font: FONT.mono, align: 'right' });
    S.txt(g, 'Slime HP', 140, 520, { size: 18, color: C.dim, weight: 600 });
    const frac = Math.max(0, hp) / 40;
    S.bar(g, 140, 536, 380, 26, frac, hp < 0 ? C.red : hp < 20 ? C.orange : C.green);
    S.txt(g, (hp < 0 ? '−3' : String(Math.round(hp))) + ' / 40', 560, 560, { size: 26, color: hp < 0 ? C.red : C.ink, weight: 800, font: FONT.mono, align: 'right' });
    if (crash > 0 && rb < 1) {
      const fl = 0.5 + 0.5 * Math.sin(t * 14);
      S.txt(g, 'hp = 40 − 43 = −3', 140, 630, { size: 26, color: S.rgba(C.red, 0.65 + 0.35 * fl), weight: 800, font: FONT.mono, alpha: crash });
    }
    // 约束闸门
    const ck = S.seg(t, 1.3, 1.9);
    S.panel(g, 1020, 206, 804, 300, { accent: C.red, fill: 'rgba(22,13,15,0.94)', alpha: ck, title: '约束检查 checkConstraints()', tag: 'CONSTRAINT HpNonNegative', titleSize: 20, glow: 26 * ck });
    S.shield(g, 1100, 380, 120, C.red, ck, 0.14);
    S.txt(g, 'E_INVARIANT', 1180, 358, { size: 42, color: C.red, weight: 800, font: FONT.mono, alpha: ck });
    S.txt(g, '约束违反: HpNonNegative', 1180, 404, { size: 26, color: C.ink, weight: 700, alpha: ck });
    S.txt(g, 'PlayerCharacter(battle, target) 的 hp 变成 −3', 1180, 450, { size: 20, color: C.dim, weight: 500, font: FONT.mono, alpha: ck });
    // 回滚
    const rk = S.seg(t, 2.6, 3.4);
    S.panel(g, 1020, 540, 804, 326, { accent: C.green, fill: 'rgba(10,18,15,0.94)', alpha: rk, title: '事务回滚 rollback', titleSize: 20 });
    ['草稿作废：Slime hp 回到 40', 'revision 不变：仍是 0', '动作日志：不追加任何记录', 'RNG：不消耗（若本操作抽取过）'].forEach((s, i) => {
      const k = S.seg(t, 2.7 + i * 0.22, 3.2 + i * 0.22);
      S.check(g, 1056, 634 + i * 56, 18, C.green, k);
      S.txt(g, s, 1090, 641 + i * 56, { size: 24, color: C.ink, weight: 600, alpha: k });
    });
    S.callout(g, '任何一步失败 → 世界零变化；没有“部分生效”这回事', 96, 906, { size: 24, color: C.gold, alpha: S.seg(t, 3.4, 4.2) });
  },

  // ------------------------------------------------------------ 4.15 failedGoal
  explainGoal(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '为什么打不了？答案就在规则里', 'failedGoal — THE FIRST UNSATISFIED GOAL, VERBATIM');
    S.panel(g, 96, 206, 900, 620, { accent: C.blue, fill: 'rgba(12,17,26,0.94)', title: 'UseSkill · REQUIRES', tag: '按书写顺序', titleSize: 20 });
    const reqs = ['CanUseSkill(battle, actor, target, skill)', 'BattleState(battle, turn, _, _, _)', 'PlayerCharacter(battle, actor, _, _, actor_mp)', 'PlayerCharacter(battle, target, _, target_hp, _)', 'Skill(skill, _, mp_cost, _, _)', 'Damage(actor, target, skill, damage)', 'NextTurn(battle, actor, next_actor, next_side)'];
    const fail = S.seg(t, 1.0, 1.6);
    reqs.forEach((r, i) => {
      const y = 306 + i * 62;
      const bad = i === 0 && fail > 0.3;
      if (bad) S.fillRR(g, 118, y - 34, 860, 52, 8, S.rgba(C.red, 0.14), S.rgba(C.red, 0.55), 1.4);
      S.check(g, 146, y - 8, 16, bad ? C.red : C.green, 0.85);
      if (bad) S.cross(g, 146, y - 8, 16, C.red, 1);
      S.txt(g, r, 176, y, { size: 22, color: bad ? C.red : C.ink2, weight: bad ? 700 : 500, font: FONT.mono });
      if (bad) S.txt(g, 'failedGoal', 950, y, { size: 17, color: C.red, weight: 700, font: FONT.mono, align: 'right' });
    });
    S.txt(g, 'failedStage = "requires"   ·   第一条不满足的目标就是诊断', 120, 790, { size: 20, color: C.gold, weight: 600, alpha: S.seg(t, 1.8, 2.5) });

    S.termBox(g, 1036, 206, 788, 240, [
      { t: '› execute use_skill(1, 2, 1, 1)', c: 'cmd' },
      { t: 'UNAVAILABLE (CanUseSkill(battle, actor, target, skill))', c: 'err' },
      { t: 'revision 未变化 · 没有写入任何表', c: 'ok' },
    ], { title: '返回（不可用不是异常）', accent: C.red, size: 19, lineH: 44, typed: 110 * S.seg(t, 1.4, 2.6) });
    // 引用
    S.panel(g, 1036, 470, 788, 356, { accent: C.teal, fill: 'rgba(12,17,26,0.93)', title: '为什么 CanUseSkill 不成立', titleSize: 20, alpha: S.seg(t, 2.2, 2.9) });
    ['Slime 的 mp = 0，而 Fireball 的 mp_cost = 10', 'actor_mp >= mp_cost 不成立', '→ 规则不产生任何绑定 → 原子无解'].forEach((s, i) => {
      const k = S.seg(t, 2.3 + i * 0.25, 2.8 + i * 0.25);
      S.txt(g, s, 1064, 562 + i * 52, { size: i === 1 ? 24 : 22, color: i === 1 ? C.red : C.ink2, weight: i === 1 ? 700 : 500, font: i === 1 ? FONT.mono : FONT.sans, alpha: k, maxW: 734 });
    });
    ['CanUseSkill', 'BattleState', 'PlayerCharacter', 'Skill'].forEach((c, i) => {
      S.chip(g, 1064 + i * 180, 748, c, C.teal, { size: 16, h: 34, padX: 10, alpha: S.seg(t, 3.0 + i * 0.1, 3.5 + i * 0.1), mono: true });
    });
    S.callout(g, '不需要猜：失败目标原样写出，引用列在 citations 里', 96, 886, { size: 24, color: C.gold, alpha: S.seg(t, 3.2, 4.0) });
  },

  // ------------------------------------------------------------ 4.16 存档 / 迁移 / 重放
  saveReplay(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '存档 · 迁移 · 重放：确定性的三条保证', 'PERSISTENCE — src/persist/{save,migrate,replay}.js');
    // 存档卡
    S.panel(g, 96, 206, 520, 620, { accent: C.gold, fill: 'rgba(17,15,11,0.93)', title: '① 存档 save.json', titleSize: 21 });
    const saveLines = ['{', '  "schemaVersion": 1,', '  "revision": 1,', '  "checksum": "fnv1a:…",', '  "tables": { "PlayerCharacter": …, ', '              "BattleState": … },', '  "actionLog": [ { command: "use_skill",', '                    diff: …, rngDraws: …} ]', '}'];
    S.codeBox(g, 110, 262, 492, 380, saveLines, { accent: C.gold, size: 16, lineH: 36, noLine: true, fill: 'rgba(8,11,16,0.6)' });
    S.txt(g, '只存 SAVE TABLE，不存静态表', 120, 696, { size: 20, color: C.gold2, weight: 600, alpha: S.seg(t, 0.8, 1.5) });
    S.txt(g, 'checksum：FNV-1a（完整性，不是签名）', 120, 740, { size: 19, color: C.dim, weight: 500, alpha: S.seg(t, 1.0, 1.7) });
    S.txt(g, '载入：版本 / 校验和 / 契约 / 不变量', 120, 784, { size: 19, color: C.dim, weight: 500, alpha: S.seg(t, 1.2, 1.9) });

    // 迁移链
    S.panel(g, 648, 206, 540, 620, { accent: C.teal, fill: 'rgba(11,18,19,0.93)', title: '② 迁移 migrate', titleSize: 21, alpha: S.seg(t, 1.2, 1.9) });
    ['1', '2', '3'].forEach((v, i) => {
      const k = S.seg(t, 1.4 + i * 0.4, 2.0 + i * 0.4);
      const x = 690 + i * 160;
      S.node(g, x, 290, 110, 64, 'v' + v, '', i === 0 ? C.dim : C.teal, { alpha: k, mono: true, titleSize: 24, bar: false });
      if (i < 2) S.arrow(g, x + 114, 322, x + 156, 322, { color: C.teal, alpha: k, lw: 2, dash: [5, 5], phase: -t * 30 });
    });
    ['按 schemas 声明逐跳升级', '每一步重新计算校验和', '每跳都校验，失败不改原档', 'dryRun：只预览，不落盘'].forEach((s, i) => {
      const k = S.seg(t, 2.2 + i * 0.25, 2.8 + i * 0.25);
      S.check(g, 676, 438 + i * 56, 16, C.teal, k);
      S.txt(g, s, 706, 445 + i * 56, { size: 22, color: C.ink, weight: 500, alpha: k });
    });
    S.txt(g, 'E_MIGRATION_REQUIRED', 676, 700, { size: 19, color: C.dim, weight: 600, font: FONT.mono, alpha: S.seg(t, 3.2, 3.8) });
    S.txt(g, '旧存档不静默升级：必须显式迁移', 676, 750, { size: 20, color: C.gold2, weight: 600, alpha: S.seg(t, 3.4, 4.0) });

    // 重放
    S.panel(g, 1220, 206, 604, 620, { accent: C.blue, fill: 'rgba(11,16,26,0.93)', title: '③ 重放 replay', titleSize: 21, alpha: S.seg(t, 2.0, 2.7) });
    S.txt(g, '影子表 = 内容初始行（只含存档表）', 1248, 316, { size: 19, color: C.dim, weight: 500, alpha: S.seg(t, 2.2, 2.9) });
    const stepsR = [['step 1  applyDiff → 重算约束', 0.5], ['step 2  applyDiff → 重算约束', 0.9], ['step 3  applyDiff → 重算约束', 1.3], ['比对 diff：逐事实一致', 1.8], ['分身状态 == 存档状态（逐字节）', 2.2]];
    stepsR.forEach((s, i) => {
      const k = S.seg(t, 2.4 + s[1], 3.0 + s[1]);
      const y = 386 + i * 66;
      S.check(g, 1248, y - 8, 16, C.blue, k);
      S.txt(g, s[0], 1280, y, { size: 20, color: k > 0.5 ? C.ink : C.dim, weight: 500, font: FONT.mono, alpha: k, maxW: 520 });
    });
    const ok = S.seg(t, 4.6, 5.3);
    S.fillRR(g, 1248, 736, 548, 58, 10, S.rgba(C.green, 0.12), S.rgba(C.green, 0.55), 1.4);
    S.txt(g, 'replay verified ✓  factsPerStep = true', 1272, 774, { size: 20, color: C.green, weight: 700, font: FONT.mono, alpha: ok });
    S.callout(g, '同样的输入 + 同样的种子 + 同样的规则版本 → 同样的结果', 96, 892, { size: 24, color: C.gold, alpha: S.seg(t, 4.4, 5.2) });
  },

  // ------------------------------------------------------------ 4.17 影响分析与证明树
  impactProve(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, 'AI 不需要猜：影响分析 + 证明树', 'analyze.impact  ·  analyze.prove');
    // 左：影响分析
    S.panel(g, 96, 206, 880, 690, { accent: C.gold, fill: 'rgba(15,15,14,0.93)', title: '影响分析：改 PlayerCharacter 会波及什么', tag: 'analyze.impact', titleSize: 20 });
    S.node(g, 420, 280, 240, 66, 'PlayerCharacter', '存档表 · 目标', C.gold, { titleSize: 22, glow: 16, mono: true });
    const groups = [
      ['规则', ['CanUseSkill', 'Damage', 'NextTurn', 'EnemyAlive'], C.blue, 300],
      ['约束', ['HpNonNegative'], C.red, 300],
      ['操作 / 命令', ['UseSkill', 'AdvanceTurn', 'use_skill', 'advance_turn'], C.teal, 300],
    ];
    groups.forEach((gp, i) => {
      const k = S.seg(t, 0.6 + i * 0.4, 1.2 + i * 0.4);
      const y = 400 + i * 150;
      S.fillRR(g, 130, y, 810, 120, 10, S.rgba(gp[2], 0.06), S.rgba(gp[2], 0.3 * k), 1.1);
      S.txt(g, gp[0], 152, y + 36, { size: 19, color: gp[2], weight: 700, alpha: k });
      gp[1].forEach((n, j) => S.chip(g, 152 + j * 190, y + 56, n, gp[2], { size: 17, h: 38, padX: 12, alpha: k, mono: true }));
      S.arrow(g, 540, 348, 540, y - 6, { color: gp[2], alpha: k * 0.7, lw: 1.6, dash: [5, 5], phase: -t * 30 });
    });
    S.txt(g, '静态闭包 + 明细扩展：表 → 规则 → 约束 → 操作 → 命令', 130, 862, { size: 20, color: C.dim, weight: 500, alpha: S.seg(t, 2.2, 3.0) });

    // 右：证明树
    S.panel(g, 1008, 206, 816, 690, { accent: C.violet, fill: 'rgba(14,13,24,0.93)', title: '证明树：Owned(1, 1, 2) 为什么成立', tag: 'analyze.prove', titleSize: 20 });
    const k0 = S.seg(t, 2.4, 3.0);
    S.node(g, 1280, 286, 300, 64, 'Owned(1, 1, 2)', 'target', C.violet, { alpha: k0, titleSize: 22, glow: 16, mono: true });
    const k1 = S.seg(t, 3.0, 3.6), k2 = S.seg(t, 3.4, 4.0);
    S.node(g, 1044, 430, 320, 110, '规则 R0 · Owned', 'player=1 item=1 quantity=2', C.blue, { alpha: k1, titleSize: 21, subSize: 15, mono: false });
    S.node(g, 1470, 430, 320, 110, '事实 Inventory[1,1,2]', 'save-table · system.chalk:16', C.teal, { alpha: k2, titleSize: 20, subSize: 14 });
    S.arrow(g, 1360, 354, 1210, 424, { color: C.violet, alpha: k1, lw: 2 });
    S.arrow(g, 1500, 354, 1620, 424, { color: C.violet, alpha: k2, lw: 2 });
    S.codeBox(g, 1044, 580, 746, 130, ['RULE Owned(player, item, quantity) {', '    Inventory(player, item, quantity), quantity > 0', '}'], { accent: C.blue, size: 18, lineH: 34, noLine: true, alpha: k1 });
    S.fillRR(g, 1044, 744, 746, 56, 10, S.rgba(C.green, 0.12), S.rgba(C.green, 0.5), 1.3);
    S.txt(g, 'proven: true · nodes: 2 · 只读重算，不触碰 RNG / revision / 日志', 1068, 780, { size: 18, color: C.green, weight: 700, font: FONT.mono, alpha: S.seg(t, 4.0, 4.7) });
    S.callout(g, '可解释：每条结论都能展开成事实与规则的树', 1008, 862, { size: 21, color: C.gold, alpha: S.seg(t, 4.2, 5.0) });
  },

  // ------------------------------------------------------------ 4.18 没有产物
  noArtifact(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '没有构建产物：源码就是唯一的真相', 'RELOAD ON EVERY COMMAND — EDIT, SAVE, RUN');
    // 左侧文件夹
    S.panel(g, 96, 210, 640, 560, { accent: C.teal, fill: 'rgba(11,18,18,0.93)', title: '一个工作区里真正需要的东西', titleSize: 21 });
    [['system.chalk', '规则系统定义'], ['content.chalkc', '内容包（数据）'], ['saves/*.json', '存档（运行时产出）']].forEach((f, i) => {
      const k = S.seg(t, 0.3 + i * 0.3, 0.9 + i * 0.3);
      const y = 304 + i * 120;
      S.fillRR(g, 128, y, 576, 90, 10, 'rgba(255,255,255,0.035)', S.rgba(C.teal, 0.35 * k), 1.2);
      S.txt(g, f[0], 152, y + 42, { size: 26, color: C.teal, weight: 700, font: FONT.mono, alpha: k });
      S.txt(g, f[1], 152, y + 72, { size: 18, color: C.dim, weight: 500, alpha: k });
    });
    // 幽灵产物
    S.panel(g, 800, 210, 1024, 560, { accent: C.red, fill: 'rgba(20,13,15,0.9)', title: '不存在的产物', titleSize: 21, alpha: S.seg(t, 0.8, 1.5) });
    ['dist/', 'build/', 'out/*.js', '*.ir', '*.bytecode', 'tsconfig.json'].forEach((s, i) => {
      const k = S.seg(t, 1.0 + i * 0.12, 1.5 + i * 0.12);
      const x = 840 + (i % 3) * 320, y = 310 + Math.floor(i / 3) * 90;
      S.txt(g, s, x, y, { size: 26, color: S.rgba(C.red, 0.55), weight: 700, font: FONT.mono, alpha: k });
      S.line(g, x - 6, y - 9, x + s.length * 16 + 6, y - 9, S.rgba(C.red, 0.8), 2.5 * k);
    });
    S.txt(g, '没有中间产物，也就没有「源码和产物不一致」这个问题。', 840, 580, { size: 22, color: C.ink2, weight: 500, alpha: S.seg(t, 2.0, 2.8) });

    // 循环：改 → 保存 → 再跑
    const loop = ['编辑 .chalk', '保存', '再敲命令', '重新装载', '立即生效'];
    loop.forEach((s, i) => {
      const x = 150 + i * 336;
      const k = S.seg(t, 2.4 + i * 0.22, 3.0 + i * 0.22);
      S.node(g, x, 812, 250, 74, s, '', i === 4 ? C.green : C.gold, { alpha: k, titleSize: 23, bar: false, glow: i === 4 ? 16 : 0 });
      if (i < 4) S.arrow(g, x + 256, 850, x + 326, 850, { color: C.gold, alpha: k, lw: 2, dash: [6, 6], phase: -t * 40 });
    });
    S.txt(g, '装载 → 检查 → 求值 → 事务：每一步都从源码重新开始，所以永远是“当前这份规则”。', 96, 944, { size: 21, color: C.gold2, weight: 600, alpha: S.seg(t, 3.3, 4.0) });
  },
};
