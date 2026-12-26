# CHALK R3 返工记录

> 依据：`docs/phase-reports/R3.md`、`docs/spec/CHALK-R3-SUBSET.md`。
> 记录范围：R3 实现与自验期间的规范修正、相位口径最小同步、一致性入口接线；独立审查（`R3-REVIEW.md`）提出的问题的返工条目按轮次追加于后。

## 1. 规范修正（`docs/spec/CHALK-R3-SUBSET.md`）

| # | 位置 | 问题 | 处理 |
|---|---|---|---|
| S1 | §11 可执行示例 | 初稿示例使用非 CHALK 语法（列名冒号、`ID` 类型、操作缺外层 `{}`、命令直接写 `$op` 等），逐字执行失败 | 按 R1/R2 实际语法重写 §11 全部块（`chalk-file`/`chalk-query`/`chalk-open`），共 12 块全部通过 |
| S2 | §6 诊断定位 | `E_TEMPLATE_ARG` 的 span 位置未区分「实参形态不符」与「未声明 `$x`」 | 明确：实参形态不符（名称位置传字面量、LIMIT 传入非法实参）span 指向 `APPLY` 调用点，`related` 带完整展开帧；未声明 `$x` 指向模板体内使用点。同步修正 `src/sema/template.js` 两处抛错位置（改用 `env.callSpan`） |
| S3 | §8 信封字段 | 误记为「15 个」 | 更正为「信封字段集合冻结（13 个）」，与 `src/host/api.js` 的 `_ok` 键集合及 `tests/conformance/api.js` 的 `ENVELOPE_KEYS` 一致 |
| S4 | §8 方法表（首轮审查 A03 返工） | 摘表与 `HOST-API-V1.md` §3/实现/契约测试存在 9 处不一致（读写列、`save.load` 归类、`analyze.impact` data、`analyze.explainUnavailable` 入参、`workspace.validate` 双入参、`workspace.open` 字段等） | 整体重写为 15 行、与 `HOST-API-V1.md` §3 逐格一致的摘要，加注「同口径摘要、`verify-r3.mjs` 机械核对」；`verify-r3.mjs` 新增 4 项机械核对（方法名/顺序、读写归类、关键字段、§9 校验条款） |
| S5 | §9 MCP（A04 返工） | 未记录 `tools/call` 入参 schema 校验与 capabilities 宣告口径 | 增补两条：按已发布 `inputSchema` 校验必填/未声明字段/类型（失败 `-32602 E_MCP_INVALID_PARAMS`）；`server/discover` 只宣告 `tools`/`resources`，不宣告 `prompts` |
| S6 | §3.1/§3.2/§5.2/§6 + §11.4（A01/A02/A07 返工） | 嵌套 APPLY 可见性判定方未写明；`$p` 注入字面量的卫生口径未写明；环/重名/上限的定位与 `related` 表述不精确；缺少「注入枚举字面量不被同名枚举捕获」的可执行示例 | §3.1 明确 `E_MODULE_CYCLE` 的 `related` 是环上各节点真实 `IMPORT` 位置；§3.2 明确可见性按「书写该 APPLY 的模块」（嵌套 APPLY 记外层模板所属模块）、生成物归属仍最外层调用方，重名（含同模块）定位后一份 + related 前一份 `template-decl`；§5.2 增补 `$p` 注入的 `Lit`/`EnumLit` 原样克隆不改名（模板体内字面量仍改名）；§6 细化 `E_MODULE_*`/`E_TEMPLATE_*`/`E_TEMPLATE_LIMIT`（体超限定位 TEMPLATE 声明行，未 APPLY 也报；总量超限定位触发 APPLY）/模板重名定位；§11.4 新增 `inj-enum`（rows=[]）与 `inj-enum-bad`（`E_TYPE_MISMATCH`）两模型 |

## 2. 相位口径最小同步（仅版本号/目录/方法数三类断言，语义断言一律不动）

R3 冻结期中，R1/R2 自验脚本原有如下断言因 R3 相位变化失效；全部按「只改口径、不改语义」最小同步并留注释：

| 脚本 | 断言 | R1/R2 时 | R3 相位 | 理由 |
|---|---|---|---|---|
| `verify-r1.mjs` | `checkEnvelope` 的 `apiVersion` | `'0.9-r1'` | `'1.0'` | Host API v1 冻结（ADR-0016） |
| `verify-r1.mjs` | `src` 顶层目录集合 | `core,host,interp,persist,runtime,sema` | 加 `mcp` | R3 新增 `src/mcp/` |
| `verify-r1.mjs` | 生产 `workbench/` 与 `src/mcp/` 存在性 | 断言「不存在」 | 断言「已按计划创建」 | R3-7/R3-8 交付生产代码 |
| `verify-r2.mjs` | `src` 顶层目录集合 | 同上 | 同上 | 同上 |
| `verify-r2.mjs` | 生产 `workbench/` 与 `src/mcp/` 存在性 | 断言「不存在」 | 断言「已按计划创建」 | 同上 |
| `verify-r2.mjs` | `API_VERSION` | `'0.9-r1'` | `'1.0'` | ADR-0016 |
| `verify-r2.mjs` | Host 方法数 | 13 | 15（+`workspace.list`、+`analyze.impact`） | R3-6 |

