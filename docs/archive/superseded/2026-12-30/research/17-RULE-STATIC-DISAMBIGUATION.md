# CHALK 规则静态消歧清单与错误码提案（L1 · 配套 16 号）

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

> **状态：v1（2026-12-29，M0 · P-2 交付）**。依据 [CHALK-0.2-PLAN](../../../history/CHALK-0.2-PLAN.md) §2.3/§2.4 与决策门 D-01…D-09 已按建议默认批准（D-02 先修订后接受）。
> **定位**：是 [16-RULE-DATA-MODEL.md](16-RULE-DATA-MODEL.md) v1（Rule 数据结构 L1）的配套**静态消歧清单**：对「什么情况报错、什么情况唯一归约、在哪个时机判」给出逐条判定。
> **边界**：**只提案，不动 0.1 冻结面**——不改 0.1 的 104 个错误码、不改已冻结规范条款、不改运行时（`src/`）与 Host API。本章 7 个提案码**尚未存在**于 `docs/ERROR-CODES.md`；进入规范须等 M2 决策门（P-6）与另立 Accepted ADR。
> **来源**：[16-RULE-DATA-MODEL.md](16-RULE-DATA-MODEL.md)（这是它的配套件）、[CHARTER](../../../../CHARTER.md) §5 语义确定口径与 §6 术语表、[ADR-0021](../adr/0021-rule-artifact-vs-execution-ir.md)、[ADR-0022](../adr/0022-page-rulebase-structure.md)、[composition-bench](../../../../research/composition-bench/README.md)（10 类 12 例的 `override-tie` 为 unsupported 的反例证据）。

---

## 0. 一页纸

1. **不按书写顺序猜语义**：书写顺序、文件名顺序、声明先后、对象遍历顺序都不产生语义。
2. **能静态判定的歧义 → 装载期报错**（本节 §3 的 12 条 SD 规则）；**静态不可判、仅值依赖的歧义 → 求值期失败关闭（fail-closed）报错**（§4），绝不静默多解。
3. **可确定性归约的歧义 → 唯一归约**：并集（`union`）、取最值（`max`/`min` 同值并列）、空集不兜底（D11）、显式 `rank` 或显式 `deterministic_id`（§2 表）。归约结果全部进 `Result`（`contributions` / `winners` / `blocked`），可审计。
4. **提案错误码 7 个候选、保留 6 个**（§6）：`E_POLICY_CONFLICT`、`E_OVERRIDE_TIE`、`E_TIER_CYCLE`、`E_STACKING_CONFLICT`、`E_RULE_ID_DUPLICATE`、`E_LIFECYCLE_INVALID`（**不保留** `E_RULE_TIE`，理由见 §6.3）。经 `grep` 实测与 0.1 的 104 码 **0 冲突**（§6.4）。
5. 与 0.1 的关系：0.1 四构件模型**不会触发**这些提案码；仅当 Rule 数据结构被投影/接入（L2 · M1 · P-3 原型，或 M2 · L3 进语言）时才启用检查。互斥/不变量冲突沿用既有 `E_INVARIANT`，引用/类型错误沿用 0.1 既有码。

---

## 1. 边界与原则

- **适用范围**：L1 概念规格的检查清单；供 L2（P-3 内存投影与静态检查）与 L3（若 M2 决定进语言）实现时对齐。**本文件不实现检查器**。
- **三条原则**：
  1. **声明与顺序无关**（16 号 §1 `layer` 派生、勘误 E-14）：声明层解集与书写顺序无关；操作层的顺序由 `OPERATION` 显式序列承担，不回流为声明层顺序。
  2. **可判定 → 静态报**：只要不依赖具体数据值就能发现冲突/歧义，一律在**装载期**（LoadModel / 静态检查器）报错，不推迟到运行时。
  3. **不可静态判定 → fail-closed**：仅值依赖的歧义在**求值期**报错并停止该次求值（无部分写入），同时把并列/被挡者写入 `Result.blocked[]`；**不做猜测性兜底**（D11）。
- **检查时机三档**：
  - **装载期**（记 `static`）：结构、引用、声明一致性；
  - **求值期**（记 `eval`）：依赖数据值的并列、冲突；
  - **不检查（唯一归约）**（记 `reduce`）：语义由组合代数（16 号 §5）唯一定义，不报错也不猜。

