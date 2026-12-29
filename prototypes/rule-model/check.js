'use strict';
/**
 * 静态消歧检查器（L2 · P-3 原型）——对齐 docs/research/17-RULE-STATIC-DISAMBIGUATION.md §3。
 *
 * 产出 `{ok, diagnostics:[{code, severity, page, ruleId, message}]}`。
 * 诊断码只用 17 号 §6.1 的 6 个提案码 + 0.1 既有 E_SEM_UNDEFINED（悬空引用）。
 * **不写回 0.1 错误码表**、不改运行时；仅原型内部使用。
 *
 * 已实现：SD-01、SD-02、SD-03、SD-04、SD-05、SD-06、SD-07、SD-08、SD-10（并入 SD-03/06/07）、SD-12。
 * 未启用（文档如实标注）：
 * - SD-07 的「DETACH 必须配对 ATTACH」：0.1 单个规则组同时承载 attach/detach 两态，
 *   配对语义需要 P-4 的 Instance 生命周期模型，L2 结构检查不猜；
 * - SD-09（when 闭合与求值点）/ SD-11（空集语义）：属求值期，归 P-4。
 */
const {
  KINDS, KIND_LAYER, ALLOWED_POLICIES, POLICIES, SUBJECT_KINDS,
  TIE_BREAKS, STACKING_RE, REFRESHES, LIFECYCLES, subjectKeyOf,
} = require('./rulebase');

