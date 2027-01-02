# ADR-0033：MCP legacy `initialize` 适配层（阶段 3 / S3-4）

> 状态：**Accepted**（2027-01-01，项目方指示「S3-4 先做，把 initialize 适配层也一起做了」）
> 日期：2027-01-01
> 关联：ADR-0013（协议锁定 2026-07-28 无状态）、ADR-0019 / ADR-0031（2026-07-28 协议合规）、ADR-0032（第二轮整改，其中「本轮不做 `initialize` 适配层」一项由本 ADR 取代）、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md` §9、`docs/0.2/data/mcp-legacy-init/`、`docs/0.2/data/mcp-interop/`

## 问题

CHALK MCP 服务端按 ADR-0013 实现 **MCP 2026-07-28 无状态协议**：不实现 `initialize`（默认 `-32601`），每个请求必须带 `protocolVersion` + `clientCapabilities` 的 `_meta`。主流桌面/CLI 客户端（Claude Desktop、Cursor、VS Code MCP 等）仍按 2024/2025 协议发 `initialize` 握手，因此默认无法握手；写工具的逐次确认依赖 2026-07-28 的 MRTR（`resultType:"input_required"` + `requestState`/`inputResponses`），legacy 客户端不认识该形状。

阶段 3 的 S3-4 原为「是否做 `initialize` 适配层」的待决策项（ADR-0032 采纳「本轮不做」）。项目方 2027-01-01 指示：**S3-4 先做，适配层一并落地**。

## 选项

| 选项 | 说明 | 取舍 |
|---|---|---|
| A. 默认改为 `initialize` 握手 | 服务端主协议切到 2025-era | 违反 ADR-0013/ADR-0031，破坏已实测的 2026-07-28 合规面与默认 `tests/mcp/run.js` 33/33 断言；否决 |
| **B. 显式 opt-in 的双代际适配层** | 默认仍是 2026-07-28 无状态；`--legacy-init`（或 `CHALK_MCP_LEGACY_INIT=1`）时**额外**接受 legacy `initialize` 并只对 legacy 会话裁剪结果形状 | **采用**：默认行为与红线零变化，现代客户端不受影响，legacy 客户端可握手并完成只读 + 受控写 |
| C. 不做（维持 ADR-0032 原决定） | 桌面宿主始终无法握手 | 与项目方新指示不符；否决 |

## 决定

1. **D1 启用方式**：仅 `--legacy-init` 或 `CHALK_MCP_LEGACY_INIT=1` 时启用；缺省关闭。关闭时 `initialize` 仍为 `-32601`（`data.supported:["2026-07-28"]`、`data.code:"E_MCP_UNKNOWN_METHOD"`），缺 `_meta` 仍 `-32602`，2026-07-28 响应形状逐字段不变。
2. **D2 握手与版本协商**：`--legacy-init` 下 `initialize` 处理一次（单 stdio 连接）：
   - 校验 `params.protocolVersion`（字符串必填）、`capabilities` / `clientInfo`（可选对象）；非法 → `-32602 E_MCP_INVALID_PARAMS`；重复 `initialize` → `-32600 E_MCP_INVALID_REQUEST`（`reason:"already_initialized"`）。
   - 支持版本列表 `LEGACY_PROTOCOL_VERSIONS = ["2025-11-25","2025-06-18","2025-03-26","2024-11-05"]`（新→旧）；客户端请求其中之一则原样协商，否则按 legacy 规范回落到本列表最新版本 `2025-11-25`。
   - 结果形状：`{ protocolVersion, capabilities:{tools:{listChanged:false}, resources:{subscribe:false,listChanged:false}}, serverInfo:{chalk-mcp,0.1.0}, instructions }`；不带 `resultType` / `ttlMs` / `cacheScope` / `_meta`。
3. **D3 legacy 会话请求**：已 legacy 握手、且请求未携带 2026-07-28 `_meta.protocolVersion` 的请求走 legacy 路径，无需现代 `_meta`：
   - `tools/list`（只读 9 / 写模式 13；写工具 `description` 追加「Legacy session: … elicitation/create …」说明）、`tools/call`、`resources/list`、`resources/read`：复用现代处理器后**裁剪** `resultType` / `ttlMs` / `cacheScope`；`2025-06-18` 之前（`2025-03-26`、`2024-11-05`）再裁剪 `structuredContent`（`content[0].text` 仍为完整 Host 信封 JSON）。
   - legacy `ping` 返回 `{}`（2026-07-28 已删除 `ping`；仅在 legacy 会话内恢复）。
   - 其它方法 → `-32601 E_MCP_UNKNOWN_METHOD`；通知仍不回帧。
4. **D4 legacy 受控写（逐次确认不弱化）**：写工具仅 `--enable-write` 时注册（同现代路径），每次写调用：
   - 复用 `precheckWrite`（Host 前置摘要 / dry-run / revision / 审计 `approval_requested`）。
   - 客户端在 `initialize` 的 `capabilities.elicitation` 声明了能力时：服务端在 `tools/call` 期间发 **2025-era 服务端→客户端请求** `elicitation/create`（`id = "srv-N"`，`params = { message, requestedSchema:{ decision ∈ {accept,decline} } }`，**不带** 2026-07-28 的 `mode` 字段），等待响应（上限 `CHALK_MCP_APPROVAL_TTL_MS`，默认 120 s；连接关闭按超时处理）；仅 `action:"accept"` 且 `content.decision:"accept"` 且未超时/未过期才执行 Host 写方法，并写审计 `executed`（`approvalId` 与 `nonceDigest` 语义同现代 MRTR：`approvalId = sha256(nonce)[:16]`，一次性 nonce）。
   - `decline` / `cancel` / 超时 / 客户端错误 / 不匹配 → 工具结果 `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason ∈ {declined,cancelled,timeout,elicitation_error,response_mismatch,expired}`；审计 `declined` 或 `approval_rejected`；状态不变。
   - 未声明 `capabilities.elicitation` → 不发请求，工具结果 `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason:"client_capability_missing"`（legacy 协议面没有 `-32021`，不套用 MRTR 形状）；审计 `approval_rejected`；状态不变。
   - 非 `--enable-write` 时写工具不注册（`-32602 E_MCP_UNKNOWN_TOOL`），与只读模式一致。
5. **D5 双代际共存**：同一 `--legacy-init` 进程内，带 2026-07-28 `_meta.protocolVersion` 的请求仍走现代路径（`server/discover`、`ttlMs`/`cacheScope`、`resultType`、MRTR 写流程）；legacy 握手只影响未带现代版本元数据的请求。现代客户端（pinned `2026-07-28` 或 `server/discover` 探测）不受 `--legacy-init` 影响。
6. **D6 红线与边界**：0 新错误码（104 行；复用 `E_MCP_*` 与 `E_APPROVAL_REQUIRED`，`data.reason` 为既有枚举扩展的字符串字段而非新码）、0 新保留字、0 新 Host 方法（21）、13 字段信封不变；0 第三方依赖（SDK 仍装在仓库外）；写审批的逐次确认、审计、fail-closed、提示注入标注均不弱化；`tests/mcp/run.js` 33/33 与 `tests/conformance` 514/514 等既有断言零改动。
7. **D7 未做/边界**：本轮验证的是官方客户端 SDK（v2）的 legacy 模式（2025-11-25 为主，raw 帧覆盖 2024-11-05 / 2025-06-18 / 2025-03-26 握手），**未取得桌面 AI 宿主应用实测**（Claude Desktop / Cursor / VS Code 等）：适配层使其具备 `initialize` 握手与 elicitation 确认的条件，但宿主会话仍需人工验收（S3-5 发布材料）；LIM-09 只读工具缺口（`explainUnavailable` / `workspace.source` 工具 / 存档只读族）不变。

## 理由

- 默认关闭保证已合规的 2026-07-28 面与全部冻结断言零回归；opt-in 适配层是「加兼容」而非「换协议」，符合 ADR-0013/ADR-0031。
- 写路径不采用「legacy 会话免审批」或「legacy 只读」两种极端：前者破坏红线，后者让适配层只读半残；服务端发起 `elicitation/create` 是 2025-06-18+ 规范内能力，且审批语义（前置摘要、一次性 nonce、audit、状态不变）可与 MRTR 对齐。

## 代价与风险

- legacy 会话是**有状态**的（`legacySession` 单连接一次握手；`sendRequest` 等待客户端响应），与现代无状态路径并存；实现上必须保证现代路径不依赖会话状态（已用双代际用例验证）。
- 2025-03-26 / 2024-11-05 无 elicitation 能力，写工具在这些版本下必然拒绝（返回 `client_capability_missing`），这是规范限制而非缺陷。
- 桌面 AI 宿主各自对 2025-era 细节（`ping`、`resources` 能力、elicitation 显示）实现不一，仍需在 S3-5 用真实宿主验收；`serverInfo.version` 仍为历史值 `0.1.0`（与现代 `server/discover` 的 `serverInfo` 一致，未改）。

## 验证方式

```bash
node tests/v0.4/t63-mcp-legacy-init.js          # 期望 t63 total=10 passed=10 failed=0
node tests/v0.4/run.js                          # 期望 suites=10 total=53 passed=53 failed=0
CHALK_LANG=0.1 node tests/mcp/run.js            # 默认路径不变：MCP-TESTS total=33 passed=33 failed=0
node scripts/mcp-client-interop.mjs --sdk <仓库外 node_modules>   # 期望 [interop] checks=29 failed=0 ok=true
```

实测（2027-01-01）：T-63 10/10；0.4 套件 53/53；`tests/mcp` 33/33；官方 SDK 联调 29/29（现代 19 + legacy 10）；证据 `docs/0.2/data/mcp-legacy-init/` 与 `docs/0.2/data/mcp-interop/`；会话记录 `docs/MCP-SESSION-LOG.md` §8（现代）/ §9（legacy）。

## 变更影响

`src/mcp/server.js`（`--legacy-init` / `CHALK_MCP_LEGACY_INIT`、`LEGACY_PROTOCOL_VERSIONS`、`legacyResultShape`、`handleLegacyInitialize`、`handleLegacyWriteToolCall`、`handleLegacyRequest`、主循环服务器请求通道）、`tests/v0.4/t63-mcp-legacy-init.js`、`tests/v0.4/lib/mcp-stdio.js`、`tests/v0.4/run.js`（支持异步套件）、`scripts/mcp-client-interop.mjs`（legacy 会话 D–G，检查 19 → 29）、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md` §9、`docs/spec/CHALK-SPEC-v0.4.md` A.17-07、`docs/RELEASE-NOTES-v0.4.md`、`docs/VERSIONING.md` §16、`NEXT-STEPS.md` S3-4、`docs/adr/README.md`、`docs/0.2/data/mcp-legacy-init/`、`docs/0.2/data/mcp-interop/`。`tests/mcp/run.js`、`tests/conformance` 等既有套件断言未改。
