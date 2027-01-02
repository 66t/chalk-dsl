# CHALK 教程：30 分钟写出一本可执行的规则书

> 面向：第一次接触 CHALK 的规则/数值策划、独立开发者、游戏设计新人（会一点表格或 SQL 更佳）。
> 语言版本：0.4（默认）。旧版 0.1 逐节教程保留在本文
> [附录](#附录旧版chalk-语言入门教程01-原文参考) 供对照，本教程用产品交互讲完整一条主流程。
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

## 附录：旧版《CHALK 语言入门教程》（0.1 原文参考）

> 以下为历史教程原文（0.1 冻结口径），保留用于对照与查语法细节；0.2 / 0.3 / 0.4 的增量以「版本注记」与现行规范为准。

# CHALK 语言入门教程

> **⚠ 0.2 方向校正注记（2026-12-30；0.2 已实现，2026-12-31 更新）**
> 本教程描述的是 0.1 冻结语言，随附示例保持 0.1 可复跑行为；**本教程正文不再改写**（DEC-04）。但其中两处写法已被项目负责人 2026-12-30 的反馈（[提示词2](requirements/提示词2.txt)、[提示词3](requirements/提示词3.txt)）判定为**错误设计**，0.2 已修正并落地：
> 1. **§10/§11/§13 的 HP 负数语义**：教程教「`hp < 0` 约束兜底 → 整事务回滚」。0.2 的正确语义是边界截断 `new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`（或 `MAX(0, …)`，超额伤害截断到 0 后**提交**，不回滚）；`CONSTRAINT` 只拦截真正非法的提交状态。见 [0.2 示例 battle](../examples-v0.2/battle/system.chalk) 与手册 §4 边界函数。
> 2. **§8 的多条同名规则 + `NOT` 兜底写法**：0.2 已引入 `IF / ELSE IF / ELSE` 条件糖，普通条件分支不再拆成两条 RULE。见 [0.2 规范版本文件](spec/CHALK-SPEC-v0.2.md) 与 [13 号规范草案 §3/§4](0.2/13-SPEC-0.2-DRAFT.md)。
> 配套示例 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` 已按 0.2 迁移（`IF/ELSE` + `CLAMP`，删除 `HpNonNegative`）；教程代码片段保留 0.1 原文用于对照，0.1 冻结原文见 [`examples/battle/system.chalk`](../examples/battle/system.chalk)。**因此本教程 §11.4 / §13.3 针对 `battle/` 示例的命令需加 `--lang 0.2`**（§1–§14 的语法说明仍是 0.1 口径；0.2/0.3 增量见 §14.6）。0.3 模板示例见 [`examples-v0.3/`](../examples-v0.3/README.md)。
> 详见 [CHALK-0.2-FEEDBACK-ANALYSIS.md](CHALK-0.2-FEEDBACK-ANALYSIS.md) 与 [CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md)。

> **面向读者**：第一次接触 CHALK、会一点编程（熟悉 SQL 更佳）的读者。
> **配套示例**：本教程全部例子都来自随仓库提供的示例工程 [`plugins/rider-chalk/samples/chalk-demo`](../plugins/rider-chalk/samples/chalk-demo)，你可以边读边打开源码对照。
> **语言版本**：CHALK 0.1（开发基线）。教程主体只讲 0.1 已经冻结、能真实执行的语法；0.2 / 0.3 的增量以「版本注记」单独标注（汇总见 §14.6），0.3 字段块模板的最小闭环见 [`examples-v0.3/`](../examples-v0.3/README.md)。
> **风格说明**：本教程仿照 W3C / MDN 的入门教程组织——每节先给结论和可运行的代码，再逐行解释，最后小结，并配少量练习。

---

## 目录

1. [认识 CHALK](#1-认识-chalk)
2. [准备环境与第一个能跑起来的模型](#2-准备环境与第一个能跑起来的模型)
3. [文件分工：`.chalk` 与 `.chalkc`](#3-文件分工chalk-与-chalkc)
4. [表声明：`TABLE`（静态表）](#4-表声明table静态表)
5. [写入数据：`CONTENT PACK` 内容包](#5-写入数据content-pack-内容包)
6. [读取数据：查询](#6-读取数据查询)
7. [派生数据：`VIEW` 视图](#7-派生数据view-视图)
8. [规则：`RULE`](#8-规则rule)
9. [存档表：`SAVE TABLE`](#9-存档表save-table)
10. [不变量：`CONSTRAINT` 约束](#10-不变量constraint-约束)
11. [动作：`OPERATION` 与 `COMMAND`](#11-动作operation-与-command)
12. [规则元信息旁挂文件：`annotations.json`](#12-规则元信息旁挂文件annotationsjson)
13. [完整走查：回合制战斗案例](#13-完整走查回合制战斗案例)
14. [速查：类型、运算符、关键字](#14-速查类型运算符关键字)
15. [速查：CLI 命令](#15-速查cli-命令)
16. [练习题与参考答案](#16-练习题与参考答案)

---

## 1. 认识 CHALK

CHALK 是一门**描述「游戏规则」的声明式语言**。你不需要写「怎么一步步算」的流程，而是**声明「规则长什么样」**，由唯一的解释器把它变成确定的数据结构与计算结果。

它最贴切的类比是 **SQL**：

| | SQL | CHALK |
|---|---|---|
| 一条声明建出什么 | `CREATE TABLE` → 一张**表** | 规则声明 → 一份**规则模型**（表 / 视图 / 规则 / 操作） |
| 产物是否确定 | 语句 → 确定的表结构 | 声明 → 确定的语义；给定输入与种子，结果唯一、可重放 |
| 人需要描述什么 | 只需描述表 | 只需描述规则，不替解释器写「怎么算」 |

因此 CHALK 里你会反复见到两种元素：

- **数据**：表（`TABLE`）里的一行行记录；
- **规则**：视图（`VIEW`）、规则（`RULE`）、约束（`CONSTRAINT`）、操作（`OPERATION`）。

> **一句话记住**：SQL 让你「建表」，CHALK 让你「建规则」。

---

## 2. 准备环境与第一个能跑起来的模型

### 2.1 环境

- 需要 **Node.js 22 LTS 及以上**（零第三方依赖，无需 `npm install`）。
- 所有命令都在仓库根目录执行，用 `node src/cli.js …` 调用解释器。
- **语言版本**：默认 0.4（2027-01-01 决策 D-DEL-1）；需要 0.1 冻结基线或 0.2 / 0.3 旧语法时显式加 `--lang 0.1` / `--lang 0.2` / `--lang 0.3`（或设环境变量 `CHALK_LANG`）。下文除特别标注外的命令均按默认 0.4 运行（0.4 兼容 0.1 冻结语法）。
- **文件路径**：默认相对当前目录解析；也可用 `--root <dir>` 指定装载根（例如 `node src/cli.js validate --root examples-v0.3 --system library/system.chalk --content library/content.chalkc`）。`--root` 是相对路径解析基准，不是安全沙箱。

### 2.2 三步认识「模型」

一个 CHALK 模型由两类文件组成：

1. **`system.chalk`**——结构文件：声明表、视图、规则、操作等（「规则长什么样」）。
2. **`content.chalkc`**——内容包：给表填初始数据行（「开局是什么样」）。

先看一个最小模型（语法与后面的 samples 完全同构）：

```chalk
# hello.chalk —— 只有一张表
TABLE Hero {
    id   Int PRIMARY KEY   # 主键，唯一标识一个英雄
    name String            # 英雄名字
    atk  Int               # 基础攻击力
}
```

```chalk
# hello.chalkc —— 给它填一行数据
CONTENT PACK "hello" VERSION 1;

Hero: (1, "Knight", 100);
```

把这两个文件存好后，用一条命令**校验**模型是否合法：

```bash
node src/cli.js validate --system hello.chalk --content hello.chalkc
```

看到类似下面的输出，就说明模型合法、可以被装载：

```text
valid: true (languageVersion=0.9-r1)
tables: static=1, save=0; rules=0/0; constraints=0; operations=0; commands=0; strata=0
contentPack: hello v1
```

> `valid: true` 是本节的关键——CHALK 在你「运行」之前，会先做完整的**静态检查**。写错了列名、类型不符、缺主键等，都会在这里直接报错，而不是运行到一半才崩。

### 2.3 小结

- 一个模型 = `system.chalk`（结构）+ `content.chalkc`（数据）。
- `validate` 负责静态检查；不通过就不要继续。

**练习 2.1**：把上面 `hello.chalk` 的 `atk Int` 删掉主键 `PRIMARY KEY` 后重新 `validate`，观察会报什么错？（提示：每张表必须有且只有一个键。）

---

## 3. 文件分工：`.chalk` 与 `.chalkc`

打开配套示例工程，你会看到这样的结构：

```text
plugins/rider-chalk/samples/chalk-demo/
├── system.chalk        ← 案例一：属性修饰（结构）
├── content.chalkc      ← 案例一：属性修饰（数据）
├── annotations.json    ← 案例一的规则元信息旁挂文件（0.1/0.2/0.3 解释器均不读取；见第 12 章）
└── battle/
    ├── system.chalk    ← 案例二：回合制战斗（结构）
    └── content.chalkc  ← 案例二：回合制战斗（数据）
```

两个案例各自独立，各自有一份「结构 + 数据」。你要记住的分工是：

| 文件 | 放什么 | 能不能写业务数据 |
|---|---|---|
| `.chalk`（结构） | `TABLE` / `SAVE TABLE` / `VIEW` / `RULE` / `CONSTRAINT` / `OPERATION` / `COMMAND` 等**声明** | 否，只声明「形状」 |
| `.chalkc`（内容包） | `CONTENT PACK` 头 + 各表的**初始数据行** | 是，纯数据 |

**为什么分两份？** 同一份结构可以配不同的内容包，得到不同的开局局面（就像同一张表结构可以灌不同的数据）。内容包还带版本号，参与「存档契约」匹配——结构或数据版本变了，旧存档会被拒绝装载。

> 规范依据：`PKG-01`（`.chalkc` 是纯数据格式）、`MDL-01`/`MDL-02`（静态表 vs 存档表）。

---

## 4. 表声明：`TABLE`（静态表）

**表**是 CHALK 里最基础的声明：一份可被查询的数据。先看示例工程里的 `Hero` 表：

```chalk
TABLE Hero {
    id     Int PRIMARY KEY   # 整数，主键
    name   String            # 字符串
    atk    Int               # 整数：基础攻击力
    sealed Int               # 整数：封印标记 1=封印，0=正常
}
```

### 4.1 逐行看语法

```text
TABLE  表名  {
    列名  类型  [约束]      # 一行一列
    ...
}
```

- `TABLE` 是关键字（大小写敏感，必须大写）。
- **每一列**写成「列名 类型」。列**声明的先后顺序**就是「位置顺序」，后面填数据、写规则都按这个顺序对齐。
- 类型目前有：`Int`（整数）、`Float`（小数）、`String`（字符串）、`Bool`（布尔）、以及自定义 `ENUM`。**没有 NULL**。
- `PRIMARY KEY` 标在主键列后，表示这一列（或几列组合）唯一标识一行。

### 4.2 每张表必须有「键」

一张表可以有**两种**键的写法，二选一：

```chalk
# 写法 A：单列主键，直接标在列后面
TABLE Skill {
    id Int PRIMARY KEY
    name String
}

# 写法 B：复合键，写成表级 KEY(...)
TABLE TurnNext {
    battle_id     Int
    actor_id      Int
    next_actor_id Int
    KEY (battle_id, actor_id)   # 一场战斗内，每个行动者只有一条轮转记录
}
```

没有键会报错（`E_SEM_NO_KEY`）。这条规则保证了「一行记录能被唯一找到」，是后面 `set`/`del` 能精确定位的前提。

### 4.3 静态表是只读的

`TABLE` 声明的表，其数据只能来自内容包，**运行期不可写**。如果你在操作里试图 `set Hero {…}` 修改它，会在装载期报 `E_WRITE_STATIC`。

需要被操作修改、并写进存档的表，要用第 9 章的 `SAVE TABLE`。

### 4.4 小结

- `TABLE 名 { 列 类型 … }`，列顺序即位置顺序。
- 每表恰有一个键：`PRIMARY KEY` 或 `KEY(...)`。
- 静态表运行期只读。

**练习 4.1**：给示例工程加一张 `TABLE Weapon { id Int PRIMARY KEY, name String, atk Int }`，让它通过 `validate`。

---

## 5. 写入数据：`CONTENT PACK` 内容包

结构声明好「表长什么样」，还得有数据。内容包 `.chalkc` 就是干这个的：

```chalk
# 示例工程选择：属性修饰案例的初始数据
CONTENT PACK "pattern-attribute" VERSION 1;

# Hero 表初始行（列顺序：id, name, atk, sealed）
Hero:
    (1, "Knight", 100, 0),          # 骑士：基础攻击 100，未封印
    (2, "Sealed Knight", 100, 1);   # 封印骑士：基础攻击 100，已封印
```

### 5.1 逐行看语法

```text
CONTENT PACK "包名" VERSION <整数>;

表名:
    (第1列, 第2列, …),     # 一行一条记录
    (第1列, 第2列, …);
```

- 第一行 **`CONTENT PACK "名字" VERSION N;`** 是固定头。`名字` 由装载方约定，`VERSION` 用于存档契约匹配（改数据就要升版本）。
- 之后每个表一个块：`表名: (行), (行), …;`
- **每行里的值，严格按该表在 `.chalk` 里声明的列顺序给出**，位置错一位类型就对不上。

### 5.2 类型与字面量要匹配

- `Int` 列填整数，`String` 列填双引号字符串，`Bool` 列填 `true`/`false`。
- 若该列是 `ENUM` 类型，填 `@值`（例如 `@sword`，见第 14 章）。
- 列数不符报 `E_CONTENT_ARITY`，类型不符报 `E_CONTENT_TYPE`，键重复报 `E_CONTENT_KEY`。

### 5.3 小结

- 内容包 = `CONTENT PACK 头` + `表名: (行), …;`。
- 值按列的**位置顺序**给。
- 内容包里只能写数据，不能写规则/查询/操作（`PKG-01`）。

**练习 5.1**：给第 4 章练习里的 `Weapon` 表写两行初始数据（一把剑、一根法杖）。

---

## 6. 读取数据：查询

表和内容都齐了，就可以**查询**了。查询的语法非常接近 SQL：

```bash
node src/cli.js query \
  --system plugins/rider-chalk/samples/chalk-demo/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/content.chalkc \
  --query "SELECT id, name, atk FROM Hero ORDER BY id ASC"
```

这会返回 `Hero` 表里所有英雄的 `id, name, atk`，按 `id` 升序。

### 6.1 查询的管道

一条查询按固定顺序处理（`QRY-01`）：

```text
FROM → JOIN … ON → WHERE → GROUP BY/聚合 → HAVING → SELECT 投影 → UNION → ORDER BY → LIMIT
```

最常用的四件套：

```sql
SELECT id, name, atk      -- 选哪些列（投影）
FROM Hero                 -- 从哪张表/视图/规则关系
WHERE atk >= 100          -- 过滤条件（必须是 Bool）
ORDER BY atk DESC         -- 排序（DESC 降序 / ASC 升序）
```

### 6.2 能查的「来源」不止是表

`FROM` 后面可以是四种东西：

| 来源 | 例子 |
|---|---|
| 静态表 / 存档表 | `FROM Hero` |
| 视图（第 7 章） | `FROM FlatSum` |
| 规则关系（第 8 章） | `FROM EffectiveAtk` |
| 派生表（子查询） | `FROM (SELECT … ) AS t` |

也就是说，**规则本身也是可以像表一样被查询的**——这正是「规则即数据」的直接体现。

### 6.3 聚合

`COUNT / SUM / MIN / MAX / PRODUCT` 支持分组聚合，例如：

```sql
SELECT kind, COUNT(*) AS n
FROM AttrMod
GROUP BY kind
```

（对 `AttrMod` 按 `kind` 分组统计条数。）注意聚合函数只能出现在最外层 `SELECT` / `HAVING` / `ORDER BY`，`LIMIT` 必须与 `ORDER BY` 同时出现（`QRY-04`、`QRY-05`）。

### 6.4 小结

- 查询 ≈ SQL：`SELECT … FROM … WHERE … ORDER BY …`。
- `FROM` 可以读表、视图、规则关系。
- 用 `node src/cli.js query --query "…"` 执行。

---

## 7. 派生数据：`VIEW` 视图

视图（`VIEW`）把一个查询**保存成一张只读的派生关系**，可以像表一样被查询、被规则引用。

示例工程里，`FlatSum` 视图把每个英雄的所有「加值」汇总起来：

```chalk
# 视图 FlatSum：按英雄汇总所有 flat 加值之和
VIEW FlatSum AS
SELECT hero_id AS hero, SUM(value) AS total
FROM AttrMod
WHERE kind = "flat"
GROUP BY hero_id;
```

### 7.1 逐行解释

- `VIEW 名字 AS <查询>;` —— 视图名进入顶层命名空间，之后可以 `FROM FlatSum` 直接查。
- `SELECT hero_id AS hero, SUM(value) AS total` —— 选出「英雄 id」和「该英雄 flat 加值之和」，并用 `AS` 起别名。
- `FROM AttrMod WHERE kind = "flat"` —— 只统计 `kind` 为 `flat`（加值）的行。
- `GROUP BY hero_id` —— 按英雄分组，`SUM` 在每组内求和。

跑一下看看结果：

```bash
node src/cli.js query \
  --system plugins/rider-chalk/samples/chalk-demo/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/content.chalkc \
  --query "SELECT * FROM FlatSum ORDER BY hero ASC"
```

因为示例里英雄 1 有 `gear +20` 和 `buff +30` 两条 flat，所以结果是：

```text
hero | total
  1  |  50
```

### 7.2 视图的两条规矩

- 视图**只读**：不能对视图执行 `set`/`add`/`del`（它不是表）。
- 视图可以是**递归**的（自引用），但递归视图对写法有额外限制（顶层必须 `UNION`、不能带聚合等，见 `VW-04`）。入门阶段先掌握非递归视图即可。

### 7.3 小结

- `VIEW 名 AS SELECT …;` 把查询固化成只读关系。
- 视图能被子查询、规则、操作引用，行为等同表。
- 只读，不能写。

**练习 7.1**：写一个视图 `PctProduct`，把 `AttrMod` 中 `kind = "pct"` 的值按英雄连乘（用 `PRODUCT(value)`）。

---

## 8. 规则：`RULE`

`RULE` 是 CHALK 的核心。一条规则声明「在什么前提下，某个结论成立」。它长得像逻辑推理里的「如果…则…」。

先看最简单的规则 `HasFlat`：

```chalk
# 只要存在该英雄的 FlatSum 行，就说明它有 flat 加值
RULE HasFlat(hero) { FlatSum(hero: hero) }
```

### 8.1 逐部分看语法

```text
RULE 规则名(头变量, …) {
    目标1,
    目标2,
    …
}
```

- **规则头** `HasFlat(hero)` 声明「这个规则有几个入参」；`hero` 是头变量。
- **规则体** `{ FlatSum(hero: hero) }` 是一组**目标**（用逗号分隔，可写多行）。当所有目标都能被满足时，这条规则就「成立」。
- `FlatSum(hero: hero)` 是一个**原子**：引用 `FlatSum` 关系（第 7 章的视图），并约束它的 `hero` 列等于头变量 `hero`。

### 8.2 两种原子写法：位置绑定 vs 命名绑定

引用一个关系时，有两种写法，示例工程里两种都出现了：

**位置绑定**——按关系的**列顺序**依次给值，`_` 表示「这列我不用」：

```chalk
# Character 表列顺序是 (id, name, max_hp, max_mp, atk, def, speed)
Character(actor, _, _, _, atk, _, _)   # 只取第 1 列 actor 和第 5 列 atk，其余忽略
```

**命名绑定**——用 `列名: 变量` 只写你关心的列，没列出的列自动忽略：

```chalk
# 同样的取值，命名绑定更易读
Character(id: actor, atk: atk)
```

> 两种写法等价。**入门推荐用命名绑定**：它不再依赖「第几列」，改动表结构时更不容易错。示例工程的 `system.chalk`（属性修饰）几乎全用命名绑定。

### 8.3 结论：用「赋值」推出值

规则不只判断「是否成立」，还能**推出一个值**。示例里的 `EffectiveAtk`：

```chalk
# 分支一：有 flat 加值时，有效攻击 = 基础攻击 + flat 加值
RULE EffectiveAtk(hero, atk) {
    Hero(id: hero, atk: base),      # 取英雄的基础攻击 base
    FlatSum(hero: hero, total: flat),# 取该英雄的 flat 合计 flat
    atk = base + flat               # 结论：atk = base + flat
}
```

- 头变量 `atk` 出现在赋值 `atk = base + flat` 的左边，意思是「本规则**输出**这个值」。
- 赋值左边必须是「还没绑定的变量」，右边用到的变量必须已被前面的目标绑定（`RULE-01`）。

### 8.4 多分支：同名同元数的规则自动合并

示例里 `EffectiveAtk` 写了两条：一条处理「有 flat」，一条处理「没 flat」：

```chalk
# 分支二：没有 flat 加值时，有效攻击 = 基础攻击本身
RULE EffectiveAtk(hero, atk) {
    Hero(id: hero, atk: base),
    NOT HasFlat(hero),   # 前提：该英雄没有 flat 加值
    atk = base
}
```

**多条同名、同参数个数的规则，合并成同一个规则关系**，结果取并集（`RULE-06`）。上面两条正好按条件互斥，所以对每个英雄只会命中其中一条。

`NOT HasFlat(hero)` 是**否定目标**：`hero` 没有 flat 加值时才成立。否定的变量必须已经被别的正向目标绑定过（`RULE-02`）。

### 8.5 规则能被查询

因为「规则也是数据」，你可以把规则关系当表来查：

```bash
node src/cli.js query \
  --system plugins/rider-chalk/samples/chalk-demo/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/content.chalkc \
  --query "SELECT * FROM EffectiveAtk ORDER BY hero ASC"
```

结果（英雄 1 有 flat 50，英雄 2 无 flat）：

```text
hero | atk
  1  | 150     ← 100(基础) + 50(flat)
  2  | 100     ← 无 flat，取基础值
```

### 8.6 递归：规则的固定点

规则可以引用自己，形成递归（类似 SQL 的递归 CTE）。示例 `battle` 案例里的 `NextTurn` 就是递归：找出「当前行动者之后，下一个**还活着**的人」，如果下一位已经阵亡就继续往下找。

```chalk
# 分支一：下一位还活着，就直接轮到他
RULE NextTurn(battle, actor, next_actor, next_side) {
    TurnNext(battle: battle, actor_id: actor, next_actor_id: next_actor),
    PlayerCharacter(battle_id: battle, actor_id: next_actor, side: next_side, hp: next_hp),
    next_hp > 0
}

# 分支二：下一位已阵亡，就跳过、继续往下找
RULE NextTurn(battle, actor, next_actor, next_side) {
    TurnNext(battle: battle, actor_id: actor, next_actor_id: skipped),
    PlayerCharacter(battle_id: battle, actor_id: skipped, hp: skipped_hp),
    skipped_hp <= 0,
    NextTurn(battle, skipped, next_actor, next_side),   # ← 递归调用自己
    PlayerCharacter(battle_id: battle, actor_id: next_actor, side: next_side, hp: next_hp),
    next_hp > 0
}
```

递归规则由解释器按**最小不动点**求值（不断并入新结论直到不再变化，`RULE-05`），你无需写循环。

### 8.7 小结

- `RULE 名(头变量…) { 目标… }`：所有目标满足，规则成立。
- 引用关系有**位置绑定** `(a, _, c)` 和**命名绑定** `(列: 变量)` 两种写法。
- 赋值 `x = 表达式` 让规则「推出值」。
- 同名同元数规则自动合并；`NOT` 是否定目标；引用自己就是递归。

**练习 8.1**：写一条规则 `IsSealed(hero)`，当 `Hero.sealed = 1` 时成立。
**练习 8.2**：写一条规则 `TotalAtk(hero, atk)`，把基础攻击与 flat 加值相乘（提示：用 `FlatSum` 与乘法）。

---

## 9. 存档表：`SAVE TABLE`

第 4 章的 `TABLE` 是只读的。**需要被操作修改、并写进存档的表**，用 `SAVE TABLE`：

```chalk
# 角色状态存档表：数据会写入存档，可被操作修改
SAVE TABLE PlayerCharacter {
    battle_id Int
    actor_id  Int
    side      Int
    hp        Int
    mp        Int
    KEY (battle_id, actor_id)
}
```

### 9.1 `TABLE` 与 `SAVE TABLE` 的区别

| | `TABLE`（静态表） | `SAVE TABLE`（存档表） |
|---|---|---|
| 数据来源 | 只来自内容包 | 内容包初始行 + 操作效果 |
| 运行期能否写 | 不能（`E_WRITE_STATIC`） | 能（`add`/`del`/`set`） |
| 是否进存档 | 否 | 是 |

在查询里，两者**用法完全一样**（都能 `SELECT … FROM …`），差别只在「能不能被操作改、进不进存档」。

### 9.2 小结

- 数据要「可变 + 入存档」就用 `SAVE TABLE`。
- 只读的配置/模板数据用 `TABLE`。

---

## 10. 不变量：`CONSTRAINT` 约束

约束声明「绝不能发生的坏事」。如果任何时刻某条约束被满足（意思是「坏事发生了」），系统就认为违规：

```chalk
# 任何角色血量不得为负（底线不变量）
CONSTRAINT HpNonNegative {
    PlayerCharacter(_, _, _, hp, _),   # 存在某角色，取它的血量 hp
    hp < 0                             # 且 hp < 0 —— 这就是「坏事」
}
```

> **0.2 版本注记（§10 示例）**：`HpNonNegative` 是 0.1 教学示例，用来演示「约束 = 违规则回滚」。0.2 起 HP 下限不再交给约束：HP 溢出是正常业务边界，用 `new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`（或 `MAX(0, …)`）截断后提交；`CONSTRAINT` 只用于真不变量（如 `ManaNonNegative`、内容包 `reward_qty = -1`）。0.2 对照见 [`examples-v0.2/battle/system.chalk`](../examples-v0.2/battle/system.chalk) 与 [13 号规范草案 §4](0.2/13-SPEC-0.2-DRAFT.md)。

### 10.1 语义要点

- **约束体的语义是「存在这样一组值，使得所有目标成立 → 即违规」**（`CON-01`）。所以上面写的是「存在一个 `hp < 0` 的角色」→ 违规。
- 约束会在三个时机检查：**内容装载时**（`E_CONTENT_INVARIANT`）、**存档载入时**（`E_SAVE_INVARIANT`）、**每次操作提交前**（`E_INVARIANT`，违反则整个事务回滚）。
- 约束里不能写随机、不能写聚合、不能写写效果（`CON-03`）。

### 10.2 为什么要有它

约束是「兜底的安全网」。比如战斗扣血时，如果计算有 bug 导致血量变负，约束会在提交前拦下并回滚，保证状态永远合法。

> **0.2 版本注记（§10.2）**：0.2 三分模型把「计算 / 截断 / 不变量」分开写——边界（扣血到 0）由 `CLAMP`/`MAX`/`MIN` 在 `WHERE` 里截断，命中即提交；约束只留作真不变量（数据被非法写入才触发回滚）。本例的「兜底安全网」在 0.2 下对应的是真不变量，不是 HP 扣减。

### 10.3 小结

- `CONSTRAINT 名 { 目标… }`：目标全部成立 = 违规。
- 装载、载档、每次操作提交前都会检查。
- 违反则拒绝/回滚，绝不放行。

**练习 10.1**：写一个约束 `AtkNonNegative`，禁止示例工程 `Hero` 表的 `atk` 列小于 0。

---

## 11. 动作：`OPERATION` 与 `COMMAND`

前面都是「描述状态」。要让游戏**动起来**，用操作（`OPERATION`）——它是一次**事务**：检查前置条件、计算中间量、写回状态。

看战斗案例的 `UseSkill`：

```chalk
OPERATION UseSkill(battle: Int, actor: Int, target: Int, skill: Int) {
    REQUIRES {                                       # ① 前置条件：全部满足才能执行
        CanUseSkill(battle, actor, target, skill)
        BattleState(battle, turn, _, _, _)
        PlayerCharacter(battle, actor, _, _, actor_mp)
        PlayerCharacter(battle, target, _, target_hp, _)
        Skill(skill, _, mp_cost, _, _)
        Damage(actor, target, skill, damage)
        NextTurn(battle, actor, next_actor, next_side)
    }
    WHERE {                                          # ② 计算中间量
        new_mp = actor_mp - mp_cost
        new_hp = target_hp - damage
    }
    EFFECTS {                                        # ③ 写回存档表（按书写顺序应用）
        set PlayerCharacter(battle, actor) { mp = new_mp }
        set PlayerCharacter(battle, target) { hp = new_hp }
        set BattleState(battle) {
            turn = turn + 1,
            active_actor = next_actor,
            active_side = next_side
        }
    }
}
```

### 11.1 三个块的分工（务必记牢）

| 块 | 作用 | 失败会怎样 |
|---|---|---|
| **`REQUIRES`** | 前置条件，必须**全部成立** | 任一不满足 → 返回 `unavailable`（不可用），状态**零变化** |
| **`WHERE`** | 计算中间变量（可含随机 `RANDOM`） | 只在 `REQUIRES` 通过后才执行 |
| **`EFFECTS`** | 用 `add`/`del`/`set` 写回存档表 | 写回后重推导、再查全部约束，违反则整体回滚 |

事务是**原子的**：要么全部生效（revision +1），要么全部回滚（`OP-01`、`OP-11`）。

### 11.2 三种写效果

```chalk
add 表(全列值…)                 # 插入一行
del 表(键列值…)                 # 删除一行
set 表(键列值…) { 列 = 表达式, … }  # 更新一行的若干列
```

- `set` **不能改键列**（`OP-08`）；要改键就 `del` 再 `add`。
- 每个效果按「表 + 键」定位唯一一行。

### 11.3 `COMMAND`：对外的动词

`OPERATION` 是内部事务，玩家/外部真正调用的是 `COMMAND`。命令**只做参数映射，没有自己的执行体**：

```chalk
COMMAND use_skill(battle: Int, actor: Int, target: Int, skill: Int)
    -> UseSkill(battle, actor, target, skill)
```

外部用 `use_skill` 这个名字发起请求，参数原样转交给 `UseSkill` 操作。

### 11.4 跑一次（先「演练」，再「执行」）

`dry-run` 只检查 `REQUIRES`，不消耗随机、不改状态——用来确认「这个动作此刻能不能做」。注意 `battle/` 示例已按 0.2 迁移，以下两条命令都带 `--lang 0.2`（0.1 冻结基线会拒绝 `IF/ELSE` 与 `CLAMP`；默认 0.4 亦接受 0.2 写法）：

```bash
node src/cli.js run \
  --lang 0.2 \
  --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc \
  --command use_skill \
  --args '{"battle":1,"actor":1,"target":2,"skill":1}' \
  --dry-run
```

真正执行把 `--dry-run` 换成 `--execute`，并用 `--save-out` 把结果存档落盘：

```bash
node src/cli.js run \
  --lang 0.2 \
  --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc \
  --command use_skill \
  --args '{"battle":1,"actor":1,"target":2,"skill":1}' \
  --execute --save-out save.json
```

### 11.5 小结

- `OPERATION` = 事务，固定三块：`REQUIRES`（能不能做）→ `WHERE`（算中间量）→ `EFFECTS`（写回）。
- 三种写效果：`add` / `del` / `set`。
- `COMMAND` 是对外动词，映射到 `OPERATION`。
- 用 `--dry-run` 演练、`--execute` 执行。

---

## 12. 规则元信息旁挂文件：`annotations.json`

> ⚠️ **本章讲的是示例工程旁的**旁挂文件（sidecar），**不是 CHALK 语言的一部分：0.1 / 0.2 / 0.3 解释器均不读取** `annotations.json`（它当前只是插件/测试夹具的设计资料）。入门阶段可以先跳过，但因为你用的示例工程带了它，这里说明它是什么。

回顾第 8 章：示例工程的属性修饰案例里，`EffectiveAtk`、`PctMod`、`OverrideMod`、`Sealed` 等是**几条各自独立的普通 0.1 规则**。解释器只会分别计算它们，**不会**自动把它们「按优先级合成出一个最终有效攻击」。

「这几条规则分别在哪个阶段（tier）生效、是加法还是乘法、是不是覆盖/禁止」——这些**规则元信息**不在任何已发布版本的语言语法里，示例工程把它们放在 `annotations.json` 里补充：

```json
{
  "rules": {
    "main.PctMod": {
      "subject": { "target": { "kind": "Attribute", "key": "Hero.atk" } },
      "meaning": { "kind": "MODIFY" },
      "composition": { "policy": "mul", "tier": 1, "stacking": "none" }
    },
    "main.Sealed": {
      "subject": { "target": { "kind": "Attribute", "key": "Hero.atk" } },
      "meaning": { "kind": "GATE" },
      "composition": { "policy": "forbid", "tier": 6, "stacking": "none" }
    }
  }
}
```

读法要点：

- 键 `main.PctMod` = 「模块名.规则名」，把这段标注对到 `.chalk` 里的具体规则。
- `meaning.kind`：这条规则是 `MODIFY`（修饰数值）还是 `GATE`（闸门/禁止）等。
- `composition.policy`：`add` 加法 / `mul` 乘法 / `override` 覆盖 / `forbid` 禁止。
- `composition.tier`：优先级阶段，数字越大越晚、越强。示例约定：`tier 0` 加法 → `tier 1` 乘法 → `tier 5` 覆盖 → `tier 6` 封印禁止。

**所以「最终有效攻击」是这样合成的（此前 0.2 原型 `eval.js` 的读法，不是任何版本的解释器行为）：**

对英雄 1（未封印、base 100、flat 20+30、pct 150 与 200、override 400）：

```text
tier0 add       : 100 + (20 + 30) = 150
tier1 mul       : 150 × (150/100 × 200/100) = 150 × 3.0 = 450
tier5 override  : 被 curse 覆盖为 400
最终有效攻击     : 400
```

对英雄 2（sealed=1）：`tier6 forbid` 命中，**禁止一切修饰**，攻击保持基础值 `100`。

> **诚实提示**：示例里 `pct` 用整数 `150`、`200` 表示 150%、200%，连乘得到 `30000`，真实倍数要除以 `10000` 才是 `3.0` 倍——这正是 0.2 要「把比例/单位显式成字段」去消灭的机器约定（`/10000`）。入门时把它当作示例的数值约定即可，不必纠结。

### 12.1 小结

- `annotations.json` 是**示例工程自带的旁挂语义标注**；0.1、0.2、0.3 解释器都不读取它。
- 它给每条规则补「修饰/闸门、加法/乘法/覆盖/禁止、优先级 tier」，出自已被 2026-12-30 方向校正作废的旧「规则修饰/组合」方向（保留仅作示例设计资料）。
- 把多条规则合成一个最终值**不属于任何已发布版本的语义**。
- 想学 CHALK 语言，本章可先跳过；想理解示例工程的历史设计意图，则要读它。

---

## 13. 完整走查：回合制战斗案例

把前面所有零件拼起来，看 `battle/system.chalk` 这个完整案例。它包含：

| 声明 | 名称 | 作用 |
|---|---|---|
| `TABLE` | `Character` / `Skill` / `TurnNext` | 角色模板、技能模板、回合轮转表（只读） |
| `SAVE TABLE` | `PlayerCharacter` / `BattleState` | 角色血量蓝量、战斗回合状态（可写、入存档） |
| `RULE` | `CanUseSkill` | 判断此刻能否放技能 |
| `RULE` | `Damage`（两分支） | 算伤害（正伤害 / 保底 1 点） |
| `RULE` | `NextTurn`（两分支、递归） | 找下一个活着的行动者 |
| `RULE` | `EnemyAlive` / `BattleOver` | 判敌方是否还有人 / 战斗是否结束 |
| `CONSTRAINT` | `HpNonNegative` | 血量不得为负 |
| `OPERATION` | `UseSkill` / `AdvanceTurn` / `FinishBattle` | 三个事务 |
| `COMMAND` | `use_skill` / `advance_turn` / `finish_battle` | 三个对外动词 |

### 13.1 一条规则串起多个关系：`CanUseSkill`

```chalk
RULE CanUseSkill(battle, actor, target, skill) {
    BattleState(battle, _, mode, active_side, active_actor)
    PlayerCharacter(battle, actor, actor_side, actor_hp, actor_mp)
    PlayerCharacter(battle, target, target_side, target_hp, _)
    Skill(skill, _, mp_cost, _, _)
    mode = "ACTION"                 # 处于行动阶段
    actor = active_actor            # 轮到行动者
    actor_side = active_side        # 行动者属于当前行动方
    target_side <> actor_side       # 目标不是自己人（<> 为不等于）
    actor_hp > 0                    # 行动者活着
    target_hp > 0                   # 目标活着
    actor_mp >= mp_cost             # 蓝量够
}
```

这一条规则里用了**位置绑定**（`BattleState(battle, _, mode, …)`：按列顺序，`_` 跳过不用的列）和多个比较目标。习惯上你会逐步过渡到**命名绑定**让规则更好读，两种写法随时可以混用。

### 13.2 一条操作完成后，状态怎样流动

以 `use_skill` 为例，一次成功执行的完整链条是：

```text
命令 use_skill
  → 操作 UseSkill
    → REQUIRES 检查 CanUseSkill 等是否全满足
       （不满足 → unavailable，什么都改不动）
    → WHERE 算 new_mp / new_hp
    → EFFECTS 写回 行动者蓝量、目标血量、战斗状态
    → 重新推导规则、检查所有约束（含 HpNonNegative）
    → 全部通过 → 提交（revision +1），否则整体回滚
```

> **0.2 版本注记（§13.2）**：0.2 的 `UseSkill` 在 `WHERE` 写 `new_hp = CLAMP(target_hp - damage, 0, target_max_hp)`，并删除 `HpNonNegative`（约束数 1→0）：溢出伤害钳 0 后直接提交（`hp 40→0`、`revision +1`），不再回滚。`Damage`/`NextTurn` 的分支也写成 `IF/ELSE` 单规则。见 [`examples-v0.2/battle/system.chalk`](../examples-v0.2/battle/system.chalk)。

### 13.3 自己动手跑一遍

`battle/` 示例已按 0.2 迁移（见 §13.2 注记），以下三条命令都需加 `--lang 0.2`：

```bash
# 0) 校验两个案例都能装载
node src/cli.js validate --lang 0.2 \
  --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc

# 1) 看开局：谁在第几回合、谁行动
node src/cli.js query --lang 0.2 \
  --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc \
  --query "SELECT * FROM BattleState"

# 2) 演练放技能（只看能不能放）
node src/cli.js run --lang 0.2 \
  --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk \
  --content plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc \
  --command use_skill \
  --args '{"battle":1,"actor":1,"target":2,"skill":1}' \
  --dry-run
```

开局数据（`battle/content.chalkc`）：英雄 1（攻 20）对史莱姆 2（血 40、防 2）；火球（`skill 1`）威力 25、耗蓝 10。英雄 1 有 30 蓝，够放火球。

---

## 14. 速查：类型、运算符、关键字

### 14.1 类型

| 类型 | 说明 | 字面量示例 |
|---|---|---|
| `Int` | 整数（安全整数范围） | `42`、`-7` |
| `Float` | 小数（IEEE-754） | `3.14` |
| `String` | 字符串（双引号，支持 `\" \\ \n \t`） | `"Knight"` |
| `Bool` | 布尔 | `true`、`false` |
| `ENUM` 名 | 自定义枚举 | `@sword`、`@potion` |

枚举要先声明：

```chalk
ENUM Kind { sword, potion }
# 之后某列类型写 Kind，数据里填 @sword / @potion
```

> 没有 NULL；`=`/`<>` 可比较任意兼容类型，`<`/`<=`/`>`/`>=` 只用于数值（`TYP-02`）。

### 14.2 运算符

| 类别 | 运算符 |
|---|---|
| 比较 | `=`、`<>`（不等于）、`<`、`<=`、`>`、`>=` |
| 逻辑 | `AND`、`OR`、`NOT` |
| 算术 | `+`、`-`、`*`、`/`（整除向零截断）、`%` |

> 注意：**没有** `==` 和 `!=`！相等用 `=`，不等用 `<>`（`LEX-08`）。

### 14.3 注释

三种注释都到行尾：`#`、`//`、`--`。示例工程统一用 `#`。

### 14.4 关键字（大小写敏感，须大写）

以下为 **0.1 口径**（43 个大写关键字 + 5 个小写词 = 48；0.2 起另加保留字，见 §14.6）：

```text
TABLE SAVE TYPE ENUM KEY PRIMARY RULE CONSTRAINT OPERATION COMMAND
REQUIRES WHERE EFFECTS SELECT DISTINCT FROM JOIN ON ORDER BY ASC DESC
LIMIT AS NOT EXISTS IN AND OR GROUP HAVING UNION VIEW MODULE IMPORT
EXPORT TEMPLATE APPLY BEGIN END CONTENT PACK VERSION
```

效果动词 `add`/`del`/`set` 与布尔 `true`/`false` 是小写。

### 14.5 匿名变量 `_`

单独出现的 `_` 表示「这个位置我不用」。位置绑定时常用来跳过不关心的列：

```chalk
Hero(id: hero, atk: base)     # 命名绑定：只取两列
Hero(hero, _, base, _)        # 位置绑定：取第 1、3 列，跳过第 2、4 列
```

### 14.6 0.2 / 0.3 增量（相对 0.1）

教程正文按 0.1 口径讲语法；以下增量在对应语言版本下可用，需 `--lang 0.2` / `--lang 0.3`（或 `CHALK_LANG`）。0.3 ⊇ 0.2，0.2 / 0.3 冻结面零改动：

| 增量 | 版本 | 说明 | 参考 |
|---|---|---|---|
| `IF / ELSE IF / ELSE` 条件糖 | 0.2 | 规则体内条件分支，脱糖为同名互补 `RULE`；`ELSE IF` 为两 token 组合；保留字 `IF`/`ELSE`（关键字 48 → 50） | [CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md) S-06、[examples-v0.2/battle](../examples-v0.2/battle/system.chalk) |
| `MAX` / `MIN` / `CLAMP` 边界函数 | 0.2 | 标量边界截断（`CLAMP(x, lo, hi)`）；`MAX(0, HP - Damage)` 截断后提交，不用约束回滚 | 同上 S-07 |
| 结构化字段块实参 | 0.3 | `APPLY` 可传字段块 `{ id Int PRIMARY KEY, ... }`，模板体 `TABLE $t { $fields }`（字面列可混写）；只用于新建表；`MAX_FIELD_BLOCK_ITEMS = 64`；0 新关键字 / 错误码 / Host 方法 | [CHALK-SPEC-v0.3.md](spec/CHALK-SPEC-v0.3.md) S-08、[examples-v0.3/library](../examples-v0.3/library/system.chalk) |
| `VISIBLE WHEN` / `VIEWER` | 0.4（当前默认版本） | 表体可见性谓词 + 请求者标量，仅查询期 actor 模式生效；保留字 `VIEWER`（关键字 51） | [CHALK-SPEC-v0.4.md](spec/CHALK-SPEC-v0.4.md) S-09 |

---

## 15. 速查：CLI 命令

全部经 Host API，`--json` 可看结构化输出。所有命令通用选项：`--lang <0.1|0.2|0.3|0.4>`（语言版本，默认 0.4，亦可设 `CHALK_LANG`；0.1 为冻结基线需显式回退）、`--root <dir>`（相对路径解析基准，默认当前目录，不是沙箱）、`--json`（结构化信封输出）。

```bash
# 校验（静态检查，最先用；文本输出会标出 languageVersion）
node src/cli.js validate  --system <system.chalk> --content <content.chalkc> [--lang 0.3] [--json]

# 列出模型里的对象（表/视图/规则/操作…）
node src/cli.js objects   --system <…> --content <…> [--json]

# 读一张表
node src/cli.js table     --system <…> --content <…> --name <表名> [--json]

# 执行一条查询
node src/cli.js query     --system <…> --content <…> --query "SELECT …" [--json]

# 演练 / 执行一条命令（执行可从 --save-in 读入存档，用 --save-out 写出）
node src/cli.js run       --system <…> --content <…> --command <动词> --args '<json>' --dry-run
node src/cli.js run       --system <…> --content <…> --command <动词> --args '<json>' --execute [--save-in save.json] --save-out save.json

# 解释一条命令为什么可用/不可用（首个失败目标）
node src/cli.js explain   --system <…> --content <…> --command <动词> --args '<json>'
```

退出码：`0` 成功；`1` 错误；`2` 业务不可用（`unavailable`）。

> 想看命令的完整列表，运行 `node src/cli.js --help`。

---

## 16. 练习题与参考答案

### 练习 2.1
删掉主键后 `validate` 会报什么？
**答**：报 `E_SEM_NO_KEY`——每张表必须恰有一个键。

### 练习 4.1
```chalk
TABLE Weapon {
    id   Int PRIMARY KEY
    name String
    atk  Int
}
```

### 练习 5.1
```chalk
Weapon:
    (1, "Sword", 30),
    (2, "Staff", 15);
```

### 练习 7.1
```chalk
VIEW PctProduct AS
SELECT hero_id AS hero, PRODUCT(value) AS pct
FROM AttrMod
WHERE kind = "pct"
GROUP BY hero_id;
```

### 练习 8.1
```chalk
RULE IsSealed(hero) {
    Hero(id: hero, sealed: 1)
}
```

### 练习 8.2
```chalk
RULE TotalAtk(hero, atk) {
    Hero(id: hero, atk: base),
    FlatSum(hero: hero, total: flat),
    atk = base * flat
}
```

### 练习 10.1
```chalk
CONSTRAINT AtkNonNegative {
    Hero(_, _, atk, _),   # Hero 列序：id, name, atk, sealed；取 atk
    atk < 0               # 存在某英雄 atk < 0 即违规
}
```

---

## 结语

到这里你已经掌握了 CHALK 0.1 的全部核心构件：

> **数据**：`TABLE`（只读）+ `SAVE TABLE`（可写、入存档）+ 内容包 `.chalkc`
> **派生**：`VIEW` 视图、`RULE` 规则（含多分支、否定、递归）
> **约束与动作**：`CONSTRAINT` 不变量、`OPERATION` 事务、`COMMAND` 动词
> **查询**：类 SQL 的 `SELECT … FROM … WHERE … ORDER BY …`

**下一步建议**：

1. 打开 `plugins/rider-chalk/samples/chalk-demo/system.chalk`，逐条对照本教程读懂每一行。
2. 试着把属性修饰案例的 `EffectiveAtk` 用**命名绑定**重写一遍。
3. 想学 0.2 / 0.3 的增量，读 [0.2 规范](spec/CHALK-SPEC-v0.2.md)、[0.3 规范](spec/CHALK-SPEC-v0.3.md) 与 [`examples-v0.3/`](../examples-v0.3/README.md)；`annotations.json` 只是 0.1/0.2/0.3 解释器均不读取的示例旁挂文件，见第 12 章。
4. 语言细节遇到疑问，查[冻结规范 v0.1](spec/CHALK-SPEC-v0.1.md)（本教程引用的 `MDL-01`、`RULE-06` 等编号都能在里面找到）。