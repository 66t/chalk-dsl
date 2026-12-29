# CHALK 架构实现分析（含 0.2 进度盘点）

> **分析对象**：CHALK 仓库（`E:/秘契资料/研究课题/[引擎]DRPG`，git `master` @ `1935803` + 未提交工作区）
> **分析日期**：2026-12-30
> **分析视角**：架构实现（分层、结合机制、数据流、校验体系、评估）
> **一句话结论**：CHALK 是一套「语言前端 → 内存规则模型 → 直解运行时 → 持久化 → 单一 Host API → 三端适配」的单向分层系统，0.1 工程基线完整且 **本次复跑 20/20 全绿**；0.2 的 P 线（规则数据结构/组合求值/模式库）与 F 线大部分任务已落地，**真正未闭环的只有：F-5 真实用户证据（0/2）、F-8 发布物，以及 12 月 29 日晚项目负责人新提的「能表达五种游戏 + IF/ELSE 可读性」方向校正（尚未产出响应文档）**。

---

## 项目进度总览

> [!OK] 本次复跑结论（2026-12-30 00:0x）
> `node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=20 passed=20 failed=0 elapsedMs=144399`（R1 58/58、一致性 514/514、R4 225/225、MCP 33/33、Workbench E2E 37/37、三端 18/18、verify-r1..r5 52/27/49/73/64 全过）。
> `node tests/named-binding/run.js` → `NAMED-BINDING-TESTS total=5 passed=5 failed=0`；`check-doc-links` → `118 文件 442 链接 0 断链`；`scan-no-game-terms` → `files=25 hits=0`；规则模型探针 `92/92`、组合求值 `107/107`、模式库 `17 场景 0 告警 / 72 checks`、同题对照 `33/33`、页面模型 `19/19`。

### 一、版本与阶段状态

| 阶段 | 状态 | 证据（仓库内可复核） | 备注 |
|---|---|---|---|
| 0.1 开发基线（R0–R5） | **已冻结、内部关闭** | `docs/CHALK-0.1-STAGE-SUMMARY.md`；`docs/spec/CHALK-SPEC-v0.1.md`（164 条款）；tag `v0.1` | 冻结面 = 规范 164 条款 + Host API v1 21 方法 + 存档格式 + 20 项回归；A1–A17 通过、A18 部分通过（LIM-09） |
| 0.2 · M0 收口与定形 | **完成** | P-1 `docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md` v1；P-2 `17-RULE-STATIC-DISAMBIGUATION.md`；F-2 `prove.js` 修复；F-3 ADR-0023；F-4 WP1 并入 `run-all`（20/20）+ CI | `docs/CHALK-0.2-PLAN.md` §M0 进展；裁决 D-01…D-09 全部按建议默认批准 |
| 0.2 · M1 原型 | **完成** | `prototypes/rule-model/`：`probe.js` 92/92、`eval-probe.js` 107/107；`INTERPRETER-MAPPING.md`；F-5 任务包 `docs/archive/superseded/2026-12-30/research/comparison/` 33/33；F-6 首次打开冒烟 12/12 | 原型**不改 0.1、不进 `run-all`、内存态不落盘** |
| 0.2 · M2 决策与解释 | **基本完成，卡在 F-5 真实用户** | P-6 → `docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md`（Accepted，判「留模式库+检查器，不新增语法」）；`prototypes/rule-model/patterns/` 三套示例；`EXPLAINABILITY.md`；F-7 `plugins/rider-chalk` 0.2.0（11/11 JUnit）；F-5 执行包 `docs/archive/superseded/2026-12-30/research/comparison/execution/` | **真实参与者 0 / 2**（`TASK-CARD.md` §4 留空）；仅 2 名 AI 智能体模拟演练（`execution/SIMULATION.md`，非用户证据）；B3 未关闭 |
| 0.2 · M3 验证与收口 | **未开始（F-8）** | 无 v0.2 tag；`VERSIONING.md` 仍以 0.1/0.2 描述 | 出口判据 §6 要求工作区干净、文档/计数一致——当前工作区**不干净** |
| 后续语言版本 · ADR-0025 命名绑定 | **已实现，未提交、未入回归** | `docs/adr/0025-named-binding-atoms.md`；`src/core/parser.js` / `src/sema/analyzer.js` / `src/sema/template.js` 改动；`tests/named-binding/run.js` 5/5 | 独立套件，不进 20 项口径；`examples/dnd/system.chalk` 与 `plugins/rider-chalk` 同步改动未提交 |
| 新方向输入（2026-12-29 21:23） | **仅输入，未响应** | `docs/requirements/提示词2.txt`、`docs/requirements/提示词3.txt`（未跟踪） | 要求：HP 强制归零而非回滚、语言能表达俄罗斯方块/中国象棋/国际象棋/斗地主/炸金花、IF/ELSE 不再拆两条规则；要求产出 8 份文档（方向校正/能力审计/五游戏表达/新语言模型/统一抽象/架构影响/路线图/决策清单）——仓库内**尚无对应 01–08 文档** |

