# CHALK v1.0 语言规范（正式基准稿）

> CHALK = **Game System Definition Language**（正式名称由项目方于 2026-12-26 确认；归档评审稿中的 GSDL 为暂定名，已废止）。
> 本文件是唯一语言基准；实现必须与本文一致，不允许「文档一套、代码一套」。
> 相对归档中 `docs/next/LANGUAGE-SPEC.md` 评审稿的修订与拍板见 `docs/archive/plans/NEW-PROJECT-PLAN.md` §3。

---

## 1. 定位与分层

| 层 | 文件 | 职责 | 禁止 |
|---|---|---|---|
| **Game System Definition** | `*.chalk` | 类型、关系、规则、约束、动作、阶段、命令映射 | 不得写具体精灵/招式/地图数值与剧情文本 |
| **Content Package** | `*.chalkc` | 纯 `FACT` 事实（谁、多少、在哪、说什么） | 不得写 `RULE`/`ACTION`/`PHASE`/`COMMAND` |
| **Presentation / Terminal** | 适配层 | 投影渲染、命令输入、事件展示 | 不得含任何规则逻辑或游戏机制 |
| **Compiled System (IR)** | 编译产物 | 分层逻辑程序 + 依赖图 + 动作/阶段/命令表 | 不是源码文本，不是配置字典 |

一句话：**CHALK 定义游戏如何运算；Content 定义世界里有什么；Terminal/UI 决定如何显示与操作。**

---

## 2. 词法（Lexical）

- 源文件 UTF-8；每条声明以 `.` 结束；`#` 至行尾为注释；无块注释（避免嵌套歧义）。
- 关键字大写且保留（见 §13.1）；标识符 `[A-Za-z_][A-Za-z0-9_]*`。
- 命名约定：类型/实体 `PascalCase`；关系/规则/动作/阶段/命令 `snake_case`；变量 `?` 前缀（`?hp`）；枚举字面量 `@` 前缀（`@electric`）；内容常量小写 `snake_case`。
- 字面量：整数 `42`、浮点 `2.5`、双引号字符串 `"..."`（支持 `\" \\ \n`）、布尔 `true/false`、枚举 `@value`。
- 运算符：`+ - * / %`、`< <= > >= == !=`、`=`、`^-` 不用；分隔符 `( ) , . : :- -> [ ]`。
- Lexer 输出 `{type, value, line, col}`；任何非法字符产生 `E_PARSE`（带行列）。

---

## 3. 语法（BNF，与实现逐条对应）

