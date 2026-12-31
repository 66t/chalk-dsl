# CHALK v0.1 验收记录（A1–A18）

> **口径说明（2026-12-28 校准）**：本文件 §0 的命令输出与 A1–A18 表中的套件计数为 **R5-7（2026-12-27）时点快照**（当时 conformance 507、错误码 212、R4 214/215）。当前 0.1 开发基线实测为 conformance **514/514**（错误码 104 码 / 208 行为用例）、R4 **225/225**（2026-12-29 M0 F-2 修复后 +10）、R1 **58/58**、run-all **15 套件**、`--with-verify` **20 项**（`FULL-REGRESSION PASS suites=15 passed=15 failed=0`；`suites=20 passed=20 failed=0`）、verify-r0 **7/7**、文档本地链接 **0 断链**（2026-12-29 M0 复跑），权威口径见 [README.md](archive/history/README-VERSION-HISTORY.md) 与 [CHALK-0.1-STAGE-SUMMARY.md](CHALK-0.1-STAGE-SUMMARY.md)。`docs/archive/` 下文件为历史快照，不随后续校准改写；本文件 §0 亦按 2026-12-27 快照保留不改写。

> 依据：`docs/archive/plans/GRL-PROJECT-PLAN.md` §5.7 R5-7、§5.13（验收项—阶段映射）、§6（v0.1 验收清单 A1–A18）。
> 环境：Windows 10.0.19045；PowerShell 7.5；Node.js v24.18.0；零第三方依赖（无 `package.json`/`node_modules`）。
> 实测日期：2026-12-27。实测基线：R5-6 完成后工作树（`1917303`）；本文件在 R5-7 提交时入库。
> 阅读方式：每条给出**验收条件 / 命令 / 实测输出 / 结论**。`--json` 输出在原文为多行缩进，本文为排版压缩为单行（字段与值未改）；长输出以 `…` 表示省略。临时夹具放在 `tests/.tmp-acc/`（测后删除，不入库）。

## 0. 一键复验

```powershell
node scripts/run-all.js               # 14 套件/门禁
node scripts/run-all.js --with-verify # 追加 verify-r1..r5，共 19 项（约 60 s）
```

实测（`node scripts/run-all.js` 全量输出，2026-12-27）：

```
CHALK 全量回归（v0.1 冻结）  套件 14 项
[ 1/14] PASS  R1 核心套件  (866ms)  SUMMARY total=56 passed=56 failed=0 skipped=0
[ 2/14] PASS  R5-2 跨类型示例  (179ms)  EXAMPLES-TESTS total=12 passed=12 failed=0
[ 3/14] PASS  R5-4 黄金集  (243ms)  GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical
[ 4/14] PASS  R2–R5 一致性总入口（含 spec-v0.1 22 / 错误码 212）  (432ms)  CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0
[ 5/14] PASS  R3 语言层（模板/模块/诊断/上限）  (95ms)  R3-TESTS total=49 passed=49 failed=0
[ 6/14] PASS  R4 内核（存档/迁移/重放/并发/证明/影响）  (143ms)  R4: 214/214 passed
[ 7/14] PASS  R4 MCP（只读 + 受控写）  (1092ms)  MCP-TESTS total=33 passed=33 failed=0
[ 8/14] PASS  R4 Workbench E2E（只读 + 写模式七步旅程）  (543ms)  WORKBENCH-E2E total=37 passed=37 failed=0
[ 9/14] PASS  R4 三端一致性（CLI/Workbench/MCP/Host）  (4681ms)  CONSISTENCY total=18 passed=18 failed=0
[10/14] PASS  R2 查询原型 E2E  (94ms)  共 20 项：通过 20，失败 0
[11/14] PASS  R4 性能基准  (6759ms)  PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7
[12/14] PASS  静态扫描（无游戏术语/引擎边界）  (49ms)  SCAN PASS files=25 hits=0
[13/14] PASS  静态扫描自测  (37ms)  SCAN-SELF-TEST total=16 failed=0
[14/14] PASS  R5-1 三案例完整版演示  (128ms)  DEMO PASS：三案例 48 步，291 项断言全部通过（seed=20261227）
FULL-REGRESSION PASS suites=14 passed=14 failed=0 elapsedMs=15347
```

`--with-verify`：R5-4 时追加 `verify-r1..r4` 实测 18 项全部 0 失败（`FULL-REGRESSION PASS suites=18 passed=18 failed=0 elapsedMs=51159`）；R5-8 起接入 `verify-r5.mjs` 后共 **19 项**（`verify-r1..r5`），R5-8 实跑结果见 `docs/archive/phase-reports/R5.md` §5 R5-8。

## 1. 总表

