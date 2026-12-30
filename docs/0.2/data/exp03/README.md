# 03 评估数据目录（`docs/0.2/data/exp03/`）

> 配套方案：[03-CORE-PRIMITIVES-PLAN.md](../../03-CORE-PRIMITIVES-PLAN.md)（§3 方法、§4 共享基线、§5 六个评估单元）。
> 当前状态（2026-12-30）：**M-SET 已执行**（30 探针，`MATCH 25 / OBSERVE 5 / MISMATCH 0`，见 [M-SET-results.md](M-SET-results.md)）；**U3-SET 越界反例已执行**（11 探针，`MATCH 11 / MISMATCH 0`，见 [U3-SET-results.md](U3-SET-results.md)）；**U4-SET 删除测试已执行**（13 探针，`MATCH 13 / MISMATCH 0`，见 [U4-SET-results.md](U4-SET-results.md)）；U1–U6 全部已判（[03 报告](../../03-CORE-PRIMITIVES.md) §3–§8，03 完结）。**U5/U6 不新增探针**：U5 的 C-03 成本表复用既有探针与 T-SET/E-SET，逐文件计数底表见 [C03-files.tsv](C03-files.tsv)（46 文件）；U6 复用 `M03-*`/`M11-*`/`U4-22` 输出。

## 1. 目录约定

```text
docs/0.2/data/exp03/
  README.md                 本文件
  M-SET-results.md          M-01…M-12 预注册探针的预期→实测对照与修订记录
  U3-SET-results.md         U3 越界反例 11 条（NB-01…08 的 E1 证据）
  U4-SET-results.md         U4 删除测试 13 条（D1 现状 + D2 实写替代写法）
  C03-files.tsv             U5 C-03 成本表的逐文件计数底表（46 文件：13 U4 + 17 M + 9 trials + 7 examples system.chalk）
  probes/                   探针源文件（只用 0.1 现有语法）
    M01-basic.chalk / .chalkc … M12-identify.chalk / .chalkc
    M05-template-export/ …  目录型探针（模块：main.chalk + lib.chalk + main.chalkc）
    M06-depth17.chalk、M06-body201.chalk   边界探针（脚本生成，内容固定）
    U3-01-expr-arg.chalk / .chalkc … U3-11-generated-limit.chalk / .chalkc
    U4-10-agg-in-rule.chalk / .chalkc … U4-25-or-split.chalk / .chalkc
  out/
    <id>.json               每个探针的 CLI 调用与完整信封（M*、U3-*、U4-*）
    M-SET-results.json      汇总 JSON（probe/expect/actual/steps）
    M-SET-results.txt       TSV 汇总
    U3-SET-results.json     U3 越界反例汇总 JSON
    U3-SET-results.txt      U3 越界反例 TSV
    U4-SET-results.json     U4 删除测试汇总 JSON
    U4-SET-results.txt      U4 删除测试 TSV
```

## 2. 运行

- 全量 M-SET：`node scripts/audit/03-probe.js`（只读根仓库；只写 `out/`；不进 `run-all`）
- U3 越界反例：`node scripts/audit/03-probe.js --set U3`
- U4 删除测试：`node scripts/audit/03-probe.js --set U4`
- 单探针：`node scripts/audit/03-probe.js --id M07-rule-template`（U3/U4 同理 `--id U4-14-move-gen`）
- 列表：`node scripts/audit/03-probe.js --list`（首列为组：`M-SET` / `U3` / `U4`）

## 3. 纪律

- 探针**只用 0.1 现有语法与关键字**；需要尚不存在的能力时写"意图 + 期望断言"，不得伪造 0.2 关键字。
- `expect`（`valid` / `error` / `observe`）是**预先写定的预期**，只在 runner 中做归类，不修改结果；实测推翻预期的，在原处留"原预期 → 实测"，见 `M-SET-results.md` §2。
- 探针失败/报错原样保留（`out/<id>.json` 存完整信封）；探针自身缺陷修正必须留痕（`M-SET-results.md` §3）。
- 不改 `src/`、`docs/spec/`、`tests/`、`examples/`；不建沙箱、不打补丁（改动面/代价引用 08 EXP-09）。
