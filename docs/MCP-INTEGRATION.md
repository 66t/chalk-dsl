# CHALK MCP 接入说明（v0.1 / R5-6）

> 依据：`docs/archive/plans/GRL-PROJECT-PLAN.md` §5.7 R5-6、§6.7（A18 验收场景）、`docs/spec/CHALK-SPEC-v0.1.md`（MCP 条款与 LIM-09、勘误 E-11）、`docs/spec/CHALK-SPEC-v0.4.md` 卷 A §A.17、`docs/spec/CHALK-R4-SUBSET.md` §7、ADR-0012（D12 权限边界）、ADR-0013（D13 传输与版本）、ADR-0018（受控写）、ADR-0019（2026-07-28 协议一致性修正）、ADR-0031（第二轮 MCP 合规修正：映射形状 MRTR、缓存字段、删除 `ping`、`isError`）、ADR-0033（阶段 3 / S3-4：可选 legacy `initialize` 适配层，opt-in `--legacy-init`）。
> 配套实测日志：MCP-SESSION-LOG.md（原链接 `MCP-SESSION-LOG.md` 已归档）（§1–§7 为 2026-12-27 原始 stdio 会话；§8 为 2027-01-01 官方 2026-07-28 客户端 SDK 联调；§9 为 2027-01-01 legacy `initialize` 适配层实测）；官方 SDK 联调证据与复跑脚本见 `docs/0.2/data/mcp-interop/`，legacy 适配层证据见 `docs/0.2/data/mcp-legacy-init/`（两目录已归档）；**2027-01-02 清理后复跑的报告**见 `docs/reports/2027-01-02-mcp-interop-report.json`（29/29，`ok:true`）。
> 实现位置：`src/mcp/server.js`（单文件，零第三方依赖，默认只读）。

## 1. 它是什么

`src/mcp/server.js` 是 CHALK 的 MCP 服务端（stdio 传输）。它把所有模型/数据访问薄透传到 Host API v1，自身不解析源码、不直接读写工作区文件（`fs` 仅用于启动时校验根目录、写模式下追加审计日志）。

- **默认只读**：只注册 9 个只读工具，Host 以 `allowWrite:false` 构造（双保险）；写工具在 `tools/list` 中不出现，调用即 `E_MCP_UNKNOWN_TOOL`。
- **显式写模式**：`--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1` 时追加 4 个写工具；每次写调用必须经 `elicitation/create` 逐次确认（HMAC 签名 `requestState` + 一次性 nonce + TTL），通过后才调用 Host 写方法，并写 JSONL 审计。
- **无危险工具**：没有 shell、任意文件系统、网络或代码执行工具；不注册 `save.replay`、`workspace.close`。

## 2. 启动与配置

```bash
# 只读（推荐默认）
CHALK_ROOT=/path/to/workspace node src/mcp/server.js

# 可写（逐次确认 + 审计）
CHALK_ROOT=/path/to/workspace node src/mcp/server.js --enable-write

# 旧客户端兼容（显式 opt-in）：额外接受 legacy `initialize` 握手（2025-era；默认关闭）
CHALK_ROOT=/path/to/workspace node src/mcp/server.js --legacy-init
```

- **传输**：stdio，按行分隔的 JSON-RPC 2.0 文本；`stdout` 只写协议帧（每请求恰好一行紧凑 JSON），日志只写 `stderr`。
- **根目录**：`CHALK_ROOT`（缺省为进程 cwd）；必须是已存在目录，否则 stderr 报 `fatal: CHALK_ROOT ...` 并以非 0 退出码退出。
- **相对路径**：工具参数中的系统/内容/存档路径均相对 `CHALK_ROOT`，越界一律拒绝。

| 环境变量 | 缺省 | 说明 |
|---|---|---|
| `CHALK_ROOT` | 进程 cwd | 工作区根目录（所有工具只能访问其内路径） |
| `CHALK_MCP_ENABLE_WRITE` | 未设置 | `1` 等价于 `--enable-write` |
| `CHALK_MCP_LEGACY_INIT` | 未设置 | `1` 等价于 `--legacy-init`：启用 legacy `initialize` 适配层（ADR-0033）；缺省关闭时 2026-07-28 行为不变，见 §13 |
| `CHALK_MCP_AUDIT` | `.chalk-audit/mcp-audit.jsonl` | 审计 JSONL 路径（相对 `CHALK_ROOT`）；写模式下必须落在根目录内，否则启动失败 |
| `CHALK_MCP_APPROVAL_TTL_MS` | `120000` | 确认 `requestState` 有效期（毫秒） |
| `CHALK_MCP_MAX_LINE` | `1048576` | 单行请求上限（字节），超限 `-32600 E_MCP_LIMIT_EXCEEDED` |
| `CHALK_MCP_MAX_CALLS` | `500` | 会话内工具调用总次数上限 |
| `CHALK_MCP_MAX_RESULT_BYTES` | `1048576` | 单个结果/资源字节上限，超限 `E_MCP_RESULT_TOO_LARGE` |
| `CHALK_MCP_MAX_EVAL_LIMIT` | `200000` | 求值步数上限（超出请求的 `evalLimit` 被钳制） |
| `CHALK_MCP_STATE_SECRET` | 进程内随机 | `requestState` HMAC 密钥（仅测试/运维需要固定时设置） |
| `CHALK_SAVE_DIR` / `CHALK_MIGRATIONS` / `CHALK_SCHEMA_VERSION` | Host 默认 | 存档目录 / 迁移规格路径 / 目标 schema 版本（透传 Host） |
| `CHALK_LANG` | 未设置（默认 `0.4`；0.1 冻结基线需显式 `0.1`；2027-01-01 决策 D-DEL-1） | 语言版本（`0.1` / `0.2` / `0.3` / `0.4`，透传 Host `lang`）；`0.4` 启用 `VISIBLE WHEN` / `VIEWER` 语言可见性谓词（R5-2/RM-55） |
| `CHALK_VISIBILITY` | 未设置 | R5 可见性策略 JSON 路径（相对 `CHALK_ROOT`；`{ "tables": { "表名": "归属列" } }`）；非 0.4 必须与 `CHALK_VIEWER` 同时设置；`CHALK_LANG=0.4` 时可只设 `CHALK_VIEWER`（按策略）或单独作 actor |
| `CHALK_VIEWER` | 未设置 | R5 视角（数字/字符串/布尔，`"*"` 为裁判视角）；进程级固定视角；非 0.4 必须与 `CHALK_VISIBILITY` 同时设置；`CHALK_LANG=0.4` 时可单独设置（作为 `VISIBLE WHEN` 谓词的 `VIEWER`/actor） |

