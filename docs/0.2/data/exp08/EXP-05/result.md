# EXP-05 结果

- 结论条目：RES-08-05（受限批量写 E1 通过关键回归；E2 放开多解使既有保护失效；E3 宿主循环零改动但 4 次往返）
- 复跑命令：`node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-05/E1 --exp-dir .chalk-tmp/arch08/EXP-05/E1/docs/0.2/data/exp08 --case s3-tetris --case s3-set-batch --out docs/0.2/data/exp08/out/EXP-05-E1.json`
- 沙箱基线：commit `604f5f6`

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| E0 现状 | — | — | — | — | base 20/20 | `s3-tetris` 失败（`E_AMBIGUOUS_BINDING`，`EXP00-base.json`）；`s3-set-batch` 预期失败（`EXP-05-base-set.json` 1/2） | 基线 | — |
| E1 受限批量写（仅 add/del 逐解） | `runtime/runtime.js` | +29 −21 | 无新错误码 | 保持 | conformance 514/514；r4 225/225（部分回归） | `s3-tetris` 4/4（diff Cell +4）；`s3-set-batch` 仍拒（1 步未命中，符合"set 仍唯一"） | **需扩展（局部）**（改点集中 runtime 提交流水线） | `EXP-05-E1.json`、`EXP-05-E1-reg.txt` |
| E2 每解执行（放开多解守卫） | `runtime/runtime.js` | +29 −21 | 无新错误码；**既有 `E_AMBIGUOUS_BINDING` 保护失效** | 保持 | conformance 513/514（失败 1：`EC-E_AMBIGUOUS_BINDING-POS` 期望报错实际 null）；r4 225/225 | `s3-tetris` 4/4；`s3-set-batch` 4/4（两行同时改） | **保护面缩小（K3/K4 风险）**：原"多解误用"从报错变静默多写 | `EXP-05-E2.json`、`EXP-05-E2-reg.txt` |
| E3 宿主循环 | 无 | 0 | 无 | 保持 | base 20/20 | `s3-host` 5/5：4 次命令/4 个事务写 4 行 | 零改动；成本 = 4 次宿主往返 | `EXP-05-E3.json` |

## 关键观察

- E1 把逐解执行限定在 `add/del` 后，`set` 多解仍按原守卫拒绝（`s3-set-batch` 第 2 步仍 `E_AMBIGUOUS_BINDING`），diff/幂等/重放路径未改结构。
- E2 用同一补丁放开全部效果后，错误码矩阵用例 `EC-E_AMBIGUOUS_BINDING-POS` 失败：保护从"编译期/运行期报错"退化为"静默多写"。
- 补丁改动 29 删 21 增，集中 `runtime.js`（`ARM-e1.patch`、`ARM-e2.patch`）。

## 预注册判据命中情况

- E1 通过且关键回归保持、改动集中 runtime → 命中「需扩展（局部）」（全量回归未跑，仅 conformance+r4）。
- E2 使既有保护失效 → 命中「破坏 K3/K4」条件（记保护面缩小 + 反例 `s3-set-batch` 在 E2 静默成功）。
- E3 记 4 次往返基线。

## 超时/未完成说明

- E1/E2 未跑全量 20 项回归（仅 conformance+r4）。
