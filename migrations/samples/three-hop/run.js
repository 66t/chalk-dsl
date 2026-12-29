#!/usr/bin/env node
'use strict';

// CHALK 0.2 · F-3 迁移样例：schemaVersion 1 → 2 → 3 → 4 三跳（renameColumn / addColumn / mapValues / renameTable）
// 运行：node migrations/samples/three-hop/run.js
// 边界：只演示 0.1 既有迁移链与存档契约，不改 src/、不新增错误码；临时文件写入仓库根 .chalk-tmp/ 并在结束时清理。
// 关键契约（见 docs/adr/0023-save-version-contract.md）：
//   - save.migrate 是 schemaVersion 升级的唯一路径；不匹配时 load/replay 报 E_MIGRATION_REQUIRED；
//   - systemVersion 不等一律 E_SAVE_CONTRACT（fail-closed）；languageVersion 不等一律 E_SAVE_FORMAT；
//   - 历史 actionLog 不改写：结构变化迁移后 save.replay 可能报 E_SAVE_REPLAY_MISMATCH（如实报告）。

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { removeTmpDir, tmpRel, tmpAbs } = require(path.join(ROOT, 'tests', 'helpers', 'tmp-clean.js'));

const DIR = 'migrations/samples/three-hop';
const TMP_LABEL = `sample-three-hop-${process.pid}`;
const TMP = tmpRel(TMP_LABEL);
const TMP_ABS = tmpAbs(TMP_LABEL);
const SPEC = `${DIR}/spec.json`;

function ok(env, what) {
  assert(env && env.ok === true, `${what} failed: ${JSON.stringify(env && { code: env.code, message: env.message })}`);
  return env;
}
function openWs(host, systemPaths, contentPaths) {
  return ok(host.invoke('workspace.open', { systemPaths, contentPaths }), 'workspace.open');
}

