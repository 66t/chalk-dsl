# CHALK — 游戏规则语言、解释器、工作台与 MCP

CHALK 是面向**游戏规则及其组合关系**的声明式领域语言。研究目标是：以游戏对象（由用户定义的数据）为基础，用同一门语言形式化描述**基础规则**与规则之间的**修饰/组合关系**，并求值得到有效属性、有效状态与允许操作；由解释器直接装载执行，再经统一 Host API 支撑 CLI、类 Navicat 的 Workbench 与 AI 友好的 MCP Server。

> 当前实现边界（v1.0）：已实现 **静态表、存档表、操作指令、声明式规则、类 SQL 查询与受限元编程**的解释执行、约束/事务/存档/重放与三端接口；**规则修饰与组合（多来源属性修饰、叠加/覆盖/互斥/优先级、移除重算、有效值来源解释）尚未成为一等语义**，只能由用户以普通表 + 视图 + 规则手工建模。该缺口列为 v1.1 研究议程（R6 §7 BL-50…BL-55），详见 [v1.0 复盘与方向整改报告](docs/CHALK-1.0-REVIEW-RECTIFICATION.md)。

> 当前状态（2026-12-27）：**企划书 v1.2 已完成；R0 自验通过收口；R1 实现并自验通过（审查 A01–A12 返工 + 复审 A13–A16 整改）；R2 实现并自验/一致性测试通过，经首轮审查（A01–A10，不通过）→ 返工 → 复审（A11–A14）→ 整改 → 最终复审通过 → 关闭前独立复核通过（C01/C02 已改），R2 已内部关闭；R3 实现与自验通过并关闭；R4 完成并内部关闭（R4-1…R4-11 全部落盘并通过全量回归：存档硬化/迁移链/重放硬化/revision 并发/Host 只追加扩展/影响与证明/性能索引/静态扫描 0 命中/104 码错误码矩阵 `CONFORMANCE 485/485`/MCP 受控写 33/33/Workbench MVP 37/37/三端一致性 18/18；R4-12 自验 `verify-r4.mjs` 73/73 + 独立审查 `R4-REVIEW.md`（首轮不通过：A01 中 + A02–A04 低）→ 返工 `R4-REWORK.md` → 独立关闭复审 `R4-CLOSURE-REVIEW.md` 通过，见 [R4 报告](docs/phase-reports/R4.md)）；R5 完成并内部关闭（2026-12-27，R5-0…R5-8 全部落盘：三案例完整版 + 跨类型 7 套规则系统、规范 v1.0 冻结（164 条款 + LIM-01…LIM-12 + §22 互查表）、黄金集 10 用例/106 步、`scripts/run-all.js` 14 套件、Workbench 打包/手册/七步手测 26/26 + 8 截图、MCP 接入与真实 stdio 联调、A1–A18 验收与发布说明；R5-8 `verify-r5.mjs` 64/64 + 独立审查 `R5-REVIEW.md`（7 项低）→ 返工 `R5-REWORK.md` → 关闭复审 `R5-CLOSURE-REVIEW.md` 通过，见 [R5 报告](docs/phase-reports/R5.md)；A1–A17 通过、A18 部分通过，v1.0 为候选发布、待项目方签字）**。
> R3 只覆盖冻结子集（模板/卫生宏/模块、Host API v1、MCP 只读、Workbench 只读外壳）；**不是** v1.0 成品。R4 已在只追加前提下扩至 21 个 Host 方法，并落地 MCP 受控写（默认只读、`--enable-write` 显式开启、逐次 elicitation 确认、HMAC requestState、一次性 nonce、JSONL 审计）；Workbench 写模式（R4-10：`/api/mode` 自描述、`confirm:true` 门、七步旅程 + 25 个 `data-testid`、E2E 37/37）已落盘；三端一致性（R4-11：CLI/Workbench/MCP/Host 四端对比 18 项全绿）已落盘；R4 审查→返工→关闭复审闭环完成。
> 阶段证据：[R1 报告](docs/phase-reports/R1.md)、[R2 报告](docs/phase-reports/R2.md)、[R3 报告](docs/phase-reports/R3.md)、[R4 报告](docs/phase-reports/R4.md)、[R4 审查](docs/phase-reports/R4-REVIEW.md)、[R4 返工](docs/phase-reports/R4-REWORK.md)、[R4 关闭复审](docs/phase-reports/R4-CLOSURE-REVIEW.md)；冻结子集：[R1](docs/spec/CHALK-R1-SUBSET.md)、[R2](docs/spec/CHALK-R2-SUBSET.md)、[R3](docs/spec/CHALK-R3-SUBSET.md)、[R4](docs/spec/CHALK-R4-SUBSET.md)；**v1.0 总纲规范**：[CHALK-SPEC-v1.0](docs/spec/CHALK-SPEC-v1.0.md)（R5-3 冻结：164 条款 + 勘误 E-01…E-11 + LIM-01…LIM-12 + 逐字示例 + 条款↔测试互查表）；契约：[HOST-API-V1](docs/HOST-API-V1.md)；R3 返工：[R3-REWORK.md](docs/phase-reports/R3-REWORK.md)；R5 报告：[R5 报告](docs/phase-reports/R5.md)、[R5 审查](docs/phase-reports/R5-REVIEW.md)、[R5 返工](docs/phase-reports/R5-REWORK.md)、[R5 关闭复审](docs/phase-reports/R5-CLOSURE-REVIEW.md)。
> **R5 交付后严查修正（2026-12-27）**：①MCP 2026-07-28 协议一致性修正（`server/discover` 返回 `DiscoverResult`、每请求必填 `_meta` 缺则 `-32602`、版本不符 `-32022`、缺 elicitation 能力 `-32021`、`initialize` `-32601` 并列支持版本）→ 规范勘误 **E-11** + [ADR-0019](docs/adr/0019-R5-mcp-protocol-conformance-erratum.md)，`tests/mcp/run.js` 33/33、`tests/conformance/run.js` 507/507；②测试临时目录清理加固（`tests/helpers/tmp-clean.js`：逐条目删除 + 重试 + 失败告警；修正 `tests/run.js` 只删文件不删子目录的清理缺陷；`.gitignore` 兜底）；③`docs/CHALK-BOOK.md` 纳入仓库并接入校验脚本。详细数字见下文「当前基线 / 已核实仓库事实」与 [ACCEPTANCE](docs/ACCEPTANCE.md)。
> **导师视角审计 P0 整改（2026-12-27）**：①`evalLimit` 入参校验（Host `E_ARG_TYPE` / MCP `-32602` / Runtime 构造器拒绝非法值，不再 `|| 200000` 吞 `0`）；②求值期错误诊断定位透传（`file/line/col/related`，覆盖查询/命令/规则/视图）与 `E_EVAL_LIMIT` 归因（`data.reason/steps/limit/rule/iteration`，message 附规则名与轮次）；③规范勘误 **E-12**（上述实现对齐）与 **E-13**（`SAVE-11`/`WB-08` 迁移后 replay 口径对齐 R4 §3.2 与 `R4-MIG-26`/`G09`），补 `R4-MIG-32` 锁定 `ops: []` 迁移后 verify+replay 通过路径；④规范 §14.1「版本契约与重放语义」（replay 用当前模型、改规则须升 `systemVersion`/`contentPack.version`、`checksum` 为 FNV-1a 非密钥签名）；⑤`LIM-02` 写明默认 200k 步下递归闭包约 66 条边上限（67 边即 `E_EVAL_LIMIT`），`perf-bench` 扩 1 万/10 万行规模档。一致性 **514/514**、R4 **215/215**、`MCP` 33/33、`perf-bench` `scales=4`；整改明细见 [AUDIT-P0.md](docs/phase-reports/AUDIT-P0.md)。

