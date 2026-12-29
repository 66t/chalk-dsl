# CHALK 架构演化分析

> **分析对象**：CHALK 仓库（`E:/秘契资料/研究课题/[引擎]DRPG`）
> **依据**：`git log --all --reverse` 全量 49 个提交（2026-12-27 07:41 → 2026-12-29 11:42，作者均为 `CHALK Dev`）+ 2026-12-30 工作区未提交改动
> **分析日期**：2026-12-30
> **一句话结论**：三天里 CHALK 完成了四次「重心切换」——**R4/R5 工程冲刺（把语言做成可复跑基线）→ 复盘整改与版本重定基（v1.0 改称 0.1，目标从治理转回规则组合）→ 0.2 双线计划（Rule 数据结构原型 + 外部证据清账）→ 12-29 晚的语言表达力再校正（五游戏、IF/ELSE，尚未落地）**。架构本身没有推倒重来，但「什么算完成」的定义被反复收紧：从测试绿 → 可复跑 → 权威口径唯一 → 有独立外部证据 → 能被真实设计者用来写不同游戏。

---

## 演化时间线总览

49 个提交全部集中在 2026-12-27 至 2026-12-29（12-28 18:00 之后进入评估与 0.2 阶段）；工作区另有 1 批未提交改动（12-29 12:00–16:58）。

```html raw
<div class="master-tl">
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-a">A</span><span class="date">12-27 07:41–09:57</span><span class="commit">56d6ddf → c1dc091</span><span class="title">工程奠基：R0–R3 基线 + R4 硬化关闭</span></div><div class="desc">161 文件一次性入库（含 legacy compiler 归档）；MCP 受控写、104 错误码矩阵、Workbench MVP、三端一致性、R4 审查闭环（9 个提交）。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-b">B</span><span class="date">12-27 10:05–12:14</span><span class="commit">8478d5c → 63ce9e9</span><span class="title">R5 交付与规范冻结</span></div><div class="desc">三案例完整版、跨类型示例、164 条款规范（当时叫 v1.0）、黄金集 + 一条命令回归、Workbench 打包、MCP 联调日志、A1–A18 验收、R5 关闭（8 个提交）。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-c">C</span><span class="date">12-27 16:24–23:42</span><span class="commit">ddc919d → 99dc74a</span><span class="title">严查整改 + 对外材料</span></div><div class="desc">MCP 2026-07-28 对齐（E-11）、求值限额归因、版本契约条款、手册网页、20 分钟纪录片、项目管理论文。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-d">D</span><span class="date">12-28 00:37–10:12</span><span class="commit">19b3827 → c8b636f</span><span class="title">复盘整改与版本重定基：v1.0 → 0.1，确立 0.2</span></div><div class="desc">ADR-0020 目标层级；100 文件全仓版本号校正；CHARTER + ADR-0021/0022；docs 49 处归档重命名；page-model 原型；rider-chalk 插件首次入库；审计报告；可复现基线闭环。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-e">E</span><span class="date">12-28 18:07–12-29 00:07</span><span class="commit">07d27d9 → 6ed4033</span><span class="title">G0 收口与 22 角色评估 → 0.2 双线计划</span></div><div class="desc">WP1 规则组合基准 10 类 12 例；ROUND_0002 22 角色评审 → V2/V3/V4 裁决 → CURRENT_ISSUES；0.2 计划改为「P 线理念 × F 线清账」、M0–M3、9 个决策门。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-f">F</span><span class="date">12-29 00:39–01:07</span><span class="commit">2558ea8 → 49d77f6</span><span class="title">0.2 M0 收口：语义定形 + 基线加固</span></div><div class="desc">Rule L1 v1（六类 kind）、静态消歧提案、prove 赋值型修复、ADR-0023 版本契约、WP1 并入 run-all（20/20）、最小 CI 与干净克隆复跑记录。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-g">G</span><span class="date">12-29 01:24–10:01</span><span class="commit">b2cb862 → 5db9b08</span><span class="title">0.2 M1 原型：Rule 数据结构真的被求值</span></div><div class="desc">L2 内存投影 + 静态消歧 + 影响分析（92/92）；Definition→Instance→Result 组合求值与来源解释（107/107）；解释器映射表；F-5 同题对照任务包 33/33；Workbench 首次打开小修。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-h">H</span><span class="date">12-29 10:08–11:42</span><span class="commit">f1d3841 → 1935803</span><span class="title">0.2 M2 决策、模式库与编辑器资产</span></div><div class="desc">ADR-0024 裁定「留模式库+检查器」；属性/技能/状态三套示例 + 72 checks；P-5 收口；F-5 执行包（0/2 参与者，AI 模拟演练）；Rider 插件 0.2.0（11/11 JUnit、独立 CI）。</div></div>
  <div class="mt"><div class="dot"></div><div class="ph"><span class="badge b-d">W</span><span class="date">12-29 12:00–21:23</span><span class="commit">工作区（未提交）</span><span class="title">命名绑定 + 教程 + 新方向输入</span></div><div class="desc">ADR-0025 命名绑定落地（parser/analyzer/template + 5/5 测试 + 插件同步）；CHALK-TUTORIAL.md；21:23 项目负责人粘贴 `提示词2/3`：五游戏、IF/ELSE、HP 归零——尚无 01–08 响应文档。</div></div>
</div>
```

