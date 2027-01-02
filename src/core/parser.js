'use strict';

const { tokenize } = require('./lexer');
const { Ast, spanOf } = require('./ast');
const { ChalkError } = require('./diagnostics');
const { is03, is04, is05, id: langId } = require('./lang');

// 版本门控错误统一提示：写明需要/当前语言版本与启用方式（E_PARSE_EXPECTED，0 新错误码）。
function versionHint(version, what) {
  const cur = langId();
  return `${what}需要语言版本 ${version}（当前 ${cur}）；请加 --lang ${version} 或设置 CHALK_LANG=${version}`;
}

const COMPARE_OPS = new Set(['=', '<>', '<', '<=', '>', '>=']);
// 嵌套深度上限（§7 实现护栏）：解析期计数括号/一元运算/子查询每层 +1；解析后再按 AST 深度（左结合长链逐项 +1）复核。
// 两道计数口径与表达式所处上下文（查询 WHERE、规则目标、约束、操作表达式）无关，边界一致，超限一律 E_PARSE_UNEXPECTED。
const MAX_NESTING = 200;
// 0.5 条件效果护栏（复用既有 E_TEMPLATE_LIMIT，0 新错误码）。
const MAX_EFFECT_IF_DEPTH = 4;
const MAX_EFFECT_ITEMS = 64;
// 表达式节点种类：表达式子树深度从表达式根（父节点非表达式）起算为 1；结构节点（System/RuleDecl/SelectItem/Query 等）不计深度。
const EXPR_KINDS = new Set(['Binary', 'Unary', 'Call', 'In', 'Exists', 'ScalarSubquery', 'Column', 'Lit', 'EnumLit', 'Var', 'Star', 'ParamRef', 'Actor']);

// 0.2 条件糖（S-06）：比较操作符的语法层取反（不是运行期 NOT 求值）。
function negateOp(op) {
  switch (op) {
    case '=': return '<>';
    case '<>': return '=';
    case '<': return '>=';
    case '<=': return '>';
    case '>': return '<=';
    case '>=': return '<';
    default: return op;
  }
}

class Parser {
  constructor(tokens, file, src) {
    this.tokens = tokens;
    this.file = file;
    this.src = src || '';
    this.pos = 0;
    this.exprDepth = 0;
    this.inTemplate = false;
    this.inMacro = false; // 0.4 S-12：MACRO 声明体解析（$p 形参上下文，与 TEMPLATE 同口径但互不嵌套）
  }

  enterNesting() {
    this.exprDepth++;
    if (this.exprDepth > MAX_NESTING) {
      this.error('E_PARSE_UNEXPECTED', `语法嵌套深度超过上限 ${MAX_NESTING}`);
    }
  }

  /**
   * 迭代复核 AST 深度（覆盖左结合长链等非递归构造的深树）。口径（A11 统一）：
   * - 表达式根（父节点非表达式）深度 = 1，表达式内每嵌入一层表达式 +1；
   * - Query 节点 +1（嵌套子查询、FROM 派生表每多一层查询 +1）；
   * - 其他结构节点不加深度，表达式根因此与上下文（查询/规则/约束/操作）无关，边界一致。
   */
  checkNesting(root) {
    const stack = [[root, 0, false]];
    while (stack.length) {
      const [n, d, inExpr] = stack.pop();
      if (!n || typeof n !== 'object') continue;
      if (Array.isArray(n)) {
        for (const x of n) if (x && typeof x === 'object') stack.push([x, d, inExpr]);
        continue;
      }
      let nd = d;
      let childInExpr = inExpr;
      if (EXPR_KINDS.has(n.kind)) {
        nd = inExpr ? d + 1 : 1;
        childInExpr = true;
      } else if (n.kind === 'Query') {
        nd = d + 1;
      }
      if (nd > MAX_NESTING) {
        this.error('E_PARSE_UNEXPECTED', `语法嵌套深度超过上限 ${MAX_NESTING}`);
      }
      for (const k of Object.keys(n)) {
        if (k === 'span') continue;
        const v = n[k];
        if (v && typeof v === 'object') stack.push([v, nd, childInExpr]);
      }
    }
  }

  peek(k = 0) { return this.tokens[Math.min(this.pos + k, this.tokens.length - 1)]; }
  next() { return this.tokens[this.pos++]; }
  isKw(word, k = 0) { const t = this.peek(k); return t.type === 'kw' && t.value === word; }
  isPunct(ch, k = 0) { const t = this.peek(k); return t.type === 'punct' && t.value === ch; }
  isOp(op, k = 0) { const t = this.peek(k); return t.type === 'op' && t.value === op; }
  isEof() { return this.peek().type === 'eof'; }

  matchKw(word) { if (this.isKw(word)) { this.pos++; return true; } return false; }
  matchPunct(ch) { if (this.isPunct(ch)) { this.pos++; return true; } return false; }
  matchOp(op) { if (this.isOp(op)) { this.pos++; return true; } return false; }

  error(code, message, tok = this.peek()) {
    throw new ChalkError(code, message, { file: tok.file || this.file, line: tok.line, col: tok.col, phase: 'load' });
  }

  expectKw(word) {
    if (!this.isKw(word)) this.error('E_PARSE_EXPECTED', `期望 ${word}，实际 ${this.describe(this.peek())}`);
    return this.next();
  }
  expectPunct(ch) {
    if (!this.isPunct(ch)) this.error('E_PARSE_EXPECTED', `期望 '${ch}'，实际 ${this.describe(this.peek())}`);
    return this.next();
  }
  expectOp(op) {
    if (!this.isOp(op)) this.error('E_PARSE_EXPECTED', `期望 '${op}'，实际 ${this.describe(this.peek())}`);
    return this.next();
  }
  expectIdent(what = '标识符') {
    const t = this.peek();
    if (t.type !== 'ident') this.error('E_PARSE_EXPECTED', `期望${what}，实际 ${this.describe(t)}`);
    return this.next();
  }

  /** R3：名称位置——TEMPLATE 体内允许 $param（返回 ParamRef 节点），否则返回字符串标识符。 */
  expectName(what = '标识符') {
    const t = this.peek();
    if (t.type === 'ident') { this.next(); return t.value; }
    if (t.type === 'param') {
      if (!this.inTemplate && !this.inMacro) this.error('E_PARSE_UNEXPECTED', `模板参数 $${t.value} 只能出现在 TEMPLATE 体内`, t);
      this.next();
      return Ast.ParamRef(t.value, spanOf(t), 'name');
    }
    this.error('E_PARSE_EXPECTED', `期望${what}，实际 ${this.describe(t)}`);
  }
  describe(t) {
    if (t.type === 'eof') return '文件结束';
    return `${t.type === 'kw' || t.type === 'punct' || t.type === 'op' ? "'" + t.value + "'" : t.type + ' ' + JSON.stringify(t.value)}`;
  }
  skipSeps() { while (this.isPunct(';') || this.isPunct(',')) this.pos++; }
  skipSemi() { while (this.isPunct(';')) this.pos++; }

