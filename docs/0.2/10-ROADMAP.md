# 10 下一阶段研发路线图

> 编号：10（阶段五交付物）｜状态：**已完成（2026-12-31）**｜版本：v1.0
> 上游：[GOALS](../CHALK-0.2-GOALS.md) §0（rev.2 主轴：元编程/元语言）、§3 G1–G4、§4（硬约束）、§6（11 份交付物）、§8；[08 架构影响报告](08-ARCHITECTURE-IMPACT.md)（RES-08-01…10、§6 核心锚点、§8 未决）；[03 核心原语](03-CORE-PRIMITIVES.md)（M-01…M-12、NB-01…16、P-02-24 待定）；[04 分层](04-LAYERING.md)（L1/L2/L3/M/H、D-04-01…08）；[05 五游戏](05-FIVE-GAMES.md)（L2 完备性部分成立、GAP-05）；[06 条件模型](06-IF-ELSE-MODEL.md)（方案 B）；[07 HP 与边界语义](07-HP-BOUNDARY-SEMANTICS.md)（C4）；[09 表达成本对比](09-EXPRESSION-COST.md)（迁移成本）
> 下游：[11 决策清单](11-DECISIONS.md)（本路线图的决策门与选项）；阶段五最小可执行原型与新规范版本草案；0.2 之后的研发排期
> 性质：**排期与依赖**，不替代 11 决策、不新增语法设计；所有涉及"是否做"的项只在 11 定案后进入执行。状态标注：`已实现/已验证/原型/待研究/待决策`。
> **进度回填（2026-12-31）**：11 决策清单已全部决议（DEC-01…23 按建议采纳、可追认）——**RM-11 完成**；阶段五原型 v1.1 已去偏差；C2/C4 全量回归已补（20/20）；决策详情见 [11 决策清单](11-DECISIONS.md)。**R1 完成（2026-12-31）**：13 定稿为 **v1.0**（`languageVersion = "0.2"`、§5 版本策略附录、§7 测试骨架 T-06/T-07/T-14）——RM-12/13/14/15 全部结清；**R2 启动（2026-12-31）**：**RM-21 完成**（`languageVersion = "0.2"` 经 `src/core/lang.js` 落地 + 版本门控；版本文件 `docs/spec/CHALK-SPEC-v0.2.md`；套件 `tests-v0.2/` + T-14 18/18；0.1 套件 20/20）→ **RM-22 条件糖已完成（T-06 12/12）→ RM-23 边界函数已完成（2026-12-31：标量 `MAX/MIN/CLAMP` + T-07 16/16；0.2 套件 46/46，0.1 全量 20/20）→ **RM-26 完成（2026-12-31：09 主干 0.2 实测回填 + 全量回归；0.2 套件 46/46、0.1 全量 20/20；证据 `data/r2/`）→ Gate R2 达成（RM-24/25 条件性保留）→ **R3 启动 / RM-31 完成（2026-12-31：7 套示例迁移 + 井字棋新游戏落 `examples-v0.2/`；`tests-v0.2/t31-examples.js` T-31-01…09 9/9，0.2 套件 55/55、0.1 全量 20/20；0.1 `examples/` 与 golden 保持冻结）→ 下一步 RM-32（golden/测试更新）→ **RM-32 完成（2026-12-31：`tests-v0.2/golden/` 13 用例 / 127 步按钳制语义生成期望，0.2 期望无 HP 旧约束名、溢出 `E_INVARIANT` 清零；`tests-v0.2/t32-golden.js` T-32-01…08 8/8，0.2↔0.1 同名 9 用例逐步骤等价；0.2 套件 63/63、0.1 全量 20/20；0.1 golden 归档保留）→ **RM-33 完成（2026-12-31：0.1 文档不改原文，教程/书/手册加 0.2 版本注记（含手册首注）+ 插件样本 `chalk-demo/battle` 迁移 0.2 写法（IF/ELSE + CLAMP、删 `HpNonNegative`）+ 新增 `scripts/demo-boundary-02.js` 0.2 边界演示、`demo-three-cases.js` 保留并标注；`tests-v0.2/t33-docs.js` T-33-01…07 7/7，0.2 套件 70/70、0.1 全量 20/20；落点映射 `data/r3/rm33-landing-map.md`）→ **RM-34 完成（2026-12-31：Rider 插件 0.2 语言面——`IF/ELSE/ELSE IF` 关键字高亮与 RULE 体条件块解析（可嵌套）；`MAX/MIN/CLAMP` 补全/函数着色/静态校验（`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`）；插件版本 0.2.1，JUnit 22/22（新增 `Syntax02Test` 10）；可安装包 `chalk-rider-0.2.1.zip`）→ **RM-35 完成（2026-12-31：v0.2 规范收口为单文件 `docs/spec/CHALK-SPEC-v0.2.md`（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌）+ `docs/RELEASE-NOTES-v0.2.md` + 发布包 `scripts/package-release.js`（`dist/chalk-0.2.0/` + `.zip` + `MANIFEST.json`）+ `T-35-01…08` 8/8；0.2 套件 78/78、0.1 全量 20/20）→ Gate R3 达成，0.2 内部发布**（RM-24/25 条件性任务保留，DEC-21/DEC-02 已决"0.2 首批不做/不新增诊断"，须另行立项才做）。**R4 已立项（2026-12-31）**：依 DEC-10/DEC-14 选定「结构化字段块实参」——[14 立项书](14-R4-METAPROG-CHARTER.md) + [ADR-0026](../adr/0026-r4-structured-field-block-args.md)（Proposed）；建议新开 0.3 edition（默认仍 0.1，0.1/0.2 冻结面零改动）；RM-42 主线 + RM-45 成本对照，RM-41 仅字段块分支（并入 RM-42），RM-43/44 不做挂账；0 新关键字/错误码/Host API；§12 六项要点待负责人确认；本轮只落文档（不改 `src/`/测试/规范正文）。

---

## 1. 路线图一页纸

**原则**：① 先 11 决策再动规范/代码；② 先新规范版本 + 新测试，再改解释器；③ 0.1 冻结面（`src/`、`docs/spec/`、`tests/`、`examples/`）保持可复跑；④ 元编程（G1）是主轴，条件/边界（G2 专项）是首批落地的最小表面；⑤ 未定方案不写成已定事实，原型只作评估。

| 阶段 | 主题 | 时间盒（相对） | 退出条件（Gate） | 涉及规范/解释器/存档 |
|---|---|---|---|---|
| **R0** | 0.2 交付收口 | 第 1 周 | 01–11 全部完成；三校验绿；负责人审阅 11 决策清单 | 无（文档/数据） |
| **R1** | 11 决策与 0.2 规范版本草案冻结 | 第 2–3 周 | 11 的 DEC-01…10 全部有结论；0.2 规范版本草案（含条件糖、边界函数）评审通过 | 规范（新版本草案）；解释器/存档：仅设计不改 0.1 |
| **R2** | 阶段五最小可执行原型（沙箱 → 可交付小步） | 第 3–6 周 | 条件糖 + 边界函数在新版本原型上跑通；全量回归在新版本套件 100%；旧 0.1 套件仍 20/20 | 解释器：parser 糖 + analyzer/eval 分派（新版本分支）；存档：`languageVersion` 升版策略执行 |
| **R3** | 示例/测试/golden/文档/插件迁移 | 第 6–8 周 | 5 套 RPG 示例 + 新游戏接入改用新写法；0.2 测试套件上线；0.1 golden 归档保留 | 示例/测试/文档/插件；存档：0.1 档按 11 兼容承诺处理 |
| **R4** | 元编程基线扩展第一波（G1 主轴） | 第 9–14 周 | 11 DEC-10 选定项至少 1 项以"过 H1–H4 + 新测试 + 表达成本对照"落地 | M 机制（模板/宏/编译期）；规范新版本；存档：只增信封可选字段（若有） |
| **R5** | 宿主层与兼容承诺 | 第 12–18 周（可与 R4 并行） | 可见性宿主过滤（11 定案时）实现并覆盖全部只读出口；版本兼容策略落地 | Host API/MCP/Workbench；存档：版本字段/迁移工具 |
| **R6** | 长期：元编程成熟与生态 | 第 19 周起 | 规则模板/类型模板/宏/编译期展开/模块复用达到 03 M-01…M-12 扩展目标；插件/工具链同步 | 规范 0.3 候选；解释器/存档按需 |

---

## 2. R0：0.2 交付收口（当前）

| 编号 | 任务 | 前置 | 交付物 | 验收标准 | 规范/解释器/存档 |
|---|---|---|---|---|---|
| **RM-01** | 11 决策清单定稿（DEC-01…10 + 待定项） | 01–09 | `docs/0.2/11-DECISIONS.md` | 每项有选项/建议/影响/状态，不把未证方案写成已定 | 无 |
| **RM-02** | 阶段五最小可执行原型与新规范版本草案 | 06/07/08/09 | `docs/0.2/12-*`（或 `PARADIGM`/spec draft 文件，见 §6 命名待定） | 原型仅评估用、沙箱；草案写清 S-06/S-07 条款与迁移；不碰 0.1 冻结面 | 规范草案（不改 0.1）；解释器仅沙箱 |
| **RM-03** | 0.2 总收口：索引/状态/校验/提交 | RM-01/02 | GOALS §8、docs/README、CHARTER、根 README 同步 | `run-all --with-verify` 20/20；`check-doc-links` 0 断链；`scan-no-game-terms` 0 命中；`src/docs/spec/tests/examples` 零改动 | 无 |

**Gate R0**：11 决策清单经负责人审阅；01–11 全部"已完成"；三校验绿。

---

## 3. R1：决策与 0.2 规范版本冻结

