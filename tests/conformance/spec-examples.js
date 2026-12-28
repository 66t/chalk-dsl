#!/usr/bin/env node
'use strict';

// R2 规范示例逐字提取执行器（CHALK-R2-SUBSET.md §9）
// 从规范文档逐字提取 ```chalk-model / ```chalk-example 块，经 Host API
// （workspace.open + query.run）执行并比对期望：
//   - expect=rows        成功且输出形状合法；若块带 rows=<紧凑 JSON> 则深等比对 rows
//   - expect=error:CODE  失败且 code===CODE、phase==="query"
// 用法：node tests/conformance/spec-examples.js          断言模式（退出码 0/1）
//       node tests/conformance/spec-examples.js --dump   打印实际 rows，供回填规范块

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));

const SPEC_REL = 'docs/spec/CHALK-R2-SUBSET.md';
const SPEC_ABS = path.join(ROOT, SPEC_REL);
const TMP_REL = tmpRel(`conformance-spec-${process.pid}`);

/** 逐字解析规范文本中的 chalk-model / chalk-example 块。 */
function extractBlocks(specText) {
  const models = [];
  const examples = [];
  const re = /```(chalk-model|chalk-example)\b([^\n]*)\n([\s\S]*?)\n```/g;
  let m;
  while ((m = re.exec(specText)) !== null) {
    const kind = m[1];
    const attrText = m[2].trim();
    const body = m[3];
    const attrs = {};
    const are = /([a-zA-Z][\w-]*)=(\S+)/g;
    let a;
    while ((a = are.exec(attrText)) !== null) attrs[a[1]] = a[2];
    const line = specText.slice(0, m.index).split('\n').length;
    const block = { kind, attrs, body, line };
    if (kind === 'chalk-model') models.push(block);
    else examples.push(block);
  }
  return { models, examples };
}

function splitModelBody(body) {
  const idx = body.search(/^CONTENT PACK\b/m);
  return {
    systemSource: idx >= 0 ? body.slice(0, idx) : body,
    contentSource: idx >= 0 ? body.slice(idx) : null,
  };
}

function cleanupTmp() {
  removeTmpDir(path.join(ROOT, TMP_REL));
}

/** 执行全部规范示例；返回 [{ id, model, ok, detail, rows }]。 */
function runSpecExamples() {
  const specText = fs.readFileSync(SPEC_ABS, 'utf8');
  const { models, examples } = extractBlocks(specText);
  const modelById = new Map(models.map(b => [b.attrs.id, b]));
  const tmpAbs = path.join(ROOT, TMP_REL);
  cleanupTmp();
  fs.mkdirSync(tmpAbs, { recursive: true });
  const host = createHost({ rootDir: ROOT });
  const opened = new Map();
  const results = [];
  const openModel = (modelId) => {
    if (opened.has(modelId)) return opened.get(modelId);
    const mb = modelById.get(modelId);
    if (!mb) throw new Error(`未知 model=${modelId}`);
    const { systemSource, contentSource } = splitModelBody(mb.body);
    const sysPath = path.join(tmpAbs, `${modelId}.chalk`);
    fs.writeFileSync(sysPath, systemSource, 'utf8');
    const input = { systemPaths: [`${TMP_REL}/${modelId}.chalk`] };
    if (contentSource != null) {
      fs.writeFileSync(path.join(tmpAbs, `${modelId}.chalkc`), contentSource, 'utf8');
      input.contentPaths = [`${TMP_REL}/${modelId}.chalkc`];
    }
    const env = host.invoke('workspace.open', input);
    if (!env.ok) throw new Error(`workspace.open ${modelId} 失败: ${env.code} ${env.message}`);
    opened.set(modelId, env.data.workspaceId);
    return env.data.workspaceId;
  };
  try {
    for (const ex of examples) {
      const id = ex.attrs.id || '(no-id)';
      const modelId = ex.attrs.model;
      const expect = ex.attrs.expect || '';
      const queryText = ex.body;
      try {
        const wsId = openModel(modelId);
        const env = host.invoke('query.run', { workspaceId: wsId, query: queryText, limit: 1000 });
        let ok = false;
        let detail = '';
        let rows = null;
        if (expect.startsWith('error:')) {
          const wantCode = expect.slice('error:'.length);
          if (env.ok === false) {
            ok = env.code === wantCode && env.phase === 'query';
            detail = ok ? '' : `实际 code=${env.code} phase=${env.phase}，期望 ${wantCode}/query`;
          } else {
            detail = `期望错误 ${wantCode}，实际成功 rows=${JSON.stringify(env.data.rows)}`;
          }
        } else if (expect === 'rows') {
          if (env.ok !== true) {
            detail = `期望成功返回行，实际错误 ${env.code}: ${env.message}`;
          } else {
            const d = env.data;
            rows = d.rows;
            const shapeOk = Array.isArray(d.columns) && Array.isArray(d.rows)
              && d.rows.every(r => r.length === d.columns.length)
              && d.columns.every(c => typeof c.name === 'string' && typeof c.type === 'string')
              && Number.isInteger(d.total) && Number.isInteger(d.rowCount)
              && d.rowCount === d.rows.length
              && typeof d.truncated === 'boolean' && Number.isInteger(d.elapsedMs) && d.elapsedMs >= 0;
            if (!shapeOk) {
              detail = `query.run data 形状非法: ${JSON.stringify(d).slice(0, 200)}`;
            } else if (ex.attrs.rows !== undefined) {
              let want;
              try { want = JSON.parse(ex.attrs.rows); } catch (e) { throw new Error(`rows 属性 JSON 非法: ${e.message}`); }
              ok = JSON.stringify(rows) === JSON.stringify(want);
              detail = ok ? '' : `rows 不一致: 实际 ${JSON.stringify(rows)}，期望 ${JSON.stringify(want)}`;
            } else {
              ok = true;
              detail = `(规范块未固定 rows) 实际=${JSON.stringify(rows)}`;
            }
          }
        } else {
          detail = `未知 expect=${expect}`;
        }
        results.push({ id, model: modelId, ok, detail, rows });
      } catch (e) {
        results.push({ id, model: modelId, ok: false, detail: `${e.code || ''} ${e.message}`, rows: null });
      }
    }
  } finally {
    for (const wsId of opened.values()) host.invoke('workspace.close', { workspaceId: wsId });
    cleanupTmp();
  }
  return results;
}

if (require.main === module) {
  const dump = process.argv.includes('--dump');
  const results = runSpecExamples();
  if (dump) {
    for (const r of results) console.log(`${r.id}: ${r.ok ? 'ok' : 'FAIL'} rows=${JSON.stringify(r.rows)} ${r.detail}`);
    process.exit(0);
  }
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'ok' : 'FAIL'} - spec ${r.id}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  console.log(`SPEC-EXAMPLES total=${results.length} passed=${results.length - failed} failed=${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

module.exports = { extractBlocks, splitModelBody, runSpecExamples, SPEC_REL };
