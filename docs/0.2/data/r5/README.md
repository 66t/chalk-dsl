# R5 宿主层可见性证据（docs/0.2/data/r5）

对应：**R5-1（RM-51，2026-12-31）**——DEC-07 / DEC-19（H1 宿主层读时过滤）→ [16 号设计书](../../16-R5-VISIBILITY-HOST.md) + [ADR-0027](../../../adr/0027-r5-visibility-host-read-filter.md)（**Accepted**）+ [HOST-API-V1 §3.5](../../../HOST-API-V1.md)。**R5-1 已完成**：Host 读时过滤 7 出口 + CLI/MCP/Workbench 固定视角适配；正式套件 [`tests-r5/`](../../../../tests-r5/README.md) T-51-01…15；0 新错误码 / 0 新 Host 方法 / 信封不变；0.1 / 0.2 / 0.3 冻结面零改动。

## 1. 落盘证据

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [`rm51-suite.txt`](rm51-suite.txt) | `node tests-r5/run.js` 全量输出：**r5 SUITE suites=1 total=15 passed=15 failed=0**（T-51-01…15，elapsedMs 记录于末行） | `node tests-r5/run.js > docs/0.2/data/r5/rm51-suite.txt` |
| [`rm51-summary.json`](rm51-summary.json) | 机器可读摘要：`stage:"R5-1"`、`cases:{total:15,passed:15,failed:0,ids:[T-51-01…15]}`、改动面（4 文件 +321/−15）、三端选项、出口矩阵（7 受约束读出口）、回归基线（0.1 20/20、0.2 78/78、0.3 18/18） | 机器可读 |
| [16 号设计书](../../16-R5-VISIBILITY-HOST.md) | 范围 / 策略与视角模型 / 出口矩阵（21 方法）/ 错误口径 / 三端适配 / 不变量 / 测试互查 T-51-01…15 / 风险与后续 | 文档 |
| [ADR-0027](../../../adr/0027-r5-visibility-host-read-filter.md) | 问题 / 选项（H1/H2/H3）/ 决定 / 理由 / 代价 / 验证 / 变更影响；**Accepted** | 文档 |
| `tests-r5/` | 正式套件本体：[`run.js`](../../../../tests-r5/run.js)、[`t51-visibility.js`](../../../../tests-r5/t51-visibility.js)（T-51-01…15）、[`lib/harness.js`](../../../../tests-r5/lib/harness.js)、[`README.md`](../../../../tests-r5/README.md)、夹具 [`fixtures/visibility/`](../../../../tests-r5/fixtures/visibility)（`hidden.chalk`、`content.chalkc`、`policy.json`） | `node tests-r5/run.js`；独立于 0.1 `tests/`、0.2 `tests-v0.2/` 与 0.3 `tests-v0.3/` |

## 2. 改动面（R5-1）

| 文件 | 改动 | 说明 |
|---|---|---|
| `src/host/api.js` | +198 / −10 | 策略校验 `normalizeVisibility`、视角校验 `assertViewerScalar`、`_resolveViewer`、`_visibilitySpec`、派生只读快照 `_readView`、`_visibleCounts`；接入 7 个受约束出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）与 `save.save` 校验；`save.load` 幂等指纹含 `viewer`；`save.verify` 非裁判视角脱敏诊断消息 |
| `src/cli.js` | +29 / −1 | `--visibility <file>` / `--viewer <v>`（配对校验、按 `--root` 解析 JSON、`parseViewerValue`）+ 用法文案 |
| `src/mcp/server.js` | +31 / −1 | `CHALK_VISIBILITY` / `CHALK_VIEWER`（配对、启动失败退出非 0、固定视角 Host、`parseViewerValue`）；工具 schema 不改 |
| `workbench/server.js` | +63 / −3 | `createWorkbenchServer({ visibility, viewer })`、CLI `--visibility`/`--viewer` 配对校验与 `parseViewerValue` |
| `tests-r5/` | 新增 | 套件入口 + T-51-01…15 + 夹具 + harness + README |

不变量：语言层（`src/core/*`、`src/sema/*`、`src/interp/*`、`src/persist/*`）零改动；0 新错误码（错误码表 104 行）；0 新 Host 方法（21）；信封 13 字段不变。

## 3. 出口矩阵摘要（配置策略后）

- **受约束读出口（7，缺视角 `E_ARG_MISSING`）**：`table.read`、`query.run`、`analyze.prove`、`objects.describe`、`save.inspect`、`save.verify`、`save.load`。
- **不要求视角（14）**：`workspace.validate/open/close/list`、`objects.list`、`command.dryRun/execute`、`analyze.explainUnavailable/impact`、`save.save`（写全量，可选 viewer 仍校验）、`save.replay`（全量重放，无行输出）、`workspace.source`、`save.list`、`save.migrate`。

## 4. 回归基线（R5-1 收口后）

| 项 | 结果 | 说明 |
|---|---|---|
| `node tests-r5/run.js` | **15/15** | 本项新增；`rm51-suite.txt` |
| `node tests-v0.3/run.js` | **18/18** | 0.3 套件不回归（T-40 12 + T-41 6） |
| `node tests-v0.2/run.js` | **78/78** | 0.2 套件不回归 |
| `node scripts/run-all.js --with-verify` | **20/20** | 0.1 全量不回归（与未配置策略 R4 行为等价） |
| `node tests/conformance/host-v1.js` | 通过 | 21 方法 / 信封 13 字段 / 错误码不变 |
| `docs/ERROR-CODES.md` 表行 | **104** | 0 新错误码（T-51-15 断言） |
| `check-doc-links` / `scan-no-game-terms` | 见 16 号与提交记录 | 0 断链 / 0 命中 |

## 5. 待落盘证据

无（R5-1 已落盘）。R5 后续任务（RM-52 版本迁移工具等）按 10 路线图 §7 排期。
