# 新项目开发规划：CHALK（Game System Definition Language）

> 制定时间：2026-12-26
> 角色：项目经理 / 功能边界决策
> 前置文档：`docs/archive/plans/LEGACY-REVIEW.md`（旧项目审查与教训）、`docs/archive/plans/LANGUAGE-RESEARCH.md`（语言理论研究）、`docs/archive/spec/CHALK-SPEC.md`（语言规范）、`docs/archive/spec/COMPILER-RUNTIME.md`（编译器与 Runtime 架构）
> 旧项目状态：已完整归档至 `archive/legacy-drpg-maker-2026-12-26.zip`（压缩包内为原 `legacy-drpg-maker-2026-12-26/` 目录）并从工作根目录删除
>
> **历史快照（2026-12-28 标注）**：本规划制定于 2026-12-26，路线图已由 `docs/archive/plans/GRL-PROJECT-PLAN.md` 取代；项目目标以该企划书 §0.6 与 ADR-0020 为准。本文件仅保留历史背景，不构成当前目标。

---

## 1. 项目意图与边界（PM 拍板）

### 1.1 唯一意图

建立一门**人类与 AI 共同使用的、具有严格形式语义的游戏系统定义语言**，以及能真实编译、执行、解释、重放它的编译器与 Runtime。自然语言负责沟通需求，CHALK 负责精确定义规则，终端负责运行与观察。

### 1.2 功能边界（做什么 / 不做什么）

| 模块 | 在本项目范围内 | **明确不在范围内** |
|---|---|---|
| 语言 | 类型、枚举、属性、关系、功能性、事实、派生规则、不变量、动作、阶段、命令映射、内容包契约 | 画面/模型/动画/音频/素材、UI 组件树、样式、设备按键绑定、多人联机、传统脚本控制流 |
| 编译器 | Lexer、AST、语义分析（类型/安全域/有界性/分层/依赖图）、IR、诊断 | 低代码可视化编辑器、IDE 插件、自动补全、代码格式化 |
| Runtime | 分层不动点求值、证明树、动作事务、约束检查、阶段推进、确定性 RNG、事件 diff、存档/重放 | 任何具体游戏机制内置（`d20`/`mod`/`gridAt`/暴击/回合顺序）、图形渲染 |
| 终端 | 命令词法、COMMAND 映射、投影输出、可用动作、失败原因、证明树、事件流 | 游戏规则、剧情演出、浏览器界面 |
| 内容包 | 纯 `FACT` 事实集与类型契约校验 | 在内容包中写规则、公式或流程 |
| 验证 | 五类游戏的最小规则切片 + 语言语义正反例 + 重放/解释测试 | 五类游戏的完整商业成品、美术与数值平衡 |

> **边界铁律**：本项目不承诺「不懂编程的设计师通过界面拖拽做出完整游戏」。目标用户是**能阅读形式化语句的人（设计师 + AI）**；降低书写门槛靠语句可读性、示例与诊断，而不是把语言降格为 JSON 配置或命令式脚本。

### 1.3 技术选型（明确、克制）

- 运行形态：Node.js 零第三方依赖的 CLI + 纯 JS 模块（M1 使用 CommonJS 以便直接 `node` 运行与测试，无需构建）。
- 核心入口：`node src/cli.js validate|run|prove|replay <system.chalk> <content.chalkc>`；终端交互 `node src/cli.js terminal ...`。
- 测试：Node 内置 `assert`，`node --test tests/*.test.js` 或 `node tests/run.js`，全部可无头复跑。
- 不引入：React/Vite/TypeScript/Monaco/Web 编辑器/任何游戏引擎依赖。

---

## 2. 对旧设计稿（归档 `docs/next/`）的偏差纠正与六项拍板

归档中 GSDL v0.1 评审稿（当时暂定名）方向正确（逻辑式、内容分离、不进 UI），但存在**规范自相矛盾与语义空洞**。以下为 PM 决策，已体现在 `docs/archive/spec/CHALK-SPEC.md`：

| # | 评审稿开放问题 | **最终决策** | 理由 |
|---|---|---|---|
| 1 | 语言命名/扩展名 | **正式定名 CHALK**（2026-12-26 项目方确认，覆盖评审稿暂定名 GSDL）；系统 `.chalk`、内容 `.chalkc` | 沿用项目原有 CHALK 名称与 `.chalk` 扩展名；内容与规则用不同扩展名物理隔离 |
| 2 | 时间/状态模型 | **声明式动作 + 阶段状态机 + `phase_state` EDB 事实**；不引入完整 Event Calculus 时间项 | 可判定、可重放、可读；代价是连续/即时时间需离散化为阶段或动作，明确写入边界 |
| 3 | 聚合语法 | **保留 `?v = AGG(?x : Body)`**，但强制外层变量已绑定 + 聚合分层检查；删除评审稿中未定义的 `default/2` | 消除嵌套作用域歧义；缺省值用内容事实或分层规则显式表达 |
| 4 | 随机系统 | **改为动作作用域的 `RANDOM` / `ROLL`（WHERE 内）**，废除评审稿「全局 `random_uniform` EDB 关系」 | 全局随机事实会让所有规则共享同一个数且无法按动作隔离/重放；动作内请求可精确记录 draws |
| 5 | Content Package | **采纳 `.chalkc` 纯 `FACT` 集合 + 签名/类型/功能契约校验**，禁止含规则 | 内容与规则物理隔离 |
| 6 | 复杂度取舍 | **采纳函数自由 + 分层否定/聚合 + 有界算术**；补「有界算术」硬检查（评审稿缺失） | 评审稿允许 `?x = ?a + ?b` 无界构造，会破坏终止性；必须编译期拒绝 |

