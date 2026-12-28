# CHALK 编译器与 Runtime 架构（正式基准稿）

> 配套 `docs/archive/spec/CHALK-SPEC.md`。能力严格归属：**语言（L）/ 编译器（C）/ Runtime（R）/ 终端（T）/ 内容（D）**。
> 任何层不得偷塞具体游戏名、机制原语或 UI 描述。

---

## 1. 全管线

```
.chalk (系统定义) + .chalkc (内容包)
        │
        ▼ [C]
  Lexer ──► Token{type,value,line,col}
        ▼
  Parser ──► AST（声明节点 / 规则节点 / 动作节点 / 阶段节点 / 命令节点）
        ▼
  Semantic Analyzer
    ├─ 符号表（types/enums/relations/functionals/constraints/actions/phases/commands）
    ├─ 名称解析 + arity 检查
    ├─ 类型合一（变量类型唯一、签名逐位匹配）
    ├─ 安全域 + 有界算术检查
    ├─ 否定/聚合分层（SCC + 拓扑序）
    ├─ 规则依赖图（predicate→predicate、rule→rule）
    └─ 功能依赖与冲突静态检查
        ▼
  Compiler ──► IR（分层逻辑程序 + 求值计划 + 动作/阶段/命令表 + 依赖图）
        ▼ [R]
  Runtime
    ├─ EDB 事实库（按谓词索引）
    ├─ 分层最小不动点求值器（naive / semi-naive）+ 证明树
    ├─ 动作事务引擎（REQUIRES/WHERE/EFFECTS/CONSTRAINT/回滚/diff）
    ├─ 阶段机（phase_state + ALLOWED + ADVANCE）
    ├─ 确定性 PRNG + 动作日志重放
    └─ 存档（EDB 快照 + 阶段 + RNG + 版本 + 校验和）
        ▼
  Game Instance ──► { query, availableActions, execute, prove, explainUnavailable, events }
        ▼ [T]
  Terminal（命令解析 → COMMAND 映射 → execute → 投影/证明树/事件渲染）
```

---

## 2. 编译器（C）

### 2.1 Lexer
手写扫描器，输出带行列 Token；处理关键字、标识符、`?Var`、`@Enum`、数字、字符串转义、运算符与 `#` 注释。禁止未定义字符与跨行字符串。

### 2.2 AST（正式语法树，非配置字典）

```
Module {
  name, decls: [
    TypeDecl{name}, EnumDecl{name, values},
    PropertyDecl{type, field, typeExpr, attrs},
    RelationDecl{name, params}, FunctionalDecl{name, params},
    RuleDecl{kind:'rule'|'derive', name, head:Atom, body:Goal[]},
    ConstraintDecl{name, body:Goal[]},
    ActionDecl{name, params:Param[], requires, where, effects:Effect[]},
    PhaseDecl{name, allowed, advances:[{when:Goal[], to, isEnd}]},
    CommandDecl{verb, params, action, args:Term[]}
  ]
}
Goal = Atom | Neg{atom} | Assign{var, expr} | Compare{lhs, op, rhs}
     | AggAssign{var, fn, aggVar, innerBody} | Random{var, lo, hi} | Roll{var, sides}
Expr = Num | Var | PureCall{fn, args} | Binary{op, lhs, rhs}
Atom = {pred, args:Term[]}
EffectAtom = {pred, args:(Term | Expr)[]}   // 仅 EFFECTS 使用；Expr 参数经类型与安全绑定检查
```

AST 节点带 `line/col`，保留源码结构供语义分析与诊断定位。

### 2.3 Semantic Analyzer（输出 `Diagnostics` + 装饰后的 AST）

| 检查 | 实现 | 错误码 |
|---|---|---|
| 名称/arity | 建立符号表；每条 Atom 查签名 | `E_UNDEFINED` / `E_ARITY` / `E_DUP` |
| 类型合一 | 变量绑定类型，正原子与字面量联合推断；冲突报错 | `E_TYPE_MISMATCH` / `E_VAR_TYPE` |
| 安全域与顺序 | 按 body 顺序跟踪已绑定变量；head 变量须被正目标/随机/已界算术绑定 | `E_UNBOUND` / `E_UNBOUND_VAR` |
| 有界算术 | 算术结果变量若进入 head 且参与递归或不受有限域约束 | `E_UNBOUNDED_ARITH` |
| 分层 | 谓词依赖图 + SCC；负边/聚合边不得落在 SCC 内 | `E_UNSTRATIFIED` / `E_AGG_STRATIFY` |
| 功能依赖 | `FUNCTIONAL` 声明；`set` 目标须为 FUNCTIONAL | `E_FUNC_SET` / `E_FUNC_STATIC` |
| Content 隔离 | `.chalk` 禁止 `FACT`；`.chalkc` 只允许 FACT | `E_FACT_IN_SYSTEM` / `E_CONTENT_RULE` |

