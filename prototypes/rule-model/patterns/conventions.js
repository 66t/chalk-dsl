'use strict';
/**
 * 模式库隐含约定检查项（advisory warnings · 仅模式库侧）
 *
 * 对齐 ADR-0024 决定 1.3：把 0.1 手工编排中的隐含约定（/10000、空集兜底、先加后乘、
 * priority 唯一性等）登记为**模式库文档与检查项**，而不是语言承诺。
 *
 * 边界：
 * - 这里只产出 `W_PATTERN_*` 告警，**不是错误码**：不写入 17 号提案码、不写入 0.1 的 104 码、
 *   不改变 checkRulebase 的诊断；装载期/求值期的确定性仍由 checkRulebase 与 evaluate 判定。
 * - 告警确定性排序，不依赖遍历顺序。
 */

const WARNINGS = [
  'W_PATTERN_MUL_EXPLICIT',
  'W_PATTERN_PIPELINE_ORDER',
  'W_PATTERN_OVERRIDE_TIE',
  'W_PATTERN_EMPTY_SET',
  'W_PATTERN_SCALE_LITERAL',
];

function sortedWarnings(set) {
  return set.slice().sort((a, b) => (
    a.code < b.code ? -1 : a.code > b.code ? 1
      : String(a.ruleId || '') < String(b.ruleId || '') ? -1 : String(a.ruleId || '') > String(b.ruleId || '') ? 1
        : String(a.message) < String(b.message) ? -1 : String(a.message) > String(b.message) ? 1 : 0));
}

/**
 * @param {object} args
 * @param {object} args.rb           L2 Rulebase（projectModel 产物）
 * @param {object} args.annotations  sidecar 原始 rules 映射（用于判断 tie_break 是否显式声明）
 * @param {object} args.scenarios    scenarios.json 内容
 * @param {string} [args.systemSource] system.chalk 原文
 * @param {Array} [args.outcomes]    [{ id, res }] 场景求值结果（用于空集证据检查）
 */
function lintPattern(args) {
  const rb = args.rb;
  const annotations = args.annotations || {};
  const scenarios = (args.scenarios && args.scenarios.scenarios) || [];
  const systemSource = args.systemSource || '';
  const outcomes = args.outcomes || [];
  const warnings = [];

  const allRules = [];
  for (const p of rb.pages || []) for (const r of p.rules || []) allRules.push(r);
  const ruleById = new Map(allRules.map(r => [r.id, r]));

  // ---- W_PATTERN_MUL_EXPLICIT：mul 来源必须显式 factor 或 ratio+scale（不得用裸 value 充当比例）----
  const checkMul = (sc, inst, kind) => {
    const rule = ruleById.get(inst.ruleId);
    if (!rule || rule.meaning.kind !== 'MODIFY' || rule.composition.policy !== 'mul') return;
    const hasFactor = typeof inst.factor === 'number' && Number.isFinite(inst.factor);
    const hasRatio = typeof inst.ratio === 'number' && typeof inst.scale === 'number' && inst.scale !== 0;
    if (!hasFactor && !hasRatio) {
      warnings.push({
        code: 'W_PATTERN_MUL_EXPLICIT',
        ruleId: rule.id,
        message: `场景 ${sc.id} 的 mul 来源 ${kind}${inst.sourceRef === undefined ? '' : '(' + inst.sourceRef + ')'} 缺少显式 factor 或 ratio+scale（不得用裸 value 充当比例/百分数）`,
      });
    }
  };
  for (const sc of scenarios) {
    for (const inst of sc.instances || []) checkMul(sc, inst, 'instance');
    for (const ev of sc.events || []) if (ev.type === 'ATTACH') checkMul(sc, ev, 'event');
  }

  // ---- W_PATTERN_PIPELINE_ORDER：同一 Subject 的 add 与 mul 必须分相且 add 在 mul 之前（先加后乘显式化）----
  const bySubject = new Map();
  for (const r of allRules) {
    if (!r.meaning || r.meaning.kind !== 'MODIFY') continue;
    const sk = `${r.subject.target.kind}:${r.subject.target.key}`;
    if (!bySubject.has(sk)) bySubject.set(sk, { add: [], mul: [] });
    const g = bySubject.get(sk);
    if (r.composition.policy === 'add') g.add.push(r);
    if (r.composition.policy === 'mul') g.mul.push(r);
  }
  for (const sk of Array.from(bySubject.keys()).sort()) {
    const g = bySubject.get(sk);
    if (!g.add.length || !g.mul.length) continue;
    const addMax = Math.max(...g.add.map(r => r.composition.tier));
    const mulMin = Math.min(...g.mul.map(r => r.composition.tier));
    if (!(addMax < mulMin)) {
      warnings.push({
        code: 'W_PATTERN_PIPELINE_ORDER',
        ruleId: g.mul[0].id,
        message: `Subject ${sk} 的 add（最高 tier ${addMax}）与 mul（最低 tier ${mulMin}）未按「先加后乘」分相；如需先乘后加请在模式文档写明`,
      });
    }
  }

  // ---- W_PATTERN_OVERRIDE_TIE：override 必须在 sidecar 显式声明 tie_break（不依赖默认/书写顺序）----
  for (const r of allRules) {
    if (!r.composition || r.composition.policy !== 'override') continue;
    const ann = annotations[r.id] || annotations[r.id.replace(/^main\./, '')] || null;
    const rawTie = ann && ann.composition && Object.prototype.hasOwnProperty.call(ann.composition, 'tie_break')
      ? ann.composition.tie_break : undefined;
    if (rawTie === undefined || rawTie === null) {
      warnings.push({
        code: 'W_PATTERN_OVERRIDE_TIE',
        ruleId: r.id,
        message: 'override 规则未在 sidecar 显式声明 tie_break（error / explicit_rank / deterministic_id 三选一）',
      });
    }
  }

  // ---- W_PATTERN_EMPTY_SET：模式库示例须有至少一个空集场景（无贡献时有效值 = 基础值，不兜底）----
  let emptyEvidence = false;
  for (const o of outcomes) {
    const res = o && o.res;
    if (!res || !res.ok) continue;
    for (const subj of Object.keys(res.results || {})) {
      const r = res.results[subj];
      if (r && Array.isArray(r.contributions) && r.contributions.length === 0
        && r.provenance && r.provenance.base !== null && r.value === r.provenance.base) {
        emptyEvidence = true;
      }
    }
  }
  if (!emptyEvidence) {
    warnings.push({
      code: 'W_PATTERN_EMPTY_SET',
      ruleId: null,
      message: '缺少空集场景证据：须至少一个场景在无贡献时给出「有效值 = 基础值、contributions = 0」（不隐式兜底）',
    });
  }

  // ---- W_PATTERN_SCALE_LITERAL：0.1 源文本不得出现 10000 百分比约定（改用显式 ratio/scale）----
  if (/10000/.test(systemSource)) {
    warnings.push({
      code: 'W_PATTERN_SCALE_LITERAL',
      ruleId: null,
      message: '0.1 源文本出现 10000（/10000 百分比约定）；请改用显式 ratio/scale 字段表达比例',
    });
  }

  const sorted = sortedWarnings(warnings);
  return { ok: sorted.length === 0, warnings: sorted };
}

module.exports = { WARNINGS, lintPattern };
