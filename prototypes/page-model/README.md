# page-model 形状探针

> 对应决策：[ADR-0022](../../docs/archive/superseded/2026-12-30/adr/0022-page-rulebase-structure.md)（`Rule` 记录 → `Page` 规则页 → `Rulebase` 规则库）。
> 性质：只读探针，**不改 `src/`、不进入回归套件**；证明三层结构是现有 0.1 flat model 的确定性投影，而不是新语义。

## 运行

```
node prototypes/page-model/probe.js
```

期望末尾输出：`RESULT: PASS (checks=19, failed=0)`。

## 它验证什么

| 项 | 断言 |
|---|---|
| 投影无损 | 7 个示例：目录对象 147 ↔ `Rule` 记录 147，一一对应、无遗漏（`mismatch=0`） |
| 投影确定 | 同一源码两次装载，页指纹与 `contract` 完全一致 |
| 多模块 = 多页 | `main.chalk` + `lib.chalk` → 2 页，表按 `module` 归属各自页 |
| 指纹不变量 | 加注释/空行、规则声明交换顺序 → 指纹不变；改一条比较运算 → 指纹必变 |
| 形状样例 | 打印 card 示例 `Playable` 的一条 `Rule` 记录（五元组 + 签名 + 关系 + 来源） |

## 它不验证什么

- 不是产品实现：没有改 loader / Host / Workbench，也不定义任何新语法或错误码。
- `bodyHash` 只用于探针演示指纹性质；L2 实现时应基于分析产物的去 span 规范形式计算，并补回归断言。
- `Page.interface` 在 0.1 只有模块级 `exports`（模板名）；页接口可见性、`PAGE`/`RULEBASE` 语法属于 L3，须另立 ADR 与新规范版本。

## 到 L2 的映射

- `buildRulebase(model)` / 记录投影 / 关系派生 / 页指纹 → 落入新模块 `src/sema/page-model.js`；
- `src/core/loader.js` 末尾挂 `model.rulebase`（旧字段不动，求值零变化）；
- 探针中的 19 条断言可作为 L2 回归测试的起点（届时同步 `run-all` 与文档计数）。
