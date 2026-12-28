# 《重新思考游戏开发》技术纪录片 · 项目研究报告

> 调研对象：CHALK（`E:/秘契资料/研究课题/[引擎]DRPG`）
> 调研日期：2026-12-27
> 用途：20 分钟技术教学纪录片《重新思考游戏开发：一种面向游戏规则的声明式语言》的事实底稿。
> 原则：本文所有结论均来自实际源码、实跑命令或仓库内规范/测试；与「经典编译型语言」不同的设计（例如无编译器）如实标注，不套用传统编译器叙事。

---

## 1. 项目一句话

CHALK 是一门面向**游戏规则/玩法**的声明式领域语言：同一门语言描述**静态表、存档表、操作指令、声明式规则、类 SQL 查询与受限元编程**，由**解释器直接装载并解释执行**（不设编译器、不生成 IR/字节码），并通过统一 Host API 支撑 **CLI / Workbench / MCP Server** 三个客户端。

四个交付物（README「四个交付物」）：

1. **CHALK 语言**：正式规范（v0.1 冻结，164 条款）、示例与一致性测试。
2. **解释器与运行时**：静态检查、规则/查询求值、操作事务、存档/迁移/重放、证明与影响分析。
3. **CHALK Workbench**：类 Navicat 的可视化工作台（对象树、表数据、查询、命令 dry-run/确认执行、diff、证明/解释/影响、存档管理）。
4. **CHALK MCP Server**：面向 AI 代理的 MCP 接口；默认只读（9 工具），`--enable-write` 追加 4 个写工具，逐次 elicitation 确认 + 审计。

---

## 2. 仓库结构与规模（2026-12-27 实测）

| 路径 | 内容 | 规模 |
|---|---|---|
| `src/core/` | `lexer.js`(162) `parser.js`(989) `ast.js`(60) `loader.js`(49) `canonical.js`(49) `diagnostics.js`(60) | 词法/语法/AST/装载/规范化/诊断 |
| `src/sema/` | `analyzer.js`(1534) `modules.js`(138) `template.js`(482) | 语义检查、模块 DAG、模板展开与卫生改名 |
| `src/interp/` | `eval.js`(1038) `prove.js`(331) | 表达式/规则/查询/视图求值；证明树 |
| `src/runtime/` | `runtime.js`(649) `rng.js`(47) `diff.js`(103) | 事务、确定性随机、状态差异 |
| `src/persist/` | `save.js`(323) `migrate.js`(334) `replay.js`(348) | 存档校验和、迁移链、影子表重放 |
| `src/host/api.js` | Host API v1，21 个方法 | 1714 |
| `src/mcp/server.js` | MCP 2026-07-28 无状态 stdio；9 只读 + 4 写工具 | 1455 |
| `src/cli.js` | 唯一依赖 `src/host/api.js` | 454 |
| `workbench/` | `server.js` + `public/{index.html,app.js,styles.css}` | 4 文件 3063 行 |
| `examples/` | 7 套规则系统：`buy-item` `battle` `quest` `card` `mud` `pokemon` `dnd` | 各含 `system.chalk` + `*.chalkc` |
| `docs/` | 企划书、规范 v0.1、研究稿、ADR 19 篇、阶段报告、手册、截图 | 115+ 文件 |

- `src/` 共 **20 个 JS 文件、10,339 行**（物理行数，含注释与空行；README 记 10,193 行为较早一次统计）。
- 词法关键字 **48 个**（`src/core/lexer.js` `KEYWORDS`），源码中出现的错误码 **94 个**（`E_*` 字面量去重）。
- 静态扫描 `node scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`：`src/` 中没有任何游戏专用词。

---

## 3. 语言：语法与语义

### 3.1 值类型（规范 §4；语言之书第 3 章）

五种：`Int`（JS 安全整数，越界报错）、`Float`（IEEE-754 binary64）、`String`、`Bool`、用户 `ENUM`（`@value`）。**没有 `NULL`**、没有对象/数组/时间类型；只有数值能比大小，字符串/布尔只能判等；整数溢出与除零是硬错误。

### 3.2 两种表与内容包（§5；第 1、4 章）

```chalk
TABLE Item { id Int PRIMARY KEY  name String  price Int }        # 静态表：内容包装载，运行期只读，不进存档
SAVE TABLE Player { id Int PRIMARY KEY  gold Int }              # 存档表：可被操作改写，进存档
```

