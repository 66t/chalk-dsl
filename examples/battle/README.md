# 案例二：回合制战斗（battle）

> 对应：`docs/archive/plans/GRL-PROJECT-PLAN.md` §6.1 案例二、§6.3 A9；R5-1 三案例完整版。
> 文件：`system.chalk`（模型）、`content.chalkc`（主内容包）、`content-mp.chalkc`（MP 消耗夹具）、`content-finish.chalkc`（收尾夹具）、本文件。
> 可复跑演示：`node scripts/demo-three-cases.js`（固定种子 `20261227`，覆盖命中/失败/回滚/击杀收尾/重放/双跑一致）。

## 1. 场景

双人一回合制战斗：`BattleState` 记录回合数、模式（`mode`）、当前行动方（`active_side`）与当前行动者（`active_actor`）；`UseSkill` 校验施法者是当前行动者且存活、目标为对方且存活、MP 足够，扣除 MP、按公式计算伤害并扣除目标 HP，同时把行动权交给下一名存活角色。目标 HP 不得为负（`HpNonNegative` 约束兜底，违反整事务回滚）。**目标死亡后的状态更新完全由 `BattleState` 数据列与规则/操作表达，引擎没有内置 `PHASE`，也没有「回合」「战斗」概念**。

## 2. 数据模型（`system.chalk`）

| 类别 | 名称 | 列 / 键 | 说明 |
|---|---|---|---|
| 静态表 | `Character` | `id Int PRIMARY KEY`、`name String`、`max_hp Int`、`max_mp Int`、`atk Int`、`def Int`、`speed Int` | 角色模板（职业/数值定义） |
| 静态表 | `Skill` | `id Int PRIMARY KEY`、`name String`、`mp_cost Int`、`power Int`、`kind String` | 技能表（`kind` 为开放字符串，当前规则不依赖） |
| 静态表 | `TurnNext` | `battle_id Int`、`actor_id Int`、`next_actor_id Int`，`KEY (battle_id, actor_id)` | 行动顺序环；`next_actor_id` 指向“原本的下一人”，其阵亡时由 `NextTurn` 继续顺延 |
| 存档表 | `PlayerCharacter` | `battle_id Int`、`actor_id Int`、`side Int`、`hp Int`、`mp Int`，`KEY (battle_id, actor_id)` | 参战角色当前属性（`side`：0 为我方，1 为敌方） |
| 存档表 | `BattleState` | `battle_id Int PRIMARY KEY`、`turn Int`、`mode String`、`active_side Int`、`active_actor Int` | 战斗状态：回合数、模式、当前行动方/行动者 |

### 规则（3 个派生关系）

| 规则 | 头 | 语义 |
|---|---|---|
| `CanUseSkill(battle, actor, target, skill)` | 4 元 | `BattleState(battle, _, mode, active_side, active_actor)`、`PlayerCharacter` 施法者/目标行、`Skill(skill, _, mp_cost, _, _)`；要求 `mode = "ACTION"`、`actor = active_actor`、`actor_side = active_side`、`target_side <> actor_side`、`actor_hp > 0`、`target_hp > 0`、`actor_mp >= mp_cost` |
| `Damage(actor, target, skill, dmg)` | 4 元（2 条规则取并集） | `raw = atk + power - def`；`raw > 0` → `dmg = raw`；`raw <= 0` → `dmg = 1`（保底 1 点） |
| `NextTurn(battle, actor, next_actor, next_side)` | 4 元（2 条规则取并集） | ① `TurnNext(battle, actor, next_actor)` 且 `next_actor` 存活（`hp > 0`）；② `TurnNext(battle, actor, skipped)` 中 `skipped` 已阵亡（`hp <= 0`），继续 `TurnNext(battle, skipped, next_actor)` 且 `next_actor` 存活 |
| `EnemyAlive(battle, active_side)` | 2 元 | 当前行动方的对方阵营（`side <> active_side`）存在 `hp > 0` 的角色 |
| `BattleOver(battle, active_side)` | 2 元 | `mode = "ACTION"` 且 `NOT EXISTS EnemyAlive(battle, active_side)` |

