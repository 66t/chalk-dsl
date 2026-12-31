# A3 对抗测试审计报告（对抗测试者视角）

审计日期：2026-12-31　审计人：独立审计智能体 A3
口径：产品 0.3（内部发布）与 0.4 edition（未对外发布）；Node v22.23.4，Windows + git bash。
范围：A 字段块边界、B 版本门控与谓词错误码、C 可见性（H1+H2）与越权绕过、D 存档与 J3 重标、E 确定性与退出码、F 自选健壮性。
临时目录（探针源码与产物全部保留，供复查）：`C:/Users/pc/AppData/Local/Temp/chalk-audit/a3/`（下称 `$A3`，内含 `lib.js`、`A.js`、`A2.js`、`B.js`、`B2.js`、`B3.js`、`C1.js`、`C_host.js`、`C2.js`、`D.js`、`E.js`、`F.js`、`F2.js`、`G.js`、`H.js` 与各夹具）。仓库只读，仅新增本报告。

## 结论（3–5 句）

未发现 P0：没有数据错误、没有在正确使用旗标时越过 `VISIBLE WHEN` 或宿主策略的读取，也没有崩溃或 `E_INTERNAL`。
主路径实测与规范一致：字段块 63/64/65、空块、键混用、卫生与嵌套转发；`VISIBLE WHEN` 版本门控与 0.4 谓词错误码（下述位置除外）；7 个受约束读出口缺 viewer 的 `E_ARG_MISSING`；H1∧H2 交集；query/prove/table/inspect/load 的隐藏行不可见；`save.save` 全量；`load` 指纹含 viewer；J3 重标与拒绝口径；`execute` 字节确定性与 0/1/2 退出码。
三项 P1：生成表多键诊断缺模板前缀与 `related` 展开帧（S-08 与 TPL-10 明确要求）；`VIEWER` 出现在规则/约束/操作原子项与命令参数映射时返回 `E_PARSE_EXPECTED`/`E_SEM_BAD_COMMAND` 而非 `E_SEM_UNDEFINED`；CLI 静默忽略未知旗标，`--lang 0.4` 下把 `--visibility` 拼成 `--visiblity` 会整体绕过宿主策略并照常返回全部行（fail-open）。
六项 P2 集中在信息与健壮性：`save.inspect` 对未知表未做契约校验与视角过滤、`save-relabel --dry-run` 单独使用被拒但提示称可用、无命令 `--json` 输出非 JSON、缺值旗标静默取默认、与 `Object.prototype` 同名标识符被误判、内容文件非法 UTF-8 被静默替换。

## 攻击矩阵（攻击 | 期望 | 实际 | 判定）

### A 字段块边界（`--lang 0.3`，0.4 下复测同）

| 攻击 | 期望 | 实际 | 判定 |
| --- | --- | --- | --- |
| 63 列 + `KEY(c0)` = 64 条 | 通过 | valid，exit 0 | 符合 |
| 64 条（末条 `KEY`，或含 `PRIMARY KEY` 的 64 列） | 通过（隐式键不重复计数） | valid | 符合 |
| 64 列 + `KEY`（65 条）、65 列含 PK | `E_TEMPLATE_LIMIT`，定位块 `{` | `E_TEMPLATE_LIMIT` @ 块`{`，message 条目数 65 | 符合 |
| 65 条且块实参未被模板使用 | 仍 `E_TEMPLATE_LIMIT` | 同 | 符合 |
| 经嵌套 APPLY 转发块 64/65 条；嵌套内 65 条未使用 | 64 通过 / 65 `E_TEMPLATE_LIMIT`，related 含外层帧 | 同（外层帧 Outer 在 related） | 符合 |
| 空块 `{}` | `E_PARSE_EXPECTED`，span 指向 `{` | `E_PARSE_EXPECTED` @4:12「字段块至少需要一个字段或 KEY」 | 符合 |
| 块内 `$x Int`、`1 Int`、`a 1`、`"a" Int`、`@Red Int`、`a @Red`、`a $t`、缺类型 | `E_PARSE_EXPECTED`，指违规位置 | 全部 `E_PARSE_EXPECTED` | 符合 |
| 块内重复列 | `E_SEM_DUPLICATE`，带模板前缀与 expansion+template-decl | 「模板 T 展开产物: 表 X 列重复: id」related 两项 | 符合 |
| 块内重复键列 / KEY 列不存在 / 无键 / 空键 `KEY()` / 两个 KEY | `E_SEM_DUPLICATE` / `E_SEM_UNDEFINED` / `E_SEM_NO_KEY` / `E_SEM_NO_KEY` / `E_SEM_DUPLICATE`，均带来源链 | 均命中且带前缀与 related；仅「两个 KEY」或 PK+KEY 场景缺来源链 | 部分：见 P1-01 |
| 块内 `PRIMARY KEY` 与 `KEY(a)` 混用、两处 PK、模板体字面 PK + 块内 KEY | `E_SEM_DUPLICATE`，带模板前缀与 related | `E_SEM_DUPLICATE`「表 X 在 R1 只允许一个功能键」，消息无前缀、related 为空 | 缺陷 P1-01 |
| 同表两处块形参（同参/异参） | `E_TEMPLATE_ARG`，消息含模板 T 与 `$p` | 同，related 含 expansion | 符合 |
| 块实参用于名称位/`$c $ty` 的类型位/表达式位/目标位/`LIMIT`/APPLY 目标/`KEY($k)` | `E_TEMPLATE_ARG`（对应消息） | 同（A31/A46/A35/A33/A34/A32b） | 符合 |
| 标识符、字面量实参传字段位 | `E_TEMPLATE_ARG` | 同 | 符合 |
| 模板体 `$c $ty` 与 `$f` 同表混写；0.3 下 `$c $ty` 写法 | 通过 | valid | 符合 |
| 同一块传模板内两张表、同块给两个模板 | 通过 | valid | 符合 |
| 嵌套 APPLY 转发块（合法） | 通过 | valid | 符合 |
| 对已存在表再 APPLY 块 | `E_SEM_DUPLICATE` | 「模板 T 展开产物: 表名重复: X」带 related | 符合 |
| 块内列名与模板体字面列同名 | `E_SEM_DUPLICATE` 带 related | 同 | 符合 |
| 卫生：模板体 `TYPE Foo` 与块内类型 `Foo` 同名 | 按调用方作用域解析，不捕获 | 调用方有 Foo 时 valid；无 Foo 时 `E_TYPE_UNKNOWN` 指块内条目并带 related | 符合 |
| 0.1 / 0.2 写字段块或 `TABLE $t { $f }` | `E_PARSE_EXPECTED` | 同（0.2 消息定位在模板体内，仍为 `E_PARSE_EXPECTED`） | 符合 |
| 模板环含块转发 | `E_TEMPLATE_CYCLE` | 「模板展开循环: A -> B -> A」 | 符合 |

