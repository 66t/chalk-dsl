# CHALK Workbench 用户手册（v0.4）

> 适用版本：CHALK 0.4（2026-12-31 内部发布；2027-01-01 起默认语言版本 0.4，见 [VERSIONING.md](VERSIONING.md) §14 与 [ADR-0029](adr/0029-product-delivery-decisions.md)）。本手册同时覆盖 0.1–0.3 的兼容用法。
> 交付形态：**本地 Web（D11=B，见 [ADR-0011](adr/0011-D11-workbench-form-factor.md)）**——`workbench/server.js` 仅监听 `127.0.0.1`，浏览器前端 `workbench/public/` 无构建、无外部资源，全部数据经同源 `POST /api/invoke` 调 Host API v1（[HOST-API-V1.md](HOST-API-V1.md)）；结构编辑另经 `/api/source*` 只写工作区内的 `.chalk` 源文件（见 §4）。
> 实测环境：Windows 10.0.19045、Node.js v24.18.0、Google Chrome（headless=new，CDP 驱动）——见 [WORKBENCH-HANDTEST.md](WORKBENCH-HANDTEST.md) 与 `screenshots/workbench-v0.1/`（0.1 时点截图）。

## 1. 它是什么，不是什么

**能做什么**

- 打开「系统文件（`.chalk`）+ 内容包（`.chalkc`，可选）」生成工作区实例，浏览对象树与对象定义、只读浏览静态表 / 存档表 / 视图。
- 运行只读查询（列类型、行数、耗时、分页、截断与结构化错误可见）。
- 命令控制台：输入参数 → 先 dry-run（可用性 / 失败目标 / 是否抽随机，**不改 revision**）→ 可写模式下弹确认对话框 → 确认后执行，展示 diff / RNG 抽取 / revision / 动作日志。
- 解释不可用命令、影响分析（下游规则/视图/操作/命令/约束/相关查询）、证明（事实/规则树，可点击跳转到定义）。
- 存档面板：查看元数据、校验、重放验证、保存快照、重新载入、迁移预览（dry-run）与执行迁移。
- 结构编辑（0.4 新增，ADR-0029 D-DEL-2）：对工作区根内既有 `.chalk` 源文件做声明结构编辑（表 / 列 / 规则 / 约束 / 命令声明）——载入源码 → 校验（语言层，不落盘）→ 写模式 + 确认后写回 `.chalk`；写回前校验失败不落盘。

**不做什么（硬边界）**

- 不直接读写 `.chalkc` 与存档文件；这些读写由 Host API 在沙箱根内完成。`.chalk` 源文件只在写模式经结构编辑面板（`/api/source/save`，需 `confirm:true` 且先经语言层校验）写回，且仅限工作区根内既有 `.chalk` 文件。
- 不提供绕过 `COMMAND` / `OPERATION EFFECTS` 直接改存档表的入口；静态表与存档表在界面上均无数据编辑控件——**结构编辑写源文件，数据写入只走 `COMMAND`**。
- 不是多用户/云端服务；无认证、无 TLS；只监听 `127.0.0.1`，不做云端协作。
- 不实现查询或规则语义（语义只在 `src/` 的 Host 侧）；结构编辑的语言层校验同样调用 `src/core/loader.js`，不在前端重写语义。

## 2. 环境要求

| 项 | 要求 | 说明 |
|---|---|---|
| Node.js | 已验证 v24.18.0 | 零第三方依赖，不需要 `npm install`、`package.json` 或 `node_modules` |
| 浏览器 | 已验证 Chrome（headless=new，1500×1200） | 前端只用原生 DOM API；Firefox / Safari 未实测（见 §8） |
| 操作系统 | 已验证 Windows 10 | 仅用 Node 内置 `http`/`fs`/`path`；Linux / macOS 未实测（见 §8） |
| 目录 | 一个「工作区根」目录 | 传给 `--root`；其中放系统文件、内容包、`saves/`、`migrations/` |

## 3. 启动与打包

### 3.1 从仓库直接启动（免安装）

在仓库根目录执行（工作区根用 0.4 示例 `examples-v0.4/tictactoe`，或 0.1 基线样例 `examples/buy-item`）：

```bash
# 只读模式（缺省）：写方法一律 403，界面写入口禁用
node workbench/server.js --root examples-v0.4/tictactoe --port 8787

# 可写模式：放行 command.execute / save.save / save.load / save.migrate（每次仍须确认对话框）
# 结构编辑写回 .chalk 同样需要 --enable-write（并逐次 confirm:true）
node workbench/server.js --root examples-v0.4/tictactoe --port 8787 --enable-write
```