| 验收项 | 主验收阶段 | 结论 | 关键证据（详见对应小节） |
|---|---|---|---|
| A1 解释器前端与静态检查 | R1（R3 补模板/模块） | **通过** | 语法/语义错误带 code+file+line+col 且不装载；`tests/run.js` 56/56、`tests/r3/run.js` 49/49、`tests/conformance` 507/507 |
| A2 静态/存档分离 | R4 | **通过** | 写静态表 `E_WRITE_STATIC`；存档 JSON `tables` 仅 `Inventory,Player` 无静态表行；`tests/r4/run.js` 214/214 |
| A3 查询特性 | R2 | **通过** | `LIMIT` 无 `ORDER BY` → `E_SEM_LIMIT_ORDER`（`<query>:1:1`）；特性矩阵与 212 错误码在 `tests/conformance` 507/507 |
| A4 查询与规则统一 | R2 | **通过** | 查询嵌入规则/操作、视图/递归集成：`tests/conformance` 507/507、`tests/run.js` 56/56、`tests/golden` 10/10 |
| A5 规则语义 | R1（R3 复核） | **通过** | 顺序无关、否定/聚合环拒绝、安全域、键冲突回滚：`tests/run.js` 56/56、`tests/golden`（`battle-rollback` 等） |
| A6 操作事务 | R1（R4 复验） | **通过** | `UNAVAILABLE` 零变化；提交 diff；回滚；存档与 `replay` 逐事实一致（实测 `verified` 全 true） |
| A7 元编程 | R3 | **通过** | 模板生成/卫生/循环/超限/非法宏/溯源：`tests/r3/run.js` 49/49 |
| A8 模块 | R3 | **通过** | 跨模块组合与导入环 `E_MODULE_CYCLE`：`tests/r3/run.js` 49/49、`tests/conformance` spec-v0.1 22/22 |
| A9 3 个必验案例 | R5（R1 最小闭环） | **通过** | `node scripts/demo-three-cases.js` → 48 步 / 291 断言 PASS（seed=20261227） |
| A10 跨类型回归 | R5 | **通过** | `tests/examples/run.js` 12/12（card/dnd/mud/pokemon）；`SCAN PASS files=25 hits=0` |
| A11 可解释 | R4 | **通过** | CLI `explain`/`impact`/`prove` 实测输出；`tests/r4/run.js` 214/214；三端一致性 CONS |
| A12 规范一致 | R5 | **通过** | `tests/conformance/spec-v0.1.js` 22/22：冻结标记 + 164 条款 + 256 证据 + 19 示例块 |
| A13 确定性与跨平台 | R4（R1 预验收） | **通过（仅 Windows 10 实测）** | `tests/golden/run.js` → 10 用例/106 步，独立双跑字节一致；固定 `seed=20261227`；跨平台换环境复跑未做（LIM-12，见 §4） |
| A14 工程提交物 | R5 | **通过** | `node scripts/run-all.js` → 14/14；本文件 A1–A18 逐条实测输出 |
| A15 实现形态 | R1（R5 复核） | **通过** | 解释器直解；`src/` 无 Compiler/IR/字节码命名（grep 0 命中）；无编译产物/依赖目录 |
| A16 Host API 与三端一致 | R4 | **通过** | `tests/consistency/run.js` 18/18（CLI/Workbench/MCP/Host 同查询/命令/分析/错误码/revision） |
| A17 Workbench MVP | R4（R5-5 手测） | **通过** | `WORKBENCH-E2E 37/37`；真实 Chrome §6.6 七步 26/26 + 8 截图；`PACK PASS` + `PACK SMOKE` |
| A18 MCP MVP | R4（R5-6 联调） | **部分通过（1 个子项未完成）** | 协议/工具 schema/只读/审批/审计/安全/限额通过（`MCP-TESTS 33/33` + 真实 stdio 会话）；**「至少 1 个真实 AI 客户端联调记录」未完成** → LIM-09 / R6 `BL-35`（owner：运行时+QA） |

