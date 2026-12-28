# 旧项目（DRPG MAKER / CHALK）源码审查与方向偏差复盘

> 审查时间：2026-12-26
> 审查标尺：《PROJECT DIRECTIVE：重新确立 DSL 的根本目的与项目方向》
> 审查依据：全部实际源码、示例 DSL、测试实跑结果，非 README/设计文档自述
> 结论定位：本文件是**归档前的最终审查记录**，同时作为新项目的经验教训输入

---

## 1. 审查范围与实测基线

### 1.1 实际存在的工程资产（已逐一核对）

| 部分 | 文件与规模（行数） | 性质 |
|---|---|---|
| 浏览器工作台 | `index.html`（20 个 `<script>` 顺序加载）、`css/*.css`（3 个）、`js/app.js`（2009）、`js/ui/*.js`（11 个，共约 3367 行） | 低代码编辑器 + 场景渲染器 + 运行时调试窗口 |
| DSL 前端 | `js/dsl/expr.js`（423）、`js/dsl/parser.js`（980）、`js/dsl/validator.js`（344） | 行缩进配置解析器 + 安全表达式 + 语义校验 |
| 执行引擎 | `js/runtime/interpreter.js`（1064）、`rng.js`（54）、`save.js`（306） | 事务解释器、确定性 RNG、存档迁移 |
| 示例内容 | `scripts/demo/data.chalk`（229）、`rules.chalk`（1237）、`events.chalk`（140）、`scenes.chalk`（806）、`js/project/demo-sources.js` | 「银钥迷宫」完整 DRPG 示例 |
| CLI / IDE 插件 | `chalk.js`（151）、`play.js`（27）、`scripts/chalk-project.js`（122）、`editors/rider-plugin/*`（9 个 Kotlin + plugin.xml）、`editors/textmate/*` | 外部编辑器语法包与启动器 |
| 测试 | `tests/headless.js`（980）、`tests/e2e.js`（916）、`tests/audit.js`（352）、`tests/audit-genres.js`（693）等 | 无头、CDP 浏览器、CPO 用户旅程、跨类型探针 |
| 文档 | `docs/DSL.md`、`DSL-TUTORIAL.md`、`ARCHITECTURE.md`、`STATUS.md`、`AUDIT.md`、`原则.txt`、`docs/next/{README,LANGUAGE-SPEC,COMPILER-RUNTIME}.md` | 规格、教程、现状、产品审计、下一代语言评审稿 |

### 1.2 测试实跑结果（本次重新执行，非引用文档）

| 命令 | 实测结果 | 说明 |
|---|---|---|
| `node tests/headless.js` | **191 passed, 0 failed** | 解析、规则、战斗、事件、存档迁移、T1–T6 补丁均通过 |
| `node tests/e2e.js` | **42 passed, 10 failed**（5 个用例 × 断言/步骤各计 1） | 失败集中在 K2 新建规则、K3 新建入口按钮、K4 运行新按钮、K5 刷新保留、L1 通用存读档；`docs/STATUS.md` 写的「47 passed / 0 failed」**与当前源码不符** |
| `node tests/audit.js`（前轮） | 47 条记录，B1/G0 无新建入口、I2–I4 根字段默认值失效、I7 读档 `NO_ENTRY`、L2 错误源码静默覆盖 | 用户旅程级证据，见 `docs/AUDIT.md` |
| `node tests/audit-genres.js`（前轮） | **32 passed, 0 failed** | 卡牌/战棋/MUD/模拟经营纯 DSL 逻辑切片 |

> 关键事实：在 T1–T6 补丁之后，`docs/STATUS.md` 把"全部完成、191/47 全绿"写成了现状，但当前浏览器端到端测试实际为 42/10。**文档与源码已经脱节**，这是偏差的后果之一，也是必须归档而非继续修补的理由。

---

## 2. 当前项目实际架构（以源码为准）

