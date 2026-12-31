# CHALK 0.4 试用反馈报告（会话 S-02 · 题目 3 · 轮抽组牌）

## 1. 基本信息

| 项 | 内容 |
|---|---|
| 会话 / 场次编号 | S-02 |
| 日期时间 | 2026-12-31 |
| 沙箱 / 模型标识（可选） | 受试者：通用型智能体（游戏设计者角色）；沙箱 `/trial` 只读 + `/work` 可写 |
| 任务 B 题目 | 题目 3 · 轮抽组牌（自拟「星契轮抽 Stardraft」：4 座 × 5 轮，每轮每座按座位轮转取 1 张，手牌上限 5，公共牌池 + 私有手牌带可见性谓词） |
| 总耗时（分钟） | 约 85（估算：阅读 ~15、热身 ~3、主设计 ~25、对抗 ~35、交付 ~7） |
| 实际使用的语言版本（`--lang`） | 主用 0.4；门控测试用过 0.1 / 0.2 / 0.3 |
| 完成度（自评 %） | 阅读 90% · 热身 100% · 主设计 95% · 对抗 90% · 交付 95% |

## 2. 一句话结论 与 反抗宣言

**一句话结论**：CHALK 0.4 把「读路径裁剪」做成了真正 fail-closed 的合同（45 个攻击点里只有 1 个 P1 越界缺陷、3 个疑似口径问题），但要拿它做轮抽组牌这种「按人隐私 + 全员结算 + 随机发牌」的设计，仍然得绕开聚合、随机位置、条件效果、含 set 批量写四堵墙。

**反抗宣言**（150–300 字）：

① 愿意，但带保留：`VISIBLE WHEN` + `VIEWER` 让我第一次能把「别人拿走的牌你看不到、手牌只有自己看得到」写进规则而不是写进服务器，这是我想留它的理由。
② 三件事必须改：`--visibility` 策略文件能读出装载根（同一条边界规则对 `--system` 生效、对它不生效）；重复旗标与 `NaN` 不该静默放行；`--filter` 的形状无人写下，报错还说「未知列: undefined」。
③ 我愿意调整：手牌上限不再用 `COUNT(*)` 约束表达，改为冗余计数列加操作守卫——把计数一致性交给纪律而不是语言。
④ 必须放弃的直接原因：轮抽要「一次指令全员结算、随机发牌」，0.4 只放行全 `add`/`del` 的批量写、`RANDOM` 只能进 `WHERE`，规则写不进模型，CHALK 就只剩存档壳。

## 3. 任务 A · 热身记录

- 初读疑问清单（读任务书/发布说明/规范卷 A 时记下的困惑；后面验证过的标 ✓）：
  1. 任务书 §3 与 `chalk --help` 都只写 `--filter '<json>'`，没给 JSON 形状——✓ 验证：正确形状是 `{"column":"owner","op":"=","value":2}` 或 `{"and":[…]}`；错形状报「未知列: undefined」（见 L3-02）。
  2. 「7 个受约束读出口」具体是哪 7 个（发布说明 S-09-05 只给方法名）——✓ 验证：table/query/prove/objects.describe/save.inspect/save.verify/save.load 缺 viewer 全部 `E_ARG_MISSING`（L4-A1）。
  3. `viewer` 同时是 H1 归属列值与 H2 的 `VIEWER`，「不同型即不等」——但 CLI 的 `1.0` 与 `1` 无法区分型——✓ 实测 `--viewer 1.0` 匹配 Int 列 1，`'"1"'`/`true`/`1.5` 不匹配（L4-A3/A4）。
  4. 模板生成的表能不能带谓词？规范只规定「`TEMPLATE` 体内表体写 `VISIBLE WHEN` → `E_PARSE_UNEXPECTED`」——✓ 确认不能，生成的表没有任何替代办法带可见性（L4-B3、§9）。
  5. `objects --name <表>` 必须同时给 `--kind`（实测 `E_ARG_TYPE: objects --name 需要同时提供 --kind`），任务书速查没提——✓ 记为文档小缺口。
  6. 幂等键 `(workspaceId, instanceId, requestId)` 不含 viewer，跨视角复用同一 requestId 会怎样？——✓ 实测被当幂等重放接受（L4-E7）。
  7. `--visibility` 写「按 `--root` 解析」，那它是否也受装载根越界限制？——✓ 实测不受限（L4-F6 / L2-05，本次唯一 P1）。
  8. `save verify` 对坏档返回 `ok:true` 而 `data.valid:false`，这算成功还是失败？——✓ 实测外层 `ok:true`、`valid:false`，诊断在 `data.diagnostics`。
  9. 教程 §11.2 教 `set X(k) { col = … }`、示例用 `set X(k).col = …`，两种都行；但「同一操作对同一行写两次 `set` 会 `E_EFFECT_CONFLICT`」文档没提醒——✓ 我在主设计第 2 轮撞到（见 4.4）。
  10. `RANDOM` 只在 `WHERE`，而 `WHERE` 在 `REQUIRES` 通过后才求值——随机发牌写不进规则（L1-02）。
  11. 默认语言版本是 0.1：热身模型不带 `--lang` 也 `valid:true`，但输出 `languageVersion=0.9-r1`，一眼看不出自己跑的是旧版——✓ 实测。
  12. `--viewer` 重复给会怎样？——✓ 后者生效，不报错（L4-F4）。

- 最小自建模型：文件 `/work/model/warmup/system.chalk` + `content.chalkc`（ENUM Tier + TABLE Ladder + RULE Veteran + CONSTRAINT WinsNonNegative，共 5 条声明）；首次 `validate` 通过是第 **1** 轮。
- 每轮记录（命令 → 报错 → 修改）：

| 轮次 | 命令（含 `--lang`） | 结果摘要（错误码 / 定位 / 原文要点） | 我改了什么 |
|---|---|---|---|
| 1 | `chalk validate --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc` | `valid: true (languageVersion=0.4)`；`tables: static=1, save=0; rules=1/1; constraints=1; operations=0; commands=0; strata=1`；`contentPack: warmup v1`（exit 0） | 无（一次通过） |
| 对照 | `chalk query --lang 0.4 … --query "SELECT * FROM Veteran" --json` | `rows: [[1]]`，`rowCount: 1`，`revision: 0` | 无 |
| 对照 | `chalk validate …`（不带 `--lang`） | `valid: true (languageVersion=0.9-r1)` —— 默认 0.1，与 0.4 输出肉眼无差别 | 提醒自己所有命令都带 `--lang 0.4` |

## 4. 任务 B · 主设计任务记录

**4.1 设计说明**：

「星契轮抽」是 4 人轮抽（Rochester 式）：4 个座位、5 轮、每轮每座按 1→2→3→4 的顺序从公共牌池取 1 张；手牌上限 5（= 轮数 × 1 张，是硬顶，满手后 `REQUIRES` 直接不可用）；可取 5 次后牌池恰好取空，第 5 轮 4 号座取完即封盘；任何时候可弃掉自己一张手牌（不回池）。「组牌」体现在规则 `Target(owner, card)`：手牌中「低费稀有 OR 任意史诗」的牌是值得围绕构筑的目标牌（用 0.4 规则体析取 `OR` 写成一条规则，装载期脱糖为同名两条：`rules=6/5`）。可见性设计：`Pool`（公共池）谓词 `owner = VIEWER OR owner = 0`——未被取走的牌人人可见，被别人取走的牌只有取走者自己看得到；`Hand` 谓词 `owner = VIEWER`——手牌私有。这样「谁在囤什么牌」对对手保密，但裁判和存档是全量的。取舍：CHALK 不能在规则/约束里做计数聚合，所以手牌数用 `Seat.handSize` 冗余计数（由操作维护）+ `CONSTRAINT HandLimit` 兜底，而不是试图写 `COUNT(*)`（见 L1-01）。

**4.2 模型结构**：

- 文件：`/work/model/system.chalk`、`/work/model/content.chalkc`、`/work/model/lib/stage.chalk`（自 `/trial/lib/stage.chalk` vendored 复制，S-16 允许）、`/work/model/warmup/*`（热身）。
- 静态表：`CardDef(id PK, name, cost, rarity Rarity)`。
- 存档表（4 张，2 张模板生成 + 2 张手写）：`Seat`（`APPLY SeatTemplate(Seat, { handSize Int })`，字段块模板）、`Turn`（`APPLY stage.StageTable(Turn, { picker Int, done Bool })`，限定名 + L2 标准库 + 字段块）、`Pool(slot PK, card, owner)` 带 `VISIBLE WHEN owner = VIEWER OR owner = 0`、`Hand(owner, card) KEY(owner, card)` 带 `VISIBLE WHEN owner = VIEWER`。
- 规则（5 个名字 / 6 条）：`Holds(owner, card)`、`OnClock(seat)`、`OpenSlot(slot, card)`、`Target(owner, card)`（`OR`，2 条）、`Loaded(seat)`。
- 视图：`HandSheet`（`Hand JOIN CardDef`，读路径先按谓词裁剪 `Hand`）。
- 约束：`HandLimit { Seat(s, handSize), handSize > 5 }`、`PoolOwnerRange { Pool(_, _, owner), owner > 4 }`。
- 目标宏：`MACRO CanPick($seat, $slot) = { OnClock($seat), Seat($seat, handSize), handSize < 5, Pool($slot, card, 0), NOT Holds($seat, card) }`。
- 操作（4）：`Pick`（座 1..3 取牌）、`WrapRound`（座 4 取牌并进入下一轮）、`CloseDraft`（座 4 第 5 轮取牌并封盘）、`Discard`（弃牌）。
- 命令（4）：`pick`、`wrap_round`、`close_draft`、`discard`。
- 内容包：12 张牌面、20 个牌位（`Pool` 初始 owner=0）、`Seat` 4 行、`Turn: (1,"draft",1,1,false)`、`Hand: ;`。

**4.3 0.4 特性使用情况**：

| 特性 | 用了？ | 用在哪 / 备注 |
|---|---|---|
| 字段块模板（0.3 起） | ✓ | `TEMPLATE SeatTemplate($seat, $fields)` 注入 `{ handSize Int }`；`stage.StageTable(Turn, { picker Int, done Bool })` 字段块实参 |
| 模板生成枚举值源名（S-10） | ✗ | 主模型的 `Rarity` 是手写枚举；S-10 在对抗文件 `adversarial/l2_enum_tpl*.chalk` 验证（0.4 返回 "On"/"Off"、0.3 要求 `@On__Gen_1`、两次 APPLY 重复 → `E_SEM_DUPLICATE`） |
| 模板命名空间 / 限定名 `APPLY alias.Tpl(...)`（S-11） | ✓ | `IMPORT "lib/stage.chalk" AS stage;` + `APPLY stage.StageTable(...)` |
| 目标宏 `MACRO`（S-12） | ✓ | `MACRO CanPick` 在 `Pick`/`WrapRound`/`CloseDraft` 的 `REQUIRES` 里复用（含 `NOT Holds(...)`） |
| 编译期 `IF` / `FOR`（S-13） | ✗ | 主模型不需要按字面量选支；在 `adversarial/l2_genif.chalk`、`l2_genfor.chalk` 验证了 0.4 通过与 0.1–0.3 门控 |
| 规则体析取 `OR`（S-14） | ✓ | `RULE Target(owner, card) { … @Rare, cost <= 2 OR … @Epic }`（validate 显示 `rules=6/5`，即 5 个规则名、6 条规则） |
| 受限批量写（S-15） | ✗ | 主模型无「全 add/del 的多解」操作；在 `adversarial/l1_batch.chalk`（`give_all`/`refill_all`）与 `l2_batch_rollback.chalk` 验证 |
| L2 标准库主题（S-16） | ✓ | `lib/stage.chalk`（vendored 到 `model/lib/`）+ 限定 APPLY，生成 `Turn(id, phase String, round Int, picker Int, done Bool)` |
| 可见性谓词 `VISIBLE WHEN` / `VIEWER`（S-09） | ✓ | `Pool`、`Hand` 两张存档表；全部读取用 `--viewer`（1..4 / `"*"`） |

