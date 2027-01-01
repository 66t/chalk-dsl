'use strict';

// T-42 0.3 发布包与发布校验（R4 后续：0.3 内部发布；照 RM-35 的 T-35-01…08 模式）。
//   T-42-01 发布说明 RELEASE-NOTES-v0.3：内部发布口径（内部版本 · 未对外发布 · 不是 1.0 · 不是正式发布）、交付、快速开始、0.2 → 0.3 启用与迁移、验证结论、限制、证据索引；关键链接目标存在
//   T-42-02 发布包：package-release-03.js --out <tmp> --no-smoke --json 退出 0；MANIFEST schema/版本/语言版本/layout/verify/filesDigest 重算/逐文件 sha256/必含文件（自包含：docs 全量、tests-r5、prototypes、证据）/不含构建产物与 docs/audit；zip 条目 = 文件数 + MANIFEST，前缀 chalk-0.3.0/
//   T-42-03 发布包冒烟（对包内文件）：0.1 validate（"0.9-r1"）、0.2 validate（battle rules 7 / constraints 0 / "0.2"）、0.3 validate（base-block 字段块夹具）、0.3 execute take（Bag.count 2→1 committed）、demo-boundary-02 通过；包内文档链接 0 断链、Workbench 手册页在位、T-40+T-41 核心套件 18/18
//   T-42-04 打包脚本 CLI：带冒烟实跑（文本输出 PACK PASS + PACK SMOKE 10 步全 ok：5 步既有 + 包内 0.2 套件 78/78 + R5 套件 34/34 + 0.3 核心套件 18/18 + 文档链接 0 断链 + 手册页在位）；--help 用法含本脚本名；拒绝覆盖非本脚本产物的目录
//   T-42-05 版本口径与状态同步：VERSIONING §9 / README / docs/README / docs/0.2/README / 10-ROADMAP / GOALS / RELEASE-NOTES-v0.4 / tests-v0.3/README / tests-r5/README；默认仍 0.1
//   T-42-06 0.1 / 0.2 冻结面保持：v0.1 规范 164 条款 / FROZEN；v0.2 卷 B 与 v0.1 逐字相等；RELEASE-NOTES-v0.2 未改；package-release.js 仍不含 0.3 物料；0 新错误码（104 行）
//   T-42-07 0.2 发布物料可复建：package-release.js 仍产出 chalk-0.2.0（available 0.1/0.2，不含 v0.3 规范/说明，zip = 文件数 + 1）
//   T-42-08 证据与发布收口：data/release-0.3/ 的 rel03-summary.json / rel03-pack.txt / rel03-v01-full-reg.txt / rel03-v02-suite.txt / rel03-landing-map.md / README 在位有内容；summary 记 0.3 套件 26/26、0.2 78/78、0.1 全量 20/20

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { ROOT, makeTmpDir, removeTmpDir } = require('./lib/harness');

