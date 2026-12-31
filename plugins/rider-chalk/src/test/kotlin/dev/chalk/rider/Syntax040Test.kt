package dev.chalk.rider

import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.psi.PsiErrorElement
import com.intellij.psi.util.PsiTreeUtil
import com.intellij.testFramework.fixtures.BasePlatformTestCase
import dev.chalk.rider.lexer.ChalkLexer
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.resolve.ChalkResolve.descendantsOfType

/**
 * CHALK 0.3 / 0.4 语言面的编辑器支持回归（R6 / RM-64）：
 * - 0.3（S-08）：APPLY 字段块实参 `{ … }`、模板体表字段块形参 `$fields`；
 * - 0.4（S-09/S-11/S-12/S-13）：`VISIBLE WHEN … VIEWER`、限定模板名 `别名.模板名`、
 *   `MACRO` 上下文关键字声明、模板体编译期 `IF` / `FOR`、规则体析取 `OR`。
 */
class Syntax040Test : BasePlatformTestCase() {

    private fun errorsOf(file: com.intellij.psi.PsiFile): List<PsiErrorElement> =
        PsiTreeUtil.findChildrenOfType(file, PsiErrorElement::class.java).toList()

    private fun assertNoParseErrors(label: String, code: String): ChalkFile {
        myFixture.configureByText("system.chalk", code)
        val file = myFixture.file as ChalkFile
        assertTrue("[$label] 不应有语法错误: ${errorsOf(file).map { it.errorDescription }}", errorsOf(file).isEmpty())
        return file
    }

    // ------------------------------------------------------------------ 词法 / 高亮

    fun testLexerRecognizes04ViewerKeywordAndContextWords() {
        val text = "TABLE T { id Int PRIMARY KEY, owner Int VISIBLE WHEN owner = VIEWER }"
        val tokens = ChalkLexer.tokenize(text)
        val keywords = tokens.filter { it.type == ChalkTokenTypes.KEYWORD }.map { text.substring(it.start, it.end) }
        assertEquals(listOf("TABLE", "PRIMARY", "KEY", "VIEWER"), keywords)
        assertTrue("VIEWER 进入 0.4 关键字表", "VIEWER" in ChalkTokenTypes.KEYWORDS)
        assertTrue("VISIBLE/WHEN 是上下文词，不是关键字",
            "VISIBLE" !in ChalkTokenTypes.KEYWORDS && "WHEN" !in ChalkTokenTypes.KEYWORDS)
        assertTrue("MACRO/FOR 是上下文词，不是关键字",
            "MACRO" !in ChalkTokenTypes.KEYWORDS && "FOR" !in ChalkTokenTypes.KEYWORDS)
    }

    // ------------------------------------------------------------------ 0.3 字段块

    fun testParserAcceptsFieldBlockApplyArgAndTemplateParam() {
        val code = """
            MODULE demo
            TEMPLATE GridTable(${'$'}t, ${'$'}fields) BEGIN
                SAVE TABLE ${'$'}t { ${'$'}fields }
            END
            TABLE Board { w Int PRIMARY KEY, h Int }
            APPLY GridTable(Cell, {
                x Int
                y Int
                mark String
                KEY (x, y)
            })
            RULE Filled(x, y) { Cell(x, y, _) }
        """.trimIndent()
        val file = assertNoParseErrors("0.3 字段块", code)
        assertTrue("应解析出 TABLE_DECL", file.descendantsOfType(ChalkElementTypes.TABLE_DECL).isNotEmpty())
        assertTrue("应解析出 APPLY_DECL", file.descendantsOfType(ChalkElementTypes.APPLY_DECL).isNotEmpty())
    }

    // ------------------------------------------------------------------ 0.4 语法

    fun testParserAcceptsVisibleWhenViewer() {
        val code = """
            SAVE TABLE Hand { id Int PRIMARY KEY, owner Int, card Int VISIBLE WHEN owner = VIEWER }
        """.trimIndent()
        assertNoParseErrors("0.4 VISIBLE WHEN", code)
    }

