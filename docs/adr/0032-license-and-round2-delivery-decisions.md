# ADR-0032：第二轮总控审计整改（许可证/对外包/Workbench 结构编辑/G3/Rider/基线封存）

- 状态：**Accepted（2027-01-01，项目方指示「第二轮报告剩下的 P0/P1/P2 也一起修了」）**
- 相关：[ADR-0029](0029-product-delivery-decisions.md)（D-DEL-1/2/3）、[ADR-0030](0030-axiom-a-rule-as-data-revision.md)（规则即声明制品）、[ADR-0031](0031-mcp-2026-07-28-conformance-round2.md)（P0-1 MCP 合规）、[VERSIONING.md §14](../VERSIONING.md)、`NEXT-STEPS.md`、`docs/audit/2027-01-01/ROUND2-AUDIT-REPORT.md`（第二轮总控审计报告，审计快照不进包）、[docs/README.md](../README.md)「对外文档清单」、CHALK-0.2-GOALS.md（原链接 `../CHALK-0.2-GOALS.md` 已归档）（G3）
- 性质：**交付外层与治理整改**（不改语言语义、不改 Host API 契约、不新增错误码 / 保留字 / Host 方法 / 信封字段；冻结区与历史证据不改）

## 问题

第二轮总控审计（2027-01-01，`ROUND2-AUDIT-REPORT.md` §3）在 P0-1 之外列出以下待整改项与 §5 待确认项：

1. **P0-2 / P1-1 基线未封存**：`NEXT-STEPS.md:3` 基线哈希过期（`1518e85`），工作树 46 项未封存；`MANIFEST.json` 只有短 `gitRevision`，无 `dirty` / 完整提交哈希 / 源摘要，包不可唯一复现；`:6` 的「阶段 1 已完成」与出口判据矛盾。
2. **P1-2 / P2-3 发布包边界与校验**：内部包含 `docs/0.2/`、`docs/trial/`、`docs/archive/`、`prototypes/` 等内部材料，与 `docs/README.md`「对外文档清单」冲突；`tests/p2` 未进包、未进 `MANIFEST.verify`、未进冒烟。
3. **P1-3 Rider 旧 sidecar 模型**：`plugin.xml` 仍注册 `annotations.json` 的 JSON annotator/completion/reference contributor，`rule/` 下 6 个旧模型文件与 `RuleAnnotationsTest`（10 项）仍在正式能力与测试门禁内，与 ADR-0030「规则即声明制品」冲突。
4. **P1-4 G3 仍是 0.1 证据**：`docs/0.2/data/exp05` 11 个探针结果为 `0.9-r1`，0.4 下无五类游戏闭环。
5. **P1-5 Workbench 能力与版本**：缺「结构编辑写 `.chalk` + 语言层校验写回」，独立包仍为 0.1.0、手册仍 v0.1、启动示例仍 `examples/buy-item`。
6. **P1-6 法务材料缺失**：仓库根无 `LICENSE` / `NOTICE`。
7. **P2-1 文档口径**：RELEASE-NOTES 正文、`examples-v0.4/README.md`、`CHARTER.md`「唯一回归基线」、`VERSIONING.md` 历史段落、`WORKBENCH-MANUAL.md`、`README.md` 残留旧默认 0.1 或旧现状口径。
8. **§5 待确认**：旧客户端 `initialize` 适配层、Workbench 结构编辑最小落点、许可证选型与第三方声明、`prototypes/` 是否进对外包、G3 0.4 最小闭环。

## 选项