| 编号 | 任务 | 前置 | 交付物 | 验收标准 | 影响面 |
|---|---|---|---|---|---|
| **RM-11** | 负责人审阅 11 决策清单并逐项拍板 | RM-01 | 决策记录（更新 11） | DEC-01…10 全部有结论或明确"暂缓+复核条件" | 全部下游依赖 |
| **RM-12** | 条件糖（06 方案 B）规范条文定稿 + 关键字 `IF/ELSE` 词法/语法条款 | RM-11（DEC-02） | 0.2 规范版本草案 §条件 | 语法/语义/作用域/默认值/集合/desugar/诊断与 06 §4 一致；`IF/ELSE` 作为关键字写入新版本 | 规范（新）；解释器设计：parser 糖 |
| **RM-13** | 边界函数（07 C4，或 11 选 C2）规范条文定稿 | RM-11（DEC-03） | 0.2 规范版本草案 §边界 | `MAX/MIN/CLAMP` 类型/元数/分派/错误码与 07 §4.3 一致；聚合契约不变 | 规范（新）；解释器设计：analyzer/eval 分派 |
| **RM-14** | 版本兼容承诺等级与 `languageVersion` 方案 | RM-11（DEC-04/版本决策）、08 RES-08-10 | 0.2 版本策略（VERSIONING 附录） | 明确 J1（拒旧档）/ J3（版本字段重标）/ J2（双版本）中选哪个；反向兼容格处理 | 规范；存档（`save.js` 常量/迁移） |
| **RM-15** | 条件效果（P-02-26）是否进首批 | RM-11（DEC-02 附项） | 决策记录 | 明确"不做 / 阶段五原型 E-A 评估后定 / 直接做"；未定则 R2 不含 | 若做：runtime 草稿效果阶段 |

**Gate R1**：0.2 规范版本草案（含条件/边界/版本）评审通过；11 决策全部落地；R2 任务清单与时间盒锁定。

**R1 完成判定（2026-12-31）**：① 条件/边界/版本条文 → [13](13-SPEC-0.2-DRAFT.md) v1.0 定稿（§3/§4/§5，占位全部消解 §9.3）；② 11 决策全部落地（DEC-01…23 已决议）；③ R2 任务清单 = RM-21…25（本节第 4 节，排期量级 R2 = 2–3）。Gate R1 达成。

---

## 4. R2：阶段五最小可执行原型（新版本）

> 原型纪律：**不一次性重写解释器**；在沙箱/新版本分支实现，只求通过新版本样本与全量回归；每步记录改动面与回归；不改 0.1 冻结面。

| 编号 | 任务 | 前置 | 交付物 | 验收标准 | 影响面 |
|---|---|---|---|---|---|
| **RM-21** | 新规范版本骨架：`LANGUAGE_VERSION` 升版、新版本测试套件目录、0.1 套件保留（**已完成 2026-12-31**：`src/core/lang.js` 版本门控 + `docs/spec/CHALK-SPEC-v0.2.md` + `tests-v0.2/`；T-14 18/18；0.1 20/20） | RM-11/14 | 新版本规范文件 + 测试目录 | 0.1 的 20 项回归仍全绿；新版本空套件可运行 | 规范；解释器（版本常量/分支）；存档 |
| **RM-22** | 条件糖实现（按 06 §4 草案）（**已完成 2026-12-31**：`src/core/parser.js` 新增 parseRuleGoalBlock/parseIfGoal/expandRuleBranches 脱糖为同名互补 `Ast.RuleDecl`；`IF/ELSE` 经 `src/core/lang.js` reserved 仅 0.2 生效，0.1 不变；`tests-v0.2/t06-cond.js` T-06-01…11 11/11；0.1 全量回归 20/20） | RM-12 | parser 脱糖 + 新版本测试 | 06 §6 样本（`Total`、`CheckTotal`、`NextTurn`、`LegalMove`、`HandRank`、`LinePoints`）在糖写法下输出与旧写法逐项一致；否定/分层/重排探针通过；回归全绿 | 解释器：lexer/parser（糖）；无新 AST/求值 |
| **RM-23** | 边界函数实现（按 07 §4.3，C4 或 C2）（**已完成 2026-12-31**：`src/sema/analyzer.js` + `src/interp/eval.js` 增补标量 `MAX/MIN`(2 参)、`CLAMP`(3 参) 分派与求值，仅 0.2 生效、0.1 契约不变；`tests-v0.2/t07-boundary.js` T-07-01…11 16/16；T-06-12 组合样本 12/12；conformance 514/514、r4 225/225、0.1 全量 20/20） | RM-13 | analyzer/eval 分派 + 新版本测试 | T-07-01…T-07-11 全过；conformance 514/514（含聚合负例）；全量回归 20/20 | 解释器：analyzer/eval；无新错误码 |
| **RM-24** | 条件效果评估（若 RM-15 选做） | RM-15 | 原型 + 评估报告 | 若做 E-A：草稿过滤实现、原子/幂等/重放用例；若不做的决策记录 | 解释器：runtime 草稿阶段（核心锚点 ③） |
| **RM-25** | 分支绑定诊断（若 11 采纳 `E_SEM_BRANCH_BINDING`） | RM-12 | 新诊断码 + 测试 | 分支出口变量不一致在 `validate` 报专用诊断，带源跨度 | 规范（错误码表）；analyzer |
| **RM-26** | 新版本全量回归与对照（09 回填）（**已完成 2026-12-31**：09 三组样本主干 0.2 复跑 5 用例 19/19 步 + 封顶 2 用例 6/6 步、旧写法 0.1 下 2 用例 8/8 步；版本门控生效（新写法在 0.1 报 `E_PARSE_EXPECTED`/`E_SEM_UNDEFINED`）；09 总行口径修正（每文件 −1）、有效行/规则数复核一致；0.2 套件 46/46、0.1 全量 20/20（`conformance 514/514`、`r4 225/225`）；证据 `data/r2/`；偶发 `tests/mcp` 夹具残留记 OBS-26-01，不阻塞） | RM-21…23 | 回归日志 + 09 回填 | 0.2 新套件全绿；0.1 套件 20/20；09 各样本行数/规则数/缺陷记录实测回填 | 测试 |

**Gate R2**：新版本原型在沙箱跑通条件糖与边界函数；全量回归（新+旧）全绿；改动面/风险报告评审通过；决定是否进入 R3 迁移。

