package dev.chalk.rider

import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.testFramework.fixtures.BasePlatformTestCase
import dev.chalk.rider.action.CliValidator
import dev.chalk.rider.rule.AnnotationsCompletion
import dev.chalk.rider.rule.AnnotationsSupport
import dev.chalk.rider.rule.RuleChecks
import dev.chalk.rider.rule.RuleModel
import dev.chalk.rider.resolve.ChalkResolve.namedDeclarations
import java.io.File

/**
 * CHALK 0.2 插件回归测试：L1 规则标注 sidecar（校验/补全/跳转）、0.1 冻结语法解析、
 * 以及工具菜单 CLI 校验动作的可测核心。
 */
class RuleAnnotationsTest : BasePlatformTestCase() {

    private val repoRoot: File
        get() = File(System.getProperty("chalk.repo.root")
            ?: error("missing system property chalk.repo.root"))

    private fun patternFile(pattern: String, name: String): String =
        File(repoRoot, "prototypes/rule-model/patterns/$pattern/$name").readText(Charsets.UTF_8)

    /** configureByText 不接受带目录的路径；用 addFileToProject 建同目录夹具再定位编辑器。 */
    private fun configureJson(path: String, text: String): com.intellij.json.psi.JsonFile {
        val vf = myFixture.addFileToProject(path, text).virtualFile
        myFixture.configureFromExistingVirtualFile(vf)
        return myFixture.file as com.intellij.json.psi.JsonFile
    }

    // ------------------------------------------------------------------ L1 常量

    fun testRuleModelCatalogMatchesL1() {
        assertEquals(listOf("FACT", "DERIVE", "MODIFY", "GATE", "INVARIANT", "EFFECT"), RuleModel.KINDS)
        assertEquals(9, RuleModel.POLICIES.size)
        assertEquals("operational", RuleModel.layerOf("EFFECT"))
        assertEquals("declarative", RuleModel.layerOf("MODIFY"))
        assertEquals("FACT", RuleModel.defaultKindForDecl("TABLE"))
        assertEquals("DERIVE", RuleModel.defaultKindForDecl("RULE"))
        assertEquals("INVARIANT", RuleModel.defaultKindForDecl("CONSTRAINT"))
        assertEquals("EFFECT", RuleModel.defaultKindForDecl("OPERATION"))
        assertNull("MODIFY 不得猜默认 policy（SD-01）", RuleModel.defaultPolicyFor("MODIFY"))
        assertEquals("union", RuleModel.defaultPolicyFor("DERIVE"))
        assertTrue(RuleModel.isValidStacking("cap(3)"))
        assertFalse(RuleModel.isValidStacking("cap(0)"))
        assertTrue(RuleModel.isCapStacking("cap(5)"))
        assertFalse(RuleModel.isCapStacking("stack"))
    }

    // ------------------------------------------------------------------ 补全

    fun testCompletionContextsAndSuggestions() {
        myFixture.addFileToProject("p/system.chalk", "MODULE main\nRULE GuardStack(x Int) { Hero(x, _) }\n")
        val json = configureJson("p/annotations.json", "{}")
        val topText = "{\n  \""
        val top = AnnotationsCompletion.contextAt(topText, topText.length)
        assertNotNull(top)
        assertEquals(AnnotationsCompletion.Kind.KEY, top!!.kind)
        assertEquals(listOf("note", "rules"), AnnotationsCompletion.suggest(top, json))

        val kindText = "{\"rules\":{\"main.Foo\":{\"meaning\":{\"kind\":\"MOD"
        val kindValue = AnnotationsCompletion.contextAt(kindText, kindText.length)
        assertNotNull(kindValue)
        assertEquals(AnnotationsCompletion.Kind.VALUE, kindValue!!.kind)
        assertEquals("kind", kindValue.valueKey)
        assertTrue(AnnotationsCompletion.suggest(kindValue, json).contains("MODIFY"))

        val policyText = "{\"rules\":{\"main.Foo\":{\"composition\":{\"policy\":\"add"
        val policyValue = AnnotationsCompletion.contextAt(policyText, policyText.length)
        assertNotNull(policyValue)
        assertEquals("policy", policyValue!!.valueKey)
        assertEquals(RuleModel.POLICIES, AnnotationsCompletion.suggest(policyValue, json))

        val higherText = "{\"rules\":{\"main.Guard\":{\"composition\":{\"higher_than\":[\""
        val higherArray = AnnotationsCompletion.contextAt(higherText, higherText.length)
        assertNotNull(higherArray)
        assertTrue(higherArray!!.inArray)
        assertTrue(AnnotationsCompletion.suggest(higherArray, json).contains("main.GuardStack"))
    }

