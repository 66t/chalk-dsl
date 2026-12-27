# R0 文档 5：语言与解释器技术架构

> 状态：R0 工作稿 v0.1（2026-12-26）
> 对应计划：R0-5、企划书 §4.1、§4.8–§4.13
> 硬约束：C1 解释器直解，无编译器阶段、无 IR/字节码/目标代码/编译产物文件。

---

## 1. 架构原则

【建议】

1. **单一语义内核**：语言语义只由 `core/modules/sema/interp/runtime/persist` 定义；CLI、Workbench、MCP 不得复制。
2. **单一执行入口**：唯一对外语义入口是 Host API（`src/host`）；三端只调用它。
3. **装载与运行分离**：装载产出一个**仅存在于内存**的 `LoadModel`；运行直接遍历其中的已标注 AST。
4. **数据与规则分离**：静态表（内容包）与存档表（存档）物理分离；派生关系不持久化。
5. **失败可诊断**：任何层失败都返回结构化错误，不把未捕获异常抛给客户端。
6. **确定性优先**：求值、排序、日志、序列化都定义稳定顺序；不读时钟/环境作为语义输入。
7. **零第三方运行时依赖（核心）**：Node.js 内置模块即可；Workbench/MCP 若需依赖必须 ADR 批准并锁版本。
8. **R0 不锁定语法**：架构只依赖语义分层，不依赖具体关键字/标点。

---

## 2. 逻辑管线

```
源文件（.chalk 模块）+ 内容包（.chalkc 数据）
        │  （仅 Host API 的 workspace 读取；客户端不得直接读）
        ▼
[1] Lexer          源码 → Token{kind, text, literal, file, line, col}
        ▼
[2] Parser          Token → AST（保留源码区间 span）
        ▼
[3] Module Resolver 模块图 + 导入导出 + 命名空间 + 循环检测
        ▼
[4] Expander        模板/宏展开（装载期、卫生、有界）→ 纯声明 AST + 来源链
        ▼
[5] Semantic Analyzer
        │  符号表、名称/arity、类型推导、查询纯度、规则安全域、
        │  依赖图+SCC+分层、静态约束、诊断
        ▼
[6] Interpreter Loader  → LoadModel（仅内存）
        │  表/视图/规则分层/约束/操作/命令/阶段/依赖图/证明索引
        ▼
[7] Runtime
        │  静态存储（只读）、存档存储（草稿+提交）、派生缓存、
        │  事务执行器、确定性 RNG、动作日志、证明/不可用解释、diff
        ▼
[8] Host API（唯一语义入口）
        ├─ workspace：open/validate/describe/revision
        ├─ query：只读查询（分页/截断/列类型）
        ├─ command：dryRun/execute（expectedRevision/requestId）
        ├─ analyze：prove/explainUnavailable/impact
        └─ save：list/inspect/verify/save/load/migrate/replay
        │
        ├──────────────┬─────────────────┐
        ▼              ▼                 ▼
[9a] CLI        [9b] Workbench     [9c] MCP Server
```

【约束】[6] 不是编译产物：不写盘、不被其他进程读取、不定义可执行格式；[7] 不解释字节码，直接遍历 `LoadModel` 中已标注的 AST/求值结构。

---

## 3. 各层职责与输入输出

