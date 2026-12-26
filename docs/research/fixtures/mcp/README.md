# MCP mock fixtures（R0-12 示意样例）

> 状态：R0 示意夹具（2026-12-27）；**不是**官方 schema 验证结果，也不是可运行服务器输出。
> 用途：固定文档 12 中 `server/discover`、`tools/call`、错误、MRTR `input_required`/elicitation 重试的**字段形状与三端一致性样例**，供 R4 实现时对照与改写为自动化测试。
> 限制：字段名/位置（如 `requestState`、`inputResponses` 在 `params` 中的位置）以 MCP 2026-07-28 官方 schema 与真实宿主联调为准；本目录 JSON 未经过官方 schema 校验，`requestState` 为占位字符串，不含真实 HMAC 签名。

文件对应关系：

- `server-discover.request.json` / `server-discover.result.json`
- `tools-list.result.json`（只读/受控写分组）
- `read-table.tools-call.request.json` / `read-table.tools-call.result.json`
- `query.tools-call.request.json` / `query.tools-call.result.json`
- `execute-command.input-required.json` / `execute-command.retry.request.json` / `execute-command.result.json`
- `error-stale-revision.result.json`
- `error-unknown-tool.json`
