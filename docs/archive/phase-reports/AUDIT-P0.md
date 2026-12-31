# 导师视角审计 · P0 整改记录（2026-12-27）

> 来源：对 0.1 工作区（当时称 v0.1 候选发布）的独立审计（§7 优先级）。本轮只处理 **P0 五条**；P1/P2（模板展开预览、Workbench 源码查看/编辑、错误修复建议、模糊测试、semi-naive/增量求值、事件/延迟语义、迁移分界标记）仍作为方向建议留在 [R6.md](R6.md) / 后续 Phase，不在本轮实现。
> 冻结口径：v0.1 功能冻结不变；可观察行为层面的改动均登记为规范勘误（[CHALK-SPEC-v0.1.md](../../spec/CHALK-SPEC-v0.1.md) §1.5 **E-12 / E-13**），不新增语法/API 能力面。

## 1. P0 逐项处置

| # | 审计问题 | 处置 | 代码/文档 | 测试证据 |
|---|---|---|---|---|
| ① | `evalLimit` 未校验：Host `workspace.open/validate` 原样透传 `"abc"`、`1.5`、`0`（`0` 被 `Runtime` 的 `\|\| 200000` 吞掉）；MCP 只钳制 `> maxEvalLimit` | Host `workspace.validate/open` 统一经 `assertEvalLimitInput`：缺省/`null` → 200000；显式值必须正安全整数（`Number.isSafeInteger(v) && v >= 1`），否则 `E_ARG_TYPE`（`phase:'load'`、`data.parameter:'evalLimit'`）；`Runtime` 构造器同口径拒绝非法值（不再用 `\|\|` 回落）；`makeCtx` 的 `normalizeLimit` 不静默回落；MCP 读工具 `chalk_open/chalk_validate` 对非正/非安全整数 `evalLimit` 按 `-32602 E_MCP_INVALID_PARAMS`（`field:'evalLimit'`, `reason:'invalid_range'`）拒绝，其后仍按 `CHALK_MCP_MAX_EVAL_LIMIT` 钳制 | `src/host/api.js`、`src/runtime/runtime.js`、`src/interp/eval.js`、`src/mcp/server.js` | `tests/conformance/api.js`：`API-EVAL-1`（validate 拒 `"abc"/0/-1/1.5/true`，`null` 视缺省）、`API-EVAL-2`（open 同口径 + `evalLimit:500` 回显）、`API-EVAL-3`（Runtime 构造器拒绝 + 默认 200000）；`tests/mcp/run.js` MCP-W09 追加 `evalLimit:0/-5` → `-32602` 断言 |
| ② | 运行时/求值期错误丢失源码位置：`Runtime._errorResult` 不回传 `file/line/col/related`，`Host._wrapRaw` 写死 null（查询 `E_EVAL_DIV_ZERO` 定位为 null，违反 QRY-15 / ERR-03）；`E_EVAL_LIMIT` 无归因 | `Runtime._errorResult` 为所有错误分支生成 `diagnostics[0]`（保留 `file/line/col/related/phase`）；`Host._wrapRaw` 透传 `raw.diagnostics`（无则按 `raw.file/line/col/related` 兜底）；`eval.js` 在不动点/视图迭代期间记录 `ruleContext/viewContext`：步数超限 `data` 附 `reason:'eval-steps'`、`steps/limit`、`rule/rules/iteration`（或 `view/views`），`message` 附「规则 X，第 N 轮迭代」；迭代上限/查询行数上限/栈溢出分别附 `reason:'rule-fixpoint-iterations'/'view-recursion-iterations'/'query-rows'/'nesting-depth'` 与对应字段；规则迭代 `tick` 使用规则声明 span，避免空位置 | `src/runtime/runtime.js`、`src/host/api.js`、`src/interp/eval.js` | `tests/conformance/api.js`：`API-ERR-6`（查询求值错误 `<query>:1:13`）、`API-ERR-7`（命令 WHERE 求值错误定位源文件行列、`phase:'command'`）、`API-LIMIT-1`（查询/命令 dryRun/execute 超步数：`data.reason/steps/limit` + 诊断位置 + revision 不变）、`API-LIMIT-2`（规则不动点超限：`message` 含规则名与迭代轮次、`data.rule/rules/iteration/limit/steps`、open 与 validate 同口径定位） |
| ③ | 规范矛盾：`SAVE-11`（及 `WB-08`）写「迁移完成后的存档可 `save.verify`、`save.replay` 通过」，但 R4 子集 §3.2 与 `R4-MIG-26`/Workbench `G09` 实测迁移后 replay 报 `E_SAVE_REPLAY_MISMATCH` | 登记勘误 **E-13**：以 R4 子集 §3.2「历史日志不重写」为准；`SAVE-11` 与 `WB-08` 文字澄清为「迁后 `save.verify` 通过；`save.replay` 与日志一致时通过、不一致时如实报 `E_SAVE_REPLAY_MISMATCH`」；补 `R4-MIG-32` 锁定通过路径：`ops: []` 元数据迁移后 `verify`（checksum/contract/invariants 全 true）与 `replay`（2 步、verified 全 true）均通过 | `docs/spec/CHALK-SPEC-v0.1.md`（§1.5 E-13、SAVE-11、WB-08） | `tests/r4/run.js`：`R4-MIG-26`（迁移改表 → mismatch，既有）、`R4-MIG-32`（元数据迁移 → verify+replay 通过） |
| ④ | 版本契约缺口：存档只记 `systemVersion/contentPack{name,version}/languageVersion/schemaVersion`，无规则/静态表摘要（`modelDigest`）；改规则不升版本无法在契约阶段检出；`replay` 总是用当前模型 | 规范新增 **§14.1 版本契约与重放语义（v0.1 澄清）**：明确存档身份字段范围、`save.replay` 使用当前模型（当前规则 + 当前内容包初始行）重放、改规则须提升 `systemVersion` / 改内容须提升 `contentPack.version`（否则差异只在查询或 replay 的 `E_SAVE_REPLAY_MISMATCH` 暴露）、`checksum` 为 FNV-1a（防意外损坏/单字段篡改，非密钥签名）；`modelDigest` 留作 v0.2 backlog；同步 `docs/CHALK-BOOK.md` 第 15 章「版本契约」段与 `docs/HOST-API-V1.md` | `docs/spec/CHALK-SPEC-v0.1.md` §14.1、`docs/CHALK-BOOK.md`、`docs/HOST-API-V1.md` | 文档口径；`tests/conformance/spec-v0.1.js` 仍 22/22（冻结标记/条款/互查表/逐字示例未受影响） |
| ⑤ | 规模上限未文档化；`perf-bench` 规模仅 1200/1000 行、链长 40 | 实测默认 200000 步下链式传递闭包 **≤66 边通过、67 边即 `E_EVAL_LIMIT`**；10 万行单表扫描/`COUNT(*)` 在默认预算下亦 `E_EVAL_LIMIT`。文档写明于规范 `LIM-02`（及 `CHALK-BOOK.md` 两处 + LIM 对照表）与 R4 子集 §9.2；`tests/perf-bench.js` 扩 **1 万/10 万行**规模档（每档 `eq-where` 全表扫描 + `join-eq` 哈希连接，显式 `evalLimit=2000000`，正确性校验 + 宽松 P95 预算），摘要行追加 `scales=4` | `tests/perf-bench.js`、`docs/spec/CHALK-SPEC-v0.1.md`（LIM-02）、`docs/spec/CHALK-R4-SUBSET.md` §9.2、`docs/CHALK-BOOK.md` | `node tests/perf-bench.js` → `PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7 scales=4`（规模档 `10k-eq-where/10k-join-eq/100k-eq-where/100k-join-eq` 正确性均 ok） |

