# 案例一：购买物品（buy-item）

> 对应：`docs/archive/plans/GRL-PROJECT-PLAN.md` §6.1 案例一、§6.3 A9；R5-1 三案例完整版。
> 文件：`system.chalk`（模型）、`content.chalkc`（内容包）、本文件。
> 可复跑演示：`node scripts/demo-three-cases.js`（固定种子 `20261227`，覆盖本案例全部成功/失败/回滚/重放分支，输出见 R5.md §5）。

## 1. 场景

玩家（`Player`）用金币（`gold`）向商店购买物品（`Item`）：校验物品存在、数量为正、金币足够；扣款并在背包（`Inventory`）新增一行；同一玩家对同一物品已持有时再次购买，`add` 撞主键 → `E_EFFECT_KEY_EXISTS`，整事务回滚（**不累加、不 upsert**，ADR-0015）；任一 `REQUIRES` 不满足 → `UNAVAILABLE` 且零状态变化。

## 2. 数据模型（`system.chalk`）

| 类别 | 名称 | 列 / 键 | 说明 |
|---|---|---|---|
| 静态表 | `Item` | `id Int PRIMARY KEY`、`name String`、`price Int` | 商店目录，只读，不落入存档 |
| 存档表 | `Player` | `id Int PRIMARY KEY`、`level Int`、`gold Int` | 玩家余额 |
| 存档表 | `Inventory` | `player_id Int`、`item_id Int`、`quantity Int`，`KEY (player_id, item_id)` | 背包行；同一 (玩家, 物品) 只能有一行 |

- 规则 `Owned(player, item, quantity)`：`Inventory(player, item, quantity)` 且 `quantity > 0`（派生“实际持有”关系；数量为 0 的存量行不算持有）。
- 约束 `NonNegativeGold`：`Player(p, _, gold)` 且 `gold < 0` → 违反。
- 约束 `NonNegativeQuantity`：`Inventory(p, i, q)` 且 `q < 0` → 违反。
- 操作 `BuyItem(player: Int, item: Int, quantity: Int)` / 命令 `buy(...)`：
  - `REQUIRES`：`Player(player, _, gold)`、`Item(item, _, price)`、`quantity > 0`、`gold >= price * quantity`。
  - `WHERE`：`total = price * quantity`。
  - `EFFECTS`：`set Player(player).gold = gold - total`；`add Inventory(player, item, quantity)`。

## 3. 内容包（`content.chalkc`）

```
CONTENT PACK "buy-item" VERSION 1;

Item: (1, "Potion", 10), (2, "Sword", 100);
Player: (1, 1, 50);
Inventory: ;
```

初始状态：`Player = [[1,1,50]]`（1 级、50 金）；`Inventory = []`。

## 4. 完整流程与预期结果（与演示脚本输出一致）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 1 | `workspace.open`（seed=20261227） | revision 0 | `contentPack={name:"buy-item",version:1}` |
| 2 | `table.read Player / Inventory`、`query.run Owned` | 初始空 | `Player=[[1,1,50]]`、`Inventory=[]`、`Owned=[]` |
| 3 | `command.dryRun buy(1,1,3)` | 可用、不消耗 RNG、不改 revision | `available=true`、`bindings={"gold":50,"price":10}`、`wouldDrawRng=false`、`revision=0` |
| 4 | `command.execute buy(1,1,3)` @rev0 | 提交 rev 0→1 | `Inventory` 新增 `[1,1,3]`；`Player.gold 50→20`（`total = 10*3 = 30`） |
| 5 | `query.run SELECT player, item, quantity FROM Owned` | 派生关系可见 | `[[1,1,3]]` |
| 6 | `command.dryRun buy(1,2,1)` | `UNAVAILABLE`，revision 不变 | `failedStage=requires`、`failedGoal=gold >= (price * quantity)`（20 < 100） |
| 7 | `command.execute buy(1,1,0)` @rev1 | `UNAVAILABLE` | `failedGoal=quantity > 0`，revision 保持 1 |
| 8 | `command.execute buy(1,9,1)` @rev1 | `UNAVAILABLE`（物品不存在） | `failedGoal=Item(item, _, price)`，revision 保持 1 |
| 9 | `command.execute buy(1,1,1)` @rev1 | `E_EFFECT_KEY_EXISTS` 整事务回滚 | gold 20≥10 已过 `REQUIRES`，先 `set Player.gold=10`，再 `add Inventory(1,1,1)` 撞主键 → 回滚为 `Player=[[1,1,20]]`、`Inventory=[[1,1,3]]`、rev 保持 1 |
| 10 | `save.save` @rev1 | 写存档 | `checksum=fnv1a:ea0c1f59`、`actionLog=1` 条、`rng={"seed":20261227,"state":20261227}`（无 `RANDOM`，种子固定但不消耗） |
| 11 | `save.replay` | 重放一致 | `steps=1`、`revision=1`、`verified={steps:1,tables:["Inventory","Player"],rng:true,revision:true,actionLog:true,factsPerStep:true}` |
| 12 | 双跑（新工作区同种子同命令序列） | 存档字节一致 | `buy-a.save.json` 与 `buy-b.save.json` 逐字节相同（691 字节） |

