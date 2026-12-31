# 0.3 发布包证据（R4 后续 · 0.3 内部发布，2026-12-31）

本目录是 **CHALK 0.3 内部发布**（internal-release，**不是 1.0、不是正式发布、未对外发布**）的发布包证据。
0.3 规范面在 R4-5 收口（S-08 结构化字段块实参），发布包与发布校验由 R4 后续补齐：`scripts/package-release-03.js` 产出**自包含**的 `dist/chalk-0.3.0/`（含 `MANIFEST.json`）与 `dist/chalk-0.3.0.zip`（`docs` 全量（不含 `docs/audit` 过程审计）+ `tests-r5` + `prototypes` + `examples-v0.3` + 手册页），打包后在 **zip 解压副本** 上冒烟 10 步（0.1/0.2/0.3 validate + 0.3 字段块执行 + `demo-boundary-02` + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内文档链接 0 断链 + 手册页在位）；`tests-v0.3/t42-package.js` 以 T-42-01…08 八项校验发布说明、发布包、冒烟、版本同步、冻结面、0.2 物料可复建与证据本身。

默认语言版本仍为 **0.1**；0.2 发布物料（`tests-v0.2/` 78 项、`scripts/package-release.js`、`docs/RELEASE-NOTES-v0.2.md`、`docs/spec/CHALK-SPEC-v0.2.md`）与 0.1 冻结面（`tests/`、`examples/`、`docs/spec/CHALK-SPEC-v0.1.md`）保持原样。

## 1. 复建方式

```bash
# 0.3 套件（0.3 冻结面）：3 套件 / 26 用例（T-40 12 + T-41 6 + T-42 8）
node tests-v0.3/run.js

# 0.2 套件：7 套件 / 78 用例
node tests-v0.2/run.js

# 0.1 全量回归（含 verify-r1..r5）：20 套件 / 20 通过
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify

# R5 套件：3 套件 / 34 用例（含 J3 离线重标）
node tests-r5/run.js

# 0.3 发布包：dist/chalk-0.3.0/（MANIFEST.json）+ dist/chalk-0.3.0.zip + zip 解压副本冒烟 10 步
node scripts/package-release-03.js

# 解压后独立自验（在解压目录内执行；期望 tests-v0.3 26/26、tests-v0.2 78/78、tests-r5 34/34、run-all --with-verify 20/20、check-doc-links 0 断链）
node tests-v0.3/run.js && node tests-v0.2/run.js && node tests-r5/run.js
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify
node scripts/check-doc-links.js
```

`dist/` 不入库；发布包可由 `node scripts/package-release-03.js` 复建。证据文件自身位于包内（`docs` 全量进包），`filesDigest` 记录的是生成证据时点的包摘要；证据文本更新后重建会得到新摘要，复建核对以 `MANIFEST.json` 与实际文件为准。

## 2. 文件索引

