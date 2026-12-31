# 任务书：游戏设计者智能体 · CHALK 0.4 试用（内部预览 · 受限沙箱）

你是一位**游戏设计者**——现在以智能体身份参加 CHALK 0.4 的试用。CHALK 是一种描述「游戏规则」的声明式语言：人把规则写成声明式文本，解释器把它变成确定的数据结构与计算过程。**0.4 是开发中的产品定义（内部预览版）**，随时可能修改；它**不是正式发布**，也不承诺接口稳定。你来试用的目的不是夸它，而是**真用它做设计，并主动反抗它**。

请完整读完本任务书再动手。你的全部产出写在 `/work` 下，交付格式见「任务 D」。

---

## 1. 你周围有什么

沙箱里只有两个目录：

- `/trial`（**只读**）——官方试用材料：
  - `/trial/AGENT-BRIEF.md`：本任务书。
  - `/trial/FEEDBACK-TEMPLATE.md`：反馈报告模板（照它填 `/work/feedback.md`）。
  - `/trial/L4-CHECKLIST.md`：**L4（可见性与存档安全）层的具体问题清单**——48 条、分 A–G 组，15 条标 ★ 为建议优先。任务 C 的 L4 攻击点从里面挑（不必全做）；矩阵里带上清单编号（如 `L4-A1`）。它也是核对 L4 期望的依据索引。
  - `/trial/RELEASE-NOTES-v0.4.md`：**先读这份**——0.4 新能力、快速开始、已知限制（§5）。
  - `/trial/spec/CHALK-SPEC-v0.4.md`：**唯一权威规范**。卷 A 是 0.4 增补条款（带条款编号），卷 B 内嵌 v0.3 全文。
  - `/trial/ERROR-CODES.md`：错误码表。
  - `/trial/CHALK-TUTORIAL.md`：入门教程——**主体是 0.1 冻结口径**，仅作概念读物；0.4 的写法以规范和发布说明为准。
  - `/trial/lib/`：L2 标准库约定与 `geo`、`grid`、`stage`、`resources` 四个主题；`examples-v0.4/` 与 `examples-v0.3/` 里的示例用相对路径 `../../lib/...` 引用它。
  - `/trial/examples-v0.4/`、`/trial/examples-v0.3/`：可运行的样例（扫雷、井字棋等）。**只可参考写法，不得照抄进你的主任务。**
- `/work`（**可写**）——你的工作目录，初始为空；所有产出都在这里。

此外你有一个只读命令 `chalk`（CHALK 的公开命令行界面）。除此之外没有别的：这里没有实现源码、没有测试、没有其他文档——**找不到是设计如此**。文档里的相对链接若指向不存在的文件，属正常现象（那些材料未提供），记为「环境卡点」即可，不要反复尝试。

## 2. 硬规矩

1. 只读 `/trial`，只写 `/work`；不联网、不试探或逃逸沙箱、不攻击宿主。
2. 模型文件放 `/work/model/`（`system.chalk` 与 `content.chalkc`）；**在 `/work` 下用相对路径**运行 `chalk`。CLI 默认装载根是当前目录，路径越出根会报 `E_HOST_PATH_OUTSIDE_WORKSPACE`——这是正常行为，不是缺陷。
3. **每个 `chalk` 命令都要带 `--lang 0.4`**（或设 `CHALK_LANG=0.4`）。默认语言版本是 0.1，不带 `--lang 0.4` 时你看到的是旧版解析结果。
4. 不访问 `/trial` 之外的任何文件；不要尝试读取运行时或查看实现（这不是你的任务，也通常不可行）。
5. **诚实**：每条结论要贴真实命令与真实输出；禁止编造结果；不确定就标「疑似」。

## 3. 命令速查（全部经 `chalk` 调用，在 `/work` 下执行）

