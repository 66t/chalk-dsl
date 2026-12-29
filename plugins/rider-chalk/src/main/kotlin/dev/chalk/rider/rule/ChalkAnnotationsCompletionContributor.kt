package dev.chalk.rider.rule

import com.intellij.codeInsight.completion.CompletionContributor
import com.intellij.codeInsight.completion.CompletionParameters
import com.intellij.codeInsight.completion.CompletionProvider
import com.intellij.codeInsight.completion.CompletionResultSet
import com.intellij.codeInsight.completion.CompletionType
import com.intellij.codeInsight.lookup.LookupElementBuilder
import com.intellij.json.psi.JsonFile
import com.intellij.patterns.PlatformPatterns
import com.intellij.util.ProcessingContext

/**
 * `annotations.json`（0.2 规则数据模型 L1 sidecar）上下文补全。
 *
 * 只在 `annotations.json` 上生效；其他 JSON 仍由内置 `JsonCompletionContributor` 提供通用补全。
 * 上下文由光标前文本的轻量扫描得出（不强依赖 JSON PSI 对未闭合字符串的容错），
 * 给出：顶层键（`note`/`rules`）、`rules` 下的规则键（同目录 `.chalk` 声明）、
 * 规则对象字段、`subject.target` 字段、以及 kind/policy/tie_break/refresh/lifecycle/stacking/layer
 * 与 `higher_than` 规则引用的候选值。
 */
class ChalkAnnotationsCompletionContributor : CompletionContributor() {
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
                    val file = parameters.originalFile as? JsonFile ?: return
                    if (!AnnotationsSupport.isAnnotationsFile(file)) return
                    val text = file.text
                    val offset = parameters.offset.coerceIn(0, text.length)
                    val ctx = AnnotationsCompletion.contextAt(text, offset) ?: return
                    val suggestions = AnnotationsCompletion.suggest(ctx, file)
                    if (suggestions.isEmpty()) return
                    val res = result.withPrefixMatcher(ctx.prefix)
                    for (s in suggestions) res.addElement(LookupElementBuilder.create(s))
                }
            }
        )
    }
}

/** 文本前缀扫描得到的光标上下文（`annotations.json` 专用）。 */
internal object AnnotationsCompletion {
    enum class Kind { KEY, VALUE }

    data class Context(
        val kind: Kind,
        /** 外层到内层容器的所属属性名链，如 `["rules", "main.Foo", "composition"]`。 */
        val path: List<String>,
        /** VALUE 上下文：当前值的属性名；KEY 上下文为 null。 */
        val valueKey: String?,
        /** 光标是否位于数组元素（如 `higher_than: [...]`）的字符串内。 */
        val inArray: Boolean,
        /** 光标前已输入的字符串内容（不含引号）。 */
        val prefix: String
    )

    private class Frame(val kind: Char, val ownerKey: String?) {
        var pendingKey: String? = null
    }

    private val TOP_KEYS = listOf("note", "rules")
    private val RULE_FIELDS = listOf("subject", "meaning", "composition", "applicability", "version")
    private val MEANING_KEYS = listOf("kind", "layer", "spec")
    private val COMPOSITION_KEYS = listOf(
        "policy", "tier", "tie_break", "rank", "stacking", "refresh", "lifecycle", "ttl", "higher_than"
    )

    /**
     * 从文件文本与前缀扫描光标上下文；仅当光标位于未闭合字符串内、且该字符串处于
     * 对象键位置 / 对象值位置 / 数组元素位置时返回上下文，否则返回 null（不干扰默认补全）。
     */
    fun contextAt(text: String, offset: Int): Context? {
        val before = text.substring(0, offset)
        val frames = ArrayList<Frame>()
        var pendingString: String? = null
        var lastSig: Char? = null
        var i = 0
        while (i < before.length) {
            val c = before[i]
            when {
                c.isWhitespace() -> i++
                c == '"' -> {
                    val sb = StringBuilder()
                    i++
                    var closed = false
                    while (i < before.length) {
                        val ch = before[i]
                        if (ch == '\\' && i + 1 < before.length) {
                            sb.append(before[i + 1])
                            i += 2
                            continue
                        }
                        if (ch == '"') {
                            closed = true
                            i++
                            break
                        }
                        sb.append(ch)
                        i++
                    }
                    if (!closed) return contextFromFrames(frames, lastSig, sb.toString())
                    pendingString = sb.toString()
                    lastSig = 's'
                }
                c == ':' -> {
                    val top = frames.lastOrNull()
                    if (top != null && top.kind == '{') top.pendingKey = pendingString
                    pendingString = null
                    lastSig = ':'
                    i++
                }
                c == '{' || c == '[' -> {
                    frames.add(Frame(c, consumeOwnerKey(frames)))
                    lastSig = c
                    i++
                }
                c == '}' || c == ']' -> {
                    if (frames.isNotEmpty()) frames.removeAt(frames.size - 1)
                    pendingString = null
                    lastSig = c
                    i++
                }
                c == ',' -> {
                    frames.lastOrNull()?.pendingKey = null
                    pendingString = null
                    lastSig = ','
                    i++
                }
                c == '/' && i + 1 < before.length && before[i + 1] == '/' -> {
                    while (i < before.length && before[i] != '\n') i++
                }
                c == '/' && i + 1 < before.length && before[i + 1] == '*' -> {
                    i += 2
                    while (i + 1 < before.length && !(before[i] == '*' && before[i + 1] == '/')) i++
                    i = if (i + 1 < before.length) i + 2 else before.length
                }
                else -> {
                    // 数字 / true / false / null 等字面量
                    while (i < before.length && !before[i].isWhitespace() && before[i] !in ",:{}[]\"") i++
                    pendingString = null
                    lastSig = 'v'
                }
            }
        }
        return null
    }

