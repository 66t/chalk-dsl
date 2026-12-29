package dev.chalk.rider.structure

import com.intellij.ide.structureView.StructureViewBuilder
import com.intellij.ide.structureView.StructureViewModel
import com.intellij.ide.structureView.StructureViewModelBase
import com.intellij.ide.structureView.StructureViewTreeElement
import com.intellij.ide.structureView.TreeBasedStructureViewBuilder
import com.intellij.ide.util.treeView.smartTree.TreeElement
import com.intellij.lang.PsiStructureViewFactory
import com.intellij.navigation.ItemPresentation
import com.intellij.navigation.NavigationItem
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import dev.chalk.rider.ChalkIcons
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl
import dev.chalk.rider.resolve.ChalkResolve.namedDeclarations

/**
 * CHALK 结构视图：按 PSI 祖先关系把命名声明组织为树。
 *
 * - 根节点是文件，直接子节点为顶层声明（MODULE / TABLE / RULE / VIEW / CONSTRAINT /
 *   OPERATION / COMMAND / ENUM / TYPE / TEMPLATE）；
 * - 声明内的命名子元素挂在声明下（表的 COLUMN、枚举的 ENUM_VALUE、操作/命令/模板的 PARAM）。
 *
 * 只读视图；不复制符号表，也不依赖运行时。
 */
class ChalkStructureViewFactory : PsiStructureViewFactory {
    override fun getStructureViewBuilder(psiFile: PsiFile): StructureViewBuilder? =
        if (psiFile is ChalkFile) ChalkStructureViewBuilder(psiFile) else null
}

class ChalkStructureViewBuilder(private val file: ChalkFile) : TreeBasedStructureViewBuilder() {
    override fun createStructureViewModel(editor: Editor?): StructureViewModel =
        StructureViewModelBase(file, editor, ChalkStructureViewElement(file))
            .withSuitableClasses(ChalkNamedElementImpl::class.java)
}

class ChalkStructureViewElement(private val element: PsiElement) : StructureViewTreeElement {

    override fun getValue(): Any = element

    override fun getChildren(): Array<TreeElement> =
        directNamedChildren(element).map { ChalkStructureViewElement(it) as TreeElement }.toTypedArray()

    override fun getPresentation(): ItemPresentation =
        (element as? NavigationItem)?.presentation ?: object : ItemPresentation {
            override fun getPresentableText(): String = element.text.take(40)
            override fun getLocationString(): String? = null
            override fun getIcon(unused: Boolean) = ChalkIcons.FILE
        }

    override fun toString(): String = "ChalkStructureViewElement(${element.node?.elementType})"
}

/** 某节点（文件或命名声明）下的直接命名子元素，按源码顺序。 */
internal fun directNamedChildren(element: PsiElement): List<ChalkNamedElementImpl> {
    if (element !is ChalkFile && element !is ChalkNamedElementImpl) return emptyList()
    val file = element.containingFile as? ChalkFile ?: return emptyList()
    val scope = element as? ChalkNamedElementImpl
    return namedDeclarations(file).filter { candidate ->
        if (candidate === element) return@filter false
        val nearest = nearestNamedAncestor(candidate)
        if (scope != null) nearest === scope else nearest == null
    }
}

private fun nearestNamedAncestor(start: PsiElement): ChalkNamedElementImpl? {
    var cur: PsiElement? = start.parent
    while (cur != null && cur !is PsiFile) {
        if (cur is ChalkNamedElementImpl) return cur
        cur = cur.parent
    }
    return null
}