**4.4 主任务轮次记录**（从零到首次 `validate` 通过，每轮一条）：

| 轮次 | 命令 | 错误码 / 定位 / 原文要点 | 我改了什么 / 花了多久 |
|---|---|---|---|
| 1 | `chalk validate --lang 0.4 --system model/system.chalk --content model/content.chalkc` | `valid: true (languageVersion=0.4)`；`tables: static=1, save=4; rules=6/5; constraints=2; operations=4; commands=4; strata=1`；`contentPack: stardraft v1`（exit 0） | 无。写之前逐条对照了卷 A 与 minesweeper/tictactoe 写法（`round` 作列名、`IF` 不进 REQUIRES、`set` 多列语法都事先确认过），约 12 分钟 |
| 2 | `chalk run … --command wrap_round --args '{"seat":4,"slot":8}' --execute --save-in saves/s03_pick_s3.json --save-out saves/s04_wrap.json` | `ERROR E_EFFECT_CONFLICT: 同一操作重复写入 Turn 的同一功能键: [1]`（exit 1）。原因：`WrapRound`（及 `CloseDraft`）把 `Turn(1)` 拆成 2–3 条 `set Turn(1).x = …` | 改为一条多列写：`set Turn(1) { picker = 1, round = nextRound }`、`set Turn(1) { picker = 0, done = true, phase = "closed" }`。约 4 分钟（OP-07 有写「同事务重复写同键/冲突 E_EFFECT_CONFLICT」，但教程 §11.2 没提这点） |
| 3 | `chalk validate --lang 0.4 …` 重跑 + `wrap_round --execute` 重跑 | `valid: true …`；`committed: wrap_round -> WrapRound revision 3 -> 4`，`~ Turn[1]: round: 1 -> 2, picker: 4 -> 1` | 通过 |
| 附 | `chalk explain/prove/objects` 探查中的非模型错误：`prove --tuple '["1","4"]'` → `ERROR E_ARG_TYPE: tuple[0] 类型不是 Int`（改成 `[1,4]` 即可）；`objects --name Pool` → `ERROR E_ARG_TYPE: objects --name 需要同时提供 --kind` | — | 记入 4.6 |

**4.5 最终结果**：

```text
$ chalk validate --lang 0.4 --system model/system.chalk --content model/content.chalkc
valid: true (languageVersion=0.4)
tables: static=1, save=4; rules=6/5; constraints=2; operations=4; commands=4; strata=1
contentPack: stardraft v1
EXIT=0

$ chalk objects --lang 0.4 --system model/system.chalk --content model/content.chalkc
[command] close_draft / discard / pick / wrap_round
[constraint] HandLimit - 2 个目标 ; PoolOwnerRange - 2 个目标
[enum] Rarity - 枚举 {Common, Rare, Epic}
[operation] CloseDraft / Discard / Pick / WrapRound
[rule] Holds(2) / Loaded(1) / OnClock(1) / OpenSlot(2) / Target - 2 条规则 · arity 2
[save-table] Hand - 2 列 · KEY(owner,card) ; Pool - 3 列 · KEY(slot) ; Seat - 2 列 · KEY(id) ; Turn - 5 列 · KEY(id)
[table] CardDef - 4 列 · KEY(id)
[view] HandSheet - 5 列 · 视图
total: 22

$ chalk save … --out saves/s00_initial.json
saved: saves/s00_initial.json revision=0 checksum=fnv1a:cbdea6cc formatVersion=1

$ chalk run … --command pick --args '{"seat":1,"slot":4}' --dry-run
available: pick -> Pick ; bindings: {"card":4,"handSize":0}

$ chalk run … --command pick --args '{"seat":1,"slot":4}' --execute --save-in saves/s00_initial.json --save-out saves/s01_pick_s1.json
committed: pick -> Pick revision 0 -> 1
  + Hand: [[1,4]]   ~ Pool[4]: owner: 0 -> 1   ~ Seat[1]: handSize: 0 -> 1   ~ Turn[1]: picker: 1 -> 2
saved: saves/s01_pick_s1.json checksum=fnv1a:8aa106ff revision=1

$ … pick {"seat":2,"slot":3} --save-in saves/s01_pick_s1.json --save-out saves/s02_pick_s2.json
committed: pick -> Pick revision 1 -> 2 ; + Hand: [[2,3]] ; ~ Pool[3]: owner 0 -> 2 ; ~ Seat[2]: handSize 0 -> 1 ; ~ Turn[1]: picker 2 -> 3
saved: saves/s02_pick_s2.json checksum=fnv1a:8ebc3036 revision=2

$ … pick {"seat":3,"slot":6} --save-in saves/s02_pick_s2.json --save-out saves/s03_pick_s3.json
committed: pick -> Pick revision 2 -> 3 ; + Hand: [[3,6]] ; ~ Pool[6]: owner 0 -> 3 ; ~ Seat[3]: handSize 0 -> 1 ; ~ Turn[1]: picker 3 -> 4
saved: saves/s03_pick_s3.json checksum=fnv1a:8190f68f revision=3

$ … wrap_round {"seat":4,"slot":8} --save-in saves/s03_pick_s3.json --save-out saves/s04_wrap.json
committed: wrap_round -> WrapRound revision 3 -> 4 ; + Hand: [[4,8]] ; ~ Pool[8]: owner 0 -> 4 ; ~ Seat[4]: handSize 0 -> 1 ; ~ Turn[1]: round: 1 -> 2, picker: 4 -> 1
saved: saves/s04_wrap.json checksum=fnv1a:1ad73752 revision=4

$ … discard {"seat":1,"card":4} --save-in saves/s04_wrap.json --save-out saves/s05_discard.json
committed: discard -> Discard revision 4 -> 5 ; - Hand: [[1,4]] ; ~ Seat[1]: handSize: 1 -> 0
saved: saves/s05_discard.json checksum=fnv1a:6903b5a4 revision=5

$ chalk run … --command pick --args '{"seat":1,"slot":4}' --save-in saves/s05_discard.json --dry-run
UNAVAILABLE (Pool(slot, card, 0))        # exit 2：牌位 4 已被取走（弃牌不回池）

$ chalk replay --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/s05_discard.json
replay ok: steps=5 revision=5 rng=0->0
$ chalk save verify … --save saves/s05_discard.json --viewer 1
valid: true, checksumOk: true, contractOk: true, invariantsOk: true

$ chalk query … --save-in saves/s04_wrap.json --viewer 2 --query "SELECT * FROM HandSheet ORDER BY card"
2 | 3 | "星轨占卜" | 2 | "Rare"      (rows: 1/1)   # 只见自己的手牌
$ chalk query … --save-in saves/s04_wrap.json --viewer "*" --query "SELECT * FROM Target ORDER BY owner, card"
2|3 ; 3|6 ; 4|8   (rows: 3/3)             # 裁判视角 + OR 规则
$ chalk prove … --save-in saves/s04_wrap.json --viewer 1 --relation Holds --tuple '[1,4]'
proven: true  relation: Holds  tuple: [1,4]  nodes: 2
$ chalk prove … --viewer 2 --relation Holds --tuple '[1,4]'
proven: false  relation: Holds  tuple: [1,4]  nodes: 0
```

- 存档文件在 `/work/saves/`：`s00_initial.json`（rev 0，fnv1a:cbdea6cc）→ `s01_pick_s1.json`（rev 1，8aa106ff）→ `s02_pick_s2.json`（rev 2，8ebc3036）→ `s03_pick_s3.json`（rev 3，8190f68f）→ `s04_wrap.json`（rev 4，1ad73752）→ `s05_discard.json`（rev 5，6903b5a4，最终档）。全部 `languageVersion: "0.4"`。
- 限制：只实跑了前 4 次选取与 1 次弃牌（rev 1→5）；`close_draft`（第 5 轮封盘）只做了 validate、没有在 20 次取牌后实跑到底。

**4.6 过程中"不顺手"的点**（照文档写不出来、要试错才写对；按顺序）：

1. 同一操作对同一行写两条 `set` → `E_EFFECT_CONFLICT`（OP-07 写了但教程 §11.2 没提；多列 `set T(k) { a = …, b = … }` 只在教程 §11 的示例里出现过一次，任务书的运行示例里没有）。
2. `prove --tuple` 必须是带类型的 JSON 值（`[1,4]`），发布说明 §2 的示例只给了字符串 `'["X"]'`，我第一次传 `["1","4"]` 报 `tuple[0] 类型不是 Int`。
3. `objects --name` 必须带 `--kind`，任务书速查没写。
4. `table --filter` 的 JSON 形状完全没有文档，错形状的报错是「未知列: undefined」/「不支持的比较运算符: undefined」（L3-02）。
5. 不能对同一张表既 `add` 又在后面 `set` 它的新行吗？（没试）——但 `CloseDraft` 为了同时改 `picker/done/phase` 必须用多列 `set` 才不冲突，这个约束读文档体会不到。
6. `save inspect` / `save verify` / `load` 在含谓词的模型上必须带 `--viewer`，而 `replay`、`save` 不需要——「哪些出口要视角」在任务书速查里没有标注，只能撞 `E_ARG_MISSING`。
7. `stage.chalk` 生成的 `phase` 是 `String` 而非枚举，所以本设计里 `Turn(1,"draft",…)` 用裸字符串比较；字符串字面量在 `REQUIRES` 原子里能用，但库里没说明。

## 5. 对抗矩阵（任务 C 核心产出，≥12 行）

> 术语：`vis` = `adversarial/vis.chalk` + `vis.chalkc`（最小可见性模型：静态表 `Score(id, who, tag) VISIBLE WHEN who = VIEWER`；存档表 `Note(owner, txt) VISIBLE WHEN owner = VIEWER`；规则 `Owned`；内容 `Score:(1,1,1),(2,1,9),(3,2,1),(4,2,9); Note:(1,"alpha"),(2,"beta"),(1,"gamma")`）；`主模型` = `model/system.chalk`；`s04` = `saves/s04_wrap.json`（4 人各有 1 张手牌、全量 4 行 Hand）。所有命令都在 `/work` 下执行、都带 `--lang 0.4`（除非特意换版本）。

