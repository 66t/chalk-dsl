# 01 方向校正与能力审计报告

> 编号：01｜状态：**审计已完成**（结论性文档；比照 [01-AUDIT-PLAN.md](01-AUDIT-PLAN.md) 执行）｜日期：2026-12-30
> 上游：[CHALK-0.2-GOALS.md](../CHALK-0.2-GOALS.md)、[CHALK-0.2-FEEDBACK-ANALYSIS.md](../CHALK-0.2-FEEDBACK-ANALYSIS.md)、[CHALK-0.2-CLEANUP-LEDGER.md](../CHALK-0.2-CLEANUP-LEDGER.md)、反馈原文 [提示词2.txt](../requirements/提示词2.txt)、[提示词3.txt](../requirements/提示词3.txt)
> 下游：02 / 03 / 05 / 06 / 07 / 08 / 09 / 10 / 11（移交清单见 §10）
> 证据文件：`docs/0.2/data/01-scan-examples.txt`、`01-scan-boundary.txt`、`01-scan-usage.txt`、`trials/`（5 个游戏试写 + 3 个机制试写）
> 复跑脚本：`node scripts/audit/01-scan-examples.js`、`01-scan-boundary.js`、`01-scan-capability-usage.js`（只读，不进 `run-all`）
> 结论标注：`已实现` / `已验证` / `原型` / `待研究`；本报告全部实测数字标注为 `已验证`。

---

## 1. 摘要

**一句话**：反馈的三个问题在仓库里都成立，但有一处需要修正——**不是"语言表达不了五类游戏"，而是"局部规则都能写出来，结构性的写法（遍历写入、聚合分类、排序/连续段、多次随机）缺位或极其繁琐"**。0.2 的中心任务应表述为：**在保留 0.1 确定语义的前提下，把"条件分支、边界截断、集合处理"从"靠拆规则凑"变成"自然可写"**。

**对反馈三条判断的核对**（详见 §8）：

| 反馈判断 | 核对结果 | 关键证据 |
|---|---|---|
| HP 负数靠约束回滚是错的，应强制归零 | **成立** | 5 处示例 HP 约束 + 2 处 `new_hp = target_hp - damage` 无钳制；回滚被写进 golden/规范逐字示例/教程/插件样本（§5） |
| 一个 IF/ELSE 要拆两条同名 RULE + `NOT` 兜底，太啰嗦 | **成立** | 7 套示例 41 条 RULE 中 4 组同名共 14 条，其中 3 组 13 条是分支拆写（`CheckTotal` 单逻辑拆 5 条）；`NOT` 16 次中 15 次用于 else/排除（§4） |
| 现有语言描述不了俄罗斯方块/象棋/国象/斗地主/炸金花 | **部分成立** | 五个最小片段全部 `validate` 通过且关键规则 `prove` 成立（§6）；真正卡住的是 for-each 写（`E_AMBIGUOUS_BINDING`）、规则内聚合（`E_SEM_AGG_POSITION`）、排序/连续段、多次随机；属"结构缺口 + 繁琐"，不是"不可表达" |

**最关键的 3 个发现**：

1. **HF-1｜规则体是纯合取，没有分支与析取**（`parser.js:398-447`）：规则体只接受正/负原子、`EXISTS`/`IN`、比较；`OR` 仅存在于表达式。表达"二选一"只能写成**同名多条规则 + 互补比较**，或 `NOT` 一个辅助谓词。这是"IF/ELSE 拆写"的机制性根因（§4）。
2. **HF-2｜HP 截断"能做但必须拆"**：用 2 条同名 RULE（`hp > dmg` / `hp <= dmg`）可得到 `max(0, hp-dmg)`，实测 80 血挨 250 伤 → 提交后 hp=0、revision=1、无回滚（`trials/hp-clamp.chalk`）；而直接写 `MAX(0, hp - dmg)` 被静态拒绝 `E_SEM_AGG_POSITION`（`MAX` 只被认作聚合，`analyzer.js:146`；`eval.js:7,271-285` 标量函数只有 `RANDOM`）。→ 问题不在"能不能",而在"必须拆 + 约束被误当业务逻辑"。
3. **HF-3｜规则/操作不是"函数"，是无参数关系的推导**：规则头变量必须由体内正原子/赋值绑定（`analyzer.js:294-374`），不能写 `CanPlace(id, px, py)` 这种输入参数；操作 `REQUIRES` 多解引用会报 `E_AMBIGUOUS_BINDING`（`runtime.js:284`），因此**不能在一次操作里对多行遍历写入**（试写 `tetris-lock-foreach.chalk` 实测报错）。这是五游戏共同撞到的第一道结构墙（§6）。

---

## 2. 审计基线与方法

### 2.1 基线快照（W0，2026-12-30 00:35–00:38）

| 项 | 值 |
|---|---|
| HEAD | `1935803790347224941ef7e349be3407d1585170`（2026-12-29 11:42，`docs: 记录插件独立 CI 首跑…`） |
| 工作区状态 | 183 项未提交（本轮审计前已有：ADR-0025 命名绑定实现 `src/core/parser.js`/`sema/analyzer.js`/`sema/template.js`、`examples/dnd/system.chalk`、`tests/named-binding/`，以及文档整理/归档等；**本轮审计只新增 `docs/0.2/**` 与 `scripts/audit/**`**） |
| `node scripts/run-all.js --with-verify` | **20/20 PASS**，`FULL-REGRESSION PASS suites=20 passed=20 failed=0 elapsedMs=128671` |
| `node scripts/check-doc-links.js` | `DOC-LINKS files=129 checked=540 broken=0` |
| `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0` |
| 源码规模 | `src/` 20 文件 10399 行（`analyzer.js` 1556、`host/api.js` 1714、`mcp/server.js` 1455、`interp/eval.js` 1038、`core/parser.js` 1018） |
| 示例规模 | `examples/` 20 文件 1245 行（7 套 `.chalk` + 13 个 `.chalkc`） |

审计本身**未改** `src/`、`docs/spec/`、`tests/`、`examples/`（工作区里 `src` 三文件与 `examples/dnd` 的未提交改动是此前 ADR-0025 命名绑定的既有改动，不属于本轮；本轮 `git status` 新增仅 `docs/0.2/**` 与 `scripts/audit/**`）。审计新增：`docs/0.2/01-AUDIT-PLAN.md`、本报告、`docs/0.2/data/*`、`docs/0.2/data/trials/*`、`scripts/audit/01-*.js`。

### 2.2 方法与证据等级

- 证据等级：**E1** 可执行复现（命令+实测输出）> **E2** 静态定位（`file:line`/条款号）> **E3** 文档/反馈原文（只作线索）。
- 能力三态：**能做** / **不能做** / **繁琐**（S1–S7 判据，见 [01-AUDIT-PLAN.md](01-AUDIT-PLAN.md) §3.3）。
- 全量优先：B/C 用脚本全量扫描，未抽样；D 用"机制表 + 每游戏真实试写"双证。
- 试写片段全部放在 `docs/0.2/data/trials/`（8 组，共 16 文件），可用 CLI 复跑：
  `node src/cli.js validate --system <x.chalk> --content <x.chalkc>`；`prove` / `execute` 命令见 §4–§6 各行。

---

## 3. A：语言能力清单（CAP）

### 3.1 能力矩阵

判定依据：规范（[CHALK-SPEC-v0.1.md](../spec/CHALK-SPEC-v0.1.md)）+ 源码 + 示例/测试实跑。**"能做"不等于"好用"**，好用程度在"代偿写法"列说明。

