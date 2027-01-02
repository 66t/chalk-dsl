# ADR-0025：规则原子命名绑定（按列名取值的语法糖，desugar 为位置匹配）

> **ℹ 2026-12-30 方向校正说明**
> 反馈要求 0.2 解决语言表面（条件表达、边界处理等）的可用性；ADR-0024（原链接 `../archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md` 已归档）「0.2 不新增语言语法」已作废。本文（命名绑定）作为已实现的**语言表面减负样例**保留，纳入 0.2 审计范围（见 CHALK-0.2-GOALS.md（原链接 `../CHALK-0.2-GOALS.md` 已归档））。

- 状态：**Accepted（保留，纳入 0.2 审计；2026-12-29 项目方批准落地；已实现于 `src/core/parser.js` / `src/sema/analyzer.js` / `src/sema/template.js`；v0.1 冻结规范 `CHALK-SPEC-v0.1` 不改写——§22 互查表 164 条款被 R5 验收锁定，`RULE-11` 作为后续语言版本条款记录于本 ADR；样例与独立测试同步）**
- 相关：[CHARTER.md](../CHARTER.md) §3/§4/§6、[ADR-0001](0001-C1-interpreter-not-compiler.md)、[ADR-0010](0010-D10-syntax-surface.md)（语法外观选定 SQL 风）、ADR-0021（原链接 `../archive/superseded/2026-12-30/adr/0021-rule-artifact-vs-execution-ir.md` 已归档）、ADR-0022（原链接 `../archive/superseded/2026-12-30/adr/0022-page-rulebase-structure.md` 已归档）、[ADR-0023](0023-save-version-contract.md)、ADR-0024（原链接 `../archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md` 已归档）（0.2 不新增语法——本稿与之相抵，见「与既有决策的张力」）、规范 `CHALK-SPEC-v0.1 §5.1 MDL-06`、§6 `RULE-*`、[ERROR-CODES.md](../ERROR-CODES.md)
- 性质：**语法糖提案；语义零变化；不改求值/不改 `Rule` 五元组/不改 Host API；不落盘执行 IR。已作为后续语言版本落地并实现（parser/analyzer/template），v0.1 冻结规范不改；仍在 ADR-0024「0.2 不新增语法」边界之外，故不计入 0.2 冻结面，而作为后续语言版本条款正式实现。**
- 证据：**已实现并实跑**——命名绑定 desugar 等价单测、列序无关、混写/未知列/重复列负例、否定与模板注入测试收录于独立套件 `tests/named-binding/run.js`（5/5）；v0.1 冻结套件计数不变：`tests/run.js` 58/58、`tests/examples/run.js` 12/12、`tests/golden/run.js` 10/10（desugar 后黄金集字节级一致，语义零漂移）。

## 问题

1. 现状（0.1）规则体 / 约束体 / `REQUIRES` 里引用表时只能**按位置**取值，列名与列序绑定（`CHALK-SPEC-v0.1 §5.1 MDL-06`：列声明顺序即位置顺序，用于规则原子）。于是判断「英雄是否封印」要写：

   ```chalk
   RULE Sealed(hero) { Hero(hero, _, _, 1) }
   ```

   `hero` 落在第 1 列 `id`、第 4 列 `sealed` 才是关心的值、中间两个 `_` 是噪声、`1` 是无名魔数（要回表 `Hero` 才知 1=封印、0=正常）。

2. 三重病灶：**位置耦合**（列序一改全错位，且可能静默匹配到错列而不报错）；**魔数外露**（`1`/`0` 无自解释）；**`_` 洪水**（真正的语义点被三个下划线淹没，读者要数格子）。更深一层：`Sealed(hero)` 本已是语义谓词，其实现却退回「第 4 列 == 1」，把「封印」这一业务概念重新压回底层存储布局——与本项目第一性原理（贴人思维、无歧义、规则即数据结构、SQL 建表）正面冲突。**这不是「难看」，是理念本身觉得它错。**

