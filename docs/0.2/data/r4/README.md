# R4 元编程扩展证据（docs/0.2/data/r4）

对应：**R4（2026-12-31，R4 收口，Gate R4 达成）**——DEC-10 / DEC-14 → [14 立项书](../../14-R4-METAPROG-CHARTER.md)（v1.1）+ [ADR-0026](../../../adr/0026-r4-structured-field-block-args.md)（**Accepted**）+ [15 S-08 草案](../../15-SPEC-0.3-S08-DRAFT.md)（v1.3，历史工作稿）+ [0.3 单文件规范](../../../spec/CHALK-SPEC-v0.3.md) + [0.3 版本说明](../../../RELEASE-NOTES-v0.3.md)。**R4-0 立项；R4-1（ADR Accepted + S-08 草案）、R4-2（实现 RM-42）、R4-3（正式套件 `tests-v0.3/` T-40-01…12）、R4-4（RM-45 三臂成本对照）与 R4-5（规范收口 + T-41 发布校验 + Gate R4 判定）全部完成**。

## 1. 立项阶段证据（R4-0）

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [`rm40-probe.js`](rm40-probe.js) · [`rm40-probe.txt`](rm40-probe.txt) | 基线探针（loadModel 内存装载，0.1 / 0.2 双跑）：A 标识符实参模板通过；B 表体 `TABLE $t { $fields }` → `E_PARSE_EXPECTED`「期望列类型，实际 '}'」；C `APPLY T(X, { id Int PRIMARY KEY, hp Int })` → `E_PARSE_EXPECTED`「APPLY 实参只允许标识符或字面量，实际 '{'」；0.1 与 0.2 完全一致 | `node docs/0.2/data/r4/rm40-probe.js > docs/0.2/data/r4/rm40-probe.txt` |
| 14 立项书 | 范围/目标版本/设计草案 v1.0（§5 语法 EBNF、AST/展开算法、S-08-01…06 要点、错误码映射、版本与兼容）/H1–H4 与 NB 审查/I1–I5 映射/T-40-01…12 测试骨架/改动面/风险/§12 要点（已确认） | [../../14-R4-METAPROG-CHARTER.md](../../14-R4-METAPROG-CHARTER.md) |
| ADR-0026 | R4 元编程扩展：结构化字段块实参（0.3 edition，AST 层替换）；状态 **Accepted**（2026-12-31 负责人确认 14 §12 六项按建议默认） | [../../../adr/0026-r4-structured-field-block-args.md](../../../adr/0026-r4-structured-field-block-args.md) |

## 2. R4-1 / R4-2 证据（已落盘）

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [15 S-08 草案](../../15-SPEC-0.3-S08-DRAFT.md) | 0.3 规范增量草案 v1.1：S-08-01…06 条款、T-40 互查表（T-40-02/07/10 措辞与实现事实对齐）、错误码映射、版本与存档、R4-2 实现落点与 R4-3 套件落点（R4-5 收口并入 `CHALK-SPEC-v0.3.md`） | 工作稿；非发布规范 |
| [`rm42-summary.json`](rm42-summary.json) | 实现摘要：4 文件 +130/−15 行（逐文件）、常量（64/16/200/2000）、0 新错误码/关键字/API、探针 23/23、0.1 20/20、0.2 78/78、版本门控结论、待办 | 机器可读 |
| [`rm42-probe.js`](rm42-probe.js) · [`rm42-probe.txt`](rm42-probe.txt) | 实现探针（23 项全过）：0.1/0.2 拒绝 vs 0.3 接受、0.3 下 0.2 语言面（IF/ELSE、CLAMP）、字段块列序/键/`SAVE TABLE`/多 APPLY/嵌套转发/AST 白盒（`FieldBlock` + `ParamRef:block`）、块实参非法位置 `E_TEMPLATE_ARG`、64/65 边界（含未使用块实参）、体 201/深度 17 保持、语义错误透出（`E_SEM_DUPLICATE`/`E_TYPE_UNKNOWN`/`E_SEM_NO_KEY`/`E_SEM_UNDEFINED`）、`$c $ty` 兼容、与手写表规范化一致 + 两次装载一致 | `node docs/0.2/data/r4/rm42-probe.js > docs/0.2/data/r4/rm42-probe.txt` |
| [`rm42-reg-v01.txt`](rm42-reg-v01.txt) | `node scripts/run-all.js --with-verify`：**FULL-REGRESSION PASS suites=20 passed=20 failed=0**（elapsedMs=179985，R4-5 收口后复跑；含 R4 自验 73/0、R5 自验 64/0） | 0.1 冻结面不回归 |
| [`rm42-reg-v02.txt`](rm42-reg-v02.txt) | `node tests-v0.2/run.js`：**v0.2 SUITE suites=7 total=78 passed=78 failed=0**（elapsedMs=29432，R4-5 收口后复跑，含 T-35 发布校验） | 0.2 冻结面不回归 |