| 层 | 为什么存在 | 输入 | 输出 | 主要错误 |
|---|---|---|---|---|
| Lexer | 把文本变成带位置的 token | 源文本 | Token 流 | `E_LEX_*` |
| Parser | 建立表面语法树并保留 span | Token 流 | AST | `E_PARSE_*` |
| Module Resolver | 确定每个名字属于哪个模块 | 多文件 AST | 模块图/导入绑定 | `E_MOD_*` |
| Expander | 在语义分析前实例化模板/宏 | 模块 AST | 纯声明 AST + 展开来源 | `E_EXPAND_*` |
| Semantic Analyzer | 保证程序有意义且可判定 | 纯声明 AST | 标注 AST + 符号表 + 分层 + 依赖图 | `E_SEM_*`/`E_TYPE_*` |
| Interpreter Loader | 把已标注声明组织成运行时查表结构 | 标注 AST + 符号表 | `LoadModel`（内存） | 内部（通常不应失败） |
| Runtime | 执行查询/规则/事务并维护状态 | `LoadModel` + `State` + 请求 | 结果/新状态/日志/证明 | `E_*`/`UNAVAILABLE` |
| Persist | 存档格式、校验、迁移、重放 | `State`/存档文件 | 存档/新状态/差异 | `E_SAVE_*`/`E_MIGRATION_*` |
| Host API | 三端唯一语义入口与稳定 JSON 契约 | 请求对象 | 结构化响应 | 统一错误结构 |
| CLI/Workbench/MCP | 人/脚本/AI 的交互面 | 用户/客户端输入 | 展示/协议响应 | 客户端错误 |

【待决】Expander 与 Parser 的边界（见文档 4 §2）：方案 A 先解析出模板 AST 再展开；方案 B 宏作为语法前展开。建议 A。

---

## 4. 内存装载模型（LoadModel）

【建议】`LoadModel` 是解释器内部结构，不是可序列化产物：

```
LoadModel = {
  languageVersion, systemVersion, contentPack,
  modules: {
    name -> { exports, imports, files, declarations }
  },
  types: {
    name -> { kind: 'entity' | 'enum' | 'int' | 'float' | 'bool' | 'string',
              values?, ownerModule }
  },
  relations: {
    name -> {
      kind: 'static-table' | 'save-table' | 'view' | 'rule' | 'query-derived',
      columns: [{ name, type, nullable: false }],
      keys: [{ columns, primary? }],
      defaults?, constraints?,
      ownerModule,
      sourceSpan?
    }
  },
  tables: {
    name -> { storage: 'static' | 'save', schemaRef, checks, defaults }
  },
  views: {
    name -> { schemaRef, queryAst, dependsOn: [relationName...] }
  },
  strata: [ Layer ],
  rules: [ {
    id, name, headRel, headVars, bodyGoals: [GoalAst],
    stratum, scc, provenance: { file, line, col, expandedFrom? }
  } ],
  constraints: [ { id, name, bodyGoals, span } ],
  operations: {
    name -> {
      params: [{ name, type }],
      requires: [GoalAst],
      where: [BindingAst],   // 有向无环绑定；可能含随机请求
      effects: [EffectAst],  // add/del/set on save table
      span
    }
  },
  commands: {
    verb -> { params, operation, argMapping, span }
  },
  depGraph: {
    edges: [{ from, to, kind: 'positive'|'negative'|'aggregate'|'query'|'effect' }],
    reverse: { ... }
  },
  proofIndex: { relation -> [ruleId...] },
  sourceIndex: { id -> SourceSpan }
}
```

【建议】

- `relation` 统一表/视图/规则/查询结果，避免三套类型检查；
- `rules` 按层组织并保留 SCC 信息；`strata` 只需引用层内规则；
- 查询 AST 在 `views.queryAst` 与规则/操作中的查询目标中保留，运行期直接遍历；
- `depGraph` 与 `proofIndex` 用于求值顺序、impact、prove，不参与编译；
- 所有 AST 节点带 `id`/`span`，诊断与证明可回指源码/模板调用点。

【事实】现有 `src/chalk/compiler.js` 把 AST 整理为内存对象（代码内部称 IR）。R1 将其职责并入 `src/interp/model.js`，取消 `Compiler`/`IR` 命名，并扩展上述内容（企划书 §4.8）。

---

## 5. 运行时结构

【建议】

```
Runtime = {
  load: LoadModel,
  staticStore: Map<relation, Rows>,      // 装载后只读
  saveStore: Map<relation, Rows>,        // 权威可变状态
  rng, revision, instanceId, actionLog,
  derivedCache: { revision, strataResults, viewCache },
  limits: { evalSteps, resultRows, expandNodes, ... }
}
```

【建议】模块：

