# R5 宿主层可见性证据（docs/0.2/data/r5）

对应：**R5-1（RM-51，2026-12-31）**——DEC-07 / DEC-19（H1 宿主层读时过滤）→ [16 号设计书](../../16-R5-VISIBILITY-HOST.md) + [ADR-0027](../../../adr/0027-r5-visibility-host-read-filter.md)（**Accepted**）+ [HOST-API-V1 §3.5](../../../HOST-API-V1.md)。**R5-1 已完成**：Host 读时过滤 7 出口 + CLI/MCP/Workbench 固定视角适配；正式套件 [`tests-r5/`](../../../../tests-r5/README.md) T-51-01…15；0 新错误码 / 0 新 Host 方法 / 信封不变；0.1 / 0.2 / 0.3 冻结面零改动。

**R5-3（RM-52，2026-12-31）**——DEC-16（J1 + J3）→ [18 号设计书](../../18-R5-SAVE-RELABEL.md) + `src/persist/relabel.js` + `scripts/save-relabel.js`（独立离线脚本，不进 `src/cli.js`）。**R5-3 已完成**：J3 离线重标工具（仅语义未变升档 0.2→0.3、0.2→0.4、0.3→0.4；只改 `languageVersion`+`checksum`；0.1→0.2+ 与降级拒绝 `E_MIGRATION_OP`）；正式套件 T-53-01…07；0 新错误码 / 0 新 Host 方法；0.1/0.2/0.3 冻结面零改动。

**R5-2（RM-55，2026-12-31）**——DEC-19 选项 B 单独立项（DEC-24，H2 语言可见性谓词）→ [17 号设计书](../../17-R5-VISIBILITY-LANG.md) + [ADR-0028](../../../adr/0028-r5-visibility-lang-predicate.md)（**Accepted**）+ [HOST-API-V1 §3.6](../../../HOST-API-V1.md) + 规范 [CHALK-SPEC-v0.4.md](../../../spec/CHALK-SPEC-v0.4.md)（S-09）+ [RELEASE-NOTES-v0.4.md](../../../RELEASE-NOTES-v0.4.md)。**R5-2 已完成**：0.4 edition（`VISIBLE WHEN` / `VIEWER`）+ actor/系统模式分离 + 与 H1 叠加 AND + 三端 `lang` 适配；正式套件 T-52-01…12；0 新错误码 / 0 新 Host 方法 / 信封不变；0.1 / 0.2 / 0.3 冻结面零改动。

