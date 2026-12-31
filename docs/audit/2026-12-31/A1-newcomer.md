# A1 新人上手审计报告（第一次接触 CHALK 的外部使用者）

审计日期：2026-12-31　审计人：独立审计智能体 A1
口径：产品 0.3（内部发布），语言版本 `0.1`（默认）/`0.2`/`0.3`/`0.4`。
模型文件保留在 `C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/`（未删除，供复查）：`system.chalk`、`content.chalkc`、`save-after-irrigate.json`、`save-fresh.json`，以及负例探针 `system-nokey.chalk`、`system-twokey.chalk`、`system-emptyblock.chalk`、`system-identarg.chalk`、`system-if.chalk`（+ `content-if.chalkc`）、`system-ex81.chalk`（+ `content-ex81.chalkc`）、`system-spec-example.chalk`、`content-bad.chalkc`、`content-empty.chalkc`。

## 结论（3–5 句）

0.3 的字段块实参本身可用、文档（`docs/RELEASE-NOTES-v0.3.md` §3.2 与 `docs/spec/CHALK-SPEC-v0.3.md` 卷 A A.2.4）给出的写法第一次就写对了，我自建的温室培育模型在修正路径问题后第 2 轮 `validate` 通过，随后 `query`、`explain`、`run --dry-run`、`run --execute --save-out`、`save`、`load`、`replay`、`save verify`、`save inspect` 全部实跑通过（0.3 自身错误也都能给出中文可读定位）。
但新人路径上有三处真实卡点：教程里可照抄的 5 条示例命令全部因配套示例已迁 0.2 而失败；默认 0.1 下写 0.3 模板的报错是 `E_PARSE_EXPECTED: 期望列类型，实际 '}'`，定位在模板体内，完全看不出是"没加 `--lang 0.3`"；`explain` 子命令对可用命令打印 `available: undefined -> undefined`（`src/cli.js:221` 的渲染缺陷）。
文档口径对新人高度不友好：教程与书都是 0.1 口径且全文 0 次出现 `--lang`/`CHALK_LANG`，没有 `examples-v0.3`，0.3 唯一的完整模型在 `tests-v0.3/fixtures/t40/`，而 README 头部同时挂着 0.3 发布、0.2 方向、0.1 教程三套"现行"叙事。
范围内未发现阻断 0.3 主流程的 P0 缺陷；P1 集中在"照教程跑不通"和"忘加 `--lang` 时误导性报错"。

## 我实际做了什么（命令 + 结果摘要）

1. 只读文档：`README.md`（1–210 行）、`docs/CHALK-TUTORIAL.md`（全 963 行）、`docs/CHALK-BOOK.md`（前言/目录/相关章节）、`docs/spec/CHALK-SPEC-v0.3.md`（卷 A A.1–A.9 第 1–320 行；卷 B 0.2 增补 S-06/S-07 第 381–500 行；卷 B v0.1 第 657–906 行）、`docs/ERROR-CODES.md`、`docs/RELEASE-NOTES-v0.3.md`、`docs/VERSIONING.md`、`docs/README.md`，以及 `node src/cli.js --help`。在看到自己的第一个 `validate` 通过前，未打开 `examples/`、`examples-v0.2/`、`tests*/fixtures/` 里的 CHALK 代码。
2. 自写模型（题材：温室苗床培育，非仓库现有题材），位于 `C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/`：
   - `system.chalk`：`MODULE main`；`ENUM Stage`；静态表 `Species`；`TEMPLATE BedTable($name, $fields) BEGIN SAVE TABLE $name { $fields } END`；两次 `APPLY` 传字段块生成 `DripBed`（带 `light_hours`）与 `SoilBed`（带 `ph`），共 3 张表；`VIEW MoistureGap`（JOIN 生成表与 `Species`）；`RULE NeedsWater(plot)`、`RULE ReadyToHarvest(plot)`；`CONSTRAINT MoistureOverflow`（位置绑定 `DripBed(_, sp, m, _)`）；`OPERATION Irrigate(plot, amount)`（`WHERE new_m = CLAMP(m + amount, 0, hi)`，`EFFECTS set DripBed(plot) { moisture = new_m }`）；`COMMAND irrigate(plot: Int, amount: Int) -> Irrigate(plot, amount)`。
   - `content.chalkc`：`Species` 2 行、`DripBed` 2 行、`SoilBed` 1 行。