```bnf
System          ::= "GAME" Ident "." { Declaration } ;

Declaration     ::= TypeDecl | EnumDecl | PropertyDecl | RelationDecl | FunctionalDecl
                  | RuleDecl | ConstraintDecl | ActionDecl | PhaseDecl | CommandDecl ;

TypeDecl        ::= "TYPE" Ident "." ;
EnumDecl        ::= "ENUM" Ident "{" EnumVal { "," EnumVal } "}" "." ;
EnumVal         ::= Ident ;
PropertyDecl    ::= "PROPERTY" Ident "." Ident ":" TypeExpr { PropAttr } "." ;
PropAttr        ::= "DEFAULT" Literal | "MIN" Number | "MAX" Number | "REQUIRED" ;
RelationDecl    ::= "RELATION" Ident "(" TypeExpr { "," TypeExpr } ")" "." ;
FunctionalDecl  ::= "FUNCTIONAL" Ident "(" TypeExpr { "," TypeExpr } ")" "." ;
                    (* 最后一列对前面各列键唯一；PROPERTY 自动声明 FUNCTIONAL *)

RuleDecl        ::= ( "RULE" | "DERIVE" ) Ident "(" Term { "," Term } ")" ":-" Body "."
                  | ( "RULE" | "DERIVE" ) Ident Atom ":-" Body "." ;
                    (* 单标识符形式：规则名 = 头谓词名；双标识符形式：可给同头多规则各自命名。
                       头参数必须是变量；DERIVE 仅标记 derived=true，语义与 RULE 相同 *)

Body            ::= Goal { "," Goal } ;
Goal            ::= Atom
                  | "not" Atom
                  | Var "=" ( ArithExpr | "(" ArithExpr CmpOp ArithExpr ")" )
                  | ArithExpr CmpOp ArithExpr
                  | Var "=" AggFunc "(" Var ":" Body ")"
                  | "RANDOM" Var "IN" "[" Number "," Number "]"
                  | "ROLL" Var "=" "d" Int ;
Atom            ::= QualifiedIdent "(" Term { "," Term } ")" ;
QualifiedIdent  ::= Ident { "." Ident } ;            (* 支持 PROPERTY 展开的 Type.field *)
Term            ::= Var | Literal ;
ArithExpr       ::= AddExpr ;
AddExpr         ::= MulExpr { ( "+" | "-" ) MulExpr } ;
MulExpr         ::= Unary { ( "*" | "/" | "%" ) Unary } ;
Unary           ::= "-" Unary | Primary ;
Primary         ::= Number | Var | "(" ArithExpr ")"
                  | PureFunc "(" ArithExpr { "," ArithExpr } ")" ;
PureFunc        ::= "min" | "max" | "floor" | "ceil" | "abs" ;
AggFunc         ::= "COUNT" | "SUM" | "MIN" | "MAX" | "PRODUCT" ;
CmpOp           ::= "<" | "<=" | ">" | ">=" | "==" | "!=" ;

ConstraintDecl  ::= "CONSTRAINT" Ident ":-" Body "." ;    (* body 成立 = 违反不变量 *)

ActionDecl      ::= "ACTION" Ident "(" Param { "," Param } ")" "."
                    [ "REQUIRES" Body "." ]
                    [ "WHERE" Body "." ]
                    "EFFECTS" Effect { "," Effect } "." ;
Param           ::= Var ":" TypeExpr ;
Effect          ::= ( "add" | "del" | "set" ) EffectAtom ;
EffectAtom      ::= QualifiedIdent "(" EffectTerm { "," EffectTerm } ")" ;
EffectTerm      ::= Term | ArithExpr ;   (* 仅数值参数位置允许 ArithExpr，变量须已绑定 *)

PhaseDecl       ::= "PHASE" Ident "."
                    "ALLOWED" [ Ident { "," Ident } ] "."
                    { "ADVANCE" "WHEN" Body "->" ( "END" Ident | Ident ) "." } ;

CommandDecl     ::= "COMMAND" Ident "(" Param { "," Param } ")" "->" Ident "(" Term { "," Term } ")" "." ;

ContentDecl     ::= "CONTENT" "PACK" String "VERSION" Int "." { FactDecl } "END" "." ;
FactDecl        ::= "FACT" Atom "." ;
```

**与评审稿的关键语法修正**
1. `not` 只作用于**单个 Atom**；原稿 `not (A, B)` 未定义，改为「先定义辅助 RULE，再否定该 RULE」。
2. `ACTION` / `PHASE` 每个子句独立以 `.` 结束，BNF 与实际写法一致；`ADVANCE WHEN ... -> END <phase>` 与 `-> <phase>`（保持/重启本阶段）均入 BNF。
3. `EVENT` 不是独立语言节点：事件 = 事实集 diff（见 §9.5），由适配层订阅，核心只保证 diff 可重放。
4. 随机为 `WHERE` 内的 `RANDOM ?r IN [lo, hi]` / `ROLL ?r = dN`，**不是全局 EDB 关系**（见 §8）。
5. 无 `default/2` 特殊函数：缺省值用内容包事实或分层规则显式表达。
6. `Term` 不含函数项（函数自由），算术仅出现在 `ArithExpr` 与比较目标中，保证可判定。

---

## 4. 类型系统

### 4.1 类型域

- 基础类型：`Int`、`Float`、`Bool`、`String`。
- 实体类型：由 `TYPE Name.` 声明，可作为关系参数类型；其值域是内容包中出现的常量集合 ∪ 动作产生的实体常量（见 §9.1）。
- 枚举类型：由 `ENUM Name { ... }.` 声明；关系签名中直接写 `Name`，解析为 `Enum(Name)`；枚举字面量 `@value` 必须属于某个枚举声明，且枚举值名全局唯一，避免歧义。

### 4.2 属性与功能性

`PROPERTY Char.hp : Int DEFAULT 10 MIN 0.` 等价于：
- `RELATION Char.hp(Char, Int).`
- `FUNCTIONAL Char.hp(Char, Int).`
- 元数据 `{default:10, min:0, max?, required?}`，用于 Content 装载校验（越界拒绝，不做隐式钳制，见 §10）与存档默认值（见 §11.1）。`DEFAULT` 在装载时为已出现但缺该属性的实体补齐默认值；`REQUIRED` 且无 `DEFAULT` 的属性在存档装载时缺值报 `E_SAVE_CONTRACT`。

