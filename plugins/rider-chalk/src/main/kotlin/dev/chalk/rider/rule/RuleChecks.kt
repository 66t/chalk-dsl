package dev.chalk.rider.rule

import com.intellij.json.psi.JsonArray
import com.intellij.json.psi.JsonNumberLiteral
import com.intellij.json.psi.JsonObject
import com.intellij.json.psi.JsonProperty
import com.intellij.json.psi.JsonStringLiteral
import com.intellij.psi.PsiElement

enum class RuleSeverity { ERROR, WARNING }

data class RuleFinding(
    val code: String,
    val message: String,
    val target: PsiElement,
    val severity: RuleSeverity = RuleSeverity.ERROR
)

/**
 * `annotations.json` 规则标注的静态消歧检查（编辑器侧，无 Node 依赖）。
 *
 * 对齐 `prototypes/rule-model/check.js`（17 号 SD-01…SD-08、SD-10、SD-12）：
 * - SD-01 kind ↔ policy 合法性与缺省（MODIFY 必须显式 policy）
 * - SD-02 同 Subject 同 tier 单一 policy
 * - SD-03 / SD-04 override 并列、tie_break / rank 合法性
 * - SD-05 higher_than 偏序成环（数字 tier 天然无环，只检查显式相对边）
 * - SD-06 stacking 一致性 / refresh 仅对 cap(n) 等（含 ADR-0024 M-03）
 * - SD-07 lifecycle 合法性与 ttl 搭配、EFFECT 不声明声明层 lifecycle
 * - SD-08 同一 Page 内 RuleId 重复
 * - SD-12 规则引用（`rules` 键 / `higher_than`）未定义 → E_SEM_UNDEFINED
 *
 * 提案码仅作编辑器诊断（不进 0.1 规范 104 码）；`mutex` 数据冲突等求值期判定不在本类范围。
 */
object RuleChecks {

    fun check(root: JsonObject, rulesObj: JsonObject, decls: List<RuleDecl>): List<RuleFinding> {
        val findings = ArrayList<RuleFinding>()
        fun report(code: String, message: String, target: PsiElement?) {
            findings.add(RuleFinding(code, message, target ?: root))
        }

        val states = ArrayList<RuleState>()
        val seen = HashSet<String>()

        for (prop in rulesObj.propertyList) {
            val key = prop.name ?: continue
            val keyAnchor: PsiElement = prop.nameElement ?: prop
            if (!seen.add(key)) {
                report("E_RULE_ID_DUPLICATE", "同一 Page 内 RuleId 重复: $key", keyAnchor)
                continue
            }
            val obj = prop.value as? JsonObject
            if (obj == null) {
                report("E_POLICY_CONFLICT", "规则标注必须是 JSON 对象: $key", prop.value ?: keyAnchor)
                continue
            }
            states.add(parseRule(key, keyAnchor, obj, decls, keyAnchor, ::report))
        }

        checkGroups(states, ::report)
        checkTierCycles(states, ::report)

        return findings.sortedWith(compareBy({ it.code }, { it.message }))
    }

    // ------------------------------------------------------------------ 单条规则

