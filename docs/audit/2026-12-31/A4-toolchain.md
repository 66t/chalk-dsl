# A4 工具链与发布包审计报告（外部使用者 / 工具链审计员视角）

审计日期：2026-12-31　审计人：独立审计智能体 A4
口径：产品 0.3（内部发布），语言版本 `0.1`（默认）/ `0.2` / `0.3` / `0.4`；按真实交付路径使用「0.3 发布包 → 解压独立使用 → 文档 → J3 重标 → Workbench → MCP」。
环境：Windows + git bash，`node v22.23.4`，`unzip` 可用，`curl` 可用。
临时目录（全部产出，未删除，供复跑）：`C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/`，内含 `pkg/chalk-0.3.0/`、`pkg/chalk-0.3.0.zip`、`extracted/chalk-0.3.0/`、`tools/links.js`、`tools/mcp-probe.js`、`tools/mcp-probe03.js`、各步骤 `.out/.err` 日志、`j3/`。
仓库只读：审计期间只在仓库执行过 `node scripts/package-release-03.js --out <临时目录>`（输出全部落临时目录）与只读查看；未修改仓库任何文件。解压目录里的存档/探针产物写在 `extracted/chalk-0.3.0/_a4work/`（包外临时区）。

## 结论（3–5 句）

打包脚本本身是可靠的：`PACK PASS` + `PACK SMOKE` 5 步全 ok，282 个文件的 `MANIFEST.json` 逐文件 sha256/字节数全部对得上、`filesDigest` 可重算、`layout` 12 项全部实际存在、zip 283 条 = 282 + MANIFEST。
但发布包「只带得动核心」：`src`/`workbench`/`examples*`/`tests*`/`scripts` 全在，仓库里的文档、ADR、证据目录、R5 测试套件几乎都没进包，导致在解压目录里 `tests-v0.3` 只有 19/26、`tests-v0.2` 只有 71/78、`run-all --with-verify` 只有 11/20、`tests-r5` 整目录不存在——与 `docs/RELEASE-NOTES-v0.3.md` 声称的 26/26、78/78、20/20、34/34 全部不一致。
所有断链目标都能在仓库里找到（98 个不同缺失目标 98/98 在仓库存在，零例外），全部 0.3 套件 / 0.2 套件 / run-all 的失败原因都指向「包内缺文件」，不是「测试需要仓库外层环境」。
真实功能链路经实测全部可用：0.3 字段块 `validate`、0.3 ⊇ 0.2（0.2 示例在 `--lang 0.3` 下 `valid:true`）、J3 `0.2→0.3` 重标 → 0.3 `load/inspect/verify` 全绿、Workbench 只读模式 + 0.3 `workspace.validate`、MCP 9 个只读工具（含 `CHALK_LANG=0.3` 校验 0.3 夹具）。
对外部使用者最痛的不是 0.3 功能，而是「解压后按包内 README / 发布说明操作，跑什么红什么、点文档链接满屏断、Workbench 内置手册 404（包带错文件）」；J3 与 MCP 只有若干文档/行为细节级摩擦，无阻断。

## 我实际做了什么（步骤 + 命令 + 关键输出）

说明：以下命令凡在解压目录执行的，工作目录均为 `C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/extracted/chalk-0.3.0`；仓库只读命令工作目录为 `E:/秘契资料/研究课题/[引擎]DRPG`。

1. 打包（仓库根执行，输出到临时目录）
   - 命令：`node scripts/package-release-03.js --out "C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/pkg/chalk-0.3.0"`
   - 退出码 0，stderr 为空；耗时约 2.0s。
   - 输出：
     `PACK PASS files=282 bytes=4071582 out=C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/pkg/chalk-0.3.0 zip=C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/pkg/chalk-0.3.0.zip zipBytes=1281008 zipEntries=283 filesDigest=c11f4de2912ae6c2 manifestSha256=f3f813734ebe0b9d`
     `PACK SMOKE validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok demo-boundary-02=ok`
   - 全量校验：`filesDigest` 全值 `c11f4de2912ae6c2566da64dd1e336662efc7a59ed0a17dba5ac179cf1f60ade`；`MANIFEST.json` sha256 全值 `f3f813734ebe0b9d065c739d879269dbf5366a16723305a1e1a9e3979470fa6b`；zip sha256 全值 `eac16f97296129a49ec24c9930d840a65354f1f9cebba3ad02bb55e2ddfb48d7`。

2. 用 node 核对 `MANIFEST.json`（脚本内联执行，读 `pkg/chalk-0.3.0/MANIFEST.json` 与磁盘目录）
   - 顶层键：`schema,name,version,releaseVersion,releaseStatus,languageVersions,gitRevision,node,layout,verify,totals,filesDigest,files`；值：`schema=chalk-release-package/1`、`name=chalk`、`version=0.3.0`、`releaseVersion=0.3`、`releaseStatus=internal-release`、`gitRevision=3496715`、`node=v22.23.4`。
   - `languageVersions`：`default=0.1`、`available=[0.1,0.2,0.3]`、`sourceEditions=[0.1,0.2,0.3,0.4]`、`saveField={0.1:0.9-r1, 0.2:0.2, 0.3:0.3, 0.4:0.4}`（与仓库 `src/core/lang.js` 实测行为一致，见步骤 4）。
   - `verify`：`suiteV03=node tests-v0.3/run.js`、`suiteV02=node tests-v0.2/run.js`、`fullRegressionV01=node scripts/run-all.js --with-verify`、`demoBoundaryV02=node scripts/demo-boundary-02.js`、`saveRelabel=node scripts/save-relabel.js`。
   - `totals={files:282, bytes:4071582}`，与 `files.length=282`、逐文件字节求和 `4071582` 一致。
   - 抽核（实为全量核对 282 个）：缺失 0、字节/sha256 不匹配 0；磁盘实际文件（不含 `MANIFEST.json`）282 个，与 `files` 清单完全相等（无多无少）；`filesDigest` 用 `files` 按 `${sha256}  ${path}\n` 拼接重算，与清单值一致（true）。
   - `layout` 12 项逐项 `fs.existsSync`：`spec`、`specBase`、`specV01`、`releaseNotes`、`cli`、`examplesV01`、`examplesV02`、`testsV01`、`testsV02`、`testsV03`、`plugin`、`j3Relabel` 全部 EXISTS，实际不存在的路径：无。
   - 包内目录分布（文件数）：`src` 18、`workbench` 4、`examples` 16、`examples-v0.2` 20、`migrations` 7、`tests` 27、`tests-v0.2` 60、`tests-v0.3` 10、`scripts` 23、`plugins/rider-chalk` 54、`docs` 21、根 `README.md` 1。
   - 声称内容核对：`docs/spec/CHALK-SPEC-v0.3.md`（150553 字节）、`docs/RELEASE-NOTES-v0.3.md`（18423 字节，sha256 前缀 `9a77342a86d9`，与仓库文件按字节一致）、`tests-v0.3`（10 个文件，26 用例）、`tests-v0.2`（9 直接文件 + fixtures/golden）、`tests`、`scripts`（含 `save-relabel.js`、`package-release-03.js`、`run-all.js`、`check-doc-links.js`）均在包内。

