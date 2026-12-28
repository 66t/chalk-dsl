#!/usr/bin/env node
'use strict';

// CHALK R4 测试套件：
//   R4-1 存档硬化（schemaVersion/篡改/固定装载顺序/旧档兼容）
//   R4-2 迁移链（schemaVersion 迁移/ops/每跳校验和/失败不改原档/dryRun/错误族）
//   R4-3 重放硬化（diff-facts/diffReport/verified）
//   R4-4 revision 并发（stale/幂等/busy/失败无副作用/approvalId）
//   R4-6 Host 只追加方法（workspace.source / save.list / save.inspect / save.verify / save.migrate / analyze.prove）
//   R4-6 analyze.impact 只追加扩展（upstream / affectedConstraints / queries）
// 用法：node tests/r4/run.js

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost, METHODS, API_VERSION } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { checksumOf } = require(path.join(ROOT, 'src', 'core', 'canonical.js'));

const TMP_REL = tmpRel(`r4-${process.pid}`);
const TMP_ABS = path.join(ROOT, TMP_REL);
const P = (rel) => `${TMP_REL}/${rel}`;

const results = [];
function check(id, cond, detail) {
  results.push({ id, ok: Boolean(cond), detail: cond ? '' : (detail === undefined ? 'assertion failed' : String(detail)) });
}
function J(v) {
  try { return JSON.stringify(v); } catch (_) { return String(v); }
}
const same = (a, b) => J(a) === J(b);
const isOk = (env) => Boolean(env && env.ok === true);
const codeOf = (env) => (env && env.code) || null;

function write(rel, text) {
  const abs = path.join(TMP_ABS, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, 'utf8');
  return P(rel);
}
function writeJson(rel, obj) {
  return write(rel, JSON.stringify(obj, null, 2) + '\n');
}
function seal(doc) {
  const body = {};
  for (const k of Object.keys(doc)) if (k !== 'checksum') body[k] = doc[k];
  return Object.assign({}, body, { checksum: checksumOf(body) });
}
const readText = (rel) => fs.readFileSync(path.join(TMP_ABS, rel), 'utf8');

function section(name, fn) {
  try {
    fn();
  } catch (e) {
    check(`${name}-EXCEPTION`, false, e && e.stack ? e.stack.split('\n').slice(0, 5).join(' | ') : String(e));
  }
}

// ---------- 模型/内容夹具 ----------
const MAIN_SRC = `MODULE app
TABLE Item { KEY(id) id Int, name String, price Int };
TABLE Edge { KEY(a, b) a Int, b Int };
SAVE TABLE Score { KEY(id) id Int, n Int };
SAVE TABLE Stash { KEY(id) id Int, v Int };
RULE High(id, n) { Score(id, n), n >= 10 }
RULE HighOnly(id, n) { High(id, n) }
RULE NoHigh(id) { Score(id, n), NOT High(id, n) }
RULE Path(a, b) { Edge(a, b) }
RULE Path(a, c) { Path(a, b), Edge(b, c) }
VIEW HighView AS SELECT h.id AS id, h.n AS n FROM HighOnly AS h;
OPERATION AddScore(who: Int, k: Int) { EFFECTS { add Score(who, k); } };
OPERATION AddStash(who: Int, v: Int) { EFFECTS { add Stash(who, v); } };
OPERATION ReqScore(who: Int) { REQUIRES { Score(who, _) } EFFECTS { add Score(who, 1); } };
COMMAND ScoreUp(who: Int, k: Int) -> AddScore(who, k);
COMMAND StashUp(who: Int, v: Int) -> AddStash(who, v);
COMMAND ReqUp(who: Int) -> ReqScore(who);
CONSTRAINT StashPos { Stash(id, v), v < 0 }
`;
const MAIN_CONTENT = `CONTENT PACK "r4main" VERSION 1;
Item: (1, "Sword", 20), (2, "Potion", 5);
Edge: (1, 2), (2, 3), (3, 4);
`;

const MOD_APP = `MODULE app
IMPORT "lib.chalk"
TABLE Item { KEY(id) id Int, name String };
APPLY Metrics(Stash, StashView);
`;
const MOD_LIB = `MODULE lib
EXPORT Metrics
TEMPLATE Metrics($t, $v)
BEGIN
  SAVE TABLE $t { KEY(id) id Int, v Int };
  VIEW $v AS SELECT s.id AS id FROM $t AS s;
END
`;

const MIG_SYSTEM = `MODULE mig
SAVE TABLE ScoreV2 { KEY(id) id Int, points String, rank Int };
`;

// 递归证明夹具：纯循环分支在前、基础规则在后；互递归；以及混合（事实 + 循环）分支
const PROVE_CYCLE_SRC = `MODULE pc
TABLE Base { KEY(id) id Int };
RULE Reach(id) { Reach(id) }
RULE Reach(id) { Base(id) }
RULE A(id) { B(id) }
RULE B(id) { A(id) }
RULE A(id) { Base(id) }
RULE Self(id) { Base(id), Self(id) }
RULE Self(id) { Base(id) }
`;
const PROVE_CYCLE_CONTENT = `CONTENT PACK "pc" VERSION 1;
Base: (1);
`;

// 赋值型规则夹具（F-2）：头部变量由体赋值算出（`atk = base + amt`），以及在其上再赋值的链式规则
const PROVE_ASSIGN_SRC = `MODULE pa
TABLE Hero { KEY(id) id Int, base_atk Int };
SAVE TABLE BuffState { KEY(hero_id) hero_id Int, active Bool, amount Int };
RULE EffectiveAtk(hero, atk) {
  Hero(hero, base),
  BuffState(hero, active, amt),
  active = true,
  atk = base + amt
}
RULE EffectiveAtk(hero, atk) {
  Hero(hero, base),
  BuffState(hero, active, amt),
  active = false,
  atk = base
}
RULE Higher(hero, atk) {
  EffectiveAtk(hero, base),
  atk = base + 1
}
OPERATION AttachBuff(hero: Int) {
  REQUIRES { BuffState(hero, _, _) }
  EFFECTS { set BuffState(hero) { active = true } }
}
COMMAND attachBuff(hero: Int) -> AttachBuff(hero);
`;
const PROVE_ASSIGN_CONTENT = `CONTENT PACK "pa" VERSION 1;
Hero: (1, 100), (2, 200);
BuffState: (1, false, 50), (2, false, 80);
`;

// ---------- 存档夹具（v1：表 Score(id, pts)） ----------
function v1Body(extra) {
  return Object.assign({
    format: 'chalk-save',
    formatVersion: 1,
    schemaVersion: 1,
    languageVersion: '0.9-r1',
    systemVersion: '1.0',
    contentPack: { name: null, version: null },
    tables: { Score: [[1, 10], [2, 2]] },
    rng: { seed: 0, state: 0 },
    revision: 0,
    actionLog: [],
  }, extra || {});
}

const MIG_OK_SPEC = {
  format: 'chalk-migrations',
  version: 1,
  schemas: {
    1: { Score: ['id', 'pts'] },
    2: { ScoreV2: ['id', 'points', 'rank'] },
  },
  migrations: [
    {
      from: 1, to: 2, description: 'rename + map points + add rank',
      ops: [
        { op: 'renameTable', from: 'Score', to: 'ScoreV2' },
        { op: 'renameColumn', table: 'ScoreV2', from: 'pts', to: 'points' },
        { op: 'mapValues', table: 'ScoreV2', column: 'points', map: { 10: 'ten' }, default: 'other' },
        { op: 'addColumn', table: 'ScoreV2', column: 'rank', type: 'Int', default: 7 },
      ],
    },
  ],
};

function migSpecWithOps(ops, opts) {
  const spec = {
    format: 'chalk-migrations',
    version: 1,
    migrations: [{ from: 1, to: 2, description: 'bad', ops }],
  };
  if (opts && opts.schemas) spec.schemas = opts.schemas;
  return spec;
}

