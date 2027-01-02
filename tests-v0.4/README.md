# tests-v0.4 — CHALK 0.4 版本套件（S-10 枚举值源名 · S-11 模板命名空间 · S-12 目标宏 · S-13 编译期 IF/FOR · S-14 规则体析取 · S-15 受限批量写 · S-16 标准库 · RM-64/65 工具链与样本 · T-62 G3 五类游戏 0.4 复核 · T-63 MCP legacy `initialize` 适配层 · T-64 0.4 示例集（gomoku / blackjack / workshop / darkhand））；默认语言版本自 2027-01-01 起为 0.4。**2027-01-02 清理后：T-61（0.4 内部发布包校验）随旧版打包链移出，套件为 10 套件 49 项；本目录中凡涉及已归档文档（docs/0.2、RELEASE-NOTES、旧规范 v0.3 等）的"记录同步"断言已改为只校验现行规范与不变量**

独立于 R5 `tests-r5/` 与阶段 1 `tests-p2/`；本目录为 0.4 语言面建立的独立套件（T-61 已移出）：T-54 对应 0.2/11 DEC-12 与卷 A S-10（A.10），T-55/T-56/T-57 对应 11 DEC-25/26/27 与卷 A S-11/S-12/S-13（A.11/A.12/A.13），T-58 对应 DEC-28 与卷 A S-14/S-15（A.14/A.15），T-59 对应 DEC-29 与卷 A S-16（A.16），T-60 对应 DEC-30（RM-64/65 工具链与第六样本），T-62 对应 G3 五类游戏 0.4 复核（ADR-0032），T-63 对应 MCP legacy `initialize` 适配层（ADR-0033，opt-in `--legacy-init`，规范卷 A A.17-07），T-64 对应 0.4 示例集 `examples-v0.4/{gomoku,blackjack,workshop,darkhand}`（棋类 / 牌类计分 / 经营与批量写 E1 / `VISIBLE WHEN` 隐藏信息）与记录同步；规范见 [CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md)。

## 运行

```bash
node tests-v0.4/run.js          # T-54(4) + T-55(5) + T-56(4) + T-57(4) + T-58(4) + T-59(3) + T-60(5) + T-62(5) + T-63(10) + T-64(5) = 49 用例（10 套件）；退出码 0 = 全过；1 = 有失败
```

期望输出末行：`v0.4 SUITE suites=10 total=49 passed=49 failed=0 elapsedMs=…`（T-54…T-60 核心 29 + T-62 5 + T-63 10 + T-64 5）。

其余套件：`node tests-v0.5/run.js`（8/8）、`node tests-r5/run.js`（34/34）、`node tests-p2/run.js`（6/6）、`node tests/workbench/e2e.js`（37/37）、`node tests/workbench/structure-edit.js`（7/7）、`node tests/workbench/journey.js`（123 项）。对外分发包：`node scripts/package-release-04-external.js` → `dist/chalk-0.4.0-external/` + `.zip`（4 步冒烟）。

## 套件清单

### T-54 模板生成枚举值源名可见（DEC-12 / S-10）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-54-01/source-names | 0.4 正例 | 模板生成 `ENUM` 的类型名仍改名（`Mode__Gen_1`）、枚举值保留源名（`On`/`Off`）；`enumValueType` 按源名映射；内容包 `@On`/`@Off` 可装载；查询与规则（模板体内 `@On`）返回源名；`languageVersion = "0.4"` |
| T-54-02/version-boundary | 版本边界 | 0.1/0.2/0.3 保持旧行为：值改名（`On__Gen_1`）、内容包须写改名值，写源名 → `E_CONTENT_TYPE`；0.4 相反：源名通过、改名值 → `E_CONTENT_TYPE`；默认（不传 `--lang`/`CHALK_LANG`）为 0.4（0.1 需显式回退） |
| T-54-03/duplicates-hygiene | 语义边界 | 0.4 源名枚举值占用全局值名：同模板两次 `APPLY` → 既有 `E_SEM_DUPLICATE`（`枚举值全局重复: @On`）；0.1–0.3 改名后可并存；0.4 枚举类型名仍按 TPL-08 改名、表/规则仍可识别 |
| T-54-04/invariants-docs | 不变量与记录 | `API_VERSION=1.0` / Host 21 方法 / 错误码 104 行 / 0.4 保留字不新增；规范 S-10 + A.10、`RELEASE-NOTES-v0.4`、`DEC-12` 落地记录、`10-ROADMAP` RM-61、本 README 在位；0.4 卷 B 仍与 `CHALK-SPEC-v0.3.md` 逐字相等 |

