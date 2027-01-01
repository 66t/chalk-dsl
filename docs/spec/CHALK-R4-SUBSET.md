# CHALK R4 子集冻结（硬化 · 迁移/重放 · 受控写 · Workbench MVP）

> 版本：**v0.1-draft1（R4 实现基线）**
> 状态：R4 范围基线，实现与测试以此为准；R4 审查如提出口径变更，按返工记录回写本文件并升 draft 号。
> 上位文档：`docs/archive/spec/CHALK-SPEC-v0.1-draft.md`、`docs/spec/CHALK-R1-SUBSET.md`、`docs/spec/CHALK-R2-SUBSET.md`、`docs/spec/CHALK-R3-SUBSET.md`、`docs/HOST-API-V1.md`。
> R4 不改变 R1/R2/R3 已冻结的语言语义；本文件只**增量**定义 R4 新增内容。冲突时以本文件 R4 增量为准，其余回落既有文件。
> 相关 ADR：`docs/adr/0017-R4-host-api-additive.md`、`docs/adr/0018-R4-mcp-controlled-write.md`。

## 1. 范围与围栏

R4 交付（对应 `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.6 W29–W38）：

| 编号 | 交付 | 本文件章节 |
|---|---|---|
| R4-1 | 存档硬化（只存存档表/RNG/日志/版本/校验和；固定装载校验顺序；篡改用例） | §2 |
| R4-2 | 迁移链（通用游戏无关变换；每跳校验和；`E_MIGRATION_NO_PATH`；失败不改原档） | §3 |
| R4-3 | 重放硬化（内容包+种子+日志重建、逐事实比对、差异报告、CLI/API 入口） | §4 |
| R4-4 | revision 并发（写必带 `expectedRevision`、过期 `E_STALE_REVISION`、失败无副作用、单写者） | §5 |
| R4-5 | 错误码补齐（每码 ≥1 正例 + 1 反例；Host/MCP/Workbench 统一结构；覆盖表+测试） | §12 |
| R4-6 | 影响分析扩展（表/视图/查询/规则/操作/命令上下游；三端复用） | §6.2 |
| R4-7 | 性能与索引（`tests/perf-bench.js` 基线、等值索引、P50/P95、确定性不变） | §9 |
| R4-8 | 静态扫描（`scripts/scan-no-game-terms.js`；`src/` 零游戏名/玩法原语；客户端无引擎解析/文件写入） | §10 |
| R4-9 | MCP 受控写（默认关闭、显式开启、逐次确认、审计、限额、路径/注入防护） | §7 |
| R4-10 | Workbench MVP（命令控制台、dry-run/确认执行、diff/RNG/revision/日志、证明/解释/影响、存档校验/迁移/重放） | §8 |
| R4-11 | 三端一致性（CLI `--json` / Workbench / MCP 同输入对比；只读不改 revision） | §11 |

围栏（明确不做）：

- 不新增语言语义/查询特性（只修 bug）；不改 R1/R2/R3 已冻结的语义与错误码含义。
- 不做拖拽游戏制作器、场景 UI、美术；不做多人/分布式/云端。
- 不提供绕过 `COMMAND`/`OPERATION EFFECTS` 直接改存档表的能力（CLI/Workbench/MCP 均无“直接改表/任意表达式/任写文件”入口）。
- 不为性能牺牲确定性：随机只来自种子 RNG；不把真实时钟/系统熵引入语义；性能靠等值索引/hash join 等确定性优化。
- 不引入第三方依赖；CommonJS；Node 内置模块之外零依赖。
- MCP 不暴露 shell/fs/network 工具；写工具默认不注册，不提供弱确认/永久静默放行。
- HTTP 传输对 MCP 为可选项（R4 不实现，记为偏差）。

## 2. 存档契约硬化（R4-1）

### 2.1 顶层字段与 `schemaVersion`

存档顶层键集合（冻结，未知键 `E_SAVE_CONTRACT`）：

`format`、`formatVersion`、`languageVersion`、`systemVersion`、`contentPack`、`tables`、`rng`、`revision`、`actionLog`、`checksum`，以及 R4 新增**可选** `schemaVersion`。

- `format` 恒为 `'chalk-save'`；`formatVersion` 恒为 `1`（R1 冻结，**不随迁移链变化**；R1 测试固定断言 `formatVersion=2 → E_SAVE_FORMAT`）。
- `schemaVersion`：**整数 ≥ 1**，表示存档数据的系统契约模式版本（与 `formatVersion`、`languageVersion`、`systemVersion` 解耦）。缺省视为 `1`（旧存档兼容）。
- `buildSave` 写入 `schemaVersion`：取 `runtime.schemaVersion`（默认 `1`）；Host 构造时以选项 `schemaVersion`（默认 `1`）声明当前系统契约版本，打开工作区时把该值交给 Runtime。
- `validateSave(model, save, { schemaVersion = 1, ... })`：
  - 若存档 `schemaVersion` 存在但非安全整数或 `< 1` → `E_SAVE_CONTRACT`；
  - 若存档 `schemaVersion`（缺省视为 `1`）`!==` 期望值 → 一律报 `E_MIGRATION_REQUIRED`（`phase:'save'`，Host 加载/打开/重放路径按上下文归入 `'load'`/`'save'`，`data:{ fromVersion, toVersion }`），提示先迁移；不提供关闭该行为的选项（R4 实现基线回写：草稿中的 `options.migrationRequiredCode` 未实现，所有调用路径均按需迁移报错）；
  - 迁移链内部以目标版本作为 `schemaVersion` 调用 `validateSave`。
- 校验和：`checksum` 为除 `checksum` 自身外全部顶层键的 canonical JSON 的 FNV-1a 摘要；包含 `schemaVersion`（若存在）。迁移每跳后重算。

### 2.2 固定装载校验顺序（冻结）

`validateSave` 对存档执行且仅按以下顺序报错（首个失败即停）：

1. 顶层是对象 → `E_SAVE_FORMAT`；
2. 未知顶层字段 → `E_SAVE_CONTRACT`；
3. `format` / `formatVersion` / `languageVersion` / `systemVersion` / `contentPack` / `tables` / `rng` / `revision` / `actionLog` / `checksum` 形状与字面量 → `E_SAVE_FORMAT`（含 `schemaVersion` 类型检查 → `E_SAVE_CONTRACT`）；
4. `checksum` 重算匹配 → `E_SAVE_CHECKSUM`；
5. `schemaVersion` 与期望契约版本匹配 → `E_MIGRATION_REQUIRED`；
6. `systemVersion` 与当前系统匹配 → `E_SAVE_CONTRACT`；
7. `contentPack` 与当前内容包匹配 → `E_SAVE_CONTRACT`；
8. `rng.seed` / `rng.state` 契约 → `E_SAVE_CONTRACT`；
9. `actionLog` 逐条结构（键集合、`requestId` 非空不重复、`command`/`args`/`rngDraws`/`diff`、`revisionBefore ≥ 0`、`revisionAfter = before + 1`、`result === 'committed'`）→ `E_SAVE_CONTRACT`；
10. `actionLog` revision 连续性、末条 `revisionAfter === save.revision` → `E_SAVE_CONTRACT`；
11. 存档表集合 == 模型存档表集合（不得含静态表/未知表）→ `E_SAVE_CONTRACT`；
12. 每表每行列数、列类型、主键唯一 → `E_SAVE_CONTRACT`；
13. 用临时 Runtime 重新派生并检查约束 → `E_SAVE_INVARIANT`。

`validateSave` 不写盘、不改变任何实例。`E_SAVE_FORMAT`/`E_SAVE_CONTRACT`/`E_SAVE_CHECKSUM`/`E_SAVE_INVARIANT` 的 `phase` 均为 `'save'`（Host 加载路径会按上下文归入 `'load'`/`'save'`）。R4 不改 R1/R2/R3 既有顺序断言（`tests/run.js` 的存档错误用例保持通过）。

第 13 步：`checkRuntimeInvariant` 透传 `ChalkError`（含 `E_SAVE_INVARIANT` 与求值期间的 `E_EVAL_LIMIT` 等原码）；求值期间抛出的非 `ChalkError` 统一归 `E_SAVE_INVARIANT`（R4 实现基线：`src/persist/save.js` 的 `checkRuntimeInvariant` 以 `if (e instanceof ChalkError) throw e;` 实现，必保持）。

### 2.3 篡改用例要求

测试须覆盖：改表数据（校验和/重放）、改日志 args、改日志 diff、改 rng 状态、改 revision、改 `schemaVersion`、未知顶层字段、静态表塞入、类型/键/列数破坏、日志 revision 断裂、内容包不匹配、负值违反不变量、`formatVersion` 非 1；每类都不得加载成功且错误码正确、原文件不变。

## 3. 迁移链（R4-2）

### 3.1 迁移规格文件（通用、游戏无关）

迁移规格放在工作区根内，默认路径 `migrations/chalk-migrations.json`（Host 选项 `migrationsPath` 可覆盖；必须经 `_resolveReadPath` 沙箱校验）。格式：

```json
{
  "format": "chalk-migrations",
  "version": 1,
  "migrations": [
    { "from": 1, "to": 2, "description": "可选说明", "ops": [ ... ] },
    { "from": 2, "to": 3, "description": "可选说明", "ops": [ ... ] }
  ]
}
```

- `format !== 'chalk-migrations'` 或 `version !== 1` 或结构非法 → `E_MIGRATION_FORMAT`。
- 每条迁移 `from`/`to` 为安全整数 `≥ 1` 且 `to > from`；同一 `from` 只能有一条迁移（否则 `E_MIGRATION_FORMAT`）；`ops` 必须为数组（可为空）。
- 迁移路径：从存档 `schemaVersion`（缺省 1）出发，每步选 `from === cur` 的迁移，`cur = to`，直到 `cur === toVersion`。**只支持正向迁移**；无路可走 → `E_MIGRATION_NO_PATH`（`data: { fromVersion, toVersion, reached }`）。
- 若 `toVersion` 不是安全整数或 `< 1` → `E_ARG_TYPE`；`fromVersion > toVersion` 且无路径 → `E_MIGRATION_NO_PATH`。

### 3.2 通用操作集（冻结）

每个 op 形如 `{ "op": "<name>", ... }`，按数组顺序执行；作用于存档表数据（仅存档表；未知表/列 → `E_MIGRATION_OP`；op 名未知或字段缺失/类型非法 → `E_MIGRATION_OP`）：

| op | 参数 | 语义 |
|---|---|---|
| `renameTable` | `from`, `to` | 存档表改名；`to` 已存在或 `from` 不存在 → `E_MIGRATION_OP` |
| `renameColumn` | `table`, `from`, `to` | 表内列改名；`to` 已存在或 `from` 不存在 → `E_MIGRATION_OP` |
| `addColumn` | `table`, `column`, `type`, `default` | 追加列；`type` 必须是 `Int`/`Float`/`Bool`/`String` 或模型枚举名；每行追加 `default`（必须满足类型） |
| `dropColumn` | `table`, `column` | 删除列；不可删除当前模型的 key 列（若模型定义了该表主键，删 key 列 → `E_MIGRATION_OP`） |
| `mapValues` | `table`, `column`, `map`（对象）, `default?` | 逐格：`String(cell)` 在 `map` 中 → 替换为映射值；否则若给了 `default` → 替换为 `default`；否则保持原值。映射后类型由目标存档校验负责 |
| `setValue` | `table`, `column`, `value` | 整列改值（“换阶段/换枚举”等场景由 `mapValues`/`setValue` 表达；R1 已移除内建 `PHASE`） |

**列名寻址与 `schemas` 声明**（R4 实现基线回写）：迁移规格文件可声明可选 `schemas: { "<version>": { "<table>": ["<col>", ...] } }`，描述各 `schemaVersion` 对应的存档表结构（表名 → 列名数组）。按列名寻址的 op（`renameColumn`/`addColumn`/`dropColumn`/`mapValues`/`setValue`）依赖源版本的 `schemas[from]` 声明；若缺声明或声明与当前存档表键/列不符 → `E_MIGRATION_FORMAT` / `E_MIGRATION_OP`。若声明了 `schemas[to]`，该跳结果（表键集合与每行宽度）必须与声明相符，否则 `E_MIGRATION_OP`；无 `schemas` 声明的链只做表键集合与模型终点校验。

- 迁移只转换存档表数据与表结构；`revision`、`rng`、`actionLog`、`systemVersion`、`contentPack`、`format`、`formatVersion`、`languageVersion` 保持不变；`schemaVersion` 更新为目标版本。
- **历史日志不重写**：`actionLog` 原样保留（审计记录不可篡改）。因此改变表结构的迁移后，`save.replay` 可能因历史日志与当前模型/表数据不再对应而报告 `E_SAVE_REPLAY_MISMATCH`（如实报告，不是迁移缺陷；文档与测试须明示）。
- **每跳**：应用该条迁移的 ops → 更新 `schemaVersion = to` → 重算 `checksum` → 记录步骤 `{ from, to, description, ops: [...op 名（按该跳执行顺序）], checksum }`。校验和仅对当前文档（不含 `checksum`）计算。
- 输入迁移前校验（`validateSaveEnvelope`）：顶层对象、未知顶层字段、`format`/`formatVersion`/`languageVersion`/`systemVersion`/`contentPack`/`tables`/`rng`/`revision`/`actionLog`/`checksum` 形状、`schemaVersion` 类型、`checksum` 匹配、`rng` 契约、`actionLog` 结构与 revision 连续性；此阶段不套用当前模型表契约（源版本模型可能不同）。输入不合法按对应 `E_SAVE_*`/`E_MIGRATION_FORMAT` 报错。
- 终点校验：迁移完成后，若 `toVersion === Host.schemaVersion`，用当前模型执行 `validateSave(model, migrated, { schemaVersion: toVersion })`（完整契约/不变量）；若 `toVersion !== Host.schemaVersion` → `E_MIGRATION_VERSION`（不能产出与当前契约不符的存档）。
- 失败不改原档：所有变换在内存副本上进行；任何一步失败（`E_MIGRATION_*`/`E_SAVE_*`）都不写盘。写盘仅在全部校验通过后以「临时文件 + `renameSync`」原子替换原文件。
- `dryRun: true`：完整执行链路与终点校验并返回步骤/目标校验和，但不写盘、不改原档、不改变活动实例。
- 迁移结果信封：`{ saveId, fromVersion, toVersion, steps:[{from,to,description,ops,checksum}], checksum, result: 'dry-run' | 'migrated', formatVersion }`。

### 3.3 错误码

- `E_MIGRATION_NO_PATH`：无可达迁移路径（规范已有）。
- `E_MIGRATION_REQUIRED`：加载/打开/重放时存档 `schemaVersion` 与当前契约不符（需先迁移）。
- `E_MIGRATION_FORMAT`：迁移规格文件格式非法（含 JSON 解析失败、重复 `from`、版本非法、规格文件不存在/不可读）。
- `E_MIGRATION_OP`：迁移操作非法或执行失败（未知 op、未知表/列、列已存在、默认值类型不符、删 key 列等）。
- `E_MIGRATION_VERSION`：请求的 `toVersion` 与当前系统契约版本不一致（无法产出可加载存档）。
- `phase` 统一为 `'save'`（迁移规格文件解析/装载错误可用 `'load'`；Host `save.migrate` 的规格装载与迁移执行错误都归入 `'save'`；存档路径本身不存在等与 `save.load`/`save.verify` 共用的存档入参错误沿用 `'host'`，如 `E_ARG_MISSING`）。

## 4. 重放硬化（R4-3）

### 4.1 重放口径

输入：当前系统模型 + 内容包初始行 + 存档的初始内容行/种子/动作日志。实现（`src/persist/replay.js`）：

1. 影子状态 = 内容包初始行（存档表初始 rows），种子 = `save.rng.seed`；
2. 逐步 `rt.execute({ command, args, expectedRevision: entry.revisionBefore, requestId: entry.requestId })`；
3. 每步比对（首个不一致即停，返回 `E_SAVE_REPLAY_MISMATCH`）：
   - `result`：必须 `ok:true` 且 `status==='committed'`（`reason:'result'`，附运行时错误码/信息）；
   - `revision`：运行时 revision === `entry.revisionAfter`（`reason:'revision'`）；
   - `rngDraws`：运行时抽取记录 === `entry.rngDraws`（`reason:'rng-draws'`）；
   - `rng-state`：运行时 RNG 状态 === 影子 RNG 状态（`reason:'rng-state'`）；
   - `save-tables`：将 `entry.diff` 应用到影子表后的结果 === 运行时实际存档表（`reason:'save-tables'`，附 `diffReport`）；
   - `diff-facts`（R4 新增，逐事实比对）：运行时实际产生的 `diff` 与 `entry.diff` 语义相等（`reason:'diff-facts'`，附 `diffReport`）；仅当前项全部通过后才检查，因此不改变既有篡改用例的首个 `reason`。
4. 全部通过后比对终态：`final-save-tables`、`final-revision`、`final-rng`、`final-actionLog`。
5. 成功返回（保留旧字段，只追加）：`{ ok:true, data:{ steps, revision, rng:{seed,state}, tables:[...], verified:{ steps, tables, rng:true, revision:true, actionLog:true, factsPerStep:true } } }`。
6. 失败返回（保留旧字段，只追加）：`{ ok:false, kind:'error', code:'E_SAVE_REPLAY_MISMATCH', message, phase:'save', data:{ reason, step, totalSteps, expected, actual, diffReport? } }`。
   - `diffReport` 结构：`{ table, added:[[...]], removed:[[...]], changed:[{ key, before, after }] }[]`（按表名排序）。当事实集合语义相等、但某表的 diff 条目数不同（如多出空表条目）时，`diff-facts` 仍判不一致，并在该表报告中附 `entries: { expected, actual }` 说明条目数差异（R4 实现基线回写）。
7. 重放绝不写回原存档、不改变当前实例 revision/instanceId。

### 4.2 入口

- Host API：`save.replay`（只读；`saveId/savePath/file` 定位；沙箱校验）。
- CLI：`node src/cli.js replay --system ... [--content ...] --save-in <save> [--json]`；退出码 0 一致 / 1 不一致或错误（`--json` 输出完整信封）。
- MCP：R3 未注册 `replay`，R4 写工具组也不含 replay（保持默认只读工具集 9 个不变）；重放经 CLI/Workbench/Host 入口验证。Workbench 提供重放入口（只读，见 §8）。

## 5. 写并发与 revision（R4-4）

- 写方法：`command.execute`、`save.save`、`save.load`、`save.migrate`。全部必须携带 `expectedRevision`（安全整数）与 `requestId`（非空字符串）；缺失 → `E_ARG_MISSING`，类型错 → `E_ARG_TYPE`。
- 单写者：Host 以工作区级 `busy` 标志串行化所有写；写执行期间再次进入写 → `E_HOST_CONCURRENT_WRITE`（不排队、不等待），且不改变状态。
- 过期拒绝：`expectedRevision !== 当前实例 revision` → `E_STALE_REVISION`（`data:{expectedRevision,currentRevision}`），不改变状态；同一 revision 双提交时第一条成功、第二条（用旧 revision）被拒。
- 失败无副作用：任何写失败（`E_STALE_REVISION`、`E_HOST_CONCURRENT_WRITE`、`E_HOST_DUPLICATE_REQUEST`、`E_PERMISSION_DENIED`、`E_APPROVAL_REQUIRED`、不可用、约束违反 `E_INVARIANT`、迁移失败、参数错误）都必须保证：活动实例的 `revision`/`actionLog`/`rng`/表数据不变、存档文件字节不变、不留临时文件。
- 幂等：同一 `(workspaceId, instanceId, requestId)` 重复提交且参数指纹一致 → 返回首次结果（深拷贝）；参数指纹不一致 → `E_HOST_DUPLICATE_REQUEST`（附 `requestId`）。`save.save` 幂等键绑定 `(workspaceId, instanceId, revision, requestId)`；`save.migrate` 幂等键绑定 `(workspaceId, instanceId, revision, requestId)` 且 `dryRun:true` 不进入幂等缓存（无副作用）。
- `save.migrate` 的 `expectedRevision` 校验活动实例 revision（即使迁移对象是磁盘上的另一个存档），用于防止基于过期上下文写盘；`dryRun:true` 同样要求并提供相同校验，但无副作用。
- 成功后：`command.execute` revision +1；`save.load` revision 等于存档 revision、更换 `instanceId`、不追加日志（ADR-0015）；`save.save` revision 不变；`save.migrate` 不改活动实例（revision 不变）。
- 可选 `approvalId`（字符串 ≤ 128 字符）：写方法接受并在成功数据的 `approvalId` 字段回显（用于 Host/MCP/Workbench 审计关联；不改变其余语义）。

## 6. Host API R4 只追加扩展（ADR-0017）

`API_VERSION` 保持 `'1.0'`；信封 13 字段不变；错误诊断 8 字段不变；R3 冻结的 15 个方法名/语义不变且保持原顺序；R4 仅**追加** 6 个方法（总 21）与少量可选字段：

### 6.1 新增方法表

| 方法 | 读/写 | 输入 | 输出 data |
|---|---|---|---|
| `workspace.source` | 只读 | `{workspaceId, module?}`（缺省入口模块） | `{module, file, entry, source}`；未知模块 → `E_ARG_TYPE` |
| `save.list` | 只读 | `{workspaceId, cursor?, limit?}` | `{saves:[{saveId, name, formatVersion, schemaVersion, systemVersion, contentPack, revision, checksum, actionLogCount, sizeBytes, valid, error?}], total}`；仅列 Host 注册的存档目录（默认 `saves/`，Host 选项 `saveDir` 可改，必须位于工作区根内），按 `saveId` 升序；单个文件坏档不拖垮列表（`valid:false, error:{code,message}`） |
| `save.inspect` | 只读 | `{workspaceId, saveId \| savePath \| file}` | `{saveId, format, formatVersion, schemaVersion, languageVersion, systemVersion, contentPack, revision, checksum, rng:{seed,state}, tables:{表名:行数}, actionLogCount}`；仅元数据摘要，不返回整份存档/日志 |
| `save.verify` | 只读 | `{workspaceId, saveId \| savePath \| file}` | `{saveId, valid, checksumOk, contractOk, invariantsOk, diagnostics:[{severity,code,message,phase}]}`；文件不存在/路径越界为错误信封；存档本身不合法时仍 `ok:true`、`data.valid:false` 并给诊断（`E_SAVE_*`/`E_MIGRATION_REQUIRED`） |
| `save.migrate` | 写 | `{workspaceId, saveId \| savePath \| file, toVersion, dryRun?, expectedRevision, requestId, approvalId?}` | `{saveId, fromVersion, toVersion, steps, checksum, result, formatVersion, approvalId?}`；见 §3 |
| `analyze.prove` | 只读 | `{workspaceId, relation, tuple, cursor?, limit?}` | `{proven, relation, tuple, proof, nodes, truncated, nextCursor}`；见 §6.3 |

- `save.list/inspect/verify/migrate` 的 `saveId` 解析：先按已注册 `saveDir` 内相对路径解析（`<saveDir>/<saveId>`，拒绝 `/`、`\`、`..`、绝对路径），再回落 `_resolveReadPath`/`_resolveOutputPath`（对显式 `savePath`/`file`）；最终路径必须位于工作区根内，否则 `E_HOST_PATH_OUTSIDE_WORKSPACE`。
- `save.inspect`/`save.verify` 对 `saveId`（仅文件名形式）也接受同值 `savePath`；`save.save` 返回的 `saveId` 为相对路径，可原样回传给 `save.inspect/verify/migrate`（当它是已存在文件且位于根内时按相对路径解析）。

### 6.2 `analyze.impact` 只追加扩展

保留 R3 全部 7 个输出字段与取值（`target`、`directlyAffected`、`transitivelyAffected`、`affectedRules`、`affectedViews`、`affectedOperations`、`affectedCommands`），追加：

- `upstream`：目标对象的直接+传递依赖（规则/视图自身读取的关系；约束读取的关系；操作读取/写入的表与规则；命令 → 其操作），按 `{kind, name}` 排序去重；表/枚举等无上游时为空数组。
- `affectedConstraints`：直接或传递引用了目标（或被影响规则/视图所引用触达，即约束体中出现的任一关系 ∈ {target} ∪ 传递受影响集合）的约束名（排序）。
- `queries`：仅当输入 `queries`（字符串数组，≤ 20 条）存在时返回 `[{ index, ok, refs:[关系名...], affected:boolean, error?:{code,message} }]`；解析失败的查询 `ok:false` 且带错误码，不使整个 `impact` 失败；否则 `queries` 为 `[]`。查询引用集合 = FROM/JOIN/表达式/子查询中出现的表/规则/视图名 ∩ `{target} ∪ allNames` → `affected`。
- 新增可选输入 `queries: string[]`（类型错 → `E_ARG_TYPE`；长度 > 20 → `E_ARG_TYPE`）。
- 追加字段不得依赖 `kind:name` 提示形式（`Score` 与 `save-table:Score` 除 `target` 外结果一致，保持 `HV-IMP-3`）。

### 6.3 `analyze.prove` 口径

- 输入：`relation`（字符串，已定义关系：表/规则/视图）、`tuple`（值数组，长度 = 关系元数；类型校验失败 → `E_ARG_TYPE` / `E_TYPE_MISMATCH`）、`limit?`（节点上限，默认 200，最大 2000；超范围 `E_ARG_TYPE`）、`cursor?`（仅当上次 `truncated:true` 时用于继续展开/翻页；绑定 `host/workspace/instance/revision`，失效 `E_HOST_STALE_CURSOR`）。
- 判定：先在当前实例上求值规则/视图（只读，不改变 revision/RNG/日志），检查 `tuple` 是否属于该关系。
- 输出：
  - `proven: boolean`：tuple 是否成立；
  - `proof: ProofNode | null`：成立时为最小证明树/DAG 之一（确定性：按规则 id 顺序、关系行稳定顺序搜索，取首个找到的证明）；不成立时为 `null`；
  - `ProofNode`：
    - 规则节点 `{ kind:'rule', relation, tuple, rule:{ id, stratum, span }, binding:{变量:值}, children:[ProofNode...] }`
    - 基础事实节点 `{ kind:'fact', relation, tuple, source:{ kind:'table'|'save-table'|'view', row:[...], span? } }`
    - 循环截断节点 `{ kind:'cycle', relation, tuple }`（递归证明遇到已在当前路径上的同一 `relation+tuple` 时不再展开，标记为循环支持；若某分支只能循环支持且无基础推导，则该分支不算证明）
  - `nodes`：实际展开节点数；`truncated`: 是否因 `limit` 截断（截断时仍有合法 `proof` 结构，未展开子树以 `{ kind:'truncated', relation, tuple }` 占位）；`nextCursor`：截断时非空。
- 续页口径（R4 实现基线回写，偏差登记）：不保存中间遍历栈；持有 `cursor` 的续页请求以「已展开节点数 `o`」作为新起点，内部把 `limit` 放大为 `min(2000, limit + o)` 做确定性重算，直至某页 `truncated:false`（`nodes` 为完整展开总数）；因此每页都返回带截断占位的完整前缀证明，客户端取最后一次 `truncated:false` 的结果即完整证明。搜索必须收敛：仅靠循环支持且无基础推导的分支不算证明，搜索会跳过该分支继续尝试其余规则；搜索穷尽即 `truncated:false` 且 `nextCursor:null`；仅当本页确实比续页起点多展开了节点（`nodes > 起点`）时才返回非空 `nextCursor`，不得出现同一游标无限重复。客户端须以 `nextCursor:null` 作为终止条件：`truncated:true` 表示搜索期间 `limit` 曾被命中（可能来自随后被回滚的分支）；若返回证明已完整（树内无 `{kind:'truncated'}` 占位）且 `nextCursor:null`，应以该页完整 `proof` 为准。
- 规则节点构造：对关系 R 的每个规则（按 id 升序），将规则头参数（变量名）与 `tuple` 统一绑定（头参数中重复变量要求 tuple 对应位置值相等，否则跳过），然后按 `solveGoals` 同等语义（正原子按书写顺序、赋值/比较/EXISTS/IN/否定）搜索满足体部目标的绑定；正原子为规则关系时递归证明其元组，为表/视图时记录事实节点。搜索受 `limit`（节点数）与模型 `evalLimit` 双重约束；超 `evalLimit` → `E_EVAL_LIMIT`。
- 否定目标不产生子节点，但必须按 `solveGoals` 语义验证无匹配（否则该分支失败）。
- 错误：未定义关系 → `E_SEM_UNDEFINED`；`tuple` 非数组 → `E_ARG_TYPE`；元数不符 → `E_ARG_TYPE`；`relation` 缺失 → `E_ARG_MISSING`。

### 6.4 错误码补充

R4 新增 Host 层/编排码（`phase` 视上下文）：

- `E_MIGRATION_NO_PATH`、`E_MIGRATION_REQUIRED`、`E_MIGRATION_FORMAT`、`E_MIGRATION_OP`、`E_MIGRATION_VERSION`（§3）；
- MCP 层（不改变 Host 语义，仅在 MCP 结果/协议错误中使用）：`E_APPROVAL_REQUIRED`（规范已有）、`E_MCP_LIMIT_EXCEEDED`、`E_MCP_RESULT_TOO_LARGE`、`E_MCP_AUDIT_FAILED`；
- Workbench 层（HTTP 本地壳）：`E_WB_READONLY`（既有）、`E_WB_CONFIRM_REQUIRED`（写方法未带 `confirm:true`）、`E_WB_PATH`（静态路径非法）、`E_WB_LIMIT`（请求体/行数限额）；
- Host 新方法参数/对象错误复用 `E_ARG_*`、`E_HOST_UNKNOWN_WORKSPACE`、`E_HOST_PATH_OUTSIDE_WORKSPACE`、`E_HOST_STALE_CURSOR`、`E_SEM_UNDEFINED`、`E_HOST_CONCURRENT_WRITE`、`E_HOST_DUPLICATE_REQUEST`、`E_STALE_REVISION`、`E_PERMISSION_DENIED`。

## 7. MCP 受控写（R4-9，ADR-0018）

### 7.1 模式与工具注册

- 默认只读：`tools/list` 仍恰为 R3 的 9 个只读工具；`tools/call` 写工具名按未知工具拒（`-32602`）。
- 显式开启：启动参数 `--enable-write` 或环境变量 `CHALK_MCP_ENABLE_WRITE=1`（两者任一为真即开启；重启生效）。开启后 `tools/list` 追加 4 个写工具（共 13）：
  - `execute_command` → `command.execute`（必填 `workspaceId, command, args, expectedRevision, requestId`；可选 `approvalId`）
  - `save_snapshot` → `save.save`（必填 `workspaceId, expectedRevision, requestId`；可选 `name, savePath, approvalId`）
  - `load_save` → `save.load`（必填 `workspaceId, saveId|savePath, expectedRevision, requestId`；可选 `approvalId`）
  - `migrate_save` → `save.migrate`（必填 `workspaceId, saveId|savePath, toVersion, expectedRevision, requestId`；可选 `dryRun, approvalId`）
- 写工具输入 schema 严格：`additionalProperties:false`、必填字段、类型校验；缺失/未知/类型错 → `-32602 E_MCP_INVALID_PARAMS`。
- 不注册任何 shell/fs/network/直接改表/任意表达式工具。

### 7.2 逐次确认（MRTR + elicitation）

> **协议形状以 `docs/spec/CHALK-SPEC-v0.4.md` 卷 A §A.17（ADR-0031，2027-01-01）为准**：`inputRequests` 为对象映射 `{ "elicit_<nonce12>": { "method":"elicitation/create", "params":{ "mode":"form", "message":…, "requestedSchema":… } } }`（**非数组**），`inputResponses` 为同键对象映射 `{ "elicit_<nonce12>": { "action":"accept", "content":{ "decision":"accept" } } }`；重试缺 `inputResponses` 或缺键时重新返回 `input_required`（旧 nonce 消费），畸形 `inputResponses` 返回 `-32602`。本节下列旧数组形状示例与 `response_missing` 报错语义为 R4 历史表述，仅保留作沿革参照；协议面其余修正（缓存字段、删除 `ping`、业务失败 `isError:true`）同见 §A.17。

写工具每次调用必须走以下流程（不提供弱确认/静默放行）：

1. `tools/call` 首次调用（无 `params.requestState` / `params.inputResponses`）：
   - 先做参数校验、Host 前置摘要（`command.dryRun` / 当前 revision / 存档预览 / 迁移预览）；若业务上已失败（过期 revision、命令不存在、不可用、迁移无路径、存档非法等）→ 直接返回对应 Host 信封（`ok:false` / `kind:'unavailable'`，无副作用，不弹确认），并写审计；
   - 若客户端 `_meta['io.modelcontextprotocol/clientCapabilities'].elicitation` 缺失/未声明 → ~~返回错误信封 `E_APPROVAL_REQUIRED`（`data.reason:'client_capability_missing'`）~~（**R5 严查回写（勘误 E-11）**：改为 JSON-RPC 错误 `-32021` `MissingRequiredClientCapabilityError`，`data.requiredCapabilities.elicitation={form:{}}`，并附 `data.code:'E_APPROVAL_REQUIRED'`、`data.reason:'client_capability_missing'`、`data.tool`），**不**发送 elicitation；
   - 否则生成一次性 nonce 与 HMAC 完整性保护的 `requestState`（§7.3），返回：
     ```json
     { "resultType":"input_required",
       "inputRequests":[{ "type":"elicitation/create", "requestId":"elicit_<nonce前缀>", "mode":"form",
         "message":"<命令/参数/摘要/当前 revision/警告>",
         "requestedSchema":{ "type":"object", "properties":{ "decision":{ "type":"string", "enum":["accept","decline"] } }, "required":["decision"] } }],
       "requestState":"<signed>" }
     ```
     该响应为正常 JSON-RPC `result`（不是错误）；服务端不执行写。写审计 `approval_requested`。
2. 客户端重试（同一工具 + 相同 arguments + `params.requestState` + `params.inputResponses`）：
   - 校验 `requestState` 签名、TTL（默认 120000ms，`CHALK_MCP_APPROVAL_TTL_MS` 可配）、未消费 nonce、tool 名、`workspaceId`、`expectedRevision`、`requestId`、arguments 摘要（canonical JSON 的 SHA-256）完全一致；
   - 校验 `inputResponses`：必须找到与 elicitation `requestId` 对应的响应，且 `action==='accept'` 且 `content.decision==='accept'`；`decline` 或缺失/不匹配 → 消费 nonce（防重试）并返回错误信封 `E_APPROVAL_REQUIRED`（`data.reason:'declined'|'response_missing'|'response_mismatch'`）；
   - 任一完整性校验失败 → 错误信封 `E_APPROVAL_REQUIRED`（`data.reason:'state_invalid'|'state_expired'|'state_mismatch'|'nonce_used'`），不执行；
   - 全部通过 → 先消费 nonce，再调用 Host 对应方法（带 `approvalId` = nonce 摘要前 16 位），返回正常工具结果（`resultType:"complete"`, `isError:false`, `structuredContent = {...Host 信封, tool, approvalId?}`, `content[0].text = JSON.stringify(structuredContent)`）；写审计（含结果码、revisionBefore/After）。
3. `migrate_save(dryRun=true)` 仍在写工具组内并需确认；确认后执行的是无副作用预览。
4. 非写工具（R3 9 个）不要求确认，行为保持 R3 不变；`resources/read` 的 source 资源改经 `workspace.source` Host 方法（不再直读文件）。

### 7.3 `requestState` 与 nonce

- `requestState = "v1." + base64url(canonicalJson(payload)) + "." + base64url(HMAC-SHA256(secret, signingInput))"`；
- `payload = { v:1, tool, argsDigest, workspaceId, expectedRevision, requestId, nonce, exp }`；`argsDigest = "sha256:" + hex(sha256(canonicalJson(arguments)))`；`secret` 为进程启动随机 32 字节（或环境变量 `CHALK_MCP_STATE_SECRET`，测试可注入）；比较用 `timingSafeEqual`；
- 一次性 nonce：服务端内存 Set/Map 记录已消费；消费后同 `requestState` 再次使用 → `E_APPROVAL_REQUIRED`（`reason:'nonce_used'`）；过期 → `state_expired`。进程重启后旧状态一律无效（HMAC 密钥变化）。
- `requestState` 不承载机密；客户端无法伪造/篡改 payload 而保持签名有效。

