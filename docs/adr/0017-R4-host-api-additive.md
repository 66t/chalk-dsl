# ADR-0017：R4 Host API 只追加扩展（v1 兼容）

- 状态：Accepted（R4 阶段决策，2026-12-27）
- 相关：ADR-0016（R3 Host API v1 冻结）、`docs/HOST-API-V1.md` §7、`docs/spec/CHALK-R4-SUBSET.md` §6

## 问题

R3 冻结 Host API v1（`API_VERSION='1.0'`，15 方法，13 字段信封）。R4 需要存档迁移/校验/列表/元数据、源码读取（收回 R3 MCP 直读源码例外）、规则证明（A17 第 6 步）与影响分析扩展，但不希望破坏 R1–R3 已依赖的 v1 契约与 `apiVersion` 值。

## 选项

- A：升 `API_VERSION='1.1'` 并追加方法。代价：R1–R3 大量断言 `apiVersion==='1.0'` 的契约测试全部需要改口径，且客户端需重新握手。
- B：保持 `API_VERSION='1.0'`，按 `HOST-API-V1.md` §7 第 2 条「新增能力只追加方法/可选字段」追加 6 个方法与若干可选字段，保持 15 个既有方法名/顺序/语义和 13 字段信封不变。
- C：新建独立 v2 契约文档与实现命名空间。代价：三端需双栈，违背只追加承诺的简化初衷。

## 决定

采用 **B**：

1. `API_VERSION` 保持 `'1.0'`；冻结信封 13 字段、诊断 8 字段、15 个 R3 方法名与顺序不变。
2. 追加 6 个方法（总 21）：`workspace.source`（只读）、`save.list`（只读）、`save.inspect`（只读）、`save.verify`（只读）、`save.migrate`（写）、`analyze.prove`（只读）。
3. `analyze.impact` 追加字段 `upstream`、`affectedConstraints`、`queries` 与可选输入 `queries`；既有 7 字段与取值不变。
4. 写方法新增可选输入 `approvalId`（≤128 字符，成功时在 `data.approvalId` 回显）；`workspace.open` 结果追加 `evalLimit?`（MCP 钳制后回显）。
5. `Host` 选项追加 `schemaVersion`（默认 1）、`saveDir`（默认 `saves`）、`migrationsPath`（默认 `migrations/chalk-migrations.json`）；`Runtime` 选项追加 `schemaVersion`。
6. 存档顶层追加**可选** `schemaVersion`（整数 ≥1，缺省视为 1），`formatVersion` 保持 `1`（R1 冻结）。新错误族 `E_MIGRATION_*`。
7. `docs/HOST-API-V1.md` 保留 §3 的 15 行冻结表不动，新增 §3.4「R4 追加方法（只追加）」列 6 方法；R4 新增契约以 `CHALK-R4-SUBSET.md` §6 为准。

## 理由

- 严格遵守 ADR-0016 的只追加兼容承诺，R1–R3 客户端无需改动；`apiVersion` 仍表达「信封/错误/语义契约版本」而非方法数量。
- 6 个方法都对应 R4 验收项（A17 证明/解释/影响、Workbench 存档面板、MCP 收回直读源码例外）且是 Host 统一语义的最小集合。

## 代价与风险

- 方法表断言（`tests/conformance/host-v1.js`、`verify-r3.mjs`）需要从「恰 15」更新为「前 15 冻结前缀 + 总 21」；已在 R4 返工记录与测试中明确，不改任何既有方法行为断言。
- `workspace.source` 返回源码文本，必须经 Host 沙箱且大小在 MCP 层截断（64KiB），不得成为任意文件读取口。
- 新错误码必须在错误码覆盖矩阵中登记正反例。

## 验证方式

- `tests/conformance/host-v1.js`：前缀 15 方法断言不变，新增 R4 方法契约测试（`tests/r4/run.js` + `tests/r4/host-additive.js`）。
- `verify-r3.mjs` 仅做相位口径最小更新（方法数/新增 `crypto` 依赖），`verify-r4.mjs` 校验 21 方法 = 15 冻结 + 6 追加、HOST-API-V1 §3.4 与实现一致。
- 全量 R1/R2/R3 回归全绿。
