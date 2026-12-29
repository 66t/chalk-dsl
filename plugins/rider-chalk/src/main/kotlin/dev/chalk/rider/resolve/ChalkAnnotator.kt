package dev.chalk.rider.resolve

import com.intellij.lang.annotation.AnnotationHolder
import com.intellij.lang.annotation.Annotator
import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.psi.PsiElement
import com.intellij.psi.util.elementType
import dev.chalk.rider.lexer.ChalkTokenTypes
import dev.chalk.rider.parser.ChalkElementTypes
import dev.chalk.rider.psi.ChalkFile
import dev.chalk.rider.psi.ChalkNamedElementImpl
import dev.chalk.rider.resolve.ChalkResolve.ancestors
import dev.chalk.rider.resolve.ChalkResolve.chalkFile
import dev.chalk.rider.resolve.ChalkResolve.descendantsOfType
import dev.chalk.rider.resolve.ChalkResolve.directChildIds
import dev.chalk.rider.resolve.ChalkResolve.directChildOfType
import dev.chalk.rider.resolve.ChalkResolve.directChildren
import dev.chalk.rider.resolve.ChalkResolve.namedDeclarations
import dev.chalk.rider.resolve.ChalkResolve.topLevelDeclarations

/**
 * CHALK 语义注解器：在编辑器内即时标出语法之外、可静态判定的模型错误，
 * 错误码与消息口径对齐 `src/sema/analyzer.js`（如 E_SEM_UNDEFINED / E_SEM_UNBOUND /
 * E_TYPE_UNKNOWN / E_SEM_NO_KEY / E_CONTENT_TABLE / E_CONTENT_ARITY）。
 *
 * 只做单文件（内容包看同目录模型）可确定的结构性检查，不做完整类型推导；
 * 完整的类型/分层/运行时检查仍以 CLI `validate` 或宿主 API 为准。
 */
class ChalkAnnotator : Annotator {

    override fun annotate(element: PsiElement, holder: AnnotationHolder) {
        when (element.node?.elementType) {
            ChalkElementTypes.TABLE_DECL -> checkTable(element, holder)
            ChalkElementTypes.ENUM_DECL -> checkEnum(element, holder)
            ChalkElementTypes.ENUM_VALUE -> checkEnumValue(element, holder)
            ChalkElementTypes.RULE_DECL -> checkRule(element, holder)
            ChalkElementTypes.OPERATION_DECL -> checkOperation(element, holder)
            ChalkElementTypes.COMMAND_DECL -> checkCommand(element, holder)
            ChalkElementTypes.VIEW_DECL -> checkDuplicateTopLevel(element, holder)
            ChalkElementTypes.CONSTRAINT_DECL -> checkDuplicateTopLevel(element, holder)
            ChalkElementTypes.TYPE_DECL -> checkDuplicateTopLevel(element, holder)
            ChalkElementTypes.TEMPLATE_DECL -> checkDuplicateTopLevel(element, holder)
            ChalkElementTypes.APPLY_DECL -> checkApply(element, holder)
            ChalkElementTypes.TYPE_REF -> checkTypeRef(element, holder)
            ChalkElementTypes.CALL_EXPR -> checkCall(element, holder)
            ChalkTokenTypes.ENUM_LITERAL -> checkEnumLiteral(element, holder)
            ChalkElementTypes.VAR_REF -> checkVarRef(element, holder)
            ChalkElementTypes.COLUMN_REF -> checkColumnRef(element, holder)
            ChalkElementTypes.TABLE_REF -> checkTableRef(element, holder)
            ChalkElementTypes.EFFECT_ADD, ChalkElementTypes.EFFECT_DEL, ChalkElementTypes.EFFECT_SET ->
                checkEffectTable(element, holder)
            ChalkElementTypes.COLUMN_ASSIGN -> checkColumnAssign(element, holder)
            ChalkElementTypes.CONTENT_TABLE -> checkContentTable(element, holder)
        }
    }

    // ------------------------------------------------------------ reporting

    private fun error(holder: AnnotationHolder, element: PsiElement, message: String) {
        if (element.textLength == 0) return
        holder.newAnnotation(HighlightSeverity.ERROR, message).range(element.textRange).create()
    }

    private fun nameLeafOrSelf(element: PsiElement): PsiElement =
        (element as? ChalkNamedElementImpl)?.nameLeaf() ?: element