  // ---------- declarations ----------
  parseSystem() {
    const decls = [];
    const imports = [];
    const exports = [];
    const templates = [];
    const applies = [];
    let moduleName = null;
    let headerDone = false;
    this.skipSemi();
    while (!this.isEof()) {
      const t = this.peek();
      // 0.4 S-12（RM-61）：上下文关键字 MACRO（顶层 标识符 'MACRO' 后跟宏名与 '('；0.1–0.3 不识别）
      if (is04() && t.type === 'ident' && t.value === 'MACRO' && this.peek(1).type === 'ident' && this.isPunct('(', 2)) {
        headerDone = true;
        decls.push(this.parseMacroDecl());
        this.skipSemi();
        continue;
      }
      if (t.type !== 'kw') this.error('E_PARSE_UNEXPECTED', `顶层期望声明关键字，实际 ${this.describe(t)}`);
      switch (t.value) {
        case 'MODULE': {
          if (moduleName !== null) this.error('E_PARSE_UNEXPECTED', '重复的 MODULE 声明', t);
          if (headerDone || imports.length || exports.length) this.error('E_PARSE_UNEXPECTED', 'MODULE 必须是模块第一条语句', t);
          this.next();
          moduleName = this.expectIdent('模块名').value;
          break;
        }
        case 'IMPORT': {
          if (headerDone) this.error('E_PARSE_UNEXPECTED', 'IMPORT 必须位于声明之前', t);
          const ik = this.next();
          const p = this.peek();
          // §2.3/§7：IMPORT 路径必须是字符串字面量，否则 E_MODULE_IMPORT（load 阶段，span 指向 IMPORT）
          if (p.type !== 'string') this.error('E_MODULE_IMPORT', `IMPORT 后需要字符串路径，实际 ${this.describe(p)}`, ik);
          this.next();
          let alias = null;
          if (this.matchKw('AS')) alias = this.expectIdent('模块别名').value;
          imports.push(Ast.ImportDecl(p.value, alias, spanOf(ik)));
          break;
        }
        case 'EXPORT': {
          if (headerDone) this.error('E_PARSE_UNEXPECTED', 'EXPORT 必须位于声明之前', t);
          const ek = this.next();
          const names = [];
          while (true) {
            const nt = this.expectIdent('导出模板名');
            names.push({ name: nt.value, span: spanOf(nt) });
            if (!this.matchPunct(',')) break;
          }
          exports.push(Ast.ExportDecl(names, spanOf(ek)));
          break;
        }
        case 'TEMPLATE':
          headerDone = true;
          templates.push(this.parseTemplateDecl());
          break;
        case 'APPLY':
          headerDone = true;
          applies.push(this.parseApplyDecl());
          break;
        case 'TYPE': headerDone = true; decls.push(this.parseTypeDecl()); break;
        case 'ENUM': headerDone = true; decls.push(this.parseEnumDecl()); break;
        case 'TABLE': headerDone = true; decls.push(this.parseTableDecl('static')); break;
        case 'SAVE': {
          headerDone = true;
          const sk = this.next();
          this.expectKw('TABLE');
          decls.push(this.parseTableDecl('save', sk));
          break;
        }
        case 'RULE': headerDone = true; decls.push(...this.parseRuleDecl()); break;
        case 'VIEW': headerDone = true; decls.push(this.parseViewDecl()); break;
        case 'CONSTRAINT': headerDone = true; decls.push(this.parseConstraintDecl()); break;
        case 'OPERATION': headerDone = true; decls.push(this.parseOperationDecl()); break;
        case 'COMMAND': headerDone = true; decls.push(this.parseCommandDecl()); break;
        default: this.error('E_PARSE_UNEXPECTED', `不支持的顶层声明 ${t.value}`);
      }
      this.skipSemi();
    }
    const sys = Ast.System(decls, this.file, { moduleName, imports, exports, templates, applies });
    this.checkNesting(sys);
    return sys;
  }