    private fun consumeOwnerKey(frames: MutableList<Frame>): String? {
        val top = frames.lastOrNull() ?: return null
        return when (top.kind) {
            '{' -> {
                val key = top.pendingKey
                top.pendingKey = null
                key
            }
            '[' -> top.ownerKey
            else -> null
        }
    }

    private fun contextFromFrames(frames: List<Frame>, lastSig: Char?, prefix: String): Context? {
        val top = frames.lastOrNull() ?: return null
        val path = frames.mapNotNull { it.ownerKey }
        return when {
            top.kind == '{' && (lastSig == '{' || lastSig == ',') ->
                Context(Kind.KEY, path, null, false, prefix)
            top.kind == '{' && lastSig == ':' -> {
                val key = top.pendingKey ?: return null
                Context(Kind.VALUE, path, key, false, prefix)
            }
            top.kind == '[' -> Context(Kind.VALUE, path, null, true, prefix)
            else -> null
        }
    }

    fun suggest(ctx: Context, file: JsonFile): List<String> =
        if (ctx.kind == Kind.KEY) keysFor(ctx.path, file) else valuesFor(ctx, file)

    private fun keysFor(path: List<String>, file: JsonFile): List<String> {
        if (path.isEmpty()) return TOP_KEYS
        if (path[0] != "rules") return emptyList()
        return when (path.size) {
            1 -> ruleSuggestions(file)
            2 -> RULE_FIELDS
            3 -> when (path[2]) {
                "subject" -> listOf("target")
                "meaning" -> MEANING_KEYS
                "composition" -> COMPOSITION_KEYS
                "applicability" -> listOf("when")
                else -> emptyList()
            }
            4 -> if (path[2] == "subject" && path[3] == "target") listOf("kind", "key") else emptyList()
            else -> emptyList()
        }
    }

    private fun valuesFor(ctx: Context, file: JsonFile): List<String> {
        val key = ctx.valueKey
        if (ctx.inArray || key == null) {
            return if (ctx.path.lastOrNull() == "higher_than") ruleRefSuggestions(file) else emptyList()
        }
        return when (key) {
            "kind" -> when (ctx.path.lastOrNull()) {
                "target" -> RuleModel.SUBJECT_KINDS
                "meaning" -> RuleModel.KINDS
                else -> (RuleModel.KINDS + RuleModel.SUBJECT_KINDS).distinct()
            }
            "layer" -> listOf("declarative", "operational")
            "policy" -> RuleModel.POLICIES
            "tie_break" -> RuleModel.TIE_BREAKS
            "refresh" -> RuleModel.REFRESHES
            "lifecycle" -> RuleModel.LIFECYCLES
            "stacking" -> RuleModel.STACKING_SUGGESTIONS
            "higher_than" -> ruleRefSuggestions(file)
            else -> emptyList()
        }
    }

    /** `rules` 键候选：`<page>.<name>` 在前，裸声明名在后（`rulebase.js` 两种键都接受）。 */
    private fun ruleSuggestions(file: JsonFile): List<String> {
        val decls = AnnotationsSupport.ruleDecls(AnnotationsSupport.chalkFilesNear(file))
        val qualified = decls.map { "${it.page}.${it.name}" }
        val bare = decls.map { it.name }
        return (qualified + bare).distinct()
    }

    /** `higher_than` 引用候选：裸名（相对当前 page）在前，限定名在后。 */
    private fun ruleRefSuggestions(file: JsonFile): List<String> {
        val decls = AnnotationsSupport.ruleDecls(AnnotationsSupport.chalkFilesNear(file))
        val bare = decls.map { it.name }
        val qualified = decls.map { "${it.page}.${it.name}" }
        return (bare + qualified).distinct()
    }
}
