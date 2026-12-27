# R0 文档 8：参考项目研究（首批 + 第二批，时间盒内）

> 状态：R0 工作稿 v0.5（2026-12-27 整改：修正覆盖声明，补五组覆盖矩阵与借鉴等级/决策映射），**R0-8 方案 A 时间盒定向研究已执行；本稿不是五组全覆盖，部分 P0/P1 未检索、部分原文未获取；R0-8 收口仍需项目方/独立评审确认**
> 对应计划：R0-8、企划书 §7；「五组项目」定义见需求文本 A 第 422–441 行
> 方法：仅记录本轮通过网络检索/可核对页面确认的内容；未核实项明确标「待核实」或「未获取原文」，不编造。2026-12-27 追加一轮定向检索/抓取（R-1、R-4、R-8、R-11、R-12、R-13、R-14），对仍无法取得原文的来源只保留页面可证事实。
> 统一模板（企划书 §7）：① 它是什么 ② 解决了什么问题 ③ 核心机制 ④ 对本项目可借鉴 ⑤ 不适用/风险 ⑥ 与 CHALK 边界 ⑦ 验证方式 ⑧ 结论。

---

## 0. 本轮已核实来源

| 编号 | 来源 | 核实程度 |
|---|---|---|
| R-1 | Ben Sowell 个人页（Cornell，`https://www.cs.cornell.edu/~sowell/`）：列出 SGL 相关论文与演示，含 *SGL: A Scalable Language for Data-Driven Games*（SIGMOD 2008 demo），并给出 `2008-SIGMOD-Games-Demo.pdf`、`2009-CIDR-Declarative.pdf`、`2008-Sandbox-Declarative.pdf`、`2009-SIGMOD-Games-Tutorial.pdf` 四个 PDF 链接；页面说明 SGL 是让游戏开发者脚本化角色行为的声明式语言、按标准数据库技术优化设计 | 2026-12-26 与 2026-12-27 页面全文抓取成功；PDF 链接已定位，但 `web_fetch` 对 PDF 未返回正文，论文正文未读 |
| R-2 | Model Context Protocol 官方站点 `https://modelcontextprotocol.io/specification/latest`（显示 Version 2026-07-28）与 `2026-07-28/changelog`、`basic/transports/stdio`、`basic/versioning`、`basic/patterns/mrtr`、`server/tools` | 2026-12-26 web_fetch 成功，页面原文核实；另 `schema/2025-11-25/schema.json` 从官方 GitHub 仓库抓取成功 |
| R-3 | Ludii 论文 *Ludii -- The Ludemic General Game System*（arXiv:1905.05013；abs 页与 ar5iv HTML 全文 `https://ar5iv.labs.arxiv.org/html/1905.05013`） | 2026-12-26 读取摘要与正文前半（定义、游戏表示、状态表示、对 GDL 的批评）；完整推理/实现细节仍未读完 |
| R-4 | VGDL 教程 *Tutorial I: Video Game Description Language (VGDL)...*（IEEE CIG 2015，DOI 10.1109/CIG.2015.7317661）；补充 R-14 `schaul/py-vgdl` README | 摘要级；R-14 README 全文抓取成功 |
| R-5 | SQLite 架构资料（VDBE 为 SQL 编译后的字节码虚拟机） | 二手资料一致；官方文档本轮未抓取，需补官方链接 |
| R-6 | Datalog 语义条目（ScienceDirect Topics: Datalog Programs，EDB/IDB、最小不动点） | 搜索摘要确认（条目级） |
| R-7 | Datalog± 与分层否定（Calì/Gottlob/Lukasiewicz, JWS 2012） | 搜索摘要确认（摘要级） |
| R-8 | Inform 7 官网（`https://inform7.com/`）与 Writing with Inform 文档（`https://inform7.com/book/WI_1_1.html` 及 Chapter 19 规则书页面） | 2026-12-26 抓取首页与 Chapter 19 目录/部分章节正文；2026-12-27 重试 WI 19.1/19.6/19.7 仍只返回导航，正文未获取 |
| R-9 | Alloy 官网首页（https://alloytools.org/） | 2026-12-26 全文抓取；语言语义/文档正文未读 |
| R-10 | Potassco 官网（https://potassco.org/）与 The Potassco Guide（https://potassco.org/guide/） | 2026-12-26 全文抓取；clingo 语义细节仅到 Guide 概述/目录级 |
| R-11 | PostgreSQL 19 文档：51.4 The PostgreSQL Rule System、51.5 Planner/Optimizer；另抓取 4.2.7 Aggregate Expressions（`sql-expressions.html`）与 9.22 Aggregate Functions（`functions-aggregate.html`） | 51.4/51.5 于 2026-12-26 全文抓取；4.2.7/9.22 于 2026-12-27 抓到页面但输出截断，未在输出中看到空集聚合明确条款 |
| R-12 | Apache KIE/Drools 官网首页与 Drools 组件页（`https://www.drools.org/`、`/drools/`）；Drools User Guide 8.44.0.Final；Drools Rule Engine 页面（`https://docs.drools.org/latest/drools-docs/drools/rule-engine/index.html`） | 2026-12-26 官网与指南首页抓取成功；2026-12-27 抓取 Rule Engine 页，核实五组件与 Agenda 排序描述；具体 salience/冲突策略清单仍未取得官方原文 |
| R-13 | CLIPS 官网首页（https://clipsrules.net/） | 2026-12-26/27 首页抓取成功；尝试 `documentation/v642/bpg642.html` 返回 404，冲突消解策略未核实 |
| R-14 | `schaul/py-vgdl` README（`https://github.com/schaul/py-vgdl`、`raw.githubusercontent.com/schaul/py-vgdl/master/README.md`） | 2026-12-27 全文抓取成功；README 指向 VGDL 2.0 与 java-vgdl，并给出 PyVGDL 目标与特性原文 |

【未核实清单（区分两类）】