## 1. 落盘证据

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [`rm51-suite.txt`](rm51-suite.txt) | `node tests-r5/run.js` R5-1 全量输出：**r5 SUITE suites=1 total=15 passed=15 failed=0**（T-51-01…15，elapsedMs 记录于末行） | `node tests-r5/run.js > docs/0.2/data/r5/rm51-suite.txt`（R5-1 时点） |
| [`rm51-summary.json`](rm51-summary.json) | 机器可读摘要：`stage:"R5-1"`、`cases:{total:15,passed:15,failed:0,ids:[T-51-01…15]}`、改动面（4 文件 +321/−15）、三端选项、出口矩阵（7 受约束读出口）、回归基线（0.1 20/20、0.2 78/78、0.3 18/18） | 机器可读 |
| [`rm55-suite.txt`](rm55-suite.txt) | `node tests-r5/run.js` R5-2 全量输出：**r5 SUITE suites=2 total=27 passed=27 failed=0**（T-51-01…15 + T-52-01…12，elapsedMs 记录于末行） | `node tests-r5/run.js > docs/0.2/data/r5/rm55-suite.txt` |
| [`rm55-summary.json`](rm55-summary.json) | 机器可读摘要：`stage:"R5-2"`、`cases:{total:12,passed:12,failed:0,ids:[T-52-01…12]}`、改动面（11 文件 +259/−54，语言层与 Host）、0 新码/0 新方法、三端选项、回归基线（R5 27/27、0.3 18/18、0.2 78/78、0.1 20/20） | 机器可读 |
| [`rm52-suite.txt`](rm52-suite.txt) | `node tests-r5/run.js` R5-3 全量输出：**r5 SUITE suites=3 total=34 passed=34 failed=0**（T-51 15 + T-52 12 + T-53 7） | `node tests-r5/run.js > docs/0.2/data/r5/rm52-suite.txt` |
| [`rm52-summary.json`](rm52-summary.json) | 机器可读摘要：stage `R5-3`、task `RM-52`、cases 7/7（T-53-01…07）、允许表（三对）、不变量、回归基线（R5 34/34、0.3 18/18、0.2 78/78、0.1 20/20） | 机器可读 |
| [18 号设计书](../../18-R5-SAVE-RELABEL.md) | R5-3：背景（DEC-16）/ 语义未变档判定表 / 接口（`src/persist/relabel.js` + `scripts/save-relabel.js`）/ 错误口径 / 行为与不变量 / 测试互查 T-53-01…07 / 限制 | 文档 |
| [16 号设计书](../../16-R5-VISIBILITY-HOST.md) | R5-1：范围 / 策略与视角模型 / 出口矩阵（21 方法）/ 错误口径 / 三端适配 / 不变量 / 测试互查 T-51-01…15 / 风险与后续 | 文档 |
| [ADR-0027](../../../adr/0027-r5-visibility-host-read-filter.md) | R5-1 决策：问题 / 选项（H1/H2/H3）/ 决定 / 理由 / 代价 / 验证 / 变更影响；**Accepted** | 文档 |
| [17 号设计书](../../17-R5-VISIBILITY-LANG.md) | R5-2：0.4 edition 语言表面 / `VISIBLE WHEN` 语义与校验 / actor vs 系统模式 / 宿主门槛与三端 / 错误口径 / 不变量 / 测试互查 T-52-01…12 / 风险与未发布状态 | 文档 |
| [ADR-0028](../../../adr/0028-r5-visibility-lang-predicate.md) | R5-2 决策：问题 / 选项（A 采纳，B/C 不选）/ 决定 / 理由 / 代价与风险 / 验证方式 / 变更影响；**Accepted**（依 DEC-19/DEC-24） | 文档 |
| [CHALK-SPEC-v0.4.md](../../../spec/CHALK-SPEC-v0.4.md) | 0.4 规范单文件：卷 A S-09 语言可见性谓词 + 卷 B v0.3 全文逐字内嵌（内部收口，未对外发布） | 文档 |
| [RELEASE-NOTES-v0.4.md](../../../RELEASE-NOTES-v0.4.md) | 0.4 版本说明（0.4 edition / 启用与迁移 / 验证结论 / 限制 / 证据索引） | 文档 |
| `tests-r5/` | 正式套件本体：[`run.js`](../../../../tests-r5/run.js)、[`t51-visibility.js`](../../../../tests-r5/t51-visibility.js)（T-51-01…15）、[`t52-visibility-lang.js`](../../../../tests-r5/t52-visibility-lang.js)（T-52-01…12）、[`t53-save-relabel.js`](../../../../tests-r5/t53-save-relabel.js)（T-53-01…07）、[`lib/harness.js`](../../../../tests-r5/lib/harness.js)、[`README.md`](../../../../tests-r5/README.md)、夹具 [`fixtures/visibility/`](../../../../tests-r5/fixtures/visibility)（`hidden.chalk`、`hidden04.chalk`、`content.chalkc`、`policy.json`） | `node tests-r5/run.js`；独立于 0.1 `tests/`、0.2 `tests-v0.2/` 与 0.3 `tests-v0.3/` |

## 2. 改动面（R5-1）

| 文件 | 改动 | 说明 |
|---|---|---|
| `src/host/api.js` | +198 / −10 | 策略校验 `normalizeVisibility`、视角校验 `assertViewerScalar`、`_resolveViewer`、`_visibilitySpec`、派生只读快照 `_readView`、`_visibleCounts`；接入 7 个受约束出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）与 `save.save` 校验；`save.load` 幂等指纹含 `viewer`；`save.verify` 非裁判视角脱敏诊断消息 |
| `src/cli.js` | +29 / −1 | `--visibility <file>` / `--viewer <v>`（配对校验、按 `--root` 解析 JSON、`parseViewerValue`）+ 用法文案 |
| `src/mcp/server.js` | +31 / −1 | `CHALK_VISIBILITY` / `CHALK_VIEWER`（配对、启动失败退出非 0、固定视角 Host、`parseViewerValue`）；工具 schema 不改 |
| `workbench/server.js` | +63 / −3 | `createWorkbenchServer({ visibility, viewer })`、CLI `--visibility`/`--viewer` 配对校验与 `parseViewerValue` |
| `tests-r5/` | 新增 | 套件入口 + T-51-01…15 + 夹具 + harness + README（R5-3 增 T-53 文件 `t53-save-relabel.js`） |

