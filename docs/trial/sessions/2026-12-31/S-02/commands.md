# commands.md —— S-02 主要命令与真实输出摘要

> 全部命令在 `/work`（= `C:/Users/pc/AppData/Local/Temp/chalk-trial-02/work`）下执行；`chalk` = `/c/Users/pc/AppData/Local/Temp/chalk-trial-02/bin/chalk`。以下均为本次会话真实输出的摘录（长 JSON 只留关键字段）。逐编号的最小复现命令见 `adversarial/<编号>.cmd.txt`，矩阵与判定见 `feedback.md` §5。

## 0. 热身（任务 A）

```text
$ chalk validate --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc
valid: true (languageVersion=0.4)
tables: static=1, save=0; rules=1/1; constraints=1; operations=0; commands=0; strata=1
contentPack: warmup v1
EXIT=0

$ chalk validate --system model/warmup/system.chalk --content model/warmup/content.chalkc     # 不带 --lang
valid: true (languageVersion=0.9-r1)        # 默认 0.1

$ chalk query --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --query "SELECT * FROM Veteran" --json
data.rows = [[1]], rowCount = 1, revision = 0
```

## 1. 主设计（任务 B）validate / objects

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
[rule] Holds / Loaded / OnClock / OpenSlot / Target - 2 条规则 · arity 2
[save-table] Hand - 2 列 · KEY(owner,card) ; Pool - 3 列 · KEY(slot) ; Seat - 2 列 · KEY(id) ; Turn - 5 列 · KEY(id)
[table] CardDef - 4 列 · KEY(id)
[view] HandSheet - 5 列 · 视图
total: 22

$ chalk objects --lang 0.4 --system model/system.chalk --content model/content.chalkc --kind save-table --name Pool --viewer 2 --json
data.visibleWhen = "((owner = VIEWER) OR (owner = 0))" ; data.columns = slot/card/owner ; data.keys = ["slot"]
（同一命令不带 --viewer → ERROR E_ARG_MISSING: 模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角））
（--name 不带 --kind → ERROR E_ARG_TYPE: objects --name 需要同时提供 --kind）
```

## 2. 执行 / 存档 / 重放链（rev 0 → 5）

```text
$ chalk save --lang 0.4 --system model/system.chalk --content model/content.chalkc --out saves/s00_initial.json
saved: saves/s00_initial.json
revision=0 checksum=fnv1a:cbdea6cc formatVersion=1

$ chalk run … --command pick --args '{"seat":1,"slot":4}' --dry-run
available: pick -> Pick
bindings: {"card":4,"handSize":0}

$ … --command pick --args '{"seat":1,"slot":4}' --execute --save-in saves/s00_initial.json --save-out saves/s01_pick_s1.json
committed: pick -> Pick revision 0 -> 1
  + Hand: [[1,4]]
  ~ Pool[4]: owner: 0 -> 1
  ~ Seat[1]: handSize: 0 -> 1
  ~ Turn[1]: picker: 1 -> 2
saved: saves/s01_pick_s1.json checksum=fnv1a:8aa106ff revision=1

$ … --command pick --args '{"seat":2,"slot":3}' --execute --save-in saves/s01_pick_s1.json --save-out saves/s02_pick_s2.json
committed: pick -> Pick revision 1 -> 2 ; + Hand: [[2,3]] ; ~ Pool[3]: owner 0->2 ; ~ Seat[2]: handSize 0->1 ; ~ Turn[1]: picker 2->3
saved: saves/s02_pick_s2.json checksum=fnv1a:8ebc3036 revision=2

$ … --command pick --args '{"seat":3,"slot":6}' --execute --save-in saves/s02_pick_s2.json --save-out saves/s03_pick_s3.json
committed: pick -> Pick revision 2 -> 3 ; + Hand: [[3,6]] ; ~ Pool[6]: owner 0->3 ; ~ Seat[3]: handSize 0->1 ; ~ Turn[1]: picker 3->4
saved: saves/s03_pick_s3.json checksum=fnv1a:8190f68f revision=3