- **已检索但未获取原文**：SGL 论文全文；VGDL 原始论文全文；Alloy/ASP 形式语义细节；Drools/CLIPS 具体冲突消解与优先级条款；PostgreSQL 空集聚合官方明确条款；Inform 7 19.1/19.6/19.7 正文；MCP 安全最佳实践官方条款；TADS 3 等 P2 项目。
- **尚未检索（backlog，不当作已研究）**：Prolog、Soufflé、RBG、Jess、PDDL/Event Calculus、宏/模板语言组（Lisp/Racket、Scala 3、Template Haskell、Rust 宏、Julia）、Inform 6/TADS 3/LambdaMOO/Evennia、Machinations/BoardGame.io/OpenSpiel、LLVM/Lua/Wasm/JVM/BEAM、Navicat/DataGrip/DBeaver/SQLite 可视化工具、AI 编程代理工具使用与权限；完整清单与状态见 §8.1。

在补之前，未获取原文或未检索的内容**不进入结论**，也不作为设计事实引用。2026-12-27 时间盒内已尝试官方/项目页直取与定向检索；仍未获取原文的项按方案 A 保留缺口、缩小结论。

---

## 1. SGL（A Scalable Language for Data-Driven Games）

### ① 它是什么

【事实】Cornell 数据驱动游戏项目的一门声明式语言，用于编写角色行为（"a declarative language called SGL that allows game developers to script character behavior"）；相关成果包括 SIGMOD 2008 演示论文《SGL: A Scalable Language for Data-Driven Games》、Sandbox 2008《Declarative Processing for Computer Games》、CIDR 2009《From Declarative Languages to Declarative Processing in Computer Games》（来源 R-1 页面论文列表）。

### ② 解决了什么问题

【事实（摘要级/页面原文）】SGL 被描述为游戏项目中的声明式语言，用于脚本化角色行为，并“carefully designed so that it can be optimized using standard database techniques”；Sowell 页面称其研究聚焦于为 SGL 应用开发高效查询处理算法，项目目标是构建面向电子游戏与大规模模拟的可扩展架构（来源 R-1，2026-12-27 复核）。

### ③ 核心机制

【未获取原文/待核实】已定位 R-1 页面上的 4 个 PDF 链接（`2008-SIGMOD-Games-Demo.pdf`、`2009-CIDR-Declarative.pdf`、`2008-Sandbox-Declarative.pdf`、`2009-SIGMOD-Games-Tutorial.pdf`），但 `web_fetch` 对 PDF 未返回可读正文；2026-12-27 定向检索也未取得可读全文（项目旧地址 `cs.cornell.edu/database/games/` 现跳转到 Cornell DB Group 通用主页，无 SGL 专题内容）。其语法、数据模型、增量求值/查询处理细节仍属**未获取原文**，不填入结论。

### ④ 对本项目可借鉴（暂定）

【建议】
- 验证「声明式规则 + 关系数据 + 数据库式求值」在游戏行为中可行；
- 思考规则求值如何与关系代数/查询优化结合（对应 R4 的索引/半朴素求值）；
- 提醒：SGL 页面称其可用标准数据库技术优化；其论文中的具体机制未获取原文。CHALK 受 C1 约束不设编译阶段，只借鉴「声明式 + 关系求值」思想，不照搬其优化/实现路径。

### ⑤ 不适用/风险

【建议】若 SGL 的语言边界是“角色行为脚本”，它可能不覆盖操作事务/存档分离/三端 API；需读论文确认，不可直接套用。

### ⑥ 与 CHALK 边界

【建议】SGL 属参考研究，不进入运行时，不影响语义；CHALK 以操作事务与静态/存档分离为差异点。

### ⑦ 验证方式

- [x] 定位 SIGMOD 2008 demo / CIDR 2009 等 4 个 PDF 链接（来源 R-1）；
- [x] 2026-12-27 时间盒内再次尝试定位/抓取全文：仅有页面原文与 PDF 链接，PDF 正文未获取；按方案 A 记录缺口，不将摘要级信息写成机制事实；
- [ ] （后续/backlog）取得论文原文后记录语法样例与求值模型，对照 CHALK 文档 3/4。

### ⑧ 结论（暂定）

【建议】保留为「关系/声明式游戏规则」方向的首要参考；**已核实范围仅限项目页面陈述**（声明式、角色行为、面向标准数据库技术优化、高效查询处理研究），不引用其未读论文中的语法/实现细节。

---

## 2. Ludii（Ludemic General Game System）

### ① 它是什么

【事实】Ludii 是一个通用游戏系统（General Game System），以 **ludeme**（高层、易理解的游戏概念）的组合来描述游戏；论文 arXiv:1905.05013（来源 R-3 摘要与正文）。

### ② 解决了什么问题

【事实】论文称其目标是让游戏描述具备通用性（generality）、可扩展性（extensibility）、可理解性（understandability）与效率（efficiency）；面向 AI 研究、游戏设计、历史/教育等用途（来源 R-3 摘要）。

【事实】正文批评 GDL 式描述冗长难懂、实体与规则耦合、修改棋盘尺寸需要在多处改动（来源 R-3 正文）。

### ③ 核心机制（已读正文部分）

【事实】正文将游戏描述为三元组 `<Players, Equipment, Rules>`：
- `Players = <{p0..pk}, F>`，其中 `F ∈ {Alternating, Simultaneous, Realtime}`；
- `Equipment` 由容器（containers，对应图的顶点/边）与组件（components）组成；
- `Rules` 包含 `Start` 动作序列等；
- 游戏状态除当前玩家外，由六个向量描述：`what`、`who`、`count`、`state`、`hidden`、`playable`（来源 R-3 正文前半）。

【待核实】ludeme 的具体类型系统、扩充/编译方式、推理实现与实验数据仍未读完，不作结论。

### ④ 对本项目可借鉴

【建议】
- “概念组合而非语言内置全部机制”的思路与需求 B（不内置游戏概念、用模板/规则组合）共鸣；
- 规则组织与可理解性（人类可读描述）值得参考；
- 借鉴其“概念库可扩展”但避免把大量固定游戏概念塞进 v0.1。

