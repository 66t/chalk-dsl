# CHALK 0.2 交付收口总览（2026-12-31 · 0.2 完结）

> 状态：**0.2 完结**（01–13 交付完成 + DEC-01…23 决议闭环 + 原型偏差清零 + 校验通过）；**R1 已完成（2026-12-31）**：[13](13-SPEC-0.2-DRAFT.md) 定稿 v1.0（`languageVersion = "0.2"` + 测试骨架）；**R2 已启动（2026-12-31）**：**RM-21 完成**（`languageVersion = "0.2"` 落地 `src/core/lang.js` + 版本门控；[0.2 规范版本文件](../spec/CHALK-SPEC-v0.2.md)；`tests-v0.2/` 套件 T-14 18/18；0.1 套件 20/20；**R2 续（2026-12-31）：RM-22 完成——条件糖 IF/ELSE/ELSE IF parser 脱糖为同名互补规则，`tests-v0.2/t06-cond.js` T-06 12/12；**RM-23 完成**——标量 `MAX/MIN/CLAMP`（`src/sema/analyzer.js` + `src/interp/eval.js`，仅 0.2 生效），`tests-v0.2/t07-boundary.js` T-07-01…11 16/16；0.2 套件 46/46，0.1 全量 20/20；**RM-26 完成**——09 主干 0.2 实测回填（5 用例 19/19 步 + 封顶 2 用例 6/6 步、旧写法 0.1 下 8/8 步；总行口径修正 −1/文件；见 [09 §11](09-EXPRESSION-COST.md#11-r2-实测回填rm-262026-12-31)）与全量回归（0.2 套件 46/46、0.1 全量 20/20），证据 `data/r2/`；**Gate R2 达成，R2 收口**；**R3 启动（2026-12-31）：RM-31 完成**——`examples-v0.2/` 7 套迁移（battle/card/pokemon/dnd 条件分支改 `IF/ELSE`、HP 溢出改 `CLAMP`/`MAX` 钳 0 并删 HP 回滚约束；quest/buy-item/mud 原样兼容）+ `tictactoe/` 新游戏，`tests-v0.2/t31-examples.js` T-31-01…09 **9/9**；**RM-32 完成**——`tests-v0.2/golden/` 13 用例 / 127 步按钳制语义生成期望（0.2 期望无 HP 旧约束名、溢出 `E_INVARIANT` 清零；0.1↔0.2 同名 9 用例逐步骤等价），`tests-v0.2/t32-golden.js` T-32-01…08 **8/8**；0.2 套件 **63/63**、0.1 全量 **20/20**；0.1 golden 归档保留）；**R3 续（2026-12-31）：RM-33 完成**——0.1 文档不改原文加「0.2 版本注记」（教程/书/手册；手册补首注）、插件样本 `chalk-demo/battle` 迁移 0.2（`IF/ELSE` + `CLAMP`、删 `HpNonNegative`）、新增 `scripts/demo-boundary-02.js` 0.2 边界演示（7 步 / 47 断言）+ 0.1 基线演示保留加注记，`tests-v0.2/t33-docs.js` T-33-01…07 **7/7**；0.2 套件 **70/70**、0.1 全量 **20/20**；证据 `data/r3/`）；**R3 续（2026-12-31）：RM-34 完成**——Rider 插件 0.2.1（`IF/ELSE/ELSE IF` 高亮/解析/补全、`MAX/MIN/CLAMP` 补全/着色/校验，`Syntax02Test` 10 用例，JUnit **22/22**，`chalk-rider-0.2.1.zip`）；0.2 套件 **70/70**、0.1 全量 **20/20**）；**R3 收口 / RM-35 完成 / Gate R3 达成（2026-12-31）**——v0.2 规范收口为单文件 [CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md)（卷 A 0.2 增补条款 + 卷 B v0.1 全文逐字内嵌）、发布说明 [RELEASE-NOTES-v0.2.md](../RELEASE-NOTES-v0.2.md)、发布包 `scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip` + `MANIFEST.json`）、`T-35-01…08` **8/8**；0.2 套件 **78/78**、0.1 全量 **20/20**；**0.2 内部发布**；**R4 已立项（2026-12-31）**：依 DEC-10 / DEC-14 立项「结构化字段块实参」——[14 立项书](14-R4-METAPROG-CHARTER.md) + [ADR-0026](../adr/0026-r4-structured-field-block-args.md)；负责人已确认 14 §12 六项按建议默认（**新开 0.3 edition**、仅新建表、语法、64 条目、0 新码、默认仍 0.1）；**R4-1/R4-2 已完成（2026-12-31）**：ADR-0026 转 **Accepted**、S-08 草案 [15](15-SPEC-0.3-S08-DRAFT.md) v1.0、实现 `lang.js`/`ast.js`/`parser.js`/`template.js` 4 文件 +130/−15 行（0.3 edition + 字段块解析/展开；探针 `rm42-probe.*` 23/23；0.2 套件 78/78、0.1 全量 20/20）；0.1/0.2 冻结面零改动；**R4-3 完成（2026-12-31）**：正式套件 [tests-v0.3/](../../tests-v0.3/README.md)（`run.js` + `t40-fieldblock.js` T-40-01…12 + `fixtures/t40/`）**12/12**，证据 `data/r4/rm42-v03-suite.txt` 与落点映射 `data/r4/rm42-landing-map.md`；0.2 套件 78/78 复跑通过
> 口径：本目录 01–13 为 0.2 的**研究与方案交付物**，不是发布规范；研究阶段（01–13）0.1 冻结面（`docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`）**零改动**；阶段五原型仅在沙箱 `.chalk-tmp/stage5/proto` 运行，补丁以评估资产留档（`data/stage5/ARM-s5.patch`）。**R2 实现期（2026-12-31 起）**：按 13 §5.1 在 `src/` 落地 0.2（版本门控，默认 0.1 不变，0.1 套件 20/20；0.2 经 `--lang 0.2` / `CHALK_LANG=0.2` 启用），并新建 `docs/spec/CHALK-SPEC-v0.2.md` 与 `tests-v0.2/`。
> 方向权威：[../CHALK-0.2-GOALS.md](../CHALK-0.2-GOALS.md)（rev.2，元编程主轴）· 路线图：[10-ROADMAP.md](10-ROADMAP.md) · 决策：[11-DECISIONS.md](11-DECISIONS.md)

## 1. 交付清单（01–13 + R4 14/15）

| # | 文档 | 状态 | 关键结论 / 证据 |
|---|---|---|---|
| 01 | [01-DIRECTION-CORRECTION.md](01-DIRECTION-CORRECTION.md)（方案：[01-AUDIT-PLAN.md](01-AUDIT-PLAN.md)） | 已完成 | 方向校正与能力审计；§9.2 已按 rev.2 纠偏 |
| 02 | [02-COMMON-STRUCTURE.md](02-COMMON-STRUCTURE.md) | 已完成 | 13 槽位、33 机制归位、24 条候选原语、元编程十项对照 |
| 03 | [03-CORE-PRIMITIVES.md](03-CORE-PRIMITIVES.md)（方案：[03-CORE-PRIMITIVES-PLAN.md](03-CORE-PRIMITIVES-PLAN.md)） | 已完成（U1–U6） | M-01…M-12 保留基线；27 候选：保留核心 20 / 移出标准库 2 / 留宿主 2 / 不做 2 / 待定 1；四类结构缺口 4/4；不做的 16 条 + 越界反例 11/11 被拒；探针 M-SET 25/5/0、U3-SET 11/0、U4-SET 13/0 |
| 04 | [04-LAYERING.md](04-LAYERING.md)（方案：[04-LAYERING-PLAN.md](04-LAYERING-PLAN.md)） | 已完成（U1–U6） | 层模型 L1/L2/L3/M/H；DEC-05 判「部分成立需修正」；27+M-01…M-12+NB-01…16 全落层；依赖规则 D-04-01…08；L2 以 `.chalk` 模块交付、0 新关键字；PR-04 7/7 |
| 05 | [05-FIVE-GAMES.md](05-FIVE-GAMES.md)（方案：[05-FIVE-GAMES-PLAN.md](05-FIVE-GAMES-PLAN.md)） | 已完成 | 五游戏 × 两实现 + 新游戏接入，11 探针 0 mismatch；缺口矩阵与两实现对照 |
| 06 | [06-IF-ELSE-MODEL.md](06-IF-ELSE-MODEL.md) | 已完成 | 四方案 A/B/C/D；**推荐 B 结构化条件糖**（`IF / ELSE IF / ELSE` 目标块，脱糖为同名互补规则，L1 核心语法糖）；条件一期只比较型；无隐式默认；EXP-01/A1 原型 +98 −5、20/20 |
| 07 | [07-HP-BOUNDARY-SEMANTICS.md](07-HP-BOUNDARY-SEMANTICS.md) | 已完成 | 计算/截断/不变量三分；四形态比选**推荐 C4**（`MAX(a,b)`/`MIN(a,b)` 2 参标量 + `CLAMP(x,lo,hi)` 3 参，规则体 1 参 `MAX` 仍 `E_SEM_AGG_POSITION`）；规范变更草案 S-07.1…5 与测试 T-07-01…12 |
| 08 | [08-ARCHITECTURE-IMPACT.md](08-ARCHITECTURE-IMPACT.md)（方案：[08-ARCHITECTURE-IMPACT-PLAN.md](08-ARCHITECTURE-IMPACT-PLAN.md)） | 已完成（EXP-01…10） | 20 模块无根本缺陷；改判 `template.js`（声明级受限元编程基线，**不可裁剪**，需局部扩展）、`rng.js`（可直接支持）、`prove.js`（糖路线可直接支持）；三个核心锚点；E-4a…d 复核；`data/exp08/` 全套资产；**C2/C4 全量回归已补齐（均 20/20）** |
| 09 | [09-EXPRESSION-COST.md](09-EXPRESSION-COST.md) | 已完成（**v1.1：R2/RM-26 主干实测回填**） | 三组双实现：05 A/B（五游戏 469→450 有效行，−4.1%）、06 条件糖（36→30 有效行 / 3→1 规则，−16.7%）、07 边界（38→32→29；封顶 36→22，−38.9%）；不单以行数论优劣；§11 主干 0.2 复跑 5 用例 19/19 步 + 门控实测 + 总行口径修正（−1/文件） |
| 10 | [10-ROADMAP.md](10-ROADMAP.md) | 已完成 | R0–R6、RM-01…65、Gate R0–R3、风险 Top 8、明确不做 NB-01…16 |
| 11 | [11-DECISIONS.md](11-DECISIONS.md) | **已完成并决议（v1.1）** | DEC-01…23：选项/建议/影响/**决议**；**全部按建议采纳**（负责人授权自行处理，逐项可追认）；一页纸总表 23/23 |
| 12 | [12-STAGE5-PROTOTYPE.md](12-STAGE5-PROTOTYPE.md) | 已完成（**v1.1 收尾**） | 组合原型 A1 条件糖 + C4 边界函数：`data/stage5/ARM-s5.patch` **+124 −7**；09 样本 19/19、组合样本 3/3、全量回归 20/20；负例 5/5 符合草案或已定案（修 2 条偏差、1 条按 DEC-03 定案沿用既有诊断） |
| 13 | [13-SPEC-0.2-DRAFT.md](13-SPEC-0.2-DRAFT.md) | **R1 定稿 v1.0** | 0.2 规范版本草案定稿：S-06 条件糖、S-07 边界函数、S-VER 版本策略（`languageVersion = "0.2"`，A：J1+J3，反向兼容格）、迁移要求、**测试骨架（G-0.1…0.4、T-06/T-07/T-14）**、未纳入项、§9.1 六问决议 + §9.3 定稿结论 |
| 14 | [14-R4-METAPROG-CHARTER.md](14-R4-METAPROG-CHARTER.md)（配套：[ADR-0026](../adr/0026-r4-structured-field-block-args.md) **Accepted**、[15 S-08 草案](15-SPEC-0.3-S08-DRAFT.md)、[tests-v0.3/](../../tests-v0.3/README.md)） | **已立项并已实现（2026-12-31，R4 立项书 v1.0 + R4-1/R4-2/R4-3）** | 依 DEC-10 / DEC-14 立项「结构化字段块实参」：`APPLY` 可传字段块 `{ ... }`、模板体 `TABLE $t { $fields }`；**新开 0.3 edition**（`languageVersion: "0.3"`，默认仍 0.1，0.1/0.2 冻结；负责人确认 §12 六项按建议默认）；AST 层结构化替换；0 新关键字/错误码/Host API；RM-42 主线 + RM-45 成本对照，RM-43/44 不做挂账；`MAX_FIELD_BLOCK_ITEMS = 64`；**T-40 12 用例已落 `tests-v0.3/`（12/12）**；实现 4 文件 +130/−15 行；探针 23/23、0.2 套件 78/78、0.1 全量 20/20 |
| 15 | [15-SPEC-0.3-S08-DRAFT.md](15-SPEC-0.3-S08-DRAFT.md) | **R4 工作稿 v1.1（2026-12-31）** | 0.3 规范增量草案：S-08-01…06（字段块实参语法、表体块形参、结构化展开、卫生、有界与错误码、版本与存档）、T-40 条款互查表（T-40-02/07/10 措辞已与实现事实对齐）、R4-2 实现落点与 R4-3 正式套件落点；R4-5 收口时并入 `docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A S-08 + 卷 B v0.2 逐字内嵌） |

## 2. 阶段五组合原型证据（`data/stage5/`，v1.1）

| 项 | 结果 | 文件 |
|---|---|---|
| 合并补丁 | lexer +1 −1、parser +98 −4、analyzer +16 −1、eval +9 −1 → **+124 −7** | [ARM-s5.patch](data/stage5/ARM-s5.patch) |
| 09 样本（05 表 / 三重条件 / HP 手工 / HP 条件 / HP 边界） | **19/19 PASS** | [S5-exp09.json](data/stage5/S5-exp09.json) |
| 组合样本（同规则体 `IF/ELSE` + `MIN`） | **3/3 PASS** | [S5-combo.json](data/stage5/S5-combo.json) |
| 全量回归（`run-all --with-verify`） | **20/20 PASS**（elapsedMs=209992；v1.1 修复后重跑） | [S5-reg.txt](data/stage5/S5-reg.txt) |
| 负例诊断（5 项） | `bad-if` → `E_PARSE_EXPECTED` line 5 col 11；`bad-clamp` → `E_SEM_ARITY`；`bad-max-arity` → `E_SEM_AGG_POSITION`（DEC-03 定案沿用）；`bad-type`/`bad-clamp-type` → `E_TYPE_MISMATCH`；**5/5 符合草案或已定案** | [S5-diag.json](data/stage5/S5-diag.json) |

**v1.1 收尾（2026-12-31）**：修 2 条原型偏差（`bad-if` 错误位置改传条件 `span`、analyzer 对 `CLAMP` 非 3 参报 `E_SEM_ARITY`）；`bad-max-arity` 按 DEC-03 定案"非 2 参不视为标量，沿用既有聚合诊断"；补丁 +120 −7 → **+124 −7**；样本/组合/回归/负例全部重跑。另补 **C2 形态全量回归 20/20**（[EXP-03-C2-reg-full.txt](data/exp08/out/EXP-03-C2-reg-full.txt)，elapsedMs=210856），EXP-03 四臂的全量缺口关闭。

**仍不在 0.2 范围内（由 11 决议定案，转 10 路线图）**：条件效果（DEC-21 首批不做，R2/RM-24 条件性）；目标型 IF 条件与 `E_SEM_BRANCH_BINDING`（DEC-02：R2 评估）；批量写（DEC-17 A）、规则内聚合（DEC-18 A）、可见性宿主过滤（DEC-19 H1，R5）、元编程扩展（DEC-14：R4 首批只做结构化字段块实参）、版本与迁移（DEC-16 A，R1/R2/R3）。

## 3. 收口校验（2026-12-31）

| 校验 | 结果 |
|---|---|
| 冻结面零改动 `git diff --stat 604f5f6 -- src docs/spec tests examples` | 空（另查 `docs/ACCEPTANCE.md`、`docs/ERROR-CODES.md`、`docs/HOST-API-V1.md`、`docs/VERSIONING.md` 亦空） |
| `node scripts/run-all.js --with-verify` | 20/20 |
| `node scripts/check-doc-links.js` | 0 断链（176 文件 / 849 链接） |
| `node scripts/scan-no-game-terms.js` | 25 文件 / 0 命中 |
| 主干源码 | 未改；阶段五补丁与评估臂补丁仅留档于 `data/` |

> 注：本表是 **0.2 收口时（研究阶段，2026-12-31 之前）** 的校验快照。**R2 起**按 13 §5.1 在 `src/` 落地 0.2（版本门控，默认 0.1 不变），「冻结面零改动」「25 文件」两行不再适用（链接计数已随 R2 新增文档更新为 177/856，RM-26 复跑）——R2 校验口径：`run-all --with-verify` 20/20（G-0.1）、`node tests-v0.2/run.js` 全过（G-0.4）、`check-doc-links` 0 断链、`scan-no-game-terms` 0 命中。

## 4. 决策闭环（11-DECISIONS，2026-12-31）

- **23/23 已决议**：负责人授权本轮"自行处理"，DEC-01…23 按研究建议全部采纳，每节加 `- **决议**` 行，状态标 `已决议（按建议采纳；可追认）`——任一项若与负责人判断不同，单独改该节 + 记 11 §5 即可，不影响其余项。
- 关键决议：DEC-01 **A**（0.2 新规范版本）；DEC-02 **定位② + 方案 B**（L1 条件糖）；DEC-03 **C4**（`MAX/MIN/CLAMP` 按元数，不做 HP 特例）；DEC-04 **A**（0.1 基线保留）；DEC-05 **A**（`L1/L2/L3/M/H`）；DEC-07 随机① + 可见性 **H1**；DEC-14 首批 **结构化字段块实参**；DEC-16 **A（J1+J3）**；DEC-17/18 **A（0.2 不做批量写/聚合）**；DEC-19 **A（H1）**；DEC-21 **A（条件效果首批不做）**；DEC-23 **A（`template.js` 不裁剪）**。
- 13 号 §9 六条评审问题 → [13 §9.1](13-SPEC-0.2-DRAFT.md) 逐条结案。
- **R1 定稿（2026-12-31）**：[13](13-SPEC-0.2-DRAFT.md) 由评审稿 v1.1 定稿为 **v1.0**——`languageVersion = "0.2"` 定值（§5.1）；`待决策`/`待规范`/`待研究` 占位全部消解（§9.3）；§7 升级为测试骨架（G-0.1…0.4、T-06-01…12、T-07-01…12、T-14-01…05）；RM-12/13/14/15 结清。
- **R2 启动（2026-12-31）**：**RM-21 完成**——`src/core/lang.js` 版本门控（`languageVersion` 0.1→`"0.9-r1"` / 0.2→`"0.2"`；CLI `--lang`、`CHALK_LANG`、`createHost({lang})`；默认 0.1）；版本文件 [CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md)；`tests-v0.2/`（T-14 版本策略 18/18）；0.1 套件 20/20。
- **R2 收口（2026-12-31）**：RM-21/22/23/26 完成（版本门控、条件糖、边界函数、09 主干回填与全量回归；0.2 套件 46/46、0.1 全量 20/20；证据 `data/r2/`）；**Gate R2 达成**（判定见 [10 §4](10-ROADMAP.md)）；RM-24/25 按 DEC-21/DEC-02 为条件性任务，未立项、不做。
- **R3 启动 / RM-31 完成（2026-12-31）**：新增 `examples-v0.2/`（7 套迁移 + `tictactoe/` 新游戏；`examples-v0.2/README.md` 迁移台账）；`tests-v0.2/t31-examples.js` T-31-01…09 **9/9**；证据 `data/r3/`。
- **R3 / RM-32 完成（2026-12-31）**：新增 `tests-v0.2/golden/`（13 用例 / 127 步：7 套迁移 + battle/card/pokemon 溢出钳 0 对照 + 井字棋新游戏；`expected/` 按钳制语义生成，`HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative` 与溢出 `E_INVARIANT` 清零）；`tests-v0.2/t32-golden.js` T-32-01…08 **8/8**（含 0.1↔0.2 同名 9 用例逐步骤等价、0.1 golden 10 文件归档保留）；0.2 套件 **63/63**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8）、0.1 全量 **20/20**；01 §5.1 测试/golden 13 处落点映射见 `data/r3/rm32-landing-map.md`。
- **R3 / RM-33 完成（2026-12-31）**：0.1 文档不改原文，教程/书/手册加「0.2 版本注记」（`CLAMP` + `IF/ELSE`、`examples-v0.2`、13 §3/§4；手册补首注；16 点落点 `data/r3/rm33-landing-map.md`）；插件样本 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` 迁移 0.2（删 `HpNonNegative`、`Damage`/`NextTurn` 改 `IF/ELSE`、`new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`；0.2 validate valid rules 7 / constraints 0，0.1 被拒 `E_PARSE_EXPECTED`）；新增 `scripts/demo-boundary-02.js`（0.2 边界演示 7 步 / 47 断言：battle/card 钳 0 提交 + quest 真不变量回滚），`scripts/demo-three-cases.js` 保留 0.1 基线 48 步 / 291 断言并加注记；`tests-v0.2/t33-docs.js` T-33-01…07 **7/7**；0.2 套件 **70/70**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7）、0.1 全量 **20/20**；`src/` 与 v0.1 规范 / `examples/` / `tests/` / golden 未改。
- **R3 / RM-34 完成（2026-12-31）**：Rider 插件 0.2.1 对齐 0.2 语言面——`IF / ELSE IF / ELSE` 关键字高亮与 RULE 体条件块解析（`IF_BLOCK`/`IF_CONDITION`，可嵌套、条件必须单个比较）、分支补全与缩进；`MAX/MIN/CLAMP` 补全、内置函数着色与静态校验（`CLAMP` 非 3 参 `E_SEM_ARITY`、`MAX/MIN` 元数 `E_SEM_AGG_POSITION`、非数值字面量 `E_TYPE_MISMATCH`；0 新错误码）；新增 `Syntax02Test`（10 用例），`./gradlew test buildPlugin` **22/22**，`chalk-rider-0.2.1.zip` 已打包；插件样本 `chalk-demo/battle` 0 ERROR。
- **R3 收口 / RM-35 完成（2026-12-31）**：v0.2 规范收口为单文件（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌，`SPEC-VERSION: 0.2` / `RELEASED: 2026-12-31`）；`docs/RELEASE-NOTES-v0.2.md`（0.2 内部发布、迁移指南、验证结论、限制）；`scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip` + `MANIFEST.json`，打包冒烟 4 步）；`tests-v0.2/t35-release.js` T-35-01…08 **8/8**；0.2 套件 **78/78**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7 / T-35 8）、0.1 全量 **20/20**；**Gate R3 达成，0.2 内部发布**。
- **R4 立项（2026-12-31）**：依 DEC-10（元编程轴与能力上限）与 DEC-14（采纳 B 收敛形态）立 **14 号立项书** + **ADR-0026（Proposed）**——选定「结构化字段块实参」（M-09 字段块实参 + M-07 字段块分支）；**建议新开 0.3 edition**（0.1/0.2 冻结面零改动，默认仍 0.1）；RM-42 主线 + RM-45 成本对照，RM-43（编译期条件/迭代）/RM-44（宏）不做挂账（复核条件见 14 §2.2）；R4-0…R4-5 任务拆分、T-40-01…12 测试骨架、改动面 4 文件 +130…160 行；**本轮只落文档**（不改 `src/`/测试/现行规范），§12 六项要点待负责人确认；证据索引 [data/r4/README.md](data/r4/README.md)。
- **R4-1 + R4-2（2026-12-31）**：负责人确认 14 §12 六项按建议默认 → [ADR-0026](../adr/0026-r4-structured-field-block-args.md) 转 **Accepted**；S-08 草案 [15-SPEC-0.3-S08-DRAFT.md](15-SPEC-0.3-S08-DRAFT.md) v1.0；实现 `src/core/lang.js`（edition `0.3`、`is02()` = 具备 0.2 语言面、`is03()`）、`src/core/ast.js`（`FieldBlock`）、`src/core/parser.js`（`parseApplyArg`/`parseFieldBlock`/`parseTableDecl` 表体块形参，带 `$c $ty` 兼容前瞻）、`src/sema/template.js`（`MAX_FIELD_BLOCK_ITEMS = 64`、绑定 `block`、`cloneDecl(TableDecl)` 结构化拼接、块实参非法位置 `E_TEMPLATE_ARG`）——**4 文件 +130/−15 行**；analyzer/eval/lexer/runtime/prove/canonical/save/host 零改动；冒烟探针 `data/r4/rm42-probe.*` **23/23**；0.2 套件 **78/78**、0.1 全量 **20/20**（`data/r4/rm42-reg-v01.txt`）；0.1/0.2 下字段块写法仍 `E_PARSE_EXPECTED`；证据索引 [data/r4/README.md](data/r4/README.md)。
- **R4-3（2026-12-31）**：正式套件 [tests-v0.3/](../../tests-v0.3/README.md) 落地——`run.js` + `t40-fieldblock.js`（T-40-01…12，一例一判：语法/键条目/`SAVE TABLE` 存档-加载-重放/多 APPLY 与卫生/嵌套转发与「块只解析一次」白盒/AST `FieldBlock` 与无二次解析/参数形态错误/64·200·2000·16 与环边界/语义错误透出与 span/版本门控·`--lang`·`CHALK_LANG`·宿主入口/0.3 ⊇ 0.2 样本/I1–I5 统一识别/确定性与手写等价）+ `lib/harness.js` + `fixtures/t40/{syntax,base-block}.chalk(c)`；结果 **v0.3 SUITE suites=1 total=12 passed=12 failed=0**（`data/r4/rm42-v03-suite.txt`）；条款↔用例↔实现映射 `data/r4/rm42-landing-map.md`；0.2 套件复跑 **78/78**；15 号草案升 v1.1（T-40-02/07/10 措辞与实现事实对齐）；`src/` 与 0.1 套件零改动。
- **下一步**：R4-4 RM-45 成本对照（09 新节 + `rm45-cost.md`）→ R4-5 规范收口 `docs/spec/CHALK-SPEC-v0.3.md` + `RELEASE-NOTES-v0.3.md`（顺带同步 `src/cli.js` 用法文案 `--lang <0.1|0.2|0.3>`）；R5 宿主能力（可见性 H1、J3 工具 RM-52）。
- 另：各 `*-PLAN.md` 末尾的「待负责人确认（默认即执行）」小节为各阶段执行前的确认项，收口时一并由 DEC-01…23 决议覆盖（历史文本不改）。

## 5. 对 GOALS §2 八个验收问题的收束回答

| # | 问题 | 回答（证据） |
|---|---|---|
| 1 | 现有 CHALK 是否真正贴合游戏规则设计者的思维？ | **部分贴合**：声明式规则/关系查询/元编程底座成立（M-01…M-12 全保留、五游戏实写可跑）；但不贴合在语言表面——普通分支要拆同名多规则 + `NOT`（01 §4：3 组 13 条同名拆写 = 13/41 RULE；`NOT` 16 次中 15 次用于补缺省），边界靠约束回滚（`hp-clamp` 48/38 行）。06/07 给出可落地的修法，12 原型验证可行 |
| 2 | 为什么一个简单的 IF/ELSE 会变得如此复杂？ | 0.1 无分支语法且要求顺序无关的确定求值 → 只能拆同名互补规则 + `NOT` 兜底；规则体不允许条件表达式/析取。代价实测：36 有效行 / 3 条规则 → 条件糖 30 有效行 / 1 条规则（09，−16.7%）；根因是缺"L1 语法糖脱糖到核心 AST"这一层（03 U6-3、06 方案 B） |
| 3 | 当前规则数据结构是否过度复杂，或者抽象方向有误？ | **骨架方向没错、复杂度错位**：表/视图/约束/操作/命令 + 合取规则 + 模板/模块整块保留（模板不可裁剪：EXP-09 I2 消融 10/20 套件失败）；旧 Rule 五元组/Page-Rulebase/修饰组合代数已作废或挂起（DEC-08）；真正的缺口是语言表面（06/07）与 L2 标准库留空（04：示例 0 使用模块/模板） |
| 4 | 如何让同一门语言表达 RPG、俄罗斯方块、象棋和扑克牌游戏？ | 小核心 + **L2 `.chalk` 模块**（0 新关键字，`IMPORT` 显式装载）+ 规则/类型模板：05 五游戏 × 两实现 + 井字棋新游戏接入，11 探针 0 mismatch，零改解释器、零游戏专用关键字；模板产物被查询/规则/约束/操作/证明/宿主直接识别（03 H5 I1–I5） |
| 5 | 哪些能力应该是语言核心，哪些不应该？ | 27 候选删除测试 + 落层：保留核心 **20**、移出标准库 **2**（走法偏移表、历史模式）、留宿主 **2**（随机序列、可见性）、不做 **2**（析取、事件定时）、待定 **1**（元编程扩展）；四类缺口：批量写/聚合/排序连续 → 核心但 0.2 不做（DEC-17/18），多次随机 → 宿主（DEC-07）；层模型 `L1/L2/L3/M/H`（04） |
| 6 | 应该保留哪些现有成果？ | 0.1 冻结面全部保留（164 条款、104 错误码、Host API 21 方法、存档格式，回归 20/20）；模板子系统整块保留为元编程基线；旧 0.2 路线按清理台账作废/挂起（DEC-08）；不推倒、不原地改（DEC-04/15/NB-15） |
| 7 | 下一阶段最值得投入的工作是什么？ | R1 已定稿 13 **v1.0**（条件糖 + 边界函数 + `languageVersion = "0.2"` + 测试骨架）；**R2 已收口**（RM-21/22/23/26 落主干：版本门控、`IF/ELSE` 脱糖、标量 `MAX/MIN/CLAMP`、09 主干实测回填；0.2 套件 46/46、0.1 全量 20/20；Gate R2 达成）；**R3 已启动**（RM-31 完成：`examples-v0.2/` 7 套迁移 + 井字棋新游戏，T-31 9/9；RM-32 完成：`tests-v0.2/golden/` 13 用例 / 127 步钳制期望 + T-32 8/8；RM-33 完成：0.1 文档加「0.2 版本注记」、插件样本迁移 0.2、`demo-boundary-02.js` 0.2 边界演示 + T-33 7/7；RM-34 完成：Rider 插件 0.2.1 支持 IF/ELSE 与 MAX/MIN/CLAMP，JUnit 22/22；RM-35 完成 / Gate R3 达成：v0.2 单文件规范 + `RELEASE-NOTES-v0.2.md` + 发布包 `dist/chalk-0.2.0` + T-35 8/8；0.2 套件 78/78、0.1 全量 20/20、JUnit 22/22；**0.2 内部发布**）；下一步 R4 元编程扩展（已立项并进入实现：[14](14-R4-METAPROG-CHARTER.md) + ADR-0026 **Accepted** + [15 S-08 草案](15-SPEC-0.3-S08-DRAFT.md)；R4-1/R4-2 已完成：0.3 edition + 结构化字段块实参实现 4 文件 +130/−15 行，探针 23/23、0.2 套件 78/78、0.1 全量 20/20；待 R4-3 `tests-v0.3/` 与 R4-5 规范收口）；R5 宿主能力（可见性 H1、J3 工具 RM-52）；08 指出的三处优先改动面：analyzer 分派、runtime 提交流水线、template 扩展 |
| 8 | 怎样证明新设计比旧设计更好？ | 证据链：同任务双实现（09：05 469→450 有效行 −4.1%；06 36→30 行 / 3→1 规则 −16.7%；07 38→32→29，封顶 36→22 −38.9%，**不单以行数论优劣**，并看概念增量/错误率/可维护性）；12 组合原型 19/19、3/3、全量 20/20（K1–K6 保持）；0.1 契约测试保持（conformance 514/514、全量 20/20）；**0 新错误码、0 新 AST 节点、0 Host API 变更**（C4+A1 组合只 +124 −7）。局限如实记：无真人用户研究（DEC-22 harness 作废） |

## 6. 提交链

`5418649`（08 报告与实验资产）→ `12d62dd`（06 条件模型）→ `9b0d943`（07 边界语义）→ `2b90b2d`（09 表达成本 + exp09）→ `3f74efd`（10 路线图）→ `a99a8ca`（11 决策清单）→ `39a5e00`（12 原型 + 13 规范草案 + stage5 数据）→ `1687eae`（0.2 交付收口总览）→ `d7f83e3`（本次收尾：DEC-01…23 决议闭环、原型 v1.1 去偏差、C2 全量回归补齐、本总览重写与八问回答）。
