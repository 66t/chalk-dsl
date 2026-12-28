# CHALK Workbench 手测记录与模板（R5-5 / A17）

> 依据：`docs/archive/plans/GRL-PROJECT-PLAN.md` §5.7 R5-5、§6.6 Workbench 验收场景、A17 条款。
> 本文件包含两部分：**§1–§3 本轮实测记录（2026-12-27）**与 **§4 可复用空白手测模板**。
> 配套手册：[WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)。

## 1. 本轮实测记录

| 项 | 值 |
|---|---|
| 日期 | 2026-12-27 |
| 执行方式 | 真实 Chrome（`headless=new` + DevTools Protocol，1500×1200）驱动真实页面点击/输入；临时驱动脚本 `tests/.tmp-wb-handtest.js` 运行后已删除（不随仓库发布） |
| 环境 | Windows 10.0.19045；Node.js v24.18.0；`C:\Program Files\Google\Chrome\Application\chrome.exe` |
| 被测服务 | `node workbench/server.js --root <fixture> --port 0 --enable-write --schema-version 2`（仅监听 127.0.0.1，临时端口） |
| 夹具 | 复制 `examples/buy-item/`（`system.chalk` + `content.chalkc`）到 `tests/.tmp-wb-hand-<pid>/ws/`，加 `saves/` 与最小迁移规格 `migrations/chalk-migrations.json`（1→2，`ops: []`）；用一个缺省 `schemaVersion=1` 的 Host 实例执行 `buy(1,1,1)` 后保存得到 `saves/old-v1.save.json` 供第 7 步迁移 |
| 结论 | **HANDTEST PASS checks=26 passed=26 failed=0**；截图 8 张（`docs/screenshots/workbench-v0.1/`） |

### 1.1 §6.6 七步对应结果

| §6.6 步骤 | 检查项 | 关键实测证据 | 截图 | 结果 |
|---|---|---|---|---|
| 1 打开系统 + 内容包 + 新实例；静态表/存档表只读、无编辑入口 | 5 项（S1×5） | 徽标「可写模式（逐次确认）」；`已打开工作区 ws_1（revision 0）`；对象树含 静态表(1) Item、存档表(2) Inventory/Player、规则(1) Owned、约束(2)、操作(1) BuyItem、命令(1) buy；对象详情 `Item` 存储 static 列 id/name/price 键 id 定义位置 system.chalk 行 4 列 1；只读表格 Item 2 行 `1 Potion 10` / `2 Sword 100`；`#object-tree`/`#table-result` 内 input/textarea/contenteditable 计数 0 | `01-workspace-objects.png` | 通过 |
| 2 查询编辑器：列类型/行数/耗时可见；分页正常；无 ORDER BY 的 LIMIT 结构化错误 | 3 项（S2×3） | `SELECT p.id AS id, p.gold AS gold FROM Player AS p ORDER BY id ASC` → `1 行（总计 1） 耗时 0 ms revision 0` 行 `1 50`（id:Int、gold:Int）；每页 1 查 Item：第 1 页 Potion（下一页可用）→ 第 2 页 Sword；`SELECT id FROM Player LIMIT 1` → 错误框 `E_SEM_LIMIT_ORDER`「LIMIT 必须与 ORDER BY 同时出现」阶段 query、诊断 `行 1 · 列 1` | `02-query.png` | 通过 |
| 3 BuyItem dry-run 故意不可用：不可用与失败目标、revision 不变 | 2 项（S3×2） | qty=6（50<60）→ `命令当前不可用：gold >= (price * quantity)（revision 未变化）`，`unavailable`、`failedStage: requires`、revision 0；qty=0 → 失败目标 `quantity > 0`，revision 0 | `03-dryrun-unavailable.png` | 通过 |
| 4 合法参数确认执行：diff、新 revision、动作日志 | 4 项（S4×4） | qty=2 dry-run「可用性检查：可用」；点执行弹出确认对话框「确认执行命令 buy」（含 expectedRevision=0、成功后 revision 1、参数与绑定）；确认后 `执行成功：revision 0 → 1`；diff：`表 Inventory：added 1 … + [1,1,2]`、`表 Player：… changed 1 ~ key [1] · gold: 50 → 30`；`RNG 抽取（0）`；动作日志 command buy / operation BuyItem / args `{"player":1,"item":1,"quantity":2}` / status committed / revision 0 → 1 / rngDraws 0 | `04-confirm-dialog.png`、`05-executed-diff.png` | 通过 |
| 5 旧 revision 重复提交被拒且无状态变化 | 2 项（S5×2） | 同页同源 `POST /api/invoke command.execute`（`expectedRevision:0`、`requestId: hand-stale-1`、`confirm:true`）→ `{code:"E_STALE_REVISION", data:{expectedRevision:0, currentRevision:1}}`；随后查询 gold=`[[1,30]]`、Inventory=`[[1,2]]`、revision=1（无状态变化） | —（API 级证据，见 §2 说明） | 通过 |
| 6 证明 / 不可用解释 / 影响列表 + 跳转定义 | 3 项（S6×3） | 不可用解释：`首个失败目标：gold >= (price * quantity)`、`failedStage requires`；影响 Player：`受影响操作（1）operation:BuyItem`、`受影响命令（1）command:buy`、`受影响约束（1）constraint:NonNegativeGold` 等，点击首个 `kind:name` 链接后对象详情跳转到 Player；证明 `Owned [1,1,2] · proven=true · 节点 2`：规则 R0（system.chalk:23:1，绑定 `{player:1,item:1,quantity:2}`）+ 事实 `Inventory [1,1,2]（save-table）`（system.chalk:16:1） | `06-explain-impact-prove.png` | 通过 |
| 7 保存快照 → 校验 → 重放 → 重新载入 → 迁移 | 7 项（S7×7） | 保存快照（确认门）`已保存：saves/wb.save.json（checksum fnv1a:…）`，文件落盘 681 字节；校验 `存档校验通过（checksum / 契约 / 不变量）`；重放 `重放一致：1 步全部匹配（verified 全 true）`；载入（确认门）`已载入：saves/wb.save.json（实例 inst_2，revision 1）`；旧档 `saves/old-v1.save.json` 迁移预览 `1 → 2`（dry-run 未改原档），确认执行 `迁移完成：1 → 2（checksum fnv1a:…）`，迁后校验通过 | `07-save-verify-replay.png`、`08-migrate.png` | 通过 |

