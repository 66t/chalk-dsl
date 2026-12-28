# R4 关闭复审报告（独立复核）

> 复审日期：2026-12-27
> 依据：`docs/archive/phase-reports/R4-REVIEW.md`（首轮审查，结论「不通过（首轮；需返工后复审）」，A01–A04 + §9 返工清单）、`docs/archive/phase-reports/R4-REWORK.md`（返工记录）。
> 复审对象（返工改动）：`src/interp/prove.js`、`src/host/api.js`、`src/persist/migrate.js`、`workbench/server.js`；测试 `tests/r4/run.js`、`tests/mcp/run.js`、`tests/workbench/e2e.js`；规范/报告 `docs/spec/CHALK-R4-SUBSET.md`（§3.2/§3.3/§6.3，§8.1 原已回写）、`docs/archive/phase-reports/R4.md`（偏差 #4/#17）。
> 复审者：妙手（CatPaw）内部独立子代理（与实现者无共享上下文）；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；Windows 10 + PowerShell；工作目录 `E:\秘契资料\研究课题\[引擎]DRPG`（零第三方依赖、CommonJS）。
> 落盘说明：探针脚本与夹具全部置于 `tests\.tmp-r4-closure-9f3a\`（工作区内），复现完成后已整体删除；除新增本报告外未修改任何实现/测试/规范/文档，未执行任何 git 写操作；未触碰上级仓库 `E:\秘契资料`。以下全部数字与结论均为本次本人独立实跑所得，**未把 `R4-REWORK.md` 的自验数字当作证据**。

---

## 1. 复审范围与方法

1. **静态对照**（只读）：逐条把 `R4-REVIEW.md` A01–A04 的定位（行号/根因/建议）与返工后的 `git diff` 逐行比对，核对「改了哪里、是否带出新分支、是否与规范/测试同步、是否波及 R1–R3 冻结语义与错误码矩阵」。
2. **独立探针**（3 个脚本 + 4 组夹具，均在 `tests\.tmp-r4-closure-9f3a\`，已删除）：
   - `probeA01.js`：`analyze.prove` 的 6 个关系（自递归 / 互递归 / 混合 Base+cycle / 两层互递归 / 永不成立的元组 / 「截断后回滚」分支）＋ `limit=1/2/3` 多轮续页（不重复游标、末页 `truncated:false`）＋ 只读性＋参数错误面。
   - `probeA02.js`：`createWorkbenchServer({enableWrite:false|true})` 实起 HTTP 服务，用 `http` 模块对 `/api/mode`、`/api/invoke` 发 14 组请求（无 `Origin` / 同源 `Origin` / `http://evil.example` / `Origin: null` / 异端口 / `https` / 带 query / `HEAD` / 跨源 `POST`）。
   - `probeA0304.js`：4-op 迁移规格（正序与反序两份）走 `save.migrate` dryRun＋执行，读 `steps[0].ops`、校验和、落盘结果；`save.migrate` 的 10 种规格装载/参数错误分支的 `code/phase/message/diagnostics`，并与 `save.load`/`save.verify`/`workspace.open` 对照。
   - `probeB01.js`：附加边界探针，验证「被回滚分支内的截断」是否让 `truncated` 残留（见 §3 B01）。
3. **全量回归实跑**：`R4-REVIEW.md` §2.2 / §9 要求的全部命令（§4 表），逐条重跑并记录真实输出行。
4. **纪律复核**：`git status --short` / `git diff --stat`（只读）；独立重算错误码集合（`src/`+`workbench/` 静态提取 ↔ `R4-ERROR-CODES.md` 双向闭合）；核 `package.json`/`node_modules` 不存在；核 R1–R3 套件与 `verify-r1/r2/r3` 全绿。
5. **文档类检查**：`verify-r4.mjs` 当前输出仅作参考；其与「收尾文档状态」相关的失败按任务口径**不计为缺陷**，另在 §4/§5 如实记录并通过/失败数与失败项类别。

---

## 2. 逐项复核 A01–A04

