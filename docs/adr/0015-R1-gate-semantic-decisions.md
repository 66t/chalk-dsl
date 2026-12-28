# ADR-0015（R1 前置）：集合效果范围、save.load revision、PHASE 去留

- 状态：Accepted（项目方确认：2026-12-27；三项决定全部批准）
- 相关：AR-04、AR-06、AR-08；规范 v0.1-draft 的 O-2、O-3、O-4、O-7、O-17；文档 4 §6、文档 7 §3、文档 9、文档 13 §3.6/§3.7

## 背景

R1 门禁要求先拍板三件事，否则实现者会在编码期各自发明语义：

1. **AR-04**：三个案例需要“按查询结果批量修改”和“存在则更新、不存在则插入”，但 R1 是最小纵切，规范 v0.1-draft 目前只有单行 `add`/`del`/`set`。
2. **O-17**：`save.load` 是“替换当前实例状态”的写方法，但加载后 `revision` 是保留存档值还是生成新实例值没有定义；这会影响 `expectedRevision`、游标、重放与审计。
3. **O-7**：`PHASE` 是候选一等原语，但三案例均已用存档表 + 规则 + 操作表达；保留它会带来隐式状态、自动推进顺序、存档字段与迁移分支。

## 决定 1（AR-04 / O-2 / O-3 / O-4）：R1 只做单行效果，明确禁止隐式累加/upsert

- R1 的 `EFFECTS` 只允许规范 v0.1-draft 已定义的单行 `add`/`del`/`set`。
- **`add` 键已存在必须失败**（`E_EFFECT_KEY_EXISTS`，错误码名以 R1 错误码表冻结为准）：不得覆盖、不得累加、不得当作 upsert。
- **`set` 必须恰好命中 1 行**；0 行报 `E_EFFECT_NO_MATCH`，多行报 `E_EFFECT_MULTI_MATCH`。
- **`del` 必须恰好命中 1 行**（按功能键）；0 行报 `E_EFFECT_NO_MATCH`。
- **同一操作内，同一 `(表, 功能键)` 只能被一个效果写入**；重复写入报 `E_EFFECT_CONFLICT` 并回滚（不定义“最后一次 set 生效”之类的顺序语义）。
- **数量为 0 的行不会自动删除**；模型若要删除，必须显式 `del`。
- **集合效果（按查询结果对多行 set/del）与 upsert 不进入 R1**。R2 启动前必须另立 ADR 冻结其语义；候选约束是“声明式、基于同一事务快照、目标行不重叠、不引入循环/过程体”，但该候选**未在本 ADR 批准**，不得据此提前实现。
- R1 验收口径：购买案例首次购买成功；同一玩家已有该物品时再次 `BuyItem`，必须得到显式效果错误（或由模型前置条件返回 `UNAVAILABLE`），**绝不允许隐式把数量相加**。

## 决定 2（O-17 / AR-06）：`save.load` 保留存档中的 revision，不生成新 revision

- `save.load` 是“替换活动实例”，成功后的 `revision` **等于存档中保存的 revision**，不是 `当前 revision + 1`。
- `save.load` 替换实例后，活动的 `instanceId` 必须变为新实例标识；响应必须返回 `instanceId` 与 `revision`。
- `save.load` 仍属于写方法：调用前必须校验 `expectedRevision` 与当前活动实例匹配；不匹配报 `E_STALE_REVISION` 且不改变任何状态。
- `save.load` 本身不追加到动作日志；加载后动作日志恢复为该存档内的日志，后续成功的 `command.execute` 从存档 revision 继续 `+1`。
- 游标与幂等键必须绑定 `(workspaceId, instanceId, revision)`（或等价的实例标识）；换实例后旧游标失效，避免不同实例同 revision 造成误读。
- 理由：存档保存的是“该状态在 revision R 的快照”；保留 R 使状态—revision—日志三者对齐，重放/审计可直接比较。若改成新 revision，会在同一实例历史上制造与日志不对应的版本号。

## 决定 3（O-7 / AR-08）：v0.1 删除内置 `PHASE`

- **不设 `PHASE` 关键字/一等原语**：没有隐式“当前阶段”，没有提交后自动推进顺序，存档格式不包含 `phase` 字段。
- 阶段由模型用普通存档表表达，例如 `BattleState(battle, phase, activeSide, activeActor, turn)`，由 `REQUIRES`/规则/约束检查、由 `EFFECTS` 显式更新。
- 理由：三个案例已验证可表达；删除后事务顺序唯一（`REQUIRES → WHERE → EFFECTS → 重新派生/约束`），无隐式阶段推进规则，存档/迁移/重放少一类分支。
- 若未来证明必须有阶段原语，须另提 ADR 及三案例反例，不得在实现中私自恢复。

## 代价与风险

- R1 的重复购买会显式失败，而不是“自动叠加”；这是有意的严格语义，业务若需要累加，须等 R2 集合效果 ADR 或由模型以额外状态表/多步操作表达。
- 任务扣除与多目标技能在 R1 不能原子完成，属于 R1 范围外；R2 前必须补齐 ADR，否则不得开工相关案例。
- 删除 `PHASE` 后，模型作者需要自己维护阶段表与推进操作；R3 模板可封装此模式，但 v0.1 不内置。
- 保留存档 revision 意味着不同实例可能拥有相同 revision 数值，客户端必须以 `instanceId` 区分；相关 API/游标必须显式携带。

## 验证

- R1：`BuyItem` 首次成功；重复购买返回稳定效果错误或 `UNAVAILABLE`，状态与日志不变；同一操作重复写同一行报 `E_EFFECT_CONFLICT`；`set/del` 0 命中与多命中负例。
- R1：`save.load` 后 revision 等于存档值、`instanceId` 变化；旧游标失效；`expectedRevision` 不匹配时 `E_STALE_REVISION` 且状态不变；后续命令 revision 从存档值继续递增；重放通过。
- R1：装载器拒绝 `PHASE` 声明（未知/不支持关键字诊断），存档格式不含 phase，含 phase 的旧存档按“不支持/需迁移”处理，不静默忽略。
- 若上述任一项失败，回到本 ADR 重开评审，不得在测试中弱化断言。

## 批准后需同步（2026-12-27 已同步）

- `docs/archive/spec/CHALK-SPEC-v0.1-draft.md`：O-2/O-3/O-4/O-7/O-17 标注已决，删除 PHASE 条款，新增 `save.load` revision 条款（v0.1-draft4）；
- `docs/research/04-EXECUTION-SEMANTICS.md`、`13-HOST-API-AND-CLIENT-MAPPING.md`、`05-TECHNICAL-ARCHITECTURE.md` 去掉 phase 字段；
- `docs/research/07-PROTOTYPE-AND-PHASE-PLAN.md` 固定 R1 不含集合效果/PHASE；
- `docs/research/10-ADVERSARIAL-REVIEW.md` 更新 AR-04/AR-06/AR-08 状态。
- 注意：同步完成不等于 R0 通过；R0 仍须完成参考研究（R0-8）与独立评审/签字。
