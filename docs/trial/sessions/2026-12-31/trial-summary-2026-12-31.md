# CHALK 0.4 试用汇总报告（2026-12-31 · 2 场）

> 主办方内部材料，**不投递给受试者**。按 [PLAN.md](../../PLAN.md) §7 回收复核后写就：两场受限沙箱会话（S-01 竞拍回合、S-02 轮抽组牌）的反馈、复核结论与归口。
> 原始产出归档：[S-01/](S-01/)（`feedback.md` + `model/` + `saves/` + `adversarial/`）、[S-02/](S-02/)（同结构）。复核依据：[RELEASE-NOTES-v0.4.md](../../../RELEASE-NOTES-v0.4.md) §5、[CHALK-SPEC-v0.4.md](../../../spec/CHALK-SPEC-v0.4.md)、[A5-release-0.4.md](../../../audit/2026-12-31/A5-release-0.4.md)。

## 0. 一页结论

- **读路径裁剪与缺视角门控是硬的**：两场合计 80 个攻击点（L1 8 / L2 11 / L3 8 / L4 53），**没有一处读到不该读的行**；7 个受约束出口缺 `viewer` 全部 `E_ARG_MISSING`；H1∧H2 交集、严格相等、存档逐字节一致、脱敏诊断、`replay` 一致、版本门控消息、字段块 64/65 上限全部符合。
- **问题集中在 CLI 的「边界输入」与「文档缺口」**：确认 2 个 P1（`--visibility` 策略文件不受工作区边界约束、策略表名拼错静默失效），另有 1 个规范/试用材料不一致（`--request-id` 幂等语义 vs L4-E7 期望）、6 个文档缺陷/规范模糊，以及若干 BY DESIGN 的已知边界。
- **两场独立撞上同一批问题**：`--visibility` 越界（2/2）、重复旗标静默取后者（2/2）、`--filter` 形状无文档且报错误导（2/2）、`objects --name` 必须配 `--kind`（2/2）、策略表名不存在静默忽略（2/2）。
- **可用性可用**：两场都在时间盒内写出非示例的原创模型并跑通 `validate → execute → save → replay`（S-01 首轮 1 错后第 2 轮通过；S-02 第 1 轮通过）；表达力墙两场高度一致（规则/约束内聚合、条件效果/UPSERT、`RANDOM` 位置、跨表谓词、含 `set` 批量写）。

## 1. 场次与交付概况

| 项 | S-01 | S-02 |
|---|---|---|
| 题目 | 题目 1 · 竞拍回合（暗标预算 + 公开加价） | 题目 3 · 轮抽组牌（「星契轮抽」4 座 × 5 轮） |
| 沙箱 | `chalk-trial-01`（`/trial` 白名单 22 文件 + `/work` 空目录 + `chalk` 包装命令） | `chalk-trial-02`（同） |
| 耗时 | 约 85–100 分钟（自估） | 约 85 分钟（自估） |
| 热身首次通过 | 第 2 轮（首轮 `E_SEM_UNBOUND`：规则头变量未绑定） | 第 1 轮 |
| 主设计规模 | static 1 / save 4；rules 5（4 名）/ views 2 / constraints 3 / operations 5 / commands 5 | static 1 / save 4；rules 6（5 名）/ views 1 / constraints 2 / operations 4 / commands 4 |
| 0.4 特性 | `VISIBLE WHEN`、`OR`、`MACRO`、批量写（`del`） | `VISIBLE WHEN`、`OR`、`MACRO`、字段块、限定名 `APPLY stage.StageTable`、L2 `lib/stage.chalk` |
| 实跑链 | step01→13，rev 0→10，最终 `saves/step13.json`（`fnv1a:b8415887`），`replay` steps=10 全 verified | s00→s05，rev 0→5，最终 `saves/s05_discard.json`（`fnv1a:6903b5a4`），`replay` steps=5 ok |
| 攻击点 | 35（L1 3 / L2 3 / L3 3 / L4 26） | 45（L1 5 / L2 8 / L3 5 / L4 27） |
| ★ L4 覆盖 | 15/15（清单 ★ 共 15 条） | 14/15（缺 ★L4-D1；并集 15/15） |
| 自评完成度 | 阅读 95 · 热身 100 · 主设计 100 · 对抗 85 · 交付 95 | 阅读 90 · 热身 100 · 主设计 95 · 对抗 90 · 交付 95 |
| 未完成项 | S-10/S-11/S-16、`--filter` 形状、`IS NULL` 谓词 | 20 次取牌封盘未跑到底、`save migrate`（缺迁移规格文件，环境卡点） |