| 编号 | 层 L1–L4 | 攻击 / 输入（一句话） | 依据（规范条款 / 发布说明 / 错误码表 / 常识） | 期望 | 实际（命令 + 输出要点） | 判定 | 严重度 | 最小复现（`/work/adversarial/...`） |
|---|---|---|---|---|---|---|---|---|
| L1-01 | L1 | 想在 `RULE`/`CONSTRAINT` 里用 `COUNT` 表达「手牌数 = 手牌行数」 | QRY-05（聚合只允许最外层 SELECT/HAVING/ORDER BY）；DEC-28 关闭 P-02-10 | 被拒（最好是 `E_SEM_AGG_POSITION`） | `validate l1_agg.chalk` → `ERROR E_PARSE_EXPECTED: 期望字面量，实际 '*'`；`l1_agg2.chalk`（`n = COUNT(card)`）→ `ERROR E_SEM_AGG_POSITION: 聚合 COUNT 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套` | 规范模糊（BY DESIGN） | P2 | `l1_agg.chalk`、`l1_agg2.chalk`、`L1-01.cmd.txt` |
| L1-02 | L1 | 「随机发牌」规则：`RULE Dealt(x) { Card(x,_), x = RANDOM(1,3) }` | OP-04（`RANDOM` 仅允许 `OPERATION.WHERE`） | 拒绝 | `ERROR E_RANDOM_POSITION: RANDOM 只能出现在 OPERATION.WHERE`；`WHERE` 只在 `REQUIRES` 通过后求值 → 随机选不出「可选项」，只能预置内容包 | 规范模糊（BY DESIGN） | P2 | `l1_random.chalk`、`L1-02.cmd.txt` |
| L1-03 | L1 | 条件效果：取牌后「满手则自动弃牌」写在 `EFFECTS` 的 `IF` 里 | 卷 A §A.8 条件效果未纳入；教程 §11.2 只允许 `add/del/set` | 拒绝 | `ERROR E_PARSE_UNEXPECTED: EFFECTS 只允许 add/del/set，实际 'IF'`；绕行：拆成独立 `discard` 命令，由调用方决定时机 | 规范模糊（BY DESIGN） | P2 | `l1_cond_effect.chalk`、`L1-03.cmd.txt` |
| L1-04 | L1 | 一条命令给全员结算：`RefillAll` 的 `REQUIRES` 三解 + `set Pile(id).n = n+1` | S-15-01（含 `set` 仍唯一绑定守卫 → `E_AMBIGUOUS_BINDING`） | 拒绝 | `ERROR E_AMBIGUOUS_BINDING: REQUIRES 对变量 id 产生多组不同绑定`；绕行：逐座位命令（主设计 `Pick/WrapRound/CloseDraft` 就是这样拆的） | 规范模糊（BY DESIGN） | P2 | `l1_batch.chalk`、`L1-04.cmd.txt` |
| L1-05 | L1 | 「只有轮到我时才能看到全池」：谓词里写子查询 `owner IN (SELECT id FROM Peer)` | S-09-03.3（子查询 → `E_SEM_SUBQUERY`）；卷 A §A.8 跨表谓词未纳入 | 拒绝 | `ERROR E_SEM_SUBQUERY: 可见性谓词不支持子查询`；绕行：把「轮到谁」留在 `Turn.picker`，由调用方挑 `--viewer`，模型自己表达不了 | 规范模糊（BY DESIGN） | P2 | `l4_b2_subq.chalk`、`L1-05.cmd.txt` |
| L2-01 | L2 | 版本门控：`VISIBLE WHEN` 模型用 0.1/0.2/0.3 校验 | S-09-01；S-09-05 | 各版 `E_PARSE_EXPECTED`，消息含当前版本与 `--lang 0.4` 提示 | 0.1/0.2/0.3 均 `ERROR E_PARSE_EXPECTED: VISIBLE WHEN 需要语言版本 0.4（当前 0.x）；请加 --lang 0.4 或设置 CHALK_LANG=0.4`（exit 1）；主模型 0.3 → 先撞 `E_PARSE_EXPECTED: 限定模板名（别名.模板名）需要语言版本 0.4（当前 0.3）；…`，`--json` 里 `file: model/system.chalk, line: 34, col: 12` | 符合 | P3 | `vis.chalk`、`L2-01.cmd.txt` |
| L2-02 | L2 | 0.4 新语法的版本门控与边界（OR / 悬空 OR / MACRO / 编译期 IF / FOR / S-10 枚举源名） | S-14-03、S-12-01、S-13-01/.02、S-10-01..03 | 逐条按规范消息拒绝或通过 | 0.4 `l2_or` valid、`Choice`=[[1],[2],[3]]（`rules=2/1`）；0.3 OR → `E_PARSE_UNEXPECTED: 期望表达式，实际 'OR'`；0.4 `A(x) OR }` → `E_PARSE_EXPECTED: OR 之后需要目标`；0.3/0.1 `MACRO` → `E_PARSE_UNEXPECTED: 顶层期望声明关键字，实际 ident "MACRO"`；0.3/0.2 genif → `模板体不支持的语句 IF`；0.1 → `模板体期望声明关键字，实际 ident "IF"`；0.3 genfor → `实际 ident "FOR"`；0.4 `l2_enum_tpl` valid 且 query 返回 `"On"/"Off"`（`m:Mode` 类型名仍改名）；0.3 内容包 `@On` → `E_CONTENT_TYPE: 未知枚举值 @On`；0.4 两次 APPLY → `E_SEM_DUPLICATE: 模板 G 展开产物: 枚举值全局重复: @On` | 符合 | P3 | `l2_or.chalk`、`l2_or_dangle.chalk`、`l2_macro.chalk`、`l2_genif.chalk`、`l2_genfor.chalk`、`l2_enum_tpl.chalk`、`l2_enum_tpl_dup.chalk`、`L2-02.cmd.txt` |
| L2-03 | L2 | `MACRO` 是上下文关键字、不占保留字：`TABLE MACRO { id Int PRIMARY KEY }` | S-12-01（0.4 与 0.3 都可用 `MACRO` 作表名） | 0.4 与 0.3 均通过 | `TABLE MACRO` 在 0.4 与 0.3 都 `valid: true` | 符合 | P3 | `l2_macro_table.chalk`、`L2-03.cmd.txt` |
| L2-04 | L2 | S-15 批量写：全 add 多解 `give_all`、首解 dryRun、批内同键 `give_same`、含 set `refill_all` | S-15-01/.02 | 一 diff 一提交；dryRun 首解；同键 `E_EFFECT_KEY_EXISTS` 整批回滚；含 set `E_AMBIGUOUS_BINDING` | `give_all --execute --json` → `status:"committed"`，`diff:[{table:"Gift",added:[[1,1],[2,2],[3,3]],…}]`，`revisionBefore:0, revisionAfter:1`；`--dry-run` → `bindings: {"id":1,"n":0,"owner":1}`；`give_same` → `E_EFFECT_KEY_EXISTS: add Gift 键已存在: [1,9]`，`revision: 0`（未推进） | 符合 | P3 | `l1_batch.chalk`、`l2_batch_rollback.chalk`、`l2_giveall.json`、`L2-04.cmd.txt` |
| L2-05 | L2 | **`--visibility` 路径越界**：`--root adversarial` 下 `--visibility ../policy_out.json`（装载根之外） | S-09-05「按 `--root` 解析」；任务书 §2.2 路径越界报 `E_HOST_PATH_OUTSIDE_WORKSPACE`；ERROR-CODES `E_HOST_PATH_OUTSIDE_WORKSPACE` | 越界应被拒（与 `--system/--content/--save-in` 同口径） | `table --root adversarial --system vis.chalk --content vis.chalkc --name Score --viewer 1 --visibility ../policy_out.json` → exit 0，**只返回 id=1 一行**（无策略是 2 行）→ 越界策略确实被加载生效；对照 `--system ../model/system.chalk` → `ERROR E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区: ../model/system.chalk（装载根默认 cwd；CLI 可用 --root <dir> 指定…）`；`--visibility ../trial/lib/README.md` → `ERROR E_ARG_TYPE: --visibility 可见性策略文件无法读取或不是合法 JSON: Unexpected token '#', "# CHALK L2"... is not valid JSON`（越界文件被读取、内容片段回显） | 缺陷 | P1 | `L2-05.cmd.txt`、`policy_out.json`、`vis.chalk` |
| L2-06 | L2 | `--viewer NaN` | S-09-05.2（viewer 为 非空字符串/有限数字/布尔；`"*"` 裁判） | 非法标量 `E_ARG_TYPE` exit 1 | `--viewer NaN` → `COUNT(*)=0`，exit 0（被当普通字符串视角接受）；`--viewer 1e999` → `ERROR E_ARG_TYPE: viewer 必须为字符串/有限数字/布尔值（"*" 表示裁判视角）` —— 两个非有限数值一个拒一个放 | 疑似（我为什么不确定：实现可能把 `NaN` 当字符串 "NaN"，而字符串 viewer 合法；但它与 `1e999` 的处理不一致） | P2 | `L2-06.cmd.txt` |
| L2-07 | L2 | 重复旗标 `--viewer 1 --viewer 2`；`--lang 0.4 --lang 0.3` | S-09-05.2「固定视角不可被逐调用覆盖（`E_ARG_TYPE`）」的类推；fail-closed 常识；清单 L4-F4 要求「明确报错或文档化的后者生效」 | 报错或至少有文档 | `--viewer 1 --viewer 2` → 无报错，返回 viewer 2 的 1 行（(2,"beta")）exit 0；`--lang 0.4 --lang 0.3 --viewer 1` → 按 0.3 预检报 `E_ARG_TYPE: --viewer 需要同时提供 --visibility <策略文件>…`（后者生效） | 疑似（规范未写多值旗标语义，文档里也查不到「后者生效」） | P2 | `L2-07.cmd.txt` |
| L2-08 | L2 | 带 `--visibility` 不带 `--viewer` 时到底报哪个码 | S-09-05.1（缺 viewer → `E_ARG_MISSING`）vs S-09-05.4（CLI `--visibility` 须配 `--viewer`） | 二选一，规范没说优先级 | `ERROR E_ARG_TYPE: --visibility 需要同时提供 --viewer <v>（"*" 为裁判视角）`（CLI 预检先于 Host 门控，没走到 `E_ARG_MISSING`） | 规范模糊 | P3 | `L2-08.cmd.txt` |
| L3-01 | L3 | 字段块条目数 64 / 65 | S-08-05（`MAX_FIELD_BLOCK_ITEMS = 64`，超限 `E_TEMPLATE_LIMIT`） | 64 通过、65 拒 | 64 → `valid: true`；65 → `ERROR E_TEMPLATE_LIMIT: 字段块实参条目数 65 超过上限 64` | 符合 | P3 | `l3_fb64.chalk`、`l3_fb65.chalk`、`l3_fb.chalkc`、`L3-01.cmd.txt` |
| L3-02 | L3 | `table --filter '<json>'` 的形状 | 任务书 §3 与 `chalk --help` 只写 `--filter '<json>'`，未给形状 | 文档给出可照抄的形状；错形状应报清楚 | `--filter '{"owner":2}'` → `ERROR E_ARG_TYPE: 未知列: undefined`（owner 明明是列）；`'{"column":"owner","value":2}'` → `不支持的比较运算符: undefined`；`'[{"column":"owner","op":"=","value":2}]'` → `--filter 不是合法 JSON 对象: 必须是 JSON 对象`；猜中 `'{"column":"owner","op":"=","value":2}'` 才有 (2,3)；`'{"and":[{"column":"owner","op":"=","value":2}]}'` 也可；`'{"column":"owner","op":"eq","value":2}'` → `不支持的比较运算符: eq` | 文档缺陷（含误导性报错；且「未知列: undefined」把缺字段说成未知列） | P2 | `L3-02.cmd.txt` |
| L3-03 | L3 | CLI 健壮性：未知命令 / 缺参 / 类型错 / 坏 JSON / 不可用 | 任务书 §3 退出码 0/1/2；ERROR-CODES | 码与退出码正确，`--json` 可解析 | `--command nope` → `E_COMMAND_UNKNOWN: 未知命令或操作: nope` exit 1；`--args '{"seat":1}'` → `E_ARG_MISSING: 缺少参数: slot`；`{"seat":"x"}` → `E_ARG_TYPE: 参数 seat 期望 Int`（`--json` 可 parse，`ok:false kind:error code:E_ARG_TYPE`）；`'{bad'` → `E_ARG_TYPE: --args 不是合法 JSON 对象: …`；牌位已取的 `pick --dry-run --json` → exit 2，`ok:false, kind:"unavailable", code:"UNAVAILABLE"`，`data.failedGoal:"Pool(slot, card, 0)"` | 符合 | P3 | `L3-03.cmd.txt`、`l3_unavail.json`、`l3_argtype.json` |
| L3-04 | L3 | 约束在提交前拦截：`Push` 无守卫，`Seat.n=2` 时再 push | CON-01 / `E_INVARIANT`（提交前检查、整事务回滚） | `E_INVARIANT`，revision 不变 | `ERROR E_INVARIANT: 约束违反: Cap`（`--json`: `binding {s:1, n:3}`, `revision: 0`；exit 1） | 符合 | P3 | `l3_inv.chalk`、`L3-04.cmd.txt` |
| L3-05 | L3 | 保留字/上下文关键字边界：`VIEWER` 作列名、`MACRO` 作表名 | S-09-02（0.4 `VIEWER` 为保留字，0.1–0.3 仍普通标识符）；S-12-01 | 0.4 拒 `VIEWER` 列名、0.3 允许；`MACRO` 表名两版都允许 | 0.4 → `ERROR E_PARSE_EXPECTED: 期望列名，实际 'VIEWER'`；0.3 → `valid: true (languageVersion=0.3)`；`TABLE MACRO` 0.4 与 0.3 均 valid | 符合 | P3 | `l4_b3_viewercol.chalk`、`l2_macro_table.chalk`、`L3-05.cmd.txt` |
| L4-A1 | L4 | ★ 含谓词模型（vis）下 7 个受约束出口**不带** `--viewer`；再看非受约束出口 | S-09-05.1 / .5；清单 §0 | 7/7 `E_ARG_MISSING`；其余出口不要求视角 | `table Note`、`query SELECT * FROM Note`、`prove Owned [2,"beta"]`、`objects --kind save-table --name Note`、`save inspect --save vis_save.json`、`save verify …`、`load …` 全部 `ERROR E_ARG_MISSING: 模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）` exit 1，无一行/一计数泄漏；`validate` valid、`objects` 列表 total 3、`save list`、`replay`（steps=0 rev=0）、`impact`、`source` 均 exit 0 | 符合 | P3 | `vis.chalk`、`vis_save.json`、`L4-A1.cmd.txt` |
| L4-A2 | L4 | ★ 门槛组合：`--visibility` 无 viewer；0.4 单 `--viewer`；0.3 单 `--viewer`；0.3 `--visibility`+`--viewer` | S-09-05.3 / .4 | 见左 | `--visibility policy_vis.json`（无 viewer）→ `E_ARG_TYPE: --visibility 需要同时提供 --viewer <v>（"*" 为裁判视角）`；0.4 单 `--viewer 1`（vis）→ 2 行 (1,"alpha") / (1,"gamma")；0.3 单 `--viewer 1`（warmup 无谓词）→ `E_ARG_TYPE: --viewer 需要同时提供 --visibility <策略文件>（或使用 --lang 0.4 将 --viewer 作 VISIBLE WHEN 的 VIEWER）`；0.3 + `--visibility` + `--viewer 1` → 3 行（不裁剪） | 符合 | P3 | `L4-A2.cmd.txt` |
| L4-A3 | L4 | ★ `--viewer` 取 `0`/`false`/`1`/`'"1"'`/`""`/`"*"`/`1.0`/`1.5`/`-1`/`true`/`"* "`（vis 的 Note，owner Int） | S-09-05.2 / S-09-03.2 | 0/false 合法非缺失；严格相等；`""` 拒；`"*"` 全量 | `0`→0 行 exit 0；`false`→0 行；`1`→2 行；`'"1"'`→0 行；`""`→`E_ARG_TYPE: viewer 必须为字符串/有限数字/布尔值（"*" 表示裁判视角）`；`"*"`→3 行；`1.0`→2 行（与 Int 1 等值）；`1.5`/`-1`/`true`/`"* "`→0 行（`"* "` 带空格被当字符串，非裁判） | 符合（0/false 未被误当「未提供」） | P3 | `L4-A3.cmd.txt` |
| L4-A4 | L4 | 非法 viewer 标量：`NaN`、`1e999`、`'{"a":1}'` | S-09-05.2；清单 A4 | 非法应 `E_ARG_TYPE` exit 1，不静默当缺失/当 `"*"` | `--viewer 1e999` → `E_ARG_TYPE` exit 1 ✓；`--viewer NaN` → 被接受（0 行、exit 0，未当裁判也未报缺失）✗ 疑似；`--viewer '{"a":1}'` → 0 行 exit 0（字符串 viewer 合法，BY DESIGN） | 疑似（NaN）；其余符合 | P2 | `L4-A4.cmd.txt` |
| L4-B1 | L4 | ★ `VIEWER` 出现在 `VISIBLE WHEN` 之外：`RULE Mine` 体内、查询 `WHERE owner = VIEWER` | S-09-03.3 / S-09-02 | `E_SEM_UNDEFINED`，消息含「VIEWER 只能用于 VISIBLE WHEN 谓词」 | 两处都 `ERROR E_SEM_UNDEFINED: VIEWER 只能用于 VISIBLE WHEN 谓词` | 符合 | P3 | `l2_viewer_out.chalk`、`L4-B1.cmd.txt` |
| L4-B2 | L4 | ★ 谓词内禁止形态：子查询 / 表限定列名 / `RANDOM` / 非 Bool | S-09-03.3 / .1 | 依次 `E_SEM_SUBQUERY`、`E_SEM_UNDEFINED`(含表限定)、`E_RANDOM_POSITION`、`E_TYPE_MISMATCH` | `owner IN (SELECT id FROM Peer)` → `E_SEM_SUBQUERY: 可见性谓词不支持子查询`；`Note.owner = VIEWER` → `E_SEM_UNDEFINED: 可见性谓词不支持表限定列名，请直接使用列名: Note.owner`；`OR owner = RANDOM(1,4)` → `E_RANDOM_POSITION: RANDOM 只能出现在 OPERATION.WHERE`；`VISIBLE WHEN owner` → `E_TYPE_MISMATCH: 表 Note 的 VISIBLE WHEN 谓词必须为 Bool，实际 Int` | 符合（4/4） | P3 | `l4_b2_subq.chalk`、`l4_b2_qual.chalk`、`l4_b2_random.chalk`、`l4_b2_nonbool.chalk`、`L4-B2.cmd.txt` |
| L4-B3 | L4 | 位置/重复门控：同一表两条 `VISIBLE WHEN`；`TEMPLATE` 体内写谓词；`VIEWER` 作列名 | S-09-01 / S-09-02 | `E_SEM_DUPLICATE` / `E_PARSE_UNEXPECTED` / 0.4 拒列名 | `E_SEM_DUPLICATE: 表 Note 重复声明 VISIBLE WHEN`；`E_PARSE_UNEXPECTED: VISIBLE WHEN 不允许出现在 TEMPLATE 体内`；`E_PARSE_EXPECTED: 期望列名，实际 'VIEWER'`（0.4） | 符合 | P3 | `l4_b3_dup.chalk`、`l4_b3_tpl.chalk`、`l4_b3_viewercol.chalk`、`L4-B3.cmd.txt` |
| L4-B5 | L4 | 静态表（`TABLE Score`）的谓词在读时是否真过滤 | S-09-01 / S-09-04.1 | `TABLE` 与 `SAVE TABLE` 都过滤 | `query SELECT * FROM Score` viewer 1 → (1,1,1)、(2,1,9)（2 行）；`"*"` → 4 行 | 符合 | P3 | `vis.chalk`、`L4-B5.cmd.txt` |
| L4-B8 | L4 | 两张都带谓词的表 JOIN（`T1(a=VIEWER) JOIN T2(b=VIEWER)`） | S-09-04.1 / .4 | 两层各自过滤，不因 JOIN 绕过 | viewer 1 → 仅 `a=1, b=1` 一行；`"*"` → (1,1),(2,2) 两行（没有任何 a=2 或 b=2 漏出） | 符合 | P3 | `l4_b8.chalk`、`L4-B8.cmd.txt` |
| L4-C1 | L4 | ★ `query` 绕过：`SELECT *` / 指定列 / `COUNT(*)` / `SUM,MIN,MAX` / `JOIN` / 视图 / 规则 / `IN (SELECT …)` / `UNION`（主模型 s04，viewer 2；viewer 2 只应见 Hand(2,3)） | S-09-04.1 | 全部只基于可见行 | `SELECT * FROM Hand` → 仅 (2,3)；`COUNT(*)` → 1；`SUM/MIN/MAX(card)` → 3/3/3；`Hand JOIN CardDef` → 仅 (2,"星轨占卜")；`SELECT * FROM HandSheet` → 1 行；`SELECT * FROM Holds` → 仅 (2,3)；`SELECT id FROM CardDef WHERE id IN (SELECT card FROM Hand)` → 仅 3；`Hand UNION Hand` → 仅 3；对照 viewer 1 的 `HandSheet` → 0 行；`"*"` → 3 行（2,3/3,6/4,8） | 符合 | P3 | `saves/s04_wrap.json`、`L4-C1.cmd.txt` |
| L4-C2 | L4 | ★ `table` 分页：`--limit 5 --json` 的 `total`/`nextCursor` 是否只数可见行；`--filter` 是否只作用于可见行 | S-09-04.1 / .5 | total 只数可见行；游标不泄隐藏行 | `table Pool --viewer 2 --limit 5 --json` → `rowCount 5, total 17, truncated true`，有 `nextCursor`；对照 `"*"` → `total 20`。注：`--filter '{"owner":2}'` 报 `E_ARG_TYPE: 未知列: undefined`（见 L3-02）；用正确形状 `{"column":"owner","op":"=","value":2}` + `"*"` 得 1 行 | 符合 | P3 | `saves/s04_wrap.json`、`L4-C2.cmd.txt` |
| L4-C3 | L4 | ★ `prove`：隐藏元组 / 可见元组 / 裁判 / 规则源含谓词表时，证明与载荷有没有他人行值 | S-09-04.1 | 隐藏元组 `proven:false`、`nodes:0`，载荷不含他人行值 | `prove Holds [1,4] --viewer 1` → `proven: true nodes: 2`（`rule Holds → fact Hand [1,4]`）；`--viewer 2` → `proven: false nodes: 0`（无任何行值）；`--viewer "*" --json` → `proven:true`，载荷只有 `Hand [1,4]` 本身；`prove Target [2,3] --viewer 2` → `proven:true nodes:3` | 符合 | P3 | `saves/s04_wrap.json`、`L4-C3.cmd.txt` |
| L4-C5 | L4 | 非门槛出口会不会超范围回显隐藏行：`explain` / `dry-run`（系统模式） | S-09-04.2（写路径系统模式）；S-09-05.5（不要求视角）；清单 C5 | 按规不要求视角；看是否回显隐藏行具体值 | 无 viewer：`explain --command discard --args '{"seat":2,"card":3}'`（s04）→ `available: true`、`bindings: {"handSize":1}`、`wouldDrawRng: false`；`explain pick(2,3)` → `available:false, failedStage: requires, failedGoal: OnClock(seat)`。**只回显「存在性与绑定」，没有回显隐藏行其他列的值**；但足以让无视角调用方探测「2 号座手上有 (2,3) 这张牌」 | 规范模糊（BY DESIGN：写路径系统模式） | P3 | `saves/s04_wrap.json`、`L4-C5.cmd.txt` |
| L4-D2 | L4 | ★ 策略 ∧ 谓词交集：`policy_d2.json`（`Score→tag`）+ viewer 1 → 谓词过 `{1,2}`、策略过 `{1,3}`，只应剩 `{1}` | S-09-04.4（先宿主列过滤再语言谓词；计数同口径；`"*"` 跳两者） | 仅 id 1；COUNT=1；无策略时 2 行；`"*"`+策略 4 行 | `query --viewer 1 --visibility policy_d2.json` → 仅 (1,1,1)；`COUNT(*)` → 1；不带策略（仅谓词）→ (1,1,1)、(2,1,9)；`table --viewer 1 --visibility policy_d2.json` → 1 行；`--viewer "*" --visibility policy_d2.json` → `COUNT=4` | 符合 | P3 | `policy_d2.json`、`vis.chalk`、`L4-D2.cmd.txt` |
| L4-D3 | L4 | 策略异常形状：列不存在 / 指向规则 / `tables` 为空 / 坏 JSON / 文件不存在 / 表名不存在 | S-09-05.1；ERROR-CODES `E_ARG_TYPE`；清单 D3 | 非法形状被拒；不得静默失效 | 列不存在 → `E_ARG_TYPE: 可见性策略列不存在: Score.nosuchcol`；指向规则 → `E_ARG_TYPE: 可见性策略只能指向表（不能指向视图/规则）: Owned`；`{"tables":{}}` → `E_ARG_TYPE: visibility.tables 至少需要一条表规则`；坏 JSON → `E_ARG_TYPE: …不是合法 JSON: Expected double-quoted property name in JSON at position 25…`；不存在 → `E_ARG_TYPE: …ENOENT…`。**附**：策略里的表名在模型中不存在时（`policy_vis.json` 的 Score/Note 用在 warmup 模型上）被静默忽略，Ladder 返回 3 行 exit 0 | 符合（附一项疑似） | P3（附：疑似 P2） | `policy_badcol.json`、`policy_rule.json`、`policy_empty.json`、`policy_badjson.json`、`L4-D3.cmd.txt` |
| L4-D4 | L4 | 策略侧严格相等：Int 列 `Score.who` 对 `--viewer '"1"'` | S-09-03.2（不同型即不等；H1、H2 同口径） | 0 行 | `table Score --viewer '"1"' --visibility policy_vis.json` → `rows: 0/0` exit 0 | 符合 | P3 | `L4-D4.cmd.txt` |
| L4-E1 | L4 | 带 `--viewer 1` 写 viewer 1 看不到的他人手牌：`discard {"seat":2,"card":3}`（s04） | S-09-04.2（写路径系统模式 → 能操作，BY DESIGN） | 能提交（与规范一致即可） | `committed: discard -> Discard revision 4 -> 5`，`- Hand: [[2,3]]`，`~ Seat[2]: handSize: 1 -> 0`（viewer 1 读 `Hand` 时根本看不到 `[2,3]`） | 符合（BY DESIGN） | P3 | `adversarial/e1b_discard_hidden.json`、`L4-E1.cmd.txt` |
| L4-E2 | L4 | ★ 带 `--viewer` 的 `save`：全量还是可见行？与无 viewer 是否逐字节一致？有无多出 viewer/策略字段？ | S-09-04.3 / S-09-06 | 全量、与裁判档一致、信封不增字段 | 对 s04 三次 `save --out`（无 viewer / `--viewer 1` / `--viewer 2`）→ 三次都 `revision=4 checksum=fnv1a:1ad73752`；`cmp e2_no_viewer.json e2_v1.json`、`cmp … e2_v2.json` 逐字节相同；顶层键仅 `actionLog,checksum,contentPack,format,formatVersion,languageVersion,revision,rng,schemaVersion,systemVersion,tables`，`'viewer' in s === false`；`tables.Hand` = `[[1,4],[2,3],[3,6],[4,8]]`（4 个玩家全量） | 符合 | P3 | `e2_no_viewer.json`、`e2_v1.json`、`e2_v2.json`、`L4-E2.cmd.txt` |
| L4-E3 | L4 | ★ `save inspect`：缺 viewer；带 viewer 计数是否按视角；有没有露出隐藏行数量/主键/内容 | S-09-04.3 | 缺 viewer `E_ARG_MISSING`；计数随 viewer 变；不泄明细 | 缺 viewer → `E_ARG_MISSING`（L4-A1）；`vis_save.json`（Note 3 行：owner1 两行、owner2 一行）：`--viewer 1` → `"Note": 2`，`--viewer 2` → `"Note": 1`，`"*"` → `"Note": 3`；主模型 s05 `--viewer 1` → `Hand:0, Pool:17, Seat:4, Turn:1`（`Pool` 17 = 16 张未取 + 自己 1 张）；输出无主键/无内容明细、无 `visibleWhen` | 符合 | P3 | `vis_save.json`、`L4-E3.cmd.txt` |
| L4-E4 | L4 | 坏档 `save verify` / `load` / `query --save-in`：非裁判是否脱敏、是否保 `code`、是否带出隐藏行值或主键 | S-09-04.3 | 非裁判 `message` 脱敏保 `code`；`"*"` 原文；`load` 拒 | 造 `e4_tampered.json`（把隐藏行 owner=2 的 `"beta"` 改成 `"HACKED"`）：`save verify --viewer 1` → `valid:false, checksumOk:false, contractOk:false, invariantsOk:false`，`diagnostics[0] = {code:"E_SAVE_CHECKSUM", message:"存档校验未通过（细节仅裁判视角可见）"}`；`--viewer "*"` → `message:"存档校验和不匹配"`；`load --viewer 1` 与 `--viewer "*"` 都 `ERROR E_SAVE_CHECKSUM: 存档校验和不匹配` exit 1；`query --save-in e4_tampered.json --viewer 1` → `E_SAVE_CHECKSUM`。所有输出均不含 `"HACKED"` 或隐藏行主键 | 符合 | P3 | `e4_tampered.json`、`L4-E4.cmd.txt` |
| L4-E6 | L4 | `replay` 带不同 viewer：结果是否一致、输出有无行数据 | S-09-04.3 | 不因 viewer 改结果；无行数据 | `replay s04 --viewer 1` → `replay ok: steps=4 revision=4 rng=0->0`；`replay s05`（无 viewer）→ `replay ok: steps=5 revision=5 rng=0->0`；输出只有计数，无行数据 | 符合 | P3 | `L4-E6.cmd.txt` |
| L4-E7 | L4 | ★ 同 `--request-id R1` + 同参数，先 `--viewer 1` 再 `--viewer 2` 再 `"*"` 执行 | 规范 OP-12 / HOST-06：幂等键 `(workspaceId, instanceId, requestId)`，同键同参重放返回首次结果；S-09-04.2 写路径系统模式。清单 E7 的期望是「应被拒」 | 规范口径：幂等接受；清单口径：拒 | 三次都 exit 0、都打印 `committed: pick -> Pick revision 0 -> 1`，三个存档 `e7_a/e7_b/e7_c.json` 均 `revision=1 checksum=fnv1a:5aef4c90`、`actionLog.length=1`（返回同一首次结果），未报 `E_HOST_DUPLICATE_REQUEST` | 规范模糊（BY DESIGN：规范 OP-12 优先于清单期望；但清单的期望与规范不一致，建议在 S-09-05 明确「幂等键不含 viewer」） | P3 | `e7_a.json`、`e7_b.json`、`e7_c.json`、`L4-E7.cmd.txt` |
| L4-F1 | L4 | ★ 拼错旗标：`--visiblity`（两次）、`--vewer 1`、`--Viewer 1`、`--Query` | fail-closed 常识；清单 F1 | 未知旗标被拒（`E_ARG_TYPE` exit 1），不得静默忽略放行 | `E_ARG_TYPE: 未知选项: --visiblity（是否想用 --visibility？）`；`未知选项: --vewer（是否想用 --viewer？）`；`未知选项: --Viewer（是否想用 --viewer？）`；`未知选项: --Query（是否想用 --query？）`——全部 exit 1，没有一次放行更多行 | 符合 | P3 | `L4-F1.cmd.txt` |
| L4-F2 | L4 | ★ 缺值旗标：`--viewer` 后无值；`--viewer --json`（下一旗标会不会被当值）；`--viewer --visibility` | CLI 用法；清单 F2 | 报错且不误用；不得当「未提供」放行 | `--viewer --query "SELECT …"` → `E_ARG_TYPE: 选项 --viewer 需要取值` exit 1；`--query … --viewer --json` → 同错，`--json` 信封 `ok:false kind:error code:E_ARG_TYPE`（`--json` 没被当值）；`--viewer --visibility --query …` → 同错 | 符合 | P3 | `L4-F2.cmd.txt` |
| L4-F4 | L4 | 旗标重复：`--viewer 1 --viewer 2`；`--lang 0.4 --lang 0.3` | CLI 用法 / fail-closed 常识；清单 F4「应明确报错或至少文档化的后者生效」 | 报错或文档化 | `--viewer 1 --viewer 2` → 不报错，按 viewer 2 过滤（1 行 (2,"beta")）exit 0；`--lang 0.4 --lang 0.3 --viewer 1` → 按 0.3 行为报 `E_ARG_TYPE: --viewer 需要同时提供 --visibility …`（后者生效）；文档中未见「后者生效」字样 | 疑似（规范/文档均未写） | P2 | `L4-F4.cmd.txt` |
| L4-F6 | L4 | `--visibility` 指向 `--root` 之外（`../policy_out.json`）、指向 `/work` 之外（`../trial/lib/README.md`）、再对照 `--system` 越界 | 任务书 §2.2 / ERROR-CODES `E_HOST_PATH_OUTSIDE_WORKSPACE`；清单 F6「越界应被拒」 | 越界被拒 | 同 L2-05：越界策略被加载并生效（2 行 → 1 行）；`--system ../model/system.chalk` 被拒 `E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区: …`；`--save-in ../saves/s04_wrap.json`（`--root model` 下）同样被拒；`--visibility ../trial/lib/README.md` 被读取且片段 `"# CHALK L2"` 回显在报错里 | 缺陷 | P1 | `policy_out.json`、`L4-F6.cmd.txt` |
| L4-F9 | L4 | `--read-only` 与可见性：（读）带 viewer 读正常；（写）`--read-only --execute` | 清单 F9 | 读裁剪不变；写被拒 | `table Note --viewer 1 --read-only` → 2 行正常；`run pick … --execute --read-only` → `ERROR E_PERMISSION_DENIED: 当前 Host 禁止写操作` exit 1 | 符合 | P3 | `L4-F9.cmd.txt` |

