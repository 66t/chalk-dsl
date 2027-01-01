# CHALK MCP 联调日志（R5-6 / A18）

> 依据：`docs/archive/plans/GRL-PROJECT-PLAN.md` §5.7 R5-6、§6.7（A18 验收场景）、`docs/spec/CHALK-SPEC-v0.1.md` LIM-09。
> 接入说明：[MCP-INTEGRATION.md](MCP-INTEGRATION.md)。
> 本文件 §1–§4 为 **2026-12-27 真实 stdio 子进程会话**的实测记录（非手写示意）；§5 如实记录真实第三方 AI 客户端的尝试结果与边界；§7 为同日 R5 严查后按官方 2026-07-28 规范（勘误 E-11 / ADR-0019）复测的差异记录。
> **2027-01-01 更新**：§8 记录官方 2026-07-28 客户端 SDK（`@modelcontextprotocol/client@2.6.0`，v2）真实 stdio 联调（S3-2 时点三组会话 19/19 检查；S3-4 后脚本扩展为现代 19 + legacy 10 = 29 项）；§9 记录 legacy `initialize` 适配层（ADR-0033，`--legacy-init` opt-in）实测（T-63 10/10 + 官方 SDK legacy 模式 + 同服务器双代际共存）。证据与复跑脚本在 `docs/0.2/data/mcp-interop/`、`docs/0.2/data/mcp-legacy-init/` 与 `scripts/mcp-client-interop.mjs`。§1–§7 为历史快照，保留不改。
> **历史记录说明**：§2–§3 的逐帧文本保留 R5 交付当时的原始响应（当时把版本不符记作 `-32602`、`initialize` 未列支持版本、缺 elicitation 能力为 `E_APPROVAL_REQUIRED` 信封）。E-11 之后这些场景的响应已变化，以 §7 为准。

## 1. 概览

| 项 | 值 |
|---|---|
| 日期 | 2026-12-27 |
| 环境 | Windows 10.0.19045；Node.js v24.18.0 |
| 被测进程 | `node src/mcp/server.js`（子进程真实拉起，stdio 帧逐行收发，非进程内函数调用） |
| 夹具 | 复制 `examples/buy-item/`（`system.chalk` + `content.chalkc`）到 `tests/.tmp-mcp-r5-<pid>/ws/`（`CHALK_ROOT` 指向该目录），临时目录运行后删除 |
| 驱动 | 一次性 Node 驱动 `tests/.tmp-mcp-session.js`（记录逐帧响应，运行后已删除、不入库）；仓库内自动化套件仍为 `tests/mcp/run.js`（33 项） |
| 会话 A | 默认只读：`CHALK_ROOT=<ws> node src/mcp/server.js` — 17 个请求帧，退出码 0 |
| 会话 B | 写模式：`CHALK_ROOT=<ws> node src/mcp/server.js --enable-write` — 13 个请求帧 + 审计 9 行，退出码 0 |
| 结论 | 协议发现 / 只读闭环 / 写审批（未声明能力拒绝、拒绝确认、确认执行、防重放、过期 revision）/ 安全负例 **全部通过**；**真实第三方 AI 客户端联调未完成**（原因与证据见 §5，按 LIM-09 登记） |

两个会话的 stderr 启动行：

```
[chalk-mcp] 启动 protocol=2026-07-28 hostApi=1.0 rootDir=<...>\tests\.tmp-mcp-r5-<pid>\ws allowWrite=false tools=9 audit=off
[chalk-mcp] 启动 protocol=2026-07-28 hostApi=1.0 rootDir=<...>\tests\.tmp-mcp-r5-<pid>\ws allowWrite=true tools=13 audit=.chalk-audit/mcp-audit.jsonl
```

> 下方帧为真实响应的**节选**：省去重复的 `content[0].text`（与 `structuredContent` 等价的 JSON 文本）、超长 `requestState` 签名与部分资源枚举；`…` 表示省略。时间/requestState/nonce 每次运行都会变化，其余字段可复现。

## 2. 会话 A：默认只读

请求 `_meta` 固定为 `{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{},"io.modelcontextprotocol/clientInfo":{"name":"r5-6-session-driver","version":"1.0.0"}}`（下文简写 `_meta`）。