看到下面两行即启动成功（`--port 0` 可让系统分配临时端口）：

```
CHALK Workbench 写模式服务已启动（写方法需 confirm:true）: http://127.0.0.1:8787
工作区根目录: <解析后的绝对路径>
```

随后用浏览器打开 `http://127.0.0.1:8787/`。

首次加载时界面默认系统文件为 `system.chalk`，并自动探测工作区根内的 `system.chalk` 与 `content.chalkc` 回填输入框（仅回填，不自动打开工作区）；7 套示例均采用 `system.chalk`。顶栏「手册」链接指向同服务内置的 `/manual.html`（面板索引、七步旅程位置、PowerShell 传参、常见错误码），不依赖外部资源。

**启动参数（`node workbench/server.js --help` 同口径）**

| 参数 | 缺省 | 含义 |
|---|---|---|
| `--root <dir>` | 当前目录 | Host 工作区沙箱根目录；所有相对路径不得逃出该目录 |
| `--port <n>` | `8787` | 监听端口；`0` 表示临时端口；仅绑定 `127.0.0.1` |
| `--enable-write` | 关 | 开启写模式：放行 4 个写方法（`command.execute` / `save.save` / `save.load` / `save.migrate`），HTTP 层仍要求 `input.confirm === true` |
| `--schema-version <n>` | `1` | Host 当前系统契约版本（`>=1` 整数，仅用于迁移链路联调；`save.migrate` 的 `toVersion` 必须等于它） |
| `--lang <id>` | 未设置（`0.4`） | 语言版本：`0.1` / `0.2` / `0.3` / `0.4`（透传 Host `lang`；缺省 0.4，亦可设 `CHALK_LANG`，0.1 需显式回退）；`0.4` 启用 `VISIBLE WHEN` / `VIEWER`（R5-2/RM-55） |
| `--visibility <file>` | 未设置 | R5 可见性策略 JSON（`{ "tables": { "表名": "归属列" } }`，相对 `--root` 解析）；非 0.4 必须与 `--viewer` 同时给出；`--lang 0.4` 时可与 `--viewer` 同时给出（叠加） |
| `--viewer <v>` | 未设置 | R5 视角（数字/字符串/布尔，`"*"` 为裁判视角）；非 0.4 与 `--visibility` 必须同时给出；`--lang 0.4` 时可单独给出作 `VISIBLE WHEN` 的 `VIEWER`/actor；固定后逐请求不可覆盖 |
| `--help` / `-h` | — | 打印用法并退出 0 |

参数非法（未知参数、端口越界、`schema-version` 非正整数、`--lang` 非支持值、`--visibility`/`--viewer` 只给其一且非 0.4、0.4 下给 `--visibility` 未给 `--viewer`、策略文件非法）会打印错误与用法并以退出码 2 结束。

**R5 可见性（宿主级固定视角）**：HTTP 接口形态不变；`createWorkbenchServer({ visibility, viewer })` 亦可编程配置（`visibility` 可为策略对象或相对 `root` 的路径；两者须同时提供，否则 reject）。启用后 `/api/invoke` 透传 Host：受约束读方法（`table.read` / `query.run` / `analyze.prove` / `objects.describe` / `save.inspect` / `save.verify` / `save.load`）按固定视角过滤；调用方在请求里另传不同 `viewer` 会被 Host 拒绝（`E_ARG_TYPE`，无数据返回）；存档/重放仍全量。另见 [HOST-API-V1 §3.5](HOST-API-V1.md) 与 [16 号设计书](0.2/16-R5-VISIBILITY-HOST.md)。

**R5-2 H2 语言可见性谓词（`--lang 0.4` / `lang: "0.4"`，RM-55）**：`createWorkbenchServer({ lang: '0.4', viewer })` 可单独给 `viewer`（不配 `visibility`），作为只读求值（actor 模式）的 `VIEWER` 标量透传到 Host 固定视角；模型表声明了 `VISIBLE WHEN` 而读接口未获得视角 → `E_ARG_MISSING`；与 `visibility` 同时设置时两层过滤叠加（AND）；逐请求 `viewer` 覆盖仍被 Host 拒绝；写/重放/存档仍为系统模式（全量）。非 `0.4` 时仅给 `viewer` 仍 reject（`viewer 需要同时提供 visibility 策略（或使用 lang 0.4 将 viewer 作 VISIBLE WHEN 的 VIEWER）`）。详见 [HOST-API-V1 §3.6](HOST-API-V1.md)、[17 号设计书](0.2/17-R5-VISIBILITY-LANG.md) 与 [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)（S-09）。

