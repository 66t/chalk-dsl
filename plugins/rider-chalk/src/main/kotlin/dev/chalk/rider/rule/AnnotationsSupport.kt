package dev.chalk.rider.rule

import com.intellij.json.psi.JsonFile
import com.intellij.json.psi.JsonObject
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiManager
import dev.chalk.rider.parser.ChalkElementTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl
import dev.chalk.rider.resolve.ChalkResolve.namedDeclarations
import dev.chalk.rider.resolve.ChalkResolve.topLevelDeclarations

/** 一条可在 `annotations.json` 中被标注的声明（RULE / VIEW / CONSTRAINT / OPERATION，或 TABLE 事实）。 */
data class RuleDecl(
    val name: String,
    val declType: String,
    val page: String,
    val element: ChalkNamedElementImpl
)

/**
 * 0.2 规则标注（L1 sidecar `annotations.json`）的定位与公共辅助。
 *
 * 约定（见 `prototypes/rule-model/patterns/README.md`）：
 * - 标注文件与 `.chalk` 模型位于同一目录，文件名 `annotations.json`；
 * - `rules` 的键形如 `main.<规则名>`（`<page>.<name>`）；本插件按「同目录 `.chalk` 文件中的
 *   规则/表声明名」解析，不执行 CLI，也不落盘任何结构。
 */
object AnnotationsSupport {
    private val DECL_TYPES = mapOf(
        ChalkElementTypes.RULE_DECL to "RULE",
        ChalkElementTypes.VIEW_DECL to "VIEW",
        ChalkElementTypes.CONSTRAINT_DECL to "CONSTRAINT",
        ChalkElementTypes.OPERATION_DECL to "OPERATION",
        ChalkElementTypes.TABLE_DECL to "TABLE"
    )

    fun isAnnotationsFile(file: PsiFile): Boolean =
        file.name.equals(RuleModel.ANNOTATIONS_FILE_NAME, ignoreCase = true)

    /** 同目录的 `.chalk` 模型文件（按文件名排序，`system.chalk` 优先）。 */
    fun chalkFilesNear(file: PsiFile): List<ChalkFile> {
        val vf = file.originalFile.virtualFile ?: return emptyList()
        val dir = vf.parent ?: return emptyList()
        val pm = PsiManager.getInstance(file.project)
        return dir.children
            .filter { !it.isDirectory && it.extension.equals("chalk", ignoreCase = true) }
            .sortedBy { if (it.name.equals("system.chalk", ignoreCase = true)) 0 else 1 }
            .mapNotNull { pm.findFile(it) as? ChalkFile }
    }

    /** 文件所属规则页名：`MODULE <name>`，缺省 `main`。 */
    fun pageNameOf(file: ChalkFile): String {
        val module = topLevelDeclarations(file).firstOrNull { it.node.elementType == ChalkElementTypes.MODULE_DECL }
        return module?.name ?: "main"
    }

    /** 同目录 `.chalk` 中可被标注的声明清单（按源码顺序）。 */
    fun ruleDecls(files: List<ChalkFile>): List<RuleDecl> {
        val out = ArrayList<RuleDecl>()
        for (f in files) {
            val page = pageNameOf(f)
            for (el in namedDeclarations(f)) {
                if (el.parent !is ChalkFile) continue
                val type = DECL_TYPES[el.node.elementType] ?: continue
                val name = el.name ?: continue
                out.add(RuleDecl(name, type, page, el))
            }
        }
        return out
    }

    fun parseKey(key: String): Pair<String?, String> {
        val idx = key.lastIndexOf('.')
        return if (idx > 0 && idx < key.length - 1) Pair(key.substring(0, idx), key.substring(idx + 1)) else Pair(null, key)
    }

    /** 解析 `rules` 键（`main.<name>` 或 `<name>`）到声明：优先匹配页名，否则按唯一名字回退。 */
    fun resolveDecl(key: String, decls: List<RuleDecl>): RuleDecl? {
        val (page, name) = parseKey(key)
        val named = decls.filter { it.name == name }
        if (named.isEmpty()) return null
        if (page != null) named.firstOrNull { it.page == page }?.let { return it }
        return named.firstOrNull()
    }

    fun rulesObject(jsonFile: JsonFile): JsonObject? =
        (jsonFile.topLevelValue as? JsonObject)?.findProperty("rules")?.value as? JsonObject

    fun ruleKeySuggestions(jsonFile: JsonFile): List<String> {
        val decls = ruleDecls(chalkFilesNear(jsonFile))
        return decls.map { "${it.page}.${it.name}" }.distinct()
    }

    /** 测试/补全用：按项目与虚拟目录定位同目录 `.chalk`。 */
    fun chalkFilesIn(project: Project, file: PsiFile): List<ChalkFile> = chalkFilesNear(file)
}
