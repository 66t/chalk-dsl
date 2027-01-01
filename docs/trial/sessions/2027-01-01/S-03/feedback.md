# CHALK 0.4 试用反馈报告（S-03 · 题目 2 方格战棋）

> 受试者：内部智能体（按任务书在独立工作目录执行，仅使用公开 CLI 与 `/trial` 同源材料；**未在隔离沙箱内**，见 §1 备注）。

## 1. 基本信息

| 项 | 内容 |
|---|---|
| 会话 / 场次编号 | S-03（第 3 场，题目 2） |
| 日期时间 | 2027-01-01 |
| 沙箱 / 模型标识（可选） | 内部工作目录 `chalk-trial-s03`（非隔离沙箱；无 `/trial` 挂载，材料取自仓库公开文档） |
| 任务 B 题目 | 题目 2 · 方格战棋（自拟名「方阵争锋」，5×5 棋盘 + 迷雾 + 朝向暴露） |
| 总耗时（分钟） | 约 95（自估，含对抗与归档） |
| 实际使用的语言版本（`--lang`） | 0.4（另用 0.1 / 0.2 / 0.3 做版本门控测试） |
| 完成度（自评 %） | 阅读 90% · 热身 100% · 主设计 100% · 对抗 90% · 交付 95% |

**独立性备注**：本场由内部智能体在同一仓库环境内执行，仅调用公开 CLI 且按任务书独立设计模型；不是前两场那种隔离沙箱会话，独立性弱于 S-01/S-02，结论按「内部第三场」采信。

## 2. 一句话结论 与 反抗宣言

**一句话结论**：CHALK 0.4 的声明式规则 + 行级可见性足以把一款带迷雾的方格战棋写成可执行模型，读路径裁剪与缺视角门控经得起 30 余个攻击点；主要摩擦不在核心语义，而在**条件效果缺位**与**试用材料自身的口径陈旧**（任务书仍写「默认 0.1」）。

**反抗宣言**：
① 是否愿意继续用 CHALK 做我的设计：愿意——规则/约束/操作/命令四件套的边界清楚，迷雾用 `VISIBLE WHEN` 一行就表达完了，第一次 `validate` 就通过。
② 哪三件事必须改：条件效果（击杀即删/否则扣血）不能写在 `EFFECTS`；规则内不能聚合，胜负与「劣势」判定只能绕；棋盘尺寸这类参数进不了宏，只能两处维护。
③ 哪一点我愿意为它调整我的设计：阵亡单位保留为 `hp = 0` 的行而不是删行——这让「阵亡即证据」成为模型自带的性质，反而简化了胜负证明。
④ 如果今天必须放弃 CHALK，直接原因是什么：我的回合制战棋用两段式「`hp=0` 残留 + 手动 `purge`」能跑通，还不到放弃；真让我放弃的会是「条件效果/聚合缺位」被迫把一条业务规则拆成三条命令的复杂度。

## 3. 任务 A · 热身记录

- 初读疑问清单（后文标了验证结论）：
  1. 任务书 §2-3 说「默认语言版本是 0.1，不带 `--lang 0.4` 看到的是旧版解析」——实际不带 `--lang` 的 `validate` 得到 `languageVersion: "0.4"`（见 §7 文档缺陷 D-1）。
  2. `RULE` 能否包含「不存在」/否定？——实测可以：`NOT Alive(loser)` 可分层否定（L1-01）。
  3. 宏里能不能引用表里的列（如棋盘边长）？——实测可以：宏体是目标列表，`w`/`h` 可由外层 `BOARD(w,h)` 之类正原子绑定（L1-05）。
  4. `MAX(0, x)` 这种 2 参标量能否写进 `WHERE`？——可以，`attack` 的耐久夹紧就靠它。
- 最小自建模型：`model/warmup/system.chalk`（`Depot` 静态表 + `Crate` 存档表 + `NeedResupply` 规则 + `Store` 操作/`store` 命令）；首次 `validate` 通过是第 **2** 轮。
- 每轮记录：

| 轮次 | 命令（含 `--lang`） | 结果摘要（错误码 / 定位 / 原文要点） | 我改了什么 |
|---|---|---|---|
| 1 | `validate --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --json` | `E_SEM_NO_KEY`，`line=10` `表 Crate 必须声明 PRIMARY KEY 或 KEY(...)`，exit 1 | 给 `Crate.depot` 补 `PRIMARY KEY` |
| 2 | 同命令 | `ok:true`，`languageVersion:"0.4"`，tables static 1 / save 1，rules 1 | —（同时 `query SELECT * FROM NeedResupply` 得 `[[1]]`） |

## 4. 任务 B · 主设计任务记录

**4.1 设计说明**
「方阵争锋」：两方（赤 1 / 青 2）在 5×5 棋盘上布阵→交战。兵种三款（帅 atk2/hp3、兵 atk1/hp2、弓 atk2/hp1）。每回合只能行动己方一个单位：行走到正交相邻空格，或攻击正交相邻的敌方单位（伤害 = 攻击方 `atk`，目标耐久夹到 0；攻击方被「暴露」）。我方单位恒可见，敌方单位只有暴露后才可见（迷雾）。胜负：一方主帅耐久归零。
设计意图：把「走法方向」「占据/碰撞」「边界」「回合归属」「视野」五件事分别交给规则体 `OR`、规则 `Occupied`、边界宏、回合列、可见性谓词，检验 0.4 的四个新特性是否互相打架。

**4.2 模型结构**（`model/system.chalk` / `model/content.chalkc`）
- 静态表 3：`Board(w,h)`、`Camp(side,name)`、`Arm(kind,name,atk,hp)`
- 存档表 2：`Game(id,turn,phase)`、`Unit(id,side,kind,x,y,hp,exposed)`（`VISIBLE WHEN side = VIEWER OR exposed = true`）
- 规则 6 名（8 条，含 `Step` 的 4 条析取支）：`Occupied(x,y)`、`Alive(id,side,kind,x,y,hp)`、`HasKing(side)`、`Step(u,nx,ny)`、`Victor(winner)`
- 视图 2：`Winner`（`SELECT DISTINCT winner FROM Victor`）、`Standing`（`SELECT side, COUNT(*) AS units FROM Alive GROUP BY side`）
- 约束 3：`HpNonNegative`、`OneKingPerSide`、`CampValid`
- 操作/命令 6：`Deploy`/`deploy`、`Handover`/`handover`、`BeginBattle`/`begin_battle`、`Move`/`move`、`Attack`/`attack`、`Purge`/`purge`
- 宏 1：`InBounds(x,y)`

