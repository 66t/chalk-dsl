'use strict';

/**
 * 确定性 canonical JSON：
 * - 对象键按码点排序；
 * - 数组保持给定顺序（调用方负责稳定排序表/行/日志顺序）；
 * - 无多余空白；
 * - 拒绝 undefined / 非有限数 / 函数等不可序列化值。
 */
function canonicalStringify(value) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'number') {
    if (!Number.isFinite(value)) throw new Error('canonical JSON 不支持非有限数');
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (t === 'string' || t === 'boolean') return JSON.stringify(value);
  if (t === 'undefined') throw new Error('canonical JSON 不支持 undefined');
  if (Array.isArray(value)) {
    return '[' + value.map(v => canonicalStringify(v)).join(',') + ']';
  }
  if (t === 'object') {
    const keys = Object.keys(value).sort();
    const parts = [];
    for (const k of keys) {
      if (value[k] === undefined) throw new Error(`canonical JSON 不支持 undefined 字段: ${k}`);
      parts.push(JSON.stringify(k) + ':' + canonicalStringify(value[k]));
    }
    return '{' + parts.join(',') + '}';
  }
  throw new Error(`canonical JSON 不支持类型: ${t}`);
}

/** FNV-1a 32 位（UTF-8 字节），返回 8 位十六进制。 */
function fnv1a32(str) {
  const bytes = Buffer.from(str, 'utf8');
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function checksumOf(obj) {
  return 'fnv1a:' + fnv1a32(canonicalStringify(obj));
}

module.exports = { canonicalStringify, fnv1a32, checksumOf };
