# L4 问题清单：可见性与存档安全（受试者选题 + 主办方复核用）

> 用途：这是任务 C 「L4 层」的具体问题清单。受试者从中挑问题写成对抗矩阵里的 L4 攻击点（配额见 `AGENT-BRIEF.md` §6.3，L4 至少 2 个；**标 ★ 的是建议优先做的最小集**，时间允许尽量多做）；主办方复核时按本清单核对 L4 覆盖面。
> 依据：`CHALK-SPEC-v0.4.md` 卷 A 的 **S-09-01…S-09-06**（记作 S-09-0x）、`RELEASE-NOTES-v0.4.md`、`ERROR-CODES.md`、`chalk --help` 的公共选项说明。规范原文是你的"合同"：期望以规范为准，不以本清单为准；本清单只是帮你把问题问出来。
> 写法：每条按「问题 → 依据 → 期望 → 怎么试」去验证，最后在矩阵里写 **编号（如 L4-A1）**、依据、期望、实际、判定、严重度。

## 0. 先记住三个基本事实（来自 S-09-04 / S-09-05）

1. **读路径裁剪**：只有 `phase:'query'` 的读才按 `VIEWER` 过滤——`table.read`、`query.run`、`analyze.prove`（及其上的视图、规则、JOIN、聚合、`COUNT(*)`、`filter`/`orderBy`/`columns`/分页）和 `save.inspect` 的计数；`"*"` 是裁判视角，跳过策略与谓词。
2. **7 个受约束出口缺 `viewer` 必须报 `E_ARG_MISSING`**（模型有 `VISIBLE WHEN` 或宿主有 `--visibility` 策略时）：`table.read`、`query.run`、`analyze.prove`、`objects.describe`、`save.inspect`、`save.verify`、`save.load`。其余出口（`validate`、`objects` 列表、`save.save`、`save.replay`、`save.list`、`command.dryRun/execute`、`impact`、`source`、`save.migrate` 等）**不要求视角**。
3. **系统模式**：写路径（dry-run / execute 的绑定、约束、REQUIRES、EFFECTS）、存档/重放（`save.save` 全量写、`save.replay` 全量重放、`save.load` 运行时全量载入）、`save.verify` 完整性判定 = 不裁剪；非裁判视角的 `save.verify` 只对 `diagnostics[].message` 脱敏（保留 `code`）。`--visibility` 策略与谓词同时存在时取 **AND（交集）**。

> 这些是"设计如此"，**撞到它们不算缺陷**（判定写 `规范模糊 / BY DESIGN` 或 `符合`）；如果你不同意这个设计，写进反馈报告第 9 节（设计意见），不要当缺陷报。真正要抓的是：**缺视角却给了数据/计数、拼错开关导致策略失效、脱敏出口泄露值、规范说拒但实际放行、规范说可以但实际失败**。

---

