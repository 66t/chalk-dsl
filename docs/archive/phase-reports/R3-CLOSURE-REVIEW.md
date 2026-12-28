# R3 复审报告（第二轮独立复核 · A01–A09 返工验收）

> 复审日期：2026-12-27
> 复审对象：首轮审查 `docs/archive/phase-reports/R3-REVIEW.md`（结论不通过，A01–A09）的返工结果；返工记录 `docs/archive/phase-reports/R3-REWORK.md` §5.1、规范修正 S4–S6；改动文件 `src/sema/template.js`、`src/sema/modules.js`、`src/core/parser.js`、`src/mcp/server.js`、`tests/r3/run.js`（E01–E14）、`tests/mcp/run.js`（MCP-01/MCP-12/MCP-23）、`docs/spec/CHALK-R3-SUBSET.md`、`scripts/verify/verify-r3.mjs`、`docs/archive/phase-reports/R3.md`、`docs/archive/phase-reports/R3-REWORK.md`、`README.md`、`docs/README.md`。
> 复审方式：**不采信返工记录的自述**——本人独立重跑九条基线命令，自写 8 个探针脚本（语言层、Host/文档、MCP stdio 子进程、上限/LIMIT、模板原子位置、规范 §8 机械核对、两套变异注入），并在**仓库内临时副本**上对实现做「回退式变异」以证明新测试具备失败注入能力。
> 审查者：妙手（CatPaw）内部独立复审子代理（与实现者无共享上下文）；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；Windows 10 + PowerShell 7；工作目录 `E:\秘契资料\研究课题\[引擎]DRPG`（零第三方依赖、CommonJS）。
> 落盘说明：所有探针脚本与夹具均置于项目根内的临时目录 `.tmp-closure-probe/`，复现完成后已整体删除；**除本报告外未修改仓库任何文件**（`src/`、`tests/`、`workbench/`、`docs/spec/`、`docs/HOST-API-V1.md` 均未改动，`git status --short -- .` 仍只输出 `?? ./`，该工作区在上级 git 仓库中未被跟踪，故无法做历史 diff）。

---

## 1. 结论先行

**总评：有条件通过**——A01–A06、A08、A09 确认真实修复（其中 A03 主体已修，残留 1 处低危文档口径 N02）；A07 仅部分修复（遗留 1 中 N01）；另发现 3 项低危（N03 规范口径、N04 测试防护缺口、N05 断言提示）。**无阻断/高严重度遗留。** 建议先完成 N01–N04 四项收尾（一次提交内可完）即可关闭 R3。

【事实】九条基线命令本人实跑全绿，数字与 `README.md:56`、`docs/README.md:76/87/88`、`R3.md` §5、`R3-REWORK.md` §4 **逐项一致**（见 §2）：

```text
tests/run.js                 54 / 54 / 0         tests/mcp/run.js              23 / 23 / 0
tests/conformance/run.js    273 / 273 / 0       tests/workbench/e2e.js        24 / 24 / 0
tests/r3/run.js              49 / 49 / 0         prototypes/workbench-query    20 / 20 / 0
verify-r1.mjs                52 passed, 0 failed
verify-r2.mjs                27 passed, 0 failed
verify-r3.mjs                46 passed, 0 failed
```

【事实】两条高严重度（A01、A02）**确认彻底修复**，本人用与首轮不同的夹具独立复现（§3）：

- A01：`导出模板→同模块私有 Helper`（跨模块、同模块、三级、传递导入）全部放行，生成物仍归属最外层调用方模块（`Stash.module='app'`，`span` 钉在最内层 `APPLY`）；`导出模板→他模块未导出模板` 仍报 `E_TEMPLATE_UNDEFINED`，消息与 span 均指向**书写方模块** `lib`（不再是 `app`）。
- A02：`$p` 注入的 `@Red` 在调用方枚举列上成功且保持 `EnumLit.name='Red'`；注入 `@Red` 落到模板内同名枚举列**报 `E_TYPE_MISMATCH`**（首轮是静默改型通过）；模板体内直接书写的 `@Red` 仍改名 `Red__Keep_1`；注入的数值/字符串/布尔、`LIMIT $p`（正例 5 生效、负数/字符串 → `E_TEMPLATE_ARG`）均正常。

【事实】A04（MCP 严格校验）、A05（内容包 `$param`）、A06（IMPORT 非字符串路径）、A08（文档数字与证据）、A09（测试与偏差登记）**均确认真实修复**（§3）。

【事实】遗留问题（均已在 §4 给出复现与定位）：

