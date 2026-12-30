# 05 五种游戏规则表达验证 · 报告

> 编号：05（交付物；正式报告）
> 状态：**五游戏 × 两实现 + 新游戏接入测试全部跑通（E1）；缺口矩阵与两实现对照已出**｜日期：2026-12-30
> 基线（H0）：`7f0477f`（04 完结）｜配套方案：[05-FIVE-GAMES-PLAN.md](05-FIVE-GAMES-PLAN.md)｜探针数据：[data/exp05/](data/exp05/)
> 上游：[GOALS](../CHALK-0.2-GOALS.md) §3 G3/§5/§7.2/§7.4、[02](02-COMMON-STRUCTURE.md) §2/§3/§6、[03](03-CORE-PRIMITIVES.md) §6/§9、[04](04-LAYERING.md) §4.4/§7.5/§8.1
> 下游：06（条件形态样本）、07（边界样本）、09（双实现素材）、11（缺口归属）；回填 [04 §3.2 子命题④](../CHALK-0.2-GOALS.md)（L2 完备性）
> 性质：**只做"用 0.1 现行语法把五游戏跑通"的证据与缺口记录**；不写新关键字/新语法（06/07 的活），不做新旧优劣评价（09），不改冻结面。

---

## 1. 摘要（U1–U6）

**一句话**：在**零改解释器、零游戏专用关键字**的前提下，用 0.1 现行 48 关键字把五款离散游戏各写出一套**完整可执行**的最小规则（8 项齐备 + 失败分支），并各给「A 核心直写 / B 核心 + 标准库」两种实现；**11 个探针（10 臂 + 1 新游戏）全部 `validate` 通过、关键 query/prove/run 断言全部命中（`stepsMismatch=0`）**。缺口项均以**现行等价写法**实写并标注成本，供 06/07/09 使用。

**核心结论（`RES-05-xx`）**：

- **RES-05-01**：**通用性成立（E1）**——同一语言在零改核心下把俄罗斯方块、中国象棋、国际象棋、斗地主、炸金花五类差异极大的离散游戏定义出来并跑通（10 臂、每臂 8 项齐备）。
- **RES-05-02**：**两实现均成立（E1）**——A 臂（无 `IMPORT`/无库）与 B 臂（`IMPORT lib/geo.chalk` + `APPLY` 库模板）在五游戏各一对全部通过；B 臂库产物（`Offset`/`OffsetRow`/`MoveLog`）被 `query`/`prove`/`run` 直接识别（I1–I5）。
- **RES-05-03**：**6 条保留核心缺口均有可执行现行写法（E1）**——P-02-08 同名规则拆写、P-02-09 边界拦截、P-02-10 视图绕行、P-02-11 固定逐条写、P-02-12 代数连续段、P-02-26 底线 REQUIRES；形态交 06/07。
- **RES-05-04**：**新游戏接入成立（E1）**——此前非设计目标的**井字棋**仅用现有核心（60 有效行、9 规则、1 操作、1 命令、0 宿主、0 新关键字）即接入并跑通，验证 GOALS §7.4。
- **RES-05-05**：**L2 完备性在 10 臂范围内成立（部分，回填 04 §3.2④）**——`MoveTemplate`/`LogTemplate` 跨 W1/W2/W3/W4/W5 复用成功；但候选构件（网格/坐标、阶段机、资源结算）未全部独立成库，记 `待后续`。
- **RES-05-06**：零改解释器 / 零游戏专用关键字成立（`src/` 相对 H0 零改动；探针只用 48 关键字）。

---

## 2. 基线与方法

### 2.1 基线快照（H0）

- commit `7f0477f`（04 报告完结）；05 探针全部落 `docs/0.2/data/exp05/`，不改 `src/`、`docs/spec/`、`tests/`、`examples/`。
- `run-all --with-verify` 20/20；`check-doc-links` 0 断链；`scan-no-game-terms` 0 命中（报告 §10 复跑）。

### 2.2 方法