`FUNCTIONAL R(K1,...,Kn, V)` 的语义：对任意相同 `(k1,...,kn)`，关系中至多存在一个 `V`。
- `set R(k1,...,kn, v)` 的效果 = 删除该键的旧元组后插入新元组。
- IDB 若对同一键推导出两个不同值 ⇒ 运行期报告 `E_FUNCTIONAL_CONFLICT` 并回滚；编译器对可静态判定的情形报 `E_FUNC_STATIC`。

### 4.3 类型规则（编译期强制）

1. 每个 Atom 的参数按位置与其关系签名逐一类型兼容，否则 `E_TYPE_MISMATCH`；参数个数不符 `E_ARITY`。
2. 同一变量在规则体内类型唯一，冲突报 `E_VAR_TYPE`；变量类型由正原子、字面量赋值与 `Param` 推断。
3. `?v = ArithExpr` 要求右侧为数值类型（`Int`/`Float`）；`?v = (ArithExpr CmpOp ArithExpr)` 右侧为 `Bool`；`?v` 未被赋予不兼容类型。
4. 比较两侧均为数值（或同为 `String`/`Bool`/`Enum` 的 `==`/`!=`），否则 `E_TYPE_MISMATCH`。
5. 禁止隐式数值↔字符串转换；无 `List`/`Map` 作为关系参数类型（函数自由与有限域要求）。
6. 聚合函数类型：`COUNT` → `Int`；`SUM/PRODUCT/MIN/MAX` → 与聚合变量同数值类型。
7. `EFFECTS` 原子参数可为 `ArithExpr`，但必须与目标关系该列类型同为数值（`Int`/`Float`），且其中每个变量已在 `REQUIRES`/`WHERE` 绑定（否则 `E_UNBOUND_VAR`）；非数值列出现表达式报 `E_TYPE_MISMATCH`。

---

## 5. 事实与规则（EDB / IDB）

- `FACT` 只允许出现在 `.chalkc` 内容包中；`.chalk` 系统文件禁止 `FACT`（`E_FACT_IN_SYSTEM`）。
- `RULE Head :- Body.` 的语义：**当 Body 的全部目标在某个替换下成立时，Head 原子成立**。求值是**按层最小不动点**，与规则书写顺序无关。
- `DERIVE` 与 `RULE` 求值语义完全相同，仅标记 `derived=true`，供投影/存档区分。

### 5.1 安全域与有界算术（编译期强制）

1. Head 中每个变量必须出现在 Body 的**正 Atom** 中，或由 `RANDOM`/`ROLL` 绑定，或由「所有变量已绑定的」`?v = ArithExpr` / 聚合目标绑定。仅出现在 `not` 或比较中不算绑定（`E_UNBOUND`）。
2. `ArithExpr` 与比较中的每个变量必须在此前目标中已绑定（顺序敏感检查，`E_UNBOUND_VAR`）。
3. 聚合目标 `?v = AGG(?x : InnerBody)` 中，`InnerBody` 的自由变量只能来自外层已绑定变量或 `InnerBody` 内部绑定，禁止外层未绑定变量半连接（`E_AGG_UNBOUND`）。
4. **有界性（保守可判定检查）**：若规则头谓词属于递归 SCC，且规则头的某个变量由算术/聚合/随机目标绑定（而非直接从正原子取值），报 `E_UNBOUNDED_ARITH`。该检查保守：会拒绝部分实际有界的数值递归，以换取可判定的终止性保证。满足安全域 + 有限 EDB + 函数自由 + 有界算术时，程序保证终止。

### 5.2 否定与分层

- 构造谓词依赖图：对每条规则 `Head -> Body` 的每个 body 谓词建边，标记 `pos` / `neg` / `agg`。
- 求强连通分量（SCC）：若某 SCC 内含 `neg` 边或 `agg` 边 ⇒ `E_UNSTRATIFIED` / `E_AGG_STRATIFY`。
- 分层号由拓扑序分配；第 `k` 层只使用 `< k` 层已完成的否定与聚合结果，层内正递归求最小不动点。
- 定理保证：分层逻辑程序对每个 EDB 有**唯一分层模型**，不依赖规则顺序与求值调度。