> **v1.0 复盘与方向整改（2026-12-28，ADR-0020）**：领导复盘指出原论文/对外叙述把规则文件、事务、治理放在主位，而对"规则如何被组合、修饰、求值"论述不足。整改结论：项目定位统一为「以游戏领域为出发点，对游戏规则及其组合关系进行形式化描述、求值和执行的专用语言」；项目治理是工程价值、不是全部研究对象。v1.0 重新归类为**基础规则引擎 + 确定性执行/存档工程基线**；Dota 2 式修饰与组合**不是 v1.0 一等能力**，已用可复跑探针记录现状（`docs/phase-reports/composition-probe/`），并新增 R6 §7 BL-50…BL-55（基准、外部对照、语义决策、可解释性、口径复核），**先证据后语法、不改 v1.0 冻结语义**。详见 [CHALK-1.0-REVIEW-RECTIFICATION.md](docs/CHALK-1.0-REVIEW-RECTIFICATION.md) 与 [ADR-0020](docs/adr/0020-v1.0-review-goal-realignment.md)。

## 四个交付物

1. **CHALK 语言**：正式规范、示例与一致性测试。
2. **游戏规则解释器与运行时**：解释器直解（**无编译阶段、无 IR/字节码/目标代码产物**），含静态检查、规则/查询求值、操作事务、存档/重放；对外提供 Host API。
3. **CHALK Workbench**：类 Navicat 的可视化工作台（对象树、表数据、查询编辑器、COMMAND dry-run/执行确认、diff、证明/解释/影响、存档管理）；不是拖拽式游戏制作器。
4. **CHALK MCP Server**：面向 AI 代理的 MCP 接口；默认只读，写工具默认关闭、显式开启并逐次确认，所有调用经 Host API 并写审计日志。

## 当前基线（可复跑）

环境：Node.js v22.23.4 与 v24.18.0 均实测通过（零第三方依赖，CommonJS；不使用 `node:test`，测试为自建 runner）。

