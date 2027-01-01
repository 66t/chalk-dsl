# 版本口径（Versioning）

> 适用：CHALK 仓库内所有文档、交付物与对外表述。
> 最近校正：2026-12-28（当前版本由原内部称谓 v1.0 校正为 **0.1**）；**2026-12-31 更新：0.2 内部发布（R3 收口，见 §4）**；**2026-12-31 补记：R4（R4-1…R4-5 已落 0.3 edition + 字段块实参实现 + 规范内部收口，未对外发布，见 §5）**；**2026-12-31 补记：R5-1 可见性 H1（宿主读时过滤，语言版本不变，见 §6）**；**2026-12-31 补记：R5-2 可见性 H2（0.4 edition 语言可见性谓词，规范内部收口、未对外发布，见 §7）**；**2026-12-31 补记：R5-3 J3 离线重标工具（RM-52，离线脚本 `scripts/save-relabel.js`，不改语言版本与规范，见 §8）**；**2026-12-31 更新：0.3 内部发布（R4-5 规范收口 + R4 后续 0.3 发布包，见 §9）**；**2026-12-31 补记：DEC-12 补落 0.4 S-10（模板生成枚举值源名可见，见 §10）**；**2026-12-31 补记：RM-61 补齐 0.4 S-11/S-12/S-13（模板命名空间与限定名、目标宏 `MACRO`、编译期 `IF`/`FOR`，见 §11）**；**2026-12-31 更新：0.4 内部发布（R5-2 规范收口 + R6 元编程/生态补齐 + 0.4 发布包，见 §13）**；**2027-01-01 决策：默认语言版本切到 0.4、Workbench 边界、四件交付物对外发行（见 §14，ADR-0029）**；**2027-01-01 整改：第二轮总控审计 P0/P1/P2 收口（基线封存、双包边界、许可证、Workbench 结构编辑、Rider 20/20、G3 0.4 复核，见 §15，ADR-0032）**。

> **历史时点读法（2027-01-01 起）**：§3–§13 为 2026-12-28 至 2026-12-31 的逐日时点记录，其中「默认仍 0.1 / 默认语言版本仍为 0.1」「产品版本仍为 0.x」等均为**当时口径**，不再作为现行规则；自 2027-01-01 起现行规则以 **§14（默认语言版本 0.4，0.1 显式回退）与 §15（第二轮总控审计整改）** 为准。

## 1. 版本线

| 对象 | 当前值 | 说明 |
|---|---|---|
| **产品版本（CHALK 语言与实现）** | **0.4**（0.4 内部发布，R5-2 规范收口 + R6 元编程/生态补齐 + 0.4 发布包，2026-12-31；见 §13） | 0.1 为冻结基线、0.2 / 0.3 为前一内部发布版本、0.4 为当前内部发布版本；**内部发布 / 内部开发版本，不是 1.0，不是正式发布**；2027-01-01 决策 D-DEL-3 起四件交付物以 0.4 为基线对外发行（见 §14；对外交付清单完成前外部材料写「0.4（内部发布，对外发行准备中）」）。**默认语言版本自 2027-01-01 起为 0.4**（`languageVersion: "0.4"`）；0.1（`"0.9-r1"`，冻结基线）/ 0.2（`"0.2"`）/ 0.3（`"0.3"`）经 `--lang` / `CHALK_LANG` / `createHost({lang})` 显式回退启用；发布说明 [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md)（旧版见 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md)、[RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md)）、路线图 [0.2/10-ROADMAP.md](0.2/10-ROADMAP.md) |
| 语言规范 | `SPEC-VERSION: 0.2`（[spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)：**单文件**，卷 A 0.2 增补条款 + 卷 B v0.1 全文逐字内嵌，0.2 内部发布 2026-12-31）；`SPEC-VERSION: 0.3`（[spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)：**单文件**，卷 A 0.3 增补条款 S-08 + 卷 B v0.2 规范全文逐字内嵌，**0.3 内部发布 2026-12-31**（R4-5 规范收口 + R4 后续 0.3 发布包），默认语言版本仍 0.1（2026-12-31 时点；自 2027-01-01 起默认 0.4，见 §14）；说明 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md)）；`SPEC-VERSION: 0.4`（[spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)：**单文件**，卷 A 0.4 增补条款 S-09 语言可见性谓词 + S-10 模板生成枚举值源名可见（DEC-12 补落）+ S-11 模板命名空间与限定名 + S-12 目标宏 `MACRO` + S-13 编译期 `IF`/`FOR`（DEC-25/26/27，RM-61 补齐）+ 卷 B v0.3 规范全文逐字内嵌，R5-2 规范内部收口 2026-12-31、DEC-12 S-10 同日补落、RM-61 三项同日补齐，**0.4 内部发布 2026-12-31（见 §13），未对外发布**；说明 [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md)）；基线 `SPEC-VERSION: 0.1`（[spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md)，FROZEN 2026-12-27，逐字不改） | 随产品版本；0.1 冻结面 = R1–R4 冻结子集合并后的 164 条条款 + 勘误 E-01…E-14 + LIM-01…LIM-12；v0.1 文本冻结不改（DEC-04）；0.2 增量原件 [0.2/13-SPEC-0.2-DRAFT.md](0.2/13-SPEC-0.2-DRAFT.md) v1.0、0.3 增量原件 [0.2/15-SPEC-0.3-S08-DRAFT.md](0.2/15-SPEC-0.3-S08-DRAFT.md) v1.3 与 0.4 增量设计书 [0.2/17-R5-VISIBILITY-LANG.md](0.2/17-R5-VISIBILITY-LANG.md) 保留为工作稿 |
| 历史语义草案 | `v0.1-draft`（[spec/CHALK-SPEC-v0.1-draft.md](archive/spec/CHALK-SPEC-v0.1-draft.md)，原 `CHALK-SPEC-v0.9.md`） | R0–R2 期间的设计草案（`v0.1-draft3`…`draft9`）；非规范、非发布版本 |
| Host API 契约 | **v1**（`API_VERSION = '1.0'`，[HOST-API-V1.md](HOST-API-V1.md)） | 接口契约版本，**独立于产品版本**；0.1 / 0.2 均保持不变，21 个方法 |
| MCP 协议 | `2026-07-28` 无状态协议 | 跟随 MCP 官方协议版本（勘误 E-11 / ADR-0019） |
| 内容包 / 存档字段 | `languageVersion`、`systemVersion`、`schemaVersion`、`formatVersion` | 内容与存档的契约字段（如 `languageVersion: 0.9-r1`、`systemVersion: 1.0`、`formatVersion: 1`、`schemaVersion: 1`），由模型/迁移自行声明，**不是产品版本**。**R2/RM-21（2026-12-31）**：0.2 语言版本写 `languageVersion: "0.2"`（0.1 仍 `"0.9-r1"`，二者严格相等比对、互不读）；`systemVersion`/`formatVersion`/`schemaVersion` 不变 |

