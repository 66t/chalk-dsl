# CHALK 0.1 版本说明（Version Notes — 开发基线）

| 项 | 值 |
|---|---|
| 版本 | **0.1**（内部开发基线，**不是正式发布**；`languageVersion: 0.9-r1` / `systemVersion: 1.0` / `formatVersion: 1` / `schemaVersion: 1` 是内容与存档契约字段，不是产品版本，见 [VERSIONING.md](VERSIONING.md)） |
| 规范冻结 | 2026-12-27（[spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md)：`SPEC-VERSION: 0.1`、`FROZEN: 2026-12-27`） |
| 状态 | **0.1 基线（内部关闭）**：A1–A17 通过，A18 协议/安全/审批/审计/限额通过但「至少 1 个真实 AI 客户端联调记录」未完成（LIM-09 / `R6.md` BL-35）→ 记为“部分通过”。0.1 不进入发布签字流程；`BL-40`（外部独立评审 / 发布级签字）推迟到真正发布候选阶段 |
| 版本校正 | 2026-12-28：原内部称谓 v1.0 校正为 **0.1**，v1.1 backlog 校正为 **0.2**；原“候选发布”表述作废（见 [VERSIONING.md](VERSIONING.md)） |
| 运行环境 | Node.js 22 LTS 及以上（实测 v22.23.4 与 v24.18.0 均全绿）、零第三方依赖（无 `package.json`/`node_modules`）、CommonJS；测试为自建零依赖 runner（不使用 `node:test`） |
| 实测平台 | Windows 10（19045）；Linux/macOS 未实测（LIM-12） |
| 严查修正 | 2026-12-27：MCP 2026-07-28 协议一致性修正（勘误 E-11 / ADR-0019）；测试临时目录清理加固（`tests/helpers/tmp-clean.js`）；审计 P0 整改（勘误 E-12/E-13、§14.1 版本契约） |

## 1. 本版交付内容

**语言与规范**

- CHALK 语言 0.1 冻结规范：[docs/spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) — 164 条编号条款、勘误 E-01…E-14、已知限制 LIM-01…LIM-12、条款↔测试互查表（256 条证据）、19 个逐字执行示例块。
- 解释器直解，无编译阶段/IR/字节码/编译产物（SCO-01，A15）。
- 前端静态检查、规则/查询/操作事务/元编程（模板）/模块/约束/可解释（explain/impact/prove）/存档与迁移/重放/并发互斥（`src/` 20 个文件，约 1.03 万行）。

**案例与回归**

- 三个必验案例完整版（A9）：`examples/buy-item`（购买物品）、`examples/battle`（回合制战斗）、`examples/quest`（任务系统）；`node scripts/demo-three-cases.js` → 48 步 / 291 断言，固定 `seed=20261227`，含失败分支、回滚、重放。
- 跨类型示例（A10）：`card` / `dnd` / `mud` / `pokemon`（另 `buy-item`/`battle`/`quest` 共 7 套）；`tests/examples/run.js` 12/12；静态扫描 `SCAN PASS files=25 hits=0`。
- 黄金集（A13）：10 用例 / 106 步，独立双跑字节一致；`tests/golden/run.js` → `GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`。
- 一条命令全量回归（A14）：`node scripts/run-all.js` → 15 套件 `FULL-REGRESSION PASS suites=15 passed=15 failed=0`（2026-12-29 起含 0.2 WP1 规则组合基准）；`--with-verify` 追加 verify-r1..r5（20 项）→ `suites=20 passed=20 failed=0`。

**三端与宿主**

- Host API v1（[docs/HOST-API-V1.md](HOST-API-V1.md)，`API_VERSION='1.0'` 为接口契约版本）；三端一致性 `tests/consistency/run.js` 18/18（CLI / Workbench / MCP / Host）。
- CLI（`src/cli.js`）：`validate/objects/table/query/run/dry-run/execute/save list|inspect|verify|migrate/load/replay/explain/impact/prove/source`。
- Workbench（A17）：本地 Web 只读/可写模式；用户手册 [docs/WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)；真实 Chrome 手测 26/26 + 8 截图 `docs/screenshots/workbench-v0.1/`（记录见 [docs/WORKBENCH-HANDTEST.md](WORKBENCH-HANDTEST.md)）；打包脚本 `scripts/package-workbench.js`（`PACK PASS` + `PACK SMOKE`，默认输出 `dist/chalk-workbench-v0.1`）。
- MCP（A18，部分通过）：`src/mcp/server.js`（`chalk-mcp 0.1.0`），默认只读 9 工具，`--enable-write` 追加 4 写工具（逐次 `elicitation/create` 审批 + HMAC 签名 `requestState` + 一次性 nonce + JSONL 审计）；接入说明 [docs/MCP-INTEGRATION.md](MCP-INTEGRATION.md)；真实 stdio 联调日志 [docs/MCP-SESSION-LOG.md](MCP-SESSION-LOG.md)。

**验收与文档**