（`ruleRelations = 5`：`CanUseSkill`、`Damage`、`NextTurn`、`EnemyAlive`、`BattleOver`；`rules = 7` 条规则语句。）

### 约束

- `HpNonNegative`：`PlayerCharacter(_, _, _, hp, _)` 且 `hp < 0` → 违反（`E_INVARIANT`，`data.constraint = "HpNonNegative"`，整事务回滚）。

### 操作 / 命令

| 命令 | 操作 | REQUIRES | WHERE | EFFECTS |
|---|---|---|---|---|
| `use_skill(battle, actor, target, skill)` | `UseSkill` | `CanUseSkill(...)`、`BattleState(battle, turn, _, _, _)`、施法者/目标的 `PlayerCharacter` 行、`Skill` 行、`Damage(actor, target, skill, damage)`、`NextTurn(battle, actor, next_actor, next_side)` | `new_mp = actor_mp - mp_cost`；`new_hp = target_hp - damage` | `set PlayerCharacter(battle, actor) { mp = new_mp }`；`set PlayerCharacter(battle, target) { hp = new_hp }`；`set BattleState(battle) { turn = turn + 1, active_actor = next_actor, active_side = next_side }` |
| `advance_turn(battle)` | `AdvanceTurn` | `BattleState(battle, turn, "ACTION", active_side, active_actor)`、`PlayerCharacter(battle, active_actor, _, active_hp, _)`、`active_hp <= 0`、`NextTurn(battle, active_actor, next_actor, next_side)` | `new_turn = turn + 1` | `set BattleState(battle) { turn = new_turn, active_actor = next_actor, active_side = next_side }` |
| `finish_battle(battle)` | `FinishBattle` | `BattleOver(battle, active_side)`、`BattleState(battle, turn, "ACTION", active_side, _)` | `new_turn = turn + 1` | `set BattleState(battle) { mode = "FINISHED", turn = new_turn }` |

**阵亡与收尾的状态机（不设内置 PHASE）**：`use_skill` 的 `EFFECTS` 把行动权交给 `NextTurn` 选出的下一人；若被击杀者恰是“原本的下一人”，它仍会成为 `active_actor`（`hp = 0`），此时战斗不会自动跳过——`advance_turn` 专门处理“当前行动者已阵亡”的跳过（依赖 `NextTurn` 的规则②），跳过之后 `BattleOver` 成立，`finish_battle` 把 `mode` 写为 `"FINISHED"`。`mode` 为 `"FINISHED"` 后 `BattleOver` 不再成立（其首原子要求 `mode = "ACTION"`），`use_skill`/`advance_turn`/`finish_battle` 均不可用——终态由数据列本身表达。

## 3. 内容包

**主内容 `content.chalkc`**

```
CONTENT PACK "battle" VERSION 1;

Character: (1, "Hero", 100, 30, 20, 8, 10), (2, "Slime", 40, 0, 12, 2, 5);
Skill: (1, "Fireball", 10, 25, "magic"), (2, "Slash", 0, 15, "physical");
TurnNext: (1, 1, 2), (1, 2, 1);
PlayerCharacter: (1, 1, 0, 100, 30), (1, 2, 1, 40, 0);
BattleState: (1, 1, "ACTION", 0, 1);
```

**收尾夹具 `content-finish.chalkc`**：与主内容相同，仅把 Slime 的当前 `hp` 设为 `33`（`PlayerCharacter: (1, 1, 0, 100, 30), (1, 2, 1, 33, 0)`），使 Hero 的 `Slash`（伤害 33）恰好击杀，用于演示“击杀 → 跳过阵亡者 → 收尾”。

伤害算式（由 `Damage` 规则自动派生）：Hero→Slime = `20+25-2 = 43`（Fireball）、`20+15-2 = 33`（Slash）；Slime→Hero = `12+25-8 = 29`（Fireball）、`12+15-8 = 19`（Slash）。

## 4. 完整流程与预期结果（与演示脚本输出一致）

