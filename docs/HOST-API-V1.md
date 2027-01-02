# CHALK Host API v1 冻结契约

- 状态：**冻结**（R3-6，2026-12-27；R4 按 ADR-0017 只追加 6 方法，§3.4）；实现：[src/host/api.js](../src/host/api.js)；决策：[ADR-0016](adr/0016-R3-host-api-v1-freeze.md)、[ADR-0017](adr/0017-R4-host-api-additive.md)
- 契约测试：tests/conformance/host-v1.js（原链接 `../tests/conformance/host-v1.js` 已归档）（逐方法断言信封、类型与语义）；既有 R1/R2 行为回归：tests/conformance/api.js（原链接 `../tests/conformance/api.js` 已归档）
- 上游依据：ADR-0014（D14 三端全部经唯一 Host API）、`docs/spec/CHALK-R3-SUBSET.md` §8

## 1. 调用形态与版本

- Host 是语义唯一入口：CLI、Workbench、MCP 只调用 Host，不直接导入 `interp/runtime/sema` 执行，不直接读写 `.chalk`/`.chalkc`/存档。
- 进程内同步调用：

  ```js
  const { createHost, API_VERSION, METHODS } = require('./src/host/api.js');
  const host = createHost({ rootDir, allowWrite: true, maxLimit: 1000 });
  const env = host.invoke('query.run', { workspaceId, query: 'SELECT 1 AS one' });
  // 也可 host['query.run']({...})，与 invoke 等价
  ```

- `API_VERSION === '1.0'`；每个信封的 `apiVersion` 恒为 `'1.0'`。
- `model.languageVersion` 与存档里的 `languageVersion` 随所选 edition 取值：0.1 → `'0.9-r1'`（默认）、0.2 → `'0.2'`、0.3 → `'0.3'`、0.4 → `'0.4'`（`createHost({ lang })` 或环境 `CHALK_LANG`）；它与 `apiVersion`（恒为 `'1.0'`）相互独立，不随 API 版本变化；跨版本读旧档受 J1/J3 约束。
- 构造选项：`rootDir`（路径沙箱根，默认 `process.cwd()`）、`allowWrite`（默认 `true`；`false` 时写方法返回 `E_PERMISSION_DENIED`，只读方法不受影响）、`maxLimit`（分页上限，默认 `1000`）、`hostId`（默认随机 UUID，用于游标绑定）。R4 追加：`schemaVersion`（当前系统契约模式版本，默认 `1`）、`saveDir`（注册存档目录，默认 `saves`）、`migrationsPath`（迁移规格，默认 `migrations/chalk-migrations.json`）。R5 追加：`visibility`（可见性策略 `{ tables: { 表名: 归属列 } }`，缺省不启用）、`viewer`（宿主级固定视角；须与 `visibility` 同时给出）——详见 §3.5。

## 2. 信封（Envelope）

每个方法的返回值都是同构信封，字段集合冻结为 **13 个**（成功与失败都齐全，不增不删）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | `boolean` | 成功 `true`；失败或不可用 `false` |
| `kind` | `null \| 'error' \| 'unavailable'` | 成功为 `null`；业务不可用（如 `command.dryRun` 前置不满足）为 `'unavailable'` |
| `code` | `string \| null` | 成功为 `null`；失败为稳定错误码 |
| `message` | `string \| null` | 面向人的错误/不可用说明 |
| `data` | `object` | 成功数据；失败时为 `{}` 或诊断附带数据（如 `{ valid:false, diagnostics }`、`{ expectedRevision, currentRevision }`） |
| `revision` | `number` | 该工作区当前 revision；无工作区时为 `0` |
| `workspaceId` | `string \| null` | 关联工作区；无则 `null` |
| `phase` | `null \| 'load' \| 'query' \| 'command' \| 'save' \| 'host'` | 成功通常 `null`；失败为触发阶段 |
| `truncated` | `boolean` | 分页方法是否还有下一页；其余方法恒 `false` |
| `nextCursor` | `string \| null` | 下一页游标；无则 `null` |
| `citations` | `array` | 预留证据引用列表（v1 恒 `[]`） |
| `diagnostics` | `array` | 诊断条目列表；成功通常 `[]` |
| `apiVersion` | `string` | 恒 `'1.0'` |

诊断条目形状（`diagnostics[i]`）：

```json
{ "severity": "error", "code": "E_TYPE_UNKNOWN", "message": "…", "file": "main.chalk", "line": 3, "col": 5, "related": [], "phase": "load" }
```

