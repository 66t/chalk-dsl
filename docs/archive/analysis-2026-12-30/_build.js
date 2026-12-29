#!/usr/bin/env node
'use strict';

/**
 * 将 analysis/*.md 渲染为自包含 HTML（套用深度项目分析模板的样式与脚本）。
 * 用法：node analysis/_build.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const TEMPLATE = path.join(process.env.USERPROFILE || process.env.HOME, '.workbuddy', 'skills', 'deep-project-analysis', 'assets', 'report-template.html');

const REPORTS = [
  {
    md: 'CHALK架构实现分析.md',
    html: 'CHALK架构实现分析.html',
    brandMark: 'ARCH',
    brandTitle: 'CHALK 架构实现分析',
    brandSub: '分层 · 数据流 · 校验 · 进度',
    kicker: 'Deep Project Analysis · 架构实现分析',
    h1: 'CHALK 架构实现分析（含 0.2 进度盘点）',
    subtitle: '代码是怎么组织的、为什么这么组织、数据怎么流；截至 2026-12-30 的项目进度与未闭环项。',
    chips: [
      ['分析对象', 'CHALK 仓库 @ 1935803 + 未提交工作区'],
      ['范围', 'src/ · workbench/ · plugins/ · prototypes/ · tests/'],
      ['方法', '逐层读码 + 本次实跑回归'],
    ],
    conclusion: 'CHALK 是「语言前端 → 内存模型 → 直解运行时 → 持久化 → 单一 Host API → 三端适配」的单向分层系统，本次复跑 20/20 全绿；0.2 的 M0/M1 完成、M2 卡在 F-5 真实用户（0/2）、F-8 未做；12-29 晚新提的「五种游戏 + IF/ELSE」方向校正尚无 01–08 响应文档。',
    footerLeft: 'CHALK 架构实现分析 · analysis/CHALK架构实现分析.md',
    footerLinks: '<a href="CHALK架构演化分析.html">演化分析</a> · <a href="CHALK第一性原理与设计巧思分析.html">第一性原理与设计巧思</a>',
  },
  {
    md: 'CHALK架构演化分析.md',
    html: 'CHALK架构演化分析.html',
    brandMark: 'EVOL',
    brandTitle: 'CHALK 架构演化分析',
    brandSub: '49 提交 · 4 次重心切换',
    kicker: 'Deep Project Analysis · 演化分析',
    h1: 'CHALK 架构演化分析',
    subtitle: '从 49 个提交还原：工程冲刺 → 版本重定基 → 0.2 双线计划 → 语言表达力再校正。',
    chips: [
      ['分析对象', 'CHALK 仓库 · 2026-12-27 → 2026-12-29'],
      ['范围', '49 提交 + 工作区未提交改动'],
      ['方法', '全量 git log + 关键提交逐文件'],
    ],
    conclusion: '三天里项目没有推倒重写代码，但四次改写了对「什么算完成」的定义：从测试绿 → 可复跑 → 权威口径唯一 → 有外部证据 → 能被真实设计者用来写不同游戏；当前处于 ADR-0024「0.2 不增语法」与负责人「要能写五种游戏」的张力点。',
    footerLeft: 'CHALK 架构演化分析 · analysis/CHALK架构演化分析.md',
    footerLinks: '<a href="CHALK架构实现分析.html">架构实现分析</a> · <a href="CHALK第一性原理与设计巧思分析.html">第一性原理与设计巧思</a>',
  },
  {
    md: 'CHALK第一性原理与设计巧思分析.md',
    html: 'CHALK第一性原理与设计巧思分析.html',
    brandMark: 'IDEA',
    brandTitle: 'CHALK 第一性原理与巧思',
    brandSub: '三条基本事实 + 14 项设计巧思',
    kicker: 'Deep Project Analysis · 第一性原理与设计巧思',
    h1: 'CHALK 第一性原理与设计巧思分析',
    subtitle: '回到不可再分的基本事实，再推导哪些设计是必然的，并直面代价与边界。',
    chips: [
      ['分析对象', 'CHALK 仓库 @ 1935803 + 未提交工作区'],
      ['范围', '语言前端 · 求值内核 · 事务 · 持久化 · 协议'],
      ['方法', '事实 → 设计推导 + 代码巧思映射'],
    ],
    conclusion: '根本问题是「让设计者只声明游戏规则，而同一份声明仍能被人、AI 与解释器以唯一确定、可回滚、可重放、可跨版本的方式读懂和执行」。工程面（F2/F3）兑现度很高；人因面（F1：可读、能表达不同游戏）只完成了一半——这是下一阶段最该投入的方向。',
    footerLeft: 'CHALK 第一性原理与设计巧思分析 · analysis/CHALK第一性原理与设计巧思分析.md',
    footerLinks: '<a href="CHALK架构实现分析.html">架构实现分析</a> · <a href="CHALK架构演化分析.html">演化分析</a>',
  },
];

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s) {
  let out = esc(s);
  out = out.replace(/`([^`]+)`/g, (m, c) => '<code>' + c + '</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => '<a href="' + u + '">' + t + '</a>');
  return out;
}

function parseTableRow(line) {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '`') { inCode = !inCode; cur += ch; continue; }
    if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

const SPECIAL = /^(#{2,4} |```|>|\||- |\d+\. |---\s*$)/;

function convert(mdBody, report) {
  const lines = mdBody.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let secNo = 0;
  let inCard = false;
  let inClever = false;
  let inList = null; // 'ul' | 'ol'
  let para = [];

  function flushPara() {
    if (para.length) {
      out.push('<p>' + inline(para.join(' ')) + '</p>');
      para = [];
    }
  }
  function closeList() {
    if (inList) { out.push('</' + inList + '>'); inList = null; }
  }
  function closeCard() {
    if (inCard) { closeList(); flushPara(); out.push('</div></div>'); inCard = false; }
  }
  function closeClever() {
    closeCard();
    if (inClever) { out.push('</div>'); inClever = false; }
  }
  let sectionOpen = false;
  function closeSection() {
    closeClever();
    if (sectionOpen) { out.push('</section>'); sectionOpen = false; }
  }

  while (i < lines.length) {
    let line = lines[i];

    // 跳过 Markdown 元信息（第一个 --- 之前已由调用方裁掉）
    if (/^```/.test(line)) {
      flushPara(); closeList();
      const info = line.slice(3).trim();
      const raw = /\braw\b/.test(info);
      const langMatch = info.match(/^([a-zA-Z0-9_-]+)/);
      const lang = langMatch && langMatch[1] !== 'raw' ? langMatch[1] : 'text';
      const titleMatch = info.match(/title=(.+)$/);
      const title = titleMatch ? titleMatch[1].trim() : '';
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++; // closing fence
      if (raw) { out.push(buf.join('\n')); continue; }
      out.push('<div class="codebox"><div class="bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="fname">' + esc(title || lang) + '</span></div><pre><code data-lang="' + esc(lang) + '">' + esc(buf.join('\n')) + '</code></pre></div>');
      continue;
    }

    if (/^---\s*$/.test(line)) { flushPara(); closeList(); i++; continue; }

    if (/^## /.test(line)) {
      flushPara(); closeList(); closeSection();
      secNo++;
      sectionOpen = true;
      out.push('<section id="s' + secNo + '">');
      out.push('<h2><span class="sec-no">' + secNo + '</span>' + inline(line.slice(3).trim()) + '</h2>');
      i++; continue;
    }

    if (/^### /.test(line)) {
      flushPara(); closeList();
      const m = line.match(/^### 巧思\s+(\d+)[：:]\s*(.*?)(?:〔(.*)〕)?\s*$/);
      if (m) {
        closeCard();
        if (!inClever) { out.push('<div class="clever">'); inClever = true; }
        out.push('<div class="cv open"><div class="cv-h"><span class="cv-n" style="background:var(--green)">' + esc(m[1]) + '</span><span class="cv-t">' + inline(m[2]) + '</span><span class="cv-f">' + esc(m[3] || '') + '</span><span class="toggle">+</span></div><div class="cv-b">');
        inCard = true;
      } else {
        closeClever();
        out.push('<h3>' + inline(line.slice(4).trim()) + '</h3>');
      }
      i++; continue;
    }

    if (/^#### /.test(line)) {
      flushPara(); closeList();
      out.push('<h4>' + inline(line.slice(5).trim()) + '</h4>');
      i++; continue;
    }

    if (/^>/.test(line)) {
      flushPara(); closeList();
      const buf = [];
      while (i < lines.length && /^>/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      let cls = 'info';
      let title = '';
      let first = buf[0] || '';
      const mk = first.match(/^\[!(\w+)\]\s*(.*)$/);
      if (mk) {
        cls = { OK: 'ok', WARN: 'warn', INFO: 'info', RED: 'red' }[mk[1].toUpperCase()] || 'info';
        title = mk[2];
        buf.shift();
      }
      const body = buf.filter(l => l.trim() !== '').map(l => inline(l.trim())).join('<br>');
      out.push('<div class="callout ' + cls + '"><span class="t">' + inline(title) + '</span>' + body + '</div>');
      continue;
    }

    if (/^\|/.test(line)) {
      flushPara(); closeList();
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const header = parseTableRow(rows[0]);
      const bodyRows = rows.slice(2);
      let html = '<table><thead><tr>' + header.map(h => '<th>' + inline(h) + '</th>').join('') + '</tr></thead><tbody>';
      for (const r of bodyRows) {
        const cells = parseTableRow(r);
        html += '<tr>' + cells.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>';
      }
      html += '</tbody></table>';
      out.push(html);
      continue;
    }

    const lm = line.match(/^(\d+)\.\s+(.*)$/);
    if (/^- /.test(line) || lm) {
      flushPara();
      const type = lm ? 'ol' : 'ul';
      if (inList && inList !== type) closeList();
      if (!inList) { out.push('<' + type + '>'); inList = type; }
      const item = lm ? lm[2] : line.slice(2);
      const why = item.match(/^\*\*为什么必然\*\*：\s*(.*)$/);
      if (why && inCard) {
        closeList();
        out.push('<div class="why"><b>为什么必然：</b>' + inline(why[1]) + '</div>');
      } else {
        out.push('<li>' + inline(item) + '</li>');
      }
      i++; continue;
    }

    // 空行
    if (line.trim() === '') {
      flushPara(); closeList();
      i++; continue;
    }

    // 段落
    if (SPECIAL.test(line)) { flushPara(); closeList(); }
    para.push(line.trim());
    i++;
  }
  flushPara(); closeList(); closeSection();
  return out.join('\n');
}

function buildOne(report, template) {
  const styleMatch = template.match(/<style>[\s\S]*?<\/style>/);
  const scriptMatch = template.match(/<script>[\s\S]*?<\/script>/);
  if (!styleMatch || !scriptMatch) throw new Error('template missing style/script');

  const raw = fs.readFileSync(path.join(ROOT, report.md), 'utf8').replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^---\s*$/.test(lines[i])) { start = i + 1; break; }
  }
  const body = lines.slice(start).join('\n');
  const content = convert(body, report);

  const chips = report.chips.map(c => '<span class="chip">' + esc(c[0]) + ' <b>' + esc(c[1]) + '</b></span>').join('\n          ');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(report.h1)}</title>
${styleMatch[0]}
</head>
<body>
<div class="layout">
  <aside class="toc">
    <div class="brand">
      <div class="brand-mark">${esc(report.brandMark)}</div>
      <div><strong>${esc(report.brandTitle)}</strong><span>${esc(report.brandSub)}</span></div>
    </div>
    <nav id="tocNav"></nav>
  </aside>

  <main>
    <header class="hero">
      <div class="wrap">
        <div class="kicker">${esc(report.kicker)}</div>
        <h1>${esc(report.h1)}</h1>
        <p>${esc(report.subtitle)}</p>
        <div class="meta">
          ${chips}
        </div>
        <div class="conclusion"><b>结论先行：</b>${esc(report.conclusion)}</div>
      </div>
    </header>

    <div class="content">
${content}

      <footer style="margin-top:70px;padding-top:18px;border-top:1px solid var(--line);color:var(--muted);font-size:12.5px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <span>${esc(report.footerLeft)}</span>
        <span>${report.footerLinks}</span>
      </footer>
    </div>
  </main>
</div>

${scriptMatch[0]}
</body>
</html>
`;
}

const template = fs.readFileSync(TEMPLATE, 'utf8');
for (const r of REPORTS) {
  const html = buildOne(r, template);
  fs.writeFileSync(path.join(ROOT, r.html), html, 'utf8');
  console.log('built', r.html, html.length);
}