### ⑤ 不适用/风险

【建议】Ludii 聚焦桌面/棋盘类通用游戏描述与 AI 对弈，其“ludeme 概念库”可能很重；CHALK 不做游戏概念库内置，而是以表/规则/查询/模板表达。

### ⑥ 与 CHALK 边界

【建议】仅作规则组合/概念设计参考；不照搬其内置概念集合。

### ⑦ 验证方式

- [x] 阅读 arXiv:1905.05013 摘要与 ar5iv 正文前半（定义、游戏/状态表示、对 GDL 的批评）；
- [ ] 继续读全文（尤其 ludeme 组合语法、扩展方式与推理实现）；
- [ ] 摘录 2–3 个 ludeme 组合示例与 CHALK 模板/规则对照。

### ⑧ 结论（暂定）

【建议】作为「组合与复用（方向 D）」和「游戏状态建模」参考：其「少量可组合概念 + 清晰状态向量」的设计值得对照；但未读完全文前不引用其推理/编译细节。

---

## 3. VGDL（Video Game Description Language）

### ① 它是什么

【事实（摘要级/项目 README）】VGDL 是用于 GVGAI 的通用视频游戏描述语言；IEEE CIG 2015 教程《Tutorial I: VGDL...》（DOI 10.1109/CIG.2015.7317661，来源 R-4 摘要）。【事实（R-14 README）】PyVGDL 是建立在 pygame 之上的高层视频游戏描述语言；README 称其目标是把游戏描述分解为两部分：1）接近人类语言、用于规定动态的非常高层描述，2）由预编程概念（动态、交互、控制）构成的本体（ontology）；程序员通过在本体中编写模块来扩展（1），游戏设计者可用这些组件快速组合新游戏而无需编程。

### ② 解决了什么问题

【事实（摘要级）】为 GVGAI 提供多种游戏的描述，使同一 AI 代理无需领域专用启发式即可玩多种游戏（来源 R-4 摘要）；R-14 README 列出经典示例（Space Invaders、Frogger、Zelda、Pacman 等简化版）及 bot 接口、MDP 转换、强化学习实验用途。

### ③ 核心机制

【事实（R-14 README）】PyVGDL 特性包括：2D 视频游戏设计的简单编程语言、语言解析器与文本关卡解析器、高层游戏构件本体（grid-based physics、含重力/摩擦的连续物理、stochastic events）、人类/机器人游玩接口、将游戏动态转换为 MDP 转移矩阵、自动生成局部/主观观测特征、PyBrain 强化学习接口等。

【未获取原文/待核实】SpriteSet/InteractionSet/TerminationSet 等具体组成及原始论文（R-4）全文未读；本轮只依据 README 原文，不把二手概述写成机制条款。

### ④ 对本项目可借鉴

【建议】
- 展示“描述游戏内容与交互”的 DSL 形态，及其面向 AI 的可计算性；
- 但 VGDL 偏 2D 街机式 sprite 交互，与 CHALK 的表/规则/事务目标不同。

### ⑤ 不适用/风险

【建议】若照搬其对象/交互专用词汇，会违反需求 B「不内置游戏专用概念」；CHALK 不采用其词汇表。

### ⑥ 与 CHALK 边界

【建议】参考研究；不进入 CHALK 语义。

### ⑦ 验证方式

- [x] 读取 py-vgdl 项目 README（R-14）并记录其目标与特性；
- [ ] （后续/backlog）获取 VGDL 原始论文/教程全文（R-4），核对 SpriteSet/InteractionSet/TerminationSet 等机制；
- [ ] 对比“内容/规则/状态”分离方式与 CHALK 静态/存档表模型。

### ⑧ 结论（暂定）

【建议】作为“游戏描述语言”对照：README 已证实其“高层描述 + 预编程概念本体/物理引擎”路线，含 sprite/2D 关卡/MDP 等面向视频游戏的概念；CHALK 走表/规则/事务路线，不内置游戏概念与物理引擎；原始论文机制细节仍待核实。

---

## 4. SQLite VDBE（对照：编译型执行管线）

### ① 它是什么

【事实（二手一致）】SQLite 将 SQL 语句转换为 VDBE（Virtual Database Engine）程序（字节码），由 VDBE 执行；架构包括 tokenizer/parser/code generator/VDBE/B-tree 等（来源 R-5 的二手资料，官方文档待补）。

### ② 解决了什么问题

【事实（二手）】把 SQL 编译为稳定的内存执行程序，统一查询/修改执行；便于优化与持久化引擎分离。

### ③ 核心机制

【待核实】指令集/寄存器式 VM/游标等细节需对照 SQLite 官方文档（`sqlite.org/opcode.html` 等）核实。

### ④ 对本项目可借鉴

【建议】
- 作为**反面对照**：项目方已明确 C1 不做编译型，因此 CHALK 不采用 VDBE 式字节码执行；
- 但其“前端做全部检查 → 运行时只做执行”的分层值得借鉴（对应 CHALK 装载平面/运行平面）；
- 其「字节码可由 EXPLAIN 观察」的可解释性目标，CHALK 以证明树/解释输出替代。

### ⑤ 不适用/风险

【建议】引入 VDBE 类字节码会违背 C1，且增加持久化产物与版本问题；不采用。

### ⑥ 与 CHALK 边界

【建议】仅架构对照，不引入其任何代码/格式。

### ⑦ 验证方式

- [ ] 补 SQLite 官方架构/opcode 文档链接与引用；
- [ ] 在文档 5 中加一段“为什么不用字节码 VM”的 ADR（C1 已定，记录代价）。

### ⑧ 结论（暂定）

【建议】确认 CHALK 采用 AST 直接解释，与 SQLite VDBE 路线不同；借鉴其前端/运行时分离与可解释性目标。

---

## 5. Datalog / 分层否定与最小不动点

### ① 它是什么

