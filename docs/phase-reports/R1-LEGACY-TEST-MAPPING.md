# R1 旧 61 项测试迁移映射（R1-10）

> 状态：**已完成（2026-12-27）**
> 旧基线：`archive/legacy-chalk-m0-m4/tests/run.js`（M0–M4，61 项；保留归档，不删除）
> 新基线：`tests/run.js`（R1，54 项，全部可复跑）
> 依据：`docs/spec/CHALK-R1-SUBSET.md`、ADR-0001…0015、`docs/research/07-PROTOTYPE-AND-PHASE-PLAN.md` §3（迁移策略 B）
> 处置口径：
> - **改写**：语义仍有价值，按 R1 新语法/新 Host API 改写，并由 R1 新测试覆盖；
> - **替代**：旧机制被新机制/新错误码替代，由 R1 新测试覆盖；
> - **后置**：不属于 R1 范围（R2/R3/R4 backlog）；
> - **废弃**：概念已被 ADR/冻结规范移除，不再保留对应语义。

## 汇总

- 合计 61 项：改写 31、替代 11、后置 16、废弃 3。
- 旧 `src/chalk/compiler.js` 随 M0–M4 整体归档到 `archive/legacy-chalk-m0-m4/`；R1 源码中不存在 Compiler/IR/字节码/编译产物目录或 `compiler.js`（新测试 `shape: no compiler/IR/bytecode/artifacts directories or compiler.js under src` 守护）。
- 未静默删除旧测试：其源码与历史结论保留在归档目录，本表逐条说明去向。

## 逐条映射