同时修复的评审稿内部矛盾：
- `not (A, B)`（§14.1 stab 规则）违反其自身 BNF 与安全域 → 规定 `not` 只作用于单个 Atom，复合否定通过辅助 RULE 表达；
- `ACTION ... . REQUIRES ...` 的 BNF 与实际写法不一致 → 重写 BNF，各子句独立 `.` 结束；
- `PHASE ADVANCE WHEN ... -> END win` 的 `END` 未入 BNF → 入 BNF；
- `EVENT ... TRIGGERED WHEN derivable(...)` 未入 BNF 且 `derivable` 未定义 → 取消 EVENT 语言节点，改为事实集 diff（核心只保证事件流正确）；
- `PROPERTY` 与 `FUNCTIONAL` 关系未说明 `set` 的语义 → 声明 `FUNCTIONAL` 与 `set` 替换旧元组的精确语义；
- `CONSTRAINT` 可静态检查的范围未界定 → 明确「尽力静态检查 + 每次动作提交前全量求值」。

---

## 3. 必须正视的难度与风险（不粉饰）

1. **这不是「再做一个脚本引擎」**：正确的分层逻辑语义、类型合一、安全域、分层、证明树、动作事务与重放是编译器级工作量，M1 只能覆盖内核最小闭环，不能承诺完整五类游戏。
2. **纯逻辑式表达复杂算法更绕**：排序、图搜索、文本命令解析在 v0.1 没有通用内置库；不为了「万能」而塞入玩法原语或通用脚本逃生舱（一旦开了 `eval`/`while` 逃生舱，语言目标即失效）。
3. **分层约束限制表达力**：负依赖环（如「能行动 ⇔ 未倒地且未眩晕」的相互否定链）必须重述为分层规则；这是保证唯一模型与可解释性的必要代价。
4. **有界性检查难以做到完全充分**：静态拒绝所有无界算术是保守策略，会拒绝部分安全的数值推导；M1 采用可判定的保守规则并明确报错，不假装完美。
5. **证明树在聚合/否定下复杂度高**：M1 提供可回溯的规则实例与前提事实，聚合/否定节点记录子目标集合与否定目标；不承诺形式化证明验算器。
6. **AI 可安全修改依赖依赖图质量**：M1 建立 predicate/rule 依赖图，`impact` 命令给出静态影响面；「语义等价性验证」不在 M1 范围。
7. **验收必须靠命令，不靠文档**：每个里程碑都必须附可复跑命令与真实输出；旧项目 `STATUS.md` 失实是明确教训。

---

## 4. 里程碑与验收（可独立验收，禁止一次性大重写）

| 里程碑 | 交付物 | 验收命令 / 通过条件 | 状态 |
|---|---|---|---|
| **M0 立项与边界** | `LEGACY-REVIEW.md`、`LANGUAGE-RESEARCH.md`、`CHALK-SPEC.md`、`COMPILER-RUNTIME.md`、本规划 | 文档齐备；六项决策与矛盾修正落定 | ✅ 完成 |
| **M1 语言内核纵切** | `src/chalk/{lexer,ast,parser,analyzer,compiler,runtime}.js`、`src/cli.js`、`tests/run.js`、`examples/{mud,card}/` | `node tests/run.js`：**32 passed / 0 failed**；覆盖 Lexer/AST/13 类语义错误/IR/分层求值/证明树/动作事务/约束回滚/功能冲突回滚/阶段/ROLL 确定性重放/内容隔离/规范示例一致性 | ✅ 完成 |
| **M2 终端与影响分析** | `src/chalk/terminal.js`、`terminal`/`impact`/`prove` 命令、失败目标诊断 | `node src/cli.js terminal examples/mud/system.chalk examples/mud/world.chalkc --self hero` 实测 `go north → take key → go east` 推进至 victory；`impact --rule reachable_base` 输出 `reachable_step`；`prove --pred reachable` 输出递归证明树；`explainUnavailable` 定位失败目标 | ✅ 完成（基础） |
| **M3 跨类型切片 I** | M3a 宝可梦式伤害/克制/经验/升级/进化；M3b D&D 检定/优势劣势/行动经济/法术位/状态 | 同一编译+Runtime 跑通两类规则，内容包替换不改规则 | ✅ 完成 |
| **M4 存档、迁移与重放工具** | `src/chalk/save.js`、checksum、PROPERTY DEFAULT 补齐、契约检查、版本迁移链、`save/load/migrate/replay` 命令 | 篡改即 `E_CHECKSUM`；0.9→1.0 迁移链恢复；同种子同动作日志逐事实一致 | ✅ 完成（现共 61 passed） |
| **M5 跨类型切片 II + 模型检查** | 梦幻西游式多单位回合/阵法/经济、卡牌连锁结算；有界 `check` 命令 | 五类游戏最小切片全部通过同一编译+Runtime；有界检查能给出反例 | 待办 |
| **M6 语言稳定与文档冻结** | 规范勘误、黄金测试集、示例库、`docs/ACCEPTANCE.md` | 全部验收 #1–#8 有可执行证据 | 待办 |

