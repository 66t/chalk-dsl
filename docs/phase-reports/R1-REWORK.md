# R1 审查返工记录（A01–A12）

> 日期：2026-12-27
> 输入：`docs/phase-reports/R1-AUDIT-REPORT.md`（首轮独立复核结论：不通过；2 阻断、3 高、若干中/低）
> 范围：仅 R1 冻结子集内整改；不进入 R2 能力（聚合/子查询/视图/UNION 等仍后置）
> 执行：妙手（CatPaw）；本记录为返工自验，复审结论另见后续复审记录
> 环境：Node.js v24.18.0；工作目录为仓库根

---

## 1. 返工后复验命令与结果

```text
node tests/run.js
→ SUMMARY total=54 passed=54 failed=0 skipped=0

node docs/phase-reports/verify-r1.mjs
→ R1 SELF-CHECK: 52 passed, 0 failed
```

- 测试新增 11 项 `rework A01–A11`（A06/A07 合并一项）+ 复审整改 `rework A13`，原 43 项保持通过。
- 三案例示例、CLI `validate/execute/dry-run/query/replay/objects/table/save/load` 子进程路径均复跑通过。
- 行数口径统一为**物理行数**（复审整改后实测）：`src/` 15 个 `.js` 文件 4,820 行；`tests/run.js` 1,607 行；`verify-r1.mjs` 215 行（PowerShell `(Get-Content -LiteralPath <file>).Count` 逐文件求和，含空行/注释）。

---

## 2. 逐项处置（A01–A12）

