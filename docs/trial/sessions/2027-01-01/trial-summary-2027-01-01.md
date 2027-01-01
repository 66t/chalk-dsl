# CHALK 0.4 试用汇总（第 3 场 · 2027-01-01 · 题目 2 方格战棋）

> 主办方内部材料，**不投递给受试者**。按 [PLAN.md](../../PLAN.md) §6/§7 回收复核后写就：会话 S-03（题目 2 · 方格战棋「方阵争锋」）的反馈、复核结论与归口。前两场汇总见 [../2026-12-31/trial-summary-2026-12-31.md](../2026-12-31/trial-summary-2026-12-31.md)。
> 原始产出：[S-03/](S-03/)（`feedback.md`、`commands.md`、`model/`、`saves/`、`adversarial/`、`harness/`）。

## 0. 一页结论

- **第 3 场跑通**：原创模型「方阵争锋」（3 静态表 + 2 存档表、8 条规则 / 5 关系、2 视图、3 约束、6 操作/命令、1 目标宏）**首轮 `validate` 通过**；执行链 43 步全部 `committed`（`revision` 0→43，`saves/s43.json` `checksum: fnv1a:afa4974e`）；`replay` `steps=43`，`verified` 五项全 `true`；重放结果三视角逐字段一致。
- **对抗 42 个攻击点（L1 6 · L2 11 · L3 7 · L4 18），未发现越权读行或 P0/P1 新缺陷**：7 个受约束出口缺 `--viewer` 全 `E_ARG_MISSING`；`COUNT/JOIN/WHERE/子查询/视图/规则/`prove`/`filter`/`limit` 只基于可见行；`H1∧H2` 交集正确；策略文件越界/坏 JSON/表名列名拼错/空 tables 全部 fail-closed 且不回显内容；版本门控 0.1/0.2/0.3 全部 `E_PARSE_EXPECTED` 带 0.4 提示。
- **新确认的问题均属文档/口径/体验**：1 个 P2（`docs/trial/AGENT-BRIEF.md` 仍写「默认语言版本是 0.1」）＋ 5 个 P3（`save verify` 坏档 `ok:true`/exit 0、未知函数报错不点名、`--viewer '{"a":1}'` 口径张力、缺失 `--save-in` 用 `E_ARG_MISSING`、派生事实随视角变化的可见性反直觉）。
- **试点判据达成**：会话数达 **3 场**（≥3 门槛满足）；三场共确认缺陷/文档缺口远超 3 项且均有归口；三场均为原创非示例模型并完成 `validate→execute→save→replay`。
- **独立性声明**：S-03 由内部智能体在独立工作目录、仅用公开 CLI 与仓库公开文档执行，**不是隔离沙箱**；功能/安全探针结论按本场实测采信，「首次使用的真实卡点」等体验层结论应结合 S-01/S-02 的沙箱数据。

## 1. 场次概况

| 项 | S-03 |
|---|---|
| 题目 | 题目 2 · 方格战棋（5×5 棋盘「方阵争锋」，两阵营、三兵种、迷雾 + 暴露机制） |
| 执行方式 | 内部工作目录 `chalk-trial-s03`（非隔离沙箱；公开 CLI + 公开文档） |
| 耗时 | 约 95 分钟（自估） |
| 热身首次通过 | 第 2 轮（首轮 `E_SEM_NO_KEY`：`Crate` 缺主键） |
| 主设计首次通过 | **第 1 轮**（`validate --lang 0.4` 直接 `ok:true`） |
| 规模 | static 3（Board/Camp/Arm）/ save 2（Game/Unit）；rules 6 名 8 条（`Step` 的 `OR` 脱糖 4 条）/ ruleRelations 5；views 2（Winner/Standing）；constraints 3；operations 6；commands 6；macro 1（`InBounds`） |
| 0.4 特性 | `VISIBLE WHEN` + `VIEWER`、规则体 `OR`、目标宏 `MACRO`、受限批量写 E1（`purge`） |
| 实跑链 | `s00`→`s43`，43 步全 `committed`，`revision` 0→43；最终 `saves/s43.json`（`fnv1a:afa4974e`），`replay` 43 步 `verified` 全 true |
| 业务规则拦截（真实） | `s27 move(2,3,4)` → exit 2 `unavailable`（目标格被青兵占位 `NOT Occupied` 不满足）；改道先两击清除再平移 |
| 约束拦截（真实） | 同方第二主帅 `deploy(7,1,1,2,2)` → `E_INVARIANT 约束违反: OneKingPerSide` |
| 攻击点 | 42（L1 6 / L2 11 / L3 7 / L4 18）；其中报错/拒绝 23 个；越权读到隐藏行 0 个 |
| 自评完成度 | 阅读 90 · 热身 100 · 主设计 100 · 对抗 90 · 交付 95 |

## 2. 本场问题清单与归口（去重后）

### P2（文档缺陷）

| 编号 | 问题 | 复现 | 归口与建议 |
|---|---|---|---|
| S3-D1 | `docs/trial/AGENT-BRIEF.md` §2 第 3 条「默认语言版本是 0.1」、§3 速查「`--lang`（默认 0.1）」已过时（2027-01-01 起默认 0.4） | 不带 `--lang` 的 `validate` 得 `languageVersion:"0.4"` | 试用材料（下一版任务书同步；`docs/trial/` 属证据区，本轮不改历史文件，只登记） |

### P3（口径 / 体验 / 信息质量）

| 编号 | 问题 | 复现 | 归口与建议 |
|---|---|---|---|
| S3-D2 | `save verify` 坏档返回 `ok:true` + `valid:false`、退出码 0（S-02 已报 P3-3，本场再次确认） | `adversarial/tampered-s14.json`：`save verify --viewer 1`退出 0 | 文档：`--help`/发布说明显著标注看 `data.valid`（或改退出码，但属行为变更需决策） |
| S3-D3 | 未知函数报错不点名：`ABS(nx - x)` → `E_PARSE_EXPECTED 期望 ')'，实际 '-'` | `adversarial/L1-04-abs.chalk` | 实现（诊断）：函数白名单 +「未知函数 ABS」 |
| S3-D4 | `--viewer '{"a":1}'` 被当作字面字符串接受（0 行），与 L4-CHECKLIST A4「JSON 对象应 `E_ARG_TYPE`」期望不一致；实现符合已文档化的回退规则 | `--viewer '{"a":1}'` exit 0、0 行 | 试用材料 + CLI 帮助：统一措辞（清单 A4 改口径，或帮助写明「非标量 JSON 一律按字面字符串」） |
| S3-D5 | 不存在的 `--save-in` 报 `E_ARG_MISSING 文件不存在: saves/s27.json`，与「缺少必填参数」共用错误码 | 空档续跑 | 实现/错误码说明：文件缺失用更贴切的码或消息类别 |
| S3-D6 | 派生事实随视角：`Winner` 对 `--viewer 1`（斩首方）为空、`--viewer 2`（被斩方）为 `[[1]]`、`*` 为 `[[1]]` | `saves/s43.json` | 规范/发布说明：S-09-04 补一句「派生关系同样受裁剪；业务判定请用裁判视角或让依据字段可见」 |

### 设计意见（不计缺陷，留作下一版需求证据）

- 条件效果缺位（`EFFECTS` 不能写 `IF`/条件 `del|set`）：击杀只能留 `hp = 0` 行再开 `purge` 命令。
- 规则/约束内聚合缺位（`MAX/COUNT` → `E_SEM_AGG_POSITION`）：`NOT Alive(loser)` 分层否定可用（本场验证），但「兵力对比/劣势判定」仍表达不了。
- `RANDOM` 只能在 `OPERATION.WHERE`：随机先手需额外操作包装。
- 无 `ABS` 等范围函数：相邻只能四向 `OR` 展开（每方向一条目标组）。
- 系统模式出口回显隐藏行：`explain`/`dry-run` 的 `bindings` 与写命令响应的 `diff` 会把隐藏行的整行值返回给带 `--viewer` 的调用方（规范 S-09-04.2 已声明写路径系统模式；建议发布说明把「写响应 diff 含隐藏行」也点名）。

### 阴性结果（复核确认无问题）

- L4 读路径：7 出口缺视角 7/7 `E_ARG_MISSING`；`COUNT(*)=3`(v1)/`6`(`*`)；`JOIN`、`WHERE`、`IN (子查询)`、`filter`、`order-by`、`limit`、`prove`（隐藏元组 `proven:false, nodes:0`）、`describe`（仅 `visibleWhen` 文本、无行数）全部只基于可见行。
- L4 策略：策略表名/列名拼错、指向视图、空 `tables`、坏 JSON → `E_ARG_TYPE`；越界路径 → `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显内容；`--viewer 2` + 策略 `Unit.side` 交集正确（3 行）。
- L4 存档：篡改存档在 `verify/inspect/load/query --save-in` 均 `E_SAVE_CHECKSUM`（先于读取），非裁判诊断脱敏且保留 `code`；`load` 摘要计数按视角（3 vs 6）；三视角 `replay` 输出一致。
- L2 语法/版本边界：10 余条最小复现全部按规范报错（`E_TEMPLATE_ARG`、`E_PARSE_EXPECTED`「OR 之前/之后需要目标」、`E_PARSE_UNEXPECTED`、`E_TEMPLATE_ARITY`、`E_SEM_DUPLICATE`、`E_SEM_SUBQUERY`、`E_RANDOM_POSITION`、`E_TYPE_MISMATCH`、`E_TEMPLATE_LIMIT`(201)、0.1/0.2/0.3 版本门控）。
- L2 批量写：多解全 `del` 一次提交一条 diff（`removed:[[1,0],[2,0]]`，rev 0→1）；多解含 `set` 仍 `E_AMBIGUOUS_BINDING`。
- L3 健壮性：未知旗标给建议、缺值旗标 `E_ARG_MISSING`、`--filter` 坏形状点名缺字段、退出码 0/1/2 与文档一致、`--json` 始终可解析。