### 二、未提交工作区（截至 2026-12-30 00:00）

| 类型 | 路径 | 内容 |
|---|---|---|
| 修改 | `src/core/parser.js`、`src/sema/analyzer.js`、`src/sema/template.js` | 命名绑定语法 `P(col: term)` → 按列序 desugar 为位置原子（`expandNamedColumns` 在语义检查期就地展开） |
| 修改 | `examples/dnd/system.chalk` | 改用命名绑定写法（示例同步） |
| 修改 | `plugins/rider-chalk/src/main/.../ChalkParser.kt`、`ChalkAnnotator.kt`、`ChalkResolve.kt`、`ChalkFileTypes.kt`、`RuleAnnotationsTest.kt` | 插件侧解析/注解同步支持命名绑定 |
| 修改 | `docs/adr/README.md` | 登记 ADR-0025 |
| 新增未跟踪 | `docs/adr/0025-named-binding-atoms.md`、`docs/CHALK-TUTORIAL.md`、`tests/named-binding/run.js`、`plugins/rider-chalk/samples/chalk-demo/` | ADR、教程、独立测试、插件示例 |
| 新增未跟踪 | `docs/requirements/提示词2.txt`、`docs/requirements/提示词3.txt` | 项目负责人新需求原文与外部评审意见 |

### 三、进度口径上需要留意的不一致（轻量工程债）

1. **ADR 计数漂移**：`docs/adr/README.md` 已写「ADR-0001…0018 与 0020…0024 共 23 项 Accepted + 0025 Accepted」，实际 = **24 Accepted + 1 Proposed（0019）**；而 `docs/README.md` §3 仍写「当前 22 Accepted + 1 Proposed」。
2. **新教程未登记**：`docs/CHALK-TUTORIAL.md`（16:58，37 KB）未出现在 `README.md` / `docs/README.md` 索引。
3. **测试口径分叉**：命名绑定 5/5 只在独立套件；`run-all` 的 20 项口径刻意未加它（因 R5 验收锁定计数），若走 0.2 发布需决定是否登记为后续语言版本套件。
4. **工作区未提交**：10 个已修改文件 + 6 组未跟踪路径，作者 `CHALK Dev`，处于「实现完成、待提交/待审」状态。

---

## 仓库总览与职责分配

仓库根目录的顶层结构（不含 `.git` / 构建产物）：

