package dev.chalk.rider.resolve

import com.intellij.openapi.util.TextRange
import com.intellij.patterns.PlatformPatterns
import com.intellij.psi.ElementManipulators
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiReference
import com.intellij.psi.PsiReferenceBase
import com.intellij.psi.PsiReferenceContributor
import com.intellij.psi.PsiReferenceProvider
import com.intellij.psi.PsiReferenceRegistrar
import com.intellij.psi.util.elementType
import com.intellij.util.ProcessingContext
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl
import dev.chalk.rider.resolve.ChalkResolve.ancestors
import dev.chalk.rider.resolve.ChalkResolve.chalkFile
import dev.chalk.rider.resolve.ChalkResolve.descendantsOfType
import dev.chalk.rider.resolve.ChalkResolve.directChildIds
import dev.chalk.rider.resolve.ChalkResolve.directChildren
import dev.chalk.rider.resolve.ChalkResolve.nearestAncestor

data class ResolvedTarget(val element: PsiElement, val renameAllowed: Boolean = true)

class ChalkReferenceBase(
    element: PsiElement,
    rangeInElement: TextRange,
    private val target: PsiElement,
    private val renameAllowed: Boolean
) : PsiReferenceBase<PsiElement>(element, rangeInElement, true) {

    override fun resolve(): PsiElement = target

    override fun handleElementRename(newElementName: String): PsiElement {
        if (!renameAllowed) return element
        val newText = when (element.node?.elementType) {
            ChalkTokenTypes.ENUM_LITERAL -> "@" + newElementName.removePrefix("@")
            ChalkTokenTypes.PARAM -> "$" + newElementName.removePrefix("$")
            else -> newElementName
        }
        return ElementManipulators.handleContentChange(element, TextRange(0, element.textLength), newText)
    }

    override fun getVariants(): Array<Any> = emptyArray()
}

class ChalkReferenceContributor : PsiReferenceContributor() {
    override fun registerReferenceProviders(registrar: PsiReferenceRegistrar) {
        val provider = object : PsiReferenceProvider() {
            override fun getReferencesByElement(element: PsiElement, context: ProcessingContext): Array<PsiReference> {
                val resolved = ChalkReferenceResolver.resolve(element) ?: return emptyArray()
                val range = TextRange(0, element.textLength)
                return arrayOf(ChalkReferenceBase(element, range, resolved.element, resolved.renameAllowed))
            }
        }
        registrar.registerReferenceProvider(PlatformPatterns.psiElement(ChalkTokenTypes.IDENTIFIER), provider)
        registrar.registerReferenceProvider(PlatformPatterns.psiElement(ChalkTokenTypes.ENUM_LITERAL), provider)
        registrar.registerReferenceProvider(PlatformPatterns.psiElement(ChalkTokenTypes.PARAM), provider)
    }
}

/** 源级引用解析：把标识符/枚举字面量/模板参数叶节点解析到声明或局部变量锚点。 */
object ChalkReferenceResolver {

    fun resolve(leaf: PsiElement): ResolvedTarget? = when (leaf.node?.elementType) {
        ChalkTokenTypes.ENUM_LITERAL -> {
            val file = leaf.chalkFile() ?: return null
            ChalkResolve.findEnumValue(file, leaf.text)?.let { ResolvedTarget(it) }
        }
        ChalkTokenTypes.PARAM -> resolveTemplateParam(leaf)
        ChalkTokenTypes.IDENTIFIER -> resolveIdentifier(leaf)
        else -> null
    }

    private fun resolveTemplateParam(leaf: PsiElement): ResolvedTarget? {
        // 模板形参声明本身 `$x` 在 TEMPLATE_PARAM_LIST 内
        if (leaf.parent?.node?.elementType == ChalkElementTypes.TEMPLATE_PARAM_LIST) return null
        val template = ChalkResolve.enclosingTemplate(leaf) ?: return null
        val target = ChalkResolve.findTemplateParam(template, leaf.text) ?: return null
        return ResolvedTarget(target, renameAllowed = false)
    }