- 语言层错误（`E_PARSE_*`/`E_LEX_*`/`E_SEM_*`/`E_TYPE_*`/`E_MODULE_*`/`E_TEMPLATE_*`/`E_CONTENT_*`/`E_EVAL_*` 等）由 `ChalkError` 透传：`ok:false`、`kind:'error'`、`phase` 取错误自身阶段；`diagnostics[0]` 保留 `file/line/col/related/phase`。R3 模板展开来源链即通过 `related` 透出（见 R3 规范 §6）。
- Host 层错误码（`phase:'host'` 或方法阶段）：

| 码 | 触发 |
|---|---|
| `E_ARG_MISSING` | 必填字段缺失（`workspaceId`、`systemPaths`、`query`、`name`、`target`、`requestId`、`expectedRevision`、`savePath`、文件不存在） |
| `E_ARG_TYPE` | 字段类型非法（含未知方法名、`limit` 非正整数、`seed` 非安全整数等） |
| `E_ARG_ARITY` | 数组长度非法（v1 仅支持单系统文件、单内容包） |
| `E_HOST_UNKNOWN_WORKSPACE` | `workspaceId` 未登记或已关闭 |
| `E_HOST_STALE_CURSOR` | 游标不可解析，或 host/workspace/instance/revision 与当前不一致 |
| `E_HOST_CONCURRENT_WRITE` | 同一工作区写操作重入 |
| `E_HOST_DUPLICATE_REQUEST` | 同一 `requestId` 复用但参数指纹不同 |
| `E_HOST_PATH_OUTSIDE_WORKSPACE` | 读/写路径（含 IMPORT 解析与可见性策略文件）越出 `rootDir` 沙箱 |
| `E_PERMISSION_DENIED` | 只读 Host（`allowWrite:false`）调用写方法 |
| `E_INTERNAL` | 未分类内部错误（不泄露堆栈） |

- 栈溢出（`RangeError: Maximum call stack size exceeded`）统一折叠为 `E_EVAL_LIMIT`，不落入 `E_INTERNAL`；此时 `data.reason = 'nesting-depth'`。
- 求值期错误（`E_EVAL_*`、`E_TYPE_MISMATCH`、`E_RANDOM_POSITION` 等，含查询 `WHERE`/投影与命令 `WHERE`/`EFFECTS`/规则/视图求值）经 Host 返回时，`diagnostics[0]` 保留触发点的 `file/line/col/related/phase`（查询表达式为 `<query>`，命令/规则为源文件与真实行列；勘误 E-12）。
- `E_EVAL_LIMIT` 的 `data` 附归因字段：`reason` ∈ `eval-steps` / `rule-fixpoint-iterations` / `view-recursion-iterations` / `query-rows` / `nesting-depth`，并附 `steps`/`limit`（或 `rules`/`rule`/`iteration`、`views`/`view`、`rows`）；步数超限的 `message` 附当前规则/视图名与迭代轮次（勘误 E-12）。
- 未知方法：`ok:false, code:'E_ARG_TYPE', phase:'host'`。

## 3. 方法表（15 个，冻结）

读写列：只读 = 不改状态；会话 = 仅登记/移除内存工作区；写 = 改变运行时或落盘。

