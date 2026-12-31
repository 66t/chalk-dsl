# 13 CHALK 0.2 规范版本草案（R1 定稿）

> 编号：13（0.2 收尾配套，0.2 规范版本草案）｜状态：**定稿（v1.0，R1 冻结，2026-12-31；仍为"草案定稿"，不是已发布规范）**｜版本：v1.0（R1 定稿）
> R1 定稿（2026-12-31）：DEC-01…23 已全部决议（[11](11-DECISIONS.md)）；§9 六问结案；语言版本取值定为 **`languageVersion = "0.2"`**（§5）；条件糖条文（§3）、边界函数条文（§4）、版本策略附录（§5）定稿；§7 升级为**条款↔测试互查骨架**（T-06/T-07/T-14）；全部 `待决策`/`待规范` 占位已消解（§9.3 定稿结论）。
> 上游：[06 IF/ELSE 与条件表达模型](06-IF-ELSE-MODEL.md) §4/§6、[07 HP 与边界语义](07-HP-BOUNDARY-SEMANTICS.md) §4/§6、[08 架构影响报告](08-ARCHITECTURE-IMPACT.md)（EXP-01/A1、EXP-02/B1、EXP-03/C4、EXP-10）、[09 表达成本](09-EXPRESSION-COST.md)、[10 路线图](10-ROADMAP.md)（R1/R2）、[11 决策清单](11-DECISIONS.md)（DEC-01/02/03/04/16/21）、[12 阶段五原型](12-STAGE5-PROTOTYPE.md)
> 基线：0.1 规范 `docs/spec/CHALK-SPEC-v0.1.md` **冻结不动**（DEC-04）。本定稿是 **R2/R3 实现的唯一规范依据**；R2 实现期间只接受勘误级修订（带 §10 变更记录）；0.2 正式规范文件 `docs/spec/CHALK-SPEC-v0.2.md` 在 R2/R3 收口时合并新建，不改 v0.1。
> 证据：阶段五组合原型（沙箱 `.chalk-tmp/stage5/proto`，评估用、不进入主干）：`data/stage5/S5-exp09.json` 19/19、`S5-combo.json` 3/3、`S5-reg.txt` 回归 20/20、`S5-diag.json` 负例诊断 5/5。
> 状态标注：`定稿条款` / `原型已验证（v1.1）` / `R2 实现` / `R2 补测`。**本定稿是 0.2 规范版本草案的定稿，不是已发布规范；对外不得引作发布规范**（0.x 期间口径见 [VERSIONING](../VERSIONING.md) §3）。
> **R2 实现期（2026-12-31 起）**：0.2 版本文件 [CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md) 已建；`languageVersion = "0.2"` 已落地（RM-21）；0.2 测试套件 `tests-v0.2/` 已建（T-14 18/18）。
> **R3/RM-35 收口（2026-12-31，0.2 内部发布）**：0.2 规范正文已并入单文件 [CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md)（卷 A 0.2 增补条款 + 卷 B v0.1 全文逐字内嵌，`SPEC-VERSION: 0.2` / `RELEASED: 2026-12-31`），发布说明 [RELEASE-NOTES-v0.2.md](../RELEASE-NOTES-v0.2.md)；**本文件保留为 R1 定稿工作稿与 R2/R3 变更记录**（冲突时以单文件规范为准）。

---

## 1. 范围与定位

本定稿定义 0.2 规范版本相对 0.1 的**新增语言表面与语义说明**（增量式，非全文重述；未涉及部分沿用 0.1 规范），范围仅限：

1. **条件糖**（S-06）：`IF / ELSE IF / ELSE` 规则体目标块，脱糖为同名互补规则（来源 06 方案 B）；
2. **边界函数**（S-07）：标量 `MAX(a,b)`、`MIN(a,b)`、`CLAMP(x,lo,hi)`（来源 07 推荐 C4）；
3. **边界语义三分**的说明性条款（计算/截断/不变量；不新增执行机制）；
4. 与 0.1 的关系（冻结、版本标识、兼容策略；§5）；
5. 配套测试骨架（§7）与迁移要求（§6）。

**不在本定稿范围**（见 §8）：条件效果、目标型 IF 条件、`CASE`、析取 `OR`、批量写、规则内聚合、可见性、模板/宏扩展、版本迁移工具的具体实现、HP 特例（一律不做）。

**版本标识**：0.1 的 `languageVersion` 为 `"0.9-r1"`（`src/persist/save.js:9`、`src/sema/analyzer.js:536`）。**0.2 定稿取值为 `languageVersion = "0.2"`**（DEC-16 决议 A，R1 定稿冻结；写入/校验/兼容规则见 §5）。

---

## 2. 变更摘要表（定稿）

| 编号 | 变更 | 类型 | 0.1 现状 | 0.2 定稿 | 原型状态 | 决策/归属 |
|---|---|---|---|---|---|---|
| **S-06-01** | 规则体条件块 `IF/ELSE IF/ELSE` | 核心语法糖（L1，脱糖到核心 AST） | 同名多规则 + 互补比较 | 表层 `IF` 块，parser 脱糖为同名互补 `RULE` | 原型已验证（A1/S5：19/19、3/3） | DEC-02 已决（定位②+形态 B）；R2/RM-22 |
| **S-07-01** | 标量边界函数 `MAX/MIN/CLAMP` | 核心通用数值能力（L1） | `MAX/MIN` 仅聚合；`MAX(0,x)` 报 `E_SEM_AGG_POSITION` | 2 参 `MAX/MIN` 标量 + 3 参 `CLAMP` | 原型已验证（C4/S5） | DEC-03 已决（C4）；R2/RM-23 |
| **S-07-02** | `MAX/MIN` 聚合/标量分派 | 语义说明（分派） | 按名判聚合 | 1 参查询聚合不变；2 参标量；规则体 1 参仍 `E_SEM_AGG_POSITION` | 原型已验证（conformance 514/514；S5 全量 20/20） | DEC-03 已决；R2/RM-23 |
| **S-07-03** | 计算/截断/不变量三分（说明性） | 规范说明 | 约束被当业务边界（HP 回滚） | 三分职责；约束只拦非法状态 | 现行写法已验证（01/05）；新写法样例见 07 | DEC-03/04 已决；R3 迁移 |
| **S-07-04** | 错误码 | 沿用既有 | — | 0 个新错误码（见 §4.4，全部沿用 0.1 的 `E_TYPE_MISMATCH`/`E_SEM_ARITY`/`E_SEM_AGG_POSITION`） | 通过（§4.4 定稿） | DEC-03 已决；R2/RM-23 |
| **S-07-05** | 诊断位置与元数诊断修正 | 诊断要求 | — | 糖面/函数错误带源位置并给正确错误码 | 原型已验证（v1.1：修 2 条、1 条定案沿用既有诊断；S5-diag 5/5） | DEC-03 已决；R2 测试 T-06-08、T-07-04 |
| **S-VER** | 版本标识与旧档兼容 | 版本政策 | 严格比对 `"0.9-r1"` | `languageVersion = "0.2"` + 策略 A（J1+J3），反向格见 §5.3 | 已验证（08 EXP-10 J1/J3） | DEC-16 已决 A；R1 定稿取值 `"0.2"`；R2/RM-21、R5/RM-52 |
| **S-06-02** | 条件效果（`EFFECTS` 内 `IF`） | 草案外（未纳入） | 只能 `REQUIRES` | 不纳入本定稿 | 未做 | DEC-21 已决：首批不做；E-A 为 R2/RM-24 条件性 |

---

## 3. S-06：条件糖（`IF / ELSE IF / ELSE`）

### 3.1 词法（定稿）

- 关键字表新增 `IF`、`ELSE`（48 → 50，`core/lexer.js`，与原型 `ARM-s5.patch` 一致）；`ELSE IF` 为两 token 组合（中间允许空白/换行），不新增 `ELSEIF` 关键字。
- 0.1 规范文本冻结；`IF`/`ELSE` 仅在 0.2 语言版本下为保留字。0.1 基线（`examples/`、`tests/`、`docs/spec/`）**无** `IF`/`ELSE` 作标识符（grep 0 处），0.1 示例/测试在 0.2 引擎下不发生标识符冲突；0.1 存档另按 §5 版本策略（J1 拒 / J3 重标）处理。
- 词法约束：`IF`/`ELSE` 不得作表/列/规则/操作/命令/变量/枚举名；`ELSE` 后只接 `IF` 或 `{`（否则 `E_PARSE_EXPECTED`，带位置）。

### 3.2 语法（定稿）

```ebnf
RuleDecl  ::= "RULE" Name "(" [ ArgList ] ")" "{" RuleItem* "}"
RuleItem  ::= Goal | IfBlock
IfBlock   ::= "IF" Condition "{" RuleItem* "}"
              ( "ELSE" "IF" Condition "{" RuleItem* "}" )*
              [ "ELSE" "{" RuleItem* "}" ]
```

