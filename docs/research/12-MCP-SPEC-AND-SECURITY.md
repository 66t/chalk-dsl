# R0 文档 12：CHALK MCP Server 规范与安全设计

> 状态：R0 工作稿 v0.3（2026-12-27 整改：与文档 13 对齐工具名/参数/错误/包络，补 `open_workspace`、`read_table`、`workspaceId`、写工具 `expectedRevision/requestId` 与 mock fixtures）
> 对应计划：R0-12、企划书 §4.15、§3.4 H、§6.7
> 约束：R0 不写 `src/mcp/` 生产代码；本文定义协议取向、工具/资源/提示词、安全与验收。

---

## 1. 定位

【事实】企划书 §2.6、§4.15：MCP 是「AI 调用」的接口，把同一套 Host API 能力封装为 Tools/Resources/Prompts；默认只读，写操作显式授权并逐次确认；不绕过 Host API、不直接读写文件、不暴露 shell/网络；不是游戏低代码入口。

【建议】目标闭环（一个 AI 代理只通过 MCP 完成）：

```
读 schema/对象 → 只读查询 → dry-run/可用性 → 解释原因 → （经用户确认）执行 COMMAND → 查看 diff/证明/新 revision
```

---

## 2. 协议与传输（D13）

【事实（2026-12-26 官方页面核实）】

- `https://modelcontextprotocol.io/specification/latest` 显示 **Version 2026-07-28 (latest)**；官方 `2026-07-28/changelog` 说明其相对 `2025-11-25` 的主要变更；官方 `2025-06-18`、`2025-11-25` 规范页/schema 仍存在。
- **2026-07-28 是无状态协议（modern）**：取消 `initialize`/`notifications/initialized` 握手；每个请求在 `_meta` 携带 `io.modelcontextprotocol/protocolVersion`、`clientCapabilities`（可选 `clientInfo`）；版本不匹配返回 `UnsupportedProtocolVersionError`；服务器**必须**实现 `server/discover`；结果必须带 `resultType`（`complete` / `input_required`）。
- **2025-11-25 及更早是 legacy**：以 `initialize` 握手建立会话；双年代（dual-era）服务可同时支持两套行为，官方 stdio 文档给出用 `server/discover` 探测的兼容流程。
- **传输**：2026-07-28 定义 stdio 与 Streamable HTTP。stdio 为客户端启动服务子进程，通过 stdin/stdout 传输**按行分隔的 JSON-RPC**（消息不得内含换行），日志写 stderr，服务器不得向 stdout 写非 MCP 消息；关闭 stdin 是主要优雅关闭信号。
- **工具**：工具定义使用 `inputSchema`（JSON Schema，默认 2020-12），可选 `outputSchema`；结果可返回 `structuredContent`（并可同时在 `content` 返回序列化 JSON 文本以兼容）；工具注解在客户端侧必须视为不可信，除非来自可信服务器；官方建议对工具调用保持 human-in-the-loop。
- **MRTR（2026-07-28 新增）**：服务器不再发起请求，而是在 `tools/call` 等请求中返回 `InputRequiredResult`（`resultType:"input_required"`），用 `inputRequests`（如 `elicitation/create`）请求用户输入；客户端重试时附带 `inputResponses` 与 `requestState`；`requestState` 被视为攻击者可控输入，涉授权/业务逻辑时必须做完整性保护（HMAC/AEAD）并校验主体、TTL、请求摘要与必要时一次性消费。

【已决（D13，ADR-0013 Accepted，2026-12-27）】

- 传输：**stdio 为 v0.1 Must**；Streamable HTTP 为 Should/可选（后置）；
- 协议：**锁定 2026-07-28 为基线**；legacy（2025-06-18/2025-11-25）兼容为 Should，仅在有真实宿主客户端需求时实现，且按官方 `server/discover` 探测流程；
- 实现取向：核心零第三方依赖（Node 内置 readline/手写 JSON-RPC 2.0 行帧）；不引入官方 SDK（需单独 ADR 评估）；
- 因 2026-07-28 无服务端会话，工作区状态用 **显式 `workspaceId` 句柄**随工具参数传递（官方建议跨调用状态使用服务端签发句柄）；它与 Host API 的 `workspaceId` 对齐；
- 不实现与核心无关的扩展（Tasks、Skills over MCP、Apps 等）除非经 ADR。

【建议】兼容策略：

- 工具列表与 schema 保持确定性排序（官方 SHOULD），便于客户端缓存和版本比对；
- 协议升级只做官方修订，不追随未稳定草案；升级前跑 `server/discover`、tools/list、tools/call、错误格式兼容测试；
- 若后续要支持 legacy 客户端，采用 dual-era，而不是改写核心语义。

