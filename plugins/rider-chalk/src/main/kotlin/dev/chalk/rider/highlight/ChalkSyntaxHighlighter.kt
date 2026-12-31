package dev.chalk.rider.highlight

import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.editor.colors.TextAttributesKey.createTextAttributesKey
import com.intellij.openapi.fileTypes.SyntaxHighlighter
import com.intellij.openapi.fileTypes.SyntaxHighlighterBase
import com.intellij.openapi.fileTypes.SyntaxHighlighterFactory
import com.intellij.openapi.options.colors.AttributesDescriptor
import com.intellij.openapi.options.colors.ColorDescriptor
import com.intellij.openapi.options.colors.ColorSettingsPage
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.tree.IElementType
import dev.chalk.rider.ChalkIcons
import dev.chalk.rider.lexer.ChalkLexer
import dev.chalk.rider.lexer.ChalkTokenTypes
import javax.swing.Icon

/** CHALK 语法高亮属性键（默认继承平台语言默认色，可在 Colors & Fonts > CHALK 中覆盖）。 */
object ChalkHighlighting {
    @JvmField val KEYWORD: TextAttributesKey =
        createTextAttributesKey("CHALK_KEYWORD", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.KEYWORD)
    @JvmField val IDENTIFIER: TextAttributesKey =
        createTextAttributesKey("CHALK_IDENTIFIER", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.IDENTIFIER)
    @JvmField val FUNCTION: TextAttributesKey =
        createTextAttributesKey("CHALK_FUNCTION", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.FUNCTION_CALL)
    @JvmField val STRING: TextAttributesKey =
        createTextAttributesKey("CHALK_STRING", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.STRING)
    @JvmField val NUMBER: TextAttributesKey =
        createTextAttributesKey("CHALK_NUMBER", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.NUMBER)
    @JvmField val COMMENT: TextAttributesKey =
        createTextAttributesKey("CHALK_COMMENT", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.LINE_COMMENT)
    @JvmField val OPERATOR: TextAttributesKey =
        createTextAttributesKey("CHALK_OPERATOR", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.OPERATION_SIGN)
    @JvmField val BRACES: TextAttributesKey =
        createTextAttributesKey("CHALK_BRACES", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.BRACES)
    @JvmField val PAREN: TextAttributesKey =
        createTextAttributesKey("CHALK_PAREN", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.PARENTHESES)
    @JvmField val DOT: TextAttributesKey =
        createTextAttributesKey("CHALK_DOT", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.DOT)
    @JvmField val COMMA: TextAttributesKey =
        createTextAttributesKey("CHALK_COMMA", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.COMMA)
    @JvmField val SEMICOLON: TextAttributesKey =
        createTextAttributesKey("CHALK_SEMICOLON", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.SEMICOLON)
    @JvmField val ENUM_LITERAL: TextAttributesKey =
        createTextAttributesKey("CHALK_ENUM_LITERAL", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.CONSTANT)
    @JvmField val PARAM: TextAttributesKey =
        createTextAttributesKey("CHALK_PARAM", com.intellij.openapi.editor.DefaultLanguageHighlighterColors.PARAMETER)
    @JvmField val BAD_CHARACTER: TextAttributesKey =
        createTextAttributesKey("CHALK_BAD_CHARACTER", com.intellij.openapi.editor.HighlighterColors.BAD_CHARACTER)
}

class ChalkSyntaxHighlighter : SyntaxHighlighterBase() {
    override fun getHighlightingLexer(): com.intellij.lexer.Lexer = ChalkLexer()

    override fun getTokenHighlights(tokenType: IElementType?): Array<TextAttributesKey> = when (tokenType) {
        ChalkTokenTypes.KEYWORD -> arrayOf(ChalkHighlighting.KEYWORD)
        ChalkTokenTypes.IDENTIFIER -> arrayOf(ChalkHighlighting.IDENTIFIER)
        ChalkTokenTypes.STRING -> arrayOf(ChalkHighlighting.STRING)
        ChalkTokenTypes.INT_LITERAL, ChalkTokenTypes.FLOAT_LITERAL -> arrayOf(ChalkHighlighting.NUMBER)
        ChalkTokenTypes.LINE_COMMENT -> arrayOf(ChalkHighlighting.COMMENT)
        ChalkTokenTypes.LBRACE, ChalkTokenTypes.RBRACE -> arrayOf(ChalkHighlighting.BRACES)
        ChalkTokenTypes.LPAREN, ChalkTokenTypes.RPAREN, ChalkTokenTypes.LBRACKET, ChalkTokenTypes.RBRACKET ->
            arrayOf(ChalkHighlighting.PAREN)
        ChalkTokenTypes.DOT -> arrayOf(ChalkHighlighting.DOT)
        ChalkTokenTypes.COMMA -> arrayOf(ChalkHighlighting.COMMA)
        ChalkTokenTypes.SEMICOLON -> arrayOf(ChalkHighlighting.SEMICOLON)
        ChalkTokenTypes.ENUM_LITERAL -> arrayOf(ChalkHighlighting.ENUM_LITERAL)
        ChalkTokenTypes.PARAM -> arrayOf(ChalkHighlighting.PARAM)
        ChalkTokenTypes.ARROW, ChalkTokenTypes.EQ, ChalkTokenTypes.NEQ, ChalkTokenTypes.LT, ChalkTokenTypes.LE,
        ChalkTokenTypes.GT, ChalkTokenTypes.GE, ChalkTokenTypes.PLUS, ChalkTokenTypes.MINUS,
        ChalkTokenTypes.STAR, ChalkTokenTypes.SLASH, ChalkTokenTypes.PERCENT -> arrayOf(ChalkHighlighting.OPERATOR)
        ChalkTokenTypes.BAD_CHARACTER -> arrayOf(ChalkHighlighting.BAD_CHARACTER)
        else -> emptyArray()
    }
}