| # | legacy 测试 | 处置 | R1 对应/去向 | 理由 |
|---:|---|---|---|---|
| 1 | Token 带行列与类型，注释被忽略 | 改写 | `tests/run.js` `lexer: comments, escapes, literals and spans` | 新词法保留 file/line/col、`#`/`//`/`--` 注释与字面量解析。 |
| 2 | AST 为结构化语法树，非配置字典 | 改写 | `parser: semicolons optional; functions/expressions/query parse` + `workspace.validate` | 新前端仍产出结构化 AST；R1 直接由 AST→语义模型，不产生 IR/产物。 |
| 3 | 命名规则与同头多规则可解析 | 改写 | `rules: negation strata and multiple rules sharing head union`；`case battle: rules` | R1 允许多条规则共享同一规则关系名（同 arity），按集合并集求值。 |
| 4 | E_UNDEFINED 未声明关系 | 改写 | `sema: unknown types / enum invalid literal / rule writes table`（`Ghost(x)` → `E_SEM_UNDEFINED`） | 错误码按 R1 族前缀改为 `E_SEM_UNDEFINED`，并覆盖规则体未声明关系。 |
| 5 | E_ARITY 参数个数不符 | 改写 | `sema: operation / command / query static errors`（`add S(1)` → `E_SEM_ARITY`） | 表效果列数校验保留；错误码为 `E_SEM_ARITY`。 |
| 6 | E_TYPE_MISMATCH 字面量类型不符 | 改写 | `sema: unknown types...`（`x = "str"` → `E_TYPE_MISMATCH`）；`sema: content contract errors` | 字面量与列/变量类型检查保留，枚举错误单列 `E_TYPE_ENUM`。 |
| 7 | E_VAR_TYPE 变量类型冲突 | 改写 | `sema: unknown types...`（`A(x), B(x)` 类型冲突 → `E_TYPE_MISMATCH`） | 不再单设 `E_VAR_TYPE`，统一按 `E_TYPE_MISMATCH` 报告。 |
| 8 | E_UNBOUND 规则头变量未绑定 | 改写 | `sema: rule safety ...`（`E_SEM_UNBOUND`） | 安全域分析保留，错误码改为 `E_SEM_UNBOUND`。 |
| 9 | E_UNSTRATIFIED 否定环 | 改写 | `sema: rule safety ...`（`E_SEM_UNSTRATIFIED`） | 分层判定保留，错误码改为 `E_SEM_UNSTRATIFIED`。 |
| 10 | E_UNBOUNDED_ARITH 递归算术构造 | 改写 | `sema: rule safety ...`（`E_SEM_UNBOUNDED_ARITH`） | 正递归 SCC 的头变量不得仅由算术构造，错误码同步。 |
| 11 | 系统文件禁止 FACT（E_PARSE） | 替代 | `parser errors: top-level unexpected / content non-data`；`sema: content contract errors` | R1 取消 FACT 语法；静态/存档表初值只允许来自 `.chalkc` 内容包，系统文件出现查询/内容语法按 `E_PARSE_UNEXPECTED` 拒绝。 |
| 12 | E_FUNC_SET set 只能用于 FUNCTIONAL | 废弃 | 由 `E_SEM_NO_KEY`/`E_SEM_DUPLICATE`/`E_EFFECT_*` 替代 | R1 取消 legacy `FUNCTIONAL` 概念，统一为每表恰一 `PRIMARY KEY` 或 `KEY(...)`；`set` 按功能键定位。 |
| 13 | E_RANDOM_POSITION ROLL 只能用于 ACTION WHERE | 改写 | `sema: operation / command / query static errors`（`E_RANDOM_POSITION`）；`random: deterministic ...` | R1 原语为 `RANDOM(lo, hi)`，只允许出现在 `OPERATION.WHERE`；`ROLL` 词法不进入 R1。 |
| 14 | E_CONTENT_RULE 内容包禁止规则 | 改写 | `parser errors ...`（`E_PARSE_INVALID_CONTENT`） | `.chalkc` 为纯数据格式，规则/声明出现即解析期拒绝。 |
| 15 | E_CONTENT_TYPE 内容类型错误 | 改写 | `sema: content contract errors`（`E_CONTENT_TYPE`） | 内容字面量按列类型校验保留。 |
| 16 | E_CONTENT_FUNC 内容功能冲突 | 替代 | `sema: content contract errors`（`E_CONTENT_KEY`）；`E_CONTENT_INVARIANT` | 旧 `FUNCTIONAL` 冲突语义由表键唯一与内容包不变量检查替代。 |
| 17 | IR 含分层计划与依赖图 | 替代 | `three example models ...`（strata/ruleRelations 摘要）；`shape: no compiler/IR/...` | C1 禁止 IR；R1 只在语义模型内存对象中保存分层与依赖图，不产生 IR 阶段或产物。 |
| 18 | 规则书写顺序不影响最小不动点 | 改写 | `rules: positive recursion computes transitive closure`；`rules: negation strata...` | 分层求值与最小不动点保留；R1 递归/多规则结果与书写顺序无关。 |
| 19 | 分层否定与聚合求值正确 | 改写 | `rules: negation strata and multiple rules sharing head union`；聚合部分后置 R2 | 分层否定已覆盖；R1 明确不实现聚合（冻结规范 §8）。 |
| 20 | 证明树回溯到规则与内容事实 | 后置 | R2/R3 `prove/explain` 工作包 | R1 Host API 最小集不含 `prove`；结果可解释性后置，不伪造证明输出。 |
| 21 | MUD 移动改变事实并产生事件 diff | 替代 | `case buy-item: full ...`、`case battle: step 1 ...`、`case quest: complete ...` 的 diff 断言 | R1 案例集改为三必验案例；MUD 示例不进入 R1，单行效果 diff 语义已覆盖。 |
| 22 | REQUIRES 不满足时不可用且零副作用 | 改写 | `case buy-item: full ...`、`case battle: step 2 ...`、`case quest: initial ...` | `UNAVAILABLE` 不改变状态/RNG/日志/revision 的语义保留。 |
| 23 | explainUnavailable 指出失败目标 | 改写 | `host: command dryRun/unavailable/explainUnavailable`；各案例 `failedGoal` 断言 | R1 返回首个失败目标；Host 方法名为 `analyze.explainUnavailable`。 |
| 24 | PHASE ALLOWED 与 ADVANCE 生效 | 废弃 | —（ADR-0015：v1.0 不含内置 PHASE） | 阶段机已从语言/存档删除；R1 用存档表+规则+操作显式表达回合/阶段。 |
| 25 | CONSTRAINT 违反导致事务整体回滚 | 改写 | `constraint: empty aggregate ...`；`case battle: step 5 invariant rollback ...`；`case quest: rollback fixture ...` | 提交前对重新派生的草稿检查约束，违反 `E_INVARIANT` 且状态/RNG/日志零变化。 |
| 26 | FUNCTIONAL 冲突回滚且不污染状态 | 替代 | `case buy-item: full ...`（重复 add → `E_EFFECT_KEY_EXISTS`）；`effects: set/del ... duplicate write conflict` | 旧功能键冲突由 `E_EFFECT_KEY_EXISTS`/`E_EFFECT_CONFLICT` 替代。 |
| 27 | ROLL 确定性并由种子控制，重放逐事实一致 | 改写 | `random: deterministic mulberry32 ...`；`replay: tampered tables/args/diff ...` | R1 用确定性整数 `RANDOM` + mulberry32 单步；PRNG 状态/抽取入日志，重放逐项比对。 |
| 28 | 内容包替换不改规则即改变游戏事实 | 改写 | `case quest: complete success ...`、`case battle: skip-dead NextTurn fixture`、`case quest: reward item already owned ...` | 多个内容包 fixture 替换初始行不改系统规则，验证语义由数据驱动。 |
| 29 | 终端命令通过 COMMAND 声明映射到动作 | 改写 | `three example models ...`（commands 摘要）；`cli: spawn validate / run --json / query / replay`、`rework A10`（objects/table/save/load 子进程）；三案例命令执行 | `COMMAND` 无执行体、一一映射到 `OPERATION`（映射结构/遗漏/重复报 `E_SEM_BAD_COMMAND`，数量 `E_SEM_ARITY`，类型 `E_TYPE_MISMATCH`）；CLI 仅 `require('./host/api')` 并走 Host API。 |
| 30 | 宝可梦式：属性克制 + 伤害公式 + 证明树 | 替代 | 伤害公式由 `case battle: rules` 覆盖；证明树后置（同 #20） | R1 只保留三案例；属性克制/宝可梦示例不进入 R1，证明能力未实现。 |
| 31 | D&D 式：掷骰优势 + 检定结果确定性 | 后置 | R2+（多骰/优势重掷语义需另行冻结） | R1 只提供单个整数 `RANDOM(lo, hi)`；多骰取高/优势规则未冻结。 |
| 32 | EFFECTS 数值参数支持已绑定变量上的算术表达式 | 改写 | `case buy-item: full ...`（`gold - total`）；`case battle: step 1 ...`（`turn + 1`） | 单行 `set/add/del` 的表达式求值保留。 |
| 33 | EFFECTS 表达式引用未绑定变量报 E_UNBOUND_VAR | 改写 | `sema: operation / command / query static errors`（`add S(1, nope)` → `E_SEM_UNBOUND`） | 绑定检查保留，错误码改为 `E_SEM_UNBOUND`。 |
| 34 | EFFECTS 表达式用于非数值列报 E_TYPE_MISMATCH | 改写 | `sema: operation / command / query static errors`（`set S(1).v = "x"` → `E_TYPE_MISMATCH`） | 效果表达式按目标列类型校验。 |
| 35 | 伤害与属性克制由规则推导，证明树可回溯 | 替代 | `case battle: rules` 覆盖伤害规则；证明树后置（同 #20） | 案例二规则已验证；证明/属性克制示例不在 R1。 |
| 36 | 击倒前不可领经验；击倒后经验累计、防重复领取并触发阶段迁移 | 后置 | 未进入 R1 三案例；无内置 PHASE（ADR-0015） | 依赖旧 PHASE 与宝可梦成长模型，R1 不做；阶段机已废弃。 |
| 37 | 升级：等级+1、经验扣阈值、HP 上限按规则重算 | 后置 | R2+ 示例/规则扩展 | 非三必验案例内容；R1 只实现最小纵切。 |
| 38 | 进化：改变物种/类型后派生属性与伤害自动重算 | 后置 | R2+ 示例/规则扩展 | 同上；涉及更复杂派生链，不属于 R1 最小闭环。 |
| 39 | 道具加经验、耗尽后拒绝与确定性重放 | 替代 | 确定性重放由 `random: ...`、`case quest: complete ...` 覆盖；道具加经验后置 | R1 重放机制已覆盖；具体宝可梦道具逻辑不进入 R1。 |
| 40 | 内容包替换不改规则即可改变成长曲线与进化链（含属性变化） | 改写 | 内容替换机制由 #28 的 R1 fixture 覆盖；成长曲线/进化链后置 | 数据驱动机制保留，具体成长/进化模型属 R2+。 |
| 41 | 影响分析：规则改动可静态定位下游规则、动作与约束 | 后置 | R2/R3 `impact` 工作包 | R1 Host API 最小集不含 `impact`。 |
| 42 | 优势检定：两次掷骰写入同一动作日志并取较高值，重放一致 | 后置 | R2+（多骰/优势语义）；R1 多步日志/重放由 `random: ...` 覆盖 | R1 允许多次 `WHERE` 抽取并记录 `rngDraws`，但优势取高规则未冻结、不在 R1 示例。 |
| 43 | 劣势检定与中毒豁免劣势由状态驱动；无对应状态则不可用 | 后置 | R2+ 状态/示例工作包 | 非三必验案例；状态驱动优势规则不在 R1。 |
| 44 | 行动点耗尽后不可再行动（零副作用），end_turn 按内容包上限恢复 | 后置 | R2+（资源/回合示例）；不可用零副作用机制已由案例覆盖 | 具体行动点/end_turn 规则不在 R1。 |
| 45 | 法术位耗尽后施法 UNAVAILABLE 且零副作用 | 替代 | `case battle: step 3 unavailable ...`（MP 不足 → `UNAVAILABLE`） | R1 案例二以 MP 检查覆盖同类资源不足不可用语义。 |
| 46 | 命中/未命中以 pending 事实声明式结算，不引入条件效果原语 | 后置 | R2+ 示例/语义扩展 | pending 结算模型未进入 R1 三案例。 |
| 47 | 状态在 end_turn 按定义递减，并改变后续动作可用性 | 后置 | R2+ 状态示例工作包 | 状态递减与回合结算不在 R1。 |
| 48 | 替换内容包即可切换眩晕状态，不改规则；眩晕阻断行动 | 替代 | 内容包替换机制由 #28 覆盖；眩晕状态后置 | 数据驱动机制保留；具体眩晕规则不在 R1。 |
| 49 | 终端命令映射 + 多步动作日志确定性重放 | 改写 | `case quest: complete ...`（2 步重放）；`cli: spawn validate / run --json ...`；`random: ...`（2 步 RNG 重放） | R1 覆盖 COMMAND 映射、多步动作日志与重放，CLI 改为 Host API 客户端。 |
| 50 | 证明树与影响分析覆盖派生状态、动作、约束与阶段 | 后置 | R2/R3 `prove/impact`；无 PHASE | 分析类 Host API 不在 R1；阶段机已废弃。 |
| 51 | PROPERTY MAX 在内容包装载期校验；全灭触发阶段迁移并锁定动作 | 替代 | 内容不变量由 `sema: content contract errors` / `case quest: ... SingleRequirement` 覆盖；PROPERTY/PHASE 废弃 | R1 不实现 PROPERTY 与内置 PHASE；内容期约束由 `E_CONTENT_*`/`E_CONTENT_INVARIANT` 表达。 |
| 52 | 规范中所有 CHALK 系统示例与内容包示例均 0 错误编译 | 改写 | `three example models load...`；`host: validate valid/invalid...`；`cli: spawn validate ...` | R1 只覆盖三必验案例；用 validate/装载测试替代“编译”表述（解释器直解，无编译产物）。 |
| 53 | snapshot → verify → deserialize 往返：事实、RNG、阶段、动作日志完全一致 | 改写 | `host: save.save / save.load ...`；`save: makeRuntimeFromSave restores ...`；`replay: ...` | R1 存档无 phase 字段；验证表/RNG/revision/actionLog 往返一致，阶段机已移除。 |
| 54 | checksum 覆盖 EDB / 阶段 / RNG / 种子 / 动作日志，篡改任一字段即 E_CHECKSUM | 改写 | `save: format/checksum/contract/invariant errors`（`E_SAVE_CHECKSUM`） | R1 checksum 覆盖存档 JSON（存档表/RNG/revision/actionLog/版本/内容包），不含静态表与 phase。 |
| 55 | PROPERTY DEFAULT 补齐缺失字段并重算校验和；补齐后再次载入稳定 | 废弃 | —（R4 迁移链/默认值机制另议） | R1 存档契约要求字段完整，缺字段拒绝而非自动补齐；无 PROPERTY 机制。 |
| 56 | 契约检查拒绝越界、类型错误、功能冲突、阶段异常与不变量违反 | 改写 | `save: format/checksum/contract/invariant errors`；`host: save.load ...` | R1 覆盖未知字段、格式/版本/内容包不匹配、非存档表、类型/键、日志 revision 链、约束违反；无 phase/functional 字段。 |
| 57 | 迁移链 0.9→1.0：rename_pred / del_fact / set_phase / add_fact 生效并重算 checksum | 后置 | R4 迁移链工作包 | R1 明确不做迁移链（冻结规范 §8）；存档格式固定为 `formatVersion:1`。 |
| 58 | map_value 通用值映射；无迁移路径 E_SAVE_VERSION；未知操作 E_MIGRATION_OP | 后置 | R4 迁移链工作包 | 同上；R1 `E_SAVE_FORMAT`/`E_SAVE_CONTRACT` 仅覆盖当前格式校验。 |
| 59 | 迁移确定性：同输入两次迁移输出逐字节一致 | 后置 | R4 迁移链工作包 | R1 无迁移执行；确定性原则已用于存档序列化/重放。 |
| 60 | replaySave 逐事实一致；篡改日志时给出首个失败步骤与 explainUnavailable | 改写 | `replay: tampered tables/args/diff -> E_SAVE_REPLAY_MISMATCH at first step`；`host: command dryRun/unavailable/explainUnavailable` | R1 重放逐步比较结果/revision/RNG/存档表（diff 影子表），首个不一致带 `step/reason`。 |
| 61 | CLI 实跑：save → load → replay → migrate → load 迁移存档全链路 | 后置 | R1 已覆盖 `validate/run/execute/query/replay`（`cli: spawn validate / run --json / query / replay`）与 `objects/table/save/load`（`rework A10` CLI 子进程）；`migrate` 后置 R4 | 迁移步骤属于 R4；R1 CLI 全经 Host API，`--json` 输出统一包络；`save`/`load` 仅覆盖“保存→读取”闭环，不等于迁移链。 |

## 备注

- R1 新测试总数 54 项（首版 43 项 + 审查返工回归 11 项 `rework A01–A11` + `rework A13`），命令 `node tests/run.js`，当前结果 `total=54 passed=54 failed=0 skipped=0`。
- 旧测试中「保留」类语义（词法位置、规则安全域、分层、约束回滚、REQUIRES 不可用、确定性重放、存档校验和、COMMAND 映射）均已在新测试中改写覆盖；没有仅以旧测试仍在归档中充当 R1 证据的情况。
