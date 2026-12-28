# R1 审查报告（独立复核）

> 审查日期：2026-12-27
> 审查对象：`docs/spec/CHALK-R1-SUBSET.md`、`src/` R1 实现、`tests/run.js`、`scripts/verify/verify-r1.mjs`、`docs/archive/phase-reports/R1.md`、`docs/archive/phase-reports/R1-LEGACY-TEST-MAPPING.md`、三案例示例。
> 审查方式：静态阅读 + 实跑现有回归/自验 + 独立构造对抗性用例复现疑点；**本审查未修改任何 `src/`、测试或示例源码**。
> 审查者：妙手（CatPaw）内部复核；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；工作目录为仓库根。

---

## 1. 结论先行

**总评：不通过（需整改后复审）。**

【事实】现有两条自验命令可以复跑并通过：

- `node tests/run.js` → `SUMMARY total=43 passed=43 failed=0 skipped=0`
- `node scripts/verify/verify-r1.mjs` → `R1 SELF-CHECK: 52 passed, 0 failed`

【事实】但本次独立复核确认了 **2 项阻断级、3 项高严重度规范违背**，另有若干中/低严重度的规范不一致、测试盲区与报告表述问题。其中阻断项会让引擎：

1. 接受并提交产生重复功能键的 `set` 效果，随后写出**引擎自己无法 `save.load` 的存档**（A01）；
2. 因规则/目标书写顺序不同而改变规则结果，等值约束会被赋值覆盖（A02）。

【事实】`docs/archive/phase-reports/R1.md` 的“自验通过（8/8，R1 冻结口径）”结论 **不能维持**；现有测试通过只证明已写测试覆盖的路径通过，不能证明 R1 冻结子集语义成立。按照 `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.3「8 项全部通过；任一失败给 1 周修复窗……不得以后面补测试为由进入 R2」，**建议暂停进入 R2，先完成本报告阻断/高严重度整改并复审**。

【建议】整改优先级：

1. 先修 A01（`set` 改功能键导致重复键）和 A02（目标顺序改变语义）；
2. 再修 A03（跨块重复内容键）、A04（否定目标顺序误拒绝）、A05（16 轮类型推导上限）；
3. 对 A06–A10 逐项决定「R1 修」或「明确后置并在冻结规范/报告中登记」，不要留作隐性行为；
4. 修复后补对应回归测试，重跑 `tests/run.js`、`verify-r1.mjs` 和本报告复现用例，再复审更新 `R1.md`。

---

## 2. 审查基线与方法

### 2.1 规范基线

- `docs/spec/CHALK-R1-SUBSET.md`：R1-M0 冻结子集（语法、语义、错误码、Host API、存档/重放）。
  - 第 5 行：未列入冻结子集的能力不得在 R1 实现；
  - 第 94–96 行：规则/约束目标顺序不决定语义，分析器必须把 `=` 标注为赋值或比较；
  - 第 109–112 行：内容包需校验键唯一、行不重复，错误族 `E_CONTENT_*`；
  - 第 143–146 行：效果错误、提交前检查、同 `(workspaceId, instanceId, requestId)` 幂等；
  - 第 183–186 行：写方法必须带 `expectedRevision` + `requestId`，游标绑定三元组；
  - 第 190–197 行：存档格式、校验和与重放口径。
- `docs/archive/spec/CHALK-SPEC-v0.1-draft.md`：
  - `SPEC-RULE-004`（第 139 行）、`SPEC-RULE-007`（第 142 行）；
  - `SPEC-SAVE-005`（第 93 行：提交前必须检查全部存档表功能键唯一性，违反则回滚）；
  - `SPEC-TYPE-008`（第 72 行：比较运算符列表与 Bool 比较规则）。
- `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.3：R1 验收 8 项及退出判定。

### 2.2 已执行的审查命令

```text
node tests/run.js
→ SUMMARY total=43 passed=43 failed=0 skipped=0

node scripts/verify/verify-r1.mjs
→ R1 SELF-CHECK: 52 passed, 0 failed

node -v
→ v24.18.0
```

【事实】另以临时 `node -` 脚本直接调用 `src/core/loader`、`src/host/api`、`src/runtime/runtime`、`src/persist/save`、`src/core/parser`、`src/sema/analyzer` 执行对抗用例；测试临时目录已清理，未留下临时文件。下文各问题的“复现结果”均为本次实际执行输出。

---

## 3. 问题总表

