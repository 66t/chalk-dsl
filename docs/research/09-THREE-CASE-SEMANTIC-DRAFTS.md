# R0 文档 9：三个必验案例的语义稿与六类适配性分析

> 状态：R0 工作稿 v0.2（2026-12-27 整改：去占位/未绑定变量、按 ADR-0015 改为 R1 单行效果、补 diff/约束/回滚、新增六类适配性分析）
> 对应计划：R0-9、需求 B 三个必验案例、需求 A 六类验证案例（企划书 §6.2）
> 说明：示例采用候选 A（SQL 风）的概念外观，**不是最终语法**；词法/关键字表由 R1-M0 冻结。语义以文档 2–4、ADR-0006/0015 与规范 v0.9-draft5 为准。所有示例不得新增游戏专用关键字。
> 证据等级：本文都是**纸面语义推演**，不是已运行验证；凡写“成功/失败/回滚”均为期望语义，未在本轮执行。

---

## 0. 统一建模约定

【建议】为控制篇幅，三个案例共享以下约定：

- **类型**：`Int`、`Float`、`Bool`、`String`；枚举可用 `ENUM`，示例为便于评审用字符串字面量（如 `"accepted"`），精确枚举语法由 R1-M0 冻结；`Bool` 比较按 `SPEC-TYPE-008`。
- **表行匹配**：`Table(col1, col2, ...)` 的参数个数必须与表列数一致；`_` 是匿名变量，不参与绑定唯一性检查。
- **规则安全域**：规则头中的每个变量都必须由正原子、有限域/范围或算术绑定（`SPEC-RULE-003`）；否定目标中的变量必须已被约束（`SPEC-RULE-004`）。规则是闭关系；依赖外部入参的判定写在 `OPERATION.REQUIRES`。
- **修改**：只在操作的 `EFFECTS` 中使用单行 `add/del/set`（ADR-0015 Accepted）；一个 `set` 效果可同时更新命中行的多个列，仍视为对同一 `(表, 功能键)` 的一次写入（规范 `SPEC-TX-012` 澄清）；同一操作内同一 `(表, 功能键)` 不得被两个效果写入。
- **`add` 键冲突**：必须失败并返回 `E_EFFECT_KEY_EXISTS`，**不覆盖、不累加、不提供 upsert**；需要累加/集合效果属于 R2 之前另立 ADR 的事项（ADR-0015）。
- **数量为 0 的行**：不会自动删除，需显式 `del`（`SPEC-TX-014`）；本稿案例选择**保留 0 行**。
- **约束**：`CONSTRAINT` 的查询体返回违规元组（有任意一行即违反）；违反时整体回滚并报 `E_INVARIANT`（`SPEC-CON-002`）。
- **纯函数**：不假设内置 `max/min`；需要“至少 1 点伤害”等语义时，用带互斥守卫的多条规则表达。
- **`REQUIRES` 绑定导出**：`REQUIRES` 中命名的变量导出到 `WHERE`；被 `WHERE`/`EFFECTS` 引用的变量必须已由操作参数或 `REQUIRES` 绑定；若出现多组不同绑定则报 `E_AMBIGUOUS_BINDING`（`SPEC-TX-010/011`）。

---

## 1. 案例一：购买物品（Item / Player / Inventory / BuyItem）

### 1.1 静态表（内容包提供行）

```
TABLE Item {
    id     Int PRIMARY KEY
    name   String
    price  Int
}
```

内容包行（示意）：

```
Item: (1, "Potion", 10), (2, "Sword", 100)
```

### 1.2 存档表

```
SAVE TABLE Player {
    id    Int PRIMARY KEY
    level Int
    gold  Int
}

SAVE TABLE Inventory {
    player_id Int
    item_id   Int
    quantity  Int
    KEY (player_id, item_id)
}
```

初始实例：`Player(1, 1, 50)`，`Inventory` 为空。

### 1.3 规则与约束

```
RULE Owned(player, item, quantity) {
    Inventory(player, item, quantity)
    quantity > 0
}

CONSTRAINT NonNegativeGold {
    Player(p, _, gold), gold < 0        // 违规元组：gold < 0
}

CONSTRAINT NonNegativeQuantity {
    Inventory(p, i, q), q < 0           // 违规元组：q < 0
}
```

