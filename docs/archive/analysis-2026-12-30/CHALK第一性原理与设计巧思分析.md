# CHALK 第一性原理与设计巧思分析

> **分析对象**：CHALK 仓库（`E:/秘契资料/研究课题/[引擎]DRPG`，0.1 基线 + 0.2 进行中）
> **分析日期**：2026-12-30
> **分析视角**：第一性原理（根本问题 → 不可再分的基本事实 → 必然设计）+ 设计巧思深挖（代码证据 → 为什么必然）
> **一句话结论**：CHALK 的根本问题是「**让设计者只声明游戏规则，而同一份声明仍能被人、AI 与解释器以唯一确定、可回滚、可重放、可跨版本的方式读懂和执行**」。它由此推出三条基本事实（规则是数据不是步骤 / 作者与调用者都不可全信 / 规则会变而存档不能骗人），几乎所有关键代码都在服务这三条；但**「贴人思维」这条事实目前只兑现了一半**——底层确定性很硬，语言表面的可读性与不同游戏类型的表达力仍不足（这正是 2026-12-29 晚负责人批评的落点）。

---

## 根本问题与三条基本事实

### 根本问题（一句话）

> **游戏规则既要用自然语言/代码手工实现（歧义、难复核、改动牵一发动全身），又要交给机器执行；CHALK 要让「规则声明」本身成为唯一权威——人读它、AI 改它、解释器执行它、存档重放它，四者永远指向同一语义。**

### 基本事实

```html raw
<div class="grid2">
  <div class="card">
    <span class="tag" style="background:var(--green-soft);color:#14543a">F1 · 本体论</span>
    <h4>游戏规则的本质是「事实 + 关系 + 约束 + 状态变换」的声明，而不是执行步骤的堆叠。</h4>
    <p><b>它推翻了什么表面答案：</b>「用脚本/代码把规则写一遍、用文档再写一遍」——两套表示必然漂移；也不接受「给每种游戏加专用关键字」，那只会把引擎变成又一个引擎脚本宿主。</p>
    <p><b>代码回声：</b><code>src/</code> 与 <code>workbench/public</code> 共 25 个文件扫描 0 个游戏词；语言只有表/规则/视图/约束/操作五类通用构件；<code>examples/</code> 7 套游戏模型共享同一解释器。</p>
  </div>
  <div class="card">
    <span class="tag" style="background:var(--amber-soft);color:#6d4712">F2 · 认知论</span>
    <h4>规则作者会写错、会写出歧义；AI/工具/人读同一份文本时能力边界不同，不能把「碰巧的书写顺序」当语义。</h4>
    <p><b>它推翻了什么表面答案：</b>「让调用方自己保证正确」——不可靠；「运行时再解释」——错误发现太晚、回滚代价大。歧义与越权必须在装载期、在写入门前被消灭。</p>
    <p><b>代码回声：</b>静态检查在装载期拒绝未定义/类型冲突/不安全否定/不可分层；MCP 默认只读；三端只经 Host API。</p>
  </div>
  <div class="card">
    <span class="tag" style="background:var(--blue-soft);color:#234a66">F3 · 工程论</span>
    <h4>规则会持续演化，存档会跨版本存活；执行必须可回滚、可重放、可审计、可迁移，且给定种子结果唯一。</h4>
    <p><b>它推翻了什么表面答案：</b>「直接改表 + 事后补偿回滚」——失败会留下半状态；「存档只是数据 JSON」——坏了/被改/跨版本后无法判定；「重跑一遍应该差不多」——不确定随机与顺序会让结果漂移。</p>
    <p><b>代码回声：</b>草稿表事务、确定性 RNG draws、actionLog diff、FNV-1a 封套校验和、影子表重放、迁移链校验。</p>
  </div>
</div>
```

---

## 从基本事实推导的必然设计

