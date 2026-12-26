# ADR-0018：R4 MCP 受控写与 Workbench 写模式门禁

- 状态：Accepted（R4 阶段决策，2026-12-27）
- 相关：ADR-0012（D12 默认只读+受控写逐次确认）、ADR-0013（stdio / 2026-07-28）、ADR-0017、`docs/spec/CHALK-R4-SUBSET.md` §7–§8

## 问题

R4 要求 MCP 提供受控写（`execute_command`、`save_snapshot`、`load_save`、`migrate_save`）且安全可控；Workbench MVP 需要命令执行与存档写入，但 R3 只读外壳的契约与 24 项 E2E 不得回归。需要确定：开启方式、确认协议、审计/限额、以及 Workbench 如何默认只读而显式可写。

## 选项

- MCP 确认协议：
  - A1：简单 `confirm:true` 布尔参数。风险：AI 可自行填 true，等于静默放行，不满足「逐次用户确认」。
  - A2：MCP 2026-07-28 MRTR `InputRequiredResult` + `elicitation/create`，服务端 HMAC 完整性保护 `requestState` + 一次性 nonce，客户端回传 `inputResponses` 才执行。符合文档 12 §6.2 与 fixtures。
- Workbench 写模式：
  - B1：默认改为可写。风险：违背 R3 只读外壳与既有 E2E/verify-r3 口径。
  - B2：默认只读不变；`--enable-write` / `{enableWrite:true}` 显式开启写白名单；写调用还需 `confirm:true`（HTTP 壳层防误触），剥离后转发 Host。

## 决定

采用 **MCP A2 + Workbench B2**：

1. MCP 写工具默认不注册；`--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1` 重启生效后追加 4 个写工具（只读 9 个不变）。
2. 写工具每次调用必须走 `elicitation/create` 流程：服务端先校验+dry-run/预览，不执行；返回 `resultType:"input_required"` + `requestState`（HMAC-SHA256，payload 含 tool/arguments 摘要/workspaceId/expectedRevision/requestId/一次性 nonce/过期时间）；客户端回传相同 arguments + `requestState` + `inputResponses`（`action:'accept'` 且 `content.decision:'accept'`）且 `_meta` 声明 `elicitation` 能力，服务端验证签名/TTL/参数一致/未消费 nonce 后才执行；未声明能力返回 `E_APPROVAL_REQUIRED`，不发送 elicitation。
3. 写工具审计：`CHALK_MCP_AUDIT`（默认 `.chalk-audit/mcp-audit.jsonl`，必须在工作区根内）JSONL 追加；记录时间/工具/方法/参数摘要/revision/requestId/nonce 摘要/approvalId/结果码，不含整份存档或完整参数明文；审计失败拒绝执行（`E_MCP_AUDIT_FAILED`）。
4. 限额（可通过环境变量配置）：单行 1MiB、调用 500 次/会话、结果 1MiB、eval 预算上限 200000（钳制）；资源 64KiB；超限返回 `E_MCP_LIMIT_EXCEEDED` / `E_MCP_RESULT_TOO_LARGE`；确定性步数预算替代墙钟超时。
5. 提示注入：工具结果/资源标注 `contentTrust:'untrusted-data'`，命中疑似注入模式追加 `E_MCP_UNTRUSTED_CONTENT` 警告（不改变工具语义、不执行内容内指令）。
6. 协议版本：`_meta['io.modelcontextprotocol/protocolVersion']` 存在且非 `2026-07-28` → JSON-RPC `-32602`（含 `UnsupportedProtocolVersionError`）。
7. Workbench：默认只读（R3 白名单 11 项 + R4 只读新增 5 项 = 16 项）；`WRITE_METHODS`（4 项）仅在 `enableWrite` 时进入白名单，且写调用必须 `confirm===true`（否则 403 `E_WB_CONFIRM_REQUIRED`，不触达 Host）；前端确认对话框显式展示 dry-run 摘要与当前 revision。
8. MCP HTTP 传输仍为可选项，R4 不实现（偏差登记）。

## 理由

- A2 是唯一能防止 AI 自确认的机制，且与 2026-07-28 规范、仓库内 mock fixtures 一致；无状态服务下 HMAC `requestState` + 一次性 nonce + TTL 可在不引入会话状态的前提下防篡改/重放/过期。
- B2 保持 R3 只读 E2E 与 verify-r3 口径，同时让 A17 七步旅程可通过显式开关完成。

## 代价与风险

- 真实 MCP 客户端对 `elicitation` 的支持需 R5 联调验证（R4 以协议级测试与 fixtures 对齐）。
- 无头浏览器不可用：Workbench UI 以 HTTP 级七步旅程 + 静态 DOM 契约检查验证，真实浏览器手测作为 R5 手册/联调内容（偏差登记）。
- 服务端保存的 nonce 表为内存结构，进程重启失效旧审批（安全默认）。

## 验证方式

- `tests/mcp/run.js`：默认只读 9 工具；开启写后 13 工具；elicitation 流程（未声明能力拒绝、accept 执行、decline 拒绝、篡改 state/参数/revision/过期/nonce 重放均拒且无副作用）；审计字段；限额；注入标注；协议版本错误。
- `tests/workbench/e2e.js`：默认只读回归；`enableWrite` 七步旅程（dry-run/确认执行/过期拒绝/证明/影响/存档校验/迁移预览+执行/重放/无确认 403）。
- `tests/consistency/run.js` 三端一致。