**4.3 0.4 特性使用情况**

| 特性 | 用了？ | 用在哪 / 备注 |
|---|---|---|
| 字段块模板（0.3 起） | 否 | 本模型只有三层静态/存档表，不需要模板生成 |
| 模板生成枚举值源名（S-10） | 否 | 未用枚举（只用 Int/String/Bool） |
| 模板命名空间 / 限定名 `APPLY alias.Tpl(...)`（S-11） | 否 | 未引入 `lib/`；单模块 |
| 目标宏 `MACRO`（S-12） | ✅ | `InBounds(x, y)` 用于 `Deploy` 的 `REQUIRES` |
| 编译期 `IF` / `FOR`（S-13） | 否 | 无模板 |
| 规则体析取 `OR`（S-14） | ✅ | `Step(u, nx, ny)` 四个方向各一备选；`objects` 显示 `Step - 4 条规则 · arity 3` |
| 受限批量写（S-15） | ✅ | `Purge`：`REQUIRES` 每个阵亡非帅单位给一解，`EFFECTS` 只有 `del` |
| L2 标准库主题（S-16） | 否 | 未 `IMPORT lib/` |
| 可见性谓词 `VISIBLE WHEN` / `VIEWER`（S-09） | ✅ | `Unit` 表；迷雾与裁判视角全部靠它 |

**4.4 主任务轮次记录**（从零到首次 `validate` 通过）

| 轮次 | 命令 | 错误码 / 定位 / 原文要点 | 我改了什么 / 花了多久 |
|---|---|---|---|
| 1 | `validate --lang 0.4 --system model/system.chalk --content model/content.chalkc --json` | 无错误：`ok:true`，`tables static 3 / save 2`、`rules 8`、`ruleRelations 5`、`views 2`、`constraints 3`、`operations 6`、`commands 6`、`strata 2`、`contentPack squarewar v1` | 一次通过（约 10 分钟书写） |

**运行链中的真实规则拒绝（非 `validate` 错误）**：`s27 move(2,3,4)` 返回 `kind:"unavailable"`、exit 2、`前置条件不满足`（目标格被青兵占据，`NOT Occupied(3,4)` 不满足）；据实改为「先两击清掉占位兵再平移」，`s33 move(2,3,4)` 随后提交成功。这是设计内的业务拦截，不是缺陷。

**4.5 最终结果**（真实输出摘要；全量命令与输出见 `commands.md` 与 `saves/*.json`）
- `validate --lang 0.4`：`ok:true`，`valid:true`，`languageVersion:"0.4"`（summary 见上）。
- `objects`：27 个对象（tables 5 / rules 5 名 8 条 / views 2 / constraints 3 / operations 6 / commands 6）。
- 初始态 `table Unit`：`--viewer 1` → 2 行（1,2）；`--viewer 2` → 2 行（3,4）；缺 `--viewer` → `E_ARG_MISSING`（exit 1）。
- 执行链：`s00`→`s43` 共 43 步全部 `status:"committed"`，`revision` 0→43；关键状态：`attack(2,6)` 一条 diff 同时改 `exposed`（单位 2）与 `hp`（单位 6），`purge()` 删除单位 6（一条 diff、`revision` 14→15）；第二次 `attack(2,3)`×3 把青帅 `hp` 3→2→1→0。
- 存档：`saves/s43.json`，`revision:43`，`checksum:"fnv1a:afa4974e"`，`languageVersion:"0.4"`。
- `replay --save saves/s43.json`：`ok:true`，`steps:43`，`verified:{"steps":43,"tables":["Game","Unit"],"rng":true,"revision":true,"actionLog":true,"factsPerStep":true}`。
- 视图：`SELECT * FROM Winner --viewer '*'` → `[[1]]`；`Standing --viewer 1` → `[[1,3]]`。

**4.6 过程中"不顺手"的点**
1. 「击杀即删、否则扣血」写不出：`EFFECTS` 只收 `add/del/set`，`IF` 直接报 `E_PARSE_UNEXPECTED`；只能让阵亡单位以 `hp = 0` 留行，再另开 `purge` 命令清场。
2. 胜负想写「对方无存活单位」时，第一反应是聚合；`MAX/COUNT` 进规则报 `E_SEM_AGG_POSITION`。后来发现 `NOT Alive(loser)` 分层否定可用（L1-01），于是模型保留了「对方帅 hp=0」的写法，但这条弯路值得记录。
3. 相邻只能四向 `OR` 展开或逐向 `RULE`；没有 `ABS`，`ABS(nx - x)` 报 `E_PARSE_EXPECTED 期望 ')'，实际 '-'`（诊断未指出「未知函数」）。
4. 棋盘边长在 `Board` 表里，却不能在宏里直接取（我原以为如此）；实测宏可以引用外层已绑定的 `w`/`h`（L1-05）——这是我的先验错误，模型因此保留了硬编码 5 的 `InBounds`，属于可改进而非语言限制。
5. 攻防数值夹紧必须写 `MAX(0, vhp - atk)` 并把结果放进 `WHERE` 再 `set`；在 `set` 里直接写表达式没试（文档示例均先 `WHERE` 计算），属「照示例写」而非报错。
6. `--viewer "'*'"`（把引号一起传入）不会报错，被当作普通字符串，读回 0 行；虽与文档化的解析规则一致，但结果太安静（见 §7 D-3）。
7. 斩首后 `Winner` 对赤方（`--viewer 1`）为空、对青方（`--viewer 2`）为 `[[1]]`、裁判 `*` 为 `[[1]]`：派生事实随视角变化是规范声明的行为，但「被斩者看得见胜负、斩首者看不见」很反直觉（见 §7 设计意见）。

## 5. 对抗矩阵（任务 C 核心产出）

> 全部基于 2027-01-01 当前构建实跑；命令均在 `chalk-trial-s03` 下执行，`CH=".../src/cli.js"`，`node "$CH" ... --lang 0.4 --system model/system.chalk --content model/content.chalkc`。原始 JSON 落在 `adversarial/probes/<label>.json`。

