# R4 首轮审查报告（独立复核）

> 审查日期：2026-12-27
> 审查对象：`docs/spec/CHALK-R4-SUBSET.md`（`v0.1-draft1`，§2–§12）、`docs/HOST-API-V1.md`（§3.4 追加方法表）、`docs/archive/phase-reports/R4.md`（含 §6 偏差 1–21）、`docs/archive/phase-reports/R4-PERF.md`、`docs/ERROR-CODES.md`；实现 `src/persist/{save,migrate,replay}.js`、`src/runtime/runtime.js`、`src/interp/{eval,prove}.js`、`src/host/api.js`、`src/mcp/server.js`、`workbench/server.js`、`workbench/public/{index.html,app.js,styles.css}`、`src/cli.js`；测试与工具 `tests/r4/run.js`、`tests/consistency/run.js`、`tests/conformance/error-codes.js`、`tests/mcp/run.js`、`tests/workbench/e2e.js`、`tests/perf-bench.js`、`scripts/scan-no-game-terms.js`、`scripts/verify/verify-r4.mjs`（另重跑 R1–R3 既有套件与 `verify-r3.mjs`）。
> 审查方式：静态交叉阅读（规范条款 ↔ 实现 ↔ 测试 ↔ 报告）+ 全量实跑基线（回归/一致性/错误码/R4/R3/MCP/Workbench E2E/性能/静态扫描/自验脚本）+ 自写对抗探针（迁移链 dryRun 与失败不落盘、篡改矩阵、并发与幂等、MCP 受控写全分支、Workbench 只读/写/跨源/静态路径、`analyze.prove` 循环与翻页、只读调用无副作用）；**除新增本报告外，未修改仓库任何文件**。
> 审查者：妙手（CatPaw）内部独立子代理（与实现者无共享上下文）；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；Windows 10 + PowerShell；工作目录 `E:\秘契资料\研究课题\[引擎]DRPG`（零第三方依赖、CommonJS）。
> 落盘说明：①所有对抗探针与夹具置于 `tests\.tmp-r4-review-1911\`（工作区内），复现完成后已整体删除，仓库内无残留；②除新增 `docs/archive/phase-reports/R4-REVIEW.md` 外未修改任何实现/测试/规范/文档，未执行任何 git 写操作；③按审查任务口径，流程内的未收尾状态——`R4-REWORK.md`/`R4-CLOSURE-REVIEW.md` 尚未产出、本报告为新鲜落盘、`R4.md` 仍标「进行中」、`verify-r4.mjs` 关于收尾文档的检查失败（本报告落盘前 8 项、落盘后 7 项）——**不计为缺陷**，只在 §2.2 如实记录；④`scripts/verify/verify-r4.mjs` 在本次审查开始时即为工作区未跟踪文件（`git status --short` 可见），非本次新增；⑤以下所有数字均为本次本人实跑所得，未把实现者自验数字当作证据。

---

## 1. 结论先行

**总评：不通过（首轮；需返工后复审）。**

【事实】十三组基线命令可复跑且结果与 `R4.md` 声明一致（本人实跑，明细见 §2.2）：回归 `54/54`、一致性 `485/485`（含 `host-v1 119/119`、`error-codes 212/212`）、`R4 209/209`、`R3 49/49`、`MCP 33/33`、`Workbench E2E 37/37`、三端一致性 `18/18`、`PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7`、静态扫描 `SCAN PASS files=25 hits=0`（自测 `16/16`）、`verify-r3 49 passed, 0 failed`、`verify-r4 65 passed, 8 failed`（8 项失败**恰好**全部是收尾文档类检查）。

【事实】本次独立复核确认 **阻断 0、高 0、中 1（A01）、低 3（A02–A04），合计 4 项**。缺陷面窄、返工量小，但 **A01 落在 R4 新增交付 `analyze.prove` 的规范硬条款（§6.3）上，且会给出不可作为证明的占位 `proof`、其分页永不收敛**，按阶段纪律本轮不能直接关闭：

1. **A01（中）** `analyze.prove` 遇到「只有循环支持、无基础推导」的规则分支时，不把该分支判为不成立，而是**立即返回**它（`src/interp/prove.js:263-281`）：当低 id 规则是递归规则时，返回的 `proof` 是 `{kind:'truncated',…}` 占位、`truncated:true`，且续页游标以「已展开节点数」编码（`src/host/api.js:1428`）——由于每次重算都得到同一个节点数，**续页请求反复返回同一个 cursor，`truncated` 永不为 false**。规范 §6.3（L211）写明「若某分支只能循环支持且无基础推导，则该分支不算证明」「`truncated` 是否因 `limit` 截断」。同族缺口：`{kind:'cycle'}` 节点与「循环不支持不算证明」在 R4 测试中**无一条断言**（`grep 'cycle'` 于 `tests/r4/run.js` 0 命中）。
2. **A02（低）** Workbench `GET/HEAD /api/mode` 未做同源校验（`workbench/server.js:318`）：同一 `Origin: http://evil.example` 下 `/api/mode` 返回 200 + 完整 JSON，而 `POST /api/invoke` 同样请求头返回 403 `E_WB_CROSS_ORIGIN`。规范 §8.1（L297）要求「该端点与 `POST /api/invoke` 同受同源校验约束」；`R4.md` 偏差 #17 把它描述为「同源校验域内」，与实现不符。因无 CORS 响应头（浏览器侧读不到响应体），影响有限。
3. **A03（低）** 迁移步骤记录的 `ops` 被字典序排列而非执行顺序（`src/persist/migrate.js:316` 的 `.sort()`），`tests/r4/run.js:946`（R4-MIG-5）把字典序写死为断言；规范 §3.2（L119）只写「记录步骤 `{…, ops: [...op 名], …}`」未规定顺序，因此该口径既未被规范明示、也未登记为偏差。
4. **A04（低）** `save.migrate` 指定的迁移规格文件不存在时返回 `phase:'host'` 的 `E_ARG_MISSING`（`src/host/api.js:1619` 走 `_resolveReadPath`，`hostErr` 固定 `phase:'host'`），与规范 §3.3（L133）「`phase` 统一为 `'save'`（…；Host `save.migrate` 都归入 `'save'`）」不符。规格文件格式错/解析错时 `phase` 正确为 `'save'`，仅「文件不存在」这一条分支越界。

【事实】除上述 4 项外，R4 的主干能力经本人实测**未再发现问题**（§7）：13 步校验顺序与篡改矩阵、迁移 dryRun/执行一致与失败不改原档（原档字节不变、无临时文件残留）、每跳校验和、幂等与 `E_STALE_REVISION`/`E_HOST_CONCURRENT_WRITE`/`E_HOST_DUPLICATE_REQUEST`、`approvalId` 回显、`allowWrite:false` 全拒写、只读调用不改 revision 与存档字节、Host API 只追加（21 方法 / `API_VERSION='1.0'` / 13 字段信封 / 8 字段诊断）、性能索引恒等（4 项 `equal=yes`，全部预算通过）、静态扫描 0 命中、MCP 默认只读 9 工具且 8 种写方法名全部 `-32602`、写模式两开关、elicitation/MRTR 9 条分支（伪造签名、篡改 `exp`、改参、重放、过期、decline、无能力、跳过挑战、accept）逐条符合预期且未执行写、审计 JSONL 15 字段、路径围栏、Workbench 只读 17 白名单 + 写 4 方法 `confirm:true` 判别与剥离、跨源 403、静态路径 403 `E_WB_PATH`、`/api/mode` 不泄露 `allowWrite`、`--schema-version` 非法值非 0 退出、三端一致性无弱化归一化（`normEnv` 仅删 `workspaceId`/`elapsedMs`、替换 cursor）、错误码 104 个静态提取与矩阵双向闭合。

【建议】返工优先级：

