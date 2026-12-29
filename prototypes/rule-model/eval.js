'use strict';
/**
 * CHALK 0.2 · M1 · P-4 / P-5：在 L2 Rule 数据结构上做最小组合求值与来源解释（原型）
 *
 * 输入：P-3 的 Rulebase（Definition）+ 内存 Instance 事件/状态；
 * 输出：Result { value, contributions[], winners[], blocked[], provenance }；
 * 另提供 explainResult() 给 P-5 的可读解释。
 *
 * 权威口径：docs/research/16-RULE-DATA-MODEL.md v1 §5（组合代数）/§6（三层）；
 *           docs/research/17-RULE-STATIC-DISAMBIGUATION.md §2（A1–A24）/§4（求值期 fail-closed）。
 * 边界：纯只读内存原型——不改 src/、不落盘、不生成执行 IR、不进 0.1 的 104 错误码与 run-all 20 项。
 * 诊断码复用 17 号 §6.1 的提案码（E_POLICY_CONFLICT / E_OVERRIDE_TIE / E_STACKING_CONFLICT /
 * E_LIFECYCLE_INVALID）+ 0.1 既有 E_INVARIANT / E_SEM_UNDEFINED。
 */
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { canonicalStringify, checksumOf } = require(path.join(ROOT, 'src/core/canonical'));
const { checkRulebase } = require('./check');
const { subjectKeyOf, findRule } = require('./rulebase');

const ACTIVE_STATES = ['ACTIVE', 'ATTACHED'];
const INACTIVE_STATES = ['DETACHED', 'EXPIRED'];
const WHEN_OPS = new Set(['<', '<=', '>', '>=', '=', '==', '<>', '!=', 'in']);
const PROPAGATE_EDGES = new Set(['depends_on', 'derives', 'modifies']);