### 1.2 全部 26 项检查（实测输出摘要）

```
PASS  S1 打开工作区（可写模式徽标 + 已打开工作区）  :: 已打开工作区 ws_1（revision 0）
PASS  S1 对象树含静态表 Item 与存档表 Player / Inventory
PASS  S1 对象树无字段编辑入口（0 个 input/textarea/contenteditable）
PASS  S1 对象详情显示 Item 定义（含 price 列）
PASS  S1 只读表格浏览 Item 显示 Potion/Sword 2 行且无编辑控件
PASS  S2 查询 Player 返回 1 行 gold=50（结果含列/行/耗时信息）
PASS  S2 查询分页（每页 1）：第 1 页 Potion → 下一页 Sword
PASS  S2 无 ORDER BY 的 LIMIT 返回结构化错误 E_SEM_LIMIT_ORDER
PASS  S3 金币不足（qty=6，50<60）dry-run 不可用，失败目标 gold >= (price * quantity)，revision 不变
PASS  S3 数量≤0（qty=0）dry-run 不可用，失败目标 quantity > 0，revision 不变
PASS  S4 合法参数（player=1,item=1,qty=2）dry-run 可用
PASS  S4 点击执行弹出确认对话框（含 expectedRevision 与新 revision）
PASS  S4 确认后执行成功：revision 0 → 1，diff 显示 Player 50→30 与 Inventory 新增
PASS  S4 动作日志与随机数展示：rngDraws=0、日志含 buy 记录
PASS  S5 旧 revision=0 提交被拒 E_STALE_REVISION（currentRevision=1, expectedRevision=0）
PASS  S5 被拒后无状态变化（gold 仍 30，Inventory 仍仅 item=1，revision 仍 1）
PASS  S6 不可用解释指出失败目标 gold >= (price * quantity)
PASS  S6 影响分析列出受影响规则/视图/操作/命令并可点击跳转到定义（Player）
PASS  S6 证明 Owned(1,1,2) proven=true 并展示事实/规则树
PASS  S7 保存快照成功（saves/wb.save.json）
PASS  S7 存档校验通过（checksum / 契约 / 不变量）
PASS  S7 重放一致（verified 全 true）
PASS  S7 重新载入快照成功（替换实例，revision 保持 1）
PASS  S7 迁移预览（dry-run，1 → 2，不改原档）
PASS  S7 确认后执行迁移成功（1 → 2）且迁后存档校验通过
PASS  S7 快照文件落盘（saves/wb.save.json 存在）  :: bytes=681
HANDTEST PASS checks=26 passed=26 failed=0
```