3. 不是孤例：`RageAtk` 用 `Hero(hero, _, _, 0)`（`plugins/rider-chalk/samples/chalk-demo/system.chalk:87`）、`EffectiveAtk` 用 `Hero(hero, _, base, _)`（`:73`）。所有「只关心部分列」的原子都要数格子。

4. 这是 Datalog 家族的固有代价（Souffle 声明处给列名、**使用处仍按位置**）；SQL 之所以无此痛，是因它把「列名寻址」（SQL 层）与「位置存储」（行）分了层。本项目已有 SQL 视图层可**曲线缓解**（视图封装，见选项 A），但规则原子直接查表时缺陷仍在。

## 目标 / 非目标

- **目标**：让「按列名取值、未关心的列免写」成为规则原子的合法写法，且**语义与等价位置写法完全相同**（纯语法糖）。
- **非目标**：不改求值 / 分层 / `prove` / `depGraph`；不改 `Rule` 五元组与 `Rulebase` 结构（ADR-0021/0022）；不改 Host API / 错误码族结构；不落盘执行 IR；不改内容行 / `add` 全列 / `SELECT *` 的列序口径。

## 决定（建议，供定夺）

**建议采用选项 B：为规则体 / 约束体 / `REQUIRES` 的原子引入可选「命名绑定」写法，在 sema 规范化阶段 desugar 为既有位置原子；位置写法保留，两者语义等价，同一原子内不得位置/命名混写。**

### 语法

```
Atom      ::= Pred '(' NamedArg ( ',' NamedArg )* ')'
NamedArg  ::= IDENT ':' Term        # 列名 ':' 取值项；Term ∈ {变量, 常量, '_'}
```

- 未列出的列自动视为 `_`（don't-care）；列名必须在被引用的表 / 视图 / 规则关系 schema 中存在。
- 识别条件：`Pred '('` 后出现 `IDENT ':'` 即走命名绑定；否则走既有位置写法。同一原子内不得混写（如 `Hero(hero, sealed: 1)` → 解析/语义错误，避免歧义，符合公理 C「无歧义」）。

### 等价与 desugar

`Hero(id: hero, sealed: 1)` ≡ `Hero(hero, _, _, 1)`（按表列序 `id,name,atk,sealed` 展开，未列的 `name/atk` 填 `_`）。

desugar 步骤（在 `src/sema/analyzer.js` 列绑定解析处、**`bodyHash` 之前**执行）：

1. 查 `Pred` 的 schema（表列名 / 视图输出列名 / 规则关系头变量名——后者依 `RULE-09`「关系列名由头变量推导」）；
2. 校验列存在（不存在 → `E_SEM_UNDEFINED`），同原子重复列 → `E_SEM_DUPLICATE`；
3. 按 schema 列序生成位置实参数组，未出现的列填匿名 `_`，`Term` 原样落槽；
4. 规范化后的位置原子进入既有分析 / 求值路径（`matchAtom` / `solveGoals`），**下游零改动**。

**关键不变量（须写死并加断言）**：命名绑定 desugar 后与等价位置写法产生**相同规范语义**（去 span 一致）——因此求值、`prove`、依赖图，以及 ADR-0022 的 `bodyHash` / 页指纹**两者相同**。前提：desugar 必须发生在 `bodyHash` / 指纹计算**之前**（否则两写法指纹不同，会污染 L2+ 存档契约）。

### 示例（对照改造）

```chalk
RULE Sealed(hero)        { Hero(id: hero, sealed: 1) }
RULE RageAtk(hero, bonus){ Hero(id: hero, sealed: 0), bonus = 20 }
RULE EffectiveAtk(hero, atk) {
    Hero(id: hero, atk: base),          # name/sealed 自动 _，不再数格子
    FlatSum(hero, flat),
    atk = base + flat
}
```

