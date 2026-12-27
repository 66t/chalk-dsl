'use strict';
/**
 * CHALK 纪录片 · 绘制工具箱（Canvas 2D，纯函数式）
 * 设计语言：深色工作台 + 细网格 + 暖金强调 + 等宽代码 + 结构化节点图。
 */
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const W = 1920, H = 1080;

const C = {
  bg0: '#080b10', bg1: '#0b0f16', bg2: '#0f141d',
  panel: '#0f1520', panel2: '#131b27', panel3: '#18222f',
  line: '#1f2b3b', line2: '#2b3a4e',
  ink: '#ece5d6', ink2: '#c9c2b2', dim: '#93a1b5', faint: '#5f6f84', ghost: '#38465a',
  gold: '#d9a85a', gold2: '#f4d59c', goldDeep: '#8a6528',
  teal: '#4fc9b9', blue: '#6ea8ff', violet: '#a78bfa', red: '#ef6b6b', green: '#69c98c',
  orange: '#e8944a', pink: '#e0719e', cyan: '#62c8e8',
};

const FONT = {
  sans: '"Microsoft YaHei", "Noto Sans SC", sans-serif',
  serif: '"Noto Serif SC", "Noto Serif", "SimSun", serif',
  mono: '"Cascadia Code", "Consolas", "Cascadia Mono", monospace',
};

// 颜色透明
function rgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const seg = (t, a, b) => ease((t - a) / (b - a || 1e-6));
const lerp = (a, b, k) => a + (b - a) * k;
const pulse = (t, speed = 1, lo = 0, hi = 1) => lo + (hi - lo) * (0.5 + 0.5 * Math.sin(t * speed * Math.PI * 2));

// ---------------------------------------------------------------- 基础图元

function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r);
  g.closePath();
}

function fillRR(g, x, y, w, h, r, fill, stroke, lw = 1.5) {
  rr(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

function txt(g, s, x, y, o = {}) {
  const size = o.size || 26;
  g.save();
  if (o.alpha != null) g.globalAlpha *= o.alpha;
  g.font = `${o.weight || 400} ${size}px ${o.font || FONT.sans}`;
  g.fillStyle = o.color || C.ink;
  g.textAlign = o.align || 'left';
  g.textBaseline = o.baseline || 'alphabetic';
  if (o.ls) g.letterSpacing = o.ls + 'px';
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.shadowBlur || 18; }
  if (o.maxW) {
    let w = g.measureText(s).width;
    if (w > o.maxW) {
      const k = o.maxW / w;
      g.font = `${o.weight || 400} ${Math.max(10, size * k)}px ${o.font || FONT.sans}`;
    }
  }
  g.fillText(s, x, y);
  const w = g.measureText(s).width;
  g.restore();
  return w;
}

function wrap(g, s, maxW, font, size, weight) {
  g.save();
  g.font = `${weight || 400} ${size}px ${font || FONT.sans}`;
  const lines = [];
  let cur = '';
  for (const ch of String(s)) {
    if (ch === '\n') { lines.push(cur); cur = ''; continue; }
    if (g.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; }
    else cur += ch;
  }
  if (cur) lines.push(cur);
  g.restore();
  return lines;
}

function para(g, s, x, y, maxW, o = {}) {
  const lines = wrap(g, s, maxW, o.font, o.size || 24, o.weight);
  const lh = o.lineH || (o.size || 24) * 1.5;
  lines.forEach((l, i) => txt(g, l, x, y + i * lh, o));
  return lines.length * lh;
}

function chip(g, x, y, s, color, o = {}) {
  const size = o.size || 20;
  g.save();
  g.font = `${o.weight || 600} ${size}px ${o.mono ? FONT.mono : FONT.sans}`;
  const w = g.measureText(s).width + (o.padX || 18) * 2;
  const h = o.h || size + 16;
  g.restore();
  const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const alpha = o.alpha == null ? 1 : o.alpha;
  g.save(); g.globalAlpha *= alpha;
  if (o.filled) {
    fillRR(g, x0, y, w, h, o.r == null ? 8 : o.r, rgba(color, o.fillA == null ? 0.9 : o.fillA), null);
    txt(g, s, x0 + (o.padX || 18), y + h / 2 + size * 0.36, { size, color: o.ink || '#0b0f16', weight: o.weight || 700, mono: o.mono });
  } else {
    fillRR(g, x0, y, w, h, o.r == null ? 8 : o.r, rgba(color, 0.10), rgba(color, 0.55), 1.2);
    txt(g, s, x0 + (o.padX || 18), y + h / 2 + size * 0.36, { size, color: o.ink || color, weight: o.weight || 600, mono: o.mono });
  }
  g.restore();
  return w;
}

/** 场景背景（预渲染一次后缓存） */
const bgCache = {};
function bg(g, opt = {}) {
  const key = (opt.dim ? 'd' : 'n') + (opt.grid === false ? '0' : '1');
  if (!bgCache[key]) {
    const c = createCanvas(W, H);
    const b = c.getContext('2d');
    const grd = b.createLinearGradient(0, 0, W, H);
    grd.addColorStop(0, opt.dim ? '#070a0e' : '#0a0e15');
    grd.addColorStop(0.55, '#0a0e15');
    grd.addColorStop(1, opt.dim ? '#080b10' : '#0c1119');
    b.fillStyle = grd; b.fillRect(0, 0, W, H);
    // 细网格
    if (opt.grid !== false) {
      b.strokeStyle = 'rgba(255,255,255,0.028)'; b.lineWidth = 1;
      for (let x = 0; x <= W; x += 48) { b.beginPath(); b.moveTo(x + 0.5, 0); b.lineTo(x + 0.5, H); b.stroke(); }
      for (let y = 0; y <= H; y += 48) { b.beginPath(); b.moveTo(0, y + 0.5); b.lineTo(W, y + 0.5); b.stroke(); }
      b.strokeStyle = 'rgba(255,255,255,0.045)';
      for (let x = 0; x <= W; x += 240) { b.beginPath(); b.moveTo(x + 0.5, 0); b.lineTo(x + 0.5, H); b.stroke(); }
      for (let y = 0; y <= H; y += 240) { b.beginPath(); b.moveTo(0, y + 0.5); b.lineTo(W, y + 0.5); b.stroke(); }
    }
    // 暖金与冷蓝的极淡光晕
    let rg = b.createRadialGradient(W * 0.18, H * 0.1, 0, W * 0.18, H * 0.1, W * 0.6);
    rg.addColorStop(0, 'rgba(217,168,90,0.055)'); rg.addColorStop(1, 'rgba(217,168,90,0)');
    b.fillStyle = rg; b.fillRect(0, 0, W, H);
    rg = b.createRadialGradient(W * 0.86, H * 0.88, 0, W * 0.86, H * 0.88, W * 0.55);
    rg.addColorStop(0, 'rgba(88,132,200,0.05)'); rg.addColorStop(1, 'rgba(88,132,200,0)');
    b.fillStyle = rg; b.fillRect(0, 0, W, H);
    // 暗角
    rg = b.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.42)');
    b.fillStyle = rg; b.fillRect(0, 0, W, H);
    bgCache[key] = c;
  }
  g.drawImage(bgCache[key], 0, 0);
}

