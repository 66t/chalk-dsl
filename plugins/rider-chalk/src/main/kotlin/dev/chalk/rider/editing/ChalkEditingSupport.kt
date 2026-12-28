package dev.chalk.rider.editing

import com.intellij.lang.BracePair
import com.intellij.lang.Commenter
import com.intellij.lang.PairedBraceMatcher
import com.intellij.psi.PsiFile
import com.intellij.psi.tree.IElementType
import dev.chalk.rider.lexer.ChalkTokenTypes

/** CHALK 行注释：规范支持 `#`、`//`、`--`；编辑器以 `# ` 作为规范注释前缀。 */
class ChalkCommenter : Commenter {
    override fun getLineCommentPrefix(): String = "# "

    override fun getLineCommentPrefixes(): List<String> = listOf("# ", "// ", "-- ")

    override fun getBlockCommentPrefix(): String? = null

    override fun getBlockCommentSuffix(): String? = null

    override fun getCommentedBlockCommentPrefix(): String? = null

    override fun getCommentedBlockCommentSuffix(): String? = null
}

class ChalkPairedBraceMatcher : PairedBraceMatcher {
    override fun getPairs(): Array<BracePair> = PAIRS

    override fun isPairedBracesAllowedBeforeType(lBraceType: IElementType, contextType: IElementType?): Boolean = true

    override fun getCodeConstructStart(file: PsiFile?, openingBraceOffset: Int): Int = openingBraceOffset

    companion object {
        private val PAIRS: Array<BracePair> = arrayOf(
            BracePair(ChalkTokenTypes.LBRACE, ChalkTokenTypes.RBRACE, true),
            BracePair(ChalkTokenTypes.LPAREN, ChalkTokenTypes.RPAREN, false),
            BracePair(ChalkTokenTypes.LBRACKET, ChalkTokenTypes.RBRACKET, false)
        )
    }
}
