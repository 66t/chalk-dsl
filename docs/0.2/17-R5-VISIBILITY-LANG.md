# 17 · R5-2 语言可见性谓词（H2，0.4 edition）设计书

- 状态：**R5-2 已实现并收口（2026-12-31）**；对应路线图 [10 §7 RM-55](10-ROADMAP.md)、决策 [11 DEC-19 / DEC-24](11-DECISIONS.md)、ADR [0028](../adr/0028-r5-visibility-lang-predicate.md)（**Accepted**）、08 架构影响 [RES-08-08 / Q8](08-ARCHITECTURE-IMPACT.md)、规范 [CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) 卷 A S-09
- 性质：**语言版本 0.4 edition 增量**（`languageVersion: "0.4"`；0.4 ⊇ 0.3；0.1 / 0.2 / 0.3 拒绝新语法）；**0 新错误码（复用既有 104 码）、0 新关键字（保留字表增 `VIEWER`：0.4 保留字 `IF / ELSE / VIEWER`）、0 新 Host API 方法（21）、0 新信封字段（13）**；默认语言版本仍 0.1；产品版本仍记 0.2 内部发布（0.3 / 0.4 规范均为内部收口、未对外发布）
- 实现：语言层 [`src/core/lang.js`](../../src/core/lang.js)、[`src/core/ast.js`](../../src/core/ast.js)、[`src/core/parser.js`](../../src/core/parser.js)、[`src/sema/analyzer.js`](../../src/sema/analyzer.js)、[`src/interp/eval.js`](../../src/interp/eval.js)、[`src/runtime/runtime.js`](../../src/runtime/runtime.js)、[`src/interp/prove.js`](../../src/interp/prove.js)；宿主与三端 [`src/host/api.js`](../../src/host/api.js)、[`src/cli.js`](../../src/cli.js)、[`src/mcp/server.js`](../../src/mcp/server.js)、[`workbench/server.js`](../../workbench/server.js)
- 正式套件：[`tests-r5/`](../../tests-r5/README.md)（T-52-01…12）；证据：[`data/r5/`](data/r5/README.md)

## 1. 问题与目标（H2）

**问题**：R5-1（H1，宿主读时过滤）解决了多玩家隐藏信息泄露，但可见性规则写在宿主策略 JSON 里（`{ tables: { 表名: 归属列 } }`），只有「归属列 == viewer」一种形态，且模型自身不携带可见性约束——宿主未配置策略时模型无法自行声明行级可见性；「公共牌 `holder = 0`」「与操作者/视角有关的复合条件」等无法表达。08 EXP-08 对 H2 的纸面评估为「未做；触 AST/analyzer/prove/canonical，核心假设候选，成本不清」；DEC-19 要求「B 若要做须单独立项（核心/边界不清）」，02 语义边界未给出。

**决策**（DEC-24，在 DEC-19 选项 B 框架下单独立项）：采纳 **H2 最小自洽形态——语言级可见性谓词**：0.4 edition 新增表体子句 `VISIBLE WHEN <Bool 谓词>` 与保留字 `VIEWER`（谓词内的请求者标量）；谓词由语言求值器在**读路径**执行，**写/约束/存档/重放为系统模式（不裁剪）**。与 H1 互补：H1 不改语言层；H2 让模型自带可见性约束，二者可叠加（AND）。

**目标（RM-55 验收口径）**：

1. 新增 **0.4 edition**（`languageVersion: "0.4"`；`is02()/is03()` 对 0.4 为真，新增 `is04()`；保留字 `IF / ELSE / VIEWER`）；0.1 / 0.2 / 0.3 对 `VISIBLE WHEN` 保持拒绝（`E_PARSE_EXPECTED`，提示需要 0.4）；0.4 ⊇ 0.3；
2. 表声明（静态表与存档表）表体可写至多一处 `VISIBLE WHEN <Bool 谓词>`；`VIEWER` 为谓词内的请求者标量（`Actor`），可与任意标量列比较（运行时严格相等，不同型即不等）；
3. 谓词只在 **actor 模式（`phase:'query'`）** 生效：`table.read`、`query.run`、`analyze.prove` 及视图/规则/JOIN/聚合/`COUNT(*)` 全部基于谓词过滤后的可见行；**写路径（`command.dryRun/execute`）、约束检查、`save.save`、`save.load` 运行时、`save.replay`、`save.verify` 完整性判定为系统模式（全量，不裁剪）**；
4. 受约束读出口（7 个）门槛：模型含 `VISIBLE WHEN` 或宿主配置 `visibility` 时缺 `viewer` → `E_ARG_MISSING`；裁判视角 `"*"` 全见（跳过谓词与策略）；0.4 且无策略/无谓词时 `viewer` 可单独作 actor（不强制）；
5. 与 H1 叠加：策略列过滤 ∧ 语言谓词，同时生效；
6. 三端适配：CLI `--lang <0.1|0.2|0.3|0.4>`，0.4 下可仅 `--viewer`；MCP `CHALK_LANG=0.4` + 仅 `CHALK_VIEWER`；Workbench `lang` 选项 / `--lang` 旗标 + 仅 `viewer`；
7. 不变量：0 新错误码（104 行）、0 新 Host 方法（21）、信封 13 字段、只读不改 `revision`、既有套件（0.1 20/20、0.2 78/78、0.3 18/18、R5-1 15/15）保持通过。

