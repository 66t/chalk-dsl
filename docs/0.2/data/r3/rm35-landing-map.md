# RM-35 落点映射：0.2 发布交付 → Gate R3 判据

> 依据：[10-ROADMAP.md](../../10-ROADMAP.md)（**Gate R3**：0.2 规范版本发布或内部发布；旧 0.1 套件仍可复跑；迁移清单全部关闭）；[13 §6](../../13-SPEC-0.2-DRAFT.md)（迁移要求，R3 四行全部关闭）；[13 §7.9](../../13-SPEC-0.2-DRAFT.md)（T-35-01…08）；DEC-04（0.1 冻结面不改）。
>
> 口径：0.2 是**内部发布**（`releaseStatus: internal-release`，2026-12-31，R3 收口），**不是 1.0、不是正式发布**；默认语言版本仍为 0.1，0.2 经 `--lang 0.2` / `CHALK_LANG=0.2` / `createHost({ lang: '0.2' })` 显式启用。

## 1. Gate R3 三条判据 → 落点与证据

| # | 判据（路线图） | 落点 | 证据 |
|---|---|---|---|
| ① | 0.2 规范版本内部发布，发布包可复建 | 单文件规范 [CHALK-SPEC-v0.2.md](../../../spec/CHALK-SPEC-v0.2.md)（`SPEC-VERSION: 0.2`、`RELEASED: 2026-12-31`、`LANGUAGE-VERSION: "0.2"`；卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌）；发布说明 [RELEASE-NOTES-v0.2.md](../../../RELEASE-NOTES-v0.2.md)；打包脚本 [package-release.js](../../../../scripts/package-release.js)（`dist/chalk-0.2.0/` + `chalk-0.2.0.zip` + `MANIFEST.json`） | [rm35-pack.txt](rm35-pack.txt)（`PACK PASS files=265 bytes=3590825 zipEntries=266 zipBytes=1105597 filesDigest=76f0a1076a89a09f` + 4 步冒烟 ok）；[rm35-summary.json](rm35-summary.json) `package`/`spec` 字段；T-35-01…05 |
| ② | 旧 0.1 套件仍可复跑，0.1 冻结面未改 | v0.1 规范 [CHALK-SPEC-v0.1.md](../../../spec/CHALK-SPEC-v0.1.md)（`FROZEN: 2026-12-27`、164 条款）逐字保留为卷 B；`examples/`、`tests/`、0.1 golden、[RELEASE-NOTES-v0.1.md](../../../RELEASE-NOTES-v0.1.md) 原样 | [rm35-v01-full-reg.txt](rm35-v01-full-reg.txt)（`FULL-REGRESSION PASS suites=20 passed=20 failed=0`）；T-35-07（164 条款、`battle-rollback.json` 仍 `E_INVARIANT`/`HpNonNegative`） |
| ③ | 迁移清单全部关闭 | [13 §6](../../13-SPEC-0.2-DRAFT.md) 四行（示例 / 测试·golden / 文档·演示·插件样本 / 关键字·工具）与规范 §A.5 均记「已关闭」；0.2 套件 **78/78** 覆盖四行（T-31 / T-32 / T-33 / T-35，另 T-14 / T-06 / T-07 覆盖 R2 语言面） | 规范 §A.5 ≥4 处「已关闭」（T-35-02）；[rm35-v02-suite.txt](rm35-v02-suite.txt)；T-35-06 / T-35-08 |

## 2. 交付物清单

| 交付 | 位置 | 关键点 |
|---|---|---|
| 0.2 单文件规范 | `docs/spec/CHALK-SPEC-v0.2.md` | 卷 A（A.1–A.8：范围与变更摘要、S-06 条件糖、S-07 标量边界函数、S-VER 版本与兼容、迁移要求、测试互查 G-0.1…0.4 与 T-06/T-07/T-14/T-31/T-32/T-33/T-35 + 插件、未纳入项、变更记录）+ 卷 B（v0.1 全文逐字内嵌，起止标记 `<!-- BEGIN/END SPEC-V0.1 VERBATIM -->`）；判读优先级 卷 A > 卷 B |
| 发布说明 | `docs/RELEASE-NOTES-v0.2.md` | 内部发布口径、0.2 做了什么（语言表面 / 交付物表 / 未纳入）、快速开始（7 条命令）、0.1→0.2 迁移指南（§3.1 启用 / §3.2 `IF/ELSE` / §3.3 `MAX/MIN/CLAMP` / §3.4 存档·内容包·工具）、验证与验收结论（Gate R3 判据）、已知限制、证据索引 |
| 发布包脚本 | `scripts/package-release.js` | 零依赖；输出目录缺省 `dist/chalk-0.2.0`（可 `--out`），同级 `.zip`；`MANIFEST.json`（schema `chalk-release-package/1`、name/version/releaseVersion/releaseStatus、`languageVersions`、逐文件 SHA-256、`filesDigest`）；`--no-smoke` 跳过冒烟；`PACK PASS` / `PACK SMOKE` |
| 发布包内容 | `dist/chalk-0.2.0/`（265 文件 / 3,590,825 字节）+ `dist/chalk-0.2.0.zip`（266 条目 / 1,105,597 字节） | 含 `src/`、`workbench/`、`examples/`、`examples-v0.2/`、`migrations/`、`tests/`、`tests-v0.2/`、`scripts/`、`plugins/` 与 18 个白名单文档；**不含** `docs/0.2/data/` 证据、`build/`、`dist/`、`.gradle/`、`.tmp-*`；`dist/` 不入库 |
| 发布校验测试 | `tests-v0.2/t35-release.js` | T-35-01…08 8/8（见 §4） |
| 版本口径 | `docs/VERSIONING.md` §4、`README.md`、`docs/README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`、`docs/CHALK-0.2-GOALS.md` | 0.2 内部发布；默认语言仍 0.1；Workbench `PACKAGE_VERSION=0.1.0` 与 MCP `0.1.0` 属 0.1 冻结面维持不变 |

