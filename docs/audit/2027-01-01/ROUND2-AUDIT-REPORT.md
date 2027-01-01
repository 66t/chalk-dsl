# CHALK 项目总控审计报告（第二轮）

> 审计日期：2027-01-01
> 审计性质：只读独立复核 + 实跑验证；未修改解释器、产品代码、现行规范或冻结区
> 审计基线：HEAD `4c8d9ced72b98a01e47321e9141e8b44be57d8a4`；工作树 **46 项未封存**（40 个已修改文件 + 6 个未跟踪路径，`git diff --shortstat` = 40 files changed, 344 insertions(+), 177 deletions(-)）
> 环境：Node `v22.23.4`、Java `21.0.3`（`C:\Program Files\Java\jdk-21`）
> 配套证据：本目录 `round2-*.log`、`round2-mcp-probe.js`、`round2-mcp-probe.json`

## 0. 结论摘要

1. **第一轮总体判断成立，但 MCP 问题必须升级。** 第一轮写的是「第三方客户端联调未完成」；本轮用官方 2026-07-28 规范逐条对照并跑独立 stdio 探针后确认：**当前 MCP 服务对所声明的 2026-07-28 协议本身也不合规**——MRTR 使用数组而非官方映射、`server/discover` 与 list/read 结果缺少 `ttlMs`/`cacheScope`、仍接受官方已删除的 `ping`、业务错误返回 `isError:false`。这不是「只差联调」，而是先要修协议实现。
2. **内部测试全绿与协议合规是两件事。** 六套回归与文档门禁本轮全部通过（20/20、78/78、26/26、37/37、34/34、6/6；断链 0、游戏术语 0），但 `tests/mcp/run.js` 自身就按非官方形状断言（`inputRequests[0]`、数组型 `inputResponses`、`ping → {}`、业务失败 `isError:false`），因此 33 项 MCP 测试全绿**不能**作为符合官方协议的证据。
3. **「阶段 1 已完成」的声明不成立。** `NEXT-STEPS.md:6` 宣布阶段 1（S1-1…S1-9）完成，但同一文件 `:76` 的出口判据要求「现行文档无默认 0.1 矛盾表述；对外文档清单定稿」。实测 `docs/RELEASE-NOTES-v0.4.md` 仍有 6 处「默认仍为 0.1」，`examples-v0.4/README.md:3` 仍写「需显式 `--lang 0.4`；默认 0.1」，`docs/CHARTER.md:143` 仍称 `run-all --with-verify` 为「唯一回归基线」；对外清单（`docs/README.md:43`）也尚未在打包中落实。
4. **基线未封存，发布产物不可唯一复现。** `dist/chalk-0.4.0/MANIFEST.json` 只有 `gitRevision: "4c8d9ce"`（短哈希），**没有 dirty 标记、工作树摘要或完整提交哈希**；而实际构建输入包含 46 项未提交变更与未跟踪的 ADR-0029/0030、`tests-p2/`、`docs/0.2/data/p2/`。任何人用 `4c8d9ce` 都无法重建出当前包。
5. **核心语言实现方向干净，污染集中在交付外层。** `src/` 中未检出 Rulebase / annotations.json / tie_break / execution IR / bytecode 等旧方向残留；红线实测保持：**104 错误码、21 Host 方法、API 1.0、保留字仅 `IF`/`ELSE`/`VIEWER`、13 字段信封**。但 Rider 插件仍在正式注册旧 sidecar（annotations.json）模型，G3 五游戏证据仍是 `0.9-r1`（0.1 时代），Workbench 仍缺 ADR-0029 要求的结构编辑写回 `.chalk`。
6. **四件交付物均未达到对外发行条件。** 语言规范与解释器最接近，但被文档口径、MCP 合规、对外包边界与许可证拖住；Rider 与 Workbench 仍属功能未完成。对外口径只能维持「0.4（内部发布，对外发行准备中）」，BL-40 未签字。