未改动：`verify-r1` 的存档 `languageVersion === '0.9-r1'`、三案例摘要/命令/重放断言；`verify-r2` 的规范示例 ≥15、矩阵 13 项 Must、查询 API 契约、原型边界与 CLI 单入口断言。

## 3. 一致性入口接线

- `tests/conformance/run.js` 新增两段：`[r3-spec-examples]`（`./r3-spec-examples.js` 的 `runSpecExamples`）与 `[host-v1]`（`./host-v1.js` 的 `runHostV1`），计入 `CONFORMANCE total`；任一失败即非 0 退出。
- 接线后（返工前）：`CONFORMANCE total=271 passed=271 failed=0 coverageFailures=0`（spec 17、matrix 94、api 29、r3-spec-examples 12、host-v1 119）；返工后 `273`（r3-spec-examples 14）。
- 新增 `docs/phase-reports/verify-r3.mjs`：复跑全部套件（含 `verify-r1`/`verify-r2`）并静态检查 C1 形态、引擎分层（无 `fs`）、MCP/Workbench 边界、Host API v1 冻结文档（含 §8 摘表机械核对）、R3 报告状态。

## 4. 自验结果

- 首次自验（独立审查前）：`node docs/phase-reports/verify-r3.mjs` → `R3 SELF-CHECK: 42 passed, 0 failed`；全量：`tests/run.js` 54/54；`tests/conformance/run.js` 271/271；`tests/r3/run.js` 35/35；`tests/mcp/run.js` 22/22；`tests/workbench/e2e.js` 24/24；`prototypes/workbench-query/e2e.js` 20/20；`verify-r1.mjs` 52 passed；`verify-r2.mjs` 27 passed。
- 首轮审查返工后（2026-12-27）：`node docs/phase-reports/verify-r3.mjs` → `R3 SELF-CHECK: 49 passed, 0 failed`；全量：`tests/run.js` 54/54；`tests/conformance/run.js` 273/273（spec 17、matrix 94、api 29、r3-spec-examples 14、host-v1 119）；`tests/r3/run.js` 49/49；`tests/mcp/run.js` 23/23；`tests/workbench/e2e.js` 24/24；`prototypes/workbench-query/e2e.js` 20/20；`verify-r1.mjs` 52 passed；`verify-r2.mjs` 27 passed。

## 5. 独立审查返工（按轮次追加）

### 5.1 第 1 轮（首轮审查 `R3-REVIEW.md` A01–A09，结论：不通过 → 逐项返工）