【事实（条目级）】Datalog 程序由一组规则组成，EDB 为给定事实关系，IDB 由规则定义；语义从 IDB 空集开始迭代应用规则直到不再产生新元组（最小不动点）；无否定子目标时保证终止（来源 R-6 摘要）。

【事实（摘要级）】Datalog± 讨论存在量词头与分层否定在可处理查询应答中的扩展（来源 R-7 摘要）。

### ② 解决了什么问题

【建议】提供声明式规则的唯一最小模型语义、与书写顺序无关、可分层处理否定。

### ③ 核心机制

【建议】正规则最小不动点 + 分层否定（被否定关系在低层完全求值）+ 安全域限制。

### ④ 对本项目可借鉴

【建议】
- 直接采用「正向递归 + 分层否定 + 最小不动点」作为 RULE 语义（文档 3）；
- 用 SCC/分层检查否定与聚合（文档 3 §3.5）；
- 安全域检查避免无界变量。

### ⑤ 不适用/风险

【建议】纯 Datalog 没有操作事务、数据修改、聚合与 SQL 查询表面；CHALK 需要在其上叠加操作事务/查询/类型/约束，并避免递归中算术造新值导致不终止。

### ⑥ 与 CHALK 边界

【建议】Datalog 仅作为规则语义来源之一；CHALK 的 `OPERATION`、`COMMAND`、静态/存档分离、类 SQL 查询不是 Datalog 的。

### ⑦ 验证方式

- [ ] 补经典 Datalog 教材/论文来源（如 Abiteboul/Hull/Vianu 或分层否定经典定义）；
- [ ] 在规范 v0.1-draft 中把分层/安全域/终止性条款写成可测试规则，并给正反例。

### ⑧ 结论（暂定）

【建议】规则内核沿用 Datalog 式分层最小不动点；R1 先实现正向 + 比较/算术绑定 + 分层否定，R2 加聚合。

---

## 6. Model Context Protocol（MCP）

### ① 它是什么

【事实】MCP 是连接 AI 应用与外部数据/工具的开放协议，使用 JSON-RPC 2.0；服务器提供 Tools / Resources / Prompts 三类核心能力（来源 R-2，官方 2026-07-28 规范页）。

### ② 解决了什么问题

【建议】为 AI 客户端与服务器提供统一协议，避免每个工具自定义集成；通过工具 schema 与资源/提示词让模型可发现、可调用。

### ③ 核心机制

【事实（2026-07-28 规范页）】
- 最新修订 2026-07-28 为无状态协议：移除 `initialize` 握手与协议级会话，每请求用 `_meta` 携带协议版本与能力；服务器 MUST 实现 `server/discover`；结果必须带 `resultType`（`complete` / `input_required`）。
- 2025-11-25 及更早为 legacy（`initialize` 握手）；双年代服务可按 `server/discover` 探测兼容。
- stdio：客户端启动子进程，stdin/stdout 按行分隔 JSON-RPC（消息不得内含换行），stderr 写日志。
- 工具：`inputSchema`/`outputSchema`（JSON Schema 2020-12 默认）、`structuredContent` + `content` 文本；工具注解视为不可信；官方建议 human-in-the-loop。
- 工具确认：2026-07-28 引入 MRTR，服务器在 `tools/call` 返回 `InputRequiredResult` + `inputRequests`（如 `elicitation/create`）；`requestState` 必须防篡改/重放。

### ④ 对本项目可借鉴

【建议】
- 用 Tools/Resources/Prompts 三层封装 Host API（文档 12）；
- 工具 schema 化、结构化输出、分页/截断；
- 写操作显式用户确认：按官方 2026-07-28 使用 MRTR + `elicitation/create` 与完整性保护的 `requestState`；不支持 elicitation 的宿主不开放写工具（文档 12 §6.2）。

### ⑤ 不适用/风险

【建议】MCP 只解决协议，不解决语义/权限模型；路径/提示注入/审批需本项目自行设计（文档 12 §6）；不能因为“AI 友好”就暴露任意文件/脚本工具。

### ⑥ 与 CHALK 边界

【建议】MCP Server 是 Host API 的协议适配层，不改变语言语义。

### ⑦ 验证方式

- [x] 通过官方站点核实最新稳定规范修订号与 Tools/Resources/Prompts/确认相关条款（2026-12-26 核实 latest=2026-07-28，已记入 ADR-0013）；
- [ ] 做 `server/discover`、每请求 `_meta`、工具 schema 最小原型（R3，不早于 Host API 契约冻结）；
- [ ] 写安全用例（注入、路径、过期 revision、未确认写、篡改/过期 `requestState`）。

### ⑧ 结论（暂定）

【已决】采用 MCP 作为 AI 接口（D12/D13，ADR-0012/0013 Accepted，2026-12-27）；协议基线锁定 2026-07-28；先只读后受控写，stdio 优先。

---

## 7. 第二批参考（已抓取官方页面；多为页面级核实）

> 本节只记录来源页面直接陈述的内容；机制细节未从官方文档正文核实的，一律标「待核实」。

### 7.1 Inform 7

①【事实】官网：Inform 是用于创作 interactive fiction 的编程语言，使用自然语言语法，借鉴语言学与 literate programming 的思想；2006 年 4 月创建，2022 年 4 月开源（来源 R-8）。

②【建议】解决的问题：让作者用接近自然语言的表述书写交互式小说规则，降低非程序员的写作门槛。

③【事实（Chapter 19 规则书页面级）】Writing with Inform 第 19 章为 Rulebooks；可核实到小节包括：19.1 On rules、19.2 Named rules and rulebooks、19.3 New rules、19.4 Listing rules explicitly、19.5 Changing behaviour of rules、19.6 Sorting and indexing of rules、19.7 Preamble、19.8 New rulebooks。页面说明规则可命名并放入规则书；动作有 check / carry out / report 规则书；规则可按 before / after / instead of / not listed 显式排序，并存在 rule-ranking 使更具体的规则覆盖较不具体的规则（来源 R-8）。

