# CHALK 规则书工作台 · 使用手册

> 适用：CHALK 0.4（默认语言版本）。工作台是一个本机网页应用：`node workbench/server.js` 启动后只监听 `127.0.0.1`，浏览器打开终端里打印的地址即可。
> 界面内的「手册」链接（`/manual.html`）是同一份内容的精简版，随服务离线提供。

## 1. 它是什么

工作台围绕**规则书**（规则工程）工作：

- **首页**：最近打开 / 我的规则书 / 内置示例 / 新建。
- **规则书四区**：内容（静态表）、状态（存档表与当前局面）、规则（规则/约束/视图）、动作（动作与操作）。
- **源码区**：直接编辑 `system.chalk`，边改边校验，错误落在行上，保存前确认。
- **试跑台**：选动作 → 填参数 → 预演（能做/不能做 + 依据）→ 运行前确认 → 可读变化清单。
- **历史**：每一步一条，可查看、可退回、可重放校验。

它**不是**数据库管理工具，也不提供绕过规则直接改状态表的入口：状态表的数据只能由动作（`COMMAND`）改变；源码编辑只写工作区根内的 `.chalk` 文件。

## 2. 启动

在仓库根目录（零第三方依赖，Node 22）：

```bash
# 缺省：写模式（每次写入在界面上确认：执行动作 / 退回到某步 / 保存规则书）
node workbench/server.js

# 只读模式：写入口禁用，服务端拒绝一切写请求
node workbench/server.js --readonly

# 指定工作区根与端口（--port 0 表示由系统分配临时端口）
node workbench/server.js --root examples-v0.4/tictactoe --port 8787
```

`--enable-write` 仍可写，等同缺省（保留以兼容旧启动脚本）。

**工作区根**决定能看到哪些规则书与资源：根下有 `examples-v0.4/` 时才会列出内置示例；自建规则书在根下的 `projects/<名称>/`。

### 2.1 启动参数

| 参数 | 缺省 | 含义 |
|---|---|---|
| `--root <dir>` | 当前目录 | 工作区沙箱根；所有相对路径不得越出该目录 |
| `--port <n>` | 8787 | 监听端口；只绑定 `127.0.0.1` |
| `--readonly` | 关 | 只读模式：写方法、会话写入、源码保存一律拒绝（`E_WB_READONLY`） |
| `--enable-write` | 与缺省一致 | 兼容旧脚本的写模式开关 |
| `--schema-version <n>` | 1 | 系统契约版本（存档迁移联调用） |
| `--lang <0.4|0.5|…>` | 0.4 | 工作台打开规则书时使用的语言版本（默认 0.4；0.1 为冻结基线，需显式指定） |
| `--visibility <文件>` | 无 | 可见性策略文件（JSON，按工作区根解析）；需与 `--viewer` 成对（3.x 及更早版本必须成对） |
| `--viewer <视角>` | 无 | 视角值：`*` 为裁判视角；数字 / 布尔 / 字符串按 JSON 解析，其余按原文字符串；0.4 下可单独作 `VISIBLE WHEN` 的 `VIEWER` |

## 3. 首页

打开服务地址即到首页：

- **最近**：最近打开的规则书（写模式记录到 `.chalk-workbench/recent.json`）。
- **我的规则书**：`projects/<名称>/`（含 `system.chalk`）自动列出。
- **内置示例**：`examples-v0.4/` 下的示例（含 `five-games/`）：井字棋、五子棋、21 点、工坊经营、暗牌对决、扫雷、国际象棋、中国象棋、斗地主、俄罗斯方块、炸金花。
- **新建**：填名称（1–32 个中文、字母、数字、下划线或连字符）→ 在 `projects/<名称>/` 生成模板规则书：
  - 内容表 `Config(id, limit)`、状态表 `Counter(id, n)`；
  - 规则 `WithinLimit(id)`、`ReachedLimit(id)`；
  - 操作 `Bump(id)` 与动作 `bump(id)`；初始 `limit = 3, n = 0`。

点任意示例或自建规则书即打开：先校验，校验失败会列出诊断并停在首页；校验通过进入规则书视图。只读模式下不能新建。

## 4. 规则书视图

左侧是四区导航 + 历史栏，右侧是当前区域。顶栏显示：当前规则书名、模式徽标（可写 / 只读）、当前步数。