| 项 | 级别 | 返工内容 | 验证 |
|---|---|---|---|
| A01 | 高 | 嵌套 `APPLY` 可见性改按「书写该 APPLY 的模板所属模块」判定：`expandApply(apply, mod, ctx, frames, parentEnv, fromMod)` 新增 `fromMod`，可见性检查用 `visMod = fromMod || mod`，嵌套展开传 `tpl.ownerMod`（生成物归属仍为最外层调用方 `mod`）；规范 §3.2 同步 | `tests/r3/run.js` R3-E01（同模块私有 Helper 合法）、E02（调用其他模块未导出模板仍 `E_TEMPLATE_UNDEFINED`，`related` 为外层帧）、E03（嵌套调用他模块已导出模板合法）；原 B07 仍报 `E_TEMPLATE_UNDEFINED` |
| A02 | 高 | `$p` 注入的字面量/枚举字面量不再被卫生改名：新增 `cloneArgLit`，`cloneExpr`/`cloneTerm` 的 `spec.kind === 'lit'` 分支改用它；模板体内直接书写的字面量/枚举值仍走 `cloneLit` 改名；规范 §5.2 增补；§11.4 新增 `inj-enum`/`inj-enum-bad` | R3-E04（注入 `Color` 枚举 `@Red` 落在 `Color` 类型列，`Red__Mark_1='Shade__Mark_1'` 不干扰）、E05（注入 `@Red` 用于 `Inner` 列 → `E_TYPE_MISMATCH`，不再被静默捕获）、E06（体内 `@Red` 仍改名 `Red__Keep_1`；体内 `@Red` 对调用方列报 `E_TYPE_MISMATCH`）；`r3-spec-examples` 14/14 |
| A03 | 中 | 规范 §8 摘表整体重写为与 `HOST-API-V1.md` §3 同口径的 15 行（S4）；`verify-r3.mjs` 新增机械核对：§8 15 行方法名/顺序 = `src/host/api.js` `METHODS`；读写归类与 `HOST-API-V1.md` §3 逐方法一致（`save.load` 写、`save.replay` 只读等）；关键字段（`analyze.impact` 含 `affectedOperations`/`affectedRules`、`analyze.explainUnavailable` 入参 `command`/`args?`、`workspace.validate` 含 `workspaceId`/`evalLimit`、`workspace.open` 含 `savePath?`/`instanceId`、`save.save`/`save.load` 含 `expectedRevision`、`save.save` data 含 `formatVersion`、`command.execute` 写 + data `result`） | `verify-r3.mjs` 46/46（新增 4 项全过；N02/N03 收尾后 49/49） |
| A04 | 低 | `src/mcp/server.js`：`tools/call` 按已发布 `inputSchema` 严格校验（`schemaTypeOf`/`validateArgs`）：缺必填 → `missing_required`、未声明字段 → `unknown_property`、类型不符 → `invalid_type`、数组元素 → `invalid_item_type`，统一 `-32602 E_MCP_INVALID_PARAMS` 并附 `{tool, field, reason, expected, actual}`；非字符串 `params.name` 直接拒绝；`server/discover` capabilities 去掉 `prompts`（只宣告 `tools`/`resources`）；规范 §9 增补（S5） | `tests/mcp/run.js` 23/23：MCP-01 断言 capabilities 键集合为 `['resources','tools']`；MCP-12 第 3 子项改为 Host 层缺参（`chalk_validate, {}` → `ok:false, E_ARG_MISSING`）；新增 MCP-23（多余字段/缺必填/类型不符/数组元素/非字符串 `name` → `-32602 E_MCP_INVALID_PARAMS`，合法对照 `ok:true`） |
| A05 | 低 | 内容包内 `$param` 改报 `E_PARSE_UNEXPECTED`：`parser.js` `parseLiteral` 开头与 `parseContent`（表名/行名/数据值/名称/版本位置）遇 `param` 且非 TEMPLATE 上下文时抛 `E_PARSE_UNEXPECTED` | R3-E13：行名、数据值、名称、版本四位置均为 `E_PARSE_UNEXPECTED`（phase `load`） |
| A06 | 低 | 非字符串 `IMPORT` 路径改报 `E_MODULE_IMPORT`：parser IMPORT 分支改为 `p.type !== 'string'` → `E_MODULE_IMPORT`，span 固定 `IMPORT` 关键字 token（`ik`） | R3-E14：`IMPORT lib` / `IMPORT 42` / `IMPORT @Path` 均 `E_MODULE_IMPORT`、`phase:'load'`、`line 2 col 1` |
| A07 | 低 | `E_MODULE_CYCLE` 的 `related` 用真实 `IMPORT` 位置：`modules.js` 新增平行栈 `stackSpans` 与 `cycleRelated`，首节点用触发回边的 `imp.span`，其余用各层入栈 `IMPORT` span（**注：该版行列跨文件错配，已在 §5.2 N01 修正**）；模板重名补充：同模块重复（`modLocal`）与跨模块重复均 `related` 指向前一份 `template-decl`（前一份已有 span）；规范 §3.1/§3.2/§6 同步（S6） | R3-B01（自导入 `related[0] = {kind:'import-cycle',file:'main.chalk',line:2,col:1}`）、B06（跨模块重名定位 `main.chalk:3:1` + related `lib.chalk:3:1`）、E07（三方环三文件真实 IMPORT 位置，顺序 main→b→c）、E08（同模块重名） |
| A08 | 低 | 文档数字与证据修正：`README.md:54-59` 行数/计数按实测更新（`src/` 18 文件 7,829 行（N01 收尾后实测）；`tests/conformance/` 6 文件 1,377 行 273 项；`workbench/` 4 文件 1,621 行；`tests/r3` 49、`tests/mcp` 23）；`R3.md` A2 改指 C01–C03/C12 + E04–E06，A4 改指 C07–C12 + D03 + E12（原 C13–C15 不存在）；`R3.md` §6 新增偏差 #6 登记 MCP 无 `explain` 工具（工具集 9 个只读工具，`analyze.explainUnavailable` 仅在 Host/Workbench 白名单） | 行数用 node 实测复核；编号在 `tests/r3/run.js` 可检索；`verify-r3.mjs` 全过 |
| A09 | 低 | 测试与偏差补齐：新增 R3-E09（`E_TEMPLATE_ARITY` 嵌套 APPLY span/消息/related）、E10（`E_TEMPLATE_CYCLE` 消息 `T1 -> T2 -> T1`、related 帧由外到内）、E11（环优先于深度：16 层链无环通过，T16→T1 与 T16→T16 均 `E_TEMPLATE_CYCLE`、related 16 帧）、E12（生成规则进入 `strata` 与 `depGraph.rules`）；C08/C09 补 `phase:'load'` 与动态源文定位断言；`R3.md` §6 偏差 #3 更新（capabilities 不再宣告 prompts，`prompts/list` 仍 `-32601`）、#4 补 405 `E_WB_METHOD`/404 `E_WB_NOT_FOUND`/500 `E_WB_INTERNAL` | `tests/r3/run.js` 49/49；`tests/mcp/run.js` 23/23 |

