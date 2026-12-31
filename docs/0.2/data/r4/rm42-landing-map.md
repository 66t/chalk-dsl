# R4 / RM-42 落点映射（S-08 条款 ↔ T-40 用例 ↔ 实现点）

对应：**R4-3（2026-12-31）**——`tests-v0.3/` 正式套件 T-40-01…12 落地；条款来自 [15 S-08 草案](../../15-SPEC-0.3-S08-DRAFT.md) §8，实现点为 R4-2（见 [data/r4/README.md](README.md) §2.1）。证据：`rm42-v03-suite.txt`（R4-3 时 12/12；R4-5 增 T-41 后 **18/18**）、`rm42-probe.txt`（23/23）、`rm42-reg-v01.txt`（0.1 20/20）、`rm42-reg-v02.txt`（0.2 78/78）。R4-5 规范收口与 T-41 落点见 §5。

## 1. 条款 → 用例 → 实现点

| 条款 | 要点 | T-40 用例（`tests-v0.3/t40-fieldblock.js`） | 实现点（R4-2） | 夹具 / 证据 |
|---|---|---|---|---|
| **S-08-01** | 字段块实参语法：`APPLY` 第 4 种实参形态 `FieldBlock`（列 / `PRIMARY KEY` / `KEY(...)`）；空块拒绝；0.3 门控 | T-40-01（语法正例 + 列序/键 + `SELECT`）、T-40-02（键条目与混写）、T-40-06（AST `FieldBlock` 白盒）、T-40-07（空块 `E_PARSE_EXPECTED`）、T-40-10（0.1/0.2 拒绝） | `ast.js` `Ast.FieldBlock`；`parser.js` `parseApplyArg`（0.3 下 `{` → `parseFieldBlock`）、`parseFieldBlock`（列 / `PRIMARY KEY` / `KEY(...)`、空块拒绝） | `fixtures/t40/syntax.chalk`、`base-block.chalk` |
| **S-08-02** | 模板体表字段列表条目位 `$p` 为块形参；可与字面列混写；每表至多一处；`$c $ty` 既有形态保留 | T-40-02（`TABLE $t { id Int, $f, KEY(id) }` 等混写列序/键）、T-40-04（`$c $ty` 兼容）、T-40-05（嵌套表体）、T-40-06（模板体 `ParamRef:block`）、T-40-07（两处块条目 `E_TEMPLATE_ARG`） | `parser.js` `parseTableDecl`（条目位 `$p` 前瞻消歧 → `ParamRef(mode='block')`）；`template.js` `expandApply`（每表一处块形参检查） | `fixtures/t40/base-block.chalk`（`Stats` / `BagTable`） |
| **S-08-03** | 展开语义：按书写顺序把块内列与键拼入 `TableDecl`；块可转发；生成表与手写表下游不可区分 | T-40-01（列序/键）、T-40-02（键合并）、T-40-03（`SAVE TABLE` 生成 + 存档/加载/重放/宿主打开）、T-40-04（同模板多块两次 APPLY）、T-40-05（`APPLY Inner($t,$f)` 转发；AST 仅一处 `FieldBlock`）、T-40-11（I1–I5：规则/否定分层/视图/约束回滚/操作命令/宿主信封/`prove`/计数）、T-40-12（与手写表规范化逐项一致） | `template.js` 绑定 `spec={kind:'block', items}`；`cloneDecl(TableDecl)` 按序拼入列（保留块内 `span` + `expandedFrom`）与键；`ParamRef` 转发外层块绑定 | `base-block.chalk`（`Hero` / `Bag` / `Strong` / `Weak` / `HeroView` / `BagNonNegative` / `Take` / `Drain`） |
| **S-08-04** | 卫生与作用域：块内列名/键名/类型名原样注入（调用方作用域）；模板内同名声明已改名不捕获；诊断依 TPL-10 | T-40-04（两次 APPLY 卫生序号独立）、T-40-05（外层/内层卫生改名独立）、T-40-09（span 指向块内条目、`related` 含 `expansion` + `template-decl`、`message` 前缀「模板 T 展开产物:」）、T-40-12（去 `span`/`expandedFrom` 后与手写等价） | `template.js` 拼接保留原样名与块内 `span`；生成的列/键项带 `expandedFrom`；`analyzer` 既有 `E_SEM_*` 沿来源链透出 | T-40-04/05/09/12 |
| **S-08-05** | 有界与错误码：新增 `MAX_FIELD_BLOCK_ITEMS = 64`（每块书写条目数）；既有 16/200/2000 保留；0 新错误码 | T-40-08（64/65、未使用块也查、体 200/201、生成 2000/2001、深度 16/17、环）、T-40-06（块传名称/表达式/LIMIT 位 `E_TEMPLATE_ARG`）、T-40-07（ident/lit 传字段位、块传名称位、两处块条目 `E_TEMPLATE_ARG`） | `template.js` `MAX_FIELD_BLOCK_ITEMS = 64` + 绑定处上限检查；位置/形态检查沿用 `errArg`/`errLimit` 既有码 | `rm42-probe.txt` 与 T-40-06/07/08 |
| **S-08-06** | 版本与存档：`languageVersion: "0.3"`；0.3 ⊇ 0.2；0.1/0.2 被拒；默认仍 0.1；J1 读旧档 `E_SAVE_FORMAT`（J3 归 R5/RM-52）；信封不增字段 | T-40-10（0.3 通过、0.1/0.2 `E_PARSE_EXPECTED`、`--lang`/`CHALK_LANG`/`createHost({lang})` 入口、edition 元信息、0.1/0.2 既有样本在 0.3 通过）、T-40-03（0.3 写档 `languageVersion:"0.3"` 且 load/replay 通过） | `lang.js` edition `0.3`（`is02()` = 0.2/0.3、`is03()`）；`persist/save.js` 自动写 `languageVersion`（未改） | `syntax.chalk`（0.1/0.2 拒绝）、`tests-v0.2/fixtures/t06/sugar.chalk`、`t07/hp.chalk`（0.3 下通过） |