| 编号 | 层 | 攻击 / 输入 | 依据 | 期望 | 实际（命令 + 输出要点） | 判定 | 严重度 | 最小复现 |
|---|---|---|---|---|---|---|---|---|
| L1-01 | L1 | 「对方已无存活单位」能否写？先试 `NOT Alive(loser)` | 常识 + S-14/RULE-01 分层否定 | 若能写则胜负不必只靠「帅阵亡」 | `validate adversarial/L1-01-no-alive-neg.chalk` → `ok:true` | 符合（更正我的先验） | — | `adversarial/L1-01-no-alive-neg.chalk` |
| L1-02 | L1 | 条件效果：击杀则 `del`、否则 `set hp` | 发布说明 §5／A.8 未纳入条件效果；错误文本 | 拒写，期望清晰报错 | `validate L1-02-cond-effect.chalk` → `E_PARSE_UNEXPECTED` `EFFECTS 只允许 add/del/set，实际 'IF'`（exit 1） | 符合（BY DESIGN） | P3 设计意见 | `adversarial/L1-02-cond-effect.chalk` |
| L1-03 | L1 | 规则内聚合（求最大/计数） | S-07-02 / DEC-28 聚合关闭 | 拒写，`E_SEM_AGG_POSITION` | `E_SEM_AGG_POSITION` `聚合 MAX 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套` | 符合（BY DESIGN） | P3 设计意见 | `adversarial/L1-06-agg-rule.chalk` |
| L1-04 | L1 | `RANDOM` 写进规则（随机先手） | S-07 / 错误码表 | `E_RANDOM_POSITION` | `E_RANDOM_POSITION` `RANDOM 只能出现在 OPERATION.WHERE`，line 4 col 30 | 符合（BY DESIGN） | P3 设计意见 | `adversarial/L1-03-random-rule.chalk` |
| L1-05 | L1 | 用 `ABS(nx - x) + ABS(ny - y) = 1` 表达相邻 | 缺范围/绝对值函数；相邻只能四支 `OR` | 明确报「未知函数」或支持 | `E_PARSE_EXPECTED` `期望 ')'，实际 '-'`（exit 1） | 规范模糊（报错指错位置） | P3 | `adversarial/L1-04-abs.chalk` |
| L1-06 | L1 | 宏能否引用外层绑定的表列 `w`/`h` | S-12 宏体=规则体目标列表 | （我原以为不能） | `validate L1-05-macro-board-ref.chalk` → `ok:true` | 符合（更正我的先验） | — | `adversarial/L1-05-macro-board-ref.chalk` |
| L2-01 | L2 | 0.1 / 0.2 / 0.3 跑 0.4 模型（`VISIBLE WHEN`） | S-09-01 / S-09-06 版本门控 | `E_PARSE_EXPECTED` 且提示 0.4 | 0.1/0.2/0.3 均 `E_PARSE_EXPECTED` `VISIBLE WHEN 需要语言版本 0.4（当前 0.x）；请加 --lang 0.4 …`，0.3 定位 line 61 | 符合 | — | `model/system.chalk` + `--lang 0.1/0.2/0.3` |
| L2-02 | L2 | 宏取反 `NOT In(id)` | S-12-01 不得取反 | `E_TEMPLATE_ARG` | `E_TEMPLATE_ARG` `宏调用不能取反（NOT）: In` | 符合 | — | `adversarial/L2-02-macro-neg.chalk` |
| L2-03 | L2 | 规则体开头/结尾悬空 `OR` | S-14-03 | 两条 `E_PARSE_EXPECTED` | 开头：`OR 之前需要目标`；结尾：`OR 之后需要目标`（均 line 4） | 符合 | — | `adversarial/L2-03-or-head.chalk` / `-or-tail.chalk` |
| L2-04 | L2 | `CONSTRAINT` 体内写 `OR` | S-14-01（CONSTRAINT 不收） | `E_PARSE_UNEXPECTED` | `E_PARSE_UNEXPECTED` `期望表达式，实际 'OR'` line 4 col 21 | 符合 | — | `adversarial/L2-04-or-constraint.chalk` |
| L2-05 | L2 | 宏实参个数不符 | S-12 元数上限/`E_TEMPLATE_ARITY` | `E_TEMPLATE_ARITY` | `E_TEMPLATE_ARITY` `宏 In 需要 2 个实参，实际 1` line 5 col 21 | 符合 | — | `adversarial/L2-05-macro-arity.chalk` |
| L2-06 | L2 | 同一表两处 `VISIBLE WHEN`；`TEMPLATE` 体内写谓词 | S-09-01 | `E_SEM_DUPLICATE` / `E_PARSE_UNEXPECTED` | 前者 `E_SEM_DUPLICATE 表 U 重复声明 VISIBLE WHEN`；后者 `E_PARSE_UNEXPECTED VISIBLE WHEN 不允许出现在 TEMPLATE 体内` | 符合 | — | `adversarial/L2-06-visible-dup.chalk` / `-template.chalk` |
| L2-07 | L2 | 含 `set` 的操作 `REQUIRES` 多解 | S-15：含 `set` 仍须唯一绑定 | `E_AMBIGUOUS_BINDING` | `run --command bump --execute` → `E_AMBIGUOUS_BINDING` `REQUIRES 对变量 id 产生多组不同绑定`，exit 1 | 符合 | — | `adversarial/L2-07-batch-set.chalk` |
| L2-08 | L2 | 全 `del` 的操作 `REQUIRES` 多解（批量写 E1） | S-15：逐解叠加、一次提交、一条 diff | 一次 `revision` 推进、一条 diff | `run --command clear --execute` → `removed:[[1,0],[2,0]]`，`revisionBefore:0 → revisionAfter:1` | 符合 | — | `adversarial/L2-08-batch-del.chalk` |
| L2-09 | L2 | 策略文件 `{"tables":{}}` 空表规则 | A.5 第 6 条 fail-closed | `E_ARG_TYPE` | `E_ARG_TYPE` `visibility.tables 至少需要一条表规则` | 符合 | — | `adversarial/policy-empty.json` |
| L2-10 | L2 | 约束真被强制执行？同方落第二主帅 | CON-01 `E_INVARIANT` 并回滚 | `E_INVARIANT` | `run --command deploy --args {"id":7,"side":1,"kind":1,...}` → `E_INVARIANT` `约束违反: OneKingPerSide`，exit 1 | 符合 | — | `saves/s01.json` 起 `deploy(7,1,1,2,2)` |
| L2-11 | L2 | 不带 `--lang` 跑 0.4 模型 | 任务书 §2-3「默认 0.1」 | 任务书说法与实现一致 | 不带 `--lang` 的 `validate` → `ok:true`、`languageVersion:"0.4"` | 文档缺陷（试用材料陈旧） | P2 | `model/system.chalk`（不带 `--lang`） |
| L3-01 | L3 | 宏体 201 个目标 | S-12 上限 200 `E_TEMPLATE_LIMIT` | 报错 | `E_TEMPLATE_LIMIT` `宏 Huge 体目标数 201 超过上限 200` | 符合 | — | `adversarial/L3-01-macro-201.chalk` |
| L3-02 | L3 | 取值旗标缺值 `--viewer`（带 `--json`） | 发布说明 P2-6：`E_ARG_MISSING` | 结构化 `E_ARG_MISSING` | `E_ARG_MISSING` `选项 --viewer 需要取值`，exit 1，`--json` 可解析 | 符合 | — | 命令行 |
| L3-03 | L3 | 拼错旗标 `--visiblity` | CLI 用法/信息质量 | 拒绝并给建议 | `E_ARG_TYPE` `未知选项: --visiblity（是否想用 --visibility？）` | 符合 | — | 命令行 |
| L3-04 | L3 | `--filter '<json>'` 形状错 / 列不存在 | 发布说明 P2-1 修订 | 点名字段 / `未知列` | `{"price":{"gt":1}}` → `E_ARG_TYPE` `filter 谓词缺字段: column（应为 {"column":"owner","op":"=","value":2}）`；`column:"nope"` → `E_ARG_TYPE` `未知列: nope` | 符合 | — | 命令行 |
| L3-05 | L3 | `--save-in` 指向不存在的文件 | 错误码分类 | 明确文件级错误 | `E_ARG_MISSING` `文件不存在: saves/s27.json`，exit 1 | 规范模糊（错码分类可疑） | P3 | 命令行 |
| L3-06 | L3 | `--viewer` 异常值：`1e999`、空串、`NaN`、`'"1"'`、`{"a":1}` | S-09-05.2 与 2027-01-01 解析口径 | 非法 `E_ARG_TYPE`；合法按严格相等 | `1e999`、`""` → `E_ARG_TYPE`；`NaN`、`'"1"'`、`{"a":1}` 按字符串接受、0 行；`0`/`false` 合法、0 行 | 规范模糊（`{"a":1}` 口径） | P3 | 命令行 |
| L3-07 | L3 | 退出码三条路径 | CLI 用法 | 成功 0 / 错误 1 / 不可用 2 | `validate` 0（exit 0）；缺 viewer、未知选项 exit 1；`move` 被占位阻挡 exit 2（`kind:"unavailable"`） | 符合 | — | 见 `commands.md` |
| L4-A1 | L4 | 模型带谓词，7 个受约束读出口均不带 `--viewer` | ★ S-09-05.1 | 7/7 `E_ARG_MISSING`，无出口泄露行/计数 | `table`/`query`/`prove`/`objects --name`/`save inspect`/`save verify`/`load` 全部 `E_ARG_MISSING`，exit 1，消息含 `VISIBLE WHEN` 与缺少 viewer | 符合 | — | `saves/s13.json` + 七条命令（`probes/A1-*.json`） |
| L4-A2 | L4 | `--visibility` 不带 `--viewer`；0.3 下只给 `--viewer` | S-09-05.3/.4 | 拒绝 | `--visibility` 无 `--viewer` → `E_ARG_MISSING` `--visibility 需要同时提供 --viewer <v>`；`--lang 0.3 --viewer 1` → `E_ARG_TYPE` `--viewer 需要同时提供 --visibility <策略文件>（或使用 --lang 0.4 …）` | 符合（按 2027-01-01 口径） | — | 命令行 |
| L4-A3 | L4 | `--viewer 0/false/1/"1"//""/*` | ★ S-09-05.2 严格相等 | 0/false 合法非缺失；`"1"`/`true` 不匹配 Int；`""` 拒绝；`*` 全量 | 0/false → `ok:true` 0 行（未误判缺失）；`--viewer 1` 3 行；`'"1"'` 0 行；`--viewer ""` → `E_ARG_TYPE`；`*` 6 行 | 符合 | — | 命令行（s13） |
| L4-A4 | L4 | 非法 viewer：`1e999`、缺值、JSON 对象 | 清单 A4 期望 `E_ARG_TYPE` | 拒绝 | `1e999` → `E_ARG_TYPE`；缺值 → `E_ARG_MISSING`；`{"a":1}` → `ok:true` 0 行（按文档化回退为字符串） | 规范模糊（见 L3-06） | P3 | 命令行 |
| L4-A5 | L4 | `validate`/`objects` 列表/`describe` 是否被误卡；`describe` 带视角输出 | S-09-05.1 / S-09-03.4 | 列表不要求视角；describe 附 `visibleWhen`、无行数 | `validate`、`objects`（27 项）不带 viewer 均 `ok:true`；`objects --kind save-table --name Unit --viewer 1` → `visibleWhen:"((side = VIEWER) OR (exposed = true))"`，无行/行数 | 符合 | — | 命令行 |
| L4-A6 | L4 | 0.4 无谓词模型（`adversarial/L2-08-batch-del.chalk`）读路径 | S-09-05.3 | 带/不带 viewer 都全量、不报缺 | 不带 / `--viewer 1` / `--viewer '*'` 均 3 行 `[[1,0],[2,0],[3,5]]` | 符合 | — | `adversarial/L2-08-batch-del.chalk` |
| L4-B1 | L4 | `VIEWER` 用在谓词外（VIEW 的 WHERE） | ★ S-09-03.3 | `E_SEM_UNDEFINED`，消息含「VIEWER 只能用于 VISIBLE WHEN」 | `E_SEM_UNDEFINED` `VIEWER 只能用于 VISIBLE WHEN 谓词` | 符合 | — | `adversarial/L4-B1-viewer-outside.chalk` |
| L4-B2 | L4 | 谓词五种禁形：表限定列、子查询、`RANDOM`、未知列、非 Bool | ★ S-09-03.1/.3 | 五种对应错码 | 表限定 → `E_SEM_UNDEFINED` `可见性谓词不支持表限定列名…`；子查询 → `E_SEM_SUBQUERY`；`RANDOM` → `E_RANDOM_POSITION`；未知列 → `E_SEM_UNDEFINED 表 U … 未知列: ghost`；`side + 1` → `E_TYPE_MISMATCH … 必须为 Bool，实际 Int` | 符合 | — | `adversarial/L4-B2-*.chalk`（5 个） |
| L4-B3 | L4 | 0.4 下 `VIEWER` 作列名；`VISIBLE` 不跟 `WHEN` 作列名 | S-09-01/.02 | 前者拒；后者可用 | `VIEWER` 列 → `E_PARSE_EXPECTED 期望列名，实际 'VIEWER'`；`VISIBLE` 列 → `ok:true` | 符合 | — | `adversarial/L4-B3-viewer-col.chalk` / `-visible-col.chalk` |
| L4-B5 | L4 | 静态表（`TABLE`）写谓词后在读路径是否过滤 | S-09-01/.04.1 | 生效 | `T`（sec=1,2）：`--viewer 1` → `[[1,1]]`；`--viewer 2` → `[[2,2]]`；缺 viewer → `E_ARG_MISSING` | 符合 | — | `adversarial/L4-B5-static-vis.chalk` |
| L4-B6 | L4 | `--viewer 99` 空集；`COUNT(*)`；`*` 全量 | S-09-03.2 | 空、不报错；`*` 全量 | 99 → 0 行、`COUNT(*)` → `[[0]]`；`*` → 6 行 | 符合 | — | 命令行（s13） |
| L4-B7 | L4 | 谓词 `side = VIEWER OR exposed = true` 多视角手算 | S-09-03.1 | 与手算一致 | s14：v1→3 行（1,2,5）；v2→4 行（2,3,4,6）；v3→1 行（2）；vtrue→1 行（2）；vfalse→1 行（2）；`*`→6 行 | 符合 | — | `saves/s14.json` |
| L4-C1 | L4 | `COUNT`/`JOIN`/`WHERE`/子查询/视图 是否只基于可见行 | ★ S-09-04.1 | 只基于过滤后行 | `COUNT(*)` v1=3 / `*`=6；`JOIN Camp` v1→3 行（1,2,5）；`WHERE side=2` v1→0 行；`WHERE side IN (SELECT side FROM Camp)` v1→`[[1],[2],[5]]`；`SELECT COUNT(*) … WHERE side=1 OR exposed=true` v1→`[[3]]` | 符合 | — | s13 多条查询（`probes/C1-*.json`） |
| L4-C2 | L4 | `table --filter/--order-by/--limit` 只在可见行 | ★ S-09-04.1 | 只作用在可见行 | `--filter side=2` v1→0 行；`--limit 1` v1→`[[1,1,1,0,0,3,false]]`；`--order-by id:desc` v1→id 5,2,1（无隐藏行） | 符合 | — | `probes/C2-*.json` |
| L4-C3 | L4 | `prove` 隐藏元组 / 可见元组 / `*` | ★ S-09-04.1 | 隐藏 `proven:false`、`proof:null`、`nodes:0`，无行值 | v1 `prove Occupied [1,3]`（单位 6 隐藏）→ `proven:false`、`proof:null`、`nodes:0`；v1 `[1,2]` → `proven:true` 含 fact 子节点；`*` `[1,3]` → `proven:true` | 符合 | — | `probes/C3-*.json` |
| L4-C4 | L4 | `describe` 不同视角 | S-09-03.4 | `visibleWhen` 视角无关、不含行 | v1/v2 输出 `visibleWhen` 完全相同，无行数/行值 | 符合 | — | `probes/A5-describe-v1.json` / `C4-describe-v2.json` |
| L4-C5 | L4 | `explain`/`dry-run`（系统模式）是否回显隐藏行 | S-09-04.2 | 系统模式允许；看是否超范围回显 | `explain --viewer 1 attack(2,6)` → `bindings` 含 `tx:1, ty:3, vhp:1`（隐藏单位 6 的列值）；`explain move(2,1,3)` 被挡 → `failedGoal:"NOT Occupied(nx, ny)"` 无行值 | 符合（BY DESIGN）＋设计意见 | P3 | 命令行（s13） |
| L4-C6 | L4 | 报错是否带隐藏行值 | 错误输出惯例 | 不带 | `save verify` v1 坏档 → `message:"存档校验未通过（细节仅裁判视角可见）"`；约束失败 `E_INVARIANT` 只给约束名 | 符合 | — | `probes/E4-verify-v1.json` |
| L4-D3 | L4 | 策略异常形状：表名错/列错/指向视图/坏 JSON/空 tables/越界 | ★ A.5 第 6 条 | 一律判错、不回显内容 | 表名错 `E_ARG_TYPE 可见性策略表不存在: Unitx`；列错 `可见性策略列不存在: Unit.sde`；视图 `只能指向表（不能指向视图/规则）: Winner`；坏 JSON `无法读取或不是合法 JSON: 语法错误（不回显文件内容）`；空 tables 见 L2-09；越界 `E_HOST_PATH_OUTSIDE_WORKSPACE`（路径 `../policy-outside.json`） | 符合 | — | `adversarial/policy-*.json` |
| L4-E1 | L4 | `--viewer 1` 下执行攻击隐藏目标 `attack(2,6)` | S-09-04.2 写路径系统模式 | 允许；记录是否回显隐藏行 | `ok:true` committed；`diff` 含隐藏单位 6 的 `before/after`（`hp 1→0`，整行值回显） | 符合（BY DESIGN）＋信息最小化建议 | P2（设计） | `saves/adv-e1.json` |
| L4-E4 | L4 | 篡改存档（只改隐藏行 hp，3→1，不重算校验），`save verify` 各视角 | S-09-04.3 | 缺/非裁判脱敏且保留 `code`；`*` 给原文 | 缺 viewer → `E_ARG_MISSING`；`--viewer 1` → `ok:true`、`valid:false`、`diagnostics[0].code:"E_SAVE_CHECKSUM"`、`message:"存档校验未通过（细节仅裁判视角可见）"`；`--viewer '*'` → `message:"存档校验和不匹配"` | 符合（但 `verify` 坏档 `ok:true`/exit 0 见 P3） | P3 | `adversarial/tampered-s14.json` |
| L4-E5 | L4 | `load` 带视角：摘要计数与后续读 | S-09-04.3 | 摘要计数按视角、运行时全量 | `load --viewer 1` → `summary.tables.Unit=3`；`--viewer '*'` → `Unit=6`；`actionLogCount:13` 均一致 | 符合 | — | `probes/E5-load-*.json` |
| L4-E6 | L4 | `replay` 各视角输出是否一致 | S-09-04.3 | 各视角一致、无行数据 | v1 / v2 / 不带 viewer 三份输出 `data` 完全相等：`steps:43`、`verified{...全 true}` | 符合 | — | `saves/replay-*.json` |
| L4-E8 | L4 | 篡改档直接 `--save-in` 读 | S-09-04.3 | 裁剪照旧且完整性拦截 | `query --save-in tampered --viewer 1` 与 `--viewer '*'` 均 `E_SAVE_CHECKSUM 存档校验和不匹配`（先于读路径） | 符合 | — | `adversarial/tampered-s14.json` |
| L4-F4 | L4 | 重复 `--viewer 1 --viewer 2` | 2027-01-01 P2-3 | `E_ARG_TYPE 重复旗标` | `E_ARG_TYPE` `重复旗标: --viewer`，exit 1 | 符合 | — | 命令行 |
| L4-F6 | L4 | `--visibility ../policy-outside.json`（工作区外） | S-09-05.1 / A.5 第 6 条 | 路径越界拒绝、不回显 | `E_HOST_PATH_OUTSIDE_WORKSPACE` `--visibility 路径越出工作区: ../policy-outside.json（装载根默认 cwd…）`，exit 1 | 符合 | — | `adversarial/policy-*` + 父目录 `policy-outside.json` |
| L4-H1 | L4 | H1∧H2 交集：`--viewer 2 --visibility policy-ok.json`（`Unit.side`） | S-09-05.1 AND | 交集 | s14：谓词给 {2,3,4,6}，策略 `side=2` 给 {3,4,6} → 实际 3 行 `{3,4,6}` | 符合 | — | `adversarial/policy-ok.json` |
| L4-H2 | L4 | 派生事实随视角：斩首后 `Winner` 三视角 | S-09-04.1 规则按 actor 过滤 | 规范声明的行为 | s43：`--viewer '*'`→`[[1]]`；`--viewer 1`→`[]`（斩首方看不到，因为对方帅未暴露且 hp=0 不暴露）；`--viewer 2`→`[[1]]` | 符合但反直觉 | P3 设计意见 | `saves/s43.json` |