// ---------------------------------------------------------------- 面板 / 节点

/** 面板：返回内部内容矩形 */
function panel(g, x, y, w, h, o = {}) {
  const accent = o.accent || C.gold;
  const alpha = o.alpha == null ? 1 : o.alpha;
  g.save(); g.globalAlpha *= alpha;
  if (o.glow) { g.shadowColor = rgba(accent, o.glowA || 0.35); g.shadowBlur = o.glow; }
  fillRR(g, x, y, w, h, o.r == null ? 12 : o.r, o.fill || rgba(C.panel, 0.92), o.border || rgba(accent, o.borderA == null ? 0.35 : o.borderA), o.lw || 1.4);
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  // 顶部细线
  g.save(); rr(g, x, y, w, h, o.r == null ? 12 : o.r); g.clip();
  const lg = g.createLinearGradient(x, 0, x + w, 0);
  lg.addColorStop(0, rgba(accent, 0.75)); lg.addColorStop(0.5, rgba(accent, 0.12)); lg.addColorStop(1, rgba(accent, 0));
  g.fillStyle = lg; g.fillRect(x, y, w, 2.5);
  g.restore();
  let top = y;
  if (o.title || o.tag) {
    const th = o.headH || 46;
    txt(g, o.title || '', x + 20, y + th * 0.64, { size: o.titleSize || 20, color: o.titleColor || accent, weight: 700, mono: o.titleMono });
    if (o.tag) chip(g, x + w - 16, y + th * 0.5 - 14, o.tag, o.tagColor || accent, { size: 15, h: 28, padX: 12, align: 'right', alpha: 0.95 });
    g.strokeStyle = rgba(accent, 0.16); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 1, y + th + 0.5); g.lineTo(x + w - 1, y + th + 0.5); g.stroke();
    top = y + th;
  }
  g.restore();
  return { x, y: top, w, h: y + h - top, cx: x + w / 2, cy: top + (y + h - top) / 2, right: x + w, bottom: y + h };
}