3. 轮次记录（从开始到首次 `validate` 通过）：
   - 第 1 轮：`node src/cli.js validate --lang 0.3 --system "C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/system.chalk" --content ".../content.chalkc"`（在仓库根执行）→ `ERROR E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区: C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/system.chalk`，EXIT=1。修法：加 `--root C:/Users/pc/AppData/Local/Temp/chalk-audit/a1` 并改用相对路径。
   - 第 2 轮：`node src/cli.js validate --lang 0.3 --root <同上目录> --system system.chalk --content content.chalkc` → `valid: true`，`tables: static=1, save=2; rules=2/2; constraints=1; operations=1; commands=1; strata=1`，`contentPack: greenhouse v1`，EXIT=0。**共 2 轮**；0.3 语法本身一次通过（照 `RELEASE-NOTES-v0.3.md` §3.2 写的模板与 `APPLY`）。
   - 首次通过前的完整报错清单（仅 1 条）：`ERROR E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区: C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/system.chalk`；修法：`--root` 指向模型所在目录并改用相对路径。卡点本身与 0.3 语法无关，而是"装载根默认 cwd"这条规则只写在 `--help` 末尾的公共选项里，教程正文和 §15 速查都没提。
   - 另一个隐性卡点（首次通过后才复现）：同一模型不加 `--lang` 时会得到 `ERROR E_PARSE_EXPECTED: 期望列类型，实际 '}'`（见 P1-2）。我因为事先读过 `RELEASE-NOTES-v0.3.md` 才没有漏掉 `--lang 0.3`；如果只读 `README.md` 快速开始或教程，几乎不可能第一次就想到加它，因为这两处的全部示例命令都不带任何版本参数。
4. 后续实跑（均加 `--lang 0.3 --root <同上目录>`）：
   - `objects` → 10 个对象，`[save-table] DripBed - 4 列 · KEY(plot_id)`、`[save-table] SoilBed - 4 列 · KEY(plot_id)`，说明块内 `PRIMARY KEY` 生成的键与列序被正确识别。
   - `query`：`SELECT * FROM MoistureGap ORDER BY plot_id ASC` → 2 行（`1 | "Fern" | 20 | 30`、`2 | "Orchid" | 55 | 40`）；`SELECT * FROM NeedsWater ORDER BY plot ASC` → `1`；`SELECT * FROM ReadyToHarvest ORDER BY plot ASC` → `1`。
   - `explain --command irrigate --args '{"plot":1,"amount":100}'` → `available: undefined -> undefined`（EXIT=0）；加 `--json` → `data: {available: true, bindings: {hi:80, m:20, sp:1}, wouldDrawRng: false}`（见发现 P1-3）。
   - `explain ... '{"plot":99,"amount":10}'` → `UNAVAILABLE (DripBed(plot, sp, m, _))`，EXIT=2；`--json` 给出 `failedStage: "requires"`、`failedGoal`。
   - `run --command irrigate --args '{"plot":1,"amount":100}' --dry-run` → `available: irrigate -> Irrigate`，`bindings: {"hi":80,"m":20,"sp":1}`。
   - `run ... --execute --save-out save-after-irrigate.json` → `committed: irrigate -> Irrigate revision 0 -> 1`，`~ DripBed[1]: moisture: 20 -> 80`（`CLAMP(20+100,0,80)` 生效），`saved: save-after-irrigate.json checksum=fnv1a:f7977853 revision=1`。
   - `query --save-in save-after-irrigate.json` → `1 | 1 | 80 | 48`，`rows: 2/2 revision=1`（不带 `--save-in` 时仍是 `20`、`revision=0`，见"有效的部分"说明）。
   - `save --out save-fresh.json` → `saved: save-fresh.json`，`revision=0 checksum=fnv1a:aecf18e7 formatVersion=1`。
   - `load --save save-after-irrigate.json` → `loaded: ... instance=inst_2 revision=1`，`tables: {"DripBed":2,"SoilBed":1} actionLog=1`；`replay` → `replay ok: steps=1 revision=1 rng=0->0`；`save verify` → `valid: true, checksumOk: true, contractOk: true, invariantsOk: true`；`save inspect` → `languageVersion: "0.3"`、`revision: 1`。
