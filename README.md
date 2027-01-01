# CHALK — 面向游戏规则的元编程语言

CHALK 用同一门语言描述「游戏是什么」（静态表）、「现在是什么」（存档表）、「要发生什么」（操作与命令）以及「能否发生、如何改变数据」（声明式规则）；元编程 + 声明式规则 + 类 SQL 查询三门一体。唯一解释器直解规则（无编译阶段、无 IR），通过统一 Host API 支撑 CLI、Workbench 与 MCP Server；核心小、可组合、**不加游戏专用关键字**。

**当前状态：0.4 内部发布**（2026-12-31；不是 1.0、未签字）。**默认语言版本自 2027-01-01 起为 0.4**（决策 D-DEL-1）；0.1 为冻结基线，需显式 `--lang 0.1` / `CHALK_LANG=0.1` / `createHost({ lang: '0.1' })` 回退，0.2 / 0.3 需显式 `--lang 0.2` / `0.3`。**四件交付物以 0.4 为基线对外发行**（2027-01-01 决策 D-DEL-3，[ADR-0029](docs/adr/0029-product-delivery-decisions.md)；对外交付清单完成前外部口径为「0.4（内部发布，对外发行准备中）」）。0.1 为冻结基线，0.2 / 0.3 / 0.4 为逐版递增的内部发布版本。

## 入口（只看这几份）

| 你是谁 / 想做什么 | 读 |
|---|---|
| **智能体接手项目** | 根目录 `AGENTS.md`（唯一总入口：目录地图、红线、命令、权威文档） |
| **知道接下来做什么** | 根目录 `NEXT-STEPS.md`（第二轮审计整改阶段 0–3 唯一任务序列、关闭记录与可复跑证据） |
| **查现行文档与历史归档** | [docs/README.md](docs/README.md)（现行权威清单） |
| **理解立项意图** | [docs/CHARTER.md](docs/CHARTER.md)（§4/§8 已挂起）、[docs/CHALK-0.2-GOALS.md](docs/CHALK-0.2-GOALS.md)、[docs/requirements/](docs/requirements/) |
| **学语言 / 看现行规范** | [docs/CHALK-TUTORIAL.md](docs/CHALK-TUTORIAL.md)、[docs/spec/CHALK-SPEC-v0.4.md](docs/spec/CHALK-SPEC-v0.4.md)、[docs/RELEASE-NOTES-v0.4.md](docs/RELEASE-NOTES-v0.4.md) |
| **查契约与版本口径** | [docs/HOST-API-V1.md](docs/HOST-API-V1.md)（21 方法 / 13 字段信封）、[docs/ERROR-CODES.md](docs/ERROR-CODES.md)（104 码）、[docs/VERSIONING.md](docs/VERSIONING.md) |

## 快速开始（仓库根目录，零第三方依赖，Node 22）

```bash
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc

node scripts/run-all.js --with-verify   # 0.1 全量 20/20
node tests-v0.2/run.js                  # 0.2 套件 78/78
node tests-v0.3/run.js                  # 0.3 套件 26/26
node tests-v0.4/run.js                  # 0.4 套件 58/58（11 套件：含 T-63 MCP legacy 适配层、T-64 0.4 示例集）
node tests-r5/run.js                    # R5 可见性 34/34
node tests-p2/run.js                    # 阶段 1 套件 6/6
node tests/workbench/structure-edit.js  # Workbench 结构编辑 7/7
node scripts/package-release-04.js      # 0.4 内部构建/测试包 + 15 步 zip 解压冒烟
node scripts/package-release-04-external.js  # 0.4 对外分发包（4 步冒烟；口径「对外发行准备中」）
```

四件交付物：**CHALK 语言规范**（0.1 冻结规范 + 0.2/0.3/0.4 增补）、**解释器**（含 Host API v1、CLI、MCP Server：默认只读 9 工具，写工具显式开启并逐次审批；官方 MCP 客户端 SDK 联调 29/29，旧协议客户端可显式 `--legacy-init` 启用 legacy 握手适配层；桌面 AI 宿主人工验收仍待阶段 3 S3-5）、**JetBrains Rider 插件**（`plugins/rider-chalk/`，0.4.0）、**类 Navicat 可视化工具**（`workbench/`，0.4.0；已实现结构编辑写 `.chalk` 源文件——写模式 + 确认 + 语言层校验，`/api/source*`；数据写入只走 `COMMAND`——决策 D-DEL-2）。

## 目录一眼看清

| 层 | 位置 |
|---|---|
| 现行可改 | `src/`、`lib/`、`examples-v0.4/`、`examples-v0.3/`、`tests-v0.4/`、`tests-r5/`、`tests-v0.3/`、`tests-v0.2/`、`scripts/`、`migrations/`、`workbench/`、`plugins/rider-chalk/`、`NEXT-STEPS.md` |
| 冻结禁改 | `docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、`scripts/package-release.js`、`scripts/package-release-03.js`、`docs/0.2/data/release-0.3/`、`docs/0.2/data/r3/`、0.4 规范卷 B |
| 证据只读 | `docs/0.2/data/`、`docs/audit/`、`docs/trial/` |
| 历史过程 | `docs/archive/`、`archive/`、`prototypes/`、`video/`（逐阶段版本史见 [docs/archive/history/README-VERSION-HISTORY.md](docs/archive/history/README-VERSION-HISTORY.md)） |

完整红线与权威文档索引见根目录 `AGENTS.md`；当前问题与下一步见根目录 `NEXT-STEPS.md`。

## 历史里程碑关键词锚点（供各套件版本同步断言读取，勿删）

> 以下仅为机器校验的历史关键词索引，不是现行依据；逐阶段版本史见 [docs/archive/history/README-VERSION-HISTORY.md](docs/archive/history/README-VERSION-HISTORY.md)。

- 0.1 冻结与阶段自验：R4 完成、tests/consistency/run.js、verify-r4.mjs、verify-r5.mjs、docs/ACCEPTANCE.md、docs/RELEASE-NOTES-v0.1.md、docs/archive/phase-reports/R5.md、verify-r1..r5（20 项）。
- 0.2 内部发布：RELEASE-NOTES-v0.2.md、78/78、T-35、package-release.js。
- 0.3 内部发布：0.3 内部发布、package-release-03.js、chalk-0.3.0、CHALK-SPEC-v0.3.md、RELEASE-NOTES-v0.3.md、Gate R4 达成、tests-v0.3、26/26、Gate R3 达成。
- 0.4 内部发布：0.4 内部发布、package-release-04.js、chalk-0.4.0、37/37、RELEASE-NOTES-v0.4.md、tests-v0.4、lib/README.md、examples-v0.4。
- R5 可见性：可见性、tests-r5、RM-51、R5-2、RM-55、R5-3、RM-52。
