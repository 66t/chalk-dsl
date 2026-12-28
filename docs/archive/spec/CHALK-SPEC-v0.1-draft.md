# CHALK Language Specification v0.1-draft（R0 草案）

> 状态：**Draft v0.1-draft9 / R0 整改 + R1 冻结同步 + R1 审查返工 + R2 查询层冻结同步 + R2 审查返工（2026-12-27）**
> 性质：语义规范草案。语法外观已由 D10 选定候选 A（SQL 风，ADR-0010 Accepted）；R1 具体关键字/词法/错误码/存档与重放口径已冻结于 `docs/spec/CHALK-R1-SUBSET.md`，R2 查询层（聚合/分组/HAVING/UNION/子查询/视图与递归视图/查询 API 字段）已冻结于 `docs/spec/CHALK-R2-SUBSET.md`；R1 实现与自验见 `docs/archive/phase-reports/R1.md`，R2 实现与自验见 `docs/archive/phase-reports/R2.md`；语法章仍以候选 A 示意。
> 本稿已按项目方 2026-12-27 确认的 ADR-0002…0015 更新：R1 只做单行效果且不累加/不 upsert、`save.load` 保留存档 revision、v0.1 移除 PHASE、空集聚合采用 A（AVG 推迟 R2）；R0 整改已清除规范内残留的旧状态并统一 Bool 比较/错误族。R0 已于 2026-12-27 自验通过收口；R1 语义内核纵切已实现并自验通过，项目方另行确认待定。R2 查询层（R2-1…R2-8）已按 `CHALK-R2-SUBSET.md` 实现并自验（draft9 同步：含审查返工与复审整改 A01–A14 口径澄清：`SELECT *` 列名、统一 SCC 求值顺序、`HAVING`/`GROUP BY` 不解析别名、`total` 口径、嵌套深度两道口径与统一边界、聚合实参内非相关标量子查询）；R3+ 能力（模板/宏/模块、迁移链等）仍未实现，按冻结子集后置。
> 规范用词：**必须**（MUST）/ **不得**（MUST NOT）/ **应当**（SHOULD）/ **可以**（MAY）。
> 约束：解释器直解（C1），不设编译阶段，不生成/落盘/读取 IR、字节码、目标代码。

---

## 1. 范围与一致性

### 1.1 本规范定义

1. 静态表、存档表、操作、命令、规则、约束、视图、模块的语义；
2. 类 SQL 查询子集；
3. 装载（解析/模块/展开/静态分析/内存装载）与运行（查询/规则/事务/存档/重放）语义；
4. 诊断与可解释性输出语义；
5. Host API 与三端（CLI/Workbench/MCP）必须遵守的语义边界。

### 1.2 本规范不定义

- 游戏专用对象/关键字（角色、技能、物品、地图、任务等）；
- 渲染、网络、多人、分布式、热更新；
- 具体 UI/协议编码（见 `docs/research/11`、`12`、`13`）；
- 编译型执行（禁止）。

### 1.3 一致性

实现若声明符合 v0.1-draft，必须通过对应条款的规范测试（正例与反例）。条款编号格式 `SPEC-<域>-<序号>`；R1 起测试逐条关联。

---

## 2. 术语

| 术语 | 定义 |
|---|---|
| 关系 Relation | 有模式（列名+类型）的行集合；无重复行、无 NULL |
| 静态表 Static Table | 由内容包提供行、运行期只读、不持久化进存档的关系 |
| 存档表 Save Table | 可被操作效果修改、序列化进存档的关系 |
| 视图 View | 命名的纯查询，按需计算，不持久化 |
| 规则 Rule | 由体目标推导头关系的声明；按分层最小不动点求值 |
| 约束 Constraint | 合法存档状态必须满足的条件；提交前检查 |
| 操作 Operation | 一次事务的声明：参数、REQUIRES、WHERE、EFFECTS |
| 命令 Command | 外部请求到操作的映射；无执行体 |
| 阶段 Phase | v0.1 不设内置阶段原语（ADR-0015 Accepted，2026-12-27）；阶段由模型用存档表 + 规则 + 操作表达；见 §8 |
| 实例 Instance | 一份存档表状态 + RNG + revision + 日志 |
| revision | 实例状态版本；每次成功提交 +1 |

---

## 3. 语义模型

- `SPEC-CORE-001`：语言中一切可查询对象都是关系：静态表、存档表、视图、规则头关系、查询结果。
- `SPEC-CORE-002`：静态表与存档表是两个不同的命名空间/存储；静态表不得被任何效果写入；静态表数据不得出现在存档序列化中。
- `SPEC-CORE-003`：派生关系（视图、规则关系、查询结果）不持久化。
- `SPEC-CORE-004`：查询是纯的：不得修改状态、不得使用随机、不得读取时钟/环境/文件/网络。
- `SPEC-CORE-005`：只有操作 `EFFECTS` 可以修改存档表；不得提供第二条写入路径。
- `SPEC-CORE-006`：语言不得内置具体游戏对象或玩法常量。