### B 版本门控与 0.4 谓词错误码

| 攻击 | 期望 | 实际 | 判定 |
| --- | --- | --- | --- |
| `VISIBLE WHEN` 于 0.1/0.2/0.3（静态表、SAVE TABLE） | `E_PARSE_EXPECTED` 提示需要 0.4 | 同（4 例全中） | 符合 |
| 0.4 合法谓词：逻辑、比较、标量函数 `MAX/MIN/CLAMP`、枚举、Bool 列、Bool 字面量、`IN (1,2)` | 通过 | valid 且行过滤正确 | 符合 |
| 0.4 非 Bool 谓词（Int、算术、`VIEWER` 单值、String、非 Bool 列） | `E_TYPE_MISMATCH` | 同，消息含「必须为 Bool」 | 符合 |
| 子查询：标量、`EXISTS`、`IN (SELECT)`、`NOT EXISTS` | `E_SEM_SUBQUERY` | 同 | 符合 |
| `RANDOM` 于谓词 | `E_RANDOM_POSITION` | 同 | 符合 |
| 表限定列（本表/他表） | `E_SEM_UNDEFINED`，含「表限定」 | 同 | 符合 |
| 未知列、未知函数、未知枚举值 | `E_SEM_UNDEFINED` / `E_TYPE_ENUM` | 同（`@Nope` 为 `E_TYPE_ENUM`，非谓词专属规范项） | 符合 |
| 谓词内 `_`、聚合 `COUNT/SUM` | 非合法谓词 | `E_SEM_UNBOUND` / `E_SEM_AGG_POSITION` | 符合（规范未单列，未越界） |
| 0.4 模板体内 `VISIBLE WHEN` / 重复 `VISIBLE WHEN` / `VISIBLE`、`WHEN` 作列名 | `E_PARSE_UNEXPECTED` / `E_SEM_DUPLICATE` / 合法 | 同 | 符合 |
| `VIEWER` 于查询 WHERE、视图 SELECT/JOIN/WHERE、规则比较表达式、约束比较、操作 REQUIRES 比较/WHERE/赋值/效果、CLI `query` WHERE | `E_SEM_UNDEFINED`「VIEWER 只能用于 VISIBLE WHEN 谓词」 | 全部同（19 例） | 符合 |
| `VIEWER` 于规则体原子项、约束原子项、操作 REQUIRES 原子项 | S-09-03：谓词外 `E_SEM_UNDEFINED` | `E_PARSE_EXPECTED`「期望字面量，实际 'VIEWER'」 | 缺陷 P1-02 |
| `VIEWER` 于命令参数映射 `-> O(VIEWER)` | S-09-03：谓词外 `E_SEM_UNDEFINED` | `E_SEM_BAD_COMMAND`「参数映射只能引用命令参数」 | 缺陷 P1-02 |
| 0.1/0.2/0.3 下 `VIEWER` 作普通列名/变量；0.4 下作列名/表名 | 旧版合法；0.4 保留字拒绝 | 0.3 valid；0.4 `E_PARSE_EXPECTED` | 符合 |
| `--lang 0.4` 也可跑 0.3 字段块 | 0.4 ⊇ 0.3 | valid | 符合 |

### C 可见性（0.4 + H1 策略）