### 5.3 聚合

`?v = SUM(?x : Body)` 表示对 `Body` 的所有解中 `?x` 的取值求和；空解集时 `SUM/PRODUCT` 返回 `0/1`，`COUNT` 返回 `0`，`MIN/MAX` 返回 `null`（并使该目标不成立）。聚合所在规则层级须严格高于 `Body` 中全部关系层级。

---

## 6. 约束 / 不变量

`CONSTRAINT name :- Body.`：**Body 成立 ⇒ 世界处于非法状态**。
- 每个动作提交前在「新 EDB + 新 IDB」上求全部 CONSTRAINT；任一成立则整次事务回滚，报 `E_INVARIANT` 并附违反的约束名与证明树。
- 示例：
```chalk
CONSTRAINT hp_non_negative :- Char.hp(?c, ?h), ?h < 0.
CONSTRAINT hp_within_max :- Char.hp(?c, ?h), Char.max_hp(?c, ?m), ?h > ?m.
CONSTRAINT no_orphan_item :- owned(?c, ?i), not item(?i).
```

---

## 7. 动作、阶段与命令

### 7.1 ACTION（声明式状态转移）

```
ACTION use_move(?att: Char, ?tgt: Char, ?mv: Move).
  REQUIRES phase_state(combat), alive(?att), alive(?tgt), pp(?att, ?mv, ?pp), ?pp > 0.
  WHERE damage(?att, ?tgt, ?mv, ?dmg), Char.hp(?tgt, ?hp), ?nhp = max(0, ?hp - ?dmg), ROLL ?r = d20.
  EFFECTS set Char.hp(?tgt, ?nhp), set pp(?att, ?mv, ?pp - 1), add acted(?att, ?r).
```

- `REQUIRES`：若无非空解集，动作**不可用**（返回 `UNAVAILABLE` + 失败目标诊断），不是运行错误，不产生状态变化。
- `WHERE`：求绑定；每个 `RANDOM`/`ROLL` 目标在**该次动作执行上下文**生成 1 个值，记入动作日志，保证重放一致。
- `EFFECTS`：对草稿 EDB 应用 `add`（增元组，重复幂等）、`del`（删匹配元组）、`set`（仅 FUNCTIONAL 关系，替换键对应值）。数值参数位置可写已绑定变量上的算术表达式（如 `set Pokemon.exp(?p, ?e + ?gain)`），在绑定上求值后一次性写入草稿；非数值位置与未绑定变量由编译期拒绝。
- 执行顺序：绑定参数 → REQUIRES → WHERE → EFFECTS → 重新推导 IDB → 检查 CONSTRAINT → 提交或回滚 → 计算事实 diff → 评估 PHASE 推进。
- 无 `let/set/if/for/return` 等过程结构；`EFFECTS` 描述「结果事实是什么」，不描述「一步步怎么做」。

### 7.2 PHASE（阶段状态机）

```
PHASE combat.
  ALLOWED use_move, use_item, flee.
  ADVANCE WHEN all_enemies_fainted -> END victory.
  ADVANCE WHEN all_allies_fainted  -> END defeat.
  ADVANCE WHEN turn_ready          -> combat.
```

- 当前阶段是唯一 EDB 事实 `phase_state(<PhaseName>)`，由 Runtime 在初始化与阶段迁移时维护，可被 REQUIRES/RULE 查询。
- 动作提交后按 `ADVANCE` 声明顺序求 `WHEN`，第一条成立的触发迁移；`-> END X` 表示进入阶段 `X` 并结束，`-> X` 表示进入（或重入）阶段 `X`。
- `ALLOWED` 限定当前阶段可执行的 ACTION 名；未列出的动作在 `availableActions()` 中不可见。

### 7.3 COMMAND（终端命令映射）

```
COMMAND move(?dir: String) -> move(?self, ?dir).
COMMAND attack(?tgt: Char) -> use_move(?self, ?tgt, fists).
```

- 终端把 `attack pikachu` 解析为 `verb=attack, args=[pikachu]`，按 `COMMAND` 声明把字面量/常量绑定到对应 ACTION 参数；`?self` 由会话上下文注入。
- 命令语法与映射属于**表现/交互适配层**，但映射声明本身写在 `.chalk` 中，Runtime 不硬编码 `attack`/`move` 的含义。