## 1. 本轮实跑验证（全部为本轮真实输出）

| 验证项 | 命令 | 本轮结果 |
|---|---|---|
| 0.1 全量回归 | `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify` | **20/20 PASS**（131.7s） |
| 0.2 套件 | `node tests-v0.2/run.js` | **78/78 PASS** |
| 0.3 套件 | `node tests-v0.3/run.js` | **26/26 PASS** |
| 0.4 套件 | `node tests-v0.4/run.js` | **37/37 PASS**（含 T-61 发布包校验） |
| R5 可见性套件 | `node tests-r5/run.js` | **34/34 PASS** |
| P2 收口套件 | `node tests-p2/run.js` | **6/6 PASS** |
| 文档链接门禁 | `node scripts/check-doc-links.js` | `files=223 checked=1729 broken=0` PASS |
| 禁游戏术语扫描 | `node scripts/scan-no-game-terms.js` | `files=28 hits=0` PASS |
| Rider 插件构建与测试 | `JAVA_HOME='C:\Program Files\Java\jdk-21' bash plugins/rider-chalk/gradlew -p plugins/rider-chalk test buildPlugin --console=plain` | **BUILD SUCCESSFUL**；JUnit **30/30**（RuleAnnotations 10、Smoke 2、Syntax02 10、Syntax040 8） |
| 0.4 发布包 | `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/package-release-04.js --json` | 退出 0；**1302 文件**、14 步 zip 解压冒烟全 ok |

本轮日志：`round2-suites.log`、`round2-rider-build.log`、`round2-package04.log`。

补充说明：
- Rider 的 Gradle 构建目录因仓库路径含 `[`/`]` 被 `build.gradle.kts:17-20` 重定向到 `%TEMP%/chalk-rider-build/`，产物为 `chalk-rider-0.4.0.zip`（1,845,076 字节），测试报告在 `%TEMP%/chalk-rider-build/test-results/test/`；仓库内 `plugins/rider-chalk/build/` 为空是预期行为，不是构建失败。
- Workbench 独立包 `scripts/package-workbench.js --json` 冒烟通过，但包版本仍为 **0.1.0**（`dist/chalk-workbench-v0.1/MANIFEST.json`：`version: "0.1.0"`、`layout.examples: "examples/"`、手册仍为 v0.1 口径），未按 ADR-0029 的 0.4 交付口径升级。

## 2. 第一轮结论复核表

| 第一轮判断 | 本轮复核 | 依据 |
|---|---|---|
| Workbench 缺结构编辑写 `.chalk` | **成立** | `workbench/server.js:9-14` 自述后端只做静态文件 + `POST /api/invoke` 透传；只读白名单 17 个方法、写白名单 4 个方法（`command.execute`/`save.save`/`save.load`/`save.migrate`，`server.js:63-68`）；无源码保存端点 |
| Rider 旧 sidecar 污染 | **成立且仍活跃** | `plugin.xml:54-61` 仍注册 JSON annotator/completion/reference contributor；`src/main/kotlin/dev/chalk/rider/rule/` 下 6 个旧模型文件；`RuleAnnotationsTest` 10 项仍在跑；`README.md:5` 把已归档 16/17 号研究与 ADR-0024 称「权威口径」 |
| G3 仍是 0.1 证据 | **成立** | `docs/0.2/data/exp05` 下 11 个结果全部 `"languageVersion": "0.9-r1"`；`examples-v0.4/` 仅 `minesweeper/`、`tictactoe/`；`docs/CHALK-0.2-GOALS.md` 仍把 G3 标完成 |
| 发布包边界不合格 | **成立（需精确表述）** | 内部 0.4 包含 `docs/0.2/` 497 文件、`docs/trial/` 212、`docs/archive/` 81、`prototypes/` 48；与 `docs/README.md:43` 对外清单冲突；`tests-p2` 不在 `INCLUDE_DIRS`（`package-release-04.js:40-45`），包内 `verify` 无 P2 项 |
| 默认版本文档冲突 | **成立** | 见 §0.3 与 §3 P2-1 |
| 基线为混合工作树 | **成立且已数值化** | 46 项未封存、HEAD `4c8d9ce`；`NEXT-STEPS.md:3` 仍写基线 `1518e85`，已过期 |
| MCP「未做真实客户端联调」 | **需升级为 P0 合规缺陷** | 见 §3 P0-1 |
| G3 零改解释器 / 0 新关键字等红线 | **保持** | 六套套件与代码核对通过 |