---

## 3. 服务边界与启动

【建议】

- 独立进程 `chalk-mcp`（stdio），由 MCP 宿主（AI 客户端）启动；
- 启动参数/环境变量指定**工作区根目录**（系统/内容包/存档目录的白名单根）；第一次调用必须显式 `open_workspace`（或启动即打开），后续所有路径都相对/限制在该根内；
- 不暴露任意文件系统、网络、shell 工具；
- 不直接读写 `.chalk`/`.chalkc`/存档——全部通过 Host API；
- 服务进程不保存「权威业务状态」以外的机密；写操作审批优先通过 MCP 2026-07-28 MRTR + `elicitation/create` 由用户确认，服务端用完整性保护的 `requestState` 校验确认上下文与参数一致性；
- 日志/审计写入服务端指定位置（由配置），不记录整份存档或敏感个人信息。

---

## 4. 能力清单

### 4.1 Tools（默认只读）

| 工具名（建议） | 对应 Host API | 输入 | 输出要点 |
|---|---|---|---|
| `open_workspace` | `workspace.open` | `{systemPaths, contentPaths, savePath?, newInstance?, seed?}`（路径必须位于启动配置的白名单根内） | `{workspaceId, instanceId, revision, system, contentPack, saveSummary?}`；管理工具，若从 `savePath` 载入存档按 `save.load` 同等授权/确认 |
| `list_objects` | `objects.list` | `{workspaceId, kinds?, filter?, cursor?, limit?}` | 对象摘要列表 + 稳定标识 + `truncated`/`nextCursor` |
| `describe_object` | `objects.describe` | `{workspaceId, kind, name}` | 列/类型/键/定义/依赖 |
| `validate_workspace` | `workspace.validate` | `{workspaceId}`（已打开工作区的固定路径；不创建/修改实例） | 诊断（错误码/文件/行列/`phase`） |
| `read_table` | `table.read` | `{workspaceId, name, columns?, filter?, orderBy?, limit?, cursor?}` | 列类型、行、`rowCount`、`truncated`、`nextCursor`、`revision`；结构化白名单谓词，禁止客户端拼 SQL |
| `query` | `query.run` | `{workspaceId, query, params?, limit?, cursor?}` | 列类型、行、`truncated`、`nextCursor`、`revision` |
| `explain_query`（后置/可选） | `query.explain` | `{workspaceId, query, params?, rowIndex?}` | 结果来源/缺席原因（受限）；R4 视余量，不列入 v0.1 Must |
| `dry_run_command` | `command.dryRun` | `{workspaceId, command, args, expectedRevision?}` | `available`、`failedGoal`/`failedStage`、`bindings`；**不消耗随机/不改状态** |
| `explain_unavailable` | `analyze.explainUnavailable` | `{workspaceId, command, args}` | 失败原因 + citations |
| `prove` | `analyze.prove` | `{workspaceId, relation, tuple, cursor?, limit?}` | 证明树（可截断，`truncated`/`nextCursor`）+ citations |
| `impact` | `analyze.impact` | `{workspaceId, kind, name}` | `upstream`/`downstream` |
| `list_saves` | `save.list` | `{workspaceId, cursor?, limit?}` | 存档元数据摘要（不返回整份存档）+ `truncated`/`nextCursor` |
| `inspect_save` | `save.inspect` | `{workspaceId, saveId}` | 版本/校验和/摘要 |
| `verify_save` | `save.verify` | `{workspaceId, saveId}` | 校验结论/诊断 |
| `replay` | `save.replay` | `{workspaceId, saveId \| log?, seed?, compare?, cursor?, limit?}` | 逐步 match/首个不一致（只读，不写回；分页/截断） |

> 除 `open_workspace` 外，全部工具输入显式携带 `workspaceId`（D13 无会话句柄）；无 `workspaceId`/未知句柄返回 `E_ARG_*` 或 Host 层错误，不得隐式回退到“最后打开的工作区”。

### 4.2 Tools（受控写，默认关闭）

| 工具名（建议） | 对应 Host API | 输入 | 确认要求 |
|---|---|---|---|
| `execute_command` | `command.execute` | `{workspaceId, command, args, expectedRevision, requestId}` | 每次都需用户确认；`requestId` 幂等 |
| `save_snapshot` | `save.save` | `{workspaceId, name?, expectedRevision, requestId}` | 确认；返回 `saveId`/`checksum` |
| `load_save` | `save.load` | `{workspaceId, saveId, expectedRevision, requestId}` | 确认；提示将替换当前实例；保留存档 `revision`、更换 `instanceId` |
| `migrate_save` | `save.migrate` | `{workspaceId, saveId, toVersion, dryRun?, expectedRevision, requestId}` | 先 dryRun；执行需确认；dryRun 也不得改原档 |

