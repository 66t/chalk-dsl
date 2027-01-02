#!/usr/bin/env node
'use strict';

/**
 * Workbench 结构编辑（.chalk 源文件写回）· 端到端测试
 *
 * 依据：ADR-0029（D-DEL-2：结构编辑写入 .chalk 源文件，数据写入只走 COMMAND）、
 *       docs/WORKBENCH-MANUAL.md、workbench/server.js `/api/source*`。
 * 运行：node tests/workbench/structure-edit.js
 *
 * 覆盖：
 *  - 只读服务：GET /api/source 读源文件（限工作区根内 .chalk）；路径穿越/非 .chalk 拒绝；
 *    POST /api/source/validate 校验不落盘（合法/非法源码，文件哈希不变）；
 *    POST /api/source/save 一律 403 E_WB_READONLY（即使 confirm:true）；
 *  - 写模式服务（enableWrite:true）：save 缺 confirm → 403 E_WB_CONFIRM_REQUIRED（不落盘）；
 *    非法源码 → 422 valid:false 且文件哈希不变；合法源码 → 200 written:true 且磁盘哈希一致；
 *    保存后重新装载 workspace.validate / objects.describe 可见新结构；数据写入仍只经 command.execute；
 *  - 跨源拒绝；前端静态契约（结构编辑面板 testid、无外链/ innerHTML / eval）。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const { removeTmpDir, tmpAbs } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createWorkbenchServer } = require(path.join(ROOT, 'workbench', 'server.js'));

const TMP_R = tmpAbs(`wbse-r-${process.pid}`);
const TMP_W = tmpAbs(`wbse-w-${process.pid}`);

const FIXTURE_FILES = {
  'system.chalk': `MODULE app
IMPORT "lib.chalk"

TABLE Item { KEY(id) id Int, kind String, price Int };
SAVE TABLE Score { KEY(id) id Int, n Int };

RULE High(id, n) { Score(id, n) };

VIEW HighView AS SELECT h.id AS id FROM High AS h;

OPERATION Add(who: Int, k: Int) { EFFECTS { add Score(who, k); } };
COMMAND Up(who: Int, k: Int) -> Add(who, k);

APPLY Metrics(Stash, StashView);
`,
  'lib.chalk': `MODULE lib
EXPORT Metrics

TEMPLATE Metrics($t, $v)
BEGIN
  SAVE TABLE $t {
    KEY(id)
    id Int,
    v Int
  };
  VIEW $v AS SELECT s.id AS id FROM $t AS s;
END
`,
  'content.chalkc': `CONTENT PACK "wb" VERSION 1;
Item: (1, "Sword", 20), (2, "Potion", 5);
`,
};

function writeFixtures(dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const name of Object.keys(FIXTURE_FILES)) {
    fs.writeFileSync(path.join(dir, name), FIXTURE_FILES[name], 'utf8');
  }
}

function shaFile(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

// ---------------------------------------------------------------- 微型 runner

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
let passed = 0;
let failed = 0;
const failures = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}
function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}
function assertHas(haystack, needle, msg) {
  if (!String(haystack).includes(needle)) throw new Error(`${msg || 'assertHas'}: 未找到 ${JSON.stringify(needle)}`);
}

function requestOn(port, reqPath, options = {}) {
  const method = options.method || 'GET';
  const body = options.body === undefined ? null
    : (typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
  const headers = Object.assign({}, options.headers || {});
  if (body != null) {
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = String(Buffer.byteLength(body));
  }
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({
        status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    if (body != null) req.write(body);
    req.end();
  });
}

async function getJson(port, reqPath, headers) {
  const r = await requestOn(port, reqPath, { headers });
  let json = null;
  try { json = JSON.parse(r.body); } catch (e) { json = null; }
  return { status: r.status, json, raw: r.body };
}

async function postJson(port, reqPath, body, headers) {
  const r = await requestOn(port, reqPath, { method: 'POST', body, headers });
  let json = null;
  try { json = JSON.parse(r.body); } catch (e) { json = null; }
  return { status: r.status, json, raw: r.body };
}

async function invokeOn(port, method, input) {
  const r = await postJson(port, '/api/invoke', { method, input });
  return { status: r.status, json: r.json };
}

// ---------------------------------------------------------------- 上下文

const ctx = { portR: 0, portW: 0, wbR: null, wbW: null, hashBefore: null };

// ================================================================
// 只读服务
// ================================================================

test('H01 只读服务 GET /api/source：返回源码与 sha256；越界/非 .chalk/不存在被拒绝', async () => {
  const ok = await getJson(ctx.portR, '/api/source?path=' + encodeURIComponent('system.chalk'));
  assertEq(ok.status, 200, 'GET /api/source 状态');
  assertEq(ok.json.ok, true, 'ok');
  assertEq(ok.json.path, 'system.chalk', 'path');
  assertHas(ok.json.source, 'TABLE Item', 'source 内容');
  assertEq(ok.json.sha256, shaFile(path.join(TMP_R, 'system.chalk')), 'sha256 与磁盘一致');

  for (const bad of ['../server.js', '/etc/passwd', 'content.chalkc', 'a/../system.chalk', 'lib.chalk/..']) {
    const r = await getJson(ctx.portR, '/api/source?path=' + encodeURIComponent(bad));
    assert(r.status === 403 || r.status === 400 || r.status === 404, `${bad} 应被拒绝，实际 ${r.status}`);
    assert(!r.raw.includes('createWorkbenchServer'), `${bad} 不得泄漏源码`);
  }
  const missing = await getJson(ctx.portR, '/api/source?path=' + encodeURIComponent('nope.chalk'));
  assertEq(missing.status, 404, '不存在 .chalk 返回 404');
  const none = await getJson(ctx.portR, '/api/source');
  assertEq(none.status, 400, '缺 path 返回 400');
});

test('H02 只读服务 POST /api/source/validate：合法/非法源码均不落盘', async () => {
  const before = shaFile(path.join(TMP_R, 'system.chalk'));
  const source = FIXTURE_FILES['system.chalk'] + '\nTABLE Extra { KEY(id) id Int, name String };\n';
  const ok = await postJson(ctx.portR, '/api/source/validate', { path: 'system.chalk', source });
  assertEq(ok.status, 200, 'validate 状态');
  assertEq(ok.json.ok, true, '合法源码 valid');
  assertEq(ok.json.valid, true, 'valid:true');
  assert(ok.json.summary && ok.json.summary.tables && ok.json.summary.tables.static >= 2, 'summary.tables.static 应含新增表');
  assertEq(ok.json.written, false, 'validate 不写盘');

  const bad = await postJson(ctx.portR, '/api/source/validate', { path: 'system.chalk', source: 'TABLE Broken {\n' });
  assertEq(bad.status, 200, '非法源码 validate 仍 200');
  assertEq(bad.json.ok, false, '非法源码 ok:false');
  assertEq(bad.json.valid, false, 'valid:false');
  assert(/^E_/.test(bad.json.code || ''), `应返回 Chalk 错误码，实际 ${bad.json.code}`);
  assert(Array.isArray(bad.json.diagnostics) && bad.json.diagnostics.length >= 1, '应带 diagnostics');

  const sem = await postJson(ctx.portR, '/api/source/validate', {
    path: 'system.chalk',
    source: FIXTURE_FILES['system.chalk'] + '\nRULE Bad(id) { Missing(id) };\n',
  });
  assertEq(sem.json.ok, false, '语义错误应校验失败');
  assert(/^E_SEM_/.test(sem.json.code || ''), `语义错误码应为 E_SEM_*，实际 ${sem.json.code}`);

  assertEq(shaFile(path.join(TMP_R, 'system.chalk')), before, '校验后文件哈希不变');
  const notChalk = await postJson(ctx.portR, '/api/source/validate', { path: 'content.chalkc', source: 'x' });
  assertEq(notChalk.status, 403, '非 .chalk 校验应 403');
  const missingSource = await postJson(ctx.portR, '/api/source/validate', { path: 'system.chalk' });
  assertEq(missingSource.status, 400, '缺 source 应 400');
});

test('H03 只读服务 POST /api/source/save 一律 403 E_WB_READONLY（即使 confirm:true）', async () => {
  const before = shaFile(path.join(TMP_R, 'system.chalk'));
  const r = await postJson(ctx.portR, '/api/source/save', {
    path: 'system.chalk', source: FIXTURE_FILES['system.chalk'] + '\n# x\n', confirm: true,
  });
  assertEq(r.status, 403, '只读模式 save 状态');
  assertEq(r.json.code, 'E_WB_READONLY', '只读模式 save code');
  assertEq(shaFile(path.join(TMP_R, 'system.chalk')), before, '只读模式拒绝后文件不变');
});

// ================================================================
// 写模式服务
// ================================================================

test('H04 写模式 save 缺 confirm:true → 403 E_WB_CONFIRM_REQUIRED，文件不变', async () => {
  const before = shaFile(path.join(TMP_W, 'system.chalk'));
  const r = await postJson(ctx.portW, '/api/source/save', {
    path: 'system.chalk', source: FIXTURE_FILES['system.chalk'] + '\n# no confirm\n',
  });
  assertEq(r.status, 403, '缺 confirm 状态');
  assertEq(r.json.code, 'E_WB_CONFIRM_REQUIRED', '缺 confirm code');
  assertEq(shaFile(path.join(TMP_W, 'system.chalk')), before, '缺 confirm 后文件不变');
});

test('H05 写模式 save 非法源码（confirm:true）→ 422 valid:false，文件哈希不变', async () => {
  const before = shaFile(path.join(TMP_W, 'system.chalk'));
  const r = await postJson(ctx.portW, '/api/source/save', {
    path: 'system.chalk', source: 'TABLE Broken {\n', confirm: true,
  });
  assertEq(r.status, 422, '非法源码 save 状态');
  assertEq(r.json.ok, false, 'ok:false');
  assertEq(r.json.written, false, 'written:false');
  assert(/^E_/.test(r.json.code || ''), `应返回 Chalk 错误码，实际 ${r.json.code}`);
  assert(Array.isArray(r.json.diagnostics) && r.json.diagnostics.length >= 1, '应带 diagnostics');
  assertEq(shaFile(path.join(TMP_W, 'system.chalk')), before, '校验失败不落盘');

  const traversal = await postJson(ctx.portW, '/api/source/save', {
    path: '../outside.chalk', source: 'x', confirm: true,
  });
  assertEq(traversal.status, 403, '越界路径应 403');
});

test('H06 写模式 save 合法源码 → 写回 .chalk，sha256 一致并可被 Host 重新装载', async () => {
  const before = shaFile(path.join(TMP_W, 'system.chalk'));
  const next = FIXTURE_FILES['system.chalk'] + '\nTABLE Extra { KEY(id) id Int, name String };\n';
  const r = await postJson(ctx.portW, '/api/source/save', {
    path: 'system.chalk', source: next, confirm: true,
  });
  assertEq(r.status, 200, 'save 状态');
  assertEq(r.json.ok, true, 'ok:true');
  assertEq(r.json.written, true, 'written:true');
  assertEq(r.json.path, 'system.chalk', 'path');
  assertEq(r.json.sha256, shaFile(path.join(TMP_W, 'system.chalk')), 'sha256 与磁盘一致');
  assert(fs.readFileSync(path.join(TMP_W, 'system.chalk'), 'utf8').includes('TABLE Extra'), '磁盘内容已更新');
  assert(shaFile(path.join(TMP_W, 'system.chalk')) !== before, '文件哈希已变化');

  const v = await invokeOn(ctx.portW, 'workspace.validate', {
    systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'],
  });
  assertEq(v.status, 200, 'validate HTTP 状态');
  assertEq(v.json.ok, true, `写回后 validate 应通过（${v.json.code || ''} ${v.json.message || ''}）`);
  const opened = await invokeOn(ctx.portW, 'workspace.open', {
    systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'],
  });
  assertEq(opened.json.ok, true, '写回后 workspace.open 应成功');
  const desc = await invokeOn(ctx.portW, 'objects.describe', {
    workspaceId: opened.json.data.workspaceId, kind: 'table', name: 'Extra',
  });
  assertEq(desc.json.ok, true, `objects.describe Extra 应成功（${desc.json.code || ''}）`);
  assertEq(desc.json.data.columns.map((c) => c.name), ['id', 'name'], 'Extra 列定义');
  await invokeOn(ctx.portW, 'workspace.close', { workspaceId: opened.json.data.workspaceId });

  // 结构写回后 lib.chalk 未被改动；数据写入仍只经 command.execute
  const libHash = shaFile(path.join(TMP_W, 'lib.chalk'));
  const cmd = await invokeOn(ctx.portW, 'command.execute', {
    workspaceId: (await invokeOn(ctx.portW, 'workspace.open', {
      systemPaths: ['system.chalk'], contentPaths: ['content.chalkc'],
    })).json.data.workspaceId,
    command: 'Up', args: { who: 3, k: 5 }, expectedRevision: 0, requestId: 'se-1', confirm: true,
  });
  assertEq(cmd.json.ok, true, `写回后 command.execute 应成功（${cmd.json.code || ''} ${cmd.json.message || ''}）`);
  assertEq(shaFile(path.join(TMP_W, 'lib.chalk')), libHash, '数据命令不修改 lib.chalk 源文件');
});

test('H07 跨源拒绝与前端结构编辑契约', async () => {
  const before = shaFile(path.join(TMP_W, 'system.chalk'));
  const cross = await postJson(ctx.portW, '/api/source/save', {
    path: 'system.chalk', source: 'x', confirm: true,
  }, { Origin: 'http://evil.example' });
  assertEq(cross.status, 403, '跨源 save 状态');
  assertEq(cross.json.code, 'E_WB_CROSS_ORIGIN', '跨源 save code');
  assertEq(shaFile(path.join(TMP_W, 'system.chalk')), before, '跨源拒绝后文件不变');

  const crossGet = await getJson(ctx.portR, '/api/source?path=system.chalk', { Origin: 'http://evil.example' });
  assertEq(crossGet.status, 403, '跨源 GET /api/source 状态');

  const html = (await requestOn(ctx.portR, '/')).body;
  const js = (await requestOn(ctx.portR, '/app.js')).body;
  // 源码编辑在工程视图内动态构建：页面提供挂载点，app.js 提供源码编辑元素与接口
  for (const marker of ['book-main', 'section-nav']) {
    assertHas(html, `data-testid="${marker}"`, `规则书挂载点: ${marker}`);
  }
  for (const marker of ["'/api/source/'", 'onSourceSave', 'validateSource', 'openConfirm',
    'source-input', 'source-gutter', 'btn-source-save', 'source-status', 'source-diags']) {
    assertHas(js, marker, `app.js 结构编辑标记: ${marker}`);
  }
  assert(!/https?:\/\//i.test(html) && !/https?:\/\//i.test(js), '不得含外链 URL');
  assert(!/innerHTML/i.test(js) && !/\beval\s*\(/.test(js), '不得使用 innerHTML / eval');
});

// ---------------------------------------------------------------- main

(async () => {
  writeFixtures(TMP_R);
  writeFixtures(TMP_W);
  try {
    const wbR = await createWorkbenchServer({ root: TMP_R, port: 0, schemaVersion: 1 });
    const wbW = await createWorkbenchServer({
      root: TMP_W, port: 0, enableWrite: true, schemaVersion: 1,
    });
    ctx.wbR = wbR; ctx.wbW = wbW;
    ctx.portR = wbR.port; ctx.portW = wbW.port;
    for (const t of tests) {
      try {
        await t.fn();
        passed++;
        console.log('ok   ' + t.name);
      } catch (e) {
        failed++;
        failures.push({ name: t.name, error: e });
        console.log('FAIL ' + t.name + ' :: ' + (e && e.message ? e.message : e));
      }
    }
    await wbR.close();
    await wbW.close();
  } finally {
    removeTmpDir(TMP_R);
    removeTmpDir(TMP_W);
  }
  console.log(`WORKBENCH-STRUCTURE-EDIT total=${tests.length} passed=${passed} failed=${failed}`);
  if (failed) {
    for (const f of failures) console.log('  - ' + f.name + ': ' + (f.error && f.error.stack ? f.error.stack.split('\n')[0] : f.error));
    process.exit(1);
  }
})();