**R5 可见性（固定视角）**：`CHALK_VISIBILITY` 与 `CHALK_VIEWER` 必须成对设置；缺一或只给一个 → stderr 报 `CHALK_VISIBILITY 与 CHALK_VIEWER 必须同时设置` 并以非 0 退出码启动失败（`CHALK_LANG=0.4` 时允许只设 `CHALK_VIEWER`，见下）；策略文件不可读或非 JSON → `Host 初始化失败` 非 0。启用后 Host 以固定视角构造，全部受约束读工具（`chalk_open` 拿到工作区后的 `chalk_read_table` / `chalk_query` / `chalk_describe_object` 等）按视角过滤；**工具 schema 不暴露 `viewer` 字段**，模型在 `tools/call` 参数里自行传 `viewer` 会被 `additionalProperties:false` 拒为 `-32602`（不可自选/绕过视角）。存档/重放仍全量（`save.save` 写全量、`save.replay` 不注册）；详见 [HOST-API-V1 §3.5](HOST-API-V1.md) 与 16 号设计书（原链接 `0.2/16-R5-VISIBILITY-HOST.md` 已归档）。未设置这两个变量时行为与 R4 完全一致。

**R5-2 H2 语言可见性谓词（`CHALK_LANG=0.4`，RM-55）**：`CHALK_LANG=0.4` 经 Host `lang` 启用 0.4 edition；此时 `CHALK_VIEWER` 可单独设置（不配 `CHALK_VISIBILITY`），作为只读求值（actor 模式）的 `VIEWER` 标量透传到 Host 固定视角；模型表声明了 `VISIBLE WHEN` 而读工具未获得视角（未设 `CHALK_VIEWER`）→ 受约束读工具返回 `E_ARG_MISSING`；与 `CHALK_VISIBILITY` 同时设置时两层过滤叠加（AND）。**工具 schema 仍不暴露 `viewer`**（模型不可自选/绕过），写/重放/存档仍为系统模式（全量）。未设置 `CHALK_LANG` 或非 `0.4` 时，仅设 `CHALK_VIEWER` 仍按旧口径要求与 `CHALK_VISIBILITY` 成对。详见 [HOST-API-V1 §3.6](HOST-API-V1.md)、17 号设计书（原链接 `0.2/17-R5-VISIBILITY-LANG.md` 已归档） 与 [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（S-09）。

启动日志（stderr）：

```
[chalk-mcp] 启动 protocol=2026-07-28 hostApi=1.0 rootDir=<...> allowWrite=false tools=9 legacyInit=false audit=off
```

`allowWrite=true` 时 `tools=13`，`audit` 显示审计路径；`--legacy-init`（或 `CHALK_MCP_LEGACY_INIT=1`）时显示 `legacyInit=true`。stdin EOF 后正常退出（退出码 0）。

## 3. 协议面（2026-07-28 无状态）

服务端默认实现 **MCP 2026-07-28 无状态协议**：不实现 `initialize` 握手，每个请求自描述版本与客户端能力。启用 `--legacy-init` / `CHALK_MCP_LEGACY_INIT=1`（opt-in，ADR-0033）时**额外**接受 2025-era `initialize` 握手并仅为 legacy 会话裁剪结果形状（见 §13）；默认行为逐字段不变。

| 方法 | 说明 |
|---|---|
| `server/discover` | 返回 `resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`（tools/resources）、`_meta["io.modelcontextprotocol/serverInfo"]` 与 `instructions`；带缓存字段 `ttlMs:3600000`、`cacheScope:"public"` |
| `tools/list` | 只读模式 9 个工具；写模式 13 个（尾部追加 4 个写工具），顺序确定；带缓存字段 `ttlMs:300000`、`cacheScope:"public"`；无下一页时省略 `nextCursor` |
| `tools/call` | 调用工具；参数按工具 `inputSchema` 严格校验（`additionalProperties:false`） |
| `resources/list` / `resources/read` | 只读资源（见 §5）；带缓存字段 `ttlMs:0`、`cacheScope:"private"`；`resources/list` 无下一页时省略 `nextCursor` |
| `initialize` | 默认 `-32601 Method not found`，`data:{code:'E_MCP_UNKNOWN_METHOD', method}`，错误 message 与 `data.supported:['2026-07-28']` 列出支持的协议版本（供旧客户端诊断）；仅在 `--legacy-init` 时按 2025-era 握手处理（§13） |
| `ping` 等其它方法 | `-32601 Method not found`，`data:{code:'E_MCP_UNKNOWN_METHOD', method, supported:['2026-07-28']}`。**2026-07-28 已删除 `ping`**，调用 `ping` 按未知方法 `-32601`；仅 legacy 会话内恢复 `ping → {}`（§13） |
| 通知（无 `id`，如 `notifications/initialized`） | 忽略且不回帧 |

请求元信息：**每个请求**（`server/discover`/`tools/list`/`tools/call`/`resources/*`）的 `params._meta` 必须带 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`（对象，可为空对象 `{}`），`io.modelcontextprotocol/clientInfo` 可选：

```json
{
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": { "elicitation": { "form": {} } },
      "io.modelcontextprotocol/clientInfo": { "name": "client", "version": "1.0.0" }
    }
  }
}
```

- 缺 `_meta`、缺 `protocolVersion` 或缺 `clientCapabilities`：`-32602`，`data:{code:"E_MCP_INVALID_PARAMS", missing:[…]}`；`clientCapabilities` 不是对象：`-32602`，`data.reason="invalid_type"`。
- 版本存在且不等于 `2026-07-28`：`-32022`（`UnsupportedProtocolVersionError`），`data:{supported:["2026-07-28"], requested:<版本>}`。
- 服务端所需能力未被客户端声明（写工具的 elicitation）：`-32021`（`MissingRequiredClientCapabilityError`），`data:{requiredCapabilities:{elicitation:{form:{}}}, …}`（见 §6）。
- **发现流程**：stdio 客户端先发 `server/discover`（带上述 `_meta`）判别协议代际与服务端能力；返回值里不再使用旧式 `protocolVersion`/`serverInfo` 顶层字段。
- **legacy 会话（仅 `--legacy-init`）**：`initialize` 握手后，未携带上述 `_meta.protocolVersion` 的请求走 legacy 路径：免 `_meta`，结果裁剪 `resultType`/`ttlMs`/`cacheScope`（`2025-06-18` 之前再裁剪 `structuredContent`），支持 `ping`；携带现代 `_meta.protocolVersion` 的请求仍走 2026-07-28 路径（双代际共存，§13）。
- **重要兼容性说明**：常见第三方客户端（Claude Desktop、Cursor、VS Code MCP 等）默认按 `initialize` 握手与 `2024-11-05`/`2025-06-18`/`2025-11-25` 等版本发起会话；本服务默认按 ADR-0013 冻结为 2026-07-28 无状态协议，不实现 `initialize`，因此**默认配置下这些客户端无法直接握手**（实测见 MCP-SESSION-LOG.md（原链接 `MCP-SESSION-LOG.md` 已归档） §2.2）。**legacy 兼容（opt-in）**：2027-01-01 起可用 `--legacy-init` / `CHALK_MCP_LEGACY_INIT=1` 启用 ADR-0033 适配层——服务端额外接受 2025-era `initialize`（2025-11-25/2025-06-18/2025-03-26/2024-11-05，未知版本回落 2025-11-25），legacy 会话内工具/资源结果自动裁剪为旧形状，写审批改由服务端在 `tools/call` 期间发 `elicitation/create`（§13）；默认关闭时行为不变。**已实测可通过的客户端**：官方 2026-07-28 参考客户端 SDK `@modelcontextprotocol/client@2.6.0`（v2，stdio）——2027-01-01 共 29/29 检查通过（现代三组会话：只读 / 写作审批自动 MRTR / 未声明 elicitation 被 `-32021` 拒绝；legacy 四组会话：只读 / 写 accept+decline / 未声明 elicitation / 同服务器现代客户端共存；见 §12、§13 与 `docs/0.2/data/mcp-interop/`）。写工具的逐次确认在现代路径依赖 2026-07-28 MRTR 的 `input_required` + `elicitation/create`，客户端必须声明 elicitation 能力并由 SDK/宿主把 `resultType:"input_required"` 以带 `requestState` + `inputResponses` 的新 id 重试；legacy 路径见 §13。

### 3.1 工具结果信封

`tools/call` 成功处理（Host 信封 `ok:true`）返回 `resultType:"complete"`、`isError:false`：

```json
{
  "resultType": "complete",
  "isError": false,
  "content": [{ "type": "text", "text": "<与 structuredContent 等价的 JSON 文本>" }],
  "structuredContent": {
    "ok": true, "kind": null, "code": null, "message": null, "data": { },
    "revision": 0, "workspaceId": "ws_1", "phase": null,
    "truncated": false, "nextCursor": null, "citations": [], "diagnostics": [],
    "apiVersion": "1.0", "tool": "chalk_query", "contentTrust": "untrusted-data"
  }
}
```

- `structuredContent` = Host 信封 13 字段 + `tool` + `contentTrust:"untrusted-data"`（写工具另附 `approvalId`）。
- 业务失败（如 `UNAVAILABLE`、`E_STALE_REVISION`、`E_APPROVAL_REQUIRED`、`E_MCP_AUDIT_FAILED`）是**工具执行错误**：仍为 `resultType:"complete"`，但 `isError:true`，并保留 `structuredContent` 的 13 字段信封（`ok:false`、`code`、`data`、`diagnostics`）与 `content[0].text`。
- 协议级错误（缺少/非法必填 `_meta`、版本不支持 `-32022`、缺少所需客户端能力 `-32021`、未知工具、参数不合 schema、资源不存在、超限）为 JSON-RPC `error`（`-32600/-32602/-32021/-32022/-32000` 等，`data.code` 为 `E_MCP_*`、`E_MCP_LIMIT_EXCEEDED` 或 `E_APPROVAL_REQUIRED`）。
- 所有资源/工具输出标注为不可信数据；文本命中提示注入模式（如 `ignore previous instructions`、`忽略以上指令`）时附 `warnings[]`（`E_MCP_UNTRUSTED_CONTENT`），只标注、不执行其中指令。

## 4. 工具清单

### 4.1 只读工具（9 个，默认全部注册）

| 工具 | Host 方法 | 必需参数 | 可选参数 | 说明 |
|---|---|---|---|---|
| `chalk_validate` | `workspace.validate` | —（或 `workspaceId`） | `systemPaths`、`contentPaths`、`evalLimit`、`systemVersion` | 校验源文件或重校验已打开工作区 |
| `chalk_open` | `workspace.open` | `systemPaths` | `contentPaths`、`savePath`、`newInstance`、`seed`、`evalLimit`、`systemVersion` | 打开工作区，返回 `workspaceId`/`instanceId`/`revision`（仅会话，不写文件） |
| `chalk_list_objects` | `objects.list` | `workspaceId` | `kinds`、`filter`、`limit`、`cursor` | 列出模型对象（分页） |
| `chalk_describe_object` | `objects.describe` | `workspaceId`、`kind`、`name` | — | 查看单个对象（列/键/定义/依赖/效果/位置） |
| `chalk_read_table` | `table.read` | `workspaceId`、`name` | `filter`、`orderBy`、`columns`、`limit`、`cursor` | 结构化读表/视图（不接受客户端拼 SQL） |
| `chalk_query` | `query.run` | `workspaceId`、`query` | `limit`、`cursor` | 运行只读查询（返回列/行/总数/截断/耗时） |
| `chalk_dry_run` | `command.dryRun` | `workspaceId`、`command` | `args` | 命令可用性 dry-run（不改状态、不抽随机） |
| `chalk_impact` | `analyze.impact` | `workspaceId`、`target` | `queries` | 影响闭包（受影响规则/视图/操作/命令/约束） |
| `chalk_workspace_list` | `workspace.list` | — | — | 列出已打开工作区 |

> 只读工具不含 `explainUnavailable`/`workspace.source`/存档只读族（`save.list`/`inspect`/`verify`/`replay`）——这是 R3 冻结工具集与 LIM-09 登记的已知偏差；`workspace.source` 仅经资源 `chalk://workspace/{id}/source/{module}` 暴露。

