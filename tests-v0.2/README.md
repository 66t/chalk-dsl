# tests-v0.2 — CHALK 0.2 版本测试套件

独立于 0.1 的 `tests/`（0.1 套件与冻结面不动，门槛 G-0.1；本目录由 R2/RM-21 建立，见 [13 §7](../docs/0.2/13-SPEC-0.2-DRAFT.md)）。

## 运行

```bash
node tests-v0.2/run.js            # 套件全量（含 T-32 调用 0.2 golden、T-33 调 0.2 边界演示、T-35 调发布包脚本）；退出码 0 = 全过；1 = 有失败
node tests-v0.2/golden/run.js     # 只跑 0.2 golden（固定输入 + 固定期望，双跑字节一致）
node tests-v0.2/golden/run.js --update   # 仅在有意变更 0.2 golden 基线时重生成期望
```

0.1 套件仍由 `node scripts/run-all.js --with-verify` 跑（20/20）；0.1 的 `tests/golden/` 是冻结基线，与本目录的 `golden/` 互不影响。

## 套件清单（编号与 13 §7 测试骨架对应；编号定稿不改号，新增用例用递增号）

| 套件 | 文件 | 覆盖 | 状态 |
|---|---|---|---|
| **T-14** 版本策略（S-VER） | `t14-version.js` | T-14-01（J1）、T-14-03（不自动迁移）、T-14-04（新写档与回显一致）、T-14-05（反向格）、T-14-06（版本选择入口，R2 增补） | R2/RM-21 已建（18 用例） |
| **T-06** 条件糖（S-06） | `t06-cond.js` | T-06-01…11 + T-06-12 组合样本（12 用例，含嵌套/否定安全/重排/诊断） | R2/RM-22 已建（12/12） |
| **T-07** 边界函数（S-07） | `t07-boundary.js` | T-07-01…11（16 用例：MAX/MIN/CLAMP、位置、元数/类型、聚合契约、HP 上下限、MP 守卫、护盾、金币/封顶） | R2/RM-23 已建（16/16） |
| **T-31** 示例迁移（R3/RM-31） | `t31-examples.js` | T-31-01…09（9 用例）：8 套 `examples-v0.2/` 装载校验、迁移台账、battle/card/pokemon/dnd 的 IF/ELSE 等价与 CLAMP 钳 0、quest/buy-item/mud 行为不变、tictactoe 新游戏接入、0.1 门控 | R3/RM-31 已建（9/9） |
| **T-32** golden 期望迁移（R3/RM-32） | `t32-golden.js`（驱动 `golden/run.js`） | T-32-01…08（8 用例）：0.2 golden 13 用例 / 127 步全过且双跑一致；防回滚守卫（无 HP 旧约束名、`E_INVARIANT` 仅 `quest-bad-reward`）；battle/card/pokemon 溢出钳 0 期望；0.1↔0.2 同名 9 用例逐步骤等价；0.1 golden 10 文件归档保留；tictactoe golden | R3/RM-32 已建（8/8） |
| **T-33** 文档/演示/插件样本同步（R3/RM-33） | `t33-docs.js` | T-33-01…07（7 用例）：0.1 文档「0.2 版本注记」（教程/书/手册）且原文保留；插件样本 `chalk-demo/battle` 迁移 0.2（0.2 valid rules 7 / constraints 0；0.1 被拒 `E_PARSE_EXPECTED`）；`scripts/demo-boundary-02.js` 7 步 / 47 断言；`demo-three-cases.js` 保留 48 步 / 291 断言；落点映射 | R3/RM-33 已建（7/7） |
| **T-35** 0.2 发布校验（R3/RM-35） | `t35-release.js` | T-35-01…08（8 用例）：v0.2 单文件规范（卷 A 条款 + 卷 B v0.1 逐字内嵌）；`RELEASE-NOTES-v0.2.md` 口径与迁移指南；发布包 `scripts/package-release.js`（`--out <tmp> --no-smoke` → MANIFEST/`filesDigest`/zip 条目）；包内 0.1/0.2 validate + 0.2 边界演示；版本口径与状态同步；0.1 冻结面保持；R3 证据与 Gate R3 | R3/RM-35 已建（8/8） |

