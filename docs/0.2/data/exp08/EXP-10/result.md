# EXP-10 结果

- 结论条目：RES-08-10（升 `languageVersion` 后旧档默认 `E_SAVE_FORMAT` 拒绝；语义未变时只重标版本字段+重算校验和即可在新引擎 load/replay；双版本并存未做）
- 复跑命令：`node scripts/audit/08-exp.js --root . --case s8 --case s8-rng --out docs/0.2/data/exp08/out/EXP-10-base.json`；`node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-10/J1 --exp-dir .chalk-tmp/arch08/EXP-10/J1/docs/0.2/data/exp08 --case s8 --case s8-rng --out docs/0.2/data/exp08/out/EXP-10-J1.json`
- 沙箱基线：commit `604f5f6`

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| J0 现状（0.1 引擎 × 0.1 档） | — | — | — | 保持 | base 20/20 | `s8`、`s8-rng` 各 2/2：load/replay 通过 | 基线 | `EXP-10-base.json` |
| J1 新版本拒旧档（`LANGUAGE_VERSION='0.9-r2'`） | `persist/save.js` | +1 −1 | 无新错误码（复用 `E_SAVE_FORMAT`） | 保持 | 未跑 | `s8`、`s8-rng` 各 0/2：load 与 replay 均 `E_SAVE_FORMAT` | **可直接支持 / 最小成本基线** | `EXP-10-J1.json`、`ARM-j1.patch` |
| J3 新版本 + 版本字段重标（离线迁移） | 无（脚本重标 `languageVersion` + `checksumOf` 重算） | 0 | 无 | 保持 | 迁移后 `load` ok（revision=1）、`replay` ok（steps=1，`verified.rng=true`、`actionLog=true`） | 见 `EXP-10-J3.json` | **需扩展（局部）**：语义未变时仅改信封字段+校验和 | 若语义变化，`migrate.js` 6 类 op 只作用于表数据，不含信封/语义变换 → 需新增迁移能力 |
| J2 双版本并存 | 未做 | — | — | — | — | — | 未完成（纸面） | 需按 `languageVersion` 分派 parser/analyzer/eval，维护面最大 |

## 关键观察

- 拒绝点在 `save.js:79`（`validateSaveEnvelope`）与 `:192`（`validateSave`）的严格相等比对；错误码沿用 `E_SAVE_FORMAT`（"不支持的 languageVersion"）。
- J3 用的 0.1 存档 `v01-s6.save.json` 含 1 条 `actionLog` 与 `rng.state`（一次 RANDOM 命令后生成）；重标后新引擎重放 `verified.rng=true`，说明"版本字段迁移 + 校验和重算"对语义未变档足够。
- 兼容矩阵（2 引擎 × 2 档）：0.1 引擎×0.1 档 = 通过（J0）；0.2 引擎×0.1 档 = 拒绝（J1）或重标后通过（J3）；反向（0.1 引擎×0.2 档）未测（对称为 `E_SAVE_FORMAT`，未实跑）。

## 预注册判据命中情况

- J1 作为最小成本基线（命中）。
- J3 版本字段可完成且重放一致 → 命中「需扩展（局部）」。
- J2 未做。

## 超时/未完成说明

- J2 未做；反向兼容格未实跑；语义级迁移（非版本字段）未做。
