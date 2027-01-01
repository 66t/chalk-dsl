# CHALK 0.4 示例：扫雷（第六游戏样本）、井字棋（0.4 迁移）、五类游戏与 0.4 示例集（gomoku / blackjack / workshop / darkhand）

本目录是 **0.4 语言版本**（`languageVersion: "0.4"`）的可运行示例。**默认语言版本自 2027-01-01 起为 0.4**（[ADR-0029](../../docs/adr/0029-product-delivery-decisions.md) / [VERSIONING §14](../../docs/VERSIONING.md)），直接运行即按 0.4 解析；显式 `--lang 0.4`（或 `CHALK_LANG=0.4`）亦可，`--lang 0.1`/`0.2`/`0.3` 会按版本门控报错（提示需要更高版本）。示例用于 R6 / RM-65 的**新游戏接入回归**、G3 五游戏 0.4 复核与 0.4 示例集回归：验证 0.4 新语法（S-14 规则体析取 `OR`、S-09 `VISIBLE WHEN` / `VIEWER`、S-15 受限批量写 E1）与元编程（S-11 限定模板名、S-12 `MACRO`、S-08/0.3 字段块、S-10 枚举源名）不绑定既有样例，并复用 L2 标准库 [`lib/`](../lib/README.md)（S-16）；`five-games/` 把 05 号报告的 0.1 五游戏核心直写臂迁入 0.4 下复核；`gomoku/`、`blackjack/`、`workshop/`、`darkhand/` 是带完整中文注释的独立示例集（棋类 / 牌类计分 / 经营与批量写 / 隐藏信息），不依赖 `lib/`。

## 样本

| 样本 | 文件 | 演示点 |
|---|---|---|
| **扫雷（第六游戏样本）** | `minesweeper/system.chalk`、`minesweeper/content.chalkc` | `MODULE minesweeper`；`IMPORT "../../lib/grid.chalk" AS grid;` 与 `IMPORT "../../lib/geo.chalk" AS geo;`；`APPLY grid.CellTemplate(Cell, { state CellState, mine Bool })`（字段块注入）；四方向 `APPLY grid.AdjacentTemplate(Near, Occupied, ±1/0, 0/±1)` 生成同名规则并集；`APPLY geo.LogTemplate(Log, { x Int, y Int, action String })`；`MACRO InBoard($x, $y)` 复用棋盘边界守卫；枚举源名 `@Hidden` / `@Opened` / `@Flagged` / `@Playing` / `@Won` / `@Lost`；5 个命令 `open` / `open_mine` / `flag` / `unflag` / `claim_win`；`NOT EXISTS(SELECT …)` 胜利判定 |
| **井字棋（0.4 迁移）** | `tictactoe/system.chalk`、`tictactoe/content.chalkc` | `RULE Win(m)` 单条规则用 8 个 `OR` 备选写出 8 条获胜线（3 行 + 3 列 + 2 对角，装载期 DNF 脱糖为同名规则并集）；`MACRO Free($x, $y)` 复用棋盘范围 + 未占位守卫；`place` 落子 |
| **井字棋（0.3 字段块样本）** | [`../examples-v0.3/tictactoe/`](../examples-v0.3/tictactoe/system.chalk) | 同题 0.3 写法：`TEMPLATE GridTable($t, $fields)` 生成 `Cell` 存档表 + 8 条同名 `Win` 规则（见 [examples-v0.3/README.md](../examples-v0.3/README.md)） |
| **五类游戏 0.4 复核（G3）** | `five-games/{tetris,xiangqi,chess,doudizhu,zhajinhua}/system.chalk`、`content.chalkc` | 05 号报告 0.1 核心直写臂（A 臂：数据模型/初始状态/关键规则/合法行动/条件/状态转移/结束判定/失败分支 8 项齐备）迁入 0.4；0.4 为 0.1 超集，`--lang 0.4` 下 validate/query/prove/run 全过（`tests-v0.4` T-62 机器断言）；零改解释器、零游戏专用关键字 |
| **五子棋（0.4 示例集 · 棋类/空间连线）** | `gomoku/system.chalk`、`gomoku/content.chalkc` | 静态表 `Board` / `Dir` + 存档表 `Stone`；`ENUM Mark { X, O }`（枚举源名 `@X` / `@O`）；`MACRO InBoard($x, $y)` 边界守卫；`RULE Five(m)` 用起点 + 方向 + 五次坐标递推写五连（非递归）；`VIEW Winner`；`place` 落子（`REQUIRES` 不满足 = 不可用且状态不变） |
| **21 点（0.4 示例集 · 牌类/聚合计分）** | `blackjack/system.chalk`、`blackjack/content.chalkc` | 静态牌表 `Card` + 存档表 `Pile` / `Hand` / `TableState`；`VIEW HandTotal` 用 `JOIN` + `SUM(points)` 聚合计分（聚合只在视图/查询层）；`RULE Bust`；`RULE Status` 用 0.2 `IF / ELSE IF / ELSE` 写三档状态（`HIT` / `BLACKJACK` / `BUST`）；`CONSTRAINT CardNotInTwoPlaces`；`hit` 同事务 `del Pile` + `add Hand`；`stand` `set` 阶段 |
| **工坊经营（0.4 示例集 · 经营/批量写 E1）** | `workshop/system.chalk`、`workshop/content.chalkc` | 静态表 `Recipe` / `Price` + 存档表 `Stock` / `Wallet` / `Order` / `Shipment`；`VIEW StockTotal`（`SUM` 汇总）；`CONSTRAINT StockNonNegative` / `GoldNonNegative`；`produce` / `buy` / `sell` 多表事务；`ship_all` 是 0.4 S-15 受限批量写 E1（`EFFECTS` 全为 `add`/`del`，`REQUIRES` 多解逐解执行，整批一条 diff、一次 `revision`） |
| **暗牌对决（0.4 示例集 · 隐藏信息/视角）** | `darkhand/system.chalk`、`darkhand/content.chalkc` | `SAVE TABLE CardState { …, VISIBLE WHEN faceup = true OR owner = VIEWER OR owner = 0 }`（0.4 S-09 行级可见性）；`--viewer 1` / `--viewer 2` 各见牌堆 + 自己的手牌，`--viewer '*'` 裁判视角见全量，缺 `--viewer` 失败关闭；`RULE Higher` 摊牌前对玩家视角为空、摊牌后判定大小；`CONSTRAINT OneCardPerSeat`；`draw` / `start_show` / `reveal` / `settle` 阶段机 |