### 4.2 写工具（4 个，仅写模式注册）

| 工具 | Host 方法 | 必需参数 | 可选参数 | 说明 |
|---|---|---|---|---|
| `execute_command` | `command.execute` | `workspaceId`、`command`、`args`、`expectedRevision`、`requestId` | `approvalId` | 执行 COMMAND（提交 diff/随机/新 revision） |
| `save_snapshot` | `save.save` | `workspaceId`、`expectedRevision`、`requestId` | `name`、`savePath`、`approvalId` | 保存存档快照 |
| `load_save` | `save.load` | `workspaceId`、`expectedRevision`、`requestId` | `saveId`（或 `savePath`）、`approvalId` | 载入存档并替换当前实例（`saveId`/`savePath` 二选一） |
| `migrate_save` | `save.migrate` | `workspaceId`、`toVersion`、`expectedRevision`、`requestId` | `saveId`（或 `savePath`）、`dryRun`、`approvalId` | 迁移存档（`dryRun=true` 仅预览） |

`tools/call` 传未注册工具名 → `-32602`，`data:{code:"E_MCP_UNKNOWN_TOOL", tool}`；只读模式下对 4 个写工具即如此。

## 5. 资源

| URI | 内容 |
|---|---|
| `chalk://workspace/{workspaceId}/summary` | 工作区摘要（`modelSummary`/`revision`/文件/模块） |
| `chalk://workspace/{workspaceId}/objects` | 对象清单（`objects.list`） |
| `chalk://workspace/{workspaceId}/object/{kind}/{name}` | 单个对象详情 |
| `chalk://workspace/{workspaceId}/source/{module}` | 模块源码（经 Host `workspace.source`，受 64 KiB 上限） |