3. 解压独立使用（`unzip -q pkg/chalk-0.3.0.zip -d extracted`）
   - `unzip -l` 结果：283 files，顶层前缀 `chalk-0.3.0/`；解压后文件数 283（282 + `MANIFEST.json`）；顶层目录：`docs examples examples-v0.2 migrations plugins scripts src tests tests-v0.2 tests-v0.3 workbench`（无 `tests-r5`、无 `.github`、无 `.screenshots`、无 `prototypes`）。
   - 3.1 `node src/cli.js validate --system tests-v0.3/fixtures/t40/base-block.chalk --content tests-v0.3/fixtures/t40/base-block.chalkc --lang 0.3 --json` → EXIT=0，`ok:true`、`valid:true`、`summary.languageVersion:"0.3"`、`tables:{static:1,save:1}`、`rules:2`、`constraints:1`、`operations:2`、`commands:2`、`contentPack:{name:"t40-base",version:1}`。
   - 3.2 `node tests-v0.3/run.js` → EXIT=1；末行 `v0.3 SUITE suites=3 total=26 passed=19 failed=7 elapsedMs=7904`；失败清单：`T-41-03/release-notes, T-41-04/version-sync, T-41-06/evidence-gate-r4, T-42-01/release-notes, T-42-05/version-sync, T-42-06/frozen-surfaces, T-42-08/evidence-release`。
     第一个失败完整原因（T-41-03）：`FAIL T-41-03/release-notes - RELEASE-NOTES-v0.3：内部版本口径、交付、快速开始、迁移、验证结论、限制、证据索引；链接存在 :: 链接目标应存在: adr/0026-r4-structured-field-block-args.md`。
     其余 6 条原文要点：T-41-04 `ENOENT ... docs\0.2\README.md`；T-41-06 `ENOENT ... docs\0.2\data\r4\rm42-summary.json`；T-42-01 `链接目标应存在: adr/0026-r4-structured-field-block-args.md`；T-42-05 `ENOENT ... docs\0.2\README.md`；T-42-06 `冻结面/套件文件应在位: tests-r5/run.js`；T-42-08 `证据文件应在位: docs/0.2/data/release-0.3/rel03-summary.json`。
   - 3.3 `node tests-v0.2/run.js` → EXIT=1；末行 `v0.2 SUITE suites=7 total=78 passed=71 failed=7 elapsedMs=10863`。
     第一个失败完整原因（T-06-02）：`FAIL T-06-02/K2 - 糖产物照常受否定/分层检查（E_SEM_UNSAFE_NEGATION / E_SEM_UNSTRATIFIED） :: 合法负依赖应通过: E_ARG_MISSING 文件不存在: docs/0.2/data/exp08/specimens/s2-branch/if-neg.chalk false !== true`。
     其余 6 条：T-06-03 同文件 `docs/0.2/data/exp08/specimens/s2-branch/if-neg.chalk`；T-06-12 `docs/0.2/data/stage5/specimens/combo/combo.chalk`；T-33-07 `ENOENT ... docs\0.2\data\r3\rm33-landing-map.md`；T-35-03 `链接目标应存在: 0.2/data/r3/README.md`；T-35-06 `ENOENT ... docs\0.2\README.md`；T-35-08 `证据文件应在位: docs/0.2/data/r3/rm35-summary.json`。
   - 3.4 `node tests-r5/run.js` → EXIT=1；stderr：`Error: Cannot find module 'C:\Users\pc\AppData\Local\Temp\chalk-audit\a4\extracted\chalk-0.3.0\tests-r5\run.js'`（`code: 'MODULE_NOT_FOUND'`）。
   - 3.5 `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify` → EXIT=1；末行 `FULL-REGRESSION FAIL suites=20 passed=11 failed=9 elapsedMs=151735`；失败 9 项：`0.2 WP1 规则组合基准`、`R2–R5 一致性总入口`、`R4 Workbench E2E`、`R2 查询原型 E2E`、`verify-r1..r5`。
     第一个失败（4/20）：`Error: Cannot find module '...\extracted\chalk-0.3.0\docs\research\composition-bench\run.js'`（`MODULE_NOT_FOUND`）。
     其余关键原因：conformance `ENOENT ... docs\spec\CHALK-R2-SUBSET.md`；Workbench E2E `WORKBENCH-E2E total=37 passed=36 failed=1`，唯一失败 `FAIL 5 - A04 ... 手册页面状态 actual: 404 expected: 200`；原型 E2E `Cannot find module ...\prototypes\workbench-query\e2e.js`；verify-r1..r4 级联失败（verify-r1 报 `FAIL: R2 一致性 tests/conformance/run.js 全过且覆盖率无缺`，而 conformance 已因缺 `docs/spec/CHALK-R2-SUBSET.md` 退出）；verify-r5 报 `FAIL: Workbench 交付：打包脚本 + 用户手册 + 手测记录 + 8 张截图 -> no screenshots dir` 并因 `docs/WORKBENCH-HANDTEST.md` ENOENT 抛出未捕获异常。
     为省时另跑 `node scripts/run-all.js`（无 --with-verify）→ EXIT=1，`FULL-REGRESSION FAIL suites=15 passed=11 failed=4 elapsedMs=25790`，失败即前 4 项（WP1 基准、conformance、Workbench E2E、原型 E2E）。
   - 失败归因（逐项核对仓库文件是否存在）：`tests-v0.3` 7 条、`tests-v0.2` 7 条、`run-all` 9 项，全部所需文件在仓库中真实存在（`docs/0.2/data/**`、`docs/0.2/README.md`、`docs/adr/0026-*.md`、`docs/spec/CHALK-R2-SUBSET.md`、`docs/research/composition-bench/run.js`、`prototypes/workbench-query/e2e.js`、`docs/WORKBENCH-HANDTEST.md`、`docs/screenshots/workbench-v0.1/` 8 张 PNG、`tests-r5/`），只是未进包 → 判定：**全部是「发布包内容不完整」**，没有一条是「测试本身需要仓库外层环境」。唯一接近外层环境的是 `docs/screenshots/workbench-v0.1`（verify-r5 读它），但它也在仓库内。
   - 附带现象：`run-all --with-verify` 在解压包根遗留 `.chalk-tmp/r1-verify-<pid>/`（6 组共 18 个 `.save.json`），污染包目录。

