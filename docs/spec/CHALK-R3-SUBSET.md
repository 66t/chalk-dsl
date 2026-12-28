# CHALK R3 子集冻结（元语言 · 模块 · Host API v1 · 只读外壳）

> 版本：**v0.1-draft1（R3 实现基线）**
> 状态：R3 范围基线，实现与测试以此为准；R3 审查如提出口径变更，按返工记录回写本文件并升 draft 号。
> 上位文档：`docs/archive/spec/CHALK-SPEC-v0.1-draft.md`（draft9）、`docs/spec/CHALK-R2-SUBSET.md`（v0.1-draft9）。
> R3 不改变 R1/R2 已冻结的语义；本文件只**增量**定义 R3 新增内容。冲突时以本文件 R3 增量为准，其余回落 R2/R1 文件。

## 1. 范围与围栏

R3 交付（对应 `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.5 W22–W30）：

| 编号 | 交付 | 本文件章节 |
|---|---|---|
| R3-1 | 模板引擎（表/类型/视图/规则/操作/命令；标识符与字面量替换；深度与规模上限） | §2–§5 |
| R3-2 | 装载期卫生宏（解释前展开；只生成语言构造；无运行时状态/文件/网络/时间/随机；卫生改名） | §4–§5 |
| R3-3 | 模块系统（模块名、IMPORT/EXPORT、依赖 DAG、循环报错、跨模块模板与规则） | §3 |
| R3-4 | 诊断与边界（调用点 + 模板名 + 展开来源；深度/规模/循环上限） | §6–§7 |
| R3-5 | 生成物全量检查（展开产物等同手写，走全量 sema 与依赖图） | §5.4 |
| R3-6 | Host API v1 冻结（方法表、信封、错误码、版本字段；ADR-0016） | §8 |
| R3-7 | MCP 只读骨架（stdio JSON-RPC 2026-07-28 无状态；只读工具；无写工具） | §9 |
| R3-8 | Workbench 只读外壳（对象树/只读表格/查询编辑器，全部经 Host API） | §10 |
| R3-9 | 规范与示例（本文档可执行块 + 跨模块示例） | §11 |

围栏（明确不做，留给 R4/R5 或永不）：

- 不做「写工具」：MCP 只暴露只读工具与只读资源；`command.execute` / `save.save` 等**不注册**为 MCP 工具（R4-9 才做受控写）。
- 不做迁移链、重放硬化、revision 并发、`analyze.impact` / `analyze.prove` 的完整实现（R4）。R3 的 Host API v1 只冻结 R1/R2 既有 13 个方法 + `workspace.list`、`analyze.impact` 两个新增**只读**方法；`analyze.prove` 不在 v1。`analyze.explainUnavailable` 维持原语义（永不作为成功证明）。
- 不让模板/宏访问运行时状态、文件、网络、时间、随机数；模板体只允许语言声明与 `APPLY`。
- 不引入第三方依赖；CommonJS；`src/core`、`src/sema` 不直接触碰文件系统（模块读取由 Host 注入 `resolver`）。
- Workbench 只读：不提供保存/执行/迁移入口；所有数据经 Host API；不直接引用 `src/core`、`src/sema`、`src/interp`、`src/persist`。

## 2. 词法与语法增量

### 2.1 新增关键字

`MODULE`、`IMPORT`、`EXPORT`、`TEMPLATE`、`APPLY`、`BEGIN`、`END`（均为大写，区分大小写；`AS` 复用既有关键字）。

### 2.2 新增记号：模板参数 `$name`

- 形如 `$` + 标识符形状（`[A-Za-z_][A-Za-z0-9_]*`），记作 token `param`，值为不含 `$` 的名字。
- `$` 后不是标识符起始字符 → `E_LEX_UNEXPECTED_CHAR`（沿用既有词法错误码）。
- `$name` **只允许出现在 `TEMPLATE` 体内**；出现在模块顶层或内容包中 → `E_PARSE_UNEXPECTED`。
- `@$name` 这类「枚举字面量里插参数」不支持（`E_LEX_UNEXPECTED_CHAR` 或 `E_PARSE_UNEXPECTED`，由词法位置自然决定；不作为验收点）。

### 2.3 模块头与导入导出（顶层，位于声明之前）

```
MODULE <Ident>
IMPORT <string 路径>              -- 导入省略路径时的简写不支持：路径必须是字符串字面量
IMPORT <string 路径> AS <Ident>   -- 别名（仅记录，不影响导出合并语义）
EXPORT <Ident>, <Ident>, ...      -- 列出本模块导出到装载图的模板名（自 R3 起导出物仅模板）
```

- `MODULE` 至多一条，且在一切声明/导入之前；缺省时模块名由装载器给出（入口文件缺省为 `"main"`）。
- `IMPORT` 路径相对**当前文件所在目录**解析，禁止越出装载根（Host 负责校验，越界 → `E_MODULE_IMPORT`）。
- 同一模块内重复 `MODULE`、`MODULE` 出现在非首条 → `E_PARSE_UNEXPECTED`。

### 2.4 模板声明

```
TEMPLATE <Ident> ( $p1, $p2, ... )
BEGIN
  <模板语句>*