## 3. 新发现与问题定级

### P0（阻塞：不修就不能声称可用或可复现）

**P0-1 MCP 2026-07-28 协议实现不合规，且测试固化了错误形状。**
- 官方规范（`modelcontextprotocol.io/specification/2026-07-28` 的 mrtr / tools / changelog 页）要求：MRTR 的 `inputRequests`/`inputResponses` 是以请求键为键的**对象映射**；`server/discover`、`tools/list`、`resources/list`、`resources/read` 结果必须带 `ttlMs` 与 `cacheScope`；`ping` 已被删除；工具执行/业务失败应以 `isError:true` 返回。
- 独立 stdio 探针（`round2-mcp-probe.js` → `round2-mcp-probe.json`，`--enable-write`，夹具 `examples-v0.4/tictactoe`）实测：
  - `discover`、`tools/list`、`resources/list`、`resources/read` 的 `ttlMs`、`cacheScope` 均为 `null`；
  - `ping` 被接受且返回 `{}`；
  - 首次写审批返回 `inputRequests` 类型为 `"array"`，元素键为 `type/requestId/mode/message/requestedSchema`；
  - 以官方映射形状、新 JSON-RPC id 重试后，服务返回 `E_APPROVAL_REQUIRED` / `response_missing`，`isError:false`，写入未执行（`finalRevision:0`）；
  - 业务错误（`E_HOST_UNKNOWN_WORKSPACE`）同样返回 `isError:false`。
- 测试侧原因：`tests/mcp/run.js:892-895、1057-1060` 断言数组型形状，`:671-673` 断言 `ping` 存在，`:486-492` 等断言业务失败 `isError:false`。因此「MCP 33 项全绿」只证明实现与自造断言一致。
- 处置：**先按官方 2026-07-28 修实现与测试**；是否再为旧客户端加 `initialize` 适配层是之后的独立决策，不能用「加兼容层」掩盖当前协议不合规；`docs/MCP-INTEGRATION.md` 与 ADR-0019（仍为 Proposed，`docs/adr/0019-...md:3`）需同步勘误并转 Accepted。

**P0-2 审计与构建基线未封存，发布产物不可唯一复现。**
- 工作树 40 个已修改文件 + 6 个未跟踪路径（`docs/adr/0029-...md`、`docs/adr/0030-...md`、`docs/0.2/data/p2/`、`tests-p2/`、本轮证据）。
- `scripts/package-release-04.js:483-501` 只采集 `git rev-parse --short HEAD`；`dist/chalk-0.4.0/MANIFEST.json` 无 dirty 标志、无工作树摘要、无完整提交哈希。
- 处置：全部变更提交（或至少打基线标签）后重打包；MANIFEST 增加 `gitRevisionFull`、`dirty`、`sourceDigest`（或等价字段），并在包内写入构建输入摘要。否则后续所有「验证通过」都只对某台机器上的未提交状态成立。

### P1（对外发行前必须解决）

**P1-1 「阶段 1 已完成」与出口判据矛盾，计划入口已失真。**
- `NEXT-STEPS.md:3` 基线写 `1518e85`（实际 `4c8d9ce`）；`:6` 宣布阶段 1 完成；`:76` 的出口判据却包含未满足项：现行文档仍有多处「默认 0.1」、对外文档清单未落到打包、`tests-p2` 不在包内且未进 `MANIFEST.verify`。
- 处罚：不能以「阶段 1 完成」作为进入阶段 2 的依据；`NEXT-STEPS.md` 必须重写状态与顺序（见 §7）。

