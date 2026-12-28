# CHALK 示例索引（7 套规则系统，同一语言 · 同一引擎）

> 对应：`docs/archive/plans/GRL-PROJECT-PLAN.md` §6.1（三必验案例）、§6.2（跨类型验证）、§6.3 A10。
> R5-2 起，`examples/` 下 7 套规则系统全部使用冻结子集语法（R1–R4），由同一解释器装载、同一 Host API 驱动；`src/` 中无任何游戏专用关键字或原语（静态扫描 `SCAN PASS files=25 hits=0`）。

## 1. 一览

| 目录 | 类型 | 来源 | 模型摘要（静态/存档表 · 规则/关系 · 约束 · 操作 · 命令 · 分层） | 内容包 |
|---|---|---|---|---|
| `buy-item/` | 经济/背包 | R1 三必验案例 · R5-1 完整版 | 1/2 · 1/1 · 2 · 1 · 1 · 1 | `content.chalkc` |
| `battle/` | 回合制战斗 | R1 三必验案例 · R5-1 完整版 | 3/2 · 7/5 · 1 · 3 · 3 · 2 | `content.chalkc`、`content-mp.chalkc`、`content-finish.chalkc` |
| `quest/` | 任务 | R1 三必验案例 · R5-1 完整版 | 4/4 · 6/6 · 3 · 2 · 2 · 2 | `content.chalkc`、`content-have5.chalkc`、`content-prereq.chalkc`、`content-bad-reward.chalkc` |
| `card/` | 卡牌对决 | R5-2 跨类型重写（原 M0–M4 legacy 旧语法） | 2/2 · 2/2 · 2 · 2 · 2 · 1 | `duel.chalkc` |
| `mud/` | DRPG 探索（房间图/钥匙/锁/递归可达） | R5-2 跨类型重写（原 legacy） | 4/3 · 4/3 · 3 · 2 · 2 · 2 | `world.chalkc` |
| `pokemon/` | 属性克制/成长/进化 | R5-2 跨类型重写（原 legacy） | 5/3 · 10/8 · 3 · 4 · 4 · 1 | `kanto.chalkc`、`kanto-finish.chalkc` |
| `dnd/` | TRPG 检定/优势劣势/法术位/状态 | R5-2 跨类型重写（原 legacy） | 3/4 · 11/7 · 6 · 11 · 11 · 2 | `campaign.chalkc` |

三必验案例的逐条需求对照、失败/回滚/重放证据见各自目录的 `README.md`；四套跨类型示例的模型说明与流程见本文件 §3。

## 2. 三必验案例（R5-1）

统一由 `node scripts/demo-three-cases.js` 驱动（固定 `seed=20261227`，48 步 / 291 断言）：

| 案例 | README | 核心表达 |
|---|---|---|
| 购买物品 | [`buy-item/README.md`](buy-item/README.md) | `REQUIRES` 拦截余额/数量/存在性；`add` 撞键 `E_EFFECT_KEY_EXISTS` 整事务回滚（不 upsert） |
| 回合制战斗 | [`battle/README.md`](battle/README.md) | 资源消耗 + 伤害规则 + 击杀后 `advance_turn`/`finish_battle`（相态用 `BattleState` 数据列，不设内置 PHASE） |
| 任务系统 | [`quest/README.md`](quest/README.md) | 等级/前置门槛 + 完成扣库存发奖励；奖励为负触发 `NonNegativeInventory` 回滚 |

## 3. 跨类型示例（R5-2）

四套示例原先为 M0–M4 legacy 关键字语法（`GAME/TYPE/FUNCTIONAL/RELATION/PHASE/ACTION/FACT/ROLL`），R5-2 已全部改写为冻结子集语法；旧语法不再被任何可执行入口接受。改写原则：**只换表达、不改语言**——相态用数据列，派生关系用规则/视图，随机只用 `RANDOM`，没有新增任何内置。

### 3.1 `card/` 卡牌对决