1. **A01（必须）**：`proveNode` 只在「分支存在非循环子节点」时才接受该规则，否则回滚节点计数并继续下一条规则（穷尽后 `null`）；`proveTuple` 仅在 `state.limit` 真被命中时才返回 `truncated:true` 占位；补 3 条测试（纯循环分支被跳过并命中基础规则、互递归同场景、循环分支不产生 `truncated`/`nextCursor`），并断言 `{kind:'cycle'}` 节点形状；
2. **A02（必须，1 行级）**：`/api/mode` 分支前置 `isSameOrigin(req)`，与静态处理器/`/api/invoke` 同口径；补 E2E 负例（跨源 `/api/mode` → 403 `E_WB_CROSS_ORIGIN`），并把 `R4.md` 偏差 #17 的「同源校验域内」改成与规范一致的表述；
3. **A03 / A04（建议本轮一并修）**：`ops` 改记执行顺序（`hop.ops.map(o => o.op)`，同步改 `tests/r4/run.js:946`），或在规范 §3.2 明写「`ops` 按字典序记录」并补登记；`save.migrate` 装载迁移规格失败时把 `phase` 归一到 `'save'`（`E_MIGRATION_FORMAT`）或 `'load'`，并补 1 条 `phase` 断言；
4. 重跑 §2.2 全部命令（确认 54/485/209/49/33/37/18 与性能/扫描数字不退化、新增测试计数同步），再复审。

---

## 2. 审查基线与已执行命令

### 2.1 规范基线（关键条款，行号为现状）

| 条款 | 位置 | 审查关注点 |
|---|---|---|
| §2.1 顶层字段与 `schemaVersion` | `CHALK-R4-SUBSET.md:39-53` | `schemaVersion` 缺省视为 1；`!==` 期望值 → `E_MIGRATION_REQUIRED`（`data:{fromVersion,toVersion}`）；校验和覆盖除自身外全部顶层键（含 `schemaVersion`） |
| §2.2 固定装载校验顺序（冻结） | `:54-73` | 13 步「首个失败即停」；第 3 步含 `schemaVersion` 类型检查（`E_SAVE_CONTRACT`）；第 5 步早于第 11/12 步；第 13 步 `checkRuntimeInvariant` 原码透传 |
| §2.3 篡改用例要求 | `:76-78` | 13 类篡改均不得加载成功且错误码正确、原文件不变 |
| §3.2 通用操作集 / 迁移链 | `:102-125` | 6 个 op（`renameTable`/`renameColumn`/`addColumn`/`dropColumn`/`mapValues`/`setValue`）；`schemas` 列名声明（`:113`）；每跳记录 `{from,to,description,ops,checksum}`（`:119`）；信封校验（`:120`）；终点 `validateSave(...,{schemaVersion:toVersion})` 与 `E_MIGRATION_VERSION`（`:121`）；失败不改原档 + 临时文件 `renameSync`（`:122`）；`dryRun`（`:123`）；结果信封（`:124`） |
| §3.3 错误码 | `:126-133` | `E_MIGRATION_{NO_PATH,REQUIRED,FORMAT,OP,VERSION}`；`phase` 统一 `'save'`（`Host save.migrate 都归入 'save'`） |
| §4.1 重放口径 | `:137-154` | 6 项逐项比对（含 `diff-facts` + `diffReport`，`:149`、`:153`）；终态比对；成功/失败信封字段（`:151-152`）；绝不写回原档（`:154`） |
| §5 写并发与 revision | `:162-169` | 4 个写方法必带 `expectedRevision` + `requestId`；`E_STALE_REVISION{expectedRevision,currentRevision}`；失败无副作用清单；幂等键与 `E_HOST_DUPLICATE_REQUEST`；`dryRun:true` 不进幂等缓存 |
| §6 Host API 只追加 | `:173-225` | `API_VERSION='1.0'`、13 字段信封、8 字段诊断、15 冻结 + 6 追加 = 21；`analyze.impact` 只追加 `upstream`/`affectedConstraints`/`queries`（`:191`）；`analyze.prove` 口径与循环/截断规则（`:201-216`，硬条款在 `:211`） |
| §7 MCP 受控写 | `:227-287` | 默认只读 9 工具（`:229-231`）；`--enable-write` 追加 4 写工具与各工具必填键（`:233-236`）；MRTR/elicitation 两次调用流程与 4 类失败 reason（`:240-262`）；`requestState` 签名结构与 nonce 一次性（`:264-269`）；审计 15 字段与路径围栏（`:271-276`）；限额与注入标注（`:278+`） |
| §8.1 Workbench 运行模式 | `:292-300` | 默认只读 17 白名单；`--enable-write` 追加 4 写方法；写方法 `confirm === true` 且剥离后再转发；`GET/HEAD /api/mode` 与 `/api/invoke` **同受同源校验约束**（`:297`）；不得泄露 `allowWrite`；`--schema-version` 透传与非法值非 0 退出（`:298`） |
| §8.2 MVP 功能 / `data-testid` | `:302-320` | 七步旅程；25 个稳定 `data-testid`（`:319`）；前端不 `require`/不读写文件/不 `innerHTML`/无外链 |
| §9 性能与索引 | `:322+` | 索引与线性语义等价；`disableIndex` 仅作对照 |
| §10 静态扫描 / §11 一致性 / §12 错误码 | `:340+` | 5 条扫描规则；三端同输入对比；104 个错误码登记闭合 |

### 2.2 已执行的审查命令（全部本人实跑，2026-12-27）

| # | 命令 | 结果行 |
|---|---|---|
| 1 | `node tests/run.js` | `SUMMARY total=54 passed=54 failed=0 skipped=0` |
| 2 | `node tests/conformance/run.js` | `CONFORMANCE total=485 passed=485 failed=0 coverageFailures=0`（`spec-examples 17/17`、`matrix 94/94 features=13`、`api 29/29`、`r3-spec-examples 14/14`、`host-v1 119/119`、`error-codes 212/212`） |
| 3 | `node tests/conformance/error-codes.js` | `ERROR-CODES total=212 passed=212 failed=0` |
| 4 | `node tests/r4/run.js` | `R4: 209/209 passed` |
| 5 | `node tests/r3/run.js` | `R3-TESTS total=49 passed=49 failed=0` |
| 6 | `node tests/mcp/run.js` | `MCP-TESTS total=33 passed=33 failed=0` |
| 7 | `node tests/workbench/e2e.js` | `WORKBENCH-E2E total=37 passed=37 failed=0` |
| 8 | `node tests/consistency/run.js` | `CONSISTENCY total=18 passed=18 failed=0` |
| 9 | `node tests/perf-bench.js` | `PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7`；P95：`eq-where 14.3ms ≤500`、`join-eq 21.699ms ≤500`、`rule-closure 16.665ms ≤2000`、`rule-lookup 12.003ms ≤500`、`command-execute 27.055ms ≤500`、`save-build-validate 13.887ms ≤1000`、`save-replay 679.651ms ≤3000`；索引 vs 线性 4 项 `equal=yes`（`eq-where rows=66 47806/914354`、`join-eq rows=1000 49274/2114822`、`rule-closure rows=820 48554/915102`、`rule-lookup rows=66 45472/912020`） |
| 10 | `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0` |
| 11 | `node scripts/scan-no-game-terms.js --self-test` | `SCAN-SELF-TEST total=16 failed=0` |
| 12 | `node scripts/verify/verify-r3.mjs` | `R3 SELF-CHECK: 49 passed, 0 failed` |
| 13 | `node scripts/verify/verify-r4.mjs` | `R4 SELF-CHECK: 65 passed, 8 failed`；8 项 FAIL 为：`R4.md WBS 无「进行中/待做」残留`、`R4.md 已记录阶段完成状态`、`R4.md 验收表无「待完成」、§6 无占位、§7 已填审查关闭记录`、`R4-REVIEW.md 存在（首轮独立审查记录）`、`R4-REWORK.md 存在（返工记录）`、`R4-CLOSURE-REVIEW.md 存在且记录通过/关闭结论`、`README.md 同步 R4 完成状态…`、`docs/README.md 同步 R4 完成状态与 R4-12 产物…` —— 全部属收尾流程待办，**不计为缺陷**。注：本报告落盘后（`R4-REVIEW.md` 已存在）复跑同一命令得 `66 passed, 7 failed`——「`R4-REVIEW.md` 存在」一项转绿，其余 7 项仍为流程内待办，符合预期 |

补充读数（本人实算）：`src/`+`workbench/`（含 `public/app.js`）中 `\bE_[A-Z0-9_]+\b`（忽略 `_` 结尾通配）去重后 **104** 个，与 `R4-ERROR-CODES.md` 收录集合双向闭合（文档侧 0 缺失）；其中 `src/`+`workbench/server.js` 102 个、前端壳 2 个（`E_WB_NETWORK`、`E_WB_BAD_RESPONSE`）。

