'use strict';
/**
 * 第 06 章 · 规则工作台与 AI 接口
 * 截图来自 docs/screenshots/workbench-v1.0/（真实 Workbench 界面）。
 */
const S = require('../kit');
const { C, FONT, W, H } = S;

/** 在框内等比 contain 一张界面截图，返回实际绘制矩形；o.crop = [fx, fy, fw, fh] 分数裁剪源图 */
function shot(g, img, x, y, w, h, o = {}) {
  const k = o.alpha == null ? 1 : o.alpha;
  S.fillRR(g, x, y, w, h, 10, 'rgba(8,11,16,0.92)', S.rgba(o.border || C.line2, 0.8), 1.2);
  if (!img) {
    S.txt(g, 'screenshot missing', x + w / 2, y + h / 2, { size: 18, color: C.faint, align: 'center', alpha: k });
    return { dx: x, dy: y, dw: w, dh: h };
  }
  const c = o.crop || [0, 0, 1, 1];
  const sx = c[0] * img.width, sy = c[1] * img.height, sw = c[2] * img.width, sh = c[3] * img.height;
  const ra = sw / sh, ba = w / h;
  let dw = w, dh = h;
  if (ra > ba) dh = w / ra; else dw = h * ra;
  const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
  g.save(); g.globalAlpha *= k; g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); g.restore();
  return { dx, dy, dw, dh };
}

function bullets(g, x, y, items, o = {}) {
  const size = o.size || 19;
  const lh = o.lh || 32;
  let yy = y;
  items.forEach((it, i) => {
    const t = o.t == null ? 1 : o.t;
    const k = S.seg(t, (o.t0 || 0) + i * 0.14, (o.t0 || 0) + 0.5 + i * 0.14);
    if (o.icon === 'cross') S.cross(g, x + 8, yy - 7, 18, o.dot || C.red, k);
    else if (o.icon === 'check') S.check(g, x + 8, yy - 7, 18, o.dot || C.green, k);
    else S.dot(g, x + 6, yy - 7, 3.4, o.dot || C.gold, 0.9 * k);
    yy += S.para(g, it, x + 28, yy, o.maxW || 440, { size, color: o.color || C.ink2, weight: 500, lineH: lh, alpha: k });
    yy += (o.gap == null ? 10 : o.gap);
  });
  return yy;
}

