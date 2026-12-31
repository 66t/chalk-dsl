# A2 规范符合性审计报告（2026-12-31）

- 审计角色：独立审计智能体 A2（规范符合性审计员）；只读仓库，未修改仓库源码，未 git 提交。
- 审计基线：`git log` 头提交 `3496715`（工作区仅 `docs/audit/` 为未跟踪目录）。
- 临时探针目录：`C:/Users/pc/AppData/Local/Temp/chalk-audit/a2/`（JSON 输出、探针脚本、套件日志）。
- 环境：Windows 10，Node v22.23.4，零依赖 CommonJS。

## 结论（3–5 句）

规范与实现的主干高度一致：错误码 104 条（94 个 `src/` 码 + 10 个 `workbench/` 码）双向无缺口，Host API 21 个方法名与顺序逐一吻合，成功/错误信封均为 13 字段，v0.3 卷 B 与 v0.4 卷 B 逐字内嵌经严格比对完全相等（含 v0.2 卷 B 的 v0.1 冻结基线）。S-08（字段块实参）与 S-09（`VISIBLE WHEN` / `VIEWER`）的实现经 20 余条探针验证与规范文字一致，`tests-v0.3` 26/26、`tests-r5` 34/34、`tests-v0.2` 78/78 实测全过。唯一未达声称口径的是 `node scripts/run-all.js --with-verify`：本次实测 19/20（`tests/consistency/run.js` 的 CONS-11 偶发失败），与文档统一声称的「0.1 全量 20/20」不符；该套件独立复跑 3 次均 18/18，根因未定位。另有 5 处 P2 级落差：`HOST-API-V1.md` 一处版本陈述过时、`objects.describe` 未做策略列校验与「fail-closed 均报」措辞不符、块内键条目缺 `expandedFrom`、5 条子条款「有条款无测试」、以及 v0.4「BEGIN/END 各恰 1 处」的字面计数为 3（标记形式确为 1）。

## 核查方法（实际命令）

1. 错误码：以 node 脚本读 `docs/ERROR-CODES.md`（正则 `^\|\s*`(E_[A-Z0-9_]+)`\s*\|` 数表行与唯一码）；递归扫 `src/` 全部 `E_[A-Z0-9_]+`（剔除末尾 `_` 通配），并查 `src/` 是否存在 `'E_' +` / 模板拼接的动态码；对文档差集码在 `workbench/ tests*/ scripts/ archive/ docs/ plugins/ prototypes/ migrations/` 定位；`require('./tests/conformance/error-codes.js').REGISTRY` 取注册表计数。
2. Host API：正则解析 `src/host/api.js` 的 `METHODS` 数组，与 `docs/HOST-API-V1.md` 方法表行（`^\|\s*(\d+)\s*\|\s*`method``）双向比对；`createHost()` 实例属性枚举。
3. 信封：`node src/cli.js validate --json` 三种调用（成功；不存在的 system 文件；临时根内语法坏文件），另以 `--refs` 外的错误路径覆盖 `E_PARSE_EXPECTED` 与 `E_ARG_MISSING`；打印 JSON 顶层键与 `diagnostics[0]`。
4. S-08：读 `docs/spec/CHALK-SPEC-v0.3.md` 卷 A（L26–L318）逐条对 `src/core/parser.js`、`src/core/ast.js`、`src/core/lang.js`、`src/sema/template.js`、`src/sema/analyzer.js`、`src/persist/save.js`；对照 `tests-v0.3/t40-fieldblock.js` 12 个用例标题与断言；探针直接调 `loadModules` + `expandModules` 检查展开产物（列序、键序、`expandedFrom`、`span`），并用 CLI/内存装载验证块内 `$param`/字面量、`KEY($f)`、模板体外 `$p`、卫生不捕获、J1 读档。
5. S-09：读 `docs/spec/CHALK-SPEC-v0.4.md` 卷 A（L26–L203）对 `parser.js`、`analyzer.js`、`interp/eval.js`、`runtime/runtime.js`、`interp/prove.js`、`host/api.js`、`cli.js`、`mcp/server.js`、`workbench/server.js`；对照 `tests-r5/t52-visibility-lang.js` 12 个用例；CLI 探针覆盖 0.1–0.4 门控、`VIEWER` 谓词外、`table.read`/`COUNT(*)` 按 actor、`objects.describe` 的 `visibleWhen`、`command.execute` 操作他人行、`save.save` 全量、`save.inspect` 三视角计数、`save.verify` 脱敏、自建带 `CONSTRAINT` 的 0.4 模型验证约束系统模式。
6. 逐字内嵌：node 脚本按 `<!-- BEGIN SPEC-xxx VERBATIM -->` 到 `<!-- END ... -->` 切片，与目标规范全文做 CRLF→LF 归一后的 `===` 全等比较；另统计原始子串次数与 `<!-- -->` 标记次数、标题行次数。
7. 不变量：node 脚本按 `tests/conformance/spec-v0.1.js` 同款正则（`^- \*\*([A-Z]{2,5}-\d{2})\*\*` 与互查表行 `^\|\s*([A-Z]{2,5}-\d{2})\s*\|`）数 v0.1 条款；检查 `FROZEN: 2026-12-27`；实跑 `node tests-v0.3/run.js`、`node tests-r5/run.js`、`node tests-v0.2/run.js`、`node scripts/run-all.js --with-verify`。
8. 其他：通读 `README.md`、`docs/README.md`、`docs/VERSIONING.md`、`docs/RELEASE-NOTES-v0.3.md`、`docs/RELEASE-NOTES-v0.4.md`、`docs/CHANGE-NOTICE-2026-12-31.md` 的数字口径；`docs/HOST-API-V1.md` 逐节对实现；`src/mcp/server.js` 工具计数。

## 逐项结果表（检查项 | 结论 | 证据）

