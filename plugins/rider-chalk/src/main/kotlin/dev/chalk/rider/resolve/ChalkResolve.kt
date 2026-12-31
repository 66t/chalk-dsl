package dev.chalk.rider.resolve

import com.intellij.lang.ASTNode
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiManager
import com.intellij.psi.util.PsiTreeUtil
import com.intellij.psi.util.elementType
import com.intellij.psi.tree.IElementType
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl

/** 一次 TABLE_REF 的解析信息：来源表名（派生表为空）与别名。 */
data class TableRefInfo(
    val tableRef: PsiElement,
    val tableNameLeaf: PsiElement?,
    val aliasLeaf: PsiElement?
) {
    val isDerived: Boolean get() = tableNameLeaf == null
    val effectiveName: String? get() = (aliasLeaf ?: tableNameLeaf)?.text
}

/**
 * CHALK 符号与作用域解析（编辑器侧，源级 PSI 遍历，不依赖运行时）。
 *
 * 可见性规则与规范一致（MOD-07/MOD-08）：
 * - 系统模型（.chalk）：普通声明仅本文件可见；模板可引用本文件与 IMPORT 文件中的模板。
 * - 内容包（.chalkc）：表名与枚举值解析到同目录 `.chalk` 模型（优先 `system.chalk`）。
 */
object ChalkResolve {
    val RELATION_TYPES: Set<IElementType> = setOf(
        ChalkElementTypes.TABLE_DECL, ChalkElementTypes.RULE_DECL, ChalkElementTypes.VIEW_DECL
    )

    // ------------------------------------------------------------ AST helpers

    fun PsiElement.directChildren(): List<PsiElement> {
        val out = ArrayList<PsiElement>()
        var c = node?.firstChildNode
        while (c != null) {
            out.add(c.psi)
            c = c.treeNext
        }
        return out
    }

    fun PsiElement.directChildOfType(type: IElementType): PsiElement? {
        var c = node?.firstChildNode
        while (c != null) {
            if (c.elementType == type) return c.psi
            c = c.treeNext
        }
        return null
    }

    fun PsiElement.directChildIds(): List<PsiElement> =
        directChildren().filter { it.node?.elementType == ChalkTokenTypes.IDENTIFIER }

    fun PsiElement.directChildParams(): List<PsiElement> =
        directChildren().filter { it.node?.elementType == ChalkTokenTypes.PARAM }

    fun PsiElement.descendantsOfType(type: IElementType): List<PsiElement> {
        val out = ArrayList<PsiElement>()
        fun walk(node: ASTNode) {
            var c = node.firstChildNode
            while (c != null) {
                if (c.elementType == type) out.add(c.psi)
                walk(c)
                c = c.treeNext
            }
        }
        node?.let { walk(it) }
        return out
    }

    fun PsiElement.descendantLeaves(type: IElementType): List<PsiElement> {
        val out = ArrayList<PsiElement>()
        fun walk(node: ASTNode) {
            var c = node.firstChildNode
            while (c != null) {
                if (c.firstChildNode == null) {
                    if (c.elementType == type) out.add(c.psi)
                } else {
                    walk(c)
                }
                c = c.treeNext
            }
        }
        node?.let { walk(it) }
        return out
    }

    fun PsiElement.ancestors(): Sequence<PsiElement> = generateSequence(parent) { it.parent }

    fun PsiElement.nearestAncestor(type: IElementType): PsiElement? =
        ancestors().firstOrNull { it.node?.elementType == type }

    fun PsiElement.chalkFile(): ChalkFile? = containingFile as? ChalkFile

    // ------------------------------------------------------------ files & symbols

    private fun resolveRelative(dir: VirtualFile, relPath: String): VirtualFile? {
        var cur: VirtualFile? = dir
        val normalized = relPath.replace('\\', '/')
        for (seg in normalized.split('/')) {
            if (seg.isEmpty() || seg == ".") continue
            if (seg == "..") {
                cur = cur?.parent ?: return null
            } else {
                cur = cur?.findChild(seg) ?: return null
            }
        }
        return cur
    }