| 编号 | 严重度 | 问题 | 规范依据 | 影响验收项 |
|---|---|---|---|---|
| A01 | **阻断** | `set` 修改功能键列产生重复键并提交；`save.save` 写出无法 `save.load` 的存档 | `SPEC-SAVE-005`；R1 §4.5/§7 | 验收 3/4；R1-5/R1-6 |
| A02 | **阻断** | 目标书写顺序改变赋值/比较标注，等值约束被覆盖 | `SPEC-RULE-007`；R1 §3 第 94–96 行 | 验收 2/4；R1-4/R1-5 |
| A03 | 高 | 内容包跨块重复键未拒绝 | R1 §4.1 第 111 行 | 验收 1/2；R1-2 |
| A04 | 高 | 否定目标写在正原子之前被误判为不安全否定 | `SPEC-RULE-004/007`；R1 §3 第 95–96 行 | 验收 2；R1-4 |
| A05 | 高 | 类型推导固定 16 轮，长依赖链依赖声明顺序 | `SPEC-RULE-007`、`SPEC-EXEC-002` | 验收 1/2；R1-2/R1-4 |
| A06 | 中 | 查询与规则对 String/Bool 有序比较检查不一致，规范未冻结排序 | `SPEC-TYPE-008`；R1 §4.2/§4.3 | 验收 5；R1-3/R1-4 |
| A07 | 中 | 接受未冻结的 `==`/`!=` | R1 §2/§3、`SPEC-TYPE-008`、R1 第 5 行 | R1 范围纪律 |
| A08 | 中 | “写方法统一 expectedRevision+requestId 幂等”表述与实现不符 | R1 §4.5/§6；`R1.md` 第 39 行 | 验收 6；R1-8 |
| A09 | 中（待决） | 游标/ID 仅 Host 内唯一，跨 Host 实例可接受对方游标 | R1 §6 第 184 行 | 验收 6；R1-8 |
| A10 | 中 | CLI 覆盖声明偏宽；`objects/table/save/load` 分支零测试 | 验收 6；迁移映射第 61 行 | 验收 1/6 |
| A11 | 低 | 弱断言/恒真断言、死分支与零覆盖边界 | 测试质量 | 验收 1/8 |
| A12 | 低 | 报告行数使用非空行口径但未注明；次要错误码/词法分类问题 | 报告真实性/可维护性 | 验收 8 |

---

## 4. 阻断级问题

### A01【阻断】`set` 可修改功能键列，提交后出现重复键并写出无法读回的存档

【事实】`SPEC-SAVE-005` 明确要求「操作提交前必须检查全部存档表的功能键唯一性；违反则回滚」。但实现链路没有这道检查：

- `src/sema/analyzer.js:611-634`：`set` 只检查键参数个数、键列类型、赋值列存在/重复/类型，**没有禁止更新功能键列**；
- `src/runtime/runtime.js:426-446`：`set` 命中行后直接改 `newRow[ci]`，**不检查改后的功能键是否与表中其他行冲突**；
- `src/runtime/runtime.js:336-355`：提交前只做重新派生和约束检查，**没有全表键唯一性检查**；
- `src/runtime/diff.js:52-56`：`diffTables` 用 `Map` 以功能键覆盖，重复键会让其中一行在 diff 中消失；
- `src/persist/save.js:34-50`：`buildSave` 直接序列化，不执行 `validateSave` 的键唯一检查；
- `src/persist/save.js:198-199`：直到 `validateSave`（`save.load`/`save.replay` 路径）才会报 `E_SAVE_CONTRACT` 主键重复。

【事实】复现用例：

```text
SAVE TABLE Inv { player_id Int, item_id Int, qty Int, KEY(player_id, item_id) }
OPERATION MoveItem(from_p: Int, to_p: Int, item: Int) {
  REQUIRES { Inv(from_p, item, q) }
  EFFECTS { set Inv(from_p, item).player_id = to_p }
}
CONTENT PACK "p" VERSION 1; Inv: (1, 2, 5), (3, 2, 7);
```

执行 `command.execute MoveItem {from_p:1,to_p:3,item:2}` 的实际输出：

```json
{"ok":true,"code":null,"revision":1,"diff":[{"table":"Inv","added":[],"removed":[[1,2,5]],"changed":[]}]}
{"ok":true,"rows":[[3,2,5],[3,2,7]]}
{"ok":true,"savePath":".../out.save.json"}
{"ok":false,"code":"E_SAVE_CONTRACT","message":"存档表 Inv 主键重复: [3,2]"}
```