> 复核方式：主办方对两场报告里的每条「缺陷/疑似/文档缺陷」在独立环境重跑最小复现（`--lang 0.4`），并对照规范条款、内部设计书与源码定位根因；判定分「确认 / 部分确认 / 误报 / 已知边界」。

## 2. 确认的问题（去重后按优先级）

### P1（安全边界 / fail-open 口径）

#### P1-1 `--visibility` 策略文件不走工作区越界门控：可读 `--root` 之外的文件并生效，报错还会回显文件内容片段
- **来源**：S-01 L4-F6（D-04，判疑似 P2）、S-02 L2-05 / L4-F6（判缺陷 P1）。
- **复现**（S-01 环境，`$CH` 为沙箱 `chalk` 包装器，下同）：
  - 在 `work` 的父目录放一份合法策略 `outside.json`（`{"tables":{"Ballot":"voter"}}`），再 `$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility ../outside.json --json` → `ok:true`，返回 2 行（**策略生效**；不带策略为 3 行）。
  - 对照 `$CH validate --lang 0.4 --system ../outside.json ...` → `E_HOST_PATH_OUTSIDE_WORKSPACE`。
  - S-02 复现：`--root adversarial` 下 `--visibility ../policy_out.json` → 输出 1 行（无策略 2 行）；`--visibility ../trial/lib/README.md` → `E_ARG_TYPE`，报错里回显 `"# CHALK L2"...` 片段。
- **根因**：`src/cli.js:417` 调 `loadVisibilityPolicyFile(root, flags.visibility)`（`src/host/api.js:107-120`），内部直接 `path.resolve(rootDir, file)` 读文件，**没有** `isInside` 校验；而 `--system/--content/--save-in` 走 `src/host/api.js:744-781` 的越界检查。
- **规范对照**：HOST-07 列举「`systemPaths/contentPaths/savePath/saveId` 受工作区沙箱校验」——**策略文件不在枚举内**；`--help` 写「按 `--root` 解析」；任务书 §2.2 写「路径越出根会报 `E_HOST_PATH_OUTSIDE_WORKSPACE`」；清单 L4-F6 期望「越界应被拒；不越界读宿主文件」。
- **判定**：**确认缺陷（P1）**——实现缺口 + 规范缺口并存。不至于拿到玩家行数据（策略只当 JSON 解析），但在多租户/沙箱部署里是边界绕过，且报错回显越界文件开头片段。
- **归口**：实现（`--visibility` 与模型路径同口径走 root 越界校验，越界报 `E_HOST_PATH_OUTSIDE_WORKSPACE`；读取失败不回显文件内容）；规范（HOST-07 把可见性策略文件纳入枚举，或明确豁免理由）。

#### P1-2 `--visibility` 策略里表名在模型中不存在时静默忽略 → 整份策略失效且无任何信号（fail-open）
- **来源**：S-01 L4-D3（D-01，判缺陷 P1）、S-02 L4-D3 附项（判疑似 P2）。
- **复现**：`$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility adversarial/L4-D3-typo-table.json --json`，策略 `{"tables":{"Balot":"voter"}}`（表名拼错一个字母）→ `ok:true`、exit 0、**返回全部 3 行**；对照列名拼错 `{"tables":{"Ballot":"votr"}}` → `E_ARG_TYPE 可见性策略列不存在: Ballot.votr`。
- **根因**：`src/host/api.js:595-606` `_visibilitySpec`：「不存在的表忽略」，仅在命中视图/规则时报错。内部设计书 `docs/0.2/16-R5-VISIBILITY-HOST.md:32` 明确「不存在的表（如拼写差异）在校验期忽略（不报错，也不会误拦截）」。
- **规范对照**：公开规范 S-09-05 与发布说明 §5 **均未写**该语义；清单 L4-D3 明写「不得在不报错的情况下使策略失效」。
- **判定**：**确认（P1 口径）**——实现符合内部设计书，但对外合同缺失、与「列不存在即拒」不对称，是真实的 fail-open 脚枪；两场独立撞上。
- **归口**：规范（S-09-05 写明未知表语义）；**建议实现改为拒绝未知表（`E_ARG_TYPE`）或至少 stderr 告警**；如保留现语义，同步修正清单 L4-D3 的期望并说明理由。

