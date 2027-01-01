# NEXT-STEPS.md — 下一步计划（AI 工作清单）

> 口径基准：2027-01-01。**封存基线**：提交 `b16a262b5dfc304086317678a3ea9d82a1913963`（标签 `baseline-round2-fix-2027-01-01`，`dirty:false` 与 `sourceDigest` 见 `docs/0.2/data/round2-fix/baseline.txt`）。现行状态 **0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）**、默认语言版本 **0.4**（D-DEL-1，ADR-0029）；**非 1.0、非对外发行**。
> 依据：`docs/audit/2027-01-01/ROUND2-AUDIT-REPORT.md`（第二轮总控审计 §3/§6/§7）、[ADR-0031](docs/adr/0031-mcp-2026-07-28-conformance-round2.md)（P0-1 MCP 合规）、[ADR-0032](docs/adr/0032-license-and-round2-delivery-decisions.md)（本轮 P0-2 / P1 / P2 整改）、[ADR-0033](docs/adr/0033-mcp-legacy-initialize-adapter.md)（阶段 3 / S3-4 legacy `initialize` 适配层，opt-in）、[VERSIONING §15–§16](docs/VERSIONING.md)。
> **唯一任务序列：阶段 0 → 阶段 1 → 阶段 2 → 阶段 3**（不得另起并行计划文档）。动手前按 `AGENTS.md` §2 确认文件层；冻结区与证据区不得原地改动。
> 编号说明：自本轮起沿用**第二轮审计报告编号**；第一轮「P0-1…P3 / 阶段 1（S1-1…S1-9）」条目均已关闭（证据保留在 `docs/0.2/data/{r5,p2,ci}/`，不再单列）。

## 总览（2027-01-01 整改后）

| 阶段 | 范围 | 状态 |
|---|---|---|
| **阶段 0 基线封存** | P0-2：提交全部变更 + 标签；MANIFEST 增 `gitRevisionFull` / `dirty` / `sourceDigest`；修复本文件基线 | **已完成**（封存提交见上；证据 `baseline.txt`） |
| **阶段 1 对外硬门槛** | P0-1 MCP 合规、P1-2 双包边界、P1-6 许可证、P2-1 文档口径、P2-2 ADR-0019 转 Accepted、P2-3 阶段 1 套件入包 | **已完成** |
| **阶段 2 交付物能力** | P1-1 本文件重写、P1-3 Rider 去旧模型、P1-4 G3 五类游戏 0.4 复核、P1-5 Workbench 结构编辑与 0.4 化 | **已完成** |
| **阶段 3 对外发布** | BL-40 外部评审签字、真实 MCP 客户端联调（S3-2 已完成）、第 3 场试用、旧客户端 `initialize` 适配层（S3-4 已完成，opt-in）、发布说明定稿 | **进行中**：S3-2 / S3-4 已完成（2027-01-01），S3-1 / S3-3 / S3-5 未开始；对外口径不得前移 |

## 已完成关闭记录（全部绑 2027-01-01 本轮实跑输出；汇总见 `docs/0.2/data/round2-fix/suites.txt`）

