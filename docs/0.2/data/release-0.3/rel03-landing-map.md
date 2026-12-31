# 0.3 发布包落地映射（R4 后续 · 0.3 内部发布）

本文把 **0.3 发布包**（0.3 内部发布，2026-12-31）从任务到交付物、校验用例与文档落点逐项对齐。
0.3 规范收口在 R4-5（Gate R4 达成），发布包与发布校验为 R4 后续；默认语言版本仍 0.1。

> 口径：**0.3 内部发布**（`releaseStatus: internal-release`）——**内部版本，未对外发布，不是 1.0、不是正式发布**。

## 1. 任务 → 交付物

| 任务 | 交付物 | 状态 |
| --- | --- | --- |
| 0.3 发布包脚本 | `scripts/package-release-03.js`：`dist/chalk-0.3.0/`（`MANIFEST.json`，schema `chalk-release-package/1`）+ `dist/chalk-0.3.0.zip`（1005 条目 = 1004 文件 + MANIFEST，前缀 `chalk-0.3.0/`）；包自包含（`docs` 全量（不含 `docs/audit`）+ `tests-r5` + `prototypes` + 手册页）；在 zip 解压副本上冒烟 10 步 | 完成 |
| 0.3 发布包校验套件 | `tests-v0.3/t42-package.js`：T-42-01…08（8 用例），接入 `tests-v0.3/run.js` | 完成 |
| 0.3 版本说明（内部发布口径） | `docs/RELEASE-NOTES-v0.3.md`（六章节 + 内部发布/未对外发布/不是 1.0 声明 + 解压自验步骤） | 完成 |
| 0.3 规范卷 A 同步 | `docs/spec/CHALK-SPEC-v0.3.md`：头部状态、A.1.1、A.6.1/A.6.2/A.6.4、A.7.1、A.7.4、**A.7.5（T-42）**、A.8、A.9（含发布包自包含行）；卷 B（v0.2 逐字内嵌）不动；v0.4 卷 B 按 v0.3 全文同步重建 | 完成 |
| 文档状态口径 | `README.md`、`docs/README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`（§6 / §7.2 / §14）、`docs/CHALK-0.2-GOALS.md`、`docs/VERSIONING.md`（§3 / §9）、`docs/RELEASE-NOTES-v0.4.md`、`tests-v0.3/README.md`、`tests-r5/README.md`、`docs/0.2/data/r5/README.md` | 完成 |
| 解压后自验 | `rel03-self-in-package.txt`：解压副本内 `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链 | 完成 |
| 发布证据 | `docs/0.2/data/release-0.3/`：`rel03-summary.json`、`rel03-pack.txt`、`rel03-v03-suite.txt`、`rel03-v02-suite.txt`、`rel03-v01-full-reg.txt`、`rel03-self-in-package.txt`、`rel03-landing-map.md`、`README.md` | 完成 |

## 2. 校验用例（T-42 八项）

| 用例 | 校验 |
| --- | --- |
| T-42-01/release-notes | `RELEASE-NOTES-v0.3.md` 内部发布口径、六章节、关键词、链接目标在位 |
| T-42-02/package-build | 打包 + `MANIFEST.json` 全套断言 + zip 条目/前缀/逐文件 sha256/`filesDigest` 重算 + 必含（自包含 docs 全量、tests-r5、prototypes、手册页、0.2 证据）/排除（构建产物、`.tmp-`、`docs/audit`） |
| T-42-03/package-smoke | 包内自检：0.1/0.2/0.3 validate、0.3 execute `take`、`demo-boundary-02` 5 项基础冒烟 + 包内 `check-doc-links` 0 断链、手册页在位、0.3 核心套件 18/18（完整 10 步由 T-42-04 实跑） |
| T-42-04/pack-cli | `--help` 用法含本脚本名；带冒烟实跑 `PACK PASS` + `PACK SMOKE` 10 步（5 步既有 + 包内 0.2 78/78、R5 34/34、0.3 核心 18/18、文档链接 0 断链、手册页在位）；拒绝覆盖非本脚本产物 |
| T-42-05/version-sync | 版本口径与状态同步（VERSIONING §9 / README / docs README / 0.2 README / ROADMAP / GOALS / RELEASE-NOTES-v0.4 / 测试 README）；默认仍 0.1 |
| T-42-06/frozen-surfaces | 冻结面保持：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字相等、`RELEASE-NOTES-v0.2.md` 未改、`package-release.js` 不含 0.3 物料、0 新错误码（104 行） |
| T-42-07/v02-package-rebuild | 0.2 发布物料可复建：`package-release.js` 仍产出 `chalk-0.2.0`（available 0.1/0.2，不含 v0.3 规范/说明，zip = 文件数 + 1） |
| T-42-08/evidence-release | 证据在位有内容，`rel03-summary.json` 数字与发布一致（含 `packageSelfCheck`），`rel03-pack.txt` 10 步冒烟行 / 全量回归 / 0.2 套件汇总行匹配 |

## 3. 校验数字

| 项 | 数字 | 证据文件 |
| --- | --- | --- |
| 0.3 套件（T-40 12 + T-41 6 + T-42 8） | **26/26** | `rel03-v03-suite.txt`、`rel03-summary.json` |
| 0.2 套件（7 套件，含 T-35 8 项） | **78/78** | `rel03-v02-suite.txt` |
| 0.1 全量回归（含 `verify-r1..r5`） | **20/20** | `rel03-v01-full-reg.txt` |
| R5 套件（含 T-53 J3） | **34/34** | `docs/0.2/data/r5/rm52-summary.json` |
| 0.3 发布包 | 1004 文件 / 11663368 字节；zip 1005 条目 / 5369005 字节；`filesDigest=ab00e7bf67473a47…`；zip 解压副本冒烟 10 步 ok | `rel03-pack.txt`、`rel03-summary.json` |
| 解压副本内自验 | `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链 | `rel03-self-in-package.txt` |

