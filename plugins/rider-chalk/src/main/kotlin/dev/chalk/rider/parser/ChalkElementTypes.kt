package dev.chalk.rider.parser

import com.intellij.psi.tree.IElementType
import dev.chalk.rider.ChalkLanguage

class ChalkElementType(debugName: String) : IElementType(debugName, ChalkLanguage) {
    override fun toString(): String = debugName
}

/** CHALK PSI 复合节点类型。 */
object ChalkElementTypes {
    @JvmField val FILE = ChalkElementType("FILE")

    // 顶层声明
    @JvmField val MODULE_DECL = ChalkElementType("MODULE_DECL")
    @JvmField val IMPORT_DECL = ChalkElementType("IMPORT_DECL")
    @JvmField val EXPORT_DECL = ChalkElementType("EXPORT_DECL")
    @JvmField val TEMPLATE_DECL = ChalkElementType("TEMPLATE_DECL")
    @JvmField val TEMPLATE_PARAM_LIST = ChalkElementType("TEMPLATE_PARAM_LIST")
    @JvmField val APPLY_DECL = ChalkElementType("APPLY_DECL")
    @JvmField val APPLY_ARG = ChalkElementType("APPLY_ARG")
    @JvmField val TYPE_DECL = ChalkElementType("TYPE_DECL")
    @JvmField val ENUM_DECL = ChalkElementType("ENUM_DECL")
    @JvmField val ENUM_VALUE = ChalkElementType("ENUM_VALUE")
    @JvmField val TABLE_DECL = ChalkElementType("TABLE_DECL")
    @JvmField val COLUMN_DECL = ChalkElementType("COLUMN_DECL")
    @JvmField val TYPE_REF = ChalkElementType("TYPE_REF")
    @JvmField val KEY_CLAUSE = ChalkElementType("KEY_CLAUSE")
    @JvmField val RULE_DECL = ChalkElementType("RULE_DECL")
    @JvmField val RULE_HEAD_ARGS = ChalkElementType("RULE_HEAD_ARGS")
    @JvmField val GOAL_BLOCK = ChalkElementType("GOAL_BLOCK")
    @JvmField val GOAL = ChalkElementType("GOAL")
    /** 0.2 条件糖（S-06）：`IF cond { … } ELSE IF cond { … } ELSE { … }` 整链；仅出现在 RULE 体顶层。 */
    @JvmField val IF_BLOCK = ChalkElementType("IF_BLOCK")
    @JvmField val IF_CONDITION = ChalkElementType("IF_CONDITION")
    @JvmField val VIEW_DECL = ChalkElementType("VIEW_DECL")
    @JvmField val CONSTRAINT_DECL = ChalkElementType("CONSTRAINT_DECL")
    @JvmField val OPERATION_DECL = ChalkElementType("OPERATION_DECL")
    @JvmField val PARAM_LIST = ChalkElementType("PARAM_LIST")
    @JvmField val PARAM = ChalkElementType("PARAM")
    @JvmField val REQUIRES_BLOCK = ChalkElementType("REQUIRES_BLOCK")
    @JvmField val WHERE_BLOCK = ChalkElementType("WHERE_BLOCK")
    @JvmField val BINDING = ChalkElementType("BINDING")
    @JvmField val EFFECTS_BLOCK = ChalkElementType("EFFECTS_BLOCK")
    @JvmField val EFFECT_ADD = ChalkElementType("EFFECT_ADD")
    @JvmField val EFFECT_DEL = ChalkElementType("EFFECT_DEL")
    @JvmField val EFFECT_SET = ChalkElementType("EFFECT_SET")
    @JvmField val COLUMN_ASSIGN = ChalkElementType("COLUMN_ASSIGN")
    @JvmField val COMMAND_DECL = ChalkElementType("COMMAND_DECL")

    // 查询
    @JvmField val QUERY = ChalkElementType("QUERY")
    @JvmField val SELECT_CORE = ChalkElementType("SELECT_CORE")
    @JvmField val SELECT_ITEM = ChalkElementType("SELECT_ITEM")
    @JvmField val TABLE_REF = ChalkElementType("TABLE_REF")
    @JvmField val JOIN_CLAUSE = ChalkElementType("JOIN_CLAUSE")
    @JvmField val WHERE_CLAUSE = ChalkElementType("WHERE_CLAUSE")
    @JvmField val GROUP_BY_CLAUSE = ChalkElementType("GROUP_BY_CLAUSE")
    @JvmField val HAVING_CLAUSE = ChalkElementType("HAVING_CLAUSE")
    @JvmField val ORDER_BY_CLAUSE = ChalkElementType("ORDER_BY_CLAUSE")
    @JvmField val ORDER_ITEM = ChalkElementType("ORDER_ITEM")
    @JvmField val LIMIT_CLAUSE = ChalkElementType("LIMIT_CLAUSE")

    // 表达式
    @JvmField val BINARY_EXPR = ChalkElementType("BINARY_EXPR")
    @JvmField val UNARY_EXPR = ChalkElementType("UNARY_EXPR")
    @JvmField val PAREN_EXPR = ChalkElementType("PAREN_EXPR")
    @JvmField val CALL_EXPR = ChalkElementType("CALL_EXPR")
    @JvmField val ARG_LIST = ChalkElementType("ARG_LIST")
    @JvmField val STAR_ARG = ChalkElementType("STAR_ARG")
    @JvmField val COLUMN_REF = ChalkElementType("COLUMN_REF")
    @JvmField val VAR_REF = ChalkElementType("VAR_REF")
    @JvmField val LITERAL = ChalkElementType("LITERAL")
    @JvmField val EXISTS_EXPR = ChalkElementType("EXISTS_EXPR")
    @JvmField val SUBQUERY_EXPR = ChalkElementType("SUBQUERY_EXPR")
    @JvmField val IN_EXPR = ChalkElementType("IN_EXPR")
    @JvmField val PARAM_REF = ChalkElementType("PARAM_REF")

    // 内容包
    @JvmField val CONTENT_PACK = ChalkElementType("CONTENT_PACK")
    @JvmField val CONTENT_TABLE = ChalkElementType("CONTENT_TABLE")
    @JvmField val CONTENT_ROW = ChalkElementType("CONTENT_ROW")

    /** 具有名称语义的节点：由 [dev.chalk.rider.psi.ChalkNamedElementImpl] 表示。 */
    @JvmField
    val NAMED_TYPES: Set<IElementType> = setOf(
        MODULE_DECL, TEMPLATE_DECL, TYPE_DECL, ENUM_DECL, ENUM_VALUE,
        TABLE_DECL, COLUMN_DECL, RULE_DECL, VIEW_DECL, CONSTRAINT_DECL,
        OPERATION_DECL, PARAM, COMMAND_DECL
    )
}
