# U4 删除测试探针结果（U4-SET）

> 配套：03-P §5 **U4 核心原语删除测试**（§3.5 D1–D3）、03 报告 §6；runner `scripts/audit/03-probe.js --set U4`。
> 时间：2026-12-30｜探针只用 0.1 现有语法，全部放 `probes/U4-*.chalk[c]`。
> 结果：**13 条探针，13/13 按预注册给出结果（`MATCH 13 / MISMATCH 0`）**；其中 D1 现状/缺口确认 5 条（`U4-10-agg-in-rule`、`U4-11-foreach-delete`、`U4-13-random-effects`、`U4-22-visibility`、`U4-25-or-rule-body`），D2 实写替代写法 8 条。

## 1. 预期 → 实测对照

| 探针 | 对应候选 | 意图（只用 0.1 语法） | 预期 | 实测（code / 结果） | 判定 |
|---|---|---|---|---|---|
| `U4-10-agg-in-rule` | P-02-10 聚合 | 规则体内直接写 `c = COUNT(*)` | error | `E_SEM_AGG_POSITION`｜load｜`U4-10-agg-in-rule.chalk:6:9`｜`聚合 COUNT 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套` | MATCH |
| `U4-10-view-count` | P-02-10 聚合（D2） | 预聚合 `VIEW RankCount`（`GROUP BY player, rank`）+ `HasRank` + 固定 5 连 `Straight5` | valid | `valid`；`prove Straight5 [1]` → true；`[2]` → false（规则 2、视图 1、strata 1） | MATCH |
| `U4-11-foreach-delete` | P-02-11 批量写（D1） | `OPERATION Lock` 用 `Shape(kind, rot, dx, dy)` 多解 `add Cell(tx, ty)` | valid + 运行失败 | `valid`；`run lock {id:1} --execute` → `E_AMBIGUOUS_BINDING`（`REQUIRES 对变量 dx 产生多组不同绑定`） | MATCH |
| `U4-11-unrolled-delete` | P-02-11 批量写（D2） | 固定 4 格逐条显式 `add Cell(px + 0..3, py)` | valid + 运行成功 | `valid`；`run lock_at {id:1} --execute` → `committed`，diff 加 4 行 `[2,0]…[5,0]`（动态表达式可求值） | MATCH |
| `U4-12-straight-perms` | P-02-12 排序/连续段（D2） | 任意三张顺子 = 6 条同名 `StraightAny(p)` 规则 | valid | `valid`（rules=6, ruleRelations=1）；`prove [1]` true（5,3,4）、`[2]` false（3,5,8）、`[3]` true（8,9,10） | MATCH |
| `U4-12-window-straight` | P-02-12 排序/连续段（D2） | 预聚合视图 + `RankDom`/`Window` 两张静态表 + `MissingInWindow` + `FilledWindow`（两级 `NOT`） | valid | `valid`（rules=3, views=1, 静态表 2, strata 3）；`prove FilledWindow [1,3,5]` true、`[2,3,5]` false、`[2,5,5]` false | MATCH |
| `U4-13-random-draw` | P-02-13 随机（D2） | `WHERE` 内单抽 `v = RANDOM(1,6)` 与双抽 `a=…, b=…` | valid | `valid`；`roll` seed 1 → `v=2`、seed 2 → `v=6`（可重放且不同种子不同结果）；`roll2` seed 1 → `v=24`（两次抽取可同命令） | MATCH |
| `U4-13-random-effects` | P-02-13 随机（D1） | `EFFECTS` 里写 `set State(1).v = RANDOM(1,6)` | error | `E_RANDOM_POSITION`｜load｜`U4-13-random-effects.chalk:7:32`｜`RANDOM 只能出现在 OPERATION.WHERE` | MATCH |
| `U4-14-move-gen` | P-02-14 走法生成（D2） | `Step(kind, dx, dy)` 偏移静态表 + 1 条 `CanMove(id, x2, y2)`（8 个马步、边界检查） | valid | `valid`（静态表 2、规则 1）；`prove CanMove [1,6,5]` true、`[1,5,5]` false、`[1,2,3]` true | MATCH |
| `U4-15-history` | P-02-15 历史状态（D2） | `MoveLog` 追加日志 + `Turn.last_seq` 指针 + `LastMove`/`EarlierMove` | valid | `valid`；`prove LastMove [2,8,5,5]` true、`EarlierMove [1]` true、`[2]` false；`run move {seq:3,…}` → 追加 `MoveLog` 一行并把 `Turn.last_seq` 2→3 | MATCH |
| `U4-22-visibility` | P-02-22 隐藏信息（D1） | 一条 `SELECT` 查 `Hand` 全部行（不加任何"谁在看"条件） | valid | `valid`；`query` 返回 4 行，两个玩家的手牌全部返回 `[[1,0,3],[1,1,7],[2,0,4],[2,1,9]]`——语言层无可见性概念 | MATCH |
| `U4-25-or-rule-body` | P-02-25 规则体析取（D1） | 规则体内写 `Item(id,'potion') OR Item(id,'sword')` | error | `E_PARSE_UNEXPECTED`｜load｜`U4-25-or-rule-body.chalk:5:24`｜`期望表达式，实际 'OR'` | MATCH |
| `U4-25-or-split` | P-02-25 规则体析取（D2） | 两条同名 `PotionOrSword(id)` 规则（并集） | valid | `valid`（rules=2, ruleRelations=1）；`prove [1]` true、`[3]` false | MATCH |