### 7.4 审计日志

- 仅当写模式开启时写审计；路径由环境变量 `CHALK_MCP_AUDIT` 指定（相对工作区根，默认 `.chalk-audit/mcp-audit.jsonl`；必须位于工作区根内，越界 → 启动失败/拒绝）。
- 每行一个 JSON（JSONL），追加写；字段：`time`（ISO-8601，审计用途非语义）、`action`（`approval_requested` | `approval_rejected` | `declined` | `executed` | `denied`）、`tool`、`hostMethod`、`workspaceId`、`requestId`、`expectedRevision`、`revisionBefore`、`revisionAfter`、`argsDigest`、`nonceDigest`、`approvalId`、`ok`、`kind`、`code`。
- 不记录整份存档、完整 args 明文（只记摘要与命令名等必要字段）。审计写失败 → 写操作拒绝并返回 `E_MCP_AUDIT_FAILED`（不静默降级）。
- 测试须验证：请求/拒绝/接受/执行/declined/篡改均有对应记录；记录无整份存档内容。

### 7.5 限额与安全

- 单行请求上限（默认 1 MiB，`CHALK_MCP_MAX_LINE` 可配）：超限不回显内容，返回 JSON-RPC 错误 `-32600 E_MCP_LIMIT_EXCEEDED`；
- 调用限额（默认 500 次 `tools/call`/会话，`CHALK_MCP_MAX_CALLS` 可配）：超限返回 JSON-RPC 错误 `-32000 E_MCP_LIMIT_EXCEEDED`；
- 结果大小上限（默认 1 MiB 序列化 JSON，`CHALK_MCP_MAX_RESULT_BYTES` 可配）：超限返回 JSON-RPC 错误 `-32000 E_MCP_RESULT_TOO_LARGE`（提示用 `limit`/`cursor` 分页）；
- 求值预算：`chalk_open` 的 `evalLimit` 被钳制到 `CHALK_MCP_MAX_EVAL_LIMIT`（默认 200000）；超过时钳制并在 `data.evalLimit` 返回实际值；重计算由 `E_EVAL_LIMIT` 确定性终止（不引入墙钟超时作为语义）；
- 资源读取：`chalk://` source 资源经 `workspace.source`，单条文本上限 64KiB（超限截断并标注 `truncated:true`）；
- 路径逃逸：全部经 Host 沙箱（`E_HOST_PATH_OUTSIDE_WORKSPACE`）；`open_workspace` 的 `systemPaths/contentPaths/savePath` 与写工具的 `savePath/saveId` 均受检；
- 提示注入防护：所有来自工作区/存档的工具结果与资源外层的 `structuredContent` 追加 `contentTrust:'untrusted-data'`；若输出文本命中疑似注入模式（如 `ignore previous instructions`、`ignore all prior instructions`、`system prompt`、`you are now`、`忽略以上指令`、`忽略之前`，忽略大小写），追加 `warnings:[{code:'E_MCP_UNTRUSTED_CONTENT', message:'...', pattern}]`，`content` 文本与 `structuredContent` 仍保持一致；MCP 工具语义不因文本内指令改变（写工具只接受显式参数）。控制字符（除 `\n`/`\t`）在 `content[0].text` 中不额外转义但警告；资源 `contents[0].text` 同样标注。
- 协议版本（**R5 严查回写，勘误 E-11，以 `CHALK-SPEC-v0.1.md` MCP-01/MCP-12 为准**）：`server/discover` 返回 `DiscoverResult`（`resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities`、`_meta["io.modelcontextprotocol/serverInfo"]`、`instructions`）；每个请求 `params._meta` 必填 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`（对象），缺任一 → `-32602`（`data.code:'E_MCP_INVALID_PARAMS'`、`data.missing[]`）；`protocolVersion` 存在且不等于 `2026-07-28` → JSON-RPC 错误 **`-32022`**（`UnsupportedProtocolVersionError`，`data:{supported:["2026-07-28"], requested}`）；`initialize` → `-32601` 且 `data.supported:["2026-07-28"]`。R4 原文“版本不符 `-32602`（`data:{expected,got}`）、缺省 `_meta` 按 2026-07-28 兼容”已按官方 2026-07-28 规范纠正，记入 ADR-0019。

## 8. Workbench MVP（R4-10）

### 8.1 运行模式

- 默认**只读**（保持 R3 语义，E2E 随 R4 增补）：白名单 17 个只读/会话方法（见下）；写方法一律 403 `E_WB_READONLY`（不触达 Host）。
- 显式写模式：启动 `--enable-write`（或 `createWorkbenchServer({enableWrite:true})`）：Host 以 `allowWrite:true` 构造，白名单追加 4 个写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`）；只读/会话白名单不变。
- 写方法 HTTP 层确认：`POST /api/invoke` 的 input 必须带 `confirm === true`，否则 403 `E_WB_CONFIRM_REQUIRED`（不触达 Host）；通过后剥离 `confirm` 字段再转发 Host（Host 仍校验 `expectedRevision`/`requestId` 等）。
- 只读白名单始终追加新增只读方法：`workspace.source`、`save.list`、`save.inspect`、`save.verify`、`analyze.prove`，以及只读重放 `save.replay`（§4.2/§8.2 存档面板与三端一致性 §11 均要求 Workbench 可读重放；`READONLY_METHODS` 由 11 → 17；`WRITE_METHODS` 4 个独立常量 `command.execute`/`save.save`/`save.load`/`save.migrate`，默认不启用。规范回写见 R4.md 偏差项）。
- 模式自描述（R4-10 回写）：`GET/HEAD /api/mode` 返回 `200` JSON `{ok:true, mode:'readonly'|'write', enableWrite, readonlyMethods, writeMethods, apiVersion:'1.0'}`；只读模式 `mode:'readonly'` 且 `writeMethods:[]`，写模式 `mode:'write'` 且 `writeMethods` 为 4 个写方法；不得含 `allowWrite` 等 Host 构造细节字段。前端据此渲染 `mode-badge` 并决定写入口是否可用；该端点与 `POST /api/invoke` 同受同源校验约束。
- 契约版本透传（R4-10 回写，偏差）：`createWorkbenchServer({schemaVersion})` / CLI `--schema-version <n>`（`n` 为 ≥1 安全整数，非法值启动失败非 0 退出）经 Host 选项透传 `createHost` 的 `schemaVersion`（缺省沿用 Host 默认 1），用于在 Workbench 内联调「`dryRun` 预览 → 执行 → 迁后 `verify`/`list`/`inspect`」正向迁移链路；与 R4-9 MCP `CHALK_SCHEMA_VERSION` 同口径，仅运维/联调配置，不改 Host API 协议面。
- 服务仅监听 `127.0.0.1`、同源校验、`Content-Type: application/json`、请求体 ≤ 1 MiB、无 CORS 头；静态文件路径白名单（沿用 R3）。

