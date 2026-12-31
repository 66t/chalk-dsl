# CHALK 0.2 示例集（examples-v0.2）

> 对应：[13 规范草案 §6 迁移要求](../docs/0.2/13-SPEC-0.2-DRAFT.md#6-迁移要求定稿r3-执行)、[10 路线图 RM-31](../docs/0.2/10-ROADMAP.md)、[07 边界语义 §3.4](../docs/0.2/07-HP-BOUNDARY-SEMANTICS.md)。
> 0.1 冻结基线保留在 [`examples/`](../examples/README.md) 不动（DEC-04：0.1 基线可复跑，0.2 新版本 + 新用例）。本目录是 **0.2 语言版本**（`languageVersion = "0.2"`）下的迁移示例；内容包（`.chalkc`）无版本字段，与 0.1 通用。

## 1. 一览（7 套迁移 + 1 个新游戏）

| 目录 | 来源 | 0.2 迁移内容 | 关键效果 |
|---|---|---|---|
| `battle/` | `examples/battle` | `Damage`、`NextTurn` 改 `IF/ELSE`；`UseSkill` 的 `new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`；删 `HpNonNegative` | 溢出伤害钳 0 提交（0.1 是回滚）；约束 1→0 |
| `card/` | `examples/card` | `PlayCard` 的 `new_hp = MAX(0, enemy_hp - power)`；删 `EnemyHpNonNegative`；`ManaNonNegative` 保留为不变量 | 溢出伤害钳 0 提交；约束 2→1 |
| `pokemon/` | `examples/pokemon` | `Damage` 三分支改 `IF/ELSE IF/ELSE`；`UseMove` 的 `new_hp = CLAMP(hp - dmg, 0, max_hp)`；删 `HpNonNegative`；`HpWithinMax`/`PpNonNegative` 保留为不变量 | 伤害矩阵与 0.1 逐项一致；溢出钳 0 提交；约束 3→2 |
| `dnd/` | `examples/dnd` | `CheckTotal` 五分支改 `IF/ELSE IF/ELSE`（含嵌套 `IF`）；`ResolveSpell` / `SufferPoison` 改 `MAX(0, hp - dmg)`；删 `HpNonNegative`/`MonsterHpNonNegative`；其余 4 条保留为不变量 | 检定总值与 0.1 一致；溢出钳 0 提交；约束 6→4 |
| `quest/` | `examples/quest` | 无语法改动（`NOT EXISTS` 辅助规则不属于分支拆写）；`NonNegativeGold`/`NonNegativeInventory` 为不变量 | 内容包负奖励仍 `E_INVARIANT` 回滚 |
| `buy-item/` | `examples/buy-item` | 无改动；`NonNegativeGold`/`NonNegativeQuantity` 为不变量，购买守卫留在 `REQUIRES` | 余额不足 `UNAVAILABLE` |
| `mud/` | `examples/mud` | 无改动（无 HP/数值边界/分支） | 原样兼容 0.2 |
| `tictactoe/` | `docs/0.2/data/exp05/probes/W6-NEW`（05 新游戏接入） | 新游戏接入样本；无 `IF/ELSE`、无 `CLAMP`（三连是 8 条同名规则的成员枚举，不是分支） | 零改核心、0 新关键字、0 宿主 |

> **规则数不变、约束减少**：`IF/ELSE` 在解析期脱糖为同名互补规则，`battle` 7 / `card` 2 / `pokemon` 10 / `dnd` 11 条规则语句与 0.1 相同；HP 溢出回滚约束按 07 §3.4 删除。

## 2. 迁移原则（07 §3 三分模型）

- **计算**（`WHERE` 中的算术/派生表达式）不判定合法性；
- **截断/钳制**：地图上/下限用 `MAX`/`MIN`/`CLAMP`（0.2 标量边界函数，`DEC-03` C4）；
- **不变量**：`CONSTRAINT` 只拦非法状态（内容/存档异常），不用于业务溢出；因此 HP 溢出类约束删除，金币/法力/PP/行动点/轮次等真正的状态不变量保留。
- **条件分支**：同规则体内的 `IF / ELSE IF / ELSE` 统一写（`DEC-02` 方案 B），脱糖产物与 0.1 手写同名规则并集不可区分。

## 3. 与 0.1 示例的行为差异（迁移后果，非缺陷）

| 场景 | 0.1（`examples/`） | 0.2（`examples-v0.2/`） |
|---|---|---|
| `battle` Fireball 43 伤打 40 HP | `E_INVARIANT`（`HpNonNegative`）整事务回滚 | 提交：Slime `hp 40→0`，revision +1 |
| `card` Fireball 9 伤打 5 HP | `E_INVARIANT`（`EnemyHpNonNegative`）回滚 | 提交：`enemy_hp 5→0`，`EnemyDown` 成立 |
| `pokemon` 第二击溢出（2 HP 吃 78 伤） | `E_INVARIANT`（`HpNonNegative`）回滚 | 提交：`hp 2→0`，可继续 `award_exp` |
| `dnd` `resolve` / `poison` 溢出 | `E_INVARIANT` 回滚 | 提交：对应 HP 钳 0 |
| `quest` 内容包 `reward_qty = -1` | `E_INVARIANT`（`NonNegativeInventory`）回滚 | **不变**（内容异常属不变量） |
| `buy-item` 金币不足 | `UNAVAILABLE` | **不变**（`REQUIRES` 守卫） |

## 4. 复跑

```powershell
# 0.2 套件（含 T-31 示例迁移 9 用例；T-14/T-06/T-07/T-31 共 55）
node tests-v0.2/run.js

# 单套 CLI 校验（需显式选择 0.2；默认 0.1 会拒绝 IF/CLAMP 写法）
$env:CHALK_LANG = "0.2"
node src/cli.js validate --system examples-v0.2/battle/system.chalk --content examples-v0.2/battle/content.chalkc --json
node src/cli.js validate --system examples-v0.2/tictactoe/system.chalk --content examples-v0.2/tictactoe/board.chalkc --json

# 0.1 冻结基线保持可复跑
node scripts/run-all.js --with-verify
```