| # | 结论 | 复跑命令 → 本轮实测 | 证据 / 落点 |
|---|---|---|---|
| **P0-1** | MCP 按官方 2026-07-28 修：MRTR `inputRequests`/`inputResponses` 对象映射、`ttlMs`/`cacheScope`、删 `ping`、业务/工具失败 `isError:true`；测试断言同步；`docs/MCP-INTEGRATION.md` 勘误 | `CHALK_LANG=0.1 node tests/mcp/run.js` → 33/33；`CHALK_LANG=0.1 node tests/conformance/run.js` → 514/514；独立探针 `round2-mcp-probe-after.json` 0 偏差 | [ADR-0031](docs/adr/0031-mcp-2026-07-28-conformance-round2.md)、`docs/audit/2027-01-01/round2-mcp-probe-after.*`（审计快照不进包） |
| **P0-2** | 封存基线：提交全部变更并打标签；两包 MANIFEST 增 `gitRevisionFull`（40 位）、`dirty`、`sourceDigest` + `sourceDigestScope`；`sourceDigest` 可由包内文件重算验证 | `node scripts/package-release-04.js` → `PACK PASS files=1322 …` + 15 步冒烟；`node scripts/package-release-04-external.js` → `PACK PASS files=215 …` + 4 步冒烟；封存后 `dirty:false` | `docs/0.2/data/round2-fix/{baseline.txt,pack04-internal.txt,pack04-external.txt}`；`scripts/package-release-04*.js` |
| **P1-1** | 本文件重写：基线改封存提交完整哈希；阶段 0–3 为唯一任务序列；已完成项绑命令与实测输出，不再沿用历史数字 | 本文件即落点 | `NEXT-STEPS.md` |
| **P1-2** | 双包拆分：`package-release-04.js` = **内部构建/测试包**（含 tests*/prototypes/docs 全量除 audit）；新增 `package-release-04-external.js` = **对外分发包**（`releaseStatus=external-package`，排除 `tests*/`、`prototypes/`、`video/`、`archive/`、`docs/{0.2,archive,audit,trial}/`、打包脚本，混入即失败） | `node tests-v0.4/run.js` → 58/58（T-61-09 含对外包边界断言；2027-01-01 整改时点为 43/43，后由 T-63 扩至 53/53、T-64 扩至 58/58） | `docs/0.2/data/round2-fix/pack04-external.txt`；ADR-0032 D2 |
| **P1-3** | Rider：删 `rule/` 6 个旧模型文件、`RuleAnnotationsTest.kt`、`annotations.json`；`plugin.xml` 去 `com.intellij.modules.json` 与 JSON 扩展；README 改 0.4 唯一口径（产物路径 `%TEMP%/chalk-rider-build/distributions/chalk-rider-0.4.0.zip`） | `cd plugins/rider-chalk && JAVA_HOME="C:/Program Files/Java/jdk-21" bash ./gradlew clean test buildPlugin --rerun-tasks --no-build-cache --console=plain` → BUILD SUCCESSFUL，JUnit **20/20**（2+10+8） | `docs/0.2/data/round2-fix/rider-gradle.txt`；ADR-0032 D5 |
| **P1-4** | G3 五类游戏 0.4 复核：新增 `examples-v0.4/five-games/{chess,doudizhu,tetris,xiangqi,zhajinhua}/`，`tests-v0.4/t62-five-games.js` T-62-01…05；`CHALK-0.2-GOALS.md` G3 改「已完成（0.1 时点 + 0.4 复核）」；`exp05` 历史证据不动 | `node tests-v0.4/run.js` → 58/58（含 T-62 5/5 与 T-64 5/5；整改时点 43/43） | ADR-0032 D4；`tests-v0.4/README.md` |
| **P1-5** | Workbench 结构编辑落地 D-DEL-2：`GET /api/source`、`POST /api/source/validate`（语言层校验不落盘）、`POST /api/source/save`（写模式 + `confirm:true` + 校验通过原子写回 `.chalk`）；前端第 7 面板；数据写入仍只走 `COMMAND`；独立包升 0.4.0 | `node tests/workbench/structure-edit.js` → 7/7；`node tests/workbench/e2e.js` → 37/37；`node scripts/package-workbench.js` → `PACK PASS files=77 bytes=814130 out=dist/chalk-workbench-v0.4` | `docs/0.2/data/round2-fix/{workbench-structure-edit.txt,workbench-package.txt}`；ADR-0032 D3 |
| **P1-6** | 法务：仓库根 `LICENSE`（MIT）、`NOTICE`（第三方：Gradle Wrapper Apache-2.0、Node/JetBrains 不随包分发）；对外包必含并冒烟 `license-notice` | 见对外包 `PACK SMOKE … license-notice=ok` | `LICENSE`、`NOTICE`、ADR-0032 D1 |
| **P2-1** | 文档口径统一：`RELEASE-NOTES-v0.4` 正文/快速开始/限制同步默认 0.4 与整改计数；`examples-v0.4/README` 去「默认 0.1」；`CHARTER` 改「0.1 冻结面回归基线」+ 多版本套件体系；`VERSIONING` §1–§13 标历史时点、新增 §15；`WORKBENCH-MANUAL`/`manual/workbench.html`/`README.md:33` 升 0.4 与结构编辑现状 | `node scripts/check-doc-links.js` → `DOC-LINKS PASS`（broken=0） | ADR-0032 D6 |
| **P2-2** | ADR-0019 转 **Accepted** 并加勘误注（MRTR 映射/缓存字段/删 `ping`/`isError`）；新增 ADR-0031（合规实现与探针） | `docs/adr/README.md` 索引 30 项全部 Accepted（含 0031/0032/0033） | `docs/adr/0019-…md`、ADR-0031 |
| **P2-3** | 阶段 1 套件入内部包：`tests-p2` 进 `INCLUDE_DIRS`、`MANIFEST.layout.testsP2`、`verify.suiteP2`，冒烟 14 → **15 步**（新增 `suite-p2`） | `node scripts/package-release-04.js` → `PACK SMOKE … suite-p2=ok`；包内 `tests-p2` 6/6 | `docs/0.2/data/round2-fix/pack04-internal.txt`；ADR-0032 D2 |
| **P3 低** | Rider README `dist/` 声明改为可复跑路径；Gradle 运行环境噪声（首行 `xargs: environment is too large for exec`）在证据日志标注为环境噪声；`NEXT-STEPS` 基线过期（并入 P1-1） | 见 `rider-gradle.txt` | 本文件 |

