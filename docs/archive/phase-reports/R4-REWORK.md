# CHALK R4 返工记录（首轮独立审查整改）

> 日期：2026-12-27
> 依据：`docs/archive/phase-reports/R4-REVIEW.md`（首轮独立审查，结论「不通过（首轮；需返工后复审）」）§9 返工清单。
> 范围：仅整改 R4-REVIEW 的 4 项发现（A01 中 / A02 低 / A03 低 / A04 低）及建议项；不改变 R4 冻结范围与 R1–R3 语义。零新增错误码（仍 104 码），零第三方依赖。

## 1. 首轮审查结论回顾

| 编号 | 级别 | 发现 | 结论 |
|---|---|---|---|
| A01 | 中 | `analyze.prove` 把「仅循环支持、无基础推导」的分支当作证明，`nextCursor` 以相同节点数签发 → 续页同游标自环永不收敛（违反 §6.3 L211/L212） | 必须返工 |
| A02 | 低 | `GET/HEAD /api/mode` 未做同源校验，跨源可读自描述（违反 §8.1 L297；`R4.md` 偏差 #17 措辞与实现互斥） | 必须返工 |
| A03 | 低 | 迁移步骤 `steps[].ops` 记录为字典序而非执行顺序（规范未指明、测试按字典序固化） | 必须返工（二选一，本次选「保持执行顺序」） |
| A04 | 低 | `save.migrate` 规格文件不存在时返回 `phase:'host'` 的 `E_ARG_MISSING`（违反 §3.3「Host `save.migrate` 都归入 `'save'`」） | 必须返工 |

## 2. 整改明细

### A01 `analyze.prove` 循环分支与续页收敛（中）

- **根因**：`src/interp/prove.js` 的 `proveNode` 接受任意可满足分支，即使所有子节点均为 `kind:'cycle'`（`cyclicOnly` 仅记录未拒绝）；`proveTuple` 因此给出 `truncated:true`；`src/host/api.js` 无条件按 `res.truncated` 签发游标，续页以相同节点数重算 → 返回同一游标。
- **修复**：
  - `src/interp/prove.js`：`proveNode` 在规则循环中判断 `childNodes.length > 0 && childNodes.every(c => c.kind === 'cycle')`（仅循环支持且无基础推导）→ 回滚 `state.nodes` 到该分支起点并 `continue` 尝试下一条规则；所有规则穷尽且未触发截断时返回 `null`。移除 `{ cyclic }` 标记字段，统一以节点 `kind` 判定。
  - `src/interp/prove.js` `proveTuple`：`found === null` 时仅当 `state.truncated` 为真才返回 `{proof: truncatedNode, truncated:true}`；否则防御性返回 `{proven:true, proof:null, truncated:false}`（不伪称截断）。
  - `src/host/api.js` `analyze.prove`：`nextCursor = (res.truncated && res.nodes > offset) ? encodeCursor(ws, res.nodes) : null`，只有本页确实多展开节点才签发新游标，保证续页必收敛。
- **规范同步**：`docs/spec/CHALK-R4-SUBSET.md` §6.3 续页口径补充「搜索必须收敛：跳过仅循环分支；穷尽即 `truncated:false` 且 `nextCursor:null`；仅当 `nodes > 起点` 才返回非空 `nextCursor`，不得出现同一游标无限重复」。
- **测试固化**（`tests/r4/run.js` 新增夹具 `prove/cycle.chalk` / `prove/cycle.chalkc` 与 4 条断言，R4 总数 209 → 214）：
  - `R4-PRV-23` 自递归纯循环分支在前 + 基础规则在后（`Reach`）：返回规则节点 → 事实节点 `Base(1)`，`nodes=2`、`truncated:false`、`nextCursor:null`，证明中无 `truncated` 占位；
  - `R4-PRV-24` 互递归纯循环分支在前 + 基础规则在后（`A/B`）：同上取基础证明；
  - `R4-PRV-25` 混合分支（`Self{Base,Self}` 在前、`Self{Base}` 在后）：证明含 `{kind:'fact'}` 与 `{kind:'cycle', relation:'Self', tuple:[1]}`（键集合恰为 `kind,relation,tuple`），`nodes=3`、`truncated:false`；
  - `R4-PRV-26` `Reach [1] limit:1` 首屏 `truncated:true` 且带游标，续页 1–4 轮收敛到 `truncated:false`、`nextCursor:null`、`nodes=2` 及基础证明（不再同游标自环）；并断言夹具源码/内容字节前后不变（只读性）。
- **偏差登记**：`R4.md` §6 偏差 #4 补充跳过纯循环分支、穷尽即 `truncated:false`/`nextCursor:null` 与 `nodes > 起点` 签发条件。

### A02 Workbench `/api/mode` 同源校验（低）

- **根因**：`workbench/server.js` 只在 `handleInvoke` 做 `isSameOrigin`，`/api/mode` 分支直接返回 `200`。
- **修复**：抽取 `rejectCrossOrigin(req, res)`（同源通过返回 `false`；跨源写 `403` + `E_WB_CROSS_ORIGIN` 并返回 `true`），`handleInvoke` 与 `/api/mode`（GET/HEAD，位于静态路径判定之前）共用，口径一致。
- **测试固化**：`tests/workbench/e2e.js` A05 追加 5 条断言（测试项数仍 37）：跨源 `Origin: http://evil.example` 的 `GET /api/mode` → 403 `E_WB_CROSS_ORIGIN`、`HEAD /api/mode` → 403；同源 `Origin: http://127.0.0.1:<port>` 的 `GET /api/mode` → 200 且 `mode:'readonly'`；原有 `HEAD` 200 无体与 `Content-Length` 一致断言保留。
- **文档同步**：`R4.md` §6 偏差 #17 改为「与 `POST /api/invoke` 共用同一同源校验，跨源请求 403 `E_WB_CROSS_ORIGIN`」，与 `CHALK-R4-SUBSET.md` §8.1「同受同源校验约束」一致。