| 编号 | 级别 | 问题 | 定位 |
|---|---|---|---|
| N01 | **中** | A07 未修完：`E_MODULE_CYCLE` 的 `related` 把「节点文件」与**上一节点文件的** `IMPORT` 行号拼接，环上各文件 `IMPORT` 行号不同时指向不存在/错误位置；`R3-E07`/`R3-B01` 因各文件同一行号而掩盖 | `src/sema/modules.js:62-70`；`tests/r3/run.js:793-810` |
| N02 | 低 | A03 残留 1 处事实错误：规范 §8 称 `objects.describe` 的 `data` 是 `{ object }` 结构，实际与 `HOST-API-V1.md` §4.2 均为**扁平对象**；§8 的 `objects.list` 输入缺类型注记。`verify-r3.mjs` 的关键字核对覆盖不到这些单元格 | `docs/spec/CHALK-R3-SUBSET.md:225`（另 `:224`）；`verify-r3.mjs:228-237` |
| N03 | 低 | 规范 §6/§7 与实现不一致（遗留，非本轮引入）：模板体内 `IMPORT` 实现报 `E_PARSE_UNEXPECTED`（`tests/r3/run.js:124-132` 钉住），规范把「模板体内非法导入」归入 `E_MODULE_IMPORT` | `docs/spec/CHALK-R3-SUBSET.md:191`、`:199`；`src/core/parser.js:237` |
| N04 | 低 | 测试防护缺口：`cloneTerm` 的注入字面量分支（规则原子目标实参位置）无回归覆盖——把它改回 `cloneLit` 后 49 项全绿；实现本身正确 | `src/sema/template.js:194` |
| N05 | 低（提示） | `R3-E11` 的消息断言第二个析取恒真（`/T1 -> .*T1/`），等价于只断言了行号与 `related` 帧数；变异证明该用例仍能抓「深度优先」回归 | `tests/r3/run.js:888` |

【意见】**可以关闭 R3，但建议先完成 N01–N04 四项低成本的收尾修正**（N01 需同时把 `R3-E07` 改成各文件不同行号以免继续掩盖；N02/N03 为文档口径；N04 补一条 atom 位置注入枚举字面量的断言）。N01 不影响运行结果与错误码，但诊断坐标指向不存在的行，属 R3-4「诊断精度」交付物，不宜带进 R4。上述四项均为可在一次提交内完成的小改，改后重跑九条命令即可关闭 R3，**无需再走一轮完整复审**（可抽检 N01 的异行号用例）。

---

## 2. 复审基线与已执行命令

### 2.1 实测输出（本人实跑，2026-12-27）

```text
$ node tests/run.js
SUMMARY total=54 passed=54 failed=0 skipped=0                       exit=0
$ node tests/conformance/run.js
[spec-examples] total=17 passed=17 failed=0
[matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0
[api] total=29 passed=29 failed=0
[r3-spec-examples] total=14 passed=14 failed=0
[host-v1] total=119 passed=119 failed=0
CONFORMANCE total=273 passed=273 failed=0 coverageFailures=0        exit=0
$ node tests/r3/run.js
R3-TESTS total=49 passed=49 failed=0                                exit=0
$ node tests/mcp/run.js
MCP-TESTS total=23 passed=23 failed=0                               exit=0
$ node tests/workbench/e2e.js
WORKBENCH-E2E total=24 passed=24 failed=0                           exit=0
$ node prototypes/workbench-query/e2e.js
共 20 项：通过 20，失败 0                                            exit=0
$ node scripts/verify/verify-r1.mjs
R1 SELF-CHECK: 52 passed, 0 failed                                  exit=0
$ node scripts/verify/verify-r2.mjs
R2 SELF-CHECK: 27 passed, 0 failed                                  exit=0
$ node scripts/verify/verify-r3.mjs
R3 SELF-CHECK: 46 passed, 0 failed                                  exit=0
```

### 2.2 与文档数字的一致性核对

| 处 | 声明 | 实测 | 结论 |
|---|---|---|---|
| `README.md:56` | `src/` 18 文件 7,828 行 | 18 / 7,828（node 逐文件物理行数） | 一致 |
| `README.md:56` | `tests/conformance/` 6 文件 1,377 行、273 项（spec 17 / matrix 94 / api 29 / r3-spec 14 / host-v1 119） | 6 / 1,377；273 = 17+94+29+14+119 | 一致 |
| `README.md:56` | `workbench/` 4 文件 1,621 行 | 4 / 1,621 | 一致 |
| `R3.md` §5 | 54/273/49/23/24/20/52/27/46 | 同 §2.1 | 一致 |
| `R3-REWORK.md` §4 | 同上（返工后一行） | 同 §2.1 | 一致 |
| `docs/README.md:76/87/88` | 54/273/49/23/24/46；`tests/r3` 49 项含 E01–E14；`tests/mcp` 23 项 | 一致（`tests/r3/run.js` 实测 49 个 `test(`，含 E01–E14） | 一致 |

### 2.3 探针清单（均在项目根内 `.tmp-closure-probe/`，已删除）

| 探针 | 覆盖 | 规模 |
|---|---|---|
| `probe-lang.js` | A01（7 组夹具）、A02（5 组）、A05（6 组）、A06（12 组）、A07（10 组） | 约 60 个断言点 |
| `probe-limit.js` | `LIMIT $p` 正例、模板体 200/201、总量 2000/2100 边界与定位 | 6 组 |
| `probe-atom.js` | `cloneTerm` 注入枚举字面量（atom 实参位置）正/负例 | 2 组 |
| `probe-docs.js` | A03 三方逐格表比对 + Host 直调 data 形状；A08 计数与测试编号 | 全表 15×3 格 |
| `probe-verify3.js` | 复刻 `verify-r3` §8 机械核对，做 4 个变异检验其检出能力 | 4 组变异 |
| `probe-mcp.js` | 真实 stdio 子进程：A04 全部拒绝项 + 合法对照 + capabilities + `prompts/list` | 20+ 请求 |
| `probe-mutation.js` / `probe-m6.js` | 在 `src`+`tests/r3` 的**副本**上做 7 次回退式变异，确认新测试能失败 | 7 组变异 |

---

## 3. A01–A09 逐项独立复核

### A01【高】嵌套 `APPLY` 可见性按书写方模块判定 —— **确认修复**

