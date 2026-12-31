# A5 · 0.4 发布包独立审计（2026-12-31）

> 对象：提交 `404e413`（「0.4 发布包（0.4 内部发布）」）后的仓库工作树，以及 `dist/chalk-0.4.0/`、`dist/chalk-0.4.0.zip` 现存产物。
> 口径：**独立审计，只读仓库**；所有实跑均在系统临时目录或只读对比进行，未修改仓库文件与 `dist/`（探针说明见文末附录 B）。
> 参照：[0.4 发布证据](../../0.2/data/release-0.4/README.md)、[0.4 版本说明](../../RELEASE-NOTES-v0.4.md)、[CHALK-SPEC-v0.4.md](../../spec/CHALK-SPEC-v0.4.md)、[T-61](../../../tests-v0.4/t61-package04.js)、[package-release-04.js](../../../scripts/package-release-04.js)。

## 0. 结论摘要

**引擎与语言面在本轮未发现新问题**；本次审计集中在 0.4 发布包（脚本 / 清单 / zip / 冒烟 / 证据 / 文档同步 / 校验套件 / 旧包可复建）。共 **4 条 P1、4 条 P2、5 条 P3（观察）**。

| 编号 | 级别 | 一句话 | 状态 |
|---|---|---|---|
| P1-1 | P1 | 现存 `dist/chalk-0.4.0(.zip)` 是**证据定稿前**的构建：包内 `rel04-summary.json` 仍是全 0 占位（`files/bytes/zipEntries/zipBytes=0`、`filesDigest=000…0`）、`rel04-self-in-package.txt` 仍是 `PENDING …` 种子、`rel04-pack.txt` 是更早一次构建且与包自身 MANIFEST 矛盾 | 实锤 |
| P1-2 | P1 | 打包冒烟不隔离环境变量：`CHALK_LANG=0.4 node scripts/package-release-04.js` **必失败**（exit 1；包内 `tests-r5` 29/34，5 条红） | 实锤，可复现 |
| P1-3 | P1 | 证据摘要与当前仓库重建结果已漂移（bytes/zipBytes/filesDigest 三者皆变），且 T-61-08 只做「64 位 hex / 字段相等」断言、全 0 也能过——**测试无法发现 P1-1 这类占位** | 实锤 |
| P1-4 | P1 | 「0.2 / 0.3 发布物料可复建」名不副实：0.3 包重建 **+71 文件**且包内自带旧证据与包自身矛盾（1078 vs 1007）；0.2 包 +6 文件并混入 03/04 打包脚本 | 实锤 |
| P2-1 | P2 | `MANIFEST.gitRevision=cd10712` 落后于当前 HEAD `404e413`（包在提交前打）；且脚本不记录脏工作区 | 实锤 |
| P2-2 | P2 | 文档仍有「0.4 发布包未做 / 0.4 未对外发布 / 0.4 发布包仍为后续任务」等过期表述（CHANGE-NOTICE、17 号、ADR-0028、VERSIONING §7/§12） | 实锤 |
| P2-3 | P2 | CI 不跑 0.4 套件、不跑 0.2/0.3/R5、不跑打包脚本；T-61 有若干盲区（zip 字节、占位、`gitRevision`） | 实锤 |
| P2-4 | P2 | Windows 上测试临时目录清理静默失败：仓内 77 个 `.tmp-*` 残留，仅 0.4 的 7 个 T-61 残留就约 **440 MB** | 实锤 |
| P3-1 | P3 | 自研 zip 的形态限制（无 ZIP64、16 位条目数、32 位偏移、不校验 CRC、`isOwnPackage` 不校验 name/version、无原子替换等） | 观察 |
| P3-2 | P3 | `REQUIRED` 只覆盖 35 个文件，缺证据/夹具时到冒烟阶段才报错；`INCLUDE_FILES` 缺失静默忽略 | 观察 |
| P3-3 | P3 | 冒烟内联 0.4 核心脚本未在模块间 `lang.reset()`（T-61-03 有），当前靠各模块自设版本通过 | 观察 |
| P3-4 | P3 | `docs/audit/2026-12-31/00-INDEX.md` 头部仍写「HEAD 3496715 / 0.3 内部发布 / 0.4 发布包未做」，与文末第 5–7 项矛盾 | 观察 |
| P3-5 | P3 | 解压工具兼容：zip 已设 UTF-8 标志（0x0800）且 13 个中文名正确，但 Git Bash 自带 `unzip` 仍按本地码页解出乱码 | 观察（已知） |

**总评**：0.4 发布包的**机制本身可用**（打包确定性、MANIFEST/zip 一致、清单对账、14 步冒烟、包内自验均有实据），没有发现包内容错误或安全越界；问题集中在 **「证据/产物的时点管理」与「冒烟的环境隔离」** 两处：

