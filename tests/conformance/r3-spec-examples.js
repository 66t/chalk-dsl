#!/usr/bin/env node
'use strict';

// R3 规范示例逐字提取执行器（CHALK-R3-SUBSET.md §11）
// 块约定：
//   chalk-file id=<model> path=<rel> [entry]     属于某模型的源文件（entry 为 workspace.open 入口）
//   chalk-open model=<id> expect=error:CODE      断言 workspace.open 失败且 code/phase 匹配
//   chalk-query model=<id> expect=rows|error:CODE [rows=<紧凑 JSON>]  断言 query.run
// 用法：node tests/conformance/r3-spec-examples.js

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));

const SPEC_REL = 'docs/spec/CHALK-R3-SUBSET.md';
const SPEC_ABS = path.join(ROOT, SPEC_REL);
const TMP_REL = tmpRel(`conformance-r3-${process.pid}`);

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

function extractBlocks(specText) {
  const files = [];
  const opens = [];
  const queries = [];
  const re = /```(chalk-file|chalk-open|chalk-query)\b([^\n]*)\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(specText)) !== null) {
    const kind = m[1];
    const attrs = parseAttrs(m[2]);
    const body = m[3].replace(/\n$/, '');
    const line = specText.slice(0, m.index).split('\n').length;
    const block = { kind, attrs, body, line };
    if (kind === 'chalk-file') files.push(block);
    else if (kind === 'chalk-open') opens.push(block);
    else queries.push(block);
  }
  return { files, opens, queries };
}

function cleanupTmp() {
  removeTmpDir(path.join(ROOT, TMP_REL));
}

function runSpecExamples() {
  const specText = fs.readFileSync(SPEC_ABS, 'utf8');
  const { files, opens, queries } = extractBlocks(specText);
  const byModel = new Map();
  for (const f of files) {
    const model = f.attrs.id;
    if (!model || !f.attrs.path) throw new Error(`chalk-file 缺少 id/path（第 ${f.line} 行）`);
    if (!byModel.has(model)) byModel.set(model, []);
    byModel.get(model).push(f);
  }

  const tmpAbs = path.join(ROOT, TMP_REL);
  cleanupTmp();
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
  const opened = new Map();
  const results = [];

  const openModel = (modelId) => {
    if (opened.has(modelId)) return { ok: true, wsId: opened.get(modelId) };
    const list = byModel.get(modelId);
    if (!list) throw new Error(`未知 model=${modelId}`);
    const entryFile = list.find(f => f.attrs.entry) || list[0];
    const input = { systemPaths: [`${TMP_REL}/${modelId}/${entryFile.attrs.path}`] };
    const env = host.invoke('workspace.open', input);
    if (!env.ok) return { ok: false, env };
    opened.set(modelId, env.data.workspaceId);
    return { ok: true, wsId: env.data.workspaceId, env };
  };

  try {
    for (const ex of opens) {
      const id = ex.attrs.id || '(no-id)';
      const modelId = ex.attrs.model;
      const expect = ex.attrs.expect || '';
      let ok = false;
      let detail = '';
      try {
        const r = openModel(modelId);
        if (r.ok) detail = `期望打开失败 ${expect}，实际成功 ws=${r.wsId}`;
        else if (!expect.startsWith('error:')) detail = `workspace.open 失败 ${r.env.code}: ${r.env.message}`;
        else {
          const wantCode = expect.slice('error:'.length);
          ok = r.env.code === wantCode && r.env.phase === 'load';
          detail = ok ? '' : `实际 code=${r.env.code} phase=${r.env.phase}，期望 ${wantCode}/load`;
        }
      } catch (e) {
        detail = `${e.code || ''} ${e.message}`;
      }
      results.push({ id, model: modelId, ok, detail, rows: null });
    }
    for (const ex of queries) {
      const id = ex.attrs.id || '(no-id)';
      const modelId = ex.attrs.model;
      const expect = ex.attrs.expect || '';
      let ok = false;
      let detail = '';
      let rows = null;
      try {
        const r = openModel(modelId);
        if (!r.ok) {
          detail = `workspace.open 失败 ${r.env.code}: ${r.env.message}`;
        } else {
          const env = host.invoke('query.run', { workspaceId: r.wsId, query: ex.body, limit: 1000 });
          if (expect.startsWith('error:')) {
            const wantCode = expect.slice('error:'.length);
            if (env.ok === false) {
              ok = env.code === wantCode && env.phase === 'query';
              detail = ok ? '' : `实际 code=${env.code} phase=${env.phase}，期望 ${wantCode}/query`;
            } else {
              detail = `期望错误 ${wantCode}，实际成功 rows=${JSON.stringify(env.data.rows)}`;
            }
          } else if (expect === 'rows') {
            if (env.ok !== true) detail = `期望成功返回行，实际错误 ${env.code}: ${env.message}`;
            else {
              const d = env.data;
              rows = d.rows;
              const shapeOk = Array.isArray(d.columns) && Array.isArray(d.rows)
                && d.columns.every(c => typeof c.name === 'string' && typeof c.type === 'string')
                && Number.isInteger(d.total) && Number.isInteger(d.rowCount)
                && d.rowCount === d.rows.length && typeof d.truncated === 'boolean'
                && Number.isInteger(d.elapsedMs) && d.elapsedMs >= 0;
              if (!shapeOk) detail = `query.run data 形状非法: ${JSON.stringify(d).slice(0, 200)}`;
              else if (ex.attrs.rows !== undefined) {
                const want = JSON.parse(ex.attrs.rows);
                ok = JSON.stringify(rows) === JSON.stringify(want);
                detail = ok ? '' : `rows 不一致: 实际 ${JSON.stringify(rows)}，期望 ${JSON.stringify(want)}`;
              } else { ok = true; detail = `(未固定 rows) 实际=${JSON.stringify(rows)}`; }
            }
          } else detail = `未知 expect=${expect}`;
        }
      } catch (e) {
        detail = `${e.code || ''} ${e.message}`;
      }
      results.push({ id, model: modelId, ok, detail, rows });
    }
  } finally {
    for (const wsId of opened.values()) host.invoke('workspace.close', { workspaceId: wsId });
    cleanupTmp();
  }
  return results;
}

if (require.main === module) {
  const results = runSpecExamples();
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'ok' : 'FAIL'} - r3-spec ${r.id}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  console.log(`R3-SPEC-EXAMPLES total=${results.length} passed=${results.length - failed} failed=${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

module.exports = { extractBlocks, runSpecExamples, SPEC_REL };
