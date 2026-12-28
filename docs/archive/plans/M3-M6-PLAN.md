# M3–M6 分阶段开发计划（顺序执行）

> 制定时间：2026-12-26
> 前置：`docs/archive/plans/NEW-PROJECT-PLAN.md`、`docs/archive/spec/CHALK-SPEC.md`、`docs/archive/spec/COMPILER-RUNTIME.md`
> 当前基线：M0/M1/M2/M3a/M3b/M4 已完成，`node tests/run.js` 61 passed / 0 failed
> 执行原则：**一个里程碑一次只扩一层能力；先补语言层，再用示例验证；每阶段必须留可复跑命令与真实输出。**

---

## 0. 总顺序与门禁

```
M3a 宝可梦式升级进化 ✅ 已完成（顺带补齐 EFFECTS 算术参数与影响分析消费面）
   ↓
M3b D&D 检定 / 优势 / 行动经济 / 法术位 / 状态 ✅ 已完成（顺带修复 PROPERTY 元数据大小写与影响分析传递闭包）
   ↓
M4 存档、迁移与重放工具 ✅ 已完成（依赖 M3 产生多步动作日志）
   ↓
M5 跨类型切片 II（梦幻西游式、卡牌连锁）+ 有界模型检查
   ↓
M6 语言稳定 / 黄金测试集 / 文档冻结 / 验收 #1–#8 逐条举证
```

**阶段门禁（缺一不可）**：

1. `node tests/run.js` 全绿；
2. `docs/archive/spec/CHALK-SPEC.md` 中每个系统示例与内容包示例 0 错误编译（测试第 7 组自动逐字校验）；
3. 若新增或改变语言能力，规范 BNF/语义与实现同一次提交内同步；
4. 禁止在 Runtime / Compiler / Terminal 中加入游戏名、玩法常量或特判；**任何新机制表达不出来时，先改语言层，不改运行时。**

---

## 1. M3：跨类型切片 I（同一编译器 + Runtime）

### M3a 宝可梦式：经验、升级、进化 ✅ 已完成（2026-12-26）

**目标**：证明「成长/进化」这类跨动作状态累积机制可由声明式规则定义，而非硬编码进 Runtime。

**语言层必要扩展（仅此一处）**：
- `EFFECTS` 的原子参数从 `Term` 扩为 `Term | ArithExpr`（参数中的变量必须已在 REQUIRES/WHERE 绑定，且算术结果类型与目标关系签名兼容）。
- 理由：经验累计 `set Pokemon.exp(?p, ?e + ?gain)` 无法用纯 `Term` 表达；此前规范 §12.1 已写出 `set pp(?att, ?mv, ?pp - 1)`，BNF 与实现存在矛盾，本次一并修复。
- 禁止顺带引入 `if/while/FRESH/事件节点` 等无关能力。

**系统定义（`examples/pokemon/system.chalk`）需覆盖**：
- 种族/个体差异（species / base_* / level / cur_hp / exp）
- 属性类型与克制表（ENUM Type + type_chart）
- 伤害公式与派生属性（attack_stat / defense_stat / max_hp / damage，由 level 与 species 派生，改等级或进化后自动重算）
- 经验结算（exp_yield + `award_exp` 动作，击倒对手才给经验，防重复领取）
- 升级（exp_threshold + `can_level_up` 派生规则 + `level_up` 动作，扣阈值经验、提升等级、按新上限补 HP）
- 进化（evolves_to + evolution_level + evolution_type + `can_evolve` + `evolve` 动作，改 species/type 后派生属性与伤害自动变化）
- 道具（rare_candy 加经验，功能性关系 carries 计数）
- 不变量（HP 非负、HP 不超上限、经验非负、等级 1–100）
- 阶段（battle → camp，迁移条件由聚合规则判定，不含具体个体名）

**内容包（`examples/pokemon/kanto.chalkc`）**：只放 `FACT`（皮卡丘/杰尼龟/雷丘、招式、克制表、经验阈值、进化链、道具）。