/** 节点盒 */
function node(g, x, y, w, h, title, sub, color, o = {}) {
  const alpha = o.alpha == null ? 1 : o.alpha;
  if (alpha <= 0.01) return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
  g.save(); g.globalAlpha *= alpha;
  if (o.glow) { g.shadowColor = rgba(color, 0.45); g.shadowBlur = o.glow; }
  fillRR(g, x, y, w, h, o.r == null ? 10 : o.r, o.fill || rgba(C.panel2, 0.95), rgba(color, o.borderA == null ? 0.6 : o.borderA), o.lw || 1.6);
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  if (o.bar !== false) { g.fillStyle = rgba(color, 0.9); g.fillRect(x, y + 10, 3, h - 20); }
  g.restore();
  const cx = x + w / 2, cy = y + h / 2;
  if (sub) {
    txt(g, title, cx, cy - (o.titleSize || 23) * 0.18, { size: o.titleSize || 23, color: o.titleColor || C.ink, weight: 700, align: 'center', alpha, maxW: w - 20, mono: o.mono });
    txt(g, sub, cx, cy + (o.subSize || 16) * 1.15, { size: o.subSize || 16, color: o.subColor || color, weight: 500, align: 'center', alpha: alpha * 0.95, maxW: w - 16, mono: o.subMono });
  } else {
    txt(g, title, cx, cy + (o.titleSize || 23) * 0.36, { size: o.titleSize || 23, color: o.titleColor || C.ink, weight: 700, align: 'center', alpha, maxW: w - 20, mono: o.mono });
  }
  return { x, y, w, h, cx, cy, right: x + w, bottom: y + h };
}

/** 箭头（直线或二次曲线），progress 0..1 控制生长，phase 控制流动虚线 */
function arrow(g, x1, y1, x2, y2, o = {}) {
  const color = o.color || C.gold;
  const alpha = o.alpha == null ? 1 : o.alpha;
  const prog = o.progress == null ? 1 : clamp(o.progress);
  if (prog <= 0.001 || alpha <= 0.01) return;
  const curve = o.curve || 0;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const cxp = mx + nx * curve, cyp = my + ny * curve;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color; g.lineWidth = o.lw || 2; g.lineCap = 'round';
  if (o.dash) g.setLineDash(o.dash);
  if (o.dash && o.phase != null) g.lineDashOffset = -o.phase;
  const steps = 24;
  g.beginPath();
  g.moveTo(x1, y1);
  const endK = prog;
  let ex = x1, ey = y1, pdx = dx, pdy = dy;
  for (let i = 1; i <= steps; i++) {
    const k = (i / steps) * endK;
    const px = (1 - k) * (1 - k) * x1 + 2 * (1 - k) * k * cxp + k * k * x2;
    const py = (1 - k) * (1 - k) * y1 + 2 * (1 - k) * k * cyp + k * k * y2;
    g.lineTo(px, py);
    if (i > 1) { pdx = px - ex; pdy = py - ey; }
    ex = px; ey = py;
  }
  g.stroke();
  g.setLineDash([]);
  if (o.head !== false && prog > 0.6) {
    const ang = Math.atan2(pdy, pdx);
    const hl = o.headSize || 11;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(ex + Math.cos(ang) * 2, ey + Math.sin(ang) * 2);
    g.lineTo(ex - Math.cos(ang - 0.42) * hl, ey - Math.sin(ang - 0.42) * hl);
    g.lineTo(ex - Math.cos(ang + 0.42) * hl, ey - Math.sin(ang + 0.42) * hl);
    g.closePath(); g.fill();
  }
  g.restore();
}

/** 沿箭头流动的光点 */
function flowDot(g, x1, y1, x2, y2, t, o = {}) {
  const color = o.color || C.gold;
  const speed = o.speed || 0.6;
  const k = ((t * speed + (o.offset || 0)) % 1);
  const fade = Math.sin(Math.PI * k);
  const px = lerp(x1, x2, k), py = lerp(y1, y2, k);
  g.save();
  g.globalAlpha *= (o.alpha == null ? 1 : o.alpha) * fade;
  g.shadowColor = color; g.shadowBlur = 14;
  g.fillStyle = color;
  g.beginPath(); g.arc(px, py, o.r || 4, 0, Math.PI * 2); g.fill();
  g.restore();
}

function line(g, x1, y1, x2, y2, color, lw = 1.2, alpha = 1) {
  g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineWidth = lw;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore();
}

// ---------------------------------------------------------------- 代码高亮

