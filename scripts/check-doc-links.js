#!/usr/bin/env node
'use strict';

// CHALK 文档链接检查（0.2 WP6 出口判据「文档链接 0 断链」）
// 扫描范围：README.md、docs/**/*.md、docs/**/*.html、plugins/**/*.md 中的相对链接（Markdown 链接/图片、HTML href/src）。
// 跳过：http(s)/mailto/anchor/盘符绝对路径，以及含 { } < > 的模板占位符（如 docs/{...}）。
// 用法：node scripts/check-doc-links.js [--json]；退出码 0 = 0 断链，1 = 存在断链。

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JSON_OUT = process.argv.includes('--json');

function walk(relDir, out) {
  const abs = path.join(ROOT, relDir);
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = relDir + '/' + ent.name;
    if (ent.isDirectory()) walk(rel, out);
    else if (/\.(md|html?)$/.test(ent.name)) out.push(rel);
  }
  return out;
}

const files = ['README.md', ...walk('docs', []), ...walk('plugins', [])];
const broken = [];
let checked = 0;

function skipTarget(t) {
  return !t || /^(?:https?:|mailto:|tel:|#|javascript:|data:)/i.test(t) || /^[a-zA-Z]:/.test(t) || /[{}<>]/.test(t);
}

function checkTarget(fileRel, raw) {
  const noAnchor = raw.split('#')[0].split('?')[0].trim();
  if (skipTarget(noAnchor)) return;
  let t = noAnchor;
  try { t = decodeURI(t); } catch (e) { /* keep */ }
  const dir = path.posix.dirname(fileRel);
  const target = path.posix.normalize(path.posix.join(dir, t));
  checked++;
  const abs = path.join(ROOT, target);
  if (!fs.existsSync(abs)) broken.push({ file: fileRel, target: raw, resolved: target });
}

for (const rel of files) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (rel.endsWith('.md')) {
    const re = /\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\s*\)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const raw = m[1].replace(/^<|>$/g, '');
      checkTarget(rel, raw);
    }
  } else {
    const re = /\b(?:href|src)\s*=\s*"([^"]+)"/g;
    let m;
    while ((m = re.exec(text)) !== null) checkTarget(rel, m[1]);
  }
}

if (JSON_OUT) {
  console.log(JSON.stringify({ files: files.length, checked, broken }, null, 2));
} else {
  console.log(`DOC-LINKS files=${files.length} checked=${checked} broken=${broken.length}`);
  for (const b of broken) console.log(`  BROKEN ${b.file} -> ${b.target} (resolved: ${b.resolved})`);
  console.log(broken.length ? 'DOC-LINKS FAIL' : 'DOC-LINKS PASS');
}
process.exit(broken.length ? 1 : 0);