5. 版本门控探针（同一 `system.chalk`）：
   - 不带 `--lang`（默认 0.1）→ `ERROR E_PARSE_EXPECTED: 期望列类型，实际 '}'`，EXIT=1；`--json` 诊断 `line: 18, col: 5, file: "system.chalk", phase: "load", related: []`。
   - `--lang 0.2` → 同一条报错。
   - `--lang 0.4` → `valid: true`（0.4 ⊇ 0.3，实测）。
   - `CHALK_LANG=0.3 node src/cli.js validate --root <目录> --system system.chalk --content content.chalkc` → `valid: true`。
   - `validate --json` 的 `summary.languageVersion` 为 `"0.3"`；`save-after-irrigate.json` 中 `"languageVersion":"0.3"`。
6. 0.3 负例探针（均 `--lang 0.3`）：
   - 内容违反约束（`DripBed` 第 1 行 moisture 改 90）→ `ERROR E_CONTENT_INVARIANT: 约束违反: MoistureOverflow`，EXIT=1。
   - 块内无键 → `ERROR E_SEM_NO_KEY: 模板 BedTable 展开产物: 表 BadBed 必须声明 PRIMARY KEY 或 KEY(...)`；`related` 含 `expansion` 与 `template-decl`。
   - 块内 `PRIMARY KEY` 与 `KEY(plot_id)` 并存 → `ERROR E_SEM_DUPLICATE: 表 TwoKey 在 R1 只允许一个功能键`；`line: 5, col: 65`，`related: []`（见发现 P2-8）。
   - 空块 `{}` → `ERROR E_PARSE_EXPECTED: 字段块至少需要一个字段或 KEY`。
   - 字段位传标识符 → `ERROR E_TEMPLATE_ARG: 模板参数 $fields 在表字段位置需要字段块实参，实际是标识符`。
   - 规格 A.2.4 示例原文（`docs/spec/CHALK-SPEC-v0.3.md` 第 94–103 行）配空内容包，`--lang 0.3` → `valid: true`（`static=2`）。
7. 0.3 ⊇ 0.2 探针：`system-if.chalk` 同时用字段块模板与 0.2 的 `IF / ELSE IF / ELSE`，`--lang 0.3` → `valid: true`，`rules=3/1`（三分支脱糖为 3 条规则）；`SELECT * FROM Status` → `1|2`、`2|1`、`3|0`。
8. 教程可信度探针：练习 8.1 的 `Hero(id: hero, sealed: 1)`（命名绑定里放字面量）在 `--lang 0.3` 下 `valid: true`，`SELECT * FROM IsSealed` → `2`。
9. 教程/书/示例命令照抄复跑（未改仓库任何文件）：
   - `node src/cli.js validate --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk --content .../battle/content.chalkc`（教程 §13.3 第 782–784 行原文）→ `ERROR E_PARSE_EXPECTED: 期望规则目标（原子、EXISTS、IN 或比较）`，EXIT=1；加 `--lang 0.2` → `valid: true`，`rules=7/5`。
   - 教程 §11.4 第 641–646 行的 `run ... --dry-run` 原文 → 同一 `E_PARSE_EXPECTED`；加 `--lang 0.2` → `available: use_skill -> UseSkill`，EXIT=0。
   - 教程第 1 案例 `plugins/rider-chalk/samples/chalk-demo/system.chalk` 默认 0.1 → `valid: true`（这个没坏）。
   - 仓库 `src/`、`workbench/` 中 `grep -rn "annotations"` 零命中。
10. 首次 `validate` 通过之后才查看的对照材料：`tests-v0.3/fixtures/t40/syntax.chalk`、`base-block.chalk`、`base-block.chalkc`、`examples-v0.2/README.md`（及 `examples-v0.2/` 下 `TEMPLATE|APPLY|--lang` 检索：零命中 `TEMPLATE/APPLY`）；确认无 `examples-v0.3/` 目录；`dist/` 下只有 `chalk-0.2.0`（0.3 发布包未入库，是否可由脚本重建未验证）。
11. 仓库洁净：全部临时文件只在 `C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/`；中途一次误重定向产生的仓库根 `out.txt` 已当场删除，收尾 `git status --porcelain` 为空。

## 发现（P0/P1/P2，每条：现象、证据（命令+输出片段）、依据、建议）

### P0

无。0.3 的 `validate` → `run`/`execute` → `query` → `save` 主链路按文档写法全部走通。

### P1