> **诚实声明**：A1–A17 通过；A18 的协议、安全、审批、审计、限额测试均通过，但 A18 验收条件末句「至少 1 个真实 AI 客户端联调记录」未取得（原因：v0.1 冻结协议 2026-07-28 不实现主流客户端依赖的 `initialize` 握手 + 本机无可用客户端；证据见 [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §5）。因此**不能声称 A1–A18 全部通过**；v0.1 退出判定按企划书 §5.7「Must 验收项通过且项目方签字」需项目方书面裁决（接受 LIM-09 已知限制发布，或延期补真实客户端联调）。R5 交付后的严查已按官方 2026-07-28 规范修正协议面并对 A18 协议子项复测（勘误 E-11 / ADR-0019，`tests/mcp/run.js` 33/33，逐帧见 [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §7）；**A18 结论不变（部分通过）**。另外：`tests/.tmp-*` 系列残留风险已修复（`tests/helpers/tmp-clean.js` 逐条目重试清理 + 各套件 `cleanup` 修正）。

## 2. 逐条验收

### A1 解释器前端与静态检查 — 通过

验收条件：词法/语法/语义错误均带错误码 + 文件 + 行 + 列；存在错误时不装载、不进入解释执行。

```powershell
node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --json
```

实测输出（单行化）：

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"valid":true,"diagnostics":[],"summary":{"systemVersion":"1.0","languageVersion":"0.9-r1","types":0,"enums":0,"tables":{"static":1,"save":2},"rules":1,"ruleRelations":1,"views":0,"constraints":2,"operations":1,"commands":1,"strata":1,"contentPack":{"name":"buy-item","version":1}}},"revision":0,"workspaceId":null,"phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

负例：将以下内容写入 `tests/.tmp-acc/bad2.chalk`：

```
TABLE Good {
  id Int PRIMARY KEY
}
BOGUS X;
```

```powershell
node src/cli.js validate --system tests/.tmp-acc/bad2.chalk --content examples/buy-item/content.chalkc --json
```

实测输出：

```json
{"ok":false,"kind":"error","code":"E_PARSE_UNEXPECTED","message":"顶层期望声明关键字，实际 ident \"BOGUS\"","data":{"valid":false,"diagnostics":[{"severity":"error","code":"E_PARSE_UNEXPECTED","message":"顶层期望声明关键字，实际 ident \"BOGUS\"","file":"tests/.tmp-acc/bad2.chalk","line":4,"col":1,"related":[],"phase":"load"}],"summary":null},"revision":0,"workspaceId":null,"phase":"load","truncated":false,"nextCursor":null,"citations":[],"diagnostics":[{"severity":"error","code":"E_PARSE_UNEXPECTED","message":"顶层期望声明关键字，实际 ident \"BOGUS\"","file":"tests/.tmp-acc/bad2.chalk","line":4,"col":1,"related":[],"phase":"load"}],"apiVersion":"1.0"}
```

注：`validate` 必须带 `--content`（缺省报 `E_ARG_TYPE 缺少 --content`）。套件末行：`node tests/run.js` → `SUMMARY total=56 passed=56 failed=0 skipped=0`；`node tests/r3/run.js` → `R3-TESTS total=49 passed=49 failed=0`；`node tests/conformance/run.js` → `CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0`（含 212 错误码契约）。历史证据见 `docs/archive/phase-reports/R1.md`、`R3.md`。

### A2 静态/存档分离 — 通过

验收条件：写静态表被装载期静态检查拒绝；存档 JSON 中不出现静态表行；读档后静态表来自内容包；篡改存档报校验错误。

负例夹具：`tests/.tmp-acc/static.chalk` 内容

```
TABLE Item {
  id Int PRIMARY KEY
  price Int
}
OPERATION Fix(item: Int) {
  EFFECTS {
    set Item(item).price = 5
  }
}
COMMAND fix(item: Int) -> Fix(item)
```

`tests/.tmp-acc/static.chalkc` 内容：`CONTENT PACK "x" VERSION 1;` 换行 `Item: (1, 10);`

```powershell
node src/cli.js validate --system tests/.tmp-acc/static.chalk --content tests/.tmp-acc/static.chalkc --json
```

实测输出：

```json
{"ok":false,"kind":"error","code":"E_WRITE_STATIC","message":"操作 Fix 不得写入静态表 Item","data":{"valid":false,"diagnostics":[{"severity":"error","code":"E_WRITE_STATIC","message":"操作 Fix 不得写入静态表 Item","file":"tests/.tmp-acc/static.chalk","line":7,"col":5,"related":[],"phase":"load"}],"summary":null},"revision":0,"workspaceId":null,"phase":"load","truncated":false,"nextCursor":null,"citations":[],"diagnostics":[{"severity":"error","code":"E_WRITE_STATIC","message":"操作 Fix 不得写入静态表 Item","file":"tests/.tmp-acc/static.chalk","line":7,"col":5,"related":[],"phase":"load"}],"apiVersion":"1.0"}
```

存档 JSON 实测（A6 命令执行后落盘的 `tests/.tmp-acc/buy.save.json`，仅列关键字段）：

```json
{"format":"chalk-save","formatVersion":1,"schemaVersion":1,"revision":1,"checksum":"fnv1a:068a06b3","actionLog":1,"tables":{"Inventory":[[1,1,2]],"Player":[[1,1,30]]}}
```

静态表 `Item` 不出现在存档 `tables` 中；读档时静态表来自内容包。校验与篡改拒绝：

```powershell
node src/cli.js save verify --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --save tests/.tmp-acc/buy.save.json --json
```

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"saveId":"tests/.tmp-acc/buy.save.json","valid":true,"checksumOk":true,"contractOk":true,"invariantsOk":true,"diagnostics":[]},"revision":0,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

（复验对象即 A6 的 `execute --save-out tests/.tmp-acc/buy.save.json` 所落盘的同一文件。）篡改/迁移/契约负例由 `tests/r4/run.js` 覆盖（`R4: 214/214 passed`；见 `docs/archive/phase-reports/R4.md`）。

### A3 查询特性 — 通过

验收条件：Must 列表每个特性至少正例通过；`ORDER BY` 稳定；`LIMIT` 无 `ORDER BY` 报错；查询写操作/随机被拒绝。