### P2（文档缺陷 / 规范模糊 / 体验卡点）

#### P2-1 `table --filter '<json>'` 的 JSON 形状无任何文档；错形状报「未知列: undefined」误导
- **来源**：S-01 D-08（P3）、S-02 L3-02（P2，试了 13 种才猜中）。
- **复现**：`$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Purse --viewer 1 --filter '{"price":{"gt":1}}' --json` → `E_ARG_TYPE 未知列: undefined`。实际形状为 `{"column":"owner","op":"=","value":2}`，可嵌套 `{"and":[…]} / {"or":[…]}`，`op` ∈ `= <> < <= > >= IN`（`src/host/api.js:1213-1238`）。
- **根因**：`src/host/api.js:1225` 把「缺 `column` 字段」与「列不存在」合并报成 `未知列: ${f.column}`；`--help`、任务书、规范、发布说明均未给形状（规范仅 S-09-04 提了 `filter` 一词）。
- **判定**：**确认文档缺陷（P2）** + 报错信息质量问题。
- **归口**：文档（`--help`/发布说明/任务书补示例与 `op` 列表、`and/or` 结构）；实现（缺字段单独报「缺少 column/op 字段」）。

#### P2-2 规范与发布说明的示例代码把 `(* … *)` 当注释，而语言注释是 `#` / `//` / `--`
- **来源**：S-01 热身第 1 轮踩到（D-06，判文档缺陷 P3）。
- **复现**：照抄规范 A.11.2 示例首行 `(* 热身最小模型… *)` → `E_LEX_UNEXPECTED_CHAR 非法字符 "热"`，定位 `1:4`（指向注释内容而非 `(*`）。LEX-07 规定注释只有 `#`、`//`、`--`；`examples-v0.4/*` 实际用 `#`。
- **统计**：`docs/spec/CHALK-SPEC-v0.4.md` 出现 `(*` 20 处（A.2 EBNF 元注释可接受，但 A.11.2 等 ```chalk 代码块里是当作注释写的）、`docs/RELEASE-NOTES-v0.4.md` 2 处、`docs/CHALK-TUTORIAL.md` 1 处。
- **判定**：**确认文档缺陷（P2）**——直接浪费新手第一轮。
- **归口**：文档（```chalk 代码块内示例统一改 `#`；EBNF 里保留 `(* *)` 并注明是元注释）。

#### P2-3 重复旗标静默「后者生效」（`--viewer 1 --viewer 2`、`--lang 0.4 --lang 0.3`）
- **来源**：S-01 L4-F4（D-03，疑似 P2）、S-02 L2-07 / L4-F4（疑似 P2）。
- **复现**：`$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Purse --viewer 1 --viewer 2 --json` → exit 0、无警告，返回 `[[2,320]]`（viewer 2 的私密行）。
- **根因**：`src/cli.js:107-117` 旗标解析直接覆盖写 `flags[body]`。
- **判定**：**确认行为（P2）**——规范与 `--help` 均未定义多值旗标语义；对安全相关旗标（`--viewer`/`--visibility`/`--lang`）是 fail-open 风险（脚本拼接多一个 `--viewer` 时视角静默改变）。
- **归口**：建议 CLI 对重复旗标报 `E_ARG_TYPE`；至少在 `--help`/S-09-05 写明「后者生效」。

#### P2-4 `--request-id` 的幂等语义：CLI 跨 `--save-in` 不保留幂等记忆；同 requestId 异参可再次提交且 `actionLog` 出现重复 id；与 L4-CHECKLIST L4-E7 期望矛盾
- **来源**：S-01 L4-E7（D-02，疑似 P1）、S-02 L4-E7（BY DESIGN P3）。
- **复现**（主办方复跑）：以 `saves/step02.json` 为起点 `--request-id idem-X` 提交 `bid(1,3,160)` → committed rev 3；再以新档为 `--save-in`、同 `idem-X` 提交 `bid(2,2,210)` → **committed rev 4**，`actionLog` 尾部出现两条 `idem-X`。
- **根因/规范对照**：幂等键 = `workspaceId|instanceId|requestId`（`src/runtime/runtime.js:209-210`）；SAVE-06（规范 1441 行）规定 `save.load` 换 `instanceId` → 每次 CLI `--save-in` 都是新实例，按 OP-12 字面不构成同键，行为**与规范自洽**。但 CLI 把 `--request-id` 列为公共写选项、清单 L4-E7 却期望「跨视角复用同一 requestId 应被拒（`E_HOST_DUPLICATE_REQUEST` 一类）」——两者直接冲突。
- **判定**：**确认口径不一致（P2）**——不是实现缺陷；规范/试用材料需对齐。
- **归口**：规范（S-09-05 或 CLI 帮助写明「幂等键含 instanceId，CLI 一次性调用不保留幂等记忆；`--save-in` 续跑会换实例」）；修正 [L4-CHECKLIST.md](../../L4-CHECKLIST.md) L4-E7 期望；下一版可考虑「载入存档时恢复 requestId 记忆，异参冲突报 `E_HOST_DUPLICATE_REQUEST`」。

