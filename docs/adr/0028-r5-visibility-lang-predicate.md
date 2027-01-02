# ADR-0028：R5-2 可见性 H2——语言可见性谓词（0.4 edition，RM-55）

- 状态：**Accepted（2026-12-31，依 DEC-19 选项 B 框架 + DEC-24 立项落地；R5-2 实现与测试收口）**
- 相关：11 决策清单（原链接 `../0.2/11-DECISIONS.md` 已归档） DEC-07 / DEC-19 / DEC-24、10 研发路线图（原链接 `../0.2/10-ROADMAP.md` 已归档） §7 RM-55、08 架构影响报告（原链接 `../0.2/08-ARCHITECTURE-IMPACT.md` 已归档） RES-08-08 / Q8、16 R5 宿主可见性设计书（原链接 `../0.2/16-R5-VISIBILITY-HOST.md` 已归档）、17 R5 语言可见性设计书（原链接 `../0.2/17-R5-VISIBILITY-LANG.md` 已归档）、[CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) 卷 A S-09、[HOST-API-V1](../HOST-API-V1.md) §3.6、[ADR-0016](0016-R3-host-api-v1-freeze.md)（冻结契约）、[ADR-0017](0017-R4-host-api-additive.md)（只追加）、[ADR-0027](0027-r5-visibility-host-read-filter.md)（H1，R5-1）
- 性质：**语言版本 0.4 edition 增量**（`VISIBLE WHEN` / 保留字 `VIEWER`）；**0 新错误码、0 新 Host 方法、0 新信封字段**；0.1 / 0.2 / 0.3 冻结面保持拒绝新语法；默认语言版本仍 0.1

## 问题

H1（R5-1，ADR-0027）在宿主层提供 `visibility` 策略与 `viewer` 读时过滤，但策略 JSON 只表达「归属列 == 视角」一类规则，模型自身无法声明可见性；「公共行 `holder = 0`」「复合谓词」等无法表达，且未配置策略的宿主没有行级可见性概念。DEC-19 将 H2（语言可见性谓词）列为候选 B，并要求「若要做须单独立项（核心/边界不清）」；08 EXP-08 对 H2 的纸面结论为「触 AST/analyzer/prove/canonical，核心假设候选，依赖 02 语义边界」。用户于 2026-12-31 指令「接着做 R5-2，先做可见性 H2」，据此单独立项（DEC-24）并给出最小自洽语义边界。

## 选项

| 选项 | 内容 | 判定 |
|---|---|---|
| **A（H2 最小自洽：读路径 actor / 写与存档系统模式）** | 0.4 edition 表体 `VISIBLE WHEN <Bool 谓词>` + `VIEWER` 标量；读路径按 actor 过滤，写/约束/存档/重放全量；与 H1 取 AND | **采纳** |
| B（H2 全相位过滤） | 写路径/约束/存档也按视角裁剪 | 不选——存档将裁剪不可见行（丢失数据）、写语义随视角断裂，`save.replay` 不可复原 |
| C（仅 H1 不补语言面） | 维持 R5-1 现状 | 不选——用户明确要求 R5-2 H2；模型自描述可见性需求未满足 |

## 决定（Accepted）

1. **0.4 edition**：`src/core/lang.js` 增 `'0.4'`（`languageVersion: "0.4"`，保留字 `['IF','ELSE','VIEWER']`）；`is02()/is03()` 对 0.4 为真，新增 `is04()`；0.4 ⊇ 0.3；0.1 / 0.2 / 0.3 对 `VISIBLE WHEN` 保持 `E_PARSE_EXPECTED`（提示需要 0.4）。
2. **语法（S-09-01/02）**：表体（静态表 / 存档表）至多一处 `VISIBLE WHEN <Bool 谓词>`（重复 → `E_SEM_DUPLICATE`；`TEMPLATE` 体内 → `E_PARSE_UNEXPECTED`）；`VIEWER` 在 0.4 为保留字（AST `Actor`），仅 `VISIBLE WHEN` 内合法（谓词外 → `E_SEM_UNDEFINED`）；`VISIBLE` / `WHEN` 非关键字，未紧跟 `WHEN` 时 `VISIBLE` 仍作列名。
3. **语义（S-09-03）**：谓词为行级 Bool 表达式，裸列名绑定本表列；表限定列名 / 未知列 / 模板参数 → `E_SEM_UNDEFINED`；子查询 → `E_SEM_SUBQUERY`；非 Bool → `E_TYPE_MISMATCH`；`RANDOM` → `E_RANDOM_POSITION`；`Actor` 与任意标量（`Int`/`Float`/`String`/`Bool`）可比较，运行时严格相等（不同型即不等）。
4. **求值模式（S-09-04）**：actor 模式仅在 `phase:'query'`（`table.read` / `query.run` / `analyze.prove` 及视图/规则/JOIN/聚合/`COUNT(*)`）生效，`readRelation` 按谓词过滤（`ctx.visRows` 缓存）；写（`command.dryRun/execute`）、约束检查、`save.save`、`save.load` 运行时、`save.replay`、`save.verify` 完整性判定均为系统模式（全量，不裁剪）；`"*"` 裁判视角跳过谓词与策略。
5. **宿主门槛（S-09-05）**：宿主配置 `visibility` 或模型任一表含 `visibleWhen` 时，7 个受约束读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）缺 `viewer` → `E_ARG_MISSING`；0.4 下无策略/无谓词时 `viewer` 可单独作 actor（不强制）；`< 0.4` 无策略仍拒（`E_ARG_TYPE`）；与 H1 取 AND；`Host._visibleCounts` 计数叠加 `filterVisibleRows`。
6. **三端**：CLI `--lang <0.1|0.2|0.3|0.4>`（0.4 可仅 `--viewer`；非 0.4 仍须与 `--visibility` 成对）；MCP `CHALK_LANG=0.4` + 可仅 `CHALK_VIEWER`（工具 schema 仍无 `viewer`）；Workbench `lang` 选项 / `--lang` 旗标 + 可仅 `viewer`；`objects.describe` 对含谓词表附 `visibleWhen` 文本（无行数据）。
7. **不变量**：0 新错误码（104 行）、0 新 Host 方法（21）、信封 13 字段、只读不改 `revision`、存档全量且不记录策略/视角；既有套件（0.1 20/20、0.2 78/78、0.3 18/18、R5-1 T-51 15/15）保持通过（`tests-v0.3` T-40/T-41 仅同步 0.4 edition 列表与 CLI 文案断言）。