**P1-1 教程中"可照抄执行"的示例命令全部失败（示例已迁 0.2，命令未加 `--lang 0.2`）**
- 现象：`docs/CHALK-TUTORIAL.md` §11.4（第 640–658 行）与 §13.3（第 780–799 行）共 5 条 `validate`/`query`/`run` 命令，照原文在仓库根执行全部 EXIT=1。
- 证据：`node src/cli.js validate --system plugins/rider-chalk/samples/chalk-demo/battle/system.chalk --content plugins/rider-chalk/samples/chalk-demo/battle/content.chalkc` → `ERROR E_PARSE_EXPECTED: 期望规则目标（原子、EXISTS、IN 或比较）`；`run ... --command use_skill --args '{"battle":1,"actor":1,"target":2,"skill":1}' --dry-run` → 同一报错。分别补 `--lang 0.2` 后 → `valid: true`（`rules=7/5`）与 `available: use_skill -> UseSkill`。样本文件第 13 行自述"本示例已按 0.2 迁移"。
- 依据：教程第 7 行只说"配套示例已按 0.2 迁移（`IF/ELSE` + `CLAMP`）"，未说明命令需加 `--lang 0.2`，且教程全文（`grep -n -- "--lang" docs/CHALK-TUTORIAL.md`）零命中；默认 `0.1` 是文档自己声明的。
- 建议：把 §11.4/§13.3 的命令改为 `--lang 0.2`（或改为指向 0.1 冻结原文 `examples/battle/`），并在第 7 行注记里明确写"照抄下面命令需加 `--lang 0.2`，否则默认 0.1 会报 `E_PARSE_EXPECTED`"。

**P1-2 默认 0.1 下写 0.3 模型的报错不可诊断，定位还在模板体内**
- 现象：同一个 `system.chalk`，忘记 `--lang 0.3` 时报 `E_PARSE_EXPECTED`，指向模板体 `$fields`（第 18 行），消息是"期望列类型"。
- 证据：`node src/cli.js validate --root <目录> --system system.chalk --content content.chalkc` → `ERROR E_PARSE_EXPECTED: 期望列类型，实际 '}'`；`--json` 诊断 `line: 18, col: 5, related: []`。第 18 行是 `    $fields`；真正原因在 `APPLY BedTable(DripBed, {...})` 与版本门控。`--lang 0.2` 同样报错；`--lang 0.3` 通过；`--lang 0.4` 也通过。`docs/spec/CHALK-SPEC-v0.3.md` §A.5.2 第 157 行把这条列为"现状不变（版本门控反证）"的预期行为，但没有任何提示字段。
- 依据：文档已提前写清"默认 0.1、0.3 必须 `--lang 0.3`"（`README.md:7`、`docs/RELEASE-NOTES-v0.3.md:10` 与 §3.1 第 85–91 行）；但 `docs/CHALK-TUTORIAL.md` 与 `docs/CHALK-BOOK.md` 全文零次提到 `--lang`/`CHALK_LANG`，`docs/CHALK-TUTORIAL.md` §15 CLI 速查（第 862–889 行）也没有版本选项。新人按教程习惯敲命令必然踩中，而报错文字（"期望列类型"）把人引向模板语法。
- 建议：在 `src/core/parser.js` 该路径（或 `src/cli.js` 的错误渲染）对 0.1/0.2 下解析到 `TABLE $t { $fields }` / `APPLY ... {` 时，追加 hint："字段块实参是 0.3 语法，请加 `--lang 0.3`（当前语言版本 0.1）"；至少让 CLI 在 `ERROR` 行后打印"当前语言版本：0.1（默认）"；同时在教程 §2/§15 加版本选择与 `CHALK_LANG` 说明。