| 检查项 | 结论 | 证据 |
|---|---|---|
| 1a 文档 104 条是否准确 | PASS | `docs/ERROR-CODES.md` 矩阵表行 104 条，去重后仍 104 个唯一码（无重复行）；注册表 `REGISTRY.length=104`、唯一 104，与文档行集合双向相等（`reg-not-doc=[]`、`doc-not-reg=[]`）。数法：同时按「表行数」和「唯一码数」计，二者同为 104。 |
| 1b 源码有、文档无 | PASS（0 条） | 对 `src/` 22 个文件静态提取得 94 个 `E_*` 码，全部在文档中（`SRC_ONLY=[]`）；`src/` 内无 `'E_' +` 或 `` `E_...${` `` 形式的动态构造码（脚本 DYN 检查 0 命中）。 |
| 1c 文档有、`src/` 从未出现 | PASS（10 条，均为 workbench 层，非归档独占） | 10 个全是 `E_WB_*`：`E_WB_BAD_RESPONSE`/`E_WB_NETWORK` 在 `workbench/public/app.js`；`E_WB_CONFIRM_REQUIRED`/`E_WB_CROSS_ORIGIN`/`E_WB_INTERNAL`/`E_WB_LIMIT`/`E_WB_METHOD`/`E_WB_NOT_FOUND`/`E_WB_PATH`/`E_WB_READONLY` 在 `workbench/server.js`。10 条同时出现在 `tests/conformance/error-codes.js` 注册表、`tests/workbench/e2e.js`（部分）与 `docs/archive/phase-reports/R3/R4*.md`（历史归档）；文档「定义来源」列已标注为 workbench 文件，不属漏记。94+10=104 闭合。 |
| 1d 用例口径 | PASS | 文档称「每码 2 条行为用例（208 条）+ 4 条守卫」；`tests/conformance/error-codes.js` 的 `staticChecks()` 恰返回 4 条（EC-STATIC-MISSING / EC-STATIC-EXTRA / EC-DOC-MISSING / EC-REGISTRY-SHAPE）；run-all 实测 `CONFORMANCE total=514 passed=514`（含错误码 212）。 |
| 2 Host API 方法数/名字 | PASS（21/21，顺序一致） | `src/host/api.js:23-29` 的 `METHODS` 21 项；`docs/HOST-API-V1.md` §3 表 15 行（L76–L90 对应 #1–#15）+ §3.4 表 6 行（L137–L142 对应 #16–#21）= 21 行；双向差集为空。`createHost()` 实例上 21 个方法名逐一存在（另有 `invoke` 与内部 `_` 方法）。`API_VERSION='1.0'`。 |
| 3 信封 13 字段（成功） | PASS | `node src/cli.js validate --system tests-r5/fixtures/visibility/hidden.chalk --content .../content.chalkc --json` 退出 0；顶层键 13 个：`ok,kind,code,message,data,revision,workspaceId,phase,truncated,nextCursor,citations,diagnostics,apiVersion`，与 `HOST-API-V1.md:27-41` 字段表逐名一致、顺序一致。 |
| 3 信封 13 字段（错误） | PASS | 不存在文件：退出 1，13 键齐全，`ok:false,kind:'error',code:'E_ARG_MISSING',phase:'host'`，`diagnostics[0]` 形状 `{severity,code,message,file,line,col,related,phase}` 与文档 L46 一致；临时根内坏文件：退出 1，13 键，`code:'E_PARSE_EXPECTED',phase:'load',file:'bad.chalk',line:1,col:7`。 |
| 4 S-08-01…06 条款→实现→用例 | PASS（有 5 处 P2 子项，见发现 F-4/F-5） | 逐条见下方「S-08 对照」；主语义探针全部符合文字；`node tests-v0.3/run.js` 实测 `suites=3 total=26 passed=26 failed=0`（T-40 12 + T-41 6 + T-42 8）。 |
| 5 S-09 规范 vs 实现 vs tests-r5 | PASS（有 3 处 P2 子项，见 F-3/F-5） | 逐条见下方「S-09 对照」；`node tests-r5/run.js` 实测 `suites=3 total=34 passed=34 failed=0`（T-51 15 + T-52 12 + T-53 7）；行为探针见下方命令结果。 |
| 6 v0.3 文件内 v0.2 逐字块 | PASS | `docs/spec/CHALK-SPEC-v0.3.md:323` 与 `:1561`，`BEGIN SPEC-V0.2 VERBATIM`/`END` 标记各 1 处（原始子串亦各 1 处）；块内容规范化后与 `docs/spec/CHALK-SPEC-v0.2.md` 全文 `===` 为 true（长度 78732 == 78732）。 |
| 6 v0.4 文件内 v0.3 逐字块 | PASS（计数措辞见 F-6） | `docs/spec/CHALK-SPEC-v0.4.md:209` 与 `:1771`，`<!-- BEGIN SPEC-V0.3 VERBATIM -->`/END 标记各 1 处；块内容与 `docs/spec/CHALK-SPEC-v0.3.md` 全文 `===` 为 true（长度 101507 == 101507）；原始子串 `BEGIN SPEC-V0.3 VERBATIM`/`END` 各出现 3 次（另 2 次在正文 L201、L207 的散文提及）。 |
| 6 附：v0.2 内 v0.1 块、v0.4 标题 | PASS | `CHALK-SPEC-v0.2.md:338/:1237` 块与 `CHALK-SPEC-v0.1.md` 全文 `===` 为 true（62689 == 62689）。`# 卷 A · 0.4 增补条款` 在 v0.4 恰 1 次（L26）；`# 卷 A · 0.3 增补条款` 在 v0.3 恰 1 次（L26）；`# 卷 B · v0.3 规范全文` 在 v0.4 恰 1 次（L205）。 |
| 7 v0.1 冻结面 | PASS | `docs/spec/CHALK-SPEC-v0.1.md:4` 有 `FROZEN: 2026-12-27`（全文件 1 次），`:2` 为 `SPEC-VERSION: 0.1`；正文 `- **XXX-NN**` 条款 164 条、唯一 164；「条款↔测试互查表」行 164 行、唯一 164，两侧集合差为空（前缀分布 SCO 5 / LEX 11 / TYP 6 / MDL 6 / PKG 5 / RULE 10 / CON 4 / OP 14 / QRY 16 / VW 5 / MOD 9 / TPL 11 / RUN 6 / SAVE 12 / HOST 11 / ERR 4 / MCP 13 / WB 10 / NFR 6）。 |
| 7 套件数字 20/78/26/34 | 部分 | `tests-v0.3` 26/26 ✓（退出 0，elapsed 103824ms）；`tests-r5` 34/34 ✓（退出 0，15856ms）；`tests-v0.2` 78/78 ✓（退出 0，47359ms）；`tests/` 0.1 全量：`node scripts/run-all.js --with-verify` 实测 **FULL-REGRESSION FAIL suites=20 passed=19 failed=1**（唯一失败为 `tests/consistency/run.js` CONS-11），与 README/RELEASE-NOTES/CHANGE-NOTICE 声称的 20/20 不符；该套件独立复跑 3 次均 `CONSISTENCY total=18 passed=18 failed=0`（见 F-1）。 |
| 8 其他文档承诺 | 部分 | RELEASE-NOTES-v0.4 的 34/34、26/26、78/78 与实测一致；「0.4 套件 26/26」实为「0.3 套件 26/26」（RELEASE-NOTES-v0.4:120），无 0.4 独立套件，0.4 由 tests-r5 T-52 覆盖，口径可自洽；0.3 规范 A.7.5（`CHALK-SPEC-v0.3.md:268-281`）列 T-42-01…08 共 8 行，`tests-v0.3/t42-package.js` 实测 `[T-42] total=8 passed=8`，一致。MCP 工具面「只读 9 + 写 4」与 `src/mcp/server.js:75-207`（9 个 `chalk_*` 定义）+ L222 `WRITE_TOOL_DEFS`（4 个）一致。其他落差见 F-2/F-3/F-6。 |