**P1-2 发布包边界未按对外清单拆分，且漏收阶段 1 套件。**
- 包内：`docs/0.2/` 497、`docs/trial/` 212、`docs/archive/` 81、`prototypes/` 48；`tests-p2` 0 文件；`verify` 只有 v04/v03/v02/R5/0.1/demo/docLinks/relabel/prove。
- `docs/README.md:43` 明确 `docs/0.2/**`、`docs/archive/**`、`docs/trial/**` 不进对外包。当前包只能定位为**内部构建**，不得直接作为对外交付物；阶段 4 需单独出对外包，或先改 `EXCLUDE_PREFIXES` 并补 P2 校验。另：`prototypes/` 是否对外需裁决（现清单未列，但包内 48 文件）。

**P1-3 Rider 仍把已废弃的 annotations.json 模型作为正式功能与权威口径。**
- `plugin.xml:54-61` 注册 JSON annotator / completion / reference contributor；`rule/` 下 `AnnotationsSupport.kt`、`ChalkAnnotationsAnnotator.kt`、`ChalkAnnotationsCompletionContributor.kt`、`ChalkAnnotationsReferenceContributor.kt`、`RuleChecks.kt`、`RuleModel.kt`；`RuleAnnotationsTest` 10/10 仍在门禁内；`README.md:5` 指向已归档的 16/17 号研究与 ADR-0024。
- 与 ADR-0030（规则即声明制品，旧 §4 主线不恢复）冲突，构成正式交付物内的方向污染。应移除或明确降级为归档示例，并重写 README；不得让 `annotations.json` 继续成为插件用户可见能力。

**P1-4 G3 五类游戏双实现未承接至 0.4。**
- `docs/0.2/data/exp05/` 11 个探针结果均为 `0.9-r1`；`examples-v0.4/` 仅 2 个示例；`docs/CHALK-0.2-GOALS.md` 的 G3 完成声明与实际证据版本脱节。至少需在 0.4 下覆盖五类游戏核心规则片段并接入 `tests-v0.4/`（零改解释器），或把 G3 状态改回未完成/历史完成（0.1 时点）。

**P1-5 解释器之外的交付物能力缺口。**
- Workbench：17 只读 + 4 写方法，均走 `/api/invoke`；无结构编辑、无语言层校验后的 `.chalk` 写回；包版本 0.1.0、手册仍 v0.1、启动示例仍 `examples/buy-item`。与 ADR-0029 的「结构编辑写 `.chalk`、数据写入只走 `COMMAND`」差一个核心能力，且未升到 0.4 口径。
- Rider：旧模型占位，且 README 声称已复制到 `plugins/rider-chalk/dist/` 的 zip 实际不存在（该目录被 gitignore，当前工作区无文件；属 P3 级声明不实，但需改为可复跑产物路径或删掉该句）。

**P1-6 对外发行法务材料缺失。**
- 仓库根无 `LICENSE*` / `NOTICE*` / `COPYING*`；而 ADR-0029 自列对外发行前需补许可证与第三方说明。四件交付物对外发行前必须补齐。

### P2（一致性与治理）

**P2-1 现行文档仍残留旧默认版本与旧基线口径。**
- `docs/RELEASE-NOTES-v0.4.md:5、10、32、86、122、205` 写「默认语言版本仍为 0.1」；虽有 `:15` 覆盖注记，但快速开始、正文、已知限制未同步，属于「旧正文 + 覆盖注记」而非收口。
- `examples-v0.4/README.md:3` 写「需显式 `--lang 0.4`；默认 0.1」。
- `docs/CHARTER.md:143` 称 `run-all --with-verify` 为「唯一回归基线」，与多版本多套件体系不符。
- `docs/VERSIONING.md` 多处历史段落（`:11、36、44、50、57、61、63、70、78、90、106`）仍以「默认 0.1」作现行表述；应明确标注为历史时点或移至历史区，不能与 §14 现行规则混读。
- `docs/WORKBENCH-MANUAL.md:19、66` 仍写 v0.1 范围与缺省 0.1；`README.md:33` 把 Workbench 的最终边界（结构编辑写 `.chalk`）与现状并列，易被读成已实现。