内容包 `.chalkc` 只有 `CONTENT PACK "name" VERSION n;` 与 `表名: (行), (行);`，解析器与 `.chalk` 分开（`parseSystem` / `parseContent` / `parseQuery`，`src/core/parser.js:965-989`）。规则与数据分居两文件：换内容不动规则，改规则不碰内容。

### 3.3 规则 `RULE`（§6；第 5 章）

- 一阶 Horn 规则（Datalog 风格）：`RULE Head(args) { 目标… }`，体可为表原子、规则/视图原子、比较、赋值 `x = 表达式`、否定 `NOT`、`EXISTS (查询)`。
- 同名同元数多条规则取**并集**（`examples/battle/system.chalk` `Damage` 两条：`raw > 0 → raw`，`raw <= 0 → 1`）。
- 规则体**三阶段求值**（`src/sema/analyzer.js` `analyzeGoals`）：正原子不动点（与顺序无关）→ 赋值不动点 → 比较与否定（按书写顺序，要求变量已绑定）。
- 正递归取**最小不动点**（`src/interp/eval.js` `runRuleFixpoint`，`eval.js:575`）；否定分层，含否定环报 `E_SEM_UNSTRATIFIED`（`computeStrataCombined`，`analyzer.js:386`）；视图与规则统一 SCC 求值计划（`buildEvalPlan`，`analyzer.js:465`）。
- 规则只读：写规则关系报 `E_SEM_RULE_WRITES_TABLE`；聚合只能在查询/视图（`E_SEM_AGG_POSITION`）。
- 有界算术 + 步数预算 `evalLimit`（默认 200000，`runtime.js:104`；超限 `E_EVAL_LIMIT`）。
- **没有内置 PHASE、事件触发、定时器**（`runtime.js`、`eval.js` 无此概念；状态机用数据列 + 规则 + 命令表达）。

### 3.4 约束 `CONSTRAINT`（§7）

`CONSTRAINT HpNonNegative { PlayerCharacter(_, _, _, hp, _), hp < 0 }`：命中即违反，`E_INVARIANT`，事务回滚。每次提交在重推规则后统一检查（`eval.js:696 checkConstraints`）。

### 3.5 操作 `OPERATION` 与命令 `COMMAND`（§8；第 7 章）

```
参数校验 → REQUIRES（全部目标须绑定；无解 = UNAVAILABLE + failedGoal）
        → WHERE（按顺序绑定中间值；RANDOM 只允许在此）
        → 在草稿上应用 EFFECTS（add / del / set）
        → 重推规则与视图
        → 检查全部约束
        → 提交（revision+1、动作日志、RNG 抽取）或回滚（世界零变化）
```

`src/runtime/runtime.js`：`execute` 路径见 L400-460 区段（`_applyEffects` L491，`checkConstraints` 调用 L440）。`COMMAND` 无执行体，只做参数一一映射（`->` 右侧只能是命令参数）。`add` 撞键 = `E_EFFECT_KEY_EXISTS` 回滚（无 upsert，ADR-0015）。随机：`RANDOM(lo, hi)` 整数闭区间，mulberry32 确定性 PRNG，抽取写入动作日志，失败不消耗（`rng.js`；`opDrawsRng` `runtime.js:66`）。

### 3.6 查询、视图、模板、模块（R2/R3）

- `SELECT … FROM … JOIN … ON … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT`、`UNION`、派生表、`IN`/`EXISTS`/标量子查询（含相关）、聚合 `COUNT/SUM/MIN/MAX/PRODUCT`；`VIEW` 与递归视图（最小不动点）；`LIMIT` 必须配 `ORDER BY`（`E_SEM_LIMIT_ORDER`）。
- `TEMPLATE`/`APPLY`：装载期卫生宏（改名 `<Orig>__<Tpl>_<n>`，`src/sema/template.js`），只生成语言构造；`MODULE`/`IMPORT`/`EXPORT`（入口级 DAG，循环 `E_MODULE_CYCLE`，`src/sema/modules.js`）。全部在**装载期**展开，运行期无 eval/反射。

---

## 4. 解释器与运行时：真实工作流程

**关键设计决定（ADR-0001，`docs/adr/0001-C1-interpreter-not-compiler.md`）：不设编译器阶段，不生成 IR/字节码/目标代码，解释器直解。** 所以纪录片第 4 章应按此如实讲解：

