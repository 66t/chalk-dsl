# ADR-0023：存档版本契约（D9）——fail-closed 与明确升级路径

- 状态：**Accepted（2026-12-29，项目负责人经 0.2 决策门 D-05 批准）**
- 相关：CHALK-0.2-PLAN.md（原链接 `../archive/history/CHALK-0.2-PLAN.md` 已归档） §5（D-05 / PENDING-05）、[VERSIONING.md](../VERSIONING.md)、[ERROR-CODES.md](../ERROR-CODES.md)、[ADR-0017](0017-R4-host-api-additive.md)（存档可选 `schemaVersion`）、ADR-0022（原链接 `../archive/superseded/2026-12-30/adr/0022-page-rulebase-structure.md` 已归档）（页指纹，后续）、16-RULE-DATA-MODEL.md（原链接 `../archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md` 已归档）（D-04 `Instance` 暂不落盘）
- 性质：**确认 0.1 现有存档版本行为并给出明确升级路径**；不改 0.1 冻结面（不改存档格式、不改错误码、不改 `save.*` 方法语义、不改 `src/`）
- 证据：2026-12-29 实测矩阵（D9 探针，6 格 A–F，见 §2）；3 跳迁移样例 `migrations/samples/three-hop/run.js`（`SAMPLE-THREE-HOP PASS steps=3 from=1 to=4 rows=2 replay=E_SAVE_REPLAY_MISMATCH`）；回归 `tests/r4/run.js` R4-MIG-33/34（`MIG-SAMPLE` 节，225/225）

## 问题

0.1 的 `save.load` 对存档版本有三把钥匙（`languageVersion` / `schemaVersion` / `systemVersion`）与内容包（`contentPack`），但此前缺少一份「各钥匙不匹配时到底发生什么、有没有升级路径」的权威结论（评估档案 PENDING-05 / D9）：

1. 跨 `schemaVersion` 升档 → 报错还是自动迁移？迁移后 `verify` / `replay` 是否可信？
2. 跨 `systemVersion` / `languageVersion` 升档 → 是否「大版本不兼容」？能否用迁移救？
3. 同 `systemVersion` 但规则内容变了 → 旧档还能不能读？会不会产生语义漂移？
4. `Instance` 若将来落盘，与版本契约如何联动？

## 实测矩阵（2026-12-29，0.1 现行行为）

> 探针脚本用独立临时工作区逐格打开新存档；`save.load` 必带 `requestId`。代码落点：`src/persist/save.js:192`（`languageVersion`）、`src/persist/save.js:213-225`（`schemaVersion` → `E_MIGRATION_REQUIRED`；`systemVersion` 与 `contentPack` → `E_SAVE_CONTRACT`）、`src/persist/migrate.js:281-286`（`toVersion !== schemaVersion` → `E_MIGRATION_VERSION`）。

| 格 | 变化 | `save.inspect` | `save.load` | `save.verify` | `save.migrate` | `save.replay` | 结论 |
|---|---|---|---|---|---|---|---|
| **A** | 同 `systemVersion=1.0`、同 `schemaVersion=1` | ok | ok | ok | — | ok | 正常基线 |
| **B** | 同 `systemVersion=1.0`、`schemaVersion` 1→2（当前模型 v2） | ok | `E_MIGRATION_REQUIRED {fromVersion:1,toVersion:2}` | `{valid:false, contractOk:false, invariantsOk:false}`（信封 `ok:true`） | dryRun / migrate 均 ok（1 跳）；迁移后可 load | 迁移前 `E_MIGRATION_REQUIRED`；**迁移后 `E_SAVE_REPLAY_MISMATCH`**（重放第 1 步 `diff-row`；历史 `actionLog` 不重写） | schema 升档是**唯一可迁移路径**；迁移后契约/不变量通过，但重放可能不匹配（如实暴露，非缺陷修复目标） |
| **C** | `systemVersion` 1.0→2.0、同 `schemaVersion=1` | `E_SAVE_CONTRACT`（`存档 systemVersion=1.0 与当前系统 2.0 不兼容`） | `E_SAVE_CONTRACT` | 同左 | `E_SAVE_CONTRACT`（含 `toVersion=1` dryRun） | 同左 | **跨 `systemVersion` 不可迁移**：fail-closed，无升级路径 |
| **D** | `systemVersion` 1.0→2.0 **且** `schemaVersion` 1→2 | `E_MIGRATION_REQUIRED`（schema 检查在前） | `E_MIGRATION_REQUIRED` | — | `E_SAVE_CONTRACT`（`systemVersion` 先封死） | — | 两把钥匙同时不匹配时**先报 schema 缺口**；但 `systemVersion` 差异不可被迁移救 |
| **E** | `languageVersion='0.9-r0'` | `E_SAVE_FORMAT`（`不支持的 languageVersion: 0.9-r0`） | `E_SAVE_FORMAT` | — | — | — | 语言版本**精确匹配**；不识别即格式错误（连 inspect 都进不去） |
| **F** | 同 `systemVersion=1.0`、同 schema，**规则内容改变**（新增 `RULE Big`） | ok | ok（旧档可读） | ok | — | **ok**（查询时按新规则求值） | **同版本改规则无版本锚 → 语义漂移风险**：旧档吃到新规则，且 replay 不报错 |

