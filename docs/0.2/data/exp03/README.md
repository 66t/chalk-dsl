# 03 评估数据目录（`docs/0.2/data/exp03/`）

> 配套方案：[03-CORE-PRIMITIVES-PLAN.md](../../03-CORE-PRIMITIVES-PLAN.md)（§3 方法、§4 共享基线、§5 六个评估单元）。
> 当前状态（2026-12-30）：**M-SET 已执行**（30 个探针，`MATCH 25 / OBSERVE 5 / MISMATCH 0`）；U1–U6 的正式评估与 `03-CORE-PRIMITIVES.md` 尚未写。结果见 [M-SET-results.md](M-SET-results.md)。

## 1. 目录约定

```text
docs/0.2/data/exp03/
  README.md                 本文件
  M-SET-results.md          M-01…M-12 预注册探针的预期→实测对照与修订记录
  probes/                   探针源文件（只用 0.1 现有语法）
    M01-basic.chalk / .chalkc … M12-identify.chalk / .chalkc
    M05-template-export/ …  目录型探针（模块：main.chalk + lib.chalk + main.chalkc）
    M06-depth17.chalk、M06-body201.chalk   边界探针（脚本生成，内容固定）
  out/
    <id>.json               每个探针的 CLI 调用与完整信封
    M-SET-results.json      汇总 JSON（probe/expect/actual/steps）
    M-SET-results.txt       TSV 汇总
```

## 2. 运行

- 全量：`node scripts/audit/03-probe.js`（只读根仓库；只写 `out/`；不进 `run-all`）
- 单探针：`node scripts/audit/03-probe.js --id M07-rule-template`
- 列表：`node scripts/audit/03-probe.js --list`

## 3. 纪律

- 探针**只用 0.1 现有语法与关键字**；需要尚不存在的能力时写"意图 + 期望断言"，不得伪造 0.2 关键字。
- `expect`（`valid` / `error` / `observe`）是**预先写定的预期**，只在 runner 中做归类，不修改结果；实测推翻预期的，在原处留"原预期 → 实测"，见 `M-SET-results.md` §2。
- 探针失败/报错原样保留（`out/<id>.json` 存完整信封）；探针自身缺陷修正必须留痕（`M-SET-results.md` §3）。
- 不改 `src/`、`docs/spec/`、`tests/`、`examples/`；不建沙箱、不打补丁（改动面/代价引用 08 EXP-09）。
