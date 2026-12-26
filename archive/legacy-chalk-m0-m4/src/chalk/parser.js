/* CHALK v1.0 Parser — recursive descent over Token stream, produces formal AST. */
'use strict';

const { tokenize, ChalkSyntaxError } = require('./lexer');
const { Ast } = require('./ast');

const PURE_FUNCS = new Set(['min', 'max', 'floor', 'ceil', 'abs']);
const AGG_FUNCS = new Set(['COUNT', 'SUM', 'MIN', 'MAX', 'PRODUCT']);
const CMP_OPS = new Set(['<', '<=', '>', '>=', '==', '!=']);

class Parser {
  constructor(tokens, file) {
    this.tokens = tokens;
    this.file = file || '';
    this.i = 0;
  }
  peek(k = 0) { return this.tokens[Math.min(this.i + k, this.tokens.length - 1)]; }
  next() { return this.tokens[this.i++]; }
  at(type, value) { const t = this.peek(); return t.type === type && (value == null || t.value === value); }
  kw(word) { return this.at('keyword', word); }
  expect(type, value) {
    const t = this.peek();
    if (!this.at(type, value)) this.fail(`期望 ${value || type}，实际 ${t.value == null ? t.type : JSON.stringify(t.value)}`, t);
    return this.next();
  }
  expectKw(word) { return this.expect('keyword', word); }
  dot() { this.expect('.', '.'); }
  fail(msg, t = this.peek()) { throw new ChalkSyntaxError('E_PARSE', msg, t.line, t.col, this.file); }

  ident() { return this.expect('ident'); }
  typeExpr() {
    const t = this.peek();
    if (this.kw('ENUM') && this.peek(1).type === '(') {
      this.next(); this.expect('('); const inner = this.ident(); this.expect(')');
      return { kind: 'EnumType', name: inner.value, line: t.line, col: t.col };
    }
    const id = this.ident();
    return { kind: 'NamedType', name: id.value, line: id.line, col: id.col };
  }

  parseSystem() {
    this.expectKw('GAME');
    const name = this.ident().value;
    this.dot();
    const decls = [];
    while (!this.at('eof')) decls.push(this.declaration());
    return Ast.System(name, decls, this.file);
  }

  declaration() {
    const t = this.peek();
    if (t.type !== 'keyword') this.fail('期望声明关键字', t);
    switch (t.value) {
      case 'TYPE': { this.next(); const id = this.ident().value; this.dot(); return Ast.TypeDecl(id, t.line, t.col); }
      case 'ENUM': {
        this.next(); const id = this.ident().value;
        this.expect('{'); const values = [this.ident().value];
        while (this.at(',', ',')) { this.next(); values.push(this.ident().value); }
        this.expect('}'); this.dot();
        return Ast.EnumDecl(id, values, t.line, t.col);
      }
      case 'PROPERTY': {
        this.next(); const type = this.ident().value;
        this.expect('.', '.'); const field = this.ident().value;
        this.expect(':', ':'); const typeExpr = this.typeExpr();
        const attrs = {};
        while (this.kw('DEFAULT') || this.kw('MIN') || this.kw('MAX') || this.kw('REQUIRED')) {
          const a = this.next().value;
          if (a === 'REQUIRED') attrs.required = true;
          else {
            const lit = this.next();
            if (lit.type !== 'int' && lit.type !== 'float' && lit.type !== 'string') this.fail('属性修饰需要字面量', lit);
            attrs[a.toLowerCase()] = lit.value;
          }
        }
        this.dot();
        return Ast.PropertyDecl(type, field, typeExpr, attrs, t.line, t.col);
      }
      case 'RELATION': {
        this.next(); const id = this.ident().value;
        const params = this.paramTypes(); this.dot();
        return Ast.RelationDecl(id, params, t.line, t.col);
      }
      case 'FUNCTIONAL': {
        this.next(); const id = this.ident().value;
        const params = this.paramTypes(); this.dot();
        return Ast.FunctionalDecl(id, params, t.line, t.col);
      }
      case 'RULE': case 'DERIVE': {
        this.next();
        const first = this.ident();
        let name, head;
        if (this.at('(', '(')) {
          name = first.value;
          head = this.atomFrom(first);
        } else if (this.peek().type === 'ident' && (this.peek(1).type === '(' || this.peek(1).type === '.')) {
          // 命名规则 + 独立头 Atom（支持同头多规则与限定名头，如 RULE derive_stat Type.stat(...)）
          name = first.value;
          head = this.atom();
        } else {
          name = first.value;
          head = this.atomFrom(first);
        }
        this.expect('op', ':-');
        const body = this.body('.');
        return Ast.RuleDecl(t.value, name, head, body, t.line, t.col);
      }
      case 'CONSTRAINT': {
        this.next(); const id = this.ident().value;
        this.expect('op', ':-');
        const body = this.body('.');
        return Ast.ConstraintDecl(id, body, t.line, t.col);
      }
      case 'ACTION': return this.actionDecl(t);
      case 'PHASE': return this.phaseDecl(t);
      case 'COMMAND': return this.commandDecl(t);
      case 'FACT': this.fail('系统文件 (.chalk) 不允许 FACT，请放入内容包 (.chalkc)', t);
      default: this.fail('未知声明关键字 ' + t.value, t);
    }
  }