END
```

- 形参表可以为空 `()`；形参名去重（重复 → `E_SEM_DUPLICATE`）。
- 模板语句只允许：`TYPE`、`ENUM`、`TABLE`、`VIEW`、`RULE`、`CONSTRAINT`、`OPERATION`、`COMMAND` 声明，以及 `APPLY <Ident>(<实参表>)`。
- 模板体内**不允许**：`MODULE`/`IMPORT`/`EXPORT`、嵌套 `TEMPLATE`（均报语法期 `E_PARSE_UNEXPECTED`，见 §6/§7）、`$` 出现在声明之外的任意位置（如 `$p` 单独成句）。
- 模板体声明里，凡语法上的「标识符位置」都写成 `$p`（见 §4.2 表）。模板体中直接写字面标识符也合法，按 §5.2 卫生规则视为**私有声明名**。

### 2.5 `APPLY`（应用模板）

```
APPLY <Ident>(<实参表>)
```

- 可出现在模板体内，也可出现在模块顶层（声明之间，顺序不影响语义：展开先于一切语义分析）。
- 实参只允许两种形态：**标识符**（`ident`，不含关键字）或**字面量**（int/float/string/bool/`@enum`，以及负数值字面量 `-3`）。
- 空实参表 `()` 合法。

## 3. 模块系统

### 3.1 装载与依赖 DAG

1. 入口文件（`workspace.open` 的 `systemPaths[0]`）连同其递归 `IMPORT` 构成装载图；宿主提供 `resolver(relPath, fromFile) → {rel, source}`。
2. 每个模块解析为独立 AST（文件级，保留各自 `span.file`）。
3. 依赖图是有向图；`A → B` 表示 A 导入 B。**出现环**（含自导入 `A → A`）→ `E_MODULE_CYCLE`，诊断定位在触发环的那条 `IMPORT` 语句上（`file/line/col` 为该语句位置），`related` 给出环上各节点 `{ kind:'import-cycle', file, line, col }`：每条对应**该节点文件发出的那条环内 `IMPORT`**（即该文件中指向环上下一个节点的 `IMPORT`；环的最后节点对应触发回边的 `IMPORT`，自导入即该文件自身的 `IMPORT`）。
4. 同一文件被多次导入只装载一次（按规范化相对路径去重）。
5. 装载顺序按导入语句的**后序**（被导入模块先处理），与源码声明顺序无关。

### 3.2 导出与可见性（R3 简化口径）

- 装载图中**所有模块**的模板进入同一张全局模板表；模板名全局要求唯一（跨模块重名与同模块重名均 → `E_SEM_DUPLICATE`，定位在后一份声明，`related` 含前一份 `template-decl` 的位置）。
- 可见性：模块 M 可 `APPLY` 模板 T，当且仅当 `T.ownerModule === M.name` 或 `T.exported === true`。
  - 这里的 M 是**书写该 `APPLY` 的模块**：模块顶层的 `APPLY` 记为所在模块；模板体内的嵌套 `APPLY` 记为**外层模板的所属模块**（而非最终顶层调用方）；生成物归属仍按 §3.3 记为最外层调用方。
  - 未导出的模板只能被其所属模块使用；被其他模块 `APPLY` → `E_TEMPLATE_UNDEFINED`。
  - 已导出的模板对装载图中**所有模块**可见（传递合并，不要求直接 `IMPORT`）。此简化口径在 R3 冻结；若未来需要严格命名空间，按新 ADR 变更。
- `EXPORT` 列出的名字必须在本模块有对应的 `TEMPLATE` 声明，否则 `E_MODULE_EXPORT`（定位在 `EXPORT` 行）。
- 导出物仅为模板；模块顶层普通声明（表/规则/视图等）**不**跨模块可见（R3 不做跨模块表/规则命名空间合并；跨模块协作 = 模板生成到调用方模块）。

### 3.3 展开后的模块归属

- 模块顶层 `APPLY T(...)` 生成的声明归属**调用方模块**（在调用方的 `decls` 中，`span.file` 为调用点所在文件）。
- 模板体内 `APPLY U(...)` 生成的声明归属外层模板的调用方模块。

## 4. 模板与装载期展开

### 4.1 阶段顺序（冻结）

```
读文件 → 词法 → 语法（module AST）
  → 模块装载（DAG、环检测）            [E_MODULE_*]
  → 模板表构建（重名、导出校验）
  → 模板展开（顶层 APPLY + 模板体 APPLY，深度/规模/循环限制） [E_TEMPLATE_*]
  → 展开后得到单一「模块 AST + 合并 decls」→ 既有 loadModel 全量 sema/依赖图