| 基本事实 | 推导链 | 必然设计 | 代码证据 |
|---|---|---|---|
| F1 规则即数据 | 规则必须可保存/可检查/可组合/可解释 → 不能有隐藏执行产物；语法必须普通到能覆盖不同游戏 → 核心只提供通用构件 | 解释器直解，不设 IR/字节码；无游戏内置关键字；语法糖只在装载期 desugar | ADR-0001；`src/core/loader.js`（仅内存模型）；`scripts/scan-no-game-terms.js`（`files=25 hits=0`）；`src/sema/analyzer.js:243` 命名绑定 |
| F2 作者/调用者不可全信 | 错误要在最早可判定处拦住 → 装载期静态检查 + 写入门；三端不能各自解释语义 → 单一 Host API；写操作需要显式意图 → 幂等键 + 版本 + 确认/审批 | 分层静态语义、分层否定；Host 21 方法单门面；`expectedRevision` + `requestId`；MCP elicitation/HMAC/nonce；Workbench `confirm` | `analyzer.js:425`；`api.js:22–32`；`runtime.js:360–379`；`mcp/server.js:666–697`；`workbench/server.js:294` |
| F3 演化与可重放 | 提交前状态不能半成品 → 草稿 + 不变量 → 原子切换；结果可复现 → 随机必须记账；存档可验证 → 规范化 + 校验和 + 重放；跨版本 → fail-closed 契约 + 迁移链 | 草稿表事务；mulberry32 + `rngDraws`；canonical JSON + FNV-1a；影子表重放；版本契约与多跳迁移 | `runtime.js:397–466`；`rng.js`；`canonical.js`；`save.js:51,79,192,208`；`replay.js:240–290`；`migrate.js:267–310` |
| F2 + F1 交界 | 表面可读性差会迫使作者写更多冗余规则，反而放大歧义/错误 → 语法糖必须有，但语义必须零变化 → desugar 必须发生在任何指纹/哈希之前 | 命名绑定 `P(col: term)` → 位置原子 `P(x, _, y, _)`，在 `bodyHash` 前完成，模板展开同步 | `parser.js:parseTermArgs()`；`analyzer.js:243–258`；`template.js:250–252`；`tests/named-binding/run.js` 5/5 |
| F3 + 人机边界 | 长会话/多页读取不能读到「混合态」数据 → 游标绑定实例与版本；AI 能查不能乱写 → 只读默认 + 写审批 + 审计 | 分页游标 `{h,w,i,r,o}`；MCP 9 只读 + 4 写工具 + 审计 JSONL；Workbench 仅 127.0.0.1 | `api.js:59–78`；`mcp/server.js:208,488,718`；`workbench/server.js:32` |

---

## 设计巧思全景

> 下面 14 张卡覆盖：语言前端、求值内核、事务运行时、持久化、协议/Agent 五层。每张卡都给出「做什么」与「**为什么必然**」。

### 巧思 1：解释器直解，不设 IR/字节码〔docs/adr/0001 + src/core/loader.js〕

```js title=src/core/loader.js（唯一产物是内存模型）
function loadModel(options) {
  const graph = loadModules({ entryFile: sysFile, entrySource: options.systemSource, resolver: options.resolver });
  const expansion = expandModules(graph);
  const sysAst = Ast.System(expansion.decls, sysFile, {});
  let contentAst = null;
  if (options.contentSource != null) contentAst = parseContent(options.contentSource, options.contentFile || '<content>');
  const model = analyzeSystem(sysAst, contentAst, { systemVersion: options.systemVersion || '1.0' });
  model.modules = expansion.modules;
  model.templateCount = expansion.templateCount;
  return model;
}
```

- **做什么**：装载只做「解析 + 模块展开 + 模板展开 + 静态分析」，返回一个内存对象；源码中不存在 `compiler`/`bytecode` 执行路径（旧版 `compiler.js` 只留在 `archive/legacy-chalk-m0-m4/` 作对照）。
- **为什么必然**：F1 要求规则声明就是权威。一旦引入可落盘 IR，就出现了「第二份语义制品」——它会有自己的版本、缓存与不透明优化，诊断/证明/解释都不再能直接回指源码，且必然产生「源码改了执行产物没改」的漂移。直解把「语义 = 声明 + 唯一解释器」锁死，代价是性能上限（见后文）。

### 巧思 2：三个入口都只认一个 Host API〔src/cli.js / src/mcp/server.js / workbench/server.js〕

```js title=三处 require（同一语义入口）
// src/cli.js:5
const { createHost, API_VERSION } = require('./host/api');
// src/mcp/server.js:31
const { createHost, API_VERSION } = require('../host/api.js');
// workbench/server.js:28
const { createHost, API_VERSION } = require('../src/host/api.js');
```