**P1-3 `explain` 子命令文本输出把"可用"命令渲染成 `available: undefined -> undefined`**
- 现象：`explain` 对可用命令的文本输出只有一行 `available: undefined -> undefined`，看起来像引擎坏了；同一请求的 `--json` 是正常的。
- 证据：`node src/cli.js explain --lang 0.3 --root <目录> --system system.chalk --content content.chalkc --command irrigate --args '{"plot":1,"amount":100}'` → `available: undefined -> undefined`（EXIT=0）；`--json` → `"data": {"available": true, "bindings": {"hi":80,"m":20,"sp":1}, "wouldDrawRng": false}`。对照：同一命令 `run --dry-run` 输出 `available: irrigate -> Irrigate` 正常。源码：`src/cli.js:221` 打印 `env.data.command` / `env.data.operation`，而 `analyze.explainUnavailable` 的成功信封没有这两个字段；`run --dry-run` 的渲染在 `src/cli.js:198` 用的是另一套 data 形状。
- 依据：`node src/cli.js --help` 第 24 行把 `explain` 列为正式命令；教程 §15（第 883–884 行）推荐"解释一条命令为什么可用/不可用"；`docs/CHALK-BOOK.md` §7.7 也指向 `analyze.explainUnavailable`。这是新人排查"为什么不能做"的第一入口。
- 建议：`src/cli.js:221` 改为打印 `available: true` 加 `bindings`（与 `--json` 同源），或让 Host 在成功信封补 `command`/`operation`；并把 P1-3 加一条 CLI 文本输出断言，防止 `undefined` 回归。

**P1-4 新人没有一条"现在该看哪版、从哪写起"的清晰路径：三套"现行"叙事并存**
- 现象：`README.md` 标题写"0.3 内部发布"，紧接着第 5 行写"现行 0.2 方向与目标见 `docs/CHALK-0.2-GOALS.md`"；第 150 行"文档导览"第一条仍是 `docs/CHALK-0.2-GOALS.md`；第 190 行章节名仍是"下一步：0.2（2026-12-30 方向校正后，rev.2 元编程轴）"；`docs/README.md` §0 仍是"现在只读这三篇（0.2 方向）"。教程封面（第 12 行）"语言版本：CHALK 0.1（开发基线）"，书封面（第 8 行）"适用规范：CHALK v0.1"。0.3 面向使用者的材料只有 `docs/RELEASE-NOTES-v0.3.md` §3.2 的 10 行片段（只有模板与两条 `APPLY`，没有内容包、没有操作/命令、没有下次怎么跑）；仓库无 `examples-v0.3/`；唯一完整可跑的 0.3 模型在 `tests-v0.3/fixtures/t40/base-block.chalk`（12 个 T-40 用例的测试夹具，不是示例）。`docs/README.md` §1"下一步主轴"一格还写着"0.3 规范内部收口、未对外发布，默认仍 0.1、产品版本仍 0.2 内部发布"，与同页下方"0.3 发布包（2026-12-31）：已完成（0.3 内部发布）"直接冲突。
- 证据：`grep -n -- "--lang" docs/CHALK-TUTORIAL.md` 零命中；`grep -n "0\.3" docs/CHALK-TUTORIAL.md` 仅命中"10.3"小节号；`ls -d examples*` 只有 `examples`、`examples-v0.2`；`ls dist` 只有 `chalk-0.2.0`。
- 依据：`docs/VERSIONING.md` §1 与 §9 明确产品版本 0.3（内部发布）、0.4 未对外发布；`README.md` §快速开始（第 37–103 行）全是回归/打包/测试命令，没有任何一段"最小模型 → validate → run"的可运行示例，也没有指向 0.3 示例。
- 建议：在 `README.md` 顶部加 3–4 行"新手路径"（选版本 → 读写哪篇 → 跑哪个示例）；新建 `examples-v0.3/`（哪怕只需一个最小闭环：模板+字段块两张表+1 规则+1 操作+1 命令+`content.chalkc`，正好可复用 `tests-v0.3/fixtures/t40/base-block.chalk` 的思路但换成面向用户的题材）；把 `README.md:190` 与 `docs/README.md` §0/§1 的"现行 0.2"措辞收敛到 `VERSIONING.md` 的 0.3 口径。

### P2

**P2-5 教程 §12 把 `annotations.json` 说成"0.2 的扩展概念"，但已发布的 0.2/0.3 不读取它，还指向已作废的开发计划**
- 现象：`docs/CHALK-TUTORIAL.md:671`"本章属于 0.2 的扩展概念"、第 124 行"（0.2 概念，见第 12 章）"、第 963 行"想深入…读 `annotations.json` 与 [0.2 开发计划]"。实际 `src/`、`workbench/` 零引用 `annotations`；`docs/README.md` §0 已把旧 0.2 计划（含规则组合/sidecar 语义）判为作废并指向 `docs/CHALK-0.2-PLAN.md`（占位）。
- 依据：`docs/CHALK-0.2-FEEDBACK-ANALYSIS.md` 与 `docs/README.md`"已作废"清单；`examples-v0.2/` 全部示例无 sidecar 依赖。
- 建议：把 §12 标题/注记改为"旧 0.2 原型遗留下来的旁挂文件，0.1/0.2/0.3 解释器都不读取，也不是现行 0.2/0.3 的语义"，并删掉对 `CHALK-0.2-PLAN.md` 的下一步指向。

