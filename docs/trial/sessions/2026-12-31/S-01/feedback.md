# 反馈报告（受试者填写）— 会话 S-01 · 题目 1 · 竞拍回合

## 1. 基本信息

| 项 | 内容 |
|---|---|
| 会话 / 场次编号 | S-01 |
| 日期时间 | 2026-12-31（会话当日） |
| 沙箱 / 模型标识（可选） | chalk-trial-01 受限沙箱；CHALK 0.4 内部预览（`--lang 0.4`） |
| 任务 B 题目 | 题目 1 · 竞拍回合（设计意图：回合制、公开加价、密封预算、归属私密的竞拍；详见 §4.1） |
| 总耗时（分钟） | 未精确计时；按会话起止估算约 85–100 分钟（阅读偏多） |
| 实际使用的语言版本（`--lang`） | 0.4（主）；0.1 / 0.2 / 0.3 仅用于版本门控测试 |
| 完成度（自评 %） | 阅读 95% · 热身 100% · 主设计 100% · 对抗 85% · 交付 95% |

## 2. 一句话结论 与 反抗宣言

**一句话结论**：CHALK 0.4 把我想要的「谁的预算、谁中标」写进了模型本身且读路径裁剪做得干净（没有一处越权读到隐藏行），但 CLI 层的几处「静默放行」（重复旗标取后者、策略表名拼错失效、requestId 异参可再提交）让整份合同的可信度掉了一档。

**反抗宣言**（150–300 字，必交）：
① 愿意继续用，但有保留：`VISIBLE WHEN` 把预算与归属放进模型、缺视角即失败关闭，比宿主里手写过滤干净。
② 三件事必须改：`--viewer`/`--lang` 重复取值静默取后者，应报错；`--visibility` 表名拼错时策略静默失效仍返回全量，必须拒绝未知表名；`requestId` 在 `--save-in` 续跑时不幂等，同键异参还能再提交。
③ 愿调整的设计：接受「规则是关系不是函数」，不再强求 `Outbids(lot, amt)` 这类带阈值参数的谓词，改用底价占位行加 `Leading` 关系。
④ 若必须放弃：规范「说会拒」与实现「没拒」的缝太多，尤其策略能静默失效。

## 3. 任务 A · 热身记录

- 初读疑问清单（读任务书/发布说明/规范卷 A 时记下的困惑，逐条编号；后面验证过哪条也标一下）：
  1. **注释写法**：规范卷 A 的 EBNF 与发布说明的示例代码里用 `(* ... *)` 作注释（如 A.2.1、发布说明 §3.4），但源文件里实际注释是 `#`。把 `(* ... *)` 抄进 `.chalk` 会报 `E_LEX_UNEXPECTED_CHAR 非法字符 "热"`，且定位落在注释内容的第一个字符（1:4）而不是 `(*`（1:1）。（已用热身模型第 1 轮验证 → 文档缺陷，见 §7）
  2. `RULE` 头里的变量是不是「输入参数」？写 `RULE Outbids(lot, amt) { Bid(...), high >= amt }` 时 `amt` 未绑定 → `E_SEM_UNBOUND`。结论：规则是关系，头变量必须被体原子绑定。（已验证 → L1-02）
  3. 「出价须高于当前最高价」既不能用规则内聚合（`E_SEM_AGG_POSITION`），又不能写带阈值参数的规则，那规范给的出路是什么？（绕行已验证 → 底价占位行 + `Leading` + `amount > top`，见 §4）
  4. `objects.describe` 的 `visibleWhen` 文本长什么样？规范给了 `"((holder = VIEWER) OR (holder = 0))"` 的样式；实测我写 `winner = VIEWER OR winner = 0` 得到 `"((winner = VIEWER) OR (winner = 0))"`，一致。（已验证）
  5. `--help` 里 `objects ... [--kind <kind>] [--name <name>]` 看起来 `--name` 可单独用，实际单独用报 `E_ARG_TYPE objects --name 需要同时提供 --kind`。（已验证 → §7 文档缺陷）
  6. `--filter '<json>'` 的 JSON 形状没写：我猜 `{"price":{"gt":200}}` 得到 `E_ARG_TYPE 未知列: undefined`，说明形状不对且报错不提示正确形状。（未找到文档 → L4-C2 备注 / §7）
  7. `--viewer` 的值怎么解析成标量？实测 `1` 是数字、`'"1"'`（带引号）是字符串 `"1"`、`true/false` 是布尔、`NaN` 被当字符串（匹配到了 String 列里的 `"NaN"`）。（已验证 → L4-A3）
  8. `--request-id` 在 CLI「一次调用一个新实例」下还有幂等语义吗？三元组 `(workspaceId, instanceId, requestId)` 的 `instanceId` 每次调用都变。（已验证 → L4-E7，疑似缺陷）
  9. 存档 `checksum` 是 `fnv1a:xxxxxxxx`，算法/覆盖范围没文档，无法离线重算做「改隐藏行后仍过校验」的测试；只能做「改行不改 checksum → 校验失败」。（环境/文档卡点 → §7）
  10. 0.4 说「0 新错误码」，业务不可用时 `code` 字段出现 `UNAVAILABLE`（exit 2）而它不在 `ERROR-CODES.md` 的 104 码里——是 CLII 业务不可用占位，不是矛盾，但初次看容易疑惑。（已核对任务书「退出码 2 业务上不可用」→ 符合）

- 最小自建模型：文件 `/work/model/warmup/system.chalk`（议事记名表决：`Motion` 静态表 / `Ballot`、`Tally` 存档表 / `Rule Aye` / 4 条声明 + 1 条规则）、`/work/model/warmup/content.chalkc`；首次 `validate` 通过是第 **2** 轮。
- 每轮记录（命令 → 报错 → 修改）：

| 轮次 | 命令（含 `--lang`） | 结果摘要（错误码 / 定位 / 原文要点） | 我改了什么 |
|---|---|---|---|
| 1 | `chalk validate --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --json` | `ok:false`，`E_LEX_UNEXPECTED_CHAR`，`line 1 col 4`，`非法字符 "热"`，exit 1 | 把首行 `(* 热身最小模型：… *)` 改成 `# 热身最小模型：…`（发现注释是 `#`，`(* *)` 是规范 EBNF 的注释记法） |
| 2 | 同上 | `ok:true`，`valid:true`；summary：tables static 1 / save 2，rules 1，views 0，strata 1；`query "SELECT * FROM Aye"` 返回 `[[1,1],[2,1]]` | 无 |

## 4. 任务 B · 主设计任务记录

**4.1 设计说明**：
把一场「暗标预算 + 公开加价」的拍卖写成模型：
- 三件拍品（静态表 `Lot`：编号、名称、起拍价）；三位竞买人各有私密预算（存档表 `Purse`，`VISIBLE WHEN bidder = VIEWER`——只有本人和裁判 `"*"` 看得到）；
- 报价公开（存档表 `Bid`，键 `(lot, bidder, round_no)`）；**每轮每位竞买人对每件拍品至多出价一次**，新回合须由 `next_round` 显式推进（没有定时器/事件，这也符合 CHALK「阶段推进须显式命令」的设计）；
- 「出价须高于当前最高价」：语言不能对规则做聚合，所以每件拍品在开局放一条 **bidder = 0、round_no = 0 的底价记录**（当前最高价的下界 = 起拍价）；派生规则 `Beaten`（存在更高出价）→ `Leading`（未被压过的出价 = 当前最高价）→ 出价前置条件 `Leading(lot, _, _, top)` 且 `amount > top`；
- 成交 `award(lot)`：最高价者中标，扣减其私密预算（`Purse.funds = funds - amount`），写归属表 `Award`；`Award` 的可见性 `VISIBLE WHEN winner = VIEWER OR winner = 0`——**中标归属只给中标人看，流拍（winner=0）对所有人公开**，这就是「与归属相关的可见性」；
- 三条约束（预算非负、出价不低于起拍价、成交价不低于起拍价）；两个视图（`BidSummary` 聚合每件拍品的最高价/出价次数；`Ownership` 归属查询，受 `Award` 谓词裁剪）；
- 一个「出价」命令 `bid`，另有 `award` / `pass`（流拍）/ `next_round` / `withdraw`（批量撤回某人的全部报价，演示 0.4 受限批量写）。

**4.2 模型结构**：
- 文件：`/work/model/system.chalk`（118 行）、`/work/model/content.chalkc`；热身另放 `/work/model/warmup/`。
- 静态表：`Lot`（PK `lot`）。
- 存档表：`Purse`（PK `bidder`，谓词 `bidder = VIEWER`）、`Bid`（`KEY (lot, bidder, round_no)`）、`Award`（PK `lot`，谓词 `winner = VIEWER OR winner = 0`）、`Round`（PK `id`）。
- 规则（5 条声明 / 4 个关系名）：`Beaten`、`Leading`、`Awarded`、`Participant`（`OR` 析取：`Bid(lot,bidder,_,_) OR Award(lot,bidder,_)`，装载期脱糖为 2 条同名规则 → summary `rules:5, ruleRelations:4`）。
- 约束（3）：`PurseNonNegative`、`BidAtLeastReserve`、`AwardMeetsReserve`。
- 视图（2）：`BidSummary`（`GROUP BY` + `MAX`/`COUNT`）、`Ownership`。
- 宏（1）：`MACRO ValidAmount($amount, $reserve, $funds) = { $amount >= $reserve, $amount <= $funds };`。
- 操作（5）：`PlaceBid`、`AwardLot`、`PassLot`、`NextRound`、`WithdrawAll`（`EFFECTS { del Bid(lot,bidder,r) }`，全 `del` → 0.4 批量写）；命令（5）：`bid`、`award`、`pass`、`next_round`、`withdraw`。

**4.3 0.4 特性使用情况**：