### 2.3 对抗探针（全部位于 `tests\.tmp-r4-review-1911\`，审查后整体删除）

| 探针 | 覆盖 |
|---|---|
| `probe1.js` | 造 v1 存档 → `save.migrate` dryRun 与执行（校验和/文件字节/临时残留/幂等缓存）→ 中途失败链（原档不变）→ 4 个 op 顺序探测 → `validateSaveEnvelope` 13 例篡改矩阵 → `validateSave` 顺序（`schemaVersion` 先于表契约）→ 旧档缺 `schemaVersion` |
| `probe2.js` / `probe2b.js` | `expectedRevision` 缺失/非整数/负值/过期；幂等（同参重放 / 异参 / 异 `expectedRevision` / 异 `savePath`）；`approvalId` 回显；`allowWrite:false` 四写方法全拒且不建 `saves/`；10 个只读方法均不改 revision 与存档字节；未知方法；游标 |
| `probe3.js` | MCP 只读默认工具面 + 8 种写方法名拒绝 + 无审计文件；`--enable-write` 与 `CHALK_MCP_ENABLE_WRITE=1` 两种开关；无 elicitation 能力、首次挑战、跳过挑战、伪造签名、篡改 `exp`、改参、重放、过期（TTL 400ms、等 700ms）、decline、accept 十条分支；路径围栏；审计 JSONL 逐行 15 键 |
| `probe4.js` | Workbench 只读 `/api/mode` 与只读调用；只读 + `confirm:true` 写方法；跨源 `/api/invoke` 与跨源 `/api/mode`；静态路径 8 组；写模式 `confirm` 缺失/字符串 `'true'`/布尔 `true`；缺 `expectedRevision`/过期；`createWorkbenchServer({schemaVersion})` 与 CLI `--schema-version` 非法值 |
| `probe5.js` | `analyze.prove`：自递归低 id 规则 + 基础规则、互递归、基础规则优先对照、续页 6 轮 |
| `probe6.js` | `save.list`（含坏档/篡改档条目）、`save.inspect`（`savePath`/`file`/`saveId`）、`save.verify`、`save.replay` 形状、`analyze.impact` 追加字段、`workspace.source`、CLI 旧 `save <file> --out`、未知 `save` 子命令、`save list`、`save migrate` 缺规格文件 |
| 内联脚本 | `save.migrate` 缺迁移规格文件时 `phase`；合法格式规格下的 `E_MIGRATION_NO_PATH`（`data:{fromVersion,toVersion,reached}`）与 `E_MIGRATION_VERSION`（`data:{toVersion,expectedVersion}`）；README 计数与错误码静态重数 |

---

## 3. 问题总表

| 编号 | 严重度 | 标题 | 主要位置 |
|---|---|---|---|
| A01 | 中 | `analyze.prove` 把「只有循环支持的分支」当证明：返回占位 `proof`、误报 `truncated`，且分页永不收敛；`kind:'cycle'` 分支无测试 | `src/interp/prove.js:263-281,315-320`；`src/host/api.js:1428`；`docs/spec/CHALK-R4-SUBSET.md:211` |
| A02 | 低 | Workbench `GET/HEAD /api/mode` 未做同源校验（与规范 §8.1 及 `R4.md` 偏差 #17 表述不符） | `workbench/server.js:318`；`docs/spec/CHALK-R4-SUBSET.md:297`；`docs/archive/phase-reports/R4.md` 偏差 #17 |
| A03 | 低 | 迁移步骤 `ops` 记录为字典序，与「应用该条迁移的 ops」语义及实现执行顺序不一致，且规范未明定、偏差未登记 | `src/persist/migrate.js:316`；`tests/r4/run.js:946`；`docs/spec/CHALK-R4-SUBSET.md:119` |
| A04 | 低 | `save.migrate` 迁移规格文件不存在时返回 `phase:'host'` 的 `E_ARG_MISSING`，违反 §3.3「Host `save.migrate` 都归入 `'save'`」 | `src/host/api.js:1619`；`docs/spec/CHALK-R4-SUBSET.md:133` |

---

## 4. 中严重度问题

### A01【中】`analyze.prove` 把「只有循环支持的分支」当作证明：占位 `proof`、误报 `truncated`、分页永不收敛

**位置**：`src/interp/prove.js:263-281`（规则循环取首个可解规则，`cyclic` 只作为返回值标记）、`:315-320`（`if (!found || found.cyclic)` → `truncated:true` + 占位证明）、`src/host/api.js:1428`（`nextCursor = res.truncated ? encodeCursor(ws, res.nodes) : null`）。

【事实】

1. 规范 §6.3（`docs/spec/CHALK-R4-SUBSET.md:211`）规定：循环节点 `{ kind:'cycle', relation, tuple }`「若某分支只能循环支持且无基础推导，则该分支不算证明」；同段规定 `truncated` 是「**是否因 `limit` 截断**」、「`nextCursor`：截断时非空」。规范 `:216` 又把续页口径定义为「以已展开节点数 `o` 为起点、`limit` 放大为 `min(2000, limit + o)` 重算，**直至某页 `truncated:false`**」。
2. 实现与上述三条均冲突：`proveNode` 对关系 R 的规则按 id 升序逐条尝试，**只要 `runSequence` 有解就立刻返回**（`:281`），即使 `solved.children` 全部 `cyclic`；`proveTuple` 收到 `found.cyclic` 后并不认为「该分支不算证明」，而是返回 `{ proven:true, proof:{kind:'truncated',…}, truncated:true }`（`:316-318`）。`truncated` 的语义被复用成「找不到非循环证明」的兜底，且 `state.limit` 根本没有被命中。
3. 续页因此**不可能收敛**：游标 payload 是 `{h:hostId, w:workspaceId, i:instanceId, r:revision, o:offset}`（`src/host/api.js` 的 `encodeCursor(ws, res.nodes)`），而循环分支下每页重算得到的 `nodes` 恒为同一个值（自递归 2、互递归 3），于是服务端每页都返回**完全相同**的 `nextCursor`。按 `:216` 与 `R4.md` 偏差 #4 的「翻页直到 `truncated:false`」写法，客户端会无限循环。
4. 测试盲区：`tests/r4/run.js:68-69` 的 `Path` 模型把**基础规则写在前面**（`RULE Path(a,b){Edge(a,b)}` 在 `RULE Path(a,c){Path(a,b),Edge(b,c)}` 之前），所以 `R4-PRV-9..12` 永远只在「首个可解规则非循环」的路径上跑；`tests/r4/run.js`、`tests/consistency/run.js`、`scripts/verify/verify-r4.mjs` 全文无 `cycle` 字样，`{kind:'cycle'}` 节点形状与「循环不支持不算证明」条款**没有任何断言**。

【复现】将下述脚本存为 `tests/.tmp-prove.js` 后 `node tests/.tmp-prove.js`（约 20 行，自行清理 `.tmp-prove/`）：

```js
const fs = require('fs'), path = require('path');
const { createHost } = require(path.join(__dirname, '..', 'src', 'host', 'api.js'));
const TMP = path.join(__dirname, '.tmp-prove');
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
fs.writeFileSync(path.join(TMP, 'm.chalk'), `MODULE m
TABLE Base { KEY(id) id Int };
RULE Reach(id) { Reach(id) }
RULE Reach(id) { Base(id) }
`);
fs.writeFileSync(path.join(TMP, 'c.chalkc'), 'CONTENT PACK "p" VERSION 1;\nBase: (1);\n');
const h = createHost({ rootDir: TMP });
const ws = h.invoke('workspace.open', { systemPaths: ['m.chalk'], contentPaths: ['c.chalkc'] }).data.workspaceId;
const r = h.invoke('analyze.prove', { workspaceId: ws, relation: 'Reach', tuple: [1] });
console.log(r.data.proof.kind, r.data.nodes, r.data.truncated, !!r.data.nextCursor);
const r2 = h.invoke('analyze.prove', { workspaceId: ws, relation: 'Reach', tuple: [1], cursor: r.data.nextCursor });
console.log(r2.data.proof.kind, r2.data.nodes, r2.data.truncated, r2.data.nextCursor === r.data.nextCursor);
```

实测输出（本次 `probe5.js`）：