| 决策项 | 选项 | 结论 |
|---|---|---|
| 许可证（§5-③） | A. MIT；B. Apache-2.0；C. 专有/暂不授权 | **采纳 A**：零第三方运行时依赖、单仓库自研源码，MIT 最简且与「内部发布、对外发行准备中」口径兼容；Gradle Wrapper（Apache-2.0）按原许可证在 `NOTICE` 声明 |
| 对外包边界（§5-④） | A. 保留单一内部包并在 README 说明不可对外；B. 拆为内部构建/测试包 + 对外分发包两个脚本 | **采纳 B**：`package-release-04.js` 定位内部构建/测试包；新增 `package-release-04-external.js` 按对外清单产出对外分发包；`prototypes/` **不进对外包**，留内部包 |
| Workbench 结构编辑落点（§5-②） | A. 前端直改工作区对象并写回；B. `.chalk` 源文件编辑 + `/api/source/validate` 校验 + `/api/source/save` 落盘（写模式 + `confirm:true`），数据写入仍只走 `COMMAND` | **采纳 B**（D-DEL-2 落地） |
| G3 0.4 闭环（§5-⑤） | A. 只恢复 G3 为「历史完成（0.1 时点）」；B. 在 `examples-v0.4/five-games/` 补五类游戏并在 0.4 下用 `tests/v0.4` T-62 验证 | **采纳 B**：同时标注 0.1 时点历史证据不改 |
| Rider 旧模型（P1-3） | A. 保留并标注「归档示例」；B. 彻底移除 `annotations.json` 与 JSON 依赖、测试删旧项、README 改为 0.4 唯一口径 | **采纳 B** |
| 旧客户端 `initialize` 适配层（§5-①） | A. 本轮顺手加兼容层；B. 不做，维持 ADR-0013 锁定的 2026-07-28 无状态协议，列为阶段 3 项目方另行决策项 | **采纳 B**：当前无外部 MCP 客户端消费者，加双形状/握手会增加 conformance 不可判定面 |
| 阶段 1 口状态（P1-1） | A. 维持「已完成」；B. 重写 `NEXT-STEPS.md` 为阶段 0–3 唯一任务序列，并如实标注已完成/未完成项与可复跑证据 | **采纳 B** |

## 决定（Accepted）

### D1 许可证与第三方声明（P1-6）

1. 仓库根新增 `LICENSE`（MIT，`Copyright (c) 2027 CHALK contributors`）与 `NOTICE`：声明项目采用 MIT；第三方组件仅列 Gradle Wrapper（Apache-2.0，仅用于构建 Rider 插件、不随运行时分发）以及 Node.js / JetBrains IntelliJ Platform（运行/构建前置，不随包分发）。
2. 对外分发包必须包含 `LICENSE` 与 `NOTICE`，冒烟设 `license-notice` 步校验在位；`docs/README.md`「对外文档清单」法务行指向两者。

### D2 发布包边界拆分与封存字段（P0-2 / P1-2 / P2-3）

1. **内部构建/测试包**（`scripts/package-release-04.js`）：供内部验证与复跑，含 `docs` 全量（除 `docs/audit`）、`lib/`、`examples-v0.4/`、`examples-v0.3/`、`examples/`、`tests-v0.2/`、`tests-v0.3/`、`tests/v0.4/`、`tests/r5/`、`tests/p2/`、`prototypes/` 等；新增 `tests/p2` 进包与 `verify.suiteP2`、`layout.testsP2`，冒烟由 14 步增至 **15 步**（新增 `suite-p2`：包内阶段 1 套件 6/6）。
2. **对外分发包**（新增 `scripts/package-release-04-external.js`）：按 `docs/README.md`「对外文档清单」收集 `src/`、`lib/`、`workbench/`、`migrations/`、`plugins/rider-chalk/`、`examples*`、`docs/spec/`、`docs/adr/`、`docs/manual/`、`docs/requirements/` 与对外文档/法务文件；**排除** `tests/`、`tests-v0.2/`、`tests-v0.3/`、`tests/v0.4/`、`tests/r5/`、`tests/p2/`、`prototypes/`、`video/`、`archive/`、`docs/0.2/`、`docs/archive/`、`docs/audit/`、`docs/trial/` 与打包脚本自身（另有漏网防御：混入即失败退出）。
3. **对外包状态**：`releaseStatus = "external-package"`、`deliveryStage = "0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）"`；**不**把对外包解释为已对外发行或 1.0；冒烟 4 步：`validate-0.4-tictactoe`、`validate-0.4-tetris`、`execute-0.4-place`、`license-notice`。
4. **封存字段**（两个包均写入 `MANIFEST.json`）：`gitRevisionFull`（40 位完整 commit）、`dirty`（打包时工作区是否有未提交改动）、`sourceDigest`（对源文件清单 `sha256  path` 行再 SHA-256）与 `sourceDigestScope`；内部包 scope 含 `src/ lib/ workbench/ examples-v0.4/ scripts/ docs/spec/ plugins/rider-chalk/`，对外包 scope 为 `src/ lib/ workbench/ examples-v0.4/ docs/spec/ plugins/rider-chalk/`。
5. **基线封存**：提交本 ADR 与全部整改变更并打标签 `baseline-round2-fix-2027-01-01`（实际提交日标签，以 `git tag` 为准）；再以 `dirty:false` 重建内部包与对外包，证据写入 `docs/0.2/data/round2-fix/`；`NEXT-STEPS.md` 基线改为该封存提交完整哈希。历史证据 `docs/0.2/data/release-0.4/` 保持 2026-12-31 时点不改。