```

- 展开在解释、语义分析、约束检查、操作执行之前完成；解释器**看不到**模板。
- 内容包（CONTENT PACK）不参与模板展开，也不可 `IMPORT`/`APPLY`。

### 4.2 参数替换语义

把 `$p` 按出现位置分两类：

| 出现位置 | 实参为标识符 | 实参为字面量 |
|---|---|---|
| 名称位置：类型/枚举名、枚举值、表名、列名、键列引用、规则名、规则头变量、视图名、约束名、操作名、操作形参名、命令名、目标谓词名、`APPLY` 目标模板名、嵌套模板实参 | 替换为标识符（原文） | **`E_TEMPLATE_ARG`** |
| 表达式位置（`$p` 作为主表达式/项） | 按所在上下文：`column` 上下文（视图 `SELECT`、查询 `WHERE`/`ORDER BY`/`HAVING` 等）→ 列引用 `Column(null, name)`；其他上下文（规则体、约束体、`ON` 目标点、`IN` 列表、操作条件/效果表达式）→ 变量引用 `Var(name)` | 替换为对应字面量（Int/Float/String/Bool/枚举） |
| `LIMIT` 位置 | **`E_TEMPLATE_ARG`** | 仅 Int（非负）字面量合法；其他 → `E_TEMPLATE_ARG` |

- 实参中的标识符或字面量**按原样**注入（不做字符串拼接、不二次解析、不代入第二个模板的实参位置再解释）。因此 `$p` 不能拼出表达式片段或关键字；`$p` 不递归求值。即：模板是「结构化替换」，不是文本宏。
- 形参未被使用：允许（不报错）。
- 实参数量 ≠ 形参数量 → `E_TEMPLATE_ARITY`。
- `APPLY` 的目标模板不存在 / 未导出给当前模块 → `E_TEMPLATE_UNDEFINED`。
- 模板体内出现未在形参表声明的 `$x` → `E_TEMPLATE_ARG`（消息指明未声明参数）。
- `$p` 与相邻词法拼接（如 `Foo_$p`）：不支持（`$` 前必须是词法边界）；`Foo_$p` 词法即失败或解析失败，由自然错误报出，不作验收。

### 4.3 循环、深度与规模上限

| 限制 | 值 | 超限错误码 |
|---|---|---|
| 模板嵌套 `APPLY` 循环（展开调用栈上再次出现同一模板） | 禁止 | `E_TEMPLATE_CYCLE` |
| 模板嵌套展开深度（顶层 `APPLY` 记为深度 1） | ≤ 16 | `E_TEMPLATE_DEPTH` |
| 单个模板体的语句（声明 + `APPLY`）数 | ≤ 200 | `E_TEMPLATE_LIMIT` |
| 一次装载经展开生成的顶层声明总数（不含模板体本身；含模块自身声明与全部展开产物） | ≤ 2000 | `E_TEMPLATE_LIMIT` |

- 三个限制都在展开期判定，均为 `phase: 'load'`。
- 超过 16 层但栈上无环 → `E_TEMPLATE_DEPTH`；有环优先报 `E_TEMPLATE_CYCLE`（在进入第 N+1 次展开前先检查调用栈）。

### 4.4 展开产物的来源信息

- 展开产物上挂 `expandedFrom: { template, callSite: { file, line, col }, argExpr }`（实现字段；不要求出现在语言表面）。
- 展开产物 `span` 定位到**调用点**（顶层生成的声明 `span.file/line/col` 为 `APPLY` 位置；模板体内嵌套生成的保持最内层调用点）——这样所有既有 sema 诊断天然指向调用者文件。

## 5. 卫生与边界

### 5.1 无运行时能力

- 模板展开期只做 AST 结构变换与卫生改名，不读取运行时表数据、不访问文件/网络/时间/随机。
- 模板体不得出现 `COMMAND` 效果以外的「执行」构造——模板体内连普通 `COMMAND` 声明都允许，但声明本身不执行；模板体内不允许裸查询/裸表达式语句。

### 5.2 卫生改名

- 规则：模板体内**直接书写**的声明名（表/规则/视图/约束/操作/命令/类型/枚举名、枚举值）与**私有**辅助名称，对每次展开做改名，名字形如：

  ```
  <Orig>__<TemplateName>_<n>
  ```

  `n` 为本次装载内的全局展开序号（从 1 起，每次 `APPLY` 自增）。改名作用域为该次展开生成的**全部声明及其内部引用**（表名、列名、规则名、视图名、操作名、命令名、类型名、枚举名、枚举值在模板体内的所有引用同步改名）。
- 由 `$p` 实参注入的名字（调用方的标识符）**不改名**——调用方写的名字保持原样。
- 同理，`$p` 实参注入的**字面量**（含枚举字面量 `@Red`）按原样克隆，不做卫生改名：调用方写的 `@Red` 永远指调用方作用域的枚举值，不得被模板内部同名枚举值的改名结果捕获；模板体内直接书写的枚举字面量仍按卫生改名。
- 因此：调用方与被调模板使用同名内部辅助名（如都叫 `Helper`）不会互相捕获；模板生成的辅助表叫 `Helper__MyTpl_1`，调用方自己的 `Helper` 原样保留。
- 调用方若手工写出形如 `X__T_1` 的名字并恰好撞上生成名，属于用户自担冲突，semma 会报 `E_SEM_DUPLICATE`；不作为缺陷处理。
- 卫生改名的对象是**顶层声明名**（类型/枚举/枚举值/表/规则组/视图/约束/操作/命令）；列名、操作形参名、规则头变量等局部名不改名（它们各自局部作用域内一致，不会跨展开冲突）。
- 卫生改名只对「私有声明名」生效；`$p` 传入的名字即便在模板体里被反复引用，也保持原名。

### 5.3 生成物等同手写

- 展开产物进入既有 `analyzeSystem`，走完整 sema：类型/键/视图依赖/分层/`SELECT *`/聚合规则/约束/操作/命令全部按 R1/R2 规则检查；不合法的模板使用会在生成物上报既有的 `E_SEM_*` 码。
- 诊断定位：生成物诊断的 `file/line/col` 指向 `APPLY` 调用点（见 §4.4），`message` 前缀含模板名与展开来源（`模板 <Tpl> 展开产物: ...`），`related` 含展开来源链项（`{ kind: 'expansion', template, file, line, col }`）。
- 依赖图（规则/视图依赖、分层计划）把生成物当作普通声明参与计算。

## 6. 诊断与来源链

- 新增诊断字段统一沿用 `ChalkError` 形状：`{ severity, code, message, file, line, col, related, phase }`。
- 展开期错误的 `related` 条目：
  - `{ kind: 'expansion', template: '<Tpl>', file, line, col }` —— 每一层 `APPLY` 调用点一条，由外到内。
  - 模板声明原点：`{ kind: 'template-decl', template: '<Tpl>', file, line, col }`。
- `E_MODULE_*` / `E_TEMPLATE_*` 均 `phase: 'load'`，`file/line/col` 为触发点：`E_MODULE_IMPORT` 指向 `IMPORT` 所在位置（含路径非字符串字面量、越界、解析失败）；`E_MODULE_EXPORT` 指向 `EXPORT` 行；`E_MODULE_CYCLE` 指向触发环的 `IMPORT`，`related` 为环上各节点发出的环内 `IMPORT` 位置（`file` 为该节点文件）；`E_TEMPLATE_UNDEFINED`/`E_TEMPLATE_ARITY`/`E_TEMPLATE_CYCLE`/`E_TEMPLATE_DEPTH` 指向触发它的 `APPLY` 调用点（`related` 为外→内的展开帧）；`E_TEMPLATE_LIMIT` 中「单模板体语句数 > 200」在声明期即判定、定位在 `TEMPLATE` 声明行（未被 `APPLY` 也报），「一次装载生成的顶层声明总数 > 2000」定位在触发超限的 `APPLY` 调用点；`E_TEMPLATE_ARG` 中「实参形态与位置不符」（名称位置传字面量、`LIMIT` 非法实参）指向 `APPLY` 调用点，而「模板体使用未声明 `$x`」指向模板体内该 `$x` 的使用位置；模板体内的 `IMPORT`/`MODULE`/`EXPORT`、嵌套 `TEMPLATE` 不走 `E_MODULE_*`，由 parser 报 `E_PARSE_UNEXPECTED`。
- `E_SEM_DUPLICATE`（模板重名）定位在后一份 `TEMPLATE` 声明，`related` 含前一份 `{ kind:'template-decl', template, file, line, col }`。
- 既有 sema/eval 诊断在展开产物上附加 `related` 来源链（不改变主 `code`，不改变既有码表）。

## 7. 错误码增量（R3 新增 9 个）

| 码 | 阶段 | 触发 |
|---|---|---|
| `E_MODULE_IMPORT` | load | `IMPORT` 路径不是字符串字面量、文件不存在、越出装载根、导入的是内容包（模板体内的 `IMPORT` 属语法期 `E_PARSE_UNEXPECTED`） |
| `E_MODULE_CYCLE` | load | 模块导入环（含自导入） |
| `E_MODULE_EXPORT` | load | `EXPORT` 列出的名字在本模块没有对应 `TEMPLATE` 声明 |
| `E_TEMPLATE_UNDEFINED` | load | `APPLY` 目标模板不存在，或未导出给当前模块 |
| `E_TEMPLATE_ARITY` | load | `APPLY` 实参个数与形参个数不一致 |
| `E_TEMPLATE_ARG` | load | 实参形态与位置不符；模板体使用未声明 `$x`；`LIMIT` 位置传标识符/非整数字面量 |
| `E_TEMPLATE_CYCLE` | load | 模板展开循环 |
| `E_TEMPLATE_DEPTH` | load | 模板嵌套展开深度 > 16 |
| `E_TEMPLATE_LIMIT` | load | 单模板体语句数 > 200，或展开生成顶层声明总数 > 2000 |

- R2 冻结的既有码全部保持；生成物 sema 失败沿用既有 `E_SEM_*`。
- Host 信封对以上错误的表现与既有一致：`ok:false, kind:'error', code, phase:'load', diagnostics:[{...related}]`。

## 8. Host API v1 冻结（R3-6）

- `API_VERSION` 由 `'0.9-r1'` 升为 **`'1.0'`**；`model.languageVersion` 与存档 `languageVersion` **保持 `'0.9-r1'`**（语言语义版本不随 API 版本变化；R4 迁移链再议）。
- 信封字段集合冻结（13 个）：`ok, kind, code, message, data, revision, workspaceId, phase, truncated, nextCursor, citations, diagnostics, apiVersion`。
- 方法表（**15 个**，R3 在 R1/R2 既有 13 个上新增 2 个只读方法）：

| 方法 | 读写 | 输入要点 | 成功 `data` 要点 |
|---|---|---|---|
| `workspace.validate` | 只读 | `systemPaths`（+`contentPaths`、`evalLimit`、`systemVersion`）；或 `workspaceId`（对已开工作区重校验） | `{ valid:true, diagnostics:[], summary }`；失败时 `data:{ valid:false, diagnostics, summary:null }` |
| `workspace.open` | 会话 | `systemPaths`（+`contentPaths`、`seed?`、`savePath?`、`newInstance?`、`evalLimit?`、`systemVersion?`） | `{ workspaceId, instanceId, revision, system:{systemVersion,languageVersion}, contentPack, saveSummary }` |
| `workspace.close` | 会话 | `workspaceId` | `{}`；信封 `revision/workspaceId` 保留关闭前值 |
| `workspace.list` **新增** | 只读 | 无 | `{ workspaces: [{ workspaceId, revision, systemFile, contentFile, modules:[{name,file,entry}], summary }] }` |
| `objects.list` | 只读 | `workspaceId`；可选 `kinds?: string[]`、`filter?: string`、`limit?`、`cursor?` | `{ items:[{kind,name,module,file,line,col,summary}], total }` + 分页信封字段 |
| `objects.describe` | 只读 | `workspaceId`, `kind`, `name` | 对象详情（**扁平对象**，无 `object` 包装；字段见 `HOST-API-V1.md` §4.2） |
| `table.read` | 只读 | `workspaceId`, `name`；可选 `filter?`、`orderBy?`、`columns?`、`limit?`、`cursor?` | `{ name, kind, columns, rows, rowCount, total, revision }` + 分页信封字段 |
| `query.run` | 只读 | `workspaceId`, `query`；可选 `limit?`、`cursor?` | `{ columns, rows, rowCount, total, truncated, nextCursor, revision, elapsedMs }` |
| `command.dryRun` | 只读 | `workspaceId`, `command`, `args?` | `{ available:true, status:'available', command, operation, bindings, wouldDrawRng }`；不可用 → `kind:'unavailable', code:'UNAVAILABLE', data:{ available:false, … }` |
| `command.execute` | 写（内存态） | `workspaceId`, `command`, `args?`, `expectedRevision`, `requestId` | `{ result }`（信封 `revision` 为执行后 revision） |
| `analyze.explainUnavailable` | 只读 | `workspaceId`, `command`, `args?` | 维持 R2 语义（不可用原因说明）；**永不作为成功证明** |
| `analyze.impact` **新增** | 只读 | `workspaceId`, `target`（裸名或 `kind:name`） | `{ target, directlyAffected, transitivelyAffected, affectedRules, affectedViews, affectedOperations, affectedCommands }`（依赖图静态闭包；R4-6 再扩展） |
| `save.save` | 写（文件） | `workspaceId`, `expectedRevision`, `requestId`；`savePath`/`file`/`name` 三选一 | `{ saveId, savePath, checksum, revision, formatVersion }`（`formatVersion` 为整数，当前 `1`） |
| `save.load` | 写（文件 → 内存实例） | `workspaceId`, `expectedRevision`, `requestId`, `savePath`（或 `saveId`/`file`） | `{ instanceId, revision, saveId, summary:{ tables:{表名:行数}, actionLogCount, contentPack, systemVersion } }` |
| `save.replay` | 只读 | `workspaceId`, `savePath`（或 `saveId`/`file`） | `{ steps, revision, rng:{ seed, state }, tables }` |

- 上表为 `docs/HOST-API-V1.md` §3 的同口径摘要（两者与 `src/host/api.js` 必须逐格一致，`verify-r3.mjs` 做机械核对）。
- `workspace.validate` 与 `workspace.open` 同口径透传 `evalLimit`（发散递归视图在 validate 阶段同样报 `E_EVAL_LIMIT`）；`workspace.open` 允许 `savePath` 从存档恢复，`savePath` 与 `newInstance:true` 互斥（`E_ARG_TYPE`）。
- 写方法（`command.execute`/`save.save`/`save.load`）：`expectedRevision !== revision` → `E_STALE_REVISION`（`data:{ expectedRevision, currentRevision }`）；`requestId` 幂等（同指纹重放返回缓存信封，不同指纹 → `E_HOST_DUPLICATE_REQUEST`）；`save.save` 落盘采用临时文件 + `rename` 原子替换；只读 Host（`allowWrite:false`）调用写方法 → `E_PERMISSION_DENIED`。
- 错误码：Host 自身 `E_ARG_*` / `E_HOST_*` / `E_PERMISSION_DENIED` / `E_INTERNAL` 详见 `HOST-API-V1.md` §2；未知方法 → `E_ARG_TYPE`（phase `host`，消息 `未知 Host 方法: X`）。
- **契约测试**：`tests/conformance/api.js` 与新增 `tests/conformance/host-v1.js` 逐方法断言信封字段集合、`apiVersion === '1.0'`、类型、未知方法、未知工作区、`workspace.list` 与 `analyze.impact` 语义。
- 兼容性承诺：v1 内方法名、信封字段名、既有错误码不复用不删除；新增能力只能追加方法或追加可选字段；破坏性变更需 v2 与 ADR。

## 9. MCP 只读骨架（R3-7）

- 传输：stdio，按行分隔的 JSON-RPC 2.0 文本；日志只写 stderr，stdout 只出协议帧。
- 协议版本：`2026-07-28`，无状态（不实现 `initialize`；每请求 `_meta` 携带 `io.modelcontextprotocol/protocolVersion` 与 `clientCapabilities/clientInfo`）。
- 方法：`server/discover`、`tools/list`、`tools/call`、`resources/list`、`resources/read`（+ `ping` 可选）。
- 工具（**只读**，无写工具）：
  - `chalk_validate` → `workspace.validate`
  - `chalk_open` → `workspace.open`
  - `chalk_list_objects` → `objects.list`
  - `chalk_describe_object` → `objects.describe`
  - `chalk_read_table` → `table.read`
  - `chalk_query` → `query.run`
  - `chalk_dry_run` → `command.dryRun`
  - `chalk_impact` → `analyze.impact`
  - `chalk_workspace_list` → `workspace.list`
  - 明确**不注册**：`command.execute`、`save.save`、`save.load`、`save.replay`、`workspace.close`。
- `tools/call` 结果：`{ resultType:'complete', isError:false, content:[{type:'text', text:<JSON 串>}], structuredContent:<Host 信封 + tool> }`；Host 业务错误是正常 tool result（`isError:false`，`structuredContent.ok:false`）；未知工具 → JSON-RPC error `{ code:-32602, message:'Unknown tool: X', data:{ code:'E_MCP_UNKNOWN_TOOL', tool:'X' } }`。
- `tools/call` 入参校验（相对已发布的 `inputSchema` 最小校验）：非字符串 `name`（不做 `String()` 强转）、`required` 缺失、`additionalProperties:false` 下出现未声明字段、顶层或数组元素类型不符 → JSON-RPC error `{ code:-32602, data:{ code:'E_MCP_INVALID_PARAMS', field, reason, expected?, actual?, tool? } }`；类型级细节仍由 Host 兜底。
- `server/discover` 的 `capabilities` 只宣告已实现的 `tools` 与 `resources`（不宣告 `prompts`）；`prompts/list` 属未实现方法，返回 `-32601 E_MCP_UNKNOWN_METHOD`。
- 资源：`chalk://workspace/{id}/summary`、`chalk://workspace/{id}/objects`、`chalk://workspace/{id}/object/{kind}/{name}`、`chalk://workspace/{id}/source/{module}`（只读；含 `source` 或 `span`/诊断来源）。
- 环境变量：`CHALK_ROOT`（工作区根，缺省为进程 cwd）与 `CHALK_WORKBENCH=...` 无关。启动失败/致命错误退出码非 0。