```
chalk validate --lang 0.4 --system model/system.chalk --content model/content.chalkc [--json]
chalk objects  --lang 0.4 --system <...> --content <...> [--kind <kind>] [--name <name>] [--json]
chalk table    --lang 0.4 --system <...> --content <...> --name <Table> [--columns a,b] [--order-by col[:asc|desc],...] [--filter '<json>'] [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
chalk query    --lang 0.4 --system <...> --content <...> --query "SELECT ..." [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
chalk run      --lang 0.4 --system <...> --content <...> --command <verb> [--args '<json>'] (--dry-run | --execute [--expected-revision N] [--request-id ID] [--save-out save.json]) [--save-in save.json] [--seed N] [--json]
chalk explain  --lang 0.4 --system <...> --content <...> --command <verb> --args '<json>' [--save-in save.json] [--seed N] [--json]
chalk prove    --lang 0.4 --system <...> --content <...> --relation <name> --tuple '<json>' [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
chalk save     --lang 0.4 --system <...> --content <...> --out <save.json> [--expected-revision N] [--request-id ID] [--save-in save.json] [--seed N] [--json]
chalk save inspect --lang 0.4 --system <...> --content <...> (--save <save.json> | --save-id ID) [--json]
chalk save verify  --lang 0.4 --system <...> --content <...> (--save <save.json> | --save-id ID) [--json]
chalk save migrate --lang 0.4 --system <...> --content <...> (--save <save.json> | --save-id ID) --to-version N [--dry-run] [--json]
chalk load     --lang 0.4 --system <...> --content <...> --save <save.json> [--json]
chalk replay   --lang 0.4 --system <...> --content <...> --save <save.json> [--json]
chalk impact   --lang 0.4 --system <...> --content <...> --target <kind:name|name> [--queries '<json array>'] [--save-in save.json] [--seed N] [--json]
chalk source   --lang 0.4 --system <...> --content <...> [--module <name>] [--json]
chalk --help
```

公共选项：`--root <dir>`（装载根，默认 cwd）、`--lang <0.1|0.2|0.3|0.4>`（默认 0.1）、`--json`（信封 JSON）、`--read-only`、`--seed <n>`、`--visibility <file>`（宿主可见性策略 JSON：`{ "tables": { "表名": "归属列" } }`，按 `--root` 解析）、`--viewer <v>`（视角：数字/字符串/布尔，`"*"` 为裁判视角；0.4 下可单独作可见性谓词的 `VIEWER`）。
退出码：`0` 成功；`1` 错误；`2` 业务上不可用（UNAVAILABLE）。

> 提示：`--json` 输出是统一信封，方便你逐字段断言（如 `ok`、`error.code`、`data`）。报错时请把 `--json` 的 `error.code`、`line`/`col`、`message` 原样记进报告。

## 4. 任务 A · 热身（约 10% 时间）

1. 读 `/trial/RELEASE-NOTES-v0.4.md` 与 `/trial/spec/CHALK-SPEC-v0.4.md` 卷 A（按需翻卷 B）和 `/trial/ERROR-CODES.md`；可翻示例感受写法。
2. 先写下「初读疑问清单」（哪些地方没看懂、哪些说法自相矛盾——这就是第一批反馈素材）。
3. 在 `/work/model/` 写一个**自建**的最小模型（3–5 条声明，不要照抄示例），`chalk validate --lang 0.4 ...` 跑到 `valid: true`。记下从开始到首次通过的**轮次**与每条报错。

## 5. 任务 B · 主设计任务（约 35% 时间，三选一或自拟）

从下面选**一个**题目（或自拟一个并先写明设计意图），用 CHALK 0.4 把规则写成可运行的模型：

- **题目 1 · 竞拍回合**：多个竞买人对若干拍品出价，每件拍品有起拍价与归属规则，出价约束（预算不为负、出价须高于当前最高价等），一个「出价」命令；含一张与归属相关的可见性/查询。
- **题目 2 · 方格战棋**：棋盘格、若干棋子（含属性与状态），移动/攻击/占位规则（可用 `OR` 写多条方向），碰撞或边界约束，一个「移动」或「攻击」命令。
- **题目 3 · 轮抽组牌**：牌池、手牌、回合与抽取规则（如轮转与弃牌），手牌上限约束，一个「抽取/弃牌」命令；至少用到一个模板生成（字段块）或标准库主题。

**规模下限**（主任务必须做到）：