---

## 2. 「歧义 → 报错还是唯一归约」总判定表

| # | 歧义 / 冲突情形 | 处置 | 时机 | 提案码 / 结果 | 依据 |
|---|---|---|---|---|---|
| A1 | `kind` 与 `policy` 越界组合（如 `DERIVE` 用 `add`、`INVARIANT` 用 `override`、`FACT` 用 `add`） | **报错** | 装载期 | `E_POLICY_CONFLICT` | 16 §1 允许 policy 子集 |
| A2 | 同 `Subject`、同 `tier` 的规则使用**不同 `policy`** | **报错** | 装载期 | `E_POLICY_CONFLICT` | D9 / 16 §5.1 步骤 1 |
| A3 | `MODIFY` 规则缺少显式 `policy`（add/mul/max/min/override 不可猜） | **报错** | 装载期 | `E_POLICY_CONFLICT` | §3 SD-01 缺省规则 |
| A4 | `tie_break` / `rank` 声明在 `policy≠override` 的规则上，或同 Subject 同 tier 的 override 规则 `tie_break` 配置不一致 | **报错** | 装载期 | `E_OVERRIDE_TIE` | 16 §5.2、§2 |
| A5 | `policy=override` 同 Subject 同 tier 并列（不同值），`tie_break=error`：**静态可判** | **报错** | 装载期 | `E_OVERRIDE_TIE` | D-03 默认 `error` |
| A6 | 同上，但**仅值依赖**（重载值拼接后才可判） | **报错（fail-closed）** | 求值期 | `E_OVERRIDE_TIE` + `Result.blocked[]` 列并列 ruleId | 16 §5.2 |
| A7 | `tie_break=explicit_rank` 且 `rank` 缺失或同 Subject 同 tier 重复 | **报错** | 装载期 | `E_OVERRIDE_TIE` | 16 §2 |
| A8 | `tie_break=deterministic_id` 并列 | **唯一归约**（按稳定 `id` 字典序取一，非书写顺序） | reduce | `Result.winners` 记胜出者 | D12 |
| A9 | 跨 `tier` 的覆盖/叠加（低 tier 先合、高 tier 后合） | **唯一归约**（升序管线） | reduce | `Result.value` + `contributions` | 16 §5.1、§5.5 |
| A10 | 数字 `tier` 与显式相对偏序（`higher_than`）成环，或偏序不可判定 | **报错** | 装载期 | `E_TIER_CYCLE` | D8 / 16 §5.5 |
| A11 | 未写 `tier` | **唯一归约**到缺省 `tier=0`（不猜优先级） | reduce | 同 tier 按 `policy` 代数 | 16 §2 `tier` 缺省 |
| A12 | 同 Subject 同 tier 的 `add` 规则 `stacking` 声明不一致，或 `cap(n)` 的 n 不一致 | **报错** | 装载期 | `E_STACKING_CONFLICT` | 16 §5.3 |
| A13 | `refresh` 声明在 `stacking=none/stack` 上（仅 `cap(n)` 有意义） | **报错** | 装载期 | `E_STACKING_CONFLICT` | 不保留「写了没用」的隐性约定 |
| A14 | 同一 `Page` 内 `RuleId` 重复 | **报错** | 装载期 | `E_RULE_ID_DUPLICATE` | 16 §2 Identity |
| A15 | `lifecycle` 取值非法，或 `ttl` 未与 `EXPIRE` 搭配，或 `EFFECT` 声明声明层 lifecycle | **报错** | 装载期 | `E_LIFECYCLE_INVALID` | 16 §2 / §5.4 |
| A16 | `DERIVE`（`union`）同名/同 Subject 多来源 | **唯一归约**为集合并（顺序无关） | reduce | `contributions` 逐条列出 | 16 §5.1 |
| A17 | `max` / `min` 同值并列 | **唯一归约**（值相同不构成冲突；`winners` 列全部并列者，按稳定 id 排序） | reduce | `Result.winners` | 16 §5.1、§5.2 |
| A18 | 无来源 / 空集（`add` 无贡献、`mul` 无因子、`max/min` 无候选） | **唯一归约**：不隐式兜底；是否给默认值由规则显式声明 | reduce | `contributions=[]`，`value` 为基础值/无结果 | D11 |
| A19 | `mutex` 互斥对在数据上同时命中 | **拒绝**（事务回滚，沿用 0.1） | 求值期 | **沿用** `E_INVARIANT`（0.1 既有码） | 16 §5.1、不改冻结面 |
| A20 | `GATE` 同时有「准入」与「禁止（`forbid`）」 | **唯一归约**：禁止优先于准入，被挡者进 `Result.blocked`（原因 `forbid`） | reduce | `Result.blocked` | 16 §1 GATE / §5.1 |
| A21 | `when` 条件为常量表达式 | **唯一归约**：装载期折叠为 true/false（false 即规则不生效，记 `blocked` 原因 `condition`） | 装载期 | — | 16 §2 `Applicability.when` |
| A22 | `when` 条件依赖数据值 | **唯一归约**：求值期**只求一次**；不满足 → 记 `blocked` 原因 `condition`，不重入、不猜上下文 | 求值期 | `Result.blocked` | 16 §2 |
| A23 | 规则体引用未定义谓词/列/变量、类型不符 | **报错** | 装载期 | **沿用** 0.1 既有码（如 `E_SEM_UNDEFINED`/`E_TYPE_MISMATCH`） | 0.1 既有语义 |
| A24 | `RelationEdge` 悬空引用，或 `excludes` 非对称、`overrides` 跨 tier 却无 `tier` 关系 | **报错** | 装载期 | 悬空引用沿用 `E_SEM_UNDEFINED`；关系语义冲突用 `E_POLICY_CONFLICT`（§3 SD-12） | 16 §3 |