    private fun parseRule(
        key: String,
        keyAnchor: PsiElement,
        obj: JsonObject,
        decls: List<RuleDecl>,
        ruleAnchor: PsiElement,
        report: (String, String, PsiElement?) -> Unit
    ): RuleState {
        val (page, ruleName) = AnnotationsSupport.parseKey(key)
        val decl = AnnotationsSupport.resolveDecl(key, decls)
        if (decl == null) {
            report("E_SEM_UNDEFINED", "未在相邻 .chalk 中找到规则声明: $ruleName", keyAnchor)
        }
        val declType = decl?.declType ?: "RULE"

        // ---- Meaning.kind / layer ----
        val meaning = obj.findProperty("meaning")?.value as? JsonObject
        val kindProp = meaning?.findProperty("kind")
        val kindProvided = kindProp != null
        val kindRaw = (kindProp?.value as? JsonStringLiteral)?.value
        val kindAnchor: PsiElement = kindProp?.value ?: ruleAnchor
        val effectiveKind: String? = if (kindProvided) {
            if (kindRaw != null && kindRaw in RuleModel.KINDS) kindRaw
            else {
                report("E_POLICY_CONFLICT", "未知 kind: ${kindRaw ?: kindProp?.value?.text ?: "null"}", kindAnchor)
                null
            }
        } else {
            RuleModel.defaultKindForDecl(declType)
        }
        val layer = RuleModel.layerOf(effectiveKind) ?: "declarative"

        val layerProp = meaning?.findProperty("layer")
        val layerRaw = (layerProp?.value as? JsonStringLiteral)?.value
        if (layerProp != null && effectiveKind != null && layerRaw != null && layerRaw != layer) {
            report("E_POLICY_CONFLICT", "layer=$layerRaw 与 kind=$effectiveKind 的派生规则不符", layerProp.value)
        }

        // ---- Composition.policy ----
        val composition = obj.findProperty("composition")?.value as? JsonObject
        val policyProp = composition?.findProperty("policy")
        val policyProvided = policyProp != null
        val policyRaw = (policyProp?.value as? JsonStringLiteral)?.value
        val policy: String? = if (policyProvided) policyRaw else RuleModel.defaultPolicyFor(effectiveKind)
        val policyAnchor: PsiElement = policyProp?.value ?: ruleAnchor
        if (effectiveKind != null) {
            if (effectiveKind == "MODIFY" && !policyProvided) {
                report("E_POLICY_CONFLICT", "MODIFY 必须显式声明 policy（add/mul/max/min/override 不可猜）", policyAnchor)
            } else if (policy == null || policy !in RuleModel.POLICIES) {
                report("E_POLICY_CONFLICT", "policy 不在 9 值枚举内: ${policyRaw ?: (policyProp?.value?.text ?: "null")}", policyAnchor)
            } else if (policy !in RuleModel.allowedPoliciesFor(effectiveKind)) {
                report(
                    "E_POLICY_CONFLICT",
                    "kind=$effectiveKind 不允许 policy=$policy（允许: ${RuleModel.allowedPoliciesFor(effectiveKind).joinToString("/")}）",
                    policyAnchor
                )
            }
        }

        // ---- Subject ----
        val subject = obj.findProperty("subject")?.value as? JsonObject
        val target = subject?.findProperty("target")?.value as? JsonObject
        val targetKindProp = target?.findProperty("kind")
        val targetKind = (targetKindProp?.value as? JsonStringLiteral)?.value
        if (targetKindProp != null && (targetKind == null || targetKind !in RuleModel.SUBJECT_KINDS)) {
            report("E_SEM_UNDEFINED", "Subject.target.kind 非法: ${targetKind ?: targetKindProp.value?.text ?: "null"}", targetKindProp.value)
        }
        val targetKey = (target?.findProperty("key")?.value as? JsonStringLiteral)?.value
        val subjectKey = if (targetKind != null && targetKind in RuleModel.SUBJECT_KINDS) "$targetKind:${targetKey ?: "?"}" else null

        // ---- tier ----
        val tierProp = composition?.findProperty("tier")
        val tier: String = when {
            tierProp == null -> "0"
            else -> when (val v = tierProp.value) {
                is JsonNumberLiteral -> v.text
                is JsonStringLiteral -> v.value
                else -> v?.text ?: "null"
            }
        }

        // ---- tie_break / rank（SD-03 / SD-04）----
        val tieProp = composition?.findProperty("tie_break")
        val tieProvided = tieProp != null
        val tieRaw = (tieProp?.value as? JsonStringLiteral)?.value
        if (tieProvided) {
            if (tieRaw == null || tieRaw !in RuleModel.TIE_BREAKS) {
                report("E_OVERRIDE_TIE", "tie_break 取值非法: ${tieRaw ?: tieProp?.value?.text ?: "null"}", tieProp?.value)
            } else if (policy != "override") {
                report("E_OVERRIDE_TIE", "tie_break 只能用于 policy=override（当前 policy=${policy ?: "null"}）", tieProp.value)
            }
        }
        val rankProp = composition?.findProperty("rank")
        val rankProvided = rankProp != null
        val rankValue: Int? = (rankProp?.value as? JsonNumberLiteral)?.text?.toIntOrNull()
        if (rankProvided) {
            if (policy != "override" || tieRaw != "explicit_rank") {
                report("E_OVERRIDE_TIE", "rank 只能用于 policy=override 且 tie_break=explicit_rank", rankProp?.value)
            } else if (rankValue == null) {
                report("E_OVERRIDE_TIE", "rank 必须为整数: ${rankProp?.value?.text ?: "null"}", rankProp?.value)
            }
        }
        if (policy == "override" && tieRaw == "explicit_rank" && !rankProvided) {
            report("E_OVERRIDE_TIE", "tie_break=explicit_rank 但缺少整数 rank", tieProp?.value ?: ruleAnchor)
        }
        val tieBreakGroup: String? = when {
            tieProvided -> tieRaw
            effectiveKind == "MODIFY" && policy == "override" -> "error" // D-03 缺省 error（仅用于分组比较）
            else -> null
        }

        // ---- stacking / refresh（SD-06 / SD-10 / M-03）----
        val stackingProp = composition?.findProperty("stacking")
        val stackingRaw = (stackingProp?.value as? JsonStringLiteral)?.value
        val stacking = if (stackingProp == null) "none" else (stackingRaw ?: stackingProp.value?.text ?: "null")
        if (stackingProp != null && !RuleModel.isValidStacking(stacking)) {
            report("E_STACKING_CONFLICT", "stacking 取值非法: $stacking", stackingProp.value)
        }
        val refreshProp = composition?.findProperty("refresh")
        val refreshRaw = (refreshProp?.value as? JsonStringLiteral)?.value
        if (refreshProp != null) {
            if (refreshRaw == null || refreshRaw !in RuleModel.REFRESHES) {
                report("E_STACKING_CONFLICT", "refresh 取值非法: ${refreshRaw ?: refreshProp.value?.text ?: "null"}", refreshProp.value)
            } else if (refreshRaw == "ADD_STACK") {
                if (stacking != "stack") {
                    report("E_STACKING_CONFLICT", "ADD_STACK 仅用于 stacking=stack（cap(n) 为硬上限；当前 stacking=$stacking）", refreshProp.value)
                }
            } else if (!RuleModel.isCapStacking(stacking)) {
                report("E_STACKING_CONFLICT", "REFRESH/IGNORE 只能用于 stacking=cap(n)（当前 stacking=$stacking）", refreshProp.value)
            }
        }

        // ---- lifecycle / ttl（SD-07）----
        val lcProp = composition?.findProperty("lifecycle")
        val lcRaw = (lcProp?.value as? JsonStringLiteral)?.value
        val lifecycle: String? = if (lcProp == null) "PERSISTENT" else lcRaw
        val lcValid = lcProp == null || (lcRaw != null && lcRaw in RuleModel.LIFECYCLES)
        if (lcProp != null && !lcValid) {
            report("E_LIFECYCLE_INVALID", "lifecycle 取值非法: ${lcRaw ?: lcProp.value?.text ?: "null"}", lcProp.value)
        }
        if (lcValid) {
            val ttlProp = composition?.findProperty("ttl")
            val ttlProvided = ttlProp != null && ttlProp.value?.text != "null"
            if (ttlProvided && lifecycle != "EXPIRE") {
                report("E_LIFECYCLE_INVALID", "ttl 非空但 lifecycle=$lifecycle（仅 EXPIRE 合法）", ttlProp?.value)
            }
            if (layer == "operational" && lifecycle != "PERSISTENT") {
                report("E_LIFECYCLE_INVALID", "EFFECT（operational）不得声明声明层 lifecycle=$lifecycle", lcProp?.value ?: ruleAnchor)
            }
        }

        // ---- higher_than（SD-05 引用部分在 checkTierCycles 处理）----
        val higher = ArrayList<Pair<String, PsiElement>>()
        val hhValue = composition?.findProperty("higher_than")?.value
        if (hhValue is JsonStringLiteral) {
            higher.add(hhValue.value to hhValue)
        } else if (hhValue is JsonArray) {
            for (v in hhValue.valueList) if (v is JsonStringLiteral) higher.add(v.value to v)
        }

        return RuleState(
            key = key,
            keyAnchor = keyAnchor,
            kind = effectiveKind,
            layer = layer,
            page = page,
            policy = policy,
            tier = tier,
            subjectKey = subjectKey,
            tieBreakGroup = tieBreakGroup,
            stacking = stacking,
            rank = rankValue,
            higherThan = higher
        )
    }