### 2.1 R4-3 证据（已落盘，2026-12-31）

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [`rm42-v03-suite.txt`](rm42-v03-suite.txt) | `node tests-v0.3/run.js` 全量输出（R4-5 刷新）：**v0.3 SUITE suites=2 total=18 passed=18 failed=0**（T-40-01…12 + T-41-01…06，elapsedMs=2099；R4-3 时为 suites=1 total=12） | `node tests-v0.3/run.js > docs/0.2/data/r4/rm42-v03-suite.txt` |
| [`rm42-landing-map.md`](rm42-landing-map.md) | 落点映射：S-08-01…06 ↔ T-40-01…12 ↔ 实现点 ↔ 夹具/证据；I1–I5 → T-40-11 断言；与 14 §8.2 骨架的两处措辞收窄（T-40-02 两个功能键仍 `E_SEM_DUPLICATE`；T-40-07 消息/related 口径） | 文档 |
| `tests-v0.3/` | 正式套件本体：[`run.js`](../../../../tests-v0.3/run.js)、[`t40-fieldblock.js`](../../../../tests-v0.3/t40-fieldblock.js)（T-40-01…12）、[`lib/harness.js`](../../../../tests-v0.3/lib/harness.js)、[`README.md`](../../../../tests-v0.3/README.md)、夹具 [`fixtures/t40/syntax.chalk`](../../../../tests-v0.3/fixtures/t40/syntax.chalk)（+`.chalkc`）与 [`fixtures/t40/base-block.chalk`](../../../../tests-v0.3/fixtures/t40/base-block.chalk)（+`.chalkc`，含规则/否定分层/视图/约束/操作/命令/`SAVE TABLE`） | `node tests-v0.3/run.js`；独立于 0.1 `tests/` 与 0.2 `tests-v0.2/` |

