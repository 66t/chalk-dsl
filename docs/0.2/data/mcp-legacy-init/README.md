# MCP legacy `initialize` 适配层证据（2027-01-01，阶段 3 / S3-4）

> 性质：**新时点证据目录**（只增不改）。对应 `NEXT-STEPS.md` 阶段 3 的 S3-4「旧客户端 `initialize` 适配层」与 [ADR-0033](../../../adr/0033-mcp-legacy-initialize-adapter.md)（Accepted 2027-01-01）；不修改历史证据（`docs/0.2/data/mcp-interop/` 为 S3-2 时点目录，本轮同步其报告为 29 项，见该目录 README）。
> 口径：仍是「0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）」；非 1.0。**默认协议仍为 MCP 2026-07-28 无状态协议**（ADR-0013/ADR-0031）；legacy 适配层是显式 opt-in（`--legacy-init` 或 `CHALK_MCP_LEGACY_INIT=1`），关闭时行为逐字段不变。

## 实现与边界

| 项 | 值 |
|---|---|
| 实现 | `src/mcp/server.js`：`LEGACY_PROTOCOL_VERSIONS=["2025-11-25","2025-06-18","2025-03-26","2024-11-05"]`、`legacyResultShape`、`handleLegacyInitialize`、`handleLegacyWriteToolCall`、`handleLegacyRequest`，以及 stdio 服务器→客户端请求通道（`sendRequest`，`id="srv-N"`，超时按 `CHALK_MCP_APPROVAL_TTL_MS`） |
| 规范 | `docs/spec/CHALK-SPEC-v0.4.md` 卷 A **A.17-07**（opt-in；仅卷 A，卷 B 未改） |
| 默认关闭 | `initialize` 仍 `-32601`（`data.supported:["2026-07-28"]`），缺 `_meta` 仍 `-32602`；`tests/mcp/run.js` 33/33、`tests/conformance` 514/514 零改动 |
| 握手 | 支持版本原样协商，未知版本回落 `2025-11-25`；重复 `initialize` → `-32600`（`reason:"already_initialized"`）；`protocolVersion` 缺失/非字符串 → `-32602` |
| legacy 会话 | 未携带现代 `_meta.protocolVersion` 的请求免 `_meta`；`resultType`/`ttlMs`/`cacheScope` 裁剪；`2025-03-26`/`2024-11-05` 再裁剪 `structuredContent`（`content[0].text` 仍为完整 Host 信封 JSON）；`ping` → `{}` |
| legacy 写审批 | 仅 `--enable-write` 注册写工具；`tools/call` 期间服务端发 `elicitation/create`（`id="srv-N"`、`params={message, requestedSchema}`、**无 `mode`**）；仅 `action:"accept"` 且 `content.decision:"accept"` 且未超时/未过期才调用 Host 写方法；拒绝/取消/超时/错误/不匹配/未声明能力 → `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason`；审计与前置检查复用现代路径（`approval_requested`/`declined`/`approval_rejected`/`executed`） |
| 双代际共存 | 同进程内带现代 `_meta.protocolVersion` 的请求仍走 2026-07-28 路径；现代客户端不受 `--legacy-init` 影响（`modern.pin-on-legacy-init-server`） |
| 红线 | 0 新错误码（104 行；`data.reason` 为既有 `E_APPROVAL_REQUIRED` 的 `data` 字符串字段）、0 新保留字、0 新 Host 方法（21）、13 字段信封不变；0 第三方依赖（SDK 装在仓库外） |
| 未做（如实） | **桌面 AI 宿主应用（Claude Desktop / Cursor / VS Code 等）实测未执行**（S3-5）；LIM-09 只读工具缺口不变；`serverInfo.version` 仍为 `0.1.0`（与现代 `server/discover` 一致，未改） |

## 复跑

```bash
# 1) raw 帧 10 项（零依赖；临时副本夹具，退出后清理）
node tests-v0.4/t63-mcp-legacy-init.js        # 期望 t63 total=10 passed=10 failed=0

# 2) 0.4 全套件（含 T-63）
node tests-v0.4/run.js                        # 期望 v0.4 SUITE suites=10 total=53 passed=53 failed=0

# 3) 默认路径不变
CHALK_LANG=0.1 node tests/mcp/run.js          # 期望 MCP-TESTS total=33 passed=33 failed=0
CHALK_LANG=0.1 node tests/conformance/run.js  # 期望 CONFORMANCE total=514 passed=514 failed=0

# 4) 官方客户端 SDK（legacy 模式 + 现代共存；SDK 装在仓库外）
node scripts/mcp-client-interop.mjs --sdk <仓库外 node_modules> \
  --out docs/0.2/data/mcp-interop/interop-report.json   # 期望 [interop] checks=29 failed=0 ok=true
```

本次实跑（2027-01-01）：T-63 `t63 total=10 passed=10 failed=0`；`tests-v0.4/run.js` `suites=10 total=53 passed=53 failed=0`；`tests/mcp/run.js` 33/33；`tests/conformance` 514/514；SDK 联调 `[interop] checks=29 failed=0 ok=true`。

## 文件

| 文件 | 内容 |
|---|---|
| `README.md` | 本说明 |
| `t63.txt` | `node tests-v0.4/t63-mcp-legacy-init.js` 实际输出（10 行用例 + 汇总行） |
| `interop-report.json` | 官方 SDK 联调报告副本（与 `docs/0.2/data/mcp-interop/interop-report.json` 相同：七组会话、29 项检查；其中 legacy 会话 D–G 为本目录关注点） |
| `interop.log` | 驱动脚本 stdout/stderr 副本（9 行，末行 `checks=29 failed=0 ok=true`；依 `.gitignore` 的 `*.log` 不入 git，可由复跑重建） |

## 相关记录

- `docs/adr/0033-mcp-legacy-initialize-adapter.md`（决策 D1–D7）
- `docs/spec/CHALK-SPEC-v0.4.md` 卷 A A.17-07
- `docs/MCP-INTEGRATION.md` §13（接入说明）、§2（`--legacy-init` / `CHALK_MCP_LEGACY_INIT`）、§10（排查表）
- `docs/MCP-SESSION-LOG.md` §9（T-63 用例表与 SDK legacy 会话 D–G）
- `tests-v0.4/README.md` T-63 段；`tests-v0.4/t63-mcp-legacy-init.js`、`tests-v0.4/lib/mcp-stdio.js`
