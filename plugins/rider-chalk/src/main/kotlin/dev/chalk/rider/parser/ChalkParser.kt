package dev.chalk.rider.parser

import com.intellij.lang.PsiBuilder
import com.intellij.psi.tree.IElementType
import dev.chalk.rider.lexer.ChalkLexer
import dev.chalk.rider.lexer.ChalkTokenTypes

/**
 * CHALK 递归下降解析器（PsiBuilder 版），语法覆盖 `docs/spec/CHALK-SPEC-v0.1.md` §3–§12：
 * 系统模型（MODULE/IMPORT/EXPORT、TYPE、ENUM、TABLE/SAVE TABLE、RULE、VIEW、CONSTRAINT、
 * OPERATION、COMMAND、TEMPLATE/APPLY）与内容包（CONTENT PACK）。
 *
 * 与 `src/core/parser.js` 的差别只在容错：解析失败时记录错误并尽量前进到隔断点，
 * 保证任意不完整输入也能生成可供高亮/补全/引用使用的 PSI。
 */
class ChalkParser(private val b: PsiBuilder) {

    // ---------------------------------------------------------------- helpers

    private fun eof(): Boolean = b.eof()

    private fun at(t: IElementType): Boolean = b.tokenType == t

    private fun atKw(word: String): Boolean = b.tokenType == ChalkTokenTypes.KEYWORD && b.tokenText?.toString() == word

    private fun tokenText(): String = b.tokenText?.toString() ?: ""

    private fun describeToken(): String {
        if (eof()) return "文件结束"
        val t = b.tokenType
        val text = tokenText()
        return when (t) {
            ChalkTokenTypes.KEYWORD, ChalkTokenTypes.LBRACE, ChalkTokenTypes.RBRACE,
            ChalkTokenTypes.LPAREN, ChalkTokenTypes.RPAREN, ChalkTokenTypes.LBRACKET,
            ChalkTokenTypes.RBRACKET, ChalkTokenTypes.COMMA, ChalkTokenTypes.DOT,
            ChalkTokenTypes.COLON, ChalkTokenTypes.SEMICOLON, ChalkTokenTypes.EQ,
            ChalkTokenTypes.NEQ, ChalkTokenTypes.LT, ChalkTokenTypes.LE, ChalkTokenTypes.GT,
            ChalkTokenTypes.GE, ChalkTokenTypes.PLUS, ChalkTokenTypes.MINUS,
            ChalkTokenTypes.STAR, ChalkTokenTypes.SLASH, ChalkTokenTypes.PERCENT,
            ChalkTokenTypes.ARROW -> "'$text'"
            ChalkTokenTypes.STRING -> "字符串 $text"
            ChalkTokenTypes.INT_LITERAL, ChalkTokenTypes.FLOAT_LITERAL -> "数值 $text"
            ChalkTokenTypes.IDENTIFIER -> "标识符 $text"
            ChalkTokenTypes.ENUM_LITERAL -> "枚举字面量 $text"
            ChalkTokenTypes.PARAM -> "模板参数 $text"
            else -> "'$text'"
        }
    }

    private fun advance() {
        if (!eof()) b.advanceLexer()
    }

    private fun match(t: IElementType): Boolean {
        if (at(t)) {
            advance()
            return true
        }
        return false
    }

    private fun matchKw(word: String): Boolean {
        if (atKw(word)) {
            advance()
            return true
        }
        return false
    }

    private fun expect(t: IElementType, what: String): Boolean {
        if (at(t)) {
            advance()
            return true
        }
        b.error("期望$what，实际 ${describeToken()}")
        return false
    }

    private fun expectKw(word: String): Boolean {
        if (atKw(word)) {
            advance()
            return true
        }
        b.error("期望 $word，实际 ${describeToken()}")
        return false
    }

    /** 名称位置：普通标识符或（模板体内）`$param`。 */
    private fun expectName(what: String, allowParam: Boolean = true): Boolean {
        if (at(ChalkTokenTypes.IDENTIFIER) || (allowParam && at(ChalkTokenTypes.PARAM))) {
            advance()
            return true
        }
        b.error("期望$what，实际 ${describeToken()}")
        return false
    }

    private fun skipSeps() {
        while (at(ChalkTokenTypes.COMMA) || at(ChalkTokenTypes.SEMICOLON)) advance()
    }

    private fun skipSemis() {
        while (at(ChalkTokenTypes.SEMICOLON)) advance()
    }

    // ---------------------------------------------------------------- entry

    fun parseFile() {
        if (atKw("CONTENT")) parseContentPack() else parseSystem()
    }

    // ---------------------------------------------------------------- system