**P2-6 教程关键字表与运算符表停留在 0.1**
- 现象：`docs/CHALK-TUTORIAL.md` §14.4（第 840–849 行）列 48 个关键字，无 `IF`/`ELSE`；§14 也没有 `MAX`/`MIN`/`CLAMP` 标量函数、没有 `--lang`/`CHALK_LANG`、没有"0.2/0.3 新增了什么"小节。用 0.3 的读者会以为语言没有条件分支与边界函数。
- 证据：`docs/spec/CHALK-SPEC-v0.3.md` 卷 B 卷 A §A.2.1"关键字表新增 `IF`、`ELSE`（48 → 50）"；`docs/RELEASE-NOTES-v0.3.md` §3.1"0.3 ⊇ 0.2；0.2 写法（`IF / ELSE`、`MAX / MIN / CLAMP`）在 0.3 下同样有效"。我在 `system-if.chalk` 中实测 `--lang 0.3` 下 `IF / ELSE IF / ELSE` 通过并正确脱糖（`rules=3/1`）。
- 建议：教程 §14 加"0.2/0.3 语言版本增量"一页：50 关键字、`IF/ELSE`、`CLAMP/MAX/MIN`、`--lang` 入口；并给 0.1 关键字表加"（0.1 口径）"标签。

**P2-7 `validate` 文本输出不显示语言版本，用户无法从普通输出确认自己跑在哪版**
- 现象：`valid: true` 下两行只有 `tables/rules/...` 与 `contentPack`，无 `languageVersion`；而 `--json` 的 `summary.languageVersion` 是 `"0.3"`，`save inspect` 也有 `languageVersion: "0.3"`。
- 证据：上面第 3、5 步命令与输出；`src/cli.js:170-178`（`validate` 文本分支）未打印版本。
- 依据：默认 0.1、`--lang 0.3`、`--lang 0.4` 三种运行都能对同一模型输出 `valid: true`，用户容易误以为自己验的是 0.3。
- 建议：文本首行改为 `valid: true (languageVersion=0.3)`，或在 `contentPack` 行后加一行 `language: 0.3`。

**P2-8 字段块生成表上的语义错误：前后不一致（`E_SEM_DUPLICATE` 无模板前缀、`related` 为空，且带内部阶段名"R1"）**
- 现象：块内同时写 `PRIMARY KEY` 与 `KEY(plot_id)` 时报 `ERROR E_SEM_DUPLICATE: 表 TwoKey 在 R1 只允许一个功能键`，`related` 为 `[]`；同样来自字段块的 `E_SEM_NO_KEY` 却带"模板 BedTable 展开产物: "前缀和 `expansion`+`template-decl` 两个 related 帧。
- 证据：`node src/cli.js validate --lang 0.3 --root <目录> --system system-twokey.chalk --content content-nokey.chalkc --json` → `message: "表 TwoKey 在 R1 只允许一个功能键"`，`line: 5, col: 65, related: []`；对照 `system-nokey.chalk` → `message: "模板 BedTable 展开产物: 表 BadBed 必须声明 PRIMARY KEY 或 KEY(...)"`，`related: [expansion, template-decl]`。
- 依据：`docs/spec/CHALK-SPEC-v0.3.md` §A.4 第 136 行"诊断消息前缀与 `related` 照 TPL-10（`related` 含 `expansion` 帧；语义错误另含 `template-decl`）"；§A.5.2 第 169 行"生成表列重复 / 多键 / 键列重复 → `E_SEM_DUPLICATE` … `related` 展开帧"；`docs/spec/CHALK-SPEC-v0.3.md` 卷 B TPL-10（第 884 行）"生成物诊断 `message` 带模板前缀"。"在 R1"是内部里程碑名（`docs/ERROR-CODES.md` 中无 R1 概念）。
- 建议：给多键/重复列等 `E_SEM_DUPLICATE` 路径补模板前缀与 `related`（与 `E_SEM_NO_KEY` 同表），消息改为"表 TwoKey 只允许一个功能键（PRIMARY KEY 与 KEY(...) 不能并存）"。

