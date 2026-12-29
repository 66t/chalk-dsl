# R0 工作台账（研究定型与三端设计）

> 更新：2026-12-27（自验通过收口）
> 依据：`docs/archive/plans/GRL-PROJECT-PLAN.md` §5.2（R0 WBS R0-1…R0-13、9 项验收）、§5.9 门禁
> **总体结论：R0 自验通过（项目方 2026-12-27 指示「不需要外部签字，你能跑通就行」，以可复跑自验为准；外部独立评审未进行、项目方豁免）。**
> 证据：`node scripts/verify/verify-r0.mjs` → `7 passed, 0 failed`；`node tests/run.js` → `61 passed, 0 failed`；`node src/cli.js validate examples/pokemon/system.chalk examples/pokemon/kanto.chalkc` → `0 错误 · 9 规则 / 5 动作 / 2 阶段 / 5 命令`。
> 保留限制：R0-8 未检索 backlog、D11 历史原型/44 项不可复跑、MCP fixtures 非官方 schema、模板/宏卫生未充分覆盖；均已在 `R0.md` §4 披露，不冒称已解决。
> **R1 进展（2026-12-27）**：R1-M0 旧 61 项测试迁移映射已完成（`../archive/phase-reports/R1-LEGACY-TEST-MAPPING.md`）；R1 语义内核纵切与最小 Host API 已实现并自验通过（`../archive/phase-reports/R1.md`；`node tests/run.js` → 43/0/0，`node scripts/verify/verify-r1.mjs` → 52/0），R2 尚未启动；本项目台账保留 R0 历史结论与限制。
> **0.2 补记（2026-12-29，历史）**：当时新增 [16-RULE-DATA-MODEL.md](../archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md)、[17-RULE-STATIC-DISAMBIGUATION.md](../archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)、[composition-bench/](composition-bench/README.md)（WP1 基准）与 [comparison/](../archive/superseded/2026-12-30/research/comparison/README.md)；它们均属旧 0.2 主线，已由 2026-12-30 方向校正处置。
> **⚠ 0.2 方向校正与物理归档（2026-12-30）**：16/17 研究稿（挂起）与 `comparison/`（作废）已移入 [../archive/superseded/2026-12-30/](../archive/superseded/2026-12-30/)；[composition-bench/](composition-bench/README.md) 降级为 0.1 历史证据（保留在回归中，不作 0.2 度量）；`prototypes/rule-model/` 冻结在原型目录。`docs/research` 顶层现为 **14 个 .md**（01–13 + README；`verify-r0` 冻结计数已同步为 14）。现行 0.2 目标见 [../CHALK-0.2-GOALS.md](../CHALK-0.2-GOALS.md)，清理台账见 [../CHALK-0.2-CLEANUP-LEDGER.md](../CHALK-0.2-CLEANUP-LEDGER.md)。

---

## 1. 文档索引