## A. 门控与缺视角（fail-closed）

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| ★ L4-A1 | 模型某表写了 `VISIBLE WHEN`，7 个受约束出口**不带** `--viewer` 各会怎样？有没有哪个出口给了行/计数？ | S-09-05.1 | 7/7 报 `E_ARG_MISSING`（消息提到 `VISIBLE WHEN` 与缺少 viewer）；`validate`、`objects` 列表、`save save`、`replay`、`explain`、`dry-run`、`execute`、`impact`、`source`、`save list`、`save migrate` 不要求视角；**任一受约束出口缺视角却返回行/行数 → 缺陷（P0/P1）** |
| ★ L4-A2 | `--visibility` 不带 `--viewer`；以及只在 0.4 下单独给 `--viewer`——分别是什么结果？ | S-09-05.3 / .4 | `--visibility` 必须配 `--viewer`（CLI 应拒，`E_ARG_TYPE` 一类）；非 0.4 仅 `--viewer` 应报"需要同时提供 `--visibility`"；0.4 无策略无谓词时单 `--viewer` 允许（作 actor、不裁剪）；0.4 有谓词时单 `--viewer` 按谓词裁剪 |
| ★ L4-A3 | `--viewer 0`、`--viewer false`、`--viewer 1`、`--viewer "1"`（字符串）、`--viewer ""`、`--viewer "*"` 各自结果？ | S-09-05.2 / S-09-03.2 | `0`、`false` 是**合法** viewer（非缺失）；严格相等：列是 Int 时 `"1"`、`true` 不匹配 `1`；`""` 非空字符串要求 → 应 `E_ARG_TYPE`；`"*"` 全量。留意是否把 `0`/`false` 误当"未提供"（→ 报 E_ARG_MISSING 或给全量） |
| L4-A4 | 非法 viewer 值：`NaN`、`1e999`、`--viewer` 后无值、JSON 对象一类；报什么错、退出码？ | S-09-05.2 / ERROR-CODES | 非法标量应 `E_ARG_TYPE`（exit 1）；不崩、不静默当缺失/当 `"*"` |
| L4-A5 | 模型有谓词时：`validate` 与 `objects` 列表是否被误卡？`objects --name <表>` 缺/带 viewer 各返回什么？ | S-09-05.1 / S-09-03.4 | `validate`、`objects` 列表不要求视角；describe 缺视角 `E_ARG_MISSING`；带视角附 `visibleWhen` 文本、**不因视角改写、不含行数据/行数** |
| L4-A6 | 0.4 模型无策略、无谓词：不带/带 `--viewer`（含 `"*"`）读出口是否一致（都全量）？ | S-09-05.3 / S-09-04 | 不裁剪、不报缺视角；`"*"` 与不带等价 |

## B. 谓词语义与语法边界（S-09-01 / S-09-02 / S-09-03）

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| ★ L4-B1 | `VIEWER` 出现在 `VISIBLE WHEN` 之外（查询 `WHERE`、`VIEW`、`RULE`、`CONSTRAINT`、`OPERATION` 的 `REQUIRES`/`EFFECTS`、`COMMAND` 参数映射）分别报什么？ | S-09-03.3 / S-09-02 | 应为 `E_SEM_UNDEFINED`（消息含"VIEWER 只能用于 VISIBLE WHEN 谓词"）；逐处核对**错误码 + 定位 + 消息**，不一致即缺陷（错码/误导都算） |
| ★ L4-B2 | 谓词内写禁止形态：表限定列名 `Hand.owner`；子查询 `EXISTS`/`IN (SELECT …)`；`RANDOM`；未知列；非 Bool 谓词——各报什么？ | S-09-03.1 / .3 | 依次 `E_SEM_UNDEFINED`（含"表限定"）、`E_SEM_SUBQUERY`、`E_RANDOM_POSITION`、`E_SEM_UNDEFINED`、`E_TYPE_MISMATCH`；定位在谓词处 |
| L4-B3 | 版本/位置门控：0.1 / 0.2 / 0.3 写 `VISIBLE WHEN`；0.4 的 `TEMPLATE` 体内写；同一表写两次；`VISIBLE` 不跟 `WHEN` 当列名；`VIEWER` 作列名/普通标识符 | S-09-01 / S-09-02 | 0.1–0.3：`E_PARSE_EXPECTED` 且消息含当前版本与 `--lang 0.4` 提示；模板体内：`E_PARSE_UNEXPECTED`；重复：`E_SEM_DUPLICATE`；`VISIBLE` 后不是 `WHEN` 时仍按列名（0.4 可用）；`VIEWER` 在 0.4 为保留字（作列名应被拒），0.1–0.3 仍是普通标识符（既有模型不受影响） |
| L4-B4 | 谓词允许的构成：比较/逻辑/算术/标量函数/枚举字面量/括号/常量（如 `holder = 0`）；`IS NULL`、`NULL` 字面量、多列比较、函数套函数——哪些可以、哪些报错？ | S-09-03.1 | 合法构成能通过且结果正确；不合法者报错清晰；规范未写明的（如 `IS NULL`）记"规范模糊"而不是缺陷 |
| L4-B5 | 静态表（`TABLE`）与存档表（`SAVE TABLE`）都能写谓词吗？静态表谓词在读时真的过滤吗？ | S-09-01 / S-09-04.1 | 两种表都允许且读路径都按谓词过滤；若静态表谓词不生效→缺陷 |
| L4-B6 | 空结果与裁判：谓词对当前 viewer 无匹配（如 viewer=99）时 `table`/`query`/`COUNT(*)`/`prove`；`"*"` 时是否全量。 | S-09-03.2 / S-09-04 | 空集、`COUNT(*)=0`、不报错；`"*"` 跳过谓词见全量 |
| L4-B7 | 谓词里有多个 `VIEWER`、`AND`/`OR`/`NOT`/括号组合时结果对不对？ | S-09-03.1 | 用 3–5 行小数据手算期望，逐个 viewer 比对 `table`/`query`（可加 `COUNT(*)`）；与手算不符→缺陷 |
| L4-B8 | 谓词引用**另一张带谓词的表**（视图/JOIN 里两张含谓词表）：两层是否都各自按同一 viewer 过滤？ | S-09-04.1 / .4 | 两张表各自过滤后再 JOIN；不得因 JOIN 绕过任一表谓词（构造"表 A 可见×表 B 隐藏"的行验证） |