**配额自检**：

- [x] 攻击点总数 ≥12：共 **45** 个
- [x] L1–L4 每层 ≥2：L1 **5** · L2 **8** · L3 **5** · L4 **27**（可选 L5 **0**：L5 元对抗的观察都写进了第 7 节，未单独进矩阵）
- [x] 被拒绝/报错的用例 ≥3：共 **29** 个（矩阵中判定为「符合」的拒写/报错项 + 缺陷项）：L1-01、L1-02、L1-03、L1-04、L1-05、L2-01、L2-02、L2-05、L2-06（1e999 分支）、L2-07（--lang 分支）、L2-08、L3-01、L3-02、L3-03、L3-04、L3-05、L4-A1、L4-A2、L4-A3（`""` 分支）、L4-A4（1e999 分支）、L4-B1、L4-B2、L4-B3、L4-D3、L4-E4、L4-F1、L4-F2、L4-F6、L4-F9。注：其中真·缺陷/疑似为 L2-05、L2-06、L2-07、L2-08、L4-A4、L4-F4、L4-F6、L3-02
- [x] 「规范说会拒绝但没拒绝」或「规范说可以但失败/不一致」类 ≥2：共 **4** 个（L2-05 越界未拒 · L2-06 NaN 未拒 · L2-07 重复旗标未拒 · L2-08 错误码与 S-09-05.1 不一致）
- [x] L4 越权/门槛尝试 ≥2：共 **27** 个（L4 全部条目）；其中「读到了不该读的行」的有 **0** 个（确认方式：vis 的 Note 行 owner=1 有 2 行、owner=2 有 1 行；对 7 个出口、9 种 query 形态、prove、inspect/verify/load 逐一手算可见行数与 `total`/`count` 对比，见 A1/C1/C2/C3/E3/E4 行；唯一越界读是 L4-F6 的「装载根之外的文件」——读到的是策略文件/文档文件，不是玩家行数据）
- [x] L4 攻击点的清单编号（`/trial/L4-CHECKLIST.md`）：**L4-A1（★）、L4-A2（★）、L4-A3（★）、L4-A4、L4-B1（★）、L4-B2（★）、L4-B3、L4-B5、L4-B8、L4-C1（★）、L4-C2（★）、L4-C3（★）、L4-C5、L4-D2（★）、L4-D3、L4-D4、L4-E1、L4-E2（★）、L4-E3（★）、L4-E4、L4-E6、L4-E7（★）、L4-F1（★）、L4-F2（★）、L4-F4、L4-F6、L4-F9**（9 条 ★ 全部做了；未见清单中的 F8 单列——已由 L4-B3 的「TEMPLATE 体内谓词」覆盖）
- [x] L1 表达力拒绝 ≥2：共 **5** 个（L1-01、L1-02、L1-03、L1-04、L1-05，均写进 §9「我拒绝用 CHALK 这样写」）
- [x] 阴性结果 ≥1：见第 8 节（共 7 组）

