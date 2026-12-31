# 18 R5-3 J3 离线重标工具（RM-52）

> 编号：18（R5 宿主层与兼容）｜状态：**R5-3 已收口（2026-12-31，RM-52 完成）**｜版本：v1.0
> 上游：[11 DEC-16](../0.2/11-DECISIONS.md)（版本兼容承诺 A：J1 拒旧档 + J3 离线重标工具；J2 双版本并存不做）、[10 ROADMAP RM-52](10-ROADMAP.md)（`migrate` 扩展或离线工具；语义未变档可重标 + 校验和；语义变化档有明确拒绝策略；迁移后 load/replay 校验通过）、[08 RES-08-10](08-ARCHITECTURE-IMPACT.md)（EXP-10/J3 事实）、[CHALK-SPEC-v0.4 S-09-06](../spec/CHALK-SPEC-v0.4.md)（0.4 写档 `languageVersion: "0.4"`、读旧档 J1、J3 工具归 R5 / RM-52）
> 下游：`src/persist/relabel.js`（新模块，纯内存）、[`scripts/save-relabel.js`](../../scripts/save-relabel.js)（独立离线脚本，不进 `src/cli.js`）、[`tests-r5/t53-save-relabel.js`](../../tests-r5/t53-save-relabel.js)（T-53-01…07）、[`data/r5/`](data/r5/README.md)（`rm52-summary.json`、`rm52-suite.txt`）
> 性质：**存档离线工具**（非语言语义、非 Host API）：不改规范文本、不改 0.1/0.2/0.3 冻结面、不新增错误码与 Host 方法。

---

## 1. 结论摘要

| 编号 | 结论 | 状态 |
|---|---|---|
| RES-18-01 | J3 只对**语义未变档**的 languageVersion 升档做离线重标：`0.2 → 0.3`、`0.2 → 0.4`、`0.3 → 0.4`（同版本为幂等空操作）。只改写信封顶层 `languageVersion` 并重算 `checksum`；表数据、`rng`、`revision`、`actionLog`、`systemVersion`、`contentPack`、`schemaVersion` 一律不动 | 已实现/已验证 |
| RES-18-02 | 语义变化档（`0.1 → 0.2+`，0.2 边界钳制与条件糖改变命令结果）与任何降级一律拒绝（`E_MIGRATION_OP`，`phase:'save'`），不自动迁移；拒绝时不写出任何文件 | 已实现/已验证 |
| RES-18-03 | 工具为**信封级**离线校验：校验格式/顶层键/校验和/日志结构/日志 revision 连续性，不读模型；模型契约与重放由目标版本引擎的 `save.load` / `save.replay` 校验（测试 T-53-04 验证 0.2→0.3、0.2→0.4 后 load/replay 通过且步数与 0.2 一致） | 已实现/已验证 |
| RES-18-04 | 0 新错误码（沿用 `E_MIGRATION_OP` / `E_SAVE_FORMAT` / `E_SAVE_CHECKSUM` / `E_SAVE_CONTRACT` / `E_ARG_TYPE`）、0 新 Host 方法（21 不变；`save.relabel` 不是 Host 方法，纯离线工具）、信封 13 字段不变、默认语言版本仍 0.1 | 已实现/已验证 |
| RES-18-05 | 链式重标等价：`0.2 → 0.3 → 0.4` 与直达 `0.2 → 0.4` 输出的规范 JSON 逐字节一致（同一 `checksum`） | 已验证 |
| RES-18-06 | 退出 R5 剩余挂账：RM-53 不立项（DEC-16 选 A，J2 不做）；RM-54 按 DEC-17/18/20 决议为「0.2/0.3 不做」（转 R6/RM-63 挂账）→ **Gate R5 达成** | 已记录 |

## 2. 背景与判定依据

- **DEC-16（2026-12-31）**：采纳 A —— J1 新版本拒旧档（`E_SAVE_FORMAT`）+ J3 离线重标工具（语义未变档）；J2 双版本并存与 C 自动迁移不做。`save.js` 严格比对 `languageVersion`（`src/persist/save.js` 读 `languageVersion()`），故新版本引擎读旧档即 `E_SAVE_FORMAT`（J1，0.2/0.3/0.4 均沿用；`tests-r5` T-53-04 以 0.2 档在默认 0.1 下拒绝复验）。
- **语义未变档的判定**（按各版本已收口的规范与实现事实，非主观估计）：

