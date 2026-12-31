# NEXT-STEPS.md — 下一步计划（AI 工作清单）

> 口径基准：2027-01-01，基线 HEAD `1518e85`；现行状态 0.4 内部发布、默认语言 0.1。
> 依据：`docs/audit/2027-01-01/A6-charter-alignment.md`（意图吻合度大审查）与 `docs/trial/sessions/2026-12-31/trial-summary-2026-12-31.md`（2 场试用、80 个攻击点复核）。
> 执行顺序：**P0 → P1 → P2 → P3**。动手前按 `AGENTS.md` §2 确认文件所在层；冻结区与证据区不得原地改动。
> **已完成**：P0-1（策略文件路径越界）、P0-2（未知策略表名 fail-closed，证据见 `docs/0.2/data/r5/p01-p02-fix.*`）、P0-4（CI 补齐四套新版本套件与 0.4 打包 14 步冒烟，证据见 `docs/0.2/data/ci/p0-4-ci-run.txt` 与 `p0-4-ci-summary.json`）；**下一步从 P0-3 开始**。

## P0 · 先修硬缺口（直接决定能不能交给外部试用）

| # | 任务 | 为什么 | 验收判据 | 主要涉及 |
|---|---|---|---|---|
| **P0-1（已完成）** | 修 `--visibility` 策略文件路径越界 | 试用两场独立命中：`--visibility ../outside.json` 可读 `--root` 之外文件并使策略生效，报错还回显越界文件内容片段；`--system` 同路径报 `E_HOST_PATH_OUTSIDE_WORKSPACE` | 策略文件与模型路径同口径做 `isInside` 校验；越界返回 `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显文件内容；`tests-r5/` 增回归用例；`docs/0.2/data/r5/` 补证据 | `src/cli.js`、`src/host/api.js`、`tests-r5/`、`HOST-API-V1.md` |
| **P0-2（已完成）** | 修策略表名不存在时静默失效 | 策略 `{"tables":{"Balot":"voter"}}` 与真实表名不符仍返回全量、exit 0；列名拼错却报 `E_ARG_TYPE`。属 fail-open，公开规范未写，L4 清单 D3 要求拒绝 | 未知表名 fail-closed（报错、不返回全量），或至少给出告警并在公开规范写明；同步 L4 清单 D3 期望与 `tests-r5/` 用例 | `src/host/api.js`、`docs/spec/CHALK-SPEC-v0.4.md` 卷 A、`docs/trial/L4-CHECKLIST.md` |
| **P0-3** | **决策项**：默认语言版本是否从 0.1 切到 0.4 | 新用户不显式加 `--lang 0.4` 只能用到冻结的 0.1，与实际能力落差最大；属产品决策，需项目方拍板 | 决策写入 `docs/VERSIONING.md` 与 `docs/RELEASE-NOTES-v0.4.md`；若切换，补 0.1 显式回退路径与全套回归 | `src/core/lang.js`、`src/cli.js`、`docs/VERSIONING.md` |
| **P0-4（已完成）** | CI 补齐四套新版本套件与打包冒烟 | 原 `.github/workflows/ci.yml` 只跑 `run-all --with-verify` 20 项（0.1），不跑 0.2/0.3/0.4/R5 与打包脚本 | CI 跑 `tests-v0.2`、`tests-v0.3`、`tests-v0.4`、`tests-r5` 与 `package-release-04.js`；注释中的「15 套件」同步更新 | `.github/workflows/ci.yml`（并同步 `rider-plugin-ci.yml` 注释）；证据 `docs/0.2/data/ci/` |

## P1 · 兑现立项意图的证据链

| # | 任务 | 为什么 | 验收判据 | 主要涉及 |
|---|---|---|---|---|
| **P1-1** | **决策项**：公理 A「规则即数据」明确定论 | 旧主线（Rule 五元组 / 规则组合代数）2026-12-30 挂起后，0.2–0.4 没有替代的规则元模型，但 `CHARTER.md` 仍标该公理「有效」 | 二选一：修订公理 A 并登记冲突，或在 0.5 立项规则元模型；结论写入 `docs/CHARTER.md` 与 `docs/adr/` | `docs/CHARTER.md`、`docs/adr/`、`docs/CHALK-0.2-GOALS.md` |
| **P1-2** | 五类游戏两实现迁移到 0.4 并纳入回归 | `docs/0.2/05-FIVE-GAMES.md` 用 0.1 语法完成 11 探针（证据在 `docs/0.2/data/exp05/`），未随 0.2–0.4 迁移进 `examples*/` 与门禁 | 至少以 0.4 可复跑示例覆盖五类游戏的核心规则片段，接入 `tests-v0.4/`；零改解释器 | `examples-v0.4/`、`tests-v0.4/`、`docs/0.2/data/exp05/`（只读） |
| **P1-3** | MCP 第三方 AI 客户端联调或口径降级 | A18 部分通过（LIM-09 / BL-35）；试用走的是 CLI 包装器，未覆盖 MCP 真实客户端 | 完成一次真实第三方客户端 stdio 联调并留日志，或把 A18/LIM-09 明确降级为「未验证」并停止对外宣称四端一致 18/18 | `docs/MCP-INTEGRATION.md`、`docs/ACCEPTANCE.md`、`docs/RELEASE-NOTES-v0.4.md` |
| **P1-4** | 补第 3 场试用（题目 2 · 方格战棋） | 试点判据建议 ≥3 场独立会话，目前 2/3 | 按 `docs/trial/PLAN.md` 跑一场并归档到 `docs/trial/sessions/`；对照 P0 修复后的版本复验 | `docs/trial/` |

## P2 · 修试用确认的 6 项文档 / CLI 问题

| # | 问题 | 验收判据 | 主要涉及 |
|---|---|---|---|
| **P2-1** | `table --filter '<json>'` 形状无文档，错形状报「未知列: undefined」 | `--help` / 规范 / 发布说明写清 `{"column":"owner","op":"=","value":2}`；缺字段报明确参数错误而非「未知列: undefined」 | `src/cli.js`、`src/host/api.js`、`docs/spec/CHALK-SPEC-v0.4.md` 卷 A、`docs/RELEASE-NOTES-v0.4.md` |
| **P2-2** | 规范 A.11.2 与发布说明 §3.4 示例用 `(* … *)` 注释，语言注释只有 `#`/`//`/`--` | 规范与发布说明示例改为合法注释（约 20 处），照抄示例可直接 validate 通过 | `docs/spec/CHALK-SPEC-v0.4.md` 卷 A、`docs/RELEASE-NOTES-v0.4.md` |
| **P2-3** | 重复旗标静默取后者（`--viewer 1 --viewer 2` 无警告按 viewer 2 返回） | 重复关键旗标报错或警告；`tests-r5/` 增用例 | `src/cli.js`、`docs/trial/L4-CHECKLIST.md` F4 |
| **P2-4** | `--request-id` 跨 `--save-in` 不幂等；与 L4 清单 E7 期望冲突 | 明确 OP-12 + SAVE-06 的跨实例口径并写入公开规范，修正 L4-E7 期望（不要悄悄改实现破坏 SAVE-06） | `docs/spec/CHALK-SPEC-v0.4.md` 卷 A、`docs/trial/L4-CHECKLIST.md`、`docs/trial/PLAN.md` |
| **P2-5** | `--visibility` 缺 `--viewer` 报 `E_ARG_TYPE`，规范 S-09-05.1 写 `E_ARG_MISSING` | 统一预检顺序与错误码，规范与实现一致 | `src/cli.js`、`docs/spec/CHALK-SPEC-v0.4.md` 卷 A |
| **P2-6** | `--viewer` 解析规则未文档化（`NaN` 按字符串、`1e999` 被拒、`'"1"'` 按字符串） | 发布说明或 CLI 帮助写明 viewer 形态与 strict 判定规则 | `src/cli.js`、`docs/RELEASE-NOTES-v0.4.md` |