function checkRulebase(rb) {
  const diagnostics = [];
  const diag = (code, rule, message) => {
    diagnostics.push({
      code,
      severity: 'error',
      page: rule ? rule.page : null,
      ruleId: rule ? rule.id : null,
      message,
    });
  };

  const allRules = [];
  for (const p of rb.pages) for (const r of p.rules) allRules.push(r);
  const byId = new Map();
  for (const r of allRules) if (!byId.has(r.id)) byId.set(r.id, r);

  // ---- SD-08：同一 Page 内 RuleId 唯一 ----
  const seen = new Set();
  for (const r of allRules) {
    if (seen.has(r.id)) diag('E_RULE_ID_DUPLICATE', r, `同一 Page 内 RuleId 重复: ${r.id}`);
    else seen.add(r.id);
  }

  // ---- SD-01：kind ↔ policy 合法性与缺省；layer 派生 ----
  for (const r of allRules) {
    const kind = r.meaning && r.meaning.kind;
    if (!KINDS.includes(kind)) {
      diag('E_POLICY_CONFLICT', r, `未知 kind: ${kind}`);
      continue;
    }
    if (r.meaning.layer !== KIND_LAYER[kind]) {
      diag('E_POLICY_CONFLICT', r, `layer=${r.meaning.layer} 与 kind=${kind} 的派生规则不符`);
    }
    const comp = r.composition || {};
    const pol = comp.policy;
    if (kind === 'MODIFY' && (pol === null || pol === undefined)) {
      diag('E_POLICY_CONFLICT', r, 'MODIFY 必须显式声明 policy（add/mul/max/min/override 不可猜）');
    } else if (!POLICIES.includes(pol)) {
      diag('E_POLICY_CONFLICT', r, `policy 不在 9 值枚举内: ${pol}`);
    } else if (!ALLOWED_POLICIES[kind].includes(pol)) {
      diag('E_POLICY_CONFLICT', r, `kind=${kind} 不允许 policy=${pol}（允许: ${ALLOWED_POLICIES[kind].join('/')}）`);
    }
    const tk = r.subject && r.subject.target && r.subject.target.kind;
    if (!SUBJECT_KINDS.includes(tk)) {
      diag('E_SEM_UNDEFINED', r, `Subject.target.kind 非法: ${tk}`);
    }
  }

  // ---- 声明层按 (Subject, tier) 分组：SD-02 同组单一 policy；SD-06 stacking；override 组 ----
  const groups = new Map();
  for (const r of allRules) {
    if (!r.meaning || r.meaning.layer !== 'declarative') continue;
    const key = `${subjectKeyOf(r)}|tier=${r.composition.tier}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const groupKeys = Array.from(groups.keys()).sort();

  // SD-02：同 Subject 同 tier 的声明层规则必须同 policy
  for (const key of groupKeys) {
    const list = groups.get(key);
    if (list.length < 2) continue;
    const policies = Array.from(new Set(list.map(r => String(r.composition.policy)))).sort();
    if (policies.length > 1) {
      diag('E_POLICY_CONFLICT', list[0], `同 Subject 同 tier 混用 policy: ${policies.join(', ')}（${key}）`);
    }
  }

  // ---- SD-03 / SD-04：override 并列、tie_break / rank 合法性 ----
  for (const r of allRules) {
    const comp = r.composition || {};
    const isOverride = comp.policy === 'override';
    if (comp.tie_break !== null && comp.tie_break !== undefined) {
      if (!TIE_BREAKS.includes(comp.tie_break)) {
        diag('E_OVERRIDE_TIE', r, `tie_break 取值非法: ${comp.tie_break}`);
      } else if (!isOverride) {
        diag('E_OVERRIDE_TIE', r, `tie_break 只能用于 policy=override（当前 policy=${comp.policy}）`);
      }
    }
    if (comp.rank !== null && comp.rank !== undefined) {
      if (!isOverride || comp.tie_break !== 'explicit_rank') {
        diag('E_OVERRIDE_TIE', r, 'rank 只能用于 policy=override 且 tie_break=explicit_rank');
      } else if (!Number.isInteger(comp.rank)) {
        diag('E_OVERRIDE_TIE', r, `rank 必须为整数: ${comp.rank}`);
      }
    }
    // tie_break=explicit_rank 时每个 override 规则都必须给出整数 rank
    if (isOverride && comp.tie_break === 'explicit_rank' && !Number.isInteger(comp.rank)) {
      diag('E_OVERRIDE_TIE', r, 'tie_break=explicit_rank 但缺少整数 rank');
    }
  }
  for (const key of groupKeys) {
    const list = groups.get(key).filter(r => r.composition.policy === 'override');
    if (!list.length) continue;
    const tbs = Array.from(new Set(list.map(r => r.composition.tie_break === undefined ? null : r.composition.tie_break)));
    if (tbs.length > 1) {
      diag('E_OVERRIDE_TIE', list[0], `同 Subject 同 tier 的 override 规则 tie_break 配置不一致: ${tbs.map(String).join(', ')}`);
      continue;
    }
    if (list.length < 2) continue;
    const tb = tbs[0];
    if (tb === null || tb === 'error') {
      diag('E_OVERRIDE_TIE', list[0], `同 Subject 同 tier 有 ${list.length} 条 override 规则且 tie_break=error（静态并列，禁止按书写顺序）`);
    } else if (tb === 'explicit_rank') {
      const ranks = [];
      const dups = [];
      for (const r of list) {
        if (!Number.isInteger(r.composition.rank)) continue; // 缺失已逐条报
        if (ranks.includes(r.composition.rank)) {
          if (!dups.includes(r.composition.rank)) dups.push(r.composition.rank);
        } else ranks.push(r.composition.rank);
      }
      if (dups.length) diag('E_OVERRIDE_TIE', list[0], `explicit_rank 重复: ${dups.sort((a, b) => a - b).join(', ')}`);
    }
    // deterministic_id：唯一归约（D12），不报诊断
  }

  // ---- SD-06：stacking 一致性 / refresh 仅 cap(n) ----
  for (const r of allRules) {
    const comp = r.composition || {};
    const st = String(comp.stacking);
    if (!STACKING_RE.test(st)) {
      diag('E_STACKING_CONFLICT', r, `stacking 取值非法: ${st}`);
    }
    const isCap = /^cap\([1-9][0-9]*\)$/.test(st);
    if (comp.refresh !== null && comp.refresh !== undefined) {
      // ADR-0024 M-03：cap(n) 是硬上限；ADD_STACK 仅允许 stacking=stack
      if (!REFRESHES.includes(comp.refresh)) diag('E_STACKING_CONFLICT', r, `refresh 取值非法: ${comp.refresh}`);
      else if (comp.refresh === 'ADD_STACK') {
        if (st !== 'stack') diag('E_STACKING_CONFLICT', r, `ADD_STACK 仅用于 stacking=stack（cap(n) 为硬上限；当前 stacking=${st}）`);
      } else if (!isCap) diag('E_STACKING_CONFLICT', r, `REFRESH/IGNORE 只能用于 stacking=cap(n)（当前 stacking=${st}）`);
    }
  }
  for (const key of groupKeys) {
    const list = groups.get(key).filter(r => r.composition.policy === 'add');
    if (list.length < 2) continue;
    const decls = Array.from(new Set(list.map(r => String(r.composition.stacking)))).sort();
    if (decls.length > 1) {
      diag('E_STACKING_CONFLICT', list[0], `同 Subject 同 tier 的 add 规则 stacking 声明不一致: ${decls.join(', ')}（${key}）`);
    }
  }

  // ---- SD-07：lifecycle 合法性 / ttl 搭配 / EFFECT 不声明声明层 lifecycle ----
  for (const r of allRules) {
    const comp = r.composition || {};
    if (!LIFECYCLES.includes(comp.lifecycle)) {
      diag('E_LIFECYCLE_INVALID', r, `lifecycle 取值非法: ${comp.lifecycle}`);
      continue;
    }
    if (comp.ttl !== null && comp.ttl !== undefined && comp.lifecycle !== 'EXPIRE') {
      diag('E_LIFECYCLE_INVALID', r, `ttl 非空但 lifecycle=${comp.lifecycle}（仅 EXPIRE 合法）`);
    }
    if (r.meaning && r.meaning.layer === 'operational' && comp.lifecycle !== 'PERSISTENT') {
      diag('E_LIFECYCLE_INVALID', r, `EFFECT（operational）不得声明声明层 lifecycle=${comp.lifecycle}`);
    }
  }

  // ---- SD-05：tier 静态偏序无环（数字 tier 天然无环；显式 higher_than 相对边检测）----
  {
    const adj = new Map();
    for (const r of allRules) adj.set(r.id, []);
    const resolveRef = (r, ref) => {
      if (byId.has(ref)) return ref;
      const local = `${r.page}.${ref}`;
      return byId.has(local) ? local : null;
    };
    for (const r of allRules) {
      const h = r.composition && r.composition.higher_than;
      if (!h) continue;
      const refs = Array.isArray(h) ? h : [h];
      for (const ref of refs) {
        const tid = resolveRef(r, ref);
        if (!tid) {
          diag('E_SEM_UNDEFINED', r, `higher_than 引用未定义规则: ${ref}`);
          continue;
        }
        // r 高于 tid → 低(tid) → 高(r)
        adj.get(tid).push(r.id);
      }
    }
    for (const id of adj.keys()) adj.get(id).sort();
    const color = new Map(); // 0/undefined 白，1 灰，2 黑
    const reported = new Set();
    const visit = (u, path) => {
      color.set(u, 1);
      path.push(u);
      for (const v of adj.get(u) || []) {
        const c = color.get(v) || 0;
        if (c === 1) {
          const idx = path.indexOf(v);
          const cyc = path.slice(idx).concat([v]);
          const key = cyc.slice(0, -1).slice().sort().join('>');
          if (!reported.has(key)) {
            reported.add(key);
            diag('E_TIER_CYCLE', byId.get(v) || null, `tier 偏序成环: ${cyc.join(' → ')}`);
          }
        } else if (c === 0) {
          visit(v, path);
        }
      }
      path.pop();
      color.set(u, 2);
    };
    for (const r of allRules) {
      if ((color.get(r.id) || 0) === 0) visit(r.id, []);
    }
  }

  // ---- SD-12：RelationEdge 完整性 ----
  {
    const allowedRules = new Set(allRules.map(r => r.id));
    const allowedSubjects = new Set(allRules.map(r => `subject:${subjectKeyOf(r)}`));
    const edgeSet = new Set((rb.edges || []).map(e => `${e.from}|${e.edge}|${e.to}`));
    for (const e of rb.edges || []) {
      const fromOk = allowedRules.has(e.from) || allowedSubjects.has(e.from);
      const toOk = allowedRules.has(e.to) || allowedSubjects.has(e.to);
      const fromRule = byId.get(e.from) || null;
      if (!fromOk) diag('E_SEM_UNDEFINED', fromRule, `RelationEdge.from 未定义: ${e.from}（edge=${e.edge}）`);
      if (!toOk) diag('E_SEM_UNDEFINED', fromRule, `RelationEdge.to 未定义: ${e.from} --${e.edge}--> ${e.to}`);
      if (e.edge === 'excludes' && allowedRules.has(e.to)) {
        if (!edgeSet.has(`${e.to}|excludes|${e.from}`)) {
          diag('E_POLICY_CONFLICT', fromRule, `excludes 非对称: ${e.from} → ${e.to} 缺少反向边`);
        }
      }
      if (e.edge === 'overrides' && fromRule && allowedRules.has(e.to)) {
        const target = byId.get(e.to);
        if (target && fromRule.composition.tier === target.composition.tier) {
          const tb = fromRule.composition.tie_break;
          if (!tb || tb === 'error') {
            diag('E_OVERRIDE_TIE', fromRule, `overrides 边两侧无 tier 差且无 tie_break 消解: ${fromRule.id} → ${target.id}`);
          }
        }
      }
    }
  }

  diagnostics.sort((a, b) => (
    a.code < b.code ? -1 : a.code > b.code ? 1
      : String(a.ruleId || '') < String(b.ruleId || '') ? -1 : String(a.ruleId || '') > String(b.ruleId || '') ? 1
        : (a.message < b.message ? -1 : a.message > b.message ? 1 : 0)));

  return { ok: diagnostics.length === 0, diagnostics };
}

module.exports = { checkRulebase };