| 版本对 | 判定 | 依据 | 工具行为 |
|---|---|---|---|
| `0.1`（`"0.9-r1"`）→ `0.2`/`0.3`/`0.4` | **语义变化档** | 0.2 新增标量边界函数（钳制）与 `IF/ELSE` 条件糖，改变部分命令结果（DEC-16；R2 收口） | 拒绝 `E_MIGRATION_OP`（`semanticChange:true`） |
| `0.2` → `0.3` | **语义未变** | 0.3 仅新增编译期结构化字段块实参（S-08），模板展开期糖，运行语义不变（R4 收口） | 允许重标 |
| `0.3` → `0.4` | **语义未变** | 0.4 仅新增读时可见性谓词 `VISIBLE WHEN` / `VIEWER`（S-09）：谓词只在 `phase:'query'`（actor 模式）过滤读路径；写/约束/`save.save`/`save.replay`/`save.load` 运行时/`save.verify` 为系统模式全量（R5-2 收口） | 允许重标 |
| `0.2` → `0.4` | **语义未变** | 经 0.2→0.3→0.4 两步均不改存档内容语义 | 允许重标（直达结果与链式一致） |
| 同版本 | 空操作 | — | `changed:false`，不写文件 |
| 任何降级（`0.4`→`0.3`/`0.2`/`0.1`、`0.3`→`0.2`/`0.1`、`0.2`→`0.1`） | **不支持** | DEC-16 只承诺升档；降级语义与工具链未定义 | 拒绝 `E_MIGRATION_OP`（`semanticChange:false`） |

- **边界说明**：允许重标的前提是「该存档在新版本下所用模型仍可编译且不依赖新增语义」。工具不读模型，无法判定模型是否使用了新语法/新谓词；这一层由调用方在目标版本引擎下 `load`/`replay` 验证（失败即回退或重建存档）。0.2→0.4 的重标不会把存档数据变成「会被读时裁剪」——存档始终全量（`save.save`/`save.replay`/完整性判定为系统模式，H1/H2 只作用于读出口）。

## 3. 接口

### 3.1 核心模块 `src/persist/relabel.js`

| 导出 | 说明 |
|---|---|
| `EQUIVALENT_TRANSITIONS` | 语义未变升档表（3 条：`0.2→0.3`、`0.2→0.4`、`0.3→0.4`，各带 rationale）；单一来源，新增语义未变档须走 DEC 单独立项 |
| `allowedTransitions()` | 返回 `[{from,to}]`（用于错误载荷 `data.allowed`） |
| `editionOfLanguageVersion(lv)` | 由存档 `languageVersion` 值反查 edition（`"0.9-r1"→0.1` 等）；未知返回 `null` |
| `isEquivalentTransition(fromId, toId)` | 查表 |
| `relabelSave(save, {to})` | 纯内存重标：返回 `{ save, changed, from, to, languageVersionBefore, languageVersionAfter, checksumBefore, checksumAfter }`；不修改入参；同版本返回原对象与 `changed:false` |

（模块为纯内存层：`src/persist/` 不得 require IO，见 `scripts/scan-no-game-terms.js` 规则 2）

文件级 `relabelSaveFile({rootDir, savePath, to, outPath, inPlace, dryRun})` 位于 **`scripts/save-relabel.js`**（独立离线脚本的 IO 层；**不进 `src/cli.js`**——0.1 套件约束 `src/cli.js` 仅可 `require('./host/api')`，`src/persist/` 不得 require `fs`，见 `scripts/scan-no-game-terms.js` 规则 2 与 `tests/run.js` / `verify-r1` / `verify-r2` / `verify-r5`）：读入 → `parseSave` → `relabelSave` → 写 `serializeSave`（规范 JSON + `\n`）；`changed` 且非 `dryRun` 才写；`--out` 与 `--in-place` 二选一。

`src/persist/save.js` 仅一处兼容扩展：`validateSaveEnvelope(save, options)` 新增 `options.anyLanguage`（默认 `false`，行为与原先完全一致）；J3 模块用 `{ anyLanguage: true }` 做信封级校验后再按版本表判定，重标后再校验一次（含新 `checksum`）。

### 3.2 独立离线脚本 `scripts/save-relabel.js`（不经 Host/CLI 主机路径，不需要 `--system`/`--content`）

```
node scripts/save-relabel.js --save <save.json> --to <0.2|0.3|0.4> (--out <out.json> | --in-place) [--dry-run] [--root <dir>] [--json]
```

