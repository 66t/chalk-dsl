# 0.3 发布包证据（R4 后续 · 0.3 内部发布，2026-12-31）

本目录是 **CHALK 0.3 内部发布**（internal-release，**不是 1.0、不是正式发布、未对外发布**）的发布包证据。
0.3 规范面在 R4-5 收口（S-08 结构化字段块实参），发布包与发布校验由 R4 后续补齐：`scripts/package-release-03.js` 产出 `dist/chalk-0.3.0/`（含 `MANIFEST.json`）与 `dist/chalk-0.3.0.zip`，打包后冒烟 5 步；`tests-v0.3/t42-package.js` 以 T-42-01…08 八项校验发布说明、发布包、冒烟、版本同步、冻结面、0.2 物料可复建与证据本身。

默认语言版本仍为 **0.1**；0.2 发布物料（`tests-v0.2/` 78 项、`scripts/package-release.js`、`docs/RELEASE-NOTES-v0.2.md`、`docs/spec/CHALK-SPEC-v0.2.md`）与 0.1 冻结面（`tests/`、`examples/`、`docs/spec/CHALK-SPEC-v0.1.md`）保持原样。

## 1. 复建方式

```bash
# 0.3 套件（0.3 冻结面）：3 套件 / 26 用例（T-40 12 + T-41 6 + T-42 8）
node tests-v0.3/run.js

# 0.2 套件：7 套件 / 78 用例
node tests-v0.2/run.js

# 0.1 全量回归（含 verify-r1..r5）：20 套件 / 20 通过
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify

# R5 套件：3 套件 / 34 用例（含 J3 离线重标本轮已完成）
node tests-r5/run.js

# 0.3 发布包：dist/chalk-0.3.0/（MANIFEST.json）+ dist/chalk-0.3.0.zip + 打包后冒烟 5 步
node scripts/package-release-03.js
```

`dist/` 不入库；发布包可由 `node scripts/package-release-03.js` 逐字节复建（`filesDigest` 稳定）。

## 2. 文件索引

| 文件 | 内容 |
| --- | --- |
| `rel03-summary.json` | 发布证据汇总（schema `chalk-rel03-evidence/1`）：包元信息、`filesDigest`、语言版本表、0.3 套件 26/26（分项 12/6/8）、0.2 套件 78/78、0.1 全量 20/20、R5 套件 34/34、Gate R4 状态 |
| `rel03-pack.txt` | `node scripts/package-release-03.js` 实跑输出：`PACK PASS files=282 bytes=4071582 out=dist/chalk-0.3.0 zip=dist/chalk-0.3.0.zip zipBytes=1281008 zipEntries=283 filesDigest=d04d559199c52441…` + `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok demo-boundary-02=ok` |
| `rel03-v03-suite.txt` | `node tests-v0.3/run.js` 输出：`v0.3 SUITE suites=3 total=26 passed=26 failed=0` |
| `rel03-v02-suite.txt` | `node tests-v0.2/run.js` 输出：`v0.2 SUITE suites=7 total=78 passed=78 failed=0`（0.2 发布物料可复建、未被 0.3 改动破坏） |
| `rel03-v01-full-reg.txt` | `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify` 输出：`FULL-REGRESSION PASS suites=20 passed=20 failed=0` |
| `rel03-landing-map.md` | 0.3 发布落地映射：任务 → 交付物 → 校验用例 → 文档落点 |
| `README.md` | 本文件 |

## 3. 0.3 发布包内容口径