### T-55 模板命名空间与限定名（DEC-25 / S-11 / RM-61 LIM-05）— 5 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-55-01/qualified-names | 0.4 正例 | 限定名 `lib.Helper` / `lib.Shared` / `ex.Shared` 通过；跨模块同名模板（`lib.Shared` 与 `ex.Shared`）各自生成（`LogA` 列 `id:Int, tag:String`；`LogB` 列 `id:Int, extra:Int`）；`templateCount = 4`；CLI validate 通过（static 3） |
| T-55-02/version-boundary | 版本边界 | 0.1/0.2/0.3 限定名 → `E_PARSE_EXPECTED`（含「需要语言版本 0.4（当前 X）」）；0.1–0.3 跨模块同名仍 `E_SEM_DUPLICATE`（`模板名跨模块重复: Dup`）；0.4 `dup03` 非限定命中本模块模板（列 `b`）、`dup04` 两模块同名共存（`OwnT`+`LibT`）；默认 0.4（0.1 显式回退） |
| T-55-03/errors | 错误路径 | 多模块导出同名未限定 → `E_SEM_DUPLICATE`（含候选模块与「别名.模板名」提示）；未导出 / 未绑定别名 / 模块内无此模板 → `E_TEMPLATE_UNDEFINED`（对应消息）；同模块 IMPORT 别名重复 → `E_SEM_DUPLICATE`（`IMPORT 别名重复`） |
| T-55-04/precedence-nested | 解析优先与嵌套 | 本模块模板优先（`app-shadow` 生成 `MineT(..., mine)` 而非 `lib.Helper`）；全图唯一导出可非限定引用（`app-unqual` 命中 `lib.Helper` 的 `hp` 列）；嵌套 `APPLY` 按书写模板所属模块解析（`lib.Wrap` 内 `Inner` 命中 `lib.Inner` 的 `fromLib` 列） |
| T-55-05/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 0.4 保留字不新增；规范 S-11 + A.11 + `DEC-25` + `T-55`、发布说明、`11-DECISIONS`、`10-ROADMAP` RM-61 行（含 `S-11`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

