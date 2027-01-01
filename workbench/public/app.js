'use strict';

/**
 * CHALK Workbench MVP 前端（R3-8 只读外壳 → R4-10 MVP；原生 JS，无第三方依赖、无构建、无外部资源）
 *
 * 边界（docs/spec/CHALK-R3-SUBSET.md §10、CHALK-R4-SUBSET.md §8）：
 *  - 全部数据经同源 POST /api/invoke 调 Host API；不解析源码、不直接读文件；
 *  - 模式由服务端只读自描述 GET /api/mode 决定：默认只读（写入口禁用）；
 *    服务以 --enable-write 启动时进入可写模式，写方法（command.execute/save.save/save.load/
 *    save.migrate）必须经确认对话框并附 confirm:true，同时携带 expectedRevision 与 requestId；
 *  - 安全：渲染只用 createElement + textContent，绝不把数据当 HTML 注入（不用任何 HTML 字符串 API）；
 *  - 只读/写语义由服务端白名单 + Host 权限双保险，前端不是安全边界。
 */

(function () {
  // 界面用到的只读方法（服务端白名单是权威判定点）；写方法仅在可写模式经确认后调用。
  const READONLY_METHODS = [
    'workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list', 'workspace.source',
    'objects.list', 'objects.describe', 'table.read', 'query.run', 'command.dryRun',
    'analyze.explainUnavailable', 'analyze.impact', 'analyze.prove',
    'save.list', 'save.inspect', 'save.verify', 'save.replay',
  ];
  const WRITE_METHODS = ['command.execute', 'save.save', 'save.load', 'save.migrate'];
  void READONLY_METHODS;
  void WRITE_METHODS;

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
    mode: 'readonly',
    enableWrite: false,
    writeMethods: [],
    workspaceId: null,
    revision: 0,
    system: null,
    contentPack: null,
    summary: null,
    modules: [],
    objects: [],
    objectsCursor: null,
    objectsTruncated: false,
    objectsTotal: 0,
    selected: null,
    commands: [],
    commandName: null,
    commandParams: [],
    enumValues: {},
    lastDry: null,
    lastPreview: null,
  };

  const tableState = { name: null, cursor: null, next: null, prev: [], limit: DEFAULT_TABLE_LIMIT };
  const queryState = { next: null };
  let requestSeq = 0;
  let pendingConfirm = null;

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

  function on(id, evName, fn) {
    const node = $(id);
    if (node) node.addEventListener(evName, fn);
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

  function newRequestId(prefix) {
    requestSeq++;
    return prefix + '-' + requestSeq + '-' + Math.random().toString(36).slice(2, 10);
  }

  function idxArray(v) {
    return Array.isArray(v) ? v : [];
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

  /** 写方法统一入口：在确认对话框通过后才调用，并附 HTTP 层 confirm:true（服务端转发 Host 前剥离）。 */
  function invokeWrite(method, input) {
    const out = Object.assign({}, input);
    out.confirm = true;
    return invoke(method, out);
  }

  // ------------------------------------------------------------ 模式（只读 / 可写）

  async function loadMode() {
    let info = null;
    try {
      const r = await fetch('/api/mode', { credentials: 'same-origin' });
      info = await r.json();
    } catch (e) {
      info = null;
    }
    if (info && info.ok) {
      state.mode = info.mode === 'write' ? 'write' : 'readonly';
      state.enableWrite = info.enableWrite === true;
      state.writeMethods = idxArray(info.writeMethods);
    } else {
      state.mode = 'readonly';
      state.enableWrite = false;
      state.writeMethods = [];
    }
    renderMode();
  }

  function renderMode() {
    const badge = $('readonly-badge');
    if (badge) {
      if (state.enableWrite) {
        badge.textContent = '可写模式（逐次确认）';
        badge.className = 'badge badge-write';
        badge.title = '可写模式：写方法（' + state.writeMethods.join('、') + '）每次调用须经确认对话框并带 confirm:true';
      } else {
        badge.textContent = '只读模式';
        badge.className = 'badge badge-readonly';
        badge.title = '只读模式：数据全部经只读 Host API 获取，界面不提供执行/保存/迁移入口';
      }
    }
    syncWriteControls();
  }

  function syncWriteControls() {
    const writable = Boolean(state.enableWrite && state.workspaceId);
    const ids = ['btn-execute', 'btn-save-snapshot', 'btn-save-load', 'btn-migrate-dry', 'btn-migrate'];
    for (const id of ids) {
      const b = $(id);
      if (b) b.disabled = !writable;
    }
    const srcSave = $('btn-source-save');
    if (srcSave) srcSave.disabled = !state.enableWrite;
  }

  // ------------------------------------------------------------ 确认对话框

  function openConfirm(title, note, pairs, onAccept) {
    const titleBox = $('confirm-title');
    if (titleBox) titleBox.textContent = title;
    const sum = clear($('confirm-summary'));
    if (sum) {
      if (note) sum.appendChild(el('div', 'hint', note));
      const dl = el('dl', 'kv');
      for (const p of pairs || []) {
        dl.appendChild(el('dt', null, String(p[0])));
        dl.appendChild(el('dd', null, p[1] == null ? '—' : String(p[1])));
      }
      sum.appendChild(dl);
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

  function renderKv(container, pairs) {
    const dl = el('dl', 'kv');
    for (const p of pairs) {
      dl.appendChild(el('dt', null, String(p[0])));
      dl.appendChild(el('dd', null, p[1] == null ? '—' : formatValue(p[1])));
    }
    container.appendChild(dl);
    return dl;
  }

  function renderCitations(container, citations) {
    if (!Array.isArray(citations) || citations.length === 0) return;
    container.appendChild(el('div', 'detail-title', '引用（citations）'));
    const ul = el('ul', 'kv-list');
    for (const c of citations) ul.appendChild(el('li', null, formatValue(c)));
    container.appendChild(ul);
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
    const revBadge = $('rev-badge');
    if (revBadge) revBadge.textContent = state.workspaceId ? ('revision ' + state.revision) : 'revision —';
    const box = clear($('ws-status'));
    if (!box) return;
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
    if (!box || !state.workspaceId) return;
    box.appendChild(el('div', 'detail-title', '当前工作区'));
    const dl = el('dl', 'kv');
    dl.appendChild(el('dt', null, 'workspaceId'));
    dl.appendChild(el('dd', null, state.workspaceId));
    dl.appendChild(el('dt', null, 'revision'));
    dl.appendChild(el('dd', null, String(state.revision)));
    dl.appendChild(el('dt', null, '模式'));
    dl.appendChild(el('dd', null, state.enableWrite ? '可写（写操作需逐次确认）' : '只读'));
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
    state.contentPack = null;
    state.summary = null;
    state.modules = [];
    state.objects = [];
    state.objectsCursor = null;
    state.objectsTruncated = false;
    state.objectsTotal = 0;
    state.selected = null;
    state.commands = [];
    state.commandName = null;
    state.commandParams = [];
    state.enumValues = {};
    state.lastDry = null;
    state.lastPreview = null;
    tableState.name = null;
    tableState.cursor = null;
    tableState.next = null;
    tableState.prev = [];
    queryState.next = null;
    for (const id of ['object-tree', 'objects-meta', 'object-detail', 'table-result', 'query-result',
      'table-select', 'command-select', 'command-form', 'dryrun-view', 'diff-view', 'rng-view',
      'log-view', 'explain-view', 'impact-view', 'proof-view', 'save-list', 'save-inspect-view',
      'save-verify-view', 'migrate-view', 'replay-view']) {
      const box = $(id);
      if (box) clear(box);
    }
    setMsg('table-message', '', null);
    setMsg('query-message', '', null);
    setMsg('command-message', '', null);
    setMsg('save-message', '', null);
    const form = $('command-form');
    if (form) form.appendChild(el('div', 'hint', '打开工作区后选择命令，表单按参数类型生成。'));
    const diffView = $('diff-view');
    if (diffView) diffView.appendChild(el('div', 'hint', '尚无执行结果（diff 按表分组 added / removed / changed）'));
    const proofView = $('proof-view');
    if (proofView) proofView.appendChild(el('div', 'hint', '选择关系与元组后点击「证明」查看证明树。'));
    const saveList = $('save-list');
    if (saveList) saveList.appendChild(el('div', 'hint', '打开工作区后点击「刷新存档列表」（save.list）。'));
    renderTree();
    renderSession();
    updateHeader();
    updateTableButtons();
    updateQueryButtons();
    syncWriteControls();
  }

  // ------------------------------------------------------------ 工作区面板

  const DEFAULT_SYSTEM = 'system.chalk';
  const DEFAULT_CONTENT = 'content.chalkc';

  function readWorkspaceInput() {
    const sys = $('input-system').value.trim();
    const content = $('input-content').value.trim();
    const input = { systemPaths: [sys || DEFAULT_SYSTEM] };
    if (content) input.contentPaths = [content];
    return input;
  }

  /** 首次加载时按工作区根自动探测默认系统文件与内容包，只回填输入框，不产生状态变化。 */
  async function probeWorkspaceDefaults() {
    const sysInput = $('input-system');
    const contentInput = $('input-content');
    if (!sysInput) return;
    const sys = sysInput.value.trim();
    if (!sys || sys === 'main.chalk') {
      const probe = await invoke('workspace.validate', { systemPaths: [DEFAULT_SYSTEM] });
      if (probe.ok) sysInput.value = DEFAULT_SYSTEM;
    }
    if (contentInput && !contentInput.value.trim()) {
      const current = sysInput.value.trim() || DEFAULT_SYSTEM;
      const probe = await invoke('workspace.validate', {
        systemPaths: [current], contentPaths: [DEFAULT_CONTENT],
      });
      if (probe.ok) contentInput.value = DEFAULT_CONTENT;
    }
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
    await loadEnums();
    await refreshCommands();
    await refreshSaveList();
    renderSession();
    syncWriteControls();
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
    if (!box) return;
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
    if (!box || !state.workspaceId) return;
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
    if (!box) return;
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
    if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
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

  // ------------------------------------------------------------ 命令控制台

  async function loadEnums() {
    state.enumValues = {};
    if (!state.workspaceId) return;
    const env = await invoke('objects.list', { workspaceId: state.workspaceId, kinds: ['enum'], limit: OBJECT_PAGE });
    if (!env.ok) return;
    for (const it of idxArray(env.data && env.data.items)) {
      if (!it || typeof it !== 'object' || !it.name) continue;
      const d = await invoke('objects.describe', { workspaceId: state.workspaceId, kind: 'enum', name: it.name });
      if (d.ok && d.data && Array.isArray(d.data.values)) {
        state.enumValues[it.name] = d.data.values.slice();
      } else {
        state.enumValues[it.name] = [];
      }
    }
  }

  async function refreshCommands() {
    const sel = $('command-select');
    if (!sel) return;
    const prev = state.commandName;
    clear(sel);
    state.commands = [];
    const placeholder = el('option', null, '（选择命令）');
    placeholder.value = '';
    sel.appendChild(placeholder);
    if (!state.workspaceId) {
      updateCommandControls();
      return;
    }
    const env = await invoke('objects.list', { workspaceId: state.workspaceId, kinds: ['command'], limit: OBJECT_PAGE });
    if (!env.ok) {
      renderError(clear($('command-message')), env);
      updateCommandControls();
      return;
    }
    const items = idxArray(env.data && env.data.items);
    for (const it of items) {
      if (!it || typeof it !== 'object' || it.kind !== 'command' || !it.name) continue;
      state.commands.push(it.name);
      const opt = el('option', null, it.name);
      opt.value = it.name;
      sel.appendChild(opt);
    }
    if (prev && state.commands.includes(prev)) {
      sel.value = prev;
    } else {
      state.commandName = null;
      state.commandParams = [];
    }
    updateCommandControls();
    if (state.commandName) await loadCommandDef(state.commandName);
  }

  function updateCommandControls() {
    const sel = $('command-select');
    const btnDry = $('btn-dry-run');
    if (btnDry) btnDry.disabled = !(state.workspaceId && state.commandName);
    if (sel) sel.disabled = !state.workspaceId;
  }

  async function onCommandChange() {
    const sel = $('command-select');
    const name = sel ? sel.value : '';
    const form = $('command-form');
    if (!name) {
      state.commandName = null;
      state.commandParams = [];
      state.lastDry = null;
      if (form) {
        clear(form);
        form.appendChild(el('div', 'hint', '打开工作区后选择命令，表单按参数类型生成。'));
      }
      updateCommandControls();
      return;
    }
    await loadCommandDef(name);
  }

  async function loadCommandDef(name) {
    const form = $('command-form');
    if (!form) return;
    if (!state.workspaceId) return;
    const env = await invoke('objects.describe', { workspaceId: state.workspaceId, kind: 'command', name: name });
    if (!env.ok) {
      renderError(form, env);
      return;
    }
    const def = env.data || {};
    state.commandName = name;
    state.commandParams = Array.isArray(def.params) ? def.params : [];
    state.lastDry = null;
    clear(form);
    form.appendChild(el('div', 'detail-title',
      '命令 ' + name + (def.operation ? ' → 操作 ' + def.operation : '') + (def.module ? '（模块 ' + def.module + '）' : '')));
    if (state.commandParams.length === 0) {
      form.appendChild(el('div', 'hint', '该命令没有参数'));
    }
    for (const p of state.commandParams) {
      if (!p || !p.name) continue;
      const row = el('div', 'arg-row');
      const lab = el('label', 'arg-label', p.name + ' · ' + (p.type == null ? '?' : p.type));
      lab.setAttribute('for', 'cmd-arg-' + p.name);
      row.appendChild(lab);
      let ctl;
      if (p.type === 'Bool') {
        ctl = el('select', 'arg-input');
        for (const opt of [['', '（未填）'], ['true', 'true'], ['false', 'false']]) {
          const o = el('option', null, opt[1]);
          o.value = opt[0];
          ctl.appendChild(o);
        }
      } else if (Object.prototype.hasOwnProperty.call(state.enumValues, String(p.type))) {
        ctl = el('select', 'arg-input');
        const ph = el('option', null, '（选择 ' + p.type + '）');
        ph.value = '';
        ctl.appendChild(ph);
        for (const v of state.enumValues[String(p.type)]) {
          const o = el('option', null, formatValue(v));
          o.value = String(v);
          ctl.appendChild(o);
        }
      } else {
        ctl = el('input', 'arg-input');
        ctl.type = 'text';
        ctl.placeholder = p.type == null ? '' : String(p.type);
        ctl.spellcheck = false;
        ctl.autocomplete = 'off';
      }
      ctl.id = 'cmd-arg-' + p.name;
      ctl.setAttribute('data-arg', String(p.name));
      ctl.setAttribute('data-type', p.type == null ? '' : String(p.type));
      row.appendChild(ctl);
      form.appendChild(row);
    }
    updateCommandControls();
    setMsg('command-message', '已选择命令 ' + name + '，可先「检查可用性」（不改 revision）', 'info');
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
    if (Object.prototype.hasOwnProperty.call(state.enumValues, t)) return String(raw);
    // 实体引用 / 其它命名类型：整数文本按整数发送，其余保留字符串
    return /^-?\d+$/.test(s) ? Number(s) : String(raw);
  }

  function readCommandArgs() {
    const args = {};
    const form = $('command-form');
    if (!form) return args;
    const nodes = form.querySelectorAll('[data-arg]');
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const name = node.getAttribute('data-arg');
      const type = node.getAttribute('data-type');
      const raw = node.value;
      if (raw == null || String(raw).trim() === '') continue;
      args[name] = parseArgValue(type, raw);
    }
    return args;
  }

  function goalText(env) {
    if (env && env.data && env.data.failedGoal) return String(env.data.failedGoal);
    return env && env.message ? String(env.message) : '';
  }

  function renderDryRun(env) {
    const box = clear($('dryrun-view'));
    if (!box) return;
    if (env.ok) {
      const d = env.data || {};
      box.appendChild(el('div', 'detail-title', '可用性检查：可用'));
      renderKv(box, [
        ['available', String(d.available === true)],
        ['status', d.status],
        ['command', d.command],
        ['operation', d.operation],
        ['bindings', formatValue(d.bindings || {})],
        ['wouldDrawRng', String(d.wouldDrawRng === true)],
        ['revision（未变化）', env.revision],
      ]);
      return;
    }
    if (env.kind === 'unavailable') {
      const d = env.data || {};
      const warn = el('div', 'unavailable-box');
      warn.appendChild(el('div', 'err-code', '不可用（unavailable）'));
      warn.appendChild(el('div', 'err-msg', env.message || '前置条件不满足'));
      renderKv(warn, [
        ['available', String(d.available === true)],
        ['failedStage', d.failedStage],
        ['failedGoal', d.failedGoal],
        ['wouldDrawRng', String(d.wouldDrawRng === true)],
        ['revision（未变化）', env.revision],
      ]);
      box.appendChild(warn);
      return;
    }
    renderError(box, env);
  }

  async function onDryRun() {
    if (!state.workspaceId) {
      setMsg('command-message', '请先打开工作区', 'error');
      return null;
    }
    if (!state.commandName) {
      setMsg('command-message', '请选择命令', 'error');
      return null;
    }
    const args = readCommandArgs();
    setMsg('command-message', '检查可用性中…', 'info');
    const env = await invoke('command.dryRun', { workspaceId: state.workspaceId, command: state.commandName, args: args });
    state.lastDry = env;
    renderDryRun(env);
    if (env.ok) setMsg('command-message', '命令可用（revision 未变化）', 'ok');
    else if (env.kind === 'unavailable') setMsg('command-message', '命令当前不可用：' + goalText(env) + '（revision 未变化）', 'error');
    else setMsg('command-message', '检查失败：' + (env.code || 'UNKNOWN') + (env.message ? ' · ' + env.message : ''), 'error');
    return env;
  }

  async function onExecute() {
    if (!state.enableWrite) {
      setMsg('command-message', '只读模式不提供执行入口（服务以 --enable-write 启动后可用）', 'error');
      return;
    }
    if (!state.workspaceId) {
      setMsg('command-message', '请先打开工作区', 'error');
      return;
    }
    if (!state.commandName) {
      setMsg('command-message', '请选择命令', 'error');
      return;
    }
    const command = state.commandName;
    const args = readCommandArgs();
    setMsg('command-message', '执行前检查中…', 'info');
    const dry = await invoke('command.dryRun', { workspaceId: state.workspaceId, command: command, args: args });
    state.lastDry = dry;
    renderDryRun(dry);
    if (!dry.ok) {
      if (dry.kind === 'unavailable') setMsg('command-message', '命令不可用：' + goalText(dry) + '（无状态变化）', 'error');
      else setMsg('command-message', '检查失败：' + (dry.code || 'UNKNOWN') + '（无状态变化）', 'error');
      return;
    }
    const rev = state.revision;
    const pairs = [
      ['命令', command],
      ['操作', dry.data.operation],
      ['参数', formatValue(args)],
      ['绑定（dry-run）', formatValue(dry.data.bindings || {})],
      ['当前 revision（expectedRevision）', rev],
      ['成功后的 revision', rev + 1],
    ];
    openConfirm('确认执行命令 ' + command,
      '将写入存档表并推进 revision；确认后以 expectedRevision=' + rev + ' 与一次性 requestId 提交，失败不产生状态变化。',
      pairs, function () { doExecute(command, args, rev); });
  }

  async function doExecute(command, args, expectedRevision) {
    if (!state.workspaceId) return null;
    setMsg('command-message', '执行中…', 'info');
    const env = await invokeWrite('command.execute', {
      workspaceId: state.workspaceId,
      command: command,
      args: args,
      expectedRevision: expectedRevision,
      requestId: newRequestId('cmd'),
    });
    if (!env.ok) {
      renderError(clear($('diff-view')), env);
      clear($('rng-view'));
      clear($('log-view'));
      if (env.code === 'E_STALE_REVISION') {
        const cur = env.data && env.data.currentRevision != null ? env.data.currentRevision : '?';
        setMsg('command-message',
          'revision 已过期（当前 ' + cur + '）：请刷新工作区后重新检查再执行，不会自动重试（无状态变化）', 'error');
        await refreshWorkspaces();
      } else if (env.kind === 'unavailable') {
        setMsg('command-message', '命令不可用：' + goalText(env) + '（无状态变化）', 'error');
      } else {
        setMsg('command-message',
          '执行失败：' + (env.code || 'UNKNOWN') + (env.message ? ' · ' + env.message : '') + '（无状态变化）', 'error');
      }
      return env;
    }
    const res = (env.data && env.data.result) || {};
    setMsg('command-message', '执行成功：revision ' + res.revisionBefore + ' → ' + res.revisionAfter, 'ok');
    state.revision = env.revision != null ? env.revision : state.revision;
    updateHeader();
    renderDiff(res.diff);
    renderRng(res.rngDraws);
    renderLog(res, args);
    await refreshWorkspaces();
    if ($('table-select').value) tableRead(true);
    return env;
  }

  function renderDiff(diff) {
    const box = clear($('diff-view'));
    if (!box) return;
    box.appendChild(el('div', 'detail-title', 'diff（按表分组）'));
    if (!Array.isArray(diff) || diff.length === 0) {
      box.appendChild(el('div', 'hint', '无表变更（diff 为空）'));
      return;
    }
    for (const td of diff) {
      if (!td || typeof td !== 'object') continue;
      const added = idxArray(td.added);
      const removed = idxArray(td.removed);
      const changed = idxArray(td.changed);
      const sec = el('div', 'diff-table');
      sec.appendChild(el('h4', 'tree-group-head',
        '表 ' + formatValue(td.table) + '：added ' + added.length + ' / removed ' + removed.length + ' / changed ' + changed.length));
      for (const row of added) sec.appendChild(el('div', 'diff-line diff-added', '+ ' + formatValue(row)));
      for (const row of removed) sec.appendChild(el('div', 'diff-line diff-removed', '- ' + formatValue(row)));
      for (const ch of changed) {
        if (!ch || typeof ch !== 'object') continue;
        const parts = [];
        for (const c of idxArray(ch.changes)) {
          parts.push(String(c.column) + ': ' + formatValue(c.before) + ' → ' + formatValue(c.after));
        }
        sec.appendChild(el('div', 'diff-line diff-changed',
          '~ key ' + formatValue(ch.key) + ' · ' + parts.join('; ')));
      }
      box.appendChild(sec);
    }
  }

  function renderRng(draws) {
    const box = clear($('rng-view'));
    if (!box) return;
    const list = idxArray(draws);
    box.appendChild(el('div', 'detail-title', 'RNG 抽取（' + list.length + '）'));
    if (list.length === 0) {
      box.appendChild(el('div', 'hint', '本次未消耗随机数'));
      return;
    }
    const ul = el('ul', 'kv-list');
    for (let i = 0; i < list.length; i++) {
      const d = list[i] || {};
      ul.appendChild(el('li', null,
        '#' + (i + 1) + ' RANDOM(' + formatValue(d.lo) + ', ' + formatValue(d.hi) + ') = '
        + formatValue(d.value) + ' · stateAfter=' + formatValue(d.stateAfter)));
    }
    box.appendChild(ul);
  }

  function renderLog(res, args) {
    const box = clear($('log-view'));
    if (!box) return;
    box.appendChild(el('div', 'detail-title', '动作日志（最新一条）'));
    renderKv(box, [
      ['requestId', res.requestId],
      ['command', res.command],
      ['operation', res.operation],
      ['args', formatValue(args || {})],
      ['status', res.status],
      ['revision', formatValue(res.revisionBefore) + ' → ' + formatValue(res.revisionAfter)],
      ['rngDraws', idxArray(res.rngDraws).length + ' 次'],
      ['diff 表数', idxArray(res.diff).length],
    ]);
  }

  // ------------------------------------------------------------ 解释 / 影响 / 证明

  function objectLink(kind, name) {
    const btn = el('button', 'link-btn', kind + ':' + name);
    btn.type = 'button';
    btn.addEventListener('click', function () { selectObject(kind, name); });
    return btn;
  }

  function renderNameList(container, title, names, kind) {
    const list = idxArray(names);
    container.appendChild(el('div', 'detail-title', title + '（' + list.length + '）'));
    if (list.length === 0) {
      container.appendChild(el('div', 'hint', '（无）'));
      return;
    }
    const ul = el('ul', 'kv-list');
    for (const n of list) {
      const li = el('li');
      li.appendChild(objectLink(kind, String(n)));
      ul.appendChild(li);
    }
    container.appendChild(ul);
  }

  function renderKindObjects(container, title, objs) {
    const list = idxArray(objs);
    container.appendChild(el('div', 'detail-title', title + '（' + list.length + '）'));
    if (list.length === 0) {
      container.appendChild(el('div', 'hint', '（无）'));
      return;
    }
    const ul = el('ul', 'kv-list');
    for (const o of list) {
      if (!o || typeof o !== 'object') continue;
      const li = el('li');
      li.appendChild(objectLink(String(o.kind || 'unknown'), String(o.name || '')));
      ul.appendChild(li);
    }
    container.appendChild(ul);
  }

  async function onExplain() {
    const box = clear($('explain-view'));
    if (!box) return;
    if (!state.workspaceId) {
      setMsg('command-message', '请先打开工作区', 'error');
      return;
    }
    if (!state.commandName) {
      setMsg('command-message', '请先在命令控制台选择命令', 'error');
      return;
    }
    const args = readCommandArgs();
    const env = await invoke('analyze.explainUnavailable', {
      workspaceId: state.workspaceId, command: state.commandName, args: args,
    });
    box.appendChild(el('div', 'detail-title', '不可用解释：' + state.commandName + ' ' + formatValue(args)));
    if (env.ok) {
      const d = env.data || {};
      box.appendChild(el('div', 'hint', '命令当前可用（available=true），无失败目标。'));
      renderKv(box, [
        ['available', String(d.available === true)],
        ['bindings', formatValue(d.bindings || {})],
        ['wouldDrawRng', String(d.wouldDrawRng === true)],
      ]);
      renderCitations(box, env.citations);
      return;
    }
    if (env.kind === 'unavailable') {
      const d = env.data || {};
      box.appendChild(el('div', 'hint', '首个失败目标：' + formatValue(d.failedGoal)));
      renderKv(box, [
        ['available', String(d.available === true)],
        ['failedStage', d.failedStage],
        ['failedGoal', d.failedGoal],
        ['wouldDrawRng', String(d.wouldDrawRng === true)],
      ]);
      renderCitations(box, env.citations);
      return;
    }
    renderError(box, env);
  }

  async function onImpact() {
    const box = clear($('impact-view'));
    if (!box) return;
    if (!state.workspaceId) {
      setMsg('command-message', '请先打开工作区', 'error');
      return;
    }
    const target = ($('impact-target').value || '').trim();
    if (!target) {
      box.appendChild(el('div', 'hint', '请填写影响目标（如 Score）。'));
      return;
    }
    const env = await invoke('analyze.impact', { workspaceId: state.workspaceId, target: target });
    if (!env.ok) {
      renderError(box, env);
      return;
    }
    const d = env.data || {};
    box.appendChild(el('div', 'detail-title', '影响分析：' + target));
    renderKindObjects(box, '直接受影响', d.directlyAffected);
    renderKindObjects(box, '传递受影响', d.transitivelyAffected);
    renderNameList(box, '受影响规则', d.affectedRules, 'rule');
    renderNameList(box, '受影响视图', d.affectedViews, 'view');
    renderNameList(box, '受影响操作', d.affectedOperations, 'operation');
    renderNameList(box, '受影响命令', d.affectedCommands, 'command');
    renderKindObjects(box, '上游依赖（upstream）', d.upstream);
    renderNameList(box, '受影响约束', d.affectedConstraints, 'constraint');
    const qs = idxArray(d.queries);
    box.appendChild(el('div', 'detail-title', '相关查询（queries，' + qs.length + '）'));
    if (qs.length === 0) {
      box.appendChild(el('div', 'hint', '（未提供 queries 或无可解析查询）'));
    } else {
      const ul = el('ul', 'kv-list');
      for (const q of qs) {
        if (!q || typeof q !== 'object') continue;
        const li = el('li');
        if (q.ok) {
          li.textContent = '#' + q.index + ' affected=' + String(q.affected === true) + ' refs=' + formatValue(q.refs || []);
        } else {
          li.textContent = '#' + q.index + ' 解析失败：' + formatValue(q.error);
        }
        ul.appendChild(li);
      }
      box.appendChild(ul);
    }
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

  function spanText(span) {
    if (!span || typeof span !== 'object') return formatValue(span);
    if (span.file) {
      return String(span.file) + (span.line != null ? ':' + span.line : '') + (span.col != null ? ':' + span.col : '');
    }
    return formatValue(span);
  }

  function proofLabel(node) {
    const rel = formatValue(node.relation) + ' ' + formatValue(node.tuple || []);
    if (node.kind === 'fact') {
      const src = node.source || {};
      return '事实 ' + rel + (src.kind ? '（' + src.kind + '）' : '') + (src.span ? ' · ' + spanText(src.span) : '');
    }
    if (node.kind === 'rule') {
      const r = node.rule || {};
      return '规则 ' + (r.id == null ? '?' : r.id) + '：' + rel
        + (r.span ? ' · ' + spanText(r.span) : '') + ' · 绑定 ' + formatValue(node.binding || {});
    }
    if (node.kind === 'cycle') return '循环 ' + rel;
    if (node.kind === 'truncated') return '截断占位 ' + rel;
    return formatValue(node.kind) + ' ' + rel;
  }

  function buildProofNode(node) {
    if (!node || typeof node !== 'object') return el('div', 'proof-node', formatValue(node));
    const children = idxArray(node.children);
    const wrap = el('div', 'proof-node');
    const isRule = node.kind === 'rule';
    const head = el(isRule && children.length ? 'details' : 'div', 'proof-head-wrap');
    if (isRule && children.length) {
      head.open = true;
      const summary = el('summary', 'proof-summary');
      const btn = el('button', 'link-btn', proofLabel(node));
      btn.type = 'button';
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        selectObject('rule', String(node.relation));
      });
      summary.appendChild(btn);
      head.appendChild(summary);
    } else {
      const btn = el('button', 'link-btn', proofLabel(node));
      btn.type = 'button';
      btn.addEventListener('click', function () {
        const kind = node.source && node.source.kind ? String(node.source.kind) : (node.kind === 'fact' ? 'table' : null);
        if (kind) selectObject(kind, String(node.relation));
      });
      head.appendChild(btn);
    }
    wrap.appendChild(head);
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

  async function onProve() {
    const box = clear($('proof-view'));
    if (!box) return;
    if (!state.workspaceId) {
      setMsg('command-message', '请先打开工作区', 'error');
      return;
    }
    const relation = ($('prove-relation').value || '').trim();
    if (!relation) {
      box.appendChild(el('div', 'hint', '请填写证明关系（如 High）。'));
      return;
    }
    const tuple = parseTuple($('prove-tuple').value);
    const env = await invoke('analyze.prove', { workspaceId: state.workspaceId, relation: relation, tuple: tuple });
    if (!env.ok) {
      renderError(box, env);
      return;
    }
    const d = env.data || {};
    box.appendChild(el('div', 'detail-title',
      '证明 ' + relation + ' ' + formatValue(tuple) + ' · proven=' + String(d.proven === true)
      + ' · 节点 ' + formatValue(d.nodes) + (env.truncated || d.truncated ? ' · 已截断' : '')));
    if (!d.proven) {
      box.appendChild(el('div', 'hint', '该元组在关系中不成立，无可展示证明。'));
      return;
    }
    if (!d.proof) {
      box.appendChild(el('div', 'hint', '无证明树（proof 为空）。'));
      return;
    }
    box.appendChild(buildProofNode(d.proof));
    if (env.nextCursor) box.appendChild(el('div', 'meta-item', 'nextCursor: ' + String(env.nextCursor)));
  }

  // ------------------------------------------------------------ 存档面板

  function currentSavePath() {
    const input = $('save-path');
    const p = input ? String(input.value || '').trim() : '';
    return p;
  }

  function requireWorkspace(messageId) {
    if (!state.workspaceId) {
      setMsg(messageId, '请先打开工作区', 'error');
      return false;
    }
    return true;
  }

  async function refreshSaveList() {
    const box = $('save-list');
    if (!box) return;
    if (!state.workspaceId) {
      clear(box);
      box.appendChild(el('div', 'hint', '打开工作区后点击「刷新存档列表」（save.list）。'));
      return;
    }
    const env = await invoke('save.list', { workspaceId: state.workspaceId, limit: OBJECT_PAGE });
    clear(box);
    if (!env.ok) {
      renderError(box, env);
      return;
    }
    const items = idxArray(env.data && env.data.saves);
    if (items.length === 0) {
      box.appendChild(el('div', 'hint', '存档目录中没有存档（可在可写模式保存快照生成）。'));
      return;
    }
    for (const it of items) {
      if (!it || typeof it !== 'object') continue;
      const btn = el('button', 'save-item' + (it.saveId === currentSavePath() ? ' selected' : ''));
      btn.type = 'button';
      const parts = [
        String(it.saveId || '?'),
        'rev ' + formatValue(it.revision),
        'valid ' + String(it.valid === true),
        'size ' + formatValue(it.sizeBytes) + 'B',
      ];
      if (it.error && it.error.code) parts.push('错误 ' + it.error.code);
      btn.textContent = parts.join(' · ');
      btn.addEventListener('click', function () {
        const input = $('save-path');
        if (input) input.value = it.saveId;
        onSaveInspect();
      });
      box.appendChild(btn);
    }
  }

  async function onSaveInspect() {
    const box = clear($('save-inspect-view'));
    if (!box) return;
    if (!requireWorkspace('save-message')) return;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return;
    }
    const env = await invoke('save.inspect', { workspaceId: state.workspaceId, savePath: p });
    if (!env.ok) {
      setMsg('save-message', '查看元数据失败：' + (env.code || 'UNKNOWN'), 'error');
      renderError(box, env);
      return;
    }
    setMsg('save-message', '已读取存档元数据：' + p, 'ok');
    box.appendChild(el('div', 'detail-title', '存档元数据'));
    const dl = el('dl', 'kv');
    const data = env.data || {};
    for (const key of Object.keys(data)) {
      dl.appendChild(el('dt', null, KEY_LABELS[key] || key));
      dl.appendChild(buildValueNode(data[key]));
    }
    box.appendChild(dl);
  }

  async function onSaveVerify() {
    const box = clear($('save-verify-view'));
    if (!box) return;
    if (!requireWorkspace('save-message')) return;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return;
    }
    const env = await invoke('save.verify', { workspaceId: state.workspaceId, savePath: p });
    if (!env.ok) {
      setMsg('save-message', '校验请求失败：' + (env.code || 'UNKNOWN'), 'error');
      renderError(box, env);
      return;
    }
    const d = env.data || {};
    box.appendChild(el('div', 'detail-title', '存档校验：' + (d.valid === true ? '通过' : '未通过')));
    renderKv(box, [
      ['saveId', d.saveId],
      ['valid', String(d.valid === true)],
      ['checksumOk', String(d.checksumOk === true)],
      ['contractOk', String(d.contractOk === true)],
      ['invariantsOk', String(d.invariantsOk === true)],
    ]);
    if (Array.isArray(d.diagnostics) && d.diagnostics.length) appendDiagnostics(box, d.diagnostics);
    if (d.valid === true) setMsg('save-message', '存档校验通过（checksum / 契约 / 不变量）', 'ok');
    else {
      const first = Array.isArray(d.diagnostics) && d.diagnostics.length ? d.diagnostics[0].code : '未知原因';
      setMsg('save-message', '存档校验未通过：' + first, 'error');
    }
  }

  async function onReplay() {
    const box = clear($('replay-view'));
    if (!box) return;
    if (!requireWorkspace('save-message')) return;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return;
    }
    const env = await invoke('save.replay', { workspaceId: state.workspaceId, savePath: p });
    box.appendChild(el('div', 'detail-title', '重放验证：' + p));
    if (env.ok) {
      const d = env.data || {};
      const v = d.verified || {};
      renderKv(box, [
        ['steps', d.steps],
        ['revision', d.revision],
        ['rng', formatValue(d.rng)],
        ['tables', formatValue(d.tables)],
        ['verified.steps', formatValue(v.steps)],
        ['verified.rng', String(v.rng === true)],
        ['verified.revision', String(v.revision === true)],
        ['verified.actionLog', String(v.actionLog === true)],
        ['verified.factsPerStep', String(v.factsPerStep === true)],
      ]);
      setMsg('save-message', '重放一致：' + d.steps + ' 步全部匹配（verified 全 true）', 'ok');
      return;
    }
    setMsg('save-message', '重放不一致：' + (env.code || 'UNKNOWN'), 'error');
    const errBox = el('div', 'error-box');
    errBox.appendChild(el('div', 'err-code', '错误 ' + (env.code || 'UNKNOWN')));
    if (env.message) errBox.appendChild(el('div', 'err-msg', env.message));
    const d = env.data || {};
    if (d.step != null || d.reason != null) {
      renderKv(errBox, [
        ['首个不一致 step', d.step],
        ['totalSteps', d.totalSteps],
        ['reason', d.reason],
        ['expected', d.expected],
        ['actual', d.actual],
      ]);
    }
    appendDiagnostics(errBox, env.diagnostics);
    box.appendChild(errBox);
    if (d.diffReport) {
      box.appendChild(el('div', 'detail-title', 'diffReport（首个不一致项）'));
      const pre = el('pre', 'json-pre', formatValue(d.diffReport));
      box.appendChild(pre);
    }
  }

  async function onSaveSnapshot() {
    if (!state.enableWrite) {
      setMsg('save-message', '只读模式不提供保存入口（服务以 --enable-write 启动后可用）', 'error');
      return;
    }
    if (!requireWorkspace('save-message')) return;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return;
    }
    const rev = state.revision;
    openConfirm('确认保存存档快照',
      '将把当前实例的存档表写入目标路径；目标路径已存在时会被覆盖。',
      [['目标路径', p], ['当前 revision（expectedRevision）', rev], ['requestId', '确认时生成']],
      async function () {
        setMsg('save-message', '保存中…', 'info');
        const env = await invokeWrite('save.save', {
          workspaceId: state.workspaceId, savePath: p, expectedRevision: rev, requestId: newRequestId('save'),
        });
        if (!env.ok) {
          setMsg('save-message', '保存失败：' + (env.code || 'UNKNOWN') + (env.message ? ' · ' + env.message : ''), 'error');
          if (env.code === 'E_STALE_REVISION') await refreshWorkspaces();
          renderError(clear($('save-inspect-view')), env);
          return;
        }
        const d = env.data || {};
        setMsg('save-message', '已保存：' + d.savePath + '（checksum ' + String(d.checksum || '').slice(0, 16) + '…）', 'ok');
        await refreshSaveList();
      });
  }

  async function onSaveLoad() {
    if (!state.enableWrite) {
      setMsg('save-message', '只读模式不提供载入入口（服务以 --enable-write 启动后可用）', 'error');
      return;
    }
    if (!requireWorkspace('save-message')) return;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return;
    }
    const rev = state.revision;
    const insp = await invoke('save.inspect', { workspaceId: state.workspaceId, savePath: p });
    const targetRev = insp.ok ? formatValue(insp.data && insp.data.revision) : ('未知（' + (insp.code || 'inspect 失败') + '）');
    openConfirm('确认载入存档',
      '将用目标存档替换当前实例（实例会被替换；替换后 revision 变为存档内 revision）。',
      [['目标存档', p], ['存档内 revision', targetRev], ['当前 revision（expectedRevision）', rev]],
      async function () {
        setMsg('save-message', '载入中…', 'info');
        const env = await invokeWrite('save.load', {
          workspaceId: state.workspaceId, savePath: p, expectedRevision: rev, requestId: newRequestId('load'),
        });
        if (!env.ok) {
          setMsg('save-message', '载入失败：' + (env.code || 'UNKNOWN') + (env.message ? ' · ' + env.message : ''), 'error');
          if (env.code === 'E_STALE_REVISION') await refreshWorkspaces();
          renderError(clear($('save-inspect-view')), env);
          return;
        }
        const d = env.data || {};
        state.revision = env.revision != null ? env.revision : state.revision;
        setMsg('save-message',
          '已载入：' + d.saveId + '（实例 ' + d.instanceId + '，revision ' + d.revision + '）', 'ok');
        updateHeader();
        await refreshWorkspaces();
        await loadObjects(false);
        await refreshSaveList();
        if ($('table-select').value) tableRead(true);
        renderSession();
      });
  }

  function renderMigrate(env) {
    const box = clear($('migrate-view'));
    if (!box) return;
    if (!env.ok) {
      renderError(box, env);
      box.appendChild(el('div', 'hint', '迁移失败：原档字节保持不变，未写入任何临时文件。'));
      return;
    }
    const d = env.data || {};
    box.appendChild(el('div', 'detail-title',
      '存档迁移：' + formatValue(d.fromVersion) + ' → ' + formatValue(d.toVersion)
      + ' · ' + formatValue(d.result)));
    renderKv(box, [
      ['saveId', d.saveId],
      ['fromVersion', d.fromVersion],
      ['toVersion', d.toVersion],
      ['checksum', d.checksum],
      ['formatVersion', d.formatVersion],
    ]);
    const steps = idxArray(d.steps);
    box.appendChild(el('div', 'detail-title', '迁移步骤（' + steps.length + '）'));
    if (steps.length === 0) {
      box.appendChild(el('div', 'hint', '（无步骤）'));
    } else {
      const ul = el('ul', 'kv-list');
      for (let i = 0; i < steps.length; i++) {
        ul.appendChild(el('li', null, '#' + (i + 1) + ' ' + formatValue(steps[i])));
      }
      box.appendChild(ul);
    }
  }

  function readToVersion() {
    const raw = String(($('migrate-to') || {}).value || '').trim();
    if (!/^\d+$/.test(raw)) return raw;
    const n = Number(raw);
    return Number.isSafeInteger(n) ? n : raw;
  }

  async function onMigrateDry() {
    if (!state.enableWrite) {
      setMsg('save-message', '只读模式不提供迁移入口（服务以 --enable-write 启动后可用）', 'error');
      return null;
    }
    if (!requireWorkspace('save-message')) return null;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return null;
    }
    const toVersion = readToVersion();
    setMsg('save-message', '迁移预览中…', 'info');
    const env = await invokeWrite('save.migrate', {
      workspaceId: state.workspaceId, savePath: p, toVersion: toVersion,
      expectedRevision: state.revision, requestId: newRequestId('mig'), dryRun: true,
    });
    renderMigrate(env);
    if (!env.ok) {
      setMsg('save-message', '迁移预览失败：' + (env.code || 'UNKNOWN') + '（原档未改动）', 'error');
      state.lastPreview = null;
      return env;
    }
    const d = env.data || {};
    state.lastPreview = { savePath: p, toVersion: toVersion, env: env };
    setMsg('save-message',
      '迁移预览完成（dry-run，未改动原档）：' + formatValue(d.fromVersion) + ' → ' + formatValue(d.toVersion), 'ok');
    return env;
  }

  async function onMigrate() {
    if (!state.enableWrite) {
      setMsg('save-message', '只读模式不提供迁移入口（服务以 --enable-write 启动后可用）', 'error');
      return;
    }
    if (!requireWorkspace('save-message')) return;
    const p = currentSavePath();
    if (!p) {
      setMsg('save-message', '请填写存档路径', 'error');
      return;
    }
    const toVersion = readToVersion();
    const preview = state.lastPreview;
    if (!preview || preview.savePath !== p || preview.toVersion !== toVersion) {
      const env = await onMigrateDry();
      if (!env || !env.ok) return;
    }
    const d = (state.lastPreview.env.data) || {};
    const steps = idxArray(d.steps);
    const rev = state.revision;
    openConfirm('确认执行存档迁移',
      '将按迁移规格改写目标存档为目标版本；任一步失败时原档字节不变（不写临时文件）。',
      [
        ['目标存档', p],
        ['版本', formatValue(d.fromVersion) + ' → ' + formatValue(d.toVersion)],
        ['步骤数', steps.length],
        ['当前 revision（expectedRevision）', rev],
      ],
      async function () {
        setMsg('save-message', '迁移执行中…', 'info');
        const env = await invokeWrite('save.migrate', {
          workspaceId: state.workspaceId, savePath: p, toVersion: toVersion,
          expectedRevision: rev, requestId: newRequestId('mig'), dryRun: false,
        });
        state.lastPreview = null;
        renderMigrate(env);
        if (!env.ok) {
          setMsg('save-message', '迁移失败：' + (env.code || 'UNKNOWN') + '（原档未改动）', 'error');
          await refreshSaveList();
          return;
        }
        const out = env.data || {};
        setMsg('save-message',
          '迁移完成：' + formatValue(out.fromVersion) + ' → ' + formatValue(out.toVersion)
          + '（checksum ' + String(out.checksum || '').slice(0, 16) + '…）', 'ok');
        await refreshSaveList();
      });
  }

  // ------------------------------------------------------------ 结构编辑（.chalk 源文件）

  const sourceState = { path: null, sha256: null };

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
      return { ok: false, code: 'E_WB_NETWORK', message: '无法连接本地 Workbench 服务', diagnostics: [] };
    }
    let body = null;
    try { body = await resp.json(); } catch (e) { body = null; }
    if (!body || typeof body !== 'object') {
      return { ok: false, code: 'E_WB_BAD_RESPONSE', message: '服务返回非 JSON 响应（HTTP ' + resp.status + '）', diagnostics: [] };
    }
    return body;
  }

  function readSourceInput() {
    return {
      path: $('source-path') ? $('source-path').value.trim() : '',
      source: $('source-input') ? $('source-input').value : '',
    };
  }

  function renderSourceResult(res, label) {
    const box = clear($('source-result'));
    if (!box) return;
    const dl = el('dl', 'kv');
    dl.appendChild(el('dt', null, '操作'));
    dl.appendChild(el('dd', null, label));
    dl.appendChild(el('dt', null, 'valid'));
    dl.appendChild(el('dd', null, String(Boolean(res && res.valid))));
    if (res && res.path) {
      dl.appendChild(el('dt', null, 'path'));
      dl.appendChild(el('dd', null, String(res.path)));
    }
    if (res && res.sha256) {
      dl.appendChild(el('dt', null, 'sha256'));
      dl.appendChild(el('dd', null, String(res.sha256)));
    }
    if (res && !res.ok) {
      dl.appendChild(el('dt', null, '错误码'));
      dl.appendChild(el('dd', null, String(res.code || 'UNKNOWN') + (res.message ? ' · ' + res.message : '')));
    }
    box.appendChild(dl);
    if (res && Array.isArray(res.diagnostics) && res.diagnostics.length) {
      appendDiagnostics(box, res.diagnostics);
    }
  }

  async function onSourceLoad() {
    const p = $('source-path') ? $('source-path').value.trim() : '';
    if (!p) {
      setMsg('source-message', '请填写 .chalk 源文件路径（相对工作区根）', 'error');
      return;
    }
    setMsg('source-message', '载入中…', 'info');
    let data = null;
    try {
      const resp = await fetch('/api/source?path=' + encodeURIComponent(p), { credentials: 'same-origin' });
      data = await resp.json();
    } catch (e) {
      data = null;
    }
    if (!data || !data.ok) {
      const code = data && data.code ? data.code : 'E_WB_NETWORK';
      const message = data && data.message ? data.message : '载入失败';
      setMsg('source-message', '载入失败：' + code + ' · ' + message, 'error');
      renderSourceResult({ ok: false, code: code, message: message, diagnostics: [] }, '载入源码');
      return;
    }
    $('source-path').value = data.path;
    $('source-input').value = data.source;
    sourceState.path = data.path;
    sourceState.sha256 = data.sha256;
    setMsg('source-message', '已载入：' + data.path + '（' + data.bytes + ' 字节）', 'ok');
    renderSourceResult({ ok: true, valid: null, path: data.path, sha256: data.sha256, diagnostics: [] }, '载入源码');
  }

  async function onSourceValidate() {
    const input = readSourceInput();
    if (!input.path) {
      setMsg('source-message', '请填写 .chalk 源文件路径（相对工作区根）', 'error');
      return;
    }
    setMsg('source-message', '校验中…', 'info');
    const res = await postSource('validate', { path: input.path, source: input.source });
    renderSourceResult(res, '校验源码（不落盘）');
    if (res.ok) {
      setMsg('source-message', '校验通过（未写入文件）', 'ok');
    } else {
      setMsg('source-message', '校验失败：' + (res.code || 'UNKNOWN') + (res.message ? ' · ' + res.message : ''), 'error');
    }
  }

  function onSourceSave() {
    if (!state.enableWrite) {
      setMsg('source-message', '只读模式不提供结构编辑写回（服务以 --enable-write 启动后可用）', 'error');
      return;
    }
    const input = readSourceInput();
    if (!input.path) {
      setMsg('source-message', '请填写 .chalk 源文件路径（相对工作区根）', 'error');
      return;
    }
    openConfirm('确认保存 .chalk 结构修改',
      '将先经语言层校验；通过后把编辑内容写回目标 .chalk 源文件（数据表内容不在此写入，数据变更仍只走 COMMAND）。',
      [['目标源文件', input.path], ['字符数', String(input.source.length)], ['写回前校验', '语言层（当前语言版本）']],
      async function () {
        setMsg('source-message', '校验并保存中…', 'info');
        const res = await postSource('save', { path: input.path, source: input.source, confirm: true });
        renderSourceResult(res, '保存到 .chalk');
        if (res.ok) {
          sourceState.path = res.path;
          sourceState.sha256 = res.sha256;
          setMsg('source-message',
            '已写回 ' + res.path + '（sha256 ' + String(res.sha256 || '').slice(0, 16) + '…）；已打开的工作区需重新打开以装载新模型',
            'ok');
          refreshWorkspaces();
        } else {
          setMsg('source-message',
            '保存失败（文件未改动）：' + (res.code || 'UNKNOWN') + (res.message ? ' · ' + res.message : ''), 'error');
        }
      });
  }

  // ------------------------------------------------------------ 初始化

  function init() {
    on('btn-validate', 'click', onValidate);
    on('btn-open', 'click', onOpen);
    on('btn-refresh-ws', 'click', refreshWorkspaces);
    on('btn-refresh-objects', 'click', function () { loadObjects(false); });
    on('btn-objects-more', 'click', function () { loadObjects(true); });
    on('btn-table-read', 'click', function () { tableRead(true); });
    on('btn-table-next', 'click', tableNext);
    on('btn-table-prev', 'click', tablePrev);
    on('btn-query-run', 'click', function () { runQuery(true); });
    on('btn-query-more', 'click', function () { runQuery(false); });
    on('table-select', 'change', function () { updateTableButtons(); });
    on('object-filter', 'keydown', function (ev) {
      if (ev.key === 'Enter') loadObjects(false);
    });
    on('btn-command-refresh', 'click', refreshCommands);
    on('command-select', 'change', onCommandChange);
    on('btn-dry-run', 'click', onDryRun);
    on('btn-execute', 'click', onExecute);
    on('btn-explain', 'click', onExplain);
    on('btn-impact', 'click', onImpact);
    on('btn-prove', 'click', onProve);
    on('btn-save-refresh', 'click', refreshSaveList);
    on('btn-save-inspect', 'click', onSaveInspect);
    on('btn-save-verify', 'click', onSaveVerify);
    on('btn-replay', 'click', onReplay);
    on('btn-save-snapshot', 'click', onSaveSnapshot);
    on('btn-save-load', 'click', onSaveLoad);
    on('btn-migrate-dry', 'click', onMigrateDry);
    on('btn-migrate', 'click', onMigrate);
    on('btn-source-load', 'click', onSourceLoad);
    on('btn-source-validate', 'click', onSourceValidate);
    on('btn-source-save', 'click', onSourceSave);
    on('confirm-accept', 'click', function () { closeConfirm(true); });
    on('confirm-cancel', 'click', function () { closeConfirm(false); });
    const qi = $('query-input');
    if (qi) qi.value = DEFAULT_QUERY;

    renderTree();
    renderObjectsMeta();
    renderSession();
    updateHeader();
    updateTableButtons();
    updateQueryButtons();
    updateCommandControls();
    syncWriteControls();
    refreshWorkspaces();
    loadMode();
    probeWorkspaceDefaults();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
