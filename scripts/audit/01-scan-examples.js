'use strict';
// 01 审计 · B 单元扫描脚本（只读；不进 run-all）
// 用途：对 examples/ 全量统计 RULE / 同名组 / 约束 / 视图 / 操作 / 命令 / 关键字用法。
// 运行：node scripts/audit/01-scan-examples.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const EX = path.join(ROOT, 'examples');

function files(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p));
    else if (/\.chalkc?$/.test(e.name)) out.push(p);
  }
  return out.sort();
}

// 去注释（保留行号与列数）：# 与 // 到行尾；不在字符串内的才算
function stripComments(src) {
  let out = '';
  let i = 0;
  let inStr = false;
  while (i < src.length) {
    const c = src[i];
    if (inStr) {
      out += c;
      if (c === '\\') { out += src[i + 1] || ''; i += 2; continue; }
      if (c === '"') inStr = false;
      i++;
      continue;
    }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === '#' || (c === '/' && src[i + 1] === '/')) {
      while (i < src.length && src[i] !== '\n') { out += ' '; i++; }
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

const KW = ['NOT', 'EXISTS', 'IN', 'AND', 'OR', 'DISTINCT', 'COUNT', 'UNION', 'GROUP', 'HAVING', 'LIMIT', 'JOIN', 'ORDER', 'RANDOM', 'MAX', 'MIN', 'CLAMP', 'IF', 'ELSE'];
const kwRe = (k) => new RegExp('\\b' + k + '\\b', 'g');
const count = (s, k) => (s.match(kwRe(k)) || []).length;

const per = [];
const nameMap = new Map(); // name -> [{file,line,bodyLines,conds}]
const notLines = [];

for (const f of files(EX)) {
  const raw = fs.readFileSync(f, 'utf8');
  const src = stripComments(raw);
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const lines = raw.split('\n');
  const stat = {
    file: rel,
    lines: lines.length,
    rawLines: raw.split('\n').length,
    rule: 0, constraint: 0, view: 0, operation: 0, command: 0,
    table: (src.match(/\bTABLE\s+\w+/g) || []).length,
    saveTable: (src.match(/\bSAVE\s+TABLE\b/g) || []).length,
    enum: (src.match(/\bENUM\s+\w+/g) || []).length,
    type: (src.match(/\bTYPE\s+\w+/g) || []).length,
    kw: {},
  };
  for (const k of KW) stat.kw[k] = count(src, k);

  // RULE 块：抓同名、行号与块体行数
  const re = /^[ \t]*RULE\s+([A-Za-z_]\w*)/gm;
  let m;
  while ((m = re.exec(src))) {
    const line = src.slice(0, m.index).split('\n').length;
    // 找块体
    const braceStart = src.indexOf('{', m.index);
    let depth = 0, end = braceStart;
    for (let i = braceStart; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
    }
    const bodyRaw = src.slice(braceStart + 1, end);
    const conds = bodyRaw.split('\n').map(s => s.trim()).filter(Boolean);
    const key = m[1];
    if (!nameMap.has(key)) nameMap.set(key, []);
    nameMap.get(key).push({ file: rel, line, bodyLines: conds.length, first: conds[0] || '' });
    stat.rule++;
  }
  stat.constraint = (src.match(/\bCONSTRAINT\s+\w+/g) || []).length;
  stat.view = (src.match(/\bVIEW\s+\w+/g) || []).length;
  stat.operation = (src.match(/\bOPERATION\s+\w+/g) || []).length;
  stat.command = (src.match(/\bCOMMAND\s+\w+/g) || []).length;
  per.push(stat);

  // NOT 出现行（用于归因）
  src.split('\n').forEach((l, idx) => {
    if (/\bNOT\b/.test(l)) notLines.push({ file: rel, line: idx + 1, text: l.trim() });
  });
}

const totals = per.reduce((a, s) => {
  for (const k of ['lines', 'rule', 'constraint', 'view', 'operation', 'command', 'table', 'saveTable', 'enum', 'type']) a[k] = (a[k] || 0) + s[k];
  for (const k of KW) a['kw_' + k] = (a['kw_' + k] || 0) + s.kw[k];
  return a;
}, {});

const dups = [];
for (const [name, list] of nameMap) if (list.length > 1) dups.push({ name, count: list.length, where: list });

console.log('=== PER-FILE ===');
for (const s of per) {
  console.log([s.file, 'lines=' + s.lines, 'RULE=' + s.rule, 'CONSTRAINT=' + s.constraint, 'VIEW=' + s.view,
    'OP=' + s.operation, 'CMD=' + s.command, 'TABLE=' + s.table, 'SAVE=' + s.saveTable, 'ENUM=' + s.enum, 'TYPE=' + s.type,
    'NOT=' + s.kw.NOT, 'EXISTS=' + s.kw.EXISTS, 'IN=' + s.kw.IN, 'COUNT=' + s.kw.COUNT, 'DISTINCT=' + s.kw.DISTINCT,
    'GROUP=' + s.kw.GROUP, 'HAVING=' + s.kw.HAVING, 'UNION=' + s.kw.UNION, 'LIMIT=' + s.kw.LIMIT].join(' '));
}
console.log('=== TOTALS ===');
console.log(JSON.stringify(totals, null, 0));
console.log('=== DUP GROUPS ===');
for (const d of dups) {
  console.log(`- ${d.name} x${d.count}`);
  for (const w of d.where) console.log(`    ${w.file}:${w.line} body=${w.bodyLines} first="${w.first.slice(0, 60)}"`);
}
console.log('=== NOT LINES (' + notLines.length + ') ===');
for (const n of notLines) console.log(`  ${n.file}:${n.line}  ${n.text.slice(0, 130)}`);
