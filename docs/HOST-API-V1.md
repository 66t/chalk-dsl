# CHALK Host API v1 冻结契约

- 状态：**冻结**（R3-6，2026-12-27；R4 按 ADR-0017 只追加 6 方法，§3.4）；实现：[src/host/api.js](../src/host/api.js)；决策：[ADR-0016](adr/0016-R3-host-api-v1-freeze.md)、[ADR-0017](adr/0017-R4-host-api-additive.md)
- 契约测试：[tests/conformance/host-v1.js](../tests/conformance/host-v1.js)（逐方法断言信封、类型与语义）；既有 R1/R2 行为回归：[tests/conformance/api.js](../tests/conformance/api.js)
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
- `model.languageVersion` 与存档里的 `languageVersion` **保持 `'0.9-r1'`**：语言语义版本不随 API 版本变化（R4 迁移链再议）。
- 构造选项：`rootDir`（路径沙箱根，默认 `process.cwd()`）、`allowWrite`（默认 `true`；`false` 时写方法返回 `E_PERMISSION_DENIED`，只读方法不受影响）、`maxLimit`（分页上限，默认 `1000`）、`hostId`（默认随机 UUID，用于游标绑定）。R4 追加：`schemaVersion`（当前系统契约模式版本，默认 `1`）、`saveDir`（注册存档目录，默认 `saves`）、`migrationsPath`（迁移规格，默认 `migrations/chalk-migrations.json`）。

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
| `E_HOST_PATH_OUTSIDE_WORKSPACE` | 读/写路径（含 IMPORT 解析）越出 `rootDir` 沙箱 |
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

- `filter`：`{ column, op, value }` 叶子或 `{ and:[…] }` / `{ or:[…] }` 组合；`op ∈ = <> < <= > >= IN`；大小比较仅数值列；值类型须匹配列类型；非法列/运算符/类型 → `E_ARG_TYPE`（0 行也预检）。
- `orderBy`: `[{ column, dir?: 'asc'|'desc' }]`，稳定排序。
- `columns`: 列名数组投影。
- `kind` 在 `data` 中为 `'table'` 或 `'save-table'`。

## 5. 分页与游标

- 分页方法：`objects.list`、`table.read`、`query.run`。`limit` 默认 `100`，上限 `maxLimit`（默认 `1000`，超出按上限截断）；非正整数 → `E_ARG_TYPE`。
- 游标为不透明 base64url 字符串，绑定 `hostId + workspaceId + instanceId + revision + offset`；任何一项不匹配（含执行写命令后 revision 前进、`save.load` 换实例）→ `E_HOST_STALE_CURSOR`。
- `truncated:true` 时 `nextCursor` 为下一页游标，且信封同名字段同步；最后一页 `truncated:false, nextCursor:null`。

## 6. 路径沙箱与安全

- 所有读写路径相对 `rootDir` 解析并做 `realpath` 校验；符号链接/`..` 越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE`；`IMPORT` 解析器复用同一校验（越出装载根 → `E_HOST_PATH_OUTSIDE_WORKSPACE`）。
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