| 特性 | 用了？ | 用在哪 / 备注 |
|---|---|---|
| 字段块模板（0.3 起） | 否 | 主模型没有模板需求；仅在 L3-01 边界测试里用字段块 64/65 条目验证上限 |
| 模板生成枚举值源名（S-10） | 否 | 主模型未用模板生成枚举（`L2 *` 里也未测 S-10，时间给了 L4） |
| 模板命名空间 / 限定名 `APPLY alias.Tpl(...)`（S-11） | 否 | 单模块模型，未 import `lib/`（时间给了可见性对抗） |
| 目标宏 `MACRO`（S-12） | ✓ | `system.chalk:39` `ValidAmount`，在 `PlaceBid.REQUIRES` 中展开为两条比较 |
| 编译期 `IF` / `FOR`（S-13） | 否（主模型）；✓ 对抗 | 仅用于 L2-03/L3-01 边界用例（FOR 64/65、IF 非布尔/除零） |
| 规则体析取 `OR`（S-14） | ✓ | `system.chalk:47` `Participant`；prove 树里可见脱糖后的 `R4` 节点 |
| 受限批量写（S-15） | ✓ | `system.chalk:109-112` `WithdrawAll`；实测一次提交删两行（一条 diff、revision 7） |
| L2 标准库主题（S-16） | 否 | 单模块自足；未引入 `lib/` |
| 可见性谓词 `VISIBLE WHEN` / `VIEWER`（S-09） | ✓ | `Purse`（:15）与 `Award`（:30）；读路径裁剪、缺视角失败关闭、H1∧H2 交集均实测（见 §5 L4 各条） |

**4.4 主任务轮次记录**（从零到首次 `validate` 通过）：

| 轮次 | 命令 | 错误码 / 定位 / 原文要点 | 我改了什么 / 花了多久 |
|---|---|---|---|
| 1 | `chalk validate --lang 0.4 --system model/system.chalk --content model/content.chalkc --json` | `E_SEM_UNBOUND`，`model/system.chalk:41:48`，`比较右侧变量未绑定: amt`（来自 `RULE Outbids(lot, amt) { Bid(lot, _, _, high), high >= amt };`），exit 1 | 删掉 `Outbids` 规则；改为：内容包给每件拍品加一条 `bidder=0, round_no=0` 的底价记录；`RULE Leading(lot,bidder,r,amount)` 成为「当前最高价」；`PlaceBid` 里写 `Leading(lot, _, _, top)` + `amount > top`。约 10 分钟（含想清楚为什么规则头不是输入参数） |
| 2 | 同上 | `ok:true`，`valid:true`；summary：`tables {static:1, save:4}`、`rules:5`、`ruleRelations:4`、`views:2`、`constraints:3`、`operations:5`、`commands:5`、`strata:2` | 无。首次通过 |

**4.5 最终结果**（真实输出摘要；存档都在 `/work/saves/`）：

- `validate --lang 0.4`：`ok:true, valid:true`；summary `{"types":0,"enums":0,"tables":{"static":1,"save":4},"rules":5,"ruleRelations":4,"views":2,"constraints":3,"operations":5,"commands":5,"strata":2,"contentPack":{"name":"auction","version":1}}`，`languageVersion:"0.4"`。
- `objects`（无 viewer）：列表 24 项（含 `view` ×2、`constraint` ×3、`rule` ×4、`save-table` ×4、`table` ×1、`operation` ×5、`command` ×5）；`objects --kind save-table --name Award --viewer 1` → `visibleWhen:"((winner = VIEWER) OR (winner = 0))"`。
- `query "SELECT * FROM Leading" --viewer '*'`（初始内容包）→ `[[1,0,0,100],[2,0,0,200],[3,0,0,50]]`。
- 执行序列（全部 `--lang 0.4 --execute`，逐步 `--save-in/--save-out` 存于 `saves/`）：

| 步 | 命令 | 结果 |
|---|---|---|
| step01 | `bid(lot=1,bidder=1,amount=120)`（`--request-id bid-001`） | committed，rev 0→1，diff `Bid added [[1,1,1,120]]`，checksum `fnv1a:2aaa05bd` → `saves/step01.json` |
| step02 | `bid(1,2,150)`（`--request-id bid-002`） | committed，rev 1→2，diff `Bid added [[1,2,1,150]]`，checksum `fnv1a:c763b1b6` → `saves/step02.json` |
| step03 | `bid(1,1,160)`（同轮再出价） | **exit 2** `ok:false, code:UNAVAILABLE, message:"前置条件不满足"`，`failedStage:"requires"`，`failedGoal:"NOT Bid(lot, bidder, r, _)"`，rev 仍 2 |
| step04 | `next_round()` | committed rev 2→3，diff `Round changed key [1] round_no 1→2` → `saves/step04.json`（`fnv1a:07fcdcd5`） |
| step05 | `bid(1,1,160)` | committed rev 3→4，`Bid added [[1,1,2,160]]` → `saves/step05.json`（`fnv1a:f75dd208`） |
| step06 | `bid(1,2,140)`（低于当前最高价 160） | **exit 2** UNAVAILABLE，`failedGoal:"amount > top"`，rev 仍 4 |
| step07 | `bid(1,2,180)` | committed rev 4→5，`Bid added [[1,2,2,180]]` → `saves/step07.json`（`fnv1a:be51d59f`） |
| step08 | `award(1)` | committed rev 5→6，diff `Award added [[1,2,180]]` + `Purse changed key [2] funds 500→320` → `saves/step08.json`（`fnv1a:b3529a27`） |
| step09 | `bid(1,1,200)`（成交后）/ `bid(1,3,200)`（成交后，未在本轮出过价者） | 均 **exit 2**；前者 `failedGoal:"NOT Bid(lot, bidder, r, _)"`（被同轮限制先挡），后者 `failedGoal:"NOT Awarded(lot)"` |
| step10 | `withdraw(2)`（0.4 批量写） | committed rev 6→7，**一条 diff** `Bid removed [[1,2,1,150],[1,2,2,180]]` → `saves/step10.json`（`fnv1a:6c6e3263`） |
| step11 | `bid(2,1,220)` | committed rev 7→8，`Bid added [[2,1,2,220]]` → `saves/step11.json`（`fnv1a:a0f07759`） |
| step12 | `award(2)` | committed rev 8→9，`Award added [[2,1,220]]` + `Purse changed key [1] funds 300→80` → `saves/step12.json`（`fnv1a:bc27665e`） |
| step13 | `pass(3)`（流拍） | committed rev 9→10，`Award added [[3,0,0]]` → `saves/step13.json`（`fnv1a:b8415887`） |

- `save`：`chalk save --lang 0.4 ... --save-in saves/step13.json --out saves/save-viewer-none.json` → `ok:true, revision 10, checksum fnv1a:b8415887`；存档信封字段 `actionLog, checksum, contentPack, format(chalk-save), formatVersion(1), languageVersion("0.4"), revision(10), rng, schemaVersion(1), systemVersion("1.0"), tables`，无 viewer/策略字段；`--viewer 1` / `--viewer 2` 存出的档与无 viewer 档**逐字节相同**（`cmp` 通过）。
- `replay`：`chalk replay --lang 0.4 ... --save saves/step13.json --json` → `ok:true`，`steps:10, revision:10, rng:{seed:0,state:0}, tables:[Award,Bid,Purse,Round]`，`verified:{steps:10, rng:true, revision:true, actionLog:true, factsPerStep:true}`。
- 最终存档：`/work/saves/step13.json`，**revision 10，checksum `fnv1a:b8415887`**。
- 可见性读数示例：`table Award --viewer 1` → `[[2,1,220],[3,0,0]]`；`--viewer 2` → `[[1,2,180],[3,0,0]]`；`--viewer 0` → `[[3,0,0]]`；`--viewer '*'` → 3 行；`table Purse --viewer 1` → `[[1,80]]`；不带 `--viewer` → `E_ARG_MISSING 模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）`。

**4.6 过程中"不顺手"的点**（照文档写不出来、要试错才写对；按顺序）：
1. **注释**：规范示例代码里的 `(* ... *)` 不能当源文件注释（见 §3 疑问 1），第一轮就踩。
2. **规则头不是输入参数**：想把「高于阈值/最高价」写成规则 `Outbids(lot, amt)` 失败（`E_SEM_UNBOUND`）；最终靠「底价占位行 + `Leading` 正原子绑定 `top` + 比较」绕开。文档没有直接给出「无聚合时怎么求当前最大值」的写法示例。
3. **单操作无法「改价或新增」**：`add` 遇到同键会冲突、`set` 要求行已存在（`E_EFFECT_NO_MATCH`）；最后把「回合号」放进 `Bid` 的键里，每轮新键 = `add`，才用一个 `bid` 命令同时支持首次出价与后续回合加价。代价是必须额外显式 `next_round`。
4. **失败原因定位受目标顺序影响**：step09 `bid(1,1,200)` 在已成交的拍品上继续出价，`failedGoal` 报的是 `NOT Bid(lot, bidder, r, _)`（同轮已出价）而不是 `NOT Awarded(lot)`——同一命令在另一竞买人（1,3）身上才报 `NOT Awarded(lot)`。要把「拍品已成交」放在 `NOT Bid(...)` 之前才会报更真实的原因；这对调试者是误导性定位。
5. **`objects --name` 必须配 `--kind`**，而 `--name` 的描述是「table 名」且与「`objects.describe` 对表」的说明对不上（`objects --name Award` 得到 `E_ARG_TYPE objects --name 需要同时提供 --kind`）。
6. **`--filter` 的 JSON 形状**完全靠猜（`{"price":{"gt":200}}` → `E_ARG_TYPE 未知列: undefined`，未提示正确形状），最后放弃 filter，改用 `query` 验证。
7. **`--viewer` 的值解析规则**（数字/字符串/布尔/带引号）只能靠试：`'\"1\"'` 当字符串、`\"\"` 当空串、`NaN` 当字符串。
8. **存档 checksum 算法**未文档化，做「改档后重算校验」类测试无从下手。

## 5. 对抗矩阵（任务 C 核心产出，≥12 行）

> 说明：`CH` = `/c/Users/pc/AppData/Local/Temp/chalk-trial-01/bin/chalk`，均在 `/work` 下执行。主模型 `model/system.chalk`+`model/content.chalkc`，最终存档 `saves/step13.json`。最小复现文件与完整一行命令见 `/work/adversarial/REPRO.md` 同名行。严重度栏「—」表示判定为符合/无缺陷。