> `Owned` 是闭关系，只用于查询/展示“玩家拥有的正数量物品”；购买判定需要外部入参 `quantity`，放在 `OPERATION.REQUIRES` 中。

### 1.4 操作与命令

```
OPERATION BuyItem(player: Int, item: Int, quantity: Int) {
    REQUIRES {
        Player(player, _, gold)
        Item(item, _, price)            // Item 只有 3 列，参数个数一致
        quantity > 0
        gold >= price * quantity
    }
    WHERE {
        total = price * quantity        // price 由 REQUIRES 绑定并导出
    }
    EFFECTS {
        set Player(player).gold = gold - total
        add Inventory(player, item, quantity)
        // add 的键 (player,item) 已存在时：E_EFFECT_KEY_EXISTS，整个操作回滚（不累加）
    }
}

COMMAND buy(player: Int, item: Int, quantity: Int) -> BuyItem(player, item, quantity)
```

### 1.5 验证流程

| 步骤 | 输入（均带 `expectedRevision`） | 期望结果 |
|---|---|---|
| 1 | 初始状态 | `revision=0`，`Player(1,1,50)`，`Inventory` 空 |
| 2 | `BuyItem(1, 1, 3)` | 成功（3×10=30 ≤ 50）：`gold 50→20`，`Inventory` 增 `(1,1,3)`，`revision=1` |
| 3 | `BuyItem(1, 2, 1)` | `UNAVAILABLE`（100 > 当前 gold 20），状态/`revision`/日志不变 |
| 4 | `BuyItem(1, 1, 0)` | `UNAVAILABLE`（`quantity > 0` 失败），状态不变 |
| 5 | 再次 `BuyItem(1, 1, 1)` | `ERROR`：`E_EFFECT_KEY_EXISTS`（`add` 键冲突）；整事务回滚，`gold` 仍为 20、`Inventory(1,1)` 仍为 3、`revision=1`、无 diff/无日志 |
| 6 | 查询 `SELECT ... FROM Inventory JOIN Item ...` | 返回 `(1, "Potion", 3)` 等已购物品及数量 |
| 7 | 重放 `[BuyItem(1,1,3)]` | 从初始状态+日志得到相同存档、结果码、RNG 与 revision |

步骤 2 的期望 diff（稳定排序，仅展示变化）：

```
{
  table: "Player", changed: [ { key: (1), "gold": 50 -> 20 } ]
}
{
  table: "Inventory", added: [ (1, 1, 3) ]
}
```

### 1.6 语义问题与结论

| 编号 | 问题 | 结论 |
|---|---|---|
| B-1 | 重复购买（`add` 键已存在） | **已决（ADR-0015 Accepted，2026-12-27）**：`add` 键冲突失败（`E_EFFECT_KEY_EXISTS`），不隐式覆盖/累加，不提供 upsert；模型若想“拒绝购买并返回 UNAVAILABLE”，应在 `REQUIRES` 加 `NOT EXISTS Inventory(player, item, _)`；若需要“数量相加”，须等 R2 前集合效果/累加语义 ADR，R1 不得实现 |
| B-2 | `price` 在 `WHERE` 中如何绑定 | 已写清：`REQUIRES` 求得的命名变量导出到 `WHERE`；多组不同绑定报 `E_AMBIGUOUS_BINDING`（`SPEC-TX-010/011`） |
| B-3 | `total` 溢出/负数 | 有界算术：`price * quantity` 溢出报 `E_EVAL_OVERFLOW`，不静默截断（D6/`SPEC-TYPE-002`） |
| B-4 | 约束违反 | 回滚并报 `E_INVARIANT`（`SPEC-CON-002`） |

---

## 2. 案例二：回合制战斗（Character / Skill / PlayerCharacter / BattleState / UseSkill）

### 2.1 静态表

```
TABLE Character {
    id     Int PRIMARY KEY
    name   String
    max_hp Int
    max_mp Int
    atk    Int
    def    Int
    speed  Int
}

TABLE Skill {
    id      Int PRIMARY KEY
    name    String
    mp_cost Int
    power   Int
    kind    String        // 例如 "physical" / "magic"（数据，不是语言关键字）
}

TABLE TurnNext {
    battle_id    Int
    actor_id     Int
    next_actor_id Int
    KEY (battle_id, actor_id)
}
```