| 编号 | 级别 | 结论 | 代码位置 | 本次实测证据（摘要） |
|---|---|---|---|---|
| A01 | 中 | **已关闭** | `src/interp/prove.js:268-274`（仅循环分支回滚并 `continue`）、`:288-291`（穷尽回 `null`）、`:320-328`（`proveTuple` 仅在 `state.truncated` 时给截断占位）；`src/host/api.js:1429`（`nextCursor` 需 `res.nodes > offset`） | 纯循环分支被跳过并命中后置基础规则；互递归同；`{kind:'cycle'}` 形状恰 3 键；`limit=1` 续页 1–2 轮收敛、无重复游标（详见 2.1） |
| A02 | 低 | **已关闭** | `workbench/server.js:191-196`（`rejectCrossOrigin`）、`:251`（`handleInvoke` 共用）、`:323-325`（`/api/mode` GET/HEAD 前置同源校验） | 跨源 `GET/HEAD /api/mode` → 403 `E_WB_CROSS_ORIGIN`；同源/无 `Origin` → 200；无 CORS 响应头；`/api/invoke` 口径未变（详见 2.2） |
| A03 | 低 | **已关闭** | `src/persist/migrate.js:316`（去掉 `.sort()`）；规范 §3.2 `:119` 明写「按该跳执行顺序」；`tests/r4/run.js` R4-MIG-5 与 `tests/mcp/run.js:1417` 同步 | 4-op 规格 dryRun 与执行均返回 `["renameTable","renameColumn","mapValues","addColumn"]`（与规格书写/执行顺序一致）；校验和 `fnv1a:0cc5693d` 与返工前一致（详见 2.3） |
| A04 | 低 | **已关闭** | `src/host/api.js:1620-1636`（规格装载单独包裹：`E_ARG_MISSING`/读失败 → `E_MIGRATION_FORMAT` `phase:'save'`，其余非 `save/load` 阶段归一为 `'save'`）；规范 §3.3 `:130` 补「规格文件不存在/不可读」；`tests/r4/run.js` R4-MIG-31 | 规格文件不存在 → `E_MIGRATION_FORMAT` / `phase:'save'` / 消息「迁移规格文件不存在: …」；13 字段信封、诊断 8 字段；同族分支（非法 JSON、format 不符、重复 from、越界路径）phase 全部 `'save'`（详见 2.4） |

### 2.1 A01 实测（`probeA01.js`）

夹具：`MODULE pc / TABLE Base{id} / Reach{Reach} / Reach{Base} / A{B} / B{A} / A{Base} / Self{Base,Self} / Self{Base} / Deep{Deep} / Deep{Mid} / Mid{Deep} / Mid{Base} / P{Q, id>5} / P{Base} / Q{Q} / Q{Base}`，内容 `Base:(1)`。

| 用例 | 实测输出 |
|---|---|
| 自递归纯循环分支在前 + 基础规则在后 `Reach[1]` | `proven:true, nodes:2, truncated:false, nextCursor:null, proof={kind:'rule', ruleId:'R1', children:[{kind:'fact', relation:'Base', tuple:[1]}]}`，**无 `truncated` 占位** |
| 互递归 `A[1]` | 同上取 `A{Base}` 分支：`nodes:2, truncated:false, nextCursor:null, children=[fact Base[1]]` |
| 混合分支 `Self[1]`（`Base` + `Self`） | `proof.children = [ {fact Base[1]}, {kind:'cycle', relation:'Self', tuple:[1]} ]`，循环节点键集合恰 `kind,relation,tuple`；`nodes:3, truncated:false, nextCursor:null` |
| 两层互递归 `Deep[1]` | `rule Deep → rule Mid → fact Base`，`nodes:3, truncated:false` |
| 不成立元组 `Reach[999]` | `proven:false, proof:null, nodes:0, truncated:false, nextCursor:null`（未退化） |
| `limit=1` 续页 `Reach[1]` | 2 页收敛：`nodes 1(truncated,cur) → 2(truncated:false, nextCursor:null)`；**无重复游标** |
| `limit=1` 续页 `A[1]` / `Self[1]` / `Deep[1]` | 各 3 页收敛（`nodes 1→2→2/3`、`1→2→3`、`1→2→3`），均 `repeatCursor=false`、末页 `truncated:false`、`nextCursor:null` |
| `limit=2/3` 续页 | `Reach limit=2` 1 页收敛；`Self limit=2` 2 页；`Deep limit=3` 1 页；全部无自环 |
| 只读性 | `analyze.prove`（含续页）前后 `revision` 不变、夹具文件字节不变 |
| 参数错误面 | 未定义关系 `E_SEM_UNDEFINED`、`limit:0` `E_ARG_TYPE`、坏游标 `E_HOST_STALE_CURSOR`（与返工前一致） |