【未获取原文/待核实】19.1、19.6、19.7 在 2026-12-26 与 2026-12-27 两次抓取均只返回导航无正文；room/thing 等内建概念与编译流程未读，不写入结论。

④【建议】可借鉴：面向作者的可读性目标、示例驱动文档；但 CHALK 的目标读者同时是人和 AI，需要**可判定的精确语义**，不能采用自然语言歧义。

⑤【建议】不适用：Inform 7 面向交互式小说领域且内建游戏/叙事概念，与需求 B「不内置游戏专用概念」冲突；其自然语言表面也不适合 SQL 式关系查询。

⑥ CHALK 边界：仅作为「可读性/面向作者」对照，不引入任何语法或内建概念。

⑦ 验证：已读 Chapter 19 目录与 19.2–19.5/19.8 页面级内容；2026-12-27 重试 19.1/19.6/19.7 仍未取得正文；内建概念、编译流程章节未读（backlog）。

⑧【建议】结论：保留「可读性」目标；其「规则书 + 显式排序 + 具体优先」是产生式式规则组织，与 CHALK「分层最小不动点、与书写顺序无关」不同，不采用自然语言语法与领域内建库。

### 7.2 Alloy

①【事实】官网：Alloy 是开源的语言与软件建模分析器；最新版本 Alloy 6.2.0（2025/01/09）；模型查找引擎为 Kodkod；Alloy 6 增加可变状态、时序逻辑与配套求解器、改进的 Visualizer（来源 R-9）。

②【建议】解决的问题：对软件模型做形式化建模与**有界**自动分析（寻找反例），发现设计漏洞。

③【待核实】Alloy 的 bounded scope 语义、模型查找与时序语义细节未读官方文档正文。

④【建议】可借鉴：约束反例/诊断的可视化思路；约束校验失败时给出反例而非仅报错，对 Workbench「为什么不可用/哪条数据违反约束」有启发。

⑤【建议】不适用：Alloy 依赖 SAT 式有界模型查找与分析器求解，结果依赖 scope；CHALK 需要确定性的分层最小不动点与可复现执行，**不引入求解器/搜索语义**。

⑥ CHALK 边界：可在 R2 约束诊断中借鉴「反例 + 最小示例」呈现；语义不借用。

⑦ 验证：需读 Alloy 官方文档确认 bounded analysis 描述后再引用；当前仅作诊断呈现方向的建议。

⑧【建议】结论：借鉴反例诊断与可视化，不采用求解器语义；不影响冻结中的 CHALK 语义。

### 7.3 ASP / clingo（Potassco）

①【事实】Potassco 官网：提供 Answer Set Programming（ASP）开源技术；clingo 是 ASP 求解系统（来源 R-10）。Guide：ASP 是基于逻辑程序及其 **answer sets** 的声明式范式；clingo 输入语言包含 facts、rules、integrity constraints，并会对程序做 grounding；默认求一个 answer set，`0` 表示全部（来源 R-10 Guide）。

②【建议】解决的问题：以声明式方式建模组合问题，由求解器计算模型；支持非单调与约束。

③【事实/待核实】Guide 目录提到 multi-shot solving、heuristics、optimization 等章节（部分尚未写成）；其 choice rule、否定即失败、优化语句的具体语义本轮未读正文，标待核实。

④【建议】可借鉴：integrity constraint 的「约束排除」表达、grounding 前做安全域检查的思路与 CHALK 安全域检查相近。

⑤【建议】不适用：ASP 的非单调 answer set 语义与模型搜索、choice/optimization 会破坏 CHALK 规则「唯一、分层、最小不动点、与书写顺序无关」的确定性目标；不纳入 RULE 内核。

⑥ CHALK 边界：仅作规则语义反面对照（非单调/多模型 vs 分层最小不动点）。

⑦ 验证：需读 Guide「Basics」「Language」正文核对 grounding/answer set 描述；当前不作实现细节引用。

⑧【建议】结论：不采用 ASP 语义；保留约束语法与 grounding 前检查的启发。

### 7.4 PostgreSQL Rule System 与 Planner/Optimizer

①【事实】文档 51.4：PostgreSQL 的 rule system 用于定义 views 与处理 ambiguous view updates；历史上行级实现已于 1995 年移除，现在保留的是**查询重写**（query rewriting），位于 parser 之后、planner/optimizer 之前；输入输出都是 query tree，重写可视为一种宏展开（来源 R-11）。文档 51.5：planner/optimizer 负责生成执行计划，评估不同计划（如扫描/连接策略）并选择代价较低者（上一轮抓取；细节以官方页为准）。

②【建议】解决的问题：让用户用声明式 SQL 表达「要什么」，由系统重写视图并选择物理执行计划。

③【事实】重写不改变 query tree 的表示层级，属于宏展开；优化计划是查询树之外的选择（来源 R-11）。

④【建议】可借鉴：**语义层与执行策略分离**——查询结果由关系语义确定，优化器只改变代价不改变结果；CHALK 同样应做到优化（如索引/求值顺序）不得改变查询/规则结果。

⑤【建议】不适用：PostgreSQL 的 view update 通过重写规则处理；CHALK 的状态变更必须走显式 `OPERATION`/`COMMAND` 事务，**不允许**通过视图/查询修改绕过事务检查（对应 SPEC 事务边界）。

⑥ CHALK 边界：仅借鉴分层与语义/计划分离；CHALK 是 AST 直接解释（C1），不实现 SQL 重写器或 planner。

⑦ 验证：本轮已核实 51.4 原文；51.5 的 plan/scan/join 细节仅作方向引用。2026-12-27 另抓取 4.2.7 Aggregate Expressions 与 9.22 Aggregate Functions：确认页面存在聚合表达式语法、聚合函数表以及聚合忽略 null 等描述；但两次输出均截断，**未在已取得内容中看到空集聚合返回行数的明确官方条款**，故 O-5（空集聚合）仍作为项目语义决策（已确认 A），不声称由 PostgreSQL 原文验证。

