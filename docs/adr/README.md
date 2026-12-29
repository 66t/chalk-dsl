# CHALK 架构决策记录（ADR）

> 状态说明：`Accepted` = 项目方已确认；`Proposed` = R0 建议结论，待项目方批准确认；`Pending` = 尚未形成结论。
> 规则：每个 ADR 记录 问题 / 选项 / 决定 / 理由 / 代价与风险 / 验证方式 / 变更影响。
> 当前：ADR-0001…0018 与 ADR-0020…0024 共 **23 项 Accepted**（ADR-0001 为此前已确认；ADR-0002…0015 于 2026-12-27 经项目方确认；ADR-0016 为 R3 阶段冻结决策；ADR-0017/0018 为 R4 阶段只追加扩展与受控写决策；ADR-0020 为 2026-12-28 依领导复盘整改指示的项目定位/目标/研究议程决策；ADR-0021/0022 于 2026-12-29 经 0.2 决策门 D-02「先修订后接受」批准，ADR-0023 于同日经 D-05 批准，ADR-0024 于同日经 P-6 决策门批准）；ADR-0019（R5 严查：MCP 2026-07-28 协议一致性，勘误 E-11）仍为 **Proposed**，待项目方确认。R0 门禁口径：项目方明确「不需要外部签字，以可复跑自验跑通为准」，R0 报告状态为**自验通过（2026-12-27）**，`verify-r0.mjs` 实测 7/7；外部独立评审未进行（见 `docs/archive/phase-reports/R0.md`）。

