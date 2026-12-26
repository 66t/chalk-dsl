# ADR-0013（D13）：MCP 传输与协议版本

- 状态：Accepted（项目方确认：2026-12-27；官方版本已核实）
- 相关：企划书 §3.6 D13；文档 8 §6、文档 12 §2

## 问题
MCP Server 采用什么传输与协议修订版本？

## 选项
- 传输：A. stdio 优先、HTTP 可选；B. 仅 HTTP；C. 仅 stdio。
- 版本：在官方 `modelcontextprotocol.io` 规范页核实后锁定。

## 决定（项目方确认：2026-12-27）
- 传输：**A**，v1.0 Must 为 stdio，Streamable HTTP 为 Should/可选后置。
- 协议：**锁定 2026-07-28**（`specification/latest` 当前显示的最新稳定修订）。
- legacy（2025-06-18/2025-11-25）兼容为 Should：仅在有真实宿主需求时，按官方 `server/discover` 探测实现 dual-era；R3 MVP 不默认实现。

## 核实记录（2026-12-26，官方来源）
- 【事实】`https://modelcontextprotocol.io/specification/latest` 显示 **Version 2026-07-28 (latest)**。
- 【事实】官方 `https://modelcontextprotocol.io/specification/2026-07-28/changelog` 列明相对 `2025-11-25` 的变更：移除 `initialize` 握手与协议级会话，改为每请求 `_meta` 携带协议版本/能力；服务器 MUST 实现 `server/discover`；结果必须带 `resultType`；引入 MRTR。
- 【事实】官方 `https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio`：stdio 为客户端启动子进程，stdin/stdout 按行分隔 JSON-RPC，消息不得内含换行；stderr 可写日志；服务器不得向 stdout 写非 MCP 消息。
- 【事实】官方 `https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning`：2025-11-25 及更早为 legacy（`initialize` 握手）；dual-era 可同时支持；stdio 用 `server/discover` 探测。
- 【事实】官方 `https://modelcontextprotocol.io/specification/latest` 可访问；2025-06-18 规范页仍可访问；`schema/2025-11-25/schema.json` 可从官方 GitHub 仓库获取。

## 理由
- 锁定当前官方最新修订可避免按已弃用的握手模型实现；
- 2026-07-28 无状态模型与本项目用显式 `workspaceId` 句柄访问 Host API 的方式天然一致；
- stdio 无本地端口攻击面，适合本地优先工具；HTTP 后置降低首版安全面。

## 代价与风险
- 若目标用户的 MCP 宿主只支持 legacy 握手，需要 dual-era 兼容层；按官方文档用 `server/discover` 探测并在后续阶段实现；
- 2026-07-28 的工具结果 `resultType`、MRTR、`server/discover` 与旧版差异大，R3/R4 必须做真实宿主联调；
- 协议更新可能带来工具定义/确认机制变化，需要版本兼容测试。

## 验证
- 使用官方 schema 校验工具 `inputSchema`/`outputSchema`；
- 用测试宿主验证 `server/discover`、每请求 `_meta`、版本不匹配错误、`resultType`；
- 与至少一个支持 2026-07-28 的 MCP 客户端联调并记录；
- 官方版本核实记录（日期+URL，已记入上文）。

## 未完成项
- 尚未做真实 MCP 客户端联调（R3/R4 计划）；
- 双年代兼容尚未实现（按需）。
