# 案例三：任务系统（quest）

> 对应：`docs/archive/plans/GRL-PROJECT-PLAN.md` §6.1 案例三、§6.3 A9；R5-1 三案例完整版。
> 文件：`system.chalk`（模型）、`content.chalkc`（主内容包）、`content-have5.chalkc` / `content-prereq.chalkc` / `content-bad-reward.chalkc`（分支夹具）、本文件。
> 可复跑演示：`node scripts/demo-three-cases.js`（固定种子 `20261227`，覆盖接取/重复拒绝/道具不足/完成成功/前置任务/回滚/重放/双跑一致）。

## 1. 场景

玩家（`Player`）接取任务（`Quest`）并交付任务：接取前校验等级（`min_level`）、未接取过、前置任务（`QuestPrereq`）均已完成；接取写入 `PlayerQuest`（`status="accepted"`、`progress=0`）；交付时校验需求物品（`QuestRequirement`）在背包中足量、任务处于 `accepted`、奖励物品当前不在背包中；`EFFECTS` 扣除需求物品（余量行保留）、增加金币、写入奖励物品行、把任务状态更新为 `completed` 并推进 `progress`。重复接取、重复交付、等级不足、前置未完成、道具不足一律 `UNAVAILABLE` 且零状态变化；异常奖励数据由约束兜底回滚。

## 2. 数据模型（`system.chalk`）

| 类别 | 名称 | 列 / 键 | 说明 |
|---|---|---|---|
| 静态表 | `Quest` | `id Int PRIMARY KEY`、`name String`、`min_level Int`、`reward_gold Int`、`reward_item Int`、`reward_qty Int` | 任务定义与奖励 |
| 静态表 | `QuestRequirement` | `quest_id Int`、`item_id Int`、`need_qty Int`，`KEY (quest_id, item_id)` | 任务需求；`SingleRequirementPerQuest` 约束保证每个任务至多一条需求行 |
| 静态表 | `QuestPrereq` | `quest_id Int`、`prereq_id Int`，`KEY (quest_id, prereq_id)` | 前置任务边：`(quest_id, prereq_id)` 表示接取 `quest_id` 前必须已 `completed` `prereq_id` |
| 静态表 | `Item` | `id Int PRIMARY KEY`、`name String`、`price Int` | 物品字典（奖励物品存在性校验） |
| 存档表 | `Player` | `id Int PRIMARY KEY`、`level Int`、`gold Int` | 玩家等级与金币 |
| 存档表 | `Inventory` | `player_id Int`、`item_id Int`、`quantity Int`，`KEY (player_id, item_id)` | 背包行；数量为 0 的存量行保留（不删除行） |
| 存档表 | `PlayerQuest` | `player_id Int`、`quest_id Int`、`status String`、`progress Int`，`KEY (player_id, quest_id)` | 任务状态：`"accepted"` / `"completed"` |
| 存档表 | `PlayerProgress` | `player_id Int`、`key String`、`value Int`，`KEY (player_id, key)` | 通用键值进度位（见 §6 说明） |

### 规则（派生关系）

| 规则 | 头 | 语义 |
|---|---|---|
| `QuestNotStarted(player, quest)` | 2 元 | `Player(player, _, _)`、`Quest(quest, _, _, _, _, _)`、`NOT EXISTS PlayerQuest(player, quest, _, _)` |
| `PrereqMissing(player, quest, prereq)` | 3 元 | `Player(player, _, _)`、`QuestPrereq(quest, prereq)`、`NOT EXISTS PlayerQuest(player, prereq, "completed", _)`（前置未完成） |
| `CanAccept(player, quest)` | 2 元 | `Player(player, level, _)`、`Quest(quest, _, min_level, _, _, _)`、`level >= min_level`、`QuestNotStarted(player, quest)`、`NOT EXISTS PrereqMissing(player, quest, _)` |
| `RequirementMissing(player, quest, item)` | 3 元 | `QuestRequirement(quest, item, need)`、`Inventory(player, item, have)`、`have < need`（有行但不足） |
| `RequirementAbsent(player, quest, item)` | 3 元 | `Player(player, _, _)`、`QuestRequirement(quest, item, _)`、`NOT EXISTS Inventory(player, item, _)`（完全没有该物品行） |
| `CanComplete(player, quest)` | 2 元 | `PlayerQuest(player, quest, "accepted", _)`、`NOT EXISTS RequirementMissing(player, quest, _)`、`NOT EXISTS RequirementAbsent(player, quest, _)` |

（`ruleRelations = 6`；`rules = 6` 条规则语句。）

### 约束

