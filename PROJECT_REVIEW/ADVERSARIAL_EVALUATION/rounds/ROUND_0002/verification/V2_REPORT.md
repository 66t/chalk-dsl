# ROUND_0002 · V2 独立复核报告（A3 存档版本 / D4 Workbench 首次打开）

> 角色：V2 实验执行者（独立验证）
> 日期：2026-12-28
> 复核对象：`rounds/ROUND_0002/roles/A3.json`、`roles/D4.json` 中的指定主张
> 仓库：`master @ e977aab`；`git diff --name-only 1af3a40..HEAD -- src workbench tests examples docs/spec docs/WORKBENCH-MANUAL.md docs/HOST-API-V1.md` 输出为空（本轮实际行为与被评估基线 1af3a40 的源文件一致；e977aab 只新增 ROUND_0002 文档）
> 环境：Windows；Node.js **v22.14.0**
> 只读边界：除本报告外未修改仓库；全部实验在系统临时目录 `C:\Users\pc\AppData\Local\Temp\v2-round2-verify-ef90f517` 进行。写报告前 `git status --porcelain` 为空。

## 结论速览

| 被复核主张 | 结论 |
|---|---|
| A3：升 `systemVersion` 后旧存档被拒；`save.migrate` 只迁 `schemaVersion`，迁移链不能处理 `systemVersion` | **confirmed**（行为真实；连 0 步 noop 迁移也被拒） |
| A3：把上述定性为“实现缺陷” | **refuted**（行为符合现行规范，是按设计的 fail-closed；真实缺口是没有版本字段迁移路径与内容摘要，规范已将其列为 0.2 backlog） |
| A3：`languageVersion` 写死 `0.9-r1`；不等即 `E_SAVE_FORMAT`；迁移链不改写它 | **confirmed**（行为真实；同样是显式设计，不是实现缺陷） |
| D4：Workbench 默认系统文件为 `main.chalk` | **confirmed** |
| D4：7 套示例全部为 `system.chalk` | **confirmed** |
| D4：Workbench E2E 夹具自建 `main.chalk` | **confirmed** |
| D4：夹具“恰好掩盖了”首次打开问题 | **unverified**（意图无法核验）；但“E2E 不覆盖 `input-system` 默认值，37/37 与首次打开失败可并存”作为覆盖缺口 **confirmed** |
| D4：按默认值打开示例会失败 | **confirmed（HTTP/代码路径级）**；**browser 级 unverified** |

---

## 1. 任务 A：A3 存档版本

### 1.1 A3-Claim-1（systemVersion 升版与旧档）

**原始主张（摘录）**

> “规范要求改规则/静态表必须提升 systemVersion，但 save.migrate 只迁 schemaVersion、终点仍按当前 systemVersion 校验；升版则旧档（连 noop 迁移）被拒，不升版则旧档照常加载、新规则可能静默套在旧档上。”

**复核方法 / 命令**

```powershell
$T = 'C:\Users\pc\AppData\Local\Temp\v2-round2-verify-ef90f517'
# 1) 复制示例到隔离临时目录（不碰仓库 examples/）
Copy-Item -LiteralPath 'E:\秘契资料\研究课题\[引擎]DRPG\examples\buy-item' -Destination "$T\work" -Recurse
# 2) 在 systemVersion=1.0 / schemaVersion=1 下产生合法存档（buy(player=1,item=1,quantity=2)，revision 1）
node "$T\setup-save.js"
# 3) 逐路径核验 validateSave / workspace.open / save.verify / save.migrate
node "$T\a3-checks.js"
node "$T\noop-check.js"
```

脚本要点：`setup-save.js` 用 `createHost({rootDir: "$T/work", allowWrite: true, schemaVersion: 1})`，`workspace.open` 传 `systemVersion: '1.0'`，执行 `buy` 后 `save.save` 到 `saves/v1.save.json`。`a3-checks.js` 分别建 schemaVersion=1/2、systemVersion=1.0/2.0 的 Host，打开同一工作区副本，调用 `validateSave`、`workspace.open`（带/不带 `savePath`）、`save.verify`、`save.migrate`（dryRun 与执行），并记录失败前后存档文件 sha256。迁移规格在临时目录 `work/migrations/chalk-migrations.json`，内容为 schemas 1/2 相同、`migrations:[{from:1,to:2,ops:[]}]`。

**基线存档真实输出（节选）**

