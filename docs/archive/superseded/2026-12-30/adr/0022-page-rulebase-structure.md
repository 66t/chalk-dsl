# ADR-0022：规则数据结构的三层落地——`Rule`（记录）→ `Page`（规则页）→ `Rulebase`（规则库）

> **⚠ 已挂起（SUSPENDED，2026-12-30 方向校正）**
> 本文属于旧 0.2 主线（Rule 内部数据结构 / 静态消歧 / 模式库 / 属性修饰切片）的产出。2026-12-30 反馈判定该主线目标过窄、优先级偏移、语言表面未解决，**本文不再作为当前开发依据或权威口径**；仅降级为**现状审计输入与历史证据**，保留路径以免断链。
> 现行 0.2 目标见 [CHALK-0.2-GOALS.md](../../../../CHALK-0.2-GOALS.md)；清理台账见 [CHALK-0.2-CLEANUP-LEDGER.md](../../../../CHALK-0.2-CLEANUP-LEDGER.md)。

- 状态：**Suspended（挂起待复核，2026-12-30 方向校正）**；原 Accepted（2026-12-29，项目负责人经 0.2 决策门 D-02「先修订后接受」批准）
- 修订：2026-12-29 按 [16-RULE-DATA-MODEL.md](../research/16-RULE-DATA-MODEL.md) v1 做术语修订（投影记录的结构种类改名 `recordKind`，`kind` 专指 16 号六类语义种类；`composition`/`relations` 与 16 号 §1.2/§3 对齐）；修订记录见文末。
- 相关：[CHARTER.md](../../../../CHARTER.md) §4、[ADR-0021](0021-rule-artifact-vs-execution-ir.md)、[ADR-0001](../../../../adr/0001-C1-interpreter-not-compiler.md)、[CHALK-0.2-PLAN.md](../../../history/CHALK-0.2-PLAN.md) §2、规范 MOD-01/MOD-09、规范勘误 E-14
- 性质：**确立数据结构与类比口径**；不改 v0.1 冻结语法/语义、不改 Host API、不改错误码、不落盘执行 IR
- 证据：`prototypes/page-model/probe.js`（形状探针，`RESULT: PASS (checks=19, failed=0)`）

## 问题

1. 项目方把立项理念落成一个数据库类比：**CHALK = SQL，PAGE = 表，RULE（游戏规则）= 数据库**——传统数据库用 SQL 建表、表组成数据库；CHALK 用 CHALK 声明建页、页组成规则库。需要把这一层结构设计出来并回答「`Rule` 这种数据结构如何做」。
2. 现状（0.1）：所有声明并入一个**扁平 `model`**（`types/tables/ruleGroups/views/constraints/operations/commands` + 全局命名空间），`MODULE` 只是文件/模板机制（普通声明仍进全局名字空间，MOD-09）；没有页级边界、页接口、页指纹；规则制品没有可落盘/可组合的单元；存档/迁移没有页粒度契约；`Rule` 五元组（CHARTER §4）没有承载结构。

## 概念与命名

| 层 | 名称 | 数据库类比 | 说明 |
|---|---|---|---|
| 行 | **`Rule`**（规则；记录） | 表里的**行** | 一条结构化规则记录：五元组 + 种类 + 签名 + 关系 + 来源 |
| 表 | **`Page`**（规则页） | **表** | 声明建出的单位：页接口/页模式 + 一组 `Rule` 记录；**页内声明即「行」** |
| 库 | **`Rulebase`**（规则库） | **数据库** | 页的组装：目录 + 跨页引用 + 契约（页指纹）+ 唯一的执行/存档/迁移单位 |