- `--to`：目标 edition id（`0.1`/`0.2`/`0.3`/`0.4` 中任意值均接受格式校验；实际允许的重标按 §2 判定表，`0.1` 同版本为幂等空操作，其他到 `0.1` 为降级拒绝）。
- `--out` 与 `--in-place` 必须二选一；`--dry-run` 只计算并返回结果、不写文件（仍需要 `--out`/`--in-place` 指明目标位置）。
- 路径相对 `--root`（默认 cwd）解析，绝对路径直用；脚本不读取 `CHALK_LANG`、也无 `--lang` 参数（语言版本只来自存档信封）。
- `--help` 打印用法并退出 0；未知位置参数（如 `bogus`）或未知/缺失旗标取值按 `E_ARG_TYPE` 拒绝。
- 成功数据（`--json` 信封 `data`）：`savePath`、`outPath`、`changed`、`from`、`to`、`languageVersionBefore`、`languageVersionAfter`、`checksumBefore`、`checksumAfter`、`dryRun`、`written`、`inPlace`。
- 人类可读：改标输出 `relabel: 0.2 -> 0.3 (languageVersion 0.2 -> 0.3)`、`checksum: <old> -> <new>`、`written: <path>`（或 `dry-run: <path> 未改写`）；同版本输出 `unchanged: <path> 已是 <to>`。

### 3.3 错误口径（0 新错误码）

| 情形 | 错误码 | phase | 说明 |
|---|---|---|---|
| 语义变化档（0.1→0.2+）或降级 | `E_MIGRATION_OP` | `save` | `data: { from, to, languageVersionBefore, languageVersionAfter, checksumBefore, semanticChange, allowed }`；不写文件 |
| 未知源 `languageVersion`（非 0.9-r1/0.2/0.3/0.4） | `E_SAVE_FORMAT` | `save` | 信封其余合法时 |
| 存档校验和不匹配 | `E_SAVE_CHECKSUM` | `save` | 沿用 `validateSaveEnvelope` |
| 格式/字段/日志结构非法、坏 JSON | `E_SAVE_FORMAT` / `E_SAVE_CONTRACT` | `save` | 沿用 `validateSaveEnvelope` / `parseSave` |
| 未知目标版本、参数缺失/冲突、文件不可读 | `E_ARG_TYPE` | `host` | 脚本参数层（缺 `--save`/`--to`/`--out`、`--out`+`--in-place`、未知 `--to`、路径不存在、未知位置参数） |

## 4. 行为与不变量

1. **只改两字段**：`languageVersion` 改为目标 edition 的 `languageVersion` 值（`"0.3"`/`"0.4"`）；`checksum = checksumOf(body without checksum)`（FNV-1a 32 位，`fnv1a:xxxxxxxx`）。其余字段逐字段保持（T-53-01/T-53-04 断言）。
2. **规范输出**：写出用 `serializeSave`（键按码点排序、无多余空白、末尾 `\n`），与 `save.save` 写出的字节风格一致；链式与直达逐字节一致（RES-18-05）。
3. **信封先校验后改**：源档先做完整信封校验（含 checksum、日志 revision 连续、`result=committed`），重标后再校验一次；坏档不得被「洗白」。
4. **失败无副作用**：拒绝/校验失败时不创建、不覆盖任何文件；`--dry-run` 永不写；源文件在 `--out` 模式下不被改写。
5. **不触碰语言与宿主**：`relabelSave` 不调用 `lang.set`（不改 active edition）；不新增 Host 方法（`METHODS.length === 21`）、不改 Host API/MCP/Workbench、不改错误码表（104 行）、不改 0.1/0.2/0.3 冻结面与 0.4 规范文本。
6. **与 `save.migrate` 的分工**：`save.migrate` 只做表数据迁移（`schemaVersion` 6 类 op，需模型）；J3 只做信封 `languageVersion` 重标（离线、无模型）。两者可串行使用（先 J3 重标再按目标版本 `save.migrate`，或反之由使用方决定），本工具不组合调用 `migrate`。

