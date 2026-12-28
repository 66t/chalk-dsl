package dev.chalk.rider.parser

import com.intellij.extapi.psi.ASTWrapperPsiElement
import com.intellij.lang.ASTNode
import com.intellij.lang.LanguageParserDefinitions
import com.intellij.lang.ParserDefinition
import com.intellij.lang.PsiParser
import com.intellij.lexer.Lexer
import com.intellij.openapi.project.Project
import com.intellij.psi.FileViewProvider
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.tree.IFileElementType
import com.intellij.psi.tree.TokenSet
import dev.chalk.rider.ChalkLanguage
import dev.chalk.rider.lexer.ChalkLexer
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl

class ChalkParserDefinition : ParserDefinition {

    override fun createLexer(project: Project?): Lexer = ChalkLexer()

    override fun createParser(project: Project?): PsiParser = object : PsiParser {
        override fun parse(root: com.intellij.psi.tree.IElementType, builder: com.intellij.lang.PsiBuilder): ASTNode {
            val rootMarker = builder.mark()
            ChalkParser(builder).parseFile()
            rootMarker.done(root)
            return builder.treeBuilt
        }
    }

    override fun getFileNodeType(): IFileElementType = FILE_NODE_TYPE

    override fun getCommentTokens(): TokenSet = ChalkTokenTypes.COMMENTS
    override fun getWhitespaceTokens(): TokenSet = ChalkTokenTypes.WHITESPACES
    override fun getStringLiteralElements(): TokenSet = ChalkTokenTypes.STRINGS

    override fun createElement(node: ASTNode): PsiElement =
        if (node.elementType in ChalkElementTypes.NAMED_TYPES) ChalkNamedElementImpl(node)
        else ASTWrapperPsiElement(node)

    override fun createFile(viewProvider: FileViewProvider): PsiFile = ChalkFile(viewProvider)

    companion object {
        @JvmField
        val FILE_NODE_TYPE: IFileElementType = IFileElementType(ChalkLanguage)
    }
}