    // ------------------------------------------------------------------ 分组（SD-02 / SD-03 / SD-06）

    private fun checkGroups(states: List<RuleState>, report: (String, String, PsiElement?) -> Unit) {
        val groups = LinkedHashMap<String, MutableList<RuleState>>()
        for (s in states) {
            if (s.layer != "declarative" || s.subjectKey == null) continue
            val gk = "${s.subjectKey}|tier=${s.tier}"
            groups.getOrPut(gk) { ArrayList() }.add(s)
        }
        for ((gk, list) in groups) {
            if (list.size < 2) continue
            val first = list.first()

            // SD-02：同 Subject 同 tier 必须同 policy
            val policies = list.map { it.policy ?: "null" }.distinct().sorted()
            if (policies.size > 1) {
                report("E_POLICY_CONFLICT", "同 Subject 同 tier 混用 policy: ${policies.joinToString(", ")}（$gk）", first.keyAnchor)
            }

            // SD-03 / SD-04：override 并列与 tie_break
            val overrides = list.filter { it.policy == "override" }
            if (overrides.isNotEmpty()) {
                val tbs = overrides.map { it.tieBreakGroup ?: "null" }.distinct().sorted()
                if (tbs.size > 1) {
                    report("E_OVERRIDE_TIE", "同 Subject 同 tier 的 override 规则 tie_break 配置不一致: ${tbs.joinToString(", ")}", overrides.first().keyAnchor)
                } else if (overrides.size >= 2) {
                    val tb = overrides.first().tieBreakGroup
                    if (tb == null || tb == "error") {
                        report(
                            "E_OVERRIDE_TIE",
                            "同 Subject 同 tier 有 ${overrides.size} 条 override 规则且 tie_break=error（静态并列，禁止按书写顺序）",
                            overrides.first().keyAnchor
                        )
                    } else if (tb == "explicit_rank") {
                        val ranks = HashSet<Int>()
                        val dups = ArrayList<Int>()
                        for (r in overrides) {
                            val v = r.rank ?: continue
                            if (!ranks.add(v) && v !in dups) dups.add(v)
                        }
                        if (dups.isNotEmpty()) {
                            report("E_OVERRIDE_TIE", "explicit_rank 重复: ${dups.sorted().joinToString(", ")}", overrides.first().keyAnchor)
                        }
                    }
                }
            }

            // SD-06：同 Subject 同 tier 的 add 规则 stacking 一致
            val adds = list.filter { it.policy == "add" }
            if (adds.size >= 2) {
                val decls = adds.map { it.stacking }.distinct().sorted()
                if (decls.size > 1) {
                    report("E_STACKING_CONFLICT", "同 Subject 同 tier 的 add 规则 stacking 声明不一致: ${decls.joinToString(", ")}（$gk）", adds.first().keyAnchor)
                }
            }
        }
    }

