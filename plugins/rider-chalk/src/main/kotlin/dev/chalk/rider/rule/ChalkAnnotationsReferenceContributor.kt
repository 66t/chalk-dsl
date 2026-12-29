package dev.chalk.rider.rule

import com.intellij.json.psi.JsonArray
import com.intellij.json.psi.JsonFile
import com.intellij.json.psi.JsonObject
import com.intellij.json.psi.JsonProperty
import com.intellij.json.psi.JsonStringLiteral
import com.intellij.openapi.util.TextRange
import com.intellij.patterns.PlatformPatterns
import com.intellij.psi.ElementManipulators
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiReference
import com.intellij.psi.PsiReferenceBase
import com.intellij.psi.PsiReferenceContributor
import com.intellij.psi.PsiReferenceProvider
import com.intellij.psi.PsiReferenceRegistrar
import com.intellij.util.ProcessingContext

/**
 * `annotations.json` 到 `.chalk` 规则声明的引用：
 *
 * - `rules` 对象下的属性名（`"main.EffectiveAtk"`）→ 同目录 `.chalk` 中对应 RULE/VIEW/CONSTRAINT/OPERATION/TABLE 声明；
 * - `composition.higher_than` 的字符串值（或数组元素）→ 同一 `rules` 对象中该规则键（缺省按当前规则 page 补全），
 *   若键不存在则回退到 `.chalk` 声明。
 *
 * 仅在同名文件 `annotations.json` 上生效；引用为软引用，重命名 `.chalk` 声明时同步改写 JSON 字符串内容。
 */
class ChalkAnnotationsReferenceContributor : PsiReferenceContributor() {
    override fun registerReferenceProviders(registrar: PsiReferenceRegistrar) {
        registrar.registerReferenceProvider(
            PlatformPatterns.psiElement(JsonStringLiteral::class.java),
            object : PsiReferenceProvider() {
                override fun getReferencesByElement(element: PsiElement, context: ProcessingContext): Array<PsiReference> {
                    val literal = element as? JsonStringLiteral ?: return emptyArray()
                    val file = literal.containingFile as? JsonFile ?: return emptyArray()
                    if (!AnnotationsSupport.isAnnotationsFile(file)) return emptyArray()
                    if (literal.textLength < 2) return emptyArray()
                    val target = resolveTarget(literal, file) ?: return emptyArray()
                    val range = TextRange(1, literal.textLength - 1)
                    return arrayOf(JsonRuleReference(literal, range, target))
                }
            }
        )
    }

    internal data class RefTarget(
        val element: PsiElement,
        val renameTo: (String) -> String
    )

    internal fun resolveTarget(literal: JsonStringLiteral, file: JsonFile): RefTarget? {
        val decls = AnnotationsSupport.ruleDecls(AnnotationsSupport.chalkFilesNear(file))
        val prop = literal.parent as? JsonProperty

        if (prop != null && prop.nameElement === literal) {
            return resolveRuleKey(literal, prop, decls)
        }
        return resolveHigherThan(literal, file, decls)
    }

    /** `rules` 对象的属性名 → `.chalk` 声明。 */
    private fun resolveRuleKey(
        literal: JsonStringLiteral,
        prop: JsonProperty,
        decls: List<RuleDecl>
    ): RefTarget? {
        val rulesObj = prop.parent as? JsonObject ?: return null
        val rulesProp = rulesObj.parent as? JsonProperty ?: return null
        if (rulesProp.name != "rules" || rulesProp.value !== rulesObj) return null

        val key = literal.value
        val decl = AnnotationsSupport.resolveDecl(key, decls) ?: return null
        val (page, _) = AnnotationsSupport.parseKey(key)
        return RefTarget(decl.element) { newName ->
            if (page != null) "$page.$newName" else newName
        }
    }

    /** `higher_than` 的字符串值 / 数组元素 → 同 `rules` 对象中的规则键（或 `.chalk` 声明）。 */
    private fun resolveHigherThan(
        literal: JsonStringLiteral,
        file: JsonFile,
        decls: List<RuleDecl>
    ): RefTarget? {
        val owner = higherThanOwner(literal) ?: return null
        val ref = literal.value
        if (ref.isEmpty()) return null

        val (rulePage, _) = AnnotationsSupport.parseKey(owner.ruleKey)
        val qualified = if (ref.contains('.')) ref else if (rulePage != null) "$rulePage.$ref" else ref

        // 优先指向同一 rules 对象里被引用规则的键名
        val jsonTarget = owner.rulesObj.findProperty(qualified)?.nameElement
            ?: owner.rulesObj.findProperty(ref)?.nameElement
        val target: PsiElement = jsonTarget
            ?: AnnotationsSupport.resolveDecl(qualified, decls)?.element
            ?: return null

        val refQualified = ref.contains('.')
        return RefTarget(target) { newName ->
            if (refQualified) newName else newName.substringAfterLast('.')
        }
    }

    private data class HigherThanOwner(val ruleKey: String, val rulesObj: JsonObject)

    private fun higherThanOwner(literal: JsonStringLiteral): HigherThanOwner? {
        val parent = literal.parent
        val hhProp: JsonProperty = when (parent) {
            is JsonProperty -> parent
            is JsonArray -> parent.parent as? JsonProperty ?: return null
            else -> return null
        }
        if (hhProp.name != "higher_than") return null
        // higher_than 位于 composition 对象内
        val compObj = hhProp.parent as? JsonObject ?: return null
        val compProp = compObj.parent as? JsonProperty ?: return null
        if (compProp.name != "composition" || compProp.value !== compObj) return null
        // 规则条目：rules.<ruleKey> = {..., "composition": {...}}
        val ruleObj = compProp.parent as? JsonObject ?: return null
        val ruleProp = ruleObj.parent as? JsonProperty ?: return null
        val rulesObj = ruleProp.parent as? JsonObject ?: return null
        val rulesProp = rulesObj.parent as? JsonProperty ?: return null
        if (rulesProp.name != "rules" || rulesProp.value !== rulesObj) return null
        val ruleKey = ruleProp.name ?: return null
        return HigherThanOwner(ruleKey, rulesObj)
    }

    internal class JsonRuleReference(
        element: PsiElement,
        rangeInElement: TextRange,
        private val target: RefTarget
    ) : PsiReferenceBase<PsiElement>(element, rangeInElement, true) {

        override fun resolve(): PsiElement = target.element

        override fun handleElementRename(newElementName: String): PsiElement {
            val newText = target.renameTo(newElementName)
            return ElementManipulators.handleContentChange(element, rangeInElement, newText)
        }

        override fun getVariants(): Array<Any> = emptyArray()
    }
}
