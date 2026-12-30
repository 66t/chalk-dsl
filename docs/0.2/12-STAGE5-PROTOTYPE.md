# 12 阶段五最小可执行原型报告

> 编号：12（阶段五交付物，0.2 收口配套）｜状态：**已完成（2026-12-31）**｜版本：v1.0
> 上游：[GOALS](../CHALK-0.2-GOALS.md) §6 阶段五（最小可执行原型：新旧方案对照，不一次性重写解释器）、§4.4；[06 条件模型](06-IF-ELSE-MODEL.md)（方案 B）；[07 HP 与边界语义](07-HP-BOUNDARY-SEMANTICS.md)（C4 边界函数）；[08 架构影响报告](08-ARCHITECTURE-IMPACT.md) EXP-01/A1 与 EXP-03/C4；[09 表达成本](09-EXPRESSION-COST.md)；[13 0.2 规范版本草案](13-SPEC-0.2-DRAFT.md)
> 数据：[docs/0.2/data/stage5/](data/stage5/)（组合补丁 `ARM-s5.patch`、样本 `specimens/`、输出 `S5-exp09.json`、`S5-combo.json`、`S5-diag.json`、`S5-reg.txt`）
> 性质：**评估用原型，不进入主干**。沙箱 `.chalk-tmp/stage5/proto/`（不入库）；根仓库 `src/`、`docs/spec/`、`tests/`、`examples/` 零改动。

---

## 1. 摘要

**做了什么**：把两个已验证的评估用原型合并为一个最小可执行原型——**06 条件糖（EXP-01/A1：parser 层 `IF/ELSE IF/ELSE` 脱糖为同名互补规则）+ 07 边界函数（EXP-03/C4：`MAX/MIN` 2 参标量 + `CLAMP` 3 参）**，在同一个解释器副本上同时工作。

**结果（E1）**：
- 组合原型仅改 4 个文件：`core/lexer.js`（+1 −1）、`core/parser.js`（+97 −4）、`sema/analyzer.js`（+13 −1）、`interp/eval.js`（+9 −1），合计 **+120 −7**（`ARM-s5.patch`）；`canonical.js`/`prove.js`/`runtime.js`/`diff.js`/`rng.js`/`save.js`/`migrate.js`/`replay.js`/`host/api.js`/`mcp/server.js`/`cli.js`/`modules.js`/`template.js`/`loader.js`/`ast.js`/`diagnostics.js` 全部零改动。
- 样本：`data/exp09` 的 5 个新旧对照用例 **19/19 步**全过（`S5-exp09.json`）；组合样本 `s5-combo`（同一规则体同时用 `IF/ELSE` 与 `MIN`）**3/3 步**全过（`S5-combo.json`）。
- 全量回归 `node scripts/run-all.js --with-verify`：**20/20 PASS**（elapsedMs=131611，`S5-reg.txt`）——同时补齐了 08 EXP-03/C4 "仅跑 conformance+r4、未跑全量"的缺口（C4 在组合原型中全量通过；C2 仍未跑全量）。
- 负例诊断（`S5-diag.json`）暴露 3 个原型与规范草案不一致处（见 §4），如实记录、不改写为"已解决"。

**没做什么**：目标型 IF 条件（原子/`EXISTS`/`IN` 脱糖）、条件效果（`EFFECTS` 内 `IF`）、`E_SEM_BRANCH_BINDING` 专用诊断、模板/元编程扩展、示例/文档迁移、`LANGUAGE_VERSION` 升版——分别留 11 决策与 10 路线图 R1–R4。

---

## 2. 原型构成