**验收命令**：
```bash
node tests/run.js
node src/cli.js validate examples/pokemon/system.chalk examples/pokemon/kanto.chalkc
node src/cli.js terminal examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --self pikachu
node src/cli.js prove examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --pred damage --args '["pikachu","squirtle","thunderbolt",10]'
node src/cli.js impact examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --rule derive_max_hp
```
终端建议序列：`attack squirtle thunderbolt`（重复 4 次至击倒，自动迁移 camp）→ `award_exp squirtle` → `level_up` → `evolve` → `use_item rare_candy`。

**实测结果（2026-12-26）**：`node tests/run.js` → **42 passed / 0 failed**（新增 10 项：EFFECTS 算术正反例 3 项 + 宝可梦闭环 7 项）；`validate` → 0 错误 / 9 规则 / 5 动作 / 2 阶段 / 5 命令；`prove` 输出 8 层证明树回溯至 EDB；`impact --rule derive_max_hp` 输出受影响动作 `level_up` 与约束 `hp_within_max`；终端实测等级 15→16、经验 0→120→20、HP 上限 35→37、进化为 raichu 后攻击 22→33、伤害 10→12。同时补上 `depGraph.predicateToActions / predicateToConstraints / predicateToPhases`，使影响分析覆盖动作、约束与阶段。

**通过条件**：
- 击倒前 `award_exp` 不可用；击倒后经验按 `exp_yield` 精确增加、重复领取被 `not defeated` 拒绝；
- 经验达阈值时 `level_up` 可用，等级 +1、经验扣阈值、HP 上限由规则重算且不超新上限；
- 等级达进化门槛时 `evolve` 可用，species/type 改变后 `attack_stat` 与 `damage` 自动上升且证明树指向新物种事实；
- 约束违反（如 HP<0、HP>max）整次回滚；`replay()` 同种子逐事实一致；
- 换一份 `.chalkc`（不同精灵/阈值/进化链）不改 `.chalk` 仍可执行；
- `EFFECTS` 表达式引用未绑定变量报 `E_UNBOUND_VAR`，非数值位置报 `E_TYPE_MISMATCH`。

**明确不做**：个体值 IV/性格/亲密度完整数值体系、招式命中与暴击、进化动画、属性克制全表、地图与剧情。

**风险**：分层与有界算术检查较保守，`RULE Pokemon.max_hp(...)` 属于限定名规则头；若语义分析暴露限制，在语言层最小修正并补测试，不绕过编译器。

---

### M3b D&D 式：检定、优势/劣势、状态、行动经济、法术位、豁免 ✅ 已完成（2026-12-26）

**目标**：验证「资源消耗 + 受控随机 + 回合行动经济 + 状态持续」可由同一语言定义，M3a 的 EFFECTS 算术参数直接复用。

**语言层评估结论（不新增玩法原语）**：
- 行动经济、法术位、状态持续时间全部用 `PROPERTY` / `FUNCTIONAL` 关系表达：`Char.action_points`、`spell_slots(Char, Int, Int)`、`condition_rounds(Char, ConditionKind, Int)`；派生规则 `stunned / poisoned / blessed / can_act / poison_tick`；`end_turn` 用 EFFECTS 算术参数统一递减，不引入计时器原语。
- **确认语言边界**：`ROLL` 次数在每条 `ACTION` 的 WHERE 中静态声明，不能按运行时参数选择骰池；因此普通检定 / 优势 / 劣势 / 劣势豁免是四个独立动作（分别 1、2、2、2 次 `ROLL`），优势/劣势由 `blessed`/`poisoned` 状态在 REQUIRES 中筛选。
- **确认语言边界**：`EFFECTS` 无条件写入；「命中才扣血」用 `pending_spell` / `pending_hit` 事实 + `resolve_spell`（命中）/ `clear_miss`（未命中）两个声明式后续动作表达，不引入 `if` 或条件效果语法。
- 状态域显式化：`end_turn` 递减的每一种状态都要求在内容包中有对应角色的初始轮数元组（通常为 0），这样 EFFECTS 的 `?r` 必然绑定，避免「只有部分角色中毒导致整回合动作不可用」。