```text
src/            解释器与运行时本体（20 个 .js，10,399 行；无 Compiler / IR / 编译产物）
  core/         lexer · parser · ast · loader · canonical · diagnostics
  sema/         analyzer · modules（IMPORT/EXPORT DAG） · template（模板展开与卫生改名）
  interp/       eval（规则/查询/视图求值） · prove（证明树）
  runtime/      runtime（事务） · rng（确定性随机） · diff（表差分）
  persist/      save（存档/校验和） · replay（重放） · migrate（迁移链）
  host/         api.js（Host API v1，21 方法）
  mcp/          server.js（MCP 2026-07-28，只读 9 工具 + 4 写工具）
  cli.js        唯一 require 为 ./host/api
workbench/      Workbench（无构建前端 server.js + public/，只经 Host API）
tests/          回归/一致性/黄金集/三端/示例/MCP/Workbench/命名绑定
examples/       7 套规则模型：buy-item / battle / quest / card / dnd / mud / pokemon
prototypes/     0.2 研究原型：rule-model（P-3/P-4/P-5/P-6）、page-model、workbench-query
plugins/        rider-chalk（JetBrains Rider/IDEA 插件 0.2.0，独立 Gradle 构建）
scripts/        run-all.js、check-doc-links.js、scan-no-game-terms.js、verify/…
docs/           理念/计划/规范/契约/决策/研究稿/手测/归档
archive/        M0–M4 legacy 源码（含旧 compiler.js）与旧 DRPG MAKER 快照，不参与构建
migrations/     迁移示例（three-hop）
video/          纪录片与可复现工程
```

### 分层判断（按职责而非目录名）

```html raw
<div class="layers">
  <div class="layer l-agent">
    <div class="lname"><span class="badge badge-agent">适配层</span>cli.js / mcp/server.js / workbench/server.js + public/</div>
    <div class="ldesc">只做传输、鉴权、确认门与展示，不解析 CHALK、不直接读写模型/存档；全部经 Host API。</div>
    <div class="lfiles"><span>src/cli.js</span><span>src/mcp/server.js</span><span>workbench/server.js</span><span>workbench/public/app.js</span></div>
  </div>
  <div class="layer l-domain">
    <div class="lname"><span class="badge badge-domain">协议门面层</span>host/api.js</div>
    <div class="ldesc">Host API v1：21 个方法、13 字段信封、路径沙箱、游标、写权限与幂等；三端唯一入口。</div>
    <div class="lfiles"><span>src/host/api.js（1714 行）</span></div>
  </div>
  <div class="layer">
    <div class="lname"><span class="badge" style="background:#d9c9e8;color:#4a2a66">执行内核层</span>interp / runtime / persist</div>
    <div class="ldesc">求值与证明、内存事务与确定性随机、存档/重放/迁移；定义「规则怎么算、状态怎么保存」。</div>
    <div class="lfiles"><span>src/interp/eval.js</span><span>src/interp/prove.js</span><span>src/runtime/runtime.js</span><span>src/runtime/rng.js</span><span>src/runtime/diff.js</span><span>src/persist/save.js</span><span>src/persist/replay.js</span><span>src/persist/migrate.js</span></div>
  </div>
  <div class="layer l-base">
    <div class="lname"><span class="badge badge-base">语言前端层</span>core / sema</div>
    <div class="ldesc">词法、语法、模块、模板展开、类型/分层/绑定静态检查；产出唯一的内存模型对象（LoadModel）。</div>
    <div class="lfiles"><span>src/core/lexer.js</span><span>src/core/parser.js</span><span>src/core/ast.js</span><span>src/core/loader.js</span><span>src/core/canonical.js</span><span>src/core/diagnostics.js</span><span>src/sema/analyzer.js</span><span>src/sema/modules.js</span><span>src/sema/template.js</span></div>
  </div>
</div>
```

> [!INFO] 这不是「基础层/领域层」式的业务分层
> CHALK 本身是通用规则引擎，**不存在游戏业务层在 `src/` 内**：`scripts/scan-no-game-terms.js` 把「游戏词表」与「引擎核心目录不得 require IO 模块」写成可执行规则（`src/core/`、`src/sema/`、`src/interp/`、`src/runtime/`、`src/persist/` 禁 `fs/child_process/net/http`），本次复跑 `files=25 hits=0`。业务语义全部留在 `examples/` 的 `.chalk`/`.chalkc` 声明里。

---

## 各层职责与核心抽象

### 语言前端：只懂语法与一致性，不懂游戏