---

## 3. 装载期静态消歧规则清单（SD-01 … SD-12）

> 每条 SD 规则给「条件 → 处置（码 / 归约）→ 时机」；L2（P-3）静态检查器可直接按本表实现诊断（是否接入规范码表见 §6.5）。

| 编号 | 检查项 | 触发条件 | 处置 / 错误码 | 时机 |
|---|---|---|---|---|
| **SD-01** | kind ↔ policy 合法性 & 缺省 | `policy` 不在 16 §1 该 kind 的允许子集；或 `MODIFY` 未显式给 `policy` | `E_POLICY_CONFLICT`（装载期） | 装载期 |
| | **缺省细则**（补 16 §2 未写明项） | `FACT→none`；`DERIVE→union`；`GATE→union`；`INVARIANT→union`；`MODIFY` **无缺省必须显式**；`EFFECT` 不参与 policy | 越界或 `MODIFY` 缺失 → `E_POLICY_CONFLICT` | 装载期 |
| **SD-02** | 同 Subject 同 tier 单一 policy | 同一 `Subject`、同一 `tier` 下存在 ≥2 条规则且 `policy` 不全相同 | `E_POLICY_CONFLICT` | 装载期 |
| **SD-03** | override 并列与 `tie_break` | （静态并列）同 Subject 同 tier 下 `policy=override` 规则 ≥2 条且 `tie_break=error`（可判并列时）；或同组 `tie_break` 配置不一致；或 `tie_break`/`rank` 出现在非 override | `E_OVERRIDE_TIE` | 装载期 |
| **SD-04** | explicit_rank 完备性 | `tie_break=explicit_rank`：`rank` 缺失，或同 Subject 同 tier 内 `rank` 重复 | `E_OVERRIDE_TIE` | 装载期 |
| **SD-05** | tier 静态偏序无环 | 由数字 `tier` 与显式相对偏序（`higher_than`）构成的比较图存在环，或存在不可判定比较（无关系且不同 Subject 的跨对象比较不做约束） | `E_TIER_CYCLE` | 装载期 |
| | **判定算法**（L2 实现） | 对目标 Subject 的规则构造有向图：边「低 tier → 高 tier」；数字 tier 提供全序基线，相对边 `tier(a) > tier(b)` 追加；拓扑排序不可完全消去 → 环（报码）。数字 tier 天然无环，无相对边时无需检查 | — | 装载期 |
| **SD-06** | stacking 一致性 | 同 Subject 同 tier 同 `policy=add` 的规则：`stacking` 声明不一致，或 `cap(n)` 的 n 不同；或 `refresh` 出现在 `stacking=none/stack` 上 | `E_STACKING_CONFLICT` | 装载期 |
| **SD-07** | lifecycle 合法性 | `lifecycle ∉ {PERSISTENT, ATTACH, DETACH, EXPIRE}`；`DETACH` 在无对应 `ATTACH` 规则时出现；`ttl` 非 null 但 `lifecycle≠EXPIRE`；`EFFECT` 规则声明声明层 lifecycle | `E_LIFECYCLE_INVALID` | 装载期 |
| **SD-08** | RuleId 唯一 | 同一 `Page` 内两条 Rule 的 `Identity.id` 相同（跨 Page 允许） | `E_RULE_ID_DUPLICATE` | 装载期 |
| **SD-09** | `when` 闭合与求值点 | `when` 引用未绑定变量/未定义谓词/类型不符 → 沿用 0.1 既有码；`when` 为常量 → 折叠；`when` 含数据依赖 → 标记求值期一次求值 | 沿用码 / reduce | 装载期（判定求值点） |
| **SD-10** | 组合声明的无冗余性 | `tie_break` 仅 `policy=override` 合法；`rank` 仅 `tie_break=explicit_rank` 合法；`refresh` 仅 `stacking=cap(n)` 合法；`ttl` 仅 `lifecycle=EXPIRE` 合法（越界分别走 SD-03/SD-06/SD-07 的码，不另立码） | 复用对应码 | 装载期 |
| **SD-11** | 空集语义显式 | 不得为「无来源」隐式补默认值；需要默认值须由规则自行显式声明（如 `default` 表达式）；否则按 D11 空贡献 | reduce（不报错） | reduce |
| **SD-12** | RelationEdge 完整性 | `from/to` 指向不存在的 RuleId/Subject → 沿用 `E_SEM_UNDEFINED`；`excludes` 未成对闭合 → `E_POLICY_CONFLICT`；`overrides` 边两侧无 tier 差且无 `tie_break` 消解 → `E_OVERRIDE_TIE` | 见左 | 装载期 |