| 编号 | 能力域 | 能力 | 判定 | 证据（E1/E2） | 代偿写法 / 限制 |
|---|---|---|---|---|---|
| CAP-01 | 模型 | 静态表 / 存档表 / 主键与联合键 | 能做 | `parser.js:308`；`examples/*/system.chalk`（TABLE 42、SAVE 20） | — |
| CAP-02 | 模型 | `ENUM` 枚举 | 能做 | `parser.js:294`；`examples/pokemon`（`ENUM Elem`） | 示例仅 2 处使用 |
| CAP-03 | 模型 | `TYPE` 类型声明 | 不能做（有结构值） | 规范 LIM-03；`parser.js:287`（仅登记名） | 只能登记类型名，无复合/结构值 |
| CAP-04 | 规则 | 合取规则体（正原子/比较/赋值） | 能做 | `parser.js:398-447`；全部 41 条 RULE | 见 CAP-05/06/08 |
| CAP-05 | 规则 | 规则体内 `OR` / 析取 | **不能做** | `parser.js:398-447` 无 `OR`；`parseOr` 仅表达式（`parser.js:686`） | 只能拆同名规则或引入辅助谓词 |
| CAP-06 | 规则 | 规则体内 `IF/ELSE` / 条件表达式 / 默认值 | **不能做** | 词法关键字无 `IF/ELSE`（`lexer.js:5-14`） | 试写 `if-probe.chalk` → `E_PARSE_EXPECTED`（§4.2） |
| CAP-07 | 规则 | 同名规则并集 / 正向递归 / 分层 | 能做 | `analyzer.js:425`（`E_SEM_UNSTRATIFIED`）；`examples/mud/system.chalk:59-66`（`Reachable` 两层） | 递归头变量不得由算术构造（`analyzer.js:885`） |
| CAP-08 | 规则 | 规则体内聚合 `COUNT/SUM/MIN/MAX/PRODUCT` | **不能做** | `analyzer.js:146`（`E_SEM_AGG_POSITION`）；`eval.js:7` | 聚合只在查询 `SELECT/HAVING/ORDER BY` 与视图 |
| CAP-09 | 规则 | 标量函数 `MAX(0,x)` / `MIN` / `CLAMP` | **不能做** | 试写 `hp-maxfn.chalk` → `E_SEM_AGG_POSITION`；`eval.js:271-285`（标量调用只有 `RANDOM`） | 见 CAP-15/16 的拆分代偿 |
| CAP-10 | 规则 | 否定（`NOT 原子` / `NOT EXISTS`） | 能做（有安全域限制） | `analyzer.js:273,336`（`E_SEM_UNSAFE_NEGATION`）；示例 16 次 | 被否定原子的变量必须已被正向绑定 |
| CAP-11 | 规则 | 子查询 `EXISTS (SELECT …)` / `IN (SELECT …)` | 能做（**必须非相关**） | `analyzer.js:1159,1167`（`E_SEM_SUBQUERY`）；试写 `xiangqi` 首次命中 | 不能引用外层规则变量；需改用辅助规则（§6.2） |
| CAP-12 | 规则 | 赋值 `=`（体内定义中间变量） | 能做 | `analyzer.js:308-327`（依赖图固定点分类 assign/compare） | 与书写顺序解耦；递归体内受限（CAP-07） |
| CAP-13 | 规则 | 算术 `+ - * / %`、一元负号、比较 | 能做 | `parser.js:681-777`；`examples/pokemon/system.chalk:107` | 整数与浮点；除法取整行为见规范 §4 |
| CAP-14 | 表达式 | 布尔 `AND/OR/NOT`（仅 `WHERE`/`EFFECTS` 表达式） | 能做 | `parser.js:686-718`；示例 0 使用（`AND=0`，`OR=0`） | 规则体里不可用（CAP-05） |
| CAP-15 | 边界 | 下限截断 `max(0, x-y)` | **繁琐**（2 条同名规则） | 试写 `hp-clamp.chalk`：`validate` 通过，80−250 → hp=0 committed（E1） | 每条截断 = 2 条同名分支 + 互补比较 |
| CAP-16 | 边界 | 上限钳制 `min(max, x)` | **繁琐**（再 +2 条同名规则） | `examples/pokemon/system.chalk:150`（`HpWithinMax` 只是回滚约束） | 见 §5.2 |
| CAP-17 | 约束 | `CONSTRAINT` 不变量（提交前对草稿重派生后全量检查） | 能做 | 规范 CON-01（`CHALK-SPEC-v0.1.md:141`）；`runtime.js:437-445` | 违反 → `E_INVARIANT` 整体回滚；**不能当业务边界用**（§5.3） |
| CAP-18 | 操作 | `OPERATION` 三段（`REQUIRES`/`WHERE`/`EFFECTS`） | 能做 | `parser.js:564-654`；`runtime.js:397-445` | `WHERE` 顺序绑定；`RANDOM` 仅 `WHERE` 可用（CAP-21） |
| CAP-19 | 操作 | 条件效果（某分支才写）/ 条件更新表达式 | **不能做**（无 `IF` 效果） | `parser.js:613-654`：`EFFECTS` 仅 `add/del/set`，无条件包装 | 只能把条件写进 `REQUIRES`，不可用则整命令 unavailable |
| CAP-20 | 操作 | 一次操作遍历关系/写多行（for-each） | **不能做** | `runtime.js:284`（`E_AMBIGUOUS_BINDING`）；`runtime.js:269-283`（只取 `solutions[0]`） | 试写 `tetris-lock-foreach.chalk`：`execute lock` → `E_AMBIGUOUS_BINDING`（变量 `dx`） |
| CAP-21 | 随机 | `RANDOM(lo, hi)` 整数闭区间、种子可重放 | 能做（仅 `WHERE`，单抽） | `eval.js:275-284`；`runtime.js:409-418`（`ctx.rng=null` 于 `EFFECTS`）；`runtime/rng.js:17-40` | 无随机序列/洗牌原语；多次抽样需多次命令或宿主循环 |
| CAP-22 | 视图 | `VIEW`（含递归视图，顶层 `UNION`、禁聚合/否定） | 能做 | `parser.js:363`；`analyzer.js:712-782`；示例仅 1 个（`card` `HandSize` 用 `COUNT(*)`） | 视图不可带参（查询时才能过滤） |
| CAP-23 | 查询 | `SELECT/WHERE/JOIN/GROUP/HAVING/ORDER/LIMIT/UNION/DISTINCT` + 聚合 + 标量子查询 | 能做（结果只读） | `parser.js:891-991`；规范 LIM-01/02；测试用量见 §3.3 | 无窗口函数/外连接/`AVG`/`LIKE`；结果行上限 100000，预算 `evalLimit` 默认 200000 |
| CAP-24 | 复用 | `TEMPLATE`/`APPLY`（结构化 AST 替换） | 能做 | `parser.js:194-287`；`sema/template.js`（深度≤16、体≤200、生成≤2000） | 7 套示例 **0 使用**；仅测试使用（§3.3） |
| CAP-25 | 模块 | `MODULE/IMPORT/EXPORT` | 能做 | `sema/modules.js`；规范 LIM-05 | 导出模板对全装载图可见，无命名空间隔离 |
| CAP-26 | 持久化 | 存档（checksum/版本契约）、6 类迁移 op、重放（differences + 影子表） | 能做 | `persist/save.js:35-95`、`migrate.js:150`（6 种 op）、`replay.js:240-290` | 迁移无自定义代码；`languageVersion` 固定比对（`save.js:79`） |
| CAP-27 | 接口 | Host API 21 方法 / MCP（只读 + 受控写 elicitation）/ CLI / Workbench | 能做 | `host/api.js:21-35`（`METHODS.length===21`）；`mcp/server.js:64-208` | 见 [HOST-API-V1.md](../HOST-API-V1.md) |
| CAP-28 | 运行 | 事件/定时/阶段自动推进（PHASE）/实时帧 | 不能做（设计边界） | 规范 LIM-06；阶段用数据列 + 显式命令（`examples/battle` 的 `BattleState.mode`） | 反馈也明确不要求（只做离散规则） |

### 3.2 零使用能力（7 套示例中 0 次出现）

来自 `docs/0.2/data/01-scan-usage.txt`（示例共 20 文件 1245 行）：

`TYPE`、`TEMPLATE`、`APPLY`、`MODULE`、`IMPORT`、`EXPORT`、`JOIN`、`GROUP`、`HAVING`、`ORDER`、`LIMIT`、`UNION`、`DISTINCT`、`IN`、`AND`、`OR`（另有聚合函数 `SUM/MIN/MAX/PRODUCT` 0 次，`COUNT` 仅 1 次）。

> 判读：这些能力**在测试里大量存在**（tests：`TEMPLATE` 43、`MODULE` 117、`JOIN` 30、`GROUP` 32、`HAVING` 18、`ORDER` 149、`LIMIT` 43、`UNION` 30、`DISTINCT` 5、`IN` 22、`AND` 4），所以它们不是"坏掉"，而是**7 套示例这一语料没有覆盖它们**——0.1 的示例只能证明"RPG 子集的表达能力"，不能证明"查询/模块/模板的可用性"。这本身就是"目标过窄"的一条独立证据。

### 3.3 用量对照（E1，脚本复跑）

| 构造 | 示例（20 文件） | 测试（21 `.js`） | 备注 |
|---|---|---|---|
| `RULE` | 41 | 90 | 示例中 4 组同名 |
| `CONSTRAINT` | 20 | 8 | 示例中数值边界 16 条、引用不变量 4 条（§5.1） |
| `OPERATION` / `COMMAND` | 25 / 25 | 59 / 25 | 一命令一操作，形成镜像 |
| `VIEW` | 1 | 36 | 视图在示例中几乎未用 |
| `NOT` | 16 | 26 | §4.4 归因 |
| `EXISTS` | 8 | 27 | 示例中 8 次均为 `NOT EXISTS` 原子前缀，**无正 `EXISTS (SELECT …)`** |
| `RANDOM` | 6 | 18 | 用例集中在 mcp/测试 |
| 命名绑定原子（`T(col: v)`） | 90 | 877 | ADR-0025 已落地并被示例采用 |
| 聚合 `COUNT/SUM/MIN/MAX/PRODUCT` | 1 / 0 / 0 / 0 / 0 | 27 / 15 / 4 / 5 / 2 | 示例几乎只用 `COUNT(*)` 一次 |

---

## 4. B：条件表达与规则繁琐实测（SPL）

### 4.1 全量统计（B-1；`01-scan-examples.txt`）

| 示例 | 行 | RULE | 同名组 | CONSTRAINT | VIEW | OP | CMD | `NOT` | `EXISTS` | `COUNT` | `RANDOM` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `buy-item` | 53 | 1 | 0 | 2 | 0 | 1 | 1 | 0 | 0 | 0 | 0 |
| `battle` | 176 | 7 | 2（`Damage`×2、`NextTurn`×2） | 1 | 0 | 3 | 3 | 1 | 1 | 0 | 0 |
| `card` | 86 | 2 | 0 | 2 | 1 | 2 | 2 | 0 | 0 | 1 | 0 |
| `mud` | 104 | 4 | 1（`Reachable`×2） | 3 | 0 | 2 | 2 | 6 | 0 | 0 | 0 |
| `quest` | 150 | 6 | 0 | 3 | 0 | 2 | 2 | 7 | 7 | 0 | 0 |
| `dnd` | 327 | 11 | 1（`CheckTotal`×5） | 6 | 0 | 11 | 11 | 1 | 0 | 0 | 0 |
| `pokemon` | 231 | 10 | 1（`Damage`×3） | 3 | 0 | 4 | 4 | 1 | 0 | 0 | 0 |
| **合计** | **1245** | **41** | **4 组 / 14 条** | **20** | **1** | **25** | **25** | **16** | **8** | **1** | **6** |

### 4.2 同名组逐组判定（B-3）