> 矩阵 B 的 `save.verify` 在迁移前返回 `valid:false, contractOk:false`（`ok` 信封为真，属「检查正常完成、结论为无效」）；迁移后 `valid`/`checksumOk`/`contractOk`/`invariantsOk` 全 `true`（样例 `three-hop/run.js` 实测）。

## 选项

- **A. 全部自动迁移**（跨 version 都尝试升档）：与 0.1 现状冲突；`systemVersion` 语义差异不可判定，自动重写可能静默改义 → 不采纳。
- **B. 维持 fail-closed + 明确升级路径**（D-05 建议默认）：**采纳**。
  - 跨 `systemVersion` / `languageVersion` → 明确拒绝（不迁移、不静默）；
  - 跨 `schemaVersion` → `save.migrate` 是唯一升级路径（dryRun 先看，再正式）；
  - 迁移后 `replay` 不保证通过，行为如实记录。
- **C. 引入版本迁移器 / 摘要链 / 页指纹入档**：属后续增量，需要另立 ADR 与新 `schemaVersion`；本轮不做（ADR-0022 的页指纹 L2 已把它列为另立 ADR 的步骤）。

## 决定（采用 B）

1. **维持 fail-closed（不改 0.1 行为）**：
   - `languageVersion` 精确匹配当前 `'0.9-r1'`；否则 `save.inspect` 与 `save.load` 均 `E_SAVE_FORMAT`（格式层不识别语言版本）。
   - `systemVersion` 必须与当前系统完全一致；不一致 → `E_SAVE_CONTRACT`（`save.load` / `save.verify` / `save.replay` / `save.migrate` 全部拒绝）。
   - `contentPack` 不一致 → `E_SAVE_CONTRACT`（既有行为）。
   - `schemaVersion` 低于当前模型 → `save.load` / `save.replay` 报 `E_MIGRATION_REQUIRED {fromVersion,toVersion}`；`save.inspect` 仍可读，`save.verify` 正常返回但 `contractOk:false`；`save.migrate` 只接受 `toVersion === schemaVersion`（否则 `E_MIGRATION_VERSION`）。
2. **升级路径明确为三类**：
   - **schema 升档（可走）**：`save.migrate` 先 `dryRun` 再正式；支持多跳（1→2→3→4 实测 3 跳）；迁移只改数据结构与值映射，**不重写历史 `actionLog`**；迁移后 `save.verify` 应全绿；若 `replay` 因历史步骤与新 schema 的求值差异报 `E_SAVE_REPLAY_MISMATCH`，属**已知且如实暴露的限制**（不隐藏、不自动跳过；需要重放语义等价时由迁移方显式处理或另立版本）。
   - **systemVersion 升档（不可走）**：视为大版本不兼容，**不提供迁移器**；跨 systemVersion 只能新建档或人工重演规则，不得靠 `save.migrate` 绕过（C/D 格实测被封死）。如未来需要跨大版本迁移，必须另立 Accepted ADR 并在新 systemVersion 中重定义契约。
   - **languageVersion 升档（不可走）**：语言版本是格式层；不识别即 `E_SAVE_FORMAT`；跨语言版本需格式升级 ADR，本 ADR 不做。
3. **同 `systemVersion` 改规则 = 语义漂移风险（已知、须靠流程约束）**：F 格实测旧档可读、新规则直接生效且 replay 成功——**版本契约不感知规则内容变化**。要求：
   - 规则文件的**语义变更**（影响求值）必须同步提升 `systemVersion`（或按 ADR-0022 后续在 `schemaVersion`/存档契约中写入**页指纹**）；
   - 仅注释/排版/不改语义的变更可不动版本号；
   - 页指纹写入存档契约（L2 后续步骤）生效后，F 格风险由页指纹兜底；**未落盘前以「语义变更必升 systemVersion」为纪律**，并在文档中显式标注。