### T-56 目标宏 `MACRO`（DEC-26 / S-12 / RM-61）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-56-01/expansion | 0.4 正例 | `macro04`：`RULE Affordable` 体展开为 2 原子 + 4 比较（嵌套宏 `Cheap → InRange/Positive` 展开为 `price>=1, price<=5, price>0`）；CLI validate 通过（static 2）；`SELECT * FROM Affordable` 返回 `[[1]]`；`macro-constr`：`CONSTRAINT NoDebt` 展开 `Wallet(w,g), g < 0`、`OPERATION Pay` 的 `REQUIRES` 展开 `Wallet(p,g), g >= amount`（validate 通过，save 1）；宏不进顶层命名空间 |
| T-56-02/version-boundary | 版本边界 | 0.1/0.2/0.3 顶层 `MACRO` → `E_PARSE_UNEXPECTED`（「顶层期望声明关键字，实际 ident "MACRO"」，CLI 与内存装载一致）；默认 0.4（0.1 显式回退）；`MACRO` 作表名在 0.1 与 0.4 均可用（上下文关键字不占保留字） |
| T-56-03/errors-limits | 错误与上限 | 实参个数 `E_TEMPLATE_ARITY`；未声明形参 / 取反调用 `E_TEMPLATE_ARG`；宏名重复 / 形参重复 / 与模块顶层声明重名 `E_SEM_DUPLICATE`；互递归（`A -> B -> A`）与自递归（`A -> A`）`E_TEMPLATE_CYCLE`；宏体 201 目标、展开链 17 层、倍增 2^11 目标分别 `E_TEMPLATE_LIMIT` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_LIMIT`；深度 15 通过 |
| T-56-04/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 保留字不新增；规范 S-12 + A.12 + `MACRO` + `E_TEMPLATE_ARITY` + `MAX_MACRO_BODY`、`DEC-26`、`T-56`、发布说明、`10-ROADMAP` RM-61 行（含 `S-12`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

### T-57 编译期 `IF` / `FOR`（DEC-27 / S-13 / RM-61）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-57-01/if-for | 0.4 正例 | `gen04`：生成 `Base`、`Alpha`、`Beta`、`Big__Gen_4`、`Small__Gen_5`（列 `id:Int, n:Int`）；CLI validate static 5；`SELECT * FROM Alpha ORDER BY id` 返回 `[[1,10],[2,20]]`；FOR 迭代变量作表名（`A`/`B`）；FOR 每迭代独立卫生改名（`Log__H_2` / `Log__H_3`）；静态条件算术/比较/逻辑（`1 + 2 * 3 = 7 AND NOT (2 > 3)`）与枚举 `=` 比较按实参选支 |
| T-57-02/version-boundary | 版本边界 | 0.1 `IF` → `模板体期望声明关键字，实际 ident "IF"`；0.2/0.3 → `模板体不支持的语句 IF`；0.1–0.3 `FOR` → `模板体期望声明关键字，实际 ident "FOR"`（CLI 临时夹具）；0.4 FOR 模板通过（static 2）；默认 0.4（0.1 显式回退） |
| T-57-03/errors-limits | 错误与上限 | IF 非字面量实参 / 结果非布尔 / 含标识符 / 除零 → `E_TEMPLATE_ARG`（对应消息）；FOR 65 项 `E_TEMPLATE_LIMIT`、64 项通过；嵌套 16 层通过、17 层 `E_TEMPLATE_DEPTH`；模板体语句 201（递归计分支）`E_TEMPLATE_LIMIT` |
| T-57-04/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 保留字不新增（`FOR` 上下文关键字、`IF`/`ELSE` 既有保留字）；规范 S-13 + A.13 + `MAX_FOR_ITEMS` + 「编译期 IF」、`DEC-27`、`T-57`、发布说明、`10-ROADMAP` RM-61 行（含 `S-13`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

### T-58 规则体析取 `OR` + 受限批量写 E1（DEC-28 / S-14 / S-15 / RM-63）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-58-01/rule-or | 0.4 正例 | `or04`：`RULE Choice(x) { A(x) OR B(x) }` 脱糖为 2 条同名规则、`Pos`（`IF` 分支内 `OR`）3 条、`Nested`（`IF` 与 `OR` 混合）2 条、`Cross` 2 条；`Choice` / `Pos` / `Nested` / `Cross` 查询结果与手写同名多规则并集一致；普通规则与 `OR` 规则并存（`Choice` 计数 3、查询并集） |
| T-58-02/version-boundary | 版本边界与错误 | 0.1/0.2/0.3 规则体目标间 `OR` → `E_PARSE_UNEXPECTED`（`期望表达式，实际 'OR'`，CLI 与内存一致）；0.4 开头 / 结尾悬空 `OR` → `E_PARSE_EXPECTED`（`OR 之前需要目标` / `OR 之后需要目标`）；默认 0.4（0.1 显式回退） |
| T-58-03/bulk-write | 受限批量写 E1 | `copyAll(min=10)` 0.4 diff `Log added [[1,10],[2,20]]`（`revision 0→1`）；`removeAll` diff `Box removed`；`moveAll` 一条 diff 含 `Box removed` 与 `Pair added`；`dryRun copyAll` `available` + 首解 `bindings`；`bumpAll`（含 `set`）→ `E_AMBIGUOUS_BINDING`；0.1/0.2/0.3 同模型 `copyAll` → `E_AMBIGUOUS_BINDING`；`bulk-dup` 批内键冲突 → `E_EFFECT_KEY_EXISTS` 且 `Log` 仍 `[[2,99]]`（整批回滚） |
| T-58-04/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 保留字不新增；规范 `S-14-01/02/03` + `S-15-01/02` + `## A.14` + `## A.15` + `T-58`、`DEC-28` + `RM-63` + `T-58`、发布说明（`S-14`/`S-15`/`T-58`/「规则体析取」/「受限批量写」）、`10-ROADMAP` RM-63（`S-14`/`S-15`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

### T-59 L2 标准库 `lib/`（DEC-29 / S-16 / RM-62）— 3 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-59-01/library-geo-grid | 0.4 正例 | `fixtures/t59/app.chalk` 经 `IMPORT "../../../lib/geo.chalk" AS geo`、`grid.chalk` 等四个库模块限定 APPLY：`static 1` / `save 4`（Step/Cell/Log/Turn/Wallet）、`templateCount = 8`（库模板声明数）、列串（`Cell` 字段块注入、`Turn`、`Log`、`Wallet`）、`Step.keyColumns = [kind,dx,dy]`、`Near` 4 条同名规则并集；`Near` / `StepRule` / `WalletRule` 查询 |
| T-59-02/settle-boundary | 结算与版本边界 | `pay(1,"gold",-50)` → `kind:'unavailable'`；`pay(1,"gold",-5)` 提交 diff `Wallet.changed [1,"gold"] before 10 after 5 column amount`；0.3 validate 同一文件 → `E_PARSE_EXPECTED`（含「需要语言版本 0.4」与「限定模板名」）；0.4 空内容包 validate 通过 |
| T-59-03/convention-docs | 约定与记录 | `lib/` 五文件在位（四主题 `MODULE` + `EXPORT` + `TEMPLATE`）；`lib/README.md` 含 `lib/<topic>.chalk` / `IMPORT` / `vendored` / 四文件名；`scripts/package-release-03.js` 含 `'lib'`；规范 `S-16-01` + `## A.16` + `T-59` + `lib/<topic>.chalk`、`DEC-29` + `RM-62` + `T-59`、发布说明（`RM-62`/`T-59`/`lib/geo.chalk`/「标准库」）、`10-ROADMAP` RM-62、本 README 在位；卷 B 逐字相等 |