| # | 方法 | 读写 | 输入要点 | 成功 `data` 要点 |
|---|---|---|---|---|
| 1 | `workspace.validate` | 只读 | `systemPaths`（+`contentPaths`、`evalLimit`、`systemVersion`）；或 `workspaceId`（对已开工作区重校验） | `{ valid:true, diagnostics:[], summary }`；失败时 `data:{ valid:false, diagnostics, summary:null }` |
| 2 | `workspace.open` | 会话 | `systemPaths`（+`contentPaths`、`seed?`、`savePath?`、`newInstance?`、`evalLimit?`、`systemVersion?`） | `{ workspaceId, instanceId, revision, system:{systemVersion,languageVersion}, contentPack, saveSummary }` |
| 3 | `workspace.close` | 会话 | `workspaceId` | `{}`；信封 `revision/workspaceId` 保留关闭前值 |
| 4 | `workspace.list` **新增** | 只读 | 无 | `{ workspaces: [{ workspaceId, revision, systemFile, contentFile, modules:[{name,file,entry}], summary }] }` |
| 5 | `objects.list` | 只读 | `workspaceId`；可选 `kinds?: string[]`、`filter?: string`、`limit?`、`cursor?` | `{ items:[{kind,name,module,file,line,col,summary}], total }` + 分页信封字段 |
| 6 | `objects.describe` | 只读 | `workspaceId`, `kind`, `name` | 对象详情（见 §4） |
| 7 | `table.read` | 只读 | `workspaceId`, `name`；可选 `filter?`、`orderBy?`、`columns?`、`limit?`、`cursor?` | `{ name, kind, columns, rows, rowCount, total, revision }` + 分页信封字段 |
| 8 | `query.run` | 只读 | `workspaceId`, `query`；可选 `limit?`、`cursor?` | `{ columns, rows, rowCount, total, truncated, nextCursor, revision, elapsedMs }` |
| 9 | `command.dryRun` | 只读 | `workspaceId`, `command`, `args?` | `{ available:true, status:'available', command, operation, bindings, wouldDrawRng }`；不可用 → `kind:'unavailable', code:'UNAVAILABLE', data:{ available:false, … }` |
| 10 | `command.execute` | 写 | `workspaceId`, `command`, `args?`, `expectedRevision`, `requestId` | `{ result }`（信封 `revision` 为执行后 revision） |
| 11 | `analyze.explainUnavailable` | 只读 | `workspaceId`, `command`, `args?` | 解释不可用原因的既有结构；**永不作为成功证明** |
| 12 | `analyze.impact` **新增** | 只读 | `workspaceId`, `target`（裸名或 `kind:name`） | `{ target, directlyAffected, transitivelyAffected, affectedRules, affectedViews, affectedOperations, affectedCommands }` |
| 13 | `save.save` | 写 | `workspaceId`, `expectedRevision`, `requestId`；`savePath`/`file`/`name` 三选一 | `{ saveId, savePath, checksum, revision, formatVersion }`（`formatVersion` 为整数，当前 `1`） |
| 14 | `save.load` | 写 | `workspaceId`, `expectedRevision`, `requestId`, `savePath`（或 `saveId`/`file`） | `{ instanceId, revision, saveId, summary:{ tables:{表名:行数}, actionLogCount, contentPack, systemVersion } }` |
| 15 | `save.replay` | 只读 | `workspaceId`, `savePath`（或 `saveId`/`file`） | `{ steps, revision, rng:{ seed, state }, tables }` |

- `workspace.validate` 与 `workspace.open` 同口径透传 `evalLimit`（发散递归视图在 validate 阶段同样报 `E_EVAL_LIMIT`）。`evalLimit` 可选：缺省/`null` 为 200000；显式给出须为正安全整数（`Number.isSafeInteger(v) && v >= 1`），否则两者均报 `E_ARG_TYPE`（`phase:'load'`、`data.parameter:'evalLimit'`）；`workspace.open` 成功时在 `data.evalLimit` 回显实际生效值（勘误 E-12）。
- `workspace.open` 允许 `savePath` 从存档恢复；`savePath` 与 `newInstance:true` 互斥（`E_ARG_TYPE`）。
- `command.execute`/`save.save`/`save.load` 写路径：`expectedRevision !== revision` → `E_STALE_REVISION`（`data:{ expectedRevision, currentRevision }`）；`requestId` 幂等（同指纹重放返回缓存信封，不同指纹 → `E_HOST_DUPLICATE_REQUEST`）；`save.save` 落盘采用临时文件 + `rename` 原子替换。

### 3.1 `summary` 结构（`modelSummary`）

```json
{
  "systemVersion": "1.0", "languageVersion": "0.9-r1",
  "types": 2, "enums": 1,
  "tables": { "static": 3, "save": 2 },
  "rules": 4, "ruleRelations": 2, "views": 1, "constraints": 1,
  "operations": 1, "commands": 1, "strata": 3,
  "contentPack": { "name": "shop", "version": "1" }
}
```

### 3.2 `workspace.list` 语义（R3 新增）

- 返回当前 Host 进程内所有已登记工作区（`workspace.open` 后出现，`workspace.close` 后消失），按登记顺序；信封 `revision: 0`、`workspaceId: null`。
- 每项：
  - `workspaceId`, `revision`：当前运行时 revision；
  - `systemFile` / `contentFile`：入口系统文件与内容包相对 `rootDir` 的 POSIX 路径（未提供内容包则 `contentFile: null`）；
  - `modules`：模块装载后序清单 `{ name, file, entry }`，`file` 为相对 `rootDir` 的路径，入口模块 `entry:true` 且排在最后；无 `MODULE`/`IMPORT` 的单文件模型为 `[{ name:'main', file:<入口>, entry:true }]`；
  - `summary`：同 §3.1。
