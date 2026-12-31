# CHALK 语言与运行时规范 v0.2（实现期）

SPEC-VERSION: 0.2
BASE: docs/spec/CHALK-SPEC-v0.1.md（FROZEN 2026-12-27）
INCREMENT: docs/0.2/13-SPEC-0.2-DRAFT.md（v1.0，R1 定稿）

> 状态：**v0.2 实现期（R2，未发布）**。本文件是 v0.2 的**版本文件**：v0.2 规范 = [v0.1 全文](CHALK-SPEC-v0.1.md)（冻结，逐字不动）+ [13 号增量条款](../0.2/13-SPEC-0.2-DRAFT.md)（与 v0.1 冲突处，以增量为准）。R2 期间只接受勘误级修订（带 §1.8 变更记录）；把增量按编号并入 v0.1 正文、形成单文件 v0.2 合并正文，在 R2/R3 收口时执行。
> 零改动声明：`docs/spec/CHALK-SPEC-v0.1.md` 冻结文本不改（DEC-04）；本文件为 R2/RM-21 新增。
> 机器校验：0.1 套件 `node scripts/run-all.js --with-verify` 保持 20/20（G-0.1）；0.2 新套件 `node tests-v0.2/run.js`（独立于 0.1 `tests/`，0.1 套件与冻结面不动）。

---

## 1. 文档控制

### 1.1 构成

| 组成 | 内容 | 状态 |
|---|---|---|
| 基线 | [CHALK-SPEC-v0.1.md](CHALK-SPEC-v0.1.md)（164 条款 / 104 错误码 / Host API v1 21 方法） | 冻结（2026-12-27），不改 |
| 增量 | [13 0.2 规范版本草案 v1.0](../0.2/13-SPEC-0.2-DRAFT.md)：§3 条件糖（S-06）、§4 边界函数（S-07）、§5 版本策略（S-VER）、§6 迁移、§7 测试骨架 | R1 定稿（2026-12-31） |
| 协议面 | [HOST-API-V1.md](../HOST-API-V1.md)、[ERROR-CODES.md](../ERROR-CODES.md) | 0.2 **不新增**方法、**不新增**错误码 |
| 版本口径 | [VERSIONING.md](../VERSIONING.md) | R2 落地时同步（§1.4） |

### 1.2 判读优先级

1. 13 号增量条款（与 v0.1 冲突处，以增量为准）；
2. v0.1 规范全文（未被增量覆盖的部分继续有效）；
3. 0.1 冻结子集（R1–R4）与协议面；
4. 0.2 交付文档 01–13（研究记录，仅作意图参考，冲突时不生效）。

### 1.3 相对 v0.1 的差异清单