- **证据级别**：E1 = 可执行复现（`validate`/`query`/`prove`/`run` 信封）；E2 = 静态定位；E3 = 仅线索。
- **探针**：`P1 现状探针`——只写 0.1 现行语法的 `.chalk`/`.chalkc`，用 `src/cli.js` 跑；runner `scripts/audit/05-probe.js`（只读根仓库、写 `out/`、不入 `run-all`）。
- **臂**：`A` 核心直写（无 `IMPORT`）；`B` 核心 + 标准库（`IMPORT "../../lib/geo.chalk"`，复用 04 的 `MoveTemplate`/`LogTemplate`）。
- **判据**：每臂 `validate` 通过 + 8 项齐备 + 至少 1 个 `run` 产生正确 `diff` + 至少 1 个失败分支被拒（`unavailable`/`error`）。预注册预期与实际不符以实际为准并在 §10 记"预期被推翻"。

### 2.3 探针结果概览（`scripts/audit/05-probe.js`）

| 探针 | 游戏 | 臂 | validate | 步数 | mismatch |
|---|---|---|---|---|---|
| W1-A / W1-B | 俄罗斯方块 | 核心 / +库 | ✅ / ✅ | 12 / 11 | 0 / 0 |
| W2-A / W2-B | 中国象棋 | 核心 / +库 | ✅ / ✅ | 9 / 7 | 0 / 0 |
| W3-A / W3-B | 国际象棋 | 核心 / +库 | ✅ / ✅ | 8 / 9 | 0 / 0 |
| W4-A / W4-B | 斗地主 | 核心 / +库 | ✅ / ✅ | 8 / 9 | 0 / 0 |
| W5-A / W5-B | 炸金花 | 核心 / +库 | ✅ / ✅ | 9 / 8 | 0 / 0 |
| W6-NEW | 井字棋（新游戏） | 核心 | ✅ | 5 | 0 |

> 合计 **11 探针 / 0 mismatch**；每臂含至少一个 `unavailable` 失败分支（明细见附录 §10.3）。

---

## 3. U1 俄罗斯方块（G1）— `RES-05-01/03/06`

| 8 项 | 落点（A 臂 system.chalk） | 证据 |
|---|---|---|
| ① 数据模型 | `Board/Offset/Cell/Piece/Score/Status` | validate |
| ② 初始状态 | `.chalkc`：`Board(4,4)` + 空 `Cell` + 初始 `Piece` | validate |
| ③ 关键规则 | `Blocked`（越底/被占同名并集）、`FullRow` | prove `Blocked[1]`=false/true |
| ④ 合法行动 | `OPERATION drop/lock/clearrow/addscore` + `COMMAND` | run |
| ⑤ 条件判断 | `CanPlace`（`Blocked`）、`FullRow`（`VIEW RowFill`） | query `RowFill` 0/1 行 |
| ⑥ 状态转移 | `drop set`、`lock add×4+del`、`clearrow del×4` | run `lock` diff `[Cell,Piece]` |
| ⑦ 结束判定 | `RULE NoSpawn` + `finish set Status.over` | prove `NoSpawn`=true；run `finish` diff `[Status]` |
| ⑧ 失败分支 | 触底块 `drop` → `UNAVAILABLE` | run `drop` code=`UNAVAILABLE` |

- **缺口**：P-02-10（满行用 `VIEW RowFill AS SELECT y,COUNT(*) GROUP BY y` 绕行，规则内聚合不可 `E_SEM_AGG_POSITION`）；P-02-11（`lock` 固定 4 格逐条 `add`、`clearrow` 固定 4 条 `del` 可行；**整行下移为动态行集 → 记宿主/后续**）；P-02-08（消 1/2/3/4 行计分用 `LinePoints` 4 条同名规则拆写）。
- **B 臂**：`APPLY MoveTemplate(Offset,OffsetRow)` 生成偏移表 + 判定规则、`APPLY LogTemplate(MoveLog)` 生成落块史；`lock` diff 含 `MoveLog`。
- 状态：`已实现/已验证`。

---

## 4. U2 中国象棋（G2）— `RES-05-01/03`