- 返回 `resultType:"complete"`、`contents:[{uri, mimeType, text, contentTrust:"untrusted-data", warnings?}]`，并带缓存字段 `ttlMs:0`、`cacheScope:"private"`（`resources/read`）；`resources/list` 同带 `ttlMs:0`、`cacheScope:"private"`，无下一页时省略 `nextCursor`。
- 模块名/对象名不在模型内或试图 `..`/绝对路径逃逸 → `-32602`，`data.code="E_MCP_RESOURCE_NOT_FOUND"`（`reason` 说明、不回显文件内容）。
- 结果超过 `maxResultBytes` → `E_MCP_RESULT_TOO_LARGE`。

## 6. 写审批流程（MRTR + elicitation）

1. **首调（不带 `requestState`/`inputResponses`）**：服务端先做 Host 前置摘要（工作区存在、`expectedRevision` 是否过期、dry-run 可用性）；
   - 前置失败（如过期 revision）→ 直接返回业务错误（如 `E_STALE_REVISION`），不发放 `requestState`，审计 `denied`；
   - 客户端 `_meta["io.modelcontextprotocol/clientCapabilities"]` 未声明 `elicitation` → JSON-RPC 错误 `-32021`（`MissingRequiredClientCapabilityError`，`data.requiredCapabilities.elicitation = {form:{}}`，并附 `data.code="E_APPROVAL_REQUIRED"`、`data.reason="client_capability_missing"`、`data.tool`），审计 `approval_rejected`；不发放 `requestState`；
   - 通过 → 返回 `resultType:"input_required"`，`inputRequests` 为**对象映射**（键 `elicit_<nonce12>`，值为官方 `ElicitRequest`；不是数组），并附 `requestState`（`v1.<base64url payload>.<HMAC-SHA256 签名>`，载荷含 `tool/argsDigest/workspaceId/expectedRevision/requestId/nonce/exp`），审计 `approval_requested`。此调用**不改变状态**。帧形状：

     ```json
     {
       "resultType": "input_required",
       "inputRequests": {
         "elicit_<nonce12>": {
           "method": "elicitation/create",
           "params": {
             "mode": "form",
             "message": "Confirm write: ...",
             "requestedSchema": {
               "type": "object",
               "properties": { "decision": { "type": "string", "enum": ["accept", "decline"] } },
               "required": ["decision"]
             }
           }
         }
       },
       "requestState": "v1.<base64url payload>.<HMAC-SHA256 签名>"
     }
     ```