```
scripts/demo/*.chalk ──► js/dsl/parser.js (parseProject)
        ┌──────────────────────────────────────────┐
        │ 行缩进块 + parseJsonish + 手写块解析器     │
        │ 产出：ProjectModel（普通 JS 对象）         │
        │ {enums,consts,schemas,initial,rules,      │
        │  entries,events,scenes}                   │
        └──────────────────────────────────────────┘
                        │
                        ▼
              js/dsl/validator.js (344 行)
              枚举/类型/引用/内置白名单/流程指令校验
                        │
                        ▼
        js/runtime/interpreter.js (1064 行)
        表达式求值(Expr) + 20 类 flow 指令 + 事务/回滚
        + buildViewScope(DRPG 专用视图作用域) + 事件分发
                        │
          ┌─────────────┴─────────────┐
          ▼                           ▼
 js/ui/view-renderer.js         js/ui/runtime-view.js
 15 个固定组件 + 2 个写死视口    调试器 / 存档面板 / 重放
 js/ui/game-widgets.js          js/ui/editor-*.js（低代码编辑器）
```

`js/dsl/parser.js` 文件头自述：`"DSL v1 line-oriented grammar, JSON-ish value reader and canonical serializer. The parsed ProjectModel is the single semantic model..."`。
**不存在独立的 Lexer→AST→Semantic Analyzer→IR 管线，ProjectModel 同时充当语法产物、语义模型与解释器执行模型。**

---

## 3. 当前 DSL 的真实能力

### 3.1 语法形态（`scripts/demo/rules.chalk` 实际片段）

```chalk
rule RandomName:
  label: "随机姓名"
  flow:
    - set state.ui.newName = names[floor(random() * len(names))]
```

四份文件按职责硬切分：`data.chalk`（schema/enum/const/initial）、`rules.chalk`（rule/entry）、`events.chalk`（system/map 事件）、`scenes.chalk`（场景组件树）。

### 3.2 已实现能力（不否认其工程价值）

- 8 类顶层定义：`enum / const / schema / initial / rule / entry / event / scene`。
- 表达式语言（`expr.js`，423 行）：独立 tokenize + Pratt 解析 + 求值，**无 eval / new Function**；54 个内置函数，编译期白名单 `E_BUILTIN` 校验。
- 流程指令 20 类：`let / set / push / remove / call / if / else / for / try / catch / wait / choose / emit / trigger / log / abort / return / transition / save / load / reset`。
- 数据约束：`derived + formula`、`runtime: true`、`persist: false`、`collection`、`min/max/integer/unique/required`；存档筛选（`stripTransient`）、自愈（`healState`）、FNV-1a 校验、迁移链。
- 事务：每次 `executeEntry` 为草稿 + RNG 快照，失败整体回滚；固定种子重放、journal、执行追踪。
- `callRule()` 可接收被调规则返回值；通用 `saveSlot/loadSlot` 不依赖作者自定义入口。

### 3.3 真实性判定

这些能力说明**旧系统是一个工程完整的「命令式脚本 + 配置 + 编辑器」工具**，但不是一个「游戏规则形式化定义语言」的实现。以下逐条给出源码证据。

---

## 4. Parser / Compiler / Interpreter 的真实完成度

| 目标阶段 | 当前状态 | 源码依据 |
|---|---|---|
| Lexer | **部分**：只有 `expr.js` 的表达式 tokenizer 与 `parser.js` 的 `parseJsonish` 值扫描器；无全语言 token 流、无统一行列错误体系 | `parser.js:26 parseJsonish`、`expr.js:16 tokenize` |
| Parser / AST | **未达成**：按行缩进 + 正则/字符串切分构建 `ProjectModel` 字典；无 AST 节点类型，无语法树结构 | `parser.js` 文件头注释、`emptyModel()` 返回 8 个字典 |
| Semantic Analyzer | **部分**：`validator.js` 344 行做类型/枚举/引用/内置白名单/流程键检查；**无类型合一、无变量类型推导、无安全域检查、无分层分析、无规则依赖图、无冲突/不变量静态检查、不检查 state 路径拼写** | `validator.js` 全文；`docs/AUDIT.md` P2-8 |
| Compiler / IR | **未达成**：没有从 AST 编译到独立 IR 的阶段；`parseProject().model` 直接送入 `Validator` 与 `Runtime` | `scripts/chalk-project.js:50 parseAndValidate`、`chalk.js` |
| Interpreter | **已达成（但语义是命令式）**：1064 行事务解释器真实执行 20 类 flow、事件、派生、存档 | `js/runtime/interpreter.js` |
| 证明树 / 可解释性 | **仅执行 trace（执行轨迹）**，不是「某结论由哪条规则推导成立」的证明树 | `interpreter.js:_trace` 记录 `commit/roll/step` 等执行事件 |