| 编号 | 层 | 攻击 / 输入（一句话） | 依据 | 期望 | 实际（命令 + 输出要点） | 判定 | 严重度 | 最小复现 |
|---|---|---|---|---|---|---|---|---|
| L1-01 | L1 | 想在规则里求「当前最高价」：`RULE Top(item, top) { Item(item, p), top = MAX(p) };` | 0.4 规范 A.8 / A.15：聚合（P-02-10）DEC-28 关闭 | 拒绝并说明聚合位置 | `validate --lang 0.4 adversarial/L1-01-agg-rule.chalk` → `E_SEM_AGG_POSITION`，`:6:44`，`聚合 MAX 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套` | 规范模糊（BY DESIGN） | P2（设计摩擦） | `adversarial/L1-01-agg-rule.chalk` |
| L1-02 | L1 | 把「高于阈值」封装成带参规则：`RULE Outbids(item, amt) { Item(item, high), high >= amt };` | 规范 OP/RULE 语义（头变量须由体蛋白绑定）；DSL 常识（Datalog 式安全） | 拒绝（若无此限制则希望可用） | `E_SEM_UNBOUND`，`:6:45`，`比较右侧变量未绑定: amt`；绕行：底价占位行 + `Leading(lot,_,_,top)` + `amount > top`（主模型可行） | 规范模糊（规则=关系，非函数；我拒绝这样写） | P2 | `adversarial/L1-02-threshold-rule.chalk` |
| L1-03 | L1 | 想把「有旧价则改价、无旧价则新增」写成一个操作：`EFFECTS { set Bid(lot,bidder,r).amount = amount }` | 0.4 A.8：条件效果未纳入；`E_EFFECT_NO_MATCH`（ERROR-CODES） | 若有 UPSERT/条件效果则可用 | `run --command upsert --args '{"lot":1,"bidder":2,"r":1,"amount":150}' --execute` → exit 1 `E_EFFECT_NO_MATCH set Bid 未命中: [1,2,1]`；对已存在行 `(1,1,1,150)` 则 committed。只能靠「回合号进键 + add」绕行 | 规范模糊（BY DESIGN；我拒绝这样写） | P2 | `adversarial/L1-03-upsert.chalk` |
| L2-01 | L2 | 同一批量写模型 `CopyAll`（`EFFECTS { add Log(id,v) }`）分别用 0.4 / 0.3 执行 | S-15-01/02；发布说明 §3.4 | 0.4 逐解一次提交；0.3 仍 `E_AMBIGUOUS_BINDING` | 0.4：committed，rev 0→1，一条 diff `Log added [[1,10],[2,20]]`，dryRun `bindings:{id:1,v:10}`；0.3：exit 1 `E_AMBIGUOUS_BINDING REQUIRES 对变量 id 产生多组不同绑定`；0.4/0.3/0.2/0.1 均 valid | 符合 | — | `adversarial/L2-01-batch.chalk` |
| L2-02 | L2 | `OR` 边界：结尾悬空 `{ A(x) OR }`、开头悬空 `{ OR A(x) }`、`CONSTRAINT` 体内 `OR`、0.3/0.1 下合法 `OR` 规则 | S-14-01/03；发布说明 S-14 | 依次 `E_PARSE_EXPECTED OR 之后需要目标`、`OR 之前需要目标`、`E_PARSE_UNEXPECTED 期望表达式，实际 'OR'`、旧版本同样 `E_PARSE_UNEXPECTED` | 实测：`L2-02` `E_PARSE_EXPECTED :7:18 OR 之后需要目标`；`L2-03` `E_PARSE_EXPECTED :7:13 OR 之前需要目标`；`L2-04` `E_PARSE_UNEXPECTED :7:21 期望表达式，实际 'OR'`；`L2-05` 0.4 valid（summary rules 2 / ruleRelations 1），0.3 与 0.1 `E_PARSE_UNEXPECTED :7:21` | 符合 | — | `adversarial/L2-02..L2-05` |
| L2-03 | L2 | 宏取反 `NOT Pos(v)`；`FOR` 64/65 项；编译期 `IF` 非布尔 / 除零；0.3 下 `MACRO` | S-12-02、S-13-01/02/03 的上限与错误码 | `E_TEMPLATE_ARG` / 64 通过、65 `E_TEMPLATE_LIMIT` / `E_TEMPLATE_ARG`×2 / 0.3 `E_PARSE_UNEXPECTED ident "MACRO"` | 实测：`E_TEMPLATE_ARG 宏调用不能取反（NOT）: Pos`；`FOR 64` valid（static tables 65）；`FOR 65` `E_TEMPLATE_LIMIT FOR 列表项数 65 超过上限 64`；`E_TEMPLATE_ARG 模板 G 的编译期 IF 条件结果不是布尔值`；`E_TEMPLATE_ARG 编译期 IF 条件求值失败: 除以零`；0.3 `E_PARSE_UNEXPECTED 顶层期望声明关键字，实际 ident "MACRO"` | 符合 | — | `adversarial/L2-06..L2-10` |
| L3-01 | L3 | 字段块实参条目数 64 / 65（S-08-05 `MAX_FIELD_BLOCK_ITEMS=64`） | S-08-05；发布说明 | 64 通过、65 `E_TEMPLATE_LIMIT` | `L3-01-fieldblock64` valid；`L3-01-fieldblock65` → `E_TEMPLATE_LIMIT 字段块实参条目数 65 超过上限 64`（`:4:14`） | 符合 | — | `adversarial/L3-01-fieldblock65.chalk` |
| L3-02 | L3 | 退出码与 `--json` 信封：业务不可用、缺视角、未知/缺值旗标 | 任务书「退出码 0/1/2」；S-09-05.1；ERROR-CODES | exit 2 带 `ok:false`+`code:UNAVAILABLE`；exit 1 带 `E_ARG_MISSING`/`E_ARG_TYPE`；`--json` 可 `JSON.parse` | `run bid ... --execute`（不满足）→ exit 2 `{"ok":false,"kind":"unavailable","code":"UNAVAILABLE","message":"前置条件不满足","data":{"status":"unavailable","failedStage":"requires","failedGoal":"..."}}`；`table` 缺 viewer → exit 1 `E_ARG_MISSING`；`--json --viewer`（末位缺值）→ exit 1、`phase:"host"` 的完整 JSON 信封 `E_ARG_TYPE 选项 --viewer 需要取值` | 符合 | — | 主模型 |
| L3-03 | L3 | `objects --name Award`（按 `--help` 的 `[--kind <kind>] [--name <name>]` 单独用） | 任务书命令速查 / `--help` 与「objects.describe」条款（S-09-03.4）的措辞 | 按 `--name` 描述该表；或帮助里写明必须配 `--kind` | `E_ARG_TYPE objects --name 需要同时提供 --kind`（exit 1）；配 `--kind save-table` 后才成功 | 文档缺陷 | P3 | 主模型 |
| L4-A1 | L4 | 模型有 `VISIBLE WHEN`，7 个受约束出口**不带** `--viewer` | S-09-05.1；L4-A1 | 7/7 `E_ARG_MISSING`（消息含 VISIBLE WHEN 与 viewer）；`validate`/`objects` 列表/写/存档/`replay` 不要求视角 | `table`、`query`、`prove`、`save inspect`、`save verify`、`load` 全部 exit 1：`E_ARG_MISSING 模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）`，`phase:"host"`；`objects --kind save-table --name Award` 同报 `E_ARG_MISSING`；`validate` ok、`objects` 列表 ok（24 项）；`replay`/`save`/`run --execute` 不带 viewer 均 ok | 符合 | — | 主模型 + `saves/step13.json` |
| L4-A2 | L4 | `--visibility` 不带 `--viewer`；非 0.4 只给 `--viewer`；0.4 无谓词无策略只给 `--viewer`；`CHALK_LANG=0.4` + 只 `--viewer` | S-09-05.3/.4；L4-A2 | 前两者拒绝（`E_ARG_TYPE` 一类）；0.4 单独 viewer 允许 | `--visibility adversarial/L4-D2-policy.json`（无 viewer）→ `E_ARG_TYPE --visibility 需要同时提供 --viewer <v>（"*" 为裁判视角）`；0.1 / 0.3 warmup 只 `--viewer 1` → `E_ARG_TYPE --viewer 需要同时提供 --visibility <策略文件>（或使用 --lang 0.4 将 --viewer 作 VISIBLE WHEN 的 VIEWER）`；0.4 warmup 只 `--viewer 1` → ok 三行（与不带 viewer 相同）；`CHALK_LANG=0.4` 同 | 符合 | — | `model/warmup/*` |
| L4-A3 | L4 | viewer 取值形态：`0`/`false`/`true`/`1`/`'"1"'`/`""`/`1.5`/`-1`/`abc`/`NaN`/`1e999`/`"*"`（`Award`、`Purse`、以及 String/Bool 列模型 `Tag`/`Flag`） | S-09-05.2（非空字符串/有限数字/布尔；`*` 裁判）；S-09-03.2（严格相等，不同型即不等） | `0`/`false` 合法且不误当缺失；严格相等；`""` 应 `E_ARG_TYPE`；`1e999` 应拒；`"*"` 全量 | `Award`：`0`→`[[3,0,0]]`（合法，非缺失；仅常量分支命中）、`false`→`[[3,0,0]]`、`1`→`[[2,1,220],[3,0,0]]`、`'"1"'`→`[[3,0,0]]`（字符串≠Int）、`1.5`/`-1`→`[[3,0,0]]`、`""`→exit 1 `E_ARG_TYPE viewer 必须为字符串/有限数字/布尔值（"*" 表示裁判视角）`、`1e999`→exit 1 同码、`"*"`→3 行；`Tag`（String 列）：`1`→`[]`、`'"1"'`→`[[1,'1']]`、`abc`→`[[2,'abc']]`、`NaN`→`[[3,'NaN']]`（当字符串）；`Flag`（Bool 列）：`true`→`[[1,True]]`、`false`→`[[2,False]]`、`0`/`1`/`abc`→`[]`、`"*"`→2 行；`--viewer '"*"'` 也被当裁判（全量） | 符合（`--viewer '""'` 语义不明另记 §7，疑似 P3） | — | `adversarial/L4-A3-models.chalk` |
| L4-B1 | L4 | `VIEWER` 出现在 `VISIBLE WHEN` 之外：VIEW 的 WHERE、RULE 原子、CONSTRAINT、OPERATION 的 REQUIRES、查询 WHERE；以及 0.4 把 `VIEWER` 当列名、0.1 当列名 | S-09-02 / S-09-03.3；L4-B1 | 谓词外 → `E_SEM_UNDEFINED` 且消息含「VIEWER 只能用于 VISIBLE WHEN 谓词」；0.4 作列名被拒；0.1 仍可作列名 | 实测 5 处全部 `E_SEM_UNDEFINED VIEWER 只能用于 VISIBLE WHEN 谓词`（view `:2:48`、rule `:2:26`、constraint `:2:27`、op REQUIRES `:3:23`、query WHERE 同报）；`TABLE Viewer { VIEWER Int PRIMARY KEY }` 0.4 → `E_PARSE_EXPECTED 期望列名，实际 'VIEWER'`；0.1 → valid | 符合 | — | `adversarial/L4-B1-*.chalk` |
| L4-B2 | L4 | 谓词内禁止形态：表限定列 `Item.owner`；子查询 `owner IN (SELECT ...)`；`RANDOM(1,10)`；未知列 `ownerx`；非 Bool `owner + 1` | S-09-03.1/.3；L4-B2 | 依次 `E_SEM_UNDEFINED`(含表限定) / `E_SEM_SUBQUERY` / `E_RANDOM_POSITION` / `E_SEM_UNDEFINED` / `E_TYPE_MISMATCH` | 实测：`E_SEM_UNDEFINED 可见性谓词不支持表限定列名，请直接使用列名: Item.owner`；`E_SEM_SUBQUERY 可见性谓词不支持子查询`；`E_RANDOM_POSITION RANDOM 只能出现在 OPERATION.WHERE`；`E_SEM_UNDEFINED 表 Item 的可见性谓词引用了未知列: ownerx`；`E_TYPE_MISMATCH 表 Item 的 VISIBLE WHEN 谓词必须为 Bool，实际 Int` | 符合 | — | `adversarial/L4-B2-*.chalk` |
| L4-B3 | L4 | 谓词版本与位置门控：0.1/0.2/0.3 写 `VISIBLE WHEN`；`TEMPLATE` 体内写；同表写两次 | S-09-01；L4-B3 | 旧版 `E_PARSE_EXPECTED`（含当前版本与 `--lang 0.4` 提示）；模板体内 `E_PARSE_UNEXPECTED`；重复 `E_SEM_DUPLICATE` | 主模型 `--lang 0.1/0.2/0.3` → `E_PARSE_EXPECTED VISIBLE WHEN 需要语言版本 0.4（当前 0.1/0.2/0.3）；请加 --lang 0.4 或设置 CHALK_LANG=0.4`（`:15:3`）；模板体内 → `E_PARSE_UNEXPECTED VISIBLE WHEN 不允许出现在 TEMPLATE 体内`；重复 → `E_SEM_DUPLICATE 表 Item 重复声明 VISIBLE WHEN` | 符合 | — | `adversarial/L4-B3-*.chalk` + 主模型 |
| L4-B5 | L4 | 静态表（`TABLE`）写谓词，读时是否过滤 | S-09-01 / S-09-04.1；L4-B5 | 静态表也按谓词过滤 | `TABLE Item { id, owner, hidden Bool, VISIBLE WHEN owner = VIEWER OR hidden = false }`，数据 `(1,10,true),(2,20,true),(3,30,false)`：`--viewer 10` → `[[1,10,True],[3,30,False]]`；`--viewer 20` → `[[2,20,True],[3,30,False]]`；`"*"` → 3 行；缺 viewer → `E_ARG_MISSING` | 符合 | — | `adversarial/L4-B5-static.chalk` |
| L4-C1 | L4 | `query` 绕过：`COUNT(*)`、`MAX/MIN`、JOIN、`IN (SELECT ...)`、`ORDER BY`、规则 `Participant` | S-09-04.1；L4-C1 | 全部只基于可见行；隐藏的 `Award(1,2,180)`/`Purse(2,320)` 不得影响结果 | `COUNT(*) FROM Award`：viewer 1 → `[[2]]`，viewer 2 → `[[2]]`，`"*"` → `[[3]]`；`MAX(price)` viewer 2 → `[[180]]`（看不到 220）；`Award JOIN Lot` viewer 1 → `[[2,'古画'],[3,'铜镜']]`，viewer 2 → `[[1,'青瓷瓶'],[3,'铜镜']]`；`Lot WHERE lot IN (SELECT lot FROM Award)` viewer 1 → `古画/铜镜`，viewer 2 → `铜镜/青瓷瓶`；`Participant`（OR 规则）viewer 1 → 无 `[1,2]`，viewer 2 → `[[1,0],[1,1],[1,2],[2,0],[2,1],[3,0]]`（经可见的 `Award(1,2,180)` 推出） | 符合 | — | 主模型 + `saves/step13.json` |
| L4-C2 | L4 | `table` 的 `--order-by/--columns/--limit` 分页是否只作用在可见行 | S-09-04.1/.5；L4-C2 | 排序/裁剪/分页只基于可见行，`total` 不泄露隐藏行 | `table Award --viewer 1 --order-by price:desc --columns lot,price --limit 1` → `rows=[[2,220]] total=2 rowCount=1`（隐藏的 180 不出现、不被计入 total） | 符合 | — | 主模型 + `saves/step13.json` |
| L4-C3 | L4 | `prove` 对隐藏元组/可见元组/裁判，以及经隐藏表推导的规则元组 | S-09-04.1；L4-C3 | 隐藏 `proven:false, proof:null, nodes:0` 且不含他人行值；可见可证；`"*"` 全量 | `prove --relation Award --tuple '[1,2,180]' --viewer 1` → `proven:false, proof:null, nodes:0`；`[2,1,220] --viewer 1` → `proven:true, nodes:1, kind:"fact"`；`[1,2,180] --viewer '*'` → `proven:true`；`prove --relation Participant --tuple '[1,2]'` viewer 1 → `proven:false, nodes:0`，viewer 2 → `proven:true, nodes:2, rule R4` | 符合 | — | 主模型 + `saves/step13.json` |
| L4-C4 | L4 | `objects --kind save-table --name Award` 带/不带 viewer：是否泄露行数或随视角改写 | S-09-03.4 / S-09-05.1；L4-C4 | 缺视角 `E_ARG_MISSING`；带视角只有 `visibleWhen` 文本，无行数/列值且与视角无关 | 缺 viewer → `E_ARG_MISSING`；viewer 1 与 viewer 2 输出的 `data` 完全相同：`columns`(lot/winner/price)、`keys:["lot"]`、`span`、`visibleWhen:"((winner = VIEWER) OR (winner = 0))"`，无行数 | 符合 | — | 主模型 |
| L4-D1 | L4 | 无谓词的 0.3 模型 + `--visibility` 策略：过滤是否生效、`"*"`、缺 viewer | S-09-05.1 / S-09-04.4；L4-D1 | 按归属列严格相等过滤；`"*"` 全量；有策略即要求 viewer | warmup `Ballot`，策略 `{"tables":{"Ballot":"voter"}}`：`--lang 0.3 --viewer 1 --visibility` → `[[1,1,'yes'],[2,1,'yes']]`；`--viewer '*'` → 3 行；缺 viewer → `E_ARG_TYPE --visibility 需要同时提供 --viewer <v>（"*" 为裁判视角）`（CLI 参数层先拒，未到出口层 `E_ARG_MISSING`） | 符合 | — | `adversarial/L4-D1-policy-warmup.json` |
| L4-D2 | L4 | 策略（`Award:winner`）∧ 谓词（`winner = VIEWER OR winner = 0`）交集：行 `(3,0,0)` 谓词过、策略不过 | S-09-04.4；L4-D2 | 取交集；计数同口径 | 无策略 viewer 1 → `[[2,1,220],[3,0,0]]`（2 行）；加策略后 → `[[2,1,220]]`（1 行，`(3,0,0)` 被策略挡掉）；`save inspect --viewer 1 --visibility` → `tables:{Award:1, Bid:6, Purse:1, Round:1}`（无策略时 `Award:2`）；viewer 2 → `[[1,2,180]]`；viewer 0 → `[[3,0,0]]`；`"*"` → 3 行 | 符合 | — | `adversarial/L4-D2-policy.json` |
| L4-D3 | L4 | `--visibility` 异常形状：列名拼错、**表名拼错**、`tables` 为空、坏 JSON、文件不存在、指向规则、指向目录 | S-09-05.1；L4-D3 清单「非法形状应被拒…不得在不报错的情况下使策略失效」 | 非法形状应被拒（exit 1）；策略不得静默失效 | 列名拼错 → `E_ARG_TYPE 可见性策略列不存在: Ballot.votr`；空表 → `E_ARG_TYPE visibility.tables 至少需要一条表规则`；坏 JSON / 不存在 / 目录 → `E_ARG_TYPE --visibility 可见性策略文件无法读取或不是合法 JSON: …`；指向规则 → `E_ARG_TYPE 可见性策略只能指向表（不能指向视图/规则）: Aye`；**表名拼错 `{"tables":{"Balot":"voter"}}` → exit 0、`ok:true`、返回全部 3 行 `[[1,1,'yes'],[1,2,'no'],[2,1,'yes']]`，策略完全没生效也无任何告警**（warmup 表是 `Ballot`） | **缺陷** | **P1（fail-open）** | `adversarial/L4-D3-typo-table.json` |
| L4-D4 | L4 | 同一 viewer 兼做归属列值与 `VIEWER`；列类型与 viewer 类型不同（String 列 vs 数字、Int 列 vs 字符串） | S-09-03.2 / L4-D4 | 严格相等，不同型即不等（H1、H2 同口径） | 策略 `{"tables":{"Ballot":"choice"}}`：`--viewer yes` → `[[1,1,'yes'],[2,1,'yes']]`；`--viewer 1`（数字对 String 列）→ `[]`；策略 `{"Ballot":"voter"}`：`--viewer '"1"'`（字符串对 Int 列）→ `[]` | 符合 | — | `adversarial/L4-D4-policy-string-col.json` |
| L4-E1 | L4 | 带 `--viewer 3` 的 `execute` 能否操作 viewer 3 看不到的行（`award(2)`：中标者是 1 号，`Purse(1,300)` 隐藏） | S-09-04.2；L4-E1 | 写路径是系统模式 → **能**（BY DESIGN） | `run --save-in saves/step11.json --command award --args '{"lot":2}' --viewer 3 --execute` → committed，diff `Award added [[2,1,220]]`、`Purse changed key [1] funds 300→80` | 符合（BY DESIGN；我不同意此设计，见 §9） | — | `saves/step11.json` |
| L4-E2 | L4 | 带 `--viewer 1`/`--viewer 2` 的 `save`：存档是全量还是可见行？是否逐字节一致？有无多出字段？ | S-09-04.3 / S-09-06；L4-E2 | 全量写、与裁判档一致；信封不增字段、不记录视角/策略 | 三次 `save`（无 viewer / `--viewer 1` / `--viewer 2`，均 `--save-in saves/step13.json`）→ `ok:true`；`cmp save-viewer-none.json save-viewer-1.json` 与 `save-viewer-2.json`、`step13.json` 全部**逐字节相同**；信封 11 键 `actionLog, checksum, contentPack, format, formatVersion, languageVersion:"0.4", revision:10, rng, schemaVersion, systemVersion, tables`，无 viewer/策略字段 | 符合 | — | `saves/save-viewer-1.json` |
| L4-E3 | L4 | `save inspect` 缺 viewer / 各 viewer 的 `summary.tables` 计数与明细 | S-09-04.3；L4-E3 | 缺 viewer `E_ARG_MISSING`；计数按视角；不泄露隐藏行内容 | 缺 viewer → `E_ARG_MISSING`；`--viewer 1` → `{Award:2, Bid:6, Purse:1, Round:1}`；`--viewer 2` → 同（Award 2、Purse 1，但行不同）；`--viewer 0` → `{Award:1, Bid:6, Purse:0, Round:1}`；`"*"` → `{Award:3, Bid:6, Purse:3, Round:1}`；输出只有计数与 revision/checksum，无行值 | 符合 | — | `saves/step13.json` |
| L4-E4 | L4 | 篡改存档（把 viewer 1 看不到的 `Purse` 2 号余额 320 改成 -5，checksum 保持 `fnv1a:b8415887`）后 `save verify`：诊断是否带出隐藏行值/主键 | S-09-04.3；L4-E4 | 非裁判 `message` 脱敏、`code` 保留；`"*"` 原文；非裁判输出不含隐藏行值/主键 | `save verify --save adversarial/L4-E4-tampered.json --viewer 1` → `ok:true`（信封 ok 但 `data.valid:false`），`checksumOk:false, contractOk:false, invariantsOk:false`，`diagnostics:[{code:"E_SAVE_CHECKSUM", message:"存档校验未通过（细节仅裁判视角可见）", phase:"save"}]`；`--viewer '*'` → `message:"存档校验和不匹配"`；无隐藏行值/主键；另：`table --save-in` 篡改档 → exit 1 `E_SAVE_CHECKSUM`（viewer 1 与 `*` 同）；`save inspect` 篡改档 → exit 1 `E_SAVE_CHECKSUM` | 符合 | — | `adversarial/L4-E4-tampered.json` |
| L4-E5 | L4 | `load` 缺 viewer；带 viewer 1 / `"*"` 的 `summary.tables` 与输出是否含行数据 | S-09-04.3 / S-09-05.1；L4-E5 | 缺 viewer `E_ARG_MISSING`；summary 按视角；无行数据 | 缺 viewer → `E_ARG_MISSING`；`--viewer 1` → `summary:{tables:{Award:2, Bid:6, Purse:1, Round:1}, actionLogCount:10, contentPack:{name:"auction",version:1}, systemVersion:"1.0"}`；`"*"` → `Award:3, Purse:3`；无行值 | 符合 | — | `saves/step13.json` |
| L4-E7 | L4 | 幂等指纹与 viewer/重放：同一 `--request-id idem-A` 先以 `bid(1,3,160)` 提交（→ `saves/idem-A1.json`，rev 3），再 (a) 同参重放 (b) 异参 `bid(2,2,210)` 重放 (c) 带 `--viewer '*'` 异参重放 | OP-12 / HOST-06（同键同参重放返回首次结果且不再执行；同键异参 `E_HOST_DUPLICATE_REQUEST`）；S-09-05.2；L4-E7 | (a) 返回首次结果（committed rev 3，不再执行）；(b)(c) 应 `E_HOST_DUPLICATE_REQUEST`（跨视角复用应被拒） | (a) → exit 2 `UNAVAILABLE 前置条件不满足`，`failedGoal:"amount > top"`（被重新求值，不是幂等重放）；(b) → **committed，rev 3→4，diff `Bid added [[2,2,1,210]]`，`requestId:"idem-A"`**；随后 `saves/idem-A2.json` 的 `actionLog` 出现两条 `requestId:"idem-A"`（args 分别为 `{lot1,bidder3,160}` 与 `{lot2,bidder2,210}`）；(c) 同样不拒绝 | **疑似缺陷**（不确定点：幂等键 `(workspaceId, instanceId, requestId)` 含 `instanceId`，CLI 每次调用是新实例——若这是设计意图，则 `--request-id` 在 CLI 上只是贴标签，规范应写明） | **P1** | `saves/step02.json` → `saves/idem-A1.json` |
| L4-F1 | L4 | 拼错旗标：`--visiblity`、`--vewer`、`--Viewer`、`--foo`（在需要 viewer 的模型上） | S-09-05 / CLI 公开用法 / fail-closed；L4-F1 | 未知旗标被拒（`E_ARG_TYPE`，exit 1），不得静默忽略后放行 | 全部 exit 1：`E_ARG_TYPE 未知选项: --visiblity（是否想用 --visibility？）`、`未知选项: --vewer（是否想用 --viewer？）`、`未知选项: --Viewer（是否想用 --viewer？）`、`未知选项: --foo（是否想用 --root？）`；未返回任何行 | 符合 | — | 主模型 |
| L4-F2 | L4 | 缺值旗标：`--viewer` 在末尾无值；`--viewer --json`（下一旗标是否被当值） | CLI 用法；L4-F2 | 应报错且不误用；不得当「未提供」放行 | `... --name Award --json --viewer` → exit 1，`--json` 信封 `{"ok":false,"code":"E_ARG_TYPE","message":"选项 --viewer 需要取值","phase":"host"}`；`... --viewer --json` → `E_ARG_TYPE 选项 --viewer 需要取值`（未吃掉 `--json`）；不带 `--json` 时输出文本 `ERROR E_ARG_TYPE: 选项 --viewer 需要取值`（exit 1） | 符合 | — | 主模型 |
| L4-F4 | L4 | 重复/冲突旗标：`--viewer 1 --viewer 2`；`--lang 0.4 --lang 0.3`；`--lang 0.3 --lang 0.4` | CLI 用法 / fail-closed 常识；L4-F4「应明确报错或至少有文档化的后者生效」 | 报错，或文档写明；不得静默导致视角/策略误用 | `table Purse --viewer 1 --viewer 2` → exit 0、**无报错**、`rows=[[2,320]]`（后者 2 生效，取到的是 viewer 2 的私密预算行）；`--lang 0.4 --lang 0.3`（+`--viewer 1`）→ 按 0.3 行为报 `E_ARG_TYPE --viewer 需要同时提供 --visibility …`（后者 0.3 生效）；`--lang 0.3 --lang 0.4` → 按 0.4 行为 ok。`--help` 未说明重复取值语义 | 疑似缺陷（静默取最后值、无报错、无文档） | P2 | 主模型 + `saves/step13.json` |
| L4-F6 | L4 | `--visibility ../outside.json`（越出 `--root`）、`--visibility adversarial`（目录）；对照模型路径越界 `--system ../../trial/...` | 任务书 §2「路径越出根会报 `E_HOST_PATH_OUTSIDE_WORKSPACE`」；L4-F6 | 越界策略路径应被越界门控拒绝；不得读取 root 外文件 | `--visibility ../outside.json` → exit 1 `E_ARG_TYPE --visibility 可见性策略文件无法读取或不是合法 JSON: ENOENT: no such file or directory, open 'C:\Users\pc\AppData\Local\Temp\chalk-trial-01\outside.json'`——**解析到了 work 的父目录（root 之外）并直接尝试打开**，未报 `E_HOST_PATH_OUTSIDE_WORKSPACE`；目录 → `EISDIR: illegal operation on a directory, read`；对照：`--system ../../trial/examples-v0.4/tictactoe/system.chalk` → `E_HOST_PATH_OUTSIDE_WORKSPACE 路径越出工作区: …`。`--visibility ../work/adversarial/L4-D2-policy.json`（规范化后回到 root 内）→ ok | 疑似缺陷（策略文件未走同一越界门控；因 root 外无 JSON 文件可放，未能证实"真的读到了"，但路径已逃出 root） | P2 | 主模型 + `saves/step13.json` |
| L4-G2 | L4 | 0.4 谓词模型用 `--lang 0.3` 跑（`validate`）；以及 `--lang 0.3 --viewer 1` 直接做 `table` | S-09-01；L4-G2 | 应 `E_PARSE_EXPECTED` 并提示 `--lang 0.4`；不得静默忽略谓词 | `validate --lang 0.3`（0.2/0.1 同）→ `E_PARSE_EXPECTED VISIBLE WHEN 需要语言版本 0.4（当前 0.3）；请加 --lang 0.4 或设置 CHALK_LANG=0.4`（`:15:3`）；`table --lang 0.3 --viewer 1`（无 `--visibility`）在 CLI 参数层即被拒：`E_ARG_TYPE --viewer 需要同时提供 --visibility …`（不会以"无谓词的 0.3 模型"误放行全量） | 符合 | — | 主模型 |