class ChalkSyntaxHighlighterFactory : SyntaxHighlighterFactory() {
    override fun getSyntaxHighlighter(project: Project?, virtualFile: VirtualFile?): SyntaxHighlighter = ChalkSyntaxHighlighter()
}

class ChalkColorSettingsPage : ColorSettingsPage {
    override fun getAttributeDescriptors(): Array<AttributesDescriptor> = DESCRIPTORS
    override fun getColorDescriptors(): Array<ColorDescriptor> = ColorDescriptor.EMPTY_ARRAY
    override fun getDisplayName(): String = "CHALK"
    override fun getIcon(): Icon = ChalkIcons.FILE
    override fun getHighlighter(): SyntaxHighlighter = ChalkSyntaxHighlighter()

    override fun getDemoText(): String = DEMO_TEXT

    override fun getAdditionalHighlightingTagToDescriptorMap(): Map<String, TextAttributesKey>? = null

    companion object {
        private val DESCRIPTORS: Array<AttributesDescriptor> = arrayOf(
            AttributesDescriptor("关键字", ChalkHighlighting.KEYWORD),
            AttributesDescriptor("标识符", ChalkHighlighting.IDENTIFIER),
            AttributesDescriptor("内置函数", ChalkHighlighting.FUNCTION),
            AttributesDescriptor("字符串", ChalkHighlighting.STRING),
            AttributesDescriptor("数值", ChalkHighlighting.NUMBER),
            AttributesDescriptor("注释", ChalkHighlighting.COMMENT),
            AttributesDescriptor("运算符", ChalkHighlighting.OPERATOR),
            AttributesDescriptor("花括号", ChalkHighlighting.BRACES),
            AttributesDescriptor("圆括号/方括号", ChalkHighlighting.PAREN),
            AttributesDescriptor("点号", ChalkHighlighting.DOT),
            AttributesDescriptor("逗号", ChalkHighlighting.COMMA),
            AttributesDescriptor("分号", ChalkHighlighting.SEMICOLON),
            AttributesDescriptor("枚举字面量", ChalkHighlighting.ENUM_LITERAL),
            AttributesDescriptor("模板参数", ChalkHighlighting.PARAM),
            AttributesDescriptor("非法字符", ChalkHighlighting.BAD_CHARACTER)
        )

        private val DEMO_TEXT: String = """
            # CHALK 0.2 · 系统模型示例（IF/ELSE 条件糖 + MAX/MIN/CLAMP 边界函数）
            MODULE demo

            ENUM Kind { sword, potion }

            TABLE Item {
                id    Int PRIMARY KEY
                name  String
                kind  Kind
                price Int
            }

            SAVE TABLE Hero {
                id   Int PRIMARY KEY
                gold Int
                hp   Int
            }

            RULE Affordable(hero, item) {
                Hero(hero, gold, _),
                Item(item, _, @potion, price),
                gold >= price
            }

            RULE AfterHit(hero, hp) {
                Hero(hero, gold, cur_hp)
                IF cur_hp > 10 {
                    hp = MAX(0, cur_hp - 10)
                } ELSE {
                    hp = CLAMP(cur_hp, 0, 10)
                }
            }

            OPERATION Buy(hero: Int, item: Int) {
                REQUIRES {
                    Affordable(hero, item)
                    Item(item, _, _, price)
                }
                WHERE {
                    cost = price * 100 / 100
                }
                EFFECTS {
                    set Hero(hero) { gold = gold - price }
                }
            }

            COMMAND buy(hero: Int, item: Int) -> Buy(hero, item)

            // 查询与视图
            VIEW AffordableItems AS
                SELECT name, price FROM Item WHERE price <= 100 ORDER BY price DESC;
        """.trimIndent()
    }
}