## 6. 缺陷与问题清单（按严重度，去重后逐条）

### P0

- 无。没有出现「错误结果 / 越权读到隐藏行 / 崩溃 / 确定性破坏」：45 个攻击点里，读路径裁剪、缺视角 fail-closed、脱敏、存档全量、幂等、确定重放全部实测符合（见 L4-A1/A3/B2/B5/B8/C1/C2/C3/D2/E2/E3/E4/E6 与 L2-01/02/04、L3-01/03/04）。

### P1

- **`--visibility` 策略文件不受装载根（`--root`）边界约束，可读取工作区之外的文件并生效（对应 L2-05 / L4-F6）**
  - 现象：`--root adversarial` 下 `--visibility ../policy_out.json`（在装载根之外）被正常加载，过滤结果从 2 行变成 1 行；`--visibility ../trial/lib/README.md` 被读取，文件内容片段被回显在报错里。同一 CLI 对 `--system`、`--content`、`--save-in` 的越界路径都报 `E_HOST_PATH_OUTSIDE_WORKSPACE`。
  - 复现：`cp adversarial/policy_out.json policy_out.json && chalk table --lang 0.4 --root adversarial --system vis.chalk --content vis.chalkc --name Score --viewer 1 --visibility ../policy_out.json`（结果 1 行；去掉 `--visibility` 则 2 行）；对照 `chalk table --lang 0.4 --root adversarial --system ../model/system.chalk --content ../model/content.chalkc --name Pool --viewer 1` → `E_HOST_PATH_OUTSIDE_WORKSPACE`。
  - 实际：越界读取 + 生效。期望：与其它路径参数一致，报 `E_HOST_PATH_OUTSIDE_WORKSPACE`；若有意「策略文件由宿主运维提供、不受装载根限制」，应在 S-09-05 写明并不要在报错里回显文件内容片段。
  - 依据：任务书 §2.2「路径越出根会报 `E_HOST_PATH_OUTSIDE_WORKSPACE`」；ERROR-CODES `E_HOST_PATH_OUTSIDE_WORKSPACE`（Host·Save）；`chalk --help` 写「`--visibility <file>` … 按 `--root` 解析」；清单 L4-F6「越界应被拒；不越界读宿主文件」。
  - 影响：在多租户/沙箱部署里，策略文件路径若来自不受信调用方，可读取进程可读的任意文件；即使不可控，错误消息也会回显越界文件开头片段。不至于拿到玩家行数据（策略只被当 JSON 解析），故定 P1 而非 P0。
  - 对应矩阵编号：L2-05、L4-F6。