| 文件 | 行数 | 职责 | 关键点 |
|---|---:|---|---|
| `src/core/lexer.js` | 162 | 词法 | 单字符 punct、`:`/`,`/`@` 等；无上下文词法状态机膨胀 |
| `src/core/parser.js` | 1018 | 递归下降语法 | 原子/目标/查询/操作/模板；本次新增 `parseTermArgs()` 的 `IDENT ':'` 命名绑定前瞻 |
| `src/core/ast.js` | 60 | AST 构造 | 统一 `spanOf`，诊断可回指行列 |
| `src/core/loader.js` | 49 | 装载入口 | `loadModel()` 只产出**内存对象**，不写任何产物文件；串起 modules → template → analyzeSystem |
| `src/core/canonical.js` | 49 | 规范化 JSON + FNV-1a | 对象键按码点排序；`checksumOf` 用于存档封套校验和 |
| `src/core/diagnostics.js` | 60 | 诊断与错误 | 统一 `ChalkError(code, message, {phase, data})` |
| `src/sema/analyzer.js` | 1556 | 静态语义与类型 | 类型推导、元数/绑定/否定安全、**分层可stratify**、重复声明、命名绑定 desugar |
| `src/sema/modules.js` | 138 | 模块装载 | `IMPORT/EXPORT` DAG；循环检测 |
| `src/sema/template.js` | 485 | 模板展开 | 卫生改名；命名绑定的列名保留、`term` 跟随 `cloneTerm` |

核心抽象是**「一个模型对象」**：`analyzeSystem()` 返回 `{ types, tables, rules, ruleGroups, views, constraints, operations, commands, strata, … }`，之后所有层只读它。命名绑定即在进入求值前被消解为位置原子：

```js title=src/sema/analyzer.js（本次未提交改动，expandNamedColumns）
function expandNamedColumns(goal, rel) {
  const indexByName = new Map();
  for (let i = 0; i < rel.columns.length; i++) indexByName.set(rel.columns[i].name, i);
  const slots = new Array(rel.columns.length).fill(null);
  const seen = new Set();
  for (const p of goal.named) {
    const idx = indexByName.get(p.column);
    if (idx === undefined) err('E_SEM_UNDEFINED', `关系 ${goal.pred} 没有列: ${p.column}`, p.term || goal);
    if (seen.has(p.column)) err('E_SEM_DUPLICATE', `关系 ${goal.pred} 命名绑定列重复: ${p.column}`, p.term || goal);
    seen.add(p.column);
    slots[idx] = p.term;
  }
  goal.args = slots.map(t => t || { kind: 'Var', name: '_', span: goal.span });
  delete goal.named;
}
```

> **架构含义**：语法糖只存在于前端（parser → sema），`interp`/`runtime`/`persist` 零改动；同一语义不会被两套写法分裂。

### 执行内核：把「规则」算成「结果」

| 文件 | 行数 | 职责 | 关键点 |
|---|---:|---|---|
| `src/interp/eval.js` | 1038 | 规则/查询/视图求值 | Horn 最小不动点、分层否定、类 SQL 查询（GROUP BY/HAVING/UNION/子查询/递归视图）；`DEFAULT_LIMIT = 200000`，`E_EVAL_LIMIT` 带规则名/轮次归因 |
| `src/interp/prove.js` | 357 | 证明树 | 证明/反证；M0 修复赋值型规则头绑定顺序（`assignedVarsOf` + `deferredHeadMatch`） |
| `src/runtime/runtime.js` | 649 | 内存事务 | 草稿表提交、`expectedRevision`、`requestId` 幂等、`actionLog` |
| `src/runtime/rng.js` | 47 | 确定性随机 | mulberry32；`draws[]` 记录每次 `{lo,hi,value,stateAfter}`；`snapshot()` 进存档 |
| `src/runtime/diff.js` | 103 | 表差分 | 提交前/后表差异，写入 `actionLog` 供重放比对 |

事务提交顺序（`_executeResolved`，`src/runtime/runtime.js:397–466`）本身就是架构契约：