- `IfBlock` 仅允许出现在 `RULE` 体顶层（`RuleItem` 位置）；**不**允许出现在 `EFFECTS`、`WHERE`、`CONSTRAINT`、查询 `SELECT`、模板体（模板体条件属 M-10 缺口，另议）。
- `Condition` 一期（0.2 定稿）限定为**单个比较目标** `a op b`，`op ∈ {=, <>, <, <=, >, >=}`；操作数与 0.1 表达式相同（变量为前序目标已绑定变量、字面量、枚举、常量）。二期（R2+ 按需，**不在本定稿范围**；DEC-02 附项）扩展为"单个可否定目标"：原子/`NOT` 原子/`EXISTS`/`NOT EXISTS`/`IN`/`NOT IN`；禁止复合布尔表达式（`AND/OR/NOT` 组合）作条件。
- 不引入 `CASE`、`THEN`、`ELSEIF` 关键字；析取 `OR` 不引入（P-02-25 维持不做；DEC-15）。
- 嵌套 `IfBlock` 合法（`RuleItem` 递归），展开规则见 §3.3。

### 3.3 语义与脱糖（规范性，定稿）

设规则体为 `P  IF c1 {B1} ELSE IF c2 {B2} … ELSE {Bn}  S`（`P`/`B*`/`S` 为合取目标序列，`ci` 为条件）：

```text
RULE R(h) { P IF c1 {B1} ELSE IF c2 {B2} … ELSE {Bn} S }
  ⇒ RULE R(h) { P  c1  B1  S }
    RULE R(h) { P ¬c1  c2  B2  S }
    ...
    RULE R(h) { P ¬c1 … ¬c(n-1)  Bn  S }
```

- `¬ci` 为语法取反：比较翻转操作符（`=`↔`<>`、`<`↔`>=`、`<=`↔`>`）；二期目标型按 §3.2 的对偶写法（原子↔`NOT` 原子、`EXISTS`↔`NOT EXISTS`、`IN`↔`NOT IN`）。
- 无 `ELSE`：不生成最后一条补集分支；条件均不满足的绑定在该规则上**无解**（不是默认值、不是错误）。
- 嵌套 `IfBlock`：对外层展开后的每条规则递归展开至无 `IfBlock`。
- 脱糖产物是**既有 `Ast.RuleDecl` 与既有目标种类**；不新增持久 AST 节点；`canonical.js`/`analyzer.js`/`eval.js`/`prove.js` 不识别 `IfBlock`。
- 产物的源跨度（span）取分支条件/分支块源位置（用于诊断与 `prove` 归因）。

### 3.4 作用域与绑定（定稿）

| 规则 | 规范要求 | 原型状态 |
|---|---|---|
| 条件变量已绑定 | `Condition` 中变量必须由 `IF` 之前的 `P` 绑定（或为字面量/枚举/常量）；否则 `validate` 报 `E_SEM_UNBOUND` | 继承既有（脱糖后条件目标排在 `P` 后，由 analyzer 检查） |
| 块后共享 | `S` 对全部分支生效（合取） | 已验证 |
| 分支出口一致 | 若 `S` 或外层使用某变量，该变量必须在**每条**分支被绑定；否则 `validate` 报 `E_SEM_UNBOUND`（既有诊断；脱糖后逐条规则自然生效）。**0.2 不新增专用诊断 `E_SEM_BRANCH_BINDING`**（DEC-02 已决；若 R2 实测诊断可读性不足，按 11 DEC-02 在 RM-25 条件性再评估，须同步改本定稿与 11） | 既有 `E_SEM_UNBOUND` 兜底；专用诊断未实作（不做） |
| 头变量 | 头变量为规则输出，不得在 `IF` 条件中作输入（与 0.1 模型一致；输入参数化是 EXP-04/D2 独立议题） | 继承既有 |
| 嵌套 | 允许；条件只能引用其外层已绑定变量 | 已验证（原型递归展开） |

### 3.5 默认值、集合与多解（定稿）

- **无隐式默认值**：省略 `ELSE` = 该分支无解；不引入 `NULL`/`COALESCE`。
- **分支互斥**：同一绑定下至多一个分支成立（由累积否定前缀保证）；不存在"声明顺序优先"。
- **分支内多解**：与普通规则同语义（查询返回多行；操作 `EFFECTS` 多解仍按 0.1 报 `E_AMBIGUOUS_BINDING`；DEC-17 已决：0.2 不做受限批量写，E1 列 R4 候选）。
- **集合谓词**：`EXISTS`/`IN` 仅作为二期条件形态（不在定稿范围）；`ALL` 等量词不引入（沿用辅助规则写法）。

### 3.6 确定性、安全与证明（语义保持；定稿）

| 项 | 要求 | 证据 |
|---|---|---|
| 书写顺序无关（K1） | 展开后与手写同名规则并集不可区分；声明重排结果一致 | EXP-02/B1 `s2-neg-if-reordered` 3/3 |
| 分层/否定安全（K2） | 展开产物为普通规则，照常受 `E_SEM_UNSAFE_NEGATION`/`E_SEM_UNSTRATIFIED` 检查 | EXP-02/B1 否定探针 3/3；S5 回归 20/20 |
| 确定性重放（K3） | 纯装载期变换，不读 RNG/时间/文件；同源每次展开逐字节一致 | S5 回归 20/20 |
| 幂等/版本（K4） | 不新增存档字段、不改提交流水线、不改 `diff`/幂等指纹（`languageVersion` 按 §5 统一升版，与糖无关） | 原型零改动 runtime/save/diff/replay |
| 可证明（K5） | `prove R(...)` 按糖后规则名与分支目标给出证明树 | EXP-01/A1；A1 未改 `prove.js` |
| 诊断质量（K6） | 糖面语法错误带 `IF` token 源跨度；分支内语义错误带分支内源跨度；不报在内部节点 | **原型已验证（v1.1）**：`bad-if` → `E_PARSE_EXPECTED` line 5 col 11（条件节点 span）；T-06-08 |

### 3.7 错误与诊断（S-06，定稿）

- 语法面：`IF` 后非可比较表达式、块不闭合、`ELSE` 后非 `IF`/`{` → `E_PARSE_EXPECTED`，必须带位置（v1.1 原型已带位置；`bad-if` line 5 col 11）。
- 语义面：沿用 `E_SEM_UNBOUND`、`E_SEM_UNSAFE_NEGATION`、`E_SEM_UNSTRATIFIED`、`E_AMBIGUOUS_BINDING`；`E_SEM_BRANCH_BINDING` 按 DEC-02 决议 **0.2 不新增**（分支出口不一致由既有 `E_SEM_UNBOUND` 兜底，R2/RM-25 再评估）。
- `IF` 出现在非 `RULE` 体顶层位置（`EFFECTS`/`WHERE`/`CONSTRAINT`/`SELECT`/模板体）→ 解析期 `E_PARSE_*`，带位置（T-06-09）。

### 3.8 条件效果（S-06-02，未纳入）

本定稿**不包含** `EFFECTS` 内 `IF`。三选项（E-A runtime 草稿过滤 / E-B 现状替代 / E-C 规则化派生值）见 06 §3.2.8；**DEC-21 已决议：0.2 首批不做**（E-B/E-C 为现状替代，E-A 作 R2 条件性任务 RM-24 评估，须验原子/幂等/重放）。若做，另出条款并过 08 核心锚点③（提交流水线）。

---

## 4. S-07：标量边界函数（`MAX / MIN / CLAMP`）

### 4.1 定义（规范性，定稿）

```text
MAX(a, b)        = a >= b ? a : b
MIN(a, b)        = a <= b ? a : b
CLAMP(x, lo, hi) ≡ MIN(MAX(x, lo), hi)
```

### 4.2 类型、元数、位置、求值（定稿）