### 4.1 内容（内容表与枚举）

静态表按卡片显示列名、类型、主键与当前行；枚举显示可选值。内容数据的权威源是 `.chalkc` 内容包，界面不提供修改内容数据。

### 4.2 状态（状态表与当前局面）

存档表逐张显示当前行（只读）。动作执行成功后这里立即刷新；退回历史步后也同步还原。

### 4.3 规则（规则 / 约束 / 视图）

- 规则卡：参数、依赖、分层与「源码第 N 行」链接（点击跳到源码区对应行）；「证明」折叠为高级调试（输入关系名与元组查看证明树）。
- 约束卡：规则名与源码行。
- 视图块：列与当前结果（等价于对视图做一次只读读取）。

若某条规则有校验错误，卡片标红并列出对应的诊断。

### 4.4 动作与试跑台

左列是动作清单（`COMMAND`），点选后右侧出现参数表单（布尔为真/假下拉、枚举为下拉、其余为文本）与预演/执行按钮：

| 操作 | 行为 |
|---|---|
| 预演 | 调 `command.dryRun`，不改局面、不推进步数。可用：显示「可以做」与操作名；不可用：显示「不能做」+ 未满足的阶段（前置条件 / 计算条件 / 约束）与目标（`AND/OR/NOT` 显示为「且 / 或 / 非」） |
| 执行 | 仅写模式；先要求预演可用，再弹确认框（动作、参数、当前步数、执行后步数）；确认后提交，成功后显示变化清单并在历史追加一步 |
| 变化清单 | `表 新增行：列 = 值 …`、`表 删除行：…`、`键 k：列：旧值 → 新值`；无变化显示「没有变化」 |

执行失败（例如局面已在别处改变）会显示人话提示；`E_STALE_REVISION` 时工作台会重新装载工程。

### 4.5 历史（步、退回、重放）

- 每条历史：`开局` 或 `第 N 步` + `命令(参数)`；当前步高亮。
- 选中某步，在详情里看该步变化清单：
  - **重放校验**：调 `save.replay`，从开局重放到该步并逐项比对（含随机抽取与 revision），通过显示「重放一致：N 步全部吻合」。
  - **退回到这里**：非当前步、写模式、该步有快照时可点；确认后载回该步快照，并删除其后所有步与快照。
- 快照自动保存在 `.chalk-workbench/history/<工程名>/step-N.json`（Host 存档格式）；只读模式不落盘、不提供退回。

### 4.6 源码区

- 读取当前工程的 `system.chalk`；编辑区带行号槽，Tab 插入两个空格。
- 输入即校验（短暂防抖）：`/api/source/validate` 只校验不落盘。
- 诊断显示三处：行号槽标错、下方诊断列表（点击跳行）、四区对应卡片标红。
- 状态条：`校验中` / `N 处错误` / `校验通过`，有改动时加 `· 未保存`。
- **保存规则书**：仅「可写 + 有改动 + 无错误」可点；确认后服务端再校验一次并原子写回，随后重新装载规则书（对局回到初始局面，历史重置）。
- 「查询」折叠为高级入口：可写类 SQL 查询（`query.run`）并查看结果表。

## 5. 确认对话框

所有写入都要先过确认框（执行动作、退回到某步、保存规则书）。确认框用用户语言说明动作与后果；确认后请求才带确认标识提交。服务端仍是权威判定点：只读模式、缺确认、跨源请求、路径越界都被拒绝，且不触达 Host 或磁盘。

## 6. 数据与边界

| 项 | 位置 / 规则 |
|---|---|
| 规则书 | 工程目录下 `system.chalk` 与 `content.chalkc`（唯一权威源） |
| 应用数据 | 工作区根下 `.chalk-workbench/`（`recent.json`、`history/`），可随时删除 |
| 监听 | 仅 `127.0.0.1`；跨源请求返回 403 `E_WB_CROSS_ORIGIN` |
| 静态资源 | 仅 `workbench/public/` 固定文件（`/`、`/app.js`、`/styles.css`）与内置手册 `/manual.html`；无目录列举 |
| 前端约束 | 原生 JS；无外链、无 `innerHTML`、无 `eval`；写请求统一带确认 |

### 6.1 接口一览（给集成者）