1. `evaluateRules(ctx)` 重算派生关系；
2. `_checkRequires` 判定命令是否可用（不可用返回结构化 `unavailable`，非异常）；
3. 复制 `beforeTables`、`draft` 草稿表 → 执行 WHERE 绑定（`RANDOM` 仅此处可用）；
4. 草稿上**全表主键/功能键唯一性**检查（失败 `E_EFFECT_CONFLICT`）；
5. 在草稿上**重新派生**并 `checkConstraints`（失败 `E_INVARIANT`，附约束名与绑定）；
6. 计算 diff、写入 `actionLog`（含 `rngDraws`、`revisionBefore/After`）、`revision + 1`、保存幂等响应。

```js title=src/runtime/runtime.js:441–465（提交段，节选）
const violation = checkConstraints(dctx);
if (violation) {
  throw new ChalkError('E_INVARIANT', `约束违反: ${violation.name}`, {
    phase: 'command', data: { constraint: violation.name, binding: violation.binding },
  });
}
const revisionBefore = this.revision;
const revisionAfter = revisionBefore + 1;
const diff = diffTables(this.model, beforeTables, draft);
const logEntry = { requestId: request.requestId, command: resolved.name, args: deepClone(request.args),
  rngDraws, diff: deepClone(diff), revisionBefore, revisionAfter, result: 'committed' };
this.saveTables = draft;
this.rng = new Rng(this.rng.seed, draftRng.state);
this.revision = revisionAfter;
this.actionLog.push(logEntry);
```

### 持久化：状态可验证、可重放、可迁移

| 文件 | 行数 | 职责 | 关键点 |
|---|---:|---|---|
| `src/persist/save.js` | 323 | 存档封套 | `buildSave` 生成 `{format,formatVersion,languageVersion,systemVersion,contentPack,tables,rng,revision,actionLog,schemaVersion,checksum}`；`checksum = 'fnv1a:' + fnv1a32(canonicalStringify(body))`；加载时严格校验 `languageVersion`、`systemVersion`、checksum、rng 契约、日志结构、revision 连续性 |
| `src/persist/replay.js` | 348 | 重放 | `makeShadow(model)` 建影子表，按 `actionLog` 的 `diff` 逐步 `applyDiff`，末态与存档表逐字节比较（`canonicalStringify(shadowTables) === canonicalStringify(expectedTables)`） |
| `src/persist/migrate.js` | 334 | 迁移 | 只迁 `schemaVersion`；每跳 `from→to` 校验、环检测（`seen.has(hop.to)` → `E_MIGRATION_FORMAT`）、迁移后 `checkSchemaAgainstTables`；支持多跳链（`migrations/samples/three-hop`） |

### Host API：唯一门面

`src/host/api.js` 顶部固定 `API_VERSION = '1.0'` 与 21 个方法白名单（`api.js:21–32`）：

```js title=src/host/api.js:22–32
const METHODS = [
  'workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
  'objects.list', 'objects.describe', 'table.read',
  'query.run', 'command.dryRun', 'command.execute',
  'analyze.explainUnavailable', 'analyze.impact',
  'save.save', 'save.load', 'save.replay',
  // R4 只追加（ADR-0017）
  'workspace.source', 'save.list', 'save.inspect', 'save.verify', 'save.migrate', 'analyze.prove',
];
```

信封统一为 `{ok, kind, code, message, data, diagnostics, apiVersion, revision, phase, workspaceId, …}`（13 字段）；错误走 `_err(e, phase, workspaceId, revision)`，异常也转信封而不是裸抛。路径经 `isInside(root, target)` 沙箱；分页游标 `encodeCursor` 把 `{h:hostId, w:workspaceId, i:instanceId, r:revision, o:offset}` 编码进 base64url，`decodeCursor` 逐项比对，任一变化即 `E_HOST_STALE_CURSOR`。

### 适配层：三种入口，一条语义路径