```powershell
node src/cli.js query --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --query "SELECT id FROM Player LIMIT 1" --json
```

实测输出：

```json
{"ok":false,"kind":"error","code":"E_SEM_LIMIT_ORDER","message":"LIMIT 必须与 ORDER BY 同时出现","data":{},"revision":0,"workspaceId":"ws_1","phase":"query","truncated":false,"nextCursor":null,"citations":[],"diagnostics":[{"severity":"error","code":"E_SEM_LIMIT_ORDER","message":"LIMIT 必须与 ORDER BY 同时出现","file":"<query>","line":1,"col":1,"related":[],"phase":"query"}],"apiVersion":"1.0"}
```

正例：

```powershell
node src/cli.js query --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --query "SELECT p.id AS id, p.gold AS gold FROM Player AS p ORDER BY id ASC" --json
```

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"columns":[{"name":"id","type":"Int"},{"name":"gold","type":"Int"}],"rows":[[1,50]],"rowCount":1,"total":1,"truncated":false,"nextCursor":null,"revision":0,"elapsedMs":1},"revision":0,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

特性矩阵与查询纯度负例在 `tests/conformance/run.js`：`[matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0`（覆盖 SELECT DISTINCT/FROM/JOIN ON/WHERE/GROUP BY/HAVING/ORDER BY/LIMIT/UNION/聚合/IN·EXISTS·标量子查询/视图/递归视图 13 类，每类含正例与反例）；`[spec-examples] total=17 passed=17 failed=0`、`[error-codes] total=212 passed=212 failed=0`。历史证据见 `docs/archive/phase-reports/R2.md`。

### A4 查询与规则统一 — 通过

验收条件：查询结果作为规则条件与算术表达式参与推导；视图可被规则与操作引用；递归规则/视图结果正确。

```powershell
node tests/conformance/run.js      # 末行 CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0
node tests/golden/run.js           # 末行 GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical
```

实测输出：

```
CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0
GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical
```

黄金集覆盖规则/视图/递归视图/分层否定/约束（`card-duel`、`mud-explore`、`pokemon-finish`、`dnd-chain` 等 10 用例 106 步），由 Host API 真实执行并锁定输出字节；`tests/run.js` 56/56 含查询嵌入规则/操作断言。历史证据见 [R2 报告](archive/phase-reports/R2.md)。

### A5 规则语义 — 通过

验收条件：规则书写顺序打乱结果一致；否定/聚合环被拒；安全域/有界算术违规被拒；功能键冲突回滚。

```powershell
node tests/run.js                     # 末行 SUMMARY total=56 passed=56 failed=0 skipped=0
node tests/conformance/run.js | Select-String "error-codes|spec-v0.1|CONFORMANCE"
```

实测输出：

```
SUMMARY total=56 passed=56 failed=0 skipped=0
[error-codes] total=212 passed=212 failed=0
[spec-v0.1] total=22 passed=22 failed=0
CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0
```

顺序无关/环检测/安全域由 `tests/run.js` 与 `tests/conformance` 矩阵覆盖；键冲突整事务回滚在 `tests/golden`（`battle-rollback`）与三案例演示（A9）中锁定。详见 `R1.md`、`R3.md`。

### A6 操作事务 — 通过

验收条件：`REQUIRES` 失败零状态变化；`WHERE` 随机记录进日志；`EFFECTS` 只改存档表；不变量违反整体回滚；动作日志重放逐事实一致。

```powershell
node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":6}' --json
```

实测输出：