    private fun resolveIdentifier(leaf: PsiElement): ResolvedTarget? {
        val parent = leaf.parent ?: return null
        val pType = parent.node?.elementType
        val file = leaf.chalkFile() ?: return null
        val text = leaf.text

        // 命名声明的名称叶节点本身不是引用（例如 TABLE Hero 的 Hero）
        if (parent is ChalkNamedElementImpl && parent.nameLeaf() == leaf) return null

        return when (pType) {
            ChalkElementTypes.TYPE_REF -> {
                if (text in ChalkTokenTypes.BUILTIN_TYPES) return null
                ChalkResolve.findType(file, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.KEY_CLAUSE -> {
                val table = leaf.ancestors().firstOrNull {
                    it is ChalkNamedElementImpl && it.node.elementType == ChalkElementTypes.TABLE_DECL
                }
                if (table == null) null else ChalkResolve.findColumn(table, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.COLUMN_REF -> resolveColumnRefLeaf(leaf, parent, file)

            ChalkElementTypes.CALL_EXPR -> {
                // 仅第一个直接标识符是谓词/函数名
                if (parent.directChildIds().firstOrNull() != leaf) return null
                if (text in ChalkTokenTypes.BUILTIN_FUNCTIONS) return null
                ChalkResolve.findRelation(file, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.EFFECT_ADD, ChalkElementTypes.EFFECT_DEL, ChalkElementTypes.EFFECT_SET -> {
                if (parent.directChildIds().firstOrNull() != leaf) return null
                ChalkResolve.findTable(file, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.COLUMN_ASSIGN -> {
                if (parent.directChildIds().firstOrNull() != leaf) return null
                val set = parent.parent
                if (set?.node?.elementType != ChalkElementTypes.EFFECT_SET) return null
                val tableLeaf = set.directChildIds().firstOrNull() ?: return null
                val table = ChalkResolve.findTable(file, tableLeaf.text) ?: return null
                ChalkResolve.findColumn(table, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.TABLE_REF -> {
                val info = ChalkResolve.tableRefInfo(parent)
                if (info.isDerived) return null
                if (info.tableNameLeaf != leaf) return null // 别名无全局引用
                ChalkResolve.findRelation(file, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.CONTENT_TABLE -> {
                if (parent.directChildIds().firstOrNull() != leaf) return null
                ChalkResolve.findTable(file, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.VAR_REF -> {
                ChalkResolve.findLocalVariable(leaf, text)?.let { ResolvedTarget(it, renameAllowed = it is ChalkNamedElementImpl) }
            }

            ChalkElementTypes.APPLY_DECL -> {
                if (parent.directChildIds().firstOrNull() != leaf) return null
                ChalkResolve.findTemplate(file, text)?.let { ResolvedTarget(it) }
            }

            ChalkElementTypes.COMMAND_DECL -> {
                // 第二直接标识符是目标操作名（第一个是命令名，已由名称叶判断排除）
                val ids = parent.directChildIds()
                if (ids.size < 2 || ids[1] != leaf) return null
                ChalkResolve.findOperation(file, text)?.let { ResolvedTarget(it) }
            }

            else -> null
        }
    }

    private fun resolveColumnRefLeaf(leaf: PsiElement, columnRef: PsiElement, file: ChalkFile): ResolvedTarget? {
        val ids = columnRef.directChildIds()
        return when {
            ids.size >= 2 -> {
                if (leaf == ids[0]) {
                    val (target, _) = ChalkResolve.resolveQualifier(leaf, leaf.text, file)
                    target?.let { ResolvedTarget(it, renameAllowed = it !is com.intellij.psi.impl.source.tree.LeafPsiElement) }
                } else if (leaf == ids[1]) {
                    ChalkResolve.resolveQualifiedColumn(leaf, ids[0].text, leaf.text, file)?.let { ResolvedTarget(it) }
                } else null
            }
            ids.size == 1 -> {
                ChalkResolve.resolveBareColumn(leaf, leaf.text, file)?.let { ResolvedTarget(it) }
            }
            else -> null
        }
    }
}
