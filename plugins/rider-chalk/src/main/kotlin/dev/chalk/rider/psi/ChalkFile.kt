package dev.chalk.rider.psi

import com.intellij.extapi.psi.PsiFileBase
import com.intellij.openapi.fileTypes.FileType
import com.intellij.psi.FileViewProvider
import dev.chalk.rider.ChalkContentFileType
import dev.chalk.rider.ChalkFileType
import dev.chalk.rider.ChalkLanguage

/** CHALK 文件根节点（`.chalk` 系统模型与 `.chalkc` 内容包共用同一语言与解析器）。 */
class ChalkFile(viewProvider: FileViewProvider) : PsiFileBase(viewProvider, ChalkLanguage) {
    override fun getFileType(): FileType =
        if (viewProvider.virtualFile?.extension?.equals("chalkc", ignoreCase = true) == true) ChalkContentFileType else ChalkFileType

    override fun toString(): String = "ChalkFile"

    /** 按首个关键字判断是否内容包文件（不依赖扩展名，便于测试与重命名文件）。 */
    fun isContentPack(): Boolean {
        val first = node.findChildByType(dev.chalk.rider.parser.ChalkElementTypes.CONTENT_PACK) != null
        return first || name.endsWith(".chalkc", ignoreCase = true)
    }
}