| 文档 | 对应 WBS | 状态 | 说明 |
|---|---|---|---|
| `01-PROBLEM-DEFINITION.md` | R0-1 | 完成（自验） | 问题定义、用户、约束、成功判据、开放问题；Q6 已同步 O-5=A |
| `02-DOMAIN-MODEL.md` | R0-2 | 完成（自验） | 静态表/存档表/操作/命令/关系统一/模块/状态；D6 已同步 ADR-0006；DM-3（PHASE）已定 v0.1 不设内置 PHASE（ADR-0015） |
| `03-RULE-MODEL.md` | R0-3 | 完成（自验） | 规则、查询、约束、操作、元编程边界；O-5=A、AVG 推迟 R2 且 R1 不实现；集合效果/upsert 排除 R1（ADR-0015） |
| `04-EXECUTION-SEMANTICS.md` | R0-4 | 完成（自验） | 装载/运行平面、事务、RNG/重放、错误分层、三端接口语义；动作日志必须持久化；ADR-0015 Accepted |
| `05-TECHNICAL-ARCHITECTURE.md` | R0-5 | 完成（自验） | 管线、LoadModel、Runtime、目录、依赖方向、测试策略；D11 选定本地 Web（ADR-0011 Accepted） |
| `06-CANDIDATE-LANGUAGE-DESIGNS.md` | R0-6 | 完成（自验） | A/B 对比，D10 选 A（SQL 风，ADR-0010 Accepted）；B 仅作对照记录；安全闭关系 `Owned` 已替换非闭示例 |
| `07-PROTOTYPE-AND-PHASE-PLAN.md` | R0-7 | 完成（自验；R1-M0 映射已补） | R1 最小纵切范围、里程碑、验收脚本、Go/No-Go；旧测试逐条映射见 `../archive/phase-reports/R1-LEGACY-TEST-MAPPING.md` |
| `08-REFERENCE-RESEARCH.md` | R0-8 | 完成（受限结论；backlog 已披露） | v0.5：纠正“五组”来源为需求文本 A 第 422–441 行；五组×计划清单覆盖矩阵；借鉴等级/理由/D 映射；未检索 backlog；**不得称五组全覆盖** |
| `09-THREE-CASE-SEMANTIC-DRAFTS.md` | R0-9 | 完成（v0.2；纸面推演） | 购买/回合战斗/任务三案例；去占位/未绑定变量、R1 单行效果、diff/约束/回滚/重放、六类游戏适配性分析；未运行新解释器 |
| `10-ADVERSARIAL-REVIEW.md` | R0-10 | 完成（模拟自审 v1.2） | AR-03/04/08/09 关闭；AR-11 历史证据降级；AR-12 覆盖矩阵已补；元编程卫生标「未充分覆盖」；非外部独立评审 |
| `11-WORKBENCH-INFORMATION-ARCHITECTURE.md` | R0-11 | 完成（v0.2；历史证据受限） | 信息架构、Host API 映射；移除对象树“阶段”；历史原型 + 44 项安全用例**当前不可复跑**（仅历史实测记录）；R2 前续验保留 |
| `12-MCP-SPEC-AND-SECURITY.md` | R0-12 | 完成（v0.3；D13 Accepted） | 工具/资源/提示词、安全、验收；与 13 对齐；锁定 MCP 2026-07-28（ADR-0013 Accepted）；`fixtures/mcp/` 12 个示意 JSON（非官方 schema 验证） |
| `13-HOST-API-AND-CLIENT-MAPPING.md` | R0-13 | 完成（v0.2；R1-M0 冻结） | Host API 方法草案、三端映射、错误/分页/权限；写方法统一 `expectedRevision`+`requestId`；`phase`/`E_HOST_*`；H-1 已关闭 |
| `fixtures/mcp/` | R0-12 | 示意夹具（12 JSON + README） | `server/discover`、`tools/list`、`read_table`/`query`、`execute_command` MRTR 重试、`E_STALE_REVISION`、未知工具错误；**非官方 schema 验证结果**，`requestState` 为占位 |
| `../spec/CHALK-SPEC-v0.1-draft.md` | R0 交付 | 完成（v0.1-draft6） | 规范 v0.1-draft6：R0 清旧状态/Bool 比较/空集聚合边界/`del` 多命中/多列 `set`/`E_HOST_*`；R1 关键字/词法/错误码以 `CHALK-R1-SUBSET.md` 冻结 |
| `../adr/README.md` + `0001…0015` | R0 决策 | **15/15 Accepted** | ADR-0001 为此前已确认；ADR-0002…0015 于 2026-12-27 经项目方确认全部接受 |
| `../archive/phase-reports/R0.md` | R0 验收 | **自验通过收口稿** | 2026-12-27 项目方指示以自验跑通为准；9/9 自验通过；外部独立评审未进行（豁免）；已知限制见 §4 |
| `../archive/phase-reports/R0-AUDIT-REPORT.md` | R0 审查 | **审查历史 + §10 整改复核 + §11 自验通过收口** | §1–§10 保留原审查「不通过」与整改记录；§11 记录项目方指令、自验命令输出与收口状态；非外部独立评审 |
| `../archive/phase-reports/verify-r0.mjs` | R0 自验 | 只读脚本 | 核对文档/ADR/规范锚点/工具映射/12 个 fixtures/边界目录；`node scripts/verify/verify-r0.mjs` → 7 passed / 0 failed |

### 1.1 计划产出名 → 实际文件名（I-01 追溯）

| 计划中的产出名（企划书 §5.2） | 实际文件 |
|---|---|
| `REFERENCES.md` | `08-REFERENCE-RESEARCH.md` |
| `CASES.md` | `09-THREE-CASE-SEMANTIC-DRAFTS.md` |
| `R0-REVIEW.md` | `10-ADVERSARIAL-REVIEW.md` |
| `WORKBENCH-IA.md` | `11-WORKBENCH-INFORMATION-ARCHITECTURE.md` |
| `MCP-DESIGN.md` | `12-MCP-SPEC-AND-SECURITY.md` |
| `HOST-API.md` | `13-HOST-API-AND-CLIENT-MAPPING.md` |

---

## 2. R0 WBS 状态