const KW = new Set(['TABLE', 'SAVE', 'TYPE', 'ENUM', 'KEY', 'PRIMARY', 'RULE', 'CONSTRAINT', 'OPERATION', 'COMMAND',
  'REQUIRES', 'WHERE', 'EFFECTS', 'SELECT', 'DISTINCT', 'FROM', 'JOIN', 'ON', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT',
  'AS', 'NOT', 'EXISTS', 'IN', 'AND', 'OR', 'GROUP', 'HAVING', 'UNION', 'VIEW', 'CONTENT', 'PACK', 'VERSION', 'MODULE',
  'IMPORT', 'EXPORT', 'TEMPLATE', 'APPLY', 'BEGIN', 'END', 'add', 'del', 'set']);
const TYPES = new Set(['Int', 'Float', 'String', 'Bool', 'true', 'false']);
const TOKCOL = { kw: '#e7b56b', type: '#5fd0c0', str: '#a6d98a', num: '#e99a5b', com: '#63748a', fn: '#84b6ff', sym: '#9aa8bb', id: '#e6dfd0', enum: '#e58ab0', anon: '#7d8ca0' };

function tokenizeLine(line /* , lang */) {
  const out = [];
  let i = 0;
  const n = line.length;
  while (i < n) {
    const ch = line[i];
    if (ch === ' ' || ch === '\t') { let j = i; while (j < n && (line[j] === ' ' || line[j] === '\t')) j++; out.push({ t: line.slice(i, j), c: 'ws' }); i = j; continue; }
    if (ch === '#' || (ch === '/' && line[i + 1] === '/') || (ch === '-' && line[i + 1] === '-' && (line[i + 2] === ' ' || line[i + 2] === '-' || line[i + 2] == null))) {
      out.push({ t: line.slice(i), c: 'com' }); break;
    }
    if (ch === '"') {
      let j = i + 1; while (j < n && line[j] !== '"') { if (line[j] === '\\') j++; j++; }
      j = Math.min(n, j + 1); out.push({ t: line.slice(i, j), c: 'str' }); i = j; continue;
    }
    if (ch === '@') {
      let j = i + 1; while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
      out.push({ t: line.slice(i, j), c: 'enum' }); i = j; continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i; while (j < n && /[0-9._]/.test(line[j])) j++;
      out.push({ t: line.slice(i, j), c: 'num' }); i = j; continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i; while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
      const w = line.slice(i, j);
      let c = 'id';
      if (KW.has(w)) c = 'kw';
      else if (TYPES.has(w)) c = 'type';
      else if (w === '_') c = 'anon';
      else if (/^[A-Z]/.test(w)) c = 'fn';
      out.push({ t: w, c }); i = j; continue;
    }
    const two = line.slice(i, i + 2);
    if (['->', '<>', '<=', '>=', '==', '!='].includes(two)) { out.push({ t: two, c: 'sym' }); i += 2; continue; }
    out.push({ t: ch, c: 'sym' }); i++;
  }
  return out;
}

/**
 * 代码面板。
 * o.highlight: [行下标...] 高亮的行；o.hlAlpha 0..1 控制高亮强度；o.reveal: 已显示的行数（可为小数，打字机）
 * o.dimLines: Set/数组，变暗的行；o.mark: [{line, from, to, color}] 行内高亮片段（按字符列）
 */
