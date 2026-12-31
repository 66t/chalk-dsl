# R3 迁移证据（docs/0.2/data/r3）

对应：R3/RM-31（示例 + 新游戏接入迁移）、R3/RM-32（golden/测试更新）、R3/RM-33（文档/演示/插件样本同步）、R3/RM-34（Rider 插件 0.2 语言面）、R3/RM-35（0.2 发布包与发布说明；R3 收口）。

| 文件 | 内容 | 复跑命令 |
|---|---|---|
| `rm31-summary.json` | `examples-v0.2/` 8 套（7 迁移 + 井字棋）的 validate 与模型摘要（规则/约束/操作/命令/分层/表） | `node tests-v0.2/run.js`（T-31-01/02 断言同源） |
| `rm31-v02-suite.txt` | 0.2 套件 **55/55**（T-14 18 / T-06 12 / T-07 16 / T-31 9） | `node tests-v0.2/run.js` |
| `rm31-v01-full-reg.txt` | 0.1 全量回归 **20/20**（`run-all --with-verify`，elapsedMs=198233） | `node scripts/run-all.js --with-verify` |
| `rm32-landing-map.md` | 01 §5.1「测试/golden」13 处落点 → 0.2 golden 用例的逐项映射（0.1 归档保留、0.2 钳制期望、T-32 断言归属） | 对照阅读 |
| `rm32-summary.json` | 0.2 golden 13 用例 / 127 步的结构化证据（约束数、溢出钳 0 结果、0.1↔0.2 行为等价、0.1 golden 归档保留、套件 63/63） | `node tests-v0.2/golden/run.js`（T-32-01 同源） |
| `rm32-golden-v02.txt` | 0.2 golden 全量输出 **13/13**（127 步，双跑字节一致） | `node tests-v0.2/golden/run.js` |
| `rm32-v02-suite.txt` | 0.2 套件 **63/63**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8） | `node tests-v0.2/run.js` |
| `rm32-v01-full-reg.txt` | 0.1 全量回归 **20/20**（`run-all --with-verify`） | `node scripts/run-all.js --with-verify` |
| `rm33-landing-map.md` | 01 §5.1「文档/演示/插件样本」落点（文档 13 记数、复核 16 点 + 演示 2 + 插件 3）→ 0.2 同步处置（0.1 原文保留 + 版本注记 / 插件样本迁移 / 0.2 边界演示） | 对照阅读 |
| `rm33-summary.json` | 文档/演示/插件同步的结构化证据（注记数、插件样本 0.2 valid / 0.1 门控、0.2 边界演示 7 步 47 断言、0.1 演示 48 步 291 断言、套件 70/70、0.1 全量 20/20） | `node tests-v0.2/run.js`（T-33 同源） |
| `rm33-v02-suite.txt` | 0.2 套件 **70/70**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7） | `node tests-v0.2/run.js` |
| `rm33-v01-full-reg.txt` | 0.1 全量回归 **20/20**（`run-all --with-verify`，elapsedMs=194298；R5-1 演示 48 步 / 291 断言） | `node scripts/run-all.js --with-verify` |
| `rm34-gradle-test.txt` | Rider 插件 `./gradlew test buildPlugin --rerun-tasks --console=plain` 全量：JUnit **22/22**（RuleAnnotationsTest 10 + SmokeTest 2 + Syntax02Test 10），`BUILD SUCCESSFUL` | `cd plugins/rider-chalk && ./gradlew test buildPlugin --rerun-tasks --console=plain` |
| `rm34-summary.json` | RM-34 结构化证据（改动/新增文件、10 个新用例、插件版本 0.2.1、可安装包 `chalk-rider-0.2.1.zip`、0.2 套件 70/70、0.1 全量、未动面） | 见 summary 各字段 |
| `rm34-v01-full-reg.txt` | 0.1 全量回归 **20/20**（`run-all --with-verify`） | `node scripts/run-all.js --with-verify` |
| `rm35-landing-map.md` | RM-35 落点映射：Gate R3 三条判据 → 规范单文件 / 发布说明 / 发布包 / T-35 证据；交付物清单、0.1 冻结面、T-35-01…08 判定口径 | 对照阅读 |
| `rm35-pack.txt` | 发布包正式打包输出：`PACK PASS files=265 bytes=3590825 out=dist/chalk-0.2.0 zip=dist/chalk-0.2.0.zip zipBytes=1105597 zipEntries=266 filesDigest=76f0a1076a89a09f …`，`PACK SMOKE validate-0.1=ok validate-0.2=ok demo-boundary-02=ok golden-0.2=ok` | `node scripts/package-release.js` |
| `rm35-summary.json` | RM-35 结构化证据（schema `chalk-rm35-evidence/1`：规范单文件与卷 B 逐字一致、发布包 MANIFEST/文件数/字节/zip、0.2 套件 78/78、0.1 全量 20/20、文档门禁、Gate R3 三判据） | `node tests-v0.2/run.js`（T-35 同源） |
| `rm35-v02-suite.txt` | 0.2 套件 **78/78**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7 / T-35 8） | `node tests-v0.2/run.js` |
| `rm35-v01-full-reg.txt` | 0.1 全量回归 **20/20**（`run-all --with-verify`） | `node scripts/run-all.js --with-verify` |

