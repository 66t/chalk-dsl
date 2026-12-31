'use strict';

const { ChalkError } = require('./diagnostics');
const lang = require('./lang');

const KEYWORDS = new Set([
  'TABLE', 'SAVE', 'TYPE', 'ENUM', 'KEY', 'PRIMARY', 'RULE', 'CONSTRAINT',
  'OPERATION', 'COMMAND', 'REQUIRES', 'WHERE', 'EFFECTS',
  'SELECT', 'DISTINCT', 'FROM', 'JOIN', 'ON', 'ORDER', 'BY', 'ASC', 'DESC',
  'LIMIT', 'AS', 'NOT', 'EXISTS', 'IN', 'AND', 'OR',
  'GROUP', 'HAVING', 'UNION', 'VIEW',
  'CONTENT', 'PACK', 'VERSION',
  'MODULE', 'IMPORT', 'EXPORT', 'TEMPLATE', 'APPLY', 'BEGIN', 'END',
  'add', 'del', 'set', 'true', 'false',
]);

const TWO_CHAR = new Set(['->', '<>', '<=', '>=']);
const ONE_CHAR = new Set([
  '(', ')', '{', '}', '[', ']', ',', '.', ':', ';',
  '+', '-', '*', '/', '%', '<', '>', '=',
]);
const MAX_SAFE = Number.MAX_SAFE_INTEGER;

// 关键字 = 0.1 关键字表（KEYWORDS）+ 当前语言版本保留字（0.2：IF/ELSE；见 src/core/lang.js 与 13 §3.1）。
function isKeyword(word) {
  if (KEYWORDS.has(word)) return true;
  const reserved = lang.reserved();
  return reserved.length > 0 && reserved.includes(word);
}

/**
 * 词法分析：注释、字符串、安全整数、浮点、@枚举字面量、行列位置。
 * 不建正则文法；标识符/关键字区分大小写。
 */
function tokenize(src, file = '<input>') {
  const tokens = [];
  const n = src.length;
  let i = 0;
  let line = 1;
  let col = 1;

  const err = (code, message, l = line, c = col) => {
    throw new ChalkError(code, message, { file, line: l, col: c, phase: 'load' });
  };
  const adv = (k = 1) => {
    for (let j = 0; j < k; j++) {
      if (src[i] === '\n') { line++; col = 1; } else { col++; }
      i++;
    }
  };
  let curStart = 0;
  const push = (type, value, l, c, extra = {}) => {
    tokens.push(Object.assign({ type, value, file, line: l, col: c, offset: curStart, end: i }, extra));
  };

  while (i < n) {
    const ch = src[i];
    if (ch === '\n' || ch === '\r' || ch === ' ' || ch === '\t') { adv(); continue; }
    if (ch === '#' || (ch === '/' && src[i + 1] === '/') || (ch === '-' && src[i + 1] === '-')) {
      while (i < n && src[i] !== '\n') adv();
      continue;
    }
    const l = line;
    const c = col;
    curStart = i;

    if (ch === '"') {
      adv();
      let out = '';
      let closed = false;
      while (i < n) {
        const cur = src[i];
        if (cur === '\n' || cur === '\r') err('E_LEX_UNTERMINATED_STRING', '字符串不能跨行', l, c);
        if (cur === '"') { adv(); closed = true; break; }
        if (cur === '\\') {
          adv();
          const e = src[i];
          if (e === '"') out += '"';
          else if (e === '\\') out += '\\';
          else if (e === 'n') out += '\n';
          else if (e === 't') out += '\t';
          else err('E_LEX_INVALID_ESCAPE', '未知字符串转义 \\' + String(e || ''), l, c);
          if (i < n) adv();
        } else {
          out += cur;
          adv();
        }
      }
      if (!closed) err('E_LEX_UNTERMINATED_STRING', '字符串未闭合', l, c);
      push('string', out, l, c);
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      let isFloat = false;
      while (j < n && /[0-9]/.test(src[j])) j++;
      if (src[j] === '.') {
        isFloat = true;
        j++;
        if (!/[0-9]/.test(src[j] || '')) err('E_LEX_FLOAT_FORMAT', '浮点字面量缺少小数位', l, c);
        while (j < n && /[0-9]/.test(src[j])) j++;
      }
      const raw = src.slice(i, j);
      adv(j - i);
      if (isFloat) {
        const value = Number(raw);
        if (!Number.isFinite(value)) err('E_LEX_FLOAT_RANGE', '浮点字面量超出范围', l, c);
        push('float', value, l, c, { raw });
      } else {
        const value = Number(raw);
        if (!Number.isSafeInteger(value)) err('E_LEX_INTEGER_RANGE', '整数超出安全范围: ' + raw, l, c);
        push('int', value, l, c, { raw });
      }
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
      const word = src.slice(i, j);
      adv(j - i);
      if (isKeyword(word)) push('kw', word, l, c);
      else push('ident', word, l, c);
      continue;
    }

    if (ch === '@') {
      adv();
      let j = i;
      if (j < n && /[A-Za-z_]/.test(src[j])) {
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        const name = src.slice(i, j);
        adv(j - i);
        push('enum', name, l, c, { raw: '@' + name });
        continue;
      }
      err('E_LEX_UNEXPECTED_CHAR', '@ 后需要枚举值标识符', l, c);
    }

    if (ch === '$') {
      // R3 模板参数记号 $name（仅 TEMPLATE 体内合法，由 parser 约束）
      let j = i + 1;
      if (j < n && /[A-Za-z_]/.test(src[j])) {
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        const name = src.slice(i + 1, j);
        adv(j - i);
        push('param', name, l, c, { raw: '$' + name });
        continue;
      }
      err('E_LEX_UNEXPECTED_CHAR', '$ 后需要参数名标识符', l, c);
    }

    const two = src.slice(i, i + 2);
    if (TWO_CHAR.has(two)) { push('op', two, l, c); adv(2); continue; }
    if (ONE_CHAR.has(ch)) {
      const type = '+-*/%<>='.includes(ch) ? 'op' : 'punct';
      push(type, ch, l, c);
      adv();
      continue;
    }

    err('E_LEX_UNEXPECTED_CHAR', '非法字符 ' + JSON.stringify(ch), l, c);
  }

  push('eof', null, line, col);
  return tokens;
}

module.exports = { KEYWORDS, tokenize, MAX_SAFE };
