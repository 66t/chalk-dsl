'use strict';

/**
 * R2-8 查询工作台前端（纯原生 JS，无框架/无 CDN/无依赖）。
 * 所有请求只打本地桥的 /api/*；不直接读写模型文件（由 Host 负责）。
 */

const $ = (id) => document.getElementById(id);

const EXAMPLES = [
  {
    label: '聚合 + GROUP BY + HAVING + ORDER BY',
    sql: 'SELECT i.kind AS kind, COUNT(*) AS n, SUM(i.price) AS total_price\nFROM Item AS i\nGROUP BY i.kind\nHAVING COUNT(*) >= 1\nORDER BY kind ASC',
  },
  {
    label: '视图查询：BigSpend（JOIN + GROUP BY + HAVING）',
    sql: 'SELECT kind, amount FROM BigSpend ORDER BY kind ASC',
  },
  {
    label: '视图查询：Rich（WHERE 过滤）',
    sql: 'SELECT player, gold FROM Rich ORDER BY gold DESC',
  },
  {
    label: 'UNION 去重 + ORDER BY',
    sql: 'SELECT id AS x FROM Item WHERE price >= 15 UNION SELECT item_id AS x FROM Bag ORDER BY x ASC',
  },
  {
    label: '分页演示：列表 + ORDER BY',
    sql: 'SELECT i.id AS item_id, i.name AS item_name FROM Item AS i ORDER BY item_id ASC',
  },
  {
    label: '错误路径：LIMIT 缺 ORDER BY',
    sql: 'SELECT i.id AS item_id FROM Item AS i LIMIT 2',
  },
];

// 会话与分页状态：stack[i] 为第 i 页（0 基）起始游标
const state = { workspaceId: null, stack: [null], pageIndex: 0, nextCursor: null };