1. 最终证据（`rel04-summary.json` 等）是在构建 **之后** 回填的，但 dist 没有重建，导致**拿在手里的 zip 里是占位证据**；而重建又必然改变 `filesDigest`（证据文件在包内），形成自指循环，需要用「明示时点口径 + 非占位断言」兜住。
2. `packSmoke` 只对前 7 步清 `CHALK_LANG`，后 7 步继承父环境；`CHALK_LANG=0.4` 恰是文档推荐的启用方式，导致**设了环境变量的开发者无法打包**，且 T-61 的夹具主动删了该变量，测试测不到。

建议：**先修 P1-1（重建 dist）+ P1-2（冒烟剥离环境变量）+ P1-3（T-61 补非占位/真值断言与文档口径）**，再按 P2 收尾文档与 CI。P1-4 / P2-1 的修复需要产品口径决策（见 §5）。

---

## 1. P1 发现（建议发布前修复）

### P1-1 现存 `dist/chalk-0.4.0/` 与 `.zip` 内嵌占位/过期证据

**现象**（`dist/` 不入库，但它是提交时留下的实际产物）：

| 包内文件 | 包内实际内容 | 应有内容（仓库 `docs/0.2/data/release-0.4/`） |
|---|---|---|
| `rel04-summary.json` | `"files": 0, "bytes": 0, "zipEntries": 0, "zipBytes": 0, "filesDigest": "000…0"`（64 个 0） | `1078 / 12160102 / 1079 / 5563528 / f2c83ea5…9546` |
| `rel04-self-in-package.txt` | 7 行种子：首行 `PENDING real in-package run output` + 6 行硬编码汇总 | 41 行真实解压自验报告（含逐条 ok 与耗时） |
| `rel04-pack.txt` | `PACK PASS files=1078 bytes=12159696 … zipBytes=5563292 … filesDigest=4e8bdf944c44ddca manifestSha256=d48abf7aef6134c5` | `bytes=12160102 … zipBytes=5563528 … filesDigest=f2c83ea52af658aa manifestSha256=7ea47f50e63f5fac` |

- 同包 `MANIFEST.json` 记的是 `totals = {files:1078, bytes:12160102}`、`filesDigest = f2c83ea5…9546`、`manifestSha256 = 7ea47f50…`（与仓库 `rel04-pack.txt` 一致），**与包内自带的 `rel04-pack.txt` 行（12159696 / 4e8bdf94…）自相矛盾**。
- zip 与目录同源（zip 内 MANIFEST 与目录 MANIFEST 字节相等，sha 前缀 `7ea47f50e63f5fac`），故 zip 同样带这些占位证据。

**根因**：B3 构建 → 回填 `rel04-summary.json` 数字 → 从 `MANIFEST.json` 写回 `filesDigest` → 写 `rel04-self-in-package.txt` → 重跑 0.4/0.3/0.2/run-all 与 `rel04-pack.txt`。全程未再执行一次默认输出的 `node scripts/package-release-04.js`，`dist` 停留在旧输入状态；而提交的是新证据（与 dist 内 3 个文件不一致：`rel04-pack.txt`、`rel04-summary.json`、`rel04-self-in-package.txt`）。

**影响**：任何拿到 `dist/chalk-0.4.0.zip` 的验收者/同事，一打开就是全 0 摘要与 `PENDING` 占位，直接否定「包自包含、可自验」的结论；且包内 `rel04-self-in-package.txt` 的 T-61-08 在包内 `rel04-summary.json` 全 0 时仍显示 `ok`（见 P1-3），进一步掩盖问题。

**建议**：
1. 证据定稿后重建 dist 一次（`node scripts/package-release-04.js`；不带参数即写 `dist/chalk-0.4.0/` + `.zip`）。
2. T-61-08 加非占位断言：`summary.package.files > 0 && bytes > 0 && zipEntries === files + 1 && zipBytes > 0`、`filesDigest !== '0'.repeat(64)`、`rel04-self-in-package.txt` 不含 `PENDING` / 行数 > 20。
3. 在证据 README 与 `summary.notes` 写清：证据在包内 → **包内证据与仓库证据不可能同时等于「包含自己的包」的摘要**；`files/bytes/zipEntries/zipBytes/filesDigest` 全是「生成该证据时点的快照」，复建核对以 `MANIFEST.json` 与实际文件为准（现文案只提了 `filesDigest`）。

### P1-2 打包冒烟不隔离 `CHALK_LANG`：`CHALK_LANG=0.4` 时打包失败

**复现**（任一临时输出目录）：

```bash
CHALK_LANG=0.4 node scripts/package-release-04.js --out <tmp>/chalk-0.4.0 --json
# exit=1，stdout 为空；stderr 末段：
# PACK FAIL: 打包后冒烟未通过 {...}
# 其中 "r5 SUITE suites=3 total=34 passed=29 failed=5 elapsedMs=7539"
# FAILED: T-51-01/policy-validation, T-51-08/save-inspect-load,
#         T-51-13/workbench-adapter, T-52-11/workbench-adapter, T-53-06/invariants
```