### D3 Workbench 结构编辑（P1-5，D-DEL-2 落地）

1. 新增源文件端点（均在既有 `--root` 内、仅 `.chalk`、拒绝绝对路径 / `..` / 符号链接越界、上限 256 KiB）：
   - `GET /api/source?path=<rel>`：读取 `.chalk` 源文件（返回 `{ path, source, bytes, sha256 }`，同源校验）；
   - `POST /api/source/validate`：对候选源码做语言层校验（`loadModel` + 现有解析/语义分析，返回 `{ valid, code, message, diagnostics, summary }`；**不落盘**；语义/解析失败用既有 `E_*` 语言错误码，**0 新错误码**）；
   - `POST /api/source/save`：只读模式 → `403 E_WB_READONLY`；缺 `confirm:true` → `403 E_WB_CONFIRM_REQUIRED`；校验失败 → `422` 且 `written:false`、文件字节不变；校验通过 → 同目录临时文件 + 原子重命名写回 `.chalk`，返回新 `sha256`。
2. 边界（ADR-0029 D-DEL-2）：结构编辑只写 `.chalk` 源文件；**数据写入仍只走 `COMMAND`**（`command.execute` / `command.dryRun` 等既有 Host 写方法，`invokeWrite` + `confirm:true` 不变）；不提供绕过规则/约束/revision/存档/重放的改行接口。
3. 前端第 7 面板「结构编辑（.chalk 源文件）」：载入 / 校验 / 保存；保存需确认对话框并受 `enableWrite` 门控；仅复用既有 `/api/source*`；保持 e2e A04 安全约束（无 `innerHTML`/`eval`/外链等）。
4. 证据：新增 `tests/workbench/structure-edit.js` **7/7**（H01 只读载入与路径拒绝、H02 只读校验合法/非法且文件哈希不变、H03 只读 save 拒绝、H04 写模式缺 confirm 拒绝、H05 写模式非法源码 422 不落盘、H06 写模式合法保存后 `workspace.open`/`objects.describe`/`command.execute` 可见且 `lib.chalk` 不变、H07 跨源 403 与前端 testid/标记断言）；旧 `tests/workbench/e2e.js` 37/37 回归通过。
5. `scripts/package-workbench.js` 升 **0.4.0**（`dist/chalk-workbench-v0.4`，随包 `lib/` + `examples-v0.4/`，冒烟根 `examples-v0.4/tictactoe`）；`docs/WORKBENCH-MANUAL.md` 与 `docs/manual/workbench.html` 升 0.4 并补结构编辑章节/接口表/错误码；`README.md:33` 改为「已实现」表述。

### D4 G3 五类游戏在 0.4 下复核（P1-4）

1. 新增 `examples-v0.4/five-games/{chess,doudizhu,tetris,xiangqi,zhajinhua}/`（各含 `system.chalk` + `content.chalkc`，0.4 写法、零改解释器、零游戏专用关键字）。
2. 新增 `tests/v0.4/t62-five-games.js`（T-62-01…05，**5/5**）：每个游戏运行 0.4 validate、关键查询、`prove`、成功命令提交（revision 0 → 1）、失败分支（不合法行动不改变状态）；注册进 `tests/v0.4/run.js`。
3. `docs/CHALK-0.2-GOALS.md` G3 状态改为「已完成（0.1 时点 + 0.4 复核）」；历史 `docs/0.2/data/exp05/` 0.1 探针证据不改。

### D5 Rider 插件移除旧 sidecar 模型（P1-3）

