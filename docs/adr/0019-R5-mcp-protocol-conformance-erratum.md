# ADR-0019：R5 严查修正 — MCP 2026-07-28 协议一致性（勘误 E-11）

> 状态：**Accepted**（2026-12-27 提出为 Proposed；2027-01-01 项目方要求完成 MCP 合规修复时确认，并由 [ADR-0031](0031-mcp-2026-07-28-conformance-round2.md) 补充 MRTR 映射、缓存字段、`ping` 删除与工具错误语义）
> 日期：2026-12-27
> 关联：`docs/spec/CHALK-SPEC-v0.1.md` MCP-01/MCP-07/MCP-12 与勘误 E-11、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md` §6、`docs/archive/phase-reports/R6.md` BL-35

## 问题

R5 交付的 MCP 服务端（`src/mcp/server.js`）在以下四处与官方 **MCP 2026-07-28** 规范不一致，真实客户端/规范测试会直接踩到：

1. `server/discover` 返回旧式 `{ protocolVersion, serverInfo }` 顶层字段，而不是规范 `DiscoverResult`（`resultType:"complete"`、`supportedVersions[]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`、`instructions`）。
2. 规范要求每个请求 `params._meta` 必须带 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`，缺任一应 `-32602`；原实现把缺省 `_meta` 当作“按 2026-07-28 兼容”，静默放行。
3. 版本不支持应返回 `-32022 UnsupportedProtocolVersionError`（`data:{supported, requested}`）；原实现返回 `-32602` 且 `data:{expected, got}`。
4. 写工具在客户端未声明 elicitation 能力时应返回 `-32021 MissingRequiredClientCapabilityError`（`data:{requiredCapabilities}`）；原实现以 `E_APPROVAL_REQUIRED` 普通错误信封返回。
5. 仅支持 modern 协议的服务器拒绝 `initialize` 时应 `-32601` 并在错误中列出支持的版本（旧客户端唯一诊断线索）；原实现只在 message 里写方法名。

## 选项

- **A（采用）**：按官方 2026-07-28 规范修正实现，并同步条款文字与勘误表；测试与错误码矩阵同步收紧。
- **B**：保持原实现，把差异登记为“已知偏差”等 R6 BL-35 适配层再处理。
- **C**：回退到 `initialize` 握手以兼容旧客户端（违反 ADR-0013 锁定 2026-07-28 无状态协议的决定）。

## 决定

采用 **A**。这是对**外部规范一致性缺陷**的修正，不新增语言/API 能力，不改 Host API、不改工具清单：

- `server/discover` 返回 `DiscoverResult`（`resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`、`instructions`）。
- `handleRequest` 入口统一校验 `params._meta`：缺 `protocolVersion` 或 `clientCapabilities` → `-32602`（`data.code:"E_MCP_INVALID_PARAMS"`、`data.missing[]`）；`clientCapabilities` 非对象 → `-32602`（`data.reason:"invalid_type"`）。
- 版本不符 → `-32022`，`data:{supported:["2026-07-28"], requested}`。
- `initialize` → `-32601`，`data:{code:"E_MCP_UNKNOWN_METHOD", method:"initialize", supported:["2026-07-28"]}`，message 含支持版本。
- 未声明 elicitation 能力的写调用 → `-32021`，`data:{requiredCapabilities:{elicitation:{form:{}}}, code:"E_APPROVAL_REQUIRED", reason:"client_capability_missing", tool}`；审计行语义不变。
- 断言更新：`tests/mcp/run.js`（MCP-01 / MCP-18 / MCP-W02 / MCP-W09），`tests/conformance/error-codes.js` 的 MCP 负例补齐合法 `_meta`。
- 规范同步：MCP-01 / MCP-07 / MCP-12 条款改写 + 勘误 E-11；`docs/MCP-INTEGRATION.md`、`docs/spec/CHALK-R4-SUBSET.md` §7 同步；`docs/MCP-SESSION-LOG.md` 保留历史实测，新增 §6 复测记录。

## 理由

- 官方规范是协议面外部唯一权威；`docs/spec/CHALK-SPEC-v0.1.md` 声称“协议版本 2026-07-28”，就应满足该版本的 MUST 行为。
- 冻结政策允许“勘误级澄清”，但本次改变了可观察行为（缺省 `_meta` 从放行变为 `-32602`、错误码 `-32602`→`-32022`/`-32021`）。因当时 0.1 尚未定稿（原称 v0.1 候选发布），按“发布前缺陷修正 + 勘误登记 + ADR 备案”处理，不在 0.1 冻结前制造行为分叉。（2026-12-28：0.1 定为开发基线，非正式发布；见 `docs/VERSIONING.md`。）

## 代价与风险

- 不携带 `protocolVersion`/`clientCapabilities` 的旧调用方会从“静默兼容”变为收到 `-32602`；`docs/MCP-INTEGRATION.md` §3/§9/§10 已给出正确帧示例与排查表。
- 没有引入新依赖、新工具、新错误码注册项；不触碰 Host API 与冻结语言层。
- 真实第三方客户端联调仍未完成（LIM-09 / BL-35 不变）。

## 验证方式

```bash
node tests/mcp/run.js              # 期望 MCP-TESTS total=33 passed=33 failed=0
node tests/conformance/run.js      # 期望 CONFORMANCE total=507 passed=507 failed=0
node tests/consistency/run.js      # 期望 CONSISTENCY total=18 passed=18 failed=0
```

## 变更影响

`src/mcp/server.js`、`tests/mcp/run.js`、`tests/conformance/error-codes.js`、`docs/spec/CHALK-SPEC-v0.1.md`（MCP-01/07/12 + E-11 + 互查表证据）、`docs/spec/CHALK-R4-SUBSET.md` §7、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md` §6、`docs/adr/README.md`、本 ADR。