2. **重试（同参数 + `requestState` + `inputResponses`，JSON-RPC `id` 须与首调不同）**：校验签名、TTL、工具与参数摘要一致、nonce 未用过；`inputResponses` 为**同键对象映射**（不是数组）：

   ```json
   "inputResponses": { "elicit_<nonce12>": { "action": "accept", "content": { "decision": "accept" } } }
   ```

   - 缺 `inputResponses` 或缺少对应键 → 消费旧 nonce，按当前状态重新做前置摘要后**重新返回** `resultType:"input_required"`（新 `requestState`、新 `inputRequests` 键），不返回错误（官方 SHOULD 重发）；若重查前置已失败（如 revision 过期）则返回该业务错误（`isError:true`），审计 `denied`。
   - `inputResponses` 非对象或为数组等畸形结构 → JSON-RPC `-32602`（`data:{code:"E_MCP_INVALID_PARAMS", field:"inputResponses", reason:"invalid_type"}`），nonce 被消费，审计 `approval_rejected`。
   - `action`/`decision` 为 `decline`/`cancel` → `E_APPROVAL_REQUIRED`（`data.reason:"declined"`，`isError:true`），审计 `declined`；`action` 非 `accept` 或与 `content.decision` 不匹配 → `E_APPROVAL_REQUIRED`（`data.reason:"response_mismatch"`）；nonce 均被消费。
   - 签名篡改、工具/参数被改、过期、重放 → `E_APPROVAL_REQUIRED`（`isError:true`），`data.reason` 分别为 `state_invalid`/`state_mismatch`/`state_expired`/`nonce_used` 等。
   - 全部通过 → 消费 nonce → 检查审计可写 → 调用 Host 写方法（附 `approvalId`）→ 追加审计 `executed`（`ok`/`code`/`revisionBefore`/`revisionAfter`）→ 返回结果（Host 业务失败为 `isError:true`）。审计写失败拒绝执行（`E_MCP_AUDIT_FAILED`）。

审计 JSONL 字段（每行一条）：`time`、`action`（`approval_requested`/`approval_rejected`/`declined`/`executed`/`denied`）、`tool`、`hostMethod`、`workspaceId`、`requestId`、`expectedRevision`、`revisionBefore`、`revisionAfter`、`argsDigest`、`nonceDigest`、`approvalId`、`ok`、`kind`、`code`。

真实逐帧示例见 MCP-SESSION-LOG.md（原链接 `MCP-SESSION-LOG.md` 已归档） §3。

## 7. 安全边界与限额

- 默认只读 + Host `allowWrite:false` 双保险；写工具默认不注册。
- 无 shell / 任意 fs / 网络 / 代码执行工具；不提供直接改存档表的入口（写存档只能经 `execute_command` 的事务效果或 `save_snapshot`）。
- 工作区边界：所有路径相对 `CHALK_ROOT`，含 `..`/绝对路径/编码穿越一律拒绝；写模式审计路径也必须落在根目录内。
- 确认不可绕过：`requestState` 绑定工具、参数摘要、`workspaceId`、`expectedRevision`、`requestId`；改任一参数即 `state_mismatch`；nonce 一次性；TTL 120 s（可配）。
- 单写者并发：`expectedRevision` 过期直接拒绝（`E_STALE_REVISION`）；同一 `requestId` 幂等/改参拒绝由 Host 执行层保证。
- 输出按不可信数据处理（`contentTrust:"untrusted-data"`）；提示注入模式只告警、不执行。
- 限额：单行 1 MiB、结果 1 MiB、求值 200000 步、调用 500 次/会话、TTL 120 s（见 §2 表，均可经环境变量收紧）。

## 8. 接入第三方 AI 客户端（配置形态）

标准 MCP stdio 客户端通常用如下配置形态（以 JSON 为例）：

```json
{
  "mcpServers": {
    "chalk": {
      "command": "node",
      "args": ["<repo>/src/mcp/server.js"],
      "env": {
        "CHALK_ROOT": "<workspace-dir>"
      }
    }
  }
}
```

写模式在 `args` 追加 `"--enable-write"`（或 `env.CHALK_MCP_ENABLE_WRITE="1"`）；需要旧协议（2025-era `initialize`）客户端接入时追加 `"--legacy-init"`（或 `env.CHALK_MCP_LEGACY_INIT="1"`，见 §13）：

```json
{
  "mcpServers": {
    "chalk": {
      "command": "node",
      "args": ["<repo>/src/mcp/server.js", "--enable-write", "--legacy-init"],
      "env": { "CHALK_ROOT": "<workspace-dir>" }
    }
  }
}
```