| # | 帧 | 请求 | 结果摘要 |
|---|---|---|---|
| 1 | `server/discover` | id=1 | `protocolVersion=2026-07-28`，`serverInfo={chalk-mcp,1.0.0}`，`capabilities={tools:{listChanged:false},resources:{subscribe:false,listChanged:false}}` |
| 2 | `tools/list` | id=2 | 恰好 9 个只读工具，无写工具 |
| 3 | `initialize`（兼容性探测） | id=3 | `-32601 Method not found`（`E_MCP_UNKNOWN_METHOD`） |
| 4 | `tools/list` + 版本 `2025-06-18` | id=4 | `-32602 UnsupportedProtocolVersionError`（`expected 2026-07-28, got 2025-06-18`） |
| 5 | `chalk_open` | id=5 | `ws_1` / `inst_1` / revision 0，系统 1.0 / 语言 0.9-r1，内容包 buy-item v1 |
| 6 | `chalk_validate` | id=6 | `valid=true`，静态表 1、存档表 2、规则 1、约束 2、操作 1、命令 1 |
| 7 | `chalk_list_objects`（`kinds=[table,save-table,operation,command]`） | id=7 | 5 个对象（Item / Player / Inventory / BuyItem / buy），`total=5` |
| 8 | `chalk_describe_object`（operation `BuyItem`） | id=8 | 参数 `player/item/quantity:Int`、`requiresRefs=[price,gold]`、效果 `set Player` + `add Inventory`、位置 `system.chalk:36:1` |
| 9 | `chalk_query`（Player 汇总） | id=9 | 列 `id:Int,gold:Int`，行 `[[1,50]]`，`rowCount=1`，`total=1`，`revision=0` |
| 10 | `chalk_dry_run` buy(1,1,**6**) | id=10 | `ok=false`，`code=UNAVAILABLE`，`failedStage=requires`，`failedGoal="gold >= (price * quantity)"`，`revision=0` |
| 11 | `chalk_dry_run` buy(1,1,**2**) | id=11 | `ok=true`，`available=true`，`bindings={gold:50,price:10}`，`wouldDrawRng=false`，`revision=0` |
| 12 | `chalk_impact`（Player） | id=12 | `affectedOperations=[BuyItem]`、`affectedCommands=[buy]`、`affectedConstraints=[NonNegativeGold]`，`revision=0` |
| 13 | `resources/list` | id=13 | 11 个资源：`summary`、`objects`、8 个 `object/{kind}/{name}`、`source/main` |
| 14 | `resources/read` `summary` | id=14 | `contents[0]` JSON 文本（`workspaceId/revision/systemFile/contentFile/modules/summary/contentTrust:"untrusted-data"`） |
| 15 | `resources/read` 路径穿越 `source/..%2F..%2Fetc%2Fpasswd` | id=15 | `-32602 E_MCP_RESOURCE_NOT_FOUND`（`reason="未知模块: ../../etc/passwd"`） |
| 16 | `tools/call execute_command`（只读模式） | id=16 | `-32602 Unknown tool: execute_command`（`E_MCP_UNKNOWN_TOOL`） |
| 17 | `chalk_workspace_list` | id=17 | `ws_1` 仍 revision 0（只读过程 revision 未变化） |

关键帧原文（节选）：

```json
// #1 server/discover（id=1）
{"jsonrpc":"2.0","id":1,"result":{"resultType":"complete","protocolVersion":"2026-07-28","serverInfo":{"name":"chalk-mcp","version":"1.0.0"},"capabilities":{"tools":{"listChanged":false},"resources":{"subscribe":false,"listChanged":false}}}}

// #2 tools/list（id=2，仅列名）
["chalk_validate","chalk_open","chalk_list_objects","chalk_describe_object","chalk_read_table","chalk_query","chalk_dry_run","chalk_impact","chalk_workspace_list"]

// #3 initialize（id=3）
{"jsonrpc":"2.0","id":3,"error":{"code":-32601,"message":"Method not found: initialize","data":{"code":"E_MCP_UNKNOWN_METHOD","method":"initialize"}}}

// #4 版本不匹配（id=4）
{"jsonrpc":"2.0","id":4,"error":{"code":-32602,"message":"UnsupportedProtocolVersionError: expected 2026-07-28, got 2025-06-18","data":{"expected":"2026-07-28","got":"2025-06-18"}}}

// #10 dry_run 不可用（id=10，structuredContent 节选）
{"ok":false,"kind":"unavailable","code":"UNAVAILABLE","message":"前置条件不满足","data":{"available":false,"status":"unavailable","failedStage":"requires","failedGoal":"gold >= (price * quantity)","wouldDrawRng":false},"revision":0,"workspaceId":"ws_1","phase":"command","apiVersion":"1.0","tool":"chalk_dry_run","contentTrust":"untrusted-data"}

// #15 资源路径穿越（id=15）
{"jsonrpc":"2.0","id":15,"error":{"code":-32602,"message":"Resource not found: chalk://workspace/ws_1/source/..%2F..%2Fetc%2Fpasswd","data":{"code":"E_MCP_RESOURCE_NOT_FOUND","uri":"chalk://workspace/ws_1/source/..%2F..%2Fetc%2Fpasswd","reason":"未知模块: ../../etc/passwd","hostCode":"E_ARG_TYPE"}}}

// #16 只读模式调用写工具（id=16）
{"jsonrpc":"2.0","id":16,"error":{"code":-32602,"message":"Unknown tool: execute_command","data":{"code":"E_MCP_UNKNOWN_TOOL","tool":"execute_command"}}}
```

## 3. 会话 B：`--enable-write` 受控写

启动 `node src/mcp/server.js --enable-write`，`_meta` 带 `clientCapabilities:{"elicitation":{"form":{}}}`（除“未声明能力”一帧用空能力）。