```bash
# 一条命令全量回归（R5-4）：14 套件/门禁（含三端一致性 18、黄金集 10 用例/106 步、静态扫描、三案例演示）
# 输出末行：FULL-REGRESSION PASS suites=14 passed=14 failed=0；加 --with-verify 追加 verify-r1..r5（19 项）
node scripts/run-all.js

# R5-4 黄金集：固定输入（7 套示例 + seed=20261227）与固定期望输出逐字节比对，每个用例独立双跑字节一致
node tests/golden/run.js

# R1 全量回归（当前 56 passed / 0 failed / 0 skipped；R2 不破坏 R1 冻结语义）
node tests/run.js

# 一致性：R2 规范示例 17 + 特性矩阵 94 + 查询 API 契约 36 + R3 规范示例 14 + Host API v1 契约 119 + 错误码矩阵 212 + 规范 v1.0 校验 22（总 514 passed / 0 failed）
node tests/conformance/run.js

# 规范 v1.0 单独校验（冻结标记 + 条款/互查表完整 + 256 条证据 + 19 个逐字示例块）
node tests/conformance/spec-v1.0.js

# R3 语言层单测（模板/卫生/模块/诊断/上限 49 项）、MCP（33 项：只读 23 + 受控写 10）、Workbench E2E（37 项：只读 + 写模式七步旅程）
node tests/r3/run.js
node tests/mcp/run.js
node tests/workbench/e2e.js

# R4 套件：存档/迁移/重放/并发/影响/证明 214 项；三端一致性 18 项；性能基准；静态扫描（0 命中）
node tests/r4/run.js
node tests/consistency/run.js
node tests/examples/run.js
node tests/perf-bench.js
node scripts/scan-no-game-terms.js
node scripts/scan-no-game-terms.js --self-test

# R2 Workbench 查询组件原型 E2E（20 项，经 Host API）
node prototypes/workbench-query/e2e.js

# 《CHALK 语言之书》可执行示例校验（抽取第 1 章最小程序与第 15 章「酒馆悬赏」实跑：BOOK-VERIFY pass=22 fail=0）
node tests/book/verify-book.js

# R1 / R2 / R3 / R4 / R5 自验（形态检查、三案例、一致性、原型边界、规范同步、客户端边界、R4 全量自检、R5 交付与回归）
node docs/phase-reports/verify-r1.mjs
node docs/phase-reports/verify-r2.mjs
node docs/phase-reports/verify-r3.mjs
node docs/phase-reports/verify-r4.mjs
node docs/phase-reports/verify-r5.mjs

# R5-5 打包 Workbench（生成 dist/chalk-workbench-v1.0 + MANIFEST.json + 启动冒烟）
node scripts/package-workbench.js

# 手动启动 Workbench（仅监听 127.0.0.1；只读缺省，写操作加 --enable-write）
# 用户手册 / 打包说明 / 七步旅程手测与截图：docs/WORKBENCH-MANUAL.md、docs/WORKBENCH-HANDTEST.md
node workbench/server.js --root examples/buy-item --port 8787

# 三案例最小闭环示例（R1 有效语法）
node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc
node src/cli.js execute  --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc \
  --command buy --args '{"player":1,"item":1,"quantity":2}' --save-out saves/buy.save.json
node src/cli.js replay   --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc \
  --save saves/buy.save.json

node src/cli.js validate --system examples/battle/system.chalk --content examples/battle/content.chalkc
node src/cli.js validate --system examples/quest/system.chalk --content examples/quest/content.chalkc
```

> 环境提示（2026-12-27 实测）：测试夹具按 Host 路径沙箱要求放在仓库内（`tests/.tmp-*` 等），套件结束即清理（`tests/helpers/tmp-clean.js`）。在带「单次批量删除确认」的代理/沙箱宿主里，一条命令跑完 `--with-verify` 会删除数百个临时文件，可能被宿主拦截导致个别套件清尾失败、`verify-r5` 的「无 `.tmp*` 残留」检查报错——这属宿主限制，请在普通终端运行，或按宿主提示放行批量删除；套件本身全过（见下「已核实仓库事实」）。

已核实的仓库事实（2026-12-27 实测）：

