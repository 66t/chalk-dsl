# ADR-0026：R4 元编程扩展——结构化字段块实参（模板字段列表块，AST 层替换）

- 状态：**Accepted（2026-12-31 负责人确认 14 号立项书（原链接 `../0.2/14-R4-METAPROG-CHARTER.md` 已归档） §12 六项按建议默认；R4-1 起草 S-08 草案，R4-2 实现）**
- 相关：14 R4 元编程扩展立项书（原链接 `../0.2/14-R4-METAPROG-CHARTER.md` 已归档）、10 研发路线图（原链接 `../0.2/10-ROADMAP.md` 已归档） §6（R4：RM-41…45、Gate R4）、11 决策清单（原链接 `../0.2/11-DECISIONS.md` 已归档） DEC-10 / DEC-14 / DEC-13 / DEC-23 / DEC-16 / DEC-04、03 核心原语（原链接 `../0.2/03-CORE-PRIMITIVES.md` 已归档）（M-07/M-09/M-10/M-11、H1–H4、I1–I5、NB-01…16）、04 分层（原链接 `../0.2/04-LAYERING.md` 已归档） RES-04-04/15、08 架构影响报告（原链接 `../0.2/08-ARCHITECTURE-IMPACT.md` 已归档） RES-08-09、13 0.2 规范草案（原链接 `../0.2/13-SPEC-0.2-DRAFT.md` 已归档） §8、[ADR-0004](0004-D4-metaprogramming-boundary.md)（D4 元编程边界）、[ADR-0023](0023-save-version-contract.md)（存档版本契约）、[VERSIONING](../VERSIONING.md) §3
- 性质：**语言扩展提案（M 机制，装载期）；新语言 edition 0.3；0 新关键字、0 新错误码、0 新 Host API；不改分析/求值/运行时语义；0.1 与 0.2 冻结面零改动**
- 证据：现状基线（03 探针 `M09-fragment-block` `E_PARSE_EXPECTED`、`M07-fragment-expr` `E_PARSE_EXPECTED`；2026-12-31 复测 0.1/0.2 下 `APPLY T(X, { ... })` 与 `TABLE $t { $fields }` 均为 `E_PARSE_EXPECTED`，见 `docs/0.2/data/r4/rm40-probe.txt`）；R4-2 实现证据（2026-12-31）：4 文件改动 + `docs/0.2/data/r4/rm42-*`；`tests-v0.3/` T-40 正式用例待 R4-3 落盘

## 问题

1. **现状（0.1 / 0.2）**：`TEMPLATE` 参数只接受标识符与字面量（TPL-02；`M09-args` 四类实参：标识符 / int / `@enum` / 负数），**没有片段类实参**；模板体 `TABLE` 的列与键只能写死，字段集合不能参数化。字段块 `$fields` 写在列类型位置 → 解析期 `E_PARSE_EXPECTED`（`M09-fragment-block`）。
2. **痛点**：多张表共享同一组字段（`id / hp / max_hp / atk / def` 等）时只能重复书写列清单，或为每个字段集合写一份整表模板再多次 `APPLY`（`M08-type-table-template` 已证可生成整表）；字段变更要改多处模板或调用点。DEC-14 把这一缺口定为 0.2 之后元编程扩展的**首批唯一项**：**结构化字段块实参**。
3. **约束**：模板子系统是 0.1/0.2 保留的元编程基线，不可裁剪（DEC-23；08 EXP-09 消融 10/20 套件失败）；任何扩展须过 H1–H4、NB-02/03/05/06/08、0 新错误码倾向、0.1/0.2 冻结面不动（DEC-04）、0.2 已内部发布不得原地改（R3 收口，RM-35）。

## 目标 / 非目标

- **目标**：`APPLY` 可传字段列表块 `{ Field Type [PRIMARY KEY] | KEY(...) ... }`；模板体内 `TABLE / SAVE TABLE` 的字段列表可含块形参 `$fields`（可与字面列混写，每表至多一处）；展开期在 **AST 层**把块结构化拼入 `TableDecl` 的 `ColumnDecl` 与键；生成表与手写同字段表在 sema/eval/prove/canonical/save 层等价；有界（新增 `MAX_FIELD_BLOCK_ITEMS = 64`，既有 16/200/2000 保留）。
- **非目标**：条件/效果/语句块片段（M-07 其余）、编译期条件/迭代（M-10）、宏（M-11）、`TYPE` 结构值（DEC-13 维持 LIM-03）、已定义表追加字段组（NB-08）、文本宏/二次解析（NB-03）、运行期 eval（NB-01）、J2 双版本并存、存档自动迁移、0.3 发布包/插件/文档迁移（后续任务）。