function clean(v) {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v).sort()) {
      if (v[k] === undefined) continue;
      out[k] = clean(v[k]);
    }
    return out;
  }
  return v;
}
function canon(v) {
  return canonicalStringify(clean(v));
}
function cmp(a, b) {
  const sa = canon(a), sb = canon(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}
function sortStable(arr) {
  return arr.slice().sort(cmp);
}
function provOfInst(inst, rule) {
  const p = inst.provenance || (rule && rule.provenance) || {};
  return {
    file: p.file === undefined ? null : p.file,
    line: p.line === undefined ? null : p.line,
    col: p.col === undefined ? null : p.col,
    expandChain: Array.isArray(p.expandChain) ? p.expandChain.slice() : [],
  };
}
function stackCap(comp) {
  const m = /^cap\([1-9][0-9]*\)$/.exec(String(comp.stacking || 'none'));
  return m ? Number(m[0].slice(4, -1)) : null;
}

/** 将原始 input 规范化为确定顺序的 Instance 模型；不修改入参。 */
function normalizeState(rb, spec) {
  spec = spec || {};
  const base = {};
  for (const k of Object.keys(spec.base || {}).sort()) {
    const v = spec.base[k];
    if (v !== undefined) base[k] = v;
  }
  const context = clean(spec.context || {});
  const instances = [];
  const diagnostics = [];
  const raw = Array.isArray(spec.instances) ? spec.instances : [];
  for (const item of raw) {
    const rule = findRule(rb, item.ruleId);
    if (!rule) {
      diagnostics.push({
        code: 'E_SEM_UNDEFINED', severity: 'error', ruleId: item.ruleId || null,
        message: `Instance 引用未定义 RuleId: ${item.ruleId}`,
      });
      continue;
    }
    if (rule.meaning.layer === 'operational') {
      diagnostics.push({
        code: 'E_POLICY_CONFLICT', severity: 'error', ruleId: rule.id,
        message: `EFFECT（operational）不产生 Instance: ${rule.id}`,
      });
      continue;
    }
    const subject = item.subject || subjectKeyOf(rule);
    if (subject !== subjectKeyOf(rule)) {
      diagnostics.push({
        code: 'E_POLICY_CONFLICT', severity: 'error', ruleId: rule.id,
        message: `Instance.subject=${subject} 与 Rule.subject=${subjectKeyOf(rule)} 不一致`,
      });
      continue;
    }
    const lifecycleState = item.lifecycleState || 'ACTIVE';
    if (!ACTIVE_STATES.includes(lifecycleState) && !INACTIVE_STATES.includes(lifecycleState)) {
      diagnostics.push({
        code: 'E_LIFECYCLE_INVALID', severity: 'error', ruleId: rule.id,
        message: `Instance.lifecycleState 非法: ${lifecycleState}`,
      });
      continue;
    }
    const stacks = item.stacks === undefined ? 1 : item.stacks;
    if (!Number.isInteger(stacks) || stacks < 1) {
      diagnostics.push({
        code: 'E_STACKING_CONFLICT', severity: 'error', ruleId: rule.id,
        message: `Instance.stacks 必须为正整数: ${stacks}`,
      });
      continue;
    }
    instances.push(clean({
      ruleId: rule.id,
      subject,
      sourceRef: item.sourceRef === undefined ? null : String(item.sourceRef),
      value: item.value === undefined ? null : item.value,
      factor: item.factor === undefined ? null : item.factor,
      ratio: item.ratio === undefined ? null : item.ratio,
      scale: item.scale === undefined ? null : item.scale,
      stacks,
      lifecycleState,
      when: item.when === undefined ? null : item.when,
      rank: item.rank === undefined ? null : item.rank,
      params: clean(item.params || {}),
      provenance: provOfInst(item, rule),
    }));
  }
  return { base, context, instances: sortStable(instances), diagnostics };
}

/** 求值期一次求 when（SD-09）：常量折叠或基于固定 context 的声明式谓词。 */
function evalWhen(when, context, ruleId) {
  if (when === null || when === undefined || when === true) return { ok: true, value: true, diagnostics: [] };
  if (when === false) return { ok: true, value: false, diagnostics: [] };
  if (typeof when === 'object' && !Array.isArray(when)) {
    if (Array.isArray(when.all)) {
      const ds = [];
      let val = true;
      for (const c of when.all) {
        const r = evalWhen(c, context, ruleId);
        ds.push(...r.diagnostics);
        if (!r.value) val = false;
      }
      return { ok: ds.length === 0, value: val, diagnostics: ds };
    }
    if (Array.isArray(when.any)) {
      const ds = [];
      let val = false;
      for (const c of when.any) {
        const r = evalWhen(c, context, ruleId);
        ds.push(...r.diagnostics);
        if (r.value) val = true;
      }
      return { ok: ds.length === 0, value: val, diagnostics: ds };
    }
    if (when.not !== undefined) {
      const r = evalWhen(when.not, context, ruleId);
      return { ok: r.ok, value: !r.value, diagnostics: r.diagnostics };
    }
    if (typeof when.op === 'string' && WHEN_OPS.has(when.op)) {
      const key = when.var !== undefined ? when.var : when.path;
      let left = context;
      if (typeof key === 'string') {
        for (const seg of key.split('.')) {
          if (left && Object.prototype.hasOwnProperty.call(left, seg)) left = left[seg];
          else {
            return {
              ok: false, value: false,
              diagnostics: [{ code: 'E_SEM_UNDEFINED', severity: 'error', ruleId, message: `when 引用未绑定变量: ${key}` }],
            };
          }
        }
      } else if (key === undefined) {
        return {
          ok: false, value: false,
          diagnostics: [{ code: 'E_SEM_UNDEFINED', severity: 'error', ruleId, message: 'when 谓词缺少 var/path' }],
        };
      }
      const right = when.value;
      let value = false;
      switch (when.op) {
        case '<': value = left < right; break;
        case '<=': value = left <= right; break;
        case '>': value = left > right; break;
        case '>=': value = left >= right; break;
        case '=': case '==': value = left === right; break;
        case '<>': case '!=': value = left !== right; break;
        case 'in': value = Array.isArray(right) && right.includes(left); break;
      }
      return { ok: true, value, diagnostics: [] };
    }
  }
  return {
    ok: false, value: false,
    diagnostics: [{ code: 'E_SEM_UNDEFINED', severity: 'error', ruleId, message: `when 谓词不支持: ${canon(when)}` }],
  };
}

/** ATTACH / DETACH / EXPIRE 事件 → 新 Instance 状态 + 沿 RelationEdge 的失效传播。 */
function applyEvents(rb, state, events) {
  const next = normalizeState(rb, state);
  const list = next.instances.slice();
  const invalidated = new Set();
  const chainMap = new Map();
  const edgeList = Array.isArray(rb.edges) ? rb.edges : [];

  for (const ev of events || []) {
    const rule = findRule(rb, ev.ruleId);
    if (!rule) {
      next.diagnostics.push({
        code: 'E_SEM_UNDEFINED', severity: 'error', ruleId: ev.ruleId || null,
        message: `生命周期事件引用未定义 RuleId: ${ev.ruleId}`,
      });
      continue;
    }
    const subj = subjectKeyOf(rule);
    invalidated.add(rule.id);
    invalidated.add(subj);

    if (ev.type === 'ATTACH') {
      const src = ev.sourceRef === undefined ? null : String(ev.sourceRef);
      const found = list.find(i => i.ruleId === rule.id && i.sourceRef === src && ACTIVE_STATES.includes(i.lifecycleState));
      if (found) found.stacks += ev.stacks === undefined ? 1 : ev.stacks;
      else {
        list.push(clean({
          ruleId: rule.id, subject: subj, sourceRef: src,
          value: ev.value === undefined ? null : ev.value,
          factor: ev.factor === undefined ? null : ev.factor,
          ratio: ev.ratio === undefined ? null : ev.ratio,
          scale: ev.scale === undefined ? null : ev.scale,
          stacks: ev.stacks === undefined ? 1 : ev.stacks,
          lifecycleState: 'ACTIVE', when: ev.when === undefined ? null : ev.when,
          rank: ev.rank === undefined ? null : ev.rank, params: clean(ev.params || {}),
          provenance: provOfInst(ev, rule),
        }));
      }
    } else if (ev.type === 'DETACH' || ev.type === 'EXPIRE') {
      const targetState = ev.type === 'DETACH' ? 'DETACHED' : 'EXPIRED';
      const src = ev.sourceRef === undefined ? null : String(ev.sourceRef);
      let hit = false;
      for (const i of list) {
        if (i.ruleId !== rule.id || !ACTIVE_STATES.includes(i.lifecycleState)) continue;
        if (ev.sourceRef !== undefined && i.sourceRef !== src) continue;
        i.lifecycleState = targetState;
        hit = true;
      }
      if (!hit) {
        next.diagnostics.push({
          code: ev.type === 'DETACH' ? 'E_LIFECYCLE_INVALID' : 'E_LIFECYCLE_INVALID',
          severity: 'error', ruleId: rule.id,
          message: `${ev.type} 无对应激活实例: ${rule.id}${ev.sourceRef === undefined ? '' : ' / ' + src}`,
        });
      }
    } else {
      next.diagnostics.push({
        code: 'E_LIFECYCLE_INVALID', severity: 'error', ruleId: rule.id,
        message: `未知生命周期事件: ${ev.type}`,
      });
      continue;
    }

    // 失效传播：depends_on 反向、derives 正向、modifies 双向（16 号 §5.4）
    const queue = [rule.id, subj, `subject:${subj}`];
    const seen = new Set(queue);
    while (queue.length) {
      const cur = queue.shift();
      for (const e of edgeList) {
        if (!PROPAGATE_EDGES.has(e.edge)) continue;
        let out = null;
        // 失效传播采用保守闭包：depends_on / derives / modifies 双向（与 P-3 impactOf 一致，
        // 并补 depends_on 正向到依赖数据，保证 DETACH 不漏掉需重算的下游规则/操作）。
        if (e.from === cur) out = e.to;
        else if (e.to === cur) out = e.from;
        if (!out) continue;
        chainMap.set(canon(e), e);
        invalidated.add(out);
        if (!seen.has(out)) { seen.add(out); queue.push(out); }
      }
    }
  }

  const chain = sortStable(Array.from(chainMap.values()));
  const affected = Array.from(invalidated).filter(s => !s.startsWith('subject:') && !s.startsWith('?:')).sort();
  const subjects = Array.from(invalidated).filter(s => s.startsWith('subject:')).map(s => s.slice(8)).sort();
  return {
    state: { base: next.base, context: next.context, instances: sortStable(list) },
    invalidated: Array.from(invalidated).sort(),
    chain, affected, subjects,
    diagnostics: next.diagnostics,
  };
}

/** 求值：Definition(rb) + Instance(state) → Result（全部或 fail-closed）。 */
function evaluate(rb, state, opts) {
  opts = opts || {};
  const staticCheck = checkRulebase(rb);
  const diagnostics = staticCheck.diagnostics.slice();
  const norm = normalizeState(rb, state);
  diagnostics.push(...norm.diagnostics);

  const instanceFingerprint = checksumOf({ base: norm.base, context: norm.context, instances: norm.instances });
  const fail = (extra, results) => ({
    ok: false,
    diagnostics: sortStable(diagnostics.concat(extra || [])).filter((d, i, a) =>
      i === a.findIndex(x => canon(x) === canon(d))),
    results: results || {},
    instanceFingerprint,
    resultFingerprint: null,
  });

  if (diagnostics.length) return fail();

  const ruleById = new Map();
  for (const p of rb.pages) for (const r of p.rules) ruleById.set(r.id, r);

  // ---------- 1. 过滤激活实例、一次性求 when、按 stacking 展开贡献层 ----------
  const activeBySubject = new Map();
  const blockedBySubject = new Map();
  const pushBlocked = (subj, entry) => {
    if (!blockedBySubject.has(subj)) blockedBySubject.set(subj, []);
    blockedBySubject.get(subj).push(clean(entry));
  };
  for (const inst of norm.instances) {
    const rule = ruleById.get(inst.ruleId);
    const subj = inst.subject;
    if (INACTIVE_STATES.includes(inst.lifecycleState)) continue; // 移除后无残留贡献（16 §5.4）

    const w = evalWhen(inst.when !== null ? inst.when : rule.applicability.when, norm.context, rule.id);
    if (!w.ok) return fail(w.diagnostics);
    if (!w.value) {
      pushBlocked(subj, { ruleId: rule.id, sourceRef: inst.sourceRef, reason: 'condition', when: clean(inst.when !== null ? inst.when : rule.applicability.when) });
      continue;
    }

    if (!activeBySubject.has(subj)) activeBySubject.set(subj, []);
    activeBySubject.get(subj).push({ inst, rule });
  }

  // 按 (ruleId, sourceRef) 汇总层数，再按 stacking / refresh 决定有效层数
  const results = {};
  const subjects = Array.from(new Set([
    ...Object.keys(norm.base),
    ...Array.from(activeBySubject.keys()),
    ...Array.from(blockedBySubject.keys()),
  ])).sort();

  for (const subj of subjects) {
    const entries = activeBySubject.get(subj) || [];
    const byRule = new Map();
    for (const e of entries) {
      // stacking=none：仅同一来源的重复施加视为刷新；stack/cap(n)：同规则共享层数预算
      const key = e.rule.composition.stacking === 'none'
        ? `${e.inst.ruleId}|${canon(e.inst.sourceRef)}` : e.inst.ruleId;
      if (!byRule.has(key)) byRule.set(key, []);
      byRule.get(key).push(e);
    }
    let contributions = [];
    const blocked = (blockedBySubject.get(subj) || []).slice();

    for (const groupKey of Array.from(byRule.keys()).sort()) {
      const group = byRule.get(groupKey).slice().sort(cmp);
      const ruleId = group[0].inst.ruleId;
      const rule = group[0].rule;
      const comp = rule.composition;
      const totalStacks = group.reduce((s, e) => s + e.inst.stacks, 0);
      const capN = stackCap(comp);
      const refresh = comp.refresh || 'REFRESH';
      let layers = totalStacks;
      if (comp.stacking === 'none') layers = 1;
      else if (capN !== null && refresh !== 'ADD_STACK') layers = Math.min(totalStacks, capN);
      const overflow = totalStacks - layers;
      if (overflow > 0) {
        blocked.push({
          ruleId, sourceRef: group[group.length - 1].inst.sourceRef,
          reason: 'cap', stacks: overflow, cap: comp.stacking, refresh,
        });
      }
      // 每层一条贡献（16 号 §8 #9：cap/stack 每层独立贡献）
      for (let layer = 1; layer <= layers; layer++) {
        const src = group[(layer - 1) % group.length].inst;
        contributions.push({
          ruleId, sourceRef: src.sourceRef, value: src.value,
          factor: src.factor, ratio: src.ratio, scale: src.scale, rank: src.rank,
          tier: comp.tier, policy: comp.policy, stacks: layer,
          provenance: src.provenance,
        });
      }
    }
    contributions.sort(cmp);
    blocked.sort(cmp);

    // ---------- 2. 禁止优先（A20）：forbid 命中则该 Subject 的其他贡献均被挡 ----------
    const forbids = contributions.filter(c => c.policy === 'forbid');
    let allowed = contributions;
    if (forbids.length) {
      allowed = contributions.filter(c => c.policy === 'forbid');
      for (const c of contributions) {
        if (c.policy !== 'forbid') {
          blocked.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'forbid', by: forbids.map(f => f.ruleId) });
        }
      }
      blocked.sort(cmp);
    }
    contributions = allowed.filter(c => c.policy !== 'forbid');

    // ---------- 3. tier 升序管线（16 §5.1）----------
    const baseVal = Object.prototype.hasOwnProperty.call(norm.base, subj) ? norm.base[subj] : null;
    let acc = baseVal;
    const winners = [];
    const tierLog = [];
    const tiers = Array.from(new Set(allowed.map(c => c.tier))).sort((a, b) => a - b);
    let tieError = null;
    let mutexError = null;

    for (const tier of tiers) {
      const group = allowed.filter(c => c.tier === tier).sort(cmp);
      const policies = Array.from(new Set(group.map(c => String(c.policy)))).sort();
      if (policies.length > 1) {
        return fail([{ code: 'E_POLICY_CONFLICT', severity: 'error', ruleId: group[0].ruleId,
          message: `同 Subject 同 tier 混用 policy: ${policies.join(', ')}（${subj}|tier=${tier}）` }]);
      }
      const policy = policies[0];
      const tierWinners = [];
      let tierValue = null;

      if (policy === 'none' || policy === 'union') {
        const vals = Array.from(new Set(group.map(c => canon(c.value)))).map(s => JSON.parse(s)).sort(cmp);
        tierValue = vals.length ? vals : acc;
        for (const c of group) tierWinners.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'union' });
      } else if (policy === 'add') {
        const sum = group.reduce((s, c) => s + Number(c.value), 0);
        tierValue = acc === null ? null : acc + sum;
        for (const c of group) tierWinners.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'add', value: c.value });
      } else if (policy === 'mul') {
        let prod = 1;
        for (const c of group) {
          const factor = c.factor !== null ? Number(c.factor)
            : (c.ratio !== null && c.scale !== null && c.scale !== 0 ? Number(c.ratio) / Number(c.scale)
              : Number(c.value));
          prod *= factor;
        }
        tierValue = acc === null ? null : acc * prod;
        for (const c of group) tierWinners.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'mul', factor: c.factor, ratio: c.ratio, scale: c.scale });
      } else if (policy === 'max' || policy === 'min') {
        const nums = group.map(c => Number(c.value));
        const pick = policy === 'max' ? Math.max(...nums) : Math.min(...nums);
        const mode = opts.maxMinMode || 'contribution'; // §8 案例口径：选贡献后叠加到 base
        tierValue = mode === 'value'
          ? (acc === null ? pick : (policy === 'max' ? Math.max(acc, pick) : Math.min(acc, pick)))
          : (acc === null ? null : acc + pick);
        for (const c of group) {
          if (Number(c.value) === pick) tierWinners.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: policy, value: c.value });
        }
      } else if (policy === 'override') {
        const distinct = Array.from(new Set(group.map(c => canon(c.value))));
        const byRuleId = new Map();
        for (const r of ruleById.values()) byRuleId.set(r.id, r);
        const tieBreak = byRuleId.get(group[0].ruleId).composition.tie_break || 'error';
        let win = null;
        if (group.length > 1 && distinct.length > 1) {
          if (tieBreak === 'error') {
            tieError = {
              code: 'E_OVERRIDE_TIE', severity: 'error', ruleId: group[0].ruleId,
              message: `求值期 override 并列（${subj}|tier=${tier}）: ${group.map(c => `${c.ruleId}=${canon(c.value)}`).join(' vs ')}`,
            };
            for (const c of group) blocked.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'tie', value: c.value });
          } else if (tieBreak === 'explicit_rank') {
            const ranked = group.map(c => ({
              c, rank: (c.rank !== null && c.rank !== undefined) ? c.rank : byRuleId.get(c.ruleId).composition.rank,
            }));
            const bad = ranked.find(x => !Number.isInteger(x.rank));
            if (bad) {
              tieError = { code: 'E_OVERRIDE_TIE', severity: 'error', ruleId: bad.c.ruleId, message: 'explicit_rank 缺少整数 rank' };
            } else {
              const maxRank = Math.max(...ranked.map(x => x.rank));
              const top = ranked.filter(x => x.rank === maxRank);
              if (top.length > 1) {
                tieError = { code: 'E_OVERRIDE_TIE', severity: 'error', ruleId: top[0].c.ruleId, message: `explicit_rank 重复: ${maxRank}` };
              } else win = top[0].c;
            }
          } else if (tieBreak === 'deterministic_id') {
            win = group.slice().sort((a, b) => (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : cmp(a, b)))[0];
          }
        } else {
          // 同值并列 → 唯一归约（A17）；单条直接胜出
          win = group[0];
          for (const c of group) if (c !== win) tierWinners.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'override-same-value' });
        }
        if (tieError) break;
        if (win) {
          tierValue = win.value;
          tierWinners.push({ ruleId: win.ruleId, sourceRef: win.sourceRef, reason: 'override', value: win.value });
          for (const c of group) {
            if (c !== win && !tierWinners.some(w => w.ruleId === c.ruleId && w.sourceRef === c.sourceRef)) {
              blocked.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'tie', value: c.value });
            }
          }
        }
      } else if (policy === 'mutex' || policy === 'forbid') {
        if (group.length > 1) {
          mutexError = {
            code: 'E_INVARIANT', severity: 'error', ruleId: group[0].ruleId,
            message: `mutex 互斥冲突（${subj}）: ${group.map(c => c.ruleId).join(', ')}`,
          };
          for (const c of group) blocked.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: 'mutex' });
          break;
        }
        tierValue = acc;
        for (const c of group) tierWinners.push({ ruleId: c.ruleId, sourceRef: c.sourceRef, reason: policy });
      }

      acc = tierValue;
      // 高 tier 覆盖低 tier 时，低 tier 的胜出者记入 blocked 并从 winners 移除（16 §8 #11）
      if (policy === 'override' && winners.length) {
        for (const w of winners) {
          blocked.push({ ruleId: w.ruleId, sourceRef: w.sourceRef, reason: 'override' });
        }
        winners.length = 0;
      }
      for (const w of tierWinners) {
        if (!winners.some(x => x.ruleId === w.ruleId && x.sourceRef === w.sourceRef && x.reason === w.reason)) winners.push(w);
      }
      winners.sort(cmp);
      tierLog.push({ tier, policy, value: acc, winners: sortStable(tierWinners) });
    }

    blocked.sort(cmp);
    const provenance = {
      subject: subj,
      base: baseVal,
      tiers: tierLog,
      sources: sortStable(contributions.map(c => ({
        ruleId: c.ruleId, sourceRef: c.sourceRef, tier: c.tier, policy: c.policy,
        stacks: c.stacks, ...c.provenance,
      }))),
    };
    results[subj] = {
      value: acc,
      contributions,
      winners: sortStable(winners),
      blocked,
      provenance,
    };
    if (tieError || mutexError) return fail([tieError || mutexError], results);
  }

  const resultFingerprint = checksumOf(results);
  return {
    ok: true,
    diagnostics: [],
    results,
    instanceFingerprint,
    resultFingerprint,
  };
}