- **命名消歧**：`RULE` 关键字继续只指单条规则（`RULE Playable(...) { … }`）；项目方语境里「RULE（游戏规则）= 数据库」这一级在规范/代码中称 **`Rulebase`（规则库）**——否则「一条规则」与「整套游戏规则」同名，直接违反公理 C（无语义歧义）。Workbench 的界面页面称「界面」，模型里的 `Page` 称「规则页」。
- **与现有构件的关系**：`MODULE` = 文件/装载单元（0.1 已有）；`Page` 建在其上（L2：一个模块 = 一页；L3 才允许一模块多页）；`Rulebase` 由页组装。`TABLE`/`SAVE TABLE` 是**页拥有的数据模式**（数据行仍由内容包/存档承载，属数据层），不是页本身。
- **类比边界（诚实说明）**：SQL 是「库 → 模式(schema) → 表 → 行」；本设计压成「规则库 → 规则页 → 规则记录」三级 + 页内数据模式。页同时带有表的性质（声明建出的单位、有模式、有行）与 schema 的性质（页内声明的命名空间）。扁平化是刻意的（公理 D：少一层概念）。

## 决定

### 决定 1：三层结构（`Rule` / `Page` / `Rulebase`）

**`Rule`（规则记录）** —— 统一的一等结构：

| 字段 | 含义 | 0.1 来源（确定性投影） |
|---|---|---|
| `id` / `name` / `page` | 身份：`<page>.<name>` | 声明名 + `module` 归属 |
| `recordKind` | **结构**种类（投影记录形态）：`rule` / `view` / `constraint` / `operation` / `command` / `table` / `save-table` / `type` / `enum` | 语法构件 |
| `kind` | **语义**种类（16 号单一权威六类，可空）：`FACT` / `DERIVE` / `MODIFY` / `GATE` / `INVARIANT` / `EFFECT` | 0.1 无，不推断；按 16 号 §1.1 映射 |
| `signature` | 对外签名（列/形参/键/枚举值） | `columns` / `params` / `keyColumns` |
| `subject` | 作用于什么：`[{ref, role:'defines'|'reads'|'guards'|'writes'}]` | 头关系、引用表、约束体、`EFFECTS` |
| `applicability` | 何时适用：前提目标、分层、`REQUIRES` 数 | 规则体 / 约束体 / `requires` |
| `meaning` | 语义体：种类相关摘要 + **`bodyHash`**（去 span 规范语义哈希） | 分析产物（只读引用，**不复制求值逻辑**） |
| `composition` | 与其他规则如何共同作用：0.1 缺省 `union`（同名规则并集）/ `and`（约束合取）/ `single` / `sequence`（操作效果按序）；0.2 按 16 号 §1.2 的 `policy` 9 值 + `stacking`/`lifecycle`/`when` 承载 | 求值语义的显式化 |
| `relations` | 0.1 结构投影边：`depends-on` / `reads` / `guards` / `requires` / `writes` / `invokes`；0.2 另按 16 号 §3 追加 8 种 L1 `RelationEdge`（`depends_on`/`derives`/`modifies`/`overrides`/`excludes`/`blocks`/`constrains`/`combines_with`） | `deps` / `depGraph` / `requiresRefs` / `effects` |
| `provenance` | 来源：`file` + `span`（不入指纹） | 声明 span |

**`Page`（规则页）**：

- `name`（唯一；0.1 = `MODULE` 名，缺省入口 `main` / 被导入文件取文件名）· `file` · `entry`
- `records: Rule[]`（本页全部规则记录）
- `schema`（`records` 的派生投影，不另存）：`types` / `enums` / `tables` / `saveTables`
- `interface`: `exports`（0.1：`EXPORT` 模板名）+ `imports`（0.1：`IMPORT` 边）
- `fingerprint`: 页语义指纹（对 `records` 的语义字段排序后 canonical JSON 取 `fnv1a`；**不含路径/行号/注释/声明书写顺序**）

**`Rulebase`（规则库）**：

