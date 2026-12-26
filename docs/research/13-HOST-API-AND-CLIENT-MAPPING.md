# R0 文档 13：Host API 与三端映射草案

> 状态：R0 工作稿 v0.2（2026-12-27 整改：补写方法 `expectedRevision/requestId`、分页字段、`phase` 与 `E_HOST_*` 错误映射、三端/工具名对齐）
> 对应计划：R0-13、企划书 §4.1、§4.14、§4.15
> 说明：本草案用于 R0 评审与 R1 最小实现冻结；方法名/字段是建议，最终以规范/Host API 契约为准。

---

## 1. 目标与原则

【建议】Host API 是**唯一语义入口**（D14=A）：

- CLI、Workbench、MCP 只做参数适配/展示/协议，不解析 CHALK、不执行规则、不读写 `.chalk`/`.chalkc`/存档；
- 所有响应可稳定序列化为 JSON，便于测试与三端一致性比对；
- 写操作显式带 `expectedRevision` 与 `requestId`；
- 只读操作不改变状态（含 RNG、日志、缓存可见性）；
- 失败返回结构化错误，不抛出未捕获异常；
- API 版本化（`apiVersion`），变更遵循弃用策略。

【事实】企划书 §3.4 E/F、§2.6 要求三端一致性、Workbench 不绕过 COMMAND、MCP 默认只读且写需逐次确认。

---

## 2. 通用响应包络

【建议】所有方法统一返回：

```json
{
  "ok": true,
  "kind": null,
  "code": null,
  "message": null,
  "data": {},
  "revision": 12,
  "workspaceId": "ws_...",
  "phase": null,
  "truncated": false,
  "nextCursor": null,
  "citations": [
    { "file": "examples/buy-item/system.chalk", "line": 12, "col": 3, "object": "OPERATION BuyItem" }
  ],
  "diagnostics": [],
  "apiVersion": "0.9-draft"
}
```

失败：

```json
{
  "ok": false,
  "kind": "error",
  "code": "E_INVARIANT",
  "message": "constraint NonNegativeGold violated",
  "data": { "constraint": "NonNegativeGold", "bindings": {} },
  "revision": 12,
  "workspaceId": "ws_...",
  "phase": "command",
  "diagnostics": [
    { "severity": "error", "code": "E_INVARIANT", "message": "...", "file": "...", "line": 20, "col": 5, "related": [], "phase": "command" }
  ],
  "apiVersion": "0.9-draft"
}
```

`kind` 取值：`error` | `unavailable`（业务不可用，非系统错误）；成功时为 `null`。`phase` 标明失败阶段：`load` | `query` | `command` | `save` | `host`（诊断项也可带 `phase`）。

【建议】约束：

- `revision`：只读查询/命令结果都带当前 revision；写成功返回新 revision；失败返回原 revision；
- `truncated/nextCursor`：任何可能结果集都要么完整，要么明确截断并提供不透明游标；
- `citations`：涉及规则/对象/定义位置的输出带稳定标识（模块+名称+文件+行列）；
- 错误消息面向用户可读；机器判断用 `code`；不包含堆栈。

---

## 3. 方法草案（最小集合）

### 3.1 工作区与装载

| 方法 | 读/写 | 输入 | 输出（data） | 说明 |
|---|---|---|---|---|
| `workspace.open` | 管理 | `{systemPaths, contentPaths, savePath?, newInstance?, seed?}` | `{workspaceId, instanceId, revision, system, contentPack, saveSummary?}` | 装载系统+内容包；新建实例或加载存档；失败返回诊断且不创建实例 |
| `workspace.validate` | 只读 | `{workspaceId}`（已打开工作区的固定路径）或 `{systemPaths, contentPaths}`（仅校验不创建） | `{valid, diagnostics, summary:{tables,rules,operations,commands,...}}` | 不创建/修改实例；模板展开/静态检查并在装载时核对内容包 |
| `workspace.close` | 管理 | `{workspaceId}` | `{}` | 释放会话；不落盘（除非显式 save） |

### 3.2 对象发现

