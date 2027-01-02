# 06 实现状态（时点：2027-01-02）

> 每项写：状态（已完成 / 部分 / 未做）+ 落点（代码/文档）+ 复核方式。数字来自本日实跑。

## 1. 语言与解释器

| 项 | 状态 | 落点 / 复核 |
|---|---|---|
| 四元模型（静态表/存档表/规则/操作与命令）与三门一体（元编程+声明式规则+类 SQL 查询） | 已完成 | `src/`、`docs/spec/CHALK-SPEC-v0.4.md` |
| 唯一解释器、直解规则（无编译、无 IR） | 已完成 | `src/core` → `src/sema` → `src/interp` → `src/runtime` → `src/persist` |
| 确定性、revision、幂等、存档校验和、重放 | 已完成 | `src/runtime/`、`src/persist/`；`tests/v0.4/`（T-54…T-64）与 `tests/r5/`（34 项）覆盖 |
| 默认语言版本 0.4；0.1–0.3 回退 | 已完成 | `src/core/lang.js`；`node src/cli.js validate --lang 0.1 …` |
| 可见性（`VISIBLE WHEN` + `VIEWER`，读路径裁剪，缺视角失败关闭） | 已完成 | 规范 S-09、`docs/HOST-API-V1.md` §3.5/§3.6；`node tests/r5/run.js` → 34/34 |
| 0.5 条件效果 | 部分（内部试用，未默认） | `docs/spec/CHALK-SPEC-v0.5-ADDENDUM.md`；`tests/v0.5/` 8 项 |
| 0.6 假设状态（规则层「走一步后的局面」，用于将死等） | 未实现（仅立项草案） | `docs/spec/CHALK-SPEC-v0.6-ADDENDUM-DRAFT.md`（S-18-01…12，DRAFT） |
| 规则内聚合 / 全称量化 | 未实现 | 立项闸门未齐；见 `08-ROADMAP.md` |

## 2. 契约（红线未动）

| 项 | 状态 | 数值 |
|---|---|---|
| Host API 方法 | 已完成，未新增 | 21 个（`docs/HOST-API-V1.md`） |
| 响应信封字段 | 已完成，未新增 | 13 个 |
| 错误码 | 已完成，未新增 | 104 行（`docs/ERROR-CODES.md`；`tests/v0.4` 不变量断言与 `tests/r5` 文档断言校验计数） |
| 保留字 | 未新增 | `IF` / `ELSE` / `VIEWER` |
| 逐字内嵌链 | 保持 | v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4（`tests/r5` T-52-12 断言卷 B 与 v0.3 全文逐字相等） |

## 3. 规则书工作台（`workbench/`）

| 能力 | 状态 | 落点 / 说明 |
|---|---|---|
| 首页工程入口（最近 / 我的规则书 / 内置示例 / 新建） | 已完成 | `workbench/public/app.js`；`workbench/server.js` `/api/projects`、`/api/project/*` |
| 四区导航（内容 / 状态 / 规则 / 动作）+ 源码区 | 已完成 | 同上前端；区切换与数据读取经 Host 只读方法 |
| 源码行内诊断（行列、行号槽标记、卡片标红、点击跳行） | 已完成 | `/api/source/validate`；`diagsForObject` 区间映射 |
| 保存前校验 + 确认 + 原子写回 | 已完成 | `/api/source/save`（写模式 + `confirm:true` + 语言层校验） |
| 试跑台（预演「能/不能 + 未满足条件」→ 确认 → 执行 → 可读变化清单） | 已完成 | `command.dryRun` / `command.execute`；diff 列名翻译 |
| 历史时间线（每步可见、退回、重放校验、自动快照） | 已完成 | `/api/session/execute|goto|replay`；快照存 `.chalk-workbench/history/` |
| 缺省写模式 + 逐次确认；`--readonly` 只读；`--enable-write` 兼容 | 已完成 | `workbench/server.js` CLI 启动逻辑；`tests/workbench/e2e.js` E01 |
| 去 MVP / 教程式提示 / 技术页脚；面板编号取消改四区 | 已完成 | `index.html`、`app.js` 文案契约（e2e A01/A04 断言） |
| 就地解释（从动作看依据） | 部分 | 预演给出阶段与目标（人话转写）；「证明」仍在规则区折叠为高级调试 |
| 界面内手册 `/manual.html` | 已完成（已按新界面重写） | `docs/manual/workbench.html` |
| 独立打包 | 已完成 | `node scripts/package-workbench.js`（含 `src/` 与应用层模块；缺省写模式 + `--readonly` 两次启动冒烟） |

## 4. 命令行（`src/cli.js`）

| 能力 | 状态 | 说明 |
|---|---|---|
| 规则工程命令：`projects` / `new` / `open` / `check` | 已完成 | 工程解析用 `src/app/projects.js`；支持示例名、示例 id、`projects/<名>` |
| 既有命令接受 `<工程>` 位置参数或 `--project` | 已完成 | 自动填 `system` / `content`，语言版本随工程 |
| 高级路径接口（`--system/--content` 与全部选项） | 保留 | 供脚本与自动化；`--help` 分「常用 / 高级」两段 |
| `--help` 原有口径说明（语言版本、可见性、视角、过滤形状） | 保留 | 冻结套件断言字样逐字保留 |

