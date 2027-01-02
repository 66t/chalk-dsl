# CHALK 执行计划与验收标准（按试用证据排序）

> 顺序依据：`output/A2-试用证据排序评估.md` 三、结论第 2 条；任务内容依据 `output/CHALK-项目接手报告.md` 六、《后续开发路线》与七、《下一步开发任务》。
> 执行序：**T1 A1 条件效果 → T2 A2b-1/B2 解析消歧与诊断点名 → T3 A2b-2 标量函数 → T4 A2a 受限聚合（先立项闸门，再两切片）→ T5 B 组其余 → T6 C 组交付闭环**。
> 本计划只定义顺序、边界与验收标准，不预先改动任何源码、测试、规范或试用材料。

---

## 0. 全局门禁 G0（每一项技术任务 T1–T5 完成后必跑，作为该任务的组成部分）

在仓库根目录执行，环境 `CODEBUDDY_SAFE_DELETE_ENABLED=0`（沙箱清理兜底；普通终端/CI 无需）：

| 命令 | 期望结果 |
|---|---|
| `node scripts/run-all.js --with-verify` | 0.1 全量 `20/20` |
| `node tests-v0.2/run.js` | `78/78` |
| `node tests-v0.3/run.js` | `26/26`（含发布包校验） |
| `node tests-v0.4/run.js` | `58/58`（11 套件） |
| `node tests-r5/run.js` | `34/34` |
| `node tests-p2/run.js` | `6/6` |
| `node tests/workbench/e2e.js` / `node tests/workbench/structure-edit.js` | `37/37` / `7/7` |
| `node scripts/check-doc-links.js` / `node scripts/scan-no-game-terms.js` | `0` 断链 / `28/0` |

