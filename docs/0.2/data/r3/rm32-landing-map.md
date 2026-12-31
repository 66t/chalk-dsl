# RM-32 落点映射：01 §5.1「测试 / golden」13 处 → 0.2 golden

> 依据：[01 §5.1](../../01-DIRECTION-CORRECTION.md)（测试/golden 13 处）；[13 §6](../../13-SPEC-0.2-DRAFT.md)「0.2 新套件按钳制语义生成期望；0.1 golden 归档保留、0.1 套件不修改」；DEC-04。
>
> 原则：**0.1 的 13 处落点原样保留（归档）**；0.2 用独立 golden（`tests-v0.2/golden/`，`lang = "0.2"`）按钳制语义生成期望，并以 T-32 守卫（`tests-v0.2/t32-golden.js`）断言不再回滚。01 记 13 处 = 下表 8 行（`tests/run.js:537-538` 两行计一处、golden 8 行逐行计）。

| # | 0.1 落点（冻结，未改） | 0.1 期望（归档保留） | 0.2 对应用例（`tests-v0.2/golden/cases.json`） | 0.2 期望（`expected/<id>.json`） | T-32 断言 |
|---|---|---|---|---|---|
| 1 | `tests/examples/run.js:174,184`（card 溢出回滚断言 `EnemyHpNonNegative`） | `E_INVARIANT`、`revision` 不变 | **`card-overflow`**（夹具 `tests-v0.2/fixtures/golden/card-overflow.chalkc`：Fireball 9 伤打 5 HP） | `ex-play3` committed：`enemy_hp 5→0`、`mana 3→0`；`Hand` 移除 3；`EnemyDown=[1]`；约束 2→1（仅剩 `ManaNonNegative`） | T-32-04 |
| 2 | `tests/examples/run.js:319,328`（pokemon 第二击溢出回滚断言 `HpNonNegative`） | `E_INVARIANT`、`revision` 停在 1 | **`pokemon-overflow`**（`examples-v0.2/pokemon/kanto.chalkc`：Thunderbolt 78 伤打 80 HP 连击两次） | 首击 80→2；第二击 committed 2→0（revision=2）、PP 15→14→13；随后 `award_exp` committed（`Defeated=[1,2]`）；约束 3→2（`HpWithinMax`/`PpNonNegative`） | T-32-05 |
| 3 | `tests/run.js:537-538`（battle 溢出回滚断言 `HpNonNegative`） | `E_INVARIANT`、`revision` 停在 0 | **`battle-overflow`**（`examples-v0.2/battle/content.chalkc`：Fireball 43 伤打 40 HP） | `ex-fireball` committed：`hp 40→0`、`mp 30→20`、`turn+1`、active→(1,2)；末态 `PlayerCharacter`/`BattleState` 按新语义；约束 1→0 | T-32-03 |
| 4 | `tests/golden/expected/battle-rollback.json:59,156,158` | 约束名 `HpNonNegative` + `E_INVARIANT` 步骤 | **`battle-overflow`**（同名步骤；用例改名为 overflow，免得期望文件名与钳制语义矛盾） | 无 `HpNonNegative`、无 `E_INVARIANT`；同 #3 | T-32-02/03 |
| 5 | `tests/golden/expected/battle-finish.json:59` | 约束清单含 `HpNonNegative`（1 条） | **`battle-finish`**（同名 10 步） | 约束 1→0；10 步输出/末态/重放与 0.1 逐项一致（差异仅版本、约束清单、路径、requestId） | T-32-06 |
| 6 | `tests/golden/expected/card-duel.json:53` | 约束清单含 `EnemyHpNonNegative`（2 条） | **`card-duel`**（同名 13 步） | 约束 2→1（保留 `ManaNonNegative`）；13 步与 0.1 逐项一致 | T-32-06 |
| 7 | `tests/golden/expected/dnd-chain.json:119,125` | 约束清单含 `HpNonNegative` + `MonsterHpNonNegative`（6 条） | **`dnd-chain`**（同名 23 步） | 约束 6→4（`ApNonNegative`/`SlotsNonNegative`/`RoundsNonNegative`/`ApWithinCap`）；23 步与 0.1 逐项一致 | T-32-06 |
| 8 | `tests/golden/expected/pokemon-finish.json:65` | 约束清单含 `HpNonNegative`（3 条） | **`pokemon-finish`**（同名 9 步） | 约束 3→2（`HpWithinMax`/`PpNonNegative`）；9 步与 0.1 逐项一致 | T-32-06 |

## 其余用例（01 §5.1 未列，0.2 golden 一并覆盖）

- 0.1 同名迁移（无 HP 落点）：`buy-item`、`quest-complete`、`quest-prereq`、`quest-bad-reward`、`mud-explore`；与 0.1 逐项一致（`quest-bad-reward` 的内容负值 `reward_qty=-1` 仍是 `E_INVARIANT`/`NonNegativeInventory`，即真不变量保留）。
- 新游戏：`tictactoe-place`（`examples-v0.2/tictactoe/`）——空盘无胜者 → 5 步落子 `Win(X)` → 第 6 步已占格 `UNAVAILABLE(NOT Filled(x, y))`；约束 0。
- 合计 **13 用例 / 127 步**，双跑字节一致。

## 判定口径

- T-32-02（防回滚守卫）：0.2 golden 期望全文不含 `HpNonNegative` / `EnemyHpNonNegative` / `MonsterHpNonNegative`；`E_INVARIANT` 只出现在 `quest-bad-reward.json`（`NonNegativeInventory`）。
- T-32-06（行为等价）：0.1 与 0.2 同名 9 用例剥掉 `lang`/`inputs`/`id`/`languageVersion`/`constraints`/约束对象/`requestId`/`sha256`/`bytes`/`checksum` 后深度相等——迁移未引入预期外行为变化。
- T-32-07（0.1 归档）：`tests/golden/expected/` 10 个文件仍在，`battle-rollback.json` 仍为 `E_INVARIANT`/`HpNonNegative`，`battle-finish`/`card-duel`/`dnd-chain`/`pokemon-finish` 仍含旧约束名。