内容行示意：

```
Character: (1,"Hero",100,30,20,8,10), (2,"Slime",40,0,12,2,5)
Skill: (1,"Fireball",10,25,"magic"), (2,"Slash",0,15,"physical")
TurnNext: (1,1,2), (1,2,1)       // 本场战斗的行动顺序（数据，由内容/遭遇配置提供）
```

### 2.2 存档表

```
SAVE TABLE PlayerCharacter {
    battle_id Int
    actor_id  Int
    side      Int          // 0/1 阵营，仅是数据
    hp        Int
    mp        Int
    KEY (battle_id, actor_id)
}

SAVE TABLE BattleState {
    battle_id    Int PRIMARY KEY
    turn         Int
    mode         String    // "ACTION" | "END"（普通数据列，不是内置 PHASE）
    active_side  Int
    active_actor Int
}
```

初始战斗 `battle_id=1`：`PlayerCharacter(1,1,0,100,30)`、`PlayerCharacter(1,2,1,40,0)`、`BattleState(1,1,"ACTION",0,1)`。

> **与旧稿的差异**：不再存 `alive` 列，“存活”由 `hp > 0` 派生（规则/约束中判断）。原因：v1.0 同一 `(表, 功能键)` 只能被一个效果写入（`SPEC-TX-012`），若同时 `set hp` 和 `set alive` 会触发 `E_EFFECT_CONFLICT`；改为派生后状态一致且不会出现 `hp>0` 与 `alive` 互相矛盾。`BattleState.phase` 改名为 `mode`，避免与已删除的内置 `PHASE` 混淆（ADR-0015）。

### 2.3 规则与约束

```
RULE CanUseSkill(battle, actor, target, skill) {
    BattleState(battle, _, mode, active_side, active_actor)
    PlayerCharacter(battle, actor, actor_side, actor_hp, actor_mp)
    PlayerCharacter(battle, target, target_side, target_hp, _)
    Skill(skill, _, mp_cost, _, _)
    mode = "ACTION"
    actor = active_actor
    actor_side = active_side
    target_side <> actor_side
    actor_hp > 0
    target_hp > 0
    actor_mp >= mp_cost
}

CONSTRAINT HpNonNegative {
    PlayerCharacter(_, _, _, hp, _), hp < 0      // 违规元组：hp < 0
}
```

伤害推导（不用内置 `max`，用互斥守卫的两条规则表达“至少 1 点伤害”）：

```
RULE Damage(actor, target, skill, dmg) {
    Character(actor, _, _, _, atk, _, _)
    Character(target, _, _, _, _, def, _)
    Skill(skill, _, _, power, _)
    raw = atk + power - def
    raw > 0
    dmg = raw
}

RULE Damage(actor, target, skill, dmg) {
    Character(actor, _, _, _, atk, _, _)
    Character(target, _, _, _, _, def, _)
    Skill(skill, _, _, power, _)
    raw = atk + power - def
    raw <= 0
    dmg = 1
}
```

下一行动者（由 `TurnNext` 数据与存活判定推导；两名角色可跳过一名已死亡角色）：

```
RULE NextTurn(battle, actor, next_actor, next_side) {
    TurnNext(battle, actor, next_actor)
    PlayerCharacter(battle, next_actor, next_side, next_hp, _)
    next_hp > 0
}

RULE NextTurn(battle, actor, next_actor, next_side) {
    TurnNext(battle, actor, skipped)
    PlayerCharacter(battle, skipped, _, skipped_hp, _)
    skipped_hp <= 0
    TurnNext(battle, skipped, next_actor)
    PlayerCharacter(battle, next_actor, next_side, next_hp, _)
    next_hp > 0
}
```

> 说明：两名角色时 `NextTurn` 对每个 `actor` 至多一组绑定；更多角色与连续跳过需模型扩展规则（例如引入按 `speed` 排序的 `TurnOrder` 与递归），本稿不声称已覆盖。

### 2.4 操作与命令