**「报错 / 归约」一致化**：本表每一条都只用三种处置之一——`报错（装载期）`、`报错（求值期 fail-closed）`、`唯一归约（reduce）`；没有第四种「按书写顺序取先/后」的处置。

---

## 4. 求值期（fail-closed）歧义处置

只有 §2 表中 A6（值依赖的 override 并列）与 A19（mutex 数据冲突，沿用 `E_INVARIANT`）等**值依赖**冲突落在求值期：

1. **判定点**：求值同名 Subject 的 `policy` 归约时；条件（`when`）只在其**固定求值点**求值一次。
2. **处置**：报错并**终止本次求值**（事务不提交、`revision` 不变、无部分写入——与 0.1 事务语义一致）；`Result.blocked[]` 列出并列 `ruleId` 与原因（`tie` / `mutex` / `forbid` / `condition` / `cap`）。
3. **不静默**：任何情况下不得「取第一条/取最后一条/取遍历到的第一个」；若并列本身可由 `explicit_rank` 或 `deterministic_id` 预先声明消解，应在声明期显式写出，而不是运行时临时猜。
4. **可重放**：给定数据与种子，唯一归约与 fail-closed 报错均确定；不引入随机或时间依赖（`RANDOM` 仅限 `WHERE`，0.1 既有约束不改）。

---

## 5. 双人标注冲突记录流程（16 号 §8 引用点）

16 号 §8 的 12 例打标要求「12/12 唯一」。为防止单作者自证，第二人对 12 例的标注按本流程处理：

1. **盲标**：第二人只读 [16-RULE-DATA-MODEL.md](16-RULE-DATA-MODEL.md) §1/§2/§8 的字段定义与 `composition-bench/cases/<name>/` 的源码，独立给出每例的 `Subject / Meaning.kind / layer / policy / tier / tie_break / stacking / lifecycle / RelationEdge / Result 关键字段`；不参考第一人的 §8 表。
2. **逐字段比对**：以 §8 表为基准，任何字段不同即记一条「标注冲突」（不因「意思差不多」放过）。
3. **分歧定性**（二选一，不降精度）：
   - **(a) 规格已明确** → 错标方按 16 号 §1/§2 改标，记为「笔误」；
   - **(b) 规格有歧义/未覆盖** → 记「待裁定」，**不自行折中**；进入第 4 步。