- `SingleRequirementPerQuest`：同一 `quest` 出现两个不同 `item` 的需求行 → 违反（内容包装载期即拒绝：`E_CONTENT_INVARIANT`，`data.constraint="SingleRequirementPerQuest"`）。
- `NonNegativeGold`：`Player(p, _, gold)` 且 `gold < 0` → 违反。
- `NonNegativeInventory`：`Inventory(p, i, q)` 且 `q < 0` → 违反（命令执行期 → `E_INVARIANT` 整事务回滚）。

### 操作 / 命令

**`accept_quest(player, quest)` → `AcceptQuest(player, quest)`**

- `REQUIRES`：`CanAccept(player, quest)`。
- `EFFECTS`：`add PlayerQuest(player, quest, "accepted", 0)`。

**`complete_quest(player, quest)` → `CompleteQuest(player, quest)`**

- `REQUIRES`：`CanComplete(player, quest)`、`Quest(quest, _, _, reward_gold, reward_item, reward_qty)`、`QuestRequirement(quest, item, need)`、`Inventory(player, item, have)`、`Player(player, _, gold)`、`PlayerQuest(player, quest, _, progress)`、`Item(reward_item, _, _)`、`NOT EXISTS Inventory(player, reward_item, _)`。
- `WHERE`：`remaining = have - need`、`new_gold = gold + reward_gold`、`new_progress = progress + 1`。
- `EFFECTS`：`set Inventory(player, item).quantity = remaining`；`set Player(player).gold = new_gold`；`add Inventory(player, reward_item, reward_qty)`；`set PlayerQuest(player, quest) { status = "completed", progress = new_progress }`。

## 3. 内容包

**主内容 `content.chalkc`**

```
CONTENT PACK "quest" VERSION 1;

Item: (1, "Potion", 10), (2, "Sword", 100);
Quest: (1, "Potion Delivery", 1, 50, 2, 1);
QuestRequirement: (1, 1, 5);
QuestPrereq: ;
Player: (1, 1, 50);
Inventory: (1, 1, 2);
PlayerQuest: ;
PlayerProgress: ;
```

初始：玩家 1 级、50 金、持有 2 个 Potion；任务 1 “Potion Delivery” 需 1 级、交 5 个 Potion，奖励 50 金 + 1 把 Sword（物品 2）。

**分支夹具**

| 文件 | 与主内容差异 | 用途 |
|---|---|---|
| `content-have5.chalkc` | `Inventory: (1, 1, 5)` | 恰好够交付 → 完成成功分支 |
| `content-prereq.chalkc` | 新增 `Item(3,"Shield",60)`、`Quest(2,"Warm Up",1,20,3,1)`、`QuestRequirement(2,1,1)`、`QuestPrereq: (1, 2)` | 前置任务未完成拒绝接取 / 完成前置后解锁 |
| `content-bad-reward.chalkc` | `Quest` 的 `reward_qty = -1` | 异常数据 → `NonNegativeInventory` 回滚分支 |

## 4. 完整流程与预期结果（与演示脚本输出一致）

### 4.1 主流程（`content.chalkc`，seed=20261227）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 1 | `workspace.open quest` | revision 0 | `contentPack={name:"quest",version:1}` |
| 2 | `query CanAccept / RequirementMissing / RequirementAbsent / CanComplete` | 初始派生关系 | `CanAccept=[[1,1]]`、`RequirementMissing=[[1,1,1]]`（持有 2 < 需要 5）、`RequirementAbsent=[]`、`CanComplete=[]` |
| 3 | `command.dryRun accept_quest(1,1)` | 可用 | `available=true`、`wouldDrawRng=false` |
| 4 | `command.execute accept_quest(1,1)` @rev0 | 提交 rev 0→1 | `PlayerQuest` 新增 `[1,1,"accepted",0]` |
| 5 | `command.execute accept_quest(1,1)` @rev1 | `UNAVAILABLE`（重复接取） | `failedGoal=CanAccept(player, quest)`（`QuestNotStarted` 不再成立），revision 保持 1 |
| 6 | `command.execute complete_quest(1,1)` @rev1 | `UNAVAILABLE`（道具不足） | `RequirementMissing` 命中 → `failedGoal=CanComplete(player, quest)`，revision 保持 1，`PlayerQuest` 未变 |