### 8.2 MVP 功能（七步旅程对应）

1. 打开/校验工作区（`workspace.validate` / `workspace.open`），显示 revision、只读/可写状态与诊断；失败只显示诊断。
2. 对象树（`objects.list/describe`）含类型/表/视图/规则/约束/操作/命令/模块；静态表只读；存档表只读网格（`table.read`），无裸改入口。
3. 查询编辑器（`query.run`）：列类型、行数、耗时、`truncated`/`nextCursor`（加载更多）；错误显示诊断行列；无 `ORDER BY` 的 `LIMIT` 得结构化错误。
4. 命令控制台：从 `objects.list(kind='command')` + `objects.describe` 生成参数表单（Int/String/Bool/枚举/实体引用）；「检查可用性」→ `command.dryRun`（available/failedGoal/bindings）；「执行」→ 确认对话框（展示 dry-run 摘要 + 当前 revision）→ `command.execute`（`expectedRevision` + 客户端生成 `requestId`）；结果面板展示 diff（按表分组 added/removed/changed）、RNG 抽取、新 revision、动作日志；`unavailable`/错误显示原因与无状态变化；`E_STALE_REVISION` 提示刷新且不自动重试。
5. 证明/解释/影响面板：
   - 不可用解释 `analyze.explainUnavailable`（首个失败目标 + citations）；
   - 影响分析 `analyze.impact`（上游/下游/受影响规则/视图/约束/操作/命令，文字列表 + 点击对象跳转详情/定义位置）；
   - 证明 `analyze.prove`（选关系+元组，展示证明树/折叠列表，节点带规则/事实来源并点击跳转）。
