# CHALK 0.3 示例：图书馆借阅（字段块模板生成表）

本目录是 **0.3 语言版本**（`languageVersion: "0.3"`）的最小可运行示例，展示 0.3 新增的**结构化字段块实参**（S-08）：用同一个 `SAVE TABLE $t { $fields }` 模板，传两块不同的字段声明，生成 `Loan`（借阅）与 `Reserve`（预约）两张存档表；生成的表照常参与规则、视图、约束、操作、命令、查询与存档。

- 需要显式选择 0.3：`--lang 0.3`（或 `CHALK_LANG=0.3`）；默认 0.1 会报 `E_PARSE_EXPECTED` 并提示加 `--lang 0.3`。
- 0.3 ⊇ 0.2：`IF / ELSE`、`MAX / MIN / CLAMP` 在 0.3 下同样有效（本示例的 `Renew` 在 `WHERE` 用 `CLAMP`）。
- 不含任何游戏专用概念；字段块语法见 [0.3 规范 §A.2.4](../docs/spec/CHALK-SPEC-v0.3.md) 与 [0.3 发布说明 §3](../docs/RELEASE-NOTES-v0.3.md)。

## 文件

| 文件 | 内容 |
|---|---|
| `library/system.chalk` | 模板 `Ledger`、静态表 `Title`、两次 `APPLY` 生成 `Loan` / `Reserve`、规则 `DueSoon`、视图 `OpenLoan`、约束 `CopiesNonNegative`、操作 `Renew`、命令 `renew` |
| `library/content.chalkc` | 2 种书目、2 条借阅、1 条预约的初始内容 |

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

## 与 0.2 示例的关系

- 0.1 冻结基线保留在 [`examples/`](../examples/README.md)；0.2 迁移示例在 [`examples-v0.2/`](../examples-v0.2/README.md)。
- 0.3 不重做前两套示例的题材：本目录只演示 0.3 新增的字段块能力；0.2 示例在 `--lang 0.3` 下同样可直接校验（0.3 ⊇ 0.2）。