### S-08 对照（规范原文 → 实现 → 覆盖用例）

| 条款 | 规范位置与要点 | 实现位置 | 用例 | 结论 |
|---|---|---|---|---|
| S-08-01 | `CHALK-SPEC-v0.3.md:48`、L74-82：`APPLY` 实参块 `{ 列声明 / KEY }`，空块 `E_PARSE_EXPECTED`「字段块至少需要一个字段或 KEY」span 指 `{`；仅标识符；0.1/0.2 拒绝 | `parser.js:294`（`is03()` 时 `{` 入块）、`parser.js:306-339`（`parseFieldBlock`；空块 L337-338）、`ast.js:62-63` | T-40-01（`t40-fieldblock.js:88`）、T-40-02(:106)、T-40-06(:221)、T-40-07(:259，空块消息断言 L277)、T-40-10(:344) | PASS；块内 `$param`/字面量作字段名探针得 `E_PARSE_EXPECTED`「期望字段名，实际 param "a"」/「实际 int 1」，行为正确但 T-40 无断言（F-5d） |
| S-08-02 | `:49`、L84-90：模板体 `TABLE`/`SAVE TABLE` 条目位 `$p` 为块形参占位；每表至多一处（两处 `E_TEMPLATE_ARG`，消息含「模板 T」与 `$p`）；`$c $ty` 既有形态保留；模板体外 `$p` 仍 `E_PARSE_UNEXPECTED` | `parser.js:401-405`（条件 `peek(1)` 非 ident/param 才判块形参）、`template.js:307-316`（`blockSeen` 与 `spec.kind!=='block'` 判定；未声明参数 L316） | T-40-02、T-40-04(:164)、T-40-05(:183)、T-40-07(:259，两处块条目 L274、`$f,$f` L277) | PASS；探针：顶层 `TABLE T { $f }` → `E_PARSE_UNEXPECTED`「模板参数 $f 只能出现在 TEMPLATE 体内」；`TABLE $t { $f, $f }` 同码 `E_TEMPLATE_ARG`；该两条子项 T-40 未断言（F-5d） |
| S-08-03 | `:50`、L113-127：AST 层按书写顺序拼入；列按书写位置交错；keys 块内在前、模板体字面键在后；块内 span 保留自身位置并带 `expandedFrom`；块只解析一次；不拼字符串/不二次解析 | `template.js:299-333`（列循环内原位拼入、块 keys 先入 `keys`；L335-338 追加模板体字面键）、`template.js:451-456`（绑定与 64 上限） | T-40-01、T-40-06（白盒：`template.js` 不 require parser、`parseFieldBlock` 不二次解析，L239-247）、T-40-12(:481 等价性) | 主语义 PASS（探针 `TABLE $t { a Int, $f, b Int }` + 块 `{ m,k,KEY(k),z PRIMARY KEY }` → 列 `a,m,k,z,b`，键 `[k],[z]` 块内在前）；**块内键条目无 `expandedFrom`**（F-4） |
| S-08-04 | `:51`、L131-136：块内列名/键名/类型名原样注入调用方作用域、不参与模板卫生改名；模板同名顶层类型已改名、不捕获；诊断照 TPL-10 | `template.js:318-330`（`name: it.name, type: it.type` 原样；列用 `mkAt` 附 `expandedFrom`）、L335-338 字面键按 `env.callSpan` | T-40-04、T-40-05（卫生序号独立）、T-40-09(:314 诊断 span/related)、T-40-12 | PASS；探针：模板内声明 `TYPE Foo` 且外层声明 `TYPE Foo`、块用 `Foo` 装载成功（不捕获） |
| S-08-05 | `:52`、L140-174：`MAX_FIELD_BLOCK_ITEMS=64`（书写条目，隐式键不重复计数），超限 `E_TEMPLATE_LIMIT` 含未使用块；200/2000/16 保留；每表至多一处；0 新错误码 | `template.js:12`（`=64`）、`template.js:451-456`（绑定处检查，`relatedOuter`）、既有常量 L9-11 | T-40-08(:282，64 通过/65 拒/未使用块检查/200-201/2000-2001/16-17/环)、T-40-07、T-40-02（`E_SEM_DUPLICATE`） | PASS；错误码集合无新增（第 1 项机检证实） |
| S-08-06 | `:53`、L178-210：0.3 写档 `languageVersion:"0.3"`；读 0.1/0.2 档 `E_SAVE_FORMAT`（J1）；存档信封不增字段；默认仍 0.1；J3 归 R5/RM-52 | `lang.js:23-28`（`'0.3'`）、`persist/save.js:81`（版本不等即 `E_SAVE_FORMAT`），Host 侧经 `persist/save.js` 透出 | T-40-03(:126 存档/加载/重放，L141 断言 `languageVersion==='0.3'`)、T-40-10(:344) | PASS（写档/默认/门控有测）；**J1「读 0.1/0.2 档 → E_SAVE_FORMAT」无直接断言**（F-5a）；探针：0.2 档在 0.3 下 `load` → `E_SAVE_FORMAT`「不支持的 languageVersion: 0.2」 |

