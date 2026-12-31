# CHALK 语言之书

> **⚠ 0.2 方向校正注记（2026-12-30；0.2 已实现，2026-12-31 更新）**
> 本书描述 0.1 冻结语言，**正文不再改写**（DEC-04）。书中涉及的 **HP 负数→约束回滚** 与 **普通 IF/ELSE 拆成多条同名 RULE + `NOT` 兜底** 两类写法，已被 2026-12-30 反馈判定为错误设计；0.2 已修正并落地：正确语义是边界截断 `new_hp = CLAMP(target_hp - damage, 0, target_max_hp)` / `MAX(0, …)`（截断到 0 后提交，不回滚），条件分支用 `IF / ELSE IF / ELSE` 糖。见 [0.2 规范版本文件](spec/CHALK-SPEC-v0.2.md)、[13 号规范草案 §3/§4](0.2/13-SPEC-0.2-DRAFT.md) 与 [0.2 示例](../examples-v0.2/README.md)。本书涉及的少量 HP 段落另加「0.2 版本注记」；配套示例 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk` 已按 0.2 迁移。
> 详见 [CHALK-0.2-FEEDBACK-ANALYSIS.md](CHALK-0.2-FEEDBACK-ANALYSIS.md) 与 [CHALK-0.2-GOALS.md](CHALK-0.2-GOALS.md)。

> **从第一张表到可重放的规则世界**
> 适用规范：CHALK v0.1（`docs/spec/CHALK-SPEC-v0.1.md`，2026-12-27 冻结）
> 写给：想用一门语言，而不是一堆脚本，把规则说清楚的人。

---

## 前言：我为什么要造 CHALK

我是 CHALK 的设计者。

在写 CHALK 之前，我见过太多"规则"散落在三种地方：策划的表格里、程序员的 `if/else` 里、测试同事的记忆里。表格不知道规则，代码不知道全貌，测试只能追着 bug 跑。改一条数值，要动十几个文件；问一句"为什么这个操作现在不能做"，得到的回答往往是"你打个断点看看"。

所以我给自己定了一个目标：**让规则只写一遍，而且写成一种可以被机器装载、检查、解释、重放的语言。** 不是配置格式，不是脚本，更不是又一个大而全的引擎——就是一门语言，名字叫 **CHALK**。

我给它立了五条规矩，它们贯穿这本书的每一章：

1. **声明式，不写流程。** 你说"什么条件下可以做什么、做完之后世界变成什么样、什么状态绝不允许出现"，而不是写"先查表、再判断、再更新、别忘了回滚"。流程由解释器按固定顺序执行。
2. **解释器直解，没有编译阶段。** 没有 IR、没有字节码、没有构建产物。写一个 `.chalk` 文件，`validate` 一下就知道对不对；改一个数字，立刻生效。
3. **一切可观察行为都可复现。** 同一个工作区、同一串命令、同一个随机种子，得到的存档逐字节相同；每一次成功操作都进入动作日志，能被独立重放和核对。
4. **一个引擎，三个入口。** 命令行（CLI）、可视化的 Workbench、面向 AI 代理的 MCP 服务端，全部走同一层 Host API。你在 Workbench 里点一下"检查可用性"，和命令行里敲 `dry-run`，是同一段逻辑、同一个答案。
5. **语言里不内建任何游戏概念。** 没有"回合"，没有"阶段"，没有"技能"，没有"伤害公式"。这些全部用表、规则、操作表达。核心解释器里一个游戏词都没有——所以它能同时描述商店、战斗、任务、卡牌、迷宫、宝可梦对战和 TRPG 检定，而不需要为任何一个例子打补丁。

你手里的这本书，就是这门语言的语法教程。它不是规范（规范是 `docs/spec/CHALK-SPEC-v0.1.md`，那份文件给实现和测试用），它是**写给规则设计者的**：我会一边讲语法，一边告诉你我为什么这样设计，哪里是坑，哪里留了简化。

### 这本书怎么读

每一章都按同一个节奏写：

- **设计者手记**——我为什么把这条规则定成这样；
- **概念与语法**——它是什么、怎么写；
- **动手**——给出可以直接复制执行的示例、命令与真实输出；
- **常见错误**——这个阶段最容易写错的地方和对应错误码；
- **练习**——两三道小题，答案都在语言本身里。

全书有两个贯穿的示例：

- **小商店（`examples/buy-item`）**：仓库里现成的、已验证的示例，用来讲最基础的表、规则、约束、操作、命令。
- **酒馆悬赏（第 15 章）**：我在书里从零带你写完的一套小系统，用到枚举、规则、否定、约束、随机、视图、存档与重放。

### 运行环境与约定

- Node.js（本书实测用 v24.18.0）；**零第三方依赖**，仓库里没有 `package.json`，也没有 `node_modules`，下载即用。
- 所有命令都在仓库根目录执行。
- 代码块的语言标签：`chalk` 是系统文件（`system.chalk`），`chalkc` 是内容包（`*.chalkc`），`powershell` 是命令，`text` 是输出。
- 本书提到的错误码形如 `E_SEM_UNBOUND`，都可以在 `docs/ERROR-CODES.md` 查到完整定义与正反例。

一条命令确认你的环境：

```powershell
node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc
```

```text
valid: true
tables: static=1, save=2; rules=1/1; constraints=2; operations=1; commands=1; strata=1
contentPack: buy-item v1
```

看到 `valid: true`，我们就能开始了。

---

# 第一部 地基

# 第 1 章 一个 CHALK 程序：规则与数据分居两处

> 一个 CHALK 程序由两个文件组成：`system.chalk` 说"世界是什么样"，`content.chalkc` 说"这个世界里现在有什么"。就这两件事，分开写。

## 设计者手记

我最早做的决定之一，就是**规则和数据绝不混在一个文件里**。

原因很直接：规则是印刷机，内容是纸。同一套印刷机可以印不同的纸——换一个关卡、换一套数值、换一批道具，规则一个字都不用动；反过来，改一条规则，也不用去几千行数据里翻找哪些地方硬编码了它。更实际的好处是版本管理：`system.chalk` 的改动是"规则变了"，`content.chalkc` 的改动是"数据变了"，看 diff 一眼就知道性质。

所以我说"定义一个游戏规则"，你现在知道了：不是写一个程序，不是配一个表格，是写出**这两样东西**。

## 1.1 最小的程序

`system.chalk`：

```chalk
# system.chalk —— 只描述"世界是什么样"，不放数据

TABLE Item {
    id    Int PRIMARY KEY
    name  String
    price Int
}

SAVE TABLE Player {
    id   Int PRIMARY KEY
    gold Int
}
```

`content.chalkc`：

```chalkc
CONTENT PACK "shop" VERSION 1;

Item: (1, "Potion", 10), (2, "Sword", 100);
Player: (1, 50);
```

跑一下：

```powershell
node src/cli.js validate --system system.chalk --content content.chalkc
```

```text
valid: true
tables: static=1, save=1; rules=0/0; constraints=0; operations=0; commands=0; strata=1
contentPack: shop v1
```

最后再查一下数据：

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT name, price FROM Item ORDER BY id ASC"
```

```text
name:String | price:Int
"Potion" | 10
"Sword" | 100
rows: 2/2 revision=0
```

一个能装载、能查询的 CHALK 程序就成了。你还没有写规则、约束、操作——那是第 5 到第 7 章的事。

## 1.2 两种声明，两类世界

`system.chalk` 里只能写**声明**。到目前为止你见过了两种表：

| 写法 | 名字 | 含义 |
|---|---|---|
| `TABLE Item { … }` | **静态表** | 目录、图鉴、配置。行只能来自内容包，运行期只读，**不进存档**。 |
| `SAVE TABLE Player { … }` | **存档表** | 会被操作改写的状态。行来自内容包初始值和操作效果，**进存档**。 |

`content.chalkc` 里只有两样东西：头部的 `CONTENT PACK "<名字>" VERSION <整数>;`，以及若干 `表名: (行), (行);`。它不写任何规则、查询、命令——那是一份**纯数据文件**，我特意把它的解析器和规则语言分开，就是为了让你一眼能分清。

## 1.3 声明的顺序无关

你可以在一个 `.chalk` 文件里按任意顺序写表、规则、约束、操作和命令。解释器会先装载整个文件，再统一分析。比如先写 `COMMAND buy(...)` 去引用后面才出现的操作 `BuyItem`，完全合法。

分号 `;` 是可选的；每条声明或每个块结束都行。逗号在规则体、约束体、参数表里也大多可写可不写。我保留了 SQL 风格的分号，只是不强制你打。

## 1.4 注释：三种写法

```
# 井号到行尾
// 双斜杠到行尾
-- 两个减号到行尾（SQL 风格）
```

有一个值得单独说的坑：`--` 的优先级高于减号。所以 `5--3` 不是一个数减一个负数，而是"整数 `5` 加一条注释"。想写 5 减 -3，请写成 `5 - -3`。

## 1.5 没有编译，只有装载

你不需要"构建"这个文件。没有中间产物，没有输出目录。`validate` 做的事情是把两个文件读进来、词法分析、语法分析、装载内容、语义检查、检查初始约束；`query`、`dry-run`、`execute` 每次都会重新装载。所以改完保存，直接再敲命令就是最新结果。

## 动手

1. 把上面的 `system.chalk`、`content.chalkc` 保存到一个空目录。
2. 运行 `validate`，肉眼确认 `static=1, save=1`。
3. 故意把 `PRIMARY KEY` 删掉，再 `validate` 一次，记下错误码（下一章会用上它）。

## 常见错误

| 你写的 | 发生什么 | 为什么 |
|---|---|---|
| 在 `TABLE` 里用 `ADD` / `SELECT` 这种大写词作列名 | `E_PARSE_UNEXPECTED` 或 `E_PARSE_EXPECTED` | 关键字保留，不能作标识符（第 2 章） |
| 在 `system.chalk` 里写数据行 | 语法错误 | 数据只能放在 `.chalkc` |
| 在 `.chalkc` 里写 `RULE`、`COMMAND` | `E_PARSE_INVALID_CONTENT` | 内容包是纯数据格式 |
| 内容包写的表名不存在 | `E_CONTENT_TABLE` | 内容行的目标必须是系统里声明过的表（静态或存档） |

## 练习

1. 给 `Item` 加一列 `stock Int`，内容包里给 `(1, "Potion", 10, 5)`。想一想：`stock` 应该属于静态表还是存档表？玩家会把它改小，那又该放哪？
2. 把 `Player` 改成静态表，再跑 `validate`，观察结果；然后想一想为什么商店目录可以是静态的，而玩家余额不是。

---

# 第 2 章 词法：这门语言里有哪些"字"

> 语言由词组成。这一章讲清楚 CHALK 能识别哪些字、哪些字是"保留的"、哪些字号称像但其实不是。

## 设计者手记

词法上我做了三个"反主流"的决定，并且至今不后悔。

第一，**关键字全部大写，其余全部小写**。`TABLE`、`RULE`、`SELECT` 是大写关键字；效果动词 `add`、`del`、`set` 是**小写**；布尔字面量 `true`、`false` 是小写。这样你在代码里扫一眼就知道哪个是语言构造、哪个是你起的名字。代价是大小写敏感：`Select` 和 `select` 只是普通的标识符，不是关键字。

第二，**比较只保留 `=` 和 `<>`**。没有 `==`，也没有 `!=`。这是故意的：`=` 在 CHALK 里同时承担"比较"和"赋值绑定"两种含义，上下文决定它——你不会在同一个位置需要区分它们；而 `==` 写出来会被拆成两个 `=`，直接报语法错误；`!` 甚至不是合法字符。这和 SQL 一致，对写过 SQL 的人很自然；对只写过 C 系语言的人，这是第一个要改的习惯。

第三，**`--` 是注释**。这是为了照顾 SQL 习惯，但必须昭告天下：`5--3` 是 `5` 加注释。

## 2.1 关键字

v0.1 的关键字全集（区分大小写）：

```
TABLE  SAVE   TYPE   ENUM   KEY    PRIMARY  RULE      CONSTRAINT
OPERATION  COMMAND  REQUIRES  WHERE  EFFECTS  SELECT  DISTINCT
FROM   JOIN   ON     ORDER  BY     ASC      DESC      LIMIT
AS     NOT    EXISTS IN     AND    OR       CONTENT   PACK
VERSION  GROUP  HAVING  UNION  VIEW  MODULE   IMPORT   EXPORT
TEMPLATE  APPLY  BEGIN  END
```

加上三个效果动词 `add`、`del`、`set` 和两个布尔字面量 `true`、`false`。这些词不能再当标识符用。

注意：`COUNT`、`SUM`、`MIN`、`MAX`、`PRODUCT` **不是关键字**。它们只在查询的聚合位置（`SELECT`、`HAVING`、`ORDER BY`）被识别为聚合调用；在其他位置写 `MAX(...)` 会被当作未知函数，报 `E_SEM_UNDEFINED`。

## 2.2 标识符

规则很简单：

- 形如 `[A-Za-z_][A-Za-z0-9_]*`，大小写敏感；
- 不能等于关键字、效果动词或 `true`/`false`；
- 单独一个下划线 `_` 是一个特殊标识符：**匿名变量**。在规则原子、约束、操作条件里，它表示"这列是什么我不管"，而且它不参与绑定与冲突检查。后面你会天天见到它。

合规的标识符：`Item`、`player_id`、`buy2`、`my_table`。
不合规的：`2items`（数字开头）、`Item-List`（连字符）、`SELECT`（关键字）、`_`（单独出现只能作匿名变量，不能当表名或列名）。

## 2.3 字面量

| 种类 | 写法 | 例子 | 备注 |
|---|---|---|---|
| 整数 | 十进制 | `0`、`42`、`-7` | 范围 `-(2^53-1)..(2^53-1)`，超界 `E_LEX_INTEGER_RANGE` |
| 浮点 | 带小数点的十进制 | `1.5`、`-0.25` | IEEE-754 binary64；缺小数部分报 `E_LEX_FLOAT_FORMAT`；溢出报 `E_LEX_FLOAT_RANGE`；没有 `NaN`/`Infinity` |
| 字符串 | 双引号 | `"Sword"`、`"a\"b"` | 支持 `\"`、`\\`、`\n`、`\t`；不能跨行 |
| 布尔 | 小写 | `true`、`false` | 也是关键字 |
| 枚举值 | `@` 加名字 | `@easy`、`@sword` | 类型由对应 `ENUM` 决定；只用于枚举列（第 3 章） |

字符串没有单引号形式，也没有多行字符串。想表示换行就写 `\n`。

## 2.4 注释

```chalk
# 这是注释
// 这也是注释
-- 这还是注释（SQL 风格）
TABLE Item {    -- 注释可以跟在声明后面
    id Int PRIMARY KEY   # 行尾注释
}
```

再次强调：`--` 优先于减号。`x - -1` 可以，`x--1` 会被当成 `x` 后面一条注释。

## 2.5 运算符与标点

- 比较：`=`、`<>`、`<`、`<=`、`>`、`>=`。注意不等于**不是** `!=`，而是 `<>`。
- 算术：`+`、`-`、`*`、`/`、`%`，以及一元负号 `-x`。
- 逻辑：`AND`、`OR`、`NOT`（是关键字，大写）。
- 箭头：`COMMAND … -> OPERATION …` 里的 `->`。
- 分隔符：`,` 分隔列表元素；`;` 结束语句，可省略；`.` 用于限定列（`t.col`）和 `set Table(key).col = …` 的点形式。

优先级从紧到松：一元负号 / `NOT` → `*` `/` `%` → `+` `-` → 比较（含 `IN`）→ `AND` → `OR`。拿不准就加括号，CHALK 的括号没有别的副作用。

## 2.6 大小写与空白

空白（空格、制表、回车、换行）只是分隔符，不决定语义。唯一需要注意的坑是：`5--3` 里的 `--` 会先被识别为注释，这和有没有空格无关。

## 动手

1. 建一个 `syntax.chalk`，只写一张表，分别试两种列写法，跑 `validate`：

```chalk
TABLE T {
  id Int PRIMARY KEY
  name String
}
```

```chalk
TABLE T { id Int PRIMARY KEY, name String }
```

两种都合法——列声明之间靠空白分隔，逗号可写可不写。

2. 配一个最小内容包 `syntax.chalkc`（`CONTENT PACK "x" VERSION 1; T: (1, "a");`），再用 `query` 跑下面三句，对照错误码：

```powershell
node src/cli.js query --system syntax.chalk --content syntax.chalkc --query "SELECT * FROM T WHERE id == 1"
node src/cli.js query --system syntax.chalk --content syntax.chalkc --query "SELECT * FROM T WHERE id != 1"
node src/cli.js query --system syntax.chalk --content syntax.chalkc --query "SELECT * FROM T WHERE id = 1 AND x = 2"
```

```text
ERROR E_PARSE_UNEXPECTED: 期望表达式，实际 '='
ERROR E_LEX_UNEXPECTED_CHAR: 非法字符 "!"
ERROR E_SEM_UNDEFINED: 未知列: x
```

第一句是语法期（`==` 被看成两个 `=`），第二句是词法期（`!` 根本不存在），第三句是语义期（`x` 不是 `T` 的列）。三句都给的是错误而不是业务不可用。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 用了 `==` | `E_PARSE_UNEXPECTED` | `==` 被拆成两个 `=`；比较写一个 `=` |
| 用了 `!=` | `E_LEX_UNEXPECTED_CHAR` | `!` 不是合法字符；不等于写 `<>` |
| 字符串里写了 `\d` 之类转义 | `E_LEX_INVALID_ESCAPE` | 只支持 `\"`、`\\`、`\n`、`\t` |
| 字符串没有闭合 | `E_LEX_UNTERMINATED_STRING` | 双引号没有配对 |
| 整数超过安全整数 | `E_LEX_INTEGER_RANGE` | CHALK 的整数是安全整数 |
| 浮点写成 `1.` | `E_LEX_FLOAT_FORMAT` | 小数点后面必须有数字 |
| 注释里以为在写减法 | 语义异常 | `--` 优先于减号，写 `- -` 要隔开 |

## 练习

1. 下面哪些是合法标识符？`_gold`、`gold2`、`2gold`、`Gold`、`Select`、`true`、`add`。
2. 不运行，先写出 `5 - -3`、`5--3`、`5-(-3)` 三个表达式的结果。
3. 为什么我把 `COUNT`、`SUM` 这些"聚合函数名"故意不放进关键字表？

---

# 第 3 章 类型与值：世界里只有五种东西

> `Int`、`Float`、`String`、`Bool`，加上你自己声明的 `ENUM`。没有 `NULL`，没有对象，没有数组，没有 `DateTime`。少，是为了可预测。

## 设计者手记

每多一种类型，就多一套边界行为、多一组错误码、多一份"这里能不能比大小"的规则。v0.1 里我把值类型压到了五种，而且**没有 `NULL`**。

没有 `NULL` 是我最坚持的一条。`NULL` 会让每个比较、每个聚合、每个连接都多出第三种答案；对规则语言来说，"这个值为空"和"这个值存在但等于零"是两件完全不同的事，用两种模型表达它们的代价太高。CHALK 的做法是：**表的一行就是每个列都有值**；想表达"可选"，用单独的表、单独的列，或者用枚举里的一个值，别用空。

另一条：**只有数值能比大小**，字符串和布尔只能判等。你问为什么？因为"字符串按大小排"在规则里几乎只有排序时才需要，而"字符串能不能用 `<`"一旦放开，就有人写 `"10" < "9"` 然后困惑。CHALK 在同一件事上只给一个答案：`<`、`<=`、`>`、`>=` 只对 `Int`/`Float`；`=`、`<>` 对数值、同类型字符串、布尔、同一枚举都成立。排序（`ORDER BY`）另有稳定的规则，后面第 8 章会讲。

## 3.1 五种类型

| 类型 | 说明 | 例子 |
|---|---|---|
| `Int` | 安全整数（`-(2^53-1)..(2^53-1)`） | `0`、`42`、`-7` |
| `Float` | IEEE-754 binary64 浮点 | `1.5`、`-0.25` |
| `String` | Unicode 字符串（双引号） | `"Sword"` |
| `Bool` | `true` / `false` | `true` |
| `<枚举名>` | 用户声明的枚举，每值全局唯一 | `@sword` |

表列的类型只能从这五种里选。写一个没有声明的类型名会报 `E_TYPE_UNKNOWN`。

## 3.2 比较的真相

| 运算 | 允许的类型 | 结果 |
|---|---|---|
| `=`、`<>` | 数值（`Int`/`Float` 互通）、同类型 `String`、`Bool`、同一 `ENUM` | `Bool` |
| `<`、`<=`、`>`、`>=` | **仅数值**（`Int`/`Float` 互通） | `Bool` |
| `AND`、`OR`、`NOT` | `Bool` | `Bool` |

对 `String` 或 `Bool` 使用 `<`、`>` 等会报 `E_TYPE_MISMATCH`——查询、规则、约束、`table.read` 的过滤器全部同一口径。

排序时（`ORDER BY`）另有排序规则：数值按大小、`String` 按 Unicode 码点、`Bool` 按 `false < true`、`Enum` 按声明顺序。

## 3.3 算术：溢出和除零是硬错误

```chalk
new_hp = mhp - atk
total  = price * quantity
half   = 7 / 2        # Int / Int 向零截断 → 3
rem    = 7 % 4        # 3
```

- 安全整数溢出或非有限浮点溢出 → `E_EVAL_OVERFLOW`；
- 除零、取模零 → `E_EVAL_DIV_ZERO`；
- `Int / Int` 向零截断（`7 / 2 = 3`，`-7 / 2 = -3`）。

这些错误发生在操作里时，会让整个事务回滚（第 7 章）——没有"半个操作生效"这回事。

## 3.4 枚举：给名字一个类型

枚举让"状态"有名字，而不是一堆魔法数字或裸字符串：

```chalk
ENUM Difficulty { easy, hard }

TABLE Bounty {
    id         Int PRIMARY KEY
    title      String
    reward     Int
    difficulty Difficulty
    need_level Int
}
```

内容包里用 `@easy`、`@hard` 赋值；规则和操作里同样写 `@hard`：

```text
difficulty (类型 Difficulty) ← @easy | @hard
```

枚举的约束：

