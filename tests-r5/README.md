# tests-r5 — CHALK R5 宿主层测试套件（可见性 H1 + H2 + J3 离线重标）

独立于 0.1 的 `tests/`、0.2 的 `tests-v0.2/` 与 0.3 的 `tests-v0.3/`（三者冻结/既有套件不动）；本目录由 **R5-1（RM-51）** 建立（T-51，H1 宿主层读时过滤，对应 [16 号设计书](../docs/0.2/16-R5-VISIBILITY-HOST.md) §7、[ADR-0027](../docs/adr/0027-r5-visibility-host-read-filter.md) 与 [11 DEC-19](../docs/0.2/11-DECISIONS.md)），并由 **R5-2（RM-55）** 扩展（T-52，H2 语言可见性谓词，0.4 edition，对应 [17 号设计书](../docs/0.2/17-R5-VISIBILITY-LANG.md) §7、[ADR-0028](../docs/adr/0028-r5-visibility-lang-predicate.md)、[CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md) 卷 A S-09 与 [11 DEC-24](../docs/0.2/11-DECISIONS.md)），并由 **R5-3（RM-52）** 扩展（T-53，J3 离线重标工具 `scripts/save-relabel.js`，对应 [18 号设计书](../docs/0.2/18-R5-SAVE-RELABEL.md) §5 与 [11 DEC-16](../docs/0.2/11-DECISIONS.md)）。

## 运行

```bash
node tests-r5/run.js            # 全量 T-51-01…15 + T-52-01…12 + T-53-01…07（34 用例）；退出码 0 = 全过；1 = 有失败
```

期望输出末行：`r5 SUITE suites=3 total=34 passed=34 failed=0 elapsedMs=…`。

0.1 套件仍由 `node scripts/run-all.js --with-verify` 跑（20/20）；0.2 套件仍由 `node tests-v0.2/run.js` 跑（78/78）；0.3 套件仍由 `node tests-v0.3/run.js` 跑（26/26，含 R4 后续 T-42 发布包 8 项）；三者不受本目录影响。

## 套件清单（T-51-01…15）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-51-01/policy-validation | 策略/视角形状校验 | 非法策略与未配策略的 viewer 均 `E_ARG_TYPE`（`phase:'host'`）；未知表/未知列/指向视图或规则 `E_ARG_TYPE`（fail-closed，P0-2）；策略文件越界 `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显内容（P0-1）；合法标量（string/number/boolean/`"*"`）接受 |
| T-51-02/fail-closed-gates | 门槛与固定视角 | 配置策略后 7 个受约束读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）缺视角一律 `E_ARG_MISSING` 且非 `E_INTERNAL`；未配策略行为不变；固定视角默认/同值/不同值/`"*"`/`'A'`/`0`/`true` 覆盖拒绝；非法 viewer 标量 |
| T-51-03/table-read | `table.read` | 存档表 `Hand` 与静态表 `Deck` 按归属列过滤；视图 `AllHands` 与规则 `Owned` 派生同视角；裁判全量；`filter`/`orderBy`/`columns`/分页/游标续页；13 字段信封；未知表 `E_SEM_UNDEFINED` |
| T-51-04/query-run | `query.run` | 查询在视角快照上求值：行、`COUNT(*)`、JOIN、视图/规则源、静态表计数均只基于可见行；裁判全量；缺视角 `E_ARG_MISSING`；查询错误码保持 |
| T-51-05/analyze-prove | `analyze.prove` | 隐藏元组 `proven:false`、`proof:null`、`nodes:0`；可见/视图/规则元组可证；裁判全量；证明载荷不含他人行值；缺视角 `E_ARG_MISSING`；元数/未定义关系错误语义不变 |
| T-51-06/objects-describe | `objects.describe` | 配策略后要求视角；输出不因视角改写且不含行值；`objects.list`/`workspace.validate` 不要求视角 |
| T-51-07/save-save-full | `save.save` | 写出口不要求视角；带视角仍写全量存档（不裁剪）；同 `requestId` 幂等信封相等；固定视角下传不同 viewer 被拒 |
| T-51-08/save-inspect-load | `save.inspect`/`save.load` | `tables` 计数按视角；`save.load` 运行时全量、summary 计数按视角；同视角幂等，换视角复用 `requestId` → `E_HOST_DUPLICATE_REQUEST` |
| T-51-09/save-verify-redact | `save.verify` | 完整性在完整存档上判定；篡改档在非裁判视角脱敏 `diagnostics[].message` 且保留 `code`；裁判视角保留原文；缺视角失败 |
| T-51-10/replay-full-archive | 写命令与重放 | `command.execute` 写后存档仍全量；`save.replay` 输出无行数据且各视角一致；`save.load` 后按视角读取 |
| T-51-11/cli-adapter | CLI 适配 | `--visibility`/`--viewer` 透传 Host 固定视角（query/table/objects/prove/save inspect）；缺 `--viewer`/缺 `--visibility`/非法策略/坏 JSON 均退出 1；策略文件越界 `E_HOST_PATH_OUTSIDE_WORKSPACE`、未知表名 `E_ARG_TYPE` fail-closed 且不回显内容；默认无参数行为不变 |
| T-51-12/mcp-adapter | MCP 适配 | `CHALK_VISIBILITY`/`CHALK_VIEWER` 进程级固定视角；`chalk_read_table`/`chalk_query` 过滤；`tools/list` 9 工具且 schema 无 `viewer`；模型传 `viewer` 被 `-32602` 拒；缺一启动失败非 0；策略文件越界启动失败带 `E_HOST_PATH_OUTSIDE_WORKSPACE` |
| T-51-13/workbench-adapter | Workbench 适配 | `createWorkbenchServer({ visibility, viewer })` 与 CLI 旗标；`/api/invoke` 读出口过滤；逐请求 `viewer` 覆盖被 Host 拒（`E_ARG_TYPE`）；参数配对校验 |
| T-51-14/invariants | 不变量 | `API_VERSION === '1.0'`、`METHODS.length === 21`、成功/错误信封恰 13 字段；只读不改 revision；写命令幂等不变；视角过滤不改变游标绑定与过期语义（旧游标/非法游标 → `E_HOST_STALE_CURSOR`） |
| T-51-15/docs-evidence | 文档与证据同步 | 16 号设计书/ADR-0027/HOST-API §3.5/MCP/Workbench/ROADMAP/DECISIONS/README/证据在位；错误码表仍 104 行；ADR 索引登记 0027 Accepted |

