'use strict';

// T-35 0.2 发布校验（R3/RM-35；13 §7.9 T-35-01…08）。
//   T-35-01 v0.2 单文件规范：头部标记 + 卷 A/卷 B 标记 + 卷 B 为 v0.1 全文逐字内嵌（逐字比较相等）
//   T-35-02 卷 A 条款要点：S-06 EBNF/脱糖、S-07 CLAMP、0 新错误码、S-VER J1/J3、迁移清单四行关闭
//   T-35-03 发布说明 RELEASE-NOTES-v0.2：内部发布口径、交付、快速开始、迁移指南、未纳入项、证据索引；关键链接目标存在
//   T-35-04 发布包：package-release.js --out <tmp> --no-smoke 退出 0；MANIFEST schema/版本/filesDigest 重算/逐文件 sha256/必含文件/不含证据与构建产物；zip 条目 = 文件数 + MANIFEST
//   T-35-05 发布包冒烟（对包内文件）：0.1 validate（"0.9-r1"）、0.2 validate（battle rules 7 / constraints 0 / "0.2"）、demo-boundary-02 通过
//   T-35-06 版本口径与状态同步：VERSIONING / README / docs/README / docs/0.2/README / 10-ROADMAP / 13 / tests-v0.2/README / GOALS
//   T-35-07 0.1 冻结面保持：v0.1 规范 FROZEN + 164 条款；battle-rollback 仍 E_INVARIANT/HpNonNegative；RELEASE-NOTES-v0.1 口径未改；examples/ 与 tests/ 在位
//   T-35-08 证据与 R3 收口：rm35-summary.json / rm35-pack.txt / rm35-v02-suite.txt / rm35-v01-full-reg.txt / rm35-landing-map.md 在位有内容；r3/README 记 RM-35；路线图有 Gate R3 三判据

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { ROOT, makeTmpDir, removeTmpDir } = require('./lib/harness');