- 自递归 + 基础规则（递归规则 id 小）：首轮 `proven:true, proof:{kind:'truncated',relation:'Reach',tuple:[1]}, nodes:2, truncated:true, nextCursor:'eyJoIjoi…In0'`；随后 6 轮续页**每轮都是** `nodes:2, truncated:true, proofKind:'truncated'`，且 `sameCursor:true`（游标与首轮完全相同）。
- 互递归 + 基础规则（`RULE A{ B } / RULE B{ A } / RULE A{ Base }`）：首轮 `nodes:3, truncated:true, proof.kind:'truncated'`，续页同样不再推进。
- 对照（基础规则在前：`RULE A{ Base } / RULE A{ B } / RULE B{ A }`）：返回 `nodes:2, truncated:false`，`proof.kind:'rule'` 且子节点含 `fact` —— 行为正确，反证结症在 `proveNode` 的「首个可解即返回、循环不跳过」。
- 值得肯定的是 `proven` 布尔本身取自 `evaluateRules` 的关系行匹配（`prove.js:303-307`），因此本缺陷**不会**把假命题判成真，只破坏 `proof` 结构、`truncated`/`nextCursor` 语义与续页收敛性。

【建议】

1. `proveNode`：把「仅循环支持」的分支视为**不成立**——记录 `lastSnapshot = state.nodes`（当前已写），若 `cyclic === true` 则回滚节点计数、`continue` 尝试下一条规则；规则穷尽返回 `null`（不返回占位）。这样 `found.cyclic` 分支可整体删除。
2. `proveTuple`：只有在 `state.limit` 真被命中（`state.truncated && state.nodes >= state.limit`）时才返回 `truncated:true` + 占位证明与 `nextCursor`；续页时若 `limit` 放大后已达 `evalLimit` 或稳定收敛，`truncated` 应自然变为 false。
3. `src/host/api.js:1428`：`nextCursor` 改为「仅当 `res.truncated && res.nodes > offset`（确有新展开）」时签发，堵住同游标自环；游标推进不动时返回 `nextCursor:null` 更安全。
4. 测试：新增（a）纯递归规则在前 + 基础规则在后 → `proof.kind==='rule'`、含 `fact` 子节点、`truncated:false`、`nextCursor:null`；（b）互递归同场景；（c）一页刻意 `limit:1` 截断时确有 `kind:'cycle'` 或 `kind:'truncated'` 占位，且续页**严格收敛**（`rounds ≤ 4` 且末页 `truncated:false`）；（d）`prove` 结果不改变 revision/save 字节（本次探针已确认不变，可固化为断言）。
5. 若项目方希望保留「重算式续页」的现口径，请在 §6.3 显式写明「续页在无法继续展开时必须返回 `truncated:false`、`nextCursor:null`」，不允许靠客户端限轮次兜底。

---

## 5. 低严重度问题

### A02【低】Workbench `GET/HEAD /api/mode` 未做同源校验

**位置**：`workbench/server.js:318`（`if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/mode')` 分支内直接 `sendJson(...)`，未调 `isSameOrigin(req)`）；对照 `handleInvoke`（`:243-308`）与静态处理器均先做同源校验。

【事实】

1. 规范 §8.1（`docs/spec/CHALK-R4-SUBSET.md:297`）：「该端点与 `POST /api/invoke` **同受同源校验约束**」。
2. 实测同一非法 `Origin` 下两端点行为分叉（`probe4.js`）：`GET /api/mode` 带 `Origin: http://evil.example` → **HTTP 200**，返回 `{ok:true, mode:'readonly', enableWrite:false, readonlyMethods:[17], writeMethods:[], apiVersion:'1.0'}`；而 `POST /api/invoke` 带同一 Origin → `403 {"ok":false,"code":"E_WB_CROSS_ORIGIN","message":"拒绝跨源请求（仅同源可用）"}`（`Origin: null` 同样 403）。
3. 影响有限：响应不含 `Access-Control-Allow-Origin`（实测响应头只有 `Content-Type: application/json; charset=utf-8` 等），浏览器同源策略下跨源页面读不到响应体；该端点纯只读、不改状态、也不含机密（无 `allowWrite`，与规范一致）。因此只列低。
4. 文档口径不一致：`docs/archive/phase-reports/R4.md` 偏差 #17 写「（与静态处理器同源校验域内、位于静态路径判定之前）」，与实现及其自身对 §8.1 的回写（`同受同源校验约束`）矛盾。

【复现】

```
node workbench/server.js --port 0            # 记下 stdout 给出的端口，例如 63823
curl.exe -i -H "Origin: http://evil.example" http://127.0.0.1:63823/api/mode
curl.exe -i -H "Origin: http://evil.example" -H "Content-Type: application/json" ^
  -d "{\"method\":\"workspace.list\",\"input\":{}}" http://127.0.0.1:63823/api/invoke
```

实测：第一条 200 + 完整 JSON；第二条 403 `E_WB_CROSS_ORIGIN`；去掉 `Origin` 后两者均 200（同源/无 Origin 放行策略不变）。

【建议】

1. 在 `/api/mode` 分支入口加 `if (!isSameOrigin(req)) return sendJson(res, 403, errBody('E_WB_CROSS_ORIGIN', …))`（复用 `handleInvoke` 的同一段拒绝逻辑，抽成小函数避免两处漂移）。
2. `tests/workbench/e2e.js` 增 1 条负例：跨源 `/api/mode` → 403 `E_WB_CROSS_ORIGIN`；保留 1 条正例（同源/无 Origin → 200 且不含 `allowWrite`）。
3. `R4.md` 偏差 #17 措辞改为「与 `POST /api/invoke` 同受同源校验」，删掉「与静态处理器同源校验域内」这一与现状不符的描述。

---

### A03【低】迁移步骤 `ops` 记录为字典序，与执行顺序及「应用该条迁移的 ops」语义不符，且规则本身未明定

**位置**：`src/persist/migrate.js:312-318`（`:316` `ops: hop.ops.map(o => (o && o.op) || '').sort()`）；`tests/r4/run.js:946`（R4-MIG-5 断言 `same(dry.data.steps[0].ops, ['addColumn','mapValues','renameColumn','renameTable'])`）；`docs/spec/CHALK-R4-SUBSET.md:119`（只写 `ops: [...op 名]`，未规定顺序）、`:124`（结果信封 `steps:[{from,to,description,ops,checksum}]`）。

【事实】

1. 规范 §3.2 的过程描述是「**应用该条迁移的 ops** → 更新 `schemaVersion` → 重算 `checksum` → 记录步骤 `{…ops: [...op 名]…}`」，最自然的读法是按应用顺序记录；规范未规定排序。
2. 实现按字典序记录：迁移规格里按 `renameTable → renameColumn → mapValues → addColumn` 书写并执行（`probe1.js` 夹具，`schemas` 有 1/2/3 三版声明），dryRun 与执行两条信封的 `steps[0].ops` 都返回 `["addColumn","mapValues","renameColumn","renameTable"]`。该顺序若被下游（审计/回放/人工排障）当作「本跳执行了什么」来审读，会误以为先加了列再改表名。
3. 该字典序口径从未在规范中写明，也未在 `R4.md` §6 偏差 1–21 中登记；`tests/r4/run.js:946` 反而把它固化成硬断言（同名 op 重复出现时 `.sort()` 还会抹掉多次调用的次序信息）。
4. 属于结果记录的可读性/口径问题：迁移语义、校验和、落盘结果均正确，无数据风险，故列低。

【复现】用 `tests/r4/run.js:118-137` 的 `MIG_OK_SPEC`（或任意 4 op 规格）走一次 `save.migrate`（`dryRun:true` 与执行各一次），读 `data.steps[0].ops`：得到字典序而不是规格中 `ops` 的书写/执行顺序；`tests/r4/run.js:942-947`（R4-MIG-5）把 `['addColumn','mapValues','renameColumn','renameTable']` 写为期望值。

【建议】二选一并保持规范/实现/测试一致：

- 优选：`ops` 改记**执行顺序**（`hops.map(o => (o && o.op) || '')`，不排序），同步改 `tests/r4/run.js:946`；`R4.md` 不必新增偏差。
- 或：在 §3.2 L119 明确「`ops` 按 op 名升序去重记录，不表达执行顺序」，并在 `R4.md` §6 增一条偏差登记，说明为何选择字典序（便于跨跳比较）。

---

### A04【低】`save.migrate` 迁移规格文件不存在时返回 `phase:'host'` 的 `E_ARG_MISSING`，违反 §3.3 的 `phase` 归一口径