### 4.1 主流程（`content.chalkc`，seed=20261227）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 1 | `workspace.open battle` | revision 0 | `contentPack={name:"battle",version:1}` |
| 2 | `query CanUseSkill / Damage / NextTurn` | 初始派生关系 | `CanUseSkill=[[1,2,1],[1,2,2]]`；`Damage(actor<>target)=[[1,2,1,43],[1,2,2,33],[2,1,1,29],[2,1,2,19]]`；`NextTurn=[[1,2,1],[2,1,0]]` |
| 3 | `command.dryRun use_skill(1,1,2,2)` | 可用 | `available=true`、`bindings={"actor_mp":30,"damage":33,"mp_cost":0,"next_actor":2,"next_side":1,"target_hp":40,"turn":1}`、`wouldDrawRng=false` |
| 4 | `command.execute use_skill(1,1,2,2)` @rev0 | 提交 rev 0→1 | Slime `hp 40→7`（40−33）；`BattleState` `turn 1→2`、`active_side 0→1`、`active_actor 1→2` |
| 5 | `command.execute use_skill(1,2,1,1)` @rev1 | `UNAVAILABLE`（MP 不足） | Slime `mp=0 < Fireball.mp_cost=10` → `failedGoal=CanUseSkill(battle, actor, target, skill)`，revision 保持 1 |
| 6 | `command.execute use_skill(1,1,2,2)` @rev1 | `UNAVAILABLE`（非当前行动者） | `active_actor=2`，`actor=1` 不匹配 → 同一 `failedGoal`，revision 保持 1 |

### 4.2 施法成功·消耗 MP（`content-mp.chalkc`，seed=20261227）

夹具与主内容相同，仅把 Slime 当前 `hp` 设为 `50`，使 Fireball（伤害 43）命中后目标仍存活，验证“扣 MP + 扣 HP + 换手”三个 `EFFECTS` 同时生效。

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 7 | `command.execute use_skill(1,1,2,1)` @rev0 | 提交 rev 0→1 | Hero 施放 Fireball（`mp_cost=10`，`dmg=43`）：`Hero.mp 30→20`、`Slime.hp 50→7`、`BattleState` `turn 1→2` / `active_side 0→1` / `active_actor 1→2`；diff 含 `PlayerCharacter` 两行变更 |

### 4.3 回滚分支（`content.chalkc`，新工作区）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 8 | `command.execute use_skill(1,1,2,1)` @rev0 | `E_INVARIANT` 整事务回滚 | Fireball 43 伤 > Slime.hp 40 → `new_hp = −3` → `HpNonNegative` 违反；revision 保持 0；`PlayerCharacter=[[1,1,0,100,30],[1,2,1,40,0]]` 未变 |
| 9 | `save.save` @rev0 → `save.replay` | 失败命令不入日志、不耗 RNG | `actionLog=0` 条、`rng={"seed":20261227,"state":20261227}`、`steps=0`、`revision=0` |
| 10 | `query BattleState` | 状态未变 | `[[1,1,"ACTION",0,1]]` |

### 4.4 击杀收尾（`content-finish.chalkc`，seed=20261227）