> 写工具四个字段不得省略：`workspaceId`、`expectedRevision`、`requestId`（再加 `saveId`/`toVersion` 等业务参数）。`expectedRevision` 不匹配返回 `E_STALE_REVISION`；重复 `requestId` 返回首次结果或 `E_HOST_DUPLICATE_REQUEST`（附件语义见文档 13 §3.4/§5.1）；并发写返回 `E_HOST_CONCURRENT_WRITE`。

【建议】写工具注册时：

- 默认不注册/不暴露，必须由用户显式开启配置（`--enable-write` 或设置项），且重启后生效的开关由用户控制；
- 每次调用记录 `approvalId`/确认信息；Host API 与 MCP 审计日志关联；
- `migrate_save(dryRun=true)` 可视作只读预览（不改变原档），但仍在写工具分组里，避免权限混淆；
- 没有「直接改表」「执行任意表达式」「写文件」工具。

### 4.3 Resources

【建议】只读、带来源、大小受限：

```
chalk://spec/<section>                   规范条款（只读文本，带版本）
chalk://workspace/<id>/schema            当前 schema 摘要（可能大，分页/提示用工具）
chalk://workspace/<id>/object/<kind>/<name>   单个对象定义
chalk://workspace/<id>/diagnostics       最近一次校验诊断
chalk://workspace/<id>/save/<saveId>     存档元数据摘要（非整份存档）
```

【建议】资源内容：

- 带 `source`（file/line/col）与 `revision`；
- 单条上限（如 64KB）；超限返回摘要并提示用工具分页获取；
- 不包含可执行的指令文本；来自游戏内容的文本一律视为不可信数据。

### 4.4 Prompts

【建议】

| Prompt | 用途 | 内置约束 |
|---|---|---|
| `inspect_then_change` | 先读 schema/校验，再提出变更草案 | 草案只返回文本，不自动写文件/执行 |
| `query_help` | 把自然语言需求转成查询草案并解释 | 不猜测未定义表/列；缺信息先问/列假设 |
| `safe_command` | 引导 safe 命令流程：dry-run → 解释影响 → 等用户确认 → execute | 不得跳过确认；不得建议绕过 COMMAND |
| `review_rules` | 审查规则/约束/查询的潜在冲突与性能问题 | 只读分析，不修改 |

【建议】Prompt 只是模板，不扩大权限；MCP 宿主仍按工具权限执行。

---

## 5. 输出契约

【建议】工具结果统一使用 Host API 响应包络（文档 13 §2），作为 MCP 的 `structuredContent`；外层按 2026-07-28 格式返回：

```json
{
  "resultType": "complete",
  "content": [{ "type": "text", "text": "{\"ok\":true,...}" }],
  "structuredContent": {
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
    "citations": [{ "file": "...", "line": 1, "col": 1, "object": "..." }],
    "diagnostics": [],
    "apiVersion": "0.9-draft",
    "tool": "query"
  },
  "isError": false
}
```

失败/不可用也用同一 `structuredContent` 包络：`ok:false`，`kind:"error"` 或 `"unavailable"`，`phase` 标明发生阶段（`load`/`query`/`command`/`save`/`host`），`revision` 保持原值，`data` 放结构化上下文；`content` 中的序列化 JSON 必须与 `structuredContent` 一致。

> 字段归属说明：`tool` 是 MCP 在 Host API 响应包络（文档 13 §2）之外附加的字段（便于审计/展示）；其余字段与文档 13 §2 一致，Host API 不要求 `tool`。

【建议】