---

## 8. 随机与确定性

- 随机是**受控非确定性边界**，只在 `ACTION WHERE` 中通过 `RANDOM ?r IN [lo, hi]` 或 `ROLL ?r = dN` 显式请求。
- Runtime 使用固定种子 PRNG；每次请求产生一个值并写入动作日志 `{action, args, draws:[...]}`，随事务提交（失败则回滚 RNG 状态）。
- **不为每条规则自动注入随机事实**：避免全局共享随机数、避免「谁先求值谁拿到哪个数」的隐式耦合。
- 重放：`初始 EDB + 种子 + 动作日志` ⇒ 逐事实一致。

---

## 9. 执行语义（形式化摘要）

给定编译产物 `IR`（分层规则集 P、约束 C、动作 A、阶段 M、命令表 Q）与初始 EDB `E₀`：

1. **推导**：对 strata `S₁…Sₙ` 依次求最小不动点，得 `I = lfp(P, E)`；同时记录每个派生事实的一条证明（规则 id + 前提事实）。
2. **投影**：`query(pred, pattern)` 返回 EDB∪I 中匹配的元组；不含游戏名硬编码。
3. **可用动作**：`availableActions(E, I)` = 当前阶段 ALLOWED 且 REQUIRES 存在解的动作实例。
4. **动作执行**：见 §7.1；约束检查针对 `E' ∪ lfp(P, E')`。
5. **阶段推进**：见 §7.2。
6. **事件流**：`diff(E_old ∪ I_old, E_new ∪ I_new)` 产生 `(pred, tuple, +|-)`, 供适配层订阅；事件不是独立规则节点。
7. **可解释**：
   - `prove(fact)` 返回证明树（递归至 EDB 或随机抽取）；
   - `explainUnavailable(action, args)` 返回未满足的 REQUIRES 目标与当前绑定。
8. **确定性/重放**：见 §8。

### 9.1 实体身份

- 内容包常量（如 `pikachu`）是合法的实体值；运行时新实体由 `ACTION EFFECTS add entity(Type, id)` 模式显式声明并在内容/动作契约中约定 ID 来源（如 `FRESH(?prefix)`，M2 引入）。
- v1.0 仅要求内容包常量作为实体域，动作可增删关系元组，不提供隐式对象创建。

---

## 10. Content Package 契约

- `.chalkc` 只能含 `CONTENT PACK "name" VERSION n.` / `FACT ... .` / `END.`，出现任何 `RULE/ACTION/...` 报 `E_CONTENT_RULE`。
- 装载期逐条校验：关系已声明、参数个数与类型、`Enum` 值合法、`PROPERTY MIN/MAX/REQUIRED`、功能性不冲突；错误带内容包行号 `E_CONTENT_*`。
- 换内容包不改 `.chalk`；换 `.chalk` 若关系签名变化，内容包在装载期被静态拒绝（契约破坏显式化）。

---

## 11. 诊断错误码（部分）

| 阶段 | 码 | 含义 |
|---|---|---|
| 词法/语法 | `E_PARSE` | 非法字符、缺少 `.`、结构不匹配（带行列） |
| 声明 | `E_DUP` / `E_UNDEFINED` / `E_ARITY` | 重复定义 / 引用未声明名 / 参数个数不符 |
| 类型 | `E_TYPE_MISMATCH` / `E_VAR_TYPE` | 签名类型不符 / 变量类型冲突 |
| 安全 | `E_UNBOUND` / `E_UNBOUND_VAR` / `E_UNBOUNDED_ARITH` / `E_AGG_UNBOUND` | 违反安全域或有界性 |
| 分层 | `E_UNSTRATIFIED` / `E_AGG_STRATIFY` | 负环 / 聚合环 |
| 功能 | `E_FUNC_STATIC` / `E_FUNCTIONAL_CONFLICT` | 静态功能冲突 / 运行期功能冲突 |
| 内容 | `E_CONTENT_RULE` / `E_CONTENT_TYPE` / `E_CONTENT_FUNC` | 内容包含规则 / 类型或功能不符 |
| 运行 | `E_INVARIANT` / `E_EVAL_LIMIT` | 不变量违反回滚 / 步数上限保护 |
| 存档 | `E_SAVE_FORMAT` / `E_CHECKSUM` / `E_SAVE_DEFAULT` / `E_SAVE_CONTRACT` / `E_SAVE_VERSION` / `E_MIGRATION_FORMAT` / `E_MIGRATION_OP` | 存档结构错误 / 校验和不匹配 / 默认值冲突 / 契约或不变量违反 / 无迁移路径 / 迁移表格式错误 / 未知迁移操作 |