| 组 | 出处 | 形态 | 判定 | 理由 |
|---|---|---|---|---|
| `Damage` ×2 | `battle/system.chalk:64,73` | 第 1 条 `raw > 0 → dmg = raw`；第 2 条 `raw <= 0 → dmg = 1` | **分支拆写（S1）** | 一个"伤害下限 1"的 if/else 写成两条完整规则 |
| `NextTurn` ×2 | `battle/system.chalk:82,88` | 第 1 条下一人存活直接移交；第 2 条中间人阵亡则连跳两格 | **分支拆写（S1）** | 条件跳过写成两条同头规则；阵亡人数 ≥2 时还需更长链（未覆盖） |
| `CheckTotal` ×5 | `dnd/system.chalk:92,98,106,114,122` | normal 1 条；adv 两条（`a>=b` / `a<b`）；dis 两条（`a<=b` / `a>b`） | **分支拆写（S1）** | 一个"取高/取低"逻辑拆 5 条，且每条都要重复 3 个正原子 |
| `Damage` ×3 | `pokemon/system.chalk:102,112,123` | `raw>0` / `raw<=0∧pct=0` / `raw<=0∧pct>0` | **分支拆写（S1）** | 三分支；`raw` 的计算表达式在 3 条里重复写 |
| `Reachable` ×2 | `mud/system.chalk:59,63` | `Exit(src,_,dst)` 与 `Exit(src,_,mid),Reachable(mid,dst)` | **合法递归分层**（非拆写） | 传递闭包的基例/递归例，Datalog 惯用写法 |

**结论**：4 组中 **3 组共 13 条**是"条件分支拆写"；1 组 2 条是合法递归。即示例 41 条 RULE 中约 **1/3（13/41）** 是为表达分支而存在的副本。

### 4.3 拆写案例明细（B-2，≥8 例）

| 编号 | 出处 | 意图（一句话） | 现行写法 | 代价 | 若允许 IF/ELSE 会少什么（只描述，不提语法） |
|---|---|---|---|---|---|
| SPL-01 | `battle:64-79` | 伤害至少 1 | `Damage`×2（`raw>0` 与 `raw<=0`） | 2 条规则、伤害公式重复 2 次 | 一个二分支，公式写 1 次 |
| SPL-02 | `battle:82-95` | 轮到下一名存活者（跳过阵亡者 1 名） | `NextTurn`×2，第 2 条串联 `TurnNext(skipped)` | 2 条规则；跳过 2 名需再写更长的链，无法通用 | 一个"寻找下一位"的条件/递归逻辑 |
| SPL-03 | `dnd:92-128` | 检定总值：正常/优势取高/劣势取低 | `CheckTotal`×5 | 5 条规则、每条重复 2–3 个正原子与 `Hero` 查表 | 一个 if/else-if 表达三种模式 |
| SPL-04 | `pokemon:102-132` | 伤害保底 1（免疫则 0） | `Damage`×3，`raw` 公式重复 3 次 | 3 条规则 | 伤害公式写 1 次 + 两分支 |
| SPL-05 | `quest:80-96` | 完成条件：库存 ≥ 需求且需求项存在 | `RequirementMissing`（不足）+ `RequirementAbsent`（缺席）两条辅助规则 + `CanComplete` 里两条 `NOT EXISTS` | 3 条规则 + 2 次否定 | 一个 `ALL`/`NOT EXISTS` 直接谓词 |
| SPL-06 | `quest:60-70` | 未接取/前置未完成 | `QuestNotStarted` 用 `NOT EXISTS PlayerQuest`；`PrereqMissing` 用 `NOT EXISTS … "completed"` | 2 条写"缺失"的辅助规则 | 直接负向条件 |
| SPL-07 | `quest:72-78` | 可接取：等级够 + 未接 + 前置齐 | `CanAccept` 里再写 `NOT EXISTS PrereqMissing(_,_)` | 二次否定 + 依赖辅助规则 | `NOT EXISTS PrereqMissing` 直读性差 |
| SPL-08 | `mud:45-56` | 有锁且未持钥匙 → 不可走 | `LockedFor` 用 `NOT Carries`；`CanGo` 用 `NOT LockedFor` | 2 条规则 + 双重否定 | 一个布尔条件 |
| SPL-09 | `dnd:79-84` | 眩晕不能行动 | `CanAct` 追加 `NOT Stunned(hero)` | 需要 `Stunned` 辅助规则 + 否定 | `NOT stunned` 直接写 |
| SPL-10 | `quest:121-131` | 完成时若未持有奖励物品才新发 | `OPERATION CompleteQuest` 的 `REQUIRES` 写 `NOT EXISTS Inventory(...)` | 条件只能放 `REQUIRES`，不满足则整命令不可用（拿不到"重发"语义） | 操作体内条件效果 |
| SPL-11 | 试写 `hp-clamp.chalk` | `max(0, hp - dmg)` | `NewHp`×2（`hp>dmg` / `hp<=dmg`） | 2 条规则 + 1 中间关系；上限钳制再多 2 条 | 一个边界表达式 |
| SPL-12 | `card:33-38` | 手牌张数、可出牌 | 用 `VIEW HandSize AS SELECT COUNT(*)` 再在规则里读视图 | 规则内不能聚合 → 必须绕到视图 | 规则内计数 |
| SPL-13 | `battle:106-109` | 敌方全灭 | `BattleOver` = `NOT EXISTS EnemyAlive`，`EnemyAlive` 为辅助规则 | 2 条规则 | 聚合/全称否定的直接表达 |

> 统计口径：本表 13 例，覆盖 7 套示例中全部 3 个拆写同名组与 5 类 `NOT` 用法。**每条均可在所引文件行号处核对。**

### 4.4 `NOT` 16 次归因（B-1 附）

| 用法 | 次数 | 位置 |
|---|---|---|
| 表达"不存在/未发生"（else 语义） | 8 | `quest:63,69,77,89,94,95,130`（7 次 `NOT EXISTS`），`battle:108`（`NOT EXISTS EnemyAlive`） |
| 表达"排除/不允许"（负向守卫） | 5 | `mud:48`（`NOT Carries`）、`mud:55`、`mud:84`（`NOT LockedFor`）、`dnd:83`（`NOT Stunned`）、`pokemon:183`（`NOT Defeated`） |
| 约束体里表达"非法行" | 3 | `mud:69,73,77`（`At/Known` 引用完整性：`NOT Room`、`NOT Room`、`NOT Item`） |

→ **15/16 是在补"没有 else / 没有存在量词"的坑**；仅 3 次属于"真不变量"（约束里）。三处不变量留着没问题，前 13 次是表面成本。

### 4.5 集合、默认值、聚合的表达调查（B-4）

| 需求 | 0.1 现状 | 证据 |
|---|---|---|
| 存在判断 | `EXISTS (SELECT …)` 可用，但**必须非相关**；示例 0 使用；实际示例靠 `NOT EXISTS 原子` 拼 | `analyzer.js:1159,1167`；`examples/quest` |
| 为空/不存在 | `NOT EXISTS 原子` 或 `NOT 辅助规则` | 16 次 `NOT` |
| 计数 | 规则内不能；只能 `VIEW`/查询 | `analyzer.js:146`；`card` 唯一 `COUNT(*)` |
| 求和/最值 | 仅查询/视图；规则内不能 | `eval.js:7`；示例 `SUM/MAX/MIN/PRODUCT` 0 次 |
| 筛选/集合成员 | 规则内靠多个原子 + 比较；`IN` 示例 0 次 | `examples` 用量 |
| 默认值（缺省分支） | 无 `COALESCE`/`CASE`；缺省靠"不满足条件时的另一条同名规则"或 `NOT` 辅助规则 | SPL-01/03/04/11 |
| 条件返回值 | 只能拆同名规则返回不同值 | SPL-01/03/04/11 |
| 规则内标量函数 | 只有 `RANDOM`；其余（含 `MAX/MIN`）报 `E_SEM_AGG_POSITION` 或 `E_EVAL_TYPE` | `eval.js:271-285`；试写 `hp-maxfn.chalk` |

### 4.6 判据校准（B-5）

- **S1（分支拆写）阈值**：实测 3 组 13 条，其中 `CheckTotal` 单逻辑 5 条；若把阈值上调为 "≥3 条同名分支规则" 就漏掉 `Damage`×2 / `NextTurn`×2——它们都是真实的 if/else。→ **维持 S1 = "≥2 条同名互补分支"**，但排除递归/多来源（`Reachable` 已在 B-3 排除）。
- **S3（补位辅助）**：`quest` 6 条规则中 4 条（`QuestNotStarted`/`PrereqMissing`/`RequirementMissing`/`RequirementAbsent`）是**为否定与缺省而设的辅助规则**，占该示例 67%；作为"辅助规则"判据的实证样本。
- **S2（反写兜底）**：16 次 `NOT` 中 13 次属 S2/S3；确认 S2 判据成立。
- **失败用例补充**：试写 `hp-clamp` 第一次把 `Hit(_, dmg)` 写在两条分支里、而 `REQUIRES` 只约束 `Hit(hit, dmg)` → 运行时报 `E_AMBIGUOUS_BINDING`（`new_hp` 多解）。说明"同名规则并集 + 未绑定变量"会把错误推迟到运行期，**且错误信息难以定位到分支**。→ 给 06/11 的注记：条件分支若引入，必须保留/加强"静态可查错"。

---

## 5. C：HP 与边界语义落点审计（HP）

### 5.1 落点清单（C-1）

扫描口径（脚本 `01-scan-boundary.js`）：`FILES_SCANNED=151`、`TOTAL_HITS=228`（宽口径：含所有 `*NonNegative`/`E_INVARIANT` 字样）；**HP 专项窄口径 `HP_OLD_STRICT`（`hp < 0` / `HpNonNegative` / `EnemyHpNonNegative`）= 49 处，其中 1 处是审计脚本自身正则 → 实际 48 处**。按层分布：