---

## 4. 类型与值

- `SPEC-TYPE-001`：基础类型至少为 `Int`、`Float`、`Bool`、`String`；实体类型与枚举类型可由系统声明。
- `SPEC-TYPE-002`：`Int` 语义为安全整数（精确表示范围与溢出行为必须由规范固定并跨平台一致）；算术溢出必须报 `E_EVAL_OVERFLOW`，不得静默截断/回绕。
- `SPEC-TYPE-003`：`Float` 语义为 IEEE-754 binary64；`NaN`/`Infinity` 不得作为合法值参与比较或写入（产生时必须以 `E_EVAL_*` 失败）。
- `SPEC-TYPE-004`：除零/取模零必须报 `E_EVAL_DIV_ZERO`（名称待错误码表固定）。
- `SPEC-TYPE-005`：不得隐式把字符串转换为数值；`Bool` 不得作为数值使用（除非规范明确函数）。
- `SPEC-TYPE-006`：枚举值必须全局唯一；实体类型标识不得与字符串/数值隐式互换。
- `SPEC-TYPE-007`：表列非空（本规范无 NULL）；缺少信息通过缺行 + `NOT EXISTS` 表达。
- `SPEC-TYPE-008`：比较运算 `= <> < <= > >=` 返回 `Bool`（`Bool` 的 `=`/`<>` 按真假比较）；`Bool` 表达式可直接赋给 `Bool` 列或用于 `WHERE/HAVING/ON`，不得隐式当作数值。`< <= > >=` 仅适用于数值（`Int`/`Float` 可互比）；对 `String`/`Bool`/枚举的大小比较报 `E_TYPE_MISMATCH`（查询、规则、约束、`table.read` 过滤器同口径，见 `CHALK-R1-SUBSET.md` §3/§4.2）；`==`/`!=` 不属于本语言运算符集合。

【已决：ADR-0006 Accepted（2026-12-27）】D6：`Int` 为安全整数 ±(2^53−1)，溢出报 `E_EVAL_OVERFLOW`；`Float` 为 IEEE-754 binary64，禁止 `NaN`/`Infinity` 参与比较或写入；比较/除法/舍入/`-0` 的具体规则在 R1 冻结子集与测试中固定（见 `CHALK-R1-SUBSET.md`、`docs/archive/phase-reports/R1.md`）。

---

## 5. 静态表与存档表

### 5.1 静态表

- `SPEC-TBL-001`：静态表在系统中声明结构；行只能由内容包提供。
- `SPEC-TBL-002`：内容包不得定义规则、查询、操作、模板、命令或约束。
- `SPEC-TBL-003`：任何操作效果写静态表必须在装载期被拒绝（`E_WRITE_STATIC`，码名待固定）。
- `SPEC-TBL-004`：静态表在装载后不可变；查询/规则/约束/操作前置条件均可读。

### 5.2 存档表

- `SPEC-SAVE-001`：存档表只能在操作事务的 `EFFECTS` 中通过 `add`/`del`/`set` 修改。
- `SPEC-SAVE-002`：`set` 只能作用于具有功能键（可唯一确定一行）的存档表；否则装载期报错。
- `SPEC-SAVE-003`：`add` 遇到键已存在的行必须失败并获得稳定错误码（`E_EFFECT_KEY_EXISTS`，最终码名以 R1 错误码表为准）；不得隐式覆盖或累加。
- `SPEC-SAVE-004`：`del` 必须按功能键恰好命中 1 行，`set` 必须恰好命中 1 行；0 命中报 `E_EFFECT_NO_MATCH`，`set` 匹配多于一行报 `E_EFFECT_MULTI_MATCH`；`del` 若多命中说明功能键唯一性已被破坏，必须失败并整体回滚（错误码归 `E_EFFECT_*`，最终码名以 R1 错误码表为准）。一个 `set` 效果可同时更新命中行的多个列，仍计为对同一 `(表, 功能键)` 的一次写入；确切语法已由 R1-M0 冻结（见 `CHALK-R1-SUBSET.md` §3）。
- `SPEC-SAVE-005`：操作提交前必须检查全部存档表的功能键唯一性；违反则回滚。
- `SPEC-SAVE-006`：存档表的内容包初始行在新建实例时装载；不属于规则执行。

【已决（ADR-0015 Accepted，2026-12-27）】集合效果（按查询结果对多行 set/del）与 upsert **不进入 R1/v0.1 初始范围**；R2 启动前必须另立 ADR 冻结语义。见 §9.2 `SPEC-TX-013`。

---

## 6. 查询

### 6.1 语法范围（语义等价即可；以候选 A 示意）