即：提交成功、内存表出现两行同键 `[3,2]`，`save.save` 成功写出无效存档，随后 `save.load` 被同一引擎拒绝。独立调用 `validateSave(buildSave(...))` 也返回 `E_SAVE_CONTRACT`。

【事实】影响：

- 直接违反 `SPEC-SAVE-005`；
- 破坏 `set` 按功能键定位一行的前提（后续 `set`/`del` 该键触发 `E_EFFECT_MULTI_MATCH`，或命中错误行）；
- diff 丢失新增/变更行，动作日志与真实表不一致，重放契约不可信；
- 存档写读不自洽，违反 R1 存档契约。

【建议】R1 最小修复方案（二选一，需冻结后再实现）：

1. **推荐**：装载期禁止 `set` 更新功能键列，报语义错误并给出明确错误码；键更新不是 R1 必要能力（若确需改键，应走 `del` + `add` 或 R2 另立语义）。
2. 或允许改键，但在提交前按全部存档表检查功能键唯一性，冲突则回滚并报 `E_EFFECT_*`；同时修正 `diffTables` 对重复键的处理与 `buildSave` 自检。

【建议】回归测试至少覆盖：`set` 改键列（装载期拒绝或提交期拒绝）、`save.save` 不写出重复键存档、diff 无行丢失。

---

### A02【阻断】目标书写顺序改变规则语义，等值约束被赋值覆盖

【事实】`SPEC-RULE-007` 要求「规则求值语义为分层最小不动点；结果与规则/目标书写顺序、索引选择无关」。R1 冻结补充第 94–96 行进一步规定：分析器必须把 `=` 目标标注为 `assign` 或 `compare`，且目标顺序不决定语义。

【事实】实现问题：

- `src/sema/analyzer.js:214-246` 的 `analyzeGoals` 在迭代中按源目标从左到右决定 `=` 标注：只要左值是尚未绑定的变量且右侧已绑定，就标为 `assign`（第 229–237 行）；它判断时依据的是**当前循环中左到右的文本状态**，不是运行时「先正原子、再赋值、再比较」的绑定状态。
- `src/interp/eval.js:268-281` 先执行全部正原子；第 296–303 行再执行赋值时直接 `b[g.lhs.name] = v`，**覆盖已有绑定**；第 313–323 行才执行比较过滤。
- 同一 `solveGoals` 被规则、约束、`REQUIRES` 共用（`src/interp/eval.js:251-344`；`src/runtime/runtime.js:187-205`）。

【事实】复现用例：

```text
TABLE T { id Int PRIMARY KEY }
TABLE U { id Int PRIMARY KEY v String }
RULE R1(x, z) { T(x), y = x, U(y, z) }
RULE R2(x, z) { T(x), U(y, z), y = x }
CONTENT PACK "p" VERSION 1; T: (1), (2); U: (1, "a"), (2, "b");
```

实际查询结果：

```json
R1 → [[1,"a"],[1,"b"],[2,"a"],[2,"b"]]
R2 → [[1,"a"],[2,"b"]]
```

【事实】原因：

- `R1` 中 `y = x` 在文本上提前出现，分析器先把 `y` 标成 `assign`；运行期先绑定 `U(y,z)`，随后赋值 `y = x` 覆盖 `U` 给出的 `y`，于是等值约束 `y = x` 不再过滤，产生笛卡尔积式的 4 行；
- `R2` 中 `U(y,z)` 文本上在前，分析器把 `y = x` 标为 `compare`，运行期正确过滤为 2 行。

【事实】影响：违反目标顺序无关；同一逻辑规则仅调整目标排列就得到不同结果；同样会影响 `CONSTRAINT`（误判/漏判）与 `REQUIRES`（可用性、绑定歧义）。这是语义内核正确性问题，不是测试覆盖不足。

【建议】统一分析器与求值器的绑定顺序：

1. 分析阶段先完成所有正原子的变量绑定，再按同一规则标注赋值/比较/否定；`y=x` 若 `y` 已由正原子绑定，应判定为 `compare`，不得判为 `assign`。
2. 求值阶段赋值不得覆盖已由正原子或其他赋值建立的同名绑定；若发生冲突应按绑定/安全域报错，而不是静默覆盖。
3. 增加目标全排列测试（`y=x` 在 `U(y,z)` 前/后、`NOT` 在正原子前/后等），验证结果一致。

---

## 5. 高严重度问题

### A03【高】内容包跨块重复键未拒绝

【事实】R1 §4.1 第 111 行要求内容包校验「键唯一、行不重复」，错误族 `E_CONTENT_*`；冻结错误码表列有 `E_CONTENT_DUPLICATE`。