不变量：语言层（`src/core/*`、`src/sema/*`、`src/interp/*`、`src/persist/*`）零改动；0 新错误码（错误码表 104 行）；0 新 Host 方法（21）；信封 13 字段不变。

## 3. 改动面（R5-2）

| 文件 | 改动 | 说明 |
|---|---|---|
| `src/core/lang.js` | +12 / −7 | 增 0.4 edition；`is02()/is03()` 含 0.4；新增 `is04()`；保留字含 `VIEWER` |
| `src/core/ast.js` | +5 / −1 | `TableDecl` 增 `visibleWhen`；新增 `Actor` |
| `src/core/parser.js` | +22 / −3 | 表体 `VISIBLE WHEN`（0.4 门控、`TEMPLATE` 禁止、重复 `E_SEM_DUPLICATE`）；`VIEWER` → `Actor` |
| `src/sema/analyzer.js` | +46 / −0 | 谓词校验 `checkVisibilityPredicate`；`isComparable` 扩展 `Actor`；`inferExpr` `case 'Actor'`（谓词外 `E_SEM_UNDEFINED`）；表模型挂 `visibleWhen` |
| `src/interp/eval.js` | +39 / −1 | `normalizeActor`、`makeCtx({ actor, visRows })`、`readRelation` 谓词过滤、`filterVisibleRows`、`evalExpr` `case 'Actor'` |
| `src/interp/prove.js` | +1 / −0 | `proveTuple` 透传 `actor` |
| `src/runtime/runtime.js` | +9 / −4 | `this.actor`；`_ctx` 仅 `phase:'query'` 传 `actor`；`readTable` 走 `readRelation`；`exprText` `case 'Actor'` |
| `src/host/api.js` | +55 / −23 | `modelHasVisibility`；`actorSurface`（0.4）与 `viewer` 语义校验；`_resolveViewer(input, required, ws)` 门槛；`_readView` 传 `actor`；`_visibleCounts` 叠加 `filterVisibleRows`；`objects.describe` 附 `visibleWhen`；`analyze.prove` 传 `actor` |
| `src/cli.js` | +13 / −7 | `--lang <0.1|0.2|0.3|0.4>` 校验；`--viewer` 在 0.4 可单独作 actor（非 0.4 仍须 `--visibility`） |
| `src/mcp/server.js` | +13 / −2 | `CHALK_LANG` 透传 Host；0.4 且仅 `CHALK_VIEWER` 允许；非 0.4 仍须成对；工具 schema 不改 |
| `workbench/server.js` | +44 / −6 | `createWorkbenchServer({ lang })` 校验与透传；`--lang` 旗标；0.4 可仅 `viewer`；非 0.4 仍须成对 |
| `tests-r5/` | 新增/修改 | `t52-visibility-lang.js`（T-52-01…12）、`fixtures/visibility/hidden04.chalk`、`run.js` 与 `lib/harness.js` 接入 |
| `tests-v0.3/` | +5 / −3 | `t40-fieldblock.js`（`lang.list()` 含 0.4、`is04()===false`）与 `t41-release.js`（CLI 用法文案 0.4）同步 |

不变量（R5-2）：0 新错误码（错误码表 104 行）；0 新 Host 方法（21）；信封 13 字段不变；0.1 / 0.2 / 0.3 冻结面零改动；`VIEWER` 仅 0.4 保留字（0.1–0.3 仍普通标识符且 `VISIBLE WHEN` 被拒）。

## 4. 出口矩阵摘要（配置策略或模型含 `VISIBLE WHEN` 后）