## P3 · 口径与交付边界收尾

- **P3-1**：`save.verify` 坏档返回 `ok:true` + `valid:false` 易误判；在文档强调判 `valid` 或在 envelope 增加说明字段（注意 13 字段不变约束）。
- **P3-2**：`objects --name` 必须配 `--kind` 但 help 写成可选；checksum 的「规范 JSON」序列化细节未定义；教程未提 `E_EFFECT_CONFLICT`；`prove --tuple` 类型要求未提示。
- **P3-3**：把 `MANIFEST.gitRevision` 扩展为记录脏工作区状态，避免发布包与 HEAD 脱节不易察觉（见 A5 P2 未处置项）。
- **P3-4**：对外只分发 `dist/chalk-0.4.0.zip` + `docs/RELEASE-NOTES-v0.4.md` + 教程；`video/`、`archive/`、`docs/audit/`、`docs/trial/` 保持内部只读，不进用户包。

## 明确不要做的事

- 不要为了「补齐」而新增错误码、保留字、Host 方法，或改动信封 13 字段。
- 不要原地改 0.1 冻结面、0.2/0.3 冻结物料与 0.4 卷 B 逐字内嵌块。
- 不要把 `docs/archive/`、`archive/` 中的旧方向材料拉回现行依据；不要覆盖历史证据文件，新增证据写新时点文件。
- 不要声称项目已正式发布、已对外发布或已达到 1.0；`BL-40` 未执行。