**发现并修复的编译器缺陷（非玩法扩展）**：
1. `parser.js` 把 `PROPERTY` 修饰键存为大写 `MIN/MAX/DEFAULT`，而 `analyzer.js` 的内容装载校验读小写 `min/max` → 导致 `PROPERTY` 的 MIN/MAX 从未生效。已统一为小写键，与规范 §4.2 一致，并补内容包越界反例测试。
2. `impact` 命令原先只统计规则头谓词的直接消费者，无法反映「改 `stunned` → 影响 `can_act` → 影响全部动作」。已改为规则头 + 下游规则头谓词的传递闭包，仍不含任何游戏语义。

**交付物**：`examples/dnd/system.chalk`（7 规则 / 10 动作 / 2 阶段 / 10 命令 / 5 约束 / 4 不变量规则）、`examples/dnd/campaign.chalkc`（纯 FACT，hero + goblin、2 个法术、显式状态域）。

**验收命令与实测输出**：
```bash
node tests/run.js                                                       # 52 passed / 0 failed（新增 10 项 M3b）
node src/cli.js validate examples/dnd/system.chalk examples/dnd/campaign.chalkc
# ✓ DndAdventure：0 错误 · 7 规则 / 10 动作 / 2 阶段 / 10 命令
node src/cli.js prove examples/dnd/system.chalk examples/dnd/campaign.chalkc --pred poison_tick --args '["goblin",3]'
# poison_tick ← poisoned ← condition_rounds(goblin,@poisoned,2) + condition_damage(@poisoned,3)
node src/cli.js impact examples/dnd/system.chalk examples/dnd/campaign.chalkc --rule stunned
# 下游规则 can_act；受影响动作 ability_check, ability_check_adv, ability_check_dis, saving_throw, saving_throw_dis, cast_spell
```

**通过条件实测**：同种子重放逐事实一致；`ability_check_adv` 两次 `ROLL` 写入同一 `actionLog[0].draws`；法术位为 0 的 goblin 与耗尽 3 格的 hero 施法均 `UNAVAILABLE` 且 `version/rngState/facts` 零变化；行动点归零后第三次动作 `UNAVAILABLE` 且零变化，`end_turn` 恢复；`end_turn` 使 hero `@blessed 1→0`、goblin `@poisoned 2→1→0` 并按定义改变 `ability_check_adv` / `suffer_poison` 可用性；替换内容包引入 `@stunned 2` 后 `can_act` 消失、两轮 `end_turn` 后恢复；`PROPERTY MAX` 越界内容包报 `E_CONTENT_TYPE`；全灭触发 `combat → aftermath` 并锁定动作。

**明确不做**：完整 D&D 5e 规则书、法术清单、格子战场与实时计时、按运行时参数动态选择骰池、条件化 EFFECTS 语法。

---

## 2. M4：存档、迁移与重放工具 ✅ 已完成（2026-12-26）

**目标**：把 Runtime 已有的 `edb / rngState / actionLog / version` 变成可持久化、可校验、可迁移、可重放的正式能力（对齐架构 §3.6）。

**交付物**：`src/chalk/save.js`、`src/cli.js` 的 `save / load / migrate / replay` 子命令、`tests/fixtures/{pokemon.log.json,migrations.json}`、`tests/run.js` §8 九项验收。