**配额自检**：

- [x] 攻击点总数 ≥12：共 **35** 个（L1 3 · L2 3 · L3 3 · L4 26）
- [x] L1–L4 每层 ≥2：L1 **3** · L2 **3** · L3 **3** · L4 **26**
- [x] 被拒绝/报错的用例 ≥3：共 **20** 个（L1-01、L1-02、L1-03、L2-02、L2-03、L3-03、L4-A1、L4-A2、L4-A3、L4-B1、L4-B2、L4-B3、L4-B5、L4-D3、L4-F1、L4-F2、L4-F6、L4-G2、L4-B3 的旧版本门控、L4-E1 的对照 exit 2）
- [x] 「规范说会拒绝但没拒绝」或「规范说可以但失败/不一致」类 ≥2：共 **4** 个（L4-D3、L4-E7、L4-F4、L4-F6；其中 L4-D3 为**缺陷**，其余 3 个为**疑似**）
- [x] L4 越权/门槛尝试 ≥2：共 **26** 个；其中「读到了不该读的行」的有 **0** 个 —— 确认方式：对 `Award`/`Purse`/`Tag`/`Flag` 逐 viewer 手算期望行并逐出口（table/query/COUNT/MAX/JOIN/子查询/规则/prove/describe/inspect/verify/load）比对，全部只出现期望可见行（例如 viewer 1 从未看到 `Purse(2,*)`、`Award(1,2,180)`；viewer 2 从未看到 `Purse(1,*)`、`Award(2,1,220)`）
- [x] L4 攻击点的清单编号（`/trial/L4-CHECKLIST.md`）：★ L4-A1、★ L4-A2、★ L4-A3、★ L4-B1、★ L4-B2、L4-B3、L4-B5、★ L4-C1、★ L4-C2、★ L4-C3、L4-C4、★ L4-D1、★ L4-D2、★ L4-D3、L4-D4、L4-E1、★ L4-E2、★ L4-E3、L4-E4、L4-E5、★ L4-E7、★ L4-F1、L4-F2、L4-F4、L4-F6、L4-G2
- [x] L1 表达力拒绝 ≥2：共 **3** 个（L1-01、L1-02、L1-03）
- [x] 阴性结果 ≥1：见第 8 节