| 入口 | 关键行 | 做法 |
|---|---|---|
| CLI | `src/cli.js:5` | `const { createHost, API_VERSION } = require('./host/api');` ——**唯一 require**；`--json` 输出信封 |
| MCP | `src/mcp/server.js:31` | `require('../host/api.js')`；只读 9 工具默认注册；写模式（`--enable-write` / `CHALK_MCP_ENABLE_WRITE=1`）才注册 4 写工具；`PROTOCOL_VERSION = '2026-07-28'`，无状态，不实现 `initialize` |
| Workbench | `workbench/server.js:28` | `require('../src/host/api.js')`；只做静态文件 + `POST /api/invoke` 透传 + `GET /api/mode` 自描述；仅绑定 `127.0.0.1`；写模式 4 方法（`command.execute/save.save/save.load/save.migrate`）还要求 HTTP 层 `input.confirm === true`，转发前剥离 `confirm` |

---

## 结合机制：层与层怎么被「焊」起来

1. **装载期绑定**：`loadModel()`（`src/core/loader.js`）把 `loadModules → expandModules → analyzeSystem` 串成一次纯函数调用，结果是一个内存 `model`；没有注册表、没有全局单例、没有运行时代码生成。
2. **模型即契约**：`Runtime` 构造(`src/runtime/runtime.js:96`)只接收 `model`；`evaluateRules`、`checkConstraints`、`query` 全部从 `model.tables / model.rules / model.strata` 读结构。
3. **Host API 即门面**：三个适配器不共享内部函数，只共享 `createHost()`；`workbench/server.js` 的 `wantsWrite` 分支还把 `confirm` 字段在转发前剥掉，避免上层协议污染 Host 输入。
4. **模板/模块在装载期折叠**：`IMPORT/EXPORT` 与 `TPL` 在进入语义分析前展开（`sema/modules.js`、`sema/template.js`），运行时看不到「模块」概念，降低内核状态维度。
5. **静态扫描把边界变成门禁**：`scripts/scan-no-game-terms.js` 同时检查「游戏词表命中」与「引擎核心目录 require IO」，`run-all` 第 13 步与 CI 第 3 步都跑它。

---

## 数据流：一次 `command.execute` 如何贯穿各层

```html raw
<div class="flow">
  <div class="step"><span class="idx" style="background:var(--green)">1</span><div><div class="st">入口与参数校验</div><div class="sd">CLI/HTTP/MCP 只做协议层校验；Workbench 需 confirm:true 才转发；MCP 写调用需经过 elicitation 审批拿到 requestState</div></div><span class="side">适配层</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--green)">2</span><div><div class="st">Host 门面</div><div class="sd">allowWrite 校验 → 解析 workspace → 调用 runtime.execute；Host 记录 workspaceId / revision；写成功落审计（MCP 侧）</div></div><span class="side">src/host/api.js</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--blue)">3</span><div><div class="st">幂等与并发门</div><div class="sd">同 (workspaceId, instanceId, requestId) 命中缓存直接返回；同 requestId 不同参数 → E_HOST_DUPLICATE_REQUEST；expectedRevision ≠ 当前 revision → E_STALE_REVISION</div></div><span class="side">runtime.js:366–379</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--amber);color:#fff">4</span><div><div class="st">规则求值 + REQUIRES 判定</div><div class="sd">evaluateRules 派生关系；_checkRequires 判断命令可用性；不可用返回结构化 unavailable（不抛异常）</div></div><span class="side">interp/eval.js</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--amber);color:#fff">5</span><div><div class="st">WHERE 绑定（RANDOM 仅此可用）</div><div class="sd">按顺序绑定变量；draftRng 克隆并记录 draws；进入 EFFECTS 前关闭 RANDOM</div></div><span class="side">runtime.js:406–421</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--red);color:#fff">6</span><div><div class="st">草稿表 EFFECTS + 不变量</div><div class="sd">cloneTables 出 draft → 写草稿 → 全表键唯一 → 在草稿上重新派生并 checkConstraints（E_INVARIANT 附约束名与绑定）</div></div><span class="side">runtime.js:423–447</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--green)">7</span><div><div class="st">提交 + 日志</div><div class="sd">diffTables(before, draft) → actionLog.push({rngDraws,diff,revisionBefore,revisionAfter}) → revision+1</div></div><span class="side">runtime.js:448–465</span></div>
  <div class="join">▼</div>
  <div class="step"><span class="idx" style="background:var(--green)">8</span><div><div class="st">存档落盘（可选 save.save）</div><div class="sd">buildSave → serializeSave → 写临时文件 → rename 原子替换；语言/系统版本与 checksum 封入信封</div></div><span class="side">api.js:1258–1268</span></div>
</div>
```

