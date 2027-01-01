# MCP 官方客户端 SDK 真实 stdio 联调（2027-01-01，阶段 3 / S3-2）

> 性质：**新时点证据目录**（只增不改）。对应 `NEXT-STEPS.md` 阶段 3 的 S3-2「真实第三方 MCP 客户端 stdio 联调」；不修改 2026-12-27 的 `docs/MCP-SESSION-LOG.md` §1–§7 历史记录，只在其中追加 §8 索引。
> 口径：仍是「0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）」；非 1.0；默认协议仍为 **MCP 2026-07-28 无状态协议**（ADR-0013）。
> **2027-01-01 S3-4 更新**：驱动脚本扩展 legacy 会话（D–G，需服务端 `--legacy-init`，ADR-0033），检查 19 → **29**（现代 19 + legacy 10）；本目录 `interop-report.json` 已更新为 29 项结果；legacy 专项证据另见 `docs/0.2/data/mcp-legacy-init/`（`t63.txt` 等）。

## 客户端与安装

| 项 | 值 |
|---|---|
| 客户端 | 官方 TypeScript/JavaScript SDK **`@modelcontextprotocol/client@2.6.0`**（v2 稳定线，按其 README 实现 MCP 2026-07-28；取代 v1 `@modelcontextprotocol/sdk`） |
| 许可证 | Apache-2.0 |
| 来源 | `https://registry.npmjs.org/@modelcontextprotocol/client/-/client-2.6.0.tgz`，`integrity: sha512-I7lOxh0EitQQ8NkzuA7uQ5iF2adnJerxi0TVoLm5ARl7SnlrzpxeO6oH5QjedITWgndGT/j1gJJeUDLbqPOY3A==`（见 `sdk-install.json`） |
| 安装位置 | 仓库**外部**临时目录（`npm install --prefix <temp-dir> @modelcontextprotocol/client@2.6.0`；共 101 个包）；仓库保持零第三方依赖、无 `package.json` / `node_modules` |
| 驱动 | `scripts/mcp-client-interop.mjs`（仓库内零依赖脚本，经 `--sdk <node_modules>` 动态加载上述 SDK） |
| 被测服务 | `node src/mcp/server.js` / `--enable-write`（子进程真实 stdio；`CHALK_ROOT=examples-v0.4/tictactoe`） |
| 环境 | Windows 10.0.19045；Node.js v22.23.4 |

## 复跑

```bash
# 1) 仓库外安装官方 SDK（任意外部目录）
npm install --prefix "$TEMP/chalk-mcp-interop" @modelcontextprotocol/client@2.6.0

# 2) 跑联调并写出报告（仓库根目录；--out 可省略，省略时只打印日志）
node scripts/mcp-client-interop.mjs \
  --sdk "$TEMP/chalk-mcp-interop/node_modules" \
  --out docs/0.2/data/mcp-interop/interop-report.json
```

本次实跑（2027-01-01）：`[interop] checks=29 failed=0 ok=true`，退出码 0（S3-2 时点为 19 项：现代三组；S3-4 加入 legacy 四组后 29 项）；日志见 `interop.log`（依 `.gitignore` 的 `*.log` 不入 git，可由脚本重建），结构化观测见 `interop-report.json`。

## 七组会话与实测结论（29/29 检查通过：现代 A–C 19 项 + legacy D–G 10 项）