1. 删除 `plugins/rider-chalk/src/main/kotlin/dev/chalk/rider/rule/` 6 个旧模型文件、`RuleAnnotationsTest.kt`（10 项）与 `samples/chalk-demo/annotations.json`。
2. `plugin.xml` 删除 `com.intellij.modules.json` 依赖与 JSON annotator / completion / reference contributor 注册；`build.gradle.kts` 删除 `bundledPlugin("com.intellij.modules.json")`，插件依赖只剩 `com.intellij.modules.platform`。
3. `plugins/rider-chalk/README.md` 重写为 0.4.0 唯一口径（指向 `docs/spec/CHALK-SPEC-v0.4.md` 现行权威；移除历史 16/17 号与 ADR-0024「权威」表述；产物路径改为实测 `%TEMP%/chalk-rider-build/distributions/chalk-rider-0.4.0.zip`；JUnit **20/20** = `SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8）。
4. 旧 0.2 标注能力不再作为插件用户可见功能；`docs/0.2/` 历史设计书仅作历史引用。

### D6 文档口径统一（P2-1 / P2-2）

1. 默认语言版本以 [VERSIONING.md §14](../VERSIONING.md) 与 ADR-0029 为准：自 2027-01-01 为 **0.4**，0.1 冻结基线需显式回退；`docs/VERSIONING.md` §1–§13 历史段落保留原文并标明时点，§14 为现行。
2. `docs/RELEASE-NOTES-v0.4.md`：版本表、快速开始、迁移、验证表、限制、证据索引同步为 0.4 默认口径与整改后计数；保留 2026-12-31 时点历史的明确标注（`30/30`、`37/37` 等仅作历史时点记录）。
3. `docs/CHARTER.md` 将 `run-all --with-verify` 的「唯一回归基线」改为「0.1 冻结面回归基线」并说明多版本多套件体系；`examples-v0.4/README.md` 去掉「默认 0.1」；`README.md:33` 与 `docs/WORKBENCH-MANUAL.md` / `docs/manual/workbench.html` 已按 D3 更新。
4. `tests/v0.4/README.md`、`docs/adr/README.md` 同步计数与索引；ROUND2 报告保持只读不改。

### D7 不变量与边界

- 0 新错误码（104 行）、0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）、0 新 Host 方法（21）、13 字段信封不变；`v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链不断；冻结区（`docs/spec/CHALK-SPEC-v0.1.md`、`tests/` 主体、`examples/`、`scripts/package-release.js`、`scripts/package-release-03.js`、`docs/0.2/data/release-0.3/`、`docs/0.2/data/r3/`、`docs/0.2/data/release-0.4/`）与 `docs/audit/**` 不原地修改。
- 旧方向不恢复（ADR-0030）；`docs/CHARTER.md` §4/§8 维持挂起；`prototypes/` 仅内部包；不做 `initialize` 适配层（阶段 3 另行决策）。
- 对外口径仍为「0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）」，不得称已对外发行 / 1.0 / 正式发布。

## 理由

1. 审计把「内部自验全绿」与「对外可交付」的差距主要归因于交付外层（口径、包边界、法务、封存、旧模型残留），这些都能在不改语言语义与 Host 契约的前提下修复，风险面可控。
2. 双包拆分让内部证据链保持自包含（tests/p2 进内部包、15 步冒烟），同时对外包只含四件交付物与对外清单，避免把 `docs/0.2/` / `prototypes/` 等内部材料带给外部用户。
3. Workbench 以 `.chalk` 源文件为结构编辑落点、校验与数据写回分离，直接落实 D-DEL-2，不新增错误码与 Host 方法，保持「规则是唯一修改入口」。
4. Rider 删旧 sidecar 是方向一致性要求：声明制品路线下不应保留 JSON 规则模型作为正式功能；删除后插件依赖收敛到 platform 单依赖，JUnit 由 30 降为 20（删 10 项旧模型测试）但口径唯一。
5. MIT + 完整 NOTICE 是最低摩擦的对外法务基线；Gradle Wrapper 按其 Apache-2.0 声明，不分发 Node/JetBrains 运行时。

## 代价与风险