| 项 | 规范 | 原型状态 |
|---|---|---|
| 类型 | 实参与返回值均为数值（0.1 数值类型为 `Int`）；非数值 → `E_TYPE_MISMATCH` | 已验证（`bad-type`/`bad-clamp-type`，带 line/col） |
| 元数 | 标量 `MAX/MIN` 必须 2 参；`CLAMP` 必须 3 参。`CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 非 2 参（1 参、3 参及以上）→ 沿用既有聚合语境诊断 `E_SEM_AGG_POSITION`（DEC-03 定案："非 2 参不视为标量"，不改 0.1 契约测试；见 §4.4） | 已验证（v1.1：`bad-clamp` → `E_SEM_ARITY`；`bad-max-arity` → `E_SEM_AGG_POSITION`） |
| 位置 | 所有标量表达式位置：规则体比较/赋值、操作 `WHERE`/`EFFECTS` 表达式、查询 `SELECT`/`HAVING`/`ORDER BY` 的标量表达式 | 已验证（规则体/操作；查询标量位置由 C4 conformance 覆盖） |
| 求值 | 严格求值、纯函数、无副作用、无 RNG/时间；同参同果（K3） | 已验证 |
| 嵌套 | 可嵌套；实参内不得含聚合（查询语境聚合仍限聚合位置，既有 `E_SEM_AGG_POSITION`/嵌套限制不变） | 已验证（`MIN(max_hp, hp - dmg)`、`CLAMP(...)`） |
| `lo > hi` | 不报错：按等价式 `MIN(MAX(x,lo),hi)` 求值（结果恒为 `hi`）；调用方负责 `lo <= hi`。**0.2 不做字面量静态检查**（无新错误码；若 R2 后发现可用性需要，另立条款） | 设计（等价式）；R2 按 T-07-02 补用例 |
| 布尔/逻辑 | 数值函数，非短路算子，不参与 `AND/OR/NOT` 语义 | 设计 |

### 4.3 与聚合的分派（规范性，定稿）

- 查询语境的分组聚合位置中，1 参 `MAX(expr)`/`MIN(expr)` 仍为聚合，语义与 0.1 完全一致（`AGG_FUNCS` 保留）。
- 2 参 `MAX(a,b)`/`MIN(a,b)` 在任何标量表达式位置（含查询的标量位置）为标量函数，**不再报 `E_SEM_AGG_POSITION`**。
- 规则体内 1 参 `MAX(expr)`/`MIN(expr)` 及**非 2 参**（3 参及以上）`MAX/MIN` 仍报 `E_SEM_AGG_POSITION`（DEC-03 定案；0.1 契约保持；规则内聚合是 P-02-10 独立议题，见 11 DEC-18）。
- `CLAMP` 不是聚合函数，不进入 `AGG_FUNCS`；不得在聚合位置（如 `SELECT CLAMP(x)` 无分组语义）误用（由既有位置规则约束；R2 按 T-07-04 补测）。

### 4.4 错误码矩阵（定稿；0 新错误码）

| 情形 | 定稿规范 | 0.1 既有/原型实测 | 处理 |
|---|---|---|---|
| `MAX(1,2)` 类型错误（如 `MAX("a",1)`） | `E_TYPE_MISMATCH` | 原型 `E_TYPE_MISMATCH`（带位置） | 保留（T-07-04） |
| `CLAMP(x,lo,hi)` 类型错误 | `E_TYPE_MISMATCH` | 原型 `E_TYPE_MISMATCH` | 保留（T-07-04） |
| `CLAMP(x,lo)` / `CLAMP(x)` 元数错 | `E_SEM_ARITY` | 原型 v1.1 `E_SEM_ARITY`（"CLAMP 需要 3 个参数 (x, lo, hi)，实际 2"；v1.0 为 `E_SEM_UNDEFINED`） | **已修（v1.1）**：analyzer 对 `CLAMP` 非 3 参显式报 `E_SEM_ARITY` |
| 规则体 `MAX(x)`（1 参） | `E_SEM_AGG_POSITION` | 既有行为 | 保留（0.1 契约） |
| 规则体 `MAX(a,b,c)`（3 参） | **`E_SEM_AGG_POSITION`（DEC-03 定案：非 2 参不视为标量，沿用既有聚合语境诊断）** | 原型 `E_SEM_AGG_POSITION` | **定案不改码**（改 `E_SEM_ARITY` 须同步改 0.1 契约测试） |
| `CLAMP` 出现在聚合位置 | 既有位置诊断（`E_SEM_AGG_POSITION`） | 未实测 | R2 测试补齐（T-07-04） |
| 规则体 `MAX(x)` 聚合 | `E_SEM_AGG_POSITION` | 既有 | 保留 |

> 定稿确认：S-06/S-07 **不新增错误码**；上表全部沿用 0.1 的 104 码中的 `E_TYPE_MISMATCH`/`E_SEM_ARITY`/`E_SEM_AGG_POSITION`，诊断均须带 `line/col`（经 `S5-diag` 5/5 验证）。

### 4.5 原型偏差与收尾状态（`S5-diag.json`，v1.1）

| 偏差（v1.0） | v1.1 结果 | 处理 |
|---|---|---|
| `bad-if` 非比较 IF 条件报 `E_PARSE_EXPECTED` 但 `line/col=null` | `line 5 col 11`（条件节点 span） | **已修**：parser 错误位置改传 `cond.span`（正常实现取 IF 条件起点跨度，达 06 §4.4 第 8 条/K6） |
| `bad-clamp` 2 参 `CLAMP` 报 `E_SEM_UNDEFINED` | `E_SEM_ARITY`："CLAMP 需要 3 个参数 (x, lo, hi)，实际 2" | **已修**：analyzer 函数表对 `CLAMP` 校验元数 3 |
| `bad-max-arity` 3 参 `MAX` 报 `E_SEM_AGG_POSITION` | 同左 | **定案（DEC-03）**：沿用既有诊断，本条不是缺陷；规范 §4.3/§4.4 已注明"非 2 参不视为标量" |

> v1.1 后 **0 条未决原型偏差**；真实 0.2 实现仍须按 §4.4 建错误码矩阵测试（T-07-04、06 §4.4 K6），归 R2。

### 4.6 边界语义三分（S-07-03，说明性条款）

规范示例与说明采用 07 §3 的三分模型：**计算**（`WHERE` 表达式，不判定合法性）→ **截断/钳制**（`CLAMP/MIN/MAX` 映射到合法域；或 `REQUIRES` 守卫拒绝执行）→ **不变量**（`CONSTRAINT` 只拦非法状态；违反 `E_INVARIANT` 回滚）。明确：
- 业务溢出（如超额伤害）**不是**不变量违反，不得用 `CONSTRAINT` 回滚表达；规范示例使用 `CLAMP`。
- 0.1 规范 §20.4 "`hurt(9999)` → `E_INVARIANT`" 等逐字示例属于 0.1 冻结文本，**不在 0.1 原地修改**；0.2 版本以新示例替代并注明版本差异（DEC-04）。

---

## 5. S-VER：版本标识与 0.1 兼容（DEC-16 决议 A；R1 定稿）

### 5.1 版本标识（定值）

| 字段/对象 | 0.1 值 | 0.2 定稿值 | 说明 |
|---|---|---|---|
| `languageVersion`（存档顶层 / 工作区模型） | `"0.9-r1"` | **`"0.2"`** | 字符串，严格相等比对（`src/persist/save.js:79,192`）；`format`（`"chalk-save"`）、`formatVersion`（`1`）、`schemaVersion`（缺省 `1`）**不变**；`systemVersion` 仍由模型/内容声明，不由语言版本推导 |
| 规范文件 | `docs/spec/CHALK-SPEC-v0.1.md`（SPEC-VERSION 0.1，冻结） | 本定稿（增量式）+ R2/R3 收口后新建 `docs/spec/CHALK-SPEC-v0.2.md`（SPEC-VERSION 0.2，合并 0.1 与本增量） | 0.1 规范文本不动（DEC-04） |
| 产品版本 | 0.1 | 0.2（实现落地后按 [VERSIONING](../VERSIONING.md) §3 同步 README/README-NOTES/包版本等） | 0.x 期间不得称 1.0/正式版 |

**实现接触点（R2/RM-21；R1 不改 `src/`）**：`src/persist/save.js:9,40,79,192,309`（`LANGUAGE_VERSION` 常量、新写档写入、两处严格比对、导出）、`src/sema/analyzer.js:536`（模型 `languageVersion`）、`src/core/loader.js:34`、`src/host/api.js:524,856`（存档回显 / `save.inspect` / 摘要 `system.languageVersion`）。T-14-04 须核对全部回显一致。
> **R2/RM-21 已落地（2026-12-31）**：版本单一来源为 `src/core/lang.js`（`0.1 → "0.9-r1"`，`0.2 → "0.2"`；`save.js` 写入/两处比对、`analyzer.js` 模型字段、`loader.js` 摘要、`host` 回显均读它）；选择入口 CLI `--lang`、环境变量 `CHALK_LANG`、`createHost({ lang })`，默认 0.1；版本文件 `docs/spec/CHALK-SPEC-v0.2.md` 已建；套件 `tests-v0.2/`（T-14 18/18）。

### 5.2 兼容策略（A：J1 + J3）

- **J1（0.2 引擎读 0.1 档 → 拒绝）**：`languageVersion` 为 `"0.9-r1"` 的 0.1 存档在 0.2 引擎 `save.load`/`save.replay` 一律 `E_SAVE_FORMAT`（"不支持的 languageVersion"）。拒绝点在 `validateSaveEnvelope`（`save.js:79`）与 `validateSave`（`save.js:192`），位于 SAVE-02 固定校验顺序的"版本"步（先于契约/校验和）；不新增错误码。证据：EXP-10/J1（`s8`、`s8-rng` 各 0/2）。
- **J3（离线重标工具，仅语义未变档）**：离线把 `languageVersion` 重标为 `"0.2"` 并重算 `checksumOf`（排除 `checksum` 字段的规范 JSON、FNV-1a，SAVE-01/SAVE-03），新引擎 `save.load`/`save.replay` 通过（EXP-10/J3：load ok、`revision=1`、replay `steps=1`、`verified.rng=true`、`actionLog=true`）。工具是**独立离线脚本**（不改 `migrate.js` 的 6 类表数据 op、不动 `actionLog`）；实现归 R5/RM-52，接口要求见 T-14-02。
- **语义已变档不自动迁移**：条件糖与边界钳制会改变部分命令在 0.2 下的状态结果（0.1 约束回滚 vs 0.2 `CLAMP` 钳制；见 §4.6）。此类档**不适用 J3**；规范要求"明示不自动迁移 + 给出迁移说明（按 0.2 规则重建模型/内容后新建档）"（T-14-03）。
- **不做**：J2 双版本并存（需按 `languageVersion` 分派 parser/analyzer/eval，维护面大）；语义级自动迁移（`migrate.js` 6 类 op 只作用于表数据，不含信封/语义变换）。
- **内容包**：`.chalkc` 无 `languageVersion` 字段（PKG-01）；0.1 内容包是纯数据，0.2 引擎按 0.2 语言装载，无需版本处理（语义变化只体现在规则侧）。

### 5.3 反向兼容格（2 引擎 × 2 档；定稿口径）

| 引擎 \ 存档 | 0.1 档（`languageVersion: "0.9-r1"`） | 0.2 档（`languageVersion: "0.2"`） |
|---|---|---|
| **0.1 引擎** | 通过（J0 基线；EXP-10 base：`s8`、`s8-rng` 各 2/2） | `E_SAVE_FORMAT`（按严格相等比对推导；未实跑，R2 按 T-14-05 补测） |
| **0.2 引擎** | **J1**：`E_SAVE_FORMAT`（`s8`、`s8-rng` 各 0/2）；**J3** 重标后（仅语义未变档）load/replay 通过（EXP-10/J3） | 通过（0.2 新写档恒为 `"0.2"`；T-14-04） |

### 5.4 版本纪律

- 0.1 冻结面（`docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、`src/` 基线）不动；0.1 套件保持可复跑（20/20）。
- 0.2 使用独立版本文件与独立测试套件（目录与运行器归 R2/RM-21；骨架见 §7）。
- [VERSIONING](../VERSIONING.md) 的版本线在 R2 实现落地（`LANGUAGE_VERSION` 升版、`CHALK-SPEC-v0.2.md` 建立）时同步更新；**R1 不改该文件**。
- `languageVersion` 变更须同步：`save.js` 常量、`analyzer.js` 模型字段，以及存档回显/`save.inspect`/摘要断言（T-14-04）。