### S-09 对照（规范原文 → 实现 → 覆盖用例 + 关键语义探针）

| 条款 | 规范位置与要点 | 实现位置 | 用例与探针 | 结论 |
|---|---|---|---|---|
| S-09-01 | `CHALK-SPEC-v0.4.md:48`、L57-70：表体至多一处 `VISIBLE WHEN <Expr>`；重复 `E_SEM_DUPLICATE`；`TEMPLATE` 体内 `E_PARSE_UNEXPECTED`；0.1–0.3 `E_PARSE_EXPECTED`（提示 0.4）；`VISIBLE` 非关键字可作列名 | `parser.js:373-382`（判定相邻 ident `VISIBLE`+`WHEN`；`!is04()` 先报 `E_PARSE_EXPECTED`，再 `inTemplate` 报 `E_PARSE_UNEXPECTED`，再重复报 `E_SEM_DUPLICATE`）、`parser.js:423`、`ast.js:18-20`、`lang.js:28` | T-52-02（`t52-visibility-lang.js:86`）、T-52-12(:853) | PASS；探针：`validate --lang 0.1/0.2/0.3` 读 `hidden04.chalk` 均退出 1 `E_PARSE_EXPECTED`「VISIBLE WHEN 需要语言版本 0.4（当前版本不支持）」；`--lang 0.4` 退出 0 |
| S-09-02 | `:49`、L69：0.4 保留字 `IF/ELSE/VIEWER`；`VIEWER` 解析为 AST `Actor`；谓词外 `E_SEM_UNDEFINED`「VIEWER 只能用于 VISIBLE WHEN 谓词」；0.1–0.3 仍普通标识符 | `lang.js:28`（`reserved:['IF','ELSE','VIEWER']`）、`parser.js:952-955`（`Ast.Actor`）、`analyzer.js:134-137`（`!ctx.allowActor` → `E_SEM_UNDEFINED`） | T-52-01(:49 断言 `lang.reserved()` 含 VIEWER)、T-52-03(:182 谓词外 `VIEWER` 用例 L193) | PASS；探针：0.4 查询 `WHERE VIEWER = 1` → `E_SEM_UNDEFINED`「VIEWER 只能用于 VISIBLE WHEN 谓词」；0.1/0.3 列名 `VIEWER` 合法，0.4 `E_PARSE_EXPECTED`（0.1–0.3 普通标识符子项无断言，F-5e） |
| S-09-03 | `:50`、L98-109：行级 Bool；`Actor` 与任意标量可比较、运行时严格相等；表限定列/未知列/模板参数 `E_SEM_UNDEFINED`；子查询 `E_SEM_SUBQUERY`；非 Bool `E_TYPE_MISMATCH`；`RANDOM` `E_RANDOM_POSITION`；`describe` 附 `visibleWhen`；0 新错误码 | `analyzer.js:36-47`（`isComparable` 扩展）、`analyzer.js:49-71`（`checkVisibilityPredicate`：Column→表限定、子查询、ParamRef、未知 Var）、`analyzer.js:675-682`（类型必须 Bool）、`eval.js:115-122`+`eval.js:218-225`（`valuesEqual` 严格相等）、`host/api.js:898-899`（`exprText`） | T-52-03(:182)、T-52-04(:222，Int/String/Bool 列、严格相等)、T-52-07(:404，`describe` 断言 L435/L438/L440) | PASS；探针：`describe save-table Hand` 得 `visibleWhen:"(owner = VIEWER)"`；`--viewer 1` 读 Hand 得 `[[1,101],[1,102]]`、`--viewer '*'` 得 4 行、`--viewer '"1"'`（字符串）得 `[]`（不同型不等） |
| S-09-04 | `:51`、L113-124：仅 `phase:'query'` 读路径 actor 过滤（`table.read`/`query.run`/`analyze.prove` 及视图/规则/JOIN/聚合/`COUNT(*)`）；写/约束/`save.save`/`save.load` 运行时/`save.replay`/`save.verify` 为系统模式全量；`"*"` 跳过；H1∧H2 取 AND；只读不改 revision | `runtime.js:137-138,141-149`（`actor` 仅 `phase==='query'` 透传）、`runtime.js:606-630`（`readTable` 统一走 `readRelation`）、`eval.js:52-60,89-113`（`visRows` 缓存过滤）、`eval.js:238-239`（`Actor` 取值）、`prove.js:333`（actor 透传）、`host/api.js:609-638`（只读快照 `Runtime{actor}`）、`host/api.js:646-661`（`_visibleCounts` 叠加谓词） | T-52-04/05/06/08（:482 系统模式：可操作他人行、存档 3 行全量、inspect 2/1/3 计数、verify 脱敏、replay 各视角一致） | PASS；探针：`--viewer 1 --execute play(2,201)` 成功（删除他人行，revision 0→1）；`save-b.json` `tables.Hand` 3 行含两方；`save inspect` 计数 star=3 / v1=2 / v2=1；篡改校验和后 `save verify`：`'*'` 原文「存档校验和不匹配」、v1 脱敏「存档校验未通过（细节仅裁判视角可见）」且保留 `E_SAVE_CHECKSUM`；`COUNT(*)` 查询 v1=2、`'*'`=4；自建 0.4 模型（带 `CONSTRAINT`）`--viewer 1` 执行触发 `E_INVARIANT`「约束违反: Guard」（约束在全量行上判定）。**约束系统模式在 T-52-08 无断言（F-5c）** |
| S-09-05 | `:52`、L128-137：策略或模型有谓词 → 7 受约束读出口缺 viewer `E_ARG_MISSING`（消息含「模型声明了可见性谓词（VISIBLE WHEN）…」）；0.4 无策略可单给 viewer 作 actor；`<0.4` 无策略仍 `E_ARG_TYPE`；CLI/MCP/Workbench 适配；`describe` 附 `visibleWhen` | `host/api.js:51-55`（`modelHasVisibility`）、`host/api.js:406-413`（`actorSurface=lang.id()==='0.4'`）、`host/api.js:559-582`（`_resolveViewer` 三态与固定视角拒绝）、7 处 `required=true` 调用：L1153（describe）、L1236（table.read）、L1309（query.run）、L1500（save.load）、L1658（prove）、L1755（inspect）、L1772（verify）；`cli.js:265-283`；`mcp/server.js:1385-1417`；`workbench/server.js:257-278` | T-52-07(:404 7 出口缺 viewer 断言 L424)、T-52-09(:600)、T-52-10(:687)、T-52-11(:765) | PASS；探针：`--lang 0.4` 读 `table.read Hand` 无 viewer → `E_ARG_MISSING`「模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）」；`objects describe` 无 viewer 同码；`--lang 0.1/0.2/0.3 --viewer 1`（无 visibility）→ `E_ARG_TYPE` 消息以「--viewer 需要同时提供 --visibility <策略文件>」开头；`--lang 0.4 --viewer 1` 读无谓词模型 `hidden.chalk` 成功返回全量 4 行 |
| S-09-06 | `:53`、L141-162：新增 edition `0.4`（`languageVersion:"0.4"`；`is02/is03/is04`）；0.4 写档 `"0.4"`；读旧档沿用 J1 `E_SAVE_FORMAT`；存档不增字段、始终全量；默认仍 0.1 | `lang.js:23-28`（`EDITIONS['0.4']`）、`lang.js:51-53`、`persist/save.js:81` | T-52-01(:49)、T-52-08（存档 `languageVersion==='0.4'` L512）；T-52-12(:853) | 实现 PASS；**J1「0.4 读旧档 → E_SAVE_FORMAT」在 T-52 无断言**（t52 全文无 `E_SAVE_FORMAT`，F-5b）；探针：0.3 档在 0.4 下 `load` → `E_SAVE_FORMAT`「不支持的 languageVersion: 0.3」；0.4 模型 `validate` 摘要 `languageVersion` 为 `0.4` |
| 测试有但规范没写 | — | — | T-52-09 额外断言 `--help` 文案（t52 L682）与 T-52-12 文档/证据在位断言；T-40-06 白盒断言 `template.js` 不 require parser；均为对规范条款的防御性加测，不构成「规范外行为」 | 无实质冲突 |