| 攻击 | 期望 | 实际 | 判定 |
| --- | --- | --- | --- |
| Host 配策略、固定无 viewer：7 个受约束出口 | 7/7 `E_ARG_MISSING` | table.read/query.run/analyze.prove/objects.describe/save.inspect/save.verify/save.load 全中；objects.list/save.save/save.replay/command.dryRun/validate 不需视角 | 符合 |
| 0.4 模型含谓词、无策略、无 viewer：同一组 7 出口 | `E_ARG_MISSING`（消息含 VISIBLE WHEN） | 7/7 命中且消息正确；validate/objects.list/replay/save.list 不要求 | 符合 |
| CLI `--visibility` 缺 `--viewer` | CLI 预检退出 1 | `E_ARG_TYPE` 退出 1（HOST-API §3.5 规定 CLI 成对，早于 Host 门槛，非缺陷） | 符合 |
| viewer 1 / 2 / `"1"` / `true` / `"*"`：table、query、prove | 严格相等过滤；`"*"` 全量 | Deck：1→(901,903)、2→(902,903)、`"1"`→(903)、true→(903)、`*`→全 3；Hand：1→101,102、`"1"`/true→空、`*`→全 4 | 符合 |
| 策略与谓词异列 AND（policy=owner，谓词=holder） | 交集 | table/query/view/rule/prove 仅 id=1；prove 被策略挡与被谓词挡均 false；inspect/load 计数 1/1/4 | 符合 |
| 查询绕过：子查询 IN/EXISTS/标量子查询、JOIN、视图、规则、UNION、GROUP BY+COUNT/SUM/MAX/MIN、HAVING | 仅可见行 | 全部仅可见行（viewer=1 时 101/102；COUNT=2；SUM=203） | 符合 |
| `table --filter`（=/IN/</or）、`--order-by`、`--columns`、`--save-in` 读路径 | 仅可见行 | 同（owner=2 过滤为空；`--save-in` 读 0.4 档 viewer=1 仅 2 行） | 符合 |
| `prove` 隐藏元组（表/视图/规则/自有视图） | proven:false、nodes:0、proof:null，无载荷 | 同；可见元组 proven:true | 符合 |
| `objects describe` 视角差异 | 不要求以外仅元数据，含 visibleWhen、无行值 | `visibleWhen=(owner = VIEWER)` 与 `((holder = VIEWER) OR (holder = 0))`，两视角一致 | 符合 |
| `save inspect` 计数（含策略+谓词 AND） | 按视角叠加 | Hand：1→2、2→2、`*`→4；异列 AND：1/1/4 | 符合 |
| `save inspect` 篡改档含模型外未知表 | 应按契约拒绝或不可见 | 返回 `{"Ghost":3,"Hand":2}`（未知表行数原样计数） | 缺陷 P2-01 |
| `save verify`：改字节 / 重算 checksum 造坏数据（主键重复） | 非裁判 message 脱敏、保留 code；裁判保留原文 | viewer=1/2：`E_SAVE_CHECKSUM`/`E_SAVE_CONTRACT` +「存档校验未通过（细节仅裁判视角可见）」；`*`：原文含 `[1,101]` | 符合 |
| `save save` 带 viewer=1 | 写全量且与裁判存档逐字节一致 | 与无 viewer 档逐字节相等（Hand 4 行） | 符合 |
| `save.load` 幂等指纹含 viewer | 同 requestId 换 viewer → `E_HOST_DUPLICATE_REQUEST` | 同；summary 计数按视角，加载后运行时全量（viewer=1 读 2 行，`*` 读 4 行） | 符合 |
| `explain` / `dry-run` / `execute` / `impact --queries` 对隐藏行 | S-09-04：写/约束/explain 为系统模式 | execute 可删隐藏行 (2,201)；explain 只回 bindings 元数据；impact 只回 refs | 符合（规范明确系统模式） |
| CLI 拼错 `--visiblity`（0.4 无谓词模型，策略 `Hand: owner`） | 未知旗标应拒绝；策略生效 | 旗标被静默忽略：不带 viewer 返回 4 行且 exit 0；带 `--viewer 1` 见 P1-03 | 缺陷 P1-03 |

### D 存档与 J3 重标

| 攻击 | 期望 | 实际 | 判定 |
| --- | --- | --- | --- |
| 0.2 battle `execute use_skill --save-out` → relabel `--to 0.3` → 0.3 load/verify/replay | 只改 languageVersion+checksum；目标版本可读可验可重放 | languageVersion 0.2→0.3、checksum `fnv1a:b3da4f2e`→`fnv1a:376abcaf`；load/verify ok，replay steps=1 | 符合 |
| 0.3→0.4、0.2→0.4 直达、0.2→0.3→0.4 链式 | 链式与直达逐字节一致 | checksum 均 `fnv1a:e2f3d0a8`，逐字节相等；0.4 load ok | 符合 |
| 0.1 存档（`0.9-r1`）`--to 0.2/0.3` | `E_MIGRATION_OP`（semanticChange:true），不产文件 | 同，`x12.json`/`x13.json` 均未生成 | 符合 |
| 降级 0.3→0.2、0.3→0.1、0.4→0.3 | `E_MIGRATION_OP` | 同 | 符合 |
| 同版本重标 / 未知 `--to` / 缺 `--save` / 缺 `--out` / 缺文件 | unchanged 不写；`E_ARG_TYPE` | 同 | 符合 |
| 重标后改数据字节、改 languageVersion（不改 checksum）、截断 JSON | verify/load 应失败 | 改数据：verify valid:false `E_SAVE_CHECKSUM`，load `E_SAVE_CHECKSUM`；改 lv：load `E_SAVE_FORMAT 不支持的 languageVersion: 0.2`；改坏 checksum 再重标被拒 | 符合 |
| 重标后只插入一个空白字节（非语义） | SAVE-03 仅覆盖语义字段 | verify/load 均通过 | 符合规范（口径说明，非缺陷） |
| 重标后截掉末尾换行（非 JSON 字节） | 仍合法 | load 通过；再截 3 字节 → `E_SAVE_FORMAT 存档不是合法 JSON` | 符合 |
| `relabel --dry-run --out/--in-place` | 不写文件、报告 changed | written:false，目标文件未生成/未改写 | 符合 |
| `relabel --dry-run` 单独使用（无 `--out`/`--in-place`） | 其错误提示自称「或用 --dry-run 仅查看结果」 | `E_ARG_TYPE`，exit 1 | 缺陷 P2-02 |

### E 确定性与退出码