## 3. 0.1 冻结面（未动）

- `docs/spec/CHALK-SPEC-v0.1.md`：`SPEC-VERSION: 0.1` / `FROZEN: 2026-12-27` / 164 条编号条款，逐字作为卷 B 内嵌且原文件未改。
- `tests/golden/expected/battle-rollback.json`：仍为 `E_INVARIANT` + `HpNonNegative`（0.1 行为，归档保留）；0.2 对应期望在 `tests-v0.2/golden/expected/`。
- `docs/RELEASE-NOTES-v0.1.md`：口径仍为「0.1 基线（内部关闭）… 不是正式发布」。
- `examples/`、`tests/`、`tests/golden/`、0.1 文档原文、`scripts/demo-three-cases.js`（48 步 / 291 断言）均未改。

## 4. 判定口径（T-35）

- T-35-01：v0.2 规范头部 `SPEC-VERSION: 0.2` / `RELEASED: 2026-12-31` / `LANGUAGE-VERSION: "0.2"`；卷 A / 卷 B 标记；卷 B 起止标记唯一且中间文本与 `CHALK-SPEC-v0.1.md` **逐字相等**。
- T-35-02：卷 A 含 A.1–A.8 章节、`IF`/`ELSE IF`/`ELSE`/`CLAMP`/`MAX`/`MIN`、`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`/`E_PARSE_EXPECTED`、`0 新错误码`、`脱糖`、`languageVersion`、`E_SAVE_FORMAT`、J1+J3、`RM-52`；A.5 迁移要求 ≥4 处「已关闭」；A.6 列入 T-35。
- T-35-03：`RELEASE-NOTES-v0.2.md` 写明 0.2 内部发布（不是 1.0 / 不是正式发布）；含 §1–§6 六章与 §3.1–3.4 迁移指南、快速开始命令、78/78、20/20、Gate R3；12 个关键链接目标均存在。
- T-35-04：`package-release.js --out <tmp> --no-smoke --json` 退出 0；MANIFEST `schema=chalk-release-package/1`、`name=chalk`、`version=0.2.0`、`releaseVersion=0.2`、`releaseStatus=internal-release`、`languageVersions`（默认 0.1、可用 0.1/0.2、存档字段 `0.9-r1`/`0.2`）；必含文件在位；无 `docs/0.2/data/`、无构建产物、无 `.tmp-`；逐文件字节数与 SHA-256 一致；`filesDigest` 可重算；zip 条目数 = 文件数 + 1（含 MANIFEST）且前缀统一 `chalk-0.2.0/`。
- T-35-05：包内 0.1 validate（`examples/buy-item`，`languageVersion="0.9-r1"`）、0.2 `--lang 0.2` validate（`examples-v0.2/battle`，rules 7 / constraints 0 / `"0.2"`）、`scripts/demo-boundary-02.js` 输出 `DEMO PASS：0.2 边界演示 7 步，47 项断言全部通过`。
- T-35-06：`VERSIONING.md` 有 §4「2026-12-31 更新：0.2 内部发布」并链接发布说明；`README.md` 含 0.2 内部发布 / 发布说明 / 78/78 / T-35 / `package-release.js`；`docs/README.md`、`docs/0.2/README.md` 记 RM-35 完成 + Gate R3 达成 + 78/78 + 发布说明链接；`10-ROADMAP.md` 记 RM-35、Gate R3 达成判定与正确相对链接；13 记 78/78、R3 收口、T-35 表；`tests-v0.2/README.md` 列 T-35；`CHALK-0.2-GOALS.md` 记 RM-35。
- T-35-07：`CHALK-SPEC-v0.1.md` 冻结标记与 164 条款；`battle-rollback.json` 仍 `E_INVARIANT`/`HpNonNegative`；`RELEASE-NOTES-v0.1.md` 口径未改；0.1 冻结面 8 个代表文件在位。
- T-35-08：`data/r3/rm35-summary.json`（schema `chalk-rm35-evidence/1`，package / tests / gateR3 字段）、`rm35-pack.txt`（`PACK PASS` + 4 步 `PACK SMOKE`）、`rm35-v01-full-reg.txt`（`suites=20 passed=20 failed=0`）、本映射在位有内容，`rm35-v02-suite.txt` 在位（由运行器重定向写出，套件内不读其内容以免自指；78/78 结论以 `rm35-summary.json` 与运行器退出码为准）；`data/r3/README.md` 记 RM-35 且不再含「未完成（RM-35 起）」；路线图含 Gate R3 三条判据原文。
