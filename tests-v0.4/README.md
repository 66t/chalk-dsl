# tests-v0.4 — CHALK 0.4 版本套件（S-10 枚举值源名 · S-11 模板命名空间 · S-12 目标宏 · S-13 编译期 IF/FOR）

独立于 0.1 `tests/`、0.2 `tests-v0.2/`、0.3 `tests-v0.3/` 与 R5 `tests-r5/`（既有套件不动）；本目录为 0.4 语言面建立的独立套件：T-54 对应 [0.2/11 DEC-12](../docs/0.2/11-DECISIONS.md#dec-12-模板生成枚举值卫生改名外泄-ongen_1-ongen_1) 与卷 A S-10（A.10），T-55/T-56/T-57 对应 [11 DEC-25/26/27](../docs/0.2/11-DECISIONS.md) 与卷 A S-11/S-12/S-13（A.11/A.12/A.13），见 [CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md)。

## 运行

```bash
node tests-v0.4/run.js          # T-54(4) + T-55(5) + T-56(4) + T-57(4) = 17 用例；退出码 0 = 全过；1 = 有失败
```

期望输出末行：`v0.4 SUITE suites=4 total=17 passed=17 failed=0 elapsedMs=…`。

其余套件不变：0.1 `node scripts/run-all.js --with-verify`（20/20）；0.2 `node tests-v0.2/run.js`（78/78）；0.3 `node tests-v0.3/run.js`（26/26）；R5 `node tests-r5/run.js`（34/34）。

## 套件清单

### T-54 模板生成枚举值源名可见（DEC-12 / S-10）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-54-01/source-names | 0.4 正例 | 模板生成 `ENUM` 的类型名仍改名（`Mode__Gen_1`）、枚举值保留源名（`On`/`Off`）；`enumValueType` 按源名映射；内容包 `@On`/`@Off` 可装载；查询与规则（模板体内 `@On`）返回源名；`languageVersion = "0.4"` |
| T-54-02/version-boundary | 版本边界 | 0.1/0.2/0.3 保持旧行为：值改名（`On__Gen_1`）、内容包须写改名值，写源名 → `E_CONTENT_TYPE`；0.4 相反：源名通过、改名值 → `E_CONTENT_TYPE`；默认（不传 `--lang`/`CHALK_LANG`）仍 0.1 |
| T-54-03/duplicates-hygiene | 语义边界 | 0.4 源名枚举值占用全局值名：同模板两次 `APPLY` → 既有 `E_SEM_DUPLICATE`（`枚举值全局重复: @On`）；0.1–0.3 改名后可并存；0.4 枚举类型名仍按 TPL-08 改名、表/规则仍可识别 |
| T-54-04/invariants-docs | 不变量与记录 | `API_VERSION=1.0` / Host 21 方法 / 错误码 104 行 / 0.4 保留字不新增；规范 S-10 + A.10、`RELEASE-NOTES-v0.4`、`DEC-12` 落地记录、`10-ROADMAP` RM-61、本 README 在位；0.4 卷 B 仍与 `CHALK-SPEC-v0.3.md` 逐字相等 |

### T-55 模板命名空间与限定名（DEC-25 / S-11 / RM-61 LIM-05）— 5 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-55-01/qualified-names | 0.4 正例 | 限定名 `lib.Helper` / `lib.Shared` / `ex.Shared` 通过；跨模块同名模板（`lib.Shared` 与 `ex.Shared`）各自生成（`LogA` 列 `id:Int, tag:String`；`LogB` 列 `id:Int, extra:Int`）；`templateCount = 4`；CLI validate 通过（static 3） |
| T-55-02/version-boundary | 版本边界 | 0.1/0.2/0.3 限定名 → `E_PARSE_EXPECTED`（含「需要语言版本 0.4（当前 X）」）；0.1–0.3 跨模块同名仍 `E_SEM_DUPLICATE`（`模板名跨模块重复: Dup`）；0.4 `dup03` 非限定命中本模块模板（列 `b`）、`dup04` 两模块同名共存（`OwnT`+`LibT`）；默认仍 0.1 |
| T-55-03/errors | 错误路径 | 多模块导出同名未限定 → `E_SEM_DUPLICATE`（含候选模块与「别名.模板名」提示）；未导出 / 未绑定别名 / 模块内无此模板 → `E_TEMPLATE_UNDEFINED`（对应消息）；同模块 IMPORT 别名重复 → `E_SEM_DUPLICATE`（`IMPORT 别名重复`） |
| T-55-04/precedence-nested | 解析优先与嵌套 | 本模块模板优先（`app-shadow` 生成 `MineT(..., mine)` 而非 `lib.Helper`）；全图唯一导出可非限定引用（`app-unqual` 命中 `lib.Helper` 的 `hp` 列）；嵌套 `APPLY` 按书写模板所属模块解析（`lib.Wrap` 内 `Inner` 命中 `lib.Inner` 的 `fromLib` 列） |
| T-55-05/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 0.4 保留字不新增；规范 S-11 + A.11 + `DEC-25` + `T-55`、发布说明、`11-DECISIONS`、`10-ROADMAP` RM-61 行（含 `S-11`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

### T-56 目标宏 `MACRO`（DEC-26 / S-12 / RM-61）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-56-01/expansion | 0.4 正例 | `macro04`：`RULE Affordable` 体展开为 2 原子 + 4 比较（嵌套宏 `Cheap → InRange/Positive` 展开为 `price>=1, price<=5, price>0`）；CLI validate 通过（static 2）；`SELECT * FROM Affordable` 返回 `[[1]]`；`macro-constr`：`CONSTRAINT NoDebt` 展开 `Wallet(w,g), g < 0`、`OPERATION Pay` 的 `REQUIRES` 展开 `Wallet(p,g), g >= amount`（validate 通过，save 1）；宏不进顶层命名空间 |
| T-56-02/version-boundary | 版本边界 | 0.1/0.2/0.3 顶层 `MACRO` → `E_PARSE_UNEXPECTED`（「顶层期望声明关键字，实际 ident "MACRO"」，CLI 与内存装载一致）；默认仍 0.1；`MACRO` 作表名在 0.1 与 0.4 均可用（上下文关键字不占保留字） |
| T-56-03/errors-limits | 错误与上限 | 实参个数 `E_TEMPLATE_ARITY`；未声明形参 / 取反调用 `E_TEMPLATE_ARG`；宏名重复 / 形参重复 / 与模块顶层声明重名 `E_SEM_DUPLICATE`；互递归（`A -> B -> A`）与自递归（`A -> A`）`E_TEMPLATE_CYCLE`；宏体 201 目标、展开链 17 层、倍增 2^11 目标分别 `E_TEMPLATE_LIMIT` / `E_TEMPLATE_DEPTH` / `E_TEMPLATE_LIMIT`；深度 15 通过 |
| T-56-04/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 保留字不新增；规范 S-12 + A.12 + `MACRO` + `E_TEMPLATE_ARITY` + `MAX_MACRO_BODY`、`DEC-26`、`T-56`、发布说明、`10-ROADMAP` RM-61 行（含 `S-12`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

### T-57 编译期 `IF` / `FOR`（DEC-27 / S-13 / RM-61）— 4 用例

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-57-01/if-for | 0.4 正例 | `gen04`：生成 `Base`、`Alpha`、`Beta`、`Big__Gen_4`、`Small__Gen_5`（列 `id:Int, n:Int`）；CLI validate static 5；`SELECT * FROM Alpha ORDER BY id` 返回 `[[1,10],[2,20]]`；FOR 迭代变量作表名（`A`/`B`）；FOR 每迭代独立卫生改名（`Log__H_2` / `Log__H_3`）；静态条件算术/比较/逻辑（`1 + 2 * 3 = 7 AND NOT (2 > 3)`）与枚举 `=` 比较按实参选支 |
| T-57-02/version-boundary | 版本边界 | 0.1 `IF` → `模板体期望声明关键字，实际 ident "IF"`；0.2/0.3 → `模板体不支持的语句 IF`；0.1–0.3 `FOR` → `模板体期望声明关键字，实际 ident "FOR"`（CLI 临时夹具）；0.4 FOR 模板通过（static 2）；默认仍 0.1 |
| T-57-03/errors-limits | 错误与上限 | IF 非字面量实参 / 结果非布尔 / 含标识符 / 除零 → `E_TEMPLATE_ARG`（对应消息）；FOR 65 项 `E_TEMPLATE_LIMIT`、64 项通过；嵌套 16 层通过、17 层 `E_TEMPLATE_DEPTH`；模板体语句 201（递归计分支）`E_TEMPLATE_LIMIT` |
| T-57-04/invariants-docs | 不变量与记录 | Host 21 方法 / 错误码 104 行 / 保留字不新增（`FOR` 上下文关键字、`IF`/`ELSE` 既有保留字）；规范 S-13 + A.13 + `MAX_FOR_ITEMS` + 「编译期 IF」、`DEC-27`、`T-57`、发布说明、`10-ROADMAP` RM-61 行（含 `S-13`）、本 README 在位；0.4 卷 B 与 v0.3 逐字相等 |

## 夹具

### `fixtures/t54/`（S-10）
- `system04.chalk`：`TEMPLATE Gen($t, $e, $r)` 生成 `ENUM $e { On, Off }`、表 `$t` 与规则 `$r`（体内 `@On`）；`APPLY Gen(Device, Mode, OnDevices);`
- `content-source.chalkc` / `content-renamed.chalkc`：0.4 源名内容包（`@On`/`@Off`）与 0.1–0.3 旧改名内容包（`@On__Gen_1`/`@Off__Gen_1`）
- `content-empty.chalkc`：空内容包；`system-dup.chalk`：同模板两次 `APPLY`

### `fixtures/t55/`（S-11）
- `lib.chalk`：`MODULE lib`，`EXPORT Helper, Shared;`，`TEMPLATE Helper/Shared`（导出）与 `Private`（未导出）
- `extra.chalk`：`MODULE extra`，`EXPORT Shared;`，同名模板 `Shared`（`extra Int` 列）
- `app-qualified.chalk`：`IMPORT "lib.chalk" AS lib; IMPORT "extra.chalk" AS ex;` + 三个限定 `APPLY`（`lib.Helper` / `lib.Shared` / `ex.Shared`）
- `app-unqual.chalk`：只导入 `lib`，非限定 `APPLY Helper(Device)`（全图唯一导出回退）
- `app-ambig.chalk` / `app-hidden.chalk` / `app-noalias.chalk` / `app-missing.chalk`：歧义 / 未导出 / 未绑定别名 / 模块内无此模板
- `app-shadow.chalk`：app 自有 `TEMPLATE Helper` + 非限定 `APPLY Helper(MineT)`（本模块优先）
- `dup03-lib.chalk` / `dup03.chalk` / `dup04.chalk`：跨模块同名 `Dup`（`dup03` 只非限定；`dup04` 追加 `lib.Dup` 限定）
- `empty.chalkc`：空内容包

### `fixtures/t56/`（S-12）
- `macro04.chalk`：`MACRO InRange / Positive / Cheap` + `RULE Affordable`（嵌套宏）；`content.chalkc`：Unit/Store 数据（`Affordable` 命中 `[[1]]`）
- `macro-constr.chalk`：`SAVE TABLE Wallet` + `MACRO Negative / Enough` + `CONSTRAINT NoDebt` + `OPERATION Pay` 的 `REQUIRES`
- `macro-cycle.chalk`：`A ↔ B` 互递归；`macro-neg.chalk`：`NOT M(x)` 取反调用；`empty.chalkc`：空内容包

### `fixtures/t57/`（S-13）
- `gen04.chalk`：`TEMPLATE Gen($flag, $n, $ty)` 体内的 `IF`/`ELSE` + `FOR $p IN { Alpha, Beta }` 与嵌套 `IF $n >= 3`；三次 `APPLY`（true / n=5 / n=2）
- `content.chalkc`：`Alpha: (1, 10), (2, 20);`；`empty.chalkc`：空内容包
- 其余边界/错误夹具（FOR 模板、宏上限链、编译期条件等）为用例内动态构造的内存模型或临时目录夹具（不落盘）

## 说明

- **版本口径**：S-10/S-11/S-12/S-13 仅在 0.4 生效；0.1/0.2/0.3 保持旧行为（0.2/0.3 已发布冻结，不原地改）。默认语言版本仍 0.1。
- **语义边界**：
  - S-10：0.4 下生成枚举值保留源名后按 TYP-06 全局唯一，重复源值由既有 `E_SEM_DUPLICATE` 拒绝；不提供「源名 + 内部唯一后缀映射」。
  - S-11：仅隔离模板命名空间；普通声明仍全局命名空间（MOD-08 / DEC-11 不改）；限定名仅支持 `IMPORT ... AS alias` 绑定的别名且目标须导出；嵌套 `APPLY` 按书写模板所属模块解析与查别名；循环判定键 `ownerRel::name`。
  - S-12：宏模块内局部、不导出、不占顶层名；仅 `RULE` / `CONSTRAINT` / `OPERATION REQUIRES` 体内调用；不得取反；有界（体 ≤ 200、深度 ≤ 16、单声明展开目标 ≤ 2000、循环 `E_TEMPLATE_CYCLE`）。
  - S-13：编译期条件仅由字面量实参与字面量构成（不读变量/列/函数/查询/运行时）；`FOR` 项数 ≤ 64、每迭代独立卫生改名；嵌套 ≤ 16、模板体语句递归计分支 ≤ 200、生成声明 ≤ 2000。
- **0 新增协议面**：0 新错误码（104 行，全部复用 `E_TEMPLATE_*` / `E_SEM_DUPLICATE` / `E_PARSE_*`）、0 新保留字（`MACRO` / `FOR` 为上下文关键字；0.4 保留字仍为 `IF` / `ELSE` / `VIEWER`）、0 新 Host 方法（21）、信封 13 字段不变。
- **实现落点**：`src/core/lang.js`（`is04()`）；`src/core/ast.js`（`QualifiedName`、`MacroDecl`）；`src/core/parser.js`（限定模板名、`MACRO`/`FOR` 上下文关键字与 `IF`/`FOR` 模板体解析、`inMacro`）；`src/sema/modules.js`（`imp.resolvedRel`）；`src/sema/template.js`（模块级模板命名空间与解析、静态条件与编译期迭代、宏声明收集）；`src/sema/macro.js`（新增：宏展开与上限）；`src/core/loader.js`（模板展开后接宏展开）。analyzer / eval / runtime / persist / host 零改动。
