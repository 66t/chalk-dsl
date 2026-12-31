# tests-v0.3 — CHALK 0.3 版本测试套件

独立于 0.1 的 `tests/` 与 0.2 的 `tests-v0.2/`（0.1 / 0.2 冻结面与套件不动，DEC-04；本目录由 R4/RM-42 建立，见 [15 S-08 草案 §8](../docs/0.2/15-SPEC-0.3-S08-DRAFT.md) 与 [14 R4 立项书](../docs/0.2/14-R4-METAPROG-CHARTER.md)）。

## 运行

```bash
node tests-v0.3/run.js            # 套件全量（T-40-01…12）；退出码 0 = 全过；1 = 有失败
```

0.1 套件仍由 `node scripts/run-all.js --with-verify` 跑（20/20）；0.2 套件仍由 `node tests-v0.2/run.js` 跑（78/78）；两者不受本目录影响。

## 套件清单（编号与 15 §8 测试骨架对应；编号定稿不改号，新增用例用递增号）

| 套件 | 文件 | 覆盖 | 状态 |
|---|---|---|---|
| **T-40** 结构化字段块实参（S-08，0.3） | `t40-fieldblock.js` | T-40-01…12（12 用例）：语法正例与列序/键、`KEY(a,b)` 与 `PRIMARY KEY` 及混写、`SAVE TABLE` 生成与存档/加载/重放、多次 `APPLY` 与多实参/卫生序号、嵌套转发与「块只解析一次」白盒、AST `FieldBlock` 与无字符串拼接/二次解析、参数形态错误（`E_TEMPLATE_ARG`/`E_PARSE_EXPECTED`）、限制边界（64/65、200/201、2000/2001、16/17、环）、语义错误透出与 span/related、版本门控（0.3 通过、0.1/0.2 拒绝）、I1–I5 统一识别（规则/否定分层/视图/约束回滚/操作命令/宿主信封/`prove`/计数）、确定性与手写表等价 | R4-3 已建（12/12） |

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

- `docs/0.2/data/r4/rm42-v03-suite.txt`：`node tests-v0.3/run.js` 全量输出（12/12）。
- `docs/0.2/data/r4/rm42-landing-map.md`：S-08 条款 ↔ T-40 用例 ↔ 实现点 ↔ 夹具/证据映射。
- `docs/0.2/data/r4/rm42-summary.json`：R4 机器可读摘要（实现改动面、常量、套件与回归数字）。