| 模块（建议路径） | 职责 |
|---|---|
| `interp/query-eval.js` | 查询 AST 直接遍历求值；Scan/Filter/Join/Aggregate/Sort/Limit/Union/Exists/In/Scalar |
| `interp/rule-eval.js` | 按层求最小不动点；证明构建；冲突检测 |
| `runtime/tx.js` | `REQUIRES/WHERE/EFFECTS` 事务执行、草稿、提交/回滚、约束检查 |
| `runtime/rng.js` | 确定性 PRNG；草稿状态；日志 |
| `runtime/proof.js` | 证明树/DAG、不可用解释、impact |
| `persist/save.js` | 存档序列化/反序列化/校验和/契约校验 |
| `persist/migrate.js` | 迁移链与每跳校验 |
| `persist/replay.js` | 动作日志重放与逐步比对 |
| `host/*` | 三端统一 API、分页、revision、错误映射、会话/工作区 |

【待决】`query-eval` 与 `rule-eval` 的求解器是否共享同一目标求值循环：建议共享关系扫描/连接基础设施，但规则求值有 SCC 迭代与证明需求，查询求值有 SQL 操作符语义；共享底层，不强行合为一个函数。

---

## 6. 外部边界：Host API 与三端

【建议】

- **Host API 契约**（详见文档 13）：所有请求/响应有稳定字段；错误含错误码/消息/定位；写操作带 `expectedRevision` 与 `requestId`；查询分页/截断；所有输出带 `revision`。
- **CLI**：薄封装，支持 `--json`；不实现任何规则逻辑；只做参数解析、调用 API、打印结果。
- **Workbench**：只作为 Host API 客户端；不解析 CHALK、不读 `.chalk`/`.chalkc`/存档；数据变更只通过 `command.execute`；revision 变化使缓存失效。技术形态已由 D11 选定 **本地 Web（B）**（ADR-0011 Accepted，2026-12-27）：本地 Host 提供受限 HTTP/JSON-RPC，前端仅调用本地 Host API；R2 前续验项见文档 11。
- **MCP Server**：独立进程（建议 stdio），协议层 + 工具/资源/提示词 + 审计；只调用 Host API；默认只读、写需显式开启并逐次确认；不暴露 shell/文件/网络；对输入内容做提示注入防护。D12/D13 见 ADR。

【约束】三端不得出现 `require('../chalk/...')` 直接调用内核的路径；依赖方向只能是 客户端 → Host API → Runtime。

---

## 7. 项目结构与依赖方向

【建议】目录（与企划书 §4.12 一致）：

```
src/
  core/       lexer.js ast.js parser.js diagnostics.js
  modules/    resolver.js expander.js
  sema/       analyzer.js types.js stratify.js deps.js
  interp/     model.js query-eval.js rule-eval.js
  runtime/    runtime.js store.js tx.js rng.js proof.js evaluate.js
  persist/    save.js migrate.js replay.js
  host/       api.js workspace.js session.js errors.js pagination.js
  mcp/        server.js tools-read.js tools-write.js resources.js prompts.js audit.js
  cli.js
workbench/    （D11 选定本地 Web 客户端，R2 起建设）
tests/        （现有 61 项回归 + conformance/golden/host/mcp/workbench）
examples/     buy-item/ battle/ quest/（新三案例）+ 旧示例回归
```

【建议】依赖方向 DAG：

```
core → modules → sema → interp → runtime → persist → host → {cli, mcp}
                                                   └→ workbench（经 host 协议/本地子进程）
```

【约束】

- 反向依赖不允许（例如 host 不得被 runtime 导入）；
- `src/core/modules/sema/interp/runtime/persist/host/mcp` 不出现游戏示例名或玩法常量；
- 核心运行时零第三方依赖；MCP 若采用官方 SDK 需单独 ADR 评估（默认先用内置 `node:readline` + JSON-RPC 实现）；
- 测试不依赖网络；外部参考研究不进入运行时。

---

## 8. 关键设计取舍与理由

