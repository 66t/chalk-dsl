# EXP-0002 参与者任务书（盲化版）

> 给参与者：本文件是你需要阅读的全部材料。**开始前与过程中请不要查看仓库其他目录**（`ORACLE.json`、`baselines/`、`prototypes/`、`run.js` 等是评分依据或他人实现）；阶段 C 的 CHALK 2.0 走查材料由主试在 Task A 结束后另行展示。
> 对应 [TASK-CARD](../TASK-CARD.md)；执行流程与计分见 [FACILITATOR.md](FACILITATOR.md)；本文件不含任何期望值。

## 0. 开始前

- 由主试运行 `harness.js start` 记录开始时间；你只在 `runs/<你的代号>/solve/` 目录下工作。
- 按你日常工作的方式独立完成，可查语言/库的官方文档。若使用了 AI 助手、搜索或他人帮助，请如实告知主试（记为协变量，不影响评价）。
- 预计 Task A 45–60 分钟，之后有两项小改动（E1 / E2）、一份短问卷和 10–15 分钟走查。可随时退出，退出不扣报酬。

## 1. 任务背景

一个回合制角色扮演系统的数值策划需要维护「角色攻击力有效值」规则。请实现一个求值器：输入一份包含基础值、若干修饰来源与条件的 JSON，输出有效值与来源分解。实现方式自选（表格/配置 + 通用求值脚本、Python/Node/Lua 等过程式脚本均可），**不要求使用 CHALK**。

## 2. 规格

输入 JSON 形状（所有字段均可能出现；列表可为空）：

```json
{
  "base": 100,
  "hp": 30,
  "sealed": false,
  "flat": [{ "ref": "gear", "value": 20 }],
  "stacks": [{ "ref": "atkup#1", "value": 10, "op": "ATTACH" }],
  "pct": [{ "ref": "p1", "percent": 50 }],
  "override": [{ "ref": "ov", "tier": 10, "value": 400 }]
}
```

处理规则（步骤 1–6 按顺序；步骤 0 触发时直接返回）：

0. **禁止优先**：`sealed === true` 时，有效值 = `base`，`contributions` 与 `winners` 为空数组，所有修饰来源（`flat` 每条、`stacks` 中 `ATTACH`、`pct` 每条、`override` 每条）记 `blocked: {ref, reason: "forbid"}`；不再计算 cap / condition / tie / override。
1. **基础值**：`base`（整数）。无生效修饰时有效值即 `base`；**空集不兜底默认值**。
2. **叠层（tier 2，加法）**：`stacks` 按数组顺序执行事件：
   - `ATTACH`：若已有同 `ref` 的层，刷新其 `value`（不新增层数）；否则新增一层。若当前已有 3 层，则本次新增被挡，记 `blocked: {ref, reason: "cap"}`，不影响已有层。同一 `ref` 重复 `ATTACH` 只刷新、不占新层。
   - `DETACH`：存在同 `ref` 的层则移除；不存在则忽略。`DETACH` 事件本身不产生 `blocked` 记录。
   - 最终保留的层各按 tier 2 计入加法（`value` 之和）。
3. **加值（tier 1，加法）**：`flat` 每条 `value` 相加；空集贡献 0。
4. **百分比乘区（tier 3，乘法）**：`pct` 每条按 `(1 + percent / 100)` 连乘；`percent` 为整数（`50` 表示 ×1.5，**不接受 `/10000` 之类的隐式编码**）；空集乘 1。
5. **覆盖（tier 10 起，override）**：`override` 每条带整数 `tier`（如 10、20…）。按 `tier` 从低到高逐层覆盖前序结果：
   - 同一 `tier` 只有一个生效条目（或所有条目 `value` 相同，取列表中首个为胜出者）：该层把有效值覆盖为该 `value`；
   - 同一 `tier` 出现多个**不同** `value`：整体 **fail-closed**（见 §3），不按书写顺序挑一个；
   - 更高 `tier` 覆盖时，被覆盖的低层胜出者记 `blocked: {ref, reason: "override"}`。
6. **条件生效**：`flat` / `stacks` 层 / `pct` / `override` 条目均可带 `when`，形如 `{ "op": "<", "var": "hp", "value": 50 }`，比较对象取输入顶层的 `hp`（本任务只用 `<`；可按通用比较实现 `<=`、`>`、`>=`、`==`、`!=`）。条件不满足时该来源不生效，记 `blocked: {ref, reason: "condition"}`；叠层条目若带 `when`，仍按 §2.2 先占层，条件不满足则该层不参与加法。

**生效来源集合**：最终参与有效值的 `flat` / 保留层 / `pct` 条目，或最高生效覆盖层的胜出 `ref`（被覆盖的低层来源不在其中）。

## 3. 输出契约

求值器从 **stdin 读取 JSON 输入，向 stdout 输出一个 JSON 对象**（UTF-8；可附加 `explain` 等额外字段，评分只比较下列字段）：