**结论**：目标 §7 的管线中，旧项目只真实完成了「配置解析 + 表达式解析 + 命令式解释执行」，Compiler 与 IR 层不存在。

---

## 5. Runtime 的真实执行能力与硬编码证据

指令要求「游戏机制由 DSL 定义，通用执行能力由 Runtime 提供」。旧 Runtime 存在明确的机制侵入：

1. **内置函数直接编码游戏机制**（`js/runtime/interpreter.js:20-29 BUILTIN_LIST`）：
   - `d4 / d6 / d8 / d10 / d12 / d20 / d100 / dice / roll / chance`：把 TRPG 掷骰写进 Runtime；
   - `mod` 的实现为 `return Math.floor((num(a[0]) - 10) / 2)`（第 157 行）——**D&D 属性调整值公式**硬编码；
   - `gridAt / dx / dy`（第 264–273 行）：写死 `[0,1,0,-1]` 四方向网格增量与格子读取；
   - `setPath / getPath`：把可变状态写入做成表达式原语。
2. **DRPG 专用视图作用域写死**（`interpreter.js:977-1000 buildViewScope`）：固定构造 `questList / flags / dungeon / party / characters / hero / battle / battleActor / stacks / clock`，含义完全绑定「银钥迷宫」。
3. **DRPG 专用日志写入**（`interpreter.js:134-140 _appendBattleLog`）：直接读写 `draft.battle.log`，并把长度截断为 4。
4. **特定入口名特判**（`interpreter.js:348, 376, 468`）：`['NewGame','LoadGame','ReplayStart']` 跳过视图默认参数，`NewGame/LoadGame` 清空 journal，`['SaveGame','LoadGame']` 跳过自动存档。
5. **渲染层写死表现**：`js/ui/game-widgets.js` 的 `viewport mode=dungeon`（240×160 射线迷宫）与 `mode=battle`（战斗画面），`view-renderer.js` 15 个固定文本类组件。

> 严格判定：更换 DSL 后，规则逻辑可以变（前轮审计已用纯 DSL 跑通卡牌/战棋/MUD/模拟经营切片），但**掷骰/属性调整/网格方向/视图作用域/视口表现这些机制与结构无法由 DSL 改变**。这不是完全通用的 Runtime。

---

## 6. 规则与内容的边界

| 边界 | 证据 | 判定 |
|---|---|---|
| 精灵/物品/职业/商店内容与类型定义分离？ | `scripts/demo/data.chalk` 用 `const classes / const items / const shopStock / const enemies / const maps` 大段 JSON 承载全部游戏内容 | **混同**：内容以 `const` 形式与 schema 同文件、同命名空间 |
| 招式具体数据与招式机制分离？ | `const spells` JSON + `rules.chalk` 的 `ResolveSpell` 等命令式规则 | **混同**：数值表是内容，结算逻辑是流程脚本，二者靠 key 字符串 loosely 耦合，无类型契约 |
| 地图内容与移动/碰撞规则分离？ | `const maps` 嵌套 JSON + `rules.chalk` 的 `DungeonMove` 读取 `state.dungeon` / `gridAt` | **混同且机制写死在内置函数与规则脚本中** |
| 对话/剧情与事件执行规则分离？ | `events.chalk` 事件页流程里直接写日志文本与状态变更；`scenes.chalk` 视图直接写具体文案 | **未分离** |
| UI 是否侵入核心 DSL？ | `scenes.chalk` 806 行，占示例 DSL 总量约 32%，为第 4 份「核心 DSL 源码」；含组件树、`class`、`view`、`keys` 设备按键绑定 | **严重侵入**：核心四份源码之一即 UI 描述 |