module.exports = {
  // ============================================================ 6.1 工作台登场
  workbench(g, t, dur, p, ctx) {
    S.bg(g);
    const img = ctx && ctx.images ? ctx.images.wb01 : null;
    S.sceneTitle(g, '规则能被解释器读懂，也就能被工具读懂', 'CHALK WORKBENCH — 面向规则系统的可视化工作台');

    S.panel(g, 96, 206, 620, 740, { title: 'CHALK Workbench', tag: '127.0.0.1', accent: C.gold, fill: 'rgba(12,17,26,0.94)', titleMono: true, titleSize: 22 });
    S.txt(g, '像数据库客户端一样', 128, 322, { size: 34, color: C.ink, weight: 800 });
    S.txt(g, '组织对象、数据与命令', 128, 372, { size: 34, color: C.ink, weight: 800 });
    S.line(g, 128, 400, 684, 400, 'rgba(255,255,255,0.08)', 1);
    bullets(g, 128, 452, [
      '左侧工作区与对象树，中间表数据和查询编辑器',
      '右侧命令试运行、执行差异、证明、影响与存档',
      '只监听 127.0.0.1；默认只读，--enable-write 才可写',
      '每个写操作逐次确认，并写入审计',
      '真实 Chrome 手测 26/26，端到端 37 项',
    ], { t, t0: 0.8, size: 19, lh: 30, maxW: 550, gap: 14, dot: C.gold });
    S.chip(g, 128, 840, '规则工作台 · 不是画面编辑器', C.teal, { size: 18, h: 38, padX: 14, alpha: S.seg(t, 3.4, 4.0) });

    // 浏览器框
    const bx = 780, by = 150, bw = 1040, bh = 820;
    S.panel(g, bx, by, bw, bh, { accent: C.line2, fill: 'rgba(9,12,18,0.96)', alpha: S.seg(t, 0.1, 0.5), r: 14, borderA: 0.6 });
    const dots = [C.red, C.gold, C.green];
    dots.forEach((c, i) => S.dot(g, bx + 26 + i * 20, by + 24, 5.5, c, 0.8 * S.seg(t, 0.2, 0.6)));
    S.fillRR(g, bx + 96, by + 10, bw - 120, 28, 14, 'rgba(255,255,255,0.05)', null);
    S.txt(g, '127.0.0.1:8787 · CHALK Workbench · buy-item', bx + 114, by + 29, { size: 14, color: C.dim, weight: 500, font: FONT.mono, alpha: S.seg(t, 0.3, 0.7) });
    const k = S.seg(t, 0.2, 0.9);
    const r = shot(g, img, bx + 12, by + 48, bw - 24, bh - 60, { alpha: k, crop: [0, 0, 1, 0.66] });
    // 高亮左侧对象树
    const hk = S.seg(t, 2.4, 3.0);
    if (hk > 0.01) {
      const rx = r.dx + r.dw * 0.006, ry = r.dy + r.dh * 0.03, rw = r.dw * 0.262, rh = r.dh * 0.42;
      g.save(); g.globalAlpha *= hk; g.strokeStyle = C.gold; g.lineWidth = 2.4; g.setLineDash([7, 6]);
      S.rr(g, rx, ry, rw, rh, 8); g.stroke(); g.restore();
      S.txt(g, '右侧虚线框：工作区 + 对象树', 128, 786, { size: 17, color: C.gold, weight: 600, alpha: hk });
    }
  },

  // ============================================================ 6.2 / 6.3 三栏与试运行
  workbenchLayout(g, t, dur, p, ctx) {
    S.bg(g);
    const im = ctx && ctx.images ? ctx.images : {};
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, '左中右三栏：对象、数据与命令', 'LAYOUT — 一个页面，走完整个规则工作流');

      const cols = [
        ['① 对象树', '静态表 / 存档表 / 视图 / 约束 / 操作 / 命令，按模块标注', im.wb01, C.blue],
        ['② 表数据 + 查询编辑器', '结构化读表；SQL 风格查询并给出错误定位', im.wb02, C.teal],
        ['③ 命令控制台 · 差异 · 证明 · 影响 · 存档', '试运行 / 执行 / 解释 / 影响 / 证明 / 存档与迁移', im.wb05, C.gold],
      ];
      cols.forEach((c, i) => {
        const x = 96 + i * 604, y = 206, w = 520, h = 740;
        const k = S.seg(t, 0.25 + i * 0.4, 0.75 + i * 0.4);
        if (k <= 0.01) return;
        S.panel(g, x, y + (1 - k) * 16, w, h, { accent: c[3], fill: 'rgba(12,17,26,0.94)', alpha: k, titleSize: 21 });
        S.txt(g, c[0], x + 22, y + 80, { size: 21, color: c[3], weight: 700, alpha: k, maxW: w - 44 });
        S.txt(g, c[1], x + 22, y + 112, { size: 15, color: C.dim, weight: 500, alpha: k, maxW: w - 44 });
        shot(g, c[2], x + 16, y + 132, w - 32, h - 152, { alpha: k });
      });
    } else {
      S.sceneTitle(g, '写之前先试运行：不可用时，看到卡在哪一条', 'DRY-RUN → CONFIRM → DIFF — 真实截图 03 与 05');

      const kA = S.seg(t, 0.2, 0.7), kB = S.seg(t, 0.5, 1.0);
      S.panel(g, 96, 206, 800, 690, { title: '③-a 试运行：不可用', tag: 'failedGoal', accent: C.orange, fill: 'rgba(12,17,26,0.94)', alpha: kA, titleSize: 22 });
      shot(g, im.wb03, 112, 258, 768, 622, { alpha: kA, crop: [0, 0, 1, 0.62] });

      S.panel(g, 1024, 206, 800, 690, { title: '③-b 执行：确认后得到差异', tag: 'diff + actionLog', accent: C.green, fill: 'rgba(12,17,26,0.94)', alpha: kB, titleSize: 22 });
      shot(g, im.wb05, 1040, 258, 768, 622, { alpha: kB, crop: [0, 0, 1, 0.55] });

      const mk = S.seg(t, 1.0, 1.5);
      if (mk > 0.01) {
        S.chip(g, 140, 286, 'failedGoal: CanUseSkill(...)', C.red, { size: 13, h: 26, padX: 8, alpha: mk, filled: true, fillA: 0.92 });
        S.chip(g, 1068, 286, 'confirm: true 才提交', C.gold, { size: 13, h: 26, padX: 8, alpha: mk, filled: true, fillA: 0.92 });
      }

      S.txt(g, '试运行不写世界：revision 仍为 0；执行必须带 expectedRevision 与 requestId，提交后返回按表分组的 diff', 96, 930, { size: 19, color: C.ink2, weight: 500, alpha: S.seg(t, 1.6, 2.2) });
    }
  },

  // ============================================================ 6.4 默认只读，写要确认
  wbWrite(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, '写操作默认关闭：打开之后，每一次写仍要逐次确认', 'PERMISSIONS — 只读默认 · 写模式显式开启 · 审计留痕');

    // 左：只读
    const lk = S.seg(t, 0.2, 0.7);
    S.panel(g, 96, 206, 520, 610, { title: '默认：只读模式', tag: 'allowWrite = false', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: lk });
    S.shield(g, 140, 310, 44, C.green, lk, 0.18);
    S.txt(g, '只读', 176, 322, { size: 30, color: C.green, weight: 800, alpha: lk });
    S.txt(g, '不需要任何开关，启动即是', 176, 350, { size: 15, color: C.dim, weight: 500, alpha: lk });
    const okTools = ['workspace / objects', 'table.read / query.run', 'dryRun / explain', 'impact / prove', 'save.list / inspect / verify / replay'];
    okTools.forEach((s, i) => {
      const k = S.seg(t, 0.5 + i * 0.12, 0.85 + i * 0.12);
      S.check(g, 124, 420 + i * 40 - 6, 16, C.green, k);
      S.txt(g, s, 146, 420 + i * 40, { size: 18, color: C.ink2, weight: 500, font: FONT.mono, alpha: k });
    });
    S.line(g, 120, 612, 588, 612, 'rgba(255,255,255,0.07)', 1, lk);
    const noTools = ['execute_command', 'save_snapshot / load_save', 'migrate_save'];
    noTools.forEach((s, i) => {
      const k = S.seg(t, 1.3 + i * 0.12, 1.65 + i * 0.12);
      S.cross(g, 124, 654 + i * 38 - 6, 16, C.red, k);
      S.txt(g, s, 146, 654 + i * 38, { size: 18, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
    });
    S.txt(g, '写工具在只读模式下根本不注册', 146, 790, { size: 15, color: C.red, weight: 600, alpha: S.seg(t, 1.8, 2.3) });

    // 中间箭头
    const ak = S.seg(t, 1.0, 1.5);
    S.arrow(g, 632, 500, 720, 500, { color: C.gold, lw: 2.6, alpha: ak, progress: ak });
    S.txt(g, '--enable-write', 678, 456, { size: 14, color: C.gold, weight: 700, font: FONT.mono, alpha: ak, align: 'center' });
    if (ak >= 1) S.flowDot(g, 632, 470, 720, 470, t, { color: C.gold, speed: 0.8, r: 3.4 });

    // 中：写模式 + 确认对话框
    const mk = S.seg(t, 1.3, 1.8);
    S.panel(g, 736, 206, 640, 610, { title: '写模式：每次确认', tag: '--enable-write', accent: C.gold, fill: 'rgba(17,15,11,0.94)', alpha: mk });
    S.txt(g, '4 个写工具', 760, 296, { size: 20, color: C.gold2, weight: 700, alpha: mk });
    const wt = ['execute_command', 'save_snapshot', 'load_save', 'migrate_save'];
    wt.forEach((s, i) => {
      const k = S.seg(t, 1.5 + i * 0.1, 1.85 + i * 0.1);
      S.chip(g, 760 + (i % 2) * 296, 312 + Math.floor(i / 2) * 44, s, C.gold, { size: 16, h: 32, padX: 10, alpha: k, mono: true });
    });
    // 确认框
    const dk = S.seg(t, 2.0, 2.6);
    if (dk > 0.01) {
      S.panel(g, 764, 428, 584, 360, { title: '确认执行 use_skill？', tag: 'confirm', accent: C.gold, fill: 'rgba(10,13,19,0.98)', alpha: dk, borderA: 0.7 });
      const fields = [
        ['command', 'use_skill'],
        ['args', '{"battle":1,"actor":1,"target":2,"skill":2}'],
        ['expectedRevision', '0'],
        ['requestId', 'b-1'],
      ];
      fields.forEach((f, i) => {
        const k = S.seg(t, 2.15 + i * 0.1, 2.5 + i * 0.1);
        S.txt(g, f[0], 788, 502 + i * 44, { size: 16, color: C.dim, weight: 500, font: FONT.mono, alpha: k });
        S.txt(g, f[1], 1030, 502 + i * 44, { size: 16, color: C.ink, weight: 600, font: FONT.mono, alpha: k, maxW: 300 });
      });
      const bk = S.seg(t, 2.6, 3.0);
      S.fillRR(g, 1060, 712, 120, 44, 8, 'rgba(255,255,255,0.06)', S.rgba(C.line2, 0.8), 1.2);
      S.txt(g, '取消', 1120, 740, { size: 18, color: C.dim, weight: 600, align: 'center', alpha: bk });
      S.fillRR(g, 1200, 712, 148, 44, 8, S.rgba(C.gold, 0.9), null);
      S.txt(g, '确认执行', 1274, 740, { size: 18, color: '#0b0f16', weight: 800, align: 'center', alpha: bk });
    }

    // 右：审计
    const rk = S.seg(t, 2.8, 3.3);
    S.panel(g, 1420, 206, 404, 610, { title: '审计与幂等', tag: 'AUDIT', accent: C.teal, fill: 'rgba(10,16,18,0.94)', alpha: rk });
    const au = [
      ['requestId', '幂等键：重放同一请求不再执行'],
      ['expectedRevision', '乐观锁：过期返回 E_STALE_REVISION'],
      ['tool', 'CLI / Workbench / MCP 工具名'],
      ['decision', 'confirm / reject，逐次记录'],
      ['result', 'committed / unavailable / error'],
    ];
    au.forEach((a, i) => {
      const k = S.seg(t, 2.95 + i * 0.14, 3.35 + i * 0.14);
      const y = 304 + i * 96;
      S.txt(g, a[0], 1444, y, { size: 19, color: C.teal, weight: 700, font: FONT.mono, alpha: k });
      S.para(g, a[1], 1444, y + 28, 356, { size: 15, color: C.ink2, weight: 500, lineH: 24, alpha: k });
    });
    S.txt(g, 'JSONL 审计', 1444, 792, { size: 14, color: C.faint, weight: 500, font: FONT.mono, alpha: rk });

    S.callout(g, '同一套权限模型：默认只读，写操作显式开启、逐次确认、留痕', 96, 884, { size: 24, color: C.gold, alpha: S.seg(t, 3.3, 3.9) });
  },

  // ============================================================ 6.5 MCP
  mcp(g, t, dur) {
    S.bg(g);
    S.sceneTitle(g, 'AI 代理通过 MCP 使用同一组能力', 'MCP SERVER — 只读 9 工具 + 写模式 4 工具 · 全部经 Host API');

    const chain = [
      ['AI Agent', '读定义 · 提问 · 提议修改', C.violet, 96, 300],
      ['MCP Server', 'src/mcp/server.js · stdio', C.teal, 520, 340],
      ['Host API', 'src/host/api.js · 21 个方法', C.gold, 984, 340],
      ['工作区', 'system.chalk · content.chalkc · saves', C.blue, 1448, 376],
    ];
    chain.forEach((c, i) => {
      const k = S.seg(t, 0.25 + i * 0.25, 0.75 + i * 0.25);
      S.node(g, c[3], 224, c[4], 128, c[0], c[1], c[2], { alpha: k, titleSize: 26, subSize: 15, subMono: i > 0, mono: i === 0, glow: i === 1 ? 18 : 0 });
      if (i > 0) {
        const px = chain[i - 1][3] + chain[i - 1][4], nx = c[3];
        const y = 288;
        const ak = S.seg(t, 0.5 + i * 0.25, 1.0 + i * 0.25);
        S.arrow(g, px + 4, y, nx - 4, y, { color: c[2], lw: 2, alpha: ak, progress: ak });
        if (ak >= 1) S.flowDot(g, px + 4, y, nx - 4, y, t, { color: c[2], speed: 0.7, offset: i * 0.2, r: 3.6 });
      }
    });
    const labels = ['JSON-RPC 2.0', 'tools/call', '同一信封 · 同一 revision'];
    [458, 922, 1386].forEach((x, i) => {
      const k = S.seg(t, 0.9 + i * 0.25, 1.3 + i * 0.25);
      S.txt(g, labels[i], x, 388, { size: 15, color: C.dim, weight: 600, font: FONT.mono, align: 'center', alpha: k });
    });

    // 只读工具
    const rk = S.seg(t, 1.4, 1.9);
    S.panel(g, 96, 420, 900, 300, { title: '只读工具 · 9 个（默认全部注册）', tag: 'allowWrite = false', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: rk });
    const ro = ['chalk_validate', 'chalk_open', 'chalk_list_objects', 'chalk_describe_object', 'chalk_read_table', 'chalk_query', 'chalk_dry_run', 'chalk_impact', 'chalk_workspace_list'];
    ro.forEach((s, i) => {
      const k = S.seg(t, 1.55 + i * 0.07, 1.85 + i * 0.07);
      S.chip(g, 122 + (i % 3) * 286, 494 + Math.floor(i / 3) * 58, s, C.green, { size: 16, h: 34, padX: 12, alpha: k, mono: true });
    });
    S.txt(g, '只读工具调用不改变 revision；不含 explain / source / 存档只读族（LIM-09）', 122, 692, { size: 15, color: C.dim, weight: 500, alpha: S.seg(t, 2.2, 2.8) });

    // 写工具
    const wk = S.seg(t, 2.0, 2.5);
    S.panel(g, 1020, 420, 804, 300, { title: '写工具 · 4 个（仅写模式注册）', tag: 'elicitation 逐次确认', accent: C.gold, fill: 'rgba(17,15,11,0.94)', alpha: wk });
    const wo = ['execute_command', 'save_snapshot', 'load_save', 'migrate_save'];
    wo.forEach((s, i) => {
      const k = S.seg(t, 2.15 + i * 0.08, 2.45 + i * 0.08);
      S.chip(g, 1046 + (i % 2) * 376, 494 + Math.floor(i / 2) * 58, s, C.gold, { size: 16, h: 34, padX: 12, alpha: k, mono: true });
    });
    S.txt(g, '默认只读时这 4 个工具在 tools/list 里根本不出现，调用即 E_MCP_UNKNOWN_TOOL', 1046, 634, { size: 15, color: C.dim, weight: 500, alpha: S.seg(t, 2.8, 3.3), maxW: 750 });
    S.txt(g, '没有 shell / 任意 fs / 网络 / 代码执行工具；输出标注为不可信数据', 1046, 668, { size: 15, color: C.dim, weight: 500, alpha: S.seg(t, 3.0, 3.5), maxW: 750 });

    S.callout(g, '它不直接读文件：校验、查询、试运行、影响分析、写命令，全部走 Host API', 96, 884, { size: 23, color: C.teal, alpha: S.seg(t, 3.2, 3.8) });
  },

  // ============================================================ 6.6 / 6.7 一致性
  consistency(g, t, dur, p) {
    S.bg(g);
    const stage = p.stage || 1;
    if (stage === 1) {
      S.sceneTitle(g, 'CLI、Workbench、MCP、Host API：同一输入，同一结果', 'CONSISTENCY — tests/consistency/run.js · CONSISTENCY total=18 passed=18 failed=0');

      const ends = [
        ['CLI', '--json 一次性进程', C.gold],
        ['Workbench', '本机网页工作台', C.teal],
        ['MCP Server', 'stdio 工具调用', C.violet],
        ['Host API', '直接调用', C.blue],
      ];
      ends.forEach((e, i) => {
        const k = S.seg(t, 0.25 + i * 0.16, 0.65 + i * 0.16);
        S.node(g, 96, 230 + i * 92, 280, 74, e[0], e[1], e[2], { alpha: k, mono: true, titleSize: 22, subSize: 14 });
        const ak = S.seg(t, 0.8 + i * 0.12, 1.2 + i * 0.12);
        S.arrow(g, 380, 267 + i * 92, 476, 380, { color: e[2], lw: 1.8, alpha: 0.65 * ak, progress: ak, curve: 0 });
        if (ak >= 1) S.flowDot(g, 380, 267 + i * 92, 476, 380, t, { color: e[2], speed: 0.45, offset: i * 0.23, r: 3, alpha: 0.9 });
      });

      S.panel(g, 480, 230, 620, 380, { title: '同一夹具 · 同一种子', tag: 'seed 20261227', accent: C.gold, fill: 'rgba(12,17,26,0.94)', alpha: S.seg(t, 0.9, 1.4) });
      bullets(g, 506, 322, [
        'validate · objects · table.read · query.run',
        'dry-run · explain · impact · prove · source',
        '写命令 diff 与存档字节、过期 revision、统一错误信封',
        'save migrate 迁移结果',
      ], { t, t0: 1.05, size: 18, lh: 30, maxW: 570, gap: 14, dot: C.gold });

      S.panel(g, 1200, 230, 624, 380, { title: '结果指纹逐字段比对', tag: 'CONSISTENCY', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: S.seg(t, 1.3, 1.8) });
      const ck = S.seg(t, 1.6, 2.2);
      S.txt(g, '18', 1260, 470, { size: 120, color: C.green, weight: 800, font: FONT.mono, alpha: ck });
      S.txt(g, '/ 18', 1420, 470, { size: 54, color: C.dim, weight: 700, font: FONT.mono, alpha: ck });
      S.txt(g, 'CONS-01 … CONS-18 全部通过', 1260, 526, { size: 20, color: C.ink, weight: 700, alpha: ck });
      S.txt(g, 'failed = 0', 1260, 562, { size: 17, color: C.green, weight: 600, font: FONT.mono, alpha: ck });

      S.panel(g, 96, 640, 1728, 236, { title: 'CONS-01 … CONS-18：每一项都按同输入对比四端输出', tag: '18 / 18', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: S.seg(t, 2.1, 2.6) });
      for (let i = 0; i < 18; i++) {
        const k = S.seg(t, 2.3 + i * 0.07, 2.6 + i * 0.07);
        const col = i % 9, row = Math.floor(i / 9);
        const x = 130 + col * 184, y = 720 + row * 66;
        S.fillRR(g, x, y, 164, 48, 8, S.rgba(C.green, 0.06 + 0.06 * k), S.rgba(C.green, 0.35 * k), 1.1);
        S.check(g, x + 28, y + 23, 18, C.green, k);
        S.txt(g, 'CONS-' + String(i + 1).padStart(2, '0'), x + 52, y + 30, { size: 16, color: C.ink2, weight: 600, font: FONT.mono, alpha: k });
      }

      S.callout(g, '同一份输入，从任何一扇门进来，都必须得到逐字段一致的结果', 96, 928, { size: 23, color: C.gold, alpha: S.seg(t, 3.0, 3.6) });
    } else {
      S.sceneTitle(g, '它是规则工作台，不是游戏画面编辑器', 'SCOPE — 画面和规则，本来就该分开');

      const lk = S.seg(t, 0.2, 0.7), rk = S.seg(t, 0.7, 1.2);
      S.panel(g, 96, 206, 840, 470, { title: 'Workbench = 规则工作台', tag: '是', accent: C.green, fill: 'rgba(10,16,13,0.94)', alpha: lk });
      bullets(g, 124, 306, [
        '对象树：静态表 / 存档表 / 视图 / 约束 / 操作 / 命令',
        '表数据与 SQL 风格查询编辑器',
        '命令试运行、执行差异、解释、影响、证明',
        '存档快照、校验、重放与迁移',
        '本机单用户调试台：只读默认，写操作逐次确认',
      ], { t, t0: 0.4, size: 20, lh: 34, maxW: 780, gap: 22, dot: C.green, icon: 'check' });

      S.panel(g, 984, 206, 840, 470, { title: '不是', tag: '不是', accent: C.red, fill: 'rgba(18,12,13,0.94)', alpha: rk });
      bullets(g, 1012, 306, [
        '低代码游戏制作器',
        '画面 / 场景 / 美术编辑器',
        '游戏引擎或渲染运行时',
        '多人协作平台（单用户、无认证）',
      ], { t, t0: 0.9, size: 20, lh: 34, maxW: 780, gap: 22, dot: C.red, icon: 'cross' });

      // 交界处的分界说明
      const dk = S.seg(t, 1.6, 2.2);
      if (dk > 0.01) {
        S.line(g, 960, 250, 960, 640, S.rgba(C.gold, 0.5), 2, dk);
        S.chip(g, 960, 430, '边界', C.gold, { size: 16, h: 32, padX: 12, align: 'center', alpha: dk, filled: true, fillA: 0.92 });
      }

      S.callout(g, '规则负责“怎么算”，画面负责“怎么呈现”：两件事不该写在同一个文件里', 96, 760, { size: 23, color: C.gold, alpha: S.seg(t, 2.2, 2.8) });
      S.txt(g, 'Workbench 展示的是表、规则、差异与证明 —— 全部由 Host API 返回，不在前端重算任何规则', 96, 816, { size: 18, color: C.dim, weight: 500, alpha: S.seg(t, 2.5, 3.1) });
    }
  },
};
