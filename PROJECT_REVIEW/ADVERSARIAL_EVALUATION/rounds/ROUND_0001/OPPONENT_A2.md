# A2 独立意见（程序语言研究者）

> 会话：独立子代理；同一底层模型、独立上下文。
> 性质：AI 模拟的专业反对意见，不是外部独立评审或真实用户证据。
> 日期：2026-12-28
> 原始报告全文如下（项目路径以仓库根为基准；为便于在档案中阅读，链接改为代码路径，正文未改）。

---

# CHALK 0.2 L1 语义与形式化审查（A2·程序语言研究者）

> 本报告是 AI 模拟的 A2 意见，不含真实用户证据；未新跑实验，实跑数据引自 `docs/research/composition-bench/README.md`。审查对象为 DRAFT `docs/research/16-RULE-DATA-MODEL.md`；所引 `docs/adr/0021-rule-artifact-vs-execution-ir.md` / `docs/adr/0022-page-rulebase-structure.md` 均 Proposed（待项目方确认），`docs/CHARTER.md` §7 C1 也写“决策草案已出，待项目方确认”，故 16 §8 的“已定”无已接受 ADR 支撑，“稳健”不等于已实现（16 §7 自述不改 `src/`）。

## 一、未定义、歧义与冲突

1. **kind 三套口径冲突。** 16 §1 是 FACT/DERIVE/MODIFY/GUARD/EFFECT；CHARTER §4 以 RULE/VIEW/CONSTRAINT/OPERATION 为 kind；§6 又将规则种类强制定为七类（属性定义/派生/修饰/状态约束/操作许可/状态转移/事件响应），`docs/CHALK-0.2-PLAN.md` §2.1 同列七类。16 将操作许可并入 GUARD、删去后两类，§8 D2 却标已定。反例：CanAttack 作 REQUIRES 失败是 UNAVAILABLE（`docs/spec/CHALK-SPEC-v0.1.md` OP-02），作 CONSTRAINT 违反是 E_INVARIANT（CON-01/02），合并后不可区分；事件响应在 0.1 无事件（LIM-06/OP-14）。选项：五类并同步改 CHARTER；七类为准并补 0.1 载体；拆“构件来源×语义种类”。影响：打标、静态错误分类。

2. **policy 与 CombinePolicy 两套清单，默认值缺失。** CHARTER §4/§6 与计划 §2.3 的 CombinePolicy 九项含 Conditional/Stacking/Lifecycle；16 §1 的 policy 缺这三项、多 union/forbid；若拆到 stacking/ttl/tier，须声明是投影关系。§1.1 称 FACT 的 policy 仅 union/none，枚举却无 none；DERIVE/MODIFY/GUARD 的默认 policy、无修饰、when 条件生效的求值点均未定义；forbid 与 mutex 边界不明。反例：无 policy 的 MODIFY atk +5 如何合并？HP<50% 的修饰被挡下是否计入 blocked[]？选项：九项作上枚举、下分字段；或改名并改 CHARTER；补 none、默认值、条件求值点。影响：合并代数、类型检查、解释输出。

3. **tier 与 tie_break 的静态判定不成立。** 16 §5.5 的 tier 是每规则 Int；Int 全序，偏序/无环的边均未定义；有限显式整数上无环平凡可判，不可判定只会来自数据/条件，那时非静态。且低 tier 先合成、高 tier 后合成对非结合算子即执行顺序：A(tier0,add,+10)、B(tier1,mul,×2)、base 100，结果 220 或 210：tier 实际成了跨 policy 的优先级/执行顺序，与 §5.5 自称“不是执行顺序”矛盾，也越过 CHARTER §6“优先级是 Override 的消解属性”的口径（E-14 仅管书写顺序）。§5.1 把并列分“静态→装载期 E_OVERRIDE_TIE/运行期→求值报错”，未定义静态片段与保证；priority 来自内容表时系统装载期不可判，算术参与时无完备判定，须交代误报/漏报。explicit_rank 的 rank 不在字段表；deterministic_id 按 id 排序会因增删/改名改结果；报错会让引用查询失败，而非仅在 Result 标 blocked。选项：tier 限同 policy 并给合成函数，或改显式 rank 并承认优先级；tie 限可判定子片段、其余运行期，或静态约束、不可证时拒绝并列集。影响：可判定性、单调性、错误时机。

4. **stacking 的 cap/refresh 自相矛盾。** 16 §5.2 先定义 cap(n) 为“最多 n 层”，又说达上限后 ADD_STACK 继续叠；refresh 三策略不在 §1 枚举，ttl 缺省时“刷新时长”无定义；“每层值×层数”在乘法下含混；none 的“视为刷新”亦未定义。反例：4 次施加、每层 +10、cap(3)：硬上限 130、ADD_STACK 140、IGNORE 130 且不记第 4 次；README 期望 130 而 16 允许 140；倍率 ×2 时是 8 倍还是 16 倍未定。选项：cap 硬/软上限二选一；refresh 独立枚举并定义 (stacks,ttl,值) 转移；给默认值。影响：oracle、存档字段、乘法叠加。