```
OPERATION UseSkill(battle: Int, actor: Int, target: Int, skill: Int) {
    REQUIRES {
        CanUseSkill(battle, actor, target, skill)
        BattleState(battle, turn, _, _, _)
        PlayerCharacter(battle, actor, _, _, actor_mp)
        PlayerCharacter(battle, target, _, target_hp, _)
        Skill(skill, _, mp_cost, _, _)
        Damage(actor, target, skill, damage)
        NextTurn(battle, actor, next_actor, next_side)
    }
    WHERE {
        new_mp = actor_mp - mp_cost
        new_hp = target_hp - damage
    }
    EFFECTS {
        set PlayerCharacter(battle, actor) { mp = new_mp }
        set PlayerCharacter(battle, target) { hp = new_hp }
        set BattleState(battle) {
            turn = turn + 1,
            active_actor = next_actor,
            active_side = next_side
        }
    }
}

COMMAND use_skill(battle: Int, actor: Int, target: Int, skill: Int)
    -> UseSkill(battle, actor, target, skill)
```

> 本操作不写 `max(0, new_hp)`：v1.0 不假设内置 `max`。若目标 HP 小于伤害，`new_hp < 0` 会触发 `HpNonNegative` → `E_INVARIANT` 回滚，用来验证回滚路径；模型若希望“致死钳制为 0”，需用规则分支显式定义 `new_hp`（例如 `damage >= hp` 时 `new_hp=0`），或把 `HpNonNegative` 改为业务允许的约束，不能依赖隐藏的内置钳制。
> 多目标/AoE 技能需要集合效果，ADR-0015 已排除出 R1/v1.0；R1 由客户端对每个目标分步提交。

### 2.5 验证流程

初始 `revision=0`，激活行动者=1（side 0）。

| 步骤 | 输入 | 期望 |
|---|---|---|
| 1 | `UseSkill(1,1,2,2)`（Slash：mp 0，power 15；Hero atk 20，Slime def 2） | 成功：`damage = 20+15-2 = 33`，Slime `hp 40→7`；Hero `mp 30→30`；`turn 1→2`；`active_actor 1→2`，`active_side 0→1`；`revision=1` |
| 2 | 初始状态下 `UseSkill(1,2,1,2)` | `UNAVAILABLE`（`actor = active_actor` 失败：2≠1），状态不变 |
| 3 | 步骤 1 之后 `UseSkill(1,2,1,1)` | `UNAVAILABLE`（Slime `mp=0 < Fireball mp_cost=10`），状态不变 |
| 4 | 夹具：`PlayerCharacter(1,2,1,0,0)`，`active_actor=1`，再 `UseSkill(1,1,2,2)` | `UNAVAILABLE`（`target_hp > 0` 失败），状态不变 |
| 5 | 初始状态下 `UseSkill(1,1,2,1)`（Fireball：power 25，`damage=20+25-2=43`） | `new_hp = 40-43 = -3`；草稿先应用多列效果，随后 `HpNonNegative` 违反 → `E_INVARIANT`，整事务回滚；`mp` 仍 30、target hp 仍 40、turn 仍 1、revision 仍 0、无日志/无 RNG 消耗 |
| 6 | 重放步骤 1 并验证步骤 5 不写入日志 | 结果码/存档/RNG/revision 一致 |

步骤 1 的期望 diff：

```
{
  table: "PlayerCharacter",
  changed: [ { key: (1, 2), "hp": 40 -> 7 } ]
}
{
  table: "BattleState",
  changed: [ { key: (1), "turn": 1 -> 2, "active_actor": 1 -> 2, "active_side": 0 -> 1 } ]
}
```

### 2.6 语义问题与结论

| 编号 | 问题 | 结论 |
|---|---|---|
| BT-1 | 目标选择多行/多目标 | R1 只允许操作参数显式指定单个目标；批量目标属于集合效果，ADR-0015 排除出 R1/v1.0，R2 前另立 ADR；不得用过程体/循环绕过 |
| BT-2 | 伤害公式的 `max` 等纯函数 | 不假设内置 `max`；用互斥守卫规则表达下限（如 `Damage` 两条规则）或模型自定义规则；不得引入游戏专用函数（如 `d20`） |
| BT-3 | 回合/阶段状态 | 存于存档表普通列 `mode/turn/active_*`，由显式 `set` 修改；v1.0 不设内置 `PHASE`（ADR-0015） |
| BT-4 | 布尔比较 | 若模型保留 `alive: Bool`，用 `SPEC-TYPE-008` 允许的 `Bool` `=`/`<>`；本稿改为派生 `hp>0`，避免同一行多效果写入冲突 |
| BT-5 | 同一行多列更新 | 一次性 `set` 效果可更新同一行多列（规范 `SPEC-TX-012` 澄清）；不允许同一 `(表,键)` 两个 `set` 效果 |