**根因**（`scripts/package-release-04.js`）：
- 冒烟步骤 1–7（全部 CLI 调用）都显式传 `{ CHALK_LANG: '' }`；
- 步骤 8–14（`packSmoke` 第 388–432 行：`demo-boundary-02`、`tests-v0.2/run.js`、`tests-r5/run.js`、0.3 核心、0.4 核心、`check-doc-links`）传 `{}`，`runNode` 以 `Object.assign({}, process.env, env)` 继承父进程环境，于是 `CHALK_LANG=0.4` 透传进子套件。
- `tests-v0.4/lib/harness.js` 的 `runNodeIn` 主动 `delete e.CHALK_LANG`，所以 **T-61 永远测不到这条**；`tests-v0.2` / `tests-r5` 自身的套件又不隔离父环境（`CHALK_LANG=0.4 node tests-r5/run.js` 同样 29/34），叠加后必然红。
- `scripts/package-release-03.js` 是同一模式（同型风险，可一并修）。

**影响**：`CHALK_LANG=0.4` 是 README / RELEASE-NOTES-v0.4 明确推荐的启用方式；开发者按文档设了它，`node scripts/package-release-04.js` 就必失败，且失败点（R5 套件）与 0.4 打包毫无关系，极难自查。

**建议**：在 `packSmoke` 的 `runNode` 默认环境里统一 `delete CHALK_LANG / CHALK_VIEWER / CHALK_VISIBILITY`（或让 `runNode` 显式从干净 env 起步，仅 CLI 步骤按需传值）；T-61 增加一条「带 `CHALK_LANG=0.4` 的 `--no-smoke` 打包」不变量即可覆盖脚本入口，带冒烟的完整覆盖可由脚本侧修复后人工验证一次。

### P1-3 证据摘要已漂移 + T-61-08 无法识别占位（全 0 也能过）

**事实**（当前 HEAD `404e413`，工作区干净）：

| 来源 | files | bytes | zipBytes | filesDigest |
|---|---|---|---|---|
| `rel04-summary.json` / dist MANIFEST | 1078 | 12160102 | 5563528 | `f2c83ea5…9546` |
| 当前树重建（`--out <tmp> --no-smoke`） | 1078 | **12162425** | **5564809** | **`abe38f6e…0857`** |

- 差异仅 3 个文件（即证据自身）：`rel04-pack.txt`、`rel04-self-in-package.txt`、`rel04-summary.json`；`manifestSha256` 也随之由 `7ea47f50…` 变为 `8ab1f2a8…`。
- 这是「证据在 `docs/` 下 + `docs` 全量进包」的结构性自指（0.3 的 `rel03-*` 同型），**不是 0.4 独有**；但 0.4 的两个附加问题放大了它：(a) 包内证据是占位（P1-1）；(b) 文档只声明了 `filesDigest` 是时点值，`bytes/zipBytes` 漂移未说明。
- **T-61 的盲区**：T-61-08 对 `filesDigest` 仅断言 `/^[0-9a-f]{64}$/`（全 0 通过），对 `packageSelfCheck`/`suite` 数字仅断言与常量相等（种子文本也含相同子串），对 `rel04-pack.txt` 仅断言正则 `PACK PASS files=\d+ …`（不含数值一致性）；T-61-02 只断言 `res.files > 0`，不把重建结果与 summary 比。因此**「包内摘要为全 0」的包（P1-1 的 dist）在包内跑 T-61 仍是 `ok`**（`rel04-self-in-package.txt` 第 8 行即此结果）。

**建议**：
- 短期（不改结构）：按 P1-1 修 T-61-08 非占位断言 + 补「重建结果 `files === summary.package.files`」断言（`bytes/zipBytes/filesDigest` 受自指影响不做等值断言，但在文档里明示「快照」口径）；
- 中期（可选，消解自指）：把 `docs/0.2/data/release-0.4/` 从 `filesDigest` 计算中排除（或整目录不进包），让「包摘要」成为可复现量；代价是包内少一份证据副本，可在 README 说明由仓库提供。

### P1-4 「0.2 / 0.3 发布物料可复建」与事实不符：旧包重建内容已漂移且自带矛盾证据

**实测**（均 `--out <tmp> --no-smoke --json`，当前树）：

| 包 | 基线（证据记录） | 当前重建 | 差异 |
|---|---|---|---|
| 0.3（`scripts/package-release-03.js`） | 1007 文件 / 11710545 B / zip 1008 条 / 5384962 B / `34121faf…` | **1078 文件 / 12162425 B / zip 1079 条 / 5564767 B / `abe38f6e…`** | **+71 文件**，zip +179805 B |
| 0.2（`scripts/package-release.js`） | 265 文件 / 3590825 B / zip 266 条 / 1105597 B / `76f0a107…`（`rm35-summary`） | **271 文件 / 3888622 B / zip 272 条 / 1208249 B / `26744827…`** | **+6 文件** |