【事实】`src/sema/analyzer.js:728-756` 的 `validateContent` 对每个内容块新建 `seenKeys`（第 738 行），只在本块内查重；同一张表拆成两个 `S:` 块时跨块不查重。`src/` 中没有 `E_CONTENT_DUPLICATE` 的抛出点。

【事实】复现：

```text
系统：TABLE S { id Int PRIMARY KEY n Int }
内容：CONTENT PACK "c" VERSION 1; S: (1, 10); S: (1, 20);
```

输出：`{"accepted":true,"rows":[[1,10],[1,20]]}`；而单块 `S: (1,10), (1,20);` 才会报 `E_CONTENT_KEY`。

【事实】影响：重复键行进入静态表或存档表初始行；存档表初始化后违反唯一性；`set/del` 命中多行报错；`save.save` 可写出重复键存档（再被 `save.load` 拒绝）。

【建议】把 `seenKeys` 按表提升到内容块循环外（或先按表聚合所有行再校验），统一使用 `E_CONTENT_KEY` 或冻结明确的 `E_CONTENT_DUPLICATE` 语义；新增跨块重复键、跨块重复行负例。

---

### A04【高】否定目标写在正原子之前被误判为不安全否定

【事实】`SPEC-RULE-004` 要求否定目标中的变量必须已被约束（语义上已绑定），`SPEC-RULE-007` 要求结果与目标顺序无关；R1 冻结补充第 95–96 行也声明目标顺序不决定语义。

【事实】`src/sema/analyzer.js:185-208` 的 `checkAtom` 在遇到否定目标且变量不在当前 `bound` 时，第 197 行立即抛 `E_SEM_UNSAFE_NEGATION`；`analyzeGoals` 在首轮按文本顺序调用 `checkAtom`（第 214–246 行），因此否定写在正原子前时，即使后面的正原子马上会绑定该变量，也会先抛错。

【事实】复现：

```text
RULE R(x) { NOT B(x), T(x) }   → 加载失败 E_SEM_UNSAFE_NEGATION（否定目标变量未绑定: x）
RULE R(x) { T(x), NOT B(x) }   → 加载成功
```

现有测试 `tests/run.js:271-276` 只覆盖了「正原子在前、否定在后」，未覆盖反向顺序。

【建议】在类型/绑定迭代期间不要把「否定暂时未绑定」立即作为错误；应在正原子与合法赋值的绑定达到不动点后，再统一验证否定目标变量已绑定。补充两种目标顺序的等价性测试。

---

### A05【高】类型推导固定 16 轮导致长依赖链依赖规则声明顺序

【事实】`src/sema/analyzer.js:481-511` 的规则类型推导使用：

```js
let changedTypes = true;
let rounds = 0;
while (changedTypes && rounds < 16) { ... }
```

【事实】若规则按依赖逆序声明（依赖方在前、被依赖方在后）且链长超过 16 轮，类型会在第 16 轮后仍未传播到首部，最终在 `:509` 报 `E_TYPE_UNKNOWN`；按依赖顺序声明则一轮传播完成并成功。

【事实】复现：`RULE R16(x) { R15(x) }` … `RULE R1(x) { R0(x) }`、`RULE R0(x) { T(x) }`，逆序声明时：

```json
{"loaded":false,"code":"E_TYPE_UNKNOWN","message":"规则关系 R16 列 x 类型无法推导"}
```

按 `R0…R16` 顺序声明时：`{"loaded":true}`。

【事实】影响：合法系统仅因顶层规则排列顺序不同而装载失败；16 是未在冻结规范与 R1 报告中披露的隐性上限，违反确定性与顺序无关性；实际项目规则多时很容易超过。

【建议】迭代到类型绑定不再变化，不设 16 轮硬上限；若需要防护，使用与规则数/列数相关的确定性上界并给出明确错误码，而不是静默 `E_TYPE_UNKNOWN`。新增逆序长链测试。

---

## 6. 中严重度问题与待决事项

### A06【中】查询与规则对 String/Bool 有序比较检查不一致，规范未冻结排序

【事实】`SPEC-TYPE-008` 只明确 `=`/`<>` 对 Bool 的比较，未冻结 String/Bool 的 `< <= > >=`。当前实现：