## 10. Workbench 只读外壳（R3-8）

- 形态：`workbench/` 下的 Node 静态服务器 + 静态前端（原生 HTML/CSS/JS，无第三方依赖、无构建步骤）；`node workbench/server.js --root <dir> --port <n>` 启动，仅监听 `127.0.0.1`。
- 后端只做两件事：静态文件；`POST /api/invoke` 透传 Host `invoke`，且**只允许只读方法白名单**（`workspace.validate/open/list/close`? close 为会话收尾可允许；`objects.list/describe`、`table.read`、`query.run`、`command.dryRun`、`analyze.explainUnavailable`、`analyze.impact`）。白名单外（含 `command.execute`、`save.*`）一律 `403`，`code:'E_WB_READONLY'`。
- 前端功能（只读）：工作区打开/关闭、对象树（类型/表/规则/视图/约束/操作/命令，标注模块）、只读表格浏览（分页）、查询编辑器（`query.run` + 错误诊断展示）、对象详情。
- 端到端测试：`prototypes/` 外的正式 E2E `tests/workbench/e2e.js` 用无浏览器 HTTP 断言 + 可选 DOM 静态检查；判定「只读」：写方法请求被 403 拒绝，revision 不增长，加载前后源码文件哈希不变。

## 11. 可执行规范示例