---

## 3. 案例三：任务（Quest / QuestRequirement / PlayerQuest / PlayerProgress / AcceptQuest / CompleteQuest）

> **R1 子集范围**：R1 只实现“每个任务恰好 1 条需求”的接取/完成；多需求扣除、奖励叠加属于集合效果/upsert，ADR-0015 排除出 R1/v1.0，R2 前另立 ADR。本节不写“待定/二选一/累加”语义，所有行为按已决规则给出。

### 3.1 静态表

```
TABLE Quest {
    id          Int PRIMARY KEY
    name        String
    min_level   Int
    reward_gold Int
    reward_item Int
    reward_qty  Int
}

TABLE QuestRequirement {
    quest_id Int
    item_id  Int
    need_qty Int
    KEY (quest_id, item_id)
}
```

内容行示意：

```
Quest: (1, "Potion Delivery", 1, 50, 2, 1)   // 奖励 50 gold + Sword(2) × 1
QuestRequirement: (1, 1, 5)                  // 需要 5 个 Potion
```

（`Item` 表复用案例一：`(1,"Potion",10), (2,"Sword",100)`。）

### 3.2 存档表

```
SAVE TABLE Player {
    id    Int PRIMARY KEY
    level Int
    gold  Int
}

SAVE TABLE Inventory {
    player_id Int
    item_id   Int
    quantity  Int
    KEY (player_id, item_id)
}

SAVE TABLE PlayerQuest {
    player_id Int
    quest_id  Int
    status    String        // "accepted" | "completed"（数据；生产模型建议用 ENUM）
    progress  Int
    KEY (player_id, quest_id)
}

SAVE TABLE PlayerProgress {
    player_id Int
    key       String
    value     Int
    KEY (player_id, key)
}
```

> `PlayerProgress` 保留在模型中，用于其他通用进度计数；本 R1 子集的任务完成路径不改写它，进度写入 `PlayerQuest.progress`。

### 3.3 规则与约束

```
RULE QuestNotStarted(player, quest) {
    Player(player, _, _)                         // 正原子绑定 head 变量 player
    Quest(quest, _, _, _, _, _)
    NOT EXISTS PlayerQuest(player, quest, _, _)
}

RULE CanAccept(player, quest) {
    Player(player, level, _)
    Quest(quest, _, min_level, _, _, _)
    level >= min_level
    QuestNotStarted(player, quest)
}

RULE RequirementMissing(player, quest, item) {
    QuestRequirement(quest, item, need)
    Inventory(player, item, have)
    have < need
}

RULE RequirementAbsent(player, quest, item) {
    Player(player, _, _)                         // 正原子绑定 head 变量 player
    QuestRequirement(quest, item, _)
    NOT EXISTS Inventory(player, item, _)        // 缺行 = 数量不足，不隐式当 0
}

RULE CanComplete(player, quest) {
    PlayerQuest(player, quest, "accepted", _)
    NOT EXISTS RequirementMissing(player, quest, _)
    NOT EXISTS RequirementAbsent(player, quest, _)
}

CONSTRAINT SingleRequirementPerQuest {
    QuestRequirement(quest, item1, _),
    QuestRequirement(quest, item2, _),
    item1 <> item2                               // 违规元组：同一任务有多条需求
}

CONSTRAINT NonNegativeGold {
    Player(p, _, gold), gold < 0
}

CONSTRAINT NonNegativeInventory {
    Inventory(p, i, q), q < 0
}
```