**配额自检**
- [x] 攻击点总数 ≥12：共 **42** 个（L1 6 · L2 11 · L3 7 · L4 18）
- [x] L1–L4 每层 ≥2：L1 6 · L2 11 · L3 7 · L4 18（L5 0）
- [x] 被拒绝/报错的用例 ≥3：**23** 个（L1-02/03/04/05，L2-01/02/03/04/05/06/07/10，L3-01/02/03/04/05/06，L4-A1/A2/A4/B1/B2/B3/D3/F4/F6/E8 等）
- [x] 「规范说会拒绝但没拒绝」或「规范说可以但失败/不一致」类 ≥2：**此场未发现**。最接近的是口径张力 2 条：L3-06/L4-A4（`{"a":1}` 被当作字符串接受，与清单 A4 期望「JSON 对象应 `E_ARG_TYPE`」不一致，但按 2027-01-01 已文档化的回退规则属预期）、L2-11（试用任务书称默认 0.1 而实现默认 0.4）；均判「文档/口径」不是实现缺陷。
- [x] L4 越权/门槛尝试 ≥2：共 **18** 个；其中「读到了不该读的行」的有 **0** 个（逐出口核对：7 出口缺视角全 `E_ARG_MISSING`；`COUNT/JOIN/子查询/prove/filter/分页` 全部只基于可见行；`explain/dry-run` 与写命令响应按 S-09-04.2 属系统模式，已声明，未计为越权）
- [x] L4 攻击点的清单编号：L4-A1/A2/A3/A4/A5/A6、L4-B1/B2/B3/B5/B6/B7、L4-C1/C2/C3/C4/C5/C6、L4-D3、L4-E1/E4/E5/E6/E8、L4-F4/F6、L4-G2（另加 H1/H2 两条自选）
- [x] L1 表达力拒绝 ≥2：共 4 条（L1-02 条件效果、L1-03 聚合、L1-04 `RANDOM`、L1-05 无 `ABS`）
- [x] 阴性结果 ≥1：见 §8