诊断结构统一：`{code, severity, file, line, col, message, related[]}`。

### 11.1 存档格式与迁移（Formal Save Format）

存档是 Game Instance 的确定性快照，属于 Runtime（R），不是语言语句：

```json
{
  "format": "chalk-save",
  "systemVersion": "1.0",
  "contentPack": "kanto",
  "contentVersion": 1,
  "edb": [{ "pred": "Pokemon.level", "args": ["pikachu", 16] }],
  "phase": "camp",
  "rngState": -123456,
  "seed": 1,
  "actionLog": [{ "action": "use_move", "args": {}, "draws": [] }],
  "checksum": "fnv1a:473172ff"
}
```

- `edb` 采用结构化 `{pred, args}` 元组而非 `pred(arg, ...)` 字符串，避免字符串字面量中含逗号/引号/括号时产生解析歧义；按 canonical JSON 稳定排序。
- `checksum = "fnv1a:" + FNV1a32(canonical({edb, phase, rngState, seed, actionLog}))`。`canonical` 对对象键排序、数组保序。校验和覆盖全部可变执行状态与种子；篡改任一项载入即报 `E_CHECKSUM`。`systemVersion / contentPack / contentVersion` 不参与校验和，以便版本迁移。
- **装载顺序**：`format` 与结构检查 → `checksum` 校验 → 版本迁移（如提供迁移表）→ `PROPERTY DEFAULT` 补齐 → 契约校验 → 派生后不变量校验。补齐只针对关系签名首列出现的实体常量，按 canonical 顺序确定性执行；补齐后重算 checksum。
- **契约校验**：关系已声明、参数个数与类型、`Enum` 值、`MIN/MAX`（越界拒绝，不做隐式钳制）、`FUNCTIONAL` 唯一性、`REQUIRED` 属性存在性、`phase_state` 唯一且属于声明阶段、`phase` 字段与 `phase_state` 一致、动作日志引用合法动作；随后以 Runtime 派生全部 IDB 检查 `E_FUNCTIONAL_CONFLICT` 与所有 `CONSTRAINT`。任一失败报 `E_SAVE_CONTRACT`。
- **迁移表**是项目数据（不进入语言或 Runtime 代码），由有序步骤组成 `{from, to, ops: [...]}`，按 `from → to` 逐跳应用、每跳重算 checksum；无可达路径报 `E_SAVE_VERSION`，未知操作报 `E_MIGRATION_OP`。通用操作集（不含游戏语义）：
  - `add_fact {pred, args}`：新增事实；若目标关系为 `FUNCTIONAL`，按功能键替换旧元组（与 `set` 语义一致）；
  - `del_fact {pred, args?}`：删除精确元组，或省略 `args` 时删除该谓词全部事实；
  - `rename_pred {from, to}`：谓词改名，参数不变；
  - `map_value {pred, index, from, to}`：替换指定谓词指定参数位置的标量/枚举值；
  - `set_phase {phase}`：替换 `phase_state` 事实。
  迁移不重写 `actionLog`；仅当新旧版本动作语义兼容时，迁移后存档才与旧日志可重放一致。
- **重放**：以内容包 + `seed` + `actionLog` 重建实例，逐个执行动作并逐事实比对 EDB 与 IDB，核对 `rngState` 与 `phase`；首个失败步骤同时给出 `explainUnavailable` 诊断。

---

## 12. 完整语句示例（跨类型，全部经编译器实测可编译）

> 以下四个系统示例均在 `tests/run.js` 的「规范示例一致性」用例中逐字编译验证，确保规范与实现不漂移。

### 12.1 宝可梦式：类型克制 + 伤害（机制）与皮卡丘数据（内容）分离

