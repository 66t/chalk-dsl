# CHALK 0.4 版本说明（Version Notes — 规范收口，内部版本，未对外发布）

| 项 | 值 |
|---|---|
| 版本 | **0.4**（0.4 规范版本在 R5-2 收口，2026-12-31；0.x 期间属**内部版本**，**不是 1.0、不是正式发布**；产品当前版本记 **0.3 内部发布**（0.3 发布包已完成），0.4 为已实现并在 R5-2 收口的下一语言版本，版本口径见 [VERSIONING.md](VERSIONING.md)） |
| 语言版本字段 | `languageVersion = "0.4"`（0.1 为 `"0.9-r1"`、0.2 为 `"0.2"`、0.3 为 `"0.3"`；`format` / `formatVersion` / `schemaVersion` / `systemVersion` 不变，存档信封不增字段） |
| 规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（`SPEC-VERSION: 0.4`、`RELEASED: 2026-12-31`；**单文件**：卷 A 0.4 增补条款 S-09 + S-10（DEC-12 补落）+ 卷 B v0.3 规范全文逐字内嵌，卷 B 内含 v0.2 与 v0.1 基线全文） |
| 立项/设计 | [0.2/17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md)（R5-2 设计书）、[ADR-0028](adr/0028-r5-visibility-lang-predicate.md)（**Accepted**，2026-12-31）、[11 DEC-19 / DEC-24](0.2/11-DECISIONS.md)、[10 §7 RM-55](0.2/10-ROADMAP.md) |
| 基线 | [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)（0.3 内部发布，R4-5 收口 + R4 后续发布包）、[spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)（0.2 内部发布）与 [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md)（FROZEN 2026-12-27）**冻结面零改动**（DEC-04） |
| 默认语言版本 | **仍为 0.1**（`--lang 0.4` / `CHALK_LANG=0.4` / `createHost({ lang: '0.4' })` 显式启用；一个进程只跑一个版本） |
| 发布状态 | **未对外发布**：0.4 发布包 / 示例迁移 / Rider 插件 0.4 语法支持为后续任务；0.2 / 0.3 既有物料保持原样（0.3 内部发布：发布包 `scripts/package-release-03.js` 可复建） |
| 运行环境 | Node.js 22 LTS 及以上；零第三方依赖、无根 `package.json` / `node_modules`、CommonJS；测试为自建零依赖 runner |
| 实测平台 | Windows 10；Linux / macOS 未实测（LIM-12） |

## 1. 0.4 做了什么

0.4 是 R5-2（可见性 H2，RM-55）与 DEC-12 补落（S-10）的语言版本承载：在 0.3 冻结面上新增**两类**语言语义——**表级语言可见性谓词（S-09，R5-2）**与**模板生成枚举值源名可见（S-10，DEC-12，2026-12-31 补落）**，0.4 ⊇ 0.3。H1（R5-1，宿主层读时过滤）保持不变，二者可叠加（AND）。

**语言表面（0 新错误码、0 新 Host API 方法、0 新信封字段；保留字增 `VIEWER`）**