T-14-02（J3 离线重标）归 R5/RM-52，不在本套件。

## 语言版本选择（13 §5.1；实现见 `src/core/lang.js`）

| 入口 | 写法 | 默认 |
|---|---|---|
| CLI 旗标 | `--lang 0.2` | 不传即 0.1 |
| 环境变量 | `CHALK_LANG=0.2` | 不设即 0.1 |
| Host API | `createHost({ lang: '0.2' })` | 不传即 0.1 |

一个进程只运行一个语言版本（DEC-16：J2 双版本并存不做）。未知版本值 → `E_ARG_TYPE`（不支持的语言版本）。
0.1 套件不设任何版本入口，恒走 0.1（`languageVersion = "0.9-r1"`；0.2 为 `"0.2"`）。

## 夹具与临时目录

- `fixtures/base/`：0.1 语法子集的最小可执行模型（`Slot` 静态表 + `Bag` 存档表 + `take` 命令），0.1/0.2 引擎均可装载——T-14 用它生成 0.1 档与 0.2 档做跨版本契约测试。
- `lib/harness.js`：CLI 子进程调用（删除调用方的 `CHALK_LANG`，每个用例显式声明语言版本）+ 临时目录。
- `golden/`：0.2 黄金集（R3/RM-32）——`cases.json`（13 用例固定输入：7 套迁移示例 + 3 个溢出钳 0 对照 + 井字棋新游戏）、`run.js`（`lang='0.2'` 双跑 + 固定期望比对）、`expected/<id>.json`（13 份规范化转录，`languageVersion="0.2"`）；与 0.1 的 `tests/golden/` 同构但独立，0.1 golden 归档保留不动（DEC-04）。落点映射见 `docs/0.2/data/r3/rm32-landing-map.md`。
- `fixtures/golden/`：0.2 golden 专用内容包夹具（`card-overflow.chalkc`：Fireball 9 伤打 5 HP，对应 0.1 `tests/examples/run.js:174` 的临时内容，0.2 下应钳 0 提交）。
- `examples-v0.2/`：0.2 迁移示例（7 套 + 井字棋新游戏），T-31 直接以 Host API（`createHost({lang:'0.2'})`）打开并断言；0.1 的 `examples/` 保持冻结。
- 文档/演示/插件样本（R3/RM-33，T-33）：`t33-docs.js` 读 `docs/CHALK-TUTORIAL.md`、`docs/CHALK-BOOK.md`、`docs/manual/index.html` 的「0.2 版本注记」并用 CLI 子进程校验 `plugins/rider-chalk/samples/chalk-demo/battle/system.chalk`；子进程跑 `scripts/demo-boundary-02.js`（0.2 边界演示）与 `scripts/demo-three-cases.js`（0.1 基线，48 步 / 291 断言）。落点映射见 `docs/0.2/data/r3/rm33-landing-map.md`。
- 0.2 发布校验（R3/RM-35，T-35）：`t35-release.js` 读 `docs/spec/CHALK-SPEC-v0.2.md`（卷 A / 卷 B 逐字内嵌）、`docs/RELEASE-NOTES-v0.2.md`、`docs/VERSIONING.md`、`docs/0.2/10-ROADMAP.md`、`docs/0.2/data/r3/`，并在 `tests-v0.2/.tmp-*` 中运行 `scripts/package-release.js --out <tmp>/chalk-0.2.0 --no-smoke` 后校验 MANIFEST、zip 与包内 CLI 冒烟。
- 临时目录 `tests-v0.2/.tmp-*` 每次运行后清理；`.gitignore` 兜底。