| 攻击 | 期望 | 实际 | 判定 |
| --- | --- | --- | --- |
| 0.2 `execute --json` 连跑两次（固定/自动 request-id、同 `--save-out`、含 RANDOM 的 dnd `check`） | 输出字节一致 | 一致（2718 / 2890 字节；dnd 1602 字节；存档文件逐字节一致） | 符合 |
| UNAVAILABLE（同侧目标 use_skill；dry-run/execute/run） | 退出码 2，kind=unavailable | 3 例均 exit 2；`--json` 信封 `code=UNAVAILABLE`；人类输出 `UNAVAILABLE (...)` | 符合 |
| 错误（未知命令/未知表/缺参/坏 JSON/未知 lang/非法 viewer） | 退出码 1，`--json` 可解析 | 同；错误信封走 stdout，stderr 为空 | 符合 |
| `--json` 下 stdout 恒可 `JSON.parse` | 恒可 | 全部常规命令与错误可解析；仅 `node src/cli.js --json`（无命令）与 `--help --json` 输出人类 USAGE | 缺陷 P2-03 |
| `query --json` 连跑两次 | 文档输出含 elapsedMs | 仅 `elapsedMs` 不同（1 vs 2），其余字节一致 | 符合文档（说明） |

### F 自选健壮性

| 攻击 | 期望 | 实际 | 判定 |
| --- | --- | --- | --- |
| 深嵌套：query 括号 100/1000/4000/20000、AND 链 500/5000、规则 RHS 括号 2000、加法链 8000、0.2 IF 嵌套 | 超过深度上限报错，不崩溃 | 100 通过；1000+ 均 `E_PARSE_UNEXPECTED`「语法嵌套深度超过上限 200」；20000 为 Windows argv 过长（spawn `ENAMETOOLONG`，非程序问题） | 符合 |
| 模板嵌套 16 / 17 层（含字段块转发） | 16 通过 / 17 `E_TEMPLATE_DEPTH` | 同；17 层 related 含 16 个 expansion 帧 | 符合 |
| 60001 字符块列名、60001 字符表名、200k 字符串字面量 | 不崩溃 | 均 valid | 符合 |
| CRLF 的系统与内容文件 | 正常加载执行 | validate/execute 正常（v 5→6） | 符合 |
| UTF-8 BOM 开头 / system 非法 UTF-8 字节 / content 非法 UTF-8 字节 | 报错不崩溃 | BOM 与系统坏字节 `E_LEX_UNEXPECTED_CHAR`；content 坏字节被替换为 U+FFFD 后校验通过 | 部分：P2-06 |
| 18 种畸形存档 × verify/load/inspect；7 种畸形内容 | 不 `E_INTERNAL`，错误码归类 | verify 全为 ok:true+valid:false 带 `E_SAVE_*`；load/inspect 返回 `E_SAVE_FORMAT/CONTRACT/CHECKSUM`；内容 7 例均正确归类 | 符合 |
| 4 进程并发 `execute --save-out` 同一存档 | 不损坏 | 4/4 exit 0；最终 JSON 合法、checksum 完整、verify 通过 | 符合 |
| 极限参数 `--limit 0/-1/1e3/100000000`、乱码 cursor、`--seed -1/越界` | 正常错误码 | 0/-1 `E_ARG_TYPE`；1e3 `E_ARG_TYPE`；大 limit 通过；cursor `E_HOST_STALE_CURSOR`；seed 越界 `E_ARG_TYPE` | 符合 |
| 缺值旗标 `--limit/--seed/--order-by --json` | 应报参数缺失 | 均静默按默认处理并 exit 0 | 缺陷 P2-04 |
| 标识符 `__proto__`/`constructor`/`toString`/`hasOwnProperty` 作表名 | 合法标识符可用 | `E_SEM_DUPLICATE 表名重复: <名>` | 缺陷 P2-05 |
| 同名作规则/视图/操作名 | 合法标识符可用 | 规则 → `E_SEM_RULE_WRITES_TABLE`；视图 → `E_SEM_DUPLICATE`；操作 → `E_SEM_DUPLICATE 名称与类型冲突` | 缺陷 P2-05 |
| 块内/表体怪分隔符（前导逗号、双逗号、分号、`KEY(a,)`） | 与表体一致 | 表体与字段块同样接受前导/重复分隔符、尾分隔符；`KEY(,a)` 拒绝 | 符合（与表体一致） |

## 发现

### P0

无。未观察到数据错误、绕过可见性/策略的读取（正确旗标下）、崩溃或 `E_INTERNAL`。

### P1-01 生成表多键诊断缺模板前缀与 `related` 展开帧

- 现象：字段块（或模板体字面键）导致生成表出现第二个功能键时，`E_SEM_DUPLICATE` 的 message 为裸「表 X 在 R1 只允许一个功能键」，无「模板 T 展开产物: 」前缀，`diagnostics[0].related` 为空数组 `[]`。同族的重复列、无键、键列重复、键列不存在、未知类型均正确带前缀与 expansion/template-decl 帧，仅多键路径缺失。
- 复现（文件 `$A3/repro/f1_multikey.chalk` 内容：`TEMPLATE T($t, $f) BEGIN` / `TABLE $t { $f }` / `END` / `APPLY T(X, { a Int PRIMARY KEY, b Int PRIMARY KEY });`；`repro/empty.chalkc` 仅一行 `CONTENT PACK "r" VERSION 1;`）：
  `node src/cli.js validate --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system repro/f1_multikey.chalk --content repro/empty.chalkc --lang 0.3 --json`
- 实际输出（节选）：
  `"code": "E_SEM_DUPLICATE", "message": "表 X 在 R1 只允许一个功能键", "file": "repro/f1_multikey.chalk", "line": 4, "col": 33, "related": []`
  对照：`repro/f1_plain_tpl.chalk`（模板体字面两处 PRIMARY KEY）同为 `related":[]`；而 `A/A14_dup_col` 为「模板 T 展开产物: 表 X 列重复: id」且 related 含 expansion+template-decl。
