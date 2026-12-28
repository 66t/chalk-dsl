'use strict';
/**
 * 形状探针：把 0.1 的 flat model 投影为「Rule 记录 → Page 规则页 → Rulebase 规则库」三层结构。
 *
 * 性质：只读探针，不改 src/、不进入回归套件。用途是证明 ADR-0022 的三层结构
 * 是现有模型的**确定性投影**（无损、可复跑、与书写顺序无关），而不是新语义。
 *
 * 用法：node prototypes/page-model/probe.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { loadModel } = require(path.join(ROOT, 'src/core/loader'));
const { canonicalStringify, checksumOf } = require(path.join(ROOT, 'src/core/canonical'));

// ---------- 语义签名：去 span、声明按内容排序（页指纹的输入） ----------
function stripSpans(v) {
  if (Array.isArray(v)) return v.map(stripSpans);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) {
      if (k === 'span') continue;
      out[k] = stripSpans(v[k]);
    }
    return out;
  }
  return v;
}
function semanticHash(payload) {
  const s = stripSpans(payload);
  return checksumOf(Array.isArray(s) ? sortByCanonical(s) : s);
}
function sortByCanonical(arr) {
  return arr
    .map(x => ({ x, s: canonicalStringify(x) }))
    .sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0))
    .map(o => o.x);
}

// ---------- 投影：flat model → { pages[], records, rulebase } ----------
function buildRulebase(model) {
  const pages = new Map();
  const ensure = (mod) => {
    const name = mod || 'main';
    if (!pages.has(name)) {
      pages.set(name, {
        name,
        records: [],
        schema: { types: [], enums: [], tables: [], saveTables: [] },
        relations: [],
      });
    }
    return pages.get(name);
  };
  const metaByModule = new Map((model.modules || []).map(m => [m.name, m]));

  // 每个声明 → 一条 Rule 记录（统一五元组 + 签名 + 关系 + 来源）
  const rec = (obj, kind, pageName, fields, semantic) => {
    const span = (obj.span || (obj.rules && obj.rules[0] && obj.rules[0].span) || null);
    if (semantic !== undefined && fields && fields.meaning) {
      fields.meaning = Object.assign({}, fields.meaning, { bodyHash: semanticHash(semantic) });
    }
    const r = Object.assign({
      id: `${pageName}.${obj.name}`,
      name: obj.name,
      page: pageName,
      kind,
      signature: null,
      subject: [],
      applicability: null,
      meaning: null,
      composition: null,
      relations: [],
      provenance: { file: (span && span.file) || null, line: (span && span.line) || null, col: (span && span.col) || null },
    }, fields);
    ensure(pageName).records.push(r);
    return r;
  };

  for (const t of Object.values(model.types)) {
    if (t.kind === 'builtin') continue;
    const p = ensure(t.module || 'main');
    const kind = t.kind === 'enum' ? 'enum' : 'type';
    (kind === 'enum' ? p.schema.enums : p.schema.types).push(t.name);
    rec(t, kind, t.module || 'main', {
      signature: kind === 'enum' ? { values: t.values.slice() } : {},
      subject: [{ ref: `${kind}:${t.name}`, role: 'defines' }],
      meaning: { kind },
      composition: { policy: 'single' },
    }, kind === 'enum' ? { values: t.values } : {});
  }
  for (const t of Object.values(model.tables)) {
    const kind = t.storage === 'save' ? 'save-table' : 'table';
    const p = ensure(t.module || 'main');
    (t.storage === 'save' ? p.schema.saveTables : p.schema.tables).push(t.name);
    rec(t, kind, t.module || 'main', {
      signature: { columns: t.columns.map(c => ({ name: c.name, type: c.type })), key: t.keyColumns.slice() },
      subject: [{ ref: `${kind}:${t.name}`, role: 'defines' }],
      meaning: { kind },
      composition: { policy: 'single' },
    }, { storage: t.storage, columns: t.columns, keyColumns: t.keyColumns });
  }
  for (const g of Object.values(model.ruleGroups)) {
    const pageName = g.module || 'main';
    const reads = [];
    const seen = new Set();
    const dependsOn = [];
    for (const r of g.rules) {
      for (const d of r.deps || []) {
        if (seen.has(d.rel)) continue;
        seen.add(d.rel);
        (model.tables[d.rel] || model.views[d.rel] ? reads : dependsOn).push(d.rel);
      }
    }
    rec(g, 'rule', pageName, {
      signature: { arity: g.arity, columns: g.columns.map(c => ({ name: c.name, type: c.type })) },
      subject: [{ ref: `relation:${g.name}`, role: 'defines' }].concat(reads.map(x => ({ ref: `table:${x}`, role: 'reads' }))),
      applicability: { stratum: g.rules[0] ? g.rules[0].stratum : 0, clauses: g.rules.length, deps: g.rules.reduce((s, r) => s + (r.body ? r.body.length : 0), 0) },
      meaning: { kind: 'rule', clauses: g.rules.length },
      composition: { policy: 'union' },
      relations: dependsOn.map(x => ({ type: 'depends-on', target: x })).concat(reads.map(x => ({ type: 'reads', target: x }))),
    }, g.rules.map(r => ({ headArgs: r.headArgs, body: r.body })));
  }
  for (const v of Object.values(model.views || {})) {
    const pageName = v.module || 'main';
    rec(v, 'view', pageName, {
      signature: { arity: v.arity, columns: v.columns.map(c => ({ name: c.name, type: c.type })) },
      subject: [{ ref: `relation:${v.name}`, role: 'defines' }],
      applicability: { stratum: v.stratum, recursive: Boolean(v.recursive) },
      meaning: { kind: 'view', definition: v.definition },
      composition: { policy: 'single' },
      relations: ((model.depGraph && model.depGraph.views && model.depGraph.views[v.name]) || []).map(x => ({ type: 'reads', target: x })),
    }, { query: v.query, recursive: Boolean(v.recursive) });
  }
  for (const c of model.constraints) {
    const pageName = c.module || 'main';
    const refs = [];
    for (const goal of c.body || []) if (goal.kind === 'Atom' && !refs.includes(goal.pred)) refs.push(goal.pred);
    rec(c, 'constraint', pageName, {
      subject: refs.map(x => ({ ref: `relation:${x}`, role: 'guards' })),
      applicability: { goals: c.body ? c.body.length : 0 },
      meaning: { kind: 'constraint' },
      composition: { policy: 'and' },
      relations: refs.map(x => ({ type: 'guards', target: x })),
    }, { body: c.body });
  }
  for (const op of Object.values(model.operations)) {
    const pageName = op.module || 'main';
    const written = [];
    for (const e of op.effects || []) if (!written.includes(e.table)) written.push(e.table);
    rec(op, 'operation', pageName, {
      signature: { params: op.params.map(p => ({ name: p.name, type: p.type })) },
      subject: written.map(x => ({ ref: `save-table:${x}`, role: 'writes' })),
      applicability: { requires: (op.requires || []).length },
      meaning: { kind: 'operation', where: (op.where || []).length, effects: (op.effects || []).length },
      composition: { policy: 'sequence' },
      relations: written.map(x => ({ type: 'writes', target: x }))
        .concat((op.requiresRefs || []).map(x => ({ type: 'requires', target: x }))),
    }, { params: op.params, requires: op.requires, where: op.where, effects: op.effects });
  }
  for (const cmd of Object.values(model.commands)) {
    const pageName = cmd.module || 'main';
    rec(cmd, 'command', pageName, {
      signature: { params: cmd.params.map(p => ({ name: p.name, type: p.type })) },
      meaning: { kind: 'command', operation: cmd.operation },
      composition: { policy: 'single' },
      relations: [{ type: 'invokes', target: cmd.operation }],
    }, { params: cmd.params, operation: cmd.operation, args: cmd.args });
  }

  // 页指纹：按「语义签名」排序后的规范 JSON，去 span / 去路径 → 对格式与书写顺序不敏感
  const pageFingerprint = (pageName) => {
    const p = pages.get(pageName);
    const records = sortByCanonical(p.records.map(r => stripSpans({
      id: r.id, kind: r.kind, signature: r.signature, subject: r.subject,
      applicability: r.applicability, meaning: r.meaning, composition: r.composition,
      relations: sortByCanonical(r.relations),
    })));
    return checksumOf({ name: p.name, records });
  };

  const pageList = Array.from(pages.values()).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const meta = (name) => metaByModule.get(name) || null;
  for (const p of pageList) {
    const m = meta(p.name);
    p.file = m ? m.rel : null;
    p.entry = m ? Boolean(m.entry) : false;
    p.exports = m ? m.exports.slice() : [];
    p.declCount = m ? m.declCount : null;
    p.fingerprint = pageFingerprint(p.name);
  }
  return {
    name: (meta('main') || {}).name || 'main',
    languageVersion: model.languageVersion,
    systemVersion: model.systemVersion,
    pages: pageList,
    catalog: model,
    contract: {
      languageVersion: model.languageVersion,
      systemVersion: model.systemVersion,
      contentPack: model.contentPack ? { name: model.contentPack.name, version: model.contentPack.version } : null,
      pages: pageList.map(p => ({ name: p.name, fingerprint: p.fingerprint })),
    },
  };
}

// ---------- 探针主流程 ----------
function pickContent(dir) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.chalkc')).sort();
  if (!files.length) return null;
  for (const pref of ['content.chalkc', 'duel.chalkc', 'campaign.chalkc', 'world.chalkc', 'kanto.chalkc']) {
    if (files.includes(pref)) return path.join(dir, pref);
  }
  return path.join(dir, files[0]);
}
function loadExample(ex) {
  const dir = path.join(ROOT, 'examples', ex);
  const sys = path.join(dir, 'system.chalk');
  const cp = pickContent(dir);
  const relOf = (f) => (f ? path.relative(ROOT, f).split(path.sep).join('/') : null);
  return loadModel({
    systemFile: relOf(sys),
    systemSource: fs.readFileSync(sys, 'utf8'),
    systemVersion: '1.0',
    contentSource: cp ? fs.readFileSync(cp, 'utf8') : null,
    contentFile: relOf(cp),
  });
}

let checks = 0, failed = 0;
function check(name, ok, detail) {
  checks++;
  if (!ok) { failed++; console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`); }
  return ok;
}

console.log('CHALK page-model probe：Rule 记录 → Page 规则页 → Rulebase 规则库（只读投影）\n');

// [1] 7 个示例：无损 1:1 覆盖 + 页指纹稳定
const examples = fs.readdirSync(path.join(ROOT, 'examples'), { withFileTypes: true })
  .filter(e => e.isDirectory() && fs.existsSync(path.join(ROOT, 'examples', e.name, 'system.chalk')))
  .map(e => e.name).sort();
console.log('[1] 投影无损性（7 个示例：目录对象 ↔ Rule 记录 1:1）');
console.log('  例         页  目录对象  Rule记录  覆盖  页指纹');
let totalPages = 0, totalObjs = 0, totalRecords = 0;
for (const ex of examples) {
  const model = loadExample(ex);
  const rb = buildRulebase(model);
  let catalog = 0;
  for (const t of Object.values(model.types)) if (t.kind === 'entity' || t.kind === 'enum') catalog++;
  catalog += Object.keys(model.tables).length;
  catalog += Object.keys(model.ruleGroups).length;
  catalog += Object.keys(model.views || {}).length;
  catalog += model.constraints.length;
  catalog += Object.keys(model.operations).length;
  catalog += Object.keys(model.commands).length;
  const records = rb.pages.reduce((s, p) => s + p.records.length, 0);
  const rb2 = buildRulebase(loadExample(ex));
  const stable = checksumOf(rb.contract) === checksumOf(rb2.contract);
  check(`${ex} 1:1 覆盖`, catalog === records, `catalog=${catalog} records=${records}`);
  check(`${ex} 投影确定`, stable);
  totalPages += rb.pages.length; totalObjs += catalog; totalRecords += records;
  console.log(`  ${ex.padEnd(10)} ${String(rb.pages.length).padStart(2)}  ${String(catalog).padStart(8)}  ${String(records).padStart(8)}  ${catalog === records ? '1:1' : '!!'}   ${rb.contract.pages.map(p => p.name + ':' + p.fingerprint).join(', ')}`);
}
console.log(`  合计       ${String(totalPages).padStart(2)}  ${String(totalObjs).padStart(8)}  ${String(totalRecords).padStart(8)}  ${totalObjs === totalRecords ? '1:1' : '!!'}\n`);

// [2] 多模块 = 多页（R3-B10 夹具）
console.log('[2] 多模块 → 多页（MODULE/IMPORT 即页边界）');
{
  const files = {
    'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nTABLE MainT { KEY(id) id Int };\n',
    'lib.chalk': 'MODULE lib\nTABLE LibT { KEY(id) id Int };\n',
  };
  const model = loadModel({
    systemFile: 'main.chalk', systemSource: files['main.chalk'],
    resolver: (rel) => ({ rel, source: files[rel] }),
  });
  const rb = buildRulebase(model);
  const names = rb.pages.map(p => p.name);
  check('两页', names.length === 2 && names.includes('app') && names.includes('lib'), names.join(','));
  check('对象归属页', rb.pages.find(p => p.name === 'app').schema.tables.includes('MainT') && rb.pages.find(p => p.name === 'lib').schema.tables.includes('LibT'));
  console.log(`  pages=${names.join(', ')}；app 表=[${rb.pages.find(p => p.name === 'app').schema.tables}]，lib 表=[${rb.pages.find(p => p.name === 'lib').schema.tables}]\n`);
}

// [3] 页指纹不变量（格式/注释/书写顺序不改；语义改变必改）
console.log('[3] 页指纹不变量（card 示例）');
{
  const base = fs.readFileSync(path.join(ROOT, 'examples/card/system.chalk'), 'utf8');
  const commented = '# 顶部注释\n\n' + base.replace(/\n/g, '\n\n') + '\n# 尾部注释\n';
  const m = base.match(/(RULE Playable[\s\S]*?\n}\n)([\s\S]*?)(RULE EnemyDown[\s\S]*?\n}\n)/);
  const swapped = base.replace(m[0], m[2] + m[3] + '\n' + m[1]);
  const changed = base.replace('mana >= cost', 'mana > cost');
  const fp = (src) => buildRulebase(loadModel({ systemFile: 'x.chalk', systemSource: src })).contract.pages[0].fingerprint;
  const f0 = fp(base), f1 = fp(commented), f2 = fp(swapped), f3 = fp(changed);
  check('加注释/空行不改指纹', f0 === f1, `${f0} vs ${f1}`);
  check('规则声明交换顺序不改指纹', f0 === f2, `${f0} vs ${f2}`);
  check('语义改变必改指纹', f0 !== f3, `${f0} vs ${f3}`);
  console.log(`  基线 ${f0}｜加注释/空行 ${f1}（${f0 === f1 ? '同' : '异'}）｜规则换序 ${f2}（${f0 === f2 ? '同' : '异'}）｜改比较运算 ${f3}（${f0 !== f3 ? '异 ✓' : '同 ✗'}）\n`);
}

// [4] 一条 Rule 记录的样子（card · Playable）
console.log('\n[4] Rule 记录样例（card · Playable）');
{
  const rb = buildRulebase(loadExample('card'));
  const r = rb.pages[0].records.find(x => x.name === 'Playable');
  const view = {
    id: r.id, kind: r.kind, signature: r.signature, subject: r.subject,
    applicability: r.applicability, meaning: r.meaning, composition: r.composition,
    relations: r.relations, provenance: r.provenance,
  };
  console.log(JSON.stringify(view, null, 2).split('\n').map(l => '  ' + l).join('\n'));
}

console.log(`\nRESULT: ${failed === 0 ? 'PASS' : 'FAIL'} (checks=${checks}, failed=${failed})`);
process.exit(failed === 0 ? 0 : 1);