**P2-2 ADR-0019 状态仍是 Proposed，但相应协议行为已进入代码、规范与测试。** 决策状态与实施状态不一致；本轮又发现它未覆盖 MRTR 映射、缓存字段、`ping` 删除、`isError` 语义，需出新 ADR 或修订案并转 Accepted。

**P2-3 发布包校验未覆盖阶段 1 套件。** `MANIFEST.verify` 与 14 步冒烟均无 `tests-p2`，意味着包内证据与「阶段 1 完成」声明之间缺少可复跑闭环。

### P3（低）

- `plugins/rider-chalk/README.md:46` 的 `dist/` 复制声明与磁盘不符。
- Gradle 日志首行 `xargs: environment is too large for exec` 为运行环境噪声，不影响构建结果，但会污染证据日志。
- `NEXT-STEPS.md:3` 基线哈希过期（归并到 P1-1 处理）。

## 4. 四件交付物真实完成度

| 交付物 | 现状 | 距对外发行还差 |
|---|---|---|
| 0.4 语言规范 | 卷 A/卷 B 结构完整；0.1–0.4 内嵌链与 104 错误码/21 方法/13 字段红线由套件核验 | 现行文档口径统一（P2-1）；G3 证据重挂 0.4（P1-4）；BL-40 未签字 |
| 解释器（Host/CLI/MCP） | 六套回归全绿；CLI 默认 0.4、0.1 可显式回退 | MCP 协议合规（P0-1）；许可证（P1-6）；对外包边界（P1-2）；基线封存（P0-2） |
| Rider 插件 | 可构建，30/30 测试通过，产出 0.4.0 zip | 清除旧 sidecar 模型与权威口径（P1-3）；README/产物路径修正；对外安装验证 |
| Workbench | 只读浏览 + 查询 + 4 类写方法（命令/存档）MVP 可用 | 结构编辑写回 `.chalk`（P1-5）；升 0.4 版本与手册；补结构编辑回归 |

## 5. 方向裁决

- **保留**：唯一解释器直解 AST、无 IR/字节码；三门一体；规则即声明制品（ADR-0030）；0 新错误码/保留字/Host 方法/13 字段信封；可见性读路径裁剪与缺视角 fail-closed；Workbench「数据写入只走 COMMAND」。
- **修正**：MCP 2026-07-28 实现与测试（先合规，后兼容）；Rider 交付面；发布包清单与校验；文档口径。
- **合并**：第一轮「MCP 未联调」与本轮「MCP 协议不合规」合并为同一 P0，不再单列「联调」为阶段 2 才做的事。
- **废弃**：Rider 的 `annotations.json` sidecar 正式支持与「16/17 号研究 + ADR-0024 权威口径」表述；不恢复 Rule 五元组、Page/Rulebase、运行期规则对象。
- **待确认**：① 2026-07-28 合规之后是否另做旧客户端 `initialize` 适配层；② Workbench 结构编辑的最小落点（源文件写回与语言层校验的边界）；③ 许可证选型与第三方声明；④ `prototypes/` 是否进对外包；⑤ G3 五游戏在 0.4 重做的最小闭环（以 0.4 示例 + `tests-v0.4` 为准）。

## 6. 整改顺序（含依赖）

**阶段 0 — 基线封存（立即，P0-2）**
1. 提交全部 40 个修改文件与 6 个未跟踪路径；打基线标签。
2. 发布包 MANIFEST 增加完整提交哈希、dirty 标志、源摘要；修复 `NEXT-STEPS.md` 基线哈希。
3. 退出判据：从标签可重建出与包内文件摘要一致的产物。

