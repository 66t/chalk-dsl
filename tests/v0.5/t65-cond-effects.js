'use strict';

// T-65 条件效果（0.5 edition，A1 / CHALK-SPEC-v0.5-ADDENDUM S-17）
// T-65-01…07：正例/反例/静态拒绝/版本门控/护栏/模板与重放/红线与条款。

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, makeTmpDir, removeTmpDir, runCli } = require('./lib/harness');
const lang = require(path.join(ROOT, 'src', 'core', 'lang.js'));

const SYSTEM = (cond, extraEffects = '') => `MODULE condtest
TABLE Board { id Int PRIMARY KEY, hp Int }
SAVE TABLE Unit { id Int PRIMARY KEY, hp Int }
OPERATION Hit(u: Int, dmg: Int) {
  REQUIRES {
    Unit(u, hp)
    hp > 0
  }
  WHERE {
    next_hp = MAX(0, hp - dmg)
  }
  EFFECTS {
    IF ${cond} {
      del Unit(u)${extraEffects}
    } ELSE {
      set Unit(u) { hp = next_hp }
    }
  }
}
COMMAND hit(u: Int, dmg: Int) -> Hit(u, dmg)
`;
const CONTENT = 'CONTENT PACK "condtest" VERSION 1;\nUnit: (1, 5);\n';

function writeFixture(tmp, system, content = CONTENT) {
  fs.writeFileSync(path.join(tmp.abs, 'system.chalk'), system, 'utf8');
  fs.writeFileSync(path.join(tmp.abs, 'content.chalkc'), content, 'utf8');
  return ['--system', 'system.chalk', '--content', 'content.chalkc', '--json'];
}

function t(id, title, fn) {
  const started = Date.now();
  try {
    fn();
    return { id, title, ok: true, detail: '', ms: Date.now() - started };
  } catch (e) {
    return { id, title, ok: false, detail: String((e && e.message) || e), ms: Date.now() - started };
  }
}

