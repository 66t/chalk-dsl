# 0.4 发布包证据（R6 后续 · 0.4 内部发布，2026-12-31）

本目录是 **CHALK 0.4 内部发布**（internal-release，**不是 1.0、不是正式发布、未对外发布**）的发布包证据。
0.4 规范面在 R5-2 收口（S-09 语言可见性谓词），R6 补齐元编程与生态（S-10 枚举值源名、S-11 模板命名空间、S-12 目标宏 `MACRO`、S-13 编译期 `IF`/`FOR`、S-14 规则体析取 `OR`、S-15 受限批量写 E1、S-16 标准库 `lib/`、Rider 插件 0.4.0 + CLI `prove` 文本证明树、`examples-v0.4/`），发布包与发布校验由 R6 后续补齐：`scripts/package-release-04.js` 产出**自包含**的 `dist/chalk-0.4.0/`（含 `MANIFEST.json`）与 `dist/chalk-0.4.0.zip`（`docs` 全量（不含 `docs/audit` 过程审计）+ `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页），打包后在 **zip 解压副本** 上冒烟 14 步（0.1/0.2/0.3/0.4 validate + 0.3 字段块执行 + 0.4 命令执行 + 0.4 `prove` 证明树 + `demo-boundary-02` + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内 0.4 核心套件 29/29 + 包内文档链接 0 断链 + 手册页在位）；`tests-v0.4/t61-package04.js` 以 T-61-01…08 八项校验发布说明、发布包、冒烟、版本同步、冻结面、0.2/0.3 打包脚本身份不变与证据本身。

默认语言版本仍为 **0.1**；0.2 发布物料（`tests-v0.2/` 78 项、`scripts/package-release.js`、`docs/RELEASE-NOTES-v0.2.md`、`docs/spec/CHALK-SPEC-v0.2.md`）、0.3 发布物料（`tests-v0.3/` 26 项、`scripts/package-release-03.js`、`docs/RELEASE-NOTES-v0.3.md`、`docs/spec/CHALK-SPEC-v0.3.md`）与 0.1 冻结面（`tests/`、`examples/`、`docs/spec/CHALK-SPEC-v0.1.md`）保持原样。

## 1. 复建方式

```bash
# 0.4 套件（0.4 冻结面）：8 套件 / 37 用例（T-54 4 + T-55 5 + T-56 4 + T-57 4 + T-58 4 + T-59 3 + T-60 5 + T-61 8）
node tests-v0.4/run.js

# 0.3 套件：3 套件 / 26 用例
node tests-v0.3/run.js

# 0.2 套件：7 套件 / 78 用例
node tests-v0.2/run.js

# 0.1 全量回归（含 verify-r1..r5）：20 套件 / 20 通过
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify

# R5 套件：3 套件 / 34 用例（含 J3 离线重标）
node tests-r5/run.js

# 0.4 发布包：dist/chalk-0.4.0/（MANIFEST.json）+ dist/chalk-0.4.0.zip + zip 解压副本冒烟 14 步
node scripts/package-release-04.js

# 解压后独立自验（在解压目录内执行；期望 tests-v0.4 37/37、tests-v0.3 26/26、tests-v0.2 78/78、tests-r5 34/34、run-all --with-verify 20/20、check-doc-links 0 断链）
node tests-v0.4/run.js && node tests-v0.3/run.js && node tests-v0.2/run.js && node tests-r5/run.js
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify
node scripts/check-doc-links.js
```

`dist/` 不入库；发布包可由 `node scripts/package-release-04.js` 复建。

**时点摘要口径**：`rel04-summary.json` 的 `package` 数字（`files` / `bytes` / `zipBytes` / `filesDigest`）是定稿构建的**时点记录**，与 `rel04-pack.txt` 的 `PACK PASS` 行一致；证据文件自身位于包内（`docs` 全量进包），证据文本更新后重建会得到新的 `bytes` / `zipBytes` / `filesDigest`，复建核对以包内 `MANIFEST.json` 与实际文件为准（T-61-08 断言两处数字一致且非占位）。

**冒烟环境**：`packSmoke` 剥离外部 `CHALK_LANG`（各步语言版本由显式 `--lang` 指定，默认步骤按包默认 0.1 运行），因此 `CHALK_LANG=0.4 node scripts/package-release-04.js` 同样通过（T-61-04 在 `CHALK_LANG=0.4` 下实跑）。

## 2. 文件索引

| 文件 | 内容 |
| --- | --- |
| `rel04-summary.json` | 发布证据汇总（schema `chalk-rel04-evidence/1`）：包元信息、`filesDigest`、自包含范围、语言版本表、`packageSelfCheck`（解压副本 14 步冒烟与包内 0.4 37/37、0.3 26/26、0.2 78/78、R5 34/34、20/20、0 断链、手册页）、0.4 套件 37/37（分项 4/5/4/4/4/3/5/8）、0.3 套件 26/26、0.2 套件 78/78、0.1 全量 20/20、R5 套件 34/34、R6 关闭状态 |
| `rel04-pack.txt` | `node scripts/package-release-04.js` 实跑输出：`PACK PASS …` + 14 步 `PACK SMOKE` |
| `rel04-v04-suite.txt` | `node tests-v0.4/run.js` 输出：`v0.4 SUITE suites=8 total=37 passed=37 failed=0` |
| `rel04-v03-suite.txt` | `node tests-v0.3/run.js` 输出：`v0.3 SUITE suites=3 total=26 passed=26 failed=0` |
| `rel04-v02-suite.txt` | `node tests-v0.2/run.js` 输出：`v0.2 SUITE suites=7 total=78 passed=78 failed=0` |
| `rel04-v01-full-reg.txt` | `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify` 输出：`FULL-REGRESSION PASS suites=20 passed=20 failed=0` |
| `rel04-self-in-package.txt` | 解压副本（`dist/chalk-0.4.0/`，与 zip 内容一致）内独立实跑：`tests-v0.4` 37/37、`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链 |
| `rel04-landing-map.md` | 0.4 发布落地映射：任务 → 交付物 → 校验用例 → 文档落点 |
| `README.md` | 本文件 |