4. **`Instance` 落盘（D-04）与本 ADR 联动**：0.2 的 `Instance` 暂不落 `SAVE TABLE`（D-04）；若未来落盘，**必须**提升 `schemaVersion` 并提供 `save.migrate` 迁移路径，且不得在旧档中隐式重建（遵守本 ADR 的 fail-closed 决策）。
5. **不引入**：版本摘要链、跨大版本迁移器、自动重放重演、页指纹入档（皆属后续独立 ADR）。

## 理由

- fail-closed 是 0.1 实测已成立的行为（矩阵 A–E 与 0.1 代码一致），本 ADR 只是把它写成权威结论，**零行为改动、零冻结面改动**。
- 「可迁移的只有 schema」把「数据结构变化（可机械化）」与「语义变化（需人判断）」分开，避免自动迁移静默改义。
- 迁移后 `replay` 报 mismatch 如实保留，比「迁移后悄悄放过」更符合公理 C（无语义歧义）与勘误 E-13 的重放口径。
- F 格暴露的「同版本改规则」风险无法靠运行时兜住，只能先用流程纪律（改语义必升 `systemVersion`）与后续页指纹解决——如实写明，不冒称已闭合。

## 代价与风险

| 风险 | 应对 |
|---|---|
| 跨 `systemVersion` 存档等于「作废」 | 明确升级路径文档化；未来如需要另立跨版本迁移 ADR；当前大版本内（0.1→0.2 若升 systemVersion）须先决定是否提升——0.2 计划未提升 `systemVersion` 默认值（保持 `'1.0'`），如需提升将先走决策门 |
| 迁移后 `replay` 报 mismatch 被误读为缺陷 | 本 ADR + 样例 `three-hop` + 回归 R4-MIG-33/34 固化现状；`E_SAVE_REPLAY_MISMATCH` 保留原语义（不吞） |
| 开发者忘了「改语义必升 systemVersion」 | 纪律写入本 ADR 与 0.2 计划；页指纹入档落地后由契约兜底 |
| 把 D9 当「已做迁移器」 | 明确「无跨版本迁移器」，只有 `schemaVersion` 的 `save.migrate` |

## 验证

- 矩阵 A–F 实跑（2026-12-29，D9 探针；代码落点见 §2 标题行）；结论与 `src/persist/save.js`、`src/persist/migrate.js` 现行实现一致。
- 迁移样例：`node migrations/samples/three-hop/run.js` → `SAMPLE-THREE-HOP PASS steps=3 from=1 to=4 rows=2 replay=E_SAVE_REPLAY_MISMATCH`；其中校验了：
  - v1 存档 `schemaVersion=1`、行 `[[1,5],[2,12]]`；
  - 新 Host（`schemaVersion:4`）未迁移 `save.load` → `E_MIGRATION_REQUIRED`；
  - `dryRun` 3 跳且**不动文件字节**；
  - 正式迁移 steps `[[1,2],[2,3],[3,4]]`、最终 `ScoreFinal = [[1,5,7,1,"ok"],[2,12,7,1,"ok"]]`、`actionLog.length=0`；
  - 迁移后 `save.verify` 四项全 `true`；`save.load` + `table.read` 行相符；
  - `save.replay` 实际结果记录为 `E_SAVE_REPLAY_MISMATCH`。
- 回归固定：`tests/r4/run.js` → `R4: 225/225 passed`（含 `MIG-SAMPLE` R4-MIG-33/34 断言样例输出与 `replay=E_SAVE_REPLAY_MISMATCH`）。
- 全量基线：`node scripts/run-all.js --with-verify` → `suites=20 passed=20 failed=0`（WP1 并入后）。

## 变更影响

- 代码：**无**（`src/` 未改；本 ADR 只固化现有行为）。
- 规范 / 错误码：**不改** 0.1 条款与 104 码；`E_MIGRATION_REQUIRED` / `E_SAVE_CONTRACT` / `E_SAVE_FORMAT` / `E_SAVE_REPLAY_MISMATCH` / `E_MIGRATION_VERSION` 均为既有码。
- 文档：`CHALK-0.2-PLAN.md` D-05/PENDING-05 状态关闭；`DECISION_LOG.md` 记 D-05 批准；`CURRENT_ISSUES.md` 相关条目状态更新；新增本 ADR 与 `migrations/samples/three-hop/` 样例。
- 后续（另立 ADR）：页指纹写入存档契约、跨大版本迁移（如需要）、`Instance` 落盘（D-04 联动）。