    /** 内容包对应的同目录模型文件（`.chalk`，优先 `system.chalk`）。 */
    fun contentModelFiles(file: ChalkFile): List<ChalkFile> {
        val vf = file.originalFile.virtualFile ?: return emptyList()
        val dir = vf.parent ?: return emptyList()
        val candidates = dir.children
            .filter { !it.isDirectory && it.extension.equals("chalk", ignoreCase = true) }
            .sortedBy { if (it.name.equals("system.chalk", ignoreCase = true)) 0 else 1 }
        val pm = PsiManager.getInstance(file.project)
        return candidates.mapNotNull { pm.findFile(it) as? ChalkFile }.filter { it != file }
    }

    /** 系统文件自身 + 递归 IMPORT 的文件（用于模板解析）。 */
    fun templateFiles(file: ChalkFile): List<ChalkFile> {
        if (file.isContentPack()) return contentModelFiles(file) + file
        val result = ArrayList<ChalkFile>()
        val visited = HashSet<String>()
        fun visit(f: ChalkFile, depth: Int) {
            val key = f.originalFile.virtualFile?.path ?: ("mem:" + System.identityHashCode(f))
            if (!visited.add(key) || depth > 16) return
            result.add(f)
            val vf = f.originalFile.virtualFile ?: return
            val dir = vf.parent ?: return
            val pm = PsiManager.getInstance(f.project)
            for (imp in f.descendantsOfType(ChalkElementTypes.IMPORT_DECL)) {
                val str = imp.directChildOfType(ChalkTokenTypes.STRING) ?: continue
                val rel = unquote(str.text)
                val target = resolveRelative(dir, rel) ?: continue
                if (target.isDirectory) continue
                val targetFile = pm.findFile(target) as? ChalkFile ?: continue
                visit(targetFile, depth + 1)
            }
        }
        visit(file, 0)
        return result
    }

    fun unquote(text: String): String {
        if (text.length < 2 || !text.startsWith("\"") || !text.endsWith("\"")) return text
        val sb = StringBuilder()
        var i = 1
        while (i < text.length - 1) {
            val c = text[i]
            if (c == '\\' && i + 1 < text.length - 1) {
                when (val n = text[i + 1]) {
                    '"' -> sb.append('"')
                    '\\' -> sb.append('\\')
                    'n' -> sb.append('\n')
                    't' -> sb.append('\t')
                    else -> sb.append(n)
                }
                i += 2
            } else {
                sb.append(c)
                i++
            }
        }
        return sb.toString()
    }

    fun namedDeclarations(file: ChalkFile): List<ChalkNamedElementImpl> =
        PsiTreeUtil.findChildrenOfType(file, ChalkNamedElementImpl::class.java).sortedBy { it.textOffset }

    fun topLevelDeclarations(file: ChalkFile): List<ChalkNamedElementImpl> =
        namedDeclarations(file).filter { it.parent is ChalkFile }

    private fun modelFilesForLookup(file: ChalkFile): List<ChalkFile> =
        if (file.isContentPack()) contentModelFiles(file) + file else listOf(file)

    fun findRelation(file: ChalkFile, name: String): ChalkNamedElementImpl? {
        for (f in modelFilesForLookup(file)) {
            namedDeclarations(f).firstOrNull { it.elementType in RELATION_TYPES && it.name == name }?.let { return it }
        }
        return null
    }

    /** 0.4（S-12）上下文关键字 `MACRO Name($p) = { … }`：宏名是上下文词后的标识符，单独按文本识别。 */
    fun isMacroDeclared(file: ChalkFile, name: String): Boolean {
        for (f in modelFilesForLookup(file)) {
            if (MACRO_DECL_RE.findAll(f.text).any { it.groupValues[1] == name }) return true
        }
        return false
    }

    private val MACRO_DECL_RE = Regex("""(?m)^\s*MACRO\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(""")

    fun findTable(file: ChalkFile, name: String): ChalkNamedElementImpl? {
        for (f in modelFilesForLookup(file)) {
            namedDeclarations(f).firstOrNull { it.elementType == ChalkElementTypes.TABLE_DECL && it.name == name }?.let { return it }
        }
        return null
    }

    fun findType(file: ChalkFile, name: String): ChalkNamedElementImpl? =
        namedDeclarations(file).firstOrNull {
            (it.elementType == ChalkElementTypes.TYPE_DECL || it.elementType == ChalkElementTypes.ENUM_DECL) && it.name == name
        }