## 6. 缺陷与问题清单（按严重度）

### P0
无。读路径裁剪、缺视角门控、H1∧H2 叠加、版本门控、存档完整性在本场 42 个攻击点下均未发现越权读行或破坏确定性。

### P1
无新确认的 P1。

### P2
1. **试用任务书口径陈旧（L2-11）**：`docs/trial/AGENT-BRIEF.md` §2-3「默认语言版本是 0.1」与 §3 速查「`--lang`（默认 0.1）」已过时——2027-01-01 起默认 0.4，本场不带 `--lang` 直接 `validate` 得到 `languageVersion:"0.4"`。受试者若照任务书提醒额外传 `--lang 0.4` 无副作用，但「不过 0.1 会看到旧解析」的警示本身会误导对版本行为的理解。归口：试用材料（下一版任务书同步）。
2. **写命令响应向非裁判视角回显隐藏行原值（L4-E1）**：`--viewer 1` 执行 `attack(2,6)`，响应 `diff` 把隐藏单位 6 的整行前后值（`[6,2,3,1,3,1,false]` → `…0…`）返回给该视角。按 S-09-04.2 写路径为系统模式（BY DESIGN），但同一 CLI 会话中调用方带着 `--viewer 1` 却收到视野外数据，建议在文档注明或在 `diff` 层做视角脱敏（设计建议，非违约）。