**R2 完成判定（2026-12-31）**：① RM-21/22/23 已落主干（`src/core/lang.js`、`src/core/parser.js` 脱糖、`src/sema/analyzer.js`+`src/interp/eval.js` 标量 `MAX/MIN/CLAMP`；默认 0.1 不变、`--lang 0.2`/`CHALK_LANG=0.2` 启用）；② RM-26 已做（09 主干实测回填见 [09 §11](09-EXPRESSION-COST.md#11-r2-实测回填rm-262026-12-31)；0.2 套件 46/46 + T-14/T-06/T-07；0.1 全量 20/20）；③ 改动面 = `src/` 8 文件 + 新增 `src/core/lang.js`，core 锚点（analyzer 绑定固定点 / eval 求解器 / runtime 提交流水线）未改；④ RM-24/25 按 DEC-21/DEC-02 保留为条件性（未立项，不做）；⑤ 观察 OBS-26-01（`tests/mcp` 夹具残留偶发）记 `data/r2/README.md`，不阻塞。Gate R2 达成 → 进入 R3 迁移。

---

## 5. R3：迁移与发布 0.2 规范版本（示例/测试/文档/插件）

| 编号 | 任务 | 前置 | 交付物 | 验收标准 | 影响面 |
|---|---|---|---|---|---|
| **RM-31** | 5 套示例 + 新游戏接入迁移（HP/边界/条件分支写法）（**已完成 2026-12-31**：`examples-v0.2/` 7 套（battle/card/pokemon/dnd 改写 IF/ELSE + CLAMP/MAX；quest/buy-item/mud 原样兼容并记不变量判定）+ `tictactoe/` 新游戏；`examples-v0.2/README.md` 迁移台账；`tests-v0.2/t31-examples.js` T-31-01…09 **9/9**；0.2 套件 **55/55**、0.1 全量 **20/20**；0.1 `examples/` 冻结保留） | Gate R2 | 示例文件 + README | 新写法下 `run-all --with-verify` 在新版本套件全绿；旧 0.1 golden 归档保留 | 示例；文档 |
| **RM-32** | golden/测试更新（HP 回滚 → 钳制）（**已完成 2026-12-31**：`tests-v0.2/golden/` 13 用例 / 127 步（7 套迁移示例 + battle/card/pokemon 溢出钳 0 对照 + 井字棋新游戏，`lang="0.2"` 双跑）；0.2 期望中 HP 旧约束名与溢出 `E_INVARIANT` 清零；`tests-v0.2/t32-golden.js` T-32-01…08 **8/8**；0.2 套件 **63/63**、0.1 全量 **20/20**；0.1 golden 10 文件与原测试 13 处落点原样保留；落点映射 `docs/0.2/data/r3/rm32-landing-map.md`） | RM-31 | 新 golden + 测试 | 01 §5.1 的示例 17/测试 golden 13 逐项处理；不再断言溢出回滚 | 测试；快照 |
| **RM-33** | 文档/教程/手册/演示/插件样本同步（**已完成 2026-12-31**：0.1 文档不改原文，教程/书/手册顶部注记更新为「0.2 已实现」+ 各 HP 段落加「0.2 版本注记」（手册补顶部注记）；16 点落点见 `data/r3/rm33-landing-map.md`；插件样本 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` 迁移 0.2（`IF/ELSE` + `CLAMP`，删 `HpNonNegative`，0.2 validate valid / 0.1 被拒 `E_PARSE_EXPECTED`）；新增 `scripts/demo-boundary-02.js`（0.2 边界演示 7 步 / 47 断言：battle/card 钳 0 提交 + quest 真不变量回滚），`scripts/demo-three-cases.js` 保留 0.1 基线 48 步 / 291 断言并加 0.2 版本注记；`tests-v0.2/t33-docs.js` T-33-01…07 **7/7**；0.2 套件 **70/70**、0.1 全量 **20/20**） | RM-31/32 | 更新文档 + 版本注记 | 文档 13 + 演示 2 + 插件 3 处 HP 旧语义清理；0.1 文档加版本注记 | 文档；插件 |
| **RM-34** | IDE/工具链适配（Rider 插件关键字/语法/诊断）（**已完成 2026-12-31**：`ChalkTokenTypes` 增 `IF/ELSE` 关键字与 `CLAMP` 内置函数、`SCALAR_BOUNDARY_FUNCTIONS`；解析器 `IF_BLOCK`/`IF_CONDITION`（仅 RULE 体顶层、可嵌套、条件必须单个比较）；注解器边界函数校验（`CLAMP` 3 参 `E_SEM_ARITY`、`MAX/MIN` 元数 `E_SEM_AGG_POSITION`、非数值字面量 `E_TYPE_MISMATCH`）+ 内置函数着色；补全 `IF/ELSE`/`MAX/MIN/CLAMP` 与分支作用域；格式化 `ELSE` 缩进/空格；插件版本 **0.2.1**，新增 `Syntax02Test`（10 用例）、JUnit **22/22**，`chalk-rider-0.2.1.zip` 已打包；历史待办已结（扩展注册/结构视图/平台测试/可安装 zip 均在位）） | RM-12/13 | 插件更新 | `IF/ELSE`、`MAX/MIN/CLAMP` 高亮/补全/校验；插件测试通过（历史待办：扩展注册/运行配置/结构视图/平台测试/可安装 zip） | 工具（非核心） |
| **RM-35** | 0.2 发布包与发布说明（**已完成 2026-12-31**：`docs/spec/CHALK-SPEC-v0.2.md` 单文件收口（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌，`SPEC-VERSION: 0.2` / `RELEASED: 2026-12-31`）；`docs/RELEASE-NOTES-v0.2.md`（0.2 内部发布 / 迁移指南 / 验证结论 / 限制）；`scripts/package-release.js` → `dist/chalk-0.2.0/` + `dist/chalk-0.2.0.zip` + `MANIFEST.json`（逐文件 SHA-256 + `filesDigest`）+ 打包冒烟（0.1/0.2 validate + 0.2 边界演示 + 0.2 golden）；`tests-v0.2/t35-release.js` T-35-01…08 8/8；0.2 套件 **78/78**、0.1 全量 **20/20**；`VERSIONING.md` 记 0.2 内部发布；**Gate R3 达成**） | RM-31…34 | 发布说明/版本标签 | 新规范版本 + 新测试 + 迁移说明；0.1 冻结面保持 | 全 |

**R3 进度（2026-12-31）**：**RM-31 已完成** —— 新增 `examples-v0.2/`（7 套迁移 + `tictactoe/` 新游戏；battle 规则 7 / card 2 / pokemon 10 / dnd 11 与 0.1 规则数一致，HP 溢出约束 1→0、2→1、3→2、6→4）；`tests-v0.2/t31-examples.js` T-31-01…09 **9/9**；**RM-32 已完成** —— 新增 `tests-v0.2/golden/`（13 用例 / 127 步：9 个同名迁移 + `battle-overflow`/`card-overflow`/`pokemon-overflow` 三个钳 0 对照 + `tictactoe-place`；`expected/` 13 份，`languageVersion="0.2"`）；0.2 期望中 `HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative` 与溢出 `E_INVARIANT` 清零（仅 `quest-bad-reward` 内容不变量仍 `E_INVARIANT`/`NonNegativeInventory`）；`tests-v0.2/t32-golden.js` T-32-01…08 **8/8**（含 0.1↔0.2 同名 9 用例逐步骤等价、0.1 golden 归档保留）；0.2 套件 **63/63**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8）、0.1 全量 `run-all --with-verify` **20/20**；0.1 `examples/`、`tests/`、golden 未改动（DEC-04）。**RM-33 已完成** —— 0.1 文档原文不改，教程/书/手册加 0.2 版本注记（`CLAMP(target_hp - damage, 0, target_max_hp)` + `IF/ELSE`，指向 `examples-v0.2` 与 13 §3/§4；手册补顶部注记）；16 点落点映射 `data/r3/rm33-landing-map.md`（01 记 13，逐点复核 16：规范 4 / 教程 6 / 书 3 / 手册 3）；插件样本 `chalk-demo/battle/system.chalk` 迁移 0.2（删 `HpNonNegative`、`Damage`/`NextTurn` 改 `IF/ELSE`、`new_hp = CLAMP(...)`；0.2 validate valid rules 7 / constraints 0，0.1 被拒 `E_PARSE_EXPECTED`）；演示：新增 `scripts/demo-boundary-02.js`（0.2 边界演示 7 步 / 47 断言：battle `hp 40→0`、card `enemy_hp 5→0` 钳 0 提交，quest 真不变量 `E_INVARIANT`/`NonNegativeInventory` 回滚），`demo-three-cases.js` 保留 0.1 基线（48 步 / 291 断言不变）并加注记；`tests-v0.2/t33-docs.js` T-33-01…07 **7/7**；0.2 套件 **70/70**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7）、0.1 全量 **20/20**；`src/`、`docs/spec/CHALK-SPEC-v0.1.md`、`examples/`、`tests/`、golden 未改。证据 `docs/0.2/data/r3/`。**RM-34 已完成** —— Rider 插件对齐 0.2 语言面：`IF / ELSE IF / ELSE` 关键字高亮与 RULE 体条件块解析（可嵌套，非法形式报解析错误）、`MAX/MIN/CLAMP` 补全/函数着色/静态校验（`CLAMP` 非 3 参 `E_SEM_ARITY`；`MAX/MIN` 元数 `E_SEM_AGG_POSITION`；非数值字面量 `E_TYPE_MISMATCH`；0 新错误码）、分支内补全与 `ELSE` 缩进/空格；插件版本 **0.2.1**；`./gradlew test buildPlugin` JUnit **22/22**（`RuleAnnotationsTest` 10 + `SmokeTest` 2 + `Syntax02Test` 10），可安装包 `chalk-rider-0.2.1.zip`；插件样本 `chalk-demo/battle` 0.2 语法 0 ERROR；`src/`、0.1 冻结面未改。证据 `docs/0.2/data/r3/rm34-*`。**RM-35 已完成** —— 0.2 发布包与发布说明：v0.2 规范收口为单文件 `docs/spec/CHALK-SPEC-v0.2.md`（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌）、`docs/RELEASE-NOTES-v0.2.md`（0.2 内部发布口径 / 0.1→0.2 迁移指南 / 验证结论 / 已知限制）、发布包 `scripts/package-release.js`（`dist/chalk-0.2.0/` 265 文件 + `chalk-0.2.0.zip` + `MANIFEST.json`；`PACK PASS` + `PACK SMOKE` 4 步）；`tests-v0.2/t35-release.js` T-35-01…08 8/8；0.2 套件 **78/78**、0.1 全量 **20/20**、JUnit 22/22；`VERSIONING.md` §1/§4 记 **0.2 内部发布**。证据 `docs/0.2/data/r3/rm35-*`。

**Gate R3 达成判定（2026-12-31）**：① 0.2 规范版本内部发布——[CHALK-SPEC-v0.2.md](../spec/CHALK-SPEC-v0.2.md)（单文件）与 [RELEASE-NOTES-v0.2.md](../RELEASE-NOTES-v0.2.md) 落地，发布包可复建；② 旧 0.1 套件仍可复跑——`node scripts/run-all.js --with-verify` **20/20**，0.1 冻结面（v0.1 规范、`examples/`、`tests/`、0.1 golden、0.1 文档原文）未改；③ 迁移清单全部关闭——示例 / golden / 文档·演示·插件样本 / 关键字工具四行均关闭（规范 §A.5）。**R3 收口，进入 R4**。

**Gate R3**：0.2 规范版本发布（或内部发布）；旧 0.1 套件仍可复跑；迁移清单全部关闭。

---

## 6. R4：元编程基线扩展第一波（G1 主轴）

> 依据：03 M-01…M-12（保留基线 + 四条缺口挂账）；04 RES-04-04/15（M 是跨层装载期机制，扩展候选进 11/DEC-10）；08 RES-08-09（模板不可裁剪、不能承载条件糖；扩展触碰 parser 模板声明 + `template.js:56-486` + `analyzer.js:7-16`；对应四条缺口）。**前提**：11 DEC-10 选定扩展项；未定不做。

| 编号 | 任务 | 前置 | 交付物 | 验收标准 | 影响面 |
|---|---|---|---|---|---|
| **RM-41** | 模板片段参数（条件/效果/字段块，NB-03 结构化、非文本） | 11 DEC-10 | 设计 + 原型 + 新测试 | 片段在 AST 层替换、不拼字符串、不二次解析；过 H1–H4；模板限制常量（16/200/2000）仍生效 | M 机制（parser 模板语法 + template.js + analyzer 来源链）；规范；**R4 立项（2026-12-31）：部分做——仅字段块分支并入 RM-42（R4-2 已随 RM-42 实现），条件/效果/语句块片段挂账（14 §2.2）** |
| **RM-42** | 类型模板 / 字段块（M-09 扩展） | RM-41 或并行 | 设计 + 原型 | 表/字段块可参数化生成；生成物被查询/规则识别（I1–I5） | M 机制；规范；**R4 主线：已立项（2026-12-31）；R4-2 已实现（0.3 edition + 字段块解析/展开，4 文件 +130/−15 行；探针 23/23；0.2 套件 78/78、0.1 全量 20/20；0 新关键字/错误码/API）；R4-3 已完成（`tests-v0.3/` T-40-01…12 **12/12**，`rm42-v03-suite.txt`）；R4-4 已完成（RM-45 三臂对照：字段块模板 31 有效行 vs 手写 104 / 整表模板 113；行为等价 sha256 一致；改一处 4/4 vs 1/4；新增表 +1 vs +23/+26；`rm45-cost.md` + 09 §12）；R4-5 已完成（单文件规范 `CHALK-SPEC-v0.3.md` + `RELEASE-NOTES-v0.3.md` + T-41 发布校验；0.3 套件 18/18；**Gate R4 达成**）** |
| **RM-43** | 编译期条件/迭代生成（M-10 扩展，NB-02/NB-05 约束） | RM-41 | 设计 + 原型 | 静态上界（明确限制常量）、可判定、无运行期 eval；超限有确定错误码 | M 机制；规范；**R4 立项：不做、挂账（2026-12-31，复核条件见 14 §2.2）** |
| **RM-44** | 宏（若 11 定引入；仅装载期结构化脱糖） | 11 DEC-10 | 设计 + 原型 | 过 H1–H4、NB-03（非文本宏）、NB-06（不改核心产生式语义）；有界可判定 | M 机制；规范；**R4 立项：不做、挂账（2026-12-31，复核条件见 14 §2.2）** |
| **RM-45** | 元编程扩展的表达成本与回归对照（09 回填） | RM-41…44 | 对照报告 | 新旧双实现；行数/概念/维护点/回归；08 风格改动面统计 | **做；R4-4 已完成（2026-12-31）**：三臂对照（手写多表 104 / 多整表模板 113 / 字段块模板 **31** 有效行；C −70.2% vs A、−72.6% vs B；非空白字符 −42.5%；行为副本 4→1；改一处 4/4 vs 1/4；新增实体表 +1 vs +23/+26；共享字段 4/4/4 持平）；行为等价 sha256 一致 `8693e8f1…`；**08 风格改动面统计 4 文件 +130/−15、analyzer 零改动**；[09 §12](09-EXPRESSION-COST.md) + [rm45-cost.md](data/r4/rm45-cost.md)（+ 08 变更记录回填行） |

**Gate R4**：至少 1 项缺口扩展以"新规范条款 + 新测试 + 全量回归 + 成本对照"落地；其余项有决策记录（做/不做/延期）。

**R4 立项记录（2026-12-31）**：依 [11 DEC-10](11-DECISIONS.md)/DEC-14 与 [14 立项书](14-R4-METAPROG-CHARTER.md)（配套 [ADR-0026](../adr/0026-r4-structured-field-block-args.md)，Proposed；证据索引 `docs/0.2/data/r4/README.md`）——

① 选定扩展项 = **结构化字段块实参**（M-09 字段块实参 + M-07 字段块分支）：`APPLY` 传 `{ id Int PRIMARY KEY, hp Int, ... }` 字段块、模板体 `TABLE/SAVE TABLE { $fields }`（可与字面列混写，每表至多一处块形参），展开期在 AST 层拼入列与键；**只用于新建表**（不追加已定义表，NB-08）。
② 承载版本建议 **新开 0.3 edition**（`languageVersion: "0.3"`，0.3 ⊇ 0.2；`--lang 0.3` / `CHALK_LANG=0.3` / `createHost({lang:'0.3'})`；默认仍 0.1；0.1/0.2 冻结面零改动）；同一写法在 0.1/0.2 下被拒（沿用 `E_PARSE_EXPECTED`）。
③ 硬边界 H1–H4 全过、NB-02/03/05/06/08 不触碰；**0 新关键字、0 新错误码、0 新 Host API**；新增 `MAX_FIELD_BLOCK_ITEMS = 64`（超限 `E_TEMPLATE_LIMIT`），既有 16/200/2000 保留。
④ 范围：**RM-42 主线 + RM-45 成本对照**；RM-41 仅做字段块分支（并入 RM-42）；**RM-43（编译期条件/迭代）、RM-44（宏）不做、挂账**（复核条件见 14 §2.2）；`TYPE` 结构值维持 DEC-13（LIM-03）。
⑤ 任务拆分：**R4-0 立项（本轮，只落文档）** → R4-1 ADR-0026 转 Accepted + S-08 草案 → R4-2 实现（`lang.js`/`ast.js`/`parser.js`/`template.js` 4 文件，预计 +130…160 行）→ R4-3 `tests-v0.3/` T-40-01…12 → R4-4 RM-45 → R4-5 规范收口 `docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A S-08 + 卷 B v0.2 逐字内嵌）+ `RELEASE-NOTES-v0.3.md`（建议）。
⑥ 负责人确认（2026-12-31「按这个清单进入 R4-1/R4-2，转 Accepted」）：14 §12 六项按建议默认全部通过（0.3 edition / 仅新建表 / 语法 / 64 条目 / 0 新码 / 默认仍 0.1）。

**R4 进展（2026-12-31，R4-1 + R4-2 + R4-3 + R4-4 + R4-5 完成，Gate R4 达成）**：
- **R4-1**：[ADR-0026](../adr/0026-r4-structured-field-block-args.md) 转 **Accepted**；S-08 规范草案 [15-SPEC-0.3-S08-DRAFT.md](15-SPEC-0.3-S08-DRAFT.md) v1.0（S-08-01…06、T-40 互查、错误码映射、版本与存档）。
- **R4-2**：实现 4 文件 **+130 / −15 行**——`src/core/lang.js`（edition 0.3 + `is02()` 语义 = 具备 0.2 语言面 + `is03()`）、`src/core/ast.js`（`FieldBlock`）、`src/core/parser.js`（`parseApplyArg`/`parseFieldBlock`/`parseTableDecl` 表体块形参）、`src/sema/template.js`（`MAX_FIELD_BLOCK_ITEMS=64`、绑定 block、`cloneDecl(TableDecl)` 结构化拼接、块实参非法位置 `E_TEMPLATE_ARG`）；**analyzer/eval/lexer/runtime/prove/canonical/save/host 零改动**。
- 验证：冒烟探针 `docs/0.2/data/r4/rm42-probe.*` **23/23**；0.2 套件 **78/78**；0.1 全量 **20/20**（`docs/0.2/data/r4/rm42-reg-v01.txt`）；0.1/0.2 下字段块写法仍 `E_PARSE_EXPECTED`（版本门控）。
- **R4-3**：正式套件 [tests-v0.3/](../../tests-v0.3/README.md) 落地——`run.js` + `t40-fieldblock.js`（T-40-01…12，一例一判）+ `lib/harness.js` + `fixtures/t40/{syntax,base-block}.chalk(c)`；结果 **v0.3 SUITE suites=1 total=12 passed=12 failed=0**（`docs/0.2/data/r4/rm42-v03-suite.txt`）；落点映射 `docs/0.2/data/r4/rm42-landing-map.md`；[15](15-SPEC-0.3-S08-DRAFT.md) 升 v1.1（T-40-02/07/10 措辞与实现事实对齐：两个功能键仍 `E_SEM_DUPLICATE`、位置错误消息含参数名/模板名在 `related`、0.3 兼容样本为 `t06/sugar.chalk` + `t07/hp.chalk`）；0.2 套件复跑 **78/78**；`src/` 与 0.1 套件零改动。
- **R4-4**：RM-45 三臂成本对照——`docs/0.2/data/r4/cost/` 三臂样本（`arm-a-hand` / `arm-b-whole` / `arm-c-block` + 共用 `content.chalkc`）、`rm45-cost.js/json`、[rm45-cost.md](data/r4/rm45-cost.md)；[09](09-EXPRESSION-COST.md) 新增 §12 与 RES-09-07…10；三臂行为输出 sha256 一致 `8693e8f1…`；有效行 31 vs 104/113；改一处生效表数 4/4 vs 1/4；新增实体表 +1 vs +23/+26；共享字段 4/4/4 持平；[08](08-ARCHITECTURE-IMPACT.md) 变更记录加 R4 回填行（改动面 4 文件 +130/−15、核心锚点 0 改动）；`src/` 与 0.1/0.2 套件零改动。
- **R4-5**：规范收口——[CHALK-SPEC-v0.3.md](../spec/CHALK-SPEC-v0.3.md) 单文件（卷 A 承载 S-08-01…06 + 卷 B v0.2 全文逐字内嵌，逐字比对相等 78733 字符）、[RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md)（内部版本、未对外发布）、`src/cli.js` 用法文案 `--lang <0.1|0.2|0.3>`、`tests-v0.3/t41-release.js`（T-41-01…06 规范与发布校验）；0.3 套件 **18/18**（T-40 12 + T-41 6）；版本口径与状态同步（VERSIONING / README / docs README / 0.2 README / 10 / 11 / 14 / 15 / GOALS / `data/r4/`）；0.1 与 0.2 冻结面保持；**Gate R4 达成**（见下）。

**Gate R4 达成判定（2026-12-31）**：Gate R4 原文：「至少 1 项缺口扩展以"新规范条款 + 新测试 + 全量回归 + 成本对照"落地；其余项有决策记录（做/不做/延期）。」——
① 新规范条款＝卷 A S-08-01…06 并入 `docs/spec/CHALK-SPEC-v0.3.md`（卷 B v0.2 逐字内嵌）＝**达成**；
② 新测试＝`tests-v0.3/` T-40-01…12（12/12）+ T-41-01…06（6/6）= **18/18** ＝**达成**；
③ 全量回归＝0.1 `run-all --with-verify` **20/20**、0.2 `tests-v0.2` **78/78**、0.3 `tests-v0.3` **18/18**，`check-doc-links` 0 断链、`scan-no-game-terms` 0 命中＝**达成**；
④ 成本对照＝RM-45 三臂对照（有效行 31 vs 104/113；行为等价 sha256 一致；改一处 4/4 vs 1/4；新增表 +1 vs +23/+26）+ 08 风格改动面统计（4 文件 +130/−15）＝**达成**；
⑤ 其余项决策记录＝RM-43（编译期条件/迭代）、RM-44（宏）不做 + 复核条件（14 §2.2）＝**达成**。
**结论：Gate R4 达成，R4 收口。** 0.3 规范版本内部收口（规范单文件 + 发布说明），默认语言版本仍 0.1、产品版本仍记 0.2 内部发布；后续 R5 宿主能力（可见性 H1、J3 工具 RM-52）与非 Gate 后续项（0.3 发布包 / 示例迁移 / 插件 0.3 语法支持）。**R4 后续（2026-12-31）**：0.3 发布包完成 → **0.3 内部发布**（见 §7.2）；默认语言版本仍 0.1。

---

## 7. R5：宿主层与兼容（与 R4 并行）

| 编号 | 任务 | 前置 | 交付物 | 验收标准 | 影响面 |
|---|---|---|---|---|---|
| **RM-51** | 可见性宿主管道（若 11 选宿主过滤，DEC-07/E-4b） | 11 DEC-07；02 语义边界；08 RES-08-08 | Host API 视角参数/过滤 + CLI/MCP/Workbench 适配 | 覆盖 `table.read`/`query.run`/`analyze.prove`/`objects.describe` + `save.save/inspect/verify` 全部只读出口；MCP 两处透传过滤；重放/存档仍全量；信封/分页/幂等不变 | Host API/MCP/CLI/Workbench（非核心语言）**——R5-1 已完成（2026-12-31）：H1 读时过滤 7 出口 + 三端固定视角；`tests-r5/` T-51-01…15 = 15/15；0 新错误码/0 新 Host 方法/语言层零改动；见 [16](16-R5-VISIBILITY-HOST.md)、[ADR-0027](../adr/0027-r5-visibility-host-read-filter.md)、`data/r5/`** |
| **RM-52** | 版本迁移工具（若 11 选 J3/迁移） | RM-14 | `migrate` 扩展或离线工具 | 语义未变档可重标 + 校验和；语义变化档有明确迁移 op 或拒绝策略；迁移后 load/replay 校验通过 | 存档工具；规范版本说明**——R5-3 已完成（2026-12-31）：J3 离线重标工具（`src/persist/relabel.js` + `scripts/save-relabel.js` 独立离线脚本，不经 Host/CLI、不读模型）；仅语义未变升档 0.2→0.3、0.2→0.4、0.3→0.4 改 `languageVersion`+`checksum`；0.1→0.2+ 与降级 `E_MIGRATION_OP`；0 新错误码/0 新 Host 方法；`tests-r5/` T-53-01…07 = 7/7（R5 合计 34/34）；见 [18](18-R5-SAVE-RELABEL.md)、`data/r5/`** |
| **RM-53** | 双版本并存（仅当 11 选 J2） | RM-14 | 版本分派 | 记录分派点与长期维护面；不污染 0.1 行为 | 解释器/规范（成本高，需 11 明确） |
| **RM-54** | 批量写（EXP-05 E1 形态）与聚合（EXP-06）复核 | 11 决策；05/06 | 设计/决策记录 | 若做批量写：仅 `add/del` 逐解 + `set` 唯一解守卫（E2 反例为准）；若做聚合：先分组派生语义设计，不以 F1 局部放宽充数 | 解释器 runtime/eval；规范 |
| **RM-55** | 可见性语言谓词（H2，0.4 edition；若 DEC-19 选项 B 单独立项） | DEC-19（选项 B）/ DEC-24；08 EXP-08 | 语言谓词 `VISIBLE WHEN` + `VIEWER` + 0.4 edition 门控 + Host actor 透传 + 三端适配 | 谓词为行级 Bool、与 H1 叠加取 AND；写/约束/存档/重放/完整性为系统模式（全量）；actor 仅 `phase:'query'` 生效；0 新错误码/0 新 Host 方法/信封不变；0.1–0.3 拒绝新语法（`E_PARSE_EXPECTED`） | 语言层（parser/analyzer/eval/lang/ast）+ Host 透传/门槛（非冻结面；0.1–0.3 冻结）**——R5-2 已完成（2026-12-31）：`tests-r5/` T-52-01…12 = 12/12；见 [17](17-R5-VISIBILITY-LANG.md)、[ADR-0028](../adr/0028-r5-visibility-lang-predicate.md)、[CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md)、`data/r5/`** |

### 7.1 R5 进展（2026-12-31）

- **RM-51 / R5-1 完成（H1 宿主层读时过滤）**：依 DEC-07 / DEC-19 采纳 H1（H2/H3 不选），Host 构造 `visibility` + `viewer`（`"*"` 为裁判视角）在派生只读快照上读时过滤；受约束 7 出口（`table.read` / `query.run` / `analyze.prove` / `objects.describe` / `save.inspect` / `save.verify` / `save.load`）配置策略后缺视角 `E_ARG_MISSING`；`save.save` 写全量、`save.replay` 全量重放、`save.load` 幂等指纹含 `viewer`、`save.verify` 非裁判视角脱敏诊断；CLI `--visibility`/`--viewer`、MCP `CHALK_VISIBILITY`/`CHALK_VIEWER`、Workbench `createWorkbenchServer({ visibility, viewer })`/`--visibility`/`--viewer` 固定视角；**0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变；语言层零改动**。设计书 [16-R5-VISIBILITY-HOST.md](16-R5-VISIBILITY-HOST.md)、[ADR-0027](../adr/0027-r5-visibility-host-read-filter.md)（Accepted）、正式套件 [`tests-r5/`](../../tests-r5/README.md) **T-51-01…15 = 15/15**、证据 [data/r5/](data/r5/README.md)；回归基线 0.1 全量 20/20、0.2 78/78、0.3 18/18。
- **RM-55 / R5-2 完成（H2 语言可见性谓词，0.4 edition）**：依 DEC-19 选项 B 单独立项（[DEC-24](11-DECISIONS.md)），在表体引入 `VISIBLE WHEN <Bool 谓词>`（至多一处）与保留字 `VIEWER`（请求者标量），**新开 0.4 edition**（`languageVersion: "0.4"`，0.4 ⊇ 0.3，默认仍 0.1；0.1–0.3 下同写法 `E_PARSE_EXPECTED`）。predicate 为行级 Bool 表达式（裸列名绑定该表列、表限定列/未知列/谓词外 `VIEWER` → `E_SEM_UNDEFINED`、子查询 `E_SEM_SUBQUERY`、非 Bool `E_TYPE_MISMATCH`、`RANDOM` `E_RANDOM_POSITION`）；**actor 模式 vs 系统模式**：`VIEWER` 仅在 `phase:'query'`（读时）生效，写命令/约束/`save.save`/`save.replay`/`save.load` 运行时/`save.verify` 完整性判定全为系统模式（全量）；与 H1 叠加取 AND；Host `viewer` 兼作 actor 透传只读 Runtime；`objects.describe` 附 `visibleWhen` 文本；CLI `--lang`/`--viewer`、MCP `CHALK_LANG`/`CHALK_VIEWER`、Workbench `lang`/`--lang` 适配（0.4 下可仅给 viewer 作 actor）；**0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变；0.1/0.2/0.3 冻结面零改动**。设计书 [17-R5-VISIBILITY-LANG.md](17-R5-VISIBILITY-LANG.md)、[ADR-0028](../adr/0028-r5-visibility-lang-predicate.md)（Accepted）、规范 [CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md)（S-09）、发布说明 [RELEASE-NOTES-v0.4.md](../RELEASE-NOTES-v0.4.md)、正式套件 `tests-r5/` **T-52-01…12 = 12/12**（R5 合计 **27/27**）、证据 [data/r5/](data/r5/README.md)；回归基线 0.1 全量 20/20、0.2 78/78、0.3 18/18。
- **RM-52 / R5-3 完成（J3 离线重标工具，DEC-16）**：`src/persist/relabel.js`（`EQUIVALENT_TRANSITIONS` 三对语义未变升档 `0.2→0.3`、`0.2→0.4`、`0.3→0.4`；`relabelSave` 信封校验→版本表判定→仅改 `languageVersion`+`checksum`→复校验；`relabelSaveFile` 读入/写出于 `scripts/save-relabel.js`）+ `scripts/save-relabel.js` 独立离线脚本（不进 `src/cli.js`；不经 Host，不要求 `--system`/`--content`；`--out`/`--in-place`/`--dry-run`/`--root`/`--json`/`--help`）+ `src/persist/save.js` `validateSaveEnvelope({anyLanguage})` 兼容选项；0.1→0.2+ 语义变化档与降级拒绝 `E_MIGRATION_OP`；0 新错误码（104 行）/0 新 Host 方法（21）/信封 13 字段不变；0.1/0.2/0.3 冻结面与 0.4 规范文本零改动；正式套件 `tests-r5/t53-save-relabel.js` **T-53-01…07 = 7/7**（R5 合计 **34/34**，`data/r5/rm52-suite.txt`）；见 [18-R5-SAVE-RELABEL.md](18-R5-SAVE-RELABEL.md)、`data/r5/rm52-summary.json`。
- **R5 其余任务（已结清）**：RM-53 双版本并存不立项（DEC-16 选 A，J2 不做）；RM-54 批量写/聚合复核由 DEC-17/18/20 决议关闭（0.2/0.3 不做，转 R6/RM-63 挂账），不阻塞收口。
- **Gate R5 达成（2026-12-31）**：可见性宿主过滤（R5-1/RM-51）+ 语言可见性谓词（R5-2/RM-55）+ 版本兼容策略 J1+J3 落地（R5-3/RM-52）——R5 收口。

### 7.2 R4 后续：0.3 发布包（2026-12-31，0.3 内部发布）

- **0.3 发布包完成**（R4-5 规范收口后的 0.3 发布物料；非 Gate 后续项）：`scripts/package-release-03.js`（独立于 0.2 的 `scripts/package-release.js`）→ `dist/chalk-0.3.0/`（`MANIFEST.json`：`schema: chalk-release-package/1`、逐文件 SHA-256、`filesDigest`、`languageVersions`、`layout`、`verify`）+ `dist/chalk-0.3.0.zip`（zip 条目 = 文件数 + MANIFEST）；包自包含（`docs` 全量 + `tests-r5` + `prototypes` + `examples-v0.3` + 手册页；不含 `docs/audit`）；打包后在 zip 解压副本上冒烟 10 步 `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok doc-links=ok manual-html=ok`。
- **发布说明**：[RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md) 改为**内部发布**口径（内部版本，未对外发布；不是 1.0 / 不是正式发布）。
- **正式套件**：`tests-v0.3/t42-package.js` T-42-01…08 = **8/8**（发布说明 / 打包 / 包内冒烟 / 打包脚本 CLI / 版本口径同步 / 冻结面 / 0.2 物料可复建 / 证据）；0.3 套件 **26/26**（T-40 12 + T-41 6 + T-42 8）；回归 0.1 全量 20/20、0.2 78/78、R5 34/34。
- **规范同步**：`docs/spec/CHALK-SPEC-v0.3.md` 卷 A 头部 / A.1.1 / A.6 / A.7.1 / A.7.4 / 新增 A.7.5 / A.8 / A.9（卷 B v0.2 逐字内嵌不动）；版本口径 `VERSIONING.md` §9；证据 [data/release-0.3/](data/release-0.3/README.md)。
- **余项**：0.3 示例迁移 / Rider 插件 0.3 语法支持仍为后续任务；0.4 发布包见 §7.3（R6 后续 · 0.4 内部发布）；0.2 发布物料保持原样未改（旧包身份不变，重建随当前仓库增长，见 §7.3 旧包口径）。


### 7.3 R6 后续：0.4 发布包（2026-12-31，0.4 内部发布）

- **0.4 发布包完成**（R5-2 规范收口 + R6 元编程/生态补齐后的 0.4 发布物料）：`scripts/package-release-04.js`（独立于 0.2 的 `scripts/package-release.js` 与 0.3 的 `scripts/package-release-03.js`）→ `dist/chalk-0.4.0/`（`MANIFEST.json`：`schema: chalk-release-package/1`、逐文件 SHA-256、`filesDigest`、`languageVersions`（默认 0.1；可用 0.1/0.2/0.3/0.4；源 edition 0.1–0.4）、`layout`、`verify`）+ `dist/chalk-0.4.0.zip`（zip 条目 = 文件数 + MANIFEST）；包自包含（`docs` 全量（不含 `docs/audit` 过程审计）+ `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3` + 手册页）；打包后在 zip 解压副本上冒烟 14 步 `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok validate-0.4=ok execute-0.4=ok prove-0.4=ok demo-boundary-02=ok suite-v0.2=ok suite-r5=ok suite-v0.3-core=ok suite-v0.4-core=ok doc-links=ok manual-html=ok`。
- **发布说明**：[RELEASE-NOTES-v0.4.md](../RELEASE-NOTES-v0.4.md) 改为**内部发布**口径（内部版本，未对外发布；不是 1.0 / 不是正式发布）。
- **正式套件**：`tests-v0.4/t61-package04.js` T-61-01…08 = **8/8**（发布说明 / 打包 / 包内冒烟 / 打包脚本 CLI / 版本口径同步 / 冻结面 / 0.2·0.3 打包脚本身份不变 / 证据）；0.4 套件 **37/37**（核心 T-54…T-60 = 29/29 + T-61 8；分项 4+5+4+4+4+3+5+8）；回归 0.1 全量 20/20、0.2 78/78、0.3 26/26、R5 34/34。
- **规范同步**：`docs/spec/CHALK-SPEC-v0.4.md` 卷 A 头部 / A.6 / A.8 / A.9（卷 B v0.3 逐字内嵌不动）；版本口径 `VERSIONING.md` §13；证据 [data/release-0.4/](data/release-0.4/README.md)。
- **余项**：对外发布前置（公开表态与发布签字）；0.2 / 0.3 发布物料保持原样未改。
    - **旧包与证据口径**：0.2 / 0.3 发布物料保持原样未改；旧打包脚本（`package-release.js` / `package-release-03.js`）包名、版本、`languageVersions` 与命令不变、仍可运行，但包含清单随当前仓库跟踪文件增长（0.3 重建带入 v0.4 规范/说明/打包脚本等，0.2 重建带入 0.3/0.4 打包脚本），重建内容不等于历史包，历史证据数字为时点记录；0.4 证据摘要（`rel04-summary.json` 的 `files` / `bytes` / `zipBytes` / `filesDigest`）同为定稿构建的时点值（与 `rel04-pack.txt` 一致），证据在包内，重建核对以包内 `MANIFEST.json` 与实际文件为准。

---
---

## 8. R6：长期（0.3 候选）

> **R6 前置补落（2026-12-31）**：RM-61 的「模板生成枚举值卫生改名外泄」（DEC-12）已单独补落于 0.4 卷 A S-10（`tests-v0.4/` T-54 4/4；0.1–0.3 冻结不改）；**RM-61 其余三项（命名空间隔离 LIM-05、`MODULE` 语义完善、宏/编译期生成）已作为 0.4 补齐落地**：S-11 模板命名空间与限定名（DEC-25，T-55 5/5）、S-12 目标宏 `MACRO`（DEC-26，T-56 4/4）、S-13 编译期 `IF`/`FOR`（DEC-27，T-57 4/4），0.4 套件合计 **17/17**、0.1–0.3 冻结面零改动；见 [11 DEC-12/25/26/27](11-DECISIONS.md) 与 [CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) §A.10–A.13。
>
> **R6 其余收口（2026-12-31，R6 关闭）**：**RM-62** → 0.4 S-16 L2 标准库约定 + `lib/` 四主题（`lib/geo.chalk` 走法与历史日志、`lib/grid.chalk` 网格与邻接、`lib/stage.chalk` 阶段机、`lib/resources.chalk` 资源结算）+ `lib/README.md`；显式 `IMPORT ... AS` + 限定 APPLY + vendored；T-59 3/3（DEC-29）。**RM-63** → 0.4 S-14 规则体析取 `OR`（DNF 脱糖为同名多条规则）+ S-15 受限批量写 E1（全 `add`/`del` 操作 `REQUIRES` 多解逐解叠加为一次提交、一条 diff、幂等、整批回滚）；聚合（P-02-10）与排序连续段（P-02-12）复核关闭；T-58 4/4（DEC-28）。**RM-64** → Rider / IDEA 插件 0.4.0（0.3 字段块 + 0.4 `VISIBLE WHEN`/`VIEWER`/限定模板名/`MACRO`/编译期 `IF`/`FOR`，JUnit 30/30）+ CLI `prove` 文本证明树。**RM-65** → 第六游戏样本 `examples-v0.4/minesweeper` + `examples-v0.4/tictactoe` + `examples-v0.3/tictactoe`；T-60 5/5（DEC-30）。`tests-v0.4/` 合计 **29/29**；0.1–0.3 冻结面零改动；0 新错误码 / 0 新保留字 / 0 新 Host 方法 / 信封不变。 **R6 后续（2026-12-31）**：0.4 发布包完成 → **0.4 内部发布**（见 §7.3）。

| 编号 | 任务 | 说明 | 前置 |
|---|---|---|---|
| **RM-61** | 元编程成熟：规则模板/类型模板/宏/编译期展开/模块复用达到 03 边界目标 | 含命名空间隔离（LIM-05）、`MODULE` 语义完善；**全部列明子项已落 0.4（2026-12-31）：模板生成枚举值改名外泄（DEC-12）→ S-10（T-54 4/4）；命名空间隔离（LIM-05）/`MODULE` 语义完善 → S-11（DEC-25，T-55 5/5）；宏 → S-12（DEC-26，T-56 4/4）；编译期展开 → S-13（DEC-27，T-57 4/4）；0.4 套件合计 17/17，0.1–0.3 保持冻结不改** | R4 + 11 DEC-10 后续 |
| **RM-62** | 标准库 L2 起步与推广（`lib/geo.chalk` 模式） | **已落 0.4（2026-12-31，DEC-29）**：`lib/<topic>.chalk` 约定（`MODULE <topic>` + `EXPORT` + `TEMPLATE`）、显式 `IMPORT ... AS alias` + 限定 APPLY、不自动装载、vendored；首批 `lib/geo.chalk` / `lib/grid.chalk` / `lib/stage.chalk` / `lib/resources.chalk` + `lib/README.md`（S-16，卷 A A.16）；`tests-v0.4/` **T-59 3/3**；`examples-v0.4/minesweeper` 复用；0.3 发布包白名单含 `lib` | R3；04 RES-04-06/13/17；05 RES-05-08 |
| **RM-63** | 规则体析取 / 批量写 / 聚合 / 排序连续段等剩余缺口 | **已落 0.4 / 关闭（2026-12-31，DEC-28）**：S-14 规则体析取 `OR`（DNF 脱糖为同名多条规则；0.1–0.3 仍 `E_PARSE_UNEXPECTED`）与 S-15 受限批量写 E1（全 `add`/`del` 操作 `REQUIRES` 多解逐解叠加为一次提交 / 一条 diff / 幂等 / 整批回滚；含 `set` 仍 `E_AMBIGUOUS_BINDING`；0.1–0.3 保持唯一绑定守卫）（卷 A A.14/A.15）；`tests-v0.4/` **T-58 4/4**；聚合（P-02-10）与排序连续段（P-02-12）复核**关闭不做**（保持 F3 两段式与视图 + 辅助规则写法） | R1/R2 决策 + 08 后续实验 |
| **RM-64** | 工具链与生态：Rider 插件产品化、错误信息与 `prove` 可视化、调试体验 | **已落（2026-12-31，DEC-30）**：Rider / IDEA 插件 **0.4.0**（0.3 字段块实参/形参、0.4 表体 `VISIBLE WHEN`/关键字 `VIEWER`/限定模板名/顶层上下文 `MACRO`/模板体编译期 `IF`/`FOR` 的解析/高亮/补全/容错；`Syntax040Test` 8 用例，JUnit **30/30**）；CLI `prove` 文本输出打印证明树（`proven: true|false` + `rule`/`fact` 节点与来源；`--json` 13 字段信封不变）；`tests-v0.4/` T-60-01 覆盖 | R3 |
| **RM-65** | 新游戏接入回归（第六个/更多样本） | **已落（2026-12-31，DEC-30）**：第六游戏样本 `examples-v0.4/minesweeper`（`lib/grid.chalk` + `lib/geo.chalk`、字段块、`MACRO`、枚举源名、限定 APPLY、5 命令）+ `examples-v0.4/tictactoe`（0.4 迁移：规则体 `OR` + `MACRO`）+ `examples-v0.3/tictactoe`（0.3 字段块样本）；不依赖既有样例名，验证新语法/元编程不绑游戏；`tests-v0.4/` T-60-02…04 覆盖 | 每波语法/元编程扩展后 |

---

## 9. 风险登记（Top 8）

| # | 风险 | 概率/影响 | 缓解 | 触发信号 |
|---|---|---|---|---|
| 1 | 11 决策未拍板导致 R2 返工 | 中/高 | R0 先完成 11；R1 Gate 锁范围；原型仅在新版本分支 | 11 有 ≥3 项未决仍启动 R2 |
| 2 | 新规范版本与 0.1 冻结面冲突 | 低/高 | 0.1 套件保留可复跑；新版本目录隔离；不改 0.1 文件 | 0.1 回归失败 |
| 3 | 条件糖/边界函数原型只在小样本通过 | 中/中 | R2 用 06 §6 全部样本 + 07 T-07-01…11 + 全量回归；C2/C4 补全量 20 项 | 回归失败或样本不一致 |
| 4 | 条件效果（E-A）触提交流水线引发原子/幂等问题 | 中/高 | 仅当 11 决定做；先评估 E-B/E-C；E2 反例（多解静默写）作为红线 | runtime 用例失败/幂等指纹变化 |
| 5 | 聚合/批量写被"顺手放开"破坏既有契约 | 中/高 | 08 反例（F1 `E_INTERNAL`、E2 `E_AMBIGUOUS_BINDING` 失效）写进评审检查表；单独决策 | 契约测试变红 |
| 6 | 迁移面大（示例/golden/文档/插件）导致排期膨胀 | 高/中 | R3 单列专项；按清单逐项关闭；0.1 归档保留 | 迁移项 > 预计 1.5 倍 |
| 7 | 模板/元编程扩展超出静态有界（NB-02/05） | 中/高 | 限制常量 16/200/2000 保留；超限确定错误码；H1–H4 审查 | 出现无界生成/运行期求值 |
| 8 | 存档兼容/版本严格比对导致旧档无法读 | 中/中 | RM-14 先定策略（J1/J3/J2）；离线重标工具可复算校验和；语义变化档明确拒绝/迁移 | 旧档 load 失败且无路径 |

---

## 10. 明确不做（沿用 03 NB-01…16，不在本路线图）

- 不推倒重写解释器、不改 0.1 冻结面、不静默改冻结文本（NB-15）；
- 不引入运行期 eval/反射、图灵完备编译期、文本宏（NB-01/02/03）；
- 不为单个游戏加关键字/专用语法（NB-09）；
- 不把渲染/动画/网络/AI 对手/实时帧级执行做进核心或元编程层（NB-11）；
- 不把 CHALK 做成通用过程式脚本语言或游戏编辑器（NB-12）；
- 不做 HP 特例（边界函数是通用数值能力）；不为省行扩核心；
- 旧 0.2 路线（F-5 真人对照、ADR-0024、盲测文案、Page/Rulebase/Rule 五元组主线）维持作废/暂停（NB-10/13）。

---

## 11. 阶段五原型与新规范草案的定位（与 RM-02 的关系）

- **阶段五最小可执行原型**：在沙箱/新版本分支实现 RM-22（条件糖）+ RM-23（边界函数）的最小闭环，跑 06 §6 样本与 07 T-07；证明"新写法可执行 + 输出与旧写法一致 + 回归全绿"；**评估用、不进入主干**。
- **新规范版本草案**：把 06 §4 与 07 §6 的条文合成 0.2 规范版本草案（含版本号、关键字表 48→50、函数表、错误码不变说明、迁移附注、0.1 冻结保留声明），交 11/负责人评审；不直接发布。
- 二者关系：原型提供 E1 证据，草案提供规范文本；先原型后草案冻结（R1 出草案框架 → R2 原型回填 → Gate R2 后定稿）。

---

## 12. 排期总览（人日估算，粗略量级）

| 阶段 | 任务包 | 估算（人日） | 并行性 |
|---|---|---|---|
| R0 | RM-01…03 | 1–2 | 串行（先 11，后收口） |
| R1 | RM-11…15 | 2–3 | 负责人审阅为主 |
| R2 | RM-21…26 | 5–8 | RM-22 / RM-23 可并行；RM-24 条件性 |
| R3 | RM-31…35 | 4–6 | 示例/文档/插件可并行 |
| R4 | RM-41…45 | 8–15（按 11 选几项） | 各扩展项独立 |
| R5 | RM-51…54 | 4–10（按 11） | 与 R4 并行 |
| R6 | RM-61…65 | 持续 | — |

> 估算仅给量级，实际排期由 11 决策与负责人调整；R0/R1 必须完成才进入 R2。

---

## 13. 自检

- [x] 近期/中期/远期任务齐全（R0–R6，RM-01…65）
- [x] 每项有优先级/前置/交付物/验收标准/规范·解释器·存档影响
- [x] 依赖与决策门（Gate R0–R3）明确；未定方案（条件效果、C4/C2、元编程扩展、可见性、版本策略）均挂 11
- [x] 风险登记 Top 8 + 不做清单（NB-01…16）
- [x] 与 08 报告、09 成本、06/07 方案一致；未改 0.1 冻结面；链接与扫描通过

---

## 14. 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | 初版 | R0–R6 路线图（RM-01…65）；Gate R0–R3；风险 Top 8；明确不做；排期量级 |
| 2026-12-31 | 进度回填 | 11 DEC-01…23 已全部决议（RM-11 完成）；阶段五原型 v1.1；C2/C4 全量回归补齐；R1 剩余 = 草案定稿 + 测试骨架 |
| 2026-12-31 | R1 完成 | 13 定稿 v1.0（`languageVersion = "0.2"`、版本策略附录、测试骨架）；RM-11…15 结清；Gate R1 达成；下一步 R2 |
| 2026-12-31 | R2 启动 / RM-21 完成 | `src/core/lang.js` 版本门控（`--lang`/`CHALK_LANG`/`createHost({lang})`，默认 0.1）；`docs/spec/CHALK-SPEC-v0.2.md`；`tests-v0.2/` + T-14 18/18；0.1 套件 20/20；下一步 RM-22 |
| 2026-12-31 | R2 / RM-22 完成 | 条件糖 `IF/ELSE/ELSE IF` parser 脱糖为同名互补 `Ast.RuleDecl`（`src/core/parser.js`；`IF/ELSE` 经 `src/core/lang.js` reserved 仅 0.2 生效，0.1 不变）；`tests-v0.2/t06-cond.js` T-06-01…11 **11/11**；0.1 全量 `run-all --with-verify` **20/20**（conformance 514/514、r4 225/225）；下一步 RM-23 |
| 2026-12-31 | R2 / RM-23 完成 | 边界函数 `MAX/MIN/CLAMP` 标量落 `src/sema/analyzer.js` + `src/interp/eval.js`（仅 0.2 生效，0.1 契约不变）；`tests-v0.2/t07-boundary.js` T-07-01…11 **16/16**、T-06-12 组合 **12/12**；conformance 514/514、r4 225/225、0.1 全量 **20/20**；下一步 R3 |
| 2026-12-31 | R2 / RM-26 完成 + Gate R2 达成 | 09 主干 0.2 实测回填（`09 §11`）：5 用例 19/19 步、封顶 2 用例 6/6 步、旧写法 0.1 下 2 用例 8/8 步；门控生效（0.1 下新写法 `E_PARSE_EXPECTED`/`E_SEM_UNDEFINED`）；总行口径修正（−1/文件）；0.2 套件 **46/46**、0.1 全量 **20/20**（elapsedMs=182604）；证据 `docs/0.2/data/r2/`；OBS-26-01 偶发夹具残留另记；Gate R2 达成 → 下一步 R3（RM-31…35） |
| 2026-12-31 | R3 / RM-31 完成 | `examples-v0.2/`：7 套示例迁移（battle/card/pokemon/dnd 条件分支改 IF/ELSE、HP 溢出改 CLAMP/MAX 钳 0 并删除 4 类 HP 回滚约束；quest/buy-item/mud 原样兼容）+ `tictactoe/` 新游戏接入（零改核心）；`examples-v0.2/README.md`；`tests-v0.2/t31-examples.js` T-31-01…09 **9/9**；0.2 套件 **55/55**、0.1 全量 **20/20**；0.1 `examples/` 与 golden 冻结保留；下一步 RM-32 |
| 2026-12-31 | R3 / RM-32 完成 | `tests-v0.2/golden/`：0.2 黄金集 13 用例 / 127 步（7 套迁移 + battle/card/pokemon 溢出钳 0 对照 + 井字棋新游戏，`lang="0.2"` 双跑字节一致）；期望中 HP 旧约束名与溢出 `E_INVARIANT` 清零（`quest-bad-reward` 真不变量保留）；`tests-v0.2/t32-golden.js` T-32-01…08 **8/8**（含 0.1↔0.2 同名 9 用例逐步骤等价、0.1 golden 10 文件归档保留）；0.2 套件 **63/63**、0.1 全量 **20/20**；落点映射 `docs/0.2/data/r3/rm32-landing-map.md`；下一步 RM-33 |
| 2026-12-31 | R3 / RM-33 完成 | 0.1 文档不改原文：教程/书/手册顶部注记更新为「0.2 已实现」+ 各 HP 段落加「0.2 版本注记」（16 点：规范 4 冻结不改 / 教程 6 / 书 3 / 手册 3）；插件样本 `chalk-demo/battle/system.chalk` 迁移 0.2（`IF/ELSE` + `CLAMP(target_hp - damage, 0, target_max_hp)`，删 `HpNonNegative`；0.2 validate valid rules 7 / constraints 0，0.1 被拒 `E_PARSE_EXPECTED`）；新增 `scripts/demo-boundary-02.js`（7 步 / 47 断言：battle/card 钳 0 提交 + quest 真不变量回滚），`demo-three-cases.js` 保留 0.1 基线 48 步 / 291 断言并加版本注记；`tests-v0.2/t33-docs.js` T-33-01…07 **7/7**；0.2 套件 **70/70**、0.1 全量 **20/20**；落点映射 `docs/0.2/data/r3/rm33-landing-map.md`；下一步 RM-34 |
| 2026-12-31 | R3 / RM-34 完成 | Rider 插件 0.2 语言面：`IF/ELSE/ELSE IF` 关键字/解析（`IF_BLOCK`/`IF_CONDITION`，仅 RULE 体顶层可嵌套、条件单个比较）/补全/缩进；`MAX/MIN/CLAMP` 补全、内置函数着色与静态校验（`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`）；插件 0.2.1，`Syntax02Test` 10 用例，JUnit **22/22**，`chalk-rider-0.2.1.zip`；0.2 套件 70/70、0.1 全量 20/20；下一步 RM-35 |
| 2026-12-31 | R3 / RM-35 完成 + Gate R3 达成（**0.2 内部发布**） | v0.2 规范收口为单文件 `docs/spec/CHALK-SPEC-v0.2.md`（卷 A 增补条款 + 卷 B v0.1 全文逐字内嵌；`SPEC-VERSION: 0.2` / `RELEASED: 2026-12-31`）；`docs/RELEASE-NOTES-v0.2.md`（内部发布口径 + 迁移指南 + 验证结论 + 限制）；`scripts/package-release.js`（`dist/chalk-0.2.0/` 265 文件 + `chalk-0.2.0.zip` + `MANIFEST.json`；`PACK PASS` + `PACK SMOKE` 4 步）；`tests-v0.2/t35-release.js` T-35-01…08 **8/8**；0.2 套件 **78/78**、0.1 全量 **20/20**；`VERSIONING.md` 记 0.2 内部发布；0.1 冻结面未改；证据 `docs/0.2/data/r3/rm35-*`；Gate R3 达成 → R3 收口 |
| 2026-12-31 | R4 立项（R4-0） | 依 DEC-10/DEC-14 立项「结构化字段块实参」：[14 立项书](14-R4-METAPROG-CHARTER.md) + [ADR-0026](../adr/0026-r4-structured-field-block-args.md)（Proposed）；建议新开 0.3 edition（默认仍 0.1，0.1/0.2 冻结）；RM-42 主线 + RM-45 做、RM-41 仅字段块分支（并入 RM-42）、RM-43/44 挂账；0 新关键字/错误码/Host API；`MAX_FIELD_BLOCK_ITEMS = 64`；T-40-01…12 测试骨架；本轮只落文档（不改 `src/`/测试/规范正文）；14 §12 六项要点待确认；证据索引 `docs/0.2/data/r4/README.md`；下一步 R4-1/R4-2 |
| 2026-12-31 | R4-1 + R4-2 完成（ADR Accepted + S-08 草案 + 实现） | ADR-0026 转 **Accepted**（负责人确认 14 §12 六项按建议默认）；S-08 草案 [15-SPEC-0.3-S08-DRAFT.md](15-SPEC-0.3-S08-DRAFT.md) v1.0；实现 `lang.js`/`ast.js`/`parser.js`/`template.js` 4 文件 **+130/−15 行**（edition 0.3、`is02()`=具备 0.2 语言面、`is03()`；`FieldBlock`；`parseFieldBlock` 与表体块形参；`MAX_FIELD_BLOCK_ITEMS=64`、绑定/拼接/转发）；0 新关键字/错误码/API；analyzer/eval/lexer/runtime/prove/canonical/save/host 零改动；探针 `rm42-probe.*` **23/23**；0.2 套件 **78/78**、0.1 全量 **20/20**（`rm42-reg-v01.txt`）；下一步 R4-3 `tests-v0.3/` T-40-01…12 |
| 2026-12-31 | R4-3 完成（`tests-v0.3/` T-40-01…12 正式套件） | 新增 `tests-v0.3/{run.js,t40-fieldblock.js,README.md,lib/harness.js}` + `fixtures/t40/{syntax,base-block}.chalk(c)`（独立于 `tests/`、`tests-v0.2/`）；`node tests-v0.3/run.js` **v0.3 SUITE suites=1 total=12 passed=12 failed=0**（`rm42-v03-suite.txt`）；落点映射 `rm42-landing-map.md`；15 升 v1.1（T-40-02/07/10 措辞对齐实现）；0.2 套件复跑 **78/78**；`src/` 与 0.1 套件零改动；下一步 R4-4 RM-45 → R4-5 规范收口 |
| 2026-12-31 | R4-5 完成 + Gate R4 达成（0.3 规范收口） | `docs/spec/CHALK-SPEC-v0.3.md` 单文件（卷 A S-08-01…06 + 卷 B v0.2 全文逐字内嵌）；`docs/RELEASE-NOTES-v0.3.md`（内部版本、未对外发布）；`src/cli.js` 用法 `--lang <0.1|0.2|0.3>`；`tests-v0.3/t41-release.js` T-41-01…06（0.3 套件 **18/18** = T-40 12 + T-41 6）；版本口径与状态同步（VERSIONING/README/docs README/0.2 README/11/14/15/GOALS/`data/r4/`，`rm42-summary.json` 增 `release`/`gateR4`）；0.1 全量 **20/20**、0.2 **78/78**、0.3 **18/18**；0.1/0.2 冻结面保持；**Gate R4 达成，R4 收口** |
| 2026-12-31 | R5-2 完成（RM-55：H2 语言可见性谓词，0.4 edition） | 依 DEC-19 选项 B 单独立项（DEC-24）：表体 `VISIBLE WHEN <Bool 谓词>`（至多一处）+ 保留字 `VIEWER`；新开 0.4 edition（0.4 ⊇ 0.3，默认仍 0.1；0.1–0.3 → `E_PARSE_EXPECTED`）；actor 模式 vs 系统模式（写/约束/存档/重放/完整性全量）；与 H1 叠加取 AND；Host `viewer` 兼作 actor 透传只读 Runtime；CLI `--lang`/`--viewer`、MCP `CHALK_LANG`/`CHALK_VIEWER`、Workbench `lang`/`--lang` 适配；0 新错误码/0 新 Host 方法/信封不变；0.1/0.2/0.3 冻结面零改动；`tests-r5/` T-52-01…12 **12/12**（R5 合计 **27/27**）、0.3 套件 18/18、0.2 78/78、0.1 全量 20/20；规范 [CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md)（S-09）+ [RELEASE-NOTES-v0.4.md](../RELEASE-NOTES-v0.4.md）+ [17 号设计书](17-R5-VISIBILITY-LANG.md) + [ADR-0028](../adr/0028-r5-visibility-lang-predicate.md)（Accepted）+ `data/r5/` |
| 2026-12-31 | R4 后续：0.3 发布包完成（**0.3 内部发布**） | `scripts/package-release-03.js` → `dist/chalk-0.3.0/` + `dist/chalk-0.3.0.zip` + `MANIFEST.json`（`PACK PASS` + `PACK SMOKE` 10 步：5 步既有 + 包内 0.2 78/78 + R5 34/34 + 0.3 核心 18/18 + 文档链接 0 断链 + 手册页在位；包自包含 docs 全量 + tests-r5 + prototypes）；[RELEASE-NOTES-v0.3.md](../RELEASE-NOTES-v0.3.md) 改为内部发布口径（内部版本，未对外发布）；`tests-v0.3/t42-package.js` T-42-01…08 **8/8**（0.3 套件 **26/26** = T-40 12 + T-41 6 + T-42 8）；规范卷 A 同步（A.7.5 / A.8 / A.9，卷 B 不动）；`VERSIONING.md` §9；0.1 全量 20/20、0.2 78/78、R5 34/34；0.1/0.2 冻结面与 0.2 发布物料不变；证据 `docs/0.2/data/release-0.3/`；余项：0.4 发布包 / 示例迁移 / 插件 0.3 语法支持 |
| 2026-12-31 | R4 后续：发布包自包含（独立审计 P0 修复） | 0.3 发布包补齐 `docs` 全量（不含 `docs/audit`）/ `tests-r5` / `prototypes` / 少量归档与 CI 文件；冒烟改为在 zip 解压副本上跑 10 步（5 步既有 + 包内 0.2 套件 78/78 + R5 套件 34/34 + 0.3 核心套件 18/18 + 文档链接 0 断链 + Workbench 手册页在位）；`MANIFEST` `layout` 增 `testsR5` / `docs` / `prototypes`，`verify` 增 `suiteR5` / `docLinks`；T-42-02/03/04/08 断言同步（自包含、10 步冒烟、`packageSelfCheck`）；解压后 `tests-v0.3` 26/26、`tests-v0.2` 78/78、`tests-r5` 34/34、`run-all --with-verify` 20/20、`check-doc-links` 0 断链（证据 `rel03-self-in-package.txt`）；审计 P0-1 / P0-2 / P1-1 / P1-2 / P1-3 关闭；0.1/0.2 冻结面与 0.2 物料不变 |
| 2026-12-31 | RM-61 补齐（0.4 S-11/S-12/S-13） | 补齐 RM-61 其余三项：模板命名空间与限定名（S-11，DEC-25，LIM-05）`tests-v0.4/` T-55 5/5；目标宏 `MACRO`（S-12，DEC-26）T-56 4/4；编译期 `IF`/`FOR`（S-13，DEC-27）T-57 4/4；0.4 套件合计 **17/17**（含 T-54 4/4）；规范 `CHALK-SPEC-v0.4.md` 卷 A A.11–A.13；0.1/0.2/0.3 冻结面零改动；0 新错误码 / 0 新保留字 / 0 新 Host 方法 / 信封不变 |
| 2026-12-31 | R6 其余收口：RM-62/63/64/65（0.4 S-14/S-15/S-16；工具链；第六样本） | **RM-62**：0.4 S-16 L2 标准库约定 + `lib/` 四主题（`geo`/`grid`/`stage`/`resources`）+ `lib/README.md`，T-59 3/3（DEC-29）；**RM-63**：0.4 S-14 规则体析取 `OR` + S-15 受限批量写 E1，聚合（P-02-10）与排序连续段（P-02-12）关闭，T-58 4/4（DEC-28）；**RM-64**：Rider 插件 0.4.0（JUnit 30/30）+ CLI `prove` 文本证明树；**RM-65**：`examples-v0.4/minesweeper`（第六游戏样本）+ `examples-v0.4/tictactoe` + `examples-v0.3/tictactoe`，T-60 5/5（DEC-30）；`tests-v0.4/` **29/29**；0.1–0.3 冻结面零改动；0 新错误码 / 0 新保留字 / 0 新 Host 方法 / 信封不变；**R6 关闭** |
| 2026-12-31 | R6 后续：0.4 发布包完成（**0.4 内部发布**） | `scripts/package-release-04.js` → `dist/chalk-0.4.0/` + `dist/chalk-0.4.0.zip` + `MANIFEST.json`（`PACK PASS` + `PACK SMOKE` 14 步：0.1 / 0.2 / 0.3 / 0.4 validate + 0.3 字段块命令执行 + 0.4 命令执行 + 0.4 `prove` 证明树 + 0.2 边界演示 + 包内 0.2 78/78 + 包内 R5 34/34 + 包内 0.3 核心 18/18 + 包内 0.4 核心 29/29 + 文档链接 0 断链 + 手册页在位；包自包含 docs 全量 + `tests-r5` + `tests-v0.4` + `prototypes` + `lib` + `examples-v0.4` + `examples-v0.3`）；[RELEASE-NOTES-v0.4.md](../RELEASE-NOTES-v0.4.md) 改为内部发布口径（内部版本，未对外发布）；`tests-v0.4/t61-package04.js` T-61-01…08 **8/8**（0.4 套件 **37/37** = 核心 29/29 + T-61 8）；规范卷 A 同步（A.6 / A.8 / A.9，卷 B 不动）；`VERSIONING.md` §13；0.1 全量 20/20、0.2 78/78、0.3 26/26、R5 34/34；0.1/0.2 冻结面与 0.2/0.3 发布物料不变；证据 `docs/0.2/data/release-0.4/` |