| 层 | 命中 | 关键落点（file:line） | 性质判定 |
|---|---|---|---|
| 示例规则 | 17 | `battle/system.chalk:60-61`（`HpNonNegative`）、`:123`（`new_hp = target_hp - damage`）；`card/system.chalk:50-51`、`:62`（`new_hp = enemy_hp - power`）；`dnd/system.chalk:136-137,140-141`；`pokemon/system.chalk:146-147`；`battle/README.md:9,35,90,116,121`；`examples/README.md:39,56,65` | **错误语义主体**：约束兜底 + 溢出伤害回滚被写成设计（`battle/README.md:121` 明说"击杀一击必须恰好 `damage == target_hp`，收尾夹具把 Slime 设为 33 HP 配 33 伤"） |
| 测试 / golden | 13 | `tests/examples/run.js:174,184,319,328`（断言 `E_INVARIANT` 与约束名）；`tests/run.js:537-538`；`tests/golden/expected/battle-rollback.json:59,156,158`、`battle-finish.json:59`、`card-duel.json:53`、`dnd-chain.json:119,125`、`pokemon-finish.json:65` | **错误语义已固化为期望输出**（回滚被断言为正确） |
| 文档 | 13 | 规范 `CHALK-SPEC-v0.1.md:141`（CON-01）、`:566`（§20.4 `hp < 0` 示例）、`:597,603`（`hurt(9999)` → `E_INVARIANT` 逐字输出）；`CHALK-TUTORIAL.md:5,540,542,548,732,767`；`CHALK-BOOK.md:879,882,2440`；`manual/index.html:1014,1786,1821` | 规范 §20.4 是**冻结逐字示例**，新语义只能走新规范版本；教程/书/手册已加校正注记但仍照旧教 |
| 演示脚本 | 2 | `scripts/demo-three-cases.js:299,302`（演示回滚分支）、`:494-506`（库存负数回滚） | 演示把回滚当"特性"展示 |
| 插件样本 | 3 | `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk:76-78,148` | 插件示例同步了旧语义 |
| 审计脚本自身 | 1 | `scripts/audit/01-scan-boundary.js:21`（正则字面量） | 不计 |

**同类数值边界（非 HP，但同一"约束=边界"模式）**：示例 20 条约束中，HP 相关 6（battle `HpNonNegative`、card ×1、dnd 2、pokemon 2 = `HpNonNegative`+`HpWithinMax`），其他数值 10（`buy-item` `NonNegativeGold/Quantity`、`card` `ManaNonNegative`、`dnd` `ApNonNegative/SlotsNonNegative/RoundsNonNegative/ApWithinCap`、`pokemon` `PpNonNegative`、`quest` `NonNegativeGold/NonNegativeInventory`），引用完整性 4（`mud` 3 + `quest` `SingleRequirementPerQuest`）。→ **旧语义不是 HP 一点，而是 16 条数值约束的普遍模式**；修复要覆盖 5 类对象，验证范围见 C-2。

### 5.2 五类边界对象可行性（C-2）

试写均在 `docs/0.2/data/trials/`，命令为 `node src/cli.js validate --system <x> --content <x.chalkc>`；执行/证明为 `execute`、`prove`。

| 对象 | 目标语义 | 0.1 能否表达 | E1 证据 | 代价 / 缺什么 |
|---|---|---|---|---|
| **HP（下限）** | `hp' = max(0, hp − dmg)` | **能**（拆 2 条同名规则） | `hp-clamp.chalk`：`valid: true`；`execute hit {"id":1,"hit":2}`（80−250）→ `committed`，`diff` 显示 `hp 80→0`，`revision=1`；无 `E_INVARIANT` | 2 条规则 + 互补比较 `hp>dmg` / `hp<=dmg`；不能写 `MAX(0,…)`（`hp-maxfn.chalk` → `E_SEM_AGG_POSITION`） |
| **MP / 法力** | `mp' = max(0, mp − cost)`，且前置 `mp >= cost` | **能**（前置守卫，0 条截断） | `examples/battle/system.chalk:46-58`（`CanUseSkill` 的 `actor_mp >= mp_cost` 在 :57） | 若允许"透支负数"则同 HP 需拆 2 条；"法力不足拒绝"与"扣到 0"是两种语义，当前示例选前者 |
| **护盾 / 耐久** | 先扣护盾、溢出再扣 HP | **繁琐**（2×2 分支 + 中间变量） | 无现成示例；按 CAP-15/16 机制推得需 4 条同名规则（盾≥伤 / 盾<伤 × 目标存活分支） | 缺"先吸收后溢出"的一等表达；缺标量 `MIN` |
| **库存 / 金币** | 购买后金币 ≥ 0；奖励为负是内容错误 | **能**（前置守卫 + 约束各司其职） | `buy-item/system.chalk:36-42`（`gold >= price * quantity` 前置）；`quest:104-109`（不变量拦截负值） | 前置守卫写法是**正面样例**：边界在 `REQUIRES`，不变量只拦内容异常（`quest` 的 `reward_qty=-1`） |
| **上限钳制** | `hp' = min(max_hp, hp + heal)` | **繁琐**（再 2 条同名规则） | `pokemon/system.chalk:150` 的 `HpWithinMax` 目前只是**回滚**约束，不是截断 | 与下限同构但单独一遍；无 `MIN/CLAMP` |

**结论（修正反馈的"做不到"）**：0.1 **可以**表达截断，但每条截断必须写成两条同名分支；且无法把 `MAX/MIN/CLAMP` 当标量函数调用。所以 G1 的真正缺口是**写法自然性**，不是表达能力。要让"通用边界能力"落地，07 号需在三条路里选：① 新增标量内置（`MAX/MIN/CLAMP`）——但 `MAX` 当前被识别为聚合，命名/语义冲突待解；② 保留"同名分支"为唯一写法，用标准库/规则模板包装；③ 引入条件表达式（与 06 合并解决）。

### 5.3 职责错配证据（C-3）

- **提交流水线把业务后果全压在约束上**：`runtime.js:437-445` 在提交前对草稿重派生 → `checkConstraints` → 任一违反 `throw E_INVARIANT` 并整事务回滚。约束装饰的是"数据不变量"，但示例把"伤害溢出"这种**正常业务状态转移**写成了 `HpNonNegative` 的违反。
- **规则为夹具让路**：`battle/README.md:121`："**溢出伤害不钳制到 0**：…因此'击杀一击'必须恰好 `damage == target_hp`（收尾夹具把 Slime 设为 33 HP 配 33 伤）"——数据被反向调去迁就语义错误。
- **测试把"回滚"当正确**：`tests/examples/run.js:174`（"溢出伤害触发 EnemyHpNonNegative 整体回滚（不截断）"）、`:319-328`（"再击溢出触发 HpNonNegative 回滚"）；`tests/golden/expected/battle-rollback.json` 把 `E_INVARIANT` 与 `constraint` 名作为期望。
- **正面对照**：`buy-item` 用 `REQUIRES` 的前置守卫拦"买不起"（`system.chalk:41`），`quest` / `buy-item` 的不变量只拦**内容包非法**（`reward_qty=-1`，见 `quest/README.md:81`）。说明 0.1 已有"边界→前置条件、不变量→真异常"的正确分工样本，HP 案例是可被改对的建模错误。

> 语义三分的正式方案（计算 / 状态转移 / 不变量）由 07 号交付；01 只确认落点与事实。

---

## 6. D：五游戏缺口矩阵初版（GAP）

> **标注**：本节的机制判定是**纸面 + 最小试写**（每游戏 1 个片段，已通过 CLI），完整可执行案例属 05 号；标 `待 05 验证`。

### 6.1 试写片段结果（E1，`docs/0.2/data/trials/`）

| 游戏 | 试写文件 | `validate` | 关键实测 | 撞到的墙 |
|---|---|---|---|---|
| 俄罗斯方块 | `tetris.chalk` / `.chalkc` | `valid: true`（rules=5/4, strata=2） | `prove FullRow [3]` → `true`；`execute drop` 连按 3 次：前 2 次成功（py 0→2），第 3 次 `kind: unavailable`、`failedGoal: CanDrop(id)` | 锁定 4 格需遍历写 → `tetris-lock-foreach.chalk` 的 `execute lock` → `E_AMBIGUOUS_BINDING`（`变量 dx 产生多组不同绑定`） |
| 中国象棋 | `xiangqi.chalk` / `.chalkc` | 首次 `E_SEM_SUBQUERY`（相关子查询被拒）；改为辅助规则 `BetweenPiece` 后 `valid: true` | `prove GeneralsFace [1,2]` → true；`HorseLegBlocked [3]` → true；`ElephantCrossesRiver [5]` → true | **相关子查询禁止**（`analyzer.js:1167`）；"中间有子"必须物化成辅助规则 |
| 国际象棋 | `chess.chalk` / `.chalkc` | `valid: true` | `execute castle_kingside {"side":"white"}` → `committed`；`diff` 同时改两子：King file 4→6、Rook 7→5 | 无（moved 标志由表列承担；"不被将军/不穿越攻击格"未试写，见 GAP-08） |
| 斗地主 | `doudizhu.chalk` / `.chalkc` | `valid: true` | `prove Pair [1,7]` true、`Triple [1,7]` true、`Pair [1,9]` true、`Pair [1,12]` false | 顺子/连对/飞机需计数+连续段：规则内无聚合（`analyzer.js:146`） |
| 炸金花 | `zhajinhua.chalk` / `.chalkc` | `valid: true` | `prove Flush [1]` true、`StraightInOrder [1]` true、`ThreeOfKind [2]` true、`Flush [2]` false | 任意排列的顺子需排序或 6 种排列（无排序原语） |

### 6.2 机制 × 能力缺口矩阵（D-1）

判定列 `可表达` / `繁琐` / `不可表达`；缺口类型取 `条件 / 边界 / 集合聚合 / 排序连续 / 批量写 / 随机 / 隐藏信息 / 历史状态 / 参数化 / 几何空间 / 其他`。

**俄罗斯方块（Tetris）**