    fun findEnumValue(file: ChalkFile, rawName: String): ChalkNamedElementImpl? {
        val name = rawName.removePrefix("@")
        for (f in modelFilesForLookup(file)) {
            namedDeclarations(f).firstOrNull { it.elementType == ChalkElementTypes.ENUM_VALUE && it.name == name }?.let { return it }
        }
        return null
    }

    fun findTemplate(file: ChalkFile, name: String): ChalkNamedElementImpl? {
        for (f in templateFiles(file)) {
            namedDeclarations(f).firstOrNull { it.elementType == ChalkElementTypes.TEMPLATE_DECL && it.name == name }?.let { return it }
        }
        return null
    }

    fun findOperation(file: ChalkFile, name: String): ChalkNamedElementImpl? =
        namedDeclarations(file).firstOrNull { it.elementType == ChalkElementTypes.OPERATION_DECL && it.name == name }

    fun findModule(file: ChalkFile): ChalkNamedElementImpl? =
        topLevelDeclarations(file).firstOrNull { it.elementType == ChalkElementTypes.MODULE_DECL }

    // ------------------------------------------------------------ tables / columns

    fun tableColumns(tableDecl: PsiElement): List<ChalkNamedElementImpl> =
        PsiTreeUtil.findChildrenOfType(tableDecl, ChalkNamedElementImpl::class.java)
            .filter { it.elementType == ChalkElementTypes.COLUMN_DECL }
            .sortedBy { it.textOffset }

    fun findColumn(tableDecl: PsiElement, name: String): ChalkNamedElementImpl? =
        tableColumns(tableDecl).firstOrNull { it.name == name }

    fun keyColumns(tableDecl: PsiElement): Set<String> {
        val result = HashSet<String>()
        for (col in tableColumns(tableDecl)) {
            val hasPrimary = col.directChildren().any {
                it.node?.elementType == ChalkTokenTypes.KEYWORD && it.text == "PRIMARY"
            }
            if (hasPrimary) result.add(col.name ?: "")
        }
        for (key in tableDecl.descendantsOfType(ChalkElementTypes.KEY_CLAUSE)) {
            for (id in key.directChildIds()) result.add(id.text)
        }
        return result
    }

    // ------------------------------------------------------------ template params

    fun findTemplateParam(template: PsiElement, rawName: String): PsiElement? {
        val list = template.directChildOfType(ChalkElementTypes.TEMPLATE_PARAM_LIST) ?: return null
        return list.descendantLeaves(ChalkTokenTypes.PARAM).firstOrNull { it.text == rawName }
    }

    fun templateParamCount(template: PsiElement): Int {
        val list = template.directChildOfType(ChalkElementTypes.TEMPLATE_PARAM_LIST) ?: return 0
        return list.descendantLeaves(ChalkTokenTypes.PARAM).size
    }

    fun enclosingTemplate(element: PsiElement): ChalkNamedElementImpl? {
        var cur: PsiElement? = element.parent
        while (cur != null && cur !is ChalkFile) {
            if (cur is ChalkNamedElementImpl && cur.elementType == ChalkElementTypes.TEMPLATE_DECL) return cur
            cur = cur.parent
        }
        return null
    }

    // ------------------------------------------------------------ operations / commands

    fun paramsOf(scope: PsiElement): List<ChalkNamedElementImpl> {
        val list = scope.directChildOfType(ChalkElementTypes.PARAM_LIST) ?: return emptyList()
        return PsiTreeUtil.findChildrenOfType(list, ChalkNamedElementImpl::class.java)
            .filter { it.elementType == ChalkElementTypes.PARAM }
            .sortedBy { it.textOffset }
    }

    // ------------------------------------------------------------ local variables

    /** 最近的变量作用域（规则/约束/操作/命令）。 */
    fun varScope(leaf: PsiElement): ChalkNamedElementImpl? {
        var cur: PsiElement? = leaf.parent
        while (cur != null && cur !is ChalkFile) {
            if (cur is ChalkNamedElementImpl) {
                when (cur.elementType) {
                    ChalkElementTypes.RULE_DECL, ChalkElementTypes.CONSTRAINT_DECL,
                    ChalkElementTypes.OPERATION_DECL, ChalkElementTypes.COMMAND_DECL -> return cur
                    ChalkElementTypes.TABLE_DECL, ChalkElementTypes.VIEW_DECL, ChalkElementTypes.TEMPLATE_DECL,
                    ChalkElementTypes.TYPE_DECL, ChalkElementTypes.ENUM_DECL -> return null
                }
            }
            cur = cur.parent
        }
        return null
    }

