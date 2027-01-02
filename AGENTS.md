# AGENTS.md — CHALK 项目工作入口（给智能体 / 维护者）

> **先读这一页，再动手。** 本页是清理后仓库（2027-01-02）的权威索引。历史过程、0.1–0.3 旧版本资产与审计证据已归档到仓库外《[引擎]DRPG-外部资产》，不是现行依据。

## 1. 项目是什么

CHALK 是**面向游戏规则的声明式语言 + 严格解释器 + 规则书工作台**：静态表描述「游戏是什么」，存档表描述「现在是什么」，操作与命令描述「要发生什么」，声明式规则决定「能否发生、如何改变数据」；元编程 + 声明式规则 + 类 SQL 查询三门一体。唯一解释器直解规则（无编译、无 IR），经统一 Host API 支撑 CLI、Workbench、MCP Server；核心小、可组合、**不加游戏专用关键字**。

- 产品定义、用户心智与边界：[docs/01-PRODUCT-VISION.md](docs/01-PRODUCT-VISION.md)、[docs/02-PRODUCT-MENTAL-MODEL.md](docs/02-PRODUCT-MENTAL-MODEL.md)
- 现状与缺口：[docs/06-IMPLEMENTATION-STATUS.md](docs/06-IMPLEMENTATION-STATUS.md)、[docs/08-ROADMAP.md](docs/08-ROADMAP.md)
- 当前版本：语言默认 0.4（0.4 内部发布，对外发行准备中；不是 1.0；BL-40 未签字）；0.5 条件效果内部试用；0.6 假设状态仅有立项草案。

## 2. 目录地图

| 层 | 位置 | 规则 |
|---|---|---|
| 语言与解释器 | `src/`（`core` 语法 → `sema` 检查 → `interp` 求值/证明 → `runtime` 状态/diff/rng → `persist` 存档/重放/迁移/重标 → `host` 单入口；`src/cli.js`、`src/mcp/server.js`、`src/app/projects.js` 应用层） | 语义只在这里；改语义必须同步规范与测试 |
| 工作台 | `workbench/`（`server.js` + `public/` 零依赖前端） | 只经 Host 取语义；结构编辑写 `.chalk`，数据写入只走 `COMMAND` |
| 标准库与示例 | `lib/`（L2 标准库四主题）、`examples-v0.4/`（井字棋/扫雷/五游戏/gomoku/blackjack/workshop/darkhand） | 示例是产品的一部分，改了语法要能继续 validate |
| 数据迁移 | `migrations/`、`scripts/save-relabel.js` | 跨版本存档不静默升级 |
| 插件 | `plugins/rider-chalk/`（JetBrains Rider 插件 0.4.0） | 独立 Gradle 工程 |
| 测试 | `tests/` 单目录：`v0.4/`（10 套件 49 项）、`v0.5/`（8 项）、`r5/`（可见性/重标 34 项）、`p2/`（CLI 口径 6 项）、`workbench/`（e2e、结构编辑、真实浏览器 journey、首屏冒烟）、`helpers/`（临时目录清理） | 零第三方依赖；浏览器两类需要本机 Chrome/Edge；临时文件只写 `tests/.tmp/` 或 `tests/<套件>/.tmp-*/` |
| 脚本 | `scripts/`：`check-doc-links.js`、`scan-no-game-terms.js`、`package-workbench.js`、`package-release-04-external.js`、`mcp-client-interop.mjs`、`save-relabel.js` | 打包/校验/联调 |
| CI | `.github/workflows/ci.yml`、`rider-plugin-ci.yml` | 与本地命令一致 |
| 文档 | `docs/01…08-*.md`（产品）、`docs/CHALK-TUTORIAL.md`、`docs/WORKBENCH-MANUAL.md`、`docs/MCP-INTEGRATION.md`、`docs/spec/`、`docs/HOST-API-V1.md`、`docs/ERROR-CODES.md`、`docs/VERSIONING.md`、`docs/adr/`、`docs/requirements/`、`docs/reports/`（过程报告） | 同一事实只写一处 |
| 仓库外 | `../[引擎]DRPG-外部资产/`：`Teaching/`、`vibe-knowledge/`、`01-过程证据与历史文档-2027-01-02.tar.gz`、`02-旧版本资产-0.1至0.3-2027-01-02.tar.gz` | 只读归档，不参与构建 |

## 3. 不可越过的红线