function codeBox(g, x, y, w, h, code, o = {}) {
  const accent = o.accent || C.gold;
  const size = o.size || 21;
  const lh = o.lineH || Math.round(size * 1.62);
  const p = panel(g, x, y, w, h, { title: o.title, tag: o.tag, accent, alpha: o.alpha, headH: o.headH || 42, fill: o.fill || 'rgba(10,14,21,0.94)', borderA: o.borderA });
  const lines = Array.isArray(code) ? code : String(code || '').split('\n');
  const numW = o.noLine ? 0 : 46;
  const padX = o.padX || 20;
  const innerX = x + padX + numW;
  const innerW = w - padX * 2 - numW;
  const top = p.y + (o.padTop || 12);
  const maxLines = Math.floor((p.y + p.h - top - 6) / lh);
  const startLine = o.startLine || 0;
  const reveal = o.reveal == null ? lines.length : o.reveal;
  g.save();
  g.beginPath(); g.rect(x + 2, p.y, w - 4, p.h); g.clip();
  g.font = `500 ${size}px ${FONT.mono}`;
  const chW = g.measureText('M').width;
  for (let li = 0; li < Math.min(lines.length, maxLines); li++) {
    const lineNo = li + startLine;
    const line = lines[li];
    const ly = top + li * lh + size;
    let a = clamp(reveal - li);
    if (a <= 0) break;
    const dim = o.dimLines && (o.dimLines.includes(li));
    // 行高亮
    if (o.highlight && o.highlight.includes(li)) {
      const ha = (o.hlAlpha == null ? 1 : o.hlAlpha);
      fillRR(g, x + 8, ly - size - 4, w - 16, lh - 2, 6, rgba(o.hlColor || accent, 0.14 * ha), rgba(o.hlColor || accent, 0.38 * ha), 1);
    }
    if (o.activeLine === li) {
      fillRR(g, x + 8, ly - size - 4, w - 16, lh - 2, 6, rgba(accent, 0.07), null);
    }
    if (!o.noLine) txt(g, String(lineNo + 1).padStart(2, ' '), x + padX - 6, ly, { size: size - 3, color: C.ghost, font: FONT.mono, weight: 500, alpha: a });
    const toks = tokenizeLine(line);
    let ci = 0;
    let px = innerX;
    g.save();
    g.beginPath(); g.rect(innerX - 4, ly - size - 4, innerW + 8, lh); g.clip();
    for (const tk of toks) {
      const col = dim ? C.ghost : (TOKCOL[tk.c] || TOKCOL.id);
      g.globalAlpha = a * (o.alpha == null ? 1 : o.alpha) * (dim ? 0.6 : 1);
      g.fillStyle = col;
      if (tk.c === 'com') { g.font = `italic 500 ${size}px ${FONT.mono}`; }
      else g.font = `${tk.c === 'kw' || tk.c === 'type' ? 700 : 500} ${size}px ${FONT.mono}`;
      // 行内片段高亮
      if (o.mark) {
        for (const m of o.mark) {
          if (m.line !== li) continue;
          const from = m.from, to = m.to == null ? from + 1 : m.to;
          if (ci >= from && ci < to) {
            g.save();
            g.fillStyle = rgba(m.color || C.gold, 0.26 * (m.alpha == null ? 1 : m.alpha));
            g.fillRect(px + (m.flash ? Math.sin(m.flash * 8) * 2 : 0), ly - size - 2, g.measureText(tk.t).width, lh - 2);
            g.restore();
          }
        }
      }
      g.fillText(tk.t, px, ly);
      px += g.measureText(tk.t).width;
      ci += tk.t.length;
    }
    g.restore();
    // 光标
    if (o.caret === li && reveal > li) {
      const k = reveal - li;
      const cxp = innerX + Math.min(px - innerX, innerW) * Math.min(1, k);
      g.fillStyle = rgba(accent, 0.9); g.fillRect(cxp + 2, ly - size - 1, 2.5, size + 4);
    }
  }
  g.restore();
  return p;
}

/** 终端面板：lines = [{t:'...', c:'dim'|'ok'|'err'|'cmd'|'out'}] 或字符串；typed: 已打字数 */
function termBox(g, x, y, w, h, lines, o = {}) {
  const accent = o.accent || C.teal;
  const size = o.size || 21;
  const lh = o.lineH || Math.round(size * 1.55);
  const p = panel(g, x, y, w, h, { title: o.title || 'terminal', tag: o.tag, accent, headH: o.headH || 40, alpha: o.alpha, fill: 'rgba(6,9,14,0.96)', borderA: 0.35 });
  const top = p.y + 12;
  const visible = o.visible == null ? lines.length : o.visible;
  const padX = 20;
  g.save();
  g.beginPath(); g.rect(x + 2, p.y, w - 4, p.h); g.clip();
  let budget = o.typed == null ? Infinity : o.typed;
  for (let i = 0; i < lines.length && i < visible; i++) {
    const ln = lines[i];
    const str = typeof ln === 'string' ? ln : ln.t;
    const c = typeof ln === 'string' ? C.ink2 : (ln.c || C.ink2);
    const ly = top + i * lh + size;
    if (ly > p.y + p.h - 4) break;
    let show = str;
    if (budget !== Infinity) {
      if (budget <= 0) break;
      show = str.slice(0, Math.ceil(budget));
      budget -= str.length;
    }
    if (ln.c === 'cmd' || ln.c === 'out' || ln.c === 'ok' || ln.c === 'dim' || ln.c === 'err') {
      const color = ln.c === 'ok' ? C.green : ln.c === 'err' ? C.red : ln.c === 'dim' ? C.faint : ln.c === 'cmd' ? C.ink : C.ink2;
      txt(g, show, x + padX, ly, { size, color, font: FONT.mono, weight: ln.c === 'cmd' ? 600 : 500 });
    } else {
      txt(g, show, x + padX, ly, { size, color: c, font: FONT.mono, weight: 500 });
    }
  }
  // 光标
  if (o.caret) {
    const li = Math.max(0, Math.min(lines.length - 1, visible - 1));
    const ln = lines[li];
    const str = typeof ln === 'string' ? ln : ln.t;
    const ly = top + li * lh + size;
    g.font = `500 ${size}px ${FONT.mono}`;
    const cxp = x + padX + g.measureText(str).width + 4;
    g.fillStyle = rgba(accent, 0.9); g.fillRect(cxp, ly - size, size * 0.55, size + 2);
  }
  g.restore();
  return p;
}