| 8 项 | 落点 | 证据 |
|---|---|---|
| ① 数据模型 | `Board/Offset/Piece(side,kind,x,y)/MoveState/ResultState/MoveLog` | validate |
| ② 初始状态 | `.chalkc`：9×10 盘、红将(3,0)/黑将(4,9)/红炮(4,4)/中间子(4,5)/黑子(4,6)/红车(0,0) | validate |
| ③ 关键规则 | `CanStep`（偏移走一步、盘内、非己方）、`LegalMove`（将/帅九宫） | prove `CanStep[7,0,1]`=true |
| ④ 合法行动 | `OPERATION move` + `COMMAND` | run |
| ⑤ 条件判断 | `LegalMove`（非将 vs 将九宫范围，同名规则） | prove `LegalMove[1,4,0]`=true、`[1,2,0]`=false |
| ⑥ 状态转移 | `move set Piece.x/y` | run diff `[Piece]` |
| ⑦ 结束判定 | `finish set ResultState.over`（将死全称判定归宿主） | run diff `[ResultState]` |
| ⑧ 失败分支 | 将出九宫 `move` → `UNAVAILABLE` | run code=`UNAVAILABLE` |

- **缺口**：P-02-09（九宫边界用内联范围约束 `x2>=3,x2<=5,y2>=0,y2<=2` 拦截，**边界拦截而非钳制**）；P-02-10（炮架 `CannonCapture` 用**固定距离相关计数**简化：炮吃相邻两格外、中间一格有子；**任意距离相关计数不可写**，如实记）；P-02-15 历史（B 臂 `LogTemplate` → `MoveLog`）。
- **B 臂**：`APPLY MoveTemplate(Offset,OffsetRow)` + `APPLY LogTemplate(MoveLog)`；`move` diff 含 `MoveLog`。
- 状态：`已验证`。

---

## 5. U3 国际象棋（G3）— `RES-05-01/03`

| 8 项 | 落点 | 证据 |
|---|---|---|
| ① 数据模型 | `Board/Offset/Piece(side,kind,x,y,moved)/MoveState/ResultState/MoveLog` | validate |
| ② 初始状态 | `.chalkc`：白王(4,0)/白车(7,0)/白兵(0,6)/黑王(4,7)，均 `moved=false` | validate |
| ③ 关键规则 | `CanStep`、`CastleReady`（王/车 `moved=false` + 中间空） | prove `CastleReady[0]`=true |
| ④ 合法行动 | `move/castle/promote` + `COMMAND` | run |
| ⑤ 条件判断 | `CastleReady`（历史 moved + 中间空，P-02-08 分支） | prove/run |
| ⑥ 状态转移 | `castle set 两行`（王+车原子）、`promote del兵+add后` | run `castle` diff `[Piece]`、`promote` diff `[Piece]` |
| ⑦ 结束判定 | `finish set ResultState.over` | run diff `[ResultState]` |
| ⑧ 失败分支 | 兵非底线 `promote` → `UNAVAILABLE` | run code=`UNAVAILABLE` |

- **缺口**：P-02-15 历史（`moved` 列 + B 臂 `MoveLog`）；P-02-11（`castle` 同提交改王+车两行；`promote` del+add）；P-02-26（升变条件只能写 `REQUIRES Piece(pid,_,P,_,7,_)`，否则整命令不可用，表达不了"否则跳过 → 需 06"）；P-02-08（易位就绪分支）。
- **B 臂**：`MoveTemplate` + `LogTemplate`；`move` diff 含 `MoveLog`。
- 简化：`castle` 硬编码 id1=王/id2=车（content 固定），如实记。
- 状态：`已验证`。

---

## 6. U4 斗地主（G4）— `RES-05-01/03`

