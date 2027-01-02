'use strict';

// T-53 J3 离线重标工具（R5-3/RM-52；DEC-16）——T-53-01…07
// 覆盖：核心重标表（语义未变升档 0.2→0.3、0.2→0.4、0.3→0.4）与幂等、拒绝口径（0.1 语义变化档 / 降级 / 未知版本）、
//       信封完整性与校验和、CLI 文件级行为（--out/--in-place/--dry-run/错误参数）、重标后 load/replay 校验、
//       链式与直达一致、不变量（0 新错误码 / 0 新 Host 方法 / 13 字段信封）与文档/证据同步。

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { spawnSync } = require('child_process');
const {
  ROOT, makeTmpDir, removeTmpDir, copyVisibilityFixtures, runCli, cleanEnv,
} = require('./lib/harness');
const { API_VERSION, METHODS } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { checksumOf } = require(path.join(ROOT, 'src', 'core', 'canonical.js'));
const lang = require(path.join(ROOT, 'src', 'core', 'lang.js'));
const {
  EQUIVALENT_TRANSITIONS, allowedTransitions, editionOfLanguageVersion, isEquivalentTransition,
  relabelSave,
} = require(path.join(ROOT, 'src', 'persist', 'relabel.js'));
const { relabelSaveFile } = require(path.join(ROOT, 'scripts', 'save-relabel.js'));
const RELABEL = path.join(ROOT, 'scripts', 'save-relabel.js');

function runRelabel(args, options = {}) {
  const env = cleanEnv(options.env || {});
  const r = spawnSync(process.execPath, [RELABEL].concat(args), { cwd: options.cwd || ROOT, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024 });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch (e) { json = null; }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', json };
}
const { parseSave, validateSaveEnvelope } = require(path.join(ROOT, 'src', 'persist', 'save.js'));

const ENV_KEYS = ['ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
  'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion'].sort();

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function withChecksum(body) {
  const b = Object.assign({}, body);
  for (const k of Object.keys(b)) if (k === 'checksum') delete b[k];
  b.checksum = checksumOf(b);
  return b;
}

/** 最小合法存档信封（信封级校验不依赖模型）。 */
function rawSave(lv, patch) {
  return withChecksum(Object.assign({
    format: 'chalk-save',
    formatVersion: 1,
    languageVersion: lv,
    systemVersion: '1.0',
    contentPack: { name: 'p', version: 1 },
    schemaVersion: 1,
    tables: { T: [[1, 'a'], [2, 'b']] },
    rng: { seed: 7, state: 0 },
    revision: 0,
    actionLog: [],
  }, patch || {}));
}

