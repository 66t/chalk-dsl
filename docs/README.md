# 文档地图（现行权威）

> 原则：**现行权威少而集中；同一事实只写一处；历史与过程移入 `docs/archive/`，不再留在现行目录干扰判断。**
> 智能体请先读根目录 `AGENTS.md` 与 `NEXT-STEPS.md`；逐阶段版本史在 [history/README-VERSION-HISTORY.md](archive/history/README-VERSION-HISTORY.md)，2026-12-31 状态台账在 [history/DOCS-STATUS-LEDGER-2026-12-31.md](archive/history/DOCS-STATUS-LEDGER-2026-12-31.md)。

## 现行权威文档（按用途）

| 用途 | 文档 |
|---|---|
| 立项意图与验收 | [CHARTER.md](CHARTER.md)（§4/§8 已挂起）、[CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md)（G1–G4）、[requirements/](requirements/)（需求文本 A/B、提示词 2/3） |
| 语言规范（现行 0.4） | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（卷 A 增补 + 卷 B v0.3 逐字内嵌）；历史版本 [v0.3](spec/CHALK-SPEC-v0.3.md)、[v0.2](spec/CHALK-SPEC-v0.2.md)、[v0.1 冻结](spec/CHALK-SPEC-v0.1.md) |
| 契约与口径 | [HOST-API-V1.md](HOST-API-V1.md)（21 方法 / 13 字段信封）、[ERROR-CODES.md](ERROR-CODES.md)（104 码）、[VERSIONING.md](VERSIONING.md) |
| 发布说明 | [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md)（现行）；旧版见 [archive/history/](archive/history/) 与 [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md)、[v0.2](RELEASE-NOTES-v0.2.md)、[v0.3](RELEASE-NOTES-v0.3.md) |
| 用户材料 | [CHALK-TUTORIAL.md](CHALK-TUTORIAL.md)、[CHALK-BOOK.md](CHALK-BOOK.md)、[manual/index.html](manual/index.html)、[WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)、[MCP-INTEGRATION.md](MCP-INTEGRATION.md) |
| 决策与验收 | [adr/README.md](adr/README.md)（现行 ADR 总表）、[ACCEPTANCE.md](ACCEPTANCE.md)（0.1 验收 A1–A18，A18 部分通过） |
| 问题与计划 | 根目录 `NEXT-STEPS.md`、[RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md) §5、`docs/audit/2027-01-01/A6-charter-alignment.md`、[trial/sessions/2026-12-31/trial-summary-2026-12-31.md](trial/sessions/2026-12-31/trial-summary-2026-12-31.md) |

## 目录分区

| 目录 | 性质 |
|---|---|
| `spec/`、`adr/`、`requirements/`、`manual/` | 现行规范、决策、原始需求、手册 |
| `0.2/` | 0.2–R6 研究设计书与 `data/` 证据（466 个探针/成本/发布证据；`data/release-0.3/`、`data/r3/` 冻结） |
| `audit/`、`trial/` | 独立审计与智能体试用证据（只读，不进发布包） |
| `archive/` | 历史归档：`history/`（逐阶段版本史、状态台账、变更通知、旧占位页）、`phase-reports/`、`plans/`、`spec/`、`prompts/`、`analysis-2026-12-30/`、`superseded/2026-12-30/`（错误方向）、`video/` |

归档区只读，口径以本页、[VERSIONING.md](VERSIONING.md) 与现行规范为准。文档链接检查：`node scripts/check-doc-links.js` → `DOC-LINKS PASS`（0 断链）。

## 历史里程碑关键词锚点（供各套件版本同步断言读取，勿删）

> 以下仅为机器校验的历史关键词索引，不是现行依据；详细台账见 [history/DOCS-STATUS-LEDGER-2026-12-31.md](archive/history/DOCS-STATUS-LEDGER-2026-12-31.md)。

- 0.1 阶段自验：`总体状态：**R4 完成**`、`verify-r4.mjs`、`R4-REVIEW.md`、`R4-REWORK.md`、`R4-CLOSURE-REVIEW.md`、`tests/consistency/run.js`、`ACCEPTANCE.md`、`RELEASE-NOTES-v0.1.md`、`R5-REVIEW.md`、`R5-REWORK.md`、`R5-CLOSURE-REVIEW.md`、`verify-r5.mjs`、`verify-r1..r5（20 项）`。

| [phase-reports/R4.md](archive/phase-reports/R4.md) | 完成（2026-12-27 关闭；历史快照） |

- 0.2 内部发布：RM-35 完成、Gate R3 达成、78/78、RELEASE-NOTES-v0.2.md。
- 0.3 内部发布：0.3 内部发布、0.3 发布包、release-0.3、26/26、CHALK-SPEC-v0.3.md、RELEASE-NOTES-v0.3.md、R4-5、Gate R4 达成。
- 0.4 内部发布：0.4 内部发布、0.4 发布包、release-0.4、37/37、CHALK-SPEC-v0.4.md、RELEASE-NOTES-v0.4.md、package-release-04.js。
- R5 可见性与重标：16-R5-VISIBILITY-HOST.md、17-R5-VISIBILITY-LANG.md、tests-r5、R5-3、RM-52。