## 关键结论（E1，RM-31）

- **迁移面**：`examples-v0.2/` 新增 8 个目录；`battle`/`card`/`pokemon`/`dnd` 改为 0.2 写法（`IF/ELSE` 条件糖 + `CLAMP`/`MAX` 截断），`quest`/`buy-item`/`mud` 原样兼容（不变量判定记于 `examples-v0.2/README.md`），`tictactoe/` 为井字棋新游戏接入。
- **规则数不变**：`IF/ELSE` 脱糖后规则语句数与 0.1 相同（battle 7、card 2、pokemon 10、dnd 11），说明糖写法与手写同名规则并集等价。
- **HP 溢出约束删除**：battle 1→0、card 2→1、pokemon 3→2、dnd 6→4；溢出伤害在 0.2 下钳 0 提交（0.1 是 `E_INVARIANT` 回滚）。`quest` 负奖励内容仍 `E_INVARIANT`（`NonNegativeInventory`）。
- **0.1 冻结面未动**：`examples/`、`tests/`、golden 均未修改，0.1 全量回归保持 20/20。
- **版本门控**：迁移写法在默认 0.1 下被拒（battle/dnd/pokemon `E_PARSE_EXPECTED`；card `E_SEM_AGG_POSITION`）；未改集合（quest/buy-item/mud/tictactoe）0.1 仍可装载。

## 关键结论（E1，RM-32）

- **0.2 golden**：`tests-v0.2/golden/` 13 用例 / 127 步（9 个与 0.1 同名的迁移用例 + `battle-overflow` / `card-overflow` / `pokemon-overflow` 三个溢出钳 0 对照 + `tictactoe-place`），`lang="0.2"` 双跑字节一致、与固定期望一致。
- **不再断言溢出回滚**：0.2 期望全文无 `HpNonNegative` / `EnemyHpNonNegative` / `MonsterHpNonNegative`；`E_INVARIANT` 仅剩 `quest-bad-reward`（`NonNegativeInventory`，真不变量）。三组溢出均为 committed：battle 40→0（mp 30→20、turn+1）、card 5→0（mana 3→0、`EnemyDown=[1]`）、pokemon 80→2→0（PP 15→14→13，随后 `award_exp` 可发）。
- **行为等价**：0.1↔0.2 同名 9 用例剥掉语言版本/约束清单/路径/requestId 后逐步骤深度相等；约束精简只见于预期内变化（battle 0、card 1、pokemon 2、dnd 4）。
- **0.1 归档保留**：`tests/golden/expected/` 10 文件与 0.1 测试 13 处落点原样未改（`battle-rollback` 仍为 `E_INVARIANT`/`HpNonNegative`）。
- **测试**：`tests-v0.2/t32-golden.js` T-32-01…08 **8/8**；0.2 套件 **63/63**；0.1 全量 **20/20**。

## 关键结论（E1，RM-33）

- **0.1 文档不改原文**：教程 / 书 / 手册正文与代码片段保留 0.1 原文（`HpNonNegative` 仍在）；顶部注记更新为「0.2 已实现」并给出 `CLAMP(target_hp - damage, 0, target_max_hp)`、`IF/ELSE`、`examples-v0.2` 与 13 §3/§4 链接；教程 3 / 书 2 / 手册 4 处「0.2 版本注记」（手册补首注）。v0.1 规范冻结未动（`HpNonNeg` / `CON-01` 保留）。
- **插件样本迁移**：`chalk-demo/battle/system.chalk` 删除 `HpNonNegative`（约束 1→0），`Damage`/`NextTurn` 改 `IF/ELSE`，`new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`（`REQUIRES` 增绑 `target_max_hp`）；0.2 validate valid（rules 7 / constraints 0 / operations 3 / commands 3），0.1 被拒 `E_PARSE_EXPECTED`。
- **演示**：新增 `scripts/demo-boundary-02.js`（`lang='0.2'` + `examples-v0.2/`，7 步 / 47 断言：battle `hp 40→0`、card `enemy_hp 5→0` 钳 0 提交且 `EnemyDown=[1]`、quest 真不变量 `E_INVARIANT`/`NonNegativeInventory` 回滚）；`scripts/demo-three-cases.js` 保留 0.1 基线（48 步 / 291 断言不变）并在两处回滚分支加版本注记。
- **测试**：`tests-v0.2/t33-docs.js` T-33-01…07 **7/7**；0.2 套件 **70/70**；0.1 全量 **20/20**；链接 180 文件 / 883 链接 / 0 断链，扫描 26 文件 / 0 命中。

