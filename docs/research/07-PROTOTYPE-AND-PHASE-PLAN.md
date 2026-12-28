# R0 文档 7：最小可执行语言原型与阶段计划

> 状态：R0 工作稿 v0.1（2026-12-26）
> 对应计划：R0-7、企划书 §5.1–§5.3（R1 最小闭环）
> 硬约束：R0 不写 `src/` 生产代码；本文是 R1 的执行计划与验收设计，不是实现。

---

## 1. 目标

【建议】R1（W8–W16，第 16 周 Go/No-Go）要证明：

1. CHALK 语义可以在**解释器直解**形态下跑通一个端到端纵切；
2. 静态表/存档表/查询/规则/操作/约束/事务/回滚/存档/重放的最小闭环成立；
3. Host API 最小方法集冻结，CLI 可驱动；Workbench/MCP 尚未编码，但 API 契约能支撑它们；
4. 现有 61 项测试的回归策略与迁移路线明确。

【事实】企划书 §5.3 的 R1 WBS 为 R1-1…R1-10（核心骨架/表与存储/查询/规则/操作事务/Host API 最小/CLI JSON/存档重放/迁移与并发/回归与 Go/No-Go）。本文把它们按“纵切 milestone”重排，便于周度检查。

---

## 2. 最小纵切范围（R1 必须）

【建议】R1 只实现**案例一（购买物品）所需子集** + 必要基础设施：

| 能力 | R1 范围 | 不在 R1（后续阶段） |
|---|---|---|
| 词法/语法 | 候选 A（D10 已选定，SQL 风）的子集：`TABLE`/`SAVE TABLE`/`TYPE`/`ENUM` 基础、`RULE` 基础、`OPERATION` 三段、`COMMAND`、`CONSTRAINT`、`SELECT` 基础 | 模板/宏/模块（R3）、完整查询（R2）、PHASE（ADR-0015 Accepted：v0.1 不设内置 PHASE） |
| 类型 | `Int/Float/Bool/String` + 实体/枚举基础 | 单位/结构体/可选类型（不做） |
| 存储 | 静态存储只读 + 存档存储草稿/提交 | 半朴素/索引优化（R4 Should） |
| 规则 | 正原子、比较、算术绑定、否定、分层最小不动点、证明基础 | 聚合、递归查询（R2/R3） |
| 查询 | `SELECT/FROM/WHERE/ORDER BY/LIMIT` 基础；无 JOIN？ | JOIN/GROUP BY/HAVING/子查询/视图/UNION（R2） |
| 操作 | `REQUIRES/WHERE/EFFECTS`（add/del/set 单行）、约束、回滚；`add` 键冲突失败不累加；`set/del` 0 命中失败、`set` 多命中失败；同键重复写失败（ADR-0015 Accepted） | 集合效果、upsert（R2 前另立 ADR，R1 不实现） |
| 随机 | 无或最小整数随机（若 R1 需要） | 完整随机/回放（R2/R4） |
| 存档 | 序列化/加载/校验和/动作日志/重放单步；`save.load` 保留存档 revision、更换 `instanceId`（ADR-0015 Accepted） | 迁移链（R4） |
| Host API | `workspace.open/validate/describe`, `query`, `command.dryRun/execute`, `save/load`, `replay` | `prove/explain/impact` 完整（R2/R3）、MCP（R3/R4） |
| CLI | `validate`, `query`, `run --json`, `save`, `replay` 最小 | 全部命令与稳定输出（逐步补齐） |

【待决】R1 是否包含 JOIN：购买案例的查询验证只需单表 `Inventory` + 标量/规则；建议 R1 **不实现 JOIN**，R2 第一个工作包加入（与企划书 R2 一致）。若为了回归旧示例需要 JOIN，可仅实现等值内连接最简版本并标注实验性。

---

## 3. R1 里程碑与两周节奏

【估算】R1 共 9 周（W8–W16），按 4 个两周迭代 + 1 个缓冲/门禁周：

| 迭代 | 周 | 目标 | 退出证据 |
|---|---|---|---|
| R1-M0 准备 | W8 | 冻结规范 v0.1-draft 的 R1 子集；确定 `src/chalk` 迁移映射；建立测试编号 | 语法/语义子集清单；迁移映射表 |
| R1-M1 前端与装载 | W8–W9 | Lexer/Parser/AST/diagnostics/内存 LoadModel；`workspace.validate` | 正/反例解析测试；无文件产物（检查） |
| R1-M2 存储与规则 | W10–W11 | 表/键/类型；静态/存档存储；规则分层最小不动点；证明基础 | 规则测试；静态表只读拒绝测试 |
| R1-M3 操作事务 | W12–W13 | `REQUIRES/WHERE/EFFECTS`、约束、草稿/提交/回滚；`query` 基础 | 购买案例端到端正/反例；回滚零副作用测试 |
| R1-M4 存档/重放/CLI/Host | W14–W15 | 存档序列化/校验/加载；动作日志/重放；Host API JSON；CLI `--json` | 存读回环；重放一致；Host 契约测试 |
| R1-M5 回归与门禁 | W16 | 旧 61 项迁移/回归；性能基线；R1 验收报告；Go/No-Go | `docs/archive/phase-reports/R1.md`、Go/No-Go 签字 |