## 2. 规范勘误（E-12 / E-13）

- **E-12**（QRY-14 / QRY-15 / ERR-03 / HOST-05 / MCP-10）：`evalLimit` 入参校验口径、求值期诊断定位保留（`file/line/col/related/phase`）、`E_EVAL_LIMIT` 的 `data.reason` 与归因字段、步数超限 `message` 附规则/视图名与迭代轮次。
- **E-13**（SAVE-11 / WB-08）：迁移后 `save.verify` 通过；`save.replay` 以当前模型重放不重写的 `actionLog`，一致（如 `ops: []`）时通过，表结构/表数据被迁移改变时如实报 `E_SAVE_REPLAY_MISMATCH`（不是迁移缺陷）。

## 3. 回归结果（清理临时目录后实测）

| 检查 | 结果 |
|---|---|
| `node tests/conformance/run.js` | `CONFORMANCE total=514 passed=514 failed=0 coverageFailures=0`（`[spec-examples] 17`、`[matrix] 94`、`[api] 36`、`[r3-spec-examples] 14`、`[host-v1] 119`、`[error-codes] 212`、`[spec-v0.1] 22`） |
| `node tests/r4/run.js` | `R4: 215/215 passed`（新增 `R4-MIG-32`） |
| `node tests/mcp/run.js` | `MCP-TESTS total=33 passed=33 failed=0`（MCP-W09 增加 `evalLimit` 非正值断言，用例数不变） |
| `node tests/run.js` | `SUMMARY total=56 passed=56 failed=0 skipped=0` |
| `node tests/perf-bench.js` | `PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7 scales=4` |
| `node tests/book/verify-book.js` | `BOOK-VERIFY pass=22 fail=0` |
| `node scripts/verify/verify-r5.mjs` | `R5 SELF-CHECK: 64 passed, 0 failed`（同步 E-01…E-13、CONFORMANCE 514、R4 215、PERF-BENCH `scales=4`） |
| `node scripts/run-all.js --with-verify` | 全 19 项通过（测试产生的 `.tmp-*` 由 `tests/helpers/tmp-clean.js` 清理；宿主批量删除守卫下需先清理残留再跑，见 `.workbuddy/memory`） |
| 静态扫描 | `SCAN PASS files=25 hits=0`（`--self-test` 16/16） |

## 4. 明确未做（保持冻结边界）

- 未引入 `modelDigest` / 存档新字段（需 v0.2 + ADR；本轮仅在 §14.1 写明版本契约，§14 未新增可观察字段）。
- 未实现 semi-naive 求值、增量维护、查询优化器（属 P2 方向）。
- 未改 Workbench UI（模板展开预览、源码编辑、错误修复建议属 P1/P2）。
- R5 历史文档（`R5.md`、`R5-REVIEW.md`、`R5-REWORK.md`、`R5-CLOSURE-REVIEW.md`、`ACCEPTANCE.md` 的 R5 快照行）保留其历史计数（507/214），当前基线以本报告与 [README](../history/DOCS-STATUS-LEDGER-2026-12-31.md) 为准。
