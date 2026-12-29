package dev.chalk.rider.rule

import com.intellij.json.psi.JsonFile
import com.intellij.json.psi.JsonObject
import com.intellij.lang.annotation.AnnotationHolder
import com.intellij.lang.annotation.Annotator
import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.psi.PsiElement

/**
 * 0.2 规则标注（L1 sidecar `annotations.json`）的静态检查注解器。
 *
 * 仅在根 `JsonObject`（文件顶层值）上触发一次，调用 [RuleChecks.check]（对齐
 * `prototypes/rule-model/check.js` 的 SD-01…SD-08、SD-10、SD-12），把每条发现以
 * `[提案码] 消息` 标在对应 JSON 元素上。提案码仅作编辑器诊断，不进 0.1 规范 104 码。
 */
class ChalkAnnotationsAnnotator : Annotator {

    override fun annotate(element: PsiElement, holder: AnnotationHolder) {
        if (element !is JsonObject) return
        val file = element.containingFile as? JsonFile ?: return
        if (!AnnotationsSupport.isAnnotationsFile(file)) return
        // 只在顶层对象上跑一次（PSI 遍历会对每个 JsonObject 调用 annotate）
        if (file.topLevelValue !== element) return

        val rules = AnnotationsSupport.rulesObject(file) ?: return
        val decls = AnnotationsSupport.ruleDecls(AnnotationsSupport.chalkFilesNear(file))
        val findings = RuleChecks.check(element, rules, decls)
        for (f in findings) {
            if (f.target.textLength == 0) continue
            val text = "[${f.code}] ${f.message}"
            holder.newAnnotation(HighlightSeverity.ERROR, text)
                .range(f.target.textRange)
                .tooltip("${f.code}: ${f.message}")
                .create()
        }
    }
}
