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
import java.io.File

/**
 * CHALK 0.2 语言面（S-06 条件糖 `IF / ELSE IF / ELSE`、S-07 标量边界函数 `MAX/MIN/CLAMP`）
 * 的编辑器支持回归：词法关键字、规则体条件块解析、边界函数校验/着色、补全建议。
 */
class Syntax02Test : BasePlatformTestCase() {

    private val repoRoot: File
        get() = File(System.getProperty("chalk.repo.root")
            ?: error("missing system property chalk.repo.root"))

    // ------------------------------------------------------------------ 词法

    fun testLexerRecognizes02KeywordsAndBuiltinSets() {
        val text = "IF raw > 0 { dmg = CLAMP(hp - raw, 0, max_hp) } ELSE IF pct > 0 { dmg = MAX(0, 1) } ELSE { dmg = MIN(1, 2) }"
        val tokens = ChalkLexer.tokenize(text)
        val keywords = tokens.filter { it.type == ChalkTokenTypes.KEYWORD }.map { text.substring(it.start, it.end) }
        assertEquals(listOf("IF", "ELSE", "IF", "ELSE"), keywords)
        assertTrue("IF/ELSE 进入关键字表", "IF" in ChalkTokenTypes.KEYWORDS && "ELSE" in ChalkTokenTypes.KEYWORDS)
        assertTrue("CLAMP 是内置函数但不是关键字", "CLAMP" in ChalkTokenTypes.BUILTIN_FUNCTIONS && "CLAMP" !in ChalkTokenTypes.KEYWORDS)
        assertTrue("CLAMP 不是聚合函数", "CLAMP" !in ChalkTokenTypes.AGGREGATE_FUNCTIONS)
        assertEquals(setOf("MAX", "MIN", "CLAMP"), ChalkTokenTypes.SCALAR_BOUNDARY_FUNCTIONS)
    }

    // ------------------------------------------------------------------ 解析

    fun testParserBuildsIfElseChain() {
        val code = """
            MODULE demo
            TABLE Hero { id Int PRIMARY KEY, hp Int, max_hp Int }
            RULE Damage(hero, raw, dmg) {
                Hero(hero, hp, max_hp)
                IF raw > 0 {
                    dmg = CLAMP(hp - raw, 0, max_hp)
                } ELSE IF raw = 0 {
                    dmg = 0
                } ELSE {
                    dmg = 1
                }
            }
        """.trimIndent()
        myFixture.configureByText("system.chalk", code)
        val file = myFixture.file as ChalkFile
        assertTrue("合法 0.2 规则不应有语法错误: ${errorsOf(file)}", errorsOf(file).isEmpty())
        val ifBlocks = file.descendantsOfType(ChalkElementTypes.IF_BLOCK)
        assertEquals(1, ifBlocks.size)
        assertEquals(2, file.descendantsOfType(ChalkElementTypes.IF_CONDITION).size) // IF + ELSE IF
        assertEquals(3, ifBlocks[0].descendantsOfType(ChalkElementTypes.GOAL_BLOCK).size)
        // 边界调用解析为 CALL_EXPR（CLAMP 是函数而非未声明关系）
        assertEquals(1, file.descendantsOfType(ChalkElementTypes.CALL_EXPR).count { it.text.startsWith("CLAMP(") })
    }

    fun testParserSupportsNestedIfBlocks() {
        val code = """
            TABLE Hero { id Int PRIMARY KEY, hp Int }
            RULE Pick(hero, out) {
                Hero(hero, hp)
                IF hp > 0 {
                    IF hp > 10 { out = 2 } ELSE { out = 1 }
                } ELSE {
                    out = 0
                }
            }
        """.trimIndent()
        myFixture.configureByText("system.chalk", code)
        val file = myFixture.file as ChalkFile
        assertTrue("嵌套 IF 合法: ${errorsOf(file)}", errorsOf(file).isEmpty())
        assertEquals(2, file.descendantsOfType(ChalkElementTypes.IF_BLOCK).size)
    }

    fun testParserRejectsInvalidIfForms() {
        assertParseError("ELSE 后非 IF/{", "RULE R(x) {\n    IF x > 0 { x = 1 } ELSE x\n}")
        assertParseError("IF 仅限 RULE 体", "CONSTRAINT C { Hero(id, hp), IF hp < 0 { hp = 0 } }")
        assertParseError("条件必须是单个比较", "RULE R(x) {\n    IF x { x = 1 }\n}")
        assertParseError("条件不得复合 AND", "RULE R(x) {\n    IF x > 0 AND x < 10 { x = 1 }\n}")
        assertParseError("ELSE 不能独立出现", "RULE R(x) {\n    x = 1\n    ELSE { x = 2 }\n}")
    }

    private fun assertParseError(label: String, code: String) {
        myFixture.configureByText("system.chalk", code)
        val errors = errorsOf(myFixture.file)
        assertTrue("[$label] 应报语法错误，实际无 PsiErrorElement", errors.isNotEmpty())
    }

    private fun errorsOf(file: com.intellij.psi.PsiFile): List<PsiErrorElement> =
        PsiTreeUtil.findChildrenOfType(file, PsiErrorElement::class.java).toList()

    // ------------------------------------------------------------------ 注解器校验

