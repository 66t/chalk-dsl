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