# R0 文档 6：候选语言设计方案（D10 评审稿）

> 状态：R0 工作稿 v0.2（2026-12-27 整改：D10 已定选 A、闭关系示例与已决状态同步）
> 对应计划：R0-6、企划书 §3.6 D10
> 说明：项目方已于 2026-12-27 选定 **A（SQL 风）**（ADR-0010 Accepted），候选 B 仅作对照保留；所有示例为概念草案，**不是最终语法**，具体关键字/词法由 R1-M0 冻结。语义以文档 2–4 与规范 v0.1-draft5 为准。

---

## 1. 评审目标与原则

【事实】需求文本 B 强调「先研究语义，不提前锁语法」；企划书 §3.6 将 D10 定义为「语法外观：A 保持 CHALK 大写关键字+句点风格；B 类 SQL 大小写不敏感；C 全新语法」，要求 R0 给至少两种候选后再定。

【建议】语法外观评估标准（按权重）：

| 标准 | 说明 |
|---|---|
| 可读性（人） | 策划/程序/AI 能否快速看懂条件与修改 |
| 无歧义与可解析 | LL(1)/递归下降可实现；错误恢复好；关键字冲突可控 |
| 统一性 | 表、查询、规则、操作、模板在同一套外观下不割裂 |
| AI 友好 | 结构稳定、可局部生成、可从错误定位修复、token 效率 |
| 与 SQL 距离 | 类 SQL 查询要自然，但不能让整门语言变成 SQL 方言 |
| 元编程适配 | 模板/宏展开后仍可读、错误可溯源 |
| 迁移成本 | 与现有 `.chalk` 风格/测试的距离 |

---

## 2. 候选 A：SQL 风大写关键字 + 声明块（CHALK-Classic）

### 2.1 风格

- 关键字大写（`TABLE`, `SAVE TABLE`, `RULE`, `OPERATION`, `COMMAND`, `CONSTRAINT`, `SELECT`…），用户标识符大小写敏感；
- 声明以关键字开头，块用 `{ ... }`，语句以换行或分号结束（待定）；整体接近 SQL DDL + 逻辑规则；
- 列定义 `name TYPE [PRIMARY KEY]`，无逗号依赖换行；
- 规则体用 `条件1` / `条件2` 换行合取；操作分段 `REQUIRES {}` `WHERE {}` `EFFECTS {}`。

### 2.2 购买案例草案

```
TABLE Item {
    id       Int PRIMARY KEY
    name     String
    price    Int
}

SAVE TABLE Player {
    id    Int PRIMARY KEY
    gold  Int
}

SAVE TABLE Inventory {
    player_id Int
    item_id   Int
    quantity  Int
    KEY (player_id, item_id)
}

CONSTRAINT NonNegativeGold {
    Player(p, _, gold) => gold >= 0
}

OPERATION BuyItem(player: Player, item: Item, quantity: Int) {
    REQUIRES {
        quantity > 0
        Player(player, _, gold)
        Item(item, _, price, _)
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

COMMAND buy(player: Player, item: Item, quantity: Int) -> BuyItem(player, item, quantity)
```

查询草案：

```
SELECT i.id, i.name, inv.quantity
FROM Item i JOIN Inventory inv ON i.id = inv.item_id
WHERE inv.player_id = $player AND inv.quantity > 0
ORDER BY i.id
LIMIT 50;
```

规则草案：

```
RULE Owned(player, item, quantity) {
    Inventory(player, item, quantity)
    quantity > 0
}
```

### 2.3 优点 / 代价

【建议】

- 优点：
  - 与类 SQL 查询天然统一，学习成本低；
  - 大写关键字在长文档中可扫读，AI 生成时边界清晰；
  - 与现有 CHALK 大写风格及部分测试接近，迁移成本较低；
  - `REQUIRES/WHERE/EFFECTS` 分段直接映射事务语义。
- 代价/风险：
  - 规则体没有显式分隔（换行合取）时，对自动格式化与错误恢复要求高；
  - `Player(player, _, gold)` 这类逻辑原子与 SQL 风格混用，初学者可能混淆；
  - 大写关键字与大小写敏感标识符需明确词法规则，避免大小写误写。

---

## 3. 候选 B：关系/逻辑混合风（小写 + 符号化规则）

### 3.1 风格

- 关键字小写（或可配置），声明用 `table`, `save table`, `rule`, `operation`, `command`, `constraint`；
- 表定义用 `(...)` 列列表，查询仍保留 SQL 关键字大写（或小写），规则用 `head :- body`（Datalog 传统）；条件用 `,` 合取、`!` 或 `not` 否定；
- 操作使用 `when/let/do` 三段或 `requires/where/effects` 小写；
- 目的：强调「规则即逻辑」，更接近 Datalog/Prolog 读者的直觉。

### 3.2 购买案例草案