| # | 机制 | 判定 | 缺口类型 | 依据 |
|---|---|---|---|---|
| T1 | 棋盘格与占用 | 可表达 | — | 试写 `Cell`；`prove` 正常 |
| T2 | 方块形状与旋转态 | 可表达（数据驱动） | — | `Shape(kind,rot,dx,dy)` 静态表；旋转表需自带数据 |
| T3 | 下落碰撞/触底 | **繁琐** | 条件 | 需 2 条同名 `BlockedBelow` + `NOT`；只测"下一格"，其他方向要再写 |
| T4 | 满行判定 | 可表达 | 集合聚合（全称） | 需 `Col/Row` 域表 + `EmptyInRow` 辅助 + `NOT`（试写成功） |
| T5 | 锁定方块（写 4 格） | **不可表达** | 批量写 | `E_AMBIGUOUS_BINDING`（`tetris-lock-foreach.chalk`） |
| T6 | 消行（删整行+下移） | **不可表达** | 批量写 | 同上（需对多行多列删改） |
| T7 | 计分与等级 | 繁琐 | 条件 | 多分支数值需同名规则拆写 + 无标量最值 |
| T8 | 随机出块 | 可表达（单次） | 随机 | `RANDOM(1,7)` 在 `WHERE` 可用；出块序列需每次命令各抽一次 |
| T9 | 新块无处放 → 结束 | 可表达 | 集合聚合（全称否定） | 需 `NOT EXISTS` 放置位（规则非相关子查询受限，需辅助规则） |

**中国象棋（Xiangqi）**

| # | 机制 | 判定 | 缺口类型 | 依据 |
|---|---|---|---|---|
| X1 | 棋盘/棋子位置 | 可表达 | — | 试写 `Piece(id,side,kind,file,rank)` |
| X2 | 马腿/象眼阻挡 | 可表达 | — | `HorseLegBlocked` 试写成功（`prove` true） |
| X3 | 炮架（隔一子吃） | 繁琐 | 条件 / 集合聚合 | "中间恰一子"需 O(n²) 否定组合或计数（规则内无聚合） |
| X4 | 象/士不过河、九宫限位 | 可表达 | 边界 | `ElephantCrossesRiver` 试写成功（比较 + 常量） |
| X5 | 走法生成（全部合法着） | 繁琐 | 参数化 / 批量 | 规则是关系不是函数；"给一个局面列所有着法"要每方向一条规则并返回关系，操作再逐条消费（缺 for-each） |
| X6 | 将军判定 | 繁琐 | 条件 / 集合聚合 | 需枚举对手所有可吃着法的反面，规则量随方向数线性增长 |
| X7 | 将死/困毙 | 繁琐偏不可表达 | 集合聚合（全称 over 应手） | "无任何合法应手能解将"需双重全称，现有写法爆炸 |
| X8 | 回合与胜负 | 可表达 | 历史状态 | `turn/side` 列 + 操作；历史局面（重复/长将）需另存表 |
| X9 | 将帅照面 | 可表达 | — | 试写 `GeneralsFace` `prove` true |

**国际象棋（Chess）**

| # | 机制 | 判定 | 缺口类型 | 依据 |
|---|---|---|---|---|
| C1 | 棋子和棋盘 | 可表达 | — | 试写 `Piece(id,side,kind,file,rank,moved)` |
| C2 | 王车易位（历史 + 空位） | 可表达 | 历史状态 | 试写 `CanCastleKingside` + `CastleKingside` 实跑成功（双格移动） |
| C3 | 易位禁穿攻击格 | 繁琐 | 集合聚合 | "攻击格"需反推对手所有走法；规则数多 |
| C4 | 吃过路兵 | 繁琐 | 历史状态 | 需存 `lastMove`（表列/表）；时机窗口靠比较 |
| C5 | 升变 | 可表达（需宿主给新 id） | 其他 | `del` 兵 + `add` 后/车/象/马（无自增 id，新行 id 需参数/宿主） |
| C6 | 将军/将死 | 繁琐 | 集合聚合 | 同 X6/X7 |
| C7 | 五十步/重复局面/和棋 | 繁琐 | 历史状态 | 需计数器列 + 局面历史表（每次命令 `add` 一行，可行） |
| C8 | 走法生成 | 繁琐 | 参数化 / 批量 | 同 X5 |

**斗地主（Dou Dizhu）**

| # | 机制 | 判定 | 缺口类型 | 依据 |
|---|---|---|---|---|
| D1 | 洗牌发牌 | **不可表达**（语言内） | 随机 / 批量写 | `RANDOM` 仅 `WHERE` 单抽（`eval.js:275-277`）；发 54 张需循环 | 
| D2 | 手牌存储 | 可表达 | — | `Hand(id,player,rank,suit)` |
| D3 | 隐藏手牌（对家不可见） | 可表达（数据）/ 无可见性概念 | 隐藏信息 | 表按玩家存行；语言无"谁可见"概念 → 由宿主视图过滤 |
| D4 | 牌型判定（对/三/顺/连对/飞机/炸弹） | **部分**：对子/三张可表达；顺子/连对/飞机需计数+连续段 | 集合聚合 / 排序连续 | `doudizhu.chalk` 证明 `Pair/Triple`；顺子需 5~12 个连续 rank 的计数 |
| D5 | 比牌/压过（同型比大小） | 繁琐 | 条件 / 排序连续 | 牌型判出后可比较，但每型一套规则 |
| D6 | 出牌（移除选中集合） | **不可表达** | 批量写 | 同 T5（多行 `del`） |
| D7 | 叫地主/抢地主/回合 | 可表达 | — | 阶段列 + 操作 |
| D8 | 计分（底分×倍数×炸弹翻倍） | 繁琐 | 条件 | 多分支算术，无标量条件表达式 |
| D9 | 出牌合法性（"必须压住上家"） | 繁琐 | 历史状态 / 条件 | 需存上家牌型与点数；比较规则按牌型分支 |

**炸金花（Zha Jin Hua）**

| # | 机制 | 判定 | 缺口类型 | 依据 |
|---|---|---|---|---|
| Z1 | 洗牌发牌（每人 3 张） | **不可表达**（语言内） | 随机 / 批量写 | 同 D1 |
| Z2 | 牌型判定（豹子/同花顺/金花/顺子/对子/散牌） | **部分**：同花/豹子/有序顺子可表达；任意排列顺子需排序 | 排序连续 / 条件 | `zhajinhua.chalk` 证明 `Flush`/`ThreeOfKind`/`StraightInOrder`；任意顺序需 6 排列或排序原语 |
| Z3 | 比牌（多级排序 + 平局规则） | 繁琐 | 排序连续 / 条件 | 6 级牌型 × 比点 × 比花色，规则分支多 |
| Z4 | 下注/跟注/加注/弃牌 | 可表达 | — | 筹码列 + 阶段列 + 操作 |
| Z5 | 底池与结算（含抽水/封顶） | 繁琐 | 条件 / 边界 | 算术可用；封顶（上限钳制）需 2 条同名分支（C 类 CAP-16） |
| Z6 | 看牌/暗牌（可见性） | 数据可表达，可见性无概念 | 隐藏信息 | 同 D3 |
| Z7 | 轮次/行动顺序与"只能跟到上限" | 繁琐 | 条件 / 集合聚合 | 需计数当前下注、比较上限（规则内无聚合） |

### 6.3 缺口类型汇总（D-2）

| 缺口类型 | 命中机制数（跨 5 游戏） | 涉及机制 |
|---|---|---|
| 批量写（for-each / 多行增删改） | 5 | T5、T6、D1（含写）、D6、Z1（含写） |
| 集合聚合 / 计数（含全称） | 9 | T4、T9、X3、X6、X7、C3、C6、D4、Z7 |
| 条件分支 / 默认值（写法繁琐） | 8 | T3、T7、X6、D5、D8、D9、Z3、Z5 |
| 排序 / 连续段 | 4 | D4、Z2、Z3、D5 |
| 随机（多次抽样/洗牌） | 2+ | D1、Z1（另 T8 单抽可行） |
| 隐藏信息（可见性） | 2 | D3、Z6 |
| 历史状态 | 4 | C2（已可表达）、C4、C7、X8 |
| 参数化规则输入 / 走法生成 | 3 | X5、C8、T3 的任意位移 |
| 边界截断 | 2 | Z5、T7（以及 §5 的 HP） |

> 归并去重后：**最前置的结构缺口是"批量写"、"聚合/计数"、"条件分支"三件**，它们横跨全部五类游戏；"排序/连续段、隐藏信息、随机多次"是第二层，主要影响扑克类。**这四类正好是 02/03 要处理的候选原语与标准库边界。**

### 6.4 纸面判定与试写差异（D-3）

1. **`CanPlace(id, px, py)` 写不出来**：计划中的"输入型谓词"在 0.1 的规则绑定模型下不可写（头变量必须由体内正原子/赋值绑定），只能改成"只检查当前坐标"或新增域表；→ 试写改为 `BlockedBelow(id)`（只测下一格）。
2. **相关子查询被拒**：象棋"中间有子"原本写 `NOT EXISTS (SELECT … WHERE file = f …)`，报 `E_SEM_SUBQUERY`（`analyzer.js:1167` 非相关限制）；改为辅助规则 `BetweenPiece(f, rr, br, pid)`（头变量全部由正原子绑定）后通过 → 这是"通用量化"的标准 0.1 代偿写法，代价是每条否定都要造一条辅助关系。
3. **`Piece` 原子元数写错**（4 参 vs 5 列）→ `E_SEM_ARITY`；说明位置绑定的易错性（ADR-0025 命名绑定可缓解，试写里未全用）。
4. **`REQUIRES` 多解**：`hp-clamp` 初版未绑定 `hit` → 运行期 `E_AMBIGUOUS_BINDING`；`tetris-lock-foreach` 的 `add Cell` 遍历 → 同样报错（设计如此：只取首解 + 引用变量须唯一）。
5. **判定为"可表达"的机制全部试写通过**（T1/T2/T4、X1/X2/X4/X9、C1/C2、D2/D7、Z4），暂未发现"纸面说可表达但一写就崩"的反例；"不可表达"结论均以报错码为证（E1）。

---

## 7. E：架构与旧 0.2 资产复核（MOD / AST）

### 7.1 模块判定（E-1，`src/` 20 文件全覆盖）

判定取值：`可直接支持` / `需扩展` / `根本缺陷` / `不应由语言负责` / `过度复杂` / `表面与内部边界不清`。**本节只给证据与问题，方案留给 08。**