实现复核：`src/sema/template.js:357` `expandApply(apply, mod, ctx, frames, parentEnv, fromMod)`；`:360` `const visMod = fromMod || mod;`；`:376-378` 用 `visMod.rel/visMod.name` 判定并拼消息；`:432` 嵌套传 `tpl.ownerMod`，生成物仍写入 `mod.name`（`:437`）。规范 §3.2 第 96 行已同步写明该口径。

独立探针输出（`probe-lang.js`）：

```text
A01-A 导出模板 → 同模块私有 Helper（跨模块 APPLY）
  OK | tables=Stash,Extra__Main_1 | Stash.module=app | Extra__Main_1.module=app
       Stash.span={"file":"lib.chalk","line":9,"col":3}          ← 最内层 APPLY
A01-B 导出模板 → 他模块未导出模板
  E_TEMPLATE_UNDEFINED phase=load lib.chalk:6:3 | 模板 Priv 未导出，不能从模块 lib 使用
  related=[{"kind":"expansion","template":"Pub","file":"main.chalk","line":4,"col":1}]
A01-C 导出模板 → 他模块已导出模板
  OK | tables=Stash | module=app
A01-E 传递可见性（app 只 IMPORT lib，lib.Pub 嵌套调用 x.chalk 的导出模板）
  OK | tables=Stash | module=app
A01-F app 顶层直接 APPLY lib 私有模板
  E_TEMPLATE_UNDEFINED main.chalk:3:1 | 模板 Helper 未导出，不能从模块 app 使用
A01-G 三级 app→lib.Pub→lib2.Mid(导出)→lib2.Priv(私有)
  OK | tables=X | module=app
```

- 三组要求判据全部符合：同模块私有 Helper 成功、他模块未导出模板 `E_TEMPLATE_UNDEFINED`、嵌套调用他模块已导出模板成功；生成物归属仍为最外层调用方 `app`。
- 额外确认**没有放松**：`A01-F`（顶层直接调用私有模板）仍被拒，消息中的模块名正确。
- 规范 §3.2「M 是书写该 APPLY 的模块：模块顶层的 APPLY 记为所在模块；模板体内的嵌套 APPLY 记为外层模板的所属模块；生成物归属仍按 §3.3」与实现逐句一致。

### A02【高】`$p` 注入字面量/枚举字面量不被卫生改名 —— **确认修复**

实现复核：`src/sema/template.js:130-135` `cloneLit`（改名，模板体内直接书写用）、`:137-144` `cloneArgLit`（原样，注入用）；注入消费点 `:152`（`cloneExpr` 的 `ParamRef`）与 `:194`（`cloneTerm` 的 `ParamRef`）均用 `cloneArgLit`；`LIMIT $p` 在 `:230-233` 只取数值不改名。规范 §5.2 第 173 行已增补该口径，§11.4 新增 `inj-enum` / `inj-enum-bad` 两个模型（`r3-spec-examples` 实测 14/14）。

独立探针输出（`probe-lang.js` / `probe-limit.js` / `probe-atom.js`）：

```text
A02-1 注入 @Red 落调用方 Color 列
  OK | rhs={"kind":"EnumLit","name":"Red"}  enumValueType={"Red":"Color",...,"Red__Mark_1":"Shade__Mark_1"}
A02-2 注入 @Red 用于模板内 Inner 列
  E_TYPE_MISMATCH main.chalk:9:1 | 模板 Bad 展开产物: 比较两侧类型不一致: Inner__Bad_1 / Color
A02-3 模板体内直接书写 @Red
  OK | enumValueType={...,"Red__Keep_1":"Inner__Keep_1"} | rhs EnumLit name="Red__Keep_1"
A02-4 LIMIT $p：APPLY Q(5,7,"hi") → query.limit=5，where rhs Lit Int 7；
       LIMIT 负数 → E_TEMPLATE_ARG；LIMIT 字符串 → E_TEMPLATE_ARG
A02-5 注入 Bool/String 到规则与约束 → OK
V1 atom 实参位置注入 @Red 落调用方列 → OK，arg=@Red
V2 atom 实参位置注入 @Red 落模板内 Inner 列 → E_TYPE_MISMATCH（期望 Inner__M_1，实际 Color）
```

- 首轮「静默改型」场景（注入 `@Red` 落在 `Inner` 列）现在**报错**而不是改名通过，捕获被消除。
- 注入路径的数值/字符串/布尔/LIMIT 参数均未回归；模板体内直接书写的枚举字面量仍走改名路径。
- `R3-E04/E05/E06` 与 `§11.4` 两个块真实覆盖上述正反例（并被变异探针 M2 证明有失败注入能力，见 §3.9）。

### A03【中】规范 §8 ↔ `HOST-API-V1.md` §3 ↔ 实现 三方核对 —— **基本修复，残留 1 处事实错误（N02）**

本人自写三方逐格比对（`probe-docs.js`，15 行 × 读写/输入/`data` 三列）：

```text
methods(api.js) = workspace.validate, workspace.open, workspace.close, workspace.list, objects.list,
                  objects.describe, table.read, query.run, command.dryRun, command.execute,
                  analyze.explainUnavailable, analyze.impact, save.save, save.load, save.replay
spec8 rows = 15   host3 rows = 15
spec8 order == methods : true     host3 order == methods : true
读写归类差异 = 0 []
```