/** P-5：把 Result 渲染成可读中文解释（基础值 + 各来源贡献 + 胜负 + provenance）。 */
function explainResult(res, subjectKey) {
  const r = res.results && res.results[subjectKey];
  if (!r) return `Subject ${subjectKey}: 无结果`;
  const lines = [`Subject ${subjectKey}`];
  lines.push(`基础值: ${canon(r.value === null ? null : (r.provenance.base === null ? '无' : r.provenance.base))}`);
  if (!r.provenance.tiers.length) lines.push('贡献: 无（空集不隐式兜底）');
  for (const t of r.provenance.tiers) {
    lines.push(`tier ${t.tier} / ${t.policy}: ${t.winners.length} 条胜出 → ${canon(t.value)}`);
  }
  if (r.contributions.length) {
    lines.push('来源贡献:');
    for (const c of r.contributions) {
      const src = c.sourceRef === null ? '' : ` (${c.sourceRef})`;
      const loc = c.provenance && c.provenance.line ? ` @${c.provenance.file || '?'}:${c.provenance.line}` : '';
      const val = c.factor !== null ? `factor=${canon(c.factor)}` : `value=${canon(c.value)}`;
      lines.push(`  + ${c.ruleId}${src} [tier ${c.tier}, ${c.policy}, ${val}, stacks=${c.stacks}]${loc}`);
    }
  }
  lines.push(`有效值: ${canon(r.value)}`);
  lines.push(`胜出者: ${r.winners.length ? r.winners.map(w => `${w.ruleId}${w.sourceRef === null ? '' : '(' + w.sourceRef + ')'}`).join(', ') : '无'}`);
  lines.push(`被挡: ${r.blocked.length ? r.blocked.map(b => `${b.ruleId}${b.sourceRef === null ? '' : '(' + b.sourceRef + ')'}[${b.reason}]`).join(', ') : '无'}`);
  if (!res.ok) lines.push(`求值失败: ${res.diagnostics.map(d => `${d.code} ${d.message}`).join('; ')}`);
  return lines.join('\n');
}

module.exports = {
  ACTIVE_STATES, INACTIVE_STATES, normalizeState, evalWhen,
  applyEvents, evaluate, explainResult,
};
