# 取材摘要 · 阶段 3 总览与 S3-3 完成记录（2027-01-01）

> 来源资料（均为仓库内只读文本，本文件只摘录后续写稿需要的核心事实与数字，出处逐条标注）：
> 1. `docs/0.2/data/stage3/README.md`（2027-01-01，阶段 3 状态记录；下称【阶段记录】）
> 2. `docs/trial/sessions/2027-01-01/trial-summary-2027-01-01.md`（第 3 场试用汇总；下称【试用汇总】）
> 3. `NEXT-STEPS.md` 阶段 3 概述与总览（下称【NEXT】）
> 4. `docs/0.2/data/round2-fix/baseline.txt`（封存基线；下称【基线】）
> 5. `docs/0.2/data/mcp-legacy-init/README.md` 与 `docs/0.2/data/mcp-interop/README.md`（S3-2 / S3-4；下称【MCP 证据】）

写作模式：`organize`（材料驱动；无外部数据需求；不做联网调研，不引入资料外观点）。

---

## 1. 口径与基线（【阶段记录】首部、§4；【基线】）

- 项目：CHALK，面向游戏规则的声明式元编程语言；唯一解释器直解规则；统一 Host API 支撑 CLI / Workbench / MCP。
- 当前口径：**0.4（内部发布，对外发行准备中）**，非 1.0；`BL-40` 外部评审签字未执行，对外口径不得前移。
- 默认语言版本：0.4（2027-01-01 起）。
- 封存基线：提交 `b16a262b5dfc304086317678a3ea9d82a1913963`，标签 `baseline-round2-fix-2027-01-01`（`git status --porcelain` 为空；两包 `dirty:false`）。
- 红线：0 新错误码（104 行）/ 0 新保留字 / 0 新 Host 方法（21）/ 统一信封 13 字段不变；不得把 `docs/audit/**`、`docs/trial/**` 等历史证据改写为现行依据。

## 2. 阶段 3 五项任务总览（【阶段记录】§1；【NEXT】总览表）

| # | 任务 | 状态 | 关键点 |
|---|---|---|---|
| S3-1 | BL-40 外部评审签字 | **未开始**（需人工/外部评审人） | 审计与发布说明均标未签字；未签字前口径只能是「0.4（内部发布，对外发行准备中）」；落点 `docs/RELEASE-NOTES-v0.4.md` |
| S3-2 | 真实第三方 MCP 客户端 stdio 联调 | **已完成**（2027-01-01） | 官方 2026-07-28 客户端 SDK `@modelcontextprotocol/client@2.6.0`（v2，Apache-2.0），经 `StdioClientTransport` 与 `src/mcp/server.js` 真实子进程联调；现代 19 项 + S3-4 后 legacy 10 项 = **29/29**，`failed=0`，退出码 0；证据 `docs/0.2/data/mcp-interop/` |
| S3-3 | 第 3 场试用（题目 2 · 方格战棋「方阵争锋」） | **已完成**（2027-01-01） | 原创模型首轮 `validate` 通过；`s00→s43` 43 步全 `committed`（revision 0→43，`fnv1a:afa4974e`）；`replay` 43 步 `verified` 全 true；对抗 42 点零越权、零 P0/P1；试点「≥3 场」达成；证据 `docs/trial/sessions/2027-01-01/` |
| S3-4 | 旧客户端 `initialize` 适配层（opt-in） | **已完成**（2027-01-01） | ADR-0033；默认关闭时 2026-07-28 行为逐字段不变；`--legacy-init` / `CHALK_MCP_LEGACY_INIT=1` 时接受 legacy `initialize` 与 legacy 写审批；`t63` 10/10、0.4 套件 58/58、SDK 联调 29/29；证据 `docs/0.2/data/mcp-legacy-init/` |
| S3-5 | 对外发布材料定稿与验收 | **未开始** | 对外包已可产出（4 步冒烟）但未正式交付；需补安装/快速开始人工验收记录、发布说明终稿（口径引 S3-1）；落点 `docs/RELEASE-NOTES-v0.4.md`、`docs/CHALK-TUTORIAL.md`、`docs/0.2/data/` |

阶段状态：**进行中**；已完成 3 项（S3-2 / S3-3 / S3-4），未开始 2 项（S3-1 / S3-5）。阶段标题口径：`S3-2、S3-3、S3-4 已完成`（【NEXT】阶段 3 标题）。

## 3. S3-3 第 3 场试用（【阶段记录】§2；【试用汇总】§0–§6）

### 3.1 概况（【试用汇总】§1）