首轮 9 处差异（`workspace.open` 归类/字段、`save.load` 只读→写、`analyze.impact` 缺 `affectedOperations`、`save.*` 入参、`explainUnavailable` 入参、`validate` 双入参、`query.run` 缺 `nextCursor/revision`）**全部消除**，并由 Host 直调复核：

```text
workspace.open     → data keys = workspaceId,instanceId,revision,system,contentPack,saveSummary
objects.describe   → data keys = kind,name,module,storage,columns,keys,span   （无 .object 包装）
explainUnavailable → command 可用（E_COMMAND_UNKNOWN）；仅传 query → E_ARG_MISSING 缺少 command
analyze.impact     → data keys 含 affectedOperations / affectedRules / affectedViews
workspace.validate(workspaceId) → ok=true, data keys = valid,diagnostics,summary
save.load (allowWrite:false)    → E_PERMISSION_DENIED   （§8 已标「写」）
query.run          → data keys 含 nextCursor, revision
workspace.list     → 每项 keys = workspaceId,revision,systemFile,contentFile,modules,summary
```

`verify-r3.mjs` 机械核对的**检出能力**（复刻其逻辑做 4 个变异，`probe-verify3.js`）：

```text
当前文档三项检查 = true,true,true
变异1（save.load 写→只读）        → true,false,false     （检出）
变异2（workspace.list/close 顺序对调）→ false,false,true （检出）
变异4（describe 的 data 单元格改成完全不实描述）→ true,true,true （未检出）
```

结论：该机械核对**能失败**（顺序与读写归类、关键字段三者都很硬），但只比对 `rwBase` + 少量关键字，**覆盖不到单元格级文本**——这正好解释了 N02 的 `{ object }` 错误为何漏网。

**N02【低】残留**：`docs/spec/CHALK-R3-SUBSET.md:225` 写「对象详情（`{ object }` 结构见 `HOST-API-V1.md` §4.2）」，而 `HOST-API-V1.md` §3 第 79 行写「对象详情（见 §4）」、§4.2 与实现 `src/host/api.js:719-728`（`_ok(data)` 直接把 `_findObject` 结果放进 `data`）都是**扁平对象**，`data.object` 不存在（实测 `has .object = false`）。另 `:224` 的 `objects.list` 输入缺 `kinds?: string[]`、`filter?: string` 类型注记（不矛盾，但与 `HOST-API-V1.md:78` 不完全同形）。
建议：改 `:225` 为「对象详情（扁平结构见 `HOST-API-V1.md` §4.2）」、`:224` 补类型注记；可选把 `verify-r3.mjs:228-237` 扩展为对 `input`/`data` 两列做归一化整格比对（或对全部 15 行加入一组「HOST §3 的关键词必须出现在 §8 同格」的机械核对），以免再出现单元格级漂移。

### A04【低】MCP `tools/call` 严格校验 + 非字符串 `name` + capabilities —— **确认修复**

实现复核：`src/mcp/server.js:183-224` `schemaTypeOf`/`validateArgs`（required 缺失 → `missing_required`、未声明字段 → `unknown_property`、顶层类型 → `invalid_type`、数组元素 → `invalid_item_type`）；`:407-448` `handleToolsCall` 先拒绝非字符串 `name`（`:410-413`），再按 `tool.inputSchema` 校验（`:428-438`），统一 `-32602 E_MCP_INVALID_PARAMS`；`:383-393` `capabilities` 只含 `tools`/`resources`（无 `prompts`）；`prompts/list` 落入 `default` → `-32601 E_MCP_UNKNOWN_METHOD`。规范 §9 第 260–262 行已同步（S5）。

真实 stdio 子进程探针输出（`probe-mcp.js`，`CHALK_ROOT` 指向项目内临时夹具）：

```text
capabilities keys = resources,tools | protocolVersion= 2026-07-28
prompts/list error = {"code":-32601,"message":"Method not found: prompts/list","data":{"code":"E_MCP_UNKNOWN_METHOD","method":"prompts/list"}}
tools = 9 chalk_validate,chalk_open,chalk_list_objects,chalk_describe_object,chalk_read_table,chalk_query,chalk_dry_run,chalk_impact,chalk_workspace_list
[合法查询]                                        result ok=true  isError=false
[多余字段 bogus]            -32602 E_MCP_INVALID_PARAMS field=bogus reason=unknown_property
[原型键字段 constructor]    -32602 E_MCP_INVALID_PARAMS field=constructor reason=unknown_property
[缺必填 query]              -32602 ... field=query reason=missing_required expected=string
[缺必填 workspaceId]        -32602 ... field=workspaceId reason=missing_required
[workspaceId=42]            -32602 ... field=workspaceId reason=invalid_type expected=string actual=integer
[limit="5"]                 -32602 ... field=limit reason=invalid_type expected=integer actual=string
[limit=1.5]                 -32602 ... field=limit expected=integer actual=number
[systemPaths=['main.chalk',7]] -32602 ... field=systemPaths[1] reason=invalid_item_type expected=string actual=integer
[systemPaths=[null]]           -32602 ... field=systemPaths[0] reason=invalid_item_type actual=null
[chalk_workspace_list {foo:1}] -32602 ... field=foo reason=unknown_property
[arguments 为数组]             -32602 ... (data 仅 {code,tool})
[name=["chalk_workspace_list"]] -32602 field=name reason=invalid_type expected=string actual=array
[name={"n":1} / null / 123 / true] 同上（actual=object / null / integer / boolean）
[缺失 name]                     -32602 field=name ... actual=undefined
[对照 read_table filter+orderBy 对象数组] result ok=true
[对照 dry_run args 对象]                   result ok=false code=E_COMMAND_UNKNOWN（业务错误）
[对照 chalk_workspace_list {}]             result ok=true
```