结论：首轮 A01 的两处症结（纯循环分支被接受、`nextCursor` 同游标自环）均已消除；`proveNode` 的 `state.nodes` 回滚与 `path` 清理经交叉阅读确认无误——`path.add(key)` 在规则循环外、`path.delete(key)` 在成功/截断/出循环三条出口均已调用，`!solved` 与 `cyclicOnly` 两条 `continue` 路径上 `key` 保持入栈语义（同一 `relation+tuple` 在尝试后续规则期间仍在当前路径上，符合递归证明定义），不会泄漏或提前出栈；`lastSnapshot` 恒为该规则节点入口的节点数，回滚语义正确；`childNodes.length > 0 && every(kind==='cycle')` 不会误杀合法证明（事实/规则节点不会被判循环，空子节点即「无正原子」的基础规则不被判循环），亦不会误放（仅循环支持的分支不可能构成证明）。

### 2.2 A02 实测（`probeA02.js`，`enableWrite=false/true` 两种模式均测）

| 请求 | 结果 |
|---|---|
| `GET /api/mode` 无 `Origin` | 200，`{ok:true, mode:'readonly', enableWrite:false, readonlyMethods:[17], writeMethods:[], apiVersion:'1.0'}`，**无 `allowWrite`** |
| `GET /api/mode` 同源 `Origin: http://127.0.0.1:<port>` | 200，同上（写模式 `mode:'write', writeMethods:[4]`） |
| `GET /api/mode` 跨源 `Origin: http://evil.example` | **403 `E_WB_CROSS_ORIGIN`**（首轮为 200） |
| `GET /api/mode` `Origin: null` / 异端口 `Origin` / `https://127.0.0.1:<port>` / `/api/mode?x=1` 跨源 | 全部 **403 `E_WB_CROSS_ORIGIN`** |
| `HEAD /api/mode` 无 Origin / 同源 / 跨源 | 200 / 200 / **403**；`HEAD` 无响应体，`Content-Length` 与 `GET` 一致（391 / 443） |
| `POST /api/invoke` 跨源 / 同源 | 403 `E_WB_CROSS_ORIGIN` / 200（口径未变） |
| CORS 头 | 两模式所有响应均无 `Access-Control-Allow-Origin` |

结论：`/api/mode` 与 `/api/invoke` 现共用同一 `rejectCrossOrigin`，§8.1 `:297`「同受同源校验约束」与 `R4.md` 偏差 #17 新措辞（「与 `POST /api/invoke` 共用同一同源校验」）均与实现一致；`tests/workbench/e2e.js` A05 内新增 5 条断言（跨源 GET 状态/code、跨源 HEAD 状态、同源 GET 状态/mode）与实测吻合。

### 2.3 A03 实测（`probeA0304.js`）

| 用例 | 实测输出 |
|---|---|
| 4-op 规格（`renameTable→renameColumn→mapValues→addColumn`）dryRun | `steps=[{from:1,to:2,description:'rename + map points + add rank',ops:['renameTable','renameColumn','mapValues','addColumn'],checksum:'fnv1a:0cc5693d'}]`，`dryRun` 不改原档字节 |
| 同规格执行 | `result:'migrated'`，`ops:['renameTable','renameColumn','mapValues','addColumn']`；落盘 `schemaVersion=2`、`tables={"ScoreV2":[[1,"ten",7],[2,"other",7]]}`、`checksum` 与信封一致 |
| 反序规格对照（`addColumn` 在最前） | `E_MIGRATION_OP`、`phase:'save'`（反序执行会撞未知表，证明记录顺序即执行顺序而非固定字典序/逆序） |