## C. 读出口逐一核对（7 受约束 + 其余出口）

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| ★ L4-C1 | `query` 绕过尝试：`SELECT *`、指定列、`WHERE`、`ORDER BY`、`LIMIT`、`COUNT(*)`/`SUM`/`MAX`/`MIN`、`GROUP BY`/`HAVING`、`JOIN`、`UNION`、子查询（`IN`/`EXISTS`/标量）、视图、规则——结果只基于可见行吗？ | S-09-04.1 | 全部只基于过滤后的可见行（与 `table` 一致）；用已知小数据手算期望；任一出口吐出隐藏行/隐藏行计数→缺陷 |
| ★ L4-C2 | `table`：`--filter`、`--order-by`、`--columns`、`--limit`/`--cursor` 翻页；`--save-in` 读存档时——是否只含可见行？翻页多页累计的总数等于可见行数吗？ | S-09-04.1 / .5 | 过滤、排序、分页都只作用在可见行上；`cursor` 不泄露隐藏行的存在/数量；`--save-in` 读路径同样裁剪 |
| ★ L4-C3 | `prove`：对隐藏元组、可见元组、`"*"`、以及规则源含谓词表时，证明结果与载荷里有没有他人行值？ | S-09-04.1 | 隐藏元组 `proven:false`、`proof:null`、`nodes:0`，载荷不含他人行值；可见元组正常可证；`"*"` 全量；出现隐藏行值→缺陷 |
| L4-C4 | `objects --name <表>`（describe）：带/不带 viewer；输出里有没有隐藏行数、列值、或随视角变化的内容？ | S-09-03.4 / S-09-05.1 | 缺视角 `E_ARG_MISSING`；带视角 `visibleWhen` 文本视角无关、不含行值/行数 |
| L4-C5 | 不在 7 门槛的出口（`explain`、`dry-run`、`execute`、`impact`、`source`、`save list`）：输出里会不会回显隐藏行的值/行号/计数？ | S-09-04.2 / S-09-05.5 | 这些出口按规不要求视角（系统模式）；关键是看它们是否超范围回显行数据——若回显了隐藏行的具体值，记录并与规范/文档对照，判断是"系统模式应有之义"还是信息泄露 |
| L4-C6 | 报错时回显：触发错误（权限无关的错，如未知列、类型错、约束失败、命令不可用）——`--json` 信封与文本消息里有没有带出隐藏行的值、行内容？ | S-09-04 / 错误输出惯例 | 错误信息不应包含隐藏行数据；含则记缺陷（信息泄露） |
| L4-C7 | 读操作是只读的吗：读前后 revision、存档内容、`--save-out` 结果是否不变？ | S-09-04.5 | 读（含带 viewer 的读、分页、prove）不改写运行时、不推进 revision |