function main() {
  removeTmpDir(TMP_ABS, { quiet: true });
  fs.mkdirSync(path.join(TMP_ABS, 'saves'), { recursive: true });
  try {
    // 1. 用 v1 模型 + 内容包建立初始存档（revision 0）
    const h1 = createHost({
      rootDir: ROOT, saveDir: `${TMP}/saves`, migrationsPath: SPEC, schemaVersion: 1, allowWrite: true,
    });
    const ws1 = openWs(h1, [`${DIR}/model-v1.chalk`], [`${DIR}/content-v1.chalkc`]).data.workspaceId;
    const v1Path = `${TMP}/v1.save.json`;
    const sv = ok(h1.invoke('save.save', {
      workspaceId: ws1, expectedRevision: 0, requestId: 'sample-save-v1', savePath: v1Path,
    }), 'save.save');
    const v1Raw = JSON.parse(fs.readFileSync(path.join(ROOT, v1Path), 'utf8'));
    assert.strictEqual(v1Raw.schemaVersion, 1, 'v1 save schemaVersion');
    assert.deepStrictEqual(v1Raw.tables.Score, [[1, 5], [2, 12]], 'v1 rows');

    // 2. 当前系统 schemaVersion=4 的 Host：未迁移前 load 必须 fail-closed（E_MIGRATION_REQUIRED）
    const h4 = createHost({
      rootDir: ROOT, saveDir: `${TMP}/saves`, migrationsPath: SPEC, schemaVersion: 4, allowWrite: true,
    });
    const wsPre = openWs(h4, [`${DIR}/model-final.chalk`], [`${DIR}/content-final.chalkc`]).data.workspaceId;
    const preLoad = h4.invoke('save.load', {
      workspaceId: wsPre, savePath: v1Path, expectedRevision: 0, requestId: 'sample-pre-load',
    });
    assert(preLoad.ok === false && preLoad.code === 'E_MIGRATION_REQUIRED',
      `pre-migrate load should be E_MIGRATION_REQUIRED: ${JSON.stringify(preLoad && { code: preLoad.code })}`);

    // 3. dryRun 迁移：3 跳，文件不变
    const wsMig = openWs(h4, [`${DIR}/model-final.chalk`], [`${DIR}/content-final.chalkc`]).data.workspaceId;
    const bytesBefore = fs.readFileSync(path.join(ROOT, v1Path), 'utf8');
    const dry = ok(h4.invoke('save.migrate', {
      workspaceId: wsMig, savePath: v1Path, toVersion: 4, expectedRevision: 0, requestId: 'sample-dry', dryRun: true,
    }), 'save.migrate dryRun');
    assert.strictEqual(dry.data.result, 'dry-run');
    assert.strictEqual(dry.data.fromVersion, 1);
    assert.strictEqual(dry.data.toVersion, 4);
    assert.strictEqual(dry.data.steps.length, 3);
    assert.strictEqual(fs.readFileSync(path.join(ROOT, v1Path), 'utf8'), bytesBefore, 'dryRun must not modify save file');

    // 4. 正式迁移：三跳 ops 与目标行
    const mig = ok(h4.invoke('save.migrate', {
      workspaceId: wsMig, savePath: v1Path, toVersion: 4, expectedRevision: 0, requestId: 'sample-mig',
    }), 'save.migrate');
    assert.strictEqual(mig.data.result, 'migrated');
    assert.strictEqual(mig.data.fromVersion, 1);
    assert.strictEqual(mig.data.toVersion, 4);
    assert.strictEqual(mig.data.steps.length, 3);
    assert.deepStrictEqual(mig.data.steps.map(s => [s.from, s.to]), [[1, 2], [2, 3], [3, 4]]);
    const v4Raw = JSON.parse(fs.readFileSync(path.join(ROOT, v1Path), 'utf8'));
    assert.strictEqual(v4Raw.schemaVersion, 4);
    assert.deepStrictEqual(v4Raw.tables.ScoreFinal, [[1, 5, 7, 1, 'ok'], [2, 12, 7, 1, 'ok']]);
    assert.strictEqual(v4Raw.actionLog.length, 0, 'actionLog not rewritten');

    // 5. 迁移后 verify / load
    const wsVer = openWs(h4, [`${DIR}/model-final.chalk`], [`${DIR}/content-final.chalkc`]).data.workspaceId;
    const ver = ok(h4.invoke('save.verify', { workspaceId: wsVer, savePath: v1Path }), 'save.verify');
    assert.strictEqual(ver.data.valid, true);
    assert.strictEqual(ver.data.checksumOk, true);
    assert.strictEqual(ver.data.contractOk, true);
    assert.strictEqual(ver.data.invariantsOk, true);
    const wsLoad = openWs(h4, [`${DIR}/model-final.chalk`], [`${DIR}/content-final.chalkc`]).data.workspaceId;
    ok(h4.invoke('save.load', {
      workspaceId: wsLoad, savePath: v1Path, expectedRevision: 0, requestId: 'sample-load-v4',
    }), 'save.load after migrate');
    const rows = ok(h4.invoke('table.read', { workspaceId: wsLoad, name: 'ScoreFinal' }), 'table.read');
    assert.deepStrictEqual(rows.data.rows, [[1, 5, 7, 1, 'ok'], [2, 12, 7, 1, 'ok']]);

    // 6. replay：无历史 actionLog 的迁移档（0 步）应 verified；记录真实结果
    const wsRep = openWs(h4, [`${DIR}/model-final.chalk`], [`${DIR}/content-final.chalkc`]).data.workspaceId;
    const rep = h4.invoke('save.replay', { workspaceId: wsRep, savePath: v1Path });
    let replayNote;
    if (rep.ok) {
      replayNote = `ok verified=${JSON.stringify(rep.data.verified)}`;
    } else {
      replayNote = `${rep.code}`;
    }

    console.log(`steps=${mig.data.steps.length} rows=${JSON.stringify(v4Raw.tables.ScoreFinal)}`);
    console.log(`replay=${replayNote}`);
    console.log(`SAMPLE-THREE-HOP PASS steps=3 from=1 to=4 rows=2 replay=${rep.ok ? 'ok' : rep.code}`);
  } finally {
    removeTmpDir(TMP_ABS, { quiet: true });
  }
}

try {
  main();
} catch (e) {
  console.error('SAMPLE-THREE-HOP FAIL ' + (e && e.stack ? e.stack : e));
  process.exitCode = 1;
}