| 8 项 | 落点 | 证据 |
|---|---|---|
| ① 数据模型 | `Tile(tid,rank,suit)/Hand(seat,tid)/TableState(current,phase)/ResultState/MoveLog` | validate |
| ② 初始状态 | `.chalkc`：固定牌堆（宿主洗牌桩）+ 三家手牌 + `TableState(1,0,"PLAY")` | validate |
| ③ 关键规则 | `Pair`（同 rank 两张）、`Straight3`（连续 rank r,r+1,r+2） | prove `Pair[0,1,2]`=true、`Straight3[0,5]`=true |
| ④ 合法行动 | `play/playpair/pass` + `COMMAND` | run |
| ⑤ 条件判断 | `Pair`/本轮 `current=seat`/在手 `Hand` | run 非本轮 =`UNAVAILABLE` |
| ⑥ 状态转移 | `play del 一张`、`playpair del 两张`、`pass set current 轮转` | run diff `[Hand]`/`[TableState]` |
| ⑦ 结束判定 | `finish set ResultState.over`（有人出完由宿主判定） | run diff `[ResultState]` |
| ⑧ 失败分支 | 非本轮 `play` → `UNAVAILABLE` | run code=`UNAVAILABLE` |

- **缺口**：P-02-12（顺子用**代数连续** r,r+1,r+2 表达，非 6 排列；**变长顺子**未展开，如实记需窗口/排列）；P-02-11（`playpair` 固定删两张；动态行集需宿主）；P-02-22 隐藏手牌（`query` 不区分视角，**可见性归宿主过滤**，如实记）；P-02-13 洗牌（`content` 固定牌堆 = 宿主桩，**不实现真随机序列**）。
- **B 臂**：`APPLY LogTemplate(MoveLog)`；`play` diff 含 `MoveLog`。
- 状态：`已验证`（牌型/出牌/轮转；洗牌/可见性以宿主桩 + 约定记录）。

---

## 7. U5 炸金花（G5）— `RES-05-01/03`

| 8 项 | 落点 | 证据 |
|---|---|---|
| ① 数据模型 | `Tile/Hand/Stack(seat,chips,bet,active)/CapTable/Round/ResultState/MoveLog` | validate |
| ② 初始状态 | `.chalkc`：三家手牌（豹子/金花/对子）、筹码 100、`CapTable(1,50)`、`Round(1,0)` | validate |
| ③ 关键规则 | `HandRank`（`trips`/`flush`/`pair` 同名规则，P-02-08 分支） | prove 三种牌型均 true |
| ④ 合法行动 | `raise/fold` + `COMMAND` | run |
| ⑤ 条件判断 | `HandRank`、本轮 `current=seat`、封顶 `raw<=cap` | run 超额 =`UNAVAILABLE` |
| ⑥ 状态转移 | `raise set Stack(chips,bet)`、`fold set active=false` | run diff `[Stack]` |
| ⑦ 结束判定 | `finish set ResultState.over`（只剩一人由宿主判定） | run diff `[ResultState]` |
| ⑧ 失败分支 | 超封顶 / 非本轮 `raise` → `UNAVAILABLE` | run code=`UNAVAILABLE` |

- **缺口**：P-02-12（牌型判定 `HandRank` 同名分支）；P-02-08（牌型/比牌分支）；P-02-09（封顶用 `raw<=cap` **边界拦截**：超额 → `unavailable`；**钳制 min 形态待 07**，如实记）；P-02-13 洗牌（`content` 固定牌堆 = 宿主桩）。
- **B 臂**：`APPLY LogTemplate(MoveLog)`；`raise` diff 含 `MoveLog`。
- 简化（2026-12-31 排查并修补）：未做严格牌型全序比较（只判牌型种类）；**封顶仍为单座累计口径**——`raw = bet + amount`，`bet` 是该座本轮已下注而非全桌最大注/总注，`CapTable(1,50)` 只作单座上限（全桌/单注封顶需全场最大注聚合，属 P-02-10）。**已修补**：原 `nchips = chips - raw` 在二轮加注重复扣除前期 `bet`（原实测 bet=30/chips=70 再 raise 20 → chips 70→20），改为 `nchips = chips - amount`；补 `amount > 0`、`chips >= amount` 两条守卫。重跑 `05-probe.js` 后 11 探针 `stepsMismatch=0`，W5-A/B 被拒步 `failedGoal` 仍为 `raw <= cap` / `current = seat`；有效行由 94/94 → 96/96（§8.2 已同步）。
- 状态：`已验证`。