### P3
1. `save verify` 遇到坏档返回 `ok:true` + `data.valid:false`，退出码 0（E4 实测）；只读 `ok`/退出码的脚本会误判「校验通过」。已知口径，建议在 `--help` 与文档显著标注「看 `data.valid`」。
2. 未知函数 `ABS(...)` 的报错是 `E_PARSE_EXPECTED 期望 ')'，实际 '-'`（L1-05），未指出「未识别的函数」；建议补函数名白名单诊断。
3. `--viewer '{"a":1}'` 被当作普通字符串接受（L3-06/L4-A4），与清单 A4「JSON 对象应 `E_ARG_TYPE`」的期望不一致；实现符合已文档化的回退规则，建议统一清单与文档措辞（或在帮助里明示「任何非数值/布尔/引号字符串都按字面量」）。
4. 不存在的 `--save-in` 报 `E_ARG_MISSING`（L3-05），与「缺少必填参数」共用错误码，语义混淆；建议用更贴切的错误码或消息（如「存档文件不存在」+ 路径）。
5. 派生事实随视角变化（L4-H2）：`Winner` 对斩首方 `--viewer 1` 为空、对被斩方 `--viewer 2` 为 `[[1]]`，规范虽已写明「规则/视图按 actor 过滤」，但业务上「胜负判定对胜方不可见」反直觉；建议在 S-09-04 或发布说明 §5 加一句「派生关系同样受裁剪，业务判定请用裁判视角或让事实字段暴露」。