系统 `pokemon.chalk`：
```chalk
GAME PokemonSystem.

TYPE Pokemon. TYPE Move. TYPE Phase.
ENUM Type { normal, fire, water, grass, electric, ground }.
PROPERTY Pokemon.level : Int DEFAULT 1 MIN 1 MAX 100.
PROPERTY Pokemon.cur_hp: Int MIN 0.

RELATION species(Pokemon, String).
RELATION has_type(Pokemon, Type).
RELATION base_attack(String, Int).
RELATION base_defense(String, Int).
RELATION move_power(Move, Int).
RELATION move_type(Move, Type).
RELATION type_chart(Type, Type, Float).
RELATION knows(Pokemon, Move).
FUNCTIONAL pp(Pokemon, Move, Int).
RELATION phase_state(Phase).
RELATION attack_stat(Pokemon, Int).
RELATION defense_stat(Pokemon, Int).
RELATION type_mult(Move, Pokemon, Float).
RELATION damage(Pokemon, Pokemon, Move, Int).

RULE attack_stat(?p, ?v) :-
    species(?p, ?sp), base_attack(?sp, ?b), Pokemon.level(?p, ?l),
    ?v = floor((2 * ?b * ?l) / 100) + 5.

RULE defense_stat(?p, ?v) :-
    species(?p, ?sp), base_defense(?sp, ?b), Pokemon.level(?p, ?l),
    ?v = floor((2 * ?b * ?l) / 100) + 5.

RULE type_mult(?mv, ?dfn, ?m) :-
    move_type(?mv, ?t1), has_type(?dfn, ?t2), type_chart(?t1, ?t2, ?m).

RULE damage(?att, ?dfn, ?mv, ?dmg) :-
    attack_stat(?att, ?a), defense_stat(?dfn, ?d), move_power(?mv, ?pw),
    type_mult(?mv, ?dfn, ?m),
    ?base = floor((2 * ?a * ?pw) / max(1, ?d) / 50) + 2,
    ?dmg = floor(?base * ?m).

CONSTRAINT hp_non_negative :- Pokemon.cur_hp(?p, ?h), ?h < 0.

PHASE battle.
  ALLOWED use_move.
  ADVANCE WHEN Pokemon.cur_hp(?p, ?h), ?h <= 0 -> END victory.
PHASE victory.
  ALLOWED .

ACTION use_move(?att: Pokemon, ?dfn: Pokemon, ?mv: Move).
  REQUIRES knows(?att, ?mv), pp(?att, ?mv, ?pp), ?pp > 0.
  WHERE damage(?att, ?dfn, ?mv, ?dmg), Pokemon.cur_hp(?dfn, ?hp),
        ?nhp = max(0, ?hp - ?dmg), ?npp = ?pp - 1, ROLL ?r = d100.
  EFFECTS set Pokemon.cur_hp(?dfn, ?nhp), set pp(?att, ?mv, ?npp).

COMMAND attack(?tgt: Pokemon, ?mv: Move) -> use_move(?self, ?tgt, ?mv).
```

内容 `kanto.chalkc`：
```chalk
CONTENT PACK "kanto" VERSION 1.
FACT species(pikachu, "pikachu").
FACT has_type(pikachu, @electric).
FACT Pokemon.level(pikachu, 15).
FACT Pokemon.cur_hp(pikachu, 34).
FACT base_attack("pikachu", 55).
FACT move_power(thunderbolt, 90).
FACT move_type(thunderbolt, @electric).
FACT type_chart(@electric, @water, 2.0).
FACT type_chart(@electric, @ground, 0.0).
FACT knows(pikachu, thunderbolt).
FACT pp(pikachu, thunderbolt, 15).
FACT phase_state(battle).
END.
```
> 换皮卡丘为另一只精灵、换招式威力、换克制表只改 `.chalkc`；改伤害公式只改 `.chalk`，Runtime 不变。

### 12.2 D&D 属性检定与优势