一致性核对：`tests/r4/run.js`（R4-MIG-5）、`tests/mcp/run.js:1417` 均已改为执行顺序，且 MCP 夹具（`:929-932`）本身按该顺序书写；`tests/workbench/e2e.js:1111`、`tests/consistency/run.js:1130` 仅断言单 op `['mapValues']`，不受影响（`R4-REWORK.md` §2 A03 的说明属实）。规范 §3.2 `:119` 已明写「按该跳执行顺序」，无遗留的字典序口径文档（全仓仅 `R4-REVIEW.md`/`R4-REWORK.md` 叙述历史）。

### 2.4 A04 实测（`probeA0304.js`）

| `save.migrate` 分支 | `ok` | `code` | `phase` | 备注 |
|---|---|---|---|---|
| 规格文件不存在（`mig/none.json`） | false | `E_MIGRATION_FORMAT` | `save` | 消息「迁移规格文件不存在: mig/none.json」；13 字段信封、诊断 8 字段（首轮为 `E_ARG_MISSING` + `host`） |
| 规格为非法 JSON | false | `E_MIGRATION_FORMAT` | `save` | 「迁移规格不是合法 JSON」（未变） |
| 规格 `format` 不符 | false | `E_MIGRATION_FORMAT` | `save` | 未变 |
| 规格重复 `from` | false | `E_MIGRATION_FORMAT` | `save` | 未变 |
| 规格路径越界（`../outside.json`） | false | `E_HOST_PATH_OUTSIDE_WORKSPACE` | `save` | 新归一到 `save`（原为 `host`），符合 §3.3 末句「Host `save.migrate` 都归入 `'save'`」；无测试依赖旧值（全量回归全绿） |
| 规格路径空串 / 缺省（`null` → 默认路径不存在） | false | `E_MIGRATION_FORMAT` | `save` | 消息含「迁移规格文件不存在」 |
| `toVersion` 与 `schemaVersion` 不符 | false | `E_MIGRATION_VERSION` | `save` | 未变 |
| 正常迁移 | true | — | — | — |
| 对照：`save.load`/`save.verify` 缺档、`workspace.open` 缺文件 | false | `E_ARG_MISSING` | `host` | 与返工前一致（未波及）；`save.migrate` 缺存档文件的同类表现见 §3 B02 |

结论：A04 指出的「规格文件不存在」分支已按 `E_MIGRATION_FORMAT` + `phase:'save'` 归一，并新增 `R4-MIG-31` 断言；`tests/r4/run.js` 214 项全绿可证。

---

## 3. 新发现

本次复核未发现新的阻断/高/中问题。记录 2 项**低**级别（均非本次返工引入的正确性缺陷，不阻断关闭）：

### B01【低】`analyze.prove` 被回滚分支内的截断会让 `truncated` 残留：可能出现 `truncated:true` 但证明完整、`nextCursor:null`