对照工具 `inputSchema` 逐项检查**未见过严/过松**：`limit` 为 `integer`（`1.5` 判 `number` 拒，符合声明）、`number` 允许 `integer`（`:210`）、`filter`/`args` 声明 `object`（数组被拒，符合）、`orderBy` 声明 `array` 无 `items`（不校验元素，符合）、`chalk_validate` 无 `required`（单靠 schema 表达不了「二选一」，故留 Host 兜底）。`chalk_open` 的 `required:['systemPaths']` 与 `src/host/api.js:608` `_loadFromInput` 一致（实测缺 systemPaths 无法打开）。
小疵（不影响拒绝行为，可顺手改）：`arguments` 非对象时的错误 `data` 只有 `{code,tool}`，缺 `field/reason`（`src/mcp/server.js:424-426`），与 §9 列出的形状略有出入。

`MCP-12` 的改动**未掩盖原问题**：原第 3 子项（类型错误透传到 Host）已由 `MCP-23` 第 3 组用例（`chalk_query workspaceId:42`、`limit:'5'`）覆盖；`MCP-12` 保留的项改为「schema 无 required 的 `chalk_validate {}` → Host `E_ARG_MISSING` 为正常结果」，正好覆盖「MCP 最小校验 + Host 兜底」两段，语义未缩水。

### A05【低】内容包内 `$param` → `E_PARSE_UNEXPECTED` —— **确认修复**

实现复核：`src/core/parser.js:491-495`（`parseLiteral` 遇 `param` 且非模板 → `E_PARSE_UNEXPECTED`）、`:818-835`（内容包名称/版本/表名位置）。探针（`probe-lang.js`）：

```text
[数据值位置]      E_PARSE_UNEXPECTED c.chalkc:2:5  | 模板参数 $x 只能出现在 TEMPLATE 体内
[行首 table 名]   E_PARSE_UNEXPECTED c.chalkc:2:1
[名称位置]        E_PARSE_UNEXPECTED c.chalkc:1:14
[版本位置]        E_PARSE_UNEXPECTED c.chalkc:1:26
[正常内容包]      OK
[模块顶层表名 $t] E_PARSE_UNEXPECTED main.chalk:2:7
[模板体内 $t]     OK tables=Gen          ← 未误伤
```

（注：内容包数据行只有「值」，首轮 A05 所说的「行名」实为表名位置，已覆盖。）

### A06【低】非字符串 `IMPORT` 路径 → `E_MODULE_IMPORT` —— **确认修复**

实现复核：`src/core/parser.js:139-142`（`p.type !== 'string'` → `E_MODULE_IMPORT`，span 用 `IMPORT` 关键字 token `ik`）；`error()`（`:76-78`）固定 `phase:'load'`。探针（`probe-lang.js`）：

```text
IMPORT 123 / lib / true / @E / $x / CONCAT("a") / -1 / （缺参数）→ 全部 E_MODULE_IMPORT main.chalk:2:1
缩进 + 注释后：  -- 注释\n   IMPORT 123 → E_MODULE_IMPORT main.chalk:3:4   ← 指向 IMPORT 关键字
IMPORT "ok.chalk"            → OK
越出装载根 / 目标不存在 / 导入内容包 → E_MODULE_IMPORT（span 指向 IMPORT）
```

与规范 §6/§7（`E_MODULE_IMPORT` 项）一致。（另见 N03：规范把「模板体内 IMPORT」也列在该码下，实际由 parser 报 `E_PARSE_UNEXPECTED`，属另一处遗留口径问题。）

### A07【低】诊断精度（环 `related` / 模板重名 / 上限定位）—— **部分修复（N01 中）**

已确认修复的部分：

```text
[同模块重名 第2/4行]  E_SEM_DUPLICATE main.chalk:4:1 | 模块 main 模板名重复 …（首次定义于 main.chalk:2:1）
                      related=[{kind:'template-decl',file:'main.chalk',line:2,col:1}]
[跨模块重名 lib:3/app:5] E_SEM_DUPLICATE main.chalk:5:1 | …（已定义于 lib.chalk:3:1）
                      related=[{kind:'template-decl',file:'lib.chalk',line:3,col:1}]
[模板体 201 未 APPLY] E_TEMPLATE_LIMIT main.chalk:2:1（TEMPLATE 声明行）| 体语句数 201 超过上限 200
[模板体 200]          OK
[总量 2000]           OK tables=2000
[总量 2100]           E_TEMPLATE_LIMIT main.chalk:102:1（第 29 次 APPLY，span=APPLY）| related 帧 2 项
[自导入 main:4]       E_MODULE_CYCLE main.chalk:4:1 | related=[{file:'main.chalk',line:4,col:1}]   ← 正确
```

与规范 §3.2 第 94 行、§6 第 191–192 行一致。

**N01【中】未修完：多文件环的 `related` 行列错配。** `src/sema/modules.js:62-70`：

```js
for (let i = idx; i < stackRels.length; i++) {
  const sp = (i === idx ? backSpan : stackSpans[i]) || null;
  out.push({ kind: 'import-cycle', file: stackRels[i], line: sp ? sp.line : null, col: sp ? sp.col : null });
}
```

