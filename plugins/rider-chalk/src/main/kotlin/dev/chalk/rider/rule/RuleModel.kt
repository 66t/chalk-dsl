package dev.chalk.rider.rule

/**
 * CHALK 0.2 规则数据模型 L1 的字面量常量（唯一权威：`docs/research/16-RULE-DATA-MODEL.md` v1）。
 * 编辑器侧的 `annotations.json` 校验/补全与 `prototypes/rule-model/rulebase.js`、`check.js` 对齐；
 * 提案错误码（`E_POLICY_CONFLICT` 等）仅属于 L2 检查器诊断，不进 0.1 规范 104 码。
 */
object RuleModel {
    const val ANNOTATIONS_FILE_NAME = "annotations.json"

    val KINDS = listOf("FACT", "DERIVE", "MODIFY", "GATE", "INVARIANT", "EFFECT")

    val KIND_LAYER = mapOf(
        "FACT" to "declarative",
        "DERIVE" to "declarative",
        "MODIFY" to "declarative",
        "GATE" to "declarative",
        "INVARIANT" to "declarative",
        "EFFECT" to "operational"
    )

    val POLICIES = listOf("none", "union", "add", "mul", "max", "min", "override", "forbid", "mutex")

    val ALLOWED_POLICIES = mapOf(
        "FACT" to listOf("none", "union"),
        "DERIVE" to listOf("union"),
        "MODIFY" to listOf("add", "mul", "max", "min", "override"),
        "GATE" to listOf("union", "forbid", "mutex"),
        "INVARIANT" to listOf("union"),
        "EFFECT" to listOf("none")
    )

    val SUBJECT_KINDS = listOf("Table", "Row", "Attribute", "Relation", "Action", "State")

    val TIE_BREAKS = listOf("error", "explicit_rank", "deterministic_id")

    val REFRESHES = listOf("ADD_STACK", "REFRESH", "IGNORE")

    val LIFECYCLES = listOf("PERSISTENT", "ATTACH", "DETACH", "EXPIRE")

    val STACKING_SUGGESTIONS = listOf("none", "stack", "cap(3)", "cap(5)")

    private val STACKING_RE = Regex("^(?:none|stack|cap\\([1-9][0-9]*\\))$")
    private val CAP_RE = Regex("^cap\\([1-9][0-9]*\\)$")

    fun isValidStacking(text: String): Boolean = STACKING_RE.matches(text)

    fun isCapStacking(text: String): Boolean = CAP_RE.matches(text)

    fun layerOf(kind: String?): String? = KIND_LAYER[kind]

    /** 按 0.1 声明种类的默认 kind（未标注时的投影缺省）：TABLE→FACT，RULE/VIEW→DERIVE，CONSTRAINT→INVARIANT，OPERATION→EFFECT。 */
    fun defaultKindForDecl(declType: String): String = when (declType) {
        "TABLE" -> "FACT"
        "VIEW" -> "DERIVE"
        "CONSTRAINT" -> "INVARIANT"
        "OPERATION" -> "EFFECT"
        else -> "DERIVE"
    }

    /**
     * 16 号 §1 的 policy 缺省：FACT→none、DERIVE/GATE/INVARIANT→union、EFFECT→none；
     * MODIFY **无缺省，必须显式声明**（SD-01，返回 null）。
     */
    fun defaultPolicyFor(kind: String?): String? = when (kind) {
        "FACT" -> "none"
        "DERIVE", "GATE", "INVARIANT" -> "union"
        "EFFECT" -> "none"
        else -> null
    }

    fun allowedPoliciesFor(kind: String?): List<String> = ALLOWED_POLICIES[kind] ?: emptyList()
}
