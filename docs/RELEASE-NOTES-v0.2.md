# CHALK 0.2 版本说明（Version Notes — 内部发布）

| 项 | 值 |
|---|---|
| 版本 | **0.2**（0.2 规范版本**内部发布**，R3 收口，2026-12-31；0.x 期间**不是 1.0、不是正式发布**，版本口径见 [VERSIONING.md](VERSIONING.md)） |
| 语言版本字段 | `languageVersion = "0.2"`（0.1 为 `"0.9-r1"`；`format` / `formatVersion` / `schemaVersion` / `systemVersion` 不变） |
| 规范 | [spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)（`SPEC-VERSION: 0.2`、`RELEASED: 2026-12-31`；**单文件**：卷 A 0.2 增补条款 + 卷 B v0.1 冻结基线全文逐字内嵌） |
| 增量原件 | [0.2/13-SPEC-0.2-DRAFT.md](0.2/13-SPEC-0.2-DRAFT.md)（v1.0，R1 定稿；R3 收口并入单文件规范，保留为历史工作稿） |
| 基线 | [spec/CHALK-SPEC-v0.1.md](spec/CHALK-SPEC-v0.1.md) **冻结面零改动**（DEC-04：0.1 规范、`examples/`、`tests/`、0.1 golden、0.1 文档原文均原样保留） |
| 默认语言版本 | **仍为 0.1**（`--lang 0.2` / `CHALK_LANG=0.2` / `createHost({ lang: '0.2' })` 显式启用；一个进程只跑一个版本） |
| 插件 | Rider / IDEA 插件 **0.2.1**（[plugins/rider-chalk/README.md](../plugins/rider-chalk/README.md)；可安装包 `chalk-rider-0.2.1.zip`） |
| 运行环境 | Node.js 22 LTS 及以上；零第三方依赖、无根 `package.json` / `node_modules`、CommonJS；测试为自建零依赖 runner |
| 实测平台 | Windows 10；Linux / macOS 未实测（LIM-12） |

## 1. 0.2 做了什么

0.2 是 2026-12-30 方向校正后的**首个规范版本内部发布**：在 0.1 冻结面上新增两类语言表面能力（条件糖 + 标量边界函数）并修正 HP / 边界语义，0.1 原样保留可复跑。

**语言表面（0 新错误码、0 新 Host API 方法、0 新关键字以外的语法糖）**

- **S-06 条件糖 `IF / ELSE IF / ELSE`**（[规范卷 A §A.2](spec/CHALK-SPEC-v0.2.md)）：仅允许在 `RULE` 体顶层（可嵌套）；条件一期为单个比较 `a op b`；parser 脱糖为同名互补 `RULE`（产物是既有 `Ast.RuleDecl`，analyzer / eval / prove / canonical 零改动）；无 `ELSE` = 该规则无解；`ELSE` 后非 `IF`/`{`、复合 `AND/OR` 条件、非 RULE 体的 `IF` 均报 `E_PARSE_EXPECTED`（带位置）。
- **S-07 标量边界函数**（[规范卷 A §A.3](spec/CHALK-SPEC-v0.2.md)）：2 参 `MAX(a,b)` / `MIN(a,b)` 与 3 参 `CLAMP(x,lo,hi)`（`≡ MIN(MAX(x,lo),hi)`），无 HP 特例、无专用关键字；查询聚合位置 1 参 `MAX/MIN` 聚合语义与 0.1 完全一致（按元数分派）。诊断：`CLAMP` 非 3 参 → `E_SEM_ARITY`；`MAX/MIN` 非 2 参 → `E_SEM_AGG_POSITION`；非数值 → `E_TYPE_MISMATCH`（均带 `line/col`）。
- **边界语义三分（说明性）**：计算（`WHERE` 表达式）→ 截断 / 钳制（`CLAMP/MIN/MAX` 或 `REQUIRES` 守卫）→ 不变量（`CONSTRAINT` 只拦非法提交状态，违反 `E_INVARIANT` 回滚）。业务溢出（如超额伤害）用 `CLAMP` 钳 0 **提交**，不再用 `CONSTRAINT` 回滚。
- **版本门控**：`src/core/lang.js` 为语言版本单一来源（`0.1 → "0.9-r1"`、`0.2 → "0.2"`）；0.2 写法（`IF` / `CLAMP`）在默认 0.1 下被拒（`E_PARSE_EXPECTED` / `E_SEM_UNDEFINED`），仅 0.2 接受。
- **存档兼容（策略 A：J1 + J3）**：0.2 引擎读 0.1 档（`"0.9-r1"`）→ `E_SAVE_FORMAT`（J1）；语义未变档可由离线重标工具（J3，归 R5/RM-52）重标 `"0.2"` + 重算 `checksumOf`；语义已变档**不自动迁移**，按 0.2 规则重建后新建档。`.chalkc` 内容包无版本字段，0.1 内容包在 0.2 下按 0.2 语言可读。