## 2. I1–I5 统一识别（03 §2）→ T-40-11 断言

| 编号 | 期望 | T-40-11 断言（`base-block.chalk` + `base-block.chalkc`） |
|---|---|---|
| I1 规则引用生成物 | 规则原子引用字段块生成的表并派生 | `SELECT id, power FROM Strong` → `[[1,18]]`；宿主 `analyze.prove(Strong,[1,18])` proven=true、`[1,99]` proven=false |
| I2 查询 / 视图 | 列名/列序 = 块内书写顺序；`VIEW` 可封装生成表 | `SELECT * FROM Hero` → `[[1,10,5,3]]`；`SELECT id, hp FROM HeroView` → `[[1,10]]` |
| I3 约束 / 操作 / 命令 | `CONSTRAINT` 对生成表生效并回滚 `E_INVARIANT`；`OPERATION`/`COMMAND` 可写生成表（含 `SAVE TABLE`） | CLI `run take` committed（`Bag.count` 2→1）；CLI `run drain` → `E_INVARIANT`；宿主 `command.execute('drain')` → `E_INVARIANT` 且回滚后 `Bag` 仍 `[[1,1]]` |
| I4 宿主 API | `workspace.open` / `workspace.validate` / `objects.list` / `query.run` / `analyze.prove` / `command.execute` 经 Host 信封；计数含生成物 | `open` apiVersion `1.0`、`system.languageVersion "0.3"`；`validate` 摘要 `tables {static:1, save:1}`、rules 2 / ruleRelations 2 / views 1 / constraints 1 / operations 2 / commands 2 / strata 2；`objects.list` 10 项（`table:Hero`、`save-table:Bag`、`rule:Strong`、`rule:Weak`、`view:HeroView`、`constraint:BagNonNegative`、`operation:Take`、`operation:Drain`、`command:take`、`command:drain`） |
| I5 分层 / 否定 / 限制 | 生成表参与依赖分层与否定安全；限制 64/16/200/2000 对生成物同等生效 | 摘要 `strata = 2`；`Weak(id) { Hero(...) NOT Strong(id, 100) }` 可求值 `[[1]]`；限制边界见 T-40-08 |

## 3. 与 14 §8.2 测试骨架的两处措辞收窄（实现事实为准，已同步 15 §8）