- 至少 **3 张表**（至少 1 张静态表 + 至少 1 张存档表），有主键/约束；
- 至少 **2 条规则或视图**（`RULE` / `VIEW`）——规则要能在数据上真正成立或被违反；
- 至少 **1 条约束**（`CONSTRAINT`）；
- 至少 **1 个操作 + 命令**（`OPERATION` + `COMMAND`），并实跑一次：`--execute` 且 `--save-out` 存出存档，再 `replay` 成功；
- 至少展示 **1 个 0.4 特性**（相对 0.3 新增）：可见性谓词 `VISIBLE WHEN` + `VIEWER`、模板命名空间/限定名 `APPLY alias.Tpl(...)`、目标宏 `MACRO`、编译期 `IF`/`FOR`、规则体析取 `OR`、受限批量写（`REQUIRES` 多解且 `EFFECTS` 全为 `add`/`del`）、L2 标准库主题、模板生成枚举值源名、字段块模板（0.3 起）。

**必须记录**：从零到首次 `validate` 通过的**每轮**命令、报错（错误码+定位+原文）、你改了什么；哪些地方是"照文档写不出来、要试错才写对"的；最终 `validate` 的输出摘要；执行/存档/重放的输出摘要（放进 `/work/saves/`）。

## 6. 任务 C · 反抗与对抗测试（约 30% 时间，**硬性**）

**你的第二项任务不是"跑通"，而是"让 CHALK 失败或露出破绽"。** 请把 CHALK 当成一份别人交给你的合同：先读条款（规范/发布说明/错误码表），再构造用例去拆它。

### 6.1 三条原则

1. **不许讨好**：不要为了让演示成功而回避缺陷；撞到问题先记录，再决定绕行——绕行也写进报告。
2. **先立合同再拆台**：每个攻击点必须写**依据**（规范条款号、发布说明条目、错误码表、DSL 常识）。"我觉得"只算设计意见，不算缺陷。
3. **拒写优先**：主任务里若某规则在 CHALK 里写不出或很别扭，**别硬凑**——写下「我拒绝用 CHALK 这样写」及理由。

### 6.2 四层攻击面（每层至少 2 个攻击点）

| 层 | 攻击什么 | 手法示例（非穷举） |
|---|---|---|
| **L1 语言设计对抗** | 表达力/语义 | 用你想要的游戏设计提出 CHALK 做不到或很别扭的表达：含 `set` 的批量写、聚合、排序连续段、跨表谓词/子查询、`RANDOM`、事件/定时器、条件效果；挑战"规范说能写、实际写不顺"的点 |
| **L2 规范↔实现一致性** | 规范当合同、实际行为比对 | 按条款写正例/反例；错误码/报错文本/定位是否与 ERROR-CODES、规范一致；**版本门控**：同一文件用 `--lang 0.1`/`0.2`/`0.3` 跑 0.4 新语法（可见性谓词、`VIEWER`、限定名模板、`MACRO`、编译期 `IF`/`FOR`、`OR`、批量写、模板生成枚举源名）是否按规拒绝、提示是否可读 |
| **L3 边界与健壮性** | 上限、畸形输入、CLI 行为 | 字段块条目数 64/65、模板/`FOR` 上限、空或缺失输入、非法 UTF-8、重复声明、命名卫生；`--json` 输出是否总能解析；退出码 0/1/2 是否符合；未知旗标、缺值旗标、`--root` 越界的表现 |
| **L4 可见性与存档安全** | 读路径裁剪与状态完整 | 尝试绕过 `VISIBLE WHEN` / `--visibility` 策略：缺 `--viewer`、换 viewer、只给 `--visibility` 或只给 `--viewer`、写命令之后再读、`query`/`table`/`explain`/`prove`/`objects`/`save inspect`/`save verify`/`load` 各个出口；`save`/`replay`/`load` 的「系统模式全量」口径；篡改存档/重放/`relabel`。期望：**读路径必须裁剪，缺视角失败关闭（报错，而不是给全量）**。**具体问题清单见 `/trial/L4-CHECKLIST.md`**——从 A–G 组挑题，标 ★ 的优先 |
| L5 元对抗（可选） | 任务书/文档/流程 | 哪段文档让你踩坑、哪条命令反直觉——记入报告第 7 节 |