---

## 6. 迁移要求（定稿；R3 执行）

| 对象 | 迁移内容 | 依据 |
|---|---|---|
| 示例 5 套 + 新游戏 | HP/边界规则改 `CLAMP/MIN/MAX`；条件分支改 `IF/ELSE`（DEC-02 已采纳）；删除溢出类回滚约束（改 `CLAMP` 或不变量） | 07 §3.4、09 §3 |
| 测试/golden | 0.2 新套件按钳制语义生成期望；0.1 golden 归档保留、0.1 套件不修改 | 01 §5.1（测试/golden 13 处）；DEC-04 |
| 文档/教程/手册/演示/插件样本 | 同步新写法 + 版本注记；0.1 文档不改原文 | 01 §5.1（文档 13、演示 2、插件 3） |
| 关键字/工具 | `IF/ELSE` 高亮/补全/诊断；`MAX/MIN/CLAMP` 提示与校验（R3/RM-34 已落地：插件 0.2.1，JUnit 22/22） | 01 §5.1；10 RM-34 |
| 内容包 | 无新语法；`.chalkc` 无版本字段，0.1 内容包在 0.2 引擎按 0.2 语言可读（PKG-01） | 08 EXP-10；§5.2 |
| 0.1 存档 | **不迁移**：J1 拒绝（`E_SAVE_FORMAT`）；语义未变档可用 J3 离线重标（R5/RM-52）；语义已变档明示不自动迁移、重建后新建档 | §5.2/§5.3；DEC-16 |

> 执行状态（2026-12-31，R3/RM-31 + RM-32 + RM-33 + RM-34）：示例行已落地——`examples-v0.2/`（battle/card/pokemon/dnd 条件分支 `IF/ELSE` + HP 溢出 `CLAMP`/`MAX`，删除 4 条 HP 回滚约束；quest/buy-item/mud 原样兼容并保留不变量；另含 `tictactoe/` 新游戏）；测试/golden 行已落地——`tests-v0.2/golden/`（13 用例 / 127 步，按钳制语义生成期望，`HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative` 与溢出 `E_INVARIANT` 不再出现）+ `tests-v0.2/t32-golden.js` T-32-01…08；文档/教程/手册/演示/插件样本行已落地——0.1 文档不改原文，教程/书/手册加「0.2 版本注记」（16 点，规范 4 冻结不改）、插件样本 `chalk-demo/battle/system.chalk` 迁移 0.2 写法、新增 `scripts/demo-boundary-02.js`（0.2 边界演示）+ 0.1 基线演示保留并加注记、`tests-v0.2/t33-docs.js` T-33-01…07；0.1 `examples/`、`tests/`、golden、v0.1 规范原样归档保留（DEC-04）；落点映射见 `data/r3/rm32-landing-map.md` 与 `data/r3/rm33-landing-map.md`；关键字/工具行已落地——Rider 插件 0.2.1 支持 `IF/ELSE/ELSE IF` 高亮/解析/补全与 `MAX/MIN/CLAMP` 补全/着色/静态校验（`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`，0 新错误码），JUnit 22/22（`Syntax02Test` 10 用例），证据 `data/r3/rm34-*`。

---

## 7. 测试骨架（条款↔测试互查，R1 定稿）

> 本节是 0.2 新版本测试套件的**骨架**（R1 定稿）：给出门槛、条款组↔测试编号↔断言↔证据/归属。**测试目录与运行器已由 R2/RM-21 建立**：`tests-v0.2/`（入口 `node tests-v0.2/run.js`；独立于 `tests/`，0.1 套件与冻结面不动）；测试编号一经定稿不改号，新增用例用递增号。证据列中"原型已验证"指阶段五组合原型 v1.1（`data/stage5/`）或 08 评估臂的实测，其余标 `R2 实现` / `R2 补测`。

### 7.1 门槛（每条 R2 任务出口都须满足）

| 编号 | 门槛 | 现状 |
|---|---|---|
| **G-0.1** | `node scripts/run-all.js --with-verify` 保持 **20/20**（0.1 套件与冻结面不动；DEC-04） | 已满足（20/20） |
| **G-0.2** | `node scripts/check-doc-links.js` 0 断链、`node scripts/scan-no-game-terms.js` 0 命中 | 已满足 |
| **G-0.3** | conformance 514/514（含 `M-AGG-N3/N6/N7`、`EC-E_SEM_AGG_POSITION-POS`）、r4 225/225 | 原型已通过（C4/S5） |
| **G-0.4** | 0.2 新版本套件：下列 T-06 / T-07 / T-14 全过（R3 增 T-31/T-32/T-33/T-35） | 已满足（R2：T-14/T-06/T-07 46/46；R3：+T-31 9/9、+T-32 8/8、+T-33 7/7、+T-35 8/8 = **78/78**） |

### 7.2 S-06 条件糖（T-06）

| 编号 | 条款 | 测试 | 断言要点 | 证据/归属 |
|---|---|---|---|---|
| **T-06-01** | S-06-01 | 样本等价（旧写法 vs 糖写法） | 06 §6 样本（`CheckTotal`、`NextTurn`、`Damage`、`LegalMove`、`HandRank`、`LinePoints`、`Total`）查询/命令结果与旧写法逐项一致 | 部分已验证（09 五用例 19/19 含 `s2-if`、`hp-if`；其余 R2/RM-22） |
| **T-06-02** | S-06-01 | 否定/分层安全（K2） | 脱糖产物照常受 `E_SEM_UNSAFE_NEGATION`/`E_SEM_UNSTRATIFIED` 检查（`s2-neg-*` 探针） | 原型已验证（EXP-02/B1 3/3）；R2/RM-22 |
| **T-06-03** | S-06-01 | 书写顺序无关（K1） | `s2-neg-if-reordered`：声明重排结果与手写同名规则并集一致 | 原型已验证（EXP-02/B1 3/3）；R2/RM-22 |
| **T-06-04** | S-06-01 | 嵌套 `IfBlock` | 递归展开至无 `IfBlock`；内外层条件与绑定正确 | 原型已验证（A1 递归展开）；R2/RM-22 |
| **T-06-05** | S-06-01 | 无 `ELSE` = 无解 | 条件均不成立时该规则无解（不默认值、不报错） | R2/RM-22 |
| **T-06-06** | S-06-01 | 条件变量未绑 | `IF` 条件引用 `P` 未绑定变量 → `E_SEM_UNBOUND`（validate 期，带位置） | R2/RM-22 |
| **T-06-07** | S-06-01 | 分支出口不一致 | `S` 使用某变量而该变量未在每条分支绑定 → 既有 `E_SEM_UNBOUND`（不新增 `E_SEM_BRANCH_BINDING`，DEC-02） | R2/RM-22；RM-25 条件性 |
| **T-06-08** | S-07-05 | 糖面语法错误带位置（K6） | `bad-if`（`IF hp + 1`）→ `E_PARSE_EXPECTED`，`line/col` 非空（v1.1：line 5 col 11） | 原型已验证（S5-diag）；R2/RM-22 |
| **T-06-09** | S-06-01 | 非顶层 `IF` 被拒 | `IF` 出现在 `EFFECTS`/`WHERE`/`CONSTRAINT`/`SELECT`/模板体 → 解析期 `E_PARSE_*`（带位置） | R2/RM-22 |
| **T-06-10** | S-06-01 | 可证明（K5） | `prove R(...)` 按糖后规则名与分支目标给出证明树 | 原型已验证（EXP-01/A1，未改 `prove.js`）；R2/RM-22 |
| **T-06-11** | S-06-01 | 确定性重放与存档不变（K3/K4） | 同源每次展开逐字节一致；无新存档字段、`diff`/幂等指纹不变 | 原型已验证（S5 回归 20/20、runtime/save/diff/replay 零改动）；R2/RM-22 |
| **T-06-12** | S-06-01+S-07-01 | 组合样本 | `s5-combo`（同规则体 `IF/ELSE` + `MIN`）3/3；09 五用例 19/19 | 原型已验证（S5-combo、S5-exp09）；R2/RM-22/23 |