诊断统一 `{code, severity, file, line, col, message, related[]}`；**任一 error 禁止生成 IR**。

### 2.4 IR（编译目标，不是 AST 直用）

```
IR = {
  langVersion: '1.0',
  types: {name → {kind:'entity'|'enum', values?}},
  relations: {name → {types[], functional:boolean, attrs?}},
  strata: [ [RuleIR...], ... ],         // 按拓扑序分层，层内不动点
  rules: [ {id, name, head:Atom, body:GoalIR[], stratum, derived:boolean} ],
  constraints: [ {id, name, body:GoalIR[]} ],
  actions: {name → {params, requires, where, effects}},
  phases: {name → {allowed, advances}},
  commands: {verb → {params, action, args}},
  depGraph: {predicateToRules, ruleToPredicates, ruleToRules},
  proofIndex: {predicate → ruleIds[]}
}
```

- `GoalIR` 为已解析、已类型标注的目标树，不再含字符串源码。
- `depGraph` 直接服务「AI 可安全修改」：改一条规则可静态回答「哪些派生结论、哪些动作的前置条件受影响」。
- IR 可序列化为 JSON，供缓存、版本比较与离线检查。

---

## 3. Runtime（R）

### 3.1 EDB 与索引
`Map<predicate, Set<tuple>>`，每谓词按参数位置建索引以加速 join；状态快照不可变（写时复制草稿），事务提交替换引用。

### 3.2 求值引擎（分层最小不动点）
- 对 `IR.strata` 逐层求值；层内迭代应用规则直到无新事实（M1 用 naive，M2 引入 semi-naive 增量）。
- 正 Atom：按已绑定变量走索引 join；否定：引用**更低层已完成**的关系；聚合：引用**更低层**关系并对分组求聚合值。
- 证明树：每个 IDB 事实记录 `{ruleId, premises:[{pred,args,source:'edb'|'derived',proof?}]}`；聚合与否定节点记录子目标集合与否定目标，保证解释完整。
- 上限保护：`E_EVAL_LIMIT`（步数/派生事实上限），防止意外爆炸。

### 3.3 动作事务引擎
```
execute(actionName, args, session):
  snapshot = {edb, rng, phase}
  action = IR.actions[actionName]
  校验 phase ∈ ALLOWED、参数个数与类型
  reqBindings = evalGoals(action.requires, args)
  if empty → return {ok:false, reason:'UNAVAILABLE', failed: diagnoseFirstGoal(...)}
  whereBindings = evalGoals(action.where, args ∪ reqBindings[0], {allowRandom:true})
  if empty → return {ok:false, reason:'UNAVAILABLE', failed: ...}
  draft = clone(edb)
  applyEffects(draft, action.effects, args ∪ bindings)   // add/del/set
  idb = derive(draft)
  violations = evalConstraints(draft ∪ idb)
  if violations → rollback; return {ok:false, reason:'E_INVARIANT', violations}
  commit(draft, idb, rng, draws)
  diff = factDiff(oldFacts, newFacts)
  advancePhase(draft)                                    // 按 ADVANCE 顺序
  appendActionLog({action, args, draws})
  return {ok:true, phase, diff, events, proof?}
```
- **完全事务**：REQUIRES 失败、功能冲突、约束违反、求值错误均不产生任何状态/RNG/事件变化。
- 每个动作只取第一条完整绑定（M1 确定性策略；M2 可提供 `CHOOSE` 显式策略，但仍不得隐式随机选绑）。

### 3.4 阶段机
`phase_state` 为 EDB 中唯一一元事实；`availableActions()` = 当前阶段 `ALLOWED` ∩ `REQUIRES` 有解的动作。提交后按 `ADVANCE` 顺序评估，第一条成立即迁移。

### 3.5 RNG 与重放
确定性 PRNG（M1 采用可复现的 Mulberry32 或 xorshift32，种子显式传入）。随机仅在 WHERE 中按目标出现顺序抽取，记录 `draws`。重放 = 新实例 + 同种子 + 动作日志顺序重跑，逐事实比较 EDB/IDB。