5. **Instance 不是独立层，D4 牵动重放。** 16 §4 只有字段，无创建/删除机制与 ruleId 命名空间；0.1 以头关系名+元数识别，RULE-06 又让同名同元数规则共用关系，两个 EffectiveAtk 定义只能靠源码区间归因。FACT 以 TABLE 行/content 为载体，又使“定义层”与数据行边界不清，与定义/实例分离相抵。D4：不落盘须证明可由 SAVE 表+内容包+日志唯一重建；落盘则要改 SAVE-01 固定顶层键、格式版本、校验和与迁移（SAVE-01/04/08），并与 `docs/research/04-EXECUTION-SEMANTICS.md` §8.1“存档不含派生结果”相抵。ttl/expire 无时钟/PHASE（LIM-06/OP-14），只能命令推进。反例：2 层、ttl=2 回合的 buff，save→load→再施加 1 层；stacks 若靠一次性效果计数会归零，双写则两份状态可分歧。选项：纯派生（给重建函数）或落盘（版本+迁移）；ruleId 用源码位置或显式 id（需 ADR）。影响：重放、兼容、可解释性。

6. **关系边不能由 0.1 声明一般推出。** 16 §2 新增 derives、删去 CHARTER §4 与计划 §2.2 的 references；端点未说明是 ruleId 还是关系名，RULE-06 下同头多规则端点歧义。0.1 可自动得到的只有关系依赖/引用；modifies/overrides/excludes/combines_with 不可由语法判定。按 priority 列或 OverrideTop 视图名推断，等于把约定升为隐式优先级，违反 §5.4“不猜意图”；要求显式声明又需语法。反例：Modifier 含 priority 列、视图名为 OverrideTop，系统据此推 override 边并排 tier，作者从未声明优先级。选项：边全显式；或只自动生成可证的依赖/引用子集，其余缺失即报错；并定 references 去留。影响：静态检查可靠性、影响分析。

## 二、三反例的证据力

三例为单一探针编码+固定数据，无对照、无不可表达性证明、未定义可表达片段；只能说明该探针未覆盖/代价高，不能直接证明不可表达，判定应降为假设。**A**：“无任何检查”仅探针内成立：按 CON-01/02，加视图取 TopPriority、再经派生关系用 CONSTRAINT 检测同 top 不同 value，装载即 E_CONTENT_INVARIANT（RULE-10 只禁规则/约束体内聚合，视图可聚合）；缺的对照即此编码及成本；真正缺的是一等 tie_break 与装载期检测。**B**：视图 COUNT+REQUIRES/约束可阻断第 4 次，故“cap/阻断不可表达”不成立；真缺口是“保留 4 条只计前 3 条”的每组 top-n（0.1 的 LIMIT 为全局，无每组 top-n；相关子查询近似需另证）。README 的 130 属截断语义，未与拒绝区分。**C**：“无 provenance”过强：analyze.prove（RUN-05、04 §9）能对 EffectiveAtk(1,150) 给出 Hero+BuffState 证明树；缺的是贡献分解与 winners/blocked。且 BuffState 主键为 hero_id，一英雄仅一条 buff，“多 buff 无法逐条解释”未被支持。三例还缺输出 oracle、错误/随机路径与成本基线。

## 三、3 个最小可复跑反例

- **T1（A 对照）**：A 体系 + 4 行 Modifier，加 TopPriority 视图与“同一 top 两个不同 value”约束。期望装载报 E_CONTENT_INVARIANT（未来可为 E_OVERRIDE_TIE），绝不返回 [300,500]；去约束后恢复多解。
- **T2（B 对照）**：4 行 Buff、cap(3)，加约束或 REQUIRES 拒绝 COUNT>3：期望装载或命令失败，证明拒绝型 cap 可表达；再做“保留 4 行只计 3 层”版，若期望 130 须给出每组 top-3 构造，否则报不可表达。输出须固定。
- **T3（Instance/存读）**：attach 2 层、ttl=2 → save → load → 再 apply 1 层 → save.replay；断言 load 后 stacks 与值一致、replay verified、两条同头规则的 contributions 可按 ruleId/源码区间区分；若 Instance 落盘，旧档须经迁移验证；D4 须二选一写入契约。

## 四、成熟度与进入语法决策前的 3 件事

**阶段**：L1 是“概念字段清单+局部规则草图”，尚非可冻结规格：字段已点名，但各 kind 的模型论语义、组合函数代数性质、静态可判定片段、Instance 与存档关系均未形式化；权威未收口（CHARTER 与 16 冲突，ADR-0021/0022 仍 Proposed），“稳健/已定”与证据不对应。进入语法决策前必须：

1. **权威收口**：确认或修订 ADR-0021/0022；用一张映射表统一 kind、CombinePolicy、关系边在 CHARTER §4/§6、0.2 计划、16 三处的口径；“已定”须有已接受 ADR 或决定记录。
2. **形式语义与判定边界**：给每个 kind 求值/归约规则与类型；定义 policy 组合函数（含 add/mul 顺序、跨 policy、tier）；逐项给静态可判定片段与运行期兜底（tie、tier 环、空修饰/默认值/条件）；对 orderIndependence 给证明或反例。
3. **Instance 身份与存档契约**：D4 二选一成文；定 ruleId/源码归因与同头多规则区分；说明对 SAVE-01/02/04/08、格式版本、迁移的影响；在无时钟条件下定义 ttl 的显式推进与重放断言。

---

## 归档复核补记（2026-12-28，由 lead 追加）

A2 报告“分析.prove 能对 EffectiveAtk(1,150) 给出证明树”的判断，**在本机当前代码上未通过复核**：对 `removal-recalc` 案例 attach 后调用 `analyze.prove {relation:'EffectiveAtk', tuple:[1,150]}` 返回 `E_EVAL_TYPE`（赋值不得覆盖已绑定变量: atk）；对组合探针 `EffectiveAtk(1,138)` 同样失败。已登记为 EVD-0011 / ADV-0013。A2 的核心判断“0.1 没有贡献分解”仍成立，但其“prove 可给出证明树”的说法应降级为待修复/未验证。