⑧【建议】结论：确认「优化不得改变语义」与「视图不可隐式写」；不引入查询重写/planner 架构。

### 7.5 Drools / Apache KIE

①【事实】官网：Apache KIE（incubating）是业务自动化开源技术集合，包含 Drools、OptaPlanner、jBPM、Kogito、SonataFlow；文档版本 10.2.0（来源 R-12）。

【事实】Drools User Guide 8.44.0.Final 首页：Drools 是专注于智能自动化与决策管理的项目集，最著名的是提供**前向链接与后向链接推理的规则引擎**（forward-chaining and backward-chaining inference-based rule engine）及 DMN 决策引擎；规则引擎是构建专家系统的基础构件（来源 R-12 指南页）。

【事实（2026-12-27，Drools Rule Engine 官方页面）】页面列出规则引擎五组件：Rules、Facts、Production memory、Working memory、Agenda；Agenda 被描述为“Location where activated rules are registered and sorted (if applicable) in preparation for execution”，并写明“When rule conditions are met, the Drools rule engine activates and registers rules in the agenda, where the Drools rule engine then sorts prioritized or conflicting rules in preparation for execution”。页面还描述 stateless/stateful KIE session、truth maintenance、`modify` 等（来源 R-12 rule-engine 页）。

②【建议】解决的问题：面向企业业务规则/流程的自动化平台（官网定位）；规则引擎将事实匹配结果送入议程排序后执行。

③【事实/未获取原文】官方 Rule Engine 页确认存在 Agenda 对“prioritized or conflicting rules”的排序描述；但具体 salience 属性、冲突消解策略清单或 load-order 等条款**未在已抓取页面中出现**；定向检索仅得二手博客（不作为依据）。规则匹配算法（如 Rete）与具体策略条款标「未获取原文/待核实」。

④【建议】仅作「产生式规则系统存在议程/优先级与冲突排序」的类别对照（该点已由官方页确认）；CHALK 明确不对规则加优先级/书写顺序依赖，而用分层与封闭关系确保唯一结果；Drools 的具体冲突策略不照搬、不引用。

⑤【建议】不适用：Drools 面向通用业务规则与事件/流程，体量和概念集远超 CHALK v0.1；不纳入借鉴实现。

⑥ CHALK 边界：仅类别对照，不引入其规则优先级语义。

⑦ 验证：2026-12-27 已取得 Drools Rule Engine 官方页面（五组件/Agenda 排序）；具体 conflict resolution/salience 条款仍待官方原文（backlog）。

⑧【建议】结论：保留「无规则优先级、无顺序依赖」取舍；已证实 Drools 使用 Agenda 排序/处理冲突规则，作为类别对照；具体策略细节未获取原文，不作引用。

### 7.6 CLIPS

①【事实】官网：CLIPS（C Language Integrated Production System）1985–1996 年由 NASA Johnson Space Center 开发；是规则式编程语言，用于构建专家系统及其他「启发式解法比算法解法更易实现维护」的程序；C 编写、跨平台，1996 年起为公有领域软件（来源 R-13）。

②【建议】解决的问题：以产生式规则表达启发式专家知识。

③【未获取原文/待核实】CLIPS 的冲突消解策略（如 depth/breadth/lex/MEA 等）本轮未从官方文档核实：2026-12-27 重试官网只取得首页简介，尝试 `documentation/v642/bpg642.html` 返回 404；定向检索仅得二手内容（不作为依据），不写入结论。

④【建议】可借鉴：规则可读性与规则引擎工具链经验；但 CHALK 面向确定性游戏规则，不采用专家系统的启发式/冲突消解执行模型。

⑤【建议】不适用：产生式系统、专家系统推理与 CHALK 关系/事务语义不同。

⑥ CHALK 边界：仅类别对照。

⑦ 验证：2026-12-27 仍未取得 CLIPS 官方文档冲突消解章节原文（官网文档路径 404）；列为 backlog，后续再补。

⑧【建议】结论：不作语义借鉴；保留「无冲突消解策略」的确定性取舍；CLIPS 具体策略未获取原文，不作事实引用。

---

## 8. 覆盖矩阵、研究缺口与 R0 后续补齐清单（时间盒）

【事实】企划书 §7.2 给出 P0/P1/P2 研究清单（P0/P1 必做、P2 按需）；§7.2 要求每项结论带「借鉴等级 + 理由 + 对本项目决策的影响」，§7.3 进一步要求回答 9 问并映射到 D1–D14、解释器装载模型、Host API、查询、元编程、执行、验证。「五组项目」的原始定义在**需求文本 A 第 422–441 行**（第一组游戏描述语言与游戏机制模型、第二组规则引擎与逻辑语言、第三组交互世界与游戏规则系统、第四组语言工程与执行引擎、第五组游戏系统模拟与经济规则），**不在企划书 §7**。

【事实】本轮（含 2026-12-27 方案 A 定向研究）实际完成的是 **12 个来源的页面级/摘要级整理**（§0、§1–§7），**不是五组全覆盖，也不是所有 P0/P1 已完成**。下表如实列出覆盖状态；未覆盖项列入 backlog，是否接受该缩小口径由项目方/独立评审决定。

### 8.1 五组 × 计划清单覆盖矩阵