| ADR | 决策 | 状态 | 备注 |
|---|---|---|---|
| 0001 | C1：解释器直解，不做编译型 | Accepted | 项目方已确认 |
| 0002 | D2：COMMAND 是否允许执行过程 | Accepted | 采用 A 纯输入请求（2026-12-27 确认） |
| 0003 | D3：查询与修改分离 | Accepted | 采用 A 查询纯，修改仅在操作 EFFECTS（2026-12-27 确认） |
| 0004 | D4：元编程边界 | Accepted | 采用 A 装载期卫生模板/宏/模块（2026-12-27 确认） |
| 0005 | D5：静态表/存档表模型 | Accepted | 采用 A 物理/命名空间分离（2026-12-27 确认） |
| 0006 | D6：数值语义 | Accepted | 采用 A 安全整数 + binary64（2026-12-27 确认） |
| 0007 | D7：并发与 revision | Accepted | 采用 A 单实例单写者 + revision（2026-12-27 确认） |
| 0008 | D8：验收口径 | Accepted | 采用 A 规范条款+测试+实跑证据（2026-12-27 确认） |
| 0009 | D9：旧路线 M5/M6 | Accepted | 采用 A 暂停等待 R0/R1（2026-12-27 确认） |
| 0010 | D10：语法外观 | Accepted | 项目方选定 **A（SQL 风）**（2026-12-27）；B 仅作对照 |
| 0011 | D11：Workbench 技术形态 | Accepted | 项目方选定 **B（本地 Web）**（2026-12-27）；无构建前端原型 + 44 项安全用例已实测并清理；R2 前续验项仍开放 |
| 0012 | D12：MCP 权限边界 | Accepted | 采用 A 默认只读 + 受控写逐次确认（2026-12-27 确认） |
| 0013 | D13：MCP 传输与协议版本 | Accepted | 采用 A stdio 优先；锁定官方 latest=2026-07-28（2026-12-27 确认） |
| 0014 | D14：三端关系 | Accepted | 采用 A 全部经唯一 Host API（2026-12-27 确认） |
| 0015 | R1 前置语义：集合效果范围、save.load revision、PHASE 去留 | Accepted | 三项全部批准（2026-12-27）：R1 只做单行效果不累加/upsert；save.load 保留存档 revision；v0.1 移除 PHASE |
| 0016 | R3：Host API v1 冻结 | Accepted | `API_VERSION='1.0'`，15 方法（新增只读 `workspace.list`/`analyze.impact`），信封 13 字段冻结；契约见 `docs/HOST-API-V1.md` |
| 0017 | R4：Host API 只追加扩展 | Accepted | `API_VERSION` 保持 `'1.0'`；追加 6 方法（`workspace.source`、`save.list`/`inspect`/`verify`/`migrate`、`analyze.prove`，总 21）；`impact` 追加字段；存档可选 `schemaVersion`；见 `HOST-API-V1.md` §3.4 |
| 0018 | R4：MCP 受控写与 Workbench 写门禁 | Accepted | MCP 写工具默认不注册，`--enable-write`/`CHALK_MCP_ENABLE_WRITE=1` 开启；逐次 `elicitation` + HMAC `requestState` + 一次性 nonce；审计/限额/注入标注；Workbench 默认只读、`--enable-write` + `confirm:true` 可写 |
| 0019 | R5 严查：MCP 2026-07-28 协议一致性（勘误 E-11） | Proposed | `server/discover` 改 `DiscoverResult`；每请求必填 `_meta`（缺 → `-32602`）；版本不符 `-32022`；缺 elicitation 能力 `-32021`；`initialize` `-32601` 并列支持版本；见 `0019-R5-mcp-protocol-conformance-erratum.md` |
| 0020 | v0.1 复盘整改：项目定位、目标层级与规则组合研究议程 | Accepted | 依 2026-12-28 领导复盘指示；以规则及其组合关系为研究核心，治理降为工程价值；新增 R6 BL-50…BL-55；**不改 v0.1 冻结语义**；见 `docs/CHALK-0.1-REVIEW-RECTIFICATION.md` |
| 0021 | 立项理念：规则制品 vs 执行中间表示；`Rule` 统一一等结构（五元组 + kind + 关系边 + 组合算子 + 三层） | Accepted | 2026-12-29 经 D-02「先修订后接受」批准；修订：四构件作 0.1 语法载体、语义 kind 六类（D-01）；ADR-0001 边界只禁执行 IR；见 `0021-rule-artifact-vs-execution-ir.md` |
| 0022 | 规则数据结构三层：`Rule` 记录（行）→ `Page` 规则页（表）→ `Rulebase` 规则库（库）；0.2 只做 L2 结构投影，L3 语法后置 | Accepted | 2026-12-29 经 D-02 批准；修订：结构种类改名 `recordKind`、`kind` 专指六类语义种类；形状探针 `prototypes/page-model/probe.js` 19/19；见 `0022-page-rulebase-structure.md` |
| 0023 | 存档版本契约（D9）：维持 fail-closed；仅 `schemaVersion` 可走 `save.migrate`；跨 `systemVersion`/`languageVersion` 不迁移（`E_SAVE_CONTRACT`/`E_SAVE_FORMAT`）；同版本改规则有语义漂移风险（靠升 `systemVersion`/后续页指纹） | Accepted | 2026-12-29 经 D-05 批准；6 格实测矩阵 A–F；3 跳样例 `migrations/samples/three-hop/`；见 `0023-save-version-contract.md` |
| 0024 | P-6 决策门：修饰/组合语义留**模式库 + 静态检查器**，0.2 不新增语言语法；裁定冲突/并列/叠层/生命周期语义与 M-01…M-03 | Accepted | 2026-12-29 经 P-6 批准；基于 WP1 12 例、P-3/P-4/P-5/P-7 原型与 F-5 EXP-0002 对照；6 提案码只留 L2 检查器；后续实现（模式库三套示例 + 检查器接入，17 场景 / 探针 72/72）与 P-5 收口已交付，见 `prototypes/rule-model/patterns/`、`EXPLAINABILITY.md`；见 `0024-p6-modifier-composition-delivery.md` |

## 变更流程

1. 新决策/改决策先写 ADR 草案（问题、选项、代价、验证）；
2. 项目方确认后状态改为 Accepted 并记录日期/确认人；
3. 影响规范/阶段的，同步更新 `docs/spec/` 与 `docs/archive/plans/GRL-PROJECT-PLAN.md`；
4. 被替代的 ADR 不删除，标记 `Superseded by ADR-xxxx`。