- 枚举名与枚举值进入全局命名空间，**值名全局唯一**（同一枚举内重复或跨枚举重名都报 `E_SEM_DUPLICATE`）；
- 枚举字面量只能用于对应的枚举类型，否则报 `E_TYPE_ENUM` 或 `E_TYPE_MISMATCH`；
- 枚举值按声明顺序参与排序（`@easy` 在 `@hard` 之前）。

## 3.5 `TYPE` 只登记名字

```chalk
TYPE BuffId;
```

在 v0.1 里，`TYPE` 只是把一个名字登记进类型表，**不产生可以构造的结构值**。也就是说，你不能写 `BuffId("haste", 3)` 这样的复合值——结构体不在 v0.1。写 `TYPE` 声明目前不会报错，但它的值用不了；如果你要表达复合数据，用表（一行就是一条记录）。

## 动手

写一个只含枚举和表的小系统：

```chalk
ENUM Difficulty { easy, hard }

TABLE Bounty {
    id         Int PRIMARY KEY
    title      String
    reward     Int
    difficulty Difficulty
    need_level Int
}
```

```chalkc
CONTENT PACK "bounty" VERSION 1;
Bounty: (1, "Slime Hunt", 10, @easy, 1), (2, "Dragon Slayer", 100, @hard, 3);
```

```powershell
node src/cli.js validate --system system.chalk --content content.chalkc
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT title, difficulty FROM Bounty ORDER BY id ASC"
```

```text
valid: true
tables: static=1, save=0; rules=0/0; constraints=0; operations=0; commands=0; strata=1
contentPack: bounty v1
title:String | difficulty:Difficulty
"Slime Hunt" | "easy"
"Dragon Slayer" | "hard"
rows: 2/2 revision=0
```

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 字符串用 `<` 比较 | `E_TYPE_MISMATCH` | 大小比较只限数值 |
| 用未声明的类型作列类型 | `E_TYPE_UNKNOWN` | 类型只能是五种之一，或已声明 `ENUM` |
| 枚举名/值重名 | `E_SEM_DUPLICATE` | 全局命名空间，枚举值也全局唯一 |
| 把 `@easy` 放进 `Int` 列 | `E_CONTENT_TYPE`（内容包）或 `E_TYPE_MISMATCH` | 枚举值类型不匹配 |
| 整数加法溢出 | `E_EVAL_OVERFLOW` | 超出安全整数；操作会整体回滚 |

## 练习

1. 给 `Bounty` 加一列 `active Bool`，内容包填 `true`/`false`。在 CHALK 里能否写 `SELECT title FROM Bounty WHERE active > false`？为什么？
2. `7 / 2`、`-7 / 2`、`7 % 4` 分别是多少？如果 `x` 是 `Int`，`x / 0` 报什么错误？
3. 想想为什么我说"想表达可选，别用空"：在一个没有 `NULL` 的语言里，你会怎么表示"玩家可能没有装备武器"？

---

# 第 4 章 表：世界的记忆

> 一张表就是一组"带列名的行"。有键的表才能被精确地读、改、删。静态表是事实，存档表是记忆。

## 设计者手记

在 CHALK 里，**表是唯一的状态载体**。没有全局变量，没有对象图，没有内存里的隐藏状态。世界的全部状态，就是若干存档表的若干行；世界的全部背景知识，就是若干静态表的若干行。

表必须有一个键——这是硬性规定，不接受"无键表"。为什么？因为效果里的 `set`、`del` 都是按**功能键**定位行的：`set Player(player) { gold = … }` 里的 `player` 就是键列的值。没有键，引擎就不知道该改哪一行、该删哪一行；"改第一行"这种事在声明式语言里不可接受。所以无键表在装载期就报 `E_SEM_NO_KEY`，不留到运行时。

## 4.1 两种表

```chalk
TABLE Item {              # 静态表：目录、图鉴、配置
    id    Int PRIMARY KEY
    name  String
    price Int
}

SAVE TABLE Player {       # 存档表：会被操作改写，进存档
    id   Int PRIMARY KEY
    gold Int
}

SAVE TABLE Inventory {    # 复合键的存档表
    player_id Int
    item_id   Int
    quantity  Int
    KEY (player_id, item_id)
}
```

| | `TABLE`（静态表） | `SAVE TABLE`（存档表） |
|---|---|---|
| 行从哪来 | 只能来自内容包 | 内容包初始行 + 操作效果 |
| 运行期能写吗 | **不能**；写它的效果在装载期就报 `E_WRITE_STATIC` | 能 |
| 进存档吗 | **不进** | 进 |
| 适合放什么 | 商品目录、技能表、地图、克制表 | 玩家余额、背包、HP、任务进度 |

静态表不进存档这一点很关键：存档里只记"发生了什么"，不记"世界本来是什么样"。读档时，静态表仍然来自**当前**的内容包——所以你换一个内容包（比如给所有商品涨价），旧存档读到的是新价目表。这是有意的设计。

## 4.2 键的两种写法

1. 列内主键：`id Int PRIMARY KEY`，取单列作键；
2. 表级复合键：`KEY (player_id, item_id)`，按列声明顺序组成功能键。

每张表**必须恰有一个键**（`PRIMARY KEY` 或 `KEY (...)`），多写、漏写、键列不存在都会在装载期报错。键列的顺序有含义：效果 `set`/`del` 的括号参数按 `KEY` 声明的顺序提供。

## 4.3 列的位置有含义

列的声明顺序就是位置顺序，它同时决定：

- 规则原子里的参数位置：`Item(item, _, price)` 是按 `id, name, price` 的顺序匹配的；
- 内容包行里的值的顺序：`(2, "Sword", 100)`；
- `add Table(全列…)` 的参数顺序；
- `SELECT *` 的输出列名与顺序。

所以**不要随便调整列顺序**：不是不行，而是所有按位置写的东西都得跟着改。`system.chalk` 是规则的一部分，改列序就是改规则。

## 4.4 内容包的规则

内容包长得像这样：

```chalkc
CONTENT PACK "buy-item" VERSION 1;

Item: (1, "Potion", 10), (2, "Sword", 100);
Player: (1, 1, 50);
Inventory: ;
```

- 头部必须是 `CONTENT PACK "<名字>" VERSION <非负整数>;`。
- 每个 `表名:` 后面跟着若干行 `(字面量, 字面量, …)`；允许空表（如 `Inventory: ;`）。
- 行的列数必须和表声明一致：少了报 `E_CONTENT_ARITY`，类型不对报 `E_CONTENT_TYPE`，表名不存在报 `E_CONTENT_TABLE`。
- 同一个表可以分多个块写，键在**所有同表块之间全局去重**；重复键报 `E_CONTENT_KEY`。
- 装载完成后立刻检查全部约束（包括通过规则派生的），违反报 `E_CONTENT_INVARIANT`，工作区不会打开。
- 内容包里不能写 `RULE`、`COMMAND`、查询之类；写了报 `E_PARSE_INVALID_CONTENT`。

## 4.5 装载时到底检查了什么

把 `system.chalk` + `content.chalkc` 交给 `validate`，引擎按顺序做这些事：

1. 词法、语法；
2. 名称解析与重名检查（表、枚举、规则关系、视图、约束、操作、命令、模板共享同一命名空间，重名 `E_SEM_DUPLICATE`）；
3. 每张表的键检查（`E_SEM_NO_KEY` 等）；
4. 类型推导（规则、约束、操作表达式全部要过）；
5. 规则安全性、分层、递归限制；
6. 内容包：表存在、列数、类型、键唯一；
7. **内容装载后的约束检查**（含规则派生），违反报 `E_CONTENT_INVARIANT`。

只有全部通过，才会有 `valid: true` 和 `contentPack: <名字> v<版本>`。

## 动手

用第 1 章的文件，做三组故意出错：

1. 去掉 `Item` 的 `PRIMARY KEY`，运行 `validate`，看 `E_SEM_NO_KEY`；
2. 在 `content.chalkc` 里把某个 `Item` 行改成两列 `(1, "Potion")`，看 `E_CONTENT_ARITY`；
3. 复制一行 `Item: (1, "Potion", 10);`，看 `E_CONTENT_KEY`。

然后把 `Item` 改名为 `Item` 之外的表名，看 `E_CONTENT_TABLE`。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 表没有键 | `E_SEM_NO_KEY` | 每张表必须恰有一个 `PRIMARY KEY` 或 `KEY (...)` |
| 两个同类型对象重名（表/枚举/规则/约束/操作/命令/视图/模板） | `E_SEM_DUPLICATE` | 顶层命名空间唯一 |
| 内容行的列数不对 | `E_CONTENT_ARITY` | 行里的值个数 ≠ 表的列数 |
| 内容行类型不对 | `E_CONTENT_TYPE` | 比如给 `Int` 列写了字符串 |
| 内容行键重复 | `E_CONTENT_KEY` | 同表跨块全局去重 |
| 内容行指向不存在的表 | `E_CONTENT_TABLE` | 表未声明或拼错 |
| 内容初值违反约束 | `E_CONTENT_INVARIANT` | 装载期约束检查；工作区不会打开 |
| 想用效果写静态表 | `E_WRITE_STATIC` | 静态表只读 |
| `TYPE` 声明了却当结构用 | `E_TYPE_UNKNOWN` / 语义错误 | v0.1 的 `TYPE` 只是登记名字 |

## 练习

1. 下面两张表哪张能通过装载？为什么？
   - `SAVE TABLE A { a Int  b Int  KEY (a, b) }`
   - `SAVE TABLE B { a Int  b Int }`
2. `Inventory` 的键是 `(player_id, item_id)`。如果 `set Inventory(x) { quantity = 3 }` 这样写，`x` 应该是什么类型的值？
3. 把你的 `content.chalkc` 里的某一行放到第二个 `Item:` 块里，制造一个跨块重复键，验证 `E_CONTENT_KEY`。

---

# 第二部 规则与事务

# 第 5 章 规则（RULE）：从已知推出已知

> `RULE` 不改变世界。它定义一种"关系"：哪些元组成立。你可以把它想成一张**永远最新的虚拟表**——只读，由下面的表和别的规则推出来。

## 设计者手记

规则是我最看重的部分。我想要的东西，学名叫 **Datalog**：没有函数调用、没有控制流、没有副作用，只有"如果这些事实成立，那么那个结论成立"。

为什么是 Datalog 而不是更熟悉的 `WHERE` 子句？因为 Datalog 有两个`WHERE` 给不了你的东西：**递归**（可达性、传递闭包）和**分层否定**（"没有任何出边的点"）。这两个东西在没有 `NULL`、没有递归 CTE、没有编译器的语言里，恰好能干净地定义；而它们的求值顺序（正递归取最小不动点、否定分层）是数学上确定的，与规则书写顺序无关。这意味着同一份规则，谁来执行、执行几遍，答案都一样。

所以请先接受一个心智模型：**每一次查询、每一次 `dry-run`、每一次 `execute` 提交前的检查，引擎都会先把所有规则重新算一遍，得到一个"当前时刻完整的世界"**。你的规则只是在这个完整世界里写下若干条推论。

## 5.1 规则长什么样

```chalk
RULE 规则关系名(头变量1, 头变量2, …) {
    目标1,
    目标2,
    …
}
```

- 规则体里的**目标**可以是：表原子 `Table(参数, …)`、规则关系原子、视图原子、比较 `x > 0`、赋值 `name = 表达式`、否定原子 `NOT P(...)` / `NOT EXISTS P(...)`、`EXISTS (查询)` / `NOT EXISTS (查询)`。
- 原子里的每个位置要么是变量名（首字母开头）、要么是匿名变量 `_`、要么是字面量；
- **头变量必须由正原子或赋值绑定**，否则报 `E_SEM_UNBOUND`；规则头不能写 `_`；同一个头变量不能出现两次（`E_SEM_DUPLICATE`）。

最日常的一条规则：

```chalk
RULE Owned(player, item, quantity) {
    Inventory(player, item, quantity),
    quantity > 0
}
```

这翻译成中文是："如果 `Inventory` 里存在一行 `(player, item, quantity)`（前三个位置与头变量同名），并且 `quantity > 0`，那么 `Owned(player, item, quantity)` 成立。"

之后你就能把 `Owned` 当作一张表来查：

```text
SELECT player, item, quantity FROM Owned ORDER BY player ASC, item ASC
```

## 5.2 多子句：同一个关系的并集

同名同元数的多条规则共享同一个关系，结果是各条规则的**并集**。这是表达"分情况讨论"的标准写法：

```chalk
RULE Damage(actor, target, skill, dmg) {
    Character(actor, _, _, _, atk, _, _),
    Character(target, _, _, _, _, def, _),
    Skill(skill, _, _, power, _),
    raw = atk + power - def,
    raw > 0,
    dmg = raw
}

RULE Damage(actor, target, skill, dmg) {
    Character(actor, _, _, _, atk, _, _),
    Character(target, _, _, _, _, def, _),
    Skill(skill, _, _, power, _),
    raw = atk + power - def,
    raw <= 0,
    dmg = 1
}
```

两段合起来就是它的含义：基础伤害为正取原值，否则保底 1。没有 `if`，没有 `ELSE`；两条规则，一条条件正着写，一条反着写。

## 5.3 规则体的三阶段求值

这是规则语义里最需要记住的一节。规则体不是从上到下顺序执行的，而是分三个阶段**标注**：

1. **正原子不动点**：反复扫描所有不带否定的原子，每轮把能绑定的变量绑上，直到不再有新变量。这个阶段与书写顺序无关。
2. **赋值不动点**：反复扫描形如 `lhs = 表达式` 的目标；若 `lhs` 是一个**尚未绑定的命名变量**，且表达式里的变量都已经绑定，就把它标为"赋值"并绑定 `lhs`。这个阶段也与书写顺序无关。已经绑定的左值不会被重新赋值（重绑报 `E_SEM_REBIND`）。
3. **比较与否定**：剩下的 `=` 是"比较"，`<`、`>` 等比较和 `NOT` 否定都要求涉及的命名变量已经绑定，并按书写顺序求值。

举一个反直觉但合法的例子：

```chalk
RULE Cheap(item, price) {
    price <= 50,
    Item(item, _, price)
}
```

虽然比较写在了原子前面，第 1 阶段照样会先绑定 `item` 和 `price`，第 3 阶段再检查 `price <= 50`。结果和反过来写一模一样。

但否定有安全要求：**否定不能引入新变量**。下面的规则会被装载期拒绝：

```chalk
RULE Isolated(n) {
    Seed(n),
    NOT HasEdge(n)
}
```

这里 `n` 先由 `Seed(n)` 绑定，再检查 `HasEdge(n)` 是否不存在——合法。而：

```chalk
RULE Bad(x) {
    NOT Edge(x, _)
}
```

`x` 只出现在否定里，没有任何正原子绑定它 → `E_SEM_UNSAFE_NEGATION`。理由很简单：否定是"先找出所有候选，再排除不满足的"，没有候选集就无从否定。

## 5.4 正递归：最小不动点

当一条正规则引用它自己（或互相引用）时，CHALK 按**最小不动点**求值：从空集开始，每一轮把新推出的元组并进来，直到一轮下来没有新元组。这是传递闭包的标准语义：

```chalk
TABLE Edge { a Int  b Int  KEY (a, b) }
SAVE TABLE Seed { n Int PRIMARY KEY }

RULE Path(x, y) { Edge(x, y) }
RULE Path(x, y) { Path(x, z), Edge(z, y) }

RULE HasEdge(n) { Edge(n, _) }

RULE Isolated(n) {
    Seed(n),
    NOT HasEdge(n)
}
```

内容包：

```chalkc
CONTENT PACK "graph" VERSION 1;
Edge: (1, 2), (2, 3), (3, 4), (10, 11);
Seed: (1), (4), (7), (10);
```

查询：

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT y FROM Path WHERE x = 1 ORDER BY y ASC"
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT n FROM Isolated ORDER BY n ASC"
```

```text
y:Int
2
3
4
rows: 3/3 revision=0

n:Int
4
7
rows: 2/2 revision=0
```

几个要点：

- 递归只允许**正**的。含否定的环（`A` 依赖 `NOT B`，`B` 依赖 `A`）在装载期就报 `E_SEM_UNSTRATIFIED`。
- 否定分层：如果规则 `R` 否定地依赖 `S`，`R` 的层号必须**严格大于** `S` 的层号；同一层里可以做正递归。层号信息会在 `validate` 的 `strata=N` 里体现。
- 递归里的算术必须"有界"：不能每轮都把数值往上加却永远不产生有限结果，这种无界递归算术报 `E_SEM_UNBOUNDED_ARITH`。
- 求值有步数预算（默认 `evalLimit=200000`），超限报 `E_EVAL_LIMIT`，不会死循环。步数按朴素不动点/逐行扫描计数：默认预算下链式传递闭包约 66 条边（≤66 通过、67 即 `E_EVAL_LIMIT`），10 万行单表扫描或 `COUNT(*)` 也会超默认预算——大闭包/大数据量要显式调高 `evalLimit` 或拆分输入。

## 5.5 规则关系能做什么、不能做什么

| 能 | 不能 |
|---|---|
| 被别的规则、视图、查询、`REQUIRES`/`WHERE`/`EFFECTS` 引用 | 被 `add`/`del`/`set` 写（`E_SEM_RULE_WRITES_TABLE`） |
| 递归、多子句并集、否定、`EXISTS (查询)` | 在规则体里用聚合（`COUNT/SUM/…` → `E_SEM_AGG_POSITION`）；要聚合就写视图或直接在查询里聚合 |
| 表达式里用非相关标量子查询 | 用相关子查询引用规则变量（`E_SEM_SUBQUERY`） |
| 作为"条件"的一部分 | 当作事件触发器或自动写回（CHALK 没有自动触发） |

一句话：**规则只读、只推、不改。**

## 5.6 一个完整的小例子：`CanTake`

第 15 章的酒馆系统里有一张悬赏表和一队英雄。一条规则说清楚"谁能接哪个悬赏"：

```chalk
RULE CanTake(hero, bounty) {
    Hero(hero, level, hp, _),
    Bounty(bounty, _, _, _, need_level),
    hp > 0,
    level >= need_level,
    NOT Contract(hero, bounty, _)
}
```

读法：英雄活着、等级够、并且还没有接过这个悬赏。注意最后一行——否定里用到的 `hero` 和 `bounty` 已经由前面的原子绑定，所以安全；而 `_` 是匿名变量，不受限制。

有了它，查询"当前所有可接的悬赏"就只是一句：

```text
SELECT hero, bounty FROM CanTake ORDER BY hero ASC, bounty ASC
```

## 动手

把 5.4 的 `Path` 那个模型保存成两个文件，跑一次：

```powershell
node src/cli.js validate --system system.chalk --content content.chalkc
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT a, cnt FROM Near ORDER BY a ASC"
```

其中 `Near` 视图来自第 9 章，你会在那里见到它。

再改一个地方：把 `Isolated` 规则改成 `RULE Isolated(n) { NOT HasEdge(n) }`，跑 `validate`，记下错误码。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 否定目标里有未绑定变量 | `E_SEM_UNSAFE_NEGATION` | 否定不能引入新变量 |
| 规则头变量没有被绑定 | `E_SEM_UNBOUND` | 头变量必须在正原子或赋值里出现 |
| 规则头写了 `_` | `E_SEM_UNBOUND` | 规则头的变量不能是匿名的 |
| 否定环 | `E_SEM_UNSTRATIFIED` | 含负边的环无法分层 |
| 规则无限增长 | `E_SEM_UNBOUNDED_ARITH` / `E_EVAL_LIMIT` | 递归算术无界；或超过求值预算 |
| 规则体里写 `add`/`set` | `E_SEM_RULE_WRITES_TABLE` | 规则不能写表 |
| 规则里写 `COUNT(*)` / `SUM(...)` | `E_SEM_AGG_POSITION` | 聚合只允许在查询与视图 |
| 规则里引用了规则变量作子查询 | `E_SEM_SUBQUERY` | 规则/约束/操作里的子查询必须非相关 |
| 同名不同元数的规则 | `E_SEM_DUPLICATE` / `E_SEM_ARITY` | 同一关系的所有子句必须头变量个数相同 |

## 练习

1. 写一条规则 `Rich(hero)`：`Hero` 表里 `gold >= 100` 的英雄。要求用两种写法：直接原子 + 比较；先用赋值 `is_rich = gold >= 100` 再比较。
2. 在 `Path` 的例子里，加一组环 `Edge(4, 1)`，再查 `Path` 中 `x = 1` 的结果。自可达会不会出现？为什么？
3. 解释为什么 `RULE Bad(x) { NOT Edge(x, _) }` 不合法，而 `RULE Odd(n) { Seed(n), NOT HasEdge(n) }` 合法。如果你确实想要"不在任何边里出现的点"，该怎么写？

---

# 第 6 章 约束（CONSTRAINT）：说出"绝不允许"

> 规则告诉你"什么是真的"；约束告诉你"什么情况绝不能出现"。如果存在一组绑定让约束的所有目标都为真——对不起，世界已经被写坏了，回滚。

## 设计者手记

规则和约束的语法几乎一样，但语义正好相反，这是新手最容易绕晕的地方。我故意这样设计：写约束的时候，你描述的是**违规条件**，而不是"合法条件"。

为什么反着来？因为约束最常见的写法是"某列不能小于 0"、"余额不能为负"、"同一个玩家不能有两条同一个悬赏的合同"。这些违规都是"存在一个坏行"——写成"存在一个满足条件的行就报错"最直接。而且它在空集上天然安全：一条违规都没有的时候，没有绑定 → 不违反。你不用去想"全称量词怎么表达"。

约束是**最后一道防线**：它不是用来控制流程的（流程用 `REQUIRES`），而是保证无论谁在什么时候、用什么命令、甚至用什么初始内容包，世界都不会进入非法状态。代价是每次提交前都要检查全部约束；收益是你永远不用相信调用方。

## 6.1 写法

```chalk
CONSTRAINT 约束名 {
    目标1,
    目标2,
    …
}
```

语义：**如果存在一组变量绑定，使得约束体的所有目标都为真，则约束被违反。**

例子：

```chalk
CONSTRAINT NonNegativeGold {
    Hero(_, _, _, gold),
    gold < 0
}