`SPEC-QUERY-001`：必须支持 `SELECT`（列/表达式/聚合/别名/`DISTINCT`）、`FROM`（表/视图/子查询）、`JOIN ... ON`（内连接/交叉连接）、`WHERE`、`GROUP BY`、`HAVING`、`ORDER BY`、`LIMIT`。
`SPEC-QUERY-002`：必须支持聚合 `COUNT/SUM/MIN/MAX/PRODUCT`；`AVG` 为 SHOULD，其精确语义/验收推迟到 R2 再定（项目方 2026-12-27 确认：R1 不实现 `AVG`）。
`SPEC-QUERY-003`：必须支持集合操作 `UNION`（去重）；`INTERSECT`/`EXCEPT` 为 SHOULD。
`SPEC-QUERY-004`：必须支持子查询：`FROM` 派生表、`IN (子查询)`、`EXISTS (子查询)`、标量子查询（1 行 1 列，否则运行期错误）。
`SPEC-QUERY-005`：必须支持视图（命名查询）并允许视图引用视图/表/规则关系。
`SPEC-QUERY-006`：递归通过递归规则/递归视图表达，只允许正向单调；否定与聚合不得位于递归环内。
`SPEC-QUERY-007`：查询不得包含 `INSERT/UPDATE/DELETE`；修改只有操作 `EFFECTS`。

### 6.2 语义

- `SPEC-QUERY-010`：集合语义：表、视图、规则关系、`UNION` 均无重复行。
- `SPEC-QUERY-011`：无 NULL；`WHERE/HAVING/ON` 必须为 `Bool`。
- `SPEC-QUERY-012`：`GROUP BY` 后选择列必须是分组键或聚合表达式。
- `SPEC-QUERY-013`：`ORDER BY` 必须确定性：键相同必须按完整结果行稳定排序；跨平台相对顺序一致。
- `SPEC-QUERY-014`：`LIMIT` 必须与 `ORDER BY` 同时出现；无 `ORDER BY` 的查询不承诺顺序。
- `SPEC-QUERY-015`：`IN`/`EXISTS` 按集合语义；空子查询使二者为假。
- `SPEC-QUERY-016`：空集聚合采用 A（项目方确认：2026-12-27）：
  - 含 `GROUP BY` 且输入为空：不产生任何分组，结果 0 行；
  - 不含 `GROUP BY` 的聚合查询且输入为空：恰好产生 1 行，其中 `COUNT=0`、`SUM=0`、`PRODUCT=1`；
  - 独立 `SELECT` 中若空集上的 `MIN/MAX` 被求值：报 `E_EVAL_EMPTY_MINMAX`（不得用 NULL 或隐式 0 代替，不返回部分结果）；
  - 在规则体/约束/`REQUIRES` 中，空集聚合使该聚合目标不成立、不导出新绑定（`MIN/MAX` 不产生值）。
- `SPEC-QUERY-017`：表达式逐行求值：只有实际被求值的行/表达式才产生错误；优化不得改变错误时机（除非可证明等价）。
- `SPEC-QUERY-018`：查询结果列必须有名称与确定类型；聚合结果类型按保守规则推导，超出 `Int` 范围溢出失败。
- `SPEC-QUERY-019`：相关子查询支持范围受限（R0 暂定：可等价改写为连接/分组的形式；其他为 Should/待决）。
- `SPEC-QUERY-020`：缺行不得隐式当作数值 0：正原子/等值查找在缺行时不产生绑定；只有独立查询层/标量表达式的显式聚合（按 `SPEC-QUERY-016` 的空集规则）或显式的 `NOT EXISTS` / 存在性分支才能表达“缺失即 0”的业务语义，模型必须显式写出该语义。在规则体/约束/`REQUIRES` 中，任何空集聚合均使该聚合目标不成立、不导出绑定（不适用“空集 `SUM=0`”）。
- `SPEC-QUERY-021`（R1 返工 A06/A07）：查询表达式比较口径与 `SPEC-TYPE-008` 一致：`=`/`<>` 两侧类型须兼容；`< <= > >=` 仅限数值（对 `String`/`Bool` 报 `E_TYPE_MISMATCH`）；`ORDER BY` 对 `String` 按 Unicode 码点、`Bool` 按 `false < true`、数值按大小，且同键按完整结果行稳定排序；`==`/`!=` 不得被接受。

---

## 7. 规则

### 7.1 形式与安全域

