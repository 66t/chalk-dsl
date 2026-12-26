'use strict';

/**
 * CHALK R3-8 Workbench 只读外壳 · 前端（原生 JS，无第三方依赖、无构建、无外部资源）
 *
 * 边界（docs/spec/CHALK-R3-SUBSET.md §10）：
 *  - 全部数据经同源 POST /api/invoke 调 Host API v1；不解析源码、不直接读文件；
 *  - 只使用白名单只读方法（workspace.validate/open/close/list、objects.list/describe、
 *    table.read、query.run、command.dryRun、analyze.explainUnavailable、analyze.impact）；
 *  - 界面不提供任何写入口（无执行/保存/迁移按钮）；
 *  - 安全：渲染只用 createElement + textContent，禁止把数据当 HTML 注入（不用任何 HTML 字符串 API）；
 *  - 只读语义由服务端白名单 + 只读 Host 双保险，前端不是安全边界。
 */

(function () {
  // 界面只用到这些只读方法；服务端白名单是权威判定点。
  const READONLY_METHODS = [
    'workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
    'objects.list', 'objects.describe', 'table.read', 'query.run',
    'command.dryRun', 'analyze.explainUnavailable', 'analyze.impact',
  ];
  void READONLY_METHODS;

  const KIND_GROUPS = [
    { kind: 'type', label: '类型' },
    { kind: 'enum', label: '枚举' },
    { kind: 'table', label: '静态表' },
    { kind: 'save-table', label: '存档表' },
    { kind: 'rule', label: '规则' },
    { kind: 'view', label: '视图' },
    { kind: 'constraint', label: '约束' },
    { kind: 'operation', label: '操作' },
    { kind: 'command', label: '命令' },
  ];
  const TABLE_KINDS = { 'table': true, 'save-table': true, 'view': true };
  const OBJECT_PAGE = 200;
  const DEFAULT_TABLE_LIMIT = 50;
  const DEFAULT_QUERY_LIMIT = 100;
  const DEFAULT_QUERY = 'SELECT i.id AS id, i.kind AS kind\nFROM Item AS i\nORDER BY id ASC';

  const KEY_LABELS = {
    module: '模块', storage: '存储', columns: '列', keys: '键', span: '定义位置',
    dependsOn: '依赖', ruleCount: '规则数', rules: '规则', definition: '定义',
    recursive: '递归', goalCount: '目标数', params: '参数', requiresRefs: 'REQUIRES 引用',
    where: 'WHERE', effects: '效果', operation: '操作', values: '枚举值',
    file: '文件', line: '行', col: '列',
  };

  const state = {
    workspaceId: null,
    revision: 0,
    system: null,
    summary: null,
    modules: [],
    objects: [],
    objectsCursor: null,
    objectsTruncated: false,
    objectsTotal: 0,
    selected: null,
  };

  const tableState = { name: null, cursor: null, next: null, prev: [], limit: DEFAULT_TABLE_LIMIT };
  const queryState = { next: null };

  // ------------------------------------------------------------ DOM helpers

  function $(id) {
    return document.getElementById(id);
  }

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

  function setMsg(id, text, kind) {
    const box = $(id);
    if (!box) return;
    box.textContent = text == null ? '' : String(text);
    box.className = 'message' + (kind ? ' message-' + kind : '');
  }

  function formatValue(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    try {
      return JSON.stringify(v);
    } catch (e) {
      return String(v);
    }
  }

  function normalizeColumns(cols) {
    if (!Array.isArray(cols)) return [];
    return cols.map(function (c) {
      if (c && typeof c === 'object') {
        return { name: c.name == null ? '' : String(c.name), type: c.type == null ? null : String(c.type) };
      }
      return { name: String(c), type: null };
    });
  }

  function normalizeRows(rows, columns) {
    if (!Array.isArray(rows)) return [];
    return rows.map(function (r) {
      if (Array.isArray(r)) return r;
      if (r && typeof r === 'object') return columns.map(function (c) { return r[c.name]; });
      return [r];
    });
  }

  function parseLimit(text, fallback) {
    const n = Number(String(text == null ? '' : text).trim());
    if (!Number.isInteger(n) || n <= 0) return fallback;
    return n;
  }

  // ------------------------------------------------------------ Host 调用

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
      return failed('E_WB_NETWORK', '无法连接本地 Workbench 服务');
    }
    let body = null;
    try {
      body = await resp.json();
    } catch (e) {
      body = null;
    }
    if (!body || typeof body !== 'object') {
      return failed('E_WB_BAD_RESPONSE', '服务返回非 JSON 响应（HTTP ' + resp.status + '）');
    }
    return body;
  }

  function failed(code, message) {
    return {
      ok: false, kind: 'error', code: code, message: message, data: {},
      revision: 0, workspaceId: null, phase: 'workbench',
      truncated: false, nextCursor: null, citations: [], diagnostics: [], apiVersion: null,
    };
  }

  // ------------------------------------------------------------ 错误/诊断渲染

  function describeRelated(r) {
    if (!r || typeof r !== 'object') return formatValue(r);
    const parts = [];
    if (r.kind) parts.push(String(r.kind));
    if (r.template) parts.push('模板 ' + r.template);
    if (r.file) parts.push(String(r.file));
    if (r.line != null) parts.push('行 ' + r.line);
    if (r.col != null) parts.push('列 ' + r.col);
    const skip = { kind: 1, template: 1, file: 1, line: 1, col: 1 };
    for (const k of Object.keys(r)) {
      if (skip[k]) continue;
      parts.push(k + '=' + formatValue(r[k]));
    }
    return parts.join(' · ');
  }

  function appendDiagnostics(container, diagnostics) {
    if (!Array.isArray(diagnostics) || diagnostics.length === 0) return;
    const list = el('ul', 'diag-list');
    for (const d of diagnostics) {
      if (!d || typeof d !== 'object') continue;
      const li = el('li', 'diag-item');
      const head = el('div', 'diag-head');
      head.appendChild(el('span', 'diag-code', d.code || 'DIAG'));
      if (d.severity) head.appendChild(el('span', 'diag-sev', String(d.severity)));
      const pos = [];
      if (d.file) pos.push(String(d.file));
      if (d.line != null) pos.push('行 ' + d.line);
      if (d.col != null) pos.push('列 ' + d.col);
      if (d.phase) pos.push('阶段 ' + d.phase);
      if (pos.length) head.appendChild(el('span', 'diag-pos', pos.join(' · ')));
      li.appendChild(head);
      if (d.message) li.appendChild(el('div', 'diag-msg', d.message));
      if (Array.isArray(d.related) && d.related.length) {
        const rel = el('ul', 'diag-related');
        for (const r of d.related) rel.appendChild(el('li', null, describeRelated(r)));
        li.appendChild(rel);
      }
      list.appendChild(li);
    }
    container.appendChild(list);
  }

  function renderError(container, env) {
    clear(container);
    const box = el('div', 'error-box');
    box.appendChild(el('div', 'err-code', '错误 ' + (env.code || 'UNKNOWN')));
    if (env.message) box.appendChild(el('div', 'err-msg', env.message));
    if (env.phase) box.appendChild(el('div', 'err-phase', '阶段 ' + env.phase + (env.apiVersion ? ' · API ' + env.apiVersion : '')));
    appendDiagnostics(box, env.diagnostics);
    container.appendChild(box);
  }

  // ------------------------------------------------------------ 表格渲染

  function renderGrid(container, columns, rows, meta) {
    clear(container);
    if (meta && meta.length) {
      const info = el('div', 'meta');
      for (const m of meta) info.appendChild(el('span', 'meta-item', m));
      container.appendChild(info);
    }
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
        tr.appendChild(el('td', null, formatValue(Array.isArray(row) ? row[i] : undefined)));
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    container.appendChild(wrap);
    if (rows.length === 0) container.appendChild(el('div', 'hint', '没有数据行'));
  }

  // ------------------------------------------------------------ 顶部状态 / 会话

  function updateHeader() {
    const box = clear($('ws-status'));
    if (!state.workspaceId) {
      box.appendChild(el('span', 'status-item status-none', '未打开工作区'));
      return;
    }
    box.appendChild(el('span', 'status-item status-ws', '工作区 ' + state.workspaceId));
    box.appendChild(el('span', 'status-item status-rev', 'revision ' + state.revision));
    if (state.system) {
      box.appendChild(el('span', 'status-item',
        'system ' + state.system.systemVersion + ' / language ' + state.system.languageVersion));
    }
    if (state.contentPack) {
      box.appendChild(el('span', 'status-item',
        '内容包 ' + state.contentPack.name + ' v' + state.contentPack.version));
    }
  }

  function summaryPairs(summary) {
    if (!summary || typeof summary !== 'object') return [];
    const pairs = [];
    const push = function (k, v) { pairs.push([k, v]); };
    if (summary.systemVersion != null) push('systemVersion', summary.systemVersion);
    if (summary.languageVersion != null) push('languageVersion', summary.languageVersion);
    if (summary.types != null) push('类型', summary.types);
    if (summary.enums != null) push('枚举', summary.enums);
    if (summary.tables && typeof summary.tables === 'object') {
      push('静态表', summary.tables.static);
      push('存档表', summary.tables.save);
    }
    if (summary.rules != null) push('规则', summary.rules);
    if (summary.ruleRelations != null) push('规则关系', summary.ruleRelations);
    if (summary.views != null) push('视图', summary.views);
    if (summary.constraints != null) push('约束', summary.constraints);
    if (summary.operations != null) push('操作', summary.operations);
    if (summary.commands != null) push('命令', summary.commands);
    if (summary.strata != null) push('分层', summary.strata);
    if (summary.contentPack && typeof summary.contentPack === 'object') {
      push('内容包', summary.contentPack.name + ' v' + summary.contentPack.version);
    }
    return pairs;
  }

  function renderSession() {
    const box = clear($('session-summary'));
    if (!state.workspaceId) return;
    box.appendChild(el('div', 'detail-title', '当前工作区'));
    const dl = el('dl', 'kv');
    dl.appendChild(el('dt', null, 'workspaceId'));
    dl.appendChild(el('dd', null, state.workspaceId));
    dl.appendChild(el('dt', null, 'revision'));
    dl.appendChild(el('dd', null, String(state.revision)));
    if (state.modules.length) {
      dl.appendChild(el('dt', null, '模块'));
      const dd = el('dd');
      const ul = el('ul', 'kv-list');
      for (const m of state.modules) {
        ul.appendChild(el('li', null,
          (m.name || '?') + ' · ' + (m.file || '?') + (m.entry ? '（入口）' : '')));
      }
      dd.appendChild(ul);
      dl.appendChild(dd);
    }
    const pairs = summaryPairs(state.summary);
    for (const p of pairs) {
      dl.appendChild(el('dt', null, String(p[0])));
      dl.appendChild(el('dd', null, p[1] == null ? '—' : String(p[1])));
    }
    box.appendChild(dl);
  }

  function resetSession() {
    state.workspaceId = null;
    state.revision = 0;
    state.system = null;
    state.summary = null;
    state.modules = [];
    state.objects = [];
    state.objectsCursor = null;
    state.objectsTruncated = false;
    state.objectsTotal = 0;
    state.selected = null;
    tableState.name = null;
    tableState.cursor = null;
    tableState.next = null;
    tableState.prev = [];
    queryState.next = null;
    clear($('object-tree'));
    clear($('objects-meta'));
    clear($('object-detail'));
    clear($('table-result'));
    clear($('table-message'));
    clear($('query-result'));
    clear($('query-message'));
    clear($('table-select'));
    setMsg('table-message', '', null);
    setMsg('query-message', '', null);
    renderTree();
    renderSession();
    updateHeader();
    updateTableButtons();
    updateQueryButtons();
  }

  // ------------------------------------------------------------ 工作区面板

  function readWorkspaceInput() {
    const sys = $('input-system').value.trim();
    const content = $('input-content').value.trim();
    const input = { systemPaths: sys ? [sys] : [] };
    if (content) input.contentPaths = [content];
    return input;
  }

  async function onValidate() {
    const input = readWorkspaceInput();
    if (!input.systemPaths.length) {
      setMsg('workspace-message', '请填写系统文件路径（相对工作区根）', 'error');
      return;
    }
    setMsg('workspace-message', '校验中…', 'info');
    const env = await invoke('workspace.validate', input);
    const box = clear($('validate-result'));
    if (!env.ok) {
      setMsg('workspace-message', '校验失败：' + (env.code || 'UNKNOWN'), 'error');
      renderError(box, env);
      return;
    }
    setMsg('workspace-message', '校验通过', 'ok');
    box.appendChild(el('div', 'detail-title', '校验结果'));
    const dl = el('dl', 'kv');
    dl.appendChild(el('dt', null, 'valid'));
    dl.appendChild(el('dd', null, String(env.data && env.data.valid === true)));
    const pairs = summaryPairs(env.data && env.data.summary);
    for (const p of pairs) {
      dl.appendChild(el('dt', null, String(p[0])));
      dl.appendChild(el('dd', null, p[1] == null ? '—' : String(p[1])));
    }
    box.appendChild(dl);
    if (Array.isArray(env.diagnostics) && env.diagnostics.length) appendDiagnostics(box, env.diagnostics);
  }

  async function onOpen() {
    const input = readWorkspaceInput();
    if (!input.systemPaths.length) {
      setMsg('workspace-message', '请填写系统文件路径（相对工作区根）', 'error');
      return;
    }
    setMsg('workspace-message', '校验中…', 'info');
    const v = await invoke('workspace.validate', input);
    const vbox = clear($('validate-result'));
    if (!v.ok) {
      setMsg('workspace-message', '校验失败：' + (v.code || 'UNKNOWN'), 'error');
      renderError(vbox, v);
      return;
    }
    setMsg('workspace-message', '打开中…', 'info');
    const env = await invoke('workspace.open', input);
    if (!env.ok) {
      setMsg('workspace-message', '打开失败：' + (env.code || 'UNKNOWN'), 'error');
      renderError(vbox, env);
      return;
    }
    resetSession();
    state.workspaceId = env.data.workspaceId;
    state.revision = env.revision != null ? env.revision : 0;
    state.system = env.data.system || null;
    state.contentPack = env.data.contentPack || null;
    setMsg('workspace-message',
      '已打开工作区 ' + state.workspaceId + '（revision ' + state.revision + '）', 'ok');
    updateHeader();
    await refreshWorkspaces();
    await loadObjects(false);
  }

  async function refreshWorkspaces() {
    const env = await invoke('workspace.list', {});
    const box = clear($('workspace-list'));
    if (!env.ok) {
      renderError(box, env);
      return;
    }
    const list = idxArray(env.data && env.data.workspaces);
    if (list.length === 0) {
      box.appendChild(el('div', 'hint', '当前没有已打开的工作区'));
    }
    let current = null;
    for (const w of list) {
      if (!w || typeof w !== 'object') continue;
      if (w.workspaceId === state.workspaceId) current = w;
      box.appendChild(renderWorkspaceCard(w));
    }
    if (current) {
      state.summary = current.summary || null;
      state.modules = idxArray(current.modules);
      state.revision = current.revision != null ? current.revision : state.revision;
      renderSession();
    }
    updateHeader();
  }

  function idxArray(v) {
    return Array.isArray(v) ? v : [];
  }

  function renderWorkspaceCard(w) {
    const card = el('div', 'card' + (w.workspaceId === state.workspaceId ? ' card-current' : ''));
    const head = el('div', 'card-head');
    head.appendChild(el('span', 'card-title', w.workspaceId || '?'));
    head.appendChild(el('span', 'card-rev', 'revision ' + (w.revision == null ? '?' : w.revision)));
    const closeBtn = el('button', 'small', '关闭');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', function () { onCloseWorkspace(w.workspaceId); });
    head.appendChild(closeBtn);
    card.appendChild(head);

    const dl = el('dl', 'kv');
    dl.appendChild(el('dt', null, '系统文件'));
    dl.appendChild(el('dd', null, w.systemFile == null ? '—' : String(w.systemFile)));
    dl.appendChild(el('dt', null, '内容包'));
    dl.appendChild(el('dd', null, w.contentFile == null ? '（无）' : String(w.contentFile)));
    if (idxArray(w.modules).length) {
      dl.appendChild(el('dt', null, '模块'));
      const dd = el('dd');
      const ul = el('ul', 'kv-list');
      for (const m of idxArray(w.modules)) {
        if (!m || typeof m !== 'object') continue;
        ul.appendChild(el('li', null, String(m.name || '?') + ' · ' + String(m.file || '?') + (m.entry ? '（入口）' : '')));
      }
      dd.appendChild(ul);
      dl.appendChild(dd);
    }
    for (const p of summaryPairs(w.summary)) {
      dl.appendChild(el('dt', null, String(p[0])));
      dl.appendChild(el('dd', null, p[1] == null ? '—' : String(p[1])));
    }
    card.appendChild(dl);
    return card;
  }

  async function onCloseWorkspace(workspaceId) {
    if (!workspaceId) return;
    const env = await invoke('workspace.close', { workspaceId: workspaceId });
    if (!env.ok) {
      setMsg('workspace-message', '关闭失败：' + (env.code || 'UNKNOWN') + ' ' + (env.message || ''), 'error');
      return;
    }
    if (workspaceId === state.workspaceId) {
      resetSession();
      setMsg('workspace-message', '已关闭工作区 ' + workspaceId, 'ok');
    }
    await refreshWorkspaces();
  }

  // ------------------------------------------------------------ 对象树

  function renderTree() {
    const box = clear($('object-tree'));
    const more = $('btn-objects-more');
    if (!state.workspaceId) {
      box.appendChild(el('div', 'hint', '请先打开工作区'));
      if (more) more.classList.add('hidden');
      return;
    }
    if (state.objects.length === 0) {
      box.appendChild(el('div', 'hint', '没有对象'));
      if (more) more.classList.add('hidden');
      return;
    }
    const byKind = new Map();
    for (const g of KIND_GROUPS) byKind.set(g.kind, []);
    for (const it of state.objects) {
      if (!it || typeof it !== 'object') continue;
      if (!byKind.has(it.kind)) byKind.set(it.kind, []);
      byKind.get(it.kind).push(it);
    }
    const order = KIND_GROUPS.map(function (g) { return g.kind; });
    for (const k of byKind.keys()) if (!order.includes(k)) order.push(k);

    for (const kind of order) {
      const items = byKind.get(kind) || [];
      if (!items.length) continue;
      const group = KIND_GROUPS.find(function (g) { return g.kind === kind; });
      const sec = el('section', 'tree-group');
      sec.appendChild(el('h4', 'tree-group-head', (group ? group.label : kind) + '（' + items.length + '）'));
      const ul = el('ul', 'tree-list');
      for (const it of items) {
        const li = el('li');
        const btn = el('button', 'tree-item');
        btn.type = 'button';
        if (state.selected && state.selected.kind === it.kind && state.selected.name === it.name) {
          btn.className = 'tree-item selected';
        }
        btn.appendChild(el('span', 'obj-name', it.name));
        btn.appendChild(el('span', 'obj-module', it.module || 'main'));
        if (it.summary) btn.title = kind + ' ' + it.name + ' · ' + it.summary;
        btn.addEventListener('click', function () { selectObject(it.kind, it.name); });
        li.appendChild(btn);
        ul.appendChild(li);
      }
      sec.appendChild(ul);
      box.appendChild(sec);
    }
    if (more) {
      if (state.objectsTruncated && state.objectsCursor) {
        more.classList.remove('hidden');
        more.textContent = '加载更多（已 ' + state.objects.length + ' / 共 ' + state.objectsTotal + '）';
      } else {
        more.classList.add('hidden');
      }
    }
  }

  function renderObjectsMeta() {
    const box = clear($('objects-meta'));
    if (!state.workspaceId) return;
    box.appendChild(el('span', 'meta-item',
      '已加载 ' + state.objects.length + ' / 共 ' + state.objectsTotal + ' 个对象'));
    if (state.objectsTruncated) box.appendChild(el('span', 'meta-item meta-warn', '结果被截断（可加载更多）'));
  }

  async function loadObjects(appendMore) {
    if (!state.workspaceId) return;
    const input = { workspaceId: state.workspaceId, limit: OBJECT_PAGE };
    const filter = $('object-filter').value.trim();
    if (filter) input.filter = filter;
    if (appendMore && state.objectsCursor) input.cursor = state.objectsCursor;
    const env = await invoke('objects.list', input);
    if (!env.ok) {
      state.objects = [];
      state.objectsCursor = null;
      state.objectsTruncated = false;
      state.objectsTotal = 0;
      renderTree();
      renderError(clear($('objects-meta')), env);
      updateTableSelect();
      return;
    }
    const items = idxArray(env.data && env.data.items);
    state.objects = appendMore ? state.objects.concat(items) : items;
    state.objectsCursor = env.nextCursor || null;
    state.objectsTruncated = Boolean(env.truncated);
    state.objectsTotal = env.data && typeof env.data.total === 'number' ? env.data.total : state.objects.length;
    if (env.revision != null) state.revision = env.revision;
    renderTree();
    renderObjectsMeta();
    updateTableSelect();
    updateHeader();
  }

  async function selectObject(kind, name) {
    state.selected = { kind: kind, name: name };
    renderTree();
    const box = $('object-detail');
    if (!state.workspaceId) return;
    const env = await invoke('objects.describe', { workspaceId: state.workspaceId, kind: kind, name: name });
    if (!env.ok) {
      renderError(box, env);
      return;
    }
    const obj = env.data || {};
    clear(box);
    box.appendChild(el('div', 'detail-title', kind + ' · ' + name + (obj.module ? '（模块 ' + obj.module + '）' : '')));
    const dl = el('dl', 'kv');
    for (const key of Object.keys(obj)) {
      if (key === 'kind' || key === 'name') continue;
      dl.appendChild(el('dt', null, KEY_LABELS[key] || key));
      dl.appendChild(buildValueNode(obj[key]));
    }
    box.appendChild(dl);
    box.appendChild(el('div', 'meta-item', 'revision ' + (env.revision == null ? '?' : env.revision)));
  }

  function buildValueNode(value) {
    const dd = el('dd');
    if (value === null || value === undefined) {
      dd.textContent = '—';
      return dd;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        dd.textContent = '（空）';
        return dd;
      }
      const ul = el('ul', 'kv-list');
      for (const item of value) {
        const li = el('li');
        if (item && typeof item === 'object') {
          const parts = [];
          for (const k of Object.keys(item)) parts.push(k + ': ' + formatValue(item[k]));
          li.textContent = parts.join(', ');
        } else {
          li.textContent = formatValue(item);
        }
        ul.appendChild(li);
      }
      dd.appendChild(ul);
      return dd;
    }
    if (typeof value === 'object') {
      const keys = Object.keys(value);
      if (keys.length === 0) {
        dd.textContent = formatValue(value);
        return dd;
      }
      for (const k of keys) {
        dd.appendChild(el('div', 'kv-sub', (KEY_LABELS[k] || k) + ': ' + formatValue(value[k])));
      }
      return dd;
    }
    dd.textContent = formatValue(value);
    return dd;
  }

  // ------------------------------------------------------------ 只读表格浏览

  function updateTableSelect() {
    const sel = $('table-select');
    if (!sel) return;
    const prev = sel.value;
    clear(sel);
    const placeholder = el('option', null, '（选择表 / 存档表 / 视图）');
    placeholder.value = '';
    sel.appendChild(placeholder);
    const names = [];
    for (const it of state.objects) {
      if (!it || !TABLE_KINDS[it.kind]) continue;
      if (names.some(function (n) { return n === it.kind + '::' + it.name; })) continue;
      const id = it.kind + '::' + it.name;
      names.push(id);
      const opt = el('option', null, it.kind + ' · ' + it.name + (it.module ? '（模块 ' + it.module + '）' : ''));
      opt.value = id;
      sel.appendChild(opt);
    }
    if (prev && names.includes(prev)) sel.value = prev;
  }

  function updateTableButtons() {
    const nextBtn = $('btn-table-next');
    const prevBtn = $('btn-table-prev');
    if (nextBtn) nextBtn.disabled = !(state.workspaceId && tableState.next);
    if (prevBtn) prevBtn.disabled = !(state.workspaceId && tableState.prev.length > 0);
  }

  async function tableRead(reset) {
    if (!state.workspaceId) {
      setMsg('table-message', '请先打开工作区', 'error');
      return;
    }
    if (reset) {
      const sel = $('table-select');
      const v = sel ? sel.value : '';
      if (!v) {
        setMsg('table-message', '请选择表 / 存档表 / 视图', 'error');
        return;
      }
      const idx = v.indexOf('::');
      tableState.name = idx >= 0 ? v.slice(idx + 2) : v;
      tableState.cursor = null;
      tableState.next = null;
      tableState.prev = [];
    }
    if (!tableState.name) {
      setMsg('table-message', '请选择表 / 存档表 / 视图', 'error');
      return;
    }
    const limit = parseLimit($('table-limit').value, DEFAULT_TABLE_LIMIT);
    tableState.limit = limit;
    const input = { workspaceId: state.workspaceId, name: tableState.name, limit: limit };
    if (tableState.cursor) input.cursor = tableState.cursor;
    setMsg('table-message', '读取中…', 'info');
    const env = await invoke('table.read', input);
    const box = $('table-result');
    if (!env.ok) {
      tableState.next = null;
      setMsg('table-message', '读取失败：' + (env.code || 'UNKNOWN'), 'error');
      renderError(box, env);
      updateTableButtons();
      return;
    }
    tableState.next = env.nextCursor || null;
    const columns = normalizeColumns(env.data.columns);
    const rows = normalizeRows(env.data.rows, columns);
    const meta = [
      '表 ' + formatValue(env.data.name),
      '类别 ' + formatValue(env.data.kind),
      '本页 ' + env.data.rowCount + ' 行',
      '总计 ' + env.data.total + ' 行',
      'revision ' + env.revision,
      env.truncated ? '还有下一页' : '已到末页',
    ];
    renderGrid(box, columns, rows, meta);
    setMsg('table-message',
      '已读取 ' + env.data.name + '（本页 ' + env.data.rowCount + ' / 共 ' + env.data.total + '）', 'ok');
    updateTableButtons();
  }

  function tableNext() {
    if (!tableState.next) return;
    tableState.prev.push(tableState.cursor);
    tableState.cursor = tableState.next;
    tableState.next = null;
    tableRead(false);
  }

  function tablePrev() {
    if (!tableState.prev.length) return;
    tableState.cursor = tableState.prev.pop();
    tableState.next = null;
    tableRead(false);
  }

  // ------------------------------------------------------------ 查询编辑器

  function updateQueryButtons() {
    const btn = $('btn-query-more');
    if (btn) btn.disabled = !(state.workspaceId && queryState.next);
  }

  async function runQuery(reset) {
    if (!state.workspaceId) {
      setMsg('query-message', '请先打开工作区', 'error');
      return;
    }
    const query = $('query-input').value;
    if (!query || !query.trim()) {
      setMsg('query-message', '请输入查询语句', 'error');
      return;
    }
    const limit = parseLimit($('query-limit').value, DEFAULT_QUERY_LIMIT);
    const input = { workspaceId: state.workspaceId, query: query, limit: limit };
    if (!reset && queryState.next) input.cursor = queryState.next;
    setMsg('query-message', '查询中…', 'info');
    const env = await invoke('query.run', input);
    const box = $('query-result');
    if (!env.ok) {
      queryState.next = null;
      setMsg('query-message',
        '查询失败：' + (env.code || 'UNKNOWN') + (env.message ? ' · ' + env.message : ''), 'error');
      renderError(box, env);
      updateQueryButtons();
      return;
    }
    queryState.next = env.nextCursor || null;
    const columns = normalizeColumns(env.data.columns);
    const rows = normalizeRows(env.data.rows, columns);
    renderGrid(box, columns, rows, [
      env.data.rowCount + ' 行（总计 ' + env.data.total + '）',
      '耗时 ' + env.data.elapsedMs + ' ms',
      'revision ' + env.revision,
      env.data.truncated ? '结果被截断（可继续下一页）' : '完整结果',
    ]);
    setMsg('query-message',
      '查询成功：' + env.data.rowCount + ' 行 / 共 ' + env.data.total + ' 行（' + env.data.elapsedMs + ' ms）', 'ok');
    updateQueryButtons();
  }

  // ------------------------------------------------------------ 初始化

  function init() {
    const badge = $('readonly-badge');
    if (badge) {
      badge.title = '只读模式：数据全部经只读 Host API 获取，界面不提供执行/保存/迁移入口';
    }
    $('btn-validate').addEventListener('click', onValidate);
    $('btn-open').addEventListener('click', onOpen);
    $('btn-refresh-ws').addEventListener('click', refreshWorkspaces);
    $('btn-refresh-objects').addEventListener('click', function () { loadObjects(false); });
    $('btn-objects-more').addEventListener('click', function () { loadObjects(true); });
    $('btn-table-read').addEventListener('click', function () { tableRead(true); });
    $('btn-table-next').addEventListener('click', tableNext);
    $('btn-table-prev').addEventListener('click', tablePrev);
    $('btn-query-run').addEventListener('click', function () { runQuery(true); });
    $('btn-query-more').addEventListener('click', function () { runQuery(false); });
    $('table-select').addEventListener('change', function () { updateTableButtons(); });
    $('object-filter').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') loadObjects(false);
    });
    $('query-input').value = DEFAULT_QUERY;

    renderTree();
    renderObjectsMeta();
    renderSession();
    updateHeader();
    updateTableButtons();
    updateQueryButtons();
    refreshWorkspaces();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
