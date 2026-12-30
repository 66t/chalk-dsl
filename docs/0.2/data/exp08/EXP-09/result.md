# EXP-09 结果

- 结论条目：RES-08-09（模板子系统是**声明级**受限元编程基线：静态面小、调用点单一，但现有形态**不能**承载条件糖——不支持片段/表达式参数（`E_PARSE_EXPECTED`）；消融牵动 10/20 套件，不能当"仅测试依赖"裁剪）
- 复跑命令：`node scripts/audit/08-i1.js --out docs/0.2/data/exp08/out/EXP-09-I1.json`；`cd .chalk-tmp/arch08/EXP-09/I2 && node scripts/run-all.js --with-verify`；I3：`node src/cli.js validate --system .workbuddy/tmp-08/i3/sys.chalk --content .workbuddy/tmp-08/i3/content.chalkc --json`
- 沙箱基线：commit `604f5f6`

## 臂结果

| 臂 | 触及文件 | ±行 | 新 AST/错误码/关键字/API | K1–K6 | 回归（失败套件/条数） | M4 规则数/行数 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| I1 静态分解 | 无（只读脚本） | 0 | — | — | 不变 | analyzer 1556 行 / 44 顶层函数（`inferExpr` 131、`analyzeGoals` 95、`analyzeSystem` 514 为最大三段）；template 485 行 / 5 函数（`expandModules` 431 = 89%） | 证据 | `EXP-09-I1.json` |
| I2 模板消融（E_TEMPLATE_DISABLED） | `core/loader.js` | +5 −0 | 新错误码 `E_TEMPLATE_DISABLED`（评估用） | 保持 | **10/20 失败**：conformance 69 失败、R3 30/49、MCP 22/33、Workbench 21/37、host-v1 48/109、r3-spec-examples 13/14，以及 verify-r2…r5 级联 | — | **不可裁剪**：模板被 R3 语言层测试与多套件夹具依赖；仅"过度复杂候选"不成立 | `EXP-09-I2-reg.txt`、`ARM-i2.patch` |
| I3 模板复用条件糖 | 无（临时样本） | 0 | — | — | — | `TEMPLATE Branch($rule, $cmp, $out)` 体内写 `$cmp` → `E_PARSE_EXPECTED: 期望规则目标`（第 8 行，parse/load 期） | **失败**：模板体按普通声明解析，`$param` 只能作声明名/标识符位，不能作目标/表达式片段 | `EXP-09-I3.json` |

## 关键观察（M1）

- **调用面极窄**：全 `src/` 只有 `loader.js` 一处调用 `expandModules`（`loader.js:17`）；`template.js` 自身不依赖 sema/eval，纯 AST 变换（文件头声明"不触碰文件系统/运行时/时间/随机"）。
- **使用面**：`examples/` 24 文件 `TEMPLATE`/`APPLY` 0 次；`docs/0.2/data/exp05` 30 文件 `TEMPLATE` 2 / `APPLY` 9 / `IMPORT` 15（仅 B 臂标准库 `lib/geo.chalk`）；`tests/` 8 个文件命中，其中 `tests/r3/run.js` 93 处是主体，其余为夹具/错误码/集成。
- **扩展元编程最可能触碰区段**：① 语法端 `core/parser.js` 的 `parseTemplateDecl`/`parseApplyDecl` 与 `core/lexer.js` 关键字（`TEMPLATE/APPLY/BEGIN/END` 已在 48 个关键字内）；② 展开端 `template.js:56-486` `expandModules`（`$param` 替换、深度/体量/生成数上限、来源链 `expandedFrom`）；③ 语义端 `analyzer.js:7-16 expansionRelated` 诊断来源链（6 处命中）与 `analyzeSystem` 对展开后普通声明的再分析——**模板不进入分析器内部语义**，扩展"片段参数/编译期条件"必然改 parser（片段语法）+ template（替换模型）+ analyzer（生成物与普通声明同表）；④ 与 03 挂账的四条缺口直接对应（片段参数、字段块/类型模板、编译期条件迭代、宏）。
- 消融失败面说明模板已进入 R3 规范示例与错误码/Host/工作台测试夹具，不能按"7 套示例 0 使用"判为无用负担（rev.2：只有 I2 仅测试依赖且 I3 失败才谈裁剪；I2 显示它被多套件依赖）。

## 预注册判据命中情况

- I3 失败 + I2 非"仅模板专项" → 不命中"模板可复用（含限制可接受）"，也不命中"过度复杂候选"；按 rev.2 保留为元编程基线，列为 G1 扩展起点。
- I1 给出触碰区段（命中）。

## 超时/未完成说明

- 无（I1/I2/I3 均完成）。
