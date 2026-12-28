package dev.chalk.rider.psi

import com.intellij.extapi.psi.ASTWrapperPsiElement
import com.intellij.lang.ASTNode
import com.intellij.navigation.ItemPresentation
import com.intellij.navigation.NavigationItem
import com.intellij.openapi.util.Iconable
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiNameIdentifierOwner
import com.intellij.psi.impl.source.tree.LeafPsiElement
import com.intellij.psi.util.PsiTreeUtil
import com.intellij.util.IncorrectOperationException
import dev.chalk.rider.ChalkIcons
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes
import javax.swing.Icon

/** 命名声明节点：提供名称、导航偏移、重命名与展示信息。 */
open class ChalkNamedElementImpl(node: ASTNode) : ASTWrapperPsiElement(node), PsiNameIdentifierOwner, NavigationItem, Iconable {

    fun nameLeaf(): PsiElement? {
        var child = node.firstChildNode
        while (child != null) {
            if (child.elementType == ChalkTokenTypes.IDENTIFIER || child.elementType == ChalkTokenTypes.PARAM) {
                return child.psi
            }
            child = child.treeNext
        }
        return null
    }

    override fun getNameIdentifier(): PsiElement? = nameLeaf()

    override fun getName(): String? = nameLeaf()?.text

    override fun setName(name: String): PsiElement {
        val leaf = nameLeaf() ?: return this
        if (leaf.text == name) return this
        val newLeaf = LeafPsiElement(leaf.node.elementType, name)
        leaf.node.replaceChild(leaf.node, newLeaf)
        return this
    }

    override fun getTextOffset(): Int = nameLeaf()?.textOffset ?: super.getTextOffset()

    override fun getIcon(flags: Int): Icon = ChalkSymbols.iconFor(node.elementType)

    override fun getPresentation(): ItemPresentation = object : ItemPresentation {
        override fun getPresentableText(): String = name ?: text.take(40)
        override fun getLocationString(): String = ChalkSymbols.labelFor(node.elementType)
        override fun getIcon(unused: Boolean): Icon? = ChalkSymbols.iconFor(node.elementType)
    }

    override fun getNavigationElement(): PsiElement = nameLeaf() ?: this

    override fun toString(): String = "${javaClass.simpleName}(${node.elementType})"
}

/** 节点类型 -> 展示标签/图标；全局符号与结构视图共用。 */
object ChalkSymbols {
    fun kindKey(elementType: Any?): String? = when (elementType) {
        ChalkElementTypes.MODULE_DECL -> "module"
        ChalkElementTypes.TEMPLATE_DECL -> "template"
        ChalkElementTypes.TYPE_DECL -> "type"
        ChalkElementTypes.ENUM_DECL -> "enum"
        ChalkElementTypes.ENUM_VALUE -> "enumValue"
        ChalkElementTypes.TABLE_DECL -> "table"
        ChalkElementTypes.COLUMN_DECL -> "column"
        ChalkElementTypes.RULE_DECL -> "rule"
        ChalkElementTypes.VIEW_DECL -> "view"
        ChalkElementTypes.CONSTRAINT_DECL -> "constraint"
        ChalkElementTypes.OPERATION_DECL -> "operation"
        ChalkElementTypes.PARAM -> "param"
        ChalkElementTypes.COMMAND_DECL -> "command"
        else -> null
    }

    fun labelFor(elementType: Any?): String = when (kindKey(elementType)) {
        "module" -> "模块"
        "template" -> "模板"
        "type" -> "类型"
        "enum" -> "枚举"
        "enumValue" -> "枚举值"
        "table" -> "表"
        "column" -> "列"
        "rule" -> "规则"
        "view" -> "视图"
        "constraint" -> "约束"
        "operation" -> "操作"
        "param" -> "参数"
        "command" -> "命令"
        else -> "CHALK"
    }

    fun iconFor(elementType: Any?): Icon = when (elementType) {
        ChalkElementTypes.TABLE_DECL -> ChalkIcons.TABLE
        ChalkElementTypes.RULE_DECL, ChalkElementTypes.CONSTRAINT_DECL -> ChalkIcons.RULE
        ChalkElementTypes.OPERATION_DECL, ChalkElementTypes.COMMAND_DECL -> ChalkIcons.ACTION
        ChalkElementTypes.VIEW_DECL -> ChalkIcons.VIEW
        ChalkElementTypes.ENUM_DECL, ChalkElementTypes.ENUM_VALUE -> ChalkIcons.ENUM
        ChalkElementTypes.TYPE_DECL -> ChalkIcons.TYPE
        ChalkElementTypes.TEMPLATE_DECL -> ChalkIcons.TEMPLATE
        ChalkElementTypes.COLUMN_DECL -> ChalkIcons.COLUMN
        ChalkElementTypes.PARAM -> ChalkIcons.PARAM
        else -> ChalkIcons.FILE
    }

    /** 适用于补全/结构视图的类型说明。 */
    fun typeText(elementType: Any?): String = labelFor(elementType).let { if (it == "CHALK") "" else it }
}

/** 查找包含当前元素的最近命名祖先。 */
fun PsiElement.enclosingNamed(type: com.intellij.psi.tree.IElementType): ChalkNamedElementImpl? =
    PsiTreeUtil.getParentOfType(this, ChalkNamedElementImpl::class.java, true)?.takeIf { it.node.elementType == type }