---

## 8. U6 横向收束

### 8.1 缺口矩阵（`GAP-05`）

| 缺口（03 判定） | 绑定游戏 | 现行写法（05 实写） | 结果 | 状态 |
|---|---|---|---|---|
| **P-02-08** 条件分支（→06） | G1/G3/G5 | 同名规则拆写（`LinePoints`×4、`LegalMove`×3、`HandRank`×3 等） | 通过；规则副本 3–4 条/处 | 已验证 |
| **P-02-09** 边界（→07） | G2/G5 | 内联范围拦截（`x2>=3..`、`raw<=cap`；W5 为**单座累计**口径） | 通过；**钳制 min 未实写**（待 07）；W5 封顶为简化口径（§10.1） | 已验证（拦截·简化） |
| **P-02-10** 聚合（→06/05） | G1/G2 | `VIEW RowFill` 视图绕行；`CannonCapture` 固定距离 | 通过；**任意距离相关计数不可写** | 已验证（简化） |
| **P-02-11** 批量写（→05） | G1/G3/G4 | 固定个数逐条 `add/del`（4 格/2 行/2 张） | 通过；**动态行集需宿主** | 已验证 |
| **P-02-12** 排序连续段（→05） | G4/G5 | `Straight3` 代数连续；`HandRank` 牌型 | 通过；**变长顺子未展开** | 已验证（简化） |
| **P-02-26** 条件效果（→06） | G3 | 升变条件写 `REQUIRES`（否则整命令不可用） | 通过；"否则跳过"表达困难 | 已验证 |
| **P-02-14** 走法偏移（L2） | G2/G3 | B 臂 `MoveTemplate` 承载偏移表 | 通过 | 已验证 |
| **P-02-15** 历史（L2） | G1/G2/G3/G4/G5 | B 臂 `LogTemplate` → `MoveLog` | 通过 | 已验证 |
| **P-02-13** 洗牌（宿主） | G4/G5 | `content` 固定牌堆（宿主桩） | 不实现真随机序列 | 待 08/11 |
| **P-02-22** 可见性（宿主） | G4 | `query` 不区分视角（宿主过滤） | 未实现安全过滤 | 待 08/11 |

### 8.2 两实现对照（`CMP-05`，只记数、不评优劣，评价留 09）

| 游戏 | A 有效行 | B 有效行 | A 规则/操作/命令 | B 规则/操作/命令 | 说明 |
|---|---|---|---|---|---|
| 俄罗斯方块 | 128 | 119 | 8/5/5 | 8/5/5 | B 省去手写 `Offset`/`MoveLog` 声明（库生成） |
| 中国象棋 | 86 | 81 | 6/2/2 | 6/2/2 | 同上 |
| 国际象棋 | 78 | 73 | 4/4/4 | 4/4/4 | 同上 |
| 斗地主 | 81 | 81 | 3/4/4 | 3/4/4 | B 用 `LogTemplate` |
| 炸金花 | 96 | 96 | 4/3/3 | 4/3/3 | B 用 `LogTemplate`；2026-12-31 修补 `raise` 后各 +2 守卫行 |
| 井字棋（新） | 60 | — | 9/1/1 | — | 仅核心接入 |

> 观察（仅陈述）：B 臂因把偏移表/历史日志下沉到库，`system.chalk` 有效行与手写 `TABLE` 数普遍略少于 A；库把"通用构件"与"游戏规则"分离。**表达成本优劣与概念负担评价留 09**（`RES-05-07`）。

### 8.3 标准库构件验证（`RES-05-08`）

- **`MoveTemplate`（走法/形状偏移表 + 判定规则）**：W1-B/W2-B/W3-B 复用成功，产物 `Offset`/`OffsetRow` 被 `query`/`prove` 识别。
- **`LogTemplate`（历史日志表）**：W1-B/W2-B/W3-B/W4-B/W5-B 复用成功，产物 `MoveLog` 被 `run` `diff` 识别。
- **候选构件**（网格/坐标、阶段机、资源结算）：本次未独立成库——网格/坐标计数由 `VIEW` 覆盖（G1）、阶段由"列 + 显式命令"覆盖（G4/G5 `TableState/Round`）、资源结算近 `Stack`（G5）。结论：**`MoveTemplate`/`LogTemplate` 确证通用价值**；网格/坐标可并入 `MoveTemplate` 泛化；阶段机/资源结算可作后续候选（需参数化、避免游戏名，符合 04 D-04-03）。

