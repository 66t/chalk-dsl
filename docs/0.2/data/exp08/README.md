# 08 实验数据目录（`docs/0.2/data/exp08/`）

> 配套方案：[08-ARCHITECTURE-IMPACT-PLAN.md](../../08-ARCHITECTURE-IMPACT-PLAN.md)（§3 方法、§4 共享基线、§5 十个实验）。
> 当前状态（2026-12-31）：**已完成**。10 个实验均有 `prereg.md` 与 `result.md`；`out/` 有 33 个原始输出（含收尾补跑 C2 全量回归日志）（JSON 样本结果 + 回归日志）；臂补丁 12 份（A1/A2、B1/B2、C1/C2/C4、E1/E2、F1、I2、J1）；正式报告见 [08-ARCHITECTURE-IMPACT.md](../../08-ARCHITECTURE-IMPACT.md)。沙箱本体在 `.chalk-tmp/arch08/`，**不入库**。

## 0. 目录清单（已产出的实验文件）

| 实验 | 问题 | 结论条目 | 臂补丁 | 关键 `out/` |
|---|---|---|---|---|
| EXP-01 | Q1 IF/ELSE 层级 | RES-08-01 | `ARM-a1.patch`、`ARM-a2.patch` | `EXP-01-A1.json`、`EXP-01-A2.json`、`EXP-01-A1-reg2.txt`（`EXP-01-A1-reg.txt` 为初版日志） |
| EXP-02 | Q2 分层/否定安全 | RES-08-02 | `ARM-b1.patch`、`ARM-b2.patch` | `EXP-02-B0.json`、`B0-neg.json`、`B1.json`、`B2.json` |
| EXP-03 | Q3 边界形态 | RES-08-03 | `ARM-c1.patch`、`ARM-c2.patch`、`ARM-c4.patch` | `EXP-03-base.json`、`EXP-03-C1/C2/C3/C4.json`、`EXP-03-C1/C2/C4-reg.txt`、`EXP-03-C2-reg-full.txt` |
| EXP-04 | Q4 规则参数化 | RES-08-04 | 无（D1 零改动） | `EXP00-base.json`、`EXP04-10-base.json` |
| EXP-05 | Q5 批量写 | RES-08-05 | `ARM-e1.patch`、`ARM-e2.patch` | `EXP-05-base-set.json`、`EXP-05-E1/E2/E3.json`、`EXP-05-E1/E2-reg.txt` |
| EXP-06 | Q6 聚合位置 | RES-08-06 | `ARM-f1.patch` | `EXP-06-F1.json`、`EXP04-10-base.json` |
| EXP-07 | Q7 随机契约 | RES-08-07 | 无 | `EXP04-10-base.json`（`s6`） |
| EXP-08 | Q8 隐藏信息 | RES-08-08 | 无 | `EXP04-10-base.json`（`s7`） |
| EXP-09 | Q9 模板/元编程基线 | RES-08-09 | `ARM-i2.patch` | `EXP-09-I1.json`、`EXP-09-I2-reg.txt`、`EXP-09-I3.json`、`i3-sample/` |
| EXP-10 | Q10 版本兼容 | RES-08-10 | `ARM-j1.patch` | `EXP-10-base.json`、`EXP-10-J1.json`、`EXP-10-J3.json` |

样本：`specimens/`（`manifest.json` 21 用例 + `s8-version/` 0.1 存档）；`out/` 另含 `EXP00-base-reg.txt`（base 回归 20/20）。

## 1. 目录约定

```text
docs/0.2/data/exp08/
  README.md                 本文件
  specimens/                S1–S8 的样本定义与断言脚本（或命令清单）；S8 的 0.1 存档
  EXP-01/ … EXP-10/
    prereg.md               预注册卡（实验前写，写后只允许追加"判据变更"）
    result.md               结果卡（实验后写）
    ARM-x1.patch            diff -ruN base arm 的输出
    out/arm-x0.json         样本执行/回归/统计的原始输出
```

命名：实验 `EXP-01…10`；臂用实验组字母编号（A/B/C/D/E/F/G/H/I/J，基线为 `0`）；结论条目在 08 报告里编号 `RES-08-xx`。

## 2. 预注册卡模板（`prereg.md`）

```markdown
# EXP-xx 预注册

- 对应问题：Qx（01 §7.3 第 x 问）
- 日期 / 操作者：
- 假设（一句话）：
- 对照臂：
  - X0（基线）：
  - X1：
  - X2：
- 样本：Sx（断言写在什么文件/命令）
- 每臂预期触及文件（来自方案 §5 的预判，可加实际核对栏）：
- 观测指标：M1 / M2 / M3 / M4 / M5 中本实验重点看哪几项
- 预注册判据（先写）：若……则记 `可直接支持/需扩展（局部）/需扩展（核心假设）/…/否则`
- 停止条件：单臂 0.5 人日超时即停；补丁波及文件 > 预期 1.5 倍即停；被迫改核心锚点即记录并停
- 判据变更记录：（空）
```

## 3. 结果卡模板（`result.md`）

```markdown
# EXP-xx 结果

- 结论条目：RES-08-xx（供 08 报告引用）
- 复跑命令：（逐条可复制）
- 沙箱基线：commit / base 建立时间

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| X0 | | | | | | | | |
| X1 | | | | | | | | |

## 关键观察

- （只写数据与现象，每条带 out/ 文件名或 patch 位置）

## 预注册判据命中情况

- （命中/未命中/判据变更原因）

## 超时/未完成说明

- （有则写：停在哪一步、已有证据到哪、缺什么）
```

## 4. 纪律

- 预注册先于结果；结果卡不允许回改预注册判据（只能追加变更记录）。
- 所有数字必须能从 `out/` 或 `ARM-*.patch` 复算。
- 臂补丁标 `评估用、不进入 0.2 主干`；不得回写根仓库 `src/`、`tests/`、`examples/`、`docs/spec/`。
- 失败、超时、反例与成功同等入库，不得只留成功臂。