**位置**：`src/host/api.js:1574-1630`（`save.migrate`），`:1619` `const specPath = this._resolveReadPath(this.migrationsPath);`；`_resolveReadPath` 抛 `hostErr('E_ARG_MISSING', '文件不存在: …')`（`phase:'host'`），外层 `this._err(e, 'save', …)` 只改写错误上下文、保留内层 `phase`。

【事实】

1. 规范 §3.3（`:133`）：「`phase` 统一为 `'save'`（迁移规格文件解析/装载错误可用 `'load'`；Host `save.migrate` 都归入 `'save'`）」。
2. 实测（本人构造 v1 存档 + `createHost({rootDir, migrationsPath:'mig/none.json', schemaVersion:2})` 后 `save.migrate{toVersion:2, dryRun:true}`）：

```json
{ "ok": false, "code": "E_ARG_MISSING", "phase": "host",
  "message": "文件不存在: mig/none.json",
  "diagnostics": [{ "severity":"error", "code":"E_ARG_MISSING", "message":"文件不存在: mig/none.json",
                    "file":null,"line":null,"col":null,"related":[],"phase":"host" }] }
```

3. 同族分支对照：规格文件存在但 JSON 非法、`format`/`version` 不符、`from`/`to` 非法、`schemas` 非法等，一律 `E_MIGRATION_FORMAT` 且 `phase:'save'`（符合规范）；无路径 `E_MIGRATION_NO_PATH`（`data:{fromVersion,toVersion,reached}`）与 `E_MIGRATION_VERSION`（`data:{toVersion,expectedVersion}`）也都是 `phase:'save'`（实测）。只有「规格文件不存在」这一条落到 `'host'`。
4. CLI 同源表现：`node src/cli.js save migrate … --migrations migrations/chalk-migrations.json`（默认路径不存在时）报 `E_ARG_MISSING 文件不存在: migrations/chalk-migrations.json`，原因相同。
5. `tests/r4/run.js` 未覆盖该分支（无「migrations 文件缺失」用例的 `phase` 断言），故 209 项全绿仍漏过。属于错误元数据一致性问题，无状态影响，列低。

【复现】

```js
// node tests/.tmp-mig-phase.js
const fs = require('fs'), path = require('path');
const { createHost } = require(path.join(__dirname, '..', 'src', 'host', 'api.js'));
const TMP = path.join(__dirname, '.tmp-mig-phase');
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(path.join(TMP, 'saves'), { recursive: true });
fs.writeFileSync(path.join(TMP, 'app.chalk'), 'MODULE app\nSAVE TABLE Score { KEY(id) id Int; pts Int };\n');
const h1 = createHost({ rootDir: TMP });
const ws1 = h1.invoke('workspace.open', { systemPaths: ['app.chalk'] }).data.workspaceId;
h1.invoke('save.save', { workspaceId: ws1, expectedRevision: 0, requestId: 's0', savePath: 'saves/a.save.json' });
const h2 = createHost({ rootDir: TMP, migrationsPath: 'mig/none.json', schemaVersion: 2 });
const ws2 = h2.invoke('workspace.open', { systemPaths: ['app.chalk'] }).data.workspaceId;
console.log(h2.invoke('save.migrate', { workspaceId: ws2, expectedRevision: 0, requestId: 'm1',
  savePath: 'saves/a.save.json', toVersion: 2, dryRun: true }));
```

【建议】在 `save.migrate` 读取迁移规格文件处把「`ENOENT`（文件不存在）」也包装成 `E_MIGRATION_FORMAT`（消息如「迁移规格文件不存在: …」，`phase:'save'`），或按规范许可的 `'load'` 归类；不要沿用 Host 通用入参路径错误的 `phase:'host'`。补 1 条断言 `code==='E_MIGRATION_FORMAT' && phase==='save'`（或选 `'load'`）的测试。

---

## 6. R4 交付项对照（基于本次实测）

| 交付项（`R4.md` §2 WBS） | 报告所列证据 | 本次独立核实 | 结论 |
|---|---|---|---|
| R4-1 存档契约硬化 | `tests/r4/run.js` + 篡改用例 | 13 步顺序探针：`schemaVersion` 不符先于表契约（`E_MIGRATION_REQUIRED`）；`validateSaveEnvelope` 13 例篡改全部按规范码拒绝、原文件不变；旧档缺 `schemaVersion` 信封校验通过 | 通过 |
| R4-2 迁移链 | `R4-MIG-*`；`migrations.json` 夹具 | dryRun 与执行校验和一致（`fnv1a:0cc5693d`）、dryRun 不写盘无残留、执行后文件校验和与文档一致；中途失败 `E_MIGRATION_OP` 且原档字节不变、无临时文件；`E_MIGRATION_{NO_PATH,REQUIRED,FORMAT,OP,VERSION}` 实测可达；5 个 op 行为正常 | 通过（A03 记录顺序、A04 phase 见 §5） |
| R4-3 重放硬化 | `save.replay`、`diff-facts`/`diffReport` | `save.replay` 返回 `{steps, revision, rng, tables, verified:{steps,tables,rng,revision,actionLog,factsPerStep}}`；重放不写回原档、不改活动实例（`probe2b`/`probe6`）；`diff-facts`/`diffReport` 语义按 `R4.md` 偏差 #5 与实现一致 | 通过 |
| R4-4 并发与 revision | `R4-CONC-*`、`R4-IDEM-*` | 缺 `expectedRevision`/非整数/负值/过期/幂等异参各自返回规范码与 `data` 形状；失败零副作用；只读方法不改 revision/字节 | 通过 |
| R4-6 Host 只追加 6 方法 + 影响扩展 | `host-v1 119/119`、`R4-API-*` | `API_VERSION='1.0'`、`METHODS` 21 且后 6 个顺序正确；成功/失败信封恒 13 字段、诊断 8 字段；`analyze.impact` 追加 `upstream`/`affectedConstraints`/`queries`（含 `refs`/`affected`/`error`）；`analyze.prove` 字段齐全 | 通过（A01 见 §4） |
| R4-7 性能与索引 | `tests/perf-bench.js`、`R4-PERF.md` | `workloads=7 fallbackChecks=4 budgets=7`，7 项 P95 全在上限内；索引 vs 线性 4 项 `equal=yes`；`disableIndex` 默认 false 且 Host/CLI/Workbench/MCP 均无外部入口 | 通过 |
| R4-8 静态扫描 | `scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0`；`--self-test` 16/16；5 条规则与自测覆盖引擎目录禁 `fs`、前端禁 `innerHTML`/`eval`/`require`/外链、MCP/Workbench `require` 白名单、`127.0.0.1` 绑定 | 通过 |
| R4-9 MCP 受控写 | `tests/mcp/run.js 33/33` | 默认只读 9 工具且写方法名全拒；两种开关置写后 13 工具；elicitation 10 分支逐条符合；`requestState` v1 三段式 + HMAC + 一次性 nonce + TTL；审计 15 字段；路径围栏；`source` 资源经 Host | 通过 |
| R4-10 Workbench MVP | `WORKBENCH-E2E 37/37` | 只读 17 白名单（含 `save.replay`）+ 写 4 独立常量；`confirm` 严格 `=== true`、字符串不放行、转发前剥离；跨源/静态路径/大小/模式描述/`--schema-version` 均符合（`/api/mode` 同源见 A02） | 通过（A02 见 §5） |
| R4-11 CLI / 一致性 / 错误码 | `CONSISTENCY 18/18`、`error-codes 212/212` | CLI `save list|inspect|verify|migrate`、`explain/impact/prove/source`、旧 `save <file> --out`、未知子命令、`--schema-version` 非法值 13 字段错误信封 + 退出 1；`normEnv` 仅删 `workspaceId`/`elapsedMs`、替 cursor；104 码双向闭合 | 通过 |
| R4-12 全量自验与收尾 | `verify-r4.mjs` | `65 passed, 8 failed`，8 项全为收尾文档类；脚本本体以 `runNode` 复跑真实套件并做形态/边界/只追加断言（非纯文本自证）；文档类检查为存在性/计数/关键字匹配，**不**证明叙述为真，故本次另行人工交叉核对（§8） | 符合预期（流程内待办） |

---

## 7. 已确认无问题的关键点（本次独立实测）