R3 示例由 `tests/conformance/r3-spec-examples.js` 逐字提取本节的 chalk-file / chalk-open / chalk-query 代码块执行。
约定：

- `chalk-file id=<model> path=<rel> [entry]`：属于 `model` 的一份源文件；带 `entry` 的块为入口（`workspace.open` 的 `systemPaths[0]`），其余文件由 `IMPORT` 相对路径引用。
- `chalk-query model=<id> expect=rows|error:CODE rows=<紧凑 JSON>`：对已打开模型执行 `query.run`（同 R2 约定：`expect=error:CODE` 要求 `code===CODE && phase==='query'`；期望 load 期错误用 `chalk-open model=<id> expect=error:CODE`，断言 `workspace.open` 失败且 `code===CODE && phase==='load'`）。

### 11.1 基础模板（表 + 规则 + 操作/命令）

参数充当**完整名字**（名字拼接如 `Init_$name` 不支持，见 §4.2）。

```chalk-file id=legal path=main.chalk entry
MODULE main

TEMPLATE Pair($tbl, $rel, $op, $cmd)
BEGIN
  SAVE TABLE $tbl {
    KEY(owner)
    owner Int,
    value Int
  };
  RULE $rel(owner, value) {
    $tbl(owner, value)
  };
  OPERATION $op(who: Int, v: Int) {
    EFFECTS { add $tbl(who, v); }
  };
  COMMAND $cmd(who: Int, v: Int) -> $op(who, v);
END

APPLY Pair(Stash, StashAll, PutStash, CmdStash);
```