CONSTRAINT TurnsPositive {
    Contract(_, _, turns),
    turns <= 0
}
```

`NonNegativeGold` 读作："存在一个英雄，他的 `gold` 小于 0" → 一旦成立，违规。`TurnsPositive` 读作："存在一条合同，它的 `turns` 小于等于 0" → 违规。

如果 `Hero` 里一行都没有，或者所有行的 `gold` 都大于等于 0，约束体没有绑定，**不违反**。

## 6.2 什么时候检查

约束在三个时刻被检查，错误码各不相同：

| 时机 | 错误码 | 阶段 |
|---|---|---|
| 内容包装载完成、工作区打开前 | `E_CONTENT_INVARIANT` | `load` |
| 存档载入/校验时 | `E_SAVE_INVARIANT` | `save` |
| 操作事务提交前（对重新派生后的草稿） | `E_INVARIANT` | `command` |

最后一种最常见：操作把 `Hero.gold` 改成了负数，草稿上重算规则、检查约束 → `E_INVARIANT` → **整个事务回滚**：表、动作日志、revision、RNG 状态全部回到操作之前。

看一个真实输出：

```text
E_INVARIANT  error  约束违反: HpNonNegative
```

（在第 15 章你还会亲手触发一次 `TurnsPositive` 或 `HpNonNegative`，并看到 `revision` 没有前进。）

> **0.2 版本注记（§6.2 输出示例）**：`E_INVARIANT 约束违反: HpNonNegative` 是 0.1 的行为。0.2 三分模型下 HP 溢出用 `CLAMP`/`MAX` 截断后**提交**，不再触发该约束（`examples-v0.2/battle` 删除 `HpNonNegative`，约束数 1→0）；`E_INVARIANT` 只留作真不变量（如内容包 `reward_qty = -1` 触发 `NonNegativeInventory`）。见 [0.2 示例 battle](../examples-v0.2/battle/system.chalk) 与 [13 号规范草案 §4](0.2/13-SPEC-0.2-DRAFT.md)。第 15 章酒馆的 `HpNonNegative` 同理——0.2 下改为扣血处 `MAX(0, …)`，该约束不再是 HP 边界手段。

## 6.3 约束里不能做什么

约束体和规则体一样只读：

- 不能写表（`E_SEM_RULE_WRITES_TABLE`）；
- 不能有聚合（`E_SEM_AGG_POSITION`）；
- 不能有 `RANDOM`（`E_RANDOM_POSITION`）；
- 否定必须安全（`E_SEM_UNSAFE_NEGATION`）；
- 可以用规则关系（`CONSTRAINT NonNeg { Derived(_, x), x < 0 }`），整体仍要遵守三阶段与分层。

## 6.4 规则、约束、`REQUIRES` 的分工

这三样东西都会"检查条件"，但用途完全不同：

| | 写在哪 | 何时触发 | 触发后 |
|---|---|---|---|
| `REQUIRES` | 操作里 | 操作执行时，草稿之前 | 返回 `UNAVAILABLE`（`kind:'unavailable'`），**不是错误**，零变化 |
| `CONSTRAINT` | 顶层声明 | 装载、读档、每次提交前 | 报 `E_INVARIANT`（或 `E_CONTENT_INVARIANT`/`E_SAVE_INVARIANT`），回滚 |
| `RULE` | 顶层声明 | 纯派生，不置可否 | 被别的规则/查询/约束/`REQUIRES` 引用 |

我的建议：**业务上"现在还不能做"用 `REQUIRES`；"无论如何都不该发生"用 `CONSTRAINT`**。前者是给调用方的友好反馈（还差多少金币），后者是错误护栏（数据坏了）。

## 动手

在 5.4 的图上加两个约束：

```chalk
CONSTRAINT NoSelfEdge {
    Edge(x, x)
}
```

然后：

1. 在内容包加 `Edge: (5, 5)`，打开工作区，应看到 `E_CONTENT_INVARIANT`；
2. 去掉那一行，`validate` 应回到 `valid: true`；
3. 把 `NoSelfEdge` 改成 `Edge(x, y), x > y`，用现有内容试出结果。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 操作结果违反约束 | `E_INVARIANT` | 整事务回滚，`revision` 不变 |
| 内容初值违反约束 | `E_CONTENT_INVARIANT` | 装载期检查 |
| 存档内容违反约束 | `E_SAVE_INVARIANT` | 读档校验期 |
| 约束里用了聚合/随机/写 | `E_SEM_AGG_POSITION` / `E_RANDOM_POSITION` / `E_SEM_RULE_WRITES_TABLE` | 约束只读、纯 |
| 否定里变量未绑定 | `E_SEM_UNSAFE_NEGATION` | 同规则 |

## 练习

1. "同一个玩家不能同时持有一个悬赏的两条合同"——这句话在这个模型里由什么保证？（提示：看 `Contract` 的键。）
2. 写一条约束 `RewardPositive`：`Bounty` 的 `reward <= 0` 时违规。它能拦住内容包里的坏数据吗？能拦住操作吗？为什么？
3. 为什么我让约束报 `E_INVARIANT` 这种"错误"而不是 `UNAVAILABLE`？

---

# 第 7 章 操作与命令（OPERATION / COMMAND）：一次改写世界的完整事务

> 一个 `OPERATION` 就是一次事务：检查条件、算中间值、改若干行、重算规则、检查约束，全部成功才提交。`COMMAND` 是它对外的一个名字。

## 设计者手记

大部分规则语言走到这里会停下：只读，告诉你世界是什么样。但游戏规则必须**改变**世界。我把"改变"设计成唯一的一种形式——`OPERATION`——并且给它一个固定的、不可更改的执行顺序。

这个顺序是我在实现里反复确认的第一个不变量（对应规范 OP-01）：

```
参数校验 → REQUIRES（全部目标须有绑定，无解 = UNAVAILABLE）
        → WHERE（按顺序求值绑定，RANDOM 只在这里）
        → 在草稿上应用 EFFECTS
        → 重新推导规则与视图
        → 检查全部约束
        → 提交（revision+1、追加动作日志、记录 RNG 抽取）
          或 回滚（上述任何一步失败，世界零变化）
```

为什么这么死板？因为"可解释"和"可重放"必须建立在确定的顺序上。用户问"为什么这个操作不能做"，答案永远是 `REQUIRES` 里第一个不满足的目标（`failedGoal`）；问"刚才那次操作到底改了什么"，答案永远是 `diff`；问"重放一遍会不会一样"，因为随机只在 `WHERE` 里发生、失败不消耗随机、提交才记录抽取，所以答案永远是"一样"。

还有一点：**CHALK 没有内置的阶段（PHASE）、没有事件触发、没有定时器。**"战斗结束了吗""这个任务完成了吗"这类状态，要么是数据列（`BattleState.mode = "FINISHED"`），要么是规则推出来的（`BattleOver`）；要推进状态，就写一条命令。没有魔法。

## 7.1 操作的结构

```chalk
OPERATION BuyItem(player: Int, item: Int, quantity: Int) {
    REQUIRES {
        Player(player, _, gold)
        Item(item, _, price)
        quantity > 0
        gold >= price * quantity
    }
    WHERE {
        total = price * quantity
    }
    EFFECTS {
        set Player(player).gold = gold - total
        add Inventory(player, item, quantity)
    }
}

COMMAND buy(player: Int, item: Int, quantity: Int) -> BuyItem(player, item, quantity)
```

三段都是可选的（但一个什么都不做的操作没有意义）：

- **`REQUIRES`**：前置条件。里面可以写原子、规则/视图原子、比较、`EXISTS`。**所有目标都要有绑定**（不允许引入未绑定变量）；只要无解，就返回 `UNAVAILABLE`，附上 `failedStage` 与 `failedGoal`（第一个不满足的目标）。
- **`WHERE`**：绑定中间值。**只允许 `name = 表达式`**；表达式里可以出现 `RANDOM(lo, hi)`（仅此一处）。绑定按书写顺序求值。
- **`EFFECTS`**：写效果，三种动词：
  - `add T(全列…)`：插入一行（按列声明顺序给全列）；
  - `del T(键列…)`：按键删除一行；
  - `set T(键列…) { col = expr, … }` 或 `set T(键列…).col = expr`：按键更新指定列（键列不能更新）。

参数的类型写在名字后面：`player: Int`、`name: String`，也支持 `Bool`、`Float`、枚举类型（用枚举名作类型）。

## 7.2 可预测的"不可用"

`dry-run` 只求值 `REQUIRES`，不执行 `WHERE`、不抽随机、不改状态、不动日志、不推进 revision。它回答两个问题：能不能做？如果做，会绑定到什么值？

```powershell
# 买得起：Potion 10 金，买 3 个共 30，玩家有 50
node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}'

# 买不起：Sword 100 金，玩家只有 50
node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":2,"quantity":1}'
```

```text
available: buy -> BuyItem
bindings: {"gold":50,"price":10}

UNAVAILABLE (gold >= (price * quantity))
```

第二个命令的退出码是 `2`——`UNAVAILABLE` 不是错误，而是一种业务结果。用 `--json` 调用时，你会看到 `ok:false`、`kind:"unavailable"`、`data.failedStage:"requires"`、`data.failedGoal:"gold >= (price * quantity)"`。

失败目标就是诊断：用户不用猜为什么买不了，答案就在那句话里。

## 7.3 效果与它可能撞上的墙

以 `buy-item` 为例，玩家的 `Inventory` 键是 `(player_id, item_id)`，同一玩家对同一物品只能有一行。已经持有一把剑时再次购买会怎样？

`REQUIRES` 能通过（金币足够、数量为正），然后执行 `set Player.gold = gold - total`，再执行 `add Inventory(1, 2, 1)`——主键已存在 → **`E_EFFECT_KEY_EXISTS`**，整个事务回滚：金币回到购买前，`revision` 不变。

我没有实现 `add or update`（upsert）。这是有意的（ADR-0015）：`add` 就是"新增一行"，撞键就是错。想"数量累加"？要么写一条命令显式地把旧数量读出来、`del` 再 `add` 新数量，要么换一种建模。语言不替你猜。

常见的效果错误：

| 情况 | 错误码 |
|---|---|
| `add` 的键已经存在 | `E_EFFECT_KEY_EXISTS` |
| `set`/`del` 一行都没匹配到 | `E_EFFECT_NO_MATCH` |
| `set`/`del` 按"键"匹配到多行 | `E_EFFECT_MULTI_MATCH` |
| 同一事务里对同一 `(表, 键)` 写了两次 | `E_EFFECT_CONFLICT` |
| `set` 想改键列 | 装载期 `E_SEM_KEY_UPDATE` |
| 写静态表 | 装载期 `E_WRITE_STATIC` |

所有这些错误都发生在事务里，都会**整体回滚**：没有部分生效，没有半条日志，没有 `revision` 变化，RNG 也不消耗。

## 7.4 随机：只在 `WHERE`，只做整数闭区间

`RANDOM(lo, hi)` 返回 `[lo, hi]` 闭区间内的整数（`lo <= hi`，否则 `E_EVAL_RANDOM`）。它**只能出现在 `WHERE` 的绑定表达式里**；在查询、视图、规则、约束、`REQUIRES`、`EFFECTS` 里出现都报 `E_RANDOM_POSITION`。

为什么限制得这么死？为了让随机成为"事务的一部分"而不是"世界的一部分"：抽取发生在 `WHERE`，记录在动作日志的 `rngDraws` 里，随本次提交一起生效；失败回滚时抽取作废，不消耗 RNG 状态；`dry-run` 不抽（但会静态地告诉你这次操作**会不会**抽随机：`wouldDrawRng`）。

PRNG 是确定的 mulberry32：同一个种子和同一串调用，得到的抽取序列完全一样。抽取记为 `{lo, hi, value, stateAfter}`。例子（第 15 章会亲自跑）：

```text
rngDraws = {"lo":0,"hi":10,"value":9,"stateAfter":1851827040}
```

种子默认是 `0` 或由运行环境指定；在 CLI 里用 `--seed 20261227` 固定下来，重放就能对齐。

## 7.5 `COMMAND`：给操作起一个对外的名字

```chalk
COMMAND buy(player: Int, item: Int, quantity: Int) -> BuyItem(player, item, quantity)
```

`COMMAND` 没有执行体，只做参数一对一映射：

- `->` 右侧的每个实参只能是左边命令的参数变量，不能是字面量、表达式、`_`；
- 每个命令参数必须恰好映射一次；
- 参数个数不对 `E_SEM_ARITY`，结构不对 `E_SEM_BAD_COMMAND`，类型不符 `E_TYPE_MISMATCH`。

对外请求优先按 `COMMAND` 的名字解析；兼容按操作名直接请求。为什么要多一层？因为操作名描述"做什么"（`BuyItem`），命令名描述"玩家怎么说"（`buy`）；你的对外 API 可以改动词而不改操作，也可以给同一个操作起多个命令名。

外部调用时：

| 情况 | 错误码 |
|---|---|
| 缺参数 | `E_ARG_MISSING` |
| 参数类型不对 | `E_ARG_TYPE` |
| 参数个数不对 | `E_ARG_ARITY` |
| 未知命令 | `E_COMMAND_UNKNOWN` |

这些都在执行前被拒绝，不产生任何副作用。

## 7.6 写操作的三个安全护栏

**1. `expectedRevision`（乐观锁）。** 每个写请求必须带上你期望的当前 `revision`。如果世界已经被别人推进（`revision` 不一致），返回 `E_STALE_REVISION`，没有任何状态变化。客户端不会替你自动重试——你必须先刷新、重新检查、再提交。

**2. `requestId`（幂等键）。** 幂等键是 `(workspaceId, instanceId, requestId)`：同一个 `requestId`、同一份参数重放，返回第一次的结果，不会执行第二次；同 `requestId` 不同参数报 `E_HOST_DUPLICATE_REQUEST`。

**3. 单写者互斥。** 同一工作区并发写返回 `E_HOST_CONCURRENT_WRITE`；没有多进程写锁，没有事务隔离级别——本地单写者模型（LIM-07）。

一个完整的写操作在 CLI 里长这样（`--request-id` 与 `--expected-revision` 在这里就是护栏）：

```powershell
node src/cli.js execute --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc `
  --command buy --args '{"player":1,"item":1,"quantity":3}' `
  --expected-revision 0 --request-id buy-1 --save-out saves/buy.save.json
```

返回里你应该关注：`status: "committed"`、`diff`（按表分组 `added`/`removed`/`changed`）、`rngDraws`、`revisionBefore`/`revisionAfter`。

## 7.7 用规则做前检查：`analyze.explainUnavailable`

当 `REQUIRES` 不满足时，除了 `failedGoal`，引擎还能把这个失败解释出来：

```powershell
node src/cli.js explain --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc `
  --command buy --args '{"player":1,"item":2,"quantity":1}'
```

它会返回同一个首个失败目标和相关引用（`citations`）。永远不要把解释接口的"解释"当作"证明"——证明是第 13 章的 `prove`。

## 动手

完整走一遍 `examples/buy-item` 的正例和回滚：

```powershell
node src/cli.js dry-run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}'
node src/cli.js run --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --command buy --args '{"player":1,"item":1,"quantity":3}' --execute --expected-revision 0 --request-id buy-1 --save-out saves/buy-test.json
node src/cli.js query --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --query "SELECT player, item, quantity FROM Owned" --save-in saves/buy-test.json
```

再试一次重复购买同一物品（`item:1` 已经在背包里）——观察 `E_EFFECT_KEY_EXISTS` 与回滚后的状态。用完把 `saves/buy-test.json` 删掉。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 参数缺失 / 类型不对 / 个数不对 | `E_ARG_MISSING` / `E_ARG_TYPE` / `E_ARG_ARITY` | 外部调用参数校验 |
| 未知命令 | `E_COMMAND_UNKNOWN` | 命令名不存在 |
| `REQUIRES` 无解 | `UNAVAILABLE`（`kind:"unavailable"`） | 业务结果，非错误；带 `failedGoal` |
| `REQUIRES` 有多个绑定 | `E_AMBIGUOUS_BINDING` | 同名变量可被多组绑定且不一致 |
| `REQUIRES` 里变量未绑定 | `E_SEM_UNBOUND` | 目标里的变量必须有来源 |
| `WHERE` 里重绑已有变量 | `E_SEM_REBIND` | 已绑定变量不得重新绑定 |
| 在 `WHERE` 以外用 `RANDOM` | `E_RANDOM_POSITION` | 随机只能在 `WHERE` |
| `RANDOM` 区间非法（`lo > hi`） | `E_EVAL_RANDOM` | `lo <= hi` |
| `set` 改键列 | `E_SEM_KEY_UPDATE` | 改键只能 `del` + `add` |
| 提交前违反约束 | `E_INVARIANT` | 整体回滚 |
| `expectedRevision` 不是当前值 | `E_STALE_REVISION` | 乐观锁冲突；不自动重试 |
| 同 `requestId` 不同参数 | `E_HOST_DUPLICATE_REQUEST` | 幂等键冲突 |
| 并发写 | `E_HOST_CONCURRENT_WRITE` | 单写者模型 |
| 命令映射不合法 | `E_SEM_BAD_COMMAND` / `E_SEM_ARITY` / `E_TYPE_MISMATCH` | 检查 `COMMAND` 定义 |
| `COMMAND` 与 `OPERATION` 同名 | `E_SEM_DUPLICATE` | 顶层命名空间唯一 |

## 练习

1. 给 `buy-item` 加一个操作 `Restock(item: Int, amount: Int)`——等等，`Item` 是静态表，想改它会发生什么？如果确实要"补货"，该怎么建模？
2. 写一个带随机的操作 `Gamble(hero: Int)`：押 1 金掷 `RANDOM(1, 6)`，掷出 6 赢 5 金，否则输掉 1 金。注意随机只能抽一次；想一想怎么在 `WHERE` 里只抽一次并复用。
3. 下面这条命令为什么会在装载期被拒？`COMMAND bad(a: Int, b: Int) -> Op(a, a)`。
4. 如果一次 `execute` 返回了 `E_STALE_REVISION`，你的客户端应该怎么做？为什么不能让引擎替你重试？

---

# 第三部 查询与视图

# 第 8 章 查询（SELECT）：向世界提问

> 查询是纯的：它读表、读规则关系、读视图，算出一张**集合**结果，然后原样离开。不写、不抽随机、不推进 revision。

## 设计者手记

查询语言我直接借了 SQL 的外形，但砍掉了三样东西：**NULL**、**重复行**、**顺序承诺**。

没有 NULL，是因为第 3 章说过理由：缺失就是"没有这一行"，三值逻辑会把每一条规则、每一个 `WHERE` 都变成一本糊涂账。没有重复行，是因为 CHALK 的一切——表、规则关系、视图——都是关系，关系就是集合；`SELECT` 默认去重，`DISTINCT` 只是把意图写得再明白一点。不承诺顺序，是因为顺序意味着开销和不确定性；要顺序，就显式写 `ORDER BY`，而且我给了它一个**全序**：键全相同时按完整结果行决胜，所以排序结果跨平台逐字节一致。

还有一条铁律：**`LIMIT` 必须和 `ORDER BY` 一起出现**。没有排序的"前 N 行"是没有意义的——你拿到的是哪个前 N 行？我不想让用户写出自己都解释不了的查询。

## 8.1 查询管道的十个阶段

一条查询严格按这个顺序求值：

```
FROM（表 / 规则关系 / 视图 / 派生表）
  → JOIN … ON（内连接）
  → WHERE（为真的行保留）
  → 分组 / 聚合
  → HAVING
  → 投影（SELECT 列表）
  → 分支内去重（SELECT 恒为集合语义）
  → UNION 去重合并
  → ORDER BY
  → LIMIT
```

记住这个顺序，大多数"为什么这里不能写聚合""为什么这个别名不认"的疑惑都会自己消散。

## 8.2 基本查询

```chalk
SELECT id, name, price FROM Item ORDER BY id ASC
SELECT * FROM Item WHERE price <= 50 ORDER BY price DESC, id ASC
SELECT i.name, i.price FROM Item AS i ORDER BY i.id ASC
```

- `FROM` 的来源可以是表、规则关系、视图或派生表；可以给它起别名（`Item AS i` 或 `Item i`）。
- 列引用可以写裸列名 `price`，也可以写限定名 `i.price`。多来源下裸列名有歧义 → `E_SEM_UNDEFINED`。
- `SELECT *` 展开所有来源列，**结果列名不带表前缀**；展开后重名 → `E_SEM_DUPLICATE`。多来源同名列时请显式列出并取别名。
- 派生表**必须有别名**：`FROM (SELECT kind, SUM(price) AS total FROM Sale GROUP BY kind) AS t`。
- 字段别名：`SELECT price * 2 AS double_price FROM Item`；`AS` 可省略，但也建议写上。
- `WHERE` 必须是 `Bool`：`WHERE` 里只有表达式，没有 `=` 的比较赋值；`=` 是相等比较（不是赋值）。

## 8.3 连接

```chalk
SELECT p.name, inv.quantity
FROM Player AS p
JOIN Inventory AS inv ON p.id = inv.player_id
WHERE inv.quantity > 0
ORDER BY p.id ASC, inv.item_id ASC
```

只有**内连接** `JOIN … ON`：`ON` 必须是 `Bool` 表达式，不匹配的行两边都不出现。没有 `LEFT`/`RIGHT`/`FULL` 外连接——因为外连接一定会产生 NULL，而我们没有 NULL。

## 8.4 聚合与分组

聚合函数只有五个：

| 聚合 | 结果类型 | 空集 | 实参 |
|---|---|---|---|
| `COUNT(*)` / `COUNT(expr)` | `Int` | `0` | `*` 仅 `COUNT` 可用 |
| `SUM(expr)` | 同实参（`Int`/`Float`） | `0` | 只能数值 |
| `PRODUCT(expr)` | 同实参（`Int`/`Float`） | `1` | 只能数值 |
| `MIN(expr)` / `MAX(expr)` | 同实参（`Int`/`Float`） | `E_EVAL_EMPTY_MINMAX` | 只能数值 |

没有 `AVG`：平均值依赖浮点舍入，会破坏确定性，v0.1 不提供。

聚合只允许出现在查询最外层的 **`SELECT` 列表、`HAVING`、`ORDER BY`**；出现在 `WHERE`、`JOIN ON`、`GROUP BY`、聚合实参内部、规则、约束、操作里，一律 `E_SEM_AGG_POSITION`。

```chalk
SELECT kind, COUNT(*) AS n, SUM(price) AS total
FROM Sale
GROUP BY kind
HAVING COUNT(*) >= 1
ORDER BY kind ASC
```