- **0.3 重建包内含**：`docs/spec/CHALK-SPEC-v0.4.md`、`docs/RELEASE-NOTES-v0.4.md`、`scripts/package-release-04.js`、`tests-v0.4/t61-package04.js`、`lib/geo.chalk`、`examples-v0.4/minesweeper/system.chalk`、`docs/0.2/data/release-0.4/rel04-summary.json`……**同时**包内 `docs/0.2/data/release-0.3/rel03-summary.json` 与 `rel03-pack.txt` 仍声称 `files=1007 / bytes=11710545 / filesDigest=34121faf…`——**重建出的 0.3 包与其自带证据矛盾**。
- **0.2 重建包内含**：`scripts/package-release-03.js`、`scripts/package-release-04.js` 与 0.4 口径的 `README.md`（不含 v0.3/v0.4 规范与说明——这一点 T-61-07 断言成立）；`docs/RELEASE-NOTES-v0.3/04` 与 `CHALK-SPEC-v0.3/04` 不在包内。
- 文档口径（[README](../../archive/history/README-VERSION-HISTORY.md)、[VERSIONING §13](../../VERSIONING.md)、RELEASE-NOTES-v0.4、`rel04-summary.scope.outOfScope`）称「0.2 / 0.3 发布物料保持原样可复建」。实际成立的只是：**旧脚本仍在、身份字段（version / releaseVersion / available）未变、能从当前树跑通**；产物内容与摘要已随文档/脚本集合演进，**不是原样、也不是可复现字节**。
- T-61-07 / T-42 / T-35 只断言身份与 `zipEntries === files + 1`，测不到漂移；T-61-06 的「`package-release.js` 不含 0.3/0.4 物料」只查脚本文本，不查 0.2 包产物（产物里确实有 03/04 脚本与 0.4 口径文档）。

**建议**：二选一并落到文档与测试文案：
- (A) 推荐：把口径改为「旧包脚本与身份保持可重建（产物随当前仓库演进，非字节复现；原始构建快照见 `docs/0.2/data/release-0.3/`、`docs/0.2/data/r3/rm35-summary.json`）」，并给 T-61-07 改名/改述与加注「内容漂移为已知」；
- (B) 如确需字节级复建：把 `package-release-03.js` / `package-release.js` 的 `docs` 等外延物料按版本白名单固定（工程量较大，且与「docs 全量」的 0.3 承诺冲突）。

---

## 2. P2 发现

### P2-1 `MANIFEST.gitRevision` 过期 + 不记录脏工作区

- `dist/chalk-0.4.0/MANIFEST.json`：`gitRevision = "cd10712"`；当前 HEAD `404e413`（0.4 发布包本身是在提交前打的）。重建后 `gitRevision = "404e413"`。
- 脚本只取 `git rev-parse --short HEAD`，不检测工作区是否 dirty：在未提交的工作区打包会得到一个「看起来干净」的提交号（`cd10712` 甚至不包含 `scripts/package-release-04.js` 与 `t61-package04.js`）。可追溯性上有缺口。
- **建议**：重建 dist（提交后再打一次）；脚本可加 `git status --porcelain` 检测，在 MANIFEST 记 `worktreeDirty: true/false`（不改 schema 亦可加可选字段，T-61-02 不必强制）；或在发布说明写明「发布包须在干净提交上构建」。

### P2-2 文档残留的「0.4 发布包未做 / 0.4 未对外发布」表述

| 位置 | 残留文本 | 备注 |
|---|---|---|
| `docs/CHANGE-NOTICE-2026-12-31.md:18` | 「0.4 状态 \| 规范内部收口、**未对外发布**；0.4 发布包本次**未做**」 | 该文件自述「面向团队的同步说明」、覆盖 0.3 两个提交；无入链、未标注已被 0.4 取代 |
| 同文件 `:120–122` | 「**0.4 发布包**：未做（等后续单独立项）」「0.3 / 0.4 示例迁移…未做」「R6 长期项（RM-61…65）：未开始」 | 三项均已落地 |
| 同文件 `:113` | 「需要时跑 `node scripts/package-release-03.js` 复建」 | 现在复建结果已变（P1-4） |
| `docs/0.2/17-R5-VISIBILITY-LANG.md:135–136` | 「0.4 edition 已实现并规范内部收口…**不是产品版本**」「0.4 发布包 / 示例迁移 / Rider 插件 0.4 语法支持为**后续任务**」 | 三件均已落地，且 0.4 已是当前产品版本（0.4 内部发布） |
| `docs/adr/0028-r5-visibility-lang-predicate.md:41` | 「0.4 规范内部收口、未对外发布；0.4 发布包 / 示例迁移 / Rider 插件 0.4 语法支持为后续任务」 | ADR 可视为历史，但现状句失实；`:45–46` 仍写 27/27、18/18 快照 |
| `docs/VERSIONING.md:98`（§12） | 「0.4 发布包仍为后续任务」 | 与 §13（已完成）直接矛盾 |
| `docs/VERSIONING.md:57/62/63/70`（§5–§8） | 「无 0.4 发布包 / 示例迁移 / Rider 插件 0.4 语法支持」「0.4 规范内部收口、未对外发布」等 | 属历代快照，但未标「当时快照」 |
| `docs/0.2/data/release-0.3/rel03-landing-map.md:48` | 「0.4 发布包未做」 | **0.3 已冻结证据，按约束不改**；仅作历史记录 |