## 快速开始（在仓库根执行）

```bash
# 1) 扫雷校验（0.4）：static 1 / save 3（Meta/Cell/Log）/ rules 9 / operations 5 / commands 5 / enums 2
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc

# 2) 扫雷查询：未翻开的安全格（22 格）、四方向邻接（80 元组）、雷位（3 格）
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc \
  --query "SELECT * FROM SafeHidden ORDER BY x, y"

# 3) 扫雷命令：翻开安全格 (0,1)、给雷格 (4,4) 插旗、踩雷 (2,2)
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc \
  --command open --args '{"x":0,"y":1}' --execute --json
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc \
  --command open_mine --args '{"x":2,"y":2}' --execute --json

# 4) 井字棋（0.4）：校验、查询获胜线（X 已占第一行 → [["X"]]）、落子 (2,1) "O"
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc \
  --query "SELECT * FROM Win"
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc \
  --command place --args '{"x":2,"y":1,"m":"O"}' --execute --json

# 5) CLI prove 文本证明树（RM-64；同参数加 --json 仍为 13 字段信封）
node src/cli.js prove --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc \
  --relation Win --tuple '["X"]'

# 6) 0.3 字段块样本（对照）
node src/cli.js validate --lang 0.3 \
  --system examples-v0.3/tictactoe/system.chalk \
  --content examples-v0.3/tictactoe/content.chalkc

# 7) 0.4 示例集（四种类型，完整注释见各目录 system.chalk / content.chalkc）
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc

# 五子棋：获胜方查询、落子 (0,0) "O"
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc \
  --query "SELECT * FROM Winner"
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc \
  --command place --args '{"x":0,"y":0,"m":"O"}' --execute --json

# 暗牌：按视角查询（玩家 1 只见牌堆 + 自己的牌；裁判 '*' 见全量）
node src/cli.js query --lang 0.4 --viewer 1 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --query "SELECT * FROM CardState ORDER BY card"
```

