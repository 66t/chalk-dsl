'use strict';

// T-33 文档 / 演示 / 插件样本同步（R3/RM-33；13 §6 迁移要求「文档/教程/手册/演示/插件样本」行）。
//   T-33-01 0.1 文档版本注记：教程 / 书 / 手册顶部注记 + 各自 HP 段落的「0.2 版本注记」指向 new 写法（CLAMP / IF、examples-v0.2、13 §3/§4）
//   T-33-02 0.1 原文保留：三份 0.1 文档仍保留 HpNonNegative 原文（不改写）；v0.1 规范冻结文本未动
//   T-33-03 插件样本迁移：chalk-demo/battle/system.chalk 改用 IF/ELSE + CLAMP，删除 HpNonNegative；0.2 下 validate valid（rules 7 / constraints 0 / operations 3 / commands 3）
//   T-33-04 版本门控：同一份插件样本在默认 0.1 下被拒（E_PARSE_EXPECTED @ IF），证明是 0.2 写法
//   T-33-05 0.2 边界演示：scripts/demo-boundary-02.js 通过（battle/card 钳 0 提交 + quest 真不变量回滚）
//   T-33-06 0.1 基线演示保留：scripts/demo-three-cases.js 48 步 / 291 断言不变，并带 0.2 版本注记
//   T-33-07 落点映射完整：docs/0.2/data/r3/rm33-landing-map.md 覆盖 01 §5.1 的 文档 13 / 演示 2 / 插件 3

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT, runCli } = require('./lib/harness');

const TUTORIAL = 'docs/CHALK-TUTORIAL.md';
const BOOK = 'docs/CHALK-BOOK.md';
const MANUAL = 'docs/manual/index.html';
const SPEC_V01 = 'docs/spec/CHALK-SPEC-v0.1.md';
const PLUGIN_SAMPLE = 'plugins/rider-chalk/samples/chalk-demo/battle/system.chalk';
const PLUGIN_SAMPLE_CONTENT = 'plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc';
const LANDING_MAP = 'docs/0.2/data/r3/rm33-landing-map.md';

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function countMatches(text, re) {
  const m = text.match(re);
  return m ? m.length : 0;
}