| 编号 | 严重度 | 处置结论 | 代码/规范/测试变更 | 回归用例与证据 |
|---|---|---|---|---|
| A01 | 阻断 | 已修（采用审查推荐方案：装载期禁止 `set` 更新键列，并补提交前全表键唯一性防御） | `src/sema/analyzer.js`：`set` 赋值列若属于 `keyIndex` 报 `E_SEM_KEY_UPDATE`（点号形式与表形式同一路径）；`src/runtime/runtime.js`：`_applyEffects` 对键列更新再抛 `E_EFFECT_CONFLICT`（防御），`_executeResolved` 提交前对草稿全部存档表按功能键扫描，重复即 `E_EFFECT_CONFLICT` 并回滚。规范：`CHALK-R1-SUBSET.md` §3/§4.5/§5 新增 `E_SEM_KEY_UPDATE`。 | `rework A01`：点号/表形式 `set` 改键列均 `E_SEM_KEY_UPDATE`；`del + add` 改键路径执行成功、`Inv === [[3,2,5]]`、`validateSave(buildSave(...))` 通过且校验和稳定。 |
| A02 | 阻断 | 已修 | `src/sema/analyzer.js`：`analyzeGoals` 改为三阶段（正原子绑定不动点 → 赋值不动点 → 比较/否定校验），`=` 仅在左值为未绑定命名变量且右侧已绑定时标 `assign`，否则 `compare`；求值 `src/interp/eval.js`：赋值前检查左值未绑定，覆盖报 `E_EVAL_TYPE`（防御）。规范：`CHALK-R1-SUBSET.md` §3 三阶段标注；`CHALK-SPEC-v0.1-draft.md` 新增 `SPEC-RULE-014`。 | `rework A02`：`R1/R2/R3/R4` 四种目标排列（`y = x` 在 `U(y,z)` 前/后、赋值在首）均得到 `[[1,10],[2,20]]`；赋值链 `Chain`/`Chain2` 均 `[[1,2,4],[2,3,6]]`；约束 `C1`/`C2`（`v = id` 前置/后置）对违规 `SetV` 均报 `E_INVARIANT`；`Over/Over2/Over3` 证明已绑定左值不再被覆盖。 |
| A03 | 高 | 已修 | `src/sema/analyzer.js`：`validateContent` 的 `seenKeysByTable` 提升到内容块循环外，跨全部同表 `CONTENT` 块全局去重，重复报 `E_CONTENT_KEY`。规范 §4.1 明确“跨全部同表 CONTENT 块全局去重”。 | `rework A03`：`S: (1, 10); S: (1, 20);` 报 `E_CONTENT_KEY`；分块无重复 `S: (1,10); S: (2,20);` 正常装载查询 `[[1,10],[2,20]]`。 |
| A04 | 高 | 已修 | `src/sema/analyzer.js`：`analyzeGoals` 中否定原子不在正原子阶段立即判错，绑定不动点完成后再检查变量是否绑定（`E_SEM_UNSAFE_NEGATION`）；`checkAtom` 只在安全阶段对否定调用。规范 §3/§4.3 与 `SPEC-RULE-014`。 | `rework A04`：`NOT B(x), A(x)` 与 `A(x), NOT B(x)`、`NOT EXISTS B(x), A(x)` 均得到 `[[1]]`；`NOT B(y), A(x)` 仍报 `E_SEM_UNSAFE_NEGATION`；`A(x), x = y, NOT B(y)` 报 `E_SEM_UNBOUND`。 |
| A05 | 高 | 已修 | `src/sema/analyzer.js`：类型推导 `while (changedTypes)` 去掉 16 轮硬上限，改为 `rounds > typeSlots + 1` 才报 `E_TYPE_UNKNOWN`（`typeSlots = 1 + Σ 规则关系列数`，确定性上界与声明顺序无关）。规范 §4.3 写明。 | `rework A05`：`R24 → R23 → … → R0 → Base` 逆序声明装载成功，`R24` 列类型 `Int`，查询 `[[1],[2]]`。 |
| A06 | 中 | 已修（规范二选一：R1 仅允许数值有序比较；`ORDER BY` 仍可用 `String` 码点序 / `Bool` `false<true`） | `src/sema/analyzer.js`：查询/规则/约束的 `< <= > >=` 统一要求数值（`E_TYPE_MISMATCH`），`=`/`<>` 要求类型兼容；`src/host/api.js`：`table.read` 过滤器的有序比较仅接受 `Int`/`Float` 列（否则 `E_ARG_TYPE`），`==` 等非冻结 op 报 `E_ARG_TYPE`。规范：`SPEC-TYPE-008`、新增 `SPEC-QUERY-021`、`R1-SUBSET.md` §3/§4.2 统一口径。 | `rework A06/A07`：查询 `s < "b"`、`b > true`、规则 `s > s`、`b < b`、过滤器 `{column:'s', op:'<', value:'b'}` 均按预期拒绝；`s = "b"`、`s <> "a"`、`b = false`、`b <> true` 正常；`ORDER BY s DESC` 按码点序 `[[2],[1]]`。 |
| A07 | 中 | 已修（选择从 R1 移除，R2 再议） | `src/core/lexer.js`：`TWO_CHAR` 移除 `==`/`!=`（`!` 不在单字符集，报 `E_LEX_UNEXPECTED_CHAR`；`==` 拆为两个 `=`，解析报 `E_PARSE_UNEXPECTED`）；`src/core/parser.js`：`COMPARE_OPS` 移除 `==`/`!=`；`src/sema/analyzer.js`、`src/interp/eval.js`、`src/host/api.js` 同步移除。规范 §2 运算符说明。 | `rework A06/A07`：规则/查询中 `==` → `E_PARSE_UNEXPECTED`；`!=` → `E_LEX_UNEXPECTED_CHAR`；`tokenize('a == b')` 产出两个 `=` op；`tokenize('a != b')` 抛 `E_LEX_UNEXPECTED_CHAR`。 |
| A08 | 中 | 已修（明确三个写方法语义并实现） | `src/runtime/runtime.js`：`command.execute` 缓存 `{fp, response}`，`requestFingerprint(command/args/expectedRevision)` 不一致抛 `E_HOST_DUPLICATE_REQUEST`；`src/host/api.js`：`save.save` 缓存 `{fp, env}`，`(savePath, expectedRevision)` 不一致抛 `E_HOST_DUPLICATE_REQUEST`；`save.load` 新增 `loadCache`（键 `workspaceId|save.load|requestId`，值含 `fp` 与 `instanceAfter`）：参数不一致抛 `E_HOST_DUPLICATE_REQUEST`，当前实例仍等于 `instanceAfter` 时返回首次响应，实例已前进则按新请求处理。规范 §4.5 幂等三条与 §6；`SPEC-PERSIST-008` 补充。 | `rework A08`：execute 同 requestId 不同参数/不同 revision 均 `E_HOST_DUPLICATE_REQUEST`，相同重试返回相同包络且状态只生效一次；`save.save` 同 requestId 换路径冲突、相同重试一致；`save.load` 同 requestId 重试返回同一 `instanceId`/包络、换 `expectedRevision` 冲突。 |
| A09 | 中 | 已修（选择：游标绑定 Host 实例，跨 Host 一律失效） | `src/host/api.js`：Host 构造新增 `hostId = options.hostId \|\| crypto.randomUUID()`；游标 payload 改为 `{h, w, i, r, o}`，`h !== ws.hostId` 报 `E_HOST_STALE_CURSOR`。规范 §6 游标；`SPEC-PERSIST-008` 补充。 | `rework A09`：hostA 生成的游标交给 hostB（同 `ws_1`）→ `E_HOST_STALE_CURSOR`；hostA 自身继续使用正常。 |
| A10 | 中 | 已修 | `tests/run.js`：新增 `rework A10` CLI 子进程覆盖 `objects --kind`、`objects --name --kind`（describe）、`execute --save-out`、`table`（`--save-in --columns --filter --order-by`）、`save`、`load`（init 存档与 rev=1 存档，断言 revision/actionLogCount/表计数/contentPack）；`three example models ...` 测试补 commands/operations/constraints 摘要断言；`R1-LEGACY-TEST-MAPPING.md` 第 29/61 项措辞校正。 | `rework A10` 全绿；`cli: spawn validate / run --json / query / replay` 保持通过。 |
| A11 | 低 | 已修 | `src/runtime/runtime.js`：`exprHasRandom`/`opDrawsRng` 静态判定 `OPERATION.WHERE` 是否含 `RANDOM`，`dryRun`/不可用/`explainUnavailable` 的 `wouldDrawRng` 均来自真实计算；`tests/run.js`：删除死 `cases` 数组，`skipped` 由注册器真实计数并进入 `SUMMARY total=passed+failed+skipped`，词法注释测试补 `file`/行号/无 comment token/`5--3` 断言，`lexer errors` 重写；`rework A11` 补 `Rng.random(5,4)`/非整数参数 `E_EVAL_RANDOM`、`WHERE RANDOM(5,4)` 执行回滚且 RNG 零消耗、`ws.busy=true` 直测 `E_HOST_CONCURRENT_WRITE`（`finally` 复位）、目录联接（junction）越界 `E_HOST_PATH_OUTSIDE_WORKSPACE`。 | 全量 53 项通过；`rework A11` 覆盖上述负例；`verify-r1.mjs` 对 `SUMMARY` 的 `total==passed && failed==0 && skipped==0` 断言保持有效。 |
| A12 | 低 | 已修（文档/错误码分类） | `src/core/lexer.js`：浮点缺小数位数字报 `E_LEX_FLOAT_FORMAT`，浮点溢出报 `E_LEX_FLOAT_RANGE`（不再复用 `E_PARSE_UNEXPECTED`/`E_LEX_INTEGER_RANGE`）；`src/sema/analyzer.js`：规则头 `_` 报 `E_SEM_UNBOUND`，头变量重复保持 `E_SEM_DUPLICATE`；`CHALK-R1-SUBSET.md` §2 补 `--` 注释优先于减号（`5--3`）提示与 `TYPE` 不可实例化说明（§3 原有并保留）；`R1.md` 注明物理行数口径并更新计数，新增本记录；`CHALK-SPEC-v0.1-draft.md` 修订记录 draft7。 | `lexer errors` 断言 `E_LEX_FLOAT_FORMAT`（`1.`）与 `E_LEX_FLOAT_RANGE`（`'9'.repeat(400)+'.0'`）；`sema` 既有用例覆盖头 `_`/重复头变量；`verify-r1.mjs` 52 项通过。 |