> [!OK] 设计意图
> 每一步的失败都**可归因**：`phase` 标注出错阶段，`diagnostics`/`data` 带约束名/列名/当前与期望版本；第 6 步的草稿写法制使「回滚」不是补偿事务，而是**根本没碰正式状态**。

---

## 校验与守护体系（八道闸）

| 层 | 守什么 | 代码证据 |
|---|---|---|
| ① 词法/语法 | 记号合法、括号/参数/语句结构、同原子不得混写位置与命名参数 | `src/core/lexer.js`、`parser.js`（`parseTermArgs` 的 `E_PARSE_UNEXPECTED`） |
| ② 静态语义 | 未定义符号/列、类型冲突、元数、未绑定变量、否定安全（`E_SEM_UNSAFE_NEGATION`）、重复声明、分层可判定（`E_SEM_UNSTRATIFIED`，`analyzer.js:425`）、命名绑定列存在且不重复 | `src/sema/analyzer.js` |
| ③ 求值限额 | 规则/视图迭代轮次、查询结果行数（`MAX_QUERY_ROWS`）、总步数（`DEFAULT_LIMIT=200000`），超限带当前规则/视图与轮次归因 | `src/interp/eval.js:5,48–75,592,637,966` |
| ④ 事务不变量 | 提交前键唯一（`E_EFFECT_CONFLICT`）、提交前重新派生 + 约束（`E_INVARIANT`） | `src/runtime/runtime.js:423–445` |
| ⑤ 存档封套 | 形状/未知键、版本、checksum、RNG 契约、日志结构、revision 连续；`schemaVersion` 不匹配要求先迁移（`E_MIGRATION_REQUIRED`） | `src/persist/save.js:51,70–99,183–222` |
| ⑥ Host 边界 | 路径沙箱、游标绑定 `host/workspace/instance/revision`、写权限 `allowWrite`、`requestId`/`expectedRevision` 必填、`evalLimit` 正整数校验 | `src/host/api.js:34–37,59–78,323,1163` |
| ⑦ 写门 | Workbench：仅 `127.0.0.1` + 白名单 + `confirm:true`；MCP：默认只读，写调用 `elicitation` 审批 → HMAC `requestState` + 一次性 `nonce` + TTL + `usedNonces` + JSONL 审计。 | `workbench/server.js:32,62–70,290–300`；`src/mcp/server.js:208,488,527,666–697,718–742,906` |
| ⑧ CI / 静态门禁 | `run-all --with-verify`（20 项）+ `check-doc-links` + `scan-no-game-terms` + `verify-r0`；插件单独工作流 | `.github/workflows/ci.yml`、`.github/workflows/rider-plugin-ci.yml` |

---

## 架构评估