**红线判定（每项均须满足）**：0 新错误码（仍 104 个，`docs/ERROR-CODES.md` 注册表双向比对通过）、0 新保留字（仍 `IF`/`ELSE`/`VIEWER`）、0 新 Host 方法（仍 21）、存档信封 13 字段不变；`v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链与规范卷 B 不动；0.1–0.3 拒绝新语法；确定性重放与缺视角 fail-closed 零回归。任何新语义一律新开 edition，旧 edition 默认行为逐字段不变。

**通用 DoD**：改动一次同步规范、测试与可复跑证据；`git status` 中无 `.tmp-*` 等未纳入产物；对外行文在 BL-40 签字前仍写「0.4（内部发布，对外发行准备中）、非 1.0」。

---

## 1. 执行顺序总表

| 序 | 任务 | 依赖 | 工作量区间 | 核心验收（一句话） | 证据落点 |
|---|---|---|---|---|---|
| **T1 ✅ 已完成（2027-01-01）** | A1 `EFFECTS` 有界条件效果 | 无（关键路径） | — | S-03 `attack` 去 `purge`，41 步 replay 全 verified、终态表与原 43 步链相等；`tests-v0.5/` 8/8 | `output/T1-条件效果完成记录.md`、`tests-v0.5/`、`docs/spec/CHALK-SPEC-v0.5-ADDENDUM.md` |
| **T2** | A2b-1 / B2 解析消歧与诊断点名 | T1（共用 edition 门控） | 0.5–1 人日 | `ABS(nx - x)` 不再报 `E_PARSE_EXPECTED`，点名未识别函数 | `tests-v0.5/`、最小复现 |
| **T3** | A2b-2 `ABS` / 曼哈顿距离标量函数 | T2 | 1–2 人日 | S-03 `Step` 由 4 条 `OR` 收成 1 条规则，43 步 replay 全 verified | `tests-v0.5/`、S-03 改写模型 |
| **T4** | A2a 受限聚合（**立项闸门** + 两切片） | T1、T3；须核心假设立项通过 | 闸门 1–2 人日；通过后再 5–10 人日 | S-01 去底价行、S-02 去 `handSize`、S-03 写出兵力对比，全部 verified | 新 ADR + 规范卷 A + 新套件 |
| **T5** | B 组其余（B1/B2 余项/B3/B4） | T2 诊断口径确定；可与 T3/T4 并行 | 2–4 人日 | 坏档口径、诊断文案、diff 脱敏、口径矛盾全部闭合 | `tests-v0.4/` 或 `tests-v0.5/`、`VERSIONING.md` |
| **T6** | C 组交付闭环（C1/C2/C3） | T1–T5 完成后按 C1 → C2 → C3 | C1 取决于评审排期；C2 1–2、C3 3–5 人日 | BL-40 签字 + 干净环境安装/快速开始通过 + Workbench 连贯体验 | 签字记录、发布说明、安装包 |

---

## 2. 逐项实施与验收标准

### T1 — A1：`EFFECTS` 有界条件分支（条件效果）

**目标**：一条操作可按已绑定列值在 `del` 与 `set` 之间二选一，消除「击杀留 `hp=0` 行 + 额外 `purge` 收尸命令」两段式绕法，直击 CHARTER 公理 D。

**入口证据**：`docs/trial/sessions/2027-01-01/S-03/feedback.md` §2/§9、`adversarial/L1-02-cond-effect.chalk`、`model/system.chalk`、`commands.md`、`saves/s43.json`、`harness/drive2.js`。

**涉及文件与边界**：`src/core/ast.js`、`src/core/parser.js`、`src/sema/analyzer.js`、`src/runtime/runtime.js`、`src/core/lang.js`（新 edition 如 `0.5`，默认暂不切，显式 `--lang 0.5` 试用）、规范卷 A 与 `tests-v0.5/`。语法沿用既有保留字：`EFFECTS { IF <Bool> { del Unit(id) } ELSE { set Unit(id) { hp = next_hp } } }`；条件只可引用 `REQUIRES`/`WHERE` 已绑定变量与常量，分支体只允许 `add`/`del`/`set`，设嵌套深度与目标数上限，复用既有错误码；不动 `REQUIRES` 求解、不动点、分层、证明树、`claimWrite`、键唯一性、约束检查、幂等、`revision` 推进，与 0.4 批量写 E1 正交。

**验收标准**
1. **功能正例**：`examples-v0.4` 或 S-03 改写模型中 `attack` 为单条条件效果；击杀分支 `del`、非击杀分支 `set hp`，`dryRun` 仍返回首解摘要，`revision` 逐 step +1。
2. **功能反例**：分支内重复写同键冲突整批回滚；条件中出现 `RANDOM` 或聚合被拒（复用既有错误码，不新增）；超过嵌套深度/目标数上限被拒。
3. **版本门控**：`--lang 0.1/0.2/0.3/0.4` 对条件效果语法按既有门控报错，`--lang 0.5` 通过；0.5 存档与 `replay` 一致。
4. **公理 D 可复跑证据**：在 S-03 模型上**删除 `purge` 命令**并按 `harness/drive2.js` 的 43 步命令链重跑，最终 `replay --system model/system.chalk --content model/content.chalkc --save <最终存档> --json` 得 `ok:true, steps:43, verified.steps:43, verified.tables:true, verified.rng:true, verified.revision:true, verified.actionLog:true, verified.factsPerStep:true`；三层视角裁剪（无 viewer / `--viewer 1` / `--viewer '*'`）与缺视角 fail-closed 零回归。
5. **全局门禁**：G0 全绿。

---

### T2 — A2b-1 / B2 合并：规则体函数与原子解析消歧、诊断点名

**目标**：修掉 S3-D3 的根因。原报错 `E_PARSE_EXPECTED 期望 ')'，实际 '-'` 并非「诊断不点名」，而是 `src/core/parser.js:782` 把规则体任何 `ident(` 一律当谓词原子，`parseTermArgs()` 不接受加减表达式（连 `MAX(0, nx - x)` 放在同位置也报同一错）。

**入口证据**：`docs/trial/sessions/2027-01-01/S-03/adversarial/L1-04-abs.chalk`、`feedback.md` §4.6-3 / §9 P3-2、`output/A2-试用证据排序评估.md` 二.2。

**涉及文件与边界**：`src/core/parser.js`（`ident(` 先按已知标量函数名分派为表达式，或补全诊断）、`src/sema/analyzer.js`（`inferExpr` 未知函数的点名输出）、`tests-v0.5/`（或并入 B2 的 `tests-v0.4/`）。本步**只做消歧与诊断，不新增任何标量函数实现**，为 T3 铺路；0 新错误码。

**验收标准**
1. `node src/cli.js validate --lang 0.4 --system docs/trial/sessions/2027-01-01/S-03/adversarial/L1-04-abs.chalk --content .../L1-04-abs.chalkc --json` 不再返回 `E_PARSE_EXPECTED 期望 ')'，实际 '-'`；改为点名未识别函数 `ABS`（`E_SEM_UNDEFINED 未知函数: ABS` 或等价明确诊断），并保留行列号。
2. 同一写法下 `MAX(0, nx - x)` 等含算术参数的函数调用不再触发 `'-'` 解析错；已有谓词原子 `Step(x, y)`、`Alive(...)` 解析结果与 0.4 基线逐项一致。
3. 对照写法 `1 = ABS(nx - x) + ABS(ny - y)` 仍报 `E_SEM_UNDEFINED 未知函数: ABS`（本轮实测已具备该行为，不得回退）。
4. **全局门禁**：G0 全绿。

---

### T3 — A2b-2：新 edition 增补 `ABS` / 曼哈顿距离纯标量函数

**目标**：让 S-03 `Step` 从四向 `OR` 展开收成 1 条规则，消除 `prove` 树只显示 `rule Step` 看不出命中哪个方向支的体验伤痕。

**入口证据**：S-03 `model/system.chalk` 的 `Step - 4 条规则`、`feedback.md` §9 附注、`adversarial/L1-04-abs.chalk`。

**涉及文件与边界**：`src/sema/analyzer.js`（`inferExpr` 白名单）、`src/interp/eval.js`（标量分派）、`src/core/lang.js`（edition 门控）、规范卷 A 与 `tests-v0.5/`。可增 `ABS` 及可选 `MANHATTAN(dx,dy)`；**纯标量，不动规则不动点/分层/证明树**，0 新错误码 / 0 新保留字 / 0 新 Host 方法。

**验收标准**
1. 新 edition 下 `ABS(nx - x) + ABS(ny - y) = 1` 与 `MANHATTAN(nx - x, ny - y) = 1` 均 `validate ok:true`；S-03 `Step` 规则数由 4 收成 1（`objects` 显示 `Step - 1 条规则`，`rules` 总数对应减少 3）。
2. S-03 43 步命令链按 T1 的去 `purge` 模型重跑，`replay` 43/43 全 `verified`；`prove Step` 能在单条规则内给出正确证明，视角裁剪与缺视角 fail-closed 零回归。
3. 旧 edition（0.1–0.4）对 `ABS` / `MANHATTAN` 按既有门控拒绝，新版函数不进入任何冻结面与卷 B。
4. **全局门禁**：G0 全绿。

---

### T4 — A2a：规则/约束内受限聚合（**先立项闸门，再切两片**）

> **顺序约束**：DEC-18（`docs/0.2/11-DECISIONS.md:219-227`）F1 已否证「仅删 `ctx.agg` 守卫」→ `E_INTERNAL`。本任务不得当作常规补丁排期；T4.0 未通过则**跳过 T4.1/T4.2，直接进入 T5**，DEC-18 / DEC-28「不做规则内聚合」保持现行口径。

#### T4.0 立项闸门（核心假设评估）

**入口证据**：三场主设计最小复现 `docs/trial/sessions/2026-12-31/S-01/adversarial/L1-01-agg-rule.chalk`、`docs/trial/sessions/2026-12-31/S-02/` 的 `HandLimit` 用例、`docs/trial/sessions/2027-01-01/S-03/adversarial/L1-06-agg-rule.chalk`；三场反馈 §9「我拒绝用 CHALK 这样写」。

**验收标准（产出物即验收物）**
1. 一份 ADR + 规范卷 A 语义草案，分别给出 T4.1、T4.2 的**语法边界、分组派生关系与分层判定、`prove` 节点形态、与提交前约束检查的先后关系**；明确为什么不会重演 F1 的 `E_INTERNAL`。
2. 明确 0 新错误码 / 0 新保留字 / 0 新 Host 方法 / 信封 13 字段不变的实现路径与回退方案。
3. 项目方对「核心假设成立、准许立项」给出书面决策；未通过即记录结论并跳至 T5。

**审批状态记录（2027-01-01）**：项目方已就 T4 核心假设给出 **M7 = Accepted**（《T4立项闸门审批表》审批结论）。但 M1–M6 必交材料尚未提交，`docs/adr/0034-*` 未建，故闸门按「M1–M7 齐备且 M7 为 Accepted」的规则**尚未齐备闭合**，不得直接进入 T4.1/T4.2；且按本计划依赖顺序，T4 依赖 T1、T3；T1 已于 2027-01-01 完成，当前唯一开工项为 **T2**。

**T4.0 闸门材料清单**（闸门只审设计与立项依据，不交付实现代码；必交 7 项，支撑 4 项）

| # | 材料 | 形式 / 落点 | 必须回答的问题 | 判定依据 |
|---|---|---|---|---|
| M1 | 立项 ADR（必交） | `docs/adr/0034-*.md`，格式同 `ADR-0029`（状态 Proposed、相关、性质、问题、选项、决定、理由、代价与风险、验证方式） | 选 DEC-18 的 B（分组派生关系）还是维持 A；T4.1 / T4.2 各自边界；项目方是否书面 Accepted | `docs/adr/0029-product-delivery-decisions.md`、`docs/0.2/11-DECISIONS.md` DEC-18/DEC-28 |
| M2 | 语法与位置边界草案（必交） | ADR 附件或规范卷 A 增量条款草稿 | 等值键分组 `COUNT(*)`、规则内 `ARGMAX` 的允许/拒绝形态；与 1 参聚合、2 参 `MAX/MIN` 标量分派如何不冲突；不新增保留字与错误码 | `CHALK-SPEC-v0.4.md` S-07-01/02、RULE-10、CON-03、QRY-05 |
| M3 | 分组派生关系与不动点/分层语义草案（必交） | 同上 | 分组键推导、派生关系在 SCC 拓扑序中的求值、非单调/递归聚合判 `E_SEM_UNSTRATIFIED`、收敛与终止条件 | RULE-04、RULE-09、DEC-18 F1 失败原因 |
| M4 | 证明树与诊断草案（必交） | 同上 | `prove` 分组派生节点形态、`explain`/不可达解释影响、错误码与 `line/col` 复用 | RULE-04 分层、`E_SEM_AGG_POSITION` |
| M5 | 提交前检查时序与可见性草案（必交） | 同上 | 聚合约束在草稿→键唯一→约束→幂等→revision 中的位置；actor/系统模式下聚合按全量求值、不受 `viewer` 裁剪 | CON-03、D-DEL-2、S-09-04.2 |
| M6 | 红线与版本门控对照表（必交） | ADR 一节 | 0 新错误码（104）/保留字（3）/Host 方法（21）/信封 13 字段；新 edition 号与 0.1–0.4 拒绝行为；卷 B 与逐字内嵌链不动 | `AGENTS.md` §3、DEC-28 |
| M7 | 项目方书面决策记录（必交） | ADR 状态行 Accepted / Rejected / Deferred + `VERSIONING.md` 口径同步 | 核心假设是否成立、是否准许进入 T4.1/T4.2；否决则明确维持 DEC-18/DEC-28 并直达 T5 | DEC-18「须单独立项按核心假设评估」 |
| M8 | 三场试用证据索引与复核输出（支撑） | 只索引证据区，不复制不改 | 3/3 主设计撞上、3/3「拒绝用 CHALK 这样写」；三条 `validate` 复跑 `E_SEM_AGG_POSITION` | `output/A2-试用证据排序评估.md` 二.1 |
| M9 | F1 否证复核与现行条款对照（支撑） | ADR 一节 | 复现 `analyzer.js +1 −3 → E_INTERNAL`，说明为何局部放开不可行 | `docs/0.2/11-DECISIONS.md` DEC-18 |
| M10 | 影响面清单与回归计划（支撑） | ADR 一节 | 涉及 `parser`/`analyzer`/`eval`/`runtime`/`lang`/规范卷 A/新套件；G0 全套命令；冻结区零触碰 | `AGENTS.md` §2、G0 |
| M11 | 验收用例契约与回退方案（支撑） | ADR 一节 | 先约定 T4.1/T4.2 去掉绕行后的全链 replay 全 verified 目标；失败回退维持 F3 两段式 | 本计划 T4.1/T4.2 验收标准 |

#### T4.1 A2a-1：`CONSTRAINT` 内等值键分组计数（依 T4.0 通过）

**入口证据**：S-02 §9 第 2 项「哪怕只允许『对同一张表按等值键分组计数』的受限形态」，目标一次消掉手牌上限/牌池张数/每轮人次三类 `Seat.handSize` 影子计数列。

**验收标准**
1. S-02 模型去掉 `Seat.handSize` 影子列后，手牌上限/牌池张数/每轮人次三类约束以等值键分组 `COUNT(*)` 表达，`validate ok:true`，越界操作仍被同一约束拒绝（`E_INVARIANT`）。
2. 计数约束在提交前检查中的时序与 T4.0 草案一致；S-02 全命令链（最终存档 `saves/s05_discard.json` 或等价复跑链）`replay` 全 `verified`。
3. 非等值键分组、跨表聚合、规则体内 `COUNT(*)` 仍被既有错误码拒绝，不产生新的聚合语境逃逸。
4. **全局门禁**：G0 全绿。

#### T4.2 A2a-2：规则内受限 `ARGMAX` / 当前最高价原语（依 T4.0 通过）

**入口证据**：S-01 §9 第 1 项，消除内容包中 `bidder=0, round_no=0` 底价占位行；并关注 S-03 §9「不存在/全灭」与兵力对比能否统一表达。

**验收标准**
1. S-01 模型去掉底价占位行后，最高价/领先者由规则内受限 `ARGMAX`（或当前最高价原语）表达，`validate ok:true`，三场中最小复现 `L1-01-agg-rule.chalk` / `L1-06-agg-rule.chalk` 不再因 `E_SEM_AGG_POSITION` 失败；S-01 全命令链（最终存档 `saves/step13.json` 或等价复跑链）`replay` 全 `verified`。
2. S-03 能写出「兵力小于对方一半」类对比，`NOT Alive(loser)` 分层否定（本轮实测 `ok:true, strata:2`）与之一致，43 步 replay 全 `verified`。
3. 分层、不动点收敛、`prove` 节点与视角裁剪零回归；0 新错误码 / 0 新保留字 / 0 新 Host 方法。
4. **全局门禁**：G0 全绿。

---

### T5 — B 组其余体验与诊断修补

> T2 已吸收 B2 的「规则体函数诊断点名」部分；本项处理其余三项半，均不改语言语义与可见性策略。

| 子项 | 验收标准（可复跑判定） |
|---|---|
| **B1 `save verify` 坏档口径与退出码**（必须修复） | 对 `docs/trial/sessions/2027-01-01/S-03/adversarial/tampered-s14.json` 执行 `save verify`：`ok`/退出码与 `data.valid` 不再自相矛盾（明确约定并落地：坏档必须非 0 退出或 `ok:false`，且 `data.valid:false` 与 `E_SAVE_CHECKSUM` 可见性脱敏口径不变）；`--viewer 1` 仍输出「存档校验未通过（细节仅裁判视角可见）」，`--viewer '*'` 仍输出「存档校验和不匹配」；`--help` 与 `docs/ERROR-CODES.md` 同步口径；新增回归用例。 |
| **B2 余项：缺失存档文件与未知函数诊断**（体验优化） | `--save-in` 指向不存在文件时，错误信息点明「存档文件不存在」+ 路径，不再与「缺少必填参数」共用含糊表述（0 新错误码，复用 `E_ARG_MISSING` 并改 `message` 或按既有码表决策）；未知函数路径按 T2 点名函数名；S-03 `feedback.md` §6 P3-2/P3-4 两条复现均可复跑验证。 |
| **B3 写响应 `diff` 视角脱敏与发布说明点名**（体验优化） | 复现 S-03 `feedback.md` §6 P2-2：`--viewer 1` 执行 `attack(2,6)`，写响应 `diff` 不再回显隐藏单位 6 的整行原值；若按 S-09-04.2 保持写路径系统模式，则在发布说明 §5 显式点名「写响应 diff 为裁判全量，带 `--viewer` 不等于写路径脱敏」并给出安全用法；42 个可见性对抗点零越权、写路径 `revision`/`checksum`/replay 零回归；「派生关系受裁剪」（`Winner` 对斩首方为空）在发布说明 §5 同步写明。 |
| **B4 `docs/VERSIONING.md:147` 口径纠偏**（必须修复） | 该行「S3-1（BL-40 外部评审签字）、S3-3（第 3 场试用）、S3-5（发布材料定稿）未开始」与 `NEXT-STEPS.md` 及 `docs/trial/sessions/2027-01-01/trial-summary-2027-01-01.md` 冲突：改为如实反映 S3-3 已完成、S3-1 与 S3-5 未开始；`node scripts/check-doc-links.js` 0 断链，现行口径收敛到 `AGENTS.md` + `NEXT-STEPS.md` + `VERSIONING.md` + `docs/README.md` 四处。 |

**共同验收**：新增针对各最小复现的回归用例；0 新错误码 / 0 新保留字 / 0 新 Host 方法；**全局门禁 G0 全绿**。

---

### T6 — C 组交付闭环

| 序 | 任务 | 验收标准 |
|---|---|---|
| **C1**（人工闸门，**非编码任务**） | 项目方执行 BL-40 外部独立评审签字 | 取得项目方签字记录；对外口径方可由「0.4（内部发布，对外发行准备中；BL-40 签字未执行）、非 1.0」切换为「CHALK 0.4 对外发行（非 1.0）」；不得将签字伪造为编码任务或自动检查通过。 |
| **C2**（依 C1 口径） | S3-5 对外包干净环境安装 / 快速开始人工验收与发布说明终稿 | 现跑 `node scripts/package-release-04-external.js` 生成 `dist/chalk-0.4.0-external/`；按包内 `MANIFEST.json` 的 `verify` 命令在干净环境复跑全部通过（4 步冒烟 + 包内 `validate`/`query`/`execute`/`replay`）；发布说明写明「随机初始化归宿主/内容包」的理由（DEC-28/OP-04）、B3 的两处视角说明；桌面 AI 宿主人工验收如仍未做须如实标注未执行。 |
| **C3**（独立） | Workbench 启动与示例连贯体验最小修补 | 现跑 `node scripts/package-workbench.js` 生成 `dist/chalk-workbench-v0.4/`；`tests/workbench/e2e.js` 37/37、`structure-edit.js` 7/7；完成「打开示例 → 改规则 → 看 diff → 回放」的最简连贯路径人工走查，不扩张为可视化规则搭建器；`git status` 无新残留。 |

---

## 3. 明确不进本计划（维持现行口径）

| 候选 | 结论 | 依据 |
|---|---|---|
| `RANDOM` 位置放宽（规则/视图） | **不做** | 破坏 `rng` state 与 `actionLog` 确定性重放合同；S-02 明确接受随机初始化归宿主/内容包，S-03 未列入下版诉求；DEC-28 / OP-04 不变，发布说明写明理由 |
| 「不存在 / 全灭」正规语法糖 | **不单列** | `NOT Alive(loser)` 分层否定已可用（`ok:true, strata:2`）；归入 T4 验收关注项 |
| 宏参数化 / 棋盘尺寸进宏 | **证伪，不占排期** | S-03 `L1-05-macro-board-ref.chalk` 实测 `ok:true`，宏可引用外层 `BOARD(w,h)` 绑定变量；至多在教程补一条示例 |
| 含 `set` 的批量写（E2）、多操作原子批 | **暂缓于 D1** | 与 T1 条件效果重叠；非 A2 范围 |
| 桌面 AI 宿主人工验收、跨平台实测（LIM-12） | **D2/D3，暂不启动** | 须在 A/B/C 之后、有新游戏接入证据时按单项 ADR 立项 |
| 继续扩充审计与过程文档 | **停止** | 记录系统已显著压过产品，仅维护现行口径四处与必要证据 |

---

## 4. 计划使用方式

- **T1 已完成，当前唯一开工项是 T2**（详见 `output/T1-条件效果完成记录.md`）；T2 → T3 共用 0.5 edition 门控；T4 必须先过 T4.0 立项闸门（M7 已 Accepted，M1–M6 待补）；T5 的 B4 为最快可单独的文档纠偏。
- 每一项完成后，把「命令 + 真实输出摘录 + 存档/证据路径」追加到当日项目日志与对应测试/规范，不覆盖历史证据（`AGENTS.md` §2 C 层只读只增）。
