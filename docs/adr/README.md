# CHALK 架构决策记录（ADR）

> 状态说明：`Accepted` = 项目方已确认；`Proposed` = R0 建议结论，待项目方批准确认；`Pending` = 尚未形成结论。
> 规则：每个 ADR 记录 问题 / 选项 / 决定 / 理由 / 代价与风险 / 验证方式 / 变更影响。
> **当前状态（2027-01-01，ADR-0033 Accepted 后）**：`docs/adr/` 现行 **30 项全部 Accepted**（ADR-0001…0018、0019、0020、0023、0025、0026、0027、0028、0029、0030、0031、0032、0033）；ADR-0019 于 2027-01-01 确认并由 ADR-0031 补充；ADR-0032 中「不做 `initialize` 适配层」一项由 ADR-0033 取代（opt-in 适配层）；无 Proposed 项。另有 **3 项旧方向决策已移入归档** `docs/archive/superseded/2026-12-30/adr/`：ADR-0021/0022（**Suspended**，待 08 号复核）、ADR-0024（**Superseded**，「0.2 不新增语言语法」被反馈否定）。其中 ADR-0020 仅 0.1 复盘事实有效、其「v0.2 以规则组合为主题」的方向表述被 2026-12-30 反馈取代；ADR-0025（命名绑定）作为已实现的语言表面减负样例保留。ADR-0026（R4 元编程扩展：结构化字段块实参）2026-12-31 依 DEC-10/DEC-14 立项，同日负责人确认 14 号 §12 六项后转 **Accepted**（R4-1/R4-2）。变更依据见 CHALK-0.2-CLEANUP-LEDGER.md（原链接 `../CHALK-0.2-CLEANUP-LEDGER.md` 已归档） 与 CHALK-0.2-GOALS.md（原链接 `../CHALK-0.2-GOALS.md` 已归档）。R0 门禁口径：项目方明确「不需要外部签字，以可复跑自验跑通为准」，R0 报告状态为**自验通过（2026-12-27）**，`verify-r0.mjs` 实测 7/7；外部独立评审未进行（见 `docs/archive/phase-reports/R0.md`）。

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
| 0019 | R5 严查：MCP 2026-07-28 协议一致性（勘误 E-11） | Accepted（2027-01-01 确认；由 ADR-0031 补充） | `server/discover` 改 `DiscoverResult`；每请求必填 `_meta`（缺 → `-32602`）；版本不符 `-32022`；缺 elicitation 能力 `-32021`；`initialize` `-32601` 并列支持版本；见 `0019-R5-mcp-protocol-conformance-erratum.md` |
| 0020 | v0.1 复盘整改：项目定位、目标层级与规则组合研究议程 | Accepted（方向部分被 2026-12-30 取代） | 0.1 复盘事实有效；「v0.2 以规则组合为研究主题」的方向表述作废，见 GOALS |
| 0021 | 立项理念：规则制品 vs 执行中间表示；`Rule` 统一一等结构（五元组 + kind + 关系边 + 组合算子 + 三层） | **Suspended（挂起待复核，2026-12-30）** | 属旧 0.2 主线；已归入 归档（原链接 `../archive/superseded/2026-12-30/adr/0021-rule-artifact-vs-execution-ir.md` 已归档），仅作 08 号架构评估审计输入 |
| 0022 | 规则数据结构三层：`Rule` 记录 → `Page` 规则页 → `Rulebase` 规则库 | **Suspended（挂起待复核，2026-12-30）** | 属旧 0.2 主线；已归入 归档（原链接 `../archive/superseded/2026-12-30/adr/0022-page-rulebase-structure.md` 已归档），同上 |
| 0023 | 存档版本契约（D9）：维持 fail-closed；仅 `schemaVersion` 可走 `save.migrate`；跨 `systemVersion`/`languageVersion` 不迁移（`E_SAVE_CONTRACT`/`E_SAVE_FORMAT`）；同版本改规则有语义漂移风险（靠升 `systemVersion`/后续页指纹） | Accepted | 2026-12-29 经 D-05 批准；6 格实测矩阵 A–F；3 跳样例 `migrations/samples/three-hop/`；见 `0023-save-version-contract.md` |
| 0024 | P-6 决策门：修饰/组合语义留**模式库 + 静态检查器**，0.2 不新增语言语法 | **Superseded（已作废，2026-12-30）** | 「0.2 不新增语言语法」被反馈直接否定；已归入 归档（原链接 `../archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md` 已归档），三套模式库/检查器产物挂起 |
| 0025 | 规则原子命名绑定：按列名取值、未列列缺省 `_`，编译期 desugar 为位置原子 | Accepted（保留，纳入 0.2 审计） | 已实现（`parser.js`/`analyzer.js`/`template.js` + `tests/named-binding`）；作为语言表面减负样例保留 |
| 0026 | R4 元编程扩展：结构化字段块实参（0.3 edition，AST 层替换） | Accepted（2026-12-31 负责人确认 14 §12） | 依 DEC-10/DEC-14 立项（2026-12-31）；`APPLY` 传字段块 `{ ... }`、模板体 `TABLE $t { $fields }`；新开 0.3 edition（默认仍 0.1 为 2026-12-31 时点口径，自 2027-01-01 默认 0.4 见 ADR-0029；0.1/0.2 冻结）；0 新关键字/错误码/Host API；R4-2 已实现（4 文件），S-08 草案见 15（原链接 `../0.2/15-SPEC-0.3-S08-DRAFT.md` 已归档）；见 [0026](0026-r4-structured-field-block-args.md) 与 14 立项书（原链接 `../0.2/14-R4-METAPROG-CHARTER.md` 已归档） |
| 0027 | R5-1 可见性 H1：宿主层读时过滤（RM-51） | Accepted（2026-12-31，依 DEC-07/DEC-19） | Host 构造 `visibility`/`viewer` + 7 个受约束读出口（`table.read`/`query.run`/`analyze.prove`/`objects.describe`/`save.inspect`/`save.verify`/`save.load`）；存档/重放全量；CLI/MCP/Workbench 固定视角适配；0 新错误码/0 新 Host 方法/信封不变；语言层零改动；见 [0027](0027-r5-visibility-host-read-filter.md) 与 16 号设计书（原链接 `../0.2/16-R5-VISIBILITY-HOST.md` 已归档） |
| 0028 | R5-2 可见性 H2：语言可见性谓词（`VISIBLE WHEN` / `VIEWER`，0.4 edition，RM-55） | Accepted（2026-12-31，依 DEC-19/DEC-24） | 表体 `VISIBLE WHEN <Bool 谓词>`（至多一处）+ 保留字 `VIEWER`；actor 模式（`phase:'query'`）与系统模式（写/约束/存档/重放/完整性）分离；与 H1 叠加取 AND；Host `viewer` 兼作 actor 透传只读 Runtime；0 新错误码/0 新 Host 方法/信封不变；见 [0028](0028-r5-visibility-lang-predicate.md) 与 17 号设计书（原链接 `../0.2/17-R5-VISIBILITY-LANG.md` 已归档） |
| 0029 | 2027-01-01 产品交付决策：默认切 0.4（D-DEL-1）、Workbench 边界（D-DEL-2）、四件交付物先对外发行（D-DEL-3） | Accepted（2027-01-01，项目方确认） | 默认 `DEFAULT_EDITION='0.4'`、0.1 显式回退且 0.1 全量回归 20/20；Workbench 结构编辑写 `.chalk` 源文件、数据写入只走 `COMMAND`；四件交付物以 0.4 为基线对外发行（0.4 内部发布为历史时点不改写，BL-40 未签字如实标注）；见 [0029](0029-product-delivery-decisions.md) |
| 0030 | 公理 A「规则即数据」定论：修订为「规则即声明制品」（P1-1，A6-D1） | Accepted（2027-01-01，项目方确认选 A） | 规则权威形态 = `.chalk`/`.chalkc` 声明制品 + 装载期同语言元编程 + Host 只读结构化元数据（`objects.describe`/`workspace.source`/`analyze.prove`）；**不做**运行期一等可组合规则对象/规则库，§4 旧主线不恢复，旧术语（规则元模型/组合算子/规则种类）降为历史术语；不改语义、不改实现、0 新增契约；见 [0030](0030-axiom-a-rule-as-data-revision.md) |
| 0031 | 第二轮总控审计：MCP 2026-07-28 协议合规修正（P0-1） | Accepted（2027-01-01，项目方指示先只做 MCP 合规修复） | discover/list/read 加 `ttlMs`+`cacheScope`、省略 `nextCursor`；删除 `ping`（`-32601`）；业务失败 `isError:true`；MRTR `inputRequests`/`inputResponses` 改官方对象映射；缺输入重发 `input_required`；补 ADR-0019；规范卷 A §A.17；见 [0031](0031-mcp-2026-07-28-conformance-round2.md) |
| 0032 | 第二轮总控审计整改：许可证 MIT/NOTICE、发布包双包拆分与封存字段、Workbench `/api/source*` 结构编辑、G3 五游戏 0.4 复核、Rider 移除旧 sidecar、文档口径统一 | Accepted（2027-01-01，项目方指示「第二轮报告剩下的 P0/P1/P2 也一起修了」） | `LICENSE`（MIT）+`NOTICE`；`package-release-04.js` 内部包（`tests-p2` + 15 步冒烟 + `gitRevisionFull`/`dirty`/`sourceDigest`）；`package-release-04-external.js` 对外包（不含 tests*/prototypes/docs.0.2 等，冒烟 4 步，口径「0.4（内部发布，对外发行准备中；BL-40 未签字）」）；Workbench 0.4.0 结构编辑写 `.chalk`（`structure-edit.js` 7/7，数据仍只走 `COMMAND`）；`examples-v0.4/five-games/` + T-62 5/5；Rider 删除 `rule/` 6 文件与 `RuleAnnotationsTest`，JUnit 20/20；「不做 `initialize` 适配层」一项由 [0033](0033-mcp-legacy-initialize-adapter.md) 取代；见 [0032](0032-license-and-round2-delivery-decisions.md) |
| 0033 | MCP legacy `initialize` 适配层（阶段 3 / S3-4，opt-in `--legacy-init` / `CHALK_MCP_LEGACY_INIT=1`） | Accepted（2027-01-01，项目方指示「S3-4 先做，把 initialize 适配层也一起做了」） | 默认关闭时 2026-07-28 行为逐字段不变（`tests/mcp` 33/33、conformance 514/514）；启用后接受 legacy `initialize`（2025-11-25/2025-06-18/2025-03-26/2024-11-05，未知版本回落 2025-11-25；重复握手 `-32600`），legacy 会话免现代 `_meta`、结果裁剪 `resultType`/`ttlMs`/`cacheScope`（2025-06-18 之前去 `structuredContent`）、恢复 legacy `ping`；写审批改由服务端发 `elicitation/create`（`id="srv-N"`，无 `mode`），仅 accept 才执行，拒绝/超时/未声明能力返回 `E_APPROVAL_REQUIRED`（`data.reason`）；`tests-v0.4/t63-mcp-legacy-init.js` 10/10（0.4 套件 53/53）；SDK 联调 19→29；桌面 AI 宿主实测仍属 S3-5；见 [0033](0033-mcp-legacy-initialize-adapter.md) |

## 变更流程

1. 新决策/改决策先写 ADR 草案（问题、选项、代价、验证）；
2. 项目方确认后状态改为 Accepted 并记录日期/确认人；
3. 影响规范/阶段的，同步更新 `docs/spec/` 与 `docs/archive/plans/GRL-PROJECT-PLAN.md`；
4. 被替代的 ADR 不删除：标记 `Superseded by ADR-xxxx`（挂起的标记 `Suspended`），并移入 `docs/archive/superseded/<日期>/adr/`，本表保留索引与去向。