## 与 MDL-06 的兼容

- **不废除** MDL-06：位置写法仍以列序为准；内容行、`add T(全列…)`、`SELECT *` 列名口径**不变**。
- 增补一处：`MDL-06` 追加「（规则原子亦可按列名命名绑定，见 RULE-11）」；新增 `RULE-11 原子命名绑定`：语法、未列列为 `_`、列名须存在、同原子禁混写、desugar 与位置原子同语义。
- 命名绑定只落在**规则原子**这一处，波及面最小；查询 `WHERE` 已用列名（`sealed = 1`），本就无此痛。

## 迁移影响

1. **向后兼容（首要）**：desugar 仅在出现 `IDENT ':'` 时触发；所有既有位置写法行为不变。全量 `run-all --with-verify` 必须全绿，默认不改变任何既有用例。
2. **`languageVersion`**：当前固定 `'0.9-r1'`（`src/sema/analyzer.js:514`、`src/persist/save.js:9`）。**建议不升 version**——本改为纯新增、旧文件仍可解析；且 `save.js:79` / `save.js:192` 对 `languageVersion` 做严格相等校验，升版本会让既有存档 `E_SAVE_FORMAT`（见 ADR-0023 跨版本不迁移）。若项目方要求显式标识新能力，再评估升版与存档迁移成本。
3. **存档 / 页指纹**：页指纹入存档属 ADR-0022 的 L2+（尚未实现）。因 desugar 保证两写法 `bodyHash` 相同，未来启用页指纹时**无迁移成本**；前提是 desugar 先于指纹计算。
4. **模板（R3 `TPL`）**：`$p` 注入时，「命名绑定的列名位置」属 `TPL-03` 的**名称位置**（只接受标识符），`Term` 按上下文（变量 / 列 / 字面量）替换；列名属局部名、不参与卫生改名（`TPL-08`）。实施时需扩展 `src/sema/template.js` 的替换位置矩阵。
5. **解析器**：`:` 已是单字符 punct（`src/core/lexer.js:18`），现用于 OPERATION 形参 `name: type`（`parser.js:526`）与内容包 `Table: (rows)`（`parser.js:837`）。原子实参位置引入 `IDENT ':'` 是**新增上下文**，与上述不冲突，但 `parser.js` 原子解析处需加 `IDENT` + `':'` 前瞻。列为开放实现点。
6. **错误码**：复用现有族——列不存在 `E_SEM_UNDEFINED`、重复列 `E_SEM_DUPLICATE`、格式错误 `E_PARSE_*`（均已在 `ERROR-CODES.md`）；**不新增语义码**，避免 104 码计数膨胀。
7. **文档 / 测试**：获批后更新 spec §6（`RULE-11`）、`MDL-06` 注、`chalk-demo` 样例对照、0.2/0.3 计划；新增 desugar 等价测试、列序无关测试、模板注入测试、回归断言。

## 选项与取舍

- **A 维持现状，仅文档推荐视图封装**：零语法改动；`VIEW SealedHero AS SELECT id AS hero FROM Hero WHERE sealed = 1;` 后 `RULE Sealed(hero){ SealedHero(hero) }`。缓解单点、但每处关心列都需包视图，噪声转移到视图层；不是通用解。**保留为可立即使用的过渡手段**，不作唯一解。
- **B 命名绑定 + 未列列缺省为 `_`（desugar 语法糖）**：一次解决位置耦合 / 魔数 / `_` 洪水，语义零变化，通用。**建议采纳**。
- **C 仅命名绑定、不支持省略（须写全列名）**：比 B 啰嗦、无额外收益，不采纳。
- **D 拆 flag 独立关系（`Sealed(hero)` 表）**：属数据建模，非语法层，影响内容 / 迁移，超出本提案，仅作建模建议登记。

## 理由

