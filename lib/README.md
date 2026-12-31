# CHALK L2 标准库（`lib/`，R6 / RM-62）

> 状态：**L2 起步**（2026-12-31）。本目录是仓库内的**通用构件源码库**：只含 `.chalk` 模块与文档，不是引擎的一部分，不被默认装载，不改变任何语言版本语义。
> 对应路线图 [RM-62](../docs/0.2/10-ROADMAP.md)（标准库 L2 起步与推广）；规范基线 [CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md)。

## 1. 约定

- **按主题一文件**：`lib/<topic>.chalk`，每个文件是一个 0.4 模块（`MODULE <topic>` + `EXPORT` + `TEMPLATE`）；模板名在同模块内唯一，跨模块可用限定名区分。
- **显式 `IMPORT`**：使用方写 `IMPORT "…/lib/<topic>.chalk" AS <alias>;`（路径相对当前文件；不得越出装载根）。库**不会**被自动装载或隐式注入。
- **限定 `APPLY`（0.4 S-11）**：`APPLY <alias>.<Tpl>(…);`；同一模块内多次 `APPLY` 生成同名规则时按基线语义并集（如多个方向的邻接规则）。
- **vendored**：库文件可整体复制进项目目录并随项目分发（路径按项目实际位置调整）；模块名/模板名保持约定，不依赖仓库内固定路径。
- **字段块参数（0.3 S-08）**：涉及业务列的模板用字段块形参（如 `$fields`）让调用方注入列与键，库只固定通用骨架（坐标/阶段/资源三列）。
- **0 新关键字 / 0 新错误码 / 0 新 Host 方法**：库只写既有 0.4 语法（`MODULE/EXPORT/IMPORT AS`、`TEMPLATE/APPLY`、字段块、规则/操作/命令模板），不向核心添加语言原语。
- **版本**：库按 0.4 语法书写；0.1–0.3 选择 `--lang` 时无法使用限定 `APPLY`（这是 0.4 才有的 版本门控语法）。模板语义本身沿用各版本既有规则。

## 2. 主题模块

| 文件 | 主题 | 导出模板 | 生成物 |
|---|---|---|---|
| [geo.chalk](geo.chalk) | 走法/形状偏移、历史日志 | `MoveTemplate($step, $rule)`、`LogTemplate($log, $fields)` | 静态偏移表 + 判定规则；存档日志表（`seq` 主键 + 字段块） |
| [grid.chalk](grid.chalk) | 网格/坐标、邻接 | `CellTemplate($cell, $fields)`、`AdjacentTemplate($near, $occupied, $dx, $dy)` | 坐标存档表（`(x,y)` 复合键 + 字段块）；按偏移的邻接规则（多次 APPLY 即多方向并集） |
| [stage.chalk](stage.chalk) | 阶段机状态表 | `StageTable($state, $fields)` | 存档表（`id` 主键、`phase`、`round` + 字段块）；推进/切换由显式命令表达（无自动推进） |
| [resources.chalk](resources.chalk) | 资源结算 | `ResourceTable($res)`、`ResourceRule($res, $rule)`、`SettleTemplate($res, $op, $cmd)` | 资源存档表 `(owner, kind, amount)`；读取规则；带非负守卫的结算操作与命令（`amount + delta >= 0`，`WHERE next = amount + delta`） |

各模块文件头给出参数含义与最小用法；`tests-v0.4/fixtures/t59/` 有可跑的完整调用样例（覆盖四个模块的 validate / query / execute）。

## 3. 最小示例

```chalk
MODULE app
IMPORT "../../lib/grid.chalk" AS grid;

ENUM CellState { Hidden, Opened };

APPLY grid.CellTemplate(Cell, { state CellState, mine Bool });
APPLY grid.AdjacentTemplate(Near, Occupied, 1, 0);
APPLY grid.AdjacentTemplate(Near, Occupied, 0, 1);

RULE Occupied(x, y) { Cell(x, y, _, _) };
```

资源结算：

```chalk
IMPORT "../../lib/resources.chalk" AS res;
APPLY res.ResourceTable(Wallet);
APPLY res.ResourceRule(Wallet, WalletRule);
APPLY res.SettleTemplate(Wallet, Pay, pay);
# 命令 pay(owner, kind, delta)：不足时报 UNAVAILABLE；成功时 set Wallet(owner,kind).amount = amount + delta
```

## 4. 验证

- `node tests-v0.4/run.js`（T-59 覆盖 4 个库模块：限定 APPLY 生成、字段块注入、规则并集、结算命令的可用/不可用/写回；并断言库文件不引入新关键字/错误码）。
- 库的使用样例同时被 `examples-v0.4/` 的游戏样本引用（见 `examples-v0.4/README.md`）。