```
system.chalk + content.chalkc
   │  src/core/lexer.js  tokenize()          记号：类型/值/file/line/col/offset
   ▼
   │  src/core/parser.js  Parser (递归下降)    AST；嵌套深度上限 200
   ▼
   │  src/sema/analyzer.js  analyzeSystem()   名字/类型/绑定/否定安全/有界算术/
   │                                           分层与 SCC/求值计划；模板展开+模块 DAG
   ▼
   │  内存装载模型（表、规则、视图、约束、操作、命令、求值计划）
   ▼
   │  src/runtime/runtime.js  Runtime          静态表 + 存档表、revision、actionLog、RNG
   ▼
   │  src/interp/eval.js      每次查询/试运行/提交前 evaluateRules()
   │                          规则最小不动点 → 视图 → 约束
   ▼
   状态变化 / diff / 结果 / 错误诊断（file/line/col + related）
```

- 每次 `query`/`dry-run`/`execute` 都重新装载（无构建产物；语言之书 §1.5）。
- 诊断统一带 `code/file/line/col/related/phase`，`ChalkError`（`src/core/diagnostics.js`）。
- 存档（`src/persist/save.js`）：`schemaVersion`、FNV-1a `checksum`、契约校验、不变量校验。
- 迁移（`src/persist/migrate.js`）：6 种 op、`schemas` 声明、逐跳校验和、`dryRun` 不改原档。
- 重放（`src/persist/replay.js`）：`makeShadow(model)` 用内容初始行建影子表，按动作日志逐步 `applyDiff`，每步与 `diff` 比对（`diff-facts`）。
- 证明（`src/interp/prove.js`）：只读重算，按规则 id 升序回溯首个证明树。
- Host API（`src/host/api.js:22-29`）：21 方法 —— `workspace.{validate,open,close,list,source}`、`objects.{list,describe}`、`table.read`、`query.run`、`command.{dryRun,execute}`、`analyze.{explainUnavailable,impact,prove}`、`save.{save,load,replay,list,inspect,verify,migrate}`。统一信封（`ok/kind/code/message/data/revision/phase/...` + `apiVersion`）。
- 并发：单实例单写者；`expectedRevision` 过期拒绝（`E_STALE_REVISION`）；`requestId` 幂等（`E_HOST_DUPLICATE_REQUEST`）；并发写 `E_HOST_CONCURRENT_WRITE`。

---

## 5. 真实执行案例（本次实跑输出）

### 5.1 装载校验 `examples/battle`

```
node src/cli.js validate --system examples/battle/system.chalk --content examples/battle/content.chalkc --json
→ valid: true; summary: tables{static:3, save:2}, rules:7, ruleRelations:5, constraints:1,
  operations:3, commands:3, strata:2, contentPack:{name:"battle",version:1}, languageVersion:"0.9-r1"
```

### 5.2 伤害规则派生（查询）

```
node src/cli.js query … --query "SELECT actor, target, skill, dmg FROM Damage ORDER BY actor ASC, skill ASC"
→ 1|1|1|37  1|2|1|43  1|1|2|27  1|2|2|33  2|1|1|29  2|2|1|35  2|1|2|19  2|2|2|25   (8 行)
```

Hero→Slime：Fireball = 20+25−2 = **43**，Slash = 20+15−2 = **33**；Slime→Hero：Fireball 12+25−8 = **29**，Slash 12+15−8 = **19**。

### 5.3 提交成功（Slash）

```
node src/cli.js execute … --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":2}' --json
→ status: "committed"
  diff: PlayerCharacter hp 40→7; (Hero mp 30 不变)
        BattleState turn 1→2, active_side 0→1, active_actor 1→2
```

### 5.4 不可用（不是异常）

```
node src/cli.js dry-run … --command use_skill --args '{"battle":1,"actor":2,"target":1,"skill":1}'
→ UNAVAILABLE (CanUseSkill(battle, actor, target, skill))
```

Slime 的 `mp = 0 < Fireball.mp_cost = 10`，`CanUseSkill` 不成立；`failedStage: requires`，`revision` 不变。

### 5.5 约束违反 → 整事务回滚（Fireball 打 40 血目标）

```
node src/cli.js execute … --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":1}'
→ ERROR E_INVARIANT: 约束违反: HpNonNegative
```

伤害 43 > 40，草稿 `hp = −3` 触发 `HpNonNegative`，回滚，世界零变化。

### 5.6 收尾状态机（`content-finish.chalkc`）

Slime hp=33 → Slash 恰好击杀 → 下一个行动者是已阵亡的 Slime → `advance_turn` 用 `NextTurn` 规则②跳过 → `BattleOver`（`NOT EXISTS EnemyAlive`）成立 → `finish_battle` 写 `mode = "FINISHED"`；此后三条命令均不可用。

---

## 6. 跨类型验证（7 套系统，同一引擎）