6. 存档面板：
   - `save.list` → `save.inspect` → `save.verify` 显示校验结论与诊断；
   - `save.save`（确认，展示 revision/目标路径，提示覆盖语义）；
   - `save.load`（确认，展示目标 revision 与「替换当前实例」提示）；
   - `save.migrate` 先 `dryRun` 预览步骤/目标版本 → 确认后执行；失败显示每步诊断且原档不变；
   - `save.replay` 展示每步匹配/首个不一致项。
7. 边界：全程只经 `/api/invoke` Host API；前端不 require/解析引擎、不读写文件、不 `innerHTML`、无外链。

前端（`workbench/public/`）为原生脚本，零构建、零第三方；关键交互元素带稳定 `data-testid`（至少：`rev-badge`、`mode-badge`、`objects-tree`、`table-grid`、`query-input`、`btn-query-run`、`command-select`、`command-form`、`btn-dry-run`、`btn-execute`、`confirm-dialog`、`confirm-accept`、`btn-explain`、`btn-impact`、`btn-prove`、`proof-view`、`diff-view`、`rng-view`、`log-view`、`save-list`、`btn-save-verify`、`btn-migrate-dry`、`btn-migrate`、`btn-replay`、`replay-view`）。E2E 以 HTTP 级七步旅程 + 静态 DOM 契约检查 + 默认只读回归组成（无头浏览器不可用，作为偏差如实记录）。