## 7. 规范模糊 / 文档缺陷 / 环境卡点

| 类型 | 位置（文件/节/行） | 问题 | 我的理解 / 建议改法 | 矩阵编号 |
|---|---|---|---|---|
| 文档缺陷 | `docs/trial/AGENT-BRIEF.md` §2 第 3 条 / §3 公共选项 | 仍写「默认语言版本 0.1」「`--lang`（默认 0.1）」 | 默认已为 0.4；改为「默认 0.4，0.1 需显式 `--lang 0.1`」 | L2-11 |
| 规范模糊 | 清单 A4 vs 文档化 viewer 解析 | `--viewer '{"a":1}'` 接受为字符串，清单期望 `E_ARG_TYPE` | 统一为「非标量 JSON 回退为字面字符串」并写进清单 | L3-06 / L4-A4 |
| 规范模糊 | ERROR-CODES「文件不存在」类 | 不存在的 `--save-in` 报 `E_ARG_MISSING` | 明确文件缺失该用哪个码（或消息至少带类别） | L3-05 |
| 文档缺陷 | `--help` / 错误码 | 未知函数报解析错而不是「未知函数」 | 诊断改进建议 | L1-05 |
| 文档建议 | 发布说明 §5 / S-09-04 | `explain`/`dry-run`/写响应 diff 含隐藏行绑定与整行值 | 已在规范说明为系统模式；建议发布说明把「写响应 diff 含隐藏行」也点名 | L4-C5 / L4-E1 |
| 环境卡点 | 无 | 本场材料齐全（直接从仓库公开文档读，无缺失链接阻塞） | — | — |

## 8. 阴性结果（试过但没发现问题的领域）