    fun testParserAcceptsQualifiedApplyAndMacro() {
        val code = """
            MODULE app
            IMPORT "lib/grid.chalk" AS grid
            MACRO InBoard(${'$'}x, ${'$'}y) = { ${'$'}x >= 0, ${'$'}x < 5, ${'$'}y >= 0, ${'$'}y < 5 };
            APPLY grid.CellTemplate(Cell, { x Int, y Int });
            TABLE Box { id Int PRIMARY KEY, x Int, y Int }
            RULE Inside(id) { Box(id, x, y), InBoard(x, y) }
        """.trimIndent()
        val file = assertNoParseErrors("0.4 限定 APPLY + MACRO", code)
        assertTrue("应解析出 APPLY_DECL", file.descendantsOfType(ChalkElementTypes.APPLY_DECL).isNotEmpty())
    }

    fun testParserAcceptsTemplateCompileIfFor() {
        val code = """
            MODULE app
            TEMPLATE Gen(${'$'}flag, ${'$'}n) BEGIN
                IF ${'$'}flag {
                    FOR ${'$'}p IN { Alpha, Beta } {
                        TABLE ${'$'}p { id Int PRIMARY KEY }
                    }
                } ELSE {
                    TABLE Big { id Int PRIMARY KEY, n ${'$'}n }
                }
            END
            APPLY Gen(true, 1)
        """.trimIndent()
        assertNoParseErrors("0.4 模板体 IF/FOR", code)
    }

    fun testParserAcceptsRuleBodyDisjunction() {
        val code = """
            TABLE A { id Int PRIMARY KEY }
            TABLE B { id Int PRIMARY KEY }
            RULE P(x) { A(x) OR B(x) }
        """.trimIndent()
        assertNoParseErrors("0.4 规则体 OR", code)
    }

    // ------------------------------------------------------------------ 语义注解（不误报）

    fun testAnnotatorAccepts04Model() {
        val code = """
            MODULE app
            ENUM CellState { Hidden, Opened }
            SAVE TABLE Cell { x Int, y Int, state CellState VISIBLE WHEN VIEWER = VIEWER, KEY (x, y) }
            TABLE Board { w Int PRIMARY KEY, h Int }
            MACRO InBoard(${'$'}x, ${'$'}y) = { ${'$'}x >= 0, ${'$'}x < 5, ${'$'}y >= 0, ${'$'}y < 5 };
            RULE HiddenCell(x, y) { Cell(x, y, @Hidden) }
            RULE InPlay(x, y) { InBoard(x, y), HiddenCell(x, y) }
        """.trimIndent()
        myFixture.configureByText("system.chalk", code)
        val errors = myFixture.doHighlighting().filter { it.severity == HighlightSeverity.ERROR }
            .mapNotNull { it.description }
        assertTrue("0.4 合法写法不应有语义 ERROR: $errors", errors.isEmpty())
    }

    // ------------------------------------------------------------------ 补全

    fun testCompletionOffersMacroAtTopLevelAndIfForInTemplate() {
        myFixture.configureByText(
            "system.chalk",
            "TABLE Hero { id Int PRIMARY KEY }\n<caret>\n"
        )
        myFixture.completeBasic()
        val top = myFixture.lookupElementStrings ?: emptyList()
        assertTrue("顶层补全应包含上下文关键字 MACRO，实际: $top", top.contains("MACRO"))

        myFixture.configureByText(
            "system.chalk",
            "TEMPLATE G(\$flag) BEGIN\n    <caret>\nEND\n"
        )
        myFixture.completeBasic()
        val body = myFixture.lookupElementStrings ?: emptyList()
        for (expected in listOf("IF", "FOR", "TABLE")) {
            assertTrue("模板体补全应包含 $expected，实际: $body", body.contains(expected))
        }
    }
}