## 2. 语言表面（0.4 edition）

### 2.1 产生式（S-09-01 / S-09-02）

```ebnf
(* 在卷 B TPL/MDL 产生式基础上的 0.4 增量 *)
TableBodyItem4 ::= ColumnDecl | KeyClause | "VISIBLE" "WHEN" Expr    (* 仅 0.4；每表至多一处 *)
Primary4       ::= ... | "VIEWER"                                     (* 0.4 保留字；Expr 内主表达式 *)
```

- `VISIBLE` / `WHEN` **不是关键字**（词法表不变），解析器在表体内按相邻两个标识符 `VISIBLE WHEN` 识别子句；`VISIBLE` 未紧跟 `WHEN` 时仍按普通列名解析（0.4 非破坏）。
- `VIEWER` 在 0.4 为保留字（`lexer.isKeyword` 经 `lang.reserved()`），在表达式主位置解析为 `Ast.Actor`；在 0.1 / 0.2 / 0.3 中 `VIEWER` 只是普通标识符（既有可能用法不破坏）。
- 语法门控：
  - 0.1 / 0.2 / 0.3 遇 `VISIBLE WHEN` → `E_PARSE_EXPECTED`（`VISIBLE WHEN 需要语言版本 0.4（当前 0.x）；请加 --lang 0.4 或设置 CHALK_LANG=0.4`）；
  - `TEMPLATE` 体内表体写 `VISIBLE WHEN` → `E_PARSE_UNEXPECTED`（`VISIBLE WHEN 不允许出现在 TEMPLATE 体内`）；
  - 同一表重复 `VISIBLE WHEN` → `E_SEM_DUPLICATE`。
- AST：`TableDecl` 仅在存在谓词时挂 `visibleWhen`（0.1–0.3 AST 形状不变）；新增 `Actor` 节点。标准序列化（canonical）无格式变化。

### 2.2 谓词语义与校验（S-09-03）

- 谓词是**行级 Bool 表达式**，按当前表列名直接绑定行值；`VIEWER` 求值为本次请求的 actor 标量。
- 校验（analyzer，装载期）：
  - 谓词内合法引用：本表列名（裸列名）、字面量、枚举字面量、比较/逻辑/算术、标量函数、`VIEWER`（`Actor`）；
  - **表限定列名**（如 `Hand.owner`）→ `E_SEM_UNDEFINED`（`可见性谓词不支持表限定列名`）；
  - **子查询**（标量/`EXISTS`/`IN (SELECT ...)`）→ `E_SEM_SUBQUERY`；
  - **未知列** → `E_SEM_UNDEFINED`；**模板参数** 不在 0.4 表体谓词允许（模板体内已先拒）；
  - **非 Bool 谓词** → `E_TYPE_MISMATCH`；
  - **`RANDOM`** → `E_RANDOM_POSITION`（随机不在可见性谓词位置）；
  - `VIEWER` 出现在 `VISIBLE WHEN` 之外（查询/规则/视图等）→ `E_SEM_UNDEFINED`（`VIEWER 只能用于 VISIBLE WHEN 谓词`）。
- `Actor` 与任意标量类型（`Int` / `Float` / `String` / `Bool`）可比较（`isComparable` 扩展）；运行时严格相等（`valuesEqual`）：列 `Int` 时 `VIEWER=1` 匹配、`"1"` 不匹配；`Bool` 列可用 `active = VIEWER`；`String` 列可用 `owner = VIEWER`。
- 同一张表至多一个谓词；`objects.describe` 对声明了谓词的 `table` / `save-table` 附加 `visibleWhen: <exprText>`（如 `"(owner = VIEWER)"`、`"((holder = VIEWER) OR (holder = 0))"`），不含行数据。