function main() {
  removeTmpDir(TMP_ABS, { quiet: true });
  fs.mkdirSync(TMP_ABS, { recursive: true });
  try {
    const mainRel = write('main.chalk', MAIN_SRC);
    const contentRel = write('main.chalkc', MAIN_CONTENT);
    write('mod/app.chalk', MOD_APP);
    write('mod/lib.chalk', MOD_LIB);
    write('mig/system.chalk', MIG_SYSTEM);
    const pcRel = write('prove/cycle.chalk', PROVE_CYCLE_SRC);
    const pcContentRel = write('prove/cycle.chalkc', PROVE_CYCLE_CONTENT);
    const paRel = write('prove/assign.chalk', PROVE_ASSIGN_SRC);
    const paContentRel = write('prove/assign.chalkc', PROVE_ASSIGN_CONTENT);

    // =====================================================================
    // A. 基础：方法表 / workspace.open / workspace.source
    // =====================================================================
    const host = createHost({
      rootDir: ROOT,
      saveDir: P('saves'),
      migrationsPath: P('migrations.json'),
    });
    let wsId = null;
    let instance0 = null;

    section('OPEN', () => {
      check('R4-API-1', API_VERSION === '1.0', API_VERSION);
      check('R4-API-2', METHODS.length === 21 &&
        METHODS.slice(15).join(',') === 'workspace.source,save.list,save.inspect,save.verify,save.migrate,analyze.prove',
        J(METHODS));
      const op = host.invoke('workspace.open', { systemPaths: [mainRel], contentPaths: [contentRel] });
      check('R4-OPEN-1', isOk(op) && op.data.revision === 0 && op.data.schemaVersion === 1 &&
        op.data.evalLimit === 200000, J(op));
      check('R4-OPEN-2', isOk(op) && op.data.contentPack && op.data.contentPack.name === 'r4main' &&
        op.data.saveSummary === null, J(op && op.data));
      wsId = op.data.workspaceId;
      instance0 = op.data.instanceId;
    });

    section('SOURCE', () => {
      const s0 = host.invoke('workspace.source', { workspaceId: wsId });
      check('R4-SRC-1', isOk(s0) && s0.data.module === 'app' && s0.data.entry === true &&
        s0.data.file === mainRel && s0.data.source.indexOf('MODULE app') === 0, J(s0 && s0.data && { m: s0.data.module, f: s0.data.file }));
      const s1 = host.invoke('workspace.source', { workspaceId: wsId, module: 'app' });
      check('R4-SRC-2', isOk(s1) && s1.data.source === s0.data.source, J(s1 && s1.code));
      const sBad = host.invoke('workspace.source', { workspaceId: wsId, module: 'nope' });
      check('R4-SRC-3', !isOk(sBad) && codeOf(sBad) === 'E_ARG_TYPE' && sBad.phase === 'query', J(sBad && sBad.code));
      const sType = host.invoke('workspace.source', { workspaceId: wsId, module: 123 });
      check('R4-SRC-4', !isOk(sType) && codeOf(sType) === 'E_ARG_TYPE', J(sType && sType.code));
      const sWs = host.invoke('workspace.source', { workspaceId: 'ws_nope' });
      check('R4-SRC-5', !isOk(sWs) && codeOf(sWs) === 'E_HOST_UNKNOWN_WORKSPACE', J(sWs && sWs.code));
    });

    // =====================================================================
    // B. 多模块 workspace.source
    // =====================================================================
    section('SOURCE-MOD', () => {
      const h2 = createHost({ rootDir: ROOT });
      const op = h2.invoke('workspace.open', { systemPaths: [P('mod/app.chalk')] });
      check('R4-SRCM-1', isOk(op), J(op && op.code));
      const wid = op.data.workspaceId;
      const ent = h2.invoke('workspace.source', { workspaceId: wid });
      check('R4-SRCM-2', isOk(ent) && ent.data.module === 'app' && ent.data.entry === true &&
        ent.data.file === P('mod/app.chalk'), J(ent && ent.data && ent.data.file));
      const lib = h2.invoke('workspace.source', { workspaceId: wid, module: 'lib' });
      check('R4-SRCM-3', isOk(lib) && lib.data.module === 'lib' && lib.data.entry === false &&
        lib.data.source.indexOf('MODULE lib') === 0, J(lib && lib.data && lib.data.module));
      const bad = h2.invoke('workspace.source', { workspaceId: wid, module: 'ghost' });
      check('R4-SRCM-4', !isOk(bad) && codeOf(bad) === 'E_ARG_TYPE', J(bad && bad.code));
    });

    // =====================================================================
    // C. analyze.impact 只追加扩展
    // =====================================================================
    section('IMPACT', () => {
      const imp = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score' });
      check('R4-IMP-1', isOk(imp), J(imp && imp.code));
      const d = imp.data || {};
      const r3Fields = ['target', 'directlyAffected', 'transitivelyAffected', 'affectedRules',
        'affectedViews', 'affectedOperations', 'affectedCommands'];
      check('R4-IMP-2', r3Fields.every(k => Object.prototype.hasOwnProperty.call(d, k)) &&
        Object.prototype.hasOwnProperty.call(d, 'upstream') &&
        Object.prototype.hasOwnProperty.call(d, 'affectedConstraints') &&
        Object.prototype.hasOwnProperty.call(d, 'queries'), J(Object.keys(d)));
      check('R4-IMP-3', same(d.upstream, []) && same(d.affectedConstraints, []) && same(d.queries, []),
        J({ u: d.upstream, c: d.affectedConstraints, q: d.queries }));
      check('R4-IMP-4', Array.isArray(d.affectedRules) && d.affectedRules.indexOf('High') >= 0 &&
        d.affectedRules.indexOf('HighOnly') >= 0 && d.affectedRules.indexOf('NoHigh') >= 0 &&
        Array.isArray(d.affectedViews) && d.affectedViews.indexOf('HighView') >= 0 &&
        d.affectedCommands.indexOf('ScoreUp') >= 0 && d.affectedCommands.indexOf('ReqUp') >= 0,
        J({ r: d.affectedRules, v: d.affectedViews, c: d.affectedCommands }));

      const impHigh = host.invoke('analyze.impact', { workspaceId: wsId, target: 'High' });
      check('R4-IMP-5', isOk(impHigh) && same(impHigh.data.upstream, [{ kind: 'save-table', name: 'Score' }]),
        J(impHigh && impHigh.data && impHigh.data.upstream));
      const impHighOnly = host.invoke('analyze.impact', { workspaceId: wsId, target: 'HighOnly' });
      check('R4-IMP-6', isOk(impHighOnly) &&
        same(impHighOnly.data.upstream, [{ kind: 'rule', name: 'High' }, { kind: 'save-table', name: 'Score' }]),
        J(impHighOnly && impHighOnly.data && impHighOnly.data.upstream));
      const impCmd = host.invoke('analyze.impact', { workspaceId: wsId, target: 'ScoreUp' });
      check('R4-IMP-7', isOk(impCmd) &&
        same(impCmd.data.upstream, [{ kind: 'operation', name: 'AddScore' }, { kind: 'save-table', name: 'Score' }]),
        J(impCmd && impCmd.data && impCmd.data.upstream));

      const impStash = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Stash' });
      check('R4-IMP-8', isOk(impStash) && same(impStash.data.affectedConstraints, ['StashPos']),
        J(impStash && impStash.data && impStash.data.affectedConstraints));

      // kind:name 提示形式不改变结果（除 target）
      const impHint = host.invoke('analyze.impact', { workspaceId: wsId, target: 'save-table:Score' });
      check('R4-IMP-9', isOk(impHint) && impHint.data.target === 'save-table:Score' &&
        same(impHint.data.directlyAffected, d.directlyAffected) &&
        same(impHint.data.upstream, d.upstream) &&
        same(impHint.data.affectedConstraints, d.affectedConstraints), J(impHint && impHint.data && impHint.data.upstream));

      const queries = [
        'SELECT s.id AS id FROM Score AS s',
        'SELECT h.id AS id FROM High AS h',
        'SELECT x.n AS n FROM (SELECT Missing.id AS id FROM Missing AS x) AS y',
        'SELECT i.id AS id FROM Item AS i',
      ];
      const impQ = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score', queries });
      check('R4-IMP-10', isOk(impQ) && Array.isArray(impQ.data.queries) && impQ.data.queries.length === 4,
        J(impQ && impQ.data && impQ.data.queries));
      const qs = (impQ && impQ.data && impQ.data.queries) || [];
      check('R4-IMP-11', qs[0] && qs[0].index === 0 && qs[0].ok === true && same(qs[0].refs, ['Score']) && qs[0].affected === true, J(qs[0]));
      check('R4-IMP-12', qs[1] && qs[1].ok === true && same(qs[1].refs, ['High']) && qs[1].affected === true, J(qs[1]));
      check('R4-IMP-13', qs[2] && qs[2].index === 2 && qs[2].ok === false && qs[2].affected === false &&
        qs[2].error && typeof qs[2].error.code === 'string' && qs[2].error.code.indexOf('E_SEM') === 0, J(qs[2]));
      check('R4-IMP-14', qs[3] && qs[3].ok === true && same(qs[3].refs, ['Item']) && qs[3].affected === false, J(qs[3]));

      const impQType = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score', queries: 'x' });
      check('R4-IMP-15', !isOk(impQType) && codeOf(impQType) === 'E_ARG_TYPE', J(impQType && impQType.code));
      const many = [];
      for (let i = 0; i < 21; i++) many.push('SELECT s.id AS id FROM Score AS s');
      const impQMany = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score', queries: many });
      check('R4-IMP-16', !isOk(impQMany) && codeOf(impQMany) === 'E_ARG_TYPE', J(impQMany && impQMany.code));
      const impQEl = host.invoke('analyze.impact', { workspaceId: wsId, target: 'Score', queries: [1] });
      check('R4-IMP-17', !isOk(impQEl) && codeOf(impQEl) === 'E_ARG_TYPE', J(impQEl && impQEl.code));
      const impBad = host.invoke('analyze.impact', { workspaceId: wsId, target: 'NoSuchThing' });
      check('R4-IMP-18', !isOk(impBad) && codeOf(impBad) === 'E_SEM_UNDEFINED', J(impBad && impBad.code));
    });

    // =====================================================================
    // D. analyze.prove（命令执行前：Score 为空）
    // =====================================================================
    section('PROVE-PRE', () => {
      const pc = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Score', tuple: [1, 5] });
      check('R4-PRVE-2', isOk(pc) && pc.data.proven === false && pc.data.proof === null &&
        pc.data.nodes === 0 && pc.data.truncated === false && pc.data.nextCursor === null, J(pc && pc.data));
    });

    // =====================================================================
    // E. command.execute：并发/revision/幂等/approvalId/不变量失败无副作用
    // =====================================================================
    section('EXEC', () => {
      const noReq = host.invoke('command.execute', { workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0 });
      check('R4-EXE-1', !isOk(noReq) && codeOf(noReq) === 'E_ARG_MISSING' && noReq.phase === 'command', J(noReq && noReq.code));
      const noRev = host.invoke('command.execute', { workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, requestId: 'x-1' });
      check('R4-EXE-2', !isOk(noRev) && codeOf(noRev) === 'E_ARG_MISSING', J(noRev && noRev.code));
      const badRev = host.invoke('command.execute', { workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, requestId: 'x-2', expectedRevision: '0' });
      check('R4-EXE-3', !isOk(badRev) && codeOf(badRev) === 'E_ARG_TYPE', J(badRev && badRev.code));
      const badAppr = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, requestId: 'x-3', expectedRevision: 0, approvalId: 42,
      });
      check('R4-EXE-4', !isOk(badAppr) && codeOf(badAppr) === 'E_ARG_TYPE', J(badAppr && badAppr.code));
      const longAppr = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, requestId: 'x-4', expectedRevision: 0, approvalId: 'a'.repeat(129),
      });
      check('R4-EXE-5', !isOk(longAppr) && codeOf(longAppr) === 'E_ARG_TYPE', J(longAppr && longAppr.code));
      const r0 = host.invoke('table.read', { workspaceId: wsId, name: 'Score' });
      check('R4-EXE-6', isOk(r0) && r0.data.rows.length === 0 && r0.data.revision === 0, J(r0 && r0.data && r0.data.rows));

      const e1 = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'req-1', approvalId: 'appr-cmd-1',
      });
      check('R4-EXE-7', isOk(e1) && e1.revision === 1 && e1.data.approvalId === 'appr-cmd-1' &&
        e1.data.result && e1.data.result.status === 'committed' &&
        e1.data.result.revisionBefore === 0 && e1.data.result.revisionAfter === 1, J(e1 && e1.data));
      const e1r = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'req-1', approvalId: 'appr-cmd-1',
      });
      check('R4-EXE-8', isOk(e1r) && same(e1r, e1), J({ ok: e1r && e1r.ok, code: e1r && e1r.code }));
      const e1d = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 9, k: 9 }, expectedRevision: 0, requestId: 'req-1', approvalId: 'appr-cmd-1',
      });
      check('R4-EXE-9', !isOk(e1d) && codeOf(e1d) === 'E_HOST_DUPLICATE_REQUEST', J(e1d && e1d.code));
      const stale = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 2, k: 3 }, expectedRevision: 0, requestId: 'req-stale',
      });
      check('R4-EXE-10', !isOk(stale) && codeOf(stale) === 'E_STALE_REVISION' &&
        stale.data.expectedRevision === 0 && stale.data.currentRevision === 1, J(stale && stale.data));
      check('R4-EXE-11', stale.revision === 1, J(stale && stale.revision));

      const inv = host.invoke('command.execute', {
        workspaceId: wsId, command: 'StashUp', args: { who: 1, v: -5 }, expectedRevision: 1, requestId: 'req-inv',
      });
      check('R4-EXE-12', !isOk(inv) && codeOf(inv) === 'E_INVARIANT' && inv.revision === 1, J(inv && { code: inv.code, rev: inv.revision }));

      const e2 = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 2, k: 20 }, expectedRevision: 1, requestId: 'req-2',
      });
      const e3 = host.invoke('command.execute', {
        workspaceId: wsId, command: 'ScoreUp', args: { who: 3, k: 1 }, expectedRevision: 2, requestId: 'req-3',
      });
      check('R4-EXE-13', isOk(e2) && isOk(e3) && e3.revision === 3, J({ e2: e2 && e2.code, e3: e3 && e3.code, r: e3 && e3.revision }));

      const ws = host.workspaces.get(wsId);
      ws.busy = true;
      try {
        const busy = host.invoke('command.execute', {
          workspaceId: wsId, command: 'ScoreUp', args: { who: 4, k: 7 }, expectedRevision: 3, requestId: 'req-busy',
        });
        check('R4-EXE-14', !isOk(busy) && codeOf(busy) === 'E_HOST_CONCURRENT_WRITE' && busy.revision === 3, J(busy && busy.code));
      } finally {
        ws.busy = false;
      }
      const sr = host.invoke('table.read', { workspaceId: wsId, name: 'Score' });
      check('R4-EXE-15', isOk(sr) && sr.data.revision === 3 && sr.data.rows.length === 3, J(sr && sr.data && sr.data.rows));
    });

    // =====================================================================
    // F. analyze.prove（命令执行后：Score = [[1,5],[2,20],[3,1]]）
    // =====================================================================
    section('PROVE', () => {
      const before = host.invoke('table.read', { workspaceId: wsId, name: 'Score' });

      const item = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Item', tuple: [1, 'Sword', 20] });
      check('R4-PRV-1', isOk(item) && item.data.proven === true && item.data.proof &&
        item.data.proof.kind === 'fact' && item.data.proof.relation === 'Item' &&
        item.data.proof.source && item.data.proof.source.kind === 'table' &&
        same(item.data.proof.source.row, [1, 'Sword', 20]) &&
        item.data.nodes === 1 && item.data.truncated === false && item.data.nextCursor === null,
        J(item && item.data));

      const sc = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Score', tuple: [1, 5] });
      check('R4-PRV-2', isOk(sc) && sc.data.proven === true &&
        sc.data.proof.kind === 'fact' && sc.data.proof.source.kind === 'save-table' &&
        same(sc.data.proof.tuple, [1, 5]) && sc.data.nodes === 1, J(sc && sc.data));

      const hLow = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: [1, 5] });
      check('R4-PRV-3', isOk(hLow) && hLow.data.proven === false && hLow.data.proof === null && hLow.data.nodes === 0,
        J(hLow && hLow.data));

      const hOk = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: [2, 20] });
      const hp = hOk && hOk.data && hOk.data.proof;
      check('R4-PRV-4', isOk(hOk) && hOk.data.proven === true && hp && hp.kind === 'rule' &&
        hp.relation === 'High' && same(hp.tuple, [2, 20]) &&
        hp.rule && typeof hp.rule.id === 'string' && typeof hp.rule.stratum === 'number' &&
        same(hp.binding, { id: 2, n: 20 }) && Array.isArray(hp.children) && hp.children.length === 1 &&
        hp.children[0].kind === 'fact' && hp.children[0].relation === 'Score' &&
        same(hp.children[0].tuple, [2, 20]) && hOk.data.nodes === 2 && hOk.data.truncated === false,
        J(hOk && hOk.data));

      const hoOk = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'HighOnly', tuple: [2, 20] });
      const hop = hoOk && hoOk.data && hoOk.data.proof;
      check('R4-PRV-5', isOk(hoOk) && hoOk.data.proven === true && hop && hop.kind === 'rule' &&
        hop.relation === 'HighOnly' && hop.children.length === 1 && hop.children[0].kind === 'rule' &&
        hop.children[0].relation === 'High' && hop.children[0].children[0].kind === 'fact' &&
        hop.children[0].children[0].relation === 'Score' && hoOk.data.nodes === 3, J(hoOk && hoOk.data));

      const vw = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'HighView', tuple: [2, 20] });
      check('R4-PRV-6', isOk(vw) && vw.data.proven === true && vw.data.proof.kind === 'fact' &&
        vw.data.proof.relation === 'HighView' && vw.data.proof.source.kind === 'view',
        J(vw && vw.data));

      const nh = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'NoHigh', tuple: [1] });
      const nhp = nh && nh.data && nh.data.proof;
      check('R4-PRV-7', isOk(nh) && nh.data.proven === true && nhp && nhp.kind === 'rule' &&
        nhp.relation === 'NoHigh' && nhp.children.length === 1 &&
        nhp.children[0].kind === 'fact' && nhp.children[0].relation === 'Score' && nh.data.nodes === 2,
        J(nh && nh.data));
      const nh2 = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'NoHigh', tuple: [2] });
      check('R4-PRV-8', isOk(nh2) && nh2.data.proven === false && nh2.data.proof === null, J(nh2 && nh2.data));

      function collectNodes(node, out) {
        if (!node) return out;
        out.push(node);
        for (const c of node.children || []) collectNodes(c, out);
        return out;
      }
      const path3 = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Path', tuple: [1, 3] });
      check('R4-PRV-9', isOk(path3) && path3.data.proven === true && path3.data.nodes === 4 &&
        path3.data.proof.kind === 'rule' && path3.data.proof.relation === 'Path',
        J(path3 && path3.data && { n: path3.data.nodes, p: path3.data.proof && path3.data.proof.kind }));

      const path4 = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Path', tuple: [1, 4] });
      const p4nodes = collectNodes(path4 && path4.data && path4.data.proof, []);
      const hasEdge34 = p4nodes.some(n => n.kind === 'fact' && n.relation === 'Edge' && same(n.tuple, [3, 4]));
      const hasEdge12 = p4nodes.some(n => n.kind === 'fact' && n.relation === 'Edge' && same(n.tuple, [1, 2]));
      check('R4-PRV-10', isOk(path4) && path4.data.proven === true && path4.data.nodes === 6 &&
        hasEdge34 && hasEdge12 && path4.data.truncated === false && path4.data.nextCursor === null,
        J(path4 && path4.data && { n: path4.data.nodes, c: p4nodes.map(n => n.kind + ':' + n.relation) }));

      const r1 = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Path', tuple: [1, 4], limit: 2 });
      check('R4-PRV-11', isOk(r1) && r1.data.proven === true && r1.data.truncated === true &&
        typeof r1.data.nextCursor === 'string' && r1.data.nodes === 2 &&
        r1.truncated === true && r1.nextCursor === r1.data.nextCursor &&
        r1.data.proof && J(r1.data.proof).indexOf('"kind":"truncated"') >= 0,
        J(r1 && r1.data && { n: r1.data.nodes, t: r1.data.truncated, p: r1.data.proof }));
      let cur = r1 && r1.data && r1.data.nextCursor;
      let last = r1;
      let rounds = 0;
      while (last && isOk(last) && last.data.truncated && cur && rounds < 5) {
        last = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Path', tuple: [1, 4], limit: 2, cursor: cur });
        cur = last && last.data && last.data.nextCursor;
        rounds++;
      }
      check('R4-PRV-12', last && isOk(last) && last.data.truncated === false && last.data.nodes === 6 &&
        last.data.nextCursor === null && rounds >= 1 && rounds <= 4,
        J({ rounds, d: last && last.data && { n: last.data.nodes, t: last.data.truncated } }));

      const missRel = host.invoke('analyze.prove', { workspaceId: wsId, tuple: [1] });
      check('R4-PRV-13', !isOk(missRel) && codeOf(missRel) === 'E_ARG_MISSING', J(missRel && missRel.code));
      const notArr = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: 'x' });
      check('R4-PRV-14', !isOk(notArr) && codeOf(notArr) === 'E_ARG_TYPE', J(notArr && notArr.code));
      const undefRel = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Nope', tuple: [1] });
      check('R4-PRV-15', !isOk(undefRel) && codeOf(undefRel) === 'E_SEM_UNDEFINED', J(undefRel && undefRel.code));
      const arity = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: [1] });
      check('R4-PRV-16', !isOk(arity) && codeOf(arity) === 'E_ARG_TYPE', J(arity && arity.code));
      const typeBad = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: ['a', 20] });
      check('R4-PRV-17', !isOk(typeBad) && codeOf(typeBad) === 'E_ARG_TYPE', J(typeBad && typeBad.code));
      const lim0 = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: [2, 20], limit: 0 });
      check('R4-PRV-18', !isOk(lim0) && codeOf(lim0) === 'E_ARG_TYPE', J(lim0 && lim0.code));
      const limBig = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: [2, 20], limit: 2001 });
      check('R4-PRV-19', !isOk(limBig) && codeOf(limBig) === 'E_ARG_TYPE', J(limBig && limBig.code));
      const limStr = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'High', tuple: [2, 20], limit: '5' });
      check('R4-PRV-20', !isOk(limStr) && codeOf(limStr) === 'E_ARG_TYPE', J(limStr && limStr.code));
      const badCur = host.invoke('analyze.prove', { workspaceId: wsId, relation: 'Path', tuple: [1, 4], cursor: 'not-a-cursor' });
      check('R4-PRV-21', !isOk(badCur) && codeOf(badCur) === 'E_HOST_STALE_CURSOR', J(badCur && badCur.code));

      const after = host.invoke('table.read', { workspaceId: wsId, name: 'Score' });
      check('R4-PRV-22', isOk(after) && after.data.revision === before.data.revision &&
        same(after.data.rows, before.data.rows) && after.data.revision === 3, J(after && after.data && after.data.revision));

      // 仅循环支持且无基础推导的分支不算证明（规范 §6.3）：跳过该分支取后置基础规则
      const pcBefore = [readText('prove/cycle.chalk'), readText('prove/cycle.chalkc')];
      const hpc = createHost({ rootDir: ROOT });
      const opc = hpc.invoke('workspace.open', { systemPaths: [pcRel], contentPaths: [pcContentRel] });
      const wsPc = opc && opc.data && opc.data.workspaceId;
      const reach = hpc.invoke('analyze.prove', { workspaceId: wsPc, relation: 'Reach', tuple: [1] });
      const rp = reach && reach.data && reach.data.proof;
      check('R4-PRV-23', isOk(reach) && reach.data.proven === true && rp && rp.kind === 'rule' &&
        rp.relation === 'Reach' && Array.isArray(rp.children) && rp.children.length === 1 &&
        rp.children[0].kind === 'fact' && rp.children[0].relation === 'Base' && same(rp.children[0].tuple, [1]) &&
        reach.data.nodes === 2 && reach.data.truncated === false && reach.data.nextCursor === null &&
        J(rp).indexOf('"kind":"truncated"') < 0, J(reach && reach.data));

      const mut = hpc.invoke('analyze.prove', { workspaceId: wsPc, relation: 'A', tuple: [1] });
      const mp = mut && mut.data && mut.data.proof;
      check('R4-PRV-24', isOk(mut) && mut.data.proven === true && mp && mp.kind === 'rule' &&
        mp.relation === 'A' && mp.children.length === 1 && mp.children[0].kind === 'fact' &&
        mp.children[0].relation === 'Base' && same(mp.children[0].tuple, [1]) &&
        mut.data.nodes === 2 && mut.data.truncated === false && mut.data.nextCursor === null,
        J(mut && mut.data));

      const self = hpc.invoke('analyze.prove', { workspaceId: wsPc, relation: 'Self', tuple: [1] });
      const sp = self && self.data && self.data.proof;
      check('R4-PRV-25', isOk(self) && self.data.proven === true && sp && sp.kind === 'rule' &&
        sp.relation === 'Self' && sp.children.length === 2 &&
        sp.children[0].kind === 'fact' && sp.children[0].relation === 'Base' &&
        sp.children[1].kind === 'cycle' && sp.children[1].relation === 'Self' && same(sp.children[1].tuple, [1]) &&
        Object.keys(sp.children[1]).sort().join(',') === 'kind,relation,tuple' &&
        self.data.nodes === 3 && self.data.truncated === false && self.data.nextCursor === null,
        J(self && self.data));

      const rt1 = hpc.invoke('analyze.prove', { workspaceId: wsPc, relation: 'Reach', tuple: [1], limit: 1 });
      let rtCur = rt1 && rt1.data && rt1.data.nextCursor;
      let rtLast = rt1;
      let rtRounds = 0;
      while (rtLast && isOk(rtLast) && rtLast.data.truncated && rtCur && rtRounds < 5) {
        rtLast = hpc.invoke('analyze.prove', { workspaceId: wsPc, relation: 'Reach', tuple: [1], limit: 1, cursor: rtCur });
        const nextCur = rtLast && rtLast.data && rtLast.data.nextCursor;
        rtCur = nextCur === rtCur ? null : nextCur;
        rtRounds++;
      }
      const rtProof = rtLast && rtLast.data && rtLast.data.proof;
      check('R4-PRV-26', isOk(rt1) && rt1.data.truncated === true &&
        typeof rt1.data.nextCursor === 'string' && rtRounds >= 1 && rtRounds <= 4 &&
        isOk(rtLast) && rtLast.data.truncated === false && rtLast.data.nextCursor === null &&
        rtProof && rtProof.kind === 'rule' && rtProof.children[0].kind === 'fact' &&
        rtProof.children[0].relation === 'Base' && rtLast.data.nodes === 2 &&
        same([readText('prove/cycle.chalk'), readText('prove/cycle.chalkc')], pcBefore),
        J({ rounds: rtRounds, first: rt1 && rt1.data && { n: rt1.data.nodes, t: rt1.data.truncated },
          last: rtLast && rtLast.data && { n: rtLast.data.nodes, t: rtLast.data.truncated } }));
    });

    // =====================================================================
    // F2. analyze.prove 赋值型规则真值（F-2 修复：头统一延后体赋值变量）
    // =====================================================================
    section('PROVE-ASSIGN', () => {
      const hpa = createHost({ rootDir: ROOT });
      const opa = hpa.invoke('workspace.open', { systemPaths: [paRel], contentPaths: [paContentRel] });
      const wsPa = opa && opa.data && opa.data.workspaceId;
      check('R4-PRV-27', isOk(opa) && typeof wsPa === 'string', J(opa && (opa.code || opa.ok)));

      // 赋值型真值：Body 赋值得到的头部变量参与证明，绑定回填
      const t100 = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'EffectiveAtk', tuple: [1, 100] });
      const p100 = t100 && t100.data && t100.data.proof;
      check('R4-PRV-28', isOk(t100) && t100.data.proven === true && p100 && p100.kind === 'rule' &&
        p100.relation === 'EffectiveAtk' && same(p100.tuple, [1, 100]) &&
        p100.binding && p100.binding.hero === 1 && p100.binding.atk === 100 &&
        Array.isArray(p100.children) && p100.children.length === 2 &&
        p100.children[0].kind === 'fact' && p100.children[0].relation === 'Hero' &&
        p100.children[1].kind === 'fact' && p100.children[1].relation === 'BuffState' &&
        t100.data.nodes === 3 && t100.data.truncated === false && t100.data.nextCursor === null,
        J(t100 && t100.data));

      // 反证：请求值不等于体算出的值 → proven:false（不报错）
      const t150 = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'EffectiveAtk', tuple: [1, 150] });
      check('R4-PRV-29', isOk(t150) && t150.data.proven === false && t150.data.proof === null &&
        t150.data.nodes === 0 && t150.data.truncated === false, J(t150 && t150.data));

      // 链式赋值：Higher 依赖赋值型规则 EffectiveAtk 再赋值
      const hi = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'Higher', tuple: [1, 101] });
      const phi = hi && hi.data && hi.data.proof;
      check('R4-PRV-30', isOk(hi) && hi.data.proven === true && phi && phi.kind === 'rule' &&
        phi.relation === 'Higher' && same(phi.tuple, [1, 101]) && phi.binding && phi.binding.atk === 101 &&
        Array.isArray(phi.children) && phi.children.length === 1 && phi.children[0].kind === 'rule' &&
        phi.children[0].relation === 'EffectiveAtk' && hi.data.nodes === 4 && hi.data.truncated === false,
        J(hi && hi.data));
      const hiMiss = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'Higher', tuple: [1, 151] });
      check('R4-PRV-31', isOk(hiMiss) && hiMiss.data.proven === false && hiMiss.data.proof === null &&
        hiMiss.data.nodes === 0, J(hiMiss && hiMiss.data));

      // 截断游标：limit=1 截断 → 续页带 cursor 直到完成，最终证明完整
      const tr1 = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'EffectiveAtk', tuple: [1, 100], limit: 1 });
      let trCur = tr1 && tr1.data && tr1.data.nextCursor;
      let trLast = tr1;
      let trRounds = 0;
      while (trLast && isOk(trLast) && trLast.data.truncated && trCur && trRounds < 6) {
        trLast = hpa.invoke('analyze.prove', {
          workspaceId: wsPa, relation: 'EffectiveAtk', tuple: [1, 100], limit: 1, cursor: trCur,
        });
        const nextCur = trLast && trLast.data && trLast.data.nextCursor;
        trCur = nextCur === trCur ? null : nextCur;
        trRounds++;
      }
      const trProof = trLast && trLast.data && trLast.data.proof;
      check('R4-PRV-32', isOk(tr1) && tr1.data.proven === true && tr1.data.truncated === true &&
        typeof tr1.data.nextCursor === 'string' && trRounds >= 1 && trRounds <= 5 &&
        isOk(trLast) && trLast.data.truncated === false && trLast.data.nextCursor === null &&
        trProof && trProof.kind === 'rule' && trProof.binding && trProof.binding.atk === 100 &&
        trLast.data.nodes === 3,
        J({ rounds: trRounds, first: tr1 && tr1.data && { n: tr1.data.nodes, t: tr1.data.truncated },
          last: trLast && trLast.data && { n: trLast.data.nodes, t: trLast.data.truncated } }));

      // 提交后重证：attachBuff 后 EffectiveAtk(1,150) 成立、旧值 100 反证
      const att = hpa.invoke('command.execute', {
        workspaceId: wsPa, command: 'attachBuff', args: { hero: 1 }, expectedRevision: 0, requestId: 'pa-1',
      });
      const t150b = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'EffectiveAtk', tuple: [1, 150] });
      const t100b = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'EffectiveAtk', tuple: [1, 100] });
      const hiB = hpa.invoke('analyze.prove', { workspaceId: wsPa, relation: 'Higher', tuple: [1, 151] });
      check('R4-PRV-33', isOk(att) && att.revision === 1 &&
        isOk(t150b) && t150b.data.proven === true && t150b.data.proof &&
        t150b.data.proof.rule.id === 'R0' && t150b.data.proof.binding.atk === 150 &&
        isOk(t100b) && t100b.data.proven === false && t100b.data.proof === null &&
        isOk(hiB) && hiB.data.proven === true && hiB.data.proof && hiB.data.proof.binding.atk === 151,
        J({ att: att && att.code, a: t150b && t150b.data && t150b.data.proven,
          b: t100b && t100b.data && t100b.data.proven, c: hiB && hiB.data && hiB.data.proven }));

      // prove 只读：不改 revision 与表数据
      const afterRev = hpa.invoke('query.run', { workspaceId: wsPa, query: 'SELECT hero_id, active FROM BuffState ORDER BY hero_id ASC' });
      check('R4-PRV-34', isOk(afterRev) && same(afterRev.data.rows, [[1, true], [2, false]]) &&
        afterRev.revision === 1, J(afterRev && afterRev.data));
    });

    // =====================================================================
    // G. save.save / 幂等 / 并发 / 错误
    // =====================================================================
    const BASE_REL = 'saves/base.save.json';
    let baseText = null;
    section('SAVE', () => {
      const noReq = host.invoke('save.save', { workspaceId: wsId, expectedRevision: 3, savePath: P(BASE_REL) });
      check('R4-SAVE-1', !isOk(noReq) && codeOf(noReq) === 'E_ARG_MISSING', J(noReq && noReq.code));
      const noRev = host.invoke('save.save', { workspaceId: wsId, requestId: 's0', savePath: P(BASE_REL) });
      check('R4-SAVE-2', !isOk(noRev) && codeOf(noRev) === 'E_ARG_MISSING', J(noRev && noRev.code));
      const badRev = host.invoke('save.save', { workspaceId: wsId, requestId: 's1', expectedRevision: '3', savePath: P(BASE_REL) });
      check('R4-SAVE-3', !isOk(badRev) && codeOf(badRev) === 'E_ARG_TYPE', J(badRev && badRev.code));
      const stale = host.invoke('save.save', { workspaceId: wsId, requestId: 's2', expectedRevision: 2, savePath: P(BASE_REL) });
      check('R4-SAVE-4', !isOk(stale) && codeOf(stale) === 'E_STALE_REVISION' &&
        stale.data.expectedRevision === 2 && stale.data.currentRevision === 3, J(stale && stale.data));

      const ws = host.workspaces.get(wsId);
      ws.busy = true;
      try {
        const busy = host.invoke('save.save', { workspaceId: wsId, requestId: 's-busy', expectedRevision: 3, savePath: P('saves/busy.save.json') });
        check('R4-SAVE-5', !isOk(busy) && codeOf(busy) === 'E_HOST_CONCURRENT_WRITE' &&
          !fs.existsSync(path.join(TMP_ABS, 'saves', 'busy.save.json')), J(busy && busy.code));
      } finally {
        ws.busy = false;
      }

      const ss = host.invoke('save.save', {
        workspaceId: wsId, expectedRevision: 3, requestId: 'save-base',
        savePath: P(BASE_REL), approvalId: 'appr-save-1',
      });
      check('R4-SAVE-6', isOk(ss) && ss.data.saveId === P(BASE_REL) && ss.data.revision === 3 &&
        ss.data.formatVersion === 1 && typeof ss.data.checksum === 'string' &&
        ss.data.approvalId === 'appr-save-1', J(ss && ss.data));

      const ssr = host.invoke('save.save', {
        workspaceId: wsId, expectedRevision: 3, requestId: 'save-base',
        savePath: P(BASE_REL), approvalId: 'appr-save-1',
      });
      check('R4-SAVE-7', isOk(ssr) && same(ssr, ss), J(ssr && ssr.code));
      const ssd = host.invoke('save.save', {
        workspaceId: wsId, expectedRevision: 3, requestId: 'save-base',
        savePath: P('saves/other.save.json'), approvalId: 'appr-save-1',
      });
      check('R4-SAVE-8', !isOk(ssd) && codeOf(ssd) === 'E_HOST_DUPLICATE_REQUEST' &&
        !fs.existsSync(path.join(TMP_ABS, 'saves', 'other.save.json')), J(ssd && ssd.code));

      baseText = readText(BASE_REL);
      const doc = JSON.parse(baseText);
      const body = {};
      for (const k of Object.keys(doc)) if (k !== 'checksum') body[k] = doc[k];
      check('R4-SAVE-9', doc.format === 'chalk-save' && doc.formatVersion === 1 && doc.schemaVersion === 1 &&
        doc.languageVersion === '0.9-r1' && doc.systemVersion === '1.0' &&
        doc.contentPack && doc.contentPack.name === 'r4main' && doc.contentPack.version === 1 &&
        doc.revision === 3 && doc.actionLog.length === 3 &&
        Object.keys(doc.tables).sort().join(',') === 'Score,Stash' &&
        doc.tables.Score.length === 3 && doc.tables.Stash.length === 0 &&
        checksumOf(body) === doc.checksum, J({ keys: Object.keys(doc), tables: doc.tables, rev: doc.revision }));
      check('R4-SAVE-10', doc.actionLog[0].requestId === 'req-1' && doc.actionLog[0].revisionBefore === 0 &&
        doc.actionLog[0].revisionAfter === 1 && doc.actionLog[2].revisionAfter === 3, J(doc.actionLog[0]));

      const ss2 = host.invoke('save.save', {
        workspaceId: wsId, expectedRevision: 3, requestId: 'save-snap2', savePath: P('saves/snap2.save.json'),
      });
      check('R4-SAVE-11', isOk(ss2) && fs.existsSync(path.join(TMP_ABS, 'saves', 'snap2.save.json')), J(ss2 && ss2.code));
    });

    // =====================================================================
    // H. 篡改用例（R4-1 存档契约硬化）
    // =====================================================================
    const tamperRel = {};
    function tamper(name, fn, opts) {
      let doc = JSON.parse(baseText);
      fn(doc);
      if (!opts || opts.resign !== false) doc = seal(doc);
      const rel = `saves/tamper/${name}`;
      writeJson(rel, doc);
      tamperRel[name] = P(rel);
      return P(rel);
    }
    section('TAMPER', () => {
      const cases = [];
      const td = (id, rel, expectCode, expectData) => cases.push({ id, rel, expectCode, expectData });

      {
        const doc = JSON.parse(baseText);
        doc.tables.Score[0][1] = 6;
        const rel = 'saves/tamper/unsealed-table.json';
        writeJson(rel, doc);
        td('R4-TAMP-1', P(rel), 'E_SAVE_CHECKSUM');
      }
      {
        const doc = JSON.parse(baseText);
        doc.actionLog[0].args.k = 99;
        const rel = 'saves/tamper/unsealed-args.json';
        writeJson(rel, doc);
        td('R4-TAMP-2', P(rel), 'E_SAVE_CHECKSUM');
      }

      td('R4-TAMP-3', tamper('unknown-top.json', d => { d.extra = 1; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-4', tamper('format-ver.json', d => { d.formatVersion = 2; }), 'E_SAVE_FORMAT');
      td('R4-TAMP-5', tamper('schema-shape.json', d => { d.schemaVersion = 0; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-6', tamper('schema-shape2.json', d => { d.schemaVersion = 1.5; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-7', tamper('schema-mismatch.json', d => { d.schemaVersion = 2; }), 'E_MIGRATION_REQUIRED', { fromVersion: 2, toVersion: 1 });
      td('R4-TAMP-8', tamper('system-ver.json', d => { d.systemVersion = '9.9'; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-9', tamper('content-pack.json', d => { d.contentPack = { name: 'other', version: 1 }; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-10', tamper('static-table.json', d => { d.tables.Item = [[1, 'Sword', 20]]; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-11', tamper('missing-table.json', d => { delete d.tables.Stash; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-12', tamper('colcount.json', d => { d.tables.Score[0] = [1, 5, 9]; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-13', tamper('type.json', d => { d.tables.Score[0] = ['x', 5]; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-14', tamper('dupkey.json', d => { d.tables.Score[1] = [1, 6]; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-15', tamper('log-gap.json', d => { d.actionLog[1].revisionBefore = 5; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-16', tamper('revision.json', d => { d.revision = 4; }), 'E_SAVE_CONTRACT');
      td('R4-TAMP-17', tamper('invariant.json', d => { d.tables.Stash = [[1, -5]]; }), 'E_SAVE_INVARIANT');
      td('R4-TAMP-18', tamper('log-args.json', d => { d.actionLog[0].args.k = 6; }), null);

      for (const c of cases) {
        const abs = path.join(ROOT, c.rel);
        const beforeBytes = fs.readFileSync(abs, 'utf8');
        const env = host.invoke('save.load', {
          workspaceId: wsId, savePath: c.rel, expectedRevision: 3, requestId: `ld-${c.id}`,
        });
        if (c.expectCode === null) {
          check(c.id, isOk(env) && env.data.revision === 3 && typeof env.data.instanceId === 'string',
            J({ ok: env && env.ok, code: env && env.code, data: env && env.data }));
        } else {
          check(c.id, !isOk(env) && codeOf(env) === c.expectCode, J({ code: env && env.code, ok: env && env.ok, msg: env && env.message }));
          if (c.expectData) {
            check(`${c.id}-DATA`, same(env.data, c.expectData), J(env && env.data));
          }
        }
        const afterBytes = fs.readFileSync(abs, 'utf8');
        check(`${c.id}-FILE`, beforeBytes === afterBytes, '失败加载不得改写原文件');
      }

      const tr = host.invoke('table.read', { workspaceId: wsId, name: 'Score' });
      check('R4-TAMP-19', isOk(tr) && tr.data.revision === 3 && tr.data.rows.length === 3, J(tr && tr.data && tr.data.revision));
    });

    // =====================================================================
    // I. 旧存档兼容（缺省 schemaVersion 视为 1）
    // =====================================================================
    section('OLD-SAVE', () => {
      const doc = JSON.parse(baseText);
      delete doc.schemaVersion;
      writeJson('saves/tamper/old-nosv.json', seal(doc));
      const v = host.invoke('save.verify', { workspaceId: wsId, savePath: P('saves/tamper/old-nosv.json') });
      check('R4-OLD-1', isOk(v) && v.data.valid === true && v.data.checksumOk === true &&
        v.data.contractOk === true && v.data.invariantsOk === true, J(v && v.data));
      const env = host.invoke('save.load', {
        workspaceId: wsId, savePath: P('saves/tamper/old-nosv.json'), expectedRevision: 3, requestId: 'ld-old',
      });
      check('R4-OLD-2', isOk(env) && env.data.revision === 3 && env.data.instanceId, J(env && env.code));
    });

    // =====================================================================
    // J. save.replay（R4-3 硬化）
    // =====================================================================
    section('REPLAY', () => {
      const rp = host.invoke('save.replay', { workspaceId: wsId, savePath: P(BASE_REL) });
      check('R4-RPL-1', isOk(rp) && rp.data.steps === 3 && rp.data.revision === 3 &&
        rp.data.verified && rp.data.verified.steps === 3 && rp.data.verified.rng === true &&
        rp.data.verified.revision === true && rp.data.verified.actionLog === true &&
        rp.data.verified.factsPerStep === true &&
        same(rp.data.verified.tables, ['Score', 'Stash']), J(rp && (rp.data || rp.code)));
      check('R4-RPL-2', isOk(rp) && rp.revision === 3, J(rp && rp.revision));

      const rArgs = host.invoke('save.replay', { workspaceId: wsId, savePath: tamperRel['log-args.json'] });
      check('R4-RPL-3', !isOk(rArgs) && codeOf(rArgs) === 'E_SAVE_REPLAY_MISMATCH' &&
        rArgs.data && rArgs.data.reason === 'save-tables' && rArgs.data.step === 1 &&
        Array.isArray(rArgs.data.diffReport) && rArgs.data.diffReport.length > 0,
        J(rArgs && rArgs.data && { reason: rArgs.data.reason, step: rArgs.data.step }));

      const eqDiffRel = (() => {
        const doc = JSON.parse(baseText);
        doc.actionLog[0].diff.push({ table: 'Score', added: [], removed: [], changed: [] });
        writeJson('saves/tamper/diff-eq.json', seal(doc));
        return P('saves/tamper/diff-eq.json');
      })();
      const rEq = host.invoke('save.replay', { workspaceId: wsId, savePath: eqDiffRel });
      check('R4-RPL-4', !isOk(rEq) && codeOf(rEq) === 'E_SAVE_REPLAY_MISMATCH' &&
        rEq.data && rEq.data.reason === 'diff-facts' && rEq.data.step === 1 &&
        Array.isArray(rEq.data.diffReport) && rEq.data.diffReport.length > 0,
        J(rEq && rEq.data && { reason: rEq.data.reason, step: rEq.data.step }));

      const valDiffRel = (() => {
        const doc = JSON.parse(baseText);
        const td = doc.actionLog[0].diff.find(x => x.added && x.added.length === 1);
        td.added[0][1] = 7;
        writeJson('saves/tamper/diff-val.json', seal(doc));
        return P('saves/tamper/diff-val.json');
      })();
      const rVal = host.invoke('save.replay', { workspaceId: wsId, savePath: valDiffRel });
      check('R4-RPL-5', !isOk(rVal) && codeOf(rVal) === 'E_SAVE_REPLAY_MISMATCH' &&
        rVal.data && rVal.data.reason === 'save-tables' && rVal.data.step === 1,
        J(rVal && rVal.data && { reason: rVal.data.reason }));

      const rngRel = tamper('rng-state.json', d => { d.rng.state = 12345; });
      const rRng = host.invoke('save.replay', { workspaceId: wsId, savePath: rngRel });
      check('R4-RPL-6', !isOk(rRng) && codeOf(rRng) === 'E_SAVE_REPLAY_MISMATCH' &&
        rRng.data && rRng.data.reason === 'final-rng', J(rRng && rRng.data && rRng.data.reason));

      check('R4-RPL-7', readText(BASE_REL) === baseText, 'replay 不得改写原存档');
    });

    // =====================================================================
    // K. save.load（R4-4 并发/幂等/切换实例）
    // =====================================================================
    section('LOAD', () => {
      const ld = host.invoke('save.load', {
        workspaceId: wsId, savePath: P(BASE_REL), expectedRevision: 3, requestId: 'load-base', approvalId: 'appr-load-1',
      });
      check('R4-LOAD-1', isOk(ld) && ld.data.revision === 3 && ld.data.instanceId &&
        ld.data.summary.actionLogCount === 3 &&
        same(ld.data.summary.tables, { Score: 3, Stash: 0 }) &&
        ld.data.approvalId === 'appr-load-1', J(ld && ld.data));
      check('R4-LOAD-2', isOk(ld) && ld.data.instanceId !== instance0, 'save.load 应更换 instanceId');
      const ldr = host.invoke('save.load', {
        workspaceId: wsId, savePath: P(BASE_REL), expectedRevision: 3, requestId: 'load-base', approvalId: 'appr-load-1',
      });
      check('R4-LOAD-3', isOk(ldr) && same(ldr, ld), J(ldr && ldr.code));
      const ldd = host.invoke('save.load', {
        workspaceId: wsId, savePath: P(BASE_REL), expectedRevision: 3, requestId: 'load-base',
      });
      check('R4-LOAD-4', !isOk(ldd) && codeOf(ldd) === 'E_HOST_DUPLICATE_REQUEST', J(ldd && ldd.code));
      const ldStale = host.invoke('save.load', {
        workspaceId: wsId, savePath: P(BASE_REL), expectedRevision: 2, requestId: 'load-stale',
      });
      check('R4-LOAD-5', !isOk(ldStale) && codeOf(ldStale) === 'E_STALE_REVISION', J(ldStale && ldStale.code));
      const ldNoReq = host.invoke('save.load', {
        workspaceId: wsId, savePath: P(BASE_REL), expectedRevision: 3,
      });
      check('R4-LOAD-6', !isOk(ldNoReq) && codeOf(ldNoReq) === 'E_ARG_MISSING', J(ldNoReq && ldNoReq.code));

      const q = host.invoke('query.run', { workspaceId: wsId, query: 'SELECT s.id AS id, s.n AS n FROM Score AS s ORDER BY s.id ASC' });
      check('R4-LOAD-7', isOk(q) && same(q.data.rows, [[1, 5], [2, 20], [3, 1]]), J(q && q.data && q.data.rows));
      const qSeen = host.invoke('save.load', { workspaceId: wsId, savePath: P(BASE_REL), expectedRevision: 3, requestId: 'load-base', approvalId: 'appr-load-1' });
      check('R4-LOAD-8', isOk(qSeen) && same(qSeen, ld), J(qSeen && qSeen.code));
    });

    // =====================================================================
    // L. save.list / save.inspect / save.verify
    // =====================================================================
    section('LIST', () => {
      write('saves/bad.json', 'not json at all\n');
      const oldDoc = {
        format: 'chalk-save', formatVersion: 1, languageVersion: '0.9-r1', systemVersion: '1.0',
        contentPack: { name: 'r4main', version: 1 }, tables: { Score: [], Stash: [] },
        rng: { seed: 0, state: 0 }, revision: 0, actionLog: [],
      };
      writeJson('saves/oldcompat.json', seal(oldDoc));
      writeJson('saves/.hidden.save.json', oldDoc);
      writeJson('saves/x.tmp-9.save.json', oldDoc);

      const ls = host.invoke('save.list', { workspaceId: wsId });
      check('R4-LIST-1', isOk(ls) && ls.data.total === 4 && ls.data.saves.length === 4, J(ls && ls.data && { t: ls.data.total, ids: ls.data.saves.map(s => s.name) }));
      const items = (ls && ls.data && ls.data.saves) || [];
      const names = items.map(s => s.name);
      check('R4-LIST-2', same(names, ['bad.json', 'base.save.json', 'oldcompat.json', 'snap2.save.json']), J(names));
      const badItem = items[0] || {};
      check('R4-LIST-3', badItem.valid === false && badItem.error && badItem.error.code === 'E_SAVE_FORMAT' &&
        badItem.formatVersion === null && badItem.revision === null, J(badItem));
      const baseItem = items[1] || {};
      check('R4-LIST-4', baseItem.valid === true && baseItem.formatVersion === 1 && baseItem.schemaVersion === 1 &&
        baseItem.systemVersion === '1.0' && baseItem.revision === 3 &&
        baseItem.actionLogCount === 3 && baseItem.sizeBytes > 0 &&
        baseItem.checksum === (JSON.parse(baseText).checksum) &&
        baseItem.contentPack && baseItem.contentPack.name === 'r4main' &&
        baseItem.saveId.endsWith('saves/base.save.json') && !baseItem.error, J(baseItem));
      const oldItem = items[2] || {};
      check('R4-LIST-5', oldItem.valid === true && oldItem.schemaVersion === 1 && oldItem.revision === 0 &&
        oldItem.actionLogCount === 0, J(oldItem));

      const lsPage = host.invoke('save.list', { workspaceId: wsId, limit: 1 });
      check('R4-LIST-6', isOk(lsPage) && lsPage.data.saves.length === 1 && lsPage.data.total === 4 &&
        lsPage.data.saves[0].name === 'bad.json' && lsPage.truncated === true &&
        typeof lsPage.nextCursor === 'string',
        J(lsPage && lsPage.data && { t: lsPage.truncated, c: lsPage.nextCursor }));
      const lsPage2 = host.invoke('save.list', { workspaceId: wsId, limit: 1, cursor: lsPage ? lsPage.nextCursor : null });
      check('R4-LIST-7', isOk(lsPage2) && lsPage2.data.saves.length === 1 &&
        lsPage2.data.saves[0].name === 'base.save.json', J(lsPage2 && lsPage2.data && lsPage2.data.saves.map(s => s.name)));
    });

    section('INSPECT', () => {
      const ins = host.invoke('save.inspect', { workspaceId: wsId, saveId: 'base.save.json' });
      check('R4-INS-1', isOk(ins) && ins.data.saveId === P(BASE_REL) && ins.data.format === 'chalk-save' &&
        ins.data.formatVersion === 1 && ins.data.schemaVersion === 1 &&
        ins.data.languageVersion === '0.9-r1' && ins.data.systemVersion === '1.0' &&
        same(ins.data.contentPack, { name: 'r4main', version: 1 }) &&
        ins.data.revision === 3 && ins.data.actionLogCount === 3 &&
        same(ins.data.tables, { Score: 3, Stash: 0 }) &&
        ins.data.rng && ins.data.rng.seed === 0 && ins.data.rng.state === 0 &&
        !Object.prototype.hasOwnProperty.call(ins.data, 'actionLog') &&
        !Object.prototype.hasOwnProperty.call(ins.data, 'tablesData'), J(ins && ins.data));
      const ins2 = host.invoke('save.inspect', { workspaceId: wsId, saveId: P(BASE_REL) });
      check('R4-INS-2', isOk(ins2) && same(ins2.data, ins.data), J(ins2 && ins2.code));
      const insOld = host.invoke('save.inspect', { workspaceId: wsId, saveId: 'oldcompat.json' });
      check('R4-INS-3', isOk(insOld) && insOld.data.schemaVersion === 1 && insOld.data.revision === 0, J(insOld && insOld.data));
      const insBad = host.invoke('save.inspect', { workspaceId: wsId, saveId: 'bad.json' });
      check('R4-INS-4', !isOk(insBad) && codeOf(insBad) === 'E_SAVE_FORMAT', J(insBad && insBad.code));
      const insMiss = host.invoke('save.inspect', { workspaceId: wsId, saveId: 'nope.save.json' });
      check('R4-INS-5', !isOk(insMiss) && codeOf(insMiss) === 'E_ARG_MISSING', J(insMiss && insMiss.code));
      const insOut = host.invoke('save.inspect', { workspaceId: wsId, saveId: '../outside.json' });
      check('R4-INS-6', !isOk(insOut) && codeOf(insOut) === 'E_HOST_PATH_OUTSIDE_WORKSPACE', J(insOut && insOut.code));
      const insNoRef = host.invoke('save.inspect', { workspaceId: wsId });
      check('R4-INS-7', !isOk(insNoRef) && codeOf(insNoRef) === 'E_ARG_MISSING', J(insNoRef && insNoRef.code));
      const insChk = host.invoke('save.inspect', { workspaceId: wsId, savePath: P('saves/tamper/unsealed-table.json') });
      check('R4-INS-8', !isOk(insChk) && codeOf(insChk) === 'E_SAVE_CHECKSUM', J(insChk && insChk.code));
    });

    section('VERIFY', () => {
      const vOk = host.invoke('save.verify', { workspaceId: wsId, saveId: 'base.save.json' });
      check('R4-VER-1', isOk(vOk) && vOk.data.saveId === P(BASE_REL) && vOk.data.valid === true &&
        vOk.data.checksumOk === true && vOk.data.contractOk === true &&
        vOk.data.invariantsOk === true && Array.isArray(vOk.data.diagnostics) &&
        vOk.data.diagnostics.length === 0, J(vOk && vOk.data));

      const vBad = host.invoke('save.verify', { workspaceId: wsId, saveId: 'bad.json' });
      check('R4-VER-2', isOk(vBad) && vBad.data.valid === false && vBad.data.checksumOk === false &&
        vBad.data.contractOk === false && vBad.data.invariantsOk === false &&
        vBad.data.diagnostics.length === 1 &&
        vBad.data.diagnostics[0].code === 'E_SAVE_FORMAT' &&
        vBad.data.diagnostics[0].severity === 'error' &&
        vBad.data.diagnostics[0].phase === 'save', J(vBad && vBad.data));

      const vChk = host.invoke('save.verify', { workspaceId: wsId, savePath: P('saves/tamper/unsealed-table.json') });
      check('R4-VER-3', isOk(vChk) && vChk.data.valid === false && vChk.data.checksumOk === false &&
        vChk.data.diagnostics[0].code === 'E_SAVE_CHECKSUM', J(vChk && vChk.data));

      const vInv = host.invoke('save.verify', { workspaceId: wsId, savePath: tamperRel['invariant.json'] });
      check('R4-VER-4', isOk(vInv) && vInv.data.valid === false && vInv.data.checksumOk === true &&
        vInv.data.contractOk === true && vInv.data.invariantsOk === false &&
        vInv.data.diagnostics[0].code === 'E_SAVE_INVARIANT', J(vInv && vInv.data));

      const vSc = host.invoke('save.verify', { workspaceId: wsId, savePath: tamperRel['schema-mismatch.json'] });
      check('R4-VER-5', isOk(vSc) && vSc.data.valid === false && vSc.data.checksumOk === true &&
        vSc.data.contractOk === false && vSc.data.invariantsOk === false &&
        vSc.data.diagnostics[0].code === 'E_MIGRATION_REQUIRED' &&
        vSc.data.diagnostics[0].phase === 'save', J(vSc && vSc.data));

      const vMiss = host.invoke('save.verify', { workspaceId: wsId, saveId: 'nope.save.json' });
      check('R4-VER-6', !isOk(vMiss) && codeOf(vMiss) === 'E_ARG_MISSING', J(vMiss && vMiss.code));
    });

    // =====================================================================
    // M. 只读 Host（allowWrite:false）与写方法权限
    // =====================================================================
    section('READONLY', () => {
      const ro = createHost({ rootDir: ROOT, allowWrite: false, saveDir: P('saves') });
      const op = ro.invoke('workspace.open', { systemPaths: [mainRel], contentPaths: [contentRel] });
      check('R4-RO-1', isOk(op), J(op && op.code));
      const roId = op.data.workspaceId;
      const exe = ro.invoke('command.execute', {
        workspaceId: roId, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'ro-1',
      });
      check('R4-RO-2', !isOk(exe) && codeOf(exe) === 'E_PERMISSION_DENIED', J(exe && exe.code));
      const sv = ro.invoke('save.save', { workspaceId: roId, expectedRevision: 0, requestId: 'ro-2', savePath: P('saves/ro.json') });
      check('R4-RO-3', !isOk(sv) && codeOf(sv) === 'E_PERMISSION_DENIED', J(sv && sv.code));
      const ld = ro.invoke('save.load', { workspaceId: roId, expectedRevision: 0, requestId: 'ro-3', savePath: P(BASE_REL) });
      check('R4-RO-4', !isOk(ld) && codeOf(ld) === 'E_PERMISSION_DENIED', J(ld && ld.code));
      const mg = ro.invoke('save.migrate', {
        workspaceId: roId, savePath: P(BASE_REL), toVersion: 1, expectedRevision: 0, requestId: 'ro-4',
      });
      check('R4-RO-5', !isOk(mg) && codeOf(mg) === 'E_PERMISSION_DENIED', J(mg && mg.code));
      const q = ro.invoke('query.run', { workspaceId: roId, query: 'SELECT i.id AS id FROM Item AS i ORDER BY i.id ASC' });
      check('R4-RO-6', isOk(q) && same(q.data.rows, [[1], [2]]), J(q && q.data && q.data.rows));
      const rp = ro.invoke('save.replay', { workspaceId: roId, savePath: P(BASE_REL) });
      check('R4-RO-7', isOk(rp) && rp.data.steps === 3, J(rp && rp.code));
      check('R4-RO-8', !fs.existsSync(path.join(TMP_ABS, 'saves', 'ro.json')), '只读 Host 不得写盘');
    });

    // =====================================================================
    // N. 迁移链（R4-2）
    // =====================================================================
    section('MIGRATE', () => {
      writeJson('mig/spec-ok.json', MIG_OK_SPEC);
      writeJson('mig/spec-version.json', {
        format: 'chalk-migrations', version: 1,
        schemas: MIG_OK_SPEC.schemas,
        migrations: MIG_OK_SPEC.migrations,
      });
      writeJson('mig/spec-nopath.json', { format: 'chalk-migrations', version: 1, migrations: [] });
      write('mig/spec-badjson.json', 'not json');
      writeJson('mig/spec-dupfrom.json', {
        format: 'chalk-migrations', version: 1,
        migrations: [
          { from: 1, to: 2, ops: [] },
          { from: 1, to: 3, ops: [] },
        ],
      });
      writeJson('mig/spec-unknowncol.json', migSpecWithOps([
        { op: 'renameTable', from: 'Score', to: 'ScoreV2' },
        { op: 'renameColumn', table: 'ScoreV2', from: 'pts', to: 'points' },
        { op: 'mapValues', table: 'ScoreV2', column: 'nope', map: {} },
      ], { schemas: MIG_OK_SPEC.schemas }));
      writeJson('mig/spec-baddefault.json', migSpecWithOps([
        { op: 'renameTable', from: 'Score', to: 'ScoreV2' },
        { op: 'renameColumn', table: 'ScoreV2', from: 'pts', to: 'points' },
        { op: 'addColumn', table: 'ScoreV2', column: 'rank', type: 'Int', default: 'oops' },
      ], { schemas: MIG_OK_SPEC.schemas }));
      writeJson('mig/spec-dropkey.json', migSpecWithOps([
        { op: 'renameTable', from: 'Score', to: 'ScoreV2' },
        { op: 'renameColumn', table: 'ScoreV2', from: 'pts', to: 'points' },
        { op: 'addColumn', table: 'ScoreV2', column: 'rank', type: 'Int', default: 7 },
        { op: 'dropColumn', table: 'ScoreV2', column: 'id' },
      ], { schemas: MIG_OK_SPEC.schemas }));
      writeJson('mig/spec-unknownop.json', migSpecWithOps([{ op: 'frobnicate', table: 'Score' }], { schemas: MIG_OK_SPEC.schemas }));
      writeJson('mig/spec-badschema.json', (() => {
        const s = JSON.parse(JSON.stringify(MIG_OK_SPEC));
        s.schemas['2'].ScoreV2 = ['id', 'points'];
        return s;
      })());
      writeJson('mig/spec-noschema.json', {
        format: 'chalk-migrations', version: 1,
        migrations: [{
          from: 1, to: 2,
          ops: [
            { op: 'renameTable', from: 'Score', to: 'ScoreV2' },
            { op: 'addColumn', table: 'ScoreV2', column: 'rank', type: 'Int', default: 7 },
          ],
        }],
      });

      let openSeq = 0;
      const openMig = (specRel, opts = {}) => {
        openSeq++;
        const h = createHost(Object.assign({
          rootDir: ROOT,
          schemaVersion: 2,
          saveDir: P(`mig/saves${openSeq}`),
          migrationsPath: specRel,
        }, opts));
        const wsEnv = h.invoke('workspace.open', { systemPaths: [P('mig/system.chalk')] });
        if (!isOk(wsEnv)) throw new Error(`mig workspace.open 失败: ${wsEnv && wsEnv.code} ${wsEnv && wsEnv.message}`);
        return { h, wsId: wsEnv.data.workspaceId, wsEnv };
      };

      writeJson('mig/v1.save.json', seal(v1Body()));
      writeJson('mig/oldsv.save.json', seal((() => { const b = v1Body(); delete b.schemaVersion; return b; })()));

      const M = openMig(P('mig/spec-ok.json'));
      check('R4-MIG-1', M.wsEnv.data.schemaVersion === 2 && M.wsEnv.data.revision === 0, J(M.wsEnv.data));

      const ldOld = M.h.invoke('save.load', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), expectedRevision: 0, requestId: 'mld-0',
      });
      check('R4-MIG-2', !isOk(ldOld) && codeOf(ldOld) === 'E_MIGRATION_REQUIRED' &&
        same(ldOld.data, { fromVersion: 1, toVersion: 2 }), J(ldOld && { code: ldOld.code, data: ldOld.data }));

      const vOld = M.h.invoke('save.verify', { workspaceId: M.wsId, savePath: P('mig/v1.save.json') });
      check('R4-MIG-3', isOk(vOld) && vOld.data.valid === false && vOld.data.checksumOk === true &&
        vOld.data.contractOk === false && vOld.data.invariantsOk === false &&
        vOld.data.diagnostics[0].code === 'E_MIGRATION_REQUIRED', J(vOld && vOld.data));

      const insOld = M.h.invoke('save.inspect', { workspaceId: M.wsId, savePath: P('mig/v1.save.json') });
      check('R4-MIG-4', isOk(insOld) && insOld.data.schemaVersion === 1 &&
        same(insOld.data.tables, { Score: 2 }), J(insOld && insOld.data));

      const v1Bytes = readText('mig/v1.save.json');
      const dry = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2,
        dryRun: true, expectedRevision: 0, requestId: 'dry-1',
      });
      check('R4-MIG-5', isOk(dry) && dry.data.result === 'dry-run' && dry.data.fromVersion === 1 &&
        dry.data.toVersion === 2 && dry.data.formatVersion === 1 &&
        Array.isArray(dry.data.steps) && dry.data.steps.length === 1 &&
        dry.data.steps[0].from === 1 && dry.data.steps[0].to === 2 &&
        same(dry.data.steps[0].ops, ['renameTable', 'renameColumn', 'mapValues', 'addColumn']) &&
        dry.data.steps[0].description === 'rename + map points + add rank' &&
        typeof dry.data.steps[0].checksum === 'string' &&
        dry.data.checksum === dry.data.steps[0].checksum, J(dry && dry.data));
      const dry2 = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2,
        dryRun: true, expectedRevision: 0, requestId: 'dry-1',
      });
      check('R4-MIG-6', isOk(dry2) && same(dry2.data, dry.data), J(dry2 && dry2.code));
      check('R4-MIG-7', readText('mig/v1.save.json') === v1Bytes, 'dryRun 不得写盘/改原档');

      const st = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 9, requestId: 'mig-stale',
      });
      check('R4-MIG-8', !isOk(st) && codeOf(st) === 'E_STALE_REVISION' &&
        st.data.expectedRevision === 9 && st.data.currentRevision === 0, J(st && st.data));
      const noTo = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), expectedRevision: 0, requestId: 'mig-e1',
      });
      check('R4-MIG-9', !isOk(noTo) && codeOf(noTo) === 'E_ARG_MISSING', J(noTo && noTo.code));
      const badTo = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: '2', expectedRevision: 0, requestId: 'mig-e2',
      });
      check('R4-MIG-10', !isOk(badTo) && codeOf(badTo) === 'E_ARG_TYPE', J(badTo && badTo.code));
      const badDry = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, dryRun: 'yes', expectedRevision: 0, requestId: 'mig-e3',
      });
      check('R4-MIG-11', !isOk(badDry) && codeOf(badDry) === 'E_ARG_TYPE', J(badDry && badDry.code));
      const noReq = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 0,
      });
      check('R4-MIG-12', !isOk(noReq) && codeOf(noReq) === 'E_ARG_MISSING', J(noReq && noReq.code));

      const MN = openMig(P('mig/spec-nopath.json'));
      const noPath = MN.h.invoke('save.migrate', {
        workspaceId: MN.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 0, requestId: 'np-1',
      });
      check('R4-MIG-13', !isOk(noPath) && codeOf(noPath) === 'E_MIGRATION_NO_PATH' &&
        same(noPath.data, { fromVersion: 1, toVersion: 2, reached: 1 }), J(noPath && { code: noPath.code, data: noPath.data }));

      const MV = openMig(P('mig/spec-version.json'), { schemaVersion: 1 });
      const badVer = MV.h.invoke('save.migrate', {
        workspaceId: MV.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 0, requestId: 'mv-1',
      });
      check('R4-MIG-14', !isOk(badVer) && codeOf(badVer) === 'E_MIGRATION_VERSION' &&
        same(badVer.data, { toVersion: 2, expectedVersion: 1 }), J(badVer && { code: badVer.code, data: badVer.data }));

      const MF = openMig(P('mig/spec-badjson.json'));
      const badJson = MF.h.invoke('save.migrate', {
        workspaceId: MF.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 0, requestId: 'mf-1',
      });
      check('R4-MIG-15', !isOk(badJson) && codeOf(badJson) === 'E_MIGRATION_FORMAT', J(badJson && badJson.code));
      const MD = openMig(P('mig/spec-dupfrom.json'));
      const dupFrom = MD.h.invoke('save.migrate', {
        workspaceId: MD.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 0, requestId: 'md-1',
      });
      check('R4-MIG-16', !isOk(dupFrom) && codeOf(dupFrom) === 'E_MIGRATION_FORMAT', J(dupFrom && dupFrom.code));
      const MNS = openMig(P('mig/spec-noschema.json'));
      const noSchema = MNS.h.invoke('save.migrate', {
        workspaceId: MNS.wsId, savePath: P('mig/v1.save.json'), toVersion: 2, expectedRevision: 0, requestId: 'mns-1',
      });
      check('R4-MIG-17', !isOk(noSchema) && codeOf(noSchema) === 'E_MIGRATION_FORMAT', J(noSchema && noSchema.code));

      const opSpecs = [
        ['unknowncol', 'mig/spec-unknowncol.json'],
        ['baddefault', 'mig/spec-baddefault.json'],
        ['dropkey', 'mig/spec-dropkey.json'],
        ['unknownop', 'mig/spec-unknownop.json'],
        ['badschema', 'mig/spec-badschema.json'],
      ];
      let opIdx = 0;
      for (const [name, specRel] of opSpecs) {
        opIdx++;
        const fileRel = `mig/bad-${name}.save.json`;
        writeJson(fileRel, seal(v1Body()));
        const before = readText(fileRel);
        const MO = openMig(P(specRel));
        const env = MO.h.invoke('save.migrate', {
          workspaceId: MO.wsId, savePath: P(fileRel), toVersion: 2, expectedRevision: 0, requestId: `mo-${opIdx}`,
        });
        check(`R4-MIG-OP-${name}`, !isOk(env) && codeOf(env) === 'E_MIGRATION_OP' && env.phase === 'save',
          J({ code: env && env.code, phase: env && env.phase, msg: env && env.message }));
        check(`R4-MIG-OP-${name}-FILE`, readText(fileRel) === before, '迁移失败不得改原档');
        check(`R4-MIG-OP-${name}-TMP`, !fs.existsSync(path.join(TMP_ABS, 'mig', `bad-${name}.save.json.tmp-${process.pid}`)), '不留临时文件');
      }

      const mig = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2,
        expectedRevision: 0, requestId: 'mig-1', approvalId: 'appr-mig-1',
      });
      check('R4-MIG-18', isOk(mig) && mig.data.result === 'migrated' && mig.data.fromVersion === 1 &&
        mig.data.toVersion === 2 && mig.data.saveId === P('mig/v1.save.json') &&
        mig.data.approvalId === 'appr-mig-1' && mig.data.formatVersion === 1 &&
        Array.isArray(mig.data.steps) && mig.data.steps.length === 1 &&
        typeof mig.data.checksum === 'string' && mig.revision === 0, J(mig && mig.data));
      const migrated = JSON.parse(readText('mig/v1.save.json'));
      check('R4-MIG-19', migrated.schemaVersion === 2 && migrated.formatVersion === 1 &&
        migrated.revision === 0 && migrated.actionLog.length === 0 &&
        migrated.rng.seed === 0 && migrated.rng.state === 0 &&
        migrated.checksum === mig.data.checksum &&
        same(migrated.tables, { ScoreV2: [[1, 'ten', 7], [2, 'other', 7]] }),
        J(migrated));
      const mBody = {};
      for (const k of Object.keys(migrated)) if (k !== 'checksum') mBody[k] = migrated[k];
      check('R4-MIG-20', checksumOf(mBody) === migrated.checksum, '迁移后校验和与文档一致');

      const migRetry = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2,
        expectedRevision: 0, requestId: 'mig-1', approvalId: 'appr-mig-1',
      });
      check('R4-MIG-21', isOk(migRetry) && same(migRetry, mig), J(migRetry && migRetry.code));
      const migDup = M.h.invoke('save.migrate', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), toVersion: 2,
        expectedRevision: 0, requestId: 'mig-1', approvalId: 'appr-other',
      });
      check('R4-MIG-22', !isOk(migDup) && codeOf(migDup) === 'E_HOST_DUPLICATE_REQUEST', J(migDup && migDup.code));

      const vOk2 = M.h.invoke('save.verify', { workspaceId: M.wsId, savePath: P('mig/v1.save.json') });
      check('R4-MIG-23', isOk(vOk2) && vOk2.data.valid === true && vOk2.data.checksumOk === true &&
        vOk2.data.contractOk === true && vOk2.data.invariantsOk === true, J(vOk2 && vOk2.data));

      const mld = M.h.invoke('save.load', {
        workspaceId: M.wsId, savePath: P('mig/v1.save.json'), expectedRevision: 0, requestId: 'mld-1',
      });
      check('R4-MIG-24', isOk(mld) && mld.data.revision === 0 &&
        same(mld.data.summary.tables, { ScoreV2: 2 }) && mld.data.summary.actionLogCount === 0,
        J(mld && (mld.data || mld.code)));
      const mq = M.h.invoke('query.run', {
        workspaceId: M.wsId,
        query: 'SELECT s.id AS id, s.points AS p, s.rank AS r FROM ScoreV2 AS s ORDER BY s.id ASC',
      });
      check('R4-MIG-25', isOk(mq) && same(mq.data.rows, [[1, 'ten', 7], [2, 'other', 7]]), J(mq && mq.data && mq.data.rows));

      const migratedBytes = readText('mig/v1.save.json');
      const mrp = M.h.invoke('save.replay', { workspaceId: M.wsId, savePath: P('mig/v1.save.json') });
      check('R4-MIG-26', !isOk(mrp) && codeOf(mrp) === 'E_SAVE_REPLAY_MISMATCH' &&
        mrp.data && mrp.data.reason === 'final-save-tables' &&
        Array.isArray(mrp.data.diffReport) && mrp.data.diffReport.length > 0,
        J(mrp && mrp.data && { reason: mrp.data.reason }));
      check('R4-MIG-27', readText('mig/v1.save.json') === migratedBytes, 'replay 不得改写已迁移存档');

      const M2 = openMig(P('mig/spec-ok.json'));
      const vOldIns = M2.h.invoke('save.inspect', { workspaceId: M2.wsId, savePath: P('mig/oldsv.save.json') });
      check('R4-MIG-28', isOk(vOldIns) && vOldIns.data.schemaVersion === 1, J(vOldIns && vOldIns.data));
      const dryOld = M2.h.invoke('save.migrate', {
        workspaceId: M2.wsId, savePath: P('mig/oldsv.save.json'), toVersion: 2,
        dryRun: true, expectedRevision: 0, requestId: 'old-1',
      });
      check('R4-MIG-29', isOk(dryOld) && dryOld.data.fromVersion === 1 &&
        dryOld.data.toVersion === 2 && dryOld.data.result === 'dry-run', J(dryOld && dryOld.data));
      const migOld = M2.h.invoke('save.migrate', {
        workspaceId: M2.wsId, savePath: P('mig/oldsv.save.json'), toVersion: 2,
        expectedRevision: 0, requestId: 'old-2',
      });
      check('R4-MIG-30', isOk(migOld) && migOld.data.result === 'migrated' &&
        JSON.parse(readText('mig/oldsv.save.json')).schemaVersion === 2, J(migOld && migOld.data));

      // 迁移规格文件缺失：phase 归一为 'save' 的 E_MIGRATION_FORMAT（规范 §3.3）
      writeJson('mig/miss.save.json', seal(v1Body()));
      const MNone = openMig(P('mig/does-not-exist.json'));
      const missSpec = MNone.h.invoke('save.migrate', {
        workspaceId: MNone.wsId, savePath: P('mig/miss.save.json'), toVersion: 2,
        dryRun: true, expectedRevision: 0, requestId: 'miss-1',
      });
      check('R4-MIG-31', !isOk(missSpec) && codeOf(missSpec) === 'E_MIGRATION_FORMAT' &&
        missSpec.phase === 'save' && String(missSpec.message).indexOf('迁移规格文件不存在') >= 0,
        J({ code: missSpec && missSpec.code, phase: missSpec && missSpec.phase, msg: missSpec && missSpec.message }));

      // 迁移后 replay 通过路径（勘误 E-12 / R4-SUBSET §3.2）：迁移不改变表数据/表结构（ops 为空）时，
      // 历史 actionLog 与当前模型一致 → 迁后 save.verify 与 save.replay 均通过（与 R4-MIG-26 的 mismatch 路径对照）
      writeJson('mig/spec-noop.json', {
        format: 'chalk-migrations', version: 1,
        migrations: [{ from: 1, to: 2, description: 'metadata only (no table change)', ops: [] }],
      });
      const hA = createHost({ rootDir: ROOT, saveDir: P('mig/noop-saves-a') });
      const opA = hA.invoke('workspace.open', { systemPaths: [mainRel], contentPaths: [contentRel] });
      const idA = opA.ok ? opA.data.workspaceId : null;
      const cA1 = idA ? hA.invoke('command.execute', {
        workspaceId: idA, command: 'ScoreUp', args: { who: 1, k: 5 }, expectedRevision: 0, requestId: 'noop-c1',
      }) : null;
      const cA2 = idA ? hA.invoke('command.execute', {
        workspaceId: idA, command: 'StashUp', args: { who: 2, v: 3 }, expectedRevision: 1, requestId: 'noop-c2',
      }) : null;
      const svA = idA ? hA.invoke('save.save', {
        workspaceId: idA, expectedRevision: 2, requestId: 'noop-s1', savePath: P('mig/noop-v1.save.json'),
      }) : null;
      const rawV1 = JSON.parse(readText('mig/noop-v1.save.json'));
      const hB = createHost({
        rootDir: ROOT, schemaVersion: 2, saveDir: P('mig/noop-saves-b'), migrationsPath: P('mig/spec-noop.json'),
      });
      const opB = hB.invoke('workspace.open', { systemPaths: [mainRel], contentPaths: [contentRel] });
      const idB = opB.ok ? opB.data.workspaceId : null;
      const migNoop = idB ? hB.invoke('save.migrate', {
        workspaceId: idB, savePath: P('mig/noop-v1.save.json'), toVersion: 2, expectedRevision: 0, requestId: 'noop-mig-1',
      }) : null;
      const migVer = idB ? hB.invoke('save.verify', { workspaceId: idB, savePath: P('mig/noop-v1.save.json') }) : null;
      const migRep = idB ? hB.invoke('save.replay', { workspaceId: idB, savePath: P('mig/noop-v1.save.json') }) : null;
      const migratedNoop = JSON.parse(readText('mig/noop-v1.save.json'));
      check('R4-MIG-32',
        isOk(opA) && isOk(cA1) && isOk(cA2) && isOk(svA)
        && rawV1.schemaVersion === 1 && Array.isArray(rawV1.actionLog) && rawV1.actionLog.length === 2
        && isOk(migNoop) && migNoop.data.result === 'migrated' && migNoop.data.fromVersion === 1 && migNoop.data.toVersion === 2
        && Array.isArray(migNoop.data.steps) && migNoop.data.steps.length === 1 && same(migNoop.data.steps[0].ops, [])
        && migratedNoop.schemaVersion === 2
        && same(migratedNoop.tables, rawV1.tables) && same(migratedNoop.actionLog, rawV1.actionLog)
        && isOk(migVer) && migVer.data.valid === true && migVer.data.checksumOk === true
        && migVer.data.contractOk === true && migVer.data.invariantsOk === true
        && isOk(migRep) && migRep.data.steps === 2 && migRep.data.revision === 2
        && migRep.data.verified && migRep.data.verified.steps === 2 && migRep.data.verified.rng === true
        && migRep.data.verified.revision === true && migRep.data.verified.actionLog === true
        && migRep.data.verified.factsPerStep === true,
        J({
          a: [opA && opA.code, cA1 && cA1.code, cA2 && cA2.code, svA && svA.code],
          rawV1: rawV1.schemaVersion, logLen: rawV1.actionLog.length,
          mig: migNoop && (migNoop.code || migNoop.data),
          ver: migVer && (migVer.code || migVer.data),
          rep: migRep && (migRep.code || migRep.data),
        }));
    });

    // =====================================================================
    // H. F-3 迁移样例：三跳（1→2→3→4）样例脚本实跑
    // =====================================================================
    section('MIG-SAMPLE', () => {
      const { spawnSync } = require('child_process');
      const run = spawnSync(process.execPath, ['migrations/samples/three-hop/run.js'], {
        cwd: ROOT, encoding: 'utf8', timeout: 60000,
      });
      const out = String(run.stdout || '') + String(run.stderr || '');
      check('R4-MIG-33', run.status === 0 && out.indexOf('SAMPLE-THREE-HOP PASS steps=3') >= 0 &&
        out.indexOf('from=1 to=4') >= 0 && out.indexOf('replay=') >= 0,
        out.slice(-400));
      check('R4-MIG-34', out.indexOf('replay=E_SAVE_REPLAY_MISMATCH') >= 0,
        '结构变化迁移后 replay 应如实报 mismatch: ' + out.slice(-200));
    });

    // =====================================================================
    // 输出
    // =====================================================================
  } finally {
    removeTmpDir(TMP_ABS);
  }

  const failed = results.filter(r => !r.ok);
  for (const f of failed) {
    console.log(`FAIL ${f.id}: ${f.detail}`);
  }
  console.log(`R4: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length > 0) process.exit(1);
}

main();