- **做什么**：CLI、MCP、Workbench 不共享任何内部函数，全部经 `createHost()` 的 21 个方法操作工作区与存档；`tests/consistency/run.js` 用 18 项断言核对三端同输入同输出（本次 18/18）。
- **为什么必然**：F1+F2。如果适配层可以绕过 Host 直读模型/存档，就会出现「CLI 能校验、MCP 不能」「Workbench 的写路径绕过 confirm」等分叉；三端一致性不是靠人工对齐，而是由「可调用面只有一个」在结构上保证。

### 巧思 3：把架构边界写成可执行扫描〔scripts/scan-no-game-terms.js〕

```js title=scripts/scan-no-game-terms.js（两条硬规则，run-all 第 13 步与 CI 第 3 步）
// 规则 1：游戏词表（大小写不敏感、词边界匹配）
const GAME_TERMS = ['mud','card','cards','pokemon','dnd','buy-item','sword','potion','battle','quest','monster','hp','mana','gold','inventory','player','players','dungeon','guild','loot','spell','npc','hero','enemy','shop','coin','combat','armor','weapon','attack','damage'];
// 规则 2：引擎核心目录不得 require IO 模块
const IO_DIRS = ['src/core/', 'src/sema/', 'src/interp/', 'src/runtime/', 'src/persist/'];
const IO_MODULES = /^(?:node:)?(?:fs(?:\/promises)?|child_process|net|http|https|dgram)$/;
```

- **做什么**：对 `src/` 与 `workbench/public` 共 25 个文件扫描（自测 16/16）；本次 `SCAN PASS files=25 hits=0`。
- **为什么必然**：F1 的「核心不内置游戏概念」和 F3 的「内核不碰外部 IO」如果只写在 CHARTER 里，迟早会被一次热修破坏。把公理翻译成 CI 门禁，等于让架构不变量获得与测试同级的强制力——这是「规则即数据」思想在工程治理上的自指应用。

### 巧思 4：否定依赖环在装载期直接判死〔src/sema/analyzer.js:425〕

```js title=src/sema/analyzer.js:425
err('E_SEM_UNSTRATIFIED', '规则/视图依赖存在含否定的环，无法分层', null);
```

- **做什么**：规则/视图依赖图若存在「经过否定的环」，静态拒绝，不进入求值；分析器随后按 `strata` 分层求值。
- **为什么必然**：F2。带否定的递归在声明式逻辑里没有唯一最小不动点，若放到运行期「试算」，同一段规则可能因求值顺序不同得到不同结果——直接违反「语义唯一、顺序无关」。这类错误必须在装载期消灭，而不是在结果里解释。

### 巧思 5：草稿表事务——失败即从未发生〔src/runtime/runtime.js:423–466〕

```js title=src/runtime/runtime.js（提交前六步）
const beforeTables = cloneTables(this.saveTables);
const draft = cloneTables(this.saveTables);
this._applyEffects(op, bindings, draft, ctx);
// ① 全表功能键唯一性（失败 E_EFFECT_CONFLICT）
// ② 草稿上重新派生 evaluateRules(dctx)
// ③ checkConstraints(dctx)（失败 E_INVARIANT，附 constraint 与 binding）
const diff = diffTables(this.model, beforeTables, draft);
this.saveTables = draft;
this.rng = new Rng(this.rng.seed, draftRng.state);
this.revision = revisionAfter;
this.actionLog.push(logEntry);
```

- **做什么**：所有 EFFECTS 写在克隆表上；提交前重跑派生与约束；只有全部通过才整体替换 `saveTables`、推进 `revision` 并写入含 `rngDraws` 与 `diff` 的日志。
- **为什么必然**：F3。若直接改正式表再「出错回滚」，就必须为每一步写逆操作并保证逆操作本身正确——半路径失败会留下脏状态；草稿 + 整体替换把「回滚」变成「没有提交」，同时保留了提交前的 `before/after` 供 diff/审计。

### 巧思 6：乐观并发 + 幂等键，让重试安全〔src/runtime/runtime.js:360–379〕