## 3. 求值：actor 模式 vs 系统模式（S-09-04）

| 模式 | 触发 | 谓词行为 |
|---|---|---|
| **actor 模式** | 读路径 `Runtime` 由 `Host._readView` 以 `actor: viewer` 构造；`ctx.phase === 'query'` 且 `actor !== undefined`（`'*'` / 缺省 → `undefined`） | `readRelation` 对声明了 `VISIBLE WHEN` 的表按谓词过滤行（`ctx.visRows` 按表缓存 `{rows, out}`，行数组替换即失效）；未声明谓词的表不受影响 |
| **系统模式** | `actor === undefined`（`'*'` 裁判、宿主未传 viewer、写命令/约束/草稿 dctx、`save.*` 校验与重放） | 不调用谓词，行全量可见 |

要点：

- **读路径统一**：`table.read`、`query.run`、`analyze.prove` 全部经同一个 `Runtime` actor 模式 / `proveTuple(..., {actor})`；视图（`AllHands`）、规则（`Owned`）、JOIN、聚合、`COUNT(*)` 在可见行上求值，派生结果自动只基于可见行。
- **写路径系统模式**：`Runtime._ctx('command')` 不传 actor → `command.dryRun` / `command.execute` 的约束检查、REQUIRES 求值、EFFECTS 执行与全量运行时一致；因此 actor=1 也可以操作 actor=1 看不到的他人行（如 `play(2, 201)`）——可见性只裁剪「读」，不改变写语义。
- **存档/重放系统模式**：`save.save` 写全量存档（含不可见行）；`save.replay` 全量重放；`save.load` 运行时全量载入（载入后读路径再按 actor 裁剪），仅 `summary.tables` 计数按视角；`save.inspect` 的 `tables` 计数按视角并叠加语言谓词；`save.verify` 完整性在完整存档上判定，非裁判视角仍脱敏 `diagnostics[].message`（保留 `code`）。
- **无持久化泄漏**：存档不记录策略/视角/谓词过滤结果；`revision` / 幂等 / 游标语义不变。
- **H1 ∧ H2 叠加**：宿主策略与语言谓词各自在读路径生效，结果取交集；裁判视角 `"*"` 跳过两者（全量）。`Host._visibleCounts`（`save.inspect` / `save.load` 计数）先应用宿主列过滤，再调用 `filterVisibleRows(model, tableName, rows, actor)` 应用语言谓词。

## 4. 宿主门槛与三端适配（S-09-05）

### 4.1 受约束读出口（7 个）

`table.read`、`query.run`、`analyze.prove`、`objects.describe`、`save.inspect`、`save.verify`、`save.load`：

- 宿主配置 `visibility` 或模型任一表含 `visibleWhen` → 缺 `viewer` → `E_ARG_MISSING`（`phase:'host'`；模型谓词时消息为「模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）」；两者皆有则沿用策略消息）；
- `viewer` 同时作为语义上的 actor（`VIEWER`）；`"*"` 为裁判视角（跳过策略与谓词）；固定视角不可被逐调用覆盖（`E_ARG_TYPE`，`宿主已固定视角（viewer），逐调用不可覆盖`）；
- 0.4 下 `createHost({ lang: '0.4', viewer })` 无策略也允许（`viewer` 作 actor）；`< 0.4` 无策略仍拒绝（`E_ARG_TYPE`，`未配置可见性策略（visibility），viewer 不可用`）；
- 0.4 且无策略/无谓词时，逐调用 `viewer` 可传可不传（不裁剪，仅在存在谓词时生效）；
- `objects.list`、`workspace.validate/open/close/list/source`、`command.*`、`analyze.explainUnavailable/impact`、`save.save/replay/list/migrate` 不要求视角（与 R5-1 相同）。

### 4.2 三端