| # | 帧 | 关键参数 | 结果摘要 |
|---|---|---|---|
| 1 | `tools/list` | — | 13 个工具：9 只读 + `execute_command` / `save_snapshot` / `load_save` / `migrate_save` |
| 2 | `chalk_open` | `newInstance:true` | 新实例 `ws_1`，revision 0 |
| 3 | `execute_command` | 能力未声明 elicitation | `E_APPROVAL_REQUIRED`（`client_capability_missing`），未执行，审计 `approval_rejected` |
| 4 | `execute_command` 首调 | buy(1,1,2)、`expectedRevision:0`、`requestId:"r5-6-buy-1"` | `resultType:"input_required"`，`elicitation/create`（`requestId:"elicit_26b7ecbcc791"`）+ 签名 `requestState`；revision 仍 0 |
| 5 | 同参重试 | `decision:"decline"` | `E_APPROVAL_REQUIRED`（`reason:"declined"`），未执行，nonce 已消费 |
| 6 | `execute_command` 首调（新确认） | 同参 | 新的 `input_required`（`elicit_5cdf69830a29`、新 `requestState`） |
| 7 | 同参重试 | `decision:"accept"` | `ok=true`，`status:"committed"`，`revision 0 → 1`，diff：Inventory `added [[1,1,2]]`、Player `changed key [1] gold 50 → 30`，`rngDraws=[]`，`approvalId:"edbea64350560685"` |
| 8 | 重放 #7 的 `requestState` | 同上 | `E_APPROVAL_REQUIRED`（`reason:"nonce_used"`），未再执行，revision 仍 1 |
| 9 | `execute_command` 新 `requestId:"r5-6-buy-stale"` | `expectedRevision:0`（已过期） | `E_STALE_REVISION`（`expectedRevision:0, currentRevision:1`），不发放 `requestState`，审计 `denied` |
| 10 | `chalk_query` Player | — | `[[1,30]]`，revision 1 |
| 11 | `chalk_query` Inventory | — | `[[1,1,2]]`，revision 1 |
| 12 | `save_snapshot` 首调 | `savePath:"saves/mcp-session.save.json"`、`expectedRevision:1`、`requestId:"r5-6-save-1"` | `input_required`（`elicit_5336d7e28c2b`，“Confirm write: SAVE SNAPSHOT … overwrite=no”） |
| 13 | `save_snapshot` 重试 | `decision:"accept"` | `ok=true`，`saveId/savePath:"saves/mcp-session.save.json"`，`checksum:"fnv1a:189d41c4"`，`revision:1`，`formatVersion:1`；磁盘出现 `saves/mcp-session.save.json` |

关键帧原文（节选）：

```json
// #3 客户端未声明 elicitation（structuredContent 节选）
{"ok":false,"kind":"error","code":"E_APPROVAL_REQUIRED","message":"写工具需要客户端声明 elicitation 能力，当前客户端未声明，写操作未执行","data":{"reason":"client_capability_missing","tool":"execute_command"},"revision":0,"workspaceId":"ws_1","phase":"mcp","tool":"execute_command","contentTrust":"untrusted-data"}

// #4 首调 → input_required（result 节选，requestState 已截断）
{"jsonrpc":"2.0","id":4,"result":{"resultType":"input_required","inputRequests":[{"type":"elicitation/create","requestId":"elicit_26b7ecbcc791","mode":"form","message":"Confirm write: COMMAND buy at revision 0 (command=buy args={item=1, player=1, quantity=2}). dry-run available (operation=BuyItem, wouldDrawRng=false); state changes atomically only after approval.","requestedSchema":{"type":"object","properties":{"decision":{"type":"string","enum":["accept","decline"]}},"required":["decision"]}}],"requestState":"v1.<base64url payload>.<HMAC-SHA256 签名…>"}}

// #5 decline 重试（structuredContent 节选）
{"ok":false,"kind":"error","code":"E_APPROVAL_REQUIRED","message":"写操作未获用户确认: declined（写操作未执行）","data":{"reason":"declined","tool":"execute_command"},"revision":0,"workspaceId":"ws_1","phase":"mcp","tool":"execute_command","contentTrust":"untrusted-data"}

// #7 accept 重试 → 执行（structuredContent 节选）
{"ok":true,"kind":null,"code":null,"message":null,"data":{"result":{"status":"committed","diff":[{"table":"Inventory","added":[[1,1,2]],"removed":[],"changed":[]},{"table":"Player","added":[],"removed":[],"changed":[{"key":[1],"before":[1,1,50],"after":[1,1,30],"changes":[{"column":"gold","before":50,"after":30}]}]}],"rngDraws":[],"requestId":"r5-6-buy-1","command":"buy","operation":"BuyItem","revisionBefore":0,"revisionAfter":1},"approvalId":"edbea64350560685"},"revision":1,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0","tool":"execute_command","contentTrust":"untrusted-data","approvalId":"edbea64350560685"}

// #8 重放同一 requestState（structuredContent 节选）
{"ok":false,"kind":"error","code":"E_APPROVAL_REQUIRED","message":"写操作确认校验失败: nonce_used（写操作未执行）","data":{"reason":"nonce_used","tool":"execute_command"},"revision":1,"workspaceId":"ws_1","phase":"mcp","tool":"execute_command","contentTrust":"untrusted-data"}

// #9 过期 expectedRevision（structuredContent 节选）
{"ok":false,"kind":"error","code":"E_STALE_REVISION","message":"expectedRevision=0，当前 revision=1","data":{"expectedRevision":0,"currentRevision":1},"revision":1,"workspaceId":"ws_1","phase":"command","tool":"execute_command","contentTrust":"untrusted-data"}

// #13 save_snapshot accept（structuredContent 节选）
{"ok":true,"kind":null,"code":null,"message":null,"data":{"saveId":"saves/mcp-session.save.json","savePath":"saves/mcp-session.save.json","checksum":"fnv1a:189d41c4","revision":1,"formatVersion":1,"approvalId":"c75a526bf29fec56"},"revision":1,"workspaceId":"ws_1","phase":null,"apiVersion":"1.0","tool":"save_snapshot","contentTrust":"untrusted-data","approvalId":"c75a526bf29fec56"}
```