- **位置**：`src/interp/prove.js:288-291`（`state.truncated` 不随 `state.nodes` 回滚）与 `:328`（`truncated: state.truncated`）；`src/host/api.js:1429`（游标需 `nodes > offset`）。
- **现象**：规则 r1 的正原子数超过 `limit`（产生截断占位）后因比较/过滤失败被回滚，随后 r2 以更小节点数成功。此时返回的是**完整、正确**的 r2 证明（树内无 `{kind:'truncated'}` 占位），但 `truncated` 仍为 `true`；当 `nodes == offset` 时 `nextCursor` 按新守卫判为 `null`，客户端拿不到 `truncated:false` 的页。
- **复现**（`probeB01.js`，已删除）：`RULE R(id){ Base(id)×6, id > 5 }` + `RULE R(id){ Base(id) }`，内容 `Base:(1)`，`analyze.prove{relation:'R', tuple:[1], limit:2}` 首屏 `nodes:2, truncated:true, nextCursor(o=2)`；带游标续页 `nodes:2, truncated:true, nextCursor:null`，`proof` 与默认 `limit:200` 结果逐字节一致。
- **影响**：**无自环**（游标严格递增），证明正确且与默认 limit 结果一致（本次复核确认「被丢弃的截断分支必为不可满足分支」，因为关系真值来自 `evaluateRules`，不依赖证明树，故不会出现 limit 相关的证明选取漂移）；仅与规范 §6.3 `:213`「直至某页 `truncated:false`」「客户端取最后一次 `truncated:false` 的结果」的字面读法不完全吻合——按「`nextCursor` 为空即停止」实现的客户端行为正确，按「`truncated` 为真就继续」实现的客户端会在无游标时重复请求首屏。
- **建议**（择一，非阻断）：① `proveTuple` 返回时以「返回的证明树是否含 `truncated` 占位」派生 `truncated`（`found && !hasTruncatedPlaceholder(found.node)` → `false`）；或② 在 §6.3 补一句「客户端以 `nextCursor:null` 作为终止条件；`truncated:true` 表示搜索期间 `limit` 曾被命中，不保证一定附带游标」。

### B02【低·文档口径】`save.migrate` 的**存档文件**不存在仍是 `E_ARG_MISSING` + `phase:'host'`，与 §3.3 末句「Host `save.migrate` 都归入 `'save'`」的字面读法不一致

- **位置**：`src/host/api.js:1598`（`_resolveSaveRef` → `_resolveReadPath` 抛 `hostErr('E_ARG_MISSING', …)`）；规范 §3.3 `:133`。
- **实测**：`save.migrate{savePath:'saves/nope.save.json'}` → `E_ARG_MISSING` / `phase:'host'`（`save.load`/`save.verify` 同口径，返工前后一致，非本次引入，也无测试断言该分支）。
- **判读**：首轮 A04 只针对「迁移规格文件」分支（`R4-REVIEW.md` §5 A04 明确写「仅『文件不存在』这一条分支越界」指的是规格文件），实现按该定位整改；存档路径类入参错误沿用 `save.*` 的既有 `phase:'host'` 口径。建议在 §3.3 末句或 `R4.md` 偏差中明确「`save.migrate` 的迁移规格装载/迁移执行错误归 `'save'`；存档/规格路径本身不存在或越界等 Host 通用入参路径错误沿用 `'host'`（与 `save.load`/`save.verify` 一致）」，消除字面歧义（只需改文档措辞，不改行为）。

---

## 4. 全量回归结果（本次本人实跑，2026-12-27，Node v24.18.0 / Windows）