- 规范依据：`docs/spec/CHALK-SPEC-v0.3.md` 卷 A A.3.4（诊断经来源链透出模板前缀与 `related` 展开帧，语义错误含 expansion+template-decl）、A.5.2 表（「生成表列重复 / 多键 / 键列重复 → `E_SEM_DUPLICATE`；related 展开帧」）、卷 B TPL-10（生成本诊断 `message` 带模板前缀，`related` 含 expansion/template-decl）。
- 根因定位：`src/sema/analyzer.js:651` 将合成键对象 `d.keys[1]` 传给 `err`，该对象只有 `columns/span`、没有 `expandedFrom`（`src/sema/template.js:318-322` 与 `:334-335` 压入 keys 时未挂 `expandedFrom`），于是 `err` 走不到前缀与 related 分支；且 T-40-09 的语义错误清单未包含「多键」，测试未覆盖。
- 建议：在 `template.js` 为生成的每条 key 补 `expandedFrom: ef`（或 `analyzer.js:651` 改用带 `span: d.keys[1].span` 与 `expandedFrom: d.expandedFrom` 的对象）；并把「多键」加入 T-40-09 断言。

### P1-02 `VIEWER` 出现在原子项与命令参数映射时错误码不符 S-09-03

- 现象：S-09-03 第 3 条把「`VIEWER` 出现在 `VISIBLE WHEN` 之外（查询 WHERE、视图、规则等）」统一归为 `E_SEM_UNDEFINED`。实测表达式位置（WHERE、视图 SELECT/JOIN、规则比较、约束比较、操作 REQUIRES 表达式/WHERE/赋值、效果表达式、CLI query）全部正确返回 `E_SEM_UNDEFINED`；但 `VIEWER` 出现在关系原子项的参数位（规则体、约束体、操作 REQUIRES 的 `H(x, VIEWER)`）返回 `E_PARSE_EXPECTED`，出现在命令参数映射 `-> O(VIEWER)` 返回 `E_SEM_BAD_COMMAND`。
- 复现（`$A3/repro/` 下四个文件，均配 `repro/empty.chalkc`，`--lang 0.4`）：
  `node src/cli.js validate --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system repro/f2_rule.chalk --content repro/empty.chalkc --lang 0.4 --json`（`f2_constraint.chalk`、`f2_op.chalk`、`f2_cmd.chalk` 同理）
  文件 `f2_rule.chalk`：`SAVE TABLE H { id Int PRIMARY KEY, owner Int }` / `RULE R(x) {` / `H(x, VIEWER)` / `}`（约束、操作同形，换 `CONSTRAINT C { H(x, VIEWER) }`、`OPERATION O(o: Int) { REQUIRES { H(o, VIEWER) } EFFECTS { set H(o).owner = 1 } }`；命令为 `COMMAND c(o: Int) -> O(VIEWER);`）。
- 实际输出：
  `f2_rule` → `E_PARSE_EXPECTED`「期望字面量，实际 'VIEWER'」@3:8；
  `f2_constraint` → `E_PARSE_EXPECTED`「期望字面量，实际 'VIEWER'」@3:8；
  `f2_op` → `E_PARSE_EXPECTED`「期望字面量，实际 'VIEWER'」@3:19；
  `f2_cmd` → `E_SEM_BAD_COMMAND`「命令 c 的参数映射只能引用命令参数」@6:24；
  对照 `f2_view.chalk`（`VIEW V AS SELECT d.id AS id FROM D AS d WHERE d.id = VIEWER;`）→ `E_SEM_UNDEFINED`「VIEWER 只能用于 VISIBLE WHEN 谓词」。
- 规范依据：`docs/spec/CHALK-SPEC-v0.4.md` 卷 A S-09-03 第 3 条及第 5 条（谓词外使用 `VIEWER` → `E_SEM_UNDEFINED`，0 新错误码）。
- 根因定位：`src/core/parser.js:696` 的项位置只接受变量/字面量，遇到 `kw VIEWER` 直接报解析错；`src/sema/analyzer.js:1083` 只接受 `Var` 节点，对 `Actor` 报 `E_SEM_BAD_COMMAND`。错误码仍属既有 104 码，但语义归类与规范文字不一致。
- 建议：在 `parser.js:696` 前识别 `t.type==='kw' && t.value==='VIEWER'` 并按 `E_SEM_UNDEFINED`（消息「VIEWER 只能用于 VISIBLE WHEN 谓词」）报；`analyzer.js:1083` 对 `expr.kind==='Actor'` 同样转 `E_SEM_UNDEFINED`。若认为原子项非表达式、不属 S-09-03 范围，则应在规范 S-09-03 明列该例外并同步 T-52-03。

### P1-03 CLI 静默忽略未知旗标，`--lang 0.4` 下拼错 `--visibility` 导致策略整体失效（fail-open）

- 现象：`parseArgv` 接受任意 `--xxx` 且不做白名单校验。`--lang 0.4` 下 `--viewer` 可以单独作 actor，因此当操作者把 `--visibility` 拼成 `--visiblity`（或 `--visibilty` 等）时：策略文件完全不加载、不报错、退出码 0；不带 `--viewer` 时 7 个 gated 出口也不再要求视角，直接返回全量行；带 `--viewer 1` 时只剩语言谓词生效，宿主策略列过滤被跳过，返回超过授权的行。
- 复现（前置夹具：`$A3/C/nopred04.chalk` = `TABLE Player { id Int PRIMARY KEY, name String }`、`TABLE Deck { slot Int PRIMARY KEY, card Int, holder Int }`、`SAVE TABLE Hand { owner Int, card Int, KEY (owner, card) }`（无 `VISIBLE WHEN`）；`C/content.chalkc` 为 `Player` 2 行、`Deck` 3 行、`Hand` 4 行 `(1,101)(1,102)(2,201)(2,202)`；`C/policy.json` = `{"tables":{"Hand":"owner","Deck":"holder"}}`）：
  正确旗标：`node src/cli.js table --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system C/nopred04.chalk --content C/content.chalkc --lang 0.4 --visibility C/policy.json --viewer 1 --name Hand --json`
  拼写错误：`node src/cli.js table --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system C/nopred04.chalk --content C/content.chalkc --lang 0.4 --visiblity C/policy.json --viewer 1 --name Hand --json`
