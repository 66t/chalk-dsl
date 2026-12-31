package dev.chalk.rider.editing

import com.intellij.formatting.Alignment
import com.intellij.formatting.Block
import com.intellij.formatting.ChildAttributes
import com.intellij.formatting.FormattingContext
import com.intellij.formatting.FormattingModel
import com.intellij.formatting.FormattingModelBuilder
import com.intellij.formatting.FormattingModelProvider
import com.intellij.formatting.Indent
import com.intellij.formatting.Spacing
import com.intellij.formatting.SpacingBuilder
import com.intellij.formatting.Wrap
import com.intellij.lang.ASTNode
import com.intellij.lang.Language
import com.intellij.openapi.util.TextRange
import com.intellij.psi.codeStyle.CodeStyleSettings
import com.intellij.psi.codeStyle.CommonCodeStyleSettings
import com.intellij.psi.codeStyle.LanguageCodeStyleSettingsProvider
import com.intellij.psi.tree.IElementType
import dev.chalk.rider.ChalkLanguage
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes

/**
 * CHALK 格式化：统一运算符/逗号/括号两侧的空白与块缩进，保留既有换行布局
 * （每行已有换行不被强制拆合，缩进按花括号 / BEGIN…END 层级重排）。
 */
class ChalkFormattingModelBuilder : FormattingModelBuilder {
    override fun createModel(context: FormattingContext): FormattingModel {
        val settings = context.codeStyleSettings
        val block = ChalkBlock(context.node, createSpacing(settings))
        return FormattingModelProvider.createFormattingModelForPsiFile(context.containingFile, block, settings)
    }

    companion object {
        val CONTAINER_TYPES: Set<IElementType> = setOf(
            ChalkElementTypes.TABLE_DECL,
            ChalkElementTypes.ENUM_DECL,
            ChalkElementTypes.OPERATION_DECL,
            ChalkElementTypes.GOAL_BLOCK,
            ChalkElementTypes.WHERE_BLOCK,
            ChalkElementTypes.EFFECTS_BLOCK,
            ChalkElementTypes.TEMPLATE_DECL
        )

        fun isWhitespace(type: IElementType?): Boolean =
            type == ChalkTokenTypes.WHITESPACE || type == com.intellij.psi.TokenType.WHITE_SPACE

        /** 容器块内部区间（花括号之间或 BEGIN…END 之间）。 */
        fun innerRange(parent: ASTNode): TextRange? {
            if (parent.elementType == ChalkElementTypes.TEMPLATE_DECL) {
                var begin: ASTNode? = null
                var end: ASTNode? = null
                var c = parent.firstChildNode
                while (c != null) {
                    if (c.elementType == ChalkTokenTypes.KEYWORD) {
                        if (c.text == "BEGIN" && begin == null) begin = c
                        if (c.text == "END") end = c
                    }
                    c = c.treeNext
                }
                if (begin != null && end != null) {
                    return TextRange(begin.startOffset + begin.textLength, end.startOffset)
                }
                return null
            }
            var lbrace: ASTNode? = null
            var rbrace: ASTNode? = null
            var c = parent.firstChildNode
            while (c != null) {
                if (c.elementType == ChalkTokenTypes.LBRACE && lbrace == null) lbrace = c
                if (c.elementType == ChalkTokenTypes.RBRACE) rbrace = c
                c = c.treeNext
            }
            if (lbrace == null || rbrace == null) return null
            return TextRange(lbrace.startOffset + lbrace.textLength, rbrace.startOffset)
        }

        fun createSpacing(settings: CodeStyleSettings): SpacingBuilder {
            val b = SpacingBuilder(settings, ChalkLanguage)
            // 运算符两侧
            b.around(ChalkTokenTypes.EQ).spaces(1)
            b.around(ChalkTokenTypes.NEQ).spaces(1)
            b.around(ChalkTokenTypes.LE).spaces(1)
            b.around(ChalkTokenTypes.GE).spaces(1)
            b.around(ChalkTokenTypes.LT).spaces(1)
            b.around(ChalkTokenTypes.GT).spaces(1)
            b.around(ChalkTokenTypes.ARROW).spaces(1)
            b.around(ChalkTokenTypes.PLUS).spaces(1)
            b.around(ChalkTokenTypes.SLASH).spaces(1)
            b.around(ChalkTokenTypes.PERCENT).spaces(1)
            // 逗号、分号
            b.before(ChalkTokenTypes.COMMA).none()
            b.after(ChalkTokenTypes.COMMA).spaces(1)
            b.before(ChalkTokenTypes.SEMICOLON).none()
            b.after(ChalkTokenTypes.SEMICOLON).spaces(1)
            // 点号（限定列 t.col）
            b.before(ChalkTokenTypes.DOT).none()
            b.after(ChalkTokenTypes.DOT).none()
            // 括号内部
            b.after(ChalkTokenTypes.LPAREN).none()
            b.before(ChalkTokenTypes.RPAREN).none()
            b.after(ChalkTokenTypes.LBRACKET).none()
            b.before(ChalkTokenTypes.RBRACKET).none()
            // 标识符与调用/谓词的左括号之间不留空格（COUNT(*)、Hero(x, y)）
            b.between(ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.LPAREN).none()
            b.between(ChalkTokenTypes.DOT, ChalkTokenTypes.IDENTIFIER).none()
            // 名字与声明体之间
            b.between(ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.LBRACE).spaces(1)
            b.between(ChalkTokenTypes.RPAREN, ChalkTokenTypes.LBRACE).spaces(1)
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.LBRACE).spaces(1)
            b.before(ChalkTokenTypes.LBRACE).spaces(1)
            b.after(ChalkTokenTypes.LBRACE).spaces(1)
            b.before(ChalkTokenTypes.RBRACE).spaces(1)
            // 关键字、标识符、字面量相邻需要空格
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.IDENTIFIER).spaces(1)
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.KEYWORD).spaces(1)
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.STRING).spaces(1)
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.INT_LITERAL).spaces(1)
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.PARAM).spaces(1)
            b.between(ChalkTokenTypes.KEYWORD, ChalkTokenTypes.LPAREN).spaces(1)
            b.between(ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.IDENTIFIER).spaces(1)
            b.between(ChalkTokenTypes.IDENTIFIER, ChalkTokenTypes.KEYWORD).spaces(1)
            b.between(ChalkTokenTypes.STRING, ChalkTokenTypes.KEYWORD).spaces(1)
            b.between(ChalkTokenTypes.RPAREN, ChalkTokenTypes.KEYWORD).spaces(1)
            // 0.2 条件糖：`} ELSE {` 右侧空格；`ELSE IF` 由 KEYWORD-KEYWORD 规则处理
            b.between(ChalkTokenTypes.RBRACE, ChalkTokenTypes.KEYWORD).spaces(1)
            b.between(ChalkTokenTypes.ENUM_LITERAL, ChalkTokenTypes.KEYWORD).spaces(1)
            b.between(ChalkTokenTypes.INT_LITERAL, ChalkTokenTypes.KEYWORD).spaces(1)
            b.between(ChalkTokenTypes.STRING, ChalkTokenTypes.STRING).spaces(1)
            return b
        }
    }
}