| 方法 | 作用 |
|---|---|
| `GET /api/mode` | 当前模式与允许的方法列表 |
| `POST /api/invoke` | 转发 Host 只读方法；写方法需写模式 + 确认 |
| `GET /api/projects` | 示例、自建规则书、最近打开 |
| `POST /api/project/open` | 校验并打开工程，建立会话与开局快照 |
| `POST /api/project/new` | 新建规则书（仅写模式） |
| `GET /api/session` | 当前会话（工程、步、当前步） |
| `POST /api/session/execute` | 预演通过后执行动作（写模式 + 确认） |
| `POST /api/session/goto` | 退回到某一步（写模式 + 确认） |
| `POST /api/session/replay` | 对某步快照做重放校验 |
| `GET /api/source` / `POST /api/source/validate` / `POST /api/source/save` | 读取、校验、保存 `system.chalk` |

## 7. 常见错误

| 反馈 | 含义 |
|---|---|
| 当前为只读模式 | 服务以 `--readonly` 启动；写操作被拒绝 |
| 局面已在别处改变，请重新读取后再试 | 当前步数落后（另一次写入推进了局面）；重新装载后重试 |
| 已存在同名规则书 | 新建的名称在 `projects/` 下已存在 |
| 找不到规则工程 | 工程名没有匹配；先在首页或 `node src/cli.js projects` 查看 |
| 第 N 行 第 M 列 … | 源码校验诊断；按行号定位 |
| 无法连接本地规则书服务 | 服务已退出或端口变化；重启后刷新页面 |

## 8. 打包为可分发目录

本地 Web 形态没有编译/打包器；「打包」= 把运行所需最小文件集合复制到目标目录并附完整性清单：

```bash
node scripts/package-workbench.js                    # 缺省输出 dist/chalk-workbench-v0.4 并做启动冒烟
node scripts/package-workbench.js --out D:/chalk-wb  # 指定输出目录
node scripts/package-workbench.js --no-smoke --json  # 跳过冒烟 / 输出 JSON 摘要
```

- 打包内容：`workbench/**`（server.js 与前端）、`src/**`（解释器 + Host API + CLI + MCP + 应用层 `src/app/projects.js`）、`lib/**`、`examples-v0.4/**`、`examples/**`、`migrations/chalk-migrations.json`、`README.md`、`docs/WORKBENCH-MANUAL.md`，以及 `bin/` 启动脚本与 `MANIFEST.json`（逐文件 `bytes`/`sha256`、`filesDigest`）。
- 目标目录已存在且不像本脚本产物（缺 `MANIFEST.json`）会拒绝覆盖。
- 默认冒烟：真实启动打包后的 `workbench/server.js --root <包>/examples-v0.4/tictactoe --port 0`，校验 `GET /api/mode` 与 `GET /`。

## 9. 已知限制

- 源码编辑是整文件编辑，未提供条文级图形编辑器；Rider 插件（`plugins/rider-chalk/`）提供高亮与补全。
- 只读模式不保存历史，无法退回。
- 历史退回会截断之后的所有步与快照（不保留分叉）。
- 浏览器只实测 Chrome；Firefox / Safari 未测。
- 无认证、无 TLS：只监听 `127.0.0.1` 并做同源校验，不得暴露到网络。
- 规则层暂不能表达「假设走完一步后的局面」等规则（见 [08-ROADMAP.md](08-ROADMAP.md)）。

## 10. 验收与参考

| 内容 | 位置 |
|---|---|
| 交互设计 | [04-INTERACTION-DESIGN.md](04-INTERACTION-DESIGN.md) |
| 产品规格（行为规范） | [03-PRODUCT-SPECIFICATION.md](03-PRODUCT-SPECIFICATION.md) |
| 架构与接口 | [05-SYSTEM-ARCHITECTURE.md](05-SYSTEM-ARCHITECTURE.md)、[HOST-API-V1.md](HOST-API-V1.md) |
| 工作台 HTTP 套件 | `node tests/workbench/e2e.js`（37/37） |
| 任务级流程（真实浏览器） | `node tests/workbench/journey.js` |
| 结构编辑写回 | `node tests/workbench/structure-edit.js`（7/7） |
| 历史手测记录（旧界面时点） | WORKBENCH-HANDTEST.md（原链接 `WORKBENCH-HANDTEST.md` 已归档） |