/**
 * 数据表。cols:[{k,type}] ; rows: [[...]]；o.colW 数组或自动；o.reveal 已显示行数；o.hlRow 高亮行；o.delta 行变化标记
 */
function tableBox(g, x, y, w, cols, rows, o = {}) {
  const accent = o.accent || C.blue;
  const size = o.size || 20;
  const hdr = o.hdrH || 38;
  const rowH = o.rowH || 36;
  const p = panel(g, x, y, w, (o.h || 0) || (hdr + 12 + rows.length * rowH + 26), { title: o.title, tag: o.tag, accent, headH: o.headH || 40, alpha: o.alpha, fill: o.fill || 'rgba(12,17,26,0.94)', borderA: 0.4 });
  const table = o.tableName;
  const cw = o.colW || (w - 24) / Math.max(1, cols.length);
  const cwArr = Array.isArray(cw) ? cw : cols.map(() => cw);
  const x0 = x + 12;
  let yy = p.y + 8;
  // 表头
  let cx = x0;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const label = c.label || c.k || c;
    txt(g, label, cx + 10, yy + hdr - 12, { size: size - 2, color: accent, weight: 700, font: FONT.mono });
    if (c.type) txt(g, c.type, cx + 10, yy + hdr - 12 + 0, { size: 1, color: 'rgba(0,0,0,0)' }); // 占位（类型由 tag 显示）
    cx += cwArr[i];
  }
  line(g, x + 10, yy + hdr + 0.5, x + w - 10, yy + hdr + 0.5, rgba(accent, 0.25), 1);
  yy += hdr + 4;
  const reveal = o.reveal == null ? rows.length : o.reveal;
  for (let r = 0; r < rows.length; r++) {
    const a = clamp(reveal - r);
    if (a <= 0) break;
    const ry = yy + r * rowH;
    if (o.hlRow === r) fillRR(g, x + 8, ry - 2, w - 16, rowH - 2, 6, rgba(o.hlColor || accent, 0.16), rgba(o.hlColor || accent, 0.42), 1);
    if (o.rowColor && o.rowColor[r]) fillRR(g, x + 8, ry - 2, w - 16, rowH - 2, 6, rgba(o.rowColor[r], 0.12), null);
    let px = x0;
    g.save();
    g.beginPath(); g.rect(x + 4, ry - 2, w - 8, rowH); g.clip();
    g.globalAlpha *= a;
    for (let i = 0; i < cols.length; i++) {
      const v = rows[r][i];
      const s = v == null ? '—' : String(v);
      const isNum = typeof v === 'number';
      txt(g, s, px + 10, ry + rowH - 12, { size, color: o.cellColor || (isNum ? C.gold2 : C.ink), font: FONT.mono, weight: 500 });
      px += cwArr[i];
    }
    g.restore();
  }
  return { ...p, rowsBottom: yy + Math.min(rows.length, reveal) * rowH };
}

// ---------------------------------------------------------------- 标题栏 / 字幕 / 转场

/** 场景页眉 + 进度 + 页脚小字。ctx:{tl, beat, gi(全局时间), chapter} */
function chrome(g, ctx) {
  const { tl, beat, gt } = ctx;
  const ch = tl.chapters.find(c => c.id === beat.ch) || tl.chapters[0];
  const total = tl.meta.total;
  const prog = clamp(gt / total);
  // 顶部进度线
  g.save();
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 0, W, 2);
  const lg = g.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, '#8a6528'); lg.addColorStop(0.6, '#d9a85a'); lg.addColorStop(1, '#f4d59c');
  g.fillStyle = lg; g.fillRect(0, 0, W * prog, 2.5);
  g.restore();
  // 页眉底
  const hg = g.createLinearGradient(0, 0, 0, 96);
  hg.addColorStop(0, 'rgba(8,11,16,0.88)'); hg.addColorStop(1, 'rgba(8,11,16,0)');
  g.fillStyle = hg; g.fillRect(0, 0, W, 96);
  // 左：品牌
  txt(g, 'CHALK', 72, 54, { size: 24, color: C.gold, weight: 800, font: FONT.mono, ls: 6 });
  const bw = 24 * 4.35 + 6 * 4;
  line(g, 72 + bw + 14, 34, 72 + bw + 14, 58, C.ghost, 1.2);
  txt(g, ch.no + ' / ' + ch.title, 72 + bw + 32, 45, { size: 22, color: C.ink, weight: 700 });
  txt(g, ch.en, 72 + bw + 32, 67, { size: 12, color: C.faint, weight: 700, ls: 3, font: FONT.mono });
  // 右：时间码
  const mm = String(Math.floor(gt / 60)).padStart(2, '0');
  const ss = String(Math.floor(gt % 60)).padStart(2, '0');
  const tm = String(Math.floor(total / 60)).padStart(2, '0');
  const ts = String(Math.floor(total % 60)).padStart(2, '0');
  txt(g, mm + ':' + ss, W - 72, 48, { size: 24, color: C.ink2, weight: 600, font: FONT.mono, align: 'right' });
  txt(g, '/ ' + tm + ':' + ts, W - 72 - 108, 48, { size: 18, color: C.faint, weight: 500, font: FONT.mono, align: 'right' });
  // 右侧章节刻度
  tl.chapters.forEach((c, i) => {
    const on = c.id === ch.id;
    const x = W - 72 - 200 + i * 26;
    g.fillStyle = on ? C.gold : 'rgba(255,255,255,0.14)';
    g.fillRect(x, 62, 18, on ? 3 : 2);
  });
  // 页脚
  line(g, 72, 1012, W - 72, 1012, 'rgba(255,255,255,0.06)', 1);
  txt(g, '重新思考游戏开发 · 一种面向游戏规则的声明式语言', 72, 1044, { size: 15, color: C.faint, weight: 500 });
  txt(g, 'DRPG / CHALK · 2026', W - 72, 1044, { size: 14, color: C.faint, weight: 500, font: FONT.mono, align: 'right', ls: 1 });
}

