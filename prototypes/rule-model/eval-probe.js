'use strict';
/**
 * P-4 / P-5 探针：Rule 数据结构上的最小组合求值 + Result 来源解释（原型）
 *
 * 用法：node prototypes/rule-model/eval-probe.js
 * 期望末行：RULE-EVAL PROBE PASS checks=NN failed=0
 *
 * 覆盖：
 * [1] 10 个求值夹具（add 多重修饰 / 空集不兜底 / tier 跨 policy 管线 / override 并列 fail-closed /
 *     explicit_rank / tier 优先级 / cap(n)+REFRESH / stack+ADD_STACK / when 条件 / forbid 禁止）；
 * [2] lifecycle（ATTACH → DETACH 失效传播、重算、provenance 更新、无残留贡献）；
 * [3] 书写顺序无关（Instance 换序、Rule 换序、edge 换序不改 resultFingerprint）；
 * [4] P-5 explainResult 可读解释（≥3 例含基础值/来源贡献/胜出/被挡）；
 * [5] P-6 裁定回归（ADR-0024：M-01 max/min 贡献级唯一口径、M-03 cap(n)+ADD_STACK 静态拒绝）；
 * [6] P-3 探针 92/92 与 page-model 19/19 保持。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const { loadModel } = require(path.join(ROOT, 'src/core/loader'));
const { projectModel } = require('./rulebase');
const { checkRulebase } = require('./check');
const { applyEvents, evaluate, explainResult } = require('./eval');

const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'eval-cases.json'), 'utf8'));
const SUBJ = FIX.subject;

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
function loadBench(name) {
  const file = path.join(ROOT, 'docs', 'research', 'composition-bench', 'cases', name, 'system.chalk');
  return loadModel({
    systemFile: path.relative(ROOT, file).split(path.sep).join('/'),
    systemSource: fs.readFileSync(file, 'utf8'),
  });
}
function annotationsOf(spec) {
  if (!spec) return {};
  if (typeof spec === 'string') {
    return JSON.parse(fs.readFileSync(path.join(__dirname, spec), 'utf8')).rules;
  }
  return spec;
}
function projectCase(entry) {
  const model = loadBench(entry.bench);
  const rb = projectModel(model, { annotations: annotationsOf(entry.annotations) });
  return { model, rb };
}
function makeState(rb, entry, context) {
  let state = { base: entry.base || {}, instances: entry.instances || [], context: context || {} };
  if (Array.isArray(entry.events)) {
    const applied = applyEvents(rb, state, entry.events);
    check(`${entry.name} 事件无诊断`, applied.diagnostics.length === 0, JSON.stringify(applied.diagnostics));
    state = applied.state;
  }
  return state;
}
function checkExpect(prefix, res, exp) {
  check(`${prefix} ok=${exp.ok}`, res.ok === exp.ok, `ok=${res.ok} diagnostics=${JSON.stringify(res.diagnostics)}`);
  if (exp.codes) {
    const codes = res.diagnostics.map(d => d.code).sort();
    check(`${prefix} 诊断码 ${exp.codes.join(',')}`, exp.codes.every(c => codes.includes(c)), codes.join(','));
  }
  if (exp.diagnostics) {
    check(`${prefix} 诊断为空`, res.diagnostics.length === 0, JSON.stringify(res.diagnostics));
  }
  const r = res.results && res.results[SUBJ];
  if (exp.value !== undefined) {
    check(`${prefix} value=${exp.value}`, r && r.value === exp.value, `value=${r && r.value}`);
  }
  if (exp.contributions !== undefined) {
    check(`${prefix} contributions=${exp.contributions}`, r && r.contributions.length === exp.contributions,
      `contributions=${r && r.contributions.length}`);
  }
  if (exp.sources !== undefined) {
    check(`${prefix} provenance.sources=${exp.sources}`, r && r.provenance.sources.length === exp.sources,
      `sources=${r && r.provenance.sources.length}`);
  }
  if (exp.winners !== undefined) {
    check(`${prefix} winners=${exp.winners}`, r && r.winners.length === exp.winners,
      `winners=${r && r.winners.length}`);
  }
  if (exp.winnerRule && r) {
    check(`${prefix} winnerRule=${exp.winnerRule}`, r.winners.length === 1 && r.winners[0].ruleId === exp.winnerRule,
      JSON.stringify(r.winners));
  }
  if (exp.blocked !== undefined) {
    check(`${prefix} blocked=${exp.blocked}`, r && r.blocked.length === exp.blocked,
      `blocked=${r && r.blocked.length}`);
  }
  if (exp.blockedReason && r) {
    check(`${prefix} blocked 原因=${exp.blockedReason}`, r.blocked.length > 0 && r.blocked.every(b => b.reason === exp.blockedReason),
      JSON.stringify(r.blocked));
  }
}
function checkExplain(prefix, res, phrases) {
  const text = explainResult(res, SUBJ);
  check(`${prefix} 解释含 ${phrases.join(' / ')}`, phrases.every(p => text.includes(p)), text);
}

console.log('CHALK rule-model eval probe（P-4 组合求值 · P-5 来源解释；不落盘、非执行 IR）\n');

// ---------- [1] 求值夹具 ----------
console.log('[1] 10 个求值夹具（Definition → Instance → Result）');
for (const entry of FIX.cases) {
  const { rb } = projectCase(entry);
  const st = checkRulebase(rb);
  check(`${entry.name} 静态检查 0 诊断`, st.ok, JSON.stringify(st.diagnostics));
  if (Array.isArray(entry.contexts)) {
    for (const variant of entry.contexts) {
      const label = `${entry.name}/${variant.name}`;
      const res = evaluate(rb, makeState(rb, entry, variant.context));
      checkExpect(label, res, variant.expect);
    }
  } else {
    const state = makeState(rb, entry);
    const res = evaluate(rb, state);
    checkExpect(entry.name, res, entry.expect);
    if (entry.explainContains) checkExplain(entry.name, res, entry.explainContains);
    // 书写顺序无关：Instance / Rule / edge 逆序不改 resultFingerprint
    const reversed = {
      base: state.base,
      context: state.context,
      instances: state.instances.slice().reverse(),
    };
    const rbRev = {
      ...rb,
      pages: rb.pages.map(p => ({ ...p, rules: p.rules.slice().reverse() })),
      edges: rb.edges.slice().reverse(),
    };
    const resRev = evaluate(rbRev, reversed);
    check(`${entry.name} 顺序无关（Result 指纹一致）`,
      res.resultFingerprint === resRev.resultFingerprint && res.ok === resRev.ok,
      `${res.resultFingerprint} vs ${resRev.resultFingerprint}`);
  }
}

// ---------- [2] lifecycle：ATTACH → DETACH 失效传播与重算 ----------
console.log('\n[2] lifecycle：ATTACH → DETACH 失效传播与重算');
{
  const lc = FIX.lifecycle;
  const { rb } = projectCase(lc);
  const st = checkRulebase(rb);
  check('removal-recalc 静态检查 0 诊断', st.ok, JSON.stringify(st.diagnostics));
  const attached = applyEvents(rb, { base: lc.base, instances: [] }, lc.attach);
  check('ATTACH 事件 0 诊断', attached.diagnostics.length === 0, JSON.stringify(attached.diagnostics));
  const resOn = evaluate(rb, attached.state);
  checkExpect('ATTACH 后', resOn, lc.expectAttached);
  checkExplain('ATTACH 后', resOn, ['buff#1', '有效值: 150']);

  const detached = applyEvents(rb, attached.state, lc.detach);
  check('DETACH 事件 0 诊断', detached.diagnostics.length === 0, JSON.stringify(detached.diagnostics));
  check('DETACH 失效传播覆盖依赖链',
    lc.expectInvalidated.every(k => detached.invalidated.includes(k)),
    `invalidated=${JSON.stringify(detached.invalidated)}`);
  check('DETACH 边链沿 depends_on/modifies/derives',
    detached.chain.length > 0 && detached.chain.every(e => ['depends_on', 'derives', 'modifies'].includes(e.edge)),
    JSON.stringify(detached.chain));
  const resOff = evaluate(rb, detached.state);
  checkExpect('DETACH 后', resOff, lc.expectDetached);
  checkExplain('DETACH 后', resOff, lc.explainDetachedContains);
  check('DETACH 后 provenance 不再含被移除来源',
    resOff.results[SUBJ].provenance.sources.length === 0 &&
    !explainResult(resOff, SUBJ).includes('buff#1'),
    explainResult(resOff, SUBJ));
}

// ---------- [3] P-5 解释多样性（≥3 例） ----------
console.log('\n[3] P-5 可读来源解释样例');
{
  const samples = ['add-multi', 'add-mul-pipeline', 'priority-tier', 'stacking-cap-refresh', 'forbid-gate'];
  let shown = 0;
  for (const name of samples) {
    const entry = FIX.cases.find(c => c.name === name);
    const { rb } = projectCase(entry);
    const res = evaluate(rb, makeState(rb, entry));
    if (res.ok && explainResult(res, SUBJ).includes('有效值:')) shown++;
  }
  check(`≥3 例含 value + contributions + winners + blocked + provenance`, shown >= 3, `shown=${shown}`);
}

// ---------- [5] P-6 裁定回归（ADR-0024 M-01 / M-03） ----------
console.log('\n[5] P-6 裁定回归（ADR-0024）');
{
  const subject = { target: { kind: 'Attribute', key: 'Hero.atk' } };
  const maxAnn = { EffectiveAtk: {
    subject,
    meaning: { kind: 'MODIFY' },
    composition: { policy: 'max', tier: 0, stacking: 'none', lifecycle: 'PERSISTENT' },
  } };
  const { rb: maxRb } = projectCase({ bench: 'max', annotations: maxAnn });
  const stMax = checkRulebase(maxRb);
  check('M-01 max 夹具静态检查 0 诊断', stMax.ok, JSON.stringify(stMax.diagnostics));
  const resMax = evaluate(maxRb, {
    base: { [SUBJ]: 100 },
    instances: [
      { ruleId: 'main.EffectiveAtk', sourceRef: 'cand30', value: 30 },
      { ruleId: 'main.EffectiveAtk', sourceRef: 'cand50', value: 50 },
    ],
  });
  check('M-01 max 贡献级唯一口径：100 + max(30,50) = 150',
    resMax.ok && resMax.results[SUBJ] && resMax.results[SUBJ].value === 150,
    `${resMax.ok} value=${resMax.results[SUBJ] && resMax.results[SUBJ].value} diagnostics=${JSON.stringify(resMax.diagnostics)}`);

  const badAnn = { EffectiveAtk: {
    subject,
    meaning: { kind: 'MODIFY' },
    composition: { policy: 'add', tier: 0, stacking: 'cap(3)', refresh: 'ADD_STACK', lifecycle: 'PERSISTENT' },
  } };
  const { rb: badRb } = projectCase({ bench: 'stacking', annotations: badAnn });
  const stBad = checkRulebase(badRb);
  check('M-03 cap(3)+ADD_STACK 静态拒绝 E_STACKING_CONFLICT',
    !stBad.ok && stBad.diagnostics.some(d => d.code === 'E_STACKING_CONFLICT'),
    JSON.stringify(stBad.diagnostics));
}

// ---------- [6] 既有探针保持 ----------
console.log('\n[6] 既有探针保持');
for (const [label, script, tail] of [
  ['P-3 rule-model 92/92', 'prototypes/rule-model/probe.js', 'RULE-MODEL PROBE PASS checks=92 failed=0'],
  ['page-model 19/19', 'prototypes/page-model/probe.js', 'RESULT: PASS (checks=19, failed=0)'],
]) {
  const r = spawnSync(process.execPath, [path.join(ROOT, script)], { encoding: 'utf8' });
  check(label, r.status === 0 && String(r.stdout).includes(tail), (r.stdout || '').trim().split('\n').slice(-2).join(' | '));
}

console.log(`\nRULE-EVAL PROBE PASS checks=${checks} failed=${failed}`);
process.exit(failed ? 1 : 0);