| 项 | 内容 | 证据 |
|---|---|---|
| 沙箱 | `.chalk-tmp/stage5/proto`（由 `.chalk-tmp/arch08/base` 复制，覆盖 4 个文件；不入库） | — |
| 条件糖来源 | EXP-01/A1 的 `lexer.js`/`parser.js`（`IF`/`ELSE` 关键字，`parseRuleGoalBlock`/`parseIfGoal`/`conditionToGoal`/`expandRuleBranches`） | `data/exp08/EXP-01/ARM-a1.patch` |
| 边界函数来源 | EXP-03/C4 的 `analyzer.js`/`eval.js`（`MAX/MIN` 2 参标量、`CLAMP` 3 参标量；1 参 `MAX/MIN` 仍聚合路径） | `data/exp08/EXP-03/ARM-c4.patch` |
| 合并补丁 | `diff -ruN base/src proto/src` → [data/stage5/ARM-s5.patch](data/stage5/ARM-s5.patch) | +120 −7 |
| 逐文件增删 | `core/lexer.js +1 −1`；`core/parser.js +97 −4`；`sema/analyzer.js +13 −1`；`interp/eval.js +9 −1` | 补丁复算 |
| 结构增量 | 关键字 48→50（`IF`/`ELSE`）；新函数名（`CLAMP`）与 `MAX/MIN` 2 参标量重载；**0 新错误码、0 新 AST 节点、0 新 Host API** | 补丁/源码 |

---

## 3. 样本与执行结果（E1）

### 3.1 新旧对照样本（来自 09，`data/exp09/specimens/` 复制进原型沙箱）

| 用例 | 旧写法（base 0.1） | 新写法（组合原型） | 输出一致性 |
|---|---|---|---|
| `e09-s2-hand` / `e09-s2-if` | 3 条同名 `RULE`（36 有效行） | `IF/ELSE IF/ELSE` 1 条 `RULE`（30 有效行） | 5/5 步均过；`calc` 1–4 → 22、8、20、75 逐项一致 |
| `e09-hp-hand` / `e09-hp-if` | 2 同名规则 + 1 辅助（38 有效行） | `IF/ELSE` 1 规则（32 有效行） | 3/3 步均过；hp 80→50→0 一致 |
| `e09-hp-hand` / `e09-hp-clamp` | 同上 | `CLAMP(hp-dmg, 0, max_hp)` 1 规则（29 有效行） | 3/3 步均过；hp 80→50→0 一致 |

`S5-exp09.json`：`cases=5 passed=5 steps=19 matched=19 mismatched=0 errored=0`。

### 3.2 组合样本：同一规则体同时用 `IF/ELSE` 与 `MIN`

[combo.chalk](data/stage5/specimens/combo/combo.chalk)：

```chalk
RULE NewHp(id, hit, h) {
    State(id, hp)
    Unit(id, max_hp)
    Hit(hit, dmg)
    IF hp >= dmg {
        h = MIN(max_hp, hp - dmg)
    } ELSE {
        h = 0
    }
}
```

- 内容：`Unit(1,100)`、`Hit(1,30),(2,250)`、`State(1,80)`。
- 结果（`S5-combo.json`）：`validate ok`；`hit(1,1)` → hp 80→50（`MIN(100,50)=50`）；`hit(1,2)` → 走 `ELSE` → hp 0；**3/3 步**匹配。证明条件糖脱糖产物中的赋值表达式可正常使用边界函数（两层改动无冲突）。

### 3.3 全量回归

- `cd .chalk-tmp/stage5/proto && node scripts/run-all.js --with-verify` → **`FULL-REGRESSION PASS suites=20 passed=20 failed=0 elapsedMs=131611`**（[S5-reg.txt](data/stage5/S5-reg.txt)）。
- 含义：在 0.1 既有 20 项套件上，加入条件糖与边界函数后无回归（K1–K6 保持的补充证据：conformance 514 条中的聚合负例、R3 模板套件、R4/R5 均通过）。
- 对照 08 未决项：EXP-03 C4 此前只跑 conformance+r4；本原型补跑全量 **20/20**。**C2 仍未跑全量**（仅 conformance+r4），DEC-03 若选 C2 仍需补。

---

## 4. 负例诊断实测（如实记录，含与规范草案的偏差）