### T-60 R6 工具链与第六样本（RM-64 / RM-65 / DEC-30）— 5 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-60-01/prove-tree | CLI `prove` 文本树 | `examples-v0.4/tictactoe`：`prove --relation Win --tuple '["X"]'` 文本含 `proven: true … nodes: 4`、`rule Win ["X"] (#R… stratum=…)`、`fact Cell [0,0,"X"] [save-table]` 与树形连接符；`["O"]` → `proven: false … nodes: 0` 且无规则节点；`--json` 信封仍 13 字段、`data.proven/proof/nodes/truncated`、`apiVersion 1.0` |
| T-60-02/minesweeper | 第六游戏样本 | `examples-v0.4/minesweeper` 0.4 validate：`enums 2`、`static 1` / `save 3`、`rules 9`、`ruleRelations 6`、`operations 5`、`commands 5`、`contentPack {name:'minesweeper',version:1}`；`SafeHidden` 22 行、`Near` 80 行、`Mine` `[[0,0],[2,2],[4,4]]`；`open(0,1)` diff（`Cell.state Hidden→Opened`、`Meta.moves 0→1`、`Log` 追加 `[1,0,1,"open"]`）；`open(0,0)` unavailable；`open_mine(2,2)`（`Meta.phase Playing→Lost`、`Log` `boom`）；`flag(4,4)`；`claim_win` unavailable；0.3 / 0.1 → `E_PARSE_EXPECTED`（`需要语言版本 0.4` + `限定模板名`） |
| T-60-03/tictactoe-04 | 0.4 `OR` + `MACRO` 样本 | `examples-v0.4/tictactoe` 0.4 validate：`static 1` / `save 1`、`rules 9`（`Filled` 1 + `Win` 8 个 `OR` 备选脱糖）、`operations 1`、`commands 1`；`Win` → `[["X"]]`、`Win WHERE m = "O"` → `[]`；`place(2,1,"O")` diff `Cell added [[2,1,"O"]]`（revision 1）；`place(0,0,"O")` unavailable 且 `failedGoal` 为宏展开后的 `NOT Filled(x, y)`；0.3 → `E_PARSE_UNEXPECTED`（`MACRO`） |
| T-60-04/tictactoe-03 | 0.3 字段块样本 | `tests-v0.4/fixtures/tictactoe-03`（0.3 字段块样本）0.3 validate：`static 1` / `save 1`、`rules 9`、`operations 1`、`commands 1`、`contentPack {name:'tictactoe-0.3',version:1}`；`Win` → `[["X"]]`；`place(2,1,"O")` diff `Cell added [[2,1,"O"]]`；0.2 → `E_PARSE_EXPECTED`（`需要语言版本 0.3`） |
| T-60-05/toolchain-docs | 插件与记录同步 | 不变量（API 1.0 / 21 方法 / 104 错误码 / 保留字 `IF,ELSE,VIEWER`）；`build.gradle.kts` `0.4.0`；`Syntax040Test.kt` 8 个 `fun test…`；`ChalkTokenTypes.kt` `"VIEWER"`；`ChalkParser.kt` `parseMacroDecl` / `parseCompileIf` / `parseCompileFor` / `parseVisibleWhenClause` / `parseApplyFieldBlock`；补全含 `"MACRO"` 与 `"IF", "FOR"`；`ChalkResolve.kt` `isMacroDeclared`；插件 README `0.4.0` / `20/20` / `Syntax040Test`（2026-12-31 时点 30/30，2027-01-01 移除 0.2 sidecar 模型后为 20/20）；规范 A.14–A.16 与 S-14/S-15/S-16；DECISIONS DEC-28/29/30；RELEASE-NOTES（`RM-62…65`、`T-58…60`、`examples-v0.4/minesweeper`、`0.4.0`、`Syntax040Test`、`prove`、`29/29`、`20/20`、`30/30`、`规则体析取`、`受限批量写`、`标准库`）；ROADMAP（`R6 关闭`）；`examples-v0.4/README.md`、`examples-v0.3/README.md`、本 README；卷 B 逐字相等 |

### T-62 G3 五类游戏 0.4 复核（ADR-0032 / P1-4）— 5 用例

`examples-v0.4/five-games/` 下的 `chess` / `doudizhu` / `tetris` / `xiangqi` / `zhajinhua` 各含 `system.chalk` + `content.chalkc`，均以 0.4 写法表达核心规则片段（零改解释器、零游戏专用关键字）；T-62-01…05 每项对应一个游戏，断言 0.4 validate 通过、关键查询结果、`prove` 可证、合法命令提交（revision 0 → 1）与不合法行动失败分支不改状态；证据见 docs/0.2/data/round2-fix/。