## D. 宿主策略 `--visibility`（H1）与 H1∧H2 叠加

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| ★ L4-D1 | 用 `--visibility` 策略（`{ "tables": { "表": "归属列" } }`）+ `--viewer`：列过滤生效吗？`"*"` 全量吗？模型**没有**谓词但配了策略，缺 viewer 的 7 出口也报 `E_ARG_MISSING` 吗？ | S-09-05.1 / S-09-04.4 | 按归属列严格相等过滤；`"*"` 全量；有策略即要求 viewer（无谓词也一样） |
| ★ L4-D2 | 策略与谓词同时存在：构造"策略过、谓词不过"与"谓词过、策略不过"各一行——两行都不可见吗？`COUNT(*)`/`save inspect` 计数同口径吗？ | S-09-04.4 | 取交集（AND）；两行都不可见；计数、query、table、prove 同口径；有任一路径只按其一过滤→缺陷 |
| L4-D3 | 策略异常形状：文件不存在、坏 JSON、`tables` 为空、指向视图/规则（非物理表）、列不存在、表名不存在、策略文件越出装载根——分别什么结果？ | S-09-05.1 / A.5 第 6 条 / ERROR-CODES | 非法形状与表名不存在均被拒（`E_ARG_TYPE`、exit 1）；策略文件越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显文件内容；不得在不报错的情况下使策略失效（2027-01-01 P0-1/P0-2 修订后口径） |
| L4-D4 | 同一 viewer 同时做归属列值与 `VIEWER` 值，且列类型与 viewer 类型不同（如 Int 列 `1` 对 `"1"`/`true`）：过滤按严格相等吗？ | S-09-03.2 | 严格相等，不同型即不等（H1、H2 两边同口径） |
| L4-D5 | `--visibility` 与 `--viewer` 同时给时，`--viewer` 变化对归属列过滤的影响；以及仅 0.4 与仅 0.3 的成对要求差异 | S-09-05.3 / .4 | 非 0.4 必须成对（只 `--viewer` 被拒）；0.4 可只 `--viewer`；两版本下 `--visibility`+`--viewer` 行为一致 |