4. **裁定**：由项目负责人（或 0.2 决策门）在两条路中选一：① 细化 16 号的字段定义（并回改本文件消歧条目）；② 修改该案例源码使其在 L1 下无歧义（改 `cases/<name>/` 并重跑 0.1 判定，保持 10 pattern / 1 unsupported / 1 partial 的口径不变）。
5. **落账与关闭**：冲突记录追加到 [composition-bench README](../../../../research/composition-bench/README.md) 的「打标复核记录」表（日期 / 案例 / 字段 / 双方标注 / 定性 / 裁定），并同步 16 号 §8；**全部冲突关闭且复标一致后**，才能写「12/12 唯一标注通过」。
6. **当前状态（如实）**：M0 内已完成第一作者 12 例逐例打标（16 号 §8）与自检唯一性；**第二人盲标尚未执行**（按 0.2 计划在 M0 末 / M1 初执行，不作为 M0 出口判据的已完成项先造记录）。有差异即按本流程处理。

---

## 6. 错误码提案

### 6.1 提案码表（6 个）

| 提案码 | 含义（一句话） | 触发时机 | 关联 SD/条目 | 0.1 现状 |
|---|---|---|---|---|
| `E_POLICY_CONFLICT` | kind 与 policy 不合法/越界；同 Subject 同 tier 混用不同 policy；`MODIFY` 缺 policy；`excludes` 非对称 | 装载期 | SD-01/02/12；A1–A3 | **不在 0.1**（提案） |
| `E_OVERRIDE_TIE` | override 并列（静态可判或值依赖）；`explicit_rank` 缺失/重复；同组 `tie_break` 配置不一致 | 装载期 / 求值期 | SD-03/04/12；A4–A7 | **不在 0.1**（提案） |
| `E_TIER_CYCLE` | tier 偏序成环或不可判定 | 装载期 | SD-05；A10 | **不在 0.1**（提案） |
| `E_STACKING_CONFLICT` | 同 Subject 同 tier 的 stacking / cap(n) 声明冲突；`refresh` 声明在非 `cap(n)` 上 | 装载期 | SD-06/10；A12–A13 | **不在 0.1**（提案） |
| `E_RULE_ID_DUPLICATE` | 同一 Page 内 `RuleId` 重复 | 装载期 | SD-08；A14 | **不在 0.1**（提案） |
| `E_LIFECYCLE_INVALID` | lifecycle 取值/kind 限制/`ttl` 搭配违规 | 装载期 | SD-07/10；A15 | **不在 0.1**（提案） |

### 6.2 沿用 0.1 既有码（不新增）

| 情形 | 沿用码 | 说明 |
|---|---|---|
| `mutex` 数据命中冲突 | `E_INVARIANT` | 0.1 既有语义，语义不变 |
| 未定义谓词/列/变量、类型不符 | `E_SEM_UNDEFINED` / `E_TYPE_MISMATCH` 等 | 0.1 既有码，不改 |
| `RANDOM` 出现在 `WHERE` 之外等 | `E_RANDOM_POSITION` | 0.1 既有码，不改 |

### 6.3 不保留 `E_RULE_TIE` 的理由

原候选 `E_RULE_TIE`（「两条规则结论相反、分不出谁赢」）不单独设立——它已被现有语义**唯一覆盖**，再立一个码反而制造第二语义来源：

- `GATE` 的「准入 vs 禁止」→ **禁止优先于准入**（16 §1/§5.1），无需报错；
- `mutex` 互斥冲突 → 沿用 `E_INVARIANT`（§6.2）；
- `override` 并列 → `E_OVERRIDE_TIE`（§6.1）。

### 6.4 与 0.1 的 104 码零冲突（实测）

`docs/ERROR-CODES.md` 现有 104 个码（`grep -c '^| \`E_' docs/ERROR-CODES.md` → 104）；上述 6 个提案码在该文件中**均为 0 命中**（无重名、无前缀冲突）。`E_RULE_TIE` 同样 0 命中但按 §6.3 **不保留**。

### 6.5 进规范的条件与路径（不越过冻结面）