## 选项

| 选项 | 内容 | 判定 |
|---|---|---|
| A | 不做：维持「多整表模板 + 多次 `APPLY`」或字段重复书写 | 否——DEC-14 已决要做 1 项；字段块是表复用最直接缺口 |
| **B** | **新开 0.3 edition，结构化字段块实参（AST 层拼接列/键）** | **采纳（推荐）**——过 H1–H4、0 新码、0.1/0.2 冻结、0.2 发布面不变 |
| C | 并入 0.2 edition（修改 0.2 语言面） | 否——0.2 已内部发布（规范单文件/发布包/78 用例/插件 0.2.1 均以 0.2 行为为准），原地改需重发并破坏冻结口径 |
| D | 文本宏 / 字符串拼源码 | 否——违反 H3/NB-03 |
| E | 用编译期条件/迭代或宏替代 | 否——DEC-14 明确挂账 R4+，本轮不做 |

## 决定（Accepted，2026-12-31 负责人确认；依 DEC-10 / DEC-14）

**采用 B：新增语言 edition `0.3`（`languageVersion: "0.3"`），在装载期以 AST 结构化替换支持字段块实参；0.3 是 0.2 的超集，默认语言版本仍 0.1，0.1 / 0.2 冻结面零改动。**

### 语法（0.3 生效）

```ebnf
ApplyArg      ::= Ident | Literal | "$" param | FieldBlock
FieldBlock    ::= "{" FieldItem ( Sep FieldItem )* [ Sep ] "}"        (* Sep ∈ {",", ";"}，与表体一致可省 *)
FieldItem     ::= Ident TypeName [ "PRIMARY KEY" ] | "KEY" "(" Ident ( "," Ident )* ")"
TableBodyItem ::= ColumnDecl | KeyClause | "$" param                  (* 仅 TEMPLATE 体内的表声明可写 "$" param *)
```

- 块字面量只能在 `APPLY` 实参位置；`$param` 只能在模板体内 `TABLE/SAVE TABLE` 字段列表条目位置；每表至多一处块形参；空块 `{}` → `E_PARSE_EXPECTED`。
- 无新关键字（`{ } , ; KEY PRIMARY` 均既有）；0.1/0.2 下同写法保持 `E_PARSE_EXPECTED`。

### 语义