- **S-09-01 表体 `VISIBLE WHEN`**（规范卷 A §A.2）：静态表与存档表表体可写至多一处 `VISIBLE WHEN <Bool 谓词>`；重复 → `E_SEM_DUPLICATE`；`TEMPLATE` 体内 → `E_PARSE_UNEXPECTED`；0.1 / 0.2 / 0.3 仍拒绝（`E_PARSE_EXPECTED`，提示需要 0.4）；`VISIBLE` 非关键字，未紧跟 `WHEN` 时仍可作列名。
- **S-09-02 保留字 `VIEWER`**（§A.2）：0.4 保留字为 `IF` / `ELSE` / `VIEWER`；`VIEWER` 为谓词内的请求者标量（AST `Actor`），在 0.1–0.3 中仍是普通标识符；谓词外使用 `VIEWER` → `E_SEM_UNDEFINED`。
- **S-09-03 谓词语义与校验**（§A.3）：行级 Bool 表达式，裸列名绑定本表列；`Actor` 与任意标量（`Int`/`Float`/`String`/`Bool`）可比较，运行时严格相等（不同型即不等）；表限定列/未知列/模板参数 → `E_SEM_UNDEFINED`；子查询 → `E_SEM_SUBQUERY`；非 Bool → `E_TYPE_MISMATCH`；`RANDOM` → `E_RANDOM_POSITION`。
- **S-09-04 actor 模式 vs 系统模式**（§A.4）：仅 `phase:'query'` 的读路径按 actor 过滤（`table.read` / `query.run` / `analyze.prove` 及视图/规则/JOIN/聚合/`COUNT(*)`）；写（`command.dryRun`/`execute`）、约束检查、`save.save`、`save.load` 运行时、`save.replay`、`save.verify` 完整性判定为系统模式（全量，不裁剪）；裁判视角 `"*"` 跳过谓词与策略。
- **S-09-05 宿主门槛与三端**（§A.5）：宿主策略或模型含 `VISIBLE WHEN` 时，7 个受约束读出口缺 `viewer` → `E_ARG_MISSING`；与 H1 取 AND；0.4 无策略/无谓词时 `viewer` 可单独作 actor；CLI `--lang <0.1|0.2|0.3|0.4>`（0.4 可仅 `--viewer`）、MCP `CHALK_LANG=0.4` + 可仅 `CHALK_VIEWER`、Workbench `lang`/`--lang` + 可仅 `viewer`；`objects.describe` 对含谓词表附 `visibleWhen` 文本（无行数据）。
- **S-09-06 版本与存档**（§A.6）：新增 edition `0.4`（`languageVersion: "0.4"`；`is02()/is03()` 含 0.4、新增 `is04()`）；0.4 写档 `"0.4"`；读旧档沿用 J1（`E_SAVE_FORMAT`）；存档始终全量；默认语言版本仍 0.1。
- **S-10 模板生成枚举值源名可见（DEC-12，§A.10；2026-12-31 补落）**：0.4 下模板展开生成 `ENUM $e { ... }` 时，**枚举类型名**仍按 TPL-08 卫生改名（`Mode__Gen_1`），**枚举值不参与卫生改名**、保留源名（`On`/`Off`）；模板体内枚举字面量同样不改名；内容包写 `@On`/`@Off`，查询与规则结果返回 `"On"`/`"Off"`。**0.1–0.3 保持旧行为**（枚举值随模板卫生改名、内容包须写 `@On__Gen_1`），冻结不改。枚举值全局唯一（TYP-06）：0.4 下同名源值（同模板多次 APPLY 或调用方同名）→ 既有 `E_SEM_DUPLICATE`；不提供内部唯一后缀映射。**0 新关键字 / 0 新错误码 / 0 新 Host 方法 / 信封 13 字段不变。**

**实现与改动面**

- 语言层 7 文件：`src/core/lang.js`（0.4 edition、`is04`）、`src/core/ast.js`（`TableDecl.visibleWhen`、`Actor`）、`src/core/parser.js`（`VISIBLE WHEN` 子句、`VIEWER`）、`src/sema/analyzer.js`（`checkVisibilityPredicate`、`Actor` 可比较、谓词类型校验）、`src/interp/eval.js`（`actor` 上下文、`readRelation` 谓词过滤、`filterVisibleRows`）、`src/runtime/runtime.js`（`actor` 仅 query 相位透传、`readTable` 统一走 `readRelation`、`exprText`）、`src/interp/prove.js`（`actor` 透传）。
- DEC-12 补落（S-10）：`src/sema/template.js` 的 `collectTemplateDeclaredNames` / `cloneDecl(EnumDecl)` / `cloneLit(EnumLit)` 按 `is04()` 门控（仅 0.4 保留枚举值源名；0.1–0.3 旧行为不变）；analyzer/eval/persist/host 零改动；新增 `tests-v0.4/`（T-54-01…04 = 4/4）。
- 宿主/三端 4 文件：`src/host/api.js`（`actorSurface`、`modelHasVisibility`、`_resolveViewer`、`_readView` actor、`_visibleCounts` 叠加谓词、`objects.describe` `visibleWhen`、`analyze.prove` actor）、`src/cli.js`（`--lang` 0.4、0.4 可单 `--viewer`）、`src/mcp/server.js`（`CHALK_LANG`、0.4 可单 `CHALK_VIEWER`）、`workbench/server.js`（`lang`/`--lang`、0.4 可单 `viewer`）。
- 新增夹具 `tests-r5/fixtures/visibility/hidden04.chalk`（0.4 样本）与正式套件 `tests-r5/t52-visibility-lang.js`（T-52-01…12）；`tests-r5/lib/harness.js` 复制 `hidden04.chalk`；`tests-r5/run.js` 加载 T-52；`tests-v0.3/t40-fieldblock.js` / `t41-release.js` 同步 0.4 edition 列表与 CLI 文案断言。
- 规范与文档：`docs/spec/CHALK-SPEC-v0.4.md`、本文件、`docs/0.2/17-R5-VISIBILITY-LANG.md`、`docs/adr/0028-r5-visibility-lang-predicate.md`、`docs/HOST-API-V1.md` §3.6、`docs/MCP-INTEGRATION.md`、`docs/WORKBENCH-MANUAL.md`、`docs/0.2/10-ROADMAP.md`（RM-55）、`docs/0.2/11-DECISIONS.md`（DEC-24）、`README.md` / `docs/README.md` / `docs/0.2/README.md` / `docs/CHALK-0.2-GOALS.md` / `docs/VERSIONING.md`、`docs/0.2/data/r5/`（`rm55-*`）。