- **包名/版本**：`chalk` / `0.3.0`；`releaseVersion: "0.3"`；`releaseStatus: "internal-release"`（0.3 内部发布）。
- **MANIFEST**：schema `chalk-release-package/1`，逐文件 sha256、`filesDigest` 整体摘要、`languageVersions`（默认 0.1；可用 0.1/0.2/0.3；源 edition 0.1/0.2/0.3/0.4；`saveField` 0.1→`0.9-r1`、0.2→`0.2`、0.3→`0.3`、0.4→`0.4`）、`layout`、`verify`、`totals`。
- **zip**：条目 = 文件数 + MANIFEST（283 = 282 + 1），统一前缀 `chalk-0.3.0/`，固定 DOS 时间 2026-12-31。
- **冒烟 5 步**（`packSmoke`）：0.1 `examples/buy-item` validate（`0.9-r1`）；0.2 `examples-v0.2/battle` validate（`0.2`，rules 7，constraints 0）；0.3 `tests-v0.3/fixtures/t40/base-block` validate（`0.3`，`tables.static=1 / tables.save=1`，rules 2，constraints 1，operations 2，commands 2）；0.3 `execute take --args '{"b":1}'`（`committed`，`diff[0].table === 'Bag'`，`changes[0] = {column:'count', before:2, after:1}`）；`scripts/demo-boundary-02.js` 输出含 `DEMO PASS`。
- **拒绝覆盖**：目标目录存在、非空且无本脚本 `MANIFEST.json` → 退出 1，stderr 含「拒绝覆盖」，不删除原目录内容（T-42-04 覆盖）。

## 4. 校验映射

| 校验 | 文件 | 覆盖内容 |
| --- | --- | --- |
| T-42-01 | `tests-v0.3/t42-package.js` | `RELEASE-NOTES-v0.3.md` 内部发布口径、六章节、关键词、链接目标在位 |
| T-42-02 | 同上 | 打包（`--no-smoke --json`）+ `MANIFEST.json` 全套断言 + zip 条目/前缀/逐文件 sha256/`filesDigest` 重算 + 必含/排除 |
| T-42-03 | 同上 | 包内冒烟 5 步（0.1/0.2/0.3 validate、0.3 execute、`demo-boundary-02`） |
| T-42-04 | 同上 | `--help` 含本脚本名；带冒烟实跑输出 `PACK PASS` + `PACK SMOKE` 5 步；拒绝覆盖 |
| T-42-05 | 同上 | 版本口径与状态同步（VERSIONING §9 / README / docs README / 0.2 README / ROADMAP / GOALS / RELEASE-NOTES-v0.4 / 测试 README）；默认仍 0.1 |
| T-42-06 | 同上 | 冻结面：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字、`RELEASE-NOTES-v0.2.md` 未改、`package-release.js` 不含 0.3 物料、0 新错误码（104 行） |
| T-42-07 | 同上 | 0.2 发布物料可复建：`package-release.js` 仍产出 `chalk-0.2.0`（available 0.1/0.2，不含 v0.3 规范/说明，zip = 文件数 + 1） |
| T-42-08 | 同上 | 本目录证据在位有内容，`rel03-summary.json` 数字与发布一致，`rel03-pack.txt` / 全量回归 / 0.2 套件汇总行匹配 |

## 5. 关联文档

- 版本说明：[`docs/RELEASE-NOTES-v0.3.md`](../../../RELEASE-NOTES-v0.3.md)
- 规范：[`docs/spec/CHALK-SPEC-v0.3.md`](../../../spec/CHALK-SPEC-v0.3.md)（卷 A + 卷 B v0.2 逐字内嵌）
- 0.3 测试套件：[`tests-v0.3/README.md`](../../../../tests-v0.3/README.md)
- 0.3 R4 证据：[`docs/0.2/data/r4/README.md`](../r4/README.md)
- J3 离线重标（R5-3 / RM-52）：[`docs/0.2/18-R5-SAVE-RELABEL.md`](../../18-R5-SAVE-RELABEL.md)、[`docs/0.2/data/r5/README.md`](../r5/README.md)
- 版本口径：[`docs/VERSIONING.md`](../../../VERSIONING.md) §9
- 路线图：[`docs/0.2/10-ROADMAP.md`](../../10-ROADMAP.md) §7.2