## 5. 需求条款对照（企划书 §6.1 案例一）

| 要求 | 落点 | 证据 |
|---|---|---|
| 商品存在 | `REQUIRES` 的 `Item(item, _, price)` 原子；无行使 `REQUIRES` 失败 | 演示步骤 8 `failedGoal=Item(item, _, price)`；`tests/run.js` 未绑定/不可用用例 |
| 数量 > 0 | `REQUIRES quantity > 0` | 演示步骤 7 `failedGoal=quantity > 0` |
| 金币足够 / 余额不足不扣款 | `REQUIRES gold >= price * quantity`；失败在 `EFFECTS` 之前中止 | 演示步骤 6（`gold 20 < 100`，dry-run 报 `failedGoal=gold >= (price * quantity)`）；`tests/run.js` `case buy-item: full verification flow` 的 `un1` 断言 `failedGoal` 含 `gold` 且状态未变 |
| 扣金币 | `WHERE total = price * quantity`；`set Player(player).gold = gold - total` | 演示步骤 4 diff |
| 背包新增行 | `add Inventory(player, item, quantity)` | 演示步骤 4 diff 的 `Inventory.added` |
| 已存在时 `add` 键冲突 → `E_EFFECT_KEY_EXISTS` 整事务回滚、不累加不 upsert | 主键 `KEY (player_id, item_id)` + 引擎事务回滚 | 演示步骤 9（gold 已先被改为 10，回滚后仍为 20） |
| 不满足时 `UNAVAILABLE` 且零状态变化 | 运行时 `REQUIRES` 失败返回 `kind:"unavailable", code:"UNAVAILABLE"`，不改表、不写日志、不推进 revision、不消耗 RNG | 演示步骤 6/7/8；`tests/run.js` 断言失败前后 `Player`/`Inventory` 行一致 |

## 6. 边界、偏差与已知限制

- **不做 upsert/累加**：重复购买同一物品是“键冲突回滚”而不是“数量相加”。这是 ADR-0015 的固定语义；如需累加/upsert 属语义变更，见 `docs/archive/phase-reports/R6.md` BL-03。
- **`Item` 无 `type` 列**：企划书 §6.1 的示例列写 `(id、name、price、type)`；R1 冻结的示例模型为 `(id、name、price)`，`type` 未建模（当前规则/操作均不依赖分类字段）。属示例级偏差，不影响语言表达力；如需分类可在 `Item` 增加 `type String` 列并由内容包提供。
- **余额不足由 `REQUIRES` 拦截**：`gold` 与 `price` 为购买前读值；多步扣款/计入需用多个 `set` 表达（当前只有一个扣款点）。
- **约束是兜底**：`NonNegativeGold`/`NonNegativeQuantity` 只在异常数据（例如内容包给出负金币）时触发；打开工作区时内容包违反约束会报 `E_CONTENT_INVARIANT`。
- **静态表只读**：`Item` 是静态表，任何规则/操作 `EFFECTS` 写静态表会在装载期被 `E_WRITE_STATIC` 拒绝；`Item` 行不会出现在存档 JSON 中。

## 7. 复跑

```powershell
# 整案例脚本化演示（含失败/回滚/重放/双跑一致性）
node scripts/demo-three-cases.js

# CLI 逐步手动复跑（在仓库根；输出为 Host 统一 13 键信封）
node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --json
node src/cli.js dry-run  --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}' --json
node src/cli.js run      --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}' --execute --expected-revision 0 --request-id buy-1 --save-out tests/.tmp-buy.save.json --json
node src/cli.js query    --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --query "SELECT player, item, quantity FROM Owned" --save-in tests/.tmp-buy.save.json --json
node src/cli.js replay   --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --save tests/.tmp-buy.save.json --json

# 自动化回归
node tests/run.js
```

（CLI 手动复跑会在 `tests/` 下写出临时存档 `tests/.tmp-buy.save.json`，用完可自行删除。）
