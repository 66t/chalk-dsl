package dev.chalk.rider.lexer

import com.intellij.psi.tree.IElementType
import com.intellij.psi.tree.TokenSet
import dev.chalk.rider.ChalkLanguage

class ChalkTokenType(debugName: String) : IElementType(debugName, ChalkLanguage) {
    override fun toString(): String = debugName
}

/**
 * CHALK 词法记号集合。关键字按单个 KEYWORD 类型处理（大小写敏感，文本由解析器判断），
 * 标点与运算符按字符区分，便于格式化间距规则精确匹配。
 */
object ChalkTokenTypes {
    @JvmField val WHITESPACE = ChalkTokenType("WHITESPACE")
    @JvmField val LINE_COMMENT = ChalkTokenType("LINE_COMMENT")
    @JvmField val STRING = ChalkTokenType("STRING")
    @JvmField val INT_LITERAL = ChalkTokenType("INT_LITERAL")
    @JvmField val FLOAT_LITERAL = ChalkTokenType("FLOAT_LITERAL")
    @JvmField val IDENTIFIER = ChalkTokenType("IDENTIFIER")
    @JvmField val KEYWORD = ChalkTokenType("KEYWORD")
    @JvmField val ENUM_LITERAL = ChalkTokenType("ENUM_LITERAL")
    @JvmField val PARAM = ChalkTokenType("PARAM")

    @JvmField val LBRACE = ChalkTokenType("LBRACE")
    @JvmField val RBRACE = ChalkTokenType("RBRACE")
    @JvmField val LPAREN = ChalkTokenType("LPAREN")
    @JvmField val RPAREN = ChalkTokenType("RPAREN")
    @JvmField val LBRACKET = ChalkTokenType("LBRACKET")
    @JvmField val RBRACKET = ChalkTokenType("RBRACKET")
    @JvmField val COMMA = ChalkTokenType("COMMA")
    @JvmField val DOT = ChalkTokenType("DOT")
    @JvmField val COLON = ChalkTokenType("COLON")
    @JvmField val SEMICOLON = ChalkTokenType("SEMICOLON")

    @JvmField val EQ = ChalkTokenType("EQ")
    @JvmField val NEQ = ChalkTokenType("NEQ")
    @JvmField val LT = ChalkTokenType("LT")
    @JvmField val LE = ChalkTokenType("LE")
    @JvmField val GT = ChalkTokenType("GT")
    @JvmField val GE = ChalkTokenType("GE")
    @JvmField val PLUS = ChalkTokenType("PLUS")
    @JvmField val MINUS = ChalkTokenType("MINUS")
    @JvmField val STAR = ChalkTokenType("STAR")
    @JvmField val SLASH = ChalkTokenType("SLASH")
    @JvmField val PERCENT = ChalkTokenType("PERCENT")
    @JvmField val ARROW = ChalkTokenType("ARROW")

    @JvmField val BAD_CHARACTER = ChalkTokenType("BAD_CHARACTER")

    /** 与 `src/core/lexer.js` 的 KEYWORDS 完全一致（大小写敏感）。 */
    @JvmField
    val KEYWORDS: Set<String> = setOf(
        "TABLE", "SAVE", "TYPE", "ENUM", "KEY", "PRIMARY", "RULE", "CONSTRAINT",
        "OPERATION", "COMMAND", "REQUIRES", "WHERE", "EFFECTS",
        "SELECT", "DISTINCT", "FROM", "JOIN", "ON", "ORDER", "BY", "ASC", "DESC",
        "LIMIT", "AS", "NOT", "EXISTS", "IN", "AND", "OR",
        "GROUP", "HAVING", "UNION", "VIEW",
        "CONTENT", "PACK", "VERSION",
        "MODULE", "IMPORT", "EXPORT", "TEMPLATE", "APPLY", "BEGIN", "END",
        "add", "del", "set", "true", "false",
        // 0.2（S-06）：条件糖关键字。0.1 无 IF/ELSE 保留字，0.1 基线也无同名标识符。
        "IF", "ELSE",
        // 0.4（S-09，R5-2）：可见性谓词关键字 VIEWER（IF/ELSE 沿用；VISIBLE/WHEN 是上下文词不是关键字）。
        // 插件按各版本并集做语法高亮，保持对 0.1–0.4 文件的容错解析。
        "VIEWER"
    )

    /** 内置聚合函数、随机函数与 0.2 标量边界函数（不是关键字）。 */
    @JvmField
    val BUILTIN_FUNCTIONS: Set<String> = setOf(
        "COUNT", "SUM", "MIN", "MAX", "PRODUCT", "RANDOM", "ROLL",
        // 0.2（S-07）：标量边界函数；CLAMP 不是聚合函数，不进 AGGREGATE_FUNCTIONS。
        "CLAMP"
    )

    /** 内置类型。 */
    @JvmField
    val BUILTIN_TYPES: Set<String> = setOf("Int", "Float", "Bool", "String")

    /** 表达式内可用的聚合函数（查询聚合位置）；CLAMP 不在此列。 */
    @JvmField
    val AGGREGATE_FUNCTIONS: Set<String> = setOf("COUNT", "SUM", "MIN", "MAX", "PRODUCT")

    /** 0.2 标量边界函数（S-07）：2 参 MAX/MIN、3 参 CLAMP。 */
    @JvmField
    val SCALAR_BOUNDARY_FUNCTIONS: Set<String> = setOf("MAX", "MIN", "CLAMP")

    /** 顶层声明起始关键字（错误恢复同步点）。 */
    @JvmField
    val DECL_START_KEYWORDS: Set<String> = setOf(
        "MODULE", "IMPORT", "EXPORT", "TEMPLATE", "APPLY", "TYPE", "ENUM",
        "TABLE", "SAVE", "RULE", "VIEW", "CONSTRAINT", "OPERATION", "COMMAND"
    )

    @JvmField val WHITESPACES: TokenSet = TokenSet.create(WHITESPACE)
    @JvmField val COMMENTS: TokenSet = TokenSet.create(LINE_COMMENT)
    @JvmField val STRINGS: TokenSet = TokenSet.create(STRING)

    @JvmField val COMPARISON_OPS: Set<IElementType> = setOf(EQ, NEQ, LT, LE, GT, GE)
    @JvmField val ADDITIVE_OPS: Set<IElementType> = setOf(PLUS, MINUS)
    @JvmField val MULTIPLICATIVE_OPS: Set<IElementType> = setOf(STAR, SLASH, PERCENT)
}
