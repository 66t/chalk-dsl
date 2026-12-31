# RM-33 落点映射：01 §5.1「文档 / 演示 / 插件样本」→ 0.2 同步处置

> 依据：[01 §5.1](../../01-DIRECTION-CORRECTION.md)（文档 13 / 演示 2 / 插件 3）；[13 §6](../../13-SPEC-0.2-DRAFT.md)「文档/教程/手册/演示/插件样本：同步新写法 + 版本注记；**0.1 文档不改原文**」；DEC-04；[清理台账](../../../CHALK-0.2-CLEANUP-LEDGER.md) §4.1。
>
> 口径：**0.1 文档原文不改写**，只在顶部与各 HP 段落追加「0.2 版本注记」（指出新写法并链接 0.2 示例 / 规范条款）；演示拆成「0.1 基线保留 + 0.2 边界新演示」；插件样本直接迁移到 0.2 写法。

## 1. 文档 13 处

> 01 §5.1 记「文档 13」，按所列 `file:line` 逐点复核实为 **16 点**（规范 4 + 教程 6 + 书 3 + 手册 3；其中教程 `:5` 是 2026-12-30 顶部注记行本身，正文落点 15）。下表按 16 点全列，行号为 01 审计时快照行号。

| # | 落点（01 行号） | 0.1 原文内容 | 处置（RM-33） |
|---|---|---|---|
| 1 | `docs/spec/CHALK-SPEC-v0.1.md:141`（CON-01） | 约束违反 → `E_INVARIANT` 整体回滚（一般条款，非 HP 专属） | **不改**（0.1 规范冻结，DEC-04）；0.2 增量见 13 §4 + `CHALK-SPEC-v0.2.md` §1.3 |
| 2 | `docs/spec/CHALK-SPEC-v0.1.md:566`（§20.4 `HpNonNeg`） | `CONSTRAINT HpNonNeg { Hero(_, hp, _), hp < 0 }` | **不改**（冻结）；0.2 规范版本文件判读优先级：与增量冲突处以 13 为准 |
| 3–4 | `docs/spec/CHALK-SPEC-v0.1.md:597,603`（`hurt(9999)` → `E_INVARIANT` 逐字输出） | §20.4 `m-rng` 示例把溢出扣血交给约束回滚 | **不改**（冻结）；0.2 新写法见 `examples-v0.2/dnd/system.chalk`（`MAX(0, hp - damage)`）与 13 §4 |
| 5 | `docs/CHALK-TUTORIAL.md:5`（顶部注记行） | 2026-12-30 校正注记 | **更新为 0.2 已落地版本**：写明 `CLAMP`/`IF/ELSE`、0.2 规范版本文件、13 §3/§4、`examples-v0.2/battle`、插件样本已迁移 |
| 6–7 | `docs/CHALK-TUTORIAL.md:540,542`（§10 `HpNonNegative` 代码块） | 约束示例代码 | 原文保留；代码块后加「**0.2 版本注记（§10 示例）**」（`CLAMP` 截断提交、约束只留真不变量） |
| 8 | `docs/CHALK-TUTORIAL.md:548`（§10.1 语义要点） | 「存在 `hp < 0` 的角色 → 违规」 | 原文保留；由 §10 示例注记覆盖（不改条款语义） |
| 9 | `docs/CHALK-TUTORIAL.md:732`（§13 清单表 `CONSTRAINT HpNonNegative`） | 示例清单行 | 原文保留（0.2 清单见 `examples-v0.2/README.md` 迁移台账） |
| 10 | `docs/CHALK-TUTORIAL.md:767`（§13.2 流程含 `HpNonNegative`） | 提交流程图文本 | 原文保留；流程图后加「**0.2 版本注记（§13.2）**」（`CLAMP` + 删约束，约束 1→0） |
| 11 | `docs/CHALK-BOOK.md:879`（`E_INVARIANT … HpNonNegative` 输出示例） | 约束回滚真实输出 | 原文保留；其后加「**0.2 版本注记（§6.2 输出示例）**」 |
| 12 | `docs/CHALK-BOOK.md:882`（「第 15 章你会亲手触发 `HpNonNegative`」） | 教学承诺 | 原文保留（同 §6.2 注记已写明第 15 章 0.2 下改为 `MAX(0, …)`） |
| 13 | `docs/CHALK-BOOK.md:2440`（第 15 章 `CONSTRAINT HpNonNegative`） | 酒馆悬赏系统约束 | 原文保留；第 15 章代码块后加「**0.2 版本注记（第 15 章约束）**」 |
| 14 | `docs/manual/index.html:1014`（`E_INVARIANT … HpNonNegative` 输出） | 约束回滚输出示例 | 原文保留；其后加「0.2 版本注记」callout |
| 15 | `docs/manual/index.html:1786`（第 13 章 `CONSTRAINT HpNonNegative` 代码） | 酒馆系统代码 | 原文保留；代码块后加「0.2 版本注记」callout |
| 16 | `docs/manual/index.html:1821`（「三条约束」讲解行） | 数据护栏三约束 | 原文保留；其后加「0.2 版本注记」callout（0.2 只留 `GoldNonNegative`/`TurnsPositive`） |