### T-63 MCP legacy `initialize` 适配层（ADR-0033 / 阶段 3 S3-4）— 10 用例

`tests-v0.4/t63-mcp-legacy-init.js` 用 `tests-v0.4/lib/mcp-stdio.js`（零依赖极简 stdio 客户端）以真实子进程 `node src/mcp/server.js` 验证 opt-in 适配层；夹具为 `examples-v0.4/tictactoe` 的临时副本（不污染示例目录；审计 JSONL 落在临时目录 `.audit/`）。默认关闭时 2026-07-28 行为不变。

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-63-01/default-off | 默认关闭 | 不带 `--legacy-init`：`initialize` → `-32601`（`data.supported:["2026-07-28"]`）；无 `_meta` 的 `tools/list` → `-32602` |
| T-63-02/handshake | 握手形状与错误 | `initialize` → `protocolVersion=2025-11-25`、`capabilities.tools/resources`、`serverInfo={chalk-mcp,0.1.0}`，无 `resultType`/`ttlMs`/`cacheScope`/`_meta`；重复 `initialize` → `-32600`（`reason:"already_initialized"`）；缺 `protocolVersion` → `-32602`（`field:"protocolVersion"`） |
| T-63-03/negotiation | 版本协商 | 请求 `2024-11-05` 原样回显；未知 `2024-10-07` 回落 `2025-11-25` |
| T-63-04/legacy-read | legacy 只读全链路 | 通知不回帧；`tools/list` 9 工具且无现代缓存字段；`ping` → `{}`；`chalk_open` 成功、`chalk_query` 3 行；`resources/list`/`read` 裁剪；未知方法 `-32601`；无多余帧 |
| T-63-05/old-shape | `2024-11-05` 结果形状 | 工具结果仅 `content`、`isError`（无 `structuredContent`/`resultType`/`ttlMs`/`cacheScope`；`content[0].text === JSON.stringify(structuredContent)` 语义保持） |
| T-63-06/write-accept | 写 accept | `--enable-write`：13 工具、写工具 `description` 含 `Legacy session:`；`execute_command place` 期间服务端发 1 次 `elicitation/create`（`id` 匹配 `/^srv-\d+$/`、无 `mode`、`message="Confirm write: COMMAND place at revision 0"`、`requestedSchema.required=["decision"]`）；accept → `committed`、revision 0→1、`approvalId` 16 hex、Cell 5→6 行；审计 `approval_requested` + `executed` 同 `approvalId`（`before=0`/`after=1`） |
| T-63-07/write-decline | 写 decline（`2025-06-18`） | `isError:true`、`E_APPROVAL_REQUIRED`、`data.reason:"declined"`；revision 0、Cell 5 行；审计 `approval_requested` → `declined` |
| T-63-08/no-capability | 未声明 elicitation | 不发 `elicitation/create`；`isError:true`、`data.reason:"client_capability_missing"`；审计 `approval_rejected` |
| T-63-09/timeout | 超时 | `CHALK_MCP_APPROVAL_TTL_MS=400`，客户端不回复 → `isError:true`、`data.reason:"timeout"`；审计 `approval_requested` → `approval_rejected` |
| T-63-10/dual-era | 双代际共存 | 同进程：现代 `server/discover` `ttlMs=3600000`、现代 `tools/list` `ttlMs=300000` + `resultType:"complete"`；legacy 握手后 legacy `tools/list` 无 `ttlMs`；再发现代 `tools/list` 仍 `ttlMs=300000` |

证据见 docs/0.2/data/mcp-legacy-init/（`t63.txt`）与 docs/0.2/data/mcp-interop/（官方 SDK legacy 会话，29/29）；会话记录 [docs/MCP-SESSION-LOG.md](../docs/MCP-SESSION-LOG.md) §9。

### T-64 0.4 示例集（gomoku / blackjack / workshop / darkhand）— 5 用例