**格式定稿（相对草案的两处修正）**：
- `edb` 由 `pred(arg, ...)` 字符串改为结构化 `[{pred, args}]`，避免字符串字面量含逗号/引号/括号时的解析歧义；按 canonical JSON 稳定排序。
- 校验和额外覆盖 `seed`（草案遗漏，篡改种子会让重放结果不一致），即 `fnv1a32(canonical({edb, phase, rngState, seed, actionLog}))`；`systemVersion / contentPack / contentVersion` 不参与校验和，以便版本迁移。正式格式与错误码已写入 `CHALK-SPEC.md` §11.1。

**已实现能力**：
- 校验和覆盖 `edb + phase + rngState + seed + actionLog`，篡改任一项即 `E_CHECKSUM`；结构错误报 `E_SAVE_FORMAT`。
- 装载时按 `PROPERTY DEFAULT` 补齐已出现实体的缺失属性并重算 checksum；按类型/枚举/`MIN/MAX/REQUIRED`/`FUNCTIONAL`/`phase_state`/约束检查（`E_SAVE_CONTRACT`）。
- 迁移链 `migrations.json`：`{from, to, ops}` 有序变换，通用 EDB 操作集 `add_fact / del_fact / rename_pred / map_value / set_phase`（`add_fact` 对 FUNCTIONAL 关系按功能键替换），每跳重算校验和，无可达路径报 `E_SAVE_VERSION`，未知操作报 `E_MIGRATION_OP`。迁移不重写 `actionLog`，仅在新旧动作语义兼容时可重放一致。
- `replay` 从内容包 + 种子 + 动作日志重建实例，逐事实比对 EDB/IDB 与 RNG/阶段；失败给出首个失败步骤与 `explainUnavailable`。

**验收命令与实测输出**：
```bash
node tests/run.js                                                    # 61 passed / 0 failed（新增 9 项 M4）
node src/cli.js save examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --log tests/fixtures/pokemon.log.json --out tests/shots/pokemon.save.json
# ✓ 存档生成：fnv1a:473172ff · 阶段 camp · EDB 37 条 · 动作日志 8 步
node src/cli.js load examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --save tests/shots/pokemon.save.json
# ✓ 存档校验通过：fnv1a:473172ff · 系统版本 1.0 · 阶段 camp
node src/cli.js replay examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --save tests/shots/pokemon.save.json
# ✓ 重放一致：8 步 · EDB 与 IDB 逐事实相同 · RNG/阶段一致
node src/cli.js migrate examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --save tests/shots/pokemon-0.9.save.json --migrations tests/fixtures/migrations.json --out tests/shots/pokemon-1.0.save.json
# ✓ 迁移完成：1.0 · 0.9→1.0（4 项操作全部生效）· 校验和 fnv1a:4fe5c0ca
```
**通过条件实测**：正常存档 load 后事实集与 RNG/阶段/版本完全一致；篡改 EDB/阶段/RNG/种子/动作日志均 `E_CHECKSUM`；0.9 旧存档（旧谓词 `pokemon_exp`、废弃 `legacy_flag`、旧阶段 `fighting`）经迁移链恢复为 1.0 且迁移后实例可继续执行 `use_item`；默认补齐测试把缺 `P.score` 的实体补齐为 DEFAULT 7 并继续行动；`MIN/MAX/REQUIRED`/类型/功能冲突/不变量违反均 `E_SAVE_CONTRACT`；同输入两次迁移输出逐字节一致；`replay` 篡改日志给出首个失败步骤与 `explainUnavailable`。

**明确不做**：云存档、多人同步、二进制压缩格式、自动 schema 推断迁移、迁移时重写历史动作日志。

---

## 3. M5：跨类型切片 II + 有界模型检查

### M5a 梦幻西游式回合制与卡牌连锁

**梦幻西游式最小切片（`examples/mhxy/`）**：多单位战斗（队伍/单位/站位）、阵法加成关系、门派技能消耗、召唤兽、经济交易、任务进度。全部以 `TYPE/RELATION/FUNCTIONAL/RULE/ACTION/PHASE` 表达；不使用新玩法原语。