**本轮全量门禁实测（2027-01-01，`docs/0.2/data/round2-fix/suites.txt` 为整改时点快照）**：`run-all --with-verify` 20/20；`tests-v0.2` 78/78；`tests-v0.3` 26/26；`tests-v0.4` **58/58**（11 套件：核心 29 + T-61 9 + T-62 5 + T-63 10 + T-64 5；整改时点 43/43，S3-4 后 53/53）；`tests-r5` 34/34；`tests-p2` 6/6；`tests/mcp` 33/33；`tests/consistency` 18/18；`tests/conformance` 514/514；`check-doc-links` PASS；`scan-no-game-terms` files=28 hits=0；Workbench e2e 37/37；结构编辑 7/7；Rider JUnit 20/20；内部包 15 步、对外包 4 步全 ok；MCP 官方客户端 SDK 联调 **29/29**（`docs/0.2/data/mcp-legacy-init/`）。

**追加记录（非审计项，2027-01-01）**：0.4 示例集并入 `examples-v0.4/{gomoku,blackjack,workshop,darkhand}/`（带完整中文注释；棋类 / 牌类计分 / 经营与批量写 E1 / 隐藏信息 `VISIBLE WHEN`），新增 `tests-v0.4/t64-examples.js` T-64-01…05（`node tests-v0.4/run.js` → `suites=11 total=58 passed=58 failed=0`）；`examples-v0.4/README.md`、`tests-v0.4/README.md`、`RELEASE-NOTES-v0.4.md`、`VERSIONING.md` §16、规范卷 A（A.9 变更记录 / A.17.2）同步；**0 新条款 / 错误码 / 保留字 / Host 方法 / 信封字段**，阶段 3 的 S3-1 / S3-3 / S3-5 未开始状态与对外口径不变。

## 阶段 3 — 对外发布（进行中：S3-2、S3-4 已完成；完成后才可改用「CHALK 0.4 对外发行（非 1.0）」口径）