```chalk-query id=q-legal model=legal expect=rows rows=[]
SELECT s.owner, s.value
FROM Stash s
```

```chalk-query id=q-legal-rule model=legal expect=rows rows=[]
SELECT r.owner, r.value
FROM StashAll r
```

### 11.2 卫生：调用方与被调模板同名不互相捕获

```chalk-file id=hygiene path=main.chalk entry
MODULE main

TABLE Helper { KEY(id) id Int, note String };

TEMPLATE Aux($t)
BEGIN
  TABLE Helper { KEY(id) id Int, v Int };
  RULE AuxView(id, v) { Helper(id, v) };
  TABLE $t { KEY(id) id Int, v Int };
END

APPLY Aux(Mine);
```

```chalk-query id=q-hygiene-1 model=hygiene expect=rows rows=[]
SELECT h.id, h.note
FROM Helper h
```

```chalk-file id=hyg-vis path=main.chalk entry
MODULE main
TEMPLATE T($t, $r)
BEGIN
  TABLE Helper { KEY(id) id Int, v Int };
  TABLE $t { KEY(id) id Int, v Int };
  RULE $r(id, v) { Helper(id, v) };
END
APPLY T(Mine, Look);
```

```chalk-query id=q-hyg-vis model=hyg-vis expect=rows rows=[]
SELECT l.id
FROM Look l
```