- 查询表达式 `src/sema/analyzer.js:21-25,128-130` 使用 `isComparable`，允许 String/String、Bool/Bool 的有序比较；实际复现：`SELECT id FROM S WHERE s < "b"`、`SELECT id FROM S WHERE b < true` 均通过静态检查。
- 规则目标 `src/sema/analyzer.js:289-291` 对 `< <= > >=` 要求 `isNumeric`；复现：`RULE R(x) { S(x, s, b), s > s }` 报 `E_TYPE_MISMATCH`（大小比较需要数值）。
- 运行时 `src/interp/eval.js:55-69` 已实现 Bool `false < true`、String 按 Unicode 码点比较；Host `table.read` 的 filter 也接受这些运算符（`src/host/api.js:555-566`）。

【事实】影响：同一语言内查询与规则对同一比较表达式的接受性不一致；String/Bool 排序语义未写入冻结规范，跨实现/后续 R2 查询一致性存在分歧风险。

【建议】在 R1 冻结规范中二选一并统一查询、规则、`table.read`、`ORDER BY`：要么明确允许 String 码点序、Bool `false < true` 并加入错误码/测试；要么 R1 仅允许数值有序比较，查询/排序表达式中拒绝 String/Bool 的 `< <= > >=`。这是【待决】的规范选择，不应由实现单方决定。

---

### A07【中】接受未冻结的 `==` / `!=`

【事实】R1 冻结子集关键术语、`SPEC-TYPE-008` 只列出 `= <> < <= > >=`；R1 第 5 行规定未列入冻结子集的能力不得在 R1 实现。实际：

- `src/core/lexer.js:14` 将 `==`、`!=` 作为双字符运算符；
- `src/core/parser.js:7` 的 `COMPARE_OPS` 包含 `==`、`!=`；
- `src/sema/analyzer.js:228,286`、`src/interp/eval.js:175-176,242-243`、`src/host/api.js:555-561` 均接受；
- 复现：规则 `x == 1, x != 2` 加载成功，查询 `WHERE id == 1` 静态检查通过。

【事实】影响：超出冻结语法的能力进入 R1，后续规范、Workbench/MCP 生成器、测试可能依赖它；也会掩盖 `=` 赋值/比较二义性的冻结设计。

【建议】二选一并在冻结规范中明确：从 R1 词法/解析中移除 `==`/`!=`（若 R2 再议则登记 backlog），或正式将它们加入 R1 语法与 `SPEC-TYPE-008` 并补正负例测试。当前「规范没写但实现接受」状态不可保留。

---

### A08【中】“写方法统一 expectedRevision + requestId 幂等”表述与实现不符

【事实】`docs/archive/phase-reports/R1.md:39` 写「写方法 `expectedRevision` + `requestId` 幂等」；R1 §6 第 183 行只要求 `command.execute`、`save.save`、`save.load` 带 `expectedRevision` + `requestId`；§4.5 第 146 行的三元组幂等表述位于操作事务小节。

【事实】实际实现：

- `command.execute`：`src/runtime/runtime.js:119-121,269-296,356-364` 按 `(workspaceId, instanceId, requestId)` 缓存首次响应（包括 unavailable / 内部错误结果），重复提交返回首次响应；
- `save.save`：`src/host/api.js:771` 缓存键为 `workspaceId|instanceId|revision|save.save|requestId`，仅成功响应入缓存（`:806`）；同一 revision 重复请求测试 `tests/run.js:997-1002` 通过；revision 变化后同 requestId 不会命中旧缓存；
- `save.load`：`src/host/api.js:821-823` 只校验 requestId 非空，**没有任何幂等缓存**；实测同一 workspace、同一 `savePath`、同一 `expectedRevision=0`、同一 `requestId="load-same"` 连续两次 `save.load`，返回 `instanceId` 从 `inst_2` 变为 `inst_3`；`E_HOST_DUPLICATE_REQUEST` 在 `src/` 中没有抛出点。

【事实】影响：报告对 Host API 能力的描述夸大；调用方若依赖「同一 requestId 重试不重复生效」处理 `save.load`，会得到重复加载/重复换实例的行为；`E_HOST_DUPLICATE_REQUEST` 列入冻结错误码但不可达。

【建议】先冻结语义：

- 若 R1 只要求 `command.execute` 幂等、`save.save` 同 revision 幂等：修改 `R1.md` 表述为精确描述，并在 R1 冻结规范中明确 `save.load` 的重复请求语义/是否允许重复加载；
- 若要求三个写方法都按 `(workspaceId, instanceId, requestId)` 返回首次响应：在 Host 层实现统一请求缓存并定义 `save.load` 成功后 instanceId 变更时的键生命周期/旧键失效规则；同时决定 `E_HOST_DUPLICATE_REQUEST` 的触发条件或从 R1 错误码移除。补重复 `save.load`、跨 revision 重用 requestId 测试。

