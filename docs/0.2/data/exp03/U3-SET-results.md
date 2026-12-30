# U3 越界反例探针结果（U3-SET）

> 配套：03-P §5 **U3 不做清单与越界反例**、03 报告 §5；runner `scripts/audit/03-probe.js --set U3`。
> 时间：2026-12-30｜基线 commit `6420e37`（工作树干净）｜探针只用 0.1 现有语法，全部放 `probes/U3-*.chalk[c]`。
> 结果：**11 条探针，11/11 按预注册报错（`MATCH 11 / MISMATCH 0`），0 条越界通过**；全部在 `phase=load` 被拒。

## 1. 预期 → 实测对照

| 探针 | 对应不做项 | 意图（只用 0.1 语法） | 预期 | 实测（code｜phase｜file:line:col｜message） | 判定 |
|---|---|---|---|---|---|
| `U3-01-expr-arg` | NB-02 图灵完备编译期 / 编译期求值 | `APPLY PriceRule(AtLeast10, 10 + 10)`：算术表达式作实参 | error | `E_PARSE_EXPECTED`｜load｜`U3-01-expr-arg.chalk:17:31`｜`期望 ')'，实际 '+'` | MATCH |
| `U3-02-call-arg` | NB-02 编译期执行用户规则 | `APPLY PriceRule(AtLeast10, Cheap(1, 2))`：规则调用作实参 | error | `E_PARSE_EXPECTED`｜load｜`U3-02-call-arg.chalk:17:33`｜`期望 ')'，实际 '('` | MATCH |
| `U3-03-nested-template` | NB-06 自定义语法产生式 / 二阶生成 | 模板体内再定义 `TEMPLATE Inner($u)` | error | `E_PARSE_UNEXPECTED`｜load｜`U3-03-nested-template.chalk:6:3`｜`模板体内不允许嵌套 TEMPLATE` | MATCH |
| `U3-04-literal-name` | NB-03 文本宏 / 名字拼接 | `APPLY ItemTemplate(123)`：数字传到 `$t` 的名称位置 | error | `E_TEMPLATE_ARG`｜load｜`U3-04-literal-name.chalk:12:1`｜`模板参数 $t 在名称位置需要标识符实参，实际是字面量` | MATCH |
| `U3-05-string-name` | NB-03 文本宏 / 字符串生成名字 | `APPLY ItemTemplate("Item")`：字符串传到名称位置 | error | `E_TEMPLATE_ARG`｜load｜`U3-05-string-name.chalk:12:1`｜`模板参数 $t 在名称位置需要标识符实参，实际是字面量` | MATCH |
| `U3-06-name-concat` | NB-03 名字拼接 | 模板体内 `TABLE $t__x { … }`：参数名后拼后缀 | error | `E_TEMPLATE_ARG`｜load｜`U3-06-name-concat.chalk:6:9`｜`模板 WithSuffix 使用了未声明的参数 $t__x` | MATCH |
| `U3-07-arity` | NB-05 静态可判定（正面：静态 arity 检查） | `APPLY ItemTemplate(Item, Extra)`：实参多 1 个 | error | `E_TEMPLATE_ARITY`｜load｜`U3-07-arity.chalk:11:1`｜`模板 ItemTemplate 需要 1 个实参，实际 2` | MATCH |
| `U3-08-rule-body-apply` | NB-01 运行期按规则生成声明 | `RULE R(id) { T(id) APPLY Gen(X) }`：规则体内 `APPLY` | error | `E_PARSE_UNEXPECTED`｜load｜`U3-08-rule-body-apply.chalk:17:5`｜`期望表达式，实际 'APPLY'` | MATCH |
| `U3-09-template-body-set` | NB-04 自定义求值语义 / 展开期执行动作 | 模板体内写运行时赋值 `set Wallet(1).gold = 0;` | error | `E_PARSE_UNEXPECTED`｜load｜`U3-09-template-body-set.chalk:14:3`｜`模板体不支持的语句 set` | MATCH |
| `U3-10-runtime-value-arg` | NB-01 用运行时数据生成声明 | `APPLY PriceRule(Rich, Wallet[1].gold)`：存档取值作实参 | error | `E_PARSE_EXPECTED`｜load｜`U3-10-runtime-value-arg.chalk:17:29`｜`期望 ')'，实际 '['` | MATCH |
| `U3-11-generated-limit` | NB-05 无界展开 / 无静态上界生成 | `TEMPLATE Bulk()` 体 200 条 `TYPE`（未超 200 上限）× `APPLY Bulk()` 11 次 = 2200 条生成声明 | error | `E_TEMPLATE_LIMIT`｜load｜`U3-11-generated-limit.chalk:218:1`｜`展开生成的顶层声明总数超过上限 2000` | MATCH |

> 原始输出：`out/U3-SET-results.{json,txt}` 与每条 `out/U3-*.json`（含完整信封与 `argv`）。

## 2. 需记录的精确化（原预注册 → 实测口径）

1. **实参里的表达式 / 调用 / 下标都在解析期被拒，不是 sema 期 `E_TEMPLATE_ARG`。** `parseApplyArg`（`src/core/parser.js:272-285`）只接受标识符、`$p`、布尔/整数/浮点/字符串/枚举/负号字面量；出现 `+`、`(`、`[` 直接 `E_PARSE_EXPECTED`（`U3-01/02/10`）。与 M-SET 中 M-07/M-09 片段参数的"解析期即拒"属同一机制。
2. **`U3-08` 的报错文案是 `期望表达式，实际 'APPLY'`**（规则目标是表达式位置），不是"期望规则目标"；语义相同：规则体内不能出现 `APPLY`。
3. **`U3-04` 与 `U3-05` 报同一句 `E_TEMPLATE_ARG`**：数字与字符串在"名称位置"按同一条规则（要求标识符实参）拒绝，说明 0.1 没有任何"字符串当名字/源码片段"的通道。
4. **`U3-06` 的 `$t__x` 被词法解析为单一参数名 `t__x`**（不是 `$t` 加后缀），报"未声明的参数"——名字拼接在词法层就不成立。

## 3. 证据边界

- 这 11 条只证明 **0.1 现有语法下这些越界写法"写不出/被拒"**；不证明"扩展后仍不可能"。03 的"不做"判定来自 03-P §3.3 的 H1–H4 边界与 GOALS §0/§5.2，探针只提供"现状无此通道"的 E1 证据。
- 与 H1–H4 的对应：NB-01/H1、NB-02/H4、NB-03/H3、NB-04/H2、NB-05/H4、NB-06/H2·H3、NB-08/H2。其余不做项（NB-07 分层归属、NB-09…16 方向/方法论）**不可探针**，以 GOALS 条款 + 01/02 证据作 E2/E3 口径，见 03 报告 §5 表。
- 0.1 实现静态核对：`src/` 内 `eval(` / `new Function` / `vm.run` 0 命中（E2，2026-12-30 实测）；`src/core/lexer.js:5-15` 关键字表固定 48 个（`KEYWORDS.size = 48`，实测），无用户扩展入口。

## 4. 复跑

```bash
node scripts/audit/03-probe.js --set U3
# 期望末行：U3-SET probes: 11; match=11; mismatch=0; observe=0
```