| 项 | 内容 |
|---|---|
| 题目 | 题目 2 · 方格战棋：5×5 棋盘「方阵争锋」，两阵营、三兵种（帅/兵/弓）、回合制，迷雾 + 暴露机制 |
| 执行方式 | 内部智能体在独立工作目录、仅用公开 CLI 与公开文档执行；**非隔离沙箱**，独立性弱于前两场（S-01、S-02） |
| 耗时 | 约 95 分钟（自估） |
| 热身首次通过 | 第 2 轮（首轮 `E_SEM_NO_KEY`：`Crate` 缺主键） |
| 主设计首次通过 | **第 1 轮**（`validate --lang 0.4` 直接 `ok:true`） |
| 模型规模 | 静态表 3（Board / Camp / Arm）+ 存档表 2（Game / Unit）；规则 6 名 8 条（`Step` 四向 `OR` 脱糖 4 条）/ 关系 5；视图 2（Winner / Standing）；约束 3；操作 6、命令 6；宏 1（`InBounds`） |
| 0.4 特性 | `VISIBLE WHEN` + `VIEWER`、规则体 `OR`、目标宏 `MACRO`、受限批量写 E1（`purge` 清场） |
| 执行链 | `s00→s43`，43 步全部 committed，revision 0→43；终档 `saves/s43.json` 校验和 `fnv1a:afa4974e` |
| 重放 | `replay` `steps=43`，`verified` 全 true（steps / tables / rng / revision / actionLog / factsPerStep）；三视角（1 / 2 / *）重放输出一致 |
| 业务规则拦截 | `s27 move(2,3,4)` 目标格被青兵占位 → exit 2 `unavailable`；据此改道先清占位再平移 |
| 约束拦截 | 同方第二主帅 `deploy` → `E_INVARIANT 约束违反: OneKingPerSide` |
| 自评完成度 | 阅读 90 · 热身 100 · 主设计 100 · 对抗 90 · 交付 95 |

### 3.2 对抗测试 42 点（【试用汇总】§2；【阶段记录】§2.2）

| 层 | 点数 | 结论要点 |
|---|---|---|
| L1 表达力尝试 | 6 | 分层否定可用；条件效果、规则内聚合、`RANDOM` 位置、范围函数等缺口记录为设计证据（不计缺陷） |
| L2 语法 / 版本 / 批量写 | 11 | 10 余条最小复现按规范报错；多解全 `del` 一次提交一条 diff；多解含 `set` 仍 `E_AMBIGUOUS_BINDING` |
| L3 健壮性 / 上限 | 7 | 未知旗标给建议、缺值旗标 `E_ARG_MISSING`、`--filter` 坏形状点名缺字段、退出码 0/1/2 与文档一致、`--json` 始终可解析；宏 201 目标 `E_TEMPLATE_LIMIT` |
| L4 可见性与安全 | 18 | 7 个受约束出口缺 `--viewer` 全 `E_ARG_MISSING`；COUNT/JOIN/WHERE/子查询/视图/规则/`prove`/`filter`/`limit` 只基于可见行；`H1∧H2` 交集正确；策略越界/坏 JSON/未知表名列名/空 `tables` 全 fail-closed 且不回显内容；**越权读到隐藏行 0** |

合计 42（其中报错/拒绝 23 个，越权读到隐藏行 0；【试用汇总】§1）。

### 3.3 新登记问题（【试用汇总】§2；【阶段记录】§2.3）

- P2 · S3-D1：`docs/trial/AGENT-BRIEF.md` 仍写默认 0.1、`--lang` 缺省 0.1（实测不带 `--lang` 得 `languageVersion:"0.4"`）；归口试用材料下一版同步；证据区只登记不改历史文件。
- P3 · S3-D2：`save verify` 坏档返回 `ok:true` + `valid:false`、退出码 0（S-02 P3-3 再确认）；文档：`--help`/发布说明标明显著看 `data.valid`。
- P3 · S3-D3：未知函数报错不点名（`ABS(...)` → `E_PARSE_EXPECTED 期望 ')'`）；实现（诊断，可选）：函数白名单提示。
- P3 · S3-D4：`--viewer '{"a":1}'` 被当作字面字符串接受（0 行），与 L4 清单 A4 期望不一致；实现符合已文档化回退规则；试用材料 + CLI 帮助统一措辞。
- P3 · S3-D5：不存在的 `--save-in` 报 `E_ARG_MISSING 文件不存在`，与缺必填参数共码；实现/错误码说明。
- P3 · S3-D6：派生事实随视角变化：`Winner` 对 `--viewer 1` 为空、对 `2` 与 `*` 为 `[[1]]`；规范/发布说明补一句「派生关系同样受裁剪」。

### 3.4 试点成功判据（【试用汇总】§4；PLAN §6）