> 说明：`requestId`、耗时（`耗时 0/1 ms`）与 `checksum` 每次运行都会变化（`requestId` 含随机后缀、耗时随机器波动），其余字段可复现。

### 1.3 截图清单（`docs/screenshots/workbench-v0.1/`）

| 文件 | 内容 | 尺寸（像素） | 字节 |
|---|---|---|---|
| `01-workspace-objects.png` | 步骤 1：可写模式徽标、对象树、对象详情（Item）、只读表格 Item 两行 | 1500×1836 | 173,111 |
| `02-query.png` | 步骤 2：查询 Player 结果网格（列类型/行数/耗时） | 1500×1836 | 176,032 |
| `03-dryrun-unavailable.png` | 步骤 3：命令控制台 buy，dry-run 不可用与失败目标 | 1500×2079 | 199,648 |
| `04-confirm-dialog.png` | 步骤 4：执行前确认对话框（命令/操作/参数/绑定/expectedRevision） | 1500×2092 | 197,613 |
| `05-executed-diff.png` | 步骤 4：执行成功 revision 0→1、diff（Inventory 新增 / Player gold 50→30）、动作日志 | 1500×2400 | 209,966 |
| `06-explain-impact-prove.png` | 步骤 6：不可用解释、影响分析、证明树 | 1500×2433 | 263,901 |
| `07-save-verify-replay.png` | 步骤 7：存档校验与重放验证（verified 全 true） | 1500×2448 | 286,009 |
| `08-migrate.png` | 步骤 7：迁移预览与执行（1 → 2）、迁后校验 | 1500×2615 | 298,451 |

## 2. 方法与诚实边界

- **真实浏览器**：由 Chrome `headless=new` 打开真实页面，通过 CDP `Runtime.evaluate` 触发与人工一致的 DOM 事件（点击按钮、填输入框并派发 `input`/`change`、点击确认对话框），再 `Page.captureScreenshot` 截图；不是仅 HTTP 断言。
- **步骤 5 的构造方式**：界面单标签页在每次执行后立即把本地 revision 更新为最新值，无法自然产生「旧 revision 再次提交」；本轮在同一页面内以同源 `fetch('/api/invoke')` 模拟第二个客户端持旧 revision 提交，并回查只读结果确认无状态变化。双标签页/双进程并发由 `tests/workbench/e2e.js`（G 段：HTTP 级过期 revision `E_STALE_REVISION`、幂等 `requestId`、改参 `E_HOST_DUPLICATE_REQUEST`）与 `tests/consistency/run.js`（CONS-16）覆盖。
- **驱动脚本不入库**：`tests/.tmp-wb-handtest.js` 为一次性手测驱动（含 Chrome 绝对路径与本机端口），已按仓库清理规则删除；截图与本文记录为留存证据。E2E 自动化仍以 `tests/workbench/e2e.js` 为准。
- **迁移旧档来源**：`saves/old-v1.save.json` 由缺省 `schemaVersion=1` 的 Host 实例保存得到（非手改 checksum），迁移规格为 `buy-item` 的最小 1→2 规格（`ops: []`，仅升 schemaVersion）。
- **未覆盖**：Firefox/Safari、Linux/macOS、真实桌面分辨率下的视觉走查（仅 1500 宽）、高 DPI 缩放、无障碍（键盘 Tab 顺序/读屏）。

## 3. E2E 与打包复跑记录（2026-12-27）

| 命令 | 实测输出（末行） |
|---|---|
| `node tests/workbench/e2e.js` | `WORKBENCH-E2E total=37 passed=37 failed=0`（含 G01–G10 写模式七步旅程：`ok 34 - G07 save.save → save.list / inspect / verify / replay 全程一致`、`ok 36 - G09 save.migrate：旧档列表/校验 → dryRun 预览 → 失败原档不变 → 执行 → 迁后校验/重放`） |
| `node tests/consistency/run.js` | `CONSISTENCY total=18 passed=18 failed=0` |
| `node scripts/package-workbench.js` | `PACK PASS files=53 bytes=643269 out=dist/chalk-workbench-v0.1 filesDigest=3481513d5e6056b0… manifestSha256=d7e55fa7929cbd32…` + `PACK SMOKE mode=readonly modeStatus=200 writeMethods=0 indexStatus=200` |
| `node scripts/run-all.js` | `FULL-REGRESSION PASS suites=15 passed=15 failed=0`（15 套件含 Workbench E2E、三端一致性、黄金集、静态扫描、三案例演示；2026-12-29 起含 0.2 WP1 基准） |

