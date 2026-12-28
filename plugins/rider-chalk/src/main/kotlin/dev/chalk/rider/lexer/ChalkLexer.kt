package dev.chalk.rider.lexer

import com.intellij.lexer.Lexer
import com.intellij.lexer.LexerPosition
import com.intellij.psi.tree.IElementType

/**
 * CHALK 手写词法器。
 *
 * 语义与 `src/core/lexer.js` 对齐：
 * - 注释：`#`、`//`、`--` 到行尾；
 * - 字符串：双引号、转义 `\"` `\\` `\n` `\t`、不跨行；
 * - 数字：安全整数与带小数点的浮点（也接受 `.5` 形式）；
 * - `@Enum` 枚举字面量、`$param` 模板参数；
 * - 标识符/关键字大小写敏感。
 *
 * 与 JS 词法器不同的是：编辑器侧不抛异常，非法字符与未闭合字符串都产生记号，
 * 由解析器/注解器在 PSI 上报告，保证任意输入都可继续高亮与补全。
 */
class ChalkLexer : Lexer() {
    data class Token(val type: IElementType, val start: Int, val end: Int)

    private var buffer: CharSequence = ""
    private var bufferEnd: Int = 0
    private var tokens: MutableList<Token> = ArrayList()
    private var index: Int = 0

    override fun start(buffer: CharSequence, startOffset: Int, endOffset: Int, initialState: Int) {
        this.buffer = buffer
        this.bufferEnd = endOffset
        this.tokens = tokenize(buffer, startOffset, endOffset)
        this.index = 0
    }

    override fun getState(): Int = index

    private fun restoreIndex(state: Int) {
        index = state.coerceIn(0, tokens.size)
    }

    override fun restore(position: LexerPosition) {
        restoreIndex(position.state)
    }

    override fun getTokenType(): IElementType? = tokens.getOrNull(index)?.type

    override fun getTokenStart(): Int = tokens.getOrNull(index)?.start ?: bufferEnd

    override fun getTokenEnd(): Int = tokens.getOrNull(index)?.end ?: bufferEnd

    override fun advance() {
        if (index < tokens.size) index++
    }

    override fun getCurrentPosition(): LexerPosition = object : LexerPosition {
        override fun getOffset(): Int = getTokenStart()
        override fun getState(): Int = index
    }

    override fun getBufferSequence(): CharSequence = buffer

    override fun getBufferEnd(): Int = bufferEnd