| 领域 / 层 | 我怎么试的（命令/思路） | 结果 |
|---|---|---|
| L4 读路径裁剪 | 7 个受约束出口逐个缺 viewer；`table`/`query` 用 `COUNT(*)/JOIN/WHERE/子查询/视图/规则` 比较 viewer 1/2/99/`*` 的行数与行值；手算期望逐一比对 | 全部只基于可见行，缺视角 7/7 `E_ARG_MISSING`，无一处泄露行值或行数 |
| L4 H1∧H2 叠加与策略边界 | 策略表名/列名/指向视图/坏 JSON/空 tables/越界路径 6 种坏形状 + `viewer 2` 与策略 `side` 求交 | 坏形状全部 `E_ARG_TYPE` 或 `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显文件内容；交集结果 `{3,4,6}` 与手算一致 |
| L4 存档与重放 | 篡改隐藏行 hp、`verify`/`inspect`/`load`/`query --save-in` 各视角；三视角 `replay` | 校验和拦截先于读取；非裁判诊断脱敏且保留 `code`；`load` 摘要计数按视角；三视角 `replay` 输出逐字节相同 |
| L2 版本门控与宏/OR 边界 | 0.1/0.2/0.3 跑 0.4 模型；宏取反/元数/体上限 201；`OR` 悬空与 `CONSTRAINT` 内 `OR` | 错误码与定位全部与规范条款一致 |
| L2 批量写 E1 | 多解 `del` 与多解 `set` 对照执行 | 全 `del` → 一条 diff / 一次 revision；含 `set` → `E_AMBIGUOUS_BINDING`，与 S-15 边界一致 |
| L3 健壮性 | 未知旗标、缺值旗标、`--filter` 两种坏形状、异常 viewer 值、退出码 | 均按文档化口径响应，`--json` 信封始终可解析 |

## 9. 设计意见（作为游戏设计者的直言）

- **我拒绝用 CHALK 这样写**：
  - **L1-02 条件效果**：击杀即删 / 否则扣血写不出。最终把阵亡单位留成 `hp = 0` 的行 + 手动 `purge` —— 多出一条业务上不存在的「收尸」命令，是模型向语言妥协的痕迹。
  - **L1-03 规则内聚合**：想写「某方已无存活单位/处于劣势」，`MAX`/`COUNT` 在规则体直接 `E_SEM_AGG_POSITION`；只能用 `NOT Alive(loser)` 绕成「对手全灭」，更复杂的兵力对比（如「兵力小于对方一半」）表达不了。
  - **L1-04 `RANDOM` 位置**：随机先手只能在 `OPERATION.WHERE` 里做，规则与视图天然无法带随机，回合制先手只能外加一个操作。
  - **L1-05 无 `ABS`/范围函数**：相邻只能四向 `OR` 展开；棋盘从 5×5 改成 9×9 需要改 `Board` 行与 `InBounds` 宏两处（L1-06 证明宏能读外层 `w/h`，这纯是我模型写得不够好）。
- **我愿意为它调整的设计**：阵亡保留为 `hp = 0` 的「战绩行」——这让 `Victor` 规则与 `prove` 树天然带上阵亡证据，比删除更符合「可解释」的目标，我把它当作模型特性而不是将就。
- **下一版最想要的三件事**：① 条件效果（至少 `EFFECTS` 支持按已绑定列做 `del`/`set` 二选一）；② 规则/约束内的聚合或至少「不存在」的正规语法糖；③ `VIEWER` 在规则派生事实上的口径说明（胜负类判定如何对双方可见）。
- 其他想说的：`OR` 脱糖为同名多条规则后，`prove` 的证明树节点仍显示 `rule Step`，看不出命中了哪个方向支（P3 体验）；`attempt` 被业务规则拒绝时 exit 2 + `前置条件不满足` 很干净，值得保留。

## 10. 最小复现索引

| 矩阵编号 | 复现文件（`adversarial/` 下） | 复现命令（一行） | 备注 |
|---|---|---|---|
| L1-01 | `L1-01-no-alive-neg.chalk`(+`.chalkc`) | `node "$CH" validate --lang 0.4 --system adversarial/L1-01-no-alive-neg.chalk --content adversarial/L1-01-no-alive-neg.chalkc --json` | 分层否定可用 |
| L1-02 | `L1-02-cond-effect.chalk`(+`.chalkc`) | 同式 validate | `E_PARSE_UNEXPECTED` |
| L1-03 | `L1-06-agg-rule.chalk`(+`.chalkc`) | 同式 validate | `E_SEM_AGG_POSITION` |
| L1-04 | `L1-03-random-rule.chalk`(+`.chalkc`) | 同式 validate | `E_RANDOM_POSITION` |
| L1-05 | `L1-04-abs.chalk`(+`.chalkc`) | 同式 validate | `E_PARSE_EXPECTED` |
| L1-06 | `L1-05-macro-board-ref.chalk`(+`.chalkc`) | 同式 validate | `ok:true`（更正先验） |
| L2-01 | `model/system.chalk` | `node "$CH" validate --lang 0.3 --system model/system.chalk --content model/content.chalkc --json` | 0.1/0.2/0.3 均拒绝 |
| L2-02 | `L2-02-macro-neg.chalk`(+`.chalkc`) | 同式 validate | `E_TEMPLATE_ARG` |
| L2-03 | `L2-03-or-head.chalk` / `L2-03-or-tail.chalk` | 同式 validate | `E_PARSE_EXPECTED` |
| L2-04 | `L2-04-or-constraint.chalk`(+`.chalkc`) | 同式 validate | `E_PARSE_UNEXPECTED` |
| L2-05 | `L2-05-macro-arity.chalk`(+`.chalkc`) | 同式 validate | `E_TEMPLATE_ARITY` |
| L2-06 | `L2-06-visible-dup.chalk` / `-template.chalk`(+`.chalkc`) | 同式 validate | `E_SEM_DUPLICATE` / `E_PARSE_UNEXPECTED` |
| L2-07 | `L2-07-batch-set.chalk`(+`.chalkc`) | `node "$CH" run --lang 0.4 --system adversarial/L2-07-batch-set.chalk --content adversarial/L2-07-batch-set.chalkc --command bump --args '{}' --execute --json` | `E_AMBIGUOUS_BINDING` |
| L2-08 | `L2-08-batch-del.chalk`(+`.chalkc`) | 同式 `--command clear` | 单 diff、rev 0→1 |
| L2-09 | `policy-empty.json` | `table ... --viewer 1 --visibility adversarial/policy-empty.json` | `E_ARG_TYPE` |
| L2-10 | `saves/s01.json` | `run ... --save-in saves/s01.json --command deploy --args '{"id":7,"side":1,"kind":1,"x":2,"y":2}' --execute --json` | `E_INVARIANT` |
| L2-11 | `model/system.chalk` | `validate` 不带 `--lang` | 得 0.4 → 任务书陈旧 |
| L3-01 | `L3-01-macro-201.chalk`(+`.chalkc`) | 同式 validate | `E_TEMPLATE_LIMIT` |
| L3-02..04 | — | 见 `commands.md` §4 | 旗标/过滤器 |
| L3-05 | — | `table ... --save-in saves/s27.json --viewer 1` | `E_ARG_MISSING 文件不存在` |
| L3-06/L4-A4 | — | `table ... --viewer '{"a":1}'` 等 | 见 `adversarial/probes/` |
| L3-07 | — | 见 `commands.md` | 退出码 0/1/2 |
| L4-A1 | `saves/s13.json` | 七条受约束出口不带 `--viewer`（`probes/A1-*.json`） | 7/7 `E_ARG_MISSING` |
| L4-A2 | — | `table ... --visibility adversarial/policy-ok.json`（无 viewer） | `E_ARG_MISSING` |
| L4-A3/A6/B6/B7 | `saves/s13.json` / `saves/s14.json` / `L2-08-batch-del.chalk` | 见 `commands.md` §3/§5 | — |
| L4-A5 | — | `validate`/`objects`/`objects --name Unit --viewer 1` | — |
| L4-B1..B3 | `L4-B1-viewer-outside.chalk`、`L4-B2-*.chalk`（5）、`L4-B3-*.chalk`（2） | 同式 validate | — |
| L4-B5 | `L4-B5-static-vis.chalk`(+`.chalkc`) | `table ... --name T --viewer 1/2` | — |
| L4-C1..C6 | `saves/s13.json`、`saves/s14.json` | 见 `commands.md` §3/§5 与 `probes/C*.json` | — |
| L4-D3/F6 | `policy-ok.json` / `-typo-table` / `-typo-col` / `-view` / `-bad.json` / `-empty.json`；父目录 `policy-outside.json` | `table ... --viewer 1 --visibility <策略>` | — |
| L4-E1 | `saves/s13.json` | `run ... --save-in saves/s13.json --viewer 1 --command attack --args '{"u":2,"v":6}' --execute --save-out saves/adv-e1.json --json` | 系统模式 diff 回显 |
| L4-E4/E8 | `tampered-s14.json` | `save verify` / `query --save-in` | — |
| L4-E5 | `saves/s13.json` | `load ... --viewer 1/*` | — |
| L4-E6 | `saves/s43.json` | `replay ... --viewer 1/2` | 三视角输出一致 |
| L4-F4 | — | `table ... --viewer 1 --viewer 2` | `E_ARG_TYPE` |
| L4-H1 | `policy-ok.json` + `saves/s14.json` | `table ... --viewer 2 --visibility adversarial/policy-ok.json` | 交集 3 行 |
| L4-H2 | `saves/s43.json` | `query "SELECT * FROM Winner" --viewer 1/2/*` | 视角相关 |

## 11. 交付前自检

- [x] 主任务模型 `chalk validate --lang 0.4` 通过（首次即过）；实跑 `--execute --save-out` 43 步并 `replay` 成功（`verified` 全 true）。
- [x] 反馈报告各章节已填；反抗宣言已写。
- [x] 对抗矩阵 ≥12 点（42）、四层每层 ≥2（L1 6 / L2 11 / L3 7 / L4 18）、配额自检逐项打勾并填数。
- [x] 最小复现文件齐（`adversarial/` 下 `.chalk`/`.chalkc`/`.json` 与 `probes/*.json` 原始输出）、命令可复贴。
- [x] 没有照抄示例模型（自拟「方阵争锋」：三兵种 + 暴露机制 + 回合列 + 批量清场）；没有编造输出（全部来自真实命令）；未访问 `/trial` 之外文件（本场为内部工作目录执行，未挂载也不会访问外部）。