| 步骤 | 调用 | 预期 | 实际关键输出 |
|---|---|---|---|
| 11 | `command.dryRun finish_battle(1)` | `UNAVAILABLE` | 敌方存活 → `failedGoal=BattleOver(battle, active_side)` |
| 12 | `command.execute use_skill(1,1,2,2)` @rev0 | 提交 rev 0→1 | Slime `hp 33→0`（阵亡但 HP 非负）；`BattleState=[[1,2,"ACTION",1,2]]`（当前行动者已阵亡）；`EnemyAlive=[[1,1]]` |
| 13 | `command.execute finish_battle(1)` @rev1 | `UNAVAILABLE` | `active_side=1`，`EnemyAlive(1,1)` 仍有 Hero → `failedGoal=BattleOver(battle, active_side)`，revision 保持 1 |
| 14 | `command.execute advance_turn(1)` @rev1 | 提交 rev 1→2 | 跳过阵亡的 `active_actor=2`（`NextTurn(1,2)→actor 1, side 0`）；`BattleState=[[1,3,"ACTION",0,1]]`；`BattleOver=[[1,0]]`；`EnemyAlive=[]` |
| 15 | `command.execute finish_battle(1)` @rev2 | 提交 rev 2→3 | `BattleOver(1,0)` 成立 → `mode "ACTION"→"FINISHED"`、`turn 3→4`；收尾后 `BattleOver=[]`（终态不再成立） |
| 16 | `save.save` @rev3 → `save.replay` | 重放一致 | `checksum=fnv1a:f73cbd44`、`actionLog=3` 条；`steps=3`、`revision=3`、`verified.factsPerStep=true` |
| 17 | 双跑（新工作区同种子同命令序列） | 存档字节一致 | `battle-a.save.json` 与 `battle-b.save.json` 逐字节相同（1780 字节） |

## 5. 需求条款对照（企划书 §6.1 案例二）

| 要求 | 落点 | 证据 |
|---|---|---|
| 施法者存活 | `CanUseSkill` 的 `actor_hp > 0` | `tests/run.js` `R5-1: battle fireball mp cost; kill -> advance_turn -> finish_battle (no built-in PHASE)`：击杀后轮到阵亡的 `actor=2` 行动，`use_skill` 仍 `UNAVAILABLE`（`failedGoal` 含 `CanUseSkill`，revision 不变） |
| 资源（MP）充足 | `CanUseSkill` 的 `actor_mp >= mp_cost`；`EFFECTS` 扣 `actor_mp - mp_cost` | 主流程步骤 5（Slime MP 0 < 10 → `UNAVAILABLE`）；步骤 4 diff（Slash `mp_cost=0` 不改 MP） |
| 目标合法（存活/可选） | `PlayerCharacter(battle, target, ...)`、`target_side <> actor_side`、`target_hp > 0` | 步骤 12/13 之后阵亡目标使 `use_skill` 目标校验失败；`tests/run.js` `dead fixture` 断言 `NextTurn` 与 `use_skill` 结果 |
| 扣资源 | `WHERE new_mp = actor_mp - mp_cost`；`set PlayerCharacter(battle, actor) { mp = new_mp }` | 演示步骤 7（Hero 施放 Fireball：`mp 30→20` 且 `Slime.hp 50→7`，diff 含 `PlayerCharacter` 两行） |
| 计算伤害 | `Damage(actor, target, skill, dmg)`：`raw = atk + power - def`，`raw>0 → raw`，否则 `1` | 主流程步骤 2 的 `Damage` 全表 4 行（43/33/29/19） |
| 更新目标 HP | `WHERE new_hp = target_hp - damage`；`set PlayerCharacter(battle, target) { hp = new_hp }` | 主流程步骤 4（Slime `hp 40→7`） |
| HP 约束 | `CONSTRAINT HpNonNegative`；违反抛出 `E_INVARIANT` 并整事务回滚 | 回滚分支步骤 8（`constraint=HpNonNegative`，状态与 revision 均未变） |
| 目标死亡后的状态更新（由 `BattleState` 数据列表达，不设内置 PHASE） | `BattleState.mode / turn / active_side / active_actor` 数据列 + `NextTurn`/`EnemyAlive`/`BattleOver` 规则 + `advance_turn`/`finish_battle` 操作 | 收尾流程步骤 12–15（阵亡者成为 `active_actor` → `advance_turn` 跳过 → `BattleOver` 成立 → `finish_battle` 写 `mode="FINISHED"` → 终态全部命令不可用） |

## 6. 边界、偏差与已知限制