**卡牌连锁切片（扩展 `examples/card/`）**：牌库/手牌/弃牌堆、费用、触发条件、连锁结算顺序（以后续动作 + 阶段/状态事实表达，不引入「栈」原语）、胜负判定。

**验收**：同一编译+Runtime 运行两类切片 + `replay`；断言阵法加成改变伤害、交易双方资源总额守恒、连锁结算顺序确定且可解释。

### M5b 有界模型检查（`check` 命令）

**目标**：在给定有界范围内搜索动作序列，回答「是否存在合法动作导致不变量违反 / 进入某阶段 / 某事实成立」，并给出可复现反例。

**语言/无关性约束**：检查器只消费 IR + 初始内容包，不读取任何游戏名或机制；搜索边界由用户显式给出（`--max-steps N --max-branch K`）。

**验收命令**：
```bash
node src/cli.js check examples/pokemon/system.chalk examples/pokemon/kanto.chalkc --max-steps 6 --max-branch 4 --invariant hp_non_negative
```
**通过条件**：在合法有界内未发现反例则报 `NO_COUNTEREXAMPLE (bounded)`；构造一个存在反例的小系统能返回可重放的动作序列（用 `replay` 复现同一违反）；超界明确报 `BOUNDED_INCOMPLETE`，不谎称「已证明安全」。

**明确不做**：无界模型检验、完整五类游戏商业内容、图形界面。

---

## 4. M6：语言稳定、黄金测试集与文档冻结

**目标**：把 M0–M5 的所有承诺变成逐条可执行的验收证据，冻结 v0.1 规范，避免重演旧项目「文档宣称完成、代码与测试不符」。

**交付物**：
- `tests/golden/`：每类游戏一组黄金输入（系统 + 内容 + 动作日志 + 期望事实集/证明树摘要/失败诊断）；
- `docs/archive/spec/CHALK-SPEC.md` 勘误与 v0.1 冻结标记；`docs/archive/spec/COMPILER-RUNTIME.md` 同步；
- `docs/ACCEPTANCE.md`：逐条映射最终验收标准 #1–#8，每条给出命令、实测输出与判定，无「未验证」项；
- 示例库：`examples/{mud,card,pokemon,dnd,mhxy}/`，全部纳入 `node tests/run.js` 回归。

**验收命令**：`node tests/run.js`（含黄金集 + 规范一致性 + 全示例编译与执行）。

**通过条件**：#1–#8 全部有可执行证据；任何规范语句样例与实际编译器/运行行为一致；无玩法原语泄漏到 Runtime 源码（用静态检查脚本扫描 `src/chalk/` 中的游戏专名与硬编码机制词）。

---

## 5. 里程碑依赖与工作量边界（直面难度）

| 里程碑 | 依赖 | 关键难点 | 若受阻的最小可用交付 |
|---|---|---|---|
| M3a | M1/M2 | EFFECTS 算术的安全绑定、限定名规则头、聚合驱动阶段迁移 | 仅伤害+经验+升级，进化留到 M3b |
| M3b | M3a | 状态持续时间的声明式表达（不引计时器原语） | 检定/优势/法术位/行动经济，状态简化 |
| M4 | M3 | 存档默认值与 PROPERTY 元数据一致性、迁移链语义 | 仅 checksum + load + replay |
| M5a | M3/M4 | 连锁结算不靠栈原语的表达力 | 梦幻西游切片或卡牌连锁二选一先落地 |
| M5b | M4/M5a | 搜索空间爆炸与反例可读性 | 有界深度 BFS + 明确 BOUNDED_INCOMPLETE |
| M6 | 全部 | 证据完整性与文档漂移 | 黄金集与验收表先行，规范勘误随后 |

**项目经理底线**：任一里程碑若需要向 Runtime 添加「宝可梦式/ D&D 式/回合制」专用分支，视为抽象失败，停止该实现并回到语言层重新设计；宁可缩小切片范围，也不破坏「机制由 DSL 定义」这一根本目标。
