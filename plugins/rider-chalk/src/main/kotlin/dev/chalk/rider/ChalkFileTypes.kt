package dev.chalk.rider

import com.intellij.openapi.fileTypes.LanguageFileType
import javax.swing.Icon

/** `.chalk`：系统模型（类型、表、规则、视图、约束、操作、命令、模板）。 */
object ChalkFileType : LanguageFileType(ChalkLanguage) {
    override fun getName(): String = "CHALK System Model"
    // 默认 getDisplayName() 回落到语言名 "CHALK"，会与内容包文件类型重名，故返回唯一的 name。
    override fun getDisplayName(): String = name
    override fun getDescription(): String = "CHALK 系统模型文件（.chalk）"
    override fun getDefaultExtension(): String = "chalk"
    override fun getIcon(): Icon = ChalkIcons.FILE
}

/** `.chalkc`：内容包（CONTENT PACK，表数据行）。 */
object ChalkContentFileType : LanguageFileType(ChalkLanguage) {
    override fun getName(): String = "CHALK Content Pack"
    // 与 ChalkFileType 的显示名区分，避免 FileTypeManager 重名异常。
    override fun getDisplayName(): String = name
    override fun getDescription(): String = "CHALK 内容包文件（.chalkc）"
    override fun getDefaultExtension(): String = "chalkc"
    override fun getIcon(): Icon = ChalkIcons.CONTENT
}
