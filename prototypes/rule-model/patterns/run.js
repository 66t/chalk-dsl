#!/usr/bin/env node
'use strict';
/**
 * 0.2 M2 · P-6 后续实现：模式库示例运行器 = 静态检查器接入点
 *
 * 用法：
 *   node prototypes/rule-model/patterns/run.js [attribute|skill|state ...] [--json] [--write]
 *
 * 对每套模式库示例执行：
 *   1) 0.1 `loadModel` 装载（0.1 冻结语法：system.chalk + content.chalkc）；
 *   2) `projectModel` 叠加 sidecar 标注 → L2 Rulebase；
 *   3) `checkRulebase` 静态消歧检查（6 个提案码 + E_SEM_UNDEFINED，仅检查器诊断）；
 *   4) 按 scenarios.json 构造内存 Instance / 生命周期事件 → `evaluate` → `explainResult`；
 *   5) `lintPattern` 隐含约定检查项（W_PATTERN_* 告警，非错误码）。
 *
 * `--write` 把每套示例的检查报告写入同目录 REPORT.md（确定性输出，无时间戳/绝对路径）。
 * 边界：只读原型——不改 0.1 代码/冻结面、不落盘规则制品、不生成执行 IR、不进 run-all 20 项。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const { loadModel, modelSummary } = require(path.join(ROOT, 'src/core/loader'));
const { projectModel, findRule } = require(path.join(__dirname, '..', 'rulebase'));
const { checkRulebase } = require(path.join(__dirname, '..', 'check'));
const { applyEvents, evaluate, explainResult } = require(path.join(__dirname, '..', 'eval'));
const { lintPattern } = require('./conventions');

const PATTERNS = ['attribute', 'skill', 'state'];

function rel(abs) {
  return path.relative(ROOT, abs).split(path.sep).join('/');
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** 执行单个场景：可选生命周期事件 → 求值 → 生成各 Subject 的来源解释。 */
function executeScenario(rb, sc) {
  let state = {
    base: sc.base || {},
    context: sc.context || {},
    instances: sc.instances || [],
  };
  let eventInfo = null;
  if (Array.isArray(sc.events)) {
    const applied = applyEvents(rb, state, sc.events);
    eventInfo = {
      invalidated: applied.invalidated.slice(),
      chain: applied.chain.slice(),
      affected: applied.affected.slice(),
      subjects: applied.subjects.slice(),
      diagnostics: applied.diagnostics.slice(),
    };
    state = applied.state;
  }
  const res = evaluate(rb, state);
  const subjectKeys = Object.keys(res.results || {}).sort();
  const explains = {};
  for (const subj of subjectKeys) explains[subj] = explainResult(res, subj);
  return { res, eventInfo, explains };
}