| # | 任务 | 为什么 / 现状 | 验收判据 | 主要涉及 |
|---|---|---|---|---|
| **S3-1** | BL-40 外部评审签字 | 审计与发布说明均标注未签字；未签字前只能写「0.4（内部发布，对外发行准备中）」 | 签字记录入档；`RELEASE-NOTES-v0.4` / `README` / `AGENTS` 口径同步更新 | `docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/R6.md` 或新时点记录 |
| **S3-2（已完成，2027-01-01）** | 真实第三方 MCP 客户端 stdio 联调 | 官方 2026-07-28 客户端 SDK `@modelcontextprotocol/client@2.6.0`（v2，Apache-2.0）经 `StdioClientTransport` 真实子进程联调 `src/mcp/server.js`：只读会话（9 工具 / discover 缓存字段 / validate-open-read_table-query-dry_run-impact / 资源 / 业务错误 `isError:true` / 未知工具 `-32602` / 客户端拒绝 `ping`）、写会话（13 工具，SDK 自动 MRTR：`elicitation/create` → `accept` → 新 id 重试提交 `place` revision 0→1；`decline` → `isError:true` + `E_APPROVAL_REQUIRED`/`declined` 状态不变；审计 JSONL 落盘）、未声明 elicitation 会话（`-32021` `MissingRequiredClientCapabilityError`，状态不变） | 实跑 `node scripts/mcp-client-interop.mjs --sdk <外部 node_modules> --out docs/0.2/data/mcp-interop/interop-report.json` → 当时 `[interop] checks=19 failed=0 ok=true`，退出码 0（2027-01-01 S3-4 后扩为 **29 项**：现代 19 + legacy 10，仍 `checks=29 failed=0 ok=true`，最新报告在 `docs/0.2/data/mcp-interop/interop-report.json`）；证据 `docs/0.2/data/mcp-interop/{README.md,interop.log,interop-report.json,sdk-install.json}`；`docs/MCP-INTEGRATION.md` §11/§12 与 `docs/MCP-SESSION-LOG.md` §8 已记录。**边界**：这是官方客户端库联调（审批由驱动处理器模拟用户 accept/decline），不是桌面 AI 宿主应用（Claude Desktop / Cursor / VS Code）实测；桌面宿主的 2024/2025 协议握手由 S3-4 的 opt-in 适配层提供 `initialize` 与 `elicitation/create`，但宿主会话人工验收仍属 S3-5；LIM-09 只读工具缺口不变；仓库保持零第三方依赖（SDK 装在仓库外） | `scripts/mcp-client-interop.mjs`、`docs/0.2/data/mcp-interop/`、`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md` |
| **S3-3** | 第 3 场试用（题目 2 · 方格战棋） | 试点判据建议 ≥3 场，现仅 `docs/trial/sessions/2026-12-31/` | 新会话归档；对照本轮封存基线复验 | `docs/trial/` |
| **S3-4（已完成，2027-01-01）** | 旧客户端 `initialize` 适配层（**opt-in**） | 项目方指示「S3-4 先做，把 initialize 适配层也一起做了」，取代 ADR-0032「本轮不做」：新增 [ADR-0033](docs/adr/0033-mcp-legacy-initialize-adapter.md)。默认关闭时 2026-07-28 行为逐字段不变；`--legacy-init` / `CHALK_MCP_LEGACY_INIT=1` 时额外接受 legacy `initialize`（`2025-11-25`/`2025-06-18`/`2025-03-26`/`2024-11-05`，未知版本回落 `2025-11-25`；重复握手 `-32600`）；legacy 会话免现代 `_meta`，结果裁剪 `resultType`/`ttlMs`/`cacheScope`（`2025-06-18` 之前去 `structuredContent`），支持 legacy `ping`；写操作在 `tools/call` 期间由服务端发 `elicitation/create`（`id="srv-N"`，无 `mode`），仅 `accept` + `decision:"accept"` 才执行 Host 写，拒绝/超时/未声明能力 → 工具结果 `isError:true`、`E_APPROVAL_REQUIRED`（`data.reason`），审计与前置检查复用现代路径 | `node tests-v0.4/t63-mcp-legacy-init.js` → `t63 total=10 passed=10 failed=0`；`node tests-v0.4/run.js` → `suites=10 total=53 passed=53 failed=0`（S3-4 时点；后并入 T-64 后为 `suites=11 total=58`）；`CHALK_LANG=0.1 node tests/mcp/run.js` → `33/33`；`CHALK_LANG=0.1 node tests/conformance/run.js` → `514/514`；`node scripts/mcp-client-interop.mjs --sdk <外部 node_modules> --out docs/0.2/data/mcp-interop/interop-report.json` → `[interop] checks=29 failed=0 ok=true`；证据 `docs/0.2/data/mcp-legacy-init/` 与 `docs/0.2/data/mcp-interop/`；`docs/MCP-INTEGRATION.md` §13、`docs/MCP-SESSION-LOG.md` §9、`docs/spec/CHALK-SPEC-v0.4.md` A.17-07。**边界**：官方客户端 SDK legacy 模式 + raw 帧覆盖版本握手；**未做桌面 AI 宿主应用实测**（S3-5）；LIM-09 只读工具缺口不变；0 新错误码 / 保留字 / Host 方法 / 信封字段 | `docs/adr/0033-mcp-legacy-initialize-adapter.md`、`src/mcp/server.js`、`tests-v0.4/t63-mcp-legacy-init.js`、`tests-v0.4/lib/mcp-stdio.js`、`scripts/mcp-client-interop.mjs`、`docs/0.2/data/mcp-legacy-init/` |
| **S3-5** | 对外发布材料定稿与验收 | 对外包已可产出（4 步冒烟）但未作正式交付；需补安装/快速开始人工验收记录与发布说明终稿 | 对外包在干净环境按 `MANIFEST.verify` 复跑通过；发布说明标注「非 1.0、BL-40 已签字（S3-1 后）」；`dist/` 时点证据入 `docs/0.2/data/` | `docs/RELEASE-NOTES-v0.4.md`、`docs/CHALK-TUTORIAL.md`、`docs/0.2/data/` |

## 明确不要做的事

- 不要为了「补齐」而新增错误码、保留字、Host 方法，或改动信封 13 字段。
- 不要原地改 0.1 冻结面、0.2/0.3 冻结物料、0.4 卷 B 逐字内嵌块，以及 `docs/audit/**`、`docs/0.2/data/release-0.3/`、`release-0.4/`、`r3/`、`exp05/` 等历史证据。
- 不要把 `docs/archive/`、`archive/` 中的旧方向材料拉回现行依据；新增证据写新时点文件（不覆盖历史文件）。
- 不要把内部构建/测试包（`dist/chalk-0.4.0*`）当作对外交付物；对外只用 `package-release-04-external.js` 产出。
- 不要恢复 Rider 的 `annotations.json` sidecar 模型或旧 Rule 五元组主线（ADR-0030）。
- 不要声称项目已正式发布、已对外发布或已达到 1.0；`BL-40` 未执行前口径只能是「0.4（内部发布，对外发行准备中）」。