```chalk-query id=q-hyg-vis2 model=hyg-vis expect=rows rows=[]
SELECT m.id, m.v
FROM Mine m
```

### 11.3 跨模块：模板定义在一处，另一处 APPLY 后查询

```chalk-file id=modmain path=main.chalk entry
MODULE app
IMPORT "lib.chalk"
APPLY Metric(NightOwl, NightOwlView, NightOwlPush, CmdNightOwl);
```

```chalk-file id=modmain path=lib.chalk
MODULE lib
EXPORT Metric

TEMPLATE Metric($name, $view, $op, $cmd)
BEGIN
  SAVE TABLE $name {
    KEY(id)
    id Int,
    score Int
  };
  RULE $view(id, score) {
    $name(id, score)
  };
  OPERATION $op(who: Int, n: Int) {
    EFFECTS { add $name(who, n); }
  };
  COMMAND $cmd(who: Int, n: Int) -> $op(who, n);
END
```

```chalk-query id=q-mod model=modmain expect=rows rows=[]
SELECT v.id, v.score
FROM NightOwlView v
```

```chalk-open id=mod-cycle model=mod-cycle expect=error:E_MODULE_CYCLE
```

```chalk-file id=mod-cycle path=main.chalk entry
MODULE a
IMPORT "b.chalk"
TABLE A { KEY(id) id Int };
```