```json
{"ok":false,"kind":"unavailable","code":"UNAVAILABLE","message":"前置条件不满足","data":{"available":false,"status":"unavailable","failedStage":"requires","failedGoal":"gold >= (price * quantity)","wouldDrawRng":false},"revision":0,"workspaceId":"ws_1","phase":"command","truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

提交、存档、重放：

```powershell
node src/cli.js execute --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":2}' --request-id acc-buy-1 --expected-revision 0 --save-out tests/.tmp-acc/buy.save.json --json
```

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"result":{"status":"committed","diff":[{"table":"Inventory","added":[[1,1,2]],"removed":[],"changed":[]},{"table":"Player","added":[],"removed":[],"changed":[{"key":[1],"before":[1,1,50],"after":[1,1,30],"changes":[{"column":"gold","before":50,"after":30}]}]}],"rngDraws":[],"requestId":"acc-buy-1","command":"buy","operation":"BuyItem","revisionBefore":0,"revisionAfter":1},"saved":{"saveId":"tests/.tmp-acc/buy.save.json","savePath":"tests/.tmp-acc/buy.save.json","checksum":"fnv1a:068a06b3","revision":1,"formatVersion":1}},"revision":1,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

（`saved.savePath` 即 A2 `save verify` 的复验对象；`replay` 与 A11 `prove` 亦读取该存档。）

```powershell
node src/cli.js replay --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --save tests/.tmp-acc/buy.save.json --json
```

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"steps":1,"revision":1,"rng":{"seed":0,"state":0},"tables":["Inventory","Player"],"verified":{"steps":1,"tables":["Inventory","Player"],"rng":true,"revision":true,"actionLog":true,"factsPerStep":true}},"revision":0,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

不变量回滚/随机记录/过期 revision 由 `tests/r4/run.js`（214/214）与 `tests/golden`（`battle-rollback`、`dnd-chain` 的 `rngDraws`）覆盖；测后清理 `tests/.tmp-acc/`。

### A7 元编程 — 通过

验收条件：模板生成表/规则/操作并被同语言查询与规则识别；卫生测试通过；循环导入/展开超限/非法宏能力报错；错误可溯源。

```powershell
node tests/r3/run.js    # 末行 R3-TESTS total=49 passed=49 failed=0
```

```
R3-TESTS total=49 passed=49 failed=0
```

覆盖 TEMPLATE/APPLY、卫生改名 `<Orig>__<Tpl>_<n>`、展开诊断与 `E_MODULE_*`/`E_TEMPLATE_*` 错误码、深度 ≤16/模板体 ≤200/总顶层声明 ≤2000 上限（详见 `docs/archive/phase-reports/R3.md`）。

### A8 模块 — 通过

验收条件：跨模块表/规则/模板组合可装载并解释运行；导入图有环报错。

```powershell
node tests/r3/run.js | Select-String "R3-E14|R3-TESTS total"
node tests/conformance/run.js | Select-Object -Last 6
```

实测输出：

```
ok 49 - R3-E14 A06：IMPORT 路径非字符串字面量 → E_MODULE_IMPORT（phase load，span 指向 IMPORT）
R3-TESTS total=49 passed=49 failed=0
[api] total=29 passed=29 failed=0
[r3-spec-examples] total=14 passed=14 failed=0
[host-v1] total=119 passed=119 failed=0
[error-codes] total=212 passed=212 failed=0
[spec-v0.1] total=22 passed=22 failed=0
CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0
```

`tests/r3/run.js` 覆盖 IMPORT/EXPORT DAG、`E_MODULE_CYCLE`、导出可见性；v0.1 逐字示例含多模块模型。详见 `R3.md`。

### A9 3 个必验案例 — 通过

验收条件：三个案例的完整流程脚本化运行通过；失败分支/回滚/重放均覆盖。

```powershell
node scripts/demo-three-cases.js
```

```
DEMO PASS：三案例 48 步，291 项断言全部通过（seed=20261227）
```

覆盖（详见 `R5.md` §5 R5-1）：购买物品（成功/商品不存在/数量≤0/金币不足/键冲突回滚/重放）、回合制战斗（MP 不足、目标失效、击杀→阶段数据列推进→收尾、HP 约束回滚、重放）、任务系统（接取/前置未完成/进度/完成/重复领取拒绝/约束回滚）。案例脚本与说明：`examples/{buy-item,battle,quest}/`。

### A10 跨类型回归 — 通过

验收条件：至少 4 类示例在新引擎上跑通；静态扫描无游戏名/玩法原语。

```powershell
node tests/examples/run.js
node scripts/scan-no-game-terms.js
node scripts/scan-no-game-terms.js --self-test
```

```
EXAMPLES-TESTS total=12 passed=12 failed=0
SCAN PASS files=25 hits=0
SCAN-SELF-TEST total=16 failed=0
```

`card` / `dnd` / `mud` / `pokemon` 已改写为冻结子集语法（同一解释器与运行时），索引见 `examples/README.md`；扫描同时检查引擎边界（核心层不直接触碰 fs）与 MCP/Workbench 依赖围栏。

### A11 可解释 — 通过

验收条件：`prove` 能回溯到事实/规则；`explain` 能指出不可用操作的失败目标；`impact` 能列出规则/表变更的下游影响。

```powershell
node src/cli.js explain --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":6}' --json
```

```json
{"ok":false,"kind":"unavailable","code":"UNAVAILABLE","message":"前置条件不满足，操作不可用","data":{"available":false,"failedStage":"requires","failedGoal":"gold >= (price * quantity)","bindings":{},"wouldDrawRng":false},"revision":0,"workspaceId":"ws_1","phase":"command","truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

```powershell
node src/cli.js impact --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --target Player --json
```

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"target":"Player","directlyAffected":[],"transitivelyAffected":[],"affectedRules":[],"affectedViews":[],"affectedOperations":["BuyItem"],"affectedCommands":["buy"],"upstream":[],"affectedConstraints":["NonNegativeGold"],"queries":[]},"revision":0,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

```powershell
node src/cli.js prove --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --relation Owned --tuple '[1,1,2]' --save-in tests/.tmp-acc/buy.save.json --json
```