    private fun parseSystem() {
        while (!eof()) {
            if (match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            val kw = if (at(ChalkTokenTypes.KEYWORD)) tokenText() else null
            // 0.4（S-12）：MACRO 是上下文关键字（不在关键字表）；顶层 ident "MACRO" 后跟名称按宏声明解析
            if (kw == null && at(ChalkTokenTypes.IDENTIFIER) && tokenText() == "MACRO") {
                parseMacroDecl()
                if (b.currentOffset == before && !eof()) advance()
                continue
            }
            when (kw) {
                "MODULE" -> parseModuleDecl()
                "IMPORT" -> parseImportDecl()
                "EXPORT" -> parseExportDecl()
                "TEMPLATE" -> parseTemplateDecl()
                "APPLY" -> parseApplyDecl()
                "TYPE" -> parseTypeDecl()
                "ENUM" -> parseEnumDecl()
                "TABLE" -> parseTableDecl(save = false)
                "SAVE" -> parseTableDecl(save = true)
                "RULE" -> parseRuleDecl()
                "VIEW" -> parseViewDecl()
                "CONSTRAINT" -> parseConstraintDecl()
                "OPERATION" -> parseOperationDecl()
                "COMMAND" -> parseCommandDecl()
                else -> {
                    b.error("不支持的顶层声明 ${describeToken()}")
                    // 同步到下一个顶层声明起始关键字
                    advance()
                    while (!eof() && !isDeclStart()) advance()
                }
            }
            if (b.currentOffset == before && !eof()) advance()
        }
    }

    private fun isDeclStart(): Boolean {
        if (!at(ChalkTokenTypes.KEYWORD)) return false
        return tokenText() in ChalkTokenTypes.DECL_START_KEYWORDS
    }

    private fun parseModuleDecl() {
        val m = b.mark()
        advance() // MODULE
        expectName("模块名", allowParam = false)
        m.done(ChalkElementTypes.MODULE_DECL)
    }

    private fun parseImportDecl() {
        val m = b.mark()
        advance() // IMPORT
        if (!at(ChalkTokenTypes.STRING)) {
            b.error("IMPORT 后需要字符串路径，实际 ${describeToken()}")
        } else {
            advance()
            if (matchKw("AS")) expectName("模块别名", allowParam = false)
        }
        m.done(ChalkElementTypes.IMPORT_DECL)
    }

    private fun parseExportDecl() {
        val m = b.mark()
        advance() // EXPORT
        expectName("导出模板名", allowParam = false)
        while (match(ChalkTokenTypes.COMMA)) {
            expectName("导出模板名", allowParam = false)
        }
        m.done(ChalkElementTypes.EXPORT_DECL)
    }

    private fun parseTemplateDecl() {
        val m = b.mark()
        advance() // TEMPLATE
        expectName("模板名")
        if (at(ChalkTokenTypes.LPAREN)) {
            parseTemplateParamList()
        } else {
            b.error("期望 '('，实际 ${describeToken()}")
        }
        if (!matchKw("BEGIN")) {
            b.error("期望 BEGIN，实际 ${describeToken()}")
        }
        while (!eof() && !atKw("END")) {
            if (match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            parseTemplateStmt()
            if (b.currentOffset == before && !eof()) advance()
        }
        if (eof()) b.error("模板体缺少 END") else advance() // END
        m.done(ChalkElementTypes.TEMPLATE_DECL)
    }

    /** 0.4（S-13）：模板体单条语句——声明 / APPLY / 编译期 IF / 编译期 FOR（FOR 为上下文关键字）。 */
    private fun parseTemplateStmt() {
        if (atKw("IF")) { parseCompileIf(); return }
        if (at(ChalkTokenTypes.IDENTIFIER) && tokenText() == "FOR") { parseCompileFor(); return }
        val kw = if (at(ChalkTokenTypes.KEYWORD)) tokenText() else null
        when (kw) {
            "TYPE" -> parseTypeDecl()
            "ENUM" -> parseEnumDecl()
            "TABLE" -> parseTableDecl(save = false)
            "SAVE" -> parseTableDecl(save = true)
            "RULE" -> parseRuleDecl()
            "VIEW" -> parseViewDecl()
            "CONSTRAINT" -> parseConstraintDecl()
            "OPERATION" -> parseOperationDecl()
            "COMMAND" -> parseCommandDecl()
            "APPLY" -> parseApplyDecl()
            "TEMPLATE" -> {
                b.error("模板体内不允许嵌套 TEMPLATE")
                advance()
            }
            else -> {
                b.error("模板体不支持的语句 ${describeToken()}")
                advance()
            }
        }
    }

    /** 0.4（S-13）：`IF <静态条件> { 语句* } [ELSE { 语句* }]`（仅模板体）。 */
    private fun parseCompileIf() {
        advance() // IF
        val before = b.currentOffset
        parseExpression(columnMode = false)
        if (b.currentOffset == before) b.error("IF 后需要静态条件，实际 ${describeToken()}")
        parseTemplateStmtBlock()
        if (atKw("ELSE")) {
            advance()
            if (at(ChalkTokenTypes.LBRACE)) {
                parseTemplateStmtBlock()
            } else {
                b.error("ELSE 后需要 '{'，实际 ${describeToken()}")
            }
        }
    }

    /** 0.4（S-13）：`FOR $x IN { 项, ... } { 语句* }`（FOR 为上下文关键字）。 */
    private fun parseCompileFor() {
        advance() // FOR（上下文关键字）
        if (at(ChalkTokenTypes.PARAM)) advance() else b.error("FOR 后需要循环变量 \$x，实际 ${describeToken()}")
        if (at(ChalkTokenTypes.KEYWORD) && tokenText() == "IN") advance() else b.error("FOR 后需要 IN，实际 ${describeToken()}")
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("FOR 列表需要 '{'，实际 ${describeToken()}")
        } else {
            var first = true
            while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
                if (match(ChalkTokenTypes.COMMA)) { first = true; continue }
                val before = b.currentOffset
                when {
                    at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM) -> advance()
                    at(ChalkTokenTypes.ENUM_LITERAL) || at(ChalkTokenTypes.INT_LITERAL) ||
                        at(ChalkTokenTypes.FLOAT_LITERAL) || at(ChalkTokenTypes.STRING) ||
                        at(ChalkTokenTypes.MINUS) || atKw("true") || atKw("false") -> parseLiteralNode()
                    else -> {
                        b.error("FOR 列表项只允许标识符或字面量，实际 ${describeToken()}")
                        advance()
                    }
                }
                first = false
                if (b.currentOffset == before && !eof()) advance()
            }
            if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        }
        parseTemplateStmtBlock()
    }

    private fun parseTemplateStmtBlock() {
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.SEMICOLON) || match(ChalkTokenTypes.COMMA)) continue
            val before = b.currentOffset
            parseTemplateStmt()
            if (b.currentOffset == before && !eof()) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
    }

    /** 0.4（S-12）：`MACRO Name($p, ...) = { 目标, ... };`（顶层上下文关键字）。 */
    private fun parseMacroDecl() {
        val m = b.mark()
        advance() // MACRO
        expectName("宏名", allowParam = false)
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
        } else {
            while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
                if (at(ChalkTokenTypes.PARAM)) advance() else b.error("宏形参必须是 \$name，实际 ${describeToken()}")
                if (match(ChalkTokenTypes.COMMA)) continue
                if (at(ChalkTokenTypes.RPAREN)) break
                b.error("期望 ',' 或 ')'，实际 ${describeToken()}")
                if (!at(ChalkTokenTypes.PARAM)) advance()
            }
            if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
        }
        if (!match(ChalkTokenTypes.EQ)) b.error("期望 '='，实际 ${describeToken()}")
        parseGoalBlock()
        m.done(ChalkElementTypes.RULE_DECL)
    }

    private fun parseTemplateParamList() {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('")
            m.done(ChalkElementTypes.TEMPLATE_PARAM_LIST)
            return
        }
        while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
            val before = b.currentOffset
            if (at(ChalkTokenTypes.PARAM)) {
                advance()
            } else {
                b.error("模板形参必须是 \$name，实际 ${describeToken()}")
                if (at(ChalkTokenTypes.COMMA)) {
                    advance()
                    continue
                }
                if (at(ChalkTokenTypes.RPAREN)) break
                advance()
            }
            if (match(ChalkTokenTypes.COMMA)) continue
            if (at(ChalkTokenTypes.RPAREN) || b.currentOffset == before) break
            b.error("期望 ',' 或 ')'，实际 ${describeToken()}")
        }
        if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
        m.done(ChalkElementTypes.TEMPLATE_PARAM_LIST)
    }

    private fun parseApplyDecl() {
        val m = b.mark()
        advance() // APPLY
        expectName("模板名")
        // 0.4（S-11）：限定模板名 别名.模板名
        if (match(ChalkTokenTypes.DOT)) expectName("模板名", allowParam = false)
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
        } else {
            while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
                val before = b.currentOffset
                val arg = b.mark()
                parseApplyArg()
                arg.done(ChalkElementTypes.APPLY_ARG)
                if (match(ChalkTokenTypes.COMMA)) continue
                if (at(ChalkTokenTypes.RPAREN)) break
                b.error("期望 ',' 或 ')'，实际 ${describeToken()}")
                if (b.currentOffset == before) advance()
            }
            if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
        }
        m.done(ChalkElementTypes.APPLY_DECL)
    }

    private fun parseApplyArg() {
        if (at(ChalkTokenTypes.IDENTIFIER)) {
            advance()
            return
        }
        if (at(ChalkTokenTypes.PARAM)) {
            advance()
            return
        }
        // 0.3（S-08-01）：字段块实参 { 条目* }（列声明或 KEY(...)）
        if (at(ChalkTokenTypes.LBRACE)) {
            parseApplyFieldBlock()
            return
        }
        if (at(ChalkTokenTypes.MINUS) || at(ChalkTokenTypes.INT_LITERAL) || at(ChalkTokenTypes.FLOAT_LITERAL) ||
            at(ChalkTokenTypes.STRING) || at(ChalkTokenTypes.ENUM_LITERAL) || atKw("true") || atKw("false")
        ) {
            parseLiteralNode()
            return
        }
        b.error("APPLY 实参只允许标识符、字面量或字段块，实际 ${describeToken()}")
    }

    /** 0.3（S-08-01）：APPLY 字段块实参 `{ 列声明 | KEY(...) }`（条目与表体同形）。 */
    private fun parseApplyFieldBlock() {
        val m = b.mark()
        advance() // {
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.COMMA) || match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            if (atKw("KEY")) parseKeyClause() else parseColumnDecl()
            if (b.currentOffset == before && !eof()) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.APPLY_ARG)
    }

    private fun parseTypeDecl() {
        val m = b.mark()
        advance() // TYPE
        expectName("类型名")
        m.done(ChalkElementTypes.TYPE_DECL)
    }

    private fun parseEnumDecl() {
        val m = b.mark()
        advance() // ENUM
        expectName("枚举名")
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.ENUM_DECL)
            return
        }
        var first = true
        var afterSep = false
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.COMMA)) {
                afterSep = true
                continue
            }
            if (!first && !afterSep) {
                // 值之间缺少逗号：报错但继续解析，保持恢复能力
                b.error("期望 ',' 或 '}'，实际 ${describeToken()}")
            }
            first = false
            afterSep = false
            val before = b.currentOffset
            val ev = b.mark()
            if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
                advance()
                ev.done(ChalkElementTypes.ENUM_VALUE)
            } else {
                ev.drop()
                b.error("期望枚举值，实际 ${describeToken()}")
                advance()
            }
            if (b.currentOffset == before) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.ENUM_DECL)
    }

    private fun parseTableDecl(save: Boolean) {
        val m = b.mark()
        if (save) {
            advance() // SAVE
            expectKw("TABLE")
        } else {
            advance() // TABLE
        }
        expectName("表名")
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.TABLE_DECL)
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.COMMA) || match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            // 0.4（S-09-01）：表体至多一处 `VISIBLE WHEN <Expr>`（VISIBLE/WHEN 是上下文词，不是关键字）
            if (at(ChalkTokenTypes.IDENTIFIER) && tokenText() == "VISIBLE") {
                parseVisibleWhenClause()
            } else if (atKw("KEY")) {
                parseKeyClause()
            } else if (at(ChalkTokenTypes.PARAM) && b.lookAhead(1) !in setOf(ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.PARAM)) {
                // 0.3（S-08-02）：模板体表字段块形参占位 `$fields`（后跟行/块终止符，而非列类型）
                val pm = b.mark()
                advance()
                pm.done(ChalkElementTypes.COLUMN_DECL)
            } else {
                parseColumnDecl()
            }
            if (b.currentOffset == before && !eof()) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.TABLE_DECL)
    }

    /** 0.4（S-09-01）：`VISIBLE WHEN <Expr>`（上下文词 VISIBLE / WHEN；表体子句）。 */
    private fun parseVisibleWhenClause() {
        val m = b.mark()
        advance() // VISIBLE
        if (at(ChalkTokenTypes.IDENTIFIER) && tokenText() == "WHEN") {
            advance()
        } else {
            b.error("VISIBLE 后需要 WHEN，实际 ${describeToken()}")
        }
        val before = b.currentOffset
        parseExpression(columnMode = false)
        if (b.currentOffset == before) b.error("VISIBLE WHEN 后需要布尔谓词，实际 ${describeToken()}")
        m.done(ChalkElementTypes.COLUMN_DECL)
    }

    private fun parseColumnDecl() {
        val m = b.mark()
        val before = b.currentOffset
        if (!expectName("列名", allowParam = true)) {
            if (!at(ChalkTokenTypes.RBRACE) && !at(ChalkTokenTypes.RBRACE)) {
                advance()
            }
            m.done(ChalkElementTypes.COLUMN_DECL)
            return
        }
        parseTypeRef()
        if (atKw("PRIMARY")) {
            advance()
            expectKw("KEY")
        }
        m.done(ChalkElementTypes.COLUMN_DECL)
        if (b.currentOffset == before && !eof()) advance()
    }

    private fun parseTypeRef(): Boolean {
        if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
            val m = b.mark()
            advance()
            m.done(ChalkElementTypes.TYPE_REF)
            return true
        }
        b.error("期望类型名，实际 ${describeToken()}")
        return false
    }

    private fun parseKeyClause() {
        val m = b.mark()
        advance() // KEY
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
            m.done(ChalkElementTypes.KEY_CLAUSE)
            return
        }
        while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
            val before = b.currentOffset
            expectName("键列名", allowParam = true)
            if (match(ChalkTokenTypes.COMMA)) continue
            if (at(ChalkTokenTypes.RPAREN)) break
            b.error("期望 ',' 或 ')'，实际 ${describeToken()}")
            if (b.currentOffset == before) advance()
        }
        if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
        m.done(ChalkElementTypes.KEY_CLAUSE)
    }

    private fun parseRuleDecl() {
        val m = b.mark()
        advance() // RULE
        expectName("规则名")
        parseRuleHeadArgs()
        parseRuleGoalBlock()
        m.done(ChalkElementTypes.RULE_DECL)
    }

    private fun parseRuleHeadArgs() {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
            m.done(ChalkElementTypes.RULE_HEAD_ARGS)
            return
        }
        while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
            val before = b.currentOffset
            if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
                advance()
            } else {
                b.error("期望规则头变量，实际 ${describeToken()}")
                if (!at(ChalkTokenTypes.RPAREN)) advance()
            }
            if (match(ChalkTokenTypes.COMMA)) continue
            if (at(ChalkTokenTypes.RPAREN)) break
            b.error("期望 ',' 或 ')'，实际 ${describeToken()}")
            if (b.currentOffset == before) advance()
        }
        if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
        m.done(ChalkElementTypes.RULE_HEAD_ARGS)
    }

    private fun parseViewDecl() {
        val m = b.mark()
        advance() // VIEW
        expectName("视图名")
        if (!matchKw("AS")) b.error("期望 AS，实际 ${describeToken()}")
        parseQuery()
        m.done(ChalkElementTypes.VIEW_DECL)
    }

    private fun parseConstraintDecl() {
        val m = b.mark()
        advance() // CONSTRAINT
        expectName("约束名")
        parseGoalBlock()
        m.done(ChalkElementTypes.CONSTRAINT_DECL)
    }

    private fun parseGoalBlock() {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.GOAL_BLOCK)
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (at(ChalkTokenTypes.COMMA) || at(ChalkTokenTypes.SEMICOLON)) {
                advance()
                continue
            }
            val before = b.currentOffset
            val g = b.mark()
            parseExpression(columnMode = false)
            if (b.currentOffset > before) {
                g.done(ChalkElementTypes.GOAL)
            } else {
                g.drop()
                // parsePrimary 已报错；跳过当前记号避免死循环
                if (!eof() && !at(ChalkTokenTypes.RBRACE)) advance()
            }
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.GOAL_BLOCK)
    }

    /**
     * 0.2 规则体：`RuleItem ::= Goal | IfBlock`。与 [parseGoalBlock]（CONSTRAINT 用）不同，
     * 这里允许顶层 `IF / ELSE IF / ELSE` 条件糖（13 §3.2；仅 RULE 体顶层）。
     */
    private fun parseRuleGoalBlock() {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.GOAL_BLOCK)
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (at(ChalkTokenTypes.COMMA) || at(ChalkTokenTypes.SEMICOLON)) {
                advance()
                continue
            }
            if (atKw("IF")) {
                parseIfBlock()
                continue
            }
            val before = b.currentOffset
            val g = b.mark()
            parseExpression(columnMode = false)
            if (b.currentOffset > before) {
                g.done(ChalkElementTypes.GOAL)
            } else {
                g.drop()
                if (!eof() && !at(ChalkTokenTypes.RBRACE)) advance()
            }
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.GOAL_BLOCK)
    }

    /** `IF Condition { RuleItem* } (ELSE IF Condition { RuleItem* })* [ELSE { RuleItem* }]` */
    private fun parseIfBlock() {
        val m = b.mark()
        advance() // IF
        parseIfCondition()
        parseRuleGoalBlock()
        while (atKw("ELSE")) {
            advance() // ELSE
            if (atKw("IF")) {
                advance()
                parseIfCondition()
                parseRuleGoalBlock()
            } else if (at(ChalkTokenTypes.LBRACE)) {
                parseRuleGoalBlock()
                break
            } else {
                b.error("ELSE 后需要 IF 或 '{'，实际 ${describeToken()}")
                break
            }
        }
        m.done(ChalkElementTypes.IF_BLOCK)
    }

    /**
     * 0.2 一期条件：单个比较目标 `a op b`（op ∈ {=, <>, <, <=, >, >=}），
     * 不允许复合布尔表达式（AND/OR/NOT）作条件（13 §3.2）。非法条件在条件起点报错，仍继续解析。
     */
    private fun parseIfCondition() {
        val start = b.currentOffset
        if (!conditionLooksValid(start)) {
            b.error("IF 后需要单个比较条件 a op b（0.2 一期不支持 AND/OR/NOT 复合条件），实际 ${describeToken()}")
        }
        val m = b.mark()
        val before = b.currentOffset
        parseExpression(columnMode = false)
        if (b.currentOffset > before) {
            m.done(ChalkElementTypes.IF_CONDITION)
        } else {
            m.drop()
        }
    }

    private fun conditionLooksValid(startOffset: Int): Boolean {
        val text = b.originalText
        if (startOffset >= text.length) return false
        val tokens = ChalkLexer.tokenize(text, startOffset, text.length)
        var depth = 0
        var comparisons = 0
        var tokensSeen = 0
        for (t in tokens) {
            if (t.type == ChalkTokenTypes.WHITESPACE || t.type == ChalkTokenTypes.LINE_COMMENT) continue
            if (t.type == ChalkTokenTypes.LPAREN) { depth++; tokensSeen++; continue }
            if (t.type == ChalkTokenTypes.RPAREN) { if (depth > 0) depth--; tokensSeen++; continue }
            if (depth == 0 && t.type == ChalkTokenTypes.LBRACE) break
            if (depth == 0 && t.type == ChalkTokenTypes.KEYWORD) {
                val w = text.substring(t.start, t.end)
                if (w == "AND" || w == "OR" || w == "NOT") return false
            }
            if (depth == 0 && t.type in ChalkTokenTypes.COMPARISON_OPS) comparisons++
            tokensSeen++
        }
        if (tokensSeen == 0) return false
        return comparisons == 1
    }

    private fun parseOperationDecl() {
        val m = b.mark()
        advance() // OPERATION
        expectName("操作名")
        parseParamList()
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.OPERATION_DECL)
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.COMMA) || match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            when {
                atKw("REQUIRES") -> {
                    val r = b.mark()
                    advance()
                    parseGoalBlock()
                    r.done(ChalkElementTypes.REQUIRES_BLOCK)
                }
                atKw("WHERE") -> parseWhereBlock()
                atKw("EFFECTS") -> parseEffectsBlock()
                else -> {
                    b.error("操作块只允许 REQUIRES/WHERE/EFFECTS，实际 ${describeToken()}")
                    advance()
                }
            }
            if (b.currentOffset == before && !eof()) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.OPERATION_DECL)
    }

    private fun parseParamList() {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
            m.done(ChalkElementTypes.PARAM_LIST)
            return
        }
        while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
            val before = b.currentOffset
            val p = b.mark()
            if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
                advance()
            } else {
                b.error("期望参数名，实际 ${describeToken()}")
                if (!at(ChalkTokenTypes.RPAREN) && !at(ChalkTokenTypes.COMMA)) advance()
            }
            if (match(ChalkTokenTypes.COLON)) {
                parseTypeRef()
            } else {
                b.error("期望 ':'，实际 ${describeToken()}")
            }
            p.done(ChalkElementTypes.PARAM)
            if (match(ChalkTokenTypes.COMMA)) continue
            if (at(ChalkTokenTypes.RPAREN)) break
            b.error("期望 ',' 或 ')'，实际 ${describeToken()}")
            if (b.currentOffset == before) advance()
        }
        if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
        m.done(ChalkElementTypes.PARAM_LIST)
    }

    private fun parseWhereBlock() {
        val m = b.mark()
        advance() // WHERE
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.WHERE_BLOCK)
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.COMMA) || match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            val binding = b.mark()
            if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
                advance()
            } else {
                b.error("期望绑定变量，实际 ${describeToken()}")
                if (!at(ChalkTokenTypes.RBRACE)) advance()
            }
            if (match(ChalkTokenTypes.EQ)) {
                val exprBefore = b.currentOffset
                parseExpression(columnMode = false)
                if (b.currentOffset == exprBefore && !eof() && !at(ChalkTokenTypes.RBRACE)) {
                    // parsePrimary 已报错；继续下一个绑定
                }
            } else {
                b.error("期望 '='，实际 ${describeToken()}")
            }
            binding.done(ChalkElementTypes.BINDING)
            if (b.currentOffset == before && !eof()) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.WHERE_BLOCK)
    }

    private fun parseEffectsBlock() {
        val m = b.mark()
        advance() // EFFECTS
        if (!match(ChalkTokenTypes.LBRACE)) {
            b.error("期望 '{'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.EFFECTS_BLOCK)
            return
        }
        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
            if (match(ChalkTokenTypes.COMMA) || match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            when {
                atKw("add") || atKw("del") -> {
                    val e = b.mark()
                    val isAdd = atKw("add")
                    advance()
                    expectName("表名", allowParam = false)
                    parseArgList()
                    e.done(if (isAdd) ChalkElementTypes.EFFECT_ADD else ChalkElementTypes.EFFECT_DEL)
                }
                atKw("set") -> {
                    val e = b.mark()
                    advance()
                    expectName("表名", allowParam = false)
                    parseArgList()
                    if (match(ChalkTokenTypes.DOT)) {
                        parseColumnAssign()
                    } else if (match(ChalkTokenTypes.LBRACE)) {
                        while (!at(ChalkTokenTypes.RBRACE) && !eof()) {
                            if (match(ChalkTokenTypes.COMMA) || match(ChalkTokenTypes.SEMICOLON)) continue
                            val cb = b.currentOffset
                            parseColumnAssign()
                            if (b.currentOffset == cb && !eof()) advance()
                        }
                        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
                    } else {
                        b.error("set 后需要 '.列 = 值' 或 '{ 列 = 值, ... }'，实际 ${describeToken()}")
                    }
                    e.done(ChalkElementTypes.EFFECT_SET)
                }
                else -> {
                    b.error("EFFECTS 只允许 add/del/set，实际 ${describeToken()}")
                    advance()
                }
            }
            if (b.currentOffset == before && !eof()) advance()
        }
        if (!match(ChalkTokenTypes.RBRACE)) b.error("期望 '}'")
        m.done(ChalkElementTypes.EFFECTS_BLOCK)
    }

    private fun parseColumnAssign() {
        val m = b.mark()
        if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
            advance()
        } else {
            b.error("期望列名，实际 ${describeToken()}")
            if (!at(ChalkTokenTypes.RBRACE) && !at(ChalkTokenTypes.RPAREN)) advance()
        }
        if (match(ChalkTokenTypes.EQ)) {
            parseExpression(columnMode = false)
        } else {
            b.error("期望 '='，实际 ${describeToken()}")
        }
        m.done(ChalkElementTypes.COLUMN_ASSIGN)
    }

    private fun parseCommandDecl() {
        val m = b.mark()
        advance() // COMMAND
        expectName("命令动词", allowParam = false)
        parseParamList()
        if (match(ChalkTokenTypes.ARROW)) {
            expectName("操作名", allowParam = false)
            parseArgList()
        } else {
            b.error("期望 '->'，实际 ${describeToken()}")
        }
        m.done(ChalkElementTypes.COMMAND_DECL)
    }

    // ---------------------------------------------------------------- expressions

    private fun parseExpression(columnMode: Boolean) {
        parseOr(columnMode)
    }

    private fun parseOr(columnMode: Boolean) {
        val m = b.mark()
        parseAnd(columnMode)
        var binary = false
        while (atKw("OR")) {
            binary = true
            advance()
            parseAnd(columnMode)
        }
        if (binary) m.done(ChalkElementTypes.BINARY_EXPR) else m.drop()
    }

    private fun parseAnd(columnMode: Boolean) {
        val m = b.mark()
        parseNot(columnMode)
        var binary = false
        while (atKw("AND")) {
            binary = true
            advance()
            parseNot(columnMode)
        }
        if (binary) m.done(ChalkElementTypes.BINARY_EXPR) else m.drop()
    }

    private fun parseNot(columnMode: Boolean) {
        if (atKw("NOT")) {
            val m = b.mark()
            advance()
            parseNot(columnMode)
            m.done(ChalkElementTypes.UNARY_EXPR)
            return
        }
        parseComparison(columnMode)
    }

    private fun parseComparison(columnMode: Boolean) {
        val m = b.mark()
        parseAdditive(columnMode)

        // NOT IN / IN。注意：规则体 goal 之间以换行/逗号分隔，而解析器不感知换行，
        // 因此这里的 `NOT` 可能是「下一个 goal 的开头」（如 `NOT EXISTS P(...)` / `NOT P(...)`）。
        // 只有当 `NOT` 紧跟 `IN` 时才作为本表达式的 `NOT IN` 运算符，否则不消费该 `NOT`，
        // 交回上层 goal 循环按 negAtom 处理，避免把跨 goal 的 NOT 误吞成 NOT IN。
        if (atKw("IN") || atKw("NOT")) {
            var negated = false
            if (atKw("NOT")) {
                val probe = b.mark()
                advance() // 试探性消费 NOT
                val followedByIn = atKw("IN")
                probe.rollbackTo()
                if (!followedByIn) {
                    m.drop()
                    return
                }
                negated = true
                advance() // NOT
            }
            advance() // IN
            if (match(ChalkTokenTypes.LPAREN)) {
                if (atKw("SELECT")) {
                    parseQuery()
                } else {
                    while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
                        val before = b.currentOffset
                        parseExpression(columnMode)
                        if (b.currentOffset == before) {
                            if (!at(ChalkTokenTypes.RPAREN)) advance()
                        }
                        if (!match(ChalkTokenTypes.COMMA)) break
                    }
                }
                if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
            } else {
                b.error("期望 '('，实际 ${describeToken()}")
            }
            m.done(ChalkElementTypes.IN_EXPR)
            return
        }

        if (b.tokenType in ChalkTokenTypes.COMPARISON_OPS) {
            advance()
            parseAdditive(columnMode)
            m.done(ChalkElementTypes.BINARY_EXPR)
            return
        }
        m.drop()
    }

    private fun parseAdditive(columnMode: Boolean) {
        val m = b.mark()
        parseMultiplicative(columnMode)
        var binary = false
        while (b.tokenType in ChalkTokenTypes.ADDITIVE_OPS) {
            binary = true
            advance()
            parseMultiplicative(columnMode)
        }
        if (binary) m.done(ChalkElementTypes.BINARY_EXPR) else m.drop()
    }

    private fun parseMultiplicative(columnMode: Boolean) {
        val m = b.mark()
        parseUnary(columnMode)
        var binary = false
        while (b.tokenType in ChalkTokenTypes.MULTIPLICATIVE_OPS) {
            binary = true
            advance()
            parseUnary(columnMode)
        }
        if (binary) m.done(ChalkElementTypes.BINARY_EXPR) else m.drop()
    }

    private fun parseUnary(columnMode: Boolean) {
        if (at(ChalkTokenTypes.MINUS) || atKw("NOT")) {
            val m = b.mark()
            advance()
            parseUnary(columnMode)
            m.done(ChalkElementTypes.UNARY_EXPR)
            return
        }
        parsePrimary(columnMode)
    }

    private fun parsePrimary(columnMode: Boolean) {
        when {
            at(ChalkTokenTypes.INT_LITERAL) || at(ChalkTokenTypes.FLOAT_LITERAL) ||
                at(ChalkTokenTypes.STRING) || at(ChalkTokenTypes.ENUM_LITERAL) ||
                atKw("true") || atKw("false") -> {
                parseLiteralNode()
            }
            at(ChalkTokenTypes.IDENTIFIER) -> {
                val m = b.mark()
                advance()
                if (at(ChalkTokenTypes.LPAREN)) {
                    parseArgList(columnMode)
                    m.done(ChalkElementTypes.CALL_EXPR)
                } else if (match(ChalkTokenTypes.DOT)) {
                    if (at(ChalkTokenTypes.IDENTIFIER)) {
                        advance()
                    } else {
                        b.error("期望列名，实际 ${describeToken()}")
                    }
                    m.done(ChalkElementTypes.COLUMN_REF)
                } else {
                    m.done(if (columnMode) ChalkElementTypes.COLUMN_REF else ChalkElementTypes.VAR_REF)
                }
                return
            }
            at(ChalkTokenTypes.PARAM) -> {
                val m = b.mark()
                advance()
                if (at(ChalkTokenTypes.LPAREN)) {
                    // 模板体内 $pred(...) 形式的目标/调用
                    parseArgList(columnMode)
                    m.done(ChalkElementTypes.CALL_EXPR)
                } else {
                    m.done(ChalkElementTypes.PARAM_REF)
                }
                return
            }
            at(ChalkTokenTypes.LPAREN) -> {
                val m = b.mark()
                advance()
                if (atKw("SELECT")) {
                    parseQuery()
                    m.done(ChalkElementTypes.SUBQUERY_EXPR)
                } else {
                    parseExpression(columnMode)
                    m.done(ChalkElementTypes.PAREN_EXPR)
                }
                if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
                return
            }
            atKw("VIEWER") -> {
                // 0.4（S-09-02）：VIEWER 谓词内请求者标量（显式分支，避免落入"期望表达式"）
                val m = b.mark()
                advance()
                m.done(ChalkElementTypes.VAR_REF)
                return
            }
            atKw("EXISTS") -> {
                val m = b.mark()
                advance()
                if (at(ChalkTokenTypes.IDENTIFIER)) {
                    // goal 级谓词存在性：`EXISTS Pred(...)`（典型出现在 `NOT EXISTS Pred(...)`）。
                    val call = b.mark()
                    advance() // 谓词名
                    if (at(ChalkTokenTypes.LPAREN)) {
                        parseArgList(columnMode)
                    } else {
                        b.error("EXISTS 后的谓词需要 '('，实际 ${describeToken()}")
                    }
                    call.done(ChalkElementTypes.CALL_EXPR)
                } else if (match(ChalkTokenTypes.LPAREN)) {
                    if (atKw("SELECT")) {
                        parseQuery()
                    } else {
                        b.error("EXISTS 后需要 SELECT 子查询，实际 ${describeToken()}")
                    }
                    if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'")
                } else {
                    b.error("EXISTS 后需要谓词或 '('，实际 ${describeToken()}")
                }
                m.done(ChalkElementTypes.EXISTS_EXPR)
                return
            }
            else -> {
                b.error("期望表达式，实际 ${describeToken()}")
            }
        }
    }

    /** 字面量（含 `-数值`），用于内容包行、APPLY 实参与表达式主项。 */
    private fun parseLiteralNode(): Boolean {
        val m = b.mark()
        val before = b.currentOffset
        if (at(ChalkTokenTypes.MINUS)) {
            advance()
            if (at(ChalkTokenTypes.INT_LITERAL) || at(ChalkTokenTypes.FLOAT_LITERAL)) {
                advance()
            } else {
                b.error("负号只能用于数值字面量，实际 ${describeToken()}")
            }
            m.done(ChalkElementTypes.LITERAL)
            return true
        }
        if (at(ChalkTokenTypes.INT_LITERAL) || at(ChalkTokenTypes.FLOAT_LITERAL) ||
            at(ChalkTokenTypes.STRING) || at(ChalkTokenTypes.ENUM_LITERAL) ||
            atKw("true") || atKw("false")
        ) {
            advance()
            m.done(ChalkElementTypes.LITERAL)
            return true
        }
        m.drop()
        b.error("期望字面量，实际 ${describeToken()}")
        return b.currentOffset != before
    }

    private fun parseArgList(columnMode: Boolean = false) {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
            m.done(ChalkElementTypes.ARG_LIST)
            return
        }
        if (at(ChalkTokenTypes.STAR)) {
            val s = b.mark()
            advance()
            s.done(ChalkElementTypes.STAR_ARG)
            if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'，实际 ${describeToken()}")
            m.done(ChalkElementTypes.ARG_LIST)
            return
        }
        while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
            val before = b.currentOffset
            parseExpression(columnMode)
            if (b.currentOffset == before) {
                if (!at(ChalkTokenTypes.RPAREN)) advance()
            }
            if (!match(ChalkTokenTypes.COMMA)) break
        }
        if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'，实际 ${describeToken()}")
        m.done(ChalkElementTypes.ARG_LIST)
    }

    // ---------------------------------------------------------------- queries

    private fun parseQuery() {
        if (!atKw("SELECT")) {
            b.error("期望 SELECT 查询，实际 ${describeToken()}")
            return
        }
        val m = b.mark()
        parseSelectCore()
        while (atKw("UNION")) {
            advance()
            parseSelectCore()
        }
        if (atKw("ORDER")) parseOrderBy()
        if (atKw("LIMIT")) parseLimit()
        m.done(ChalkElementTypes.QUERY)
    }

    private fun parseSelectCore() {
        val m = b.mark()
        if (!matchKw("SELECT")) {
            b.error("期望 SELECT，实际 ${describeToken()}")
            m.done(ChalkElementTypes.SELECT_CORE)
            return
        }
        matchKw("DISTINCT")
        if (at(ChalkTokenTypes.STAR)) {
            advance()
        } else {
            while (!eof()) {
                val before = b.currentOffset
                parseSelectItem()
                if (!match(ChalkTokenTypes.COMMA)) break
                if (b.currentOffset == before) advance()
            }
        }
        if (matchKw("FROM")) {
            parseTableRef()
        } else {
            b.error("期望 FROM，实际 ${describeToken()}")
        }
        while (atKw("JOIN")) parseJoinClause()
        if (atKw("WHERE")) {
            val w = b.mark()
            advance()
            parseExpression(columnMode = true)
            w.done(ChalkElementTypes.WHERE_CLAUSE)
        }
        if (atKw("GROUP")) {
            val g = b.mark()
            advance()
            if (!matchKw("BY")) b.error("期望 BY，实际 ${describeToken()}")
            while (!eof()) {
                val before = b.currentOffset
                parseExpression(columnMode = true)
                if (b.currentOffset == before) {
                    if (!eof()) advance()
                    break
                }
                if (!match(ChalkTokenTypes.COMMA)) break
            }
            g.done(ChalkElementTypes.GROUP_BY_CLAUSE)
        }
        if (atKw("HAVING")) {
            val h = b.mark()
            advance()
            parseExpression(columnMode = true)
            h.done(ChalkElementTypes.HAVING_CLAUSE)
        }
        m.done(ChalkElementTypes.SELECT_CORE)
    }

    private fun parseSelectItem() {
        val m = b.mark()
        parseExpression(columnMode = true)
        if (matchKw("AS")) {
            if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
                advance()
            } else {
                b.error("期望列别名，实际 ${describeToken()}")
            }
        } else if (at(ChalkTokenTypes.IDENTIFIER)) {
            // 无 AS 的隐式别名（`SELECT a total`）
            advance()
        }
        m.done(ChalkElementTypes.SELECT_ITEM)
    }

    private fun parseTableRef() {
        val m = b.mark()
        if (match(ChalkTokenTypes.LPAREN)) {
            parseQuery()
            if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'，实际 ${describeToken()}")
            matchKw("AS")
            if (at(ChalkTokenTypes.IDENTIFIER) || at(ChalkTokenTypes.PARAM)) {
                advance()
            } else {
                b.error("派生表必须提供别名，实际 ${describeToken()}")
            }
            m.done(ChalkElementTypes.TABLE_REF)
            return
        }
        if (!expectName("表名")) {
            m.done(ChalkElementTypes.TABLE_REF)
            return
        }
        if (matchKw("AS")) {
            expectName("表别名")
        } else if (at(ChalkTokenTypes.IDENTIFIER)) {
            advance() // 隐式别名（`FROM Hero h`）
        }
        m.done(ChalkElementTypes.TABLE_REF)
    }

    private fun parseJoinClause() {
        val m = b.mark()
        advance() // JOIN
        parseTableRef()
        if (matchKw("ON")) {
            parseExpression(columnMode = true)
        } else {
            b.error("期望 ON，实际 ${describeToken()}")
        }
        m.done(ChalkElementTypes.JOIN_CLAUSE)
    }

    private fun parseOrderBy() {
        val m = b.mark()
        advance() // ORDER
        if (!matchKw("BY")) b.error("期望 BY，实际 ${describeToken()}")
        while (!eof()) {
            val before = b.currentOffset
            val item = b.mark()
            parseExpression(columnMode = true)
            if (atKw("ASC") || atKw("DESC")) advance()
            item.done(ChalkElementTypes.ORDER_ITEM)
            if (!match(ChalkTokenTypes.COMMA)) break
            if (b.currentOffset == before) advance()
        }
        m.done(ChalkElementTypes.ORDER_BY_CLAUSE)
    }

    private fun parseLimit() {
        val m = b.mark()
        advance() // LIMIT
        if (at(ChalkTokenTypes.INT_LITERAL) || at(ChalkTokenTypes.PARAM)) {
            advance()
        } else {
            b.error("LIMIT 后需要整数，实际 ${describeToken()}")
        }
        m.done(ChalkElementTypes.LIMIT_CLAUSE)
    }

    // ---------------------------------------------------------------- content pack

    private fun parseContentPack() {
        val m = b.mark()
        expectKw("CONTENT")
        expectKw("PACK")
        if (at(ChalkTokenTypes.STRING)) {
            advance()
        } else {
            b.error("CONTENT PACK 后需要名称字符串，实际 ${describeToken()}")
        }
        if (matchKw("VERSION")) {
            if (at(ChalkTokenTypes.INT_LITERAL)) {
                advance()
            } else {
                b.error("VERSION 后需要整数版本，实际 ${describeToken()}")
            }
        } else {
            b.error("期望 VERSION，实际 ${describeToken()}")
        }
        skipSemis()
        while (!eof()) {
            if (match(ChalkTokenTypes.SEMICOLON)) continue
            val before = b.currentOffset
            if (at(ChalkTokenTypes.IDENTIFIER)) {
                parseContentTable()
            } else {
                b.error("内容包只允许数据行，实际 ${describeToken()}")
                advance()
            }
            if (b.currentOffset == before && !eof()) advance()
        }
        m.done(ChalkElementTypes.CONTENT_PACK)
    }

    private fun parseContentTable() {
        val m = b.mark()
        advance() // 表名
        if (!match(ChalkTokenTypes.COLON)) b.error("期望 ':'，实际 ${describeToken()}")
        if (at(ChalkTokenTypes.LPAREN)) {
            while (!eof()) {
                val before = b.currentOffset
                parseContentRow()
                if (match(ChalkTokenTypes.COMMA)) continue
                if (b.currentOffset == before) advance()
                break
            }
        }
        match(ChalkTokenTypes.SEMICOLON)
        m.done(ChalkElementTypes.CONTENT_TABLE)
    }

    private fun parseContentRow() {
        val m = b.mark()
        if (!match(ChalkTokenTypes.LPAREN)) {
            b.error("期望 '('，实际 ${describeToken()}")
            m.done(ChalkElementTypes.CONTENT_ROW)
            return
        }
        while (!at(ChalkTokenTypes.RPAREN) && !eof()) {
            val before = b.currentOffset
            parseLiteralNode()
            if (b.currentOffset == before) {
                if (!at(ChalkTokenTypes.RPAREN)) advance()
            }
            if (!match(ChalkTokenTypes.COMMA)) break
        }
        if (!match(ChalkTokenTypes.RPAREN)) b.error("期望 ')'，实际 ${describeToken()}")
        m.done(ChalkElementTypes.CONTENT_ROW)
    }
}