**存档硬化（`probe1.js`）**
- `validateSaveEnvelope` 13 例篡改矩阵：未知顶层字段（即使校验和也坏）→ `E_SAVE_CONTRACT`；`schemaVersion` 为 `0`/`1.5` → `E_SAVE_CONTRACT`；改表值/改 `revision`/改 `rng`/改 `actionLog` → `E_SAVE_CHECKSUM`；缺 `checksum`/`format` 非 `chalk-save`/`formatVersion:2` → `E_SAVE_FORMAT`；旧档（无 `schemaVersion`）信封校验通过。
- `validateSave` 顺序：`schemaVersion` 与期望不符（`E_MIGRATION_REQUIRED`）在未知表/列宽/类型检查之前触发，符合 §2.2 第 5 步早于第 11/12 步；第 13 步 `checkRuntimeInvariant` 对 `ChalkError` 原码透传（`src/persist/save.js` 与规范 `:74` 一致）。
- 篡改一律不改原文件字节（探针逐例 `readFileSync` 比对）。

**迁移链（`probe1.js` + 内联脚本）**
- dryRun 返回的 `data.checksum` 与执行后 `data.checksum` 完全相同（`fnv1a:0cc5693d`）；dryRun 后原档字节不变、目录无 `.tmp*` 残留；执行后磁盘文档校验和与信封 `data.checksum` 一致（`fileChecksumMatches:true`），`schemaVersion` 更新为 2，`revision`/`rng`/`actionLog` 原样保留。
- 中途失败（第 1 跳成功、第 2 跳第二个 op `dropColumn ScoreV2.id` 撞主键列）→ `E_MIGRATION_OP`（`phase:'save'`，消息指出不得删除主键列），原档字节不变、`saves/` 目录只有原文件、无临时文件。
- `E_MIGRATION_NO_PATH`（`data:{fromVersion,toVersion,reached}`）、`E_MIGRATION_VERSION`（`data:{toVersion,expectedVersion}`）、`E_MIGRATION_FORMAT`（JSON/结构/`schemas` 非法）均 `phase:'save'`；规格缺 `schemas` 声明 → `E_MIGRATION_FORMAT/OP`；`dropColumn` 删主键列、`addColumn` 默认值类型不符 → `E_MIGRATION_OP`。
- `save.migrate` 的 `dryRun:true` 不进入幂等缓存：同 `requestId` 先 dryRun 再执行可正常执行。
- 6 个 op 均可用（`renameTable`/`renameColumn`/`addColumn`/`dropColumn`/`mapValues`/`setValue`），`tests/r4/run.js` 逐 op 有断言。

**重放与只读（`probe2b.js`/`probe6.js`）**
- `save.replay` 返回 `verified:{steps,tables,rng:true,revision:true,actionLog:true,factsPerStep:true}`；重放后活动实例 `revision`、`actionLog`、`rng`、表数据、存档文件字节均不变。
- 10 个只读方法（`workspace.list/validate/source`、`objects.list/describe`、`table.read`、`query.run`、`command.dryRun`、`analyze.explainUnavailable/impact/prove`、`save.list/inspect/verify`）在 `revision=1` 实例上调用后 `revision` 仍为 1、存档字节哈希不变。

**并发与幂等（`probe2.js`/`probe2b.js`）**
- `command.execute`/`save.save`/`save.migrate` 缺 `expectedRevision` → `E_ARG_MISSING`；字符串 → `E_ARG_TYPE`；`-1` 或旧值 → `E_STALE_REVISION`（`data:{expectedRevision,currentRevision}`），`revision`/行数据/`saves/` 目录均不变。
- 同 `(requestId, args, expectedRevision)` 重放 → 返回与首次完全一致的 `data`，`revision` 不再前进；同 `requestId` 但改 args、改 `expectedRevision`、或改 `savePath` → `E_HOST_DUPLICATE_REQUEST`（含 `data.requestId`）。
- `approvalId` 校验后回显于成功信封 `data.approvalId`；`ws.busy` 路径（`R4-CONC-*` + 代码阅读 `src/host/api.js:1128-1158,1215-1251`）`E_HOST_CONCURRENT_WRITE` + `finally` 复位。
- `allowWrite:false`：`command.execute`/`save.save`/`save.load`/`save.migrate` 全部 `E_PERMISSION_DENIED` 且 `saves/` 从未创建；只读方法全通。
- 未知方法 → `E_ARG_TYPE`，`phase:'host'`，`message` 含「未知 Host 方法」。

**Host API 只追加（`probe6.js` + `host-v1 119/119`）**
- `API_VERSION==='1.0'`；`METHODS` 21 项且 `slice(15)` 恰为 `workspace.source,save.list,save.inspect,save.verify,save.migrate,analyze.prove`；成功/失败信封均 13 键；诊断 8 键（`severity,code,message,file,line,col,related,phase`）。
- `workspace.source` → `{module, entry, file, source}`；`module` 未知/非串 → `E_ARG_TYPE`（`phase:'query'`，与 `R4.md` 偏差 #7 一致）；未知 `workspaceId` → `E_HOST_UNKNOWN_WORKSPACE`。
- `save.list`：对每个存档给 `valid`，坏 JSON → `invalid + error{code:'E_SAVE_FORMAT'}`，篡改档 → `error{code:'E_SAVE_CHECKSUM'}`；`save.inspect` 接受 `savePath`、`file` 别名与 `saveId`；`save.verify` 返回 `ok:true, valid:false, checksumOk:false, contractOk:false, invariantsOk:false, diagnostics[]`；缺文件 → `E_ARG_MISSING`（与 `save.load` 同口径）。
- `analyze.impact` 含冻结字段 + 追加 `upstream`/`affectedConstraints`/`queries[{index,ok,refs,affected[,error]}]`（未声明表 → `queries[].ok:false, error.code:'E_SEM_UNDEFINED'`）。
- `analyze.prove`：缺 `relation` → `E_ARG_MISSING`；`tuple` 非数组、元数不符、`limit` 越界（0、2001、`'5'`）→ `E_ARG_TYPE`；未定义关系 → `E_SEM_UNDEFINED`；坏游标 `E_HOST_STALE_CURSOR`；`limit:2` 的 `Path` 链续页 1–4 轮收敛（`R4-PRV-11/12` 实测通过）；`prove` 不改 `revision` 与存档字节。
- 游标：绑定 `hostId+workspaceId+instanceId+revision+offset`，revision 前进后旧游标 `E_HOST_STALE_CURSOR`（`R4-CUR-*`/`host-v1`）。

**MCP 受控写（`probe3.js`）**
- 只读默认：`tools/list` 恰为 R3 的 9 个只读工具；对 8 个写方法名（4 个 MCP 写工具名 + 4 个 Host 方法名）调用 `tools/call` → `-32602` `E_MCP_UNKNOWN_TOOL`；不产生 `.chalk-audit`；夹具文件哈希不变。
- 写模式：`--enable-write` 与 `CHALK_MCP_ENABLE_WRITE=1` 两种方式都使 `tools/list` = 13；写工具 `inputSchema` 键集合与 §7.1（`:233-236`）一致（如 `execute_command` = `approvalId,args,command,expectedRevision,requestId,workspaceId`）。
- elicitation / MRTR：客户端未声明 `elicitation` 能力 → 错误信封 `E_APPROVAL_REQUIRED`（`data.reason:'client_capability_missing'`）；有能力的首次调用 → `resultType:'input_required'`、`requestState` 以 `v1.` 开头、`inputRequests[0]` 键为 `{message,mode,requestId,requestedSchema,type}`；不带 `requestState` 重试 → 再次挑战（不执行）。
- 完整性：伪造签名 → `state_invalid`；篡改 payload 的 `exp` → `state_invalid`；改 `arguments` → `state_mismatch`；accept 后原 `requestState` 重放 → `nonce_used`；TTL 400ms 等 700ms → `state_expired`；`decline` → `declined`；**以上分支均未执行写**（revision 保持 0、无存档文件产生）。`accept` 后执行成功：revision 0→1，`structuredContent.approvalId` 为 16 位十六进制。
- 路径围栏：`savePath:'../escape.json'` 与 `'C:/Windows/Temp/escape.json'` → `E_HOST_PATH_OUTSIDE_WORKSPACE`。
- 审计：JSONL 16 行，每行恰 15 键（字典序与 §7.4 列表一致：`action, approvalId, argsDigest, code, expectedRevision, hostMethod, kind, nonceDigest, ok, requestId, revisionAfter, revisionBefore, time, tool, workspaceId`）；`action` 覆盖 `approval_requested`（`ok:null`）、`approval_rejected`、`declined`、`executed`、`denied`。
- `source` 资源经 `workspace.source` Host 方法（`src/mcp/server.js` 无直读源码路径）；MCP `require` 仅 `fs/path/readline/util` + Host API；协议版本 `2026-07-28`；stdout 仅协议帧（EOF 退出 0）。