4. 包内文档相对链接扫描（自写 `tools/links.js`：扫 `README.md` 与 `docs/**/*.md`，跳过 ``` 代码块，忽略 http/https 与纯锚点）
   - 结果：`md files scanned: 21 relative links: 594 broken: 317`；317 条断链对应 98 个不同目标，逐个比对仓库后 `exist in repo: 98 / not in repo: 0`。
   - 按文件断链数（前 10）：`docs/README.md` 73、`README.md` 44、`docs/0.2/10-ROADMAP.md` 34、`docs/0.2/11-DECISIONS.md` 28、`docs/0.2/09-EXPRESSION-COST.md` 23、`docs/VERSIONING.md` 20、`docs/RELEASE-NOTES-v0.1.md` 19、`docs/RELEASE-NOTES-v0.3.md` 13、`docs/0.2/14-R4-METAPROG-CHARTER.md` 11、`docs/MCP-INTEGRATION.md` 9。
   - 高频缺失目标（前 10，括号为被引用次数）：`docs/adr/0026-r4-structured-field-block-args.md`(20)、`docs/spec/CHALK-SPEC-v0.4.md`(16)、`docs/CHALK-0.2-GOALS.md`(13)、`docs/0.2/17-R5-VISIBILITY-LANG.md`(13)、`docs/0.2/data/r4/rm45-cost.md`(12)、`docs/MCP-SESSION-LOG.md`(11)、`docs/0.2/16-R5-VISIBILITY-HOST.md`(10)、`docs/adr/0028-r5-visibility-lang-predicate.md`(10)、`docs/0.2/08-ARCHITECTURE-IMPACT.md`(9)、`docs/adr/0027-r5-visibility-host-read-filter.md`(8)。（紧随其后 `docs/0.2/data/release-0.3/README.md`(8)、`docs/0.2/18-R5-SAVE-RELABEL.md`(7)。）
   - 前 10 条断链样例（文件:行 → 目标）：`docs/0.2/09-EXPRESSION-COST.md:4 -> ../CHALK-0.2-GOALS.md`、同文件 `:4 -> 01-DIRECTION-CORRECTION.md`、`:4 -> 03-CORE-PRIMITIVES.md`、`:4 -> 04-LAYERING.md`、`:4 -> 05-FIVE-GAMES.md`、`:4 -> 06-IF-ELSE-MODEL.md`、`:4 -> 07-HP-BOUNDARY-SEMANTICS.md`、`:4 -> 08-ARCHITECTURE-IMPACT.md`、`:5 -> data/exp09/`、`:8 -> data/r4/rm45-cost.md`。
   - 交叉验证包内自带门禁：`node scripts/check-doc-links.js` → EXIT=1，`DOC-LINKS files=23 checked=630 broken=329`，末行 `DOC-LINKS FAIL`（而包内 `README.md` 第 82 行写的是 `# 文档链接检查：DOC-LINKS PASS（0 断链）`）。`node scripts/scan-no-game-terms.js` → EXIT=0，`SCAN PASS files=27 hits=0`。

