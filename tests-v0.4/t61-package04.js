'use strict';

// T-61 0.4 发布包与发布校验（R6 之后：0.4 内部发布；含 2027-01-01 对外包边界；照 0.3 的 T-42-01…08 模式）。
//   T-61-01 发布说明 RELEASE-NOTES-v0.4：内部发布口径（内部版本 · 未对外发布 · 不是 1.0 · 不是正式发布）、交付、快速开始、0.3 → 0.4 启用与迁移、验证结论、限制、证据索引；关键链接目标存在
//   T-61-02 发布包：package-release-04.js --out <tmp> --no-smoke --json 退出 0；MANIFEST schema/版本/语言版本/layout/verify/gitRevisionFull/dirty/sourceDigest/filesDigest 重算/逐文件 sha256/必含文件（自包含：docs 全量、lib、examples-v0.4、tests-v0.4、tests-p2、tests-r5、prototypes、证据）/不含构建产物与 docs/audit；zip 条目 = 文件数 + MANIFEST，前缀 chalk-0.4.0/
//   T-61-03 发布包冒烟（对包内文件）：0.1/0.2/0.3 validate、0.3 execute take、0.4 validate minesweeper、0.4 run place tictactoe、0.4 prove 文本树、demo-boundary-02、包内文档链接 0 断链、Workbench 手册页在位、0.4 核心套件（T-54…T-60）29/29、阶段 1 套件（tests-p2）6/6
//   T-61-04 打包脚本 CLI：在外部 CHALK_LANG=0.4 下带冒烟实跑（冒烟剥离父环境；PACK PASS + PACK SMOKE 15 步全 ok）；--help 用法含本脚本名；拒绝覆盖非本脚本产物的目录
//   T-61-05 版本口径与状态同步：VERSIONING §13 / README / docs/README / docs/0.2/README / 10-ROADMAP / GOALS / spec v0.4 / tests-v0.4 README / CLI --help；默认 0.4（显式 0.1 回退）
//   T-61-06 冻结面保持：v0.1 规范 164 条款 / v0.2 卷 B 与 v0.1 逐字相等 / v0.3 规范未改且 v0.4 卷 B 与 v0.3 逐字相等 / RELEASE-NOTES-v0.2·v0.3 口径 / package-release.js 仍不含 0.3·0.4 物料 / package-release-03.js 仍为 0.3.0 / 0 新错误码（104 行）/ Host 21 方法 / 0.4 保留字不变
//   T-61-07 0.2 / 0.3 打包脚本身份不变（重建内容随当前仓库增长、不等于历史包）：package-release.js 仍产出 chalk-0.2.0、package-release-03.js 仍产出 chalk-0.3.0（version / available / zip = 文件数 + 1）
//   T-61-08 证据与发布收口：data/release-0.4/ 的 rel04-summary.json / rel04-pack.txt / rel04-v04-suite.txt / rel04-v03-suite.txt / rel04-v02-suite.txt / rel04-v01-full-reg.txt / rel04-self-in-package.txt / rel04-landing-map.md / README 在位有内容；summary 记 0.4 套件 37/37（分项 4/5/4/4/4/3/5/8）、0.3 26/26、0.2 78/78、0.1 全量 20/20、R5 34/34（2026-12-31 时点历史证据，不改）
//   T-61-09 0.4 对外分发包：package-release-04-external.js --out <tmp> --json 退出 0；releaseStatus=external-package / deliveryStage 含「对外发行准备中」与 BL-40；含 LICENSE/NOTICE、规范、examples-v0.4（tictactoe + five-games/tetris）、workbench、Rider 插件 README；不含 tests 各套件 / prototypes / docs 需排除目录；zip 条目 = 文件数 + 1；冒烟 4 步全 ok（validate-0.4-tictactoe / validate-0.4-tetris / execute-0.4-place / license-notice）

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { ROOT, makeTmpDir, removeTmpDir } = require('./lib/harness');

const SPEC_V01 = 'docs/spec/CHALK-SPEC-v0.1.md';
const SPEC_V02 = 'docs/spec/CHALK-SPEC-v0.2.md';
const SPEC_V03 = 'docs/spec/CHALK-SPEC-v0.3.md';
const SPEC_V04 = 'docs/spec/CHALK-SPEC-v0.4.md';
const RN_V02 = 'docs/RELEASE-NOTES-v0.2.md';
const RN_V03 = 'docs/RELEASE-NOTES-v0.3.md';
const RN_V04 = 'docs/RELEASE-NOTES-v0.4.md';
const PACK_SCRIPT = 'scripts/package-release-04.js';
const PACK_EXT_SCRIPT = 'scripts/package-release-04-external.js';
const PACK_V02_SCRIPT = 'scripts/package-release.js';
const PACK_V03_SCRIPT = 'scripts/package-release-03.js';
const REL_DIR = 'docs/0.2/data/release-0.4';
const BEGIN_V01 = '<!-- BEGIN SPEC-V0.1 VERBATIM -->';
const END_V01 = '<!-- END SPEC-V0.1 VERBATIM -->';
const BEGIN_V03 = '<!-- BEGIN SPEC-V0.3 VERBATIM -->';
const END_V03 = '<!-- END SPEC-V0.3 VERBATIM -->';
// 14 步：2026-12-31 时点（历史证据 rel04-pack.txt / rel04-summary.json 的口径）
const SMOKE_LINE_14 = 'PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok validate-0.4=ok execute-0.4=ok prove-0.4=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok suite-v0.4-core=ok doc-links=ok manual-html=ok';
// 15 步：2027-01-01 第二轮整改（新增 suite-p2：包内阶段 1 套件 6/6）
const SMOKE_LINE = 'PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok validate-0.4=ok execute-0.4=ok prove-0.4=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok suite-v0.4-core=ok suite-p2=ok doc-links=ok manual-html=ok';
const SMOKE_LINE_EXT = 'PACK SMOKE validate-0.4-tictactoe=ok validate-0.4-tetris=ok execute-0.4-place=ok license-notice=ok';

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

/** 卷 B 逐字内嵌比较（LF 归一后按标记切片）。 */
function verbatimBody(specText, beginMarker, endMarker) {
  const s = norm(specText);
  const b = s.indexOf(beginMarker + '\n');
  const e = s.indexOf('\n' + endMarker, b);
  assert.ok(b >= 0 && e > b, `卷 B 标记应成对: ${beginMarker}`);
  return s.slice(b + beginMarker.length + 1, e + 1);
}