| 入口 | 语言版本 | 视角/策略 | 说明 |
|---|---|---|---|
| Host | `createHost({ lang: '0.4' })` | `viewer`（0.4 可单给）/ `visibility` + `viewer` | 行为见 §4.1 |
| CLI | `--lang <0.1\|0.2\|0.3\|0.4>`（或 `CHALK_LANG`） | `--viewer <v>`（0.4 可单独）；`--visibility <file>` 仍须配 `--viewer` | 非 0.4 仅 `--viewer` 仍报 `--viewer 需要同时提供 --visibility <策略文件>`；`--lang` 值错误消息列全 0.1 / 0.2 / 0.3 / 0.4 |
| MCP | `CHALK_LANG=0.4` | `CHALK_VIEWER`（0.4 且 `CHALK_LANG=0.4` 时可单独）；`CHALK_VISIBILITY` 仍须配 `CHALK_VIEWER` | 工具 schema 仍 9 只读/13 写、均无 `viewer` 字段；缺 `CHALK_VIEWER` 时读出口 `E_ARG_MISSING`（不泄露） |
| Workbench | `createWorkbenchServer({ lang: '0.4' })` / CLI `--lang 0.4` | `viewer`（0.4 可单独）；`visibility` 仍须配 `viewer` | `parseArgv` 与构造选项均按有效语言版本校验配对；`/api/invoke` 原样透传 Host |

## 5. 错误口径（0 新错误码）

| 情形 | 错误码（既有） |
|---|---|
| 0.1 / 0.2 / 0.3 写 `VISIBLE WHEN` | `E_PARSE_EXPECTED` |
| `TEMPLATE` 体内写 `VISIBLE WHEN` | `E_PARSE_UNEXPECTED` |
| 同一表重复 `VISIBLE WHEN` | `E_SEM_DUPLICATE` |
| 谓词非 Bool | `E_TYPE_MISMATCH` |
| 谓词未知列 / 表限定列 / 模板参数 | `E_SEM_UNDEFINED` |
| 谓词子查询 | `E_SEM_SUBQUERY` |
| 谓词含 `RANDOM` | `E_RANDOM_POSITION` |
| `VIEWER` 出现在谓词之外 | `E_SEM_UNDEFINED` |
| 含谓词模型受约束出口缺 `viewer` | `E_ARG_MISSING` |
| 未知语言版本（`--lang 0.5` 等） | `E_ARG_TYPE` |

## 6. 不变量与兼容性

1. 0.1 / 0.2 / 0.3 冻结面零行为变化：既有写法不出现 `VISIBLE WHEN` / `VIEWER` 时语义与 R5-1 完全一致；`0.1` 套件 20/20、`0.2` 78/78、`0.3` 18/18（T-40/T-41 仅同步 0.4 edition 的列表与 CLI 文案断言，其中 T-40 增 `is04() === false` 断言）。
2. `API_VERSION === '1.0'`；`METHODS.length === 21`；信封 13 字段；`docs/ERROR-CODES.md` 104 行。
3. 语言版本默认仍 0.1；`--lang`/`CHALK_LANG`/`createHost({lang})` 显式选择 0.4；一个进程单语言版本（DEC-16）。
4. 存档格式字段不变；0.4 写档 `languageVersion: "0.4"`；读旧档沿用 J1（`E_SAVE_FORMAT`）。
5. 写/约束/存档/重放全量；读路径按 actor 过滤；不写状态、不推进 `revision`。