### 8.4 新游戏接入测试（`RES-05-04`，GOALS §7.4）

- **选型**：井字棋（Tic-Tac-Toe）——此前非设计目标、纯离散规则。
- **实现**：`W6-NEW/system.chalk`（60 有效行）：`Board/Cell` + `Filled` + `Win`（8 条同名规则表达 3 行/3 列/2 对角三连）+ `place`（占位/空标记守卫）。
- **结果**：`validate` 通过；`Win["X"]` 三连盘 =true、非三连=false；`place` 空格成功（diff `Cell`）、已占格 `UNAVAILABLE`。
- **结论**：**不改核心语法、不改解释器、0 新关键字、0 宿主**即可接入并跑通；表达困难仅"三连需 8 条同名规则"（成员/线枚举），无新构件诉求。**核心通用性得到验证**。

### 8.5 L2 完备性回填（`RES-05-05`，回 04 §3.2 子命题④）

- 04 §3.2 子命题④「第二层在 0.2 能成立（完备性）」原判 `待 05`。05 证据：**B 臂在 5 游戏全部成功以 `.chalk` 库模块承载通用构件并被统一识别**。
- 判定：**「在 10 臂 / 五游戏范围内成立（部分）」**——行走法偏移与历史日志两类构件完备；网格/阶段机/资源结算未独立成库，标 `待后续`。**不改变 04 层模型结论**，只补完备性证据。

---

## 9. 对 06/07/09/11 的移交

| 流向 | 移交内容 | 编号 |
|---|---|---|
| **→ 06 条件模型** | 条件分支现行样本：`LinePoints`（G1 计分）、`LegalMove`（G2 九宫）、`HandRank`（G5 牌型）、`CastleReady`（G3 易位）、`promote` 的 `REQUIRES` 底线（P-02-26 条件效果，否则整命令不可用）。**说明**：现行均靠 2–4 条同名规则拆写；06 需给出确定、可静态查错、书写顺序无关的自然条件表达 | `RES-05-03`；`GAP-05` |
| **→ 07 边界语义** | 边界现行样本：G2 九宫范围拦截、G5 封顶 `raw<=cap` 拦截（**单座累计口径**：`bet` 为该座已下注而非全桌最大注；全桌总注/单注上限需全场最大注聚合，属 P-02-10，不属 07 单独范围）。**说明**：05 只验证"越界拒绝"，**未实写钳制 `min/max`**（P-02-09 钳制形态待 07；`HP_new=MAX(0,...)` 只作验证用例的设计见 GOALS §0）；W5 还暴露"加注参数合法性（`amount>0`、`chips>=支出`）目前靠 `REQUIRES` 手写、无内建边界/校验形态" | `RES-05-03/06`；§10.1 |
| **→ 09 表达成本** | `CMP-05` 双实现规模表（§8.2）：每游戏 A/B 有效行、规则/操作/命令数；`GAP-05` 缺口副本数（同名规则 3–4 条等）。**只给素材，不做优劣评价** | `RES-05-07` |
| **→ 11 决策清单** | 缺口归属不改判（沿用 03/04）：P-02-08/09/26 形态交 06/07；P-02-10/11/12 保留核心；P-02-13/22 宿主；P-02-14/15 L2。**新事实**：洗牌/可见性在 05 只能以宿主桩表达（支持 DEC-07/P-02-13/22 归宿主）；L2 完备性部分成立（支持 DEC-05 采纳 L1/L2/L3/M/H 模型） | `RES-05-05/06` |

---

## 10. 风险、未决与自检

### 10.1 简化 / 不可写清单（`RES-05-12`，如实记录）

