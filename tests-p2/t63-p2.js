'use strict';

// T-63 阶段 1 文档 / CLI 收口（P2-1…P2-6）—— P2-01…06
// 覆盖：P2-01 table --filter 形状与缺字段报错、P2-02 示例注释合法、P2-03 重复旗标、
//       P2-04 requestId 跨实例口径、P2-05 --visibility 缺 --viewer 错误码、P2-06 --viewer 解析规则。

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, runCli, makeTmpDir, removeTmpDir } = require('./lib/harness');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));

const TT = 'examples-v0.4/tictactoe';
const SYS = `${TT}/system.chalk`;
const CONTENT = `${TT}/content.chalkc`;

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function withWorkspace(fn) {
  const host = createHost({ rootDir: ROOT });
  const opened = host.invoke('workspace.open', { systemPaths: [SYS], contentPaths: [CONTENT] });
  assert.ok(opened.ok, `workspace.open 失败: ${opened.code} ${opened.message}`);
  try {
    return fn(host, opened.data.workspaceId);
  } finally {
    try { host.invoke('workspace.close', { workspaceId: opened.data.workspaceId }); } catch (_) { /* ignore */ }
  }
}

function readRows(host, ws, filter) {
  return host.invoke('table.read', { workspaceId: ws, name: 'Cell', filter });
}