```text
OPEN {"ok":true,"code":null,"message":null,"system":{"systemVersion":"1.0","languageVersion":"0.9-r1"},"schemaVersion":1}
EXECUTE {"ok":true,"code":null,"message":null,"revisionAfter":1}
SAVE {"ok":true,"code":null,"message":null,"data":{"saveId":"saves/v1.save.json","savePath":"saves/v1.save.json","checksum":"fnv1a:f626dbda","revision":1,"formatVersion":1}}
SAVED_HEADER {"format":"chalk-save","formatVersion":1,"schemaVersion":1,"systemVersion":"1.0","languageVersion":"0.9-r1","contentPack":{"name":"buy-item","version":1},"revision":1,"actionLogCount":1,"tables":{"Inventory":[[1,1,2]],"Player":[[1,1,30]]}}
```

**各路径真实返回（第二次运行，迁移规格已为无 BOM UTF-8；见 §5 过程异常）**

| # | 验证路径 | 真实返回 |
|---|---|---|
| 1 | 直接 `validateSave(model_sv1, save, {systemVersion:'1.0', schemaVersion:1})` | `{"ok":true}` |
| 2 | 直接 `validateSave(model_sv2, save, {systemVersion:'2.0', schemaVersion:1})` | `ok:false, code=E_SAVE_CONTRACT, message="存档 systemVersion=1.0 与当前系统 2.0 不兼容"` |
| 3 | `workspace.open`（host schemaVersion=1，`systemVersion:'2.0'`，带 `savePath:'saves/v1.save.json'`） | `ok:false, code=E_SAVE_CONTRACT`，`phase:"load"`，同上 message |
| 4 | 先以 `systemVersion:'2.0'` 打开空工作区，再 `save.verify` 旧档 | 信封 `ok:true`；`data.valid:false, checksumOk:true, contractOk:false, invariantsOk:false`；diagnostics=`E_SAVE_CONTRACT`（同上 message） |
| 5 | `save.migrate`（host schemaVersion=2，`systemVersion:'2.0'`，旧档 schemaVersion=1，`toVersion:2`，dryRun 与执行各一次） | 两次均 `ok:false, code=E_SAVE_CONTRACT`（同上 message）；文件 sha256 失败前后同为 `0e14aea2…7185b`，未写盘 |
| 6 | 真正 0 步 noop：`save.migrate`（host schemaVersion=1，`toVersion:1`，`migrations` 路径不进入） | `systemVersion:'2.0'` → `E_SAVE_CONTRACT`；`systemVersion:'1.0'` → `ok:true, data:{fromVersion:1,toVersion:1,steps:[],result:"dry-run"}` |
| 7 | 仅 schemaVersion 升版（host schemaVersion=2，`systemVersion:'1.0'`）：`workspace.open` 旧档 | `ok:false, code=E_MIGRATION_REQUIRED, message="存档 schemaVersion=1 与当前系统契约版本 2 不一致，需先迁移"`；`save.verify` → `valid:false`，diagnostics=`E_MIGRATION_REQUIRED` |
| 8 | 仅 schemaVersion 升版：`save.migrate` 旧档副本 `toVersion:2` | dryRun：`ok:true, result:"dry-run", steps:[1→2]`；执行：`ok:true, result:"migrated"`。迁后头：`schemaVersion:2, systemVersion:"1.0", languageVersion:"0.9-r1"`；`save.verify` → `valid:true`；`workspace.open` 迁后档 → `ok:true, revision:1` |
| 9 | “不升版静默路径”：把临时 `system.chalk` 的 `Owned` 规则由 `quantity > 0` 改为 `quantity > 100`，仍以 `systemVersion:'1.0'` 加载旧档 | 打开 `ok:true`；`SELECT … FROM Owned` 由基线 `[[1,1,2]]` 变为 `[]`（新规则语义已套在旧档状态上） |
| 10 | 同一改规则模型改用 `systemVersion:'2.0'` 加载旧档 | `ok:false, code=E_SAVE_CONTRACT`（同上 message） |

**结论**

- **confirmed**：A3 描述的行为真实成立。`save.migrate` 只推进 `schemaVersion`；升 `systemVersion` 后旧档在 `workspace.open`/`save.verify`/`save.migrate`（含 0 步 noop）均被 `E_SAVE_CONTRACT` 拒绝；不升版时旧档可被加载，新规则会静默作用于旧档状态。
- **refuted（仅针对“实现缺陷”的定性）**：这不是偏离规范的实现缺陷，而是规范明确选择的 fail-closed 行为：
  - `docs/spec/CHALK-SPEC-v0.1.md:242`（SAVE-02 固定校验顺序）、`:256-258`（§14.1 只记录身份字段、修改规则须提升 `systemVersion`、`modelDigest` 列入 v0.2 backlog）。
  - `docs/spec/CHALK-R4-SUBSET.md:60,63,117`（`systemVersion` 匹配检查；迁移保持 `systemVersion`/`languageVersion` 不变，只更新 `schemaVersion`）。
  - `src/persist/save.js:222-225`（硬校验）；`src/persist/migrate.js:310`（只写 `doc.schemaVersion`）、`:324`（终点 `validateSave(model, doc, {schemaVersion: toVersion})`，未传 `systemVersion`，因此按当前模型 systemVersion 终检）。
  - “升版后旧档无迁移入口”是现行实现的真实**能力缺口 / 版本契约未决**，不是代码与规范不一致；A3 将其称为“死结”在行为层面成立，应归为需拍板的设计缺口（其 `next_action` 提到的 D9 类决策），而非 bug。