## 套件清单（T-52-01…12，R5-2 / 0.4 edition）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-52-01/edition-meta | 0.4 edition 元信息 | `lang.list()` 含 `0.4`；`is02/is03/is04` 真值表；0.1–0.3 元信息不变；未知版本拒绝；打开 0.4 样本 `languageVersion === "0.4"` |
| T-52-02/syntax-gates | `VISIBLE WHEN` 语法门控 | 0.4 通过；0.1/0.2/0.3 拒绝 `E_PARSE_EXPECTED`（消息提示需要 0.4）；`TEMPLATE` 体内 `E_PARSE_UNEXPECTED`；重复 `E_SEM_DUPLICATE`；0.4 ⊇ 0.3 样本可跑 |
| T-52-03/predicate-semantics | 谓词语义校验 | 非 Bool `E_TYPE_MISMATCH`；未知列/表限定列/谓词外 `VIEWER` `E_SEM_UNDEFINED`；子查询 `E_SEM_SUBQUERY`；`RANDOM` `E_RANDOM_POSITION` |
| T-52-04/table-read-actor | `table.read`（actor） | 存档表/静态表/视图/规则按 `VISIBLE WHEN` + `VIEWER` 过滤；裁判 `"*"` 全量；严格相等（Int 列 vs 字符串 VIEWER 不匹配）；Bool/String 列谓词可用；分页/过滤/投影/13 字段信封不变 |
| T-52-05/query-actor | `query.run`（actor） | 查询在谓词过滤后的 actor 快照上求值（行 / `COUNT(*)` / 聚合 / JOIN / 视图与规则源 / 静态表）；裁判全量；缺视角 `E_ARG_MISSING` |
| T-52-06/prove-actor | `analyze.prove`（actor） | 隐藏元组（存档/静态/视图/规则）不可证且载荷为空；可见元组可证；裁判全量；缺视角 `E_ARG_MISSING`；元数/未定义关系语义不变 |
| T-52-07/gates-describe | 门槛与 `objects.describe` | 模型含 `VISIBLE WHEN`：7 受约束出口缺 viewer → `E_ARG_MISSING`；`describe` 附 `visibleWhen` 文本且无行值；`objects.list`/`workspace.validate` 不要求视角；0.4 无策略可设固定 actor；<0.4 仍拒无策略 viewer |
| T-52-08/system-mode-write-save | 系统模式（写/约束/存档/重放） | `command.dryRun/execute` 基于全量（可操作他人行）；`save.save` 全量；`save.inspect`/`save.load` 计数按 actor 而运行时全量；`save.verify` 全量判定 + 非裁判脱敏；`save.replay` 各视角一致；H1 ∧ H2 叠加 |
| T-52-09/cli-adapter | CLI `--lang` | `--lang 0.1|0.2|0.3|0.4`；`--lang 0.4` 可仅 `--viewer` 作 actor（table/query/prove/objects/save）；`CHALK_LANG=0.4` 等价；缺 viewer `E_ARG_MISSING`；非 0.4 仍须 `--visibility` 成对；与策略叠加 |
| T-52-10/mcp-adapter | MCP `CHALK_LANG` | `CHALK_LANG=0.4` + `CHALK_VIEWER` 可单独设（固定 actor）；工具 schema 仍无 viewer（传 viewer → `-32602`）；无 `CHALK_VIEWER` 时读出口 `E_ARG_MISSING`；与 `CHALK_VISIBILITY` 叠加；非 0.4 仍须成对 |
| T-52-11/workbench-adapter | Workbench `lang`/`--lang` | `createWorkbenchServer({ lang:'0.4', viewer })` 可单独设固定 actor；`/api/invoke` 读出口按谓词过滤；逐请求 viewer 覆盖被拒；与 visibility 叠加；非 0.4 仍须成对；CLI `--lang`/`--help` |
| T-52-12/invariants-docs-evidence | 不变量 + 文档/证据 | API 1.0 / 21 方法 / 13 字段信封 / 错误码表 104 行不变；只读（含谓词过滤）不改 revision；0.4 规范/S-09/17 号设计书/ADR-0028/HOST-API §3.6/MCP/Workbench/ROADMAP/DEC-24/VERSIONING/RELEASE-NOTES/`rm55-summary.json`/`rm55-suite.txt` 在位；卷 B 逐字内嵌 v0.3（`BEGIN`/`END` 各恰 1 处，块内与 `CHALK-SPEC-v0.3.md` 全文逐字相等，v0.4 标题/卷 A/卷 B 标题各只 1 次） |