### 3.2 打包为可分发目录

D11 选型为本地 Web，**没有编译/打包器**；「打包」= 把运行所需最小文件集合复制到目标目录并附完整性清单，便于离线拷贝或压缩分发：

```bash
node scripts/package-workbench.js                      # 缺省输出 dist/chalk-workbench-v0.4 并做启动冒烟
node scripts/package-workbench.js --out D:/chalk-wb    # 指定输出目录（相对仓库根或绝对路径均可）
node scripts/package-workbench.js --no-smoke --json    # 跳过启动冒烟 / 输出 JSON 摘要
```

脚本行为与约束：

- 打包内容：`workbench/server.js`、`workbench/public/{index.html,app.js,styles.css}`、`src/**`（解释器 + Host API + CLI + MCP）、`lib/**`（L2 标准库）、`examples-v0.4/**`（0.4 示例）、`examples/**`（0.1 基线示例）、`migrations/chalk-migrations.json`、`README.md`、`docs/WORKBENCH-MANUAL.md`，以及 `bin/chalk-workbench.cmd` / `bin/chalk-workbench.sh` 启动脚本与 `MANIFEST.json`（每文件 `bytes` + `sha256`、`filesDigest`、`gitRevision`、`node`、启动命令；`version` 为 `0.4.0`）。
- 目标目录若已存在且不像本脚本产物（缺 `MANIFEST.json`）会**拒绝覆盖**；重复打包同一目录会先清空再写入。
- 默认冒烟：真实启动打包后的 `workbench/server.js --root <包>/examples-v0.4/tictactoe --port 0`，校验 `GET /api/mode`（`mode=readonly`、`writeMethods=[]`）与 `GET /`（含 `CHALK Workbench`）。
- 成功后打印 `PACK PASS files=… bytes=… out=… filesDigest=…` 与 `PACK SMOKE mode=readonly …`。

**使用打包产物**

```bat
cd D:\chalk-workbench-v0.4
bin\chalk-workbench.cmd --root examples-v0.4\tictactoe --port 8787
REM 需要写操作或结构编辑写回时追加：--enable-write
```

```sh
cd /path/to/chalk-workbench-v0.4
bin/chalk-workbench.sh --root examples-v0.4/tictactoe --port 8787
```

需要 `.zip` 时用系统自带压缩工具压缩该目录即可（无需再次构建）；接收方可按 `MANIFEST.json` 的 `filesDigest` 校验文件集合完整性。无需桌面壳、安装程序或管理员权限。

### 3.3 启动后自检

浏览器或 `curl` 访问 `GET /api/mode`（只读自描述，与 `/api/invoke` 同受同源校验约束）：

```json
{"ok":true,"mode":"readonly","enableWrite":false,"readonlyMethods":[17 项],"writeMethods":[],"apiVersion":"1.0"}
```

只读模式 `writeMethods:[]`；加 `--enable-write` 启动后 `mode:"write"`、`writeMethods` 为 4 个写方法。

### 3.4 Windows PowerShell 5.1 下的 `--args` 传参

PowerShell 5.1 向原生进程传参时会剥掉单引号字符串中的双引号：`--args '{"player":1}'` 到 Node 侧变成 `{player:1}`，触发 `--args 不是合法 JSON 对象`。两种可用写法（均已在 PowerShell 5.1 实测通过）：

```powershell
# 1) 单引号内用反斜杠转义双引号
node src/cli.js run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{\"player\":1,\"item\":1,\"quantity\":2}' --dry-run --json

# 2) 停止解析符号 --%
node src/cli.js run --% --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args "{\"player\":1,\"item\":1,\"quantity\":2}" --dry-run --json
```

两种写法传入 Node 的 `process.argv` 均为合法 JSON 对象；不改动 0.1 冻结的 `src/cli.js`（仅 require `./host/api`）。内置手册 `/manual.html` §4 同步收录此说明。

## 4. 模式与安全模型