## 理由

1. 读路径过滤 + 写/存档系统模式保住「存档不裁剪、重放可复原」的硬约束（与 H1 相同口径），同时让模型自带可见性谓词，与 H1 互补且可叠加。
2. 0.4 edition 独立门控是对 0.1 / 0.2 / 0.3 冻结面的最小侵入：既有语言面零行为变化，`VISIBLE` / `VIEWER` 在旧版本不改变既有语义。
3. 复用全部既有错误码与信封，符合 ADR-0016 冻结契约与 ADR-0017 只追加原则；不新增 Host 方法。
4. 谓词校验限定为行级 Bool 表达式（禁子查询/随机/表限定/模板内），语义边界清晰、可在编译期完整判定、与 prove/eval 现有模型自然兼容。

## 代价与风险

- 改动面触及语言层 7 文件（`lang/ast/parser/analyzer/eval/runtime/prove`）+ 宿主与三端 4 文件；0.4 模型与 0.1–0.3 不共享语法，但同一进程单语言版本（DEC-16），无 J2 并存成本。
- actor 过滤每次读取在 `ctx.visRows` 内缓存；其成本随表行数线性（与 H1 快照同量级），大表规模未做基准（当前样本量级可忽略）。
- 残余：读路径语义过滤不是密码学隔离；多视角并发服务由部署方固定单一视角；`save.migrate` 未纳入视角门槛；谓词不支持跨表/子查询/随机。
- 0.4 规范内部收口、未对外发布；0.4 发布包 / 示例迁移 / Rider 插件 0.4 语法支持均已由 R6（RM-62…65）与 R6 后续 0.4 发布包补齐（0.4 内部发布，仍非对外发布、不是 1.0）。

## 验证方式

- 正式套件 `node tests-r5/run.js`：T-51（15）+ T-52（12）= **27/27**（T-52-01…12 见 `docs/0.2/data/r5/rm55-suite.txt`、`rm55-summary.json`）。
- 既有套件：`node tests-v0.3/run.js` **18/18**、`node tests-v0.2/run.js` **78/78**、`node scripts/run-all.js --with-verify` **20/20**。
- 不变量：`docs/ERROR-CODES.md` 104 行；`API_VERSION === '1.0'`、`METHODS.length === 21`、信封 13 字段。
- 文档门禁：`node scripts/check-doc-links.js` / `node scripts/scan-no-game-terms.js` 通过。

## 变更影响

- 语言层：`src/core/lang.js`（0.4 edition、`is04`）、`src/core/ast.js`（`TableDecl.visibleWhen`、`Actor`）、`src/core/parser.js`（`VISIBLE WHEN` 子句、`VIEWER`）、`src/sema/analyzer.js`（`checkVisibilityPredicate`、`Actor` 可比较、谓词类型校验）、`src/interp/eval.js`（`actor` 上下文、`readRelation` 谓词过滤、`filterVisibleRows`）、`src/runtime/runtime.js`（`actor` 透传、`readTable` 走 `readRelation`、`exprText` `Actor`）、`src/interp/prove.js`（`actor` 透传）。
- 宿主/三端：`src/host/api.js`（`actorSurface`、`modelHasVisibility`、`_resolveViewer`、`_readView` actor、`_visibleCounts` 叠加谓词、`objects.describe` `visibleWhen`、`analyze.prove` 传 actor）、`src/cli.js`（`--lang` 0.4、0.4 可单 `--viewer`）、`src/mcp/server.js`（`CHALK_LANG`、0.4 可单 `CHALK_VIEWER`）、`workbench/server.js`（`lang` / `--lang`、0.4 可单 `viewer`）。
- 规范/文档：`docs/spec/CHALK-SPEC-v0.4.md`（卷 A S-09 + 卷 B v0.3 全文逐字内嵌）、`docs/RELEASE-NOTES-v0.4.md`、`docs/0.2/17-R5-VISIBILITY-LANG.md`、`docs/HOST-API-V1.md` §3.6、`docs/MCP-INTEGRATION.md`、`docs/WORKBENCH-MANUAL.md`、`docs/0.2/10-ROADMAP.md`（RM-55）、`docs/0.2/11-DECISIONS.md`（DEC-24、DEC-19 落地）、`README.md` / `docs/README.md` / `docs/0.2/README.md` / `docs/CHALK-0.2-GOALS.md` / `docs/VERSIONING.md`、`docs/adr/README.md`、`docs/0.2/data/r5/`、`tests-r5/README.md`。
- 测试：新增 `tests-r5/t52-visibility-lang.js`（T-52-01…12）；`tests-r5/lib/harness.js` 增 `hidden04.chalk` 夹具复制、`tests-r5/run.js` 增 T-52 套件；`tests-v0.3/t40-fieldblock.js` / `t41-release.js` 同步 0.4 edition 列表与 CLI 文案断言。
- 存档格式、`API_VERSION`、Host 方法数、错误码表均不变。