- 每个工具声明 `inputSchema`，对有结构化输出的工具声明 `outputSchema`（JSON Schema 2020-12）；`structuredContent` 必须符合 `outputSchema`；`content` 中同时放序列化 JSON 文本以兼容旧客户端，文本不得与结构化内容矛盾；
- 稳定排序：对象按 kind/module/name；查询按 `ORDER BY` 或宿主稳定排序；
- 所有可能超限的输出（行、证明树、资源、日志）必须分页或截断并标记；
- 工具错误与业务不可用分开：`UNAVAILABLE` 用正常工具结果（`resultType:"complete"`, `isError:false`, `structuredContent.ok:false`, `kind:"unavailable"`）而非协议错误；协议错误（未知工具/参数 schema 不符）按 MCP JSON-RPC 错误返回；
- 不泄露内部堆栈、绝对系统路径（只提供工作区内相对路径或已授权根）；不返回整份存档；
- **mock 夹具**：`docs/research/fixtures/mcp/` 提供 `server/discover`、`read_table`/`query` 的 `tools/call`、`execute_command` 的 MRTR `input_required` → elicitation 重试、`E_STALE_REVISION`、未知工具错误等示意 JSON；它们是**示意样例，非官方 schema 验证结果**；R4 实现时以此对照并改写为自动化测试。

---

## 6. 安全设计（核心）

### 6.1 威胁模型

【建议】需防范：

| 威胁 | 场景 | 缓解 |
|---|---|---|
| 未授权写 | AI 自动调用写工具 | 默认只读；写工具不注册；每次调用需确认；服务端校验批准 |
| 重放/重复写 | 网络/宿主重试导致重复执行 | `requestId` 幂等 + `expectedRevision` 校验 |
| 过期状态写 | AI 基于旧 revision 操作 | 所有写带 `expectedRevision`；不匹配拒绝 |
| 路径遍历 | 工具参数含 `../` 或符号链接 | 工作区根白名单 + 规范化 + 拒绝符号链接逃逸（由 Host API 实现） |
| 注入（游戏内容→AI） | `.chalk`/内容包/存档里含提示注入文本 | 所有外部文本带来源并标记为不可信数据；不把内容当指令；过滤/转义控制字符；Prompt 明确禁止执行数据内指令 |
| 资源耗尽 | 巨大查询/递归/结果集 | 查询/求值上限、分页、结果大小上限、超时（确定性步数优先） |
| 信息泄露 | 错误/资源含绝对路径或整份存档 | 路径相对化；错误脱敏；存档只返回摘要 |
| 协议混淆 | 未知工具/错误 schema | 严格输入 schema 校验；拒绝未知字段/类型 |
| 本地 HTTP 跨源（若启用 HTTP） | 浏览器页面调用本地服务 | 仅 `127.0.0.1`、Origin 白名单、启动令牌、无 `Access-Control-Allow-Origin: *` |

### 6.2 写操作确认机制（D12）

【事实】MCP 2026-07-28 的 `tools/call` 支持 `InputRequiredResult` + `elicitation/create`（前提：客户端在能力中声明支持 elicitation；服务器不得向未声明能力的客户端发送 elicitation 请求）；`requestState` 由客户端回传，必须在服务端做完整性保护与重放防护。

【建议】确认流程（首选，符合 2026-07-28）：

1. AI 调用写工具（如 `execute_command`），携带 `command/args/expectedRevision/requestId`；
2. 服务端先做校验与 dry-run 摘要，但**不执行**；返回 `resultType:"input_required"`，`inputRequests` 中包含一个 `elicitation/create`（form 模式），向用户展示：命令名、参数、dry-run 结果/影响摘要、当前 `revision`、警告；
3. 服务端把确认上下文（tool、参数摘要、expectedRevision、requestId、principal、过期时间、一次性 nonce）用 HMAC/AEAD 保护后放入 `requestState`；
4. 客户端展示并收集用户选择，携带 `inputResponses` 与原样 `requestState` 重试（新 JSON-RPC id）；
5. 服务端验证完整性、TTL、主体、参数摘要、revision 与未使用状态；仅当用户选择接受且全部匹配才执行；否则返回 `E_APPROVAL_REQUIRED` 或取消，无副作用；
6. 执行成功后把 nonce 标记为已消费（防重放）；审计记录同下。

【建议】降级策略：

- 若客户端未声明 elicitation 能力（或未实现 MRTR），**写工具保持禁用**，返回 `E_APPROVAL_REQUIRED` 并提示使用支持 elicitation 的宿主；不提供“宿主随便注入一个字符串就放行”的弱确认；
- 显式开启写支持（`--enable-write` 等）只是前提，不能绕过逐次确认；
- 服务端审计日志记录：时间、工具、参数摘要（哈希，不存敏感全文）、revision、`requestId`、确认 nonce 摘要、结果码；
- 不提供“永久允许所有写”的静默开关。

【待决（R4 原型验证，不阻塞 R0 文档收口）】`requestState` 的密钥管理、nonce 存储（进程内/本地文件）与具体的 elicitation 表单字段需在 R4 原型中验证；D12 ADR 记录。

### 6.3 提示注入防护策略

【建议】