示例规模对比：`rules.chalk` 1237 行（命令式流程），`scenes.chalk` 806 行（UI），`data.chalk` 229 行（含大量内容），`events.chalk` 140 行。**语言的一半篇幅是 UI 与脚本，不是规则定义。**

---

## 7. 与目标的系统性偏差清单

| # | 目标要求 | 旧项目实际 | 性质 |
|---|---|---|---|
| D1 | Game System Definition：形式化规则体系 | 8 类配置块 + 命令式 flow | 概念偏差 |
| D2 | 人类与 AI 共同使用的精确规范 | 缩进 JSON-ish 配置 + 自然语言 label/desc + 无类型表达式 | 语义偏差 |
| D3 | 声明「是什么、什么条件成立、变化由什么决定」 | 以 `let/set/if/for/try/wait/choose` 描述「怎么做」 | 范式偏差 |
| D4 | 真 Compiler：Lexer→AST→语义→IR→依赖图 | 配置解析 → ProjectModel 直供解释器 | 架构缺失 |
| D5 | Runtime 不含特定玩法；机制全由 DSL 决定 | 内置 `d20/mod/gridAt/dx/dy`、DRPG 视图作用域与视口 | 边界偏差 |
| D6 | Content Package 独立于 DSL | 内容以 `const` JSON 混在 `data.chalk` | 边界偏差 |
| D7 | 表现层与核心 DSL 隔离 | `scenes.chalk` 为四大核心源码之一；按键/组件/样式入核心 | 边界偏差 |
| D8 | 终端控制台作为交互接口 | 无终端；交互入口是浏览器按钮 + 按键绑定 | 交互形态偏差 |
| D9 | 跨 5 类游戏用同一编译+Runtime 验证 | 仅 DRPG 完整；另四类以前轮审计手写 DSL 切片验证逻辑，未经真实编译器/语义体系 | 验证不足 |
| D10 | 可解释「某规则为何成立/为何未成立」 | 有执行 trace，无逻辑证明树与规则依赖图 | 能力缺失 |

---

## 8. 必须保留的有效实现 vs 必须废弃的错误设计

### 8.1 可评估后继承的工程资产（不继承其语言范式）

| 资产 | 继承内容 |
|---|---|
| `js/dsl/expr.js` | 无 eval 的 tokenize + Pratt 表达式解析与白名单调用机制，可缩为纯算术/内置函数子集并补类型标注 |
| `js/runtime/interpreter.js` | 事务草稿、失败回滚、RNG 快照、执行上限、journal 重放、事件分发的**机制设计**（不是 flow 指令集） |
| `js/runtime/save.js` | 按契约筛选持久字段、迁移链、校验和、默认值自愈的**思想**，适配到 EDB 快照 |
| `js/runtime/rng.js` | 确定性随机算法 |
| `js/dsl/validator.js` | 编译期诊断带文件/行号/错误码的组织方式 |
| `tests/*` 与 `chalk.js` CLI 思路 | 断言工具、headless 验证范式、CLI 无头执行工作流 |

### 8.2 必须废弃或隔离（不得带入新系统）

- 行缩进 JSON-ish 配置语法与 `ProjectModel` 直接当执行模型；
- 20 类命令式 flow 指令（`let/set/if/for/try/catch/wait/choose/...`）作为规则表达方式；
- `scenes.chalk` 组件树、`class`、设备按键绑定进入核心语言；
- `const` 大段 JSON 承载游戏内容并与 schema 混写；
- Runtime 内置 `d4..d100/mod/gridAt/dx/dy` 等玩法级原语；
- `buildViewScope` / `_appendBattleLog` / `NewGame|LoadGame|SaveGame` 等 DRPG 特判；
- 以「编辑器功能数 + 单一示例 + 单测全绿」作为语言完成的验收标准。

---

## 9. 方向偏差根因与经验教训

### 9.1 事实时间线（由文件时间戳与文档内容推定）