## 3. 三场合计对照

| 项 | S-01（竞拍回合） | S-02（轮抽组牌） | S-03（方格战棋） |
|---|---|---|---|
| 环境 | 隔离沙箱 | 隔离沙箱 | 内部工作目录（非隔离） |
| 主设计首过轮次 | 第 2 轮 | 第 1 轮 | **第 1 轮** |
| 0.4 特性 | `VISIBLE WHEN`、`OR`、`MACRO`、批量写 `del` | `VISIBLE WHEN`、`OR`、`MACRO`、字段块、限定名、`lib/stage` | `VISIBLE WHEN`、`OR`、`MACRO`、批量写 `del` |
| 攻击点 | 35 | 45 | 42 |
| 确认 P0/P1 | P1 ×2（策略越界、未知表 fail-open）→ 2027-01-01 已修 | 同前（独立复现） | **0**（修复后复核通过） |
| 新增文档/口径项 | 2 P1 + 6 P2 + 7 P3 | — | 1 P2 + 5 P3（S3-D2 为 S-02 P3-3 再确认，其余为新登记） |
| 越权读到隐藏行 | 0 | 0 | 0 |

## 4. 对照试点成功判据（PLAN §6）

| 判据（建议阈值） | 实际 | 结论 |
|---|---|---|
| ≥3 个独立会话（不同题目/会话） | **3 场**：S-01 竞拍回合、S-02 轮抽组牌、S-03 方格战棋 | **达成**（S-03 为内部执行，独立性弱于前两场，已在 §0 声明） |
| ≥1 场在时间盒内完成非示例原创模型全流程（validate→execute→save→replay） | 3/3 场均完成 | **达成** |
| 全部会话合计确认 ≥3 个新缺陷或文档缺口（去重去已知） | S-01/S-02 确认 P1 ×2 + P2 ×6 + P3 ×7（已归口并在 2027-01-01 整改）；S-03 新增 1 P2 + 4 P3（另 1 P3 为再确认） | **达成** |
| ≥1 个 P1+ 有最小复现 | S-01/S-02 各一（已修，修复后 S-03 复核通过） | **达成** |
| 所有确认缺陷有归口 | 见 §2 表 | **达成** |

