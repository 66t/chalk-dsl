'use strict';
/**
 * P-3 探针：Rule 数据结构 L2 内存投影（原型）
 *
 * 只读探针：不改 src/、不写盘、不进入 0.1 冻结回归（run-all 20 项口径不变）。
 * 用法：node prototypes/rule-model/probe.js
 *
 * 验证：
 * [1] 4 个 WP1 案例（add / stacking / override-tie / removal-recalc）的结构投影与结构检查；
 * [2] 静态消歧检查器（17 号 §3 的 6 个提案码 + E_SEM_UNDEFINED）；
 * [3] 影响分析（modifies / depends_on 闭包）；
 * [4] 确定性与书写顺序无关（注释/换序不改指纹，语义改变必改）；
 * [5] prototypes/page-model/probe.js 仍 19/19。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const { loadModel } = require(path.join(ROOT, 'src/core/loader'));
const R = require('./rulebase');
const { checkRulebase } = require('./check');
const { impactOf } = require('./impact');

const {
  KINDS, KIND_LAYER, POLICIES, SUBJECT_KINDS, projectModel, rulebaseFingerprint, findRule,
} = R;

let checks = 0;
let failed = 0;
function check(name, ok, detail) {
  checks++;
  if (!ok) {
    failed++;
    console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`);
  }
  return ok;
}

function relOf(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}
function benchPath(name) {
  return path.join(ROOT, 'docs', 'research', 'composition-bench', 'cases', name, 'system.chalk');
}
function loadBench(name) {
  const file = benchPath(name);
  return loadModel({ systemFile: relOf(file), systemSource: fs.readFileSync(file, 'utf8') });
}
function loadBenchSource(name, src) {
  const file = benchPath(name);
  return loadModel({ systemFile: relOf(file), systemSource: src });
}
function readAnnotations(annName) {
  const file = path.join(__dirname, 'cases', annName + '.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function declarationCounts(model) {
  const tables = Object.keys(model.tables || {}).length;
  const ruleGroups = Object.keys(model.ruleGroups || {}).length;
  const views = Object.keys(model.views || {}).length;
  const constraints = (model.constraints || []).length;
  const operations = Object.keys(model.operations || {}).length;
  const commands = Object.keys(model.commands || {}).length;
  const types = Object.values(model.types || {}).filter(t => t && t.kind !== 'builtin').length;
  return {
    tables, ruleGroups, views, constraints, operations, commands, types,
    rules: tables + ruleGroups + views + constraints + operations,
  };
}
function shapeOk(r) {
  const t = r.subject && r.subject.target;
  const comp = r.composition || {};
  return Boolean(
    r.id && r.page && Number.isInteger(r.version)
    && t && SUBJECT_KINDS.includes(t.kind) && typeof t.key === 'string'
    && r.applicability && r.applicability.window === 'ALWAYS'
    && r.meaning && KINDS.includes(r.meaning.kind)
    && r.meaning.layer === KIND_LAYER[r.meaning.kind]
    && r.meaning.spec && typeof r.meaning.spec === 'object'
    && typeof comp.policy !== 'undefined' && POLICIES.includes(comp.policy)
    && Number.isInteger(comp.tier)
    && comp.orderIndependence === (r.meaning.layer === 'declarative')
    && r.provenance && typeof r.provenance.expandChain === 'object'
  );
}

console.log('CHALK rule-model probe（L2 内存投影 · 静态检查 · 影响分析；不落盘、非执行 IR）\n');

// ---------- [1] 4 个 WP1 案例的结构投影与结构检查 ----------
console.log('[1] 4 个 WP1 案例：结构投影与结构检查');
const BENCH = [
  {
    name: 'add',
    ann: 'add',
    mod: { policy: 'add', tier: 0, tie_break: null, stacking: 'none', lifecycle: 'PERSISTENT', subject: 'Attribute:Hero.atk' },
    deps: ['main.AddSum', 'main.HasAdd', 'main.Hero'],
    commands: 0,
  },
  {
    name: 'stacking',
    ann: 'stacking',
    mod: { policy: 'add', tier: 0, tie_break: null, stacking: 'stack', lifecycle: 'PERSISTENT', subject: 'Attribute:Hero.atk' },
    deps: ['main.HasStack', 'main.Hero', 'main.StackSum'],
    commands: 0,
  },
  {
    name: 'override-tie',
    ann: 'override-tie',
    mod: { policy: 'override', tier: 0, tie_break: 'error', stacking: 'none', lifecycle: 'PERSISTENT', subject: 'Attribute:Hero.atk' },
    deps: ['main.HasOverride', 'main.Hero', 'main.OverridePick'],
    commands: 0,
  },
  {
    name: 'removal-recalc',
    ann: 'removal-recalc',
    mod: { policy: 'add', tier: 0, tie_break: null, stacking: 'none', lifecycle: 'DETACH', subject: 'Attribute:Hero.atk' },
    deps: ['main.BuffState', 'main.Hero'],
    commands: 2,
  },
];

for (const entry of BENCH) {
  const model = loadBench(entry.name);
  const ann = readAnnotations(entry.ann);
  const rb = projectModel(model, { annotations: ann.rules });
  const page = rb.pages[0];
  const c = declarationCounts(model);

  check(`${entry.name} 单页（module → Page）`, rb.pages.length === 1 && page.name === 'main', rb.pages.map(p => p.name).join(','));
  check(`${entry.name} 投影无损（声明 ${c.rules} ↔ Rule ${page.rules.length}）`, page.rules.length === c.rules, `rules=${page.rules.length} expected=${c.rules}`);
  check(`${entry.name} 页元数据覆盖（type/enum=${c.types}，command=${c.commands}）`,
    page.schema.types.length + page.schema.enums.length === c.types && page.commands.length === c.commands,
    `types=${page.schema.types.length + page.schema.enums.length} commands=${page.commands.length}`);
  check(`${entry.name} 全量记录满足五元组形状`, page.rules.every(shapeOk), page.rules.filter(r => !shapeOk(r)).map(r => r.id).join(','));

  // 0.1 声明类型 → L1 kind 的默认映射（结构投影，不猜语义）
  check(`${entry.name} TABLE → FACT`,
    Object.keys(model.tables).every(n => { const r = findRule(rb, `main.${n}`); return r && r.meaning.kind === 'FACT' && r.composition.policy === 'none'; }));
  check(`${entry.name} VIEW → DERIVE（union）`,
    Object.keys(model.views || {}).every(n => { const r = findRule(rb, `main.${n}`); return r && r.meaning.kind === 'DERIVE' && r.composition.policy === 'union'; }));
  check(`${entry.name} CONSTRAINT → INVARIANT`,
    (model.constraints || []).every(con => { const r = findRule(rb, `main.${con.name}`); return r && r.meaning.kind === 'INVARIANT' && r.composition.policy === 'union'; }));
  check(`${entry.name} OPERATION → EFFECT（operational, policy=none）`,
    Object.keys(model.operations || {}).every(n => {
      const r = findRule(rb, `main.${n}`);
      return r && r.meaning.kind === 'EFFECT' && r.meaning.layer === 'operational'
        && r.composition.policy === 'none' && r.composition.orderIndependence === false;
    }));

  // 标注后的 MODIFY 规则
  const r = findRule(rb, 'main.EffectiveAtk');
  check(`${entry.name} EffectiveAtk 标注为 MODIFY/${entry.mod.policy}`,
    Boolean(r) && r.meaning.kind === 'MODIFY' && r.meaning.layer === 'declarative' && r.composition.policy === entry.mod.policy,
    r ? `${r.meaning.kind}/${r.composition.policy}` : 'missing');
  check(`${entry.name} Subject = ${entry.mod.subject}`,
    Boolean(r) && `${r.subject.target.kind}:${r.subject.target.key}` === entry.mod.subject,
    r ? `${r.subject.target.kind}:${r.subject.target.key}` : 'missing');
  check(`${entry.name} 组合字段（tier/tie_break/stacking/lifecycle）`,
    Boolean(r) && r.composition.tier === entry.mod.tier
    && r.composition.tie_break === entry.mod.tie_break
    && r.composition.stacking === entry.mod.stacking
    && r.composition.lifecycle === entry.mod.lifecycle
    && r.composition.orderIndependence === true,
    r ? JSON.stringify({ tier: r.composition.tier, tb: r.composition.tie_break, st: r.composition.stacking, lc: r.composition.lifecycle }) : 'missing');
  check(`${entry.name} 依赖边（depends_on）`,
    entry.deps.every(dep => rb.edges.some(e => e.from === 'main.EffectiveAtk' && e.to === dep && e.edge === 'depends_on')),
    rb.edges.filter(e => e.from === 'main.EffectiveAtk').map(e => `${e.edge}→${e.to}`).join(' '));
  check(`${entry.name} modifies 边指向 Subject`,
    rb.edges.some(e => e.from === 'main.EffectiveAtk' && e.to === `subject:${entry.mod.subject}` && e.edge === 'modifies'));

  // 静态检查：4 个正例均 0 诊断
  const checked = checkRulebase(rb);
  check(`${entry.name} 静态消歧 0 诊断`, checked.ok && checked.diagnostics.length === 0,
    checked.diagnostics.map(d => `${d.code}:${d.message}`).join(' | '));

  // 确定性与稳定指纹
  const rb2 = projectModel(loadBench(entry.name), { annotations: readAnnotations(entry.ann).rules });
  check(`${entry.name} 两次投影指纹一致`, rulebaseFingerprint(rb) === rulebaseFingerprint(rb2));

  console.log(`  ${entry.name.padEnd(15)} rules=${page.rules.length} edges=${rb.edges.length} diag=0 fp=${rulebaseFingerprint(rb)}`);
}
console.log('');

// ---------- [2] 静态消歧检查器（负数夹具，触发 6 个提案码 + E_SEM_UNDEFINED）----------
console.log('[2] 静态消歧检查（SD-01…SD-08 / SD-10 / SD-12）');
const CHK_SRC = `MODULE chk

SAVE TABLE Unit {
  id Int PRIMARY KEY
  value Int
}

RULE ScoreA(u) { Unit(u, _) }
RULE ScoreB(u) { Unit(u, _) }
VIEW V AS SELECT id AS u FROM Unit;

CONSTRAINT BadUnit {
  Unit(u, v),
  v < 0
}

OPERATION Touch(u: Int) {
  REQUIRES { Unit(u, _) }
  EFFECTS { set Unit(u) { value = 1 } }
}

COMMAND touch(u: Int) -> Touch(u)
`;

function projectInline(src, annotations) {
  const model = loadModel({ systemFile: 'inline.chalk', systemSource: src });
  return projectModel(model, { annotations: annotations || {} });
}
function announce(map) {
  return map;
}
const ATTR = { target: { kind: 'Attribute', key: 'Unit.value' } };
function modA(extra) {
  return Object.assign({ subject: ATTR, meaning: { kind: 'MODIFY' }, composition: Object.assign({ stacking: 'none', lifecycle: 'PERSISTENT' }, extra || {}) });
}
function expectCode(label, rb, code) {
  const res = checkRulebase(rb);
  const hit = res.diagnostics.find(d => d.code === code);
  check(label, Boolean(hit), res.diagnostics.length ? res.diagnostics.map(d => d.code).join(',') : '无诊断');
}

// 合法默认投影（无标注）
{
  const okRb = projectInline(CHK_SRC);
  const res = checkRulebase(okRb);
  check('合法默认投影 0 诊断', res.ok && res.diagnostics.length === 0, res.diagnostics.map(d => d.code + ':' + d.message).join(' | '));
}

expectCode('SD-01 DERIVE 用 add → E_POLICY_CONFLICT',
  projectInline(CHK_SRC, announce({ ScoreA: { meaning: { kind: 'DERIVE' }, composition: { policy: 'add' } } })), 'E_POLICY_CONFLICT');
expectCode('SD-01 MODIFY 缺显式 policy → E_POLICY_CONFLICT',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: undefined }) })), 'E_POLICY_CONFLICT');
expectCode('SD-02 同 Subject 同 tier 混 policy → E_POLICY_CONFLICT',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'add', tier: 0 }), ScoreB: modA({ policy: 'mul', tier: 0 }) })), 'E_POLICY_CONFLICT');
expectCode('SD-03 两条 override tie_break=error 静态并列 → E_OVERRIDE_TIE',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'override', tie_break: 'error' }), ScoreB: modA({ policy: 'override', tie_break: 'error' }) })), 'E_OVERRIDE_TIE');
expectCode('SD-03 tie_break 出现在非 override → E_OVERRIDE_TIE',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'add', tie_break: 'error' }) })), 'E_OVERRIDE_TIE');
expectCode('SD-04 explicit_rank 重复 → E_OVERRIDE_TIE',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'override', tie_break: 'explicit_rank', rank: 1 }), ScoreB: modA({ policy: 'override', tie_break: 'explicit_rank', rank: 1 }) })), 'E_OVERRIDE_TIE');
expectCode('SD-04 explicit_rank 缺 rank → E_OVERRIDE_TIE',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'override', tie_break: 'explicit_rank' }) })), 'E_OVERRIDE_TIE');
expectCode('SD-05 higher_than 成环 → E_TIER_CYCLE',
  projectInline(CHK_SRC, announce({
    ScoreA: { composition: { higher_than: ['ScoreB'] } },
    ScoreB: { composition: { higher_than: ['ScoreA'] } },
  })), 'E_TIER_CYCLE');
expectCode('SD-06 同组 stacking 不一致 → E_STACKING_CONFLICT',
  projectInline(CHK_SRC, announce({
    ScoreA: modA({ policy: 'add', stacking: 'cap(2)', refresh: 'REFRESH' }),
    ScoreB: modA({ policy: 'add', stacking: 'cap(3)', refresh: 'REFRESH' }),
  })), 'E_STACKING_CONFLICT');
expectCode('SD-06 refresh 用于 stack → E_STACKING_CONFLICT',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'add', stacking: 'stack', refresh: 'REFRESH' }) })), 'E_STACKING_CONFLICT');
expectCode('SD-07 lifecycle 非法枚举 → E_LIFECYCLE_INVALID',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'add', lifecycle: 'FOREVER' }) })), 'E_LIFECYCLE_INVALID');
expectCode('SD-07 ttl 非空但 lifecycle≠EXPIRE → E_LIFECYCLE_INVALID',
  projectInline(CHK_SRC, announce({ ScoreA: modA({ policy: 'add', lifecycle: 'ATTACH', ttl: 'ROUND' }) })), 'E_LIFECYCLE_INVALID');
expectCode('SD-07 EFFECT 声明声明层 lifecycle → E_LIFECYCLE_INVALID',
  projectInline(CHK_SRC, announce({ Touch: { composition: { lifecycle: 'EXPIRE' } } })), 'E_LIFECYCLE_INVALID');
{
  const rb = projectInline(CHK_SRC);
  const dup = JSON.parse(JSON.stringify(rb));
  dup.pages[0].rules.push(JSON.parse(JSON.stringify(dup.pages[0].rules[0])));
  expectCode('SD-08 同 Page RuleId 重复 → E_RULE_ID_DUPLICATE', dup, 'E_RULE_ID_DUPLICATE');
}
{
  const rb = projectInline(CHK_SRC);
  rb.edges.push({ from: 'chk.ScoreA', to: 'chk.Ghost', edge: 'depends_on' });
  expectCode('SD-12 悬空边 → E_SEM_UNDEFINED', rb, 'E_SEM_UNDEFINED');
}
{
  const rb = projectInline(CHK_SRC);
  rb.edges.push({ from: 'chk.ScoreA', to: 'chk.ScoreB', edge: 'excludes' });
  expectCode('SD-12 excludes 非对称 → E_POLICY_CONFLICT', rb, 'E_POLICY_CONFLICT');
}
console.log('');

// ---------- [3] 影响分析 ----------
console.log('[3] 影响分析（RelationEdge 闭包）');
{
  const rb = projectModel(loadBench('removal-recalc'), { annotations: readAnnotations('removal-recalc').rules });
  const imp = impactOf(rb, 'main.AttachBuff');
  check('removal-recalc：改 EFFECT 操作 → 状态表（1 跳）', imp.direct.includes('main.BuffState'), JSON.stringify(imp.direct));
  check('removal-recalc：传递到 EffectiveAtk（2 跳）',
    imp.affected.includes('main.BuffState') && imp.affected.includes('main.EffectiveAtk'), JSON.stringify(imp.affected));
  check('removal-recalc：闭包确定（BuffState / DetachBuff / EffectiveAtk）',
    imp.affected.join(',') === ['main.BuffState', 'main.DetachBuff', 'main.EffectiveAtk'].join(','), JSON.stringify(imp.affected));
  check('removal-recalc：受影响 Subject 含 Attribute:Hero.atk', imp.subjects.includes('Attribute:Hero.atk'), JSON.stringify(imp.subjects));
  check('removal-recalc：影响页 = main', imp.pages.length === 1 && imp.pages[0] === 'main', JSON.stringify(imp.pages));
  check('影响分析确定（两次一致）', JSON.stringify(imp) === JSON.stringify(impactOf(rb, 'main.AttachBuff')));
  console.log(`  main.AttachBuff → direct=${JSON.stringify(imp.direct)} affected=${JSON.stringify(imp.affected)}`);

  const addRb = projectModel(loadBench('add'), { annotations: readAnnotations('add').rules });
  const impSubj = impactOf(addRb, 'subject:Attribute:Hero.atk');
  check('add：按 Subject 查询命中 EffectiveAtk', impSubj.affected.includes('main.EffectiveAtk'), JSON.stringify(impSubj.affected));
  console.log(`  subject:Attribute:Hero.atk → affected=${JSON.stringify(impSubj.affected)}`);
}
const CHAIN_SRC = `MODULE chain

TABLE Base {
  id Int PRIMARY KEY
  v Int
}

RULE Mid(id, v) { Base(id, v) }
RULE Top(id, v) { Mid(id, v) }
`;
{
  const rb = projectInline(CHAIN_SRC);
  const imp = impactOf(rb, 'chain.Base');
  check('chain：Base → Mid（直接）', imp.direct.length === 1 && imp.direct[0] === 'chain.Mid', JSON.stringify(imp.direct));
  check('chain：Base → Mid → Top（传递闭包）',
    imp.affected.includes('chain.Mid') && imp.affected.includes('chain.Top') && imp.affected.length === 2, JSON.stringify(imp.affected));
  console.log(`  chain.Base → direct=${JSON.stringify(imp.direct)} affected=${JSON.stringify(imp.affected)}`);
}
console.log('');

// ---------- [4] 确定性与书写顺序无关 ----------
console.log('[4] 确定性与书写顺序无关（add 例）');
{
  const ann = readAnnotations('add');
  const S0 = fs.readFileSync(benchPath('add'), 'utf8');
  const fp = (src) => rulebaseFingerprint(projectModel(loadBenchSource('add', src), { annotations: ann.rules }));
  const f0 = fp(S0);
  check('同源两次投影指纹一致', f0 === fp(S0));
  const commented = '# 顶部注释\n\n' + S0.replace(/\n/g, '\n\n') + '\n# 尾部注释\n';
  check('注释/空行不改指纹', f0 === fp(commented), `${f0} vs ${fp(commented)}`);
  const hasAdd = 'RULE HasAdd(hero) { AddSum(hero, _) }';
  const moved = S0.replace(hasAdd, '').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n\n' + hasAdd + '\n';
  check('规则声明换序不改指纹', f0 === fp(moved), `${f0} vs ${fp(moved)}`);
  const i1 = S0.indexOf('RULE EffectiveAtk');
  const i2 = S0.indexOf('RULE EffectiveAtk', i1 + 10);
  if (i1 >= 0 && i2 > i1) {
    const b1 = S0.slice(i1, i2).trim();
    const b2 = S0.slice(i2).trim();
    const swapped = S0.slice(0, i1) + b2 + '\n\n' + b1 + '\n';
    check('同组子句换序不改指纹', f0 === fp(swapped), `${f0} vs ${fp(swapped)}`);
  } else {
    check('同组子句换序不改指纹', false, '未定位 EffectiveAtk 块');
  }
  const changed = fp(S0.replace('atk = base + total', 'atk = base + total + 1'));
  check('语义改变必改指纹', f0 !== changed, `${f0} vs ${changed}`);
  console.log(`  基线 fp=${f0}`);
}
console.log('');

// ---------- [5] page-model 探针保持 19/19 ----------
console.log('[5] 既有形状探针保持（prototypes/page-model/probe.js）');
{
  const pm = spawnSync(process.execPath, [path.join(ROOT, 'prototypes', 'page-model', 'probe.js')], {
    encoding: 'utf8', timeout: 60000,
  });
  const pmOut = pm.stdout || '';
  check('page-model 探针仍 RESULT: PASS (checks=19, failed=0)',
    pm.status === 0 && /RESULT: PASS \(checks=19, failed=0\)/.test(pmOut),
    pmOut.trim().split('\n').slice(-1)[0] || (pm.stderr || ''));
}

console.log(`\nRULE-MODEL PROBE ${failed === 0 ? 'PASS' : 'FAIL'} checks=${checks} failed=${failed}`);
process.exit(failed === 0 ? 0 : 1);