**Workbench（`probe4.js`）**
- 只读：`GET /api/mode` → `{ok:true, mode:'readonly', enableWrite:false, readonlyMethods:[17], writeMethods:[], apiVersion:'1.0'}`，**无 `allowWrite`**，17 个白名单恰为 `workspace.validate/open/close/list/source`、`objects.list/describe`、`table.read`、`query.run`、`command.dryRun`、`analyze.explainUnavailable/impact/prove`、`save.list/inspect/verify/replay`。
- 只读下 `command.execute`/`save.save` 即使带 `confirm:true` 也 403 `E_WB_READONLY`（`out/` 目录从未创建，未触达 Host）；未知方法一律 403 `E_WB_READONLY`。
- 写模式：缺 `confirm` → 403 `E_WB_CONFIRM_REQUIRED`；`confirm:'true'`（字符串）→ 同 403；`confirm:true` → 200，revision 0→1，返回的 `data.result` 8 键对象中**不含** `confirm`（确认已剥离）；缺 `expectedRevision` → `E_ARG_MISSING`；过期 → `E_STALE_REVISION`。
- 跨源 `POST /api/invoke`（`Origin: http://evil.example` 与 `Origin: null`）→ 403 `E_WB_CROSS_ORIGIN`；无 CORS 响应头。
- 静态路径：`/../server.js`、`/..%2fserver.js`、`/%2e%2e/server.js`、`/%2e%2e%2fpackage.json` → 403 `E_WB_PATH`（6 字段 JSON）；`/nope.txt` → 404；`/`、`/index.html`、`/app.js`、`/styles.css` → 200。
- `createWorkbenchServer({schemaVersion: 0 | -1 | 1.5 | '2'})` 均拒绝；`workbench/server.js --schema-version 0|abc|1.5` 退出码 2；CLI `validate --schema-version 0|-3|abc|1.5` 退出码 1 且输出 13 字段 `E_ARG_TYPE` 信封。
- 前端：`workbench/public/{index.html,app.js}` 无 `innerHTML`/`eval`/`require`/`http(s)://`；只有 `fetch('/api/invoke')` 与 `fetch('/api/mode')` 两类请求；写方法只经 `invokeWrite`（5 处调用点均带 `confirm:true`）；`data-testid` 共 27 个，覆盖 §8.2（`:319`）要求的全部 25 个，另有 `btn-save-snapshot`、`btn-save-load` 两个便利 id。

**CLI（`probe6.js`）**
- 旧形态 `save <file> --out <path>` 仍可用（`save.save` 语义）；未知子命令 → `E_ARG_TYPE` + 「未知 save 子命令: …」、退出码 1；`save list` 仅列举已登记 `saves/` 目录（与 `HOST-API-V1.md` §3.4 描述一致）；`save inspect` 接受 `--file`/路径；`--schema-version` 透传到 Host。

**三端一致性 / 错误码（`tests/consistency/run.js` 代码阅读 + `18/18`、`error-codes 212/212`）**
- 归一化未弱化断言：`normEnv`（`tests/consistency/run.js:167-176`）仅删除 `workspaceId`、删除 `data.elapsedMs`、把游标值替换为 `'<cursor>'`；`normEnvNoRev`（`:180-184`）仅在 CLI 一次性进程的 `save.inspect`/`save.verify` 上把信封 `revision` 归一（`R4.md` 偏差 #20 已声明）；`assertEnvelope` 强制恰好 13 个键、诊断恰好 8 个键；`assertMcpEnvelope` 强制 13 键 + `tool`/`contentTrust`（写模式另加 16 位十六进制 `approvalId`）。
- 错误码矩阵：矩阵文档 / `src` + `workbench` 静态提取双向闭合（104 个），`EC-STATIC-MISSING`/`EC-STATIC-EXTRA`/`EC-DOC-MISSING` 三类检查均在 `error-codes.js:917-1000` 实现，且 104 个码各有真实正/负触发断言（212 项断言，含 `E_EVAL_TYPE`/`E_EVAL_UNBOUND` 的 `evalExpr` 单元级与 `E_WB_NETWORK`/`E_WB_BAD_RESPONSE` 的 `vm` 桩 `fetch` 触发，见 `R4.md` 偏差 #16）。

**防跑偏与冻结纪律**
- `src/` 无 `compiler|ir|bytecode|artifact` 命名/文本；引擎目录（`core/sema/interp/runtime/persist`）不 `require('fs')`；无 `package.json`/`node_modules`；游戏词扫描 0 命中（25 文件）。
- `verify-r1.mjs`/`verify-r2.mjs`/`verify-r3.mjs` 本次未重跑 r1/r2（`verify-r4.mjs` 内部已 `runNode` 复跑三个脚本且其 65 项通过中包含此项），`verify-r3.mjs` 单跑 `49 passed, 0 failed`。

---

## 8. 已登记偏差复核（`R4.md` §6 偏差 1–21，不重复计为问题，仅评登记充分性）

逐条与实现/规范/测试对照结论（全部为**内容真实**，除注明者外登记充分）：

1. **`validateSave` 不设 `migrationRequiredCode`**：代码中无该选项，所有路径均 `E_MIGRATION_REQUIRED`（`data:{fromVersion,toVersion}`，实测），§2.1 已回写。充分。
2. **第 13 步错误透传**：`checkRuntimeInvariant` 对 `ChalkError` 原样抛出，规范 `:74` 已写明。充分。
3. **`schemas` 声明**：`src/persist/migrate.js:100-124` 校验 + `checkSchemaAgainstTables`；缺声明/不符实测报 `E_MIGRATION_FORMAT`/`E_MIGRATION_OP`。充分。
4. **`analyze.prove` 续页简化**：`src/host/api.js:1388` 与 `:1428` 与偏差文字一致（`limit = min(2000, limit+offset)`、游标带 `o`）。**登记口径有缺口**：偏差只描述「做确定性重算直至 `truncated:false`」，未说明「无法继续展开时 `truncated` 恒为 true、游标不前移」的情形——这正是 A01；返工后建议把「穷尽即 `truncated:false`、`nextCursor:null`」写进 §6.3 与偏差条目。
5. **`diff-facts` 结构差异报告**：`diffReport` 含 `entries:{expected,actual}`，规范 `:153` 已回写。充分。
6. **`analyze.impact.queries[].refs` 口径**：实测 `refs` 只含关系名（`['Score']`），过滤 `s.id` 的 `s`。充分。
7. **`workspace.source` 参数错误 phase**：未知模块 `E_ARG_TYPE` + `phase:'query'`（实测 `R4-SRC-3` 亦断言）。充分。
8. **`disableIndex` 仅基准/对照**：`makeCtx` 默认 `false`；全仓仅 `tests/perf-bench.js` 传 `true`，Host/CLI/Workbench/MCP 无入口。充分。
9. **MCP 写模式运维环境变量**（`CHALK_SAVE_DIR`/`CHALK_MIGRATIONS`/`CHALK_SCHEMA_VERSION`）：`main()` 读取并透传 Host 选项，不影响工具面（`tools/list` 仍 9/13）。充分。
10. **MCP 业务错误返回约定**（写失败以 `isError:true` 的正常结果返回、协议错误走 JSON-RPC `error`）：探针 10 条分支全部吻合。充分。
11. **MCP 审计路径围栏**：`CHALK_MCP_AUDIT` 越界启动失败、审计写失败拒写（`tests/mcp/run.js` 覆盖；本次实跑 33/33）。充分。
12. **审计 JSONL 字段口径**：本次实测每行恰 15 键、`approval_requested` 的 `ok:null`、`approvalId` 为 `sha256Hex(nonce).slice(0,16)` 的 16 位十六进制、`nonceDigest` 形如 `sha256:<hex>`；与 `tests/mcp/run.js` MCP-W05/W07 声明一致。充分。
13. **错误码静态提取口径**：与 `tests/conformance/error-codes.js:917-1000` 实现一致；本次独立重数得 104。充分。
14. **内容行重复旧码清理**：静态提取中无裸 `E_CONTENT` 前缀 token。充分。
15. **Workbench 只读/写方法与错误码统一**：`READONLY_METHODS` 17（含 `save.replay`）、`WRITE_METHODS` 4 独立常量、`E_WB_CONFIRM_REQUIRED`/`E_WB_LIMIT`/`E_WB_PATH` 均已实现；§8.1 已回写。充分。
16. **防御性内核码与前端壳码触发方式**：`E_EVAL_TYPE`/`E_EVAL_UNBOUND` 经 `evalExpr` 单元级、`E_WB_NETWORK`/`E_WB_BAD_RESPONSE` 经 `vm` 提取前端原函数 + 桩 `fetch`，实测 `error-codes` 212/212。充分。
17. **Workbench `/api/mode`**：端点、返回字段、只读模式 `writeMethods:[]`、无 `allowWrite`、前端徽标依据均与实测一致。**唯「（与静态处理器同源校验域内…）」一句与实现不符**——实测该端点未做同源校验（A02）；同句引用的规范 §8.1 `:297` 却写「同受同源校验约束」，登记文字与规范回写互相矛盾，需一并改正。
18. **Workbench `schemaVersion` 透传**：`createWorkbenchServer({schemaVersion})` 与 `--schema-version` 实测生效，非法值（0/-1/1.5/'2'/abc）全部拒绝且非 0 退出；§8.1 已回写。充分。
19. **Workbench MVP 无无头浏览器验证**：本次同样只有 HTTP 级 + 静态 DOM 契约/源码守卫，未做浏览器点击级验证；登记如实。**建议**在后续引入浏览器级手测时补一条「String 列含 `<script>`/`<img onerror>` 时仅文本节点呈现」的实测记录（R3 审查已提过，仍未具备条件）。
20. **CLI 扩展与一次性进程语义**：实测旧 `save --out` 可用、未知子命令报错、`save list` 仅列 `saves/`、`--schema-version` 非法值 13 字段信封 + 退出 1；`normEnvNoRev` 仅归一 CLI 一次性进程的 `revision`。充分。
21. **MCP 只读工具面偏差**：实测只读 9 工具里不含 `analyze.explainUnavailable`/`analyze.prove`/`save.list`/`save.inspect`/`save.verify`/`save.replay`（与 CONS-07/14 口径一致）；`workspace.source` 经 `source` 资源而非工具。充分。