function run() {
  const results = [];
  const prev = lang.id();
  const tmp = makeTmpDir('t65');
  try {
    // ---------- T-65-01 正例：击杀即 del / 否则 set hp ----------
    results.push(t('T-65-01/basic', '0.5 条件效果：非击杀 set hp、击杀 del、revision/diff/save/replay 一致', () => {
      const args = writeFixture(tmp, SYSTEM('next_hp = 0'));
      const v = runCli(['validate', '--lang', '0.5'].concat(args), { root: tmp.abs });
      assert.strictEqual(v.status, 0, `validate 0.5 应退出 0: ${v.stdout}${v.stderr}`);
      assert.ok(v.json && v.json.ok && v.json.data.valid === true);
      assert.strictEqual(v.json.data.summary.languageVersion, '0.5');

      const d = runCli(['dry-run', '--lang', '0.5'].concat(args, ['--command', 'hit', '--args', '{"u":1,"dmg":3}']), { root: tmp.abs });
      assert.strictEqual(d.status, 0, `dry-run 应退出 0: ${d.stdout}${d.stderr}`);
      assert.ok(d.json.data.available === true && d.json.data.status === 'available', 'dry-run 应报告可执行');

      const e1 = runCli(['execute', '--lang', '0.5'].concat(args, ['--command', 'hit', '--args', '{"u":1,"dmg":3}', '--save-out', 's1.json']), { root: tmp.abs });
      assert.strictEqual(e1.status, 0, `execute 非击杀应退出 0: ${e1.stdout}${e1.stderr}`);
      assert.strictEqual(e1.json.data.result.revisionAfter, 1);
      assert.strictEqual(e1.json.data.result.diff[0].changed[0].after[1], 2);

      const e2 = runCli(['execute', '--lang', '0.5'].concat(args, ['--command', 'hit', '--args', '{"u":1,"dmg":5}', '--save-out', 's2.json']), { root: tmp.abs });
      assert.strictEqual(e2.status, 0, `execute 击杀应退出 0: ${e2.stdout}${e2.stderr}`);
      assert.strictEqual(e2.json.data.result.revisionAfter, 1);
      assert.deepStrictEqual(e2.json.data.result.diff[0].removed, [[1, 5]], '击杀分支应删除整行');
      assert.deepStrictEqual(e2.json.data.result.diff[0].changed, []);

      const tb = runCli(['table', '--lang', '0.5'].concat(args, ['--save-in', 's2.json', '--name', 'Unit']), { root: tmp.abs });
      assert.strictEqual(tb.status, 0, tb.stdout);
      assert.strictEqual(tb.json.data.total, 0, '击杀后 Unit 应为空（无需 purge）');

      const rp = runCli(['replay', '--lang', '0.5'].concat(args, ['--save', 's2.json']), { root: tmp.abs });
      assert.strictEqual(rp.status, 0, rp.stdout);
      assert.ok(rp.json.ok && rp.json.data.verified.steps === 1
        && Array.isArray(rp.json.data.verified.tables) && rp.json.data.verified.tables.includes('Unit')
        && rp.json.data.verified.rng === true && rp.json.data.verified.revision === true
        && rp.json.data.verified.actionLog === true && rp.json.data.verified.factsPerStep === true,
      `replay 应全 verified: ${rp.stdout}`);
    }));

    // ---------- T-65-02 分支内重复写同键冲突整批回滚 ----------
    results.push(t('T-65-02/conflict', '同一分支内重复写同键 → E_EFFECT_CONFLICT 整批回滚', () => {
      const args = writeFixture(tmp, SYSTEM('next_hp = 0', '\n      set Unit(u) { hp = next_hp }'));
      const v = runCli(['validate', '--lang', '0.5'].concat(args), { root: tmp.abs });
      assert.strictEqual(v.status, 0, `static 应允许分支内两条效果: ${v.stdout}`);
      const r = runCli(['execute', '--lang', '0.5'].concat(args, ['--command', 'hit', '--args', '{"u":1,"dmg":5}']), { root: tmp.abs });
      assert.strictEqual(r.status, 1, r.stdout);
      assert.strictEqual(r.json.code, 'E_EFFECT_CONFLICT', `应复用既有冲突码: ${r.stdout}`);
    }));

    // ---------- T-65-03 静态拒绝 ----------
    results.push(t('T-65-03/static-reject', '条件中 RANDOM/聚合/VIEWER/非 Bool/未绑定变量被既有码拒绝', () => {
      const cases = [
        ['RANDOM(1, 2) = 1', 'E_RANDOM_POSITION'],
        ['MAX(1) = 0', 'E_SEM_AGG_POSITION'],
        ['VIEWER = 1', 'E_SEM_UNDEFINED'],
        ['1', 'E_TYPE_MISMATCH'],
        ['nope = 1', 'E_SEM_UNBOUND'],
      ];
      for (const [cond, code] of cases) {
        const args = writeFixture(tmp, SYSTEM(cond));
        const r = runCli(['validate', '--lang', '0.5'].concat(args), { root: tmp.abs });
        assert.strictEqual(r.status, 1, `cond=${cond} 应拒绝: ${r.stdout}`);
        assert.strictEqual(r.json.code, code, `cond=${cond} 应为 ${code}，实际 ${r.json.code}: ${r.stdout}`);
      }
    }));

    // ---------- T-65-04 版本门控 ----------
    results.push(t('T-65-04/version-gate', '0.1–0.4 与默认版本拒绝条件效果（含 --lang 0.5 提示）；0.5 ⊇ 0.4 样本', () => {
      const args = writeFixture(tmp, SYSTEM('next_hp = 0'));
      for (const lv of [null, '0.1', '0.2', '0.3', '0.4']) {
        const extra = lv ? ['--lang', lv] : [];
        const r = runCli(['validate'].concat(extra, args), { root: tmp.abs });
        assert.strictEqual(r.status, 1, `lang=${lv || 'default'} 应拒绝: ${r.stdout}`);
        assert.strictEqual(r.json.code, 'E_PARSE_UNEXPECTED', `lang=${lv || 'default'} 应为 E_PARSE_UNEXPECTED: ${r.stdout}`);
        assert.ok(/--lang 0\.5/.test(r.json.message), `应提示 --lang 0.5: ${r.json.message}`);
      }
      const mk = runCli(['validate', '--lang', '0.5', '--system', 'examples-v0.4/workshop/system.chalk',
        '--content', 'examples-v0.4/workshop/content.chalkc', '--json']);
      assert.strictEqual(mk.status, 0, `0.5 应兼容 0.4 样本: ${mk.stdout}`);
      assert.strictEqual(mk.json.data.summary.languageVersion, '0.5');
      lang.set('0.5');
      assert.strictEqual(lang.is02(), true);
      assert.strictEqual(lang.is03(), true);
      assert.strictEqual(lang.is04(), true);
      assert.strictEqual(lang.is05(), true);
      assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER']);
      lang.set('0.4');
      assert.strictEqual(lang.is05(), false);
      assert.strictEqual(lang.DEFAULT_EDITION, '0.4');
    }));

    // ---------- T-65-05 语法护栏 ----------
    results.push(t('T-65-05/syntax-guards', 'IF 缺 ELSE → E_PARSE_EXPECTED；嵌套深度与效果上限 → E_TEMPLATE_LIMIT', () => {
      const noElse = SYSTEM('next_hp = 0').replace(/    \} ELSE \{[\s\S]*?\n    \}\n/, '    }\n');
      const r1 = runCli(['validate', '--lang', '0.5'].concat(writeFixture(tmp, noElse)), { root: tmp.abs });
      assert.strictEqual(r1.status, 1, r1.stdout);
      assert.strictEqual(r1.json.code, 'E_PARSE_EXPECTED', `IF 缺 ELSE 应 E_PARSE_EXPECTED: ${r1.stdout}`);

      const deepConds = 'IF next_hp = 0 {\n'.repeat(5) + 'del Unit(u)' + '\n} ELSE {}'.repeat(5);
      const sysDeep = SYSTEM('next_hp = 0').replace(/    IF next_hp = 0 \{[\s\S]*?\n    \}\n/, `    ${deepConds}\n`);
      const r2 = runCli(['validate', '--lang', '0.5'].concat(writeFixture(tmp, sysDeep)), { root: tmp.abs });
      assert.strictEqual(r2.status, 1, r2.stdout);
      assert.strictEqual(r2.json.code, 'E_TEMPLATE_LIMIT', `嵌套超限应 E_TEMPLATE_LIMIT: ${r2.stdout}`);

      const many = Array.from({ length: 65 }, () => 'del Unit(u)').join('\n      ');
      const sysMany = SYSTEM('next_hp = 0').replace('del Unit(u)', many);
      const r3 = runCli(['validate', '--lang', '0.5'].concat(writeFixture(tmp, sysMany)), { root: tmp.abs });
      assert.strictEqual(r3.status, 1, r3.stdout);
      assert.strictEqual(r3.json.code, 'E_TEMPLATE_LIMIT', `效果数超限应 E_TEMPLATE_LIMIT: ${r3.stdout}`);
    }));

    // ---------- T-65-06 模板克隆与 0.5 存档信封 ----------
    results.push(t('T-65-06/template-replay', '模板展开克隆 guard；0.5 存档/Host 信封不变与 replay 全 verified', () => {
      const sysTpl = `MODULE condtpl
SAVE TABLE Unit { id Int PRIMARY KEY, hp Int }
TEMPLATE T($limit) BEGIN
  OPERATION Hit(u: Int, dmg: Int) {
    REQUIRES { Unit(u, hp) hp > 0 }
    WHERE { next_hp = MAX(0, hp - dmg) }
    EFFECTS {
      IF next_hp = $limit { del Unit(u) } ELSE { set Unit(u) { hp = next_hp } }
    }
  }
  COMMAND hit(u: Int, dmg: Int) -> Hit(u, dmg)
END
APPLY T(0)
`;
      const args = writeFixture(tmp, sysTpl);
      const v = runCli(['validate', '--lang', '0.5'].concat(args), { root: tmp.abs });
      assert.strictEqual(v.status, 0, `模板展开应通过: ${v.stdout}`);
      const e = runCli(['execute', '--lang', '0.5'].concat(args, ['--command', 'hit__T_1', '--args', '{"u":1,"dmg":5}', '--save-out', 'tpl.json']), { root: tmp.abs });
      assert.strictEqual(e.status, 0, `模板展开击杀应成功: ${e.stdout}`);
      assert.deepStrictEqual(e.json.data.result.diff[0].removed, [[1, 5]]);
      const sv = JSON.parse(fs.readFileSync(path.join(tmp.abs, 'tpl.json'), 'utf8'));
      assert.strictEqual(sv.languageVersion, '0.5');
      assert.strictEqual(Object.keys(sv).length, 11, '存档信封仍为 11 字段（与 0.4 基线一致）');
      assert.strictEqual(Object.keys(e.json).length, 13, 'Host 响应信封仍为 13 字段');
      const rp = runCli(['replay', '--lang', '0.5'].concat(args, ['--save', 'tpl.json']), { root: tmp.abs });
      assert.strictEqual(rp.status, 0, rp.stdout);
      assert.strictEqual(rp.json.data.verified.steps, 1);
      assert.strictEqual(rp.json.data.verified.factsPerStep, true);
    }));

    // ---------- T-65-07 红线与条款 ----------
    results.push(t('T-65-07/invariants-docs', '104 错误码 / 21 Host 方法 / 3 保留字 / 13 信封 / 0.5 规范条款 S-17-01…07', () => {
      const codeRows = (fs.readFileSync(path.join(ROOT, 'docs', 'ERROR-CODES.md'), 'utf8').match(/^\| `E_[A-Z0-9_]+` \|/gm) || []).length;
      assert.strictEqual(codeRows, 104, `错误码应保持 104，实际 ${codeRows}`);
      const host = fs.readFileSync(path.join(ROOT, 'src', 'host', 'api.js'), 'utf8');
      assert.ok(host.includes("'save.replay'") && host.includes("'workspace.open'"));
      const spec = fs.readFileSync(path.join(ROOT, 'docs', 'spec', 'CHALK-SPEC-v0.5-ADDENDUM.md'), 'utf8');
      for (let i = 1; i <= 7; i++) {
        assert.ok(spec.includes(`S-17-0${i}`), `规范应含 S-17-0${i}`);
      }
      assert.strictEqual(lang.reserved().length, 3, '0.4 保留字仍 3 个');
      lang.set('0.5');
      assert.strictEqual(lang.reserved().length, 3, '0.5 保留字仍 3 个');
    }));

    // ---------- T-65-08 0.5 继承 0.4 可见性面 ----------
    results.push(t('T-65-08/visibility-inherited', '0.5 ⊇ 0.4：VISIBLE WHEN 与 --viewer 独立使用、缺视角 fail-closed', () => {
      const dir = path.join(tmp.abs, 'dh');
      fs.mkdirSync(dir, { recursive: true });
      for (const f of ['system.chalk', 'content.chalkc']) {
        fs.copyFileSync(path.join(ROOT, 'examples-v0.4', 'darkhand', f), path.join(dir, f));
      }
      const base = ['--lang', '0.5', '--system', 'system.chalk', '--content', 'content.chalkc', '--json'];
      const d1 = runCli(['execute'].concat(base, ['--command', 'draw', '--args', '{"player":1,"card":2}', '--save-out', 'd1.json']), { root: dir });
      assert.strictEqual(d1.status, 0, `0.5 draw 应成功: ${d1.stdout}${d1.stderr}`);
      const d2 = runCli(['execute'].concat(base, ['--command', 'draw', '--args', '{"player":2,"card":3}', '--save-in', 'd1.json', '--save-out', 'd2.json']), { root: dir });
      assert.strictEqual(d2.status, 0, d2.stdout);
      const qbase = base.concat(['--save-in', 'd2.json', '--query', 'SELECT * FROM CardState']);
      const v1 = runCli(['query'].concat(qbase, ['--viewer', '1']), { root: dir });
      assert.strictEqual(v1.status, 0, `0.5 --viewer 1 应可用: ${v1.stdout}${v1.stderr}`);
      assert.strictEqual(v1.json.data.total, 3, 'viewer 1 应裁剪为 3 行');
      const vAll = runCli(['query'].concat(qbase, ['--viewer', '*']), { root: dir });
      assert.strictEqual(vAll.status, 0, vAll.stdout);
      assert.strictEqual(vAll.json.data.total, 4, '裁判视角应 4 行');
      const miss = runCli(['query'].concat(qbase), { root: dir });
      assert.strictEqual(miss.status, 1, miss.stdout);
      assert.strictEqual(miss.json.code, 'E_ARG_MISSING', '缺 viewer 应失败关闭');
    }));
  } finally {
    lang.set(prev);
    removeTmpDir(tmp);
  }
  return results;
}

module.exports = { run, TESTS: 8 };