  // ---------- R3：模板与 APPLY ----------
  parseTemplateDecl() {
    const k = this.next(); // TEMPLATE
    const nameTok = this.expectIdent('模板名');
    this.expectPunct('(');
    const params = [];
    const seen = new Set();
    while (!this.isPunct(')')) {
      const pt = this.peek();
      if (pt.type !== 'param') this.error('E_PARSE_EXPECTED', `模板形参必须是 $name，实际 ${this.describe(pt)}`);
      this.next();
      if (seen.has(pt.value)) this.error('E_SEM_DUPLICATE', `模板 ${nameTok.value} 形参重复: $${pt.value}`, pt);
      seen.add(pt.value);
      params.push(pt.value);
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    this.expectKw('BEGIN');
    const prev = this.inTemplate;
    this.inTemplate = true;
    const body = [];
    try {
      this.skipSemi();
      while (!this.isKw('END')) {
        if (this.isEof()) this.error('E_PARSE_EXPECTED', '模板体缺少 END', k);
        this.parseTemplateStmtInto(body);
        this.skipSemi();
      }
      this.expectKw('END');
    } finally {
      this.inTemplate = prev;
    }
    this.skipSemi();
    return Ast.TemplateDecl(nameTok.value, params, body, spanOf(k));
  }

  /** 模板体单条语句解析（顶层 BEGIN…END 体与 0.4 编译期 IF/FOR 的 { … } 块共用）。 */
  parseTemplateStmtInto(body) {
    const t = this.peek();
    // 0.4 S-13（RM-61）：编译期迭代 FOR $x IN { 项, ... } { 语句* } —— FOR 为上下文关键字（后跟 $x 才识别）
    if (is04() && t.type === 'ident' && t.value === 'FOR' && this.peek(1).type === 'param') {
      body.push(this.parseCompileFor());
      return;
    }
    if (t.type !== 'kw') this.error('E_PARSE_UNEXPECTED', `模板体期望声明关键字，实际 ${this.describe(t)}`);
    switch (t.value) {
      case 'TYPE': body.push(this.parseTypeDecl()); break;
      case 'ENUM': body.push(this.parseEnumDecl()); break;
      case 'TABLE': body.push(this.parseTableDecl('static')); break;
      case 'SAVE': {
        const sk = this.next();
        this.expectKw('TABLE');
        body.push(this.parseTableDecl('save', sk));
        break;
      }
      case 'RULE': body.push(...this.parseRuleDecl()); break;
      case 'VIEW': body.push(this.parseViewDecl()); break;
      case 'CONSTRAINT': body.push(this.parseConstraintDecl()); break;
      case 'OPERATION': body.push(this.parseOperationDecl()); break;
      case 'COMMAND': body.push(this.parseCommandDecl()); break;
      case 'APPLY': body.push(this.parseApplyDecl()); break;
      case 'IF':
        // 0.4 S-13：模板体内编译期条件（IF/ELSE 为 0.2 起保留字；0.1 下 IF 是标识符走上方非关键字分支）
        if (!is04()) this.error('E_PARSE_UNEXPECTED', '模板体不支持的语句 IF', t);
        body.push(this.parseCompileIf());
        break;
      case 'TEMPLATE': this.error('E_PARSE_UNEXPECTED', '模板体内不允许嵌套 TEMPLATE', t); break;
      default: this.error('E_PARSE_UNEXPECTED', `模板体不支持的语句 ${t.value}`, t);
    }
  }

  /** 0.4 S-13：模板体 { 语句* } 块（编译期 IF/FOR 的体）。 */
  parseTemplateStmtBlock() {
    this.expectPunct('{');
    const out = [];
    this.skipSemi();
    while (!this.isPunct('}')) {
      if (this.isEof()) this.error('E_PARSE_EXPECTED', '模板体语句块缺少 }');
      this.parseTemplateStmtInto(out);
      this.skipSemi();
    }
    this.expectPunct('}');
    return out;
  }

  /** 0.4 S-13：模板体内编译期条件  IF <静态条件> { 语句* } [ELSE { 语句* }]。 */
  parseCompileIf() {
    const k = this.next(); // IF
    const cond = this.parseExpr('var');
    const thenBody = this.parseTemplateStmtBlock();
    let elseBody = null;
    if (this.matchKw('ELSE')) elseBody = this.parseTemplateStmtBlock();
    return { kind: 'IfStmt', cond, thenBody, elseBody, span: spanOf(k) };
  }

  /** 0.4 S-13：模板体内编译期迭代  FOR $x IN { 项, ... } { 语句* }（项 = 标识符 / 字面量 / 外层 $p）。 */
  parseCompileFor() {
    const k = this.next(); // 上下文关键字 FOR
    const v = this.peek();
    if (v.type !== 'param') this.error('E_PARSE_EXPECTED', `FOR 后需要循环变量 $x，实际 ${this.describe(v)}`);
    this.next();
    const varName = v.value;
    this.expectKw('IN');
    this.expectPunct('{');
    const items = [];
    if (this.isPunct('}')) this.error('E_PARSE_EXPECTED', 'FOR 列表不能为空');
    while (!this.isPunct('}')) {
      const it = this.peek();
      if (it.type === 'ident') { this.next(); items.push(Ast.IdentArg(it.value, spanOf(it))); }
      else if (it.type === 'param') { this.next(); items.push(Ast.ParamRef(it.value, spanOf(it), 'arg')); }
      else if (it.type === 'enum') { this.next(); items.push(Ast.EnumLit(it.value, spanOf(it))); }
      else if ((it.type === 'kw' && (it.value === 'true' || it.value === 'false')) || it.type === 'int' ||
               it.type === 'float' || it.type === 'string' || (it.type === 'op' && it.value === '-')) {
        items.push(this.parseLiteral());
      } else {
        this.error('E_PARSE_EXPECTED', `FOR 列表项只允许标识符或字面量，实际 ${this.describe(it)}`);
      }
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct('}');
    const body = this.parseTemplateStmtBlock();
    return { kind: 'ForStmt', varName, items, body, span: spanOf(k) };
  }

  parseApplyDecl() {
    const k = this.next(); // APPLY
    const target = this.peek();
    let template;
    if (target.type === 'ident') {
      this.next();
      if (this.isPunct('.')) {
        // 0.4 S-11（RM-61）：限定模板名 别名.模板名（0.1–0.3 不识别，给出版本提示）
        if (!is04()) this.error('E_PARSE_EXPECTED', versionHint('0.4', '限定模板名（别名.模板名）'), this.peek());
        this.next(); // '.'
        const nameTok = this.expectIdent('模板名');
        template = Ast.QualifiedName(target.value, nameTok.value, spanOf(target));
      } else {
        template = target.value;
      }
    } else if (target.type === 'param') {
      if (!this.inTemplate) this.error('E_PARSE_UNEXPECTED', `模板参数 $${target.value} 只能出现在 TEMPLATE 体内`, target);
      this.next();
      template = Ast.ParamRef(target.value, spanOf(target), 'name');
    } else {
      this.error('E_PARSE_EXPECTED', `APPLY 后需要模板名，实际 ${this.describe(target)}`);
    }
    this.expectPunct('(');
    const args = [];
    while (!this.isPunct(')')) {
      args.push(this.parseApplyArg());
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    this.skipSemi();
    return Ast.ApplyDecl(template, args, spanOf(k));
  }

  // ---------- 0.4 S-12（RM-61）：目标宏 MACRO（模块内局部；装载期 AST 结构化替换） ----------
  // MACRO Name($p1, ...) = { 目标, ... }  —— 'MACRO' 为上下文关键字（不在 KEYWORDS/保留字表，0.1–0.3 不识别）
  parseMacroDecl() {
    const k = this.next(); // 上下文关键字 MACRO
    const nameTok = this.expectIdent('宏名');
    this.expectPunct('(');
    const params = [];
    const seen = new Set();
    while (!this.isPunct(')')) {
      const pt = this.peek();
      if (pt.type !== 'param') this.error('E_PARSE_EXPECTED', `宏形参必须是 $name，实际 ${this.describe(pt)}`);
      this.next();
      if (seen.has(pt.value)) this.error('E_SEM_DUPLICATE', `宏 ${nameTok.value} 形参重复: $${pt.value}`, pt);
      seen.add(pt.value);
      params.push(pt.value);
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    this.expectOp('=');
    const prev = this.inMacro;
    this.inMacro = true;
    let body;
    try {
      body = this.parseGoalBlock();
    } finally {
      this.inMacro = prev;
    }
    this.skipSemi();
    return Ast.MacroDecl(nameTok.value, params, body, spanOf(k));
  }

  parseApplyArg() {
    const t = this.peek();
    if (t.type === 'ident') { this.next(); return Ast.IdentArg(t.value, spanOf(t)); }
    if (t.type === 'param') {
      if (!this.inTemplate) this.error('E_PARSE_UNEXPECTED', `模板参数 $${t.value} 只能出现在 TEMPLATE 体内`, t);
      this.next();
      return Ast.ParamRef(t.value, spanOf(t), 'arg');
    }
    if (is03() && t.type === 'punct' && t.value === '{') return this.parseFieldBlock();
    if (!is03() && t.type === 'punct' && t.value === '{') {
      this.error('E_PARSE_EXPECTED', versionHint('0.3', 'APPLY 字段块实参（{ ... }）'), t);
    }
    if ((t.type === 'kw' && (t.value === 'true' || t.value === 'false')) || t.type === 'int' || t.type === 'float' ||
        t.type === 'string' || t.type === 'enum' || (t.type === 'op' && t.value === '-')) {
      return this.parseLiteral();
    }
    this.error('E_PARSE_EXPECTED', `APPLY 实参只允许标识符或字面量，实际 ${this.describe(t)}`);
  }

  // ---------- R4（0.3）：结构化字段块实参（S-08-01） ----------
  // 只在 0.3 下生效；块内条目与表体条目同形（列声明 / PRIMARY KEY / KEY(...)），
  // 标识符位置不接受 $param（调用点无模板作用域）。PRIMARY KEY 的键条目在展开期由
  // ColumnDecl.primary 生成，块条目计数只数书写条目（列 + 显式 KEY 子句）。
  parseFieldBlock() {
    const k = this.expectPunct('{');
    const items = [];
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      if (this.isKw('KEY')) {
        const kk = this.next();
        this.expectPunct('(');
        const cols = [];
        while (!this.isPunct(')')) {
          cols.push(this.expectIdent('键列名').value);
          if (!this.matchPunct(',')) break;
        }
        this.expectPunct(')');
        items.push({ kind: 'KeyClause', columns: cols, span: spanOf(kk) });
        this.skipSeps();
        continue;
      }
      const colTok = this.peek();
      const colName = this.expectIdent('字段名').value;
      const typeName = this.expectIdent('字段类型').value;
      let primary = false;
      if (this.isKw('PRIMARY')) {
        this.next();
        this.expectKw('KEY');
        primary = true;
      }
      items.push(Ast.ColumnDecl(colName, typeName, spanOf(colTok), primary));
      this.skipSeps();
    }
    this.expectPunct('}');
    if (items.length === 0) this.error('E_PARSE_EXPECTED', '字段块至少需要一个字段或 KEY', k);
    return Ast.FieldBlock(items, spanOf(k));
  }

  parseTypeDecl() {
    const k = this.next();
    const name = this.expectName('类型名');
    this.skipSemi();
    return Ast.TypeDecl(name, spanOf(k));
  }

  parseEnumDecl() {
    const k = this.next();
    const name = this.expectName('枚举名');
    this.expectPunct('{');
    const values = [];
    while (!this.isPunct('}')) {
      values.push(this.expectName('枚举值'));
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct('}');
    this.skipSemi();
    return Ast.EnumDecl(name, values, spanOf(k));
  }

  parseTableDecl(storage, startTok) {
    const k = startTok || this.next();
    const name = this.expectName('表名');
    this.expectPunct('{');
    const columns = [];
    const keys = [];
    let visibleWhen = null;
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      // R5-2（0.4）S-09：表体 VISIBLE WHEN <Bool 谓词>（至多一处；0.1–0.3 拒绝；TEMPLATE 体内不支持）
      if (this.peek().type === 'ident' && this.peek().value === 'VISIBLE'
          && this.peek(1).type === 'ident' && this.peek(1).value === 'WHEN') {
        const vk = this.peek();
        if (!is04()) this.error('E_PARSE_EXPECTED', versionHint('0.4', 'VISIBLE WHEN '), vk);
        if (this.inTemplate) this.error('E_PARSE_UNEXPECTED', 'VISIBLE WHEN 不允许出现在 TEMPLATE 体内', vk);
        if (visibleWhen) this.error('E_SEM_DUPLICATE', `表 ${typeof name === 'string' ? name : ''} 重复声明 VISIBLE WHEN`, vk);
        this.next();
        this.next();
        visibleWhen = this.parseExpr('var');
        this.skipSeps();
        continue;
      }
      if (this.isKw('KEY')) {
        const kk = this.next();
        this.expectPunct('(');
        const cols = [];
        while (!this.isPunct(')')) {
          cols.push(this.expectName('键列名'));
          if (!this.matchPunct(',')) break;
        }
        this.expectPunct(')');
        keys.push({ columns: cols, span: spanOf(kk) });
        this.skipSeps();
        continue;
      }
      // R4（0.3）：模板体内表字段列表的块形参条目（S-08-02）。
      // 仅当 $p 后面不是另一个名称（列名参数 $c $ty 的既有形态）时按块形参解析，保持 0.3 ⊇ 0.2。
      if (this.inTemplate && this.peek().type === 'param' &&
          this.peek(1).type !== 'ident' && this.peek(1).type !== 'param') {
        const pt = this.peek();
        if (!is03()) {
          this.error('E_PARSE_EXPECTED', versionHint('0.3', '模板体表字段块形参（如 TABLE $t { $f }）'), pt);
        }
        this.next();
        columns.push(Ast.ParamRef(pt.value, spanOf(pt), 'block'));
        this.skipSeps();
        continue;
      }
      const colTok = this.peek();
      const colName = this.expectName('列名');
      const typeRef = this.expectName('列类型');
      let primary = false;
      if (this.isKw('PRIMARY')) {
        this.next();
        this.expectKw('KEY');
        primary = true;
      }
      columns.push(Ast.ColumnDecl(colName, typeRef, spanOf(colTok), primary));
      if (primary) keys.push({ columns: [colName], span: spanOf(colTok) });
      this.skipSeps();
    }
    this.expectPunct('}');
    this.skipSemi();
    return Ast.TableDecl(storage, name, columns, keys, spanOf(k), visibleWhen);
  }

  parseRuleDecl() {
    const k = this.next();
    const name = this.expectName('规则名');
    this.expectPunct('(');
    const headArgs = [];
    while (!this.isPunct(')')) {
      headArgs.push(this.expectName('规则头变量'));
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    const body = this.parseRuleGoalBlock();
    this.skipSemi();
    return this.expandRuleBranches(name, headArgs, body, k);
  }

  // ---------- 0.2 条件糖（S-06，R2/RM-22）：规则体 IF / ELSE IF / ELSE 目标块 ----------
  // 仅在 0.2 语言版本下生效：0.1 下 IF/ELSE 不是关键字（src/core/lang.js reserved 为空），
  // parseRuleGoalBlock 与 parseGoalBlock 完全等价，因此 0.1 行为不变。
  // 脱糖在解析期（装载期）完成，产物为既有 Ast.RuleDecl + 既有目标种类（Ast.Compare）；
  // 不新增持久 AST 节点，canonical/analyzer/eval/prove 不识别 IfGoal。
  parseRuleGoalBlock() {
    this.expectPunct('{');
    const goals = [];
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      // 0.4 S-14（RM-63）：规则体析取 OR（仅 0.4；装载期脱糖为同名多规则并集）。
      // 记一个临时 OrGoal 标记，由 expandRuleBranches 的 DNF 展开消费（不是持久 AST 节点）。
      if (is04() && this.isKw('OR')) {
        const t = this.next();
        if (goals.length === 0 || goals[goals.length - 1].kind === 'OrGoal') {
          this.error('E_PARSE_EXPECTED', 'OR 之前需要目标', t);
        }
        goals.push({ kind: 'OrGoal', span: spanOf(t) });
        this.skipSeps();
        if (this.isPunct('}')) this.error('E_PARSE_EXPECTED', 'OR 之后需要目标', t);
        continue;
      }
      goals.push(this.isKw('IF') ? this.parseIfGoal() : this.parseGoal());
      this.skipSeps();
    }
    this.expectPunct('}');
    return goals;
  }

  parseIfGoal() {
    const k = this.next(); // IF
    this.enterNesting();
    try {
      const cond = this.parseExpr('var');
      const thenGoals = this.parseRuleGoalBlock();
      let elseGoals = null;
      let elseIf = null;
      if (this.matchKw('ELSE')) {
        if (this.isKw('IF')) elseIf = this.parseIfGoal();
        else elseGoals = this.parseRuleGoalBlock();
      }
      return { kind: 'IfGoal', cond, thenGoals, elseGoals, elseIf, span: spanOf(k) };
    } finally {
      this.exprDepth--;
    }
  }

  // 把 IF 条件（表达式层比较，得到 Binary(op)）转成规则目标（Ast.Compare）；
  // negate=true 时做语法层取反（翻转比较操作符）。一期只放开比较型条件（13 §3.2）。
  conditionToGoal(cond, negate) {
    const span = (cond && cond.span) || spanOf(this.peek());
    if (cond && cond.kind === 'Binary' && COMPARE_OPS.has(cond.op)) {
      return Ast.Compare(negate ? negateOp(cond.op) : cond.op, cond.lhs, cond.rhs, cond.span);
    }
    if (cond && cond.kind === 'Binary' && (cond.op === 'AND' || cond.op === 'OR')) {
      this.error('E_PARSE_EXPECTED', 'IF 条件不支持复合布尔表达式（AND/OR），请改用嵌套 IF', span);
    }
    this.error('E_PARSE_EXPECTED', 'IF 条件必须是单个比较表达式 a op b（一期只支持比较型条件）', span);
  }

  // 条件糖脱糖（13 §3.3）：P IF c1 {B1} ELSE IF c2 {B2} … ELSE {Bn} S
  //   ⇒ RULE R { P c1 B1 S }, RULE R { P ¬c1 c2 B2 S }, …, RULE R { P ¬c1…¬c(n-1) Bn S }
  // 无 ELSE 时最后一条不带补集条件。分支体内若仍含 IfGoal（嵌套），递归展开。
  expandRuleBranches(name, headArgs, body, k) {
    // 0.4 S-14：体（或分支体）含析取标记时，先按 DNF 展开为若干合取目标列表（同名多规则）。
    if (is04() && this.containsOrMarker(body)) {
      const alternatives = this.expandDnf(body);
      return alternatives.map(goals => Ast.RuleDecl(name, headArgs, goals, spanOf(k)));
    }
    const idx = body.findIndex(g => g && g.kind === 'IfGoal');
    if (idx < 0) return [Ast.RuleDecl(name, headArgs, body, spanOf(k))];
    const before = body.slice(0, idx);
    const after = body.slice(idx + 1);
    const branches = [];
    const walk = (node, prevNeg) => {
      branches.push({ extra: prevNeg.concat([this.conditionToGoal(node.cond, false)]), goals: node.thenGoals });
      const negGoal = this.conditionToGoal(node.cond, true);
      if (node.elseIf) walk(node.elseIf, prevNeg.concat([negGoal]));
      else if (node.elseGoals) branches.push({ extra: prevNeg.concat([negGoal]), goals: node.elseGoals });
    };
    walk(body[idx], []);
    const out = [];
    for (const br of branches) {
      const full = before.concat(br.extra, br.goals, after);
      if (full.some(g => g && g.kind === 'IfGoal')) {
        out.push(...this.expandRuleBranches(name, headArgs, full, k));
      } else {
        out.push(Ast.RuleDecl(name, headArgs, full, spanOf(k)));
      }
    }
    return out;
  }

  // 0.4 S-14：规则体析取（OR 最低优先级，合取（含 IF 条件糖）高于 OR）。
  // expandDnf(body) ∈ goal[][]：顶层以 OR 分段，段内 IF 分支按分配律展开为合取。
  containsOrMarker(goals) {
    for (const g of goals || []) {
      if (!g) continue;
      if (g.kind === 'OrGoal') return true;
      if (g.kind === 'IfGoal') {
        if (this.containsOrMarker(g.thenGoals)) return true;
        if (this.containsOrMarker(g.elseGoals)) return true;
        if (g.elseIf && this.containsOrMarker([g.elseIf])) return true;
      }
    }
    return false;
  }

  expandDnf(goals) {
    const segments = [];
    let cur = [];
    for (const g of goals || []) {
      if (g && g.kind === 'OrGoal') { segments.push(cur); cur = []; }
      else cur.push(g);
    }
    segments.push(cur);
    const out = [];
    for (const seg of segments) out.push(...this.dnfSequence(seg));
    return out;
  }

  dnfSequence(seq) {
    let partials = [[]];
    for (const g of seq) {
      if (g && g.kind === 'IfGoal') {
        const branches = this.ifAlternatives(g);
        const next = [];
        for (const p of partials) for (const b of branches) next.push(p.concat(b));
        partials = next;
      } else {
        for (const p of partials) p.push(g);
      }
    }
    return partials;
  }

  ifAlternatives(node) {
    const cond = this.conditionToGoal(node.cond, false);
    const neg = this.conditionToGoal(node.cond, true);
    const out = [];
    for (const alt of this.expandDnf(node.thenGoals)) out.push([cond].concat(alt));
    if (node.elseIf) {
      for (const alt of this.ifAlternatives(node.elseIf)) out.push([neg].concat(alt));
    } else if (node.elseGoals) {
      for (const alt of this.expandDnf(node.elseGoals)) out.push([neg].concat(alt));
    }
    return out;
  }

  parseViewDecl() {
    const k = this.next();
    const name = this.expectName('视图名');
    this.expectKw('AS');
    const qStart = this.peek();
    const query = this.parseQueryNode();
    const last = this.tokens[this.pos - 1];
    const definition = this.src && qStart.offset != null && last && last.end != null
      ? this.src.slice(qStart.offset, last.end).trim()
      : null;
    this.skipSemi();
    return Ast.ViewDecl(name, query, definition, spanOf(k));
  }

  parseConstraintDecl() {
    const k = this.next();
    const name = this.expectName('约束名');
    const body = this.parseGoalBlock();
    this.skipSemi();
    return Ast.ConstraintDecl(name, body, spanOf(k));
  }

  parseGoalBlock() {
    this.expectPunct('{');
    const goals = [];
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      goals.push(this.parseGoal());
      this.skipSeps();
    }
    this.expectPunct('}');
    return goals;
  }

  parseGoal() {
    const t = this.peek();
    if (this.isKw('EXISTS') && this.isPunct('(', 1)) {
      const k = this.next();
      this.expectPunct('(');
      const q = this.parseQueryNode();
      this.expectPunct(')');
      return Ast.Exists(q, false, spanOf(k));
    }
    if (this.isKw('NOT') && this.isKw('EXISTS', 1) && this.isPunct('(', 2)) {
      const k = this.next();
      this.next();
      this.expectPunct('(');
      const q = this.parseQueryNode();
      this.expectPunct(')');
      return Ast.Exists(q, true, spanOf(k));
    }
    if (this.isKw('NOT')) {
      const k = this.next();
      this.matchKw('EXISTS');
      const pred = this.expectName('谓词名');
      const parsed = this.parseTermArgs();
      const atom = Ast.Atom(pred, parsed.args, spanOf(k), true);
      if (parsed.named) atom.named = parsed.named;
      return atom;
    }
    if ((this.peek().type === 'ident' || this.peek().type === 'param') && this.isPunct('(', 1)) {
      const k = this.peek();
      const pred = this.expectName('谓词名');
      const parsed = this.parseTermArgs();
      const atom = Ast.Atom(pred, parsed.args, spanOf(k), false);
      if (parsed.named) atom.named = parsed.named;
      return atom;
    }
    const start = this.peek();
    const lhs = this.parseAdditive('var');
    if (this.isKw('IN') || (this.isKw('NOT') && this.isKw('IN', 1))) {
      const negated = this.isKw('NOT');
      if (negated) this.next();
      this.next();
      return this.parseInTail(lhs, negated, 'var', spanOf(start));
    }
    const t2 = this.peek();
    if (t2.type === 'op' && COMPARE_OPS.has(t2.value)) {
      const op = this.next().value;
      const rhs = this.parseAdditive('var');
      return Ast.Compare(op, lhs, rhs, spanOf(start));
    }
    this.error('E_PARSE_EXPECTED', '期望规则目标（原子、EXISTS、IN 或比较）', t2);
  }

  parseInTail(lhs, negated, mode, span) {
    this.expectPunct('(');
    if (this.isKw('SELECT')) {
      this.enterNesting();
      try {
        const q = this.parseQueryNode();
        this.expectPunct(')');
        return Ast.In(lhs, null, q, negated, span);
      } finally {
        this.exprDepth--;
      }
    }
    if (this.isPunct(')')) this.error('E_SEM_ARITY', 'IN 值列表不能为空');
    const items = [];
    while (true) {
      items.push(this.parseExpr(mode));
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    return Ast.In(lhs, items, null, negated, span);
  }

  parseTermArgs() {
    this.expectPunct('(');
    // 命名绑定（ADR-0025）：'(' 后紧跟 `IDENT ':'` 即按列名绑定；未列出的列由 sema
    // desugar 为匿名变量 `_`。这样 `T(id: x, atk: y)` 等价 `T(x, _, y, _)`，
    // 不再数格子、不再暴露魔数。位置写法完全保留，同一原子内不得混用两种写法。
    if (this.peek().type === 'ident' && this.isPunct(':', 1)) {
      const named = [];
      while (!this.isPunct(')')) {
        const colTok = this.peek();
        if (colTok.type !== 'ident') {
          this.error('E_PARSE_UNEXPECTED', '命名绑定的列名必须是标识符', colTok);
        }
        const column = this.next().value;
        if (!this.isPunct(':')) {
          this.error('E_PARSE_UNEXPECTED', '命名绑定须写成 列名: 取值，且同一原子内不得混用位置与命名参数', this.peek());
        }
        this.next(); // ':'
        const term = this.parseTerm();
        named.push({ column, term, span: spanOf(colTok) });
        if (!this.matchPunct(',')) break;
      }
      this.expectPunct(')');
      return { args: [], named };
    }
    const args = [];
    while (!this.isPunct(')')) {
      args.push(this.parseTerm());
      if (this.isPunct(':')) {
        this.error('E_PARSE_UNEXPECTED', '同一原子内不得混用位置与命名绑定（列名: 取值 须全用命名写法）', this.peek());
      }
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    return { args, named: null };
  }

  parseTerm() {
    const t = this.peek();
    // R5-2（0.4）：VIEWER 只能作 VISIBLE WHEN 谓词；出现在规则/约束/操作的原子项位置按语义错误报
    if (t.type === 'kw' && t.value === 'VIEWER') {
      this.error('E_SEM_UNDEFINED', 'VIEWER 只能用于 VISIBLE WHEN 谓词', t);
    }
    if (t.type === 'ident') { this.next(); return Ast.Var(t.value, spanOf(t)); }
    if (t.type === 'param') {
      if (!this.inTemplate && !this.inMacro) this.error('E_PARSE_UNEXPECTED', `模板参数 $${t.value} 只能出现在 TEMPLATE 体内`, t);
      this.next();
      return Ast.ParamRef(t.value, spanOf(t), 'var');
    }
    if (t.type === 'enum') { this.next(); return Ast.EnumLit(t.value, spanOf(t)); }
    return this.parseLiteral();
  }

  parseLiteral() {
    const t = this.peek();
    // §2.2：$name 出现在模板体外（如内容包数据行）→ E_PARSE_UNEXPECTED
    if (t.type === 'param' && !this.inTemplate && !this.inMacro) {
      this.error('E_PARSE_UNEXPECTED', `模板参数 $${t.value} 只能出现在 TEMPLATE 体内`, t);
    }
    if (t.type === 'int') { this.next(); return Ast.Lit('Int', t.value, spanOf(t)); }
    if (t.type === 'float') { this.next(); return Ast.Lit('Float', t.value, spanOf(t)); }
    if (t.type === 'string') { this.next(); return Ast.Lit('String', t.value, spanOf(t)); }
    if (t.type === 'enum') { this.next(); return Ast.EnumLit(t.value, spanOf(t)); }
    if (t.type === 'kw' && (t.value === 'true' || t.value === 'false')) {
      this.next();
      return Ast.Lit('Bool', t.value === 'true', spanOf(t));
    }
    if (t.type === 'op' && t.value === '-') {
      this.next();
      const n = this.parseLiteral();
      if (n.kind !== 'Lit' || (n.type !== 'Int' && n.type !== 'Float')) {
        this.error('E_PARSE_UNEXPECTED', '负号只能用于数值字面量', t);
      }
      return Object.assign({}, n, { value: -n.value, span: spanOf(t) });
    }
    this.error('E_PARSE_EXPECTED', `期望字面量，实际 ${this.describe(t)}`);
  }

  parseParams() {
    this.expectPunct('(');
    const params = [];
    const seen = new Set();
    while (!this.isPunct(')')) {
      const nt = this.peek();
      const pname = this.expectName('参数名');
      if (typeof pname === 'string') {
        if (seen.has(pname)) this.error('E_SEM_DUPLICATE', `参数重复: ${pname}`, nt);
        seen.add(pname);
      }
      this.expectPunct(':');
      const ty = this.expectName('参数类型');
      params.push(Ast.Param(pname, ty, spanOf(nt)));
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    return params;
  }

  parseOperationDecl() {
    const k = this.next();
    const name = this.expectName('操作名');
    const params = this.parseParams();
    this.expectPunct('{');
    let requires = null;
    let where = null;
    let effects = null;
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      if (this.isKw('REQUIRES')) {
        if (requires) this.error('E_SEM_DUPLICATE', `操作 ${name} 重复 REQUIRES`);
        this.next();
        requires = this.parseGoalBlock();
      } else if (this.isKw('WHERE')) {
        if (where) this.error('E_SEM_DUPLICATE', `操作 ${name} 重复 WHERE`);
        this.next();
        where = this.parseWhereBlock();
      } else if (this.isKw('EFFECTS')) {
        if (effects) this.error('E_SEM_DUPLICATE', `操作 ${name} 重复 EFFECTS`);
        this.next();
        effects = this.parseEffectsBlock();
      } else {
        this.error('E_PARSE_UNEXPECTED', `操作块只允许 REQUIRES/WHERE/EFFECTS，实际 ${this.describe(this.peek())}`);
      }
    }
    this.expectPunct('}');
    this.skipSemi();
    return Ast.OperationDecl(name, params, requires || [], where || [], effects || [], spanOf(k));
  }

  parseWhereBlock() {
    this.expectPunct('{');
    const bindings = [];
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      const nt = this.peek();
      const bname = this.expectName('绑定变量');
      this.expectOp('=');
      const expr = this.parseExpr('var');
      bindings.push(Ast.Binding(bname, expr, spanOf(nt)));
      this.skipSeps();
    }
    this.expectPunct('}');
    return bindings;
  }

  // 0.5 条件效果：IF/ELSE 在解析期脱糖为平铺 Effect 的 guard，保持 op.effects 平铺形状不变。
  parseEffectsBlock() {
    this.expectPunct('{');
    const effects = this.parseEffectItems(0);
    this.expectPunct('}');
    return effects;
  }

  parseEffectItems(depth) {
    const effects = [];
    while (!this.isPunct('}')) {
      this.skipSeps();
      if (this.isPunct('}')) break;
      const t = this.peek();
      if (is05() && this.isKw('IF')) {
        if (depth >= MAX_EFFECT_IF_DEPTH) {
          this.error('E_TEMPLATE_LIMIT', `EFFECTS 条件分支嵌套深度超过上限 ${MAX_EFFECT_IF_DEPTH}`, t);
        }
        const k = this.next();
        const cond = this.parseExpr('var');
        this.expectPunct('{');
        const thenEffects = this.parseEffectItems(depth + 1);
        this.expectPunct('}');
        if (!this.isKw('ELSE')) {
          this.error('E_PARSE_EXPECTED', 'EFFECTS 条件分支需要 ELSE', this.peek());
        }
        this.next();
        this.expectPunct('{');
        const elseEffects = this.parseEffectItems(depth + 1);
        this.expectPunct('}');
        for (const e of thenEffects) e.guard = { expr: cond, negated: false, span: spanOf(k) };
        for (const e of elseEffects) e.guard = { expr: cond, negated: true, span: spanOf(k) };
        effects.push(...thenEffects, ...elseEffects);
      } else if (t.type === 'kw' && (t.value === 'add' || t.value === 'del')) {
        this.next();
        const tableName = this.expectName('表名');
        const args = this.parseExprArgs();
        effects.push(Ast.Effect(t.value, tableName, args, [], spanOf(t)));
      } else if (t.type === 'kw' && t.value === 'set') {
        this.next();
        const tableName = this.expectName('表名');
        const keyArgs = this.parseExprArgs();
        const assigns = [];
        if (this.matchPunct('.')) {
          const col = this.expectIdent('列名');
          this.expectOp('=');
          const expr = this.parseExpr('var');
          assigns.push(Ast.Assign(col.value, expr, spanOf(col)));
        } else {
          this.expectPunct('{');
          while (!this.isPunct('}')) {
            this.skipSeps();
            if (this.isPunct('}')) break;
            const col = this.expectIdent('列名');
            this.expectOp('=');
            const expr = this.parseExpr('var');
            assigns.push(Ast.Assign(col.value, expr, spanOf(col)));
            this.skipSeps();
          }
          this.expectPunct('}');
        }
        effects.push(Ast.Effect('set', tableName, keyArgs, assigns, spanOf(t)));
      } else {
        this.error('E_PARSE_UNEXPECTED', is05()
          ? `EFFECTS 只允许 add/del/set/IF，实际 ${this.describe(t)}`
          : `${versionHint('0.5', 'EFFECTS 条件分支')}；EFFECTS 只允许 add/del/set，实际 ${this.describe(t)}`);
      }
      if (effects.length > MAX_EFFECT_ITEMS) {
        this.error('E_TEMPLATE_LIMIT', `操作 EFFECTS 效果数 ${effects.length} 超过上限 ${MAX_EFFECT_ITEMS}`, t);
      }
      this.skipSeps();
    }
    return effects;
  }

  parseExprArgs() {
    this.expectPunct('(');
    const args = [];
    while (!this.isPunct(')')) {
      args.push(this.parseExpr('var'));
      if (!this.matchPunct(',')) break;
    }
    this.expectPunct(')');
    return args;
  }

  parseCommandDecl() {
    const k = this.next();
    const name = this.expectName('命令动词');
    const params = this.parseParams();
    this.expectOp('->');
    const operation = this.expectName('操作名');
    const args = this.parseExprArgs();
    this.skipSemi();
    return Ast.CommandDecl(name, params, operation, args, spanOf(k));
  }

  // ---------- expressions ----------
  parseExpr(mode) {
    // 深度由实际嵌套构造（括号/一元运算/子查询）计数，见 parsePrimary / parseNot / parseUnary / parseInTail
    return this.parseOr(mode);
  }

  parseOr(mode) {
    let lhs = this.parseAnd(mode);
    while (this.matchKw('OR')) {
      const opTok = this.tokens[this.pos - 1];
      const rhs = this.parseAnd(mode);
      lhs = Ast.Binary('OR', lhs, rhs, spanOf(opTok));
    }
    return lhs;
  }

  parseAnd(mode) {
    let lhs = this.parseNot(mode);
    while (this.matchKw('AND')) {
      const opTok = this.tokens[this.pos - 1];
      const rhs = this.parseNot(mode);
      lhs = Ast.Binary('AND', lhs, rhs, spanOf(opTok));
    }
    return lhs;
  }

  parseNot(mode) {
    if (this.matchKw('NOT')) {
      const t = this.tokens[this.pos - 1];
      this.enterNesting();
      try {
        return Ast.Unary('NOT', this.parseNot(mode), spanOf(t));
      } finally {
        this.exprDepth--;
      }
    }
    return this.parseComparison(mode);
  }

  parseComparison(mode) {
    const startTok = this.peek();
    let lhs = this.parseAdditive(mode);
    if (this.isKw('IN') || (this.isKw('NOT') && this.isKw('IN', 1))) {
      const negated = this.isKw('NOT');
      if (negated) this.next();
      this.next();
      return this.parseInTail(lhs, negated, mode, spanOf(startTok));
    }
    const t = this.peek();
    if (t.type === 'op' && COMPARE_OPS.has(t.value)) {
      const op = this.next().value;
      const rhs = this.parseAdditive(mode);
      return Ast.Binary(op, lhs, rhs, spanOf(t));
    }
    return lhs;
  }

  parseAdditive(mode) {
    let lhs = this.parseMultiplicative(mode);
    while (this.isOp('+') || this.isOp('-')) {
      const opTok = this.next();
      const rhs = this.parseMultiplicative(mode);
      lhs = Ast.Binary(opTok.value, lhs, rhs, spanOf(opTok));
    }
    return lhs;
  }

  parseMultiplicative(mode) {
    let lhs = this.parseUnary(mode);
    while (this.isOp('*') || this.isOp('/') || this.isOp('%')) {
      const opTok = this.next();
      const rhs = this.parseUnary(mode);
      lhs = Ast.Binary(opTok.value, lhs, rhs, spanOf(opTok));
    }
    return lhs;
  }

  parseUnary(mode) {
    if (this.matchOp('-')) {
      const t = this.tokens[this.pos - 1];
      this.enterNesting();
      try {
        return Ast.Unary('-', this.parseUnary(mode), spanOf(t));
      } finally {
        this.exprDepth--;
      }
    }
    if (this.matchKw('NOT')) {
      const t = this.tokens[this.pos - 1];
      this.enterNesting();
      try {
        return Ast.Unary('NOT', this.parseUnary(mode), spanOf(t));
      } finally {
        this.exprDepth--;
      }
    }
    return this.parsePrimary(mode);
  }

  parsePrimary(mode) {
    const t = this.peek();
    if (t.type === 'kw' && t.value === 'EXISTS' && this.isPunct('(', 1)) {
      const k = this.next();
      this.expectPunct('(');
      this.enterNesting();
      try {
        const q = this.parseQueryNode();
        this.expectPunct(')');
        return Ast.Exists(q, false, spanOf(k));
      } finally {
        this.exprDepth--;
      }
    }
    if (t.type === 'int' || t.type === 'float' || t.type === 'string' || t.type === 'enum' ||
        (t.type === 'kw' && (t.value === 'true' || t.value === 'false'))) {
      return this.parseLiteral();
    }
    if (t.type === 'kw' && t.value === 'VIEWER') {
      // 0.4 保留字：仅作 VISIBLE WHEN 谓词内的请求者标量（analysis 在其他上下文报 E_SEM_UNDEFINED）
      this.next();
      return Ast.Actor(spanOf(t));
    }
    if (t.type === 'ident') {
      const nameTok = this.next();
      if (this.matchPunct('(')) {
        const args = [];
        if (this.isOp('*') && this.isPunct(')', 1)) {
          const st = this.next();
          args.push(Ast.Star(spanOf(st)));
        } else {
          while (!this.isPunct(')')) {
            args.push(this.parseExpr(mode));
            if (!this.matchPunct(',')) break;
          }
        }
        this.expectPunct(')');
        return Ast.Call(nameTok.value, args, spanOf(nameTok));
      }
      if (this.matchPunct('.')) {
        const col = this.expectIdent('列名');
        return Ast.Column(nameTok.value, col.value, spanOf(nameTok));
      }
      if (mode === 'column') return Ast.Column(null, nameTok.value, spanOf(nameTok));
      return Ast.Var(nameTok.value, spanOf(nameTok));
    }
    if (t.type === 'param') {
      if (!this.inTemplate && !this.inMacro) this.error('E_PARSE_UNEXPECTED', `模板参数 $${t.value} 只能出现在 TEMPLATE 体内`, t);
      this.next();
      return Ast.ParamRef(t.value, spanOf(t), mode === 'column' ? 'column' : 'var');
    }
    if (this.matchPunct('(')) {
      this.enterNesting();
      try {
        if (this.isKw('SELECT')) {
          const q = this.parseQueryNode();
          this.expectPunct(')');
          return Ast.ScalarSubquery(q, spanOf(t));
        }
        const e = this.parseExpr(mode);
        this.expectPunct(')');
        return e;
      } finally {
        this.exprDepth--;
      }
    }
    this.error('E_PARSE_UNEXPECTED', `期望表达式，实际 ${this.describe(t)}`);
  }

  // ---------- content pack ----------
  parseContent() {
    this.expectKw('CONTENT');
    this.expectKw('PACK');
    const nameTok = this.peek();
    // §2.2：$name 只允许出现在 TEMPLATE 体内，内容包中出现 → E_PARSE_UNEXPECTED
    if (nameTok.type === 'param') this.error('E_PARSE_UNEXPECTED', `模板参数 $${nameTok.value} 只能出现在 TEMPLATE 体内`, nameTok);
    if (nameTok.type !== 'string') this.error('E_PARSE_INVALID_CONTENT', 'CONTENT PACK 后需要名称字符串');
    this.next();
    this.expectKw('VERSION');
    const verTok = this.peek();
    if (verTok.type === 'param') this.error('E_PARSE_UNEXPECTED', `模板参数 $${verTok.value} 只能出现在 TEMPLATE 体内`, verTok);
    if (verTok.type !== 'int') this.error('E_PARSE_INVALID_CONTENT', 'VERSION 后需要整数版本');
    this.next();
    this.skipSemi();
    const tables = [];
    while (!this.isEof()) {
      this.skipSemi();
      if (this.isEof()) break;
      const tt = this.peek();
      if (tt.type === 'param') this.error('E_PARSE_UNEXPECTED', `模板参数 $${tt.value} 只能出现在 TEMPLATE 体内`, tt);
      if (tt.type !== 'ident') this.error('E_PARSE_INVALID_CONTENT', `内容包只允许数据行，实际 ${this.describe(tt)}`);
      const table = this.next();
      this.expectPunct(':');
      const rows = [];
      if (!this.isPunct(';') && !this.isEof() && !(this.peek().type === 'ident' && this.isPunct(':', 1))) {
        while (true) {
          const rowTok = this.peek();
          if (!this.isPunct('(')) break;
          this.next();
          const values = [];
          while (!this.isPunct(')')) {
            values.push(this.parseLiteral());
            if (!this.matchPunct(',')) break;
          }
          this.expectPunct(')');
          rows.push({ values, span: spanOf(rowTok) });
          if (this.matchPunct(',')) continue;
          break;
        }
      }
      this.skipSemi();
      tables.push({ name: table.value, rows, span: spanOf(table) });
    }
    return Ast.ContentPack(nameTok.value, verTok.value, tables, this.file);
  }

  // ---------- query ----------
  parseQueryNode() {
    const first = this.parseSelectCore();
    const unions = [];
    while (this.matchKw('UNION')) unions.push(this.parseSelectCore());
    let orderBy = null;
    if (this.matchKw('ORDER')) {
      this.expectKw('BY');
      orderBy = [];
      while (true) {
        const start = this.peek();
        const expr = this.parseExpr('column');
        let desc = false;
        if (this.matchKw('DESC')) desc = true;
        else this.matchKw('ASC');
        orderBy.push(Ast.OrderItem(expr, desc, spanOf(start)));
        if (!this.matchPunct(',')) break;
      }
    }
    let limit = null;
    if (this.matchKw('LIMIT')) {
      const lt = this.peek();
      if (lt.type === 'int') {
        this.next();
        limit = lt.value;
      } else if (lt.type === 'param' && this.inTemplate) {
        this.next();
        limit = Ast.ParamRef(lt.value, spanOf(lt), 'limit');
      } else {
        this.error('E_PARSE_EXPECTED', 'LIMIT 后需要整数');
      }
    }
    first.unions = unions;
    first.orderBy = orderBy;
    first.limit = limit;
    return first;
  }

  parseSelectCore() {
    const k = this.expectKw('SELECT');
    const distinct = this.matchKw('DISTINCT');
    const select = [];
    if (this.matchOp('*')) {
      select.push(Ast.SelectItem(null, null, spanOf(k)));
    } else {
      while (true) {
        const start = this.peek();
        const expr = this.parseExpr('column');
        let alias = null;
        if (this.matchKw('AS')) {
          alias = this.expectIdent('列别名').value;
        } else if (this.peek().type === 'ident') {
          alias = this.next().value;
        }
        select.push(Ast.SelectItem(expr, alias, spanOf(start)));
        if (!this.matchPunct(',')) break;
      }
    }
    this.expectKw('FROM');
    const from = this.parseTableRef();
    const joins = [];
    while (this.matchKw('JOIN')) {
      const jt = this.tokens[this.pos - 1];
      const table = this.parseTableRef();
      this.expectKw('ON');
      const on = this.parseExpr('column');
      joins.push(Ast.Join(table, on, spanOf(jt)));
    }
    let where = null;
    if (this.matchKw('WHERE')) where = this.parseExpr('column');
    const groupBy = [];
    if (this.matchKw('GROUP')) {
      this.expectKw('BY');
      while (true) {
        groupBy.push(this.parseExpr('column'));
        if (!this.matchPunct(',')) break;
      }
    }
    let having = null;
    if (this.matchKw('HAVING')) having = this.parseExpr('column');
    return Ast.Query({ distinct, select, from, joins, where, groupBy, having, span: spanOf(k) });
  }

  parseTableRef() {
    if (this.isPunct('(')) {
      const pt = this.next();
      if (!this.isKw('SELECT')) this.error('E_PARSE_EXPECTED', 'FROM 子查询必须为 SELECT 查询');
      const q = this.parseQueryNode();
      this.expectPunct(')');
      this.matchKw('AS');
      const at = this.peek();
      if (at.type !== 'ident') this.error('E_PARSE_EXPECTED', '派生表必须提供别名');
      this.next();
      return Ast.TableRef(null, at.value, spanOf(pt), q);
    }
    const tspan = this.peek();
    const tname = this.expectName('表名');
    let alias = null;
    if (this.matchKw('AS')) alias = this.expectIdent('表别名').value;
    else if (this.peek().type === 'ident') alias = this.next().value;
    return Ast.TableRef(tname, alias || (typeof tname === 'string' ? tname : null), spanOf(tspan), null);
  }
}

function parseSystem(src, file = '<system>') {
  const tokens = tokenize(src, file);
  const p = new Parser(tokens, file, src);
  return p.parseSystem();
}

function parseContent(src, file = '<content>') {
  const tokens = tokenize(src, file);
  const p = new Parser(tokens, file, src);
  if (!p.isKw('CONTENT')) p.error('E_PARSE_INVALID_CONTENT', '内容包必须以 CONTENT PACK 开头');
  return p.parseContent();
}

function parseQuery(src, file = '<query>') {
  const tokens = tokenize(src, file);
  const p = new Parser(tokens, file, src);
  if (!p.isKw('SELECT')) p.error('E_PARSE_EXPECTED', '查询必须以 SELECT 开头');
  const q = p.parseQueryNode();
  p.skipSemi();
  if (!p.isEof()) p.error('E_PARSE_UNEXPECTED', `查询末尾有多余内容 ${p.describe(p.peek())}`);
  p.checkNesting(q);
  return q;
}

module.exports = { Parser, parseSystem, parseContent, parseQuery };
