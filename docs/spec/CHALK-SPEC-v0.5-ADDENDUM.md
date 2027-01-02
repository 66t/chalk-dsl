# CHALK 0.5 增量规范（卷 A 增补：条件效果）

> 状态：**内部试用 edition**（默认语言版本仍为 0.4；须显式 `--lang 0.5` / `CHALK_LANG=0.5` / `createHost({ lang: '0.5' })` 启用）。
> 基线：[CHALK-SPEC-v0.4.md](CHALK-SPEC-v0.4.md)（卷 A + 卷 B 逐字内嵌 v0.3）。本文件仅记录 0.5 相对 0.4 的增量，**不修改 0.4 规范及其冻结卷 B**，不进入 `v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链；对外发行基线仍为 0.4。
> 依据：CHARTER 公理 D、`output/CHALK-项目接手报告.md` 第七节（A1）、`docs/trial/sessions/2027-01-01/S-03/feedback.md` §2/§9。

## S-17-01 版本与门控

1. `src/core/lang.js` 单一来源新增 edition `0.5`（`languageVersion: "0.5"`），保留字仍为 `IF` / `ELSE` / `VIEWER`，**0 新保留字**。
2. `is02()` / `is03()` / `is04()` 在 0.5 下为真（0.5 ⊇ 0.4），`is05()` 仅 0.5 为真；`DEFAULT_EDITION` 仍为 `0.4`。
3. 0.1–0.4 解析 `EFFECTS` 中的 `IF` 一律报 `E_PARSE_UNEXPECTED`，消息含 `--lang 0.5` 与当前版本；0.5 存档信封仍为 11 字段、Host 响应信封仍为 13 字段，`languageVersion` 为 `"0.5"`。J3 离线重标目标不含 0.5。

## S-17-02 语法

```ebnf
EffectItems  ::= EffectItem { EffectItem }
EffectItem   ::= Effect | IfEffect
IfEffect     ::= 'IF' Expr '{' EffectItems '}' 'ELSE' '{' EffectItems '}'
Effect       ::= ('add' | 'del') Name ExprArgs
               | 'set' Name ExprArgs ('.' Ident '=' Expr | '{' AssignList '}')
Expr         ::= <0.4 表达式语法（含比较、AND/OR/NOT、算术、括号）>
```

1. `IF` 与 `ELSE` 沿用既有保留字；`IF` 必须配对 `ELSE`，缺失报 `E_PARSE_EXPECTED`。
2. 条件 `Expr` 只可引用 `REQUIRES` / `WHERE` 已绑定变量、操作参数与常量；不得引用 `VIEWER`、`RANDOM`、聚合函数或子查询。
3. 条件分支嵌套深度上限 4、单操作 `EFFECTS` 脱糖后效果总数上限 64；超限报 `E_TEMPLATE_LIMIT`。

## S-17-03 脱糖与存储形态

`IF C { T } ELSE { F }` 在解析期脱糖为平铺效果序列：对 `T` 中每个效果挂 `guard = { expr: C, negated: false }`，对 `F` 中每个效果挂 `guard = { expr: C, negated: true }`。`OperationDecl.effects` 保持平铺数组形状不变；0.1–0.4 AST 不带 `guard` 字段。模板展开克隆效果时同步克隆 `guard`。

## S-17-04 静态检查（0 新错误码）

1. 条件由 `inferExpr` 推导，类型必须为 `Bool`（未知类型放行），否则 `E_TYPE_MISMATCH`。
2. 条件中 `RANDOM` → `E_RANDOM_POSITION`；聚合函数 → `E_SEM_AGG_POSITION`；`VIEWER` → `E_SEM_UNDEFINED`；未绑定变量 → `E_SEM_UNBOUND`。
3. 条件中引用的变量并入 `requiresRefs`，参与唯一绑定守卫；各分支内效果沿用 0.4 的表/列/键/类型检查（含 `set` 不得更新键列）。

## S-17-05 运行期语义

1. `_applyEffects` 在同一事务草稿上按序求值；对带 `guard` 的效果先求值条件，仅命中分支执行，`claimWrite` 也只登记实际激活分支。
2. 因此 `IF/ELSE` 二选一写同一功能键不产生 `E_EFFECT_CONFLICT`；同一分支内重复写同键仍冲突并整批回滚。
3. `REQUIRES` 求解、`WHERE` 绑定、提交前键唯一、约束检查、幂等、`revision` 推进、存档与确定性重放均不变；与 0.4 S-15 受限批量写 E1 正交（纯 `add`/`del` 条件效果仍可按解逐解叠加，含 `set` 保持唯一绑定守卫）。

## S-17-06 红线

0 新错误码（104 个）、0 新保留字（3 个）、0 新 Host 方法（21 个）、Host 响应信封 13 字段与存档信封 11 字段不变；`docs/spec/CHALK-SPEC-v0.4.md` 卷 B 与 `v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链零改动；`tests/` 冻结区零改动。

## S-17-07 条款↔测试互查

| 条款 | 测试 |
|---|---|
| S-17-01 版本与门控 | `tests-v0.5/t65-cond-effects.js` :: T-65-04、T-65-07 |
| S-17-02 语法与护栏 | T-65-05 |
| S-17-03 脱糖与模板克隆 | T-65-01、T-65-06 |
| S-17-04 静态检查 | T-65-03 |
| S-17-05 运行期语义与重放 | T-65-01、T-65-02、T-65-06 |
| S-17-06 红线 | T-65-07 |
| S-17-01 0.5 ⊇ 0.4 可见性面 | T-65-08 |