## 套件清单（T-53-01…07，R5-3 / J3 离线重标工具）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-53-01/core-relabel-table | 核心重标表 | 0.2→0.3、0.2→0.4、0.3→0.4 仅改 `languageVersion`+`checksum`；同版本四档幂等；0.2→0.3→0.4 与直达一致；不修改入参；`editionOfLanguageVersion` 往返 |
| T-53-02/refusals | 拒绝口径 | 0.1→0.2/0.3/0.4 `E_MIGRATION_OP`（`semanticChange:true`、`allowed` 3 项）；六种降级 `E_MIGRATION_OP`（`semanticChange:false`）；未知/缺失目标 `E_ARG_TYPE`；未知源 `E_SAVE_FORMAT` |
| T-53-03/envelope-integrity | 信封与校验和 | 篡改 checksum `E_SAVE_CHECKSUM`；缺字段 `E_SAVE_FORMAT`；未知顶层键/日志非法/不连续 `E_SAVE_CONTRACT`；坏 JSON `E_SAVE_FORMAT`；带日志存档重标后数据/日志/revision 深等 |
| T-53-04/cli-file-relabel | 脚本端到端 | 0.2 存档默认 0.1 load `E_SAVE_FORMAT`（J1）→ `scripts/save-relabel.js --save ... --to 0.3` → 0.3 load/replay 通过且 steps=1 与 0.2 一致；`--to 0.4` → 0.4 `load --viewer '*'`/replay 通过；`--out`/`--in-place`/`--dry-run`/同版本 unchanged/绝对路径/`CHALK_LANG` 无关；6 类参数错误 `E_ARG_TYPE` 且 13 字段信封；0.1 档重标 `--to 0.2` 拒绝 `E_MIGRATION_OP` 不产文件 |
| T-53-05/chain-and-file-io | 文件级链式 | 0.2→0.3→0.4 与直达 0.2→0.4 输出逐字节一致、校验和可复算；降级拒绝不写文件；坏 JSON 文件 `E_SAVE_FORMAT` |
| T-53-06/invariants | 不变量 | API 1.0；Host 方法 21（无 `save.relabel`）；错误码表 104 行；`lang.list()` 四档；relabel 不改 active lang（默认 0.1） |
| T-53-07/docs-evidence | 文档与证据 | 18 号设计书（RM-52/J3/DEC-16/R5-3/三对升档/`E_MIGRATION_OP`/T-53-01…07/`scripts/save-relabel.js`）、ROADMAP、DECISIONS、VERSIONING、RELEASE-NOTES-v0.4、GOALS、docs README、0.2 README、tests-r5 README、`rm52-summary.json`/`rm52-suite.txt` |