    companion object {
        private fun isIdentStart(c: Char): Boolean = c in 'A'..'Z' || c in 'a'..'z' || c == '_'
        private fun isIdentPart(c: Char): Boolean = isIdentStart(c) || c in '0'..'9'
        private fun isDigit(c: Char): Boolean = c in '0'..'9'
        private fun isSpace(c: Char): Boolean = c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\u000C'

        /** 把 [from, to) 区间切成完整覆盖的记号序列（含空白与注释）。 */
        fun tokenize(text: CharSequence, from: Int = 0, to: Int = text.length): MutableList<Token> {
            val out = ArrayList<Token>()
            var i = from
            val toExclusive = to.coerceAtMost(text.length)

            fun add(type: IElementType, start: Int, end: Int) {
                out.add(Token(type, start, end))
            }

            while (i < toExclusive) {
                val c = text[i]

                // 空白
                if (isSpace(c)) {
                    var j = i + 1
                    while (j < toExclusive && isSpace(text[j])) j++
                    add(ChalkTokenTypes.WHITESPACE, i, j)
                    i = j
                    continue
                }

                // 行注释：#、//、--
                if (c == '#' || (c == '/' && i + 1 < toExclusive && text[i + 1] == '/') ||
                    (c == '-' && i + 1 < toExclusive && text[i + 1] == '-')
                ) {
                    var j = i
                    while (j < toExclusive && text[j] != '\n' && text[j] != '\r') j++
                    add(ChalkTokenTypes.LINE_COMMENT, i, j)
                    i = j
                    continue
                }

                // 字符串：不跨行；未闭合也生成 STRING，由解析器报错
                if (c == '"') {
                    var j = i + 1
                    var closed = false
                    while (j < toExclusive) {
                        val cur = text[j]
                        if (cur == '\n' || cur == '\r') break
                        if (cur == '"') {
                            closed = true
                            j++
                            break
                        }
                        if (cur == '\\') {
                            if (j + 1 < toExclusive && text[j + 1] != '\n' && text[j + 1] != '\r') {
                                j += 2
                            } else {
                                j++
                            }
                        } else {
                            j++
                        }
                    }
                    add(ChalkTokenTypes.STRING, i, j)
                    i = j
                    continue
                }

                // 数字：整数、浮点；也接受 .5
                if (isDigit(c) || (c == '.' && i + 1 < toExclusive && isDigit(text[i + 1]))) {
                    var j = i
                    var isFloat = false
                    while (j < toExclusive && isDigit(text[j])) j++
                    if (j < toExclusive && text[j] == '.' && j + 1 < toExclusive && isDigit(text[j + 1])) {
                        isFloat = true
                        j++
                        while (j < toExclusive && isDigit(text[j])) j++
                    }
                    add(if (isFloat) ChalkTokenTypes.FLOAT_LITERAL else ChalkTokenTypes.INT_LITERAL, i, j)
                    i = j
                    continue
                }

                // 标识符 / 关键字
                if (isIdentStart(c)) {
                    var j = i + 1
                    while (j < toExclusive && isIdentPart(text[j])) j++
                    val word = text.subSequence(i, j).toString()
                    add(if (word in ChalkTokenTypes.KEYWORDS) ChalkTokenTypes.KEYWORD else ChalkTokenTypes.IDENTIFIER, i, j)
                    i = j
                    continue
                }

                // @枚举字面量
                if (c == '@') {
                    if (i + 1 < toExclusive && isIdentStart(text[i + 1])) {
                        var j = i + 2
                        while (j < toExclusive && isIdentPart(text[j])) j++
                        add(ChalkTokenTypes.ENUM_LITERAL, i, j)
                        i = j
                    } else {
                        add(ChalkTokenTypes.BAD_CHARACTER, i, i + 1)
                        i++
                    }
                    continue
                }

                // $模板参数
                if (c == '$') {
                    if (i + 1 < toExclusive && isIdentStart(text[i + 1])) {
                        var j = i + 2
                        while (j < toExclusive && isIdentPart(text[j])) j++
                        add(ChalkTokenTypes.PARAM, i, j)
                        i = j
                    } else {
                        add(ChalkTokenTypes.BAD_CHARACTER, i, i + 1)
                        i++
                    }
                    continue
                }

                // 双字符运算符
                if (i + 1 < toExclusive) {
                    val two = "" + c + text[i + 1]
                    val twoType = when (two) {
                        "->" -> ChalkTokenTypes.ARROW
                        "<>" -> ChalkTokenTypes.NEQ
                        "<=" -> ChalkTokenTypes.LE
                        ">=" -> ChalkTokenTypes.GE
                        else -> null
                    }
                    if (twoType != null) {
                        add(twoType, i, i + 2)
                        i += 2
                        continue
                    }
                }

                // 单字符标点/运算符
                val oneType = when (c) {
                    '{' -> ChalkTokenTypes.LBRACE
                    '}' -> ChalkTokenTypes.RBRACE
                    '(' -> ChalkTokenTypes.LPAREN
                    ')' -> ChalkTokenTypes.RPAREN
                    '[' -> ChalkTokenTypes.LBRACKET
                    ']' -> ChalkTokenTypes.RBRACKET
                    ',' -> ChalkTokenTypes.COMMA
                    '.' -> ChalkTokenTypes.DOT
                    ':' -> ChalkTokenTypes.COLON
                    ';' -> ChalkTokenTypes.SEMICOLON
                    '=' -> ChalkTokenTypes.EQ
                    '<' -> ChalkTokenTypes.LT
                    '>' -> ChalkTokenTypes.GT
                    '+' -> ChalkTokenTypes.PLUS
                    '-' -> ChalkTokenTypes.MINUS
                    '*' -> ChalkTokenTypes.STAR
                    '/' -> ChalkTokenTypes.SLASH
                    '%' -> ChalkTokenTypes.PERCENT
                    else -> null
                }
                if (oneType != null) {
                    add(oneType, i, i + 1)
                    i++
                    continue
                }

                add(ChalkTokenTypes.BAD_CHARACTER, i, i + 1)
                i++
            }
            return out
        }
    }
}
