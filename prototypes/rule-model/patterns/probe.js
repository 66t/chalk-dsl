'use strict';
/**
 * 0.2 M2 · P-6 后续实现探针：三套模式库示例 + 静态检查器接入 + 隐含约定检查项
 *
 * 用法：node prototypes/rule-model/patterns/probe.js
 * 期望末行：RULE-PATTERNS PROBE PASS checks=NN failed=0
 *
 * 覆盖：
 * [1] 三套示例（attribute / skill / state）：0.1 validate 通过、L2 投影无损、checkRulebase 0 诊断、
 *     场景断言全部通过、explainResult 非空、REPORT.md 与生成结果一致、确定性；
 * [2] 静态检查器接入负例（negative/cases.json）：在真实示例 sidecar 上施加最小 patch，
 *     checkRulebase 报出对应提案码（E_POLICY_CONFLICT / E_TIER_CYCLE / E_LIFECYCLE_INVALID /
 *     E_STACKING_CONFLICT / E_OVERRIDE_TIE / E_SEM_UNDEFINED）；
 * [3] 隐含约定检查项（W_PATTERN_*）：三个正向示例 0 告警；五类告警各可被负例触发；
 * [4] 模式库模板 `_template`：0.1 validate 通过 + 投影/检查/场景通过；
 * [5] 既有探针保持：P-3 92/92、P-4/P-5 107/107、F-5 对照 33/33。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const { projectModel } = require(path.join(__dirname, '..', 'rulebase'));
const { checkRulebase } = require(path.join(__dirname, '..', 'check'));
const { lintPattern } = require('./conventions');
const { PATTERNS, runPattern, reportMarkdown } = require('./run');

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
function rel(abs) {
  return path.relative(ROOT, abs).split(path.sep).join('/');
}
function readJson(abs) {
  return JSON.parse(fs.readFileSync(abs, 'utf8'));
}
function clone(v) {
  return JSON.parse(JSON.stringify(v));
}
function mergeDeep(base, patch) {
  if (Array.isArray(patch) || patch === null || typeof patch !== 'object') return patch;
  const out = (base && typeof base === 'object' && !Array.isArray(base)) ? Object.assign({}, base) : {};
  for (const k of Object.keys(patch)) {
    out[k] = mergeDeep(out[k], patch[k]);
  }
  return out;
}
function validateByCli(name) {
  const dir = path.join(__dirname, name);
  const sysRel = rel(path.join(dir, 'system.chalk'));
  const contentAbs = path.join(dir, 'content.chalkc');
  const args = ['src/cli.js', 'validate', '--system', sysRel, '--json'];
  if (fs.existsSync(contentAbs)) args.push('--content', rel(contentAbs));
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  let parsed = null;
  try { parsed = JSON.parse(r.stdout); } catch (e) { /* ignore */ }
  return {
    status: r.status,
    valid: Boolean(parsed && parsed.data && parsed.data.valid),
    diagnostics: parsed && parsed.data && parsed.data.diagnostics ? parsed.data.diagnostics : null,
    summary: parsed && parsed.data ? parsed.data.summary : null,
    stderr: r.stderr || '',
  };
}

console.log('CHALK 模式库探针（P-6 后续：三套示例 + 静态检查器接入 + 隐含约定检查项；不落盘、非执行 IR）\n');

const EXPECT = {
  attribute: { scenarios: 6 },
  skill: { scenarios: 5 },
  state: { scenarios: 6 },
};
const baseData = {};