| 层 | 只读模式（缺省） | 写模式（`--enable-write`） |
|---|---|---|
| Host 构造 | `allowWrite:false` | `allowWrite:true` |
| Workbench 白名单 | 17 个只读/会话方法放行；其余一律 403 `E_WB_READONLY` 且**不**调用 Host | 17 只读 + 4 写；未知方法仍 403 `E_WB_READONLY` |
| HTTP 层 | — | 4 个写方法要求 `input.confirm === true`，否则 403 `E_WB_CONFIRM_REQUIRED`；`confirm` 转发 Host 前剥离 |
| 前端 | 徽标「只读模式」，执行/保存/载入/迁移按钮禁用 | 徽标「可写模式（逐次确认）」，写操作必经确认对话框 |
| 写请求字段 | — | `expectedRevision`（当前 revision）+ 一次性 `requestId`；过期 → `E_STALE_REVISION`（无状态变化，不自动重试） |
| 结构编辑（`/api/source*`） | `GET /api/source` 读 `.chalk` 源码；`POST /api/source/validate` 只校验不落盘；`POST /api/source/save` 一律 403 `E_WB_READONLY` | `POST /api/source/save` 要求 `confirm === true`（否则 403 `E_WB_CONFIRM_REQUIRED`）；先经语言层校验（失败 422 且不落盘），通过后原子写回 `.chalk`；仅允许工作区根内既有 `.chalk`（越界/非 `.chalk` → 403 `E_WB_PATH`，不存在 → 404） |

其它安全约束：仅绑定 `127.0.0.1`；校验 `Origin` 同源（跨源 → 403 `E_WB_CROSS_ORIGIN`，无 CORS 响应头）；静态资源路径白名单（越界 → 403/404 `E_WB_PATH`）；请求体上限 1 MiB（超限 413 `E_WB_LIMIT`），结构编辑单源文件上限 256 KiB；源文件写回使用同目录临时文件 + rename 原子替换；结构编辑不经过 Host 写盘、不新增 Host 方法/错误码（校验失败返回既有 `E_*` 语言错误码）；前端只用 `createElement` + `textContent`（不使用任何 HTML 字符串 API）；服务不写日志文件（存档由 Host `save.*` 写、源文件仅由 `/api/source/save` 写，均在沙箱根内）。

**结构编辑接口（0.4 新增，`/api/source*`，同源校验）**

| 方法/路径 | 请求 | 成功响应 | 说明 |
|---|---|---|---|
| `GET /api/source?path=<rel>` | 相对路径（仅 `.chalk`） | `{ok:true, path, source, bytes, sha256}` | 只读；越界/非 `.chalk` → 403 `E_WB_PATH` |
| `POST /api/source/validate` | `{path, source}` | `{ok, valid, code?, message?, diagnostics, summary, path, bytes, written:false}` | 语言层校验（`src/core/loader.js`，当前语言版本），不落盘；源码非法仍返回 200 + `ok:false` + 既有 `E_*` 码与诊断 |
| `POST /api/source/save` | `{path, source, confirm:true}` | `{ok:true, valid:true, written:true, path, bytes, sha256, summary}` | 仅写模式；先校验后原子写回；校验失败 422 + `written:false`，文件不变 |

> 边界提示：同机其他进程仍可直接访问该本地端口（ADR-0011 已登记）；本服务面向本机单用户使用，不适合暴露到不可信网络。

## 5. 界面导览

顶栏：`CHALK Workbench` 标题、模式徽标（`data-testid="mode-badge"`）、`revision` 徽标（`rev-badge`）、当前工作区状态。

