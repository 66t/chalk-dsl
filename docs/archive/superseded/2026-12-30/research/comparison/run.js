#!/usr/bin/env node
'use strict';

/**
 * F-5 · EXP-0002 对照任务包可复跑校验台（零第三方依赖）。
 *
 * 运行：node docs/archive/superseded/2026-12-30/research/comparison/run.js
 *
 * 对 ORACLE.json 的 11 个固定向量逐一执行 3 个本机可执行实现，断言结果完全一致：
 *   1) chalk02：真实构造 prototypes/rule-model 的 Rulebase 并调用 check/normalizeState/evaluate/explainResult；
 *   2) table-config：JSON 规则表 + 通用 JS 求值器（baselines/table-config/baseline.js）；
 *   3) python-script：Python 3 过程式脚本（baselines/python-script/baseline.py）。
 *
 * 另统计源码行数与静态能力对照（事实计数，不是用户耗时/错误率）；Lua 参考基线因本机无运行时未执行，
 * CHALK 0.1 冻结语义记为「不可直接表达」。详见 TASK-CARD.md 与 README.md。
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const DIR = __dirname;
const ROOT = path.resolve(DIR, '..', '..', '..', '..', '..', '..');
const ORACLE = JSON.parse(fs.readFileSync(path.join(DIR, 'ORACLE.json'), 'utf8'));
const SUBJ = ORACLE.subject;

const { evaluate: evalChalk, explainResult } = require(path.join(ROOT, 'prototypes', 'rule-model', 'eval.js'));
const { checkRulebase } = require(path.join(ROOT, 'prototypes', 'rule-model', 'check.js'));

function makeRule(id, tier, kind, composition) {
  return {
    id,
    page: 'main',
    subject: { target: { kind: 'Attribute', key: 'Hero.atk' } },
    applicability: { when: null, window: 'ALWAYS' },
    meaning: { kind, layer: 'declarative', spec: {} },
    composition: Object.assign({
      policy: 'add', tier, tie_break: null, stacking: 'none',
      refresh: null, ttl: null, lifecycle: 'PERSISTENT', higher_than: null,
    }, composition),
    identity: { version: 1, source: { file: 'comparison', span: null } },
    provenance: { expandChain: [] },
  };
}

function normalizeStackEvents(events) {
  const layers = [];
  for (const ev of events || []) {
    if (ev.op === 'ATTACH') {
      const found = layers.find((l) => l.ref === ev.ref);
      if (found) { found.value = ev.value; found.when = ev.when || null; }
      else layers.push({ ref: ev.ref, value: ev.value, when: ev.when || null });
    } else if (ev.op === 'DETACH') {
      const idx = layers.findIndex((l) => l.ref === ev.ref);
      if (idx >= 0) layers.splice(idx, 1);
    }
  }
  return layers;
}

/** CHALK 0.2 规则模型原型实现：Input → Rulebase/Instance → Result/explainResult。 */
function runChalk02(input) {
  const rules = [
    makeRule('main.Forbid', 0, 'GATE', { policy: 'forbid' }),
    makeRule('main.Flat', 1, 'MODIFY', { policy: 'add' }),
    makeRule('main.Stack', 2, 'MODIFY', { policy: 'add', stacking: 'cap(3)', refresh: 'REFRESH' }),
    makeRule('main.Pct', 3, 'MODIFY', { policy: 'mul' }),
  ];
  const ovTiers = Array.from(new Set((input.override || []).map((o) => o.tier))).sort((a, b) => a - b);
  for (const t of ovTiers) {
    rules.push(makeRule(`main.Override.t${t}`, 10 + t, 'MODIFY',
      { policy: 'override', tie_break: 'error' }));
  }
  const rb = { pages: [{ id: 'main', rules }], edges: [] };
  const staticCheck = checkRulebase(rb);
  if (!staticCheck.ok) {
    throw new Error('CHALK 0.2 规则库静态检查失败: ' + JSON.stringify(staticCheck.diagnostics));
  }

  const instances = [];
  if (input.sealed) instances.push({ ruleId: 'main.Forbid', sourceRef: 'seal', value: input.base });
  for (const s of input.flat || []) {
    instances.push({ ruleId: 'main.Flat', sourceRef: s.ref, value: s.value, when: s.when || null });
  }
  for (const s of normalizeStackEvents(input.stacks)) {
    instances.push({ ruleId: 'main.Stack', sourceRef: s.ref, value: s.value, when: s.when });
  }
  for (const s of input.pct || []) {
    instances.push({
      ruleId: 'main.Pct', sourceRef: s.ref,
      ratio: s.percent, scale: 100, factor: 1 + s.percent / 100, when: s.when || null,
    });
  }
  for (const s of input.override || []) {
    instances.push({
      ruleId: `main.Override.t${s.tier}`, sourceRef: s.ref, value: s.value, when: s.when || null,
    });
  }

  const res = evalChalk(rb, {
    base: { [SUBJ]: input.base },
    context: { hp: input.hp },
    instances,
  });
  const r = res.results && res.results[SUBJ];
  const explain = explainResult(res, SUBJ);
  if (!explain || !explain.includes('基础值') || (res.ok && !explain.includes('有效值'))) {
    throw new Error('explainResult 输出缺失');
  }
  const dedup = (arr) => {
    const seen = new Set();
    return arr.filter((x) => {
      const k = JSON.stringify(x);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  const blocked = dedup((r ? r.blocked : []).map((b) => ({ ref: b.sourceRef, reason: b.reason })))
    .sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0));
  const winners = r ? r.winners.filter((w) => w.reason !== 'forbid').map((w) => w.sourceRef) : [];
  // 规格口径：contributions 仅列真正决定有效值的来源；fail-closed 时无有效贡献。
  const contributions = res.ok ? winners.slice() : [];
  return {
    ok: res.ok,
    value: res.ok && r ? r.value : null,
    codes: res.diagnostics.map((d) => d.code),
    contributions: contributions.sort(),
    winners: winners.sort(),
    blocked,
    explain,
  };
}

function runSubprocess(cmd, args, input) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT, encoding: 'utf8', input: JSON.stringify(input), maxBuffer: 4 * 1024 * 1024,
  });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} 失败 (status=${r.status}): ${(r.stderr || r.stdout || '').slice(0, 800)}`);
  }
  return JSON.parse(r.stdout);
}

function expectedOf(expect) {
  return {
    ok: expect.ok,
    value: expect.ok ? expect.value : null,
    codes: expect.codes || [],
    contributions: expect.contributions.slice().sort(),
    winners: expect.winners.slice().sort(),
    blocked: expect.blocked.slice().sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.reason < b.reason ? -1 : 1)),
  };
}

function pick(out) {
  return {
    ok: out.ok,
    value: out.ok ? out.value : null,
    codes: out.codes || [],
    contributions: (out.contributions || []).slice().sort(),
    winners: (out.winners || []).slice().sort(),
    blocked: (out.blocked || []).slice().sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.reason < b.reason ? -1 : 1)),
  };
}

function countLines(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '').length;
}

function main() {
  const impls = [
    { name: 'chalk02', run: runChalk02 },
    { name: 'table-config', run: (inp) => runSubprocess(process.execPath,
      [path.join(DIR, 'baselines', 'table-config', 'baseline.js')], inp) },
    { name: 'python-script', run: (inp) => runSubprocess('python3',
      [path.join(DIR, 'baselines', 'python-script', 'baseline.py')], inp) },
  ];
  const vectors = ORACLE.vectors;
  let checks = 0;
  const failures = [];
  let explanations = 0;

  for (const v of vectors) {
    const want = expectedOf(v.expect);
    for (const impl of impls) {
      try {
        const out = pick(impl.run(v.input));
        if (JSON.stringify(out) !== JSON.stringify(want)) {
          failures.push(`${v.id}/${impl.name}: actual=${JSON.stringify(out)} want=${JSON.stringify(want)}`);
        } else {
          checks++;
        }
        if (impl.name === 'chalk02') explanations++;
      } catch (e) {
        failures.push(`${v.id}/${impl.name}: ${e && e.message ? e.message : e}`);
      }
    }
  }

  const metrics = {
    chalk02: countLines('prototypes/rule-model/eval.js') + countLines('prototypes/rule-model/check.js') + countLines('prototypes/rule-model/rulebase.js'),
    tableConfig: countLines('docs/archive/superseded/2026-12-30/research/comparison/baselines/table-config/baseline.js') + countLines('docs/archive/superseded/2026-12-30/research/comparison/baselines/table-config/config.json'),
    pythonScript: countLines('docs/archive/superseded/2026-12-30/research/comparison/baselines/python-script/baseline.py'),
    luaReference: countLines('docs/archive/superseded/2026-12-30/research/comparison/baselines/lua/baseline.lua'),
  };
  process.stdout.write(`COMPARISON-METRICS vectors=${vectors.length} implementations=${impls.length} explanations=${explanations} ` +
    `loc(chalk02=${metrics.chalk02},table=${metrics.tableConfig},python=${metrics.pythonScript},lua-ref=${metrics.luaReference}) ` +
    `notExecuted=lua-ref,chalk-01-frozen\n`);
  if (failures.length) {
    process.stdout.write(`COMPARISON-HARNESS FAIL vectors=${vectors.length} checks=${checks} failed=${failures.length}\n`);
    for (const f of failures) process.stdout.write(`  - ${f}\n`);
    process.exit(1);
  }
  process.stdout.write(`COMPARISON-HARNESS PASS implementations=${impls.length} vectors=${vectors.length} checks=${checks} failed=0\n`);
}

main();