- 验收记录（A1–A18 逐条命令 + 实测输出）：[docs/ACCEPTANCE.md](ACCEPTANCE.md)。
- 阶段报告：[docs/archive/phase-reports/R0.md](archive/phase-reports/R0.md) … [R5.md](archive/phase-reports/R5.md)；0.2 backlog：[docs/archive/phase-reports/R6.md](archive/phase-reports/R6.md)。
- 0.1 阶段总结：[docs/CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md)；下一版本计划：[docs/CHALK-0.2-PLAN.md](archive/history/CHALK-0.2-PLAN.md)。
- 文档索引：[docs/README.md](archive/history/DOCS-STATUS-LEDGER-2026-12-31.md)、[README.md](archive/history/README-VERSION-HISTORY.md)。

## 2. 快速开始

```powershell
# 1) 一条命令跑全量回归（约 15 s）
node scripts/run-all.js

# 2) 三案例完整演示（固定种子）
node scripts/demo-three-cases.js

# 3) CLI 校验 / 查询 / 试运行
node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --json
node src/cli.js query --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --query "SELECT id FROM Player LIMIT 1" --json
node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":6}' --json

# 4) Workbench（只读 / 可写）
node workbench/server.js --root examples/buy-item --port 8787
node workbench/server.js --root examples/buy-item --port 8787 --enable-write
#    打包为可分发目录（缺省 dist/chalk-workbench-v0.1，含 MANIFEST.json 与启动冒烟）
node scripts/package-workbench.js

# 5) MCP（stdio；默认只读，写模式须显式开启）
$env:CHALK_ROOT = "$PWD\examples\buy-item"; node src/mcp/server.js
$env:CHALK_ROOT = "$PWD\examples\buy-item"; node src/mcp/server.js --enable-write
```

详细用法：Workbench 见 [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)，MCP 见 [MCP-INTEGRATION.md](MCP-INTEGRATION.md)，CLI 见 [HOST-API-V1.md](HOST-API-V1.md) 与 `node src/cli.js --help`。

## 3. 验收结论

| 验收项 | 结论 |
|---|---|
| A1 解释器前端与静态检查 | 通过 |
| A2 静态/存档分离 | 通过 |
| A3 查询特性 | 通过 |
| A4 查询与规则统一 | 通过 |
| A5 规则语义 | 通过 |
| A6 操作事务 | 通过 |
| A7 元编程 | 通过 |
| A8 模块 | 通过 |
| A9 3 个必验案例 | 通过 |
| A10 跨类型回归 | 通过 |
| A11 可解释 | 通过 |
| A12 规范一致 | 通过 |
| A13 确定性与跨平台 | 通过（Windows 10 实测） |
| A14 工程提交物 | 通过 |
| A15 实现形态 | 通过 |
| A16 Host API 与三端一致 | 通过 |
| A17 Workbench MVP | 通过 |
| A18 MCP MVP | **部分通过**：协议/schema/只读/审批/审计/安全/限额通过；「至少 1 个真实 AI 客户端联调记录」未完成 |

**结论口径**：0.1 是开发基线，完成度以“可复跑回归 + 已披露限制”衡量，不需要发布签字。唯一未满足的 Must 子项为 A18「至少 1 个真实 AI 客户端联调记录」：