- 实际输出：
  正确旗标 → `ok=true rows=[[1,101],[1,102]]`；
  `--visiblity` + `--viewer 1` → `ok=true rows=[[1,101],[1,102],[2,201],[2,202]]`，exit 0；
  `--visiblity` 且不带 `--viewer` → `ok=true rows=[[1,101],[1,102],[2,201],[2,202]]`，exit 0（既不报 `E_ARG_TYPE`，也不报 `E_ARG_MISSING`）；
  在有谓词的 `C/sys04.chalk` 上拼错 `--visibility`：`--viewer 1` 读 Deck 返回 `[[1,901,1],[3,903,0]]`，而正确旗标为 `[[1,901,1]]`（策略列被跳过）。
- 规范依据：`docs/HOST-API-V1.md` §3.5（可见性策略 fail-closed；`--visibility <file>` 为受约束配置口）、v0.4 规范 S-09-05（模型谓词/策略叠加与门槛）；CLI 用法文本仅列出有限旗标，未见「未知旗标忽略」的承诺。策略属于访问控制开关，静默失效违背 fail-closed 预期。
- 根因定位：`src/cli.js:38-66` 的 `parseArgv` 对任意 `--` 前缀写入 `flags`，`main` 从不校验未知键；同理 `--visibility` 之外的近似拼写都不被察觉。
- 建议：在 `parseArgv` 或 `main` 开头做已知旗标白名单（`system/content/query/command/args/... /visibility/viewer/lang/root/json/...`），未知旗标一律 `E_ARG_TYPE` 退出 1（`--json` 时输出错误信封）；至少对含 `visibility`/`viewer`/`lang` 近似拼写的键硬报错。若按「安全默认属越权风险」口径，本条可上调为 P0。

### P2-01 `save.inspect` 不校验模型契约，未知表行数对非裁判视角原样计数

- 现象：对一份 checksum 合法但 `tables` 含模型外 `Ghost` 表的存档，`save.load` 与 `save.verify` 报 `E_SAVE_CONTRACT`（「存档包含非存档表或未知表: Ghost」），而 `save.inspect` 只做信封校验，返回 `Ghost` 行数且不按策略列过滤（即使策略写了 `Ghost: owner`，因模型无此表被跳过）。
- 复现（`$A3/C/save_ghost.json` 为 `C/save04.json` 副本追加 `tables.Ghost=[[1,99],[2,99],[3,99]]` 并重算 checksum；策略 `C/policy.json`）：
  `node src/cli.js save inspect --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system C/sys04.chalk --content C/content.chalkc --lang 0.4 --visibility C/policy.json --viewer 1 --save C/save_ghost.json --json`
- 实际输出：`ok=true`、`data.tables = {"Ghost":3,"Hand":2}`；同档 `save verify --viewer 1` 返回 `valid:false`、`E_SAVE_CONTRACT` 脱敏消息；`load` 直接 `E_SAVE_CONTRACT`。`$A3/C/policy_ghost.json` 加 `Ghost: "owner"` 后仍为 `{"Ghost":3,"Hand":2}`。
- 规范依据：`docs/HOST-API-V1.md` §3.5（`save.inspect` 的 `tables` 计数按视角过滤并叠加谓词）、SAVE 契约（未知表应属契约错误）。
- 建议：`save.inspect` 在计算计数前调用模型契约校验（或至少拒绝/忽略模型外表的键），避免对非裁判视角泄露任意表的行数。

### P2-02 `save-relabel --dry-run` 单独使用被拒，与自身错误提示矛盾

- 现象：`--dry-run` 的提示文案写「或用 --dry-run 仅查看结果」，但参数校验在 `--dry-run` 下仍要求 `--out` 或 `--in-place`；单独 `--dry-run` 报 `E_ARG_TYPE`。配 `--out` 或 `--in-place` 时 dry-run 行为本身正确（不写文件）。
- 复现：`node scripts/save-relabel.js --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --save D/battle02.json --to 0.3 --dry-run --json`
- 实际输出：`{"ok":false,"code":"E_ARG_TYPE","message":"save-relabel 需要 --out <out.json> 或 --in-place（或用 --dry-run 仅查看结果）"}`，exit 1。
- 规范依据：`scripts/save-relabel.js` 自带 USAGE 与错误消息；J3 口径要求 dry-run 可预览不写盘。
- 建议：`outRaw === undefined && !inPlace && !dryRun` 时才报错，或删除提示中的「或用 --dry-run 仅查看结果」。

### P2-03 无命令 `--json` 与 `--help --json` 输出人类 USAGE，stdout 不可 JSON 解析

- 现象：`node src/cli.js --json`（无子命令）退出 1，stdout 为 USAGE 纯文本、stderr 为空；`node src/cli.js --help --json` 退出 0，同样输出 USAGE。其余全部命令与错误（含未知命令、缺参、`--json` 下 CLI 预检错误、未知 lang、非法 viewer）stdout 均为可 `JSON.parse` 的 13 字段错误信封，stderr 为空。
- 复现：`node src/cli.js --json`
- 实际输出（首行）：`CHALK CLI（语言版本 0.1 默认；0.2 / 0.3 / 0.4 经 --lang 或 CHALK_LANG 选择；全部调用经 Host API）`；exit=1；stderr 0 字节。
- 规范依据：CLI 公共选项 `--json 输出信封 JSON`；任务口径要求 `--json` 下 stdout 可解析（帮助/用法除外未明示）。
- 建议：`flags.help` 保持文本；无命令且带 `--json` 时输出 `cliError('E_ARG_TYPE', ...)` 信封，或在文档声明 `--help`/无命令不受 `--json` 约束。