## 0.4 示例集（带完整注释）

四个示例都同时具备「静态表 + 存档表 + 规则 / 视图 / 约束 + 操作 + 命令」完整闭环，每份 `system.chalk` / `content.chalkc` 带逐段中文注释，可直接 `validate` / `query` / `prove` / `run`。命令行的枚举参数写字符串（如 `"O"`），内容包里的枚举字面量写 `@O` / `@X`；链式命令用 `--save-out` / `--save-in` 传递状态（如 `--save-out tests-v0.4/....json` 需在仓库工作区内）。

| 示例 | 类型 | 核心演示点 | 实测要点（`tests-v0.4` T-64 机器断言） |
|---|---|---|---|
| `gomoku/` | 棋类 / 空间连线 | `MACRO` 边界守卫、坐标递推的 `RULE Five(m)`、`VIEW Winner` | `Winner` = `[["X"]]`；`place(0,0,"O")` 提交 `Stone added [[0,0,"O"]]`；占用格 → `UNAVAILABLE (NOT Filled(x, y))`；越界 → `UNAVAILABLE (x < 7)`；0.3 因顶层 `MACRO` 报 `E_PARSE_UNEXPECTED` |
| `blackjack/` | 牌类 / 聚合计分 | `JOIN` + `SUM` 视图、`IF / ELSE IF / ELSE` 三档状态、`del + add` 同事务 | 连抽 Q、5、K：`HandTotal` 15 → 25，`Status` `HIT` → `BUST`；爆牌后再要牌 → `UNAVAILABLE (NOT Bust(owner))`；`stand(1)` 把 `TableState.phase` `PLAYING` → `SETTLED`；0.1 因 `IF / ELSE IF` 报 `E_PARSE_EXPECTED` |
| `workshop/` | 经营 / 批量写 E1 | 配方与价目静态表、多表事务、非负约束、`SUM` 视图、0.4 `ship_all` 批量写 | `produce`/`sell` 正确结算（金币 10 → 26）；`ship_all` 一次事务把 3 张 `Order` 搬成 3 条 `Shipment`，一条 diff、revision 只 +1（3 → 4）；买不起 → `UNAVAILABLE (gold >= (price * qty))`；原料不足 → `UNAVAILABLE (have_in >= in_amount)` |
| `darkhand/` | 隐藏信息 / 视角 | `VISIBLE WHEN … VIEWER` 读路径裁剪、摊牌流程、失败关闭 | 发牌后 `--viewer 1` 与 `--viewer 2` 各见 3 行、`--viewer '*'` 见 4 行；缺 `--viewer` → `E_ARG_MISSING`（不给全量）；摊牌前 `Higher` 为空，摊牌后 `--viewer 1` 得 `[[2,1]]`；`settle` 后 `reveal` → `UNAVAILABLE (Round(1, "SHOW"))` |

### `gomoku/` — 五子棋（7×7 简化棋盘）

**规则要点**：`Dir` 给出 4 个扫描方向，`Five(m)` 从任一棋子出发沿某方向连续 5 格都是 `m` 即成立；`place` 落子前要求棋盘内且该格为空（`InBoard` 宏展开为 `x >= 0, x < 7, y >= 0, y < 7`）。

```bash
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc \
  --query "SELECT * FROM Winner"
# mark:Mark
# "X"
# rows: 1/1 revision=0

node src/cli.js prove --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc \
  --relation Five --tuple '["X"]'
# proven: true  relation: Five  tuple: ["X"]  nodes: 7

node src/cli.js run --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc \
  --command place --args '{"x":0,"y":0,"m":"O"}' --execute
# committed: place -> Place revision 0 -> 1   (+ Stone: [[0,0,"O"]])

node src/cli.js run --lang 0.4 \
  --system examples-v0.4/gomoku/system.chalk --content examples-v0.4/gomoku/content.chalkc \
  --command place --args '{"x":1,"y":3,"m":"O"}' --execute
# UNAVAILABLE (NOT Filled(x, y))
```

### `blackjack/` — 21 点（简化：A=1 点，J/Q/K=10 点）