- **confirmed（补充）**：`systemVersion` 确为调用方标签而非内容摘要。`src/host/api.js:604` 直接取 `input.systemVersion || '1.0'`；本轮同一未改动模型以 `systemVersion:'2.0'` 打开成功（`OPEN_sv2_fresh → ok:true, system.systemVersion:"2.0"`）。无 digest 绑定亦为规范 self-declared backlog（SAVE §14.1）。

**证据限制**

- 只测 `examples/buy-item`、一次买 2 个物品、seed 20261228、revision 1；未覆盖其它示例、多步存档、静态表/内容包变更的 `systemVersion` 路径。
- 迁移链只测 schemaVersion 1→2 与 1→1；未测更长链路或含 ops 的结构迁移。
- 所有 `systemVersion` 传递均走 Host API `workspace.open` 入参（CLI 帮助中没有 `--system-version`，本轮未通过 CLI 设置该标签）。

---

### 1.2 A3-Claim-2（languageVersion）

**原始主张（摘录）**

> “存档的语言版本被写死为 0.9-r1……languageVersion 不相等即 E_SAVE_FORMAT 硬拒，迁移链无权改写它，所以语言语义一升版，0.1 存档就没有迁移入口。”

**复核方法 / 命令**

在临时目录把基线存档复制为 `saves/v1-lang.save.json`，把 `languageVersion` 改为 `0.10-r2`，用 `src/core/canonical.js` 的 `checksumOf` 重算 checksum（得到 `fnv1a:7b93b24f`）以排除“校验和不匹配”干扰，然后运行 `node "$T\a3-checks.js"` 中的语言版本路径。同一脚本另确认成功迁移后 `languageVersion` 未被改写。

**真实输出（节选）**

```text
LANG_VARIANT_HEADER {"schemaVersion":1,"systemVersion":"1.0","languageVersion":"0.10-r2","checksum":"fnv1a:7b93b24f"}
VALIDATE_lang {"ok":false,"code":"E_SAVE_FORMAT","message":"不支持的 languageVersion: 0.10-r2","phase":"save"}
ENVELOPE_lang {"ok":false,"code":"E_SAVE_FORMAT","message":"不支持的 languageVersion: 0.10-r2"}
OPEN_lang_save {"ok":false,"code":"E_SAVE_FORMAT","message":"不支持的 languageVersion: 0.10-r2",...,"phase":"load"}
VERIFY_lang {"ok":true,"data":{"saveId":"saves/v1-lang.save.json","valid":false,"checksumOk":true,"contractOk":false,"invariantsOk":false,"diagnostics":[{"severity":"error","code":"E_SAVE_FORMAT","message":"不支持的 languageVersion: 0.10-r2","phase":"save"}]}}
MIGRATE_lang_dry {"ok":false,"code":"E_SAVE_FORMAT","message":"不支持的 languageVersion: 0.10-r2",...}
MIGRATE_lang_run {"ok":false,"code":"E_SAVE_FORMAT","message":"不支持的 languageVersion: 0.10-r2",...}
MIGRATE_lang_file_unchanged {"before":"505e270a…5655dc77","after":"505e270a…5655dc77","unchanged":true}
```

- `save.migrate` 测试条件：host `schemaVersion:2`、`systemVersion:'1.0'`、`toVersion:2`、dryRun 与实际执行各一次；两者均在 `validateSaveEnvelope` 阶段被 `E_SAVE_FORMAT` 拒绝，文件未变（同一运行中 `v1-lang.save.json` sha256 前后一致）。

**结论**