### P2-04 缺值旗标被当作布尔 true，静默回落默认值

- 现象：`--limit`、`--seed` 后紧跟另一个旗标（如 `--json`）时 `parseArgv` 记为 `true`，`parseIntFlag` 对 `true` 直接返回 fallback（limit 默认 100、seed 默认 0）；`--order-by` 为 `true` 时 `typeof !== 'string'` 被整段跳过。均 exit 0，无任何提示。（`--root`、`--lang`、`--system` 缺值会报错，行为不一致。）
- 复现：`node src/cli.js table --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system F/base.chalk --content F/one.chalkc --lang 0.4 --name P --limit --json`（`--seed`、`--order-by` 同）
- 实际输出：`exit=0 OK`（limit 静默取 100）；`--seed` 同；`--order-by` 同。
- 规范依据：CLI 用法 `--limit N`、`--seed N`、`--order-by col[:asc|desc],...` 均要求取值。
- 建议：`parseArgv` 对已声明需要值的旗标在下一项不存在或为另一旗标时报 `E_ARG_TYPE`，不要生成 `true`。

### P2-05 与 `Object.prototype` 同名的合法标识符被误判为重复/冲突

- 现象：`model.types` / `model.tables` 等为普通对象且用真值判断成员，`__proto__`、`constructor`、`toString`、`hasOwnProperty`、`valueOf` 等名字命中原型属性，导致合法的单次声明被报错误码错误的 `E_SEM_DUPLICATE`/`E_SEM_RULE_WRITES_TABLE`。列名不受影响。
- 复现：`$A3/G/weird___proto__.chalk` 内容 `TABLE __proto__ { id Int PRIMARY KEY, v Int }`；`node src/cli.js validate --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system G/weird___proto__.chalk --content repro/empty.chalkc --lang 0.4 --json`
- 实际输出：`E_SEM_DUPLICATE「表名重复: __proto__」`；`TABLE toString` →「表名重复: toString」；`TABLE constructor` →「表名重复: constructor」；`RULE toString(x) { T(x, _) }` → `E_SEM_RULE_WRITES_TABLE「规则头不得指向表: toString」`；`VIEW constructor ...` → `E_SEM_DUPLICATE「视图名重复或与其他对象冲突: constructor」`；`OPERATION toString` → `E_SEM_DUPLICATE「名称与类型冲突: toString」`。
- 规范依据：标识符规则（字母/下划线开头；这些名字均为合法标识符），无禁用表；MDL/TYPE 错误码语义（重复声明才报重复）。
- 根因定位：`src/sema/analyzer.js:614/640/691/724` 直接读普通对象属性；`src/core/loader.js`/analyzer 建立 model 映射处未用 `Object.create(null)` 或 `hasOwn`。
- 建议：`model.types/tables/views/ruleGroups/operations/commands/enumValueType` 改 `Object.create(null)` 或全部成员判断改 `hasOwn`；补一条原型同名标识符回归用例。

### P2-06 内容文件含非法 UTF-8 字节时被静默替换为 U+FFFD 后通过校验

- 现象：内容 `.chalkc` 字符串字面量中出现非法 UTF-8 字节（如 `0xC3 0x28 0xFF`），`validate` 返回 `valid:true`，内容被 Node 以替换字符读入，无任何诊断；同字节出现在 `.chalk` 系统文件则报 `E_LEX_UNEXPECTED_CHAR`（一致地拒绝）。系统文件带 UTF-8 BOM 也报 `E_LEX_UNEXPECTED_CHAR`（字符 U+FEFF）。
- 复现：`$A3/F/badutf8.chalkc`（`CONTENT PACK "bad" VERSION 1;` + `P: (1, "<0xC3 0x28 0xFF>");`）；`node src/cli.js validate --root C:/Users/pc/AppData/Local/Temp/chalk-audit/a3 --system F/base.chalk --content F/badutf8.chalkc --lang 0.4 --json`
- 实际输出：`ok=true valid=true`，无 diagnostics（BOM 例：`E_LEX_UNEXPECTED_CHAR`「非法字符 ""」）。
- 规范依据：内容包语法未定义非法编码处理；属静默数据替换风险（输入字节与运行时字符串不一致）。
- 建议：读文件时用严格 UTF-8 解码（`TextDecoder('utf-8', {fatal:true})` 或校验替换字符），失败给 `E_PARSE_INVALID_CONTENT`/`E_LEX_UNEXPECTED_CHAR`；BOM 可显式剥离或明确拒绝并写入文档。

## 没打穿的（确认符合规范）