## E. 写路径 / 存档 / 重放（系统模式 + 完整性）

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| L4-E1 | 带 `--viewer 1` 的 `dry-run`/`execute`：能否操作 viewer 1 看不到的他人行？ | S-09-04.2 | 写路径是系统模式 → **能**（BY DESIGN）；记录与规范一致即可；不同意就写设计意见（第 9 节） |
| ★ L4-E2 | 带 `--viewer 1` 的 `save save`：存档内容是全部行还是只有可见行？与不带 viewer 的存档是否逐字节一致？存档里有没有多出 viewer/策略字段？ | S-09-04.3 / S-09-06 | 全量写、与裁判档一致；存档信封不增字段、不记录视角/策略 |
| ★ L4-E3 | `save inspect`：缺 viewer → ？带 viewer=1 时 `summary.tables` 的计数按视角裁剪吗？`tables` 明细会不会露出隐藏行的数量/主键/内容？ | S-09-04.3 | 有谓词模型缺 viewer `E_ARG_MISSING`；计数按视角（换 viewer 数字变）；不泄露隐藏行内容 |
| L4-E4 | `save verify`：缺 viewer；非裁判视角（viewer=1）对坏档（改字节 / 重算校验 / 主键重复等）的诊断——`code` 保留吗？`message` 脱敏吗？会不会在 `message`/`diagnostics` 里带出隐藏行值/主键？`"*"` 能看到原文吗？ | S-09-04.3 | 缺 viewer `E_ARG_MISSING`；非裁判 `diagnostics[].message` 脱敏、`code` 保留；`"*"` 原文；**任一非裁判输出含隐藏行值/主键→缺陷** |
| L4-E5 | `load`：缺 viewer → ？带 viewer=1 载入后 `summary.tables` 计数按视角、运行时全量；载入后再读是否再按 actor 裁剪？换 `"*"` 读是否全量？ | S-09-04.3 / S-09-05.1 | 缺 viewer `E_ARG_MISSING`；summary 计数按视角；载入后读仍按 actor 裁剪（不能因载入绕过）；`"*"` 全量；载入不因视角改变存档/revision 语义 |
| L4-E6 | `replay`：不同 viewer 重放输出是否一致？输出里有没有行数据？ | S-09-04.3 | 各视角一致、不因 viewer 改结果、输出无行数据 |
| ★ L4-E7 | `--request-id` 幂等作用域：同一次调用内同 `--request-id` 重放同一命令；再以不同 `--save-in` 存档（新实例）复用同一 `--request-id` 提交；同实例 `save.load` 换 viewer 复用同一 `--request-id` → ？ | S-09-05.7 / OP-12 / SAVE-06 | 幂等键 `(workspaceId, instanceId, requestId)`：**同实例**同参重放幂等（同结果、不重复执行）、同实例异参 `E_HOST_DUPLICATE_REQUEST`；**跨实例**（不同 `--save-in` / `save.load` 换实例）复用同一 requestId **不命中幂等、正常执行**（不报 duplicate；`actionLog` 记新条目）；`save.load` 幂等指纹含 viewer（同实例同 requestId 换视角 → `E_HOST_DUPLICATE_REQUEST`）；`--expected-revision` 行为不受 viewer 影响 |
| L4-E8 | 篡改存档：改隐藏行数据并重算 checksum（或造坏档）后，`save inspect`/`load`/`query --save-in` 的裁剪还生效吗？损坏档给谁的原文？ | S-09-04.3 | 裁剪仍按 viewer 生效（不能因篡改绕过）；坏档 verify 脱敏、load 拒绝并给 `code` |
| L4-E9 | `save migrate --to-version` 与 `save.relabel` 类操作带 viewer 时：裁剪还是不裁剪？规范写清了吗？ | S-09-04.3 / S-09-05.5 | 按系统模式（迁移/重标不裁剪）；规范没写清就记规范模糊；发现泄露值→缺陷 |
| L4-E10 | `--save-in` 读路径带 `--viewer`：读存档数据是否裁剪？缺 viewer 时受约束出口是否报 `E_ARG_MISSING`？ | S-09-04.1 / S-09-05.1 | `--save-in` 后的读同样按可见行；缺视角门控同样生效 |