    fun testParserRecognizesAllTopLevelDeclarations() {
        myFixture.configureByText(
            "system.chalk",
            """
            MODULE demo
            TABLE Hero { id Int PRIMARY KEY, atk Int }
            RULE EffectiveAtk(hero, atk) { Hero(hero, atk) }
            VIEW V AS SELECT id FROM Hero;
            CONSTRAINT NoNeg { Hero(id, atk), atk < 0 }
            OPERATION Touch(id: Int) { REQUIRES { Hero(id, _) } EFFECTS { set Hero(id) { atk = 1 } } }
            COMMAND touch(id: Int) -> Touch(id)
            """.trimIndent()
        )
        val file = myFixture.file as dev.chalk.rider.psi.ChalkFile
        val names = namedDeclarations(file).mapNotNull { it.name }
        for (expected in listOf("demo", "Hero", "EffectiveAtk", "V", "NoNeg", "Touch", "touch")) {
            assertTrue("missing declaration $expected in $names", names.contains(expected))
        }
    }

    // ------------------------------------------------------------------ 0.2 注解器与检查器

    fun testAnnotatorPassesOnRealAttributePattern() {
        myFixture.addFileToProject("p/system.chalk", patternFile("attribute", "system.chalk"))
        myFixture.addFileToProject("p/content.chalkc", patternFile("attribute", "content.chalkc"))
        configureJson("p/annotations.json", patternFile("attribute", "annotations.json"))
        val errors = myFixture.doHighlighting().filter {
            it.severity == HighlightSeverity.ERROR && it.description.orEmpty().contains("[E_")
        }
        assertTrue("pattern should have 0 proposal-code diagnostics: ${errors.map { it.description }}", errors.isEmpty())
    }

    fun testAnnotatorReportsProposalCodes() {
        myFixture.addFileToProject("p/system.chalk", patternFile("attribute", "system.chalk"))
        myFixture.addFileToProject("p/content.chalkc", patternFile("attribute", "content.chalkc"))
        val bad = """
        {
          "rules": {
            "main.EffectiveAtk": {
              "subject": { "target": { "kind": "Attribute", "key": "Hero.atk" } },
              "meaning": { "kind": "MODIFY" },
              "composition": { "policy": "add", "tier": 0, "stacking": "cap(3)", "refresh": "ADD_STACK" }
            },
            "main.RageAtk": {
              "subject": { "target": { "kind": "Attribute", "key": "Hero.atk" } },
              "meaning": { "kind": "MODIFY" },
              "composition": { "policy": "max", "tier": 0, "lifecycle": "ATTACH", "ttl": 3 }
            },
            "main.PctMod": {
              "subject": { "target": { "kind": "Attribute", "key": "Hero.atk" } },
              "meaning": { "kind": "MODIFY" },
              "composition": {
                "policy": "override", "tier": 5, "tie_break": "error", "rank": 1,
                "higher_than": ["NoSuchRule"]
              }
            },
            "main.NoSuchDecl": {
              "meaning": { "kind": "DERIVE" },
              "composition": { "policy": "union" }
            }
          }
        }
        """.trimIndent()
        configureJson("p/annotations.json", bad)
        val codes = myFixture.doHighlighting()
            .filter { it.severity == HighlightSeverity.ERROR }
            .mapNotNull { Regex("""\[(E_[A-Z0-9_]+)\]""").find(it.description.orEmpty())?.groupValues?.get(1) }
            .toSet()
        for (code in listOf(
            "E_POLICY_CONFLICT", "E_STACKING_CONFLICT", "E_LIFECYCLE_INVALID",
            "E_OVERRIDE_TIE", "E_SEM_UNDEFINED"
        )) {
            assertTrue("expected $code in $codes", codes.contains(code))
        }
    }

    fun testRuleChecksPureApiDetectsTierCycle() {
        myFixture.addFileToProject("p/system.chalk", patternFile("attribute", "system.chalk"))
        myFixture.addFileToProject("p/content.chalkc", patternFile("attribute", "content.chalkc"))
        val json = configureJson("p/annotations.json", patternFile("attribute", "annotations.json"))
            as com.intellij.json.psi.JsonFile
        val decls = AnnotationsSupport.ruleDecls(AnnotationsSupport.chalkFilesNear(json))
        assertTrue("should resolve declarations from adjacent .chalk", decls.size >= 4)
        assertEquals("main", AnnotationsSupport.pageNameOf(AnnotationsSupport.chalkFilesNear(json).first()))
        assertNotNull(AnnotationsSupport.resolveDecl("main.EffectiveAtk", decls))
        assertNotNull(AnnotationsSupport.resolveDecl("EffectiveAtk", decls))
        assertNull(AnnotationsSupport.resolveDecl("main.DoesNotExist", decls))
        val rules = AnnotationsSupport.rulesObject(json)!!
        assertTrue(RuleChecks.check(json.topLevelValue as com.intellij.json.psi.JsonObject, rules, decls).isEmpty())
    }