---

### A09【中，待决】游标与实例 ID 仅 Host 内唯一，跨 Host 实例可接受对方游标

【事实】`src/host/api.js:92-93` 每个 `Host` 的 `wsSeq/instSeq` 从 0 开始，`:435-436` 生成 `ws_1`/`inst_1`；游标 payload 为 `{w,i,r,o}`（`:35-43`），解码只比较字符串相等（`:54-56`）。

【事实】复现：分别创建两个独立 `Host`（hostA、hostB），都打开同一 `buy-item` 示例，二者 workspaceId 都是 `ws_1`、初始实例都是 `inst_1`、revision 都是 0；hostA `objects.list limit=2` 生成 `nextCursor`，把该游标交给 hostB 的 `objects.list`（hostB 自己的 workspaceId `ws_1`，limit=2）→ `ok:true`，返回第 2 页 2 项，而不是 `E_HOST_STALE_CURSOR`。

【事实】同一 Host 内跨 workspace/instance/revision 的游标失效已有测试（`tests/run.js:974` 以及 `host: objects.list...`），行为正确。

【待决】R1 是否要求游标跨 Host 进程/多客户端不可串用：

- 若 Host 是单进程单会话（CLI 每次新建进程，MCP 单服务进程长期持有），通常不会把游标交给另一个 Host，风险低；
- 若后续 MCP/Workbench 支持多 Host、服务重启后接受旧游标、或游标作为不透明 token 跨服务传递，则当前 ID 空间不足以隔离。建议在冻结规范中明确「游标仅在创建它的 Host 实例内有效」；若需要更强隔离，使用 Host 级随机/nonce 标识或对游标签名。该选择不应在未冻结前由实现单方假定。

---

### A10【中】迁移映射对 CLI 覆盖的表述偏宽，4 个 CLI 分支零子进程测试

【事实】`docs/archive/phase-reports/R1-LEGACY-TEST-MAPPING.md:83` 第 61 行写「R1 已覆盖 `validate/run/query/replay/save/load`（`cli: spawn ...`、`host: save.load ...`）」。实际：

- `tests/run.js:1174-1211` 的 CLI 子进程测试只调用 `validate`、`run`（`--execute` 与 `--dry-run`）、`query`、`replay`；
- `scripts/verify/verify-r1.mjs` 只调用 `validate`、`dry-run`、`execute`、`replay`；
- `src/cli.js:210-247` 的 `objects`/`table` 分支、`:292-315` 的 `save`/`load` 分支没有 CLI 子进程测试；
- `save.load` 只有 Host 级测试（`tests/run.js:949-988`），不能等同于 CLI 覆盖；
- 另 `tests/run.js:301-309` 的「三案例装载」只断言部分 summary 字段，未断言 commands（commands 仅在 `verify-r1.mjs` 的 validate 摘要间接覆盖）。

【事实】影响：验收项 6 的「CLI `--json` 样例」证据只覆盖部分子命令；CLI `save`/`load`/`objects`/`table` 路径若参数适配出错，现有回归抓不到。CLI 仅 require `./host/api` 的静态扫描通过，因此风险限于参数适配层。

【建议】补 `objects`、`objects --describe`、`table`、`save`、`load`、`execute --save-out` 的 CLI `--json` 测试（或至少 `save`/`load` 组成完整闭环），并修正迁移映射第 61 行的措辞；三案例装载测试补 commands/constraints/operations 摘要断言或明确归 verify 脚本负责。

---

## 7. 低严重度与测试质量问题

### A11【低】弱断言、恒真断言、死分支与未覆盖边界

【事实】

- `tests/run.js:197-216`：定义 `cases` 数组但从未执行，仅 `assert(cases.length === 4)` 断言局部字面量；
- `src/host/api.js:704` 硬编码 `wouldDrawRng:false`，`tests/run.js:423,715` 对其断言 false；该断言对实现变化恒真（不过后续 RNG 状态断言间接验证了 dry-run 不抽取）；
- `tests/run.js:1230` 输出 `skipped=0` 为字面量；`verify-r1.mjs:69-72` 仅检查该输出字符串，无法防止未来有测试被静默跳过；
- `tests/run.js:184-194` 词法注释测试只断言包含某些 token，未断言注释 token 不存在、未验证 `token.file`，若 lexer 额外产生 comment token 仍通过；
- `src/host/api.js:725,784,835` 的 `ws.busy` 并发写保护在同步调用栈内 try/finally 复位，`src/` 无 `async/await/Promise`，`E_HOST_CONCURRENT_WRITE` 实际不可达、无测试；
- `src/host/api.js:192-228` 有 realpath 符号链接越界双检，但测试只覆盖 `'../escape.save.json'` (`tests/run.js:996`) 与 `'../outside.chalk'` (`:821`)，无符号链接用例；
- 随机范围错误（`lo > hi`、区间溢出）在 `src/runtime/rng.js:24-30` 有实现，但现有运行测试未构造该负例。