> 打包目录为生成物（`dist/` 已入 `.gitignore`，不提交）；同一提交重复打包 `filesDigest` 稳定一致（53 文件）。打包包含 `README.md` 与 `docs/WORKBENCH-MANUAL.md`，字节数随文档更新变化（随 `README.md`/手册内容而变的 `bytes`/`filesDigest`/`manifestSha256`）：上表为 R5-5 当次运行输出（当时 `README.md` 尚为 R5-4 版，故为 643,269 字节）；按提交态对应：R5-5（`7aa443a`）644,671、R5-6（`1917303`）645,648、R5-7（`94a1362`）646,610 字节（`filesDigest=e708424d7f506b5c…`、`manifestSha256=b5284b60e5d002ed…`；见 `docs/archive/phase-reports/R5.md` §5 R5-5、§6 R5-7），R5-8 及之后以当次实跑为准。验收以退出码 0 + `PACK PASS` + `PACK SMOKE mode=readonly …` 为准，完整性以产物内 `MANIFEST.json` 为准。

## 4. 手测模板（可复用）

> 使用方式：复制本节到新的手测记录文件，按 §6.6 逐步填写；「实际」列写页面显示的关键文本，「证据」列填截图路径或日志片段。

### 4.1 基本信息

| 项 | 内容 |
|---|---|
| 日期 | |
| 执行人 | |
| 提交/版本 | `git rev-parse --short HEAD`：__________ |
| Node 版本 / 操作系统 | |
| 浏览器与版本 / 窗口尺寸 | |
| 服务命令（复制实际命令行） | `node workbench/server.js --root _____ --port _____ [--enable-write] [--schema-version _]` |
| 夹具说明（系统文件/内容包/saves/migrations） | |
| 结论 | 通过 / 不通过（不通过需在 4.4 登记缺陷） |

### 4.2 七步检查表

| # | 步骤（§6.6） | 操作 | 预期 | 实际 | 证据 | 结论 |
|---|---|---|---|---|---|---|
| 1 | 打开工作区 + 浏览对象树/表结构 | 填系统文件/内容包 → 打开工作区；点对象；读表 | 静态表/存档表只读且无编辑入口；对象树含全部对象；表格显示数据 | | 截图： | ☐ 通过 ☐ 不通过 |
| 2 | 查询编辑器 | 运行汇总查询；翻页；运行无 ORDER BY 的 LIMIT | 列类型/行数/耗时可见；分页正常；结构化错误 `E_SEM_LIMIT_ORDER` | | 截图： | ☐ 通过 ☐ 不通过 |
| 3 | 命令 dry-run 不可用 | 选命令填非法参数 → 检查可用性 | 显示不可用与失败目标；revision 不变 | | 截图： | ☐ 通过 ☐ 不通过 |
| 4 | 合法参数确认执行 | 改合法参数 → 执行 → 确认 | 弹确认对话框；成功后显示 diff / RNG / revision / 日志；违反不变量时显示回滚原因 | | 截图： | ☐ 通过 ☐ 不通过 |
| 5 | 旧 revision 重复提交 | 用旧 expectedRevision 提交（第二客户端/同源 API） | 被拒 `E_STALE_REVISION`；无状态变化 | | 证据： | ☐ 通过 ☐ 不通过 |
| 6 | 证明 / 不可用解释 / 影响 | 依次点不可用解释、影响分析、证明，并点链接跳转 | 失败目标明确；影响列表完整；证明树可回溯事实/规则；跳转到定义位置 | | 截图： | ☐ 通过 ☐ 不通过 |
| 7 | 存档校验 / 迁移 / 重放 / 重新打开 | 保存快照→校验→重放→载入；迁移预览→执行→校验 | 快照落盘；校验通过；重放 verified 全 true；迁移预览不改原档；执行后校验通过 | | 截图： | ☐ 通过 ☐ 不通过 |

### 4.3 截图/附件清单

| 文件 | 对应步骤 | 说明 | 尺寸/字节 |
|---|---|---|---|
| | | | |

### 4.4 缺陷登记

| 编号 | 步骤 | 现象 | 期望 | 影响级别（阻断/高/中/低） | 处理（修复/登记限制/backlog） |
|---|---|---|---|---|---|
| | | | | | |

### 4.5 签字

- 执行人：__________ 日期：__________
- 复核人：__________ 日期：__________