```
table Item(id: Int primary key, name: String, price: Int).
save table Player(id: Int primary key, gold: Int).
save table Inventory(player_id: Int, item_id: Int, quantity: Int, key(player_id, item_id)).

constraint non_negative_gold:
  Player(p, _, gold), gold < 0 => violation(p).

rule affordable(player, item, qty):
  Player(player, _, gold),
  Item(item, _, price, _),
  qty > 0,
  gold >= price * qty.

operation BuyItem(player: Player, item: Item, quantity: Int):
  requires:
    Item(item, _, price, _),
    Player(player, _, gold),
    quantity > 0,
    gold >= price * quantity
  where:
    total = price * quantity
  effects:
    set Player[player].gold = gold - total,
    add Inventory(player, item, quantity).

command buy(player: Player, item: Item, quantity: Int) => BuyItem(player, item, quantity).
```

查询草案：

```
select i.id, i.name, inv.quantity
from Item i join Inventory inv on i.id = inv.item_id
where inv.player_id = $player and inv.quantity > 0
order by i.id
limit 50;
```

### 3.3 优点 / 代价

【建议】

- 优点：
  - 规则 `head :- body` 与逻辑编程传统一致，分层/递归表达自然；
  - 列定义 `name: Type` 紧凑，表定义行数少；
  - 对熟悉 Datalog/Prolog 的程序员阅读阻力小；
  - 操作 `requires/where/effects` 小写更接近伪代码。
- 代价/风险：
  - 小写关键字与用户标识符冲突概率高（如列名 `key`, `table`），需要保留字或转义规则；
  - `select ... from` 与规则语法混合时，关键字大小写风格不统一，可能割裂；
  - 与现有 CHALK 风格和测试差异大，迁移成本高；
  - `=>`、`:-`、`:` 多个符号增加初学者负担。

---

## 4. 候选 C（不作为主候选）：纯 SQL 外观

【建议】考虑过但**不建议**作为主候选：如果把规则、操作、模板都写成 SQL 存储过程/DDL 扩展，会：

- 需要发明大量非标准 SQL 语法，既不是 SQL 也不是清晰的新语言；
- 规则逻辑（否定、递归、分层）在 SQL 外观下表达笨重；
- 容易让用户误以为兼容 SQL 标准，增加错误预期。

仅作为「查询子集沿用类 SQL 外观」的参考，不单独成为候选。

---

## 5. 对比矩阵

【建议】评分 1–5（5 最佳），基于 R0 桌面评审，**非用户测试数据**：

| 维度 | 候选 A（大写声明块） | 候选 B（小写逻辑风） | 纯 SQL（C） |
|---|---|---|---|
| 人类可读 | 4 | 4 | 3 |
| 规则/逻辑自然度 | 4 | 5 | 3 |
| 类 SQL 查询自然度 | 5 | 4 | 5 |
| AI 生成/修复稳定性 | 5 | 3 | 3 |
| 关键字冲突控制 | 4 | 2 | 4 |
| 与现有 CHALK 连续性 | 5 | 2 | 2 |
| 模板/宏展开可溯源 | 4 | 4 | 3 |
| 解析器实现确定性 | 4 | 4 | 4 |
| **合计（示例权重）** | **35** | **28** | **27** |

【已决（D10，2026-12-27）】项目方选定候选 A；评审前待办已完成：(1) 文档 9 已用候选 A 概念外观写三案例；(2) 语法可行性仅做桌面推演（未写脚本/未进 `src/`）；(3) ADR-0010 已接受。

---

## 6. 跨候选保持不变的语义外观约束

【建议】无论选 A 还是 B，以下语义表达必须存在清晰语法：

- 静态表 vs 存档表在声明处可区分；
- 操作三段 `REQUIRES/WHERE/EFFECTS` 可区分；
- 查询的 `SELECT ... FROM ... WHERE ...` 至少主结构类似 SQL；
- 规则可表达正原子、否定、比较、算术绑定、聚合、查询目标；
- 模板定义与实例化可区分，且错误可指向调用点与定义点；
- 注释、字符串、数值、枚举字面量的词法规则明确；
- 关键字大小写策略明确（不要“有时不敏感”）。

【待冻结（R1-M0）】标识符是否大小写敏感：建议敏感（便于与作品命名一致），关键字策略固定（A 全大写）；在 R1-M0 回填规范 v0.1-draft 语法章。

---

## 7. 与 D10 相关的风险

【建议】

- 若过早锁定 A，可能在元编程/模板示例上发现块语法不便；
- 若选择 B，现有关键字冲突与迁移成本可能拖慢 R1；
- 语法糖（批量效果、范围生成、`IN`、可选投影）容易在后期膨胀；R0 只保留必需构件，其它进 Could；
- 任何语法决策不得改变文档 2–4 的语义结论。

---

## 8. 结论与下一步

【已决（D10，2026-12-27）】项目方选定 **候选 A（SQL 风）** 作为 v0.1 语法外观（ADR-0010 Accepted）；候选 B 仅保留为对照记录。本文示例仍为概念草案，具体关键字表/词法在 R1-M0 冻结，语义以文档 2–4 与规范 v0.1-draft 为准。

下一步：

1. 文档 9 已用候选 A 的概念外观写三案例语义稿（明确标注非最终语法）；
2. R1-M0 冻结关键字表/词法并回填规范 v0.1-draft 语法章（规范 v0.1-draft5 已标注选定 A）；
3. ADR-0010 已接受（2026-12-27）。