---

## 阶段详解

### 阶段 A（12-27 07:41–09:57）：以「可复跑工程」立身

- `56d6ddf` 一次入库 161 文件 / +39,055 行：`src/` **20 个文件在起点就是现在的形状**（core/sema/interp/runtime/persist/host/mcp/cli），另有 `archive/legacy-chalk-m0-m4/src/chalk/compiler.js`——旧版含 compiler 的历史快照被**隔离归档、不参与构建**，与 ADR-0001「解释器直解」形成清楚对照。
- `6c974e7`（R4-9）：`src/mcp/server.js` +863 行、`tests/mcp/run.js` +820 行，把 MCP 从只读推进到「elicitation 审批 + HMAC requestState + 一次性 nonce + JSONL 审计」的受控写。
- `37f54c4`（R4-10）：`workbench/public/app.js` +1235 行、`tests/workbench/e2e.js` +601 行，Workbench 从外壳变成可写工作台（`confirm` 门 + 七步旅程）。
- `c1dc091`（R4-12）：首次出现 `*-REVIEW.md → *-REWORK.md → *-CLOSURE-REVIEW.md` 的「审查→返工→关闭复审」闭环，从此成为每个阶段的固定收口仪式。

### 阶段 B（12-27 10:05–12:14）：R5 交付与规范冻结

- `6fe1826` 新增 `CHALK-SPEC-v1.0.md` 886 行（164 条款）；`3f59b7f` 黄金集 10 用例/106 步 + `scripts/run-all.js`，回归第一次有「一条命令」入口；`63ce9e9` R5 关闭。
- 这一阶段的冻结面（规范 + Host API 21 方法 + 存档格式 + 测试计数）后来成为 0.2 的**不可动边界**：此后所有新语义都被要求「不改 0.1 冻结面、不增测试计数、先证据后语法」。

### 阶段 C（12-27 16:24–23:42）：严查与对外叙事

- `ddc919d` 一次修正 MCP 协议版本对齐（E-11）、求值超限归因（E-12）、SAVE-11/WB-08（E-13）与 LIM-02 规模上限；`67c6359` 单页教程；`fe37925` 纪录片；`99dc74a` 项目管理论文。
- 演化信号：项目开始同时生产**面向人的传播材料**，但也因此积累「v1.0 已发布」的对外口径——这正是下一阶段被推翻的对象。

### 阶段 D（12-28 00:37–10:12）：版本与目标的「重定基」

- `19b3827`：领导复盘 → ADR-0020 把目标层级改为「游戏对象 → 基础规则 → 规则修饰与组合 → 求值」，治理降为工程价值；新增 R6 backlog BL-50…BL-55（24 条）。
- `87eedd7`：100 文件 / +1024 −849 的**全仓版本号校正**——README、验收、发布说明、ADRs、论文、纪录片文稿统一把「v1.0（发布候选）」改成「0.1（开发基线）」，下一版从 v1.1 改成 0.2；同时 **删除** `.miora/`、视频构建产物与空目录。
- `22814f6`：`docs/` 大重组（**49 处 rename**），`CHARTER.md` 首次成文，ADR-0021/0022 落盘，`prototypes/page-model/` 与 `plugins/rider-chalk/` 首次入库，`archive/PROJECT_OVERVIEW_AND_STATUS-2026-12-28.md` 2425 行审计报告。
- `c8b636f`：可复现基线闭环——测试改独立临时根、6 处口径校准、审计补记。

