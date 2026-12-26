'use strict';

/** 统一诊断错误：不包含堆栈，Host API 直接序列化。 */
class ChalkError extends Error {
  constructor(code, message, opts = {}) {
    super(message || code);
    this.name = 'ChalkError';
    this.code = code;
    this.file = opts.file || null;
    this.line = Number.isInteger(opts.line) ? opts.line : null;
    this.col = Number.isInteger(opts.col) ? opts.col : null;
    this.phase = opts.phase || 'load';
    this.data = opts.data || undefined;
    this.related = Array.isArray(opts.related) ? opts.related : [];
  }

  at(span) {
    if (span && this.file == null) this.file = span.file || null;
    if (span && this.line == null) this.line = span.line || null;
    if (span && this.col == null) this.col = span.col || null;
    return this;
  }

  toDiagnostic() {
    return {
      severity: 'error',
      code: this.code,
      message: this.message,
      file: this.file,
      line: this.line,
      col: this.col,
      related: this.related,
      phase: this.phase,
    };
  }

  toJSON() {
    return this.toDiagnostic();
  }
}

function fail(code, message, opts = {}) {
  throw new ChalkError(code, message, opts);
}

function asDiagnostics(err) {
  if (err instanceof ChalkError) return [err.toDiagnostic()];
  return [{
    severity: 'error',
    code: 'E_INTERNAL',
    message: '内部错误',
    file: null,
    line: null,
    col: null,
    related: [],
    phase: 'host',
  }];
}

module.exports = { ChalkError, fail, asDiagnostics };