| 方法 | 读/写 | 输入 | 输出 | 说明 |
|---|---|---|---|---|
| `objects.list` | 只读 | `{workspaceId, kinds?, filter?, cursor?, limit?}` | `{items:[{kind,name,module,file,line,col,summary}], truncated, nextCursor}` | 稳定排序：kind→module→name |
| `objects.describe` | 只读 | `{workspaceId, kind, name}` | `{kind,name,module,columns?,keys?,definition?,dependsOn?}` | 定义与依赖摘要；不返回未请求的整表数据 |
| `table.read` | 只读 | `{workspaceId, name, columns?, filter?, orderBy?, limit?, cursor?}` | `{columns:[{name,type}], rows, rowCount, truncated, nextCursor}` | 结构化只读分页浏览表/视图。`filter` 为白名单结构化谓词（如 `{column, op, value}` / `{and:[...]}`，op 限 `=` `<>` `<` `<=` `>` `>=` `IN`），`orderBy` 为 `{column, dir}` 列表；服务端校验列存在与类型，禁止客户端拼接查询文本。稳定排序以主键/完整行为准；大表必须分页 |

### 3.3 查询

| 方法 | 读/写 | 输入 | 输出 | 说明 |
|---|---|---|---|---|
| `query.run` | 只读 | `{workspaceId, query, params?, limit?, cursor?}` | `{columns:[{name,type}], rows, rowCount, truncated, nextCursor, elapsedMs?}` | 仅查询子集；不修改；稳定排序；`limit` 上限由服务端配置 |
| `query.explain`（可选/后置） | 只读 | `{workspaceId, query, params?, rowIndex?}` | 结果来源/缺席原因（受限） | R4 视余量；先不做 |

【建议】`params` 只接受按位置/名称绑定的字面量；不允许把用户字符串拼进查询文本（Workbench/MCP 用结构化查询或参数）。如果界面允许用户手写查询，直接把查询文本交给 `query.run`，由 Host API 解析/检查；客户端不预解析。

【建议】Workbench 的对象“数据页”默认调用 `table.read`，而不是由客户端拼 `SELECT * FROM ...`；只有用户在查询编辑器手写查询时才走 `query.run`。这样分页、排序、筛选与稳定顺序全部由 Host 统一实现，避免客户端拼字符串造成注入或语义漂移。

### 3.4 命令

| 方法 | 读/写 | 输入 | 输出 | 说明 |
|---|---|---|---|---|
| `command.dryRun` | 只读 | `{workspaceId, command, args, expectedRevision?}` | `{available, failedGoal?, failedStage?, bindings?, wouldDrawRng?:false}` | 不执行 WHERE 随机、不改状态、不写日志 |
| `command.execute` | 写 | `{workspaceId, command, args, expectedRevision, requestId}` | `{revision, result:{status:"committed"}, diff, rngDraws, logEntryId?, diagnostics?}` | 成功：diff/新 revision；UNAVAILABLE：`ok:false kind:"unavailable"`；错误：回滚并返回 code |

【建议】

- `requestId` 幂等：同一工作区同一 requestId 重复提交返回首次结果（或 `E_HOST_DUPLICATE_REQUEST` 返回原结果引用），防止网络/重试造成双执行；
- `expectedRevision` 必填；不匹配 `E_STALE_REVISION`；
- 写操作是否成功以 `ok` 与 `kind` 区分：`UNAVAILABLE` 不改变状态，`error` 也不改变状态；只有 `ok:true` 才产生新 revision；
- 不提供“直接改表”API（无 `table.update`/`table.insert`）；Workbench/MCP 均无此能力。

### 3.5 分析

| 方法 | 读/写 | 输入 | 输出 | 说明 |
|---|---|---|---|---|
| `analyze.prove` | 只读 | `{workspaceId, relation, tuple, cursor?, limit?}` | `{proven:bool, proof?:ProofNode, truncated, nextCursor?}` | 证明树/DAG；聚合/否定节点说明；可分页/截断 |
| `analyze.explainUnavailable` | 只读 | `{workspaceId, command, args}` | `{available:bool, failedGoal?, failedStage?, bindings?, citations}` | 与 dryRun 共享实现 |
| `analyze.impact` | 只读 | `{workspaceId, kind, name}` | `{upstream:[...], downstream:[...]}` | 只读依赖图；模板实例关系列为 Should |

### 3.6 存档与生命周期