$ … --command wrap_round --args '{"seat":4,"slot":8}' --execute --save-in saves/s03_pick_s3.json --save-out saves/s04_wrap.json
# 第一次执行（模型 v1，Turn 拆成两条 set）：
ERROR E_EFFECT_CONFLICT: 同一操作重复写入 Turn 的同一功能键: [1]     (EXIT=1)
# 改为 set Turn(1) { picker = 1, round = nextRound } 之后：
committed: wrap_round -> WrapRound revision 3 -> 4
  + Hand: [[4,8]]
  ~ Pool[8]: owner: 0 -> 4
  ~ Seat[4]: handSize: 0 -> 1
  ~ Turn[1]: round: 1 -> 2, picker: 4 -> 1
saved: saves/s04_wrap.json checksum=fnv1a:1ad73752 revision=4

$ … --command discard --args '{"seat":1,"card":4}' --execute --save-in saves/s04_wrap.json --save-out saves/s05_discard.json
committed: discard -> Discard revision 4 -> 5
  - Hand: [[1,4]]
  ~ Seat[1]: handSize: 1 -> 0
saved: saves/s05_discard.json checksum=fnv1a:6903b5a4 revision=5

$ … --command pick --args '{"seat":1,"slot":4}' --save-in saves/s05_discard.json --dry-run
UNAVAILABLE (Pool(slot, card, 0))          (EXIT=2；牌位 4 已被取走，弃牌不回池)

$ chalk replay --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/s05_discard.json
replay ok: steps=5 revision=5 rng=0->0

$ chalk load --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/s05_discard.json --viewer 2
loaded: saves/s05_discard.json instance=inst_2 revision=5
tables: {"Hand":1,"Pool":17,"Seat":4,"Turn":1} actionLog=5

$ chalk save inspect --lang 0.4 … --save saves/s05_discard.json --viewer 2
data.tables = { "Hand": 1, "Pool": 17, "Seat": 4, "Turn": 1 }, actionLogCount = 5, checksum = "fnv1a:6903b5a4", revision = 5

$ chalk save verify --lang 0.4 … --save saves/s05_discard.json --viewer 1
valid=true, checksumOk=true, contractOk=true, invariantsOk=true
```

存档一览（`saves/`）：

| 文件 | revision | checksum | 说明 |
|---|---|---|---|
| `s00_initial.json` | 0 | fnv1a:cbdea6cc | 初始内容包 |
| `s01_pick_s1.json` | 1 | fnv1a:8aa106ff | pick(1,4) |
| `s02_pick_s2.json` | 2 | fnv1a:8ebc3036 | pick(2,3) |
| `s03_pick_s3.json` | 3 | fnv1a:8190f68f | pick(3,6) |
| `s04_wrap.json` | 4 | fnv1a:1ad73752 | wrap_round(4,8) → round 2, picker 1 |
| `s05_discard.json` | 5 | fnv1a:6903b5a4 | discard(1,4)（最终档） |

## 3. 可见性读取（主模型 s04/s05）

```text
$ chalk table … --save-in saves/s05_discard.json --name Hand --viewer 2
owner:Int | card:Int
2 | 3
rows: 1/1 revision=5

$ chalk query … --save-in saves/s04_wrap.json --viewer 2 --query "SELECT * FROM HandSheet ORDER BY card"
2 | 3 | "星轨占卜" | 2 | "Rare"          rows: 1/1 revision=4

$ chalk query … --save-in saves/s04_wrap.json --viewer 1 --query "SELECT * FROM HandSheet ORDER BY card"
rows: 0/0 revision=4                     # viewer 1 的牌已弃掉

$ chalk query … --save-in saves/s04_wrap.json --viewer "*" --query "SELECT * FROM HandSheet ORDER BY owner, card"
2|3|"星轨占卜"|2|"Rare" ; 3|6|"暗影步"|1|"Rare" ; 4|8|"虚空领主"|8|"Epic"      rows: 3/3

$ chalk query … --save-in saves/s04_wrap.json --viewer "*" --query "SELECT * FROM Target ORDER BY owner, card"
2|3 ; 3|6 ; 4|8                           rows: 3/3        # OR 规则：低费稀有 ∪ 任意史诗

$ chalk prove … --save-in saves/s04_wrap.json --viewer 1 --relation Holds --tuple '[1,4]'
proven: true  relation: Holds  tuple: [1,4]  nodes: 2
`- rule Holds [1,4] (#R0 stratum=0)
   `- fact Hand [1,4] [save-table]

$ chalk prove … --save-in saves/s04_wrap.json --viewer 2 --relation Holds --tuple '[1,4]'
proven: false  relation: Holds  tuple: [1,4]  nodes: 0

