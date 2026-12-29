'use strict';
// 01 审计 · A 单元用量统计（只读；不进 run-all）
// 用途：统计 7 套示例与测试对语言各构造的使用次数，识别"零使用能力"。
// 运行：node scripts/audit/01-scan-capability-usage.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

function files(dir, re) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p, re));
    else if (re.test(e.name)) out.push(p);
  }
  return out;
}

function stripComments(src) {
  let out = '', i = 0, inStr = false;
  while (i < src.length) {
    const c = src[i];
    if (inStr) {
      out += c;
      if (c === '\\') { out += src[i + 1] || ''; i += 2; continue; }
      if (c === '"') inStr = false;
      i++; continue;
    }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === '#' || (c === '/' && src[i + 1] === '/')) {
      while (i < src.length && src[i] !== '\n') { out += ' '; i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
}

const KW = ['TABLE', 'SAVE', 'TYPE', 'ENUM', 'RULE', 'CONSTRAINT', 'OPERATION', 'COMMAND', 'REQUIRES',
  'WHERE', 'EFFECTS', 'VIEW', 'TEMPLATE', 'APPLY', 'MODULE', 'IMPORT', 'EXPORT', 'CONTENT', 'PACK',
  'SELECT', 'JOIN', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'UNION', 'DISTINCT', 'EXISTS', 'IN', 'NOT',
  'AND', 'OR', 'RANDOM', 'add', 'del', 'set'];
const FUNCS = ['COUNT', 'SUM', 'MIN', 'MAX', 'PRODUCT'];

function scan(label, gl) {
  const counts = {};
  for (const k of KW) counts[k] = 0;
  for (const f of FUNCS) counts['FN_' + f] = 0;
  counts.NAMED_ATOM = 0;
  counts.FILE = 0;
  counts.LINES = 0;
  for (const p of gl) {
    const raw = fs.readFileSync(p, 'utf8');
    const s = stripComments(raw);
    counts.FILE++;
    counts.LINES += raw.split('\n').length;
    for (const k of KW) counts[k] += (s.match(new RegExp('\\b' + k + '\\b', 'g')) || []).length;
    for (const f of FUNCS) counts['FN_' + f] += (s.match(new RegExp('\\b' + f + '\\s*\\(', 'g')) || []).length;
    // 命名绑定原子：`Atom(col: term`（排除 OPERATION 参数声明 `name: Type`）
    counts.NAMED_ATOM += (s.match(/[A-Za-z_]\w*\s*\([^()\n]*\b[a-z_]\w*\s*:\s*[A-Za-z_@"]/g) || []).length;
  }
  console.log('== ' + label + ' ==');
  const line1 = [], line2 = [];
  for (const k of KW) (counts[k] ? line1 : []).push(k + '=' + counts[k]);
  const zero = KW.filter(k => !counts[k]);
  line2.push('ZERO_USE=' + zero.join(','));
  console.log('USED: ' + line1.join(' '));
  for (const f of FUNCS) line2.push('FN_' + f + '=' + counts['FN_' + f]);
  line2.push('NAMED_ATOM=' + counts.NAMED_ATOM, 'FILES=' + counts.FILE, 'RAW_LINES=' + counts.LINES);
  console.log(line2.join(' '));
  console.log('');
}

scan('examples (all .chalk/.chalkc)', files(path.join(ROOT, 'examples'), /\.chalkc?$/));
scan('tests (.js)', files(path.join(ROOT, 'tests'), /\.js$/));
scan('src (.js)', files(path.join(ROOT, 'src'), /\.js$/));