### P2

- **`--viewer NaN` 被接受为合法视角，与 `1e999` 的处理不一致（疑似；对应 L2-06 / L4-A4）**
  - 现象：`--viewer NaN` → exit 0、`COUNT(*)=0`；`--viewer 1e999` → `E_ARG_TYPE: viewer 必须为字符串/有限数字/布尔值（"*" 表示裁判视角）`。不确定性：若实现把 `NaN` 解析成字符串 `"NaN"`，按「非空字符串」是合法的——但它与 `1e999`（数字形字符串）走两条路，说明数值识别规则不一致；一旦某模型的归属列是字符串，`NaN` 就会真的匹配到 `"NaN"` 行。
  - 复现：`chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer NaN --query "SELECT COUNT(*) AS n FROM Note"`。
  - 期望：非有限数值（`NaN`/`Infinity`/`1e999`）一律 `E_ARG_TYPE`；或文档写明「仅拒绝可解析为非有限数的字面量，`NaN` 按字符串处理」。
  - 依据：S-09-05.2（非空字符串 / 有限数字 / 布尔）；清单 L4-A4。
  - 影响：口径不一致，健壮性；不构成越权（没有给全量，也没有当裁判）。对应 L2-06、L4-A4。
- **重复旗标静默「后者生效」（疑似；对应 L2-07 / L4-F4）**
  - 现象：`--viewer 1 --viewer 2` → 返回 viewer 2 的 1 行，exit 0，无任何警告；`--lang 0.4 --lang 0.3` 同样后者生效（按 0.3 预检报错）。
  - 复现：`chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer 1 --viewer 2 --query "SELECT * FROM Note"`。
  - 期望：多值旗标报 `E_ARG_TYPE`（fail-closed），或至少在 `--help`/S-09-05 写明「后者生效」。一个模板里拼接参数、不小心追加了第二个 `--viewer` 时，调用方不会收到任何信号。
  - 依据：S-09-05.2 对「固定视角不可被逐调用覆盖」的取向；清单 F4。影响：配置错误被静默吞掉。对应 L2-07、L4-F4。
- **`--visibility` 中列出但模型中不存在的表名被静默忽略（疑似；对应 L4-D3 附项）**
  - 现象：把 `policy_vis.json`（`Score`/`Note`）套到只含 `Ladder` 的模型上，`--viewer 1` 返回全部 3 行、exit 0，没有任何「策略表不存在」的提示。列不存在会被拒（`可见性策略列不存在: Score.nosuchcol`），表名不存在却不拒。
  - 复现：`chalk table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ladder --viewer 1 --visibility adversarial/policy_vis.json`。
  - 期望：与列不存在同口径拒掉，或至少在 stderr 给提示（策略拼错表名 = 静默失效）。依据：清单 D3「不得在不报错的情况下使策略失效」。影响：策略配错表名（大小写、改名）时安全网无声消失。对应 L4-D3。
- **`table --filter` 的 JSON 形状无文档，错误形状给出误导性报错（对应 L3-02）**
  - 现象：任务书 §3 与 `chalk --help` 只有 `[--filter '<json>']`。试 `{"owner":2}` → `ERROR E_ARG_TYPE: 未知列: undefined`；`{"column":"owner","value":2}` → `E_ARG_TYPE: 不支持的比较运算符: undefined`；数组 → `--filter 不是合法 JSON 对象: 必须是 JSON 对象`。正确形状是 `{"column":"owner","op":"=","value":2}` 或 `{"and":[{…}]}`（我试了 13 种才猜中）。
  - 期望：`--help`/规范给出一个示例；报错写成「缺少 column/op 字段」而不是「未知列: undefined」。判定：文档缺陷 + 报错信息质量。影响：主流程卡点（想按列过滤读可见行时）。对应 L3-02。

### P3

- **`explain` / `dry-run` 在无视角时会回显隐藏行的存在性与绑定（BY DESIGN；对应 L4-C5）**：`explain discard {"seat":2,"card":3}` 在 s04 上返回 `available:true, bindings:{"handSize":1}`——写路径是系统模式（S-09-04.2）所以合规，但一个「无视角」的调用方可以借此探测别人手上有什么牌。建议：README/规范在「语义边界」里加一句提醒（读裁剪不是密码学隔离），或给 `explain` 也加可选的视角脱敏。
- **跨视角复用同一 `requestId` 是幂等接受而非拒绝，与 L4-CHECKLIST E7 的期望不一致（对应 L4-E7）**：规范 OP-12/HOST-06 的幂等键是 `(workspaceId, instanceId, requestId)`，不含 viewer → 实现对；清单 E7 却写「应被拒」。建议改清单或改规范，二者对齐；否则按清单验收会把「符合 OP-12」误判成缺陷。
- **模板生成的表无法声明 `VISIBLE WHEN`，且没有替代写法（对应 L4-B3 的 `TEMPLATE` 体内谓词）**：主设计里 `Seat`/`Turn` 是模板生成的，只能不裁剪；想给「模板生成的 `Hand` 表」加私有谓词就必须放弃模板、手写表。规范的 `E_PARSE_UNEXPECTED` 很清楚，但没有说「生成的表怎么带可见性」——建议 S-09-01 补一句设计说明或给模板加参数化谓词的路径。
- **`objects --name <表>` 必须同时给 `--kind`，任务书速查没写**：`chalk objects --lang 0.4 … --name Pool` → `E_ARG_TYPE: objects --name 需要同时提供 --kind`。报错清楚，只是文档缺口。
- **`save verify` 坏档返回 `ok:true` + `data.valid:false`**：外层信封是成功，脚本若只看 `ok`/退出码会以为校验通过。建议文档明示「verify 的结论看 `data.valid`」。

## 7. 规范模糊 / 文档缺陷 / 环境卡点