| 目录 | 类型 | 规模（静态/存档表 · 规则语句/关系 · 约束 · 操作 · 命令 · 分层） | 关键表达 |
|---|---|---|---|
| `buy-item` | 经济/背包 | 1/2 · 1/1 · 2 · 1 · 1 · 1 | `REQUIRES` 拦截余额/数量；撞键回滚 |
| `battle` | 回合战斗 | 3/2 · 7/5 · 1 · 3 · 3 · 2 | 资源消耗 + 伤害并集规则 + 数据列相态 |
| `quest` | 任务 | 4/4 · 6/6 · 3 · 2 · 2 · 2 | 等级/前置门槛 + 扣库存发奖励，负奖励回滚 |
| `card` | 卡牌对决 | 2/2 · 2/2 · 2 · 2 · 2 · 1 | 费用/法力，`VIEW` 做聚合 |
| `mud` | DRPG 探索 | 4/3 · 4/3 · 3 · 2 · 2 · 2 | 正递归 `Reachable`，锁与钥匙 |
| `pokemon` | 属性克制/成长 | 5/3 · 10/8 · 3 · 4 · 4 · 1 | 三表联接 `Effect`，整数百分比，进化 |
| `dnd` | TRPG 检定 | 3/4 · 11/7 · 6 · 11 · 11 · 2 | 优势/劣势落盘逐槽比较，固定种子确定性 |

证据：`node tests/examples/run.js` 12/12；`node tests/golden/run.js` 10 用例/106 步双跑字节一致。

---

## 7. 工具面：Workbench、MCP、CLI

- **Workbench**（`workbench/server.js` + `public/`）：仅监听 127.0.0.1；默认只读（17 方法白名单），`--enable-write` 追加 4 写方法且每次 `confirm:true`；`GET /api/mode` 自描述；七个功能区（工作区/对象详情/表数据/查询编辑器/命令控制台/解析·影响·证明/存档面板）+ 25 个 `data-testid` 稳定契约；真实 Chrome 手测 26/26，`tests/workbench/e2e.js` 37/37；截图 `docs/screenshots/workbench-v0.1/`。
- **MCP**（`src/mcp/server.js`）：无状态 JSON-RPC（2026-07-28），只读工具 `chalk_validate/open/list_objects/describe_object/read_table/query/dry_run/impact/workspace_list`，写工具 `execute_command/save_snapshot/load_save/migrate_save`（需 `--enable-write`，elicitation + HMAC `requestState` + 一次性 nonce + JSONL 审计）；`tests/mcp/run.js` 33/33。
- **一致性**：`tests/consistency/run.js` 18/18 —— CLI / Workbench / MCP / Host 四端同输入同结果。

---

## 8. 与「经典编译器」目标的差异（如实记录）

用户提供的纪录片提纲要求「建立真正的编译器和解释器」，但**本项目的有意设计是「解释器直解」**（企划书 C1、ADR-0001；`README.md` 与 `docs/archive/spec/COMPILER-RUNTIME.md` 明确写「无编译阶段、无 IR/字节码/目标代码产物」）。因此视频第 4 章按实际实现讲解：

1. 有真正的前端：Lexer → Parser → AST → 语义分析（类型、绑定、分层、SCC、计划）→ 装载模型。
2. 无编译器后端：不产出 IR；运行时直接遍历已标注 AST / 装载模型求值。
3. 语义检查是静态的、装载期的；表达式编译不是（表达式按 AST 解释）。
4. 记录在案的边界（`docs/spec/CHALK-SPEC-v0.1.md` §21 LIM-01…12）：无编译器与 IR；无 NULL、外连接、窗口函数、`UNION ALL`、DDL/DML；无标量 `min/max/clamp`；`evalLimit` 默认 200k 步（约 66 条边的传递闭包）；单实例单写者；checksum 为 FNV-1a 非密钥签名。

---

## 9. 纪录片叙事落点

- **第 1 层 · 语言**：为什么把规则从程序里拿出来；声明式 vs 命令式；规则/内容/运行时三分；`TABLE/SAVE TABLE/RULE/CONSTRAINT/OPERATION/COMMAND`。
- **第 2 层 · 执行**：装载即解释；三阶段规则求值、最小不动点、分层否定；事务七步与回滚；`failedGoal` 诊断；存档/迁移/重放/证明/影响。
- **第 3 层 · 应用**：一套引擎跑七种游戏；引擎 0 个游戏词；Workbench 让规则可见；MCP 让 AI 用同一套能力。

这三个层次分别对应视频第 3、4、5 章；第 6 章是工具面，第 7 章回到价值与边界。