### 3.1 审计日志（`<ws>/.chalk-audit/mcp-audit.jsonl`，共 9 行）

| # | 时间（UTC） | action | tool | requestId | expectedRevision | revisionBefore→After | ok | code | approvalId |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 03:21:33.993 | `approval_rejected` | execute_command | r5-6-buy-1 | 0 | 0→0 | false | E_APPROVAL_REQUIRED | — |
| 2 | 03:21:33.995 | `approval_requested` | execute_command | r5-6-buy-1 | 0 | 0→0 | null | — | — |
| 3 | 03:21:33.996 | `declined` | execute_command | r5-6-buy-1 | 0 | 0→0 | false | E_APPROVAL_REQUIRED | `57a68022547d1738` |
| 4 | 03:21:33.997 | `approval_requested` | execute_command | r5-6-buy-1 | 0 | 0→0 | null | — | — |
| 5 | 03:21:33.999 | `executed` | execute_command | r5-6-buy-1 | 0 | 0→1 | true | — | `edbea64350560685` |
| 6 | 03:21:34.000 | `approval_rejected` | execute_command | r5-6-buy-1 | 0 | 1→1 | false | E_APPROVAL_REQUIRED | `edbea64350560685`（nonce_used） |
| 7 | 03:21:34.001 | `denied` | execute_command | r5-6-buy-stale | 0 | 1→1 | false | E_STALE_REVISION | — |
| 8 | 03:21:34.004 | `approval_requested` | save_snapshot | r5-6-save-1 | 1 | 1→1 | null | — | — |
| 9 | 03:21:34.006 | `executed` | save_snapshot | r5-6-save-1 | 1 | 1→1 | true | — | `c75a526bf29fec56` |

审计行完整字段示例（第 5 行）：

```json
{"time":"2026-12-27T03:21:33.999Z","action":"executed","tool":"execute_command","hostMethod":"command.execute","workspaceId":"ws_1","requestId":"r5-6-buy-1","expectedRevision":0,"revisionBefore":0,"revisionAfter":1,"argsDigest":"sha256:a87da3152cc8daa377d6dba200ffeca545a2a2fae2b6a11238207a1555e83ca3","nonceDigest":"edbea64350560685e95a992572ae8fe97cfa33063d60df2507b75959ecb53b5a","approvalId":"edbea64350560685","ok":true,"kind":null,"code":null}
```

## 4. §6.7 验收场景对照

| §6.7 场景 | 证据 | 结论 |
|---|---|---|
| 1 握手与发现：协议握手；工具/资源/提示词 schema | `server/discover`、`tools/list`（9/13 工具，含 `inputSchema` 与 `additionalProperties:false`）、`resources/list`（11 资源）；2026-07-28 无状态协议无 `initialize`/提示词概念（`initialize` → `-32601`，版本不符 → `-32602`） | 通过（按 2026-07-28 协议面） |
| 2 只读闭环：list_objects → describe → validate → query → dry_run → impact，revision 不变、无写工具 | 会话 A #5–#12、#17：全程 revision 0；`execute_command` 在只读模式 `E_MCP_UNKNOWN_TOOL`；dry-run 不可用 `gold >= (price * quantity)` 与可用绑定 `{gold:50,price:10}` 均与 Host 一致 | 通过 |
| 3 写审批：默认不可用；开启后逐次确认；未确认不执行；确认后返回 diff/随机/新 revision；`requestId` 重放 | 会话 B：能力缺失拒绝、`input_required`、`decline` 未执行、`accept` 后 `committed` + diff + revision 0→1、重放 `nonce_used`、过期 `E_STALE_REVISION`、审计 9 行 | 通过（协议/安全面；真实客户端面见 §5） |
| 4 安全：越界路径、未开放工具（shell/fs/network）、超大结果、恶意文件内容指令 | 路径穿越 → `E_MCP_RESOURCE_NOT_FOUND`；只读模式写工具 → `E_MCP_UNKNOWN_TOOL`；无 shell/fs/network 工具；超大结果/行/调用/求值上限由 `tests/mcp/run.js` 覆盖（`E_MCP_RESULT_TOO_LARGE`/`E_MCP_LIMIT_EXCEEDED`）；提示注入标注 `E_MCP_UNTRUSTED_CONTENT` 由 `tests/mcp/run.js` 覆盖 | 通过（自动化套件 + 本轮负例） |
| 5 真实客户端：≥1 个真实 AI 客户端完成「只读排查 → 草案 → 确认执行」并留日志 | **未完成**（§5） | 未完成 → LIM-09 登记，R6 `BL-35` 跟踪 |

`node tests/mcp/run.js` 复跑：`MCP-TESTS total=33 passed=33 failed=0`（只读 23：MCP-01…MCP-23；受控写 10：W01–W09、W99；见 `docs/archive/phase-reports/R4.md` 与 R5-4 全量回归）。

## 5. 真实第三方 AI 客户端：尝试记录与诚实边界

**结论：本轮未取得真实第三方 AI 客户端联调日志，不伪造。** 具体事实：

