# tests-v0.3 — CHALK 0.3 版本测试套件

独立于 0.1 的 `tests/` 与 0.2 的 `tests-v0.2/`（0.1 / 0.2 冻结面与套件不动，DEC-04；本目录由 R4/RM-42 建立，R4-5 增 T-41 发布校验，R4 后续增 T-42 发布包校验（0.3 内部发布）；见 [15 S-08 草案 §8](../docs/0.2/15-SPEC-0.3-S08-DRAFT.md)、[14 R4 立项书](../docs/0.2/14-R4-METAPROG-CHARTER.md)、[0.3 发布证据](../docs/0.2/data/release-0.3/README.md) 与 [0.3 版本说明](../docs/RELEASE-NOTES-v0.3.md)）。

## 运行

```bash
node tests-v0.3/run.js            # 套件全量（T-40 12 + T-41 6 + T-42 8 = 26 用例）；退出码 0 = 全过；1 = 有失败
```

0.1 套件仍由 `node scripts/run-all.js --with-verify` 跑（20/20）；0.2 套件仍由 `node tests-v0.2/run.js` 跑（78/78）；两者不受本目录影响。

## 套件清单（编号与 15 §8 测试骨架对应；编号定稿不改号，新增用例用递增号）

| 套件 | 文件 | 覆盖 | 状态 |
|---|---|---|---|
| **T-40** 结构化字段块实参（S-08，0.3） | `t40-fieldblock.js` | T-40-01…12（12 用例）：语法正例与列序/键、`KEY(a,b)` 与 `PRIMARY KEY` 及混写、`SAVE TABLE` 生成与存档/加载/重放、多次 `APPLY` 与多实参/卫生序号、嵌套转发与「块只解析一次」白盒、AST `FieldBlock` 与无字符串拼接/二次解析、参数形态错误（`E_TEMPLATE_ARG`/`E_PARSE_EXPECTED`）、限制边界（64/65、200/201、2000/2001、16/17、环）、语义错误透出与 span/related、版本门控（0.3 通过、0.1/0.2 拒绝，消息含 `--lang 0.3` 与当前版本）、I1–I5 统一识别（规则/否定分层/视图/约束回滚/操作命令/宿主信封/`prove`/计数）、确定性与手写表等价 | R4-3 已建（12/12） |
| **T-41** 规范收口与发布校验（0.3，R4-5） | `t41-release.js` | T-41-01…06（6 用例）：`CHALK-SPEC-v0.3.md` 单文件（头部标记 + 卷 B 与 v0.2 逐字相等）、卷 A 条款要点（S-08-01…06 / 0 新错误码 / J1+J3 / T-40·T-41 互查）、`RELEASE-NOTES-v0.3.md`（内部版本口径、章节、链接）、版本口径与状态同步（VERSIONING/README/docs README/0.2 README/ROADMAP/14/15/GOALS/data r4、cli 用法 `--lang <0.1\|0.2\|0.3\|0.4>`、默认仍 0.1；CLI 三快修：explain 文本渲染、未知旗标拒绝、`--lang` 版本门控提示）、0.1/0.2 冻结面保持、Gate R4 证据（`rm42-summary.json` gateR4、14 §8.1 全勾、路线图达成判定） | R4-5 已建（6/6） |
| **T-42** 0.3 发布包与发布校验（R4 后续：0.3 内部发布） | `t42-package.js` | T-42-01…08（8 用例）：`RELEASE-NOTES-v0.3.md` 内部发布口径（内部版本 / 未对外发布 / 不是 1.0 / 不是正式发布）与链接；发布包 `scripts/package-release-03.js --out <tmp> --no-smoke --json`（MANIFEST schema/版本/`languageVersions`/`layout`/`verify`/逐文件 SHA-256/`filesDigest` 重算/必含与排除（自包含 docs 全量 + tests-r5 + prototypes；不含 docs/audit）/zip 条目 = 文件数 + MANIFEST）；包内冒烟（0.1 / 0.2 / 0.3 validate + 0.3 `execute take` `Bag.count 2→1` + `demo-boundary-02`；包内 `check-doc-links` 0 断链、`docs/manual/workbench.html` 在位、包内 0.3 核心套件 18/18）；打包脚本 CLI（`--help`、`PACK PASS` + `PACK SMOKE` 10 步（含包内 0.2 78/78、R5 34/34、0.3 核心 18/18、文档链接、手册页）、拒绝覆盖非本脚本产物目录）；版本口径与状态同步（`VERSIONING` §9、README / docs README / 0.2 README / ROADMAP / GOALS / `RELEASE-NOTES-v0.4`、默认仍 0.1）；0.1/0.2 冻结面保持（164 条款、卷 B 逐字、`package-release.js` 不含 0.3、104 错误码）；0.2 发布物料可复建（`chalk-0.2.0`、`available 0.1/0.2`）；证据 `data/release-0.3/`（`rel03-summary.json` 记 26/26、78/78、20/20、34/34 与 `packageSelfCheck`） | R4 后续已建（8/8） |