- 只读：不改变任何工作区状态。

### 3.3 `analyze.impact` 语义（R3 新增）

- `target`：对象裸名，或 `kind:name`（`kind` ∈ `type|enum|table|save-table|rule|view|constraint|operation|command`；kind 仅作书写提示，存在性按名字在模型全局命名空间判定）。找不到 → `E_SEM_UNDEFINED`；空/缺失 → `E_ARG_MISSING`。
- 依赖方向：按 `model.depGraph`（规则依赖、视图依赖，含模板展开生成物）建立“被依赖 → 依赖者”反向边，从 `target` 做 BFS：
  - `directlyAffected`：直接依赖 `target` 的规则/视图，记为 `{ kind:'rule'|'view', name }`，按名字排序；
  - `transitivelyAffected`：全部传递下游（不含 `target` 自身），同形状排序；
  - `affectedRules` / `affectedViews`：从 `transitivelyAffected` 中拆出的规则名/视图名（排序）；
  - `affectedOperations`：操作名排序，命中条件为：操作名等于 `target`，或操作 `REQUIRES`/`WHERE`/`EFFECTS` 引用了 `target` 或任一传递下游对象；
  - `affectedCommands`：命令名排序，命中条件为：命令名等于 `target`，或命令映射的操作在 `affectedOperations` 中。
- v1 为**静态闭包**（不做类型级/列级精度分析；`analyze.prove` 不在 v1；R4 起 `analyze.prove` 作为追加方法提供，见 §3.4）。
- R4 追加（只追加，ADR-0017）：输出追加 `upstream`、`affectedConstraints`、`queries`；输入可选 `queries?: string[]`（≤20）。详见 `docs/spec/CHALK-R4-SUBSET.md` §6.2。

### 3.4 R4 追加方法（只追加，ADR-0017）

> 以下 6 个方法为 R4 追加，`API_VERSION` 仍为 `'1.0'`；§3 的 15 个方法与信封 13 字段不变。完整口径见 `docs/spec/CHALK-R4-SUBSET.md` §3/§6。

| # | 方法 | 读写 | 输入要点 | 成功 `data` 要点 |
|---|---|---|---|---|
| 16 | `workspace.source` | 只读 | `workspaceId`；可选 `module?`（缺省入口模块） | `{ module, file, entry, source }` |
| 17 | `save.list` | 只读 | `workspaceId`；可选 `cursor?`、`limit?` | `{ saves:[{saveId,name,formatVersion,schemaVersion,systemVersion,contentPack,revision,checksum,actionLogCount,sizeBytes,valid,error?}], total }` + 分页信封字段；仅列注册 `saveDir`（默认 `saves/`，沙箱内） |
| 18 | `save.inspect` | 只读 | `workspaceId`, `saveId`（或 `savePath`/`file`） | `{ saveId, format, formatVersion, schemaVersion, languageVersion, systemVersion, contentPack, revision, checksum, rng:{seed,state}, tables:{表名:行数}, actionLogCount }` |
| 19 | `save.verify` | 只读 | `workspaceId`, `saveId`（或 `savePath`/`file`） | `{ saveId, valid, checksumOk, contractOk, invariantsOk, diagnostics }`（存档不合法仍 `ok:true`+`valid:false`；路径/缺失为错误信封） |
| 20 | `save.migrate` | 写 | `workspaceId`, `saveId`（或 `savePath`/`file`）, `toVersion`, `expectedRevision`, `requestId`；可选 `dryRun?`、`approvalId?` | `{ saveId, fromVersion, toVersion, steps:[{from,to,description,ops,checksum}], checksum, result:'dry-run'|'migrated', formatVersion, approvalId? }`；无可达路径 `E_MIGRATION_NO_PATH`；失败不改原档 |
| 21 | `analyze.prove` | 只读 | `workspaceId`, `relation`, `tuple`；可选 `cursor?`、`limit?`（默认 200，最大 2000） | `{ proven, relation, tuple, proof, nodes, truncated, nextCursor }`；未定义关系 `E_SEM_UNDEFINED` |