---

## 3. 规范决策登记（原审查“待决”项的冻结结果）

| 项 | 决定 | 理由 |
|---|---|---|
| A06 String/Bool 有序比较 | R1 仅允许数值（`Int`/`Float`）参与 `< <= > >=`；`String`/`Bool`/`Enum` 仅 `=`/`<>` | 与 R1 规则目标既有实现一致，避免查询/规则/过滤器三处口径分叉；`ORDER BY` 仍需要确定性排序，保留码点序/`false<true` 并在规范中写明；R2 若需字符串排序表达式再扩展。 |
| A07 `==`/`!=` | 不属于 R1（词法/解析/分析/求值/Host 过滤器全部拒绝） | 冻结子集与 `SPEC-TYPE-008` 只列 `= <> < <= > >=`；`=` 的赋值/比较二义性已由三阶段标注解决，无需别名。 |
| A08 写方法幂等 | 三个写方法均校验请求指纹并可达 `E_HOST_DUPLICATE_REQUEST`；`save.load` 仅在当前实例仍为该次加载结果实例时命中幂等 | 既满足“同 requestId 重试不重复生效”，又避免实例前进后旧 requestId 永久遮蔽新请求。 |
| A09 游标作用域 | 游标绑定创建它的 Host 实例（`hostId`），跨 Host 一律 `E_HOST_STALE_CURSOR` | 多 Host/多客户端/服务重启场景下防止游标串用；不引入持久化状态。 |
| A01 改键 | 禁止 `set` 改键列（`E_SEM_KEY_UPDATE`），改键走 `del` + `add`；提交前仍做全表键唯一性扫描防御 | 保持 `set/del` 按功能键定位单行的前提；避免 diff/存档契约被重复键破坏。 |

