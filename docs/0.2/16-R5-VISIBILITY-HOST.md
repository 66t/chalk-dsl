# 16 · R5 宿主层可见性（H1 读时过滤）设计书

- 状态：**R5-1 已实现并收口（2026-12-31）**；对应路线图 [10 §7 RM-51](10-ROADMAP.md)、决策 [11 DEC-07 / DEC-19](11-DECISIONS.md)、ADR [0027](../adr/0027-r5-visibility-host-read-filter.md)（**Accepted**）、08 架构影响 [RES-08-08 / Q8](08-ARCHITECTURE-IMPACT.md)
- 性质：**宿主层能力（Host API / CLI / MCP / Workbench）**；**0 新语义、0 新关键字、0 新错误码、0 新 Host API 方法、0 新信封字段**；语言版本 0.1 / 0.2 / 0.3 与产品版本口径不变（默认 0.1；产品版本仍记 0.2 内部发布；0.3 未对外发布）
- 实现：[`src/host/api.js`](../../src/host/api.js)（策略/视角/派生只读快照）、[`src/cli.js`](../../src/cli.js)、[`src/mcp/server.js`](../../src/mcp/server.js)、[`workbench/server.js`](../../workbench/server.js)
- 正式套件：[`tests-r5/`](../../tests-r5/README.md)（T-51-01…15）；证据：[`data/r5/`](data/r5/README.md)

## 1. 问题与目标（H1）

**问题**：0.1/0.2 语言层只有「表/视图/规则/操作/命令」结构，没有行级可见性概念；多玩家隐藏信息（手牌、暗牌）写入同一存档表后，任一读取出口都会返回全量行。08 EXP-08 的 `s7-hidden` 样本实测 3/3 返回全部 4 行（`(1,101)(1,102)(2,201)(2,202)`），泄露面覆盖 `table.read` / `query.run` / `analyze.prove` / `objects.describe` 与 `save.*` 出口，MCP 直接透传 Host。

**决策**（DEC-07 / DEC-19）：采纳 **H1——可见性归宿主层读时过滤**，覆盖全部只读出口；H2（语言可见性谓词）不选（触 AST/analyzer/prove/canonical，成本不清）；H3（仅约定）被多条绕过路径证伪，不可选。

**目标（RM-51 验收口径）**：

1. Host API 支持可见性策略与视角参数，并在读时按视角过滤**全部受约束只读出口**：`table.read`、`query.run`、`analyze.prove`、`objects.describe` + `save.inspect`、`save.verify`、`save.load`（共 7 个出口）；
2. CLI / MCP / Workbench 三端适配（固定视角，不可由调用方自选或绕过）；
3. `save.save` 写全量、`save.replay` 重放全量：**存档/重放永不裁剪**；
4. 信封 13 字段、分页/游标、幂等、错误码集合（104 个）与 21 个 Host 方法均不变；
5. 语言层（parser/analyzer/eval/runtime/prove/canonical/save）**零改动**——过滤只在 Host 构造的只读快照上生效。

## 2. 模型：策略（visibility）与视角（viewer）

### 2.1 策略对象 `visibility`

```json
{ "tables": { "Hand": "owner", "Deck": "holder" } }
```