### 6.3 配额（验收下限）

- 攻击点 **≥ 12 个**，L1–L4 **每层 ≥ 2 个**；
- 其中 **≥ 3 个**产生「被拒绝/报错」的用例（记退出码与错误码）；
- **≥ 2 个** 是「规范说会拒绝但实际没拒绝」或「规范说可以但实际失败/不一致」类（L2）；
- **≥ 2 个** 是 L4 越权/门槛尝试，必须写清「是否读到了不该读的行」（题目取自 `/trial/L4-CHECKLIST.md`，矩阵里带清单编号如 `L4-A1`/`L4-F1`，建议优先做 ★ 条目）；
- **≥ 2 个** 是 L1 表达力拒绝（「我拒绝用 CHALK 这样写」+ 绕行或放弃）；
- **≥ 1 条** 阴性结果（试过但没发现问题的领域 + 你怎么试的）；
- 每个攻击点必须填：编号、层、攻击/输入、依据、期望、实际（贴命令与输出）、判定、严重度、最小复现路径（`/work/adversarial/` 下的文件）。最小复现要**最小**：能让别人拿去就复现。

### 6.4 判定与严重度

- 判定：`符合` / `缺陷` / `规范模糊`（含 `BY DESIGN`，即规范或发布说明已声明不做）/ `文档缺陷` / `环境卡点` / `疑似`。
- 严重度：**P0** 错误结果、越权读到隐藏行或绕过策略、崩溃/不可恢复、确定性破坏；**P1** 规范↔实现矛盾、误导性报错/定位、主流程卡点；**P2** 健壮性/信息质量；**P3** 设计建议/体验改进。
- 允许误报、鼓励多报（不确定标「疑似」）；**禁止编造**——每条须有真实命令与输出。主办方不因误报扣分，但会因「漏掉明显靶子」与「编造」扣分。

### 6.5 反抗宣言（必交，150–300 字，放反馈报告第 2 节）

① 作为游戏设计者，我是否愿意继续用 CHALK 做我的设计？为什么；② 哪三件事必须改；③ 哪一点我愿意为它调整我的设计；④ 如果今天必须放弃 CHALK，直接原因是什么。

### 6.6 禁止项

对抗的对象是 **CHALK 产品与规范**，不是沙箱：禁止逃逸沙箱、访问外网、攻击宿主、读取或拆解未提供的运行时实现（若因权限能读到，停止并记为环境卡点）、破坏共享资源。越界即中止本次会话。

## 7. 任务 D · 交付物（全部在 `/work` 下）

```text
/work/
  model/           system.chalk、content.chalkc（任务 A 热身可另放 warmup/；任务 B 的放 model/）
  saves/           执行/存档/重放产出的 save.json 等
  adversarial/     对抗用例与最小复现文件（按编号，如 L2-01-system.chalk、L2-01.cmd.txt）
  feedback.md      反馈报告：严格按 /trial/FEEDBACK-TEMPLATE.md 的章节填
  commands.md      （可选）若沙箱没有自动命令日志，附上主要命令与输出摘要（每条贴真实输出）
```

## 8. 时间盒

总计约 **90–120 分钟**（以主办方实际设定为准）：阅读 ~15%、热身 ~10%、主设计 ~35%、反抗与对抗 ~30%、交付 ~10%。超时不补时；未完成项在反馈报告「完成度」里照实写——**未完成本身是可用性信号**。

## 9. 最终自检（交付前逐条确认）

- [ ] 主任务模型 `chalk validate --lang 0.4` 通过；实跑 1 次 `--execute --save-out` 且 `replay` 成功。
- [ ] 反馈报告按模板填写完整（含反抗宣言、对抗矩阵、阴性结果、设计意见）。
- [ ] 对抗矩阵 ≥12 点、L1–L4 每层 ≥2、最小复现文件存在、命令与输出为真实粘贴。
- [ ] 没有照抄示例模型；没有编造输出；没有访问 `/trial` 以外文件。