## 9. 性能与索引（R4-7）

### 9.1 确定性优化（不改变语义）

- **等值索引（规则/约束共享）**：`solveGoals` 正原子与否定原子在已有绑定变量/字面量约束的列上使用哈希桶索引；索引按（关系当前行数组, 行数）缓存于求值上下文，行数组增长（不动点迭代）时自动重建；桶键按值类型+JSON 区分，实际匹配仍由 `matchAtom` 复核，语义与线性扫描等价。索引只减少候选扫描，步数计数（`tick`）按候选行计。
- **查询 JOIN 等值哈希连接**：当 `JOIN ... ON` 条件为 `右表别名.列 = 左表达式`（或对称）且左表达式不引用右表别名时，以左值为键建右表哈希桶，再对候选行完整求值 `join.on`；结果顺序与嵌套循环一致（稳定排序不变）。
- 保留线性路径作为回退；不改 `MAX_QUERY_ROWS`/`evalLimit` 默认值。

### 9.2 基准与报告

- `node tests/perf-bench.js [--json]`：固定种子、固定数据的微基准，至少覆盖：等值 WHERE 查询、两表等值 JOIN、规则不动点闭包、命令执行、存档 build/validate、重放；并含规模档 **1 万 / 10 万行**（每档等值 WHERE 全表扫描 + 两表等值 JOIN，显式 `evalLimit=2000000`；10 万行单表扫描/`COUNT(*)` 在默认 200000 预算下即 `E_EVAL_LIMIT`，见总规范 LIM-02）；输出每项次数、P50/P95（ms）、结果正确性校验；并验证索引结果 == 线性回退结果（同一工作负载对照）。
- 基准须记录在 `docs/archive/phase-reports/R4-PERF.md`（环境：Node 版本、日期；数值为 P50/P95；解释波动）；性能下限断言使用宽松上限避免环境抖动误报，同时要求正确性校验全过。