> **兼容性边界（如实登记，LIM-09）**：上述配置只是形态示例。主流客户端（Claude Desktop / Cursor / VS Code / 同类工具）按 `initialize` 握手与 2024-11-05/2025-06-18/2025-11-25 等协议版本启动会话；CHALK 默认按 ADR-0013 冻结为 2026-07-28 无状态协议（不实现 `initialize`，`-32601`），因此**默认配置下这些桌面 AI 宿主不能直接完成握手**。**2027-01-01 进展**：① 官方 2026-07-28 客户端 SDK（`@modelcontextprotocol/client@2.6.0`）已通过真实 stdio 完成现代三组 + legacy 四组会话联调（§12/§13，29 项检查，证据 `docs/0.2/data/mcp-interop/`）；② S3-4 已落地 opt-in 的 legacy `initialize` 适配层（`--legacy-init`，ADR-0033），桌面宿主按 2025-era 握手并具备 elicitation 确认条件；③ **桌面 AI 宿主应用自身的人工验收仍未执行**（属 S3-5），`docs/0.2/data/mcp-legacy-init/` 只证明协议面与官方 SDK legacy 模式可用。

## 9. 手工联调（最小 stdio 客户端）

```bash
# 终端 A：启动服务（只读）
CHALK_ROOT="$PWD/examples/buy-item" node src/mcp/server.js
```

在终端 B 或脚本中按行写入 JSON-RPC 帧（每行一个 JSON）；例如：

```json
{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"chalk_open","arguments":{"systemPaths":["system.chalk"],"contentPaths":["content.chalkc"]},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"chalk_query","arguments":{"workspaceId":"ws_1","query":"SELECT p.id AS id, p.gold AS gold FROM Player AS p ORDER BY id ASC"},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
```

写模式需 `--enable-write`，并在 `_meta["io.modelcontextprotocol/clientCapabilities"]` 声明 `{"elicitation":{"form":{}}}`；首调得到 `input_required`，按 §6 重试。省略 `_meta` 或其中任一必填键会被 `-32602` 拒绝（`data.missing` 列出缺失键）。

完整可复现的只读/写两段会话见 MCP-SESSION-LOG.md（原链接 `MCP-SESSION-LOG.md` 已归档）。

## 10. 常见错误与排查

| 现象 | 原因 | 处理 |
|---|---|---|
| 客户端报告 `Method not found: initialize`（`data.supported:["2026-07-28"]`） | 客户端按旧协议握手而服务端未开适配层（默认 2026-07-28 无状态） | 以 `--legacy-init`（或 `CHALK_MCP_LEGACY_INIT=1`）启动启用 legacy 握手（§13）；或改用支持 2026-07-28 的客户端 |
| legacy 握手报 `-32600` 且 `data.reason:"already_initialized"` | 同一 stdio 连接重复 `initialize` | 每个连接只握手一次；重连即新进程/新连接 |
| legacy 写工具返回 `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason:"client_capability_missing"` | `initialize` 的 `capabilities` 未声明 `elicitation`（或版本为 2025-03-26/2024-11-05） | 在 `initialize` 的 `clientCapabilities` 声明 `elicitation`（如 `{"elicitation":{"form":{}}}`）；旧版本无 elicitation 能力只能只读 |
| legacy 写工具返回 `E_APPROVAL_REQUIRED`、`data.reason:"declined"`/`"timeout"`/`"elicitation_error"` | 用户在 `elicitation/create` 拒绝、超时（`CHALK_MCP_APPROVAL_TTL_MS`）或响应错误 | 重新发起写调用；状态未变（审计 `declined`/`approval_rejected`） |
| `-32602` 缺少必填协议元数据 `_meta[...]`（`data.missing`） | 请求未带 `protocolVersion` 或 `clientCapabilities` | 每个请求都补全 §3 的 `_meta`（`clientCapabilities` 至少为 `{}`） |
| `-32022 Unsupported protocol version`（`data:{supported,requested}`） | 请求 `_meta` 带了其它版本 | 改为 `2026-07-28`；本服务不支持旧协议版本协商 |
| `Unknown tool: execute_command` | 只读模式未注册写工具 | 需要写能力时以 `--enable-write` 启动并逐次确认 |
| `-32021` + `data.code="E_APPROVAL_REQUIRED"` / `reason="client_capability_missing"` | 客户端未声明 elicitation 能力 | 在 `_meta.io.modelcontextprotocol/clientCapabilities` 声明 `elicitation`（如 `{"elicitation":{"form":{}}}`） |
| `E_APPROVAL_REQUIRED` + `state_invalid`/`state_mismatch` | `requestState` 被篡改，或重试时改了参数 | 用首调返回的 `requestState` 原样重试，参数保持一致 |
| `E_APPROVAL_REQUIRED` + `nonce_used`/`state_expired` | 重放已消费的确认，或超过 120 s | 重新首调获取新的 `requestState` |
| `E_APPROVAL_REQUIRED` + `response_mismatch`/`declined`（`isError:true`） | 重试的 `action`/`content.decision` 非 `accept` 或二者不一致 | 按 §6 的映射形状提交 `{ action:"accept", content:{ decision:"accept" } }` |
| 重试又返回 `input_required`（新 `requestState`） | 未带 `inputResponses` 或缺少与 `inputRequests` 相同的键（服务端按官方 SHOULD 重发） | 用返回的键补全 `inputResponses` 映射重试 |
| `-32602` + `field:"inputResponses"` / `reason:"invalid_type"` | `inputResponses` 传了数组或非对象 | 改为对象映射 `{ "elicit_<nonce12>": { action, content } }` |
| `-32601` + `data.method:"ping"` | MCP 2026-07-28 已删除 `ping`（legacy 会话内 `ping` 恢复为 `{}`，§13） | 现代路径用 `server/discover` 或 `tools/list` 探活 |
| `E_STALE_REVISION` | `expectedRevision` 与当前 revision 不符 | 先查询/刷新 revision，重新起草后再确认 |
| `E_MCP_AUDIT_FAILED` | 审计不可写或越界 | 检查 `CHALK_MCP_AUDIT` 是否在 `CHALK_ROOT` 内且可写 |
| `E_MCP_RESOURCE_NOT_FOUND` | 资源 URI 的对象/模块不存在或路径穿越 | 先 `resources/list` 取合法 URI |
| `E_MCP_LIMIT_EXCEEDED` / `E_MCP_RESULT_TOO_LARGE` | 单行/结果超限 | 分页或调大对应上限（见 §2） |
| 启动即退出、stderr `fatal: CHALK_ROOT ...` | 根目录不存在/不是目录 | 设置有效 `CHALK_ROOT` |