**判读**：看到 `apiVersion: "1.0"` 或 `systemVersion: "1.0"` 指的是契约字段，不代表 CHALK 产品是 1.0；产品版本以本表第一行为准。

**存档版本契约（D9，2026-12-29，见 [ADR-0023](adr/0023-save-version-contract.md)）**：`schemaVersion` 升档走 `save.migrate`（先 dryRun；迁移后可 `replay` 报 `E_SAVE_REPLAY_MISMATCH`，如实）；`systemVersion` / `languageVersion` 不迁移（不匹配即 `E_SAVE_CONTRACT` / `E_SAVE_FORMAT`，fail-closed）；同 `systemVersion` 改规则有语义漂移风险，**语义变更必须提升 `systemVersion`**（页指纹入档为后续 ADR）。

## 2. 2026-12-28 校正记录

- 校正前：R0–R5 阶段材料把当时的目标基线预告性地写作 **v1.0（冻结）**，并把 0.1 视为「候选发布（待项目方签字）」；后续条目记作 **v1.1 backlog**。
- 校正后：按实际成熟度统一为 **0.1**（当前开发基线）与 **0.2**（下一版本）。0.1 不进入发布签字流程，原「候选发布」表述不再使用；`BL-40`（外部评审/发布签字）保留但推迟到真正发布阶段。
- 执行：仓库内现行文本文档、应自验脚本、测试与示例注释已统一替换（`v1.0`→`v0.1`、`v1.1`→`v0.2`、`v0.9-draftN`→`v0.1-draftN`）；规范、发布说明、整改报告、ADR-0020、截图目录、conformance 规范校验脚本同步改名。
- 不改写范围（历史快照）：
  - `archive/`（legacy 归档，保留原样）；
  - `video/` 与成片（2026-12-27 快照，工程源码/画面中的旧称 v1.0 指当前 0.1；`docs/VIDEO-*.md` 文本已随全仓替换，如需画面统一在 0.2 之后重制）；
  - `docs/archive/phase-reports/R5*.md` 等阶段报告中「候选发布 / 发布签字」的当时叙述保留为历史记录，以本文件与 [CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md) 为准；
  - `docs/archive/spec/CHALK-SPEC.md`、`docs/archive/spec/COMPILER-RUNTIME.md`（M0–M4 legacy 基线）。

## 3. 版本纪律