## 4. 门禁与口径

- **Gate R4 达成**：R4-5 收口 v0.3 规范与 0.3 edition；判定时 0.3 套件 18/18（T-40 12 + T-41 6）。R4 后续增 T-42 发布包 8 项后为 **26/26**（见 `docs/0.2/data/r4/README.md` 与 `docs/0.2/README.md`）。Gate R4 判定见 `docs/0.2/14-R4-METAPROG-CHARTER.md` §8.1。
- **0.3 内部发布**：0.3 发布包 + `RELEASE-NOTES-v0.3.md` 齐备，`releaseStatus: internal-release`；0.x 期间不称 1.0、不称正式发布、不称已对外发布。
- **默认语言版本仍 0.1**：`--lang 0.3` 才启用 0.3 edition；0.4 edition 规范内部收口，**0.4 发布包未做**。
- **冻结面零改动**：0.1 行为/规范/测试/示例、0.2 发布物料（78 项、v0.2 规范、v0.2 说明、`package-release.js`）保持原样；0 新错误码（104 行）、0 新 Host 方法（21）、信封 13 字段不变。
- **审计修复（2026-12-31）**：独立审计 P0-1 / P0-2 / P1-1 / P1-2 / P1-3 随包自包含修复关闭（见 `docs/audit/2026-12-31/00-INDEX.md` 修复记录）。
- **余项**：0.4 发布包、0.3/0.4 示例迁移、Rider 插件 0.3/0.4 语法支持；审计其余 P1/P2（CLI 三快修、S-08/S-09 规范偏差与覆盖缺口等）见审计索引修复顺序。

## 5. 本文引用

- T-42：`tests-v0.3/t42-package.js`（`tests-v0.3/run.js` 第 3 套件）
- 0.3 发布包：`scripts/package-release-03.js` → `dist/chalk-0.3.0/` + `dist/chalk-0.3.0.zip`
- 证据索引：[`README.md`](README.md)