- `SPEC-RULE-001`：规则由头关系与体目标组成；体目标是正原子、否定原子、比较、算术绑定、聚合绑定、查询目标、有限域生成之一。
- `SPEC-RULE-002`：规则头不得指向静态表或存档表（只推导派生关系）。
- `SPEC-RULE-003`：头中每个变量必须被正原子/有限域/有界算术/聚合绑定；不得出现无界变量（`E_UNBOUND*`）。
- `SPEC-RULE-004`：否定目标中的变量必须已被约束；否定不产生新绑定。
- `SPEC-RULE-005`：递归 SCC 内不得使用否定或聚合；头变量不得由算术/聚合/随机构造新值（保守可判定终止）。
- `SPEC-RULE-006`：对含否定边/聚合边的 SCC，装载期必须报分层错误。
- `SPEC-RULE-007`：规则求值语义为分层最小不动点；结果与规则/目标书写顺序、索引选择无关。
- `SPEC-RULE-008`：普通关系多规则推导同一元组取并集；功能键关系同键推出不同值必须报冲突并回滚（操作场景）/查询失败。
- `SPEC-RULE-013`：规则关系是闭关系，不得接受外部调用参数；规则头中的变量必须来自正原子/有限域/有界绑定。依赖调用参数的“参数化判定”必须写在 `OPERATION ... REQUIRES`（操作参数是显式参数）、带参数的查询或视图筛选条件中；不得在规则体中引用未绑定的外部参数。
- `SPEC-RULE-014`（R1 返工 A02/A04）：规则/约束体内 `=` 目标是赋值还是相等比较，以及否定目标安全性，均与目标书写顺序无关：分析器先对正原子求绑定不动点，再对赋值求不动点（仅当左值为未绑定命名变量且右侧变量均已绑定时才是赋值；左值已绑定则为比较），最后校验比较/否定变量均已绑定（否则 `E_SEM_UNBOUND` / `E_SEM_UNSAFE_NEGATION`）；求值时赋值不得覆盖已绑定变量。规则头不得出现 `_`（`E_SEM_UNBOUND`），头变量重复报 `E_SEM_DUPLICATE`。详见 `CHALK-R1-SUBSET.md` §3。

### 7.2 优先级与冲突

- `SPEC-RULE-010`：v0.1-draft 不提供数值优先级/salience，也不允许源码顺序覆盖。
- `SPEC-RULE-011`：例外用低层关系 + 分层否定或互斥守卫表达。
- `SPEC-RULE-012`：静态可判定的功能键冲突 SHOULD 在装载期报错；其余在求值后检测。

---

## 8. 约束与阶段（v0.1 不设 PHASE）

- `SPEC-CON-001`：约束是纯条件；不得含随机或写入。
- `SPEC-CON-002`：每次操作提交前对草稿重新派生并全量检查所有约束；任一违反 → 整体回滚，报 `E_INVARIANT`。
- `SPEC-CON-003`：新实例初始化/存档加载后约束必须成立，否则报存档/内容错误。
- `SPEC-CON-004`：约束可含否定/聚合，但纳入规则分层检查（不得在环内）。
- `SPEC-PHASE-001`（ADR-0015 Accepted，2026-12-27）：v0.1 不设内置 `PHASE`；无隐式当前阶段、无提交后自动推进、存档格式不含 `phase` 字段。
- `SPEC-PHASE-002`（ADR-0015 Accepted，2026-12-27）：阶段由模型用普通存档表 + 规则/约束 + 操作显式表达；实现不得私自恢复内置阶段语义。

---

## 9. 操作、命令与事务

### 9.1 声明

- `SPEC-OP-001`：操作具有参数（名称+类型）、`REQUIRES`（纯目标集合）、`WHERE`（绑定序列）、`EFFECTS`（档案表变更集合）。
- `SPEC-OP-002`：命令只映射外部动词+参数到操作；不得含执行体（D2，ADR-0002 Accepted）。
- `SPEC-OP-003`：`EFFECTS` 目标只能是存档表；类型必须匹配列类型。
- `SPEC-OP-004`：`COMMAND` 与 `OPERATION` 为不同符号种类；同一模块内所有顶层对象名不得重名（表、枚举、规则关系、约束、操作、命令），多规则可共享同一规则关系名（同 arity）；外部请求优先按 `COMMAND` 动词解析，R1 兼容按 `OPERATION` 名直接请求，两者同名报静态错误（O-15 已关闭，见 `CHALK-R1-SUBSET.md`）；`COMMAND` 参数映射必须是一一映射。

### 9.2 执行

