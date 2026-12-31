# 变更说明 · 2026-12-31：0.3 内部发布 + v0.4 规范卷 B 重建

> 面向团队的同步说明。覆盖两个提交：`f2ac0cc`（R4 后续 · 0.3 发布包 / 0.3 内部发布）、`e74e309`（修复 `CHALK-SPEC-v0.4.md` 卷 B 内嵌 v0.3）。
> 前置背景：`5cdd832`（R5-3 / RM-52，J3 离线重标工具）已在上一轮提交，本次未再改动其内容。

## 一、一句话摘要

- **0.3 进入内部发布**：新增 `scripts/package-release-03.js`，可一键产出 `dist/chalk-0.3.0/`（`MANIFEST.json`）+ `dist/chalk-0.3.0.zip` 并做 5 步打包后冒烟；发布说明改为内部发布口径；0.3 套件新增 T-42 八项，总数 18 → **26/26**。
- **v0.4 规范修好**：`CHALK-SPEC-v0.4.md` 的「卷 B · v0.3 逐字内嵌」块此前结构损坏（标记重复、夹带 2 份重复前置块、两处条款断句、内容停留在旧快照），现按当前 `CHALK-SPEC-v0.3.md` 全文重建，并在 T-52-12 补上逐字断言。

## 二、口径（同步时必须带上）