这在上面的 `Sale` 数据上得到：

```text
"a" | 2 | 30
"b" | 1 | 5
```

**分组规则**（违反报 `E_SEM_AGG_GROUP`）：

- 有 `GROUP BY` 时，`SELECT`/`HAVING`/`ORDER BY` 里任何**不在聚合实参内**的列，必须与某个 `GROUP BY` 项解析到同一来源、同一结构。
- 没有 `GROUP BY` 的聚合查询是"全表一组"：`SELECT`/`HAVING`/`ORDER BY` 里**不得出现任何列引用**（聚合实参内除外）。
- `HAVING` 只能出现在聚合查询里，必须是 `Bool`。
- `GROUP BY` 和 `HAVING` **看不到 `SELECT` 别名**（按来源列解析，引用别名报 `E_SEM_UNDEFINED`）；只有 `ORDER BY` 会优先解析输出别名。

几条静态与运行期的反例（用上面的 `Sale` 表）：

```text
SELECT id AS i FROM Sale LIMIT 2
  → E_SEM_LIMIT_ORDER（LIMIT 必须配 ORDER BY）

SELECT kind, id FROM Sale GROUP BY kind
  → E_SEM_AGG_GROUP（id 既不在聚合里，也不在分组键里）

SELECT MIN(price) AS m FROM Sale WHERE price > 100
  → E_EVAL_EMPTY_MINMAX（空集上求值了 MIN）

SELECT COUNT(*) AS n, SUM(price) AS s, PRODUCT(price) AS p FROM Sale WHERE price > 100
  → 0 | 0 | 1（无 GROUP BY 的空集聚合返回一行）
```

最后一条值得多看一眼：`COUNT=0`、`SUM=0`、`PRODUCT=1`——加法单位元与乘法单位元，这是"空无一物"的正确数学回答。如果这一行真的求值到 `MIN`/`MAX`，不返回部分结果，直接报 `E_EVAL_EMPTY_MINMAX`。

## 8.5 UNION

`UNION` 把多个 `SELECT` 分支合并成一个结果，**去重**（没有 `UNION ALL`）：

```chalk
SELECT id AS x FROM Sale WHERE id = 1
UNION
SELECT id AS x FROM Sale WHERE id = 2
ORDER BY x ASC
```

结果列名取第一个分支；各分支列数必须相同（否则 `E_SEM_ARITY`），同位置类型必须相同或同为数值（`Int` + `Float` 提升为 `Float`，否则 `E_TYPE_MISMATCH`）。各分支**不得自带** `ORDER BY`/`LIMIT`（`E_PARSE_UNEXPECTED`）；`UNION` 整体的 `ORDER BY` 只能引用输出列名。

## 8.6 子查询

四种形态：

| 形态 | 写法 | 静态要求 | 运行期 |
|---|---|---|---|
| 标量子查询 | `(SELECT …)` 作表达式 | 恰 1 列，否则 `E_SEM_SUBQUERY` | 恰 1 行 1 列，0 行或多行 → `E_EVAL_SUBQUERY`（无 NULL，不取首行） |
| `IN (子查询)` | `x IN (SELECT …)` | 子查询恰 1 列且类型可比较 | 空集为假；`NOT IN` 取反（空集为真） |
| `EXISTS (子查询)` | `EXISTS (SELECT …)` | 结果 `Bool`，列数不限 | 有行即真 |
| 派生表 | `FROM (SELECT …) AS t` | 别名必填、列名唯一 | 当作一张临时关系 |

`IN` 还可以用值列表：`x IN (1, 2, 3)`，列表不能为空（`E_SEM_ARITY`）。

**相关子查询**：子查询里可以引用外层来源的列，内层同名别名会遮蔽外层。每外层行求值一次——这是少数"看起来像逐行"的地方，但它仍然是纯的。

```chalk
SELECT k.id AS wallet,
       (SELECT COUNT(*) FROM Cart AS c WHERE c.wallet = k.id) AS items
FROM Wallet AS k
ORDER BY wallet ASC
```

```text
1 | 2
2 | 1
```

**限制**：`FROM`/`JOIN` 里的派生表不能用外层引用（`E_SEM_SUBQUERY`）；规则、约束、操作表达式里的子查询必须**非相关**（不能引用规则变量或操作参数，否则 `E_SEM_SUBQUERY`）。

```chalk
-- 每个钱包里是否有 kind = "a" 的商品
SELECT c.wallet
FROM Cart AS c
WHERE c.sale IN (SELECT s.id FROM Sale AS s WHERE s.kind = "a")
ORDER BY c.wallet ASC
```

```text
1
2
```

## 8.7 ORDER BY 与 LIMIT

- `ORDER BY` 每项 `表达式 [ASC|DESC]`，多项用逗号分隔，默认 `ASC`。
- 排序规则：数值按大小（`Int` 与 `Float` 按数值比）；`String` 按 Unicode 码点；`Bool` 按 `false < true`；枚举按声明顺序。
- 键全相同时，按**完整结果行升序**决胜——排序是全序、稳定的，同一查询在任何平台上结果一致。
- `LIMIT n` 必须在 `ORDER BY` 之后；`n >= 0`，`n = 0` 返回 0 行；`LIMIT` 不带 `ORDER BY` 报 `E_SEM_LIMIT_ORDER`。
- 没写 `ORDER BY` 时，结果仍按完整行升序输出，但这是实现细节，**不是语义承诺**；需要确定顺序就写 `ORDER BY`。

## 8.8 查询的边界

| 有 | 没有 |
|---|---|
| 内连接、`WHERE`、分组、聚合、`HAVING`、`UNION`、子查询、相关子查询、`ORDER BY`、`LIMIT` | `NULL`、外连接、窗口函数、`WITH`/CTE、`INTERSECT`/`EXCEPT`、`UNION ALL`、`AVG`、`LIKE`/`BETWEEN`/`IS` |
| `SELECT DISTINCT`（与默认同义） | 位置序号排序（`ORDER BY 1`）、参数化查询 `$param` |
| 纯读、集合语义 | 随机、写入、调用操作 |

规模上限：求值步数 `evalLimit` 默认 200000，超过报 `E_EVAL_LIMIT`；单次查询结果总行数上限 100000，超过同样 `E_EVAL_LIMIT`。默认预算下链式传递闭包约 66 条边、10 万行单表扫描/聚合即超限，更大规模需调高 `evalLimit` 或拆分输入。经 Host API 返回时分页（默认 100 行、最大 1000 行），带 `truncated` 与 `nextCursor`；`elapsedMs` 是本次耗时，不参与确定性断言。

## 动手