1. **客户端可得性检查（2026-12-27，本机）**：`which claude codex cursor cline windsurf` 均无结果；`%LOCALAPPDATA%\Programs` 未见 Claude Desktop / Cursor；VS Code 已安装扩展列表中无 MCP 客户端扩展（仅主题/工具类扩展）；本机装有 Trae CN，但未发现已配置、已登录且可交互驱动 MCP 的工具/模型会话，未修改其配置。
2. **协议兼容性事实**（本轮实测，见 §2 #3/#4）：CHALK MCP 按 ADR-0013 冻结为 **2026-07-28 无状态协议**，不实现 `initialize`（`-32601`），且写审批依赖 MRTR `input_required` + `elicitation/create` 与客户端 `clientCapabilities.elicitation` 声明。主流桌面/CLI 客户端当前按 `initialize` 握手与 2024-11-05/2025-06-18 等版本发起会话，**在协议层即无法完成握手**；即使强行接入，也无法完成 elicit 确认回路。
3. **因此 A18 的“真实客户端”一项按 LIM-09 如实登记为已知限制**：本轮以「真实 stdio 子进程 + 逐行 JSON-RPC 文本帧」的独立驱动（非进程内调用）覆盖协议/工具/审批/审计/负例全链路，并保留可复现记录；真实客户端联调所需的协议适配（如 `initialize` 兼容层/双协议）属于新需求，R5 功能冻结，登记至 `docs/archive/phase-reports/R6.md`（v0.2 backlog，条目 `BL-35`），不在 R5 修改协议。
4. **后续补测方法**（具备兼容客户端时，可直接套用）：
   - 启动 `CHALK_ROOT=<ws> node src/mcp/server.js --enable-write`，在客户端配置 `mcpServers.chalk`（见 [MCP-INTEGRATION.md](MCP-INTEGRATION.md) §8）；
   - 记录：①客户端/版本/协议版本；②`server/discover` 与 `tools/list` 响应；③只读排查帧（open/query/dry_run）；④AI 给出的修改草案文本；⑤`input_required` 与用户点击确认的截图/帧；⑥`executed` 结果与 `<ws>/.chalk-audit/mcp-audit.jsonl` 对应行；⑦若握手失败，保存客户端报错原文并追加到本节。

## 6. 复现方式

```bash
# 1) 准备夹具（复制示例即可，勿在原示例目录写入）
cp -r examples/buy-item /tmp/chalk-mcp-ws

# 2) 只读会话（手工逐行输入 JSON 帧，示例帧见 MCP-INTEGRATION.md §9）
CHALK_ROOT=/tmp/chalk-mcp-ws node src/mcp/server.js

# 3) 写模式会话（同目录；审计写到 /tmp/chalk-mcp-ws/.chalk-audit/mcp-audit.jsonl）
CHALK_ROOT=/tmp/chalk-mcp-ws node src/mcp/server.js --enable-write

# 4) 自动化协议/安全/审批套件
node tests/mcp/run.js     # 期望 MCP-TESTS total=33 passed=33 failed=0
```

> 本轮一次性驱动脚本 `tests/.tmp-mcp-session.js` 与临时夹具 `tests/.tmp-mcp-r5-<pid>/` 已按仓库清理规则删除，不随仓库发布；日志中的请求/响应帧、审计行与文件状态为删除前实测留存。

## 7. R5 严查后的协议复测（2026-12-27，勘误 E-11 / ADR-0019）

> §2–§3 保留 R5 交付时的原始逐帧记录（历史证据，不重写）；本节记录按官方 **MCP 2026-07-28** 规范修正后的实际响应。夹具与 §2/§3 相同（`examples/buy-item` 副本作 `CHALK_ROOT`），真实 stdio 子进程逐行收发。

| # | 请求要点 | E-11 之后实测响应（节选，字段逐字） |
|---|---|---|
| 1 | `server/discover`，`_meta` 带 `protocolVersion=2026-07-28` + `clientCapabilities:{}` | `result`：`{"resultType":"complete","supportedVersions":["2026-07-28"],"capabilities":{"tools":{"listChanged":false},"resources":{"subscribe":false,"listChanged":false}},"_meta":{"io.modelcontextprotocol/serverInfo":{"name":"chalk-mcp","version":"1.0.0"}},"instructions":"CHALK declarative game-rule service: …"}`（不再有顶层 `protocolVersion`/`serverInfo`） |
| 2 | `ping` 无 `_meta` | `error`：`{"code":-32602,"message":"Invalid params: 缺少必填协议元数据 _meta[io.modelcontextprotocol/protocolVersion, io.modelcontextprotocol/clientCapabilities]","data":{"code":"E_MCP_INVALID_PARAMS","missing":["io.modelcontextprotocol/protocolVersion","io.modelcontextprotocol/clientCapabilities"]}}` |
| 3 | `server/discover`，`protocolVersion=2025-11-25` | `error`：`{"code":-32022,"message":"Unsupported protocol version: 2025-11-25 (supported: 2026-07-28)","data":{"supported":["2026-07-28"],"requested":"2025-11-25"}}` |
| 4 | `initialize`（旧握手，带 `protocolVersion=2025-11-25`） | `error`：`{"code":-32601,"message":"Method not found: initialize. This server implements only the stateless MCP 2026-07-28 protocol (supported versions: 2026-07-28); the legacy initialize handshake is not implemented.","data":{"code":"E_MCP_UNKNOWN_METHOD","method":"initialize","supported":["2026-07-28"]}}` |
| 5 | `tools/list`，`_meta` 只带 `protocolVersion` 缺 `clientCapabilities` | `error`：`{"code":-32602,"message":"Invalid params: 缺少必填协议元数据 _meta[io.modelcontextprotocol/clientCapabilities]","data":{"code":"E_MCP_INVALID_PARAMS","missing":["io.modelcontextprotocol/clientCapabilities"]}}` |
| 6 | `tools/list`，`_meta` 带两项（`clientCapabilities:{}`） | `result`：`{"resultType":"complete","tools":[9 个只读工具…],"nextCursor":null}` |
| 7 | `--enable-write`：`chalk_open` 成功（`ws_1`、revision 0）后 `execute_command`，`clientCapabilities:{}`（未声明 elicitation） | `error`：`{"code":-32021,"message":"Server requires the elicitation capability for this request","data":{"requiredCapabilities":{"elicitation":{"form":{}}},"code":"E_APPROVAL_REQUIRED","reason":"client_capability_missing","tool":"execute_command"}}`；未发放 `requestState`、未执行、审计 `approval_rejected`（与 `tests/mcp/run.js :: MCP-W02` 断言一致） |
| 8 | 同 #7，`clientCapabilities` 声明 `{"elicitation":{"form":{}}}` | 正常 `result`：`{"resultType":"input_required","inputRequests":[…],"requestState":"v1.…"}`（首调确认流程不变，见 §3） |

