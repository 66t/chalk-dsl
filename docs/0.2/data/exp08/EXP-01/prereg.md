# EXP-01 预注册：IF/ELSE 的实现层级

- 对应问题：Q1（01 §7.3）
- 日期：2026-12-30
- 假设：条件分支作为 parser 层语法糖 desugar 为现有同名规则，可在不改 analyzer 绑定固定点与 eval 求解器的前提下通过 S2；原生 AST 节点路线会扩散到 canonical/prove/analyzer。
- 对照臂：A0 现状手写（base，不改）；A1 parser 语法糖（desugar 为同名互补规则，不新增持久 AST 节点、不改 analyzer/eval）；A2 原生 If/Branch 节点（贯通 ast/parser/canonical/analyzer/eval/prove，若超时记录停点）。
- 样本：S2（`s2-branch/if.chalk`，三条 Hero：22/8/20；三条路径 IF / ELSE IF / ELSE）；对照 A0 为 `s2-hand`。
- 每臂预期触及文件：A1 `lexer.js`、`parser.js`（±`ast.js` 仅临时节点）；A2 `lexer.js`、`parser.js`、`ast.js`、`canonical.js`、`analyzer.js`、`eval.js`、`prove.js`。
- 观测：M1 文件/行；M2 新 AST 节点/关键字/错误码；M3 K1–K6 + 20 项回归；M4 S2 规则数/行数。
- 预注册判据：A1 不触碰 `analyzer.js:291-374` 与 `eval.js:441-558`、回归全绿、prove 可解释 → `需扩展（局部）`；A1 若被迫改绑定固定点或求解器 → `需扩展（核心假设）`；A2 若迫使 canonical/存档指纹变动 → 追加 `表面与内部边界不清`；两臂按 M1/M3 二维并排，不合成选型。
- 停止条件：单臂 0.5 人日超时即停；补丁波及文件 > 预期 1.5 倍即停；被迫改核心锚点先记录改点再停。