5. J3 重标链路（解压目录内执行；存档写在包内 `_a4work/`；退出码/stderr 逐条记录）
   - `node src/cli.js save --lang 0.2 --system examples-v0.2/battle/system.chalk --content examples-v0.2/battle/content.chalkc --out _a4work/battle-v02.json --json` → EXIT=0，写出 327 字节存档，`languageVersion=0.2`、`format=chalk-save`、`checksum=fnv1a:2221ad48`、`revision=0`，stderr 空。
     （首个尝试写包外绝对路径 `--out C:/.../a4/j3/battle-v02.json` → EXIT=1，`E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区`，见发现 P2-2。）
   - `node scripts/save-relabel.js --help` → EXIT=0，打印用法（`--save/--to/--out|--in-place/--dry-run/--root/--json`，并写明仅 0.2→0.3、0.2→0.4、0.3→0.4，同版本幂等，降级与 0.1→0.2+ 拒绝 E_MIGRATION_OP）。
   - `node scripts/save-relabel.js --save _a4work/battle-v02.json --to 0.3 --out _a4work/battle-v03.json --json` → EXIT=0，stderr 空；`changed:true, from:0.2, to:0.3, languageVersionBefore:0.2, languageVersionAfter:0.3, checksumBefore:fnv1a:2221ad48, checksumAfter:fnv1a:454960bb, written:true`；产出文件 327 字节，键集合与旧档相同（信封 11 键：`actionLog,checksum,contentPack,format,formatVersion,languageVersion,revision,rng,schemaVersion,systemVersion,tables`，无新增字段）。
   - 0.2 原档直接给 0.3 引擎：`node src/cli.js load --lang 0.3 --system examples-v0.2/battle/system.chalk --content examples-v0.2/battle/content.chalkc --save _a4work/battle-v02.json --json` → EXIT=1，`E_SAVE_FORMAT: 不支持的 languageVersion: 0.2`（符合规范 J1）。
   - 0.3 引擎读重标档：`load --lang 0.3 ... --save _a4work/battle-v03.json --json` → EXIT=0，`revision:0`、`tables:{BattleState:1,PlayerCharacter:2}`、`contentPack:{battle,1}`；`save inspect --lang 0.3 ...` → EXIT=0，`languageVersion:"0.3"`、`checksum:"fnv1a:454960bb"`；`save verify --lang 0.3 ...` → EXIT=0，`valid:true, checksumOk:true, contractOk:true, invariantsOk:true, diagnostics:[]`。三步 stderr 均空。
   - 同一 system/content 的 0.2 示例在 0.3 下能否直接用：`node src/cli.js validate --lang 0.3 --system examples-v0.2/battle/system.chalk --content examples-v0.2/battle/content.chalkc --json` → EXIT=0，`valid:true, languageVersion:"0.3", rules:7, constraints:0, tables:{static:3,save:2}`（对照 `--lang 0.2` 同文件 `rules:7`）。结论：0.2 示例与内容包在 0.3 下直接可用，实测符合「0.3 ⊇ 0.2」。
   - 幂等：`node scripts/save-relabel.js --save _a4work/battle-v03.json --to 0.3 --out _a4work/battle-v03-again.json --json` → EXIT=0，`changed:false, written:false, checksumAfter 不变`；但 `_a4work/battle-v03-again.json` 并未生成（见 P2-1）。
   - 升版：`--save _a4work/battle-v03.json --to 0.4 --out _a4work/battle-v04.json --json` → EXIT=0，`changed:true, 0.3→0.4, checksum fnv1a:454960bb→fnv1a:65694446, written:true`；`--save _a4work/battle-v02.json --to 0.4 --out ...` → EXIT=0，`0.2→0.4` 成功，`checksum→fnv1a:65694446`。
   - 降级：`--save _a4work/battle-v03.json --to 0.2 --out _a4work/battle-downgrade.json --json` → EXIT=1，`E_MIGRATION_OP: 拒绝重标 languageVersion 0.3 → 0.2：J3 仅支持语义未变档升档（0.2→0.3、0.2→0.4、0.3→0.4），不支持降级`，`data.allowed` 列出三条允许档；`--save _a4work/battle-v02.json --to 0.1 ...` → EXIT=1，`E_MIGRATION_OP: ... 0.2 → 0.9-r1 ... 不支持降级`。
   - 0.1 档：先 `node src/cli.js save --system examples/battle/system.chalk --content examples/battle/content.chalkc --out _a4work/battle-v01.json --json`（EXIT=0，`languageVersion=0.9-r1`，`checksum fnv1a:6c903b95`），再 `--save _a4work/battle-v01.json --to 0.3 --out ...` → EXIT=1，`E_MIGRATION_OP: 拒绝重标 languageVersion 0.9-r1 → 0.3：0.1 与 0.2+ 之间属语义变化档（边界钳制/条件糖改变命令结果），J3 不重标，请用目标语言版本重建存档`，`data.semanticChange:true`。
   - 不存在文件：`--save _a4work/no-such-save.json --to 0.3 --out _a4work/x.json --json` → EXIT=1，`E_ARG_TYPE: 无法读取存档文件: _a4work/no-such-save.json (ENOENT)`。
   - 缺 `--out`/`--in-place`：`--save _a4work/battle-v02.json --to 0.3 --json` → EXIT=1，`E_ARG_TYPE: save-relabel 需要 --out <out.json> 或 --in-place（或用 --dry-run 仅查看结果）`。
   - 沙箱探测：`--save _a4work/battle-v02.json --to 0.3 --out ../../escaped-root.json --json` → EXIT=0，`written:true`，文件实际落在包外 `extracted/escaped-root.json`（审计后已从临时区删除）；`--root _a4work --save _a4work/battle-v02.json --to 0.3 --out _a4work/r.json --json` → EXIT=1，`无法读取存档文件: _a4work/battle-v02.json (ENOENT)`（`--root` 只作相对路径基准）。
   - 流：全部步骤 stderr 为空；人类模式错误也只写 stdout（`ERROR E_MIGRATION_OP: ...`，stderr `[]`，EXIT=1）；无参数运行打印 `ERROR E_ARG_TYPE: save-relabel 需要 --save <save.json>` 到 stdout 并 EXIT=1。

6. Workbench（从解压包启动两次，后台运行，测完即杀）
   - 第一次：`node workbench/server.js --root examples/buy-item --port 18731 --lang 0.3`（`--help`/源码确认参数：`--root/--port/--enable-write/--schema-version/--lang/--visibility/--viewer`）。
     - `curl -s http://127.0.0.1:18731/` → `http=200 bytes=9780 type=text/html; charset=utf-8`。
     - `curl -s http://127.0.0.1:18731/api/mode` → `http=200 bytes=391`，`{"ok":true,"mode":"readonly","enableWrite":false,"readonlyMethods":[...17 项...],"writeMethods":[],"apiVersion":"1.0"}`；默认只读、`writeMethods` 为空。
     - `curl -s http://127.0.0.1:18731/manual.html` → `http=404 bytes=119`，`{"ok":false,"kind":"error","code":"E_WB_PATH","message":"手册文件不存在","phase":"workbench","apiVersion":"1.0"}`（见 P1-3）。
     - `curl -s -o /dev/null .../app.js` → `http=200 bytes=77307`。
     - `POST /api/invoke` 按请求体形状试探：`{"method":"workspace.validate","input":{"system":"system.chalk","content":"content.chalkc"}}` → http=200 但 `ok:false, code:"E_ARG_MISSING", message:"缺少 systemPaths"`（正确字段是 `systemPaths`/`contentPaths`）；改 `{"method":"workspace.validate","input":{"systemPaths":["system.chalk"],"contentPaths":["content.chalkc"]}}` → http=200，`ok:true, data.valid:true, summary.languageVersion:"0.3", tables:{static:1,save:2}, rules:1, constraints:2, operations:1, commands:1, contentPack:{buy-item,1}`。
     - 写方法：`{"method":"command.execute","input":{...}}` → http=403，`E_WB_READONLY: 只读模式拒绝写方法: command.execute（使用 --enable-write 开启写模式）`；坏 JSON `{bad` → http=400，`E_ARG_TYPE: 请求体不是合法 JSON`。
   - 第二次：`node workbench/server.js --root tests-v0.3/fixtures/t40 --port 18732 --lang 0.3`；`GET /` → `http=200 bytes=9780`；`GET /api/mode` → `mode=readonly, writeMethods=[]`；`POST /api/invoke` `workspace.validate`（`base-block.chalk` / `base-block.chalkc`）→ http=200，`ok:true, valid:true, languageVersion:"0.3", tables:{static:1,save:1}, rules:2, constraints:1, operations:2, commands:2`。
   - 结束：两个进程经 `TaskStop` 杀掉；复测 `curl http://127.0.0.1:18731/` 与 `:18732` 均 `http=000`（连接失败），端口无监听。