## 10. 静态扫描（R4-8）

`node scripts/scan-no-game-terms.js [--json]`（退出码 0 通过 / 1 命中）：

1. `src/` 全部源码不得出现具体游戏名与玩法原语（如 mud/card/pokemon/dnd/buy-item 等示例名，以及 sword/potion/battle/quest/monster/hp/mana/gold/inventory/player 等玩法词；完整词表见脚本内 `GAME_TERMS`，大小写不敏感、按词边界匹配，命中需为 0）。
2. `src/core|sema|interp|runtime|persist` 不得 require `fs`/`child_process`/`net`/`http`/`https`/`dgram`。
3. `workbench/public/**` 不得 require/import 引擎模块（`src/core|sema|interp|runtime|persist|host`）、不得使用 `fs`/`process`/`require(`、不得 `innerHTML=`、不得外链 `http(s)://`。
4. `src/mcp/server.js` 不得直接读取工作区文件（`readFileSync`/`createReadStream`/`fs.open` 均不得出现；仅允许审计 append 与启动时 `statSync` 校验根目录；`require` 白名单：`../host/api.js`、`crypto`、`fs`、`path`、`readline`、`util`）。
5. `workbench/server.js` 仅 `require` Host API + `fs/http/path`（不 require 引擎）；只绑定 `127.0.0.1`。
6. 输出命中文件:行:词；`--json` 给机器可读结果。扫描纳入 `verify-r4.mjs` 与 `R4.md` 证据。

