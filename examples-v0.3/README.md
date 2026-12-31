# CHALK 0.3 示例：图书馆借阅与井字棋（字段块模板生成表）

本目录是 **0.3 语言版本**（`languageVersion: "0.3"`）的最小可运行示例，展示 0.3 新增的**结构化字段块实参**（S-08）：用同一个 `SAVE TABLE $t { $fields }` 模板，传两块不同的字段声明，生成 `Loan`（借阅）与 `Reserve`（预约）两张存档表；生成的表照常参与规则、视图、约束、操作、命令、查询与存档。另有 `tictactoe/`：与 0.2/0.4 井字棋样本同题的**字段块游戏样本**（`TEMPLATE GridTable($t, $fields)` 生成 `Cell` 存档表、8 条同名 `Win` 规则），用于验证字段块在游戏题材上的可用性（R6 / RM-65）。

- 需要显式选择 0.3：`--lang 0.3`（或 `CHALK_LANG=0.3`）；默认 0.1 会报 `E_PARSE_EXPECTED` 并提示加 `--lang 0.3`。
- 0.3 ⊇ 0.2：`IF / ELSE`、`MAX / MIN / CLAMP` 在 0.3 下同样有效（本示例的 `Renew` 在 `WHERE` 用 `CLAMP`）。
- 不含任何游戏专用概念；字段块语法见 [0.3 规范 §A.2.4](../docs/spec/CHALK-SPEC-v0.3.md) 与 [0.3 发布说明 §3](../docs/RELEASE-NOTES-v0.3.md)。

## 文件

| 文件 | 内容 |
|---|---|
| `library/system.chalk` | 模板 `Ledger`、静态表 `Title`、两次 `APPLY` 生成 `Loan` / `Reserve`、规则 `DueSoon`、视图 `OpenLoan`、约束 `CopiesNonNegative`、操作 `Renew`、命令 `renew` |
| `library/content.chalkc` | 2 种书目、2 条借阅、1 条预约的初始内容 |
| `tictactoe/system.chalk` | 模板 `GridTable($t, $fields)`（0.3 字段块形参）、静态表 `Board`、`APPLY` 生成 `Cell` 存档表、`Filled` 规则、8 条同名 `Win` 规则、操作 `Place`、命令 `place` |
| `tictactoe/content.chalkc` | `Board: (3, 3)` 与初始 5 个棋格（`X` 占第一行，`O` 占 `(0,1)`/`(1,1)`） |

## 快速开始（在仓库根执行）

```bash
# 1. 校验（--lang 0.3 必须显式给出；--root 默认是当前目录）
node src/cli.js validate --lang 0.3 \
  --system examples-v0.3/library/system.chalk \
  --content examples-v0.3/library/content.chalkc

# 2. 看对象：两次 APPLY 生成了两张存档表
node src/cli.js objects --lang 0.3 \
  --system examples-v0.3/library/system.chalk \
  --content examples-v0.3/library/content.chalkc

# 3. 查询视图与规则
node src/cli.js query --lang 0.3 \
  --system examples-v0.3/library/system.chalk \
  --content examples-v0.3/library/content.chalkc \
  --query "SELECT * FROM OpenLoan ORDER BY id ASC"

# 4. 解释一条命令为什么可用/不可用（退出码 2 = 业务不可用）
node src/cli.js explain --lang 0.3 \
  --system examples-v0.3/library/system.chalk \
  --content examples-v0.3/library/content.chalkc \
  --command renew --args '{"loan":1,"extra":2}'

# 5. 演练（dry-run）再执行并落盘存档
node src/cli.js run --lang 0.3 \
  --system examples-v0.3/library/system.chalk \
  --content examples-v0.3/library/content.chalkc \
  --command renew --args '{"loan":1,"extra":2}' --dry-run

node src/cli.js run --lang 0.3 \
  --system examples-v0.3/library/system.chalk \
  --content examples-v0.3/library/content.chalkc \
  --command renew --args '{"loan":1,"extra":2}' \
  --execute --save-out library-save.json
```

执行后 `Loan[1].due` 由 `2` 变为 `4`（`CLAMP(2 + 2, 1, 30)`），revision 0 → 1；后续读回与检查（均带 `--lang 0.3`）：`query --save-in library-save.json`、`save inspect --save library-save.json`、`save verify --save library-save.json`、`load --save library-save.json`、`replay --save library-save.json`。

## 井字棋样本（0.3 字段块游戏样本）

```bash
# 校验（字段块模板生成 Cell 存档表；8 条同名 Win 规则并集）
node src/cli.js validate --lang 0.3 \
  --system examples-v0.3/tictactoe/system.chalk \
  --content examples-v0.3/tictactoe/content.chalkc

# X 已占满第一行 → Win 返回 [["X"]]
node src/cli.js query --lang 0.3 \
  --system examples-v0.3/tictactoe/system.chalk \
  --content examples-v0.3/tictactoe/content.chalkc \
  --query "SELECT * FROM Win"

# 落子 (2,1) "O" → 提交 diff：Cell +[[2,1,"O"]]
node src/cli.js run --lang 0.3 \
  --system examples-v0.3/tictactoe/system.chalk \
  --content examples-v0.3/tictactoe/content.chalkc \
  --command place --args '{"x":2,"y":1,"m":"O"}' --execute --json
```

- 同一写法在 0.2 下会因模板体字段块形参 `$fields` 报 `E_PARSE_EXPECTED`（需要语言版本 0.3）。
- 0.4 版同题样本（`OR` 规则 + `MACRO`）见 [`examples-v0.4/tictactoe/`](../examples-v0.4/tictactoe/system.chalk)；0.4 总览见 [`examples-v0.4/README.md`](../examples-v0.4/README.md)。

## 与 0.2 示例的关系

- 0.1 冻结基线保留在 [`examples/`](../examples/README.md)；0.2 迁移示例在 [`examples-v0.2/`](../examples-v0.2/README.md)。
- 0.3 不重做前两套示例的题材：本目录只演示 0.3 新增的字段块能力；0.2 示例在 `--lang 0.3` 下同样可直接校验（0.3 ⊇ 0.2）。
