# EXP-06 结果

- 结论条目：RES-08-06（规则内聚合仅放宽语境检查即 `E_INTERNAL`，不是局部放开；F3 两段式零改动可通但需两次命令）
- 复跑命令：`node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-06/F1 --exp-dir .chalk-tmp/arch08/EXP-06/F1/docs/0.2/data/exp08 --case s4-rule --out docs/0.2/data/exp08/out/EXP-06-F1.json`；`node scripts/audit/08-exp.js --root . --case s4-rule --case s4-query --out docs/0.2/data/exp08/out/EXP04-10-base.json`
- 沙箱基线：commit `604f5f6`

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| F0 现状 | — | — | — | — | base 20/20 | `s4-rule` 0/3：validate 即 `E_SEM_AGG_POSITION` | 基线 | `EXP04-10-base.json` |
| F1 规则体内聚合（仅删语境守卫） | `sema/analyzer.js` | +1 −3 | 无 | 未验证 | 未验证 | `s4-rule` 0/3：validate 变 `E_INTERNAL`（内部错误） | **未通过**：仅放宽语境检查不足以工作；纸面指向 `需扩展（核心假设）`（需分组求值/新分层） | `EXP-06-F1.json`、`ARM-f1.patch` |
| F2 规则头聚合 | 未做 | — | — | — | — | — | 未完成（超时） | — |
| F3 两段式（查询聚合 + 命令传参） | 无 | 0 | 无 | 保持 | base 20/20 | `s4-query` 4/4：1 次 `query` 得 `[(1,4),(2,2)]` + 按行 `mark` 命令；零引擎改动 | 零改动基线（代价：查询→宿主→命令两段） | `EXP04-10-base.json` |

## 关键观察

- F1 的 `E_INTERNAL` 说明聚合实现与查询分组语境耦合（`ctx.agg` 在规则分析路径没有分组上下文），并非一个 `if` 判断可放开。
- 规则求值是自底向上不动点（`eval.js:575-620`），规则内 `cnt = COUNT(*)` 需要"按已绑定变量分组计数"的新语义与分层规则；`prove` 无对应证明节点。

## 预注册判据命中情况

- F1 未命中「需扩展（局部）」；未达"要求改绑定/分组"的实作证据，但 `E_INTERNAL` 已否证"仅放宽语境即可"。
- F3 记两段式成本基线。

## 超时/未完成说明

- F2 未做；F1 仅做单点放宽实验，未尝试分组聚合实现。