const SPEC_V01 = 'docs/spec/CHALK-SPEC-v0.1.md';
const SPEC_V02 = 'docs/spec/CHALK-SPEC-v0.2.md';
const RELEASE_NOTES_V01 = 'docs/RELEASE-NOTES-v0.1.md';
const RELEASE_NOTES_V02 = 'docs/RELEASE-NOTES-v0.2.md';
const PACK_SCRIPT = 'scripts/package-release.js';
const R3_DIR = 'docs/0.2/data/r3';
const BEGIN_MARK = '<!-- BEGIN SPEC-V0.1 VERBATIM -->';
const END_MARK = '<!-- END SPEC-V0.1 VERBATIM -->';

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

  // T-35-04 产出供 T-35-05 复用（同一份打包结果）
  const tmp = makeTmpDir('t35');
  const packDir = path.join(tmp.abs, 'chalk-0.2.0');
  const packRel = path.join(tmp.rel, 'chalk-0.2.0').split(path.sep).join('/');
  let manifest = null;

  // ---------- T-35-01 v0.2 单文件规范 ----------
  t('T-35-01/spec-single-file', 'v0.2 规范为单文件：头部标记 + 卷 A/卷 B + 卷 B 与 v0.1 逐字相等', () => {
    const spec = norm(read(SPEC_V02));
    assert.ok(/^# CHALK 语言与运行时规范 v0\.2/m.test(spec), '标题应标明 v0.2');
    assert.ok(spec.includes('SPEC-VERSION: 0.2'), 'SPEC-VERSION: 0.2');
    assert.ok(spec.includes('RELEASED: 2026-12-31'), 'RELEASED: 2026-12-31');
    assert.ok(spec.includes('LANGUAGE-VERSION: "0.2"'), 'LANGUAGE-VERSION: "0.2"');
    assert.ok(spec.includes('# 卷 A'), '应有卷 A（0.2 增补条款）');
    assert.ok(spec.includes('# 卷 B'), '应有卷 B（v0.1 基线全文）');
    const b = spec.indexOf(BEGIN_MARK);
    const e = spec.indexOf(END_MARK);
    assert.ok(b >= 0 && e > b, '应有卷 B 逐字内嵌起止标记');
    assert.strictEqual((spec.match(new RegExp(BEGIN_MARK, 'g')) || []).length, 1, 'BEGIN 标记应唯一');
    const embedded = spec.slice(b + BEGIN_MARK.length + 1, e);
    const v01 = norm(read(SPEC_V01));
    assert.strictEqual(embedded, v01, '卷 B 应与 v0.1 规范全文逐字相等');
  });

  // ---------- T-35-02 卷 A 条款要点 ----------
  t('T-35-02/volume-a-clauses', '卷 A 含 S-06/S-07/S-VER/迁移关闭/测试互查要点', () => {
    const spec = norm(read(SPEC_V02));
    const a = spec.slice(0, spec.indexOf(BEGIN_MARK));
    for (const need of [
      '## A.2 S-06', '## A.3 S-07', '## A.4 S-VER', '## A.5 迁移要求', '## A.6 测试互查', '## A.7 未纳入', '## A.8 变更记录',
      'IF', 'ELSE IF', 'ELSE', 'CLAMP', 'MAX', 'MIN',
      'E_SEM_ARITY', 'E_SEM_AGG_POSITION', 'E_TYPE_MISMATCH', 'E_PARSE_EXPECTED',
      'languageVersion', '0.2', 'E_SAVE_FORMAT', 'RM-52',
    ]) {
      assert.ok(a.includes(need), `卷 A 应包含 ${need}`);
    }
    assert.ok(/0\s*个?新错误码|0 新错误码/.test(a), '卷 A 应写明 0 新错误码');
    assert.ok(/脱糖/.test(a), '卷 A 应写明 parser 脱糖');
    assert.ok(a.includes('J1') && a.includes('J3'), '卷 A 应写明存档兼容 J1 + J3');
    // 迁移要求四行均已关闭
    const a5 = a.slice(a.indexOf('## A.5'), a.indexOf('## A.6'));
    const closed = (a5.match(/已关闭/g) || []).length;
    assert.ok(closed >= 4, `A.5 迁移要求应有 ≥4 处「已关闭」，实际 ${closed}`);
    // 测试互查覆盖 T-35
    assert.ok(a.includes('T-35'), '卷 A A.6 应列入 T-35 发布校验');
  });

  // ---------- T-35-03 发布说明 ----------
  t('T-35-03/release-notes', 'RELEASE-NOTES-v0.2：内部发布口径、交付、快速开始、迁移指南、未纳入、证据索引；链接存在', () => {
    assert.ok(fs.existsSync(path.join(ROOT, RELEASE_NOTES_V02)), 'RELEASE-NOTES-v0.2.md 应存在');
    const rn = norm(read(RELEASE_NOTES_V02));
    assert.ok(rn.includes('不是 1.0') && rn.includes('不是正式发布'), '应写明不是 1.0 / 不是正式发布');
    assert.ok(rn.includes('CHALK 0.2 版本说明') && rn.includes('内部发布'), '应标明 0.2 版本说明 / 内部发布');
    assert.ok(rn.includes('RELEASE-NOTES-v0.1.md'), '应保留 0.1 基线版本说明链接');
    for (const sec of ['## 1. 0.2 做了什么', '## 2. 快速开始', '## 3. 0.1 → 0.2 迁移指南', '## 4. 验证与验收结论', '## 5. 已知限制', '## 6. 证据索引']) {
      assert.ok(rn.includes(sec), `发布说明应含章节「${sec}」`);
    }
    for (const kw of [
      'IF / ELSE IF / ELSE', 'CLAMP', 'MAX', 'MIN',
      'E_SAVE_FORMAT', 'RM-52', 'CHALK-SPEC-v0.2',
      'node tests-v0.2/run.js', 'node scripts/package-release.js',
      '78/78', '20/20', 'Gate R3',
    ]) {
      assert.ok(rn.includes(kw), `发布说明应包含 ${kw}`);
    }
    // 迁移指南三块
    assert.ok(rn.includes('### 3.1 启用 0.2') && rn.includes('### 3.2 条件分支') && rn.includes('### 3.3 边界') && rn.includes('### 3.4 存档、内容包与工具'), '迁移指南应含 3.1–3.4');
    // 关键链接目标存在（相对 docs/ 解析）
    const docsDir = path.join(ROOT, 'docs');
    for (const rel of [
      'spec/CHALK-SPEC-v0.2.md', 'spec/CHALK-SPEC-v0.1.md', '0.2/13-SPEC-0.2-DRAFT.md', 'VERSIONING.md',
      'CHALK-TUTORIAL.md', 'CHALK-BOOK.md', 'manual/index.html', '../examples-v0.2/README.md',
      '../tests-v0.2/README.md', '../plugins/rider-chalk/README.md', '0.2/11-DECISIONS.md', '0.2/data/r3/README.md',
    ]) {
      assert.ok(rn.includes(`](${rel})`), `发布说明应链接 ${rel}`);
      assert.ok(fs.existsSync(path.resolve(docsDir, rel)), `链接目标应存在: ${rel}`);
    }
  });

  // ---------- T-35-04 发布包 ----------
  t('T-35-04/package-build', '发布包：MANIFEST 校验/逐文件 sha256/filesDigest 重算/必含与排除/zip 条目', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, PACK_SCRIPT), '--out', packRel, '--no-smoke', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    });
    assert.strictEqual(r.status, 0, `package-release 应退出 0，实际 ${r.status}: ${r.stderr || r.stdout.slice(-400)}`);
    const res = JSON.parse(r.stdout);
    assert.ok(res.files > 0 && res.zipEntries === res.files + 1, `zipEntries 应为 files+1，实际 files=${res.files} zipEntries=${res.zipEntries}`);

    const mfPath = path.join(packDir, 'MANIFEST.json');
    assert.ok(fs.existsSync(mfPath), '应生成 MANIFEST.json');
    manifest = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    assert.strictEqual(manifest.schema, 'chalk-release-package/1', 'MANIFEST schema');
    assert.strictEqual(manifest.name, 'chalk', '包名');
    assert.strictEqual(manifest.version, '0.2.0', '包版本 0.2.0');
    assert.strictEqual(manifest.releaseVersion, '0.2', 'releaseVersion');
    assert.strictEqual(manifest.releaseStatus, 'internal-release', 'releaseStatus 应为内部发布');
    assert.strictEqual(manifest.languageVersions.default, '0.1', '默认语言版本仍为 0.1');
    assert.deepStrictEqual(manifest.languageVersions.available, ['0.1', '0.2'], '可用语言版本');
    assert.deepStrictEqual(manifest.languageVersions.saveField, { '0.1': '0.9-r1', '0.2': '0.2' }, '存档 languageVersion 映射');

    // 必含文件
    const paths = manifest.files.map((f) => f.path);
    for (const rel of [
      'docs/spec/CHALK-SPEC-v0.2.md', 'docs/RELEASE-NOTES-v0.2.md', 'src/cli.js', 'src/core/lang.js',
      'examples-v0.2/battle/system.chalk', 'tests-v0.2/run.js', 'tests-v0.2/t35-release.js',
      'scripts/package-release.js', 'scripts/demo-boundary-02.js', 'examples/buy-item/system.chalk',
      'tests/golden/expected/battle-rollback.json', 'plugins/rider-chalk/README.md',
      'MANIFEST.json',
    ]) {
      if (rel === 'MANIFEST.json') { assert.ok(fs.existsSync(path.join(packDir, rel)), '包内应含 MANIFEST.json'); continue; }
      assert.ok(paths.includes(rel), `包内应含 ${rel}`);
      assert.ok(fs.existsSync(path.join(packDir, rel)), `落盘文件应存在 ${rel}`);
    }

    // 不含证据目录/构建产物/临时目录
    for (const p of paths) {
      assert.ok(!p.startsWith('docs/0.2/data/'), `发布包不应含证据文件 ${p}`);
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
    assert.ok(names.includes('chalk-0.2.0/MANIFEST.json'), 'zip 应含 MANIFEST.json');
    assert.ok(names.includes('chalk-0.2.0/docs/spec/CHALK-SPEC-v0.2.md'), 'zip 应含 v0.2 规范');
    assert.ok(names.every((n) => n.startsWith('chalk-0.2.0/')), 'zip 条目应统一以包目录为前缀');
  });

  // ---------- T-35-05 发布包冒烟 ----------
  t('T-35-05/package-smoke', '发布包冒烟：0.1 validate / 0.2 validate（battle rules 7） / demo-boundary-02 通过', () => {
    assert.ok(manifest, 'T-35-04 应已产出发布包');
    // 0.1 默认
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
    // 0.2 边界演示
    const demo = runNodeIn(packDir, ['scripts/demo-boundary-02.js']);
    assert.strictEqual(demo.status, 0, `包内 demo-boundary-02 应退出 0: ${demo.stderr || demo.stdout.slice(-300)}`);
    assert.ok(/DEMO PASS：0\.2 边界演示 7 步，47 项断言全部通过/.test(demo.stdout), 'demo-boundary-02 应打印 PASS');
  });

  // ---------- T-35-06 版本口径与状态同步 ----------
  t('T-35-06/version-sync', '版本口径与状态文档同步（VERSIONING/README/docs README/0.2 README/ROADMAP/13/测试 README/GOALS）', () => {
    const versioning = read('docs/VERSIONING.md');
    assert.ok(versioning.includes('0.2 内部发布'), 'VERSIONING 应记 0.2 内部发布');
    assert.ok(versioning.includes('## 4. 2026-12-31 更新：0.2 内部发布'), 'VERSIONING 应有 §4 0.2 内部发布更新');
    assert.ok(versioning.includes('RELEASE-NOTES-v0.2.md'), 'VERSIONING 应链接 RELEASE-NOTES-v0.2');

    const readme = read('README.md');
    assert.ok(readme.includes('0.2 内部发布'), 'README 应写明 0.2 内部发布');
    assert.ok(readme.includes('RELEASE-NOTES-v0.2.md'), 'README 应链接发布说明');
    assert.ok(readme.includes('78/78') && readme.includes('T-35'), 'README 应记 78/78 与 T-35');
    assert.ok(readme.includes('package-release.js'), 'README 快速开始应含发布包脚本');

    const docsReadme = read('docs/README.md');
    assert.ok(docsReadme.includes('RM-35 完成') && docsReadme.includes('Gate R3 达成'), 'docs/README 应记 RM-35 完成 / Gate R3 达成');
    assert.ok(docsReadme.includes('RELEASE-NOTES-v0.2.md') && docsReadme.includes('78/78'), 'docs/README 应链接发布说明并记 78/78');

    const r02 = read('docs/0.2/README.md');
    assert.ok(r02.includes('RM-35 完成') && r02.includes('Gate R3 达成') && r02.includes('78/78'), 'docs/0.2/README 应记 RM-35 / Gate R3 / 78/78');
    assert.ok(r02.includes('RELEASE-NOTES-v0.2.md'), 'docs/0.2/README 应链接发布说明');

    const roadmap = read('docs/0.2/10-ROADMAP.md');
    assert.ok(roadmap.includes('RM-35') && roadmap.includes('Gate R3 达成'), '10-ROADMAP 应记 RM-35 完成与 Gate R3 达成');
    assert.ok(roadmap.includes('Gate R3 达成判定'), '10-ROADMAP 应含 Gate R3 达成判定');
    assert.ok(roadmap.includes('../spec/CHALK-SPEC-v0.2.md') && roadmap.includes('../RELEASE-NOTES-v0.2.md'), '10-ROADMAP 链接应相对 0.2/ 正确指向规范与发布说明');
    assert.ok(roadmap.includes('R3 收口'), '10-ROADMAP 应记 R3 收口');

    const draft = read('docs/0.2/13-SPEC-0.2-DRAFT.md');
    assert.ok(draft.includes('78/78'), '13 应记 78/78');
    assert.ok(draft.includes('R3 收口') || draft.includes('R3/RM-35'), '13 应有 R3 收口注记');
    assert.ok(draft.includes('T-35-01') && draft.includes('T-35-08'), '13 应有 T-35 表');

    const tReadme = read('tests-v0.2/README.md');
    assert.ok(tReadme.includes('T-35'), 'tests-v0.2/README 应列 T-35');

    const goals = read('docs/CHALK-0.2-GOALS.md');
    assert.ok(goals.includes('RM-35'), 'GOALS 应记 RM-35');
  });

  // ---------- T-35-07 0.1 冻结面保持 ----------
  t('T-35-07/v01-frozen', '0.1 冻结面保持：v0.1 规范 164 条款、battle-rollback 仍 E_INVARIANT/HpNonNegative、0.1 说明未改、examples/tests 在位', () => {
    const spec = norm(read(SPEC_V01));
    assert.ok(spec.includes('SPEC-VERSION: 0.1'), 'v0.1 规范 SPEC-VERSION 应保持 0.1');
    assert.ok(spec.includes('FROZEN: 2026-12-27'), 'v0.1 规范 FROZEN 应保持 2026-12-27');
    const clauses = (spec.match(/^- \*\*[A-Z][A-Z0-9]*-\d+\*\*/gm) || []).length;
    assert.strictEqual(clauses, 164, `v0.1 规范条款数应保持 164，实际 ${clauses}`);
    assert.ok(spec.includes('HpNonNeg'), 'v0.1 规范冻结示例 HpNonNeg 应保留');

    const golden = read('tests/golden/expected/battle-rollback.json');
    assert.ok(golden.includes('E_INVARIANT'), '0.1 golden battle-rollback 应仍为 E_INVARIANT');
    assert.ok(golden.includes('HpNonNegative'), '0.1 golden battle-rollback 应仍含 HpNonNegative');

    const rn01 = read(RELEASE_NOTES_V01);
    assert.ok(rn01.includes('不是正式发布') && rn01.includes('0.1 基线（内部关闭）'), 'RELEASE-NOTES-v0.1 口径应未改');

    for (const rel of [
      'examples/battle/system.chalk', 'examples/buy-item/system.chalk', 'examples/quest/system.chalk',
      'tests/run.js', 'tests/golden/run.js', 'tests/conformance/spec-v0.1.js',
      'docs/spec/CHALK-SPEC-v0.1.md', 'scripts/demo-three-cases.js',
    ]) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `0.1 冻结面文件应在位: ${rel}`);
    }
  });

  // ---------- T-35-08 证据与 R3 收口 ----------
  t('T-35-08/evidence-r3-closure', 'rm35 证据在位有内容；r3/README 记 RM-35；路线图有 Gate R3 三条判据', () => {
    const ev = [
      `${R3_DIR}/rm35-summary.json`,
      `${R3_DIR}/rm35-pack.txt`,
      `${R3_DIR}/rm35-v01-full-reg.txt`,
      `${R3_DIR}/rm35-landing-map.md`,
    ];
    for (const rel of ev) {
      const abs = path.join(ROOT, rel);
      assert.ok(fs.existsSync(abs), `证据文件应在位: ${rel}`);
      assert.ok(fs.statSync(abs).size > 200, `证据文件应有实质内容: ${rel}`);
    }
    // rm35-v02-suite.txt 是本套件运行时重定向写出的日志，运行中可能正被截断/重写（自指）：
    // 只校验文件在位；其通过/失败由运行器退出码与汇总行外部核对，78 个用例的结论记在 rm35-summary.json。
    assert.ok(fs.existsSync(path.join(ROOT, `${R3_DIR}/rm35-v02-suite.txt`)), 'rm35-v02-suite.txt 应在位');
    const summary = JSON.parse(read(`${R3_DIR}/rm35-summary.json`));
    assert.strictEqual(summary.schema, 'chalk-rm35-evidence/1', 'summary schema');
    assert.ok(summary.task && /RM-35/.test(summary.task), 'summary.task 应标明 RM-35');
    assert.strictEqual(summary.date, '2026-12-31', 'summary.date');
    assert.ok(summary.package && summary.package.name === 'chalk' && summary.package.version === '0.2.0', 'summary.package 应为 chalk 0.2.0');
    assert.strictEqual(summary.package.releaseStatus, 'internal-release', 'summary.package.releaseStatus');
    assert.ok(/^[0-9a-f]{64}$/.test(summary.package.filesDigest || ''), 'summary.package.filesDigest 应为 64 位十六进制');
    assert.strictEqual(summary.tests.v02Suite.total, 78, 'summary 记 0.2 套件 78');
    assert.strictEqual(summary.tests.v02Suite.passed, 78, 'summary 记 0.2 套件 passed=78');
    assert.strictEqual(summary.tests.v02Suite.failed, 0, 'summary 记 0.2 套件 failed=0');
    assert.strictEqual(summary.tests.v01FullReg.suites, 20, 'summary 记 0.1 全量 20 套件');
    assert.strictEqual(summary.tests.v01FullReg.passed, 20, 'summary 记 0.1 全量 passed=20');
    assert.ok(summary.gateR3 && /达成/.test(summary.gateR3.status || ''), 'summary.gateR3 应记达成');
    assert.ok(Array.isArray(summary.gateR3.criteria) && summary.gateR3.criteria.length === 3, 'summary.gateR3 应有三条判据');

    const packTxt = read(`${R3_DIR}/rm35-pack.txt`);
    assert.ok(/PACK PASS files=\d+/.test(packTxt), 'rm35-pack.txt 应含 PACK PASS');
    assert.ok(/PACK SMOKE validate-0\.1=ok validate-0\.2=ok demo-boundary-02=ok golden-0\.2=ok/.test(packTxt), 'rm35-pack.txt 应含 4 步冒烟 ok');
    const fullTxt = read(`${R3_DIR}/rm35-v01-full-reg.txt`);
    assert.ok(/FULL-REGRESSION PASS suites=20 passed=20 failed=0/.test(fullTxt), 'rm35-v01-full-reg.txt 应含 20/20 汇总行');

    const r3Readme = read(`${R3_DIR}/README.md`);
    assert.ok(r3Readme.includes('RM-35') && r3Readme.includes('rm35-summary.json') && r3Readme.includes('rm35-pack.txt'), 'r3/README 应记 RM-35 与 rm35 证据文件');
    assert.ok(!r3Readme.includes('未完成（RM-35 起）'), 'r3/README 不应再有「未完成（RM-35 起）」段');

    const roadmap = read('docs/0.2/10-ROADMAP.md');
    assert.ok(roadmap.includes('Gate R3 达成判定'), '路线图应含 Gate R3 达成判定');
    assert.ok(roadmap.includes('① 0.2 规范版本内部发布') && roadmap.includes('② 旧 0.1 套件仍可复跑') && roadmap.includes('③ 迁移清单全部关闭'), '路线图应有 Gate R3 三条判据');
  });

  removeTmpDir(tmp);
  return results;
}

module.exports = { run };
