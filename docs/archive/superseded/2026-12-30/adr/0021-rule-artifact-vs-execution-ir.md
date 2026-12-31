# ADR-0021：规则制品 vs 执行中间表示；`Rule` 作为统一的一等结构

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

- 状态：**Suspended（挂起待复核，2026-12-30 方向校正）**；原 Accepted（2026-12-29，项目负责人经 0.2 决策门 D-02「先修订后接受」批准）
- 修订：2026-12-29 按 [16-RULE-DATA-MODEL.md](../research/16-RULE-DATA-MODEL.md) v1（D-01 六类 kind、D-03/D-08）修订 kind 与关系边枚举，原「四构件作 kind 取值」改为「四构件是 0.1 语法载体，语义 kind 统一为六类」；修订记录见文末。
- 相关：[CHARTER.md](../../../../CHARTER.md) §4、[ADR-0001](../../../../adr/0001-C1-interpreter-not-compiler.md)、[ADR-0020](../../../../adr/0020-v0.1-review-goal-realignment.md)、[CHALK-0.2-PLAN.md](../../../history/CHALK-0.2-PLAN.md)、规范 SCO-01、规范勘误 E-14
- 性质：**厘清边界与确立结构概念**；不改 v0.1 冻结语义、不改 Host API、不改错误码、不新增语法

## 问题

1. 立项理念要求「规则即数据结构」（像 SQL 的 `CREATE TABLE` 建表那样，声明产出确定的规则结构）。但 ADR-0001 的边界写作「不允许任何『只是内部中间表示、但仍称编译产物/可落盘/可缓存到文件』的设计；`LoadModel` 仅内存、不可序列化为执行产物」，字面上把**一切**可落盘/可序列化的结构化表示都封死，使「规则作为数据结构」无法落地（CHARTER §7 C1）。
2. 0.1 的规则语义分散在 `RULE` / `VIEW` / `CONSTRAINT` / `OPERATION` 四个构件上，没有统一的规则结构、种类（kind）维度、规则间关系与组合算子；这使规则修饰与组合无法成为一等语义（C5），也让「有效值来源解释」缺少承载结构。

## 选项

- **A. 维持 ADR-0001 字面边界**：任何结构化表示都不得落盘、不得成为制品，「规则数据结构」只能停留在概念文档里。
  - 代价：公理 A 被架空；规则制品与「配置/代码」的差别无法在工程上体现；0.2 规则数据模型只能交付「纸面模型」。
- **B. 按用途二分：允许规则制品，禁止执行 IR；并把 `Rule` 定为统一的一等结构**（起点：把「结构化表示」按用途拆开，仅禁止执行用途）：
  - **规则制品（declarative artifact）**：`.chalk`、`.chalkc`、规范化后的规则元模型（Rule Metamodel）——可落盘、可组合、是权威源。
  - **执行中间表示（execution IR）**：字节码、指令流、可缓存到文件的执行产物——**禁止**。
  - `Rule` 用统一五元组承载：Identity / Subject / Applicability / Meaning(kind) / Composition；`RULE`/`VIEW`/`CONSTRAINT`/`OPERATION` 是 0.1 的语法构件（其语义映射到六类 `Meaning.kind`：`FACT / DERIVE / MODIFY / GATE / INVARIANT / EFFECT`，见 16 号 §1.1），0.1 四构件语义不变。
- **C. 允许执行 IR/字节码缓存**：与 ADR-0001 的立项决定（项目方明确「不要编译型」）冲突，不采纳。

## 决定

采用 **B**：

1. **边界澄清（修订 ADR-0001「边界」一节的适用范围，不撤销其决心）**：
   > 禁止把任何中间表示序列化为**执行用途**的产物（字节码、指令流、可缓存执行体）；`LoadModel` 仍仅内存、不得作为执行产物落盘。源码、内容包与规范化后的**规则制品/规则元模型**作为声明与权威源，本就允许落盘、检查与组合——它们不是执行产物。