- **0 个新错误码**（104 行）、**0 个新保留字**（0.4 仍 `IF` / `ELSE` / `VIEWER`）、**0 个新 Host 方法**（21 个）、**信封 13 字段不变**。
- 默认语言版本 0.4；`v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链不断；0.4 规范卷 B（v0.3 全文）冻结不改。
- 确定性可重放；可见性是**读路径裁剪**，不是密码学隔离；缺视角必须失败关闭。
- 对外行文：「0.4（内部发布，对外发行准备中）」；`BL-40` 外部评审签字未执行须如实标注。
- Workbench 边界：结构编辑写入 `.chalk` 源文件，数据写入只走 `COMMAND`（不得绕过规则/约束/revision/存档/重放）。
- 零第三方依赖（Node 22 内置模块）；不为好看引入前端框架或构建链。

## 4. 命令速查（仓库根目录）

```bash
# 产品启动
node workbench/server.js                       # 规则书工作台（缺省写模式，写入界面逐次确认）
node workbench/server.js --port 8787 --readonly   # 只读模式（仓库根=工作区根，首页列内置示例）
node src/cli.js projects
node src/cli.js open tictactoe
node src/cli.js new 我的规则
node src/cli.js validate --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc

# 验证（2027-01-02 实跑结果见 docs/reports/2027-01-02-项目整理报告.md）
node tests/v0.4/run.js                        # 49/49（10 套件）
node tests/v0.5/run.js                        # 8/8
node tests/r5/run.js                          # 34/34
node tests/p2/run.js                          # 6/6
node tests/workbench/e2e.js                   # 37/37
node tests/workbench/structure-edit.js        # 7/7
node tests/workbench/journey.js               # 123 项（真实浏览器）
node tests/workbench/first-open-smoke.js      # 4 项（真实浏览器）
node scripts/check-doc-links.js               # 0 断链
node scripts/scan-no-game-terms.js            # 0 命中

# 打包与联调
node scripts/package-workbench.js             # dist/chalk-workbench-v0.4
node scripts/package-release-04-external.js   # dist/chalk-0.4.0-external + 4 步冒烟
node scripts/mcp-client-interop.mjs --sdk <仓库外 node_modules>   # 需 SDk，非必须
```

在个别沙箱里跑测试若留 `tests/.tmp/` 或 `tests/<套件>/.tmp-*` 残留，设 `CODEBUDDY_SAFE_DELETE_ENABLED=0`（普通终端 / CI 无需）。顶层只应出现：`docs/`、`examples-v0.4/`、`lib/`、`migrations/`、`plugins/`、`scripts/`、`src/`、`tests/`、`workbench/`、`.github/`、`.workbuddy/`（工作区记忆）与根文件；出现其他目录即视为残留。

## 5. 文档清单（先读这几份）

| 目的 | 文件 |
|---|---|
| 产品文档 | `docs/01-PRODUCT-VISION.md` … `docs/08-ROADMAP.md`、`docs/README.md` |
| 现行语言与契约 | `docs/spec/CHALK-SPEC-v0.4.md`、`docs/HOST-API-V1.md`、`docs/ERROR-CODES.md`、`docs/VERSIONING.md` |
| 用户材料 | `docs/CHALK-TUTORIAL.md`、`docs/WORKBENCH-MANUAL.md`、`examples-v0.4/README.md`、`lib/README.md` |
| 原始意图 | `docs/requirements/`、`docs/CHARTER.md` |
| 过程报告 | `docs/reports/reorientation/`（阶段 A 认知与诊断）、`docs/reports/2027-01-02-开发报告.md`（需求梳理与实现现状）、`docs/reports/2027-01-02-CHALK语言写法研究.md`（现行写法词典与表达缺口）、`docs/reports/2027-01-02-CHALK语言设计审查.md`（语言设计偏没偏/繁琐/更优方案）、`docs/reports/2027-01-02-项目整理报告.md`、`docs/reports/2027-01-02-验证报告.md` |

## 6. 现在从哪里开始

→ 产品下一步看 `docs/08-ROADMAP.md`；接手维护先看 `docs/06-IMPLEMENTATION-STATUS.md` 与 `docs/05-SYSTEM-ARCHITECTURE.md`。
语言语义只在 `src/core`…`src/host`，应用层（`src/app`、`workbench/`）只做工程/会话/历史/缓冲。改一处，同步规范、测试与文档。