| 区 | 面板 | 主要控件 / 说明 |
|---|---|---|
| 1 | 工作区 | 系统文件、内容包、校验、打开工作区、刷新列表；已打开工作区卡片（含 revision、模块、关闭按钮） |
| 2 | 对象树 | 按类别分组（类型/枚举/静态表/存档表/规则/视图/约束/操作/命令）；过滤框回车过滤；点击对象在「对象详情」显示定义、列、键、定义位置 |
| — | 对象详情 | 显示 `objects.describe` 结果；`kind:name` 链接可互相跳转 |
| — | 只读表格浏览 | 选择 表 / 存档表 / 视图，设置每页行数，上一页/下一页；表格只读，无编辑控件 |
| 3 | 查询编辑器 | SQL 文本域、运行查询、下一页、每页行数；结果网格显示列类型、行数、耗时、revision、是否截断；错误以结构化错误框显示（错误码 + 阶段 + 诊断 + 行列） |
| 4 | 命令控制台 | 命令下拉、按参数类型生成的表单（`cmd-arg-<参数名>`）、检查可用性（dry-run）、执行（需确认）；dry-run 结果、diff（按表分组 added/removed/changed）、RNG 抽取、动作日志（最新一条） |
| 5 | 解释 / 影响 / 证明 | 不可用解释（首个失败目标）、影响分析（直接/传递受影响、规则/视图/操作/命令/上游/约束/相关查询，可点击跳转）、证明关系 + 元组 → 证明树（事实/规则节点可点击跳转） |
| 6 | 存档面板 | 存档路径、刷新存档列表、查看元数据、校验存档、重放验证、迁移预览（dryRun）、执行迁移（需确认）、保存快照（需确认）、载入存档（需确认） |
| 7 | 结构编辑（`.chalk` 源文件） | 源文件路径（`source-path`）、载入源码（`btn-source-load`）、源码文本域（`source-input`）、校验源码（`btn-source-validate`）、保存到 `.chalk`（`btn-source-save`，需确认）、诊断与结果（`source-result`）；写回仅写模式可用 |
| — | 确认对话框 | `data-testid="confirm-dialog"`：标题、摘要（命令/操作/参数/绑定/expectedRevision/新 revision 等）、确认/取消 |

## 6. 七步旅程操作指南（示例：`examples/buy-item`）

> 本节沿用 0.1 基线样例 `examples/buy-item`（默认语言 0.4 下同样可装载：`0.4 ⊇ 0.3 ⊇ 0.2 ⊇ 0.1`）。0.4 示例可用 `examples-v0.4/tictactoe` 或 `examples-v0.4/minesweeper` 替换 `--root` 与界面中的系统文件 / 内容包路径。

前置：用 `--enable-write --schema-version 2` 启动（第 4、5、7 步需要写能力与迁移目标版本 2），工作区根指向 `examples/buy-item` 的副本（如需保存快照/迁移，需可写目录，并准备 `saves/` 与 `migrations/chalk-migrations.json`，见 §6.8）。

打开浏览器后：

1. **打开工作区并浏览对象树/只读表格**（截图 `screenshots/workbench-v0.1/01-workspace-objects.png`）
   - 「1. 工作区」：系统文件默认 `system.chalk`、内容包自动探测为 `content.chalkc`，点「打开工作区」。
   - 预期：顶栏徽标为「可写模式（逐次确认）」（只读启动时为「只读模式」）、`revision 0`；状态显示 `已打开工作区 ws_1（revision 0）`；对象树含 静态表 `Item`、存档表 `Player` / `Inventory`、规则 `Owned`、约束 `NonNegativeGold` / `NonNegativeQuantity`、操作 `BuyItem`、命令 `buy`。
   - 点击对象树中的 `Item`：对象详情显示 `存储 static`、列 `id/name/price`、键 `id`、定义位置 `system.chalk 行 4 列 1`。
   - 「只读表格浏览」选 `table · Item` → 读取：2 行 `1 Potion 10`、`2 Sword 100`；对象树与表格区域没有任何 `input/textarea/contenteditable` 编辑控件（只读）。

2. **运行查询**（截图 `screenshots/workbench-v0.1/02-query.png`）
   - 输入 `SELECT p.id AS id, p.gold AS gold FROM Player AS p ORDER BY id ASC` → 运行查询：`1 行（总计 1） 耗时 0 ms revision 0`，结果为 `1 50`（列类型 `id:Int`、`gold:Int`）。
   - 分页：把「每页」设为 1，输入 `SELECT id, name FROM Item ORDER BY id ASC` → 第 1 页 `Potion`，「下一页」可用；点下一页得到 `Sword`（`1 行（总计 2）`）。
   - 错误：输入 `SELECT id FROM Player LIMIT 1`（无 `ORDER BY` 的 `LIMIT`）→ 返回结构化错误 `E_SEM_LIMIT_ORDER`「LIMIT 必须与 ORDER BY 同时出现」，带阶段 `query`、诊断位置 `行 1 · 列 1`。

3. **命令 dry-run 不可用**（截图 `screenshots/workbench-v0.1/03-dryrun-unavailable.png`）
   - 「4. 命令控制台」选择 `buy`，表单出现 `player`、`item`、`quantity` 三个参数。
   - 填 `player=1, item=1, quantity=6` → 「检查可用性」：不可用，失败目标 `gold >= (price * quantity)`（50 < 60），`failedStage: requires`，`revision` 仍为 0。
   - 填 `quantity=0` → 「检查可用性」：不可用，失败目标 `quantity > 0`，`revision` 仍为 0。