| 文件 | 内容 |
| --- | --- |
| `rel03-summary.json` | 发布证据汇总（schema `chalk-rel03-evidence/1`）：包元信息、`filesDigest`、自包含范围、语言版本表、`packageSelfCheck`（解压副本 10 步冒烟与包内 26/26、78/78、34/34、20/20、0 断链、手册页）、0.3 套件 26/26（分项 12/6/8）、0.2 套件 78/78、0.1 全量 20/20、R5 套件 34/34、Gate R4 状态 |
| `rel03-pack.txt` | `node scripts/package-release-03.js` 实跑输出：`PACK PASS files=1007 bytes=11710545 out=dist/chalk-0.3.0 zip=dist/chalk-0.3.0.zip zipBytes=5384962 zipEntries=1008 filesDigest=34121faf9d5787dd…` + `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok doc-links=ok manual-html=ok` |
| `rel03-v03-suite.txt` | `node tests-v0.3/run.js` 输出：`v0.3 SUITE suites=3 total=26 passed=26 failed=0` |
| `rel03-v02-suite.txt` | `node tests-v0.2/run.js` 输出：`v0.2 SUITE suites=7 total=78 passed=78 failed=0`（0.2 发布物料可复建、未被 0.3 改动破坏） |
| `rel03-v01-full-reg.txt` | `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify` 输出：`FULL-REGRESSION PASS suites=20 passed=20 failed=0` |
| `rel03-self-in-package.txt` | 解压副本（`dist/chalk-0.3.0/`，与 zip 内容一致）内独立实跑：`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链 |
| `rel03-landing-map.md` | 0.3 发布落地映射：任务 → 交付物 → 校验用例 → 文档落点 |
| `README.md` | 本文件 |

## 3. 0.3 发布包内容口径

- **包名/版本**：`chalk` / `0.3.0`；`releaseVersion: "0.3"`；`releaseStatus: "internal-release"`（0.3 内部发布）。
- **MANIFEST**：schema `chalk-release-package/1`，逐文件 sha256、`filesDigest` 整体摘要、`languageVersions`（默认 0.1；可用 0.1/0.2/0.3；源 edition 0.1/0.2/0.3/0.4；`saveField` 0.1→`0.9-r1`、0.2→`0.2`、0.3→`0.3`、0.4→`0.4`）、`layout`（含 `testsR5` / `docs` / `prototypes` / `examplesV03`）、`verify`（含 `suiteR5` / `docLinks`）、`totals`。
- **zip**：条目 = 文件数 + MANIFEST（1008 = 1007 + 1），统一前缀 `chalk-0.3.0/`，固定 DOS 时间 2026-12-31。
- **自包含**：`src` / `workbench` / `examples` / `examples-v0.2` / `examples-v0.3` / `migrations` / `tests` / `tests-v0.2` / `tests-v0.3` / `tests-r5` / `scripts` / `plugins` / `prototypes` / `docs`（不含 `docs/audit` 过程审计）+ 根 `README.md` + 少量被文档链接的归档/CI 文件；不含构建产物与 `.tmp-*`。
- **冒烟 10 步**（`packSmoke`，在 zip 解压副本上跑）：0.1 `examples/buy-item` validate（`0.9-r1`）；0.2 `examples-v0.2/battle` validate（`0.2`，rules 7，constraints 0）；0.3 `tests-v0.3/fixtures/t40/base-block` validate（`0.3`，`tables.static=1 / tables.save=1`，rules 2，constraints 1，operations 2，commands 2）；0.3 `execute take --args '{"b":1}'`（`committed`，`diff[0].table === 'Bag'`，`changes[0] = {column:'count', before:2, after:1}`）；`scripts/demo-boundary-02.js` 输出含 `DEMO PASS`；`suite-v0.2` 包内 0.2 套件 78/78；`suite-r5` 包内 R5 套件 34/34；`suite-v0.3-core` 包内 T-40 + T-41 = 18/18（T-42 会递归调用打包脚本，不在此重跑；解压后 `node tests-v0.3/run.js` 完整 26/26）；`doc-links` 包内 `check-doc-links` 0 断链；`manual-html` 包内 `docs/manual/workbench.html` 在位。
- **拒绝覆盖**：目标目录存在、非空且无本脚本 `MANIFEST.json` → 退出 1，stderr 含「拒绝覆盖」，不删除原目录内容（T-42-04 覆盖）。

## 4. 校验映射

| 校验 | 文件 | 覆盖内容 |
| --- | --- | --- |
| T-42-01 | `tests-v0.3/t42-package.js` | `RELEASE-NOTES-v0.3.md` 内部发布口径、六章节、关键词、链接目标在位 |
| T-42-02 | 同上 | 打包（`--no-smoke --json`）+ `MANIFEST.json` 全套断言 + zip 条目/前缀/逐文件 sha256/`filesDigest` 重算 + 必含（自包含：docs 全量、tests-r5、prototypes、手册页、0.2 证据）/排除（构建产物、`.tmp-`、`docs/audit`） |
| T-42-03 | 同上 | 包内自检：0.1/0.2/0.3 `validate`、0.3 字段块 `execute`、`demo-boundary-02` 5 项基础冒烟 + 包内 `check-doc-links` 0 断链、手册页在位、0.3 核心套件（T-40+T-41）18/18（完整 10 步冒烟由 T-42-04 实跑） |
| T-42-04 | 同上 | `--help` 含本脚本名；带冒烟实跑输出 `PACK PASS` + `PACK SMOKE` 10 步全 ok；拒绝覆盖 |
| T-42-05 | 同上 | 版本口径与状态同步（VERSIONING §9 / README / docs README / 0.2 README / ROADMAP / GOALS / RELEASE-NOTES-v0.4 / 测试 README）；默认仍 0.1 |
| T-42-06 | 同上 | 冻结面：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字、`RELEASE-NOTES-v0.2.md` 未改、`package-release.js` 不含 0.3 物料、0 新错误码（104 行） |
| T-42-07 | 同上 | 0.2 发布物料可复建：`package-release.js` 仍产出 `chalk-0.2.0`（available 0.1/0.2，不含 v0.3 规范/说明，zip = 文件数 + 1） |
| T-42-08 | 同上 | 本目录证据在位有内容，`rel03-summary.json` 数字与发布一致（含 `packageSelfCheck`），`rel03-pack.txt` 10 步冒烟行 / 全量回归 / 0.2 套件汇总行匹配 |

## 5. 关联文档

- 版本说明：[`docs/RELEASE-NOTES-v0.3.md`](../../../RELEASE-NOTES-v0.3.md)
- 规范：[`docs/spec/CHALK-SPEC-v0.3.md`](../../../spec/CHALK-SPEC-v0.3.md)（卷 A + 卷 B v0.2 逐字内嵌）
- 0.3 测试套件：[`tests-v0.3/README.md`](../../../../tests-v0.3/README.md)
- 0.3 R4 证据：[`docs/0.2/data/r4/README.md`](../r4/README.md)
- J3 离线重标（R5-3 / RM-52）：[`docs/0.2/18-R5-SAVE-RELABEL.md`](../../18-R5-SAVE-RELABEL.md)、[`docs/0.2/data/r5/README.md`](../r5/README.md)
- 版本口径：[`docs/VERSIONING.md`](../../../VERSIONING.md) §9
- 路线图：[`docs/0.2/10-ROADMAP.md`](../../10-ROADMAP.md) §7.2
- 独立审计（2026-12-31）：仓库内 `docs/audit/2026-12-31/00-INDEX.md`（过程审计，不随发布包分发；其中修复顺序第 1 项已并入本包）