**交付物**

| 交付 | 位置 | 状态 |
|---|---|---|
| 0.4 单文件规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（卷 A S-09 + S-10 + 卷 B v0.3 全文逐字内嵌） | 内部收口（2026-12-31）；S-10 补落 |
| 0.4 版本说明 | 本文件 | 内部版本，未对外发布 |
| 设计书 / ADR | [17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md) · [ADR-0028](adr/0028-r5-visibility-lang-predicate.md)（Accepted） | 已落盘 |
| 测试套件 | `tests-r5/`：T-51（15）+ T-52（12）+ T-53（7）→ **34/34**；`tests-v0.4/`：T-54（4）→ **4/4** | 独立于 0.1/0.2/0.3 |
| 证据 | [data/r5/README.md](0.2/data/r5/README.md)：`rm55-summary.json`、`rm55-suite.txt`（以及 R5-1 `rm51-*`） | 已落盘 |
| R5 后续 | R5-3/RM-52 J3 离线重标工具已实现（`scripts/save-relabel.js`，T-53 7/7；见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)）；RM-53 不立项 / RM-54 已由 DEC 关闭；Gate R5 达成 | 已落盘 |

**未纳入 0.4**（见规范卷 A §A.8）：写路径/约束/存档/重放的视角裁剪；跨表谓词、子查询、`RANDOM`、表限定列名、`TEMPLATE` 体内表体谓词；条件效果；批量写 / 聚合；J2 双版本并存（DEC-16）；0.4 发布包 / 示例迁移 / 插件 0.4 语法支持。**J3 离线重标工具已于 R5-3/RM-52 实现**（`scripts/save-relabel.js`，见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)），不属于 0.4 规范本身。

## 2. 快速开始

```bash
# 1) 0.4 套件（DEC-12 / S-10 模板生成枚举值源名可见）—— 期望 v0.4 SUITE suites=1 total=4 passed=4 failed=0
node tests-v0.4/run.js

# 1b) R5 套件（宿主层可见性 H1 + 语言可见性 H2 + J3 离线重标）—— 期望 r5 SUITE suites=3 total=34 passed=34 failed=0
node tests-r5/run.js

# 2) 0.3 套件（0.3 内部发布）—— 期望 26/26
node tests-v0.3/run.js

# 3) 0.2 套件（0.2 冻结面）—— 期望 78/78
node tests-v0.2/run.js

# 4) 0.1 全量回归（0.1 冻结面 20 项口径不变）—— 期望 20/20
node scripts/run-all.js --with-verify

# 5) 用 0.4 语言版本读 0.4 样本（默认仍是 0.1）
node src/cli.js table --lang 0.4 --viewer 1 --system tests-r5/fixtures/visibility/hidden04.chalk --content tests-r5/fixtures/visibility/content.chalkc --name Hand --json
CHALK_LANG=0.4 CHALK_VIEWER=1 CHALK_ROOT=tests-r5/fixtures/visibility node src/mcp/server.js

# 6) 文档门禁
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
```