    /** 作用域内可作为变量定义出现的名字（用于未绑定变量检查）。 */
    fun localDefinitionNames(scope: ChalkNamedElementImpl): Set<String> {
        val names = HashSet<String>()
        for (p in paramsOf(scope)) p.name?.let { names.add(it) }
        if (scope.elementType == ChalkElementTypes.RULE_DECL) {
            val head = scope.directChildOfType(ChalkElementTypes.RULE_HEAD_ARGS)
            if (head != null) for (id in head.directChildIds()) names.add(id.text)
        }
        for (binding in scope.descendantsOfType(ChalkElementTypes.BINDING)) {
            binding.directChildIds().firstOrNull()?.let { names.add(it.text) }
        }
        // 规则/约束/操作目标里的赋值 `x = expr` 左侧定义 x。
        // 注意：PSI 直接子节点中包含空白/注释（如 [VAR_REF, 空白, EQ, 空白, …]）。空白叶子在 AST 中
        // 被规范化为平台标准 `TokenType.WHITE_SPACE`（并非 ChalkTokenTypes.WHITESPACE），必须用 PSI
        // 类型 PsiWhiteSpace / PsiComment 过滤，否则 `d[1]` 恒为空白而匹配不到 EQ，导致中间变量（如 raw）被误判未绑定。
        for (bin in scope.descendantsOfType(ChalkElementTypes.BINARY_EXPR)) {
            val d = bin.directChildren().filter {
                it !is com.intellij.psi.PsiWhiteSpace && it !is com.intellij.psi.PsiComment
            }
            if (d.size >= 2 && d[0].node?.elementType == ChalkElementTypes.VAR_REF &&
                d[1].node?.elementType == ChalkTokenTypes.EQ
            ) {
                names.add(d[0].text)
            }
        }
        // 谓词原子（非内置函数的 CALL_EXPR）的参数变量由原子绑定
        for (call in scope.descendantsOfType(ChalkElementTypes.CALL_EXPR)) {
            val first = call.directChildren().firstOrNull() ?: continue
            val name = first.text.removePrefix("$")
            if (first.node?.elementType == ChalkTokenTypes.PARAM) continue
            if (name in ChalkTokenTypes.BUILTIN_FUNCTIONS) continue
            for (v in call.descendantsOfType(ChalkElementTypes.VAR_REF)) names.add(v.text)
        }
        names.remove("_")
        return names
    }

    /**
     * 解析局部变量引用：优先同作用域的形参（PARAM 命名元素），
     * 否则返回该名字在本作用域内最早的出现位置（规则头实参 / WHERE 绑定左值 / 原子实参）。
     * 名字不是作用域内的定义时返回 null。
     */
    fun findLocalVariable(leaf: PsiElement, name: String): PsiElement? {
        if (name == "_") return null
        val scope = varScope(leaf) ?: return null
        val defs = localDefinitionNames(scope)
        if (name !in defs) return null
        if (scope.elementType == ChalkElementTypes.OPERATION_DECL || scope.elementType == ChalkElementTypes.COMMAND_DECL) {
            paramsOf(scope).firstOrNull { it.name == name }?.let { return it }
        }
        val candidates = ArrayList<PsiElement>()
        if (scope.elementType == ChalkElementTypes.RULE_DECL) {
            val head = scope.directChildOfType(ChalkElementTypes.RULE_HEAD_ARGS)
            if (head != null) candidates.addAll(head.directChildIds().filter { it.text == name })
        }
        for (binding in scope.descendantsOfType(ChalkElementTypes.BINDING)) {
            binding.directChildIds().firstOrNull { it.text == name }?.let { candidates.add(it) }
        }
        for (v in scope.descendantsOfType(ChalkElementTypes.VAR_REF)) {
            if (v.text == name) {
                v.directChildIds().firstOrNull()?.let { candidates.add(it) }
            }
        }
        return candidates.minByOrNull { it.textOffset }
    }

    // ------------------------------------------------------------ queries / columns