/** 字幕：按 beat.caps 显示当前句，居中，带柔和暗底 */
function caption(g, beat, t) {
  let cur = beat.caps.find(c => t >= c.start - 0.05 && t < c.end + 0.12);
  if (!cur) return;
  if (t > beat.narrEnd + 0.2) return;
  const a = Math.min(seg(t, cur.start - 0.05, cur.start + 0.18), 1 - seg(t, cur.end - 0.12, cur.end + 0.05));
  if (a <= 0.01) return;
  const text = cur.text;
  g.save();
  g.globalAlpha *= a;
  g.font = `500 31px ${FONT.sans}`;
  const tw = g.measureText(text).width;
  const cx = W / 2;
  // 暗底条
  const bgW = Math.min(W - 160, tw + 70);
  const grd = g.createLinearGradient(cx - bgW / 2, 0, cx + bgW / 2, 0);
  grd.addColorStop(0, 'rgba(6,9,14,0)'); grd.addColorStop(0.12, 'rgba(6,9,14,0.72)'); grd.addColorStop(0.88, 'rgba(6,9,14,0.72)'); grd.addColorStop(1, 'rgba(6,9,14,0)');
  g.fillStyle = grd; g.fillRect(cx - bgW / 2, 962, bgW, 50);
  g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 10; g.shadowOffsetY = 2;
  txt(g, text, cx, 1000, { size: 31, color: '#f3ede0', weight: 500, align: 'center' });
  g.restore();
}

function transition(g, gt, chapterStart, chapterEnd, chapterPrevEnd) {
  // 章首 0.45s 淡入 / 章尾 0.4s 淡出
  let a = 0;
  if (gt < chapterStart + 0.45) a = 1 - seg(gt, chapterStart, chapterStart + 0.45);
  if (gt > chapterEnd - 0.4) a = Math.max(a, seg(gt, chapterEnd - 0.4, chapterEnd));
  if (a > 0.002) { g.save(); g.fillStyle = `rgba(5,7,10,${clamp(a)})`; g.fillRect(0, 0, W, H); g.restore(); }
}

// ---------------------------------------------------------------- 公共小部件

/** 场景标题（左上角，大标题 + 细金线 + 英文小注） */
function sceneTitle(g, main, sub, o = {}) {
  const x = o.x || 96, y = o.y || 150;
  const a = o.alpha == null ? 1 : o.alpha;
  g.save(); g.globalAlpha *= a;
  txt(g, main, x, y, { size: o.size || 42, color: C.ink, weight: 800 });
  if (sub) txt(g, sub, x + (o.dx || 0), y + 30, { size: 17, color: o.color || C.gold, weight: 600, ls: 2, font: FONT.mono });
  g.fillStyle = rgba(o.color || C.gold, 0.85); g.fillRect(x, y + (sub ? 44 : 14), 54, 3);
  g.restore();
}

/** 结论条：底部/顶部的短句强调 */
function callout(g, s, x, y, o = {}) {
  const size = o.size || 26;
  const color = o.color || C.gold;
  g.save(); g.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
  g.font = `${o.weight || 700} ${size}px ${FONT.sans}`;
  const w = g.measureText(s).width;
  const px = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  if (o.pill !== false) {
    fillRR(g, px - 22, y - size - 6, w + 44, size + 26, 10, rgba(color, 0.10), rgba(color, 0.35), 1.2);
    g.fillStyle = color; g.fillRect(px - 22, y - size - 6, 4, size + 26);
  }
  txt(g, s, px, y + 6, { size, color: o.ink || C.ink, weight: o.weight || 700 });
  g.restore();
  return w;
}