### 阶段 E（12-28 18:07–12-29 00:07）：从「角色评审」到「双线计划」

- `1af3a40` 补全 WP1（10 类 12 例）；`e977aab` 22 角色面板 → `805b197` V4 正式裁决 → `4c361a8` `CURRENT_ISSUES.md`（B1/B2/B3/P1-1…P1-5）；`e89784a` 下一切片提案；`6ed4033` 把 0.2 计划重写为 P 线（P-1…P-7）+ F 线（F-1…F-8）+ M0–M3 + 9 个决策门。
- 关键变化：**计划的最小单位从「功能」变成「可复核证据」**——每项任务带交付物与验收判据，F-5 明确不能拿 AI 角色评审冒充用户证据。

### 阶段 F（12-29 00:39–01:07）：0.2 M0 收口

- `2558ea8`（34 文件 / +1152 −200）是 0.2 的「定形提交」：16 号 v1、17 号消歧提案、`src/interp/prove.js` 修赋值型规则头绑定、ADR-0023 版本契约、WP1 并入 `run-all` 改为 20 项、`.github/workflows/ci.yml`。
- `fc3a3ae` 统一 LF 行尾修「干净克隆 CRLF 失败」；`b304cd5` / `49d77f6` 记录 Actions 首跑与干净克隆复跑。**「环境可复现」第一次跨出本机。**

### 阶段 G（12-29 01:24–10:01）：M1 原型——Rule 数据结构进入求值

- `b2cb862`（P-3，12 文件 +1380）：`prototypes/rule-model/` 首次出现，`rulebase.js` 500 行内存投影、`check.js` 262 行静态消歧、`impact.js` 影响分析、`probe.js` 367 行（92/92）。
- `06d7d2a`（P-4/P-5/P-7，8 文件 +1159）：`eval.js` 588 行组合求值、`eval-probe.js` 202 行（107/107）、`INTERPRETER-MAPPING.md`。
- `5db9b08`（F-5/F-6）：同题对照任务包与 Workbench 默认文件/手册入口/首次打开冒烟。
- 架构信号：**新语义全部先在 `prototypes/` 证明，不碰 `src/`**；原型不落盘、不是 IR、不进 20 项口径。

### 阶段 H（12-29 10:08–11:42）：M2 决策与交付物

- `f1d3841` ADR-0024：P-6 裁定「修饰/组合语义留模式库 + 静态检查器，0.2 不新增语言语法」——这是演化中的一次**克制**：有能力进语言，但证据不足就不进。
- `752db33` 模式库三套示例（`attribute`/`skill`/`state`）+ `_template` + 7 个负例 + `conventions.js` 告警；`REPORT.md` 入库。
- `6aff9a1` / `9b66335` F-5 盲化执行包与招募文案；`37d29f3` F-7/F-8 Rider 插件 0.2.0（25 文件 +1815，含 `ChalkCliValidateAction.kt`、`RuleChecks.kt`、独立 CI）；`1935803` 记录插件 CI 首跑。
- 残余被明确写下：**真实参与者 0/2、B3 未关闭、F-5 未闭环**。

### 阶段 W（12-29 12:00 之后，工作区未提交）：两条相反的力

1. **可读性小步改良**：ADR-0025 命名绑定落地（`parser.js` 前瞻 `IDENT ':'`、`analyzer.js` `expandNamedColumns`、`template.js` 克隆 named 参数），`tests/named-binding/run.js` 5/5，`examples/dnd/system.chalk` 与 Rider 插件解析器同步；`CHALK-TUTORIAL.md` 37 KB 面向新手入门教程。
2. **方向性大问题浮出**：`docs/requirements/提示词2.txt`（21:23）给出负责人的两点批评——HP 被打到负数应**强制归零**而非约束失败回滚；规则写法太啰嗦（一个 IF 拆两条 `EffectiveAtk` 规则），要求语言能描述俄罗斯方块、中国象棋、国际象棋、斗地主、炸金花，并要求 8 份响应文档。`docs/requirements/提示词3.txt` 是另一份「游戏规则元语言 / 最小核心」的分析意见。