async function post(route, body) {
  let res;
  try {
    res = await fetch('/api/' + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
  } catch (e) {
    return { ok: false, code: 'E_BRIDGE_UNREACHABLE', message: '无法连接本地桥', diagnostics: [] };
  }
  try {
    return await res.json();
  } catch (e) {
    return { ok: false, code: 'E_BRIDGE_BAD_RESPONSE', message: `桥响应不是 JSON（HTTP ${res.status}）`, diagnostics: [] };
  }
}

const setStatus = (t) => { $('status').textContent = t; };

function showError(env) {
  const d = (env && env.diagnostics && env.diagnostics[0]) || {};
  let pos = '';
  if (d.file) pos = ` · ${d.file}${d.line != null ? ':' + d.line : ''}${d.col != null ? ':' + d.col : ''}`;
  $('error').textContent = `[${env.code || 'E_UNKNOWN'}] ${env.message || '未知错误'}${pos}`;
  $('error').classList.remove('hidden');
}

function clearError() {
  $('error').classList.add('hidden');
  $('error').textContent = '';
}

function cellText(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

// ---------- 打开模型 / 对象列表 ----------
async function openModel() {
  const sys = $('system-path').value.trim();
  const content = $('content-path').value.trim();
  if (!sys) { setStatus('请填写系统模型路径'); return; }
  const env = await post('open', { systemPaths: [sys], contentPaths: content ? [content] : [] });
  if (!env.ok) {
    state.workspaceId = null;
    showError(env);
    setStatus('打开失败');
    $('object-list').textContent = '（打开失败）';
    return;
  }
  clearError();
  state.workspaceId = env.data.workspaceId;
  const pack = env.data.contentPack ? ` · 内容包 ${env.data.contentPack.name} v${env.data.contentPack.version}` : '';
  setStatus(`已打开 ${env.data.workspaceId} · revision ${env.data.revision}${pack}`);
  await loadObjects();
}

async function loadObjects() {
  const box = $('object-list');
  box.textContent = '加载中…';
  const env = await post('objects', { limit: 1000 });
  if (!env.ok) { box.textContent = `[${env.code}] ${env.message}`; return; }
  const items = (env.data && env.data.items) || [];
  box.textContent = '';
  if (!items.length) { box.textContent = '（无对象）'; return; }
  for (const it of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'obj';
    btn.title = it.summary || '';
    const k = document.createElement('span');
    k.className = 'kind';
    k.textContent = it.kind;
    const n = document.createElement('span');
    n.className = 'name';
    n.textContent = it.name;
    btn.append(k, n);
    btn.addEventListener('click', () => { describeObject(it.kind, it.name); });
    box.append(btn);
  }
}

async function describeObject(kind, name) {
  const box = $('preview');
  box.classList.remove('hidden');
  box.textContent = '加载中…';
  const env = await post('objects', { kind, name });
  if (!env.ok) { box.textContent = `[${env.code}] ${env.message}`; return; }
  const d = env.data || {};
  const lines = [`${d.kind} ${d.name}`];
  if (Array.isArray(d.columns) && d.columns.length) {
    lines.push('列: ' + d.columns.map((c) => `${c.name}:${c.type}`).join(', '));
  }
  if (Array.isArray(d.keys) && d.keys.length) lines.push('键: ' + d.keys.join(', '));
  if (typeof d.storage === 'string') lines.push('存储: ' + d.storage);
  if (typeof d.definition === 'string') lines.push('定义: ' + d.definition);
  if (Array.isArray(d.values)) lines.push('枚举值: ' + d.values.join(', '));
  if (typeof d.ruleCount === 'number') lines.push('规则数: ' + d.ruleCount);
  if (typeof d.goalCount === 'number') lines.push('目标数: ' + d.goalCount);
  if (typeof d.operation === 'string') lines.push('操作: ' + d.operation);
  if (Array.isArray(d.params)) lines.push('参数: ' + d.params.map((p) => `${p.name}:${p.type}`).join(', '));
  if (lines.length === 1) lines.push(JSON.stringify(d));
  box.textContent = lines.join('\n');
}

// ---------- 查询与结果渲染 ----------
async function runQuery(fresh) {
  const sql = $('query').value;
  if (!sql.trim()) { setStatus('请填写查询语句'); return; }
  if (fresh) { state.stack = [null]; state.pageIndex = 0; }
  const cursor = state.pageIndex > 0 ? state.stack[state.pageIndex] : null;
  const raw = Number($('limit').value);
  const limit = Number.isInteger(raw) && raw > 0 ? Math.min(raw, 1000) : 20;
  const body = { query: sql, limit };
  if (cursor) body.cursor = cursor;

  const env = await post('query', body);
  if (!env.ok) {
    state.nextCursor = null;
    showError(env);
    renderMeta('', false);
    renderGrid([], []);
    return;
  }
  clearError();
  renderResult(env);
}

function renderResult(env) {
  const data = env.data || {};
  const cols = Array.isArray(data.columns) ? data.columns : [];
  const rows = Array.isArray(data.rows) ? data.rows : [];
  // 规范 §6 把 truncated/nextCursor 放在 data；旧核心可能只在包络上
  const truncated = data.truncated != null ? data.truncated === true : env.truncated === true;
  state.nextCursor = (data.nextCursor || env.nextCursor) || null;

  const elapsed = typeof data.elapsedMs === 'number' ? `${data.elapsedMs} ms` : '—';
  const rowCount = data.rowCount == null ? rows.length : data.rowCount;
  const total = data.total == null ? '?' : data.total;
  let meta = `第 ${state.pageIndex + 1} 页 · 本页 ${rowCount} 行 / 共 ${total} 行 · 耗时 ${elapsed}`;
  if (truncated) meta += ' · 结果已截断，可点「下一页」继续';
  renderMeta(meta, truncated);
  renderGrid(cols, rows);
  $('btn-prev').disabled = state.pageIndex === 0;
  $('btn-next').disabled = !state.nextCursor;
}

function renderMeta(text, warn) {
  const el = $('meta');
  el.textContent = text;
  el.classList.toggle('warn', warn === true);
}

function renderGrid(cols, rows) {
  const box = $('grid');
  box.textContent = '';
  if (!cols.length) return;
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const htr = document.createElement('tr');
  for (const c of cols) {
    const th = document.createElement('th');
    th.textContent = `${c.name}:${c.type}`;
    htr.append(th);
  }
  thead.append(htr);
  table.append(thead);

  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    for (const v of r) {
      const td = document.createElement('td');
      if (typeof v === 'number') td.className = 'num';
      td.textContent = cellText(v);
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);
  if (!rows.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = cols.length;
    td.className = 'none';
    td.textContent = '（0 行）';
    tr.append(td);
    tbody.append(tr);
  }
  box.append(table);
}

async function goNext() {
  if (!state.nextCursor) return;
  state.stack[state.pageIndex + 1] = state.nextCursor;
  state.pageIndex += 1;
  await runQuery(false);
}

async function goPrev() {
  if (state.pageIndex === 0) return;
  state.pageIndex -= 1;
  await runQuery(false);
}

// ---------- 初始化 ----------
function init() {
  const sel = $('examples');
  EXAMPLES.forEach((ex, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = ex.label;
    sel.append(opt);
  });
  sel.addEventListener('change', () => {
    const ex = EXAMPLES[Number(sel.value)];
    if (!ex) return;
    $('query').value = ex.sql;
    runQuery(true);
  });

  $('btn-open').addEventListener('click', openModel);
  $('btn-demo').addEventListener('click', () => {
    $('system-path').value = 'prototypes/workbench-query/fixtures/shop.chalk';
    $('content-path').value = 'prototypes/workbench-query/fixtures/shop.chalkc';
    openModel();
  });
  $('btn-run').addEventListener('click', () => runQuery(true));
  $('btn-next').addEventListener('click', goNext);
  $('btn-prev').addEventListener('click', goPrev);
  $('query').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runQuery(true);
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
