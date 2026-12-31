'use strict';

// R3 模块装载（不触碰文件系统：导入文件由 Host 注入的 resolver 读取）
// 语义见 docs/spec/CHALK-R3-SUBSET.md §3。

const { ChalkError } = require('../core/diagnostics');
const { parseSystem } = require('../core/parser');

function normalizeRel(p) {
  const parts = [];
  for (const seg of String(p).replace(/\\/g, '/').split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (parts.length && parts[parts.length - 1] !== '..') parts.pop();
      else parts.push('..');
    } else parts.push(seg);
  }
  return parts.join('/');
}

function dirnamePosix(p) {
  const i = p.lastIndexOf('/');
  return i < 0 ? '' : p.slice(0, i);
}

function joinRel(dir, rel) {
  return normalizeRel(dir ? dir + '/' + rel : rel);
}

function basenameNoExt(p) {
  const b = p.slice(p.lastIndexOf('/') + 1);
  const d = b.lastIndexOf('.');
  return d > 0 ? b.slice(0, d) : b;
}

function modErr(code, message, span, related = []) {
  const s = span || {};
  return new ChalkError(code, message, {
    file: s.file || null, line: s.line == null ? null : s.line, col: s.col == null ? null : s.col,
    phase: 'load', related,
  });
}

/**
 * 装载入口文件与其递归 IMPORT 的模块图。
 * resolver(relPath) → { rel, source }；relPath 为相对装载根的规范化路径。
 * 返回 modules 为导入后序（被依赖者在前，入口在最后）。
 */
function loadModules(opts) {
  const entryRel = normalizeRel(opts.entryFile || 'main.chalk');
  const entrySource = opts.entrySource;
  const resolver = typeof opts.resolver === 'function' ? opts.resolver : null;
  const cache = new Map();
  const visiting = new Set();
  const stackRels = [];
  // 与 stackRels 平行：stackSpans[i] 是进入 stackRels[i] 的那条 IMPORT（入口为 null）
  const stackSpans = [];
  const order = [];

  // 环上 related：每个环节点给出「该节点文件发出的环内 IMPORT」位置：
  // 节点 i（非最后）→ 它指向 i+1 的那条 IMPORT，即 stackSpans[i+1]（该 span 的 file 就是 stackRels[i]）；
  // 最后一个节点 → 触发回边的 backSpan（位于当前文件，即 stackRels[last]）。
  function cycleRelated(idx, backSpan) {
    const out = [];
    const last = stackRels.length - 1;
    for (let i = idx; i <= last; i++) {
      const sp = (i === last ? backSpan : stackSpans[i + 1]) || null;
      out.push({ kind: 'import-cycle', file: stackRels[i], line: sp ? sp.line : null, col: sp ? sp.col : null });
    }
    return out;
  }

  function load(rel, source, isEntry, fromImport) {
    visiting.add(rel);
    stackRels.push(rel);
    stackSpans.push(fromImport ? fromImport.span : null);
    try {
      if (/^\s*CONTENT\s+PACK\b/.test(source)) {
        throw modErr('E_MODULE_IMPORT', `不能导入/装载内容包作为模块: ${rel}`, fromImport && fromImport.span);
      }
      const ast = parseSystem(source, rel);
      const moduleName = ast.moduleName || (isEntry ? 'main' : basenameNoExt(rel));
      const dir = dirnamePosix(rel);
      for (const imp of ast.imports) {
        const targetRel = joinRel(dir, imp.path);
        if (targetRel.startsWith('..')) {
          throw modErr('E_MODULE_IMPORT', `IMPORT 路径越出装载根: ${imp.path}`, imp.span);
        }
        if (visiting.has(targetRel)) {
          const idx = stackRels.indexOf(targetRel);
          const related = cycleRelated(idx, imp.span);
          const chain = stackRels.slice(idx).concat(targetRel).join(' -> ');
          throw modErr('E_MODULE_CYCLE', `模块导入环: ${chain}`, imp.span, related);
        }
        if (cache.has(targetRel)) { imp.resolvedRel = targetRel; continue; }
        if (!resolver) {
          throw modErr('E_MODULE_IMPORT', `IMPORT 需要宿主提供模块解析器: ${imp.path}`, imp.span);
        }
        let res;
        try {
          res = resolver(targetRel);
        } catch (e) {
          const detail = e && e.message ? e.message : '未知错误';
          throw modErr('E_MODULE_IMPORT', `导入失败: ${imp.path}（${detail}）`, imp.span);
        }
        if (!res || typeof res.source !== 'string') {
          throw modErr('E_MODULE_IMPORT', `导入失败: ${imp.path}（解析器未返回源码）`, imp.span);
        }
        const resolvedRel = normalizeRel(res.rel || targetRel);
        if (visiting.has(resolvedRel)) {
          const idx = stackRels.indexOf(resolvedRel);
          const related = cycleRelated(idx, imp.span);
          const chain = stackRels.slice(idx).concat(resolvedRel).join(' -> ');
          throw modErr('E_MODULE_CYCLE', `模块导入环: ${chain}`, imp.span, related);
        }
        if (cache.has(resolvedRel)) { imp.resolvedRel = resolvedRel; continue; }
        load(resolvedRel, res.source, false, { span: imp.span });
        imp.resolvedRel = resolvedRel; // 0.4 S-11：IMPORT ... AS 别名绑定的目标模块（expandModules 用）
      }
      const mod = {
        rel, file: rel, name: moduleName, source, ast,
        imports: ast.imports, exports: ast.exports,
        templates: ast.templates, decls: ast.decls, applies: ast.applies,
        isEntry,
      };
      cache.set(rel, mod);
      order.push(mod);
    } finally {
      stackRels.pop();
      stackSpans.pop();
      visiting.delete(rel);
    }
  }

  load(entryRel, entrySource, true, null);
  return { entryRel, modules: order, byRel: cache };
}

module.exports = { loadModules, normalizeRel, joinRel, dirnamePosix };