【建议】删除死 `cases` 或改为参数化测试；对 `wouldDrawRng` 要么真实计算/字段来自 dry-run 结果，要么移除该字段及恒真断言；为 skipped 设计真实计数（例如由测试注册器统计）或至少不在自验中以字面量验证；补词法注释缺失、symlink、并发保护（若保留）和 RANDOM 负例。

### A12【低】报告行数口径未注明；词法错误码分类等次要问题

【事实】

- `docs/archive/phase-reports/R1.md:12,32` 称 `src/` 15 文件 4,406 行、`tests/run.js` 1,122 行。本次实测：`src/` 15 文件**物理行 4,681**、非空行 4,406；`tests/run.js` **物理行 1,236**、非空行 1,122。报告用的是非空行口径但未标注，易被理解为物理行数。
- `src/core/lexer.js:89` 对 `1.` 抛 `E_PARSE_UNEXPECTED`（来自 lexer 阶段），`src/core/lexer.js:96` 对浮点溢出复用 `E_LEX_INTEGER_RANGE`；错误码族归类和错误语义不够准确（冻结错误码表无浮点专用越界码，需在规范中补齐或明确复用）。
- `src/sema/analyzer.js:431` 规则头 `_` 与重复变量共用 `E_SEM_DUPLICATE`；这不是错误码族里的安全域/绑定错误，诊断语义略粗。
- `--` 注释按规范到行尾，`5--3` 会被吞掉；符合冻结规范但易踩坑，建议在 R1 用户文档/示例中明确提示（不是实现缺陷）。
- `TYPE` 声明在 R1 仅登记不可实例化结构（R1 第 101 行已说明）；若把 `TYPE` 用作表列类型，可装载但内容行无法构造该类型值，属于已知边界，建议 R2 前补静态提示或文档说明。

【建议】报告改为注明「非空行」或统一用物理行数；词法/头部绑定的错误码分类在整改时一并校准；把 `5--3` 类陷阱写入语言说明。

---

## 8. 对 R1 八项验收的逐项复核

| # | 验收项 | 现有证据结论 | 审查复核 |
|---|---|---|---|
| 1 | 全量测试 | `43/43/0/0` 可复跑；迁移表 61 行、计数 31/11/16/3 与文件行核对一致 | **证据真实但不足以验收**：缺少 A01–A05 对抗用例；A11 有弱断言；既有测试全绿不能推出语义子集成立 |
| 2 | 三个必验案例 | `verify-r1.mjs` 三例 validate/execute/replay 均成功；三例 execute `0→1` 可复现 | **三案例最小闭环通过**；但不能覆盖通用引擎的 A01–A05 缺陷；验收项 2 的“每例成功/不可用/回滚/重放”在现有 fixtures 中满足 |
| 3 | 静态/存档分离 | 三例存档仅含存档表、无 `phase`/派生关系；`E_WRITE_STATIC` 装载拒绝 | **分离本身通过；存档契约不通过**：A01 可写出主键重复的无效存档，A03 可注入重复初始键；不能判为完整通过 |
| 4 | 回滚与重放 | 已测失败回滚零变化、篡改重放首错；RNG 回滚、日志链、校验和测试通过 | **已测路径通过，整体不通过**：A01 提交产生不可加载存档且 diff 失真；A02 规则语义随顺序变化，回滚/重放正确性的前置语义不成立 |
| 5 | 查询进入规则 | 规则派生关系可被 SELECT/`table.read` 读取；共享 `evalExpr`/`compareValues` | **R1 缩小口径可复跑**；但 A02 说明共享求解器目标顺序有缺陷，A06 查询/规则比较检查不一致；且企划书原“查询嵌入规则条件”是否接受 R1 的统一关系解释【待项目方确认】 |
| 6 | Host API 边界 | 13 方法、统一包络、`apiVersion`、只读拒绝、CLI 唯一 require 通过 | **部分通过**：A08 写方法幂等表述/实现不符；A09 跨 Host 游标可串用（待决）；A10 CLI 4 分支零覆盖 |
| 7 | 实现形态 | 无 Compiler/IR/字节码/产物；`src/` 顶层六目录；`cli.js` 仅 require `host/api`；无第三方依赖 | **通过**；本审查未发现 Compiler/IR/编译产物或第二套求值器 |
| 8 | 验收报告 | R1.md 列命令/真实输出/结论；已知限制披露充分 | **形式合格、结论不成立**：8/8「自验通过」与 A01/A02 等实证冲突；写方法幂等、行数口径需修正；整改后需更新报告并复审 |