| 差异 | v0.1 | v0.2 | 条款 | 实现（R2） |
|---|---|---|---|---|
| 保留字 | 48 个 | +`IF`、`ELSE`（仅 0.2 语言版本；0.1 基线 examples/tests/spec 无标识符占用） | 13 §3.1 | `src/core/lang.js` + `src/core/lexer.js` |
| 规则体条件块 | 同名多规则 + 互补比较 | `IF / ELSE IF / ELSE` 脱糖为同名互补 `RULE`（一期比较型；不设 `CASE`；不新增 `E_SEM_BRANCH_BINDING`） | 13 §3.2–§3.7 | RM-22 |
| 标量边界函数 | `MAX/MIN` 仅聚合 | 2 参 `MAX/MIN` + 3 参 `CLAMP`（形态 C4；无专用关键字；无 HP 特例） | 13 §4.1–§4.3 | RM-23 |
| 元数/类型诊断 | — | **0 新错误码**：`CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 非 2 参 → `E_SEM_AGG_POSITION`；类型 → `E_TYPE_MISMATCH`；均带 `line/col` | 13 §4.4 | RM-23 |
| `languageVersion` | `"0.9-r1"` | **`"0.2"`**（`format`/`formatVersion`/`schemaVersion`/`systemVersion` 均不变） | 13 §5.1 | RM-21 |
| 旧档兼容 | 严格相等比对 | 策略 A：J1 拒旧档（`E_SAVE_FORMAT`）+ J3 离线重标（仅语义未变档；R5/RM-52）；反向格见 13 §5.3 | 13 §5.2–§5.3 | RM-21 / RM-52 |
| 存档字段 / 格式 / 提交流水线 | 不变 | 不变（多解仍 `E_AMBIGUOUS_BINDING`） | 13 §3.5 / §5.1 | RM-21 验证 |
| 语言版本选择 | 无（恒 0.1） | CLI `--lang <0.1|0.2>`、环境变量 `CHALK_LANG`、Host `createHost({ lang })`；默认 `0.1`；一个进程只跑一个版本（**不做** J2 双版本并存） | 13 §5.2；DEC-16 | RM-21 |

### 1.4 版本标识（定值）

- 语言版本字段 `languageVersion = "0.2"`（0.1 为 `"0.9-r1"`）。写入点/校验点/回显点见 13 §5.1；R2 实现：`src/core/lang.js`（单一来源）→ `src/persist/save.js`（新写档写入 + 两处严格比对）、`src/sema/analyzer.js`（模型字段）、`src/core/loader.js`（摘要）、`src/host/api.js`（`save.inspect` / 工作区摘要回显）。
- 产品版本：0.2 实现落地后按 [VERSIONING.md](../VERSIONING.md) §3 同步（R3）。
- 0.x 期间不得称 1.0 / 正式版 / 已发布（VERSIONING §3）。

### 1.5 兼容策略（A：J1 + J3）

- **J1**：`languageVersion` 为 `"0.9-r1"` 的 0.1 存档在 0.2 引擎 `save.load` / `save.replay` 一律 `E_SAVE_FORMAT`（"不支持的 languageVersion"），位于 SAVE-02 固定校验顺序的"版本"步（先于契约/校验和）。
- **J3**：离线重标工具（语义未变档：重标 `"0.2"` + `checksumOf` 重算）归 R5/RM-52；不自动在本轮提供。
- **不自动迁移**：语义已变档（条件糖/边界钳制改变命令结果）不适用 J3；按 0.2 规则重建模型/内容后新建档。
- **内容包**：`.chalkc` 无 `languageVersion` 字段，0.2 引擎按 0.2 语言装载（PKG-01）。

### 1.6 未纳入 v0.2（与 11 的映射）

条件效果（DEC-21：首批不做，E-A 为 RM-24 条件性）、目标型 IF 条件（二期，DEC-02）、`E_SEM_BRANCH_BINDING`（0.2 不新增，DEC-02）、`CASE`、析取 `OR`（DEC-15）、批量写（DEC-17）、规则内聚合（DEC-18）、可见性/隐藏信息（DEC-07/19，归宿主）、模板片段/编译期生成/宏（DEC-10/14，R4）、J2 双版本并存、HP 专用关键字/特例；0.1 冻结面文本修改一律禁止。

### 1.7 测试骨架与套件

- 骨架与条款↔测试互查：13 §7（门槛 G-0.1…G-0.4；T-06-01…12、T-07-01…12、T-14-01…06）。
- 0.2 套件：`node tests-v0.2/run.js`（目录与运行器 R2/RM-21 建立；说明见 `tests-v0.2/README.md`）。
- 当前状态：T-14（RM-21）、T-06（RM-22）、T-07（RM-23）**均已建**；套件合计 **46/46**（T-14 18、T-06 12、T-07 16；`data/r2/rm26-v02-suite.txt`）。
- 0.1 门槛：`node scripts/run-all.js --with-verify` 保持 **20/20**（Gate R2 复跑 `data/r2/rm26-v01-full-reg.txt`）。

### 1.8 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | R2/RM-21 建立 | 版本文件建立（v0.1 全文 + 13 增量）；`languageVersion = "0.2"` 落地（`src/core/lang.js` 单一来源 + `--lang`/`CHALK_LANG`/`createHost({lang})` 选择）；`tests-v0.2/` 套件与 T-14 版本用例建立 |
| 2026-12-31 | R2/RM-22/23/26 回填 | 条件糖（IF/ELSE 脱糖）与边界函数（标量 `MAX/MIN` 2 参、`CLAMP` 3 参）落主干；T-06/T-07 已建，套件 46/46；0.1 全量 20/20；09 主干实测回填（`docs/0.2/09 §11`）；**R2 收口、Gate R2 达成** |
