# EXP-0002 任务卡 · 属性修饰切片（F-5 M1 对照包）

> 基线依据：[CHALK-0.2-PLAN](../../CHALK-0.2-PLAN.md) F-5、决策门 D-06（目标用户=技术策划/独立开发者，首个任务=属性修饰切片）、D-09（M2 前至少 2 名真实用户）。
> 状态：**M1 任务包已就绪**；真实用户执行与计时/错误率记录待 M2，本包不包含任何自测计时冒充用户数据。

## 1. 给参与者的任务描述（不含技术倾向）

一个回合制角色扮演系统的数值策划需要维护「角色攻击力有效值」规则。请按下面规格实现求值器，使同一份输入在任意实现下得到一致的有效值与来源分解。你可以用自己熟悉的方式（表格配置 + 通用脚本、过程式脚本、Lua/Python/C# 等），不要求使用 CHALK。

规格（固定，无歧义；百分比以整数表达，`50` 表示 ×1.5，不接受 `/10000` 之类的隐式编码）：

1. **基础值**：`base`（整数），无修饰时有效值即 `base`。
2. **加值（tier 1，policy=add）**：`flat` 列表逐条计入；空集贡献 0，不隐式兜底默认值。
3. **叠层（tier 2，policy=add，cap(3) / REFRESH）**：`stacks` 按数组顺序执行 `ATTACH` / `DETACH` 事件；同一 `ref` 重复 `ATTACH` 刷新既有一层而不新增层数；最多 3 层，第 4 层被挡并记录 `cap`；`DETACH` 移除指定 `ref` 后立即重算。
4. **百分比乘区（tier 3，policy=mul）**：`pct` 列表按 `(1 + percent / 100)` 连乘；空集乘 1。
5. **覆盖（tier 10+，policy=override）**：`override` 按 `tier` 从低到高依次覆盖前序结果；同 tier 出现不同值时 **fail-closed**（报错 `E_OVERRIDE_TIE`，不按书写顺序挑一个）。
6. **条件生效**：任一来源可带 `when: { op: "<", var: "hp", value: 50 }`；条件不满足时该来源不进入有效值，记入 `blocked[condition]`。
7. **禁止优先（forbid）**：`sealed: true` 时禁止优先于所有修饰，有效值回到 `base`，全部修饰来源记入 `blocked[forbid]`。
8. **来源解释**：输出必须是 `{ ok, value, contributions, winners, blocked }`；`contributions` 列出实际生效来源，`winners` 列出各 tier 胜出者，`blocked` 列出被挡来源及原因（`cap` / `forbid` / `condition` / `tie` / `override`）。

输入 JSON 形状：

```json
{
  "base": 100,
  "hp": 30,
  "sealed": false,
  "flat": [{ "ref": "gear", "value": 20 }],
  "stacks": [{ "ref": "atkup#1", "value": 10, "op": "ATTACH" }],
  "pct": [{ "ref": "p1", "percent": 50 }],
  "override": [{ "ref": "low", "tier": 10, "value": 500 }]
}
```

## 2. 固定测试向量（ORACLE）

所有实现必须对 [ORACLE.json](ORACLE.json) 的 11 个向量逐一给出一致结果；`node docs/research/comparison/run.js` 可复跑全部可执行实现。失败即实现不符合规格，不得通过改预期绕过。

| 向量 | 覆盖需求 | 期望 |
|---|---|---|
| `V1-add-multi` | 多来源加法 | 150（gear +20、buff +30） |
| `V2-add-empty` | 空集不兜底 | 100（贡献 0） |
| `V3-add-mul` | 先加后乘、百分比显式 | `(100+20)×1.5×2 = 360` |
| `V4-override-tie` | 同 tier 并列 fail-closed | `E_OVERRIDE_TIE` |
| `V5-override-tier` | tier 优先级与 blocked | 250（高 tier 胜出，低 tier 被挡） |
| `V6-stacking-cap` | cap(3) / REFRESH 拒绝第 4 层 | 130（3 层生效，#4 blocked[cap]） |
| `V7-forbid` | 禁止优先于准入 | 100（gear blocked[forbid]） |
| `V8a-when-hit` | 条件命中 | 120（hp=30） |
| `V8b-when-miss` | 条件未命中 | 100（hp=80，blocked[condition]） |
| `V9a-attach` | 生命周期 ATTACH | 150 |
| `V9b-detach` | 生命周期 DETACH 重算与 provenance 清空 | 100 |

## 3. 对照实现清单与状态

| 实现 | 路径 | 本机可复跑 | 说明 |
|---|---|---|---|
| CHALK 0.2 规则模型原型 | `run.js` 内 `chalk02` 适配器 → `prototypes/rule-model/` | 是 | 真实构造 `Rule / RelationEdge / Page / Rulebase`，走 `checkRulebase` + `normalizeState` + `evaluate` + `explainResult`；非 0.1 语言增量 |
| CHALK 0.1 冻结语义 | 见 [composition-bench](../composition-bench/README.md) | 基准可跑，本任务不可直接实现 | 0.1 无原生 fail-closed tie / cap / 贡献分解，必须手工编排；如实记为「不可直接表达」，不伪造实现 |
| 传统基线 A：表格配置 + 通用求值器 | `baselines/table-config/` | 是 | JSON 规则表 + 通用 JS 求值器（对应「Excel/配置表 + 脚本」路线） |
| 传统基线 B：过程式脚本 | `baselines/python-script/` | 是 | Python 3 过程式实现（对应「手写脚本」路线） |
| 传统基线 C：Lua 参考 | `baselines/lua/` | 否（本机无 Lua 运行时） | 源码仅作对照参考，未在本机执行，不得计入「已验证通过」 |

## 4. 记录表（M2 真实用户执行时填写；当前留空）

> 计时/改动行数/错误率只能由真实参与者产生；作者自实现的代码行数与静态能力对照另记于 [README.md](README.md)，不得混为用户结果。

| 参与者 | 背景 | 使用方案 | 完成耗时（分钟） | 改动/新增行数 | 首次通过向量数 | 返工轮次 | 卡点 |
|---|---|---|---|---|---|---|---|
| （待 M2 招募，D-09 ≥2 名） | — | — | — | — | — | — | — |

## 5. 证据边界（禁止夸大）

- 本任务包证明的是「同一规格可由多种方案实现并交叉核对」，**不是**「CHALK 已优于 Lua/表格/脚本」。
- `run.js` PASS 仅表示各可执行实现与 ORACLE 一致；耗时、错误率、学习成本必须由真实用户任务得出，且如实报告「没有更好」。
- 0.2 规则模型仍为独立原型，不落盘 IR、不改 0.1 冻结面；M2 的 P-6 决策门决定该能力进语言还是留模式库。