## 5. 测试互查（`tests-r5/t53-save-relabel.js`，T-53-01…07）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-53-01/core-relabel-table | 核心重标表 | 三对语义未变升档均 `changed:true`、仅 `languageVersion`+`checksum` 变化、新校验和格式/可复算、入参不被修改；同版本四档幂等；`0.2→0.3→0.4` 与 `0.2→0.4` 结果一致；`editionOfLanguageVersion` 往返 |
| T-53-02/refusals | 拒绝口径 | `0.1→0.2/0.3/0.4` 全部 `E_MIGRATION_OP`（`semanticChange:true`、`allowed` 3 项）；六种降级 `E_MIGRATION_OP`（`semanticChange:false`）；未知/缺失目标 `E_ARG_TYPE`（`host`）；未知源 `E_SAVE_FORMAT`（`save`） |
| T-53-03/envelope-integrity | 信封与校验和 | 篡改 `checksum`→`E_SAVE_CHECKSUM`；缺 `formatVersion`→`E_SAVE_FORMAT`；未知顶层键→`E_SAVE_CONTRACT`；日志 `result` 非 committed / revision 不连续→`E_SAVE_CONTRACT`；坏 JSON→`E_SAVE_FORMAT`；带日志存档重标后 `tables`/`rng`/`actionLog`/`revision` 深等且信封合法 |
| T-53-04/cli-file-relabel | 脚本文件级端到端 | 0.2 存档（含 1 条命令日志）→ 默认 0.1 `load` `E_SAVE_FORMAT`（J1）；`scripts/save-relabel.js --save ... --to 0.3` → 0.3 `load`（`Hand:3`、`actionLog:1`）/`replay`（steps=1，revision/rng 与 0.2 一致）；`--to 0.4` → 0.4 `load --viewer '*'`/`replay` 通过；`--out`/`--in-place`/`--dry-run`/同版本 unchanged/绝对路径/环境 `CHALK_LANG` 不影响；6 类参数错误 `E_ARG_TYPE` 且信封 13 字段；0.1 档重标 `--to 0.2` 拒绝 `E_MIGRATION_OP` 且不产文件；`--help` 退出 0 且用法含 `--to`/`J3`；未知位置参数 `bogus` → `E_ARG_TYPE` |
| T-53-05/chain-and-file-io | 文件级链式与拒绝 | `relabelSaveFile` 0.2→0.3→0.4 与直达 0.2→0.4 输出逐字节一致且校验和可复算；降级拒绝不写文件；坏 JSON 文件 `E_SAVE_FORMAT` |
| T-53-06/invariants | 不变量 | `API_VERSION=1.0`；`METHODS.length=21` 且不含 `save.relabel`；错误码表 104 行；`lang.list()` 四档不变；`relabelSave` 不改 active lang（默认仍 0.1） |
| T-53-07/docs-evidence | 文档与证据同步 | 本设计书（RM-52/J3/DEC-16/R5-3/三对升档/`E_MIGRATION_OP`/T-53-01…07/`scripts/save-relabel.js`）；ROADMAP RM-52/R5-3；DEC-16 落地；VERSIONING；RELEASE-NOTES-v0.4；tests-r5/README T-53；GOALS；docs/0.2/README；docs/README；`rm52-summary.json`（stage `R5-3`、7/7、ids）与 `rm52-suite.txt` 在位 |

## 6. 证据与复跑

| 文件 | 内容 | 命令 |
|---|---|---|
| [`data/r5/rm52-suite.txt`](data/r5/rm52-suite.txt) | `node tests-r5/run.js` 全量输出（T-51 15 + T-52 12 + T-53 7 = **34/34**） | `node tests-r5/run.js > docs/0.2/data/r5/rm52-suite.txt` |
| [`data/r5/rm52-summary.json`](data/r5/rm52-summary.json) | 机器可读摘要（stage `R5-3`、task `RM-52`、cases 7/7、改动面、允许表、不变量、回归基线） | 机器可读 |
| `docs/0.2/data/r5/README.md` | 证据索引（增 RM-52 段） | — |
| `tests-r5/t53-save-relabel.js` | T-53-01…07 | `node tests-r5/run.js` |

回归基线：`tests-r5` **34/34**、`tests-v0.3` 18/18、`tests-v0.2` 78/78、`scripts/run-all.js --with-verify` **20/20**（`verify-r5` 扫描文件数断言同步 26 → 27：新增 `src/persist/relabel.js`；`check-doc-links` 0 断链 / `scan-no-game-terms` 27 文件 0 命中）。

## 7. 限制与后续

- 不做语义变化档自动迁移（DEC-16 明确不做 C）；0.1 存档升级到 0.2+ 需在目标版本下重建（或由使用方自行迁移数据后重建）。
- 不自动重放/不读模型：重标后是否可 `load`/`replay` 取决于目标版本引擎与模型；工具只保证信封与校验和自洽。
- 不做降级；不做 J2 双版本并存（DEC-16）。
- 新增语义未变档须先更新本文件 §2 表与 `EQUIVALENT_TRANSITIONS`（评审后方可改）；不得把语义变化档静默加入。
- R5 后续：RM-53 不立项（J2 不做）、RM-54 由 DEC-17/18/20 决议关闭（转 R6/RM-63）；无 0.5 edition 计划。

## 8. 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | 新建 v1.0（R5-3/RM-52 完成） | `src/persist/relabel.js` + `scripts/save-relabel.js`（独立离线脚本，不进 `src/cli.js`）+ `src/persist/save.js` `validateSaveEnvelope({anyLanguage})` + `tests-r5/t53-save-relabel.js`（T-53-01…07）+ `data/r5/rm52-*`；同步 ROADMAP / DECISIONS / VERSIONING / RELEASE-NOTES-v0.4 / tests-r5 README / data/r5 README / GOALS / docs README / 0.2 README |