- 把「列名寻址」下沉到规则原子，使 CHALK 在最常用的取值点也「贴人思维」；与 ADR-0010 选定的 SQL 风语法一致（SQL 用列名、不数位置）。
- 采用 desugar 语法糖而非新语义，守住 ADR-0001（不引入执行 IR）与 ADR-0021（`Rule` 五元组不变）：它只是读取面的可读性，不新增运行期概念。
- 未列列缺省 `_` 直接消灭 `_` 洪水与魔数定位成本，是本提案相对「视图封装」的核心增量。

## 与既有决策的张力（诚实标注）

- **与 ADR-0024 相抵**：P-6 决策明确「0.2 不新增语言语法」。本提案是新增语法，属 **0.2 之后的语言版本候选**，本稿不改 0.2 冻结面、不进 0.2 交付。是否、何时纳入，需项目方另开决策门。
- **「先证据后语法」红线**：本稿不推动落地，仅登记草案；若批准进入实现，应先出 desugar 等价探针（证明零语义漂移）再动 parser。

## 代价与风险

| 风险 | 应对 |
|---|---|
| desugar 与位置写法语义漂移 | 不变量：规范化后 AST 去 span 一致；加等价单测 + `bodyHash` 相同断言 |
| `bodyHash` / 指纹因写法不同而不同，污染 L2+ 存档 | desugar 必须在 `bodyHash` 计算之前；探针断言两写法指纹相同 |
| `:` 上下文歧义（与 OPERATION 形参 / 内容包） | 仅在原子实参 `IDENT ':'` 前瞻触发；同原子禁混写；加解析负例 |
| 升 `languageVersion` 致老存档 `E_SAVE_FORMAT` | 建议不升版本（纯新增）；如升则另评估存档迁移 |
| 模板注入位置未覆盖 | 扩展 `template.js` 替换矩阵 + 注入测试 |
| 与 ADR-0024「0.2 不加语法」冲突被误读为已采纳 | 状态显式 `Proposed`；性质栏写明「越过 0.2 边界、属后续版本候选」 |

## 验证（待批准后执行）

- **desugar 等价探针**：同规则两写法 → 相同关系外延 + 相同 `bodyHash`；
- **列序无关性**：给表加列 / 换序后，命名绑定原子结果不变（反证位置写法的脆弱）；
- **解析**：命名绑定正例 / 混写负例 / 未知列负例 / 重复列负例；
- **模板**：`$p` 注入列名与 `Term` 的替换正确；
- **全量**：`node scripts/run-all.js --with-verify` 全绿（默认不改变既有行为）。
- 本草案阶段（未批准）：不改 `src/`/`tests/`，以上为实施期验收口径。

## 变更影响

- **草案阶段**：新增本文件 + `docs/adr/README.md` 索引一行（Proposed）；**不改** `src/`/`spec/`/`tests/`。
- **获批并实施（已发生）**：`src/core/parser.js`、`src/sema/analyzer.js`、`src/sema/template.js` 已改；`chalk-demo` 与 `examples/dnd` 样例改用命名绑定；新增独立测试套件 `tests/named-binding/run.js`（**不并入 v0.1 冻结 run-all**，以保持 R1 58/58、conformance 514/514 等被 R5 验收锁定的计数）。v0.1 冻结规范 `CHALK-SPEC-v0.1` 暂不改写（§22 互查表 164 条款被验收锁定）；`RULE-11` 条款文本以本 ADR「决定 / 语法」节为准，待后续语言版本 spec 落地。

## 待决问题（供项目方定夺）

1. 是否采纳 **B**（命名绑定 + 省略）？还是先用 **A**（视图封装）过渡？
2. 若采纳，落点版本：0.3 / 独立语言版本？是否升 `languageVersion`（本稿不建议）？
3. 命名绑定是否也允许在规则**头**、`CONSTRAINT`、`OPERATION.REQUIRES` 全面启用（本稿默认覆盖规则体 / 约束体 / `REQUIRES`，头保持位置）？