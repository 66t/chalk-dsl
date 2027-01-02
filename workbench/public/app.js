'use strict';

/**
 * CHALK 规则书工作台 · 前端（原生 JS，无第三方依赖、无构建、无外部资源）
 *
 * 用户心智：规则书（四区：内容 / 状态 / 规则 / 动作）+ 裁判（预演）+ 棋局（历史）+ 源码。
 * 交互边界：
 *  - 所有数据经同源接口：/api/projects、/api/project/*、/api/session/*、/api/source*，语义仍由 Host 决定；
 *  - 写操作（执行、退回、保存规则书）一律先经过确认对话框，再带 confirm:true 提交；服务端仍是权威判定点；
 *  - 渲染只用 createElement + textContent，绝不把数据当 HTML 注入；
 *  - 界面只展示真实状态与结果，不出现操作引导提示。
 */

(function () {
  const KIND_LABEL = {
    table: '内容表',
    'save-table': '状态表',
    rule: '规则',
    constraint: '约束',
    view: '视图',
    operation: '操作',
    command: '动作',
    enum: '枚举',
    type: '类型',
  };
  const STAGE_LABEL = { requires: '前置条件', where: '计算条件', effects: '效果', constraint: '约束' };
  const PAGE_LIMIT = 500;

  const state = {
    write: false,
    examples: [],
    projects: [],
    recent: [],
    project: null,
    objects: [],
    enums: {},
    tables: {},
    details: {},
    section: 'content',
    cmd: { name: null, def: null, params: [] },
    preview: null,
    historySelected: 0,
    renderSeq: 0,
    source: {
      file: null, original: '', text: '', dirty: false, valid: true,
      diagnostics: [], checking: false, timer: null, seq: 0,
    },
  };

  let pendingConfirm = null;
  let revealLine = null;

  // ------------------------------------------------------------ DOM 基础

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    if (!node) return node;
    node.textContent = '';
    return node;
  }

  function idx(v) { return Array.isArray(v) ? v : []; }

  function fmt(v) {
    if (v === null || v === undefined) return '空';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }

  // invoke / failed 是前端唯一调用 Host 的入口。两份函数须自包含（不引用闭包状态），
  // 因为错误码一致性套件会把它们原样提取到 vm 中，用桩 fetch 验证 E_WB_NETWORK / E_WB_BAD_RESPONSE。
  async function invoke(method, input) {
    let resp;
    try {
      resp = await fetch('/api/invoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: method, input: input || {} }),
        credentials: 'same-origin',
      });
    } catch (e) {
      return failed('E_WB_NETWORK', '无法连接本地规则书服务');
    }
    let body = null;
    try { body = await resp.json(); } catch (e) { body = null; }
    if (!body || typeof body !== 'object') {
      return failed('E_WB_BAD_RESPONSE', '本地服务返回异常响应（HTTP ' + resp.status + '）');
    }
    return body;
  }

  function failed(code, message) {
    return { ok: false, kind: 'error', code: code, message: message || '操作未完成', data: {}, diagnostics: [], citations: [] };
  }

  async function readJsonResponse(resp) {
    let body = null;
    try { body = await resp.json(); } catch (e) { body = null; }
    if (!body || typeof body !== 'object') {
      return failed('E_WB_BAD_RESPONSE', '本地服务返回异常响应（HTTP ' + resp.status + '）');
    }
    return body;
  }

  async function postApp(path, payload) {
    let resp;
    try {
      resp = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {}),
        credentials: 'same-origin',
      });
    } catch (e) {
      return failed('E_WB_NETWORK', '无法连接本地规则书服务');
    }
    return readJsonResponse(resp);
  }

  async function postSource(action, payload) {
    let resp;
    try {
      resp = await fetch('/api/source/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
      });
    } catch (e) {
      return failed('E_WB_NETWORK', '无法连接本地规则书服务');
    }
    return readJsonResponse(resp);
  }

  function setMsg(id, text, kind) {
    const box = $(id);
    if (!box) return;
    box.textContent = text == null ? '' : String(text);
    box.className = 'message' + (kind === 'error' ? ' message-error' : '');
  }

  // ------------------------------------------------------------ 错误与诊断呈现

  function friendlyMessage(env) {
    const code = env && env.code;
    if (code === 'E_STALE_REVISION') return '局面已在别处改变，请重新读取后再试';
    if (code === 'E_PERMISSION_DENIED' || code === 'E_WB_READONLY') return '当前为只读模式';
    return (env && env.message) ? String(env.message) : '操作未完成';
  }

  function prettyGoal(text) {
    return String(text == null ? '' : text)
      .replace(/\bNOT\b/g, '非')
      .replace(/\bAND\b/g, '且')
      .replace(/\bOR\b/g, '或');
  }

  function appendDiagLines(box, diagnostics) {
    for (const d of idx(diagnostics)) {
      if (!d || typeof d !== 'object') continue;
      const line = el('div', 'diag-line');
      const loc = [];
      if (d.file) loc.push(String(d.file).split('/').pop());
      if (d.line != null) loc.push('第 ' + d.line + ' 行');
      if (d.col != null) loc.push('第 ' + d.col + ' 列');
      if (loc.length) line.appendChild(el('span', 'loc', loc.join(' ')));
      line.appendChild(el('span', null, d.message || ''));
      box.appendChild(line);
    }
  }

  function errBox(env) {
    const box = el('div', 'error-box');
    box.appendChild(el('div', 'err-msg', friendlyMessage(env)));
    appendDiagLines(box, env && env.diagnostics);
    const code = env && env.code;
    if (code) {
      const det = el('details', 'err-detail');
      det.appendChild(el('summary', null, '细节'));
      det.appendChild(el('div', 'mono', '错误码 ' + code));
      box.appendChild(det);
    }
    return box;
  }

  // ------------------------------------------------------------ 确认对话框

  function openConfirm(title, facts, onAccept) {
    const titleBox = $('confirm-title');
    if (titleBox) titleBox.textContent = title;
    const sum = clear($('confirm-summary'));
    if (sum) {
      for (const p of idx(facts)) {
        const row = el('div', 'kv-row');
        row.appendChild(el('div', 'kv-k', String(p[0])));
        row.appendChild(el('div', 'kv-v', p[1] == null ? '—' : String(p[1])));
        sum.appendChild(row);
      }
    }
    pendingConfirm = typeof onAccept === 'function' ? onAccept : null;
    const dlg = $('confirm-dialog');
    if (dlg) dlg.classList.remove('hidden');
  }

  function closeConfirm(accepted) {
    const dlg = $('confirm-dialog');
    if (dlg) dlg.classList.add('hidden');
    const fn = pendingConfirm;
    pendingConfirm = null;
    if (accepted && fn) fn();
  }

  // ------------------------------------------------------------ 顶栏 / 视图

  function renderHeader() {
    const title = $('project-title');
    if (title) title.textContent = state.project ? state.project.name : '';
    const badge = $('mode-badge');
    if (badge) {
      badge.textContent = state.write ? '可写' : '只读';
      badge.className = 'badge ' + (state.write ? 'badge-write' : 'badge-readonly');
    }
    const step = $('step-badge');
    if (step) {
      step.textContent = state.project ? ('第 ' + state.project.currentStep + ' 步') : '';
      step.className = 'badge badge-step' + (state.project ? '' : ' hidden');
    }
  }

  function showHome() {
    $('view-home').classList.remove('hidden');
    $('view-project').classList.add('hidden');
    renderHeader();
  }

  function showProject() {
    $('view-home').classList.add('hidden');
    $('view-project').classList.remove('hidden');
  }

  // ------------------------------------------------------------ 首页：规则工程

  async function loadProjects() {
    let info = null;
    try {
      const resp = await fetch('/api/projects', { credentials: 'same-origin' });
      info = await resp.json();
    } catch (e) {
      info = null;
    }
    if (info && info.ok) {
      state.write = info.write === true;
      state.examples = idx(info.examples);
      state.projects = idx(info.projects);
      state.recent = idx(info.recent);
    } else {
      state.examples = [];
      state.projects = [];
      state.recent = [];
    }
    renderMode();
  }

  async function loadMode() {
    let info = null;
    try {
      const resp = await fetch('/api/mode', { credentials: 'same-origin' });
      info = await resp.json();
    } catch (e) {
      info = null;
    }
    state.write = Boolean(info && info.ok && info.mode === 'write');
    renderMode();
  }

  function renderMode() {
    renderHeader();
    const btn = $('btn-new-project');
    if (btn) btn.disabled = !state.write;
  }

  function projectCard(p) {
    const btn = el('button', 'proj-card');
    btn.type = 'button';
    btn.setAttribute('data-testid', 'project-card');
    btn.appendChild(el('span', 'proj-name', p.name || p.id));
    const desc = p.description || p.system || '';
    if (desc) btn.appendChild(el('span', 'proj-desc', desc));
    btn.addEventListener('click', function () { openProject(p.id); });
    return btn;
  }

  function renderHome() {
    const rl = clear($('recent-list'));
    if (rl) {
      if (state.recent.length === 0) rl.appendChild(el('div', 'muted', '暂无'));
      for (const r of state.recent) rl.appendChild(projectCard(r));
    }
    const pl = clear($('project-list'));
    if (pl) {
      if (state.projects.length === 0) pl.appendChild(el('div', 'muted', '暂无'));
      for (const p of state.projects) pl.appendChild(projectCard(p));
    }
    const xl = clear($('example-list'));
    if (xl) {
      for (const e of state.examples) xl.appendChild(projectCard(e));
      if (state.examples.length === 0) xl.appendChild(el('div', 'muted', '暂无'));
    }
    renderMode();
  }

  function renderHomeError(res) {
    const box = clear($('home-error'));
    if (!box) return;
    const wrap = el('div', 'error-box');
    wrap.appendChild(el('div', 'err-msg',
      res && res.stage === 'validate' ? '规则书未通过校验' : '无法打开规则书'));
    if (res && res.message) wrap.appendChild(el('div', 'preview-line', res.message));
    appendDiagLines(wrap, res && res.diagnostics);
    box.appendChild(wrap);
  }

  async function openProject(id) {
    clear($('home-error'));
    const res = await postApp('/api/project/open', { id: id });
    if (!res.ok) {
      showHome();
      renderHomeError(res);
      return;
    }
    await loadProjects();
    await enterProject(res.data);
  }

  async function onNewProject() {
    const input = $('new-project-name');
    const name = input ? input.value.trim() : '';
    if (!name) return;
    setMsg('new-project-msg', '');
    const res = await postApp('/api/project/new', { name: name });
    if (!res.ok) {
      setMsg('new-project-msg', friendlyMessage(res), 'error');
      return;
    }
    input.value = '';
    await openProject(res.data.project.id);
  }

  // ------------------------------------------------------------ 进入工程

  async function enterProject(data, opts) {
    const p = data.project || {};
    state.project = {
      id: p.id, name: p.name, system: p.system, content: p.content, language: p.language || null,
      workspaceId: data.workspaceId,
      revision: data.revision != null ? data.revision : 0,
      steps: idx(data.steps),
      currentStep: data.currentStep || 0,
    };
    state.objects = [];
    state.enums = {};
    state.tables = {};
    state.details = {};
    state.cmd = { name: null, def: null, params: [] };
    state.preview = null;
    state.historySelected = state.project.currentStep;
    state.section = (opts && opts.section) || 'content';
    state.source = {
      file: state.project.system, original: '', text: '', dirty: false, valid: true,
      diagnostics: [], checking: false, timer: null, seq: 0,
    };
    showProject();
    renderHeader();
    await loadObjects();
    await Promise.all([loadSource(), loadTables(), loadEnums()]);
    renderHistory();
    await renderSection();
  }

  async function loadObjects() {
    if (!state.project) return;
    const env = await invoke('objects.list', { workspaceId: state.project.workspaceId, limit: PAGE_LIMIT });
    state.objects = env.ok ? idx(env.data && env.data.items) : [];
  }

  async function loadEnums() {
    state.enums = {};
    const items = state.objects.filter(function (o) { return o && o.kind === 'enum'; });
    for (const it of items) {
      const env = await invoke('objects.describe', {
        workspaceId: state.project.workspaceId, kind: 'enum', name: it.name,
      });
      if (!env.ok) continue;
      const d = env.data || {};
      const vals = Array.isArray(d.values) ? d.values : (Array.isArray(d.members) ? d.members : []);
      state.enums[it.name] = vals.slice();
    }
  }

  async function loadTables() {
    if (!state.project) return;
    const items = state.objects.filter(function (o) {
      return o && (o.kind === 'table' || o.kind === 'save-table' || o.kind === 'view');
    });
    for (const it of items) {
      const env = await invoke('table.read', {
        workspaceId: state.project.workspaceId, name: it.name, limit: PAGE_LIMIT,
      });
      if (env.ok) {
        const cols = idx(env.data && env.data.columns).map(function (c) {
          if (c && typeof c === 'object') return { name: String(c.name == null ? '' : c.name), type: c.type == null ? null : String(c.type) };
          return { name: String(c), type: null };
        });
        state.tables[it.name] = {
          ok: true, columns: cols, rows: idx(env.data && env.data.rows),
          total: env.data && env.data.total != null ? env.data.total : 0, error: null,
        };
      } else {
        state.tables[it.name] = { ok: false, columns: [], rows: [], total: 0, error: env };
      }
    }
  }

  async function loadSource() {
    const s = state.source;
    if (!state.project || !s.file) return;
    let data = null;
    try {
      const resp = await fetch('/api/source?path=' + encodeURIComponent(s.file), { credentials: 'same-origin' });
      data = await resp.json();
    } catch (e) { data = null; }
    if (data && data.ok) {
      s.original = data.source;
      s.text = data.source;
    } else {
      s.original = '';
      s.text = '';
    }
    s.dirty = false;
    s.valid = true;
    s.diagnostics = [];
    s.checking = false;
  }

  // ------------------------------------------------------------ 章节导航

  function setNavActive() {
    const nav = $('section-nav');
    if (!nav) return;
    const btns = nav.querySelectorAll('button[data-section]');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (b.getAttribute('data-section') === state.section) b.classList.add('active');
      else b.classList.remove('active');
    }
  }

  async function switchSection(name, opts) {
    if (!state.project) return;
    state.section = name;
    if (opts && opts.line != null) revealLine = opts.line;
    await renderSection();
  }

  function sectionHead(title, sub) {
    const head = el('div', 'section-head');
    head.appendChild(el('h2', null, title));
    if (sub) head.appendChild(el('span', 'sub', sub));
    return head;
  }

  async function renderSection() {
    if (!state.project) return;
    const seq = ++state.renderSeq;
    const main = clear($('book-main'));
    setNavActive();
    const name = state.section;
    if (name === 'content') await buildContent(main, seq);
    else if (name === 'state') await buildState(main, seq);
    else if (name === 'rules') await buildRules(main, seq);
    else if (name === 'actions') await buildActions(main, seq);
    else if (name === 'source') buildSource(main);
  }

  // ------------------------------------------------------------ 诊断 → 条目映射

  function sourceLineFor(o) {
    if (!o || o.line == null) return null;
    const s = state.source;
    if (!o.file) return null;
    const sameFile = o.file === s.file || String(o.file).split('/').pop() === String(s.file).split('/').pop();
    return sameFile ? o.line : null;
  }

  function diagsForObject(o) {
    const start = sourceLineFor(o);
    if (start == null) return [];
    const sameObjs = state.objects.filter(function (x) {
      const l = sourceLineFor(x);
      return l != null;
    }).sort(function (a, b) { return sourceLineFor(a) - sourceLineFor(b); });
    let end = Infinity;
    for (const x of sameObjs) {
      const l = sourceLineFor(x);
      if (l > start) { end = l - 1; break; }
    }
    return state.source.diagnostics.filter(function (d) {
      if (!d || d.line == null) return false;
      if (d.file && d.file !== state.source.file
        && String(d.file).split('/').pop() !== String(state.source.file).split('/').pop()) return false;
      return d.line >= start && d.line <= end;
    });
  }

  function attachObjectErrors(card, o) {
    const errs = diagsForObject(o);
    if (!errs.length) return;
    card.classList.add('has-error');
    const box = el('div', 'card-errors');
    for (const d of errs) {
      const line = el('div', null, '第 ' + d.line + ' 行：' + (d.message || ''));
      box.appendChild(line);
    }
    card.appendChild(box);
  }

  function lineButton(o) {
    const line = sourceLineFor(o);
    if (line == null) return null;
    const btn = el('button', 'line-link', '源码第 ' + line + ' 行');
    btn.type = 'button';
    btn.addEventListener('click', function () { switchSection('source', { line: line }); });
    return btn;
  }

  // ------------------------------------------------------------ 表格渲染

  function renderGrid(box, columns, rows) {
    const wrap = el('div', 'grid-wrap');
    const table = el('table', 'grid');
    const thead = el('thead');
    const hr = el('tr');
    for (const c of columns) {
      const th = el('th');
      th.appendChild(el('span', 'col-name', c.name));
      if (c.type) th.appendChild(el('span', 'col-type', c.type));
      hr.appendChild(th);
    }
    if (columns.length === 0) hr.appendChild(el('th', null, '（无列）'));
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = el('tbody');
    for (const row of rows) {
      const tr = el('tr');
      for (let i = 0; i < columns.length; i++) {
        const v = Array.isArray(row) ? row[i] : undefined;
        tr.appendChild(el('td', null, fmt(v)));
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    box.appendChild(wrap);
  }

  function tableCard(o) {
    const card = el('div', 'card table-card');
    const head = el('div', 'card-head');
    head.appendChild(el('span', 'card-title', o.name));
    head.appendChild(el('span', 'card-kind', KIND_LABEL[o.kind] || o.kind));
    const data = state.tables[o.name];
    head.appendChild(el('span', 'card-meta',
      data && data.ok ? data.total + ' 行' : ''));
    card.appendChild(head);
    if (!data) {
      card.appendChild(el('div', 'muted', '尚未读取'));
    } else if (!data.ok) {
      card.appendChild(errBox(data.error));
    } else {
      card.appendChild(el('div', 'card-sub',
        data.columns.map(function (c) { return c.name + (c.type ? '：' + c.type : ''); }).join(' · ')));
      if (data.rows.length === 0) card.appendChild(el('div', 'muted', '没有数据行'));
      else renderGrid(card, data.columns, data.rows);
    }
    attachObjectErrors(card, o);
    return card;
  }

  // ------------------------------------------------------------ 章节：内容 / 状态

  async function buildContent(main, seq) {
    const tables = state.objects.filter(function (o) { return o.kind === 'table'; });
    main.appendChild(sectionHead('内容', tables.length + ' 张内容表'));
    for (const o of tables) main.appendChild(tableCard(o));
    const enums = state.objects.filter(function (o) { return o.kind === 'enum'; });
    if (enums.length) {
      const block = el('div', 'block');
      block.appendChild(el('h3', null, '枚举'));
      for (const e of enums) {
        const card = el('div', 'card');
        const head = el('div', 'card-head');
        head.appendChild(el('span', 'card-title', e.name));
        head.appendChild(el('span', 'card-kind', '枚举'));
        card.appendChild(head);
        const vals = state.enums[e.name] || [];
        card.appendChild(el('div', 'card-sub', vals.length ? vals.map(fmt).join(' · ') : (e.summary || '')));
        attachObjectErrors(card, e);
        block.appendChild(card);
      }
      main.appendChild(block);
    }
  }

  async function buildState(main, seq) {
    const tables = state.objects.filter(function (o) { return o.kind === 'save-table'; });
    main.appendChild(sectionHead('状态', tables.length + ' 张状态表'));
    if (seq !== state.renderSeq) return;
    if (tables.length === 0) {
      main.appendChild(el('div', 'muted', '没有状态表'));
      return;
    }
    for (const o of tables) main.appendChild(tableCard(o));
  }

  // ------------------------------------------------------------ 章节：规则

  async function describeObject(kind, name) {
    const key = kind + ':' + name;
    if (state.details[key]) return state.details[key];
    const env = await invoke('objects.describe', {
      workspaceId: state.project.workspaceId, kind: kind, name: name,
    });
    if (!env.ok) return null;
    state.details[key] = env.data || {};
    return state.details[key];
  }

  async function buildRules(main, seq) {
    const rules = state.objects.filter(function (o) { return o.kind === 'rule'; });
    const constraints = state.objects.filter(function (o) { return o.kind === 'constraint'; });
    const views = state.objects.filter(function (o) { return o.kind === 'view'; });
    main.appendChild(sectionHead('规则', rules.length + ' 条规则 · ' + constraints.length + ' 条约束'));

    const list = el('div', 'rule-list');
    for (const o of rules) {
      const d = await describeObject('rule', o.name);
      if (seq !== state.renderSeq) return;
      const card = el('div', 'card rule-card');
      const head = el('div', 'card-head');
      head.appendChild(el('span', 'card-title', o.name));
      head.appendChild(el('span', 'card-kind', '规则'));
      if (d && d.ruleCount) head.appendChild(el('span', 'card-meta', d.ruleCount + ' 条定义'));
      card.appendChild(head);
      const body = el('div', 'rule-body');
      const params = idx(d && d.columns).map(function (c) { return c.name + (c.type ? '：' + c.type : ''); });
      if (d) {
        if (params.length) body.appendChild(el('div', null, '参数：' + params.join('，')));
        const dep = idx(d.dependsOn);
        if (dep.length) body.appendChild(el('div', null, '依赖：' + dep.join('、')));
        const strata = idx(d.rules).map(function (r) { return r.stratum; }).filter(function (v) { return v != null; });
        if (strata.length) body.appendChild(el('div', null, '分层：' + Array.from(new Set(strata)).join(' / ')));
      } else {
        body.appendChild(el('div', null, o.summary || ''));
      }
      card.appendChild(body);
      const foot = el('div', 'rule-foot');
      const lb = lineButton(o);
      if (lb) foot.appendChild(lb);
      card.appendChild(foot);
      attachObjectErrors(card, o);
      list.appendChild(card);
    }
    for (const o of constraints) {
      const d = await describeObject('constraint', o.name);
      if (seq !== state.renderSeq) return;
      const card = el('div', 'card rule-card');
      const head = el('div', 'card-head');
      head.appendChild(el('span', 'card-title', o.name));
      head.appendChild(el('span', 'card-kind', '约束'));
      if (d && d.goalCount != null) head.appendChild(el('span', 'card-meta', d.goalCount + ' 个目标'));
      card.appendChild(head);
      const foot = el('div', 'rule-foot');
      const lb = lineButton(o);
      if (lb) foot.appendChild(lb);
      card.appendChild(foot);
      attachObjectErrors(card, o);
      list.appendChild(card);
    }
    main.appendChild(list);

    if (views.length) {
      const block = el('div', 'block');
      block.appendChild(el('h3', null, '视图'));
      for (const o of views) {
        const d = await describeObject('view', o.name);
        if (seq !== state.renderSeq) return;
        const card = el('div', 'card');
        const head = el('div', 'card-head');
        head.appendChild(el('span', 'card-title', o.name));
        head.appendChild(el('span', 'card-kind', '视图'));
        card.appendChild(head);
        if (d && d.definition) card.appendChild(el('div', 'card-sub mono', String(d.definition)));
        const data = state.tables[o.name];
        if (data && data.ok) {
          card.appendChild(el('div', 'card-sub', '当前结果：' + data.total + ' 行'));
          if (data.rows.length) renderGrid(card, data.columns, data.rows);
        }
        attachObjectErrors(card, o);
        block.appendChild(card);
      }
      main.appendChild(block);
    }

    // 高级：证明树（就地解释的进阶入口）
    const adv = el('details', 'advanced');
    adv.appendChild(el('summary', null, '证明'));
    const body = el('div', 'adv-body');
    const row = el('div', 'adv-row');
    row.appendChild(el('label', null, '关系'));
    const rel = el('input'); rel.type = 'text'; rel.id = 'prove-relation'; rel.spellcheck = false; rel.autocomplete = 'off';
    row.appendChild(rel);
    row.appendChild(el('label', null, '元组'));
    const tup = el('input'); tup.type = 'text'; tup.id = 'prove-tuple'; tup.placeholder = '如 1, 2'; tup.spellcheck = false; tup.autocomplete = 'off';
    row.appendChild(tup);
    const btn = el('button'); btn.type = 'button'; btn.id = 'btn-prove'; btn.textContent = '证明';
    btn.addEventListener('click', runProve);
    row.appendChild(btn);
    body.appendChild(row);
    const out = el('div', 'result'); out.id = 'proof-view';
    body.appendChild(out);
    adv.appendChild(body);
    main.appendChild(adv);
  }

  function parseTuple(raw) {
    const text = String(raw == null ? '' : raw).trim();
    if (!text) return [];
    const out = [];
    for (const piece of text.split(',')) {
      const s = piece.trim();
      if (s === '') continue;
      if (/^-?\d+$/.test(s)) { out.push(Number(s)); continue; }
      if (s === 'true') { out.push(true); continue; }
      if (s === 'false') { out.push(false); continue; }
      if (s.length >= 2 && s[0] === '"' && s[s.length - 1] === '"') {
        try { out.push(JSON.parse(s)); continue; } catch (e) { /* 保留原文 */ }
      }
      out.push(s);
    }
    return out;
  }

  async function runProve() {
    const box = clear($('proof-view'));
    if (!box) return;
    const rel = ($('prove-relation') && $('prove-relation').value || '').trim();
    if (!rel) return;
    const tuple = parseTuple($('prove-tuple') && $('prove-tuple').value);
    const env = await invoke('analyze.prove', {
      workspaceId: state.project.workspaceId, relation: rel, tuple: tuple,
    });
    if (!env.ok) { box.appendChild(errBox(env)); return; }
    if (!env.data || env.data.proven !== true) {
      box.appendChild(el('div', 'muted', '该元组不成立'));
      return;
    }
    if (env.data.proof) box.appendChild(buildProofNode(env.data.proof));
  }

  function proofLabel(node) {
    const rel = fmt(node.relation) + ' ' + fmt(node.tuple || []);
    if (node.kind === 'fact') {
      const src = node.source || {};
      return '事实 ' + rel + (src.kind ? '（' + src.kind + '）' : '');
    }
    if (node.kind === 'rule') {
      const r = node.rule || {};
      const sp = r.span || {};
      return '规则 ' + (r.id == null ? '?' : r.id) + '：' + rel + (sp.line != null ? ' · 第 ' + sp.line + ' 行' : '');
    }
    if (node.kind === 'cycle') return '循环 ' + rel;
    return fmt(node.kind) + ' ' + rel;
  }

  function buildProofNode(node) {
    if (!node || typeof node !== 'object') return el('div', 'proof-node', fmt(node));
    const wrap = el('div', 'proof-node');
    wrap.appendChild(el('div', 'link-btn', proofLabel(node)));
    const children = idx(node.children);
    if (children.length) {
      const ul = el('ul', 'proof-children');
      for (const c of children) {
        const li = el('li');
        li.appendChild(buildProofNode(c));
        ul.appendChild(li);
      }
      wrap.appendChild(ul);
    }
    return wrap;
  }

  // ------------------------------------------------------------ 章节：动作 / 试跑台

  async function buildActions(main, seq) {
    const cmds = state.objects.filter(function (o) { return o.kind === 'command'; });
    main.appendChild(sectionHead('动作', cmds.length + ' 个动作'));
    const layout = el('div', 'actions-layout');
    const list = el('div', 'action-list');
    list.setAttribute('data-testid', 'command-list');
    for (const o of cmds) {
      const btn = el('button', 'action-card' + (state.cmd.name === o.name ? ' active' : ''));
      btn.type = 'button';
      btn.setAttribute('data-testid', 'action-card');
      btn.appendChild(el('span', 'action-name', o.name));
      if (o.summary) btn.appendChild(el('span', 'action-op', String(o.summary)));
      btn.addEventListener('click', function () { selectCommand(o.name); });
      list.appendChild(btn);
    }
    if (cmds.length === 0) list.appendChild(el('div', 'muted', '没有动作'));
    const bench = el('div', 'bench');
    bench.id = 'bench';
    bench.setAttribute('data-testid', 'action-bench');
    layout.appendChild(list);
    layout.appendChild(bench);
    main.appendChild(layout);

    if (state.cmd.name && state.cmd.def) {
      buildBench(bench);
    } else {
      bench.appendChild(el('div', 'muted', '未选择动作'));
    }
  }

  async function selectCommand(name) {
    const env = await invoke('objects.describe', {
      workspaceId: state.project.workspaceId, kind: 'command', name: name,
    });
    if (!env.ok) return;
    const def = env.data || {};
    state.cmd = { name: name, def: def, params: idx(def.params) };
    state.preview = null;
    await renderSection();
  }

  function buildBench(bench) {
    const cmd = state.cmd;
    const head = el('div', 'bench-head');
    head.appendChild(el('h3', null, cmd.name));
    if (cmd.def.operation) head.appendChild(el('span', 'muted', '→ ' + cmd.def.operation));
    if (cmd.params.length) head.appendChild(el('span', 'muted', '参数 ' + cmd.params.length + ' 个'));
    bench.appendChild(head);

    const form = el('div', 'command-form');
    form.id = 'command-form';
    form.setAttribute('data-testid', 'command-form');
    for (const p of cmd.params) {
      if (!p || !p.name) continue;
      const row = el('div', 'arg-row');
      const lab = el('label');
      lab.setAttribute('for', 'arg-' + p.name);
      lab.appendChild(el('span', null, p.name));
      if (p.type) lab.appendChild(el('span', 'arg-type', '(' + p.type + ')'));
      row.appendChild(lab);
      let ctl;
      if (p.type === 'Bool') {
        ctl = el('select', 'arg-input');
        for (const opt of [['', '—'], ['true', '真'], ['false', '假']]) {
          const o = el('option', null, opt[1]); o.value = opt[0]; ctl.appendChild(o);
        }
      } else if (Object.prototype.hasOwnProperty.call(state.enums, String(p.type))) {
        ctl = el('select', 'arg-input');
        const ph = el('option', null, '—'); ph.value = ''; ctl.appendChild(ph);
        for (const v of state.enums[String(p.type)]) {
          const o = el('option', null, fmt(v)); o.value = String(v); ctl.appendChild(o);
        }
      } else {
        ctl = el('input', 'arg-input');
        ctl.type = 'text'; ctl.spellcheck = false; ctl.autocomplete = 'off';
      }
      ctl.id = 'arg-' + p.name;
      ctl.setAttribute('data-arg', String(p.name));
      ctl.setAttribute('data-type', p.type == null ? '' : String(p.type));
      row.appendChild(ctl);
      form.appendChild(row);
    }
    bench.appendChild(form);

    const actions = el('div', 'bench-actions');
    const dry = el('button'); dry.type = 'button'; dry.id = 'btn-dry-run'; dry.setAttribute('data-testid', 'btn-dry-run'); dry.textContent = '预演';
    dry.addEventListener('click', runDryRun);
    const exec = el('button'); exec.type = 'button'; exec.id = 'btn-execute'; exec.setAttribute('data-testid', 'btn-execute'); exec.className = 'primary'; exec.textContent = '执行';
    exec.disabled = true;
    exec.addEventListener('click', runExecuteRequest);
    actions.appendChild(dry);
    actions.appendChild(exec);
    bench.appendChild(actions);

    const dryView = el('div'); dryView.id = 'dryrun-view'; dryView.setAttribute('data-testid', 'dryrun-view');
    bench.appendChild(dryView);
    const diffView = el('div'); diffView.id = 'diff-view'; diffView.setAttribute('data-testid', 'diff-view');
    bench.appendChild(diffView);

    if (state.preview) renderPreview(state.preview);
  }

  function parseArgValue(type, raw) {
    const t = String(type == null ? '' : type);
    const s = String(raw == null ? '' : raw).trim();
    if (t === 'String') return String(raw);
    if (t === 'Bool') {
      if (s === 'true') return true;
      if (s === 'false') return false;
      return s;
    }
    if (t === 'Int') return /^-?\d+$/.test(s) ? Number(s) : s;
    if (t === 'Float') return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
    if (Object.prototype.hasOwnProperty.call(state.enums, t)) return String(raw);
    return /^-?\d+$/.test(s) ? Number(s) : String(raw);
  }

  function readArgs() {
    const args = {};
    const form = $('command-form');
    if (!form) return args;
    const nodes = form.querySelectorAll('[data-arg]');
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const raw = node.value;
      if (raw == null || String(raw).trim() === '') continue;
      args[node.getAttribute('data-arg')] = parseArgValue(node.getAttribute('data-type'), raw);
    }
    return args;
  }

  function argText(args) {
    if (!args || typeof args !== 'object') return '';
    return Object.keys(args).map(function (k) { return k + ' = ' + fmt(args[k]); }).join('，');
  }

  function setExecuteEnabled(on) {
    const btn = $('btn-execute');
    if (btn) btn.disabled = !(on && state.write);
  }

  function renderPreview(env) {
    const box = clear($('dryrun-view'));
    if (!box) return;
    if (env && env.ok) {
      const card = el('div', 'preview-card preview-ok');
      card.appendChild(el('div', 'preview-title', '可以做'));
      const bind = env.data && env.data.bindings;
      if (bind && typeof bind === 'object' && Object.keys(bind).length) {
        card.appendChild(el('div', 'preview-line', '绑定：' + argText(bind)));
      }
      if (env.data && env.data.wouldDrawRng === true) {
        card.appendChild(el('div', 'preview-line', '这一步会用到随机数'));
      }
      box.appendChild(card);
      setExecuteEnabled(true);
      return;
    }
    setExecuteEnabled(false);
    if (env && env.kind === 'unavailable') {
      const card = el('div', 'preview-card preview-no');
      card.appendChild(el('div', 'preview-title', '不能做'));
      const d = env.data || {};
      const stage = d.failedStage ? (STAGE_LABEL[d.failedStage] || String(d.failedStage)) : '';
      if (d.failedGoal) {
        card.appendChild(el('div', 'preview-line', (stage ? stage + '未满足：' : '未满足：') + prettyGoal(d.failedGoal)));
      } else if (env.message) {
        card.appendChild(el('div', 'preview-line', String(env.message)));
      }
      box.appendChild(card);
      return;
    }
    if (env) box.appendChild(errBox(env));
  }

  async function runDryRun() {
    if (!state.cmd.name || !state.project) return;
    const args = readArgs();
    const env = await invoke('command.dryRun', {
      workspaceId: state.project.workspaceId, command: state.cmd.name, args: args,
    });
    state.preview = env;
    renderPreview(env);
    return env;
  }

  async function runExecuteRequest() {
    if (!state.write || !state.cmd.name || !state.project) return;
    const dry = await runDryRun();
    if (!dry || !dry.ok) return;
    const args = readArgs();
    const nextStep = state.project.currentStep + 1;
    openConfirm('执行 ' + state.cmd.name, [
      ['动作', state.cmd.name + '（' + (argText(args) || '无参数') + '）'],
      ['当前', '第 ' + state.project.currentStep + ' 步'],
      ['执行后', '第 ' + nextStep + ' 步（可在历史中退回）'],
    ], function () { doExecute(args); });
  }

  async function doExecute(args) {
    const res = await postApp('/api/session/execute', {
      command: state.cmd.name, args: args, confirm: true,
    });
    if (!res.ok) {
      if (res.code === 'E_STALE_REVISION') {
        const opened = await postApp('/api/project/open', { id: state.project.id });
        if (opened.ok) await enterProject(opened.data, { section: 'actions' });
        return;
      }
      const box = clear($('dryrun-view'));
      if (box) box.appendChild(errBox(res));
      setExecuteEnabled(false);
      return;
    }
    state.project.steps = idx(res.data.steps);
    state.project.currentStep = res.data.currentStep;
    state.project.revision = res.data.revision;
    state.historySelected = res.data.currentStep;
    await loadTables();
    renderHeader();
    renderHistory();
    const dryBox = clear($('dryrun-view'));
    if (dryBox) dryBox.appendChild(el('div', 'preview-card preview-ok', '已执行'));
    const diffBox = clear($('diff-view'));
    if (diffBox) renderChangeList(diffBox, res.data.step);
  }

  // ------------------------------------------------------------ 变化清单（可读 diff）

  function columnNames(table) {
    const t = state.tables[table];
    if (t && Array.isArray(t.columns) && t.columns.length) return t.columns.map(function (c) { return c.name; });
    return null;
  }

  function rowText(table, row) {
    const cols = columnNames(table);
    if (cols && Array.isArray(row)) {
      return row.map(function (v, i) { return (cols[i] || ('#' + (i + 1))) + ' = ' + fmt(v); }).join('，');
    }
    return fmt(row);
  }

  function renderChangeList(box, step) {
    box.appendChild(el('div', 'block-title',
      step && step.command ? ('第 ' + step.step + ' 步的变化') : '变化'));
    const diff = idx(step && step.diff);
    if (!diff.length) {
      box.appendChild(el('div', 'muted', '没有数据变化'));
      return;
    }
    for (const td of diff) {
      if (!td || typeof td !== 'object') continue;
      const table = td.table;
      for (const row of idx(td.added)) {
        box.appendChild(el('div', 'change-line change-add', table + ' 新增行：' + rowText(table, row)));
      }
      for (const row of idx(td.removed)) {
        box.appendChild(el('div', 'change-line change-del', table + ' 删除行：' + rowText(table, row)));
      }
      for (const ch of idx(td.changed)) {
        if (!ch || typeof ch !== 'object') continue;
        const key = Array.isArray(ch.key) ? ch.key.map(fmt).join(', ') : fmt(ch.key);
        const parts = idx(ch.changes).map(function (c) {
          return String(c.column) + '：' + fmt(c.before) + ' → ' + fmt(c.after);
        }).join('；');
        box.appendChild(el('div', 'change-line', table + ' · 键 ' + key + '：' + parts));
      }
    }
  }

  // ------------------------------------------------------------ 历史

  function renderHistory() {
    const ol = clear($('history-list'));
    if (!ol || !state.project) return;
    for (const s of state.project.steps) {
      const li = el('li');
      const btn = el('button', 'history-item'
        + (s.step === state.project.currentStep ? ' is-current' : '')
        + (s.step === state.historySelected ? ' is-selected' : ''));
      btn.type = 'button';
      btn.setAttribute('data-testid', 'history-item');
      btn.appendChild(el('span', 'h-step', s.step === 0 ? '初始局面' : ('第 ' + s.step + ' 步')));
      btn.appendChild(el('span', 'h-cmd',
        s.step === 0 ? '开局' : (s.command + (s.args && Object.keys(s.args).length ? '(' + argText(s.args) + ')' : ''))));
      btn.addEventListener('click', function () {
        state.historySelected = s.step;
        renderHistory();
      });
      li.appendChild(btn);
      ol.appendChild(li);
    }
    renderHistoryDetail();
  }

  function renderHistoryDetail() {
    const box = clear($('history-detail'));
    if (!box || !state.project) return;
    const s = state.project.steps[state.historySelected];
    if (!s) return;
    box.appendChild(el('div', 'block-title', s.step === 0 ? '初始局面' : ('第 ' + s.step + ' 步 · ' + s.command)));
    if (s.step !== 0) box.appendChild(el('div', 'muted', '参数：' + (argText(s.args) || '无')));
    if (idx(s.diff).length) renderChangeList(box, s);
    else box.appendChild(el('div', 'muted', s.step === 0 ? '内容包给出的起始状态' : '没有数据变化'));

    const actions = el('div', 'history-actions');
    if (s.step !== state.project.currentStep) {
      const go = el('button', 'primary');
      go.type = 'button';
      go.id = 'btn-goto-step';
      go.setAttribute('data-testid', 'btn-goto-step');
      go.textContent = '退回到这里';
      go.disabled = !state.write || !s.snapshot;
      go.addEventListener('click', function () { gotoStep(s.step); });
      actions.appendChild(go);
    }
    if (s.snapshot) {
      const rp = el('button');
      rp.type = 'button';
      rp.id = 'btn-replay-step';
      rp.setAttribute('data-testid', 'btn-replay-step');
      rp.textContent = '重放校验';
      rp.addEventListener('click', function () { replayStep(s.step); });
      actions.appendChild(rp);
    }
    if (actions.childNodes.length) box.appendChild(actions);

    if (s.step !== state.project.currentStep && !s.snapshot) {
      box.appendChild(el('div', 'muted', '这一步没有保存快照'));
    }
    const replayOut = el('div', 'result');
    replayOut.id = 'replay-result';
    replayOut.setAttribute('data-testid', 'replay-result');
    box.appendChild(replayOut);
  }

  function gotoStep(step) {
    if (!state.write) return;
    openConfirm('退回第 ' + step + ' 步？', [
      ['退回后', '第 ' + (step + 1) + ' 步及之后的历史会被移除'],
      ['当前', '第 ' + state.project.currentStep + ' 步'],
    ], async function () {
      const res = await postApp('/api/session/goto', { step: step, confirm: true });
      if (!res.ok) {
        const out = $('replay-result');
        if (out) { clear(out); out.appendChild(errBox(res)); }
        return;
      }
      state.project.steps = idx(res.data.steps);
      state.project.currentStep = res.data.currentStep;
      state.project.revision = res.data.revision;
      state.historySelected = res.data.currentStep;
      state.preview = null;
      await loadTables();
      renderHeader();
      renderHistory();
      await renderSection();
    });
  }

  async function replayStep(step) {
    const res = await postApp('/api/session/replay', { step: step });
    const out = $('replay-result');
    if (!out) return;
    clear(out);
    if (res.ok) {
      const steps = res.data && res.data.steps != null ? res.data.steps : step;
      out.appendChild(el('div', 'preview-card preview-ok', '重放一致：' + steps + ' 步全部吻合'));
    } else {
      out.appendChild(errBox(res));
    }
  }

  // ------------------------------------------------------------ 章节：源码

  function buildSource(main) {
    const s = state.source;
    main.appendChild(sectionHead('源码', s.file));
    const bar = el('div', 'source-bar');
    const saveBtn = el('button', 'primary');
    saveBtn.type = 'button';
    saveBtn.id = 'btn-source-save';
    saveBtn.setAttribute('data-testid', 'btn-source-save');
    saveBtn.textContent = '保存规则书';
    saveBtn.addEventListener('click', onSourceSave);
    bar.appendChild(saveBtn);
    const status = el('div', 'source-status');
    status.id = 'source-status';
    status.setAttribute('data-testid', 'source-status');
    bar.appendChild(status);
    main.appendChild(bar);

    const editor = el('div', 'editor');
    const gutter = el('div', 'gutter');
    gutter.id = 'source-gutter';
    const ta = el('textarea', 'source-text');
    ta.id = 'source-input';
    ta.setAttribute('data-testid', 'source-input');
    ta.spellcheck = false;
    ta.setAttribute('wrap', 'off');
    ta.value = s.text;
    ta.addEventListener('input', onSourceInput);
    ta.addEventListener('scroll', function () { gutter.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Tab') {
        ev.preventDefault();
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        ta.value = ta.value.slice(0, start) + '  ' + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = start + 2;
        onSourceInput();
      }
    });
    editor.appendChild(gutter);
    editor.appendChild(ta);
    main.appendChild(editor);

    const diags = el('div', 'diags');
    diags.id = 'source-diags';
    diags.setAttribute('data-testid', 'source-diags');
    main.appendChild(diags);

    const adv = el('details', 'advanced');
    adv.appendChild(el('summary', null, '查询'));
    const body = el('div', 'adv-body');
    const qta = el('textarea', 'query-text');
    qta.id = 'query-input';
    qta.setAttribute('data-testid', 'query-input');
    qta.rows = 3;
    qta.spellcheck = false;
    body.appendChild(qta);
    const qrow = el('div', 'adv-row');
    const qbtn = el('button');
    qbtn.type = 'button';
    qbtn.id = 'btn-query-run';
    qbtn.setAttribute('data-testid', 'btn-query-run');
    qbtn.textContent = '运行';
    qbtn.addEventListener('click', runQuery);
    qrow.appendChild(qbtn);
    body.appendChild(qrow);
    const qres = el('div', 'result');
    qres.id = 'query-result';
    body.appendChild(qres);
    adv.appendChild(body);
    main.appendChild(adv);

    renderSourceState();
    if (revealLine != null) {
      const line = revealLine;
      revealLine = null;
      jumpToLine(line);
    }
  }

  function renderSourceState() {
    const s = state.source;
    const saveBtn = $('btn-source-save');
    if (saveBtn) saveBtn.disabled = !(state.write && s.dirty && s.valid !== false);
    const status = $('source-status');
    if (status) {
      let text = '';
      let cls = 'source-status ';
      if (s.checking) { text = '校验中'; cls += 'muted'; }
      else if (s.valid === false) { text = s.diagnostics.length + ' 处错误'; cls += 'status-err'; }
      else { text = '校验通过'; cls += 'status-ok'; }
      if (s.dirty) text += ' · 未保存';
      status.textContent = text;
      status.className = cls;
    }
    const gutter = $('source-gutter');
    if (gutter) {
      const lines = String(s.text).split('\n');
      const errLines = new Set();
      for (const d of s.diagnostics) {
        if (d && d.line != null && d.line > 0) errLines.add(d.line);
      }
      clear(gutter);
      for (let i = 1; i <= lines.length; i++) {
        gutter.appendChild(el('div', 'gl' + (errLines.has(i) ? ' gl-err' : ''), i));
      }
      const ta = $('source-input');
      if (ta) gutter.scrollTop = ta.scrollTop;
    }
    renderSourceDiags();
  }

  function renderSourceDiags() {
    const box = $('source-diags');
    if (!box) return;
    clear(box);
    const s = state.source;
    if (!idx(s.diagnostics).length) return;
    for (const d of s.diagnostics) {
      if (!d) continue;
      const item = el('button', 'diag-item');
      item.type = 'button';
      const loc = [];
      if (d.line != null) loc.push('第 ' + d.line + ' 行');
      if (d.col != null) loc.push('第 ' + d.col + ' 列');
      item.appendChild(el('span', 'diag-loc', loc.length ? loc.join(' ') : '规则书'));
      item.appendChild(el('span', 'diag-msg', d.message || ''));
      if (d.code) item.title = d.code;
      const lineNo = d.line;
      item.addEventListener('click', function () { jumpToLine(lineNo); });
      box.appendChild(item);
    }
  }

  function jumpToLine(line) {
    const ta = $('source-input');
    if (!ta || line == null || !(line >= 1)) return;
    const lines = ta.value.split('\n');
    let pos = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    const lineEnd = pos + (lines[line - 1] != null ? lines[line - 1].length : 0);
    ta.focus();
    ta.setSelectionRange(pos, lineEnd);
    const lh = parseFloat(window.getComputedStyle(ta).lineHeight) || 20;
    ta.scrollTop = Math.max(0, (line - 1) * lh - 80);
    if ($('source-gutter')) $('source-gutter').scrollTop = ta.scrollTop;
  }

  function onSourceInput() {
    const s = state.source;
    const ta = $('source-input');
    if (!ta) return;
    s.text = ta.value;
    s.dirty = s.text !== s.original;
    s.checking = true;
    s.valid = s.valid === false ? false : true;
    renderSourceState();
    if (s.timer) clearTimeout(s.timer);
    s.timer = setTimeout(function () { validateSource(); }, 320);
  }

  async function validateSource() {
    const s = state.source;
    const text = s.text;
    const seq = ++s.seq;
    s.checking = true;
    renderSourceState();
    const res = await postSource('validate', { path: s.file, source: text });
    if (seq !== s.seq) return;
    s.checking = false;
    if (res.ok) {
      s.valid = true;
      s.diagnostics = [];
    } else {
      s.valid = false;
      s.diagnostics = idx(res.diagnostics);
      if (!s.diagnostics.length) {
        s.diagnostics = [{ severity: 'error', code: res.code || null, message: res.message || '校验失败', file: s.file, line: null, col: null }];
      }
    }
    renderSourceState();
    return res;
  }

  async function onSourceSave() {
    if (!state.write) return;
    const s = state.source;
    if (!s.dirty) return;
    const check = await validateSource();
    if (!check || !check.ok) return;
    openConfirm('保存规则书', [
      ['文件', s.file],
      ['保存后', '重新装载规则书，对局回到初始局面'],
    ], async function () {
      const res = await postSource('save', { path: s.file, source: s.text, confirm: true });
      if (!res.ok) {
        s.valid = false;
        const diags = idx(res.diagnostics);
        s.diagnostics = diags.length ? diags : [{ severity: 'error', code: res.code || null, message: res.message || '保存失败', file: s.file, line: null, col: null }];
        renderSourceState();
        return;
      }
      s.original = s.text;
      s.dirty = false;
      const opened = await postApp('/api/project/open', { id: state.project.id });
      if (opened.ok) {
        clear($('home-error'));
        await enterProject(opened.data, { section: 'source' });
      }
    });
  }

  async function runQuery() {
    if (!state.project) return;
    const input = $('query-input');
    const box = clear($('query-result'));
    if (!input || !box) return;
    const query = input.value;
    if (!query || !query.trim()) return;
    const env = await invoke('query.run', { workspaceId: state.project.workspaceId, query: query, limit: 100 });
    if (!env.ok) { box.appendChild(errBox(env)); return; }
    const cols = idx(env.data && env.data.columns).map(function (c) {
      if (c && typeof c === 'object') return { name: String(c.name == null ? '' : c.name), type: c.type == null ? null : String(c.type) };
      return { name: String(c), type: null };
    });
    box.appendChild(el('div', 'muted', (env.data && env.data.rowCount != null ? env.data.rowCount : 0) + ' 行'));
    renderGrid(box, cols, idx(env.data && env.data.rows));
  }

  // ------------------------------------------------------------ 初始化

  function bind() {
    const home = $('btn-home');
    if (home) home.addEventListener('click', function () { showHome(); renderHome(); });
    const nav = $('section-nav');
    if (nav) {
      const btns = nav.querySelectorAll('button[data-section]');
      for (let i = 0; i < btns.length; i++) {
        (function (b) {
          b.addEventListener('click', function () { switchSection(b.getAttribute('data-section')); });
        })(btns[i]);
      }
    }
    const newBtn = $('btn-new-project');
    if (newBtn) newBtn.addEventListener('click', onNewProject);
    const nameInput = $('new-project-name');
    if (nameInput) {
      nameInput.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') onNewProject(); });
    }
    const ok = $('confirm-accept');
    if (ok) ok.addEventListener('click', function () { closeConfirm(true); });
    const cancel = $('confirm-cancel');
    if (cancel) cancel.addEventListener('click', function () { closeConfirm(false); });
  }

  async function init() {
    bind();
    await loadMode();
    await loadProjects();
    renderHome();
    showHome();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