```chalk
GAME DndCheck.
TYPE Char. TYPE Phase.
RELATION ability_mod(Char, Int).
RELATION check_result(Char, Int, Int, Bool).
RELATION phase_state(Phase).
PHASE check. ALLOWED ability_check.
ACTION ability_check(?c: Char, ?dc: Int).
  REQUIRES ability_mod(?c, ?mod).
  WHERE ROLL ?a = d20, ROLL ?b = d20, ?hi = max(?a, ?b),
        ?total = ?hi + ?mod, ?pass = (?total >= ?dc).
  EFFECTS add check_result(?c, ?dc, ?total, ?pass).
COMMAND check(?dc: Int) -> ability_check(?self, ?dc).
```
> 随机只允许出现在 `ACTION WHERE` 内；「优势取两次较高」由声明式 `WHERE` 表达，且两次掷骰记录在同一动作日志中可重放。
> **语义边界（M3b 确认）**：`ROLL` 的次数在每条 `ACTION` 的 `WHERE` 中静态声明，不能按运行时参数改变骰池；普通检定、优势、劣势、劣势豁免因此各自是一条独立 `ACTION`。同样，`EFFECTS` 无条件写入，条件后果用「写入 pending 事实 + 由 REQUIRES 筛选的后续动作」表达，不引入 `if` 或条件效果语法。完整系统见 `examples/dnd/system.chalk` 与 `examples/dnd/campaign.chalkc`。

### 12.3 卡牌出牌

```chalk
GAME CardDuel.
TYPE Player. TYPE Card. TYPE Phase.
FUNCTIONAL mana(Player, Int).
RELATION in_hand(Player, Card).
RELATION card_cost(Card, Int).
RELATION phase_state(Phase).
CONSTRAINT mana_non_negative :- mana(?p, ?m), ?m < 0.
PHASE duel. ALLOWED play_card.
ACTION play_card(?p: Player, ?c: Card).
  REQUIRES in_hand(?p, ?c), mana(?p, ?m), card_cost(?c, ?cost), ?m >= ?cost.
  WHERE ?nm = ?m - ?cost.
  EFFECTS del in_hand(?p, ?c), set mana(?p, ?nm).
COMMAND play(?c: Card) -> play_card(?self, ?c).
```

### 12.4 MUD 房间与移动

```chalk
GAME MudWorld.
TYPE Char. TYPE Room. TYPE Direction. TYPE Phase.
FUNCTIONAL at(Char, Room).
RELATION connect(Room, Direction, Room).
RELATION blocked(Room).
RELATION phase_state(Phase).
RELATION can_move(Char, Direction).
RULE can_move(?c, ?d) :- at(?c, ?r), connect(?r, ?d, ?n), not blocked(?n).
PHASE exploring. ALLOWED move.
ACTION move(?c: Char, ?d: Direction).
  REQUIRES at(?c, ?r), connect(?r, ?d, ?n), not blocked(?n).
  EFFECTS del at(?c, ?r), add at(?c, ?n).
COMMAND go(?d: Direction) -> move(?self, ?d).
```

---

## 13. 附录

### 13.1 保留字
`GAME TYPE ENUM PROPERTY DEFAULT MIN MAX REQUIRED RELATION FUNCTIONAL RULE DERIVE CONSTRAINT ACTION REQUIRES WHERE EFFECTS add del set PHASE ALLOWED ADVANCE WHEN END COMMAND RANDOM IN ROLL CONTENT PACK VERSION FACT not true false COUNT SUM MIN MAX PRODUCT min max floor ceil abs`（`MIN/MAX` 同时作为属性修饰与聚合函数时由上下文区分：属性声明内为修饰，聚合目标内为函数；为避免歧义，v1.0 保留此区分并在 Lexer 统一为关键字）。

### 13.2 内置纯函数白名单
`min max floor ceil abs`（算术）；聚合 `COUNT SUM MIN MAX PRODUCT`；随机仅 `RANDOM/ROLL`。
**不包含**：`d4..d100`、`dice`、`mod`、`gridAt`、`dx`、`dy`、`setPath`、`callRule`（旧项目玩法级原语已废弃）。

### 13.3 可解释证明树示例
查询 `damage(pikachu, squirtle, thunderbolt, ?d)` 得 `?d = 17`：
```
damage(pikachu, squirtle, thunderbolt, 17)   [RULE damage]
├─ attack_stat(pikachu, 60)                  [RULE attack_stat]
│  └─ base_attack("pikachu", 55)             [Content EDB]
│  └─ Pokemon.level(pikachu, 15)             [Content EDB]
├─ defense_stat(squirtle, 65)                [RULE defense_stat]
├─ move_power(thunderbolt, 90)               [Content EDB]
└─ type_mult(thunderbolt, squirtle, 2.0)     [RULE type_mult]
   └─ type_chart(@electric, @water, 2.0)     [Content EDB]
```