- `src/` 共 20 个文件、10,193 行（物理行数，2026-12-27 严查后实测；R4 后未改动，R5 严查仅改 `src/mcp/server.js`）：`src/cli.js` + `src/{core,sema,interp,runtime,persist,host,mcp}/`；`tests/run.js` 56 项全部通过；`tests/conformance/` 8 个文件共 2,817 行、514 项全部通过（spec 17、matrix 94、api 36、r3-spec-examples 14、host-v1 119、error-codes 212、spec-v1.0 22）；`tests/golden/`（R5-4：`cases.json` 10 个固定用例/106 步 + `expected/` 10 份期望文件 + `run.js`）`GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical`；`tests/r3/run.js` 49 项、`tests/mcp/run.js` 33 项（R4-9 后：只读 23 + 受控写 10）、`tests/workbench/e2e.js` 37 项（R4-10 后：既有 27 + 写模式七步旅程 G01–G10 10 项）、`tests/consistency/run.js` 18 项（R4-11 后：CONS-01…CONS-18，四端一致性）、`tests/examples/run.js` 12 项（R5-2）、`prototypes/workbench-query/e2e.js` 20 项全部通过；`tests/r4/run.js` 215 项全部通过（R4-12 返工后 214 + 审计 P0 `R4-MIG-32`）；`scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`（`--self-test` 16/16）；`workbench/` 4 个文件共 3,063 行（2026-12-27 实测）；`node scripts/run-all.js` → `FULL-REGRESSION PASS suites=14 passed=14 failed=0`（R5-4 后，`--with-verify` 19 项：追加 verify-r1..r5）；`node scripts/package-workbench.js` → `PACK PASS` + `PACK SMOKE mode=readonly modeStatus=200 writeMethods=0 indexStatus=200`（字节数与 `filesDigest` 随 `README.md`/手册更新变化：按提交态 R5-5 `7aa443a` 53 文件/644,671 字节、R5-6 `1917303` 645,648 字节、R5-7 `94a1362` 646,610 字节，完整性以 `MANIFEST.json` 为准）；`node tests/mcp/run.js` → `MCP-TESTS total=33 passed=33 failed=0`，真实 stdio 子进程联调见 [docs/MCP-SESSION-LOG.md](docs/MCP-SESSION-LOG.md)（R5-6）；`node docs/phase-reports/verify-r4.mjs` → `R4 SELF-CHECK: 73 passed, 0 failed`。
- R1 已具备：静态表/存档表分离、内容包装载契约、单表与 `JOIN` 查询（`WHERE`/`ORDER BY`/`LIMIT`）、分层规则（正递归 + 分层否定）、约束、`COMMAND` 一一映射、操作事务/回滚、确定性整数 `RANDOM`、diff/动作日志、存档/校验和/读档/重放、统一 Host API 包络、CLI `--json`。
- R3 新增：装载期元语言——`TEMPLATE`/`APPLY` 模板（`$param` 完整名字参数、只生成语言构造）、卫生改名 `<Orig>__<Tpl>_<n>`（调用方与被调同名不互相捕获、参数注入名不改名）、`MODULE`/`IMPORT`/`EXPORT` 模块系统（入口级 DAG、单次装载、循环 `E_MODULE_CYCLE`、导出可见性）、展开诊断（生成物 span 固定在 APPLY 调用点、`related` 带展开帧与模板声明、9 个 `E_MODULE_*`/`E_TEMPLATE_*` 码）、深度 ≤16/模板体 ≤200 语句/总顶层声明 ≤2000 上限；Host API v1 冻结（`API_VERSION='1.0'`、15 方法含 `workspace.list`、`analyze.impact`、13 字段信封）；MCP 只读骨架（stdio JSON-RPC 2026-07-28 无状态、9 个只读工具、只读资源、无写工具注册）；Workbench 只读外壳（对象树带模块标注、只读表格分页、查询编辑器与诊断、写方法 403 `E_WB_READONLY`）。
- R3 明确未实现：写工具/MCP 受控写、Workbench 执行命令/存档管理、存档迁移链、重放硬化、revision 并发控制、`analyze.prove`、`analyze.impact` 在依赖图静态闭包之外的命令/视图/规则明细扩展（R4）、性能基准与索引；MCP 只读工具集不含 `explain`（见 `docs/phase-reports/R3.md` §6 偏差 #6）。
- R4 已落地并关闭（R4-12 自验 `verify-r4.mjs` 73/73；独立审查 `R4-REVIEW.md` → 返工 `R4-REWORK.md` → 独立关闭复审 `R4-CLOSURE-REVIEW.md` 通过）：存档 `schemaVersion` 与固定装载校验顺序、迁移链（6 op/`schemas` 声明/每跳校验和/`dryRun`/失败不改原档）、重放 `diff-facts` 与 `diffReport`、`expectedRevision` 并发控制与幂等、Host API 只追加至 21 方法（`workspace.source`/`save.list`/`save.inspect`/`save.verify`/`save.migrate`/`analyze.prove` + `analyze.impact` 追加 `upstream`/`affectedConstraints`/`queries`）、等值索引与 JOIN 哈希连接、静态扫描（`SCAN PASS files=25 hits=0`）、MCP 受控写（默认只读 9 工具；`--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1` 追加 4 写工具；elicitation 逐次确认 + HMAC `requestState` + 一次性 nonce + JSONL 审计 15 字段 + 限额 + 注入告警 + 协议版本校验）；`source` 资源改走 Host `workspace.source`（MCP 无直接 fs 读取）、Workbench MVP（默认只读白名单 17 方法；`--enable-write` 追加 4 写方法且每次写调用须 `confirm:true` 否则 403 `E_WB_CONFIRM_REQUIRED`；`GET/HEAD /api/mode` 自描述；`--schema-version` 透传 Host 契约版本；七步旅程与 25 个 `data-testid`；`tests/workbench/e2e.js` 37/37）；三端一致性（R4-11：CLI 新增 `save list/inspect/verify/migrate`、`explain`/`impact`/`prove`/`source` 与 `--schema-version` 透传，`tests/consistency/run.js` 以同夹具同种子对比 CLI/Workbench/MCP/Host 的 validate/objects/table.read/query.run/dryRun/explain/impact/prove/source、写命令 diff 与存档字节、过期 revision、统一错误信封及 `save migrate`，18/18；MCP 无 explain/prove/save.* 只读工具、CLI 一次性进程游标语义见 R4 报告 §6 偏差 20–21）。
- R2 新增：`GROUP BY`/`HAVING`/`UNION`、`FROM` 派生表、聚合（`COUNT`/`SUM`/`MIN`/`MAX`/`PRODUCT`，含空集口径 A）、`IN`/`EXISTS`/标量子查询（含相关）、`VIEW` 与递归视图（最小不动点）、视图/规则统一 SCC 求值计划、查询嵌入规则/操作、结构化查询 API（`columns[].type`、`total`/`truncated`/`nextCursor`/`elapsedMs`、结果行上限）、`objects.*`/`table.read` 识别视图、嵌套深度护栏（上限 200，`E_PARSE_UNEXPECTED`/`E_EVAL_LIMIT`）；`prototypes/workbench-query/` 为查询组件原型（非生产，仅经 Host API）。
- R2 明确未实现：`UNION ALL`/`INTERSECT`/`EXCEPT`/`AVG`、DML/DDL、NULL、外连接、窗口函数、`WITH RECURSIVE` 糖、`LIKE`/`BETWEEN`/参数化查询、性能优化/索引；模板/宏/模块、内置 PHASE/事件触发、集合效果/upsert、迁移链、`prove/impact`、Workbench/MCP 生产代码。
- R1 明确未实现：`GROUP BY/HAVING`、聚合、子查询、视图、`UNION`、集合效果/upsert、内置 PHASE/事件触发、模板/宏/模块、迁移链、`prove/impact`、性能优化、Workbench/MCP 生产代码（其中查询类能力已在 R2 补齐）。
- 旧 M0–M4 源码与 61 项测试已归档到 `archive/legacy-chalk-m0-m4/`，迁移映射见 [docs/phase-reports/R1-LEGACY-TEST-MAPPING.md](docs/phase-reports/R1-LEGACY-TEST-MAPPING.md)（改写 31 / 替代 11 / 后置 16 / 废弃 3，无静默删除）。
- `examples/buy-item`、`examples/battle`、`examples/quest` 为 R1 三必验案例（R5-1 补齐失败/回滚/重放夹具与各自 README）；`examples/card`、`examples/dnd`、`examples/mud`、`examples/pokemon` 原为 M0–M4 legacy 旧语法，**R5-2 已全部改写为冻结子集语法**并与三案例同引擎运行（共 7 套规则系统，索引见 [examples/README.md](examples/README.md)，回归 `node tests/examples/run.js` 12/12）。
- R5 进展（完成，2026-12-27 内部关闭）：R5-0 基线/文档清理、R5-1 三案例完整版（`scripts/demo-three-cases.js` 48 步/291 断言）、R5-2 跨类型回归（12/12）、R5-3 规范 v1.0（164 条款/22 项校验，conformance 507/507）、R5-4 黄金集与一条命令全量回归（`tests/golden/` + `scripts/run-all.js` 14/14）、R5-5 Workbench 打包/用户手册/七步旅程手测（`scripts/package-workbench.js` + `PACK SMOKE`；`docs/WORKBENCH-MANUAL.md`、`docs/WORKBENCH-HANDTEST.md`；真实 Chrome 手测 26/26 + 8 张截图 `docs/screenshots/workbench-v1.0/`）、R5-6 MCP 接入说明与真实 stdio 联调（`docs/MCP-INTEGRATION.md`、`docs/MCP-SESSION-LOG.md`；只读 17 帧 + 写模式 13 帧/审计 9 行；真实第三方客户端按 LIM-09 登记，`R6.md` 新增 BL-35）、R5-7 验收与发布材料（`docs/ACCEPTANCE.md`：A1–A17 通过、A18 部分通过；`docs/RELEASE-NOTES-v1.0.md`：候选发布待项目方签字）、R5-8 自验与关闭（`docs/phase-reports/verify-r5.mjs` 64/64；`scripts/run-all.js --with-verify` 19/19；独立审查 `R5-REVIEW.md` → 返工 `R5-REWORK.md` → 关闭复审 `R5-CLOSURE-REVIEW.md` 通过）全部完成，见 [docs/phase-reports/R5.md](docs/phase-reports/R5.md)。

