# 0.4 发布包落地映射（R6 后续 · 0.4 内部发布）

本文把 **0.4 发布包**（0.4 内部发布，2026-12-31）从任务到交付物、校验用例与文档落点逐项对齐。
0.4 规范收口在 R5-2（S-09），R6 补齐元编程与生态（S-10…S-16、Rider 插件 0.4.0、CLI `prove`、`examples-v0.4/`），发布包与发布校验为 R6 后续；默认语言版本仍 0.1。

> 口径：**0.4 内部发布**（`releaseStatus: internal-release`）——**内部版本，未对外发布，不是 1.0、不是正式发布**。

## 1. 任务 → 交付物

| 任务 | 交付物 | 状态 |
| --- | --- | --- |
| 0.4 发布包脚本 | `scripts/package-release-04.js`：`dist/chalk-0.4.0/`（`MANIFEST.json`，schema `chalk-release-package/1`）+ `dist/chalk-0.4.0.zip`（条目 = 文件数 + MANIFEST，前缀 `chalk-0.4.0/`）；包自包含（`docs` 全量（不含 `docs/audit`）+ `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页）；在 zip 解压副本上冒烟 14 步 | 完成 |
| 0.4 发布包校验套件 | `tests-v0.4/t61-package04.js`：T-61-01…08（8 用例），接入 `tests-v0.4/run.js`（8 套件 / 37 用例） | 完成 |
| 0.4 版本说明（内部发布口径） | `docs/RELEASE-NOTES-v0.4.md`（六章节 + 内部发布/未对外发布/不是 1.0 声明 + 14 步冒烟 + 解压自验步骤） | 完成 |
| 0.4 规范卷 A 同步 | `docs/spec/CHALK-SPEC-v0.4.md`：头部状态、A.6.3、A.8、A.9；卷 B（v0.3 逐字内嵌）不动 | 完成 |
| 文档状态口径 | `README.md`、`docs/README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`（§7.3 / §8 / §14）、`docs/CHALK-0.2-GOALS.md`、`docs/VERSIONING.md`（§13）、`tests-v0.4/README.md`、`src/cli.js` `--help` 文案（0.4 当前内部发布 / 0.3 已内部发布）与 `tests-v0.3/t41-release.js` 断言同步 | 完成 |
| 解压后自验 | `rel04-self-in-package.txt`：解压副本内 `tests-v0.4` 37/37、`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链 | 完成 |
| 发布证据 | `docs/0.2/data/release-0.4/`：`rel04-summary.json`、`rel04-pack.txt`、`rel04-v04-suite.txt`、`rel04-v03-suite.txt`、`rel04-v02-suite.txt`、`rel04-v01-full-reg.txt`、`rel04-self-in-package.txt`、`rel04-landing-map.md`、`README.md` | 完成 |

## 2. 校验用例（T-61 八项）