### 3.6 事件、存档与迁移（R）
- 事件 = 提交前后事实集 diff（含 IDB 的 false→true / true→false），供终端/UI 订阅；核心无事件规则节点。
- `src/chalk/save.js` 实现正式存档格式（见 `CHALK-SPEC.md` §11.1）：`{format:'chalk-save', systemVersion, contentPack, contentVersion, edb:[{pred,args}], phase, rngState, seed, actionLog, checksum}`；canonical JSON + FNV-1a 覆盖 EDB/阶段/RNG/种子/动作日志；装载按 DEFAULT 补齐并校验类型/范围/功能/阶段/约束。
- 迁移链是项目数据（非引擎代码），由有序 `{from, to, ops}` 步骤组成；`ops` 仅为通用 EDB 变换（add_fact/del_fact/rename_pred/map_value/set_phase），每跳重算校验和；无路径报 `E_SAVE_VERSION`。
- 重放从内容包 + 种子 + 动作日志重建实例，逐事实比对 EDB/IDB 与 RNG/阶段，失败给出首个步骤与 `explainUnavailable`。

---

## 4. Content Package（D）

- `.chalkc` 解析器复用系统 Lexer，但只接受 `CONTENT PACK` / `FACT` / `END`。
- 装载校验：签名、类型、枚举值、`MIN/MAX/REQUIRED`、`FUNCTIONAL` 冲突，错误带内容行号。
- 内容包可整体替换；`systemVersion` 与 `contentVersion` 记录在实例中，契约不兼容即拒绝装载。

---

## 5. Terminal 适配层（T）

- 命令词法仅识别 `verb arg1 arg2 ...`，字面量可为数字、字符串、`@enum` 或内容常量。
- 查 `IR.commands[verb]`，把参数与 `?self` 代入目标 ACTION 参数，调用 `Runtime.execute`。
- 输出：动作结果、失败时 `explainUnavailable` 的具体未满足目标、当前投影、事件 diff、`prove <pred>(...)` 的证明树。
- **Terminal 不含任何游戏规则**：同一 IR 可换另一终端（Web/GUI/脚本）而无需改规则。

---

## 6. 能力归属总表

| 能力 | 归属 | 说明 |
|---|---|---|
| 语句语法与关键字 | L | 见 `CHALK-SPEC.md` |
| 类型/关系/功能/约束声明 | L | 声明层 |
| 规则、动作、阶段、命令映射 | L | 逻辑层与状态层 |
| Token/AST/语义诊断/IR/依赖图 | C | 编译期，无 engine/玩法 |
| 不动点求值、证明树、事务、约束检查、阶段推进、RNG/重放、存档 | R | 通用执行能力 |
| 具体精灵/招式/地图/对话数值 | D | 仅 `.chalkc` |
| 命令行解析、投影渲染、人类可读输出 | T | 仅适配 |

---

## 7. 测试体系（对齐验收 #1–#8）

1. **词法/语法**：Token 与 AST 快照、错误行列。
2. **语义正反例**：每条错误码至少一个正例与反例（尤其 `E_UNBOUND`、`E_UNSTRATIFIED`、`E_UNBOUNDED_ARITH`、`E_FUNCTIONAL_CONFLICT`）。
3. **求值黄金测试**：给定 EDB + 规则，断言派生事实集与证明树形状；规则书写顺序打乱结果一致。
4. **动作事务测试**：REQUIRES 失败无副作用、WHERE 绑定、EFFECTS add/del/set、约束回滚、事件 diff、阶段推进。
5. **确定性/重放**：同种子 + 同动作序列逐事实一致；含 `ROLL` 的动作同样一致。
6. **内容契约**：错误类型/枚举/功能冲突被拒；替换内容包不改规则即改变游戏内容。
7. **跨类型端到端**：同一编译+Runtime 跑通 MUD、卡牌、宝可梦式伤害/克制、D&D 检定四类最小切片（M2–M5 逐步补齐）。
8. **影响分析测试**：依赖图能静态列出「改动某规则后受影响的派生谓词与动作」。

---

## 8. 与旧实现的继承边界

| 旧资产（见 `archive/`） | 继承方式 |
|---|---|
| `js/dsl/expr.js` | 表达式 tokenize/Pratt 手法，缩为 `ArithExpr` 纯函数子集，加类型标注与有界性检查 |
| `js/runtime/interpreter.js` | 事务草稿/回滚、RNG 快照、journal 重放、步数上限的**机制设计** |
| `js/runtime/save.js` | 字段默认值、校验和、迁移链的**思想**，适配 EDB 快照 |
| `js/runtime/rng.js` | 确定性随机算法 |
| `tests/*` | 断言风格与 headless 工作流 |

**不继承**：`.chalk` 行缩进语法、20 类 flow、`scenes.chalk`、内容 `const` JSON、`d4..d100/mod/gridAt/dx/dy`、`buildViewScope`、`NewGame/LoadGame` 特判、低代码编辑器外壳。