    // ------------------------------------------------------------ declarations

    private fun checkDuplicateTopLevel(element: PsiElement, holder: AnnotationHolder) {
        element as? ChalkNamedElementImpl ?: return
        val file = element.chalkFile() ?: return
        if (element.parent !is ChalkFile) return
        val name = element.name ?: return
        val top = topLevelDeclarations(file)
        val isRule = element.node.elementType == ChalkElementTypes.RULE_DECL
        if (isRule) {
            for (other in top) {
                if (other === element || other.name != name || other.textOffset >= element.textOffset) continue
                if (other.node.elementType == ChalkElementTypes.RULE_DECL) {
                    val otherArity = ruleHeadArity(other)
                    val thisArity = ruleHeadArity(element)
                    if (otherArity != thisArity) {
                        error(holder, nameLeafOrSelf(element), "规则 $name 的头参数个数不一致（前一条 $otherArity 个，本条 $thisArity 个）")
                    }
                    return
                } else {
                    error(holder, nameLeafOrSelf(element), "顶层名称重复: $name")
                    return
                }
            }
            return
        }
        val earlier = top.firstOrNull { it !== element && it.name == name && it.textOffset < element.textOffset }
        if (earlier != null) {
            error(holder, nameLeafOrSelf(element), "顶层名称重复: $name")
        }
    }

    private fun ruleHeadArity(rule: PsiElement): Int =
        rule.directChildOfType(ChalkElementTypes.RULE_HEAD_ARGS)?.directChildIds()?.size ?: 0

    private fun checkTable(element: PsiElement, holder: AnnotationHolder) {
        checkDuplicateTopLevel(element, holder)
        val file = element.chalkFile() ?: return
        val tableName = (element as? ChalkNamedElementImpl)?.name ?: "?"
        val columns = ChalkResolve.tableColumns(element)
        val seen = HashSet<String>()
        for (col in columns) {
            val cn = col.name ?: continue
            if (!seen.add(cn)) {
                error(holder, nameLeafOrSelf(col), "表 $tableName 列重复: $cn")
            }
        }
        // 键存在性与键列存在性
        val keyClauses = element.descendantsOfType(ChalkElementTypes.KEY_CLAUSE)
        val hasPrimary = columns.any { col ->
            col.directChildren().any { it.node?.elementType == ChalkTokenTypes.KEYWORD && it.text == "PRIMARY" }
        }
        if (!hasPrimary && keyClauses.isEmpty()) {
            error(holder, nameLeafOrSelf(element), "表 $tableName 必须声明 PRIMARY KEY 或 KEY(...)")
        }
        for (key in keyClauses) {
            for (colLeaf in key.directChildIds()) {
                if (ChalkResolve.findColumn(element, colLeaf.text) == null) {
                    error(holder, colLeaf, "表 $tableName 键列不存在: ${colLeaf.text}")
                }
            }
        }
    }

    private fun checkEnum(element: PsiElement, holder: AnnotationHolder) {
        checkDuplicateTopLevel(element, holder)
        val values = element.descendantsOfType(ChalkElementTypes.ENUM_VALUE)
        if (values.isEmpty()) {
            error(holder, nameLeafOrSelf(element), "枚举 ${(element as? ChalkNamedElementImpl)?.name ?: ""} 至少需要一个值")
        }
    }

    private fun checkEnumValue(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        val name = (element as? ChalkNamedElementImpl)?.name ?: return
        val earlier = namedDeclarations(file).firstOrNull {
            it !== element && it.node.elementType == ChalkElementTypes.ENUM_VALUE && it.name == name && it.textOffset < element.textOffset
        }
        if (earlier != null) error(holder, nameLeafOrSelf(element), "枚举值全局重复: @$name")
    }

    private fun checkRule(element: PsiElement, holder: AnnotationHolder) {
        checkDuplicateTopLevel(element, holder)
        val head = element.directChildOfType(ChalkElementTypes.RULE_HEAD_ARGS) ?: return
        val seen = HashSet<String>()
        for (arg in head.directChildIds()) {
            val n = arg.text
            if (n == "_") {
                error(holder, arg, "规则头变量不得为匿名变量 _")
            } else if (!seen.add(n)) {
                error(holder, arg, "规则头变量重复: $n")
            }
        }
    }