【事实】因此 `R1.md` 中的“自验通过（8/8）”最多只能改写为「现有自验脚本（43 项测试 + 52 项自检）通过；独立复核发现阻断/高严重度问题，待整改复审」，不能作为进入 R2 的通过依据。

---

## 9. 建议整改清单（建议顺序）

> 以下均为【建议】，本次审查未改源码，等待项目方决定是否按此整改。

1. **A01**：R1 装载期禁止 `set` 更新功能键列（推荐），或实现提交前全表键唯一性检查 + 回滚，并修 diff/buildSave；补系统/内容/执行/存档闭环负例。
2. **A02**：统一 `analyzeGoals` 的绑定标注顺序与 `solveGoals` 执行顺序；禁止赋值覆盖已绑定变量；补目标排列等价测试（规则/约束/REQUIRES）。
3. **A03**：`validateContent` 按表跨内容块查重，明确使用 `E_CONTENT_KEY` 或 `E_CONTENT_DUPLICATE`；补跨块重复负例。
4. **A04**：否定目标延后到绑定不动点后再做安全域检查；补 `NOT` 前/后两种顺序测试。
5. **A05**：类型推导迭代到不动点，去掉 16 轮硬上限；补逆序长链测试。
6. **A06/A07**：在冻结规范中决定 String/Bool 排序与 `==`/`!=` 去留，统一 analyzers/parser/lexer/host 检查；补正反例。
7. **A08/A09**：明确写方法幂等边界与游标作用域；修正 `R1.md`/冻结规范表述，必要时补实现和测试（`E_HOST_DUPLICATE_REQUEST` 要么实现触发条件要么移出 R1 错误码）。
8. **A10/A11/A12**：补 CLI 全子命令中的未覆盖分支、修正迁移映射措辞、去除恒真断言、补 symlink/RANDOM 负例、统一行数口径与错误码分类。
9. 整改后复跑：`node tests/run.js`、`node scripts/verify/verify-r1.mjs`、本报告 A01–A05 复现脚本；更新 `R1.md`（标注审查状态与整改证据）后再做一次复审。

---

## 10. 审查证据附录（本次实际输出摘要）

```text
A01:
  execute MoveItem → ok:true revision:1
  table.read Inv → [[3,2,5],[3,2,7]]
  save.save → ok:true
  save.load → ok:false, E_SAVE_CONTRACT: 存档表 Inv 主键重复: [3,2]

A02:
  SELECT x,z FROM R1 ORDER BY x,z → [[1,"a"],[1,"b"],[2,"a"],[2,"b"]]
  SELECT x,z FROM R2 ORDER BY x,z → [[1,"a"],[2,"b"]]

A03:
  content S: (1,10); S: (1,20); → accepted:true, rows:[[1,10],[1,20]]

A04:
  RULE R(x) { NOT B(x), T(x) } → E_SEM_UNSAFE_NEGATION
  RULE R(x) { T(x), NOT B(x) } → loaded:true

A05:
  R16←R15←…←R0←T 逆序声明 → E_TYPE_UNKNOWN: 规则关系 R16 列 x 类型无法推导
  依赖顺序声明 R0…R16 → loaded:true

A06:
  query WHERE s < "b" → accepted:true
  query WHERE b < true → accepted:true
  rule s > s → E_TYPE_MISMATCH（大小比较需要数值）

A07:
  rule x == 1, x != 2 → loaded:true；query WHERE id == 1 → accepted:true

A08:
  save.load 两次同 requestId → instanceId: inst_2 → inst_3

A09:
  HostA 游标交给 HostB（双方均 ws_1/inst_1/rev0）→ ok:true, items:2

行数:
  src 15 files physical=4681 nonempty=4406
  tests/run.js physical=1236 nonempty=1122
```

---

- 本审查报告由妙手（CatPaw）于 2026-12-27 生成；未修改源码。
- 本报告为内部复核意见，不虚构项目方签字或外部独立评审；是否整改、接受或豁免由项目方决定。
