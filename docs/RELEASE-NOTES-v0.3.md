# CHALK 0.3 版本说明（Version Notes — 内部发布）

| 项 | 值 |
|---|---|
| 版本 | **0.3**（0.3 规范版本**内部发布**：R4-5 收口 + R4 后续发布包，2026-12-31；0.x 期间属**内部版本，未对外发布**，**不是 1.0、不是正式发布**；默认语言版本仍为 0.1；版本口径见 [VERSIONING.md](VERSIONING.md)） |
| 语言版本字段 | `languageVersion = "0.3"`（0.1 为 `"0.9-r1"`、0.2 为 `"0.2"`、0.4 为 `"0.4"`；`format` / `formatVersion` / `schemaVersion` / `systemVersion` 不变，存档信封不增字段） |
| 规范 | [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)（`SPEC-VERSION: 0.3`、`RELEASED: 2026-12-31`；**单文件**：卷 A 0.3 增补条款 S-08 + 卷 B v0.2 规范全文逐字内嵌，卷 B 内含其 v0.1 冻结基线全文） |
| 增量原件 | [0.2/15-SPEC-0.3-S08-DRAFT.md](0.2/15-SPEC-0.3-S08-DRAFT.md)（R4 工作稿；R4-5 收口并入单文件规范，保留为历史记录） |
| 基线 | [spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)（0.2 内部发布）与 [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md)（FROZEN 2026-12-27）**冻结面零改动**（DEC-04）；0.4 规范 [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 为 R5-2 内部收口的下一语言版本（未对外发布，不属 0.3 发布物料） |
| 默认语言版本 | **仍为 0.1**（`--lang 0.3` / `CHALK_LANG=0.3` / `createHost({ lang: '0.3' })` 显式启用；一个进程只跑一个版本） |
| 发布状态 | **内部发布（内部版本，未对外发布）**：0.3 发布包 `node scripts/package-release-03.js` → `dist/chalk-0.3.0/`（`MANIFEST.json`）+ `dist/chalk-0.3.0.zip`，包自包含（`docs` 全量 + `tests-r5` + `prototypes` + `examples-v0.3` + 手册页；不含 `docs/audit` 过程审计），并在 zip 解压副本上冒烟 10 步（0.1 / 0.2 / 0.3 validate + 0.3 字段块命令执行 + 0.2 边界演示 + 包内 0.2 套件 78/78 + 包内 R5 套件 34/34 + 包内 0.3 核心套件 18/18 + 包内文档链接 0 断链 + Workbench 手册页在位）；0.3 最小示例 `examples-v0.3/` 已提供；Rider 插件 0.3 语法支持仍为后续任务（不在 Gate R4）；0.2 发布物料保持原样可复跑 / 可复建 |
| 运行环境 | Node.js 22 LTS 及以上；零第三方依赖、无根 `package.json` / `node_modules`、CommonJS；测试为自建零依赖 runner |
| 实测平台 | Windows 10；Linux / macOS 未实测（LIM-12） |

## 1. 0.3 做了什么

0.3 是 R4 元编程扩展第一波（DEC-10 / DEC-14 立项，[14 立项书](0.2/14-R4-METAPROG-CHARTER.md)、[ADR-0026](adr/0026-r4-structured-field-block-args.md) Accepted）的语言版本承载：在 0.2 冻结面上**只新增一类语言表面——结构化字段块实参（S-08）**，0.3 ⊇ 0.2；规范于 R4-5 收口为单文件，R4 后续补齐 0.3 发布包与发布说明（本文件），完成 **0.3 内部发布**。

**语言表面（0 新错误码、0 新关键字、0 新 Host API 方法）**

- **S-08-01 字段块实参**（规范卷 A §A.2）：`APPLY` 实参第 4 种形态 `FieldBlock`：`APPLY StatsTable(HeroStats, { id Int PRIMARY KEY, hp Int, atk Int })`；块内条目与表体同形（列声明 / `PRIMARY KEY` / `KEY(a, b)`）；分隔符 `,` / `;` 可省；空块 `{}` → `E_PARSE_EXPECTED`；块内不接受 `$param` / 字面量作列名。
- **S-08-02 表字段块形参**（§A.2）：模板体内 `TABLE $t { $fields }`、`SAVE TABLE $t { $fields }` 可在字段列表条目位写 `$param`（可与字面列 / `KEY` 子句混写，每表至多一处）；`$c $ty` 既有参数列名 / 类型形态在 0.3 下保留。
- **S-08-03 展开语义**（§A.3）：装载期（AST 层）把块内列与键按书写顺序结构化拼入 `TableDecl`，不拼字符串、不二次解析、不递归求值；块可经嵌套 `APPLY` 转发；生成表与手写同字段表在 analyzer / eval / prove / canonical / save 层等价，下游零改动；键序为「块内键 → 模板体字面键」，键写法二者择一，多键仍由既有 `E_SEM_DUPLICATE` 拒绝。
- **S-08-04 卫生与作用域**（§A.4）：块内列名 / 键名 / 类型名原样注入（调用方作用域）；模板体内同名声明经卫生改名不捕获；拼入项保留块内 `span` 与 `expandedFrom`，诊断照 TPL-10。
- **S-08-05 有界与错误码**（§A.5）：新增 `MAX_FIELD_BLOCK_ITEMS = 64`（每块书写条目数，超限 `E_TEMPLATE_LIMIT`，未使用的块实参也检查）；既有 `MAX_TEMPLATE_DEPTH = 16`、`MAX_TEMPLATE_BODY = 200`、`MAX_GENERATED_DECLS = 2000` 保留；沿用既有错误码（`E_PARSE_EXPECTED` / `E_TEMPLATE_ARG` / `E_TEMPLATE_LIMIT` / `E_SEM_DUPLICATE` / `E_SEM_NO_KEY` / `E_SEM_UNDEFINED` / `E_TYPE_UNKNOWN`）。
- **S-08-06 版本与存档**（§A.6）：0.3 新写档 `languageVersion: "0.3"`；读 0.1 / 0.2 档 → `E_SAVE_FORMAT`（J1，不新增错误码）；**J3 离线重标工具已由 R5-3 / RM-52 提供**（`scripts/save-relabel.js`：0.2→0.3、0.2→0.4、0.3→0.4 语义未变升档；0.1→0.2+ 与降级 `E_MIGRATION_OP`；独立离线脚本，不在 0.3 语言面、不进 CLI/Host）；`.chalkc` 内容包无版本字段，不变；默认语言版本仍 0.1。

**实现与改动面**

- `src/` 4 文件 **+130 / −15 行**（R4-2，语言层）：`src/core/lang.js`（edition 0.3、`is02()` = 具备 0.2 语言面、`is03()`）、`src/core/ast.js`（`FieldBlock`）、`src/core/parser.js`（`parseFieldBlock`、表体块形参）、`src/sema/template.js`（`MAX_FIELD_BLOCK_ITEMS = 64`、块绑定与 `cloneDecl` 结构化拼接）；`lexer` / `analyzer` / `eval` / `runtime` / `prove` / `canonical` / `save` / `host` / `mcp` / `workbench` 零改动。R5 期间语言层新增 0.4 edition（`lang.js`）与可见性谓词、存档层新增 `src/persist/relabel.js`（J3），均不影响 0.1 / 0.2 / 0.3 既有语义。
- `src/cli.js` 用法文案同步为 `--lang <0.1|0.2|0.3|0.4>`（0.3 功能在 R4-2 即已支持；R5-2 增 0.4 选项）。
- 发布物料（R4 后续）：`scripts/package-release-03.js`（0.3 打包脚本，独立于 0.2 的 `scripts/package-release.js`）；`tests-v0.3/t42-package.js`（T-42 发布包校验 8 用例）；`docs/0.2/data/release-0.3/`（证据）。

**交付物**

| 交付 | 位置 | 状态 |
|---|---|---|
| 0.3 单文件规范 | [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md)（卷 A S-08 + 卷 B v0.2 全文逐字内嵌） | 内部发布（2026-12-31） |
| 0.3 版本说明 | 本文件 | 内部发布（内部版本，未对外发布） |
| 0.3 测试套件 | [tests-v0.3/](../tests-v0.3/README.md)：T-40 结构化字段块实参（12）+ T-41 规范与发布校验（6）+ T-42 发布包与发布校验（8）→ **26/26** | 独立于 `tests/` 与 `tests-v0.2/` |
| 0.3 最小示例 | [../examples-v0.3/README.md](../examples-v0.3/README.md)：`library/system.chalk` + `library/content.chalkc`（字段块模板 `Ledger` 生成 `Loan` / `Reserve` 两张存档表 + 规则 / 视图 / 约束 / 操作 / 命令） | 已随包（`examples-v0.3/`） |
| 0.3 发布包 | `node scripts/package-release-03.js` → `dist/chalk-0.3.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest` + `languageVersions` + `layout` + `verify`）+ `dist/chalk-0.3.0.zip`（条目 = 文件数 + MANIFEST）；`dist/` 不入库、可复建 | 打包后在 zip 解压副本上冒烟 10 步（`PACK PASS` / `PACK SMOKE`：5 步既有 + 包内 0.2 / R5 / 0.3 核心套件 + 文档链接 + 手册页） |
| J3 离线重标工具（R5-3/RM-52） | `scripts/save-relabel.js`（`src/persist/relabel.js` 纯内存内核） | 已完成（0.2→0.3 / 0.2→0.4 / 0.3→0.4） |
| 成本对照（RM-45） | [rm45-cost.md](0.2/data/r4/rm45-cost.md) / [09 §12](0.2/09-EXPRESSION-COST.md)：三臂 104 / 113 / 31 有效行；行为等价 sha256 一致；改动一处 4/4 vs 1/4；新增实体表 +1 vs +23/+26 | 完成（R4-4） |
| 证据 | [data/release-0.3/README.md](0.2/data/release-0.3/README.md)（`rel03-summary.json`、`rel03-pack.txt`、`rel03-v03-suite.txt`、`rel03-v02-suite.txt`、`rel03-v01-full-reg.txt`、`rel03-landing-map.md`）；R4 证据 [data/r4/README.md](0.2/data/r4/README.md)；R5 证据 [data/r5/README.md](0.2/data/r5/README.md) | 已落盘 |
| Rider 插件 | **0.2.1**（支持 0.2 语言面）；**不识别 0.3 字段块语法**（后续任务，非 Gate R4） | 未纳入 0.3 |

**未纳入 0.3**（见规范卷 A §A.8）：条件 / 效果 / 语句块片段；编译期条件 / 迭代（RM-43 挂账）；通用宏（RM-44 挂账）；`TYPE` 结构值（DEC-13 维持 LIM-03）；已定义表追加字段组（NB-08）；文本宏 / 二次解析（NB-03）；运行期 `eval`（NB-01）；J2 双版本并存（DEC-16）；可见性 / 隐藏信息（R5：H1 宿主读时过滤、H2 语言谓词为 0.4 edition；0.3 不含）；Rider 插件 0.3 语法支持（后续任务）。

## 2. 快速开始

```bash
# 1) 0.3 套件（独立于 0.1 tests/ 与 0.2 tests-v0.2/）—— 期望 v0.3 SUITE suites=3 total=26 passed=26 failed=0
node tests-v0.3/run.js

# 2) 0.2 套件（0.2 冻结面）—— 期望 78/78
node tests-v0.2/run.js

# 3) 0.1 全量回归（0.1 冻结面 20 项口径不变）—— 期望 20/20
node scripts/run-all.js --with-verify

# 4) R5 套件（宿主可见性 H1 + 语言可见性 H2 + J3 离线重标）—— 期望 34/34
node tests-r5/run.js

# 5) 用 0.3 语言版本跑通最小示例（默认仍是 0.1；examples-v0.3/library 随仓库与发布包提供）
node src/cli.js validate --lang 0.3 --system examples-v0.3/library/system.chalk --content examples-v0.3/library/content.chalkc
node src/cli.js query --lang 0.3 --system examples-v0.3/library/system.chalk --content examples-v0.3/library/content.chalkc --query "SELECT * FROM OpenLoan"
node src/cli.js explain --lang 0.3 --system examples-v0.3/library/system.chalk --content examples-v0.3/library/content.chalkc --command renew --args '{"loan":1,"extra":3}'
CHALK_LANG=0.3 node src/cli.js run --system examples-v0.3/library/system.chalk --content examples-v0.3/library/content.chalkc --command renew --args '{"loan":1,"extra":3}' --dry-run

# 6) 生成 0.3 发布包（dist/chalk-0.3.0/ + dist/chalk-0.3.0.zip；含 MANIFEST；自包含 docs 全量 + tests-r5 + prototypes；在 zip 解压副本上冒烟 10 步）
node scripts/package-release-03.js
#    解压后独立自验（把 dist/chalk-0.3.0.zip 解压到任意目录后在该目录执行；期望全绿）：
#    node tests-v0.3/run.js（26/26）；node tests-v0.2/run.js（78/78）；node tests-r5/run.js（34/34）
#    node scripts/run-all.js --with-verify（20/20）；node scripts/check-doc-links.js（0 断链）

# 7) J3 离线重标（语义未变档 0.2/0.4 → 0.3，示例）
node scripts/save-relabel.js --save <旧档.json> --to 0.3 --out <新档.json> --json

# 8) 文档门禁
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
```

0.3 规范要点速查：[spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md) 卷 A（A.1 范围与变更摘要 / A.2 语法 / A.3 展开语义 / A.4 卫生与作用域 / A.5 有界与错误码 / A.6 版本与存档 / A.7 测试互查 / A.8 未纳入项 / A.9 变更记录）。

## 3. 0.2 → 0.3 启用与迁移

### 3.1 启用 0.3

| 入口 | 0.1（默认） | 0.2 | 0.3 |
|---|---|---|---|
| CLI | `node src/cli.js ...` | `node src/cli.js --lang 0.2 ...` | `node src/cli.js --lang 0.3 ...` |
| 环境变量 | 不设 / `CHALK_LANG=0.1` | `CHALK_LANG=0.2` | `CHALK_LANG=0.3` |
| Host API | `createHost(...)` | `createHost({ lang: '0.2' })` | `createHost({ lang: '0.3' })` |

默认仍是 0.1；0.3 是 0.2 的超集，0.2 写法（`IF / ELSE`、`MAX / MIN / CLAMP`）在 0.3 下同样有效；同一字段块写法在 0.1 / 0.2 下被拒（`E_PARSE_EXPECTED`），必须显式选择 0.3。

其他入口：MCP 用 `CHALK_LANG=0.3`（装载根用 `CHALK_ROOT=<dir>`；工具调用经 Host API，不直接读文件）；Workbench 启动加 `--lang 0.3`（或环境变量 `CHALK_LANG=0.3`），`POST /api/invoke` 透传 Host API；Workbench 默认只读，写操作需显式开启并逐次确认。三者与 CLI 走同一 Host API、同一信封。

### 3.2 用法：「多张同构或部分同字段表」→ 一张模板 + 字段块实参

```chalk
# 0.2 写法（每张表一份整表模板；字段集一变就要改模板或调用点）
TEMPLATE HeroStats($name) BEGIN
  TABLE $name { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int }
END
TEMPLATE BossStats($name) BEGIN
  TABLE $name { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int, rage Int }
END

# 0.3 写法（模板体只写一次字段块形参；字段集由 APPLY 的字段块给出）
TEMPLATE StatsTable($name, $fields) BEGIN
  TABLE $name { $fields }
END
APPLY StatsTable(HeroStats, { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int })
APPLY StatsTable(BossStats, { id Int, hp Int, max_hp Int, atk Int, def Int, rage Int, KEY(id) })
```

要点：字段块只在 `APPLY` 实参位置（含模板体内嵌套 `APPLY` 实参位）；模板体内 `TABLE` / `SAVE TABLE` 字段列表条目位写 `$fields`（可与字面列混写，每表至多一处）；块内列名 / 键名 / 类型名按调用方作用域原样注入，模板体内同名声明已经卫生改名不会捕获；键写法二者择一（`PRIMARY KEY` 列或 `KEY(...)`），生成多个功能键仍会被既有规则拒绝（`E_SEM_DUPLICATE`，诊断带「模板 T 展开产物:」前缀、块内条目 `span` 与 `related: expansion,template-decl`）；块内条目数 ≤ 64；空块拒绝。

### 3.3 存档、内容包与工具

- **0.3 存档**：0.3 引擎新写档 `languageVersion: "0.3"`；读 0.1 / 0.2 档 → `E_SAVE_FORMAT`（J1）。语义未变旧档用 **J3 离线重标**（R5-3 / RM-52 已提供）：`node scripts/save-relabel.js --save <旧档> --to 0.3 --out <新档>`（或 `--in-place` / `--dry-run`；`--dry-run` 可单独使用，不写文件；`--root <dir>` 是相对路径解析基准、不是安全沙箱，输出路径可指向任意位置；非 `--json` 时错误写 stderr，`--json` 时 13 字段信封写 stdout；同版本已是目标版本时不写文件并输出 `unchanged:` 说明）；仅 `0.2→0.3`、`0.2→0.4`、`0.3→0.4` 语义未变升档，只改 `languageVersion` + 重算 `checksum`；`0.1→0.2+` 语义变化档与降级拒绝 `E_MIGRATION_OP`；重标后由目标版本引擎 `save.load` / `save.replay` 校验；语义已变档按 0.3 规则重建后新建档。详见 [18 号设计书](0.2/18-R5-SAVE-RELABEL.md)。
- **内容包**：`.chalkc` 无版本字段，原样可用。
- **工具**：Rider / IDEA 插件 0.2.1 支持 0.2 语言面；0.3 字段块语法暂仅 CLI / Host 核心支持（插件 0.3 语法支持为后续任务）。

## 4. 验证与验收结论

| 验证项 | 结论 | 证据 |
|---|---|---|
| 0.3 套件 `node tests-v0.3/run.js` | **26/26**（T-40 12 + T-41 6 + T-42 8） | `data/release-0.3/rel03-v03-suite.txt` |
| T-41 规范与发布校验 | 卷 B 与 v0.2 逐字相等、卷 A 条款齐备、发布说明与版本口径同步、0.1/0.2 冻结面保持、Gate R4 判据 | `tests-v0.3/t41-release.js` |
| T-42 发布包与发布校验 | MANIFEST schema/版本/逐文件 SHA-256/`filesDigest` 重算/必含与排除（自包含 docs 全量 + `tests-r5` + `prototypes` + `examples-v0.3`；不含 `docs/audit`）/zip 条目 = 文件数 + MANIFEST；包内冒烟 10 步；发布说明内部发布口径；版本口径同步；0.1/0.2 冻结面；证据在位 | `tests-v0.3/t42-package.js`、`data/release-0.3/rel03-pack.txt` |
| 发布包 | `node scripts/package-release-03.js` → `dist/chalk-0.3.0/` + `dist/chalk-0.3.0.zip`；`PACK PASS` + `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok doc-links=ok manual-html=ok`（10 步：5 步既有 + 包内 0.2 套件 78/78 + R5 套件 34/34 + 0.3 核心套件 18/18 + 文档链接 0 断链 + 手册页在位） | `data/release-0.3/rel03-pack.txt`、`rel03-summary.json` |
| 0.2 套件 `node tests-v0.2/run.js` | **78/78**（0.2 冻结面与发布物料不动） | `data/release-0.3/rel03-v02-suite.txt` |
| 0.1 全量 `node scripts/run-all.js --with-verify` | **20/20**（0.1 冻结面不动） | `data/release-0.3/rel03-v01-full-reg.txt` |
| R5 套件 `node tests-r5/run.js` | **34/34**（T-51 15 + T-52 12 + T-53 7） | `data/r5/rm52-suite.txt` |
| 规范逐字内嵌 | 卷 B === `CHALK-SPEC-v0.2.md` 全文（78733 字符） | T-41-01 |
| 探针（R4-2） | 23/23 | `data/r4/rm42-probe.txt` |
| 表达成本对照（RM-45） | 有效行 31 vs 104 / 113（−70.2% / −72.6%）；行为等价 sha256 一致；改一处 4/4 vs 1/4；新增实体表 +1 vs +23/+26 | `data/r4/rm45-cost.md`、09 §12 |
| 文档门禁 | `check-doc-links` 0 断链、`scan-no-game-terms` 0 命中 | `data/release-0.3/README.md` |

**Gate R4 判据**（[10-ROADMAP.md](0.2/10-ROADMAP.md) §6，R4-5 判定）：至少 1 项缺口扩展以「新规范条款 + 新测试 + 全量回归 + 成本对照」落地；其余项有决策记录（做 / 不做 / 延期）。
① 新规范条款＝卷 A S-08-01…06（本文件与单文件规范）；② 新测试＝`tests-v0.3/` T-40 12/12 + T-41 6/6（Gate R4 判定时 0.3 套件 18/18；R4 后续增 T-42 发布包 8 项后为 **26/26**）；③ 全量回归＝0.1 20/20、0.2 78/78、0.3 26/26；④ 成本对照＝RM-45 三臂对照（09 §12）；⑤ 其余项决策记录＝RM-43 / RM-44 不做 + 复核条件（14 §2.2）。**Gate R4 达成；R4 后续 0.3 发布包完成后 0.3 内部发布。**

## 5. 已知限制与残余

| 项 | 说明 |
|---|---|
| 0.3 内部发布口径 | 0.3 为**内部发布**（内部版本，**未对外发布**）；0.x 期间不得称 1.0 / 正式发布 / 已发布；默认语言版本仍 0.1（`--lang 0.3` / `CHALK_LANG=0.3` / `createHost({lang:'0.3'})` 显式启用） |
| 0.3 发布物料 | 发布包与发布说明已完成（`scripts/package-release-03.js`、`RELEASE-NOTES-v0.3.md`）；发布包自包含（`docs` 全量 + `tests-r5` + `prototypes` + `examples-v0.3` + 手册页），解压后可直接跑 `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链；0.3 最小示例 `examples-v0.3/` 已提供（`library` 闭环）；Rider 插件 0.3 语法支持仍为后续任务；0.2 发布物料保持原样；0.4 发布包未做（0.4 规范仅 R5-2 内部收口） |
| 字段块范围 | 仅用于 `TABLE` / `SAVE TABLE` 新建表的列与键；不改已定义表（NB-08）、不做 `TYPE` 结构值（DEC-13 / LIM-03）；块内条目 ≤ 64、每表至多一处块形参 |
| 键规则 | 每表仍恰有一个功能键；块内 `PRIMARY KEY` 与 `KEY(...)`、块内键与表体字面键不得并存（`E_SEM_DUPLICATE`） |
| 存档迁移 | J1 拒读 0.1 / 0.2 档；J3 离线重标由 R5-3 / RM-52 提供（`scripts/save-relabel.js`），仅语义未变升档（`0.2→0.3` / `0.2→0.4` / `0.3→0.4`），语义已变档不自动迁移 |
| 平台与工具 | 仅在 Windows 10 + Node 22 实测（LIM-12）；Rider 插件 0.2.1 不识别 0.3 字段块语法；`dist/` 发布产物不入库（可复跑 `scripts/package-release-03.js` 重建） |
| 历史限制 | 0.1 限制见 [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) §4；0.2 限制见 [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md) §5；0.3 未撤销其中任何一项 |

## 6. 证据索引

| 内容 | 位置 |
|---|---|
| 0.3 单文件规范 | [spec/CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md) |
| 0.3 增量工作稿（R4-1…R4-5） | [0.2/15-SPEC-0.3-S08-DRAFT.md](0.2/15-SPEC-0.3-S08-DRAFT.md) |
| R4 立项书 / ADR | [0.2/14-R4-METAPROG-CHARTER.md](0.2/14-R4-METAPROG-CHARTER.md) · [adr/0026-r4-structured-field-block-args.md](adr/0026-r4-structured-field-block-args.md) |
| 决策清单 DEC-01…24 | [0.2/11-DECISIONS.md](0.2/11-DECISIONS.md) |
| 路线图与 Gate R4 | [0.2/10-ROADMAP.md](0.2/10-ROADMAP.md) |
| 0.3 发布证据（R4 后续） | [0.2/data/release-0.3/README.md](0.2/data/release-0.3/README.md)（`rel03-summary.json`、`rel03-pack.txt`、`rel03-v03-suite.txt`、`rel03-v02-suite.txt`、`rel03-v01-full-reg.txt`、`rel03-self-in-package.txt`、`rel03-landing-map.md`） |
| R4 证据索引 | [0.2/data/r4/README.md](0.2/data/r4/README.md)（含 `rm42-summary.json`、`rm42-v03-suite.txt`、`rm42-landing-map.md`、`rm42-reg-v01.txt`、`rm42-reg-v02.txt`、`rm42-probe.*`、`rm45-cost.*`、`cost/`） |
| R5 证据索引 / J3 设计书 | [0.2/data/r5/README.md](0.2/data/r5/README.md) · [0.2/18-R5-SAVE-RELABEL.md](0.2/18-R5-SAVE-RELABEL.md) |
| 0.3 测试套件说明 | [tests-v0.3/README.md](../tests-v0.3/README.md) |
| R5 测试套件说明 | [tests-r5/README.md](../tests-r5/README.md) |
| 表达成本对照 | [0.2/09-EXPRESSION-COST.md](0.2/09-EXPRESSION-COST.md) §12 |
| 0.2 基线版本说明与规范 | [RELEASE-NOTES-v0.2.md](RELEASE-NOTES-v0.2.md) · [spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md) |
| 0.1 冻结基线 | [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) · [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) |
| 版本口径 | [VERSIONING.md](VERSIONING.md) |