```js title=src/runtime/runtime.js
const ck = this._cacheKey(request.requestId);
const fp = requestFingerprint(request);
if (this.idempotent.has(ck)) {
  const hit = this.idempotent.get(ck);
  if (hit.fp !== fp) throw new ChalkError('E_HOST_DUPLICATE_REQUEST', ...);
  return deepClone(hit.response);
}
if (request.expectedRevision !== this.revision) {
  throw new ChalkError('E_STALE_REVISION', `expectedRevision=${request.expectedRevision}，当前 revision=${this.revision}`, ...);
}
```

- **做什么**：写操作必须带 `requestId` 与 `expectedRevision`；同 requestId 同参数重放返回首次结果，不同参数报错；版本过期直接 `E_STALE_REVISION` 并告诉调用方期望/当前版本。
- **为什么必然**：F2+F3。网络/工具重试与并发调用不可避免：没有幂等键，重试会重复扣血/重复发奖；没有 expectedRevision，两个读同一版本的写者后写会静默覆盖前者。二者结合把「至少一次」重试变成可安全重试。

### 巧思 7：随机不是不确定，而是「记账的确定」〔src/runtime/rng.js + runtime.js〕

```js title=src/runtime/rng.js（mulberry32 单步，记录每次抽样）
random(lo, hi) {
  ...
  let s = (this.state + 0x6D2B79F5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const u = (t ^ (t >>> 14)) >>> 0;
  this.state = s;
  const value = lo + (u % range);
  this.draws.push({ lo, hi, value, stateAfter: s });
  return value;
}
```

- **做什么**：`RNG` 只用安全整数种子，`random(lo,hi)` 闭区间取值并逐次记录 `{lo,hi,value,stateAfter}`；存档保存 `{seed,state,draws}`；提交日志保存本次 `rngDraws`。
- **为什么必然**：F3 要求「给定输入与种子结果唯一、可重放」。如果随机用 `Math.random()`，同种子两次跑结果不同，存档与重放都会失效；如果只存最终 state 不存 draws，就无法验证某一步到底抽了什么。把随机抽样变成可审计记录，才能让「随机」与「确定性」共存。

### 巧思 8：存档封套有校验和，版本不匹配就拒绝〔src/core/canonical.js + src/persist/save.js〕

```js title=src/persist/save.js:51 / canonical.js
// buildSave
return Object.assign({}, body, { checksum: checksumOf(body) });
// 加载校验（validateSave）
if (save.languageVersion !== LANGUAGE_VERSION) throw saveErr('E_SAVE_FORMAT', `不支持的 languageVersion: ${save.languageVersion}`);
if (typeof save.checksum !== 'string' || !/^fnv1a:[0-9a-f]{8}$/.test(save.checksum)) throw saveErr('E_SAVE_FORMAT', ...);
const body = {}; for (const k of Object.keys(save)) if (k !== 'checksum') body[k] = save[k];
if (checksumOf(body) !== save.checksum) { ... E_SAVE_FORMAT ... }
// schemaVersion 不匹配 → E_MIGRATION_REQUIRED；systemVersion 跨版本 → E_SAVE_CONTRACT
```

- **做什么**：存档体用 canonical JSON（键按码点排序）+ FNV-1a 生成 `fnv1a:xxxxxxxx` 封入信封；加载时逐项校验形状、版本、校验和、RNG 契约、日志结构与 revision 连续性；`schemaVersion` 不符要求先 `save.migrate`，跨 `languageVersion/systemVersion` 直接拒绝。
- **为什么必然**：F3。存档是玩家状态唯一凭据：无校验和则手改/损坏无法区分；无 fail-closed 版本契约，旧档会被「新规则」静默套用产生语义漂移（0.1 评审的 D9 问题）。拒绝比猜更安全——ADR-0023 把这条写成了正式决策。

### 巧思 9：重放不靠「相信存档」，而靠影子表逐字节对账〔src/persist/replay.js〕

```js title=src/persist/replay.js:240–290（节选）
function replaySave(model, save, options = {}) {
  const shadow = makeShadow(model);              // 只装静态基表
  ...
  const applied = applyDiff(model, shadow, entry.diff);
  ...
  const expectedTables = canonicalStringify(shadowTables(model, shadow));
  ... // 与存档 tables 的 canonicalStringify 逐字节比较，不一致给 mismatch 明细
}
```