1. 0.x 期间任何对外口径必须写 **0.1 / 0.2**，不得称「1.0」「正式版」「已发布」；0.1 的能力边界必须与 [CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md) 一致。
2. 0.1 是冻结基线：`src/`、`workbench/`、`src/mcp/` 的语言/查询/存档/Host API/MCP/Workbench 语义只接受勘误级澄清（记录于规范勘误表与 ADR）；已冻结的规范与 conformance 证据可复跑。
3. 任何新语义、新语法、新 API 方法进入 **0.2+**：须先有证据（基准/对照）与 Accepted ADR，再写规范草案与实现；未立项前不得在 `src/` 落地（见 [CHALK-0.2-PLAN.md](archive/history/CHALK-0.2-PLAN.md)）。**R2（2026-12-31 起）已立项落地**：0.2 版本门控实现（当时默认 0.1 不变，0.1 套件 20/20；0.2 经 `--lang 0.2` / `CHALK_LANG=0.2` / `createHost({lang})` 启用），规范依据 [0.2/13](0.2/13-SPEC-0.2-DRAFT.md) v1.0。**R2/R3 收口（2026-12-31）**：0.2 落主干（版本门控、条件糖、标量 `MAX/MIN/CLAMP`）并完成迁移（`examples-v0.2/`、`tests-v0.2/` 78/78、0.1 文档版本注记、Rider 插件 0.2.1），规范收口为单文件 [spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)，发布包 `node scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip`）；0.1 套件保持 20/20。**R4 立项（2026-12-31，R4-0 只落文档）**：依 DEC-10/DEC-14 立项结构化字段块实参（[0.2/14](0.2/14-R4-METAPROG-CHARTER.md)、[ADR-0026](adr/0026-r4-structured-field-block-args.md)），**新开 0.3 edition**（`languageVersion: "0.3"`，0.3 ⊇ 0.2，默认仍 0.1；2026-12-31 时点，自 2027-01-01 起默认 0.4，见 §14；0.1/0.2 冻结面零改动）；**R4-1/R4-2（2026-12-31）**：ADR-0026 转 **Accepted**、S-08 草案 [0.2/15](0.2/15-SPEC-0.3-S08-DRAFT.md) v1.0、实现落 `src/` 4 文件 +130/−15 行；**R4-3/R4-4（2026-12-31）**：`tests-v0.3/` T-40-01…12 **12/12**、RM-45 三臂成本对照（[09 §12](0.2/09-EXPRESSION-COST.md) + `0.2/data/r4/rm45-cost.md`）；**R4-5 规范收口（2026-12-31）**：`docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A S-08 + 卷 B v0.2 逐字内嵌）+ [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md) + `src/cli.js` 用法 `--lang <0.1|0.2|0.3>` + `tests-v0.3/` T-41 发布校验（0.3 套件 **18/18**）；**Gate R4 达成**。**0.3 内部发布（2026-12-31，R4 后续）**：0.3 发布包 `scripts/package-release-03.js`（`dist/chalk-0.3.0/` + `.zip` + `MANIFEST.json`，包自包含；zip 解压副本冒烟 10 步）与 `RELEASE-NOTES-v0.3.md`（内部发布口径），0.3 套件 **26/26**（T-40 12 + T-41 6 + T-42 8，见 §9）；0.3 示例迁移 / Rider 插件 0.3 语法支持仍为后续任务。
4. 版本号变更须同步：`README.md`、`docs/README.md`、规范头部 `SPEC-VERSION`、[RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) / [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md)、`scripts/package-workbench.js` 的 `PACKAGE_VERSION`、`src/mcp/server.js` 的 `SERVER_INFO.version`，并更新 `scripts/verify/verify-r5.mjs` 中对应断言。**0.2 内部发布口径（2026-12-31 时点；自 2027-01-01 起默认 0.4，见 §14）**：默认语言版本当时仍为 0.1，Workbench 打包（`PACKAGE_VERSION=0.1.0`）与 MCP 服务端（`chalk-mcp 0.1.0`）的版本常量维持 0.1 不变（属 0.1 冻结面），待默认语言版本切换时一并升版；0.2 发布包版本见 `scripts/package-release.js`（`PACKAGE_VERSION=0.2.0`）。
5. 0.1 的冻结日期为 2026-12-27；0.1 校正与整改日期为 2026-12-28。

## 4. 2026-12-31 更新：0.2 内部发布

- 产品版本记为 **0.2（内部发布）**：0.2 规范版本经 R1 定稿、R2 实现、R3 迁移收口，于 2026-12-31 内部发布（Gate R3 达成）；0.1 冻结基线原样保留、0.1 套件 `run-all --with-verify` 20/20 可复跑。
- 规范：`docs/spec/CHALK-SPEC-v0.2.md` 收口为单文件（`SPEC-VERSION: 0.2`、`RELEASED: 2026-12-31`）：卷 A 增补条款（S-06 条件糖、S-07 边界函数、S-VER 版本策略、迁移要求、测试互查）+ 卷 B v0.1 冻结全文逐字内嵌。
- 口径：0.x 期间仍不得称「1.0」「正式版」；0.2 为内部发布，对外表述写「0.2（内部发布）」或「0.2」。默认语言版本当时仍为 0.1，0.2 需显式启用（2026-12-31 时点；自 2027-01-01 起默认 0.4，见 §14）。
- 发布材料：发布说明 [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md)；发布包 `node scripts/package-release.js`（`dist/chalk-0.2.0/` + `dist/chalk-0.2.0.zip`，`MANIFEST.json` 逐文件 SHA-256 + `filesDigest`，`dist/` 不入库）。

## 5. 2026-12-31 补记：R4（0.3 edition 已实现、规范内部收口，未对外发布）

- **R4-0 立项（只落文档）**：[0.2/14-R4-METAPROG-CHARTER.md](0.2/14-R4-METAPROG-CHARTER.md)（立项书 v1.1）+ [ADR-0026](adr/0026-r4-structured-field-block-args.md)；**R4-1/R4-2（2026-12-31）**：负责人确认六项按建议默认 → ADR-0026 **Accepted**；S-08 草案 [0.2/15-SPEC-0.3-S08-DRAFT.md](0.2/15-SPEC-0.3-S08-DRAFT.md) v1.3；**0.3 edition 与结构化字段块实参已落入 `src/`**（`lang.js` / `ast.js` / `parser.js` / `template.js` 4 文件 +130/−15 行，`src/cli.js` 仅用法文案同步）；0.1 冻结面与 0.2 规范/发布物料均不变（0.2 套件 78/78、0.1 全量 20/20）。
- **版本 0.3 edition**：**新开 0.3 edition**（`languageVersion: "0.3"`，0.3 为 0.2 超集；`--lang 0.3` / `CHALK_LANG=0.3` / `createHost({lang:'0.3'})`；默认仍 0.1；2026-12-31 时点，自 2027-01-01 起默认 0.4，见 §14）承载「结构化字段块实参」（S-08）；0.1 / 0.2 下同一写法保持被拒（`E_PARSE_EXPECTED`）。**0.3 规范内部收口（R4-5，2026-12-31）**：`tests-v0.3/` T-40 12/12 + T-41 6/6 = **18/18**（`rm42-v03-suite.txt`）→ R4-4 RM-45 成本对照（`data/r4/rm45-cost.md` + 09 §12）→ R4-5 单文件规范 [CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)（卷 A S-08 + 卷 B v0.2 逐字内嵌，逐字比对相等）+ [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md) + `tests-v0.3/t41-release.js`；**Gate R4 达成**。**0.3 发布物料（R4 后续，2026-12-31）**：0.3 发布包 `scripts/package-release-03.js` → `dist/chalk-0.3.0/` + `.zip` + `MANIFEST.json`（包自包含；zip 解压副本冒烟 10 步）；`RELEASE-NOTES-v0.3.md` 改为内部发布；0.3 套件 **26/26**（T-42 8 项）；0.3 示例迁移 / Rider 插件 0.3 语法支持仍为后续任务；见 §9。
- **版本线（R4-5 当时）**：§1 表"当前版本"当时为 **0.2（内部发布）**；0.3 于 R4-5 为已实现并规范收口的下一语言版本；0.3 内部发布见 §9，对外表述不得称 0.3 为已发布（正式）版本。
- **存档口径（已实现）**：0.3 引擎新写档 `languageVersion: "0.3"`；读 0.1/0.2 档 `E_SAVE_FORMAT`（J1，沿用 DEC-16，`persist/save.js` 读 `languageVersion()` 自动生效）；J3 离线重标工具归 R5/RM-52（R5-3 已提供 `scripts/save-relabel.js`，见 §8）；不增存档信封字段。

## 6. 2026-12-31 补记：R5-1 可见性 H1（宿主读时过滤，语言版本不变）

- **R5-1 / RM-51 完成**：依 DEC-07 / DEC-19 采纳 H1（宿主层读时过滤）并落地——Host 构造 `visibility`（`{ tables: { 表名: 归属列 } }`）+ `viewer`（`"*"` 为裁判视角），配置策略后 7 个受约束读出口（`table.read` / `query.run` / `analyze.prove` / `objects.describe` / `save.inspect` / `save.verify` / `save.load`）缺视角报 `E_ARG_MISSING`；CLI `--visibility`/`--viewer`、MCP `CHALK_VISIBILITY`/`CHALK_VIEWER`、Workbench `createWorkbenchServer({ visibility, viewer })` / `--visibility` / `--viewer` 固定视角；设计书 [0.2/16-R5-VISIBILITY-HOST.md](0.2/16-R5-VISIBILITY-HOST.md)、[ADR-0027](adr/0027-r5-visibility-host-read-filter.md)（Accepted）、套件 `tests-r5/` T-51-01…15 = 15/15、证据 `docs/0.2/data/r5/`。
- **版本口径不变（可见性不新增语言版本）**：0 新关键字 / 0 新语义 / 0 新错误码（104 行）/ 0 新 Host 方法（21）/ 信封 13 字段不变；默认语言版本当时仍 0.1（历史时点；自 2027-01-01 起默认 0.4，见 §14），产品版本当时仍记 0.2 内部发布（0.3 规范内部收口、未对外发布）；0.1 / 0.2 / 0.3 冻结面零改动，语言层（parser/analyzer/eval/runtime/prove/canonical/save）零改动；存档/重放保持全量（读时过滤）。

## 7. 2026-12-31 补记：R5-2 可见性 H2（0.4 edition 语言可见性谓词，规范内部收口、未对外发布）

- **R5-2 / RM-55 完成**：依 DEC-19 选项 B 由 **DEC-24** 单独立项（[17 号设计书](0.2/17-R5-VISIBILITY-LANG.md)、[ADR-0028](adr/0028-r5-visibility-lang-predicate.md) Accepted）落地**语言可见性谓词**：表体 `VISIBLE WHEN <Bool 谓词>`（至多一处）+ 保留字 `VIEWER`；**新开 0.4 edition**（`languageVersion: "0.4"`，0.4 ⊇ 0.3，默认仍 0.1；2026-12-31 时点，自 2027-01-01 起默认 0.4，见 §14；`--lang 0.4` / `CHALK_LANG=0.4` / `createHost({lang:'0.4'})`；0.1–0.3 同写法 `E_PARSE_EXPECTED`）；**actor 模式（仅 `phase:'query'`）与系统模式（写命令/约束/`save.save`/`save.replay`/`save.load` 运行时/`save.verify` 完整性判定全量）分离**；与 H1 叠加取 AND；Host `viewer` 兼作 actor 透传只读 Runtime；CLI `--lang`、MCP `CHALK_LANG`、Workbench `lang`/`--lang` 支持 0.4 且可仅给 `viewer` 作 actor。
- **规范内部收口**：[CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 单文件（`SPEC-VERSION: 0.4`；卷 A S-09 语言可见性谓词 + 卷 B v0.3 规范全文逐字内嵌）+ [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md)（**0.4 规范内部收口、未对外发布**；示例迁移、Rider 插件 0.4 语法支持与 0.4 发布包随后于 R6 补齐，见 §13）。
- **版本口径**：**0 新错误码（104 行）/ 0 新 Host 方法（21）/ 信封 13 字段不变**；默认语言版本当时仍 0.1（历史时点；自 2027-01-01 起默认 0.4，见 §14），产品版本当时仍记 0.2 内部发布（0.3 与 0.4 规范均内部收口、未对外发布；0.3 于 R4 后续进入内部发布，见 §9）；0.1 / 0.2 / 0.3 冻结面零改动；套件 `tests-r5/` T-52-01…12 = 12/12（R5 合计 27/27），回归基线 0.1 全量 20/20、0.2 78/78、0.3 18/18（R5-2 当时快照；R4 后续 T-42 后 0.3 套件为 26/26）；证据 `docs/0.2/data/r5/`。

## 8. 2026-12-31 补记：R5-3 J3 离线重标工具（RM-52，存档工具，不改语言版本）

- **R5-3 / RM-52 完成**：依 **DEC-16**（采纳 A：J1 新版本拒旧档 + J3 离线重标工具，语义未变档；J2 双版本并存不做）落地 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)、`src/persist/relabel.js`、`scripts/save-relabel.js` 独立离线脚本（不进 `src/cli.js`）；正式套件 [`tests-r5/`](../tests-r5/README.md) **T-53-01…07 = 7/7**（R5 合计 **34/34**），证据 [data/r5/](0.2/data/r5/README.md)（`rm52-summary.json`、`rm52-suite.txt`）。
- **语义未变档判定（单一来源 `EQUIVALENT_TRANSITIONS`）**：仅允许升档 `0.2→0.3`（0.3 仅编译期字段块糖）、`0.2→0.4`、`0.3→0.4`（0.4 仅读时可见性谓词，写/约束/存档/重放/完整性为系统模式全量）；同版本为幂等空操作；`0.1→0.2+` 属语义变化档（边界钳制/条件糖改变命令结果）与任何降级一律拒绝 `E_MIGRATION_OP`，不自动迁移。
- **工具行为**：只改写信封 `languageVersion` 与重算 `checksum`；表数据/`rng`/`revision`/`actionLog`/`systemVersion`/`contentPack`/`schemaVersion` 不动；信封级校验（格式/顶层键/checksum/日志连续性）不做模型校验，重标后由目标版本引擎 `save.load`/`save.replay` 校验；离线运行，不经 Host、不要求 `--system`/`--content`。
- **版本口径不变**：0 新错误码（104 行；沿用 `E_MIGRATION_OP`/`E_SAVE_FORMAT`/`E_SAVE_CHECKSUM`/`E_SAVE_CONTRACT`/`E_ARG_TYPE`）/ 0 新 Host 方法（21；`save.relabel` 非 Host 方法）/ 信封 13 字段不变；0.1/0.2/0.3 冻结面与 0.4 规范文本零改动；默认语言版本当时仍 0.1（历史时点；自 2027-01-01 起默认 0.4，见 §14），产品版本当时仍 0.2 内部发布。
- **R5 收口**：RM-51（R5-1）、RM-55（R5-2）、RM-52（R5-3）完成；RM-53 不立项（DEC-16 选 A，J2 不做）、RM-54 由 DEC-17/18/20 关闭（0.2/0.3 不做，转 R6/RM-63）→ **Gate R5 达成（2026-12-31）**。

## 9. 2026-12-31 更新：0.3 内部发布

- 产品版本记为 **0.3（内部发布）**：0.3 规范版本经 R4-5 收口（卷 A S-08 + 卷 B v0.2 逐字内嵌），R4 后续补齐 0.3 发布包与发布说明，于 2026-12-31 内部发布；0.1 冻结基线与 0.2 发布物料原样保留（0.1 全量 20/20、0.2 套件 78/78、R5 套件 34/34 可复跑）。
- 规范：[spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)（`SPEC-VERSION: 0.3`、`RELEASED: 2026-12-31`）；发布说明 [RELEASE-NOTES-v0.3.md](RELEASE-NOTES-v0.3.md)（内部发布口径：内部版本，未对外发布）。
- 发布材料：发布包 `node scripts/package-release-03.js`（`dist/chalk-0.3.0/` + `dist/chalk-0.3.0.zip`，`MANIFEST.json` 逐文件 SHA-256 + `filesDigest`，包自包含（docs 全量 + `tests-r5` + `prototypes` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计）；打包后在 zip 解压副本上冒烟 10 步：0.1 / 0.2 / 0.3 validate + 0.3 字段块命令执行 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内文档链接 0 断链 + Workbench 手册页在位；`dist/` 不入库）；0.3 套件 `node tests-v0.3/run.js` **26/26**（T-40 12 + T-41 6 + T-42 8）；证据 [data/release-0.3/](0.2/data/release-0.3/README.md)。
- 口径：0.x 期间仍不得称「1.0」「正式版」「已发布」；0.3 为内部发布，对外表述写「0.3（内部发布）」或「0.3」。默认语言版本当时仍为 0.1，0.3 需显式启用（2026-12-31 时点；自 2027-01-01 起默认 0.4，见 §14）。0.4 规范（R5-2 内部收口）未做发布包，不属 0.3 发布物料。

## 10. 2026-12-31 补记：DEC-12 补落（0.4 S-10，模板生成枚举值源名可见）

- **对账事实**：DEC-12（[0.2/11-DECISIONS.md](0.2/11-DECISIONS.md)）原定「采纳 A：随 0.2 新版本修复生成枚举值卫生改名外泄；实现放 R2」；复核发现 R2 漏做——截至 0.4 之前，`src/sema/template.js` 仍把模板生成枚举值纳入 `env.renames`，0.1–0.4 全部仍外泄 `On__Gen_1`（R6/RM-61 亦仍列为待做）。
- **补落版本与口径**：**0.2/0.3 已发布冻结，不原地改**；在未对外发布的 **0.4** 以卷 A **S-10-01…03** 补落 DEC-12 选项 A 的「不经卫生改名」子形态：0.4 下模板生成枚举**类型名**仍按 TPL-08 卫生改名（`Mode__Gen_1`），**枚举值保留源名**（`On`/`Off`），模板体内枚举字面量同样不改名；内容包写 `@On`/`@Off`，查询与规则结果返回 `"On"`/`"Off"`；**0.1 / 0.2 / 0.3 保持旧行为**（枚举值随模板卫生改名、内容包须写 `@On__Gen_1`）。
- **边界**：0.4 下枚举值全局唯一（TYP-06），同名源值（同模板多次 APPLY / 调用方同名）→ 既有 `E_SEM_DUPLICATE`；不提供「源名 + 内部唯一后缀映射」。**0 新错误码（104 行）/ 0 新关键字 / 0 新 Host 方法（21）/ 信封 13 字段不变。**
- **实现与测试**：`src/sema/template.js` 三处 `is04()` 门控（`collectTemplateDeclaredNames` / `cloneDecl(EnumDecl)` / `cloneLit(EnumLit)`），analyzer/eval/persist/host 零改动；新增独立套件 `tests-v0.4/`（`node tests-v0.4/run.js`，T-54-01…04 = **4/4**）；规范/发布说明/11 DEC-12/10 RM-61/审计索引同步；卷 B 逐字内嵌未动。

## 11. 2026-12-31 补记：RM-61 补齐（0.4 S-11/S-12/S-13）

- **补齐范围**：RM-61 其余三项（命名空间隔离 LIM-05 与 `MODULE` 语义完善、宏、编译期生成）在未对外发布的 **0.4** 落地，均仅 `is04()` 生效、0.1–0.3 冻结面零改动：**S-11** 模板命名空间与限定名（DEC-25，`IMPORT ... AS alias` + `APPLY alias.Tpl(...)`、每模块独立模板命名空间、非限定先本模块再全图唯一导出、嵌套 APPLY 按书写模板所属模块解析、循环判定 `ownerRel::name`）；**S-12** 目标宏 `MACRO`（DEC-26，顶层上下文关键字、模块内局部不导出、`RULE`/`CONSTRAINT`/`OPERATION REQUIRES` 体内装载期结构化替换展开、有界：体 ≤ 200 / 深度 ≤ 16 / 单声明展开目标 ≤ 2000 / 循环 `E_TEMPLATE_CYCLE`）；**S-13** 编译期 `IF`/`FOR`（DEC-27，模板体内静态条件 `IF`/`ELSE` 与 `FOR $x IN { 项… }`，条件只看字面量实参与字面量、`FOR` 每迭代独立卫生改名、有界：项 ≤ 64 / 嵌套 ≤ 16 / 体语句递归计分支 ≤ 200 / 生成声明 ≤ 2000）。
- **版本口径**：**0 新错误码（104 行）/ 0 新保留字（0.4 仍为 `IF` / `ELSE` / `VIEWER`，`MACRO` / `FOR` 为上下文关键字）/ 0 新 Host 方法（21）/ 信封 13 字段不变**；默认语言版本当时仍 0.1（历史时点；自 2027-01-01 起默认 0.4，见 §14），产品版本当时仍 0.3 内部发布；0.4 规范卷 A 增 A.11（S-11）/ A.12（S-12）/ A.13（S-13），卷 B 逐字内嵌未动；`tests-v0.4/` T-54 4/4 + T-55 5/5 + T-56 4/4 + T-57 4/4 = **17/17**，既有套件 0.1 20/20、0.2 78/78、0.3 26/26、R5 34/34 保持。
- **记录**：`docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/11-DECISIONS.md`（DEC-25/26/27，v1.9）、`docs/0.2/10-ROADMAP.md`（§8 RM-61 行与 §14）。

## 12. 2026-12-31 补记：R6 其余收口（0.4 S-14/S-15/S-16；RM-62/63/64/65）

- **语言语义（仅 0.4，`is04()` 门控，0.1–0.3 冻结面零改动）**：**S-14** 规则体析取 `OR`（DEC-28；`RULE` 体内 `OR` 作目标分隔，合取 `,` 高于 `OR`，装载期 DNF 脱糖为同名多条规则取并集，可与条件糖 `IF` 组合；0.4 悬空 `OR` 报 `E_PARSE_EXPECTED`；0.1–0.3 仍 `E_PARSE_UNEXPECTED`）；**S-15** 受限批量写 E1（DEC-28；操作 `EFFECTS` 非空且全为 `add`/`del` 时 `REQUIRES` 多解逐解叠加到同一草稿：一次提交、一条 diff、幂等、批内冲突整批回滚；含 `set` 仍唯一绑定 `E_AMBIGUOUS_BINDING`）；**S-16** L2 标准库约定（DEC-29；`lib/<topic>.chalk`：`MODULE` + `EXPORT` + `TEMPLATE`，显式 `IMPORT … AS alias`，0.4 限定 `APPLY alias.Tpl(...)`，不自动装载、vendored；落地 `lib/geo.chalk`/`grid.chalk`/`stage.chalk`/`resources.chalk` + `lib/README.md`）。
- **决策**：DEC-28 同时关闭聚合（P-02-10）与排序连续段（P-02-12）不做；DEC-29 立 S-16；DEC-30 收口 RM-64/65。`docs/0.2/11-DECISIONS.md` 升 **v2.0**（DEC-01…30）。
- **工具链与样本**：`src/cli.js` `prove` 文本输出证明树（`proven:` 摘要 + 树形 fact/rule 节点；`--json` 信封 13 字段不变）；Rider 插件 **0.4.0**（0.3 字段块实参/形参 + 0.4 `VISIBLE WHEN`/`VIEWER`/限定模板名/`MACRO`/编译期 `IF`/`FOR`；`Syntax040Test` 8 用例 → JUnit 30/30）；`examples-v0.4/minesweeper`（第六游戏样本）、`examples-v0.4/tictactoe`、`examples-v0.3/tictactoe`；`examples-v0.4/README.md`。
- **测试与口径**：`tests-v0.4/` 增 T-58（4）/ T-59（3）/ T-60（5）→ **29/29**；0 新错误码（104 行）/ 0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`，`MACRO`/`FOR` 为上下文词）/ 0 新 Host 方法（21）/ 信封 13 字段不变；0.4 卷 B 逐字内嵌未动；既有套件保持 0.1 20/20、0.2 78/78、0.3 26/26、R5 34/34；`check-doc-links` 0 断链、`scan-no-game-terms` 0 命中。0.4 发布包随后由 R6 后续补齐（见 §13）；R6 六项（RM-61 元编程成熟 / RM-62 标准库 / RM-63 剩余缺口 / RM-64 工具链 / RM-65 新游戏样本）**全部关闭**。
- **记录**：`docs/spec/CHALK-SPEC-v0.4.md`（卷 A S-14/S-15/S-16 + A.14/A.15/A.16）、`docs/0.2/11-DECISIONS.md`（DEC-28/29/30、DEC-17/18 复核注记）、`docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/10-ROADMAP.md`（§8 R6 关闭、§14）、`tests-v0.4/README.md`、`plugins/rider-chalk/README.md`、`examples-v0.4/README.md`、`examples-v0.3/README.md`。