## 探针输出摘录（原始观测，节选）

```text
# 信封（成功 / 文件缺失 / 语法错误）
env-ok.json     keys=13 ok=true  kind=null code=null phase=null apiVersion=1.0 diagnostics=[]
env-nofile.json keys=13 ok=false kind=error code=E_ARG_MISSING phase=host msg=文件不存在: no-such-file.chalk
env-bad2.json   keys=13 ok=false kind=error code=E_PARSE_EXPECTED phase=load msg=期望表名，实际 '{'
diag0={severity,code,message,file:"bad.chalk",line:1,col:7,related:[],phase:"load"}

# 0.1 冻结面
v01 clauses=164 unique=164 rows=164 rowsUnique=164  clauses-not-rows=[]  rows-not-clauses=[]
FROZEN: 2026-12-27 出现 1 次（CHALK-SPEC-v0.1.md:4）

# 逐字内嵌
V03_BEGIN=1 V03_END=1 inner===v02 true  len 78732/78732
V04_BEGIN=1 V04_END=1 inner===v03 true  len 101507/101507
V02_V01 inner===v01 true len 62689/62689
v04 raw substring "BEGIN SPEC-V0.3 VERBATIM"=3 "END SPEC-V0.3 VERBATIM"=3 ; comment markers=1/1
v04 "# 卷 A · 0.4 增补条款"=1 ; "# 卷 B · v0.3 规范全文"=1

# S-08 展开探针（0.3，TABLE $t { a Int, $f, b Int } + { m Int, k Int, KEY(k), z Int PRIMARY KEY }）
columns: a[ef], m[ef], k[ef], z![ef], b[ef]
keys: [{"cols":["k"],"ef":false},{"cols":["z"],"ef":false}]
outside param: E_PARSE_UNEXPECTED 模板参数 $f 只能出现在 TEMPLATE 体内
block param name: E_PARSE_EXPECTED 期望字段名，实际 param "a" ; block literal: E_PARSE_EXPECTED 实际 int 1
KEY($f): E_TEMPLATE_ARG 模板参数 $f 在名称位置需要标识符实参，实际是字段块

# S-09 探针（hidden04.chalk / content.chalkc）
validate --lang 0.1|0.2|0.3 -> exit 1 E_PARSE_EXPECTED ; --lang 0.4 -> exit 0
table Hand --viewer 1 -> [[1,101],[1,102]] ; --viewer '*' -> 4 行 ; 无 viewer -> E_ARG_MISSING
table Deck --viewer 1 -> [[1,901,1],[3,903,0]] ; Hand --viewer '"1"' -> []
query WHERE VIEWER = 1 -> E_SEM_UNDEFINED "VIEWER 只能用于 VISIBLE WHEN 谓词"
SELECT COUNT(*) FROM Hand : viewer 1 -> [[2]] ; '*' -> [[4]]
objects describe Hand -> visibleWhen "(owner = VIEWER)"（无 viewer 时 E_ARG_MISSING）
execute play(2,201) with viewer 1 -> ok=true rev=1 diff removed [[2,201]]
save-b.json tables.Hand = [[1,101],[1,102],[2,202]]（全量 3 行） languageVersion=0.4
save inspect: '*' -> 3 ; 1 -> 2 ; 2 -> 1
save verify（篡改 checksum）: '*' -> "存档校验和不匹配" ; 1 -> "存档校验未通过（细节仅裁判视角可见）" code=E_SAVE_CHECKSUM
自建 0.4 模型带 CONSTRAINT Guard：execute(setit) viewer 1 与 '*' 均 E_INVARIANT "约束违反: Guard"
0.2 档在 0.3 下 load -> E_SAVE_FORMAT "不支持的 languageVersion: 0.2"
0.3 档在 0.4 下 load -> E_SAVE_FORMAT "不支持的 languageVersion: 0.3"
列名 VIEWER：0.1/0.3 ok=true ; 0.4 E_PARSE_EXPECTED "期望列名，实际 'VIEWER'"

# 套件实测末行
v0.3 SUITE suites=3 total=26 passed=26 failed=0 elapsedMs=103824
r5 SUITE suites=3 total=34 passed=34 failed=0 elapsedMs=15856
v0.2 SUITE suites=7 total=78 passed=78 failed=0 elapsedMs=47359
FULL-REGRESSION FAIL suites=20 passed=19 failed=1 elapsedMs=228649
（独立复跑）CONSISTENCY total=18 passed=18 failed=0（3/3 次）
CONFORMANCE total=514 passed=514 failed=0（run-all 第 5 项）；R4: 225/225 passed
```