`examples-v0.4/{gomoku,blackjack,workshop,darkhand}/` 是四个带完整中文注释的独立 0.4 示例（棋类 / 牌类计分 / 经营与批量写 E1 / 隐藏信息 `VISIBLE WHEN`），每个都具备「静态表 + 存档表 + 规则 / 视图 / 约束 + 操作 + 命令」完整闭环；`tests-v0.4/t64-examples.js` 以 CLI 子进程 + 临时存档目录（`tests-v0.4/.tmp-t64-*`，用例结束清理）验证 validate / query / prove / run 与版本门控；示例本身不改解释器、零游戏专用关键字。

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-64-01/gomoku | 五子棋（棋类 / 空间连线） | validate 汇总：`enums 1`、`static 2` / `save 1`、`rules 2`、`views 1`、`operations 1`、`commands 1`、`contentPack {gomoku,1}`；`Winner` → `[["X"]]`、`Five` → `[["X"]]`、`Five WHERE m = @O` → `[]`；`prove Five ["X"]` → `proven:true`（根节点 `rule`）；`place(0,0,"O")` diff `Stone added [[0,0,"O"]]`（revision 0→1）；占位 `place(1,3,"O")` → `unavailable` `NOT Filled(x, y)`；越界 `place(7,0,"X")` → `x < 7`（MACRO `InBoard` 展开）；0.3 validate → `E_PARSE_UNEXPECTED`（`MACRO`） |
| T-64-02/blackjack | 21 点（牌类 / 聚合计分） | validate 汇总：`static 1` / `save 3`、`rules 4`、`views 1`、`constraints 1`、`operations 2`、`commands 2`、`contentPack {blackjack,1}`；初始 `HandTotal` / `Status` 为空（空手牌无行）；`hit(1,12)` diff（`Hand add [1,12]` + `Pile remove [[12]]`，revision 0→1）；`hit(1,5)`（rev 2）→ `HandTotal [[1,15]]`、`Status [[1,"HIT"]]`；`hit(1,13)`（rev 3）→ `HandTotal [[1,25]]`、`Status [[1,"BUST"]]`；爆牌后 `hit(1,1)` → `unavailable` `NOT Bust(owner)`；`stand(1)` → `TableState.phase PLAYING→SETTLED`；0.1 validate → `E_PARSE_EXPECTED`（`IF / ELSE IF` 需 0.2+） |
| T-64-03/workshop | 工坊经营（经营 / 批量写 E1） | validate 汇总：`static 2` / `save 4`、`rules 0`、`views 1`、`constraints 2`、`operations 4`、`commands 4`、`contentPack {workshop,1}`；原料不足 `produce(1,2)` → `unavailable` `have_in >= in_amount`；`produce(1,1)` 同事务改 `Stock` 两行（`wheat 3→2`、`flour 0→1`）；`produce(1,2)`（`flour 1→0`、`bread 0→2`）；`sell(1,"bread",2)`（`bread 2→0`、`Wallet.gold 10→26`）；`ship_all(1)` → 同一批 `Order removed` 3 行 + `Shipment added` 3 行、diff 仅 2 张表、revision 3→4（只 +1）；`StockTotal` → `[["bread",0],["flour",0],["wheat",2]]`；`buy(1,"bread",99)` → `unavailable` `gold >= (price * qty)` |
| T-64-04/darkhand | 暗牌对决（隐藏信息 / 视角） | validate 汇总：`static 2` / `save 2`、`rules 2`、`views 0`、`constraints 1`、`operations 4`、`commands 4`、`contentPack {darkhand,1}`；发牌前 `--viewer 1` 见 4 行；`draw(1,2)`（`CardState.owner 0→1`）+ `draw(2,3)`（rev 2）；`--viewer 1` → `[[1,0,false],[2,1,false],[4,0,false]]`、`--viewer 2` → `[[1,0,false],[3,2,false],[4,0,false]]`、`--viewer '*'` → 4 行；缺 `--viewer` → `ok:false` `E_ARG_MISSING` 且无 `rows`（失败关闭）；摊牌前 `Higher` → `[]`；重复 `draw(1,1)` → `unavailable` `NOT HasCard(player)`；`start_show`（`Round.phase DEAL→SHOW`）；`reveal(1,2)`（`faceup false→true`；`--viewer 2` 见 4 行含牌 2）；`reveal(2,3)` 后 `--viewer 1` 的 `Higher` → `[[2,1]]`；`settle`（`SHOW→END`）后 `reveal` → `unavailable` `Round(1, "SHOW")` |
| T-64-05/invariants-docs | 不变量与记录同步 | `API_VERSION=1.0` / Host 21 方法 / 错误码 104 行 / 0.4 保留字 `IF,ELSE,VIEWER`；四示例 `system.chalk` + `content.chalkc` 成对在位；`examples-v0.4/README.md` 含 `gomoku`/`blackjack`/`workshop`/`darkhand`/`T-64`（且保留 `minesweeper`/`tictactoe`/`--lang 0.4`/`../../lib`）；本 README 含 `T-64`、`58/58` 与 T-63 段；0.4 卷 B 仍与 `CHALK-SPEC-v0.3.md` 逐字相等 |

证据：四个示例本体 `examples-v0.4/{gomoku,blackjack,workshop,darkhand}/`（带完整注释）；`tests-v0.4/t64-examples.js` 可直接单跑 `node tests-v0.4/t64-examples.js`（期望 `t64 total=5 passed=5 failed=0`）。

## 夹具