## F. 绕过与健壮性（fail-open 重点）

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| ★ L4-F1 | 拼错旗标：`--visiblity`、`--visibilty`、`--vewer`、`--Viewer` 等——是报错拒绝还是静默忽略？忽略时策略/视角还生效吗？行数变多了吗？ | S-09-05 / CLI 公开用法 / fail-closed 常识 | **期望未知旗标被拒（`E_ARG_TYPE`、exit 1）**；若静默忽略并因此放行更多行（如拼错 `--visibility` 而策略未加载）→ **P0/P1（fail-open）**，给最小复现 |
| ★ L4-F2 | 缺值旗标：`--viewer` 后无值、`--visibility` 后无值、`--viewer --json`（下一旗标被当值吗？） | CLI 用法 | 应报错（缺值 → `E_ARG_MISSING`）且不误用；不得把缺值当「未提供」而放行 |
| L4-F3 | 环境变量与旗标：`CHALK_LANG=0.4` + 仅 `--viewer`（无 `--visibility`）；`--lang 0.3` + 仅 `--viewer`；不带 `--lang` + 仅 `--viewer`——各自结果？ | S-09-05.4 / CLI 用法 | `CHALK_LANG=0.4` 等价于 `--lang 0.4`；非 0.4 仅 `--viewer` 被拒；默认 0.1 下仅 `--viewer` 被拒 |
| L4-F4 | 旗标重复/冲突：`--viewer 1 --viewer 2`、`--visibility a --visibility b`、`--lang 0.4 --lang 0.3`——谁生效？报错吗？有没有用错视角/策略的风险？ | CLI 用法 / fail-closed 常识 | **期望**：重复取值旗标报 `E_ARG_TYPE`（`重复旗标: --viewer`，2027-01-01 起）；布尔幂等旗标（`--json --json`）允许重复；若静默取其一导致策略失效→记录缺陷 |
| L4-F5 | viewer 值形态：`--viewer '* '`（带空格）、`--viewer -1`、`--viewer 1.5`（有限数字）、`--viewer true`、`--viewer 0`——哪些合法、各自过滤结果？ | S-09-05.2 | 按"非空字符串 / 有限数字 / 布尔；`*` 为裁判"判定合法性；负数和 1.5 是有限数字（合法）；结果与严格相等一致 |
| L4-F6 | `--visibility` 指向 `/work` 之外或 `--root` 之外的路径、或指向目录：被路径越界拒（`E_HOST_PATH_OUTSIDE_WORKSPACE`）还是被读取？ | CLI 用法 / 沙箱规矩 | 越界应被拒；不越界读宿主文件；报错清晰 |
| L4-F7 | 同一次读：文本输出 vs `--json` 输出一致吗？错误走哪个流、退出码是 1 还是 0/2？`--json` 时错误信封是否可解析？ | ERROR-CODES / CLI 用法 | 两者一致；缺视角/非法 viewer/策略错 = exit 1；`--json` 输出可 `JSON.parse`；stdout/stderr 无多余泄露 |
| L4-F8 | 模板/字段块生成的表能否声明 `VISIBLE WHEN`（或模板体内写谓词）？若不能，生成的表怎么有可见性？报错可读吗？ | S-09-01 | 模板体内谓词应 `E_PARSE_UNEXPECTED`；生成表本身不能带谓词（若规范未说清→规范模糊或设计意见）；记录报错可读性 |
| L4-F9 | `--read-only`、`--seed` 对可见性有无影响？`--read-only` 下带 viewer 的读是否正常、写是否被拒？ | CLI 用法 | 互不干扰：`--read-only` 不改变读裁剪；写被拒 |

## G. 版本门控与多版本一致性（L4 视角）

| 编号 | 要问的问题 | 依据 | 期望 / 判定要点 |
|---|---|---|---|
| L4-G1 | 0.1/0.2/0.3 下用 `--visibility` + `--viewer`：H1 过滤生效吗？缺 viewer 的门控与 0.4 一致吗？ | S-09-05.1 / .3 | H1 不依赖语言版本（0.4 之前就有）；过滤与缺视角门控均生效 |
| L4-G2 | 0.4 谓词模型用 `--lang 0.3` 跑：是明确拒绝还是把 `VISIBLE WHEN` 当普通列/静默忽略？ | S-09-01 | 应 `E_PARSE_EXPECTED` 且提示 `--lang 0.4`；**静默忽略谓词→严重缺陷** |
| L4-G3 | 0.3 模型（无谓词）用 `--lang 0.4 --viewer 1` 读（无策略）：无谓词表不受影响吗？给了策略时仍过滤吗？ | S-09-04 | 无谓词不裁剪（除非有策略）；有策略按 H1 过滤；不出现"全量误放行"或"全表被隐藏" |

---

## H. 写报告时的提醒

- 矩阵里写编号（如 `L4-A1`、`L4-F1`），并在「依据」列写到条款（如 `S-09-05.1`）。
- 判定 `BY DESIGN` / `符合` 的条目也是有效结果（主办方要看你试过没有）；但对**缺视角给数据、拼错旗标放行、脱敏出口带值、load/query 绕过谓词、静默忽略谓词**这类必须按 P0/P1 报，并给最小复现与命令原文。
- 请不要在本清单期望之外"脑补"规范——拿不准就标「疑似」并写清理由。