7. MCP（`node tools/mcp-probe.js <解压包> examples/buy-item`：spawn `node src/mcp/server.js`，`CHALK_ROOT=examples/buy-item`，cwd=解压包，stdio 行分隔 JSON-RPC；另用 `tools/mcp-probe03.js` 以 `CHALK_LANG=0.3`、`CHALK_ROOT=<解压包>` 测 0.3 夹具）
   - 启动方式：stdio；无 `--root` 参数，根目录走环境变量 `CHALK_ROOT`（缺省 cwd），写模式走 `--enable-write` 或 `CHALK_MCP_ENABLE_WRITE=1`。stderr 启动行：`[chalk-mcp] 启动 protocol=2026-07-28 hostApi=1.0 rootDir=...\examples\buy-item allowWrite=false tools=9 audit=off`。
   - `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18",...}}` → `error -32601: Method not found: initialize. This server implements only the stateless MCP 2026-07-28 protocol (supported versions: 2026-07-28); ...`，`data={"code":"E_MCP_UNKNOWN_METHOD","method":"initialize","supported":["2026-07-28"]}`。
   - `{"jsonrpc":"2.0","id":2,"method":"tools/list"}`（无 `_meta`）→ `error -32602: Invalid params: 缺少必填协议元数据 _meta[io.modelcontextprotocol/protocolVersion, io.modelcontextprotocol/clientCapabilities]`，`data.code=E_MCP_INVALID_PARAMS`。
   - `tools/list` 带 `_meta.protocolVersion=2025-06-18` → `error -32022: Unsupported protocol version: 2025-06-18 (supported: 2026-07-28)`。
   - `server/discover` 带 `_meta{protocolVersion:2026-07-28, clientCapabilities:{}}` → ok，`supportedVersions:["2026-07-28"]`、`capabilities.tools/resources`、`_meta["io.modelcontextprotocol/serverInfo"]={chalk-mcp,0.1.0}`。
   - `tools/list` 带同 `_meta` → ok，`tools=9`：`chalk_validate, chalk_open, chalk_list_objects, chalk_describe_object, chalk_read_table, chalk_query, chalk_dry_run, chalk_impact, chalk_workspace_list`；写工具未注册（默认只读）。
   - `tools/call chalk_validate`（`examples/buy-item` 的 `system.chalk`/`content.chalkc`，未设 `CHALK_LANG`）→ ok，`valid:true, languageVersion:"0.9-r1"`（默认 0.1 标记）；`CHALK_LANG=0.3` + 解压包根 + 0.3 夹具 → `valid:true, languageVersion:"0.3", tables:{static:1,save:1}, rules:2, constraints:1, operations:2, commands:2`。
   - `tools/call execute_command`（写工具）→ `error -32602: Unknown tool: execute_command`，`data.code=E_MCP_UNKNOWN_TOOL`（符合只读默认）；`ping` → `result:{}`。耗时约 1 秒，未标「未完成」。

8. 附带只读核对
   - `docs/RELEASE-NOTES-v0.3.md` 引用与包内实况：文件在包内；38 条相对链接 13 条断（见 P1-1 列表）；其"交付物/证据"表指向的 `data/release-0.3/README.md`、`data/r4/README.md`、`data/r5/README.md`、`adr/0026-*.md`、`0.2/18-R5-SAVE-RELABEL.md`、`../tests-r5/README.md`、`spec/CHALK-SPEC-v0.4.md` 全部不在包内。
   - 从仓库启动的打包与仓库 `git status --short`：审计开始前仅 `?? docs/audit/`（原有 A1 报告，未跟踪）；本次未产生其它仓库改动（`dist/` 在仓库中仅有旧的 `chalk-0.2.0` 及其 zip，无 `chalk-0.3.0`，与"dist 不入库、可复建"一致）。

## 发现（P0/P1/P2，每条：现象、证据、依据、建议）

### P0-1　包内 `tests-v0.3/run.js` 只有 19/26，发布校验套件在包内自身失败

- 现象：在只解压 zip 的独立目录里跑 0.3 套件，26 项中 7 项失败、退出码 1；失败集中在 T-41（规范与发布校验）与 T-42（发布包与发布校验），即"发布物料自证"这一层在包里不成立。
- 证据：`node tests-v0.3/run.js` → `v0.3 SUITE suites=3 total=26 passed=19 failed=7 elapsedMs=7904`；首个失败 `FAIL T-41-03/release-notes ... :: 链接目标应存在: adr/0026-r4-structured-field-block-args.md`；`T-41-04` 与 `T-42-05` 报 `ENOENT ... docs\0.2\README.md`；`T-41-06` 报 `ENOENT ... docs\0.2\data\r4\rm42-summary.json`；`T-42-01` 同上链接缺失；`T-42-06` 报 `冻结面/套件文件应在位: tests-r5/run.js`；`T-42-08` 报 `证据文件应在位: docs/0.2/data/release-0.3/rel03-summary.json`。
- 依据：`docs/RELEASE-NOTES-v0.3.md` 第 40、124、126 行与包内 `README.md` 均声称 26/26；`scripts/package-release-03.js` 的 `INCLUDE_FILES` 只有 23 条、`INCLUDE_DIRS` 不含 `tests-r5`，`collectFiles()` 对不存在路径静默过滤；`packSmoke()` 只跑 5 步（0.1/0.2/0.3 validate、0.3 execute、demo-boundary-02），不含 `tests-v0.3`，所以 7 条红在打包门禁里完全不可见。
- 建议：打包白名单补 `docs/0.2/data/**`（至少 r3/r4/r5/release-0.3/exp08/stage5）、`docs/adr/**`、`docs/0.2/README.md`、`tests-r5/**`；`packSmoke()` 增第 6 步 `node tests-v0.3/run.js`，并断言 `failed=0` 与 `total=26`（或把 T-41/T-42 拆成"仓库内"与"包内"两套口径并在发布说明写清）。

### P0-2　包内 0.2 套件 71/78、0.1 全量 11/20（15 套件 11/15），README 的"一键回归全绿"在包内不成立