`stackSpans[i]` 是**装载节点 i 时**（即节点 i-1 文件里）那条 `IMPORT`，`backSpan` 是**最后一个节点文件里**的 `IMPORT`；而 `file` 取节点 i 自己。于是 `file` 与 `line/col` 来自**不同文件**。实测（`probe-lang.js`）：

```text
[两方环 main:5 / b:3]   E_MODULE_CYCLE b.chalk:3:1
  related=[{file:'main.chalk',line:3,col:1},{file:'b.chalk',line:5,col:1}]
  ↑ main.chalk 第 3 行是空行、其 IMPORT 在第 5 行；b.chalk 只有 3 行，"第 5 行"不存在
[两方环 main:2 / b:20]  related=[{file:'main.chalk',line:20},{file:'b.chalk',line:2}]   ← 两处均错
[三方环 main:3 / b:6 / c:8] related=[{file:'main.chalk',line:8},{file:'b.chalk',line:3},{file:'c.chalk',line:6}]
[子目录环 main:2 / sub/b:3] related=[{file:'main.chalk',line:3},{file:'sub/b.chalk',line:2}]  ← 错
```

主诊断 `file/line/col` 仍正确（指向触发回边的 `IMPORT`），错的是 `related` 的行列。
现有 `R3-B01`（`tests/r3/run.js:154-164`）与 `R3-E07`（`:793-810`）把三个文件的 `IMPORT` 都写在**同一行**（第 2 行 / 第 3 行），因此错配被巧合掩盖——**该测试目前不足以证明 A07 修复**。
建议：
1. `modules.js` 改为「`related[i]` 用节点 `stackRels[i]` 自己文件里通往下一节点的那条 `IMPORT`」：`i < len-1 ? stackSpans[i+1] : backSpan`（自导入/单节点环保持现状即正确）；或改成每条同时给出「import 所在 file/line/col」，不要拼接两个来源。
2. `R3-E07` 改为各文件不同行号（例如 main:3、b:6、c:8，并断言 `related[k].line` 等于该文件真实 `IMPORT` 行），再加一条两方环异行号用例。
3. 规范 §3.1 第 88 行「`line/col` 为该节点进入环的那条 `IMPORT`」语义有歧义（「进入该节点」还是「该节点发出」），按最终实现收敛为一种写法。

### A08【低】文档数字与证据引用 —— **确认修复**

- 计数三项已按实测更新并与本次复测一致（§2.2）。
- `R3.md` §4（A1–A9）引用的测试编号逐条核对：`D01–D03`、`E01–E03`、`C01–C03`、`C12`、`E04–E06`、`C07`、`C08–C09`、`B05`、`C04–C06`、`E09`、`E10–E11`、`E13`、`E14`、`C07–C12`、`D03`、`E12` —— **全部在 `tests/r3/run.js` 存在（49 项：A01–A07 / B01–B11 / C01–C12 / D01–D05 / E01–E14）**，且标题内容与描述相符（首轮指出的 `C13–C15` 已删除）。
- `R3.md` §6 新增偏差 #6 登记「MCP 工具集不含 `explain`」，`README.md:59` 同步登记；`R3-REWORK.md` §5.1 A08 行描述与之相符。

### A09【低】测试与偏差登记 —— **确认修复（附 N05 提示）**

- `R3-E09`（`:825-847`）断言 `E_TEMPLATE_ARITY` 的 `span` 指向**嵌套** `APPLY`（`main.chalk:4:3`）、消息文本、`related` 为外层展开帧——非空转。
- `R3-E10`（`:849-871`）断言 `E_TEMPLATE_CYCLE` 的 span 指向回边 `APPLY`（`:8:3`）、消息 `T1 -> T2 -> T1`、`related` 帧由外到内 `[['T1',10,1],['T2',4,3]]`。
- `R3-E11`（`:873-896`）含 3 个场景（16 层无环通过、`T16→T1`、`T16→T16`），断言 `E_TEMPLATE_CYCLE`、`line=17`、`related` 16 帧。
- `R3-E12`（`:898-917`）断言生成规则进入 `depGraph.rules` 与 `strata[0]`。
- 与既有测试**不冗余**：`E_TEMPLATE_ARITY`/`E_TEMPLATE_CYCLE` 在 `r3-spec-examples` 里仅按「code + phase」断言；`C07` 只测深度、`C08/C09` 测上限（本轮还补了 `phase:'load'` 与「按源文核对 span 行」的断言，见 `:427`、`:446-448`）；E09/E10 补的是 span/消息/`related` 帧序，E11 补的是「环优先于深度」这一顺序，E12 补的是「分层」。互补而非重复。
- `R3.md` §6 偏差 #3 已更新（capabilities 不再宣告 `prompts`；`prompts/list` → `-32601`；MCP-01 断言键集合），#4 已补 `405 E_WB_METHOD`、`404 E_WB_NOT_FOUND`、`500 E_WB_INTERNAL`。
- **N05（提示）**：`tests/r3/run.js:888` 的消息断言 `assert(/T1 -> .*\(.*\)|T1 -> T2 -> /.test(err.message) || /T1 -> .*T1/.test(err.message), …)` 第二个析取恒真（消息必然是 `T1 -> … -> T1`），信息量≈0；不过 `line=17` 与 `related.length===16` 的断言仍有效（见 §3.9 变异 M6）。建议直接断言 `^模板展开循环: T1 -> T2 -> …` 或 `includes('T1 -> T2 -> ')`。