function stable(v) {
  return JSON.stringify(v);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

// ---------- T-53-01 核心重标表 ----------
t('T-53-01/core-relabel-table', '核心重标：0.2→0.3、0.2→0.4、0.3→0.4 仅改 languageVersion+checksum；同版本幂等；不修改入参；直连与经 0.3 一致', () => {
  // 版本表
  assert.strictEqual(editionOfLanguageVersion('0.9-r1').id, '0.1');
  assert.strictEqual(editionOfLanguageVersion('0.2').id, '0.2');
  assert.strictEqual(editionOfLanguageVersion('0.3').id, '0.3');
  assert.strictEqual(editionOfLanguageVersion('0.4').id, '0.4');
  assert.strictEqual(editionOfLanguageVersion('9.9'), null);
  assert.deepStrictEqual(allowedTransitions(), [
    { from: '0.2', to: '0.3' }, { from: '0.2', to: '0.4' }, { from: '0.3', to: '0.4' },
  ], '允许表应恰为三对语义未变升档');
  assert.strictEqual(isEquivalentTransition('0.1', '0.2'), false);
  assert.strictEqual(isEquivalentTransition('0.4', '0.3'), false);

  // 每对：只改 languageVersion + checksum；其余字段逐字段保持；入参不变
  const src02 = rawSave('0.2');
  const snapshot = JSON.stringify(src02);
  for (const [to, lvAfter] of [['0.3', '0.3'], ['0.4', '0.4']]) {
    const res = relabelSave(src02, { to });
    assert.strictEqual(res.changed, true, `0.2→${to} 应 changed`);
    assert.strictEqual(res.from, '0.2');
    assert.strictEqual(res.to, to);
    assert.strictEqual(res.languageVersionBefore, '0.2');
    assert.strictEqual(res.languageVersionAfter, lvAfter);
    assert.strictEqual(res.save.languageVersion, lvAfter);
    assert.strictEqual(res.checksumBefore, src02.checksum);
    assert.strictEqual(res.checksumAfter, res.save.checksum);
    assert.ok(/^fnv1a:[0-9a-f]{8}$/.test(res.save.checksum), '新校验和格式应合法');
    assert.notStrictEqual(res.save.checksum, src02.checksum, 'languageVersion 变化后校验和应变化');
    const a = Object.assign({}, res.save); delete a.checksum; delete a.languageVersion;
    const b = Object.assign({}, src02); delete b.checksum; delete b.languageVersion;
    assert.strictEqual(stable(a), stable(b), '除 languageVersion/checksum 外字段不得变化');
    validateSaveEnvelope(res.save, { anyLanguage: true });
  }
  const res03 = relabelSave(rawSave('0.3'), { to: '0.4' });
  assert.strictEqual(res03.from, '0.3');
  assert.strictEqual(res03.save.languageVersion, '0.4');
  assert.strictEqual(res03.changed, true);

  // 同版本幂等空操作
  for (const id of ['0.1', '0.2', '0.3', '0.4']) {
    const lv = editionOfLanguageVersion(id === '0.1' ? '0.9-r1' : id).languageVersion;
    const s = rawSave(lv);
    const r = relabelSave(s, { to: id });
    assert.strictEqual(r.changed, false, `${id}→${id} 应幂等`);
    assert.strictEqual(r.checksumAfter, s.checksum);
    assert.strictEqual(r.save.checksum, s.checksum);
  }

  // 链式 0.2→0.3→0.4 与直达 0.2→0.4 结果一致
  const via = relabelSave(relabelSave(rawSave('0.2'), { to: '0.3' }).save, { to: '0.4' }).save;
  const direct = relabelSave(rawSave('0.2'), { to: '0.4' }).save;
  assert.strictEqual(stable(via), stable(direct), '链式与直达应逐字节一致（canonical 同值）');
  assert.strictEqual(via.checksum, direct.checksum);

  // 入参未被修改
  assert.strictEqual(JSON.stringify(src02), snapshot, 'relabelSave 不得修改入参');
  assert.strictEqual(src02.languageVersion, '0.2');
});

// ---------- T-53-02 拒绝口径 ----------
t('T-53-02/refusals', '拒绝口径：0.1→0.2+ 语义变化档 E_MIGRATION_OP（semanticChange=true）；降级拒绝（semanticChange=false）；未知目标 E_ARG_TYPE；未知源 languageVersion E_SAVE_FORMAT', () => {
  // 0.1 语义变化档：0.2 / 0.3 / 0.4 全部拒绝
  for (const to of ['0.2', '0.3', '0.4']) {
    assert.throws(() => relabelSave(rawSave('0.9-r1'), { to }), (e) => {
      assert.strictEqual(e.code, 'E_MIGRATION_OP');
      assert.strictEqual(e.phase, 'save');
      assert.strictEqual(e.data.from, '0.1');
      assert.strictEqual(e.data.to, to);
      assert.strictEqual(e.data.semanticChange, true);
      assert.strictEqual(e.data.allowed.length, 3);
      assert.ok(/语义变化档/.test(e.message), '0.1 应说明语义变化档');
      return true;
    }, `0.1→${to} 应拒绝`);
  }
  // 降级：全部拒绝
  for (const [fromLv, to] of [['0.4', '0.3'], ['0.4', '0.2'], ['0.4', '0.1'], ['0.3', '0.2'], ['0.3', '0.1'], ['0.2', '0.1']]) {
    assert.throws(() => relabelSave(rawSave(fromLv), { to }), (e) => {
      assert.strictEqual(e.code, 'E_MIGRATION_OP');
      assert.strictEqual(e.phase, 'save');
      assert.strictEqual(e.data.semanticChange, false);
      assert.ok(/降级|仅支持语义未变档升档/.test(e.message));
      return true;
    }, `${fromLv}→${to} 应拒绝`);
  }
  // 未知目标（含缺失）
  for (const to of ['0.5', '9.9', '', undefined, null, 2]) {
    assert.throws(() => relabelSave(rawSave('0.2'), { to }), (e) => e.code === 'E_ARG_TYPE' && e.phase === 'host', `to=${String(to)} 应 E_ARG_TYPE`);
  }
  // 未知源 languageVersion（信封其余合法）
  assert.throws(() => relabelSave(rawSave('9.9'), { to: '0.3' }), (e) => e.code === 'E_SAVE_FORMAT' && e.phase === 'save', '未知源版本应 E_SAVE_FORMAT');
});

// ---------- T-53-03 信封完整性与校验和 ----------
t('T-53-03/envelope-integrity', '信封校验：篡改 checksum → E_SAVE_CHECKSUM；缺字段 → E_SAVE_FORMAT；未知顶层键 → E_SAVE_CONTRACT；坏 JSON → E_SAVE_FORMAT；重标后信封/日志/表不变', () => {
  // 篡改校验和
  const bad = rawSave('0.2'); bad.checksum = 'fnv1a:00000000';
  assert.throws(() => relabelSave(bad, { to: '0.3' }), (e) => e.code === 'E_SAVE_CHECKSUM');
  // 缺 formatVersion（校验先于 checksum 比对）
  const missing = rawSave('0.2'); delete missing.formatVersion;
  assert.throws(() => relabelSave(missing, { to: '0.3' }), (e) => e.code === 'E_SAVE_FORMAT');
  // 未知顶层键
  const extraKey = rawSave('0.2', { extraField: 1 });
  assert.throws(() => relabelSave(extraKey, { to: '0.3' }), (e) => e.code === 'E_SAVE_CONTRACT');
  // 日志结构非法（result 非 committed）
  const badLog = rawSave('0.2', {
    revision: 1,
    actionLog: [{ requestId: 'r1', command: 'x', args: {}, rngDraws: [], diff: [], revisionBefore: 0, revisionAfter: 1, result: 'pending' }],
  });
  assert.throws(() => relabelSave(badLog, { to: '0.3' }), (e) => e.code === 'E_SAVE_CONTRACT');
  // 日志 revision 不连续
  const badRev = rawSave('0.2', {
    revision: 1,
    actionLog: [{ requestId: 'r1', command: 'x', args: {}, rngDraws: [], diff: [], revisionBefore: 1, revisionAfter: 2, result: 'committed' }],
  });
  assert.throws(() => relabelSave(badRev, { to: '0.3' }), (e) => e.code === 'E_SAVE_CONTRACT');
  // parseSave 坏 JSON → E_SAVE_FORMAT
  assert.throws(() => parseSave('{not json'), (e) => e.code === 'E_SAVE_FORMAT');

  // 带日志与多表的合法存档重标后：非信封字段逐字节不变，信封仍合法
  const logged = rawSave('0.3', {
    revision: 1,
    actionLog: [{ requestId: 'r1', command: 'x', args: { a: 1 }, rngDraws: [], diff: [], revisionBefore: 0, revisionAfter: 1, result: 'committed' }],
  });
  const r = relabelSave(logged, { to: '0.4' });
  assert.deepStrictEqual(r.save.tables, logged.tables);
  assert.deepStrictEqual(r.save.rng, logged.rng);
  assert.deepStrictEqual(r.save.actionLog, logged.actionLog);
  assert.strictEqual(r.save.revision, logged.revision);
  validateSaveEnvelope(r.save, { anyLanguage: true });
});

// ---------- T-53-04 CLI 文件级行为 ----------
t('T-53-04/cli-file-relabel', '离线脚本 save-relabel：0.2 存档默认 0.1 load 拒绝（J1）→ --to 0.3 重标 → 0.3 load/replay 通过且步数一致；--to 0.4 load/replay 通过；--out/--in-place/--dry-run；参数与拒绝错误', () => {
  const tmp = makeTmpDir('t53-04');
  try {
    copyVisibilityFixtures(tmp.abs);
    const sys = `${tmp.rel}/hidden.chalk`;
    const sys04 = `${tmp.rel}/hidden04.chalk`;
    const content = `${tmp.rel}/content.chalkc`;
    const s02 = `${tmp.rel}/s02.json`;
    const s03 = `${tmp.rel}/s03.json`;
    const s04 = `${tmp.rel}/s04.json`;

    // 生成 0.2 存档（含一条命令日志）
    const ex = runCli(['execute', '--lang', '0.2', '--system', sys, '--content', content,
      '--command', 'play', '--args', '{"owner":1,"card":101}', '--save-out', s02]);
    assert.strictEqual(ex.status, 0, `execute 应成功: ${ex.stdout}`);
    const origText = read(s02);
    const orig = JSON.parse(origText);
    assert.strictEqual(orig.languageVersion, '0.2');
    assert.strictEqual(orig.actionLog.length, 1);
    assert.strictEqual(orig.revision, 1);

    // J1：默认 0.1 load 拒绝旧档
    const j1 = runCli(['load', '--system', sys, '--content', content, '--save', s02, '--json']);
    assert.strictEqual(j1.status, 1);
    assert.strictEqual(j1.json.code, 'E_SAVE_FORMAT');

    // 0.2 基准 replay
    const rep02 = runCli(['replay', '--lang', '0.2', '--system', sys, '--content', content, '--save', s02, '--json']);
    assert.strictEqual(rep02.status, 0, rep02.stdout);
    assert.strictEqual(rep02.json.data.steps, 1);

    // 重标 0.2 → 0.3（不传 --system/--content；经 --json 检查 13 字段信封）
    const rel3 = runRelabel(['--save', s02, '--to', '0.3', '--out', s03, '--json']);
    assert.strictEqual(rel3.status, 0, rel3.stdout);
    assert.strictEqual(rel3.json.ok, true);
    assert.deepStrictEqual(Object.keys(rel3.json).sort(), ENV_KEYS, '成功信封恰 13 字段');
    const d3 = rel3.json.data;
    assert.strictEqual(d3.changed, true);
    assert.strictEqual(d3.from, '0.2');
    assert.strictEqual(d3.to, '0.3');
    assert.strictEqual(d3.languageVersionBefore, '0.2');
    assert.strictEqual(d3.languageVersionAfter, '0.3');
    assert.strictEqual(d3.dryRun, false);
    assert.strictEqual(d3.written, true);
    assert.strictEqual(d3.inPlace, false);
    assert.strictEqual(d3.checksumBefore, orig.checksum);
    const out3 = JSON.parse(read(s03));
    assert.strictEqual(out3.languageVersion, '0.3');
    assert.strictEqual(out3.checksum, d3.checksumAfter);
    assert.notStrictEqual(out3.checksum, orig.checksum);
    for (const k of ['tables', 'rng', 'revision', 'actionLog', 'systemVersion', 'contentPack', 'schemaVersion', 'format', 'formatVersion']) {
      assert.strictEqual(stable(out3[k]), stable(orig[k]), `${k} 必须保持不变`);
    }
    assert.strictEqual(read(s02), origText, '源文件不得被改写');

    // 0.3 load / replay 通过，步数与 0.2 一致
    const ld3 = runCli(['load', '--lang', '0.3', '--system', sys, '--content', content, '--save', s03, '--json']);
    assert.strictEqual(ld3.status, 0, ld3.stdout);
    assert.deepStrictEqual(ld3.json.data.summary.tables, { Hand: 3 });
    assert.strictEqual(ld3.json.data.summary.actionLogCount, 1);
    const rep3 = runCli(['replay', '--lang', '0.3', '--system', sys, '--content', content, '--save', s03, '--json']);
    assert.strictEqual(rep3.status, 0, rep3.stdout);
    assert.strictEqual(rep3.json.data.steps, rep02.json.data.steps);
    assert.strictEqual(rep3.json.data.revision, rep02.json.data.revision);
    assert.deepStrictEqual(rep3.json.data.rng, rep02.json.data.rng);

    // 0.2 → 0.4 直达；0.4 load（viewer '*' 裁判视角）与 replay 通过
    const rel4 = runRelabel(['--save', s02, '--to', '0.4', '--out', s04, '--json']);
    assert.strictEqual(rel4.status, 0, rel4.stdout);
    assert.strictEqual(JSON.parse(read(s04)).languageVersion, '0.4');
    const ld4 = runCli(['load', '--lang', '0.4', '--viewer', '*', '--system', sys04, '--content', content, '--save', s04, '--json']);
    assert.strictEqual(ld4.status, 0, ld4.stdout);
    assert.deepStrictEqual(ld4.json.data.summary.tables, { Hand: 3 });
    const rep4 = runCli(['replay', '--lang', '0.4', '--system', sys04, '--content', content, '--save', s04, '--json']);
    assert.strictEqual(rep4.status, 0, rep4.stdout);
    assert.strictEqual(rep4.json.data.steps, 1);

    // 人类可读输出
    const human = runRelabel(['--save', s02, '--to', '0.3', '--out', `${tmp.rel}/s03h.json`]);
    assert.strictEqual(human.status, 0);
    assert.ok(human.stdout.includes('relabel: 0.2 -> 0.3'), human.stdout);
    assert.ok(human.stdout.includes('written:'), human.stdout);
    // 同版本：unchanged（重标 0.3 → 0.3 到新文件，不写）
    const same = runRelabel(['--save', s03, '--to', '0.3', '--out', `${tmp.rel}/same.json`, '--json']);
    assert.strictEqual(same.status, 0, same.stdout);
    assert.strictEqual(same.json.data.changed, false);
    assert.strictEqual(same.json.data.written, false);
    assert.ok(!fs.existsSync(path.join(tmp.abs, 'same.json')), '同版本不应写出文件');
    const sameHuman = runRelabel(['--save', s03, '--to', '0.3', '--out', `${tmp.rel}/same.json`]);
    assert.ok(sameHuman.stdout.includes('unchanged:') && sameHuman.stdout.includes('已是 0.3（未写文件）'), sameHuman.stdout);

    // --dry-run：不改写、不产文件
    const dryOut = `${tmp.rel}/dry.json`;
    const dry = runRelabel(['--save', s02, '--to', '0.3', '--out', dryOut, '--dry-run', '--json']);
    assert.strictEqual(dry.status, 0, dry.stdout);
    assert.strictEqual(dry.json.data.dryRun, true);
    assert.strictEqual(dry.json.data.written, false);
    assert.strictEqual(dry.json.data.changed, true);
    assert.ok(!fs.existsSync(path.join(tmp.abs, 'dry.json')), '--dry-run 不得写文件');
    assert.strictEqual(read(s02), origText);
    // --dry-run 可单独使用（不要求 --out / --in-place），不写任何文件
    const dryOnlyJson = runRelabel(['--save', s02, '--to', '0.3', '--dry-run', '--json']);
    assert.strictEqual(dryOnlyJson.status, 0, dryOnlyJson.stdout + dryOnlyJson.stderr);
    assert.strictEqual(dryOnlyJson.json.data.dryRun, true);
    assert.strictEqual(dryOnlyJson.json.data.written, false);
    assert.strictEqual(dryOnlyJson.json.data.outPath, null, '单独 --dry-run 时 outPath 应为 null');
    assert.strictEqual(read(s02), origText);
    const dryOnlyHuman = runRelabel(['--save', s02, '--to', '0.3', '--dry-run']);
    assert.strictEqual(dryOnlyHuman.status, 0, dryOnlyHuman.stdout + dryOnlyHuman.stderr);
    assert.ok(dryOnlyHuman.stdout.includes('dry-run:') && dryOnlyHuman.stdout.includes('未改写'), dryOnlyHuman.stdout);
    // 非 --json 错误写 stderr（stdout 不混入错误文本）；--json 错误仍为 stdout 的 13 字段信封
    const errHuman = runRelabel(['--save', s02, '--out', `${tmp.rel}/x.json`]);
    assert.strictEqual(errHuman.status, 1, '缺 --to 应退出 1');
    assert.ok(errHuman.stderr.includes('ERROR E_ARG_TYPE:'), `人类可读错误应写 stderr: ${errHuman.stderr}`);
    assert.strictEqual(errHuman.stdout.trim(), '', `人类可读错误不应写 stdout: ${errHuman.stdout}`);
    const errJson = runRelabel(['--save', s02, '--out', `${tmp.rel}/x.json`, '--json']);
    assert.strictEqual(errJson.status, 1);
    assert.deepStrictEqual(Object.keys(errJson.json).sort(), ENV_KEYS, '--json 错误仍为 13 字段信封');
    assert.strictEqual(errJson.stderr.trim(), '', '--json 错误不应写 stderr');

    // --in-place：覆写自身
    const ipPath = path.join(tmp.abs, 'ip.json');
    fs.copyFileSync(path.join(tmp.abs, 's02.json'), ipPath);
    const ip = runRelabel(['--save', `${tmp.rel}/ip.json`, '--to', '0.4', '--in-place', '--json']);
    assert.strictEqual(ip.status, 0, ip.stdout);
    assert.strictEqual(ip.json.data.inPlace, true);
    assert.strictEqual(ip.json.data.written, true);
    assert.strictEqual(JSON.parse(fs.readFileSync(ipPath, 'utf8')).languageVersion, '0.4');

    // 参数与拒绝错误
    const argCases = [
      [['--save', s02, '--out', `${tmp.rel}/x.json`], 'E_ARG_TYPE'], // 缺 --to
      [['--to', '0.3', '--out', `${tmp.rel}/x.json`], 'E_ARG_TYPE'], // 缺 --save
      [['--save', s02, '--to', '0.3'], 'E_ARG_TYPE'], // 缺 --out/--in-place
      [['--save', s02, '--to', '0.3', '--out', `${tmp.rel}/x.json`, '--in-place'], 'E_ARG_TYPE'], // 冲突
      [['--save', s02, '--to', '0.5', '--out', `${tmp.rel}/x.json`], 'E_ARG_TYPE'], // 未知目标
      [['--save', `${tmp.rel}/nope.json`, '--to', '0.3', '--out', `${tmp.rel}/x.json`], 'E_ARG_TYPE'], // 不存在
    ];
    for (const [args, code] of argCases) {
      const r = runRelabel(args.concat(['--json']));
      assert.strictEqual(r.status, 1, `${args.join(' ')} 应失败: ${r.stdout}`);
      assert.strictEqual(r.json.code, code, `${args.join(' ')} 应 ${code}`);
      assert.deepStrictEqual(Object.keys(r.json).sort(), ENV_KEYS, '错误信封恰 13 字段');
    }
    // 0.1 存档拒绝重标 0.2（语义变化档）
    const s01 = `${tmp.rel}/s01.json`;
    const mk01 = runCli(['save', '--system', sys, '--content', content, '--out', s01], { env: { CHALK_LANG: '0.1' } });
    assert.strictEqual(mk01.status, 0, mk01.stdout);
    assert.strictEqual(JSON.parse(read(s01)).languageVersion, '0.9-r1');
    const ref = runRelabel(['--save', s01, '--to', '0.2', '--out', `${tmp.rel}/s01to02.json`, '--json']);
    assert.strictEqual(ref.status, 1, ref.stdout);
    assert.strictEqual(ref.json.code, 'E_MIGRATION_OP');
    assert.strictEqual(ref.json.phase, 'save');
    assert.strictEqual(ref.json.data.semanticChange, true);
    assert.ok(!fs.existsSync(path.join(tmp.abs, 's01to02.json')), '拒绝时不得写出文件');
    // 重标不受当前 --lang / CHALK_LANG 影响
    const envR = runRelabel(['--save', s02, '--to', '0.3', '--out', `${tmp.rel}/env.json`, '--json'], { env: { CHALK_LANG: '0.4' } });
    assert.strictEqual(envR.status, 0, envR.stdout);
    assert.strictEqual(JSON.parse(read(`${tmp.rel}/env.json`)).languageVersion, '0.3');
    const langR = runRelabel(['--save', s02, '--to', '0.4', '--out', `${tmp.rel}/lang.json`, '--json'], { env: { CHALK_LANG: '0.3' } });
    assert.strictEqual(langR.status, 0, langR.stdout);
    // 绝对路径同样可用
    const absR = runRelabel(['--save', path.join(tmp.abs, 's02.json'), '--to', '0.3', '--out', path.join(tmp.abs, 'abs.json'), '--json']);
    assert.strictEqual(absR.status, 0, absR.stdout);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(tmp.abs, 'abs.json'), 'utf8')).languageVersion, '0.3');
    // --help 用法与未知参数
    const help = runRelabel(['--help']);
    assert.strictEqual(help.status, 0, help.stdout);
    assert.ok(help.stdout.includes('--to') && help.stdout.includes('J3'), help.stdout);
    const unknown = runRelabel(['bogus']);
    assert.strictEqual(unknown.status, 1, unknown.stdout + unknown.stderr);
    assert.ok(unknown.stderr.includes('E_ARG_TYPE'), `人类可读错误应写 stderr: ${unknown.stderr}`);
    assert.strictEqual(unknown.stdout.trim(), '', 'unknown 参数不应写 stdout');
    assert.ok(help.stdout.includes('--dry-run') && help.stdout.includes('不是沙箱'), `--help 应说明 --dry-run 与 --root 口径: ${help.stdout}`);
  } finally {
    removeTmpDir(tmp);
  }
});

