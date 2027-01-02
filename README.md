# CHALK —— 给游戏规则写一本能执行的规则书

CHALK 是一门描述游戏规则的语言，一个按规则严格判定的解释器，和一个围绕规则书工作的桌面工作台。

它要解决的问题很具体：游戏规则散落在代码、配置表、事件脚本里，改一条规则要改很多地方，写完也无法验证、无法复现、无法复盘。用 CHALK，你把「有什么内容、现在什么状态、什么情况下能做什么、做完之后局面怎么变」写成一份**规则书**（`.chalk` + `.chalkc` 文本）；同一份规则、同一串操作，结果永远一样，随时可以回看每一步。

- **规则书**：一份可读、可检查、可执行的声明式规则文本（四元模型：静态表 / 存档表 / 规则 / 操作与命令；元编程 + 声明式规则 + 类 SQL 查询三门一体）。
- **裁判**：唯一解释器直解规则（无编译阶段、无 IR），只回答「能不能做、依据什么、变了什么」。
- **工作台**：一个本地网页应用，用来打开规则书、改规则、查错、试一步、退回与重放。

## 你能用它做什么

1. **立规则书**：从空白模板或内置示例开始，写清楚游戏里有什么（内容表）、当前局面记什么（状态表）、哪些条件成立（规则）、有哪些动作（操作与命令）。
2. **改规则、马上查错**：在工作台里按「内容 / 状态 / 规则 / 动作」四区看规则书；源码区边改边校验，错误直接落在对应行上。
3. **试一步**：在试跑台点一个动作，先预演「能做还是不能做、差哪个条件」，确认后执行，看到人话写的变化清单（哪张表哪一行哪一列 旧值 → 新值）。
4. **复盘**：每一步动作都记在历史时间线里，可以退回某一步重新来，也可以重放校验。
5. **交给程序与 AI**：同一份规则书可经 CLI、MCP Server 或进程内 Host API 使用；规则语义只有一份实现。

## 现在做到哪（2027-01-02）

- **语言**：默认 0.4（0.1 为冻结基线，0.2 / 0.3 / 0.4 逐版递增）；0.5 条件效果内部试用；0.6 假设状态（让「将死」这类规则可写）仅有立项草案，未生效。
- **工作台（`workbench/`）**：规则书工作台——首页（最近 / 我的规则书 / 内置示例 / 新建）、四区导航、源码行内诊断与保存前校验、试跑台、历史时间线；缺省即写模式，每次写入在界面上确认（`--readonly` 切只读）。
- **命令行（`src/cli.js`）**：以规则工程为主语（`projects` / `new` / `open` / `check` / `run` …），自动定位规则书与语言版本；同时保留直接给路径的高级接口，供脚本与自动化使用。
- **其它交付物**：MCP Server（默认 9 个只读工具，写工具显式开启并逐次确认）、JetBrains Rider 插件（`plugins/rider-chalk/`）。
- **契约**：Host API v1 共 21 个方法、13 字段信封、104 个错误码；所有入口（工作台 / CLI / MCP）只经 Host 取语义；可见性（`VISIBLE WHEN` + `VIEWER`）只在读路径裁剪、缺视角失败关闭。
- **已知缺口**：规则层还不能表达需要「假设走完一步后的局面」或全称量化的规则（例如棋类将死），见 [docs/08-ROADMAP.md](docs/08-ROADMAP.md)。

## 怎么开始（不需要命令行）

在仓库根目录执行（零第三方依赖，Node 22）：

```bash
node workbench/server.js
```

浏览器打开终端里打印的地址（默认 `http://127.0.0.1:8787/`）。首页选一个内置示例（例如「井字棋」）→ 进「动作」区选 `place`，填坐标 → 预演 → 执行 → 在左侧历史里退回。界面内「手册」链接（`/manual.html`）说明每个区域。

## 怎么开始（命令行）

```bash
node src/cli.js projects                                   # 看有哪些规则工程
node src/cli.js open tictactoe                             # 打开并校验，打印规则书摘要与当前局面
node src/cli.js new 我的规则                                # 从模板新建一份规则书
node src/cli.js run 我的规则 --command bump --args '{"id":1}'          # 只预演
node src/cli.js run 我的规则 --command bump --args '{"id":1}' --execute --json
node src/cli.js --help                                     # 完整命令与高级选项
```

## 文档地图