```json
{"ok":true,"kind":null,"code":null,"message":null,"data":{"proven":true,"relation":"Owned","tuple":[1,1,2],"proof":{"kind":"rule","relation":"Owned","tuple":[1,1,2],"rule":{"id":"R0","stratum":0,"span":{"file":"examples/buy-item/system.chalk","line":23,"col":1}},"binding":{"player":1,"item":1,"quantity":2},"children":[{"kind":"fact","relation":"Inventory","tuple":[1,1,2],"source":{"kind":"save-table","row":[1,1,2],"span":{"file":"examples/buy-item/system.chalk","line":16,"col":1}}}]},"nodes":2,"truncated":false,"nextCursor":null},"revision":1,"workspaceId":"ws_1","phase":null,"truncated":false,"nextCursor":null,"citations":[],"diagnostics":[],"apiVersion":"1.0"}
```

三端一致性（CLI/Workbench/MCP/Host 的 `explain/impact/prove` 结构一致）见 A16。另 `tests/r4/run.js` 214/214、Workbench 手测步骤 6（`docs/screenshots/workbench-v0.1/06-explain-impact-prove.png`）。

### A12 规范一致 — 通过

验收条件：规范中所有示例逐字解析、通过静态检查并运行；规范条款与测试用例编号可互查。

```powershell
node tests/conformance/run.js | Select-Object -Last 6
```

```
[api] total=29 passed=29 failed=0
[r3-spec-examples] total=14 passed=14 failed=0
[host-v1] total=119 passed=119 failed=0
[error-codes] total=212 passed=212 failed=0
[spec-v0.1] total=22 passed=22 failed=0
CONFORMANCE total=507 passed=507 failed=0 coverageFailures=0
```

`docs/spec/CHALK-SPEC-v0.1.md`：`SPEC-VERSION: 0.1`、`FROZEN: 2026-12-27`、164 条编号条款、勘误 E-01…E-11、LIM-01…LIM-12、19 个逐字执行示例块，条款↔测试互查表 256 条证据可解析（`spec-v0.1` 22/22）。详见 `R5.md` §5 R5-3；勘误 E-11 为 R5 交付后严查追加（ADR-0019，规范条款文字澄清 + MCP 行为对齐，条款/证据条数不变）。

### A13 确定性与跨平台 — 通过

验收条件：同种子同日志重放一致；两次独立运行输出字节一致；不依赖对象键/遍历顺序。

```powershell
node tests/golden/run.js
```

```
GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical
```

每用例在全新 Host + 新工作区独立执行两次，输出序列化字节一致且与期望文件字节一致；固定 `seed=20261227`。重放一致见 A6；跨平台仅 Windows 10 实测（Linux/macOS 未实测，见 `R5.md` §6 R5-5 偏差、LIM-12）。

### A14 工程提交物 — 通过

验收条件：一条命令跑全测试；`docs/ACCEPTANCE.md` 逐条附实测输出；无「未验证」项。

```powershell
node scripts/run-all.js    # 末行 FULL-REGRESSION PASS suites=14 passed=14 failed=0 elapsedMs=15347
```

```
FULL-REGRESSION PASS suites=14 passed=14 failed=0 elapsedMs=15347
```

`node scripts/run-all.js --with-verify` → 19 项（14 套件 + `verify-r1..r5.mjs`；R1 52、R2 27、R3 49、R4 73、R5 见 `docs/archive/phase-reports/R5.md` §5 R5-8；R5-4 时 18 项实测 `FULL-REGRESSION PASS suites=18 passed=18 failed=0`）。本文件即逐条验收记录；全部条目均有命令与实测输出，或明确登记为已知限制/未完成子项（A18 真实客户端子项见 §1 诚实声明；A13 换环境复跑见 §4），无「未验证」占位。

### A15 实现形态 — 通过

验收条件：解释器直解 CHALK；不存在编译阶段/IR/字节码/目标代码或编译产物文件；`src/` 中无 Compiler 命名（历史文档名除外）。

```powershell
(Get-ChildItem -Recurse src -File | Measure-Object).Count
Select-String -Path (Get-ChildItem -Recurse src -File).FullName -Pattern "compiler|bytecode|opcode|\.class\b" -CaseSensitive:$false | Measure-Object | Select-Object -ExpandProperty Count
Test-Path package.json; Test-Path node_modules
```

实测输出：`20`、`0`、`False`、`False`。

`src/` 仅 20 个 CommonJS 文件（10,193 行，2026-12-27 严查后实测），无编译产物目录、无 Compiler/IR/字节码命名、无第三方依赖；`tests/conformance/spec-v0.1.js` 的 SCO-01 证据与 `tests/run.js` shape 检查同样锁定。

### A16 Host API 与三端一致 — 通过

验收条件：CLI/Workbench/MCP 对同一工作区的同一查询/命令/分析返回一致的结果、错误码与 revision 变化；只读调用不改 revision；过期 `expectedRevision` 被拒绝；任一客户端不直接读写源文件/存档。

```powershell
node tests/consistency/run.js    # 末行 CONSISTENCY total=18 passed=18 failed=0
```

```
CONSISTENCY total=18 passed=18 failed=0
```