| 项 | 值 |
|---|---|
| 产品当前版本 | **0.3 内部发布**（`internal-release`） |
| 是否 1.0 / 正式发布 / 对外发布 | 全部**否**；0.x 期间一律称内部发布 |
| 默认语言版本 | 仍为 **0.1**（未变） |
| 0.4 状态 | 规范内部收口、**未对外发布**；0.4 发布包本次**未做**（后于 R6 后续补齐发布包 → **0.4 内部发布**，仍非 1.0 / 非正式发布，见 [RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md)） |
| 冻结面 | `src/` 0.1 行为、`CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、0.2 套件 78 项与 0.2 发布物料**零改动** |
| 数字基线 | 0 新错误码（104 行）、0 新 Host 方法（21）、信封 13 字段不变 |

## 三、变更一：0.3 发布包（`f2ac0cc`）

### 1. 发布包脚本 `scripts/package-release-03.js`（新增）

- 用法：`node scripts/package-release-03.js [--out <dir>] [--no-smoke] [--json]`，默认输出 `dist/chalk-0.3.0/` 与 `dist/chalk-0.3.0.zip`。
- 产物：`MANIFEST.json`（schema `chalk-release-package/1`，逐文件 sha256、`filesDigest`、`languageVersions`、`layout`、`verify`、`totals`）+ 同名 zip（283 条目 = 282 文件 + MANIFEST，固定 DOS 时间 2026-12-31）。
- 打包后冒烟 5 步：0.1 `examples/buy-item` validate → `0.9-r1`；0.2 `examples-v0.2/battle` validate（rules 7、constraints 0）；0.3 字段块 fixture validate（`tables.static=1 / tables.save=1`、rules 2、constraints 1、operations 2、commands 2）；0.3 `execute take`（`committed`，`Bag.count 2 → 1`）；`scripts/demo-boundary-02.js` → `DEMO PASS`。
- 目标目录已存在且非本脚本产物时**拒绝覆盖**（退出 1，原内容不动）。
- `dist/` 不入库，可随时复建。

实测（本次记录）：`files=282 bytes=4071582 zipEntries=283 zipBytes=1281008 filesDigest=d04d559199c52441… manifestSha256=5d2e61e1fcfcacb8`

### 2. 测试 `tests-v0.3/t42-package.js`（新增 T-42-01…08，已接入 `tests-v0.3/run.js`）

| 编号 | 覆盖 |
|---|---|
| T-42-01 | 发布说明口径与 19 项链接目标（内部发布、不是 1.0 / 正式发布、未对外发布） |
| T-42-02 | 打包产物 + MANIFEST 全套断言（必含文件、排除构建产物、逐文件 sha256、`filesDigest` 重算、zip 条目数与前缀） |
| T-42-03 | 包内冒烟 5 步 |
| T-42-04 | 打包脚本 CLI（`--help`、带冒烟实跑、拒绝覆盖非本脚本产物） |
| T-42-05 | 版本口径文档同步（README / VERSIONING / ROADMAP / GOALS / 各 README） |
| T-42-06 | 冻结面：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字、`RELEASE-NOTES-v0.2.md` 未动、0.2 打包脚本不含 0.3 物料、错误码 104 行 |
| T-42-07 | 0.2 物料可复建（仍产出 `chalk-0.2.0`，`available 0.1/0.2`，不含 v0.3 规范/说明） |
| T-42-08 | 证据在位且数字与发布一致 |

### 3. 文档与口径同步

- `docs/RELEASE-NOTES-v0.3.md`：整体改写为**内部发布**口径（标题、发布状态、交付表、快速开始、验证表、限制表、证据索引）；补 J3 已由 R5-3 提供的说明与 `src/cli.js` 用法 `--lang <0.1|0.2|0.3|0.4>`。
- `docs/spec/CHALK-SPEC-v0.3.md`：只改**卷 A 与头部**（卷 B 仍为 v0.2 逐字内嵌，未动）：新增 **A.7.5「0.3 发布包与发布校验（T-42）」** 八行；校验计数改为 **26/26** 并补 R5 34/34；A.1.1 / A.6 / A.7.1 / A.7.4 / A.8 / A.9 同步内部发布与 J3 已提供。
- `docs/VERSIONING.md`：新增 **§9「2026-12-31 更新：0.3 内部发布」**，§1 / §3 / §5 / §7 同步。
- `README.md`：标题改为 `（0.3 内部发布）`，当前版本、R4 后续段、快速开始（0.3 套件 26/26、R5 34/34、发布包命令）、文档导览同步。
- `docs/README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`（新增 §7.2、§14 新行）、`docs/CHALK-0.2-GOALS.md`、`docs/RELEASE-NOTES-v0.4.md`、`tests-v0.3/README.md`、`tests-r5/README.md`、`docs/0.2/data/r5/README.md`（26/26 快照注记）。
- `tests-v0.3/t41-release.js` 适配：T-41-03 关键词 `18/18` → `26/26`；T-41-04 标题 `--lang <0.1|0.2|0.3|0.4>`。

### 4. 证据 `docs/0.2/data/release-0.3/`

`rel03-summary.json`（schema `chalk-rel03-evidence/1`）、`rel03-pack.txt`、`rel03-v03-suite.txt`、`rel03-v02-suite.txt`、`rel03-v01-full-reg.txt`、`rel03-landing-map.md`、`README.md`。

## 四、变更二：v0.4 规范卷 B 重建（`e74e309`）

### 1. 修复前的问题

- `BEGIN SPEC-V0.3 VERBATIM` 出现 3 处（208 / 1145 / 1355），`END` 仅 1 处（2169），标记嵌套错乱（v0.3 / v0.2 / v0.1 各有多处未闭合）。
- 卷 B 内被塞入 2 份重复的 v0.4 前置块（头部 + 卷 A + 卷 B 标题 + 标记，共 416 行）；LEX-09、LEX-11 两条被截成半句跨行；块内共 1960 行，与任何版本的 v0.3 都不相等。
- 内嵌内容停留在 `b56e638` 时点的 v0.3 旧快照，落后于当前 v0.3（缺 A.7.5、T-42、26/26 等）。

### 2. 修复方式

- 以 v0.4 行 1–207（同步后）为头部 + 当前 `CHALK-SPEC-v0.3.md` 全文 + 单个 `END SPEC-V0.3 VERBATIM` 整段重建，不做局部替换。
- 文件由 2170 行降为 **1771 行**；`BEGIN` / `END` 各恰 1 处；卷 B 块内文本与当前 v0.3 **严格逐字相等**；`# CHALK 语言与运行时规范 v0.4`、`# 卷 A · 0.4 增补条款`、`# 卷 B · v0.3 规范全文` 各只出现 1 次。
- 同时清理 v0.4 自身头部/卷 A 的过时点：产品版本记为 0.3 内部发布；回归数字改为 R5 34/34、0.3 26/26、0.2 78/78、0.1 20/20；J3 改为「已由 R5-3 / RM-52 另行提供」；A.7 的 T-52-12 行写入卷 B 逐字校验；A.9 新增「卷 B 重建与逐字校验（R4 后续同步）」一行。**0 条款变更**（卷 A 语义不变）。

### 3. 新增断言（`tests-r5/t52-visibility-lang.js` T-52-12 内）

- `BEGIN` / `END SPEC-V0.3 VERBATIM` 各恰 1 处且顺序正确；
- 块内文本 === `docs/spec/CHALK-SPEC-v0.3.md` 全文（统一换行为 LF 后严格相等）；
- v0.4 标题 / 卷 A 标题 / 卷 B 标题各出现 1 次（防止前置块再被复制）。
- 用例数不变（T-52 仍 12 项，R5 仍 34/34）；负向核对过：旧文件在同一断言下失败（计数 3/1、块不相等、标题 3 次）。

### 4. 配套同步

`docs/RELEASE-NOTES-v0.4.md`（R5 期望改 `suites=3 total=34`、验证表 R5 行 34/34、逐字内嵌行改为实际断言内容）、`tests-r5/README.md` T-52-12 行、`docs/0.2/17-R5-VISIBILITY-LANG.md` T-52-12 行。`CHALK-SPEC-v0.3.md` 未改动。

## 五、改动文件清单