### 7.3 S-07 边界函数（T-07，编号沿用 [07 §6.3](07-HP-BOUNDARY-SEMANTICS.md)）

| 编号 | 断言要点（定稿口径） | 证据/归属 |
|---|---|---|
| **T-07-01** | `MAX(3,5)=5`、`MIN(3,5)=3`、相等、负数、大数 | 部分（`MIN` 用于 S5 样本）；R2/RM-23 |
| **T-07-02** | `CLAMP` 三态 `-5→0`、`5→5`、`15→10`；`lo=hi`；嵌套 `CLAMP(a+b,0,MAX(c,d))`；`lo>hi` 按等价式（结果 `hi`，不报错） | 部分已验证（`e09-hp-clamp` 3/3：80→50→0）；上界/`lo=hi`/`lo>hi`/嵌套 R2/RM-23 |
| **T-07-03** | 表达式位置：规则赋值/比较、`EFFECTS` 右值、查询 `SELECT` 标量列、`HAVING`/`ORDER BY` 标量 `MAX(a,b)` | 部分（EXP-03/C4 conformance 514/514 覆盖查询标量位置）；R2/RM-23 |
| **T-07-04** | 元数/类型错误（**DEC-03 定案**）：规则体 `MAX(1)` → `E_SEM_AGG_POSITION`；`MAX(1,2,3)`/`MIN(1,2,3)` → `E_SEM_AGG_POSITION`（非 2 参不视为标量）；`CLAMP(1,2)`/`CLAMP(1)` → `E_SEM_ARITY`；`MAX("a",1)`/`CLAMP(1,0,"x")` → `E_TYPE_MISMATCH`；`CLAMP` 于聚合位置 → `E_SEM_AGG_POSITION`；均带 `line/col` | 原型已验证（S5-diag 5/5）；聚合位置用例 R2/RM-23 补 |
| **T-07-05** | 聚合契约不变：查询 1 参 `MAX/MIN` 聚合与 0.1 一致；conformance 514/514（含 `M-AGG-N3/N6/N7`、`EC-E_SEM_AGG_POSITION-POS`） | 原型已验证（EXP-03/C4）；R2/RM-23 |
| **T-07-06** | HP 下限：80−250 → hp=0 committed、无 `E_INVARIANT`、revision+1；80−30 → 50；80−80 → 0 | 已验证（现状写法 `hp-clamp`；C4 写法 `e09-hp-clamp` 3/3）；R2/RM-23 固化 |
| **T-07-07** | HP 上限：hp 90/100 治疗 30 → 100；治疗 5 → 95 | R2/RM-23 |
| **T-07-08** | MP 守卫：mp < cost → `UNAVAILABLE`（非 `E_INVARIANT`）；mp >= cost 正常扣 | 现状已验证（05 battle 样本）；R2/RM-23 |
| **T-07-09** | 护盾吸收：盾 5 伤 8 → 盾 0 HP−3；盾 5 伤 3 → 盾 2 HP 不变；盾 0 伤 8 → HP−8 钳 0 | R2/RM-23 |
| **T-07-10** | 库存/金币：`gold < price*qty` → `UNAVAILABLE`；内容负值 `reward_qty=-1` → `E_INVARIANT` 回滚 | 现状已验证（05 `buy-item`、`quest`）；R2/RM-23 |
| **T-07-11** | 封顶守卫 vs 钳制：`REQUIRES raw <= cap` 超额 `UNAVAILABLE`（05 W5 已验证）；`MIN(raw,cap)` 超额提交为 cap | 部分已验证；R2/RM-23 |
| **T-07-12** | 回归门槛：全量 `run-all --with-verify` 20/20；0.2 新套件含上列测试；links/scan 0 | 已满足（G-0.1/G-0.2；S5-reg 20/20） |

### 7.4 S-VER 版本策略（T-14）

| 编号 | 断言要点 | 证据/归属 |
|---|---|---|
| **T-14-01** | **J1**：0.2 引擎 `load`/`replay` 0.1 档（`"0.9-r1"`）→ `E_SAVE_FORMAT`，先于契约/校验和（SAVE-02 顺序不变） | 原型已验证（EXP-10/J1）；**R2/RM-21 已建**（`tests-v0.2/t14-version.js`：load/replay/顺序 3 用例） |
| **T-14-02** | **J3**：语义未变 0.1 档重标 `"0.2"` + `checksumOf` 重算 → `load`/`replay` 通过（`verified.rng=true`、`actionLog=true`） | 原型已验证（EXP-10/J3）；R5/RM-52 |
| **T-14-03** | 语义已变档不自动迁移：明示迁移说明；按 0.2 规则重建后新写档为 `"0.2"` | **R2/RM-21 已建**（`tests-v0.2/t14-version.js`：0.2 对 0.1 档 `save.migrate` 拒绝 + 重建新写档 `"0.2"`） |
| **T-14-04** | 0.2 新写档 `languageVersion === "0.2"`；模型摘要 / `save.inspect` / 存档回显一致 | **R2/RM-21 已建**（`tests-v0.2/t14-version.js`：save/validate/inspect/load/open/v01-save 6 用例） |
| **T-14-05** | 反向格：0.1 引擎读 0.2 档 → `E_SAVE_FORMAT`（按严格比对推导，未实跑） | **R2/RM-21 已建**（`tests-v0.2/t14-version.js`：load/replay 均 `E_SAVE_FORMAT`） |
| **T-14-06** | 版本选择入口（R2/RM-21 增补）：`--lang 0.2` ≡ `CHALK_LANG=0.2`；默认 0.1；未知版本 → `E_ARG_TYPE` 拒绝 | **R2/RM-21 已建**（`tests-v0.2/t14-version.js` 5 用例） |

### 7.5 证据现状（R1 定稿时）