- 写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`）均可选 `approvalId`（字符串 ≤128，成功时在 `data.approvalId` 回显）。
- 存档追加可选顶层 `schemaVersion`（整数 ≥1，缺省视为 1）；`formatVersion` 仍恒为 `1`。加载/打开/重放时 `schemaVersion` 与 Host `schemaVersion` 不符 → `E_MIGRATION_REQUIRED`。
- `save.migrate` 在 `dryRun:true` 时不写盘、无副作用，但仍校验 `expectedRevision`/`requestId`。
- R4 新增错误码：`E_MIGRATION_NO_PATH`、`E_MIGRATION_REQUIRED`、`E_MIGRATION_FORMAT`、`E_MIGRATION_OP`、`E_MIGRATION_VERSION`（均由 Host 信封透出）。

### 3.5 R5 可见性（H1 宿主读时过滤，RM-51）

> 宿主层能力（非核心语言），对应 16 号设计书（原链接 `0.2/16-R5-VISIBILITY-HOST.md` 已归档）、[ADR-0027](adr/0027-r5-visibility-host-read-filter.md)。**0 新方法、0 新错误码、0 新信封字段**；`API_VERSION` 仍为 `'1.0'`，21 个方法与信封 13 字段不变；语言层（parser/analyzer/eval/runtime/prove/canonical/save）零改动。

**策略与视角**

- `visibility`：`{ tables: { <表名>: '<归属列名>' } }`（静态表与存档表均可受控；不得指向视图/规则 → `E_ARG_TYPE`；**未知表名 → `E_ARG_TYPE`（`可见性策略表不存在: <表名>`，fail-closed，2027-01-01 P0-2 修订，取代旧「不存在的表忽略」口径）**；列名不存在 → `E_ARG_TYPE`，fail-closed，成员与裁判视角均报，受约束读出口与 `objects.describe` 同样校验；形状非法/空 `tables`/未知字段 → `E_ARG_TYPE`）。
- 行可见规则：`row[归属列] === viewer`（严格值相等，`valuesEqual` 语义）。
- `viewer`：`string`（非空）| 有限 `number` | `boolean`；`'*'` 为**裁判视角**（全见，零拷贝直用真实 runtime）。非法标量 → `E_ARG_TYPE`；未配置 `visibility` 时传 `viewer`（构造选项或逐调用）→ `E_ARG_TYPE`（不静默忽略）。
- **配置策略后，受约束读出口缺视角 → `E_ARG_MISSING`（`phase:'host'`）**。
- **宿主固定视角**：构造 `createHost({ visibility, viewer })` 后所有受约束读出口自动使用该视角；逐调用传不同 `viewer` → `E_ARG_TYPE`（“宿主已固定视角（viewer），逐调用不可覆盖”），同值允许。未固定时逐调用 `input.viewer` 选择视角（`'*'` 为裁判）。
- 实现为派生只读 `Runtime` 快照（仅替换 `staticTables` / `saveTables` 的可见行副本），视图/规则/JOIN/聚合/`COUNT(*)`/过滤/排序/投影/分页全部在快照上求值；不写状态、不推进 `revision`；游标绑定与过期语义不变。

**出口矩阵（配置策略后）**

| 出口 | 要求视角 | 行为 |
|---|---|---|
| `table.read` | **是** | 受控表按归属列过滤（静态表 + 存档表）；`rows/rowCount/total` 按视角；分页/`filter`/`orderBy`/`columns` 语义不变 |
| `query.run` | **是** | 在视角快照上求值（行/聚合/连接/视图/规则/静态表均只基于可见行） |
| `analyze.prove` | **是** | 在视角快照上证明：隐藏元组 `proven:false`、`proof:null`、`nodes:0`；回显的 `tuple` 为调用方输入；证明载荷不含他人行值 |
| `objects.describe` | **是** | 元数据不因视角改写（无行数据可裁剪）；`objects.list` 不要求视角 |
| `save.inspect` | **是** | `tables` 计数按视角过滤；`format/formatVersion/schemaVersion/languageVersion/systemVersion/contentPack/revision/checksum/rng/actionLogCount` 不变 |
| `save.verify` | **是** | 完整性在**完整存档**上判定（`valid/checksumOk/contractOk/invariantsOk` 与裁判视角一致）；非裁判视角 `diagnostics[].message` 统一替换为“存档校验未通过（细节仅裁判视角可见）”（保留 `code`）；裁判视角 `'*'` 返回原文 |
| `save.load` | **是** | 运行时全量加载（写语义完整）；`summary.tables` 计数按视角；**幂等指纹含 `viewer`**——同 `requestId` 换视角 → `E_HOST_DUPLICATE_REQUEST`，同视角同指纹幂等返回缓存信封 |
| `save.save` | 否（可选 `viewer` 仍校验） | **写出口永不裁剪**：存档始终含全量运行时（带 `viewer` 保存也写全量）；存档不记录策略/视角 |
| `save.replay` | 否 | 全量重放，输出无行数据（`steps/revision/rng/tables` 结构摘要），各视角一致 |
| 其余方法 | 否 | `workspace.*`、`objects.list`、`command.*`、`analyze.explainUnavailable/impact`、`workspace.source`、`save.list`、`save.save`、`save.replay`、`save.migrate` 不要求视角；未配置策略时全部保持 R4 行为 |

**三端适配（固定视角）**

- CLI：`--visibility <file>`（JSON 策略，按 `--root` 解析并做与模型路径同一 `isInside` 词法 + realpath 校验，越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显文件内容）+ `--viewer <v>`（`--visibility` 缺 `--viewer` → `E_ARG_MISSING`，消息含 `--viewer`；取值旗标缺值 → `E_ARG_MISSING`）；viewer 解析规则（与规范 S-09-05 第 4 条一致）：`'*'` 为裁判；可 JSON 解析为 number/boolean/非空 string 者取解析值（`1` → 数字 `1`、`true` → 布尔 `true`、`'"1"'` → 字符串 `"1"`），否则按原文字符串（`alice` / `NaN`）；非有限数字（`1e999`）→ `E_ARG_TYPE`。预检顺序：未知旗标 → 重复取值旗标（`重复旗标: --viewer`，布尔开关幂等）→ 必填缺失（`E_ARG_MISSING`）→ 值类型（`E_ARG_TYPE`）。
- MCP：环境变量 `CHALK_VISIBILITY`（相对 `CHALK_ROOT` 的 JSON 路径）+ `CHALK_VIEWER`（必须同时设置，缺一启动失败退出非 0）；进程级固定视角，工具 schema 不暴露 `viewer`（调用方传 `viewer` 字段被 `additionalProperties:false` 拒为 `-32602`）。
- Workbench：`createWorkbenchServer({ visibility, viewer })`（`visibility` 可为策略对象或相对 `root` 的路径）或 CLI `--visibility` / `--viewer`（必须同时给出，否则退出 2）；`/api/invoke` 透传 Host，逐请求带 `viewer` 覆盖被 Host 拒（`E_ARG_TYPE`）。

**错误口径**：全部复用既有错误码——`E_ARG_MISSING`（缺视角）、`E_ARG_TYPE`（非法策略/非法视角/未配策略传视角/固定视角被覆盖/策略表不存在/策略列不存在/策略指向非表对象）、`E_HOST_PATH_OUTSIDE_WORKSPACE`（策略文件越出 `rootDir`）、`E_HOST_DUPLICATE_REQUEST`（`save.load` 跨视角复用 `requestId`）、`E_HOST_STALE_CURSOR`（游标不变）。错误码表仍 104 行。

### 3.6 R5-2 语言可见性谓词（H2，0.4 edition，RM-55）

> 语言版本 0.4 edition 增量（非新 Host 方法），对应 17 号设计书（原链接 `0.2/17-R5-VISIBILITY-LANG.md` 已归档）、[ADR-0028](adr/0028-r5-visibility-lang-predicate.md)、规范 [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 卷 A S-09。**0 新方法、0 新错误码、0 新信封字段**；`API_VERSION` 仍为 `'1.0'`，21 个方法与信封 13 字段不变。

**语言表面（0.4）**

- 表体（静态表 / 存档表）至多一处 `VISIBLE WHEN <Bool 谓词>`（0.1 / 0.2 / 0.3 仍 `E_PARSE_EXPECTED`；`TEMPLATE` 体内 `E_PARSE_UNEXPECTED`；重复 `E_SEM_DUPLICATE`）；`VIEWER` 为 0.4 保留字（AST `Actor`，谓词内的请求者标量），谓词外使用 `E_SEM_UNDEFINED`。
- 谓词为行级 Bool 表达式，裸列名绑定本表列；`Actor` 与任意标量可比较（运行时严格相等，不同型即不等）；表限定列/未知列/模板参数 → `E_SEM_UNDEFINED`；子查询 → `E_SEM_SUBQUERY`；非 Bool → `E_TYPE_MISMATCH`；`RANDOM` → `E_RANDOM_POSITION`。
- `objects.describe` 对声明了谓词的 `table` / `save-table` 附加 `visibleWhen: <表达式文本>`（如 `"(owner = VIEWER)"`）；无谓词表不带该字段；元数据不含行数据、视角间一致。

**求值边界：actor 模式 vs 系统模式**

- **actor 模式（仅 `phase:'query'` 读路径）**：宿主把有效 `viewer` 作为 `actor` 透传给只读 `Runtime`（并在 `analyze.prove` 透传 `proveTuple`）；`table.read` / `query.run` / `analyze.prove` 及视图、规则、JOIN、聚合、`COUNT(*)` 均在谓词过滤后的可见行上求值；隐藏元组 `proven:false`、`proof:null`、`nodes:0`。
- **系统模式（全量，不裁剪）**：`command.dryRun` / `command.execute`（约束检查与写）、`save.save`（写全量存档，不记录策略/视角）、`save.load`（运行时全量载入，仅 `summary.tables` 计数按视角）、`save.replay`（全量重放，输出无行数据且各视角一致）、`save.verify`（完整性在完整存档上判定，非裁判视角脱敏 `diagnostics[].message`）。裁判视角 `'*'` 跳过谓词与策略（全见）。
- 与 H1 叠加：宿主 `visibility` 列过滤与语言谓词同时生效（AND）；`save.inspect` / `save.load` 的 `tables` 计数经 `filterVisibleRows` 叠加语言谓词。

**门槛与三端**

- 宿主配置 `visibility` **或** 模型任一表声明了 `visibleWhen`（`VISIBLE WHEN`）→ 7 个受约束读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）缺 `viewer` → `E_ARG_MISSING`（模型谓词时消息为「模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）」）；固定视角不可被逐调用覆盖（`E_ARG_TYPE`）。
- `viewer` 同时作为宿主视角与谓词 `VIEWER`；0.4 下无策略/无谓词时 `viewer` 可单独作 `actor`（可传可不传；`createHost({ lang: '0.4', viewer })` 亦允许）；`< 0.4` 无策略仍拒 `E_ARG_TYPE`。
- CLI：`--lang <0.1|0.2|0.3|0.4>`（或 `CHALK_LANG`）；0.4 下可仅 `--viewer <v>`（非 0.4 仅 `--viewer` 仍报 `E_ARG_TYPE`：`--viewer 需要同时提供 --visibility <策略文件>`）；`--visibility` 缺 `--viewer` → `E_ARG_MISSING`；`--viewer` 解析与 CLI 预检顺序见 §3.5 与规范 S-09-05 第 4 条。
- MCP：`CHALK_LANG=0.4` 且仅 `CHALK_VIEWER` 允许（固定 `actor`）；非 0.4 仍须 `CHALK_VISIBILITY` 与 `CHALK_VIEWER` 成对；工具 schema 不暴露 `viewer`（模型传 `viewer` 仍被 `-32602` 拒）。
- Workbench：`createWorkbenchServer({ lang: '0.4', viewer })` 或 CLI `--lang 0.4 --viewer <v>` 可只给 `viewer`；非 0.4 仍须 `visibility` 与 `viewer` 成对（CLI 退出 2）；未知 `lang` 拒绝。

**不变量**：21 方法口径不变；错误码表 104 行不变（全部复用）；读出口过滤不改 `revision`；存档始终全量；既有 0.1/0.2/0.3 行为不变。套件：`tests-r5/` T-52-01…12（与 T-51 合计 27/27）。

## 4. 对象与表数据形状

### 4.1 `objects.list` 条目

`{ kind, name, module, file, line, col, summary }`，`kind ∈ type|enum|table|save-table|rule|view|constraint|operation|command`；排序 `kind → module → name`。`module` 为声明所属模块名（模板生成物归属调用方模块，入口默认 `main`）。

### 4.2 `objects.describe` 返回

- `type`: `{ kind, name }`；`enum`: `{ kind, name, values }`
- `table`/`save-table`: `{ kind, name, module, storage, columns:[{name,type}], keys, span }`
- `rule`: `{ kind, name, module, columns, dependsOn, ruleCount, rules:[{id,stratum,head}], span }`
- `view`: `{ kind, name, module, columns, definition, dependsOn, recursive, span }`
- `constraint`: `{ kind, name, module, goalCount, span }`
- `operation`: `{ kind, name, module, params, requiresRefs, where, effects:[{op,table}], span }`
- `command`: `{ kind, name, module, params, operation, span }`
- kind 与对象存储不符或不存在 → `E_SEM_UNDEFINED`；kind/name 缺失 → `E_ARG_MISSING`。

### 4.3 `table.read` 输入细节

- `filter`：`{ column, op, value }` 叶子或 `{ and:[…] }` / `{ or:[…] }` 组合；`op ∈ = <> < <= > >= IN`；大小比较仅数值列；值类型须匹配列类型；非法列/运算符/类型 → `E_ARG_TYPE`（0 行也预检）。叶缺 `column` / `op` / `value` 任一字段 → `E_ARG_TYPE` 且消息点名字段（如 `filter 谓词缺字段: column`）；`and` / `or` 非数组同样 `E_ARG_TYPE`。
- `orderBy`: `[{ column, dir?: 'asc'|'desc' }]`，稳定排序。
- `columns`: 列名数组投影。
- `kind` 在 `data` 中为 `'table'` 或 `'save-table'`。

## 5. 分页与游标

- 分页方法：`objects.list`、`table.read`、`query.run`。`limit` 默认 `100`，上限 `maxLimit`（默认 `1000`，超出按上限截断）；非正整数 → `E_ARG_TYPE`。
- 游标为不透明 base64url 字符串，绑定 `hostId + workspaceId + instanceId + revision + offset`；任何一项不匹配（含执行写命令后 revision 前进、`save.load` 换实例）→ `E_HOST_STALE_CURSOR`。
- `truncated:true` 时 `nextCursor` 为下一页游标，且信封同名字段同步；最后一页 `truncated:false, nextCursor:null`。

## 6. 路径沙箱与安全

- 所有读写路径相对 `rootDir` 解析并做 `realpath` 校验；符号链接/`..` 越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE`；`IMPORT` 解析器与可见性策略文件（`--visibility` / `CHALK_VISIBILITY` / Workbench `--visibility`）复用同一 `resolveWorkspaceReadPath` 校验（越出装载根 → `E_HOST_PATH_OUTSIDE_WORKSPACE`，且不回显越界文件内容）。
- 写落盘（`save.save`）先写同目录临时文件再 `rename`，失败清理临时文件。
- 只读 Host（`allowWrite:false`）下写方法一律 `E_PERMISSION_DENIED`；MCP/Workbench 只读模式依赖此开关与各自白名单形成双保险。