**建议**：给 17 号、ADR-0028 的现状句加「（后续：0.4 内部发布，见 RELEASE-NOTES-v0.4）」注记（或按 ADR 惯例保留原文、在文首加一句 Superseded 说明）；VERSIONING §12 的该句加「（R6 后续已补齐，见 §13）」；§5–§8 也统一加「当时快照」标注；CHANGE-NOTICE 顶部加一行「0.4 后续状态见 0.4 内部发布说明」。0.3 证据不动。

### P2-3 CI 覆盖与 T-61 断言盲区

- `.github/workflows/ci.yml` 仅跑：`run-all --with-verify`（20 项 0.1 冻结回归）+ `check-doc-links` + `scan-no-game-terms` + `verify-r0`；**不跑** `tests-v0.4`（37）、`tests-v0.3`（26）、`tests-v0.2`（78）、`tests-r5`（34），也不跑 `package-release-04.js` / 03 / 02。0.4 的全部校验目前只在本机。ci.yml 头注释仍写「run-all 15 套件；--with-verify 20 项」（run-all 现为 20 套件）。
- `rider-plugin-ci.yml` 只按路径触发覆盖插件，不涉 0.4 套件。
- T-61 断言盲区（详见 P1-1/P1-3/P2-1）：
  - T-61-02：只数 zip 条目 + 3 个文件名 + 前缀；**不**比对 zip 内各文件字节与 MANIFEST 的 sha256（T-61-03 靠功能跑覆盖了一部分，但非全量）；不校验 `gitRevision` / `totals.bytes` / `zipBytes`。
  - T-61-04：未测 `--json` + 冒烟组合（失败时 stdout 为空、只有 stderr）；未测 `--out dist/chalk-0.3.0` 这类「同 schema 的旧包目录会被覆盖」；未测 `--out` 指向已存在空目录（正常覆盖）以外的情况。
  - T-61-08：无占位断言、无与重建的交叉校验（P1-3）。
- **建议**：CI 增 `node tests-v0.4/run.js`（至少 `tests-v0.4` 核心 + 打包脚本，若时长敏感可拆 job），以及 0.2/0.3/R5 套件；ci.yml 注释同步为 20 套件。T-61 增 zip 逐字节校验（可在 T-61-02 里解压比对 sha）与非占位断言。

### P2-4 测试临时目录清理静默失败，残留体积大（Windows）

- 仓内现状：`tests-v0.2/.tmp-*` 16 个、`tests-v0.3/.tmp-*` 6 个、`tests-v0.4/.tmp-*` **7 个**、`tests-r5/.tmp-*` 48 个，共 **77 个**；`tests/` 为 0。仅 `tests-v0.4/.tmp-t61-*` 每个约 **63 MB**（含解压包目录 + zip），7 个约 **440 MB**。
- `tests-v0.4/lib/harness.js:27–29` 的 `removeTmpDir` 把 `fs.rmSync` 异常**静默吞掉**；现场对残留目录做重命名/删除探针可成功，说明是子进程刚退出后的瞬时占用（Windows Defender/文件句柄常见），非永久占用。`makeTmpDir` 以新 PID 命名，下一轮不会复用旧目录，于是逐轮累积。
- 不入库（`.gitignore` 覆盖）、不入包（打包脚本 `.tmp-` 过滤 + `skipDir('.tmp*')`），不影响发布物，但会持续占盘，且 T-61 单目录最大放大了问题。
- **建议**：`removeTmpDir` 加重试（例如 3 次 / 200 ms 退避，或 `fs.rmSync(..., { maxRetries: 5, retryDelay: 200 })`）并保留失败时 stderr 提示；或在 `makeTmpDir` 时顺手清理同前缀的旧目录（按 mtime > 1 天）。此为非 0.4 新增的既有问题（0.3/R5 套件同样残留）。

---

## 3. P3 观察（低风险 / 可记录不改）