- 现象：外部使用者照包内 `README.md`「快速开始与回归基线」执行，`tests-v0.2`、`run-all`（带或不带 `--with-verify`）都红，且失败原因全是 `Cannot find module` / `ENOENT` / `E_ARG_MISSING 文件不存在`。
- 证据：`node tests-v0.2/run.js` → `v0.2 SUITE suites=7 total=78 passed=71 failed=7`，首个失败 `FAIL T-06-02/K2 ... :: E_ARG_MISSING 文件不存在: docs/0.2/data/exp08/specimens/s2-branch/if-neg.chalk`；其余 T-06-03、T-06-12（`docs/0.2/data/stage5/specimens/combo/combo.chalk`）、T-33-07（`docs/0.2/data/r3/rm33-landing-map.md`）、T-35-03（`0.2/data/r3/README.md`）、T-35-06（`docs/0.2/README.md`）、T-35-08（`docs/0.2/data/r3/rm35-summary.json`）。`node scripts/run-all.js --with-verify` → `FULL-REGRESSION FAIL suites=20 passed=11 failed=9 elapsedMs=151735`，首个失败 `[4/20] FAIL 0.2 WP1 规则组合基准 ... Cannot find module ...\docs\research\composition-bench\run.js`；`node scripts/run-all.js` → `suites=15 passed=11 failed=4`。包内 `docs/` 仅 21 个文件，不含 `data`、`adr`、`research`、`screenshots`、`WORKBENCH-HANDTEST.md`；包根不含 `prototypes/`。仓库侧逐个核对：`docs/0.2/data/exp08/specimens/s2-branch/if-neg.chalk`、`docs/0.2/data/stage5/specimens/combo/combo.chalk`、`docs/0.2/data/r3/rm33-landing-map.md`、`docs/0.2/data/r3/rm35-summary.json`、`docs/spec/CHALK-R2-SUBSET.md`、`docs/research/composition-bench/run.js`、`prototypes/workbench-query/e2e.js`、`docs/WORKBENCH-HANDTEST.md`、`docs/screenshots/workbench-v0.1/`（8 张 PNG）全部存在。
- 依据：`MANIFEST.json` 的 `verify` 把 `node tests-v0.2/run.js` 与 `node scripts/run-all.js --with-verify` 列为验证入口；`README.md` 第 40–58 行、`docs/RELEASE-NOTES-v0.3.md` 第 56、129、130 行声称 78/78、20/20、34/34。MANIFEST 一致（282 文件 sha256 全对）恰恰说明"清单忠实记录了不完整的包"。
- 建议：短期二选一：把 `run-all` 依赖的 `docs/0.2/data/**`、`docs/adr/**`、`docs/spec/CHALK-R2-SUBSET.md`、`docs/research/composition-bench/**`、`prototypes/workbench-query/**`、`docs/screenshots/**`、`docs/WORKBENCH-HANDTEST.md`、`docs/CHALK-0.2-GOALS.md` 纳入包；或把包定位改为"运行包（仅 src/examples/tests-v0.3）"，同步改写 `README.md` 与 `RELEASE-NOTES` 的 verify 段，使包内只承诺能跑的入口。无论哪种，建议在打包脚本里加一条"解压目录冒烟：按 README 命令逐条执行并比对末行"。

### P1-1　包内文档 317/594 相对链接断裂；`RELEASE-NOTES-v0.3.md` 自身 13/38 断；包自带文档门禁红

- 现象：外部使用者打开包内 `README.md`、`docs/README.md`、`docs/RELEASE-NOTES-v0.3.md` 或任意规范/手册，大量相对链接指向包外不存在的文件。
- 证据：只读扫描 `README.md` 与 `docs/**/*.md`（21 个文件）→ 594 条相对链接、317 条断、98 个不同缺失目标，98/98 在仓库存在。断链最多的文件：`docs/README.md` 73、`README.md` 44、`docs/0.2/10-ROADMAP.md` 34、`docs/0.2/11-DECISIONS.md` 28、`docs/0.2/09-EXPRESSION-COST.md` 23。`docs/RELEASE-NOTES-v0.3.md` 38 条相对链接中断 13 条：第 9 行 `spec/CHALK-SPEC-v0.4.md`；第 17、157 行 `adr/0026-r4-structured-field-block-args.md`；第 43 行 `0.2/data/r4/rm45-cost.md`；第 44 行 `0.2/data/release-0.3/README.md`、`0.2/data/r4/README.md`、`0.2/data/r5/README.md`；第 116、162 行 `0.2/18-R5-SAVE-RELABEL.md`；第 160 行 `0.2/data/release-0.3/README.md`；第 161 行 `0.2/data/r4/README.md`；第 162 行 `0.2/data/r5/README.md`；第 164 行 `../tests-r5/README.md`。包内自带 `node scripts/check-doc-links.js` → `DOC-LINKS files=23 checked=630 broken=329`、`DOC-LINKS FAIL`、EXIT=1；而包内 `README.md` 第 82 行写 `DOC-LINKS PASS（0 断链）`。
- 依据：`docs/RELEASE-NOTES-v0.3.md` 第 44、151–168 行把 ADR、设计书、证据目录、`tests-r5/README.md` 作为交付与证据索引；外部使用者以包为唯一入口时这些全部点击即 404。`docs/RELEASE-NOTES-v0.3.md` 在包内（18423 字节，与仓库逐字节一致），并非缺文件，而是"引用的文件不在包内"。
- 建议：把打包文档白名单从"23 个文件枚举"改为"`docs/**` 全量 + 排除规则"（或至少补 `docs/adr/**`、`docs/0.2/README.md`、`docs/0.2/18-R5-SAVE-RELABEL.md`、`docs/0.2/16/17/12..`、`docs/0.2/data/**`、`docs/spec/CHALK-SPEC-v0.4.md`、`docs/RELEASE-NOTES-v0.4.md`、`docs/MCP-SESSION-LOG.md`、`docs/WORKBENCH-HANDTEST.md`、`docs/screenshots/workbench-v0.1/**`、`tests-r5/README.md`）；若坚持裁剪，则把包内文档改写为"包外引用清单"且 `check-doc-links` 增 `--allow-external-prefix`（只允许包外前缀，仍然报告），并在解压目录跑一次文档门禁作为发布门禁。

### P1-2　`tests-r5/` 整目录不在包内，却被 4 处文档当"快速开始 / 验证入口"

- 现象：`node tests-r5/run.js` 直接 `MODULE_NOT_FOUND`；但它在包内 4 处被列为必跑命令。
- 证据：包顶层无 `tests-r5`；`node tests-r5/run.js` → EXIT=1，stderr `Error: Cannot find module '...\extracted\chalk-0.3.0\tests-r5\run.js'`。`docs/RELEASE-NOTES-v0.3.md` 第 62 行快速开始第 4 条 `node tests-r5/run.js`（期望 34/34）、第 130 行验证表、`docs/spec/CHALK-SPEC-v0.3.md` 第 12 行头部、包内 `README.md` 第 52 行都要求它；`tests-v0.3` 的 T-42-06 还断言 `tests-r5/run.js` 必须在位。
- 依据：`scripts/package-release-03.js` 的 `INCLUDE_DIRS` 为 `src, workbench, examples, examples-v0.2, migrations, tests, tests-v0.2, tests-v0.3, scripts, plugins`，漏掉 `tests-r5`；同时 `docs/0.2/18-R5-SAVE-RELABEL.md`（J3 设计书）也未入包，外部使用者了解 J3 细则只能靠 `--help`。
- 建议：`INCLUDE_DIRS` 加 `'tests-r5'`（含 fixtures），`INCLUDE_FILES` 加 `docs/0.2/18-R5-SAVE-RELABEL.md`；并在 `MANIFEST.verify` 增 `suiteR5: "node tests-r5/run.js"`，让"清单里列出的入口"与"包内可执行"一一对应。