| 方法 | 读/写 | 输入 | 输出 | 说明 |
|---|---|---|---|---|
| `save.list` | 只读 | `{workspaceId, cursor?, limit?}` | `{saves:[{id,name?,version,revision,createdAt?,summary,valid?}], truncated, nextCursor}` | 仅已打开工作区注册的存档目录；不使用不受限 `dir` 参数；不返回整份存档 |
| `save.inspect` | 只读 | `{workspaceId, saveId}` | `{formatVersion, systemVersion, contentPack, revision, checksum, actionLogSummary}` | 元数据摘要（ADR-0015 Accepted：无 phase） |
| `save.verify` | 只读 | `{workspaceId, saveId}` | `{valid, checksumOk, contractOk, invariantsOk, diagnostics}` | 不改变当前实例 |
| `save.save` | 写 | `{workspaceId, name?, expectedRevision, requestId}` | `{saveId, checksum, revision}` | 将当前实例持久化；失败保留原档；`expectedRevision` 必须匹配活动实例 |
| `save.load` | 写（实例状态） | `{workspaceId, saveId, expectedRevision, requestId}` | `{instanceId, revision, summary, diagnostics?}` | 替换当前实例；`expectedRevision` 必填（ADR-0015 Accepted）；`revision` 保留存档值；需确认（MCP 受控写） |
| `save.migrate` | 写（存档文件） | `{workspaceId, saveId, toVersion, dryRun?, expectedRevision, requestId}` | `{fromVersion, toVersion, steps:[...], checksum, result}` | 迁移链执行/预览；每跳校验；失败不改原档；`expectedRevision` 校验活动实例状态 |
| `save.replay` | 只读（可另存结果） | `{workspaceId, saveId \| log?, seed?, compare?, cursor?, limit?}` | `{ok, steps:[{index, requestId, result, match, diff?}], firstMismatch?, truncated, nextCursor?}` | 重放与逐步比对；不写回原存档；steps 必须分页/截断 |

### 3.7 会话与 revision

【建议】

- 一个 `workspaceId` 对应一个打开的系统+内容包+活动实例；`revision` 是该实例的状态版本，实例标识为 `instanceId`；
- 只读方法不推进 revision；`query.run` 在派生缓存失效后可重算，但 `revision` 不变；
- `command.execute` 成功推进 revision；失败不变；
- `save.load`（ADR-0015 Accepted）：调用前校验当前活动实例的 `expectedRevision`，失败报 `E_STALE_REVISION`；成功后替换活动实例、`instanceId` 更换，`revision` **等于存档值、不 +1**；加载本身不追加动作日志；后续命令从存档 revision 继续 +1；
- 游标/幂等键绑定 `(workspaceId, instanceId, revision)`；换实例后旧游标失效（`E_HOST_STALE_CURSOR`）；
- Host API 负责单实例串行化，拒绝并发写（`E_HOST_CONCURRENT_WRITE`）或排队（R1 先拒绝，简单一致）；
- 写方法（`command.execute`、`save.save/load/migrate`）全部必填 `expectedRevision` + `requestId`；同一 `(workspaceId, instanceId, requestId)` 重复提交幂等返回首次结果（或 `E_HOST_DUPLICATE_REQUEST` 附首次结果引用）。

---

## 4. 三端方法映射

| Host API 方法 | CLI（示例） | Workbench | MCP（R3 只读 / R4 写） |
|---|---|---|---|
| `workspace.open` | `chalk open ...` / `run` 隐式 | 打开工作区 | `open_workspace`（管理） |
| `workspace.validate` | `chalk validate --json` | 校验按钮/诊断面板 | `validate_workspace` |
| `objects.list` | `chalk inspect --json` | 对象树 | `list_objects` |
| `objects.describe` | `chalk inspect <kind> <name> --json` | 对象详情 | `describe_object` |
| `table.read` | `chalk table --json`（后置） | 表数据网格 | `read_table`（只读） |
| `query.run` | `chalk query --json` | 查询编辑器 | `query` |
| `query.explain` | `chalk explain-query`（后置） | 结果解释面板 | `explain_query`（后置） |
| `command.dryRun` | `chalk run --dry-run` | 命令表单“检查可用性” | `dry_run_command` |
| `command.execute` | `chalk run --execute` | 命令执行（确认） | `execute_command`（受控写） |
| `analyze.prove` | `chalk prove` | 证明视图 | `prove` |
| `analyze.explainUnavailable` | `chalk explain` | 不可用原因 | `explain_unavailable` |
| `analyze.impact` | `chalk impact` | 影响分析 | `impact` |
| `save.list` | `chalk save list` | 存档管理 | `list_saves` |
| `save.inspect` | `chalk save inspect` | 存档详情 | `inspect_save` |
| `save.verify` | `chalk save verify` | 存档校验 | `verify_save` |
| `save.save` | `chalk save save` | 存档保存（确认） | `save_snapshot`（受控写） |
| `save.load` | `chalk save load` | 存档加载（确认） | `load_save`（受控写） |
| `save.migrate` | `chalk save migrate` | 存档迁移（确认） | `migrate_save`（受控写） |
| `save.replay` | `chalk replay` | 重放视图 | `replay`（只读） |

