# ADR-0031：第二轮总控审计 — MCP 2026-07-28 协议合规修正（P0-1）

- 状态：**Accepted（2027-01-01，项目方指示「先只做 MCP 合规修复，其他待办等阶段 0 完」）**
- 相关：[ADR-0019](0019-R5-mcp-protocol-conformance-erratum.md)（R5 严查修正，Accepted，由本 ADR 补充）、[ADR-0013](0013-D13-mcp-transport-version.md)（传输与版本：2026-07-28 无状态协议）、[ADR-0018](0018-R4-mcp-controlled-write.md)（受控写）、[CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) 卷 A §A.17、[MCP-INTEGRATION.md](../MCP-INTEGRATION.md)、第二轮总控审计报告（`docs/audit/2027-01-01/ROUND2-AUDIT-REPORT.md`，P0-1）
- 性质：**协议实现与外部规范对齐**（不改语言语义、不改 Host API 契约、不改工具清单；0 新错误码 / 保留字 / Host 方法 / 信封字段）

## 问题

`src/mcp/server.js` 声明实现官方 **MCP 2026-07-28** 协议，并以 ADR-0019 声称完成协议一致性修正；第二轮总控审查以独立 stdio 探针（`docs/audit/2027-01-01/round2-mcp-probe.js` → `round2-mcp-probe.json`）按官方 `schema/2026-07-28/schema.ts` 核对，发现五处仍与规范不符：

1. **MRTR 形状错误**：`input_required` 返回 `inputRequests` 为数组（`[{ type, requestId, mode, message, requestedSchema }]`），重试要求 `inputResponses` 为数组（`[{ requestId, action, content }]`）；官方为对象映射 `InputRequests = { [serverAssignedKey]: ElicitRequest }`（值为 `{ method:"elicitation/create", params }`），`InputResponses` 为同键对象映射。合规客户端按映射形状重试被拒（`E_APPROVAL_REQUIRED` / `response_missing`）。
2. **`CacheableResult` 字段缺失**：`server/discover`、`tools/list`、`resources/list`、`resources/read` 结果均无 `ttlMs` 与 `cacheScope`；分页结果在无下一页时输出 `nextCursor: null`（官方 `PaginatedResult.nextCursor?` 可选，应省略）。
3. **保留已删除方法 `ping`**：2026-07-28 schema 已无 `ping`；服务端仍接受并返回 `{}`，未知方法分派出 `E_MCP_UNKNOWN_METHOD` 也因 `ping` 分支被绕过。
4. **工具错误语义错误**：Host 业务失败（信封 `ok:false`，如 `E_STALE_REVISION`、`E_ARG_*`）返回 `isError:false`；官方 `CallToolResult.isError` 契约要求工具执行/业务失败为 `isError:true`，JSON-RPC error 仅用于未知工具、参数/schema 错、协议结构错与服务器异常。
5. **缺失输入应重发而非报错**：重试未带 `inputResponses`（或缺少对应键）时返回 `E_APPROVAL_REQUIRED`（`data.reason:"response_missing"`）；官方要求缺少必需输入时 SHOULD 重新返回 `InputRequiredResult`。

## 选项

| 选项 | 内容 | 结论 |
|---|---|---|
| **A. 按 2026-07-28 修正** | 服务端实现与测试、规范卷 A、接入文档同步为官方形状；不动工具清单、Host API、语言层 | **采纳**（项目方 2027-01-01 指示） |
| B. 保留现状，登记为已知偏差 | 把五处差异写入 LIM-09，等 R6 适配层再处理 | 不采纳：本轮审查 P0-1 判定为「声明合规但实测不合规」，属可复现的对外契约缺陷 |
| C. 兼容双形状 / 补 `initialize` 适配层 | 同时接受数组与映射形状，或增加旧客户端握手 | 不采纳：违反 ADR-0013 锁定的 2026-07-28 无状态协议，且契约双形状会使 conformance 不可判定；是否做旧客户端适配层是待项目方拍板的独立事项 |

## 决定（Accepted）

采用 **A**，只修协议合规，不扩功能：

1. **缓存与分页**（A.17-01）：`discover` / `tools/list` / `resources/list` / `resources/read` 四类结果统一附加 `ttlMs`（非负毫秒）与 `cacheScope`（`"public"` | `"private"`）：
   - `discover`：`ttlMs:3600000`、`cacheScope:"public"`；
   - `tools/list`：`ttlMs:300000`、`cacheScope:"public"`；
   - `resources/list`、`resources/read`：`ttlMs:0`、`cacheScope:"private"`。
   分页结果无下一页时**省略** `nextCursor`（删除 `nextCursor:null`）。