- **受约束读出口（7，缺视角 `E_ARG_MISSING`）**：`table.read`、`query.run`、`analyze.prove`、`objects.describe`、`save.inspect`、`save.verify`、`save.load`。
- **不要求视角（14）**：`workspace.validate/open/close/list`、`objects.list`、`command.dryRun/execute`、`analyze.explainUnavailable/impact`、`save.save`（写全量，可选 viewer 仍校验）、`save.replay`（全量重放，无行输出）、`workspace.source`、`save.list`、`save.migrate`。
- **actor vs 系统**：`phase:'query'`（读路径）按谓词过滤（actor 模式）；写命令/约束/`save.save`/`save.replay`/`save.load` 运行时/`save.verify` 完整性判定为系统模式（全量）；裁判 `"*"` 全见；与 H1 策略叠加取 AND。

## 4.1 改动面（R5-3）

| 文件 | 改动 | 说明 |
|---|---|---|
| `src/persist/relabel.js` | 新增（纯内存，无 IO） | `EQUIVALENT_TRANSITIONS`（3 对语义未变升档）、`relabelSave`（信封校验→版本表判定→仅改 `languageVersion`+`checksum`→复校验）；`src/persist/` 不得 require IO（扫描规则 2） |
| `src/persist/save.js` | +3 / −2 | `validateSaveEnvelope(save, options)` 新增 `options.anyLanguage`（默认 false，行为不变），供 J3 信封级校验 |
| `scripts/save-relabel.js` | 新增（独立离线脚本） | 参数解析（`--save`/`--to`/`--out`/`--in-place`/`--dry-run`/`--root`/`--json`/`--help`）+ `relabelSaveFile`（文件读入/`parseSave`/`serializeSave`/`--out`/`--in-place`/`--dry-run`；经 `src/persist/relabel.js`，不经 Host、不要求 `--system`/`--content`）；`okEnvelope`/`errEnvelope` 恰 13 字段；不进 `src/cli.js`（0.1 套件约束 CLI 仅可 require `./host/api`，`src/persist/` 不得 IO） |
| `scripts/verify/verify-r5.mjs` | +1 / −1 | 静态扫描文件数断言 26 → 27（新增 `src/persist/relabel.js`；R2/RM-21 之后第二次增长） |
| `tests-r5/` | 新增/修改 | `t53-save-relabel.js`（T-53-01…07）、`run.js` 接入 T-53 |

不变量（R5-3）：0 新错误码（错误码表 104 行）；0 新 Host 方法（21；`save.relabel` 非 Host 方法）；信封 13 字段不变；0.1/0.2/0.3 冻结面零改动；0.4 规范文本不变；默认语言版本仍 0.1。

## 5. 回归基线（R5-3 收口后，Gate R5 达成）

| 项 | 结果 | 说明 |
|---|---|---|
| `node tests-r5/run.js` | **34/34** | T-51 15/15 + T-52 12/12 + T-53 7/7；`rm52-suite.txt` |
| `node tests-v0.3/run.js` | **18/18** | 0.3 套件不回归（T-40 12 + T-41 6） |
| `node tests-v0.2/run.js` | **78/78** | 0.2 套件不回归 |
| `node scripts/run-all.js --with-verify` | **20/20** | 0.1 全量不回归（与未配置策略/0.4 行为等价） |
| `node tests/conformance/host-v1.js` | 通过 | 21 方法 / 信封 13 字段 / 错误码不变 |
| `docs/ERROR-CODES.md` 表行 | **104** | 0 新错误码（T-52-12 断言） |
| `check-doc-links` / `scan-no-game-terms` | 0 断链 / 0 命中 | `DOC-LINKS files=198 checked=1475 broken=0`；`SCAN PASS files=27 hits=0` |

> 注：上表为 R5-3 收口时快照。R4 后续 0.3 发布包（2026-12-31，0.3 内部发布）为 0.3 套件增 T-42 8 项后 0.3 套件为 **26/26**（T-40 12 + T-41 6 + T-42 8），见 [release-0.3/README.md](../release-0.3/README.md)；0.1/0.2/R5 数字不变。

## 6. 待落盘证据

无（R5-1、R5-2、R5-3 均已落盘）。R5 收口：RM-51/RM-55/RM-52 完成；RM-53 不立项（DEC-16 选 A，J2 不做）、RM-54 按 DEC-17/18/20 关闭（0.2/0.3 不做，转 R6/RM-63）；Gate R5 达成。