- 静态表 `Card(id, name, cost, power)`、`RuleConfig(1, mana_refill)`；存档表 `Hand(card)`、`DuelState(duel, mana, enemy_hp, turn)`。
- 视图 `HandSize AS SELECT COUNT(*) AS cards FROM Hand`（聚合只在视图，规则/操作中无聚合）。
- 规则：`Playable(duel, card)`（费用 ≤ 法力、敌方存活）、`EnemyDown(duel)`（数据列相态：`enemy_hp = 0`）。
- 约束：`ManaNonNegative`、`EnemyHpNonNegative`（溢出伤害不截断 → 回滚）。
- 操作/命令：`play(duel, card)`、`end_turn(duel)`（回费到 `RuleConfig.mana_refill`、`turn+1`）。
- 全流程：3 张手牌 → 出 Strike(1 费 4 伤) → 出 Guard(2 费 1 伤) → 费用不足 `Playable(duel, card)` → 回合结束回费 3 → 出 Fireball(3 费 9 伤) 将 9 HP 打到 0 → `EnemyDown` 成立，此后 `end_turn`/`play` 均不可用（`enemy_hp > 0` / `Playable(duel, card)`）。

### 3.2 `mud/` DRPG 探索

- 静态表 `Room(id, name)`、`Exit(room, dir, next)`、`Lock(room, item)`、`Item(id, name)`；存档表 `At(who, room)`、`ItemAt(item, room)`、`Carries(who, item)`。
- 规则：`LockedFor(who, room)`（房有锁且未持钥匙）、`CanGo(who, dir)`、正递归 `Reachable(src, dst)`（两层：直接出口 + 经 `mid` 传递）。
- 约束：`AtKnownRoom`、`ItemInKnownRoom`、`CarriedItemKnown`（内容包引用未知房间即 `E_CONTENT_INVARIANT`）。
- 操作/命令：`move(who, dir)`、`take(who, item)`。
- 全流程：Hall 仅 `north` 可走（`west` 通 Cellar 被锁，`failedGoal='NOT LockedFor(who, next)'`）→ Garden 捡钥匙 → 持钥匙后 `LockedFor` 空、Cellar 解锁 → 进 Cellar（仅 `east` 出口）→ 不存在的 `north` 出口 `Exit(room, dir, next)`、已拾走的钥匙 `ItemAt(item, room)` 均不可用。
- 说明：地图含环（1↔2、1↔4），`Reachable` 因此含自可达，4×4 共 16 对；`LockedFor`/`CanGo` 不参与递归，分层为 2。

### 3.3 `pokemon/` 属性克制与成长

- `ENUM Elem { electric, water, ground }`；静态表 `Species(id, name, elem, base_atk, base_def, base_hp, exp_yield)`、`Move(id, name, elem, power, max_pp)`、`TypeChart(atk, def, pct)`（整数百分比 200/100/50/0）、`LevelCurve(level, next_exp)`、`Evolve(from_species, to_species, at_level)`；存档表 `Monster(id, species_id, level, exp, hp)`、`Knows(monster, move, pp)`、`Defeated(attacker, defender)`。
- 规则：`Attack`/`Defense`/`MaxHp`/`NextMaxHp`（纯派生）、`Effect(move, defender, pct)`（`Move.elem × Species.elem × TypeChart` 三表联接）、`Damage` 三分支（正常 `raw * pct / 100`；`raw <= 0` 且免疫 → 0；`raw <= 0` 且非免疫 → 保底 1）、`CanLevelUp`、`CanEvolve`。
- 约束：`HpNonNegative`、`HpWithinMax`、`PpNonNegative`。
- 操作/命令：`use_move`、`award_exp`（仅对 HP=0 且未记功的目标）、`level_up`、`evolve`（`EvolveMonster`，因静态表已名 `Evolve` 避重名；`E_SEM_DUPLICATE` 跨类别同名检查见 R1 子集）。
- 夹具：`kanto.chalkc`（Squirtle 80 HP，Thunderbolt 78 伤 → 溢出回滚）、`kanto-finish.chalkc`（Squirtle 78 HP → 恰好击倒 → 经验 100 → 升 16 级 → 进化 Raichu）。
- 派生矩阵：12 组 `(attacker, defender, move)` 的 `Damage` 全部确定性可查（如 Pikachu→Squirtle Thunderbolt 78、Squirtle→Pikachu Water Gun 22、Mud Shot→Pikachu 62）。

### 3.4 `dnd/` TRPG 检定与状态