    fun tableRefInfo(tableRef: PsiElement): TableRefInfo {
        val children = tableRef.directChildren()
        val ids = children.filter { it.node?.elementType == ChalkTokenTypes.IDENTIFIER || it.node?.elementType == ChalkTokenTypes.PARAM }
        if (children.any { it.node?.elementType == ChalkElementTypes.QUERY }) {
            // 派生表：`(SELECT ...) alias`
            return TableRefInfo(tableRef, null, ids.firstOrNull())
        }
        val table = ids.getOrNull(0)
        val alias = ids.getOrNull(1)
        return TableRefInfo(tableRef, table, alias)
    }

    fun enclosingQuery(element: PsiElement): PsiElement? =
        element.ancestors().firstOrNull { it.node?.elementType == ChalkElementTypes.QUERY }

    /** 当前查询（不含嵌套子查询内部）直接引用的表。 */
    fun queryTableRefs(query: PsiElement): List<TableRefInfo> {
        val result = ArrayList<TableRefInfo>()
        for (tr in query.descendantsOfType(ChalkElementTypes.TABLE_REF)) {
            var p: PsiElement? = tr.parent
            var nearestQuery: PsiElement? = null
            while (p != null) {
                if (p.node?.elementType == ChalkElementTypes.QUERY) {
                    nearestQuery = p
                    break
                }
                p = p.parent
            }
            if (nearestQuery == query) result.add(tableRefInfo(tr))
        }
        return result
    }

    /** 从内到外的查询作用域（支持相关子查询）。 */
    fun queryScopes(element: PsiElement): List<PsiElement> {
        val out = ArrayList<PsiElement>()
        var q = enclosingQuery(element)
        var guard = 0
        while (q != null && guard++ < 16) {
            out.add(q)
            q = enclosingQuery(q)
        }
        return out
    }

    fun tableDeclOfRef(info: TableRefInfo, file: ChalkFile): ChalkNamedElementImpl? {
        if (info.isDerived) return null
        val name = info.tableNameLeaf?.text ?: return null
        val rel = findRelation(file, name) ?: return null
        return if (rel.elementType == ChalkElementTypes.TABLE_DECL) rel else null
    }

    /** 解析查询中 `name` 作为限定符（别名或表名）的来源。返回 (跳转目标, 对应表声明或 null)。 */
    fun resolveQualifier(element: PsiElement, name: String, file: ChalkFile): Pair<PsiElement?, ChalkNamedElementImpl?> {
        for (q in queryScopes(element)) {
            for (info in queryTableRefs(q)) {
                val alias = info.aliasLeaf
                if (alias != null && alias.text == name) {
                    val tableDecl = tableDeclOfRef(info, file)
                    return Pair(alias, tableDecl)
                }
                if (alias == null) {
                    val tableLeaf = info.tableNameLeaf
                    if (tableLeaf != null && tableLeaf.text == name) {
                        val rel = findRelation(file, name)
                        val tableDecl = rel?.takeIf { it.elementType == ChalkElementTypes.TABLE_DECL }
                        return Pair(rel, tableDecl)
                    }
                }
            }
        }
        // 非查询上下文（如规则表达式）里按表名解析
        val table = findTable(file, name)
        if (table != null) return Pair(table, table)
        val rel = findRelation(file, name)
        return Pair(rel, null)
    }

    /** 解析裸列名：在当前查询作用域所有表中查找唯一匹配的列。 */
    fun resolveBareColumn(element: PsiElement, name: String, file: ChalkFile): ChalkNamedElementImpl? {
        for (q in queryScopes(element)) {
            val matches = ArrayList<ChalkNamedElementImpl>()
            for (info in queryTableRefs(q)) {
                val tableDecl = tableDeclOfRef(info, file) ?: continue
                findColumn(tableDecl, name)?.let { matches.add(it) }
            }
            if (matches.size == 1) return matches[0]
            if (matches.size > 1) return matches.first()
        }
        return null
    }

    /** 解析限定列 `qualifier.column` 的列声明；仅当限定符指向表时返回。 */
    fun resolveQualifiedColumn(element: PsiElement, qualifier: String, column: String, file: ChalkFile): ChalkNamedElementImpl? {
        val table = resolveQualifier(element, qualifier, file).second ?: return null
        return findColumn(table, column)
    }
}
