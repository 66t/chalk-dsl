# ADR-0016（R3）：Host API v1 冻结

- 状态：Accepted（R3 阶段冻结：2026-12-27）
- 相关：ADR-0014（D14 唯一 Host API）、ADR-0011（D11 本地 Web Workbench）、ADR-0012/0013（MCP 权限与传输）；`docs/HOST-API-V1.md`；`docs/spec/CHALK-R3-SUBSET.md` §8

## 问题

R1/R2 阶段 Host API 以 `'0.9-r1'` 迭代演进（13 方法）。R3 起 MCP 与 Workbench 两个客户端都要接同一语义入口，必须先把 Host API 契约冻结为 v1：版本号、方法表、信封字段、错误结构、兼容性承诺，避免客户端建立在漂移的接口上。

## 选项

- A. 保持 `0.9-r1` 不冻结，R4/R5 再统一收口；
- B. R3 即冻结 v1：`API_VERSION='1.0'`，在既有 13 方法上只新增 2 个只读方法（`workspace.list`、`analyze.impact`），信封字段集合/错误结构/兼容承诺写入 `docs/HOST-API-V1.md` 并由契约测试守护；`languageVersion` 与存档 `languageVersion` 保持 `'0.9-r1'`。

## 决定

采用 **B**。

- `API_VERSION = '1.0'`；`METHODS` 共 15 个：`workspace.validate/open/close/list`、`objects.list/describe`、`table.read`、`query.run`、`command.dryRun/execute`、`analyze.explainUnavailable/impact`、`save.save/load/replay`。
- 信封 13 字段冻结：`ok, kind, code, message, data, revision, workspaceId, phase, truncated, nextCursor, citations, diagnostics, apiVersion`。
- 新增两方法均为只读：`workspace.list`（已开工作区与模块清单/摘要）、`analyze.impact`（依赖图静态闭包：直接/传递下游规则与视图、受影响操作与命令）。
- `analyze.explainUnavailable` 保持原语义（永不作为成功证明）；`analyze.prove` 不在 v1。
- 兼容性承诺：v1 内不删方法/信封字段/错误码，只允许追加方法与可选字段；破坏性变更需 v2 + 新 ADR。

## 理由

- MCP/Workbench 只读骨架需要一个稳定契约做工具映射与前端 API 白名单；
- 只加两个只读方法即可覆盖 R3 客户端展示需求（对象树/查询/影响面），不把 R4 的迁移链、重放硬化、受控写提前引入；
- 信封字段集合沿用 R1/R2 实测形状（13 字段），契约测试逐方法断言可防回归；
- API 版本与语言语义版本解耦，存档兼容性不被 API 冻结绑架。

## 代价与风险

- 冻结后 R4 若发现信封/方法设计缺陷，只能追加或升 v2；
- `analyze.impact` 为静态近似（不做到列级精确），R4 再扩展精度；
- 新增 `workspace.list` 暴露模块文件路径，需与路径沙箱口径一致（相对 `rootDir` 的 POSIX 路径）。

## 验证

- `tests/conformance/host-v1.js`：API_VERSION、METHODS 集合、逐方法信封 13 字段与类型、未知方法/工作区、`workspace.list` 与 `analyze.impact` 语义、只读宿主拒写、游标失效；
- `tests/conformance/api.js`（R1/R2 回归）、`tests/r3/run.js`（展开产物经 Host 查询/影响面）；
- `docs/phase-reports/verify-r3.mjs` 检查 `API_VERSION==='1.0'`、方法数 15、`analyze.prove` 未注册。

## 变更影响

- `src/host/api.js`：`API_VERSION` 升 `'1.0'`，新增 `workspace.list`/`analyze.impact`；
- 既有 `tests/conformance/api.js` 与 R1/R2 脚本中版本/方法数断言按 R3 阶段口径同步（不改语义断言）；
- MCP 工具映射（§9）与 Workbench 白名单（§10）以本契约为准。