- 原因：0.1 冻结的 MCP 协议面为 2026-07-28 无状态协议、不实现 `initialize`（实测返回 `-32601 E_MCP_UNKNOWN_METHOD`），主流 2024/2025 客户端无法握手；本机亦无可用/已登录的第三方 MCP 客户端（核查记录见 [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §5）。
- 处置：已按 `LIM-09` 登记为已知限制，并在 `docs/archive/phase-reports/R6.md` 登记 `BL-35`（第三方客户端互操作，涉及协议面须先有 ADR）。未伪造联调日志。
- 后续（不在 0.1 执行）：若需要互操作或正式发布，由 0.2 决定是否提供兼容层（先 ADR）；`BL-40`（外部独立评审 / 发布级签字）在发布候选阶段处理。Owner：运行时 + QA；PM 负责与项目方确认口径（`R6.md` BL-40）。

## 4. 已知限制（摘要）

完整对照见 [ACCEPTANCE.md](ACCEPTANCE.md) §3 与规范 §21（冻结原文）。

| 编号 | 一句话 |
|---|---|
| LIM-01/02 | 查询为 R2 围栏子集（无 NULL/外连接/窗口/UNION ALL/INTERSECT/EXCEPT/AVG/LIKE/BETWEEN/IS/参数化/序号 ORDER BY）；行/步数/深度有上限，超限报 `E_EVAL_LIMIT` |
| LIM-03/04/05 | `TYPE` 仅登记；模板是结构化替换且有体/深度/声明数上限；导出模板全局可见、无命名空间隔离 |
| LIM-06 | 无内置 PHASE/事件/时间调度（`BattleState` 数据列表达）；随机仅整数 `RANDOM(lo,hi)` |
| LIM-07 | 单写者模型（`E_HOST_CONCURRENT_WRITE`），无多进程写锁/事务隔离级别 |
| LIM-08 | 迁移仅 6 种 op，无自定义代码迁移 |
| LIM-09 | **MCP 真实第三方客户端联调未完成**；只读工具不含 explain/source/存档只读族（`R6.md` BL-35） |
| LIM-10 | Workbench 仅 `127.0.0.1`、单用户、无认证；手测清单为模板（规范 §21 LIM-10 原文口径）；页面功能以七步旅程为限 |
| LIM-11 | 性能基线非 SLA；无索引/查询优化器 |
| LIM-12 | 仅本地文件系统；无远程存储/网络同步 |

**领域能力边界（复盘结论）**：0.1 是「基础规则引擎 + 确定性执行/存档工程基线」；规则修饰与组合（多来源修饰、叠加/覆盖/互斥/禁止/优先级、移除重算、有效值来源解释）**不是 0.1 的一等语义**，仅能以普通表 + 视图 + 规则手工建模（见 [CHALK-0.1-REVIEW-RECTIFICATION.md](archive/history/CHALK-0.1-REVIEW-RECTIFICATION.md) §4 探针与 [CHALK-0.2-PLAN.md](archive/history/CHALK-0.2-PLAN.md)）。

## 5. 兼容性注意

- **Workbench 打包**：产物 `dist/chalk-workbench-v0.1` 含 `MANIFEST.json`（逐文件 sha256 + `filesDigest`）；因包含 `README.md` 与手册，文档更新后字节数与 `filesDigest` 会变化，完整性以包内 `MANIFEST.json` 为准；`dist/` 不入库。
- **MCP 协议（2026-07-28 无状态，勘误 E-11）**：`server/discover` 返回 `DiscoverResult`（`resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`、`instructions`）；每个请求 `params._meta` 必填 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`（缺 → `-32602`；版本不符 → `-32022`）；`initialize` 不支持（`-32601`，`data.supported:["2026-07-28"]`），不兼容仅支持 2024/2025 版协议的客户端；写模式需客户端声明 `elicitation` 能力，否则 `-32021`（`data.code="E_APPROVAL_REQUIRED"`）不落盘；审计默认写 `<CHALK_ROOT>/.chalk-audit/mcp-audit.jsonl`。
- **存档**：`format: "chalk-save"`、`formatVersion: 1`、`schemaVersion: 1`；静态表不落存档，读档依赖内容包；迁移只支持 `renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue`。
- **CLI 参数**：`validate` 必须同时给 `--system` 与 `--content`；`execute` 必须带 `--request-id` 与 `--expected-revision`；`query` 中 `LIMIT` 必须与 `ORDER BY` 同时出现；退出码 0 成功 / 1 错误 / 2 `UNAVAILABLE`（不可用）。
- **Node**：Node.js 22 LTS 及以上（实测 v22.23.4 与 v24.18.0 均通过全量回归与 `--with-verify`；未在 Node 20 及更低实测）；零依赖，测试套件为自建 runner（**不使用 `node:test`**）。

## 6. 0.2 backlog

全部应做/待定项登记于 [docs/archive/phase-reports/R6.md](archive/phase-reports/R6.md)（0.1 定稿时 18 条：BL-01…BL-04、BL-10、BL-11、BL-20…BL-22、BL-30…BL-35、BL-40…BL-42；2026-12-28 复盘整改新增 §6 BL-50…BL-55，现共 24 条，其中 BL-50…BL-55 为 0.2 规则组合研究议程，不改变本说明所述 0.1 能力），每条含来源/影响与约束。0.2 的工作包与出口判据见 [CHALK-0.2-PLAN.md](archive/history/CHALK-0.2-PLAN.md)。

## 7. 证据索引

| 内容 | 位置 |
|---|---|
| 0.1 阶段总结 | [docs/CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md) |
| 版本口径 | [docs/VERSIONING.md](VERSIONING.md) |
| 验收 A1–A18 逐条实测 | [docs/ACCEPTANCE.md](ACCEPTANCE.md) |
| 冻结规范 | [docs/spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) |
| 阶段报告 R0–R5 | `docs/archive/phase-reports/R0.md`、`R1.md`、`R2.md`、`R3.md`、`R4.md`、`R5.md` |
| 审查与返工记录 | `R1-REWORK.md`、`R2-REWORK.md`、`R3-REWORK.md`、`R4-REWORK.md`、`R5-REVIEW.md`、`R5-REWORK.md`、`R5-CLOSURE-REVIEW.md`（均在 `docs/archive/phase-reports/`；各阶段另有 `*-AUDIT-REPORT.md` / `*-REVIEW.md` / `*-CLOSURE-REVIEW.md`） |
| 规则组合探针 | [docs/archive/phase-reports/composition-probe/README.md](archive/phase-reports/composition-probe/README.md) |
| 自验脚本 | `scripts/verify/verify-r0.mjs` … `verify-r5.mjs` |
| Workbench 手册 / 手测 / 截图 | [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)、[WORKBENCH-HANDTEST.md](WORKBENCH-HANDTEST.md)、`docs/screenshots/workbench-v0.1/`（8 张） |
| MCP 接入 / 联调日志 | [MCP-INTEGRATION.md](MCP-INTEGRATION.md)、[MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) |
| 一键回归 | `node scripts/run-all.js`（15 套件）/ `--with-verify`（追加 verify-r1..r5（20 项）） |