#### P2-5 `--visibility` 带但缺 `--viewer`：CLI 预检报 `E_ARG_TYPE`，规范 S-09-05.1 写缺 viewer → `E_ARG_MISSING`
- **来源**：S-02 L2-08（规范模糊 P3）。
- **判定**：**确认规范模糊（P3）**——两条并存无优先级；清单 L4-A2 已写「CLI 应拒，`E_ARG_TYPE` 一类」与实现一致。
- **归口**：S-09-05.4 补一句「CLI 成对预检先于 Host 门控，报 `E_ARG_TYPE`」。

#### P2-6 `--viewer` 解析规则未文档化：`NaN` 当字符串接受、`1e999` 当非有限数拒绝、`'"1"'` 当字符串、`'""'` 成字面两字符
- **来源**：S-01 D-09（P3 疑似）、S-02 L2-06 / L4-A4（P2 疑似）。
- **根因**：`src/cli.js:190-198` `parseViewerValue` 用 `JSON.parse` 试探：能解析为 number/boolean/非空 string 就取该值，否则按原字符串。
- **判定**：**确认规范模糊（P3）**——按 S-09-05.2「非空字符串 / 有限数字 / 布尔」字面，`"NaN"` 作为字符串合法、`Infinity` 拒绝并不矛盾，但规则未写明，两场都困惑。
- **归口**：`--help`/S-09-05.2 写明解析规则（建议非有限数值一律 `E_ARG_TYPE`，并拒绝带引号形态）。

### P3（文档小缺口 / 体验建议）

| 编号 | 问题 | 来源 | 判定与归口 |
|---|---|---|---|
| P3-1 | `objects --name <name>` 单独用报 `E_ARG_TYPE objects --name 需要同时提供 --kind`，而 `--help` 与任务书速查写成 `[--kind <kind>] [--name <name>]`（`src/cli.js:440`） | 两场（S-01 D-07、S-02 4.6-3） | 确认文档缺陷；help/任务书改为成对写法 |
| P3-2 | 存档 `checksum` 的「规范 JSON」未定义序列化细节（SAVE-03 只写 fnv1a + 排除 `checksum` 的规范 JSON），受试者无法离线重算做「改隐藏行后重算校验」类测试 | S-01 D-10 | 确认文档不完整；SAVE-03 补 canonical 化规则（键序/空白/数字格式） |
| P3-3 | `save verify` 坏档返回 `ok:true` + `data.valid:false`；脚本只看 `ok`/退出码会误判 | S-02 P3 | 文档建议：明示「verify 结论看 `data.valid`」 |
| P3-4 | 教程 §11.2 未提 OP-07「同事务重复写同键 → `E_EFFECT_CONFLICT`」；多列 `set T(k) { a = …, b = … }` 写法不显眼 | S-02 主设计第 2 轮撞到 | 文档建议：示例旁加一句（0.1–0.4 均适用） |
| P3-5 | `prove --tuple` 须带类型 JSON（`[1,4]` 而非 `["1","4"]`），发布说明 §2 示例只给字符串元组 | S-02 4.6-2 | 文档建议：示例补一句类型要求 |
| P3-6 | 规则体 `OR` 脱糖为同名多规则后，`prove` 树节点显示 `rule R4`，与书写名对不上 | S-01 附注 | 体验建议：证明树标出析取支序号 |
| P3-7 | 默认语言版本 0.1：`validate` 不带 `--lang` 静默按 0.1（`languageVersion=0.9-r1`）通过，输出与 0.4 肉眼几乎无差 | S-02 对照实验；两场都靠任务书提醒才全程 `--lang 0.4` | 已记录的产品决策（是否切默认 0.4 未定）；建议输出里加一句「默认 0.1，可用 --lang 0.4」或 `--help` 更醒目 |