| 想了解 | 读 |
|---|---|
| 立项来由、问题、用户、边界 | [docs/01-PRODUCT-VISION.md](docs/01-PRODUCT-VISION.md) |
| 规则书 + 裁判 + 棋局的心智模型 | [docs/02-PRODUCT-MENTAL-MODEL.md](docs/02-PRODUCT-MENTAL-MODEL.md) |
| 产品能力与行为规范 | [docs/03-PRODUCT-SPECIFICATION.md](docs/03-PRODUCT-SPECIFICATION.md) |
| 界面入口、四区、流程、反馈与错误模型 | [docs/04-INTERACTION-DESIGN.md](docs/04-INTERACTION-DESIGN.md) |
| 工程分层、数据流、模块边界 | [docs/05-SYSTEM-ARCHITECTURE.md](docs/05-SYSTEM-ARCHITECTURE.md) |
| 逐项实现状态与已知问题 | [docs/06-IMPLEMENTATION-STATUS.md](docs/06-IMPLEMENTATION-STATUS.md) |
| 关键取舍与理由 | [docs/07-DESIGN-DECISIONS.md](docs/07-DESIGN-DECISIONS.md) |
| 按用户价值排序的下一步 | [docs/08-ROADMAP.md](docs/08-ROADMAP.md) |
| 30 分钟写第一条规则书 | [docs/CHALK-TUTORIAL.md](docs/CHALK-TUTORIAL.md) |
| 工作台使用手册 | [docs/WORKBENCH-MANUAL.md](docs/WORKBENCH-MANUAL.md)（界面内 `/manual.html`） |
| 语言规范（现行 0.4） | [docs/spec/CHALK-SPEC-v0.4.md](docs/spec/CHALK-SPEC-v0.4.md) |
| 接口契约与错误码 | [docs/HOST-API-V1.md](docs/HOST-API-V1.md)、[docs/ERROR-CODES.md](docs/ERROR-CODES.md) |
| MCP 接入 | [docs/MCP-INTEGRATION.md](docs/MCP-INTEGRATION.md) |
| 示例与标准库 | [examples-v0.4/README.md](examples-v0.4/README.md)、[lib/README.md](lib/README.md) |
| 维护者与智能体入口 | 根目录 `AGENTS.md`、[docs/README.md](docs/README.md) |

## 怎么测试（仓库根目录，零第三方依赖，Node 22）

```bash
node tests/v0.4/run.js                    # 0.4 套件 49/49（10 套件）
node tests/v0.5/run.js                    # 0.5 条件效果套件 8/8
node tests/r5/run.js                      # 可见性 / 重标套件 34/34
node tests/p2/run.js                      # CLI 口径收口套件 6/6
node tests/workbench/e2e.js               # 工作台 HTTP 套件 37/37
node tests/workbench/structure-edit.js    # 工作台结构编辑写 .chalk 7/7
node tests/workbench/journey.js           # 工作台任务级流程（真实浏览器，123 项）
node tests/workbench/first-open-smoke.js  # 工作台首屏浏览器冒烟（需本机 Chrome/Edge）
node scripts/check-doc-links.js           # 文档链接 0 断链
node scripts/scan-no-game-terms.js        # 静态扫描（无游戏专用词、边界检查）
node scripts/package-workbench.js         # 工作台独立包（dist/chalk-workbench-v0.4）
node scripts/package-release-04-external.js  # 0.4 对外分发包（含边界冒烟）
```

## 目录一眼看清

| 层 | 位置 |
|---|---|
| 语言与解释器 | `src/`（唯一解释器、Host API、CLI、MCP、应用层 `src/app/`） |
| 规则书工作台 | `workbench/`（本地网页服务 + 零依赖前端 `workbench/public/`） |
| 标准库与示例 | `lib/`（L2 标准库）、`examples-v0.4/`（内置示例与五游戏） |
| 测试 | `tests/`：`v0.4/`（10 套件 49 项）、`v0.5/`（条件效果 8 项）、`r5/`（可见性/重标 34 项）、`p2/`（CLI 口径 6 项）、`workbench/`（e2e、结构编辑、浏览器流程、首屏冒烟）、`helpers/`（临时目录清理） |
| 开发脚本 | `scripts/`（链接检查、静态扫描、打包、存档重标、MCP 联调） |
| 规范与契约 | `docs/spec/`、`docs/HOST-API-V1.md`、`docs/ERROR-CODES.md`、`docs/VERSIONING.md`、`docs/adr/` |
| 数据迁移与插件 | `migrations/`（存档迁移与样例）、`plugins/rider-chalk/`（JetBrains 插件独立工程） |
| CI | `.github/workflows/`（主回归 + Rider 插件） |

## 仓库边界（如实）

- 本仓库只保留当前版本（0.4 / 0.5 试用）的产品代码、契约、示例、测试与最小开发链。
- 所有测试统一在 `tests/` 下（不再有并列的 `tests-v0.x/`、`tests-r5/` 等目录）；运行期临时文件只落在 `tests/.tmp/` 或 `tests/<套件>/.tmp-*/`，收尾自动清理。
- 0.1–0.3 的历史规范、旧测试套件、过程审计与试用证据已整体归档到仓库外的外部资产目录（`E:/秘契资料/研究课题/[引擎]DRPG-外部资产/`，含两份 `.tar.gz` 归档包）；它们不是现行依据。
- 仓库 git 历史中保留全部提交记录；需要回溯旧文件可用 `git log` 或归档包。
