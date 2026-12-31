package dev.chalk.rider.completion

import com.intellij.codeInsight.completion.CompletionContributor
import com.intellij.codeInsight.completion.CompletionParameters
import com.intellij.codeInsight.completion.CompletionProvider
import com.intellij.codeInsight.completion.CompletionResultSet
import com.intellij.codeInsight.completion.CompletionType
import com.intellij.codeInsight.lookup.LookupElementBuilder
import com.intellij.patterns.PlatformPatterns
import com.intellij.psi.PsiElement
import com.intellij.psi.tree.IElementType
import com.intellij.psi.util.elementType
import com.intellij.util.ProcessingContext
import dev.chalk.rider.ChalkIcons
import dev.chalk.rider.lexer.ChalkLexer
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl
import dev.chalk.rider.psi.ChalkSymbols
import dev.chalk.rider.resolve.ChalkResolve
import dev.chalk.rider.resolve.ChalkResolve.descendantLeaves
import dev.chalk.rider.resolve.ChalkResolve.directChildOfType

/**
 * CHALK 代码补全：按光标所在的语法上下文给出关键字、声明名、列名、变量、枚举值与函数名。
 *
 * 上下文判定以词法前缀（光标前文本）为主、PSI 父链为辅：
 * - 顶层/模板/表体/枚举体：声明关键字、列类型、PRIMARY KEY、KEY(...) 列名；
 * - 查询（VIEW/子查询）：FROM/JOIN 关系名，SELECT/WHERE/ON/GROUP BY/ORDER BY 的列与聚合函数，
 *   `限定符.` 之后给出该表列名；
 * - 规则/约束/操作/命令：关系名、局部变量与形参、REQUIRES/WHERE/EFFECTS、
 *   add/del/set 的表与键列、COMMAND -> 操作名；
 * - 枚举字面量（@ 前缀）与模板/操作参数（$ 前缀）；
 * - 内容包（.chalkc）：表名与行值（枚举字面量、true/false）。
 */
class ChalkCompletionContributor : CompletionContributor() {
    init {
        extend(
            CompletionType.BASIC,
            PlatformPatterns.psiElement(),
            object : CompletionProvider<CompletionParameters>() {
                override fun addCompletions(
                    parameters: CompletionParameters,
                    context: ProcessingContext,
                    result: CompletionResultSet
                ) {
                    ChalkCompletion.complete(parameters, result)
                }
            }
        )
    }
}

internal object ChalkCompletion {
    private val WORD_TYPES: Set<IElementType> = setOf(
        ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.KEYWORD,
        ChalkTokenTypes.ENUM_LITERAL, ChalkTokenTypes.PARAM
    )
    private val DECL_SCOPE_KINDS = setOf("TABLE", "ENUM", "RULE", "CONSTRAINT", "OPERATION")

    private val TOP_LEVEL_KEYWORDS = listOf(
        "MODULE", "IMPORT", "EXPORT", "TEMPLATE", "APPLY", "TYPE", "ENUM",
        "TABLE", "SAVE", "RULE", "VIEW", "CONSTRAINT", "OPERATION", "COMMAND",
        // 0.4（S-12）：上下文关键字 MACRO（仅作补全建议，不进入词法关键字表）
        "MACRO"
    )
    private val TEMPLATE_BODY_KEYWORDS = listOf(
        "TABLE", "SAVE", "VIEW", "RULE", "CONSTRAINT", "ENUM", "TYPE",
        "OPERATION", "COMMAND", "APPLY",
        // 0.4（S-13）：模板体编译期 IF / FOR（FOR 为上下文关键字）
        "IF", "FOR"
    )
    private val CLAUSE_KEYWORDS = setOf("SELECT", "FROM", "JOIN", "ON", "WHERE", "GROUP", "HAVING", "ORDER", "LIMIT", "UNION")
    private val QUERY_KEYWORDS_AFTER_TABLE = listOf("JOIN", "ON", "WHERE", "GROUP", "ORDER", "LIMIT", "UNION", "AS")
    private val EXPR_KEYWORDS = listOf("AND", "OR", "NOT", "EXISTS", "IN")

    private data class Scope(val kind: String, val name: String?)
    private enum class Mode { WORD, ENUM, PARAM }

    // ------------------------------------------------------------ entry