- `SPEC-TX-001`：执行顺序为：请求参数校验 → `REQUIRES` → `WHERE` 绑定 → 草稿 `EFFECTS` → 重新派生 → 功能键/约束检查 → 原子提交或回滚。
- `SPEC-TX-002`：`REQUIRES` 无解属于 `UNAVAILABLE`：不改变状态、不消耗随机、不写日志。
- `SPEC-TX-003`：`WHERE` 是有向无环绑定序列；变量必须先绑定后使用；允许在受控随机原语处请求随机。
- `SPEC-TX-004`：随机抽取按绑定依赖/书写顺序进行并记入日志；失败回滚时 RNG 与日志回退（零消耗）。
- `SPEC-TX-005`：任何阶段失败必须整体回滚；提交后 visible state/diff/log 才更新。
- `SPEC-TX-006`：成功提交必须 `revision+1`，并产生稳定排序的事实 diff。
- `SPEC-TX-007`：写请求必须带 `expectedRevision`；不匹配报 `E_STALE_REVISION` 且无副作用。
- `SPEC-TX-008`：同一 `requestId` 的重复提交必须幂等（不重复生效）。
- `SPEC-TX-009`：v0.1-draft 不提供操作间调用或自动规则触发链（避免隐式递归/不可预测）；多步由调用方依次提交操作。
- `SPEC-TX-010`：`REQUIRES` 是状态与操作参数上的纯合取目标，按存在语义判定成功（至少存在一组满足的绑定即成功）。成功求解后，`REQUIRES` 中命名的变量绑定导出到 `WHERE`；操作参数也在 `WHERE` 可见。变量在 `WHERE`/`EFFECTS` 中使用前必须已由参数或 `REQUIRES` 绑定。
- `SPEC-TX-011`：若 `REQUIRES` 对被 `WHERE`/`EFFECTS` 引用的变量存在多组不同绑定，绑定不唯一时不得任取一行；操作必须失败并返回 `E_AMBIGUOUS_BINDING`，且无任何副作用（`_` 匿名变量不参与唯一性检查）。
- `SPEC-TX-012`：同一操作内每个 `(存档表, 功能键)` 最多被一个效果写入；重复写入报 `E_EFFECT_CONFLICT` 并整体回滚，不定义“最后一次生效”的顺序语义。一个 `set` 效果可同时更新命中行的多个列（仍算一次写入）；不得拆成多个作用于同一 `(表, 功能键)` 的 `set` 效果。
- `SPEC-TX-013`（ADR-0015 Accepted，2026-12-27）：v0.1 初始范围（含 R1）只允许单行 `add`/`del`/`set`；不得提供集合效果或 upsert。`add` 键冲突必须失败（`E_EFFECT_KEY_EXISTS`），不得隐式累加或覆盖；`set` 0 命中报 `E_EFFECT_NO_MATCH`、多命中报 `E_EFFECT_MULTI_MATCH`；`del` 0 命中报 `E_EFFECT_NO_MATCH`、多命中报 `E_EFFECT_MULTI_MATCH` 并整体回滚；同一操作内同一 `(存档表, 功能键)` 重复写入报 `E_EFFECT_CONFLICT`。R2 启动前另立 ADR 冻结集合效果/upsert 语义（未批准前不得提前实现）。
- `SPEC-TX-014`：数量等列变为 0 的行不会自动删除；模型若需删除必须显式 `del`。

【已关闭】`dry-run` 是否执行 `WHERE` 中随机：O-10 冻结为 **否**——不执行 `WHERE`、不消耗随机、不应用 `EFFECTS`、不改状态/日志，只求值 `REQUIRES` 并报告可用性与绑定摘要（见 `CHALK-R1-SUBSET.md` §1）。

---

## 10. 装载、模块、展开与执行模型

### 10.1 装载管线

- `SPEC-LOAD-001`：装载顺序必须为：Lexer → Parser → Module Resolver → 模板/宏 Expander → Semantic Analyzer → Interpreter Loader → 内容包装载/校验 → 实例初始化。
- `SPEC-LOAD-002`：装载任何一步失败都必须返回诊断且不得产生可半初始化实例。
- `SPEC-LOAD-003`：装载不得生成/写入/读取任何编译产物（IR/字节码/目标代码）。
- `SPEC-LOAD-004`：`LoadModel` 仅存在于内存，由已标注 AST、符号表、分层、求值结构、依赖图组成。

### 10.2 模块与元编程

- `SPEC-MOD-001`：模块显式导入/导出；循环导入必须在装载期报错。
- `SPEC-MOD-002`：模板/宏只在装载期（语义分析前）展开；必须卫生（内部名字不捕获调用者名字）。
- `SPEC-MOD-003`：不能访问运行期状态/文件/网络/时间/随机；不得执行任意代码；不得自定义关键字/语法。
- `SPEC-MOD-004`：展开必须有深度/声明数/节点数上限，超限报 `E_EXPAND_LIMIT`。
- `SPEC-MOD-005`：模板/宏展开产物必须记录调用点与定义点，诊断/证明可溯源。
- `SPEC-MOD-006`：展开产物与手写声明同构，进入同一语义分析与求值流程。
- `SPEC-MOD-007`：模块展开结果对查询/规则/操作可见，不引入第二套类型/符号系统。

---

## 11. 执行语义（运行平面）