```html raw
<div class="dual">
  <div class="card">
    <span class="tag" style="background:var(--green-soft);color:#14543a">优势</span>
    <h4>1. 语义单点，边界可执行</h4>
    <p>三端共享唯一 Host API（`cli.js:5`、`mcp/server.js:31`、`workbench/server.js:28` 是直接证据）；「引擎无游戏词 + 核心不碰 IO」不是口号，而是 `scan-no-game-terms.js` 每次 CI 都跑的门禁（`files=25 hits=0`）。</p>
    <h4>2. 语义变更不靠「改运行时」</h4>
    <p>命名绑定、模板、模块全部在装载期折叠为同一棵 AST/同一张模型；`expandNamedColumns` 之后 `interp/runtime/persist` 零改动，黄金集双跑字节一致。</p>
    <h4>3. 事务与存档的确定性闭环</h4>
    <p>草稿表 + 确定性 RNG `draws` + `actionLog.diff` + checksum + 影子表重放：给定种子与输入，状态可重建、可逐字节比对。重放与迁移都带显式失败码。</p>
    <h4>4. 写路径默认不安全假设</h4>
    <p>默认只读（Host `allowWrite`、Workbench 只读、MCP 只注册 9 只读工具）；写必须同时满足权限、确认、版本、幂等四道门，MCP 还加上人工审批与审计。</p>
  </div>
  <div class="card">
    <span class="tag" style="background:var(--red-soft);color:#7c2b27">代价 / 风险</span>
    <h4>1. 巨型单文件，认知与维护成本高</h4>
    <p>`host/api.js` 1714 行、`sema/analyzer.js` 1556 行、`mcp/server.js` 1455 行、`interp/eval.js` 1038 行——四文件占 `src/` 约 55%。协议细节与语义检查都在单文件里，改一处要通读上下文。</p>
    <h4>2. 无执行 IR 的性能天花板</h4>
    <p>直解（ADR-0001）换来可解释性与诊断回指，但每次命令重新派生、全表检查、全量 clone 表；`tests/perf-bench.js` 只能设预算，难以做编译级优化。规模上限是设计取舍而非缺陷，但需要持续监控。</p>
    <h4>3. 0.2 原型与 `src/` 尚未合流</h4>
    <p>规则数据结构（L2 投影、组合求值、模式库）全部住在 `prototypes/rule-model/`，不进 `run-all`、不落盘、不是运行时真实输入。出口判据 §6.3 要求的「运行时真的读取 Rule 数据结构」目前仍是「原型验证 + 模式库旁挂」。</p>
    <h4>4. 语言表面可读性仍是主要产品风险</h4>
    <p>项目负责人 12-29 晚的意见（`docs/requirements/提示词2.txt`）直指：一个 IF 要拆两条规则、缺少 ELSE/集合/时间等表达，尚不能描述俄罗斯方块/象棋/扑克；这正是「贴人思维」公理（D）尚未兑现的部分——底层 Rule 抽象再完善，表面不可用也会让投入贬值。</p>
    <h4>5. 文档口径漂移反复出现</h4>
    <p>ADR 计数（22/23/24）在 `docs/README.md` 与 `docs/adr/README.md` 间不一致；新教程未入索引；命名绑定规范条款 `RULE-11` 只在 ADR 里，0.1 冻结规范不改——需要一次收口核对，否则「自证裂缝」会随版本累积。</p>
  </div>
</div>
```

---

## 结论

1. **架构上是成立的**：前端（core/sema）→ 内存模型 → 内核（interp/runtime/persist）→ Host 门面 → 三端适配，依赖方向单向；边界由静态扫描和测试守卫，三端一致性 18/18、黄金集字节一致、MCP 33/33 与 Workbench 37/37 均可复跑。
2. **进度上是「0.2 工程面基本完成、证据面卡住、方向面刚被重置」**：M0/M1 完成，M2 除 F-5 真实用户（0/2）外完成，F-8 未做；新需求（五种游戏、IF/ELSE 可读性、HP 归零语义）尚无 01–08 交付物。
3. **下一步最值得做的三件事**：① 先提交/审阅当前未提交的 ADR-0025 与教程，消掉工作区脏状态；② 把真实用户执行包发出去（F-5 0→2），否则 0.2 的价值主张没有外部证据；③ 对 `提示词2/3` 做正式响应——先能力审计与五游戏表达样例，再决定 0.3 的语言表面改造，避免在表层不可用时继续加厚底层。

---

*本报告为「深度项目分析」三份产物之一：`docs/archive/analysis-2026-12-30/CHALK架构实现分析.md` · `CHALK架构演化分析.md` · `CHALK第一性原理与设计巧思分析.md`*
