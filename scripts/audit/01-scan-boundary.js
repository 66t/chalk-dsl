'use strict';
// 01 审计 · C 单元扫描脚本（只读；不进 run-all）
// 用途：全仓检索"HP 负值靠约束回滚"旧语义的落点，以及标量边界能力（MAX/MIN/CLAMP）的有无。
// 运行：node scripts/audit/01-scan-boundary.js [--json]
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', '.workbuddy', 'archive', '.chalk-tmp', 'build', '.gradle']);
const SCAN_ROOTS = ['src', 'examples', 'tests', 'docs/spec', 'docs/CHALK-TUTORIAL.md', 'docs/CHALK-BOOK.md',
  'docs/manual', 'plugins/rider-chalk/samples', 'scripts', 'prototypes'];
const EXT = new Set(['.js', '.mjs', '.chalk', '.chalkc', '.md', '.html', '.json', '.kt']);

const PATTERNS = [
  { id: 'CONSTRAINT_NEG', re: /(NonNegative|WithinMax)/ },
  { id: 'HP_LT_ZERO', re: /\bhp\s*<\s*0\b/i },
  { id: 'NEW_HP_SUB', re: /\bnew_hp\s*=\s*[A-Za-z_][\w]*_hp\s*-\s*[A-Za-z_]/ },
  { id: 'E_INVARIANT', re: /\bE_INVARIANT\b/ },
  { id: 'SCALAR_CLAMP', re: /\bCLAMP\s*\(|\bMAX\s*\(\s*0\s*,|\bMIN\s*\(\s*\d+\s*,/ },
  { id: 'HP_LE_ZERO', re: /\bhp\s*<=\s*0\b/i },
  { id: 'HP_OLD_STRICT', re: /\bhp\s*<\s*0\b|HpNonNegative|EnemyHpNonNegative/ },
];

function walk(target, out = []) {
  const abs = path.join(ROOT, target);
  if (!fs.existsSync(abs)) return out;
  const st = fs.statSync(abs);
  if (st.isFile()) { out.push(abs); return out; }
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(abs, e.name);
    if (e.isDirectory()) walk(path.relative(ROOT, p), out);
    else if (EXT.has(path.extname(e.name))) out.push(p);
  }
  return out;
}

const files = [];
for (const r of SCAN_ROOTS) walk(r, files);

function readText(p) {
  const buf = fs.readFileSync(p);
  const s = buf.toString('utf8');
  return s;
}

const hits = [];
const byPattern = {};
for (const p of files) {
  const rel = path.relative(ROOT, p).replace(/\\/g, '/');
  let s;
  try { s = readText(p); } catch (e) { continue; }
  const lines = s.split('\n');
  for (let i = 0; i < lines.length; i++) {
    for (const pat of PATTERNS) {
      if (pat.re.test(lines[i])) {
        hits.push({ file: rel, line: i + 1, pattern: pat.id, text: lines[i].trim().slice(0, 160) });
        byPattern[pat.id] = (byPattern[pat.id] || 0) + 1;
      }
    }
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ hits, byPattern, files: files.length }, null, 2));
} else {
  console.log('FILES_SCANNED=' + files.length);
  console.log('BY_PATTERN=' + JSON.stringify(byPattern));
  console.log('TOTAL_HITS=' + hits.length);
  for (const h of hits) console.log(`${h.pattern}\t${h.file}:${h.line}\t${h.text}`);
}