- `tables`：`{ 表名: 归属列名 }`。对受约束表，行可见 ⇔ `row[归属列] === viewer`（`valuesEqual` 语义，严格类型+值相等；`owner` 为 Int 时视角 `1` 与字符 `"1"` 不等）。
- 受约束表可以是**静态表**（`staticTables`）或**存档表**（`saveTables`）；**规则、视图、操作、命令、类型等非表对象不能作为策略目标**——指向非表对象时校验期即报 `E_ARG_TYPE`（`可见性策略只能指向表（不能指向视图/规则）: X`）。
- 不存在的表（如拼写差异）在校验期**忽略**（不报错，也不会误拦截）；`tables` 为空对象、非对象、含未知顶层字段（仅允许 `tables`）、表名或列名非字符串 → `E_ARG_TYPE`（`phase:'host'`）。
  > **2027-01-01 修订（P0-2）**：上行「不存在的表忽略」已废止，改为未知表名 → `E_ARG_TYPE`（`可见性策略表不存在: <表名>`，fail-closed，成员与裁判视角一致）；策略文件路径同时纳入 `rootDir` 越界校验（越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE`）。现行口径见 [CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) 卷 A A.5 第 6 条与 [HOST-API-V1.md](../HOST-API-V1.md) §3.5。
- 表存在但归属列不存在：构造策略后**任意**带视角的受约束访问（包括裁判视角 `"*"`）在解析策略时即报 `E_ARG_TYPE`（`可见性策略列不存在: X.Y`）——fail-closed，避免“列名写错等于不设防”。
- 未配置 `visibility`（缺省 / `null`）＝无可见性约束：行为与 R4 完全一致（传 `viewer` 反而报 `E_ARG_TYPE`，不静默忽略）。

### 2.2 视角 `viewer`

- 标量：`string`（非空）、`number`（有限）、`boolean`；`"*"` 为**裁判视角**（全见，零拷贝直接使用真实 runtime）。
- 其他类型（`null`、对象、数组、空串、`NaN`/`Infinity` 等）→ `E_ARG_TYPE`。
- **配置策略后，受约束读出口必须带视角**（逐调用 `input.viewer` 或宿主构造选项 `viewer`），两者皆无 → `E_ARG_MISSING`（`phase:'host'`，消息含“已配置可见性策略（visibility），缺少 viewer（"*" 表示裁判视角）”）。
- **宿主级固定视角**：`createHost({ visibility, viewer })` 把视角钉在 Host 上（CLI/MCP/Workbench 三端用此形态）。固定后所有受约束读出口自动使用该视角；若某调用仍传 `viewer` 且值与宿主不同 → `E_ARG_TYPE`（“宿主已固定视角（viewer），逐调用不可覆盖”）；同值允许。
- 未配置策略时，构造选项传 `viewer` 或逐调用传 `viewer` 均 `E_ARG_TYPE`（未配置策略（visibility），viewer 不可用）。

### 2.3 配置面

| 入口 | 策略 | 视角 | 说明 |
|---|---|---|---|
| Host 构造 | `createHost({ visibility })` | `createHost({ viewer })`（须与 visibility 同时给出） | 宿主级固定视角；逐调用 `viewer` 仅在未固定时可用于选择视角 |
| CLI | `--visibility <file>`（JSON，按 `--root` 解析） | `--viewer <v>`（必须与 `--visibility` 同时给出） | 缺一或文件非法 → 退出码 1，报 `E_ARG_TYPE` 口径消息；所有子命令经固定视角 Host 生效 |
| MCP | `CHALK_VISIBILITY`（JSON 路径，相对 `CHALK_ROOT`） | `CHALK_VIEWER`（必须同时设置） | 进程级固定视角；工具 schema 不暴露 `viewer`（模型不可自选/绕过，`additionalProperties:false` 拒绝 `-32602`）；缺一启动失败退出非 0 |
| Workbench | `createWorkbenchServer({ visibility })`（策略对象或相对 `root` 的路径）或 CLI `--visibility <file>` | `createWorkbenchServer({ viewer })` 或 CLI `--viewer <v>` | 同样必须成对给出；`/api/invoke` 透传 Host，逐请求带 `viewer` 覆盖被 Host 拒绝（`E_ARG_TYPE`，且不泄露数据） |

**viewer 值解析（三端相同）**：`"*"` → 裁判视角；可被 JSON 解析为 number / boolean / 非空 string 的文本 → 取解析值；否则按原文字符串。例如 `--viewer 1` 得数字 `1`，`--viewer true` 得布尔 `true`，`--viewer A` 得字符串 `"A"`，`--viewer '"1"'` 得字符串 `"1"`。

## 3. 读时过滤实现（派生只读快照）

`Host._readView(ws, viewer)`：

- `viewer === undefined` 或 `viewer === "*"` → 直接返回真实 `ws.runtime`（零拷贝、性能路径）；
- 否则新建一个只读 `Runtime`（以 `ws.model` 与工作区元数据构造，`rng.snapshot()` 同步），仅替换其 `staticTables` / `saveTables`：受约束表保留 `valuesEqual(row[归属列], viewer)` 的行副本，未受约束表原样复制行数组；随后 `table.read` / `query.run` 复用既有 `Runtime` 方法在快照上求值，`analyze.prove` 把快照的 `staticTables` / `saveTables` 传入既有 `proveTuple`。

要点：

- **语言层零改动**：parser/analyzer/eval/runtime/prove/canonical/save 均未改；过滤视图是既有 Runtime 的只读派生，不写入任何状态、不改 `revision`。
- **派生关系一致**：视图（如 `AllHands`）、规则（如 `Owned`）、JOIN、聚合、`COUNT(*)`、`table.read` 的 `filter`/`orderBy`/`columns`/分页全部在快照上求值，故派生结果自动只基于可见行（例如 viewer=1 的 `COUNT(*)` 只计数自己的 2 行）。
- **游标与分页**：游标仍绑定 `hostId + workspaceId + instanceId + revision + offset`；过滤不改变绑定与过期语义（写命令后旧游标仍 `E_HOST_STALE_CURSOR`，伪造/跨视角游标同样拒绝）。分页信封字段（`total`/`truncated`/`nextCursor`）按视角计算。
- **`analyze.prove` 元数据**：隐藏元组 `proven:false`、`proof:null`、`nodes:0`；回显的 `tuple` 是调用方自己传入的查询参数（既有 API 契约），证明载荷不含他人行值。
- **`objects.describe`**：元数据出口无行数据可裁剪，但统一纳入视角门槛（配置策略后缺视角 `E_ARG_MISSING`，视角间输出一致）；`objects.list`、`workspace.validate`、`workspace.open/list/close/source`、`command.dryRun/execute`、`analyze.explainUnavailable/impact`、`save.list/migrate/replay` 不要求视角（静态元数据/写路径/无行输出），其行为不变。

## 4. 出口矩阵（21 方法）

| # | 方法 | 配置策略后是否要求视角 | 过滤/可见性语义 |
|---|---|---|---|
| 1 | `workspace.validate` | 否 | 静态校验，无行数据 |
| 2 | `workspace.open` | 否 | 会话登记；运行时全量加载（视角只影响读出口） |
| 3 | `workspace.close` | 否 | — |
| 4 | `workspace.list` | 否 | 静态摘要 |
| 5 | `objects.list` | 否 | 静态元数据 |
| 6 | `objects.describe` | **是**（`E_ARG_MISSING`） | 元数据不因视角改写（无行值泄露面） |
| 7 | `table.read` | **是** | 快照按视角过滤（静态表 + 存档表）；`total/rows/rowCount` 按视角；受控表与未受控表混合时仅受控裁剪 |
| 8 | `query.run` | **是** | 查询在视角快照上求值（行/聚合/连接/视图/规则/静态表均只基于可见行） |
| 9 | `command.dryRun` | 否 | 绑定/可行性只读诊断，无行输出；写语义仍以全量运行时为准 |
| 10 | `command.execute` | 否 | 写路径，永不按视角改写；幂等指纹不含 viewer |
| 11 | `analyze.explainUnavailable` | 否 | 无行输出 |
| 12 | `analyze.impact` | 否 | 静态依赖关系 |
| 13 | `save.save` | 否（可选 `viewer` 仍校验） | **写出口永不裁剪**：存档始终含全量运行时（带 viewer 保存也写全量 4 行）；存档永不记录策略/视角 |
| 14 | `save.load` | **是** | 运行时全量加载（写语义完整）；返回 `summary.tables` 计数按视角过滤；幂等指纹**含 viewer**（同 `requestId` 换视角 → `E_HOST_DUPLICATE_REQUEST`） |
| 15 | `save.replay` | 否 | 重放全量存档，输出无行数据（`steps/revision/rng/tables` 为结构摘要），各视角一致 |
| 16 | `workspace.source` | 否 | 源码文本（非行数据） |
| 17 | `save.list` | 否 | 存档索引元数据 |
| 18 | `save.inspect` | **是** | `tables` 计数按视角过滤（其余元数据：`format/formatVersion/schemaVersion/languageVersion/systemVersion/contentPack/revision/checksum/rng/actionLogCount` 不变） |
| 19 | `save.verify` | **是** | 完整性在**完整存档**上判定（`valid/checksumOk/contractOk/invariantsOk` 与裁判视角一致）；非裁判视角把 `diagnostics[].message` 统一替换为“存档校验未通过（细节仅裁判视角可见）”，保留 `code`；裁判视角 `"*"` 返回原文 |
| 20 | `save.migrate` | 否 | 存档工具写路径，未纳入本项（校验不改原档契约不变） |
| 21 | `analyze.prove` | **是** | 证明在视角快照上求值：仅可见行可证；隐藏元组 `proven:false`、`proof:null`、`nodes:0` |

**受约束读出口共 7 个**：`table.read`、`query.run`、`analyze.prove`、`objects.describe`、`save.inspect`、`save.verify`、`save.load`。配置策略后其余 14 个方法不要求视角；未配置策略时所有方法保持 R4 行为。

### 4.1 错误口径（0 新错误码）

| 情形 | 错误码 | 说明 |
|---|---|---|
| 配置策略后受约束出口缺视角 | `E_ARG_MISSING` | 既有码；`phase:'host'` |
| 非法策略对象（非对象/未知字段/空 tables/非字符串表名列名） | `E_ARG_TYPE` | 构造 Host 或 `visibility` 选项时抛出 |
| 策略列不存在（成员与裁判视角均如此） | `E_ARG_TYPE` | fail-closed |
| 策略指向视图/规则等非表对象 | `E_ARG_TYPE` | 校验期报错 |
| 非法 `viewer` 标量 | `E_ARG_TYPE` | 逐调用与构造选项均校验 |
| 未配置策略却传 `viewer` | `E_ARG_TYPE` | 不静默忽略 |
| 宿主固定视角时逐调用传不同 `viewer` | `E_ARG_TYPE` | 消息为“宿主已固定视角（viewer），逐调用不可覆盖” |
| `save.load` 同 `requestId` 不同 `viewer` | `E_HOST_DUPLICATE_REQUEST` | 幂等指纹含 viewer；同视角同指纹仍幂等返回缓存信封 |
| 游标过期/伪造 | `E_HOST_STALE_CURSOR` | 语义不变 |

## 5. 三端适配落点

| 端 | 文件 | 适配 | 失败口径 |
|---|---|---|---|
| CLI | `src/cli.js` | `--visibility <file>` + `--viewer <v>`：按 `--root` 解析策略 JSON，构造固定视角 Host；所有子命令（`table` / `query` / `objects` / `prove` / `save` 等）自动生效 | 只给其一、文件不可读/非 JSON → 退出码 1，输出含 `E_ARG_TYPE` 或对应说明 |
| MCP | `src/mcp/server.js` | `CHALK_VISIBILITY`（相对 `CHALK_ROOT` 的 JSON 路径）+ `CHALK_VIEWER` 构造固定视角 Host；工具定义与 schema 不变（9 只读 + 4 写，`additionalProperties:false`，无 `viewer` 字段）；只读工具调用透传 Host | 缺一/成对不完整 → stderr 提示并退出非 0；策略非法 → `Host 初始化失败` 非 0；模型传 `viewer` 字段 → JSON-RPC `-32602` |
| Workbench | `workbench/server.js` | `createWorkbenchServer({ visibility, viewer })`（`visibility` 可为策略对象或相对 `root` 的路径）；CLI `--visibility <file>` + `--viewer <v>`；`/api/invoke` 原样透传 Host | 仅一者/路径非法 → reject（CLI 退出 2）；逐请求带不同 `viewer` → Host 返回 `E_ARG_TYPE` 拒绝且无数据泄露 |

**不变量**：三端都只经唯一 Host API，不在端层做行过滤（避免绕过 Host 的旁路）；固定视角（MCP/Workbench/CLI）使调用方无法自行选择视角。

## 6. 不变量与兼容性

1. **API 冻结面不变**：`API_VERSION === '1.0'`；`METHODS` 仍 21 个（前 15 个冻结 + R4 追加 6 个）；信封恰 13 字段；分页/游标/幂等规则不变。
2. **错误码不变**：`docs/ERROR-CODES.md` 仍 104 行（0 新码，全部复用既有码）。
3. **语言层不变**：0.1 / 0.2 / 0.3 冻结面零改动；默认语言版本仍 0.1；产品版本仍记 0.2 内部发布。
4. **只读不改状态**：读出口过滤不写运行时、不推进 `revision`；写命令（`command.execute`）语义与幂等指纹不变。
5. **存档/重放全量**：`save.save` 永写全量；`save.replay` 输出与视角无关；`save.load` 运行时全量（仅 summary 计数按视角）；`save.verify` 在完整存档上判定。
6. **未配置策略零影响**：不设 `visibility` 的 Host 与 R4 完全一致（0.1/0.2/0.3 既有套件全量通过）。

## 7. 测试互查（`tests-r5/` T-51-01…15）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-51-01/policy-validation | 策略/视角形状校验 | 非法策略与未配策略的 viewer 均 `E_ARG_TYPE`；未知列/指向视图 `E_ARG_TYPE`；不存在表忽略；合法标量接受 |
| T-51-02/fail-closed-gates | 门槛与固定视角 | 受约束 7 出口缺视角一律 `E_ARG_MISSING`（`phase:'host'`）；无策略行为不变；固定视角默认/同值/不同值/`"*"`/`'A'`/`0`/`true` 覆盖拒；非法 viewer 标量 |
| T-51-03/table-read | `table.read` | 存档表/静态表按归属列过滤；视图/规则派生同视角；裁判全量；分页/过滤/投影/信封不变；未知表 `E_SEM_UNDEFINED` |
| T-51-04/query-run | `query.run` | 视角快照上求值（行/聚合/连接/视图/规则/静态表）；缺视角 `E_ARG_MISSING`；查询错误码保持 |
| T-51-05/analyze-prove | `analyze.prove` | 隐藏元组不可证（`proof:null`/`nodes:0`）、可见可证、裁判全量；证明载荷不含他人行值 |
| T-51-06/objects-describe | `objects.describe` | 缺视角 `E_ARG_MISSING`；视角间元数据一致且不含行值；`objects.list`/`validate` 不要求视角 |
| T-51-07/save-save-full | `save.save` | 写出口不要求视角；带视角仍写全量；幂等重试与对象锁定/固定视角校验 |
| T-51-08/save-inspect-load | `save.inspect`/`save.load` | 计数按视角；运行时仍全量；load 幂等指纹含视角（跨视角 `E_HOST_DUPLICATE_REQUEST`） |
| T-51-09/save-verify-redact | `save.verify` | 完整存档判定；非裁判视角诊断消息脱敏且保留 code；裁判见原文；缺视角失败 |
| T-51-10/replay-full-archive | 写命令与重放 | 写后存档全量；重放输出各视角一致且无行数据；load 计数按视角 |
| T-51-11/cli-adapter | CLI 适配 | `--visibility`/`--viewer` 透传；缺一/坏 JSON 退出 1；默认无策略不变 |
| T-51-12/mcp-adapter | MCP 适配 | `CHALK_VISIBILITY`/`CHALK_VIEWER` 固定视角；9 工具 schema 不含 `viewer`；模型传 `viewer` 被 `-32602` 拒；缺一启动失败 |
| T-51-13/workbench-adapter | Workbench 适配 | `createWorkbenchServer` 选项与 CLI 旗标；`/api/invoke` 过滤；逐请求 viewer 覆盖被拒；配对校验 |
| T-51-14/invariants | 不变量 | 21 方法 / API 1.0 / 13 字段信封；只读不改 revision；写命令幂等；游标绑定与过期语义 |
| T-51-15/docs-evidence | 文档与证据同步 | 16/ADR-0027/HOST-API §3.5/MCP/Workbench/ROADMAP/DECISIONS/README/证据/104 错误码行 |

## 8. 风险、残余与后续

- **已知残余（如实）**：该方案是宿主读时过滤，不是密码学隔离——同一 Host 进程内若同时服务多个视角，须由调用方（CLI/MCP/Workbench 进程）固定单一视角；多视角并发服务不在本项范围。`save.migrate`（存档工具写路径）未纳入视角过滤；`workspace.source` 返回源码文本（非行数据）；`command.dryRun` 为绑定诊断，不返回行数据。
- **后续（不阻塞 R5-1）**：RM-52（J3 版本迁移工具）、RM-53/RM-54 仍按 11 决议与 10 §7 排期；MCP 第三方客户端联调（LIM-09）独立跟踪。
- 证据：[`docs/0.2/data/r5/rm51-summary.json`](data/r5/rm51-summary.json)（机器可读）、`rm51-suite.txt`（套件全量输出）、[`data/r5/README.md`](data/r5/README.md)。