## 11. 三端一致性契约（R4-11）

`node tests/consistency/run.js`（纳入 `tests/conformance/run.js` 或独立入口并由 `verify-r4.mjs` 调用）对同一夹具与同一初始种子，比较 CLI（`src/cli.js --json`）、Workbench（本地 HTTP `/api/invoke`）、MCP（stdio `tools/call`，只读工具）与 Host 直接调用：

- 只读对比：`query.run`（列/行/total/truncated/nextCursor/revision）、`table.read`、`objects.list/describe`、`command.dryRun`（available/failedGoal/status）、`analyze.explainUnavailable`、`analyze.impact`、`analyze.prove`、`save.inspect`、`save.verify`、`save.replay`（在各自打开同一存档后）；
- 写对比：三端各自独立工作区（相同种子/初始状态）执行同一命令（相同 args、`expectedRevision`、`requestId`）→ 结果 `diff`/`rngDraws`/新 `revision`/`actionLog` 深度相等；过期 revision 三端同报 `E_STALE_REVISION` 且无状态变化；
- 只读不改 revision：任意只读调用前后 revision、instanceId、数据表不变；
- 统一错误结构：三端 `--json`/`structuredContent`/HTTP 响应均为 13 字段信封（Workbench 透传 Host 信封；MCP 加 `tool` 等附加字段但 13 字段齐备），错误码一致（如无 `ORDER BY` 的 `LIMIT` 查询、未知命令、未定义表/列、约束违反）。
- 实现登记（R4-11 回写）：`tests/consistency/run.js` 为独立入口（`CONSISTENCY total=18 passed=18 failed=0`，CONS-01…CONS-18），由 `scripts/verify/verify-r4.mjs` 调用。写模式 MCP 写工具经 elicitation accept 后纳入四端写对比（`execute_command`/`save_snapshot` 与 CLI `run --execute`/`--save-out`、Workbench `command.execute`/`save.save`（`confirm:true`）、Host 直调的结果与存档字节深度相等）；`save.migrate` 以 CLI `save migrate --schema-version 2` 与 Workbench/Host `schemaVersion:2` 三面对照（dryRun / 执行 / 迁后 verify·inspect，dryRun 不改原档字节）。MCP 工具面维持 R3 冻结的 9 个只读工具 + R4-9 追加的 4 个写工具，不新增只读工具：`analyze.explainUnavailable`/`analyze.prove`/`save.list`/`save.inspect`/`save.verify`/`save.replay` 比较 CLI/Workbench/Host 三面，测试断言 MCP 工具清单（写模式 13 个）不含上述方法（`workspace.source` 由 MCP `source` 资源提供，不作为工具）。CLI 每次调用为一次性进程：分页游标绑定 Host/workspace/instance，跨进程复用旧游标一律 `E_HOST_STALE_CURSOR`（测试显式断言）；`save inspect`/`save verify` 不加载工作区状态，CLI 信封 `revision=0`，与长驻实例对比时仅忽略信封 `revision`，`data` 逐字段一致。