【约束】Workbench 不直接调用 `runtime` 或 `interp`；CLI 不实现任何语义；MCP 工具描述不改变 Host API 语义。MCP 工具名以此表为准，文档 12 §4 与本文一一对应。

---

## 5. 错误、分页与权限

### 5.1 错误映射

【建议】Host API 统一错误结构（文档 4 §10）：

- `code`：稳定机器码；
- `kind`：`error` / `unavailable`；
- `phase`：`load` / `query` / `command` / `save` / `host`；
- `message`：可读消息；
- `diagnostics[]`：`{severity, code, message, file?, line?, col?, related?, phase?}`；
- `data`：结构化上下文（`failedGoal`、`constraint`、`bindings`）。

Host/MCP 层错误（不改变内核语义，与规范 `SPEC-DIAG-002` 的 `E_HOST_*`/`E_PERMISSION_*` 对齐）：

- `E_PERMISSION_DENIED`（写未授权）；
- `E_APPROVAL_REQUIRED`（需逐次确认）；
- `E_HOST_PATH_OUTSIDE_WORKSPACE`（路径越出已注册根/符号链接逃逸）；
- `E_STALE_REVISION`（`expectedRevision` 不匹配；内核/契约共用）；
- `E_HOST_STALE_CURSOR`（游标跨 revision/实例失效）；
- `E_HOST_CONCURRENT_WRITE`（单实例写并发被拒）；
- `E_HOST_DUPLICATE_REQUEST`（重复 `requestId`；可附首次结果引用）。

**方法—错误码映射（主要错误，非穷举）**：

| 方法 | 主要错误码 |
|---|---|
| `workspace.open` / `workspace.validate` | `E_LEX_*`、`E_PARSE_*`、`E_MOD_*`、`E_EXPAND_*`、`E_SEM_*`、`E_TYPE_*`、`E_CONTENT_*`、`E_SAVE_*`（open 带存档时）、`E_HOST_PATH_OUTSIDE_WORKSPACE`、`E_PERMISSION_DENIED`（未授权路径/管理能力） |
| `objects.list` / `objects.describe` / `table.read` | `E_SEM_*`、`E_TYPE_*`、`E_ARG_*`（非法列/谓词）、`E_HOST_STALE_CURSOR`、`E_PERMISSION_DENIED` |
| `query.run` | `E_SEM_*`、`E_TYPE_*`、`E_EVAL_*`（含 `E_EVAL_OVERFLOW`/`E_EVAL_DIV_ZERO`/`E_EVAL_LIMIT`）、`E_HOST_STALE_CURSOR`、`E_ARG_*` |
| `command.dryRun` | `E_COMMAND_*`、`E_ARG_*`、`E_EVAL_*`（dry-run 不写，不产生效果错误）；`UNAVAILABLE` 用 `kind:"unavailable"` |
| `command.execute` | `E_STALE_REVISION`、`E_HOST_CONCURRENT_WRITE`、`E_HOST_DUPLICATE_REQUEST`、`E_PERMISSION_DENIED`、`E_APPROVAL_REQUIRED`、`E_COMMAND_*`、`E_ARG_*`、`E_EVAL_*`、`E_EFFECT_*`、`E_INVARIANT`、`E_AMBIGUOUS_BINDING` |
| `analyze.prove` / `analyze.explainUnavailable` / `analyze.impact` | `E_SEM_*`、`E_TYPE_*`、`E_ARG_*`、`E_EVAL_*`、`E_HOST_STALE_CURSOR` |
| `save.list` / `save.inspect` / `save.verify` / `save.replay` | `E_SAVE_*`、`E_MIGRATION_*`、`E_HOST_STALE_CURSOR`、`E_HOST_PATH_OUTSIDE_WORKSPACE`、`E_PERMISSION_DENIED` |
| `save.save` / `save.load` / `save.migrate` | `E_STALE_REVISION`、`E_HOST_CONCURRENT_WRITE`、`E_HOST_DUPLICATE_REQUEST`、`E_PERMISSION_DENIED`、`E_APPROVAL_REQUIRED`、`E_SAVE_*`、`E_MIGRATION_*`、`E_HOST_PATH_OUTSIDE_WORKSPACE`、`E_INVARIANT`（load 后约束不成立时按存档错误/不变量错误处理，R1-M0 冻结具体码） |