---

## 4. 未纳入本轮返工的已知边界（登记而非隐瞒）

- `TYPE` 声明仍仅登记类型名、不可实例化；把 `TYPE` 用作表列类型仍可装载但内容行无法构造该类型值（已在 `CHALK-R1-SUBSET.md` §3 说明；静态提示留待 R2 查询/类型扩展时统一处理）。
- `ws.busy` 并发保护在当前同步 Host 调用栈内正常路径不可达，本轮以白盒测试直接置位验证保护分支与 `finally` 复位；真实并发语义待 Host 引入异步/多会话后由并发设计统一覆盖。
- 聚合/子查询/视图/UNION/GROUP BY、`prove/impact`、迁移链、模板/宏、Workbench/MCP 生产代码仍按阶段围栏后置（R2–R4）。
- 本记录与首轮审查均为妙手（CatPaw）内部复核/返工，不虚构外部评审或项目方签字；R1 是否关闭并进入 R2 由项目方确认（按指令“返工→复审直至通过”继续执行内部复审）。

---

## 5. 复审（独立子代理）反馈与整改（A13–A16）

复审方式：另起独立子代理（未参考返工过程）读首轮审查与 `R1-REWORK.md`，实跑两条命令与三案例 CLI，并对 A01–A12 逐项构造对抗用例（含 120 种目标排列、R120 逆序类型链、多 Host 游标、写方法幂等边界、非法内容包等）；结论：**有条件通过**——A01–A12 确认真实修复，无遗留阻断/高；遗留 1 中（A13）+ 3 低（A14–A16）。复审未修改任何既有文件。