- 阶段五组合原型 v1.1（沙箱 `.chalk-tmp/stage5/proto`）：`S5-exp09` 19/19、`S5-combo` 3/3、`S5-reg` 20/20（elapsedMs=209992）、`S5-diag` 5/5；补丁 `ARM-s5.patch` +124 −7（仅 4 文件）。
- 08 评估臂：EXP-01/A1、EXP-02/B1、EXP-03/C4（conformance 514/514、r4 225/225、全量 20/20）、EXP-10/J1、J3。
- 0.1 冻结面与 20 项回归在本定稿时复跑仍 20/20；`conformance` 514/514、`r4` 225/225（原型时）。
- **R2/RM-21（2026-12-31）**：`tests-v0.2/` 已建，T-14-01/03/04/05（+ 增补 T-14-06）**18/18 通过**；`languageVersion = "0.2"` 落地（`src/core/lang.js`）；0.1 套件 20/20 保持。
- **R2/RM-22（2026-12-31）**：条件糖 parser 脱糖落地（`src/core/parser.js` 新增 parseRuleGoalBlock/parseIfGoal/expandRuleBranches，产物为既有 `Ast.RuleDecl`；`IF/ELSE` 仅 0.2 生效，0.1 不变）；`tests-v0.2/t06-cond.js` **T-06-01…11 11/11**（T-06-12 组合样本依赖 S-07，归 RM-23）；0.1 全量 `run-all --with-verify` **20/20**（conformance 514/514、r4 225/225）。
- **R2/RM-23（2026-12-31）**：边界函数落地（`src/sema/analyzer.js` + `src/interp/eval.js`：标量 `MAX/MIN` 2 参、`CLAMP` 3 参分派与求值；类型/元数按 §4.4；仅 0.2 生效，0.1 契约不变）；`tests-v0.2/t07-boundary.js` **T-07-01…11 16/16**；T-06-12 组合样本并入 t06（12/12）；conformance 514/514、r4 225/225、0.1 全量 `run-all --with-verify` 20/20。
- **R2/RM-26（2026-12-31）**：新版本全量回归与 09 回填。0.2 套件 `node tests-v0.2/run.js` **46/46**（T-14 18 / T-06 12 / T-07 16，套件 3 项，elapsedMs=8379）；0.1 全量 `run-all --with-verify` **20/20**（elapsedMs=182604；conformance 514/514、r4 225/225、workbench-e2e 37/37、consistency 18/18）；09 三组双实现样本在主干 0.2 复跑 **5 用例 19/19 步** + 封顶 **2 用例 6/6 步**，旧写法在 0.1 下 **2 用例 8/8 步**，输出逐项一致；版本门控实测：新写法在默认 0.1 上报 `E_PARSE_EXPECTED`（`IF`）/`E_SEM_UNDEFINED`（`CLAMP`），仅在 0.2 被接受。证据 `data/r2/`；09 已回填主干实测并修正总行口径（每文件 −1，有效行/规则数不变）。偶发 `tests/mcp` 夹具残留记 OBS-26-01（与 0.2 改动无关，见 `data/r2/README.md`）。**Gate R2 达成，R2 收口。**
- **R3/RM-31（2026-12-31）**：示例迁移落地 `examples-v0.2/`（7 套：battle/card/pokemon/dnd 条件分支改 `IF/ELSE`、HP 溢出改 `CLAMP`/`MAX` 钳 0 并删除 `HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative`；quest/buy-item/mud 原样兼容，数值约束保留为不变量；另有 `tictactoe/` 新游戏接入）；`tests-v0.2/t31-examples.js` **T-31-01…09 9/9**（§6 迁移要求在示例层的回归）；0.2 套件 **55/55**（T-14 18 / T-06 12 / T-07 16 / T-31 9）；0.1 全量 `run-all --with-verify` **20/20**；0.1 `examples/` 与 golden 未改动（DEC-04）。
- **R3/RM-32（2026-12-31）**：golden/测试更新（HP 回滚 → 钳制）。新建 `tests-v0.2/golden/`（`cases.json` 13 用例 / 127 步：7 套迁移示例 + battle/card/pokemon 三个溢出钳 0 对照 + 井字棋新游戏；`run.js` 以 `lang="0.2"` 双跑并比对固定期望；`expected/` 13 份、`languageVersion="0.2"`）；0.2 期望中 `HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative` 与溢出 `E_INVARIANT` 清零（仅 `quest-bad-reward` 内容不变量仍 `E_INVARIANT`/`NonNegativeInventory`）；battle-overflow 40→0、card-overflow 5→0（mana 3→0）、pokemon-overflow 80→2→0（PP 14→13，随后 `award_exp` 可发）均 committed；0.1↔0.2 同名 9 用例逐步骤等价（差异仅版本/约束清单/路径/requestId）；0.1 golden 10 文件与 0.1 测试 13 处落点原样保留；`tests-v0.2/t32-golden.js` **T-32-01…08 8/8**；0.2 套件 **63/63**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8，elapsedMs=10092）；0.1 全量 `run-all --with-verify` **20/20**；证据 `data/r3/`（`rm32-landing-map.md`、`rm32-summary.json`、`rm32-golden-v02.txt`、`rm32-v02-suite.txt`、`rm32-v01-full-reg.txt`）。
- **R3/RM-33（2026-12-31）**：文档/演示/插件样本同步。0.1 文档不改原文（DEC-04）：教程/书顶部注记更新为「0.2 已实现」并给 `CLAMP(target_hp - damage, 0, target_max_hp)` 与 `IF/ELSE` 新写法、`examples-v0.2` 链接，教程 ≥3 / 书 ≥2 / 手册 4 处「0.2 版本注记」（手册此前缺顶部注记，已补）；16 点落点映射 `data/r3/rm33-landing-map.md`；插件样本 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` 迁移 0.2（删 `HpNonNegative`、`Damage`/`NextTurn` 改 `IF/ELSE`、`new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`；0.2 validate valid：rules 7 / constraints 0 / operations 3 / commands 3；0.1 被拒 `E_PARSE_EXPECTED`）；演示：新增 `scripts/demo-boundary-02.js`（`lang='0.2'` + `examples-v0.2/`，7 步 / 47 断言：battle `hp 40→0`、card `enemy_hp 5→0` 钳 0 提交且可重放，quest 真不变量 `E_INVARIANT`/`NonNegativeInventory` 回滚），`scripts/demo-three-cases.js` 保留 0.1 基线（48 步 / 291 断言不变）并在两处回滚分支加版本注记；`tests-v0.2/t33-docs.js` **T-33-01…07 7/7**；0.2 套件 **70/70**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7）；0.1 全量 `run-all --with-verify` **20/20**；`src/`、v0.1 规范、`examples/`、`tests/`、golden 未改。
- **R3/RM-35（2026-12-31，0.2 内部发布）**：v0.2 规范收口为单文件（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌）；`docs/RELEASE-NOTES-v0.2.md`；发布包 `scripts/package-release.js`（`dist/chalk-0.2.0/` 265 文件 + `chalk-0.2.0.zip` + `MANIFEST.json`，`PACK PASS` + `PACK SMOKE` 4 步）；`tests-v0.2/t35-release.js` T-35-01…08 8/8；0.2 套件 **78/78**、0.1 全量 **20/20**；**Gate R3 达成，R3 收口**。
- 仍待：T-14-02（J3 离线重标）归 R5/RM-52；0.2 首批未纳入项见 §8。

### 7.8 IDE 插件 0.2 语言面（RM-34；非 T 系列，Gradle 独立验证）

> 插件不进 `run-all`，由 `plugins/rider-chalk` 的 `./gradlew test buildPlugin` 独立验证；全部错误沿用 0.1 的 104 码（0 新错误码）。

| 用例 | 断言 | 状态 |
|---|---|---|
| `Syntax02Test.testLexerRecognizes02KeywordsAndBuiltinSets` | `IF/ELSE` 为 KEYWORD；`CLAMP` 是内置函数而非关键字/聚合；`SCALAR_BOUNDARY_FUNCTIONS={MAX,MIN,CLAMP}` | R3/RM-34 已建 |
| `testParserBuildsIfElseChain` | `IF { } ELSE IF { } ELSE { }` 生成 1 个 `IF_BLOCK`、2 个 `IF_CONDITION`、3 个分支 `GOAL_BLOCK`，无语法错误 | R3/RM-34 已建 |
| `testParserSupportsNestedIfBlocks` | RULE 体嵌套 `IF` 合法（2 个 `IF_BLOCK`） | R3/RM-34 已建 |
| `testParserRejectsInvalidIfForms` | `ELSE` 后非 IF/`{`、`IF` 出现在 CONSTRAINT、条件非单个比较、条件含 AND、游离 `ELSE` 均报 `PsiErrorElement` | R3/RM-34 已建 |
| `testAnnotatorAcceptsBoundaryFunctionsInIfBranches` | `CLAMP(hp-10,0,max_hp)`、`MAX(0,MIN(hp,max_hp))` 在 `IF/ELSE IF/ELSE` 分支内 0 ERROR | R3/RM-34 已建 |
| `testAnnotatorReportsBoundaryFunctionErrors` | `CLAMP(hp,0)` → `E_SEM_ARITY`；`MAX(1,2,3)`、规则内 `MIN(hp)` → `E_SEM_AGG_POSITION`；`MAX("a",1)`、`CLAMP(hp,true,max_hp)` → `E_TYPE_MISMATCH` | R3/RM-34 已建 |
| `testCompletionOffersIfAndBoundaryFunctionsInRule` | RULE 体补全含 `IF`/`ELSE`/`MAX`/`MIN`/`CLAMP` 与关系名 | R3/RM-34 已建 |
| `testCompletionOffersBoundaryFunctionsInsideIfBranch` | `IF` 分支内补全含 `MAX`/`MIN`/`CLAMP` 与关系名 | R3/RM-34 已建 |
| `testCompletionInConstraintHasNoIf` | CONSTRAINT 体不建议 `IF`（仅 RULE 体允许），仍可建议 `CLAMP` | R3/RM-34 已建 |
| `testPluginBattleSampleUses02SyntaxWithoutErrors` | 迁移后的 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` 无语法/语义 ERROR，含 `IF_BLOCK` 与 `CLAMP(` 调用 | R3/RM-34 已建 |

- 全量：`./gradlew test buildPlugin --rerun-tasks --console=plain` → **22/22**（`RuleAnnotationsTest` 10 + `SmokeTest` 2 + `Syntax02Test` 10），`BUILD SUCCESSFUL`；产物 `chalk-rider-0.2.1.zip`（日志 `data/r3/rm34-gradle-test.txt`）。

### 7.6 golden 期望迁移（T-32；R3/RM-32 建立）

> 条款↔测试：13 §6「测试/golden」迁移行（01 §5.1 测试/golden 13 处逐项处理）；套件文件 `tests-v0.2/t32-golden.js`，驱动 `tests-v0.2/golden/run.js`。落点映射见 `data/r3/rm32-landing-map.md`。

| 编号 | 断言要点 | 证据/归属 |
|---|---|---|
| **T-32-01** | 0.2 golden 全量：13 用例 / 127 步全部通过，双跑字节一致，期望一致；用例清单固定 | R3/RM-32 已建 |
| **T-32-02** | 防回滚守卫：0.2 期望全文无 `HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative`；`E_INVARIANT` 仅 `quest-bad-reward`（`NonNegativeInventory`）；各期望 `lang`/`languageVersion = "0.2"` | R3/RM-32 已建 |
| **T-32-03** | battle 溢出钳 0：43 伤打 40 HP → committed（`hp 40→0`、`mp 30→20`、`turn+1`、active 切到 (1,2)）；约束 1→0 | R3/RM-32 已建 |
| **T-32-04** | card 溢出钳 0：9 伤打 5 HP → committed（`enemy_hp 5→0`、`mana 3→0`、`Hand` 移除 3、`EnemyDown=[1]`）；约束 2→1（保留 `ManaNonNegative`） | R3/RM-32 已建 |
| **T-32-05** | pokemon 溢出钳 0：80→2→0 committed（PP 15→14→13，revision 0→1→2），随后 `award_exp` committed（`Defeated=[1,2]`）；约束 3→2 | R3/RM-32 已建 |
| **T-32-06** | 行为等价：0.1 与 0.2 golden 同名 9 用例剥掉 `lang`/`inputs`/`id`/`languageVersion`/`constraints`/约束对象/`requestId`/`sha256`/`bytes`/`checksum` 后逐步骤深度相等 | R3/RM-32 已建 |
| **T-32-07** | 0.1 归档保留：`tests/golden/expected/` 10 文件仍在且 `battle-rollback` 仍为 `E_INVARIANT`/`HpNonNegative`，其余 4 个旧约束名仍在（DEC-04） | R3/RM-32 已建 |
| **T-32-08** | 新游戏 golden：`tictactoe-place` 空盘无胜者 → 5 步落子 `Win(X)` → 第 6 步已占格 `UNAVAILABLE(NOT Filled(x, y))`；约束 0 | R3/RM-32 已建 |

### 7.7 文档/演示/插件样本同步（T-33；R3/RM-33 建立）

> 条款↔测试：13 §6「文档/教程/手册/演示/插件样本」迁移行（01 §5.1 文档 13 / 演示 2 / 插件 3）；套件文件 `tests-v0.2/t33-docs.js`。落点映射见 `data/r3/rm33-landing-map.md`。

| 编号 | 断言要点 | 证据/归属 |
|---|---|---|
| **T-33-01** | 0.1 文档版本注记：教程/书/手册顶部注记写明「0.2 已实现」并给出 `CLAMP(target_hp - damage, 0, target_max_hp)`、`examples-v0.2`、v0.2 规范 / 13 §3/§4 链接；「0.2 版本注记」教程 ≥3 / 书 ≥2 / 手册 ≥4 处 | R3/RM-33 已建 |
| **T-33-02** | 0.1 原文保留：三份文档仍含 `HpNonNegative` 旧写法；`CHALK-SPEC-v0.1.md` 仍含 `HpNonNeg` 与 `CON-01`（冻结未动） | R3/RM-33 已建 |
| **T-33-03** | 插件样本迁移：`chalk-demo/battle/system.chalk` 无 `HpNonNegative`、含 `IF raw > 0 {` / `IF candidate_hp > 0 {` 与 `CLAMP(target_hp - damage, 0, target_max_hp)`；0.2 validate valid（rules 7 / constraints 0 / operations 3 / commands 3） | R3/RM-33 已建 |
| **T-33-04** | 版本门控：同一份插件样本在默认 0.1 下 validate 失败（诊断含 `E_PARSE_EXPECTED` @ `IF`） | R3/RM-33 已建 |
| **T-33-05** | 0.2 边界演示：`scripts/demo-boundary-02.js` 退出 0，`DEMO PASS：0.2 边界演示 7 步，47 项断言全部通过`；battle `hp 40→0` 提交、card `DuelState=[[1,0,0,1]]` 且 `EnemyDown=[[1]]`、quest `E_INVARIANT constraint=NonNegativeInventory`；输出无 `HpNonNegative` | R3/RM-33 已建 |
| **T-33-06** | 0.1 基线演示保留：`scripts/demo-three-cases.js` 退出 0 且仍为 `48 步，291 项断言`，输出含 `0.2 版本注记`、`demo-boundary-02.js`、`constraint=HpNonNegative` | R3/RM-33 已建 |
| **T-33-07** | 落点映射完整：`data/r3/rm33-landing-map.md` 覆盖 13/2/3 三类计数与各落点路径 | R3/RM-33 已建 |

### 7.9 0.2 发布校验（T-35；R3/RM-35 建立）

> 条款↔测试：13 §6 迁移要求的收口校验 + 0.2 内部发布材料（单文件规范 / 发布说明 / 发布包 / 版本口径 / 0.1 冻结面）。套件文件 `tests-v0.2/t35-release.js`。

| 编号 | 断言要点 | 证据/归属 |
|---|---|---|
| **T-35-01** | v0.2 单文件规范：`SPEC-VERSION: 0.2`、`RELEASED: 2026-12-31`、`LANGUAGE-VERSION: "0.2"`；卷 A + 卷 B 标记；卷 B 为 v0.1 全文逐字内嵌（逐字比较相等） | R3/RM-35 已建 |
| **T-35-02** | 卷 A 条款要点：`IF/ELSE` EBNF 与脱糖公式、`CLAMP` 定义、`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`、`languageVersion "0.2"`、J1 `E_SAVE_FORMAT`、J3 归 R5/RM-52、迁移清单四行关闭 | R3/RM-35 已建 |
| **T-35-03** | `docs/RELEASE-NOTES-v0.2.md`：0.2 内部发布口径（非 1.0 / 非正式发布）、交付内容、快速开始、0.1→0.2 迁移指南（版本开关 / `IF/ELSE` / `CLAMP` / 存档 J1+J3）、未纳入项、证据索引；关键链接目标存在 | R3/RM-35 已建 |
| **T-35-04** | 发布包：`scripts/package-release.js --out <tmp> --no-smoke` 退出 0；`MANIFEST.json` schema/版本 0.2.0、`filesDigest` 重算一致、必含文件在位、不含 `docs/0.2/data/` 与构建产物；`chalk-0.2.0.zip` 条目数 = 文件数 + MANIFEST | R3/RM-35 已建 |
| **T-35-05** | 发布包冒烟（对包内文件）：0.1 validate（`"0.9-r1"`）、0.2 `--lang 0.2` validate（battle rules 7 / constraints 0 / `"0.2"`）、`scripts/demo-boundary-02.js` 通过 | R3/RM-35 已建 |
| **T-35-06** | 版本口径与状态同步：`VERSIONING.md` 0.2 内部发布、`README.md` / `docs/README.md` 含发布说明与 78/78、`10-ROADMAP.md` RM-35 完成 + Gate R3 达成、本文件 R3 收口注记、`docs/0.2/README.md` 同步 | R3/RM-35 已建 |
| **T-35-07** | 0.1 冻结面保持：v0.1 规范 `SPEC-VERSION: 0.1` / `FROZEN: 2026-12-27` / 164 条款；`tests/golden/expected/battle-rollback.json` 仍为 `E_INVARIANT`/`HpNonNegative`；`RELEASE-NOTES-v0.1.md` 口径未改；`examples/` 与 `tests/` 在位 | R3/RM-35 已建 |
| **T-35-08** | 证据与 R3 收口：`data/r3/rm35-summary.json`（schema/字段）、`rm35-pack.txt` / `rm35-v02-suite.txt` / `rm35-v01-full-reg.txt` 在位；`data/r3/README.md` 记 RM-35；Gate R3 三条判据在路线图中 | R3/RM-35 已建 |

---

## 8. 未纳入本定稿的项（与 11 的映射）

| 项 | 状态 | 决策/去向 |
|---|---|---|
| 条件效果（P-02-26） | 未纳入 | DEC-21 已决：0.2 首批不做；E-A → R2/RM-24 条件性 |
| 目标型 IF 条件（原子/`EXISTS`/`IN`） | 未纳入（二期） | DEC-02 已决：一期只比较型；R2 补探针 |
| `E_SEM_BRANCH_BINDING` | 未纳入 | DEC-02 已决：0.2 不新增；R2/RM-25 再评估 |
| `CASE` 表达式 | 不引入 | 06 §3.3；DEC-02 已决 |
| 规则体析取 `OR` | 不做 | 03 P-02-25；DEC-15 已决 |
| 批量写（`add/del` 逐解） | 未纳入 | DEC-17 已决 A（E1 列 R4 候选） |
| 规则内/规则头聚合 | 未纳入 | DEC-18 已决 A（保持 F3 两段式） |
| 可见性/隐藏信息 | 未纳入（归宿主） | DEC-07/19 已决 H1；R5 |
| 模板片段/类型模板/编译期生成/宏 | 未纳入 | DEC-10/14 已决：首批仅"结构化字段块实参"（R4） |
| 版本迁移工具/双版本 | J3 工具 R5/RM-52；J2 不做 | DEC-16 已决 J1+J3；§5.2 |
| HP/游戏专用关键字/特例 | 不做 | GOALS §0；07 §4.2 |
| 0.1 冻结面文本修改 | 禁止 | DEC-04 已决 A；NB-15 |

---

## 9. 评审问题与决议（2026-12-31 结案）

### 9.1 六问决议（负责人授权自行处理；按建议采纳，可追认）

| # | 问题 | 决议 |
|---|---|---|
| 1 | DEC-01/02/03：是否采纳 S-06（比较型条件糖）与 S-07（C4 `MAX/MIN/CLAMP`）进入 0.2 规范版本？ | **采纳**：DEC-01 A（新规范版本）；DEC-02 定位② + 形态 B（L1 核心糖、脱糖到核心 AST）；DEC-03 C4（`MAX/MIN` 2 参 + `CLAMP` 3 参，不做 HP 特例） |
| 2 | DEC-02 附项：一期只比较型？新增 `E_SEM_BRANCH_BINDING`？不引入 `CASE`？ | **均采纳**：一期只比较型；0.2 不新增 `E_SEM_BRANCH_BINDING`（既有 `E_SEM_UNBOUND` 兜底，R2 再评估）；不设 `CASE`；析取维持不做 |
| 3 | S-07 元数诊断：`MAX(a,b,c)` 采哪个码？`CLAMP` 错元数？ | **`CLAMP` 错元数 → `E_SEM_ARITY`**（原型 v1.1 已修）；**`MAX/MIN` 非 2 参沿用 `E_SEM_AGG_POSITION`**（规范注明"非 2 参不视为标量"，不改 0.1 契约测试） |
| 4 | DEC-16：`LV_0_2` 取值与兼容选项？ | **选项 A（J1 + J3）**；**取值已随 R1 定稿冻结为 `"0.2"`（§5.1）**；J2 与自动迁移不做 |
| 5 | DEC-21：条件效果是否进 0.2 首批？ | **不进首批**（E-B/E-C 现状替代；E-A 作 R2 条件性 RM-24） |
| 6 | DEC-04/迁移：0.2 示例/golden/文档迁移是否按 §6 在 R3 单列专项？ | **是**：DEC-04 A（0.1 基线保留可复跑，0.2 新版本 + 新用例）；迁移按 §6 骨架由 R3 单列专项 |

### 9.2 原始问题（留档）

1. DEC-01/02/03：是否采纳 S-06（比较型条件糖）与 S-07（C4 `MAX/MIN/CLAMP`）进入 0.2 规范版本？
2. DEC-02 附项：是否采纳"一期只比较型条件"、是否新增 `E_SEM_BRANCH_BINDING`、`CASE` 是否不引入？
3. S-07 元数诊断：`MAX(a,b,c)` 的规范诊断采 `E_SEM_ARITY` 还是沿用 `E_SEM_AGG_POSITION`（原型为后者）？`CLAMP` 错元数是否定为 `E_SEM_ARITY`（原型 `E_SEM_UNDEFINED`，待修）？
4. DEC-16：`LV_0_2` 取值与兼容选项（建议 A：J1+J3）？
5. DEC-21：条件效果是否进 0.2 首批（建议不进，R2 条件性评估 E-A）？
6. DEC-04/迁移：0.2 示例/golden/文档迁移是否按 §6 骨架在 R3 单列专项？

### 9.3 R1 定稿结论（2026-12-31）

`13` 由评审稿 v1.1 定稿为 **v1.0（R1 冻结）**；全部占位已消解，R2/R3 按此实作：

| # | 定稿项 | 定稿值 | 依据 |
|---|---|---|---|
| 1 | 语言版本取值 | **`languageVersion = "0.2"`**（`formatVersion = 1`、`schemaVersion` 缺省 `1` 不变） | DEC-16 A；§5.1 |
| 2 | 兼容策略 | A：J1 拒旧档（`E_SAVE_FORMAT`）+ J3 离线重标（仅语义未变档）；J2 与自动语义迁移不做；反向格见 §5.3 | DEC-16；EXP-10 |
| 3 | `IF`/`ELSE` 保留字 | 0.2 语言版本保留字（48 → 50）；0.1 基线（examples/tests/spec）无标识符占用 | §3.1；原型 `ARM-s5.patch` |
| 4 | 条件形态 | 一期只比较型 `a op b`；不设 `CASE`、不引入析取 `OR`、**不新增** `E_SEM_BRANCH_BINDING`（既有 `E_SEM_UNBOUND` 兜底） | DEC-02；§3.2/§3.4 |
| 5 | 边界函数形态 | C4：2 参标量 `MAX/MIN` + 3 参 `CLAMP`；无 HP 特例 | DEC-03；§4.1 |
| 6 | 元数/类型诊断 | `CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 非 2 参 → `E_SEM_AGG_POSITION`；类型错 → `E_TYPE_MISMATCH`；**0 新错误码** | DEC-03；§4.4 |
| 7 | `lo > hi` | 不报错，按等价式求值（结果 `hi`）；0.2 不做字面量静态检查 | §4.2 定稿 |
| 8 | 条件效果 | 不纳入 0.2 首批（E-A 为 RM-24 条件性） | DEC-21 |
| 9 | 测试骨架 | §7：门槛 G-0.1…G-0.4；T-06-01…12、T-07-01…12、T-14-01…05；**编号定稿不改号** | 本节；原始出处 06 §6、07 §6.3 |
| 10 | 修订纪律 | R2 期间仅勘误级修订（须带 §10 变更记录）；0.1 冻结面零改动 | DEC-04；§5.4 |

---

## 10. 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | draft-0.2 | 条件糖 S-06 + 边界函数 S-07 + 三分说明 + 版本/兼容占位 + 迁移/测试/未纳入项；引用阶段五组合原型 20/20、19/19、3/3 与 3 条原型待修诊断 |
| 2026-12-31 | draft-0.2（v1.1） | §9 六问结案（§9.1）；§4.4/§4.5 与原型 v1.1 对齐（`CLAMP` 错元数 → `E_SEM_ARITY` 已修；`bad-if` 带位置已修；`MAX(a,b,c)` 定案沿用 `E_SEM_AGG_POSITION`）；§5 版本兼容定案 A（J1+J3）；§3.7/§3.8/§8 按 DEC-02/21 决议更新 |
| 2026-12-31 | **v1.0（R1 定稿）** | 评审稿 v1.1 → **定稿（R1 冻结）**：`languageVersion = "0.2"` 定值（§1/§5.1）；§5 重写为版本策略附录（取值、实现接触点、J1+J3、反向兼容格、纪律）；§3/§4 消解全部 `待决策`/`待规范`/`待研究` 占位（`IF`/`ELSE` 保留字与 0.1 无冲突、分支出口由 `E_SEM_UNBOUND` 兜底、K6 已验证、`lo>hi` 定案）；§2/§4.4/§6/§8 按定稿更新；§7 升级为**测试骨架**（G-0.1…0.4、T-06-01…12、T-07-01…12、T-14-01…05）；§9.3 定稿结论 |
| 2026-12-31 | R2/RM-21 勘误级修订 | §5.1 实现接触点落地为 `src/core/lang.js`（版本单一来源 + `--lang`/`CHALK_LANG`/`createHost({lang})`，默认 0.1）；§7 增补 T-14-06（版本选择入口）；§7.4 证据列回填 R2/RM-21 已建（T-14 18/18）；§7.5 证据现状更新；版本文件 [CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md) 与 `tests-v0.2/` 建立 |
| 2026-12-31 | R2/RM-23 勘误级修订 | 边界函数（S-07）落 `src/sema/analyzer.js` + `src/interp/eval.js`（标量 MAX/MIN 2 参、CLAMP 3 参；类型/元数按 §4.4；仅 0.2 生效、0.1 契约不变）；§7.5 回填 T-07-01…11 16/16、T-06-12 12/12；conformance 514/514、r4 225/225、0.1 全量 20/20 |
| 2026-12-31 | R2/RM-26 回填级修订 | 仅回填证据，不改条款：§7.5 记 0.2 套件 46/46、0.1 全量 20/20、09 主干 2 复跑与版本门控实测；附录/条款文本未动 |
| 2026-12-31 | R3/RM-31 迁移落地 | `examples-v0.2/` 7 套迁移 + `tictactoe/` 新游戏（条件分支 IF/ELSE、HP 溢出 CLAMP/MAX、删除 HP 回滚约束；3 套原样兼容）；`tests-v0.2/t31-examples.js` T-31-01…09 9/9；0.2 套件 55/55、0.1 全量 20/20；§6 迁移要求示例层关闭 |
| 2026-12-31 | R3/RM-32 golden/测试更新 | `tests-v0.2/golden/`（13 用例 / 127 步，`lang="0.2"`，钳制语义期望）；`t32-golden.js` T-32-01…08 8/8；0.2 套件 63/63、0.1 全量 20/20；§6 迁移要求测试/golden 行关闭；§7 增 §7.6 T-32 表 |
| 2026-12-31 | R3/RM-33 文档/演示/插件同步 | 0.1 文档不改原文，教程/书/手册加「0.2 版本注记」（手册补顶部注记）；插件样本 `chalk-demo/battle/system.chalk` 迁移 0.2（IF/ELSE + CLAMP、删 `HpNonNegative`）；新增 `scripts/demo-boundary-02.js`，`demo-three-cases.js` 保留并加注记；`t33-docs.js` T-33-01…07 7/7；0.2 套件 70/70、0.1 全量 20/20；§6 迁移要求文档/演示/插件行关闭；§7 增 §7.7 T-33 表 |
| 2026-12-31 | R3/RM-34 Rider 插件 0.2 语言面 | `ChalkTokenTypes` 增 `IF/ELSE` 与 `CLAMP`/`SCALAR_BOUNDARY_FUNCTIONS`；解析器 `IF_BLOCK`/`IF_CONDITION`（仅 RULE 体顶层、可嵌套、条件单个比较）；注解器边界函数校验（`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`）+ 内置函数着色；补全 `IF/ELSE`/`MAX/MIN/CLAMP` 与分支作用域；格式化 `ELSE` 缩进/空格；插件 0.2.1，`Syntax02Test` 10 用例，JUnit 22/22，`chalk-rider-0.2.1.zip`；0.2 套件 70/70、0.1 全量 20/20；§6 关键字/工具行关闭；§7 增 §7.8 |
| 2026-12-31 | R3/RM-35 0.2 发布包与发布说明（R3 收口） | v0.2 规范并入单文件 [CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md)（卷 A 增补 + 卷 B v0.1 全文逐字内嵌）；`docs/RELEASE-NOTES-v0.2.md`；发布包 `scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip` + `MANIFEST.json`）；`tests-v0.2/t35-release.js` T-35-01…08 8/8；0.2 套件 **78/78**、0.1 全量 20/20；§6 迁移清单全部关闭；§7 增 §7.9；**Gate R3 达成** |