- `SPEC-EXEC-001`：规则按装载期确定的分层/拓扑序求值；SCC 内最小不动点迭代至无新元组。
- `SPEC-EXEC-002`：求值/验证结果必须确定性：不得依赖 Map/对象键遍历顺序、时钟、文件系统顺序、平台默认编码。
- `SPEC-EXEC-003`：所有集合输出、diff、序列化使用稳定排序。
- `SPEC-EXEC-004`：求值/展开/内存使用必须有确定性上限（按步骤/行/节点计数）；超限报 `E_EVAL_LIMIT` 且不返回部分结果。
- `SPEC-EXEC-005`：证明必须能回溯到事实行或随机抽取，以及所用规则；否定/聚合节点记录依据（或可复算引用）。
- `SPEC-EXEC-006`：PRNG 算法、种子和状态推进必须写入规范并可跨平台一致；v0.1-draft 随机原语集合待定（候选：整数闭区间随机与等价的 dice 形式）。
- `SPEC-EXEC-007`：不得以真实时钟/环境变量/随机源作为语义输入。

---

## 12. 存档、迁移与重放

- `SPEC-PERSIST-001`：存档必须包含：格式版本、系统/语言版本、内容包标识/版本、存档表行、RNG 状态、revision、动作日志、校验和（ADR-0015 Accepted：不含内建 phase 字段）。
- `SPEC-PERSIST-002`：存档不得包含静态表或派生关系数据。
- `SPEC-PERSIST-003`：加载时必须校验格式、校验和、契约（表/列/类型/键/引用/枚举/范围）与约束；失败不产生半加载实例。
- `SPEC-PERSIST-004`：迁移必须是版本化、通用、与游戏无关的变换链；每跳重算校验和；无可达路径报 `E_MIGRATION_NO_PATH`；失败不改原档。
- `SPEC-PERSIST-005`：重放输入为系统+内容包+初始状态+种子+动作日志；逐步比较存档表、RNG、结果码、revision（派生关系不比较）；必须报告首个不一致。R1 实现以动作日志 `diff` 重建影子表逐步比对全量存档表，细则见 `CHALK-R1-SUBSET.md` §7。
- `SPEC-PERSIST-006`：重放不得写回原存档（除非调用方显式另存）。
- `SPEC-PERSIST-007`：日志中的参数、随机抽取、diff、结果码、revision 链必须稳定序列化；成功提交日志固定为 `{requestId, command, args, rngDraws, diff, revisionBefore, revisionAfter, result:"committed"}`。
- `SPEC-PERSIST-008`（ADR-0015 Accepted，2026-12-27；R1 返工 A08/A09 补充）：`save.load` 成功后的 `revision` 等于存档中保存的 revision，不生成新 revision；活动实例标识（`instanceId`）必须更换；调用前必须校验当前实例的 `expectedRevision`，不匹配报 `E_STALE_REVISION` 且无副作用；加载本身不追加动作日志，后续命令从存档 revision 继续递增；游标/幂等键须绑定 `(workspaceId, instanceId, revision)`，换实例后旧游标失效。R1 实现补充：游标额外绑定 Host 实例标识（`hostId`，跨 Host 恢复也必须失效）；`command.execute`/`save.save`/`save.load` 的 `requestId` 幂等必须校验请求指纹，同 `requestId` 携带不同参数（命令/args/expectedRevision 或 savePath/expectedRevision）报 `E_HOST_DUPLICATE_REQUEST`；`save.load` 只有在当前实例仍为该次 load 的结果实例时才命中幂等（旧实例已前进则按新请求处理）。细则见 `CHALK-R1-SUBSET.md` §4.5/§6。

---

## 13. 诊断与错误码

- `SPEC-DIAG-001`：诊断统一结构：`{severity, code, message, file?, line?, col?, related?, phase}`；机器判断用 `code`。
- `SPEC-DIAG-002`：错误码按族划分：`E_LEX_*`、`E_PARSE_*`、`E_MOD_*`、`E_EXPAND_*`、`E_SEM_*`、`E_TYPE_*`、`E_CONTENT_*`、`E_SAVE_*`、`E_MIGRATION_*`、`E_COMMAND_*`、`E_ARG_*`、`E_EVAL_*`、`E_EFFECT_*`、`E_AMBIGUOUS_BINDING`、`E_INVARIANT`、`E_STALE_REVISION`、`E_HOST_*`、`E_PERMISSION_*`、`E_APPROVAL_REQUIRED`、`E_INTERNAL`。`E_HOST_*` 为 Host API 层错误（如 `E_HOST_STALE_CURSOR`、`E_HOST_CONCURRENT_WRITE`、`E_HOST_DUPLICATE_REQUEST`、`E_HOST_PATH_OUTSIDE_WORKSPACE`），不改变内核语义。
- `SPEC-DIAG-003`：`UNAVAILABLE` 不是错误，是正常业务结果；必须带 `kind:"unavailable"`、失败阶段/首个失败目标（若有）。
- `SPEC-DIAG-004`：不得泄露内部堆栈、绝对敏感路径或整份存档。