**规则要点**：`VIEW HandTotal` 连接手牌与牌表并 `SUM(points)`；`Bust(owner)` 判定 >21；`Status` 用条件糖给出 `HIT` / `BLACKJACK` / `BUST`；`hit` 从牌堆删牌并加入手牌（同一事务），`stand` 结束牌局；约束禁止同一张牌同时在牌堆和手牌。

```bash
# 连续要牌（--save-in/--save-out 在命令之间传递状态）
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc \
  --command hit --args '{"owner":1,"card":12}' --execute --save-out tests-v0.4/.tmp-bj1.json
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc \
  --command hit --args '{"owner":1,"card":5}' --execute \
  --save-in tests-v0.4/.tmp-bj1.json --save-out tests-v0.4/.tmp-bj2.json

node src/cli.js query --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc \
  --save-in tests-v0.4/.tmp-bj2.json --query "SELECT * FROM HandTotal"
# 1 | 15
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc \
  --save-in tests-v0.4/.tmp-bj2.json --query "SELECT * FROM Status"
# 1 | "HIT"

# 再要一张 K（10 点）→ 25 点爆牌；再要牌 → 不可用
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc \
  --command hit --args '{"owner":1,"card":13}' --execute \
  --save-in tests-v0.4/.tmp-bj2.json --save-out tests-v0.4/.tmp-bj3.json
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/blackjack/system.chalk --content examples-v0.4/blackjack/content.chalkc \
  --save-in tests-v0.4/.tmp-bj3.json --query "SELECT * FROM Status"
# 1 | "BUST"
```

> 示例中的 `.tmp-bj*.json` 为临时存档（验证完可删）；`T-64-02` 用临时目录 `tests-v0.4/.tmp-t64-blackjack-*` 跑同一链路并在结束时清理。

### `workshop/` — 工坊经营（原料 → 加工 → 出售 → 批量发货）

**规则要点**：`produce` 一次事务改原料与成品两行；`buy`/`sell` 同时结算钱包与库存；`CONSTRAINT` 守住库存/金币非负；`ship_all(owner)` 是 0.4 受限批量写 E1 的典型：`REQUIRES` 有多个解、`EFFECTS` 全是 `add`/`del`（没有 `set`），于是每个解依次执行，但整批只提交一次、只推进一次 `revision`。

```bash
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc \
  --command produce --args '{"owner":1,"recipe":1}' --execute --save-out tests-v0.4/.tmp-ws1.json
# ~ Stock[1,"flour"]: amount: 0 -> 1
# ~ Stock[1,"wheat"]: amount: 3 -> 2
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc \
  --command produce --args '{"owner":1,"recipe":2}' --execute \
  --save-in tests-v0.4/.tmp-ws1.json --save-out tests-v0.4/.tmp-ws2.json
# ~ Stock[1,"bread"]: amount: 0 -> 2
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc \
  --command sell --args '{"owner":1,"kind":"bread","qty":2}' --execute \
  --save-in tests-v0.4/.tmp-ws2.json --save-out tests-v0.4/.tmp-ws3.json
# ~ Stock[1,"bread"]: amount: 2 -> 0
# ~ Wallet[1]: gold: 10 -> 26

# 批量发货：3 张订单一次事务搬成 3 条 Shipment，revision 只 +1（3 → 4）
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc \
  --command ship_all --args '{"owner":1}' --execute \
  --save-in tests-v0.4/.tmp-ws3.json --save-out tests-v0.4/.tmp-ws4.json
# committed: ship_all -> ShipAll revision 3 -> 4
#   - Order: [[101,1,"bread"],[102,1,"bread"],[103,1,"flour"]]
#   + Shipment: [[101,1,"bread"],[102,1,"bread"],[103,1,"flour"]]

# 买不起 → 不可用（守卫不满足，状态不变）
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/workshop/system.chalk --content examples-v0.4/workshop/content.chalkc \
  --command buy --args '{"owner":1,"kind":"bread","qty":99}' --execute \
  --save-in tests-v0.4/.tmp-ws4.json
# UNAVAILABLE (gold >= (price * qty))
```