> 无 NULL/缺行语义：`RequirementMissing` 无法绑定不存在的 `Inventory` 行，因此必须另有 `RequirementAbsent`；两者都不能把缺行隐式当 0（`SPEC-QUERY-020`）。`CanComplete` 检查所有需求既不缺失也不不足；但 R1 的 `CompleteQuest` 只处理单需求，故用 `SingleRequirementPerQuest` 约束保证数据满足单需求假设。

### 3.4 操作与命令

```
OPERATION AcceptQuest(player: Int, quest: Int) {
    REQUIRES {
        CanAccept(player, quest)
    }
    EFFECTS {
        add PlayerQuest(player, quest, "accepted", 0)
    }
}

OPERATION CompleteQuest(player: Int, quest: Int) {
    REQUIRES {
        CanComplete(player, quest)
        Quest(quest, _, _, reward_gold, reward_item, reward_qty)
        QuestRequirement(quest, item, need)
        Inventory(player, item, have)
        Player(player, _, gold)
        PlayerQuest(player, quest, _, progress)
        Item(reward_item, _, _)                  // 奖励物品必须存在于静态表
        NOT EXISTS Inventory(player, reward_item, _)
        // 仅当奖励物品尚未拥有时才执行 add（R1 不做“存在则累加”的 upsert）
    }
    WHERE {
        remaining    = have - need
        new_gold     = gold + reward_gold
        new_progress = progress + 1
    }
    EFFECTS {
        set Inventory(player, item).quantity = remaining
        set Player(player).gold = new_gold
        add Inventory(player, reward_item, reward_qty)
        set PlayerQuest(player, quest) {
            status = "completed",
            progress = new_progress
        }
    }
}

COMMAND accept_quest(player: Int, quest: Int) -> AcceptQuest(player, quest)
COMMAND complete_quest(player: Int, quest: Int) -> CompleteQuest(player, quest)
```

> 说明：
> - `add Inventory(player, reward_item, reward_qty)` 之前用 `NOT EXISTS Inventory(player, reward_item, _)` 显式保证键不存在；若奖励物品与需求物品相同或已拥有，`REQUIRES` 失败 → `UNAVAILABLE`（不写重复键，也不累加）。
> - 需求物品数量变为 0 时保留 `quantity=0` 行（`SPEC-TX-014`）；若模型想删行，必须另加显式 `del` 分支/操作，不能在 `set` 里隐式删除。
> - 单需求约束、奖励物品不存在的检查都放在规则/`REQUIRES`；R1 不提供集合效果，多需求任务在 R1 不能单事务完成。

### 3.5 验证流程

初始 `revision=0`：`Player(1,1,50)`，`Inventory(1,1,2)`，无 `PlayerQuest`。

| 步骤 | 输入 | 期望 |
|---|---|---|
| 1 | `AcceptQuest(1,1)` | 成功：新增 `PlayerQuest(1,1,"accepted",0)`，`revision=1` |
| 2 | 再次 `AcceptQuest(1,1)` | `UNAVAILABLE`（`QuestNotStarted` 被 `NOT EXISTS PlayerQuest` 否定），状态不变 |
| 3 | `CompleteQuest(1,1)`（Potion=2 < 5） | `UNAVAILABLE`（`RequirementMissing` 存在），无副作用 |
| 4 | 测试夹具将 `Inventory(1,1).quantity` 置为 5，再 `CompleteQuest(1,1)` | 成功：`remaining=0`（保留 0 行）；`gold 50→100`；新增 `Inventory(1,2,1)`；`PlayerQuest(1,1)` 变为 `status="completed", progress=1`；`revision=2` |
| 5 | 再次 `CompleteQuest(1,1)` | `UNAVAILABLE`（`PlayerQuest` 状态已非 `"accepted"`），状态不变 |
| 6 | 夹具：已有 `Inventory(1,2,1)`（奖励物品已存在）且任务可完成 | `UNAVAILABLE`（`NOT EXISTS Inventory(player, reward_item, _)` 失败），不累加、不扣物品、不改状态 |
| 7 | 回滚夹具：把 `Quest(1)` 的 `reward_qty` 改为 `-1` 后完成 | `add Inventory(1,2,-1)` 触发 `NonNegativeInventory` → `E_INVARIANT` 整体回滚；`Inventory(1,1)` 仍 5、`gold` 仍 50、`PlayerQuest` 仍 `"accepted"`、`revision` 不变、无日志 |
| 8 | 重放全流程（不含夹具篡改） | 每一步结果码/存档/RNG/revision 一致 |

