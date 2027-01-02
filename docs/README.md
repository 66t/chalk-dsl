# 文档地图

> 新人从「产品文档」读起；要写规则看教程；要接程序看契约；智能体先读根目录 `AGENTS.md`。
> 历史与过程材料在 `docs/archive/`、`docs/audit/`、`docs/trial/`，不进阅读主路径，口径以本页与 [VERSIONING.md](VERSIONING.md) 为准。

## 产品文档（读者入口）

| 文档 | 读它会知道 |
|---|---|
| [01-PRODUCT-VISION.md](01-PRODUCT-VISION.md) | 立项来由、要解决的问题、为谁服务、边界 |
| [02-PRODUCT-MENTAL-MODEL.md](02-PRODUCT-MENTAL-MODEL.md) | 规则书 + 裁判 + 棋局：用户以为自己操作的是什么 |
| [03-PRODUCT-SPECIFICATION.md](03-PRODUCT-SPECIFICATION.md) | 产品能力与行为规范：工程、四区、编辑校验、预演执行、历史 |
| [04-INTERACTION-DESIGN.md](04-INTERACTION-DESIGN.md) | 界面入口、四区组织、工作流程、反馈与错误模型 |
| [05-SYSTEM-ARCHITECTURE.md](05-SYSTEM-ARCHITECTURE.md) | 分层、模块边界、数据流（解释器 / 应用层 / 工作台 / CLI / MCP） |
| [06-IMPLEMENTATION-STATUS.md](06-IMPLEMENTATION-STATUS.md) | 逐项实现状态、验证命令、已知问题 |
| [07-DESIGN-DECISIONS.md](07-DESIGN-DECISIONS.md) | 关键取舍与理由（指向 [adr/](adr/README.md) 全文） |
| [08-ROADMAP.md](08-ROADMAP.md) | 按用户价值与依赖排序的下一步 |

## 使用与参考

| 用途 | 文档 |
|---|---|
| 入门教程（30 分钟写第一条规则书） | [CHALK-TUTORIAL.md](CHALK-TUTORIAL.md) |
| 工作台使用手册 | [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)（界面内 `/manual.html`） |
| 语言规范（现行 0.4） | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)；历史版本 [v0.3](spec/CHALK-SPEC-v0.3.md)、[v0.2](spec/CHALK-SPEC-v0.2.md)、[v0.1](spec/CHALK-SPEC-v0.1.md)（冻结） |
| 接口契约与口径 | [HOST-API-V1.md](HOST-API-V1.md)、[ERROR-CODES.md](ERROR-CODES.md)、[VERSIONING.md](VERSIONING.md) |
| MCP 接入 | [MCP-INTEGRATION.md](MCP-INTEGRATION.md) |
| 示例与标准库 | [examples-v0.4/README.md](../examples-v0.4/README.md)、[lib/README.md](../lib/README.md) |
| 发布说明 | [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md)；历史版本 [v0.3](RELEASE-NOTES-v0.3.md)、[v0.2](RELEASE-NOTES-v0.2.md)、[v0.1](RELEASE-NOTES-v0.1.md) |
| 立项与验收依据 | [CHARTER.md](CHARTER.md)（§4/§8 已挂起）、[CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md)、[requirements/](requirements/)、[ACCEPTANCE.md](ACCEPTANCE.md) |
| 决策总表 | [adr/README.md](adr/README.md) |
| 面向维护者的交付口径 | 根目录 `AGENTS.md`、`NEXT-STEPS.md`、[0.2/README.md](0.2/README.md) |

## 对外文档清单（四件交付物以 0.4 为基线对外发行）

> 本节是唯一出处（对外分发包按此清单选材，`docs/0.2/**`、`docs/archive/**`、`docs/audit/**`、`docs/trial/**`、`archive/**`、`prototypes/**`、`tests*/**` 不进对外包）。对外口径统一为「0.4（内部发布，对外发行准备中）」/ 完成后「CHALK 0.4 对外发行（非 1.0；BL-40 未签字）」。

