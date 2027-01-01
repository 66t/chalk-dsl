'use strict';

// T-14 版本策略（S-VER）用例（13 §7.4；R2/RM-21 建立）。
//   T-14-01 J1：0.2 引擎读 0.1 档 → E_SAVE_FORMAT（版本步先于契约/校验和）
//   T-14-03 语义已变档不自动迁移（0.2 引擎对 0.1 档 save.migrate 拒绝；重建后新写档为 "0.2"）
//   T-14-04 0.2 新写档 languageVersion === "0.2"；摘要 / inspect / load 回显一致；0.1 写档仍 "0.9-r1"
//   T-14-05 反向格：0.1 引擎读 0.2 档 → E_SAVE_FORMAT
//   T-14-06 版本选择入口（R2/RM-21 增补）：--lang / CHALK_LANG / 默认 0.1 / 未知版本拒绝
// T-14-02（J3 离线重标）归 R5/RM-52，未建。

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const lang = require(path.join(ROOT, 'src', 'core', 'lang.js'));

const SYS = 'tests-v0.2/fixtures/base/system.chalk';
const CONTENT = 'tests-v0.2/fixtures/base/content.chalkc';

function takeArgs(saveRel) {
  return ['run', '--system', SYS, '--content', CONTENT, '--command', 'take', '--args', '{"s":1}',
    '--execute', '--save-out', saveRel, '--json'];
}