| 组别（需求 A） | 计划 §7.2 项目 | 本稿状态 | 证据/说明 |
|---|---|---|---|
| 第一组：游戏描述语言与游戏机制模型 | GDL | **未检索（backlog）** | 无来源记录，不进入结论 |
| 同上 | Ludii / Ludeme | 已分析（摘要/正文前半） | R-3；未读完整推理细节 |
| 同上 | VGDL | 页面/摘要级；原文未获取 | R-4、R-14；原始论文全文未获取 |
| 同上 | RBG（Regular Boardgames） | **未检索（backlog）** | 无来源记录 |
| 同上 | PDDL / Event Calculus | **未检索（backlog）** | 计划 §7.2 列为 P1，当前无来源记录 |
| 第二组：规则引擎与逻辑语言 | Prolog | **未检索（backlog）** | 计划 P0，当前无来源记录 |
| 同上 | Datalog | 摘要级（二手） | R-6/R-7；官方文献未抓取 |
| 同上 | Soufflé | **未检索（backlog）** | 计划 P0，当前无来源记录 |
| 同上 | CLIPS | 首页级；冲突策略未获取原文 | R-13；文档路径 404 |
| 同上 | Drools | Rule Engine 页（五组件/Agenda 排序）；具体策略未获取原文 | R-12 |
| 同上 | Jess | **未检索（backlog）** | 无来源记录 |
| 同上 | ASP | 官网/指南概述级；形式语义未读 | R-10 |
| 同上 | Alloy | 官网首页级；语义/文档正文未读 | R-9 |
| 第三组：交互世界与游戏规则系统 | Inform 7 | Chapter 19 目录/部分章节；19.1/19.6/19.7 正文未获取 | R-8；两次重试只返回导航 |
| 同上 | Inform 6、TADS 3、LambdaMOO、Evennia | **未检索（backlog）** | P2 按需；当前无来源记录 |
| 第四组：语言工程与执行引擎 | SQLite | 二手资料（VDBE 为字节码 VM）；官方文档未抓 | R-5；仅作 C1 反面对照 |
| 同上 | PostgreSQL | 51.4/51.5 + 4.2.7/9.22 页面部分；空集聚合条款未获取 | R-11；O-5 为项目决策 A，不称由其条款验证 |
| 同上 | LLVM、Lua、Wasm、JVM、BEAM | **未检索（backlog）** | P2 按需；仅作 C1 反面对照 |
| 第五组：游戏系统模拟与经济规则 | Machinations、BoardGame.io、OpenSpiel | **未检索（backlog）** | P2 按需；本组当前覆盖 **0 项** |
| 横切/工具 | MCP 官方规范与参考实现 | 官方规范 2026-07-28 已核实；参考实现/SDK 未检索 | R-2；D13 依据 |
| 同上 | MCP 安全与 AI 工具设计（官方安全最佳实践、不可信内容/提示注入） | 安全最佳实践未获取官方条款；AI 代理权限未检索 | 计划 P0；部分概念进入文档 12，但**不作为已核实安全标准引用** |
| 同上 | 宏/模板语言组（Lisp/Racket、Scala 3、Template Haskell、Rust 宏、Julia） | **未检索（backlog）** | 计划 P1；D4 元编程边界待补依据 |
| 同上 | Navicat、DataGrip、DBeaver、SQLite 可视化工具 | **未检索（backlog）** | 计划 P1；Workbench IA 仅按通用数据库工具经验与 D11 决策，不称已研究这些产品 |
| 同上 | AI 编程代理工具使用与权限 | **未检索（backlog）** | 计划 P1；MCP 权限边界待补依据 |

### 8.2 借鉴等级与决策影响汇总（对应 §7.3 第 8/9 问）

> 说明：表中「借鉴等级」按计划 §7.2 的四级口径（直接借鉴/思想借鉴/有限借鉴/不建议采用；原文不足时标「暂不能判定」）。理由仅基于已读来源；未读原文的机制不用于结论。

| 来源 | 借鉴等级 | 理由（基于已核实范围） | 对应决策/影响 |
|---|---|---|---|
| SGL（页面级） | 思想借鉴 | 页面确认「声明式脚本角色行为 + 标准数据库技术优化」方向与关系/声明式路线一致；论文机制未获取 | D1（不照搬编译优化）、文档 3/4 关系求值方向 |
| Ludii（摘要/正文前半） | 思想借鉴 | ludeme 组合与状态向量提供组合可读性参考；CHALK 不内置游戏概念库 | D4、规则组合与模板设计（文档 3） |
| VGDL（摘要 + README） | 有限借鉴 | 高层描述 + 预编程概念本体/物理引擎适合对照，但会引入游戏概念/物理内置，与 CHALK 边界相反 | 反面边界对照（D4/D5、文档 2） |
| SQLite（二手） | 有限借鉴 | VDBE 是 SQL 编译后的字节码 VM，仅作执行形态对照；CHALK 明确 C1 不采用字节码 | D1、实现形态检查（§5.9-5） |
| Datalog（二手摘要） | 思想借鉴 | 分层否定/最小不动点支撑规则语义方向；具体实现未读 | 规则分层/最小不动点（文档 3、规范 §7） |
| PostgreSQL（页面部分） | 思想借鉴 | Rule System/Planner 页面可对照查询/规则边界；空集聚合条款未取得原文 | 查询/规划对照；O-5 为项目决策，不由其验证 |
| Inform 7（部分章节） | 有限借鉴 | 规则书组织/可读性可参考；显式排序/具体优先与 CHALK 顺序无关语义相反 | 规则可读性参考，不采用源码顺序覆盖（规范 §7.2） |
| Alloy（首页级） | 暂不能判定 | 仅核实首页定位，形式语义未读 | 约束/不变量验证（待补原文，不形成决定） |
| ASP（官网/指南概述） | 思想借鉴 | 逻辑程序/约束求解方向可对照；形式语义未读 | 规则/约束表达对照（文档 3，待补原文） |
| Drools（Rule Engine 页） | 有限借鉴 | 五组件与 Agenda 对 prioritized/conflicting rules 排序说明产生式系统复杂度；具体策略未获取 | 不引入数值优先级/salience（规范 §7.2），供规则组织对照 |
| CLIPS（首页级） | 暂不能判定 | 首页可确认是规则引擎/专家系统工具；冲突消解策略未获取原文 | 不采用产生式优先级；待文档核实 |
| MCP 官方规范（2026-07-28） | 直接借鉴 | 锁定版本、stdio/HTTP、Tools/Resources/Prompts、MRTR 写确认 | D12、D13、D14（文档 12/13） |
| MCP 安全最佳实践 | 暂不能判定 | 官方安全条款未获取；当前安全清单为项目自拟 | D12（待补依据） |
| MCP 参考实现/SDK | 暂不能判定 | 未检索 | D13（不引入 SDK 的取舍待评估） |