| 模块（行数） | 判定 | 证据 | 对 0.2 的影响 |
|---|---|---|---|
| `core/lexer.js`（162） | 需扩展（小） | 关键字表 `lexer.js:5-14` 无 `IF/ELSE`；注释/字符串/枚举字面量已具备 | 若 IF/ELSE 进表层，需加关键字与 token |
| `core/parser.js`（1018） | 需扩展（结构） | `parseGoal`（`398-447`）只产出 原子/EXISTS/IN/比较 与 `parseGoalBlock`（`385-396`）的合取；`parseEffectsBlock`（`613-654`）只 `add/del/set` 无条件 | 条件分支/条件效果/块结构都要动语法层；这是"表面改造成本"的落点 |
| `core/ast.js`（60） | 需扩展 | 节点集固定（见 `ast.js:8-50`），无 If/Branch/Block 节点 | 新结构需新节点 |
| `core/canonical.js`（49） | 可直接支持 | 仅做规范化字符串与校验和 | 不受表层变化影响（但新节点需可序列化，供存档/幂等指纹） |
| `core/diagnostics.js`（60） | 可直接支持 | 统一 `ChalkError`（阶段/位置） | 新错误码沿用 |
| `core/loader.js`（49） | 可直接支持 | 只做模块装载→模板展开→分析 | 无需改 |
| `sema/modules.js`（138） | 可直接支持 | 模块图、import/export（`modules.js:1-18`） | 0.2 仍可复用；无命名空间隔离（LIM-05） |
| `sema/template.js`（485） | 过度复杂?（待 08 复核） | 模板限制常量（深度 16/体 200/生成 2000）；**7 套示例 0 使用**，仅测试用（`TEMPLATE` 43） | 是否裁剪/保留：列为 08 问题 Q9；若 IF/ELSE 可用"模板/语法糖"实现，模板子系统是候选载体 |
| `sema/analyzer.js`（1556） | 需扩展（核心假设受影响） | 绑定固定点 `291-374`；赋值分类 `308-327`；否定安全 `273,336`；分层 `425`；聚合位置 `146`；子查询非相关 `1159-1167`；递归算术限制 `885` | **最贵的一层**：任何"条件/块/函数式输入"都改变"绑定 = 正原子 + 赋值"的假设；需 08 评估是扩展还是新分析器 |
| `interp/eval.js`（1038） | 需扩展 | 合取求解 `solveGoals`（`441-558`）；规则不动点 `runRuleFixpoint`（`575-620`）；聚合仅查询（`7`）；标量仅 `RANDOM`（`271-285`） | 条件表达式/标量函数/规则内聚合都会触碰求值语义与预算（`evalLimit`） |
| `interp/prove.js`（357） | 需扩展 | 证明树按规则/原子展开（同类 `prove` 子句） | 新结构必须可解释/可证明，否则 `prove` 与调试能力断裂 |
| `runtime/runtime.js`（649） | 需扩展 | 流水线 `397-489`：派生→`REQUIRES`→`WHERE`→草稿 `EFFECTS`→键唯一→重派生+约束（`437-445`）→提交；多解守卫 `284`；`RANDOM` 位置 `409-418` | "中间值/截断/不变量"三分若要落地，提交前需要新阶段；for-each 要动 `solutions[0]` 语义与 diff/幂等 |
| `runtime/diff.js`（103） | 可直接支持 | 表级 diff 生成 | for-each 若放开，只需 diff 支持多行（已按表 diff） |
| `runtime/rng.js`（47） | **不应由语言负责（超出单抽）** | mulberry32 单步、闭区间（`rng.js:17-40`），`draws` 记录可重放 | 洗牌/多次抽样宜走宿主或标准库（调用多次命令/操作），不宜进核心 |
| `persist/save.js`（323） | 可直接支持 | 存档字段与校验和（`save.js:35-95`）；`languageVersion` 严格比对（`save.js:79`） | 0.2 新语义若换 `languageVersion`，0.1 存档兼容需 11 号决策（见 E-3 Q10） |
| `persist/migrate.js`（334） | 可直接支持 | 6 类迁移 op（`migrate.js:150+`） | 不受影响 |
| `persist/replay.js`（348） | 可直接支持 | 影子表重放（`replay.js:240-290`） | 新语义只要进 `diff` 与 `rngDraws`，重放即成立 |
| `host/api.js`（1714） | 可直接支持 | 21 方法（`api.js:22-35`）；信封/分页/幂等/`expectedRevision` | 表层变更不直接动 API；若新增"批量写命令"需确认 `diff` 结构与幂等指纹 |
| `mcp/server.js`（1455） | 可直接支持 | 只读工具 + 4 个写工具（`server.js:208`），写走 elicitation/nonce/HMAC | 与语言表层解耦 |
| `cli.js`（454） | 可直接支持 | 全部经 Host API；`validate/execute/prove` 已可用于试写 | 无需改 |

**没有模块被判"根本缺陷"**。两点值得 08 注意：
- `analyzer.js` + `eval.js` 合计 2594 行，是"表面每加一个结构"的**真正成本中心**（不是词法/语法）。
- `template.js`（485 行）与示例 0 使用形成"投入-使用"反差，若 0.2 采用"语法糖/标准库"路线，它可能成为负担或杠杆，需决策。

### 7.2 旧 0.2 资产处置复核（E-2，11 项逐项）

| 编号 | 资产 | 复核结论 | 理由（与证据） |
|---|---|---|---|
| AST-01 | ADR-0021 规则五元组/kind/策略 | **维持暂停** | 无证据显示它解决"条件/边界/五游戏"；保留为 08 的架构对照（其 `Rule` 元组是 0.1 规则列表的另一种编码） |
| AST-02 | ADR-0022 Page/Rulebase 三层 | **维持暂停** | 同 AST-01；"规则页"概念在 0.1 `RULE` 无对应，强行引入会增加概念数（违背提示词3 第 1 条） |
| AST-03 | ADR-0024 模式库+静态检查器交付 | **维持作废（结论）** | "0.2 不新增语言语法"已被反馈否定（§8 PROP-02）；但**静态检查器部件**（SD-01…12、`prototypes/rule-model/check*`）可作 03/08 的"静态可查错"复用件，降级为工具层 |
| AST-04 | 16-RULE-DATA-MODEL | **维持暂停** | 仅作 08 的输入；其中"Definition→Instance→Result"概念若被重新需要，走 11 决策（E-4） |
| AST-05 | 17-RULE-STATIC-DISAMBIGUATION | **维持暂停** | SD 清单可复用为"新增语法的静态检查"模板；本身不构成本阶段交付 |
| AST-06 | `prototypes/rule-model/**`（L2/组合求值/来源解释/映射） | **维持暂停** | 可复用件：`INTERPRETER-MAPPING.md` 的"静态/求值期分工"、`EXPLAINABILITY.md` 的来源解释结构 → 03/08 参考；不进核心 |
| AST-07 | 三套模式库（属性/技能/状态） | **维持暂停** | `skill` 的 `E_INVARIANT` mutex 用法与 HP 回滚是**不同问题**，不要混；若 0.2 建标准库层，属性/技能/状态是候选库样例外加（"第六个样本"） |
| AST-08 | `comparison/`（属性修饰切片对照与用户执行包） | **维持作废** | 目标过窄（EXP-0002），已停止招募/执行；归档件 `run.js` 复跑 33/33 仅作历史证据 |
| AST-09 | `composition-bench` | **保留** | 0.1 历史证据，仍在 `run-all`（套件 4，12/12）；不作 0.2 度量 |
| AST-10 | ADR-0025 命名绑定 | **保留并强化** | 已实现（`tests/named-binding` 5/5），使 `T(col: v)` 可读；90 处示例原子使用 → 06 应把它作为"表面减负先例"（先例证明：小表面改动不改引擎） |
| AST-11 | 0.1 冻结基线（spec/契约/测试/示例/src） | **保留不动** | 本轮 `run-all` 20/20、链接 0 断链、扫描 0 命中 |

### 7.3 给 08 的问题清单（E-3，≥8 条）

1. **IF/ELSE 的实现层级**：若作为语法糖 desugar 到"同名多规则 + 互补比较"，需要哪层改？若新增 AST 节点，`parser/ast/analyzer/eval/prove` 各要改多少？两条路的成本与语义风险对比？
2. **条件与分层求值**：引入规则内析取/条件会不会破坏分层与否定安全（`E_SEM_UNSTRATIFIED` `analyzer.js:425`、`E_SEM_UNSAFE_NEGATION` `273,336`）？如何保持"与书写顺序无关"（`analyzer.js:291-327`）？
3. **边界能力形态**：`MAX/MIN/CLAMP` 作为标量内置会与 `AGG_FUNCS` 的 `MAX` 命名冲突（`eval.js:7,271-285`）；是改名（如 `cap/min2`）、引入"聚合上下文敏感"、还是走标准库同名规则对？三条路对解释器与类型检查的改动各是多少？
4. **规则参数化**：`CanPlace(id, px, py)` 这类"带输入参数的谓词"在本模型下写不出（头变量须由正原子/赋值绑定）。08 是否要求支持"函数式规则"，还是用域表/状态列规避？若支持，如何保证可证明与分层？
5. **批量写（for-each）**：`E_AMBIGUOUS_BINDING`（`runtime.js:284`）是安全阀；若放开"每解执行一次效果"，`diff`/幂等/回滚/`EFFECTS` 蓄意歧义如何界定？是否只允许"集合删除/批量赋值"两种受限形态？
6. **聚合位置**：规则内聚合被 `E_SEM_AGG_POSITION`（`analyzer.js:146`）禁止；五游戏（T4/X7/D4/Z7）都撞到。放宽到规则头还是新增"聚合关系"？与递归/否定如何交互？
7. **随机契约**：`RANDOM` 仅 `WHERE` 且单抽，`draws` 逐次入档（`runtime.js:409-418`、`rng.js:17-40`）；洗牌需多次抽样——是否把"随机序列/洗牌"放标准库（操作内多次 `RANDOM`？当前 `EFFECTS` 里 `ctx.rng=null`）还是宿主？
8. **隐藏信息/可见性**：0.1 无"某个角色可见哪些行"的语义；是语言职责，还是 Host 查询/输出过滤职责？若属宿主，接口边界是 `query.run`/`table.read` 加参数还是新方法？
9. **静态层与模板层是否过度**：`analyzer.js` 1556 行 / `template.js` 485 行（示例 0 使用）；0.2 是否裁剪模板子系统、是否重构分析器，还是"只增不改"？
10. **版本与兼容**：0.2 新语义以新规范版本 + 新 `languageVersion` 承载；0.1 存档 `languageVersion` 严格比对（`save.js:79`），是否要迁移/并存策略？与 ADR-0023 如何对齐？

