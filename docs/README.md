# 文档地图

> 新人从「产品文档」读起；要写规则看教程；要接程序看契约；智能体先读根目录 `AGENTS.md`。
> 本仓库只保留当前版本的文档。0.1–0.3 的历史规范、发布说明、审计与试用材料已归档到仓库外《[引擎]DRPG-外部资产》，不在阅读路径内。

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
| 工作台使用手册 | [WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)（界面内 `/manual.html`，源文件 `manual/workbench.html`） |
| 语言规范（现行 0.4） | [spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)；0.5 条件效果增补 [spec/CHALK-SPEC-v0.5-ADDENDUM.md](spec/CHALK-SPEC-v0.5-ADDENDUM.md)；0.6 草案 [spec/CHALK-SPEC-v0.6-ADDENDUM-DRAFT.md](spec/CHALK-SPEC-v0.6-ADDENDUM-DRAFT.md) |
| 接口契约与口径 | [HOST-API-V1.md](HOST-API-V1.md)、[ERROR-CODES.md](ERROR-CODES.md)、[VERSIONING.md](VERSIONING.md) |
| MCP 接入 | [MCP-INTEGRATION.md](MCP-INTEGRATION.md) |
| 示例与标准库 | [examples-v0.4/README.md](../examples-v0.4/README.md)、[lib/README.md](../lib/README.md) |
| 立项原始需求 | [requirements/](requirements/)、[CHARTER.md](CHARTER.md) |
| 决策总表 | [adr/README.md](adr/README.md) |
| 纠偏与整理记录 | [reports/](reports/)：[2027-01-02 开发报告](reports/2027-01-02-开发报告.md)（需求梳理与实现现状）、[CHALK 语言写法研究](reports/2027-01-02-CHALK语言写法研究.md)（现行写法词典与表达缺口）、[CHALK 语言设计审查](reports/2027-01-02-CHALK语言设计审查.md)（设计偏没偏、繁不繁、更好的方案）、[项目整理报告](reports/2027-01-02-项目整理报告.md)、[验证报告](reports/2027-01-02-验证报告.md)、[阶段 A 认知报告](reports/reorientation/00-阶段A总报告.md) |

## 目录分区

| 目录 | 性质 |
|---|---|
| `01…08-*.md`、`CHALK-TUTORIAL.md`、`WORKBENCH-MANUAL.md`、`MCP-INTEGRATION.md` | 产品文档与用户材料（本页即地图） |
| `spec/`、`adr/`、`requirements/`、`manual/` | 现行规范、决策记录、原始需求、界面内置手册源文件 |
| `reports/` | 纠偏与整理的过程报告（只读参考，不是产品规范） |

## 当前验证命令

| 检查 | 命令 |
|---|---|
| 0.4 套件 | `node tests/v0.4/run.js` → 49/49 |
| 0.5 条件效果 | `node tests/v0.5/run.js` → 8/8 |
| 可见性 / 离线重标（`scripts/save-relabel.js`） | `node tests/r5/run.js` → 34/34 |
| CLI 口径 | `node tests/p2/run.js` → 6/6 |
| 工作台 | `node tests/workbench/e2e.js` 37/37、`structure-edit.js` 7/7、`journey.js` 123 项（需 Chrome） |
| 文档链接 | `node scripts/check-doc-links.js` → 0 断链 |
| 静态扫描 | `node scripts/scan-no-game-terms.js` → 0 命中 |

口径以 [VERSIONING.md](VERSIONING.md) 为准：产品 0.4（内部发布，对外发行准备中；BL-40 未签字），默认语言版本 0.4，不是 1.0。