## 7. 测试互查（`tests-r5/` T-52-01…12）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-52-01/edition-meta | 0.4 edition 元信息 | `lang.list()` 含 0.4；`languageVersion "0.4"`、`reserved ['IF','ELSE','VIEWER']`、`is02/is03/is04`；0.1–0.3 原元信息；未知版本 `E_ARG_TYPE`；打开 `hidden04.chalk` 得 `languageVersion: "0.4"` |
| T-52-02/syntax-gates | 语法门控 | 0.4 接受 `VISIBLE WHEN`；0.1/0.2/0.3 → `E_PARSE_EXPECTED`（提示 0.4）；TEMPLATE 体内 `E_PARSE_UNEXPECTED`；重复 `E_SEM_DUPLICATE`；`VISIBLE` 作列名 0.1/0.4 均可用；0.4 ⊇ 0.3 样本 |
| T-52-03/predicate-semantics | 谓词语义校验 | 非 Bool → `E_TYPE_MISMATCH`；未知列 / 表限定列 / 谓词外 `VIEWER` → `E_SEM_UNDEFINED`；子查询 → `E_SEM_SUBQUERY`；`RANDOM` → `E_RANDOM_POSITION`；复杂 Bool 谓词通过 |
| T-52-04/table-read-actor | `table.read` | 存档表/静态表/视图/规则按谓词过滤；`"*"` 全量；严格相等（`"1"`、`true` 对 Int 列不匹配）；常量分支 `holder = 0` 任意视角可见；String/Bool 列谓词；分页/投影/信封不变 |
| T-52-05/query-actor | `query.run` | 行/`COUNT(*)`/`MAX`/JOIN/视图与规则源/静态表基于可见行；裁判全量；缺视角 `E_ARG_MISSING`；既有查询错误码不变 |
| T-52-06/prove-actor | `analyze.prove` | 隐藏元组不可证（`proven:false`/`proof:null`/`nodes:0`、载荷无他人行值）；静态/视图/规则同口径；裁判全量；缺视角 `E_ARG_MISSING` |
| T-52-07/gates-describe | 门槛与 describe | 含谓词模型 7 受约束出口缺 viewer → `E_ARG_MISSING`（消息含 VISIBLE WHEN）；`objects.describe` 附 `visibleWhen` 文本且视角无关、无行值；`objects.list`/`validate` 不要求视角；0.4 可单设固定 actor；`<0.4` 仍拒无策略 viewer |
| T-52-08/system-mode-write-save | 系统模式与 H1∧H2 | `dryRun`/`execute` 可操作他人行；`save.save` 全量（`languageVersion:"0.4"`）；`inspect`/`load` 计数按 actor、运行时全量、跨视角 `requestId` → `E_HOST_DUPLICATE_REQUEST`；`verify` 全量判定 + 非裁判脱敏；`replay` 各视角一致；策略∧谓词取交集（`viewer=99` → 空） |
| T-52-09/cli-adapter | CLI 适配 | `--lang 0.4 --viewer` 单给生效（table/query/prove/objects/save）；`CHALK_LANG=0.4` 等价；缺 viewer `E_ARG_MISSING`；非 0.4 仅 `--viewer` 仍 `E_ARG_TYPE`；与 `--visibility` 叠加；`--help` 含 `--lang <0.1|0.2|0.3|0.4>` |
| T-52-10/mcp-adapter | MCP 适配 | `CHALK_LANG=0.4` + `CHALK_VIEWER` 固定 actor；9 工具 schema 无 `viewer`（传 `viewer` → `-32602`）；无 `CHALK_VIEWER` 读出口 `E_ARG_MISSING` 且不泄露；与 `CHALK_VISIBILITY` 叠加；非 0.4 仅 `CHALK_VIEWER` 启动失败 |
| T-52-11/workbench-adapter | Workbench 适配 | `createWorkbenchServer({ lang:'0.4', viewer })` 单设 actor；`/api/invoke` 读出口过滤；逐请求 viewer 覆盖被拒；与 `visibility` 叠加；非 0.4 仍须成对；未知 lang 拒绝；CLI `--lang`/`--help` 文案与退出 2 |
| T-52-12/invariants-docs-evidence | 不变量与文档证据 | 21 方法 / 13 字段信封 / 104 错误码；只读不改 revision；`CHALK-SPEC-v0.4.md`（含卷 B 逐字内嵌 v0.3：`BEGIN`/`END` 各恰 1 处、块与 `CHALK-SPEC-v0.3.md` 全文逐字相等、无重复前置块）、17 号、ADR-0028、HOST-API §3.6、MCP/Workbench、ROADMAP、DEC-24、README/VERSIONING/RELEASE-NOTES、`rm55-summary.json`（12/12）与 `rm55-suite.txt` 在位 |

## 8. 风险、残余与后续

- **残余**：H2 为**读路径过滤**而非密码学隔离；同一 Host 进程内多视角并发仍应由部署方固定单一视角；`save.migrate` 未纳入视角门槛（与 R5-1 相同）；`VISIBLE WHEN` 不支持子查询/随机/表限定列/模板内使用（最小自洽边界）；`VISIBLE WHEN` 仅按行谓词，不支持跨表引用。
- **0.4 版本状态**：0.4 edition 已实现并规范内部收口（[CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) + [RELEASE-NOTES-v0.4.md](../RELEASE-NOTES-v0.4.md)），**未对外发布**；产品版本后记为 **0.4（内部发布）**（内部版本，不是 1.0 / 不是正式发布；仍非对外发布）；默认语言版本仍 0.1。
- **后续**：RM-52（J3 版本迁移工具）、RM-53（双版本并存，仅当 11 选 J2）、RM-54（批量写/聚合复核）按 10 §7 排期；0.4 发布包 / 示例迁移 / Rider 插件 0.4 语法支持均已由 R6（RM-62…65）与 R6 后续 0.4 发布包补齐（0.4 内部发布）。
- 证据：[`docs/0.2/data/r5/rm55-summary.json`](data/r5/rm55-summary.json)（机器可读）、`rm55-suite.txt`（套件全量输出）、[`data/r5/README.md`](data/r5/README.md)。