**交付物**

| 交付 | 位置 | 状态 |
|---|---|---|
| 0.2 单文件规范 | [spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md)（卷 A 增补 + 卷 B v0.1 全文逐字内嵌） | 内部发布（2026-12-31） |
| 0.2 迁移示例 | [examples-v0.2/](../examples-v0.2/README.md)：battle / card / pokemon / dnd 改写为 `IF/ELSE` + `CLAMP`/`MAX` 并删除 HP 回滚约束；quest / buy-item / mud 原样兼容（约束为真不变量）；新游戏 `tictactoe/`（零改核心） | 7 套 + 1 新游戏 |
| 0.2 测试套件 | [tests-v0.2/](../tests-v0.2/README.md)：T-14 版本（18）/ T-06 条件糖（12）/ T-07 边界函数（16）/ T-31 示例迁移（9）/ T-32 golden（8）/ T-33 文档·演示·插件样本（7）/ T-35 发布校验（8）→ **78/78** | 独立于 0.1 `tests/` |
| 0.2 golden | `tests-v0.2/golden/`：13 用例 / 127 步，`lang="0.2"` 双跑；含 3 个溢出钳 0 对照（battle 40→0、card 5→0、pokemon 80→2→0）与 `tictactoe-place` | 期望 `languageVersion: "0.2"` |
| 文档版本注记 | [CHALK-TUTORIAL.md](CHALK-TUTORIAL.md)、[CHALK-BOOK.md](CHALK-BOOK.md)、[manual/index.html](manual/index.html)：0.1 原文不改，顶部注记更新为「0.2 已实现」+ 各 HP 段落「0.2 版本注记」（16 点） | 落点映射 `data/r3/rm33-landing-map.md` |
| 演示 | 新增 `scripts/demo-boundary-02.js`（0.2 边界演示：7 步 / 47 断言）；`scripts/demo-three-cases.js` 保留 0.1 基线（48 步 / 291 断言） | 均可独立运行 |
| Rider 插件 | 版本 **0.2.1**：`IF/ELSE/ELSE IF` 关键字高亮、RULE 体条件块解析（可嵌套）与分支补全；`MAX/MIN/CLAMP` 补全、内置函数着色与静态校验（`E_SEM_ARITY`/`E_SEM_AGG_POSITION`/`E_TYPE_MISMATCH`）；插件样本 `chalk-demo/battle` 迁移 0.2 | JUnit **22/22**（`Syntax02Test` 10 用例） |
| 发布包 | `node scripts/package-release.js` → `dist/chalk-0.2.0/`（`MANIFEST.json`：逐文件 SHA-256 + `filesDigest`）+ `dist/chalk-0.2.0.zip` | 打包后冒烟（`PACK PASS` / `PACK SMOKE`） |