| # | 命令 | 实际输出 | 与预期基线 |
|---|---|---|---|
| 1 | `node tests/run.js` | `SUMMARY total=54 passed=54 failed=0 skipped=0` | 一致 |
| 2 | `node tests/conformance/run.js` | `CONFORMANCE total=485 passed=485 failed=0 coverageFailures=0`；细项 `[host-v1] 119/119`、`[error-codes] 212/212`、`[matrix] 94/94`、`[api] 29/29`、`[r3-spec-examples] 14/14` | 一致 |
| 3 | `node tests/conformance/error-codes.js` | `ERROR-CODES total=212 passed=212 failed=0` | 一致 |
| 4 | `node tests/r3/run.js` | `R3-TESTS total=49 passed=49 failed=0` | 一致 |
| 5 | `node tests/r4/run.js` | `R4: 214/214 passed`（209 + A01×4 + A04×1） | 一致 |
| 6 | `node tests/mcp/run.js` | `MCP-TESTS total=33 passed=33 failed=0` | 一致 |
| 7 | `node tests/workbench/e2e.js` | `WORKBENCH-E2E total=37 passed=37 failed=0`（A05 内新增 5 条断言，测试项数不变） | 一致 |
| 8 | `node tests/consistency/run.js` | `CONSISTENCY total=18 passed=18 failed=0` | 一致 |
| 9 | `node tests/perf-bench.js` | `PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7`；P95：`eq-where 14.539ms ≤500`、`join-eq 22.546ms ≤500`、`rule-closure 16.518ms ≤2000`、`rule-lookup 12.487ms ≤500`、`command-execute 24.584ms ≤500`、`save-build-validate 12.85ms ≤1000`、`save-replay 681.028ms ≤3000`；索引 vs 线性 4 项 `equal=yes`（`eq-where 47806/914354`、`join-eq 49274/2114822`、`rule-closure 48554/915102`、`rule-lookup 45472/912020`） | 一致 |
| 10 | `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0` | 一致 |
| 11 | `node scripts/scan-no-game-terms.js --self-test` | `SCAN-SELF-TEST total=16 failed=0` | 一致 |
| 12 | `node scripts/verify/verify-r1.mjs` | `R1 SELF-CHECK: 52 passed, 0 failed` | 一致 |
| 13 | `node scripts/verify/verify-r2.mjs` | `R2 SELF-CHECK: 27 passed, 0 failed` | 一致 |
| 14 | `node scripts/verify/verify-r3.mjs` | `R3 SELF-CHECK: 49 passed, 0 failed` | 一致 |
| 15 | `node scripts/verify/verify-r4.mjs` | 本报告落盘**前**：`R4 SELF-CHECK: 67 passed, 6 failed`；落盘后复跑：`R4 SELF-CHECK: 68 passed, 5 failed`（`R4-CLOSURE-REVIEW.md 存在` 一项转绿） | 见下说明 |

**`verify-r4.mjs` 失败项说明（全部属收尾文档状态，按任务口径不计为缺陷）**：① `R4.md WBS 无「进行中/待做」残留`；② `R4.md 已记录阶段完成状态`；③ `R4.md 验收表无「待完成」、§6 无占位、§7 已填审查关闭记录`；④ `README.md 同步 R4 完成状态、tests/consistency/run.js 与 verify-r4.mjs`；⑤ `docs/README.md 同步 R4 完成状态与 R4-12 产物`。这 5 项均要求实现者在本复审完成后更新 `R4.md` 终稿与 README/`docs/README.md`，当前失败符合流程预期。

**技术项结论**：除上述 5 项等待实现者收尾的文档状态检查外，`verify-r4.mjs` 的**其余 68 项技术性检查（含 `runNode` 复跑各套件、形态/边界/只追加断言、104 码矩阵、`/api/mode` 与 `--schema-version`、性能索引、静态扫描等）全部通过**；13 组技术套件与 3 个历史阶段自验脚本全部无退化、无新增失败。

---

## 5. 偏差与纪律复核

**5.1 工作区改动清单（`git status --short` / `git diff --stat`，只读）**

- 修改：`docs/archive/phase-reports/R4.md`（+2/-2，偏差 #4/#17）、`docs/spec/CHALK-R4-SUBSET.md`（+3/-3，§3.2/§3.3/§6.3）、`src/host/api.js`（+23/-2 区间）、`src/interp/prove.js`（+34/-… 区间）、`src/persist/migrate.js`（1 行）、`tests/mcp/run.js`（1 行）、`tests/r4/run.js`（+81/-1 区间）、`tests/workbench/e2e.js`（+10）、`workbench/server.js`（+13/-2 区间）；合计 `9 files changed, 148 insertions(+), 27 deletions(-)`。
- 未跟踪：`docs/archive/phase-reports/R4-REVIEW.md`、`docs/archive/phase-reports/R4-REWORK.md`、`scripts/verify/verify-r4.mjs`（其中 `verify-r4.mjs` 在首轮审查开始时即为未跟踪状态，非本次新增）；本次复审落盘后仅多出 `docs/archive/phase-reports/R4-CLOSURE-REVIEW.md`。
- 无新增测试夹具文件（`prove/cycle.chalk` 等由 `tests/r4/run.js` 运行时写入其临时目录）；无 `package.json`/`node_modules`（零第三方依赖，实测 `existsSync` 均为 false）。