## 7. 兼容性承诺（v1 内）

1. 15 个方法名、13 个信封字段名、Host 层错误码与 `apiVersion:'1.0'` 不删除、不复用、不改语义；
2. 只追加：新增能力只能新增方法（R4 已按 ADR-0017 追加 §3.4 的 6 个方法，总 21 个，原 15 个保持前缀顺序）或追加**可选**输入/输出字段，旧调用方不受影响；
3. 破坏性变更必须升 `API_VERSION` 主版本（`'2.0'`）并新增 ADR；
4. 语言语义版本（`languageVersion`）与 API 版本解耦，单独演进。

## 8. 契约测试清单（`tests/conformance/host-v1.js`）

- `API_VERSION === '1.0'`；`METHODS` 前 15 项与 §3 冻结方法名/顺序一致（R4 起总长 21：追加 §3.4 的 6 个方法）；
- 每个方法（成功路径）信封恰有 13 个键且 `apiVersion === '1.0'`，类型正确；
- 未知方法 → `E_ARG_TYPE`（`phase:'host'`）；未知/已关闭工作区 → `E_HOST_UNKNOWN_WORKSPACE`；
- `workspace.list`：空 → 打开（含 `IMPORT` 模块）→ 列出模块与 summary → 关闭后消失；
- `analyze.impact`：table/rule/view 入口的直接/传递闭包、操作/命令命中、裸名与 `kind:name` 一致、未知对象 `E_SEM_UNDEFINED`、缺 `target` `E_ARG_MISSING`；
- 只读模式 `allowWrite:false`：`command.execute`/`save.save`/`save.load` → `E_PERMISSION_DENIED`；只读方法仍可用；
- 分页游标在 revision 前进后失效 → `E_HOST_STALE_CURSOR`；
- 模板展开生成物（R3）出现在 `objects.list` 且可 `query.run` / `analyze.impact`。
- R5 可见性（§3.5）由独立套件 `tests-r5/`（T-51-01…15）校验：策略/视角校验、7 受约束读出口缺视角 `E_ARG_MISSING`、固定视角不可覆盖、存档/重放全量、`save.load` 幂等指纹含 `viewer`、三端适配与不变量（21 方法 / 13 字段 / 104 错误码）。