**结论**：`NEXT-STEPS.md` 阶段 3 / S3-3「第 3 场试用（题目 2 · 方格战棋）」**已完成**；残余仅 S3-1（BL-40 外部评审签字，需人工）与 S3-5（对外发布材料定稿）。

## 5. 归口与下一步

| 归口 | 条目 | 建议动作 |
|---|---|---|
| 试用材料 | S3-D1 任务书默认口径、S3-D4 清单 A4 口径 | 下一版任务书/L4 清单同步（`docs/trial/` 为证据区，历史文件不改，只新增时点记录；本轮已在 §2 登记） |
| 文档 | S3-D2 `verify` 结论看 `data.valid`、S3-D6 派生事实受视角裁剪（S-09-04 补一句） | 与 S3-5 发布材料定稿一并处理 |
| 实现（诊断，可选） | S3-D3 未知函数报错、S3-D5 缺失存档文件的错误码 | 下一版小修；不新增错误码/关键字/Host 方法 |
| 设计证据 | 条件效果、规则内聚合、`RANDOM` 位置、无范围函数、系统模式出口回显 | 留档为下一版需求排序的受试者证据；不当作缺陷 |

## 6. 归档清单

```text
docs/trial/sessions/2027-01-01/
  trial-summary-2027-01-01.md      本报告
  S-03/
    feedback.md                    反馈报告（模板 §1–§11，42 个攻击点矩阵）
    commands.md                    真实命令与输出摘要
    model/                         system.chalk、content.chalkc、warmup/
    saves/                         s00…s43.json、sNN.<cmd>.json、replay-*.json
    adversarial/                   30 余个最小复现 .chalk/.chalkc、policy-*.json、tampered-s14.json、probes/*.json
    harness/                       drive.js / drive2.js / probe.js / cases-b1.js / cases-b2.js（只调公开 CLI）
```

- 未改动 `src/`、`tests*/`、发布物料与 `dist/`；未改写任何 2026-12-31 历史归档；本次只做第 3 场执行、复核与归档。