**未纳入 0.2**（见 [规范卷 A §A.7](spec/CHALK-SPEC-v0.2.md) 与 [11 决策清单](0.2/11-DECISIONS.md)）：条件效果（`EFFECTS` 内 `IF`，DEC-21，RM-24 条件性未立项）；目标型 IF 条件（`EXISTS`/`IN`，二期）；`E_SEM_BRANCH_BINDING`（DEC-02 不新增）；`CASE`；析取 `OR`；批量写（DEC-17）；规则内聚合（DEC-18）；可见性 / 隐藏信息（归宿主，R5）；模板片段 / 类型模板 / 编译期生成 / 宏（R4）；J2 双版本并存；J3 离线重标工具（R5/RM-52）；HP 专用关键字 / 特例。

## 2. 快速开始

```bash
# 1) 0.2 新版本套件（独立于 0.1 tests/）—— 期望 v0.2 SUITE suites=7 total=78 passed=78 failed=0
node tests-v0.2/run.js

# 2) 0.1 全量回归（0.1 冻结面与 20 项口径不变）
node scripts/run-all.js --with-verify

# 3) 用 0.2 语言版本校验 / 运行示例（默认仍是 0.1）
node src/cli.js validate --lang 0.2 --system examples-v0.2/battle/system.chalk --content examples-v0.2/battle/content.chalkc --json
CHALK_LANG=0.2 node src/cli.js validate --system examples-v0.2/tictactoe/system.chalk --content examples-v0.2/tictactoe/board.chalkc --json

# 4) 0.2 边界演示（battle/card 钳 0 提交 + quest 真不变量回滚）
node scripts/demo-boundary-02.js

# 5) 0.2 golden 独立运行（13 用例 / 127 步，可加 --update 重生成期望）
node tests-v0.2/golden/run.js

# 6) 生成 0.2 发布包（dist/chalk-0.2.0/ + dist/chalk-0.2.0.zip；含 MANIFEST 与打包冒烟）
node scripts/package-release.js

# 7) 文档门禁
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
```

0.2 规范要点速查：[spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md) 卷 A（A.1 变更摘要 / A.2 S-06 / A.3 S-07 / A.4 S-VER / A.5 迁移 / A.6 测试互查 / A.7 未纳入 / A.8 变更记录）。

## 3. 0.1 → 0.2 迁移指南

### 3.1 启用 0.2

| 入口 | 0.1（默认） | 0.2 |
|---|---|---|
| CLI | `node src/cli.js ...` | `node src/cli.js --lang 0.2 ...` |
| 环境变量 | 不设 / `CHALK_LANG=0.1` | `CHALK_LANG=0.2` |
| Host API | `createHost(...)` | `createHost({ lang: '0.2' })` |

默认仍是 0.1，0.1 的 20 项回归与冻结面不受影响；0.2 写法在 0.1 下是**错误**（`IF` → `E_PARSE_EXPECTED`，`CLAMP` → `E_SEM_UNDEFINED`），必须显式选择语言版本。

### 3.2 条件分支：多条同名 RULE → `IF / ELSE IF / ELSE`

```chalk
# 0.1 写法（两条同名规则 + 互补前提）
RULE Damage(actor, target, skill, dmg) {
    Character(actor, _, _, atk, _)
    Character(target, _, _, _, _, def, _)
    Skill(skill, _, _, power, _)
    raw = atk + power - def
    raw > 0
    dmg = raw
}
RULE Damage(actor, target, skill, dmg) {
    ... raw <= 0
    dmg = 1
}

# 0.2 写法（IF / ELSE）
RULE Damage(actor, target, skill, dmg) {
    Character(actor, _, _, atk, _)
    Character(target, _, _, _, _, def, _)
    Skill(skill, _, _, power, _)
    raw = atk + power - def
    IF raw > 0 {
        dmg = raw
    } ELSE {
        dmg = 1
    }
}
```

要点：`IF` 只在 `RULE` 体顶层；条件一期只能单个比较（`AND/OR` 复合条件需拆成命名辅助绑定或辅助规则）；`IF` 之前绑定的变量可在条件与分支内使用；分支出口变量要在每条分支绑定（否则 `E_SEM_UNBOUND`）；`ELSE IF` 可链式、`IF` 可嵌套；无 `ELSE` 时条件不满足即无解。