另核对：`docs/HOST-API-V1.md` §3.4 的 6 方法表与实现逐格一致（入参别名、`data` 形状、R4 错误码、`approvalId` 位置均吻合），未发现只追加违例（原 15 方法签名与语义未变，`host-v1 119/119` 通过）。

---

## 9. 返工清单（必须返工 / 建议·后续）

### 必须返工（复审前完成，否则 R4 不予通过）

| 项 | 内容 | 建议改动位置 | 复审验证 |
|---|---|---|---|
| A01 | `proveNode` 跳过「仅循环支持」的分支（回滚节点计数、继续下一规则）；`proveTuple` 仅在 `limit` 真被命中时给 `truncated:true`；`nextCursor` 仅在确有推进时签发 | `src/interp/prove.js:263-281,309-320`；`src/host/api.js:1388,1428` | 本报告 A01 最小复现三组（自递归/互递归/基础优先对照）+ 续页 6 轮不再出现同游标；新增 3–4 条测试含 `kind:'cycle'` 形状断言 |
| A02 | `/api/mode` 增加同源校验，与 `/api/invoke` 同口径；改正 `R4.md` 偏差 #17 措辞 | `workbench/server.js:318`（抽共用拒绝逻辑）；`docs/archive/phase-reports/R4.md` 偏差 #17 | `curl.exe -H "Origin: http://evil.example" …/api/mode` → 403 `E_WB_CROSS_ORIGIN`；`tests/workbench/e2e.js` 增跨源负例 + 同源正例（不含 `allowWrite`） |
| A03 | `ops` 记录改执行顺序（并改 R4-MIG-5 断言）**或**在规范 §3.2 明写字典序 + 登记偏差 | `src/persist/migrate.js:316`；`tests/r4/run.js:946`；`docs/spec/CHALK-R4-SUBSET.md:119` | 复跑 `probe1` 的 4-op 规格，`steps[0].ops` 与规格书写/执行顺序一致（或规范已明写且测试同步） |
| A04 | `save.migrate` 迁移规格文件不存在时 `phase` 归入 `'save'`（`E_MIGRATION_FORMAT`）或 `'load'`，不用 `'host'` | `src/host/api.js:1619` 附近（规格文件装载分支） | 复跑 A04 最小复现，`phase` 为 `'save'`/`'load'`；`tests/r4/run.js` 增 1 条 `phase` 断言 |

**复审方式建议**：返工后重跑 §2.2 全部 13 条命令，确认 `54 / 485 / 212 / 209+新增 / 49 / 33 / 37 / 18 / perf(7,4,7) / scan(25,0) / selftest(16,0) / verify-r3(49,0)` 不退化且新增用例计数同步；复跑本报告 A01–A04 四段最小复现；再据实更新 `R4.md`（偏差 #17、验收表、阶段状态）与 `R4-REWORK.md` 后进入关闭审查。

### 建议（不阻断本轮，但需落字）

- §8.1 `:297` 与偏差 #17 的措辞统一；§6.3 `:216` 续页口径补「穷尽即 `truncated:false`、`nextCursor:null`」的硬约束。
- `analyze.prove` 增加「`prove` 调用前后 `revision`/存档字节不变」的固化断言（本次探针已确认成立，但 R4 测试未断言）。
- `tests/workbench/e2e.js` 可加一条 `/api/mode` 的 `HEAD` 正例，与 `GET` 一致（本次实测 `HEAD` 返回 200 无体，行为正常但无断言）。
- Workbench 前端 XSS 仍只有静态守卫（无浏览器 DOM 环境）；后续若具备条件，补 `<script>`/`<img onerror>` 文本呈现手测记录。
- `save.list` 的 `saves/` 目录列举口径（CLI 仅列已登记目录）已在 `HOST-API-V1.md` §3.4 说明，可考虑在 `R4-ERROR-CODES.md` 或 CLI `--help` 里再提一句，减少使用困惑。

---

## 10. 审查边界声明

- 本报告只覆盖 **R4 冻结子集**（`CHALK-R4-SUBSET.md` `v0.1-draft1`）、`docs/HOST-API-V1.md`、`R4.md`/`R4-PERF.md`/`R4-ERROR-CODES.md` 以及对应实现与测试；未评审 R5 能力（若存在），也未评审产品交互设计文档。
- 本审查为**只读审查**：除新增 `docs/archive/phase-reports/R4-REVIEW.md` 外未修改任何源码、测试、规范或报告，未执行任何 git 写操作；所有探针脚本与夹具位于 `tests\.tmp-r4-review-1911\`，已整体删除；未触碰上级仓库 `E:\秘契资料`。
- 未做浏览器级（DOM/点击）验证：本机无无头浏览器驱动，Workbench 侧以 HTTP 级请求 + 前端源码静态守卫 + 探针实测响应替代，与 `R4.md` 偏差 #19 声明一致。
- 并发竞态只做了「同进程顺序调用 + `busy` 注入」层面的验证（`E_HOST_CONCURRENT_WRITE` 由测试注入 `ws.busy` 触发），未做多进程/多客户端真并发压测；`E_HOST_DUPLICATE_REQUEST` 的同参重放与异参拒绝均在单进程内实测。
- 文档与代码的静态一致性（`R4.md` 偏差 1–21、`HOST-API-V1.md` §3.4、`verify-r4.mjs` 的文档类检查）由本次人工逐条交叉核对，`verify-r4.mjs` 自身的存在性/计数/关键字检查**不**构成「文档叙述为真」的证据。
- 本审查为**内部独立子代理复核**，不是项目方签字，也不是外部独立评审；是否整改、接受或豁免由项目方决定。
- 报告中的全部输出与计数均为 2026-12-27 本人在 Node.js v24.18.0 / Windows 上实跑所得，未引用实现者自验结论作为证据。

---

- 本审查报告由妙手（CatPaw）生成于 2026-12-27；除本文件外未修改仓库任何文件。