// ---------- T-53-05 链式、拒绝不改文件与信封 ----------
t('T-53-05/chain-and-file-io', '文件级链式 0.2→0.3→0.4 与直达 0.2→0.4 校验和一致；降级拒绝且不写文件；relabelSaveFile 纯函数式路径与校验和可复算', () => {
  const tmp = makeTmpDir('t53-05');
  try {
    const s02 = path.join(tmp.abs, 's02.json');
    const base = rawSave('0.2', { revision: 0 });
    fs.writeFileSync(s02, JSON.stringify(base), 'utf8');
    const rel = (p) => `${tmp.rel}/${p}`;

    const r3 = relabelSaveFile({ rootDir: ROOT, savePath: rel('s02.json'), to: '0.3', outPath: rel('s03.json') });
    assert.strictEqual(r3.changed, true);
    assert.strictEqual(r3.written, true);
    const r4 = relabelSaveFile({ rootDir: ROOT, savePath: rel('s03.json'), to: '0.4', outPath: rel('s04chain.json') });
    assert.strictEqual(r4.changed, true);
    const d4 = relabelSaveFile({ rootDir: ROOT, savePath: rel('s02.json'), to: '0.4', outPath: rel('s04direct.json') });
    assert.strictEqual(r4.checksumAfter, d4.checksumAfter, '链式与直达校验和应一致');
    assert.strictEqual(read(rel('s04chain.json')), read(rel('s04direct.json')), '链式与直达输出应逐字节一致');

    // 校验和可由文件内容复算
    const doc = JSON.parse(read(rel('s04chain.json')));
    const body = Object.assign({}, doc); delete body.checksum;
    assert.strictEqual(doc.checksum, checksumOf(body));
    validateSaveEnvelope(doc, { anyLanguage: true });

    // 降级拒绝且不写文件
    assert.throws(
      () => relabelSaveFile({ rootDir: ROOT, savePath: rel('s04chain.json'), to: '0.3', outPath: rel('down.json') }),
      (e) => e.code === 'E_MIGRATION_OP',
    );
    assert.ok(!fs.existsSync(path.join(tmp.abs, 'down.json')));
    // 坏 JSON 文件 → E_SAVE_FORMAT
    fs.writeFileSync(path.join(tmp.abs, 'bad.json'), '{oops', 'utf8');
    assert.throws(
      () => relabelSaveFile({ rootDir: ROOT, savePath: rel('bad.json'), to: '0.3', outPath: rel('x.json') }),
      (e) => e.code === 'E_SAVE_FORMAT',
    );
  } finally {
    removeTmpDir(tmp);
  }
});