    // ------------------------------------------------------------------ JSON -> CHALK 引用

    fun testReferenceFromRuleKeyToChalkDeclaration() {
        myFixture.addFileToProject("p/system.chalk", "MODULE main\nRULE EffectiveAtk(hero, atk) { Hero(hero, atk) }\n")
        configureJson(
            "p/annotations.json",
            """
            {
              "rules": {
                "main.Effective<caret>Atk": {
                  "meaning": { "kind": "DERIVE" },
                  "composition": { "policy": "union" }
                }
              }
            }
            """.trimIndent()
        )
        val target = myFixture.getReferenceAtCaretPosition()?.resolve()
        assertNotNull("rules key should resolve to .chalk RULE declaration", target)
        assertEquals("system.chalk", target!!.containingFile.name)
    }

    // ------------------------------------------------------------------ CLI 校验动作

    fun testCliValidatorParsesOutputAndBuildsArgs() {
        val good = CliValidator.parseOutput(
            "valid: true\ntables: static=1, save=1; rules=3/3; constraints=0; operations=2; commands=2; strata=1\ncontentPack: demo v1\n"
        )
        assertTrue(good.valid)
        assertTrue(good.diagnostics.isEmpty())

        val bad = CliValidator.parseOutput(
            "ERROR E_SEM_UNDEFINED: unknown table\n" +
                "  [error] E_SEM_UNDEFINED: 未声明的表 Hero @ system.chalk:12:7\n" +
                "  [warning] E_WARN: 提示 @ content.chalkc:3:1\n"
        )
        assertFalse(bad.valid)
        assertEquals(2, bad.diagnostics.size)
        assertEquals("E_SEM_UNDEFINED", bad.diagnostics[0].code)
        assertEquals("system.chalk", bad.diagnostics[0].file)
        assertEquals(12, bad.diagnostics[0].line)
        assertEquals(7, bad.diagnostics[0].col)

        val req = CliValidator.ValidateRequest(
            repoRoot, "node",
            File(repoRoot, "prototypes/rule-model/patterns/attribute/system.chalk"),
            File(repoRoot, "prototypes/rule-model/patterns/attribute/content.chalkc")
        )
        val args = CliValidator.buildArgs(req)
        assertEquals("validate", args[2])
        assertTrue(args.contains("--system"))
        assertTrue(args.contains("--content"))
        assertTrue(args.contains("--root"))
    }

    fun testCliValidatorEndToEndOnPatternModel() {
        val patternDir = File(repoRoot, "prototypes/rule-model/patterns/attribute")
        val node = CliValidator.findNode()
        assertNotNull("node should be on PATH", node)
        val req = CliValidator.ValidateRequest(
            repoRoot, node!!,
            File(patternDir, "system.chalk"),
            File(patternDir, "content.chalkc")
        )
        val result = CliValidator.run(req)
        assertTrue("expected valid CLI result, got: ${result.output}", result.valid)
        assertTrue(result.output.contains("valid: true"))
    }

    // ------------------------------------------------------ 回归：真实 battle 样例 0 诊断

    /**
     * 锁定 3 类编辑器误报不再出现：
     * 1) 规则体内中间变量赋值 `raw = expr`（raw 非规则头变量）曾误判「变量未绑定」；
     * 2) `NOT EXISTS Pred(...)` 曾被 parseComparison 的 NOT IN 分支误吞；
     * 3) COMMAND `-> Op(a, b, c)` 的参数计数曾把空白当实参（4 报成 7）。
     */
    fun testAnnotatorPassesOnBattleSample() {
        val sys = File(repoRoot, "examples/battle/system.chalk").readText(Charsets.UTF_8)
        val vf = myFixture.addFileToProject("battle/system.chalk", sys).virtualFile
        myFixture.configureFromExistingVirtualFile(vf)
        val errors = myFixture.doHighlighting().filter { it.severity == HighlightSeverity.ERROR }
        assertTrue(
            "examples/battle/system.chalk 应无 ERROR 诊断，实际: ${errors.map { it.description }}",
            errors.isEmpty()
        )
    }
}