【待决】现有 61 项测试依赖旧语法与旧模型：R1 迁移策略三选：

- A：保留旧 `src/chalk` 分支不删，新增新内核并行，旧测试仍跑旧内核（短期稳，但双内核违背唯一语义来源，**不建议**）；
- B：把 61 项中仍符合新语义的改写为新测试，其余标注“被替代/废弃”并给出理由（建议）；
- C：重写 `tests/run.js` 从零覆盖新语义，旧测试只留作历史归档（风险高，可能丢失回归价值）。

建议 B，并在 R1-M0 产出逐条映射（保留/改写/废弃）。

---

## 4. 端到端验收脚本（R1 烟雾测试设计）

【建议】R1 验收至少跑通以下脚本（命令形式为未来目标，R0 不执行）：

```
# 1. 校验系统 + 内容包（静态表只读、类型、键、规则分层）
chalk validate examples/buy-item/system.chalk examples/buy-item/content.chalkc --json

# 2. 新建实例并查询初始状态
chalk run examples/buy-item/system.chalk examples/buy-item/content.chalkc \
  --new --seed 42 --command none --json

# 3. dry-run 成功与失败（不改变状态、不消耗随机）
chalk run ... --dry-run BuyItem --args '{"player":1,"item":1,"quantity":3}' --json
chalk run ... --dry-run BuyItem --args '{"player":1,"item":2,"quantity":1}' --json

# 4. 执行成功 / 执行 UNAVAILABLE / 约束回滚
chalk run ... --execute BuyItem --args ... --expected-revision 0 --json
chalk run ... --execute ... --expected-revision 1 --json
chalk replay ... --log <log.json> --json
```

【建议】通过判据：

- `validate` 成功退出码 0；错误输入退出码非 0 且 JSON 含 `code/file/line/col`；
- dry-run 前后 `revision` 不变、存档文件 hash 不变、RNG 状态不变；
- 执行成功：diff 精确匹配预期（gold 减少、Inventory 增加、revision+1）；
- UNAVAILABLE：状态/diff/日志无变化；
- 约束触发：`E_INVARIANT`，状态完全回滚；
- 重放：逐步结果码与最终存档 JSON 规范化后逐字节一致；
- 全程无任何编译产物文件生成（扫描工作区新增文件，只允许存档/日志）。

---

## 5. 原型要验证的架构假设（失败即调整）

| 假设 | 验证方式 | 若不成立的调整 |
|---|---|---|
| AST 直接遍历解释可满足 R1 性能/可维护性 | 每操作求值耗时/代码复杂度基线 | R4 增加缓存/求值优化；仍不引入字节码（C1） |
| 统一关系模型可同时承载表/规则/查询 | 规则与查询共享求值/类型代码行数与测试 | 若耦合过重，明确拆分但共享底层扫描，不复制类型系统 |
| 静态/存档分离不破坏现有能力 | 61 项迁移对照 | 调整存档契约/迁移策略，不回退到单 EDB |
| 模板/宏可后置到 R3 而不影响 R1/R2 架构 | R1/R2 无模板时依赖图/符号表接口预留 | 若符号表/名称解析需重写，提前在 R1 留扩展点 |
| Host API 最小集足以支撑 Workbench/MCP | R1 末用 mock 客户端调用契约 | 调整 API 分组/分页/revision 设计（R3 冻结前） |

---

## 6. 与 R0 验收的对应

【建议】R0 文档 7 需满足企划书 §5.2 的「实现形态」验收：明确不写代码、无编译产物、原型计划可执行。检查点：

- [x] 本文不含 `src/` 改动；
- [x] 明确解释器直解与无 IR/字节码；
- [x] 给出 R1 范围围栏、里程碑、验收脚本设计、失败调整；
- [ ] R1-M0 时补全测试映射（保留/改写/废弃逐条）；
- [ ] 第 16 周 Go/No-Go 前复估工期（若超 20% 触发 §5.12.9）。

---

## 7. 风险与缓解

| 风险 | 级别 | 缓解 |
|---|---|---|
| 语义缺口（集合效果/upsert/缺失语义）拖延 R1 | 高 | ADR-0015 Accepted（2026-12-27）：R1 只做单行效果、禁止隐式累加；集合效果/upsert 在 R2 前另立 ADR 冻结 |
| 旧测试迁移工作量大 | 中 | R1-M0 逐条映射；只保留有语义价值的测试；旧测试归档不删除 |
| Host API 设计过晚导致 CLI 返工 | 中 | R1-M1 先冻结方法名/响应结构草案；CLI 作为第一个客户端驱动 API |
| 性能不达标 | 中 | R1 只设基线不设硬门槛；R4 优化前先补齐语义正确性测试 |
| 用户/项目方新增需求（Workbench/MCP 细节） | 中 | 变更走 CR/ADR；R0 不编码则 R1 可吸收；R2 后冻结边界 |

---

## 8. 结论

【建议】R1 的目标不是“做完语言”，而是用最小纵切证明三件事：语义内核可解释执行、静态/存档/事务边界成立、Host API 可作为唯一入口。三者成立才进入 R2 查询层；不成立则在第 16 周按企划书 §5.12.9 做缩档/延期/回退决策。