2. **`Rule` 作为统一的一等结构**：五元组 + `Meaning.kind` 单一权威六类（`FACT / DERIVE / MODIFY / GATE / INVARIANT / EFFECT`，16 号 §1）+ 规则间有类型关系边（`depends_on / derives / modifies / overrides / excludes / blocks / constrains / combines_with`，16 号 §3）+ 组合策略（`policy` 9 值 + `stacking`/`lifecycle`/`when`，16 号 §1.2/§5）+ Definition / Instance / Result 三层分离。语义确定性以七项检查清单约束（语法、引用、类型、种类、组合方式、求值顺序、不猜意图）。
3. **落地节奏**：本 ADR 确认后，0.2 交付 L1（规则元模型规范草案 + 基准案例逐例标注）；L2（内存态类型化结构）与 L3（语言语法）仍须另立 Accepted ADR，不写入 0.2 交付承诺。

## 理由

- 保留 ADR-0001 的真实意图（解释器直解、语义可回指源码、无编译产物与产物版本问题），同时解开对「规则制品」的误伤。
- 规则数据结构不需要执行 IR 也能成立：它描述**语义结构**（规则有什么要素、彼此什么关系、如何组合），不描述**执行指令**。
- 0.1 四构件仍原样保留，只是其语义经单一 kind 目录归一（16 号 §1.1），0.1 冻结语义与测试无需改动，属纯增量概念。

## 代价与风险

| 风险 | 应对 |
|---|---|
| 被误读为「开了 IR 后门」 | 守门不变：规范 SCO-01、形态扫描（`src/` 无 compiler/IR/bytecode/artifacts）、回滚 `LoadModel` 不落盘；任何执行产物提案一律拒绝 |
| `Rule` 结构过度设计，倒逼冻结面 | 0.2 只做 L1 概念；每增一类 kind 或算子须有基准案例支撑；L2/L3 后置 |
| 「规则元模型」与「规范条款」两张皮 | 元模型是条款的**结构化读法**，冲突时以规范为准；不新增可观察行为 |
| 术语漂移（元模型 / 制品 / IR 混用） | 按 CHARTER §6 术语统一表强制口径 |

## 验证

- `node scripts/run-all.js --with-verify` 全绿（本 ADR 为概念澄清，不应改变任何计数）；
- `node scripts/scan-no-game-terms.js` → `hits=0`（`src/` 无新产物与游戏术语）；
- 装载/运行后工作区无新增文件；`src/` 无 `compiler`/`bytecode`/IR 执行路径（SCO-01 复核）。

## 变更影响

- 文档：`CHARTER.md` §4/§7（C1 处置）、`CHALK-0.2-PLAN.md`（0.2 主线与交付物）、ADR-0001 末尾补一条指向本 ADR 的适用范围说明。
- 规范：不改条款；仅追加勘误 **E-14**（RULE-01 顺序措辞澄清，与本 ADR 并列本轮文档决策）。
- 实现：无改动。

## 修订记录（2026-12-29，D-02 先修订后接受）

| 项 | 原文本 | 修订后 | 依据 |
|---|---|---|---|
| kind 口径 | 「`RULE`/`VIEW`/`CONSTRAINT`/`OPERATION` 作为 kind 取值」 | 四构件是 0.1 语法载体；`Meaning.kind` 统一为六类 `FACT/DERIVE/MODIFY/GATE/INVARIANT/EFFECT`，映射见 16 号 §1.1 | 0.2 决策门 D-01（六类单一权威目录）、[16 号](../research/16-RULE-DATA-MODEL.md) v1 |
| 关系边 | 7 项（depends-on / modifies / references / constrains / excludes / overrides / combines-with） | 8 种 `RelationEdge`（`depends_on/derives/modifies/overrides/excludes/blocks/constrains/combines_with`），见 16 号 §3 | 16 号 v1 §3（补 `derives`/`blocks`，`references` 并入 `depends_on`） |
| 组合算子 | 泛称「组合算子」 | `policy` 9 值闭合 + `stacking`/`lifecycle`/`tie_break`/`when` 字段；静态消歧与错误码提案见 17 号 | 16 号 §1.2/§5、[17 号](../research/17-RULE-STATIC-DISAMBIGUATION.md)（D-03/D-08） |
| 状态 | Proposed | Accepted（2026-12-29） | 0.2 决策门 D-02；`DECISION_LOG.md` |

修订未改变 ADR-0021 的原决定（边界划分：规则制品可落盘、执行 IR 禁止）；仅把结构枚举与 0.2 P-1 定稿对齐。