### P1-3　Workbench 内置手册 404：包带的是 `docs/manual/index.html`，服务要的是 `docs/manual/workbench.html`

- 现象：从解压包启动 Workbench 后访问 `/manual.html` 返回 404，前端「内置手册」链接为死链；`tests/workbench/e2e.js` 在包内 36/37，唯一失败就是这一条。
- 证据：解压包 `docs/manual/` 仅有 `index.html`（170210 字节）；`workbench/server.js` 第 31 行 `MANUAL_ABS = path.resolve(__dirname, '..', 'docs', 'manual', 'workbench.html')`，`/manual.html` 读该文件。实测 `GET http://127.0.0.1:18731/manual.html` → `http=404 bytes=119`、`E_WB_PATH: 手册文件不存在`。`run-all --with-verify` 中 Workbench E2E 输出 `FAIL 5 - A04 ... 手册页面状态 actual: 404 expected: 200`、`WORKBENCH-E2E total=37 passed=36 failed=1`。仓库中 `docs/manual/workbench.html`（9002 字节）存在；同仓库 `scripts/package-workbench.js` 第 32 行白名单明确包含 `docs/manual/workbench.html`，而 `scripts/package-release-03.js` 第 56 行写的是 `docs/manual/index.html`。
- 依据：包内前端 `/` 页面有 `href="/manual.html"`（e2e 第 345 行断言），外部使用者点开即 404；`index.html` 是教程网页，服务端路由并不读它。
- 建议：`package-release-03.js` 的 `INCLUDE_FILES` 建议同时放入 `docs/manual/workbench.html`（`index.html` 可保留供教程引用），`packSmoke()` 加一步 `GET /manual.html` 断言 200 且含 `CHALK Workbench · 手册`。

### P2-1　J3 重标工具三处行为/文档细节：同版本不落盘、`--root` 不是沙箱、错误只走 stdout

- 现象：同版本重标虽返回成功但不生成 `--out` 文件；`--root` 文档称"限沙箱"实为相对路径基准，输出可越出；错误信息全在 stdout，stderr 为空。
- 证据：`node scripts/save-relabel.js --save _a4work/battle-v03.json --to 0.3 --out _a4work/battle-v03-again.json --json` → EXIT=0，`changed:false, written:false`，随后 `ls _a4work/battle-v03-again.json` 不存在；人类模式仅打印 `unchanged: ... 已是 0.3`。`--out ../../escaped-root.json` → EXIT=0、`written:true`，文件落在包外 `extracted/escaped-root.json`（临时区，已删）；`--root _a4work` 时相对 `--save` 被解析为 `_a4work/_a4work/...` 报 ENOENT。`docs/RELEASE-NOTES-v0.3.md` 第 116 行写 `--root 限沙箱`，而 `scripts/save-relabel.js` 第 97–100 行只用 `rootDir` 做 `path.resolve` 基准；第 134–147 行人类模式与第 186 行 JSON 模式都把错误写 `console.log`（stdout），实测降级场景 stdout 有 `ERROR E_MIGRATION_OP: ...`、stderr 为空。
- 依据：发布说明第 72、116 行的用法描述与工具实际契约；外部脚本通常以非零退出码 + stderr 判错。
- 建议：同版本且显式给 `--out` 时也写出目标文件（或人类模式打印 `unchanged（未写文件）` 并让 JSON `outPath` 为空）；把文档改为"`--root` 为相对路径解析基准"或实现真越界校验；错误改 `console.error`。

### P2-2　CLI 输出路径沙箱与 Workbench/MCP 的"隐性前置"增加首次上手摩擦

- 现象：在解压目录内执行 `node src/cli.js save ... --out <临时目录绝对路径>` 被拒；`run-all --with-verify` 会在包根遗留 `.chalk-tmp/`；MCP 无 `--root` 参数、默认协议代际较新。
- 证据：`node src/cli.js save --lang 0.2 --system examples-v0.2/battle/system.chalk --content examples-v0.2/battle/content.chalkc --out "C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/j3/battle-v02.json" --json` → EXIT=1，`E_HOST_PATH_OUTSIDE_WORKSPACE: 路径越出工作区: C:/Users/pc/AppData/Local/Temp/chalk-audit/a4/j3/battle-v02.json`；包内 `save --help` 未单独说明"输出须在工作区根内"，只在 `--help` 末尾公共选项写"装载根（默认 cwd）"。Workbench：`POST /api/invoke` 用 `{"method":"workspace.validate","input":{"system":"system.chalk","content":"content.chalkc"}}` → `E_ARG_MISSING: 缺少 systemPaths`（需 `systemPaths`/`contentPaths` 数组），`/api/mode` 与源码能查到但手工 curl 先踩一次。MCP：`src/mcp/server.js` 的 `main()` 不解析 `--root`（只识别 `--enable-write`，其余参数静默忽略），根目录只能走 `CHALK_ROOT` 环境变量；裸 `initialize`（2025-06-18 握手）→ `-32601`，`tools/list` 无 `_meta` → `-32602`，`protocolVersion=2025-06-18` → `-32022`，必须用 2026-07-28 无状态 `_meta`。`run-all --with-verify` 后在解压包根发现 `.chalk-tmp/r1-verify-<pid>/`（6 组共 18 个存档）。
- 依据：`docs/WORKBENCH-MANUAL.md`、`docs/MCP-INTEGRATION.md`、`docs/HOST-API-V1.md` 均写明了正确形态，属"文档分散 + 报错不指路"，不阻断主流程（按文档/报错修正后全部成功）。
- 建议：`src/cli.js` 的 `save --out` 报错文案补一句"输出路径必须位于 `--root`/cwd 工作区内，或改用相对路径"；`RELEASE-NOTES-v0.3.md` 快速开始给 J3 与 Workbench `POST /api/invoke` 各放一条最小可复制示例（含 `systemPaths` 与 `_meta`）；`MCP-INTEGRATION.md` 顶部把 `CHALK_ROOT` 与 2026-07-28 代际做成"最小 30 秒接入"；`run-all` 结束时清理自建 `.chalk-tmp`（或在包内把临时目录指到系统临时目录）。

