package dev.chalk.rider.editing

import com.intellij.lang.ASTNode
import com.intellij.lang.folding.FoldingBuilderEx
import com.intellij.lang.folding.FoldingDescriptor
import com.intellij.openapi.editor.Document
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import com.intellij.psi.tree.IElementType
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes

/** 折叠 `{ ... }` 块、TEMPLATE ... BEGIN ... END 块与内容包数据块。 */
class ChalkFoldingBuilder : FoldingBuilderEx() {

    override fun buildFoldRegions(root: PsiElement, document: Document, quick: Boolean): Array<FoldingDescriptor> {
        if (root.node == null) return emptyArray()
        val result = ArrayList<FoldingDescriptor>()
        collect(root.node, result)
        return result.toTypedArray()
    }

    private fun collect(node: ASTNode, out: MutableList<FoldingDescriptor>) {
        val type = node.elementType
        if (type == ChalkElementTypes.TABLE_DECL || type == ChalkElementTypes.ENUM_DECL ||
            type == ChalkElementTypes.OPERATION_DECL || type == ChalkElementTypes.GOAL_BLOCK ||
            type == ChalkElementTypes.WHERE_BLOCK || type == ChalkElementTypes.EFFECTS_BLOCK
        ) {
            addBraceFold(node, out)
        } else if (type == ChalkElementTypes.TEMPLATE_DECL) {
            addTemplateFold(node, out)
        }
        var child = node.firstChildNode
        while (child != null) {
            if (child.firstChildNode != null) collect(child, out)
            child = child.treeNext
        }
    }

    private fun addBraceFold(node: ASTNode, out: MutableList<FoldingDescriptor>) {
        var lbrace: ASTNode? = null
        var rbrace: ASTNode? = null
        var c = node.firstChildNode
        while (c != null) {
            if (c.elementType == ChalkTokenTypes.LBRACE && lbrace == null) lbrace = c
            if (c.elementType == ChalkTokenTypes.RBRACE) rbrace = c
            c = c.treeNext
        }
        if (lbrace == null || rbrace == null) return
        val start = lbrace.startOffset
        val end = rbrace.startOffset + rbrace.textLength
        if (end - start < 3) return
        val text = node.text ?: ""
        if (!text.contains('\n')) return
        out.add(FoldingDescriptor(node, TextRange(start, end), null, "{…}"))
    }

    private fun addTemplateFold(node: ASTNode, out: MutableList<FoldingDescriptor>) {
        var begin: ASTNode? = null
        var end: ASTNode? = null
        var c = node.firstChildNode
        while (c != null) {
            if (c.elementType == ChalkTokenTypes.KEYWORD) {
                if (c.text == "BEGIN" && begin == null) begin = c
                if (c.text == "END") end = c
            }
            c = c.treeNext
        }
        if (begin == null || end == null) return
        val start = begin.startOffset + begin.textLength
        val stop = end.startOffset
        if (stop - start <= 0) return
        if (!(node.text ?: "").contains('\n')) return
        out.add(FoldingDescriptor(node, TextRange(start, stop), null, " … "))
    }

    override fun getPlaceholderText(node: ASTNode): String =
        if (node.elementType == ChalkElementTypes.TEMPLATE_DECL) " … " else "{…}"

    override fun isCollapsedByDefault(node: ASTNode): Boolean = false
}