4. **合法参数：确认后执行**（截图 `04-confirm-dialog.png`、`05-executed-diff.png`）
   - 填 `player=1, item=1, quantity=2` → 「检查可用性」：`可用性检查：可用`（`wouldDrawRng: false`，revision 未变化）。
   - 点「执行（需确认）」→ 弹出确认对话框「确认执行命令 buy」，摘要含 `expectedRevision=0`、成功后 revision 1、参数与 dry-run 绑定 → 点「确认」。
   - 预期：`执行成功：revision 0 → 1`；diff 区域显示 `表 Inventory：added 1 / removed 0 / changed 0  + [1,1,2]` 与 `表 Player：added 0 / removed 0 / changed 1  ~ key [1] · gold: 50 → 30`；`RNG 抽取（0）`「本次未消耗随机数」；动作日志显示 command `buy`、operation `BuyItem`、args、`status committed`、`revision 0 → 1`、`rngDraws 0`。

5. **旧 revision 被拒**
   - 说明：界面每次执行后会把本地 revision 更新为最新值，单标签页内不会自然产生过期 revision。手测以同一页面内同源 `POST /api/invoke` 模拟「另一个客户端仍持有 `expectedRevision: 0`」：
     - 请求：`command.execute`，`command: "buy"`、`args: {player:1,item:2,quantity:1}`、`expectedRevision: 0`、`requestId` 唯一、`confirm: true`。
     - 预期：`ok:false, code:"E_STALE_REVISION", data:{expectedRevision:0,currentRevision:1}`；随后只读查询确认 `Player` 仍 `[[1,30]]`、`Inventory` 仍 `[[1,2]]`、`revision` 仍 1（**无状态变化**）。
   - 浏览器点击级双击/双标签并发不在 MVP 支持范围（E2E `tests/workbench/e2e.js` G 段覆盖 HTTP 级过期 revision）。

6. **解释 / 影响 / 证明**（截图 `06-explain-impact-prove.png`）
   - 把命令参数改回 `quantity=6`，点「不可用解释」：显示「首个失败目标：`gold >= (price * quantity)`」，`available false`、`failedStage requires`。
   - 「影响目标」填 `Player` → 「影响分析」：列出受影响操作 `operation:BuyItem`、受影响命令 `command:buy`、受影响约束 `constraint:NonNegativeGold`（及 constrained 关联等）；点击任一 `kind:name` 链接，右侧「对象详情」跳转到该对象定义。
   - 「证明关系」填 `Owned`、「元组」填 `1, 1, 2` → 「证明」：`proven=true · 节点 2`，显示规则节点 `R0：Owned [1,1,2] · system.chalk:23:1 · 绑定 {"player":1,"item":1,"quantity":2}` 与事实节点 `Inventory [1,1,2]（save-table） · system.chalk:16:1`（节点文字可点击跳转）。

7. **存档：保存 → 校验 → 重放 → 重新载入 → 迁移**（截图 `07-save-verify-replay.png`、`08-migrate.png`）
   - 存档路径保持 `saves/wb.save.json` → 「保存快照（需确认）」→ 确认：`已保存：saves/wb.save.json（checksum fnv1a:…）`；文件落盘 681 字节。
   - 「校验存档」→ `存档校验通过（checksum / 契约 / 不变量）`（`valid` / `checksumOk` / `contractOk` / `invariantsOk` 均 true）。
   - 「重放验证」→ `重放一致：1 步全部匹配（verified 全 true）`（`steps` / `rng` / `revision` / `actionLog` / `factsPerStep` 均通过）。
   - 「载入存档（需确认）」→ 确认：`已载入：saves/wb.save.json（实例 inst_2，revision 1）`（替换当前实例，revision 回到存档内 revision）。
   - 迁移旧档：存档路径改 `saves/old-v1.save.json`（schemaVersion=1）、迁移目标版本 `2` → 「迁移预览（dryRun）」：`迁移预览完成（dry-run，未改动原档）：1 → 2`；「执行迁移（需确认）」→ 确认：`迁移完成：1 → 2（checksum fnv1a:…）`；再点「校验存档」→ `存档校验通过`。

   迁移说明：`save.migrate` 的 `toVersion` 必须等于服务端的 `--schema-version`；服务缺省为 1，要执行 1→2 迁移须用 `--schema-version 2` 启动，且工作区根内需有 `migrations/chalk-migrations.json`（格式见 `docs/HOST-API-V1.md` 与 `tests/workbench/e2e.js` 的 `MIGRATION_SPEC`）。`old-v1.save.json` 可用旧版 Host（缺省 schemaVersion=1）保存一个快照得到，或直接拷贝 `tests/workbench/e2e.js` 的做法改编 `schemaVersion=1` 并重算 `checksum`。迁移不重写历史动作日志；被迁移改写的旧档做 `save.replay` 可能如实报告 `E_SAVE_REPLAY_MISMATCH`（非缺陷，规范已登记）。