### 7.4 给 11 的冲突/翻案项（E-4）

- **E-4a**：`TYPE` 只有类型名、无结构值（LIM-03）；旧 0.2 的 `Definition→Instance→Result` 是否值得以另一种形式重提（例如"规则参数对象"）？若 0.2 确定做"函数式规则"，`TYPE` 会重新相关 → 交 11。
- **E-4b**：隐藏信息放宿主 vs 放语言 → DEC-07 的细化项。
- **E-4c**：`template.js` 保留/裁剪 → 影响 04 的分层设计（"语法糖"是否走模板）。
- **E-4d**：`comparison` 是否永久作废（现结论：是）——若 05 需要真实用户对照，是否复用其 harness（hf 代码在归档中仍可跑）→ 11 确认。

---

## 8. F：反馈命题核对与反驳（PROP）

### 8.1 命题核对表（F-1）

| 编号 | 命题（原文位置） | 判定 | 证据（本报告） |
|---|---|---|---|
| PROP-01 | HP 不能为负的"约束回滚"判定不合理；被打到负血应强制归零（提示词2:1,25-70） | **成立** | §5.1 48 处落点；§5.2 `hp-clamp` 实测；§5.3 职责错配 |
| PROP-02 | 正常语言一个 IF 能解决的事，现在要写这么多，实用性不够（提示词2:1,12,96-121） | **成立** | §4.1–4.3：`CheckTotal`×5、`Damage`×3/×2、`NextTurn`×2；`NOT` 15/16 用于补分支/否定 |
| PROP-03 | 语言要能描述俄罗斯方块、象棋、国际象棋、斗地主、炸金花（提示词2:12,135-191） | **部分成立**（"描述不了"过强） | §6：5 片段全 `valid`、9 条规则 `prove` 为真；缺口是结构性的（批量写/聚合/排序/随机） |
| PROP-04 | HP 非负约束仍有价值，但应拦截真正非法状态而非代替伤害处理（提示词2:68） | **成立** | §5.3：约束只留"内容异常/重复键"类；`buy-item`/`quest` 已是正面样本 |
| PROP-05 | 示意语法 `IF EXISTS FlatSum … ELSE …` 只是方向、不是照搬（提示词2:121） | **成立**（原文自述，约束 06 方案自由度） | 提示词2:121 |
| PROP-06 | 五游戏考验维度：空间/离散时间/碰撞、合法移动、历史状态、多人回合/隐藏信息/随机（提示词2:186-190） | **成立**（作为分析框架） | §6 机制表覆盖这 6 维度，且各维度都落到具体规则 |
| PROP-07 | 研发重点偏移：把时间花在 Rule 五元组/组合/来源解释上，IF/ELSE 仍要两条规则（提示词2:207-231） | **成立** | §4 统计 + 旧资产 11 项复核（§7.2）；`16/17`、模式库均未改善示例的拆写率 |
| PROP-08 | 核心最小化 7 条（提示词3:18-27）；"最小化的是必须掌握的概念数，不是行数"（提示词3:27） | **成立**（作为硬约束） | 与 §4.6 判据一致；但"概念数"需可度量 → 交 03 |
| PROP-09 | 三层结构：核心 / 通用构件·标准库 / 具体游戏规则（提示词3:29-64,224-365） | **待验证**（作为假设） | 0.1 现状只有两层（核心 + 具体规则）：`examples/` 无标准库层；0.2 是否成立由 02/03 论证 |
| PROP-10 | 不为游戏加专用关键字（`BOMB/CASTLING/CLEAR_LINE/HP_CLAMP/RAISE`）（提示词3:6,81） | **成立**且与现状一致 | `scan-no-game-terms.js` files=25 hits=0；src 无游戏词 |
| PROP-11 | 不是把 CHALK 变成通用脚本语言/游戏编辑器（提示词2:253） | **成立** | 与 GOALS §5.2 一致 |
| PROP-12 | 不要重复 P-1…P-7，已完成 0.2 工作需核实后决定保留（提示词2 §九/§十，原文见提示词2:207 上下文） | **成立** | §7.2 的 11 项逐项复核 = 核实 |
| PROP-13 | 不接受用文档/理论论证宣称完成（提示词2 §十二） | **成立** | 本次审计 6 处结论均由 E1 命令复跑支撑（§2） |

### 8.2 反驳与替代方案（F-2，≥3 条）

| 编号 | 被反驳的说法 | 为什么不完全对 | 替代方案（建议） |
|---|---|---|---|
| **R-01** | "现有语言**表达不了**五类游戏 / 缺游戏能力"（提示词2:12 的字面读法） | 5/5 最小片段都可写、可 `validate`、关键规则可 `prove`（§6.1）；真正卡住的是**四类结构**：批量写、规则内聚合、排序/连续段、多次随机。把它们说成"表达不了游戏"会误导为"要重做语言" | 把 0.2 目标改写为"**补结构、提自然度**"：先解决 for-each 写、聚合分类、条件分支、边界截断；五游戏按"离散规则可执行"验收 |
| **R-02** | "那就把 IF/ELSE、MAX/MIN、MAP、COUNT 都做成核心原语/语法" | 与提示词3 第 6 条（"必须证明现有原语无法合理表达"）冲突；且实测 HP 截断用 2 条同名规则即可表达（`hp-clamp`），只是啰嗦；`MAX` 进核心还会与聚合 `MAX` 命名冲突（`eval.js:7` vs `analyzer.js:146`） | **先糖后核**：先做语法糖/标准库原型（第 5 阶段最小原型）与新旧对照（09）；只有"删除测试 + 表达成本 + 新游戏接入测试"三条都过才升为原语；与 GOALS DEC-02 一致 |
| **R-03** | "五类游戏 + RPG 都要能完整跑"→ 容易演变成 5 套专用引擎 | 提示词3:3,210-214 明确游戏类型不应决定核心；若每个游戏都要加新语法，说明抽象失败 | 以"**新游戏接入测试**"（提示词3 制度）为主线指标：先五游戏做样本，再挑一个**未参与设计**的游戏（如围棋/五子棋/21 点）验证"零改核心"；额外交付 `05` 的接入记录 |
| **R-04** | "只要在语言里加 `MAX/CLAMP`，HP 问题就解决了" | 根因不是缺 `MAX`，而是"约束=不变量"被当作业务边界（§5.3），以及缺"计算→截断→不变量"的三分层；只加 `MAX` 仍会有人写 `HpNonNegative` 然后靠回滚 | 07 号先定"三段式"语义与新规范草案（含中间值 vs 提交值），再决定 `MAX/CLAMP` 形态；示例/文档/golden 同步迁移到新规范版本 |
| **R-05** | "旧文档/教程标个注记就行，示例不改" | `spec §20.4` 的 `hurt(9999) => error:E_INVARIANT` 是**冻结逐字示例**（`spec:597,603`），教程 §10–§13 教的就是该写法（`tutorial:540-562`）；只加注记会让 0.2 与 0.1 在同一仓库给出相冲突的"正确写法" | 按 DEC-04：0.1 基线保留可复跑；0.2 用新规范版本 + 修正版示例/用例对照（不静默改历史），并在教程/书明确版本标注（当前注记是第一步，不是终点） |

### 8.3 需负责人澄清项（F-3）

1. **"五类游戏可执行"的验收深度**：是"每游戏 1 个可跑最小核心 + 失败分支"（GOALS §7.2 现在口径），还是"完整对局可跑"（会牵出渲染/AI/网络）？——默认按 GOALS §5.2 离散规则；请确认。
2. **"新游戏接入测试"选哪个游戏**：需要一个"未参与设计"的样本；建议五子棋或 21 点（规则小、不需要隐藏信息）或围棋（提子需计数，能压测聚合）。请指定。
3. **R-02 的"先糖后核"是否接受**：即 0.2 前半段允许 IF/ELSE 以语法糖/标准库原型存在，不立刻承诺进核心；若不接受，请直接指定哪些必须进核心（对应 DEC-02）。
4. **`TYPE`/结构值是否重启**：旧 0.2 的 Definition/Instance 已被暂停，但"函数式规则"若被采纳，`TYPE` 可能重新需要 —— 是否允许 08 号同时评估"轻量参数对象"？

---

## 9. 方向校正结论

### 9.1 对 GOALS 的确认与一处措辞修正

- **确认**：GOALS §0 的三条主线（先语言表面→五游戏验证→元语言结构）与 G1–G4 **成立**，本轮审计无推翻项。
- **修正（建议改写 §0 第 2 条措辞）**：不是"用五类游戏验证通用性（含跨类型表达）"这一笼统说法，而是：
  > 用五类游戏验证通用性；**前置条件**是先处理四类结构缺口（批量写 / 规则内聚合 / 排序连续段 / 多次随机）与两类表面问题（条件分支、边界截断），否则 05 会在 T5/T6/D4/D6/Z2 处卡住（§6）。
- **新增一条审计事实供 GOALS 引用**：示例语料只用了 0.1 的一小部分（16 个构造零使用，§3.2）——0.1 的"能表达"只在 RPG 子集上被示例证明过；五游戏验证时**不得把"规范里有"当作"示例证明过"**。

### 9.2 优先级建议（给 10 号）