## 目录结构

```text
src/                        解析/求值实现（R1 + R2 + R3；解释器直解，无 Compiler/IR/产物）
  cli.js                     唯一 require: ./host/api；支持 --json
  core/                      lexer / parser / ast / loader / canonical / diagnostics
  sema/                      analyzer / modules（IMPORT/EXPORT DAG）/ template（模板展开与卫生改名）
  interp/                    eval（表达式/关系/规则/查询/视图求值）
  runtime/                   runtime / rng / diff（事务、确定性随机、diff）
  persist/                   save / replay（存档、校验和、影子表重放）
  host/                      api.js（Host API v1；API_VERSION='1.0'，21 方法 = R3 冻结 15 + R4 追加 6；语言/存档版本仍 0.9-r1）
  mcp/                       server.js（MCP 2026-07-28：默认只读 9 工具 + 只读资源；--enable-write 追加 4 写工具（elicitation/HMAC/nonce/审计/限额））
workbench/                   R4 Workbench MVP（原生前端，无依赖无构建；仅经 Host API；R5-5 打包见 scripts/package-workbench.js）
  server.js                  静态服务 + POST /api/invoke（默认只读 17 方法白名单；--enable-write 追加 4 写方法且须 confirm:true）+ GET /api/mode；仅监听 127.0.0.1
  public/                    index.html / app.js / styles.css
tests/
  helpers/tmp-clean.js       测试临时目录清理加固（逐条目删除 + 重试 + 失败告警；各套件收尾统一调用）
  book/verify-book.js        《CHALK 语言之书》可执行示例校验（第 1 章最小程序 + 第 15 章酒馆悬赏十条命令实跑）
  run.js                     R1 全量回归（56 项）
  conformance/               一致性入口 run.js + spec-examples / matrix / api + r3-spec-examples / host-v1 / error-codes / spec-v1.0（514 项）
  golden/                    R5-4 黄金集：cases.json（10 用例/106 步）+ expected/（10 份固定期望输出）+ run.js（双跑字节一致校验）
  r3/run.js                  R3 语言层单测（49 项）
  mcp/run.js                 MCP 协议/只读 + 受控写测试（33 项）
  r4/run.js                  R4 存档/迁移/重放/并发/影响/证明测试（214 项）
  examples/run.js            R5-2 跨类型回归（card/mud/pokemon/dnd 四套示例 12 项 + 模型摘要）
  workbench/e2e.js           Workbench E2E（37 项：只读外壳 + 写模式七步旅程）
  shots/                     测试临时存档目录（仅保留 .gitkeep）
prototypes/
  workbench-query/           R2 Workbench 查询组件原型（非生产；仅经 Host API）+ e2e.js
examples/
  buy-item/ battle/ quest/   R1 三必验案例（R5-1 完整版：README + 多夹具）
  card/ dnd/ mud/ pokemon/   R5-2 跨类型示例（已改写为冻结子集语法，同一引擎）
  README.md                  7 套规则系统索引、模型摘要与复跑命令
docs/
  GRL-PROJECT-PLAN.md        项目企划书 v1.2（主文档）
  HOST-API-V1.md             Host API v1 冻结契约（15 方法、13 字段信封、Host 错误码、分页、路径沙箱、契约测试清单）
  spec/CHALK-R3-SUBSET.md    R3 冻结子集（v1.0-draft1：模板/卫生/模块/诊断/上限、Host API v1、MCP/Workbench 只读、可执行示例）
  spec/CHALK-R2-SUBSET.md    R2 冻结子集（v0.9-draft9：查询 Must、视图/递归、查询 API、错误码）
  spec/CHALK-R1-SUBSET.md    R1-M0 冻结子集（语法/语义/错误码/Host API/存档重放）
  spec/CHALK-SPEC-v0.9.md    v0.9 语义规范（draft9，同步 R2 冻结与审查返工）
  WORKBENCH-MANUAL.md        R5-5 Workbench 用户手册（启动/打包/模式与安全/界面/七步旅程/排查/已知限制）
  WORKBENCH-HANDTEST.md      R5-5 §6.6 七步手测记录（真实 Chrome 26/26）+ E2E 复跑 + 可复用空白手测模板
  MCP-INTEGRATION.md         R5-6 MCP 接入说明（2026-07-28 无状态协议、环境变量、工具/资源、MRTR 确认与审计、安全限额、客户端配置形态与兼容性限制）
  MCP-SESSION-LOG.md         R5-6 MCP 联调日志（真实 stdio 只读 17 帧 + 写模式 13 帧 + 审计 9 行；真实第三方客户端未完成的尝试与 LIM-09；§7 为 E-11 修正后的复测逐帧）
  CHALK-BOOK.md              《CHALK 语言之书》5 部 16 章（教程/设计者手记/动手/常见错误/练习；第 15 章「酒馆悬赏」完整案例，`node tests/book/verify-book.js` 校验）
  ACCEPTANCE.md              R5-7 验收记录（A1–A18 逐条命令+实测输出；A1–A17 通过、A18 部分通过；LIM 对照；未完成项处置）
  RELEASE-NOTES-v1.0.md      R5-7 v1.0 发布说明（候选发布；交付内容/快速开始/发布判定/兼容性/证据索引）
  screenshots/workbench-v1.0/  R5-5 手测截图 8 张（01–08）
  research/                  R0 研究产出（01–13 + fixtures）
  adr/                       ADR-0001…0018 与 0020（Accepted）+ ADR-0019（Proposed：R5 严查 MCP 2026-07-28 协议一致性，勘误 E-11）；ADR-0016 为 R3 Host API v1 冻结；ADR-0017/0018 为 R4 Host 只追加与 MCP 受控写；ADR-0020 为 2026-12-28 v1.0 复盘整改（目标/研究议程，不改语义）
  phase-reports/             R0–R5 报告、审查与返工记录、verify-r0/1/2/3/4/5 脚本
scripts/                     run-all.js（一条命令全量回归入口）、package-workbench.js（R5-5 Workbench 打包 + 启动冒烟）、scan-no-game-terms.js（静态扫描：游戏术语/引擎边界/MCP·Workbench 依赖围栏）、demo-three-cases.js（R5-1 三案例演示）
archive/
  legacy-chalk-m0-m4/        M0–M4 legacy 源码 + 61 项旧测试（只读基线）
  legacy-drpg-maker-2026-12-26.zip   旧 DRPG MAKER 只读快照
saves/                       CLI 手动保存输出目录（临时冒烟文件已清理）
```

