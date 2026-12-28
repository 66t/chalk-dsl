'use strict';
/**
 * CHALK 0.2 · M1 · P-3：Rule 数据结构 L2 内存投影（原型）
 *
 * 输入：0.1 `loadModel` 产物（read-only）+ 可选 sidecar 标注（cases/*.json，L1 字段）。
 * 输出：纯内存 `Rulebase -> Page -> Rule` + `RelationEdge` 对象；**不落盘、不生成执行 IR**。
 *
 * 边界：
 * - 只读 `src/core/loader` 与 `src/core/canonical`，不改 0.1 任何语义、不写文件；
 * - kind 六类 / policy 9 值 / 关系边 8 种 / 组合字段全部来自 docs/research/16-RULE-DATA-MODEL.md v1；
 * - 0.1 的 `.chalk` 没有 L1 标注语法：默认投影只给结构（TABLE→FACT、RULE/VIEW→DERIVE、
 *   CONSTRAINT→INVARIANT、OPERATION→EFFECT）；MODIFY/GATE 等语义由 sidecar 标注补足，
 *   这是 L3 语法落位前的过渡输入，不是持久化格式。
 */
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { canonicalStringify, checksumOf } = require(path.join(ROOT, 'src/core/canonical'));

const KINDS = ['FACT', 'DERIVE', 'MODIFY', 'GATE', 'INVARIANT', 'EFFECT'];
const KIND_LAYER = {
  FACT: 'declarative',
  DERIVE: 'declarative',
  MODIFY: 'declarative',
  GATE: 'declarative',
  INVARIANT: 'declarative',
  EFFECT: 'operational',
};
const POLICIES = ['none', 'union', 'add', 'mul', 'max', 'min', 'override', 'forbid', 'mutex'];
const ALLOWED_POLICIES = {
  FACT: ['none', 'union'],
  DERIVE: ['union'],
  MODIFY: ['add', 'mul', 'max', 'min', 'override'],
  GATE: ['union', 'forbid', 'mutex'],
  INVARIANT: ['union'],
  EFFECT: ['none'],
};
const SUBJECT_KINDS = ['Table', 'Row', 'Attribute', 'Relation', 'Action', 'State'];
const RELATION_EDGES = [
  'depends_on', 'derives', 'modifies', 'overrides',
  'excludes', 'blocks', 'constrains', 'combines_with',
];
const TIE_BREAKS = ['error', 'explicit_rank', 'deterministic_id'];
const STACKING_RE = /^(?:none|stack|cap\([1-9][0-9]*\))$/;
const REFRESHES = ['ADD_STACK', 'REFRESH', 'IGNORE'];
const LIFECYCLES = ['PERSISTENT', 'ATTACH', 'DETACH', 'EXPIRE'];
const DEFAULT_POLICY = {
  FACT: 'none',
  DERIVE: 'union',
  MODIFY: null, // SD-01：MODIFY 必须显式声明，不可猜
  GATE: 'union',
  INVARIANT: 'union',
  EFFECT: 'none',
};
const COMP_KEYS = ['policy', 'tier', 'tie_break', 'rank', 'stacking', 'refresh', 'lifecycle', 'ttl', 'higher_than'];

/** 去 span/undefined 的纯数据副本（用于语义哈希与指纹）。 */
function cleanValue(v) {
  if (Array.isArray(v)) return v.map(cleanValue);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) {
      if (k === 'span' || v[k] === undefined) continue;
      out[k] = cleanValue(v[k]);
    }
    return out;
  }
  return v;
}

function sortByCanonical(arr) {
  return arr
    .map(x => ({ x, s: canonicalStringify(cleanValue(x)) }))
    .sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0))
    .map(o => o.x);
}

/** 顺序无关的语义哈希（规则子句集合：声明式、书写顺序不产生语义）。 */
function hashOrderFree(payload) {
  const cleaned = cleanValue(payload);
  return checksumOf(Array.isArray(cleaned) ? sortByCanonical(cleaned) : cleaned);
}

function provOf(span, expandChain) {
  return {
    file: span && typeof span.file === 'string' ? span.file : null,
    line: span && typeof span.line === 'number' ? span.line : null,
    col: span && typeof span.col === 'number' ? span.col : null,
    expandChain: Array.isArray(expandChain) ? expandChain.slice() : [],
  };
}