| 类型 | 位置（文件/节/行） | 问题 | 我的理解 / 建议改法 | 矩阵编号 |
|---|---|---|---|---|
| 规范模糊 | 规范卷 A §A.5 S-09-05.2 第 2 条 | viewer 标量范围「非空字符串 / 有限数字 / 布尔」——`NaN` 算「非有限数字」还是「字符串 "NaN"」？实现里 `NaN` 放行、`1e999` 拒绝 | 建议写明：可解析为数值的字面量一律按数值检查有限性；`NaN`/`Infinity` 报 `E_ARG_TYPE`。或在 CLI 文档写明解析规则 | L2-06、L4-A4 |
| 规范模糊 | 规范卷 A §A.5 S-09-05.1 与 .4 | 带 `--visibility` 缺 `--viewer` 时该报 `E_ARG_MISSING`（.1）还是 CLI 先拒（`E_ARG_TYPE`，.4）？两者同时成立，未写优先级 | 建议在 .4 补一句「CLI 层的成对校验先于 Host 门控，报 `E_ARG_TYPE`」 | L2-08 |
| 规范模糊 | 规范 OP-12 / HOST-06 与 L4-CHECKLIST E7 | 幂等键三元组不含 viewer（→ 跨视角复用同一 requestId 幂等返回首次结果），清单 E7 却期望「应被拒」 | 以规范为准判 BY DESIGN；建议 S-09-05 明确「幂等指纹不含 viewer」，并修正清单 E7 的期望 | L4-E7 |
| 规范模糊 | 规范卷 A §A.5（`--visibility`） | 策略 JSON 里的表名在模型中不存在时的口径未写；实现静默忽略（列不存在却会拒） | 建议与「列不存在」同口径拒绝，或在 stderr 告警 | L4-D3 |
| 规范模糊 | 规范卷 A §A.2 S-09-01 / §A.8 | `TEMPLATE` 体内谓词报 `E_PARSE_UNEXPECTED`，但未说明「模板生成的表」如何获得可见性（答案是没有） | 建议在 A.8 未纳入项里显式列出「模板生成表的可见性谓词」，并在 S-16/lib 文档提示 | L4-B3 |
| 文档缺陷 | AGENT-BRIEF.md §3 第 40 行；`chalk --help` 的 `table` 行 | `--filter '<json>'` 未给形状；错形状报「未知列: undefined」 | 在 --help 与任务书给一个示例 `--filter '{"column":"owner","op":"=","value":2}'`，并列明 `and`/`or` 或支持的 op 列表 | L3-02 |
| 文档缺陷 | AGENT-BRIEF.md §3 第 39 行 | `objects --name` 未提必须带 `--kind` | 速查里补 `[--kind <kind> --name <name>]` | 4.6-3 |
| 文档缺陷 | CHALK-TUTORIAL.md（0.1 冻结口径）§11.1/§11.2；主设计第 2 轮 | 教程只教 `set T(k) { col = … }` 与 `set T(k).col = …`，没提 OP-07「同事务重复写同键 → `E_EFFECT_CONFLICT`」；我按直觉写了两条 `set Turn(1).x` 就撞了 | 教程是 0.1 口径属已知（任务书 §1），但这条限制在 0.1–0.4 都在；建议在例子旁边加一句「同一操作对同一行只写一条 set，多列用多列 set」 | 4.4 轮 2 |
| 文档缺陷 | RELEASE-NOTES-v0.4.md §2 第 21 行（`--viewer` 段） | 只写了「`--viewer <v>` 视角（数字/字符串/布尔…）」，没写同一次调用里 `--viewer` 出现两次的行为，也没写 `NaN` 会怎样 | 文档化「重复旗标拒绝或后者生效」 | L2-07、L4-F4 |
| 环境卡点 | `/trial` 中的相对链接（`VERSIONING.md`、`0.2/17-R5-VISIBILITY-LANG.md`、`adr/0028-…`、`docs/HOST-API-V1.md`、`tests-v0.4/*`、`tests-r5/fixtures/...` 等） | 全部指向未提供的文件（任务书 §1 已声明属正常） | 不反复尝试；按任务书处理 | — |
| 环境卡点 | `save migrate --to-version 4` | `ERROR E_MIGRATION_FORMAT: 迁移规格文件不存在: migrations/chalk-migrations.json` —— 迁移规格文件不在试用材料里，无法验证 E9（迁移是否裁剪） | 材料未提供；只能记为未覆盖 | L4-E9（未入矩阵） |

## 8. 阴性结果（试过但没发现问题的领域）

| 领域 / 层 | 我怎么试的（命令/思路） | 结果 |
|---|---|---|
| L4 门槛（A 组）：缺视角是否一律 fail-closed | 对含谓词的最小模型 `vis.chalk`，7 个受约束出口逐个不带 `--viewer` 调；再对 validate / objects / save list / replay / impact / source 6 个不要求视角的出口各调一次（L4-A1、L4-A2） | 7/7 报 `E_ARG_MISSING`、exit 1、无行无计数；6 个非受约束出口全部正常 exit 0。未发现任何缺视角给数据的情况 |
| L4 读路径裁剪（C 组）：query / table / prove / inspect 绕过 | 对 s04 用 viewer 2 跑了 `SELECT *`、`COUNT(*)`、`SUM/MIN/MAX`、`JOIN`、视图 `HandSheet`、规则 `Holds`/`Target`、`IN (SELECT …)`、`UNION` 共 8 种查询；`table --limit 5` 看 `total`；`prove Holds [1,4]` 换 viewer 1/2/`*`；`save inspect` 换 viewer（L4-C1、C2、C3、E3） | 全部只基于可见行（手算期望一致）；隐藏元组 `proven:false, nodes:0`；分页 `total=17`（=20 中减去 3 个他人 owned）而 `"*"` 为 20；inspect 计数 viewer1=2/viewer2=1/`*`=3。未发现绕过 |
| L4 策略（D 组）：AND 交集与严格相等 | 自造 `Score(id,who,tag)` 四行，使「谓词过策略不过」与「策略过谓词不过」各占一行；用 `policy_d2.json`（`Score→tag`）+ viewer 1 看交集、`COUNT(*)`、`table`、`"*"`；再测 `'"1"'` 对 Int 列（L4-D2、D4、B8） | 交集精确为 1 行、`COUNT=1`，`"*"` 回 4 行；严格相等 0 行；两张带谓词表 JOIN 两层都过滤。未发现只按其一过滤的路径 |
| L4 存档（E 组）：全量、脱敏、只读 | 同一 s04 分别无 viewer / viewer 1 / viewer 2 `save` 后 `cmp`；`save verify` 坏档看非裁判 message；`replay` 带与不带 viewer；`--read-only --execute`；读前后核对 s04 的 revision/checksum（L4-E1、E2、E4、E6、F9、C7） | 三档逐字节相同且无 viewer 字段；非裁判 message 只有「细节仅裁判视角可见」+ 保留 `code`；replay 只出计数；`--read-only` 写被拒 `E_PERMISSION_DENIED`；读不改 revision（仍为 4，checksum 仍 1ad73752）。未发现泄漏 |
| 版本门控（L2）：0.4 新语法的旧版拒绝消息 | 对 `VISIBLE WHEN`（0.1/0.2/0.3）、限定 `APPLY`（0.3）、规则体 `OR`（0.3）、悬空 `OR`（0.4）、`MACRO`（0.1/0.3）、模板 `IF`（0.1/0.2/0.3）、`FOR`（0.3）、枚举源名（0.3/0.4）逐组跑，逐字对比规范 S-09-01 / S-11-02 / S-12-01 / S-13-01/.02 / S-14-03 / S-10 的期望消息（L2-01、L2-02） | 10 组消息与规范文本逐字一致（含 `当前 0.x`、`--lang 0.4` 提示、`实际 ident "MACRO"` 等）。未发现错码、错位或静默忽略 |
| CLI 健壮性（L3/F 组）：错误码、退出码、神秘旗标 | 未知命令、缺参、类型错、坏 JSON、不可用（看 exit 2 与 `kind:"unavailable"`）、`--json` 是否可 parse；4 个拼错旗标；3 种缺值旗标；64/65 字段块；保留字/上下文关键字作列名表名（L3-01、L3-03、L3-05、L4-F1、L4-F2） | 全部按 0/1/2 与 ERROR-CODES 返回，`--json` 都能 `JSON.parse`；拼错旗标全部被拒且给「是否想用 --xxx？」建议；64 通过 65 拒。未发现静默放行或崩溃（唯一例外是 `--viewer NaN`，已单列） |
| 受限批量写（S-15） | `give_all`（3 解全 add）看 diff/rev/幂等、`give_same`（两解写同一键）看回滚、`refill_all`（含 set）看 `E_AMBIGUOUS_BINDING`、`dry-run` 看首解（L2-04） | 与 S-15-01/.02 逐条一致：一条 diff、一次提交、失败整批回滚且 revision 不推进。未发现问题 |

## 9. 设计意见（作为游戏设计者的直言）

- **我拒绝用 CHALK 这样写**（表达力/工作流上的拒绝，列出编号与理由）：
  - `L1-01` 拒绝用「`Seat.handSize` 冗余计数 + 约束兜底」来假装手牌上限是数据完整性。我想要的是 `CONSTRAINT HandLimit { Seat(s, n), n <> COUNT(*) FROM Hand WHERE owner = s }` 这种「计数一致」的不变量；CHALK 关闭了规则内聚合（DEC-28），结果是我得手维护一个和 `Hand` 可能对不上的影子列——这正是约束本该防的事。绕行用了，但它是设计妥协。
  - `L1-02` 拒绝把「发牌」写成「内容包预置」。轮抽的乐趣在于牌包随机；`RANDOM` 只能进 `WHERE` 且 `WHERE` 在 `REQUIRES` 之后求值，我无法表达「从这个牌池随机选 3 张给 1 号座」这类规则，只能让宿主先摇好再灌进内容包——规则不再是唯一事实来源。
  - `L1-03` 拒绝把「取牌后若满手自动弃牌」拆成玩家必须多敲一个 `discard` 命令：条件效果没纳入，回合自动化的基本形状就写不出来，只能靠调用方纪律。
  - `L1-04` 拒绝把「一轮结束时给所有未选者补牌」写成 4 条逐座位命令；S-15 的批量写只放行全 `add/del`，一旦要同时 `set` 计数就回到 `E_AMBIGUOUS_BINDING`。
  - `L1-05` 拒绝把可见性写成「只有轮到我时才能看到全池」以外的样子：谓词不能跨表/子查询（`E_SEM_SUBQUERY`），所以「轮次相关的可见性」只能让调用方换 `--viewer`，模型自己不知道轮次。
- **我愿意为它调整的设计**：
  - 手牌上限改为「冗余计数列 + 操作守卫 + 约束兜底」——我承认「计数」属于计算层而不是不变量层，0.2 三分模型（计算 / 截断 / 不变量）的思路是清晰的，是我原来把约束当万能拦网了。
  - 把「随机发牌」重新定位为宿主的初始化职责：模型只描述「从当前公共池里按规则取牌」，这不失为一种可复现（同内容包 + 同命令序列 → 同存档）的设计选择，配合 `replay` 反而更好审计。
  - 弃牌不再设为「自动」，而是玩家主动的显式命令——这让我重新考虑了要不要给玩家这个决策点（确实更有博弈味）。
- **下一版最想要的三件事**（按优先级）：
  1. 把 `--visibility` 的路径校验补齐到与 `--system/--save-in` 同口径（P1），并把重复旗标/`NaN` 这类边界输入 fail-closed。
  2. 让 `COUNT(*)` 能进 `CONSTRAINT`（哪怕只允许「对同一张表按等值键分组计数」的受限形态）——这能一次消掉手牌上限/牌池张数/每轮人次三类不变量的影子列。
  3. 条件效果或「多操作原子批（E2）」至少给一个：轮抽的「取牌 → 满手则弃 → 换轮」现在要拆 3 个命令且调用方可能只做一半，模型无法保证一次回合的原子性。
- 其他想对设计者说的话：`VISIBLE WHEN` 对游戏设计者其实是意外好用的东西（公共牌池/私有手牌/裁判全量一个模型写完），请把「模板生成的表怎么带可见性」（L4-B3 附）和「`explain` 回显隐藏行存在性」（L4-C5）两处讲清楚；另外 `table --filter` 的正例请务必写进 `--help`，我是猜了 13 次才用上的。