## 发现（P0/P1/P2，每条：现象、证据、依据、建议）

### P0

无。

### P1

**F-1　`run-all --with-verify` 实测 19/20，与「0.1 全量 20/20」承诺不符（偶发，根因未定位）**
- 现象：`node scripts/run-all.js --with-verify` 第 10 项 `tests/consistency/run.js` 失败，末行 `FULL-REGRESSION FAIL suites=20 passed=19 failed=1 elapsedMs=228649`，唯一失败为 CONS-11「只读不改 revision/实例/数据表：四端复核」，断言 `MCP 写入前不应产生审计文件`（`tests/consistency/run.js:721`）失败，套件汇总 `CONSISTENCY total=18 passed=17 failed=1`。随后独立运行 `node tests/consistency/run.js` 三次均 `CONSISTENCY total=18 passed=18 failed=0`（退出 0，每次约 9s）。
- 证据：本次 run-all 日志（临时文件 `runall-out.txt`）显示 `[10/20] FAIL`；失败运行的临时目录 `.chalk-tmp/consistency-24516/mcp/.chalk-audit` 创建时间（birth）为 16:02:17.640，其首行审计为 CONS-12 的 `approval_requested`（`requestId:"cons-req-1"`），而 CONS-11 在源文件 `tests/consistency/run.js:682-733` 中位于 CONS-12（:735）之前；MCP 服务端仅在写工具路径调用 `appendAudit`/`ensureAuditReady`（`src/mcp/server.js:749-769, 817-950`），只读工具不写审计。时序证据与断言失败存在矛盾，疑为环境/时序型偶发（仓库 `.chalk-tmp/consistency-*` 已累积 15 个历史残留目录，清理在 Windows 上不稳定，`tests/helpers/tmp-clean.js` 有相应加固注释）。
- 依据：`README.md`、`docs/README.md:108`、`docs/RELEASE-NOTES-v0.3.md:58,129`、`docs/RELEASE-NOTES-v0.4.md:60,122`、`docs/CHANGE-NOTICE-2026-12-31.md`（校验表）均声称 `run-all --with-verify` 20/20；v0.3 规范 G-0.1（`CHALK-SPEC-v0.3.md:222`）以 20/20 为门槛。
- 建议：在干净工作区重复运行 `run-all --with-verify` 至少 3 次确认复现率；若复现，检查 CONS-11 断言的时序假设（审计目录创建时机）与 `.chalk-tmp` 残留/清理机制（PID 复用、旧目录删除失败），必要时把断言改为「审计日志无写入」而非「目录不存在」。在结论稳定前，文档中「20/20」宜注明为历史证据口径。

### P2