**P2-9 装载根（`--root`）默认 cwd，教程未提，报错不提修法**
- 现象：把模型放在仓库外目录、照教程在仓库根敲带绝对路径的命令，第一条命令就失败。
- 证据：第 1 轮 `ERROR E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区: C:/Users/pc/AppData/Local/Temp/chalk-audit/a1/system.chalk`；`--root` 只出现在 `node src/cli.js --help` 末尾"公共选项"，`docs/CHALK-TUTORIAL.md` §15（第 862–889 行）无 `--root`；`docs/CHALK-TUTORIAL.md` §2.1（第 64 行）只写"所有命令都在仓库根目录执行"。
- 依据：报错文本足够说明"越出工作区"，但没说怎么改；新人如果不想把试验模型写进别人的仓库，必然会撞上。
- 建议：该错误消息追加"（可用 `--root <dir>` 指定装载根）"；教程 §15 补 `--root` 一行并说明"默认是当前目录"。

**P2-10 状态文档内部不一致（`docs/README.md`）与"0.4 是什么"缺少新人向说明**
- 现象：`docs/README.md` §1"下一步主轴"一格写"0.3 规范内部收口、未对外发布…产品版本仍 0.2 内部发布"，同页后面"0.3 发布包"又写"已完成（0.3 内部发布）"；`node src/cli.js --help` 写 `--lang <0.1|0.2|0.3|0.4>`，但新人找不到"0.4 尚未对外发布、0.3 才是当前内部发布"的一句话说明（只在 `docs/VERSIONING.md` §7 与 `docs/RELEASE-NOTES-v0.4.md`）。我实测 `--lang 0.4` 对这个 0.3 模型也是 `valid: true`。
- 依据：`docs/VERSIONING.md` §7、§9；`docs/RELEASE-NOTES-v0.3.md` 第 47 行"0.3 不含可见性/隐藏信息"。
- 建议：在 `--help` 的 `--lang` 行标注状态（`0.3 当前内部发布；0.4 未对外发布`）；修掉 `docs/README.md` 那格的旧口径。

**P2-11 0.3 发布说明的"快速开始"把使用者引到测试夹具上**
- 现象：`docs/RELEASE-NOTES-v0.3.md` §2 第 5 步（第 64–66 行）给出的 0.3 上手命令是 `node src/cli.js validate --lang 0.3 --system tests-v0.3/fixtures/t40/syntax.chalk --content tests-v0.3/fixtures/t40/syntax.chalkc --json`，即让新人校验一个测试夹具；同节其余步骤（第 52–62、68–72 行）全是套件、打包、重标、文档门禁命令，§3.2 的示例片段又没有配 `validate` 命令。
- 依据：`tests-v0.3/README.md` 定位是测试套件（T-40-01…12 + T-41 + T-42），`syntax.chalk` 首行注释即"T-40-01 语法正例夹具（0.3）"；这与 `examples-v0.2/README.md` §4 使用 `examples-v0.2/` 给使用者演示的做法不一致（0.2 有示例目录、0.3 没有）。
- 建议：0.3 发布说明 §2 的第 5 步改为指向未来的 `examples-v0.3/`（或把 §3.2 片段补成"两个文件 + validate + query + run"四步命令）；在示例补齐前，至少在 `syntax.chalk` 旁注明"这是测试夹具，不是入门示例，入门请看 `docs/RELEASE-NOTES-v0.3.md` §3.2"。

## 有效的部分