把 8.4–8.6 的四条查询依次跑一遍（需要 `m-query` 的表与内容包）：

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT kind, COUNT(*) AS n, SUM(price) AS total FROM Sale GROUP BY kind HAVING COUNT(*) >= 1 ORDER BY kind ASC"
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT c.wallet FROM Cart AS c WHERE c.sale IN (SELECT s.id FROM Sale AS s WHERE s.kind = \"a\") ORDER BY c.wallet ASC"
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT k.id AS wallet, (SELECT COUNT(*) FROM Cart AS c WHERE c.wallet = k.id) AS items FROM Wallet AS k ORDER BY wallet ASC"
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT COUNT(*) AS n, SUM(price) AS s, PRODUCT(price) AS p FROM Sale WHERE price > 100"
```

（PowerShell 里 JSON 风格的转义字符串：`\"a\"` 在双引号参数中写作 `` `"a`" `` 或改用单引号包裹整个查询。）

## 常见错误

| 报错 | 错误码 | 原因 |
|---|---|---|
| `LIMIT` 没有 `ORDER BY` | `E_SEM_LIMIT_ORDER` | 必须同时写 |
| 分组查询里出现非分组列 | `E_SEM_AGG_GROUP` | 加进 `GROUP BY` 或包进聚合 |
| 聚合写在 `WHERE`/`ON`/`GROUP BY` | `E_SEM_AGG_POSITION` | 聚合只能在最外层 `SELECT`/`HAVING`/`ORDER BY` |
| `HAVING` 用在非聚合查询上 | `E_SEM_AGG_GROUP` | 加聚合或去掉 `HAVING` |
| 空集上求值 `MIN`/`MAX` | `E_EVAL_EMPTY_MINMAX` | 空集用 `COUNT`/`SUM`/`PRODUCT`，或先判存在 |
| 标量子查询 0 行或多行 | `E_EVAL_SUBQUERY` | 修查询让它恰 1 行，或用 `COUNT` 聚合子查询 |
| 标量子查询不是 1 列 | `E_SEM_SUBQUERY` | 选 1 列 |
| `UNION` 分支列数/类型不一致 | `E_SEM_ARITY` / `E_TYPE_MISMATCH` | 对齐列数与类型 |
| 分支内写 `ORDER BY` | `E_PARSE_UNEXPECTED` | 排序只能写在 `UNION` 整体之后 |
| `SELECT *` 或派生表列重名 | `E_SEM_DUPLICATE` | 显式取别名 |
| 裸列名在多个来源中歧义 | `E_SEM_UNDEFINED` | 写限定名 `t.col` |
| `<`/`>` 比较 `String`/`Bool` | `E_TYPE_MISMATCH` | 大小比较只对数值；字符串用 `=`/`<>` |
| 查询里写 `RANDOM` | `E_RANDOM_POSITION` | 查询纯函数，不抽随机 |
| 结果太大/步数太多 | `E_EVAL_LIMIT` | 加条件收窄，或拆查询 |
| 数值溢出/除零 | `E_EVAL_OVERFLOW` / `E_EVAL_DIV_ZERO` | 检查算式 |

## 练习

1. 用 `Sale`/`Wallet`/`Cart` 写一条查询：每个钱包花了多少钱（把 `Cart` 和 `Sale` 连接，按钱包求和）。没有消费记录的钱包会出现在结果里吗？为什么？如果要出现，怎么改？
2. 写一条查询返回 `price` 最高的商品的 `id`，要求结果恰好一行。试着不写 `LIMIT`，而是用子查询 + 聚合。
3. 判断哪些写法能通过静态检查、哪些会报错，并说明错误码：
   - `SELECT kind, COUNT(*) AS n FROM Sale GROUP BY kind HAVING n > 1`
   - `SELECT kind FROM Sale GROUP BY kind ORDER BY n ASC`（假设 `n` 是某别名）
   - `SELECT id FROM Sale WHERE COUNT(*) > 1`
4. 为什么没有 `AVG`？如果你现在就要平均值，用现有聚合怎么算？

---

# 第 9 章 视图（VIEW）：给查询起个名字

> 视图是一条命名的查询。它长得像表，行为也像表——只读，每次被引用时都反映"当前世界"。

## 设计者手记

写多了查询，总有几条是反复出现的："每个英雄接了多少悬赏""每件物品还剩多少库存""哪些悬赏是 hard 难度"。我不想在规则、操作、UI 里把同一段 `SELECT` 抄三遍。

视图就是给查询起个名字。但它有一个比"宏"更重要的身份：在引擎的统一依赖图里，**视图和规则关系是同等的节点**——引擎按拓扑序先把规则算到不动点，再算依赖它们的视图；引用视图的规则再往上排。视图还可以递归（用 `UNION` 写基例 + 递归步，按最小不动点求值），这让你能表达 SQL 的递归 CTE 能表达的东西，而不用引入 `WITH RECURSIVE` 这种语法。

还有一条经验：**规则里不能写聚合，但规则可以引用一个聚合视图**。`Near` 和 `ContractCount` 都是这个用法——"每个英雄接了几个悬赏"是一个视图，而规则或查询可以直接把它当表来读。

## 9.1 写法

```chalk
VIEW ContractCount AS
SELECT hero_id AS hero, COUNT(*) AS total
FROM Contract
GROUP BY hero_id;
```

- `VIEW 名字 AS 查询;`
- 视图名进入顶层命名空间；与其他顶层对象重名报 `E_SEM_DUPLICATE`。
- 视图的列 = 查询输出列（名字来自首分支输出列名，必须唯一，否则 `E_SEM_DUPLICATE`）。
- 视图只读。想对视图做 `add`/`set`/`del` 报 `E_SEM_UNDEFINED`（它根本不在可写对象里）。

## 9.2 视图能出现在哪

| 位置 | 写法 |
|---|---|
| 查询的 `FROM` / `JOIN` | `SELECT … FROM ContractCount` |
| `table.read` / `objects.*` | `table.read name=ContractCount`；`objects.list` 中 `kind` 为视图 |
| 别的视图 | `FROM ContractCount` |
| 规则的原子 | `ContractCount(hero, n)` 按列位置一一对应 |
| `REQUIRES` / `WHERE` 的原子 | 同上 |
| 别的规则/视图的子查询 | 可以（注意递归环的限制） |

上面 `ContractCount` 在酒馆模型里可以这样用：

```text
SELECT hero, total FROM ContractCount ORDER BY hero ASC
→ 2 | 1
```

（只有英雄 2 接了悬赏，1 条。）

## 9.3 求值时机：一次求值，同一上下文共享

- **非递归视图**按依赖拓扑序求值一次，结果缓存于本次求值上下文；同一视图在同一次查询/同一次事务提交前的重算中共享同一结果。
- 依赖规则关系的视图，一定在**相应规则不动点收敛之后**才求值一次——不会对规则/视图的中间状态求值，也不会把中间结果并进去。
- 视图求值发生在每次查询、每次 `dry-run`/`execute` 的"重新派生"阶段，所以它永远反映"当前时刻"的数据。

来看一个聚合视图，它建立在递归规则关系 `Path` 之上：

```chalk
TABLE Edge { a Int  b Int  KEY (a, b) }
SAVE TABLE Seed { n Int PRIMARY KEY }

RULE Path(x, y) { Edge(x, y) }
RULE Path(x, y) { Path(x, z), Edge(z, y) }

VIEW Near AS
SELECT p.x AS a, COUNT(*) AS cnt
FROM Path AS p
GROUP BY p.x;
```

内容包 `Edge: (1, 2), (2, 3), (3, 4), (10, 11);`，查询：

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT a, cnt FROM Near ORDER BY a ASC"
```

```text
a:Int | cnt:Int
1 | 3
2 | 2
3 | 1
10 | 1
rows: 4/4 revision=0
```

读法：从 1 可达 2、3、4（3 个），从 2 可达 3、4（2 个），从 3 可达 4（1 个），从 10 可达 11（1 个）。

## 9.4 递归视图

视图引用自己（或互相引用）时，必须全部满足：

1. **顶层是 `UNION`**，并且**第一个分支不引用环内任何视图**（基例）；
2. 整个查询（含子查询）**不得**出现聚合、`EXISTS`/`NOT EXISTS`、`NOT IN`、`NOT` 一元、或引用环内视图的标量子查询；
3. 顶层**不得**有 `ORDER BY`/`LIMIT`（要排序在外面排）。

违反任一条报 `E_SEM_VIEW_RECURSION`。求值按最小不动点：每轮把各分支结果并入，直到没有新行；超过步数上限报 `E_EVAL_LIMIT`。

一个不用规则、只用视图写可达性的例子：

```chalk
TABLE Edge {
  a Int
  b Int
  KEY (a, b)
}

VIEW Reach AS
  SELECT a AS src, b AS dst FROM Edge
  UNION
  SELECT r.src AS src, e.b AS dst FROM Reach AS r JOIN Edge AS e ON r.dst = e.a;
```

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT src, dst FROM Reach WHERE src = 1 ORDER BY dst ASC"
```

```text
src:Int | dst:Int
1 | 2
1 | 3
1 | 4
rows: 3/3 revision=0
```

**规则和视图不能在同一个环里。** 规则 `X` 依赖视图 `V`、视图 `V` 又依赖规则 `X`，这类混环报 `E_SEM_VIEW_RECURSION`——只允许纯规则环或纯视图环。要递归就选一种写清楚。

## 9.5 用视图把小规则组合起来

第 15 章的酒馆里，`HardDone(hero)` 是一个规则："这位英雄完成过至少一个困难（`@hard`）悬赏"。同样的意思也可以用视图表达：

```chalk
VIEW HardDoneView AS
SELECT DISTINCT c.hero_id AS hero
FROM Contract AS c
JOIN Bounty AS b ON b.id = c.bounty_id
WHERE b.difficulty = @hard AND c.turns > 0
```

规则版本（`HardDone`）和视图版本（`HardDoneView`）的结果应当一致；你可以把它们并排查一下，当作对自己理解的一次对账：

```text
SELECT hero FROM HardDone ORDER BY hero ASC       → 2
SELECT hero FROM HardDoneView ORDER BY hero ASC   → 2
```

选择建议：需要被别的规则/约束/`REQUIRES` 当原子用时写规则；需要聚合、排序、连接、子查询时写视图；两者可以互相引用（只要不形成混环）。

## 动手

1. 把 9.4 的 `Reach` 和 9.3 的 `Path` 分别跑一遍，比较两种写法。
2. 在 9.4 的 `Reach` 顶层加 `LIMIT 5`，跑 `validate`，看错误码。
3. 写一个视图 `ByDifficulty`：按 `difficulty` 分组统计 `Bounty` 的条数与最高奖励（`MAX(reward)`），按 `difficulty` 排序。
4. 在 `m-rule` 模型里用 `objects --kind view` 看看有哪些视图对象。

## 常见错误

| 报错 | 错误码 | 原因 |
|---|---|---|
| 视图与规则混环 | `E_SEM_VIEW_RECURSION` | 只允许纯规则环或纯视图环 |
| 递归视图不满足条件（非 `UNION`、首分支自引用、含聚合/否定、顶层排序/截断） | `E_SEM_VIEW_RECURSION` | 按 9.4 改写 |
| 递归视图迭代超限 | `E_EVAL_LIMIT` | 递归无界或数据过大 |
| 视图名与其他顶层对象重名 | `E_SEM_DUPLICATE` | 顶层命名空间唯一 |
| 视图输出列重名 | `E_SEM_DUPLICATE` | 首分支输出列名必须唯一 |
| 写视图（`add`/`set`/`del`） | `E_SEM_UNDEFINED` | 视图只读 |
| 视图里的查询有错 | 同第 8 章 | 视图只是命名查询 |

## 练习

1. 写一个视图 `RichHero`：`Hero` 里 `gold >= 100` 的英雄。再写一条规则 `CanAffordBig(hero, bounty)` 引用它（列按视图列顺序传参）。
2. 用递归视图写"某点到所有点是否可达"的 `Reach`，并让它排除"起步为 0 步"的情况（提示：基例只取边）。
3. 为什么递归视图必须"首分支不引用环内视图"？如果不要求这一条，最小不动点会从哪里开始？
4. 在酒馆模型里，把 `HardDone` 改写成视图（不写规则），再写一条查询验证结果相同。

---

# 第四部 元语言与模板

# 第 10 章 模块（MODULE / IMPORT / EXPORT）：把系统拆成文件

> 一个 `.chalk` 文件可以是一个模块；模块可以导入别的模块。跨模块能共享的东西，在 v0.1 里只有一样：**模板**。

## 设计者手记

单文件系统写到最后总会分成几块：物品与类型、战斗、任务、通用组件……我不想让 CHALK 变成"一个文件走天下"，也不想引入包管理器、版本约束、命名空间嵌套这些重型机制。

所以 R3 的模块系统只做了一件最朴素的事：**文件级依赖 DAG + 模板导出**。为什么不导出表、规则、视图？因为表名、规则名一旦跨模块"合并命名空间"，重名、遮蔽、顺序就成了新的语义面。我选择更窄的路（R3 冻结口径）：**模块的顶层声明只属于本模块；模块之间协作的方式是——你导出模板，我 `APPLY` 它，生成的声明落在我的模块里**。这样跨模块的东西在语义上永远只是"一份普通声明"，没有第二次命名空间合并。

## 10.1 模块头

```chalk
MODULE lib
```

- 每个模块文件**至多一条** `MODULE`，且必须在所有声明与 `IMPORT` 之前；否则 `E_PARSE_UNEXPECTED`。
- 省略也行：入口文件缺省名为 `main`，被导入的文件缺省用文件名。
- 模块名不参与名字解析（不是命名空间前缀），它只用于诊断和归属记录。

## 10.2 导入

```chalk
IMPORT "lib.chalk"
IMPORT "components/stat.chalk" AS stat
```

- 路径必须是**字符串字面量**，相对**当前文件所在目录**解析；不能越出装载根（`E_MODULE_IMPORT`）；不能导入内容包（`E_MODULE_IMPORT`）。
- `AS 别名` 只作记录，不影响导出合并语义。
- 同一个文件被多条 `IMPORT` 指向时只装载一次（按规范化相对路径去重）。
- 模块依赖是有向图；**出现环**（含自导入）报 `E_MODULE_CYCLE`。诊断定位在触发环的那条 `IMPORT` 上，`related` 里给出环上各节点的 `IMPORT` 位置（`{ kind: 'import-cycle', file, line, col }`），从哪绕回来一目了然。
- 装载顺序是导入语句的后序（被导入者先处理），与声明书写顺序无关。

## 10.3 导出

```chalk
EXPORT Counter
EXPORT Counter, Cap
```

- `EXPORT` 列出的名字必须是本模块里真实存在的 `TEMPLATE`，否则 `E_MODULE_EXPORT`（定位在 `EXPORT` 行）。
- 模板名在**整个装载图里全局唯一**，跨模块重名与同模块重名同一个错误：`E_SEM_DUPLICATE`（定位在后一份声明，`related` 指向前一份声明）。
- 可见性规则：
  - 模块 `M` 可以 `APPLY` 模板 `T`，当且仅当 `T` 属于 `M`，或者 `T` 被导出。
  - 被导出的模板对装载图里**所有**模块可见（传递可见，不要求直接 `IMPORT`）。
  - 未导出的模板只能被自己的模块使用；别的模块 `APPLY` 它报 `E_TEMPLATE_UNDEFINED`。
- **只有模板**能跨模块。顶层的表、规则、视图、操作、命令都不跨模块可见；跨模块共享一段"模型"，标准做法是把它写成模板。

## 10.4 展开后的归属

- 模块顶层 `APPLY T(…)` 生成的声明**归属于调用方模块**，`span` 指向调用点（`span.file` 是写 `APPLY` 的那个文件）。
- 模板体内嵌套 `APPLY U(…)` 生成的声明归属于**最外层调用方模块**。
- 所以：`lib.chalk` 导出 `Counter` 模板，`main.chalk` 写 `APPLY Counter(Hits, HitsCap, 5)`，你得到的 `Hits` 表和 `HitsCap` 约束在 `main` 模块里，就像你在 `main.chalk` 里亲手写的一样——不，是**真的**被展开成了普通声明。

## 10.5 装载阶段顺序

```
读文件 → 词法 → 语法（module AST）
  → 模块装载（DAG、环检测）            [E_MODULE_*]
  → 模板表构建（重名、导出校验）
  → 模板展开（顶层 APPLY + 模板体 APPLY） [E_TEMPLATE_*]
  → 展开后的单一「模块 AST + 合并声明」
  → 既有 loadModel 全量 sema / 依赖图
```

解释器**看不到**模板。它看到的是展开后的普通系统。内容包不参与模板展开，也不能 `IMPORT`/`APPLY`。

## 10.6 一个两文件的最小模块图

`lib.chalk`：

```chalk
MODULE lib
EXPORT Counter

TEMPLATE Counter($tbl, $capRule, $cap)
BEGIN
  SAVE TABLE $tbl {
    id Int PRIMARY KEY
    n Int
  }
  CONSTRAINT $capRule {
    $tbl(_, n),
    n > $cap
  }
END
```

`main.chalk`：

```chalk
MODULE app
IMPORT "lib.chalk"

APPLY Counter(Hits, HitsCap, 5)

OPERATION Inc() {
  REQUIRES { Hits(1, n) }
  WHERE { next = n + 1 }
  EFFECTS { set Hits(1) { n = next } }
}

COMMAND inc() -> Inc()
```

`hits.chalkc`：

```chalkc
CONTENT PACK "counter" VERSION 1;
Hits: (1, 0);
```

```powershell
node src/cli.js validate --system main.chalk --content hits.chalkc
node src/cli.js objects  --system main.chalk --content hits.chalkc
```

```text
valid: true
tables: static=0, save=1; rules=0/0; constraints=1; operations=1; commands=1; strata=1
contentPack: counter v1

[command] inc - -> Inc
[constraint] HitsCap - 2 个目标
[operation] Inc - ()
[save-table] Hits - 2 列 · KEY(id)
total: 4
```

注意 `Hits` 和 `HitsCap` 的名字**没有**任何模板后缀——它们是 `$tbl`、`$capRule` 参数注入的名字，属于调用方。至于模板内部自己起的名字会被怎么处理，是下一章的主题。

## 常见错误

| 报错 | 错误码 | 原因 |
|---|---|---|
| `MODULE` 不在首条 / 写了两条 | `E_PARSE_UNEXPECTED` | 补正模块头位置 |
| `IMPORT` 路径不存在、越出装载根、不是字符串字面量、导入内容包 | `E_MODULE_IMPORT` | 检查路径与边界 |
| 模块导入环（含自导入） | `E_MODULE_CYCLE` | 拆环；看 `related` 里的环上节点 |
| `EXPORT` 的名字不是本模块模板 | `E_MODULE_EXPORT` | 先 `TEMPLATE` 后 `EXPORT` |
| 跨模块重名模板 | `E_SEM_DUPLICATE` | 模板名全局唯一 |
| `APPLY` 了未导出/不存在的模板 | `E_TEMPLATE_UNDEFINED` | 导出它，或改成同模块 |
| 模板体内写 `IMPORT`/`MODULE`/`EXPORT` 或嵌套 `TEMPLATE` | `E_PARSE_UNEXPECTED` | 模板体只允许语言声明与 `APPLY` |
| 以为别的模块能直接用你的表 | 运行时/装载期 `E_SEM_UNDEFINED` | 顶层声明不跨模块；用模板生成 |

## 练习

1. 把第 10.6 的 `Counter` 拆成三个模板：`Table`（建表）、`Cap`（建上限约束）、`Counter`（内部 `APPLY` 前两个）。验证 `main.chalk` 里只需要 `APPLY Counter(…)`。
2. 写 `a.chalk` 导入 `b.chalk`、`b.chalk` 又导入 `a.chalk`，跑 `validate`，看 `E_MODULE_CYCLE` 的 `related` 内容。
3. 去掉 `lib.chalk` 里的 `EXPORT Counter`，`validate` 会报什么？为什么这个错误发生在装载期而不是运行期？
4. 为什么 v0.1 不让模块导出普通规则？请用"跨模块表/规则命名空间合并"的困难来解释。

---

# 第 11 章 模板（TEMPLATE / APPLY）：写一次，生成很多次

> 模板不是函数，不是宏，不是字符串拼接。它是**装载期的结构化替换**：`$参数` 被换成你写的标识符或字面量，生成物经过卫生改名成为普通声明，然后交给完整语义分析。

## 设计者手记

模板引擎是我对"元语言"这件事的回答：我要能写"一个带上限的计数器""一个有血量有攻防的角色"这种**模型骨架**，而不是复制粘贴十遍。

我立了两条硬规矩。第一，**模板只能生成语言构造**——它的身体里只允许表、类型、枚举、视图、规则、约束、操作、命令和 `APPLY`，不能访问文件、网络、时间、随机，不能读数据。模板是纯粹的语法层能力，解释器永远看不到它。第二，**模板是结构替换，不是文本宏**——`$p` 只能占据"标识符位置"或"表达式位置"，不能拼出 `Foo_$p` 这种半个名字，也不能把一段文本塞进语法缝隙。这牺牲了一点点"万能宏"的灵活性，换来的是：模板写出来的东西百分之百过得了静态检查，报错定位永远指向 `APPLY` 调用点。

还有卫生改名。模板内部自己起的名（表、规则、约束、视图、枚举值……）会被改名为 `<原名字>__<模板名>_<序号>`；而通过 `$参数` 传进来的名字不改。这样你 `APPLY` 两次同一个模板，它们各自的内部辅助表不会撞名；调用方自己也有一张叫 `Helper` 的表，也不会被模板"偷进去"。

## 11.1 模板声明

```chalk
TEMPLATE 名称($p1, $p2, …)
BEGIN
  …模板语句…
END
```

- 形参表可以为空 `()`；形参名重复 → `E_SEM_DUPLICATE`。
- 模板体内允许的语句：`TYPE`、`ENUM`、`TABLE`、`VIEW`、`RULE`、`CONSTRAINT`、`OPERATION`、`COMMAND`、`APPLY`。其他（`MODULE`/`IMPORT`/`EXPORT`、嵌套 `TEMPLATE`、裸查询、裸表达式）一律 `E_PARSE_UNEXPECTED`。
- 模板体内凡"标识符位置"都可以写 `$p`；直接写死的标识符也合法，按卫生规则成为**私有名字**。
- `$name` 只允许出现在模板体内。模块顶层或内容包里出现 `$name` 报 `E_PARSE_UNEXPECTED`。
- 形参没有用到：允许。

## 11.2 应用模板

```chalk
APPLY Counter(Hits, HitsCap, 5)
```

- 可以写在模块顶层（声明之间），也可以写在模板体内。
- 实参只有两种形态：**标识符**（如 `Hits`）或**字面量**（整数、浮点、字符串、`true`/`false`、`@枚举`，以及负数值字面量 `-3`）。
- 实参空表 `()` 合法。
- 展开先于一切语义分析，所以 `APPLY` 写在声明前、声明后都一样。

## 11.3 参数替换：两种位置、两种实参

| `$p` 出现的位置 | 实参是标识符 | 实参是字面量 |
|---|---|---|
| **名称位置**：类型/枚举名、枚举值、表名、列名、键列引用、规则名、规则头变量、视图名、约束名、操作名、操作形参名、命令名、目标谓词名、`APPLY` 目标模板名、嵌套模板实参 | 替换为标识符（原样） | **`E_TEMPLATE_ARG`** |
| **表达式位置**：`$p` 作为主表达式 | 按上下文：列上下文（视图 `SELECT`、查询 `WHERE`/`ORDER BY`/`HAVING`）→ 列引用；其他上下文（规则体、约束体、`ON` 目标点、`IN` 列表、操作条件/效果表达式）→ 变量引用 | 替换为对应字面量 |
| `LIMIT` 位置 | **`E_TEMPLATE_ARG`** | 仅非负整数字面量合法；其他 → `E_TEMPLATE_ARG` |

几条由此推出来的规则：

- 实参**按原样注入**，不做字符串拼接、不二次解析、不代入第二个模板实参再解释。所以 `$p` 不能拼出关键字或表达式片段，`$p` 也不递归求值。
- 模板体里出现未在形参表声明的 `$x` → `E_TEMPLATE_ARG`（消息指明未声明参数）。
- 实参个数与形参个数不一致 → `E_TEMPLATE_ARITY`。
- `APPLY` 的目标模板不存在，或未导出给当前模块 → `E_TEMPLATE_UNDEFINED`。
- `Foo_$p` 这种把 `$p` 与词法片段拼接的写法不支持（`$` 前必须是词法边界），会在词法或解析期自然报错。

## 11.4 卫生改名

- 模板体内**直接书写**的声明名（表/规则/视图/约束/操作/命令/类型/枚举名、枚举值）是"私有名字"，每次展开都被改名：

  ```
  <Orig>__<TemplateName>_<n>
  ```

  `n` 是本次装载内的全局展开序号（从 1 起，每次 `APPLY` 自增）。改名作用于**该次展开生成的全部声明及其内部引用**：表名、列名、规则名、视图名、操作名、命令名、类型名、枚举名、枚举值的引用同步改名。
- 由 `$p` 实参注入的名字**不改名**——调用方写的名字保持原样。
- 由 `$p` 实参注入的字面量（含枚举字面量 `@Red`）**也不改名**：调用方的 `@Red` 永远指调用方作用域的 `Red`，不会被模板内部同名枚举值的新名字捕获。
- 列名、操作形参名、规则头变量这些局部名不改名。
- 如果调用方恰好手工写出 `X__T_1` 并且撞上生成名，属于自担冲突，语义分析报 `E_SEM_DUPLICATE`。

看一个实跑过的例子：

```chalk
MODULE app

TABLE Helper { id Int PRIMARY KEY }

TEMPLATE Box($tbl)
BEGIN
  SAVE TABLE Helper { id Int PRIMARY KEY  v Int }
  SAVE TABLE $tbl { id Int PRIMARY KEY  v Int }
END

APPLY Box(BoxA)
APPLY Box(BoxB)
```

```powershell
node src/cli.js objects --system hygiene.chalk --content empty.chalkc
```

```text
[save-table] BoxA - 2 列 · KEY(id)
[save-table] BoxB - 2 列 · KEY(id)
[save-table] Helper__Box_1 - 2 列 · KEY(id)
[save-table] Helper__Box_2 - 2 列 · KEY(id)
[table] Helper - 1 列 · KEY(id)
total: 5
```

你看到了什么？`Helper` 是调用方自己的静态表，原样保留；模板内部写的 `Helper` 两次展开成了 `Helper__Box_1` 和 `Helper__Box_2`；而通过 `$tbl` 传进去的 `BoxA`、`BoxB` 原样落到了你的模块里。五张表，一个都没撞。

## 11.5 展开的限制

| 限制 | 值 | 超限错误码 |
|---|---|---|
| 模板嵌套 `APPLY` 循环（展开调用栈上再次出现同一模板） | 禁止 | `E_TEMPLATE_CYCLE` |
| 嵌套展开深度（顶层 `APPLY` 记为深度 1） | ≤ 16 | `E_TEMPLATE_DEPTH` |
| 单个模板体的语句（声明 + `APPLY`）数 | ≤ 200 | `E_TEMPLATE_LIMIT` |
| 一次装载经展开生成的顶层声明总数（含模块自身声明与全部展开产物） | ≤ 2000 | `E_TEMPLATE_LIMIT` |

- 四条都在展开期判定，阶段为 `load`。
- 有环优先报 `E_TEMPLATE_CYCLE`（进入第 N+1 次展开前先检查调用栈），没环但超深才报 `E_TEMPLATE_DEPTH`。
- 单模板体语句数在**声明期**就判定（哪怕没被 `APPLY` 也报，定位在 `TEMPLATE` 行）；生成总数超限定位在触发的 `APPLY` 调用点。

## 11.6 生成物等同手写

展开产物进入完整的 `analyzeSystem`：类型、键、视图依赖、分层、聚合规则、操作、命令，全部按前几章的规则检查。所以：

```chalk
APPLY Box(BoxA, Extra)               -- 实参多了 → E_TEMPLATE_ARITY
APPLY Counter(Hits, HitsCap, "5")    -- $cap 用在数值比较里 → 生成物上 E_TYPE_MISMATCH
```

生成物的诊断有如下定位习惯，读报错时很有用：

- `span` 指向 `APPLY` 调用点（模板体内嵌套生成的保持最内层调用点）；
- `message` 以 `模板 <Tpl> 展开产物: …` 开头；
- `related` 里有展开来源链 `{ kind: 'expansion', template, file, line, col }`（由外到内）与模板声明原点 `{ kind: 'template-decl', … }`。

## 11.7 把模板用在酒馆里

把 `Counter` 模板的套路搬到酒馆，可以给每个英雄装一个"等级上限"约束，或者生成一张 `Stock` 表：

```chalk
TEMPLATE Stock($tbl, $capRule, $cap)
BEGIN
  SAVE TABLE $tbl {
    item Int PRIMARY KEY
    qty Int
  }
  CONSTRAINT $capRule {
    $tbl(_, qty),
    qty > $cap
  }
END
```

```text
APPLY Stock(Warehouse, WarehouseCap, 99)
```

展开后你得到 `Warehouse` 表与 `WarehouseCap` 约束——名字是你的，内部没有任何模板痕迹。这就是我想要的：**模板是写给你自己看的便捷，不是运行时世界的一部分**。

## 常见错误

| 报错 | 错误码 | 阶段 | 原因 |
|---|---|---|---|
| `APPLY` 了不存在/未导出的模板 | `E_TEMPLATE_UNDEFINED` | load | 检查导出与名字 |
| 实参个数不对 | `E_TEMPLATE_ARITY` | load | 对齐形参与实参 |
| 名称位置传了字面量 / 用了未声明的 `$x` / `LIMIT` 传错 | `E_TEMPLATE_ARG` | load | 位置与实参形态不符 |
| 模板展开循环 | `E_TEMPLATE_CYCLE` | load | 模板间接自己调用自己 |
| 嵌套超过 16 层 | `E_TEMPLATE_DEPTH` | load | 拆平或减少嵌套 |
| 模板体超过 200 条语句 / 展开生成超过 2000 条声明 | `E_TEMPLATE_LIMIT` | load | 删减或拆成多个模板 |
| 模板重名（同模块或跨模块） | `E_SEM_DUPLICATE` | load | 全局唯一 |
| 模板体里写了 `IMPORT`/`MODULE`/`EXPORT`/嵌套 `TEMPLATE` | `E_PARSE_UNEXPECTED` | parse | 模板体只允许语言声明与 `APPLY` |
| 顶层或内容包写了 `$name` | `E_PARSE_UNEXPECTED` | parse | `$name` 只能出现在模板体内 |
| 生成的声明本身有错 | 对应 `E_SEM_*` | load | 看 `related` 展开链，按手写规则修 |

## 练习

1. 写模板 `Counter($tbl, $capRule, $cap)` 的另一个版本，让上限由 `$cap` 给出、下限 0 也检查。用 `APPLY` 两次，给两张表设不同上限。
2. 在 11.4 的例子里，把 `APPLY Box(BoxA)` 改成 `APPLY Box(Helper)`，预测会发生什么（提示：卫生改名后 `$tbl` 即调用方的 `Helper`，而模板内部也有一个被改名的 `Helper`）。跑一下验证。
3. `APPLY Counter(Hits, HitsCap, 5)` 里，把 `5` 换成 `-5` 或 `"five"`，分别得到什么错误、在哪个阶段？
4. 解释：为什么模板体不允许写 `IMPORT`？如果允许，会带来什么（提示：模板展开顺序与模块 DAG 的关系）。

---

# 第五部 运行与工具

# 第 12 章 工作区、存档、迁移与重放

> 前三部讲的是"世界里的规则"。这一章讲"世界本身怎么被保存、验证、搬运、还原"。

## 设计者手记

很多人写规则引擎只想到"算对一次"。我从第一天就在想另一个问题：**一周以后，同一场对局还能一字不差地重演吗？**

为了能回答"能"，需要三个前提。第一，**状态要小且干净**：存档里只有 `SAVE TABLE` 的行，静态表只来自内容包，派生关系（规则、视图）不存——它们由表确定性地算出来。第二，**所有不确定性要有出处**：唯一的随机源是 `RANDOM(lo, hi)`，用确定性的 PRNG（mulberry32），种子存在存档里，每次抽取记在动作日志里。第三，**每一次世界的变化都要留痕**：`actionLog` 按顺序记录每个提交的操作、参数、结果、diff、RNG 抽取与 revision；重放就是"从初始内容包出发，按日志再走一遍，每一步和日志对账"。

这三条做到之后，存档就不只是一份数据，而是一份**可审计的事实记录**。

## 12.1 工作区：世界的一个活实例

打开系统与内容包，就得到一个工作区里运行的实例：

| 概念 | 含义 |
|---|---|
| `workspaceId` | 一次 `workspace.open` 产生的会话标识 |
| `instanceId` | 当前内存中的世界实例；`save.load` 会换成新实例 |
| `revision` | 从 0 开始的整数，**每次提交的写操作 +1** |

铁律：

- 只读操作（`query.run`、`table.read`、`command.dryRun`、`analyze.*`、`objects.*`、`save.replay`…）**不改变 `revision`**。
- 只有 `command.execute` 提交成功（或 `save.load` 恢复一个实例）才推进/改变实例状态。
- 同一工作区同一时刻只允许一个写者；并发写返回 `E_HOST_CONCURRENT_WRITE`。没有多进程写锁、没有隔离级别——本地单写者模型（LIM-07）。
- 写操作必须带 `expectedRevision`（不符 → `E_STALE_REVISION`）和 `requestId`（幂等键 `(workspaceId, instanceId, requestId)`）。

## 12.2 存档长什么样

存档是一个 JSON 文件，顶层键固定：

| 键 | 含义 |
|---|---|
| `format` | 固定标识 |
| `formatVersion` | 当前为整数 `1` |
| `languageVersion` | 语言语义版本（`0.9-r1`） |
| `systemVersion` | 系统版本（缺省 `1.0`） |
| `contentPack` | 内容包名与版本（`{ name, version }`） |
| `tables` | **只含 `SAVE TABLE` 的行**；静态表不进入存档 |
| `rng` | `{ seed, state }`——唯一的随机源状态 |
| `revision` | 提交时的 `revision` |
| `actionLog` | 动作日志：每步的操作、参数、结果、diff、`rngDraws` |
| `checksum` | 除自身外全部顶层键的 canonical JSON 的 FNV-1a 摘要 |
| `schemaVersion` | 可选的整数 `>= 1`，缺省视为 `1`；数据契约版本，用于迁移 |

## 12.3 载入时的校验

`save.load` / `validateSave` 按固定顺序校验，任何一项失败都**不加载**，原文件字节保持不变：

1. 顶层是对象，无未知顶层字段；
2. `format` / `formatVersion` / `languageVersion` / `systemVersion` / `contentPack` / `tables` / `rng` / `revision` / `actionLog` / `checksum` 的形状与字面量（形状错 → `E_SAVE_FORMAT`）；
3. `checksum` 重算匹配（`E_SAVE_CHECKSUM`）——任何一处数据被改动都会在这里暴露；
4. `schemaVersion` 与当前契约版本匹配（不符 → `E_MIGRATION_REQUIRED`，提示先迁移）；
5. 表契约：存档里每张表必须是当前模型的 `SAVE TABLE`，列数、列类型、键值唯一、行不重复（`E_SAVE_CONTRACT`）；
6. 约束：在载入后的状态上检查全部约束（`E_SAVE_INVARIANT`）；
7. 日志结构与 revision 连续性等。

载入成功后：`instanceId` 换新、`revision` 保持存档里的值、**不追加日志**（读档不是一次操作）。

```powershell
node src/cli.js save verify --system system.chalk --content content.chalkc --save s2.json
node src/cli.js load       --system system.chalk --content content.chalkc --save s2.json
```

```text
{
  "ok": true, ...
  "data": { "saveId": "s2.json", "valid": true, "checksumOk": true,
            "contractOk": true, "invariantsOk": true, "diagnostics": [] }, ...
}

loaded: s2.json instance=inst_2 revision=2
tables: {"Contract":0,"Hero":2} actionLog=2
```

## 12.4 重放：让历史可对账

`save.replay` 是只读的：

```powershell
node src/cli.js replay --system system.chalk --content content.chalkc --save s2.json
```

```text
replay ok: steps=2 revision=2 rng=20261227->1851827040
```

它做的事只有一件：从内容包初始状态和存档里的种子出发，严格按 `actionLog` 逐步再执行一遍。每一步比对四样东西——**结果码**（`committed` / `unavailable` / 错误码）、**全部存档表**、**RNG 状态**、**revision**。第一个不一致立即停止并报告步骤号与差异（`E_SAVE_REPLAY_MISMATCH`）。派生关系不比对，因为规则是确定的，它们由表必然算出来。

重放成功的含义很强：**这份存档的每一行数据，都能由内容包和日志一步步解释出来**。你不必相信存档，你可以验证它。

## 12.5 迁移：换模型版本时搬数据

规则和表结构会演进：改名、加列、删列、把枚举值换一换。迁移规格写在 `migrations/chalk-migrations.json`（相对工作区根）：

```json
{ "format": "chalk-migrations", "version": 1,
  "schemas": {
    "1": { "Player": ["id","level","gold"], "Inventory": ["player_id","item_id","quantity"] },
    "2": { "Player": ["id","level","gold"], "Inventory": ["player_id","item_id","quantity"] } },
  "migrations": [ { "from": 1, "to": 2, "description": "schema bump 1 -> 2", "ops": [] } ] }
```

- `schemas` 可选：声明每个 `schemaVersion` 对应的表结构（表名 → 列名数组），供按列名寻址的 op 使用。
- `migrations` 是链：从存档的 `schemaVersion`（缺省 1）出发，每步选 `from === cur` 的那条，`cur = to`，直到到达 `toVersion`。**只支持正向迁移**；无路可走 → `E_MIGRATION_NO_PATH`。
- 支持六种 op（没有自定义代码迁移，LIM-08）：

| op | 作用 |
|---|---|
| `renameTable` | 存档表改名（`from`,`to`） |
| `renameColumn` | 改列名（按列名寻址，依赖 `schemas`） |
| `addColumn` | 加列（给初始值） |
| `dropColumn` | 删列 |
| `mapValues` | 按映射逐格换值（`table`,`column`,`map`,`default?`） |
| `setValue` | 整列改值（`table`,`column`,`value`） |

- 每一跳：应用 ops → `schemaVersion = to` → 重算 `checksum` → 记录步骤 `{ from, to, description, ops, checksum }`。
- 迁移只动存档表数据与表结构；`revision`、`rng`、`actionLog`、`systemVersion`、`contentPack`、`format*`、`languageVersion` 保持不变，`actionLog` **原样保留、不重写**。
- 终点校验：迁移完成且 `toVersion === Host.schemaVersion` 时，用当前模型完整 `validateSave`（含约束）；`toVersion !== Host.schemaVersion` → `E_MIGRATION_VERSION`。
- 因为历史日志不重写，**改变表结构的迁移之后，`save.replay` 可能报 `E_SAVE_REPLAY_MISMATCH`**——这是如实报告（历史操作对不上新结构），不是迁移缺陷；只有不改变重放所依赖表数据的迁移（如 `ops: []`）迁后 `save.replay` 才会通过。
- 版本契约：存档只记录 `systemVersion`、`contentPack{name,version}`、`languageVersion` 与 `schemaVersion`，不记录规则正文或静态表行；`save.replay` 始终用**当前模型**（当前规则 + 当前内容包初始行）重放存档日志。因此改了规则/静态表必须提升 `systemVersion`，改了内容包初始行必须提升 `contentPack.version`，否则契约校验不拦截，差异只在查询结果或重放时的 `E_SAVE_REPLAY_MISMATCH` 暴露。`checksum` 是 FNV-1a，用于防意外损坏/单字段篡改，不是密钥签名。

CLI：

```powershell
node src/cli.js save migrate --system system.chalk --content content.chalkc --save s2.json --to-version 2 --dry-run --schema-version 2
node src/cli.js save migrate --system system.chalk --content content.chalkc --save s2.json --to-version 2 --expected-revision 2 --request-id m1 --schema-version 2
```

`--dry-run` 只算不写（`result: "dry-run"`）；真正执行时写回并返回 `steps` 与新的 `checksum`。

## 12.6 存档相关的错误码

| 报错 | 错误码 | 原因 |
|---|---|---|
| 存档 JSON 形状/字段不对 | `E_SAVE_FORMAT` | 手动改坏了或不是存档 |
| 校验和不匹配 | `E_SAVE_CHECKSUM` | 数据被改动过 |
| `schemaVersion` 类型非法 | `E_SAVE_CONTRACT` | `schemaVersion` 必须整数 ≥ 1 |
| 与当前模型表契约不符（表/列/类型/键） | `E_SAVE_CONTRACT` | 模型变了而存档没迁移 |
| 载入后违反约束 | `E_SAVE_INVARIANT` | 数据破坏了不变量 |
| 存档版本与当前契约不一致 | `E_MIGRATION_REQUIRED` | 先迁移 |
| 迁移规格缺失/格式非法 | `E_MIGRATION_FORMAT` | 检查 `migrations/chalk-migrations.json` |
| 迁移链无路可走 | `E_MIGRATION_NO_PATH` | 补一条 `from → to` 的迁移 |
| 迁移 op 非法/不适用 | `E_MIGRATION_OP` | 检查 op 字段或 `schemas` 声明 |
| 迁移终点与 Host 契约不符 | `E_MIGRATION_VERSION` | `toVersion` 要等于 `--schema-version` |
| 重放结果与日志不一致 | `E_SAVE_REPLAY_MISMATCH` | 存档被改、模型/内容包与存档不匹配，或迁移改过结构 |

## 动手

1. 用第 15 章的命令生成 `s2.json`，依次跑 `save verify`、`load`、`replay`，记下输出。
2. 复制一份 `s2.json` 改成 `bad.json`，把 `Hero` 某行的 `gold` 改大 1，跑 `save verify`，看报哪个错。
3. 用第 12.5 的示例迁移规格（`schemas 1/2` + 空 ops 的 1→2）跑 `save migrate --to-version 2 --dry-run --schema-version 2`，看 `steps` 与 `checksum` 的变化。

## 练习

1. 为什么静态表不进存档？如果存了会怎样（提示：以哪个为准）？
2. 为什么 `save.load` 之后 `instanceId` 要换新，而不是沿用旧的？
3. 重放为什么不比对派生关系？请用"确定性"回答。
4. 你改了一列的名字，迁移之后发现 `replay` 报不一致。这时应该修迁移，还是认为重放机制有问题？为什么？

---

# 第 13 章 四个入口：CLI、Workbench、MCP、Host API

> 同一个引擎，四种用法：命令行给你权威输出，Workbench 给你浏览器界面，MCP 给 AI 助手，Host API 给你自己的程序。

## 设计者手记

我坚持"一引擎三入口"（现在其实是四个）：所有入口都调用同一个 Host API，都不直接碰语法分析器、求值器、存档模块。

原因很实际：同一份系统，从 CLI 校验通过，从 Workbench 打开、从 MCP 查询，必须得到**逐字段一致**的结果。任何一层自己实现一遍逻辑，两边就会漂移。测试里有一组"四端一致性"检查，专门盯这件事。

另一个决定：**写能力默认关闭**。Workbench 默认只读，MCP 默认只有 9 个只读工具。要开写，必须显式 `--enable-write`；开了之后每一笔写还要过确认——Workbench 是界面确认对话框（请求体 `confirm: true`），MCP 是逐次 `elicitation` 确认加审计日志。规则引擎最怕的不是写错，是"不知道自己写了"。

## 13.1 CLI：权威输出的地方

入口 `node src/cli.js <子命令>`。子命令一览：

| 子命令 | 用途 |
|---|---|
| `validate` | 校验系统 + 内容包，打印摘要 |
| `objects` | 列出对象（`--kind` 过滤） |
| `table` | 读表或视图（`--columns`、`--order-by`、`--filter`、`--limit`、`--cursor`） |
| `query` | 执行查询 |
| `run` / `dry-run` / `execute` | 命令：`run --dry-run` 或 `run --execute`，两种简写 |
| `save` / `save list` / `save inspect` / `save verify` / `save migrate` | 存档快照、列出、查看、校验、迁移 |
| `load` | 载入存档（新实例） |
| `replay` | 重放存档 |
| `explain` | 解释命令为何不可用（`analyze.explainUnavailable`） |
| `impact` | 依赖影响闭包（`analyze.impact`） |
| `prove` | 对规则关系某个元组给出证明（`analyze.prove`） |
| `source` | 列出装载进来的模块与源文件 |

约定：

- 退出码：`0` 成功；`1` 错误；`2` 业务 `UNAVAILABLE`。
- 加 `--json` 输出完整 Host 信封，便于脚本消费。
- 写命令常用参数：`--expected-revision N`、`--request-id ID`、`--save-in FILE`、`--save-out FILE`、`--seed N`。

`prove` 的输出长什么样？它在酒馆模型上证明 `[1, 1]` 属于 `CanTake`：

```powershell
node src/cli.js prove --system system.chalk --content content.chalkc --relation CanTake --tuple '[1,1]'
```

```json
{
  "ok": true,
  "data": {
    "proven": true,
    "relation": "CanTake",
    "tuple": [1, 1],
    "proof": {
      "kind": "rule", "relation": "CanTake", "tuple": [1, 1],
      "rule": { "id": "R0", "stratum": 0, "span": { "file": "system.chalk", "line": 27, "col": 1 } },
      "binding": { "hero": 1, "bounty": 1, "level": 1, "hp": 20, "need_level": 1 },
      "children": [
        { "kind": "fact", "relation": "Hero", "tuple": [1, 1, 20, 5] },
        { "kind": "fact", "relation": "Bounty", "tuple": [1, "Slime Hunt", 10, "easy", 1] }
      ]
    },
    "nodes": 3,
    "truncated": false
  },
  "apiVersion": "1.0"
}
```

（`children` 里每条事实还有 `source: { kind, row, span }` 指向来源表与行。）读法：`CanTake(1,1)` 成立，因为规则 `R0` 在绑定了 `level=1, hp=20, need_level=1` 后，取到了 `Hero` 的一行和 `Bounty` 的一行。这就是"可解释"的极致形态——每一步推论都有出处。

## 13.2 Workbench：浏览器里的只读（或确认后写）工作台

```powershell
node workbench/server.js --root examples/buy-item --port 8787
# 要写能力时：
node workbench/server.js --root examples/buy-item --port 8787 --enable-write --schema-version 2
```

打开 `http://127.0.0.1:8787/`。特性：

- 仅监听 `127.0.0.1`、单用户、无认证（LIM-10）；同源校验，跨源调用返回 `403 E_WB_CROSS_ORIGIN`。
- 默认**只读**：只读/会话白名单 17 个方法，其余一律 `403 E_WB_READONLY`。页面会禁用写入口。
- 写模式（`--enable-write`）：放行 4 个写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`），但每个写请求体必须带 `input.confirm === true`，否则 `403 E_WB_CONFIRM_REQUIRED`（不会触达 Host）；界面会先弹确认对话框（`confirm-dialog` → `confirm-accept`），确认后才附带 `confirm: true`。
- 模式自描述：`GET /api/mode` 返回 `{ ok:true, mode:'readonly'|'write', enableWrite, readonlyMethods:[…], writeMethods:[…], apiVersion:'1.0' }`。

**一条实测提醒**：页面里打开工作区的"系统文件"输入框默认值是 `main.chalk`（一个历史占位），内容包输入框是灰色占位符 `content.chalkc`。打开 `buy-item` 这类以 `system.chalk` 为入口的工作区时，请手动把系统文件改成工作区根下的真实相对路径，例如：

```text
系统文件: system.chalk
内容包:   content.chalkc
```

不改会得到 `E_ARG_MISSING 文件不存在: main.chalk`。

界面上的七步旅程（全部经 Host API）：打开工作区 → 看对象树与表 → 写查询并运行 → 选命令 `dry-run` / 确认后执行 → 看 diff / `rng-view` / revision → 看证明、解释、影响 → 存档校验、重放、迁移预览、快照与载入。详细操作表见仓库的 `docs/WORKBENCH-MANUAL.md`。

## 13.3 Host API：一切的根

所有入口都调它。API 版本 `1.0`，共 21 个方法：

| 组 | 方法 |
|---|---|
| 工作区 | `workspace.validate`、`workspace.open`、`workspace.close`、`workspace.list`、`workspace.source` |
| 对象 | `objects.list`、`objects.describe` |
| 数据 | `table.read`、`query.run` |
| 命令 | `command.dryRun`、`command.execute` |
| 分析 | `analyze.explainUnavailable`、`analyze.impact`、`analyze.prove` |
| 存档 | `save.save`、`save.load`、`save.replay`、`save.list`、`save.inspect`、`save.verify`、`save.migrate` |

每个调用都返回统一信封，共 13 个字段：

```text
ok, kind, code, message, data, revision, workspaceId, phase,
truncated, nextCursor, citations, diagnostics, apiVersion
```

- `ok: true` 时 `kind`/`code` 为 `null`；失败时 `ok: false, kind: 'error', code: 'E_…'`；业务不可用是 `ok: false, kind: 'unavailable', code: 'UNAVAILABLE'`（不是 `error`）。
- 每条诊断 `diagnostics[i]` 有 8 个字段：`severity, code, message, file, line, col, related, phase`。
- 分页字段 `truncated`/`nextCursor` 用于 `objects.list`、`table.read`、`query.run`、`analyze.prove`。
- 写方法（`command.execute`、`save.save`、`save.load`、`save.migrate`）必须带 `expectedRevision` 与 `requestId`；只读 Host（`allowWrite:false`）调用写方法 → `E_PERMISSION_DENIED`。
- 兼容性承诺：v1 内方法名、信封字段、既有错误码不删不改；新增只能追加方法或追加可选字段。

## 13.4 MCP：让 AI 助手只读地看世界

`node src/mcp/server.js` 以 stdio 提供 MCP 服务（按行分隔的 JSON-RPC 2.0，协议版本 `2026-07-28`，无状态：不实现 `initialize`，每帧 `_meta` 带协议版本与客户端能力）。

默认只读，`tools/list` 恰好 9 个工具：

| 工具 | 对应 Host 方法 |
|---|---|
| `chalk_validate` | `workspace.validate` |
| `chalk_open` | `workspace.open` |
| `chalk_list_objects` | `objects.list` |
| `chalk_describe_object` | `objects.describe` |
| `chalk_read_table` | `table.read` |
| `chalk_query` | `query.run` |
| `chalk_dry_run` | `command.dryRun` |
| `chalk_impact` | `analyze.impact` |
| `chalk_workspace_list` | `workspace.list` |

显式写模式（`--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1`）时追加 4 个写工具，共 13 个：`execute_command`、`save_snapshot`、`load_save`、`migrate_save`。每次写调用必须经 MCP 的 `elicitation/create` **逐次确认**：服务端下发 HMAC 签名的 `requestState` 与一次性 nonce（带 TTL），客户端确认后回传，通过才调用 Host；每次写都记入 JSONL 审计。还有限额：单行请求 ≤ 1 MiB、每会话 `tools/call` ≤ 500、结果序列化 ≤ 1 MiB、`evalLimit` 有上限钳制。

启动方式（工作区根用 `CHALK_ROOT` 指定）：

```powershell
$env:CHALK_ROOT = "E:\path\to\workspace"
node src/mcp/server.js
```

工具名与参数见 `docs/MCP-INTEGRATION.md`；真实 stdio 会话逐帧记录见 `docs/MCP-SESSION-LOG.md`。

## 13.5 怎么选

| 场景 | 用哪个 |
|---|---|
| 写脚本、跑回归、贴证据 | CLI（`--json`） |
| 手工试规则、看 diff/证明/迁移 | Workbench |
| 让 AI 助手查表、试命令可用性 | MCP（默认只读；写要显式开启并确认） |
| 嵌入自己的游戏/服务 | Host API（Node 侧 `createHost`） |

## 动手

1. 在放着模型文件的目录里跑 `node src/cli.js objects --system system.chalk --content content.chalkc`，看对象清单。
2. 用 `--json` 跑一条 `dry-run`，在返回里找出 13 个信封字段。
3. 启动 Workbench（只读），打开 `http://127.0.0.1:8787/api/mode`，确认 `mode` 为 `readonly` 且 `writeMethods` 为空；再试一次写方法，看是否 `E_WB_READONLY`。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| 命令行参数缺/类型不对 | `E_ARG_*` | CLI 参数校验 |
| 读 Host 禁用的写方法 | `E_PERMISSION_DENIED` | 服务以只读启动 |
| Workbench 拒绝写 | `E_WB_READONLY` / `E_WB_CONFIRM_REQUIRED` | 只读模式 / 未带 `confirm:true` |
| Workbench 跨源 403 | `E_WB_CROSS_ORIGIN` | 用 `http://127.0.0.1:<port>/` 访问 |
| 打开工作区报文件不存在 | `E_ARG_MISSING` | 界面默认占位 `main.chalk`，改成真实入口文件 |
| MCP 未知工具/参数不合法 | `-32602 E_MCP_UNKNOWN_TOOL` / `E_MCP_INVALID_PARAMS` | 查工具 schema |
| MCP 超限 | `E_MCP_LIMIT_EXCEEDED` / `E_MCP_RESULT_TOO_LARGE` | 缩小请求/结果 |
| MCP 未确认就写 | 拒绝/需确认 | 写工具必须落 `elicitation` 确认 |

## 练习

1. 用 `--json` 比一次 CLI 与 MCP（或 Workbench）的 `chalk_dry_run`，哪些字段相同、哪些是入口附加的？
2. `analyze.explainUnavailable` 与 `analyze.prove` 的区别是什么？为什么前者"永不作为成功证明"？
3. 为什么让写能力默认关闭，而不是"默认开启但给提示"？请从"谁在调用"的角度回答。

---

# 第 14 章 错误与诊断：读得懂，才好改

> CHALK 把"出错"当成一次合格的回答：每个错误都有稳定的错误码、定位、阶段、以及相关位置。你要做的不是猜，而是读。

## 设计者手记

我见过太多规则系统：加载失败只给一句 "syntax error"，运行时失败只给一个 `undefined`。用户改一个问题要试十次。

所以我在第一天就定了三件事。第一，**错误码是封闭集合**：每个错误码都在规范里有定义、有正例反例测试；不在集合里的错误不许抛。第二，**错误分阶段**：语法错（parse）、装载和语义错（load）、宿主参数错（host）、执行事务错（command）、存档迁移错（save）——看阶段就知道该改什么。第三，**业务失败不是错误**：`REQUIRES` 不满足是 `UNAVAILABLE`，它带的是 `failedGoal`，不是 `E_` 开头的码。

还有一条底线：**出错不改变世界**。装载失败不产生工作区；执行失败整体回滚；读档失败原文件不动。所以你可以放心地"试"。

## 14.1 一个错误的解剖

每条诊断有 8 个字段：

```text
severity   "error" | "warning"
code       "E_PARSE_UNEXPECTED" 等
message    人类可读的中文说明
file       文件名（相对路径）
line, col   1 起的行号、列号
related    相关位置数组（循环、模板展开链、重复声明的前一份……）
phase      "parse" | "load" | "host" | "command" | "save"
```

在 Host 信封里，一次失败长这样：

```json
{
  "ok": false,
  "kind": "error",
  "code": "E_SEM_UNSAFE_NEGATION",
  "message": "……",
  "phase": "load",
  "diagnostics": [
    { "severity": "error", "code": "E_SEM_UNSAFE_NEGATION",
      "message": "……", "file": "system.chalk", "line": 6, "col": 5,
      "related": [], "phase": "load" }
  ],
  "revision": 0,
  "workspaceId": null,
  "apiVersion": "1.0"
}
```

CLI 的默认输出则把它压成一行好读的形式：

```text
ERROR E_SEM_UNSAFE_NEGATION  ……  system.chalk:6:5
```

用 `--json` 可以看到完整信封与每条诊断。

## 14.2 阶段：先看 phase，再看 code

| phase | 什么时候 | 典型错误 | 该改什么 |
|---|---|---|---|
| `parse` | 词法、语法 | `E_LEX_UNEXPECTED_CHAR`、`E_PARSE_UNEXPECTED`、`E_LEX_UNTERMINATED_STRING` | 拼写、括号、关键字大小写、注释 |
| `load` | 模块、模板展开、语义分析、内容包、装载期约束 | `E_MODULE_*`、`E_TEMPLATE_*`、`E_SEM_*`、`E_TYPE_MISMATCH`、`E_CONTENT_*`、`E_SEM_UNSAFE_NEGATION` | 模型设计、类型、键、规则安全性、导出/实参 |
| `host` | 参数与协议 | `E_ARG_*`、`E_COMMAND_UNKNOWN`、`E_PERMISSION_DENIED`、`E_HOST_CONCURRENT_WRITE`、`E_STALE_REVISION`、`E_WB_*`、`E_MCP_*` | 请求本身：参数、revision、requestId、权限、来源 |
| `command` | 执行事务 | `E_EFFECT_*`、`E_INVARIANT`、`E_EVAL_*`、`E_AMBIGUOUS_BINDING`、`E_RANDOM_POSITION`(静态时) | 操作定义、数据状态、随机区间 |
| `save` | 读档、校验、迁移、重放 | `E_SAVE_*`、`E_MIGRATION_*` | 存档内容、契约版本、迁移规格 |

（`E_RANDOM_POSITION` 在静态分析报出时属 `load`；运行期不会再出现。）

## 14.3 三种结局：成功、错误、不可用

| | `ok` | `kind` | `code` | 有 `data` 吗 | CLI 退出码 |
|---|---|---|---|---|---|
| 成功 | `true` | `null` | `null` | 有 | `0` |
| 业务不可用 | `false` | `"unavailable"` | `"UNAVAILABLE"` | 有（`failedStage`、`failedGoal`、`bindings` 等） | `2` |
| 错误 | `false` | `"error"` | `E_…` | 一般无 | `1` |

例如 `dry-run` 买不起剑：

```text
ok: false
kind: "unavailable"
code: "UNAVAILABLE"
data: { available: false, status: "unavailable",
        failedStage: "requires",
        failedGoal: "gold >= (price * quantity)",
        wouldDrawRng: false }
```

请记住：`UNAVAILABLE` 是规则的一部分，不是引擎坏了。如果你的代码把它当异常处理，界面就会把"钱不够"显示成"系统错误"。

## 14.4 错误族一览

| 族 | 码前缀 | 含义 | 看到它先查 |
|---|---|---|---|
| 词法 | `E_LEX_*` | 字符不合法、字符串未闭合、非法转义、整数越界、浮点格式 | 第 2、3 章 |
| 语法 | `E_PARSE_*` | 期望/意外记号、深度超限 | 第 2 章与附录 A |
| 语义 | `E_SEM_*` | 未定义、重名、缺键、不安全否定、分层、聚合位置、分组、极限排序、视图递归 | 第 4–9 章 |
| 类型 | `E_TYPE_MISMATCH` | 比较/算术/传参/聚合实参类型不符 | 第 3 章 |
| 求值 | `E_EVAL_*` | 溢出、除零、空集 MIN/MAX、标量子查询非单行、步数超限、随机区间非法 | 第 3、7、8 章 |
| 内容包 | `E_CONTENT_*` | 表不存在、列数/类型/键错、约束违反 | 第 4 章 |
| 约束 | `E_INVARIANT` | 提交前违反不变量 | 第 6 章 |
| 效果 | `E_EFFECT_*` | 撞键、未匹配、多匹配、写冲突、写静态表 | 第 7 章 |
| 随机 | `E_RANDOM_POSITION` | `RANDOM` 不在 `WHERE` | 第 7 章 |
| 命令/参数 | `E_COMMAND_UNKNOWN`、`E_ARG_*`、`E_AMBIGUOUS_BINDING` | 命令与参数 | 第 7 章 |
| 模块 | `E_MODULE_*` | 导入失败、导入环、导出不存在的模板 | 第 10 章 |
| 模板 | `E_TEMPLATE_*` | 未定义、实参、元数、循环、深度、规模 | 第 11 章 |
| 宿主 | `E_HOST_*`、`E_PERMISSION_DENIED` | revision 冲突、幂等冲突、并发写、只读拒绝 | 第 7、13 章 |
| 存档 | `E_SAVE_*` | 格式、校验和、契约、不变量、重放不一致 | 第 12 章 |
| 迁移 | `E_MIGRATION_*` | 规格、必迁、版本、无路径、op | 第 12 章 |
| Workbench | `E_WB_*` | 只读拒绝、缺确认、跨源 | 第 13 章 |
| MCP | `E_MCP_*` | 参数非法、未知工具/方法、限额、不可信内容、审计失败 | 第 13 章 |
| 内部 | `E_INTERNAL` | 不应出现的实现异常（有它请当缺陷报告） | — |

完整清单（含每个码的正反例测试编号）见 `docs/ERROR-CODES.md`。

## 14.5 读 `related`：顺着来源链找根因

有些错误不是一行能说清的，`related` 就是线索：

- **模块导入环**：`E_MODULE_CYCLE` 的 `related` 给出环上每个模块发出的那条 `IMPORT` 位置（`{ kind:'import-cycle', file, line, col }`）。
- **模板展开链**：生成物上的错误，`related` 里是外→内的 `{ kind:'expansion', template, file, line, col }` 帧和 `{ kind:'template-decl', … }` 原点；主定位在 `APPLY` 调用点，`message` 以 `模板 <Tpl> 展开产物:` 开头。
- **重名**：后一份声明报 `E_SEM_DUPLICATE`，`related` 指向前一份（`{ kind:'template-decl' }` 等）。
- **解释**：`analyze.explainUnavailable` 的 `citations` 指向相关定义。

## 14.6 常用排查路径

| 看到 | 先想 | 再看 |
|---|---|---|
| `E_LEX_UNEXPECTED_CHAR` | 写了 `!`、`$`（模板外）、奇怪符号？ | 第 2 章 |
| `E_PARSE_UNEXPECTED` | `==` 写了吗？`LIMIT` 没配 `ORDER BY` 的语句？`SELECT` 里夹了别的？ | 第 2、8 章 |
| `E_SEM_UNDEFINED` | 名字拼错？拼错大小写？跨模块用了别的模块的表？ | 第 4、10 章 |
| `E_SEM_DUPLICATE` | 顶层重名、模板重名、列重名、`SELECT *` 重名 | 第 4、8、10 章 |
| `E_SEM_UNSAFE_NEGATION` | 否定里有没绑定过的变量 | 第 5 章 |
| `E_SEM_UNSTRATIFIED` | 否定成环 | 第 5 章 |
| `E_SEM_AGG_GROUP` / `E_SEM_AGG_POSITION` | 列没分组 / 聚合写错位置 | 第 8 章 |
| `E_SEM_LIMIT_ORDER` | `LIMIT` 没配 `ORDER BY` | 第 8 章 |
| `E_TYPE_MISMATCH` | 数值比较写到了字符串上？参数类型不对？ | 第 3 章 |
| `E_CONTENT_KEY` / `E_CONTENT_INVARIANT` | 内容包重复键 / 初值违反约束 | 第 4、6 章 |
| `E_EFFECT_KEY_EXISTS` | `add` 撞键（没有 upsert） | 第 7 章 |
| `E_INVARIANT` | 操作结果破坏了约束（已回滚） | 第 6 章 |
| `E_STALE_REVISION` | 客户端 revision 落后 | 第 7 章 |
| `E_MIGRATION_REQUIRED` | 存档 `schemaVersion` 与当前契约不符 | 第 12 章 |
| `E_SAVE_CHECKSUM` / `E_SAVE_REPLAY_MISMATCH` | 存档被改过或与模型不匹配 | 第 12 章 |
| `E_ARG_MISSING`（Workbench 打开时） | 默认占位 `main.chalk` 不是真入口 | 第 13 章 |

## 动手

1. 随便写一行 `SELECT id FROM Item LIMIT 2`（没有 `ORDER BY`），用 `--json` 跑 `query`，把返回里的 13 个信封字段和 8 个诊断字段逐个对上。
2. 写 `RULE Bad(x) { NOT Edge(x, _) }`，跑 `validate --json`，读 `phase`、`line`、`col`。
3. 跑一条 `UNAVAILABLE` 的 `dry-run --json`，确认 `kind` 是 `"unavailable"` 而不是 `"error"`、退出码是 2。

## 练习

1. 给下面现象归类到 phase，并说出错误码：`5--3` 的结果是 5；`x == 1`；`E_EFFECT_KEY_EXISTS`；`E_MODULE_CYCLE`；`E_STALE_REVISION`。
2. 为什么错误要分阶段？如果一个错误既可能是语法又可能是语义，你会怎么报告？
3. 解释为什么"展开产物"上的错误定位在 `APPLY` 调用点而不是模板体内——这对使用模板的人有什么好处？

---

# 第 15 章 实战：酒馆悬赏

> 这是全书的毕业设计：从零写一个能跑通"看悬赏 → 接悬赏 → 完成悬赏（带随机奖励）→ 回滚 → 查询 → 存档 → 重放"的完整系统。

## 15.1 需求

一间冒险者酒馆：

1. 有若干**悬赏**（标题、奖励金币、难度、所需等级）——内容包给的固定数据；
2. 有若干**英雄**（等级、血量、金币）——会随游戏变化；
3. 英雄可以**接悬赏**，记录在**合同**里（谁、哪个悬赏、已完成回合数）；
4. 接悬赏的规则：活着、等级够、还没接过；
5. 完成悬赏：奖励 = 基础奖励 + `RANDOM(0, 10)` 的浮动；删除合同、增加金币；
6. 不变量：金币不能为负、血量不能为负、合同的回合数不能小于等于 0；
7. 能查"谁能接什么""谁完成过困难悬赏""每个英雄有几份合同"。

## 15.2 建模决定

动手写之前先做三个决定：

- **哪些是静态的？** `Bounty` 是内容包给的、运行期不改 → `TABLE`（静态表），不进存档，不能被写。
- **哪些是可变的？** `Hero`、`Contract` → `SAVE TABLE`。`Hero` 用 `id` 做主键。`Contract` 用什么键？用 `(hero_id, bounty_id)` 联合键——这样"同一英雄同一悬赏只能有一份合同"由键天然保证，不需要额外写规则或约束去防重复。
- **难度用什么表示？** 枚举 `ENUM Difficulty { easy, hard }`，值用 `@easy`、`@hard`。比字符串安全（拼错会被静态拒绝），比整数可读。

## 15.3 完整代码

`system.chalk`：

```chalk
ENUM Difficulty { easy, hard }
TABLE Bounty { id Int PRIMARY KEY, title String, reward Int, difficulty Difficulty, need_level Int }
SAVE TABLE Hero { id Int PRIMARY KEY, level Int, hp Int, gold Int }
SAVE TABLE Contract { hero_id Int, bounty_id Int, turns Int, KEY (hero_id, bounty_id) }
RULE CanTake(hero, bounty) {
    Hero(hero, level, hp, _),
    Bounty(bounty, _, _, _, need_level),
    hp > 0,
    level >= need_level,
    NOT Contract(hero, bounty, _)
}
RULE HardDone(hero) {
    Contract(hero, bounty, turns),
    Bounty(bounty, _, _, @hard, _),
    turns > 0
}
CONSTRAINT GoldNonNegative { Hero(_, _, _, gold), gold < 0 }
CONSTRAINT HpNonNegative { Hero(_, _, hp, _), hp < 0 }
CONSTRAINT TurnsPositive { Contract(_, _, turns), turns <= 0 }
OPERATION TakeBounty(hero: Int, bounty: Int) {
    REQUIRES { CanTake(hero, bounty) }
    EFFECTS { add Contract(hero, bounty, 1) }
}
COMMAND take_bounty(hero: Int, bounty: Int) -> TakeBounty(hero, bounty)
OPERATION FinishBounty(hero: Int, bounty: Int) {
    REQUIRES {
        Contract(hero, bounty, turns),
        Bounty(bounty, _, reward, _, _),
        Hero(hero, _, _, gold),
        turns > 0
    }
    WHERE { bonus = RANDOM(0, 10), loot = reward + bonus }
    EFFECTS { del Contract(hero, bounty), set Hero(hero) { gold = gold + loot } }
}
COMMAND finish_bounty(hero: Int, bounty: Int) -> FinishBounty(hero, bounty)
VIEW ContractCount AS
SELECT hero_id AS hero, COUNT(*) AS total
FROM Contract
GROUP BY hero_id;
```

`content.chalkc`：

```chalkc
CONTENT PACK "tavern" VERSION 1;
Bounty: (1, "Slime Hunt", 10, @easy, 1), (2, "Dragon Slayer", 100, @hard, 3);
Hero: (1, 1, 20, 5), (2, 3, 30, 0);
Contract: ;
```

两个英雄：1 号是 1 级、20 血、5 金；2 号是 3 级、30 血、0 金。两个悬赏：1 号是 1 级可接的简单悬赏（奖励 10）；2 号是 3 级才能接的困难悬赏（奖励 100）。初始没有合同（`Contract: ;` 是空表）。

> **0.2 版本注记（第 15 章约束）**：上面代码是 0.1 原文，原样保留。0.2 下酒馆不设 `HpNonNegative`：扣血处写成 `MAX(0, hp - damage)` 截断（真不变量保留 `GoldNonNegative`/`TurnsPositive`）。0.2 约束迁移的实测对照见 [0.2 golden 落点映射](0.2/data/r3/rm32-landing-map.md) 与 [13 号规范草案 §4](0.2/13-SPEC-0.2-DRAFT.md)。

## 15.4 逐段讲解

**`CanTake(hero, bounty)`**（第 5 章讲过）：

- 正原子 `Hero`、`Bounty` 绑定 `hero`、`level`、`hp`、`need_level`；
- 比较 `hp > 0`、`level >= need_level`；
- 否定 `NOT Contract(hero, bounty, _)`——没有任何一份合同把这个英雄和这个悬赏连起来。

**`HardDone(hero)`**：存在一份合同 `(hero, bounty, turns)`，对应悬赏的难度是 `@hard`，且 `turns > 0`。用 `_` 忽略 `reward` 与 `need_level` 两列。

**三条约束**都是"坏行"声明：金币为负、血量为负、回合数 `<= 0`。

**`TakeBounty`**：`REQUIRES` 只有一句——`CanTake(hero, bounty)` 成立；`EFFECTS` 只有一句——插入合同，回合数 1。没有 `WHERE`。

**`FinishBounty`**：

- `REQUIRES` 找出合同、悬赏奖励、英雄金币，并检查 `turns > 0`；
- `WHERE` 抽一次随机 `bonus = RANDOM(0, 10)`，再算 `loot = reward + bonus`。注意 `RANDOM` 只出现一次，`loot` 复用它——不要在每个用到奖励的地方各抽一次；
- `EFFECTS` 删合同、加金币。`del Contract(hero, bounty)` 只给键列；`set Hero(hero) { gold = … }` 是表形式多列更新（这里只改一列）。

**`ContractCount` 视图**：按 `hero_id` 分组数合同条数，别名 `hero`、`total`。

## 15.5 实跑会话

工作目录里放着 `system.chalk` 与 `content.chalkc`。

**① 校验：**

```powershell
node src/cli.js validate --system system.chalk --content content.chalkc
```

```text
valid: true
tables: static=1, save=2; rules=2/2; constraints=3; operations=2; commands=2; strata=1
contentPack: tavern v1
```

**② 看看谁现在能接什么：**

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT hero, bounty FROM CanTake ORDER BY hero ASC, bounty ASC"
```

```text
hero:Int | bounty:Int
1 | 1
2 | 1
2 | 2
rows: 3/3 revision=0
```

读法：1 号英雄只有 1 级，只能接 1 号悬赏；2 号英雄 3 级，两个都能接。清单一共三条。

**③ 看悬赏表（枚举值在输出里是字符串）：**

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT id, title, reward, difficulty FROM Bounty ORDER BY id ASC"
```

```text
id:Int | title:String | reward:Int | difficulty:Difficulty
1 | "Slime Hunt" | 10 | "easy"
2 | "Dragon Slayer" | 100 | "hard"
rows: 2/2 revision=0
```

**④ 试一下不该发生的接单（1 号英雄接 3 级悬赏）：**

```powershell
node src/cli.js dry-run --system system.chalk --content content.chalkc --command take_bounty --args '{"hero":1,"bounty":2}'
```

```text
UNAVAILABLE (CanTake(hero, bounty))
```

退出码 2。`CanTake` 不成立，因为 `level >= need_level` 是 `1 >= 3`，不满足。世界没有变化。

**⑤ 让 2 号英雄接困难悬赏（第一次写，revision 0 → 1）：**

```powershell
node src/cli.js execute --system system.chalk --content content.chalkc --command take_bounty --args '{"hero":2,"bounty":2}' --expected-revision 0 --request-id t1 --save-out s1.json --seed 20261227
```

```text
committed: take_bounty -> TakeBounty revision 0 -> 1
  + Contract: [[2,2,1]]
saved: s1.json checksum=fnv1a:b0870c5c revision=1
```

**⑥ 接单之后，"谁接了什么"变了：**

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT hero, bounty FROM CanTake ORDER BY hero ASC, bounty ASC" --save-in s1.json
```

2 号英雄的 `(2, 2)` 从清单里消失（3 条变 2 条）——因为 `NOT Contract(2, 2, _)` 不再成立。

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT hero, total FROM ContractCount ORDER BY hero ASC" --save-in s1.json
```

```text
hero:Int | total:Int
2 | 1
rows: 1/1 revision=1
```

**⑦ 完成悬赏：随机奖励 0..10，金币 0 → 109：**

```powershell
node src/cli.js execute --system system.chalk --content content.chalkc --command finish_bounty --args '{"hero":2,"bounty":2}' --expected-revision 1 --request-id t2 --save-in s1.json --save-out s2.json --seed 20261227
```

```text
committed: finish_bounty -> FinishBounty revision 1 -> 2
  - Contract: [[2,2,1]]
  ~ Hero[2]: gold: 0 -> 109
rngDraws: 1
saved: s2.json checksum=fnv1a:0d7855b5 revision=2
```

100 基础奖励 + 随机数 9 = 109。这次随机抽取被完整记录：`{lo:0, hi:10, value:9, stateAfter:1851827040}`。

**⑧ 看最终状态与规则：**

```powershell
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT id, gold FROM Hero ORDER BY id ASC" --save-in s2.json
```

```text
id:Int | gold:Int
1 | 5
2 | 109
rows: 2/2 revision=2
```

`HardDone` 呢？合同已经删了，所以第 6 步之前 `SELECT hero FROM HardDone ORDER BY hero ASC` 是 `2`，现在（第 8 步）是空的。规则永远是"当前时刻"的推论，不记得历史——要记得历史，就建一张表或留一条日志。

**⑨ 存档与重放：**

```powershell
node src/cli.js save verify --system system.chalk --content content.chalkc --save s2.json
node src/cli.js replay --system system.chalk --content content.chalkc --save s2.json
```

```text
{
  "ok": true, ...
  "data": { "saveId": "s2.json", "valid": true, "checksumOk": true,
            "contractOk": true, "invariantsOk": true, "diagnostics": [] }, ...
}

replay ok: steps=2 revision=2 rng=20261227->1851827040
```

两笔操作、revision 2、RNG 从种子 20261227 走到状态 1851827040，重放逐事实对账通过。

**⑩ 证明一条规则推论：**

```powershell
node src/cli.js prove --system system.chalk --content content.chalkc --relation CanTake --tuple '[1,1]'
```

返回 `proven: true`，证明树里 `CanTake(1,1)` 由 `Hero(1,1,20,5)` 与 `Bounty(1,"Slime Hunt",10,"easy",1)` 两行事实推出（见第 13 章 13.1 的完整 JSON）。规则不是黑盒，结论可以逐步验证。

## 15.6 如果还想往前一步

- **重接**：`Contract` 的键是 `(hero_id, bounty_id)`，重复接同一悬赏会 `E_EFFECT_KEY_EXISTS`；想"重接"得先 `del` 再 `add`（两句话写在一个操作里）。
- **合同进度**：加一个操作 `Advance(hero, bounty)`，`set Contract(hero, bounty) { turns = turns + 1 }`，再多一条约束防超额。
- **金币上限**：用第 11 章的模板生成一个 `CONSTRAINT`。
- **抽奖随机**：把 `RANDOM(0, 10)` 的区间调大，或者用两个 `WHERE` 绑定抽两次；记得重放会逐次比对抽取。

## 动手

把 15.3 的两个文件抄下来，在空目录里把 15.5 的十条命令从头跑一遍，逐条核对输出。然后故意在 `finish_bounty` 里 `del Contract` 两次，观察错误码与回滚。

## 常见错误

| 现象 | 错误码 | 原因 |
|---|---|---|
| `take_bounty` 返回 UNAVAILABLE | （`UNAVAILABLE`） | 不满足 `CanTake`；不是错误 |
| 重复接同一悬赏 | `E_EFFECT_KEY_EXISTS` | `Contract` 联合键已存在，整事务回滚 |
| 对一个不存在的合同 `del` | `E_EFFECT_NO_MATCH` | `del`/`set` 必须命中一行；整事务回滚 |
| `RANDOM` 写进 `REQUIRES` | `E_RANDOM_POSITION` | 随机只能在 `WHERE` |
| `Hero` 的 `gold` 被扣成负数 | `E_INVARIANT` | 约束 `GoldNonNegative` 回滚 |
| 再次用 `--expected-revision 0` 执行 | `E_STALE_REVISION` | 写入已推进到 1 / 2 |
| 手工改了存档再重放/校验 | `E_SAVE_CHECKSUM`（或 `E_SAVE_REPLAY_MISMATCH`） | 校验和与逐事实重放会先发现 |

## 练习

1. 加一个操作 `Abandon(hero, bounty)`：放弃合同（删合同，不给钱）。它需要什么 `REQUIRES`？加一条命令 `abandon`。
2. 加一条规则 `CanFinish(hero, bounty)` 表达 `FinishBounty` 的 `REQUIRES`，把 `REQUIRES` 改成只引用它。两者等价吗？
3. 加一个视图统计每个悬赏被接了多少次（提示：按 `bounty_id` 分组）。合同删掉后计数会变吗？这说明什么？
4. 如果想让"接单"也带随机（比如接到后随机给 0..2 个初始回合），`WHERE` 该怎么写？`Contract` 的 `turns` 会变成什么范围？

---

# 第 16 章 边界与取舍：v0.1 明确不做的十二件事

> 一门语言的力量，一半来自它提供了什么，一半来自它拒绝提供什么。这一章把"拒绝"逐条写清楚——它们是设计，不是缺陷。

## 设计者手记

每次有人问我"CHALK 能不能 `LEFT JOIN`""能不能写 `AVG`""能不能在模板里执行代码"，我都会先反问：加了它，四条保证还保得住吗——**确定、可重放、可解释、出错不改变世界**？

v0.1 的边界就写在这四条保证下面。下面十二条来自规范的"已知限制"（`LIM-01`…`LIM-12`），我把它们逐条翻译成"对你意味着什么"。

## 16.1 十二条边界

| 编号 | 领域 | 限制（v0.1 不做） | 对你意味着什么 |
|---|---|---|---|
| LIM-01 | 查询 | 无 `NULL`、外连接、窗口函数、`UNION ALL`、`INTERSECT`/`EXCEPT`、`AVG`、`LIKE`/`BETWEEN`/`IS`、参数化查询、`ORDER BY 1` | 缺失用"无行"表达；平均值在查询外算或写视图；模糊匹配在应用层做 |
| LIM-02 | 查询 | 结果行上限 100000、`evalLimit` 默认 200000、嵌套深度 200，超限 `E_EVAL_LIMIT`；默认预算下递归闭合约 66 条边、10 万行扫描/聚合即超限 | 大查询要收窄条件或拆分，或显式调高 `evalLimit`；不会死循环，但会明确失败 |
| LIM-03 | 类型 | `TYPE` 只登记名字，没有可实例化结构值 | 复合数据请建成表；类型名只是文档与占位 |
| LIM-04 | 模板 | 结构化替换而不是文本宏；实参不可拼接语法碎片；体 ≤ 200 语句、深度 ≤ 16、生成声明 ≤ 2000 | 想"生成任意代码"会碰壁；想"生成一组同构声明"正好合适 |
| LIM-05 | 模块 | 导出模板对全装载图可见，无命名空间隔离；顶层普通声明不跨模块可见 | 模板名要全局规划；跨模块共享模型请走模板 |
| LIM-06 | 运行时 | 无内建 PHASE / 事件 / 时间调度；随机只有 `RANDOM(lo, hi)` | 阶段自己建模成列或规则；状态推进靠显式命令 |
| LIM-07 | 并发 | 本地单写者：同工作区并发写互斥（`E_HOST_CONCURRENT_WRITE`），无多进程写锁、无隔离级别 | 一个工作区同一时间只让一个写者写；客户端用 `expectedRevision` 做乐观锁 |
| LIM-08 | 迁移 | 只有 6 种数据 op（`renameTable`/`renameColumn`/`addColumn`/`dropColumn`/`mapValues`/`setValue`），无自定义代码迁移 | 复杂转换用多次声明的 op 组合，或在应用层做完再导回 |
| LIM-09 | MCP | 真实第三方 MCP 客户端联调环境不具备（协议面用进程内 JSON-RPC 驱动验证）；只读工具不含 `explainUnavailable`/`workspace.source`/存档只读族 | 用 MCP 时按 `MCP-INTEGRATION.md` 的工具表；需要这些能力走 CLI 或 Host |
| LIM-10 | Workbench | MVP：仅 `127.0.0.1`、单用户、无认证；功能以七步旅程为限 | 别把 Workbench 暴露到公网；它定位是本机调试台 |
| LIM-11 | 性能 | 基准只是参考性数字（非 SLA）；无索引、无查询优化器 | 当心把 CHALK 当数据库使；数据规模大时先验证耗时 |
| LIM-12 | CLI/宿主 | 只有本地文件系统工作区和本地存档目录；无远程存储、无网络同步 | 分发靠文件复制/你自己的存储层 |

## 16.2 一句话总结这些取舍

- **要确定，就不要"差不多"**：没有 NULL、没有外连接、没有 `AVG`，因为它们的边界语义（空值传播、舍入、未知）会让"同一份规则同一结果"多出例外。
- **要安全，就不要万能**：模板不能写代码、不能读数据；写能力默认关闭；迁移没有代码钩子。元语言一旦能执行任意逻辑，静态检查就形同虚设。
- **要可解释，就不要暗中变更**：没有事件触发、没有自动写回、没有并发事务交给引擎；每一次变化都是一条显式命令 + 一份 diff。

## 16.3 什么时候不该用 CHALK

- 你需要的是一个**通用数据库**（大量关联查询、索引、窗口函数）——用 SQL 类系统；
- 你需要**毫秒级大规模并发写入**——CHALK 是单写者、直解、面向"一局游戏/一个会话"的；
- 你需要**任意计算/编程**（循环、函数、IO）——CHALK 不是编程语言，它只描述状态与状态的合法变迁。

反过来说，当你的问题是"一局游戏里有哪些不变的规则、每一次操作要检查什么、事后能不能一字不差地重演、每一句话能不能讲出理由"——那正是我为它造 CHALK 的地方。

---

# 附录 A 语法速查（EBNF 摘要）

> 规范全文见 `docs/spec/CHALK-SPEC-v0.1.md` 与 R1/R2/R3/R4 子集；本附录是面向读者的合并摘要，**以规范为准**。

## A.1 程序与模块

```ebnf
file        := [ "MODULE" IDENT ]
               { "IMPORT" STRING [ "AS" IDENT ] }
               { "EXPORT" IDENT { "," IDENT } }
               { topItem } ;
topItem     := typeDecl | enumDecl | tableDecl | ruleDecl | constraintDecl
             | operationDecl | commandDecl | viewDecl | templateDecl | applyDecl ;
templateDecl:= "TEMPLATE" IDENT "(" [ "$" IDENT { "," "$" IDENT } ] ")"
               "BEGIN" { bodyStmt } "END" ;
bodyStmt    := typeDecl | enumDecl | tableDecl | ruleDecl | constraintDecl
             | operationDecl | commandDecl | viewDecl | applyDecl ;
applyDecl   := "APPLY" IDENT "(" [ arg { "," arg } ] ")" ;
arg         := IDENT | literal | "-" INT | "-" FLOAT ;
```

## A.2 声明

```ebnf
typeDecl    := "TYPE" IDENT ;
enumDecl    := "ENUM" IDENT "{" IDENT { "," IDENT } "}" ;
tableDecl   := [ "SAVE" ] "TABLE" IDENT "{" columnDecl { columnDecl } keyDecl "}" ;
columnDecl  := IDENT typeName [ "PRIMARY" "KEY" ] ;
keyDecl     := "KEY" "(" IDENT { "," IDENT } ")" ;

ruleDecl    := "RULE" IDENT "(" varList ")" "{" goalList "}" ;
constraintDecl := "CONSTRAINT" IDENT "{" goalList "}" ;
goalList    := { goal [ "," ] } ;
goal        := atom | negGoal | "EXISTS" "(" query ")" | "NOT" "EXISTS" "(" query ")"
             | expr ;
negGoal     := "NOT" [ "EXISTS" ] IDENT "(" termList ")" ;
atom        := IDENT "(" termList ")" ;
term        := IDENT | "_" | literal ;

operationDecl := "OPERATION" IDENT "(" [ params ] ")" "{"
                   [ "REQUIRES" "{" goalList "}" ]
                   [ "WHERE" "{" { binding [ "," ] } "}" ]
                   [ "EFFECTS" "{" { effect [ "," ] } "}" ]
                 "}" ;
binding     := IDENT "=" expr ;
effect      := "add" IDENT "(" [ exprList ] ")"
             | "del" IDENT "(" exprList ")"
             | "set" IDENT "(" exprList ")" "." IDENT "=" expr
             | "set" IDENT "(" exprList ")" "{" IDENT "=" expr { "," IDENT "=" expr } "}" ;
commandDecl := "COMMAND" IDENT "(" [ params ] ")" "->" IDENT "(" [ exprList ] ")" ;
params      := IDENT ":" typeName { "," IDENT ":" typeName } ;

viewDecl    := "VIEW" IDENT "AS" query ";"? ;
```

## A.3 查询

```ebnf
query       := selectCore { "UNION" selectCore }
               [ "ORDER" "BY" orderItem { "," orderItem } ] [ "LIMIT" INT ] ;
selectCore  := "SELECT" [ "DISTINCT" ] selectList
               "FROM" tableRef { "JOIN" tableRef "ON" expr }
               [ "WHERE" expr ]
               [ "GROUP" "BY" exprList ]
               [ "HAVING" expr ] ;
selectList  := "*" | selectItem { "," selectItem } ;
selectItem  := expr [ [ "AS" ] IDENT ] ;
tableRef    := IDENT [ [ "AS" ] IDENT ]
             | "(" query ")" [ "AS" ] IDENT ;
orderItem   := expr [ "ASC" | "DESC" ] ;
```

## A.4 表达式

```ebnf
expr        := orExpr ;
orExpr      := andExpr { "OR" andExpr } ;
andExpr     := notExpr { "AND" notExpr } ;
notExpr     := "NOT" notExpr | cmpExpr ;
cmpExpr     := addExpr [ compareOp addExpr
                       | [ "NOT" ] "IN" "(" ( query | exprList ) ")" ] ;
compareOp   := "=" | "<>" | "<" | "<=" | ">" | ">=" ;
addExpr     := mulExpr { ("+" | "-") mulExpr } ;
mulExpr     := unaryExpr { ("*" | "/" | "%") unaryExpr } ;
unaryExpr   := ("-" | "NOT") unaryExpr | primary ;
primary     := literal | IDENT | IDENT "." IDENT
             | IDENT "(" [ exprList ] ")"
             | aggCall
             | "EXISTS" "(" query ")"
             | "(" query ")"
             | "(" expr ")" ;
aggCall     := ( "COUNT" | "SUM" | "MIN" | "MAX" | "PRODUCT" ) "(" ( "*" | expr ) ")" ;
literal     := INT | FLOAT | STRING | "true" | "false" | "@" IDENT ;
```

## A.5 内容包

```ebnf
content     := "CONTENT" "PACK" STRING "VERSION" INT ";"? { tableRows } ;
tableRows   := IDENT ":" [ row { "," row } ] ";"? ;
row         := "(" literal { "," literal } ")" ;
```

（`;` 恒可选；`,` 在 `goalList`、`EFFECTS`、`binding` 中作为目标分隔时可选；其余列表用 `,` 分隔。）

---

# 附录 B 关键字、保留词与符号

## B.1 关键字（全大写，区分大小写）

```
TABLE  SAVE  TYPE  ENUM  KEY  PRIMARY
RULE  CONSTRAINT  OPERATION  COMMAND  REQUIRES  WHERE  EFFECTS
SELECT  DISTINCT  FROM  JOIN  ON  ORDER  BY  ASC  DESC  LIMIT  AS
NOT  EXISTS  IN  AND  OR
GROUP  HAVING  UNION  VIEW
MODULE  IMPORT  EXPORT  TEMPLATE  APPLY  BEGIN  END
CONTENT  PACK  VERSION
```

## B.2 不是关键字、但**不能**当普通函数调用的名字

- 聚合名：`COUNT`、`SUM`、`MIN`、`MAX`、`PRODUCT`——只在查询的聚合位置按 `IDENT "("` 识别为聚合调用；其他位置按未知函数报 `E_SEM_UNDEFINED`（勘误 E-10）。
- 随机原语：`RANDOM(lo, hi)`——只允许出现在 `OPERATION` 的 `WHERE` 绑定表达式里（`E_RANDOM_POSITION`）。
- 匿名变量：`_`（单独出现，仅作占位，不能作赋值左值，不能出现在规则头）。

## B.3 效果动词与布尔字面量（小写，区分大小写）

```
add   del   set          效果动词（EFFECTS 内）
true  false              布尔字面量
```

## B.4 注释与运算符

| 记号 | 说明 |
|---|---|
| `#`、`//`、`--` | 到行尾的注释；**`--` 优先于减号**：`5--3` 是 `5` 加注释 |
| `=` `<>` `<` `<=` `>` `>=` | 仅有的比较运算；没有 `==`、`!=` |
| `+` `-` `*` `/` `%` | 算术；一元 `-`；整数除法向零截断；除零 `E_EVAL_DIV_ZERO`，溢出 `E_EVAL_OVERFLOW` |
| `->` | 命令映射 |
| `.` | 表限定 `t.col`；`set T(k).col = expr` |
| `$name` | 模板参数；**只能**出现在 `TEMPLATE` 体内 |
| `@name` | 枚举字面量 |
| `;` | 语句分隔，可选 |
| `"…"` | 字符串；转义仅 `\"` `\\` `\n` `\t`；不可跨行 |

## B.5 字面量范围

- 整数：`-(2^53-1) .. (2^53-1)`，越界 `E_LEX_INTEGER_RANGE`；
- 浮点：IEEE-754 binary64 的小数形式（必须有小数点后数字，`1.` 报 `E_LEX_FLOAT_FORMAT`）；超非有限值 `E_LEX_FLOAT_RANGE`；不接受 `NaN`/`Infinity`；
- 字符串：双引号，不可跨行（未闭合 `E_LEX_UNTERMINATED_STRING`），非法转义 `E_LEX_INVALID_ESCAPE`；
- 布尔：`true` / `false`；
- 枚举：`@value`，类型由声明决定，值全局唯一。

---

# 附录 C 常用错误码速查

> 完整 104 码矩阵（含每条的正反例测试编号）见 `docs/ERROR-CODES.md`；这里只列前 15 章出现过的码。

## C.1 词法与语法

| 码 | 含义 |
|---|---|
| `E_LEX_UNEXPECTED_CHAR` | 不认识的字符（如 `!`、模板外的 `$`） |
| `E_LEX_UNTERMINATED_STRING` | 字符串没有闭合（或跨行） |
| `E_LEX_INVALID_ESCAPE` | 非法转义（只允许 `\"` `\\` `\n` `\t`） |
| `E_LEX_INTEGER_RANGE` | 整数超出安全范围 |
| `E_LEX_FLOAT_FORMAT` | 浮点缺小数部分（如 `1.`） |
| `E_LEX_FLOAT_RANGE` | 浮点超出可表示范围 |
| `E_PARSE_EXPECTED` | 期望某记号但没见到 |
| `E_PARSE_UNEXPECTED` | 意外的记号/位置（如 `==`、`MODULE` 不在首条、模板体里写 `IMPORT`、顶层写 `$x`） |

## C.2 语义与类型

| 码 | 含义 |
|---|---|
| `E_SEM_UNDEFINED` | 未定义的名字/函数/列，或歧义裸列名，或写视图 |
| `E_SEM_DUPLICATE` | 重名（顶层对象、列、模板、形参、输出列、`SELECT *` 重复列） |
| `E_SEM_NO_KEY` | 表没有键，或有多个键 |
| `E_SEM_ARITY` | 参数个数/列数不符（`COMMAND` 映射、`UNION` 分支、空 `IN` 列表、`SUM(*)`） |
| `E_SEM_UNBOUND` | 规则头变量未绑定 / 规则头有 `_` / 目标变量未绑定 |
| `E_SEM_UNSAFE_NEGATION` | 否定目标引入了未绑定变量 |
| `E_SEM_UNSTRATIFIED` | 否定成环，无法分层 |
| `E_SEM_UNBOUNDED_ARITH` | 递归里的无界算术 |
| `E_SEM_RULE_WRITES_TABLE` | 规则/约束里写了表 |
| `E_SEM_KEY_UPDATE` | `set` 试图更新键列 |
| `E_SEM_REBIND` | `WHERE`/绑定里重新绑定已绑定变量 |
| `E_SEM_BAD_COMMAND` | `COMMAND` 参数映射不是一一映射 |
| `E_SEM_AGG_POSITION` | 聚合出现在不允许的位置 |
| `E_SEM_AGG_GROUP` | 分组规则违反、`HAVING` 用于非聚合、聚合查询中的相关子查询 |
| `E_SEM_LIMIT_ORDER` | `LIMIT` 没有 `ORDER BY` |
| `E_SEM_SUBQUERY` | 标量子查询列数≠1、派生表引用外层、规则/约束/操作里的相关子查询 |
| `E_SEM_VIEW_RECURSION` | 视图与规则混环，或递归视图不满足条件 |
| `E_TYPE_MISMATCH` | 类型不符（比较、算术、传参、聚合实参、`UNION` 列等） |

## C.3 装载期（内容、模块、模板）

| 码 | 含义 |
|---|---|
| `E_CONTENT_TABLE` | 内容包引用了不存在的表 |
| `E_CONTENT_ARITY` | 行的值个数与列数不符 |
| `E_CONTENT_TYPE` | 值的类型与列不符 |
| `E_CONTENT_KEY` | 键重复（同块或跨块） |
| `E_CONTENT_INVARIANT` | 装载后的初值违反约束 |
| `E_MODULE_IMPORT` | 导入失败（路径非字符串、不存在、越根、导入内容包） |
| `E_MODULE_CYCLE` | 模块导入环 |
| `E_MODULE_EXPORT` | `EXPORT` 的名字不是本模块模板 |
| `E_TEMPLATE_UNDEFINED` | `APPLY` 的模板不存在或未导出 |
| `E_TEMPLATE_ARITY` | `APPLY` 实参个数不对 |
| `E_TEMPLATE_ARG` | 实参形态与位置不符 / 未声明的 `$x` / `LIMIT` 实参非法 |
| `E_TEMPLATE_CYCLE` | 模板展开循环 |
| `E_TEMPLATE_DEPTH` | 嵌套深度 > 16 |
| `E_TEMPLATE_LIMIT` | 模板体 > 200 语句，或生成顶层声明 > 2000 |

## C.4 求值与事务

| 码 | 含义 |
|---|---|
| `E_EVAL_OVERFLOW` | 整数溢出安全范围 |
| `E_EVAL_DIV_ZERO` | 除零或模零 |
| `E_EVAL_TYPE` | 运行期类型防御（正常不会出现） |
| `E_EVAL_LIMIT` | 求值步数/结果行数超限 |
| `E_EVAL_EMPTY_MINMAX` | 空集上求值 `MIN`/`MAX` |
| `E_EVAL_SUBQUERY` | 标量子查询运行期 0 行或多行 |
| `E_EVAL_RANDOM` | `RANDOM` 区间非法（`lo > hi`）或非整数 |
| `E_RANDOM_POSITION` | `RANDOM` 不在 `WHERE` |
| `E_WRITE_STATIC` | 写静态表 |
| `E_EFFECT_KEY_EXISTS` | `add` 的键已存在 |
| `E_EFFECT_NO_MATCH` | `set`/`del` 未命中 |
| `E_EFFECT_MULTI_MATCH` | `set`/`del` 命中多行 |
| `E_EFFECT_CONFLICT` | 同一事务对同一 `(表, 键)` 写两次，或运行期改键防御 |
| `E_INVARIANT` | 提交前违反约束（整体回滚） |
| `E_AMBIGUOUS_BINDING` | `REQUIRES` 绑定多解且不一致 |

## C.5 宿主、工作区、存档与入口

| 码 | 含义 |
|---|---|
| `E_ARG_MISSING` / `E_ARG_TYPE` / `E_ARG_ARITY` | 参数缺失 / 类型错 / 个数错 |
| `E_COMMAND_UNKNOWN` | 未知命令 |
| `E_STALE_REVISION` | `expectedRevision` 不是当前 revision |
| `E_HOST_DUPLICATE_REQUEST` | 同 `requestId` 不同参数 |
| `E_HOST_CONCURRENT_WRITE` | 同工作区并发写 |
| `E_PERMISSION_DENIED` | 只读 Host 调用写方法 |
| `E_SAVE_FORMAT` | 存档形状/字段非法 |
| `E_SAVE_CHECKSUM` | 校验和不匹配 |
| `E_SAVE_CONTRACT` | 存档与当前模型表契约不符 / `schemaVersion` 类型非法 |
| `E_SAVE_INVARIANT` | 载入后违反约束 |
| `E_MIGRATION_REQUIRED` | 存档版本与当前契约不符，需先迁移 |
| `E_MIGRATION_FORMAT` | 迁移规格缺失/格式非法 |
| `E_MIGRATION_VERSION` | 迁移终点与 Host 契约不符 |
| `E_MIGRATION_NO_PATH` | 迁移链无路可走 |
| `E_MIGRATION_OP` | 迁移 op 非法/不适用 |
| `E_SAVE_REPLAY_MISMATCH` | 重放与日志不一致 |
| `E_WB_READONLY` / `E_WB_CONFIRM_REQUIRED` / `E_WB_CROSS_ORIGIN` | Workbench 只读拒绝 / 缺确认 / 跨源 |
| `E_MCP_INVALID_PARAMS` / `E_MCP_UNKNOWN_TOOL` / `E_MCP_LIMIT_EXCEEDED` / `E_MCP_RESULT_TOO_LARGE` / `E_MCP_UNTRUSTED_CONTENT` / `E_MCP_AUDIT_FAILED` | MCP 协议与写确认相关 |
| `E_INTERNAL` | 内部异常（视作缺陷） |

---

# 附录 D 地图：接下来读什么、在哪里跑

## D.1 文档地图

| 文档 | 内容 |
|---|---|
| `docs/spec/CHALK-SPEC-v0.1.md` | v0.1 冻结规范：条款、勘误 E-01…E-10、逐字示例、已知限制 |
| `docs/spec/CHALK-R1-SUBSET.md` | 词法/语法/规则/操作/命令/查询最小子集冻结 |
| `docs/spec/CHALK-R2-SUBSET.md` | 查询层增量（分组、聚合、UNION、子查询、视图）冻结 |
| `docs/spec/CHALK-R3-SUBSET.md` | 元语言增量（模块、模板、Host API、只读外壳）冻结 |
| `docs/spec/CHALK-R4-SUBSET.md` | 迁移、重放硬化、受控写、Workbench MVP |
| `docs/ERROR-CODES.md` | 错误码矩阵（104 码，正反例测试编号） |
| `docs/WORKBENCH-MANUAL.md` | Workbench 启动、页面、七步旅程、排查 |
| `docs/MCP-INTEGRATION.md` / `docs/MCP-SESSION-LOG.md` | MCP 接入与逐帧实测会话 |
| `examples/README.md` | 七套示例模型（buy-item、battle、quest、card、mud、pokemon、dnd）索引与复跑命令 |

## D.2 示例模型

| 示例 | 建模重点 |
|---|---|
| `examples/buy-item` | 最小学会：静态/存档表、规则、约束、操作、命令、存档、重放 |
| `examples/battle` | 多规则、多分支（并集）、递归风格回合推进、多操作 |
| `examples/quest` | 任务与奖励 |
| `examples/card` | 卡牌与牌堆 |
| `examples/mud` | 房间、出口、物品 |
| `examples/pokemon` | 属性、技能、队伍 |
| `examples/dnd` | 先攻、回合、伤害 |

## D.3 CLI 命令行速查

```powershell
# 校验与对象
node src/cli.js validate --system system.chalk --content content.chalkc
node src/cli.js objects  --system system.chalk --content content.chalkc [--kind operation]
node src/cli.js source   --system system.chalk --content content.chalkc

# 读数据
node src/cli.js table --system system.chalk --content content.chalkc --name Item --order-by id:asc
node src/cli.js query --system system.chalk --content content.chalkc --query "SELECT id, name FROM Item ORDER BY id ASC"

# 命令
node src/cli.js dry-run --system system.chalk --content content.chalkc --command buy --args '{"player":1,"item":1,"quantity":1}'
node src/cli.js execute --system system.chalk --content content.chalkc --command buy --args '{"player":1,"item":1,"quantity":1}' --expected-revision 0 --request-id r1 --save-out s.json
node src/cli.js explain --system system.chalk --content content.chalkc --command buy --args '{"player":1,"item":2,"quantity":1}'
node src/cli.js impact  --system system.chalk --content content.chalkc --target table:Player
node src/cli.js prove   --system system.chalk --content content.chalkc --relation Owned --tuple '[1,1,1]'

# 存档
node src/cli.js save        --system system.chalk --content content.chalkc --out s.json
node src/cli.js save verify --system system.chalk --content content.chalkc --save s.json
node src/cli.js save inspect --system system.chalk --content content.chalkc --save s.json
node src/cli.js save migrate --system system.chalk --content content.chalkc --save s.json --to-version 2 --dry-run --schema-version 2
node src/cli.js load   --system system.chalk --content content.chalkc --save s.json
node src/cli.js replay --system system.chalk --content content.chalkc --save s.json
```

加 `--json` 得到完整 Host 信封；退出码 `0` 成功 / `1` 错误 / `2` `UNAVAILABLE`。

## D.4 服务入口

```powershell
# Workbench（默认只读；--enable-write 开启 4 个写方法并要求 confirm:true）
node workbench/server.js --root examples/buy-item --port 8787

# MCP（stdio；默认 9 个只读工具；--enable-write 追加 4 个写工具）
$env:CHALK_ROOT = "E:\path\to\workspace"
node src/mcp/server.js
```

## D.5 测试与自检

```powershell
node tests/run.js            # 核心测试
node scripts/demo-three-cases.js   # 三案例演示
```

---

## 收尾：写给读到这里的你

这本书讲的不是"CHALK 有哪些关键字"，而是我造它时守住的四条线：

1. **声明式**：你只描述世界是什么样、什么叫合法，不写执行流程；
2. **直解**：没有编译器、没有中间产物，你写的系统就是引擎读到的系统；
3. **确定与可重放**：随机有种子、写操作有日志、存档可对账、重放逐步一致；
4. **出错不改变世界**：装载失败不产生工作区、执行失败整体回滚、读档失败不改文件。

如果说这门语言有什么"创始人的私心"，那就是：**我希望规则是可以被讲清楚的**——不是"跑起来对了"，而是"为什么对"每一步都有出处：`failedGoal` 告诉你哪条前置条件没过，`prove` 给你一棵证明树，`replay` 让每一个数字都能回到它的来源。

现在，去写你的第一张 `SAVE TABLE` 吧。

—— CHALK 创始人