| 提交 | 文件 | 性质 |
|---|---|---|
| `f2ac0cc` | `scripts/package-release-03.js`（445 行） | 新增 |
| `f2ac0cc` | `tests-v0.3/t42-package.js`（465 行） | 新增 |
| `f2ac0cc` | `docs/0.2/data/release-0.3/*`（7 个） | 新增（证据） |
| `f2ac0cc` | `tests-v0.3/run.js`、`tests-v0.3/t41-release.js` | 修改（接入 T-42、关键词适配） |
| `f2ac0cc` | `docs/RELEASE-NOTES-v0.3.md`、`docs/spec/CHALK-SPEC-v0.3.md`（仅卷 A + 头部） | 修改 |
| `f2ac0cc` | `README.md`、`docs/README.md`、`docs/VERSIONING.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md`、`docs/CHALK-0.2-GOALS.md`、`docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/data/r5/README.md`、`tests-v0.3/README.md`、`tests-r5/README.md` | 修改（口径同步） |
| `e74e309` | `docs/spec/CHALK-SPEC-v0.4.md` | 重建卷 B + 头部同步（+74 / −452 行级） |
| `e74e309` | `tests-r5/t52-visibility-lang.js` | 修改（T-52-12 增逐字断言） |
| `e74e309` | `docs/RELEASE-NOTES-v0.4.md`、`tests-r5/README.md`、`docs/0.2/17-R5-VISIBILITY-LANG.md` | 修改（描述同步） |

## 六、验证结果

| 校验 | 结果 |
|---|---|
| `node tests-v0.3/run.js` | `v0.3 SUITE suites=3 total=26 passed=26 failed=0`（T-40 12 + T-41 6 + T-42 8） |
| `node tests-v0.2/run.js` | `v0.2 SUITE suites=7 total=78 passed=78 failed=0` |
| `node tests-r5/run.js` | `r5 SUITE suites=3 total=34 passed=34 failed=0`（T-51 15 + T-52 12 + T-53 7） |
| `node scripts/run-all.js --with-verify` | `FULL-REGRESSION PASS suites=20 passed=20 failed=0`（0.1 全量） |
| `node scripts/check-doc-links.js` | `broken=0`（重建去重后 checked 由 1514 降为 1503） |
| `node scripts/scan-no-game-terms.js` | `SCAN PASS files=27 hits=0` |

## 七、对团队的影响与注意事项

1. **口径统一**：对外/对内行文一律写「0.3 内部发布」，不要写「0.3 已发布」「正式版」「1.0」；默认语言版本仍是 0.1。
2. **不要提交 `dist/`**：发布包是构建产物，需要时跑 `node scripts/package-release-03.js` 复建；0.2 发布包同理（`scripts/package-release.js`，仍产出 `chalk-0.2.0`）。
3. **改 v0.4 规范的约束**：卷 B 是 v0.3 的逐字副本，改 v0.3 规范后必须重建卷 B 并保证 T-52-12 通过（`BEGIN`/`END` 各 1 处、块与 v0.3 全文严格相等）；不要再手工局部编辑卷 B。
4. **0.3 套件数字变了**：由 18/18 变为 26/26（新增 T-42 八项）；旧文档/脚本里若引用 18/18 需按快照口径理解，新口径以 26/26 为准。R5 由 27/27 变为 34/34（R5-3 的 T-53 七项，上一轮已生效）。
5. 0.1 冻结面与 0.2 发布物料零改动；0 新错误码、0 新 Host 方法、信封 13 字段不变。

## 八、未做 / 后续

- **0.4 发布包**：R6 后续已补齐（**0.4 内部发布**：`scripts/package-release-04.js` → `dist/chalk-0.4.0/` + `.zip`；0.4 套件 37/37；证据 `docs/0.2/data/release-0.4/`）；0.2 / 0.3 旧打包脚本未改。
- 0.3 / 0.4 示例迁移（`examples-v0.3` 等）、Rider 插件 0.3 / 0.4 语法支持：未做。
- R6 长期项（RM-61…65）：未开始。

## 九、参考

- 发布说明：[RELEASE-NOTES-v0.3.md](../../RELEASE-NOTES-v0.3.md)、[RELEASE-NOTES-v0.4.md](../../RELEASE-NOTES-v0.4.md)
- 版本口径：[VERSIONING.md](../../VERSIONING.md)
- 规范：[CHALK-SPEC-v0.3.md](../../spec/CHALK-SPEC-v0.3.md)、[CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)
- 0.3 发布证据：[docs/0.2/data/release-0.3/README.md](../../0.2/data/release-0.3/README.md)
- 路线图：[docs/0.2/10-ROADMAP.md](../../0.2/10-ROADMAP.md) §7.2、§14
- 代码与测试：[scripts/package-release-03.js](../../../scripts/package-release-03.js)、[tests-v0.3/t42-package.js](../../../tests-v0.3/t42-package.js)、[tests-r5/t52-visibility-lang.js](../../../tests-r5/t52-visibility-lang.js)