- `name`（0.1：入口模块名）· `languageVersion` · `systemVersion`
- `pages: Page[]`（按名排序；依赖由 `imports` 表达，**顺序无语义**）
- `catalog`: 现有扁平 `model`（对象合并后的权威语义视图，**解释器继续只读它** → 0 行为变化）
- `contract`: `{ languageVersion, systemVersion, contentPack, pages:[{name, fingerprint}] }`——供存档/迁移/重放（写入存档属后续步骤）

**0.1 构件 → `recordKind` 映射**：`RULE`→`rule`（`composition: union`）；`VIEW`→`view`（`single`）；`CONSTRAINT`→`constraint`（`and`）；`OPERATION`→`operation`（`sequence`）；`COMMAND`→`command`；`TABLE`/`SAVE TABLE`→`table`/`save-table`；`TYPE`/`ENUM`→`type`/`enum`。**四构件语义不变**（承 ADR-0021）；`recordKind` 是投影形态，**不是**语义种类——语义种类只认 16 号 §1 的六类 `kind`（映射见 16 号 §1.1）。

**不变量**：

- I1 每个声明恰属一页；页名与页内声明名唯一；不同页声明同名 → 装载期冲突（0.1：`E_SEM_DUPLICATE`）。
- I2 每条 `Rule` 可追溯到页 + span。
- I3 每条跨页引用在目标页可解析（0.1 全局可见；L3 收窄为接口可见）。
- I4 `contract` 是页指纹集合的确定性函数。
- I5 页指纹：**格式/注释/改名/声明换序不改；语义改变必改**（E-14：声明层与书写顺序无关）。
- I6 `Rule` 是分析产物的**只读投影**（单一事实来源），不复制求值逻辑、不产生第二套语义；不落盘为执行 IR。

### 决定 2：分步实现（L2 先做结构，L3 才动语法）

1. **L2（0.2 可做；不改语法、不改语义、不改 Host v1 现有方法）**
   - 新增 `src/sema/page-model.js`：`buildRulebase(model)` → 按 `module` 归属把声明装成 `Page`、把每个声明投影为 `Rule` 记录（含 `bodyHash`）、派生 `relations`、计算页指纹；`Rulebase.catalog` 即原 `model`。
   - `src/core/loader.js` 末尾挂 `model.rulebase`（旧字段不动；`eval`/`host` 读法不变，行为零变化）。
   - Host/Workbench 先按 `objects.list` 已有的 `module` 字段做页分组展示（0 新 API）；正式只读方法（如 `rulebase.describe`）与「页指纹写入存档契约」各另立 ADR。
2. **L2+（另立 ADR）**：Host 只读页方法（追加式）、存档契约记录页指纹（需 save 版本迁移）、页作用域迁移检查。
3. **L3（后续版本；须新规范版本 + Accepted ADR）**：`PAGE <Name> { … }` 语法（缺省文件即页，旧文件兼容）；`RULEBASE` 组装声明（启用/禁用页、页版本）；接口可见性与导出；跨页修饰/覆盖（与 WP1/WP3 决策绑定）。

**明确不做**：落盘执行 IR / 字节码（ADR-0001 原意）；L2 改任何求值行为、语法、错误码、Host v1 现有方法语义；无证据的新关键字。

## 选项与取舍

- **A 只写概念、不改结构**：公理 A 仍停在纸面，页/库不能被工具、存档、迁移消费。不采纳。
- **B 结构先行（L2 投影），语法后置**：零语义风险、可复跑证据、立刻给 Host/Workbench/0.2 组合研究一个稳定单位。**采纳**。
- **C 立刻加 `PAGE`/`RULEBASE` 语法**：越「先证据后语法」红线，动解析器/冻结面/全部计数。暂不采纳（留给 L3）。

## 理由

- 页/库结构是现有模块图与 `module` 归属的**升级**，不是另起语义：0.1 的对象已带 `module` 标签，投影可 1:1 覆盖。
- `Rule` 记录把 CHARTER §4 五元组变成可检查的数据；`composition` 字段是 0.2「规则组合成为一等语义」的挂载点（修饰/覆盖/互斥都落在记录上，而不是继续当建模模式）。
- 页指纹给「规则制品可版本化、可组合、存档可校验」提供可复算依据，且不碰执行产物。