| 顺序 | 动作 | 依据 | 进入哪个交付 |
|---|---|---|---|
| 1 | 语义三分（计算/截断/不变量）+ 通用边界 | §5.2–5.3；试写 `hp-clamp`/`hp-maxfn` | 07 |
| 2 | 条件表达模型（≥3 方案）+ 是否糖/核之争 | §4；SPL-01…11 | 06 |
| 3 | **四类结构缺口的取舍**：for-each 写、聚合位置、排序连续段、随机序列 | §6.2–6.3（GAP 汇总） | 03/04 先做删除测试与边界论证 |
| 4 | 五游戏最小可执行案例（含新游戏接入） | 05（依赖 1–3 的结论） | 05 |
| 5 | 表达成本对照 + 路线图 + 决策 | §4.1/§6 基线数字 | 09/10/11 |

> 若不做第 3 步直接做 05：预估 5 个游戏中 4 个会在"批量写/聚合"上返工（T5/T6/D4/D6/Z2/D4 的报错已复现）。

### 9.3 对 DEC-01…09 的输入（只给证据与倾向，最终由 11 号收口）

| 决策 | 审计输入 |
|---|---|
| DEC-01（新增规范版本承载 0.2 语法） | **支持**：`spec §20.4` 是冻结逐字示例（`spec:566,597,603`），且 golden 把回滚当期望（§5.1）；不新版本无法自洽 |
| DEC-02（IF/ELSE 定位） | **倾向"先糖后核"**：HP 截断 2 规则已表达（E1）；`MAX` 与聚合冲突；见 R-02 |
| DEC-03（边界能力形态） | **支持通用边界能力**；形态三选一留 07（§5.2 末）；不许 HP 特例（PROP-10） |
| DEC-04（0.1 基线保留 + 0.2 新用例） | **支持**：R-05；0.1 基线 20/20 可复跑（§2.1） |
| DEC-05（三层结构作为假设） | **待验证**：现状两层（§8 PROP-09）；02 需给出"标准库层"的具体候选（建议从 §6.3 的通用构件聚类起步：网格/棋盘/牌堆/回合/结算/随机） |
| DEC-06（只做离散规则） | **支持**：随机/隐藏信息/实时均落宿主或待研究（§6.3、§7.1 `rng` 判定） |
| DEC-07（随机与隐藏信息） | **随机**：`RANDOM` 单抽可重放（E1），洗牌归标准库/宿主；**隐藏信息**：0.1 无可见性概念（E2），倾向宿主过滤，但需 02 先归纳"隐藏手牌"的语义边界 |
| DEC-08（旧资产处置） | **维持清理台账首轮结论**（§7.2）：11 项逐项复核无翻案；仅把 ADR-0024 的静态检查器部件降级为"可复用工具" |
| DEC-09（先审后设） | **支持**；并建议阶段一后先插一个"四类结构缺口"小决策（§9.2 第 3 步），再进 05 |

---

## 10. 未决问题与移交清单

| 移交 | 内容（编号） |
|---|---|
| → 02 共通结构 | GAP-01…（§6.2 全部机制表，按"缺口类型"聚类：批量写/聚合/分支/排序/随机/隐藏信息/历史/参数化）；需要复核的三层结构假设（PROP-09）；"隐藏手牌/暗牌"的语义边界（F-3 #1） |
| → 03 核心原语 | A 的候选全集（CAP-01…28）；D-2 的 9 类缺口；删除测试的两个难点：for-each 写（CAP-20）、规则内聚合（CAP-08）；"概念数"可度量口径（PROP-08）；`template.js` 是否过度（E-3 Q9） |
| → 05 五游戏 | §6.1 的 5 个试写片段（可直接扩成案例）；§6.2 每游戏的缺口清单；D-3 的差异记录（相关子查询需辅助规则、多解绑定报错）；新游戏接入样本待定（F-3 #2） |
| → 06 IF/ELSE 模型 | SPL-01…13（§4.3）；B-1 基线数字（41 规则/4 同名组/16 `NOT`）；B-5 的 `E_AMBIGUOUS_BINDING` 失败用例；R-02（糖/核之争）；PROP-02/05 |
| → 07 边界语义 | C-1 的 48 处落点（§5.1）；C-2 五对象表；E1 试写 `hp-clamp`/`hp-maxfn`；C-3 职责错配（`runtime.js:437-445`、`battle/README.md:121`）；R-04（`MAX` 与聚合冲突） |
| → 08 架构影响 | §7.1 的 20 模块判定；E-3 的 10 问（Q1…Q10）；E-4 的 4 个翻案项 |
| → 09 表达成本 | B-1/B-2 的旧基线（41 RULE、拆写 13 条、`NOT` 15/16 补坑）；D 的五游戏试写行数；评价指标见 GOALS §7.3 |
| → 10 路线图 | §9.2 优先级（07 → 06 → 结构缺口取舍 → 05 → 09/10/11）；阶段一后插入的小决策 |
| → 11 决策清单 | §9.3 对 DEC-01…09 的输入；E-4 的 4 项；F-3 的 4 个澄清项；PROP 表 |
| 未决（本报告标 `待核实`） | ① "隐藏信息"是否应进语言（需 02 先界定）；② `E_AMBIGUOUS_BINDING` 是否应更早/更明确地静态化（需 08/06）；③ 模板子系统的去留（需 08 Q9） |

---

## 11. 审计自检（对照 01-AUDIT-PLAN §7 DoD）

- [x] 报告含 §1–§10 对应 10 节骨架（§1 摘要 → §10 移交；§11 为自检）
- [x] 基线快照记录：HEAD `1935803`、`run-all` 20/20（128671ms）、链接 129/540/0、扫描 25/0
- [x] A：能力矩阵 CAP-01…28 覆盖规范 22 章可执行条款；有零使用能力表；证据 E1/E2
- [x] B：全量统计（① 脚本可复跑）；同名组 100% 判定（3 拆写 + 1 递归）；拆写案例 13 例（≥8）；`NOT` 16 次全归因；判据校准记录（§4.6）
- [x] C：窄口径 48 处 + 宽口径 228 处（含脚本自身）；逐层判定；五类对象表（每项 E1 或 E2）；与清理台账 §4 对账（无遗漏：battle/card/dnd/pokemon/quest/buy-item、tests/golden、spec §20.4、tutorial/book/manual、plugin、demo；另发现 `prototypes` 的 `E_INVARIANT` 另有用途，已区分）
- [x] D：5 游戏 × 6–9 机制；缺口类型计数；每游戏 ≥1 段真实语法试写（5/5 `valid`）；全部标"待 05 验证"；无未标注的虚构关键字（试写中未使用任何 `IF/BOMB/...`）
- [x] E：20 文件全覆盖；11 项旧资产逐项结论；给 08 的 10 问（≥8）；**未把方案写进 01**
- [x] F：命题 13 条（≥10）且引原文行号；反驳 5 条（≥3）带替代方案；澄清 4 项
- [x] 全部结论带状态标注；`待研究/待核实` 未被写成既定事实
- [x] 0.1 冻结面未改：本轮审计新增仅 `docs/0.2/**` 与 `scripts/audit/**`；`src` 三文件与 `examples/dnd` 的未提交改动来自此前 ADR-0025（命名绑定，已批准），审计期间未触碰；`docs/spec/`、`tests/`、`examples/` 无本轮改动
- [x] `run-all --with-verify` 20/20；`check-doc-links` 0 断链；`scan-no-game-terms` 0 命中（写作后复跑，见 §12）
- [x] 报告与索引已同步（`docs/README.md`、`docs/CHALK-0.2-GOALS.md` §8）

---

## 12. 复跑记录与文档变更

**复跑命令（任何人可核对）**

```bash
node scripts/audit/01-scan-examples.js      # B-1（输出同 docs/0.2/data/01-scan-examples.txt）
node scripts/audit/01-scan-boundary.js      # C-1（输出同 docs/0.2/data/01-scan-boundary.txt）
node scripts/audit/01-scan-capability-usage.js  # A-用量（同 01-scan-usage.txt）
node src/cli.js validate --system docs/0.2/data/trials/hp-clamp.chalk --content docs/0.2/data/trials/hp-clamp.chalkc
node src/cli.js execute --system docs/0.2/data/trials/hp-clamp.chalk --content docs/0.2/data/trials/hp-clamp.chalkc --command hit --args '{"id":1,"hit":2}' --json
node src/cli.js validate --system docs/0.2/data/trials/tetris.chalk --content docs/0.2/data/trials/tetris.chalkc
node src/cli.js execute --system docs/0.2/data/trials/tetris-lock-foreach.chalk --content docs/0.2/data/trials/tetris.chalkc --command lock --args '{"id":1}' --json
node src/cli.js validate --system docs/0.2/data/trials/xiangqi.chalk --content docs/0.2/data/trials/xiangqi.chalkc
node src/cli.js prove --system docs/0.2/data/trials/xiangqi.chalk --content docs/0.2/data/trials/xiangqi.chalkc --relation GeneralsFace --tuple '[1,2]' --json
node src/cli.js validate --system docs/0.2/data/trials/chess.chalk --content docs/0.2/data/trials/chess.chalkc
node src/cli.js validate --system docs/0.2/data/trials/doudizhu.chalk --content docs/0.2/data/trials/doudizhu.chalkc
node src/cli.js validate --system docs/0.2/data/trials/zhajinhua.chalk --content docs/0.2/data/trials/zhajinhua.chalkc
```

**产物清单**：`docs/0.2/01-AUDIT-PLAN.md`（方案）、`docs/0.2/01-DIRECTION-CORRECTION.md`（本报告）、`docs/0.2/data/01-scan-examples.txt`、`01-scan-boundary.txt`、`01-scan-usage.txt`、`docs/0.2/data/trials/*`（8 组 16 文件 + 执行中间存档 4 个）、`scripts/audit/01-scan-*.js`（3 个）。

**文档变更**：`docs/README.md` §1 状态速查、`docs/CHALK-0.2-GOALS.md` §8 进度行在报告落盘后同步（见下）。

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-30 | 初版 | 按 01-AUDIT-PLAN 执行完成；A–F 六单元全部产出；DoD 自检见 §11 |