### 4.2 完成成功（`content-have5.chalkc`，seed=20261227）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 7 | `command.execute accept_quest(1,1)` @rev0 → `command.execute complete_quest(1,1)` @rev1 | 提交 rev 1→2 | `Inventory` 新增 `[1,2,1]`（Sword 奖励）；`Inventory(1,1).quantity 5→0`（余量行保留）；`Player.gold 50→100`；`PlayerQuest(1,1)` `"accepted"/0 → "completed"/1` |
| 8 | `command.execute complete_quest(1,1)` @rev2 | `UNAVAILABLE`（重复交付） | `failedGoal=CanComplete(player, quest)`，revision 保持 2 |
| 9 | `save.save` @rev2 → `save.replay` | 重放一致 | `checksum=fnv1a:ae616e8e`、`actionLog=2` 条、`rng={"seed":20261227,"state":20261227}`；`steps=2`、`revision=2`、`verified.factsPerStep=true` |
| 10 | 双跑（新工作区同种子同命令序列） | 存档字节一致 | `quest-a.save.json` 与 `quest-b.save.json` 逐字节相同（1340 字节） |

### 4.3 前置任务分支（`content-prereq.chalkc`，seed=20261227）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 11 | `query CanAccept / PrereqMissing` | 初始派生关系 | `CanAccept=[[1,2]]`（仅任务 2 可接）、`PrereqMissing=[[1,1,2]]` |
| 12 | `command.execute accept_quest(1,1)` @rev0 | `UNAVAILABLE`（前置未完成） | `failedGoal=CanAccept(player, quest)`，revision 保持 0 |
| 13 | `command.execute accept_quest(1,2)` @rev0 | 提交 rev 0→1 | `PlayerQuest` 新增 `[1,2,"accepted",0]` |
| 14 | `command.execute complete_quest(1,2)` @rev1 | 提交 rev 1→2 | `Inventory(1,1) 2→1`；`Player.gold 50→70`；新增 `Inventory [1,3,1]`（Shield）；`PlayerQuest(1,2) → "completed"/1` |
| 15 | `query CanAccept / PrereqMissing` | 任务 1 解锁 | `CanAccept=[[1,1]]`、`PrereqMissing=[]` |
| 16 | `command.execute accept_quest(1,1)` @rev2 | 提交 rev 2→3 | `PlayerQuest=[[1,1,"accepted",0],[1,2,"completed",1]]` |
| 17 | `command.execute complete_quest(1,1)` @rev3 | `UNAVAILABLE`（道具不足：持有 1 < 需 5） | `failedGoal=CanComplete(player, quest)`，revision 保持 3 |

### 4.4 回滚分支（`content-bad-reward.chalkc`）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 18 | `command.execute accept_quest(1,1)` @rev0 → `command.execute complete_quest(1,1)` @rev1 | `E_INVARIANT` 整事务回滚 | `EFFECTS` 写入 `Inventory(1,2,-1)` 违反 `NonNegativeInventory` → `constraint=NonNegativeInventory`；`Inventory=[[1,1,5]]`、`Player=[[1,1,50]]`、`PlayerQuest=[[1,1,"accepted",0]]` 均未变，revision 保持 1 |
| 19 | `save.save` @rev1 → `save.replay` | 失败命令不入日志 | `actionLog=1` 条（仅 `accept_quest`）、`revision=1`、`steps=1` |

## 5. 需求条款对照（企划书 §6.1 案例三）

| 要求 | 落点 | 证据 |
|---|---|---|
| 接取条件（等级） | `CanAccept` 的 `level >= min_level` | `tests/run.js` `R5-1: quest prereq gate unlock and level gate`（`min_level=2`、玩家 `level=1` → `CanAccept=[]`、`PrereqMissing=[]`、`accept_quest` `UNAVAILABLE` 且 `failedGoal` 含 `CanAccept`、零状态变化） |
| 接取条件（前置任务） | `QuestPrereq` + `PrereqMissing` + `CanAccept` 的 `NOT EXISTS PrereqMissing(...)` | 前置分支步骤 11/12（`PrereqMissing=[[1,1,2]]` → 接取任务 1 `UNAVAILABLE`） |
| 前置任务未完成时不可接取 | 同上 | 前置分支步骤 12；完成任务 2 后步骤 15/16 解锁并可接取 |
| 任务状态更新 | `PlayerQuest.status`：`accept` 写 `"accepted"`；`complete` 写 `"completed"` 且 `progress + 1` | 主流程步骤 4；完成分支步骤 7 diff |
| 完成进度检查 | `RequirementMissing` / `RequirementAbsent` / `CanComplete`；`EFFECTS` 写 `progress = progress + 1` | 主流程步骤 2/6（2 < 5 → 不可完成）；完成分支步骤 7（`progress 0→1`）；前置分支步骤 17 |
| 发放奖励 | `CompleteQuest` 的 `set Player.gold` + `add Inventory(reward_item, reward_qty)`；奖励物品存在性由 `Item(reward_item, _, _)` 静态校验 | 完成分支步骤 7 diff（gold +50、Sword×1）；前置分支步骤 14（gold +20、Shield×1） |
| 重复领取拒绝 | `CanComplete` 首原子 `PlayerQuest(..., "accepted", _)`；`AcceptQuest` 的 `QuestNotStarted` | 主流程步骤 5（重复接取 `UNAVAILABLE`）；完成分支步骤 8（重复交付 `UNAVAILABLE`）；前置分支步骤 17 |