| 编号 | 工作项 | 状态 | 证据/说明 |
|---|---|---|---|
| R0-1 | 问题定义 | 完成（自验） | 01；Q6 已同步 O-5=A |
| R0-2 | 领域模型 | 完成（自验） | 02；D6 同步；DM-3 已关闭（v0.1 无内置 PHASE）；模型细节 R1-M0 冻结 |
| R0-3 | 规则表达与组合 | 完成（自验） | 03；O-5=A；AVG 为 SHOULD、推迟 R2、R1 不实现；ADR-0015：集合效果/upsert 不进 R1 |
| R0-4 | 执行语义 | 完成（自验） | 04；R1 单行 add/del/set、add 键冲突失败、同键重复写失败、save.load 保留存档 revision 并更换 instanceId；动作日志必须持久化 |
| R0-5 | 技术架构 | 完成（自验） | 05；直解、无 IR/字节码/产物；D11 本地 Web（ADR-0011 Accepted） |
| R0-6 | 候选方案对比（≥2） | 完成（自验） | 06；A/B 对比，D10 选 A（ADR-0010 Accepted） |
| R0-7 | 原型与阶段计划 | 完成（自验；R1-M0 映射已补） | 07；旧测试映射见 `../archive/phase-reports/R1-LEGACY-TEST-MAPPING.md` |
| R0-8 | 参考项目研究 | 完成（受限结论；backlog 已披露） | 08 v0.5：五组来源纠正、覆盖矩阵、借鉴等级/D 映射、未检索 backlog；未获取原文项按 backlog 保留 |
| R0-9 | 三案例语义稿 | 完成（v0.2；纸面推演） | 09：变量绑定、去占位、R1 单行效果、diff/约束/回滚/重放、六类适配性分析；未运行新解释器 |
| R0-10 | 对抗评审 | 完成（模拟自审 v1.2） | 10：AR-03/04/08/09 关闭；AR-11 历史证据降级；AR-12 覆盖矩阵已补；元编程卫生标未充分覆盖 |
| R0-11 | Workbench 信息架构 | 完成（v0.2；历史证据受限） | 11：IA/边界/Host API 映射；去 PHASE 对象；历史原型 + 44 项安全用例**当前不可复跑**；R2 前续验 |
| R0-12 | MCP 规范与安全 | 完成（v0.3；D13 Accepted） | 12：官方 latest=2026-07-28 已核实并锁定（ADR-0013 Accepted）；写确认 MRTR + elicitation；fixtures 12 JSON（示意、非 schema 验证） |
| R0-13 | Host API 与三端映射 | 完成（v0.2；R1-M0 冻结） | 13：工具名与 12 对齐；写方法 `expectedRevision`+`requestId`；分页/`phase`/错误映射；最小方法集 R1-M0 冻结 |

---

## 3. R0 验收 9 项对照（企划书 §5.2）

| # | 验收项 | 自验结论 | 证据/说明 |
|---|---|---|---|
| 1 | 文档完整性（文档 1–7 对应产出齐全） | **通过（自验；受限结论）** | 01–13、台账、审查/报告、ADR 齐全；08 backlog 已披露；12 fixtures 已补；`verify-r0.mjs` 19 文档/`research_md=14` |
| 2 | 语义自洽（三类抽象/三能力/组合/执行可互相验证） | **通过（自验；纸面）** | 规范 v0.1-draft6 与 01–04/06/09 清理旧状态；三案例纸面推演；新解释器已于 R1 实现并自验 |
| 3 | 决策闭环（D2–D14 书面结论/ADR） | **通过（自验）** | ADR-0001…0015 全部 Accepted（D10=A、D11=B、ADR-0015 三项全收）；12/13 已对齐并落 fixtures；三端真实联调 R3/R4 |
| 4 | 实现形态（解释器直解、无编译产物计划） | **通过（自验）** | 04/05/07 与 ADR-0001 明确无 IR/字节码/产物；legacy `compiler.js` 65 行仅内存模型整理，R1 并入解释器 |
| 5 | Workbench 边界（不绕过 Host API/不直接读写源文件） | **通过（自验；历史证据受限）** | 11 v0.2 边界/IA；D11=B；历史原型 + 44 项当前不可复跑（已知限制）；R2 前续验 |
| 6 | MCP 边界（默认只读、写需确认、不越权） | **通过（自验文档）** | 12 v0.3 按 2026-07-28 更新；fixtures 12/12 解析且 text/structuredContent 一致；真实宿主 R3/R4 |
| 7 | Host API 草案（三端映射、错误/分页/revision） | **通过（自验草案）** | 13 v0.2 已补写字段/分页/`phase`/方法—错误映射并与 12 对齐；H-1 关闭；字段冻结 R1-M0 |
| 8 | 不偷跑生产代码（未改 `src/`、`workbench/` 等） | **通过（自验；git 无法证明历史）** | 本轮仅写 `docs/`（含只读脚本）；未改 `src/`/`tests/`/`examples/`；`workbench/`/`prototypes/` 不存在；基线测试已跑，生成物已清理 |
| 9 | 重估与风险（M+ 工期复核、R1 风险） | **通过（自验）** | `../archive/phase-reports/R0.md` §5 已补 R1–R5 基线人周/±30% 机械区间与高风险 owner；非自底向上新估算 |