### 3.3 边界：`CONSTRAINT` 回滚 → `MAX / MIN / CLAMP` 截断

```chalk
# 0.1 写法（溢出触发 HpNonNegative 约束 → 整事务回滚 E_INVARIANT）
CONSTRAINT HpNonNegative { PlayerCharacter(_, _, _, hp, _), hp < 0 }
...
new_hp = target_hp - damage

# 0.2 写法（钳制到合法域后提交；删除 HP 回滚约束）
new_hp = CLAMP(target_hp - damage, 0, target_max_hp)   # 或在无上界场景用 MAX(0, target_hp - damage)
```

- 删掉只用于表达"数值底线 / 上限"的 `CONSTRAINT`（如 `HpNonNegative` / `EnemyHpNonNegative` / `MonsterHpNonNegative`）；保留真正的不变量（如 `ManaNonNegative`、`PpNonNegative`、库存非负、`MonsterHpWithinMax` 等）。
- 溢出伤害在 0.2 下是 **committed**（`hp 40→0`、revision +1，无 `E_INVARIANT`）；`quest-bad-reward` 这类内容负数仍是真不变量，继续 `E_INVARIANT` 回滚。
- 约束数量变化（`examples/` → `examples-v0.2/`）：battle 1→0、card 2→1、pokemon 3→2、dnd 6→4；脱糖后规则数与 0.1 一致。

### 3.4 存档、内容包与工具

- **0.1 存档**：0.2 引擎直接读 → `E_SAVE_FORMAT`（J1，不新增错误码）；`save.migrate` 不把 0.1 档迁到 0.2（`migrate` 只做 6 类表数据 op）。语义未变档请用 J3 离线重标（**R5/RM-52**，0.2 尚未提供）；语义已变（HP 回滚 → 钳制、条件糖改写）请按 0.2 规则重建后新建档。
- **内容包**：`.chalkc` 无语言版本字段，原样可用（`examples-v0.2/` 中 quest / buy-item / mud 即原样复制）。
- **工具**：Rider / IDEA 插件升级到 **0.2.1** 即可高亮 / 补全 / 校验 0.2 写法（`IF` / `ELSE` 关键字、`MAX/MIN/CLAMP` 内置函数）。0.1 写法继续可用（`IF`/`ELSE` 在 0.1 下不是关键字，0.1 基线无标识符占用）。

## 4. 验证与验收结论

| 验证项 | 结论 | 证据 |
|---|---|---|
| 0.2 套件 `node tests-v0.2/run.js` | **78/78**（T-14 18 / T-06 12 / T-07 16 / T-31 9 / T-32 8 / T-33 7 / T-35 8） | `data/r3/rm35-v02-suite.txt` |
| 0.2 golden `node tests-v0.2/golden/run.js` | 13 用例 / 127 步全过，双跑字节一致 | `data/r3/rm32-golden-v02.txt` |
| 0.1 全量 `node scripts/run-all.js --with-verify` | **20/20**（0.1 套件与冻结面不动） | `data/r3/rm35-v01-full-reg.txt` |
| 0.1↔0.2 同名 golden 行为等价 | 9 个同名用例逐步骤深度相等（仅版本 / 约束清单 / 路径 / requestId 不同） | `t32-golden.js`（T-32-06） |
| 0.2 期望无 HP 旧约束名 | `HpNonNegative`/`EnemyHpNonNegative`/`MonsterHpNonNegative` 0 处；`E_INVARIANT` 仅 `quest-bad-reward`（真不变量） | `t32-golden.js`（T-32-02） |
| Rider 插件 `./gradlew test buildPlugin` | **22/22**（`Syntax02Test` 10 用例） | `data/r3/rm34-gradle-test.txt` |
| 0.2 单文件规范 | SPEC-VERSION 0.2 + 卷 A 增补 + 卷 B v0.1 逐字内嵌（逐字比较一致） | `t35-release.js`（T-35-01/02） |
| 发布包 | `PACK PASS` + `PACK SMOKE`；MANIFEST `filesDigest` 可复算；zip 条目 = 文件数 + MANIFEST | `data/r3/rm35-pack.txt`、`data/r3/rm35-summary.json` |
| 文档门禁 | `check-doc-links` 0 断链、`scan-no-game-terms` 0 命中 | `data/r3/rm35-summary.json` |