### 5.2 分页

【建议】

- `limit` 默认 100，上限 1000（可配置）；
- `cursor` 不透明（建议 base64(JSON) 编码最后一行排序键 + `workspaceId` + `instanceId` + `revision`），跨 revision/实例使用返回 `E_HOST_STALE_CURSOR`；
- 任何截断都 `truncated:true` 且 `nextCursor` 非空；
- Workbench 大表只取页；MCP 摘要输出同样分页，不返回整份存档；`save.replay`/`analyze.prove` 的 steps/证明树同样分页或截断。

### 5.3 权限模型（供 Workbench/MCP 使用）

【建议】能力位：

- `read`：所有只读方法；
- `write.execute`：命令执行/保存/加载/迁移（默认关闭，显式开启）；
- `admin`：打开/关闭工作区、设置写权限（仅本地用户/宿主）。

【建议】写方法每次调用要求宿主层批准（MCP 由客户端/本地弹窗），Host API 记录 `approvalId` 以便审计；不在内核判断用户身份。

---

## 6. 版本化与冻结计划

【建议】

- 响应中带 `apiVersion`（如 `0.9-draft`）；
- R1 冻结最小方法集：`workspace.validate/open`、`objects.list/describe`、`query.run`、`command.dryRun/execute`、`analyze.explainUnavailable`、`save.save/load`、`save.replay`；
- R2 增加查询相关分析/分页细节；
- R3 冻结 v1 候选（加其余 `analyze.*`（prove/impact）、`save.inspect/verify/migrate`）；
- R4 定稿并用于 Workbench MVP/MCP 受控写；
- 新增字段向后兼容；破坏性变更按 CR/ADR 处理（§5.12）。

---

## 7. 待决问题

| 编号 | 问题 | 建议 | 去向 |
|---|---|---|---|
| H-1 | `save.load` 是否产生新 revision | 已决：不产生，保留存档 revision；校验当前 `expectedRevision`；更换 `instanceId` | 已关闭：ADR-0015（Accepted，2026-12-27） |
| H-2 | 写失败后 `revision` 返回原值还是 null | 原值 | 已定（契约；按原值） |
| H-3 | `requestId` 幂等保留范围（会话内/跨进程） | 会话内按 `(workspaceId, instanceId, requestId)` 幂等返回首次结果/`E_HOST_DUPLICATE_REQUEST`；动作日志记录 `requestId`；跨进程/重启的幂等恢复策略 R1-M0 冻结 | 文档 12、R1-M0 |
| H-4 | Workbench 与 Host API 的进程边界 | **已选 B（本地 Web，ADR-0011 Accepted，2026-12-27）**；Host API 作为本地进程/服务边界（具体 HTTP/JSON-RPC 绑定在 R2 前技术验证）；不再以“R0 原型评估”表述 | 文档 11、ADR-0011 |
| H-5 | MCP 写确认由客户端还是服务端弹窗 | 由 MCP 宿主确认（MRTR + elicitation/create），服务端校验完整性保护 `requestState`（D12，ADR-0012）；R4 原型验证 | 文档 12、ADR-0012 |

---

## 8. 结论

【建议】Host API 草案已能支撑三个客户端：对象发现、只读查询、dry-run/执行、证明/解释/影响、存档/迁移/重放。R1 先实现最小集并由 CLI 驱动；R3 冻结后 Workbench/MCP 直接按契约开发，避免语义漂移。