| 判据 | 实际 | 结论 |
|---|---|---|
| ≥3 个独立会话 | 3 场：S-01 竞拍回合、S-02 轮抽组牌、S-03 方格战棋 | 达成（S-03 独立性较弱，已声明） |
| ≥1 场时间盒内完成非示例原创模型全流程 | 3/3 均完成 validate→execute→save→replay | 达成 |
| 全部会话合计确认 ≥3 个新缺陷或文档缺口 | S-01/S-02 确认 P1×2 + P2×6 + P3×7（已在 2027-01-01 整改）；S-03 新增 1 P2 + 4 P3（另 1 P3 再确认） | 达成 |
| ≥1 个 P1+ 有最小复现 | S-01/S-02 各一（已修，S-03 复核通过） | 达成 |
| 所有确认缺陷有归口 | 见【试用汇总】§2 | 达成 |

三场对照：攻击点 35 / 45 / 42；主设计首过轮次 第 2 轮 / 第 1 轮 / 第 1 轮；越权读到隐藏行 0 / 0 / 0；环境 隔离沙箱 / 隔离沙箱 / 内部工作目录（非隔离）。

### 3.5 归档清单（【试用汇总】§6；【阶段记录】§2.5）

```text
docs/trial/sessions/2027-01-01/
  trial-summary-2027-01-01.md   汇总报告
  S-03/
    feedback.md                 反馈报告（模板 §1–§11，42 点矩阵）
    commands.md                 真实命令与输出摘要
    model/                      system.chalk、content.chalkc、warmup/
    saves/                      s00…s43.json、replay-*.json
    adversarial/                最小复现 .chalk/.chalkc、policy-*.json、tampered-s14.json、probes/*.json
    harness/                    drive.js / drive2.js / probe.js / cases-b1.js / cases-b2.js
```

归档由提交 `cd03852` 引入；阶段记录由提交 `4b741e9` 引入。

## 4. 复跑命令与本时点结果（【阶段记录】§3）

```bash
node src/cli.js validate --lang 0.4 \
  --system docs/trial/sessions/2027-01-01/S-03/model/system.chalk \
  --content docs/trial/sessions/2027-01-01/S-03/model/content.chalkc --json
node src/cli.js replay --lang 0.4 \
  --system docs/trial/sessions/2027-01-01/S-03/model/system.chalk \
  --content docs/trial/sessions/2027-01-01/S-03/model/content.chalkc \
  --save docs/trial/sessions/2027-01-01/S-03/saves/s43.json --json
node tests-v0.4/run.js
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
```

实测：`validate` `ok:true`、`languageVersion:"0.4"`；`replay` `steps=43`、`verified` 全 true；`tests-v0.4` **58/58**（11 套件：核心 29 + T-61 9 + T-62 5 + T-63 10 + T-64 5）；`check-doc-links` 0 断链；`scan-no-game-terms` `files=28 hits=0`。0.1 全量 20/20、0.2 78/78、0.3 26/26、R5 34/34、P2 6/6（【NEXT】全量门禁实测行，2027-01-01 整改时点）。

## 5. 风险、边界与未完成（【阶段记录】§4；【MCP 证据】）

- S3-1：BL-40 外部评审签字需人工 / 外部评审人执行，项目侧不可代办；未签字前对外口径只能写「0.4（内部发布，对外发行准备中）」。
- S3-5：对外包（`scripts/package-release-04-external.js` 产物）已可产出并通过 4 步冒烟（validate-0.4-tictactoe / validate-0.4-tetris / execute-0.4-place / license-notice），但尚未在干净环境按 `MANIFEST.verify` 正式验收；发布说明终稿与桌面 AI 宿主应用人工会话验收未做。
- MCP 联调边界（【MCP 证据】）：联调用官方客户端库并模拟审批 accept/decline，**不是**桌面 AI 宿主应用实测（Claude Desktop / Cursor / VS Code 等）；桌面宿主会话人工验收归 S3-5；LIM-09 只读工具缺口不变；仓库保持零第三方依赖（SDK 装在仓库外）。
- S3-3 独立性：内部智能体执行，非隔离沙箱；体验层结论应结合 S-01/S-02 沙箱数据。
- 本轮未改 `src/`、`tests*/`、发布物料。

## 6. 可引用原句（【阶段记录】/【试用汇总】）

- 「阶段状态：进行中；已完成 3 项（S3-2 / S3-3 / S3-4），未开始 2 项（S3-1 / S3-5）。S3-1 与 S3-5 均卡在外部签字与外部验收，不改写阶段结论。」
- 「试点判据『≥3 场』达成；S-03 由内部智能体在独立工作目录、仅用公开 CLI 与公开文档执行，不是隔离沙箱。」
- 「对抗 42 个攻击点（L1 6 · L2 11 · L3 7 · L4 18），未发现越权读行或 P0/P1 新缺陷。」
- 「对外口径仍为『0.4（内部发布，对外发行准备中）』。」