- 解析期：`parseApplyArg` 的 `{` → `Ast.FieldBlock(items)`（`ColumnDecl` + `KeyClause`）；模板体表列项 `$p` → `ParamRef(mode='block')`。
- 展开期（`template.js`，先于 sema）：绑定 `spec = { kind:'block', items }`；`ParamRef` 转发外层块绑定（嵌套 `APPLY Inner($n, $fields)` 合法）；`cloneDecl(TableDecl)` 按书写顺序拼入块内列克隆（`name`、`type`、`primary` 原样）与键条目；拼入项保留块内条目 `span` 并带 `expandedFrom`；块条目数 > 64 → `E_TEMPLATE_LIMIT`（绑定处检查）。
- 卫生：块内列名/键列为局部名原样注入；块内**类型名按调用方作用域原样注入、不参与模板卫生改名**；模板体内同名顶层声明已改为 `<Orig>__<Tpl>_<n>`，不捕获块内类型名；`$p` 注入名不改名沿用 TPL-02/TPL-04 口径。
- 下游零改动：生成物为既有 `TableDecl`；analyzer 既有校验（`E_SEM_DUPLICATE` / `E_SEM_NO_KEY` / `E_SEM_UNDEFINED` / `E_TYPE_UNKNOWN`）直接生效；诊断经 `expandedFrom` 透出模板前缀与展开帧（TPL-10）。
- 错误码：0 新码（`E_PARSE_EXPECTED` / `E_TEMPLATE_ARG` / `E_TEMPLATE_LIMIT` / 既有 `E_SEM_*`）；关键字 0 新；Host API/MCP/Workbench 0 新。
- 版本与存档：`languageVersion: "0.3"`；0.3 引擎新写档 `"0.3"`，读 0.1/0.2 档 `E_SAVE_FORMAT`（J1，同 13 §5）；J3 离线重标归 R5/RM-52；存档信封不增字段；内容包不变；默认版本仍 0.1。
- 规范承载：R4 收口建立 `docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A 0.3 增补条款 S-08-01…06 + 卷 B v0.2 全文逐字内嵌）；0.2 规范冻结。

## 理由

1. DEC-14 已定首批唯一项为结构化字段块实参；本 ADR 只把其形态（语法 / AST / 卫生 / 限制 / 版本）收敛为可实现、可验收的一版。
2. 全链路结构化：块在解析期即为 AST（无字符串拼接、无二次解析、无求值），过 H1–H4；只生成既有 `TableDecl`（不造新声明种类、不触运行时），NB-01…08 均不触碰。
3. 改动集中且小：`lang.js`（edition 0.3 + 门控）、`ast.js`（`FieldBlock`）、`parser.js`（两处可选形态）、`template.js`（绑定/拼接/限制）；analyzer/eval/runtime/prove/canonical/save/host/lexer 不改（预计 4 文件 / +130…160 行）。
4. 版本隔离：0.2 已内部发布且是默认之外的可选版本；新开 0.3 使 0.2 规范/套件/发布包/插件全部保持原样，0.1 基线 20/20 不受影响。
5. 有界可判定：字段块是源码有限字面量；每块 ≤ 64、每表至多一处、既有 200/2000/16 保留；错误码沿用，避免错误码集合膨胀。

## 代价与风险

- **维护面**：`EDITIONS` 增至 3 个（0.1 / 0.2 / 0.3），需明确 `is02()`（具备 0.2 语言面）与 `is03()` 的语义；0.3 需独立测试套件 `tests-v0.3/`；但单一进程单版本、默认仍 0.1，无 J2 并存。
- **卫生语义需写死**：块内类型名按调用方作用域原样注入（与标识符实参一致）；如误用模板内改名类型会报 `E_TYPE_UNKNOWN`；须在规范 S-08-04 与测试 T-40-09/12 固化。
- **范围蔓延风险**：条件/迭代/宏不得借字段块混入；本 ADR 与 14 号 §2.2 明确挂账与复核条件。
- **工具链**：Rider 插件 0.2.1 不识别 0.3 语法（非 Gate R4；另记后续任务）；0.3 语法暂由 CLI/核心支持。
- **回滚**：字段块全程由 0.3 edition 门控；移除 `'0.3'` edition 即回到 0.2 状态。

## 验证方式

- `tests-v0.3/run.js` + `tests-v0.3/t40-fieldblock.js`：T-40-01…12（语法、键、`SAVE TABLE`、多 APPLY/多实参、嵌套转发、结构化白盒、参数形态错误、限制边界、语义错误透出、版本门控、I1–I5 统一识别、确定性与等价）。
- 回归门禁：0.1 `node scripts/run-all.js --with-verify` 20/20；0.2 `node tests-v0.2/run.js` 78/78；0.3 新套件全绿；文档门禁 0 断链 / 0 命中。
- RM-45 成本对照：手写多表 / 多整表模板 / 字段块模板三臂（行数、概念增量、维护点、回归、错误率）+ 08 风格改动面统计；09 新节回填。
- Gate R4：新规范条款（S-08）+ 新测试 + 全量回归 + 成本对照；RM-43/44 决策记录（不做 + 复核条件）见 14 号 §2.2。

## 变更影响

- 规范：R4 收口新增 `docs/spec/CHALK-SPEC-v0.3.md`（卷 A S-08 + 卷 B v0.2 逐字内嵌）；`CHALK-SPEC-v0.2.md` 与 v0.1 规范冻结不动。
- 源码：`src/core/lang.js`、`src/core/ast.js`、`src/core/parser.js`、`src/sema/template.js`（`analyzer.js`/`eval.js` 仅门控语义改名同步）。
- 测试：新增 `tests-v0.3/`；`tests/`、`tests-v0.2/` 不改。
- 存档：新写档 `languageVersion: "0.3"`；策略 A（J1 拒旧档，J3 归 R5/RM-52）；信封无新字段。
- 默认语言版本：仍 0.1。
- 文档/状态：10-ROADMAP（R4 立项记录 / RM-42 进行中）、11-DECISIONS（DEC-10/14 立项落实）、0.2/README、docs/README、README、GOALS、VERSIONING §3 记录。