- **现在**：仅作为 L1 提案存在于本文件；**不写入** `docs/ERROR-CODES.md`、不改 `tests/conformance/error-codes.js`；0.1 行为与测试零改动。
- **M1（P-3）**：L2 原型内部可用同名诊断对象（不导出到 Host API、不进规范码表），由 `prototypes/rule-model/` 自己的检查器产出。
- **M2（P-6 之后）**：只有当 L3 决策为「进语言」并另立 **Accepted ADR** 时，才把这些码（经复核后）写入 `docs/ERROR-CODES.md` 与规范，随之补 conformance 用例；若决策为「留模式库 + 检查器」，这些码只留在 L2 检查器中，永不进规范码表。

---

## 7. 确定性七项 ↔ 消歧规则映射（对应 16 号 §5.6）

| 确定性检查（七项） | 落实方式 | 对应规则/码 |
|---|---|---|
| 语法结构唯一 | 同段文本只有一个解析结构（0.1 既有 parser 不改） | 0.1 既有 |
| 标识符引用唯一 | 引用必须闭合到已定义实体；悬空/多义报错 | SD-09、SD-12；沿用码 / `E_RULE_ID_DUPLICATE` |
| 类型推导唯一 | 字段/表达式类型唯一（0.1 既有类型检查） | 0.1 既有 |
| 规则种类明确 | `Meaning.kind` 六类唯一来自 16 §1；kind↔policy 合法 | SD-01；`E_POLICY_CONFLICT` |
| 组合方式明确 | 同 tier 单一 policy、跨 tier 升序管线、并列/叠层显式 | SD-02/03/04/06；`E_POLICY_CONFLICT` / `E_OVERRIDE_TIE` / `E_STACKING_CONFLICT` |
| 求值顺序明确 | 声明层与顺序无关；tier 偏序无环、可判定 | SD-05；`E_TIER_CYCLE` |
| 不按上下文猜设计意图 | 缺省/空集/并列/refresh 均须显式或报错，不做兜底 | SD-01/10/11；D11 |

---

## 8. 验收与落位

1. §2 总表覆盖 16 号 §5 全部分段（组合代数、tie_break、stacking、lifecycle、tier、确定性）的歧义情形；每条只有「报错（时点）/ 唯一归约」两种处置之一；
2. §3 的 SD 规则可被 L2（P-3）直接实现为诊断；每条有唯一码或明确 reduce；
3. 6 个提案码经实测与 0.1 104 码无冲突（§6.4），且不在任何 0.1 代码/测试/规范中引用；
4. 第二人标注冲突流程在 §5 写明；当前状态如实标「尚未执行」；
5. 不改 0.1 冻结面（错误码/规范/Host API/运行时）；任何码的规范入账只在 M2 决策门后按 §6.5 进行。

---

## 9. P-6 裁定补注（2026-12-29，[ADR-0024](../adr/0024-p6-modifier-composition-delivery.md) Accepted）

| 项 | 裁定 | 对本文的影响 |
|---|---|---|
| **M-03**（SD-06 / SD-10 `refresh`） | `cap(n)` 是硬上限；`ADD_STACK` 仅允许 `stacking=stack`；`REFRESH`/`IGNORE` 仅允许 `stacking=cap(n)`；`cap(n)+ADD_STACK` 报 `E_STACKING_CONFLICT` | `check.js` SD-06/SD-10 已按此收紧；`stacking=stack` 上配 `ADD_STACK` 合法（保留无上限语义） |
| **M-02**（SD-07 `DETACH` 配对） | L2 解释为**内存事件流配对**：`DETACH` 必须命中已激活 Instance，未配对报 `E_LIFECYCLE_INVALID`；不做规则声明级配对 | 与 0.1 单规则组同时承载 attach/detach 两态一致；若未来 L3 进语言，须另立 Accepted ADR 前移检查 |
| **§6.5 落位分支** | P-6 采用「留模式库 + 静态检查器」，故走 §6.5 的模式库分支：6 个提案码**仅留在 L2 检查器诊断**，永不进入 0.1 规范 104 码、错误码文档与 conformance | 不新增规范错误码；0.1 冻结面零改动 |

M-01（`max/min` 贡献级口径）的裁定见 [16 号 §11](16-RULE-DATA-MODEL.md)。