【已关闭（R1-M0 冻结）】R1 完整错误码清单冻结于 `CHALK-R1-SUBSET.md` §5，正反例由 `tests/run.js` 覆盖；R2+ 新增能力的错误码按阶段补充。

---

## 14. Host API 边界（语义层）

- `SPEC-HOST-001`：CLI/Workbench/MCP 只能经 Host API 访问语义；不得各自解析/执行 CHALK，不得直接读写 `.chalk`/`.chalkc`/存档文件。
- `SPEC-HOST-002`：Host API 响应必须包含 `ok/code/message/data/revision/truncated/nextCursor/citations/diagnostics`（可为空/默认值）。
- `SPEC-HOST-003`：三端对相同工作区+revision+请求必须得到语义一致的结果（忽略耗时/路径/传输包装）。
- `SPEC-HOST-004`：只读方法不得改变实例状态（含 RNG/日志）；写方法必须带 `expectedRevision`（以及幂等 `requestId`）。

---

## 15. 待决问题清单（v0.1-draft → v0.1 冻结前必须关闭）

| 编号 | 问题 | v0.1-draft 暂定 | 关闭方式 |
|---|---|---|---|
| O-1 | D2 COMMAND 是否允许过程体 | 不允许（ADR-0002 已接受） | 已关闭：ADR-0002（Accepted，2026-12-27） |
| O-2 | 集合效果/批量效果语义（任务扣物品、多目标技能） | 不进 v0.1 初始范围/R1；R2 前另立 ADR | 已决：ADR-0015（Accepted，2026-12-27） |
| O-3 | `add` 键冲突与 upsert 语义 | `add` 冲突失败；不提供 upsert | 已决：ADR-0015（Accepted，2026-12-27） |
| O-4 | 0 数量行删/留、`del` 0 命中、同键多次 set | 0 行不自动删；0 命中失败；同键多次写失败 | 已决：ADR-0015（Accepted，2026-12-27）+ 规范 |
| O-5 | 空集聚合与 `AVG` | 采用 A；`AVG` 暂不实现、推迟到 R2 再定 | 已决：项目方 2026-12-27 确认（规范 `SPEC-QUERY-016`/`SPEC-QUERY-002`） |
| O-6 | 相关子查询范围 | 受限 | 待决：规范评审（R1 范围外） |
| O-7 | PHASE 是否保留 | v0.1 删除，改用存档表+规则+操作 | 已决：ADR-0015（Accepted，2026-12-27） |
| O-8 | D6 Int/Float 精确语义 | 安全整数 + binary64 | 已决：ADR-0006（Accepted，2026-12-27） |
| O-9 | 随机原语集合/范围 | R1 只提供确定性整数 `RANDOM(lo, hi)` | 已关闭：R1-M0 冻结（`CHALK-R1-SUBSET.md` §1/§7） |
| O-10 | dry-run 与随机 | 不执行 WHERE、不消耗随机、不应用 EFFECTS | 已关闭：R1-M0 冻结（`CHALK-R1-SUBSET.md` §1） |
| O-11 | 重放比较口径 | 每步结果码、存档表全量行、RNG、revision；不比较派生关系；R1 以日志 diff 重建影子表 | 已关闭：R1-M0 冻结（`CHALK-R1-SUBSET.md` §1/§7） |
| O-12 | D10 语法外观 | 选定候选 A（SQL 风） | 已决：ADR-0010（Accepted，2026-12-27） |
| O-13 | D11 Workbench 形态 | 选定本地 Web（B） | 已决：ADR-0011（Accepted，2026-12-27）；R2 前续验 |
| O-14 | D13 MCP 版本/传输 | stdio Must、HTTP Should；锁定 2026-07-28 | 已决：ADR-0013（Accepted，2026-12-27） |
| O-15 | `OPERATION`/`COMMAND` 命名（同一模块同名规则/命名空间细则） | 语义层分开；所有顶层对象名唯一；多规则共享关系名；外部请求优先 COMMAND、R1 兼容 OPERATION | 已关闭：R1-M0 冻结（`CHALK-R1-SUBSET.md` §1） |
| O-16 | 可复用参数化检查（能否作为带参视图/条件复用，而非只在 REQUIRES 重复写） | v0.1-draft 只支持 REQUIRES/带参查询；不引入带参规则 | 待决：规范评审（R1 范围外） |
| O-17 | `save.load` 后的 `revision` 语义（保留存档 revision 还是生成新实例 revision） | 保留存档 revision；校验当前 expectedRevision；更换实例标识 | 已决：ADR-0015（Accepted，2026-12-27） |

---