## 3. 0.4 发布包内容口径

- **包名/版本**：`chalk` / `0.4.0`；`releaseVersion: "0.4"`；`releaseStatus: "internal-release"`（0.4 内部发布）。
- **MANIFEST**：schema `chalk-release-package/1`，逐文件 sha256、`filesDigest` 整体摘要、`languageVersions`（默认 0.1；可用 0.1/0.2/0.3/0.4；源 edition 0.1/0.2/0.3/0.4；`saveField` 0.1→`0.9-r1`、0.2→`0.2`、0.3→`0.3`、0.4→`0.4`）、`layout`（含 `spec` v0.4 / `specBase` v0.3 / `lib` / `examplesV04` / `testsV04` / `testsR5` / `docs` / `prototypes`）、`verify`（含 `suiteV04` / `suiteV03` / `suiteV02` / `suiteR5` / `prove` / `docLinks`）、`totals`。
- **zip**：条目 = 文件数 + MANIFEST，统一前缀 `chalk-0.4.0/`，固定 DOS 时间 2026-12-31。
- **自包含**：`src` / `workbench` / `lib` / `examples` / `examples-v0.2` / `examples-v0.3` / `examples-v0.4` / `migrations` / `tests` / `tests-v0.2` / `tests-v0.3` / `tests-v0.4` / `tests-r5` / `scripts` / `plugins` / `prototypes` / `docs`（不含 `docs/audit` 过程审计）+ 根 `README.md` + 少量被文档链接的归档/CI 文件；不含构建产物与 `.tmp-*`。
- **冒烟 14 步**（`packSmoke`，在 zip 解压副本上跑）：0.1 `examples/buy-item` validate（`0.9-r1`）；0.2 `examples-v0.2/battle` validate（`0.2`，rules 7，constraints 0）；0.3 `tests-v0.3/fixtures/t40/base-block` validate（`0.3`，tables `{static:1,save:1}`，rules 2，constraints 1，operations 2，commands 2）；0.3 `execute take --args '{"b":1}'`（`committed`，`diff[0].table === 'Bag'`，`Bag.count` 2→1）；0.4 `examples-v0.4/minesweeper` validate（`0.4`，enums 2，tables `{static:1,save:3}`，rules 9，ruleRelations 6，operations 5，commands 5，contentPack `{name:'minesweeper',version:1}`）；0.4 `examples-v0.4/tictactoe` `place {x:2,y:1,m:"O"}` 提交（`diff[0].table === 'Cell'`，added `[[2,1,"O"]]`）；0.4 `prove-0.4`（`examples-v0.4/tictactoe` `Win ["X"]` 文本证明树：`proven: true / relation: Win / tuple: ["X"] / nodes: 4` 且含 `rule Win ["X"] (#R… stratum=…)`）；`scripts/demo-boundary-02.js` 输出含 `DEMO PASS`；`suite-v0.2` 包内 0.2 套件 78/78；`suite-r5` 包内 R5 套件 34/34；`suite-v0.3-core` 包内 T-40 + T-41 = 18/18（T-42 会递归调用打包脚本，不在此重跑；解压后 `node tests-v0.3/run.js` 完整 26/26）；`suite-v0.4-core` 包内 T-54…T-60 = 29/29（T-61 会递归调用打包脚本，不在此重跑；解压后 `node tests-v0.4/run.js` 完整 37/37）；`doc-links` 包内 `check-doc-links` 0 断链；`manual-html` 包内 `docs/manual/workbench.html` 在位。
- **拒绝覆盖**：目标目录存在、非空且无本脚本 `MANIFEST.json` → 退出 1，stderr 含「拒绝覆盖」，不删除原目录内容（T-61-04 覆盖）。
- **旧包口径（0.2 / 0.3）**：`scripts/package-release.js` 与 `scripts/package-release-03.js` 未改动，包名、版本、`languageVersions` 与命令身份不变、仍可运行；但其包含清单随当前仓库跟踪文件增长（0.3 重建带入 v0.4 规范/说明/打包脚本与 release-0.4 证据等，0.2 重建带入 0.3/0.4 打包脚本），**重建内容不等于历史包**，历史证据数字（`docs/0.2/data/release-0.3/`、`docs/0.2/data/r3/`）为对应时点的记录。0.2 / 0.3 发布物料按约定保持原样未改。