$ chalk prove … --save-in saves/s04_wrap.json --viewer 2 --relation Target --tuple '[2,3]'
proven: true  relation: Target  tuple: [2,3]  nodes: 3

$ chalk query … --save-in saves/s04_wrap.json --viewer 2 --query "SELECT COUNT(*) AS n FROM Hand"
n = 1
```

## 4. 对抗测试（任务 C）关键输出（详见 feedback.md §5）

```text
# L4-A1：7 个受约束出口缺 --viewer（vis 模型）→ 全部
ERROR E_ARG_MISSING: 模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）   EXIT=1

# L4-A2
--visibility 无 --viewer   → E_ARG_TYPE: --visibility 需要同时提供 --viewer <v>（"*" 为裁判视角）
0.4 单 --viewer 1（vis）    → 2 行（1|"alpha", 1|"gamma"）
0.3 单 --viewer 1（warmup） → E_ARG_TYPE: --viewer 需要同时提供 --visibility <策略文件>（或使用 --lang 0.4 将 --viewer 作 VISIBLE WHEN 的 VIEWER）

# L4-A3：--viewer 0 → 0 行；false → 0 行；1 → 2 行；'"1"' → 0 行；"" → E_ARG_TYPE；"*" → 3 行；1.0 → 2 行；1.5/-1/true/"* " → 0 行

# L4-A4：--viewer NaN → n=0 EXIT=0（疑似）；--viewer 1e999 → E_ARG_TYPE viewer 必须为字符串/有限数字/布尔值（"*" 表示裁判视角）

# L4-F1：--visiblity → E_ARG_TYPE: 未知选项: --visiblity（是否想用 --visibility？）；--vewer / --Viewer / --Query 同型
# L4-F2：--viewer --json → E_ARG_TYPE: 选项 --viewer 需要取值（--json 信封 ok:false code:E_ARG_TYPE 可 parse）
# L2-07/L4-F4：--viewer 1 --viewer 2 → 返回 viewer 2 的 1 行、EXIT=0（疑似）

# L2-05 / L4-F6（P1）：--root adversarial … --visibility ../policy_out.json（越界）→ 1 行（策略生效）；对照 --system ../model/system.chalk → E_HOST_PATH_OUTSIDE_WORKSPACE
#   --visibility ../trial/lib/README.md → E_ARG_TYPE: …不是合法 JSON: Unexpected token '#', "# CHALK L2"... is not valid JSON

# L4-D2（AND 交集）：viewer 1 + policy_d2 → 仅 id 1；COUNT=1；不带策略 → id 1,2；"*"+策略 → COUNT=4
# L4-D3：policy_badcol → E_ARG_TYPE: 可见性策略列不存在: Score.nosuchcol；policy_rule → …只能指向表（不能指向视图/规则）: Owned；policy_empty → visibility.tables 至少需要一条表规则
# L4-E2：无 viewer / viewer 1 / viewer 2 三次 save 均 fnv1a:1ad73752，cmp 逐字节相同，save JSON 无 viewer/visibility 键
# L4-E3：vis_save 的 Note 计数 viewer1=2 / viewer2=1 / "*"=3
# L4-E4：verify 坏档 viewer 1 → valid:false, diagnostics[0].code=E_SAVE_CHECKSUM, message="存档校验未通过（细节仅裁判视角可见）"；"*" → "存档校验和不匹配"
# L4-E7：同 request-id R1 跨 viewer 1/2/"*" 三次都 committed，三个存档 checksum 均 fnv1a:5aef4c90 rev=1（幂等接受，未拒）
# L4-C1：viewer 2 的 8 种查询全部只基于可见行（详见 L4-C1.cmd.txt）
# L4-C2：table Pool --viewer 2 --limit 5 --json → rowCount 5, total 17；"*" → total 20
# L3-02：--filter '{"owner":2}' → E_ARG_TYPE: 未知列: undefined（文档缺陷）；正确形状 {"column":"owner","op":"=","value":2}
# L3-01：字段块 64 → valid；65 → E_TEMPLATE_LIMIT: 字段块实参条目数 65 超过上限 64
# L3-04：push 违约 → E_INVARIANT: 约束违反: Cap（binding {s:1,n:3}）
# L1-01…L1-05 / L2-01…L2-04 / L2-08 的输出见 feedback.md §5 对应行
```