## 16. 规范变更记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.1-draft | 2026-12-26 | R0 首版语义草案；基于需求 A/B、企划书 v1.2 与 R0 文档 1–13；语法未锁定，待 R0 评审 |
| v0.1-draft2 | 2026-12-26 | R0 对抗审阅修订：明确空集聚合、规则闭关系、REQUIRES 绑定导出与唯一绑定约束；新增 O-16 |
| v0.1-draft3 | 2026-12-26 | 吸收 ADR-0015（Proposed）：R1 只做单行效果、禁止隐式累加/upsert；同键重复写失败；`save.load` 保留存档 revision；v0.1 移除 PHASE |
| v0.1-draft4 | 2026-12-27 | 项目方确认 ADR-0002…0015 全部 Accepted（D10 选 A、D11 选 B、ADR-0015 三项全收）；O-1/2/3/4/5/7/8/12/13/14/17 关闭；O-5 定案 A 且 AVG 推迟 R2；补充 `add/del/set` 错误码与重复写失败条款；新增游标绑定 `(workspaceId, instanceId, revision)`；剩余 O-6/9/10/11/15/16 待 R1-M0 或 R1 范围外评审 |
| v0.1-draft5 | 2026-12-27 | R0 全量审查整改：清除规范内残留的「ADR-0015 提议」与 D6 待决；统一 `SPEC-QUERY-016/020` 空集聚合适用域；明确 `del` 多命中错误与回滚；新增 `SPEC-TYPE-008`（Bool 比较/赋值）；澄清一个 `set` 效果可更新同一行多列（仍只算一次 `(表,键)` 写入）；`SPEC-DIAG-002` 增 `E_HOST_*` 族；`SPEC-PERSIST-001` 统一为 Accepted 表述 |
| v0.1-draft7 | 2026-12-27 | R1 审查返工（A01–A12）：`SPEC-TYPE-008`/新增 `SPEC-QUERY-021` 统一比较口径（大小比较仅数值、拒绝 `==/!=`）；新增 `SPEC-RULE-014`（目标顺序无关的赋值/比较/否定标注）；`SPEC-PERSIST-008` 补充游标绑定 Host 实例与幂等请求指纹；其余细则见 `CHALK-R1-SUBSET.md` 与 `phase-reports/R1-REWORK.md` |
| v0.1-draft6 | 2026-12-27 | 同步 R1 状态与 R1-M0 冻结：R0 自验通过；R1 实现并自验后进入审查/返工（A01–A12，见 `R1-REWORK.md`，待复审）；R1 关键字/词法/错误码/存档重放口径以 `CHALK-R1-SUBSET.md` 为准；关闭 D6/D6 黄金测试与完整错误码清单的 R1-M0 待决表述；R2+ 能力仍后置 |
| v0.1-draft8 | 2026-12-27 | R2 查询层冻结同步：新增关键字 `GROUP`/`HAVING`/`UNION`/`VIEW`（聚合名不作关键字）、聚合与分组规则（按解析后来源身份判分组）、`HAVING`、`UNION`（去重/数值提升）、`FROM` 派生表（禁相关）、`IN`/`EXISTS`/标量子查询、`VIEW` 与递归视图（纯环、基分支在前、单调、最小不动点）、规则/操作内非相关子查询、查询 API 新字段（`columns[].type`/`truncated`/`nextCursor`/`elapsedMs`）与新错误码 6 个；细则以 `CHALK-R2-SUBSET.md` 为准，实现与自验见 `phase-reports/R2.md` |
| v0.1-draft9 | 2026-12-27 | R2 审查返工（A01–A10）：`SELECT *` 输出列名为来源列名（不带表别名前缀），展开后重名报 `E_SEM_DUPLICATE`；规则 SCC / 视图 SCC 按依赖拓扑序统一求值（依赖规则关系的视图须在规则不动点收敛后一次求值，禁止中间态）；`HAVING`/`GROUP BY` 不解析 `SELECT` 别名（引用报 `E_SEM_UNDEFINED`），别名仅 `ORDER BY` 优先；聚合查询 WHERE/JOIN ON 中的相关子查询也报 `E_SEM_AGG_GROUP`；`query.run` 的 `total` 明确为经 `ORDER BY`/`LIMIT` 后的结果行数；嵌套深度上限 200（按解析期嵌套构造计数与 AST 深度两道口径取严：括号类解析期计数各上下文一致，200 层括号可解析、201 层 `E_PARSE_UNEXPECTED`；平铺运算链等边界取决于表达式在该上下文的 AST 层级，详见 `CHALK-R2-SUBSET.md` §7；实现栈溢出归 `E_EVAL_LIMIT`）；聚合实参内允许非相关标量子查询（`SUM((SELECT …))` 与 `SUM(x + (SELECT …))` 同口径，相关仍 `E_SEM_AGG_GROUP`）；`workspace.validate` 透传 `evalLimit`；细则与返工记录见 `CHALK-R2-SUBSET.md`、`phase-reports/R2-REWORK.md` |