2. **删除 `ping`**（A.17-02）：移除 `handleRequest` 的 `ping` 分支；调用 `ping` 落入未知方法，返回 JSON-RPC `-32601`（`data:{code:"E_MCP_UNKNOWN_METHOD", method:"ping", supported:["2026-07-28"]}`）。`params._meta` 必填规则不变。
3. **工具结果错误语义**（A.17-03）：`finishToolResult` 的 `isError` 改按 Host 信封 `env.ok !== true` 取值；成功 `isError:false`，业务失败 `isError:true` 并保持 `resultType:"complete"` + 13 字段 `structuredContent` + `content[0].text`。参数 schema 错、未知工具、`_meta`/版本/能力错、资源不存在、限额仍为 JSON-RPC error。
4. **MRTR 映射形状**（A.17-04）：新增 `issueApproval()`，`inputRequests` 输出 `{ "elicit_<nonce12>": { "method":"elicitation/create", "params":{ "mode":"form", "message":"…", "requestedSchema":{ decision: accept|decline } } } }`；`checkInputResponses()` 改为按同键映射校验 `{ action, content }`，`action` 取 `accept`/`decline`/`cancel`，并校验 `content.decision`。`requestState`（HMAC 签名、一次性 nonce、TTL、绑定参数摘要）机制不变。
5. **缺失输入重发**（A.17-05）：重试缺 `inputResponses` 或缺少对应键时，消费旧 nonce 并重新 `precheckWrite` + `issueApproval`，返回**新的** `resultType:"input_required"`（新 `requestState`、新 `inputRequests` 键）；`inputResponses` 为非对象或数组等畸形结构返回 JSON-RPC `-32602`（`data.code:"E_MCP_INVALID_PARAMS"`、`data.field:"inputResponses"`、`data.reason:"invalid_type"`）；`decline`/`cancel`/不匹配仍为 `E_APPROVAL_REQUIRED`（`data.reason:"declined"`/`"response_mismatch"`）。
6. **不变量**（A.17-06）：0 新错误码（104 行）、0 新保留字（`IF`/`ELSE`/`VIEWER`）、0 新 Host 方法（21）、13 字段信封、工具清单（只读 9 + 写 4）不变。
7. **规范与文档**：`docs/spec/CHALK-SPEC-v0.4.md` 卷 A 增 §A.17（A.1–A.17；卷 B 不动，保持冻结内嵌校验）；ADR-0019 转 `Accepted` 并经本 ADR 补充；`docs/MCP-INTEGRATION.md` 同步协议面；ADR 索引同步。

## 理由

1. 服务端对外声明「实现 MCP 2026-07-28」，就必须满足该版本 schema 的 MUST 形状；官方是协议面唯一外部权威，二次审查以真实 stdio 探针证明旧实现会被合规客户端拒绝写审批。
2. 五处修正全部落在序列化与分派层：不改 Host、不改规则/语言、不改工具入参 schema，风险面局限于 `src/mcp/server.js` 及其测试。
3. 选择单形状而不做双兼容：conformance 需要可判定的唯一形状；旧客户端适配层属产品决策（第二轮报告待拍板事项），不在本次范围。

## 代价与风险

- **对外契约变更**：曾按旧数组形状实现 MRTR 的调用方（仅本仓测试与文档示例）需按映射形状更新；项目尚未对外发行 MCP 客户端集成，无外部消费者被破坏。
- **业务错误改为 `isError:true`**：依赖「业务失败也是 `isError:false`」的旧判断需改看 `structuredContent.ok`；`docs/MCP-INTEGRATION.md` §3.1/§10 已给出新口径。
- 真实第三方 2026-07-28 客户端联调仍未完成（LIM-09 / BL-35 不变）；本次仅以官方 schema 比对 + 独立探针 + 套件断言验证。
- 未处理第二轮报告其余 P0/P1/P2 项（阶段 0 基线封存、文档默认版本口径、发布包边界、Rider/Workbench、G3、许可证等），按项目方指示待阶段 0 完成后另行排期。

## 验证方式

```bash
CHALK_LANG=0.1 node tests/mcp/run.js              # 期望 MCP-TESTS total=33 passed=33 failed=0
CHALK_LANG=0.1 node tests/consistency/run.js      # 期望 CONSISTENCY total=18 passed=18 failed=0
CHALK_LANG=0.1 node tests/conformance/run.js      # 期望 CONFORMANCE total=514 passed=514 failed=0
node docs/audit/2027-01-01/round2-mcp-probe-after.js --out docs/audit/2027-01-01/round2-mcp-probe-after.json
```

> 说明：`tests/mcp/run.js` 夹具按 0.1 语义，直接运行会因默认语言版本为 0.4 而失败；用 `CHALK_LANG=0.1` 或经 `scripts/run-all.js` 运行。

修复后探针实测（`round2-mcp-probe-after.json`）：四类结果 `ttlMs`/`cacheScope` 齐全且 `hasNextCursor:false`；`ping` 返回 `-32601` / `E_MCP_UNKNOWN_METHOD`；`inputRequests` 为对象映射、值键仅 `method`/`params`；按映射形状且换新 `id` 重试返回 `resultType:"complete"`、`isError:false`、信封合法且实际写入（`finalRevision:1`、`finalCellCount:6`）；业务错误 `isError:true`（`E_HOST_UNKNOWN_WORKSPACE`）。修复前证据保留于 `round2-mcp-probe.js` / `round2-mcp-probe.json`。

## 变更影响

- `src/mcp/server.js`：`CACHE_POLICY`、`checkInputResponses`、`issueApproval`、`finishToolResult`、`handleRequest`（删除 `ping`）、`handleDiscover`/`handleToolsList`/`handleResourcesList`/`resourceResult`（缓存字段与省略 `nextCursor`）。
- `tests/mcp/run.js`（MCP-01/02/12/15/16/18/W03/W05/W09 断言与 `firstInputRequest`/`retryExtra` 辅助）、`tests/consistency/run.js`（`mcpApprove` 映射形状）、`tests/conformance/error-codes.js`（MCP 负例合法请求由 `ping` 改为 `tools/list`）。
- `docs/spec/CHALK-SPEC-v0.4.md` 卷 A（新增 A.17、范围表 A.1–A.17）、`docs/adr/0019-R5-mcp-protocol-conformance-erratum.md`（状态与关联）、`docs/adr/README.md`（索引与计数）、`docs/MCP-INTEGRATION.md`、本 ADR。
- 新增证据：`docs/audit/2027-01-01/round2-mcp-probe-after.js`、`round2-mcp-probe-after.json`。
- 未触碰：`NEXT-STEPS.md`、`docs/VERSIONING.md`、发布包脚本与 `dist/`、Rider 插件、Workbench、`lib/`、语言实现与 Host API、冻结区与既有证据文件。