> 每一里程碑必须同时满足：新测试全绿 + CHALK 规范与实现一致（不允许「规范写了、实现没做」）。
> **M3–M6 的顺序依赖、交付物、可复跑验收命令、通过条件与风险边界见 `docs/archive/plans/M3-M6-PLAN.md`。**

---

## 5. 跨游戏类型验证矩阵（最终验收标尺）

| 类型 | 需验证的机制 | 由哪一层定义 | 里程碑 |
|---|---|---|---|
| 宝可梦式 RPG | 种族/个体差异、属性克制、招式威力、伤害公式、经验升级、进化条件、道具、地图移动 | 类型/关系/规则（机制）+ 内容包（皮卡丘等事实） | M3 |
| D&D 式 RPG | 属性检定、掷骰优势/劣势、状态、行动经济、法术位、豁免 | 动作 WHERE（ROLL）+ 规则 + 约束 | M3 |
| 梦幻西游式回合制 | 多单位战斗、阵法加成、门派技能、召唤兽、经济交易、任务 | 类型/关系/阶段/动作/规则 | M5 |
| 卡牌 | 牌库/手牌/费用、卡牌效果、触发条件、连锁结算、胜负 | FUNCTIONAL 关系 + 规则 + 阶段 | M1（基础）/ M5（连锁） |
| MUD | 地点与连接、移动、物品、NPC、对话、任务、世界事件 | FUNCTIONAL 关系 + 动作 + 事实 diff | M1 |

**判定标准**：若任一类型需要在 Runtime 新增玩法专用函数或特判，即判定抽象失败，必须回到语言层修正。

---

## 6. 目录结构（新项目）

```
docs/
  LEGACY-REVIEW.md            旧项目审查与教训（保留）
  LANGUAGE-RESEARCH.md        语言理论研究
  NEW-PROJECT-PLAN.md         本规划
  M3-M6-PLAN.md               M3–M6 分阶段顺序计划与验收门禁
  spec/CHALK-SPEC.md           语言规范
  spec/COMPILER-RUNTIME.md    编译器与 Runtime 架构
src/
  cli.js                      CLI 入口
  chalk/
    lexer.js                  词法
    ast.js                    AST 节点构造与遍历
    parser.js                 递归下降解析
    analyzer.js               符号表/类型/安全/分层/依赖图
    compiler.js               AST → IR
    runtime.js                求值/证明树/动作事务/阶段/RNG/重放
    terminal.js               命令适配（M2）
    save.js                   存档/校验/迁移链/重放（M4）
examples/
  mud/{system.chalk,world.chalkc}
  card/{system.chalk,duel.chalkc}
  pokemon/{system.chalk,kanto.chalkc}
  dnd/{system.chalk,campaign.chalkc}
tests/
  run.js                     全部测试入口
  fixtures/                  动作日志与迁移链样例
  shots/                     验收生成的存档快照
archive/legacy-drpg-maker-2026-12-26.zip   旧项目只读快照（不参与构建）
```

---

## 7. 验收标准映射（对应指令 §13）

| # | 标准 | 保障机制 | 首次可验 |
|---|---|---|---|
| 1 | 人类可读 | 声明式 `RULE/ACTION/PHASE`，无过程代码 | M1 |
| 2 | AI 可理解、可安全修改 | 符号表 + 类型 + 依赖图 + 静态影响分析 | M1/M2 |
| 3 | 严格语义 | 每条语句有唯一形式语义，分层唯一模型 | M1 |
| 4 | 编译器真实存在 | Lexer→AST→Semantic→IR，错误拒绝出 IR | M1 |
| 5 | Runtime 真实执行 | 不动点求值 + 动作事务，零玩法内置 | M1 |
| 6 | 内容与规则彻底分离 | `.chalk` / `.chalkc` 物理隔离 + 装载契约 | M1 |
| 7 | 跨游戏类型 | 同一编译+Runtime 跑五类最小切片 | M1→M5 |
| 8 | 可验证/可调试/可重放 | 证明树、失败目标诊断、约束回滚、种子+动作日志重放 | M1/M4 |