## 关键结论（E1，RM-34）

- **插件 0.2 语言面**：`IF/ELSE` 进入关键字表；规则体 `IF / ELSE IF / ELSE` 解析为 `IF_BLOCK`/`IF_CONDITION`（仅 RULE 体顶层、可嵌套；`ELSE` 后非 IF/`{`、非单个比较条件、复合 AND、游离 `ELSE` 均报解析错误）；`CLAMP` 进入内置函数表与 `SCALAR_BOUNDARY_FUNCTIONS`（不是关键字、不是聚合函数）。
- **补全与着色**：RULE/IF 分支/WHERE/REQUIRES 补全 `MAX/MIN/CLAMP` 与 `IF/ELSE`（CONSTRAINT 不给 `IF`）；内置函数调用在编辑器内以 `CHALK_FUNCTION` 色显示；`ELSE` 分支缩进与 `} ELSE {` 空格由格式化器处理。
- **静态校验**：`CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 元数错误（规则/约束/操作语境 1 参、3 参及以上）→ `E_SEM_AGG_POSITION`；字符串/布尔/枚举字面量作边界函数实参 → `E_TYPE_MISMATCH`；全部沿用 0.1 的 104 码（0 新错误码）。
- **测试与产物**：新增 `Syntax02Test` 10 用例；`./gradlew test buildPlugin --rerun-tasks --console=plain` **22/22** `BUILD SUCCESSFUL`；插件版本 **0.2.1**，可安装包 `chalk-rider-0.2.1.zip`；迁移后的 `chalk-demo/battle/system.chalk` 0 ERROR。
- **未动面**：`src/`、`docs/spec/CHALK-SPEC-v0.1.md`、`examples/`、`tests/`、`tests/golden/`、`examples-v0.2/` 均未修改。

## 关键结论（E1，RM-35）

- **规范单文件收口**：`docs/spec/CHALK-SPEC-v0.2.md` 由「版本文件（v0.1 全文 + 13 增量）」收口为单文件正文——卷 A（A.1–A.8 增补条款，规范性、优先）+ 卷 B（v0.1 冻结基线全文逐字内嵌，起止标记 `<!-- BEGIN/END SPEC-V0.1 VERBATIM -->`，与 `CHALK-SPEC-v0.1.md` 逐字相等、164 条款不变）；`SPEC-VERSION: 0.2` / `RELEASED: 2026-12-31` / `LANGUAGE-VERSION: "0.2"`。
- **发布说明**：新增 `docs/RELEASE-NOTES-v0.2.md`（0.2 内部发布口径：不是 1.0、不是正式发布；交付物表、快速开始 7 条命令、0.1→0.2 迁移指南 §3.1–3.4、验证与 Gate R3 判据、已知限制、证据索引）。
- **发布包**：`scripts/package-release.js`（零依赖；缺省 `dist/chalk-0.2.0/` + 同级 `.zip` + `MANIFEST.json`：逐文件 SHA-256、`filesDigest`、`languageVersions`）；实跑 `PACK PASS files=265 bytes=3590825 zipEntries=266 zipBytes=1105597 filesDigest=76f0a1076a89a09f…`（`dist/` 不入库）；`PACK SMOKE` 4 步 ok（0.1 validate `"0.9-r1"` / 0.2 validate battle rules 7·constraints 0 / demo-boundary-02 / golden 13/13）。包内不含 `docs/0.2/data/` 证据与构建产物。
- **测试**：新增 `tests-v0.2/t35-release.js` T-35-01…08 **8/8**；0.2 套件 **78/78**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7 / T-35 8）；0.1 全量 **20/20**；文档门禁 `check-doc-links` 182 文件 / 936 链接 / 0 断链、`scan-no-game-terms` 26 文件 / 0 命中。
- **版本口径同步**：`VERSIONING.md`（§4 0.2 内部发布；Workbench/MCP 版本常量维持 0.1）、`README.md`、`docs/README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`（RM-35 完成 + Gate R3 达成判定）、`docs/0.2/13-SPEC-0.2-DRAFT.md`（§7.9 T-35 表、G-0.4 78/78）、`docs/CHALK-0.2-GOALS.md`、`tests-v0.2/README.md`。
- **0.1 冻结面未动**：`CHALK-SPEC-v0.1.md`（FROZEN / 164 条款）、`tests/golden/expected/battle-rollback.json`（仍 `E_INVARIANT`/`HpNonNegative`）、`RELEASE-NOTES-v0.1.md`、`examples/`、`tests/` 原样；0.1 全量回归保持 20/20。
- **R3 收口**：13 §6 迁移清单四行全部关闭；Gate R3 三条判据满足（规范内部发布 + 0.1 可复跑 + 迁移清单关闭）；**Gate R3 达成，0.2 内部发布**，下一步 = R4 元编程扩展（RM-41…45，待 DEC-10 立项）/ R5 宿主能力（可见性 H1、J3 工具 RM-52）。