### 3.9 新测试的失败注入能力（变异实验，仓库内副本执行，已删除）

做法：把 `src/` 与 `tests/r3/run.js` 复制到 `.tmp-closure-probe/mut/`，在副本上做「回退式变异」，再跑副本的 `tests/r3/run.js`（基线副本 49/49 全绿）。

| 变异 | 内容 | 结果 | 结论 |
|---|---|---|---|
| M1 | `template.js` `visMod = fromMod \|\| mod` → `= mod`（回退 A01） | 47/49，失败 `R3-E01`、`R3-E02` | A01 测试有牙 |
| M2 | `template.js:152` `cloneArgLit` → `cloneLit`（回退 A02 第一处） | 47/49，失败 `R3-E04`、`R3-E05` | A02 测试有牙 |
| M2b | `template.js:194` `cloneArgLit` → `cloneLit`（回退 A02 第二处） | **49/49 全绿** | **N04：该分支无覆盖** |
| M3 | `parser.js:142` `E_MODULE_IMPORT` → `E_PARSE_EXPECTED` | 48/49，失败 `R3-E14` | A06 测试有牙 |
| M4 | `parser.js:493-495` 删去 `parseLiteral` 的 param 拦截 | 48/49，失败 `R3-E13` | A05 测试有牙 |
| M5 | `modules.js` `cycleRelated` 回退为伪造 `line:1,col:1` | 47/49，失败 `R3-B01`、`R3-E07` | A07 测试有牙（但见 N01：只对同行号有效） |
| M6 | `template.js` 把环检查挪到深度检查之后（真·深度优先） | 48/49，失败 `R3-E11` | A09「环优先」测试有牙 |

---

## 4. 新发现问题

### N01【中】`E_MODULE_CYCLE` 的 `related` 行列跨文件错配，异行号环指向不存在的位置（A07 未修完）

- 事实：见 §3 A07。两方环 `main:5 / b:3` 输出 `[{file:'main.chalk',line:3},{file:'b.chalk',line:5}]`，两处都不对应真实 `IMPORT`；`main:2 / b:20` 输出 `[{file:'main.chalk',line:20},{file:'b.chalk',line:2}]`。
- 复现：

  ```js
  // node -e，cwd = 仓库根
  const { loadModel } = require('./src/core/loader.js');
  const files = { 'main.chalk': 'MODULE main\n\n\n\nIMPORT "b.chalk"\n', 'b.chalk': 'MODULE b\n\nIMPORT "main.chalk"\n' };
  try { loadModel({ systemFile:'main.chalk', systemSource: files['main.chalk'],
          contentSource:'CONTENT PACK "p" VERSION 1;\n',
          resolver: (rel) => ({ rel, source: files[rel] }) }); }
  catch (e) { console.log(e.code, e.file+':'+e.line+':'+e.col, JSON.stringify(e.related)); }
  // → E_MODULE_CYCLE b.chalk:3:1 [{"kind":"import-cycle","file":"main.chalk","line":3,"col":1},
  //                              {"kind":"import-cycle","file":"b.chalk","line":5,"col":1}]
  ```

- 定位：`src/sema/modules.js:62-70`（`stackSpans[i]`/`backSpan` 与 `stackRels[i]` 不同源）；`tests/r3/run.js:793-810`（E07 三文件同一行号，掩盖错配）；`tests/r3/run.js:154-164`（R3-B01 自导入，单节点巧合正确）；`docs/spec/CHALK-R3-SUBSET.md:88`（措辞歧义）。
- 级别理由：不影响判定结果与错误码（主 span 正确），但 `related` 指向文件内不存在或非 `IMPORT` 的行，且返工记录 §5.1 A07 声称「`related` 用真实 IMPORT 位置」与实际不符——诊断精度是 R3-4 交付物，定级**中**。

### N02【低】规范 §8 残留 1 处事实错误（`objects.describe` 的 `data` 形状）与 1 处注记缺失

- 事实/复现：见 §3 A03。`docs/spec/CHALK-R3-SUBSET.md:225` 的 `{ object }` 在实现与 `HOST-API-V1.md` 中均不存在（Host 实测 `data` 键为 `kind,name,module,storage,columns,keys,span`）。
- 定位：`docs/spec/CHALK-R3-SUBSET.md:225`（`:224` 缺类型注记）；`docs/HOST-API-V1.md:78-79`；`src/host/api.js:719-728`；`scripts/verify/verify-r3.mjs:228-237`（关键字核对覆盖不到整格）。

### N03【低】规范 §6/§7 把「模板体内 `IMPORT`」归入 `E_MODULE_IMPORT`，实现报 `E_PARSE_UNEXPECTED`

- 事实：`TEMPLATE T($x) BEGIN IMPORT "a.chalk"; … END` 实测 `E_PARSE_UNEXPECTED main.chalk:2:22 | 模板体不支持的语句 IMPORT`；`tests/r3/run.js:124-132`（R3-A05）就是按 `E_PARSE_UNEXPECTED` 钉住的。
- 定位：`docs/spec/CHALK-R3-SUBSET.md:191`（「或模板体内非法导入处」）、`:199`（「导入的是内容包/模板体」）；`src/core/parser.js:237`。
- 说明：该不一致首轮未见（A06 只覆盖非字符串路径），本轮 S6 修订 §6 时也未收敛。建议改规范（删去该子句，注明模板体内 `IMPORT` 属语法期 `E_PARSE_UNEXPECTED`）或改实现，二选一。