function sameArray(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
function sortedUnique(arr) {
  return Array.from(new Set(arr)).sort();
}

/** 断言场景结果；返回失败描述列表（空 = 通过）。 */
function checkScenario(rb, sc, out) {
  const failures = [];
  const res = out.res;
  const exp = sc.expect || {};

  if (out.eventInfo && out.eventInfo.diagnostics.length) {
    failures.push(`事件诊断非空: ${JSON.stringify(out.eventInfo.diagnostics)}`);
  }
  if (Array.isArray(sc.expectInvalidated)) {
    const inv = out.eventInfo ? out.eventInfo.invalidated : [];
    for (const need of sc.expectInvalidated) {
      if (!inv.includes(need)) failures.push(`invalidated 缺少 ${need}（实际 ${inv.join(', ')}）`);
    }
  }

  if (typeof exp.ok === 'boolean' && res.ok !== exp.ok) {
    failures.push(`ok=${res.ok}，期望 ${exp.ok}（diagnostics=${JSON.stringify(res.diagnostics)}）`);
  }
  if (Array.isArray(exp.codes)) {
    const codes = res.diagnostics.map(d => d.code);
    for (const c of exp.codes) if (!codes.includes(c)) failures.push(`缺少诊断码 ${c}（实际 ${codes.join(',') || '无'}）`);
    if (exp.codes.length === 0 && res.diagnostics.length) {
      failures.push(`期望无诊断，实际 ${JSON.stringify(res.diagnostics)}`);
    }
  }

  const bySubject = exp.bySubject || {};
  for (const subj of Object.keys(bySubject)) {
    const want = bySubject[subj];
    const r = res.results && res.results[subj];
    if (!r) { failures.push(`${subj}: 无结果`); continue; }
    if (want.value !== undefined && r.value !== want.value) {
      failures.push(`${subj}: value=${JSON.stringify(r.value)}，期望 ${JSON.stringify(want.value)}`);
    }
    if (want.contributions !== undefined && r.contributions.length !== want.contributions) {
      failures.push(`${subj}: contributions=${r.contributions.length}，期望 ${want.contributions}`);
    }
    if (want.winners !== undefined && r.winners.length !== want.winners) {
      failures.push(`${subj}: winners=${r.winners.length}，期望 ${want.winners}`);
    }
    if (want.blocked !== undefined && r.blocked.length !== want.blocked) {
      failures.push(`${subj}: blocked=${r.blocked.length}，期望 ${want.blocked}`);
    }
    if (want.blockedReasons !== undefined) {
      const got = r.blocked.map(b => b.reason).sort();
      const expReasons = want.blockedReasons.slice().sort();
      if (!sameArray(got, expReasons)) {
        failures.push(`${subj}: blockedReasons=${JSON.stringify(got)}，期望 ${JSON.stringify(expReasons)}`);
      }
    }
    if (want.winnerRules !== undefined) {
      const got = sortedUnique(r.winners.map(w => w.ruleId));
      const expRules = sortedUnique(want.winnerRules);
      if (!sameArray(got, expRules)) {
        failures.push(`${subj}: winnerRules=${JSON.stringify(got)}，期望 ${JSON.stringify(expRules)}`);
      }
    }
  }

  const contains = exp.explainContains || {};
  for (const subj of Object.keys(contains)) {
    const text = out.explains[subj];
    if (!text) { failures.push(`${subj}: 无解释文本`); continue; }
    for (const phrase of contains[subj]) {
      if (!text.includes(phrase)) failures.push(`${subj}: 解释缺少「${phrase}」`);
    }
  }
  const notContains = exp.explainNotContains || {};
  for (const subj of Object.keys(notContains)) {
    const text = out.explains[subj] || '';
    for (const phrase of notContains[subj]) {
      if (text.includes(phrase)) failures.push(`${subj}: 解释不应包含「${phrase}」`);
    }
  }
  return failures;
}

function collectRules(rb) {
  const rules = [];
  for (const p of rb.pages) for (const r of p.rules) rules.push(r);
  rules.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return rules;
}

/** 运行一套模式库示例 → report（纯数据）+ 内部对象。 */
function runPattern(name) {
  const dir = path.join(__dirname, name);
  const systemAbs = path.join(dir, 'system.chalk');
  const contentAbs = path.join(dir, 'content.chalkc');
  const annAbs = path.join(dir, 'annotations.json');
  const scAbs = path.join(dir, 'scenarios.json');

  const systemSource = fs.readFileSync(systemAbs, 'utf8');
  const contentSource = fs.existsSync(contentAbs) ? fs.readFileSync(contentAbs, 'utf8') : null;
  const model = loadModel({
    systemFile: rel(systemAbs),
    systemSource,
    contentFile: contentSource === null ? undefined : rel(contentAbs),
    contentSource: contentSource === null ? undefined : contentSource,
  });
  const annFile = readJson(annAbs);
  const scenarioFile = readJson(scAbs);
  const rb = projectModel(model, { annotations: annFile.rules });
  const staticCheck = checkRulebase(rb);

  const outcomes = [];
  const scenarios = [];
  for (const sc of scenarioFile.scenarios) {
    const out = executeScenario(rb, sc);
    outcomes.push({ id: sc.id, res: out.res });
    const failures = checkScenario(rb, sc, out);
    const bySubject = {};
    for (const subj of Object.keys(out.res.results || {}).sort()) {
      const r = out.res.results[subj];
      bySubject[subj] = {
        value: r.value === undefined ? null : r.value,
        contributions: r.contributions.length,
        winners: r.winners.length,
        blocked: r.blocked.length,
        blockedReasons: r.blocked.map(b => b.reason).sort(),
        sources: r.provenance.sources.length,
      };
    }
    scenarios.push({
      id: sc.id,
      title: sc.title,
      ok: failures.length === 0,
      failures,
      eventInfo: out.eventInfo,
      evaluation: {
        ok: out.res.ok,
        codes: out.res.diagnostics.map(d => d.code),
        diagnostics: out.res.diagnostics,
        bySubject,
      },
      explains: out.explains,
    });
  }

  const conventions = lintPattern({
    rb,
    annotations: annFile.rules,
    scenarios: scenarioFile,
    systemSource,
    outcomes,
  });

  const rules = collectRules(rb);
  const report = {
    name,
    title: scenarioFile.title || name,
    summary: scenarioFile.summary || '',
    files: {
      system: rel(systemAbs),
      content: contentSource === null ? null : rel(contentAbs),
      annotations: rel(annAbs),
      scenarios: rel(scAbs),
    },
    model: modelSummary(model),
    projection: {
      pages: rb.pages.map(p => p.name),
      rules: rules.length,
      edges: rb.edges.length,
      subjects: rb.subjects.map(s => ({ key: s.key, rules: s.rules.slice() })),
      fingerprint: rb.fingerprint,
      pageFingerprints: rb.pages.map(p => ({ name: p.name, fingerprint: p.fingerprint })),
      rules: rules.map(r => ({
        id: r.id,
        decl: r.origin.decl,
        kind: r.meaning.kind,
        policy: r.composition.policy,
        tier: r.composition.tier,
        stacking: r.composition.stacking,
        refresh: r.composition.refresh,
        lifecycle: r.composition.lifecycle,
        ttl: r.composition.ttl,
        tieBreak: r.composition.tie_break,
        rank: r.composition.rank,
        when: r.applicability.when,
        subject: `${r.subject.target.kind}:${r.subject.target.key}`,
        provenance: r.provenance,
      })),
    },
    staticCheck,
    scenarios,
    conventions,
    pass: staticCheck.ok && scenarios.every(s => s.ok) && conventions.ok,
  };
  return { report, rb, model, outcomes };
}

/** 生成确定性的 REPORT.md（无时间戳/绝对路径）。 */
function reportMarkdown(report) {
  const L = [];
  L.push(`# 模式库示例检查报告 · ${report.name} — ${report.title}`);
  L.push('');
  L.push('> 由 `node prototypes/rule-model/patterns/run.js --write` 生成；确定性输出，请勿手改。');
  L.push('> 0.1 冻结语法（R1–R4 子集）+ L1 sidecar 标注 → L2 Rulebase → `checkRulebase` → `evaluate` → `explainResult`；不落盘、非执行 IR、不改 0.1 冻结面。');
  L.push('');
  L.push(report.summary);
  L.push('');
  L.push('## 0. 文件');
  L.push('');
  L.push('| 文件 | 路径 |');
  L.push('|---|---|');
  L.push(`| 0.1 系统 | \`${report.files.system}\` |`);
  L.push(`| 内容包 | \`${report.files.content}\` |`);
  L.push(`| L1 sidecar 标注 | \`${report.files.annotations}\` |`);
  L.push(`| 内存 Instance / 事件场景 | \`${report.files.scenarios}\` |`);
  L.push('');
  L.push('## 1. 0.1 声明与 L2 投影');
  L.push('');
  L.push(`- 0.1 模型：表 ${report.model.tables.static} 静态 / ${report.model.tables.save} 存档，规则关系 ${report.model.ruleRelations}，视图 ${report.model.views}，约束 ${report.model.constraints}，操作 ${report.model.operations}，命令 ${report.model.commands}；内容包 ${report.model.contentPack ? report.model.contentPack.name + ' v' + report.model.contentPack.version : '无'}`);
  L.push(`- L2 投影：Page ${report.projection.pages.join(', ')}；Rule ${report.projection.rules.length} 条；RelationEdge ${report.projection.edges} 条；Rulebase 指纹 \`${report.projection.fingerprint}\``);
  L.push('');
  L.push('| RuleId | 0.1 声明 | kind | policy | tier | stacking | refresh | lifecycle | tie_break / rank | Subject |');
  L.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const r of report.projection.rules) {
    const tie = r.tieBreak === null && r.rank === null ? '—'
      : `${r.tieBreak === null ? '—' : r.tieBreak}${r.rank === null ? '' : ' / ' + r.rank}`;
    L.push(`| \`${r.id}\` | ${r.decl} | ${r.kind} | ${r.policy === null ? '—' : r.policy} | ${r.tier} | ${r.stacking}${r.ttl === null ? '' : ', ttl=' + r.ttl} | ${r.refresh === null ? '—' : r.refresh} | ${r.lifecycle} | ${tie} | \`${r.subject}\` |`);
  }
  L.push('');
  L.push('## 2. 静态检查（`checkRulebase`）');
  L.push('');
  if (report.staticCheck.ok) {
    L.push('**PASS** — 0 条诊断（kind↔policy、同 Subject 同 tier 单一 policy、override 并列、tier 无环、叠层、生命周期、RuleId 唯一、RelationEdge 完整性）。');
  } else {
    L.push(`**FAIL** — ${report.staticCheck.diagnostics.length} 条诊断：`);
    L.push('');
    L.push('| code | ruleId | message |');
    L.push('|---|---|---|');
    for (const d of report.staticCheck.diagnostics) {
      L.push(`| ${d.code} | \`${d.ruleId || '—'}\` | ${d.message} |`);
    }
  }
  L.push('');
  L.push('## 3. 场景求值与来源解释（`evaluate` / `explainResult`）');
  L.push('');
  for (const s of report.scenarios) {
    L.push(`### ${s.id} — ${s.title}`);
    L.push('');
    L.push(`- 结果：${s.ok ? 'PASS' : 'FAIL'}（ok=${s.evaluation.ok}${s.evaluation.codes.length ? '，codes=' + s.evaluation.codes.join(',') : ''}）`);
    for (const subj of Object.keys(s.evaluation.bySubject)) {
      const b = s.evaluation.bySubject[subj];
      L.push(`- \`${subj}\`：value=${JSON.stringify(b.value)}，contributions=${b.contributions}，winners=${b.winners}，blocked=${b.blocked}${b.blockedReasons.length ? '（' + b.blockedReasons.join(', ') + '）' : ''}`);
    }
    if (s.eventInfo) {
      L.push(`- 事件失效传播：invalidated=[${s.eventInfo.invalidated.join(', ')}]；affected=${s.eventInfo.affected.length}；chain=${s.eventInfo.chain.length}`);
    }
    if (s.failures.length) {
      L.push(`- 断言失败：${s.failures.join('；')}`);
    }
    L.push('');
    for (const subj of Object.keys(s.explains)) {
      L.push('```text');
      L.push(s.explains[subj]);
      L.push('```');
      L.push('');
    }
  }
  L.push('## 4. 隐含约定检查项（模式库告警，非错误码）');
  L.push('');
  if (report.conventions.ok) {
    L.push('**PASS** — 0 条告警（mul 显式 factor/ratio+scale；add→mul 分相；override 显式 tie_break；空集证据；无 10000 约定）。');
  } else {
    L.push(`**WARN** — ${report.conventions.warnings.length} 条告警：`);
    L.push('');
    for (const w of report.conventions.warnings) {
      L.push(`- \`${w.code}\`${w.ruleId ? ' `' + w.ruleId + '`' : ''}：${w.message}`);
    }
  }
  L.push('');
  return L.join('\n');
}

