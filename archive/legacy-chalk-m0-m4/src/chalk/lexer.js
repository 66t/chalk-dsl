/* CHALK v1.0 Lexer — no eval, no regex-driven grammar; emits typed tokens with line/col. */
'use strict';

const KEYWORDS = new Set([
  'GAME', 'TYPE', 'ENUM', 'PROPERTY', 'DEFAULT', 'MIN', 'MAX', 'REQUIRED',
  'RELATION', 'FUNCTIONAL', 'RULE', 'DERIVE', 'CONSTRAINT',
  'ACTION', 'REQUIRES', 'WHERE', 'EFFECTS', 'add', 'del', 'set',
  'PHASE', 'ALLOWED', 'ADVANCE', 'WHEN', 'END',
  'COMMAND', 'RANDOM', 'IN', 'ROLL',
  'CONTENT', 'PACK', 'VERSION', 'FACT',
  'not', 'true', 'false',
  'COUNT', 'SUM', 'PRODUCT',
]);

const TWO_CHAR = new Set([':-', '->', '<=', '>=', '==', '!=']);
const ONE_CHAR = new Set(['(', ')', ',', '.', ':', '[', ']', '{', '}', '+', '-', '*', '/', '%', '<', '>', '=', '?', '@']);

class ChalkSyntaxError extends Error {
  constructor(code, message, line, col, file) {
    super(message);
    this.name = 'ChalkSyntaxError';
    this.code = code;
    this.line = line;
    this.col = col;
    this.file = file || '';
  }
}

function tokenize(src, file) {
  const tokens = [];
  let i = 0, line = 1, col = 1;
  const n = src.length;
  const err = (msg, l = line, c = col) => { throw new ChalkSyntaxError('E_PARSE', msg, l, c, file); };
  const adv = (k = 1) => { for (let j = 0; j < k; j++) { if (src[i] === '\n') { line++; col = 1; } else col++; i++; } };
  const push = (type, value, l, c) => tokens.push({ type, value, line: l, col: c });

  while (i < n) {
    const ch = src[i];
    if (ch === '\n' || ch === '\r' || ch === ' ' || ch === '\t') { adv(); continue; }
    if (ch === '#') { while (i < n && src[i] !== '\n') adv(); continue; }
    const l = line, c = col;
    if (ch === '"') {
      adv();
      let out = '';
      let closed = false;
      while (i < n) {
        if (src[i] === '\n') err('字符串不能跨行', l, c);
        if (src[i] === '"') { adv(); closed = true; break; }
        if (src[i] === '\\') {
          adv();
          const e = src[i];
          if (e === '"') out += '"'; else if (e === '\\') out += '\\';
          else if (e === 'n') out += '\n'; else if (e === 't') out += '\t';
          else err('未知字符串转义 \\' + e);
          adv();
        } else { out += src[i]; adv(); }
      }
      if (!closed) err('字符串未闭合', l, c);
      push('string', out, l, c);
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < n && /[0-9]/.test(src[j])) j++;
      let isFloat = false;
      if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) {
        isFloat = true; j++;
        while (j < n && /[0-9]/.test(src[j])) j++;
      }
      const raw = src.slice(i, j);
      adv(j - i);
      push(isFloat ? 'float' : 'int', isFloat ? parseFloat(raw) : parseInt(raw, 10), l, c);
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
      const word = src.slice(i, j);
      adv(j - i);
      push(KEYWORDS.has(word) ? 'keyword' : 'ident', word, l, c);
      continue;
    }
    if (ch === '?' || ch === '@') {
      const prefix = ch;
      adv();
      let j = i;
      if (j < n && /[A-Za-z_]/.test(src[j])) {
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        const name = src.slice(i, j);
        adv(j - i);
        push(prefix === '?' ? 'var' : 'enum', name, l, c);
        continue;
      }
      err(prefix === '?' ? '变量名 ? 后需要标识符' : '枚举字面量 @ 后需要标识符', l, c);
    }
    const two = src.slice(i, i + 2);
    if (TWO_CHAR.has(two)) { push('op', two, l, c); adv(2); continue; }
    if (ONE_CHAR.has(ch)) {
      push(ch === '=' || ch === '<' || ch === '>' || ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' ? 'op' : ch, ch, l, c);
      adv();
      continue;
    }
    err('非法字符 ' + JSON.stringify(ch), l, c);
  }
  push('eof', null, line, col);
  return tokens;
}

module.exports = { KEYWORDS, ChalkSyntaxError, tokenize };