> 原始输出：`out/U4-SET-results.{json,txt}` 与每条 `out/U4-*.json`（含完整信封与 `argv`）。

## 2. 读数与口径

1. **规则内聚合被拒的位置是 sema 期（`E_SEM_AGG_POSITION`），不是解析期**——与 M-07/M-09 片段参数（解析期 `E_PARSE_EXPECTED`）不同；错误文案明确写着"只能出现在查询的 SELECT/HAVING/ORDER BY"。
2. **`U4-10-view-count` 的替代只覆盖"非相关、整表分组"的聚合**：`VIEW RankCount` 按 `(player, rank)` 预分组后，`Straight5` 对 5 个固定点数逐点写原子。要"任意窗口长度"就必须再引入 `Window`/`RankDom` 静态表和两级 `NOT`（`U4-12-window-straight`），规则数 3 + 静态表 2；**"按两个规则变量的区间计数"（如棋盘上两格之间有几子）不能由非相关视图直接给出**（无外连接，0 计数会丢组）。
3. **`U4-11-foreach-delete` 的失败发生在运行期**：`validate` 是 `valid`，`run --execute` 才报 `E_AMBIGUOUS_BINDING`（`REQUIRES` 中变量 `dx` 多解）。固定个数的多格写（`U4-11-unrolled-delete`）能一次命令提交 4 行；限制只在于"由关系匹配出的行集"。
4. **`U4-12-straight-perms` 的 6 条规则是"同头命名并集"**（`ruleRelations=1`，strata=1），说明 0.1 的同名规则并集（CAP-07）足以做析取，但代价是每条排列复制 3 个 `Hand` 原子与 2 个比较（S1/S6）。
5. **随机**：单抽与同命令双抽均可用（`dnd` 的 2 次 `RANDOM` 即此用法）；`EFFECTS` 内 `RANDOM` 被拒（`E_RANDOM_POSITION`）；"54 张不重复发牌"没有去重/洗牌原语，需要 54 组绑定或宿主循环。
6. **可见性**：`U4-22-visibility` 的查询原样返回两个玩家全部 4 行——语言层没有"按请求者过滤"的概念；要隐藏只能宿主在返回前过滤。
7. **走法生成与历史状态都不需要新原语**：`U4-14`（1 静态表 + 1 规则）与 `U4-15`（2 存档表 + 2 规则 + 1 操作）只用 0.1 现有构造写出，且 `prove`/`run` 结果正确。

## 3. 证据边界

- 这些探针证明的是 **0.1 现状下 D2 替代写法的可行性与成本**（行数、规则数、视图数、静态表数、宿主代码是否需要）；不证明五游戏的完整案例（05）。
- `U4-10/11/12` 中的 D2 写法都**不是**"推荐写法"，只是"删掉该候选后同一意图要付多少代价"的实测；是否采纳为 0.2 语法/标准库由 04/06/07/11 决定。
- 判定阈值口径（"1 条辅助规则 或 1 个模板 + 0 宿主代码"）在两处细化：静态领域数据表（`Step`、`Window`、`RankDom`）计入"数据"、不计入"辅助规则"；`VIEW` 计入辅助构件。见 03 报告 §6.2 校准记录。

## 4. 复跑

```bash
node scripts/audit/03-probe.js --set U4
# 期望末行：U4-SET probes: 13; match=13; mismatch=0; observe=0
```