1. **P3-1 zip 形态与边界**（全部实测）：
   - 1079 条目、0 目录条目、0 重复、全部带 UTF-8 标志 `0x0800`；13 个中文名（`docs/archive/analysis-2026-12-30/*`、`docs/archive/prompts/*`、`docs/requirements/*`）正确；全部条目前缀 `chalk-0.4.0/`；`unzip -t` 通过；固定 DOS 时间 2026-12-31；重建确定性由 `--no-smoke` 两次比对（同输入）保证。
   - 限制：无 ZIP64；EOCD 条目数字段为 16 位（>65535 条目会截断）；偏移/大小为 32 位（>4 GB 不支持）；不写目录条目（主流解压器会自动建目录）；`extractZip` 只按顺序读本地头、仅校验解压后长度**不校验 CRC32**；`..` 检查为子串匹配（`a..b` 会被误拒，实际路径无此形态）；无 Unix 权限位（`external attr = 0`，靠 `node` 运行不受影响）。当前体量远低于上限，属未来限制。
   - `isOwnPackage` 只比对 `schema === 'chalk-release-package/1'`，不校验 `name/version`：`--out dist/chalk-0.3.0` 会删除并覆盖合法的 0.3 包。建议至少校验 `name === 'chalk'`；以及「先删旧目录再复制」非原子，复制中途失败会丢旧包（可先写临时目录再 `rename`）。
2. **P3-2 `REQUIRED` 覆盖面**：仅列 35 项（`tests-v0.4/` 下只列 `run.js`、`t61-package04.js`、`fixtures/t59/app.chalk`；`release-0.4/` 只列 `README.md`），缺其余文件不会在打包前报错，而是在冒烟阶段失败（更慢、定位更差）。`INCLUDE_FILES` 的 6 项若缺失会被 `filter(existsSync)` **静默跳过**（当前 6 项均存在）。
3. **P3-3** `packSmoke` 第 12 步的内联 `core04Code` 不在模块间 `lang.reset()`（T-61-03 的同段代码有 `lang.reset()`）；当前各模块入口自行 `lang.set('0.4')` 故实测通过，建议对齐。
4. **P3-4** `docs/audit/2026-12-31/00-INDEX.md` 头部仍是首次审计时的「对象：仓库当前 HEAD `3496715`（产品版本 0.3 内部发布）…0.4 发布包未做」，与文末追加的第 5–7 项（RM-61、R6 收口、0.4 发布包）矛盾；该目录不入包，建议在头部加一句「后续追加记录见文末第 1–7 项」。
5. **P3-5** zip 的 UTF-8 名已正确标记，Windows 资源管理器/7-Zip/`Expand-Archive`/Node 解压均正常；但 Git Bash 自带 `unzip` 仍按本地码页解出乱码中文名，导致包内 `docs/requirements` 等 13 个文件损坏、`check-doc-links` 误报断链。非发布包缺陷（工具行为），但建议在 `docs/0.2/data/release-0.4/README.md` 的「解压后独立自验」处补一句「Windows 上请用资源管理器/7-Zip/Expand-Archive 或 Node 解压，勿用 Git Bash 的 unzip」。

---

## 4. 已核对无问题（确认项）