### `darkhand/` — 暗牌对决（隐藏手牌 / 按视角裁剪）

**规则要点**：`CardState` 表声明 `VISIBLE WHEN faceup = true OR owner = VIEWER OR owner = 0`：牌堆（owner=0）与摊亮的牌人人可见，手牌只有 `VIEWER` 本人可见。读路径（`query` / 表读取 / 视图 / 规则 / `prove`）按视角过滤，写路径（`REQUIRES` / `EFFECTS`）始终是全量系统模式。摊牌前 `Higher` 规则对任何玩家视角都查不到（对手暗牌被裁剪）；摊牌后两人才都可见并用规则判大小。

```bash
# 发牌：甲抽到 7（card=2），乙抽到 9（card=3），均为暗牌
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --command draw --args '{"player":1,"card":2}' --execute --save-out tests-v0.4/.tmp-dh1.json
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --command draw --args '{"player":2,"card":3}' --execute \
  --save-in tests-v0.4/.tmp-dh1.json --save-out tests-v0.4/.tmp-dh2.json

# 甲（--viewer 1）只能看到牌堆 1/4 和自己的牌 2，看不到乙的牌 3
node src/cli.js query --lang 0.4 --viewer 1 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --save-in tests-v0.4/.tmp-dh2.json \
  --query "SELECT * FROM CardState ORDER BY card"
# 1 | 0 | false / 2 | 1 | false / 4 | 0 | false   (rows: 3/3)

# 乙（--viewer 2）看到牌堆 1/4 和自己的牌 3；裁判（--viewer '*'）看到全部 4 行
# 省略 --viewer → 失败关闭：E_ARG_MISSING（模型声明了 VISIBLE WHEN）

# 进入摊牌阶段 → 双方依次摊亮 → Higher 判定 2 号玩家（9 点）胜 1 号玩家（7 点）
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --command start_show --args '{}' --execute \
  --save-in tests-v0.4/.tmp-dh2.json --save-out tests-v0.4/.tmp-dh3.json
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --command reveal --args '{"player":1,"card":2}' --execute \
  --save-in tests-v0.4/.tmp-dh3.json --save-out tests-v0.4/.tmp-dh4.json
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --command reveal --args '{"player":2,"card":3}' --execute \
  --save-in tests-v0.4/.tmp-dh4.json --save-out tests-v0.4/.tmp-dh5.json
node src/cli.js query --lang 0.4 --viewer 1 \
  --system examples-v0.4/darkhand/system.chalk --content examples-v0.4/darkhand/content.chalkc \
  --save-in tests-v0.4/.tmp-dh5.json --query "SELECT * FROM Higher"
# winner:Int | loser:Int
# 2 | 1
```

> 说明：`darkhand` 的 `--viewer 1` / `--viewer 2` 是数字（列 `owner` 为 `Int`）；若要把视角做成字符串，把 `owner` 列换成 `String`（如 `"alice"`）即可，`VISIBLE WHEN` 不用改。可见性是**读路径裁剪**，不是加密隔离；裁判视角 `"*"`、写路径与存档永远是全量。

### 0.4 示例集的边界（如实）

1. **不是实时游戏引擎**：没有自动回合推进、定时器、事件循环或帧更新；阶段机用数据列 + 显式 `COMMAND` 表达（如 `darkhand` 的 `start_show` / `settle`）。
2. **不是图形/网络/输入输出框架**：没有渲染、动画、音频、联机匹配或 UI 布局；CLI / Workbench / MCP Server 只是宿主入口。
3. **隐藏信息只做读路径裁剪**：`VISIBLE WHEN` 不是密码学隔离，裁判/宿主始终可见全量；写路径（`REQUIRES`/`EFFECTS`）与存档/重放按全量系统模式（规范 A.4 / A.5）。
4. **聚合只在视图/查询层**：`SUM` / `COUNT` / `MIN` / `MAX` / `PRODUCT` 不能直接进规则与操作，需经 `VIEW` 间接引用（`HandTotal` / `StockTotal`）。
5. **写操作有范围**：一次 `OPERATION` 只能改存档表（`add`/`del`/`set`；`set` 不能改键列）；批量写 E1 要求效果全是 `add`/`del` 不能含 `set`；`RANDOM` 只在 `WHERE` 里求值，搭配种子/存档保证确定性重放。
6. **随机与洗牌由数据给定**：没有内置洗牌原语；示例用固定牌表/初始内容包保持可重放。
7. **无 NULL、无浮点精确小数**：类型为 `Int` / `Float` / `String` / `Bool` / `ENUM`；涉及金钱/精确计分建议用 `Int`。
8. **对外口径**：0.4 仍是「内部发布，对外发行准备中；BL-40 外部评审签字未执行」，不是 1.0。