## 11. 已知限制（v0.1）

1. **真实第三方客户端联调**（LIM-09）：**2027-01-01 已用官方 2026-07-28 客户端 SDK（`@modelcontextprotocol/client@2.6.0`）完成真实 stdio 联调（现代三组 + legacy 四组，29/29 检查，见 §12/§13 与 `docs/0.2/data/mcp-interop/`）**；仍未被验证的是桌面 AI 宿主应用（Claude Desktop / Cursor / VS Code 等）的人工会话——适配层已提供 `initialize` 与 `elicitation/create` 条件（下条），宿主侧实测属 `NEXT-STEPS.md` S3-5。LIM-09 的只读工具缺口（下条 3）不变；协议面另有 `tests/mcp/run.js`（33 项）、`tests/v0.4/t63-mcp-legacy-init.js`（10 项）与 2026-12-27 手写 stdio 会话（MCP-SESSION-LOG.md（原链接 `MCP-SESSION-LOG.md` 已归档） §1–§7）。
2. **标准客户端握手默认不兼容（可用 opt-in 适配层）**：默认不实现 `initialize`（`-32601`，`data.supported:["2026-07-28"]`；`server/discover` 为 2026-07-28 的发现入口），常见 2024/2025 协议客户端默认无法直接接入；`--legacy-init` / `CHALK_MCP_LEGACY_INIT=1` 时启用 ADR-0033 legacy 适配层（§13），默认行为不变。
3. **只读工具不含 `explainUnavailable`/`workspace.source`/存档只读族**：R3 冻结工具集 9 个；`workspace.source` 仅经资源读取（与规范 LIM-09 一致）。
4. **单工作区进程内会话**：无跨进程共享；写模式单写者（`expectedRevision` 乐观并发），不做锁服务。
5. **无认证/加密**：stdio 本地进程边界即信任边界；不做多用户/远程传输（HTTP 未实现）。
6. **审计仅追加 JSONL**：不做日志轮转、签名链或远程汇聚；审计不可写时写入一律拒绝（fail-closed）。

## 12. 官方 2026-07-28 客户端 SDK 实测（2027-01-01）

- **客户端**：`@modelcontextprotocol/client@2.6.0`（官方 TypeScript SDK v2 稳定线，实现 MCP 2026-07-28；Apache-2.0；安装在仓库外临时目录，仓库保持零第三方依赖）。
- **驱动与证据**：`scripts/mcp-client-interop.mjs`（经 `--sdk <node_modules>` 加载外部 SDK，真实 stdio 子进程；现代会话固定 `versionNegotiation: { mode: { pin: '2026-07-28' } }`，legacy 会话用 `{ mode: 'legacy' }`）；2027-01-02 清理后复跑的实跑报告见 `docs/reports/2027-01-02-mcp-interop-report.json`（旧证据目录 `docs/0.2/data/mcp-interop/` 与 `docs/0.2/data/mcp-legacy-init/` 已归档）；会话记录见 MCP-SESSION-LOG.md（原链接 `MCP-SESSION-LOG.md` 已归档） §8（现代）/ §9（legacy）。
- **结果（29/29 检查通过 = 现代 19 + legacy 10）**。现代三组会话：① 只读——协议代际 `modern`、`server/discover` 缓存字段齐全、9 个只读工具、validate/open/read_table/query/dry_run/impact 全 `ok:true`、资源 `ttlMs=0`/`cacheScope=private` 且 `contentTrust:"untrusted-data"`、业务错误 `isError:true`、未知工具为 JSON-RPC `-32602`；② 写会话——13 个工具、SDK 自动完成 MRTR（`elicitation/create` → `accept` → 新 id 重试）提交 `place`（revision 0→1，Cell 5→6 行）；`decline` → `isError:true` + `E_APPROVAL_REQUIRED`/`declined` 且状态不变；审计 JSONL 落盘；③ 未声明 elicitation 的客户端被 `-32021` 拒绝（`MissingRequiredClientCapabilityError`），状态不变。legacy 四组会话见 §13。
- **复跑**：`npm install --prefix <temp-dir> @modelcontextprotocol/client@2.6.0`，再 `node scripts/mcp-client-interop.mjs --sdk <temp-dir>/node_modules --out docs/reports/2027-01-02-mcp-interop-report.json`（退出码 0 且末行 `[interop] checks=29 failed=0 ok=true`）。2027-01-02 实测：SDK 2.6.0（装于 `C:/Users/pc/WorkBuddy/tmp/mcp-sdk`）、Node v22.23.4，输出 29/29 通过。
- **边界**：这是**参考客户端 SDK 库**的真实联调（审批由驱动注册的处理器模拟用户接受/拒绝），不是桌面 AI 宿主应用联调；桌面宿主的人工会话仍属 S3-5。