    fun complete(parameters: CompletionParameters, result: CompletionResultSet) {
        val position = parameters.position
        val file = parameters.originalFile as? ChalkFile ?: return
        val text = file.text
        val offset = parameters.offset.coerceIn(0, text.length)
        val before = text.substring(0, offset)

        val rawTokens = ChalkLexer.tokenize(before, 0, before.length)
        val lastRaw = rawTokens.lastOrNull()
        if (lastRaw != null && lastRaw.type == ChalkTokenTypes.LINE_COMMENT && lastRaw.end == offset) return

        val tokens = rawTokens.filter { it.type != ChalkTokenTypes.WHITESPACE && it.type != ChalkTokenTypes.LINE_COMMENT }
        val last = tokens.lastOrNull()
        val lastEndsAtCaret = last != null && last.end == offset

        var typedToken: ChalkLexer.Token? = null
        var mode = Mode.WORD
        var prefix = ""
        if (lastEndsAtCaret && last != null) {
            if (last.type in WORD_TYPES) {
                typedToken = last
                val raw = text.substring(last.start, last.end)
                when (last.type) {
                    ChalkTokenTypes.ENUM_LITERAL -> { mode = Mode.ENUM; prefix = raw.removePrefix("@") }
                    ChalkTokenTypes.PARAM -> { mode = Mode.PARAM; prefix = raw.removePrefix("$") }
                    else -> prefix = raw
                }
            } else if (last.type == ChalkTokenTypes.BAD_CHARACTER) {
                val ch = text.substring(last.start, last.end)
                if (ch == "@") { mode = Mode.ENUM; typedToken = last }
                else if (ch == "$") { mode = Mode.PARAM; typedToken = last }
            }
        }

        val ctxToks: List<ChalkLexer.Token> = if (typedToken != null) tokens.dropLast(1) else tokens
        val prev = ctxToks.lastOrNull()
        val prev2 = ctxToks.getOrNull(ctxToks.size - 2)
        val res = result.withPrefixMatcher(prefix)

        // `@` 枚举值
        if (mode == Mode.ENUM) {
            for (v in enumValues(file)) {
                val n = v.name ?: continue
                res.addElement(LookupElementBuilder.create(n).withPresentableText("@$n").withTypeText("枚举值").withIcon(ChalkIcons.ENUM))
            }
            return
        }
        // `$` 模板参数 / 操作参数
        if (mode == Mode.PARAM) {
            completeParamRef(file, position, res)
            return
        }

        // 限定列 `alias.<caret>` 或 `set T(...).<caret>`
        if (prev != null && prev.type == ChalkTokenTypes.DOT) {
            if (prev2 != null && (prev2.type == ChalkTokenTypes.IDENTIFIER || prev2.type == ChalkTokenTypes.PARAM)) {
                completeQualifiedColumn(file, position, before, prev2.tokenText(before), res)
            } else {
                effectTable(file, ctxToks, before)?.let { addColumns(it, res, "列") }
            }
            return
        }

        // 内容包（.chalkc）
        val firstTok = tokens.firstOrNull()
        val isContent = file.isContentPack() ||
            (firstTok != null && firstTok.type == ChalkTokenTypes.KEYWORD && firstTok.tokenText(before) == "CONTENT")
        if (isContent) {
            completeContentPack(file, before, ctxToks, prev, res)
            return
        }

        val stack = scanScopes(ctxToks, before)
        val scope = stack.last()
        val stmtToks = ctxToks.subList(statementStart(ctxToks, before), ctxToks.size)
        val firstKw = stmtToks.firstOrNull()?.let { if (it.type == ChalkTokenTypes.KEYWORD) it.tokenText(before) else null }

        // 查询语句（VIEW ... SELECT 或子查询）
        val selectIdx = stmtToks.indexOfLast { it.type == ChalkTokenTypes.KEYWORD && it.tokenText(before) == "SELECT" }
        if (selectIdx >= 0 && scope.kind != "ENUM" && scope.kind != "TABLE") {
            completeQuery(file, position, before, stmtToks, selectIdx, prev, res)
            return
        }

        when (scope.kind) {
            "TABLE" -> completeTableScope(file, scope, before, tokens, typedToken, prev, res)
            "ENUM" -> {}
            "OPERATION" -> addKeywords(res, listOf("REQUIRES", "WHERE", "EFFECTS"), "块")
            "EFFECTS" -> completeEffects(file, position, before, ctxToks, prev, res)
            "WHERE" -> {
                addLocalNames(position, res, "变量")
                addFunctions(res, listOf("RANDOM"))
                addFunctions(res, ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            "REQUIRES" -> {
                addDeclarations(res, relationDecls(file), "关系")
                addLocalNames(position, res, "变量")
                addFunctions(res, ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            // RULE 体顶层允许 0.2 条件糖 IF/ELSE IF/ELSE；分支体内同样是规则目标上下文（可嵌套）。
            "RULE" -> completeGoalScope(file, position, before, ctxToks, prev, res, allowIf = true)
            "IF_BLOCK" -> completeGoalScope(file, position, before, ctxToks, prev, res, allowIf = true)
            "CONSTRAINT" -> completeGoalScope(file, position, before, ctxToks, prev, res, allowIf = false)
            "BLOCK" -> completeBlockScope(file, position, before, ctxToks, prev, res)
            "TEMPLATE" -> {
                if (stmtToks.isEmpty()) {
                    addKeywords(res, TEMPLATE_BODY_KEYWORDS, "声明")
                } else if (firstKw == "APPLY") {
                    if (prev != null && prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) == "APPLY") {
                        addTemplates(file, res)
                    }
                } else if (firstKw == "VIEW") {
                    completeViewHeader(before, prev, res)
                } else if (firstKw == "OPERATION" && prev?.type == ChalkTokenTypes.COLON) {
                    addTypes(file, res)
                }
            }
            else -> completeTopLevel(file, position, before, stmtToks, prev, res)
        }
    }

    // ------------------------------------------------------------ token helpers

    private fun ChalkLexer.Token.tokenText(before: String): String = before.substring(start, end)

    private fun scanScopes(ctxToks: List<ChalkLexer.Token>, before: String): List<Scope> {
        val stack = ArrayList<Scope>()
        stack.add(Scope("FILE", null))
        var pending: String? = null
        var pendingName: String? = null
        for (t in ctxToks) {
            val w = if (t.type == ChalkTokenTypes.KEYWORD || t.type == ChalkTokenTypes.IDENTIFIER || t.type == ChalkTokenTypes.PARAM) {
                t.tokenText(before)
            } else ""
            when (t.type) {
                ChalkTokenTypes.KEYWORD -> when (w) {
                    "TABLE", "ENUM", "RULE", "CONSTRAINT", "OPERATION" -> { pending = w; pendingName = null }
                    "REQUIRES", "EFFECTS" -> { pending = w; pendingName = null }
                    // 0.2 条件糖：`IF cond {` / `ELSE IF cond {` / `ELSE {` 的块内仍是规则目标上下文；
                    // 0.4（S-13）模板体内的 IF/ELSE 分支仍是模板语句上下文
                    "IF", "ELSE" -> {
                        pending = if (stack.last().kind == "TEMPLATE") "TEMPLATE" else "IF_BLOCK"
                        pendingName = null
                    }
                    "WHERE" -> if (stack.last().kind == "OPERATION") { pending = "WHERE"; pendingName = null }
                    "BEGIN" -> {
                        pending = null; pendingName = null
                        stack.add(Scope("TEMPLATE", null))
                    }
                    "END" -> {
                        pending = null; pendingName = null
                        if (stack.size > 1 && stack.last().kind == "TEMPLATE") stack.removeAt(stack.size - 1)
                    }
                }
                ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.PARAM -> {
                    if (pending != null && pendingName == null && pending in DECL_SCOPE_KINDS) pendingName = w
                }
                ChalkTokenTypes.LBRACE -> {
                    stack.add(Scope(pending ?: "BLOCK", pendingName))
                    pending = null; pendingName = null
                }
                ChalkTokenTypes.RBRACE -> {
                    if (stack.size > 1) stack.removeAt(stack.size - 1)
                    pending = null; pendingName = null
                }
                ChalkTokenTypes.SEMICOLON -> { pending = null; pendingName = null }
                else -> {}
            }
        }
        return stack
    }

    /** 当前语句（自上一个分号、花括号或顶层声明关键字起）在 ctxToks 中的起点。 */
    private fun statementStart(toks: List<ChalkLexer.Token>, before: String): Int {
        var start = 0
        for (i in toks.indices) {
            val t = toks[i]
            when (t.type) {
                ChalkTokenTypes.LBRACE, ChalkTokenTypes.RBRACE, ChalkTokenTypes.SEMICOLON -> start = i + 1
                ChalkTokenTypes.KEYWORD -> {
                    val w = t.tokenText(before)
                    // 0.4（S-13）：模板体 `BEGIN` 之后是新语句起点；`IF`/`ELSE` 的块在模板体内仍是模板语句上下文
                    if (w == "BEGIN") start = i + 1
                    else if (w in ChalkTokenTypes.DECL_START_KEYWORDS) start = i
                }
            }
        }
        return start.coerceAtMost(toks.size)
    }

    // ------------------------------------------------------------ declaration lookups

    private fun lookupFiles(file: ChalkFile): List<ChalkFile> =
        if (file.isContentPack()) ChalkResolve.contentModelFiles(file) + file else listOf(file)

    private fun enumValues(file: ChalkFile): List<ChalkNamedElementImpl> =
        lookupFiles(file).flatMap { f ->
            ChalkResolve.namedDeclarations(f).filter { it.elementType == ChalkElementTypes.ENUM_VALUE }
        }

    private fun relationDecls(file: ChalkFile): List<ChalkNamedElementImpl> =
        lookupFiles(file).flatMap { f ->
            ChalkResolve.namedDeclarations(f).filter { it.elementType in ChalkResolve.RELATION_TYPES }
        }

    private fun tableDecls(file: ChalkFile): List<ChalkNamedElementImpl> =
        lookupFiles(file).flatMap { f ->
            ChalkResolve.namedDeclarations(f).filter { it.elementType == ChalkElementTypes.TABLE_DECL }
        }

    private fun saveTables(file: ChalkFile): List<ChalkNamedElementImpl> =
        tableDecls(file).filter { t ->
            var c = t.node.firstChildNode
            var save = false
            while (c != null) {
                if (c.elementType == ChalkTokenTypes.KEYWORD && c.text == "SAVE") { save = true; break }
                if (c.elementType == ChalkTokenTypes.IDENTIFIER) break
                c = c.treeNext
            }
            save
        }

    private fun typeDecls(file: ChalkFile): List<ChalkNamedElementImpl> =
        lookupFiles(file).flatMap { f ->
            ChalkResolve.namedDeclarations(f).filter {
                it.elementType == ChalkElementTypes.TYPE_DECL || it.elementType == ChalkElementTypes.ENUM_DECL
            }
        }

    // ------------------------------------------------------------ add helpers

    private fun addKeyword(res: CompletionResultSet, keyword: String) {
        res.addElement(LookupElementBuilder.create(keyword).withTypeText("关键字"))
    }

    private fun addKeywords(res: CompletionResultSet, keywords: Collection<String>, label: String = "关键字") {
        for (k in keywords) res.addElement(LookupElementBuilder.create(k).withTypeText(label))
    }

    private fun addNames(res: CompletionResultSet, names: Collection<String>, label: String) {
        for (n in names) {
            if (n.isBlank() || n == "IntellijIdeaRulezzz") continue
            res.addElement(LookupElementBuilder.create(n).withTypeText(label))
        }
    }

    private fun addDeclarations(res: CompletionResultSet, decls: List<ChalkNamedElementImpl>, label: String) {
        for (d in decls) {
            val n = d.name ?: continue
            res.addElement(
                LookupElementBuilder.create(n).withTypeText(label).withIcon(ChalkSymbols.iconFor(d.elementType))
            )
        }
    }

    private fun addColumns(table: PsiElement, res: CompletionResultSet, label: String) {
        for (col in ChalkResolve.tableColumns(table)) {
            val n = col.name ?: continue
            res.addElement(LookupElementBuilder.create(n).withTypeText(label).withIcon(ChalkIcons.COLUMN))
        }
    }

    private fun addTypes(file: ChalkFile, res: CompletionResultSet) {
        for (t in ChalkTokenTypes.BUILTIN_TYPES) {
            res.addElement(LookupElementBuilder.create(t).withTypeText("内置类型"))
        }
        for (d in typeDecls(file)) {
            val n = d.name ?: continue
            res.addElement(
                LookupElementBuilder.create(n)
                    .withTypeText(if (d.elementType == ChalkElementTypes.ENUM_DECL) "枚举" else "类型")
                    .withIcon(ChalkSymbols.iconFor(d.elementType))
            )
        }
    }

    private fun addTemplates(file: ChalkFile, res: CompletionResultSet) {
        for (f in ChalkResolve.templateFiles(file)) {
            for (d in ChalkResolve.namedDeclarations(f)) {
                if (d.elementType != ChalkElementTypes.TEMPLATE_DECL) continue
                val n = d.name ?: continue
                res.addElement(LookupElementBuilder.create(n).withTypeText("模板").withIcon(ChalkIcons.TEMPLATE))
            }
        }
    }

    private fun addOperations(file: ChalkFile, res: CompletionResultSet) {
        for (d in ChalkResolve.namedDeclarations(file)) {
            if (d.elementType != ChalkElementTypes.OPERATION_DECL) continue
            val n = d.name ?: continue
            res.addElement(LookupElementBuilder.create(n).withTypeText("操作").withIcon(ChalkIcons.ACTION))
        }
    }

    private fun addFunctions(res: CompletionResultSet, names: Collection<String>) {
        for (n in names) res.addElement(LookupElementBuilder.create(n).withTypeText("内置函数"))
    }

    private fun addLocalNames(position: PsiElement, res: CompletionResultSet, label: String = "变量") {
        val scope = ChalkResolve.varScope(position) ?: return
        addNames(res, ChalkResolve.localDefinitionNames(scope).sorted(), label)
    }

    // ------------------------------------------------------------ content pack

    private fun completeContentPack(
        file: ChalkFile,
        before: String,
        ctxToks: List<ChalkLexer.Token>,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        if (ctxToks.isEmpty()) {
            addKeyword(res, "CONTENT")
            return
        }
        val stmtToks = ctxToks.subList(statementStart(ctxToks, before), ctxToks.size)
        val hasColon = stmtToks.any { it.type == ChalkTokenTypes.COLON }
        val inRow = hasColon && (prev == null || prev.type == ChalkTokenTypes.LPAREN || prev.type == ChalkTokenTypes.COMMA)
        if (inRow) {
            for (v in enumValues(file)) {
                val n = v.name ?: continue
                res.addElement(
                    LookupElementBuilder.create("@$n").withPresentableText("@$n").withTypeText("枚举值").withIcon(ChalkIcons.ENUM)
                )
            }
            addKeywords(res, listOf("true", "false"), "字面量")
            return
        }
        if (prev == null) { addKeyword(res, "CONTENT"); return }
        if (prev.type == ChalkTokenTypes.SEMICOLON) {
            addDeclarations(res, tableDecls(file), "表")
            return
        }
        val w = prev.takeIf { it.type == ChalkTokenTypes.KEYWORD }?.tokenText(before)
        when (w) {
            "CONTENT" -> addKeyword(res, "PACK")
            "PACK" -> {}
            "VERSION" -> {}
        }
    }

    // ------------------------------------------------------------ table body

    private fun completeTableScope(
        file: ChalkFile,
        scope: Scope,
        before: String,
        tokens: List<ChalkLexer.Token>,
        typedToken: ChalkLexer.Token?,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        val lineStart = before.lastIndexOf('\n') + 1
        val lineToks = tokens.filter { it.start >= lineStart && it !== typedToken }
        val table = scope.name?.takeIf { !it.startsWith("$") }?.let { ChalkResolve.findTable(file, it) }

        if (prev != null && (prev.type == ChalkTokenTypes.LPAREN || prev.type == ChalkTokenTypes.COMMA)) {
            if (insideKeyParen(lineToks, prev, before)) {
                table?.let { addColumns(it, res, "键列") }
                return
            }
        }

        if (typedToken != null && typedToken.type == ChalkTokenTypes.KEYWORD) {
            when (typedToken.tokenText(before)) {
                "PRIMARY" -> { addKeyword(res, "KEY"); return }
                "KEY" -> return
            }
        }

        if (lineToks.isEmpty()) {
            addKeyword(res, "KEY")
            return
        }
        val first = lineToks.first()
        if (first.type == ChalkTokenTypes.KEYWORD && first.tokenText(before) == "KEY") {
            if (lineToks.any { it.type == ChalkTokenTypes.RPAREN }) addKeyword(res, "KEY")
            return
        }
        if (prev != null && prev.type == ChalkTokenTypes.KEYWORD) {
            when (prev.tokenText(before)) {
                "PRIMARY" -> { addKeyword(res, "KEY"); return }
                "KEY", "TABLE", "SAVE" -> return
            }
        }
        if (first.type != ChalkTokenTypes.IDENTIFIER) return
        when (lineToks.size) {
            1 -> addTypes(file, res)
            2 -> if (lineToks[1].type == ChalkTokenTypes.IDENTIFIER || lineToks[1].type == ChalkTokenTypes.KEYWORD) {
                addKeyword(res, "PRIMARY")
            }
            3 -> if (lineToks[2].type == ChalkTokenTypes.KEYWORD && lineToks[2].tokenText(before) == "PRIMARY") {
                addKeyword(res, "KEY")
            }
        }
        if (lineToks.size >= 2 && prev != null && prev.type == ChalkTokenTypes.RPAREN) addKeyword(res, "KEY")
    }

    private fun insideKeyParen(lineToks: List<ChalkLexer.Token>, prev: ChalkLexer.Token, before: String): Boolean {
        val idx = lineToks.indexOfLast { it.start == prev.start }
        if (idx < 0) return false
        var depth = 0
        for (i in idx downTo 0) {
            val t = lineToks[i]
            when (t.type) {
                ChalkTokenTypes.RPAREN -> depth++
                ChalkTokenTypes.LPAREN -> {
                    if (depth == 0) {
                        val beforeParen = lineToks.getOrNull(i - 1) ?: return false
                        return beforeParen.type == ChalkTokenTypes.KEYWORD && beforeParen.tokenText(before) == "KEY"
                    }
                    depth--
                }
                else -> {}
            }
        }
        return false
    }

    // ------------------------------------------------------------ goals / rules / operations

    private fun completeGoalScope(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        ctxToks: List<ChalkLexer.Token>,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet,
        allowIf: Boolean
    ) {
        // 关系原子实参位置（`Hero(` / `Hero(a, `）：只建议变量
        if (prev != null && prev.type == ChalkTokenTypes.COMMA && insideCallParen(ctxToks, before)) {
            addLocalNames(position, res, "变量")
            return
        }
        if (prev != null && prev.type == ChalkTokenTypes.LPAREN) {
            addLocalNames(position, res, "变量")
            addKeywords(res, listOf("true", "false"), "字面量")
            return
        }
        addDeclarations(res, relationDecls(file), "关系")
        addLocalNames(position, res, "变量")
        addFunctions(res, ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
        addKeywords(res, listOf("true", "false"), "字面量")
        if (allowIf) addKeywords(res, listOf("IF", "ELSE"), "关键字")
    }

    private fun insideCallParen(ctxToks: List<ChalkLexer.Token>, before: String): Boolean {
        var depth = 0
        for (i in ctxToks.indices.reversed()) {
            when (ctxToks[i].type) {
                ChalkTokenTypes.RPAREN -> depth++
                ChalkTokenTypes.LPAREN -> {
                    if (depth == 0) {
                        val beforeParen = ctxToks.getOrNull(i - 1) ?: return false
                        return beforeParen.type == ChalkTokenTypes.IDENTIFIER && beforeParen.tokenText(before) !in ChalkTokenTypes.BUILTIN_FUNCTIONS
                    }
                    depth--
                }
            }
        }
        return false
    }

    private fun completeBlockScope(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        ctxToks: List<ChalkLexer.Token>,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        val table = effectTable(file, ctxToks, before)
        if (table != null) {
            // set T(key) { col = expr }
            if (prev == null || prev.type == ChalkTokenTypes.LBRACE || prev.type == ChalkTokenTypes.COMMA) {
                addColumns(table, res, "列")
            } else {
                addLocalNames(position, res, "变量")
                addFunctions(res, ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            return
        }
        addLocalNames(position, res, "变量")
        addFunctions(res, ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
        addKeywords(res, listOf("true", "false"), "字面量")
    }

    /** 最近一个 add/del/set 效果所指向的表。 */
    private fun effectTable(file: ChalkFile, ctxToks: List<ChalkLexer.Token>, before: String): ChalkNamedElementImpl? {
        var effIdx = -1
        for (i in ctxToks.indices) {
            val t = ctxToks[i]
            if (t.type == ChalkTokenTypes.KEYWORD) {
                val w = t.tokenText(before)
                if (w == "add" || w == "del" || w == "set") effIdx = i
            }
        }
        if (effIdx < 0) return null
        for (i in effIdx + 1 until ctxToks.size) {
            val t = ctxToks[i]
            if (t.type == ChalkTokenTypes.IDENTIFIER) return ChalkResolve.findTable(file, t.tokenText(before))
            if (t.type == ChalkTokenTypes.KEYWORD) return null
        }
        return null
    }

    private fun completeEffects(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        ctxToks: List<ChalkLexer.Token>,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        var effIdx = -1
        for (i in ctxToks.indices) {
            val t = ctxToks[i]
            if (t.type == ChalkTokenTypes.KEYWORD) {
                val w = t.tokenText(before)
                if (w == "add" || w == "del" || w == "set") effIdx = i
            }
        }
        if (effIdx < 0 || prev == null || prev.type == ChalkTokenTypes.LBRACE) {
            addKeywords(res, listOf("add", "del", "set"), "效果")
            return
        }
        val effKw = ctxToks[effIdx].tokenText(before)
        val rest = ctxToks.subList(effIdx + 1, ctxToks.size)

        // 刚输入效果关键字：建议可写表（SAVE 表）
        if (rest.isEmpty()) {
            addDeclarations(res, saveTables(file), "表")
            return
        }
        val table = effectTable(file, ctxToks, before)
        val openParens = rest.count { it.type == ChalkTokenTypes.LPAREN }
        val closeParens = rest.count { it.type == ChalkTokenTypes.RPAREN }
        val insideParen = openParens > closeParens
        if (insideParen) {
            if (prev.type == ChalkTokenTypes.LPAREN || prev.type == ChalkTokenTypes.COMMA) {
                if (effKw == "add") {
                    addLocalNames(position, res, "变量")
                    addKeywords(res, listOf("true", "false"), "字面量")
                } else {
                    table?.let { addColumns(it, res, "键列") }
                }
            }
            return
        }
        // 完整效果之后（RPAREN / set 块结束 RBRACE）可开始下一效果
        if (prev.type == ChalkTokenTypes.RPAREN || prev.type == ChalkTokenTypes.RBRACE) {
            if (effKw == "set" && prev.type == ChalkTokenTypes.RPAREN) {
                return
            }
            addKeywords(res, listOf("add", "del", "set"), "效果")
            return
        }
        // 表达式位置（如 set T(k).col = <expr>）
        addLocalNames(position, res, "变量")
        addKeywords(res, listOf("true", "false"), "字面量")
    }

    // ------------------------------------------------------------ top level

    private fun completeTopLevel(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        stmtToks: List<ChalkLexer.Token>,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        if (stmtToks.isEmpty()) {
            addKeywords(res, TOP_LEVEL_KEYWORDS, "声明")
            return
        }
        val first = stmtToks.first()
        val firstKw = if (first.type == ChalkTokenTypes.KEYWORD) first.tokenText(before) else null
        when (firstKw) {
            "OPERATION" -> if (prev?.type == ChalkTokenTypes.COLON) addTypes(file, res)
            "COMMAND" -> completeCommand(file, before, stmtToks, prev, res)
            "EXPORT" -> addTypes(file, res)
            "APPLY" -> if (prev != null && prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) == "APPLY") {
                addTemplates(file, res)
            }
            "VIEW" -> completeViewHeader(before, prev, res)
            else -> {}
        }
    }

    private fun completeViewHeader(before: String, prev: ChalkLexer.Token?, res: CompletionResultSet) {
        if (prev == null) return
        if (prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) == "AS") {
            addKeyword(res, "SELECT")
        } else if (prev.type == ChalkTokenTypes.IDENTIFIER || prev.type == ChalkTokenTypes.PARAM) {
            addKeyword(res, "AS")
        }
    }

    private fun completeCommand(
        file: ChalkFile,
        before: String,
        stmtToks: List<ChalkLexer.Token>,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        if (prev == null) return
        if (prev.type == ChalkTokenTypes.ARROW) {
            addOperations(file, res)
            return
        }
        if (prev.type == ChalkTokenTypes.COLON) {
            addTypes(file, res)
            return
        }
        val hasArrow = stmtToks.any { it.type == ChalkTokenTypes.ARROW }
        if (hasArrow) {
            // 目标操作的实参列表：建议本命令的形参名
            val names = LinkedHashSet<String>()
            for (i in stmtToks.indices) {
                val t = stmtToks[i]
                if (t.type == ChalkTokenTypes.IDENTIFIER &&
                    stmtToks.getOrNull(i + 1)?.type == ChalkTokenTypes.COLON
                ) {
                    names.add(t.tokenText(before))
                }
            }
            addNames(res, names, "参数")
        }
    }

    // ------------------------------------------------------------ queries

    private fun completeQuery(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        stmtToks: List<ChalkLexer.Token>,
        selectIdx: Int,
        prev: ChalkLexer.Token?,
        res: CompletionResultSet
    ) {
        val qtoks = stmtToks.subList(selectIdx, stmtToks.size)
        var finalDepth = 0
        for (t in qtoks) {
            when (t.type) {
                ChalkTokenTypes.LPAREN -> finalDepth++
                ChalkTokenTypes.RPAREN -> if (finalDepth > 0) finalDepth--
            }
        }
        val atDepth = ArrayList<String>()
        var depth = 0
        for (t in qtoks) {
            when (t.type) {
                ChalkTokenTypes.LPAREN -> { depth++; continue }
                ChalkTokenTypes.RPAREN -> { if (depth > 0) depth--; continue }
            }
            if (t.type == ChalkTokenTypes.KEYWORD && depth == finalDepth) atDepth.add(t.tokenText(before))
        }
        val last = atDepth.lastOrNull()
        val prevKw = atDepth.getOrNull(atDepth.size - 2)

        val refs = queryRefs(file, position, before, stmtToks)
        val columns = LinkedHashSet<String>()
        for (tn in refs.values) {
            val td = ChalkResolve.findTable(file, tn) ?: continue
            for (c in ChalkResolve.tableColumns(td)) c.name?.let { columns.add(it) }
        }

        // 位于 `(` 内部且本层还没有子句（如 FROM ( / IN ( / 函数调用）
        if (last == null) {
            val prevIsOpen = prev != null && prev.type == ChalkTokenTypes.LPAREN
            val prev2Kw = stmtToks.getOrNull(stmtToks.size - 2)?.let {
                if (it.type == ChalkTokenTypes.KEYWORD) it.tokenText(before) else null
            }
            if (prevIsOpen && (prev2Kw == null || prev2Kw in setOf("FROM", "JOIN", "IN", "EXISTS", "UNION", "WHERE", "ON", "AND", "OR", "NOT", "AS"))) {
                addKeyword(res, "SELECT")
            } else {
                addNames(res, columns, "列")
                addFunctions(res, ChalkTokenTypes.AGGREGATE_FUNCTIONS)
                addFunctions(res, listOf("CLAMP"))
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            return
        }

        if (last !in CLAUSE_KEYWORDS && last !in setOf("BY", "DISTINCT", "AS", "ASC", "DESC")) {
            // 未知子句，保守给出列与关键字
            addNames(res, columns, "列")
            return
        }

        when (last) {
            "SELECT", "DISTINCT" -> {
                addFunctions(res, ChalkTokenTypes.AGGREGATE_FUNCTIONS)
                addFunctions(res, listOf("CLAMP"))
                addNames(res, columns, "列")
                if (prev == null || (prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) in setOf("SELECT", "DISTINCT"))
                    || prev.type == ChalkTokenTypes.COMMA
                ) {
                    res.addElement(LookupElementBuilder.create("*").withTypeText("全部列"))
                }
                if (prev != null && prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) == "SELECT") {
                    addKeyword(res, "DISTINCT")
                }
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            "FROM", "JOIN" -> {
                val afterKeyword = prev == null ||
                    (prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) in setOf("FROM", "JOIN")) ||
                    prev.type == ChalkTokenTypes.COMMA
                when {
                    afterKeyword -> addDeclarations(res, relationDecls(file), "关系")
                    prev != null && prev.type == ChalkTokenTypes.LPAREN -> addKeyword(res, "SELECT")
                    prev != null && prev.type == ChalkTokenTypes.KEYWORD && prev.tokenText(before) == "AS" -> {}
                    else -> addKeywords(res, QUERY_KEYWORDS_AFTER_TABLE, "关键字")
                }
            }
            "ON", "WHERE" -> {
                addNames(res, columns, "列")
                addFunctions(res, ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
                addKeywords(res, EXPR_KEYWORDS, "关键字")
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            "HAVING" -> {
                addNames(res, columns, "列")
                addFunctions(res, ChalkTokenTypes.AGGREGATE_FUNCTIONS)
                addFunctions(res, listOf("CLAMP"))
                addKeywords(res, EXPR_KEYWORDS, "关键字")
                addKeywords(res, listOf("true", "false"), "字面量")
            }
            "GROUP", "ORDER" -> addKeyword(res, "BY")
            "BY" -> when (prevKw) {
                "ORDER" -> {
                    addNames(res, columns, "列")
                    addFunctions(res, ChalkTokenTypes.AGGREGATE_FUNCTIONS)
                    addFunctions(res, listOf("CLAMP"))
                    addKeywords(res, listOf("ASC", "DESC"), "关键字")
                }
                "GROUP" -> {
                    addNames(res, columns, "列")
                }
                else -> addNames(res, columns, "列")
            }
            "ASC", "DESC" -> addNames(res, columns, "列")
            "UNION" -> addKeyword(res, "SELECT")
            "LIMIT" -> {}
            "AS" -> {}
        }
    }

    /** 当前查询涉及的表名（值为实际表名；用于取列）。优先 PSI，失败时退回 FROM/JOIN 记号扫描。 */
    private fun queryRefs(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        stmtToks: List<ChalkLexer.Token>
    ): Map<String, String> {
        val result = LinkedHashMap<String, String>()
        val query = ChalkResolve.enclosingQuery(position)
        if (query != null) {
            for (info in ChalkResolve.queryTableRefs(query)) {
                val name = info.tableNameLeaf?.text ?: continue
                result[info.aliasLeaf?.text ?: name] = name
            }
        }
        if (result.isEmpty()) {
            result.putAll(scanRelationRefs(stmtToks, before))
        }
        return result
    }

    private fun scanRelationRefs(toks: List<ChalkLexer.Token>, before: String): Map<String, String> {
        val result = LinkedHashMap<String, String>()
        var i = 0
        while (i < toks.size) {
            val t = toks[i]
            val w = if (t.type == ChalkTokenTypes.KEYWORD) t.tokenText(before) else null
            if (w == "FROM" || w == "JOIN") {
                var j = i + 1
                val tbl = toks.getOrNull(j)
                if (tbl != null && (tbl.type == ChalkTokenTypes.IDENTIFIER || tbl.type == ChalkTokenTypes.PARAM)) {
                    val tableName = tbl.tokenText(before)
                    j++
                    val k = toks.getOrNull(j)
                    if (k != null && k.type == ChalkTokenTypes.KEYWORD && k.tokenText(before) == "AS") {
                        val a = toks.getOrNull(j + 1)
                        if (a != null && (a.type == ChalkTokenTypes.IDENTIFIER || a.type == ChalkTokenTypes.PARAM)) {
                            result[a.tokenText(before)] = tableName
                            j++
                        }
                    } else if (k != null && k.type == ChalkTokenTypes.IDENTIFIER) {
                        // 隐式别名：表名后的下一个标识符（且再后面不是 ON/WHERE 等关键字）
                        val after = toks.getOrNull(j + 1)
                        if (after == null || after.type != ChalkTokenTypes.KEYWORD ||
                            after.tokenText(before) in setOf("JOIN", "ON", "WHERE", "GROUP", "ORDER", "LIMIT", "UNION", "AS")
                        ) {
                            // 只当它不是子句起点的条件成立时视为别名
                        }
                        result[k.tokenText(before)] = tableName
                        j++
                    }
                    result[tableName] = tableName
                }
                i = j
                continue
            }
            i++
        }
        return result
    }

    private fun completeQualifiedColumn(
        file: ChalkFile,
        position: PsiElement,
        before: String,
        qualifier: String,
        res: CompletionResultSet
    ) {
        var table: ChalkNamedElementImpl? = null
        val (_, t) = ChalkResolve.resolveQualifier(position, qualifier, file)
        table = t
        if (table == null) {
            val off = position.textOffset.coerceIn(0, file.text.length)
            val prefixText = file.text.substring(0, off)
            val toks = ChalkLexer.tokenize(prefixText).filter {
                it.type != ChalkTokenTypes.WHITESPACE && it.type != ChalkTokenTypes.LINE_COMMENT
            }
            val stmt = toks.subList(statementStart(toks, prefixText), toks.size)
            val tn = scanRelationRefs(stmt, prefixText)[qualifier] ?: qualifier
            table = ChalkResolve.findTable(file, tn)
        }
        table?.let { addColumns(it, res, "列") }
    }

    private fun completeParamRef(file: ChalkFile, position: PsiElement, res: CompletionResultSet) {
        val template = ChalkResolve.enclosingTemplate(position)
        if (template != null) {
            val list = template.directChildOfType(ChalkElementTypes.TEMPLATE_PARAM_LIST) ?: return
            val seen = LinkedHashSet<String>()
            for (p in list.descendantLeaves(ChalkTokenTypes.PARAM)) {
                val n = p.text.removePrefix("$")
                if (seen.add(n)) {
                    res.addElement(LookupElementBuilder.create(n).withPresentableText("$$n").withTypeText("模板参数"))
                }
            }
            return
        }
        val scope = ChalkResolve.varScope(position) ?: return
        if (scope.elementType == ChalkElementTypes.OPERATION_DECL || scope.elementType == ChalkElementTypes.COMMAND_DECL) {
            for (p in ChalkResolve.paramsOf(scope)) {
                val n = p.name ?: continue
                res.addElement(LookupElementBuilder.create(n).withPresentableText("$$n").withTypeText("参数"))
            }
        }
    }
}