**5.2 `R4-REWORK.md` 叙述核实**

| `R4-REWORK.md` 声明 | 复核结果 |
|---|---|
| §2 A01 实现（`proveNode` 判定 `every(kind==='cycle')` 回滚 + 跳过、移除 `cyclic` 字段、`proveTuple` 仅 `state.truncated` 时给截断占位、`api.js` 加 `nodes > offset` 守卫） | 属实（逐行对照 `prove.js:268-291,320-328`、`api.js:1429`），无残留 `cyclic` 标记字段 |
| §2 A01 测试（新增夹具 + 4 条断言 R4-PRV-23…26，209→214） | 属实（`tests/r4/run.js` 新增 `prove/cycle.chalk(+.chalkc)` 与 4 条 `check`），实跑 214/214 |
| §2 A01 规范/偏差回写（§6.3 续页硬约束、`R4.md` 偏差 #4） | 属实（§6.3 `:213` 末段、`R4.md` 偏差 #4） |
| §2 A02（抽 `rejectCrossOrigin`、`/api/mode` GET/HEAD 共用；E2E 增 5 条断言、测试项仍 37；偏差 #17 措辞改正） | 属实（`server.js:191-196,251,323-325`；E2E diff 5 条断言；`R4.md` 偏差 #17） |
| §2 A03（去 `.sort()`、规范 §3.2 明写执行顺序、R4-MIG-5 与 MCP 断言同步、e2e/consistency 仅 `['mapValues']` 不受影响） | 属实（§2.3 实测 + 代码阅读） |
| §2 A04（规格装载单独包裹、§3.3 补「不存在/不可读」、新增 R4-MIG-31） | 属实（§2.4 实测 + `api.js:1620-1636`） |
| §3 建议项落字（§8.1/偏差 #17 统一、§6.3 硬约束、只读性断言 `R4-PRV-22` 保留 + `R4-PRV-26` 增字节比对、`HEAD` 正例保留 + 跨源 403、XSS 仍只有静态守卫、`save.list` 口径未改） | 逐条属实（`tests/r4/run.js:492-494,538-543`；E2E A05；`HOST-API-V1.md` 未改动；未新增浏览器级验证） |
| §4 全量回归数字（54/485(119,212)/212/49/214/33/37/18/perf(7,4,7)/scan(25,0)/selftest(16,0)/verify r1 52/0、r2 27/0、r3 49/0） | 14 项逐条复跑，数字完全一致（§4 表） |
| §5 输入清单（4 个源码文件、3 个测试文件、2 个文档） | 与 `git status` 完全一致；`R4-REVIEW.md` 保持原样（未被修改） |

**5.3 纪律**