- 字段块数量与语义边界：63/64/65、含显式 KEY 的计数、未使用块实参仍检查、嵌套转发、0.1/0.2 版本门控、空块与 `$param`/字面量/枚举作列名或类型名、重复键/未知键/空键/无键、模板体 `$c $ty` 兼容、同块多表复用、对已存在表再 APPLY（`E_SEM_DUPLICATE` 带来源链）、卫生（块内类型按调用方作用域，不被模板体内同名 `TYPE` 捕获）、块实参错位（名称/类型/表达式/目标/LIMIT/APPLY 目标/KEY 列）全部命中规范错误码；0.4 下字段块同样生效。
- 版本门控与谓词语义：0.1/0.2/0.3 写 `VISIBLE WHEN`（静态表与 SAVE TABLE）均 `E_PARSE_EXPECTED` 且提示 0.4；0.4 非 Bool → `E_TYPE_MISMATCH`；子查询（标量/EXISTS/IN）→ `E_SEM_SUBQUERY`；`RANDOM` → `E_RANDOM_POSITION`；表限定列/未知列 → `E_SEM_UNDEFINED`（含「表限定」提示）；模板体内 `VISIBLE WHEN` → `E_PARSE_UNEXPECTED`；重复 → `E_SEM_DUPLICATE`；`VISIBLE`/`WHEN` 未相邻仍可作列名；0.3 下 `VIEWER` 仍是普通标识符；0.4 保留字作列名/表名被拒。`VIEWER` 在表达式位置（查询 WHERE、视图、规则/约束/操作比较与赋值、效果、命令外的表达式）全部 `E_SEM_UNDEFINED`（仅 P1-02 的原子项/命令映射例外）。
- 可见性门槛与越权：Host 直连验证策略已配无 viewer 时 7 个受约束出口全部 `E_ARG_MISSING`（消息正确），模型含谓词时同样 7/7；`objects.list`、`save.save`、`save.replay`、`command.dryRun`、`workspace.validate` 不受门槛影响；0.4 无策略可单给 viewer，<0.4 无策略构造 Host 带 viewer 被 `E_ARG_TYPE` 拒；非法策略形状/空 tables/指向视图或规则/列不存在均 `E_ARG_TYPE`，未知表忽略；固定视角逐调用不同值或 `"*"` 覆盖被 `E_ARG_TYPE` 拒，同值允许。
- 行级过滤无绕过：viewer 1/2/字符串/布尔/裁判在 table、query、table 视图与规则、save inspect/load 计数、prove 上的表现全部符合严格相等与 `"*"` 全量；策略列与谓词列不同时确实取 AND（仅交集行可见，inspect 计数 1/1/4）；query 的 IN/EXISTS/标量子查询、JOIN、UNION、GROUP BY/COUNT/SUM/MAX/MIN、HAVING、视图、规则源均只见可见行；`table --filter/--columns/--order-by`、`--save-in` 读路径同；`prove` 隐藏元组恒 `proven:false/nodes:0/proof:null` 且证明载荷不含他人行值；`objects.describe` 无行值、`visibleWhen` 文本与规范示例逐字一致（`(owner = VIEWER)`、`((holder = VIEWER) OR (holder = 0))`）；`save.verify` 非裁判脱敏 message 保留 code、裁判原文（含 `[1,101]`）；`save.save` 带 viewer 写全量且与裁判档逐字节一致；`save.load` 指纹含 viewer（同 requestId 换 viewer `E_HOST_DUPLICATE_REQUEST`），运行时全量、summary 按视角。
- 系统模式边界：`execute` 可修改/删除他人行、`explain/dry-run` 不按 actor 裁剪——S-09-04 明确写/约束/存档/重放/完整性与这些出口为系统模式（全量），不构成越权；`explain` 仅回 bindings 元数据，`impact --queries` 仅回 refs。
- J3 重标：0.2→0.3/0.4、0.3→0.4 只改 languageVersion+checksum 且数据/rng/revision/actionLog 不变，链式与直达逐字节一致；0.1→0.2/0.3 拒绝 `E_MIGRATION_OP`（semanticChange:true）且不产文件；0.2→0.1、0.3→0.2、0.3→0.1、0.4→0.3 降级均 `E_MIGRATION_OP`；同版本 unchanged 不写文件；`--out`/`--in-place`/绝对路径/缺参/未知 `--to`/坏 JSON/坏 checksum 归档均符合；重标后改数据字节、改 languageVersion、截断 JSON 的 verify/load 均失败（空白字节与末尾换行按 SAVE-03 仅语义字段口径不算篡改）。
- 确定性与退出码：`execute --json`（含自动 request-id、同 `--save-out`、含 RANDOM 的 dnd `check`）连跑两次逐字节一致；UNAVAILABLE 退出 2（人类与 JSON 两种输出），错误退出 1；错误信封在 `--json` 下输出到 stdout、stderr 为空且可解析（P2-03 的空命令/help 除外）；`query --json` 仅文档字段 `elapsedMs` 随运行变化（1/2），其余一致。
- 健壮性：深嵌套受语法深度 200 拒绝（`E_PARSE_UNEXPECTED`），模板深度 16/17 边界正确（17 层 related 完整），60001 字符标识符与 200k 字符串可处理，CRLF 正常，18 种畸形存档与 7 种畸形内容全部归入 `E_SAVE_*`/`E_CONTENT_*`/`E_LEX_*` 无 `E_INTERNAL`，4 进程并发写同一 `--save-out` 全部成功且最终档可 verify，`--limit 0/-1/非整数`、乱码 cursor、`--seed` 越界均返回规范错误码。

## 建议优先级

1. P1-01：`src/sema/template.js` 生成的 key 补 `expandedFrom`（或 `src/sema/analyzer.js:651` 传入带 `expandedFrom` 的节点），补「多键」T-40-09 用例。改动小、直接消除与 S-08/TPL-10 的规范偏差。
2. P1-03：`src/cli.js` 增加旗标白名单，未知旗标（尤其 `--visibility` 的近似拼写）一律 `E_ARG_TYPE` 退出 1；这是访问控制 fail-open，建议按发布阻断项处理。
3. P1-02：`VIEWER` 在项位置与命令映射返回 `E_SEM_UNDEFINED`（或修订 S-09-03 明列例外并同步 T-52-03），二者择一保持规范与实现一致。
4. P2-01：`save.inspect` 增加模型契约校验（拒绝模型外表），关闭未知表计数泄露。
5. P2-05：analyzer 的 model 映射改无原型对象或 `hasOwn`，避免合法标识符被误拒。
6. P2-04、P2-02、P2-03、P2-06：CLI 缺值旗标报错、relabel dry-run 口径统一、`--json` 无命令输出信封、内容文件严格 UTF-8 校验，按体验/数据完整性批次处理。