### N04【低】`cloneTerm` 注入字面量分支无回归覆盖

- 事实：变异 M2b（`src/sema/template.js:194` `cloneArgLit` → `cloneLit`）后 49 项全绿；实现本身正确（我的 `probe-atom.js` V1/V2：atom 实参位置注入 `@Red` 落调用方列 → OK 且 `EnumLit.name='Red'`；落模板内 `Inner` 列 → `E_TYPE_MISMATCH`）。
- 定位：`src/sema/template.js:194`；`tests/r3/run.js:714-791`（E04/E05 只覆盖 `Compare` 位置）。
- 建议：在 E04/E05 各加一条「`RULE $r(id) { $t(id, $e) }`」形式（atom 实参位置）的断言。

### N05【低/提示】`R3-E11` 的消息断言有恒真析取

- 定位：`tests/r3/run.js:888`。见 §3 A09。

---

## 5. 回归与对抗抽查（首轮已核实项是否被破坏）

| 抽查项 | 结果 |
|---|---|
| R1/R2 冻结语义 | `verify-r1.mjs` 52/52、`verify-r2.mjs` 27/27、`tests/run.js` 54/54、`tests/conformance` 273/273、原型 20/20 全过；两脚本的 R3 相位改动经静态核对**仅限** `apiVersion='1.0'`、`src` 顶层目录加 `mcp`、`workbench/`+`src/mcp/` 存在性、`API_VERSION`、Host 方法数 15 五类，语义断言（`languageVersion==='0.9-r1'`、存档校验和/动作日志、规范示例 ≥15、矩阵 13 项 Must、查询 API 契约、原型边界）均未改动 |
| `$p` 注入对数值/字符串/LIMIT 的回归 | 正常（A02-4、`probe-limit.js`：`LIMIT $p=5` → `query.limit=5`；注入 `Int 7`/`String "hi"`/`Bool true` 均正确） |
| 嵌套 APPLY 改动对跨模块导出/传递导入的影响 | 正常（A01-C/E/G 均成功且归属 `app`）；顶层直接调私有模板仍被拒（A01-F） |
| 模块环 `related` 边界 | 自导入正确；两方/三方/子目录环在**异行号**时错配（N01） |
| MCP `validateArgs` 与 `inputSchema` 的松紧 | 与 9 个工具的 schema 逐项一致，未见过严/过松（§3 A04）；仅 `arguments` 非对象的错误 `data` 缺 `field/reason` |
| MCP-12 改动是否掩盖原问题 | 未掩盖；原类型错误用例由 MCP-23 覆盖，MCP-12 保留 Host 层缺参通路 |
| 次生问题 | 未发现新增语义/权限/沙箱回归：Host 15 方法、13 字段信封、`allowWrite:false` 拒 `save.load`、Workbench 只读 E2E 24/24、MCP 23/23 全部保持；仓库内无残留 `.tmp-*`（`find tests prototypes workbench docs -maxdepth 3 -name ".tmp*"` 实测 0 项） |

---

## 6. 关闭意见与进入 R4 前建议

1. **R3 可关闭**：首轮 2 高（A01/A02）与 1 中（A03 主体）已真实修复并经独立复现确认；A04–A06、A08、A09 均已闭环；九条基线命令数字与所有文档口径一致。
2. **关闭前建议完成 4 项低成本收尾（N01–N04）**：
   - N01：修 `src/sema/modules.js:62-70` 的 `related` 行号来源；把 `tests/r3/run.js:793-810` 改成**各异行号**并断言 `related[k].line` 落在该文件真实 `IMPORT` 行；同文件 `:88` 规范措辞收敛。
   - N02：改 `docs/spec/CHALK-R3-SUBSET.md:225`（去 `{ object }`）、`:224`（补类型注记）；可选扩展 `verify-r3.mjs:228-237` 的整格/全行核对。
   - N03：规范 §6/§7 关于「模板体内 IMPORT」的表述与实现（`E_PARSE_UNEXPECTED`，已有 `R3-A05`）二选一收敛。
   - N04：在 `R3-E04/E05` 增补 atom 实参位置的注入枚举字面量断言；顺手修 N05 的恒真正则。
3. **整改后重验最小值**：`node tests/r3/run.js`、`node tests/conformance/run.js`、`node scripts/verify/verify-r3.mjs` 三条即可（N01 需另跑一条异行号环探针）；若测试条数变化，同步 `README.md:56`、`docs/README.md:76/87/88`、`R3.md` §5、`R3-REWORK.md` §4 与 `verify-r3.mjs` 中的 `>=` 阈值。
4. **进入 R4 的提示**（非 R3 缺陷，供排期参考）：
   - `verify-r3.mjs` 的 §8 核对只覆盖 `rwBase` + 关键字，建议在 R4 把「规范表 ↔ 契约文档」的比对做成整格、自动化的门禁（避免 N02 这类单元格漂移再次发生）；
   - `E_MODULE_CYCLE` 的 `related` 语义与 `E_TEMPLATE_*` 的 `related` 语义建议在 R4 写进一份「诊断 `related` 统一约定」（当前 `import-cycle` 与 `expansion`/`template-decl` 两种形状混用，前者不带 `template` 字段，跨文件的定位口径也不同）。