### A03 迁移 `steps[].ops` 执行顺序（低）

- **根因**：`src/persist/migrate.js:316` 对 `ops` 名称做了 `.sort()`（字典序），与规格书写/执行顺序不一致。
- **修复**：`ops: hop.ops.map(o => (o && o.op) || '')`，按该跳实际执行顺序记录。
- **规范同步**：`docs/spec/CHALK-R4-SUBSET.md` §3.2 每跳步骤明确 `ops: [...op 名（按该跳执行顺序）]`。
- **测试同步**：`tests/r4/run.js` `R4-MIG-5` 与 `tests/mcp/run.js` 迁移步骤断言改为 `['renameTable','renameColumn','mapValues','addColumn']`（与规格写法一致）；`tests/workbench/e2e.js` / `tests/consistency/run.js` 仅断言 `['mapValues']`，不受影响。

### A04 `save.migrate` 规格装载错误 phase 归一（低）

- **根因**：规格文件路径经 `_resolveReadPath` 校验，文件不存在时抛 `phase:'host'` 的 `E_ARG_MISSING`，穿透到 `save.migrate` 信封。
- **修复**：`src/host/api.js` `save.migrate` 在 `ws.busy` 区间内单独包裹规格装载：`E_ARG_MISSING` 或文件读取失败 → `E_MIGRATION_FORMAT`（`phase:'save'`，消息含「迁移规格文件不存在/无法读取」）；其余非 `'save'`/`'load'` 阶段的 `ChalkError` 归一为 `phase:'save'`。
- **规范同步**：`docs/spec/CHALK-R4-SUBSET.md` §3.3 `E_MIGRATION_FORMAT` 描述补充「规格文件不存在/不可读」。
- **测试固化**：`tests/r4/run.js` 新增 `R4-MIG-31`：`migrationsPath` 指向不存在文件时 `save.migrate` → `E_MIGRATION_FORMAT` 且 `phase === 'save'`、消息含「迁移规格文件不存在」。

## 3. 审查建议项落字

- §8.1 与偏差 #17 措辞统一、§6.3 续页硬约束：已完成（见 A01/A02）。
- `analyze.prove` 只读性固化断言：`R4-PRV-22` 继续断言 revision/表行不变，新增 `R4-PRV-26` 额外断言夹具源码/内容文件字节前后一致；实现侧 `proveTuple` 只做只读求值，不触达写路径。
- `/api/mode` 的 `HEAD` 正例：A05 原有 HEAD 200/无体/长度断言保留，并新增跨源 HEAD 403 断言。
- Workbench 前端 XSS 浏览器级验证：本机仍无无头浏览器驱动，维持静态守卫 + HTTP 级验证与偏差 #19 声明；后续若具备条件再补 DOM 实测记录。
- `save.list` 的 `saves/` 目录列举口径：`HOST-API-V1.md` §3.4 已有说明，本次不改 CLI 行为与错误码矩阵（避免无谓扩面）。

## 4. 返工后全量回归（2026-12-27，Node v24 / Windows）

| 命令 | 结果 |
|---|---|
| `node tests/run.js` | `SUMMARY total=54 passed=54 failed=0 skipped=0` |
| `node tests/conformance/run.js` | `CONFORMANCE total=485 passed=485 failed=0 coverageFailures=0`（`[host-v1] 119/119`、`[error-codes] 212/212`） |
| `node tests/conformance/error-codes.js` | `ERROR-CODES total=212 passed=212 failed=0` |
| `node tests/r3/run.js` | `R3-TESTS total=49 passed=49 failed=0` |
| `node tests/r4/run.js` | `R4: 214/214 passed`（209 + A01×4 + A04×1） |
| `node tests/mcp/run.js` | `MCP-TESTS total=33 passed=33 failed=0` |
| `node tests/workbench/e2e.js` | `WORKBENCH-E2E total=37 passed=37 failed=0`（A05 内新增 5 条 `/api/mode` 同源断言） |
| `node tests/consistency/run.js` | `CONSISTENCY total=18 passed=18 failed=0` |
| `node tests/perf-bench.js` | `PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7` |
| `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0` |
| `node scripts/scan-no-game-terms.js --self-test` | `SCAN-SELF-TEST total=16 failed=0` |
| `node scripts/verify/verify-r1.mjs` | `R1 SELF-CHECK: 52 passed, 0 failed` |
| `node scripts/verify/verify-r2.mjs` | `R2 SELF-CHECK: 27 passed, 0 failed` |
| `node scripts/verify/verify-r3.mjs` | `R3 SELF-CHECK: 49 passed, 0 failed` |

## 5. 复审输入清单

- 源码改动：`src/interp/prove.js`、`src/host/api.js`、`src/persist/migrate.js`、`workbench/server.js`。
- 测试改动：`tests/r4/run.js`（214 项）、`tests/mcp/run.js`（断言顺序）、`tests/workbench/e2e.js`（A05 同源断言）。
- 规范/报告改动：`docs/spec/CHALK-R4-SUBSET.md`、`docs/archive/phase-reports/R4.md`（偏差 #4/#17）。
- 未新增错误码（104 码不变）、未新增文件除本记录；`docs/archive/phase-reports/R4-REVIEW.md` 保持原样。

结论：首轮审查 A01–A04 全部整改并由自动化断言固化，全量回归无退化；提交复审（独立子代理关闭审查），复审通过后进入 `R4.md` 终稿与提交。