复跑命令：

```bash
node tests/mcp/run.js          # MCP-TESTS total=33 passed=33 failed=0
node tests/conformance/run.js  # CONFORMANCE total=507 passed=507 failed=0（含 104 码注册表与 MCP 负例）
```

注意（环境相关）：`CHALK_ROOT` 需传 Windows 路径（Git Bash 下用 `cygpath -w` 或 `pwd -W`），否则 Node 会把 `/e/…` 解析成 `E:/e/…` 报 `fatal: CHALK_ROOT 不可用`。手工联调帧模板已同步更新到 [MCP-INTEGRATION.md](MCP-INTEGRATION.md) §9（每条命令都带完整 `_meta`）。

## 8. 2027-01-01 官方 2026-07-28 客户端 SDK 真实 stdio 联调（阶段 3 / S3-2）

> 性质：**新时点追加记录**；§1–§7 为 2026-12-27 历史快照，不改写。完整报告、日志与 SDK 安装信息见 `docs/0.2/data/mcp-interop/`（`README.md`、`interop.log`、`interop-report.json`、`sdk-install.json`），驱动脚本 `scripts/mcp-client-interop.mjs`。

| 项 | 值 |
|---|---|
| 日期 | 2027-01-01 |
| 环境 | Windows 10.0.19045；Node.js v22.23.4 |
| 客户端 | 官方 `@modelcontextprotocol/client@2.6.0`（官方 TypeScript SDK v2 稳定线，实现 MCP 2026-07-28；Apache-2.0；仓库外临时目录安装，仓库零依赖不变） |
| 连接方式 | `StdioClientTransport` 真实子进程 `node src/mcp/server.js`（写会话追加 `--enable-write`）；`versionNegotiation: { mode: { pin: '2026-07-28' } }` |
| 夹具 | `examples-v0.4/tictactoe`（`CHALK_ROOT` 指向示例目录；审计 JSONL 写示例目录下临时子目录并在退出时删除，示例未残留改动） |
| 结果 | `[interop] checks=19 failed=0 ok=true`，退出码 0 |

### 8.1 会话 A：只读（默认服务，客户端未声明 elicitation）

| 观测点 | 实测 |
|---|---|
| 协议代际 | `getProtocolEra() = modern`，协商版本 `2026-07-28`，`getServerVersion() = {name:"chalk-mcp",version:"0.1.0"}` |
| `server/discover` | `supportedVersions=["2026-07-28"]`、`ttlMs=3600000`、`cacheScope="public"`、`capabilities={tools,resources}`、`_meta["io.modelcontextprotocol/serverInfo"]={chalk-mcp,0.1.0}` |
| `tools/list` | 恰 9 个只读工具，`ttlMs=300000`、`cacheScope="public"`、无 `nextCursor` |
| 只读调用 | `chalk_validate`（`valid=true`）、`chalk_open`（`ws_1`，revision 0）、`chalk_read_table`（Cell 5 行）、`chalk_query`（`SELECT c.x AS x, c.y AS y, c.mark AS mark FROM Cell AS c ORDER BY c.x ASC, c.y ASC` → 5 行）、`chalk_dry_run`（`status="available"`、`wouldDrawRng=false`）、`chalk_impact`（9 个数据键）全部 `isError:false`、`ok:true`，且 `content[0].text === JSON.stringify(structuredContent)` |
| 资源 | `resources/list` 9 项（`ttlMs=0`、`cacheScope="private"`）；`resources/read` 首个资源 `chalk://workspace/ws_1/summary`，JSON 含 `contentTrust:"untrusted-data"`，同样带 `ttlMs=0`、`cacheScope="private"` |
| 业务错误 | `chalk_query`（`workspaceId:"ws_does_not_exist"`）未抛 JSON-RPC 错误，返回工具结果 `isError:true`、`ok:false`、`code="E_HOST_UNKNOWN_WORKSPACE"` |
| 未知工具 | `shell_exec` → 客户端抛 `ProtocolError`，`code=-32602`、`data.code="E_MCP_UNKNOWN_TOOL"`（协议级错误，非工具结果） |
| `ping` | 客户端 SDK 在 2026-07-28 代际直接拒绝发送：`SdkError(METHOD_NOT_SUPPORTED_BY_PROTOCOL_VERSION)`（与规范删除 `ping` 一致） |