- **包清单对账**：`INCLUDE_DIRS` + `INCLUDE_FILES` 范围内 git 跟踪文件 1083 个，除 5 个 `docs/audit/` 外全部在包（1083 − 5 = 1078）；包内 1078 个文件**全部**为已跟踪文件（0 个未跟踪/本地产物）。`.gitignore` 排除的本地数据（如 `docs/archive/superseded/.../execution/runs/`）未进包；无 `build/dist/.gradle/.idea/node_modules` 等产物；无 `.tmp-`；无 `docs/audit`。
- **MANIFEST 自洽**：dist 目录 1078 个文件的字节数与 sha256 与 `MANIFEST.json` **0 不符**；`filesDigest` 重算一致；`totals.files = 1078`；dist 实际文件数 1079（含 MANIFEST）。
- **zip 与目录同源**：zip 1079 条目、zip 内 MANIFEST 与目录 MANIFEST 字节相等（sha `7ea47f50e63f5fac…`）；解压后 1078 个文件与 MANIFEST sha 全对；`unzip -t` 无错误。
- **回归（本次干净工作区复跑）**：`tests-v0.4` → `suites=8 total=37 passed=37 failed=0`（`[T-61] total=8 passed=8`，`elapsedMs≈80s`）；`check-doc-links` → `files=208 checked=1603 broken=0`；`scan-no-game-terms` → `files=28 hits=0`。上一轮记录且在 0.4 自验中复现：`tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20。
- **冻结面**：由 T-61-06 覆盖且本次通过——v0.1 164 条款 / `FROZEN`、v0.2 卷 B 与 v0.1 逐字、v0.3 `SPEC-VERSION/RELEASED/S-08-01`、v0.4 卷 B 与 v0.3 逐字、RELEASE-NOTES-v0.2/v0.3 口径未改、错误码 104 行、`API_VERSION 1.0`、Host 21 方法、0.4 保留字 `IF/ELSE/VIEWER`。
- **证据文件完整性**：`docs/0.2/data/release-0.4/` 9 个文件在位且非空；`rel04-v04-suite.txt`（37/37）、`rel04-v03-suite.txt`（26/26）、`rel04-v02-suite.txt`（78/78）、`rel04-v01-full-reg.txt`（20/20）均含真实汇总行、无 `FAILED`/`failed=[1-9]`；`rel04-self-in-package.txt` 41 行、含 6 项自验记录（其 T-61-08 的通过存在 P1-1/P1-3 的效力问题）。
- **包内文档链接**：`check-doc-links` 在包内为 `files=200 checked=1584 broken=0`（比宿主少 8 个文件，对应 `docs/audit` 排除），与 `rel04-self-in-package.txt` 一致。
- **证据一致性（宿主）**：`rel04-pack.txt` 的 `PACK PASS` 数字与 `rel04-summary.json.package`、dist MANIFEST 三方一致（`1078 / 12160102 / 1079 / 5563528 / f2c83ea5…9546 / manifestSha256 7ea47f50…`）；`rel04-self-in-package.txt` 记的 `1078 文件 / f2c83ea5…` 与之一致。

---

## 5. 修复优先级建议

| 顺序 | 要做的事 | 对应发现 |
|---|---|---|
| 1 | 证据定稿后重建 `dist/chalk-0.4.0/` + `.zip`（默认参数），并在提交后重建（`gitRevision` 同步） | P1-1、P2-1 |
| 2 | `packSmoke` 统一剥离 `CHALK_LANG`（及 `CHALK_VIEWER`/`CHALK_VISIBILITY`），`package-release-03.js` 同型一并处理 | P1-2 |
| 3 | T-61-08 加非占位断言 + 「重建 `files === summary.package.files`」断言；T-61-02 补 zip 内字节 sha 比对；T-61-04 补 `CHALK_LANG` 隔离不变量；证据 README/笔记写清「files/bytes/zipBytes/filesDigest 全为时点快照」 | P1-1、P1-3、P2-3 |
| 4 | 统一旧包口径（推荐 A：改述「身份可重建、内容随当前仓库演进」）并同步 T-61-07 文案；若选 B 则改脚本白名单（工作量大） | P1-4 |
| 5 | 文档过期表述清理：CHANGE-NOTICE 顶部注记、17 号 / ADR-0028 加注、VERSIONING §12/§7 加「见 §13」/「当时快照」、00-INDEX 头部注记 | P2-2、P3-4 |
| 6 | CI 增跑 `tests-v0.4`（及其余套件）；清理临时目录加重试并报错；小项（`isOwnPackage` 校验 name、`REQUIRED` 补齐、`core04Code` 补 reset、证据 README 补解压提示） | P2-3、P2-4、P3-1、P3-2、P3-3、P3-5 |

---

## 附录 A：本次实跑数据

| 试验 | 命令 / 输入 | 结果 |
|---|---|---|
| 0.4 套件（宿主，干净树） | `node tests-v0.4/run.js` | `suites=8 total=37 passed=37 failed=0`（T-61 8/8） |
| 重建 0.4（无冒烟） | `node scripts/package-release-04.js --out <tmp>/chalk-0.4.0 --no-smoke --json` | `files=1078 bytes=12162425 zipEntries=1079 zipBytes=5564809 filesDigest=abe38f6e…0857 manifestSha256=8ab1f2a8…6048b zipSha256=e9ada2a7…c681`；`gitRevision=404e413` |
| 重建 0.4 与 dist 对比 | 逐文件比对 1078 项 | 文件集相同；3 个证据文件不同；`filesDigest` `f2c83ea5…` → `abe38f6e…` |
| 0.3 重建 | `node scripts/package-release-03.js --out <tmp>/chalk-0.3.0 --no-smoke --json` | `files=1078 bytes=12162425 zipBytes=5564767 digest=abe38f6e…`；包内含 0.4 规范/说明/打包脚本/rel04 证据，自带 `rel03-summary` 仍记 `files=1007` |
| 0.2 重建 | `node scripts/package-release.js --out <tmp>/chalk-0.2.0 --no-smoke --json` | `files=271 bytes=3888622 zipBytes=1208249 digest=26744827…`；含 `scripts/package-release-03.js`、`scripts/package-release-04.js`、0.4 口径 README；不含 v0.3/v0.4 规范与说明 |
| 带 `CHALK_LANG=0.4` 打包（带冒烟） | `CHALK_LANG=0.4 node scripts/package-release-04.js --out <tmp>/chalk-0.4.0 --json` | **exit=1**；stderr `PACK FAIL: 打包后冒烟未通过 … r5 29/34 failed=5: T-51-01、T-51-08、T-51-13、T-52-11、T-53-06` |
| zip 检查 | 自写解析 + `unzip -t dist/chalk-0.4.0.zip` | 1079 条目、无重复、全 UTF-8 标志、13 个中文名、全前缀 `chalk-0.4.0/`、zip MANIFEST 与目录 MANIFEST 相同、`No errors detected` |
| git 对账 | `git -c core.quotepath=false ls-files` vs MANIFEST | 范围内跟踪 1083、缺 5（全为 `docs/audit/`）、包内未跟踪 0 |
| 宿主门禁 | `node scripts/check-doc-links.js`、`node scripts/scan-no-game-terms.js` | `files=208 checked=1603 broken=0`；`files=28 hits=0` |

## 附录 B：审计边界与探针说明

- 所有打包试验均 `--out` 到系统临时目录；未运行默认输出路径，未重建 `dist/`，未改仓库任何跟踪文件。
- 残留目录探针：为确认 `.tmp-*` 清理失败是否为瞬时占用，对一个 `tests-v0.4/.tmp-t61-*` 残留目录（未跟踪、gitignored）做了重命名往返并删除了其内的 `chalk-0.4.0.zip`（残留包副本，非仓库/发布物文件）；该目录仍在，未被纳入任何提交。
- 未重跑 Rider 插件（本轮未改动）；未重跑 `tests-v0.3` / `tests-v0.2` / `tests-r5` / `run-all --with-verify`（沿用同轮提交前记录与包内自验输出；本审计的独立复跑只覆盖 `tests-v0.4` 与文档/扫描门禁）。

## 附录 C：处置记录（2026-12-31，修复提交 `2ff743c`）

本轮按用户选择「按口径改述，旧包先别动」处理 P1-1…4 与 P2 的文档过期表述；0.2 / 0.3 打包脚本与 `docs/0.2/data/release-0.3/` 等旧包物料均未改动。

- **P1-2 已修**：`scripts/package-release-04.js` 的 `runNode` 先复制父环境并 `delete childEnv.CHALK_LANG`，再合并步骤显式 env；冒烟 14 步不再继承外部 `CHALK_LANG`。`tests-v0.4/t61-package04.js` 的 T-61-04 改为在外部 `CHALK_LANG=0.4` 下带冒烟实跑（验证剥离生效）。
- **P1-3 已修**：T-61-08 增非占位断言——`package.files > 1000`、`bytes > 1e6`、`zipBytes > 1e5`、`zipEntries === files + 1`、`filesDigest` 64 hex 且非全 0；`rel04-pack.txt` 的 `PACK PASS` 数字与 `rel04-summary.json` 逐项一致且 `filesDigest` 前缀吻合；各证据文本不得含 `PENDING` / `bootstrap placeholder`；`rel04-self-in-package.txt` 须含解压自验命令与全部套件摘要；证据 README 须含「时点」口径。
- **P1-1 已修**：证据全部实跑更新（`rel04-v04-suite.txt` 为新 37/37 输出；`rel04-self-in-package.txt` 为新构建 `filesDigest=791e3e3a…` 的解压副本实跑：37/37、26/26、78/78、34/34、20/20、`broken=0`；`rel04-pack.txt` 与 `rel04-summary.json` 更新为构建 `files=1078 bytes=12171465 zipBytes=5568258 filesDigest=37522ba4…`）；提交后在干净树最终重建 `dist/chalk-0.4.0(.zip)`（`2ff743c`，`files=1078 bytes=12171471 zipBytes=5568252 filesDigest=8091009c…`，14 步冒烟 ok），包内证据与仓库已定稿证据一致、无占位/种子。
- **P1-4 按口径改述（不动旧包）**：`docs/0.2/data/release-0.4/README.md` §3、`docs/VERSIONING.md` §13、`docs/RELEASE-NOTES-v0.4.md` §5、`README.md`、`docs/0.2/README.md`、`docs/0.2/10-ROADMAP.md` §7.3、`docs/CHALK-0.2-GOALS.md`、`docs/spec/CHALK-SPEC-v0.4.md` 卷 A 统一说明：0.2 / 0.3 旧打包脚本未改、包名/版本/`languageVersions` 与命令身份不变，但包含清单随当前仓库跟踪文件增长，重建内容不等于历史包，历史证据数字为时点记录；旧包物料保持原样未改。
- **P2 文档过期表述已清理**：`CHANGE-NOTICE-2026-12-31.md`（0.4 状态行与 0.4 发布包行）、`docs/0.2/17-R5-VISIBILITY-LANG.md`（0.4 版本状态/后续）、`docs/adr/0028-r5-visibility-lang-predicate.md`、`docs/VERSIONING.md` §7 行 62 与 §12 行 98、`tests-v0.3/t41-release.js` 注释。
- **未处置（留后续）**：P2 的 `MANIFEST.gitRevision` 与脏工作区记录、CI 不跑 0.4/0.3/0.2/R5 与打包脚本、Windows 临时目录清理残留（`.tmp-*`）；P3 各项观察。
- **回归（修复后）**：`tests-v0.4` 37/37（T-61 8/8，宿主最终复跑 `v0.4 SUITE suites=8 total=37 passed=37 failed=0`）；`tests-v0.3` 26/26；`tests-v0.2` 78/78；`tests-r5` 34/34；`run-all --with-verify` 20/20；`check-doc-links` `files=209 checked=1615 broken=0`；`scan-no-game-terms` `files=28 hits=0`。