    private fun checkOperation(element: PsiElement, holder: AnnotationHolder) {
        checkDuplicateTopLevel(element, holder)
        val seenParams = HashSet<String>()
        for (p in ChalkResolve.paramsOf(element)) {
            val n = p.name ?: continue
            if (!seenParams.add(n)) error(holder, nameLeafOrSelf(p), "参数重复: $n")
        }
        val seenBlocks = HashSet<Any>()
        for (child in element.directChildren()) {
            val t = child.node?.elementType ?: continue
            if (t == ChalkElementTypes.REQUIRES_BLOCK || t == ChalkElementTypes.WHERE_BLOCK || t == ChalkElementTypes.EFFECTS_BLOCK) {
                if (!seenBlocks.add(t)) {
                    val keyword = child.firstChild ?: child
                    val label = when (t) {
                        ChalkElementTypes.REQUIRES_BLOCK -> "REQUIRES"
                        ChalkElementTypes.WHERE_BLOCK -> "WHERE"
                        else -> "EFFECTS"
                    }
                    error(holder, keyword, "重复的 $label 块")
                }
            }
        }
    }

    private fun checkCommand(element: PsiElement, holder: AnnotationHolder) {
        checkDuplicateTopLevel(element, holder)
        val file = element.chalkFile() ?: return
        val cmdName = (element as? ChalkNamedElementImpl)?.name ?: "?"
        val seenParams = HashSet<String>()
        for (p in ChalkResolve.paramsOf(element)) {
            val n = p.name ?: continue
            if (!seenParams.add(n)) error(holder, nameLeafOrSelf(p), "命令 $cmdName 参数重复: $n")
        }
        val ids = element.directChildIds()
        val opLeaf = ids.getOrNull(1) ?: return
        val target = ChalkResolve.findOperation(file, opLeaf.text)
        if (target == null) {
            error(holder, opLeaf, "命令 $cmdName 指向未知操作 ${opLeaf.text}")
            return
        }
        val args = element.directChildOfType(ChalkElementTypes.ARG_LIST)
        if (args != null) {
            val expected = ChalkResolve.paramsOf(target).size
            val actual = argCount(args)
            if (expected != actual) {
                error(holder, args, "命令 $cmdName 映射参数个数与操作 ${opLeaf.text} 不一致（需要 $expected，实际 $actual）")
            }
        }
    }

    private fun argCount(argList: PsiElement): Int {
        // 只统计实参节点本身：括号、逗号、空白、注释都不计入。
        // 空白叶子在 AST 中是平台标准 TokenType.WHITE_SPACE（非 ChalkTokenTypes.WHITESPACE），
        // 用 PSI 类型判断最稳妥，否则 `(a, b, c)` 中的空格会被误当作实参（个数虚高）。
        return argList.children.count { child ->
            val t = child.node?.elementType
            child !is com.intellij.psi.PsiWhiteSpace && child !is com.intellij.psi.PsiComment &&
                t != ChalkTokenTypes.LPAREN && t != ChalkTokenTypes.RPAREN && t != ChalkTokenTypes.COMMA
        }
    }

    private fun checkApply(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        val nameLeaf = element.directChildIds().firstOrNull() ?: return
        val template = ChalkResolve.findTemplate(file, nameLeaf.text)
        if (template == null) {
            error(holder, nameLeaf, "未定义的模板: ${nameLeaf.text}")
            return
        }
        val expected = ChalkResolve.templateParamCount(template)
        val actual = element.descendantsOfType(ChalkElementTypes.APPLY_ARG).size
        if (expected != actual) {
            error(holder, element, "模板 ${nameLeaf.text} 需要 $expected 个实参，实际 $actual")
        }
    }

    // ------------------------------------------------------------ references

    private fun checkTypeRef(element: PsiElement, holder: AnnotationHolder) {
        val leaf = element.directChildIds().firstOrNull() ?: return
        val text = leaf.text
        if (text in ChalkTokenTypes.BUILTIN_TYPES) return
        val file = element.chalkFile() ?: return
        if (ChalkResolve.findType(file, text) == null) {
            error(holder, leaf, "未知类型: $text")
        }
    }