### 8.2 会话 B：`--enable-write`（声明 `elicitation.form` + 注册 `elicitation/create` 处理器）

| 步 | 动作 | 实测 |
|---|---|---|
| 1 | `tools/list` | 13 个：9 只读 + `execute_command` / `save_snapshot` / `load_save` / `migrate_save` |
| 2 | `chalk_open` | `ws_1`，revision 0 |
| 3 | `execute_command`（`place` `{x:2,y:1,m:"O"}`、`expectedRevision:0`、`requestId:"interop-accept-1"`） | SDK 自动处理 MRTR：处理器收到 1 次 `elicitation/create`（`mode="form"`、`requestedSchema.required=["decision"]`、`enum=["accept","decline"]`）；返回 `{action:"accept",content:{decision:"accept"}}` 后 SDK 以新 JSON-RPC id 带 `requestState` + `inputResponses` 重试；工具结果 `isError:false`、`ok:true`、`status="committed"`、`revision 0→1`、Cell 5→6 行（含 `(2,1,"O")`）、附 `approvalId` |
| 4 | `execute_command`（`place` `{x:0,y:2,m:"O"}`、`expectedRevision:1`、`requestId:"interop-decline-1"`），处理器改回 `decline` | 工具结果 `isError:true`、`ok:false`、`code="E_APPROVAL_REQUIRED"`、`data.reason="declined"`、`revision=1`；Cell 仍 6 行（状态未变） |
| 5 | 审计 | 临时审计 JSONL 4 行（含审批通过与拒绝记录）；会话结束后随临时目录清理 |

### 8.3 会话 C：写模式但客户端未声明 elicitation

| 动作 | 实测 |
|---|---|
| `chalk_open` 后 `execute_command` | 服务端按协议要求返回 `-32021`；SDK 抛 `MissingRequiredClientCapabilityError`（`code=-32021`、`data.requiredCapabilities.elicitation.form`）；工作区 revision 仍 0、Cell 仍 5 行 |

### 8.4 复跑与边界

```bash
# 仓库外安装官方 SDK（临时目录；仓库不新增依赖）
npm install --prefix "$TEMP/chalk-mcp-interop" @modelcontextprotocol/client@2.6.0

# 仓库根目录复跑（输出报告；退出码 0 且末行 checks=19 failed=0 ok=true）
node scripts/mcp-client-interop.mjs --sdk "$TEMP/chalk-mcp-interop/node_modules" \
  --out docs/0.2/data/mcp-interop/interop-report.json
```

- **结论**：官方 2026-07-28 参考客户端 SDK 经真实 stdio 子进程完成「发现 → 只读排查 → 送审 → 确认/拒绝 → 未声明能力拒绝」全链路；客户端按协议自动附加 `_meta` 并自动完成 MRTR 重试，驱动脚本不手写协议帧。
- **边界（如实）**：这是官方**客户端库**（v2）的联调，审批由驱动注册的处理器模拟用户接受/拒绝，不是 Claude Desktop / Cursor / VS Code 等桌面 AI 宿主；这些宿主仍按 2024/2025 协议发 `initialize`，因本服务只实现 2026-07-28 无状态协议而无法直接握手（`NEXT-STEPS.md` 阶段 3 S3-4 待决策）。LIM-09 的只读工具缺口（`explainUnavailable`/`workspace.source`/存档只读族）不变。

## 9. 2027-01-01 legacy `initialize` 适配层实测（阶段 3 / S3-4，ADR-0033）

> 性质：**新时点追加记录**；§1–§8 保留不改（§8 中 `checks=19` 为 S3-2 时点快照；S3-4 扩展脚本后为 29 项）。默认关闭时 2026-07-28 行为不变；本节全部在 `--legacy-init`（或 `CHALK_MCP_LEGACY_INIT=1`）下取得。证据目录 `docs/0.2/data/mcp-legacy-init/`（`t63.txt`、`interop.log`、`interop-report.json`），完整报告另见 `docs/0.2/data/mcp-interop/interop-report.json`。

| 项 | 值 |
|---|---|
| 日期 | 2027-01-01 |
| 环境 | Windows 10.0.19045；Node.js v22.23.4 |
| 被测服务 | `node src/mcp/server.js --legacy-init`（写会话追加 `--enable-write`；`CHALK_ROOT` 指向 `examples-v0.4/tictactoe` 的临时副本） |
| 零依赖 raw 帧客户端 | `tests-v0.4/lib/mcp-stdio.js`（测试内极简 stdio 客户端）驱动 T-63 10 项 |
| 官方 SDK 客户端 | `@modelcontextprotocol/client@2.6.0`，`versionNegotiation: { mode: 'legacy' }`（会话 D/E/F）；pinned `2026-07-28`（会话 G） |
| 结果 | `tests-v0.4/t63-mcp-legacy-init.js` → `t63 total=10 passed=10 failed=0`；`tests-v0.4/run.js` → `suites=10 total=53 passed=53 failed=0`；`scripts/mcp-client-interop.mjs` → `[interop] checks=29 failed=0 ok=true` |

### 9.1 T-63 用例（raw 帧，`tests-v0.4/t63-mcp-legacy-init.js`）

