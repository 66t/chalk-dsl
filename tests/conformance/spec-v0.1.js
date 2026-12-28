#!/usr/bin/env node
'use strict';

// CHALK 规范 v0.1（docs/spec/CHALK-SPEC-v0.1.md）机器校验（R5-3）：
//   1. 冻结标记：SPEC-VERSION / FROZEN 行存在。
//   2. 条款编号：正文 `- **PREFIX-NN**` 条款集合 与 「条款↔测试互查表」 的行集合完全一致（无遗漏/无多余/无重复）。
//   3. 证据可解析：互查表每条证据 `路径 :: 文本` 的路径存在，且该文本出现在文件中（测试名/用例 id 真实存在）。
//   4. 示例逐字执行：```chalk-file / chalk-open / chalk-query / chalk-flow 块经 Host API 逐字执行并断言期望。
// 用法：node tests/conformance/spec-v0.1.js

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));

const SPEC_REL = 'docs/spec/CHALK-SPEC-v0.1.md';
const SPEC_ABS = path.join(ROOT, SPEC_REL);
const TMP_REL = tmpRel(`conformance-spec-v1-${process.pid}`);

const CLAUSE_RE = /^- \*\*([A-Z]{2,5}-\d{2})\*\*/;
const ROW_RE = /^\|\s*([A-Z]{2,5}-\d{2})\s*\|/;

function parseAttrs(text) {
  const attrs = {};
  for (const chunk of text.trim().split(/\s+/)) {
    if (!chunk) continue;
    const eq = chunk.indexOf('=');
    if (eq > 0) attrs[chunk.slice(0, eq)] = chunk.slice(eq + 1);
    else attrs[chunk] = true;
  }
  return attrs;
}