- **溢出伤害不钳制到 0**：`new_hp = target_hp - damage` 允许算出负数，由 `HpNonNegative` 约束触发整事务回滚（文档化设计，用于演示约束兜底）。因此“击杀一击”必须恰好 `damage == target_hp`（收尾夹具把 Slime 设为 33 HP 配 33 伤害）；若需要“伤害钳到目标剩余 HP”或“过量伤害允许并记 0”，需在 `WHERE`/规则层表达（R6 无标量 `min/clamp`，属语言层扩展，见 `docs/archive/phase-reports/R6.md` §1 语言与查询待评估条目）。
- **`use_skill` 后行动权自动推进**：引擎没有“结束回合”的内置概念；`UseSkill` 在一个操作里同时完成“结算 + 交给下一人”（`NextTurn` 作为 `REQUIRES` 绑定）。若需要“行动后不自动换手”，可去掉 `Where/NextTurn` 部分另建操作，属库/模板层组合，不改引擎。
- **`NextTurn` 依赖 `TurnNext` 静态表完整性**：`TurnNext(battle, actor, next)` 决定顺序；跳过一个阵亡者需要 `TurnNext(battle, skipped, next)` 存在（本示例只有 2 个角色，环为 1↔2，所以击杀后跳过一次即可回到存活者）。多于 2 人连续阵亡时，`NextTurn` 的规则②可递归顺延，要求 `TurnNext` 环覆盖所有相邻关系。
- **`mode` 是开放字符串**：当前只用 `"ACTION"` 与 `"FINISHED"`；`BattleState.mode` 不做枚举约束（`String` 列），由规则 `CanUseSkill`/`BattleOver` 的常量原子约束语义。
- **`side` 语义**：`0`=我方、`1`=敌方；“敌方”由 `side <> active_side` 动态判定，可用于对称的双阵营战斗；三方混战需扩展规则。
- **无随机数**：示例不调用 `RANDOM`，`wouldDrawRng=false`、`rng.state` 不变；固定种子仅用于存档/重放可复现性验证。

## 7. 复跑

```powershell
# 整案例脚本化演示（含失败/回滚/击杀收尾/重放/双跑一致性）
node scripts/demo-three-cases.js

# CLI 手动复跑（在仓库根）
node src/cli.js validate --system examples/battle/system.chalk --content examples/battle/content.chalkc --json
node src/cli.js dry-run  --system examples/battle/system.chalk --content examples/battle/content.chalkc --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --json
node src/cli.js run      --system examples/battle/system.chalk --content examples/battle/content.chalkc --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --execute --expected-revision 0 --request-id b-1 --save-out tests/.tmp-battle.save.json --json
node src/cli.js replay   --system examples/battle/system.chalk --content examples/battle/content.chalkc --save tests/.tmp-battle.save.json --json

# 消耗 MP 分支（content-mp 夹具）
node src/cli.js run --system examples/battle/system.chalk --content examples/battle/content-mp.chalkc --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":1}' --execute --expected-revision 0 --request-id m-1 --save-out tests/.tmp-battle-mp.json --json

# 收尾夹具手动复跑（击杀 → 跳过阵亡者 → 收尾），每步用上一步写出的存档续跑
node src/cli.js run --system examples/battle/system.chalk --content examples/battle/content-finish.chalkc --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --execute --expected-revision 0 --request-id k-1 --save-out tests/.tmp-battle-kill.json --json
node src/cli.js run --system examples/battle/system.chalk --content examples/battle/content-finish.chalkc --command advance_turn --args '{"battle":1}' --save-in tests/.tmp-battle-kill.json --execute --expected-revision 1 --request-id k-2 --save-out tests/.tmp-battle-adv.json --json
node src/cli.js run --system examples/battle/system.chalk --content examples/battle/content-finish.chalkc --command finish_battle --args '{"battle":1}' --save-in tests/.tmp-battle-adv.json --execute --expected-revision 2 --request-id k-3 --save-out tests/.tmp-battle-fin.json --json
node src/cli.js query --system examples/battle/system.chalk --content examples/battle/content-finish.chalkc --query "SELECT turn, mode, active_side, active_actor FROM BattleState" --save-in tests/.tmp-battle-fin.json --json

# 自动化回归
node tests/run.js
```

（CLI 手动复跑会在 `tests/` 下写出 `tests/.tmp-battle*.json` 临时存档，用完可自行删除。）