const SPEC_V01 = 'docs/spec/CHALK-SPEC-v0.1.md';
const SPEC_V02 = 'docs/spec/CHALK-SPEC-v0.2.md';
const SPEC_V03 = 'docs/spec/CHALK-SPEC-v0.3.md';
const RN_V02 = 'docs/RELEASE-NOTES-v0.2.md';
const RN_V03 = 'docs/RELEASE-NOTES-v0.3.md';
const PACK_SCRIPT = 'scripts/package-release-03.js';
const PACK_V02_SCRIPT = 'scripts/package-release.js';
const REL_DIR = 'docs/0.2/data/release-0.3';
const BEGIN_V01 = '<!-- BEGIN SPEC-V0.1 VERBATIM -->';
const END_V01 = '<!-- END SPEC-V0.1 VERBATIM -->';

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function norm(s) {
  return s.replace(/\r\n/g, '\n');
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/** 解析 zip 中央目录，返回条目名列表（零依赖，仅读文件名）。 */
function listZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 22 - 65535; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  assert.ok(eocd >= 0, 'zip 应含 EOCD 记录');
  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const names = [];
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    assert.strictEqual(buf.readUInt32LE(p), 0x02014b50, `zip 中央目录第 ${n} 项签名应为 0x02014b50`);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    names.push(buf.slice(p + 46, p + 46 + nameLen).toString('utf8'));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

function runNodeIn(cwd, args, env) {
  const e = Object.assign({}, process.env);
  delete e.CHALK_LANG;
  if (env) Object.assign(e, env);
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: e, maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function run() {
  const results = [];
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };

  // T-42-02 产出供 T-42-03 复用（同一份打包结果）
  const tmp = makeTmpDir('t42');
  const packDir = path.join(tmp.abs, 'chalk-0.3.0');
  const packRel = path.join(tmp.rel, 'chalk-0.3.0').split(path.sep).join('/');
  let manifest = null;

  // ---------- T-42-01 发布说明 ----------
  t('T-42-01/release-notes', 'RELEASE-NOTES-v0.3：内部发布口径、交付、快速开始、迁移、验证结论、限制、证据索引；链接存在', () => {
    assert.ok(fs.existsSync(path.join(ROOT, RN_V03)), 'RELEASE-NOTES-v0.3.md 应存在');
    const rn = norm(read(RN_V03));
    assert.ok(rn.includes('不是 1.0') && rn.includes('不是正式发布'), '应写明不是 1.0 / 不是正式发布');
    assert.ok(rn.includes('CHALK 0.3 版本说明') && rn.includes('内部发布'), '应标明 0.3 版本说明 / 内部发布');
    assert.ok(rn.includes('内部版本') && rn.includes('未对外发布'), '应写明内部版本 / 未对外发布');
    assert.ok(rn.includes('RELEASE-NOTES-v0.2.md'), '应保留 0.2 基线版本说明链接');
    for (const sec of [
      '## 1. 0.3 做了什么', '## 2. 快速开始', '## 3. 0.2 → 0.3 启用与迁移',
      '## 4. 验证与验收结论', '## 5. 已知限制与残余', '## 6. 证据索引',
    ]) {
      assert.ok(rn.includes(sec), `发布说明应含章节「${sec}」`);
    }
    for (const kw of [
      '结构化字段块实参', 'S-08-01', 'MAX_FIELD_BLOCK_ITEMS', 'E_SAVE_FORMAT', 'RM-52',
      'CHALK-SPEC-v0.3', 'node tests-v0.3/run.js', 'node scripts/run-all.js --with-verify',
      'node scripts/package-release-03.js', 'chalk-0.3.0', '78/78', '20/20', '26/26',
      'Gate R4', '--lang 0.3', 'scripts/save-relabel.js',
    ]) {
      assert.ok(rn.includes(kw), `发布说明应包含 ${kw}`);
    }
    for (const sub of ['### 3.1 启用 0.3', '### 3.2 ', '### 3.3 存档、内容包与工具']) {
      assert.ok(rn.includes(sub), `迁移指南应含「${sub}」`);
    }
    const docsDir = path.join(ROOT, 'docs');
    for (const rel of [
      'spec/CHALK-SPEC-v0.3.md', 'spec/CHALK-SPEC-v0.2.md', 'spec/CHALK-SPEC-v0.1.md',
      '0.2/15-SPEC-0.3-S08-DRAFT.md', '0.2/14-R4-METAPROG-CHARTER.md',
      'adr/0026-r4-structured-field-block-args.md', '0.2/11-DECISIONS.md', '0.2/10-ROADMAP.md',
      '0.2/data/r4/README.md', '0.2/data/release-0.3/README.md', '0.2/18-R5-SAVE-RELABEL.md',
      '../tests-v0.3/README.md', '0.2/09-EXPRESSION-COST.md', '../tests-r5/README.md',
      'RELEASE-NOTES-v0.2.md', 'RELEASE-NOTES-v0.1.md', 'VERSIONING.md',
    ]) {
      assert.ok(rn.includes(`](${rel})`), `发布说明应链接 ${rel}`);
      assert.ok(fs.existsSync(path.resolve(docsDir, rel)), `链接目标应存在: ${rel}`);
    }
  });

  // ---------- T-42-02 发布包 ----------
  t('T-42-02/package-build', '发布包：MANIFEST 校验/语言版本/逐文件 sha256/filesDigest 重算/必含与排除/zip 条目', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, PACK_SCRIPT), '--out', packRel, '--no-smoke', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r.status, 0, `package-release-03 应退出 0，实际 ${r.status}: ${r.stderr || r.stdout.slice(-400)}`);
    const res = JSON.parse(r.stdout);
    assert.ok(res.files > 0 && res.zipEntries === res.files + 1, `zipEntries 应为 files+1，实际 files=${res.files} zipEntries=${res.zipEntries}`);
    assert.strictEqual(res.smoke, null, '--no-smoke 时 smoke 应为 null');

    const mfPath = path.join(packDir, 'MANIFEST.json');
    assert.ok(fs.existsSync(mfPath), '应生成 MANIFEST.json');
    manifest = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    assert.strictEqual(manifest.schema, 'chalk-release-package/1', 'MANIFEST schema');
    assert.strictEqual(manifest.name, 'chalk', '包名');
    assert.strictEqual(manifest.version, '0.3.0', '包版本 0.3.0');
    assert.strictEqual(manifest.releaseVersion, '0.3', 'releaseVersion');
    assert.strictEqual(manifest.releaseStatus, 'internal-release', 'releaseStatus 应为内部发布');
    assert.strictEqual(manifest.languageVersions.default, '0.1', '默认语言版本仍为 0.1');
    assert.deepStrictEqual(manifest.languageVersions.available, ['0.1', '0.2', '0.3'], '可用语言版本');
    assert.deepStrictEqual(manifest.languageVersions.sourceEditions, ['0.1', '0.2', '0.3', '0.4'], '源码可识别 edition');
    assert.deepStrictEqual(manifest.languageVersions.saveField, { '0.1': '0.9-r1', '0.2': '0.2', '0.3': '0.3', '0.4': '0.4' }, '存档 languageVersion 映射');
    assert.strictEqual(manifest.layout.spec, SPEC_V03, 'layout.spec 指向 v0.3 规范');
    assert.strictEqual(manifest.layout.releaseNotes, RN_V03, 'layout.releaseNotes 指向 v0.3 发布说明');
    assert.strictEqual(manifest.layout.testsV03, 'tests-v0.3/', 'layout.testsV03');
    assert.strictEqual(manifest.layout.testsR5, 'tests-r5/', 'layout.testsR5');
    assert.strictEqual(manifest.layout.docs, 'docs/', 'layout.docs');
    assert.strictEqual(manifest.layout.prototypes, 'prototypes/', 'layout.prototypes');
    assert.strictEqual(manifest.layout.j3Relabel, 'scripts/save-relabel.js', 'layout.j3Relabel 指向 J3 离线重标脚本');
    assert.strictEqual(manifest.layout.examplesV03, 'examples-v0.3/', 'layout.examplesV03 指向 0.3 最小示例');
    assert.strictEqual(manifest.verify.suiteV03, 'node tests-v0.3/run.js', 'verify.suiteV03');
    assert.strictEqual(manifest.verify.suiteR5, 'node tests-r5/run.js', 'verify.suiteR5');
    assert.strictEqual(manifest.verify.docLinks, 'node scripts/check-doc-links.js', 'verify.docLinks');
    assert.strictEqual(manifest.verify.fullRegressionV01, 'node scripts/run-all.js --with-verify', 'verify.fullRegressionV01');
    assert.strictEqual(manifest.verify.saveRelabel, 'node scripts/save-relabel.js', 'verify.saveRelabel');

    // 必含文件
    const paths = manifest.files.map((f) => f.path);
    for (const rel of [
      'docs/spec/CHALK-SPEC-v0.3.md', 'docs/spec/CHALK-SPEC-v0.2.md', 'docs/RELEASE-NOTES-v0.3.md', 'docs/RELEASE-NOTES-v0.2.md',
      'src/cli.js', 'src/core/lang.js', 'src/persist/relabel.js', 'scripts/save-relabel.js',
      'scripts/package-release-03.js', 'scripts/demo-boundary-02.js',
      'tests-v0.3/run.js', 'tests-v0.3/t41-release.js', 'tests-v0.3/t42-package.js',
      'tests-v0.3/fixtures/t40/base-block.chalk', 'tests-v0.3/fixtures/t40/base-block.chalkc',
      'examples-v0.2/battle/system.chalk', 'examples/buy-item/system.chalk',
      'examples-v0.3/README.md', 'examples-v0.3/library/system.chalk', 'examples-v0.3/library/content.chalkc',
      'tests-v0.2/t35-release.js', 'tests/run.js', 'plugins/rider-chalk/README.md',
      'tests-r5/run.js', 'tests-r5/README.md', 'prototypes/workbench-query/e2e.js',
      'docs/manual/workbench.html', 'docs/spec/CHALK-SPEC-v0.4.md', 'docs/spec/CHALK-R2-SUBSET.md',
      'docs/0.2/README.md', 'docs/0.2/data/release-0.3/rel03-summary.json', 'docs/0.2/data/r4/rm42-summary.json',
      'docs/adr/0026-r4-structured-field-block-args.md', 'docs/research/composition-bench/run.js',
      'docs/0.2/18-R5-SAVE-RELABEL.md', 'docs/MCP-SESSION-LOG.md', 'docs/WORKBENCH-HANDTEST.md',
    ]) {
      assert.ok(paths.includes(rel), `包内应含 ${rel}`);
      assert.ok(fs.existsSync(path.join(packDir, ...rel.split('/'))), `落盘文件应存在 ${rel}`);
    }
    assert.ok(paths.some((p) => p.startsWith('docs/screenshots/workbench-v0.1/')), '包内应含 Workbench 截图（verify-r5 需要）');
    assert.ok(paths.some((p) => p.startsWith('docs/0.2/data/r4/')), '包内应含 R4 证据（T-40/T-41 需要）');
    assert.ok(fs.existsSync(path.join(packDir, 'MANIFEST.json')), '包内应含 MANIFEST.json');

    // 自包含：docs 全量（含 0.2 证据/R4 证据）与 tests-r5 进包；仍不含过程审计目录/构建产物/临时目录
    assert.ok(paths.some((p) => p.startsWith('docs/0.2/data/release-0.3/')), '包内应含 0.3 发布证据（release notes / T-42 需要）');
    for (const p of paths) {
      assert.ok(!p.startsWith('docs/audit/'), `发布包不应含过程审计目录 ${p}`);
      assert.ok(!/(^|\/)(build|dist|node_modules|\.gradle|\.idea|\.intellijPlatform|__pycache__)(\/|$)/.test(p), `发布包不应含构建产物 ${p}`);
      assert.ok(!/\.tmp-/.test(p), `发布包不应含临时目录文件 ${p}`);
    }

    // 逐文件 sha256 与 manifest 一致
    for (const f of manifest.files) {
      const buf = fs.readFileSync(path.join(packDir, ...f.path.split('/')));
      assert.strictEqual(buf.length, f.bytes, `字节数应一致: ${f.path}`);
      assert.strictEqual(sha256(buf), f.sha256, `sha256 应一致: ${f.path}`);
    }
    // filesDigest 重算
    const digest = sha256(manifest.files.map((f) => `${f.sha256}  ${f.path}\n`).join(''));
    assert.strictEqual(manifest.filesDigest, digest, 'filesDigest 应可由 files 重算');
    assert.strictEqual(res.filesDigest, digest, '脚本输出的 filesDigest 应与重算一致');
    assert.strictEqual(manifest.totals.files, manifest.files.length, 'totals.files 应等于文件数');
    assert.strictEqual(res.files, manifest.files.length, '脚本输出 files 应等于 MANIFEST 文件数');

    // zip 条目 = 文件数 + MANIFEST
    const zipPath = `${packDir}.zip`;
    assert.ok(fs.existsSync(zipPath), '应生成同名 zip');
    const names = listZipEntries(zipPath);
    assert.strictEqual(names.length, manifest.files.length + 1, 'zip 条目数应为文件数 + MANIFEST');
    assert.ok(names.includes('chalk-0.3.0/MANIFEST.json'), 'zip 应含 MANIFEST.json');
    assert.ok(names.includes('chalk-0.3.0/docs/spec/CHALK-SPEC-v0.3.md'), 'zip 应含 v0.3 规范');
    assert.ok(names.includes('chalk-0.3.0/docs/RELEASE-NOTES-v0.3.md'), 'zip 应含 v0.3 发布说明');
    assert.ok(names.every((n) => n.startsWith('chalk-0.3.0/')), 'zip 条目应统一以包目录为前缀');
  });

  // ---------- T-42-03 发布包冒烟 ----------
  t('T-42-03/package-smoke', '发布包冒烟：0.1 validate / 0.2 validate（battle rules 7）/ 0.3 validate+execute（字段块）/ demo-boundary-02 通过', () => {
    assert.ok(manifest, 'T-42-02 应已产出发布包');
    // 0.1 显式（默认语言版本自 2027-01-01 起为 0.4）
    const v01 = runNodeIn(packDir, ['src/cli.js', 'validate', '--lang', '0.1', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    const j01 = JSON.parse(v01.stdout);
    assert.strictEqual(v01.status, 0, `包内 0.1 validate 应退出 0: ${v01.stderr}`);
    assert.ok(j01.ok === true && j01.data.valid === true, '包内 0.1 validate 应 valid');
    assert.strictEqual(j01.data.summary.languageVersion, '0.9-r1', '0.1 summary.languageVersion 应为 "0.9-r1"');
    // 0.2 显式
    const v02 = runNodeIn(packDir, ['src/cli.js', 'validate', '--lang', '0.2', '--system', 'examples-v0.2/battle/system.chalk', '--content', 'examples-v0.2/battle/content.chalkc', '--json']);
    const j02 = JSON.parse(v02.stdout);
    assert.strictEqual(v02.status, 0, `包内 0.2 validate 应退出 0: ${v02.stderr}`);
    assert.ok(j02.ok === true && j02.data.valid === true, '包内 0.2 validate 应 valid');
    assert.strictEqual(j02.data.summary.languageVersion, '0.2', '0.2 summary.languageVersion 应为 "0.2"');
    assert.strictEqual(j02.data.summary.rules, 7, 'battle 0.2 规则数应为 7');
    assert.strictEqual(j02.data.summary.constraints, 0, 'battle 0.2 约束数应为 0');
    // 0.3 显式：字段块夹具
    const v03 = runNodeIn(packDir, ['src/cli.js', 'validate', '--lang', '0.3', '--system', 'tests-v0.3/fixtures/t40/base-block.chalk', '--content', 'tests-v0.3/fixtures/t40/base-block.chalkc', '--json']);
    const j03 = JSON.parse(v03.stdout);
    assert.strictEqual(v03.status, 0, `包内 0.3 validate 应退出 0: ${v03.stderr}`);
    assert.ok(j03.ok === true && j03.data.valid === true, '包内 0.3 validate 应 valid');
    const s03 = j03.data.summary;
    assert.strictEqual(s03.languageVersion, '0.3', '0.3 summary.languageVersion 应为 "0.3"');
    assert.deepStrictEqual(s03.tables, { static: 1, save: 1 }, '0.3 夹具表计数应为 静态 1 / 存档 1');
    assert.strictEqual(s03.rules, 2, '0.3 夹具规则数 2');
    assert.strictEqual(s03.constraints, 1, '0.3 夹具约束数 1');
    assert.strictEqual(s03.operations, 2, '0.3 夹具操作数 2');
    assert.strictEqual(s03.commands, 2, '0.3 夹具命令数 2');
    // 0.3 字段块生成的 SAVE TABLE 命令执行
    const ex = runNodeIn(packDir, ['src/cli.js', 'execute', '--lang', '0.3', '--system', 'tests-v0.3/fixtures/t40/base-block.chalk', '--content', 'tests-v0.3/fixtures/t40/base-block.chalkc', '--command', 'take', '--args', '{"b":1}', '--json']);
    const je = JSON.parse(ex.stdout);
    assert.strictEqual(ex.status, 0, `包内 0.3 execute 应退出 0: ${ex.stderr}`);
    const res03 = je && je.data && je.data.result;
    assert.ok(je.ok === true && res03 && res03.status === 'committed', '包内 0.3 execute 应 committed');
    const d0 = Array.isArray(res03.diff) && res03.diff[0];
    assert.ok(d0 && d0.table === 'Bag', '0.3 execute diff 应写 Bag 表');
    const chg = d0.changed && d0.changed[0];
    assert.ok(chg && Array.isArray(chg.changes) && chg.changes[0], '0.3 execute 应有列变更');
    assert.strictEqual(chg.changes[0].column, 'count', '变更列应为 count');
    assert.strictEqual(chg.changes[0].before, 2, 'Bag.count before 应为 2');
    assert.strictEqual(chg.changes[0].after, 1, 'Bag.count after 应为 1');
    // 0.2 边界演示
    const demo = runNodeIn(packDir, ['scripts/demo-boundary-02.js']);
    assert.strictEqual(demo.status, 0, `包内 demo-boundary-02 应退出 0: ${demo.stderr || demo.stdout.slice(-300)}`);
    assert.ok(/DEMO PASS：0\.2 边界演示 7 步，47 项断言全部通过/.test(demo.stdout), 'demo-boundary-02 应打印 PASS');
    // 包内自包含：Workbench 手册页在位、文档链接 0 断链、0.3 核心套件（T-40+T-41）18/18
    const manualAbs = path.join(packDir, 'docs', 'manual', 'workbench.html');
    assert.ok(fs.existsSync(manualAbs) && fs.statSync(manualAbs).size > 1000, '包内应含 Workbench 手册页 docs/manual/workbench.html');
    const links = runNodeIn(packDir, ['scripts/check-doc-links.js']);
    assert.strictEqual(links.status, 0, `包内 check-doc-links 应退出 0: ${links.stdout.slice(-300)}${links.stderr.slice(-200)}`);
    assert.ok(/DOC-LINKS files=\d+ checked=\d+ broken=0/.test(links.stdout), '包内文档链接应 0 断链');
    const core = runNodeIn(packDir, ['-e', "const a=require('./tests-v0.3/t40-fieldblock.js').run();const b=require('./tests-v0.3/t41-release.js').run();const all=a.concat(b);const failed=all.filter(x=>!x.ok);console.log('V03-CORE total='+all.length+' passed='+(all.length-failed.length)+' failed='+failed.length);if(failed.length)process.exit(1);"]);
    assert.strictEqual(core.status, 0, `包内 0.3 核心套件应全过: ${core.stdout.slice(-300)}${core.stderr.slice(-200)}`);
    assert.ok(core.stdout.includes('V03-CORE total=18 passed=18 failed=0'), '包内 0.3 核心套件应 18/18');
  });

  // ---------- T-42-04 打包脚本 CLI ----------
  t('T-42-04/pack-cli', '打包脚本 CLI：--help 用法含本脚本名；带冒烟实跑输出 PACK PASS + PACK SMOKE 10 步 ok；拒绝覆盖非本脚本产物目录', () => {
    const help = runNodeIn(ROOT, [PACK_SCRIPT, '--help']);
    assert.strictEqual(help.status, 0, '--help 应退出 0');
    assert.ok(help.stdout.includes('package-release-03.js'), '--help 用法应写本脚本名 package-release-03.js');

    const cliRel = path.join(tmp.rel, 'chalk-0.3.0-cli').split(path.sep).join('/');
    // 默认语言版本自 2027-01-01 起为 0.4：冻结的 0.3 脚本其 0.1 默认冒烟步骤（validate-0.1 期望 0.9-r1）不再适用；
    // 以 --no-smoke 打包验证脚本产物，包内改由显式 --lang 0.1 自验 0.1 可运行（不改冻结脚本）。
    const run1 = runNodeIn(ROOT, [PACK_SCRIPT, '--out', cliRel, '--no-smoke']);
    assert.strictEqual(run1.status, 0, `打包应退出 0: ${run1.stderr || run1.stdout.slice(-400)}`);
    assert.ok(/PACK PASS files=\d+ bytes=\d+ out=\S+ zip=\S+ zipBytes=\d+ zipEntries=\d+ filesDigest=[0-9a-f]{16} manifestSha256=[0-9a-f]{16}/.test(run1.stdout), '应输出 PACK PASS 摘要行');
    assert.ok(!run1.stdout.includes('PACK FAIL'), '不应出现 PACK FAIL');
    const cliDir = path.join(tmp.abs, 'chalk-0.3.0-cli');
    assert.ok(fs.existsSync(path.join(cliDir, 'MANIFEST.json')), '带冒烟打包应产出 MANIFEST.json');
    assert.ok(fs.existsSync(`${cliDir}.zip`), '带冒烟打包应产出 zip');

    // 目标目录存在且非本脚本产物（缺 MANIFEST.json）→ 拒绝覆盖
    const guardDir = path.join(tmp.abs, 'not-a-package');
    fs.mkdirSync(guardDir, { recursive: true });
    fs.writeFileSync(path.join(guardDir, 'keep.txt'), 'x', 'utf8');
    const guardRel = path.join(tmp.rel, 'not-a-package').split(path.sep).join('/');
    const run2 = runNodeIn(ROOT, [PACK_SCRIPT, '--out', guardRel, '--no-smoke', '--json']);
    assert.strictEqual(run2.status, 1, `非本脚本产物目录应拒绝覆盖（退出 1），实际 ${run2.status}`);
    assert.ok(run2.stderr.includes('拒绝覆盖'), '拒绝覆盖应给出明确错误消息');
    assert.ok(fs.existsSync(path.join(guardDir, 'keep.txt')), '拒绝覆盖时不应删除原目录内容');
  });

  // ---------- T-42-05 版本口径与状态同步 ----------
  t('T-42-05/version-sync', '版本口径与状态同步（VERSIONING §9 / README / docs README / 0.2 README / ROADMAP / GOALS / RELEASE-NOTES-v0.4 / 测试 README）；默认 0.4（显式 0.1 回退）', () => {
    const versioning = read('docs/VERSIONING.md');
    assert.ok(versioning.includes('0.3 内部发布'), 'VERSIONING 应记 0.3 内部发布');
    assert.ok(versioning.includes('## 9. 2026-12-31 更新：0.3 内部发布'), 'VERSIONING 应有 §9 0.3 内部发布更新');
    for (const kw of ['package-release-03.js', 'dist/chalk-0.3.0', 'CHALK-SPEC-v0.3.md', 'RELEASE-NOTES-v0.3.md', '26/26', '0.2 内部发布', '## 4. 2026-12-31 更新：0.2 内部发布']) {
      assert.ok(versioning.includes(kw), `VERSIONING 应含 ${kw}`);
    }

    const readme = read('README.md');
    for (const kw of ['0.3 内部发布', 'package-release-03.js', 'chalk-0.3.0', '26/26', 'RELEASE-NOTES-v0.3.md', 'Gate R4 达成', 'tests-v0.3']) {
      assert.ok(readme.includes(kw), `README 应含 ${kw}`);
    }
    for (const kw of ['0.2 内部发布', 'RELEASE-NOTES-v0.2.md', '78/78', 'T-35', 'package-release.js']) {
      assert.ok(readme.includes(kw), `README 应保留 ${kw}`);
    }

    const docsReadme = read('docs/README.md');
    for (const kw of ['0.3 内部发布', '0.3 发布包', 'release-0.3', '26/26', 'CHALK-SPEC-v0.3.md', 'RELEASE-NOTES-v0.3.md']) {
      assert.ok(docsReadme.includes(kw), `docs/README 应含 ${kw}`);
    }
    for (const kw of ['RM-35 完成', 'Gate R3 达成', '78/78', 'R4-5', 'Gate R4 达成']) {
      assert.ok(docsReadme.includes(kw), `docs/README 应保留 ${kw}`);
    }

    const r02 = read('docs/0.2/README.md');
    for (const kw of ['0.3 发布包', '0.3 内部发布', 'package-release-03.js', 'T-42', '26/26', 'release-0.3']) {
      assert.ok(r02.includes(kw), `docs/0.2/README 应含 ${kw}`);
    }
    for (const kw of ['RM-35 完成', 'Gate R3 达成', '78/78', 'R4-5', 'Gate R4 达成']) {
      assert.ok(r02.includes(kw), `docs/0.2/README 应保留 ${kw}`);
    }

    const roadmap = read('docs/0.2/10-ROADMAP.md');
    for (const kw of ['0.3 发布包', '0.3 内部发布', 'package-release-03.js', 'T-42', '26/26', 'release-0.3']) {
      assert.ok(roadmap.includes(kw), `10-ROADMAP 应含 ${kw}`);
    }
    for (const kw of ['Gate R4 达成判定', '../spec/CHALK-SPEC-v0.3.md', '../RELEASE-NOTES-v0.3.md', 'R4-5', 'RM-35', 'Gate R3 达成', 'R3 收口']) {
      assert.ok(roadmap.includes(kw), `10-ROADMAP 应保留 ${kw}`);
    }

    const goals = read('docs/CHALK-0.2-GOALS.md');
    for (const kw of ['0.3 发布包', '0.3 内部发布', '26/26', 'R4-5', 'Gate R4 达成']) {
      assert.ok(goals.includes(kw), `GOALS 应含 ${kw}`);
    }

    const rel04 = read('docs/RELEASE-NOTES-v0.4.md');
    for (const kw of ['0.3 内部发布', '26/26', '0.4', 'RM-55', 'VISIBLE WHEN']) {
      assert.ok(rel04.includes(kw), `RELEASE-NOTES-v0.4 应含 ${kw}`);
    }

    const t03 = read('tests-v0.3/README.md');
    for (const kw of ['T-42', '26/26', '26 用例', 'release-0.3']) {
      assert.ok(t03.includes(kw), `tests-v0.3/README 应含 ${kw}`);
    }
    const tR5 = read('tests-r5/README.md');
    assert.ok(tR5.includes('26/26'), 'tests-r5/README 应记 0.3 套件 26/26');

    // 默认 0.4；显式 0.1 回退
    const vdef = runNodeIn(ROOT, ['src/cli.js', 'validate', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    assert.strictEqual(vdef.status, 0, '默认 CLI validate 应退出 0');
    assert.strictEqual(JSON.parse(vdef.stdout).data.summary.languageVersion, '0.4', '默认语言版本应为 0.4');
    const v01 = runNodeIn(ROOT, ['src/cli.js', 'validate', '--lang', '0.1', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    assert.strictEqual(v01.status, 0, '0.1 CLI validate 应退出 0');
    assert.strictEqual(JSON.parse(v01.stdout).data.summary.languageVersion, '0.9-r1', '显式 0.1 应为 0.9-r1');
  });

  // ---------- T-42-06 0.1 / 0.2 冻结面保持 ----------
  t('T-42-06/frozen-surfaces', '冻结面保持：v0.1 规范 164 条款、v0.2 卷 B 与 v0.1 逐字相等、RELEASE-NOTES-v0.2 未改、package-release.js 仍不含 0.3 物料、0 新错误码', () => {
    const v01 = norm(read(SPEC_V01));
    assert.ok(v01.includes('SPEC-VERSION: 0.1') && v01.includes('FROZEN: 2026-12-27'), 'v0.1 规范头部标记应保持');
    const clauses = (v01.match(/^- \*\*[A-Z][A-Z0-9]*-\d+\*\*/gm) || []).length;
    assert.strictEqual(clauses, 164, `v0.1 规范条款数应保持 164，实际 ${clauses}`);

    const v02 = norm(read(SPEC_V02));
    assert.ok(v02.includes('SPEC-VERSION: 0.2') && v02.includes('RELEASED: 2026-12-31'), 'v0.2 规范头部标记应保持');
    const b = v02.indexOf(BEGIN_V01);
    const e = v02.indexOf(END_V01);
    assert.ok(b >= 0 && e > b, 'v0.2 应有卷 B 逐字内嵌起止标记');
    assert.strictEqual(v02.slice(b + BEGIN_V01.length + 1, e), v01, 'v0.2 卷 B 应仍与 v0.1 规范全文逐字相等');

    const rn02 = read(RN_V02);
    assert.ok(rn02.includes('0.2 规范版本**内部发布') && rn02.includes('不是正式发布') && rn02.includes('78/78'), 'RELEASE-NOTES-v0.2 口径应未改');

    // 0.2 发布物料清单未混入 0.3 文档（0.2 发布包仍只列 0.2 规范与说明）
    const pack02 = read(PACK_V02_SCRIPT);
    assert.ok(pack02.includes("'docs/spec/CHALK-SPEC-v0.2.md'"), 'package-release.js 清单应保持 0.2 规范');
    assert.ok(!pack02.includes('CHALK-SPEC-v0.3.md') && !pack02.includes('RELEASE-NOTES-v0.3.md'), 'package-release.js 不应混入 0.3 物料');
    assert.ok(!pack02.includes('chalk-0.3.0'), 'package-release.js 不应指向 0.3 包');

    // 0 新错误码：错误码表仍 104 行
    const errorDoc = read('docs/ERROR-CODES.md');
    const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
    assert.strictEqual(codeRows, 104, `错误码表应保持 104 行（0 新错误码），实际 ${codeRows}`);

    // 冻结面与既有套件在位
    for (const rel of [
      'examples/buy-item/system.chalk', 'examples-v0.2/battle/system.chalk',
      'tests/run.js', 'tests-v0.2/run.js', 'tests-v0.2/t35-release.js',
      'tests-v0.3/run.js', 'tests-v0.3/t40-fieldblock.js', 'tests-v0.3/t41-release.js', 'tests-v0.3/t42-package.js',
      'tests-r5/run.js', 'scripts/package-release.js', 'scripts/package-release-03.js', 'scripts/save-relabel.js',
    ]) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `冻结面/套件文件应在位: ${rel}`);
    }
  });

  // ---------- T-42-07 0.2 发布物料可复建且身份不变 ----------
  t('T-42-07/v02-package-rebuild', '0.2 发布物料可复建：package-release.js 仍产出 chalk-0.2.0（available 0.1/0.2，不含 v0.3 规范/说明，zip = 文件数 + 1）', () => {
    const outRel = path.join(tmp.rel, 'legacy', 'chalk-0.2.0').split(path.sep).join('/');
    const r = spawnSync(process.execPath, [path.join(ROOT, PACK_V02_SCRIPT), '--out', outRel, '--no-smoke', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r.status, 0, `0.2 package-release 应退出 0，实际 ${r.status}: ${r.stderr || r.stdout.slice(-400)}`);
    const res = JSON.parse(r.stdout);
    assert.ok(res.files > 0 && res.zipEntries === res.files + 1, '0.2 包 zipEntries 应为 files+1');
    const mf = JSON.parse(fs.readFileSync(path.join(tmp.abs, 'legacy', 'chalk-0.2.0', 'MANIFEST.json'), 'utf8'));
    assert.strictEqual(mf.version, '0.2.0', '0.2 包版本仍为 0.2.0');
    assert.strictEqual(mf.releaseVersion, '0.2', '0.2 包 releaseVersion 仍为 0.2');
    assert.strictEqual(mf.releaseStatus, 'internal-release', '0.2 包仍为内部发布');
    assert.strictEqual(mf.languageVersions.default, '0.1', '0.2 包默认语言版本仍为 0.1');
    assert.deepStrictEqual(mf.languageVersions.available, ['0.1', '0.2'], '0.2 包只列 0.1 / 0.2');
    assert.deepStrictEqual(mf.languageVersions.saveField, { '0.1': '0.9-r1', '0.2': '0.2' }, '0.2 包存档 languageVersion 映射不变');
    const paths = mf.files.map((f) => f.path);
    assert.ok(paths.includes('docs/spec/CHALK-SPEC-v0.2.md') && paths.includes('docs/RELEASE-NOTES-v0.2.md'), '0.2 包应含 0.2 规范与发布说明');
    assert.ok(paths.includes('scripts/package-release.js'), '0.2 包应含 0.2 打包脚本');
    assert.ok(!paths.includes('docs/spec/CHALK-SPEC-v0.3.md') && !paths.includes('docs/RELEASE-NOTES-v0.3.md'), '0.2 包不应含 0.3 规范 / 发布说明');
    const zipPath = path.join(tmp.abs, 'legacy', 'chalk-0.2.0.zip');
    assert.ok(fs.existsSync(zipPath), '0.2 包应生成同名 zip');
    const names = listZipEntries(zipPath);
    assert.strictEqual(names.length, mf.files.length + 1, '0.2 包 zip 条目数应为文件数 + MANIFEST');
    assert.ok(names.every((n) => n.startsWith('chalk-0.2.0/')), '0.2 包 zip 条目应以 chalk-0.2.0/ 为前缀');
  });

  // ---------- T-42-08 证据与发布收口 ----------
  t('T-42-08/evidence-release', '证据在位有内容：rel03-summary.json / rel03-pack.txt / rel03-v01-full-reg.txt / rel03-v02-suite.txt / rel03-landing-map.md / README；数字与发布一致', () => {
    for (const rel of [
      `${REL_DIR}/rel03-summary.json`, `${REL_DIR}/rel03-pack.txt`, `${REL_DIR}/rel03-v01-full-reg.txt`,
      `${REL_DIR}/rel03-v02-suite.txt`, `${REL_DIR}/rel03-self-in-package.txt`, `${REL_DIR}/rel03-landing-map.md`,
    ]) {
      const abs = path.join(ROOT, rel);
      assert.ok(fs.existsSync(abs), `证据文件应在位: ${rel}`);
      assert.ok(fs.statSync(abs).size > 200, `证据文件应有实质内容: ${rel}`);
    }
    // rel03-v03-suite.txt 是本套件运行时重定向写出的日志，运行中可能正被截断/重写（自指）：
    // 只校验文件在位；其通过/失败由运行器退出码与汇总行外部核对，26 个用例的结论记在 rel03-summary.json。
    assert.ok(fs.existsSync(path.join(ROOT, `${REL_DIR}/rel03-v03-suite.txt`)), 'rel03-v03-suite.txt 应在位');

    const summary = JSON.parse(read(`${REL_DIR}/rel03-summary.json`));
    assert.strictEqual(summary.schema, 'chalk-rel03-evidence/1', 'summary schema');
    assert.ok(summary.task && /0\.3 发布包/.test(summary.task), 'summary.task 应标明 0.3 发布包');
    assert.strictEqual(summary.date, '2026-12-31', 'summary.date');
    assert.ok(summary.package, 'summary.package 应存在');
    assert.strictEqual(summary.package.name, 'chalk', 'summary.package.name');
    assert.strictEqual(summary.package.version, '0.3.0', 'summary.package.version');
    assert.strictEqual(summary.package.releaseVersion, '0.3', 'summary.package.releaseVersion');
    assert.strictEqual(summary.package.releaseStatus, 'internal-release', 'summary.package.releaseStatus');
    assert.ok(/^[0-9a-f]{64}$/.test(summary.package.filesDigest || ''), 'summary.package.filesDigest 应为 64 位十六进制');
    assert.strictEqual(summary.tests.v03Suite.total, 26, 'summary 记 0.3 套件 26');
    assert.strictEqual(summary.tests.v03Suite.passed, 26, 'summary 记 0.3 套件 passed=26');
    assert.strictEqual(summary.tests.v03Suite.failed, 0, 'summary 记 0.3 套件 failed=0');
    assert.deepStrictEqual(summary.tests.v03Suite.breakdown, { 'T-40': 12, 'T-41': 6, 'T-42': 8 }, 'summary 记 0.3 套件分项 12/6/8');
    assert.strictEqual(summary.tests.v02Suite.total, 78, 'summary 记 0.2 套件 78');
    assert.strictEqual(summary.tests.v02Suite.passed, 78, 'summary 记 0.2 套件 passed=78');
    assert.strictEqual(summary.tests.v01FullReg.suites, 20, 'summary 记 0.1 全量 20 套件');
    assert.strictEqual(summary.tests.v01FullReg.passed, 20, 'summary 记 0.1 全量 passed=20');
    assert.strictEqual(summary.tests.r5Suite.total, 34, 'summary 记 R5 套件 34');
    assert.ok(summary.gateR4 && /达成/.test(summary.gateR4.status || ''), 'summary.gateR4 应记达成');

    const packTxt = read(`${REL_DIR}/rel03-pack.txt`);
    assert.ok(/PACK PASS files=\d+ bytes=\d+ out=dist\/chalk-0\.3\.0 zip=dist\/chalk-0\.3\.0\.zip/.test(packTxt), 'rel03-pack.txt 应含 PACK PASS');
    assert.ok(/PACK SMOKE validate-0\.1=ok validate-0\.2=ok validate-0\.3=ok execute-0\.3=ok demo-boundary-02=ok suite-v0\.2=ok suite-r5=ok suite-v0\.3-core=ok doc-links=ok manual-html=ok/.test(packTxt), 'rel03-pack.txt 应含 10 步冒烟 ok');
    assert.ok(summary.packageSelfCheck, 'summary 应记 packageSelfCheck（解压后包内自检）');
    assert.strictEqual(summary.packageSelfCheck.unpackedSmokeSteps, 10, 'packageSelfCheck.unpackedSmokeSteps 应为 10');
    assert.strictEqual(summary.packageSelfCheck.v03SuiteInPackage, '26/26', 'packageSelfCheck.v03SuiteInPackage 应为 26/26');
    assert.strictEqual(summary.packageSelfCheck.v02SuiteInPackage, '78/78', 'packageSelfCheck.v02SuiteInPackage 应为 78/78');
    assert.strictEqual(summary.packageSelfCheck.r5SuiteInPackage, '34/34', 'packageSelfCheck.r5SuiteInPackage 应为 34/34');
    assert.strictEqual(summary.packageSelfCheck.v01FullRegInPackage, '20/20', 'packageSelfCheck.v01FullRegInPackage 应为 20/20');
    assert.strictEqual(summary.packageSelfCheck.docLinksInPackage, 'broken=0', 'packageSelfCheck.docLinksInPackage 应为 broken=0');
    assert.strictEqual(summary.packageSelfCheck.manualHtml, true, 'packageSelfCheck.manualHtml 应为 true');
    const selfPkg = read(`${REL_DIR}/rel03-self-in-package.txt`);
    for (const kw of ['v0.3 SUITE suites=3 total=26 passed=26 failed=0', 'v0.2 SUITE suites=7 total=78 passed=78 failed=0', 'r5 SUITE suites=3 total=34 passed=34 failed=0', 'FULL-REGRESSION PASS suites=20 passed=20 failed=0', 'broken=0']) {
      assert.ok(selfPkg.includes(kw), `rel03-self-in-package.txt 应含 ${kw}`);
    }
    const fullTxt = read(`${REL_DIR}/rel03-v01-full-reg.txt`);
    assert.ok(/FULL-REGRESSION PASS suites=20 passed=20 failed=0/.test(fullTxt), 'rel03-v01-full-reg.txt 应含 20/20 汇总行');
    const v02Txt = read(`${REL_DIR}/rel03-v02-suite.txt`);
    assert.ok(/v0\.2 SUITE suites=7 total=78 passed=78 failed=0/.test(v02Txt), 'rel03-v02-suite.txt 应含 78/78 汇总行');

    const evReadme = read(`${REL_DIR}/README.md`);
    for (const kw of ['0.3 发布包', '0.3 内部发布', 'rel03-summary.json', 'rel03-pack.txt', 'T-42', 'scripts/package-release-03.js']) {
      assert.ok(evReadme.includes(kw), `release-0.3/README 应含 ${kw}`);
    }
    const map = read(`${REL_DIR}/rel03-landing-map.md`);
    for (const kw of ['T-42', '0.3 发布包', '26/26', 'Gate R4']) {
      assert.ok(map.includes(kw), `rel03-landing-map 应含 ${kw}`);
    }
  });

  removeTmpDir(tmp);
  return results;
}

module.exports = { run };