    private fun checkCall(element: PsiElement, holder: AnnotationHolder) {
        val first = element.directChildren().firstOrNull() ?: return
        if (first.node?.elementType == ChalkTokenTypes.PARAM) return
        val name = first.text
        if (name in ChalkTokenTypes.BUILTIN_FUNCTIONS) return
        val file = element.chalkFile() ?: return
        if (ChalkResolve.findRelation(file, name) == null) {
            error(holder, first, "未声明的表或关系: $name")
        }
    }

    private fun checkEnumLiteral(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        if (ChalkResolve.findEnumValue(file, element.text) == null) {
            error(holder, element, "未知枚举值: ${element.text}")
        }
    }

    private fun checkVarRef(element: PsiElement, holder: AnnotationHolder) {
        val leaf = element.directChildIds().firstOrNull() ?: return
        val name = leaf.text
        if (name == "_") return
        val scope = ChalkResolve.varScope(leaf) ?: return
        val defs = ChalkResolve.localDefinitionNames(scope)
        if (name !in defs) {
            error(holder, leaf, "变量未绑定: $name")
        }
    }

    private fun checkColumnRef(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        val ids = element.directChildIds()
        if (ids.size >= 2) {
            val qualifier = ids[0]
            val columnLeaf = ids[1]
            val (target, table) = ChalkResolve.resolveQualifier(qualifier, qualifier.text, file)
            if (target == null) {
                error(holder, qualifier, "未知的表或别名: ${qualifier.text}")
                return
            }
            if (table != null && ChalkResolve.findColumn(table, columnLeaf.text) == null) {
                error(holder, columnLeaf, "表 ${table.name} 不存在列: ${columnLeaf.text}")
            }
        }
        // 裸列名涉及多表/别名/视图输出列，交给 CLI validate 精确判定，编辑器不报以免误报
    }

    private fun checkTableRef(element: PsiElement, holder: AnnotationHolder) {
        val info = ChalkResolve.tableRefInfo(element)
        if (info.isDerived) return
        val leaf = info.tableNameLeaf ?: return
        val file = element.chalkFile() ?: return
        if (ChalkResolve.findRelation(file, leaf.text) == null) {
            error(holder, leaf, "未声明的表或关系: ${leaf.text}")
        }
    }

    private fun checkEffectTable(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        val leaf = element.directChildIds().firstOrNull() ?: return
        val table = ChalkResolve.findTable(file, leaf.text)
        if (table == null) {
            error(holder, leaf, "效果引用了未知表: ${leaf.text}")
            return
        }
        val isSave = table.directChildren().any { it.node?.elementType == ChalkTokenTypes.KEYWORD && it.text == "SAVE" }
        if (!isSave) {
            error(holder, leaf, "操作不得写入静态表: ${leaf.text}")
        }
    }

    private fun checkColumnAssign(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        val colLeaf = element.directChildIds().firstOrNull() ?: return
        val setEffect = element.parent ?: return
        if (setEffect.node?.elementType != ChalkElementTypes.EFFECT_SET) return
        val tableLeaf = setEffect.directChildIds().firstOrNull() ?: return
        val table = ChalkResolve.findTable(file, tableLeaf.text) ?: return
        if (ChalkResolve.findColumn(table, colLeaf.text) == null) {
            error(holder, colLeaf, "表 ${table.name} 不存在列: ${colLeaf.text}")
        } else if (colLeaf.text in ChalkResolve.keyColumns(table)) {
            error(holder, colLeaf, "set ${table.name} 不得更新键列 ${colLeaf.text}（键列不可变；需要改键请用 del + add）")
        }
    }

    private fun checkContentTable(element: PsiElement, holder: AnnotationHolder) {
        val file = element.chalkFile() ?: return
        val leaf = element.directChildIds().firstOrNull() ?: return
        val table = ChalkResolve.findTable(file, leaf.text)
        if (table == null) {
            error(holder, leaf, "内容包引用了未声明表: ${leaf.text}")
            return
        }
        val expected = ChalkResolve.tableColumns(table).size
        for (row in element.descendantsOfType(ChalkElementTypes.CONTENT_ROW)) {
            val actual = row.descendantsOfType(ChalkElementTypes.LITERAL).size
            if (actual != expected) {
                error(holder, row, "表 ${leaf.text} 需要 $expected 列，实际 $actual")
            }
        }
    }
}