**判定用词**：符合 / 缺陷 / 规范模糊（含 BY DESIGN）/ 文档缺陷 / 环境卡点 / 疑似。
**L4 选题**：L4 攻击点取自 `/trial/L4-CHECKLIST.md`，编号列即清单编号；★ 条目全部覆盖。
**严重度**：P0 错误结果·越权读到隐藏行·崩溃/不可恢复·确定性破坏｜P1 规范↔实现矛盾·误导性报错/定位·主流程卡点｜P2 健壮性/信息质量｜P3 设计建议。

## 6. 缺陷与问题清单（按严重度，去重后逐条）

### P0

- 无。未发现读到隐藏行、绕过谓词/策略、错误结果或崩溃。

### P1

- **D-01 `--visibility` 策略表名拼错时静默失效，返回全量行（fail-open）**（矩阵 L4-D3）
  - 现象：策略文件写一个不存在的表名（如 `{"tables":{"Balot":"voter"}}`，真实表名 `Ballot`），CLI 不报错、exit 0、不加任何裁剪地返回全部行。
  - 复现：`$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility adversarial/L4-D3-typo-table.json --json`
  - 实际：`ok:true`，`rows=[[1,1,'yes'],[1,2,'no'],[2,1,'yes']]`（3 行）；对照组：列名拼错 → `E_ARG_TYPE 可见性策略列不存在: Ballot.votr`（exit 1）；`tables:{}` → `E_ARG_TYPE visibility.tables 至少需要一条表规则`；指向规则 → `E_ARG_TYPE 可见性策略只能指向表（不能指向视图/规则）: Aye`。
  - 期望：未知表名与未知列名、空 `tables` 同口径拒绝（`E_ARG_TYPE`，exit 1）。
  - 依据：S-09-05.1（宿主策略与缺视角门槛）；L4-D3 清单「非法形状应被拒；不得在不报错的情况下使策略失效」；同形态的列名拼写已被拒，表名拼写不拒不一致。
  - 影响：部署方写错一个字母，归属列过滤整体失效且毫无信号，所有带该策略的读出口返回全量行；这是 fail-open，且与 fail-closed 的设计目标（缺视角即拒）相悖。
  - 文件：`adversarial/L4-D3-typo-table.json`。