  paramTypes() {
    this.expect('(', '(');
    const params = [this.typeExpr()];
    while (this.at(',', ',')) { this.next(); params.push(this.typeExpr()); }
    this.expect(')', ')');
    return params;
  }

  params() {
    this.expect('(', '(');
    const out = [];
    if (!this.at(')', ')')) {
      do {
        const t = this.expect('var');
        this.expect(':', ':');
        out.push({ var: t.value, type: this.typeExpr(), line: t.line, col: t.col });
      } while (this.at(',', ',') && this.next());
    }
    this.expect(')', ')');
    return out;
  }

  atom() { return this.atomFrom(this.ident()); }

  // EFFECTS 原子：参数可为 Term 或已绑定变量上的算术表达式
  effectAtom() {
    const id = this.ident();
    let pred = id.value;
    while (this.at('.', '.') && this.peek(1).type === 'ident' && this.peek(2).type === '(') {
      this.next();
      pred += '.' + this.ident().value;
    }
    this.expect('(', '(');
    const args = [];
    if (!this.at(')', ')')) {
      do { args.push(this.effectArg()); } while (this.at(',', ',') && this.next());
    }
    this.expect(')', ')');
    return Ast.Atom(pred, args, id.line, id.col);
  }

  effectArg() {
    const t = this.peek();
    const isPureCall = t.type === 'ident' && PURE_FUNCS.has(t.value) && this.peek(1).type === '(';
    if (isPureCall) return this.arithExpr();
    if (t.type === 'ident' || t.type === 'enum' || t.type === 'string' ||
        t.type === 'int' || t.type === 'float' ||
        (t.type === 'keyword' && (t.value === 'true' || t.value === 'false'))) {
      const lit = this.term();
      // 单独的数值字面量按 Num 表达式处理，便于统一类型检查
      if (lit.kind === 'Lit' && (lit.type === 'Int' || lit.type === 'Float')) {
        return Ast.Num(lit.value, lit.type, lit.line, lit.col);
      }
      return lit;
    }
    return this.arithExpr();
  }

  atomFrom(id) {
    let pred = id.value;
    while (this.at('.', '.') && this.peek(1).type === 'ident' && this.peek(2).type === '(') {
      this.next();
      pred += '.' + this.ident().value;
    }
    this.expect('(', '(');
    const args = [];
    if (!this.at(')', ')')) {
      do { args.push(this.term()); } while (this.at(',', ',') && this.next());
    }
    this.expect(')', ')');
    return Ast.Atom(pred, args, id.line, id.col);
  }