- 0.3 语法本身一次写对：`TEMPLATE BedTable($name, $fields) BEGIN SAVE TABLE $name { $fields } END` 加 `APPLY ... { plot_id Int PRIMARY KEY, ... }`，照 `docs/RELEASE-NOTES-v0.3.md` §3.2（第 104–110 行）抄就能过；`docs/spec/CHALK-SPEC-v0.3.md` §A.2.4 示例原文原样也过（`--lang 0.3` 下 `valid: true`，`static=2`）。字段块生成的 `SAVE TABLE` 能直接被 `VIEW`（含 JOIN）、`RULE`、`CONSTRAINT`（位置绑定）、`OPERATION`/`COMMAND`（`set` 生成表）消费，`objects` 显示 4 列 + `KEY(plot_id)`，`save inspect` 显示 `tables: {"DripBed":2,"SoilBed":1}`。
- 0.3 自身错误信息质量好：`E_SEM_NO_KEY`、`E_TEMPLATE_ARG`、空块 `E_PARSE_EXPECTED` 三条都带中文原因、模板名/参数名与行列；`E_TEMPLATE_ARG` 的消息"模板参数 $fields 在表字段位置需要字段块实参，实际是标识符"新人能自己修。
- 执行/存档链完整可信：`run --execute` 的 diff 行 `~ DripBed[1]: moisture: 20 -> 80` 与 `CLAMP(m + amount, 0, hi)` 的意图完全一致，`revision 0 -> 1`；`load`/`replay`/`save verify`/`save inspect` 全部通过；`save-after-irrigate.json` 里 `"languageVersion":"0.3"`；内容违反约束在装载期即被拦下：`ERROR E_CONTENT_INVARIANT: 约束违反: MoistureOverflow`。
- `explain` 的不可用路径有用：`UNAVAILABLE (DripBed(plot, sp, m, _))` 加退出码 2，`--json` 给 `failedStage: "requires"` 与 `failedGoal`，与教程 §15"退出码 2 业务不可用"一致。
- 版本入口工作正常：`--lang 0.3` 与 `CHALK_LANG=0.3` 都生效；0.3 ⊇ 0.2 经实测成立（同一模型混用 `IF / ELSE IF / ELSE` 与字段块，`--lang 0.3` 通过，脱糖后 `rules=3/1`，查询结果 `2/1/0` 正确）。
- 0.2 的使用说明是清楚的：`examples-v0.2/README.md` §4 明确写"需显式选择 0.2；默认 0.1 会拒绝 IF/CLAMP 写法"并给了 `$env:CHALK_LANG = "0.2"` 示例；0.3 缺的正是这样一段"就放在模型旁边"的说明。
- 需要提醒但非缺陷：`query` 不带 `--save-in` 读的是内容包（执行后仍是 `moisture=20`、`revision=0`），要看执行后的状态必须 `query ... --save-in save-after-irrigate.json`（`1 | 1 | 80 | 48`，`revision=1`）。教程 §15 的速查里没有 `--save-in`，新人有小概率误读。这条属使用习惯，未单列发现。

## 建议优先级

1. 修教程可执行命令（P1-1）：`docs/CHALK-TUTORIAL.md` §11.4、§13.3 共 5 条命令加 `--lang 0.2` 或改指向 `examples/battle/`，并在第 7 行注记里写明原因。改动最小、止血最快。
2. 版本网关失败诊断加提示（P1-2）+ `validate` 文本显示语言版本（P2-7）：0.1/0.2 下遇到字段块/表体块形参时直接告诉用户"请加 `--lang 0.3`"；`valid: true` 行附 `languageVersion`。
3. 补 `examples-v0.3/` 最小闭环（P1-4）：模板 + 字段块 + 规则 + 视图 + 约束 + 操作 + 命令 + `content.chalkc` + 6 条命令走查（validate/objects/query/explain/run/save），在 `README.md` 顶部与教程/书开头各加一段"语言版本怎么选、0.3 示例在哪"。
4. 修 `explain` 文本渲染（P1-3）：`src/cli.js:221` 改为打印 `available: true` 与 `bindings`，并加文本输出回归断言。
5. 收敛"现行"叙事（P1-4 后半 / P2-10）：`README.md:190`、`docs/README.md` §0/§1、`docs/README.md` 下一步主轴一格的旧 0.2 口径统一到 `docs/VERSIONING.md` §9；`--help` 标注 0.3/0.4 状态。
6. 清理教程 §12/§14（P2-5、P2-6）：`annotations.json` 明确标为"非现行语言、解释器不读取"，删去对 `CHALK-0.2-PLAN.md` 的指向；补 0.2/0.3 增量（`IF/ELSE`、`CLAMP/MAX/MIN`、`--lang`/`CHALK_LANG`/`--root`/`--save-in`）。
7. 统一模板展开诊断（P2-8）：`E_SEM_DUPLICATE` 等生成表语义错误补模板前缀与 `related` 展开帧，消息去掉"在 R1"这一内部阶段名。
8. 错误消息附修法（P2-9 及同类）：`E_HOST_PATH_OUTSIDE_WORKSPACE` 提示 `--root`；在 `docs/ERROR-CODES.md` 之外补一页"新人常见错误 → 最可能原因 → 修法"（先覆盖"忘加 `--lang`""路径越出装载根""模板体 `$fields` 被 0.1 解析"三条）。