- **做什么**：从静态基表出发，按 `actionLog` 的每条 `diff` 在影子表上重演，末态与存档表规范化字符串比对，不一致时返回 `expected/actual` 差异报告。
- **为什么必然**：F3。「存档是历史的结果」——如果不重放，就无法证明存档表是这些操作合法推出的（可能被手改、可能日志丢步、可能某步实现有 bug）。影子表不共享正式运行时对象，重放既验证历史又不会污染当前状态。

### 巧思 10：迁移是有向链，要有环检测和逐跳校验〔src/persist/migrate.js:267–310〕

```js title=src/persist/migrate.js（迁移链解析）
const hop = parsedSpec.byFrom.get(cur);
if (!hop) { ... }
if (seen.has(hop.to)) {
  throw migErr('E_MIGRATION_FORMAT', `迁移链出现环: ${hop.to}`);
}
seen.add(hop.to);
path.push(hop);
cur = hop.to;
...
for (const hop of path) {
  for (const op of hop.ops) applyOp(model, state, op);
  const targetSchema = parsedSpec.schemas.get(hop.to);
  ... checkSchemaAgainstTables(workingSchema, doc.tables, `schemas[${hop.to}]`) ...
  doc.schemaVersion = hop.to;
}
```

- **做什么**：`migrations/samples/three-hop/` 用 `from→to` 声明多跳迁移；解析时拒绝环与无后继跳；每跳后校验结果表结构与目标 schema 一致，并记录 hop 列表。
- **为什么必然**：F3。版本会一路升，迁移若只能一跳，旧档就无法救；若不做环检测/逐跳校验，某跳写错会把数据带进更远版本才发现。把迁移做成「显式、可枚举、可校验的链」，才能让 fail-closed 契约有可行升级路径。

### 巧思 11：默认只读，写要过「审批—签名—一次性 nonce—审计」〔src/mcp/server.js + workbench/server.js + host/api.js〕

```js title=src/mcp/server.js（写工具仅在显式写模式注册）
// 写工具（仅 --enable-write / CHALK_MCP_ENABLE_WRITE=1 时注册；共 4 个）
// 实现机制：
const usedNonces = new Set();
function verifyState(requestState, tool, args, base) {
  ... const expectSig = hmacB64url(signingInput);
  if (now() > payload.exp) return { ok: false, reason: 'state_expired', ... };
  if (usedNonces.has(payload.nonce)) return { ok: false, reason: 'nonce_used', ... };
  ...
}
function auditEntry(base) { ... }   // 追加 .chalk-audit/mcp-audit.jsonl
```

- **做什么**：MCP 默认只注册 9 个只读工具；开启写模式后，4 个写工具首次调用返回 `input_required` elicitation，用户确认后发一个 HMAC 签名、带 `exp` 与一次性 `nonce` 的 `requestState`，重试同参数+审批结果才执行；记录 nonce 摘要到审计。Workbench 写模式另有 `input.confirm === true`，Host 自身还有 `allowWrite` 与 `expectedRevision`。
- **为什么必然**：F2。LLM/工具可以调 MCP，但「能调」不等于「该写」：审批者必须在看到具体参数与摘要后作决定，且审批结果不能被重放或篡改——所以需要 HMAC（防改）、TTL（防拖）、一次性 nonce（防重放）、审计（可追责）。三层门各守一件事，互不替代。

### 巧思 12：命名绑定在 `bodyHash` 之前 desugar〔src/core/parser.js + src/sema/analyzer.js〕