### 自己写一个新游戏：五步循环

1. **设计数据** → `TABLE`（棋盘尺寸、牌表、配方、价目、方向表等只读设计数据）。
2. **可变状态** → `SAVE TABLE`（棋子、手牌、库存、钱包、阶段……每张表必须声明一个键：`PRIMARY KEY` 或 `KEY (...)`）。
3. **派生关系** → `VIEW`（聚合/连接）与 `RULE`（合法性、胜负、牌型、可达性）；需要复用目标片段时写 `MACRO`；条件分支用 `IF / ELSE IF / ELSE` 或 0.4 `OR`。
4. **动作** → `OPERATION`：`REQUIRES` 守卫（失败 = 不可用且状态不变）、`WHERE` 计算、`EFFECTS` 写回（`add`/`del`/`set`，整笔事务原子提交）；`COMMAND` 映射对外动词；真不变量放 `CONSTRAINT`。
5. **初始数据与验证** → `CONTENT PACK` 文件写 `Table: (...);`；依次跑 `validate` → `query`（看规则/视图）→ `run --dry-run` → `run --execute --save-out`。语法细节见 [CHALK-TUTORIAL.md](../../docs/CHALK-TUTORIAL.md) 与规范卷 A [CHALK-SPEC-v0.4.md](../../docs/spec/CHALK-SPEC-v0.4.md)（A.2–A.17）。

## 说明

- **依赖 `lib/`**：`minesweeper` 通过相对路径 `../../lib/grid.chalk` / `../../lib/geo.chalk` 导入仓库根的标准库模板，**不自动装载**；按 vendored 约定可将 `lib/<topic>.chalk` 复制进项目后改导入路径。库约定与四主题见 [lib/README.md](../lib/README.md)。`tictactoe/`、`five-games/` 与 `gomoku/` / `blackjack/` / `workshop/` / `darkhand/` 不依赖 `lib/`。
- **版本门控**：扫雷与 0.4 井字棋在 0.3 / 0.1 下分别因限定模板名（需要 0.4）与顶层 `MACRO`（`E_PARSE_UNEXPECTED`）被拒；0.3 井字棋在 0.2 下因字段块形参 `$fields`（需要 0.3）被拒；`gomoku` 在 0.3 / 0.1 下因顶层 `MACRO` 报 `E_PARSE_UNEXPECTED`；`darkhand` 在 0.3 / 0.1 下因 `VISIBLE WHEN` 报 `E_PARSE_EXPECTED`（需要语言版本 0.4）；`blackjack` 在 0.1 下因 `IF / ELSE IF` 报 `E_PARSE_EXPECTED`。
- **验证**：`node tests-v0.4/run.js` 的 T-60-02（minesweeper）、T-60-03（tictactoe 0.4）、T-60-04（tictactoe 0.3）、T-62-01…05（五类游戏 0.4 示例）与 T-64-01…05（0.4 示例集 gomoku / blackjack / workshop / darkhand + 记录同步）对上述流程做机器断言；规范条款见 [CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md) 卷 A（A.12 `MACRO`、A.14 `OR`、A.15 批量写、A.16 标准库）。
- **五游戏示例快速运行**（在仓库根执行）：

```bash
# 例：俄罗斯方块 validate + 落块命令（其余四游戏同目录形态：tetris / xiangqi / chess / doudizhu / zhajinhua）
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/five-games/tetris/system.chalk \
  --content examples-v0.4/five-games/tetris/content.chalkc
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/five-games/tetris/system.chalk \
  --content examples-v0.4/five-games/tetris/content.chalkc \
  --command drop_cmd --args '{"id":1}' --execute --json
```