### 2.3 R4-4 证据（已落盘，2026-12-31）

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [`rm45-cost.md`](rm45-cost.md) | RM-45 三臂表达成本对照报告：任务与三臂、规模对照、行为等价、多维评价、结论 RES-09-07…10、**08 风格改动面统计**、复跑命令、自检 | 汇总节见 [09 §12](../../09-EXPRESSION-COST.md) |
| [`rm45-cost.js`](rm45-cost.js) · [`rm45-cost.json`](rm45-cost.json) | 对照脚本与结果：三臂计数（行数/字符/声明/副本）+ 行为等价（6 表查询 + 4 `Power` 关系 + 4 次 `Hit` 命令，输出 sha256 三臂相同 `8693e8f1…`）+ 维护实验（改一处公式生效表数 A 1/4、B 1/4、C **4/4**；新增第 5 张实体表 +23/+26/**+1** 有效行） | `node docs/0.2/data/r4/rm45-cost.js > docs/0.2/data/r4/rm45-cost.json`（退出码 0 = 全过） |
| `docs/0.2/data/r4/cost/` | 三臂样本：`arm-a-hand/system.chalk`（手写多表 125 行/104 有效行）、`arm-b-whole/system.chalk`（多整表模板 121/113）、`arm-c-block/system.chalk`（字段块模板 37/**31**）+ 共用 `content.chalkc` | 三臂在 0.3 下评估；C 仅 0.3 可装载（0.1/0.2 `E_PARSE_EXPECTED`） |

### 2.4 实现落点（R4-2）

| 文件 | 改动 | 行号锚点 |
|---|---|---|
| `src/core/lang.js` | `EDITIONS` 增 `'0.3'`（`languageVersion: "0.3"`，`reserved: ['IF','ELSE']`）；`is02()` =「具备 0.2 语言面」（0.2 / 0.3）；新增 `is03()` | L24 / L50 / L51 |
| `src/core/ast.js` | 新增 `Ast.FieldBlock(items, span)` | L59 |
| `src/core/parser.js` | `parseApplyArg` 0.3 下遇 `{` → `parseFieldBlock()`；`parseTableDecl` 模板体内表体条目位块形参 `ParamRef(mode='block')`（带 `$c $ty` 兼容前瞻） | L294 / L306–L339 / L387 |
| `src/sema/template.js` | `MAX_FIELD_BLOCK_ITEMS = 64`；`FieldBlock` 实参绑定与上限检查；`cloneDecl(TableDecl)` 按序拼入块内列（保留块内 `span` + `expandedFrom`）与键条目；块实参用于名称/表达式/目标/`LIMIT` 等非法位置 → `E_TEMPLATE_ARG` | L12 / L307 / L451–L456 |

不改：`lexer.js`、`analyzer.js`、`eval.js`、`runtime.js`、`prove.js`、`canonical.js`、`loader.js`、`persist/save.js`、`host/api.js`、`mcp/`、`workbench/`。

### 2.5 R4-5 证据（规范收口与 Gate R4，已落盘，2026-12-31）

| 文件 | 内容 | 复跑命令 / 说明 |
|---|---|---|
| [`../../../spec/CHALK-SPEC-v0.3.md`](../../../spec/CHALK-SPEC-v0.3.md) | 0.3 单文件规范：卷 A 承载 S-08-01…06（A.1–A.9）+ 卷 B 逐字内嵌 `CHALK-SPEC-v0.2.md` 全文（`BEGIN/END SPEC-V0.2 VERBATIM` 唯一；逐字比对相等，78733 字符） | 由 T-41-01/02 机器校验（`tests-v0.3/t41-release.js`） |
| [`../../../RELEASE-NOTES-v0.3.md`](../../../RELEASE-NOTES-v0.3.md) | 0.3 版本说明（内部版本、未对外发布）：交付物、快速开始、0.2 → 0.3 启用与迁移、验证结论、已知限制、证据索引 | 由 T-41-03 机器校验（章节 / 关键词 / 链接目标） |
| [`rm42-v03-suite.txt`](rm42-v03-suite.txt) | `node tests-v0.3/run.js` 全量输出：**v0.3 SUITE suites=2 total=18 passed=18 failed=0**（T-40 12 + T-41 6） | `node tests-v0.3/run.js > docs/0.2/data/r4/rm42-v03-suite.txt` |
| [`rm42-reg-v01.txt`](rm42-reg-v01.txt) · [`rm42-reg-v02.txt`](rm42-reg-v02.txt) | R4-5 收口后复跑：0.1 全量 **20/20**、0.2 套件 **78/78** | `node scripts/run-all.js --with-verify` / `node tests-v0.2/run.js` |
| [`rm42-summary.json`](rm42-summary.json) | `schema: chalk-rm42-evidence/2`：`stage` 含 R4-5；新增 `suiteV03Release`（T-41 6/6）、`suiteV03Combined`（18/18）、`release`（规范 / 发布说明 / 逐字相等 / cli 用法）与 `gateR4`（5 条判据全 `met:true`、`status:"达成"`）、`followUps`（非 Gate 后续） | 机器可读 |
| [`rm42-landing-map.md`](rm42-landing-map.md) | §5 增 R4-5 规范收口落点（T-41 ↔ 规范 / 发布说明 / 版本口径 / Gate R4） | 文档 |
| `src/cli.js` | 用法文案同步 `--lang <0.1\|0.2\|0.3>`（功能 R4-2 即支持 0.3；默认仍 0.1） | T-41-04 校验用法与默认版本 |

## 3. 待落盘证据

无（R4-5 已落盘，见 §2.5）。非 Gate 后续项（0.3 发布包 / 示例迁移 / Rider 插件 0.3 语法支持；R5 可见性 H1 与 J3 工具 RM-52）记 `rm42-summary.json` 的 `followUps`。

## 4. 关键结论（R4-1/R4-2，2026-12-31）

- **承载版本**：新开 **0.3 edition**（`languageVersion: "0.3"`，0.3 ⊇ 0.2，默认仍 0.1；0.1 / 0.2 冻结面零改动）；同一写法在 0.1 / 0.2 下保持被拒（`E_PARSE_EXPECTED`，见 `rm42-probe.txt`）。
- **范围**：字段块只用于 `TABLE` / `SAVE TABLE` 新建表（列 + 键）；`TYPE` 结构值维持 DEC-13（LIM-03）；不追加已定义表（NB-08）。
- **语法**：`APPLY T(name, { Field Type [PRIMARY KEY], KEY(a,b) ... })` + 模板体 `TABLE $t { $fields }`（可与字面列混写、每表至多一处块形参；空块拒绝）；`$c $ty` 既有参数列名/类型形态在 0.3 下仍合法（前瞻消歧，0.3 ⊇ 0.2）。
- **硬边界**：H1–H4 全过、NB-02/03/05/06/08 不触碰；**0 新关键字、0 新错误码、0 新 Host API**；新增 `MAX_FIELD_BLOCK_ITEMS = 64`（每块书写条目数：列 + 显式 `KEY(...)`；超限 `E_TEMPLATE_LIMIT`，绑定处含未使用块实参），既有 16 / 200 / 2000 保留。
- **诊断**：生成表与手写同字段表在 analyzer / eval / prove / canonical / save 层等价；块内列/键/类型名原样注入（调用方作用域），模板内同名声明卫生改名不捕获；拼入列保留块内 `span` + `expandedFrom`，`message` 带「模板 T 展开产物:」前缀，`related` 含 `expansion`（+ `template-decl`）。
- **改动面（实测）**：4 文件 **+130 / −15 行**（`lang.js` +10/−2、`ast.js` +2/−0、`parser.js` +51/−0、`template.js` +67/−13）；落在立项预估 +130…160 行内；analyzer/eval/lexer/runtime/prove/canonical/save/host 零改动。
- **成本对照（R4-4，2026-12-31）**：字段块模板把「共享行为 + 异构字段集」的表达成本从 4 份降到 1 份——有效行 31 vs 手写 104（−70.2%）/ 多整表模板 113（−72.6%）；非空白字符 931 vs 1619（−42.5%）；行为副本 4→1、改一处生效表数 4/4（A/B 1/4）、新增实体表 +1 行（A +23 / B +26）；共享字段声明 4/4/4 持平（无优势）；B 与 C 边界互补（同构字段集 B 省、异构字段集 C 省）；详见 [rm45-cost.md](rm45-cost.md) 与 [09 §12](../../09-EXPRESSION-COST.md)。

## 5. 门禁（R4 收口，2026-12-31）

- `node tests-v0.3/run.js`：**v0.3 SUITE suites=2 total=18 passed=18 failed=0**（T-40 12 + T-41 6；`rm42-v03-suite.txt`）。
- `node docs/0.2/data/r4/rm45-cost.js`：退出码 **0**（三臂 validate 通过、10 查询 + 4 命令输出 sha256 一致、维护实验与扩展实验均通过；`rm45-cost.json`）。
- `node docs/0.2/data/r4/rm42-probe.js`：**pass=23 fail=0**。
- `node tests-v0.2/run.js`：**78/78**（`rm42-reg-v02.txt`，R4-5 收口后复跑；0.2 冻结面与发布物料不变）。
- `node scripts/run-all.js --with-verify`：**20/20 PASS**（`rm42-reg-v01.txt`，R4-5 收口后复跑；注：项目内 `.chalk-tmp/*-<pid>` 遗留测试临时目录已清理，避免已知 OBS-26-01 的 pid 复用残留导致偶发假失败）。
- `node scripts/check-doc-links.js`：见 §6；`node scripts/scan-no-game-terms.js`：见 §6。
- **Gate R4 达成**（判定见 [14 §8.4](../../14-R4-METAPROG-CHARTER.md) 与 [10 §6](../../10-ROADMAP.md)；机器可读判据见 `rm42-summary.json` `gateR4`）。后续：R5 宿主能力（可见性 H1、J3 工具 RM-52）与非 Gate 后续项（0.3 发布包 / 示例迁移 / 插件 0.3 语法支持）。

## 6. 文档门禁回填（R4-5，2026-12-31）

- `node scripts/check-doc-links.js`：`DOC-LINKS files=190 checked=1195 broken=0`（PASS）。
- `node scripts/scan-no-game-terms.js`：`SCAN PASS files=26 hits=0`。
- `node tests-v0.3/run.js`：**18/18**（elapsedMs=2099）；`node tests-v0.2/run.js`：**78/78**（elapsedMs=29432）；`node scripts/run-all.js --with-verify`：**20/20**（elapsedMs=179985）。