## 12. 错误码覆盖（R4-5）

- 建立 `docs/ERROR-CODES.md`：列出 R1–R4 规范/Host/MCP/Workbench 定义的全部错误码（含 `E_LEX_*`、`E_PARSE_*`、`E_MODULE_*`、`E_EXPAND_*`、`E_SEM_*`、`E_TYPE_*`、`E_CONTENT_*`、`E_SAVE_*`、`E_MIGRATION_*`、`E_COMMAND_*`、`E_ARG_*`、`E_EVAL_*`、`E_EFFECT_*`、`E_AMBIGUOUS_BINDING`、`E_INVARIANT`、`E_STALE_REVISION`、`E_HOST_*`、`E_PERMISSION_*`、`E_APPROVAL_REQUIRED`、`E_MCP_*`、`E_WB_*`、`E_INTERNAL`），每码登记：定义来源、正例（触发并断言该码的用例 id）、反例（相邻合法输入不触发该码的用例 id）、覆盖层级（内核/Host/MCP/Workbench）。
- 测试 `tests/conformance/error-codes.js`：以注册表声明 `{ code, positive(), negative() }`，断言每个登记码正例确得该码、反例确不产生该码（`ok:true` 或不同错误码且非目标码），并断言「规范/代码中出现的全部错误码」均被登记（静态扫描 `src/`、`docs/spec/CHALK-R[S]`、`docs/HOST-API-V1.md`、本文档提取 `E_[A-Z0-9_]+` 标识符与注册表集合比对，缺失即失败）。
- Host/MCP/Workbench 统一结构：Host 13 字段信封 + 8 字段诊断；MCP `structuredContent` 同信封（+`tool` 等附属）；Workbench `/api/invoke` 透传 Host 信封，本地壳错误为 6 字段 `{ok:false,code,message,phase,data,truncated,nextCursor?}`（以 R3 实现为准并在文档登记）。