1. **起点是「做一款能玩的 DRPG + 编辑器」，不是「做一门游戏规则语言」**。最初把 DSL 类比为 SQL 建库语句，实际落地却变成 `schema + const + rule flow + scene` 四类配置块；SQL 的「声明式、类型、约束、Catalog、事务」思想只保留了「字段表」。
2. **示例先行，语言后置**：先做出「银钥迷宫」，再让 DSL 去解释它。凡是示例需要的机制（掷骰、网格、战斗日志、视口），直接加进 Runtime 内置函数与 `buildViewScope`，形成「示例驱动的内核」。
3. **低代码可视化需求吞噬语言设计**：为满足「不懂编程的设计师」，持续投入编辑器、组件树、属性面板、UI/UX 重构与 IDE 语法包，把 UI 描述正式纳入核心 DSL 四文件之一，语言边界进一步模糊。
4. **以测试数量与文档宣称替代语言验收**：`191 passed` 的无头测试全部运行在同一套自洽实现上；`docs/STATUS.md` 写「§12 全部达成」，但实际 e2e 已退化为 42/10。测试验证的是「旧实现没坏」，不是「语言能定义任意游戏系统」。
5. **审计之后继续打补丁而非纠偏**：前轮产品审计已指出 P0/P1，随后以 T1–T6 在旧架构上打补丁（新建入口、根字段自愈、通用存读档、`callRule`、迁移表、撤销），修的是工具断点，没有触及「命令式 flow + UI 入核心 + 无 Compiler/IR」的根本偏差。
6. **直到本轮才另起 `docs/next/` 逻辑式 GSDL 评审稿**（15:52 生成，明确标注「未落地代码、6 项开放问题待批准」；GSDL 为当时评审稿的暂定名，项目方已于 2026-12-26 正式定名为 **CHALK**，见 `docs/archive/plans/NEW-PROJECT-PLAN.md` §2）。该稿方向正确，但规范内部仍有多处自相矛盾与未定义语义（见新规划文档 §3），尚不能直接当作可执行语言规范。

### 9.2 经验教训（写入新项目约束）

1. **验收标尺决定架构**：用「做出一个 DRPG Demo」验收，必然长出 DRPG 专用内核；必须用「同一编译器 + Runtime 跑通五种不同规则体系，且 Runtime 不含任何玩法原语」验收。
2. **先定语言语义，再写第一个示例**：示例要受语言约束，不能反过来用示例拉扯语言。
3. **内容与规则必须在文件与类型两层物理隔离**：内容包只能含事实，规则文件不能含具体数值/文案；编译器用关系签名强制检查。
4. **表现层不进核心语言**：核心只输出状态投影、可用动作、事件流；终端/视口是适配层。
5. **Compiler 不是解析器**：没有 AST、类型合一、安全域、分层、依赖图、IR 的「DSL」，本质是配置格式。
6. **不要用低代码编辑器掩盖语言能力不足**：界面能补的是输入方式，补不了语义缺失。
7. **文档不能作为事实来源**：所有完成度结论必须附可复跑的命令与结果；`STATUS.md` 的失实是典型教训。
8. **不为兼容旧概念保留错误设计**：迁移的是可验证的工程思想（表达式、事务、RNG、存档），不是旧语法与旧编辑器。

---

## 10. 归档与删除清单

- **完整快照归档至** `archive/legacy-drpg-maker-2026-12-26.zip`（压缩包内为原 `legacy-drpg-maker-2026-12-26/` 目录，含全部旧源码、文档、测试、截图、IDE 插件与 `docs/next/` 评审稿），附归档说明；仅作历史证据与对照，**不再维护、不参与新项目构建**。
- **从工作根目录删除**：`index.html`、`chalk.js`、`play.js`、`js/`、`css/`、`scripts/`、`editors/`、`tests/`、旧 `README.md`、旧 `docs/` 内容。
- **保留**：`.workbuddy/`（项目记忆，已由根 `.gitignore` 忽略）与新审查文档 `docs/archive/plans/LEGACY-REVIEW.md`、新项目文档；IDE/扫描器临时缓存（`.codeartsdoer/`、`.security/`）不属于项目资产，可清理并由工具自动重建。
- **新项目自** `src/` + `docs/spec/` + `tests/` 起建，与归档物理隔离。