- 对外包不含 `tests*` 与 `docs/0.2/`：外部用户无法在本包内运行完整套件；内部验证仍用内部包（含 tests/p2、15 步冒烟）。对外可复跑命令由 `MANIFEST.verify` 给出（validate / run / workbench）。
- Rider 移除旧规则标注能力：此前依赖 `annotations.json` 体验的用户需改用语言层校验（CLI / Host 核心）；旧测试项删除后 JUnit 计数从 30 降为 20，属预期变更。
- Workbench 结构编辑只写 `.chalk` 源文件，不替代数据编辑；批量修数仍需 `COMMAND` 或外部脚本（D-DEL-2 的既定成本）。
- `sourceDigest` 覆盖范围只含交付源输入，不含测试/证据/全量 docs；重建校验以 `filesDigest`（全量）与 `sourceDigest`（源输入）并用。
- 旧客户端 `initialize` 适配层未做：若后续出现外部 2026-07-28 兼容性需求，需在阶段 3 单独立项与定口径，不得以兼容层掩盖协议形状。（2027-01-01 由 [ADR-0033](0033-mcp-legacy-initialize-adapter.md) 取代：已做 opt-in 适配层，默认行为不变）
- BL-40 外部评审签字仍未执行；本 ADR 不改变对外宣称口径。

## 验证方式

```bash
# 套件与门禁（2027-01-01 整改后实测）
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify      # 20/20
node tests-v0.2/run.js                                                       # 78/78
node tests-v0.3/run.js                                                       # 26/26
node tests/v0.4/run.js                                                       # 43/43（含 T-61-01…09、T-62-01…05）
node tests/r5/run.js                                                         # 34/34
node tests/p2/run.js                                                         # 6/6
node tests/workbench/e2e.js                                                  # 37/37
node tests/workbench/structure-edit.js                                       # 7/7
node scripts/check-doc-links.js                                              # broken=0
node scripts/scan-no-game-terms.js                                           # hits=0
node scripts/package-workbench.js                                            # PACK PASS + PACK SMOKE
node scripts/package-release-04.js --json                                    # 15 步冒烟 + MANIFEST 封存字段
node scripts/package-release-04-external.js --json                           # 对外包 4 步冒烟
# Rider 插件（仓库路径含 [] 时构建目录重定向到 %TEMP%/chalk-rider-build）
JAVA_HOME="C:/Program Files/Java/jdk-21" bash ./gradlew test buildPlugin --console=plain  # 20/20
```

证据归档：`docs/0.2/data/round2-fix/`（README.md、pack04-internal.txt、pack04-external.txt、suites 输出、rider-gradle.txt 等）；随包 MANIFEST 的 `gitRevisionFull` / `dirty` / `sourceDigest` 与 `filesDigest`。

## 变更影响

- 根目录：`LICENSE`、`NOTICE`、`README.md`（:33）、`NEXT-STEPS.md`（基线/阶段 0–3/关闭记录）。
- 打包：`scripts/package-release-04.js`、`scripts/package-release-04-external.js`（新）、`scripts/package-workbench.js`。
- Workbench：`workbench/server.js`、`workbench/public/index.html`、`workbench/public/app.js`、`docs/WORKBENCH-MANUAL.md`、`docs/manual/workbench.html`。
- Rider：`plugins/rider-chalk/{plugin.xml 等价物 src/main/resources/META-INF/plugin.xml, build.gradle.kts, README.md, samples, src/main/kotlin/..., src/test/kotlin/...}`（删 `rule/` 与 `RuleAnnotationsTest.kt`）。
- 示例与测试：`examples-v0.4/five-games/**`、`examples-v0.4/README.md`、`tests/v0.4/{t60-r6.js,t61-package04.js,t62-five-games.js,run.js,README.md}`、`tests/workbench/structure-edit.js`、`tests/p2/`（不改）。
- 文档：`docs/RELEASE-NOTES-v0.4.md`、`docs/VERSIONING.md`、`docs/CHARTER.md`、`docs/README.md`、`docs/CHALK-0.2-GOALS.md`、`docs/adr/README.md`、本 ADR、`docs/0.2/data/round2-fix/**`。
- 不触碰：`docs/spec/**`（卷 A/卷 B 不动）、`src/**`（仅既有宿主校验路径复用，不改契约）、`lib/**`、`tests/**`、`examples/**`（0.1 冻结区）、`scripts/package-release.js`、`scripts/package-release-03.js`、`docs/audit/**`、历史证据目录。