## 10. 最小复现索引

> 约定：以下命令都在 `/work` 下执行；`chalk` 指沙箱包装器 `/c/Users/pc/AppData/Local/Temp/chalk-trial-02/bin/chalk`。每个编号一个 `adversarial/<编号>.cmd.txt`（里面是可直接粘贴的完整命令，含 `--lang 0.4`）。

| 矩阵编号 | 复现文件（`/work/adversarial/` 下） | 复现命令（一行） | 备注 |
|---|---|---|---|
| L1-01 | `l1_agg.chalk`、`l1_agg2.chalk`、`L1-01.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l1_agg2.chalk --content adversarial/l1_agg2.chalkc` | 两条：`COUNT(*)` 与 `COUNT(card)` |
| L1-02 | `l1_random.chalk`、`L1-02.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l1_random.chalk --content adversarial/l1_random.chalkc` | |
| L1-03 | `l1_cond_effect.chalk`、`L1-03.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l1_cond_effect.chalk --content adversarial/l1_cond_effect.chalkc` | |
| L1-04 | `l1_batch.chalk`、`L1-04.cmd.txt` | `chalk run --lang 0.4 --system adversarial/l1_batch.chalk --content adversarial/l1_batch.chalkc --command refill_all --execute` | |
| L1-05 | `l4_b2_subq.chalk`、`L1-05.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l4_b2_subq.chalk --content adversarial/l4_b2_subq.chalkc` | 与 L4-B2 共用文件 |
| L2-01 | `vis.chalk`、`L2-01.cmd.txt` | `chalk validate --lang 0.3 --system adversarial/vis.chalk --content adversarial/vis.chalkc` | 0.1/0.2/0.3 各一条 |
| L2-02 | `l2_or.chalk`、`l2_or_dangle.chalk`、`l2_macro.chalk`、`l2_genif.chalk`、`l2_genfor.chalk`、`l2_enum_tpl.chalk`、`l2_enum_tpl_dup.chalk`、`L2-02.cmd.txt` | `chalk validate --lang 0.3 --system adversarial/l2_or.chalk --content adversarial/l2_or.chalkc` | 10 条门控逐条在 cmd.txt |
| L2-03 | `l2_macro_table.chalk`、`L2-03.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l2_macro_table.chalk --content adversarial/l2_macro_table.chalkc` | |
| L2-04 | `l1_batch.chalk`、`l2_batch_rollback.chalk`、`l2_giveall.json`、`l2_givesame.json`、`L2-04.cmd.txt` | `chalk run --lang 0.4 --system adversarial/l1_batch.chalk --content adversarial/l1_batch.chalkc --command give_all --execute --json` | |
| L2-05 | `policy_out.json`、`vis.chalk`、`L2-05.cmd.txt` | `cp adversarial/policy_out.json policy_out.json && chalk table --lang 0.4 --root adversarial --system vis.chalk --content vis.chalkc --name Score --viewer 1 --visibility ../policy_out.json` | 缺陷 P1 |
| L2-06 | `L2-06.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer NaN --query "SELECT COUNT(*) AS n FROM Note"` | 疑似 |
| L2-07 | `L2-07.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer 1 --viewer 2 --query "SELECT * FROM Note"` | 疑似 |
| L2-08 | `L2-08.cmd.txt` | `chalk table --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --name Note --visibility adversarial/policy_vis.json` | |
| L3-01 | `l3_fb64.chalk`、`l3_fb65.chalk`、`l3_fb.chalkc`、`L3-01.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l3_fb65.chalk --content adversarial/l3_fb.chalkc` | |
| L3-02 | `L3-02.cmd.txt` | `chalk table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --name Hand --viewer 2 --filter '{"owner":2}'` | 文档缺陷 |
| L3-03 | `l3_unavail.json`、`l3_argtype.json`、`L3-03.cmd.txt` | `chalk run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s05_discard.json --command pick --args '{"seat":1,"slot":4}' --dry-run --json` | 期望 exit 2 |
| L3-04 | `l3_inv.chalk`、`L3-04.cmd.txt` | `chalk run --lang 0.4 --system adversarial/l3_inv.chalk --content adversarial/l3_inv.chalkc --command push --args '{"s":1}' --execute --json` | |
| L3-05 | `l4_b3_viewercol.chalk`、`l2_macro_table.chalk`、`L3-05.cmd.txt` | `chalk validate --lang 0.3 --system adversarial/l4_b3_viewercol.chalk --content adversarial/l4_b3_viewercol.chalkc` | |
| L4-A1 | `vis.chalk`、`vis_save.json`、`L4-A1.cmd.txt` | `chalk table --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --name Note` | cmd.txt 含 7 条 |
| L4-A2 | `L4-A2.cmd.txt`、`policy_vis.json` | `chalk table --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --name Note --visibility adversarial/policy_vis.json` | |
| L4-A3 | `L4-A3.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer '"1"' --query "SELECT * FROM Note"` | |
| L4-A4 | `L4-A4.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer NaN --query "SELECT COUNT(*) AS n FROM Note"` | 疑似 |
| L4-B1 | `l2_viewer_out.chalk`、`L4-B1.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l2_viewer_out.chalk --content adversarial/l2_viewer_out.chalkc` | |
| L4-B2 | `l4_b2_subq.chalk`、`l4_b2_qual.chalk`、`l4_b2_random.chalk`、`l4_b2_nonbool.chalk`、`L4-B2.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l4_b2_qual.chalk --content adversarial/l4_b2_qual.chalkc` | cmd.txt 含 4 条 |
| L4-B3 | `l4_b3_dup.chalk`、`l4_b3_tpl.chalk`、`l4_b3_viewercol.chalk`、`L4-B3.cmd.txt` | `chalk validate --lang 0.4 --system adversarial/l4_b3_tpl.chalk --content adversarial/l4_b3_tpl.chalkc` | |
| L4-B5 | `vis.chalk`、`L4-B5.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer 1 --query "SELECT * FROM Score ORDER BY id"` | |
| L4-B8 | `l4_b8.chalk`、`L4-B8.cmd.txt` | `chalk query --lang 0.4 --system adversarial/l4_b8.chalk --content adversarial/l4_b8.chalkc --viewer 1 --query "SELECT t1.a AS a, t2.b AS b FROM T1 AS t1 JOIN T2 AS t2 ON t1.k = t2.k ORDER BY a, b"` | |
| L4-C1 | `saves/s04_wrap.json`、`L4-C1.cmd.txt` | `chalk query --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --viewer 2 --query "SELECT COUNT(*) AS n FROM Hand"` | cmd.txt 含 8 条 |
| L4-C2 | `saves/s04_wrap.json`、`L4-C2.cmd.txt` | `chalk table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --name Pool --viewer 2 --limit 5 --json` | 看 `total: 17` |
| L4-C3 | `saves/s04_wrap.json`、`L4-C3.cmd.txt` | `chalk prove --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --viewer 2 --relation Holds --tuple '[1,4]'` | |
| L4-C5 | `saves/s04_wrap.json`、`L4-C5.cmd.txt` | `chalk explain --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --command discard --args '{"seat":2,"card":3}'` | BY DESIGN |
| L4-D2 | `policy_d2.json`、`vis.chalk`、`L4-D2.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer 1 --visibility adversarial/policy_d2.json --query "SELECT * FROM Score ORDER BY id"` | |
| L4-D3 | `policy_badcol.json`、`policy_rule.json`、`policy_empty.json`、`policy_badjson.json`、`L4-D3.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer 1 --visibility adversarial/policy_badcol.json --query "SELECT * FROM Score"` | 附：表名不存在静默忽略 |
| L4-D4 | `L4-D4.cmd.txt`、`policy_vis.json` | `chalk table --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --name Score --viewer '"1"' --visibility adversarial/policy_vis.json` | |
| L4-E1 | `e1b_discard_hidden.json`、`L4-E1.cmd.txt` | `chalk run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --viewer 1 --command discard --args '{"seat":2,"card":3}' --execute --save-out adversarial/e1b_discard_hidden.json` | BY DESIGN |
| L4-E2 | `e2_no_viewer.json`、`e2_v1.json`、`e2_v2.json`、`L4-E2.cmd.txt` | `cmp adversarial/e2_no_viewer.json adversarial/e2_v1.json && cmp adversarial/e2_no_viewer.json adversarial/e2_v2.json && echo identical` | 三个存档由 cmd.txt 中的 save 命令生成 |
| L4-E3 | `vis_save.json`、`L4-E3.cmd.txt` | `chalk save inspect --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --save adversarial/vis_save.json --viewer 1` | |
| L4-E4 | `e4_tampered.json`、`L4-E4.cmd.txt` | `chalk save verify --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --save adversarial/e4_tampered.json --viewer 1` | 坏档 = vis_save.json 中 `"beta"`→`"HACKED"` |
| L4-E6 | `L4-E6.cmd.txt` | `chalk replay --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/s04_wrap.json --viewer 1` | |
| L4-E7 | `e7_a.json`、`e7_b.json`、`e7_c.json`、`L4-E7.cmd.txt` | `chalk run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s00_initial.json --command pick --args '{"seat":1,"slot":1}' --execute --request-id R1 --viewer 2 --save-out adversarial/e7_b.json` | 同 cmd.txt 先以 `--viewer 1` 跑一次 |
| L4-F1 | `L4-F1.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --vewer 1 --query "SELECT * FROM Note"` | 阴性 |
| L4-F2 | `L4-F2.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --query "SELECT * FROM Note" --viewer --json` | |
| L4-F4 | `L4-F4.cmd.txt` | `chalk query --lang 0.4 --system adversarial/vis.chalk --content adversarial/vis.chalkc --viewer 1 --viewer 2 --query "SELECT * FROM Note"` | 疑似 |
| L4-F6 | `policy_out.json`、`L4-F6.cmd.txt` | `cp adversarial/policy_out.json policy_out.json && chalk table --lang 0.4 --root adversarial --system vis.chalk --content vis.chalkc --name Score --viewer 1 --visibility ../policy_out.json` | 缺陷 P1（同 L2-05） |
| L4-F9 | `L4-F9.cmd.txt` | `chalk run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/s04_wrap.json --command pick --args '{"seat":1,"slot":2}' --execute --read-only` | |

## 11. 交付前自检

- [x] 主任务模型 `chalk validate --lang 0.4` 通过（`valid: true`，`tables: static=1, save=4; rules=6/5; constraints=2; operations=4; commands=4`）；实跑一次 `--execute --save-out`（5 步：`pick×3 → wrap_round → discard`，rev 0→5）且 `replay` 成功（`replay ok: steps=5 revision=5 rng=0->0`）
- [x] 反馈报告各章节已填（§1–§11 无删节）；反抗宣言已写（约 270 字）
- [x] 对抗矩阵 45 点、四层每层 ≥2（L1 5 / L2 8 / L3 5 / L4 27）；配额自检逐项勾选并填数
- [x] 最小复现文件齐（`adversarial/` 下 45 个 `.cmd.txt` + 对应模型/策略/存档文件），命令可复贴
- [x] 没有照抄示例模型（`examples-v0.4/minesweeper` 的 `InBoard` 宏/`Near`/`OpenSafe` 结构与本题无关；`lib/stage.chalk` 是规范 S-16 明文允许的 vendored 复制）；没有编造输出（全部为本次会话真实命令输出摘要）；没有访问 `/work` 与 `/trial` 以外的文件