**阶段 1 — 对外硬门槛（P0-1、P1-2、P1-6、P2-1、P2-2）**
1. MCP 按官方 2026-07-28 修：MRTR 映射、`ttlMs`/`cacheScope`、删除 `ping`、`isError:true`；同步改测试断言；重跑独立探针与真实客户端。
2. 现行文档口径统一：RELEASE-NOTES-v0.4 正文、examples-v0.4 README、CHARTER、VERSIONING 历史段落、WORKBENCH-MANUAL、README。
3. 对外包按 `docs/README.md:43` 拆分；补 `tests-p2` 校验或明确阶段 1 套件归属。
4. 补 LICENSE / NOTICE；ADR-0019 修订并转 Accepted。
5. 退出判据：探针不再出现 §3 P0-1 的 4 类偏差；文档无矛盾表述；对外包不含禁用目录；许可证在位。

**阶段 2 — 交付物能力（P1-1、P1-3、P1-4、P1-5）**
1. 重写 `NEXT-STEPS.md` 状态（撤销「阶段 1 已完成」或改为「阶段 1 部分完成」并列未满足项）。
2. Rider：移除/归档 sidecar 旧模型，README 改为 0.4 唯一口径，补可复跑安装包路径与验证。
3. 五类游戏 0.4 双实现示例 + `tests-v0.4` 回归；更新 G3 状态。
4. Workbench：结构编辑写 `.chalk` + 语言层校验 + 回归；版本/手册升 0.4。
5. 退出判据：四件交付物各有一条从干净基线可复跑的验证命令与真实输出。

**阶段 3 — 对外发布（可选兼容与发布材料）**
- 旧客户端适配层决策、发布说明、BL-40 外部评审签字；完成后才可改用「CHALK 0.4 对外发行（非 1.0；BL-40 已签字）」口径。

## 7. 唯一后续开发入口

**唯一入口仍是 `NEXT-STEPS.md`，但必须先修正它，且不得另起并行计划文档。**

下一次改动（阶段 0 的第 1 步，建议由下一轮直接执行）：
1. 把 `:3` 基线改为实际封存提交的完整哈希；
2. 把 `:6` 「阶段 1 已完成」改为「阶段 1 部分完成」，列明未满足的出口项（P0-1、P1-2、P2-1、P2-2）；
3. 把本轮 §6 的阶段 0–3 作为唯一任务序列写回，并把 P0-1（MCP 合规）置于阶段 1 首位、阶段 2 首位改为文档/包边界而非「MCP 联调」；
4. 所有「已完成」条目必须绑本轮可复跑命令与真实输出，不得沿用历史数字充作本轮证据。

## 8. 证据文件与复跑命令

本轮新增文件（均位于 `docs/audit/2027-01-01/`，不修改既有审计文件）：
- `ROUND2-AUDIT-REPORT.md`（本报告）
- `round2-mcp-probe.js`、`round2-mcp-probe.json`（独立 MCP stdio 探针与真实帧）
- `round2-suites.log`（六套回归 + 两门禁）
- `round2-rider-build.log`（Rider 构建日志）
- `round2-package04.log`（0.4 打包与 14 步冒烟日志）

复跑命令（仓库根目录）：
```bash
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify
node tests-v0.2/run.js
node tests-v0.3/run.js
node tests-v0.4/run.js
node tests-r5/run.js
node tests-p2/run.js
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
CODEBUDDY_SAFE_DELETE_ENABLED=0 node docs/audit/2027-01-01/round2-mcp-probe.js --out docs/audit/2027-01-01/round2-mcp-probe.json
JAVA_HOME='C:\Program Files\Java\jdk-21' PATH="/c/Program Files/Java/jdk-21/bin:$PATH" bash plugins/rider-chalk/gradlew -p plugins/rider-chalk test buildPlugin --console=plain
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/package-release-04.js --json
```