### 5.2 第 2 轮（复审 `R3-CLOSURE-REVIEW.md` 结论：有条件通过；N01–N05 收尾）

复审确认 A01–A06、A08、A09 真实修复；A07 部分修复并新发现 N01–N05。逐项收尾：

| 项 | 级别 | 返工内容 | 验证 |
|---|---|---|---|
| N01 | 中 | `src/sema/modules.js` `cycleRelated(idx, backSpan)`：`related[i]` 改为配对「节点 i 自己文件发出的环内 `IMPORT`」——非末节点用 `stackSpans[i+1]`（位于文件 `stackRels[i]`），末节点用 `backSpan`（触发回边，位于当前文件）；不再混用上一节点文件的 span。规范 §3.1/§6 措辞收敛为「该节点文件发出的环内 IMPORT」 | `R3-E07` 改为互异行号：三方环 main:5 / b:8 / c:11（`err` 在 `c.chalk:11:1`，`related` 三条各为其文件真实 `IMPORT`），新增两方环 main:5 / b:3（`related` 不再错配）；另以评审原复现（main:5/b:3、main:5/b:21、子目录环、自导入）手工探针复核均正确 |
| N02 | 低 | 规范 §8 `objects.describe` 的 `data` 改为「扁平对象，无 `object` 包装；字段见 `HOST-API-V1.md` §4.2」，`objects.list` 输入补 `kinds?: string[]`、`filter?: string`；`verify-r3.mjs` 新增「§8 每行 input/data 覆盖 `HOST-API-V1.md` §3 同格全部反引号标识符」与 describe 扁平/类型注记检查 | `verify-r3.mjs` 49/49（新增 3 项全过；反引号标识符核对为 host ⊆ spec 全格，15×2 格 0 漂移） |
| N03 | 低 | 规范 §2.4 注明模板体内 `MODULE`/`IMPORT`/`EXPORT`、嵌套 `TEMPLATE` 均报语法期 `E_PARSE_UNEXPECTED`；§6 删除 `E_MODULE_IMPORT` 的「或模板体内非法导入处」并单独注明；§7 `E_MODULE_IMPORT` 触发描述删除「模板体」并注明（与 `src/core/parser.js`、既有 `R3-A05` 一致） | `verify-r3.mjs` 新增规范口径检查；`tests/r3` 49/49（`R3-A05` 仍为 `E_PARSE_UNEXPECTED`） |
| N04 | 低 | `tests/r3/run.js` R3-E04 增补 atom 实参位置正例（`RULE $r(id) { $t(id, $e) }`，注入 `@Red` 落调用方 `Color` 列成功且 `Red__Mark_1='Shade__Mark_1'`）；R3-E05 增补 atom 位置负例（注入 `@Red` 落模板内同名 `Inner` 列 → `E_TYPE_MISMATCH`、span 指向 APPLY、消息前缀 `模板 Bad2 展开产物: `） | 在副本上把 `src/sema/template.js` `cloneTerm` 分支 `cloneArgLit` 回退为 `cloneLit` 的变异：`R3-E04`/`R3-E05` 双失败（47/49） |
| N05 | 提示 | `R3-E11` 消息断言改为 `/^模板展开循环: T1 -> T2 -> /` 且 `/-> T1$/`（去掉恒真析取） | `tests/r3/run.js` 49/49 |

收尾后九条命令重跑：54 / 273 / 49 / 23 / 24 / 20 / 52 / 27 / 49 全绿；`R3.md` §7 与 `docs/README.md` 已记录关闭。

### 5.3 关闭结论

- 第 2 轮复审建议「完成 N01–N04（及 N05 顺手）后直接关闭 R3，无需再走完整复审」；收尾项已逐项验证（含 N01 异行号探针、N04 变异验证），R3 关闭，进入 R4。
