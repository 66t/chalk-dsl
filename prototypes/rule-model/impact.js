'use strict';
/**
 * 影响分析（L2 · P-3 原型）：给定被改动的规则 / Subject，沿 RelationEdge 求受影响闭包。
 *
 * 传播规则（全部来自 16 号 §3 的关系边语义，不猜书写顺序）：
 * - depends_on  ：A depends_on B → B 变则 A 受影响（反向传播）；
 * - modifies    ：正向（规则/操作 → 其修饰或写入的目标）；反向仅对 Subject 节点生效
 *                 （改 Subject → 修饰该 Subject 的规则受影响）；
 * - overrides / combines_with / constrains / blocks / excludes / derives：双向受影响。
 *
 * 返回 `{ref, start, direct, affected, chain, pages, subjects}`（全部按稳定顺序排序）。
 */
function buildIndex(rb) {
  const map = new Map();
  for (const p of rb.pages) for (const r of p.rules) if (!map.has(r.id)) map.set(r.id, r);
  return map;
}

function neighbors(rb, node) {
  const out = [];
  for (const e of rb.edges || []) {
    if (e.edge === 'depends_on') {
      if (e.to === node) out.push({ to: e.from, edge: 'depends_on' });
    } else if (e.edge === 'modifies') {
      // 正向：改规则/操作 → 其修饰或写入的目标受影响；
      // 反向仅对 Subject 节点生效：改 Subject → 修饰它的规则受影响。
      if (e.from === node) out.push({ to: e.to, edge: 'modifies' });
      if (e.to === node && node.startsWith('subject:')) out.push({ to: e.from, edge: 'modifies' });
    } else if (e.edge === 'overrides' || e.edge === 'combines_with'
      || e.edge === 'constrains' || e.edge === 'blocks' || e.edge === 'excludes') {
      if (e.from === node) out.push({ to: e.to, edge: e.edge });
      if (e.to === node) out.push({ to: e.from, edge: e.edge });
    } else if (e.edge === 'derives') {
      if (e.from === node) out.push({ to: e.to, edge: 'derives' });
      if (e.to === node) out.push({ to: e.from, edge: 'derives' });
    }
  }
  const seen = new Set();
  const uniq = [];
  for (const o of out) {
    const k = `${o.to}|${o.edge}`;
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(o);
  }
  uniq.sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : (a.edge < b.edge ? -1 : a.edge > b.edge ? 1 : 0)));
  return uniq;
}

function resolveRef(rb, index, ref) {
  if (index.has(ref)) return ref;
  if (typeof ref === 'string' && ref.startsWith('subject:')) {
    const sk = ref.slice('subject:'.length);
    if (rb.subjects && rb.subjects.some(s => s.key === sk)) return `subject:${sk}`;
    return ref;
  }
  // 允许用声明名（不带页前缀）在唯一时解析
  const matches = [];
  for (const p of rb.pages) {
    for (const r of p.rules) {
      if (r.origin && r.origin.name === ref && !matches.includes(r.id)) matches.push(r.id);
    }
  }
  return matches.length === 1 ? matches[0] : ref;
}

function impactOf(rb, ref) {
  const index = buildIndex(rb);
  const start = resolveRef(rb, index, ref);
  const visited = new Map();
  visited.set(start, { node: start, depth: 0, from: null, edge: null });
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    const depth = visited.get(cur).depth;
    for (const nb of neighbors(rb, cur)) {
      if (visited.has(nb.to)) continue;
      visited.set(nb.to, { node: nb.to, depth: depth + 1, from: cur, edge: nb.edge });
      queue.push(nb.to);
    }
  }
  const chain = Array.from(visited.values()).sort((a, b) => (
    a.depth - b.depth || (a.node < b.node ? -1 : a.node > b.node ? 1 : 0)));
  const ruleNodes = chain.filter(c => index.has(c.node) && c.node !== start);
  const direct = ruleNodes.filter(c => c.depth === 1).map(c => c.node).sort();
  const affected = ruleNodes.map(c => c.node).sort();
  const pages = Array.from(new Set(affected.map(id => index.get(id).page))).sort();
  const subjects = Array.from(new Set(affected.map(id => {
    const r = index.get(id);
    return `${r.subject.target.kind}:${r.subject.target.key}`;
  }))).sort();
  return { ref, start, direct, affected, chain, pages, subjects };
}

module.exports = { impactOf };
