package dev.chalk.rider

import com.intellij.lang.Language

/**
 * CHALK：面向游戏规则及其组合关系的声明式领域语言（0.1 开发基线）。
 * 语言 ID 与 CLI/规范保持一致；不依赖 Java 模块，可在 Rider 与 IntelliJ IDEA 中使用。
 */
object ChalkLanguage : Language("CHALK") {
    private fun readResolve(): Any = ChalkLanguage

    override fun getDisplayName(): String = "CHALK"

    override fun isCaseSensitive(): Boolean = true
}