## 6. 边界、偏差与已知限制

- **奖励物品已在背包时无法交付**：`add Inventory(player, reward_item, reward_qty)` 受主键 `(player_id, item_id)` 限制且引擎不 upsert（ADR-0015），因此 `CompleteQuest` 的 `REQUIRES` 显式加了 `NOT EXISTS Inventory(player, reward_item, _)`，把“已拥有奖励物品”提前变成 `UNAVAILABLE`（`tests/run.js` `reward item already owned -> unavailable` 用例）。若需要“奖励叠加”，属语义变更（见 `docs/archive/phase-reports/R6.md` BL-03）。
- **每个任务至多一条需求行**：`SingleRequirementPerQuest` 约束把“多物品需求”限制为“每任务一件需求物品”；`CompleteQuest` 也按单需求编写（`QuestRequirement` 单行绑定）。多需求需要集合效果/多条 `add`（R6 BL-03 相关）。
- **`PlayerProgress` 是保留的键值位**：该存档表按企划书 §6.1 声明并随存档保存/校验/分页读取，但当前规则与操作不读写它；“进度”由 `PlayerQuest.progress` 与 `Inventory.quantity` 表达。它**没有任何隐藏语义**，也不参与任何伪内置概念。
- **`QuestPrereq` 是 R5-1 新增的静态表**：R1 冻结模型只有 `Quest`/`QuestRequirement`/`Item`/`Player`/`Inventory`/`PlayerQuest`/`PlayerProgress`；为满足企划书 §6.1 “前置任务未完成时不可接取”，R5-1 增加通用静态表 `QuestPrereq(quest_id, prereq_id)` 与两条规则（`PrereqMissing`、`CanAccept` 追加一个 `NOT EXISTS`），未改任何语言语义或既有规则/操作。主内容包 `QuestPrereq: ;` 无行时，原有行为与 R1 测试一致。
- **`progress` 只按交付次数 +1**：无分步目标/计数收集；多阶段任务可用多条 `QuestRequirement` 或不支持（见上条）。
- **`status` 是开放字符串**：`PlayerQuest.status` 为 `String` 列，当前仅用 `"accepted"`/`"completed"`；`QuestNotStarted`/`CanComplete` 以常量原子约束语义。
- **等级不足目前无内置分支**：`CanAccept` 不满足（等级或前置）都归为同一 `UNAVAILABLE`；可通过 `analyze.explainUnavailable` 查看失败目标。

## 7. 复跑

```powershell
# 整案例脚本化演示（含接取/重复拒绝/道具不足/完成成功/前置任务/回滚/重放/双跑一致）
node scripts/demo-three-cases.js

# CLI 手动复跑（在仓库根）
node src/cli.js validate --system examples/quest/system.chalk --content examples/quest/content.chalkc --json
node src/cli.js run --system examples/quest/system.chalk --content examples/quest/content.chalkc --command accept_quest --args '{"player":1,"quest":1}' --execute --expected-revision 0 --request-id q-1 --save-out tests/.tmp-quest-acc.json --json
node src/cli.js run --system examples/quest/system.chalk --content examples/quest/content.chalkc --command complete_quest --args '{"player":1,"quest":1}' --save-in tests/.tmp-quest-acc.json --dry-run --json

# 完成成功分支（content-have5 夹具）
node src/cli.js run --system examples/quest/system.chalk --content examples/quest/content-have5.chalkc --command accept_quest --args '{"player":1,"quest":1}' --execute --expected-revision 0 --request-id q-h1 --save-out tests/.tmp-quest-h1.json --json
node src/cli.js run --system examples/quest/system.chalk --content examples/quest/content-have5.chalkc --command complete_quest --args '{"player":1,"quest":1}' --save-in tests/.tmp-quest-h1.json --execute --expected-revision 1 --request-id q-h2 --save-out tests/.tmp-quest-h2.json --json
node src/cli.js query --system examples/quest/system.chalk --content examples/quest/content-have5.chalkc --query "SELECT player_id, quest_id, status, progress FROM PlayerQuest" --save-in tests/.tmp-quest-h2.json --json
node src/cli.js replay --system examples/quest/system.chalk --content examples/quest/content-have5.chalkc --save tests/.tmp-quest-h2.json --json

# 自动化回归
node tests/run.js
```

（CLI 手动复跑会在 `tests/` 下写出 `tests/.tmp-quest-*.json` 临时存档，用完可自行删除。）