**汇总：9/9 自验通过。** 外部独立评审未进行（项目方豁免）；已知限制不冒称已解决。

---

## 4. 已知限制与 R1-M0 前置（不阻断 R0 自验）

1. **R0-8 backlog（B-01 保留项）**：08 v0.5 如实披露未检索/未获取原文项；作为受限结论保留，不写成“五组全覆盖”。如后续需要追加研究，按 backlog 另排时间盒。
2. **D11 历史证据（B-05 保留项）**：2026-12-26 原型与 44 项安全用例已清理，当前不可复跑，仅作历史实测记录；R2 前补目录浏览 API、编辑器、虚拟滚动、跨浏览器矩阵；如需要可重建独立验证脚本。
3. **MCP fixtures（B-05 保留项）**：12 个 JSON 仅示意，非官方 schema 验证；R3/R4 对照官方 schema 与真实宿主改写成自动化测试。
4. **模板/宏卫生**：10 §2.1 标「未充分覆盖」；R1-M0 前补专门对抗评审与测试计划。
5. **R1-M0 旧测试迁移映射**：**已补（2026-12-27）**：`../archive/phase-reports/R1-LEGACY-TEST-MAPPING.md` 逐条映射 61 项（改写 31 / 替代 11 / 后置 16 / 废弃 3）；R1 新测试 43/0。
6. **R1 范围/规范子集/Host API 最小集冻结**：R1-M0 冻结；ADR-0015 已 Accepted，不得实现时另发明语义。
7. **I-03 A1–A18 映射**：Should；R1 前补齐并修正 01 中编号。
8. **工作区 git 无法证明历史未改**：项目文件整体表现为未跟踪；R0 围栏依据本轮操作记录，不声称已用 git 证明历史未改动。

---

## 5. R1 入口条件（摘要）

> 后续进展（2026-12-27）：R1-M0 冻结子集（`../spec/CHALK-R1-SUBSET.md`）、迁移映射与 R1 实现/自验均已完成，R1 报告见 `../archive/phase-reports/R1.md`；模板/宏卫生专项按 R1 冻结子集后置到 R3，见 R1 报告 §5。R2 尚未启动。

- D2–D14 全部有 Accepted/明确结论（**已满足**：ADR-0001…0015 Accepted）；
- R0 阶段报告自验通过（**已满足**：`node scripts/verify/verify-r0.mjs` 7/0；外部评审按项目方指令豁免）；
- 规范 v0.1-draft 的 R1 子集冻结（类型、表、规则基础、操作基础、存档/重放、错误码；具体关键字/词法在 R1-M0 冻结）；
- Host API 最小方法集冻结；
- R1-M0 测试迁移映射与目录映射完成；
- 模板/宏卫生专项对抗评审与测试计划完成（R1-M0 前）。

---

## 6. 验证记录（2026-12-27 实际执行）

- **R0 自验脚本**：`node scripts/verify/verify-r0.mjs` → `R0 SELF-CHECK: 7 passed, 0 failed`；检查项：19 个 R0 文档存在、`research_md=14`、ADR 15/15 Accepted、规范锚点 18/18、12/13 工具 19 个对齐且无旧错误名、MCP fixtures 12/12 可解析且结果样例 text/structuredContent 一致、`workbench/` 与 `prototypes/` 不存在、08/09/11 关键整改文本在。
- **基线回归**：`node tests/run.js` → `===== CHALK M1–M4 RESULT: 61 passed, 0 failed =====`；运行的是 M0–M4 legacy 基线，不代表新语言/Workbench/MCP 已实现；生成的 `tests/shots/cli-pokemon*.save.json` 已被 `.gitignore` 忽略并已清理。
- **CLI 校验**：`node src/cli.js validate examples/pokemon/system.chalk examples/pokemon/kanto.chalkc` → `✓ PokemonProgress：0 错误 · 9 规则 / 5 动作 / 2 阶段 / 5 命令`。
- **文档计数**：`docs/research` 14 个 .md（含 README；fixtures 子目录另含 README + 12 JSON）、`docs/adr` 16 个 .md（含 README 与 ADR-0001…0015）、规范在 `docs/archive/spec/CHALK-SPEC-v0.1-draft.md`。
- **围栏**：本轮只写 `docs/` 与根 `README.md`；新增只读自验脚本 `scripts/verify/verify-r0.mjs`；未改 `src/`、`tests/`、`examples/` 源码；未创建 `workbench/`；无第三方依赖、无编译产物。
- **项目方指令**：2026-12-27「不需要外部签字，你能跑通就行」——作为 R0 自验通过收口依据记录于 `R0.md` 与 `R0-AUDIT-REPORT.md` §11；不虚构评审人/签字。