步骤 4 的期望 diff：

```
{
  table: "Inventory",
  changed: [ { key: (1, 1), "quantity": 5 -> 0 } ],
  added:   [ (1, 2, 1) ]
}
{
  table: "Player",
  changed: [ { key: (1), "gold": 50 -> 100 } ]
}
{
  table: "PlayerQuest",
  changed: [ { key: (1, 1), "status": "accepted" -> "completed", "progress": 0 -> 1 } ]
}
```

### 3.6 语义问题与结论

| 编号 | 问题 | 结论 |
|---|---|---|
| Q-1 | 集合效果（按查询结果对多行 `set/del`） | **范围外**：ADR-0015 排除出 R1/v1.0，R2 前另立 ADR；本案例写为 R1 单需求子集，不依赖集合效果 |
| Q-2 | 数量为 0 保留行还是删行 | **已决**：`SPEC-TX-014` 规定不自动删除；本稿保留 0 行。若要删行需显式 `del`（另一操作/分支） |
| Q-3 | 多个需求物品的扣除 | R1 不支持单事务多需求扣除；`SingleRequirementPerQuest` 约束保证单需求；多需求任务完成推迟到 R2 集合效果 ADR |
| Q-4 | 任务奖励与背包累加 | **已决（ADR-0015）**：不提供 upsert/隐式累加；`NOT EXISTS Inventory(player, reward_item, _)` 显式检查，已拥有奖励则 `UNAVAILABLE`；累加语义进 R2 ADR |
| Q-5 | `RequirementAbsent` 的 `player` 未绑定 | 已修正：增加正原子 `Player(player, _, _)` 绑定 head 变量（`SPEC-RULE-003/004`） |
| Q-6 | 同一行多列更新 | 用单个 `set PlayerQuest(player, quest) { status=..., progress=... }` 效果完成，避免 `E_EFFECT_CONFLICT`（规范 `SPEC-TX-012` 澄清） |

---

## 4. 六类游戏适配性分析（需求 A / 企划书 §6.2）

> 证据等级：以下为 **R0 纸面表达力分析**，未写成可运行示例、未测试性能、未证明 v1.0 已覆盖；`R1`/`R2` 归属按 ADR-0015 与现有规范判断，最终覆盖清单由 R1/R2 计划确认。

| 类型 | 用统一关系/规则/操作如何表达（纸面） | 当前可表达切片（R1 计划） | 缺口 / 不覆盖（R1 之后） |
|---|---|---|---|
| 传统 RPG 属性 | 静态 `Character/Class/Race` 表描述基础值；存档表保存当前属性；规则按公式推导派生属性；操作做加点/装备替换 | `Int/Float/Bool` 属性、派生规则、单行 `set/add/del`、约束范围检查（如 HP/MP 非负） | 装备/状态带来的批量属性叠加、条件修正链需要多条规则/模板；无内置骰子公式；复杂条件效果组合未做规模验证 |
| 技能 | 静态 `Skill` 表（耗蓝、威力、类型）；规则判定可用性/计算伤害/命中；操作扣资源并结算单个目标 | 案例二单目标技能、MP 检查、物理/魔法公式用规则分支表达 | 多目标/AoE、连击/多段结算、技能触发的状态效果批量施加属于集合效果/事件链，R1 不支持（R2 前 ADR） |
| 回合战斗 | `BattleState` + 角色存档行 + `TurnNext` 数据；规则判定行动者/存活/合法性；操作显式推进 turn 与行动者 | 案例二双人回合、死亡跳过（单次）、伤害/MP/HP 约束、回滚、重放 | 更多角色的回合排序/连续跳过需模型规则或模板；同时结算/插队/优先级没有内置机制；无自动触发器（`SPEC-TX-009`），每步由命令显式提交 |
| 状态效果 | 存档表 `StatusEffect(actor_id, effect_id, remaining)`；规则判断是否生效；操作用单行 add/del/set 施加/叠层/到期移除 | 单个目标状态施加、显式每回合 tick、移除；静态效果定义表 | 对多目标/全队施加、到期批量移除、按事件自动触发属于批量效果/事件机制，R1 不覆盖；叠层“存在则加”与 upsert 同属 R2 议题 |
| DRPG 探索 | 静态地图/邻接表 + 存档位置/已访问/门锁状态；用正向递归规则表达可达性；操作为移动/开箱/遇敌判定（命令显式提交） | 单步移动、位置/钥匙/开关表、约束（位置合法）、查询可达性（递归规则属于规范 Must 候选，需 R1-M0 验证） | 视野/迷雾按玩家隐藏需要在查询层过滤；路径输出/顺序与大规模地图性能未验证；自动遇敌/事件调度无内置机制，须由命令或外部流程驱动 |
| 卡牌 | 静态 `Card` 定义 + 存档 `Deck/Hand/Discard/Board` 行；规则判断费用/目标合法性；操作移动单张卡、结算效果 | 单张抽/出/弃（按参数显式指定卡片）与资源/合法性检查；随机抽取用操作 `WHERE` 的受控随机并记日志 | 洗牌/一次抽多张/批量移动区域需要集合效果（R2 ADR）；隐藏信息与防作弊是宿主/视图层问题；卡牌连锁与事件触发无自动机制 |