// ---------- [1] 三套示例 ----------
console.log('[1] 三套模式库示例（attribute / skill / state）');
for (const name of PATTERNS) {
  const result = runPattern(name);
  const { report } = result;
  baseData[name] = {
    result,
    annFile: readJson(path.join(__dirname, name, 'annotations.json')),
    scenarioFile: readJson(path.join(__dirname, name, 'scenarios.json')),
    systemSource: fs.readFileSync(path.join(__dirname, name, 'system.chalk'), 'utf8'),
  };

  const v = validateByCli(name);
  check(`${name} 0.1 validate 通过`, v.status === 0 && v.valid && Array.isArray(v.diagnostics) && v.diagnostics.length === 0,
    `status=${v.status} valid=${v.valid} diag=${JSON.stringify(v.diagnostics)} ${v.stderr.slice(0, 200)}`);

  const expectedRuleCount = report.model.tables.static + report.model.tables.save
    + report.model.ruleRelations + report.model.views + report.model.constraints + report.model.operations;
  check(`${name} 投影无损（声明 ${expectedRuleCount} ↔ Rule ${report.projection.rules.length}）`,
    report.projection.rules.length === expectedRuleCount,
    `rules=${report.projection.rules.length} expected=${expectedRuleCount}`);

  check(`${name} checkRulebase 0 诊断`, report.staticCheck.ok && report.staticCheck.diagnostics.length === 0,
    JSON.stringify(report.staticCheck.diagnostics));
  check(`${name} 场景数=${EXPECT[name].scenarios} 且全部 PASS`,
    report.scenarios.length === EXPECT[name].scenarios && report.scenarios.every(s => s.ok),
    `count=${report.scenarios.length} failed=${report.scenarios.filter(s => !s.ok).map(s => s.id + ':' + s.failures.join('|')).join('; ')}`);
  check(`${name} 隐含约定 0 告警`, report.conventions.ok && report.conventions.warnings.length === 0,
    JSON.stringify(report.conventions.warnings));
  check(`${name} 总判定 PASS`, report.pass === true);

  // 每个 ok 场景的每个 Subject 都有可读解释（含基础值 + 有效值）
  let explainOk = true;
  let explainDetail = '';
  for (const s of report.scenarios) {
    for (const subj of Object.keys(s.explains)) {
      const text = s.explains[subj];
      if (!text.includes('基础值:') || !(s.evaluation.ok ? text.includes('有效值:') : text.includes('求值失败:'))) {
        explainOk = false;
        explainDetail = `${s.id}/${subj}`;
      }
    }
  }
  check(`${name} explainResult 覆盖全部结果 Subject`, explainOk, explainDetail);

  // REPORT.md 与生成结果一致（确定性输出）
  const reportAbs = path.join(__dirname, name, 'REPORT.md');
  const md = reportMarkdown(report);
  const existing = fs.existsSync(reportAbs) ? fs.readFileSync(reportAbs, 'utf8') : null;
  check(`${name} REPORT.md 已生成且与当前结果一致`, existing === md,
    existing === null ? '缺少 REPORT.md（运行 run.js --write）' : 'REPORT.md 过期（运行 run.js --write）');
  check(`${name} 报告无绝对路径/时间戳`, !md.includes(ROOT) && !/\d{4}-\d{2}-\d{2}T\d{2}:/.test(md));

  // 确定性：重跑两次结果逐字节一致
  const again = runPattern(name);
  check(`${name} 重跑确定性（指纹与报告一致）`,
    again.report.projection.fingerprint === report.projection.fingerprint
      && JSON.stringify(again.report.scenarios) === JSON.stringify(report.scenarios));
}

// ---------- [2] 静态检查器接入负例 ----------
console.log('\n[2] 静态检查器接入负例（negative/cases.json）');
const NEG = readJson(path.join(__dirname, 'negative', 'cases.json'));
for (const nc of NEG.cases) {
  const base = baseData[nc.pattern];
  if (!check(`${nc.name} 基例存在（${nc.pattern}）`, Boolean(base))) continue;
  const annotations = mergeDeep(clone(base.annFile.rules), nc.patch);
  const rb = projectModel(base.result.model, { annotations });
  const st = checkRulebase(rb);
  const codes = st.diagnostics.map(d => d.code);
  check(`${nc.name} 静态拒绝`, st.ok === false && st.diagnostics.length > 0);
  check(`${nc.name} 诊断含 ${nc.expectCodes.join(',')}`, nc.expectCodes.every(c => codes.includes(c)), `codes=${codes.join(',')}`);
  // 基例未受 patch 污染
  check(`${nc.name} 不污染基例`, base.result.report.staticCheck.ok === true
    && checkRulebase(projectModel(base.result.model, { annotations: base.annFile.rules })).ok === true);
}

// ---------- [3] 隐含约定检查项（W_PATTERN_*） ----------
console.log('\n[3] 隐含约定检查项（W_PATTERN_* 告警，非错误码）');
const attr = baseData.attribute;
const attrAnns = attr.annFile.rules;
const attrScenarios = attr.scenarioFile;

