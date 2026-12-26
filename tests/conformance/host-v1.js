#!/usr/bin/env node
'use strict';

// R3 Host API v1 冻结契约测试（docs/HOST-API-V1.md §8）。
// 运行：node tests/conformance/host-v1.js

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost, API_VERSION, METHODS } = require(path.join(ROOT, 'src', 'host', 'api.js'));

const TMP_REL = `tests/.tmp-hostv1-${process.pid}`;
const TMP_ABS = path.join(ROOT, TMP_REL);

const ENVELOPE_KEYS = [
  'ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
  'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion',
];
const DIAG_KEYS = ['severity', 'code', 'message', 'file', 'line', 'col', 'related', 'phase'];
const EXPECTED_METHODS = [
  'workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
  'objects.list', 'objects.describe', 'table.read',
  'query.run', 'command.dryRun', 'command.execute',
  'analyze.explainUnavailable', 'analyze.impact',
  'save.save', 'save.load', 'save.replay',
];

const MAIN_SRC = `MODULE app
IMPORT "lib.chalk"
TABLE Item { KEY(id) id Int, kind String, price Int };
SAVE TABLE Score { KEY(id) id Int, n Int };
RULE High(id, n) { Score(id, n) }
RULE HighOnly(id, n) { High(id, n), n >= 10 }
VIEW HighView AS SELECT h.id AS id, h.n AS n FROM HighOnly AS h;
OPERATION AddScore(who: Int, k: Int) { EFFECTS { add Score(who, k); } };
OPERATION NeedScore(who: Int) { REQUIRES { Score(who, _) } EFFECTS { add Score(who, 1); } };
COMMAND ScoreUp(who: Int, k: Int) -> AddScore(who, k);
COMMAND ReqUp(who: Int) -> NeedScore(who);
APPLY Metrics(Stash, StashView);
`;

const LIB_SRC = `MODULE lib
EXPORT Metrics
TEMPLATE Metrics($t, $v)
BEGIN
  SAVE TABLE $t { KEY(id) id Int, v Int };
  VIEW $v AS SELECT s.id AS id FROM $t AS s;
END
`;

const CONTENT_SRC = `CONTENT PACK "hv1" VERSION 1;
Item: (1, "Sword", 20), (2, "Potion", 5);
`;