**适配性结论（纸面）**：

- 六类都可映射到“静态/存档表 + 规则 + 操作事务”，无需新增游戏专用关键字；但**只有传统 RPG 属性、单目标技能/技能结算、双人回合战斗、单目标状态、单步探索、单卡操作**属于可预期的 R1 单行切片。
- 六类中凡涉及“多目标/多行批量变更、累加/upsert、自动事件链”的部分，均不属于 R1/v1.0 初始范围（ADR-0015 与 `SPEC-TX-009`），需在 R2 前用 ADR 逐项冻结；本文不宣称 v1.0 已覆盖六类中的 4 类。

---

## 5. 三案例结论（对语义的反馈）

【建议】

1. **三类抽象足够**：三个案例的所有数据都能放入静态/存档表，所有外部请求都能作为 `COMMAND`/`OPERATION` 表达，无需 `Character`/`Skill`/`Quest` 等关键字。
2. **已闭环的语义问题**：
   - `add` 键冲突（B-1/Q-4）：ADR-0015 已定为失败、不累加、不 upsert；
   - 集合效果/多需求扣除（Q-1/Q-3）：ADR-0015 已排除出 R1/v1.0，R2 前另立 ADR；
   - 无 NULL 缺行语义（Q-5）：用 `NOT EXISTS` + 正原子绑定表达（`RequirementAbsent` 已补绑定）；
   - `WHERE` 变量导出与唯一绑定：`SPEC-TX-010/011`；
   - 约束违反统一 `E_INVARIANT`（`SPEC-CON-002`）；
   - 同一行多列更新：一个 `set` 效果可更新多列（`SPEC-TX-012` 澄清），仍禁止同一 `(表,键)` 多效果写入；
   - PHASE 不保留（ADR-0015），案例二用普通数据列 `mode`；
   - 不假设内置 `max`；纯函数/下限用规则分支表达。
3. **没有出现需要“规则优先级”的硬需求**：否定/守卫/分层足以表达三案例；v1.0 不引入优先级（`SPEC-RULE-010`）。
4. **仍需后续验证**：三案例均为纸面推演；R1 先实现案例一（首次购买）端到端；案例二/三按 R1 单行子集与 R2 范围分别排期，不得把本稿期望结果当作已通过测试。

---

## 6. 下一步

- 本稿语义决定已写入规范 v0.9-draft5 与 ADR-0015（Accepted，2026-12-27）；R1-M0 仍需冻结关键字表/词法及 `set` 多列赋值的确切语法；
- R1 以案例一（首次购买）为纵切先做端到端测试；重复购买必须显式失败（`E_EFFECT_KEY_EXISTS` 或 `REQUIRES` 拒绝），不得隐式累加；
- R1 可覆盖案例二/三的单目标、单需求、单步子集；多目标/多需求/批量状态须等 R2 前集合效果/upsert ADR；
- 六类适配性分析中列出的缺口（多目标、批量 tick、洗牌抽多张、自动事件、地图规模）进入 R2/R3 研究 backlog，不在 R0 声称完成。