0.4 规范要点速查：[spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 卷 A（A.1 范围与变更摘要 / A.2 语法 / A.3 语义与校验 / A.4 actor 与系统模式 / A.5 宿主门槛与三端 / A.6 版本与存档 / A.7 测试互查 / A.8 未纳入项 / A.9 变更记录）。

## 3. 0.3 → 0.4 启用与迁移

### 3.1 启用 0.4

| 入口 | 0.1（默认） | 0.4 |
|---|---|---|
| CLI | `node src/cli.js ...` | `node src/cli.js --lang 0.4 ...`（或 `CHALK_LANG=0.4`）；0.4 下可仅 `--viewer <v>` |
| 环境变量 | 不设 / `CHALK_LANG=0.1` | `CHALK_LANG=0.4`（MCP 同时用 `CHALK_VIEWER` 固定 actor） |
| Host API | `createHost(...)` | `createHost({ lang: '0.4' })`；可配 `viewer`（0.4 单给）与 `visibility` |

默认仍是 0.1；0.4 是 0.3 的超集，0.3 写法（字段块实参）与 0.2 写法（`IF/ELSE`、`MAX/MIN/CLAMP`）在 0.4 下同样有效；同一 `VISIBLE WHEN` 写法在 0.1 / 0.2 / 0.3 下被拒（`E_PARSE_EXPECTED`），必须显式选择 0.4。

### 3.2 用法：把可见性写进模型（0.4）或留在宿主（0.1–0.4 均可）

```chalk
# 0.4 写法：表自带可见性谓词（读路径按 VIEWER 过滤；写/存档全量）
TABLE Deck {
    slot Int PRIMARY KEY
    card Int
    holder Int
    VISIBLE WHEN holder = VIEWER OR holder = 0
}
SAVE TABLE Hand {
    owner Int
    card  Int
    KEY (owner, card)
    VISIBLE WHEN owner = VIEWER
}
```

- 读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe` 与 `save.inspect/verify/load` 的计数）接受 `viewer`（CLI `--viewer`、MCP `CHALK_VIEWER`、Workbench `viewer`）；`"*"` 为裁判视角（全见）。
- 与 H1 宿主策略同时存在时取交集（AND）；存档/重放/写路径永久全量。
- 未提供 `viewer` 时含谓词模型的受约束读出口报 `E_ARG_MISSING`；写命令/存档不受影响。

### 3.3 存档、内容包与工具

- **0.4 存档**：0.4 引擎新写档 `languageVersion: "0.4"`；读 0.3 及更早档 → `E_SAVE_FORMAT`（J1）；离线重标工具已实现（R5-3/RM-52：`node scripts/save-relabel.js`，仅语义未变升档 0.2→0.3/0.4、0.3→0.4，见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)）。存档始终全量，不记录策略/视角/谓词。
- **内容包**：`.chalkc` 无版本字段，原样可用。
- **工具**：Rider / IDEA 插件不识别 0.4 `VISIBLE WHEN`（后续任务）；0.4 语法暂仅 CLI / Host 核心 / MCP / Workbench 支持。

## 4. 验证与验收结论

| 验证项 | 结论 | 证据 |
|---|---|---|
| 0.4 套件 `node tests-v0.4/run.js` | **4/4**（T-54-01…04；DEC-12 / S-10） | `tests-v0.4/t54-enum-source.js` |
| R5 套件 `node tests-r5/run.js` | **34/34**（T-51 15 + T-52 12 + T-53 7；R5-2 时 27/27） | `data/r5/rm55-suite.txt`（T-52 阶段证据）、`data/r5/rm52-suite.txt`（T-53 阶段证据） |
| T-52 语言可见性谓词 | T-52-01…12 全部通过；0 新错误码 / 0 新 Host 方法 / 信封 13 字段 | `tests-r5/t52-visibility-lang.js`、`data/r5/rm55-summary.json` |
| 0.3 套件 `node tests-v0.3/run.js` | **26/26**（T-40 12 + T-41 6 + T-42 8；R4 后续 0.3 发布包后；仅同步 0.4 列表与 CLI 文案断言） | `data/release-0.3/rel03-v03-suite.txt` |
| 0.2 套件 `node tests-v0.2/run.js` | **78/78**（0.2 冻结面不动） | 回归基线 |
| 0.1 全量 `node scripts/run-all.js --with-verify` | **20/20**（0.1 冻结面不动） | 回归基线 |
| 规范逐字内嵌 | 卷 B 块内文本 === `CHALK-SPEC-v0.3.md` 全文（逐字相等；`BEGIN`/`END SPEC-V0.3 VERBATIM` 各恰 1 处；v0.4 标题/卷 A/卷 B 标题各只出现 1 次）；T-52-12 断言 | `tests-r5/t52-visibility-lang.js` T-52-12 |
| 文档门禁 | `check-doc-links` 0 断链、`scan-no-game-terms` 0 命中 | `data/r5/README.md` |

**R5-2 / RM-55 判据**（[10-ROADMAP.md](0.2/10-ROADMAP.md) §7）：0.4 edition（`VISIBLE WHEN` + `VIEWER`）语法/语义/求值边界/宿主门槛/三端/版本与存档条款（S-09-01…06，卷 A）；正式套件 T-52-01…12 12/12（R5-2 时 R5 套件 27/27，R5-3 后 34/34）；既有套件 0.1 20/20、0.2 78/78、0.3 26/26 保持；0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变；默认语言版本仍 0.1、产品版本 0.3 内部发布（R4 后续发布包）；0.4 规范内部收口、未对外发布。

## 5. 已知限制与残余

| 项 | 说明 |
|---|---|
| 0.4 未对外发布 | 0.4 为已实现并在 R5-2 收口的内部语言版本；产品当前版本记 0.3 内部发布（0.4 未对外发布），默认语言版本仍 0.1；0.x 期间不得称 1.0 / 正式发布 / 已发布 |
| 0.4 发布物料 | 0.4 发布包、示例迁移、Rider 插件 0.4 语法支持均为后续任务；0.2 / 0.3 物料保持原样（0.3 发布包见 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md)） |
| 谓词范围 | 仅行级 Bool 表达式；不支持跨表引用、子查询、`RANDOM`、表限定列名、模板参数；`TEMPLATE` 体内表体不支持 `VISIBLE WHEN` |
| 语义边界 | 可见性裁剪仅作用于读路径（`phase:'query'`）；写/约束/存档/重放始终全量；读路径过滤不是密码学隔离，多视角并发服务应由部署方固定单一视角 |
| 存储与迁移 | 0.4 新写档 `languageVersion: "0.4"`；J1 拒读旧档；J3 离线重标工具已实现（R5-3/RM-52，见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)）；`save.migrate` 未纳入视角门槛 |
| 平台与工具 | 仅在 Windows 10 + Node 22 实测（LIM-12）；Rider 插件不识别 0.4 语法 |
| 生成枚举值源名（S-10） | 0.4 起模板生成枚举值保留源名（DEC-12）；**0.1–0.3 仍为改名值**（0.2 已发布冻结，DEC-12 原定 R2 落地未做，0.4 补落）；0.4 下枚举值全局唯一，重复源值按既有 `E_SEM_DUPLICATE` 拒绝；不提供「源名 + 内部唯一后缀映射」 |
| 历史限制 | 0.1 限制见 [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) §4；0.2 见 [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md) §5；0.3 见 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md) §5；0.4 未撤销其中任何一项 |

## 6. 证据索引

| 内容 | 位置 |
|---|---|
| 0.4 单文件规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) |
| R5-2 设计书 / ADR | [0.2/17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md) · [adr/0028-r5-visibility-lang-predicate.md](adr/0028-r5-visibility-lang-predicate.md) |
| R5-1 设计书 / ADR（H1 基线） | [0.2/16-R5-VISIBILITY-HOST.md](0.2/16-R5-VISIBILITY-HOST.md) · [adr/0027-r5-visibility-host-read-filter.md](adr/0027-r5-visibility-host-read-filter.md) |
| 决策清单 DEC-01…24 | [0.2/11-DECISIONS.md](0.2/11-DECISIONS.md) |
| 路线图与 RM-55 | [0.2/10-ROADMAP.md](0.2/10-ROADMAP.md) |
| R5 证据索引 | [0.2/data/r5/README.md](0.2/data/r5/README.md)（`rm55-summary.json`、`rm55-suite.txt`、`rm51-*`） |
| R5 测试套件说明 | [tests-r5/README.md](../tests-r5/README.md) |
| HOST-API 契约 | [HOST-API-V1.md](HOST-API-V1.md) §3.5（H1）/ §3.6（H2） |
| 集成手册 | [MCP-INTEGRATION.md](MCP-INTEGRATION.md) · [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md) |
| 0.3 基线版本说明与规范 | [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md) · [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md) |
| 0.2 / 0.1 基线 | [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md) · [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) |
| 0.4 套件（S-10 / DEC-12） | [tests-v0.4/README.md](../tests-v0.4/README.md)（T-54-01…04） |
| 版本口径 | [VERSIONING.md](VERSIONING.md) |