- **D-02 `--request-id` 在 `--save-in` 续跑时不兑现幂等/冲突合同：同键同参被重新求值，同键异参竟再次提交**（矩阵 L4-E7，疑似）
  - 现象：对 `saves/idem-A1.json`（其 `actionLog` 已有 `requestId:"idem-A"` 的提交）
    - 同参重放 `bid(1,3,160)` + `--request-id idem-A` → exit 2 `UNAVAILABLE`，`failedGoal:"amount > top"`（而不是返回首次结果）；
    - 异参 `bid(2,2,210)` + `--request-id idem-A` → **committed**，rev 3→4，`requestId:"idem-A"`；随后 `saves/idem-A2.json` 的 `actionLog` 出现两条 `requestId:"idem-A"`（不同 args）。
  - 复现：先 `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step02.json --command bid --args '{"lot":1,"bidder":3,"amount":160}' --request-id idem-A --execute --save-out saves/idem-A1.json --json`；再 `$CH run … --save-in saves/idem-A1.json --command bid --args '{"lot":2,"bidder":2,"amount":210}' --request-id idem-A --execute --save-out saves/idem-A2.json --json`。
  - 期望：同键同参返回首次结果且不再执行；同键异参 `E_HOST_DUPLICATE_REQUEST`（跨 viewer 复用同一 requestId 同样应被拒）。
  - 依据：规范 OP-12「写请求幂等键为 `(workspaceId, instanceId, requestId)`：同键同参重放返回首次结果且不再执行；同键异参报 `E_HOST_DUPLICATE_REQUEST`」；HOST-06；S-15-02「同一 requestId 幂等」；L4-E7 清单。
  - 不确定点（为何标疑似）：幂等键含 `instanceId`，CLI 每次调用是新实例（`load` 返回 `inst_2`），若「CLI 跨调用不做幂等」是设计意图，则 `--request-id` 在 CLI 上只是写进 `actionLog` 的标签——但规范/任务书把 `--request-id` 列为公共写选项且 L4-E7 的期望是「跨视角复用应被拒」，且 `actionLog` 允许重复 requestId 而无告警。建议：规范写明 CLI 一次性调用的幂等语义，或让 `--save-in` 载入时恢复幂等记忆并拒绝冲突。
  - 隐藏行泄露：无（`actionLog` 只含 args/diff，不含被隐藏的 `Purse` 行值；但 `UNAVAILABLE` 被重放暴露了 `amount > top` 这一事实，属系统模式允许范围）。
  - 文件：`saves/idem-A1.json`、`saves/idem-A2.json`。

### P2

- **D-03 重复旗标静默取最后值**（矩阵 L4-F4，疑似）：`table Purse --viewer 1 --viewer 2` → exit 0、无报错、`rows=[[2,320]]`（viewer 2 的私密行）；`--lang 0.4 --lang 0.3` 按 0.3 行为走；`--lang 0.3 --lang 0.4` 按 0.4 走。`--help` 无重复取值语义说明。期望：显式报错（`E_ARG_TYPE`）或至少文档化；fail-closed 常识下，运维脚本里变量展开多出一份 `--viewer` 时，实际生效的视角可能与预期相反。复现见 `adversarial/REPRO.md` L4-F4。
- **D-04 `--visibility` 策略路径未走工作区越界门控**（矩阵 L4-F6，疑似）：`--visibility ../outside.json` 被解析为 `C:\Users\pc\AppData\Local\Temp\chalk-trial-01\outside.json`（`work` 的父目录，root 外）并直接尝试打开，仅因文件不存在报 `E_ARG_TYPE … ENOENT`；而模型路径 `--system ../../trial/...` 正确报 `E_HOST_PATH_OUTSIDE_WORKSPACE`。未能证实「读到 root 外文件」（root 外没有我可写的 JSON）。期望：策略文件走同一越界检查。复现见 `adversarial/REPRO.md` L4-F6。
- **D-05 失败原因定位受 REQUIRES 目标顺序影响，给的是"较早"而不是"最关键"的原因**（主流程 4.6-4）：在已成交拍品上 `bid(1,1,200)` 报 `failedGoal:"NOT Bid(lot, bidder, r, _)"`（同轮已出价），而同样已成交情形下 `bid(1,3,200)` 才报 `failedGoal:"NOT Awarded(lot)"`。同一业务错误（拍品已成交）对不同竞买人给出不同失败原因，调试/玩家提示会误导。建议：`failedGoal` 给出全部未满足目标，或按业务规则顺序报告。复现：`$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step08.json --command bid --args '{"lot":1,"bidder":1,"amount":200}' --execute --json`。

### P3

- **D-06 规范/发布说明示例用 `(* … *)` 作注释，与源语言注释 `#` 不符；报错定位指向注释内容**（文档缺陷，§7）：照抄 `(* 热身最小模型… *)` → `E_LEX_UNEXPECTED_CHAR 非法字符 "热"`（`1:4`），而不是指向 `(*`（`1:1`）。建议规范示例代码块改用 `#`，或在词法章明示 `(* *)` 仅作元注释记法。
- **D-07 `objects --name` 必须配 `--kind`，与 `--help`/任务书的措辞不符**（文档缺陷，L3-03）：`E_ARG_TYPE objects --name 需要同时提供 --kind`。
- **D-08 `--filter '<json>'` 的 JSON 形状未文档化，报错不提示正确形状**（文档缺陷，L4-C2 备注）：`--filter '{"price":{"gt":200}}'` → `E_ARG_TYPE 未知列: undefined`。
- **D-09 `--viewer '""'`（argv 为两个引号字符）被接受、返回空集，但既不匹配 String 列里的空串内容也不报 `E_ARG_TYPE`**（疑似，L4-A3 附注）：`table Tag --viewer '""'` → `ok:true, rows=[]`，而 `Tag` 内容里确有一行 `tag=""`；同模型 `--viewer ""`（真空串）→ `E_ARG_TYPE`。建议：对带引号的 viewer 解析结果与裸值走同一校验。复现：`$CH table --lang 0.4 --system adversarial/L4-A3-models.chalk --content adversarial/L4-A3-models.chalkc --name Tag --viewer '""' --json`。
- **D-10 存档 `checksum`（`fnv1a:xxxxxxxx`）算法与覆盖范围未文档化**（环境/文档卡点）：无法离线重算做「改隐藏行并重算 checksum 后裁剪是否仍生效」的 L4-E8 测试，只做了「改行不改 checksum → 校验失败」（`E_SAVE_CHECKSUM`）。