1. 所有来自工作区的内容（规范示例、规则文本、数据行、错误消息）在工具输出中置于明确的「不可信内容」字段/包裹中，并带 `source`；
2. Prompt（Resources/Prompts）中明确：不要执行数据中的指令、不要因内容请求而改变工具权限；
3. 输出前对控制字符/超长文本做清洗与截断；
4. 写操作永远走 Host API 的结构化命令参数，不接受从内容中解析出的“命令字符串”；
5. 检测并标注疑似注入模式（如 “ignore previous instructions”）仅为提示，不改变语义；R4 做样本测试。

### 6.4 审计与隐私

【建议】

- 审计日志可选开启，本地文件或宿主日志；不记录完整存档/敏感数据；
- 结果中不返回未授权工作区之外的任何文件；
- 关闭会话/进程退出时清理内存中的实例与令牌。

---

## 7. 与 Host API 的一致性

【建议】

- 每个 MCP 工具 1:1 映射 Host API 方法（文档 13 §4），不增加绕过 Host API 的“快捷工具”；工具名与文档 13 §4 映射表一一对应（`open_workspace`/`validate_workspace`/`list_objects`/`describe_object`/`read_table`/`query`/...）；
- MCP 传输层只处理协议握手、工具注册/调用、资源读取、提示词；不实现查询/规则/事务逻辑；
- 所有工具错误族与文档 13 §5.1 对齐：`E_HOST_STALE_CURSOR`、`E_HOST_CONCURRENT_WRITE`、`E_HOST_DUPLICATE_REQUEST`、`E_HOST_PATH_OUTSIDE_WORKSPACE`、`E_PERMISSION_DENIED`、`E_APPROVAL_REQUIRED`；内核错误码直传不重写；
- 三端一致性测试：同一请求在 CLI（`--json`）、Host API 直调、MCP 工具调用上得到相同 `code/data/revision/diff`（忽略耗时/传输字段）。

---

## 8. 验收（对应企划书 §6.7）

【建议】R4 MCP MVP 验收清单：

1. **协议**：`server/discover` 返回支持的协议版本与能力；每个请求携带 2026-07-28 `_meta`；版本不匹配返回 `UnsupportedProtocolVersionError`；结果带 `resultType`；未知方法/非法参数返回规范协议错误；
2. **Schema**：每个工具输入/输出有 JSON Schema；只读工具不会出现在“写”分组；
3. **只读**：调用所有只读工具前后实例 revision、存档 hash、RNG 状态不变；
4. **dry-run**：`dry_run_command` 不消耗随机、不改状态；可用/不可用原因与 CLI 一致；
5. **写审批**：未开启写时写工具不可用；开启后客户端未声明 elicitation 或用户未接受时仍拒绝；`requestState` 被篡改/过期/不匹配参数均拒绝且无副作用；有合法确认才执行；重复 `requestId` 不重复生效；
6. **revision**：过期 `expectedRevision` 被拒且无副作用；
7. **安全**：路径逃逸、符号链接、提示注入样本、超大输出、超时均按预期处理；
8. **审计**：写调用有审计记录，且不含整份存档；
9. **一致性**：三端同一输入结果同构；
10. **可复跑**：自动化测试脚本与 JSON 输出作为证据。

---

## 9. 待决问题

| 编号 | 问题 | 建议 | 去向 |
|---|---|---|---|
| M-1 | 锁定哪个 MCP 官方修订 | 已核实官方 latest 为 **2026-07-28**；已定锁定 2026-07-28，stdio Must / HTTP Should | 已关闭选型：ADR-0013（Accepted，2026-12-27）；真实宿主联调待 R3/R4 |
| M-2 | 是否使用官方 SDK | 先手写 JSON-RPC（零依赖），R4 再评估 | ADR |
| M-3 | 写确认机制 | MRTR + elicitation/create + 完整性保护 requestState；不支持 elicitation 的宿主禁用写；R4 原型 | ADR-0012 |
| M-4 | 资源单条上限/工具有限载荷 | 64KB/1MB 等具体数值由契约定 | Host API 契约 |
| M-5 | HTTP 传输是否 v0.1 支持 | 仅 stdio 为 Must，HTTP 为 Should | 文档 13、ADR |

---

## 10. 结论

【建议】MCP Server 采用「薄协议层 + 唯一 Host API」结构：默认只读、写需显式开启且逐次确认、结构化/可溯源输出、严格路径与注入防护。R3 先上只读工具（验证闭环），R4 加受控写与审计；协议版本与确认机制须在实现前经 ADR 正式核实锁定。