| 编号 | 严重度 | 事实 | 整改 | 复验证据 |
|---|---|---|---|---|
| A13 | 中 | Host `command.execute` 缺 `expectedRevision` 时误报 `E_INTERNAL`：Host 恒传 `expectedRevision: undefined`，`requestFingerprint` 的 `hasOwn` 判空后仍把 `undefined` 交给 `canonicalStringify` 抛普通 Error；`args` 内含 `undefined` 同样 `E_INTERNAL` | `src/runtime/runtime.js`：`expectedRevision` 存在性/整数校验提到指纹与幂等查询之前（缺失报 `E_ARG_MISSING`、非整数报 `E_ARG_TYPE`）；新增 `fingerprintValue` 将嵌套 `undefined` 归一为 `null`，不可序列化值退化标记而不抛 `E_INTERNAL` | 新增 `rework A13`：Host `command.execute` 缺 `expectedRevision` / 显式 `undefined` → `E_ARG_MISSING`；`args.quantity=undefined` → `E_ARG_MISSING`；`save.save` 缺 `expectedRevision` → `E_ARG_MISSING`；随后合法写仍成功（状态零污染）。`node tests/run.js` → 54/54/0/0 |
| A14 | 低 | 文档旧数字/旧结论未同步：`README.md`（43 passed / 4,406 / 1,122 / draft6）、`docs/README.md`（R1 段仍写“不通过待整改”与 43）、`R1-LEGACY-TEST-MAPPING.md` 第 5 行（43 项，与第 87 行 53 项矛盾）、`GRL-PROJECT-PLAN.md` 决策进度行（43/0/0） | 全部同步为 54 项 / 4,820 行 / 1,607 行 / draft7，并改写 R1 状态为“A01–A12 返工 + A13–A16 复审整改，待项目方确认”；新增本节 | 复审抽查命令：`Select-String` 扫描 43 passed/43 项/4,406/1,122 无残留（仅历史文档 `R1-AUDIT-REPORT.md`、`R1.md` “原 43 项”与 `docs/research/README.md` 的 draft6 历史描述保留） |
| A15 | 低 | 冻结错误码表列 `E_CONTENT_DUPLICATE` 但 `src/` 无抛出点（内容键重复统一报 `E_CONTENT_KEY`）；`diffTables` 以 `Map` 按功能键索引依赖键唯一 | `CHALK-R1-SUBSET.md` §5：从冻结清单移除 `E_CONTENT_DUPLICATE` 并注明并入 `E_CONTENT_KEY`，声明“本清单每个错误码在 `src/` 中有可达抛出点”；`src/runtime/diff.js` 在建立 `Map` 前注明键唯一前提（来自提交前扫描 + 写路径拒绝）及放宽语义时的改造要求 | 规范修订已落盘；`verify-r1.mjs` 52/0；后续复审可复核错误码可达性与注释 |
| A16 | 低 | 未绑定诊断文案错位：`RULE R { A(x, v), p = q + 1 }` 报 `E_SEM_UNBOUND: 赋值右侧变量未绑定: p`（实际未绑定为 `q`，且 `p` 在左侧） | `src/sema/analyzer.js`：`analyzeGoals` Pass C 新增 `firstUnbound`，赋值右侧/比较左侧/比较右侧分别报真实未绑定变量名；删除把未绑定左侧误标为“赋值右侧”的旧分支 | `rework A13` 附带断言：`RULE R(x) { T(x), x = q }` → `E_SEM_UNBOUND` 且消息包含 `q`；旧用例仍全绿 |

整改后复验（2026-12-27 实跑）：

```text
node tests/run.js
→ SUMMARY total=54 passed=54 failed=0 skipped=0

node docs/phase-reports/verify-r1.mjs
→ R1 SELF-CHECK: 52 passed, 0 failed
```

复审结论：**A01–A12 真实修复；A13–A16 已整改并复验通过；无遗留阻断/高/中问题，R1 可按内部复审口径关闭并进入 R2 排期（项目方确认与否仍以项目方意见为准）**。