**F-2　`HOST-API-V1.md` §1 的 `languageVersion` 陈述已过时**
- 现象：文档写「`model.languageVersion` 与存档里的 `languageVersion` **保持 `'0.9-r1'`**：语言语义版本不随 API 版本变化（R4 迁移链再议）」。
- 证据：`docs/HOST-API-V1.md:20`；实测 `validate --lang 0.4` 的 `summary.languageVersion` 为 `0.4`（T-52-01 断言同），`save --lang 0.3` 写出的存档 `languageVersion:"0.3"`、`--lang 0.4` 为 `"0.4"`（本次探针 `save03.json`）；0.2/0.3/0.4 各自写自身版本号（`src/core/lang.js:23-28`、`src/persist/save.js:81`）。
- 依据：同文件 §2 表格 `apiVersion` 恒 `'1.0'` 与语言版本解耦的承诺本身没错，但「保持 `'0.9-r1'`」只对 0.1 成立。
- 建议：改写为「`languageVersion` 随语言 edition 取值（0.1→`0.9-r1`、0.2→`0.2`、0.3→`0.3`、0.4→`0.4`），与 `apiVersion:'1.0'` 解耦」。

**F-3　`objects.describe` 不做可见性策略的列存在性校验，与「fail-closed，成员与裁判视角均报」措辞不符**
- 现象：以 `visibility:{tables:{Hand:'nosuch'}}` 构造 Host 并打开 `hidden.chalk`，`table.read`（viewer=1 或 `'*'`）报 `E_ARG_TYPE`「可见性策略列不存在: Hand.nosuch」；同一 Host 下 `objects.describe`（viewer=1 与 `'*'`）均 `ok:true`。
- 证据：`docs/HOST-API-V1.md:155`「列名不存在 → `E_ARG_TYPE`，fail-closed，成员与裁判视角均报；…形状非法/空 `tables`/未知字段 → `E_ARG_TYPE`」；实现中 `_visibilitySpec` 仅在 `_readView`（`src/host/api.js:610`）与 `_visibleCounts`（L647）调用，`objects.describe`（L1152-1153）只调 `_resolveViewer`。探针脚本输出：`badcol objects.describe v=* -> ok=true`、`badcol objects.describe v=1 -> ok=true`，而 `badcol table.read v=1 -> E_ARG_TYPE`。
- 依据：同上；`objects.describe` 不返回行数据，故无数据泄露，属一致性与 fail-closed 口径差距。
- 建议：在 `objects.describe` 取得工作区后补调 `this._visibilitySpec(ws)`（或统一在 `_resolveViewer` 内做），或把文档改为「受约束行出口与计数出口 fail-closed」。

**F-4　S-08-03 要求「拼入项带 `expandedFrom` 来源链」，但块内键条目未附**
- 现象：模板 `TABLE $t { a Int, $f, b Int }` + 块 `{ m Int, k Int, KEY(k), z Int PRIMARY KEY }` 展开后，5 个列节点均带 `expandedFrom`，而 `keys` 两个条目 `[k]`、`[z]` 的 `expandedFrom` 均为 false（span 为块内位置，正确）。
- 证据：`docs/spec/CHALK-SPEC-v0.3.md:124`「拼入项的 `span` 保留块内条目自身位置…并带 `expandedFrom` 来源链」；`src/sema/template.js:318-330`：列用 `mkAt('ColumnDecl', it.span, …)`（附 `expandedFrom: ef`），`KEY` 条目 `keys.push({ columns: it.columns.slice(), span: it.span })`、`PRIMARY KEY` 生成的键 `keys.push({ columns: [it.name], span: it.span })` 均未附。
- 依据：同规范行；列条目与模板体字面键条目（`mk` 附 `ef`）均有，仅块来源键缺失，属实现遗漏或文字过宽。
- 建议：为两类块来源键条目附 `expandedFrom: ef`（保持 `span` 不变），或在 A.3 第 2 条注明「键条目不附 `expandedFrom`」。

**F-5　5 处「有条款无测试」（行为均经探针证实正确，属覆盖缺口）**
- F-5a　S-08-06「0.3 读 0.1/0.2 档 `E_SAVE_FORMAT`」：`tests-v0.3` 三个用例文件对真实路径无 `E_SAVE_FORMAT` 断言（仅 T-42 打包副本内出现字符串）；T-40-03 只验 0.3 写档与加载，T-40-10 只验语法门控。依据 `CHALK-SPEC-v0.3.md:53,192`；建议在 T-40-03 或 T-40-10 补「0.1 档与 0.2 档在 0.3 下 load/replay → E_SAVE_FORMAT」。
- F-5b　S-09-06「0.4 读 0.1/0.2/0.3 档沿用 J1（`E_SAVE_FORMAT`）」：`tests-r5/t52-visibility-lang.js` 全文无 `E_SAVE_FORMAT`（grep 0 命中）；`tests-r5/t53-save-relabel.js` 仅验 0.1 读 0.2 档（L228）与重标。依据 `CHALK-SPEC-v0.4.md:53,156`；建议在 T-52-01 或 T-52-08 补 0.3 档在 0.4 下 load → `E_SAVE_FORMAT`。
- F-5c　S-09-04「约束检查为系统模式（全量）」：`tests-r5/README.md` 与 `T-52-08` 标题（t52 L482）写「写/约束/存档/重放」，但 t52 全文无 `CONSTRAINT` 关键字、夹具 `hidden04.chalk` 无约束。依据 `CHALK-SPEC-v0.4.md:51,121`；建议在 T-52-08 增带 `CONSTRAINT` 的 0.4 模型断言（隐藏行违反约束仍 `E_INVARIANT` 回滚）。
- F-5d　S-08-01「块内 `$param`/字面量作字段名 → `E_PARSE_EXPECTED`」与 S-08-02「顶层表体 `$p` → `E_PARSE_UNEXPECTED`」：T-40 无对应断言（探针分别得「期望字段名，实际 param "a"」与「模板参数 $f 只能出现在 TEMPLATE 体内」）。依据 `CHALK-SPEC-v0.3.md:78,89`；建议各补 1 条负例到 T-40-07。
- F-5e　S-09-02「0.1–0.3 中 `VIEWER` 仍是普通标识符」：T-52 未测 `VIEWER` 作列名/普通名（探针：0.1/0.3 列名 `VIEWER` 合法，0.4 `E_PARSE_EXPECTED`）。依据 `CHALK-SPEC-v0.4.md:38,69`；建议在 T-52-02 补一条 0.3 下 `VIEWER` 作列名的正例。

