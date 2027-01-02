# ADR-0030：公理 A「规则即数据」定论——修订为「规则即声明制品」

- 状态：**Accepted（2027-01-01，项目方确认：P1-1 二选一选 A，修订公理 A）**
- 相关：[CHARTER.md](../CHARTER.md)（§2 / §4 / §6 / §7）、CHALK-0.2-GOALS.md（原链接 `../CHALK-0.2-GOALS.md` 已归档）、CHALK-0.2-CLEANUP-LEDGER.md（原链接 `../CHALK-0.2-CLEANUP-LEDGER.md` 已归档）、A6 意图吻合度审查（`docs/audit/2027-01-01/A6-charter-alignment.md` D1；证据区、不进对外包，不链接）、归档 ADR-0021 / ADR-0022（Suspended）、[ADR-0029](0029-product-delivery-decisions.md)
- 性质：**理念 / 口径决议**（不改语言语义、不改实现、不改 Host API 契约；0 新错误码 / 保留字 / Host 方法 / 信封字段）

## 问题

`CHARTER.md` §2 仍把公理 A「规则即数据（结构）」列为继续有效的五公理之一，可检验判断是「规则能被当作结构来读、写、组合、导出，而不只是被执行」；但 2026-12-30 方向修订后 §4 旧主线（Rule 五元组 + 六类 kind + 关系边 + 组合代数 + Page/Rulebase）已挂起并移入 `docs/archive/superseded/2026-12-30/`（ADR-0021/0022 Suspended、ADR-0024 Superseded），0.2–0.4 没有替代的规则元模型落地。A6 审查列为 D1：**「有效公理无交付」**，须二选一定论。

## 选项

| 选项 | 内容 | 结论 |
|---|---|---|
| **A. 修订公理 A** | 公理 A 重述为「规则即声明制品」：权威形态是 `.chalk`/`.chalkc` 文本制品，可保存、静态检查、经同语言元编程生成/复用；装载后经 Host 只读结构化元数据可读可导出；**不做**运行期一等可组合规则对象/规则库 | **采纳**（项目方 2027-01-01 决定） |
| **B. 0.5 立项规则元模型** | 保留公理 A 原义，把旧 Rule 五元组 / Page-Rulebase / 组合代数作为 0.5 方向重启 | 不采纳 |

## 决定（Accepted）

1. **公理 A 重述为「规则即数据（声明制品）」**：规则的权威形态是声明式文本制品（`.chalk` / `.chalkc`），它可保存、可静态检查、可经**同一语言**的元编程（`TEMPLATE`、`MACRO`、编译期 `IF`/`FOR`、模板命名空间、`lib/` L2 标准库）生成与复用；装载后可被结构化为元数据读出（规则组、规则条目、分层、依赖、列、定义域、证明）供查询、证明、解释与影响分析直接使用。
2. **可检验判断（新）**：规则制品可被静态校验、被同语言元编程生成/复用、经 Host API 以结构化元数据读取与导出，而不只是被执行。
3. **明确不做**：不恢复旧 §4 主线——不做运行期一等可组合规则对象、规则库（Page/Rulebase）、组合代数与有效值分解；不再以「统一规则结构」作为公理 A 的交付判据。
4. **0.4 现行交付对照（事实，可复跑）**：
   - 制品与元编程：`.chalk`/`.chalkc` 声明；`TEMPLATE` / `MACRO` / 编译期 `IF`/`FOR` / 模板命名空间与限定名 / `lib/` 四主题（S-08、S-10…S-16）；
   - 只读结构化读取：`objects.list`（含 `rule` / `view` / `constraint` / `operation` / `command` 条目）、`objects.describe`（`rule` → `columns` / `dependsOn` / `ruleCount` / `rules[{id,stratum,head}]` / `span`；`view` → `definition` / `dependsOn` / `recursive`；`constraint` → `goalCount`；`operation` → `params` / `requires` / `where` / `effects`）、`workspace.source`、`analyze.prove` / `analyze.impact` / `analyze.explainUnavailable`。
5. **术语处置**：`CHARTER` §6 中「规则制品」按本条更新；「规则元模型」「组合算子」「规则种类」标为**历史术语**（随 §4 挂起，不作现行口径）。
6. **红线不变**：不改 0.1 冻结面与 0.2–0.4 已发布语义；0 新错误码（104 行）/ 0 新保留字 / 0 新 Host 方法（21）/ 信封 13 字段不变。
7. **重启条件**：若未来确实需要运行期一等规则结构或更细的组合语义，须另立 ADR（0.5+ 候选），先有基准与证据；不得以「公理 A」之名回退现行方向。

## 理由

1. 2026-12-30 反馈校正后的主轴是「元编程 + 声明式规则 + 类 SQL 查询」三门一体；0.2–0.4 实际交付的正是声明文本、同语言元编程与只读元数据，公理 A 按实际交付重述，消除「有效公理无交付」的口径矛盾。
2. 0.4 已可通过 Host API 把规则「当作结构来读」：`objects.describe('rule')` 返回规则组列、依赖、规则条目与分层，`workspace.source` 返回模块源文本，`analyze.prove` 返回证明结构；「可写 / 可组合」落在语言层（宏、编译期生成、模板命名空间、L2 库）的装载期展开，而不是运行期对象模型。
3. 选 B 会把 0.4 对外发行后的路线拉入大改，且旧五元组/规则库至少需要新增元数据出口或语法，与「0 新 Host 方法 / 保留字 / 错误码」红线冲突；两场试用暴露的是表达力与文档/CLI 问题，无证据显示存在「运行期可组合规则对象」的需求。

## 代价与风险

- 公理 A 的强版本（运行期可读写组合的一等规则结构、有效值分解、规则库容器）不再宣称；相关能力若真实需要，只能 0.5+ 另立项。
- 旧术语仍散见于 `docs/archive/`、`archive/` 与历史证据（只读不改）；阅读旧材料时须按「历史术语」理解，`CHARTER` §6 已标注。
- 本次只改「为什么」的权威出处与决策记录，不改 `docs/CHALK-0.2-GOALS.md` 的 G1–G4 验收；`§1/§3/§5/§9` 不动。

## 验证方式

- `node scripts/check-doc-links.js` → 0 断链；`node scripts/scan-no-game-terms.js` → 0 命中。
- 无 `src/`、无测试断言改动；回归以 `node scripts/run-all.js --with-verify` 20/20 与 `node tests-v0.4/run.js` 37/37 复核文档改动未破坏断言。

## 变更影响

- `docs/CHARTER.md`：头部修订块增第 6 条；§2 公理 A 行与表下注记；§4 标题与挂起注记；§6 术语表（规则制品 / 规则元模型 / 组合算子 / 规则种类）；§7 C1 / C5 注记。
- `docs/adr/0030-axiom-a-rule-as-data-revision.md`（本文件）、`docs/adr/README.md`、`docs/README.md`（CHARTER 条目注记）、`NEXT-STEPS.md`（P1-1 关闭）。
- 无代码与测试变更。