```json
{
  "ok": true,
  "value": 175,
  "codes": [],
  "contributions": ["srcA", "srcB"],
  "winners": ["srcA", "srcB"],
  "blocked": []
}
```

- `ok`：成功 `true`；fail-closed `false`。
- `value`：整数；`ok:false` 时为 `null`。
- `codes`：错误码数组；成功为 `[]`（可省略）；并列 fail-closed 时为 `["E_OVERRIDE_TIE"]`。
- `contributions` 与 `winners`：本任务中二者均为「生效来源的 `ref`」数组（顺序不限）；无生效来源或 `ok:false` 时为空数组。
- `blocked`：数组，每项 `{ "ref": string, "reason": "cap" | "forbid" | "condition" | "tie" | "override" }`（顺序不限）。
- `ok:false`（并列 fail-closed）时：`value: null`、`codes: ["E_OVERRIDE_TIE"]`、`contributions: []`、`winners: []`，该并列 tier 的每个条目记 `blocked: {ref, reason: "tie"}`。

（上面示例中的 `srcA`/`srcB` 与数字仅说明字段形状，不代表任何评分向量的答案。）

## 4. 提交与反馈

- 把实现放在 `runs/<代号>/solve/`：
  - `solution.js` / `solution.py` / `solution.lua` 会被自动识别为入口；
  - 其他入口写 `submission.json`：`{ "command": ["node", "solution.js"] }`（相对 `solve/` 目录执行，从 stdin 读输入、stdout 输出结果）。
- 每次提交由主试运行 `harness.js submit --id <代号>`：你只会看到每个向量 `PASS / FAIL` 与不一致的字段名，**不显示期望值**；可修改后再次提交。
- 数据文件（JSON/CSV/YAML 等）与代码一并计入「改动/新增行数」（排除 `submission.json` 与 README）。
- 第一次提交前请勿查看评分文件或请人代写；**第一次提交的结果**即「首次通过向量数」，达到全过前的再次提交次数即「返工轮次」。

## 5. 规则演进任务

Task A 完成后，主试运行 `phase` 把 `solve/` 复制为 `solve-e1/`、`solve-e2/`；你在新目录里修改，Task A 原目录保留不动。

- **E1（叠层上限 3 → 5）**：把叠层上限由 3 层改为 5 层，其余语义不变（4 个不同 `ref` 的 `ATTACH` 现在全部生效；第 6 层起才记 `blocked[cap]`）。在 `solve-e1/` 修改后提交（评分向量 = 基础 11 个 + E1 预期）。
- **E2（并列改为确定消解）**：在 E1 基础上，把「同一覆盖 tier 多个不同 value」的处理由 fail-closed 改为：**`ref` 字典序最大者胜出**（其余并列条目记 `blocked[override]`，`ok:true`、`codes:[]`）；其余语义不变。在 `solve-e2/` 修改后提交（评分向量 = 基础 11 个 + E1 预期 + 1 个新增并列向量）。

## 6. 收尾问卷（口头作答，主试记录）

1. 实际耗时约多少？你对自己完成度的评价（1–5）？
2. 实现时最大的卡点或最容易出错的地方是什么？
3. 你选择的方案（表格/配置、脚本、其他）为什么合适？规格中哪一步最费解？
4. 规格中是否有歧义或需要猜测的地方？请指出条款编号。
5. 如果规则以后要频繁改动（类似 E1 / E2），你觉得你的实现改起来成本如何？
6. 实际是否使用了 AI 助手 / 搜索 / 他人帮助？（如实告知）

## 7. CHALK 0.2 模式库走查（Task A 完成后由主试展示）

主试展示 `prototypes/rule-model/patterns/attribute/` 的 0.1 源文件、sidecar 标注、`REPORT.md`（静态检查 + 场景求值 + `explainResult` 来源解释），并运行 `patterns/run.js` 展示检查与解释输出。请回答：

1. 不看实现代码、只看 `REPORT.md`，你能判断每个有效值的来源与败因吗？哪些清楚、哪些不清楚？
2. 你在 Task A 遇到的卡点，这个模式库 + 静态检查覆盖了吗？还缺什么？
3. `annotations.json` 需要手写 L1 标注（tier / policy / stacking / lifecycle 等），你愿意维护这种文件吗？成本如何？
4. 如果规则要像 E1 / E2 这样调整，这种「模式库 + 检查器」方式对改动的影响如何评价？
5. 0–10 分：在真实项目中采用这类工具/语言的意愿？为什么？
6. 最大障碍是什么（如：没有编辑器支持 / 要学新写法 / 标注文件繁琐 / 无法接现有引擎 / 其他）？

## 8. 记录与隐私

- 参与记录使用匿名代号（如 P1 / P2）+ 背景摘要（岗位与经验年限），不写真实姓名与单位，除非你明确同意。
- 记录内容：各阶段尝试次数、通过向量数、耗时、行数、变更行数、卡点与问卷反馈。