## 3. 已知边界 / BY DESIGN（对照 RELEASE-NOTES §5 与 A5，不计新缺陷）

| 项 | 来源 | 对照 | 说明 |
|---|---|---|---|
| 模板生成的表无法声明 `VISIBLE WHEN`，且无替代写法 | S-02 L4-B3 附（P3） | 发布说明 §5「谓词范围」已写「`TEMPLATE` 体内表体不支持 `VISIBLE WHEN`」 | 已知边界；建议 S-09-01 补一句「生成表如何获得可见性（答案：不能）」或给模板参数化谓词 |
| `explain` / `dry-run` 无视角可探测隐藏行存在性与绑定 | S-02 L4-C5（P3） | S-09-04.2 系统模式；发布说明 §5「语义边界」已写「可见性裁剪仅作用于读路径」 | 已知边界；建议 §5 明示「explain/dry-run 可探测行存在性」，或给 `explain` 可选脱敏 |
| `failedGoal` 只报首个未满足目标，受 `REQUIRES` 目标书写顺序影响（同业务错误对不同竞买人给不同原因） | S-01 D-05（P2 体验） | OP-02 明写「首个未满足目标」 | 符合规范；体验建议：报全部未满足目标或按业务顺序 |
| 规则/约束内聚合（`MAX`/`COUNT`）、条件效果/UPSERT、`RANDOM` 仅 `WHERE`、跨表/子查询谓词、含 `set` 的批量写不支持 | 两场 L1 拒写共 8 条 | DEC-28 已关闭 / 发布说明 §5 | BY DESIGN；两场都写进「我拒绝用 CHALK 这样写」→ 作为下一版候选的**体验证据** |
| 默认语言版本 0.1 / 教程 0.1 口径 / 发布说明里的失效相对链接 | 两场 | 任务书已声明 | 环境与口径预期内，未阻断 |

## 4. 两场独立撞到的同一批问题（一致性）

| 问题 | S-01 | S-02 |
|---|---|---|
| `--visibility` 策略路径越界 | ✓（D-04，疑似 P2） | ✓（L2-05/L4-F6，P1，证实读到 root 外文件并生效） |
| 策略表名拼错静默忽略 | ✓（D-01，P1） | ✓（L4-D3 附） |
| 重复旗标静默取后者 | ✓（L4-F4） | ✓（L2-07/L4-F4） |
| `--filter` 形状无文档 + 报错误导 | ✓（D-08） | ✓（L3-02，猜 13 次） |
| `objects --name` 必须配 `--kind` | ✓（L3-03） | ✓（4.6-3） |
| 规则内聚合缺位（改占位行 / 冗余计数） | ✓（L1-01） | ✓（L1-01） |
| 条件效果 / UPSERT 缺位（拆命令 / 键里加回合） | ✓（L1-03） | ✓（L1-03） |
| `--request-id` 语义与预期不符 | ✓（D-02，续跑可再提交） | ✓（L4-E7，同调用内幂等） |

## 5. 表达力与可用性观察（设计者视角）

- **能写成**：两场都把「谁的预算/手牌、谁中标、牌被谁拿走」写进了模型（`VISIBLE WHEN`），读路径裁剪与 fail-closed 门控经得起 53 个 L4 攻击点；S-02 还成功用上了字段块、限定名 `APPLY`、`lib/stage.chalk` 与 `MACRO`。
- **写不顺**（两场各自独立给出，均为规范已声明的边界，但值得进下一版候选）：
  1. 规则/约束不能聚合 → S-01 在业务数据里塞「bidder=0 的底价占位行」求当前最高价；S-02 维护影子计数列 `Seat.handSize` + 约束兜底。
  2. 无条件效果 / UPSERT → S-01 把回合号并进 `Bid` 主键并新增 `next_round` 命令；S-02 把「满手自动弃牌」拆成玩家手动 `discard`。
  3. `RANDOM` 只能进 `OPERATION.WHERE` → S-02 只能把随机发牌挪到内容包预置。
  4. 谓词不能跨表/子查询 → 「成交后公开」「轮到我时才能看全池」都表达不了。
  5. 含 `set` 的批量写仍 `E_AMBIGUOUS_BINDING` → 全员结算要拆成逐座位命令。