function runHostV1() {
  const results = [];
  const check = (id, cond, detail) => {
    results.push({ id, ok: Boolean(cond), detail: cond ? '' : (detail === undefined ? 'assertion failed' : String(detail)) });
  };
  const sameKeys = (obj, keys) => {
    if (!obj || typeof obj !== 'object') return false;
    const a = Object.keys(obj).sort();
    const b = keys.slice().sort();
    return a.length === b.length && a.every((k, i) => k === b[i]);
  };
  const envOk = (env, id) => {
    check(`${id}-ENV`, sameKeys(env, ENVELOPE_KEYS) && env.apiVersion === API_VERSION,
      `envelope keys=${env && Object.keys(env)} apiVersion=${env && env.apiVersion}`);
  };
  const envErr = (env, id, code) => {
    envOk(env, id);
    check(id, env.ok === false && env.code === code && env.kind === 'error',
      `ok=${env.ok} kind=${env.kind} code=${env.code} msg=${env.message}`);
    if (env.diagnostics && env.diagnostics[0]) {
      check(`${id}-DIAG`, sameKeys(env.diagnostics[0], DIAG_KEYS), JSON.stringify(env.diagnostics[0]));
    }
  };
  const envUnavail = (env, id) => {
    envOk(env, id);
    check(id, env.ok === false && env.kind === 'unavailable' && env.code === 'UNAVAILABLE',
      `ok=${env.ok} kind=${env.kind} code=${env.code} msg=${env.message}`);
    if (env.diagnostics && env.diagnostics[0]) {
      check(`${id}-DIAG`, sameKeys(env.diagnostics[0], DIAG_KEYS), JSON.stringify(env.diagnostics[0]));
    }
  };

  fs.mkdirSync(TMP_ABS, { recursive: true });
  const write = (rel, text) => {
    const p = path.join(TMP_ABS, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text, 'utf8');
    return `${TMP_REL}/${rel}`;
  };
  const mainP = write('main.chalk', MAIN_SRC);
  const libP = write('lib.chalk', LIB_SRC);
  const contentP = write('content.chalkc', CONTENT_SRC);
  const badP = write('bad.chalk', 'TABLE Broken { id Int PRIMARY KEY\n');
  const saveP = `${TMP_REL}/out.save.json`;

  const host = createHost({ rootDir: ROOT });
  const closed = [];
  try {
    // ---- 版本与方法表 ----
    check('HV-VERSION-1', API_VERSION === '1.0', API_VERSION);
    // R4（ADR-0017）：前 15 个冻结方法保持原顺序，只追加 6 个（总 21）
    check('HV-METHODS-1', Array.isArray(METHODS) && METHODS.length === 21 &&
      EXPECTED_METHODS.every((m, i) => METHODS[i] === m) &&
      JSON.stringify(METHODS.slice(15)) === JSON.stringify(['workspace.source', 'save.list', 'save.inspect', 'save.verify', 'save.migrate', 'analyze.prove']),
      JSON.stringify(METHODS));

    // ---- 未知方法 ----
    const unk = host.invoke('no.such.method', {});
    envErr(unk, 'HV-UNKNOWN-1', 'E_ARG_TYPE');
    check('HV-UNKNOWN-2', unk.phase === 'host', String(unk.phase));

    // ---- workspace.validate：成功/失败 ----
    const val = host.invoke('workspace.validate', { systemPaths: [mainP], contentPaths: [contentP] });
    envOk(val, 'HV-VALIDATE-1');
    check('HV-VALIDATE-2', val.ok === true && val.data.valid === true && Array.isArray(val.data.diagnostics) &&
      val.data.summary && val.data.summary.languageVersion === '0.9-r1' && val.data.summary.views === 2 &&
      val.data.summary.tables.static === 1 && val.data.summary.tables.save === 2,
      JSON.stringify(val.data && val.data.summary));
    const valBad = host.invoke('workspace.validate', { systemPaths: [badP] });
    envErr(valBad, 'HV-VALIDATE-3', valBad.code || 'E_OK');
    check('HV-VALIDATE-4', valBad.ok === false && valBad.phase === 'load' && /^E_PARSE/.test(valBad.code) &&
      valBad.data && valBad.data.valid === false && valBad.data.summary === null && valBad.diagnostics.length === 1,
      JSON.stringify({ code: valBad.code, phase: valBad.phase, data: valBad.data }));

    // ---- workspace.open ----
    const opened = host.invoke('workspace.open', { systemPaths: [mainP], contentPaths: [contentP] });
    envOk(opened, 'HV-OPEN-1');
    check('HV-OPEN-2', opened.ok === true && typeof opened.data.workspaceId === 'string' &&
      typeof opened.data.instanceId === 'string' && opened.data.revision === 0 &&
      opened.data.system && opened.data.system.systemVersion === '1.0' &&
      opened.data.system.languageVersion === '0.9-r1' &&
      opened.data.contentPack && opened.data.contentPack.name === 'hv1',
      JSON.stringify(opened.data));
    const wsId = opened.data.workspaceId;

    // ---- workspace.list ----
    const lst = host.invoke('workspace.list', {});
    envOk(lst, 'HV-LIST-1');
    const lw = lst.ok && lst.data.workspaces && lst.data.workspaces[0];
    check('HV-LIST-2', lst.ok === true && lst.data.workspaces.length === 1 && lw.workspaceId === wsId &&
      lw.revision === 0 && lw.systemFile === mainP && lw.contentFile === contentP &&
      lw.summary && lw.summary.views === 2,
      JSON.stringify(lw));
    check('HV-LIST-3', lw && JSON.stringify(lw.modules) === JSON.stringify([
      { name: 'lib', file: libP, entry: false },
      { name: 'app', file: mainP, entry: true },
    ]), JSON.stringify(lw && lw.modules));

    // ---- objects.list（含模板生成物、过滤、分页） ----
    const ol = host.invoke('objects.list', { workspaceId: wsId });
    envOk(ol, 'HV-OBJLIST-1');
    const items = ol.ok ? ol.data.items : [];
    const byKindName = items.map(x => `${x.kind}:${x.name}`);
    check('HV-OBJLIST-2', ol.ok === true && items.length === ol.data.total &&
      ['table:Item', 'save-table:Score', 'rule:High', 'rule:HighOnly', 'view:HighView',
        'save-table:Stash', 'view:StashView', 'operation:AddScore', 'operation:NeedScore',
        'command:ScoreUp', 'command:ReqUp'].every(k => byKindName.includes(k)),
      byKindName.join(','));
    check('HV-OBJLIST-3', items.every(x => sameKeys(x, ['kind', 'name', 'module', 'file', 'line', 'col', 'summary'])),
      JSON.stringify(items[0]));
    check('HV-OBJLIST-4', items.filter(x => x.name === 'Stash' || x.name === 'Score').every(x => x.module === 'app'),
      JSON.stringify(items.filter(x => x.name === 'Stash' || x.name === 'Score')));
    const olPage = host.invoke('objects.list', { workspaceId: wsId, kinds: ['save-table'], limit: 1 });
    envOk(olPage, 'HV-OBJLIST-5');
    check('HV-OBJLIST-6', olPage.ok === true && olPage.data.items.length === 1 && olPage.data.total === 2 &&
      olPage.truncated === true && typeof olPage.nextCursor === 'string',
      JSON.stringify({ d: olPage.data, t: olPage.truncated, c: olPage.nextCursor }));
    const olPage2 = host.invoke('objects.list', { workspaceId: wsId, kinds: ['save-table'], limit: 1, cursor: olPage.nextCursor });
    check('HV-OBJLIST-7', olPage2.ok === true && olPage2.data.items.length === 1 &&
      olPage2.data.items[0].name !== olPage.data.items[0].name && olPage2.truncated === false &&
      olPage2.nextCursor === null, JSON.stringify(olPage2.data.items));

    // ---- objects.describe ----
    const od1 = host.invoke('objects.describe', { workspaceId: wsId, kind: 'table', name: 'Item' });
    envOk(od1, 'HV-OBJ-1');
    check('HV-OBJ-2', od1.ok === true && JSON.stringify(od1.data.columns) === JSON.stringify([
      { name: 'id', type: 'Int' }, { name: 'kind', type: 'String' }, { name: 'price', type: 'Int' },
    ]) && JSON.stringify(od1.data.keys) === JSON.stringify(['id']) && od1.data.module === 'app',
      JSON.stringify(od1.data));
    const od2 = host.invoke('objects.describe', { workspaceId: wsId, kind: 'view', name: 'HighView' });
    check('HV-OBJ-3', od2.ok === true && od2.data.dependsOn.includes('HighOnly') &&
      typeof od2.data.definition === 'string' && od2.data.recursive === false, JSON.stringify(od2.data));
    const od3 = host.invoke('objects.describe', { workspaceId: wsId, kind: 'command', name: 'ScoreUp' });
    check('HV-OBJ-4', od3.ok === true && od3.data.operation === 'AddScore' &&
      JSON.stringify(od3.data.params) === JSON.stringify([{ name: 'who', type: 'Int' }, { name: 'k', type: 'Int' }]),
      JSON.stringify(od3.data));
    const odMiss = host.invoke('objects.describe', { workspaceId: wsId, kind: 'table', name: 'Nope' });
    envErr(odMiss, 'HV-OBJ-5', 'E_SEM_UNDEFINED');
    const odNoKind = host.invoke('objects.describe', { workspaceId: wsId, name: 'Item' });
    envErr(odNoKind, 'HV-OBJ-6', 'E_ARG_MISSING');

    // ---- table.read ----
    const tr = host.invoke('table.read', { workspaceId: wsId, name: 'Item' });
    envOk(tr, 'HV-TR-1');
    check('HV-TR-2', tr.ok === true && tr.data.kind === 'table' && tr.data.rowCount === 2 && tr.data.total === 2 &&
      JSON.stringify(tr.data.rows) === JSON.stringify([[1, 'Sword', 20], [2, 'Potion', 5]]),
      JSON.stringify(tr.data));
    const trF = host.invoke('table.read', {
      workspaceId: wsId, name: 'Item',
      filter: { column: 'price', op: '>=', value: 10 },
      orderBy: [{ column: 'price', dir: 'desc' }],
      columns: ['id', 'price'],
    });
    check('HV-TR-3', trF.ok === true && JSON.stringify(trF.data.rows) === JSON.stringify([[1, 20]]) &&
      JSON.stringify(trF.data.columns) === JSON.stringify([{ name: 'id', type: 'Int' }, { name: 'price', type: 'Int' }]),
      JSON.stringify(trF.data));
    const trP = host.invoke('table.read', { workspaceId: wsId, name: 'Item', limit: 1, orderBy: [{ column: 'id', dir: 'asc' }] });
    check('HV-TR-4', trP.ok === true && trP.data.rows.length === 1 && trP.data.total === 2 &&
      trP.truncated === true && typeof trP.nextCursor === 'string',
      JSON.stringify({ d: trP.data, t: trP.truncated, c: trP.nextCursor }));
    const trBad = host.invoke('table.read', { workspaceId: wsId, name: 'Item', filter: { column: 'nope', op: '=', value: 1 } });
    envErr(trBad, 'HV-TR-5', 'E_ARG_TYPE');

    // ---- query.run ----
    const qr = host.invoke('query.run', {
      workspaceId: wsId,
      query: 'SELECT i.id AS id, i.kind AS kind FROM Item AS i ORDER BY id ASC',
    });
    envOk(qr, 'HV-Q-1');
    check('HV-Q-2', qr.ok === true && JSON.stringify(qr.data.rows) === JSON.stringify([[1, 'Sword'], [2, 'Potion']]) &&
      qr.data.rowCount === 2 && qr.data.total === 2 && qr.data.truncated === false && qr.data.nextCursor === null &&
      Number.isInteger(qr.data.elapsedMs) && qr.data.revision === 0,
      JSON.stringify(qr.data));
    const qrView = host.invoke('query.run', {
      workspaceId: wsId,
      query: 'SELECT v.id AS id, v.n AS n FROM HighView AS v',
    });
    check('HV-Q-3', qrView.ok === true && qrView.data.rowCount === 0 &&
      JSON.stringify(qrView.data.columns) === JSON.stringify([{ name: 'id', type: 'Int' }, { name: 'n', type: 'Int' }]),
      JSON.stringify(qrView.data));
    const qrBad = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT nope.x AS x FROM Item AS nope' });
    envErr(qrBad, 'HV-Q-4', qrBad.code || 'E_OK');
    check('HV-Q-5', qrBad.ok === false && qrBad.phase === 'query' && /^E_/.test(qrBad.code || ''),
      `${qrBad.code} ${qrBad.phase}`);

    // ---- command.dryRun ----
    const dr = host.invoke('command.dryRun', { workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 } });
    envOk(dr, 'HV-DR-1');
    check('HV-DR-2', dr.ok === true && dr.data.available === true && dr.data.status === 'available' &&
      dr.data.command === 'ScoreUp' && dr.data.operation === 'AddScore' && dr.data.wouldDrawRng === false,
      JSON.stringify(dr.data));
    const drUn = host.invoke('command.dryRun', { workspaceId: wsId, command: 'ReqUp', args: { who: 9 } });
    envUnavail(drUn, 'HV-DR-3');
    check('HV-DR-4', drUn.phase === 'command' &&
      drUn.data && drUn.data.available === false && drUn.data.status === 'unavailable', JSON.stringify(drUn));

    // ---- analyze.explainUnavailable ----
    const exUn = host.invoke('analyze.explainUnavailable', { workspaceId: wsId, command: 'ReqUp', args: { who: 9 } });
    envUnavail(exUn, 'HV-EX-1');
    check('HV-EX-2', exUn.phase === 'command' && exUn.data && exUn.data.available === false &&
      exUn.data.failedStage === 'requires', JSON.stringify(exUn));
    const exOk = host.invoke('analyze.explainUnavailable', { workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 1 } });
    check('HV-EX-3', exOk.ok === true && exOk.data.available === true, JSON.stringify(exOk));

    // ---- command.execute：幂等 / revision / 旧游标失效 ----
    const exe = host.invoke('command.execute', {
      workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'req-1',
    });
    envOk(exe, 'HV-EXE-1');
    check('HV-EXE-2', exe.ok === true && exe.revision === 1 && exe.data && typeof exe.data.result === 'object',
      JSON.stringify({ ok: exe.ok, rev: exe.revision, code: exe.code, msg: exe.message, data: exe.data }));
    const exeRetry = host.invoke('command.execute', {
      workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'req-1',
    });
    check('HV-EXE-3', exeRetry.ok === true && JSON.stringify(exeRetry) === JSON.stringify(exe), '同 requestId 同参重试应返回相同信封');
    const exeStale = host.invoke('command.execute', {
      workspaceId: wsId, command: 'ScoreUp', args: { who: 2, k: 3 }, expectedRevision: 0, requestId: 'req-2',
    });
    envErr(exeStale, 'HV-EXE-4', 'E_STALE_REVISION');
    check('HV-EXE-5', exeStale.data && exeStale.data.expectedRevision === 0 && exeStale.data.currentRevision === 1,
      JSON.stringify(exeStale.data));
    const cur = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY id ASC' });
    check('HV-EXE-6', cur.ok === true && JSON.stringify(cur.data.rows) === JSON.stringify([[1, 5]]) && cur.revision === 1,
      JSON.stringify(cur.data));
    // 旧游标（revision 0 时签发）在 revision=1 失效
    check('HV-CURSOR-0', trP.ok === true && typeof trP.nextCursor === 'string', JSON.stringify(trP.nextCursor));
    const trOld = host.invoke('table.read', { workspaceId: wsId, name: 'Item', limit: 1, cursor: trP.nextCursor });
    envErr(trOld, 'HV-CURSOR-1', 'E_HOST_STALE_CURSOR');

    // ---- analyze.impact ----
    const imScore = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score' });
    envOk(imScore, 'HV-IMP-1');
    check('HV-IMP-2', imScore.ok === true && JSON.stringify(imScore.data.affectedRules) === JSON.stringify(['High', 'HighOnly']) &&
      JSON.stringify(imScore.data.affectedViews) === JSON.stringify(['HighView']) &&
      JSON.stringify(imScore.data.affectedOperations) === JSON.stringify(['AddScore', 'NeedScore']) &&
      JSON.stringify(imScore.data.affectedCommands) === JSON.stringify(['ReqUp', 'ScoreUp']),
      JSON.stringify(imScore.data));
    const imHigh = host.invoke('analyze.impact', { workspaceId: wsId, target: 'save-table:Score' });
    check('HV-IMP-3', imHigh.ok === true && imHigh.data.target === 'save-table:Score' &&
      JSON.stringify(Object.assign({}, imHigh.data, { target: 'Score' })) === JSON.stringify(imScore.data),
      'kind:name 形式与裸名的闭包结果应一致');
    const imRule = host.invoke('analyze.impact', { workspaceId: wsId, target: 'rule:High' });
    check('HV-IMP-4', imRule.ok === true && JSON.stringify(imRule.data.directlyAffected) === JSON.stringify([{ kind: 'rule', name: 'HighOnly' }]) &&
      JSON.stringify(imRule.data.transitivelyAffected) === JSON.stringify([{ kind: 'rule', name: 'HighOnly' }, { kind: 'view', name: 'HighView' }]) &&
      imRule.data.affectedRules.length === 1 && JSON.stringify(imRule.data.affectedViews) === JSON.stringify(['HighView']),
      JSON.stringify(imRule.data));
    const imView = host.invoke('analyze.impact', { workspaceId: wsId, target: 'HighView' });
    check('HV-IMP-5', imView.ok === true && imView.data.directlyAffected.length === 0 &&
      imView.data.transitivelyAffected.length === 0 && imView.data.affectedOperations.length === 0 &&
      imView.data.affectedCommands.length === 0, JSON.stringify(imView.data));
    const imMiss = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Ghost' });
    envErr(imMiss, 'HV-IMP-6', 'E_SEM_UNDEFINED');
    const imNoTarget = host.invoke('analyze.impact', { workspaceId: wsId });
    envErr(imNoTarget, 'HV-IMP-7', 'E_ARG_MISSING');

    // ---- save.save ----
    const ss = host.invoke('save.save', { workspaceId: wsId, expectedRevision: 1, requestId: 'save-1', savePath: saveP });
    envOk(ss, 'HV-SAVE-1');
    check('HV-SAVE-2', ss.ok === true && ss.data.savePath === saveP && ss.data.saveId === saveP &&
      typeof ss.data.checksum === 'string' && ss.data.revision === 1 && ss.data.formatVersion === 1 &&
      fs.existsSync(path.join(ROOT, saveP)),
      JSON.stringify(ss.data));
    const ssRetry = host.invoke('save.save', { workspaceId: wsId, expectedRevision: 1, requestId: 'save-1', savePath: saveP });
    check('HV-SAVE-3', ssRetry.ok === true && JSON.stringify(ssRetry) === JSON.stringify(ss), 'save.save 幂等重放');
    const ssDup = host.invoke('save.save', { workspaceId: wsId, expectedRevision: 1, requestId: 'save-1', savePath: `${TMP_REL}/other.json` });
    envErr(ssDup, 'HV-SAVE-4', 'E_HOST_DUPLICATE_REQUEST');
    const ssNoReq = host.invoke('save.save', { workspaceId: wsId, expectedRevision: 1, savePath: saveP });
    envErr(ssNoReq, 'HV-SAVE-5', 'E_ARG_MISSING');
    check('HV-SAVE-6', ssNoReq.phase === 'save', String(ssNoReq.phase));

    // ---- 再执行一条命令 → revision 2，随后 save.load 回到存档 revision 1 ----
    const exe2 = host.invoke('command.execute', {
      workspaceId: wsId, command: 'ScoreUp', args: { who: 2, k: 3 }, expectedRevision: 1, requestId: 'req-3',
    });
    check('HV-EXE-7', exe2.ok === true && exe2.revision === 2, JSON.stringify({ ok: exe2.ok, rev: exe2.revision, code: exe2.code }));
    const sl = host.invoke('save.load', { workspaceId: wsId, expectedRevision: 2, requestId: 'load-1', savePath: saveP });
    envOk(sl, 'HV-LOAD-1');
    check('HV-LOAD-2', sl.ok === true && sl.data.revision === 1 && typeof sl.data.instanceId === 'string' &&
      sl.data.summary && sl.data.summary.tables && sl.data.summary.tables.Score === 1 &&
      sl.data.summary.tables.Stash === 0 && sl.data.summary.actionLogCount === 1 &&
      sl.data.summary.systemVersion === '1.0' && sl.data.summary.contentPack &&
      sl.data.summary.contentPack.name === 'hv1',
      JSON.stringify(sl.data));
    check('HV-LOAD-3', sl.revision === 1 && sl.data.saveId === saveP, JSON.stringify({ rev: sl.revision, saveId: sl.data.saveId }));
    const curAfterLoad = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY id ASC' });
    check('HV-LOAD-4', curAfterLoad.ok === true && JSON.stringify(curAfterLoad.data.rows) === JSON.stringify([[1, 5]]) &&
      curAfterLoad.revision === 1, JSON.stringify(curAfterLoad.data));

    // ---- save.replay ----
    const sr = host.invoke('save.replay', { workspaceId: wsId, savePath: saveP });
    envOk(sr, 'HV-REPLAY-1');
    check('HV-REPLAY-2', sr.ok === true && sr.data.steps === 1 && sr.data.revision === 1 &&
      Array.isArray(sr.data.tables) && sr.data.tables.includes('Score') && sr.data.tables.includes('Stash') &&
      sr.data.rng && typeof sr.data.rng.seed === 'number' && typeof sr.data.rng.state === 'number',
      JSON.stringify(sr.data));

    // ---- 未知/已关闭工作区 ----
    const gw = host.invoke('query.run', { workspaceId: 'ws_nope', query: 'SELECT 1 AS one' });
    envErr(gw, 'HV-WS-1', 'E_HOST_UNKNOWN_WORKSPACE');
    const cl = host.invoke('workspace.close', { workspaceId: wsId });
    envOk(cl, 'HV-CLOSE-1');
    check('HV-CLOSE-2', cl.ok === true && cl.workspaceId === wsId && cl.revision === 1, JSON.stringify(cl));
    closed.push(wsId);
    const afterClose = host.invoke('objects.list', { workspaceId: wsId });
    envErr(afterClose, 'HV-WS-2', 'E_HOST_UNKNOWN_WORKSPACE');
    const lst2 = host.invoke('workspace.list', {});
    check('HV-LIST-4', lst2.ok === true && lst2.data.workspaces.length === 0, JSON.stringify(lst2.data));

    // ---- 只读 Host：写方法拒绝，只读方法可用 ----
    const ro = createHost({ rootDir: ROOT, allowWrite: false });
    const roOpen = ro.invoke('workspace.open', { systemPaths: [mainP], contentPaths: [contentP] });
    check('HV-RO-1', roOpen.ok === true, `${roOpen.code} ${roOpen.message}`);
    if (roOpen.ok) {
      const roId = roOpen.data.workspaceId;
      const roExe = ro.invoke('command.execute', {
        workspaceId: roId, command: 'ScoreUp', args: { who: 1, k: 1 }, expectedRevision: 0, requestId: 'ro-1',
      });
      envErr(roExe, 'HV-RO-2', 'E_PERMISSION_DENIED');
      const roSave = ro.invoke('save.save', { workspaceId: roId, expectedRevision: 0, requestId: 'ro-2', savePath: `${TMP_REL}/ro.json` });
      envErr(roSave, 'HV-RO-3', 'E_PERMISSION_DENIED');
      const roLoad = ro.invoke('save.load', { workspaceId: roId, expectedRevision: 0, requestId: 'ro-3', savePath: saveP });
      envErr(roLoad, 'HV-RO-4', 'E_PERMISSION_DENIED');
      const roQ = ro.invoke('query.run', { workspaceId: roId, query: 'SELECT i.id AS id FROM Item AS i ORDER BY id ASC' });
      check('HV-RO-5', roQ.ok === true && roQ.data.rowCount === 2, `${roQ.code} ${roQ.message}`);
      const roImp = ro.invoke('analyze.impact', { workspaceId: roId, target: 'Score' });
      check('HV-RO-6', roImp.ok === true && roImp.data.affectedCommands.length === 2, `${roImp.code} ${roImp.message}`);
      const roList = ro.invoke('workspace.list', {});
      check('HV-RO-7', roList.ok === true && roList.data.workspaces.length === 1, JSON.stringify(roList.data));
      ro.invoke('workspace.close', { workspaceId: roId });
    }
  } finally {
    for (const id of closed) host.invoke('workspace.close', { workspaceId: id });
    try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
  return results;
}

if (require.main === module) {
  const results = runHostV1();
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'ok' : 'FAIL'} - ${r.id}${r.detail ? ' :: ' + r.detail : ''}`);
  }
  console.log(`HOST-V1 total=${results.length} passed=${results.length - failed} failed=${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

module.exports = { runHostV1 };