- `ENUM ConditionKind { stunned, poisoned, blessed }`；静态表 `Hero(id, name, check_mod, save_mod, action_cap)`、`Spell(id, name, level, dc, damage)`、`ConditionEffect(kind, damage)`；存档表 `HeroState(hero, hp, ap, slots, pending_spell, pending_hit)`、`Monster(monster, name, hp)`、`Condition(hero, kind, rounds)`、`CheckDraw(hero, seq, mode, dc, slot, value)`。
- 规则：`Stunned`/`Poisoned`/`Blessed`（`rounds > 0`）、`CanAct`（存活、AP>0、未眩晕）、`PoisonTick`（中毒时取 `ConditionEffect(@poisoned)` 伤害）、`CheckTotal` 5 分支（普通 = roll+mod；优势取两槽较大者；劣势取较小者——不引入标量 `max/min`，用逐槽落盘 + 规则派生）、`CheckPass`（`total >= dc`）。
- 约束：`HpNonNegative`、`MonsterHpNonNegative`、`ApNonNegative`、`SlotsNonNegative`、`RoundsNonNegative`、`ApWithinCap`。
- 操作/命令：`check`/`check_adv`（需 Blessed，2 次 `RANDOM`）/`check_dis`（需 Poisoned，2 次 `RANDOM`）/`cast`（扣法术位与 AP，`RANDOM(1,20)` 判定命中并记 pending）/`resolve`（仅限 `pending_hit = true`）/`clear_miss`/`poison`/`stun`/`tick`/`clear_condition`/`end_turn`（AP 回满到 `action_cap`）。
- 固定种子 `seed=20261227` 下的确定抽取序列：普通检定 20（总值 23 ≥ DC 12）；优势 15/13（取高 18）；劣势 11/9（取低 12，恰好等于 DC 12 边界通过）；Frost Lance（DC 24，d20 上限 20 + mod 3 = 23 永不命中）用作失手分支；Firebolt 15（命中）、Arcane Bolt 13（命中）。
- 19 步整链（见 `tests/examples/run.js`）：检定 → 优势 → 回合 → 眩晕 → tick → 劣势 → 回合 → 失手施法 → 清 pending → 命中施法/结算 → 回合 → 命中施法/结算（Goblin 13→5→0）→ 回合 → 中毒 tick → 中毒伤害（HP 28→25）→ tick → 清理条件；终态 `HeroState=[[1,25,2,0,0,false]]`、`Monster=[[1,"Goblin",0]]`，整档重放 `factsPerStep=true`。

## 4. 复跑

```powershell
# R5-2 跨类型回归（12 项：四套示例的结构/流程/失败分支/回滚/存档重放 + 模型摘要）
node tests/examples/run.js

# 三案例完整版演示（R5-1）
node scripts/demo-three-cases.js

# 单套示例装载校验（CLI；Host 统一信封，加 --json 输出机器可读）
node src/cli.js validate --system examples/card/system.chalk    --content examples/card/duel.chalkc     --json
node src/cli.js validate --system examples/mud/system.chalk     --content examples/mud/world.chalkc     --json
node src/cli.js validate --system examples/pokemon/system.chalk --content examples/pokemon/kanto.chalkc --json
node src/cli.js validate --system examples/dnd/system.chalk     --content examples/dnd/campaign.chalkc  --json

# 仓库级回归与静态扫描（不含游戏术语/引擎边界违规）
node tests/run.js
node scripts/scan-no-game-terms.js
```

## 5. 边界与已知限制（R5-2 登记）

- **有意简化**：`card` 无抽牌/牌堆（手牌由内容包给出）；`mud` 无 NPC/战斗与物品使用；`pokemon` 克制表用整数百分比（`pct` 0/50/100/200）而非 0.5/2.0 浮点倍率，`Damage` 中整数除法截断（R1 冻结语义 `Int / Int` 向零截断）；`dnd` 的检定序号 `seq` 由调用方给出（用于落盘幂等，重复 `seq` 触发 `E_EFFECT_KEY_EXISTS` 回滚），`condition` 枚举参数以普通字符串传入（如 `kind: "stunned"`）。
- **不内建游戏概念**：相态（胜负、待结算法术、命中标记）一律用数据列 + 规则表达，无内置 `PHASE`/事件触发；`RANDOM` 仅可在 `WHERE` 中使用且只能由操作提交时消耗，失败/不可用不推进 RNG。
- **沿用 R1–R4 语义限制**：无标量 `min/max/clamp/floor`（故 pokemon 用整数百分比 + 截断除法，dnd 用规则派生替代 max/min）；`add` 不 upsert；规则/操作中无聚合（`card/HandSize` 用 `VIEW` 表达）。
- **测试覆盖**：`tests/examples/run.js` 12 项全部通过（`EXAMPLES-TESTS total=12 passed=12 failed=0`）；旧语法 legacy 关键字扫描：`src/` 0 命中，`examples/` 无 legacy 关键字残留。