function defaultComposition(kind) {
  return {
    policy: DEFAULT_POLICY[kind] === undefined ? null : DEFAULT_POLICY[kind],
    tier: 0,
    tie_break: null,
    rank: null,
    stacking: 'none',
    refresh: null,
    lifecycle: 'PERSISTENT',
    ttl: null,
    orderIndependence: kind !== 'EFFECT',
  };
}

function subjectKeyOf(rule) {
  return `${rule.subject.target.kind}:${rule.subject.target.key}`;
}

/**
 * 把 0.1 flat model 投影为 L2 内存结构。
 * @param {object} model  loadModel 产物
 * @param {object} [opts] { annotations: { [declName]: { subject?, meaning?, composition?, applicability?, version? } } }
 */
function projectModel(model, opts) {
  opts = opts || {};
  const annotations = opts.annotations || {};
  const pages = new Map();
  const metaByModule = new Map((model.modules || []).map(m => [m.name, m]));
  const ruleDeps = new Map(); // ruleId -> [relName]
  const opWrites = new Map(); // ruleId -> [tableName]
  const constraintRefs = new Map(); // ruleId -> [relName]

  const ensurePage = (name) => {
    let p = pages.get(name);
    if (!p) {
      const m = metaByModule.get(name) || null;
      p = {
        id: `page:${name}`,
        name,
        file: m ? (m.file || m.rel || null) : null,
        entry: m ? Boolean(m.entry) : name === 'main',
        exports: m && Array.isArray(m.exports) ? m.exports.slice() : [],
        declCount: m && typeof m.declCount === 'number' ? m.declCount : null,
        schema: { types: [], enums: [] },
        commands: [],
        rules: [],
        fingerprint: null,
      };
      pages.set(name, p);
    }
    return p;
  };
  ensurePage('main');
  for (const m of model.modules || []) ensurePage(m.name);

  const annotationFor = (pageName, name) => {
    const a = annotations[name] || annotations[`${pageName}.${name}`] || null;
    return a && typeof a === 'object' ? a : null;
  };

  const buildRule = (page, decl, name, defaults, span, spec, deps, provChain) => {
    const ann = annotationFor(page.name, name);
    const kind = (ann && ann.meaning && typeof ann.meaning.kind === 'string')
      ? ann.meaning.kind
      : defaults.kind;
    const layer = KIND_LAYER[kind] || 'declarative';
    const comp = defaultComposition(kind);
    const provided = new Set();
    if (ann && ann.composition && typeof ann.composition === 'object') {
      for (const k of Object.keys(ann.composition)) {
        if (COMP_KEYS.includes(k) && ann.composition[k] !== undefined) {
          comp[k] = ann.composition[k];
          provided.add(k);
        }
      }
    }
    // D-03：override 的 tie_break 缺省为 error（仅当未显式给出）
    if (kind === 'MODIFY' && comp.policy === 'override' && !provided.has('tie_break')) {
      comp.tie_break = 'error';
    }
    // 非 override 规则不该带 tie_break：默认 null（若标注显式给了则保留，由静态检查报错）

    const subjKind = (ann && ann.subject && ann.subject.target && typeof ann.subject.target.kind === 'string')
      ? ann.subject.target.kind : defaults.subject.target.kind;
    const subjKey = (ann && ann.subject && ann.subject.target && typeof ann.subject.target.key === 'string')
      ? ann.subject.target.key : defaults.subject.target.key;

    const when = (ann && ann.applicability && Object.prototype.hasOwnProperty.call(ann.applicability, 'when'))
      ? (ann.applicability.when === undefined ? null : ann.applicability.when)
      : null;

    const rule = {
      id: `${page.name}.${name}`,
      version: ann && Number.isInteger(ann.version) ? ann.version : 1,
      page: page.name,
      subject: { target: { kind: subjKind, key: subjKey } },
      applicability: { when: when, window: 'ALWAYS' },
      meaning: { kind, layer, spec: cleanValue(spec) },
      composition: cleanValue(comp),
      provenance: provOf(span, provChain),
      origin: { decl, name },
    };
    page.rules.push(rule);
    ruleDeps.set(rule.id, Array.isArray(deps) ? deps.slice() : []);
    return rule;
  };

  // ---- schema（TYPE / ENUM 只入页元数据，不是 Rule 记录）----
  for (const t of Object.values(model.types || {})) {
    if (!t || t.kind === 'builtin') continue;
    const page = ensurePage(t.module || 'main');
    if (t.kind === 'enum') page.schema.enums.push({ name: t.name, values: (t.values || []).slice() });
    else page.schema.types.push({ name: t.name });
  }

  // ---- TABLE / SAVE TABLE → FACT（EDB）----
  for (const name of Object.keys(model.tables || {}).sort()) {
    const t = model.tables[name];
    const page = ensurePage(t.module || 'main');
    const storage = t.storage === 'save' ? 'save' : 'static';
    const spec = {
      decl: 'TABLE',
      storage,
      columns: (t.columns || []).map(c => ({ name: c.name, type: c.type })),
      key: (t.keyColumns || []).slice(),
    };
    buildRule(page, 'TABLE', t.name, {
      kind: 'FACT',
      subject: { target: { kind: 'Table', key: t.name } },
    }, t.span, spec, []);
  }

  // ---- RULE 组 → 默认 DERIVE（可标注为 MODIFY / GATE 等）----
  for (const name of Object.keys(model.ruleGroups || {}).sort()) {
    const g = model.ruleGroups[name];
    const page = ensurePage(g.module || 'main');
    const clauses = (g.rules || []).map(r => ({ headArgs: r.headArgs, body: r.body }));
    const spec = {
      decl: 'RULE',
      predicate: g.name,
      arity: g.arity,
      columns: (g.columns || []).map(c => ({ name: c.name, type: c.type })),
      clauses: clauses.length,
      bodyHash: hashOrderFree(clauses),
    };
    const deps = [];
    for (const r of g.rules || []) {
      for (const d of r.deps || []) if (!deps.includes(d.rel)) deps.push(d.rel);
    }
    deps.sort();
    const span = (g.rules && g.rules[0] && g.rules[0].span) || null;
    buildRule(page, 'RULE', g.name, {
      kind: 'DERIVE',
      subject: { target: { kind: 'Relation', key: g.name } },
    }, span, spec, deps);
  }

  // ---- VIEW → DERIVE（union）----
  for (const name of Object.keys(model.views || {}).sort()) {
    const v = model.views[name];
    const page = ensurePage(v.module || 'main');
    const rawDeps = (model.depGraph && model.depGraph.views && model.depGraph.views[v.name])
      || (v.deps || []).map(d => (typeof d === 'string' ? d : d.rel));
    const deps = Array.from(new Set(rawDeps.map(String))).sort();
    const spec = {
      decl: 'VIEW',
      arity: v.arity,
      columns: (v.columns || []).map(c => ({ name: c.name, type: c.type })),
      recursive: Boolean(v.recursive),
      // 用去 span 的查询 AST 做语义指纹（不直接存 SQL 文本，避免空白/换行影响）
      queryHash: hashOrderFree(v.query || { text: String(v.definition || '').replace(/\s+/g, ' ').trim() }),
    };
    buildRule(page, 'VIEW', v.name, {
      kind: 'DERIVE',
      subject: { target: { kind: 'Relation', key: v.name } },
    }, v.span, spec, deps);
  }

  // ---- CONSTRAINT → INVARIANT（union）----
  for (const c of model.constraints || []) {
    const page = ensurePage(c.module || 'main');
    const refs = [];
    for (const goal of c.body || []) {
      if (goal && goal.kind === 'Atom' && typeof goal.pred === 'string' && !refs.includes(goal.pred)) refs.push(goal.pred);
    }
    refs.sort();
    const spec = {
      decl: 'CONSTRAINT',
      goals: (c.body || []).length,
      bodyHash: hashOrderFree(c.body || []),
    };
    const span = c.span || null;
    const rule = buildRule(page, 'CONSTRAINT', c.name, {
      kind: 'INVARIANT',
      subject: { target: { kind: 'State', key: refs[0] || c.name } },
    }, span, spec, refs);
    constraintRefs.set(rule.id, refs);
  }

  // ---- OPERATION → EFFECT（operational）----
  for (const name of Object.keys(model.operations || {}).sort()) {
    const op = model.operations[name];
    const page = ensurePage(op.module || 'main');
    const reqRefs = [];
    for (const g of op.requires || []) {
      if (g && typeof g.pred === 'string' && !reqRefs.includes(g.pred)) reqRefs.push(g.pred);
    }
    for (const r of op.requiresRefs || []) if (!reqRefs.includes(r)) reqRefs.push(r);
    const written = [];
    for (const e of op.effects || []) {
      if (e && typeof e.table === 'string' && !written.includes(e.table)) written.push(e.table);
    }
    const deps = Array.from(new Set(reqRefs.concat(written))).sort();
    const spec = {
      decl: 'OPERATION',
      params: (op.params || []).map(p => ({ name: p.name, type: p.type })),
      requires: (op.requires || []).length,
      where: (op.where || []).length,
      effects: (op.effects || []).length,
      bodyHash: checksumOf(cleanValue({
        params: op.params || [],
        requires: op.requires || [],
        where: op.where || [],
        effects: op.effects || [],
      })),
    };
    const rule = buildRule(page, 'OPERATION', op.name, {
      kind: 'EFFECT',
      subject: { target: { kind: 'State', key: written.join('+') || op.name } },
    }, op.span, spec, deps);
    opWrites.set(rule.id, written);
  }

  // ---- COMMAND：调用接口，不是 Rule 记录 ----
  for (const name of Object.keys(model.commands || {}).sort()) {
    const cmd = model.commands[name];
    const page = ensurePage(cmd.module || 'main');
    page.commands.push({
      name: cmd.name,
      operation: cmd.operation,
      params: (cmd.params || []).map(p => ({ name: p.name, type: p.type })),
      provenance: provOf(cmd.span, []),
    });
  }

  // ---- 索引 + 排序 ----
  for (const p of pages.values()) {
    p.rules.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    p.commands.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  }
  const ruleIndex = new Map();
  const byNameGlobal = new Map();
  for (const p of pages.values()) {
    for (const r of p.rules) {
      if (!ruleIndex.has(r.id)) ruleIndex.set(r.id, r);
      if (!byNameGlobal.has(r.origin.name)) byNameGlobal.set(r.origin.name, []);
      const list = byNameGlobal.get(r.origin.name);
      if (!list.includes(r.id)) list.push(r.id);
    }
  }
  const resolveRef = (pageName, ref) => {
    const local = `${pageName}.${ref}`;
    if (ruleIndex.has(local)) return local;
    const list = byNameGlobal.get(ref) || [];
    return list.length === 1 ? list[0] : null;
  };

  // ---- 关系边（8 种）----
  const edgeMap = new Map(); // key -> {from,to,edge}
  const addEdge = (from, to, edge) => {
    const k = `${from}|${edge}|${to}`;
    if (!edgeMap.has(k)) edgeMap.set(k, { from, to, edge });
  };

  // depends_on（声明依赖：RULE / VIEW / CONSTRAINT / OPERATION.REQUIRES / 写表）
  for (const [rid, deps] of ruleDeps) {
    const r = ruleIndex.get(rid);
    if (!r) continue;
    for (const dep of deps) {
      const target = resolveRef(r.page, dep);
      addEdge(rid, target || `?:${dep}`, 'depends_on');
    }
  }
  // constrains（被守护的规则 → 不变量规则）
  for (const [cid, refs] of constraintRefs) {
    const c = ruleIndex.get(cid);
    if (!c) continue;
    for (const ref of refs) {
      const target = resolveRef(c.page, ref);
      if (target) addEdge(target, cid, 'constrains');
    }
  }
  // EFFECT 写边：操作 → 被写的状态表（modifies）
  for (const [oid, tables] of opWrites) {
    const r = ruleIndex.get(oid);
    if (!r) continue;
    for (const t of tables) {
      const target = resolveRef(r.page, t);
      if (target) addEdge(oid, target, 'modifies');
    }
  }

  // Subject 节点 + MODIFY 的 modifies 边 + 同 Subject 的 combines_with / overrides
  const subjectNodes = new Map(); // key -> { target, rules: [] }
  const allRules = [];
  for (const p of pages.values()) for (const r of p.rules) allRules.push(r);
  allRules.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const r of allRules) {
    const sk = subjectKeyOf(r);
    if (!subjectNodes.has(sk)) {
      subjectNodes.set(sk, { target: { kind: r.subject.target.kind, key: r.subject.target.key }, rules: [] });
    }
    subjectNodes.get(sk).rules.push(r.id);
    if (r.meaning.layer === 'declarative' && r.meaning.kind === 'MODIFY') {
      addEdge(r.id, `subject:${sk}`, 'modifies');
    }
  }
  const subjectKeys = Array.from(subjectNodes.keys()).sort();
  for (const sk of subjectKeys) {
    const mods = subjectNodes.get(sk).rules
      .map(id => ruleIndex.get(id))
      .filter(r => r && r.meaning.kind === 'MODIFY')
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (let i = 0; i < mods.length; i++) {
      for (let j = i + 1; j < mods.length; j++) {
        addEdge(mods[i].id, mods[j].id, 'combines_with');
        // 跨 tier 的 override：高 tier → 低 tier（overrides 边）
        const a = mods[i].composition, b = mods[j].composition;
        if (a.policy === 'override' && b.policy === 'override' && a.tier !== b.tier) {
          if (a.tier > b.tier) addEdge(mods[i].id, mods[j].id, 'overrides');
          else addEdge(mods[j].id, mods[i].id, 'overrides');
        }
      }
    }
  }

  const edges = Array.from(edgeMap.values()).sort((a, b) => (
    a.from < b.from ? -1 : a.from > b.from ? 1
      : a.to < b.to ? -1 : a.to > b.to ? 1
        : a.edge < b.edge ? -1 : a.edge > b.edge ? 1 : 0));

  // ---- 页指纹（去 provenance/路径/位置；规则按 id 排序；子句集合顺序无关）----
  const pageFingerprint = (page) => {
    const payload = {
      name: page.name,
      schema: {
        types: page.schema.types.slice().sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
        enums: page.schema.enums.slice().sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
      },
      commands: page.commands.map(c => ({ name: c.name, operation: c.operation, params: c.params })),
      rules: page.rules.map(r => ({
        id: r.id,
        version: r.version,
        page: r.page,
        subject: r.subject,
        applicability: r.applicability,
        meaning: r.meaning,
        composition: r.composition,
      })),
    };
    return checksumOf(payload);
  };

  const pageList = Array.from(pages.values()).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const p of pageList) p.fingerprint = pageFingerprint(p);

  const rb = {
    format: 'chalk-rulebase-l2/1',
    name: (metaByModule.get('main') && (metaByModule.get('main').name || 'main')) || 'main',
    languageVersion: model.languageVersion || null,
    systemVersion: model.systemVersion || null,
    pages: pageList,
    edges,
    subjects: subjectKeys.map(k => ({
      key: k,
      target: subjectNodes.get(k).target,
      rules: subjectNodes.get(k).rules.slice().sort(),
    })),
  };
  rb.contract = {
    languageVersion: rb.languageVersion,
    systemVersion: rb.systemVersion,
    name: rb.name,
    pages: rb.pages.map(p => ({ name: p.name, fingerprint: p.fingerprint })),
  };
  rb.fingerprint = checksumOf(rb.contract);
  return rb;
}

function rulebaseContract(rb) {
  return rb.contract;
}
function rulebaseFingerprint(rb) {
  return rb.fingerprint;
}
function findRule(rb, id) {
  for (const p of rb.pages) for (const r of p.rules) if (r.id === id) return r;
  return null;
}
function edgesOf(rb, id) {
  return rb.edges.filter(e => e.from === id || e.to === id);
}

module.exports = {
  KINDS, KIND_LAYER, POLICIES, ALLOWED_POLICIES, SUBJECT_KINDS, RELATION_EDGES,
  TIE_BREAKS, STACKING_RE, REFRESHES, LIFECYCLES, DEFAULT_POLICY, COMP_KEYS,
  cleanValue, hashOrderFree, provOf, defaultComposition, subjectKeyOf,
  projectModel, rulebaseContract, rulebaseFingerprint, findRule, edgesOf,
};
