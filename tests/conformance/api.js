#!/usr/bin/env node
'use strict';

// R2 查询 API 契约一致性（§6）：query.run 字段/分页/耗时、只读纯度、错误包络、
// objects.*/table.read 识别视图、CLI 透传、workspace.validate 摘要。
// 用法：node tests/conformance/api.js

const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost, API_VERSION } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { FIXTURES } = require('./matrix.js');

const TMP_REL = 'tests/conformance/.tmp-api';
const TMP_ABS = path.join(ROOT, TMP_REL);
const ENVELOPE_KEYS = [
  'ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
  'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion',
];

function cleanupTmp() {
  try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }
}

function runApi() {
  cleanupTmp();
  fs.mkdirSync(TMP_ABS, { recursive: true });
  const results = [];
  const check = (id, cond, detail) => {
    results.push({ id, ok: Boolean(cond), detail: cond ? '' : (detail === undefined ? 'assertion failed' : String(detail)) });
  };
  const fx = FIXTURES.shop;
  fs.writeFileSync(path.join(TMP_ABS, 'shop.chalk'), fx.system, 'utf8');
  fs.writeFileSync(path.join(TMP_ABS, 'shop.chalkc'), fx.content, 'utf8');
  const sysPath = `${TMP_REL}/shop.chalk`;
  const contentPath = `${TMP_REL}/shop.chalkc`;
  const host = createHost({ rootDir: ROOT });
  let wsId = null;
  try {
    // ---- workspace.validate 摘要含 views 计数 ----
    const val = host.invoke('workspace.validate', { systemPaths: [sysPath], contentPaths: [contentPath] });
    check('API-VALIDATE-1', val.ok === true && val.data.valid === true && val.data.summary && val.data.summary.views === 5,
      JSON.stringify(val.data && val.data.summary));

    // A05 回归：workspace.validate 与 open 同口径透传 evalLimit（发散递归视图按入参步数上限报错）
    fs.writeFileSync(path.join(TMP_ABS, 'inf.chalk'), FIXTURES.inf.system, 'utf8');
    fs.writeFileSync(path.join(TMP_ABS, 'inf.chalkc'), FIXTURES.inf.content, 'utf8');
    const valInf = host.invoke('workspace.validate', {
      systemPaths: [`${TMP_REL}/inf.chalk`], contentPaths: [`${TMP_REL}/inf.chalkc`], evalLimit: 300,
    });
    check('API-VALIDATE-2', valInf.ok === false && valInf.code === 'E_EVAL_LIMIT' && /300/.test(valInf.message || ''),
      valInf.code + ' ' + valInf.message);

    const op = host.invoke('workspace.open', { systemPaths: [sysPath], contentPaths: [contentPath] });
    check('API-OPEN-1', op.ok === true && op.data.revision === 0, op.code + ' ' + op.message);
    wsId = op.data.workspaceId;

    // ---- query.run 成功字段 ----
    const q1 = host.invoke('query.run', {
      workspaceId: wsId,
      query: 'SELECT i.kind AS kind, COUNT(*) AS n FROM Item AS i GROUP BY i.kind ORDER BY kind ASC',
    });
    check('API-QUERY-1', q1.ok === true, q1.code + ' ' + q1.message);
    check('API-QUERY-2', ENVELOPE_KEYS.every(k => Object.prototype.hasOwnProperty.call(q1, k)) && q1.apiVersion === API_VERSION,
      'envelope keys/apiVersion');
    const d1 = q1.data || {};
    const wantKeys = ['columns', 'rows', 'rowCount', 'total', 'truncated', 'nextCursor', 'revision', 'elapsedMs'];
    check('API-QUERY-3', wantKeys.every(k => Object.prototype.hasOwnProperty.call(d1, k)), Object.keys(d1));
    check('API-QUERY-4',
      JSON.stringify(d1.columns) === JSON.stringify([{ name: 'kind', type: 'String' }, { name: 'n', type: 'Int' }]),
      JSON.stringify(d1.columns));
    check('API-QUERY-5',
      JSON.stringify(d1.rows) === JSON.stringify([['armor', 1], ['consumable', 2], ['weapon', 1]])
      && d1.rowCount === 3 && d1.total === 3 && d1.revision === 0
      && d1.truncated === false && d1.nextCursor === null
      && Number.isInteger(d1.elapsedMs) && d1.elapsedMs >= 0,
      JSON.stringify(d1));
    check('API-QUERY-6', q1.truncated === false && q1.nextCursor === null && q1.revision === 0, 'envelope truncated/nextCursor/revision');

    // ---- 分页：limit=2 → 第 2 页 cursor ----
    const p1 = host.invoke('query.run', {
      workspaceId: wsId,
      query: 'SELECT i.id AS id FROM Item AS i ORDER BY id ASC',
      limit: 2,
    });
    check('API-PAGE-1',
      p1.ok && p1.data.rowCount === 2 && p1.data.total === 4 && p1.data.truncated === true
      && typeof p1.data.nextCursor === 'string' && p1.truncated === true && typeof p1.nextCursor === 'string',
      JSON.stringify(p1.data));
    let p2 = null;
    if (p1.ok && p1.data.nextCursor) {
      p2 = host.invoke('query.run', {
        workspaceId: wsId,
        query: 'SELECT i.id AS id FROM Item AS i ORDER BY id ASC',
        limit: 2,
        cursor: p1.data.nextCursor,
      });
    }
    check('API-PAGE-2',
      p2 && p2.ok && JSON.stringify(p2.data.rows) === JSON.stringify([[3], [4]])
      && p2.data.rowCount === 2 && p2.data.total === 4 && p2.data.truncated === false && p2.data.nextCursor === null,
      p2 ? JSON.stringify(p2.data) : 'no p2');

    // ---- 只读纯度：两次存档内容一致、actionLog 空、revision 不变 ----
    const s1 = host.invoke('save.save', {
      workspaceId: wsId, savePath: `${TMP_REL}/before.json`, expectedRevision: 0, requestId: 'api-before',
    });
    const s2 = host.invoke('save.save', {
      workspaceId: wsId, savePath: `${TMP_REL}/after.json`, expectedRevision: 0, requestId: 'api-after',
    });
    let text1 = null;
    let text2 = null;
    try {
      text1 = fs.readFileSync(path.join(TMP_ABS, 'before.json'), 'utf8');
      text2 = fs.readFileSync(path.join(TMP_ABS, 'after.json'), 'utf8');
    } catch (_) { /* 下方断言报错 */ }
    check('API-PURE-1', s1.ok === true && s2.ok === true && text1 != null && text1 === text2,
      s1.code || s2.code || 'save text differs');
    let saveJson = null;
    try { saveJson = JSON.parse(text1); } catch (_) { /* ignore */ }
    check('API-PURE-2',
      saveJson && saveJson.revision === 0 && Array.isArray(saveJson.actionLog) && saveJson.actionLog.length === 0
      && saveJson.rng && saveJson.rng.state === 0,
      saveJson ? JSON.stringify({ rev: saveJson.revision, log: saveJson.actionLog, rng: saveJson.rng }) : 'no save json');

    // ---- 错误包络：语法/语义/求值 错误 phase="query" 且定位 <query> ----
    const e1 = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT i.nope AS x FROM Item AS i' });
    check('API-ERR-1',
      e1.ok === false && e1.code === 'E_SEM_UNDEFINED' && e1.phase === 'query'
      && Array.isArray(e1.diagnostics) && e1.diagnostics[0] && e1.diagnostics[0].file === '<query>'
      && Number.isInteger(e1.diagnostics[0].line) && Number.isInteger(e1.diagnostics[0].col),
      JSON.stringify({ code: e1.code, phase: e1.phase, diag: e1.diagnostics }));
    const e2 = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT FROM Item' });
    check('API-ERR-2',
      e2.ok === false && /^E_PARSE_/.test(e2.code || '') && e2.phase === 'query'
      && e2.diagnostics && e2.diagnostics[0] && e2.diagnostics[0].file === '<query>',
      JSON.stringify({ code: e2.code, phase: e2.phase }));
    const e3 = host.invoke('query.run', { workspaceId: wsId, query: 'DELETE FROM Item' });
    check('API-ERR-3', e3.ok === false && /^E_PARSE_/.test(e3.code || '') && e3.phase === 'query',
      JSON.stringify({ code: e3.code, phase: e3.phase }));
    // A04 回归：过度嵌套归为 §7 解析码（E_PARSE_UNEXPECTED），不落入 E_INTERNAL
    const deepQ = 'SELECT i.id AS id FROM Item AS i WHERE ' + '('.repeat(1000) + 'i.id = 1' + ')'.repeat(1000);
    const e4 = host.invoke('query.run', { workspaceId: wsId, query: deepQ });
    check('API-ERR-4', e4.ok === false && e4.code === 'E_PARSE_UNEXPECTED' && e4.phase === 'query',
      JSON.stringify({ code: e4.code, phase: e4.phase }));
    // 复审 A11：深度边界统一（200 层括号可解析、201 层 E_PARSE_UNEXPECTED），查询与规则同口径
    const parenQ = (n) => 'SELECT i.id AS id FROM Item AS i WHERE ' + '('.repeat(n) + 'i.id = 1' + ')'.repeat(n);
    const e5a = host.invoke('query.run', { workspaceId: wsId, query: parenQ(200) });
    const e5b = host.invoke('query.run', { workspaceId: wsId, query: parenQ(201) });
    const ruleSys = (n) => 'TYPE T\nTABLE D { id Int PRIMARY KEY v Int }\n'
      + 'RULE R(x) { D(x, p), p = ' + '('.repeat(n) + 'p' + ')'.repeat(n) + ' }\n';
    fs.writeFileSync(path.join(TMP_ABS, 'depth.chalkc'), 'CONTENT PACK "d" VERSION 1;\nD: (1, 7);\n', 'utf8');
    fs.writeFileSync(path.join(TMP_ABS, 'depth200.chalk'), ruleSys(200), 'utf8');
    fs.writeFileSync(path.join(TMP_ABS, 'depth201.chalk'), ruleSys(201), 'utf8');
    const v200 = host.invoke('workspace.validate', {
      systemPaths: [`${TMP_REL}/depth200.chalk`], contentPaths: [`${TMP_REL}/depth.chalkc`],
    });
    const v201 = host.invoke('workspace.validate', {
      systemPaths: [`${TMP_REL}/depth201.chalk`], contentPaths: [`${TMP_REL}/depth.chalkc`],
    });
    check('API-ERR-5',
      e5a.ok === true && JSON.stringify(e5a.data.rows) === JSON.stringify([[1]])
      && e5b.ok === false && e5b.code === 'E_PARSE_UNEXPECTED' && e5b.phase === 'query'
      && v200.ok === true && v200.data.valid === true
      && v201.ok === false && v201.code === 'E_PARSE_UNEXPECTED',
      JSON.stringify({ q200: e5a.ok, q201: e5b.code, r200: v200.ok, r201: v201.code }));

    // ---- 纯度：查询内 RANDOM 拒绝 ----
    const r1 = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT RANDOM(1, 6) AS r FROM Item AS i' });
    check('API-RANDOM-1', r1.ok === false && r1.code === 'E_RANDOM_POSITION' && r1.phase === 'query', r1.code);
    const r2 = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT i.id AS id FROM Item AS i WHERE i.id = RANDOM(1, 4)' });
    check('API-RANDOM-2', r2.ok === false && r2.code === 'E_RANDOM_POSITION' && r2.phase === 'query', r2.code);

    // ---- objects.list / describe 识别视图 ----
    const ol = host.invoke('objects.list', { workspaceId: wsId, kinds: ['view'] });
    const viewNames = ol.ok ? ol.data.items.map(x => x.name).sort() : [];
    check('API-OBJ-1',
      ol.ok === true && JSON.stringify(viewNames) === JSON.stringify(['BigSpend', 'ItemAll', 'Reach', 'Reach2', 'Rich'])
      && ol.data.items.every(x => x.kind === 'view'),
      JSON.stringify(viewNames));
    const od = host.invoke('objects.describe', { workspaceId: wsId, kind: 'view', name: 'Rich' });
    check('API-OBJ-2',
      od.ok === true && od.data.kind === 'view'
      && JSON.stringify(od.data.columns) === JSON.stringify([{ name: 'player', type: 'Int' }, { name: 'gold', type: 'Int' }])
      && od.data.definition === 'SELECT p.id AS player, p.gold AS gold FROM Player AS p WHERE p.gold >= 20'
      && Array.isArray(od.data.dependsOn) && od.data.dependsOn.includes('Player')
      && od.data.recursive === false,
      JSON.stringify(od.data));
    const od2 = host.invoke('objects.describe', { workspaceId: wsId, kind: 'view', name: 'Reach' });
    check('API-OBJ-3',
      od2.ok === true && od2.data.recursive === true && od2.data.dependsOn.includes('Edge') && od2.data.dependsOn.includes('Reach')
      && JSON.stringify(od2.data.columns) === JSON.stringify([{ name: 'src', type: 'Int' }, { name: 'dst', type: 'Int' }]),
      JSON.stringify(od2.data));
    // A03 回归：VIEW ... AS SELECT * 的列名为来源列名（不带表别名前缀）
    const od3 = host.invoke('objects.describe', { workspaceId: wsId, kind: 'view', name: 'ItemAll' });
    check('API-OBJ-4',
      od3.ok === true
      && JSON.stringify(od3.data.columns) === JSON.stringify([
        { name: 'id', type: 'Int' }, { name: 'name', type: 'String' },
        { name: 'kind', type: 'String' }, { name: 'price', type: 'Int' },
      ]),
      JSON.stringify(od3.data && od3.data.columns));

    // ---- table.read 识别视图（kind:"view"），规则关系仍为 relation ----
    const tr = host.invoke('table.read', { workspaceId: wsId, name: 'Rich' });
    check('API-READ-1',
      tr.ok === true && tr.data.kind === 'view' && tr.data.total === 1
      && JSON.stringify(tr.data.rows) === JSON.stringify([[1, 30]])
      && JSON.stringify(tr.data.columns.map(c => c.name)) === JSON.stringify(['player', 'gold']),
      JSON.stringify(tr.data));
    const tr2 = host.invoke('table.read', { workspaceId: wsId, name: 'BigSpend', orderBy: [{ column: 'amount', dir: 'desc' }] });
    check('API-READ-2',
      tr2.ok === true && tr2.data.kind === 'view'
      && JSON.stringify(tr2.data.rows) === JSON.stringify([['weapon', 20], ['consumable', 15]]),
      JSON.stringify(tr2.data));
    const tr3 = host.invoke('table.read', { workspaceId: wsId, name: 'Connected' });
    check('API-READ-3', tr3.ok === true && tr3.data.kind === 'relation' && tr3.data.total === 4, JSON.stringify(tr3.data));

    // ---- CLI 透传 query 新能力 ----
    const cliOut = cp.spawnSync(process.execPath, [
      path.join(ROOT, 'src', 'cli.js'), 'query',
      '--system', sysPath, '--content', contentPath,
      '--query', 'SELECT kind, amount FROM BigSpend ORDER BY kind ASC', '--json',
    ], { cwd: ROOT, encoding: 'utf8' });
    let cj = null;
    try { cj = JSON.parse(cliOut.stdout); } catch (_) { /* 下方断言报错 */ }
    check('API-CLI-1',
      cliOut.status === 0 && cj && cj.ok === true
      && JSON.stringify(cj.data.rows) === JSON.stringify([['consumable', 15], ['weapon', 20]])
      && JSON.stringify(cj.data.columns) === JSON.stringify([{ name: 'kind', type: 'String' }, { name: 'amount', type: 'Int' }])
      && Number.isInteger(cj.data.elapsedMs),
      cliOut.status + ' ' + (cliOut.stdout || '').slice(0, 200) + (cliOut.stderr || '').slice(0, 200));
    const cliErr = cp.spawnSync(process.execPath, [
      path.join(ROOT, 'src', 'cli.js'), 'query',
      '--system', sysPath, '--content', contentPath,
      '--query', 'SELECT i.nope AS x FROM Item AS i', '--json',
    ], { cwd: ROOT, encoding: 'utf8' });
    let cej = null;
    try { cej = JSON.parse(cliErr.stdout); } catch (_) { /* 下方断言报错 */ }
    check('API-CLI-2',
      cliErr.status === 1 && cej && cej.ok === false && cej.code === 'E_SEM_UNDEFINED' && cej.phase === 'query',
      cliErr.status + ' ' + (cliErr.stdout || '').slice(0, 200));
  } finally {
    if (wsId) host.invoke('workspace.close', { workspaceId: wsId });
    cleanupTmp();
  }
  return results;
}

if (require.main === module) {
  const results = runApi();
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'ok' : 'FAIL'} - ${r.id}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  console.log(`API total=${results.length} passed=${results.length - failed} failed=${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

module.exports = { runApi };