| 角色 | 文档 |
|---|---|
| 语言规范 | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) |
| 发布说明 | [RELEASE-NOTES-v0.4.md](RELEASE-NOTES-v0.4.md) |
| 教程与手册 | [CHALK-TUTORIAL.md](CHALK-TUTORIAL.md)、[WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)、[MCP-INTEGRATION.md](MCP-INTEGRATION.md) |
| 契约 | [HOST-API-V1.md](HOST-API-V1.md)、[ERROR-CODES.md](ERROR-CODES.md) |
| 产品文档 | [01-PRODUCT-VISION.md](01-PRODUCT-VISION.md) … [08-ROADMAP.md](08-ROADMAP.md) |
| 示例与标准库 | [examples-v0.4/README.md](../examples-v0.4/README.md)、[lib/README.md](../lib/README.md) |
| 法务 | 仓库根 `LICENSE`（MIT）、`NOTICE`（第三方组件说明） |

## 目录分区

| 目录 | 性质 |
|---|---|
| `spec/`、`adr/`、`requirements/`、`manual/` | 现行规范、决策、原始需求、界面内置手册 |
| `01…08-*.md`、`CHALK-TUTORIAL.md`、`WORKBENCH-MANUAL.md`、`MCP-INTEGRATION.md` | 产品文档、用户材料（本页即地图） |
| `0.2/` | 0.2–R6 研究设计书与 `data/` 证据（466 个探针/成本/发布证据；`data/release-0.3/`、`data/r3/` 冻结） |
| `audit/`、`trial/` | 独立审计与智能体试用证据（只读，不进发布包）；`audit/` 各目录为时点快照 |
| `archive/` | 历史归档：`history/`（逐阶段版本史、状态台账）、`phase-reports/`、`plans/`、`spec/`、`prompts/`、`analysis-2026-12-30/`、`superseded/2026-12-30/`（只读归档，口径以本页、[VERSIONING.md](VERSIONING.md) 与现行规范为准） |

文档链接检查：`node scripts/check-doc-links.js` → `DOC-LINKS PASS`（0 断链）。

## 历史里程碑关键词锚点（供各套件版本同步断言读取，勿删）

> 以下仅为机器校验的历史关键词索引，不是现行依据；详细台账见 [history/DOCS-STATUS-LEDGER-2026-12-31.md](archive/history/DOCS-STATUS-LEDGER-2026-12-31.md)。

- 0.1 阶段自验：`总体状态：**R4 完成**`、`verify-r4.mjs`、`R4-REVIEW.md`、`R4-REWORK.md`、`R4-CLOSURE-REVIEW.md`、`tests/consistency/run.js`、`ACCEPTANCE.md`、`RELEASE-NOTES-v0.1.md`、`R5-REVIEW.md`、`R5-REWORK.md`、`R5-CLOSURE-REVIEW.md`、`verify-r5.mjs`、`verify-r1..r5（20 项）`。

| [phase-reports/R4.md](archive/phase-reports/R4.md) | 完成（2026-12-27 关闭；历史快照） |
|---|---|

- 0.2 内部发布：RM-35 完成、Gate R3 达成、78/78、RELEASE-NOTES-v0.2.md。
- 0.3 内部发布：0.3 内部发布、0.3 发布包、release-0.3、26/26、CHALK-SPEC-v0.3.md、RELEASE-NOTES-v0.3.md、R4-5、Gate R4 达成。
- 0.4 内部发布：0.4 内部发布、0.4 发布包、release-0.4、37/37、CHALK-SPEC-v0.4.md、RELEASE-NOTES-v0.4.md、package-release-04.js。
- R5 可见性与重标：16-R5-VISIBILITY-HOST.md、17-R5-VISIBILITY-LANG.md、tests-r5、R5-3、RM-52。