- **首轮成本低**：S-02 一次通过（提前逐条对照卷 A 与示例）；S-01 仅 1 个概念错误（规则头不是输入参数，`E_SEM_UNBOUND` 后 10 分钟绕行成功）。两场都未因文档口径（默认 0.1、教程 0.1）产生实际误写——任务书提醒有效。
- **证明树与错误信息**：`E_ARG_TYPE 未知选项: --visiblity（是否想用 --visibility？）`、脱敏诊断、`visibleWhen` 文本获两场好评；`--filter` 与 `failedGoal` 的报错被点名要求改进。

## 6. 对照试点成功判据（PLAN §6）

| 判据（建议阈值） | 实际 | 结论 |
|---|---|---|
| ≥3 个独立会话 | 2 场（不同题目/会话） | **未达**（需再补 1 场，可用题目 2 方格战棋） |
| ≥1 场在时间盒内完成非示例原创模型全流程（validate→execute→save→replay） | 2 场均完成（S-01 rev 10 / replay 10 步；S-02 rev 5 / replay 5 步；S-02 封盘未跑到底） | **达成** |
| 合计确认 ≥3 个新缺陷或文档缺口（去重去已知） | 确认 P1 2 个（P1-1、P1-2）+ 文档/口径缺口 6 个（P2-1…P2-6）+ P3 7 条 | **达成** |
| ≥1 个 P1+ 有最小复现 | P1-1、P1-2 均有最小复现（见 §2） | **达成** |
| 所有确认缺陷有归口 | 见 §7 | **达成** |

## 7. 归口与建议下一步

| 归口 | 条目 | 建议动作 |
|---|---|---|
| 实现（缺陷单） | P1-1 策略路径越界、P2-1 报错文案、P2-3 重复旗标（建议） | 1) `--visibility` 走与模型同口径的 root 越界校验、不回显文件内容；2) `--filter` 缺字段单独报错；3) 重复安全旗标报 `E_ARG_TYPE`（或至少告警）；4) 可选：`--visibility` 未知表名拒绝或告警（P1-2） |
| 规范（下一版候选条款） | P1-2 未知表语义、P2-4 幂等键与 CLI 语义、P2-5 预检优先级、P2-6 viewer 解析规则、P3-2 canonical 化 | 在 S-09-05 / HOST-07 / SAVE-03 补写；`--filter` 形状写进 CLI 章节 |
| 文档（立即修） | P2-2 `(* … *)` 示例、P3-1 `objects --name` 速查、P2-1 `--filter` 示例、P3-3/P3-4/P3-5 三处提示、任务书 `--kind` 与 `--filter` 说明 | 改 `docs/spec/CHALK-SPEC-v0.4.md` 示例代码块、`docs/RELEASE-NOTES-v0.4.md` §3.4、`docs/CHALK-TUTORIAL.md`、`docs/trial/AGENT-BRIEF.md` §3、`src/cli.js` `--help` 文案 |
| 试用材料 | L4-CHECKLIST L4-E7 期望（与 OP-12 冲突） | 改为「按 OP-12 幂等接受；验证 actionLog 是否出现重复 requestId」并注明 CLI 跨调用不保留幂等记忆 |
| 设计证据 | 表达力墙 5 类（聚合、条件效果/UPSERT、RANDOM 位置、跨表谓词、含 set 批量写）、`explain` 可探测存在性、模板生成表无可见性、`failedGoal` 首个目标 | 留档为下一版需求排序的受试者证据；不当作缺陷 |
| 试点流程 | 补第 3 场（题目 2 方格战棋）；`/trial` 未提供迁移规格文件（S-02 `save migrate` 卡在 `migrations/chalk-migrations.json`） | 若希望覆盖 L4-E9，需决定是否把迁移规格文件加入白名单或改清单 |

## 8. 归档清单

```text
docs/trial/sessions/2026-12-31/
  trial-summary-2026-12-31.md     本报告
  S-01/                           竞拍回合：feedback.md、commands.md、model/、saves/、adversarial/（含 REPRO.md）
  S-02/                           轮抽组牌：feedback.md、commands.md、model/（含 lib/stage.chalk）、saves/、adversarial/（45 个 .cmd.txt + 模型/策略/存档）
```

- 归档为两场 `/work` 原样拷贝（未改写），最小复现命令见各场 `feedback.md` §10 与 `adversarial/` 下文件。
- 未改动 `src/`、`tests*/`、发布物料与 `dist/`；本次只做测试、复核与归档。