## 从这里开始读

1. **[R3 阶段报告](docs/phase-reports/R3.md)**：R3 WBS、9 项验收、自验结果、实现偏差与 R4 遗留。
2. **[Host API v1 契约](docs/HOST-API-V1.md)**：15 方法、13 字段信封、Host 错误码、分页、路径沙箱、契约测试清单。
3. **[R3 冻结子集](docs/spec/CHALK-R3-SUBSET.md)**：模板/模块语法与语义、诊断与上限、MCP 只读骨架、Workbench 只读外壳。
4. **[R2 阶段报告](docs/phase-reports/R2.md)**：WBS/里程碑、9 项验收、特性矩阵、执行证据、审查与返工闭环（A01–A16）。
5. **[R2 冻结子集](docs/spec/CHALK-R2-SUBSET.md)**：R2 支持什么、不支持什么、查询 API 契约与错误码。
6. **[R1 阶段报告](docs/phase-reports/R1.md)**：8 项验收、真实输出、已知限制与 R2+ backlog。
7. **[R1 冻结子集](docs/spec/CHALK-R1-SUBSET.md)**：R1 到底支持什么、不支持什么。
8. **[项目企划书](docs/GRL-PROJECT-PLAN.md)**：§0 决策摘要、§5 阶段计划、§5.12 防跑偏机制。
9. **[Workbench 用户手册](docs/WORKBENCH-MANUAL.md)**：启动/打包（D11=B 本地 Web）、只读/可写模式与安全、界面、§6.6 七步旅程操作与排查。
10. **[MCP 接入说明](docs/MCP-INTEGRATION.md)**：协议面、工具与资源、`elicitation` 逐次确认与审计、安全限额、客户端配置形态；实测日志见 [MCP-SESSION-LOG.md](docs/MCP-SESSION-LOG.md)。
11. **[验收记录](docs/ACCEPTANCE.md)** 与 **[v1.0 发布说明](docs/RELEASE-NOTES-v1.0.md)**：A1–A18 逐条实测、已知限制对照、发布判定与未完成项处置。
12. **[文档索引](docs/README.md)**：区分当前主文档、R0–R5 产出、legacy 基线与需求原文。
13. **[CHALK 语言之书](docs/CHALK-BOOK.md)**：面向使用者的全书（5 部 16 章）；第 15 章「酒馆悬赏」是可实跑的完整案例（`node tests/book/verify-book.js` → `BOOK-VERIFY pass=22 fail=0`）。
14. **[CHALK 语言使用手册（网页教程）](docs/manual/index.html)**：W3C 技术报告版式的单页教程（侧栏目录、状态框、规范引用与可复跑示例）；14 章覆盖快速开始、语言核心（表/规则/约束/操作）、查询与视图、模块与模板、存档重放与迁移、四个入口、错误诊断、酒馆悬赏实战、边界与语法速查（`docs/manual/index.html`，零外部资源，可直接双击打开）。
15. **[技术纪录片《重新思考游戏开发：一种面向游戏规则的声明式语言》](video/chalk-documentary-1080p.mp4)**：20:00 / 1920×1080 / 30 FPS / H.264 + AAC 中文普通话旁白与中文字幕（[SRT](video/chalk-documentary.srt)）；78 个动态分镜覆盖「DSL 描述规则 → 解释器理解并执行 → 运行时成为游戏系统」三层叙事，核心案例为 `examples/battle` 实跑。配套：[项目研究报告](docs/VIDEO-RESEARCH.md)、[完整解说词](docs/VIDEO-SCRIPT.md)、[分镜表](docs/VIDEO-STORYBOARD.md)，可复现视频工程见 `video/`（`script.js` 唯一事实源、`scenes/*.js` 动态图形、`build.js` 渲染合成、`tts.py` 旁白、`audio_mix.py` 配乐、`export-docs.js` 文档导出）。
16. **[论文：面向游戏规则组合的声明式语言研究——以 CHALK 为例](docs/CHALK-PROJECT-MANAGEMENT-PAPER.md)**：按领导复盘意见重写。主线回到「游戏对象 → 基础规则 → 规则修饰与组合 → 规则求值与有效状态」，给出 v1.0 能力与缺口、Dota 2 式组合探针、与现有方案比较、证据边界与风险登记；工程落地（RACI/变更流程/门禁）降权为使用章节；[Word 版](docs/CHALK-PROJECT-MANAGEMENT-PAPER.docx) 可直接提交审阅。
17. **[CHALK v1.0 复盘与方向整改报告](docs/CHALK-1.0-REVIEW-RECTIFICATION.md)**：逐条核实领导复盘、审计核心开发文档、给出目标调整与四层模型、规则组合能力探针证据、v1.1 研究议程（BL-50…BL-55）与明确不做项；配套 [ADR-0020](docs/adr/0020-v1.0-review-goal-realignment.md) 与可复跑探针 [composition-probe](docs/phase-reports/composition-probe/README.md)。