| 决策点 | 选择 | 理由 | 代价/风险 |
|---|---|---|---|
| 解释方式 | AST 直接遍历（无字节码） | C1 约束；语义优先、调试/证明直接对应源码；R1 见效快 | 性能低于编译/字节码；需基准与上限控制；R4 可做缓存优化但不引入 IR |
| 查询实现 | 内存关系求值器（非 SQL 引擎嵌入） | 统一类型/证明/确定性；零依赖 | 复杂 SQL 优化有限；需自实现 JOIN/聚合正确性 |
| 规则求值 | 分层 + SCC 最小不动点 | 唯一模型、可判定终止、可解释 | 表达力受限（不能否定递归等）；由案例验证足够 |
| 元编程 | 装载期模板/宏展开 | 不破坏终止性与安全；无运行期 eval | 语法扩展能力有限；需处理卫生与溯源 |
| 静态/存档 | 物理分离 | 存档小、可校验、内容可替换 | 存档契约/迁移需设计；现有代码要重构 |
| 三端 | 唯一 Host API | 防语义漂移、统一安全边界 | 多一层协议；需一致性测试 |
| 存储 | 内存 + JSON 存档（初版） | 单机单实例、可读、易测 | 大规模性能有限（v0.1 非目标）；格式需版本化 |

---

## 9. 性能与可扩展性（v0.1 边界）

【建议】

- 目标规模：教学/独立游戏/原型级规则集（几十张表、数千行静态内容、数百条规则/操作）；不承诺帧级或 MMO 规模；
- 必需索引：等值列索引（至少主键/功能键）；
- 求值上限与分页保护；
- R4 可做半朴素求值与缓存失效（同一黄金测试证明结果一致）；
- 性能基准记录在测试中，不设硬性门槛直到 R4；任何对上限的放宽不得改变语义。

【估算】R1 纵切（表/查询/规则/操作最小闭环）预计 4–6 周核心开发（不含 R0）；完整 M+ 仍以企划书 §3.3 的 34–35 人月为规划基线。

---

## 10. 测试与证据策略

【建议】

1. **规范条款 ↔ 测试编号**：规范每段示例带 `SPEC-*` 编号，conformance 测试逐字解析/检查/运行；
2. **正例 + 反例**：每个错误码至少一正一反；
3. **黄金文件**：查询结果、证明摘要、存档、diff、重放结果稳定序列化后比对；
4. **Host API 契约测试**：分页、revision、错误结构、dry-run 不改状态；
5. **MCP 协议/安全测试**：握手、schema、只读不改状态、写审批、过期 revision、路径逃逸、提示注入样本；
6. **三端一致性测试**：同一输入在 CLI/Host API/MCP/Workbench 后端结果同构；
7. **静态扫描**：核心代码无游戏名/玩法常量；
8. **回归**：现有 61 项测试在 R1 迁移时保留或明示替换理由。

---

## 11. R0–R1 交接清单

【建议】R1 开工前必须冻结/确认：

- [ ] D2–D14 的 ADR（见 `docs/adr/`）；
- [ ] 规范 v0.1-draft 的语义章（表/查询/规则/操作/执行/错误码）；
- [ ] 三案例语义稿通过评审；
- [ ] Host API 草案（文档 13）冻结最小方法集；
- [ ] 测试映射草案：验收项 A1/A5/A6/A15 → R1 测试文件；
- [ ] 确认 `src/chalk/*` 到新目录的迁移映射与回归保留策略。

【待决】是否保留旧 `.chalk`/`.chalkc` 文件语法作为兼容层：建议 R0 不承诺兼容，R1 先实现新语义；若成本低再提供迁移/兼容（D10 相关）。

---

## 12. 结论

【建议】本架构在 C1 约束下可落地：

- 前端与语义分析在装载期完成全部可判定检查；
- `LoadModel` 仅为内存结构，解释器直接遍历查询/规则/操作 AST；
- Runtime 以事务与确定性为核心；
- Host API 统一三端，Workbench/MCP 是纯客户端/协议适配层；
- R0 不写代码，R1 以最小纵切验证架构假设。