function readSave(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function jsonOf(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 160)}`);
  return r.json;
}

function run() {
  const results = [];
  const tmp = makeTmpDir('t14');
  const rel = (name) => `${tmp.rel}/${name}`;
  const s01 = rel('save-v01.json');
  const s02 = rel('save-v02.json');

  const memo = {};
  function ensure01() {
    if (memo.s01) return memo.s01;
    const j = jsonOf(runCli(takeArgs(s01), { lang: '0.1' }), '生成 0.1 档');
    assert.strictEqual(j.ok, true, `0.1 档生成失败: ${j.code} ${j.message}`);
    memo.s01 = readSave(s01);
    return memo.s01;
  }
  function ensure02() {
    if (memo.s02) return memo.s02;
    const j = jsonOf(runCli(takeArgs(s02), { lang: '0.2' }), '生成 0.2 档');
    assert.strictEqual(j.ok, true, `0.2 档生成失败: ${j.code} ${j.message}`);
    memo.s02 = readSave(s02);
    return memo.s02;
  }
  function validate(lang, extra = []) {
    const args = ['validate', '--system', SYS, '--content', CONTENT, '--json'].concat(extra);
    return jsonOf(runCli(args, { lang }), 'validate');
  }

  const t = (id, title, fn) => {
    try {
      fn();
      results.push({ id, title, ok: true });
    } catch (e) {
      results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 320) });
    }
  };

  try {
    // ---------- T-14-01 J1 ----------
    t('T-14-01/J1-load', '0.2 引擎 load 0.1 档 -> E_SAVE_FORMAT（不支持的 languageVersion）', () => {
      ensure01();
      const j = jsonOf(runCli(['load', '--system', SYS, '--content', CONTENT, '--save', s01, '--json'], { lang: '0.2' }), 'load');
      assert.strictEqual(j.ok, false, '应为拒绝');
      assert.strictEqual(j.code, 'E_SAVE_FORMAT');
      assert.ok(/不支持的 languageVersion/.test(j.message), `message=${j.message}`);
      assert.ok(/0\.9-r1/.test(j.message), `message=${j.message}`);
    });

    t('T-14-01/J1-replay', '0.2 引擎 replay 0.1 档 -> E_SAVE_FORMAT', () => {
      ensure01();
      const j = jsonOf(runCli(['replay', '--system', SYS, '--content', CONTENT, '--save', s01, '--json'], { lang: '0.2' }), 'replay');
      assert.strictEqual(j.ok, false, '应为拒绝');
      assert.strictEqual(j.code, 'E_SAVE_FORMAT');
    });

    t('T-14-01/J1-order', 'SAVE-02 顺序：版本步先于校验和（篡改校验和时 0.2 仍报 E_SAVE_FORMAT、0.1 报 E_SAVE_CHECKSUM）', () => {
      const doc = ensure01();
      const bad = Object.assign({}, doc, { checksum: 'fnv1a:00000000' });
      const badRel = rel('save-v01-badsum.json');
      fs.writeFileSync(path.join(ROOT, badRel), JSON.stringify(bad));
      const j02 = jsonOf(runCli(['load', '--system', SYS, '--content', CONTENT, '--save', badRel, '--json'], { lang: '0.2' }), '0.2 load');
      assert.strictEqual(j02.ok, false);
      assert.strictEqual(j02.code, 'E_SAVE_FORMAT', `0.2 应先报版本: ${j02.code}`);
      const j01 = jsonOf(runCli(['load', '--system', SYS, '--content', CONTENT, '--save', badRel, '--json'], { lang: '0.1' }), '0.1 load');
      assert.strictEqual(j01.ok, false);
      assert.strictEqual(j01.code, 'E_SAVE_CHECKSUM', `0.1 应报校验和: ${j01.code}`);
    });

    // ---------- T-14-04 0.2 新写档与回显 ----------
    t('T-14-04/save', '0.2 新写档 languageVersion="0.2"，format/formatVersion/schemaVersion/revision 不变', () => {
      const doc = ensure02();
      assert.strictEqual(doc.languageVersion, '0.2');
      assert.strictEqual(doc.format, 'chalk-save');
      assert.strictEqual(doc.formatVersion, 1);
      assert.strictEqual(doc.schemaVersion, 1);
      assert.strictEqual(doc.revision, 1);
    });

    t('T-14-04/validate', 'validate 摘要 system.languageVersion：0.2->"0.2"，0.1->"0.9-r1"，默认（不传）->"0.4"', () => {
      const a = validate('0.2');
      assert.strictEqual(a.ok, true, `${a.code} ${a.message}`);
      assert.strictEqual(a.data.summary.languageVersion, '0.2');
      const b = validate('0.1');
      assert.strictEqual(b.ok, true, `${b.code} ${b.message}`);
      assert.strictEqual(b.data.summary.languageVersion, '0.9-r1');
      const d = validate(undefined);
      assert.strictEqual(d.ok, true, `${d.code} ${d.message}`);
      assert.strictEqual(d.data.summary.languageVersion, '0.4');
    });

    t('T-14-04/inspect', '0.2 save.inspect 回显 languageVersion="0.2" 且 checksum 与档一致', () => {
      const doc = ensure02();
      const j = jsonOf(runCli(['save', 'inspect', '--system', SYS, '--content', CONTENT, '--save', s02, '--json'], { lang: '0.2' }), 'inspect');
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      assert.strictEqual(j.data.languageVersion, '0.2');
      assert.strictEqual(j.data.checksum, doc.checksum);
    });

    t('T-14-04/load', '0.2 引擎 load 0.2 档通过（revision=1、tables 回显）', () => {
      ensure02();
      const j = jsonOf(runCli(['load', '--system', SYS, '--content', CONTENT, '--save', s02, '--json'], { lang: '0.2' }), 'load');
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      assert.strictEqual(j.data.revision, 1);
      assert.strictEqual(j.data.summary.tables.Bag, 1);
    });

    t('T-14-04/open', 'workspace.open 回显 system.languageVersion（0.2 档->"0.2"，0.1 档->"0.9-r1"）', () => {
      ensure02();
      ensure01();
      const prev = lang.id();
      try {
        const host = createHost({ rootDir: ROOT });
        lang.set('0.2');
        const open02 = host.invoke('workspace.open', { systemPaths: [SYS], contentPaths: [CONTENT], savePath: s02 });
        assert.strictEqual(open02.ok, true, `${open02.code} ${open02.message}`);
        assert.strictEqual(open02.data.system.languageVersion, '0.2');
        lang.set('0.1');
        const open01 = host.invoke('workspace.open', { systemPaths: [SYS], contentPaths: [CONTENT], savePath: s01 });
        assert.strictEqual(open01.ok, true, `${open01.code} ${open01.message}`);
        assert.strictEqual(open01.data.system.languageVersion, '0.9-r1');
      } finally {
        lang.set(prev);
      }
    });

    t('T-14-04/v01-save', '0.1 引擎新写档仍为 "0.9-r1"（基线不被 0.2 实现改写）', () => {
      const doc = ensure01();
      assert.strictEqual(doc.languageVersion, '0.9-r1');
      const j = jsonOf(runCli(['load', '--system', SYS, '--content', CONTENT, '--save', s01, '--json'], { lang: '0.1' }), '0.1 load');
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      assert.strictEqual(j.data.revision, 1);
    });

    // ---------- T-14-05 反向格 ----------
    t('T-14-05/load', '0.1 引擎 load 0.2 档 -> E_SAVE_FORMAT', () => {
      ensure02();
      const j = jsonOf(runCli(['load', '--system', SYS, '--content', CONTENT, '--save', s02, '--json'], { lang: '0.1' }), '0.1 load');
      assert.strictEqual(j.ok, false, '应为拒绝');
      assert.strictEqual(j.code, 'E_SAVE_FORMAT');
      assert.ok(/不支持的 languageVersion/.test(j.message), `message=${j.message}`);
      assert.ok(/0\.2/.test(j.message), `message=${j.message}`);
    });

    t('T-14-05/replay', '0.1 引擎 replay 0.2 档 -> E_SAVE_FORMAT', () => {
      ensure02();
      const j = jsonOf(runCli(['replay', '--system', SYS, '--content', CONTENT, '--save', s02, '--json'], { lang: '0.1' }), '0.1 replay');
      assert.strictEqual(j.ok, false, '应为拒绝');
      assert.strictEqual(j.code, 'E_SAVE_FORMAT');
    });

    // ---------- T-14-03 不自动迁移 ----------
    t('T-14-03/migrate-refused', '0.2 引擎对 0.1 档 save.migrate 拒绝（E_SAVE_FORMAT，不静默迁移）', () => {
      ensure01();
      const j = jsonOf(runCli(['save', 'migrate', '--system', SYS, '--content', CONTENT, '--save', s01,
        '--to-version', '2', '--dry-run', '--json'], { lang: '0.2' }), 'migrate');
      assert.strictEqual(j.ok, false, '应拒绝迁移旧档');
      assert.strictEqual(j.code, 'E_SAVE_FORMAT');
    });

    t('T-14-03/rebuild', '0.2 按新规则从头重建 -> 新写档为 "0.2"（不迁移旧档、重建新建档）', () => {
      const fresh = rel('save-v02-rebuild.json');
      const j = jsonOf(runCli(takeArgs(fresh), { lang: '0.2' }), 'rebuild');
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      const doc = readSave(fresh);
      assert.strictEqual(doc.languageVersion, '0.2');
      assert.strictEqual(doc.revision, 1);
    });

    // ---------- T-14-06 版本选择入口（R2/RM-21 增补） ----------
    t('T-14-06/flag', '--lang 0.2 生效（与 CHALK_LANG 等价）', () => {
      const j = validate(undefined, ['--lang', '0.2']);
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      assert.strictEqual(j.data.summary.languageVersion, '0.2');
    });

    t('T-14-06/env', 'CHALK_LANG=0.2 生效', () => {
      const j = validate('0.2');
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      assert.strictEqual(j.data.summary.languageVersion, '0.2');
    });

    t('T-14-06/default', '不设语言版本 -> 默认 0.4（"0.4"）；显式 0.1 回退（"0.9-r1"）', () => {
      const j = validate(undefined);
      assert.strictEqual(j.ok, true, `${j.code} ${j.message}`);
      assert.strictEqual(j.data.summary.languageVersion, '0.4');
      const k = validate('0.1');
      assert.strictEqual(k.ok, true, `${k.code} ${k.message}`);
      assert.strictEqual(k.data.summary.languageVersion, '0.9-r1');
    });

    t('T-14-06/unknown-flag', '--lang 9.9 -> 拒绝（E_ARG_TYPE，不支持的语言版本）', () => {
      const j = validate(undefined, ['--lang', '9.9']);
      assert.strictEqual(j.ok, false);
      assert.strictEqual(j.code, 'E_ARG_TYPE');
      assert.ok(/不支持的语言版本/.test(j.message), `message=${j.message}`);
    });

    t('T-14-06/unknown-env', 'CHALK_LANG=9.9 -> 拒绝（E_ARG_TYPE，不支持的语言版本）', () => {
      const j = validate('9.9');
      assert.strictEqual(j.ok, false);
      assert.strictEqual(j.code, 'E_ARG_TYPE');
      assert.ok(/不支持的语言版本/.test(j.message), `message=${j.message}`);
    });
  } finally {
    removeTmpDir(tmp);
  }

  return results;
}

module.exports = { run };
