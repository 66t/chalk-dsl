# 05 评估数据目录（`docs/0.2/data/exp05/`）

> 配套方案：[05-FIVE-GAMES-PLAN.md](../../05-FIVE-GAMES-PLAN.md)（§3 方法、§5 六个评估单元）。
> 当前状态（2026-12-30）：**已完成**——五游戏 × 两实现（`W1`–`W5` 各 A/B）+ 新游戏接入测试（`W6-NEW` 井字棋）全部跑通（11 探针 `stepsMismatch=0`）；缺口矩阵/两实现对照见 [05 报告](../../05-FIVE-GAMES.md)。

## 1. 目录约定

```text
docs/0.2/data/exp05/
  README.md                 本文件
  lib/                      标准库模块（.chalk，仅 0.1 语法；供 B 臂 IMPORT）
  probes/
    W1-A/                   俄罗斯方块 · 核心直写（无 IMPORT/无库）
      system.chalk
      t0.chalkc t1.chalkc … 不同初始状态（SAVE TABLE 初值）
    W1-B/                   俄罗斯方块 · 核心 + 标准库（IMPORT lib）
    W2-A/ W2-B/ …          中国象棋 …（后续）
  out/
    <id>.json               每个探针的 CLI 调用与完整信封
    05-results.json         汇总 JSON（case/steps）
    05-results.txt          TSV 汇总
```

## 2. 运行

- 全部：`node scripts/audit/05-probe.js`（只读根仓库；只写 `out/`；不进 `run-all`）
- 单探针：`node scripts/audit/05-probe.js --id W1-A`
- 列表：`node scripts/audit/05-probe.js --list`

## 3. 纪律

- 探针**只用 0.1 现有语法与关键字**；不伪造 0.2 关键字（不使用任何新语法糖/边界函数/可见性谓词）。
- 缺口项（P-02-08/09/10/11/12/26）用**现行等价写法**实写并标"形态待 06/07"；不做新语法提案。
- `expect` 是**预注册预期**，只在 runner 中做归类；实测推翻预期的，在报告 `05-FIVE-GAMES.md` 留"原预期 → 实测"。
- 失败分支（非法行动 `unavailable` / 越界 `error`）原样保留（`out/<id>.json` 存完整信封）。
- 库模块 `lib/*.chalk` 不含游戏名、不含新关键字；B 臂复用 04 的 `MoveTemplate`/`LogTemplate`。
- 不改 `src/`、`docs/spec/`、`tests/`、`examples/`；不建沙箱、不打补丁。
## 4. 失败分支归因复核（2026-12-31）

对 11 臂的 14 个被拒步骤（`05-results.txt` 中 `code=UNAVAILABLE` 行），用 `explain` 逐条复跑并核对状态数据，确认 **全部由各臂 `REQUIRES` 守卫按设计拒绝**，`failedStage=requires`，`failedGoal` 如下（详表与逐条核对见 [05 报告](../../05-FIVE-GAMES.md) §10.3）：

| 探针 | 被拒步骤 | `failedGoal` |
|---|---|---|
| W1-A / W1-B | `t1` `drop_cmd{id:1}` | `NOT Blocked(id)` |
| W2-A / W2-B | `t0` `move_cmd{id:1,x2:2,y2:0}` | `LegalMove(id, x2, y2)` |
| W3-A / W3-B | `t0` `promote_cmd{pid:3,nid:9}` | `Piece(pid, side, "P", x, 7, _)` |
| W4-A / W4-B | `t0` `play_cmd{seat:1,tid:6}` | `current = seat` |
| W5-A / W5-B | `t0` `raise_cmd{seat:0,amount:60}` | `raw <= cap` |
| W5-A / W5-B | `t0` `raise_cmd{seat:1,amount:10}` | `current = seat` |
| W6-NEW | `t0` `place_cmd{x:0,y:0,m:"O"}` | `NOT Filled(x, y)` |

复核口径：`failedGoal` 是**首个**不满足的 REQUIRES 子句；其后的子句若存在（W4 的 `Hand(seat,tid)`、W6 的 `m <> ""`）另行核对数据成立。同一命令在每个探针中均有成功步骤（W1 `t0` drop、W2 `(1,4,0)`、W3 `t1` promote、W4 `seat=0` play、W5 `amount=30`、W6 `(1,1)`），故不存在"规则写错导致该命令恒不可用"。

### 4.1 W5 封顶规则简化与修补（2026-12-31）

初版 `W5-A/W5-B` 的 `raise`:

```text
raw = bet + amount        # bet = 该座本轮已下注（Stack.bet），非全桌最大注
raw <= cap                # CapTable(1,50) 单座上限
nchips = chips - raw      # 二轮加注会重复扣除前期 bet
```

排查实测（临时内容包 + `W5-A/system.chalk`）：

| 项 | 修补前实测 | 修补后实测 |
|---|---|---|
| 口径：单座累计而非全桌/单注（保留简化，属 P-02-10 聚合缺口） | 三家各 `bet=50`（总 150 > cap 50）后 `raise(0,0)` 仍 `available`（`raw=50`） | 仍保留：他家各 50、本人 `bet=40/chips=60` 时 `raise 10` → `raw=50` 通过（总 150） |
| 二轮加注重复扣款 | `bet=30/chips=70` 再 `raise 20` → `raw=50`、chips 70→20（应为 70→50） | 已修：chips 70→50、bet 30→50（`nchips = chips - amount`） |
| 缺 `amount > 0` | `raise -10` 通过 → chips 100→110、bet 0→−10 | 已修：`UNAVAILABLE (amount > 0)` |
| 缺 `chips >= 支出` | `chips=10` 时 `raise 30` 通过 → chips 10→−20 | 已修：`UNAVAILABLE (chips >= amount)` |

修补后的 `raise`（A/B 同构）：

```text
REQUIRES {
  Round(1, current)
  current = seat
  Stack(seat, chips, bet, true)
  CapTable(1, cap)
  amount > 0
  chips >= amount
  raw = bet + amount
  raw <= cap
}
WHERE { nchips = chips - amount }
EFFECTS { set Stack(seat) { chips = nchips, bet = raw } }
```

重跑：`node scripts/audit/05-probe.js` → `cases=11; stepsMismatch=0`；W5-A/B 被拒步 `failedGoal` 仍为 `raw <= cap`（seat 0, amount 60）与 `current = seat`（seat 1, amount 10）；`05-results.*` 步骤/结果不变（重跑仅产生 `elapsedMs`/`when` 时序差异，已还原为提交版）；`CMP-05` 有效行 94/94 → 96/96（每臂 +2 守卫行）。

影响面：**仅 W5**（十一个臂中只有 W5 有累计量扣减与上限比较；W1/W2/W3/W4/W6 的边界均为常量或单行局部比较，无同类问题）。剩余简化：封顶仍为**单座累计**口径——05 对 P-02-09 只证明"单座累计 ≤ cap 的边界拦截"，**未证明**全桌注池封顶、单注封顶与钳制（`min/max`）；详见 [05 报告](../../05-FIVE-GAMES.md) §7、§8.1、§9、§10.1。