  term() {
    const t = this.peek();
    if (t.type === 'var') { this.next(); return Ast.Var(t.value, t.line, t.col); }
    if (t.type === 'enum') { this.next(); return Ast.EnumLit(t.value, t.line, t.col); }
    if (t.type === 'int' || t.type === 'float' || t.type === 'string') {
      this.next(); return Ast.Lit(t.type === 'int' ? 'Int' : t.type === 'float' ? 'Float' : 'String', t.value, t.line, t.col);
    }
    if (t.type === 'keyword' && (t.value === 'true' || t.value === 'false')) {
      this.next(); return Ast.Lit('Bool', t.value === 'true', t.line, t.col);
    }
    if (t.type === 'ident') { this.next(); return Ast.Const(t.value, t.line, t.col); }
    this.fail('期望项（变量/字面量/常量）', t);
  }

  isAtomStart(k = 0) {
    const a = this.peek(k);
    return a.type === 'ident' && (
      this.peek(k + 1).type === '(' ||
      (this.peek(k + 1).type === '.' && this.peek(k + 2).type === 'ident' && this.peek(k + 3).type === '(')
    );
  }

  assignExpr() {
    if (this.at('(', '(')) {
      const save = this.i;
      this.next();
      const lhs = this.arithExpr();
      const op = this.peek();
      if (op.type === 'op' && CMP_OPS.has(op.value)) {
        this.next();
        const rhs = this.arithExpr();
        this.expect(')', ')');
        return Ast.CompareExpr(lhs, op.value, rhs, op.line, op.col);
      }
      this.i = save;
    }
    return this.arithExpr();
  }

  body(endToken, endType) {
    const goals = [];
    do { goals.push(this.goal()); } while (this.at(',', ',') && this.next());
    this.expect(endType || endToken, endToken);
    return goals;
  }

  goal() {
    const t = this.peek();
    if (this.kw('not')) { this.next(); return Ast.Neg(this.atom(), t.line, t.col); }
    if (this.kw('RANDOM')) {
      this.next(); const v = this.expect('var');
      this.expectKw('IN'); this.expect('[', '[');
      const lo = this.expect('int'); this.expect(',', ','); const hi = this.expect('int');
      this.expect(']', ']');
      return Ast.Random(v.value, lo.value, hi.value, t.line, t.col);
    }
    if (this.kw('ROLL')) {
      this.next(); const v = this.expect('var'); this.expect('op', '=');
      const d = this.ident();
      const m = /^d(\d+)$/.exec(d.value);
      if (!m) this.fail('ROLL 期望 dN（如 d20）', d);
      return Ast.Roll(v.value, Number(m[1]), t.line, t.col);
    }
    if (t.type === 'var' && this.peek(1).type === 'op' && this.peek(1).value === '=') {
      this.next(); this.next();
      const a = this.peek();
      if (a.type === 'keyword' && AGG_FUNCS.has(a.value)) {
        this.next(); this.expect('(', '(');
        const aggVar = this.expect('var').value;
        this.expect(':', ':');
        const inner = this.body(')');
        return Ast.Agg(t.value, a.value, aggVar, inner, t.line, t.col);
      }
      return Ast.Assign(t.value, this.assignExpr(), t.line, t.col);
    }
    if (this.isAtomStart()) return this.atom();
    const lhs = this.arithExpr();
    const op = this.peek();
    if (op.type !== 'op' || !CMP_OPS.has(op.value)) this.fail('期望比较运算符', op);
    this.next();
    const rhs = this.arithExpr();
    return Ast.Compare(lhs, op.value, rhs, t.line, t.col);
  }