    // ------------------------------------------------------------------ SD-05 tier 偏序

    private fun checkTierCycles(states: List<RuleState>, report: (String, String, PsiElement?) -> Unit) {
        val byKey = states.associateBy { it.key }
        val adj = LinkedHashMap<String, MutableList<String>>()
        for (s in states) adj[s.key] = ArrayList()
        for (s in states) {
            for ((ref, anchor) in s.higherThan) {
                val resolved = when {
                    byKey.containsKey(ref) -> ref
                    s.page != null && byKey.containsKey("${s.page}.$ref") -> "${s.page}.$ref"
                    else -> null
                }
                if (resolved == null) {
                    report("E_SEM_UNDEFINED", "higher_than 引用未定义规则: $ref", anchor)
                } else {
                    // s 高于 resolved → 边「低(resolved) → 高(s)」
                    adj.getValue(resolved).add(s.key)
                }
            }
        }
        val color = HashMap<String, Int>()
        val reportedCycles = HashSet<String>()
        val path = ArrayList<String>()

        fun visit(u: String) {
            color[u] = 1
            path.add(u)
            for (v in (adj[u] ?: emptyList()).sorted()) {
                when (color[v] ?: 0) {
                    1 -> {
                        val idx = path.indexOf(v)
                        val cycle = ArrayList(path.subList(idx, path.size))
                        cycle.add(v)
                        val sig = cycle.dropLast(1).sorted().joinToString(">")
                        if (reportedCycles.add(sig)) {
                            val anchorState = byKey[v] ?: byKey[u] ?: states.first()
                            report("E_TIER_CYCLE", "tier 偏序成环: ${cycle.joinToString(" → ")}", anchorState.keyAnchor)
                        }
                    }
                    0 -> visit(v)
                    else -> {}
                }
            }
            path.removeAt(path.size - 1)
            color[u] = 2
        }

        for (s in states) {
            if ((color[s.key] ?: 0) == 0) visit(s.key)
        }
    }

    private data class RuleState(
        val key: String,
        val keyAnchor: PsiElement,
        val kind: String?,
        val layer: String,
        val page: String?,
        val policy: String?,
        val tier: String,
        val subjectKey: String?,
        val tieBreakGroup: String?,
        val stacking: String,
        val rank: Int?,
        val higherThan: List<Pair<String, PsiElement>>
    )
}