| 项 | 游戏 | 简化/不可写 | 影响 |
|---|---|---|---|
| 满行整行下移 | G1 | 仅删行，未做动态行集下移 | 动态行集 → 宿主/后续（P-02-11） |
| 任意距离炮架 | G2 | 固定距离（相邻两格）近似 | 相关区间计数不可写（P-02-10） |
| 将死全称判定 | G2 | 手动 `finish` | 需 NOT EXISTS 组合 + 宿主判死 |
| 易位 id 绑定 | G3 | 硬编码 id1=王/id2=车 | 仅演示 side0；通用化需按 side 定位 |
| 变长顺子 | G4 | 只做 3 张连续（代数）；变长未展开 | 变长需窗口/排列（P-02-12） |
| 隐藏手牌 / 洗牌 | G4/G5 | 宿主桩（固定牌堆 + 视角不过滤） | P-02-22/13 归宿主 |
| 牌型全序 | G5 | 只判牌型种类，未做严格大小比较 | 比牌顺序需更多同名规则 |
| 封顶口径 | G5 | 封顶按**单座累计** `bet+amount<=cap` 判；`bet` 为该座已下注，无全桌最大注/总注字段 | 加注大小比较、全桌/单注封顶 → 需聚合（P-02-10）→ 06/07 后续 |
| 二轮加注扣款 | G5 | ~~`nchips = chips - raw`（`raw = bet + amount`）重复扣除前期 `bet`~~ → **已修补（2026-12-31）**：`nchips = chips - amount`；修补后实测 bet=30/chips=70 再 raise 20 → chips 70→50、bet 30→50 | 已消除；样本规则缺陷，非引擎问题 |
| 加注参数校验 | G5 | ~~缺 `amount > 0`、`chips >= 支出`（实测 raise -10 → chips 100→110；chips=10 raise 30 → −20）~~ → **已修补（2026-12-31）**：`REQUIRES` 增 `amount > 0`、`chips >= amount`；修补后 -10 → `UNAVAILABLE (amount > 0)`、chips=10 raise 30 → `UNAVAILABLE (chips >= amount)` | 已消除；亦示核心无内建边界/校验原语（P-02-09→07） |

### 10.2 未决

1. 缺口正式形态（条件/边界/批量写/聚合/排序）——交 06/07/05 后续；05 只给现行样本与成本。
2. 标准库候选构件（网格/阶段机/资源结算）是否独立成库——交 05 后续 / 11（`RES-05-08`）。
3. 洗牌/可见性宿主接口成本——待 08 EXP-08（`待 08`）。
4. ~~W5 封顶样本缺陷是否修补~~ **已决（2026-12-31）**：`probes/W5-A|W5-B/system.chalk` 的 `raise` 已改 `nchips = chips - amount` 并补 `amount > 0`、`chips >= amount` 守卫；重跑 `05-probe.js` 得 `cases=11, stepsMismatch=0`；`CMP-05` 有效行 96/96，`05-results.*` 步骤/结果不变（被拒步 `failedGoal` 仍 `raw <= cap` / `current = seat`）。封顶仍为单座累计口径（§10.1）。

### 10.3 失败分支证据（每臂 ≥1）

| 探针 | 预期失败分支 | `failedGoal`（实测，首个不满足的 REQUIRES 子目标） | 实测码 |
|---|---|---|---|
| W1-A/B | 触底 `drop` | `NOT Blocked(id)` | `UNAVAILABLE` |
| W2-A/B | 将出九宫 `move` | `LegalMove(id, x2, y2)` | `UNAVAILABLE` |
| W3-A/B | 兵非底线 `promote` | `Piece(pid, side, "P", x, 7, _)` | `UNAVAILABLE` |
| W4-A/B | 非本轮 `play` | `current = seat` | `UNAVAILABLE` |
| W5-A/B | 超封顶 `raise`（60>cap 50） | `raw <= cap` | `UNAVAILABLE` |
| W5-A/B | 非本轮 `raise`（seat 1） | `current = seat` | `UNAVAILABLE` |
| W6-NEW | 已占格 `place` | `NOT Filled(x, y)` | `UNAVAILABLE` |