| 用例 | 校验 |
| --- | --- |
| T-61-01/release-notes | `RELEASE-NOTES-v0.4.md` 内部发布口径、六章节、关键词、子节 3.1–3.4、链接目标在位 |
| T-61-02/package-build | 打包 + `MANIFEST.json` 全套断言 + zip 条目/前缀/逐文件 sha256/`filesDigest` 重算 + 必含（自包含 docs 全量、tests-r5、tests-v0.4、prototypes、lib、examples-v0.4、手册页、release-0.4 证据）/排除（构建产物、`.tmp-`、`docs/audit`） |
| T-61-03/package-smoke | 包内自检：0.1/0.2/0.3/0.4 validate、0.3 execute `take`、0.4 `place` 执行、0.4 `prove` 证明树、`demo-boundary-02`、包内 `check-doc-links` 0 断链、手册页在位、0.4 核心套件 29/29（完整 14 步由 T-61-04 实跑） |
| T-61-04/pack-cli | `--help` 用法含本脚本名；带冒烟实跑 `PACK PASS` + `PACK SMOKE` 14 步（0.1/0.2/0.3/0.4 validate、0.3 字段块执行、0.4 命令执行、0.4 `prove`、0.2 边界演示、包内 0.2 78/78、R5 34/34、0.3 核心 18/18、0.4 核心 29/29、文档链接 0 断链、手册页在位）；拒绝覆盖非本脚本产物 |
| T-61-05/version-sync | 版本口径与状态同步（VERSIONING §13 / README / docs README / 0.2 README / ROADMAP / GOALS / 规范卷 A / 测试 README / CLI `--help`）；默认仍 0.1 |
| T-61-06/frozen-surfaces | 冻结面保持：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字相等、v0.3 规范未改、v0.4 卷 B 与 v0.3 逐字相等、`RELEASE-NOTES-v0.2`·`v0.3` 口径未改、`package-release.js` 不含 0.3/0.4 物料、`package-release-03.js` 仍为 0.3.0、0 新错误码（104 行）/ Host 21 方法 / 0.4 保留字不变 |
| T-61-07/prev-packages-rebuild | 0.2 / 0.3 发布物料可复建：`package-release.js` 仍产出 `chalk-0.2.0`（available 0.1/0.2，不含 v0.3/0.4 规范/说明，zip = 文件数 + 1）；`package-release-03.js` 仍产出 `chalk-0.3.0`（available 0.1/0.2/0.3，含 `lib/geo.chalk` 与 `examples-v0.4/minesweeper/system.chalk`） |
| T-61-08/evidence-release | 证据在位有内容，`rel04-summary.json` 数字与发布一致（含 `packageSelfCheck` 与 0.4 套件分项 4/5/4/4/4/3/5/8），`rel04-pack.txt` 14 步冒烟行 / 全量回归 / 各套件汇总行匹配 |

## 3. 校验数字

| 项 | 数字 | 证据文件 |
| --- | --- | --- |
| 0.4 套件（T-54 4 + T-55 5 + T-56 4 + T-57 4 + T-58 4 + T-59 3 + T-60 5 + T-61 8） | **37/37** | `rel04-v04-suite.txt`、`rel04-summary.json` |
| 0.3 套件（3 套件，含 T-42 8 项） | **26/26** | `rel04-v03-suite.txt` |
| 0.2 套件（7 套件，含 T-35 8 项） | **78/78** | `rel04-v02-suite.txt` |
| 0.1 全量回归（含 `verify-r1..r5`） | **20/20** | `rel04-v01-full-reg.txt` |
| R5 套件（含 T-53 J3） | **34/34** | `rel04-self-in-package.txt` |
| 0.4 发布包 | 文件数 / 字节数 / zip 条目 / zip 字节 / `filesDigest` 见 `rel04-pack.txt` 与 `rel04-summary.json`；zip 解压副本冒烟 14 步 ok | `rel04-pack.txt`、`rel04-summary.json` |
| 解压副本内自验 | `tests-v0.4` 37/37、`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链 | `rel04-self-in-package.txt` |

## 4. 门禁与口径

- **0.4 内部发布**：0.4 发布包 + `RELEASE-NOTES-v0.4.md` 齐备，`releaseStatus: internal-release`；0.x 期间不称 1.0、不称正式发布、不称已对外发布。
- **默认语言版本仍 0.1**：`--lang 0.4` 才启用 0.4 edition；0.2 / 0.3 发布物料保持原样可复建。
- **冻结面零改动**：0.1 行为/规范/测试/示例、0.2 发布物料（78 项、v0.2 规范、v0.2 说明、`package-release.js`）、0.3 发布物料（26 项、v0.3 规范、v0.3 说明、`package-release-03.js`）保持原样；0.4 卷 B 逐字内嵌未动；0 新错误码（104 行）、0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）、0 新 Host 方法（21）、信封 13 字段不变。
- **R6 状态**：RM-61…65 六项全部关闭；0.4 发布包（R6 后续）补齐后 0.4 内部发布。
- **余项**：对外发布前置（公开表态与发布签字）；Rider 插件 0.3 语法支持历史条目已随 0.4.0 覆盖。

## 5. 本文引用

- T-61：`tests-v0.4/t61-package04.js`（`tests-v0.4/run.js` 第 8 套件）
- 0.4 发布包：`scripts/package-release-04.js` → `dist/chalk-0.4.0/` + `dist/chalk-0.4.0.zip`
- 证据索引：[`README.md`](README.md)
