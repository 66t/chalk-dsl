# PR-04 探针结果（标准库交付机制 · 7 条）

> 方案：[04-LAYERING-PLAN.md](../../04-LAYERING-PLAN.md) §4.3（预注册表）、§5 U3/U5；报告：[04-LAYERING.md](../../04-LAYERING.md) §5（U3 依赖规则）、§7（U5 承载设计）。
> 执行：2026-12-30｜命令：`node scripts/audit/04-probe.js`｜结果：**`PR-04 probes: 7; match=7; mismatch=0`**（原始信封见 `out/<id>.json`，汇总见 `out/PR-04-results.{json,txt}`）。
> 全部探针只用 0.1 现行语法，未伪造任何 0.2 关键字。

## 1. 总表（预期 → 实测）

| 编号 | 探针 | 预注册预期 | 实测 | 关键输出 / 错误码（E1） | 判定 |
|---|---|---|---|---|---|
| **PR-04-01** | `P01-lib-module`：库模块 `lib/geo.chalk` 导出 `MoveTemplate`（生成静态表 + 规则）与 `LogTemplate`（生成存档表）；入口 `IMPORT` 后 `APPLY`，再 `query Step`、`prove CanMove` 真/假、`run mv` 执行 | `valid`；query 8 行；prove true/false；run 提交，diff 含 `MoveLog`（新增一行）与 `Piece`（x,y 4,4→6,5） | `valid`；`tables static 2 / save 2、rules 2、operations 1、commands 1、strata 1`；`query Step` 8 行（首行 `["N",-2,-1]`）；`prove CanMove [1,6,5]` true、`[1,5,5]` false；`run mv {id:1,nx:6,ny:5}` → `committed`，`revision 0→1`，diff：`MoveLog` 新增 `[1,0,6,5]`、`Piece` key `[1]` 由 `[1,"N",4,4]` → `[1,"N",6,5]`（changes x 4→6、y 4→5） | MATCH |
| **PR-04-02** | `P02-outside-root`：`--root` 设为 `P02-outside-root/workspace`，入口 `IMPORT "../lib/outside.chalk"` | `error`（`E_MODULE_IMPORT`，MOD-02 越界） | `error`：`E_MODULE_IMPORT`「IMPORT 路径越出装载根: ../lib/outside.chalk」（`main.chalk` 3:1，phase load） | MATCH |
| **PR-04-03** | `P03-name-collision`：入口先手写 `SAVE TABLE MoveLog`，再 `APPLY LogTemplate(MoveLog)` | `error`（`E_SEM_DUPLICATE`） | `error`：`E_SEM_DUPLICATE`「模板 LogTemplate 展开产物: 表名重复: MoveLog」（`main.chalk` 11:1，phase load） | MATCH |
| **PR-04-04** | `P04-alias`：`IMPORT "lib/geo.chalk" AS geo` 后用未限定名 `APPLY MoveTemplate(Step, StepRow)` | `valid` | `valid`（`tables static 2 / save 0、rules 1`）——别名不改变可见性 | MATCH |
| **PR-04-05** | `P05-qualified`：`APPLY geo.MoveTemplate(Step, StepRow)`（别名限定名） | `error`（解析期 `E_PARSE_EXPECTED`） | `error`：`E_PARSE_EXPECTED`「期望 '('，实际 '.'」（`main.chalk` 7:10，phase load） | MATCH |
| **PR-04-06** | `P06-content-pack`：`IMPORT "lib/pack.chalkc"` | `error`（`E_MODULE_IMPORT`，PKG-05） | `error`：`E_MODULE_IMPORT`「不能导入/装载内容包作为模块: …/lib/pack.chalkc」（`main.chalk` 3:1，phase load） | MATCH |
| **PR-04-07** | `P07-no-prelude`：入口不 `IMPORT` 库、直接 `APPLY MoveTemplate(...)` | `error`（`E_TEMPLATE_UNDEFINED`） | `error`：`E_TEMPLATE_UNDEFINED`「未找到模板: MoveTemplate」（`main.chalk` 6:1，phase load） | MATCH |

**7/7 与预注册一致；无预期被推翻的项。**

## 2. 每条探针支撑的结论

| 探针 | 支撑（报告编号） | 说明 |
|---|---|---|
| PR-04-01 | RES-04-01（L2 可行性）、RES-04-04（L2 成立条件之一）、RES-04-10（I1–I5）、RES-04-11（载体） | 库模块只含 0.1 语法（`MODULE/EXPORT/TEMPLATE/APPLY` + 声明），经 `IMPORT` 后游戏层 `APPLY`；产物被 `query`（I2）、规则（I1：`CanMove` 引用生成的 `Step`）、操作/命令（I3：`add MoveLog`、`set Piece`）、CLI/宿主入口（I4：`prove`/`run --execute`）、分层统计（I5：`strata 1`）直接识别；0 新关键字、0 解释器改动 |
| PR-04-02 | RES-04-12（D-04-07 装载根） | 装载根（工作区）之外的文件不能被 `IMPORT`（与 MOD-02 一致）；**没有"全局库路径"**——标准库必须随工程放在工作区内 |
| PR-04-03 | RES-04-12（D-04-06 命名） | 单一全局命名空间：库模板展开产物与手写表同名 → `E_SEM_DUPLICATE`（出错在展开点）；库须用前缀约定降低冲突 |
| PR-04-04 | RES-04-12（D-04-06 命名） | `IMPORT ... AS` 被解析接受但不产生命名空间：未限定名仍可直接 `APPLY`（`modules.js` 不读 `alias`，E2 旁证） |
| PR-04-05 | RES-04-12（D-04-06 命名） | `APPLY` 只接受模板名标识符（`parseApplyDecl`），**不能用限定名** `geo.MoveTemplate` → 库模板名必须全局可读，冲突靠前缀而非命名空间 |
| PR-04-06 | RES-04-12（D-04-08 库形态） | 库必须是系统文件（`.chalk`）；内容包不可作模块（PKG-05） |
| PR-04-07 | RES-04-12（D-04-08 装载）、RES-04-16（无预加载） | 0.1 无隐式预加载：不 `IMPORT` 即用库模板名 → `E_TEMPLATE_UNDEFINED`；标准库的引入必须显式写 `IMPORT` 一行 |

## 3. 口径修正留痕（不改判据）

- **PR-04-03 第一版设想不可行**：最初打算用"库模板生成的规则与手写 `RULE` 同名"来验证命名冲突，但 0.1 的**同名 `RULE` 是合法的并集声明**（CAP-07 / `U4-25-or-split` 已证并集用法），不会报错。故改用**表名冲突**（手写 `SAVE TABLE MoveLog` 与库模板生成的表同名）验证——仍属"库产物与手写声明同名"的同一命题，判据（`error`，`E_SEM_DUPLICATE`）未改。
- **探针文件改动留痕**：`P01/main.chalk` 初稿含一条引用 `MoveLog` 的 `Placed` 规则（列类型与 `MoveLog.kind Int` 冲突，且在 `run` 之前 `prove` 看不到执行后的状态）→ 删除该规则，`MoveLog` 的识别改由操作内 `add MoveLog(...)`（I3）与 `run` 的 diff 证明；`P01` 仍为 `valid`，结论不变。