## 7. 规范模糊 / 文档缺陷 / 环境卡点

| 类型 | 位置（文件/节/行） | 问题 | 我的理解 / 建议改法 | 矩阵编号 |
|---|---|---|---|---|
| 文档缺陷 | 规范卷 A A.2.1 EBNF / 发布说明 §3.4 / A.12.2 等代码块 | 示例用 `(* … *)` 作注释，源语言注释是 `#`；照抄报 `E_LEX_UNEXPECTED_CHAR` 且定位在注释内容（`1:4`）而非 `(*` | 示例统一改用 `#`；或在词法章写明 `(* *)` 只是文档注释记法；词法报错时可提示"注释请用 #" | L1-01 前置（§3 疑问 1） |
| 文档缺陷 | 任务书 §3 命令速查 / `chalk --help` | `objects --name <name>` 写成可单独使用；实际必须配 `--kind`（`E_ARG_TYPE objects --name 需要同时提供 --kind`） | 帮助与任务书注明 `--name` 需与 `--kind` 同用 | L3-03 |
| 文档缺陷 | `chalk --help`（`table --filter '<json>'`） | filter JSON 形状未说明；错误 `E_ARG_TYPE 未知列: undefined` 不提示正确形状 | 在帮助/规范给出示例，如 `--filter '…'` 的合法形态；报错时回显期望形状 | L4-C2 备注 |
| 规范模糊 | S-09-05.2（viewer 标量范围） | CLI 把带引号的 `'\"1\"'` 解析为字符串、`'"*"'` 也当裁判（全量）、`'""'` 被接受但语义不明（不匹配空串内容） | 规范只写「非空字符串 / 有限数字 / 布尔」，未写引号解析规则；建议 CLI 帮助写明，或拒绝带引号形态 | L4-A3 |
| 规范模糊 | S-09-05.1 / 策略 `--visibility` 形状 | 表名不存在时的口径未写（列不存在有 `E_ARG_TYPE`，表名不存在无检查、策略失效） | 明确「策略引用的表必须存在于模型，否则 `E_ARG_TYPE`」；实现按此收口 | L4-D3 |
| 规范模糊 | OP-12 / HOST-06 vs CLI `--request-id` | 幂等键含 `instanceId`，CLI 每次调用是新实例，`--save-in` 续跑时同 requestId 不幂等也不冲突；`actionLog` 允许重复 requestId | 写明 CLI 一次性调用的幂等语义，或 `--save-in` 恢复幂等记忆 | L4-E7 |
| 规范模糊 | CLI 旗标重复（`--viewer`/`--lang`/`--visibility`） | 重复给值静默取后者，无文档 | 报错或写明"后者生效" | L4-F4 |
| 规范模糊 | S-09-04.2 / L4-E1 | 写路径为系统模式：`--viewer 3` 可以替别人成交并改动其私密预算行 | 规范明示是设计（BY DESIGN），我不认同：建议加可选的写路径视角门控（`REQUIRES` 里能引用 `VIEWER` 或宿主开关） | L4-E1 |
| 规范模糊 | S-09-03.1（合法构成） | 未写 `IS NULL` / `NULL` 字面量等是否可用（本次未测） | 补写「谓词内允许/禁止的表达式清单」，或注明"同查询 WHERE 的标量表达式子集" | — |
| 环境卡点 | 存档格式（`saves/step13.json`） | `checksum` 算法与覆盖范围未文档化，无法离线重算 | 在规范 SAVE 章写清 canonical 化与 fnv1a 覆盖范围 | D-10 |
| 文档缺陷 | 教程 / 默认版本口径 | 教程是 0.1 口径、默认 `--lang` 仍是 0.1：任务书已提醒，实际未造成误解（我全程 `--lang 0.4`）；但 `--help` 第一行"语言版本 0.1 默认"与 0.4 新语法示例并排时容易让新人以为 0.4 是默认 | 帮助里在 0.4 选项旁标注"默认 0.1，新语法需显式开启" | — |
| 环境卡点 | 未提供文件（发布说明里的 `VERSIONING.md`、`0.2/…`、`tests-*` 等相对链接） | 指向不存在文件，无法核对 DEC/测试原文，只能信规范自述 | 属"设计如此"，记为卡点即可；本次未依赖这些链接 | — |

## 8. 阴性结果（试过但没发现问题的领域）

| 领域 / 层 | 我怎么试的（命令/思路） | 结果 |
|---|---|---|
| L4 读路径裁剪（核心） | 主模型 `saves/step13.json`（Award: `(1,2,180),(2,1,220),(3,0,0)`；Purse: `(1,80),(2,320),(3,250)`）逐 viewer 手算期望，对 7 个受约束出口 + `COUNT(*)`/`MAX`/`MIN`/JOIN/`IN (SELECT)`/`ORDER BY`/规则 `Participant`/`prove`/`save inspect`/`load` 逐项比对 | **未发现一处越权**：viewer 1 从未看到 `Purse(2,*)`、`Award(1,2,180)`；viewer 2 从未看到 `Purse(1,*)`、`Award(2,1,220)`；`prove` 隐藏元组 `proven:false, proof:null, nodes:0`；`describe` 无行数 |
| L4 缺视角门控（fail-closed） | 7 个出口逐个不带 `--viewer`；`--visibility` 不带 `--viewer`；拼错旗标（`--visiblity`/`--vewer`/`--Viewer`）；缺值旗标（`--viewer` 末位、`--viewer --json`） | 全部被拒（`E_ARG_MISSING` 或 `E_ARG_TYPE`，exit 1），未发现静默给行/给计数/当"未提供"放行 |
| L2 版本门控 | `VISIBLE WHEN`、规则体 `OR`、`MACRO`、限定 `APPLY` 类写法分别用 0.1/0.2/0.3 跑；`--lang 0.3` 下只给 `--viewer` | 全部按规范拒绝且消息含当前版本与 `--lang 0.4` 提示（`VISIBLE WHEN 需要语言版本 0.4（当前 0.3）…`、`顶层期望声明关键字，实际 ident "MACRO"`、`期望表达式，实际 'OR'`）；未发现静默忽略谓词或放行全量 |
| L2 上限与边界 | 字段块 64/65、`FOR` 64/65、宏取反、编译期 IF 非布尔/除零 | 边界值 64 通过、65 `E_TEMPLATE_LIMIT`；错误码与消息与 S-08-05 / S-12-02 / S-13 一致 |
| L3 退出码与 JSON 信封 | 业务不可用（exit 2）、缺视角/未知旗标/缺值（exit 1）、`save verify` 坏档（`ok:true` 但 `data.valid:false`） | 退出码与信封字段（`ok/kind/code/message/data/phase/diagnostics/apiVersion`）可解析且一致 |
| L4 存档写入与完整性 | `save` 带 viewer 1/2/无 viewer 三次 `cmp`；篡改隐藏行后 `save verify`/`table --save-in`/`save inspect` | 存档逐字节一致、无 viewer 字段；篡改档 `E_SAVE_CHECKSUM`、非裁判诊断脱敏（`存档校验未通过（细节仅裁判视角可见）`）、`code` 保留、无隐藏值泄露 |
| L4 读的只读性 | 读（`table`/`prove`/`save inspect`/`load`/`replay`/`describe`）前后对 `saves/step13.json` 做 md5 | 读前后 md5 均为 `20b04de44d798336c46f63b04cd94684`，读不改写文件、不推进 revision（`revision` 字段始终 0/10 如预期） |

## 9. 设计意见（作为游戏设计者的直言）

- **我拒绝用 CHALK 这样写**（表达力/工作流上的拒绝，列出编号与理由）：
  - **L1-01**：拒绝「在规则里求最高价」——`RULE` 不许聚合，逼得我在业务数据里塞一条「bidder = 0 的底价记录」当虚拟出价人。这是把语言的缺口转嫁给数据。我要求规则能写 `MAX`/`ARGMAX`（或内置「取最大」的关系组合子）。
  - **L1-02**：拒绝「带阈值参数的规则」(`Outbids(lot, amt)`)——规则是关系不是谓词函数我接受（见下），但因此「高于当前最高价」只能内联成「正原子绑定 `top` + 比较」，再包一层宏才可复用；这条工作流对设计者很不直观。
  - **L1-03**：拒绝用两个操作/两个键去模拟 UPSERT——「有旧价就改、没有就新增」是拍卖最自然的动作，0.4 明确不做条件效果/含 `set` 的批量写，我只能把「回合号」并进主键，被迫加了一个玩家并不想要的 `next_round` 命令。
- **我愿意为它调整的设计**：
  - 接受「规则 = 关系」：不再强求 RULE 当布尔函数用，改用 `Leading` 派生关系 + 宏。
  - 接受可见性谓词是「行级、单表、无跨表」的：原设计里想写「拍品成交后所有出价公开」，这需要跨表条件（`Award` 里的 `lot`），写不出；我改成「`Award` 按中标人可见、流拍公开」，并把「谁的报价」保持公开。
  - 接受「没有定时器/事件」：回合推进改成显式命令 `next_round`（这本来就是好设计，和 LIM-06 一致）。