`CONS-01…CONS-18` 以同夹具同种子对比四端 validate/objects/table.read/query.run/dryRun/explain/impact/prove/source、写命令 diff 与存档字节、过期 revision、统一错误信封与 `save migrate`；`scripts/scan-no-game-terms.js` 静态守卫客户端不直连引擎/文件。MCP 无 explain/prove/save.* 只读工具、CLI 一次性进程游标语义为已登记偏差（`R4.md` §6；`LIM-09`）。

### A17 Workbench MVP — 通过

验收条件：能打开工作区并浏览对象树/表结构（静态表、存档表均只读）；能运行查询并查看列类型/行数/耗时/截断；命令先 dry-run 后确认执行，展示 diff/随机/revision/日志；能查看证明/不可用解释/影响；存档校验/迁移/重放可用；无绕过 COMMAND 改存档入口。

```powershell
node tests/workbench/e2e.js
node scripts/package-workbench.js
```

实测输出：

```
WORKBENCH-E2E total=37 passed=37 failed=0
PACK PASS files=53 bytes=645648 out=dist/chalk-workbench-v0.1 filesDigest=f05b3c543dd822c7 manifestSha256=1953f9ebbb01024f
PACK SMOKE mode=readonly modeStatus=200 writeMethods=0 indexStatus=200
```

> 说明：打包包含 `README.md` 与手册，字节数/`filesDigest` 随文档更新变化；验收以退出码 0 + 末两行（`PACK PASS` 与 `PACK SMOKE`）为准，`dist/` 为生成物不入库（打包后已清理）。本文件实测基线为 R5-6 提交（`1917303`），上行为该基线实跑值（645,648 字节 / `f05b3c54…`）；按提交态对应：R5-5（`7aa443a`）53 文件 / 644,671 字节、R5-6（`1917303`）645,648 字节、R5-7（`94a1362`）646,610 字节（`filesDigest=e708424d7f506b5c…`、`manifestSha256=b5284b60e5d002ed…`）；R5-8 及之后随 `README.md` 更新再次变化，以当次实跑为准。

真实浏览器手测：`docs/WORKBENCH-HANDTEST.md` → `HANDTEST PASS checks=26 passed=26 failed=0`，§6.6 七步全部通过，截图 8 张：`docs/screenshots/workbench-v0.1/01-workspace-objects.png` … `08-migrate.png`；用户手册 `docs/WORKBENCH-MANUAL.md`。无绕过 COMMAND 的改存档入口：对象树/表格无编辑控件（手测 S1 计数 0）、写操作全部经确认对话框 + `confirm:true`，静态只读/白名单由服务端强制。

### A18 MCP MVP — 部分通过（1 个子项未完成）

验收条件：协议握手/版本与工具 schema 测试通过；默认只读，写工具默认关闭；启用后每次写需确认且审计；无 shell/文件系统/网络工具；路径逃逸/提示注入用例被拒或标注；结果分页/截断/超限报错生效；至少 1 个真实 AI 客户端联调记录。