## 13. 2026-12-31 更新：0.4 内部发布

- 产品版本记为 **0.4（内部发布）**：0.4 规范经 R5-2 收口（卷 A S-09 + 卷 B v0.3 逐字内嵌），R6 补齐元编程（S-10 枚举值源名、S-11 模板命名空间、S-12 目标宏、S-13 编译期 `IF`/`FOR`）与生态（S-14 规则体析取、S-15 受限批量写、S-16 标准库 `lib/`、Rider 插件 0.4.0 + CLI `prove` 文本证明树、`examples-v0.4/`），随后补齐 0.4 发布包与发布说明（R6 后续），于 2026-12-31 内部发布；0.1 冻结基线、0.2 发布物料、0.3 发布物料原样保留（0.1 全量 20/20、0.2 套件 78/78、0.3 套件 26/26、R5 套件 34/34 可复跑）。
- 规范：[spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（`SPEC-VERSION: 0.4`）；发布说明 [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md)（内部发布口径：内部版本，未对外发布）。
- 发布材料：发布包 `node scripts/package-release-04.js`（`dist/chalk-0.4.0/` + `dist/chalk-0.4.0.zip`，`MANIFEST.json` 逐文件 SHA-256 + `filesDigest`，包自包含（docs 全量 + `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计）；打包后在 zip 解压副本上冒烟 14 步：0.1 / 0.2 / 0.3 / 0.4 validate + 0.3 字段块命令执行 + 0.4 命令执行 + 0.4 `prove` 证明树 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内 0.4 核心套件 29/29 + 包内文档链接 0 断链 + Workbench 手册页在位；`dist/` 不入库）；0.4 套件 `node tests-v0.4/run.js` **37/37**（T-54 4 + T-55 5 + T-56 4 + T-57 4 + T-58 4 + T-59 3 + T-60 5 + T-61 8；核心 29/29 + 发布校验 8）；证据 [data/release-0.4/](0.2/data/release-0.4/README.md)。
- 口径：0.x 期间仍不得称「1.0」「正式版」「已发布」；0.4 为内部发布，对外表述写「0.4（内部发布）」或「0.4」。默认语言版本当时仍为 0.1，0.4 需显式启用（2026-12-31 时点；自 2027-01-01 起默认 0.4，见 §14；`--lang 0.4` / `CHALK_LANG=0.4` / `createHost({lang:'0.4'})`）。0 新错误码（104 行）/ 0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）/ 0 新 Host 方法（21）/ 信封 13 字段不变。
- **证据口径（0.4 发布包）**：`docs/0.2/data/release-0.4/rel04-summary.json` 的 `package` 数字（`files` / `bytes` / `zipBytes` / `filesDigest`）为定稿构建的**时点值**，与 `rel04-pack.txt` 的 `PACK PASS` 行一致；证据文件位于包内，证据更新后重建会得到新的 `bytes` / `zipBytes` / `filesDigest`，复建核对以包内 `MANIFEST.json` 与实际文件为准。打包冒烟（`packSmoke`）剥离外部 `CHALK_LANG`，各步语言版本由显式 `--lang` 指定，`CHALK_LANG=0.4 node scripts/package-release-04.js` 同样通过。
- **旧包口径**：0.2 / 0.3 打包脚本（`scripts/package-release.js` / `scripts/package-release-03.js`）未改动，包名、版本、`languageVersions` 与命令身份不变、仍可运行；但其包含清单随当前仓库跟踪文件增长（0.3 重建带入 v0.4 规范/说明/打包脚本等，0.2 重建带入 0.3/0.4 打包脚本），重建内容不等于历史包，历史证据数字（`docs/0.2/data/release-0.3/`、`docs/0.2/data/r3/`）为对应时点的记录。0.2 / 0.3 发布物料保持原样未改。


## 14. 2027-01-01 决策：默认 0.4 · Workbench 边界 · 四件交付物对外发行

依据 [ADR-0029](adr/0029-product-delivery-decisions.md)（Accepted，2027-01-01 项目方确认：默认切到 0.4、D2 接受、四件交付物先对外发行）：

- **D-DEL-1 默认语言版本切到 0.4**：`src/core/lang.js` `DEFAULT_EDITION = '0.4'`；选择顺序 **显式 `--lang` / `createHost({lang})` > `CHALK_LANG` > 默认 0.4**；CLI / MCP / Workbench 三端缺省 0.4。0.1（`0.9-r1`）/ 0.2 / 0.3 需显式回退（`--lang 0.1`、`CHALK_LANG=0.1`、`createHost({lang:'0.1'})`）。0.1 全量回归 `node scripts/run-all.js --with-verify` 由入口注入 `CHALK_LANG=0.1`，保持 **20/20**；0.2 78/78、0.3 26/26、0.4 套件 37/37（2026-12-31 时点；2027-01-01 整改后 43/43，见 §15）、R5 34/34 保持。0 新错误码（104 行）/ 0 新保留字 / 0 新 Host 方法（21）/ 信封 13 字段不变。
- **D-DEL-2 Workbench 边界（接受）**：结构编辑在 Workbench 中写回 `.chalk` 源文件（经语言层校验）；数据写入统一走 `COMMAND`（`command.dryRun` / `command.execute`，受规则、约束、revision、存档与重放约束；写模式 `--enable-write` + `confirm:true` 门禁不变）；不提供绕过规则的数据直改入口。
- **D-DEL-3 四件交付物先对外发行**：四件交付物 = ① CHALK 语言规范 ② 解释器（Host API v1 / CLI / MCP） ③ Rider 插件 ④ 类 Navicat 可视化工具（Workbench）；**对外发行基线 = 0.4**。2026-12-31 的「0.4 内部发布」为历史时点事实不改写；对外发行是 2027-01-01 起的新里程碑，按 `NEXT-STEPS.md`「产品交付计划」补齐对外交付清单后对外宣称「CHALK 0.4 对外发行（非 1.0；BL-40 外部评审签字未执行）」。在对外交付清单完成前，外部材料只能写「0.4（内部发布，对外发行准备中）」。
- **口径边界**：仍不得称 1.0 / 正式版 / 已签字；0.1 冻结面、0.2/0.3 发布物料与 0.4 卷 B 逐字内嵌块不改；证据区不覆盖历史证据，新增证据写新时点文件。

## 15. 2027-01-01 第二轮总控审计整改（P0/P1/P2 收口，ADR-0032）

依据第二轮总控审计报告（`docs/audit/2027-01-01/ROUND2-AUDIT-REPORT.md`）与 [ADR-0032](adr/0032-license-and-round2-delivery-decisions.md)（Accepted，2027-01-01 项目方指示「第二轮报告剩下的 P0/P1/P2 也一起修了」；P0-1 MCP 合规见 [ADR-0031](adr/0031-mcp-2026-07-28-conformance-round2.md)）：

- **基线封存（P0-2 / P1-1）**：全部整改变更提交并打标签 `baseline-round2-fix-2027-01-01`（实际提交日标签，以 `git tag` 为准）；内部包与对外包 `MANIFEST.json` 均增 `gitRevisionFull`（40 位提交哈希）、`dirty`（打包时工作区是否脏）、`sourceDigest` 与 `sourceDigestScope`（源输入摘要）；封存提交哈希记于 `NEXT-STEPS.md` 基线行。两包重建以 `dirty:false` 的封存提交为准。
- **发布包拆分（P1-2 / P2-3）**：`scripts/package-release-04.js` 定位**内部构建/测试包**（`chalk-0.4.0`；新增 `tests-p2/` 进包、`layout.testsP2`、`verify.suiteP2`，zip 解压副本冒烟 **15 步**：新增 `suite-p2` 包内阶段 1 套件 6/6）；新增 `scripts/package-release-04-external.js` 产出**对外分发包**（`chalk-0.4.0-external`，`releaseStatus=external-package`，`deliveryStage=0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）`），按 `docs/README.md` 对外清单收集，不含 `tests*/`、`prototypes/`、`video/`、`archive/`、`docs/0.2/`、`docs/archive/`、`docs/audit/`、`docs/trial/` 与打包脚本，含 `LICENSE`/`NOTICE`；冒烟 4 步（`validate-0.4-tictactoe`、`validate-0.4-tetris`、`execute-0.4-place`、`license-notice`）。内部包仍不直接对外交付。
- **法务（P1-6）**：仓库根增 `LICENSE`（MIT）与 `NOTICE`（第三方：Gradle Wrapper Apache-2.0 仅构建期；Node.js / JetBrains 平台不随包分发）；对外包含两者并冒烟检查。
- **Rider 插件（P1-3）**：删除 `rule/` 6 个旧 `annotations.json` 模型文件、`RuleAnnotationsTest.kt` 与 `samples/chalk-demo/annotations.json`；`plugin.xml` / `build.gradle.kts` 去掉 `com.intellij.modules.json` 依赖与 JSON 扩展注册；README 改为 0.4.0 唯一口径（产物 `%TEMP%/chalk-rider-build/distributions/chalk-rider-0.4.0.zip`）；JUnit **20/20**（`SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8；2026-12-31 时点 30/30 为历史）。
- **Workbench 0.4.0 结构编辑（P1-5 / D-DEL-2 落地）**：`workbench/server.js` 增 `GET /api/source`、`POST /api/source/validate`、`POST /api/source/save`（写模式 + `confirm:true` + 语言层校验 + `.chalk` 原子写回；只读 403 `E_WB_READONLY`、缺确认 403 `E_WB_CONFIRM_REQUIRED`、校验失败 422 不落盘；路径越界/非 `.chalk` 403；0 新错误码）；前端第 7 面板；数据写入仍只走 `COMMAND`；`tests/workbench/structure-edit.js` **7/7**、旧 `tests/workbench/e2e.js` 37/37；`scripts/package-workbench.js` 0.4.0（`dist/chalk-workbench-v0.4`，含 `lib/` 与 `examples-v0.4/`，冒烟根 `examples-v0.4/tictactoe`）；`WORKBENCH-MANUAL.md` 与 `docs/manual/workbench.html` 同步。
- **G3 五类游戏 0.4 复核（P1-4）**：新增 `examples-v0.4/five-games/{chess,doudizhu,tetris,xiangqi,zhajinhua}/` 与 `tests-v0.4/t62-five-games.js`（**5/5**：validate / query / prove / 成功命令提交 / 失败分支）；`docs/CHALK-0.2-GOALS.md` G3 标注「0.1 时点 + 0.4 复核」；`docs/0.2/data/exp05/` 历史证据不改。
- **文档口径（P2-1 / P2-2）**：`docs/RELEASE-NOTES-v0.4.md`、`docs/CHARTER.md`、`docs/README.md`、`examples-v0.4/README.md`、`README.md`、`docs/adr/README.md`、`tests-v0.4/README.md` 统一为默认 0.4 口径；本文 §3–§13 历史段落已注明时点；ADR-0019 已于 2026-12-31 后由 ADR-0031 补正为 Accepted。
- **测试计数（整改后实测）**：0.1 全量 20/20、0.2 78/78、0.3 26/26、0.4 套件 **43/43**（核心 29 + T-61 9 + T-62 5，9 套件；阶段 3 / S3-4 加 T-63 10 项后为 **53/53**，并入 0.4 示例集 T-64 5 项后为 **58/58**，见 §16）、R5 34/34、阶段 1 套件 6/6、Workbench e2e 37/37 + 结构编辑 7/7、Rider JUnit 20/20。0 新错误码（104 行）/ 0 新保留字（`IF`/`ELSE`/`VIEWER`）/ 0 新 Host 方法（21）/ 信封 13 字段不变。
- **证据**：新时点证据 `docs/0.2/data/round2-fix/`（`README.md`、`pack04-internal.txt`、`pack04-external.txt`、`suites.txt`、`rider-gradle.txt`、`workbench-structure-edit.txt` 等）；历史 `docs/0.2/data/release-0.4/`（2026-12-31 时点）不改。
- **对外口径**：仍为「0.4（内部发布，对外发行准备中）」；BL-40 外部评审签字未执行，不得称 1.0 / 正式发布 / 已对外发行。
- **未做/待后续**：旧客户端 `initialize` 适配层在本节时点（ADR-0032）不做；**2027-01-01 项目方指示「S3-4 先做」后已由 [ADR-0033](adr/0033-mcp-legacy-initialize-adapter.md) 完成 opt-in 适配层（见 §16）**。真实第三方 MCP 客户端联调已于 2027-01-01 用官方 2026-07-28 客户端 SDK `@modelcontextprotocol/client@2.6.0` 完成真实 stdio 三组会话（19/19 检查，S3-2；证据 `docs/0.2/data/mcp-interop/`，记录 `docs/MCP-SESSION-LOG.md` §8；S3-4 后扩展为 29/29）；桌面 AI 宿主（2024/2025 协议、需 `initialize`）仍未实测（S3-5）、LIM-09 只读工具缺口不变；BL-40 未签字。

## 16. 2027-01-01 阶段 3 进展：MCP SDK 联调（S3-2）、legacy `initialize` 适配层（S3-4，ADR-0033）与 0.4 示例集（T-64）

依据 `NEXT-STEPS.md` 阶段 3 与 [ADR-0033](adr/0033-mcp-legacy-initialize-adapter.md)（Accepted，2027-01-01，项目方指示「S3-4 先做，把 initialize 适配层也一起做了」）：

- **S3-2 官方 MCP 客户端 SDK 联调（2027-01-01，已完成）**：`scripts/mcp-client-interop.mjs`（零依赖驱动，经 `--sdk <仓库外 node_modules>` 动态加载 `@modelcontextprotocol/client@2.6.0`，v2，Apache-2.0；仓库仍零第三方依赖）以 `StdioClientTransport` 真实子进程联调 `src/mcp/server.js`；初版三组现代会话 19/19；S3-4 扩展 legacy 会话后共 **29/29**（现代 19 + legacy 10）。证据 `docs/0.2/data/mcp-interop/`（`interop-report.json`、`interop.log`、`sdk-install.json`、`README.md`；`interop.log` 依 `.gitignore` 的 `*.log` 不入 git，本地可见、可由脚本重建），记录 `docs/MCP-SESSION-LOG.md` §8。
- **S3-4 legacy `initialize` 适配层（2027-01-01，已完成，opt-in）**：`src/mcp/server.js` 新增 `--legacy-init` / `CHALK_MCP_LEGACY_INIT=1` 适配层（默认关闭，默认 2026-07-28 行为逐字段不变）：`initialize` 单连接一次（版本 `2025-11-25`/`2025-06-18`/`2025-03-26`/`2024-11-05`，未知版本回落 `2025-11-25`，重复握手 `-32600`）；legacy 会话免现代 `_meta`，`tools/list`/`tools/call`/`resources/*` 结果裁剪 `resultType`/`ttlMs`/`cacheScope`（`2025-06-18` 之前再裁剪 `structuredContent`），恢复 legacy `ping → {}`；写审批在 `tools/call` 期间由服务端发 2025-era `elicitation/create`（`id="srv-N"`、无 `mode`），仅 `accept`+`decision:"accept"` 才执行 Host 写（审计 `approval_requested`/`executed`、`approvalId = sha256(nonce)[:16]`），拒绝/超时/错误/未声明能力返回工具结果 `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason`，状态不变；同进程内带现代 `_meta.protocolVersion` 的请求仍走 2026-07-28 路径（双代际共存）。规范卷 A 增 **A.17-07**；测试 `tests-v0.4/t63-mcp-legacy-init.js` T-63-01…10（raw 帧客户端 `tests-v0.4/lib/mcp-stdio.js`）；`tests-v0.4/run.js` 支持异步套件，**0.4 套件 53/53（10 套件）**（S3-4 时点；并入 T-64 后为 58/58）。证据 `docs/0.2/data/mcp-legacy-init/`，记录 `docs/MCP-SESSION-LOG.md` §9。
- **0.4 示例集并入 `examples-v0.4/`（2027-01-01，T-64）**：新增 `examples-v0.4/{gomoku,blackjack,workshop,darkhand}/`（五子棋 / 21 点 / 工坊经营 / 暗牌对决，带完整中文注释；只用既有 0.1–0.4 语言面：`MACRO`、`IF / ELSE IF / ELSE`、`JOIN` + `SUM` 视图、`OR`、`ship_all` 受限批量写 E1、`VISIBLE WHEN … VIEWER`）与 `tests-v0.4/t64-examples.js` T-64-01…05（validate / query / prove / run、版本门控、不变量与记录同步）；`examples-v0.4/README.md` 与 `tests-v0.4/README.md` 同步；**0 新条款、0 新错误码 / 保留字 / Host 方法 / 信封字段**，卷 B 未动。
- **红线不变**：0 新错误码（104 行；`data.reason` 为既有 `E_APPROVAL_REQUIRED` 的 `data` 字段）、0 新保留字、0 新 Host 方法（21）、信封 13 字段；`tests/mcp/run.js` 33/33、`tests/conformance` 514/514、`tests/consistency` 18/18 零改动通过；0.1/0.2/0.3/R5 等套件不变。
- **测试计数（2027-01-01 阶段 3 + T-64 后实测）**：0.4 套件 **58/58**（11 套件：核心 29 + T-61 9 + T-62 5 + T-63 10 + T-64 5）、0.1 全量 20/20、0.2 78/78、0.3 26/26、R5 34/34、阶段 1 6/6、`tests/mcp` 33/33、`tests/consistency` 18/18、`tests/conformance` 514/514、Workbench e2e 37/37 + 结构编辑 7/7、SDK 联调 29/29。
- **未做/边界**：桌面 AI 宿主应用（Claude Desktop / Cursor / VS Code 等）人工验收未执行（S3-5）；LIM-09 只读工具缺口不变；S3-1（BL-40 外部评审签字）、S3-3（第 3 场试用）、S3-5（发布材料定稿）未开始；对外口径仍为「0.4（内部发布，对外发行准备中；BL-40 外部评审签字未执行）」，不是 1.0。