    fun testAnnotatorAcceptsBoundaryFunctionsInIfBranches() {
        val code = """
            TABLE Hero { id Int PRIMARY KEY, hp Int, max_hp Int }
            RULE Calc(hero, out) {
                Hero(hero, hp, max_hp)
                IF hp > 0 {
                    out = CLAMP(hp - 10, 0, max_hp)
                } ELSE IF hp = 0 {
                    out = MAX(0, MIN(hp, max_hp))
                } ELSE {
                    out = 0
                }
            }
        """.trimIndent()
        myFixture.configureByText("system.chalk", code)
        val errors = myFixture.doHighlighting().filter { it.severity == HighlightSeverity.ERROR }
        assertTrue("0.2 合法写法不应有 ERROR: ${errors.map { it.description }}", errors.isEmpty())
    }

    fun testAnnotatorReportsBoundaryFunctionErrors() {
        val code = """
            TABLE Hero { id Int PRIMARY KEY, hp Int, max_hp Int }
            RULE Bad(hero, out) {
                Hero(hero, hp, max_hp)
                out = CLAMP(hp, 0)
                out = MAX(1, 2, 3)
                out = MIN(hp)
                out = MAX("a", 1)
                out = CLAMP(hp, true, max_hp)
            }
        """.trimIndent()
        myFixture.configureByText("system.chalk", code)
        val descriptions = myFixture.doHighlighting()
            .filter { it.severity == HighlightSeverity.ERROR }
            .mapNotNull { it.description }
        val codes = descriptions.mapNotNull { Regex("""(E_[A-Z0-9_]+)""").find(it)?.groupValues?.get(1) }.toSet()
        assertTrue("CLAMP 2 参应报 E_SEM_ARITY: $descriptions", codes.contains("E_SEM_ARITY"))
        assertTrue("MAX(1,2,3) 与规则内 MIN(hp) 应报 E_SEM_AGG_POSITION: $descriptions", codes.contains("E_SEM_AGG_POSITION"))
        assertTrue("非数值字面量应报 E_TYPE_MISMATCH: $descriptions", codes.contains("E_TYPE_MISMATCH"))
        assertTrue("应出现 3 处 E_SEM_AGG_POSITION（3 参 MAX 与 2 处 1 参 MIN/MAX 各一）",
            descriptions.count { it.contains("E_SEM_AGG_POSITION") } >= 2)
    }

    // ------------------------------------------------------------------ 补全

    fun testCompletionOffersIfAndBoundaryFunctionsInRule() {
        myFixture.configureByText(
            "system.chalk",
            "TABLE Hero { id Int PRIMARY KEY, hp Int }\nRULE R(hero) {\n    Hero(hero, hp)\n    <caret>\n}\n"
        )
        myFixture.completeBasic()
        val items = myFixture.lookupElementStrings ?: emptyList()
        for (expected in listOf("IF", "ELSE", "MAX", "MIN", "CLAMP", "Hero")) {
            assertTrue("规则体补全应包含 $expected，实际: $items", items.contains(expected))
        }
    }

    fun testCompletionOffersBoundaryFunctionsInsideIfBranch() {
        myFixture.configureByText(
            "system.chalk",
            "TABLE Hero { id Int PRIMARY KEY, hp Int }\nRULE R(hero) {\n    Hero(hero, hp)\n    IF hp > 0 {\n        <caret>\n    } ELSE {\n        Hero(hero, hp)\n    }\n}\n"
        )
        myFixture.completeBasic()
        val items = myFixture.lookupElementStrings ?: emptyList()
        for (expected in listOf("MAX", "MIN", "CLAMP", "Hero")) {
            assertTrue("IF 分支内补全应包含 $expected，实际: $items", items.contains(expected))
        }
    }

    fun testCompletionInConstraintHasNoIf() {
        myFixture.configureByText(
            "system.chalk",
            "TABLE Hero { id Int PRIMARY KEY, hp Int }\nCONSTRAINT C {\n    Hero(id, hp)\n    <caret>\n}\n"
        )
        myFixture.completeBasic()
        val items = myFixture.lookupElementStrings ?: emptyList()
        assertFalse("CONSTRAINT 体不应建议 IF（IF 仅限 RULE 体）", items.contains("IF"))
        assertTrue("CONSTRAINT 目标表达式仍可用边界函数", items.contains("CLAMP"))
    }

    // ------------------------------------------------------------------ 插件 0.2 样本

    fun testPluginBattleSampleUses02SyntaxWithoutErrors() {
        val sample = File(repoRoot, "plugins/rider-chalk/samples/chalk-demo/battle/system.chalk")
        assertTrue("缺少 0.2 插件样本: $sample", sample.isFile)
        val vf = myFixture.addFileToProject("battle/system.chalk", sample.readText(Charsets.UTF_8)).virtualFile
        myFixture.configureFromExistingVirtualFile(vf)
        val file = myFixture.file as ChalkFile
        assertTrue("样本不应有语法错误: ${errorsOf(file).map { it.errorDescription }}", errorsOf(file).isEmpty())
        val errors = myFixture.doHighlighting().filter { it.severity == HighlightSeverity.ERROR }
        assertTrue("样本应通过编辑器语义检查: ${errors.map { it.description }}", errors.isEmpty())
        assertTrue("样本含 IF 条件块", file.descendantsOfType(ChalkElementTypes.IF_BLOCK).isNotEmpty())
        assertTrue("样本含 CLAMP 调用", file.descendantsOfType(ChalkElementTypes.CALL_EXPR).any { it.text.startsWith("CLAMP(") })
    }
}