### 8.3 缺口/backlog 表

| 优先级 | 项目 | 目的 | 状态 |
|---|---|---|---|
| P0 | Prolog、Soufflé | 逻辑规则匹配/分层/实现借鉴 | **未检索**（backlog） |
| P0 | MCP 安全最佳实践、MCP 参考实现 | D12 威胁模型/D13 协议落地依据 | **未获取原文/未检索**（backlog） |
| P0 | SGL 论文全文（SIGMOD 2008 demo/CIDR 2009） | 关系/声明式游戏规则具体机制 | **已检索未获取原文**；仅 R-1 页面原文 |
| P1 | 宏/模板语言组（Lisp/Racket、Scala 3、Template Haskell、Rust 宏、Julia） | D4 元编程卫生性/展开期边界依据 | **未检索**（backlog） |
| P1 | GDL、RBG、PDDL/Event Calculus | 游戏规则形式化/动作与时间表达对照 | **未检索**（backlog） |
| P1 | VGDL 原始论文/教程全文 | 游戏内容/交互建模对照 | **已检索未获取原文**；摘要 + R-14 README 已读 |
| P1 | Inform 7 规则章节 | 规则组织/自然语言式规则可读性 | Chapter 19 目录与部分章节已核实；19.1/19.6/19.7 正文未获取 |
| P1 | Drools/CLIPS/Jess 冲突策略 | 验证「不加优先级」的取舍 | Drools 页面级/CLIPS 首页级；具体策略未获取；Jess 未检索 |
| P1 | ASP/Alloy | 非单调/约束/模型检查借鉴 | 官方页面已核实；形式语义正文待读 |
| P1 | PostgreSQL planner / SQL 语义 | 查询语义/空集聚合/优化边界 | 51.4/51.5 已核实；4.2.7/9.22 截断，空集条款未获取 |
| P1 | Navicat、DataGrip、DBeaver、SQLite 可视化工具 | Workbench 信息架构与交互借鉴 | **未检索**（backlog） |
| P1 | AI 编程代理工具使用与权限 | MCP 权限边界与 prompts 设计依据 | **未检索**（backlog） |
| P2 | Inform 6、TADS 3、LambdaMOO、Evennia | 世界对象/行动/事件/持久化/调度 | **未检索**（backlog） |
| P2 | Machinations、BoardGame.io、OpenSpiel | 经济流/状态转移/行动合法性/模拟 | **未检索**（backlog） |
| P2 | LLVM、Lua、Wasm、JVM、Erlang/BEAM | IR/VM 对照（说明 C1 差异） | **未检索**（backlog） |

### 8.4 后续研究规则

【建议】所有后续研究必须：记录可验证来源（URL/论文 DOI/章节）、区分「原文事实」与「我们的推断」、不把摘要级内容写成实现细节、逐项给出 §7.2/§7.3 的借鉴等级与决策影响。已标「未获取原文/待核实/未检索」的内容不得在 R1 设计/实现中当作事实引用。

---

## 9. 阶段结论（首批 + 第二批 + 2026-12-27 方案 A 定向研究）

【建议】

1. **方向验证**：SGL 项目页面确认“声明式语言脚本化角色行为 + 利用标准数据库技术优化 + 高效查询处理”的方向与 CHALK 的关系/声明式路线一致；论文全文未获取，因此仅作方向先例，不引用其语法/求值机制；CHALK 差异仍为不编译、静态/存档分离、操作事务与三端 Host API。
2. **规则组合**：Ludii 摘要与正文前半已确认其 `<Players, Equipment, Rules>` 三元组、ludeme 组合与六类状态向量；VGDL/PyVGDL README 确认“高层游戏描述 + 预编程概念本体/物理引擎”路线与 2D 游戏/MDP 取向。二者与 CHALK 的“模板/规则组合”有可读性与组合性共鸣，但 CHALK 不内置游戏概念库或物理引擎；未读全文部分不下结论。
3. **规则可读性与排序**：Inform 7 Chapter 19 已核实内容显示其规则书与显式排序/具体优先，属于顺序与优先级敏感的规则系统；2026-12-27 重试 19.1/19.6/19.7 仍未获取正文；CHALK 明确以分层最小不动点保证顺序无关，不照搬。
4. **规则语义**：Datalog 式分层最小不动点可直接作为 CHALK RULE 语义基础，但需叠加类型/查询/事务/约束（来源为条目/摘要级，教材/经典定义待补）。
5. **产生式规则对照**：Drools Rule Engine 官方页已确认五组件与 Agenda 对规则/冲突排序后执行；具体优先级/冲突策略未获取官方条款。CLIPS 仅首页简介，冲突策略未获取。结论：CHALK 不采用优先级/冲突消解执行模型。
6. **执行形态**：SQLite VDBE 作为编译型对照（二手资料），确认 C1 的直接解释路线是**有意取舍**，需在文档 5/ADR 中记录性能代价与上限控制。
7. **SQL 语义**：PostgreSQL 4.2.7/9.22 页面核实了聚合表达式/函数文档存在及部分描述，但空集聚合明确条款未在获取内容中出现；O-5 的空集语义是项目确认的语义决策（A），不冒充 PostgreSQL 原文。
8. **AI 接口**：MCP 的 Tools/Resources/Prompts 与 Host API 映射可行，但安全/确认/版本锁定必须单独设计（文档 12）。
9. **收口口径**：本版已完成方案 A 时间盒内的定向研究与缺口标注；所有「未获取原文/待核实」项不进入结论、不作为 R1 实现依据。R0-8 的最终收口（是否接受缩小的结论与 backlog）仍需独立评审/项目方确认；不得据此宣称 R0 门禁通过。