## 5. MCP（`src/mcp/server.js`）

| 项 | 状态 | 说明 |
|---|---|---|
| 协议 2026-07-28 无状态 + 可选 legacy 握手（`--legacy-init`） | 已完成 | 官方 SDK 联调 29/29（`docs/reports/2027-01-02-mcp-interop-report.json`）；`tests/v0.4/t63` 10/10（legacy 适配层） |
| 9 个只读工具 + 可选 4 个写工具（逐次审批、审计） | 已完成 | 工具参数仍为工程内相对路径 + `workspaceId` 会话 |
| 工具描述以规则书/工程为主语 | 已完成（文案层） | 未新增工具参数，接口形状不变 |

## 6. 文档

| 项 | 状态 | 落点 |
|---|---|---|
| 产品文档 01–08 | 已完成 | `docs/01…08-*.md` |
| README 面向用户重写 | 已完成 | `README.md`（2027-01-02 清理后重写，只列现行命令） |
| 文档地图 | 已完成 | `docs/README.md` |
| 教程（30 分钟写第一条规则书） | 已完成 | `docs/CHALK-TUTORIAL.md`（0.1 旧版原文已随归档移出） |
| 工作台手册（Markdown + 内置 HTML） | 已完成 | `docs/WORKBENCH-MANUAL.md`、`docs/manual/workbench.html` |
| 规范与契约参考 | 保持 | `docs/spec/`、`HOST-API-V1.md`、`ERROR-CODES.md`、`VERSIONING.md` |
| 维护者与智能体入口 | 已更新 | `AGENTS.md`；整理报告与验证记录在 `docs/reports/` |

## 7. 已知问题与缺口

| # | 问题 | 影响 | 位置 |
|---|---|---|---|
| 1 | 语言层无法表达「假设走完一步后的局面」与聚合/全称量化，棋类将死需人工判定或宿主配合 | 规则书对棋类规则的覆盖不完整 | `docs/spec/CHALK-SPEC-v0.6-ADDENDUM-DRAFT.md`；`docs/spec/CHALK-SPEC-v0.5-ADDENDUM.md` |
| 2 | 没有人类用户通过界面完成任务的可复现走查记录（现有测试为自动浏览器流程） | 真实可用性仍待验证 | `tests/workbench/journey.js` 为自动化替代 |
| 3 | 规则工程接入真实游戏主循环的示例/封装缺失 | 仅能用工作台/CLI/测试外壳驱动规则 | 见 `08-ROADMAP.md` |
| 4 | 规则书导出（打印版 / 分享包）未做 | 交付靠共享目录 | `08-ROADMAP.md` |
| 5 | 结构编辑仅限工作区根内既有 `.chalk` 整文件编辑；未做条文级图形编辑 | 高级用户可接受 | `structure-edit.js` |
| 6 | `--enable-write` 与缺省写模式并存（兼容旧脚本） | 文档需讲清默认值 | `WORKBENCH-MANUAL.md` |
| 7 | 只读模式不保存历史快照（无退回） | 设计如此 | `03-PRODUCT-SPECIFICATION.md` §5 |

## 8. 清理后复核命令与结果（2027-01-02 实跑）

```
node tests/v0.4/run.js                  → v0.4 SUITE suites=10 total=49 passed=49 failed=0
node tests/v0.5/run.js                  → v0.5 SUITE suites=1 total=8 passed=8 failed=0
node tests/r5/run.js                    → r5 SUITE suites=3 total=34 passed=34 failed=0
node tests/p2/run.js                    → p2 SUITE suites=1 total=6 passed=6 failed=0
node tests/workbench/e2e.js             → WORKBENCH-E2E total=37 passed=37 failed=0
node tests/workbench/structure-edit.js  → WORKBENCH-STRUCTURE-EDIT total=7 passed=7 failed=0
node tests/workbench/first-open-smoke.js→ FIRST-OPEN-SMOKE PASS checks=4 failed=0 browser=chrome.exe
node tests/workbench/journey.js         → WORKBENCH-JOURNEY PASS checks=123 failed=0
node scripts/check-doc-links.js         → DOC-LINKS files=62 checked=159 broken=0
node scripts/scan-no-game-terms.js      → SCAN PASS files=29 hits=0
node scripts/package-workbench.js       → PACK PASS files=62 bytes=776458 + 写/只读两次冒烟 OK
node scripts/package-release-04-external.js → PACK PASS files=170 bytes=1808880 + 4 步冒烟全 ok
plugins/rider-chalk: ./gradlew test --rerun-tasks → 20/20 JUnit（SmokeTest 2 / Syntax02Test 10 / Syntax040Test 8），BUILD SUCCESSFUL
node scripts/mcp-client-interop.mjs --sdk <仓库外>/node_modules → checks=29 failed=0 ok=true（SDK 2.6.0，报告 docs/reports/2027-01-02-mcp-interop-report.json）
```

> 清理说明（2027-01-02）：0.1–0.3 套件（run-all / tests-v0.2 / tests-v0.3）与 T-61 发布包校验已随旧版资产归档移出；测试目录收拢为单一 `tests/`（`v0.4/`、`v0.5/`、`r5/`、`p2/`、`workbench/`、`helpers/`）。详细清单与理由见 `docs/reports/2027-01-02-项目整理报告.md`。