`S5-diag.json`（5 个坏样本，来自 `specimens/bad/`；均为 `validate` 阶段）：

| 样本 | 写法 | 实测结果 | 与 07 规范草案（07 §4.3/T-07-04）对照 | 处理建议 |
|---|---|---|---|---|
| `bad-if` | `IF hp + 1 { … }` | `E_PARSE_EXPECTED`："IF 条件需要可比较表达式（用于取反）"；**`line:null`, `col:null`**（A1 的 `this.error` 传入的 `cond` 节点无位置字段） | 错误码符合 06 §4.4；**诊断质量不达 K6**（缺位置） | **待修正**：真实实现须带 IF token 源跨度（06 §4.4 第 8 条） |
| `bad-clamp` | `CLAMP(hp, 0)`（2 参） | `E_SEM_UNDEFINED`："未知函数: CLAMP"，line 6 col 9 | 规范草案写 `E_SEM_ARITY`；**偏差**：C4 原型只对 3 参 `CLAMP` 放行，2 参落入"未知函数" | **待修正**：0.2 实现应将 `CLAMP` 注册为标量函数并校验元数 → `E_SEM_ARITY`；或规范改为沿用既有未知函数诊断（交 11/规范评审） |
| `bad-max-arity` | `MAX(hp, 0, 1)`（3 参，规则体） | `E_SEM_AGG_POSITION`："聚合 MAX 只能出现在查询的 SELECT/HAVING/ORDER BY，且不得嵌套"，line 6 col 9 | 规范草案写 `E_SEM_ARITY`；**偏差**：`MAX/MIN` 非 2 参落入既有聚合语境检查（与 0.1 对 `MAX` 的按名判聚合一致） | 可选：沿用 `E_SEM_AGG_POSITION`（保持 0.1 契约）并在规范注明"非 2 参不视为标量"；或改 `E_SEM_ARITY`（需规范评审） |
| `bad-type` | `MAX(hp, "x")` | `E_TYPE_MISMATCH`："MAX 参数必须为数值"，line 6 col 9 | 符合草案 | 保留 |
| `bad-clamp-type` | `CLAMP(hp, 0, "x")` | `E_TYPE_MISMATCH`："CLAMP 参数必须为数值"，line 6 col 9 | 符合草案 | 保留 |

> 这类偏差不改变"条件糖 + 边界函数可行"的结论（正常样本全过、回归 20/20），但说明：**评估用原型不等于规范实现**——真实 0.2 实现必须补齐错误码矩阵与位置信息（即 07 §6.3 的 T-07-04、06 §4.4 的 K6 条款），13 草案已把三条偏差列为"原型待修项"。

---

## 5. 与 08 评估臂的对照（改动面口径）

| 项 | EXP-01/A1 | EXP-03/C4 | 组合原型（S5） |
|---|---|---|---|
| 触及文件 | `lexer.js`、`parser.js` | `analyzer.js`、`eval.js` | 同左 4 文件（并集） |
| ±行 | +98 −5 | +22 −2 | **+120 −7**（= 98+22，−5−2；文件无重叠） |
| 关键字 | 48→50 | — | 48→50 |
| 样本 | `s2-if` 8/8；否定/重排 17/17 | `s1-cap-c4` 3/3、`cap-c3` 3/3 | 09 五用例 19/19；组合 3/3 |
| 回归 | 20/20（A1 沙箱） | conformance 514/514、r4 225/225 | **20/20（全量）** |
| 判定 | 需扩展（局部） | 需扩展（局部） | 原型（评估用、不进入主干） |

---

## 6. 限制与未完成（与 10 路线图逐项对应）