function run() {
  const results = [];
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };

  // T-61-02 产出供 T-61-03 复用（同一份打包结果）
  const tmp = makeTmpDir('t61');
  const packDir = path.join(tmp.abs, 'chalk-0.4.0');
  const packRel = path.join(tmp.rel, 'chalk-0.4.0').split(path.sep).join('/');
  let manifest = null;

  // ---------- T-61-01 发布说明 ----------
  t('T-61-01/release-notes', 'RELEASE-NOTES-v0.4：内部发布口径、交付、快速开始、迁移、验证结论、限制、证据索引；链接存在', () => {
    assert.ok(fs.existsSync(path.join(ROOT, RN_V04)), 'RELEASE-NOTES-v0.4.md 应存在');
    const rn = norm(read(RN_V04));
    assert.ok(rn.includes('不是 1.0') && rn.includes('不是正式发布'), '应写明不是 1.0 / 不是正式发布');
    assert.ok(rn.includes('CHALK 0.4 版本说明') && rn.includes('内部发布'), '应标明 0.4 版本说明 / 内部发布');
    assert.ok(rn.includes('内部版本') && rn.includes('未对外发布'), '应写明内部版本 / 未对外发布');
    assert.ok(rn.includes('RELEASE-NOTES-v0.3.md'), '应保留 0.3 基线版本说明链接');
    for (const sec of [
      '## 1. 0.4 做了什么', '## 2. 快速开始', '## 3. 0.3 → 0.4 启用与迁移',
      '## 4. 验证与验收结论', '## 5. 已知限制与残余', '## 6. 证据索引',
    ]) {
      assert.ok(rn.includes(sec), `发布说明应含章节「${sec}」`);
    }
    for (const kw of [
      'S-09-01', 'S-10', 'S-11', 'S-12', 'S-13', 'S-14', 'S-15', 'S-16', 'VISIBLE WHEN', 'VIEWER', 'MACRO', 'FOR',
      'E_SAVE_FORMAT', 'RM-55', 'RM-61', 'RM-62', 'RM-63', 'RM-64', 'RM-65',
      'CHALK-SPEC-v0.4', 'node tests-v0.4/run.js', 'node scripts/run-all.js --with-verify',
      'node scripts/package-release-04.js', 'chalk-0.4.0', '78/78', '20/20', '37/37', '29/29', '26/26', '34/34',
      '--lang 0.4', 'scripts/save-relabel.js', 'lib/geo.chalk', 'examples-v0.4/minesweeper', 'prove', '15 步',
      'T-61-09', 'round2-fix', 'ADR-0032',
      'PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok validate-0.4=ok execute-0.4=ok prove-0.4=ok',
    ]) {
      assert.ok(rn.includes(kw), `发布说明应包含 ${kw}`);
    }
    for (const sub of ['### 3.1 启用 0.4', '### 3.2 ', '### 3.3 存档、内容包与工具', '### 3.4 0.4 写法速览']) {
      assert.ok(rn.includes(sub), `迁移指南应含「${sub}」`);
    }
    const docsDir = path.join(ROOT, 'docs');
    for (const rel of [
      'spec/CHALK-SPEC-v0.4.md', 'spec/CHALK-SPEC-v0.3.md', 'spec/CHALK-SPEC-v0.2.md', 'spec/CHALK-SPEC-v0.1.md',
      '0.2/17-R5-VISIBILITY-LANG.md', 'adr/0028-r5-visibility-lang-predicate.md',
      'adr/0032-license-and-round2-delivery-decisions.md',
      '0.2/11-DECISIONS.md', '0.2/10-ROADMAP.md', '0.2/data/r5/README.md', '0.2/data/release-0.4/README.md',
      '0.2/18-R5-SAVE-RELABEL.md', '../tests-v0.4/README.md', '../lib/README.md',
      '../examples-v0.4/README.md', '../examples-v0.3/README.md', '../plugins/rider-chalk/README.md',
      '../tests-r5/README.md', 'RELEASE-NOTES-v0.3.md', 'RELEASE-NOTES-v0.2.md', 'RELEASE-NOTES-v0.1.md',
      'VERSIONING.md',
    ]) {
      assert.ok(rn.includes(`](${rel})`), `发布说明应链接 ${rel}`);
      assert.ok(fs.existsSync(path.resolve(docsDir, rel)), `链接目标应存在: ${rel}`);
    }
  });

  // ---------- T-61-02 发布包 ----------
  t('T-61-02/package-build', '发布包：MANIFEST 校验/语言版本/逐文件 sha256/filesDigest 重算/必含与排除/zip 条目', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, PACK_SCRIPT), '--out', packRel, '--no-smoke', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r.status, 0, `package-release-04 应退出 0，实际 ${r.status}: ${r.stderr || r.stdout.slice(-400)}`);
    const res = JSON.parse(r.stdout);
    assert.ok(res.files > 0 && res.zipEntries === res.files + 1, `zipEntries 应为 files+1，实际 files=${res.files} zipEntries=${res.zipEntries}`);
    assert.strictEqual(res.smoke, null, '--no-smoke 时 smoke 应为 null');

    const mfPath = path.join(packDir, 'MANIFEST.json');
    assert.ok(fs.existsSync(mfPath), '应生成 MANIFEST.json');
    manifest = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    assert.strictEqual(manifest.schema, 'chalk-release-package/1', 'MANIFEST schema');
    assert.strictEqual(manifest.name, 'chalk', '包名');
    assert.strictEqual(manifest.version, '0.4.0', '包版本 0.4.0');
    assert.strictEqual(manifest.releaseVersion, '0.4', 'releaseVersion');
    assert.strictEqual(manifest.releaseStatus, 'internal-release', 'releaseStatus 应为内部发布');
    assert.strictEqual(manifest.languageVersions.default, '0.4', '默认语言版本为 0.4（2027-01-01 决策 D1）');
    assert.deepStrictEqual(manifest.languageVersions.available, ['0.1', '0.2', '0.3', '0.4'], '可用语言版本');
    assert.deepStrictEqual(manifest.languageVersions.sourceEditions, ['0.1', '0.2', '0.3', '0.4'], '源码可识别 edition');
    assert.deepStrictEqual(manifest.languageVersions.saveField, { '0.1': '0.9-r1', '0.2': '0.2', '0.3': '0.3', '0.4': '0.4' }, '存档 languageVersion 映射');
    assert.strictEqual(manifest.layout.spec, SPEC_V04, 'layout.spec 指向 v0.4 规范');
    assert.strictEqual(manifest.layout.specBase, SPEC_V03, 'layout.specBase 指向 v0.3 规范');
    assert.strictEqual(manifest.layout.releaseNotes, RN_V04, 'layout.releaseNotes 指向 v0.4 发布说明');
    assert.strictEqual(manifest.layout.lib, 'lib/', 'layout.lib 指向 L2 标准库');
    assert.strictEqual(manifest.layout.examplesV04, 'examples-v0.4/', 'layout.examplesV04');
    assert.strictEqual(manifest.layout.examplesV03, 'examples-v0.3/', 'layout.examplesV03');
    assert.strictEqual(manifest.layout.testsV04, 'tests-v0.4/', 'layout.testsV04');
    assert.strictEqual(manifest.layout.testsV03, 'tests-v0.3/', 'layout.testsV03');
    assert.strictEqual(manifest.layout.testsR5, 'tests-r5/', 'layout.testsR5');
    assert.strictEqual(manifest.layout.testsP2, 'tests-p2/', 'layout.testsP2（2027-01-01 补阶段 1 套件）');
    assert.strictEqual(manifest.layout.docs, 'docs/', 'layout.docs');
    assert.strictEqual(manifest.layout.prototypes, 'prototypes/', 'layout.prototypes');
    assert.strictEqual(manifest.layout.j3Relabel, 'scripts/save-relabel.js', 'layout.j3Relabel');
    assert.strictEqual(manifest.verify.suiteV04, 'node tests-v0.4/run.js', 'verify.suiteV04');
    assert.strictEqual(manifest.verify.suiteV03, 'node tests-v0.3/run.js', 'verify.suiteV03');
    assert.strictEqual(manifest.verify.suiteR5, 'node tests-r5/run.js', 'verify.suiteR5');
    assert.strictEqual(manifest.verify.suiteP2, 'node tests-p2/run.js', 'verify.suiteP2');
    assert.strictEqual(manifest.verify.docLinks, 'node scripts/check-doc-links.js', 'verify.docLinks');
    assert.strictEqual(manifest.verify.fullRegressionV01, 'node scripts/run-all.js --with-verify', 'verify.fullRegressionV01');
    assert.strictEqual(manifest.verify.saveRelabel, 'node scripts/save-relabel.js', 'verify.saveRelabel');
    assert.strictEqual(manifest.verify.prove, 'node src/cli.js prove', 'verify.prove');
    // 封存字段（P0-2）：完整 commit / 脏工作区标记 / 源摘要 / 覆盖范围
    assert.ok(/^[0-9a-f]{40}$/.test(manifest.gitRevisionFull || ''), 'gitRevisionFull 应为 40 位十六进制提交哈希');
    assert.strictEqual(typeof manifest.dirty, 'boolean', 'dirty 应为布尔（工作区有无未提交改动）');
    assert.ok(/^[0-9a-f]{64}$/.test(manifest.sourceDigest || ''), 'sourceDigest 应为 64 位十六进制');
    assert.ok(Array.isArray(manifest.sourceDigestScope) && manifest.sourceDigestScope.includes('src/') && manifest.sourceDigestScope.includes('lib/'), 'sourceDigestScope 应列出覆盖的源目录前缀');
    // sourceDigest 应能按 scope 从 files 重算
    const reSource = sha256(manifest.files.filter((f) => manifest.sourceDigestScope.some((p) => f.path.startsWith(p))).map((f) => `${f.sha256}  ${f.path}\n`).join(''));
    assert.strictEqual(manifest.sourceDigest, reSource, 'sourceDigest 应可由 files 按 sourceDigestScope 重算');

    // 必含文件
    const paths = manifest.files.map((f) => f.path);
    for (const rel of [
      'docs/spec/CHALK-SPEC-v0.4.md', 'docs/spec/CHALK-SPEC-v0.3.md', 'docs/spec/CHALK-SPEC-v0.2.md',
      'docs/RELEASE-NOTES-v0.4.md', 'docs/RELEASE-NOTES-v0.3.md', 'docs/RELEASE-NOTES-v0.2.md',
      'src/cli.js', 'src/core/lang.js', 'src/persist/relabel.js', 'scripts/save-relabel.js',
      'scripts/package-release-04.js', 'scripts/package-release-03.js', 'scripts/demo-boundary-02.js',
      'lib/README.md', 'lib/geo.chalk', 'lib/grid.chalk', 'lib/stage.chalk', 'lib/resources.chalk',
      'examples-v0.4/README.md', 'examples-v0.4/minesweeper/system.chalk', 'examples-v0.4/minesweeper/content.chalkc',
      'examples-v0.4/tictactoe/system.chalk', 'examples-v0.4/tictactoe/content.chalkc',
      'examples-v0.3/library/system.chalk', 'examples-v0.3/tictactoe/system.chalk',
      'examples-v0.2/battle/system.chalk', 'examples/buy-item/system.chalk',
      'tests-v0.4/run.js', 'tests-v0.4/t61-package04.js', 'tests-v0.4/t60-r6.js', 'tests-v0.4/README.md',
      'tests-v0.4/fixtures/t59/app.chalk',
      'tests-p2/run.js', 'tests-p2/t63-p2.js', 'tests-p2/README.md',
      'tests-v0.3/run.js', 'tests-v0.3/t42-package.js',
      'tests-v0.3/fixtures/t40/base-block.chalk', 'tests-v0.3/fixtures/t40/base-block.chalkc',
      'tests-v0.2/t35-release.js', 'tests/run.js', 'plugins/rider-chalk/README.md',
      'tests-r5/run.js', 'tests-r5/README.md', 'prototypes/workbench-query/e2e.js',
      'docs/manual/workbench.html', 'docs/spec/CHALK-R2-SUBSET.md',
      'docs/0.2/README.md', 'docs/0.2/data/release-0.4/rel04-summary.json',
      'docs/0.2/data/release-0.4/README.md', 'docs/0.2/data/r4/rm42-summary.json',
      'docs/adr/0026-r4-structured-field-block-args.md', 'docs/research/composition-bench/run.js',
      'docs/0.2/18-R5-SAVE-RELABEL.md', 'docs/MCP-SESSION-LOG.md', 'docs/WORKBENCH-HANDTEST.md',
    ]) {
      assert.ok(paths.includes(rel), `包内应含 ${rel}`);
      assert.ok(fs.existsSync(path.join(packDir, ...rel.split('/'))), `落盘文件应存在 ${rel}`);
    }
    assert.ok(paths.some((p) => p.startsWith('docs/screenshots/workbench-v0.1/')), '包内应含 Workbench 截图（verify-r5 需要）');
    assert.ok(paths.some((p) => p.startsWith('docs/0.2/data/r4/')), '包内应含 R4 证据');
    assert.ok(fs.existsSync(path.join(packDir, 'MANIFEST.json')), '包内应含 MANIFEST.json');

    // 自包含：docs 全量（含 0.2 证据 / R4 证据 / 0.4 发布证据）与 tests-r5、tests-v0.4、lib 进包；仍不含过程审计目录 / 构建产物 / 临时目录
    assert.ok(paths.some((p) => p.startsWith('docs/0.2/data/release-0.4/')), '包内应含 0.4 发布证据（T-61 需要）');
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
    assert.ok(names.includes('chalk-0.4.0/MANIFEST.json'), 'zip 应含 MANIFEST.json');
    assert.ok(names.includes('chalk-0.4.0/docs/spec/CHALK-SPEC-v0.4.md'), 'zip 应含 v0.4 规范');
    assert.ok(names.includes('chalk-0.4.0/docs/RELEASE-NOTES-v0.4.md'), 'zip 应含 v0.4 发布说明');
    assert.ok(names.includes('chalk-0.4.0/lib/geo.chalk'), 'zip 应含 L2 标准库');
    assert.ok(names.every((n) => n.startsWith('chalk-0.4.0/')), 'zip 条目应统一以包目录为前缀');
  });

  // ---------- T-61-03 发布包冒烟 ----------
  t('T-61-03/package-smoke', '发布包冒烟：0.1/0.2/0.3/0.4 validate、0.3 execute、0.4 run、0.4 prove 树、demo、文档链接、手册页、0.4 核心套件 29/29、阶段 1 套件 6/6', () => {
    assert.ok(manifest, 'T-61-02 应已产出发布包');
    // 默认 0.4（不传 --lang）
    const vdef = runNodeIn(packDir, ['src/cli.js', 'validate', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--json']);
    const jdef = JSON.parse(vdef.stdout);
    assert.strictEqual(vdef.status, 0, `包内默认 validate 应退出 0: ${vdef.stderr}`);
    assert.strictEqual(jdef.data.summary.languageVersion, '0.4', '包内默认语言版本应为 0.4');
    // 0.1 显式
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
    // 0.4 显式：第六游戏样本 minesweeper validate
    const v04 = runNodeIn(packDir, ['src/cli.js', 'validate', '--lang', '0.4', '--system', 'examples-v0.4/minesweeper/system.chalk', '--content', 'examples-v0.4/minesweeper/content.chalkc', '--json']);
    const j04 = JSON.parse(v04.stdout);
    assert.strictEqual(v04.status, 0, `包内 0.4 validate 应退出 0: ${v04.stderr}`);
    assert.ok(j04.ok === true && j04.data.valid === true, '包内 0.4 validate 应 valid');
    const s04 = j04.data.summary;
    assert.strictEqual(s04.languageVersion, '0.4', '0.4 summary.languageVersion 应为 "0.4"');
    assert.strictEqual(s04.enums, 2, '0.4 样本枚举数 2');
    assert.deepStrictEqual(s04.tables, { static: 1, save: 3 }, '0.4 样本表计数 静态 1 / 存档 3');
    assert.strictEqual(s04.rules, 9, '0.4 样本规则数 9');
    assert.strictEqual(s04.ruleRelations, 6, '0.4 样本规则关系数 6');
    assert.strictEqual(s04.operations, 5, '0.4 样本操作数 5');
    assert.strictEqual(s04.commands, 5, '0.4 样本命令数 5');
    assert.deepStrictEqual(s04.contentPack, { name: 'minesweeper', version: 1 }, '0.4 样本内容包');
    // 0.4 命令执行：tictactoe place(2,1,"O") 提交
    const ex04 = runNodeIn(packDir, ['src/cli.js', 'run', '--lang', '0.4', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--command', 'place', '--args', '{"x":2,"y":1,"m":"O"}', '--execute', '--expected-revision', '0', '--request-id', 't61-smoke', '--json']);
    const je04 = JSON.parse(ex04.stdout);
    assert.strictEqual(ex04.status, 0, `包内 0.4 run 应退出 0: ${ex04.stderr}`);
    assert.ok(je04.ok === true && je04.data.result.status === 'committed', '包内 0.4 run 应 committed');
    const diff04 = je04.data.result.diff;
    assert.strictEqual(diff04[0].table, 'Cell', '0.4 run diff 应写 Cell 表');
    assert.deepStrictEqual(diff04[0].added, [[2, 1, 'O']], '0.4 run diff added 应为 [[2,1,"O"]]');
    // 0.4 prove 文本证明树
    const pv04 = runNodeIn(packDir, ['src/cli.js', 'prove', '--lang', '0.4', '--system', 'examples-v0.4/tictactoe/system.chalk', '--content', 'examples-v0.4/tictactoe/content.chalkc', '--relation', 'Win', '--tuple', '["X"]']);
    assert.strictEqual(pv04.status, 0, `包内 0.4 prove 应退出 0: ${pv04.stderr || pv04.stdout.slice(-200)}`);
    assert.ok(/^proven: true\s+relation: Win\s+tuple: \["X"\]\s+nodes: 4$/m.test(pv04.stdout), '包内 prove 摘要行应为 proven: true 且 nodes: 4');
    assert.ok(/rule Win \["X"\] \(#R\d+ stratum=\d+\)/.test(pv04.stdout), '包内 prove 应打印 rule Win 树形节点');
    // 0.2 边界演示
    const demo = runNodeIn(packDir, ['scripts/demo-boundary-02.js']);
    assert.strictEqual(demo.status, 0, `包内 demo-boundary-02 应退出 0: ${demo.stderr || demo.stdout.slice(-300)}`);
    assert.ok(demo.stdout.includes('DEMO PASS'), 'demo-boundary-02 应打印 DEMO PASS');
    // 包内自包含：Workbench 手册页在位、文档链接 0 断链、0.4 核心套件 29/29
    const manualAbs = path.join(packDir, 'docs', 'manual', 'workbench.html');
    assert.ok(fs.existsSync(manualAbs) && fs.statSync(manualAbs).size > 1000, '包内应含 Workbench 手册页 docs/manual/workbench.html');
    const links = runNodeIn(packDir, ['scripts/check-doc-links.js']);
    assert.strictEqual(links.status, 0, `包内 check-doc-links 应退出 0: ${links.stdout.slice(-300)}${links.stderr.slice(-200)}`);
    assert.ok(/DOC-LINKS files=\d+ checked=\d+ broken=0/.test(links.stdout), '包内文档链接应 0 断链');
    const core04Code = "const names=['t54-enum-source.js','t55-namespace.js','t56-macro.js','t57-compilegen.js','t58-rm63.js','t59-lib.js','t60-r6.js'];const lang=require('./src/core/lang.js');const all=[];for(const n of names){lang.reset();all.push(...require('./tests-v0.4/'+n).run());}const failed=all.filter(x=>!x.ok);console.log('V04-CORE total='+all.length+' passed='+(all.length-failed.length)+' failed='+failed.length);if(failed.length)process.exit(1);";
    const core = runNodeIn(packDir, ['-e', core04Code]);
    assert.strictEqual(core.status, 0, `包内 0.4 核心套件应全过: ${core.stdout.slice(-400)}${core.stderr.slice(-200)}`);
    assert.ok(core.stdout.includes('V04-CORE total=29 passed=29 failed=0'), '包内 0.4 核心套件应 29/29');
    // 包内阶段 1 / P2 收口套件（2027-01-01 补进包）
    const p2 = runNodeIn(packDir, ['tests-p2/run.js']);
    assert.strictEqual(p2.status, 0, `包内阶段 1 套件应全过: ${p2.stdout.slice(-400)}${p2.stderr.slice(-200)}`);
    assert.ok(p2.stdout.includes('p2 SUITE suites=1 total=6 passed=6 failed=0'), '包内阶段 1 套件应 6/6');
  });

  // ---------- T-61-04 打包脚本 CLI ----------
  t('T-61-04/pack-cli', '打包脚本 CLI：--help 用法含本脚本名；带冒烟实跑输出 PACK PASS + PACK SMOKE 15 步 ok；拒绝覆盖非本脚本产物目录', () => {
    const help = runNodeIn(ROOT, [PACK_SCRIPT, '--help']);
    assert.strictEqual(help.status, 0, '--help 应退出 0');
    assert.ok(help.stdout.includes('package-release-04.js'), '--help 用法应写本脚本名 package-release-04.js');

    const cliRel = path.join(tmp.rel, 'chalk-0.4.0-cli').split(path.sep).join('/');
    // 故意在外部 CHALK_LANG=0.4 下运行：打包冒烟必须剥离父环境，否则包内 0.2/R5 套件以 0.4 为默认语言会失败
    const run1 = runNodeIn(ROOT, [PACK_SCRIPT, '--out', cliRel], { CHALK_LANG: '0.4' });
    assert.strictEqual(run1.status, 0, `带冒烟打包应退出 0（外部 CHALK_LANG=0.4 不得影响冒烟）: ${run1.stderr || run1.stdout.slice(-400)}`);
    assert.ok(/PACK PASS files=\d+ bytes=\d+ out=\S+ zip=\S+ zipBytes=\d+ zipEntries=\d+ filesDigest=[0-9a-f]{16} manifestSha256=[0-9a-f]{16}/.test(run1.stdout), '应输出 PACK PASS 摘要行');
    assert.ok(run1.stdout.includes(SMOKE_LINE), `应输出 PACK SMOKE 15 步全 ok（含包内 0.2 / R5 / 0.3 核心 / 0.4 核心 / 阶段 1 套件与文档链接自检）: ${run1.stdout.slice(-400)}`);
    assert.ok(!run1.stdout.includes('PACK FAIL'), '不应出现 PACK FAIL');
    const cliDir = path.join(tmp.abs, 'chalk-0.4.0-cli');
    assert.ok(fs.existsSync(path.join(cliDir, 'MANIFEST.json')), '带冒烟打包应产出 MANIFEST.json');
    assert.ok(fs.existsSync(`${cliDir}.zip`), '带冒烟打包应产出 zip');
    const cliManifest = JSON.parse(fs.readFileSync(path.join(cliDir, 'MANIFEST.json'), 'utf8'));
    assert.strictEqual(cliManifest.version, '0.4.0', '带冒烟打包 MANIFEST 版本应为 0.4.0');
    assert.strictEqual(cliManifest.releaseVersion, '0.4', '带冒烟打包 MANIFEST releaseVersion 应为 0.4');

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

  // ---------- T-61-05 版本口径与状态同步 ----------
  t('T-61-05/version-sync', '版本口径与状态同步（VERSIONING §13 / README / docs README / 0.2 README / ROADMAP / GOALS / 规范 / tests README / CLI --help）；默认 0.4（显式 0.1 回退）', () => {
    const versioning = read('docs/VERSIONING.md');
    assert.ok(versioning.includes('0.4 内部发布'), 'VERSIONING 应记 0.4 内部发布');
    assert.ok(versioning.includes('## 13. 2026-12-31 更新：0.4 内部发布'), 'VERSIONING 应有 §13 0.4 内部发布更新');
    for (const kw of ['package-release-04.js', 'dist/chalk-0.4.0', 'CHALK-SPEC-v0.4.md', 'RELEASE-NOTES-v0.4.md', '37/37', '29/29', '0.3 内部发布', '## 9. 2026-12-31 更新：0.3 内部发布', '0.2 内部发布', '## 4. 2026-12-31 更新：0.2 内部发布']) {
      assert.ok(versioning.includes(kw), `VERSIONING 应含 ${kw}`);
    }

    const readme = read('README.md');
    for (const kw of ['0.4 内部发布', 'package-release-04.js', 'chalk-0.4.0', '37/37', 'RELEASE-NOTES-v0.4.md', 'tests-v0.4', 'lib/README.md', 'examples-v0.4']) {
      assert.ok(readme.includes(kw), `README 应含 ${kw}`);
    }
    for (const kw of ['0.3 内部发布', 'CHALK-SPEC-v0.3.md', 'RELEASE-NOTES-v0.3.md', 'Gate R4 达成', 'tests-v0.3', '26/26', '0.2 内部发布', 'RELEASE-NOTES-v0.2.md', '78/78', 'T-35', 'package-release.js']) {
      assert.ok(readme.includes(kw), `README 应保留 ${kw}`);
    }

    const docsReadme = read('docs/README.md');
    for (const kw of ['0.4 内部发布', '0.4 发布包', 'release-0.4', '37/37', 'CHALK-SPEC-v0.4.md', 'RELEASE-NOTES-v0.4.md', 'package-release-04.js']) {
      assert.ok(docsReadme.includes(kw), `docs/README 应含 ${kw}`);
    }
    for (const kw of ['0.3 内部发布', '0.3 发布包', 'release-0.3', '26/26', 'CHALK-SPEC-v0.3.md', 'RELEASE-NOTES-v0.3.md', 'RM-35 完成', 'Gate R3 达成', '78/78', 'R4-5', 'Gate R4 达成']) {
      assert.ok(docsReadme.includes(kw), `docs/README 应保留 ${kw}`);
    }

    const r02 = read('docs/0.2/README.md');
    for (const kw of ['0.4 发布包', '0.4 内部发布', 'package-release-04.js', 'T-61', '37/37', 'release-0.4']) {
      assert.ok(r02.includes(kw), `docs/0.2/README 应含 ${kw}`);
    }
    for (const kw of ['0.3 发布包', '0.3 内部发布', 'package-release-03.js', 'T-42', '26/26', 'release-0.3', 'RM-35 完成', 'Gate R3 达成', '78/78', 'R4-5', 'Gate R4 达成']) {
      assert.ok(r02.includes(kw), `docs/0.2/README 应保留 ${kw}`);
    }

    const roadmap = read('docs/0.2/10-ROADMAP.md');
    for (const kw of ['0.4 发布包', '0.4 内部发布', 'package-release-04.js', 'T-61', '37/37', 'release-0.4']) {
      assert.ok(roadmap.includes(kw), `10-ROADMAP 应含 ${kw}`);
    }
    for (const kw of ['0.3 发布包', '0.3 内部发布', 'package-release-03.js', 'T-42', '26/26', 'release-0.3', 'Gate R4 达成判定', '../spec/CHALK-SPEC-v0.3.md', '../RELEASE-NOTES-v0.3.md', 'R4-5', 'RM-35', 'Gate R3 达成', 'R3 收口']) {
      assert.ok(roadmap.includes(kw), `10-ROADMAP 应保留 ${kw}`);
    }

    const goals = read('docs/CHALK-0.2-GOALS.md');
    for (const kw of ['0.4 发布包', '0.4 内部发布', '37/37', 'release-0.4']) {
      assert.ok(goals.includes(kw), `GOALS 应含 ${kw}`);
    }
    for (const kw of ['0.3 发布包', '0.3 内部发布', '26/26', 'R4-5', 'Gate R4 达成']) {
      assert.ok(goals.includes(kw), `GOALS 应保留 ${kw}`);
    }

    const spec = read(SPEC_V04);
    for (const kw of ['0.4 内部发布', 'package-release-04.js', 'T-61', '37/37']) {
      assert.ok(spec.includes(kw), `CHALK-SPEC-v0.4 应含 ${kw}`);
    }

    const t04 = read('tests-v0.4/README.md');
    for (const kw of ['T-61', '37/37', 'release-0.4']) {
      assert.ok(t04.includes(kw), `tests-v0.4/README 应含 ${kw}`);
    }
    const t03 = read('tests-v0.3/README.md');
    for (const kw of ['T-42', '26/26', '26 用例', 'release-0.3']) {
      assert.ok(t03.includes(kw), `tests-v0.3/README 应保留 ${kw}`);
    }

    // CLI --help 口径；默认 0.4（2027-01-01 决策 D1），显式 0.1 回退
    const help = runNodeIn(ROOT, ['src/cli.js', '--help']);
    assert.strictEqual(help.status, 0, 'CLI --help 应退出 0');
    assert.ok(help.stdout.includes('0.4 当前内部发布') && help.stdout.includes('0.3 已内部发布'), '--help 应标明 0.4 当前内部发布 / 0.3 已内部发布');
    const vdef = runNodeIn(ROOT, ['src/cli.js', 'validate', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    assert.strictEqual(vdef.status, 0, '默认 CLI validate 应退出 0');
    assert.strictEqual(JSON.parse(vdef.stdout).data.summary.languageVersion, '0.4', '默认语言版本应为 0.4');
    const v01 = runNodeIn(ROOT, ['src/cli.js', 'validate', '--lang', '0.1', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    assert.strictEqual(v01.status, 0, '显式 0.1 CLI validate 应退出 0');
    assert.strictEqual(JSON.parse(v01.stdout).data.summary.languageVersion, '0.9-r1', '显式 0.1 应为 0.9-r1');
  });

  // ---------- T-61-06 冻结面保持 ----------
  t('T-61-06/frozen-surfaces', '冻结面保持：v0.1 164 条款、v0.2/v0.3 卷 B 逐字相等、旧发布说明口径、旧打包脚本不含 0.4 物料、0 新错误码/Host 21 方法/保留字不变', () => {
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

    const v03 = norm(read(SPEC_V03));
    assert.ok(v03.includes('SPEC-VERSION: 0.3') && v03.includes('RELEASED: 2026-12-31'), 'v0.3 规范头部标记应保持');
    assert.ok(v03.includes('S-08-01'), 'v0.3 规范 S-08 条款应保持');
    const v04 = read(SPEC_V04);
    assert.strictEqual(verbatimBody(v04, BEGIN_V03, END_V03), v03, 'v0.4 卷 B 应仍与 CHALK-SPEC-v0.3.md 全文逐字相等');
    const v04norm = norm(v04);
    assert.ok(v04norm.includes('SPEC-VERSION: 0.4'), 'v0.4 规范头部 SPEC-VERSION 应保持');

    const rn02 = read(RN_V02);
    assert.ok(rn02.includes('0.2 规范版本**内部发布') && rn02.includes('不是正式发布') && rn02.includes('78/78'), 'RELEASE-NOTES-v0.2 口径应未改');
    const rn03 = read(RN_V03);
    assert.ok(rn03.includes('0.3 规范版本**内部发布') && rn03.includes('不是正式发布') && rn03.includes('26/26'), 'RELEASE-NOTES-v0.3 口径应未改');

    // 0.2 / 0.3 发布物料清单未混入 0.4 物料（0.4 发布包只由 package-release-04.js 清单列出）
    const pack02 = read(PACK_V02_SCRIPT);
    assert.ok(pack02.includes("'docs/spec/CHALK-SPEC-v0.2.md'"), 'package-release.js 清单应保持 0.2 规范');
    assert.ok(!pack02.includes('CHALK-SPEC-v0.3.md') && !pack02.includes('RELEASE-NOTES-v0.3.md'), 'package-release.js 不应混入 0.3 物料');
    assert.ok(!pack02.includes('CHALK-SPEC-v0.4.md') && !pack02.includes('RELEASE-NOTES-v0.4.md'), 'package-release.js 不应混入 0.4 物料');
    assert.ok(!pack02.includes('chalk-0.3.0') && !pack02.includes('chalk-0.4.0'), 'package-release.js 不应指向 0.3 / 0.4 包');

    const pack03 = read(PACK_V03_SCRIPT);
    assert.ok(pack03.includes("PACKAGE_VERSION = '0.3.0'") && pack03.includes("available: ['0.1', '0.2', '0.3']"), 'package-release-03.js 仍应为 0.3 包（available 仅 0.1/0.2/0.3）');
    assert.ok(!pack03.includes('chalk-0.4.0') && !pack03.includes("PACKAGE_VERSION = '0.4.0'"), 'package-release-03.js 不应指向 0.4 包');

    // 0 新错误码：错误码表仍 104 行；Host 21 方法；0.4 保留字仍 IF/ELSE/VIEWER
    const errorDoc = read('docs/ERROR-CODES.md');
    const codeRows = (errorDoc.match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
    assert.strictEqual(codeRows, 104, `错误码表应保持 104 行（0 新错误码），实际 ${codeRows}`);
    const api = require(path.join(ROOT, 'src', 'host', 'api.js'));
    assert.strictEqual(api.API_VERSION, '1.0', 'API_VERSION 应保持 1.0');
    assert.strictEqual(api.METHODS.length, 21, 'Host API 方法数应保持 21');
    const lang = require(path.join(ROOT, 'src', 'core', 'lang.js'));
    const prevLang = lang.id();
    lang.set('0.4');
    assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER'], '0.4 保留字应保持 IF/ELSE/VIEWER');
    lang.set(prevLang);

    for (const rel of [
      'examples/buy-item/system.chalk', 'examples-v0.2/battle/system.chalk',
      'examples-v0.3/library/system.chalk', 'examples-v0.3/tictactoe/system.chalk',
      'examples-v0.4/minesweeper/system.chalk', 'lib/geo.chalk',
      'tests/run.js', 'tests-v0.2/run.js', 'tests-v0.2/t35-release.js',
      'tests-v0.3/run.js', 'tests-v0.3/t40-fieldblock.js', 'tests-v0.3/t41-release.js', 'tests-v0.3/t42-package.js',
      'tests-v0.4/run.js', 'tests-v0.4/t54-enum-source.js', 'tests-v0.4/t61-package04.js',
      'tests-r5/run.js', 'scripts/package-release.js', 'scripts/package-release-03.js',
      'scripts/package-release-04.js', 'scripts/save-relabel.js',
    ]) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `冻结面/套件文件应在位: ${rel}`);
    }
  });

  // ---------- T-61-07 0.2 / 0.3 发布物料可复建且身份不变 ----------
  t('T-61-07/prev-packages-rebuild', '0.2 / 0.3 打包脚本身份不变（重建内容随当前仓库增长、不等于历史包）：package-release.js 仍产出 chalk-0.2.0、package-release-03.js 仍产出 chalk-0.3.0（version / available / 不含 0.4 包名；zip = 文件数 + 1）', () => {
    // 0.2
    const out02Rel = path.join(tmp.rel, 'legacy', 'chalk-0.2.0').split(path.sep).join('/');
    const r02 = spawnSync(process.execPath, [path.join(ROOT, PACK_V02_SCRIPT), '--out', out02Rel, '--no-smoke', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r02.status, 0, `0.2 package-release 应退出 0，实际 ${r02.status}: ${r02.stderr || r02.stdout.slice(-400)}`);
    const res02 = JSON.parse(r02.stdout);
    assert.ok(res02.files > 0 && res02.zipEntries === res02.files + 1, '0.2 包 zipEntries 应为 files+1');
    const mf02 = JSON.parse(fs.readFileSync(path.join(tmp.abs, 'legacy', 'chalk-0.2.0', 'MANIFEST.json'), 'utf8'));
    assert.strictEqual(mf02.version, '0.2.0', '0.2 包版本仍为 0.2.0');
    assert.strictEqual(mf02.releaseVersion, '0.2', '0.2 包 releaseVersion 仍为 0.2');
    assert.strictEqual(mf02.releaseStatus, 'internal-release', '0.2 包仍为内部发布');
    assert.deepStrictEqual(mf02.languageVersions.available, ['0.1', '0.2'], '0.2 包只列 0.1 / 0.2');
    const paths02 = mf02.files.map((f) => f.path);
    assert.ok(paths02.includes('docs/spec/CHALK-SPEC-v0.2.md') && paths02.includes('docs/RELEASE-NOTES-v0.2.md'), '0.2 包应含 0.2 规范与发布说明');
    assert.ok(!paths02.includes('docs/spec/CHALK-SPEC-v0.3.md') && !paths02.includes('docs/spec/CHALK-SPEC-v0.4.md'), '0.2 包不应含 0.3/0.4 规范');
    const names02 = listZipEntries(path.join(tmp.abs, 'legacy', 'chalk-0.2.0.zip'));
    assert.strictEqual(names02.length, mf02.files.length + 1, '0.2 包 zip 条目数应为文件数 + MANIFEST');
    assert.ok(names02.every((n) => n.startsWith('chalk-0.2.0/')), '0.2 包 zip 条目应以 chalk-0.2.0/ 为前缀');

    // 0.3
    const out03Rel = path.join(tmp.rel, 'legacy', 'chalk-0.3.0').split(path.sep).join('/');
    const r03 = spawnSync(process.execPath, [path.join(ROOT, PACK_V03_SCRIPT), '--out', out03Rel, '--no-smoke', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r03.status, 0, `0.3 package-release-03 应退出 0，实际 ${r03.status}: ${r03.stderr || r03.stdout.slice(-400)}`);
    const res03 = JSON.parse(r03.stdout);
    assert.ok(res03.files > 0 && res03.zipEntries === res03.files + 1, '0.3 包 zipEntries 应为 files+1');
    const mf03 = JSON.parse(fs.readFileSync(path.join(tmp.abs, 'legacy', 'chalk-0.3.0', 'MANIFEST.json'), 'utf8'));
    assert.strictEqual(mf03.version, '0.3.0', '0.3 包版本仍为 0.3.0');
    assert.strictEqual(mf03.releaseVersion, '0.3', '0.3 包 releaseVersion 仍为 0.3');
    assert.strictEqual(mf03.releaseStatus, 'internal-release', '0.3 包仍为内部发布');
    assert.deepStrictEqual(mf03.languageVersions.available, ['0.1', '0.2', '0.3'], '0.3 包 available 仍为 0.1 / 0.2 / 0.3');
    const paths03 = mf03.files.map((f) => f.path);
    assert.ok(paths03.includes('docs/spec/CHALK-SPEC-v0.3.md') && paths03.includes('docs/RELEASE-NOTES-v0.3.md'), '0.3 包应含 0.3 规范与发布说明');
    assert.ok(paths03.includes('lib/geo.chalk') && paths03.includes('examples-v0.4/minesweeper/system.chalk'), '0.3 包白名单仍含 lib 与 examples-v0.4（R6 后）');
    const names03 = listZipEntries(path.join(tmp.abs, 'legacy', 'chalk-0.3.0.zip'));
    assert.strictEqual(names03.length, mf03.files.length + 1, '0.3 包 zip 条目数应为文件数 + MANIFEST');
    assert.ok(names03.every((n) => n.startsWith('chalk-0.3.0/')), '0.3 包 zip 条目应以 chalk-0.3.0/ 为前缀');
  });

  // ---------- T-61-08 证据与发布收口 ----------
  t('T-61-08/evidence-release', '证据在位有内容：rel04-summary.json / rel04-pack.txt / rel04-v04-suite.txt / rel04-v03-suite.txt / rel04-v02-suite.txt / rel04-v01-full-reg.txt / rel04-self-in-package.txt / rel04-landing-map.md / README；数字与发布一致', () => {
    for (const rel of [
      `${REL_DIR}/rel04-summary.json`, `${REL_DIR}/rel04-pack.txt`, `${REL_DIR}/rel04-v04-suite.txt`,
      `${REL_DIR}/rel04-v03-suite.txt`, `${REL_DIR}/rel04-v02-suite.txt`, `${REL_DIR}/rel04-v01-full-reg.txt`,
      `${REL_DIR}/rel04-self-in-package.txt`, `${REL_DIR}/rel04-landing-map.md`, `${REL_DIR}/README.md`,
    ]) {
      const abs = path.join(ROOT, rel);
      assert.ok(fs.existsSync(abs), `证据文件应在位: ${rel}`);
      assert.ok(fs.statSync(abs).size > 200, `证据文件应有实质内容: ${rel}`);
    }

    const summary = JSON.parse(read(`${REL_DIR}/rel04-summary.json`));
    assert.strictEqual(summary.schema, 'chalk-rel04-evidence/1', 'summary schema');
    assert.ok(summary.task && /0\.4 发布包/.test(summary.task), 'summary.task 应标明 0.4 发布包');
    assert.strictEqual(summary.date, '2026-12-31', 'summary.date');
    assert.ok(summary.package, 'summary.package 应存在');
    assert.strictEqual(summary.package.name, 'chalk', 'summary.package.name');
    assert.strictEqual(summary.package.version, '0.4.0', 'summary.package.version');
    assert.strictEqual(summary.package.releaseVersion, '0.4', 'summary.package.releaseVersion');
    assert.strictEqual(summary.package.releaseStatus, 'internal-release', 'summary.package.releaseStatus');
    assert.ok(/^[0-9a-f]{64}$/.test(summary.package.filesDigest || ''), 'summary.package.filesDigest 应为 64 位十六进制');
    assert.ok(!/^0+$/.test(summary.package.filesDigest || ''), 'summary.package.filesDigest 不得为全 0 占位');
    assert.ok(summary.package.files > 1000, `summary.package.files 应为真实构建数字（>1000），实际 ${summary.package.files}`);
    assert.ok(summary.package.bytes > 1000000, `summary.package.bytes 应为真实构建数字（>1000000），实际 ${summary.package.bytes}`);
    assert.ok(summary.package.zipBytes > 100000, `summary.package.zipBytes 应为真实构建数字（>100000），实际 ${summary.package.zipBytes}`);
    assert.strictEqual(summary.package.zipEntries, summary.package.files + 1, 'summary.package.zipEntries 应为 files + 1（含 MANIFEST.json）');
    assert.strictEqual(summary.tests.v04Suite.total, 37, 'summary 记 0.4 套件 37');
    assert.strictEqual(summary.tests.v04Suite.suites, 8, 'summary 记 0.4 套件 8 套件');
    assert.strictEqual(summary.tests.v04Suite.passed, 37, 'summary 记 0.4 套件 passed=37');
    assert.strictEqual(summary.tests.v04Suite.failed, 0, 'summary 记 0.4 套件 failed=0');
    assert.deepStrictEqual(summary.tests.v04Suite.breakdown, { 'T-54': 4, 'T-55': 5, 'T-56': 4, 'T-57': 4, 'T-58': 4, 'T-59': 3, 'T-60': 5, 'T-61': 8 }, 'summary 记 0.4 套件分项 4/5/4/4/4/3/5/8');
    assert.strictEqual(summary.tests.v03Suite.total, 26, 'summary 记 0.3 套件 26');
    assert.strictEqual(summary.tests.v03Suite.passed, 26, 'summary 记 0.3 套件 passed=26');
    assert.strictEqual(summary.tests.v02Suite.total, 78, 'summary 记 0.2 套件 78');
    assert.strictEqual(summary.tests.v02Suite.passed, 78, 'summary 记 0.2 套件 passed=78');
    assert.strictEqual(summary.tests.v01FullReg.suites, 20, 'summary 记 0.1 全量 20 套件');
    assert.strictEqual(summary.tests.v01FullReg.passed, 20, 'summary 记 0.1 全量 passed=20');
    assert.strictEqual(summary.tests.r5Suite.total, 34, 'summary 记 R5 套件 34');
    assert.ok(summary.r6 && /关闭/.test(summary.r6.status || ''), 'summary.r6 应记关闭');

    const packTxt = read(`${REL_DIR}/rel04-pack.txt`);
    assert.ok(/PACK PASS files=\d+ bytes=\d+ out=dist\/chalk-0\.4\.0 zip=dist\/chalk-0\.4\.0\.zip/.test(packTxt), 'rel04-pack.txt 应含 PACK PASS');
    assert.ok(packTxt.includes(SMOKE_LINE_14), 'rel04-pack.txt 应含 14 步冒烟 ok 行（2026-12-31 时点）');
    // 摘要数字须为真实构建输出，并与 rel04-summary.json 的 package 数字一致（非占位/非过期种子）
    const packM = /PACK PASS files=(\d+) bytes=(\d+) out=dist\/chalk-0\.4\.0 zip=dist\/chalk-0\.4\.0\.zip zipBytes=(\d+) zipEntries=(\d+) filesDigest=([0-9a-f]{16}) manifestSha256=([0-9a-f]{16})/.exec(packTxt);
    assert.ok(packM, 'rel04-pack.txt 的 PACK PASS 行应含 files/bytes/zipBytes/zipEntries/filesDigest/manifestSha256');
    assert.strictEqual(Number(packM[1]), summary.package.files, 'rel04-pack.txt files 应与 summary.package.files 一致');
    assert.strictEqual(Number(packM[2]), summary.package.bytes, 'rel04-pack.txt bytes 应与 summary.package.bytes 一致');
    assert.strictEqual(Number(packM[3]), summary.package.zipBytes, 'rel04-pack.txt zipBytes 应与 summary.package.zipBytes 一致');
    assert.strictEqual(Number(packM[4]), summary.package.zipEntries, 'rel04-pack.txt zipEntries 应与 summary.package.zipEntries 一致');
    assert.ok(summary.package.filesDigest.startsWith(packM[5]), 'summary.package.filesDigest 应以 rel04-pack.txt 的 filesDigest 前缀开头（同一次构建）');
    assert.ok(summary.packageSelfCheck, 'summary 应记 packageSelfCheck（解压后包内自检）');
    assert.strictEqual(summary.packageSelfCheck.unpackedSmokeSteps, 14, 'packageSelfCheck.unpackedSmokeSteps 应为 14');
    assert.strictEqual(summary.packageSelfCheck.smokeLine, SMOKE_LINE_14, 'packageSelfCheck.smokeLine 应与 14 步 PACK SMOKE 行一致');
    assert.strictEqual(summary.packageSelfCheck.v04CoreInPackage, '29/29', 'packageSelfCheck.v04CoreInPackage 应为 29/29');
    assert.strictEqual(summary.packageSelfCheck.v04SuiteInPackage, '37/37', 'packageSelfCheck.v04SuiteInPackage 应为 37/37');
    assert.strictEqual(summary.packageSelfCheck.v03SuiteInPackage, '26/26', 'packageSelfCheck.v03SuiteInPackage 应为 26/26');
    assert.strictEqual(summary.packageSelfCheck.v02SuiteInPackage, '78/78', 'packageSelfCheck.v02SuiteInPackage 应为 78/78');
    assert.strictEqual(summary.packageSelfCheck.r5SuiteInPackage, '34/34', 'packageSelfCheck.r5SuiteInPackage 应为 34/34');
    assert.strictEqual(summary.packageSelfCheck.v01FullRegInPackage, '20/20', 'packageSelfCheck.v01FullRegInPackage 应为 20/20');
    assert.strictEqual(summary.packageSelfCheck.docLinksInPackage, 'broken=0', 'packageSelfCheck.docLinksInPackage 应为 broken=0');
    assert.strictEqual(summary.packageSelfCheck.manualHtml, true, 'packageSelfCheck.manualHtml 应为 true');

    for (const rel of ['rel04-pack.txt', 'rel04-v04-suite.txt', 'rel04-v03-suite.txt', 'rel04-v02-suite.txt', 'rel04-v01-full-reg.txt', 'rel04-self-in-package.txt']) {
      assert.ok(!/PENDING|bootstrap placeholder/.test(read(`${REL_DIR}/${rel}`)), `${rel} 不得为占位/种子文本（须为实跑输出）`);
    }
    const selfPkg = read(`${REL_DIR}/rel04-self-in-package.txt`);
    assert.ok(selfPkg.includes('解压') && selfPkg.includes('$ node tests-v0.4/run.js'), 'rel04-self-in-package.txt 应记录解压副本内的自验命令');
    for (const kw of [
      'v0.4 SUITE suites=8 total=37 passed=37 failed=0', 'v0.3 SUITE suites=3 total=26 passed=26 failed=0',
      'v0.2 SUITE suites=7 total=78 passed=78 failed=0', 'r5 SUITE suites=3 total=34 passed=34 failed=0',
      'FULL-REGRESSION PASS suites=20 passed=20 failed=0', 'broken=0',
    ]) {
      assert.ok(selfPkg.includes(kw), `rel04-self-in-package.txt 应含 ${kw}`);
    }
    const v04Txt = read(`${REL_DIR}/rel04-v04-suite.txt`);
    assert.ok(/v0\.4 SUITE suites=8 total=37 passed=37 failed=0/.test(v04Txt), 'rel04-v04-suite.txt 应含 37/37 汇总行');
    const v03Txt = read(`${REL_DIR}/rel04-v03-suite.txt`);
    assert.ok(/v0\.3 SUITE suites=3 total=26 passed=26 failed=0/.test(v03Txt), 'rel04-v03-suite.txt 应含 26/26 汇总行');
    const v02Txt = read(`${REL_DIR}/rel04-v02-suite.txt`);
    assert.ok(/v0\.2 SUITE suites=7 total=78 passed=78 failed=0/.test(v02Txt), 'rel04-v02-suite.txt 应含 78/78 汇总行');
    const fullTxt = read(`${REL_DIR}/rel04-v01-full-reg.txt`);
    assert.ok(/FULL-REGRESSION PASS suites=20 passed=20 failed=0/.test(fullTxt), 'rel04-v01-full-reg.txt 应含 20/20 汇总行');

    const evReadme = read(`${REL_DIR}/README.md`);
    for (const kw of ['0.4 发布包', '0.4 内部发布', 'rel04-summary.json', 'rel04-pack.txt', 'T-61', 'scripts/package-release-04.js', '时点']) {
      assert.ok(evReadme.includes(kw), `release-0.4/README 应含 ${kw}`);
    }
    const map = read(`${REL_DIR}/rel04-landing-map.md`);
    for (const kw of ['T-61', '0.4 发布包', '37/37', '0.4 内部发布']) {
      assert.ok(map.includes(kw), `rel04-landing-map 应含 ${kw}`);
    }
  });

  // ---------- T-61-09 0.4 对外分发包 ----------
  t('T-61-09/external-package', '0.4 对外分发包：releaseStatus=external-package / deliveryStage 含对外发行准备中与 BL-40；含 LICENSE/NOTICE 与交付物；不含 tests* / prototypes / 内部文档；zip = 文件数 + 1；冒烟 4 步 ok', () => {
    const extRel = path.join(tmp.rel, 'chalk-0.4.0-external').split(path.sep).join('/');
    const extDir = path.join(tmp.abs, 'chalk-0.4.0-external');
    const r = spawnSync(process.execPath, [path.join(ROOT, PACK_EXT_SCRIPT), '--out', extRel, '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r.status, 0, `package-release-04-external 应退出 0，实际 ${r.status}: ${r.stderr || r.stdout.slice(-400)}`);
    const res = JSON.parse(r.stdout);
    assert.strictEqual(res.releaseStatus, 'external-package', '对外包 releaseStatus 应为 external-package');
    assert.ok(res.files > 100 && res.zipEntries === res.files + 1, `对外包 zipEntries 应为 files+1，实际 files=${res.files} zipEntries=${res.zipEntries}`);
    assert.ok(res.smoke && res.smoke.ok === true, `对外包冒烟应通过: ${JSON.stringify(res.smoke)}`);
    assert.deepStrictEqual(res.smoke.steps.map((s) => s.name), ['validate-0.4-tictactoe', 'validate-0.4-tetris', 'execute-0.4-place', 'license-notice'], '对外包冒烟 4 步名称');
    assert.ok(res.smoke.steps.every((s) => s.ok), '对外包冒烟每步应 ok');

    const mfPath = path.join(extDir, 'MANIFEST.json');
    assert.ok(fs.existsSync(mfPath), '对外包应生成 MANIFEST.json');
    const em = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    assert.strictEqual(em.schema, 'chalk-release-package/1', '对外包 MANIFEST schema');
    assert.strictEqual(em.name, 'chalk', '对外包名');
    assert.strictEqual(em.version, '0.4.0', '对外包版本 0.4.0');
    assert.strictEqual(em.releaseVersion, '0.4', '对外包 releaseVersion');
    assert.strictEqual(em.releaseStatus, 'external-package', '对外包 MANIFEST releaseStatus');
    assert.ok(typeof em.deliveryStage === 'string' && em.deliveryStage.includes('对外发行准备中') && em.deliveryStage.includes('BL-40'), 'deliveryStage 应标明对外发行准备中与 BL-40 未签字');
    assert.strictEqual(em.languageVersions.default, '0.4', '对外包默认语言版本 0.4');
    assert.deepStrictEqual(em.languageVersions.available, ['0.1', '0.2', '0.3', '0.4'], '对外包可用语言版本');
    assert.ok(/^[0-9a-f]{40}$/.test(em.gitRevisionFull || ''), '对外包 gitRevisionFull 应为 40 位十六进制');
    assert.strictEqual(typeof em.dirty, 'boolean', '对外包 dirty 应为布尔');
    assert.ok(/^[0-9a-f]{64}$/.test(em.sourceDigest || ''), '对外包 sourceDigest 应为 64 位十六进制');
    assert.ok(Array.isArray(em.sourceDigestScope) && em.sourceDigestScope.includes('src/'), '对外包 sourceDigestScope 应列出覆盖前缀');
    assert.ok(Array.isArray(em.excludedPrefixes) && em.excludedPrefixes.includes('tests/') && em.excludedPrefixes.includes('docs/audit/'), '对外包 excludedPrefixes 应列出内部前缀');

    const paths = em.files.map((f) => f.path);
    for (const rel of [
      'LICENSE', 'NOTICE', 'README.md', 'src/cli.js', 'src/host/api.js',
      'docs/spec/CHALK-SPEC-v0.4.md', 'docs/RELEASE-NOTES-v0.4.md', 'docs/HOST-API-V1.md', 'docs/ERROR-CODES.md',
      'docs/WORKBENCH-MANUAL.md', 'docs/manual/workbench.html',
      'lib/README.md', 'lib/geo.chalk',
      'examples-v0.4/tictactoe/system.chalk', 'examples-v0.4/tictactoe/content.chalkc',
      'examples-v0.4/five-games/tetris/system.chalk', 'examples-v0.4/five-games/tetris/content.chalkc',
      'workbench/server.js', 'workbench/public/index.html', 'plugins/rider-chalk/README.md',
      'docs/adr/0032-license-and-round2-delivery-decisions.md',
    ]) {
      assert.ok(paths.includes(rel), `对外包应含 ${rel}`);
      assert.ok(fs.existsSync(path.join(extDir, ...rel.split('/'))), `对外包落盘文件应存在 ${rel}`);
    }
    for (const p of paths) {
      for (const pre of ['tests/', 'tests-v0.2/', 'tests-v0.3/', 'tests-v0.4/', 'tests-r5/', 'tests-p2/', 'prototypes/', 'video/', 'archive/', 'docs/0.2/', 'docs/archive/', 'docs/audit/', 'docs/trial/']) {
        assert.ok(!p.startsWith(pre), `对外包不应含内部材料 ${p}（前缀 ${pre}）`);
      }
      assert.ok(!/\.tmp-/.test(p), `对外包不应含临时文件 ${p}`);
    }
    // 逐文件 sha256 与 filesDigest 重算
    for (const f of em.files) {
      const buf = fs.readFileSync(path.join(extDir, ...f.path.split('/')));
      assert.strictEqual(buf.length, f.bytes, `对外包字节数应一致: ${f.path}`);
      assert.strictEqual(sha256(buf), f.sha256, `对外包 sha256 应一致: ${f.path}`);
    }
    const digest = sha256(em.files.map((f) => `${f.sha256}  ${f.path}\n`).join(''));
    assert.strictEqual(em.filesDigest, digest, '对外包 filesDigest 应可由 files 重算');
    assert.strictEqual(res.files, em.files.length, '对外包脚本输出 files 应等于 MANIFEST 文件数');
    assert.strictEqual(em.totals.files, em.files.length, '对外包 totals.files 应等于文件数');

    // zip 条目 = 文件数 + MANIFEST，前缀 chalk-0.4.0-external/
    const extZip = `${extDir}.zip`;
    assert.ok(fs.existsSync(extZip), '对外包应生成同名 zip');
    const names = listZipEntries(extZip);
    assert.strictEqual(names.length, em.files.length + 1, '对外包 zip 条目数应为文件数 + 1');
    assert.ok(names.every((n) => n.startsWith('chalk-0.4.0-external/')), '对外包 zip 条目应以包目录为前缀');
    assert.ok(names.includes('chalk-0.4.0-external/LICENSE') && names.includes('chalk-0.4.0-external/MANIFEST.json'), '对外包 zip 应含 LICENSE 与 MANIFEST.json');

    const help = runNodeIn(ROOT, [PACK_EXT_SCRIPT, '--help']);
    assert.strictEqual(help.status, 0, '对外包脚本 --help 应退出 0');
    assert.ok(help.stdout.includes('package-release-04-external.js'), '对外包脚本 --help 应含本脚本名');
  });

  removeTmpDir(tmp);
  return results;
}

module.exports = { run };