- **错误码**：独立静态提取 `src/`+`workbench/` 得 **104** 个，`R4-ERROR-CODES.md` 亦 104、双向闭合（`missing in doc = []`）；返工仅复用既有码（`E_MIGRATION_FORMAT`、`E_WB_CROSS_ORIGIN`、`E_HOST_PATH_OUTSIDE_WORKSPACE`），**未新增错误码**（仍 104）。
- **无第三方依赖**：无 `package.json`/`node_modules`，改动均在 CommonJS 原生模块内。
- **R1–R3 冻结语义**：改动仅落在 R4 新增/扩展文件（`prove.js`、`migrate.js`、`api.js` 的 R4 方法、`workbench/server.js` 的 R4 端点），**未触碰** `src/core`、`src/sema`、`src/interp/eval.js`、`src/runtime`、`src/persist/save.js`、`src/mcp`、`src/cli.js`；`tests/run.js 54/54`、`conformance 485/485`（含 `host-v1 119/119`）、`R3 49/49`、`verify-r2 27/27`（含「Host 前 15 方法冻结」）、`verify-r1 52/52`、`verify-r3 49/49` 全部通过，反证冻结面未被破坏。
- **未修改仓库**：本次除新增本报告外未改任何文件；未执行 `git add/commit/config` 等写操作；未触碰上级仓库 `E:\秘契资料`；探针目录 `tests\.tmp-r4-closure-9f3a\` 已整体删除（`git status` 已确认无残留）。

---

## 6. 关闭结论

**结论：通过（关闭）。**

- 首轮审查 4 项必须返工 **A01（中）/A02（低）/A03（低）/A04（低）** 经代码阅读与独立探针复现逐项复核，**全部真正修复并已由自动化断言固化**（`R4-PRV-23…26`、`R4-MIG-31`、E2E A05 新增断言、`R4-MIG-5`/MCP-W07 顺序断言），规范（§3.2/§3.3/§6.3/§8.1）与 `R4.md` 偏差（#4/#17）已同步且与实现一致。
- 15 组全量回归命令实跑**无退化、无新增失败**：54/54、485/485（host-v1 119、error-codes 212）、212/212、R3 49/49、R4 214/214、MCP 33/33、Workbench 37/37、consistency 18/18、perf（7/4/7）PASS、scan（25/0）、selftest（16/0）、verify r1 52/0、r2 27/0、r3 49/0；`verify-r4` 除 5 项等待实现者收尾的文档状态检查外全部通过。
- 纪律面无问题：错误码仍 104、零第三方依赖、R1–R3 冻结语义与自验脚本未受影响、工作区改动与 `R4-REWORK.md` §5 清单一致。
- 新发现仅 2 项**低**级别非阻断项（B01 `analyze.prove` 的 `truncated` 残留边界、B02 `save.migrate` 存档不存在时 `phase:'host'` 的文档措辞），均不影响证明正确性、分页收敛性（无自环）、错误码集合与落盘安全，可在收尾文档中一并说明。

**R4 可进入终稿与提交**。建议实现者在收尾时按序完成：

1. 更新 `docs/archive/phase-reports/R4.md` 终稿：WBS/阶段状态/验收表收尾、§7 审查关闭记录（引用本报告）、偏差 #4/#17 已更新（可再补一条偏差或措辞说明 B02 的 `'host'` 口径）；
2. 同步 `README.md`、`docs/README.md` 的 R4 完成状态与 R4-12 产物清单（含 `verify-r4.mjs`、`R4-REVIEW.md`、`R4-REWORK.md`、`R4-CLOSURE-REVIEW.md`、`tests/consistency/run.js`）；
3. 提交时把未跟踪的 `scripts/verify/verify-r4.mjs`（R4-12 自验脚本）一并纳入，避免收尾文档引用缺失文件；
4. 复跑 `node scripts/verify/verify-r4.mjs` 直至 0 failed。

**遗留风险与后续建议（不阻断本次关闭）**

- B01：建议按 §3 方案①（`truncated` 由返回证明树是否含占位派生）或方案②（§6.3 写明客户端以 `nextCursor:null` 终止）二选一落字，避免调用方对 `truncated` 的两种读法产生歧义。
- B02：建议把 §3.3 末句改为分层表述（迁移规格/迁移执行错误归 `'save'`；存档/规格路径本身的 Host 通用入参错误沿用 `'host'`），只改文档不改行为。
- Workbench 前端 XSS 仍只有静态守卫（无无头浏览器 DOM 实测），与 `R4.md` 偏差 #19 一致，留待具备条件时补一份 `<script>`/`<img onerror>` 仅以文本呈现的手测记录。
- 本次复审为单进程、HTTP 级与 Host 调用级验证，未做多客户端真并发压测与浏览器点击级验证；`E_HOST_CONCURRENT_WRITE`/幂等语义仍依赖 R4 既有测试注入覆盖。

---

- 本复审为**独立子代理只读复核**：除新增 `docs/archive/phase-reports/R4-CLOSURE-REVIEW.md` 外未修改仓库任何文件；临时探针目录 `tests\.tmp-r4-closure-9f3a\` 已整体清理；未执行任何 git 写操作；未触碰上级仓库 `E:\秘契资料`。
- 本复审为内部复核，不是项目方签字，也不是外部独立评审；是否接受、豁免或进一步整改由项目方决定。
