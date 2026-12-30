# EXP-03 结果

- 结论条目：RES-08-03（同名/改名/按元数三种内置形态均能过样本；同名上下文区分伤既有聚合负例；标准库形态零改动但 M4 高）
- 复跑命令：`node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-03/C1 --exp-dir .chalk-tmp/arch08/EXP-03/C1/docs/0.2/data/exp08 --case s1 --case s1-cap-c4 --case s4-query --out docs/0.2/data/exp08/out/EXP-03-C1.json`（C2/C4 同理）；回归 `cd .chalk-tmp/arch08/EXP-03/C1 && node tests/conformance/run.js && node tests/r4/run.js`；C2 全量 `cd .chalk-tmp/arch08/EXP-03/C2 && node scripts/run-all.js --with-verify`
- 沙箱基线：commit `604f5f6`

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| C3 标准库规则对（零改动） | 无 | 0 | 无 | 保持 | base 20/20 | `cap-c3.chalk` 40 行/4 规则/2 操作（vs `cap.chalk` 26 行/2 规则） | 零引擎改动基线 | `EXP-03-C3.json` 3/3 |
| C1 同名上下文区分（`ctx.agg.allowed`） | `sema/analyzer.js`、`interp/eval.js` | +23 −3 | 无新错误码；**既有聚合负例报错码改变** | 未全跑 | conformance 510/514（4 失败：M-AGG-N3/N6/N7、EC-E_SEM_AGG_POSITION-POS 实际 `E_SEM_UNDEFINED`）；r4 225/225 | `cap.chalk` 22 有效行 | **需扩展（局部）+ 表面与内部边界不清**（既有 `E_SEM_AGG_POSITION` 校验被改变） | `EXP-03-C1.json` 9/9；`EXP-03-C1-reg.txt` |
| C2 改名内置（`max2/min2/clamp`） | `sema/analyzer.js`、`interp/eval.js` | +21 −0 | 新函数名 3 个（非关键字） | 保持 | **全量 20/20（2026-12-31 补跑，`EXP-03-C2-reg-full.txt`，elapsedMs=210856）**；conformance 514/514；r4 225/225 | `cap-c2.chalk` 22 有效行 | **需扩展（局部）**（全量已补跑） | `EXP-03-C2.json` 6/9（仅 `s1-cap-c4` 样本用同名形态，预期未命中，非缺陷） |
| C4 同名按元数区分 | `sema/analyzer.js`、`interp/eval.js` | +22 −2 | 无新错误码 | 保持 | conformance 514/514；r4 225/225；**全量 20/20（经 12 组合原型，`data/stage5/S5-reg.txt`）** | 同 C1 | **需扩展（局部）** | `EXP-03-C4.json` 6/9（同 C2 说明）；`EXP-03-C4-reg.txt` |

## 关键观察

- 障碍确认在聚合语境分派（`analyzer.js:146`、`eval.js` `AGG_FUNCS`）；C1 的"按上下文放行同名 `MAX/MIN`"把聚合负例的报错码从 `E_SEM_AGG_POSITION` 改成 `E_SEM_UNDEFINED`，触碰既有契约测试 4 条。
- C2/C4 未伤及 conformance 与 r4，**2026-12-31 收尾补跑全量均 20/20**（C2：`EXP-03-C2-reg-full.txt`；C4：经 12 组合原型 `S5-reg.txt`）；C3 零改动但需 4 条规则（每条边界 2 条同名规则）。
- 各臂 M4 并列供 07/11 比较；08 不定形态。

## 预注册判据命中情况

- C3 零改动通过 → 记基线；C1/C4 出现既有聚合校验/报错码变化 → C1 追加「表面与内部边界不清」；C2/C4 部分回归通过（当时全量未跑，按超时盒记）→ 记「需扩展（局部）」；**收尾补跑全量后 C2/C4 均 20/20，回归范围缺口关闭**。

## 超时/未完成说明

- 初版（时间盒内）C2/C4 仅跑 conformance+r4（关键受影响面），未跑全量 20 项。
- **2026-12-31 收尾补跑**：C2 在全量 20 项回归得 20/20（`out/EXP-03-C2-reg-full.txt`）；C4 经 12 组合原型全量 20/20（`data/stage5/S5-reg.txt`）。原部分回归记录保留（`EXP-03-C2-reg.txt`、`EXP-03-C4-reg.txt`）。