> 手册另在文首状态栏补「0.2 版本注记（2026-12-31）」callout（0.1 手册此前缺顶部注记）。
> 0.2 规范版本文件 [CHALK-SPEC-v0.2.md](../../../spec/CHALK-SPEC-v0.2.md) 与 13 §3/§4 是 0.2 用法的权威出处；0.1 冻结文本中 `HpNonNeg` / `hp < 0` / `E_INVARIANT` 示例逐字未动。

## 2. 演示 2 处

| # | 落点（01 行号） | 0.1 原文 | 处置（RM-33） |
|---|---|---|---|
| 1 | `scripts/demo-three-cases.js:299,302`（battle 溢出回滚分支） | 演示 `E_INVARIANT` / `HpNonNegative` 回滚为"特性" | 0.1 基线演示**保留**（`run-all` 的 R5-1 依赖 48 步 / 291 断言，0.1 冻结行为，DEC-04）；分支前后加「0.2 版本注记」注释与打印行，指明 0.1 行为并指向新演示 |
| 2 | `scripts/demo-three-cases.js:494-506`（quest 负奖励回滚） | 演示 `NonNegativeInventory` 回滚 | 同上保留；注释/打印行说明这是**真不变量**（内容包非法），0.2 仍回滚，与 HP 截断边界不同 |
| 新增 | `scripts/demo-boundary-02.js` | — | **0.2 边界语义演示**（`createHost({lang:'0.2'})` + `examples-v0.2/`，固定 seed）：battle `CLAMP` 钳 0 提交（hp 40→0、可重放）、card `MAX(0,…)` 钳 0 提交并 `EnemyDown`、quest 真不变量 `E_INVARIANT`/`NonNegativeInventory` 回滚；**7 步 / 47 断言 PASS** |

## 3. 插件样本 3 处

| # | 落点（01 行号） | 0.1 原文 | 处置（RM-33） |
|---|---|---|---|
| 1 | `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk:76-78`（`CONSTRAINT HpNonNegative`） | 旧 HP 回滚约束 | **删除**（约束 1→0）；头部语法注记改为 CHALK 0.2 并指向 13 §3/§4 与 `examples-v0.2/battle` |
| 2 | 同文件 `Damage` 两分支 / `NextTurn` 两分支 | 多条同名互补规则 | 合并为单一规则 + `IF/ELSE` 糖（脱糖后规则数仍 7） |
| 3 | 同文件 `:148`（`new_hp = target_hp - damage`） | 直接相减、溢出靠约束回滚 | 改为 `new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`，`REQUIRES` 增绑 `Character(target, _, target_max_hp, _, _, _, _)` |

> 校验：`CHALK_LANG=0.2 validate` → valid（`languageVersion="0.2"`、rules 7 / constraints 0 / operations 3 / commands 3）；`CHALK_LANG=0.1 validate` → 被拒（`E_PARSE_EXPECTED` @ `IF`），证明样本已是 0.2 写法。插件 IDE 侧对 `IF/ELSE`、`MAX/MIN/CLAMP` 的高亮/补全/校验归 **RM-34**（本任务不改 `src/` 与插件代码）。

## 4. 判定口径（T-33）

- T-33-01：教程/书/手册顶部注记写明「0.2 已实现」并给出 `CLAMP(target_hp - damage, 0, target_max_hp)`、`examples-v0.2` 链接；教程 ≥3 处、书 ≥2 处、手册 ≥4 处「0.2 版本注记」。
- T-33-02：三份 0.1 文档仍含 `HpNonNegative` 原文；`CHALK-SPEC-v0.1.md` 仍含 `HpNonNeg` / `CON-01`（冻结）。
- T-33-03：插件样本无 `HpNonNegative`、有 `IF raw > 0 {` / `IF candidate_hp > 0 {` / `CLAMP(target_hp - damage, 0, target_max_hp)`；0.2 validate valid。
- T-33-04：同一份样本 0.1 validate 报 `E_PARSE_EXPECTED`。
- T-33-05：`scripts/demo-boundary-02.js` 退出 0，输出含 `DEMO PASS：0.2 边界演示 7 步，47 项断言全部通过`、`Slime.hp 40→0`、`DuelState=[[1,0,0,1]]` / `EnemyDown=[[1]]`、`E_INVARIANT constraint=NonNegativeInventory`，且不含 `HpNonNegative`。
- T-33-06：`scripts/demo-three-cases.js` 退出 0，仍为 `48 步，291 项断言`，输出含 `0.2 版本注记`、`demo-boundary-02.js`、`constraint=HpNonNegative`。
- T-33-07：本映射文件存在且覆盖 13/2/3 三类计数与各落点路径。
