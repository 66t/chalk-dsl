# CHALK 教程：30 分钟写出一本可执行的规则书

> 面向：第一次接触 CHALK 的规则/数值策划、独立开发者、游戏设计新人（会一点表格或 SQL 更佳）。
> 语言版本：0.4（默认）。本教程用产品交互讲完整一条主流程；0.1 时期旧版教程已归档。
> 配套示例：`examples-v0.4/`（井字棋、五子棋、21 点、工坊经营、暗牌对决、扫雷、五游戏）。

---

## 0. 你会走完的一条路

1. 打开工作台 → 从模板新建一份规则书（或打开内置示例）。
2. 看规则书的四区：内容、状态、规则、动作。
3. 改一条规则，出错时看到行内诊断。
4. 试一步动作：先预演（能不能做、为什么），再执行，看局面变了什么。
5. 在历史里退回到上一步，再重来。

全程不需要终端命令、不需要手输文件路径。

---

## 1. 打开工作台

在仓库根目录执行：

```bash
node workbench/server.js
```

浏览器打开终端打印的地址（默认 `http://127.0.0.1:8787/`）。首页就是「规则工程」：

- **最近**：你最近打开过的规则书。
- **我的规则书**：放在 `projects/` 下的自建规则书。
- **内置示例**：`examples-v0.4/` 下的示例，如「井字棋」「五子棋」「扫雷」。
- **新建**：填一个名字（1–32 个中文/字母/数字/下划线/连字符），点「新建」。

先在「新建」里填 `我的规则` 并创建，或者点击示例「井字棋」直接看别人怎么写。下面以新建的模板为例。

---

## 2. 四区之一：内容与状态

新建后默认进入「内容」区。模板里有两张表：

```chalk
TABLE Config {
  id Int PRIMARY KEY
  limit Int
}

SAVE TABLE Counter {
  id Int PRIMARY KEY
  n Int
}
```

- `TABLE` 是**内容**：规则书附页里的数值表（这里是「上限 limit = 3」）。
- `SAVE TABLE` 是**状态**：这一局走到哪儿了（这里是「计数 n 从 0 开始」）。

点左侧「状态」区，能看到 `Counter` 表当前只有 1 行：`n = 0`。之后每执行一个动作，这里会跟着变。

对应的内容包写在 `content.chalkc` 里：

```chalk
CONTENT PACK "我的规则" VERSION 1;

Config: (1, 3);
Counter: (1, 0);
```

列顺序就是表里声明的顺序：`Config` 是 `(id, limit)`，`Counter` 是 `(id, n)`。

---

## 3. 四区之二：规则

点左侧「规则」区。模板里有两条规则：

```chalk
RULE WithinLimit(id) {
  Counter(id, n)
  Config(id, limit)
  n < limit
}

RULE ReachedLimit(id) {
  Counter(id, n)
  Config(id, limit)
  n >= limit
}
```

它们的意思是：

- `WithinLimit(id)` 成立，当且仅当存在同一 `id` 的计数行与配置行，并且 `n < limit`。
- `ReachedLimit(id)` 成立，当且仅当 `n >= limit`。

规则卡上会列出参数、依赖与它的源码行；点「源码第 N 行」会跳到源码区对应位置。规则只判断「成立/不成立」，不执行任何流程。

---

## 4. 四区之三：动作

点左侧「动作」区。左边是动作清单（模板里是 `bump`），右边是试跑台。动作由操作声明：

```chalk
OPERATION Bump(id: Int) {
  REQUIRES {
    WithinLimit(id)
    Counter(id, n)
  }
  WHERE {
    next_n = n + 1
  }
  EFFECTS {
    set Counter(id) { n = next_n }
  }
}

COMMAND bump(id: Int) -> Bump(id)
```

读法：

- `REQUIRES` 是**前置条件**：只有 `WithinLimit(id)` 成立、且能绑定到这一行的 `n`，动作才可做。
- `WHERE` 是**计算条件**：算出 `next_n = n + 1`。
- `EFFECTS` 是**效果**：把 `Counter(id)` 的 `n` 改成 `next_n`。

---

## 5. 试一步：预演、执行、看变化

在动作区选中 `bump`，在试跑台把 `id` 填 `1`：

1. 点**预演**。现在 `n = 0 < limit = 3`，显示「可以做」，执行按钮可用。
2. 点**执行** → 在确认框里核对动作、参数与步数 → 确认。
3. 右侧出现「第 1 步的变化」：`Counter 键 1：n：0 → 1`。
4. 切到「状态」区：`Counter` 的 `n` 已经是 `1`。左侧历史多了一条「第 1 步 · bump(id = 1)」。

连续执行到第 3 次之后（`n = 3`），再预演一次：`n < limit` 不再成立，试跑台显示「不能做」，并指出未满足的条件 `WithinLimit(id)`。这就是「裁判」：能做就做，不能做就说清依据。

---

## 6. 复盘：历史、退回、重放

左侧历史每条对应一步，点任意一条：

- **退回到这里**：把局面载回那一步，它之后的步与快照会被删掉（需要确认）。例如点「第 1 步」退回，`n` 回到 `1`。
- **重放校验**：从开局重放到这一步，与当时的局面逐项比对，确认确定性没有破坏。

历史快照自动保存在工作区的 `.chalk-workbench/history/` 下（已加入 `.gitignore`），不需要手动存文件。

---

## 7. 改规则：边改边查错

切到「源码」区，可以修改 `system.chalk`。试着把规则里的 `n < limit` 改成 `n < MissingName` 然后看：

- 行号槽在出错行旁标红；
- 下方诊断列表给出「第 N 行 第 M 列」与原因；
- 包含该规则的卡片标红。

改回去，状态变成「校验通过」；点**保存规则书**并确认，规则书重新装载，对局回到初始局面，新的规则开始生效。

---

## 8. 改完之后

- 想重来：在首页「新建」另一份规则书，或打开内置示例对照写法。
- 想批量/脚本化验证：用命令行（见下）；同一份规则书经 `cli open` / `run` 的结果与界面一致。
- 想把规则交出去：`.chalk` + `.chalkc` 就是权威制品，可以直接给同事、给 AI、给程序（经 Host API / MCP）。

---

## 9. 命令行速览（同一份规则书）

```bash
node src/cli.js projects                       # 看规则工程
node src/cli.js open 我的规则                   # 校验并看摘要
node src/cli.js run 我的规则 --command bump --args '{"id":1}'            # 预演
node src/cli.js run 我的规则 --command bump --args '{"id":1}' --execute  # 执行（需要确认参数时可加 --json 取回执）
node src/cli.js check 井字棋                    # 只校验
```

工程名可写示例名（`tictactoe` / `gomoku` / …）或 `projects/<名称>`；规则书的语言版本随工程决定。完整选项见 `node src/cli.js --help`。

---

## 10. 接着读什么

- 产品文档总览：[README（文档地图）](README.md) 与 [01-PRODUCT-VISION.md](01-PRODUCT-VISION.md)。
- 交互与界面：[04-INTERACTION-DESIGN.md](04-INTERACTION-DESIGN.md)、[WORKBENCH-MANUAL.md](WORKBENCH-MANUAL.md)。
- 语言规范（0.4）：[spec/CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md)。
- 示例：[examples-v0.4/README.md](../examples-v0.4/README.md)。

---

---

## 附录：旧版教程已归档

0.1 时期的逐节教程正文随 0.1–0.3 的规范与示例一并移出仓库（见仓库外《[引擎]DRPG-外部资产》归档）。现行语法以 [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) 为准；需要 0.1 对照时查阅归档。