---

## 决定性重构深挖

### 重构一：`87eedd7` 版本重定基——不改变代码语义，改变「项目是谁」

`git show --shortstat 87eedd7` → **100 files changed, 1024 insertions(+), 849 deletions(-)**。逐类看：

| 迁移/变化 | 旧 | 新 | 说明了什么 |
|---|---|---|---|
| 规范文件名 | `docs/spec/CHALK-SPEC-v1.0.md` | `docs/spec/CHALK-SPEC-v0.1.md` | 164 条款内容不变，仅版本语义从「已发布」变成「开发基线」 |
| 发布说明 | `RELEASE-NOTES-v1.0.md` | `RELEASE-NOTES-v0.1.md` | 对外口径整体降级，避免「未验证就宣称发布」 |
| 计划 | `docs/CHALK-0.2-PLAN.md`（v1.1 改为 0.2） | 同左 | 下一版从「增量」变成「规则组合研究主轴」 |
| 清理 | `.miora/`、视频构建产物、`.gitkeep` | 删除 | 把过程性缓存与产物赶出仓库 |
| 文档 | 新增 `VERSIONING.md`、`CHALK-0.1-STAGE-SUMMARY.md` | — | 版本口径第一次有单一权威 |

**本质**：这是一次「**身份重构**」而非代码重构。`src/` 行为零变化（回归 19/19 保持），改变的是项目对自身的定义：从「已交付 v1.0 的规则引擎」回到「0.1 基线 + 待验证的 0.2 研究计划」。它直接回应了阶段 C 积累的过度声明风险。

### 重构二：`22814f6` 文档空间重组——49 处 rename 把「历史」与「现行」分开

| 旧路径 | 新路径 | 职责变化 |
|---|---|---|
| `docs/phase-reports/*`（R1…R5、审查/返工/审计等） | `docs/archive/phase-reports/*` | 阶段过程文档变为只读历史，不再随口径改写 |
| `docs/phase-reports/R4-ERROR-CODES.md` | `docs/ERROR-CODES.md` | 仍在生效的契约从归档提升为顶层权威 |
| `docs/GRL-PROJECT-PLAN.md`、`LEGACY-REVIEW.md`、`M3-M6-PLAN.md`… | `docs/archive/plans/` | 旧企划退役，现行角色由 `CHARTER + CHALK-0.2-PLAN` 接管 |
| `docs/adr/0001…` | 新增 `0021`/`0022` | 决策体系扩张到「规则制品 vs 执行 IR」「Rule/Page/Rulebase」 |

`22814f6` 统计：**133 files changed, +8586 −777**，其中 rename 49 处。同日 `CHARTER.md` 的「五公理 + 三层划分 + `Rule` 五元组 + 冲突登记」成为后续所有设计的引用底座；`docs/README.md` 的「同一事实只在一个权威出处定义」成为文档制度。

### 重构三：`2558ea8` M0 定形——把「说法」变成「门禁」

| 文件 | 变化 | 意义 |
|---|---|---|
| `scripts/run-all.js` / `scripts/verify/verify-r5.mjs` | 套件 19→20，计数口径同步 | WP1 从「独立研究脚本」升为回归基线的一部分 |
| `src/interp/prove.js` | +32 行赋值型规则头绑定修复 | 消除 22 角色评审的最高频阻断（19/22 提到 `E_EVAL_TYPE`） |
| `docs/adr/0023-save-version-contract.md` | 新增 93 行 | 存档版本策略从 PENDING 变成 fail-closed 决策 |
| `docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md` | +290 行改写 | 单一权威 kind 目录（六类）落地 |
| `.github/workflows/ci.yml` | 44 行 | 第一次离开本机的自动化门禁 |
| `migrations/samples/three-hop/*` | 新增 6 文件 | 版本契约有可执行样例，不只是文字 |