| 未完成项 | 说明 | 去向 |
|---|---|---|
| 目标型 IF 条件（原子/`EXISTS`/`IN` 脱糖） | 原型只支持比较型条件（06 §4.2 一期范围）；`NOT` 原子/分层探针未测 | 11 DEC-02 附项；R2 原型 |
| 条件效果（`EFFECTS` 内 `IF`） | 无实现（06 §3.2.8 E-A 未做） | 11 DEC-21；R2/RM-24 条件性 |
| `E_SEM_BRANCH_BINDING` | 原型未新增；分支出口不一致由既有 `E_SEM_UNBOUND` 兜底 | 11 DEC-02 附项；R2/RM-25 |
| 诊断位置（bad-if line/col null）与 `CLAMP`/`MAX` 元数错误码 | 见 §4 三条偏差 | R2 实现时修正 + 新测试 |
| `LANGUAGE_VERSION` 升版/存档策略 | 原型保持 `0.9-r1`；未执行 J1/J3 | 11 DEC-16；R2/RM-21 |
| 05 游戏完整改写（`CheckTotal`/`NextTurn`/`LegalMove`/`HandRank`/`LinePoints`） | 只在 09 代表性样本与组合样本上验证；全游戏改写与回归属 R3 | 10 R3；09 回填 |
| 模板/元编程扩展、可见性宿主过滤、批量写/聚合、C2 全量回归 | 不在阶段五原型范围 | 10 R4/R5 / 11 |

---

## 7. 复跑命令

```bash
# 重建组合原型（沙箱，不入库）
rm -rf .chalk-tmp/stage5 && mkdir -p .chalk-tmp/stage5 && cp -r .chalk-tmp/arch08/base .chalk-tmp/stage5/proto
cp .chalk-tmp/arch08/EXP-01/A1/src/core/lexer.js .chalk-tmp/stage5/proto/src/core/lexer.js
cp .chalk-tmp/arch08/EXP-01/A1/src/core/parser.js .chalk-tmp/stage5/proto/src/core/parser.js
cp .chalk-tmp/arch08/EXP-03/C4/src/sema/analyzer.js .chalk-tmp/stage5/proto/src/sema/analyzer.js
cp .chalk-tmp/arch08/EXP-03/C4/src/interp/eval.js .chalk-tmp/stage5/proto/src/interp/eval.js
mkdir -p .chalk-tmp/stage5/proto/docs/0.2/data && cp -r docs/0.2/data/exp09 docs/0.2/data/stage5 .chalk-tmp/stage5/proto/docs/0.2/data/

# 样本
node scripts/audit/08-exp.js --root .chalk-tmp/stage5/proto --exp-dir .chalk-tmp/stage5/proto/docs/0.2/data/exp09 --all --out docs/0.2/data/stage5/S5-exp09.json
node scripts/audit/08-exp.js --root .chalk-tmp/stage5/proto --exp-dir .chalk-tmp/stage5/proto/docs/0.2/data/stage5 --all --out docs/0.2/data/stage5/S5-combo.json

# 全量回归
(cd .chalk-tmp/stage5/proto && node scripts/run-all.js --with-verify)

# 负例诊断
(cd .chalk-tmp/stage5/proto && node src/cli.js validate --system docs/0.2/data/stage5/specimens/bad/bad-clamp.chalk --content docs/0.2/data/stage5/specimens/combo/combo.chalkc --json)
```

---

## 8. 自检

- [x] 最小可执行原型在真实 `src/` 副本上（沙箱）合并 06 条件糖 + 07 边界函数，非另写解释器；组合补丁入库（`ARM-s5.patch`，+120 −7）
- [x] 新旧对照样本 19/19、组合样本 3/3、全量回归 20/20；输出与旧写法逐项一致
- [x] 负例诊断实测并如实记录 3 条原型偏差；未用原型偏差推断规范失败
- [x] 原型明确标"评估用、不进入主干"；根仓库冻结面零改动；未完成项列去向（11/10 R2–R4）
- [x] 链接与扫描校验通过（总收口复跑）

---

## 9. 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | 初版 | 合并 A1+C4 组合原型；09 样本 19/19、组合样本 3/3、全量回归 20/20；负例诊断 5 项（3 条偏差）；补丁 +120 −7 入库 `data/stage5/` |