### `fixtures/t54/`（S-10）
- `system04.chalk`：`TEMPLATE Gen($t, $e, $r)` 生成 `ENUM $e { On, Off }`、表 `$t` 与规则 `$r`（体内 `@On`）；`APPLY Gen(Device, Mode, OnDevices);`
- `content-source.chalkc` / `content-renamed.chalkc`：0.4 源名内容包（`@On`/`@Off`）与 0.1–0.3 旧改名内容包（`@On__Gen_1`/`@Off__Gen_1`）
- `content-empty.chalkc`：空内容包；`system-dup.chalk`：同模板两次 `APPLY`

### `fixtures/t55/`（S-11）
- `lib.chalk`：`MODULE lib`，`EXPORT Helper, Shared;`，`TEMPLATE Helper/Shared`（导出）与 `Private`（未导出）
- `extra.chalk`：`MODULE extra`，`EXPORT Shared;`，同名模板 `Shared`（`extra Int` 列）
- `app-qualified.chalk`：`IMPORT "lib.chalk" AS lib; IMPORT "extra.chalk" AS ex;` + 三个限定 `APPLY`（`lib.Helper` / `lib.Shared` / `ex.Shared`）
- `app-unqual.chalk`：只导入 `lib`，非限定 `APPLY Helper(Device)`（全图唯一导出回退）
- `app-ambig.chalk` / `app-hidden.chalk` / `app-noalias.chalk` / `app-missing.chalk`：歧义 / 未导出 / 未绑定别名 / 模块内无此模板
- `app-shadow.chalk`：app 自有 `TEMPLATE Helper` + 非限定 `APPLY Helper(MineT)`（本模块优先）
- `dup03-lib.chalk` / `dup03.chalk` / `dup04.chalk`：跨模块同名 `Dup`（`dup03` 只非限定；`dup04` 追加 `lib.Dup` 限定）
- `empty.chalkc`：空内容包

### `fixtures/t56/`（S-12）
- `macro04.chalk`：`MACRO InRange / Positive / Cheap` + `RULE Affordable`（嵌套宏）；`content.chalkc`：Unit/Store 数据（`Affordable` 命中 `[[1]]`）
- `macro-constr.chalk`：`SAVE TABLE Wallet` + `MACRO Negative / Enough` + `CONSTRAINT NoDebt` + `OPERATION Pay` 的 `REQUIRES`
- `macro-cycle.chalk`：`A ↔ B` 互递归；`macro-neg.chalk`：`NOT M(x)` 取反调用；`empty.chalkc`：空内容包

### `fixtures/t57/`（S-13）
- `gen04.chalk`：`TEMPLATE Gen($flag, $n, $ty)` 体内的 `IF`/`ELSE` + `FOR $p IN { Alpha, Beta }` 与嵌套 `IF $n >= 3`；三次 `APPLY`（true / n=5 / n=2）
- `content.chalkc`：`Alpha: (1, 10), (2, 20);`；`empty.chalkc`：空内容包
- 其余边界/错误夹具（FOR 模板、宏上限链、编译期条件等）为用例内动态构造的内存模型或临时目录夹具（不落盘）

### `fixtures/t58/`（S-14 / S-15）
- `or04.chalk` / `or04.chalkc`：`A` / `B` / `C` 三表 + `Choice`（`OR`）/ `Pos`（`IF` 内 `OR`）/ `Nested`（`IF` 与 `OR` 混合）/ `Cross`（跨目标 `OR`）
- `bulk04.chalk` / `bulk04.chalkc`：`SAVE TABLE Box / Log / Pair` + `CopyAll`（`add`）/ `RemoveAll`（`del`）/ `MoveAll`（`add`+`del`）/ `BumpAll`（含 `set`）四个操作与四个命令
- `bulk-dup.chalkc`：`Log` 预置 `(2, 99)`（批内键冲突整批回滚）；`empty.chalkc`：空内容包

### `fixtures/t59/`（S-16）
- `app.chalk`：`MODULE app` 导入 `../../../lib/geo.chalk` / `grid.chalk` / `stage.chalk` / `resources.chalk`；限定 APPLY 生成 `Step` / `StepRule` / `Log` / `Cell` / `Turn` / `Wallet` / `WalletRule` / `Pay` / `pay`；`Near` 四方向 APPLY；`Occupied` 规则
- `app.chalkc`：Wallet（`gold 10` / `gem 2`）、Cell 三行、Step 两行、Turn 一行、空 Log；`empty.chalkc`：空内容包
- 库文件本体在仓库根 `lib/`（`geo.chalk` / `grid.chalk` / `stage.chalk` / `resources.chalk` + `README.md`）

## 说明