**三条分层本质**：
1. **语义层不动壳**：修 `prove` 是内核行为修正，但 0.1 规范不改（`tests/run.js 58/58`、`tests/r4 225/225` 保持）——冻结面与内部实现被刻意分离。
2. **证据层升格**：一个研究脚本（WP1）被并入 `run-all`，意味着「研究结论」与「发布基线」开始共用同一张回归网。
3. **文档层分级**：`docs/research/` 下 16 篇冻结计数不变（P-5 说明里专门解释「15 号未独立落盘」），新研究以 16/17 号续编——保持「研究稿总数」这一外部可核计数稳定。

### 文件迁移对照表（三次提交合并观察）

| 职责类别 | 早期位置 | 当前位置 | 迁移性质 |
|---|---|---|---|
| 规范 | `docs/spec/CHALK-SPEC-v1.0.md` | `docs/spec/CHALK-SPEC-v0.1.md` | 重命名 + 口径降级 |
| 阶段报告 | `docs/phase-reports/` | `docs/archive/phase-reports/` | 归档化 |
| 错误码矩阵 | `docs/phase-reports/R4-ERROR-CODES.md` | `docs/ERROR-CODES.md` | 生效契约提升 |
| 理念/计划 | `docs/GRL-PROJECT-PLAN.md` | `CHARTER.md` + `CHALK-0.2-PLAN.md` | 旧企划退役，新双文档接替 |
| 规则模型研究 | `docs/research/03-*.md`（草案） | `docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md`、`17-…` | 追加新篇，旧稿冻结 |
| 新语义代码 | 无（仅 0.1 `src/`） | `prototypes/rule-model/**` | **平行原型**，不迁入 `src/` |
| 编辑器 | 游离 `plugins/rider-chalk/`（缺 README/动作/测试） | 0.2 正式资产（README/11 JUnit/独立 CI） | 从游离资产转为受测资产 |
| 教程 | `docs/manual/index.html`（网页） | 新增 `docs/CHALK-TUTORIAL.md`（未登记） | 面向新手，待入索引 |

---

## 需求反向驱动核心的证据

CHALK 没有「领域层反向驱动基础层」的 UOM 式结构（核心无领域词），但存在三条同构的「**外部需求 → 引擎能力**」下沉：

1. **MCP 受控写需求 → 协议与 Host 能力下沉**（`6c974e7`）：为满足「AI 代理可写但不能乱写」，`src/mcp/server.js` 单次提交 +863 行，新增写工具描述、状态签名、审计；随后 `ba4a3af` 把 `workspace.source`、`save.list/inspect/verify/migrate`、`analyze.prove` 追加进 Host（15→21 方法）。**协议层的安全需求被固化成 Host 契约**，而不是只留在 MCP 适配器。
2. **同题对照暴露的表达落后 → 语法糖下沉到语言前端**（工作区未提交）：F-5 走查与模拟反馈「规则写法太啰嗦/要数格子」；ADR-0025 直接把「命名绑定」放进 `parser.js` + `analyzer.js`，且**强制在 `bodyHash` 之前 desugar**、不改 `Rule`/`Host API`/求值器。方向是「表面可读性改进 → 前端规范化」，保持内核零扩散。
3. **负责人五游戏要求 → 尚停留在输入层**（`docs/提示词2/3`）：要求用同一门语言表达俄罗斯方块、象棋、斗地主等，并要求 IF/ELSE、集合、随机、时间等表达；`docs/requirements/提示词3.txt` 明确提出「游戏规则元语言 + 最小核心 + 标准库分层」。**目前没有对应代码、ADR 或 01–08 文档**，是 0.2 之后最大的反向驱动源，也是对阶段 H「0.2 不新增语法」决策（ADR-0024）的直接张力：P-6 只说「修饰/组合不进语言」，并未解决「条件分支/局面/牌型如何简洁表达」。

---

## 演化规律总结

### 维度对比表（演化前 vs 演化后）

