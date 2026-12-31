# tests-r5 — CHALK R5 宿主层测试套件（可见性 H1）

独立于 0.1 的 `tests/`、0.2 的 `tests-v0.2/` 与 0.3 的 `tests-v0.3/`（三者冻结/既有套件不动）；本目录由 **R5-1（RM-51）** 建立，对应 [16 号设计书](../docs/0.2/16-R5-VISIBILITY-HOST.md) §7、[ADR-0027](../docs/adr/0027-r5-visibility-host-read-filter.md) 与 [11 DEC-19](../docs/0.2/11-DECISIONS.md)。

## 运行

```bash
node tests-r5/run.js            # 全量 T-51-01…15（15 用例）；退出码 0 = 全过；1 = 有失败
```

期望输出末行：`r5 SUITE suites=1 total=15 passed=15 failed=0 elapsedMs=…`。

0.1 套件仍由 `node scripts/run-all.js --with-verify` 跑（20/20）；0.2 套件仍由 `node tests-v0.2/run.js` 跑（78/78）；0.3 套件仍由 `node tests-v0.3/run.js` 跑（18/18）；三者不受本目录影响。

## 套件清单（T-51-01…15）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-51-01/policy-validation | 策略/视角形状校验 | 非法策略与未配策略的 viewer 均 `E_ARG_TYPE`（`phase:'host'`）；未知列/指向视图或规则 `E_ARG_TYPE`；不存在的表忽略；合法标量（string/number/boolean/`"*"`）接受 |
| T-51-02/fail-closed-gates | 门槛与固定视角 | 配置策略后 7 个受约束读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）缺视角一律 `E_ARG_MISSING` 且非 `E_INTERNAL`；未配策略行为不变；固定视角默认/同值/不同值/`"*"`/`'A'`/`0`/`true` 覆盖拒绝；非法 viewer 标量 |
| T-51-03/table-read | `table.read` | 存档表 `Hand` 与静态表 `Deck` 按归属列过滤；视图 `AllHands` 与规则 `Owned` 派生同视角；裁判全量；`filter`/`orderBy`/`columns`/分页/游标续页；13 字段信封；未知表 `E_SEM_UNDEFINED` |
| T-51-04/query-run | `query.run` | 查询在视角快照上求值：行、`COUNT(*)`、JOIN、视图/规则源、静态表计数均只基于可见行；裁判全量；缺视角 `E_ARG_MISSING`；查询错误码保持 |
| T-51-05/analyze-prove | `analyze.prove` | 隐藏元组 `proven:false`、`proof:null`、`nodes:0`；可见/视图/规则元组可证；裁判全量；证明载荷不含他人行值；缺视角 `E_ARG_MISSING`；元数/未定义关系错误语义不变 |
| T-51-06/objects-describe | `objects.describe` | 配策略后要求视角；输出不因视角改写且不含行值；`objects.list`/`workspace.validate` 不要求视角 |
| T-51-07/save-save-full | `save.save` | 写出口不要求视角；带视角仍写全量存档（不裁剪）；同 `requestId` 幂等信封相等；固定视角下传不同 viewer 被拒 |
| T-51-08/save-inspect-load | `save.inspect`/`save.load` | `tables` 计数按视角；`save.load` 运行时全量、summary 计数按视角；同视角幂等，换视角复用 `requestId` → `E_HOST_DUPLICATE_REQUEST` |
| T-51-09/save-verify-redact | `save.verify` | 完整性在完整存档上判定；篡改档在非裁判视角脱敏 `diagnostics[].message` 且保留 `code`；裁判视角保留原文；缺视角失败 |
| T-51-10/replay-full-archive | 写命令与重放 | `command.execute` 写后存档仍全量；`save.replay` 输出无行数据且各视角一致；`save.load` 后按视角读取 |
| T-51-11/cli-adapter | CLI 适配 | `--visibility`/`--viewer` 透传 Host 固定视角（query/table/objects/prove/save inspect）；缺 `--viewer`/缺 `--visibility`/非法策略/坏 JSON 均退出 1；默认无参数行为不变 |
| T-51-12/mcp-adapter | MCP 适配 | `CHALK_VISIBILITY`/`CHALK_VIEWER` 进程级固定视角；`chalk_read_table`/`chalk_query` 过滤；`tools/list` 9 工具且 schema 无 `viewer`；模型传 `viewer` 被 `-32602` 拒；缺一启动失败非 0 |
| T-51-13/workbench-adapter | Workbench 适配 | `createWorkbenchServer({ visibility, viewer })` 与 CLI 旗标；`/api/invoke` 读出口过滤；逐请求 `viewer` 覆盖被 Host 拒（`E_ARG_TYPE`）；参数配对校验 |
| T-51-14/invariants | 不变量 | `API_VERSION === '1.0'`、`METHODS.length === 21`、成功/错误信封恰 13 字段；只读不改 revision；写命令幂等不变；视角过滤不改变游标绑定与过期语义（旧游标/非法游标 → `E_HOST_STALE_CURSOR`） |
| T-51-15/docs-evidence | 文档与证据同步 | 16 号设计书/ADR-0027/HOST-API §3.5/MCP/Workbench/ROADMAP/DECISIONS/README/证据在位；错误码表仍 104 行；ADR 索引登记 0027 Accepted |

## 口径

- 语言版本不变：默认仍 0.1（本套件不设 `--lang`，走默认）；0.1/0.2/0.3 冻结面零改动。
- 0 新错误码（错误码表 104 行不变）、0 新 Host 方法（21 个不变）、信封 13 字段不变。
- 策略样本：`{ "tables": { "Hand": "owner", "Deck": "holder" } }`（归属列 `owner` Int，视角 `1`/`2` 为数字，`"*"` 为裁判视角）。

## 夹具与临时目录

- `fixtures/visibility/hidden.chalk`：模拟系统（0.1 语法）——`Player`（静态表）、`Deck`（静态受控表：`slot/card/holder`）、`SAVE TABLE Hand`（存档受控表：`owner/card`，主键 `(owner, card)`）、视图 `AllHands`、规则 `Owned`、操作/命令 `Play`/`play`。
- `fixtures/visibility/content.chalkc`：`Player` 2 行、`Deck` 3 行（含 `holder=0` 的公共牌）、`Hand` 4 行 `(1,101)(1,102)(2,201)(2,202)`。
- `fixtures/visibility/policy.json`：`{ "tables": { "Hand": "owner", "Deck": "holder" } }`。
- `lib/harness.js`：CLI 子进程（清除全部 `CHALK_*` 环境）、MCP 子进程（每请求带 `_meta`，按行解析响应）、HTTP 请求（Workbench）、临时目录与夹具复制。
- 临时目录 `tests-r5/.tmp-*` 每次用后清理（harness `removeTmpDir`）；`.gitignore` 兜底。

## 证据

- `docs/0.2/data/r5/rm51-suite.txt`：`node tests-r5/run.js` 全量输出（**15/15**）。
- `docs/0.2/data/r5/rm51-summary.json`：机器可读摘要（阶段 `R5-1`、用例 15/15、改动面、出口矩阵、三端选项、回归数字）。
- `docs/0.2/data/r5/README.md`：证据索引与复跑命令。