function expectFilterError(filter, field, label) {
  return withWorkspace((host, ws) => {
    const env = readRows(host, ws, filter);
    assert.ok(!env.ok, `${label || JSON.stringify(filter)} 应失败`);
    assert.strictEqual(env.code, 'E_ARG_TYPE', `${label || JSON.stringify(filter)} 应 E_ARG_TYPE，实际 ${env.code}`);
    if (field) {
      assert.ok(String(env.message).includes(field),
        `${label || JSON.stringify(filter)} 消息应含「${field}」，实际: ${env.message}`);
    }
    return env;
  });
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- P2-01 --filter 形状与缺字段报错（P2-1）----------
t('P2-01/filter-shape', 'table --filter：叶子 / IN / and / or 返回正确行；缺 column/op/value 报 E_ARG_TYPE 并点名字段；未知列仍「未知列: nope」；--help 与文档写明形状', () => {
  withWorkspace((host, ws) => {
    // 夹具 Cell: (0,0,"X") (1,0,"X") (2,0,"X") (0,1,"O") (1,1,"O")
    let env = readRows(host, ws, { column: 'mark', op: '=', value: 'X' });
    assert.ok(env.ok, `叶 = 应成功: ${env.message}`);
    assert.strictEqual(env.data.rows.length, 3, 'mark X 应 3 行');
    assert.ok(env.data.rows.every(r => r[2] === 'X'));

    env = readRows(host, ws, { column: 'x', op: '>=', value: 1 });
    assert.ok(env.ok);
    assert.strictEqual(env.data.rows.length, 3, 'x >= 1 应 3 行');

    env = readRows(host, ws, { column: 'x', op: 'IN', value: [0, 1] });
    assert.ok(env.ok);
    assert.strictEqual(env.data.rows.length, 4, 'x IN [0,1] 应 4 行');

    env = readRows(host, ws, {
      and: [
        { column: 'mark', op: '=', value: 'O' },
        { column: 'x', op: '=', value: 1 },
      ],
    });
    assert.ok(env.ok, `and 应成功: ${env.message}`);
    assert.deepStrictEqual(env.data.rows, [[1, 1, 'O']], 'and 应只剩 (1,1,O)');

    env = readRows(host, ws, {
      or: [
        { column: 'x', op: '=', value: 0 },
        { column: 'y', op: '=', value: 1 },
      ],
    });
    assert.ok(env.ok, `or 应成功: ${env.message}`);
    assert.deepStrictEqual(env.data.rows, [[0, 0, 'X'], [0, 1, 'O'], [1, 1, 'O']], 'or 应含 x=0 或 y=1 的 3 行');

    env = readRows(host, ws, {
      and: [
        { or: [{ column: 'x', op: '=', value: 0 }, { column: 'y', op: '=', value: 1 }] },
        { column: 'y', op: '=', value: 0 },
      ],
    });
    assert.ok(env.ok, `嵌套 and/or 应成功: ${env.message}`);
    assert.deepStrictEqual(env.data.rows, [[0, 0, 'X']], '嵌套组合应只剩 (0,0,X)');
  });

  // 缺字段：E_ARG_TYPE 且点名字段（不再落成「未知列: undefined」）
  let env = expectFilterError({ op: '=' }, 'column');
  assert.ok(!/未知列/.test(env.message), `缺 column 不应报未知列: ${env.message}`);
  expectFilterError({ column: 'mark', op: '=' }, 'value');
  expectFilterError({ column: 'mark', value: 'X' }, 'op');
  expectFilterError({}, 'column');
  expectFilterError({ and: [{ column: 'mark' }] }, 'op', '嵌套叶缺字段');
  expectFilterError({ and: {} }, 'and', 'and 非数组');
  expectFilterError({ or: 'x' }, 'or', 'or 非数组');
  // 未知列仍报「未知列: nope」
  env = expectFilterError({ column: 'nope', op: '=', value: 1 }, '未知列: nope');
  assert.strictEqual(env.message, '未知列: nope');

  // CLI 端到端：合法 filter 通过；缺字段 E_ARG_TYPE 退出码 1
  let cli = runCli(['table', '--system', SYS, '--content', CONTENT, '--name', 'Cell',
    '--filter', '{"column":"mark","op":"=","value":"X"}', '--json']);
  assert.strictEqual(cli.status, 0, `CLI 合法 filter 应成功: ${cli.stdout}`);
  assert.ok(cli.json && cli.json.ok === true && cli.json.data.rows.length === 3, 'CLI 合法 filter 应 3 行');

  cli = runCli(['table', '--system', SYS, '--content', CONTENT, '--name', 'Cell',
    '--filter', '{"op":"="}', '--json']);
  assert.strictEqual(cli.status, 1, 'CLI 缺 column 应退出码 1');
  assert.ok(cli.json && cli.json.ok === false && cli.json.code === 'E_ARG_TYPE', `CLI 缺 column 应 E_ARG_TYPE: ${cli.stdout}`);
  assert.ok(cli.json.message.includes('column'), `CLI 消息应含 column: ${cli.json.message}`);

  // --help 与文档写明形状
  const help = runCli(['--help']);
  assert.ok(help.stdout.includes(`--filter '{"column":"owner","op":"=","value":2}'`), '--help table 行应给出 filter 示例');
  assert.ok(/--filter <json>/.test(help.stdout) && help.stdout.includes('"and"') && help.stdout.includes('"or"'),
    '--help 应说明 --filter 的叶子与 and/or 组合形状');
  const hostDoc = read('docs/HOST-API-V1.md');
  assert.ok(/叶缺 `column` \/ `op` \/ `value`.*`E_ARG_TYPE`/.test(hostDoc), 'HOST-API-V1 §4.3 应写缺字段 → E_ARG_TYPE');
  const notes = read('docs/RELEASE-NOTES-v0.4.md');
  assert.ok(notes.includes('table --filter') && notes.includes('缺 `column`') && notes.includes('{"column":"owner","op":"=","value":2}'),
    '发布说明应补记 filter 形状与缺字段报错');
});

// ---------- P2-02 非法 (* … *) 注释示例（P2-2）----------
function sectionOf(text, marker) {
  const i = text.indexOf(marker);
  assert.ok(i >= 0, `缺少小节: ${marker}`);
  const rest = text.slice(i + marker.length);
  const m = /\r?\n#{2,3} /.exec(rest);
  return m ? rest.slice(0, m.index) : rest;
}

function chalkBlocks(section) {
  const blocks = [];
  const re = /```chalk\r?\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(section))) blocks.push(m[1]);
  return blocks;
}

t('P2-02/comment-examples', '规范卷 A 与发布说明示例注释改为合法 //：无 (* … *) 残留；§A.11.2 的 lib/extra 示例照抄 validate 通过；§3.4 示例可解析（无 E_PARSE_*）', () => {
  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  const notes = read('docs/RELEASE-NOTES-v0.4.md');
  // 卷 B 为 v0.3 全文逐字内嵌（含 0.3 原文的 (* … *) 语法注记，冻结不改）；只检查卷 A 与发布说明
  const volB = spec.indexOf('# 卷 B ·');
  assert.ok(volB > 0, '应能找到卷 B 起始行');
  const specA = spec.slice(0, volB);
  for (const [name, text] of [['spec 卷 A', specA], ['notes', notes]]) {
    assert.ok(!/\(\*\s/.test(text), `${name} 不应残留 (* … *) 注释`);
  }

  const tmp = makeTmpDir('p202');
  try {
    const contentRel = `${tmp.rel}/content.chalkc`;
    fs.writeFileSync(path.join(tmp.abs, 'content.chalkc'), 'CONTENT PACK "p2-02" VERSION 1;\n', 'utf8');

    const blocks = chalkBlocks(sectionOf(spec, '### A.11.2 示例'));
    assert.ok(blocks.length >= 2, 'A.11.2 示例应至少有 lib/extra 两个代码块');
    for (const [i, label] of [[0, 'lib.chalk'], [1, 'extra.chalk']]) {
      const rel = `${tmp.rel}/${label}`;
      fs.writeFileSync(path.join(tmp.abs, label), blocks[i], 'utf8');
      const cli = runCli(['validate', '--system', rel, '--content', contentRel, '--json']);
      assert.strictEqual(cli.status, 0, `${label} 示例应 validate 通过: ${cli.stdout.slice(0, 300)}`);
      assert.ok(cli.json && cli.json.ok === true, `${label} 示例应 ok:true`);
    }

    const nblocks = chalkBlocks(sectionOf(notes, '### 3.4'));
    assert.ok(nblocks.length >= 1, '发布说明 §3.4 应有示例代码块');
    assert.ok(nblocks[0].trimStart().startsWith('// '), '§3.4 示例首行应为合法 // 注释');
    fs.writeFileSync(path.join(tmp.abs, 'app.chalk'), nblocks[0], 'utf8');
    const cli = runCli(['validate', '--system', `${tmp.rel}/app.chalk`, '--content', contentRel, '--json']);
    const codes = [cli.json && cli.json.code].concat(((cli.json && cli.json.diagnostics) || []).map(d => d.code)).filter(Boolean);
    assert.ok(codes.every(c => !/^E_PARSE/.test(c)), `§3.4 示例不应有解析错误（注释合法）: ${codes.join(',')}`);
  } finally {
    removeTmpDir(tmp);
  }
});

// ---------- P2-03 重复旗标（P2-3）----------
t('P2-03/duplicate-flags', '重复取值旗标报 E_ARG_TYPE「重复旗标: --<名>」；布尔幂等旗标（--json）可重复；未知旗标优先于重复；L4-F4 期望同步', () => {
  const base = ['table', '--system', SYS, '--content', CONTENT, '--name', 'Cell', '--json'];

  for (const [extra, flag] of [
    [['--viewer', '1', '--viewer', '2'], 'viewer'],
    [['--lang', '0.4', '--lang', '0.3'], 'lang'],
    [['--root', '.', '--root', '.'], 'root'],
    [['--limit', '1', '--limit', '2'], 'limit'],
    [['--viewer=1', '--viewer=2'], 'viewer'],
  ]) {
    const r = runCli(base.concat(extra));
    assert.strictEqual(r.status, 1, `重复 --${flag} 应失败: ${r.stdout.slice(0, 120)}`);
    assert.ok(r.json && r.json.ok === false && r.json.code === 'E_ARG_TYPE', `重复 --${flag} 应 E_ARG_TYPE: ${r.stdout.slice(0, 200)}`);
    assert.ok(r.json.message.includes(`重复旗标: --${flag}`), `消息应为 重复旗标: --${flag}: ${r.json.message}`);
  }

  // --visibility 重复
  const rVis = runCli(['table', '--root', 'tests-r5/fixtures/visibility', '--system', 'hidden.chalk', '--content', 'content.chalkc',
    '--name', 'Hand', '--visibility', 'policy.json', '--visibility', 'policy.json', '--viewer', '1', '--json']);
  assert.ok(rVis.status === 1 && rVis.json && rVis.json.code === 'E_ARG_TYPE'
    && rVis.json.message.includes('重复旗标: --visibility'), `重复 --visibility 应报错: ${rVis.stdout.slice(0, 200)}`);

  // 布尔幂等旗标可重复
  const rJson = runCli(base.concat(['--json', '--read-only', '--read-only']));
  assert.strictEqual(rJson.status, 0, `--json 重复不应报错: ${rJson.stdout.slice(0, 200)}`);
  assert.ok(rJson.json && rJson.json.ok === true);

  // 预检顺序：未知旗标先于重复旗标
  const rUnknown = runCli(base.concat(['--bogus', '1', '--bogus', '2']));
  assert.ok(rUnknown.status === 1 && rUnknown.json && rUnknown.json.code === 'E_ARG_TYPE'
    && rUnknown.json.message.includes('未知选项: --bogus'), `未知旗标应先报: ${rUnknown.stdout.slice(0, 200)}`);

  // 文档同步
  const l4 = read('docs/trial/L4-CHECKLIST.md');
  assert.ok(/L4-F4.*重复旗标: --viewer/s.test(l4), 'L4-CHECKLIST F4 期望应写重复旗标报错');
});

// ---------- P2-04 --request-id 跨 --save-in 口径（P2-4）----------
t('P2-04/request-id-scope', 'requestId 幂等作用域 = 同一实例（workspaceId, instanceId, requestId）：同实例同参重放幂等、异参 E_HOST_DUPLICATE_REQUEST；换 --save-in 另一实例同 requestId 正常执行；规范与 L4-E7 口径一致', () => {
  // Host API：同实例同 requestId 重放幂等
  withWorkspace((host, ws) => {
    const input = { workspaceId: ws, command: 'place', args: { x: 0, y: 2, m: 'O' }, expectedRevision: 0, requestId: 'p2-idem-same' };
    const e1 = host.invoke('command.execute', input);
    assert.ok(e1.ok, `首次 execute 应成功: ${e1.code} ${e1.message}`);
    assert.strictEqual(e1.revision, 1);
    const e2 = host.invoke('command.execute', input);
    assert.ok(e2.ok, `同实例同参会话重放应幂等成功: ${e2.code} ${e2.message}`);
    assert.strictEqual(e2.revision, 1, '重放不应推进 revision');
    assert.deepStrictEqual(e2.data, e1.data, '重放应返回首次结果');
    const e3 = host.invoke('command.execute', Object.assign({}, input, { args: { x: 1, y: 2, m: 'O' }, expectedRevision: 1 }));
    assert.ok(!e3.ok && e3.code === 'E_HOST_DUPLICATE_REQUEST', `同实例同 requestId 异参应 E_HOST_DUPLICATE_REQUEST: ${e3.code} ${e3.message}`);
  });

  // CLI：第一次提交写到存档；另起进程以该存档为 --save-in（新实例）复用同一 requestId → 正常执行（不报 duplicate）
  const tmp = makeTmpDir('p204');
  try {
    const saveRel = `${tmp.rel}/step1.json`;
    const common = ['--system', SYS, '--content', CONTENT, '--json'];
    const run1 = runCli(['execute'].concat(common, [
      '--command', 'place', '--args', '{"x":0,"y":2,"m":"O"}',
      '--expected-revision', '0', '--request-id', 'p2-cross', '--save-out', saveRel,
    ]));
    assert.strictEqual(run1.status, 0, `首次提交应成功: ${run1.stdout.slice(0, 300)}`);
    assert.ok(run1.json && run1.json.ok && run1.json.revision === 1, `首次提交 revision 应为 1: ${run1.stdout.slice(0, 300)}`);

    const run2 = runCli(['execute'].concat(common, [
      '--save-in', saveRel,
      '--command', 'place', '--args', '{"x":1,"y":2,"m":"O"}',
      '--expected-revision', '1', '--request-id', 'p2-cross',
    ]));
    assert.strictEqual(run2.status, 0, `跨 --save-in 复用同 requestId 应正常执行: ${run2.stdout.slice(0, 300)}`);
    assert.ok(run2.json && run2.json.ok === true, `跨 --save-in 应 ok:true（不报 duplicate）: ${run2.stdout.slice(0, 300)}`);
    assert.strictEqual(run2.json.revision, 2, '新实例提交应推进到 revision 2');
  } finally {
    removeTmpDir(tmp);
  }

  // 文档口径
  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  const volB = spec.indexOf('# 卷 B ·');
  const specA = spec.slice(0, volB);
  assert.ok(specA.includes('`requestId` 幂等作用域') && specA.includes('跨实例') && specA.includes('(workspaceId, instanceId, requestId)'),
    '规范卷 A S-09-05 应写清 requestId 幂等作用域');
  const l4 = read('docs/trial/L4-CHECKLIST.md');
  assert.ok(/L4-E7.*跨实例.*不命中幂等/s.test(l4), 'L4-E7 期望应改为跨实例不命中幂等、正常执行');
});

// ---------- P2-05 --visibility 缺 --viewer 错误码（P2-5）----------
t('P2-05/missing-viewer-code', '--visibility 缺 --viewer → E_ARG_MISSING（消息含 --viewer）；取值旗标缺值 → E_ARG_MISSING；非 0.4 单 --viewer 仍 E_ARG_TYPE；重复旗标 E_ARG_TYPE；规范 S-09-05 写预检顺序', () => {
  const visRoot = 'tests-r5/fixtures/visibility';
  const base = ['table', '--root', visRoot, '--system', 'hidden.chalk', '--content', 'content.chalkc', '--name', 'Hand', '--json'];

  const noViewer = runCli(base.concat(['--visibility', 'policy.json']));
  assert.strictEqual(noViewer.status, 1);
  assert.ok(noViewer.json && noViewer.json.ok === false && noViewer.json.code === 'E_ARG_MISSING',
    `--visibility 缺 --viewer 应 E_ARG_MISSING: ${noViewer.stdout.slice(0, 300)}`);
  assert.ok(noViewer.json.message.includes('--viewer'), `消息应含 --viewer: ${noViewer.json.message}`);

  const missingVal = runCli(base.concat(['--visibility', 'policy.json', '--viewer']));
  assert.strictEqual(missingVal.status, 1);
  assert.ok(missingVal.json && missingVal.json.code === 'E_ARG_MISSING', `--viewer 缺值应 E_ARG_MISSING: ${missingVal.stdout.slice(0, 300)}`);

  const ok = runCli(base.concat(['--visibility', 'policy.json', '--viewer', '1']));
  assert.strictEqual(ok.status, 0, `成对给对应成功: ${ok.stdout.slice(0, 300)}`);
  assert.deepStrictEqual(ok.json.data.rows, [[1, 101], [1, 102]]);

  // 非 0.4 单 --viewer 仍 E_ARG_TYPE
  const oldLang = runCli(['table', '--root', visRoot, '--system', 'hidden.chalk', '--content', 'content.chalkc', '--name', 'Hand',
    '--lang', '0.1', '--viewer', '1', '--json']);
  assert.ok(oldLang.status === 1 && oldLang.json && oldLang.json.code === 'E_ARG_TYPE' && /--visibility/.test(oldLang.json.message),
    `0.1 单 --viewer 应 E_ARG_TYPE: ${oldLang.stdout.slice(0, 300)}`);

  // 重复旗标仍 E_ARG_TYPE（优先于必填/值类型）
  const dup = runCli(base.concat(['--visibility', 'policy.json', '--viewer', '1', '--viewer', '2']));
  assert.ok(dup.status === 1 && dup.json && dup.json.code === 'E_ARG_TYPE' && dup.json.message.includes('重复旗标: --viewer'),
    `重复 --viewer 应 E_ARG_TYPE: ${dup.stdout.slice(0, 300)}`);

  // 0.4 单 --viewer 可作 actor（无策略、无谓词时亦可）
  const actor = runCli(['table', '--system', SYS, '--content', CONTENT, '--name', 'Cell', '--viewer', '1', '--json']);
  assert.strictEqual(actor.status, 0, `0.4 单 --viewer 应可用: ${actor.stdout.slice(0, 300)}`);
  assert.ok(actor.json.ok === true);

  // 规范与文档
  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  const specA = spec.slice(0, spec.indexOf('# 卷 B ·'));
  assert.ok(specA.includes('预检顺序：未知旗标') && specA.includes('E_ARG_MISSING'), '规范 S-09-05 应写预检顺序');
  const l4 = read('docs/trial/L4-CHECKLIST.md');
  assert.ok(l4.includes('缺值 → `E_ARG_MISSING`'), 'L4-F2 应写缺值报 E_ARG_MISSING');
});

// ---------- P2-06 --viewer 解析规则（P2-6）----------
t('P2-06/viewer-parse', '--viewer 解析：1→数字、alice→字符串、\'"1"\'→字符串 "1"、true→布尔、*→裁判、NaN→字符串、1e999→E_ARG_TYPE；--help 与 HOST-API §3.5/§3.6 写明规则', () => {
  const tmp = makeTmpDir('p206');
  try {
    fs.writeFileSync(path.join(tmp.abs, 'system.chalk'),
      'MODULE p206\nTABLE Box {\n  id Int PRIMARY KEY\n  tag String\n  VISIBLE WHEN tag = VIEWER\n}\n', 'utf8');
    fs.writeFileSync(path.join(tmp.abs, 'content.chalkc'),
      'CONTENT PACK "p206" VERSION 1;\nBox: (1, "1"), (2, "alice"), (3, "true"), (4, "NaN");\n', 'utf8');
    const base = ['table', '--root', tmp.rel, '--system', 'system.chalk', '--content', 'content.chalkc', '--name', 'Box', '--json'];
    const rows = (viewer) => {
      const r = runCli(base.concat(['--viewer', viewer]));
      assert.strictEqual(r.status, 0, `--viewer ${viewer} 应成功: ${r.stdout.slice(0, 300)}`);
      assert.ok(r.json && r.json.ok === true, `--viewer ${viewer} 应 ok:true: ${r.stdout.slice(0, 300)}`);
      return r.json.data.rows;
    };
    assert.deepStrictEqual(rows('1'), [], '数字 1 不应匹配字符串列 "1"（严格值相等）');
    assert.deepStrictEqual(rows('"1"'), [[1, '1']], '\'"1"\' 应解析为字符串 "1"');
    assert.deepStrictEqual(rows('alice'), [[2, 'alice']], 'alice 应按原文字符串');
    assert.deepStrictEqual(rows('true'), [], 'true 应解析为布尔 true（非字符串 "true"）');
    assert.deepStrictEqual(rows('NaN'), [[4, 'NaN']], 'NaN 应按原文字符串');
    assert.strictEqual(rows('*').length, 4, '"*" 为裁判视角（全见）');

    const bad = runCli(base.concat(['--viewer', '1e999']));
    assert.ok(bad.status === 1 && bad.json && bad.json.code === 'E_ARG_TYPE', `1e999 应 E_ARG_TYPE: ${bad.stdout.slice(0, 300)}`);
    assert.ok(/有限数字/.test(bad.json.message), `1e999 消息应说明有限数字: ${bad.json.message}`);

    const help = runCli(['--help']);
    for (const needle of ['1e999', 'NaN', '"1"', '裁判视角']) {
      assert.ok(help.stdout.includes(needle), `--help 应写明 viewer 解析规则（缺 ${needle}）`);
    }
    const hostDoc = read('docs/HOST-API-V1.md');
    const sec35 = hostDoc.slice(hostDoc.indexOf('### 3.5'), hostDoc.indexOf('### 3.6'));
    const sec36 = hostDoc.slice(hostDoc.indexOf('### 3.6'), hostDoc.indexOf('## 4.'));
    assert.ok(sec35.includes('1e999') && sec35.includes('非有限数字'), 'HOST-API §3.5 应写 viewer 解析规则');
    assert.ok(sec36.includes('S-09-05 第 4 条'), 'HOST-API §3.6 应引用规范 S-09-05 第 4 条的解析规则');
  } finally {
    removeTmpDir(tmp);
  }
});

// 注册表执行入口（供 run.js 调用）
async function run() {
  const results = [];
  for (const test of TESTS) {
    try {
      await test.fn();
      results.push({ id: test.id, title: test.title, ok: true });
    } catch (e) {
      results.push({ id: test.id, title: test.title, ok: false, detail: (e && e.message) || String(e) });
    }
  }
  return results;
}

module.exports = { run };