| 用例 | 观测 |
|---|---|
| T-63-01 默认关闭 | 不带 `--legacy-init`：`initialize` → `-32601`（`data.supported:["2026-07-28"]`）；无 `_meta` 请求 → `-32602`（默认路径逐字段不变） |
| T-63-02 握手形状 | `initialize` 返回 `protocolVersion=2025-11-25`、`capabilities.tools/resources`、`serverInfo={chalk-mcp,0.1.0}`，无 `resultType`/`ttlMs`/`cacheScope`/`_meta`；重复 `initialize` → `-32600`（`reason:"already_initialized"`）；缺 `protocolVersion` → `-32602`（`field:"protocolVersion"`） |
| T-63-03 版本协商 | 请求 `2024-11-05` 原样回显 `2024-11-05`；请求未知 `2024-10-07` 回落 `2025-11-25` |
| T-63-04 legacy 只读 | 通知不回帧；`tools/list` 9 工具且无现代缓存字段；`ping` → `{}`；`chalk_open`/`chalk_query`（3 行）/资源读取正常；未知方法 `-32601`；无多余帧 |
| T-63-05 `2024-11-05` 结果形状 | 工具结果键仅 `content`、`isError`（裁剪 `structuredContent`/`resultType`/`ttlMs`/`cacheScope`；`content[0].text` 仍为完整 Host 信封 JSON） |
| T-63-06 写 accept | 13 工具；写工具 `description` 含 `Legacy session:`；服务端发 1 次 `elicitation/create`（`id` 匹配 `/^srv-\d+$/`、无 `mode`、`message="Confirm write: COMMAND place at revision 0"`、`requestedSchema.required=["decision"]`）；accept 后 `committed`、revision 0→1、`approvalId` 16 位 hex、Cell 5→6 行；审计 `approval_requested` + `executed` 同 `approvalId`（`before=0`/`after=1`） |
| T-63-07 decline（`2025-06-18`） | `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason:"declined"`；revision 仍 0、Cell 仍 5 行；审计 `approval_requested` → `declined` |
| T-63-08 未声明 elicitation | 服务端不发 `elicitation/create`（`serverRequests.length===0`）；`isError:true`、`data.reason:"client_capability_missing"`；审计 `approval_rejected` |
| T-63-09 超时 | `CHALK_MCP_APPROVAL_TTL_MS=400`，客户端不回复 → 约 ≥300 ms 后 `isError:true`、`data.reason:"timeout"`；审计 `approval_requested` → `approval_rejected` |
| T-63-10 双代际共存 | 同进程：现代 `server/discover` `ttlMs=3600000`、现代 `tools/list` `ttlMs=300000` + `resultType:"complete"`；legacy 握手后 legacy `tools/list` 无 `ttlMs`；再发现代 `tools/list` 仍 `ttlMs=300000` |

### 9.2 官方 SDK legacy 模式（`scripts/mcp-client-interop.mjs` 会话 D–G）

| 会话 | 客户端配置 | 实测 |
|---|---|---|
| D `legacyRead` | `versionNegotiation:{mode:'legacy'}`，`--legacy-init`，未声明 elicitation | `getProtocolEra()=legacy`；协商 `2025-11-25`；`tools/list` 9 工具；`chalk_open` + `chalk_query` 5 行；资源与 `ping` 可用（`ping → {}`） |
| E `legacyWrite` | 同 D + `capabilities:{elicitation:{form:{}}}` + `elicitation/create` 处理器，`--enable-write --legacy-init` | 13 工具；`execute_command` 触发服务端 `elicitation/create`（无 `mode`）；accept → `committed`、revision 0→1、Cell 6 行；再调 decline → `isError:true`、`E_APPROVAL_REQUIRED`/`declined`；审计 JSONL 含 `approval_requested`/`executed`/`declined` |
| F `legacyNoCap` | `versionNegotiation:{mode:'legacy'}`，`--enable-write --legacy-init`，不声明 elicitation | `execute_command` → `isError:true`、`E_APPROVAL_REQUIRED`、`client_capability_missing`；revision 仍 0、Cell 5 行 |
| G `modernOnLegacyInit` | pinned `2026-07-28`，连 `--legacy-init` 服务器 | 仍为 `modern`、`2026-07-28`、`tools/list` 9 工具且 `ttlMs=300000`（现代客户端不受影响） |

### 9.3 复跑

```bash
node tests-v0.4/t63-mcp-legacy-init.js          # 期望 t63 total=10 passed=10 failed=0
node tests-v0.4/run.js                          # 期望 suites=10 total=53 passed=53 failed=0
node scripts/mcp-client-interop.mjs --sdk "$TEMP/chalk-mcp-interop/node_modules" \
  --out docs/0.2/data/mcp-interop/interop-report.json   # 期望 [interop] checks=29 failed=0 ok=true
```

- **边界（如实）**：验证对象是官方客户端 SDK 的 legacy 模式（2025-11-25 为主；raw 帧覆盖 2024-11-05 / 2025-06-18 / 2025-03-26 握手）与自建 raw 帧；**未取得桌面 AI 宿主应用（Claude Desktop / Cursor / VS Code 等）实测**，宿主会话人工验收属 `NEXT-STEPS.md` S3-5。LIM-09 只读工具缺口不变；0 新错误码 / 保留字 / Host 方法 / 信封字段。