- **confirmed**：`LANGUAGE_VERSION='0.9-r1'`（`src/persist/save.js:9`）；不等即 `E_SAVE_FORMAT`（`:192`）；迁移链确实不改写它，且迁移前信封校验就会拒绝（`src/persist/migrate.js:258`）。
- 迁移成功后语言版本仍为 `0.9-r1`（见 Claim-1 第 8 步迁后头与 `docs/spec/CHALK-R4-SUBSET.md:117` 的“保持不变”）。
- **实现缺陷定性：refuted / 应归为设计边界**：该常量被明确设计为不随产品/API 版本走——`docs/HOST-API-V1.md:20` 写明“`languageVersion` 与存档保持 `'0.9-r1'`：语言语义版本不随 API 版本变化（R4 迁移链再议）”；`docs/VERSIONING.md:15,17` 明确 `languageVersion: 0.9-r1` 是存档契约字段、不是产品版本，产品版本是 0.1。也就是说“语言语义一升版、0.1 存档无迁移入口”的后果为真，但它是当前被显式声明、留待再议的版本策略，不是代码实现错误。

**证据限制**

- 仅改动 `languageVersion` 字段并用当前 `checksumOf` 重算；未尝试构造其它语言版本的真实存档或修改 `LANGUAGE_VERSION` 源码（只读约束）。
- 未覆盖 `formatVersion` 变体（不在本轮要求内）。

---

## 2. 任务 B：D4 Workbench 首次打开

**原始主张（摘录）**

> “首次打开示例就会失败：Workbench 系统文件默认值是 main.chalk，而仓库随附 7 套示例（含手册使用的 examples/buy-item）全部叫 system.chalk；Workbench E2E 夹具自建 main.chalk，恰好掩盖了这一点。”

**复核方法 / 命令**

1. 列示例目录及 `.chalk` 文件：
   ```powershell
   Set-Location -LiteralPath 'E:\秘契资料\研究课题\[引擎]DRPG'
   Get-ChildItem -LiteralPath examples -Directory | ForEach-Object { $n=$_.Name; $sys=@(Get-ChildItem -LiteralPath $_.FullName -Filter *.chalk -File | ForEach-Object Name); "{0}: {1}" -f $n, ($sys -join ',') }
   ```
2. 读 `workbench/public/index.html` 默认值、`workbench/public/app.js` 的取输入逻辑、`tests/workbench/e2e.js` 夹具与调用点。
3. 只读启动 Workbench（临时根 = 示例副本）做 HTTP 级检查：`node "$T\workbench-check.js"`。脚本用 `createWorkbenchServer({root: "$T/work", port: 0})`（**只读模式**，不写模式），`GET /` 取 `input-system` 默认值，`GET /api/mode`，再以默认 `main.chalk` 和实际 `system.chalk` 各发一次 `POST /api/invoke` 的 `workspace.open`。

**真实输出 / 文件证据**

示例清单：

```text
battle: system.chalk
buy-item: system.chalk
card: system.chalk
dnd: system.chalk
mud: system.chalk
pokemon: system.chalk
quest: system.chalk
```

默认值与读取路径：

- `workbench/public/index.html:25`：`<input id="input-system" type="text" value="main.chalk" ...>`。
- `workbench/public/app.js:513-519`：`readWorkspaceInput()` 直接取 `$('input-system').value.trim()` 作为 `systemPaths[0]`，无 `system.chalk` 自动探测/回退。
- HTTP 级真实输出：

```text
HTTP_INDEX status=200 defaultSystem=main.chalk
HTTP_MODE status=200 {"ok":true,"mode":"readonly","enableWrite":false,"readonlyMethods":[...],"writeMethods":[],"apiVersion":"1.0"}
HTTP_OPEN_main status=200 ok=false code=E_ARG_MISSING message=文件不存在: main.chalk
HTTP_OPEN_system status=200 ok=true code=null system={"systemVersion":"1.0","languageVersion":"0.9-r1"} revision=0
```

E2E 夹具与覆盖缺口：

- `tests/workbench/e2e.js:45-46`：`FIXTURE_FILES` 以 `'main.chalk'` 为系统文件名；`:79-83` 写入临时夹具目录。
- `tests/workbench/e2e.js:345-360`（B01/B02）与 `:876`（G 段）显式以 `systemPaths: ['main.chalk']` 调用 Host/Workbench API。
- `tests/workbench/e2e.js` 中不存在对 `input-system` 或默认值的断言（对 `tests/workbench/e2e.js` 检索 `input-system` 无命中）；该套件是 HTTP 级，不驱动浏览器 DOM。因此“夹具用了 main.chalk”这件事与“页面默认值是否可用”之间没有测试连接：即使默认值错，37/37 仍可通过。
- 文档已登记该默认占位问题：`docs/WORKBENCH-MANUAL.md:147`（“界面默认占位 `main.chalk` 需按实际文件名修改”）、`:210`（错误表）；`docs/CHALK-BOOK.md:2132-2139` 亦写明不改会得到 `E_ARG_MISSING 文件不存在: main.chalk`。