## 13. legacy `initialize` 适配层（opt-in，2027-01-01，阶段 3 / S3-4）

> 依据：[ADR-0033](adr/0033-mcp-legacy-initialize-adapter.md)（Accepted 2027-01-01）；规范 [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 卷 A §A.17-07；测试 `tests/v0.4/t63-mcp-legacy-init.js`（T-63-01…10）；实现 `src/mcp/server.js`。
> **默认关闭**：不带 `--legacy-init` / `CHALK_MCP_LEGACY_INIT=1` 时，`initialize` 仍 `-32601`、缺 `_meta` 仍 `-32602`、2026-07-28 响应形状逐字段不变（`tests/mcp/run.js` 33/33、`tests/conformance` 514/514 零改动）。

| 项 | 行为 |
|---|---|
| 启用方式 | `--legacy-init` 或 `CHALK_MCP_LEGACY_INIT=1`（启动日志 `legacyInit=true`） |
| `initialize` | 单连接处理一次；`params.protocolVersion` 字符串必填，`capabilities`/`clientInfo` 可选对象；非法 → `-32602`；重复握手 → `-32600`（`reason:"already_initialized"`） |
| 版本协商 | 请求 `2025-11-25` / `2025-06-18` / `2025-03-26` / `2024-11-05` 之一则原样协商，否则回落 `2025-11-25` |
| 握手结果 | `{ protocolVersion, capabilities:{tools:{listChanged:false}, resources:{subscribe:false,listChanged:false}}, serverInfo:{name:"chalk-mcp",version:"0.1.0"}, instructions }`；无 `resultType`/`ttlMs`/`cacheScope`/`_meta` |
| legacy 会话请求 | 已握手且未携带现代 `_meta.protocolVersion` 的请求免 `_meta`：`tools/list`（只读 9 / 写 13）、`tools/call`、`resources/list`、`resources/read` 复用现代处理器并裁剪 `resultType`/`ttlMs`/`cacheScope`；`2025-03-26`/`2024-11-05` 再裁剪 `structuredContent`（`content[0].text` 仍为完整 Host 信封 JSON）；`ping` → `{}`；其它方法 `-32601`；通知不回帧 |
| legacy 写审批 | 写工具仍需 `--enable-write`；`tools/call` 期间服务端向客户端发 `elicitation/create`（`id = "srv-N"`，`params = { message, requestedSchema }`，**不带** 2026-07-28 的 `mode`；`requestedSchema.required=["decision"]`、`enum=["accept","decline"]`），等待上限 `CHALK_MCP_APPROVAL_TTL_MS`；仅 `action:"accept"` 且 `content.decision:"accept"` 且未超时/未过期才调用 Host 写方法并审计 `executed`（`approvalId = sha256(nonce)[:16]`，一次性 nonce） |
| legacy 写失败 | `isError:true` + `E_APPROVAL_REQUIRED`，`data.reason ∈ {declined, cancelled, timeout, elicitation_error, response_mismatch, expired, client_capability_missing}`；状态不变；未声明 `capabilities.elicitation` 时不发请求直接 `client_capability_missing`（legacy 无 `-32021`）；审计 `declined`/`approval_rejected` |
| 双代际共存 | 同一 `--legacy-init` 进程内带现代 `_meta.protocolVersion` 的请求仍走 2026-07-28 路径（`server/discover`、缓存字段、MRTR）；现代客户端不受 `--legacy-init` 影响 |
| 写工具说明 | legacy 会话的 `tools/list` 对 4 个写工具在 `description` 追加「Legacy session: the server sends elicitation/create during this call and executes only if the user accepts.」 |
| 不变量 | 0 新错误码（104 行）、0 新保留字、0 新 Host 方法（21）、13 字段信封不变 |

**实测（2027-01-01）**：

- `node tests/v0.4/t63-mcp-legacy-init.js` → `t63 total=10 passed=10 failed=0`（T-63-01 默认关闭；02 握手形状/重复握手/缺版本；03 2024-11-05 原样回显与未知版本回落；04 legacy 只读全链路与裁剪；05 `2024-11-05` 无 `structuredContent`；06 写 accept（13 工具、`srv-N`、无 `mode`、revision 0→1、Cell 5→6、审计 `approval_requested`+`executed`）；07 decline（`2025-06-18`，状态不变）；08 未声明能力（不发请求、`client_capability_missing`）；09 超时（`CHALK_MCP_APPROVAL_TTL_MS=400`、`reason:"timeout"`）；10 双代际共存）；`node tests/v0.4/run.js` → `suites=10 total=53 passed=53 failed=0`（S3-4 时点；2027-01-01 并入 0.4 示例集 T-64 后为 `suites=11 total=58`）。
- 官方 SDK legacy 模式（`versionNegotiation: { mode: 'legacy' }`）：`getProtocolEra() = legacy`、协商 `2025-11-25`、`client.ping()` 可用、`tools/list` 9/13、elicitation 处理器收到无 `mode` 的 `elicitation/create`，accept 提交（revision 0→1、Cell 5→6）/ decline 拒绝（`isError:true`、`E_APPROVAL_REQUIRED`/`declined`）/ 未声明能力 `client_capability_missing`；pinned 现代客户端连 `--legacy-init` 服务器仍为 `modern` + `2026-07-28`、`ttlMs=300000`；见 `scripts/mcp-client-interop.mjs` 会话 D–G 与 `docs/0.2/data/mcp-legacy-init/`。
- 边界：**未取得桌面 AI 宿主应用实测**（Claude Desktop / Cursor / VS Code 等，属 S3-5）；LIM-09 只读工具缺口不变。
