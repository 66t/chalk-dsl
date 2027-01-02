# CHALK 0.6 增量规范（卷 A 增补草案：假设状态目标）

> 状态：**草案 DRAFT（未生效，仅作 L2.0 立项闸门材料 2/4）**。经闸门通过后才转为正式增量规范并落地实现；未通过则本文件只作历史草案留存。默认语言版本仍为 0.4，须显式 `--lang 0.6` / `CHALK_LANG=0.6` / `createHost({ lang: '0.6' })` 启用。
> 基线：[CHALK-SPEC-v0.4.md](CHALK-SPEC-v0.4.md)（卷 A + 卷 B 逐字内嵌 v0.3）与 [CHALK-SPEC-v0.5-ADDENDUM.md](CHALK-SPEC-v0.5-ADDENDUM.md)（S-17 条件效果，本草案不改动它）。本文件**不修改** 0.4/0.5 规范及其冻结卷 B，不进入 `v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链；对外发行基线仍为 0.4。
> 依据：2027-01-02 将死复核（4 个 CLI 探针分别报 `E_SEM_SUBQUERY` / `E_SEM_UNSAFE_NEGATION` / `E_SEM_AGG_POSITION`）、`docs/0.2/01-DIRECTION-CORRECTION.md` §6.2 X7/C6、`examples-v0.4/five-games/xiangqi/system.chalk:102`「将死全称判定需 NOT EXISTS 组合，本样本以宿主判死后调用」、CHARTER 公理 D。
> 定位：本增补只补「**规则层假设状态求值**」一层（L2）。规则内聚合 / 全称量化（P-02-10 / T4）不在本草案内，也不被本草案依赖——将死的全称由现行分层否定（`NOT HasEscape(side)`，`side` 已绑定）表达，见 S-18-10。

---

## S-18-01 版本与门控

1. `src/core/lang.js` 单一来源新增 edition `0.6`（`languageVersion: "0.6"`）；保留字仍为 `IF` / `ELSE` / `VIEWER`（3 个，**0 新保留字**）。`AFTER` 为**上下文关键字**（不入 `reserved`）：仅在目标位置且紧随 `{` 时识别为假设目标（S-18-02）。
2. 0.6 ⊇ 0.5 ⊇ 0.4：`is02()` / `is03()` / `is04()` 在 0.6 下为真，0.5 语言面（S-17 条件效果）在 0.6 下同样可用；`is06()` 仅 0.6 为真；`DEFAULT_EDITION` 仍为 `0.4`。
3. 0.1–0.5 在目标位置遇到 `AFTER {` 一律报 `E_PARSE_EXPECTED`，消息含 `--lang 0.6` 与当前版本（与 S-17-01.3 同口径）。
4. 0.6 存档信封仍 11 字段、Host 响应信封仍 13 字段，`languageVersion` 为 `"0.6"`；J3 离线重标目标不含 0.6。

## S-18-02 语法

```ebnf
RuleItem  ::= Goal | IfBlock | HypoGoal
HypoGoal  ::= 'AFTER' '{' DeltaItem+ '}' Goal
DeltaItem ::= <OP-06 既有三形式之一：add Name(ExprList) | del Name(ExprList)
               | set Name(ExprList) ('.' Ident '=' Expr | '{' AssignList '}')>
Goal      ::= <0.4 既有目标：Atom | 'NOT' Atom | 'EXISTS' '(' Query ')'
               | 'NOT' 'EXISTS' '(' Query ')' | Compare | InGoal>
```

1. `AFTER` 仅允许出现在 `RULE` 体、`CONSTRAINT` 体与 `OPERATION.REQUIRES` 的目标序列中（三者同为"声明式目标序列"）。不得出现在 `WHERE`、`EFFECTS`、`IF` 条件、查询子句/视图/派生表、`TEMPLATE` 体非规则语句与宏目标表；违规报 `E_PARSE_UNEXPECTED`（旧 edition 按 S-18-01.3 报 `E_PARSE_EXPECTED`）。
2. **作用域只覆盖紧随其后的单个 `Goal`**：`AFTER { … } G1 G2` 中 G1 在假设状态求值，G2 回到基础状态；需要在假设状态同时验证多条件时，写辅助规则再由单个目标引用。
3. `DeltaItem` 的语法、列/键/类型规则与 `OPERATION.EFFECTS` 完全一致（OP-04/OP-06）；`AFTER { }` 空块、`AFTER` 后缺 `Goal` 均报 `E_PARSE_EXPECTED`。
4. 上限：单个 `HypoGoal` 的 `DeltaItem` 至多 64 条；`HypoGoal` 嵌套深度（含内层再出现 `HypoGoal`）至多 4 层；超限报 `E_TEMPLATE_LIMIT`（沿用 S-17-02 的限值口径，0 新错误码）。
5. `AFTER` 后不跟 `{` 时仍为普通标识符：允许存在名为 `AFTER` 的表/列/规则/变量，`AFTER(x)` 按原子解析，不构成假设目标。

## S-18-03 语义：局部 overlay（`S ⊕ D`）

1. 设当前求值状态为 S（读路径查询与 `dryRun` 为当前提交状态；`REQUIRES` 求解为事务草稿；提交前规则重导与约束检查为草稿，OP-01）。`AFTER D G` 的语义：**在 S ⊕ D 上求值 G 是否存在解**；`S ⊕ D` 称假设状态。
2. 编辑集 D：每个 `DeltaItem` 的键值与写入值由块外已绑定变量与常量求值（构造时快照，不求 `RANDOM`、不改 S）。`set` 改一行若干非键列，`del` 删一行，`add` 插一行，列/键/类型规则同 OP-06。
3. **块内不重叠**：同一 `HypoGoal` 内同一 `(表, 键)` 至多出现一次（`add` 与 `set` / `del` 同键同样视为重复），否则装载期报 `E_EFFECT_CONFLICT`。由此块内条目**无书写顺序语义**（公理 B）。嵌套块中，内层可编辑外层已编辑的同一键。
4. **假设状态上的派生**：全部规则/视图在 `S ⊕ D` 上按现行语义重新求值（分层、递归最小不动点、否定均不变）。语义上等价于把 S 换成 `S ⊕ D` 再做一次求值；实现允许缓存/增量，但必须与「完全重新求值」**可观察等价**（结果、证明、预算判定一致，见 S-18-06.2）。
5. **总性（失败关闭）**：`DeltaItem` 不能应用（`set` 键无命中、`del` 键无命中、`add` 键已存在）时，该假设目标**无解**——不报错、不抛 `E_EFFECT_*`、不中止求值。理由：候选键来自外层已绑定正原子，正常情况下可应用；内层面对外层已删除/改键的世界按无解处理。
6. **不导出绑定**：`Goal` 内新绑定的变量是局部存在变量，不向块外导出；块外只可读 `AFTER` 之前已绑定的变量。规则头变量若仅在假设目标内绑定，按 RULE-03 报 `E_SEM_UNBOUND`。
7. **无副作用**：假设求值不写草稿/存档、不改 `revision`、不追加 `actionLog`、不推进 `rng`、不进 `diff`；`AFTER` 不是效果，操作 `EFFECTS` 的写集与 `claimWrite` 不含假设块内的编辑。
8. **嵌套**：`AFTER D1 { … AFTER D2 { G } … }` 表示在 `S ⊕ D1 ⊕ D2` 上求值 `G`；内层键值可引用外层已绑定变量（包括外层 `Goal` 之前已绑定者；见 S-18-04.2）。

## S-18-04 静态检查与分层

1. 编辑集校验沿用效果的静态检查：表不存在 `E_SEM_UNDEFINED`；目标为静态表 `E_WRITE_STATIC`；键元数 `E_SEM_ARITY`；类型 `E_TYPE_MISMATCH`；`set` 更新键列 `E_SEM_KEY_UPDATE`、重复列 `E_SEM_DUPLICATE`、空赋值 `E_SEM_UNBOUND`。
2. 安全性：delta 的键实参/赋值表达式与 `Goal` 中引用的一切变量，必须由 `AFTER` 之前的正原子或赋值绑定（阶段①②），否则装载期 `E_SEM_UNBOUND`。`Goal` 内部新绑定的变量不满足块外使用（S-18-03.6）。
3. 禁项（与现行规则一致，0 新码）：delta 与 `Goal` 内不得出现 `RANDOM`（`E_RANDOM_POSITION`）、聚合（`E_SEM_AGG_POSITION`）、`VIEWER`（`E_SEM_UNDEFINED`）、相关子查询（RULE-10 `E_SEM_SUBQUERY`）。
4. **依赖边与分层**：规则 R 体内 `AFTER D G` 给 R 到 G 所引用的每个关系记一条**按极性的依赖边**（G 中 `NOT P` / `NOT EXISTS` 记负边；`EXISTS` 内关系记正边）；D 只引用表，不产生规则依赖边。
5. **禁止递归穿过假设目标**：在 RULE-04 的依赖图 SCC 中，若任一含 `HypoGoal` 的规则处于环上（即该规则传递依赖自身且路径经过假设目标），装载期报 `E_SEM_UNSTRATIFIED`。含假设目标的规则可被其他规则正/负引用（按第 4 条入层），自身不得处于递归环。
6. `AFTER` 是目标不是表达式：不改变 RULE-10 / QRY-05 的聚合位置规则，不引入新的查询语境。
7. 否定形式：**不存在 `NOT AFTER`**。需要"假设不成立"时，写含 `AFTER` 的辅助规则，再对该规则关系做分层否定（如 S-18-10 的 `NOT HasEscape(side)`）。`AFTER { … } NOT P(…)` 与 `AFTER { … } NOT EXISTS (…)` 合法（属于 `Goal` 既有形式）。

## S-18-05 求值、证明与元数据

1. 求解：`HypoGoal` 在规则实现序列中作为"过滤目标"求解——对每个外层当前绑定构造 `S ⊕ D` 并在其上求 `Goal` 的解；有解则绑定延续，无解则丢弃该绑定（同普通目标失败）。外层不新增绑定，故其书写位置不改变解集（沿用 E-14：三阶段是实现顺序，不是语义优先级）。
2. 等价要求：对块外只暴露"该绑定下 `G` 在 `S ⊕ D` 是否可满足"；不泄漏假设世界里的其他绑定或中间计数。
3. 证明树：`prove` 在假设目标处输出 `hypo` 节点，含 delta 摘要（表、键、改动列；嵌套按层序展开）与 `Goal` 的子证明（其关系在假设状态下成立）；`nodes` 计入 `hypo` 节点；`proven:false` 时失败归因指向首个失败目标（可为 `Goal` 内的目标）。
4. `analyze.explainUnavailable` 的 `failedGoal` 可为假设目标或其后目标，语义不变；`citations` 不新增类型。
5. `objects.describe` 的规则条目/列/依赖投影按现行规则统计（假设目标计入依赖）；**不新增 Host 方法（仍 21）、不新增响应字段（信封 13 字段不变）**。

## S-18-06 确定性、预算与重放

1. 假设求值是"当前状态 + 确定性编辑集"的纯函数：同状态、同规则、同绑定 → 同结果；与目标书写顺序无关。
2. 预算：假设状态重导的求解步数计入现行求值预算与 `E_EVAL_LIMIT` 判定；任何缓存/增量实现不得改变可观察的 `E_EVAL_LIMIT` 触发行为。
3. `SAVE` / `replay`：存档格式与 11 字段不变；`replay` 逐步重算时假设目标按同语义重算，`verified` 判定与 `checksum` 不变；0.1–0.5 存档与模型行为零改动。
4. 事务：`REQUIRES` 中假设目标不满足 → `UNAVAILABLE`，`failedStage`/`failedGoal` 指到假设目标；`dryRun` 只读、不消耗随机、不推 `revision` 的现行契约不变（OP-03）。

## S-18-07 可见性与读路径

1. 假设目标与其所属求值**同模式**：`phase:'query'` 读路径（`table.read` / `query.run` / `analyze.prove`）为 actor 裁剪模式；写路径、约束、存档、`replay`、`verify` 为系统模式（S-09-04 不变）。
2. 假设状态上的读取与基础状态同口径裁剪：被裁剪的行既不可被 `Goal` 的正/负原子读到，也不可作 delta 的命中目标（`set`/`del` 对不可见行无解）；缺视角维持 fail-closed（`E_ARG_MISSING`）。
3. 可见性对抗零回归：既有可见性对抗点与 R5 34/34 在 0.6 下全部保持。

## S-18-08 红线

1. **0 新错误码**（仍 104）：复用 `E_PARSE_EXPECTED` / `E_PARSE_UNEXPECTED` / `E_SEM_UNDEFINED` / `E_SEM_ARITY` / `E_TYPE_MISMATCH` / `E_SEM_UNBOUND` / `E_SEM_DUPLICATE` / `E_SEM_KEY_UPDATE` / `E_WRITE_STATIC` / `E_SEM_UNSAFE_NEGATION` / `E_SEM_UNSTRATIFIED` / `E_SEM_SUBQUERY` / `E_SEM_AGG_POSITION` / `E_RANDOM_POSITION` / `E_EFFECT_CONFLICT` / `E_EVAL_LIMIT` / `E_TEMPLATE_LIMIT`。
2. **0 新保留字**（仍 `IF` / `ELSE` / `VIEWER`）；`AFTER` 为上下文关键字。
3. **0 新 Host 方法**（仍 21）；响应信封 13 字段、存档信封 11 字段不变。
4. `v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链与卷 B 零改动；`tests/` 冻结区零改动；0.1–0.5 行为逐字段不变。

## S-18-09 明确不做（本增补边界）

- 不做规则内聚合 / 计数 / 全称量词 / `ARGMAX`（T4 / A2a，另案）；
- 不做 `NOT AFTER`、不做 `AFTER {…} {G1 G2}` 多目标块；
- 不做相关子查询、不做跨表谓词、不做世界编号维度（不引入 `w` 参数或一等假设世界）；
- 不做 `WHERE` / `EFFECTS` / 查询 / 视图 / 模板体位置的 `AFTER`；
- 不做假设块写静态表、不做 `ORDER BY`、不做运行期一等规则对象 / 规则库（ADR-0030 口径不变）；
- 不改 `RANDOM` 位置规则（DEC-28 / OP-04 不变）。

## S-18-10 示例：将死（验收样板，语法示意）

```chalk
# InCheck(side)：某方王所在格被对方任意棋子攻击（按棋种写攻击枚举辅助规则）
RULE InCheck(side) { ... }

# HasEscape(side)：存在一个走法，走后本方的王不再被将
RULE HasEscape(side) {
  Piece(m, side, kind, x, y)
  Offset(kind, dx, dy)
  x2 = x + dx
  y2 = y + dy
  OnBoard(x2, y2)
  NOT OwnAt(side, x2, y2)                       # 空格
  AFTER { set Piece(m) { x = x2, y = y2 } } NOT InCheck(side)
}
RULE HasEscape(side) {
  Piece(m, side, kind, x, y)
  Piece(c, _, _, x2, y2)                        # 吃子：同时删被吃子
  Offset(kind, dx, dy)
  x2 = x + dx
  y2 = y + dy
  AFTER { set Piece(m) { x = x2, y = y2 }, del Piece(c) } NOT InCheck(side)
}

# 将死 = 正被将 ∧ 没有任何解将应手（全称由现行分层否定表达，不需要聚合）
RULE Checkmate(side) {
  InCheck(side)
  NOT HasEscape(side)
}
```

说明：上例只示语义形状，`InCheck` / `OnBoard` / `OwnAt` 的棋种枚举为既有规则写法。分层：`InCheck`(0) → `HasEscape`(1，其负边指向 `InCheck`) → `Checkmate`(2，负边指向 `HasEscape`)；无环、无递归穿过假设目标，满足 S-18-04.4/5。`NOT InCheck(side)` 内 `side` 已在块外绑定，满足 S-18-04.2；`HasEscape(side)` 的首参 `side` 由正原子绑定，`NOT HasEscape(side)` 满足 RULE-02。

## S-18-11 条款↔测试互查（实施时建 `tests-v0.6/`，当前均「待建」）

| 条款 | 测试（草案） |
|---|---|
| S-18-01 版本/门控；S-18-02.5 上下文关键字 | T-66-01 |
| S-18-02.1/2/3 语法、作用域单目标、空块/缺目标 | T-66-02 |
| S-18-02.4 上限（64 条 / 嵌套 4 层） | T-66-03 |
| S-18-04.1/2/3 静态校验与安全、禁项 | T-66-04 |
| S-18-04.4/5 分层与「递归不穿假设目标」 | T-66-05 |
| S-18-03.1/2/4/6 `S⊕D` 求值、不导出绑定 | T-66-06 |
| S-18-03.3 块内不重叠（`E_EFFECT_CONFLICT`） | T-66-07 |
| S-18-03.5 总性（无命中 → 无解）与嵌套 | T-66-08 |
| S-18-03.7 无副作用（写集/`revision`/`actionLog`/`rng`/`diff`） | T-66-09 |
| S-18-05 证明树、`explainUnavailable`、元数据 | T-66-10 |
| S-18-06 预算/`E_EVAL_LIMIT`、存档与 `replay` | T-66-11 |
| S-18-07 可见性同模式、裁剪、对抗点 | T-66-12 |
| S-18-10 将死验收样板（xiangqi + chess 改写） | T-66-13 |
| S-18-08 红线（0 新错误码 / 保留字 / Host 方法 / 信封） | T-66-14 |

## S-18-12 待闸门确认的开口项（草案默认值，可被立项评审改写）

| # | 开口项 | 草案默认 | 备选 |
|---|---|---|---|
| O1 | 原语拼写 | `AFTER { … } Goal` | `UNDER` / `WITH` / `IN STATE`（均为上下文关键字，须 0 新保留字） |
| O2 | delta 失败语义 | 无解（失败关闭） | 抛既有 `E_EFFECT_*` 中止 |
| O3 | 允许位置 | `RULE` / `CONSTRAINT` / `REQUIRES` | 仅 `RULE` 体（更小切片） |
| O4 | `add` 是否进首批 | 进（与 OP-06 同语法） | 首批只开放 `set`/`del`（升变留给操作） |
| O5 | 嵌套深度 / delta 条数 | 4 层 / 64 条 | 1 层 / 16 条（更保守的首批切片） |
| O6 | 语义等价实现策略 | 先全量重导（正确性基线），成本探针后再决定缓存 | 直接上缓存/增量 |