// ---------- T-53-06 不变量 ----------
t('T-53-06/invariants', '不变量：API 1.0；Host 方法仍 21（无 save.relabel）；错误码表仍 104；lang 列表不变；relabel 不改 active lang；13 字段信封', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21, 'Host 方法仍应为 21（离线工具不新增方法）');
  assert.ok(!METHODS.includes('save.relabel'), 'save.relabel 不应是 Host 方法');
  const codeRows = (read('docs/ERROR-CODES.md').match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
  assert.strictEqual(codeRows, 104, `错误码表应保持 104 行，实际 ${codeRows}`);
  lang.reset();
  assert.deepStrictEqual(lang.list().slice().sort(), ['0.1', '0.2', '0.3', '0.4', '0.5']);
  assert.strictEqual(lang.DEFAULT_EDITION, '0.4');
  // relabel 不影响当前语言版本
  lang.reset();
  relabelSave(rawSave('0.2'), { to: '0.4' });
  assert.strictEqual(lang.id(), '0.4', 'relabel 不得改动当前语言版本（默认 0.4）');
  lang.reset();
});

// ---------- T-53-07 文档与证据 ----------
t('T-53-07/docs-evidence', '文档与证据：18 号设计书、ROADMAP RM-52/R5-3、DEC-16 落地、VERSIONING、RELEASE-NOTES-v0.4、tests-r5/README、GOALS、docs/0.2/README、docs/README、rm52-summary.json/rm52-suite.txt 在位', () => {
  const doc18 = read('docs/0.2/18-R5-SAVE-RELABEL.md');
  for (const kw of ['RM-52', 'J3', 'DEC-16', 'R5-3', '0.2 → 0.3', '0.3 → 0.4', 'E_MIGRATION_OP', 'T-53-01', 'T-53-07', 'scripts/save-relabel.js']) {
    assert.ok(doc18.includes(kw), `18 号设计书应含 ${kw}`);
  }
  const roadmap = read('docs/0.2/10-ROADMAP.md');
  for (const kw of ['RM-52', 'R5-3', 'relabel', '18']) {
    assert.ok(roadmap.includes(kw), `ROADMAP 应含 ${kw}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  assert.ok(dec.includes('RM-52') && dec.includes('R5-3'), 'DECISIONS 应记 RM-52/R5-3 落地');
  const versioning = read('docs/VERSIONING.md');
  for (const kw of ['J3', 'RM-52', 'relabel']) {
    assert.ok(versioning.includes(kw), `VERSIONING 应含 ${kw}`);
  }
  const release = read('docs/RELEASE-NOTES-v0.4.md');
  assert.ok(release.includes('RM-52') && release.includes('18-R5-SAVE-RELABEL'), 'RELEASE-NOTES-v0.4 应指向 18 号设计书');
  const tReadme = read('tests-r5/README.md');
  assert.ok(tReadme.includes('T-53-01') && tReadme.includes('T-53-07'), 'tests-r5/README 应列 T-53-01…07');
  const goals = read('docs/CHALK-0.2-GOALS.md');
  assert.ok(goals.includes('RM-52') || goals.includes('R5-3'), 'GOALS 应记 R5-3/RM-52');
  assert.ok(read('docs/0.2/README.md').includes('R5-3') || read('docs/0.2/README.md').includes('RM-52'), 'docs/0.2/README 应记 R5-3/RM-52');
  assert.ok(read('docs/README.md').includes('R5-3') || read('docs/README.md').includes('RM-52'), 'docs/README 应记 R5-3/RM-52');
  const dataReadme = read('docs/0.2/data/r5/README.md');
  assert.ok(dataReadme.includes('RM-52') && dataReadme.includes('rm52-summary.json') && dataReadme.includes('T-53'), 'data/r5/README 应记 RM-52/T-53');

  const summary = JSON.parse(read('docs/0.2/data/r5/rm52-summary.json'));
  assert.strictEqual(summary.stage, 'R5-3');
  assert.strictEqual(summary.cases.total, 7);
  assert.strictEqual(summary.cases.passed, 7);
  assert.strictEqual(summary.cases.failed, 0);
  assert.deepStrictEqual(summary.cases.ids, Array.from({ length: 7 }, (_, i) => `T-53-${String(i + 1).padStart(2, '0')}`));
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/0.2/data/r5/rm52-suite.txt')), 'rm52-suite.txt 应在位');
  assert.strictEqual(EQUIVALENT_TRANSITIONS.length, 3);
});

async function run() {
  const results = [];
  for (const tc of TESTS) {
    try {
      lang.reset();
      await tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: e && e.message ? e.message : String(e) });
    } finally {
      lang.reset();
    }
  }
  return results;
}

module.exports = { run, TESTS };