```js title=src/sema/analyzer.js:243–258（本次未提交改动）
function expandNamedColumns(goal, rel) {
  ...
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

- **做什么**：`Hero(id: hero, atk: base)` 解析为命名参数，在语义分析绑定阶段就地展开成按列序的位置原子（未列列填 `_`），此后求值/证明/依赖图完全看不到命名绑定；`tests/named-binding/run.js` 断言命名写法与位置写法结果一致、列序无关、混写/未知列/重复列被拒、模板注入保留。
- **为什么必然**：F1+F2 的交界。表面必须更贴近人（否则每条规则都要数格子、暴露无名魔数，作者更容易写错），但「两种写法」绝不能产生两种语义或两套指纹——因此必须在前端一次性归一，且必须在 `bodyHash`/页指纹之后会使用的位置之前完成（ADR-0025 特别写死此不变量）。这是「**语法糖可以有，语义分叉不可以**」的典型实现。

### 巧思 13：求值必须有上限，且超限要能归因〔src/interp/eval.js:5,48–75,592〕

```js title=src/interp/eval.js
const DEFAULT_LIMIT = 200000;
// E_EVAL_LIMIT 归因上下文：不动点/视图迭代期间标注当前规则/视图与轮次
evalErr('E_EVAL_LIMIT', `递归规则 ${ruleNames.join(', ')} 求值迭代次数超过上限 ${ctx.limit}`, first || null, ctx, { data });
```

- **做什么**：规则/视图递归迭代与查询结果行数都受 `evalLimit` 约束；超限返回带规则名与轮次的 `E_EVAL_LIMIT`，而非挂死或栈溢出。
- **为什么必然**：F2+F3。Datalog 风格递归在错误书写时可能不终止；一个坏规则不应拖死整个工作台/会话。限额把「不可判定」转成「有界的可解释错误」，并给出哪条规则在第几轮超限——调用方（人或 AI）能据此修正。

### 巧思 14：分页游标绑定实例与版本，读不到「混合态」〔src/host/api.js:59–78〕

```js title=src/host/api.js
function encodeCursor(ws, offset) {
  const payload = { h: ws.hostId, w: ws.id, i: ws.runtime.instanceId, r: ws.runtime.revision, o: offset };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}