**F-6　「BEGIN/END 各恰 1 处」的字面计数与标记计数不同（措辞可更精确）**
- 现象：`docs/spec/CHALK-SPEC-v0.4.md` 中原始子串 `BEGIN SPEC-V0.3 VERBATIM` 与 `END SPEC-V0.3 VERBATIM` 各出现 3 次（L201、L207 的散文说明 + L209、L1771 的注释标记）；`<!-- BEGIN SPEC-V0.3 VERBATIM -->` / `<!-- END ... -->` 各恰 1 次。v0.3 文件的 `SPEC-V0.2 VERBATIM` 原始子串与标记均各 1 次。
- 证据：见上；T-52-12 通过的判定按标记形式（`tests-r5/t52-visibility-lang.js:853`「标记唯一 + 块与 v0.3 全文逐字相等」）。
- 依据：`CHALK-SPEC-v0.4.md:22,201,207` 写作「`BEGIN`/`END` 标记各恰 1 处」时与事实相符；仅在按裸子串检索（如简单 grep 计数）时会得到 3。
- 建议：无需改实现；可在文档措辞统一为「`<!-- BEGIN/END ... -->` 标记各恰 1 处」，或把 A.9/L207 散文中的标记名改写为不含 `VERBATIM` 的表述，避免机器计数歧义。

## 有效的部分

- 错误码体系：文档 104 行 == 唯一码 104 == 注册表 104 == `src/` 94 + `workbench/` 10；`src/` 无未登记码、无动态拼接码；4 条静态/文档/形态守卫与文档口径一致。
- Host API：21 个方法名、前缀顺序（15 + 6）、`API_VERSION='1.0'` 与文件表格逐项一致；`createHost` 暴露全部 21 方法。
- 信封：成功（validate）、Host 层错误（文件缺失）、语言层错误（语法）三种路径实测均恰 13 字段、字段名与顺序与文档一致；`diagnostics[0]` 形状与 L46 一致。
- 逐字内嵌：v0.3 内 v0.2、v0.4 内 v0.3、v0.2 内 v0.1 三处块内容与对应文件全文严格相等；各类标记各恰 1 处；v0.4 中「# 卷 A · 0.4 增补条款」与「# 卷 B · v0.3 规范全文」各 1 次。
- v0.1 冻结面：164 条正文条款与 164 行互查表一一对应、`FROZEN: 2026-12-27` 在位。
- S-08 主要语义：0.3 门控（0.1/0.2 拒绝）、块实参解析、模板体块形参消歧、列交错/键前置、卫生不捕获、64/200/2000/16 上限、`E_TEMPLATE_ARG`/`E_TEMPLATE_LIMIT`/`E_PARSE_EXPECTED` 映射、白盒无二次解析均与规范及 T-40 断言一致。
- S-09 主要语义：版本门控、`VIEWER` 保留字与谓词外拒绝、严格相等（跨型不等）、`visibleWhen` 元数据文本、actor 只读过滤（table/query/COUNT/describe/prove 门槛）、写与约束与存档/重放系统模式全量（含 `save.verify` 脱敏）、固定视角不可覆盖、三端 `--lang`/`--viewer` 行为，均经探针或 T-52 断言确认。
- 套件数字：`tests-v0.3` 26/26、`tests-r5` 34/34、`tests-v0.2` 78/78 实测与文档一致；`tests/conformance` 514/514、`r4` 225/225 在 run-all 中亦通过；RELEASE-NOTES-v0.4 的 34/34、26/26、78/78 与 0.3 规范 A.7.5 的 T-42 8 项一致。
- 未验证项：Rider 插件 JUnit 22/22、Workbench 真实 Chrome 手测 26/26、`dist/chalk-0.3.0.zip` 的 283 条目细节（T-42 已通过，但本次未另行解包复核）；`tests-r5` 中 MCP/Workbench 适配断言的逐条语义只依据套件通过结果，未逐项复写探针。

## 建议优先级

1. P1（先做）：复跑 `node scripts/run-all.js --with-verify` 2–3 次并排查 CONS-11 偶发失败；稳定后同步所有「0.1 全量 20/20」口径（或修正断言/清理机制）。
2. P2 文档小修（低成本）：`docs/HOST-API-V1.md:20` 的 `languageVersion` 陈述；`docs/HOST-API-V1.md:155` 的 fail-closed 措辞或给 `objects.describe` 补策略校验；v0.4 卷 A 关于 `BEGIN/END` 计数措辞。
3. P2 实现小修：`src/sema/template.js:318-330` 为块来源键条目补 `expandedFrom`（或在规范 A.3 注明豁免）。
4. P2 测试补强：按 F-5a…F-5e 在 `tests-v0.3/t40-fieldblock.js`（J1 读档、块内非法标识符、顶层 `$p`）与 `tests-r5/t52-visibility-lang.js`（0.4 读 0.3 档 J1、约束系统模式、`VIEWER` 作普通标识符）各补 1–2 条断言，使 S-08-06/S-09-04/S-09-06 的规范互查表不再有「有条款无测试」的子项。
5. 运行副产物提示（非仓库缺陷）：本次实跑 `tests-v0.3`、`tests-r5`、`tests-v0.2`、`run-all` 在仓库内留下被 `.gitignore` 忽略的临时目录（`tests-v0.3/.tmp-t42-11564`、`tests-r5/.tmp-t52-09-22416` 等 5 个、`.chalk-tmp/consistency-*`），清理动作被本环境沙箱拒绝，未删除；不影响 `git status`（仅 `docs/audit/` 未跟踪）。