**归因复核（2026-12-31）**：14 个被拒步骤（11 臂，W5 两处）逐一用 `explain` 复跑，`failedStage=requires`、`failedGoal` 与上表一一对应；**全部是各臂 `REQUIRES` 守卫按设计失效，不是解释器缺陷或探针写错**。逐条核对：

- **W1**：`t1` 中 `Board(4,4)`、`Piece(1,"O",0,2)`、偏移含 `(0,1)/(1,1)` → `yy = 2+1+1 = 4 >= h` 越底，`Blocked(1)` 成立（`prove Blocked[1]` = true）；`t1` 无 `Cell` 行，故非占位分支。同命令 `t0` 成功。
- **W2**：`id=1` 为 `G(3,0)`，`prove CanStep[1,2,0]` = true（走法表允许 `(-1,0)`），但将分支被 `x2 >= 3`（九宫左界）拒绝，非将分支被 `kind <> "G"` 拒绝 → `LegalMove` 三条同名规则全不成立。同命令 `(1,4,0)` 成功。
- **W3**：`t0` 中 `pid=3` 为 `(3,0,"P",0,6,false)`，`y=6≠7`；`t1` 仅把该兵改为 `y=7` 后同一 `promote` 成功 → 唯一失败点是底线约束。
- **W4**：`TableState(1,0,"PLAY")` 成立、`current=0≠seat=1`；`Hand(1,6)` 存在（后续子句亦满足）→ 唯一失败点是非本轮。同命令 `seat=0` 成功。
- **W5**：`seat=0, amount=60` → `raw = bet(0)+60 = 60 > cap 50`（此前 `Round/Stack/CapTable` 均成立）；`seat=1, amount=10` → `current=0≠1`（`Stack(1,…)` 存在、`raw=10<=50`）。同命令 `seat=0, amount=30` 成功。
- **W6**：`Cell(0,0,"X")` 存在（`prove Filled[0,0]` = true）→ `NOT Filled` 失败；同命令 `(1,1)` 成功。

说明：`failedGoal` 只报**首个**不满足的子句；上表对排在它之后的子句（W4 的 `Hand(seat,tid)`、W6 的 `m <> ""`）做了独立数据核对，均成立，故拒绝原因唯一。另：W5 的封顶比较对象是**该座本轮已下注 `bet`**（非全场最大注），是样本规则的简化，与本次归因无关。

### 10.4 复跑命令

```bash
node scripts/audit/05-probe.js          # 11 探针，期望 cases=11 stepsMismatch=0
node scripts/run-all.js --with-verify   # 20/20
node scripts/check-doc-links.js         # 0 断链
node scripts/scan-no-game-terms.js      # 0 命中（src/ 零改动）
```

### 10.5 DoD 自检（对照 05-P §9）

- [x] exp05 README/lib/probes/out/results 齐全；`05-probe.js` 可复跑
- [x] 五游戏 × 8 项 × 两实现（A/B）全部 E1；每游戏 ≥1 失败分支被拒并记码
- [x] 两实现判据：A 无 `IMPORT`；B `IMPORT`+`APPLY` 库模板且产物被 `query`/`prove`/`run` 识别
- [x] 缺口矩阵覆盖全部绑定项；不可写/简化/宿主项如实记录
- [x] 标准库构件：`MoveTemplate`/`LogTemplate` 复用成功；候选构件结论已给
- [x] 新游戏接入测试（井字棋）不改核心、记录困难与诉求
- [x] 报告含 10 节；结论带 `RES-05-xx`、证据、去向
- [x] 结论带状态标注；无伪造关键字/伪代码
- [x] 根仓库相对 H0 只新增 `docs/0.2/05-*.md`、`data/exp05/**`、`scripts/audit/05-probe.js`、索引；`src/spec/tests/examples` 零改动
- [x] `run-all` 20/20、`check-doc-links` 0 断链、`scan-no-game-terms` 0 命中
- [x] 05 报告、`docs/README.md`、`GOALS §8` 已同步