## 下一步

- R5 已完成并内部关闭（2026-12-27）：R5-0…R5-8 全部落盘（验收记录 [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)、发布说明 [docs/RELEASE-NOTES-v1.0.md](docs/RELEASE-NOTES-v1.0.md)；自验 `node docs/phase-reports/verify-r5.mjs` → `R5 SELF-CHECK: 64 passed, 0 failed`、`node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=19 passed=19 failed=0`，见 [R5 报告](docs/phase-reports/R5.md) §5 R5-8 与 §7）。A1–A17 通过，A18 部分通过（真实第三方 AI 客户端联调未完成，按 LIM-09 / R6 `BL-35` 登记）；A13 未做跨平台换环境复跑（LIM-12）。
- **R5 严查修正（2026-12-27，已完成）**：①MCP 2026-07-28 协议对齐（勘误 E-11 / [ADR-0019](docs/adr/0019-R5-mcp-protocol-conformance-erratum.md)，`tests/mcp/run.js` 33/33、`tests/conformance/run.js` 514/514）；②测试临时目录清理加固（`tests/helpers/tmp-clean.js` + 17 处收尾替换 + `tests/run.js cleanup()` 修正 + `.gitignore` 兜底）；③`docs/CHALK-BOOK.md` 入册并新增 `tests/book/verify-book.js`（22/22）；④文档口径纠偏（运行环境 Node 22 LTS+ 实测 v22.23.4 与 v24.18.0，不使用 `node:test`）。**审计 P0 整改后为 514/514、R4 215/215，见 [AUDIT-P0.md](docs/phase-reports/AUDIT-P0.md)。上述 R5 严查修正与审计 P0 整改已一并落盘为提交（2026-12-27）。**
- 待项目方裁决：v1.0 退出/发布签字与外部独立评审（R6 `BL-40`）——二选一：接受 LIM-09 + `BL-35` 带已知限制发布，或延期补真实客户端联调；当前 [docs/RELEASE-NOTES-v1.0.md](docs/RELEASE-NOTES-v1.0.md) 为「候选发布（待项目方签字）」，另 [ADR-0019](docs/adr/0019-R5-mcp-protocol-conformance-erratum.md) 状态为 Proposed 待确认。**R5 内部关闭不等同于 v1.0 无条件完成**。
- 后续规划：新需求一律进 [docs/phase-reports/R6.md](docs/phase-reports/R6.md)（v1.1 backlog，24 条 = 原 18 条 + 2026-12-28 复盘整改 BL-50…BL-55），不在 R5 落地。v1.1 先做规则组合基准与外部对照，再决定模式/库 vs 语言构造，证据前不新增语法。

## 工作约束（已写死在企划书）

- 语言是唯一语义来源，解释器是唯一执行入口；CLI / Workbench / MCP 都只能调用同一个 Host API。
- Workbench 与 MCP 不解析 CHALK、不直接读写 `.chalk` / `.chalkc` / 存档文件、不绕过 COMMAND 与约束。
- 不把游戏专用概念（角色、技能、地图、金币等）做成语言内置关键字或运行时原语；案例只能使用同一语言、同一数据模型、同一解释器。
- 任何「已完成」声明都必须绑定可复跑命令与真实输出；测试不允许以 skipped 或删除断言伪装通过。
- R0 不写生产代码；R1 不写 Workbench / MCP 生产代码；R5 功能冻结。