  arithExpr() { return this.addExpr(); }
  addExpr() {
    let left = this.mulExpr();
    while (this.at('op', '+') || this.at('op', '-')) {
      const t = this.next();
      left = Ast.Binary(t.value, left, this.mulExpr(), t.line, t.col);
    }
    return left;
  }
  mulExpr() {
    let left = this.unaryExpr();
    while (this.at('op', '*') || this.at('op', '/') || this.at('op', '%')) {
      const t = this.next();
      left = Ast.Binary(t.value, left, this.unaryExpr(), t.line, t.col);
    }
    return left;
  }
  unaryExpr() {
    if (this.at('op', '-')) {
      const t = this.next();
      return Ast.Unary('-', this.unaryExpr(), t.line, t.col);
    }
    return this.primaryExpr();
  }
  primaryExpr() {
    const t = this.peek();
    if (t.type === 'int' || t.type === 'float') {
      this.next(); return Ast.Num(t.value, t.type === 'int' ? 'Int' : 'Float', t.line, t.col);
    }
    if (t.type === 'var') { this.next(); return Ast.VarRef(t.value, t.line, t.col); }
    if (t.type === '(') { this.next(); const e = this.arithExpr(); this.expect(')', ')'); return e; }
    if (t.type === 'ident' && PURE_FUNCS.has(t.value) && this.peek(1).type === '(') {
      this.next(); this.expect('(', '(');
      const args = [this.arithExpr()];
      while (this.at(',', ',')) { this.next(); args.push(this.arithExpr()); }
      this.expect(')', ')');
      return Ast.Call(t.value, args, t.line, t.col);
    }
    this.fail('期望算术表达式', t);
  }

  actionDecl(t) {
    this.next(); const name = this.ident().value;
    const params = this.params(); this.dot();
    let requires = [], where = [];
    if (this.kw('REQUIRES')) { this.next(); requires = this.body('.'); }
    if (this.kw('WHERE')) { this.next(); where = this.body('.'); }
    this.expectKw('EFFECTS');
    const effects = [];
    do {
      const opTok = this.expect('keyword');
      if (!['add', 'del', 'set'].includes(opTok.value)) this.fail('EFFECTS 仅支持 add/del/set', opTok);
      effects.push(Ast.Effect(opTok.value, this.effectAtom(), opTok.line, opTok.col));
    } while (this.at(',', ',') && this.next());
    this.dot();
    return Ast.ActionDecl(name, params, requires, where, effects, t.line, t.col);
  }

  phaseDecl(t) {
    this.next(); const name = this.ident().value; this.dot();
    this.expectKw('ALLOWED');
    const allowed = [];
    if (this.at('ident')) {
      allowed.push(this.ident().value);
      while (this.at(',', ',')) { this.next(); allowed.push(this.ident().value); }
    }
    this.dot();
    const advances = [];
    while (this.kw('ADVANCE')) {
      this.next(); this.expectKw('WHEN');
      const when = this.body('->', 'op');
      const isEnd = this.kw('END');
      if (isEnd) this.next();
      const to = this.ident().value;
      this.dot();
      advances.push({ when, to, isEnd });
    }
    return Ast.PhaseDecl(name, allowed, advances, t.line, t.col);
  }

  commandDecl(t) {
    this.next(); const verb = this.ident().value;
    const params = this.params();
    this.expect('op', '->');
    const action = this.ident().value;
    this.expect('(', '(');
    const args = [];
    if (!this.at(')', ')')) { do { args.push(this.term()); } while (this.at(',', ',') && this.next()); }
    this.expect(')', ')'); this.dot();
    return Ast.CommandDecl(verb, params, action, args, t.line, t.col);
  }
}

function parseSystem(src, file) {
  return new Parser(tokenize(src, file), file).parseSystem();
}

function parseContent(src, file) {
  const p = new Parser(tokenize(src, file), file);
  const t = p.expectKw('CONTENT');
  p.expectKw('PACK');
  const name = p.expect('string').value;
  p.expectKw('VERSION');
  const version = p.expect('int').value;
  p.dot();
  const facts = [];
  while (!p.kw('END') && !p.at('eof')) {
    const cur = p.peek();
    if (!p.kw('FACT')) p.fail('内容包只允许 FACT 与 END（发现 ' + cur.value + '）', cur);
    p.next();
    facts.push(p.atom());
    p.dot();
  }
  p.expectKw('END'); p.dot();
  p.expect('eof');
  return Ast.ContentPack(name, version, facts, file);
}

module.exports = { Parser, parseSystem, parseContent };