### 6.8 手测/联调夹具

- `saves/` 目录：用于保存快照（沙箱根内相对路径）。
- `migrations/chalk-migrations.json`：迁移规格。示例 `buy-item` 的最小规格（仅升版本号，不改列）：
  ```json
  { "format": "chalk-migrations", "version": 1,
    "schemas": {
      "1": { "Player": ["id","level","gold"], "Inventory": ["player_id","item_id","quantity"] },
      "2": { "Player": ["id","level","gold"], "Inventory": ["player_id","item_id","quantity"] } },
    "migrations": [ { "from": 1, "to": 2, "description": "schema bump 1 -> 2", "ops": [] } ] }
  ```

6. **结构编辑写回 `.chalk`（0.4 新增）**
   - 「7. 结构编辑」源文件填 `system.chalk` → 「载入源码」：文本域显示当前 `.chalk` 源码（只读服务亦可载入与校验）。
   - 修改声明结构（例如在静态表增加一列或在末尾追加 `TABLE Extra { KEY(id) id Int, label String };`）→ 「校验源码」：显示 `valid=true` 与摘要（不落盘）；若引入语法/语义错误，校验返回 `ok:false` + 既有 `E_*` 错误码与诊断位置。
   - 写模式下点「保存到 `.chalk`（需确认）」→ 确认对话框 → 确认：先语言层校验，通过后写回并由服务返回新 `sha256`；失败则提示「文件未改动」。写回后已打开的工作区需重新打开（`workspace.open`）以装载新模型；数据表内容仍只能经命令修改。

## 7. 常见错误与排查

| 现象 | 错误码 | 原因与处理 |
|---|---|---|
| 写按钮禁用/点了提示只读 | — | 服务以只读启动；需要写操作请加 `--enable-write` 重启 |
| 直接调写 API 返回 403 | `E_WB_READONLY` | 只读模式白名单外方法一律拒绝（不调用 Host）；确认服务模式与 `GET /api/mode` |
| 写 API 返回 403 | `E_WB_CONFIRM_REQUIRED` | 写模式要求请求体 `input.confirm === true`（界面会经确认对话框自动附加） |
| 浏览器返回 403 | `E_WB_CROSS_ORIGIN` | 跨源访问被拒；请用 `http://127.0.0.1:<port>/` 打开页面，不要从其他站点/其他 Origin 调用 |
| 执行返回 `E_STALE_REVISION` | `E_STALE_REVISION` | 本地 revision 落后（别处已推进）；界面会提示「刷新工作区后重新检查再执行」，不会自动重试 |
| 执行命令失败并回滚 | `E_EFFECT_KEY_EXISTS` / `E_INVARIANT` 等 | 如背包已有同一物品键、不变量被违反；整事务回滚、revision 不变，diff 区域显示错误框 |
| 查询报错 | `E_SEM_LIMIT_ORDER` 等 | 错误框显示错误码、阶段、诊断与行列；按提示修改查询（如 `LIMIT` 必须配 `ORDER BY`） |
| 打开工作区报文件不存在 | `E_ARG_MISSING` | 系统文件默认 `system.chalk`；若工作区根的文件名不同，请改成根内真实相对路径 |
| 迁移预览报规格缺失 | `E_MIGRATION_FORMAT` | 工作区根缺少 `migrations/chalk-migrations.json` 或格式非法 |
| 迁移失败 | `E_MIGRATION_VERSION` 等 | `toVersion` 不等于服务端 `--schema-version`，或迁移链缺口；原档字节保持不变 |
| 启动失败 | 退出码 2/1 | 参数非法看 stderr；端口被占用换 `--port`；目录不存在检查 `--root` |
| 页面显示「无法连接本地 Workbench 服务」 | `E_WB_NETWORK` | 服务已退出或端口变化；重启后刷新 |

