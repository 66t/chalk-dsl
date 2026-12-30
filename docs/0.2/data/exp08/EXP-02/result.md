# EXP-02 结果

- 结论条目：RES-08-02（条件糖经受分层/否定安全/顺序重排；规则体显式析取未完成）
- 复跑命令：`node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-02/B1 --exp-dir .chalk-tmp/arch08/EXP-02/B1/docs/0.2/data/exp08 --case s2-hand --case s2-if --case s2-neg-hand --case s2-neg-if --case s2-neg-if-reordered --out docs/0.2/data/exp08/out/EXP-02-B1.json`
- 沙箱基线：commit `604f5f6`

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| B0 | — | — | — | — | base 20/20 | s2-if 不可写 | 基线 | `EXP-02-B0.json` 4/8；`EXP-02-B0-neg.json` 3/9 |
| B1 | `core/lexer.js`、`core/parser.js`（同 A1） | +98 −5 | 关键字 +2；0 新错误码 | 保持 | 同 A1（20/20） | s2-if、neg、重排 5 用例 17/17（`EXP-02-B1.json`） | **需扩展（局部）** | 糖展开后仍是同名 `RULE`，依赖图沿用现有 `RULE` 依赖 |
| B2 | `core/parser.js` | +21 −1 | 新目标种类 `OrGoal`（未进 analyzer） | 未验证 | 未验证 | `or-test.chalk` 最小 OR 样本在 B2 报 `E_SEM_UNBOUND 不支持的目标`；s2-neg-if 系因无 IF 糖报 `E_PARSE_EXPECTED`（`EXP-02-B2.json`） | **未完成（超时）** | 仅解析层 |

## 关键观察

- B1 的否定探针（`NOT Total(...)`）与声明顺序颠倒副本输出与基线一致：糖展开为普通同名规则，分层/否定安全/绑定固定点均未改动。
- B2 仅把 `OR` 解析成 `OrGoal`，`analyzeGoals` 未识别 → 立即 `E_SEM_UNBOUND`；要支持需在 analyzer 增目标类型、依赖边与否定安全规则，未在时间盒内完成。

## 预注册判据命中情况

- B1：分层/否定安全/重排一致，仅改 parser（+lexer 关键字）→ 命中「需扩展（局部）」。
- B2：未完成，不记"破坏 K1/K2"（无证据）。

## 超时/未完成说明

- B2 停在语义层（analyzer 无 OrGoal）；缺析取的依赖图/分层/否定安全改动面数据。