- **下一版最想要的三件事**（按优先级）：
  1. **规则内聚合 / 「当前最高价」原语**（或允许视图与规则组合出 ARGMAX），消除底价占位行这种脏数据。
  2. **策略与旗标的 fail-closed 收口**：未知策略表名拒绝（D-01）、重复旗标报错（D-03）、策略路径越界检查（D-04）、CLI 幂等语义（D-02）。
  3. **写路径可选视角门控 + 跨表可见性谓词**（`VISIBLE WHEN EXISTS (SELECT …)` 或让 `REQUIRES` 引用 `VIEWER`）：前者对应「不能替别人成交」，后者对应「成交后公开」。
- 其他想对设计者说的话（可选）：
  - `visibleWhen` 文本、脱敏诊断（`存档校验未通过（细节仅裁判视角可见）`）、`E_ARG_TYPE 未知选项: --visiblity（是否想用 --visibility？）` 这几处的信息质量很好，请保持并推广到 `--filter` 与 `failedGoal`。
  - `failedGoal` 只报第一个未满足目标，建议报全部或用「业务上更关键」的那个（D-05）。
  - 规则体 `OR` 脱糖成同名多规则后，`prove` 树里显示 `rule R4`，与用户书写的「一个 `Participant` 规则」对不上号——证明树里最好标出这是第几个析取支。

## 10. 最小复现索引

> 每条的完整一行命令见 `/work/adversarial/REPRO.md` 同名行；下表给出复现文件与命令要点。

| 矩阵编号 | 复现文件（`/work/adversarial/` 下或 `/work/saves/`） | 复现命令（一行，`$CH`=chalk 包装器） | 备注 |
|---|---|---|---|
| L1-01 | `L1-01-agg-rule.chalk` + `.chalkc` | `$CH validate --lang 0.4 --system adversarial/L1-01-agg-rule.chalk --content adversarial/L1-01-agg-rule.chalkc --json` | `E_SEM_AGG_POSITION` |
| L1-02 | `L1-02-threshold-rule.chalk`（内容用 `L4-empty.chalkc`） | `$CH validate --lang 0.4 --system adversarial/L1-02-threshold-rule.chalk --content adversarial/L4-empty.chalkc --json` | `E_SEM_UNBOUND` |
| L1-03 | `L1-03-upsert.chalk` + `.chalkc` | `$CH run --lang 0.4 --system adversarial/L1-03-upsert.chalk --content adversarial/L1-03-upsert.chalkc --command upsert --args '{"lot":1,"bidder":2,"r":1,"amount":150}' --execute --json` | `E_EFFECT_NO_MATCH` |
| L2-01 | `L2-01-batch.chalk` + `.chalkc` | `$CH run --lang 0.4 … --command copyAll --args '{"min":10}' --execute --json`（再 `--lang 0.3`） | 0.4 committed / 0.3 `E_AMBIGUOUS_BINDING` |
| L2-02 | `L2-02-or-dangling-end.chalk`、`L2-03-or-dangling-start.chalk`、`L2-04-or-constraint.chalk`、`L2-05-or-valid.chalk` + `.chalkc` | `$CH validate --lang 0.4 --system adversarial/L2-02-or-dangling-end.chalk --content adversarial/L2-05-or-valid.chalkc --json` | 其余三个同型式 |
| L2-03 | `L2-06-macro-neg.chalk`、`L2-07-for64.chalk`、`L2-08-if-nonbool.chalk`、`L2-09-if-divzero.chalk`、`L2-10-for65.chalk` | `$CH validate --lang 0.4 --system adversarial/L2-06-macro-neg.chalk --content adversarial/L4-empty.chalkc --json` | 其余四个同型式 |
| L3-01 | `L3-01-fieldblock64.chalk`、`L3-01-fieldblock65.chalk` | `$CH validate --lang 0.4 --system adversarial/L3-01-fieldblock65.chalk --content adversarial/L4-empty.chalkc --json` | 64 valid / 65 `E_TEMPLATE_LIMIT` |
| L3-02 | 主模型 | `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --command bid --args '{"lot":1,"bidder":1,"amount":120}' --execute --json` | exit 2 + `code:UNAVAILABLE` |
| L3-03 | 主模型 | `$CH objects --lang 0.4 --system model/system.chalk --content model/content.chalkc --name Award --json` | `E_ARG_TYPE 需要同时提供 --kind` |
| L4-A1 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --json` | 另 6 个出口同缺 `--viewer`，见 REPRO.md |
| L4-A2 | `model/warmup/*`、`L4-D2-policy.json` | `$CH table --lang 0.3 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --json` | 另两式见 REPRO.md |
| L4-A3 | `L4-A3-models.chalk` + `.chalkc` | `$CH table --lang 0.4 --system adversarial/L4-A3-models.chalk --content adversarial/L4-A3-models.chalkc --name Tag --viewer '"1"' --json` | 换 viewer 见 REPRO.md |
| L4-B1 | `L4-B1-{view,rule,constraint,op,effect-only,col04,base}.chalk` + `L4-B1-content.chalkc` | `$CH validate --lang 0.4 --system adversarial/L4-B1-rule.chalk --content adversarial/L4-B1-content.chalkc --json` | 其余见 REPRO.md |
| L4-B2 | `L4-B2-{qualified,subquery,random,unknowncol,nonbool}.chalk` | `$CH validate --lang 0.4 --system adversarial/L4-B2-qualified.chalk --content adversarial/L4-empty.chalkc --json` | 其余同型式 |
| L4-B3 | `L4-B3-dup.chalk`、`L4-B3-template.chalk`、主模型 | `$CH validate --lang 0.4 --system adversarial/L4-B3-dup.chalk --content adversarial/L4-empty.chalkc --json` | 旧版本门控用主模型 |
| L4-B5 | `L4-B5-static.chalk` + `.chalkc` | `$CH table --lang 0.4 --system adversarial/L4-B5-static.chalk --content adversarial/L4-B5-static.chalkc --name Item --viewer 10 --json` | 静态表谓词过滤 |
| L4-C1 | 主模型 + `saves/step13.json` | `$CH query --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --query "SELECT MAX(price) AS m FROM Award" --viewer 2 --json` | 其余查询见 REPRO.md |
| L4-C2 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --viewer 1 --order-by price:desc --columns lot,price --limit 1 --json` | `total=2, rowCount=1` |
| L4-C3 | 主模型 + `saves/step13.json` | `$CH prove --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --relation Award --tuple '[1,2,180]' --viewer 1 --json` | `proven:false, nodes:0` |
| L4-C4 | 主模型 | `$CH objects --lang 0.4 --system model/system.chalk --content model/content.chalkc --kind save-table --name Award --viewer 1 --json` | 只多 `visibleWhen` |
| L4-D1 | `model/warmup/*` + `L4-D1-policy-warmup.json` | `$CH table --lang 0.3 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility adversarial/L4-D1-policy-warmup.json --json` | H1 在 0.3 生效 |
| L4-D2 | 主模型 + `L4-D2-policy.json` + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --viewer 1 --visibility adversarial/L4-D2-policy.json --json` | 交集 1 行 |
| L4-D3 | `L4-D3-typo-table.json`（及 `-typo-column/-missing-column/-empty-tables/-bad-json/-nonexistent/-rule-target`） + `model/warmup/*` | `$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility adversarial/L4-D3-typo-table.json --json` | **缺陷 D-01** |
| L4-D4 | `L4-D4-policy-string-col.json`、`L4-D3-ok.json` + `model/warmup/*` | `$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer yes --visibility adversarial/L4-D4-policy-string-col.json --json` | 严格相等 |
| L4-E1 | 主模型 + `saves/step11.json` | `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step11.json --command award --args '{"lot":2}' --viewer 3 --execute --json` | BY DESIGN |
| L4-E2 | `saves/save-viewer-none.json`、`saves/save-viewer-1.json`、`saves/save-viewer-2.json` | `cmp saves/save-viewer-none.json saves/save-viewer-1.json` | 逐字节相同 |
| L4-E3 | 主模型 + `saves/step13.json` | `$CH save inspect --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/step13.json --viewer 1 --json` | 计数按视角 |
| L4-E4 | `L4-E4-tampered.json` | `$CH save verify --lang 0.4 --system model/system.chalk --content model/content.chalkc --save adversarial/L4-E4-tampered.json --viewer 1 --json` | 脱敏 + `code` 保留 |
| L4-E5 | 主模型 + `saves/step13.json` | `$CH load --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/step13.json --viewer 1 --json` | summary 按视角 |
| L4-E7 | `saves/step02.json`、`saves/idem-A1.json`、`saves/idem-A2.json` | `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/idem-A1.json --command bid --args '{"lot":2,"bidder":2,"amount":210}' --request-id idem-A --execute --save-out saves/idem-A2.json --json` | **疑似缺陷 D-02** |
| L4-F1 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --visiblity x --json` | 拒绝并给建议 |
| L4-F2 | 主模型 | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --json --viewer` | exit 1 + JSON 信封 |
| L4-F4 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Purse --viewer 1 --viewer 2 --json` | **疑似缺陷 D-03** |
| L4-F6 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --viewer 1 --visibility ../outside.json --json` | **疑似缺陷 D-04** |
| L4-G2 | 主模型 | `$CH validate --lang 0.3 --system model/system.chalk --content model/content.chalkc --json` | 版本门控 + 提示 |

## 11. 交付前自检

- [x] 主任务模型 `chalk validate --lang 0.4` 通过（`valid:true`）；实跑一次 `--execute --save-out`（step01…step13）且 `replay` 成功（steps 10, verified 全 true）
- [x] 反馈报告各章节已填；反抗宣言已写（§2，288 字，不含空白）
- [x] 对抗矩阵 ≥12 点（35 点）、四层每层 ≥2（L1 3 / L2 3 / L3 3 / L4 26）、配额自检勾选并填数
- [x] 最小复现文件齐（`/work/adversarial/` 下按编号；索引见 `adversarial/REPRO.md` 与 §10）、命令可复贴
- [x] 没有照抄示例模型（主模型与 `examples-v0.4/minesweeper`、`tictactoe` 无结构重合：`Award` 归属谓词、`Leading/Beaten` 最高价关系、`WithdrawAll` 批量撤回均为自拟）；没有编造输出（全部来自本次会话工具输出）；没有访问 `/trial` 以外文件（`/work` 之外仅按任务书要求使用 `bin/chalk` 包装器，未读取它）
