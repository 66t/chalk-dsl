# 04 评估数据目录（`docs/0.2/data/exp04/`）

> 配套方案：[04-LAYERING-PLAN.md](../../04-LAYERING-PLAN.md)（§3 方法、§4 共享基线、§5 六个评估单元）。
> 当前状态（2026-12-30）：**PR-04 标准库交付探针已执行**（7 条，`MATCH 7 / MISMATCH 0`，见 [PR-04-results.md](PR-04-results.md)）；U1–U6 全部已判（[04 报告](../../04-LAYERING.md) §3–§8，04 完结）。U1/U2/U5 以 P0 静态（关键字/规范/示例计数/源码）与引用 03/02 为主，**不新增探针**；U3 的依赖/命名/装载规则由 `PR-04-01…07` 支撑；U4 为流程设计，无探针。

## 1. 目录约定

```text
docs/0.2/data/exp04/
  README.md                 本文件
  PR-04-results.md          PR-04-01…07 预注册探针的预期→实测对照
  probes/                   探针源文件（只用 0.1 现有语法）
    P01-lib-module/         库模块 + 游戏入口（lib/geo.chalk、main.chalk、main.chalkc）
    P02-outside-root/       越出装载根的 IMPORT（workspace/main.chalk、lib/outside.chalk）
    P03-name-collision/     库产物与手写表同名（lib/hist.chalk、main.chalk、main.chalkc）
    P04-alias/              IMPORT ... AS 别名 + 未限定名 APPLY
    P05-qualified/          别名限定名 APPLY（geo.MoveTemplate）
    P06-content-pack/       把内容包当库导入（lib/pack.chalkc）
    P07-no-prelude/         不 IMPORT 直接用库模板名
  out/
    <id>.json               每个探针的 CLI 调用与完整信封
    PR-04-results.json      汇总 JSON（probe/expect/actual/steps）
    PR-04-results.txt       TSV 汇总
```

## 2. 运行

- 全部：`node scripts/audit/04-probe.js`（只读根仓库；只写 `out/`；不进 `run-all`）
- 单探针：`node scripts/audit/04-probe.js --id P01-lib-module`
- 列表：`node scripts/audit/04-probe.js --list`
- `P02-outside-root` 由 runner 传 `--root <probes>/P02-outside-root/workspace`（装载根 = 工作区，入口为相对路径 `main.chalk`）；其余探针走仓库根工作区。

## 3. 纪律

- 探针**只用 0.1 现有语法与关键字**；不伪造 0.2 关键字（不使用任何"预加载/库路径/命名空间"语法）。
- `expect`（`valid` / `error`）是**预先写定的预期**，只在 runner 中做归类，不修改结果；实测推翻预期的，在 `PR-04-results.md` 留"原预期 → 实测"。
- 探针失败/报错原样保留（`out/<id>.json` 存完整信封）。
- 不改 `src/`、`docs/spec/`、`tests/`、`examples/`；不建沙箱、不打补丁（代价引用 08 EXP-09）。