## 语言版本选择（实现见 `src/core/lang.js`）

| 入口 | 写法 | 默认 |
|---|---|---|
| CLI 旗标 | `--lang 0.3` | 不传即 0.1 |
| 环境变量 | `CHALK_LANG=0.3` | 不设即 0.1 |
| Host API | `createHost({ lang: '0.3' })` | 不传即 0.1 |

一个进程只运行一个语言版本（DEC-16：J2 双版本并存不做）。0.3 是 0.2 的超集（`languageVersion = "0.3"`），保留字沿用 `IF` / `ELSE`，不新增关键字。
0.1 套件不设任何版本入口，恒走 0.1（`"0.9-r1"`）；0.2 套件恒走 0.2（`"0.2"`）。

## 夹具与临时目录

- `fixtures/t40/syntax.chalk` + `syntax.chalkc`：T-40-01 最小正例（`TEMPLATE T($t, $f) BEGIN TABLE $t { $f } END` + `APPLY T(X, { id Int PRIMARY KEY, hp Int, atk Int });`，内容包 1 行）——0.3 下 validate/query 通过，0.1/0.2 下 `E_PARSE_EXPECTED`（T-40-10）。
- `fixtures/t40/base-block.chalk` + `base-block.chalkc`：T-40-03 / T-40-11 综合夹具——块模板生成静态表 `Hero`（`Stats`）与存档表 `Bag`（`BagTable`，`SAVE TABLE`）；规则 `Strong`（生成表派生）、`Weak`（对 `Strong` 取否定，分层 2）、视图 `HeroView`、约束 `BagNonNegative`、操作 `Take`/`Drain` 与命令 `take`/`drain`（`drain` 触发 `E_INVARIANT` 回滚）。
- `lib/harness.js`：CLI 子进程调用（删除调用方的 `CHALK_LANG`，每个用例显式声明语言版本）+ 临时目录；与 `tests-v0.2/lib/harness.js` 同构，临时目录根为 `tests-v0.3/`。
- 用例同时使用内存装载（`loadModel` + 内存 resolver，快速覆盖语法/展开/错误路径）与 CLI/宿主子进程（版本门控、存档流程、I1–I5 端到端）。
- 临时目录 `tests-v0.3/.tmp-*` 每次运行后清理；`.gitignore` 兜底。

## 证据

- `docs/0.2/data/release-0.3/rel03-v03-suite.txt`：`node tests-v0.3/run.js` 全量输出（**26/26**：T-40 12 + T-41 6 + T-42 8）；历史快照 `docs/0.2/data/r4/rm42-v03-suite.txt` 为 R4-5 时 18/18（T-40 12 + T-41 6）。
- `docs/0.2/data/release-0.3/`：[README.md](../docs/0.2/data/release-0.3/README.md)（`rel03-summary.json`、`rel03-pack.txt`、`rel03-v02-suite.txt`、`rel03-v01-full-reg.txt`、`rel03-landing-map.md`）——0.3 发布包与控制台证据。
- `docs/0.2/data/r4/rm42-landing-map.md`：S-08 条款 ↔ T-40 用例 ↔ 实现点 ↔ 夹具/证据映射；§5 为 R4-5 规范收口与 T-41 落点。
- `docs/0.2/data/r4/rm42-summary.json`：R4 机器可读摘要（实现改动面、常量、套件与回归数字、`release` 与 `gateR4` 判据）。