function nodeScript(relScript) {
  const r = spawnSync(process.execPath, [path.join(ROOT, relScript)], {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function run() {
  const results = [];
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };

  // ---------- T-33-01 0.1 文档版本注记 ----------
  t('T-33-01/doc-version-notes', '教程/书/手册加 0.2 版本注记并指向 CLAMP/IF 新写法', () => {
    const tutorial = read(TUTORIAL);
    assert.ok(/0\.2 已实现/.test(tutorial), '教程顶部注记应写明 0.2 已实现');
    assert.ok(tutorial.includes('CLAMP(target_hp - damage, 0, target_max_hp)'), '教程注记应给出 CLAMP 新写法');
    assert.ok(tutorial.includes('../examples-v0.2/battle/system.chalk'), '教程注记应指向 examples-v0.2');
    assert.ok(countMatches(tutorial, /0\.2 版本注记/g) >= 3, '教程 HP 段落应有 ≥3 处 0.2 版本注记');

    const book = read(BOOK);
    assert.ok(/0\.2 已实现/.test(book), '书顶部注记应写明 0.2 已实现');
    assert.ok(book.includes('CLAMP(target_hp - damage, 0, target_max_hp)'), '书注记应给出 CLAMP 新写法');
    assert.ok(book.includes('../examples-v0.2/README.md'), '书注记应指向 examples-v0.2');
    assert.ok(countMatches(book, /0\.2 版本注记/g) >= 2, '书 HP 段落应有 ≥2 处 0.2 版本注记');

    const manual = read(MANUAL);
    assert.ok(manual.includes('0.2 版本注记（2026-12-31）'), '手册顶部应有 0.2 版本注记');
    assert.ok(manual.includes('CLAMP(target_hp - damage, 0, target_max_hp)'), '手册注记应给出 CLAMP 新写法');
    assert.ok(manual.includes('../../examples-v0.2/README.md'), '手册注记应指向 examples-v0.2');
    assert.ok(manual.includes('../spec/CHALK-SPEC-v0.2.md') && manual.includes('../0.2/13-SPEC-0.2-DRAFT.md'), '手册注记应指向 v0.2 规范与 13 §3/§4');
    assert.ok(countMatches(manual, /0\.2 版本注记/g) >= 4, '手册应有顶部 + 3 处段落注记');
  });

  // ---------- T-33-02 0.1 原文保留（不改写）+ v0.1 规范冻结 ----------
  t('T-33-02/v01-text-kept', '0.1 文档原文保留（仍含 HpNonNegative 旧写法）；v0.1 规范冻结未动', () => {
    for (const rel of [TUTORIAL, BOOK, MANUAL]) {
      const text = read(rel);
      assert.ok(text.includes('HpNonNegative'), `${rel} 应保留 0.1 原文 HpNonNegative`);
      assert.ok(/0\.1/.test(text), `${rel} 应标明 0.1`);
    }
    const spec = read(SPEC_V01);
    assert.ok(spec.includes('HpNonNeg'), 'v0.1 规范 §20.4 冻结示例应原样保留');
    assert.ok(spec.includes('CON-01'), 'v0.1 规范 CON-01 条款应原样保留');
  });

  // ---------- T-33-03 插件样本迁移（0.2 写法 + 0.2 装载） ----------
  t('T-33-03/plugin-sample-migrated', '插件样本改用 IF/ELSE + CLAMP 并删除 HpNonNegative；0.2 校验 valid', () => {
    const sample = read(PLUGIN_SAMPLE);
    assert.ok(!sample.includes('HpNonNegative'), '插件样本不应再含 HpNonNegative');
    assert.ok(!/new_hp = target_hp - damage/.test(sample), '插件样本不应再直接相减');
    assert.ok(/IF raw > 0 \{/.test(sample) && /IF candidate_hp > 0 \{/.test(sample), 'Damage / NextTurn 应为 IF/ELSE 糖');
    assert.ok(sample.includes('new_hp = CLAMP(target_hp - damage, 0, target_max_hp)'), 'UseSkill 应使用 CLAMP 截断');
    assert.ok(sample.includes('Character(target, _, target_max_hp, _, _, _, _)'), 'UseSkill 应绑定 target_max_hp');

    const r = runCli(['validate', '--system', PLUGIN_SAMPLE, '--content', PLUGIN_SAMPLE_CONTENT, '--json'], { lang: '0.2' });
    assert.strictEqual(r.status, 0, `0.2 validate 应退出 0，实际 ${r.status}: ${r.stderr}`);
    assert.ok(r.json && r.json.ok === true, `0.2 validate 应 ok=true: ${r.stdout}`);
    assert.strictEqual(r.json.data.valid, true, '0.2 validate 应 valid');
    const s = r.json.data.summary;
    assert.strictEqual(s.languageVersion, '0.2', 'languageVersion');
    assert.strictEqual(s.rules, 7, '脱糖后规则数应与 0.1 一致（7）');
    assert.strictEqual(s.constraints, 0, 'HP 回滚约束已删除（0）');
    assert.strictEqual(s.operations, 3, '操作数');
    assert.strictEqual(s.commands, 3, '命令数');
  });

  // ---------- T-33-04 版本门控（同一份样本在 0.1 下被拒） ----------
  t('T-33-04/plugin-sample-v01-gated', '迁移后的插件样本在默认 0.1 下被拒（E_PARSE_EXPECTED @ IF）', () => {
    const r = runCli(['validate', '--system', PLUGIN_SAMPLE, '--content', PLUGIN_SAMPLE_CONTENT, '--json'], { lang: '0.1' });
    assert.ok(r.json && r.json.ok === false, '0.1 validate 应失败');
    assert.strictEqual(r.json.data.valid, false, '0.1 validate valid=false');
    const codes = (r.json.data.diagnostics || []).map(d => d.code);
    assert.ok(codes.includes('E_PARSE_EXPECTED'), `0.1 诊断应含 E_PARSE_EXPECTED，实际 ${codes.join(',')}`);
  });

  // ---------- T-33-05 0.2 边界演示 ----------
  t('T-33-05/demo-boundary-02', 'scripts/demo-boundary-02.js 通过（钳 0 提交 + 真不变量回滚）', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'scripts/demo-boundary-02.js')), '演示脚本应存在');
    const r = nodeScript('scripts/demo-boundary-02.js');
    assert.strictEqual(r.status, 0, `demo-boundary-02 应退出 0: ${r.stderr || r.stdout.slice(-400)}`);
    assert.ok(/DEMO PASS：0\.2 边界演示 7 步，47 项断言全部通过/.test(r.stdout), '应打印 7 步 / 47 断言 PASS');
    assert.ok(r.stdout.includes('Slime.hp 40→0') && r.stdout.includes('committed rev 0→1'), 'battle 溢出应钳 0 提交');
    assert.ok(r.stdout.includes('DuelState=[[1,0,0,1]]') && r.stdout.includes('EnemyDown=[[1]]'), 'card 溢出应钳 0 并成立 EnemyDown');
    assert.ok(r.stdout.includes('E_INVARIANT constraint=NonNegativeInventory'), 'quest 真不变量应回滚');
    assert.ok(!/HpNonNegative/.test(r.stdout), '0.2 演示输出不应出现 HpNonNegative');
  });

  // ---------- T-33-06 0.1 基线演示保留 ----------
  t('T-33-06/demo-v01-kept', 'scripts/demo-three-cases.js 48 步 / 291 断言不变，含 0.2 版本注记', () => {
    const r = nodeScript('scripts/demo-three-cases.js');
    assert.strictEqual(r.status, 0, `demo-three-cases 应退出 0: ${r.stderr || r.stdout.slice(-400)}`);
    assert.ok(/DEMO PASS：三案例 48 步，291 项断言全部通过/.test(r.stdout), '0.1 演示步数/断言数应不变');
    assert.ok(r.stdout.includes('0.2 版本注记'), '0.1 演示应打印 0.2 版本注记');
    assert.ok(r.stdout.includes('demo-boundary-02.js'), '0.1 演示注记应指向 0.2 演示');
    assert.ok(r.stdout.includes('constraint=HpNonNegative'), '0.1 演示应保留 HpNonNegative 回滚（0.1 冻结行为）');
  });

  // ---------- T-33-07 落点映射完整 ----------
  t('T-33-07/landing-map', 'rm33-landing-map 覆盖文档 13 / 演示 2 / 插件 3 落点', () => {
    const map = read(LANDING_MAP);
    assert.ok(map.includes('文档 13') && map.includes('演示 2') && map.includes('插件 3'), '映射应标明 13/2/3 三类计数');
    for (const rel of [TUTORIAL, BOOK, MANUAL, SPEC_V01, 'scripts/demo-three-cases.js', 'scripts/demo-boundary-02.js', PLUGIN_SAMPLE]) {
      assert.ok(map.includes(rel), `映射应包含 ${rel}`);
    }
    assert.ok(map.includes('E_INVARIANT') && map.includes('CLAMP'), '映射应写明旧语义与新写法');
  });

  return results;
}

module.exports = { run };