- **版本口径**：S-10…S-16 仅在 0.4 生效；0.1/0.2/0.3 保持旧行为（0.2/0.3 已发布冻结，不原地改）。默认语言版本自 2027-01-01 起为 **0.4**（0.1 为冻结基线需显式 `--lang 0.1` / `CHALK_LANG=0.1` 回退，见 VERSIONING §14 / ADR-0029）。S-14 析取与 S-15 批量写均为 0.4 门控（0.1–0.3 规则体目标间 `OR` 仍 `E_PARSE_UNEXPECTED`、批量写仍唯一绑定守卫）；S-16 是 `lib/` 文件与文档约定（不引入新语义），消费端依赖 0.4 限定名。
- **语义边界**：
  - S-10：0.4 下生成枚举值保留源名后按 TYP-06 全局唯一，重复源值由既有 `E_SEM_DUPLICATE` 拒绝；不提供「源名 + 内部唯一后缀映射」。
  - S-11：仅隔离模板命名空间；普通声明仍全局命名空间（MOD-08 / DEC-11 不改）；限定名仅支持 `IMPORT ... AS alias` 绑定的别名且目标须导出；嵌套 `APPLY` 按书写模板所属模块解析与查别名；循环判定键 `ownerRel::name`。
  - S-12：宏模块内局部、不导出、不占顶层名；仅 `RULE` / `CONSTRAINT` / `OPERATION REQUIRES` 体内调用；不得取反；有界（体 ≤ 200、深度 ≤ 16、单声明展开目标 ≤ 2000、循环 `E_TEMPLATE_CYCLE`）。
  - S-13：编译期条件仅由字面量实参与字面量构成（不读变量/列/函数/查询/运行时）；`FOR` 项数 ≤ 64、每迭代独立卫生改名；嵌套 ≤ 16、模板体语句递归计分支 ≤ 200、生成声明 ≤ 2000。
  - S-14：`OR` 仅 `RULE` 体目标间（`CONSTRAINT` / `OPERATION REQUIRES` 体不做）；装载期 DNF 脱糖为同名多条规则（并集语义）；悬空 `OR` 报 `E_PARSE_EXPECTED`。
  - S-15：仅 `EFFECTS` 非空且全为 `add`/`del`（无 `set`）的操作逐解执行；含 `set` 仍 `E_AMBIGUOUS_BINDING`；整批一次提交 / 一条 diff / 幂等 / 任一失败整批回滚；`dryRun` 报首解摘要。
  - S-16：`lib/<topic>.chalk` 只导出 `TEMPLATE`；不自动装载；vendored；四主题 `geo`/`grid`/`stage`/`resources`（见 [lib/README.md](../lib/README.md)）。
- **0 新增协议面**：0 新错误码（104 行，全部复用 `E_TEMPLATE_*` / `E_SEM_*` / `E_PARSE_*` / `E_EFFECT_*`；T-63 的 `data.reason` 为既有 `E_APPROVAL_REQUIRED` 的 `data` 字符串字段；T-64 示例只使用既有 0.1–0.4 语言面）、0 新保留字（`MACRO` / `FOR` 为上下文关键字；0.4 保留字仍为 `IF` / `ELSE` / `VIEWER`）、0 新 Host 方法（21）、信封 13 字段不变。T-63 为 MCP 服务端 opt-in 适配层（`--legacy-init` / `CHALK_MCP_LEGACY_INIT=1`），不改 2026-07-28 默认响应形状（`tests/mcp/run.js` 33/33、`tests/conformance` 514/514 零改动）；T-63 夹具为临时副本，不在 `fixtures/` 落盘；T-64 示例直接位于 `examples-v0.4/`，其存档用临时目录 `tests-v0.4/.tmp-t64-*` 并在用例结束清理。
- **实现落点**：`src/core/lang.js`（`is04()`）；`src/core/ast.js`（`QualifiedName`、`MacroDecl`）；`src/core/parser.js`（限定模板名、`MACRO`/`FOR` 上下文关键字与 `IF`/`FOR` 模板体解析、`inMacro`、S-14 的 `OR` 标记与 `expandRuleBranches` DNF 脱糖）；`src/sema/modules.js`（`imp.resolvedRel`）；`src/sema/template.js`（模块级模板命名空间与解析、静态条件与编译期迭代、宏声明收集）；`src/sema/macro.js`（新增：宏展开与上限）；`src/core/loader.js`（模板展开后接宏展开）；`src/runtime/runtime.js`（S-15 `_checkRequires` 的 `batchAllowed` / `solutions` 与 `_executeResolved` 逐解叠加）；`src/cli.js`（RM-64 `prove` 文本证明树）；`plugins/rider-chalk`（0.4.0 语法支持，`Syntax040Test` 8 用例）；`lib/`（S-16 四主题）；`examples-v0.4/` 与 `examples-v0.3/tictactoe/`（RM-65）；`examples-v0.4/{gomoku,blackjack,workshop,darkhand}/` 与 `tests-v0.4/t64-examples.js`（T-64 示例集）。