## 口径

- 语言版本：T-51 走默认 0.1（不设 `--lang`）；T-52 使用 **0.4 edition**（`--lang 0.4` / `CHALK_LANG=0.4` / `createHost({lang:'0.4'})`）；0.1/0.2/0.3 冻结面零改动（0.4 ⊇ 0.3 ⊇ 0.2）。
- 0 新错误码（错误码表 104 行不变）、0 新 Host 方法（21 个不变）、信封 13 字段不变。
- 策略样本：`{ "tables": { "Hand": "owner", "Deck": "holder" } }`（归属列 `owner` Int，视角 `1`/`2` 为数字，`"*"` 为裁判视角）。
- 0.4 语义：`VISIBLE WHEN` 谓词为行级 Bool，`VIEWER` 为保留字（请求者标量）；仅只读 `phase:'query'`（actor 模式）生效，写/约束/存档/重放/完整性为系统模式（全量）；与 H1 策略叠加取 AND；裁判 `"*"` 全见。
- J3（T-53）：离线工具，不经 Host、不读模型；只对语义未变升档（0.2→0.3、0.2→0.4、0.3→0.4）改写信封 `languageVersion`+`checksum`；语义变化档（0.1→0.2+）与降级拒绝 `E_MIGRATION_OP`；0 新错误码 / 0 新 Host 方法。

## 夹具与临时目录

- `fixtures/visibility/hidden.chalk`：模拟系统（0.1 语法）——`Player`（静态表）、`Deck`（静态受控表：`slot/card/holder`）、`SAVE TABLE Hand`（存档受控表：`owner/card`，主键 `(owner, card)`）、视图 `AllHands`、规则 `Owned`、操作/命令 `Play`/`play`。
- `fixtures/visibility/hidden04.chalk`：0.4 语法样本（T-52 用）——同上表/视图/规则/命令，`Deck` 增 `VISIBLE WHEN holder = VIEWER OR holder = 0`、`SAVE TABLE Hand` 增 `VISIBLE WHEN owner = VIEWER`；`languageVersion: "0.4"`。
- `fixtures/visibility/content.chalkc`：`Player` 2 行、`Deck` 3 行（含 `holder=0` 的公共牌）、`Hand` 4 行 `(1,101)(1,102)(2,201)(2,202)`。
- `fixtures/visibility/policy.json`：`{ "tables": { "Hand": "owner", "Deck": "holder" } }`。
- `lib/harness.js`：CLI 子进程（清除全部 `CHALK_*` 环境）、MCP 子进程（每请求带 `_meta`，按行解析响应）、HTTP 请求（Workbench）、临时目录与夹具复制（含 `hidden04.chalk`）。
- 临时目录 `tests-r5/.tmp-*` 每次用后清理（harness `removeTmpDir`）；`.gitignore` 兜底。

## 证据

- `docs/0.2/data/r5/rm51-suite.txt`：`node tests-r5/run.js` R5-1 全量输出（T-51 **15/15**）。
- `docs/0.2/data/r5/rm51-summary.json`：R5-1 机器可读摘要（阶段 `R5-1`、用例 15/15、改动面、出口矩阵、三端选项、回归数字）。
- `docs/0.2/data/r5/rm55-suite.txt`：`node tests-r5/run.js` R5-2 全量输出（T-52 **12/12**，R5 合计 27/27）。
- `docs/0.2/data/r5/rm55-summary.json`：R5-2 机器可读摘要（阶段 `R5-2`、用例 T-52-01…12 12/12、改动面、0 新码/0 新方法、回归数字）。
- `docs/0.2/data/r5/rm52-suite.txt`：`node tests-r5/run.js` R5-3 全量输出（T-53 **7/7**，R5 合计 34/34）。
- `docs/0.2/data/r5/rm52-summary.json`：R5-3 机器可读摘要（阶段 `R5-3`、task `RM-52`、用例 T-53-01…07 7/7、允许表、不变量、回归数字）。
- `docs/0.2/data/r5/README.md`：证据索引与复跑命令。
- `docs/0.2/data/r5/p01-p02-fix.txt`：2027-01-01 P0-1/P0-2 修复实跑证据（策略越界 `E_HOST_PATH_OUTSIDE_WORKSPACE`、未知表名 `E_ARG_TYPE`、合法策略对照、坏 JSON 不回显内容与全量回归输出）。
- `docs/0.2/data/r5/p01-p02-fix-summary.json`：P0-1/P0-2 机器可读摘要（修复前后、错误码、不变量、回归数字与复跑命令）。