## 4. 校验映射

| 校验 | 文件 | 覆盖内容 |
| --- | --- | --- |
| T-61-01 | `tests-v0.4/t61-package04.js` | `RELEASE-NOTES-v0.4.md` 内部发布口径、六章节、关键词、子节 3.1–3.4、链接目标在位 |
| T-61-02 | 同上 | 打包（`--no-smoke --json`）+ `MANIFEST.json` 全套断言 + zip 条目/前缀/逐文件 sha256/`filesDigest` 重算 + 必含（自包含：docs 全量、tests-r5、tests-v0.4、prototypes、lib、examples-v0.4、手册页、release-0.4 证据）/排除（构建产物、`.tmp-`、`docs/audit`） |
| T-61-03 | 同上 | 包内自检：0.1/0.2/0.3/0.4 `validate`、0.3 字段块 `execute`、0.4 `place` 执行、0.4 `prove` 文本树、`demo-boundary-02`、包内 `check-doc-links` 0 断链、手册页在位、0.4 核心套件（T-54…T-60）29/29（完整 14 步冒烟由 T-61-04 实跑） |
| T-61-04 | 同上 | `--help` 含本脚本名；在外部 `CHALK_LANG=0.4` 下带冒烟实跑输出 `PACK PASS` + `PACK SMOKE` 14 步全 ok（验证冒烟剥离父环境）；拒绝覆盖 |
| T-61-05 | 同上 | 版本口径与状态同步（VERSIONING §13 / README / docs README / 0.2 README / ROADMAP / GOALS / 规范卷 A / 测试 README / CLI `--help`）；默认仍 0.1 |
| T-61-06 | 同上 | 冻结面：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字、v0.3 规范未改、v0.4 卷 B 与 v0.3 逐字、`RELEASE-NOTES-v0.2`·`v0.3` 口径未改、`package-release.js` 不含 0.3/0.4 物料、`package-release-03.js` 仍为 0.3.0、0 新错误码（104 行）/ Host 21 方法 / 0.4 保留字不变 |
| T-61-07 | 同上 | 0.2 / 0.3 打包脚本身份不变（重建内容随当前仓库增长，不等于历史包）：`package-release.js` 仍产出 `chalk-0.2.0`（available 0.1/0.2，不含 v0.3/0.4 规范/说明，zip = 文件数 + 1）；`package-release-03.js` 仍产出 `chalk-0.3.0`（available 0.1/0.2/0.3，含 `lib/geo.chalk` 与 `examples-v0.4/minesweeper/system.chalk`） |
| T-61-08 | 同上 | 本目录证据在位有内容且非占位/种子；`rel04-summary.json` 的 `package` 数字为真实值（`files` / `bytes` / `zipBytes`、`zipEntries = files + 1`、`filesDigest` 非全 0）并与 `rel04-pack.txt` 的 `PACK PASS` 行一致；`packageSelfCheck` 与 0.4 套件分项 4/5/4/4/4/3/5/8 匹配 |

## 5. 关联文档

- 版本说明：[`docs/RELEASE-NOTES-v0.4.md`](../../../RELEASE-NOTES-v0.4.md)
- 规范：[`docs/spec/CHALK-SPEC-v0.4.md`](../../../spec/CHALK-SPEC-v0.4.md)（卷 A + 卷 B v0.3 逐字内嵌）
- 0.4 测试套件：[`tests-v0.4/README.md`](../../../../tests-v0.4/README.md)
- 标准库：[`lib/README.md`](../../../../lib/README.md)（S-16 / RM-62）
- 0.4 样本：[`examples-v0.4/README.md`](../../../../examples-v0.4/README.md)（RM-65）
- R5 证据（T-52 / T-53）：[`docs/0.2/data/r5/README.md`](../r5/README.md)
- 版本口径：[`docs/VERSIONING.md`](../../../VERSIONING.md) §13
- 路线图：[`docs/0.2/10-ROADMAP.md`](../../10-ROADMAP.md) §7.3
- 独立审计（2026-12-31）：仓库内 `docs/audit/2026-12-31/00-INDEX.md` 第 8/9 项（A5 报告与处置记录；过程审计，不随发布包分发）