```chalk-file id=mod-cycle path=b.chalk
MODULE b
IMPORT "main.chalk"
TABLE B { KEY(id) id Int };
```

```chalk-open id=tpl-undef model=tpl-undef expect=error:E_TEMPLATE_UNDEFINED
```

```chalk-file id=tpl-undef path=main.chalk entry
MODULE main
IMPORT "lib.chalk"
APPLY Missing(X);
```

```chalk-file id=tpl-undef path=lib.chalk
MODULE lib
TEMPLATE Secret($t)
BEGIN
  TABLE $t { KEY(id) id Int };
END
```

```chalk-open id=tpl-cycle model=tpl-cycle expect=error:E_TEMPLATE_CYCLE
```

```chalk-file id=tpl-cycle path=main.chalk entry
MODULE main
TEMPLATE A($t) BEGIN APPLY A($t); END
APPLY A(X);
```

```chalk-open id=tpl-arity model=tpl-arity expect=error:E_TEMPLATE_ARITY
```

```chalk-file id=tpl-arity path=main.chalk entry
MODULE main
TEMPLATE One($t) BEGIN TABLE $t { KEY(id) id Int }; END
APPLY One(X, Y);
```

```chalk-open id=tpl-arg model=tpl-arg expect=error:E_TEMPLATE_ARG
```

```chalk-file id=tpl-arg path=main.chalk entry
MODULE main
TEMPLATE One($t) BEGIN TABLE $t { KEY(id) id Int }; END
APPLY One(5);
```

```chalk-open id=gen-sema model=gen-sema expect=error:E_TYPE_UNKNOWN
```

```chalk-file id=gen-sema path=main.chalk entry
MODULE main
TEMPLATE Bad($t, $col) BEGIN TABLE $t { KEY(id) id Int, x MissingType }; END
APPLY Bad(X, y);
```

> 注：生成的 `Bad` 表列类型 `MissingType` 不存在，走全量 sema 报 `E_TYPE_UNKNOWN`（load 期）；诊断 `file/line/col` 指向 `APPLY` 调用点，`related` 带模板来源链。

### 11.4 卫生：`$p` 注入的枚举字面量不被模板内同名枚举值捕获（§4.2/§5.2）

模板 `Mark` 体内声明了与调用方同名的枚举值 `Red`（卫生改名为 `Red__Mark_1`），但调用方传入的实参 `@Red` 按原样注入，仍指调用方的 `Color.Red`；`Flag.c` 为 `Color`，规则类型检查通过。

```chalk-file id=inj-enum path=main.chalk entry
MODULE app
IMPORT "lib.chalk"

ENUM Color { Red, Blue };

SAVE TABLE Flag {
  KEY(id)
  id Int,
  c Color
};

APPLY Mark(Flag, FlagRed, @Red);
```

```chalk-file id=inj-enum path=lib.chalk
MODULE lib
EXPORT Mark

TEMPLATE Mark($t, $r, $e)
BEGIN
  ENUM Shade { Red, Black };
  RULE $r(id, c) { $t(id, c) c = $e };
END
```

```chalk-query id=q-inj-enum model=inj-enum expect=rows rows=[]
SELECT f.id, f.c
FROM Flag f
```

反之，若模板把注入的 `@Red` 用在模板内部枚举 `Inner` 的列上，则按调用方类型检查报 `E_TYPE_MISMATCH`（不得被静默当作 `Inner` 的改名值）：

```chalk-open id=inj-enum-bad model=inj-enum-bad expect=error:E_TYPE_MISMATCH
```

```chalk-file id=inj-enum-bad path=main.chalk entry
MODULE app
IMPORT "lib.chalk"

ENUM Color { Red, Blue };

TEMPLATE Tmp($r, $e)
BEGIN
  ENUM Inner { Red };
  TABLE Box { KEY(id) id Int, c Inner };
  RULE $r(id, c) { Box(id, c) c = $e };
END

APPLY Tmp(BadRule, @Red);
```

```chalk-file id=inj-enum-bad path=lib.chalk
MODULE lib
```

## 12. 验收对照（R3-9 项，详见 `docs/archive/phase-reports/R3.md` §4）

1. 模板生成表+规则+操作并在另一模块可查询（§11.1、§11.3）。
2. 卫生：调用方与模板内部同名不互相捕获（§11.2）。
3. 循环/上限/arity/arg/undefined/export 负例均有对应错误码（§11.3）。
4. 生成物走全量 sema 与依赖图（§11.3 `gen-sema`；`e2e` 断言依赖图含生成物）。
5. Host API v1 冻结：15 方法 + 契约测试 + ADR-0016。
6. MCP 只读：无写工具、revision 不变、错误统一、资源带来源。
7. Workbench 只读：对象树/表格/查询 E2E，写方法 403。
8. 冻结纪律：R1/R2 套件仅按「R3 相位口径」做最小同步（apiVersion、顶层目录、方法数），语义断言不变。
9. R3 报告与返工记录。