## 代价与风险

| 风险 | 应对 |
|---|---|
| 把 `Rule` 记录写成第二套语义/求值逻辑 | I6：记录只引用分析产物 + `bodyHash`；语义仍以 `model` 为权威，冲突以规范为准 |
| 页指纹不稳定（路径/span/顺序渗入） | 指纹前 `stripSpans` + 按规范 JSON 排序；探针已验三条不变量；实现时加回归断言 |
| 重名模块导致页名碰撞 | 页身份以 `name` 为主键，装载期校验唯一；冲突报既有 `E_SEM_DUPLICATE` 语义 |
| 概念膨胀：页/库变新名词堆叠 | 只有三级：记录 / 页 / 库；`MODULE` 退为文件单元；L2 不增任何语义词 |
| 提前设计 L3 语法倒逼冻结面 | 本 ADR 不写语法；L3 须另立 Accepted ADR 且新规范版本 |
| 误读为「开了 IR/缓存后门」 | 承 ADR-0021：只允许规则制品（可落盘、权威源），禁止执行 IR；`catalog` 仍仅内存 |

## 验证

- 形状探针：`node prototypes/page-model/probe.js` → `RESULT: PASS (checks=19, failed=0)`
  - 7 个示例：7 页、目录对象 147 ↔ `Rule` 记录 147（1:1，0 遗漏）；两次装载指纹一致（确定性）；
  - 多模块夹具（`main`+`lib`）：2 页、对象各归其页；
  - 页指纹：加注释/空行同、规则声明换序同、改一条比较运算异。
- 本 ADR 为结构决策，不改 `src/`/`tests/`：全量回归仍须 `node scripts/run-all.js --with-verify` → `suites=20 passed=20 failed=0`（2026-12-29 起 WP1 并入 run-all，原 19 项基线；同一回归）。
- L2 实现时另加：页归属 1:1 断言、指纹不变量断言、计数同步（若新增测试套件）。

## 变更影响

- 文档：`CHARTER.md` §4 增三层结构指向；`CHALK-0.2-PLAN.md` §2.6 增 L2 落点说明；新增 `prototypes/page-model/`（探针 + README）。
- 规范：**不改** 0.1 条款（`MODULE` 语义不动）；L3 语法另立版本。
- 实现：本轮无 `src/` 改动。

## 修订记录（2026-12-29，D-02 先修订后接受）

| 项 | 原文本 | 修订后 | 依据 |
|---|---|---|---|
| 术语 `kind` / `role` | `kind` = 结构种类；`role` = 七类语义种类（CHARTER §6 旧表） | 结构种类改名 `recordKind`；`kind` 专指 16 号六类语义种类（`FACT/DERIVE/MODIFY/GATE/INVARIANT/EFFECT`） | D-01 单一权威 kind 目录；[16 号](../research/16-RULE-DATA-MODEL.md) §1/§1.1；CHARTER §6 术语统一 |
| `composition` | 「0.2 扩 Add/Mul/Override/…」 | `policy` 9 值闭合 + `stacking`/`lifecycle`/`when`（16 号 §1.2/§5） | 16 号 v1 |
| `relations` | 仅 6 种 0.1 投影边 | 明确这是 0.1 结构投影边；L1 另按 16 号 §3 的 8 种 `RelationEdge` | 16 号 v1 §3 |
| 回归基线 | `suites=19` | `suites=20`（WP1 并入后） | D-07；[CHALK-0.2-PLAN](../../../history/CHALK-0.2-PLAN.md) §5 |

修订未改变 ADR-0022 的原决定（三层 `Rule`/`Page`/`Rulebase`、L2 结构投影先做、L3 语法后置）；仅对齐术语与结构枚举。
