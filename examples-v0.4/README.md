# CHALK 0.4 示例：扫雷（第六游戏样本）与井字棋（0.4 迁移）

本目录是 **0.4 语言版本**（`languageVersion: "0.4"`）的可运行示例。**默认语言版本自 2027-01-01 起为 0.4**（[ADR-0029](../../docs/adr/0029-product-delivery-decisions.md) / [VERSIONING §14](../../docs/VERSIONING.md)），直接运行即按 0.4 解析；显式 `--lang 0.4`（或 `CHALK_LANG=0.4`）亦可，`--lang 0.1`/`0.2`/`0.3` 会按版本门控报错（提示需要更高版本）。示例用于 R6 / RM-65 的**新游戏接入回归**与 G3 五游戏 0.4 复核：验证 0.4 新语法（S-14 规则体析取 `OR`）与元编程（S-11 限定模板名、S-12 `MACRO`、S-08/0.3 字段块、S-10 枚举源名）不绑定既有样例，并复用 L2 标准库 [`lib/`](../lib/README.md)（S-16）；`five-games/` 把 05 号报告的 0.1 五游戏核心直写臂迁入 0.4 下复核。

## 样本

| 样本 | 文件 | 演示点 |
|---|---|---|
| **扫雷（第六游戏样本）** | `minesweeper/system.chalk`、`minesweeper/content.chalkc` | `MODULE minesweeper`；`IMPORT "../../lib/grid.chalk" AS grid;` 与 `IMPORT "../../lib/geo.chalk" AS geo;`；`APPLY grid.CellTemplate(Cell, { state CellState, mine Bool })`（字段块注入）；四方向 `APPLY grid.AdjacentTemplate(Near, Occupied, ±1/0, 0/±1)` 生成同名规则并集；`APPLY geo.LogTemplate(Log, { x Int, y Int, action String })`；`MACRO InBoard($x, $y)` 复用棋盘边界守卫；枚举源名 `@Hidden` / `@Opened` / `@Flagged` / `@Playing` / `@Won` / `@Lost`；5 个命令 `open` / `open_mine` / `flag` / `unflag` / `claim_win`；`NOT EXISTS(SELECT …)` 胜利判定 |
| **井字棋（0.4 迁移）** | `tictactoe/system.chalk`、`tictactoe/content.chalkc` | `RULE Win(m)` 单条规则用 8 个 `OR` 备选写出 8 条获胜线（3 行 + 3 列 + 2 对角，装载期 DNF 脱糖为同名规则并集）；`MACRO Free($x, $y)` 复用棋盘范围 + 未占位守卫；`place` 落子 |
| **井字棋（0.3 字段块样本）** | [`../examples-v0.3/tictactoe/`](../examples-v0.3/tictactoe/system.chalk) | 同题 0.3 写法：`TEMPLATE GridTable($t, $fields)` 生成 `Cell` 存档表 + 8 条同名 `Win` 规则（见 [examples-v0.3/README.md](../examples-v0.3/README.md)） |
| **五类游戏 0.4 复核（G3）** | `five-games/{tetris,xiangqi,chess,doudizhu,zhajinhua}/system.chalk`、`content.chalkc` | 05 号报告 0.1 核心直写臂（A 臂：数据模型/初始状态/关键规则/合法行动/条件/状态转移/结束判定/失败分支 8 项齐备）迁入 0.4；0.4 为 0.1 超集，`--lang 0.4` 下 validate/query/prove/run 全过（`tests-v0.4` T-62 机器断言）；零改解释器、零游戏专用关键字 |

## 快速开始（在仓库根执行）

```bash
# 1) 扫雷校验（0.4）：static 1 / save 3（Meta/Cell/Log）/ rules 9 / operations 5 / commands 5 / enums 2
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc

# 2) 扫雷查询：未翻开的安全格（22 格）、四方向邻接（80 元组）、雷位（3 格）
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc \
  --query "SELECT * FROM SafeHidden ORDER BY x, y"

# 3) 扫雷命令：翻开安全格 (0,1)、给雷格 (4,4) 插旗、踩雷 (2,2)
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc \
  --command open --args '{"x":0,"y":1}' --execute --json
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/minesweeper/system.chalk \
  --content examples-v0.4/minesweeper/content.chalkc \
  --command open_mine --args '{"x":2,"y":2}' --execute --json

# 4) 井字棋（0.4）：校验、查询获胜线（X 已占第一行 → [["X"]]）、落子 (2,1) "O"
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc
node src/cli.js query --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc \
  --query "SELECT * FROM Win"
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc \
  --command place --args '{"x":2,"y":1,"m":"O"}' --execute --json

# 5) CLI prove 文本证明树（RM-64；同参数加 --json 仍为 13 字段信封）
node src/cli.js prove --lang 0.4 \
  --system examples-v0.4/tictactoe/system.chalk \
  --content examples-v0.4/tictactoe/content.chalkc \
  --relation Win --tuple '["X"]'

# 6) 0.3 字段块样本（对照）
node src/cli.js validate --lang 0.3 \
  --system examples-v0.3/tictactoe/system.chalk \
  --content examples-v0.3/tictactoe/content.chalkc
```

## 说明

- **依赖 `lib/`**：两个 0.4 样本通过相对路径 `../../lib/grid.chalk` / `../../lib/geo.chalk` 导入仓库根的标准库模板，**不自动装载**；按 vendored 约定可将 `lib/<topic>.chalk` 复制进项目后改导入路径。库约定与四主题见 [lib/README.md](../lib/README.md)。
- **版本门控**：扫雷与 0.4 井字棋在 0.3 / 0.1 下分别因限定模板名（需要 0.4）与顶层 `MACRO`（`E_PARSE_UNEXPECTED`）被拒；0.3 井字棋在 0.2 下因字段块形参 `$fields`（需要 0.3）被拒。
- **验证**：`node tests-v0.4/run.js` 的 T-60-02（minesweeper）、T-60-03（tictactoe 0.4）、T-60-04（tictactoe 0.3）与 T-62-01…05（五类游戏 0.4 示例）对上述流程做机器断言；规范条款见 [CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md) 卷 A（A.12 `MACRO`、A.14 `OR`、A.16 标准库）。
- **五游戏示例快速运行**（在仓库根执行）：

```bash
# 例：俄罗斯方块 validate + 落块命令（其余四游戏同目录形态：tetris / xiangqi / chess / doudizhu / zhajinhua）
node src/cli.js validate --lang 0.4 \
  --system examples-v0.4/five-games/tetris/system.chalk \
  --content examples-v0.4/five-games/tetris/content.chalkc
node src/cli.js run --lang 0.4 \
  --system examples-v0.4/five-games/tetris/system.chalk \
  --content examples-v0.4/five-games/tetris/content.chalkc \
  --command drop_cmd --args '{"id":1}' --execute --json
```
