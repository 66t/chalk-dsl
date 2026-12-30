# EXP-01 结果

- 结论条目：RES-08-01（IF/ELSE 走 parser 层糖：不改 analyzer/eval 可通；原生节点臂未完成）
- 复跑命令：`node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-01/A1 --exp-dir .chalk-tmp/arch08/EXP-01/A1/docs/0.2/data/exp08 --case s2-if --case s2-hand --out docs/0.2/data/exp08/out/EXP-01-A1.json`；回归 `cd .chalk-tmp/arch08/EXP-01/A1 && node scripts/run-all.js --with-verify`
- 沙箱基线：commit `604f5f6`；base=`.chalk-tmp/arch08/base`（不入库）

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| A0 | — | — | — | 保持 | base 20/20 | s2-if 现状不可写 | 基线 | `EXP00-base.json` s2-if 失败 |
| A1 | `core/lexer.js`、`core/parser.js` | +98 −5 | 关键字 +2（`IF/ELSE`，48→50）；parser 增 `negateOp`/`parseRuleGoalBlock`；0 新错误码；无持久新 AST 节点 | 保持（prove 走糖后规则） | 20/20（`EXP-01-A1-reg2.txt`；初版日志 `EXP-01-A1-reg.txt` 记 6/20 失败，重跑不复现，判为沙箱中间态，以 reg2 为准） | s2-if：3 Hero 路径输出与 A0 逐项一致（`EXP-01-A1.json` 8/8 步） | **需扩展（局部）**：仅词法/语法层，`analyzer.js`/`eval.js` 零改动 | 评估用，不进主干 |
| A2 | `core/ast.js`、`core/lexer.js`、`core/parser.js` | +44 −2 | 未完成 | 未验证 | 未验证 | s2-if 0/4（`E_SEM_UNBOUND`，`EXP-01-A2.json`） | **未完成（超时）** | 仅到 AST/parser；`canonical.js`/`analyzer.js`/`eval.js`/`prove.js` 未接 |

## 关键观察

- A1 只需在 `parseRuleDecl` 内把 `IF/ELSE IF/ELSE` 展开为同名互补 `RuleDecl`（`ARM-a1.patch`）；生成物走既有分析与求值，`prove` 仍按糖后规则名解释。
- A1 关键字 48→50；`tests` 现有断言未对关键字总数设硬编码（20/20 通过），但规范冻结面要求"新语法走新规范版本"（DEC-01/04）。
- A2 停在 `E_SEM_UNBOUND`：新节点未进入 `analyzeGoals` 的绑定固定点；要完成需改 `analyzer.js` 绑定/分类与 `eval.js` 求解器，与预注册"若迫使 canonical/存档指纹变动 → 表面与内部边界不清"尚未触及（未到该步）。

## 预注册判据命中情况

- A1 未触 `analyzer.js:291-374` 与 `eval.js:441-558`、回归全绿、prove 可解释 → 命中「需扩展（局部）」。
- A2 未完成，不据此下"原生节点更贵"的量化结论（仅记已触 ast/parser/lexer）。

## 超时/未完成说明

- A2 停点：仅完成词法/语法与最小 AST 字段，分析与求值未接；缺 `canonical/eval/prove` 改动量数据。