function parseSpec(specText) {
  const lines = specText.split('\n');
  const clauses = [];
  const rows = [];
  for (const line of lines) {
    const cm = CLAUSE_RE.exec(line);
    if (cm) clauses.push(cm[1]);
  }
  // 互查表：仅解析「## 条款↔测试互查表」之后、下一个二级标题之前的 `| ID | 主题 | 证据 |` 行
  let inMap = false;
  for (const line of lines) {
    if (!inMap && /^##\s.*条款↔测试互查表/.test(line)) { inMap = true; continue; }
    if (inMap && /^##\s/.test(line)) break;
    if (!inMap) continue;
    const rm = ROW_RE.exec(line);
    if (!rm) continue;
    const cells = line.split('|').slice(1, -1).map(c => c.trim());
    rows.push({ id: cells[0], topic: cells[1] || '', evidence: cells[2] || '' });
  }
  return { clauses, rows };
}

function extractBlocks(specText) {
  const blocks = [];
  const re = /```(chalk-file|chalk-open|chalk-query|chalk-flow)\b([^\n]*)\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(specText)) !== null) {
    blocks.push({
      kind: m[1],
      attrs: parseAttrs(m[2]),
      body: m[3].replace(/\n$/, ''),
      line: specText.slice(0, m.index).split('\n').length,
    });
  }
  return blocks;
}

function cleanupTmp() {
  removeTmpDir(path.join(ROOT, TMP_REL));
}

function runSpecV1() {
  const results = [];
  const specText = fs.readFileSync(SPEC_ABS, 'utf8');
  const { clauses, rows } = parseSpec(specText);
  const push = (id, ok, detail) => results.push({ id, ok: Boolean(ok), detail: ok ? '' : (detail || '') });

  // ---- 1. 冻结标记 ----
  const frozenOk = /^SPEC-VERSION:\s*0\.1\s*$/m.test(specText) && /^FROZEN:\s*2026-12-27\s*$/m.test(specText);
  push('SPEC-V1-FROZEN', frozenOk, '缺少 SPEC-VERSION: 0.1 或 FROZEN: 2026-12-27 标记行');

  // ---- 2. 条款编号与互查表一致 ----
  const clauseSet = new Set();
  const dupClauses = [];
  for (const id of clauses) {
    if (clauseSet.has(id)) dupClauses.push(id);
    clauseSet.add(id);
  }
  const rowIdCount = new Map();
  for (const r of rows) rowIdCount.set(r.id, (rowIdCount.get(r.id) || 0) + 1);
  const dupRows = [...rowIdCount.entries()].filter(([, n]) => n > 1).map(([id]) => id);
  const unmapped = [...clauseSet].filter(id => !rowIdCount.has(id));
  const unknown = rows.map(r => r.id).filter(id => !clauseSet.has(id));
  const covOk = clauseSet.size > 0 && dupClauses.length === 0 && dupRows.length === 0
    && unmapped.length === 0 && unknown.length === 0 && rows.every(r => r.evidence.length > 0);
  push('SPEC-V1-CLAUSES', covOk,
    `clauses=${clauseSet.size} rows=${rows.length} dupClauses=[${dupClauses.join(',')}] dupRows=[${dupRows.join(',')}] unmapped=[${unmapped.join(',')}] unknown=[${unknown.join(',')}]`);

  // ---- 3. 证据可解析 ----
  const evFails = [];
  let evCount = 0;
  for (const r of rows) {
    const items = r.evidence.split('<br>').map(s => s.trim()).filter(Boolean);
    if (items.length === 0) { evFails.push(`${r.id}: 无证据`); continue; }
    for (const item of items) {
      evCount++;
      const cleaned = item.replace(/`/g, '');
      const [rawPath, ...rest] = cleaned.split(' :: ');
      const rel = rawPath.trim();
      const needle = rest.join(' :: ').trim();
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) { evFails.push(`${r.id}: 文件不存在 ${rel}`); continue; }
      if (needle) {
        const text = fs.readFileSync(abs, 'utf8');
        if (!text.includes(needle)) evFails.push(`${r.id}: ${rel} 中未找到 \`${needle}\``);
      }
    }
  }
  push('SPEC-V1-EVIDENCE', evFails.length === 0,
    `evidence=${evCount} fails=${evFails.length}: ${evFails.slice(0, 40).join(' | ')}`);

  // ---- 4. 示例逐字执行 ----
  const blocks = extractBlocks(specText);
  const byModel = new Map();
  const seq = [];
  for (const b of blocks) {
    if (b.kind === 'chalk-file') {
      const model = b.attrs.id;
      if (!model || !b.attrs.path) { push(`SPEC-FILE@${b.line}`, false, 'chalk-file 缺少 id/path'); continue; }
      if (!byModel.has(model)) byModel.set(model, []);
      byModel.get(model).push(b);
    } else {
      seq.push(b);
    }
  }

  cleanupTmp();
  const tmpAbs = path.join(ROOT, TMP_REL);
  fs.mkdirSync(tmpAbs, { recursive: true });
  for (const [model, list] of byModel) {
    const dir = path.join(tmpAbs, model);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of list) {
      const abs = path.join(dir, f.attrs.path);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, f.body, 'utf8');
    }
  }

  const host = createHost({ rootDir: ROOT });
  const shared = new Map(); // modelId -> wsId（chalk-query 共享同一工作区）
  const openFresh = (modelId, seed) => {
    const list = byModel.get(modelId);
    if (!list) throw new Error(`未知 model=${modelId}`);
    const entry = list.find(f => f.attrs.entry) || list[0];
    const files = list.map(f => `${TMP_REL}/${modelId}/${f.attrs.path}`);
    const contentPaths = files.filter(p => p.endsWith('.chalkc'));
    const input = { systemPaths: [`${TMP_REL}/${modelId}/${entry.attrs.path}`] };
    if (contentPaths.length) input.contentPaths = contentPaths;
    if (seed !== undefined) input.seed = seed;
    return host.invoke('workspace.open', input);
  };
  const shapeOk = (d) => Array.isArray(d.columns) && Array.isArray(d.rows)
    && d.columns.every(c => typeof c.name === 'string' && typeof c.type === 'string')
    && Number.isInteger(d.total) && Number.isInteger(d.rowCount)
    && d.rowCount === d.rows.length && typeof d.truncated === 'boolean'
    && Number.isInteger(d.elapsedMs) && d.elapsedMs >= 0;

  try {
    for (const b of seq) {
      const id = b.attrs.id || `(line ${b.line})`;
      const modelId = b.attrs.model;
      const expect = b.attrs.expect || '';
      let ok = false;
      let detail = '';
      try {
        if (b.kind === 'chalk-open') {
          const env = openFresh(modelId);
          if (expect.startsWith('error:')) {
            const want = expect.slice('error:'.length);
            ok = env.ok === false && env.code === want && env.phase === 'load';
            detail = ok ? '' : `期望 open 失败 ${want}/load，实际 ok=${env.ok} code=${env.code} phase=${env.phase}`;
          } else {
            ok = env.ok === true;
            detail = ok ? '' : `期望 open 成功，实际 ${env.code}: ${env.message}`;
            if (ok) host.invoke('workspace.close', { workspaceId: env.data.workspaceId });
          }
        } else if (b.kind === 'chalk-query') {
          let wsId = shared.get(modelId);
          if (!wsId) {
            const env = openFresh(modelId);
            if (!env.ok) throw new Error(`open ${modelId} 失败: ${env.code} ${env.message}`);
            wsId = env.data.workspaceId;
            shared.set(modelId, wsId);
          }
          const env = host.invoke('query.run', { workspaceId: wsId, query: b.body, limit: 1000 });
          if (expect.startsWith('error:')) {
            const want = expect.slice('error:'.length);
            ok = env.ok === false && env.code === want && env.phase === 'query';
            detail = ok ? '' : `期望 ${want}/query，实际 ok=${env.ok} code=${env.code} phase=${env.phase}`;
          } else if (expect === 'rows') {
            if (env.ok !== true) detail = `期望成功，实际 ${env.code}: ${env.message}`;
            else if (!shapeOk(env.data)) detail = 'query.run data 形状非法';
            else if (b.attrs.rows !== undefined) {
              const want = JSON.parse(b.attrs.rows);
              ok = JSON.stringify(env.data.rows) === JSON.stringify(want);
              detail = ok ? '' : `rows 实际 ${JSON.stringify(env.data.rows)} 期望 ${JSON.stringify(want)}`;
            } else ok = true;
          } else detail = `未知 expect=${expect}`;
        } else if (b.kind === 'chalk-flow') {
          const seed = b.attrs.seed !== undefined ? Number(b.attrs.seed) : undefined;
          const env = openFresh(modelId, seed);
          if (!env.ok) throw new Error(`open ${modelId} 失败: ${env.code} ${env.message}`);
          const wsId = env.data.workspaceId;
          let rev = env.revision;
          let step = 0;
          const lines = b.body.split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
          let failedStep = null;
          for (const line of lines) {
            const m = /^(EXEC|QUERY)\s+(.*?)\s*=>\s*(.*)$/.exec(line);
            if (!m) { failedStep = `语法非法: ${line}`; break; }
            step++;
            const [, verb, lhs, rhs] = m;
            if (verb === 'EXEC') {
              const sp = lhs.indexOf(' ');
              const command = sp < 0 ? lhs : lhs.slice(0, sp);
              const args = sp < 0 ? {} : JSON.parse(lhs.slice(sp + 1));
              const res = host.invoke('command.execute', {
                workspaceId: wsId, command, args, expectedRevision: rev, requestId: `spec-${id}-${step}`,
              });
              if (res.revision !== undefined) rev = res.revision;
              if (rhs === 'ok') {
                if (!(res.ok === true)) { failedStep = `步骤 ${step} EXEC ${command}: 期望 ok，实际 ok=${res.ok} kind=${res.kind} code=${res.code} goal=${res.data && res.data.failedGoal}`; break; }
              } else if (rhs === 'unavailable') {
                if (!(res.ok === false && res.kind === 'unavailable')) { failedStep = `步骤 ${step} EXEC ${command}: 期望 unavailable，实际 ok=${res.ok} kind=${res.kind} code=${res.code}`; break; }
              } else if (rhs.startsWith('error:')) {
                const want = rhs.slice('error:'.length);
                if (!(res.ok === false && res.code === want)) { failedStep = `步骤 ${step} EXEC ${command}: 期望 ${want}，实际 ok=${res.ok} kind=${res.kind} code=${res.code}`; break; }
              } else { failedStep = `步骤 ${step}: 未知期望 ${rhs}`; break; }
            } else {
              const res = host.invoke('query.run', { workspaceId: wsId, query: lhs, limit: 1000 });
              if (rhs === 'rows') {
                if (!(res.ok === true && shapeOk(res.data))) { failedStep = `步骤 ${step} QUERY: 期望成功，实际 ${res.code}: ${res.message}`; break; }
              } else if (rhs.startsWith('error:')) {
                const want = rhs.slice('error:'.length);
                if (!(res.ok === false && res.code === want && res.phase === 'query')) { failedStep = `步骤 ${step} QUERY: 期望 ${want}/query，实际 ok=${res.ok} code=${res.code} phase=${res.phase}`; break; }
              } else {
                let want;
                try { want = JSON.parse(rhs); } catch (_) { failedStep = `步骤 ${step}: rows JSON 非法 ${rhs}`; break; }
                if (!(res.ok === true)) { failedStep = `步骤 ${step} QUERY: 期望成功，实际 ${res.code}: ${res.message}`; break; }
                if (JSON.stringify(res.data.rows) !== JSON.stringify(want)) {
                  failedStep = `步骤 ${step} QUERY rows 实际 ${JSON.stringify(res.data.rows)} 期望 ${JSON.stringify(want)}`;
                  break;
                }
              }
            }
          }
          host.invoke('workspace.close', { workspaceId: wsId });
          ok = failedStep === null;
          detail = failedStep || '';
        } else {
          detail = `未知块类型 ${b.kind}`;
        }
      } catch (e) {
        detail = `${e.code || ''} ${e.message}`;
      }
      push(id, ok, detail);
    }
  } finally {
    for (const wsId of shared.values()) host.invoke('workspace.close', { workspaceId: wsId });
    cleanupTmp();
  }
  return results;
}

if (require.main === module) {
  const results = runSpecV1();
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'ok' : 'FAIL'} - spec-v1 ${r.id}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  console.log(`SPEC-V1 total=${results.length} passed=${results.length - failed} failed=${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

module.exports = { runSpecV1, parseSpec, extractBlocks, SPEC_REL };