class ChalkBlock(
    private val node: ASTNode,
    private val spacingBuilder: SpacingBuilder
) : Block {

    private val childBlocks: List<Block> by lazy {
        val blocks = ArrayList<Block>()
        var child = node.firstChildNode
        while (child != null) {
            if (!ChalkFormattingModelBuilder.isWhitespace(child.elementType)) {
                blocks.add(ChalkBlock(child, spacingBuilder))
            }
            child = child.treeNext
        }
        blocks
    }

    override fun getTextRange(): TextRange = node.textRange

    override fun getSubBlocks(): List<Block> = childBlocks

    override fun getWrap(): Wrap? = null

    override fun getIndent(): Indent? {
        val parent = node.treeParent ?: return Indent.getNoneIndent()
        // 0.2 条件糖分支块：`IF cond { … }` 的块体相对 IF/ELSE 行再缩进一级
        if (parent.elementType == ChalkElementTypes.IF_BLOCK && node.elementType == ChalkElementTypes.GOAL_BLOCK) {
            return Indent.getNormalIndent()
        }
        if (parent.elementType in ChalkFormattingModelBuilder.CONTAINER_TYPES) {
            val inner = ChalkFormattingModelBuilder.innerRange(parent)
            if (inner != null && node.startOffset >= inner.startOffset && node.startOffset < inner.endOffset) {
                return Indent.getNormalIndent()
            }
        }
        return Indent.getNoneIndent()
    }

    override fun getAlignment(): Alignment? = null

    override fun getSpacing(child1: Block?, child2: Block): Spacing? {
        if (child1 !is ChalkBlock || child2 !is ChalkBlock) return null
        return spacingBuilder.getSpacing(this, child1, child2)
    }

    override fun getChildAttributes(newChildIndex: Int): ChildAttributes {
        val indent = if (node.elementType in ChalkFormattingModelBuilder.CONTAINER_TYPES) {
            Indent.getNormalIndent()
        } else {
            Indent.getNoneIndent()
        }
        return ChildAttributes(indent, null)
    }

    override fun isIncomplete(): Boolean = node.textLength == 0

    override fun isLeaf(): Boolean = childBlocks.isEmpty()

    override fun toString(): String = "ChalkBlock(${node.elementType})"
}

/** 默认缩进 4 空格，不强制用 Tab（可在 Settings > Editor > Code Style > CHALK 调整）。 */
class ChalkCodeStyleSettingsProvider : LanguageCodeStyleSettingsProvider() {
    override fun getLanguage(): Language = ChalkLanguage

    override fun getCodeSample(settingsType: SettingsType): String = """
        TABLE Hero {
            id Int PRIMARY KEY
            hp Int
            max_hp Int
        }
        RULE AfterHit(h, hp) {
            Hero(h, cur_hp, max_hp)
            IF cur_hp > 0 {
                hp = CLAMP(cur_hp - 10, 0, max_hp)
            } ELSE {
                hp = 0
            }
        }
    """.trimIndent()

    override fun customizeDefaults(commonSettings: CommonCodeStyleSettings, indentOptions: CommonCodeStyleSettings.IndentOptions) {
        indentOptions.INDENT_SIZE = 4
        indentOptions.CONTINUATION_INDENT_SIZE = 8
        indentOptions.TAB_SIZE = 4
        indentOptions.USE_TAB_CHARACTER = false
    }
}