| 用例 | 14 §8.2 原措辞 | 正式用例（T-40 实际断言） | 原因 |
|---|---|---|---|
| T-40-02 | 「混合 `TABLE $t { id Int PRIMARY KEY, $f, KEY(id) }` 形态的键合并且顺序正确」 | 混写正例取 `TABLE $t { id Int, $f, KEY(id) }`（表体 `KEY`）与 `TABLE $t { id Int, $f }`（块内 `KEY(a,b)`）；`PRIMARY KEY` 与显式 `KEY` 并存仍 → `E_SEM_DUPLICATE`（既有 R1 规则「只允许一个功能键」，S-08 不改 analyzer） | R1 只允许一个功能键是既有语义，不在 R4 改动范围 |
| T-40-07 | 「消息含参数名 / 模板名；related 含 expansion（与 template-decl）」 | 位置/形态错误消息含**参数名**（沿用 0.1/0.2 既有诊断文本），**模板名**由 `related` 的 `expansion` 帧给出（`template='T'`）；模板级错误（两处块条目）消息含「模板 T」与 `$p`；`related` 含 `expansion`（语义错误另含 `template-decl`） | 不修改 0.1/0.2 冻结面的既有错误消息文本（DEC-04） |

另：T-40-05 的 AST 白盒检查覆盖 `sys.templates` 内嵌的 `APPLY`（内层 `APPLY Inner($t,$f)` 位于 `Outer` 模板体内），断言全 AST 仅 1 处 `FieldBlock`、内层实参均为 `ParamRef`。

## 4. 门禁与证据落点（R4-3，2026-12-31）

| 项 | 结果 / 文件 |
|---|---|
| `node tests-v0.3/run.js` | **v0.3 SUITE suites=1 total=12 passed=12 failed=0**（`rm42-v03-suite.txt`） |
| `node tests-v0.2/run.js` | **78/78**（R4-3 后复跑，`rm42-reg-v02.txt` 更新） |
| `node docs/0.2/data/r4/rm42-probe.js` | **pass=23 fail=0**（R4-2 探针保持） |
| `node scripts/check-doc-links.js` / `scan-no-game-terms.js` | 见 `data/r4/README.md` §5 回填 |
| 0.1 全量 `node scripts/run-all.js --with-verify` | 未改 `src/` 与 0.1 套件（R4-3 只新增 `tests-v0.3/` 与文档/证据），沿用 `rm42-reg-v01.txt` **20/20** |

## 5. R4-5 规范收口落点（T-41 ↔ 规范 / 发布说明 / 版本口径 / Gate R4）

| 落点 | 内容 | 用例 |
|---|---|---|
| 单文件规范 `docs/spec/CHALK-SPEC-v0.3.md` | 卷 A S-08-01…06（A.1–A.9）+ 卷 B `CHALK-SPEC-v0.2.md` 全文逐字内嵌 | T-41-01 / T-41-02 |
| 版本说明 `docs/RELEASE-NOTES-v0.3.md` | 内部版本口径、交付、快速开始、0.2 → 0.3 启用与迁移、验证结论、限制、证据索引 | T-41-03 |
| 版本口径与状态同步 | VERSIONING / README / docs README / 0.2 README / 10-ROADMAP / 14 / 15 / GOALS / `data/r4/` / `rm42-summary.json`；`src/cli.js` 用法 `--lang <0.1\|0.2\|0.3>`；默认仍 0.1 | T-41-04 |
| 冻结面保持 | v0.1 规范 164 条款；v0.2 卷 B 与 v0.1 逐字相等；`RELEASE-NOTES-v0.2` 未改；examples / tests 套件在位；0.2 发布包清单不含 0.3 文档 | T-41-05 |
| Gate R4 判定 | `rm42-summary.json` `gateR4` 5 条判据全达成；14 §8.1 检查单全勾；路线图「Gate R4 达成判定」；15 §10 R4-5 完成 | T-41-06 |

**Gate R4 达成（2026-12-31）**：新规范条款（卷 A S-08）＋ 新测试（T-40 12/12 + T-41 6/6 = 18/18）＋ 全量回归（0.1 20/20、0.2 78/78、0.3 18/18）＋ 成本对照（RM-45，09 §12）＋ 其余项决策记录（RM-43/44 不做 + 复核条件，14 §2.2）。