| 子项 | 证据 | 结论 |
|---|---|---|
| 协议/版本/工具 schema | `tests/mcp/run.js` 33/33；真实 stdio：`server/discover` → `DiscoverResult`（`resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`、`instructions`）；`tools/list` 9（只读）/13（写模式）；缺必填 `_meta` → `-32602 E_MCP_INVALID_PARAMS`；版本不符 → `-32022`（`data:{supported,requested}`）；`initialize` → `-32601` 且 `data.supported:["2026-07-28"]`（R5 严查修正，勘误 E-11 / ADR-0019，复测见 [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §7） | 通过 |
| 默认只读、写工具默认关闭 | 只读模式 `tools/list` 无写工具，调 `execute_command` → `-32602 E_MCP_UNKNOWN_TOOL`；Host `allowWrite:false` 双保险 | 通过 |
| 每次写需确认且审计 | 未声明 elicitation → `-32021`（`data.code="E_APPROVAL_REQUIRED"`、`reason="client_capability_missing"`、`requiredCapabilities.elicitation`）；首调 `input_required`；`decline` 未执行；`accept` → `committed` diff + revision 0→1；重放 → `nonce_used`；审计 9 行 | 通过 |
| 无 shell/fs/network 工具；路径逃逸；提示注入标注；超限报错 | 工具表仅 9 只读+4 写；`source/..%2F..%2Fetc%2Fpasswd` → `E_MCP_RESOURCE_NOT_FOUND`；`E_MCP_UNTRUSTED_CONTENT`、`E_MCP_LIMIT_EXCEEDED`、`E_MCP_RESULT_TOO_LARGE` 由 `tests/mcp/run.js` 覆盖 | 通过 |
| 至少 1 个真实 AI 客户端联调记录 | **未完成**：本机无可用真实客户端；且 v0.1 冻结协议不实现 `initialize`（实测 `-32601`，`data.supported:["2026-07-28"]`），主流 2024/2025 客户端无法握手；详见 [MCP-SESSION-LOG.md](MCP-SESSION-LOG.md) §5 | **未完成 → LIM-09 / R6 `BL-35`（owner：运行时+QA）** |

```powershell
node tests/mcp/run.js    # 末行 MCP-TESTS total=33 passed=33 failed=0
```

```
MCP-TESTS total=33 passed=33 failed=0
```

> A18 结论：协议面与安全面通过（真实 stdio 两段会话 + 33 项自动化），但验收条件明确要求真实 AI 客户端联调记录，本轮未取得且不伪造；按已知限制登记（`LIM-09`、`R6.md` `BL-35`），v0.1 发布须由项目方书面确认接受该限制或要求补测。

## 3. 已知限制对照（LIM-01…LIM-12）

| 编号 | 限制摘要（R5 压缩转述；冻结原文见规范 §21） | R5 补证/对应 |
|---|---|---|
| LIM-01 | 查询无 NULL/外连接/窗口/UNION ALL/INTERSECT/EXCEPT/AVG/LIKE/BETWEEN/IS/参数化/ORDER BY 1 | R2 围栏；`R6.md` BL-01/02 |
| LIM-02 | 结果行 ≤100000、`evalLimit` 200000、嵌套 200，超限 `E_EVAL_LIMIT` | `tests/conformance` 507/507；`tests/r4` |
| LIM-03 | `TYPE` 仅登记类型名 | `tests/r3` / spec-v0.1 |
| LIM-04 | 模板为结构化替换；体 ≤200、深度 ≤16、生成声明 ≤2000 | `tests/r3` 49/49 |
| LIM-05 | 导出模板对全装载图可见（E-09）；顶层普通声明不跨模块 | `tests/r3` 49/49 |
| LIM-06 | 无内置 PHASE/事件/时间；随机仅整数 `RANDOM(lo,hi)` | `examples/battle` 用 `BattleState` 数据列；`tests/golden` |
| LIM-07 | 本地单写者（`E_HOST_CONCURRENT_WRITE`），无多进程写锁 | `tests/r4` 214/214；`R6.md` BL-11 |
| LIM-08 | 迁移仅 6 种 op | `tests/r4`；`examples` 迁移夹具 |
| LIM-09 | MCP 真实第三方客户端环境不具备；只读工具不含 explain/source/存档只读族 | **R5-6 证据**：`docs/MCP-SESSION-LOG.md`（真实客户端未完成 + `initialize` `-32601` 实测）、`docs/MCP-INTEGRATION.md` §11；`R6.md` BL-35 |
| LIM-10 | Workbench MVP：仅 127.0.0.1、单用户无认证；手测清单为模板；功能以七步为限 | **R5-5 证据**：真实 Chrome §6.6 七步 26/26 + 8 截图、`docs/WORKBENCH-HANDTEST.md`、`docs/WORKBENCH-MANUAL.md`；`R6.md` BL-30/31 |
| LIM-11 | 性能基线非 SLA；无索引/查询优化器 | `PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7`；`tests/r4` |
| LIM-12 | 仅本地文件系统工作区与本地存档目录 | `tests/consistency` 18/18；无网络传输（MCP 仅 stdio，`R6.md` BL-32） |

> 规范 v0.1 处于冻结状态，LIM-09/LIM-10 的措辞保留冻结原文（写作「待 R5 补证」口径）；本表为压缩转述（非逐字引用），R5-5/R5-6 补证后的对照说明见右列，不修改冻结规范。

## 4. 未完成项与处置

| 项 | 状态 | 原因 | 处置 | Owner |
|---|---|---|---|---|
| A18「至少 1 个真实 AI 客户端联调记录」 | 未完成 | (1) v0.1 冻结 MCP 协议为 2026-07-28 无状态、不实现 `initialize`，主流 2024/2025 客户端无法握手（实测 `-32601`）；(2) 本机无可用/已登录的第三方 MCP 客户端 | 按 `LIM-09` 登记为已知限制；`R6.md` 新增 `BL-35`（协议互操作/兼容层，须先有 ADR）；发布由项目方书面裁决（接受已知限制发布或延期补测） | 运行时 + QA |
| 外部独立评审 / 项目方签字 | 未进行 | 内部独立子代理复核不等于项目方签字；0.1 为开发基线不触发发布签字 | `R6.md` BL-40；发布级签字推迟到发布候选阶段 | PM / 项目方 |
| A13 跨平台「换环境复跑记录」（Linux/macOS） | 未做 | 本轮全部实测仅在 Windows 10（19045）+ PowerShell 7.5 完成；无第二套环境可用 | 按 `LIM-12` 登记为已知限制（`RELEASE-NOTES-v0.1.md` §5 已注明）；如需多平台矩阵，进 `R6.md` 维护规则跟踪 | QA / 发布执行 |

## 5. 复验脚本

`node scripts/verify/verify-r5.mjs`（R5-8，A14 证据链的一部分）：检查 R5 产出文件存在、文档关键数字与命令口径一致、全量回归可达；结果见 `docs/archive/phase-reports/R5.md` §5 R5-8 与 §7 审查与关闭。