function decodeCursor(ws, cursor) {
  ...
  if (obj.h !== ws.hostId || obj.w !== ws.id || obj.i !== ws.runtime.instanceId || obj.r !== ws.runtime.revision || !Number.isInteger(obj.o) || obj.o < 0) {
    throw hostErr('E_HOST_STALE_CURSOR', '游标已失效（host/workspace/instance/revision 不匹配）');
  }
```

- **做什么**：自动/手动分页的游标把 host/workspace/instance/revision/offset 一起编码；任一不匹配（切工作区、重新加载存档、发生了一次写）就报 `E_HOST_STALE_CURSOR`。
- **为什么必然**：F3。分页跨多次调用，期间若状态变了，按旧 offset 继续读会把两版数据拼在一起，表面正常实则错误。让游标随版本失效，把「一致性」从调用方的自觉变成协议强制。

---

## 巧思 → 基本事实映射表

| # | 巧思 | 主要层 | 服务于 | 防住/支撑了什么 |
|---:|---|---|---|---|
| 1 | 直解无 IR | 语言前端/加载 | F1 | 第二语义制品与执行产物漂移 |
| 2 | 单一 Host API | 协议/适配 | F1、F2 | 三端语义分叉、绕过写门 |
| 3 | 静态扫描边界门禁 | 治理/CI | F1、F3 | 公理被热修侵蚀（游戏词/IO 进内核） |
| 4 | 分层否定静态判定 | 语言前端 | F2 | 无唯一不动点的规则进入运行期 |
| 5 | 草稿表事务 | 事务运行时 | F3 | 半状态、补偿回滚错误 |
| 6 | expectedRevision + requestId 幂等 | 事务运行时 | F2、F3 | 并发覆盖、重试重复执行 |
| 7 | 确定性 RNG + rngDraws | 运行时/持久化 | F3 | 随机导致不可重放/不可审计 |
| 8 | canonical checksum + fail-closed 版本 | 持久化 | F3 | 存档被改/损坏、旧档套新语义 |
| 9 | 影子表重放对账 | 持久化 | F3 | 存档与历史不一致无法发现 |
| 10 | 迁移链环检测 + 逐跳 schema 校验 | 持久化 | F3 | 多跳迁移中的环与中途坏结构 |
| 11 | MCP 审批/HMAC/nonce/审计 + 默认只读 | 协议/Agent | F2 | AI 越权写、审批被改/重放、无追责 |
| 12 | 命名绑定前置 desugar | 语言前端 | F1、F2 | 表面啰嗦导致作者写错；两写法语义/指纹分叉 |
| 13 | 求值限额与归因 | 求值内核 | F2、F3 | 坏规则拖死会话；超限不可定位 |
| 14 | 游标绑定 revision | 协议/门面 | F3 | 跨写操作分页拼出混合态 |

---

## 诚实的代价与边界

> [!WARN] 第一性原理要求直面缺陷
> 下列每一条都是上表设计的真实代价，而不是可以忽略的「待优化」。

1. **可读性/表达力尚未兑现 F1 的一半**。底层「规则即数据」做得很硬，但语言表面仍要求作者用多条规则 + `NOT` 去表达一个 `if/else`（负责人 12-29 举例：`EffectiveAtk` 带 `NOT HasFlat` 的分支要写两条规则），且缺少集合/局面/牌型/时间等高层表达；把俄罗斯方块、象棋、斗地主写成 CHALK 的完整可执行案例目前**不存在**。命名绑定（巧思 12）只是缓解「数格子」，不是对分支/状态机的系统回答。
2. **无 IR 的性能天花板与全量重算**。每条命令 `evaluateRules` 重算派生关系、克隆全表、提交前再做全表唯一性检查；`tests/perf-bench.js` 能证明预算内可用，但无法通过编译/索引优化突破数量级。规模扩大时，这会从「可接受」变成「不可用」。
3. **严格的代价是迁移负担与样板**。fail-closed 版本契约意味着跨 `systemVersion`/`languageVersion` 的旧档直接拒绝，用户必须走迁移；`requestId`/`expectedRevision`/`confirm`/`requestState` 等字段也让调用方（尤其 AI）需要学习更多协议细节——安全与易用之间的天平偏向安全。
4. **实现复杂度集中在 4 个巨型文件**。`src/host/api.js`（1714 行）、`src/sema/analyzer.js`（1556 行）、`src/mcp/server.js`（1455 行）、`src/interp/eval.js`（1038 行）承载了大部分语义与协议细节；`src/` 总 10,399 行但认知密度极高，新人（以及 AI 协作者）一次改动容易漏掉分支。
5. **0.2 的 Rule 数据结构仍是「旁挂原型」**。`prototypes/rule-model/` 的 92/107/72 项检查证明「Define→Instance→Result」可行，但它不是运行时真实输入、不进 `run-all`、不落盘；出口判据 §6.3 所要求的「运行时真的使用规则对象」尚未成立，存在「原型一套、`src/` 一套」的双轨认知成本。
6. **验证证据的结构性缺口**。20/20 回归、514 一致性与 104 错误码覆盖证明的是**工程自洽**；外部证据只有 3 个实现 × 11 向量的对照（且 CHALK 0.2 原型 1282 行 vs 表格 152 行 / Python 134 行）与 AI 模拟参与者（非用户数据）。真实用户 0/2，意味着「比传统方式更好/更省」仍是**未证明的主张**。

---

## 综合结论

- **第一性原理一句话**：CHALK 把「游戏规则」从可执行代码里剥出来，做成唯一权威的数据；然后用静态分析、草稿事务、确定性随机、封套校验、影子重放、审批写门和单一 Host API，保证这份数据**不会被人写歧义、不会在执行中留下半状态、不会在重放里撒谎、不会被 AI 越权改、不会被版本演进悄悄改变**。
- **巧思的共性**：14 项没有一项是炫技；全部落在 F1/F2/F3 的某一条上（见映射表），且绝大多数是「**把错误提前到最早能判定的位置**」——装载期、写之前、提交前、打开档时、转发前。
- **当前真正的不对称**：F2/F3 的工程兑现度很高（证据齐全、门禁可复跑），而 F1 的人因面（作者能否直观写出不同游戏规则）只完成了「无游戏关键字 + 命名绑定 + 模式库」这一步。**继续加厚底层 Rule 组合，边际收益已低于先把语言表面与五游戏表达证明出来**——这与负责人在 `docs/requirements/提示词2.txt` 的判断一致，也是下一阶段最该投入的方向。

---

*本报告为「深度项目分析」三份产物之一：`docs/archive/analysis-2026-12-30/CHALK架构实现分析.md` · `CHALK架构演化分析.md` · `CHALK第一性原理与设计巧思分析.md`*