function main() {
  const argv = process.argv.slice(2);
  const flags = new Set(argv.filter(a => a.startsWith('--')));
  const names = argv.filter(a => !a.startsWith('--'));
  if (flags.has('--help')) {
    console.log('用法: node prototypes/rule-model/patterns/run.js [attribute|skill|state ...] [--json] [--write]');
    console.log('  --json   输出机器可读报告（纯数据）');
    console.log('  --write  把每套示例的 REPORT.md 写入同目录（确定性输出）');
    return 0;
  }
  const list = names.length ? names : PATTERNS;
  for (const n of list) {
    if (!PATTERNS.includes(n) && !fs.existsSync(path.join(__dirname, n, 'system.chalk'))) {
      console.error(`未知模式: ${n}（可选: ${PATTERNS.join(', ')}）`);
      return 2;
    }
  }

  let failed = 0;
  let totalScenarios = 0;
  let totalWarnings = 0;
  const reports = [];
  for (const name of list) {
    let result;
    try {
      result = runPattern(name);
    } catch (e) {
      failed++;
      console.error(`[${name}] 运行失败: ${e && e.stack ? e.stack : e}`);
      continue;
    }
    const { report } = result;
    reports.push(report);
    totalScenarios += report.scenarios.length;
    totalWarnings += report.conventions.warnings.length;
    if (!report.pass) failed++;
    if (flags.has('--write')) {
      fs.writeFileSync(path.join(__dirname, name, 'REPORT.md'), reportMarkdown(report), 'utf8');
    }
    if (!flags.has('--json')) {
      const sPass = report.scenarios.filter(s => s.ok).length;
      console.log(`[${name}] ${report.title}：static=${report.staticCheck.ok ? 'PASS' : 'FAIL'} ` +
        `scenarios=${sPass}/${report.scenarios.length} conventions=${report.conventions.ok ? 'PASS' : 'WARN(' + report.conventions.warnings.length + ')'}`);
      for (const s of report.scenarios) {
        if (!s.ok) console.log(`  FAIL ${s.id}: ${s.failures.join('；')}`);
      }
      for (const w of report.conventions.warnings) console.log(`  WARN ${w.code} ${w.ruleId || ''}: ${w.message}`);
    }
  }
  if (flags.has('--json')) {
    process.stdout.write(JSON.stringify(reports, null, 2) + '\n');
  } else {
    console.log(`RULE-PATTERNS RUN patterns=${reports.length} scenarios=${totalScenarios} warnings=${totalWarnings} failed=${failed}`);
  }
  return failed ? 1 : 0;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  PATTERNS, runPattern, executeScenario, checkScenario, reportMarkdown,
};