## 8. 已知限制（Workbench，v0.4）

1. **非桌面安装包**：按 D11=B 交付为本地 Web；无 `.exe/.msi/.dmg` 安装器、无托盘、无自动更新；「打包」为目录 + `MANIFEST.json` + 启动脚本。
2. **浏览器兼容未全测**：仅 Chrome（headless=new，1500×1200）实测；Firefox / Safari 与移动端未测试。
3. **操作系统未全测**：仅 Windows 10 实测；Linux / macOS 未实测（代码仅用 Node 内置模块与相对路径，但未实跑）。
4. **浏览器点击级自动化仅覆盖首次打开冒烟**：E2E 为 HTTP 级（`tests/workbench/e2e.js`，37 项）+ 静态 DOM 契约（F-6 新增断言 folded into A04，保持 0.1 冻结 37/37 口径）；F-6 新增 `node tests/workbench/first-open-smoke.js`（Chrome headless + CDP，12 项断言，使用真实 `examples/buy-item`，默认 `system.chalk` → 打开工作区 → 对象树 → 表格读取 → 手册页），因依赖本机 Chrome/Edge 不并入 `run-all` 的 0.1 冻结 20 项口径；R5-5 七步手测脚本仍未入库。
5. **界面无法自然构造单页过期 revision**：单标签页执行后本地 revision 即时更新；过期 revision 的界面级验证需多客户端，本版用 API 级模拟 + HTTP E2E 覆盖。
6. **结构编辑粒度与数据只读**：结构编辑只作用于工作区根内既有 `.chalk` 源文件（文本级编辑，无 AST 表单、无撤销栈、不新建/删除文件），写回需写模式 + 确认且先经语言层校验；静态表与存档表的数据仍只读，数据写操作只能经命令/存档/迁移入口，且不可撤销（除重新载入快照）。结构写回后当前工作区会话不热重载，需重新打开工作区。
7. **无语法高亮/自动补全/虚拟滚动**：查询编辑器是纯文本域（`spellcheck=false`）；大结果集靠分页（`table.read` / `query.run` 缺省每页 50/100）。
8. **无工作区目录选择器**：路径相对 `--root` 手工输入（ADR-0011 已登记浏览器目录选择器局限）。
9. **无认证/无 TLS**：仅监听 `127.0.0.1` + 同源校验；不防同机其他进程访问端口，不得暴露到网络。
10. **迁移需服务端配合**：`--schema-version` 缺省 1，跨版本迁移须显式指定；被迁移改写的旧档重放可能如实报 `E_SAVE_REPLAY_MISMATCH`。
11. **MCP/Save 面板的 CLI 跨进程分页**：CLI 每次调用为独立进程，旧游标跨进程复用会 `E_HOST_STALE_CURSOR`（见 HOST-API-V1）；Workbench/MCP 长驻会话不受影响。
12. **不提供主题/国际化/多语言**：界面只有 zh-CN 文案；无暗色/亮色切换（仅随系统/浏览器样式）。

## 9. 证据与验收对应

| 证据 | 位置 | 覆盖 |
|---|---|---|
| 手测记录（§6.6 七步，真实 Chrome） | [WORKBENCH-HANDTEST.md](WORKBENCH-HANDTEST.md) | 26 项检查 + 8 张截图 `screenshots/workbench-v0.1/` |
| Workbench E2E（HTTP 级 + DOM 契约 + 写模式七步 G01–G10 + F-6 首次打开默认/手册 A04） | `node tests/workbench/e2e.js` | `WORKBENCH-E2E total=37 passed=37 failed=0` |
| 浏览器级首次打开冒烟（Chrome headless + CDP） | `node tests/workbench/first-open-smoke.js` | `FIRST-OPEN-SMOKE PASS checks=12 failed=0` |
| 三端一致性 | `node tests/consistency/run.js` | `CONSISTENCY total=18 passed=18 failed=0` |
| 全量回归 | `node scripts/run-all.js` | 15 套件 `FULL-REGRESSION PASS` |
| 打包冒烟 | `node scripts/package-workbench.js` | `PACK PASS` + `PACK SMOKE mode=readonly` |
| 结构编辑写回（0.4 新增，新增时点） | `node tests/workbench/structure-edit.js` | `WORKBENCH-STRUCTURE-EDIT total=7 passed=7 failed=0`（只读/写模式、确认门、语言层校验、非法源码不落盘、路径越界、跨源、前端契约） |