**Gate R3 判据**：0.2 规范版本内部发布（本文件 + 单文件规范）＝达成；旧 0.1 套件仍可复跑（20/20）＝达成；迁移清单全部关闭（示例 / golden / 文档·演示·插件样本 / 关键字工具四行均关闭，见规范 §A.5）＝达成。

## 5. 已知限制与残余

| 项 | 说明 |
|---|---|
| 0.2 默认关闭 | 默认语言版本仍是 0.1（`languageVersion: "0.9-r1"`）；0.2 需显式 `--lang 0.2` / `CHALK_LANG=0.2` / `createHost({lang:'0.2'})`。切换默认值是后续版本决定 |
| 0.2 内部发布口径 | 0.x 期间不得称 1.0 / 正式发布 / 已发布；产品版本 0.2 为内部发布（R3 收口） |
| J3 离线重标工具 | 归 R5/RM-52；0.2 不提供。0.1 档在 0.2 下一律 `E_SAVE_FORMAT`，语义已变档不自动迁移 |
| 条件形态 | 一期只比较型 `a op b`；无 `AND/OR` 复合条件、无 `CASE`、无 `OR`、无 `EXISTS/IN` 条件；`IF` 不可出现在 `EFFECTS` / `WHERE` / `CONSTRAINT` / `SELECT` / 模板体 |
| 边界函数 | 仅 `Int` 数值；`lo > hi` 不报错（结果 `hi`）；无字面量静态检查；`MAX/MIN` 非 2 参沿用 `E_SEM_AGG_POSITION`（不改 0.1 契约） |
| 平台与工具 | 仅在 Windows 10 + Node 22 实测（LIM-12）；Rider 插件不进 `run-all`，由 Gradle 独立验证；`dist/` 发布产物不入库（可复跑 `scripts/package-release.js` 重建） |
| 历史 0.1 限制 | 见 [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) §4（LIM-01…LIM-12）与 v0.1 规范 §21；0.2 未撤销其中任何一项 |

## 6. 证据索引

| 内容 | 位置 |
|---|---|
| 0.2 单文件规范 | [spec/CHALK-SPEC-v0.2.md](spec/CHALK-SPEC-v0.2.md) |
| 0.2 增量定稿（R1） | [0.2/13-SPEC-0.2-DRAFT.md](0.2/13-SPEC-0.2-DRAFT.md) |
| 决策清单 DEC-01…23 | [0.2/11-DECISIONS.md](0.2/11-DECISIONS.md) |
| 路线图与 Gate R3 | [0.2/10-ROADMAP.md](0.2/10-ROADMAP.md) |
| 0.2 迁移示例台账 | [examples-v0.2/README.md](../examples-v0.2/README.md) |
| 0.2 测试套件说明 | [tests-v0.2/README.md](../tests-v0.2/README.md) |
| 表达成本对照（09） | [0.2/09-EXPRESSION-COST.md](0.2/09-EXPRESSION-COST.md) |
| R2 证据（主干 0.2 + 09 回填） | [0.2/data/r2/README.md](0.2/data/r2/README.md) |
| R3 证据（RM-31…35） | [0.2/data/r3/README.md](0.2/data/r3/README.md)（含 `rm35-summary.json`、`rm35-pack.txt`、`rm35-v02-suite.txt`、`rm35-v01-full-reg.txt`、`rm35-landing-map.md`） |
| Rider 插件 0.2.1 | [plugins/rider-chalk/README.md](../plugins/rider-chalk/README.md) |
| 版本口径 | [VERSIONING.md](VERSIONING.md) |
| 0.1 基线版本说明 | [RELEASE-NOTES-v0.1.md](RELEASE-NOTES-v0.1.md) |