**结论**

- **confirmed**：`index.html` 默认系统文件是 `main.chalk`；7 套示例的系统文件全是 `system.chalk`；E2E 夹具自建 `main.chalk` 并以 `main.chalk` 调 API；按默认值发起打开会得到 `E_ARG_MISSING / 文件不存在: main.chalk`。这些在代码、夹具与 HTTP 输出三层一致。
- **confirmed（覆盖缺口）**：E2E 不测试前端默认字段，因此“37/37 全绿”无法发现此首次打开失败；Workbench 手册与书已公开写明需要手动改路径。
- **unverified（“恰好掩盖”作为意图/唯一原因）**：无法核验夹具命名为 `main.chalk` 的主观意图，也无法证明它是“掩盖”问题的唯一原因。可以确认的是：E2E 为 HTTP 级且不覆盖 `input-system` 默认值，故该风险未被任何自动化断言挡住（这属于测试覆盖缺口）；样例清单表明问题并非由夹具文件名单独造成。
- **browser 级 unverified**：未执行真实浏览器点击/输入与页面渲染验证；以上“首次打开失败”是默认值 + 前端取值代码 + HTTP 调用的联合推演与 HTTP 实测，不是浏览器端实点。

**证据限制**

- 未启动浏览器（无 Chrome/CDP、无截图），未测页面交互与错误展示。
- 仅对 `examples/buy-item` 副本做了 HTTP 打开测试；未逐一打开其余 6 套示例。
- Workbench 只读启动与 HTTP 请求期间，临时根没有新增文件；服务端为只读模式（`/api/mode` 返回 `readonly`，`writeMethods:[]`）。

---

## 3. 写盘与只读边界记录

| 动作 | 写盘情况 |
|---|---|
| 复制 `examples/buy-item` 到临时目录 | 仅写入系统临时目录 `$T/work` |
| `save.save` 生成基线存档 | 仅写 `$T/work/saves/v1.save.json`（689 字节） |
| `systemVersion` 2.0 路径下的 `workspace.open` / `save.verify` | 未写盘；失败迁移前后 `v1.save.json` sha256 同为 `0e14aea2…7185b` |
| `languageVersion` 变体路径 | 仅写入我构造的 `saves/v1-lang.save.json`；失败迁移前后 sha256 同为 `505e270a…5655dc77` |
| schemaVersion 1→2 成功迁移 | 仅写临时副本 `saves/v1-schema.save.json`（预期实验产物） |
| 只读 Workbench HTTP 检查 | 服务 `mode=readonly`；HTTP 检查前后对临时根递归文件做 sha256 对比，结果 `TEMP_TREE_UNCHANGED=true`（未新增/改写文件） |
| 仓库 | 除本报告外未修改；写报告前 `git status --porcelain` 为空 |

最终临时目录文件：`content.chalkc`、`README.md`、`system.chalk`、`system-v2rule.chalk`、`migrations/chalk-migrations.json`、`saves/v1.save.json`、`saves/v1-schema.save.json`、`saves/v1-lang.save.json`。

---

## 4. 过程异常（如实记录）

- 首次运行 `a3-checks.js` 时，所有 `save.migrate` 路径返回 `E_MIGRATION_FORMAT / 迁移规格不是合法 JSON`。排查发现：我用 Windows PowerShell `Set-Content -Encoding UTF8` 生成的 `migrations/chalk-migrations.json` 带 UTF-8 BOM（已用探针复现：首字节 `239,187,191`，`JSON.parse` 报 `Unexpected token '﻿'`）。改用无 BOM UTF-8 重写规格（首字节 `123,10,32`）后重跑，`save.migrate` 得到上表正确结果。**该失败是复核夹具的编码问题，不是 CHALK 项目行为**；保留记录以免把夹具失败误归因给项目。
- `workbench-check.js` 启动的是临时端口、只读服务；未占用默认 8787 端口。

## 5. 未覆盖 / 证据限制

- 未复跑 `scripts/run-all.js` 19/19 或 `tests/workbench/e2e.js` 37/37（本轮只做指定问题的定向复核；且未在仓库运行会写临时目录的套件）。
- 未做浏览器点击级验证，未做真实用户任务；相关结论只到 HTTP/代码路径级。
- A3 的其它 finding（审计日志、多人协作、Rulebase/ADR 状态）与 D4 的其它 finding（帮助入口、prove 失败、组合建模、任务级 E2E）不在本轮两项复核范围内，未复核。
- 以上结论只针对 `examples/buy-item` 与两条指定路径；不能外推到其它示例、其它存档结构或所有迁移链路。