/** 大数字 + 小注 */
function stat(g, x, y, num, label, color, o = {}) {
  txt(g, String(num), x, y, { size: o.numSize || 54, color: o.color || color, weight: 800, font: FONT.mono, align: o.align || 'left' });
  if (label) txt(g, label, x, y + 28, { size: o.labelSize || 17, color: C.dim, weight: 500, align: o.align || 'left' });
}

/** 复选框 / 勾 / 叉 的小图标 */
function check(g, x, y, s, color, alpha = 1) {
  g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineWidth = s * 0.18; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - s * 0.42, y + s * 0.02); g.lineTo(x - s * 0.1, y + s * 0.34); g.lineTo(x + s * 0.46, y - s * 0.34); g.stroke(); g.restore();
}
function cross(g, x, y, s, color, alpha = 1) {
  g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineWidth = s * 0.18; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.36); g.lineTo(x + s * 0.36, y + s * 0.36);
  g.moveTo(x + s * 0.36, y - s * 0.36); g.lineTo(x - s * 0.36, y + s * 0.36); g.stroke(); g.restore();
}

/** 盾牌 */
function shield(g, cx, cy, s, color, alpha = 1, fillA = 0.16) {
  g.save(); g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(cx, cy - s * 0.55);
  g.lineTo(cx + s * 0.46, cy - s * 0.36);
  g.lineTo(cx + s * 0.46, cy + s * 0.06);
  g.quadraticCurveTo(cx + s * 0.42, cy + s * 0.42, cx, cy + s * 0.62);
  g.quadraticCurveTo(cx - s * 0.42, cy + s * 0.42, cx - s * 0.46, cy + s * 0.06);
  g.lineTo(cx - s * 0.46, cy - s * 0.36);
  g.closePath();
  g.fillStyle = rgba(color, fillA); g.fill();
  g.strokeStyle = color; g.lineWidth = 2.2; g.stroke();
  g.restore();
}

/** 进度条（HP / MP / 预算） */
function bar(g, x, y, w, h, frac, color, o = {}) {
  const a = o.alpha == null ? 1 : o.alpha;
  fillRR(g, x, y, w, h, h / 2, 'rgba(255,255,255,0.07)', rgba(color, 0.3), 1);
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 0.5) {
    g.save(); g.globalAlpha *= a;
    const lg = g.createLinearGradient(x, 0, x + w, 0);
    lg.addColorStop(0, rgba(color, 0.55)); lg.addColorStop(1, color);
    fillRR(g, x + 2, y + 2, fw, h - 4, (h - 4) / 2, lg, null);
    g.restore();
  }
}

/** 小圆点 */
function dot(g, x, y, r, color, alpha = 1, glow = 0) {
  g.save(); g.globalAlpha *= alpha;
  if (glow) { g.shadowColor = color; g.shadowBlur = glow; }
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore();
}

// ---------------------------------------------------------------- 资源

const imageCache = new Map();
async function loadImageCached(p) {
  if (!imageCache.has(p)) imageCache.set(p, await loadImage(p));
  return imageCache.get(p);
}

/** 把一张图片按 cover/contain 画进矩形，带圆角（未加载时占位） */
function drawImageFit(g, img, x, y, w, h, o = {}) {
  if (!img) { fillRR(g, x, y, w, h, 8, 'rgba(255,255,255,0.04)', C.line); return; }
  const mode = o.mode || 'cover';
  const ia = img.width / img.height, ra = w / h;
  let sw = img.width, sh = img.height, sx = 0, sy = 0;
  if (mode === 'cover') {
    if (ia > ra) { sw = img.height * ra; sx = (img.width - sw) * (o.fx == null ? 0.5 : o.fx); }
    else { sh = img.width / ra; sy = (img.height - sh) * (o.fy == null ? 0 : o.fy); }
  }
  g.save(); g.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
  if (o.r != null) { rr(g, x, y, w, h, o.r); g.clip(); }
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  g.restore();
}

module.exports = {
  W, H, C, FONT, rgba, clamp, ease, seg, lerp, pulse,
  rr, fillRR, txt, wrap, para, chip, bg, panel, node, arrow, flowDot, line,
  tokenizeLine, codeBox, termBox, tableBox, chrome, caption, transition,
  sceneTitle, callout, stat, check, cross, shield, bar, dot,
  loadImageCached, drawImageFit,
};