| 会话 | 客户端配置 | 关键观测 |
|---|---|---|
| A 只读（默认服务） | 未声明 elicitation；`versionNegotiation: { pin: '2026-07-28' }` | 协议代际 `modern` / 协商版本 `2026-07-28`；`server/discover` 带 `ttlMs=3600000`、`cacheScope=public`、`supportedVersions=[2026-07-28]`，`_meta["io.modelcontextprotocol/serverInfo"]={chalk-mcp,0.1.0}`；`tools/list` 恰 9 个只读工具、`ttlMs=300000`、`cacheScope=public`、无 `nextCursor`；`chalk_validate` / `chalk_open`（`ws_1`，revision 0）/ `chalk_read_table`（Cell 5 行）/ `chalk_query`（5 行）/ `chalk_dry_run`（`status=available`）/ `chalk_impact` 全 `isError:false`、`ok:true`；`resources/list` 9 项、`ttlMs=0`、`cacheScope=private`，`resources/read` summary 带 `contentTrust:"untrusted-data"`；业务错误 `chalk_query` 未知工作区返回 `isError:true` + `ok:false` + `E_HOST_UNKNOWN_WORKSPACE`（非 JSON-RPC error）；未知工具 `shell_exec` 抛 `ProtocolError(-32602, E_MCP_UNKNOWN_TOOL)`；SDK 对 2026-07-28 拒绝发送 `ping`（`METHOD_NOT_SUPPORTED_BY_PROTOCOL_VERSION`），与「2026-07-28 已删除 ping」一致 |
| B 写模式（`--enable-write`） | 声明 `capabilities.elicitation.form={}`，用 `client.setRequestHandler('elicitation/create', …)` 注册处理器 | `tools/list` 13 个（9 只读 + `execute_command`/`save_snapshot`/`load_save`/`migrate_save`）；`execute_command`（place 2,1 O，`expectedRevision:0`）由 SDK 自动完成 MRTR：处理器收到 1 次 `elicitation/create`（`mode=form`、`requestedSchema.required=["decision"]`），返回 `accept` 后 SDK 以**新 JSON-RPC id** 带 `requestState` + `inputResponses` 重试；结果 `isError:false`、`ok:true`、`status=committed`、`revision 0→1`、Cell 5→6 行（新增 `(2,1,O)`）；再发一次（place 0,2 O，`expectedRevision:1`），处理器返回 `decline` → 工具结果 `isError:true`、`ok:false`、`code=E_APPROVAL_REQUIRED`、`data.reason=declined`、`revision` 仍 1、Cell 仍 6 行；审计 JSONL 4 行（审计路径在 `CHALK_ROOT` 内的临时子目录，退出后清理） |
| C 写模式但未声明 elicitation | 不声明能力、不注册处理器 | `execute_command` 被服务端以协议级 `-32021` 拒绝，SDK 抛 `MissingRequiredClientCapabilityError`（`data.requiredCapabilities.elicitation.form`）；工作区 `revision` 仍 0、Cell 仍 5 行（未写入） |
| D legacy 只读（`--legacy-init`） | `versionNegotiation: { mode: 'legacy' }`；未声明 elicitation | 协议代际 `legacy`；协商版本 `2025-11-25`；`tools/list` 9 工具（无 `ttlMs`/`cacheScope`）；`chalk_open` + `chalk_query` 5 行；`resources/list` 9 项、`resources/read` 正常；`client.ping()` 可用（`{}`） |
| E legacy 写（`--enable-write --legacy-init`） | `capabilities.elicitation.form={}` + `elicitation/create` 处理器；`versionNegotiation: { mode: 'legacy' }` | `tools/list` 13 工具；`execute_command`（place 2,1 O）期间服务端发 1 次 `elicitation/create`（`params` 无 `mode`）；accept → `committed`、revision 0→1、Cell 6 行；再调 decline → `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason="declined"`；审计 JSONL 含 `approval_requested`/`executed`/`declined` |
| F legacy 写但未声明 elicitation（`--enable-write --legacy-init`） | `versionNegotiation: { mode: 'legacy' }`；不声明能力 | `execute_command` → 工具结果 `isError:true`、`code=E_APPROVAL_REQUIRED`、`data.reason="client_capability_missing"`（legacy 无 `-32021`）；revision 仍 0、Cell 仍 5 行 |
| G 现代客户端连 `--legacy-init` 服务器 | `versionNegotiation: { mode: { pin: '2026-07-28' } }` | 仍为 `modern`、协商 `2026-07-28`、`tools/list` 9 工具且 `ttlMs=300000`（双代际共存，现代客户端不受影响） |

## 结论与诚实边界

1. **取得真实第三方客户端会话日志**：使用官方 2026-07-28 参考客户端 SDK（v2）经真实 stdio 子进程完成现代「发现 → 只读排查 → 送审 → 确认执行 / 拒绝 → 未声明能力拒绝」全链路，以及 legacy 模式（`initialize` 握手 → 只读 → `elicitation/create` 确认 / 拒绝 → 未声明能力 → 现代客户端共存）全链路；现代客户端自动附加协议 `_meta`、自动完成 MRTR 重试，legacy 客户端由 SDK 按 2025-era 协议握手，无需驱动脚本手写帧。29 项检查与 `interop-report.json` 为实跑输出。
2. **不是桌面 AI 宿主联调**：本次客户端是官方 SDK 库（驱动脚本内注册用户确认处理器模拟「用户接受/拒绝」），不是 Claude Desktop / Cursor / VS Code 等桌面 AI 应用；这些宿主按 2024/2025 协议 `initialize` 握手，需服务端启用 `--legacy-init`（ADR-0033，S3-4 已完成 opt-in 适配层）才具备握手与 elicitation 条件，但**宿主应用本身的人工验收仍未执行**（属 `NEXT-STEPS.md` S3-5；见 `docs/MCP-INTEGRATION.md` §13）。
3. **LIM-09 的只读工具缺口不变**：只读工具仍为 R3 冻结的 9 个，不含 `explainUnavailable`/`workspace.source`/存档只读族（`workspace.source` 仅经资源读取）。
4. **写审批仍是逐次确认**：`accept` 才提交；`decline` 不改变状态；未声明能力在协议层拒绝；`requestState` 的 HMAC/一次性 nonce/TTL 机制未改动（既有 `tests/mcp/run.js` 33/33 继续覆盖）。

## 文件

| 文件 | 内容 |
|---|---|
| `README.md` | 本说明 |
| `interop.log` | 驱动脚本 stdout/stderr（9 行日志，`checks=29 failed=0 ok=true`；`*.log` 依 `.gitignore` 不入 git，可由脚本重建） |
| `interop-report.json` | 完整观测报告：SDK 信息、七组会话（现代 A–C + legacy D–G）结果、29 项检查、服务端 stderr 启动行 |
| `sdk-install.json` | 已安装 SDK 的版本/许可证/tarball 完整性/安装命令摘要 |