// (a) mul 来源缺显式 factor/ratio+scale
{
  const bad = clone(attrScenarios);
  bad.scenarios[0].instances[2] = { ruleId: 'main.PctMod', sourceRef: 'p1', value: 1.5 };
  const out = lintPattern({
    rb: attr.result.rb, annotations: attrAnns, scenarios: bad,
    systemSource: attr.systemSource, outcomes: attr.result.outcomes,
  });
  check('W_PATTERN_MUL_EXPLICIT 可触发', out.warnings.some(w => w.code === 'W_PATTERN_MUL_EXPLICIT'), JSON.stringify(out.warnings));
}
// (b) add 与 mul 分相倒置（mul tier 1 < add tier 2）
{
  const anns = clone(attrAnns);
  anns['main.EffectiveAtk'].composition.tier = 2;
  anns['main.RageAtk'].composition.tier = 2;
  const rb = projectModel(attr.result.model, { annotations: anns });
  const st = checkRulebase(rb);
  check('W_PATTERN_PIPELINE_ORDER 场景本身静态合法', st.ok, JSON.stringify(st.diagnostics));
  const out = lintPattern({
    rb, annotations: anns, scenarios: attrScenarios,
    systemSource: attr.systemSource, outcomes: attr.result.outcomes,
  });
  check('W_PATTERN_PIPELINE_ORDER 可触发', out.warnings.some(w => w.code === 'W_PATTERN_PIPELINE_ORDER'), JSON.stringify(out.warnings));
}
// (c) override 未显式声明 tie_break
{
  const anns = clone(attrAnns);
  anns['main.OverrideMod'].composition.tie_break = null;
  const out = lintPattern({
    rb: attr.result.rb, annotations: anns, scenarios: attrScenarios,
    systemSource: attr.systemSource, outcomes: attr.result.outcomes,
  });
  check('W_PATTERN_OVERRIDE_TIE 可触发', out.warnings.some(w => w.code === 'W_PATTERN_OVERRIDE_TIE'), JSON.stringify(out.warnings));
}
// (d) 缺少空集场景证据
{
  const out = lintPattern({
    rb: attr.result.rb, annotations: attrAnns, scenarios: attrScenarios,
    systemSource: attr.systemSource, outcomes: [],
  });
  check('W_PATTERN_EMPTY_SET 可触发', out.warnings.some(w => w.code === 'W_PATTERN_EMPTY_SET'), JSON.stringify(out.warnings));
}
// (e) 0.1 源文本出现 10000 百分比约定
{
  const out = lintPattern({
    rb: attr.result.rb, annotations: attrAnns, scenarios: attrScenarios,
    systemSource: attr.systemSource + '\n# atk = base * pct / 10000\n',
    outcomes: attr.result.outcomes,
  });
  check('W_PATTERN_SCALE_LITERAL 可触发', out.warnings.some(w => w.code === 'W_PATTERN_SCALE_LITERAL'), JSON.stringify(out.warnings));
}

// ---------- [4] 模式库模板 ----------
console.log('\n[4] 模式库模板 _template');
{
  const v = validateByCli('_template');
  check('_template 0.1 validate 通过', v.status === 0 && v.valid && Array.isArray(v.diagnostics) && v.diagnostics.length === 0,
    `status=${v.status} valid=${v.valid} diag=${JSON.stringify(v.diagnostics)}`);
  const r = runPattern('_template');
  check('_template 静态检查 0 诊断', r.report.staticCheck.ok, JSON.stringify(r.report.staticCheck.diagnostics));
  check('_template 场景数=2 且全部 PASS', r.report.scenarios.length === 2 && r.report.scenarios.every(s => s.ok),
    r.report.scenarios.map(s => s.id + ':' + s.failures.join('|')).join('; '));
  check('_template 隐含约定 0 告警', r.report.conventions.ok, JSON.stringify(r.report.conventions.warnings));
  check('_template 总判定 PASS', r.report.pass === true);
}

// ---------- [5] 既有探针保持 ----------
console.log('\n[5] 既有探针保持');
{
  const cases = [
    { name: 'P-3 rule-model 92/92', args: ['prototypes/rule-model/probe.js'], re: /RULE-MODEL PROBE PASS checks=92 failed=0/ },
    { name: 'P-4/P-5 eval 107/107', args: ['prototypes/rule-model/eval-probe.js'], re: /RULE-EVAL PROBE PASS checks=107 failed=0/ },
    { name: 'F-5 comparison 33/33', args: ['docs/archive/superseded/2026-12-30/research/comparison/run.js'], re: /COMPARISON-HARNESS PASS implementations=3 vectors=11 checks=33 failed=0/ },
  ];
  for (const c of cases) {
    const r = spawnSync(process.execPath, c.args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const out = (r.stdout || '') + (r.stderr || '');
    check(`${c.name} 保持`, r.status === 0 && c.re.test(out), out.split(/\r?\n/).filter(Boolean).slice(-2).join(' | '));
  }
}

console.log(`\nRULE-PATTERNS PROBE PASS checks=${checks} failed=${failed}`);
if (failed) process.exitCode = 1;