## 有效的部分

- 打包脚本：`PACK PASS` 退出码 0；默认冒烟 5 步 `validate-0.1=ok validate-0.2=ok validate-0.3=ok execute-0.3=ok demo-boundary-02=ok`；输出全部落 `--out` 指定目录与其同级 `.zip`，未污染仓库。
- `MANIFEST.json` 自洽：282 文件逐文件 sha256 与字节数全对、无缺失/无多余；`filesDigest` 重算一致；`totals` 一致；`layout` 12 项全部存在；zip 283 条目 = 282 + MANIFEST，解压后 283 文件；`schema/version/releaseVersion/releaseStatus/languageVersions` 语义与仓库 `src/core/lang.js`、`src/persist` 实测一致（0.1→0.9-r1、0.2→0.2、0.3→0.3、0.4→0.4）。
- 包内核心运行物齐全：`src/`（CLI、Host、MCP、core/sema/interp/runtime/persist）、`workbench/`（server.js + public 3 文件）、`examples/`（7 套 0.1 示例）与 `examples-v0.2/`（7 套 0.2 示例）、`tests/`、`tests-v0.2/`、`tests-v0.3/`（含 t40 夹具的 base-block 与 syntax）、`scripts/`（含 `run-all.js`、`save-relabel.js`、`check-doc-links.js`、`scan-no-game-terms.js`、`demo-boundary-02.js`、`package-release.js`）、`plugins/rider-chalk/`、`migrations/`、三份规范与三份版本说明。
- 0.3 语言面经包内 CLI 实测：`--lang 0.3` 校验字段块夹具通过（`languageVersion:"0.3"`，静态表 1/存档表 1/规则 2/约束 1/操作 2/命令 2）；`0.3 ⊇ 0.2` 实测成立（`examples-v0.2/battle` 在 `--lang 0.3` 下 `valid:true, rules:7`）。
- J3 重标主链路全通：`0.2→0.3` 只改 `languageVersion` 与重算 `checksum`（`fnv1a:2221ad48 → fnv1a:454960bb`），信封 11 键不变；0.3 引擎 `load`/`save inspect`/`save verify` 全绿（`valid/checksumOk/contractOk/invariantsOk` 均 true）；未重标的 0.2 档在 0.3 下按规范报 `E_SAVE_FORMAT`；`0.3→0.4`、`0.2→0.4` 成功；降级（0.3→0.2、0.2→0.1）与 `0.9-r1→0.3` 均 `E_MIGRATION_OP`；不存在文件 `E_ARG_TYPE`；缺 `--out` `E_ARG_TYPE`；`--help` 退出 0。
- Workbench：默认只读（`/api/mode` 的 `mode=readonly, enableWrite=false, writeMethods=[]`，17 个只读方法）；`GET /` 200（9780 字节 HTML，`/app.js` 200）；`POST /api/invoke` `workspace.validate` 对 0.1 示例与 0.3 夹具均返回 `ok:true, valid:true`；写方法在只读模式下 403 `E_WB_READONLY`；坏 JSON 400；服务进程可被干净终止（端口复测无监听）。
- MCP：stdio 协议帧干净（stdout 仅协议行，日志走 stderr）；`server/discover` 正常；默认只读 9 工具，写工具 `execute_command` 未注册（`E_MCP_UNKNOWN_TOOL`）；`chalk_validate` 在默认 0.1 与 `CHALK_LANG=0.3` 下分别给出 `languageVersion:"0.9-r1"` 与 `"0.3"`，0.3 夹具结果与 CLI 一致；`initialize` 被拒时错误里带 `supported:["2026-07-28"]`，指引明确。
- 包内 `scripts/scan-no-game-terms.js` → `SCAN PASS files=27 hits=0`；`tests-v0.3` 的 T-40（12/12）与 T-42-02/03/04/07 在包内通过，说明 0.3 功能测试与包构建/zip/幂等性测试本身设计合理。

## 建议优先级

1. **P0（同批修，发布前）**：在 `scripts/package-release-03.js` 补齐包内容——`INCLUDE_DIRS` 增 `tests-r5`（含 fixtures）；文档改为目录级收纳或至少补 `docs/0.2/data/**`、`docs/adr/**`、`docs/0.2/README.md`、`docs/0.2/18-R5-SAVE-RELABEL.md`、`docs/0.2/16/17-*.md`、`docs/adr/0027-*.md`、`docs/adr/0028-*.md`、`docs/spec/CHALK-SPEC-v0.4.md`、`docs/spec/CHALK-R2-SUBSET.md`、`docs/RELEASE-NOTES-v0.4.md`、`docs/MCP-SESSION-LOG.md`、`docs/WORKBENCH-HANDTEST.md`、`docs/screenshots/workbench-v0.1/**`、`docs/CHALK-0.2-GOALS.md`、`docs/manual/workbench.html`、`docs/research/composition-bench/**`、`prototypes/workbench-query/**`。若决定不补，则同步改写 `README.md`、`RELEASE-NOTES-v0.3.md`、`MANIFEST.verify` 与 `layout`，只声明包内真能跑的入口。
2. **P0（同批修）**：把 `node tests-v0.3/run.js`（断言 `failed=0`）、`node tests-v0.2/run.js`、解压目录 `node scripts/check-doc-links.js`、`GET /manual.html` 200 加入 `packSmoke()` 或 T-42 的"解压后独立跑"步骤；发布门禁不再只看 5 步冒烟。
3. **P1（同批修）**：`docs/manual/workbench.html` 进包（P1-3）；`tests-r5` 进包并把 `suiteR5` 写进 `MANIFEST.verify`（P1-2）；文档链接用"解压后 `check-doc-links` 为 0 断链"作为验收（P1-1）。
4. **P2（下批）**：J3 三处细节（同版本显式 `--out` 也落盘或明确提示、`--root` 文档与实现对齐、错误改走 stderr）；CLI `save --out` 报错文案与 Workbench `/api/invoke`、MCP `_meta`/`CHALK_ROOT` 的最小可复制示例；`run-all` 清理 `.chalk-tmp`。
5. **验证建议**：修完后复跑本报告步骤 3 的 5 条命令与步骤 4 的链接扫描，期望：`tests-v0.3` 26/26、`tests-v0.2` 78/78、`run-all --with-verify` 20/20、`tests-r5` 34/34、`check-doc-links` 0 断链、`/manual.html` 200，且 `MANIFEST.json` 的 `files` 与磁盘清单仍完全相等、`filesDigest` 可重算。
