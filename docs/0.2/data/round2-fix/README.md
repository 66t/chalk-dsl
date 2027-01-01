# 第二轮总控审计整改证据（round2-fix，2027-01-01）

> 性质：**新时点证据目录**（只增不改；不覆盖 2026-12-31 时点的 `docs/0.2/data/release-0.4/` 与 `docs/0.2/data/p2/`）。
> 范围：第二轮总控审计报告（`docs/audit/2027-01-01/ROUND2-AUDIT-REPORT.md`，审计快照目录不进发布包）§3 的 P0-2 / P1-2…P1-6 / P2-1…P2-3 / P3 与 [ADR-0032](../../../adr/0032-license-and-round2-delivery-decisions.md)（Accepted）的整改变更；P0-1（MCP 2026-07-28 合规）已由 [ADR-0031](../../../adr/0031-mcp-2026-07-28-conformance-round2.md) 完成，证据在 `docs/audit/2027-01-01/round2-mcp-probe-after.*`。
> 口径：仍是「**0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）**」；非 1.0、非正式发布。本目录证据为 2027-01-01 整改后在封存基线（`dirty:false`）上的实跑输出。

## 文件清单

| 文件 | 内容 | 产出命令 |
|---|---|---|
| `suites.txt` | 全量套件与门禁实跑输出（0.1 全量、0.2、0.3、0.4、R5、阶段 1、文档链接、禁游戏术语、Workbench e2e + 结构编辑） | 见下「复跑命令」 |
| `pack04-internal.txt` | 内部构建/测试包（`chalk-0.4.0`）`PACK PASS` + 15 步 `PACK SMOKE`（含 `suite-p2`）+ MANIFEST 封存字段摘要 | `node scripts/package-release-04.js` |
| `pack04-external.txt` | 对外分发包（`chalk-0.4.0-external`）`PACK PASS` + `PACK EXT_STATUS` + 4 步 `PACK SMOKE` + MANIFEST 摘要 | `node scripts/package-release-04-external.js` |
| `workbench-structure-edit.txt` | Workbench 结构编辑回归（`tests/workbench/structure-edit.js`）7/7 | `node tests/workbench/structure-edit.js` |
| `workbench-package.txt` | Workbench 0.4.0 独立包（`dist/chalk-workbench-v0.4`）`PACK PASS` + 冒烟 | `node scripts/package-workbench.js` |
| `rider-gradle.txt` | Rider 插件 0.4.0 `./gradlew test buildPlugin`：JUnit 20/20 + 产物 zip | 见下「Rider 插件」 |
| `baseline.txt` | 封存提交完整哈希、标签、打包时 `dirty:false` 与 `sourceDigest` | `git rev-parse HEAD` / `git tag` |

## 复跑命令（仓库根目录；Node 22）

```bash
# 套件与门禁
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify   # 0.1 全量（冻结面）20/20
node tests-v0.2/run.js                                                  # 78/78
node tests-v0.3/run.js                                                  # 26/26
node tests-v0.4/run.js                                                  # 43/43（9 套件：核心 29 + T-61 9 + T-62 5；本目录为 2027-01-01 整改时点，后由 T-63 扩至 53/53（见 docs/0.2/data/mcp-legacy-init/）、再加 T-64 5 项为 58/58）
node tests-r5/run.js                                                    # 34/34
node tests-p2/run.js                                                    # 6/6
node tests/mcp/run.js                                                   # 需 CHALK_LANG=0.1：MCP-TESTS total=33 passed=33 failed=0
node tests/consistency/run.js                                           # 需 CHALK_LANG=0.1：CONSISTENCY total=18 passed=18 failed=0
node tests/conformance/run.js                                           # 需 CHALK_LANG=0.1：CONFORMANCE total=514 passed=514 failed=0
node scripts/check-doc-links.js                                         # DOC-LINKS PASS broken=0
node scripts/scan-no-game-terms.js                                      # hits=0
node tests/workbench/e2e.js                                             # WORKBENCH-E2E 37/37
node tests/workbench/structure-edit.js                                  # WORKBENCH-STRUCTURE-EDIT total=7 passed=7 failed=0
node scripts/package-workbench.js                                       # PACK PASS + PACK SMOKE（0.4.0）
node scripts/package-release-04.js                                      # PACK PASS + PACK SMOKE 15 步
node scripts/package-release-04-external.js                             # PACK PASS + PACK SMOKE 4 步
```

Rider 插件（在 `plugins/rider-chalk` 目录；仓库路径含 `[`/`]` 时构建目录被重定向到 `%TEMP%/chalk-rider-build/`）：

```bash
JAVA_HOME="C:/Program Files/Java/jdk-21" bash ./gradlew test buildPlugin --console=plain
# 期望 BUILD SUCCESSFUL；JUnit 20/20（SmokeTest 2 + Syntax02Test 10 + Syntax040Test 8）；
# 产物 %TEMP%/chalk-rider-build/distributions/chalk-rider-0.4.0.zip
```

## 说明

- 0.1 全量（`run-all --with-verify`）由入口注入 `CHALK_LANG=0.1`；`tests/mcp`、`tests/consistency`、`tests/conformance` 夹具按 0.1 语义，需显式 `CHALK_LANG=0.1`；其余新套件使用默认 0.4。
- 0.4 套件 9 项：T-54（4）、T-55（5）、T-56（4）、T-57（4）、T-58（4）、T-59（3）、T-60（5）＝核心 29；T-61（9，发布包/对外包/证据）；T-62（5，G3 五类游戏 0.4 复核）。
- 历史证据不动：`docs/0.2/data/release-0.4/`（2026-12-31 时点：0.4 套件 37/37、14 步冒烟、JUnit 30/30）与 `docs/0.2/data/p2/` 保持原样；`dist/` 不入库，本目录只记录摘要日志，实际包以 `MANIFEST.json` 与复跑为准。
- 时点口径：`suites.txt` 的输出来自封存前同内容工作树（`4c8d9ce` 之上的全部整改，封存提交 `b16a262b5dfc304086317678a3ea9d82a1913963` 见 `baseline.txt`）；封存后在干净树上重建双包（`pack04-internal.txt` / `pack04-external.txt` 中 `dirty:false`、`gitRevisionFull = b16a262b…`），并复跑 0.4 套件 43/43。