| 维度 | 12-27 基线（阶段 A/B） | 12-29 收口（阶段 H/W） | 驱动因素 |
|---|---|---|---|
| 版本口径 | 对外称 v1.0（候选发布） | 0.1 开发基线 + 0.2 研究版 | 负责人复盘 + 口径风险 |
| 规范权威 | 规范 v1.0 直接增补 | 0.1 冻结不改；新语义走 ADR + 后续语言版本（`RULE-11` 只记 ADR-0025） | R5 验收锁定 164 条款 |
| 规则数据结构 | `Rule` 只是 0.1 语法概念（表+规则+视图手工模拟修饰） | `Rule` 五元组 + 六类 kind + 关系边 + Page/Rulebase + Definition→Instance→Result（原型 107/107） | 22 角色评审 B1 |
| 新能力落点 | 直接改 `src/` 与规范 | 先进 `prototypes/` 验证；决策门后要么留模式库（P-6），要么前端语法糖（P-1/ADR-0025） | 「先证据后语法」总原则 |
| 回归口径 | 14 套件 → 19 项 | 20 项（并入 WP1）+ 独立原型探针（92/92、107/107、72/72）+ 插件 11 JUnit | F-4 证据加固 |
| 自动化门禁 | 无 CI，本机复跑 | GitHub Actions 主 CI + 插件独立 CI + 干净克隆复跑记录 | F-4/P1-5 可复现性 |
| 编辑器资产 | `plugins/rider-chalk` 游离（缺动作/测试/README） | 0.2 正式资产（0.2.0、CLI 校验动作、11 JUnit、README、独立 CI） | F-7 生态接入 |
| 外部证据 | 仅内部测试与 AI 评审 | 同题对照 3 实现 11 向量（33/33）+ 执行 harness（机制 27/27）+ **真实用户 0/2** | B3 外部证据缺口 |
| 文档制度 | 阶段报告与现行文档混放 | 现行四类主文档 + archive 只读 + 链接检查（442 链接 0 断链） | F-1 口径归一 |
| 变更节奏 | 单日 25+ 提交的冲刺 | 每阶段「实现→自验→审查→关闭」+ 每天日志 | 过程治理内化 |

### 驱动力量（4 条）

1. **范式觉醒（被评审逼出来的）**：`19b3827 → 87eedd7 → 6ed4033` 连续三步把项目从「治理/平台叙事」拉回「规则及其组合的研究中心」；此后每一项工作都要能映射到五公理或 0.2 出口判据。
2. **工具/证据驱动**：`run-all`、黄金集、CI、探针、`harness`、JUnit——每次「宣称」都被要求绑定一条可复跑命令；数字口径（20 项、514、104 码）被写进多个校验脚本，迫使变更同步。
3. **外部需求反向驱动**：MCP 受控写 → MCP 协议/Host 方法；Workbench 首次打开体验 → F-6 小修；规则啰嗦 → 命名绑定；五游戏要求 → 待落地的语言表面改造。
4. **人的判断反复纠偏**：12-28 复盘（目标层级）、12-29 G0 后被 22 角色评审拉回问题清单、12-29 晚负责人直接否定现有表达力。**项目最有活力的部分恰恰是它不断承认上一版定义不够。**

---

## 结论

- 49 个提交的演化不是「越写越多功能」，而是**把完成定义从工程绿推进到证据与可理解性**：0.1 冻结 → 0.2 双线 → 语言表面再检视。
- 决定性节点是三次「重定基」而非任何单次代码重构：版本口径（87eedd7）、文档/权威（22814f6）、门禁/证据（2558ea8）；它们共同保住了 0.1 冻结面与回归基线，同时把新能力隔离在原型与模式库。
- 当前演化处在**新的范式张力点**：ADR-0024 的「0.2 不增语法」与负责人「要能写五种游戏、要 IF/ELSE」的要求正面对撞。下一步演化大概率不是继续加厚 Rule 原型，而是先做能力审计与表达模型（01–08），再决定 0.3 的语言表面与标准库边界。

---

*本报告为「深度项目分析」三份产物之一：`docs/archive/analysis-2026-12-30/CHALK架构实现分析.md` · `CHALK架构演化分析.md` · `CHALK第一性原理与设计巧思分析.md`*
