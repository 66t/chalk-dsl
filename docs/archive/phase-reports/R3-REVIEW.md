# R3 首轮审查报告（独立复核）

> 审查日期：2026-12-27
> 审查对象：`docs/spec/CHALK-R3-SUBSET.md`（`v0.1-draft1`，465 行）、`docs/HOST-API-V1.md`（180 行）、`docs/adr/0016-R3-host-api-v1-freeze.md`、`docs/adr/0014-D14-single-host-api.md`、`docs/archive/phase-reports/R3.md`、`docs/archive/phase-reports/R3-REWORK.md`；实现 `src/core/{lexer,parser,ast,loader}.js`、`src/sema/{modules,template,analyzer}.js`、`src/host/api.js`、`src/mcp/server.js`、`workbench/server.js`、`workbench/public/*`；测试 `tests/r3/run.js`、`tests/conformance/{run,r3-spec-examples,host-v1}.js`、`tests/mcp/run.js`、`tests/workbench/e2e.js`、`scripts/verify/verify-r{1,2,3}.mjs`；背景文档 `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.5/§5.12、`docs/research/11-WORKBENCH-INFORMATION-ARCHITECTURE.md`、`docs/research/12-MCP-SPEC-AND-SECURITY.md` 及 `docs/research/fixtures/mcp/*.json`。
> 审查方式：静态阅读 + 全量实跑基线（回归/一致性/协议/E2E/自验）+ 自写探针对抗性复现（模板卫生、模块可见性、上限/优先级、Host 沙箱与游标、MCP 工具/资源穿越、Workbench 静态穿越/白名单/跨源/只读性）；**除新增本报告外，未修改仓库任何文件**。
> 审查者：妙手（CatPaw）内部独立子代理（与实现者无共享上下文）；**不是项目方签字，也不是外部独立评审**。
> 环境：Node.js v24.18.0；Windows 10 + PowerShell；工作目录 `E:\秘契资料\研究课题\[引擎]DRPG`（零第三方依赖、CommonJS）。
> 落盘说明：①所有探针脚本与夹具置于系统临时目录 `%TEMP%\r3-review-probe\`，复现完成后已整体删除，仓库内无残留；②本工作区在上级 git 仓库中未被跟踪（`git status --short -- .` 仅输出 `?? ./`），无 R3 改动前的可对比提交，因此「R1/R2 相位口径最小同步」只能按 `verify-r1.mjs`/`verify-r2.mjs` 现状内容与 `R3-REWORK.md` §2 声明交叉核对，无法做历史 diff；③以下所有数字均为本次本人实跑所得。

---

## 1. 结论先行

**总评：不通过（首轮；需返工后复审）。**

【事实】九条基线命令可复跑且全绿（本人实跑，见 §2.2）：

- `node tests/run.js` → `SUMMARY total=54 passed=54 failed=0 skipped=0`
- `node tests/conformance/run.js` → `CONFORMANCE total=271 passed=271 failed=0 coverageFailures=0`（spec 17、matrix 94、api 29、r3-spec-examples 12、host-v1 119）
- `node tests/r3/run.js` → `R3-TESTS total=35 passed=35 failed=0`
- `node tests/mcp/run.js` → `MCP-TESTS total=22 passed=22 failed=0`
- `node tests/workbench/e2e.js` → `WORKBENCH-E2E total=24 passed=24 failed=0`
- `node prototypes/workbench-query/e2e.js` → `共 20 项：通过 20，失败 0`
- `node scripts/verify/verify-r1.mjs` → `R1 SELF-CHECK: 52 passed, 0 failed`
- `node scripts/verify/verify-r2.mjs` → `R2 SELF-CHECK: 27 passed, 0 failed`
- `node scripts/verify/verify-r3.mjs` → `R3 SELF-CHECK: 42 passed, 0 failed`

【事实】本次独立复核确认 **阻断 0、高 2（A01、A02）、中 1（A03）、低 6（A04–A09），合计 9 项**。两条高严重度均落在 R3 语言层核心交付（卫生宏与模块可见性）：

1. **A01（高）** 嵌套 `APPLY` 的模板可见性按「最终顶层调用方模块」判定，而不是按书写该 `APPLY` 的模板所属模块判定：模块内**私有辅助模板**被同模块**导出模板**内部调用时，被误报 `E_TEMPLATE_UNDEFINED`（消息还是「不能从模块 app 使用」，而 `app` 从未书写该 `APPLY`），与规范 §3.2 的可见性规则字面冲突，且该模式无语法规避（只能被迫导出私有模板）。
2. **A02（高）** `$p` 注入的**枚举字面量**被模板卫生改名捕获：模板声明了同名枚举值时，调用方传入的 `@Red` 被改写成模板内部 `Red__T_1`；轻则合法程序报 `E_TYPE_MISMATCH`，重则把调用方 `Color.Red` **静默**当作模板内部 `Inner.Red`（`Inner__T_1` 的值）通过类型检查。直接违反 §4.2「实参中的标识符或字面量按原样注入」与 §5.2「由 `$p` 实参注入的名字不改名」，命中验收项 A2「模板内部名字不捕获调用者名字」。

【事实】中严重度 A03：规范 §8「Host API v1 冻结」摘表与 `docs/HOST-API-V1.md`、实现、119 项契约测试**多处不一致**（`save.load` 只读/写归类、`workspace.open` 归类与 `data` 形状、`analyze.impact` 缺 `affectedOperations`、`analyze.explainUnavailable` 入参、`save.*` 入参名、`workspace.validate` 入参）；实现侧与 `HOST-API-V1.md` 一致，需把规范 §8 校正为同一口径（`HOST-API-V1.md` 与 ADR-0016 都以 §8 为上游依据）。

【事实】其余六条低危（A04–A09）：MCP `tools/call` 不强制已发布的 `inputSchema` 且非字符串 `name` 会被 `String()` 强转执行；内容包内 `$param`、非字符串 `IMPORT` 路径的错误码与规范不符；`E_MODULE_CYCLE` 的 `related` 伪造 `line:1,col:1`、跨模块重名模板 `related` 为空；`README.md` 行数「实测」数字陈旧、`R3.md` A2/A4 引用了不存在的测试编号；少量测试断言与偏差登记缺项。

【事实】除上述问题外，R3 的主干能力经本人实测**未再发现问题**（§8）：模块后序装载/按规范化路径去重/菱形导入/传递导出、深度 16/17、模板体 200/201（未 `APPLY` 也检查）、生成顶层声明 2000/2090、有环优先于超深、生成物全量 sema（span 钉在最内层 `APPLY`、message 前缀、`related` 外→内+模板声明、归属调用方模块、进入 depGraph 与 strata）、Host API v1（15 方法、13 信封字段、8 诊断字段、未知方法 `E_ARG_TYPE` 且 `phase:'host'`、游标绑定与失效、路径沙箱拦 `..`/绝对路径/联接符号链接、原子落盘、`allowWrite:false` 拒 `command.execute`/`save.save`/`save.load` 而放行只读）、MCP（9 只读工具、**无写工具**、业务错误为正常结果、未知工具 `-32602 E_MCP_UNKNOWN_TOOL`、四类资源、`source/{module}` 仅按模块名查表不受路径穿越影响、stdout 仅协议帧、EOF 退出 0、非法 `CHALK_ROOT` 退出 1）、Workbench（仅绑 `127.0.0.1`、静态路径 32 组探测（含 4 组良性对照）全部符合预期（穿越/盘符/UNC/双编码/非法编码一律 400/403/404）、写/未知/大小写/原型键方法一律 403 `E_WB_READONLY` 且**未触达 Host**、跨源 403、revision 恒 0 且源码未变、前端无外链/无 `innerHTML`/无 `eval`、`el()` 全用 `textContent`）、防跑偏（无 Compiler/IR/字节码/产物、引擎目录不 require `fs`、无 `package.json`/`node_modules`、无游戏词、CLI/MCP/Workbench 仅 require Host API 或 Node 内置模块）、R1/R2 冻结纪律（最小同步未放松语义断言）。

【建议】返工优先级：

1. **A01**：嵌套 `APPLY` 的可见性判定改为按「`APPLY` 所在模板/模块」上下文（或另立 ADR 明确改写规范并说明私有模板必须导出），补跨模块私有辅助模板正例 + 负例；
2. **A02**：`$p` 注入的字面量克隆走独立路径（不改名），模板体内直接书写的枚举字面量仍按卫生改名；补「调用方字面量与模板内枚举值同名」的正/负例；
3. **A03**：规范 §8 摘表与 `docs/HOST-API-V1.md`/实现对齐（9 处差异，见 §5）；
4. **A04–A09** 逐项修正或给出书面口径；
5. 补齐 §10「必须返工」中的回归用例（含环优先于深度、生成物 strata、A01/A02 两例），重跑 §2.2 全部命令与本报告复现用例，更新 `R3.md`/`R3-REWORK.md` 后再复审。

---

## 2. 审查基线与已执行命令

### 2.1 规范基线（关键条款，行号为现状）

- `docs/spec/CHALK-R3-SUBSET.md`：
  - §2.2（第 42 行）：`$name` **只允许出现在 `TEMPLATE` 体内**；出现在模块顶层或内容包中 → `E_PARSE_UNEXPECTED`；
  - §2.3（第 53–55 行）：`IMPORT` 路径必须是字符串字面量，相对当前文件目录，禁止越出装载根；
  - §3.1（第 86–90 行）：模块 DAG、环 `E_MODULE_CYCLE`、单次装载（规范化相对路径去重）、后序装载；
  - §3.2（第 92–99 行）：可见性 `T.ownerModule === M.name || T.exported === true`；未导出模板只能被其所属模块使用，被其他模块 `APPLY` → `E_TEMPLATE_UNDEFINED`；跨模块重名 → `E_SEM_DUPLICATE`（定位两份声明）；`EXPORT` 校验 `E_MODULE_EXPORT`（定位 `EXPORT` 行）；导出物仅模板；
  - §3.3（第 103–106 行）：模块顶层 `APPLY` 生成物归调用方模块；模板体内 `APPLY` 生成物归外层模板调用方模块；
  - §4.1（第 108–116 行）：阶段顺序（装载 → 模板表 → 展开 → 单一 AST 全量 sema）；
  - §4.2（第 122–136 行）：参数替换表；**实参中的标识符或字面量按原样注入**；`E_TEMPLATE_ARITY`；`E_TEMPLATE_UNDEFINED`；未声明 `$x` → `E_TEMPLATE_ARG`；`LIMIT` 非负 Int 字面量；
  - §4.3（第 140–148 行）：深度 ≤16 `E_TEMPLATE_DEPTH`、模板体 ≤200 `E_TEMPLATE_LIMIT`、生成顶层声明总数 ≤2000 `E_TEMPLATE_LIMIT`、有环优先 `E_TEMPLATE_CYCLE`（进入第 N+1 次前检查调用栈）；
  - §4.4（第 150–160 行）：`expandedFrom`、span 钉在最内层 `APPLY`；
  - §5.2（第 164–176 行）：改名规则 `<Orig>__<TemplateName>_<n>`（n 为一次装载内全局序号，从 1 起）；顶层声明名、枚举名与枚举值、引用改名；**由 `$p` 实参注入的名字不改名**；列名/操作形参名/规则头变量等局部名不改名；
  - §5.3（第 178–182 行）：生成物走全量 sema；message 前缀 `模板 <Tpl> 展开产物: ...`；`related` 带来源链；
  - §6（第 185–192 行）：诊断形状与 `related` 条目；`E_MODULE_*`/`E_TEMPLATE_*` 触发点；
  - §7（第 195–207 行）：9 个新码；`E_MODULE_IMPORT` 含「`IMPORT` 路径不是字符串字面量」；
  - §8（第 209–233 行）：Host API v1 摘表（与 `HOST-API-V1.md` 的差异见 A03）；
  - §9（第 236–251 行）：MCP 协议 `2026-07-28` 无状态、5 个方法 + 可选 `ping`、9 个只读工具、不注册 5 个方法、`tools/call` 结果形状、未知工具 `-32602 E_MCP_UNKNOWN_TOOL`、4 类资源、`CHALK_ROOT`；
  - §10（第 253–262 行）：Workbench 形态、`127.0.0.1`、只读白名单（`workspace.close` 可含）、`403 E_WB_READONLY`、只读判定；
  - §11（第 264–465 行）：25 个 `chalk-*` 块（13 `chalk-file`、6 `chalk-open`、6 `chalk-query`），12 个可执行检查。
- `docs/HOST-API-V1.md`（冻结契约）：13 字段信封（第 25–41 行）、Host 层错误码表（第 52–66 行）、15 方法表（第 72–88 行）、`workspace.list` 语义（第 107–115 行）、`analyze.impact` 语义（第 117–126 行）、分页/游标（§5）、路径沙箱（§6）、兼容性承诺（§7）。
- `docs/adr/0016-R3-host-api-v1-freeze.md`：`API_VERSION='1.0'`、15 方法、13 字段、仅增 2 个只读方法、`languageVersion` 保持 `'0.9-r1'`、`analyze.prove` 不在 v1。
- `docs/adr/0014-D14-single-host-api.md`：三端只经 Host API；「Workbench/MCP 不直接碰 `.chalk`/`.chalkc`/存档」；「客户端文件系统访问审计（仅 Host 读写）」（MCP `source` 例外已在 `R3.md` §6.1 登记）。
- `docs/archive/plans/GRL-PROJECT-PLAN.md` §5.5（R3 WBS R3-1…R3-9、围栏、9 项验收）、§5.12（锚点/围栏总表/DoD/门禁/报告模板）。
- `docs/research/fixtures/mcp/*.json`：`server-discover.result.json`（`resultType/protocolVersion/serverInfo/capabilities`）、`query.tools-call.result.json`（`resultType:'complete'`、`isError:false`、`content` 文本 = `structuredContent` 的 JSON 串、`structuredContent` 末尾追加 `tool`）、`error-unknown-tool.json`（`-32602` + `data:{code:'E_MCP_UNKNOWN_TOOL', tool}`）、`error-stale-revision.result.json`（业务错误为正常结果、`isError:false`）——实现形状与夹具一致（`apiVersion` 按冻结为 `1.0`、工具名按规范 §9 使用 `chalk_*` 前缀，属预期差异）。

### 2.2 已执行的审查命令（全部本人实跑，2026-12-27）

```text
node -v
→ v24.18.0

node tests/run.js
→ SUMMARY total=54 passed=54 failed=0 skipped=0

node tests/conformance/run.js
→ [spec-examples] total=17 passed=17 failed=0
→ [matrix] total=94 passed=94 failed=0 features=13 coverageFailures=0
→ [api] total=29 passed=29 failed=0
→ [r3-spec-examples] total=12 passed=12 failed=0
→ [host-v1] total=119 passed=119 failed=0
→ CONFORMANCE total=271 passed=271 failed=0 coverageFailures=0

node tests/r3/run.js
→ R3-TESTS total=35 passed=35 failed=0

node tests/mcp/run.js
→ MCP-TESTS total=22 passed=22 failed=0

node tests/workbench/e2e.js
→ WORKBENCH-E2E total=24 passed=24 failed=0

node prototypes/workbench-query/e2e.js
→ 共 20 项：通过 20，失败 0

node scripts/verify/verify-r1.mjs
→ R1 SELF-CHECK: 52 passed, 0 failed

node scripts/verify/verify-r2.mjs
→ R2 SELF-CHECK: 27 passed, 0 failed

node scripts/verify/verify-r3.mjs
→ R3 SELF-CHECK: 42 passed, 0 failed
```

另以系统临时目录探针（`node` 脚本 + 内联 `node -e`，均已删除）直接调用 `src/core/loader.js`、`src/sema/{modules,template}.js`、`src/core/parser.js`、`src/host/api.js`、`src/mcp/server.js`（stdio 子进程）、`workbench/server.js`（真实 HTTP）构造对抗用例；所有探针夹具均位于 `%TEMP%\r3-review-probe\`（`ws/` 与 `outside/`，含 `linkdir` 目录联接），审查结束已 `rm -rf` 删除，仓库内无临时文件（`find tests -maxdepth 3 -name ".tmp*"` 实测 0 项）。

---

## 3. 问题总表

| 编号 | 严重级 | 问题 | 规范依据 | 影响验收项 |
|---|---|---|---|---|
| A01 | **高** | 嵌套 `APPLY` 的可见性按最终顶层调用方模块判定，同模块私有辅助模板被导出模板调用时误报 `E_TEMPLATE_UNDEFINED` | 规范 §3.2（第 94–96 行）、§3.3（第 103–106 行） | 验收 A1（跨模块复用）；R3-3 |
| A02 | **高** | `$p` 注入的枚举字面量被卫生改名捕获（同名枚举值时改写；可静默改型） | 规范 §4.2（第 130–132 行）、§5.2（第 168 行） | 验收 A2（卫生性）；R3-2 |
| A03 | 中 | 规范 §8 Host API v1 摘表与 `HOST-API-V1.md`/实现/契约测试多处不一致（9 处） | 规范 §8、`HOST-API-V1.md` §3、ADR-0016 | 验收 A5（冻结）；R3-6 |
| A04 | 低 | MCP `tools/call` 不校验已发布 `inputSchema`（`additionalProperties:false` 名不副实）；非字符串 `params.name` 被 `String()` 强转执行 | 规范 §9（第 245–250 行） | 验收 A6；R3-7 |
| A05 | 低 | 内容包内 `$param` 报 `E_PARSE_EXPECTED`/`E_PARSE_INVALID_CONTENT`，规范要求 `E_PARSE_UNEXPECTED` | 规范 §2.2（第 42 行） | 验收 A3；R3-1 |
| A06 | 低 | 非字符串 `IMPORT` 路径报 `E_PARSE_EXPECTED`，规范要求 `E_MODULE_IMPORT` | 规范 §7（第 196 行） | 验收 A3；R3-4 |
| A07 | 低 | 诊断精度：`E_MODULE_CYCLE` 的 `related` 伪造 `line:1,col:1`；跨模块重名模板 `related` 为空且无行列；规范 §6 对 `E_TEMPLATE_LIMIT` 定位表述与实现/测试不一致 | 规范 §3.1、§3.2、§6 | 验收 A3；R3-4 |
| A08 | 低 | 文档数字/证据失真：`README.md` 第 56 行三项「实测」行数陈旧；`R3.md` A2/A4 引用不存在的测试编号；计划 WBS R3-7 的 `explain` 工具差异未登记 | 报告真实性（验收 A9） | 验收 A9 |
| A09 | 低 | 测试/偏差登记缺口：`E_TEMPLATE_ARITY`/`E_TEMPLATE_CYCLE` 无单元断言、环优先于深度无测试、生成物 strata 无断言；`R3.md` §6 偏差 #4 未列 405/404/500 | 计划 §5.12.4 DoD（正例+反例） | 验收 A3/A4/A7/A9 |

---

## 4. 高严重度问题

### A01【高】嵌套 `APPLY` 的模板可见性按「最终顶层调用方模块」判定，同模块私有辅助模板被导出模板引用即被误拒

【事实】规范 §3.2（第 94–96 行）规定：「可见性：模块 M 可 `APPLY` 模板 T，当且仅当 `T.ownerModule === M.name` 或 `T.exported === true`；未导出的模板只能被其所属模块使用；被其他模块 `APPLY` → `E_TEMPLATE_UNDEFINED`」。§3.3（第 103–106 行）只规定「模板体内 `APPLY U(...)` 生成的声明归属外层模板的调用方模块」，未规定嵌套 `APPLY` 的可见性改为按顶层调用方判定。

【事实】实现把「当前模块」一路沿用为最终顶层调用方模块：

- `src/sema/template.js:339` `function expandApply(apply, mod, ctx, frames, parentEnv)`，注释写明 `mod` 是「调用方模块（生成物归属）」；
- `src/sema/template.js:412` 处理模板体内嵌套 `APPLY` 时递归仍传 `mod`：`const sub = expandApply(item, mod, ctx, envFrames, env);`，没有切换为「当前模板所属模块」；
- `src/sema/template.js:357-359`：

  ```js
  if (tpl.ownerRel !== mod.rel && !tpl.exported) {
    throw tplErr('E_TEMPLATE_UNDEFINED', `模板 ${tname} 未导出，不能从模块 ${mod.name} 使用`, span, relatedOuter);
  }
  ```

【复现】（系统临时目录探针，已删除；等价内联命令可直接复现）：

```js
// node -e ...，cwd = 仓库根
const { loadModel } = require('./src/core/loader.js');
function run(files) {
  const resolver = (rel) => ({ rel, source: files[rel] });
  try { const m = loadModel({ systemSource: files['main.chalk'], systemFile: 'main.chalk', resolver });
        return 'OK tables=' + Object.keys(m.tables); }
  catch (e) { return `${e.code} ${e.file}:${e.line}:${e.col} | ${e.message} | related=${JSON.stringify(e.related)}`; }
}
console.log(run({
  'main.chalk': 'MODULE app\nIMPORT "lib.chalk"\nAPPLY Pub(X);\n',
  'lib.chalk':  'MODULE lib\nEXPORT Pub\nTEMPLATE Hint($t) BEGIN TABLE $t { KEY(id) id Int }; END\nTEMPLATE Pub($t) BEGIN APPLY Hint($t); END\n',
}));
```

实测输出（2026-12-27）：

```text
E_TEMPLATE_UNDEFINED lib.chalk:4:24 | 模板 Hint 未导出，不能从模块 app 使用 | related=[{"kind":"expansion","template":"Pub","file":"main.chalk","line":3,"col":1}]
```

对照（同一探针，仅改输入）：

```text
nested exported : OK tables=X          # lib 的 EXPORT 改为 "Pub, Hint"
same-module     : OK tables=X          # 单文件 MODULE lib 中 APPLY Pub(X)，Pub 体内 APPLY Hint(...)
```

【事实】对照说明：`Hint` 的 `ownerModule` 恰是 `lib`，书写 `APPLY Hint(...)` 的 `Pub` 也属于 `lib`；按 §3.2 的字面规则应放行（`T.ownerModule === M.name`，M 为 `APPLY` 所在模块）。实现却按 `app` 判定并报错，诊断消息「不能从模块 app 使用」与被拒位置 `lib.chalk:4:24`（`app` 从未书写该语句）自相矛盾。

【事实】既有测试只覆盖「其他模块直接顶层 `APPLY` 未导出模板」（`tests/r3/run.js:207` `R3-B07`），未覆盖「导出模板体内调用本模块私有模板」，因此未暴露。

【影响】
- 模块化协作被破坏：任何「模块导出若干入口模板、内部复用私有辅助模板（表/视图/规则骨架）」的正常结构，只要导出模板体内嵌套 `APPLY` 了未导出的辅助模板，就无法被其他模块复用，而无语法层面的规避手段（只能把辅助模板也导出，违背 `EXPORT` 的设计目的，并进一步污染全局模板命名空间，因为模板名全局唯一）。
- 规范与实现口径不一致且两种口径都未落字：若实现者本意是「嵌套 APPLY 视为最终调用方的 APPLY」，则该语义未写入 §3.2/§3.3（属语义漂移，需要 ADR/规范修订）；若不是，则是实现 bug。无论哪种，现状是「规范说 A、实现做 B、诊断消息作 C」，第三方无法据规范预测行为。
- 验收 A1「跨模块组合」在含私有辅助模板的场景下不通过；R3-3「跨模块模板复用」受损。

【建议返工】
1. 首选（贴合规范字面）：嵌套 `APPLY` 的可见性按「书写该 `APPLY` 的模板所属模块」（`tpl.ownerMod` / 传入的当前模板 `ownerRel`）判定；生成物归属仍按 §3.3 归外层调用方模块（两件事分开：归属用 `mod`，可见性用 `tpl.ownerMod`）。错误消息中的模块名同步改为书写方模块。
2. 若坚持「嵌套 `APPLY` 按最终调用方判定」，必须在规范 §3.2/§3.3 明写该规则、把 R3-3 语义写清（「私有辅助模板不可被跨模块间接使用」），并在 `R3.md` 偏差清单登记；`related` 也应把中间模板所属模块写清，避免「不能从模块 app 使用」这类误导消息。
3. 无论选哪种，补 3 条回归：`导出模板→同模块私有模板`（跨模块复用）；`导出模板→同模块私有模板`（同模块调用）；`导出模板→他模块私有模板`（必须 `E_TEMPLATE_UNDEFINED`，span/related 正确）。

---

### A02【高】`$p` 实参注入的枚举字面量被卫生改名捕获（`cloneLit` 对注入值与模板体内字面量未区分）

【事实】规范 §4.2（第 130–132 行）规定：「实参中的标识符或字面量**按原样**注入（不做字符串拼接、不二次解析……）」；§5.2（第 168 行）改名规则规定：「顶层声明名、枚举名/枚举值、引用同步改名；**由 `$p` 实参注入的名字不改名**；列名/操作形参名/规则头变量等局部名不改名」。

【事实】实现中，无论模板体内直接书写的枚举字面量，还是由实参注入的枚举字面量，都汇聚到同一个 `cloneLit`，并对同名枚举值一律改名：

- `src/sema/template.js:123-127`：

  ```js
  function cloneLit(lit, env) {
    if (lit.kind === 'EnumLit') {
      return node('EnumLit', env.callSpan, { name: env.renames.get(lit.name) || lit.name });
    }
    return node('Lit', env.callSpan, { type: lit.type, value: lit.value });
  }
  ```

- `src/sema/template.js:136`（`cloneExpr` 的 `ParamRef` 分支）：`if (spec.kind === 'lit') return cloneLit(spec.node, env);`
- `src/sema/template.js:178`（`cloneTerm` 的 `ParamRef` 分支）：同样 `return cloneLit(spec.node, env);`
- 模板体内直接书写的枚举字面量经 `cloneExpr` 的 `case 'EnumLit': return cloneLit(e, env);` 走同一函数（这一条是正确的：模板体内 `@Red` 指模板自己声明的枚举值，应改为 `Red__T_1`）。

【复现一（合法程序被误拒）】：

```js
const src = 'MODULE main\nENUM Color { Red, Blue }\n' +
  'TEMPLATE T($x) BEGIN ENUM Inner { Red, Blue }; TABLE Mark { KEY(id) id Int, c Color }; RULE HasRed(id) { Mark(id, $x) }; END\n' +
  'APPLY T(@Red);\n';
try { loadModel({ systemSource: src, systemFile: 'main.chalk' }); } catch (e) { /* print */ }
```

实测输出：

```text
E_TYPE_MISMATCH main.chalk:4:1 | 模板 T 展开产物: 类型不匹配：期望 Color，实际 Inner__T_1 | related=[{"kind":"expansion","template":"T","file":"main.chalk","line":4,"col":1},{"kind":"template-decl","template":"T","file":"main.chalk","line":3,"col":1}]
```

对照（模板只声明 `ENUM Inner { Green }`、无同名枚举值）：`OK rules= [ 'HasRed__T_1' ]`，`Inner__T_1` 的枚举值为 `["Green__T_1"]`。即：仅当模板内部枚举值 `Red` 与调用方传入的字面量同名时出错——正是「模板内部名字捕获调用者/注入名字」。

【复现二（静默改型，比报错更严重）】：

```js
const src = 'MODULE main\nENUM Color { Red, Blue }\n' +
  'TEMPLATE T($x) BEGIN ENUM Inner { Red, Blue }; TABLE Mark { KEY(id) id Int, c Inner }; RULE Put(id) { Mark(id, $x) }; END\n' +
  'APPLY T(@Red);\n';
const m = loadModel({ systemSource: src, systemFile: 'main.chalk' });
```

实测输出：

```text
CAPTURE: load OK (no type error!) rules=[ 'Put__T_1' ] enum=["Red__T_1","Blue__T_1"]
atom arg= {"kind":"EnumLit","span":{"file":"main.chalk","line":4,"col":1},"name":"Red__T_1","expandedFrom":{...}}
```

说明：调用方传入的 `Color.Red`（枚举 `Color`）本应与模板内部 `Inner` 列类型不符（按「按原样注入」应报 `E_TYPE_MISMATCH`，期望 `Inner__T_1` 实际 `Color`）；由于注入字面量被改名为 `Red__T_1`，它变成了模板内部 `Inner__T_1` 的合法枚举值，**类型检查被绕过、语义被改写**。这正是 §5.2 与验收项 A2「模板内部名字不捕获调用者名字」要防的捕获。

【事实】对照实验确认模板体内直接书写的枚举字面量改名路径本身正确：`TEMPLATE T() BEGIN ENUM Inner { Red, Blue }; ...; RULE HasRed(id) { Mark(id, @Red) }; END APPLY T();` 实测生成规则体 `EnumLit name="Red__T_1"`，枚举值 `["Red__T_1","Blue__T_1"]`。即问题只出在**实参注入**路径复用了改名版 `cloneLit`。

【事实】既有测试 `tests/r3/run.js:267` `R3-C01` 只断言「`$p` 注入**标识符**不改名」，`R3-C03` 只断言模板体内枚举改名；规范示例 §11.2 也只测标识符注入。因此未覆盖「注入字面量与模板内枚举值同名」。

【影响】
- 卫生宏的核心承诺（模板内部名字不捕获调用者/注入名字）被破坏；验收项 A2 不通过。
- 合法模板只要同时「声明自己的 ENUM」并「接收枚举字面量参数」就可能误报 `E_TYPE_MISMATCH`，且错误消息（期望 `Color`，实际 `Inner__T_1`）会把人引向错误方向。
- 更严重的是同名且列类型为模板内部枚举时静默通过，生成物的含义不是调用方写的含义——违反 R3-1/R3-2「只做结构化替换、按原样注入」的冻结承诺。

【建议返工】
1. 拆分两条克隆路径：`cloneLit(lit, env)` 保留改名（模板体内直接书写的字面量）；新增 `cloneArgLit(lit, env)` **不改名**、原样保留 `lit.name`（仅重建 span/来源标记），在 `cloneExpr`/`cloneTerm` 的 `ParamRef` 分支（`spec.kind === 'lit'`）改用 `cloneArgLit`；必要时检查其他调用点（`Limit`、约束目标、操作条件/效果表达式等凡从 `spec.node` 克隆处，需全量排查 `spec.kind === 'lit'` 的消费点）。
2. 补 4 条回归：① 注入 `@Red` + 模板内 `ENUM Inner { Red }` + 列为调用方枚举 → 成功且 `EnumLit name==='Red'`；② 注入 `@Red` + 模板内 `ENUM Inner { Red }` + 列为 `Inner` → `E_TYPE_MISMATCH`（不得静默通过）；③ 注入 `@Red` + 模板内无同名枚举值 → 成功；④ 模板体内直接书写 `@Red`（自有枚举）→ 仍改名为 `Red__T_1`。并补规范 §11.2 一个对应可执行块。

---

## 5. 中严重度问题

### A03【中】规范 §8「Host API v1 冻结」摘表与 `HOST-API-V1.md`、实现、契约测试多处不一致

【事实】规范 §8（第 215–231 行）是 R3 冻结子集的 Host API 摘要，且 `docs/HOST-API-V1.md` 第 5 行与 ADR-0016 都写明上游依据含 `CHALK-R3-SUBSET.md §8`。逐行对照 `docs/HOST-API-V1.md` §3（第 72–88 行）与实现 `src/host/api.js`（并由 `tests/conformance/host-v1.js` 119 项与本人实测确认「实现 = HOST-API-V1.md」），发现以下 9 处不一致：

| # | 方法 | 规范 §8（第 217–231 行） | `HOST-API-V1.md`（第 74–88 行）与实现实测 |
|---|---|---|---|
| 1 | `workspace.open` | 读写列「**只读（登记工作区）**」；输入仅 `systemPaths (+contentPaths)`；data `{ workspaceId, summary, revision: 0 }` | 会话；输入含 `seed?/savePath?/newInstance?/evalLimit?/systemVersion?`；data `{ workspaceId, instanceId, revision, system, contentPack, saveSummary }`，**无 `summary` 键**（实测 open 返回 data 键为 `workspaceId, instanceId, revision, system, contentPack, saveSummary`） |
| 2 | `save.load` | 读写列「**只读（读文件到内存）**」；输入仅 `path` | 写；输入 `workspaceId, expectedRevision, requestId, savePath（或 saveId/file）`；`allowWrite:false` 下返回 `E_PERMISSION_DENIED`（实测 `[ro load] E_PERMISSION_DENIED`） |
| 3 | `analyze.impact` | data `{ target, directlyAffected, transitivelyAffected, affectedCommands, affectedViews, affectedRules }`，**缺 `affectedOperations`** | data 含 `affectedOperations`；实测与 `R3-D03` 断言含 `affectedOperations` |
| 4 | `save.save` | 输入 `workspaceId, path`；data `{ path, ... }` | 输入 `workspaceId, expectedRevision, requestId` + `savePath/file/name` 三选一；data `{ saveId, savePath, checksum, revision, formatVersion }` |
| 5 | `save.replay` | 输入 `path` | 输入 `workspaceId, savePath（或 saveId/file）` |
| 6 | `analyze.explainUnavailable` | 输入 `workspaceId, query` | 输入 `workspaceId, command, args?`（`src/host/api.js:958-962` 读 `input.command/input.args`） |
| 7 | `workspace.validate` | 输入只 `systemPaths (+contentPaths)`；data `{ valid, summary, diagnostics }` | 另支持 `workspaceId` 重校验与 `evalLimit/systemVersion`；data `{ valid:true, diagnostics:[], summary }`（实测 `validate(wsId)` 成功） |
| 8 | `query.run` | data `{ columns, rows, total, rowCount, truncated, elapsedMs }` | data 另含 `nextCursor` 与 `revision`（`src/host/api.js:881-893`） |
| 9 | `workspace.close` / 表头 | 「15 个，新增 2 个只读方法」 | 一致（无问题）；但表中 `workspace.open` 被标只读与 `allowWrite:false` 语义口径不统一（见 #1） |

【事实】实测样本（Host 直调，`allowWrite:false`）：

```text
workspace.open  → ok=true data keys = workspaceId, instanceId, revision, system, contentPack, saveSummary
[ro] save.load  → E_PERMISSION_DENIED（save.load 属写，规范 §8 却标只读）
analyze.explainUnavailable({workspaceId, command:'ReqUp', args:{who:1}}) → 正常返回（说明入参是 command/args 而非 query）
```

【影响】
- 「冻结」规范与冻结契约文档互相矛盾；R4/R5 的客户端（Workbench/MCP 新工具、三端一致性套件）若按 §8 摘表实现，会把 `save.load` 当只读方法调用（只读 Host 下必被拒）、按 `path` 字段调用 `save.*`、读取 `workspace.open` 的 `summary`、按 `query` 入参调 `explainUnavailable`——全部与实现不符。
- `R3-REWORK.md` §1 已修过 `§8` 的「15 字段」笔误（S3），说明该表被当作规范正文维护过，但未与实现逐格核对，属文档漂移而非已登记偏差（`R3.md` §6 的五条偏差未含 §8）。
- 实现与 `HOST-API-V1.md` 一致、契约测试 119 项守护，因此**不是实现缺陷**，但规范 §8 必须校正，否则「文档—实现漂移」门禁（计划 §5.12.5）不通过。

【建议返工】
1. 以 `docs/HOST-API-V1.md` 与 `src/host/api.js` 为准，重写规范 §8 的方法表（至少修正 #1–#8），或在 §8 表头明确「此表为摘要，字段级口径以 `docs/HOST-API-V1.md` 为唯一契约」并逐格对齐；建议直接对齐，避免两表并行维护。
2. `verify-r3.mjs` 增加一处机械核对（例如断言 §8 表中 `save.load` 行含「写」、`analyze.impact` 行含 `affectedOperations`、`HOST-API-V1.md` 与 §8 的方法行数均为 15），防止再次漂移。
3. 校核后把该修正登记进 `R3-REWORK.md`（沿 S1–S3 的先例，编号 S4）。

---

## 6. 低严重度问题

### A04【低】MCP `tools/call` 不校验已发布的 `inputSchema`，且非字符串 `params.name` 被 `String()` 强转后执行

【事实】`src/mcp/server.js` 的 `TOOL_DEFS` 为 9 个工具全部声明了 `inputSchema`，并带 `additionalProperties:false` 与 `required` 列表（如 `chalk_query` 的 `required:['workspaceId','query']`）。但 `handleToolsCall` 直接把 `params.arguments` 原样交给 `host.invoke(tool.method, args)`，没有按 `inputSchema` 校验；`params.name` 用 `rawName == null ? '' : String(rawName)` 强转（源码 `const toolName = typeof rawName === 'string' ? rawName : (rawName == null ? '' : String(rawName));`）。

【复现】（MCP stdio 子进程，`CHALK_ROOT` 指向临时夹具，已删除）：

```text
[tools/list count] 9
[extra-arg] result isError=false ok=true                        # arguments={evil:true, __proto__x:1} 被接受（违反 additionalProperties:false）
[missing-required] result isError=false code=E_ARG_MISSING tool=chalk_query
[wrong-types] isError=false code=E_ARG_MISSING phase=host       # workspaceId:123, query:456 透传到 Host
[name-array] RESULT isError=false tool=chalk_workspace_list ok=true   # params.name = ["chalk_workspace_list"] 被 String() 强转为合法工具名并执行
[proto-args] RESULT ok=true                                     # arguments={constructor:1,toString:2,hasOwnProperty:3} 被接受
```

对照：标量非字符串 `name:123` → `-32602 {"code":"E_MCP_UNKNOWN_TOOL","tool":"123"}`（可接受）；数组 `["chalk_workspace_list"]` 则**成功执行**了工具，暴露「`params.name` 应为字符串」未校验。

【事实】另外已核对：**工具入参 schema 声明的所有字段 Host 均接受**（无「声明但被 Host 拒绝」的字段）——逐工具带全量可选字段实测：`chalk_validate`（systemPaths/contentPaths/evalLimit/systemVersion/workspaceId）`ok=true`；`chalk_open`（+seed/newInstance/savePath/evalLimit/systemVersion）`ok=true`；`chalk_list_objects`（kinds/filter/limit/cursor）`ok=true`；`chalk_describe_object` `ok=true`；`chalk_read_table`（orderBy/columns/limit）`ok=true`；`chalk_query` `ok=true`；`chalk_dry_run`（args）返回业务不可用（正常结果）；`chalk_impact` `ok=true`；`chalk_workspace_list` `ok=true`。唯一失败项是我传入 `filter:{}`（空对象不是合法叶子谓词），Host 报 `E_ARG_TYPE 未知列: undefined`——属错误消息里出现 `undefined` 的措辞小疵，不单列。

【影响】
- 客户端（AI 客户端）据 `inputSchema` 判断调用合法性时会得出错误结论：多余字段本应被拒却被接受并静默忽略（拼错字段名的调用不会报「未知字段」，只是被忽略）。
- `params.name` 的数组/对象强转是 JSON-RPC 类型松散点；当前不构成权限绕过（仍只映射到 9 个只读工具、Host 侧 `allowWrite:false` 双保险、实参仍由 Host 校验），但应在 MCP 层按 JSON-RPC/MCP 约定拒绝非字符串 `name`。
- 优先级低：不触达写路径、不放大权限；`tests/mcp/run.js` 22 项已覆盖业务错误为正常结果、未知工具等主契约。

【建议返工/R4】
1. `handleToolsCall` 入口增加：`typeof rawName === 'string'`（否则 `-32602 E_MCP_INVALID_PARAMS`）；按 `TOOL_DEFS[name].inputSchema` 做最小校验（`required` 缺失、`additionalProperties:false` 下出现未声明字段、顶层类型不符 → `-32602 E_MCP_INVALID_PARAMS`），类型级细节可继续由 Host 校验兜底；
2. 补 3 条 MCP 测试（多余字段被拒、缺失必填字段的处置口径写清、非字符串 `name` 被拒）。

### A05【低】内容包内 `$param` 的错误码与规范 §2.2 不符

【事实】规范 §2.2（第 42 行）：「`$name` 只允许出现在 `TEMPLATE` 体内；出现在模块顶层或内容包中 → `E_PARSE_UNEXPECTED`」。实测（`parseContent`）：

```text
CONTENT PACK "c" VERSION 1;\nT: ($x);   → E_PARSE_EXPECTED c.chalkc:2:5 | 期望字面量，实际 param "x"
CONTENT PACK "c" VERSION 1;\n$t: (1);   → E_PARSE_INVALID_CONTENT c.chalkc:2:1 | 内容包只允许数据行，实际 param "t"
CONTENT PACK "c" VERSION 1;\nT: (1);    → OK（正常内容包）
```

模块顶层 `$x` 经 `R3-A01` 测试确实为 `E_PARSE_UNEXPECTED`，仅内容包两处与规范不符（`$x` 出现在值位置报 `E_PARSE_EXPECTED`，出现在行首报 `E_PARSE_INVALID_CONTENT`）。

【影响】仅错误码口径（均为词法/语法期拒绝，不会误放行）；若调用方按规范码表断言 `E_PARSE_UNEXPECTED` 会失败。

【建议返工/R4】二选一：① 内容包解析遇到 `param` token 时统一抛 `E_PARSE_UNEXPECTED`（与顶层一致）；② 若认为 `E_PARSE_EXPECTED`/`E_PARSE_INVALID_CONTENT` 更自然，则改规范 §2.2 措辞为「→ 语法错误（`E_PARSE_*`）」。现状「规范写死一个码、实现在两处用另外两个码」需收敛。

### A06【低】非字符串字面量 `IMPORT` 路径报 `E_PARSE_EXPECTED`，规范 §7 要求 `E_MODULE_IMPORT`

【事实】规范 §7（第 196 行）：`E_MODULE_IMPORT` 触发条件含「`IMPORT` 路径不是字符串字面量」；规范 §2.3（第 53 行）规定路径必须是字符串字面量，注释写「导入省略路径时的简写不支持」。实测（`loadModel`，解析期即失败）：

```text
IMPORT 123            → E_PARSE_EXPECTED main.chalk:2:8 | IMPORT 后需要字符串路径，实际 int 123
IMPORT true           → E_PARSE_EXPECTED main.chalk:2:8 | IMPORT 后需要字符串路径，实际 'true'
IMPORT @E             → E_PARSE_EXPECTED main.chalk:2:8 | IMPORT 后需要字符串路径，实际 enum "E"
IMPORT $x             → E_PARSE_EXPECTED main.chalk:2:8 | IMPORT 后需要字符串路径，实际 param "x"
IMPORT CONCAT("a")    → E_PARSE_EXPECTED main.chalk:2:8 | IMPORT 后需要字符串路径，实际 ident "CONCAT"
```

均被拒绝（行为安全），但错误码是解析期 `E_PARSE_EXPECTED`（实测经 Host `workspace.open` 返回 `ok:false, code:'E_PARSE_EXPECTED', phase:'load'`；`workspace.validate` 同），与规范 §7 的 `E_MODULE_IMPORT` 不一致；规范 §7 的这条触发子句在当前实现下永远走不到（解析器先拦）。

【影响】错误码口径；测试若按 §7 表写「非字符串路径 → E_MODULE_IMPORT」会失败。

【建议返工/R4】首选改规范 §7 删去「`IMPORT` 路径不是字符串字面量」子句（归入 `E_PARSE_EXPECTED` 并注明实际触发位置），或让 parser 对 `IMPORT` 非字符串实参抛 `ChalkError('E_MODULE_IMPORT', …, phase:'load')`；同步 `R3.md`/规范 §2.3 的措辞。

### A07【低】诊断定位/`related` 精度三处不足

【事实】（1）`E_MODULE_CYCLE` 的 `related` 伪造行列：`src/sema/modules.js:75` 与 `:96` 均写死 `({ kind: 'import-cycle', file: r, line: 1, col: 1 })`。实测（main.chalk 第 2 行 `IMPORT "b.chalk"`，b.chalk 第 2 行 `IMPORT "main.chalk"`）：

```text
A07 cycle: E_MODULE_CYCLE b.chalk:2:1 | 模块导入环: main.chalk -> b.chalk -> main.chalk
related= [{"kind":"import-cycle","file":"main.chalk","line":1,"col":1},{"kind":"import-cycle","file":"b.chalk","line":1,"col":1}]
```

主诊断 `b.chalk:2:1` 正确（指向触发环的 `IMPORT`），但 `related` 里的两处行列是编造的（实际环上 `IMPORT` 均在第 2 行）。规范 §3.1（第 88 行）要求「`related` 给出环上首节点（若可判定）」——现在给得出文件却给假行列，读者按 `related` 定位会落到文件第 1 行（对 `MODULE` 行）。`loadModules` 在装载时已持有 `imp.span`（`stackRels` 只需伴随记录 `importStack` 的 span 即可给出真实行列）。

（2）跨模块重名模板的 `E_SEM_DUPLICATE` 无 `related`：`src/sema/template.js:66-68`：

```js
if (templates.has(tpl.name)) {
  const prev = templates.get(tpl.name);
  throw tplErr('E_SEM_DUPLICATE', `模板名跨模块重复: ${tpl.name}（已定义于 ${prev.ownerFile}）`, tpl.span);
}
```

实测（main.chalk 第 3 行 `TEMPLATE Dup(...)`；lib.chalk 第 5 行 `TEMPLATE Dup(...)`）：

```text
A07b dup tpl: E_SEM_DUPLICATE main.chalk:3:1 | 模板名跨模块重复: Dup（已定义于 lib.chalk） | related= []
```

主 span 在第二份声明（main.chalk:3:1），`related` 空，消息只给「已定义于 lib.chalk」不给行列；规范 §3.2（第 92 行）要求「定位两份声明」。同模块重名（`:63-65`）也一样只有一份 span（同文件尚可接受）。`templates.set` 时已存下 `prev`（含 `span`/`ownerMod`/`tpl.span`），补 `related` 成本很低。

（3）规范 §6（第 189 行）写「`E_TEMPLATE_LIMIT` 指向触发它的 `APPLY` 调用点」，但「模板体语句数 > 200」的检查发生在 `TEMPLATE` 声明处（`src/sema/template.js:71-72`，`tpl.span`），此时可能根本没有 `APPLY`（规范 §4.3 明确该检查对未被 `APPLY` 的模板也生效，`R3-C08` 即如此断言）：

```text
（C08 断言）模板体 201 条语句、从未被 APPLY → E_TEMPLATE_LIMIT 的 span = TEMPLATE 声明处（main.chalk:2:1 附近）
```

规范 §6 该句只对「生成总数 > 2000」（`template.js:420-421`，span=APPLY）成立，对「模板体 > 200」不成立，属规范表述不精确。

【影响】规范化诊断是 R3-4 的交付物（「调用点 + 模板名 + 展开来源」可读）；`related` 假坐标比没有 `related` 更糟（会误导定位）；这两处不影响判定结果与错误码，故为低危。

【建议返工/R4】① `loadModules` 维护与 `stackRels` 平行的 `importSpans`（或 `stack` 存 `{rel, span}`），`related` 用真实 `IMPORT` 的 `file/line/col`；② 跨模块重名时 `related` 追加 `{ kind: 'template-decl', template: tpl.name, file: prev.ownerRel, line: prev.tpl.span.line, col: prev.tpl.span.col }`（或与已有 `related` 形状一致的条目）；③ 修规范 §6 该句为「`E_TEMPLATE_LIMIT`（生成总数）指向触发它的 `APPLY`；模板体 > 200 指向 `TEMPLATE` 声明」。

### A08【低】文档数字/证据引用失真，及一处计划—规范—实现范围差异未登记

【事实】（1）`README.md:56` 写「已核实的仓库事实（2026-12-27 实测）：`src/` 共 18 个文件、7,285 行……`tests/conformance/` 6 个文件共 1,269 行……`workbench/` 4 个文件共 1,487 行」。本次实测（`wc -l` 与 Node 逐文件计数两种口径一致）：

```text
src                18 files  7,719 lines   （README 称 7,285，差 434）
tests/conformance   6 files  1,377 lines   （README 称 1,269，差 108）
workbench           4 files  1,621 lines   （README 称 1,487，差 134）
```

文件数量（18/6/4）正确，行数三项全部陈旧，且冠以「实测」二字，属可被一条命令推翻的数字（`find src -type f -exec wc -l {} + | tail -1`）。

（2）`docs/archive/phase-reports/R3.md` 第 55 行（A2 证据）写「`tests/r3/run.js` C01–C06 断言改名 `Helper__Aux_1`、调用方 `Helper` 保留、嵌套/枚举/可见性」——`C01–C06` 中没有可见性用例（可见性在 `R3-B07`，`tests/r3/run.js:207`）；第 57 行（A4 证据）写「`tests/r3/run.js` C07–C15 断言 `depGraph`/规则分层/诊断 `related` 含来源链」——`tests/r3/run.js` 只有 `C01–C12`（实际 `test(` 列表：A01–A07、B01–B11、C01–C12、D01–D05，共 35 项），**`C13–C15` 不存在**；`depGraph`/影响面断言实际在 `R3-D03`（第 570 行），规则分层（strata）在 `tests/r3/run.js` 中无任何断言。

（3）计划 §5.5 R3-7（第 966 行）的 MCP 工具清单写「list/describe/validate/query/dry-run/**explain**/**prove**/impact」，实现与规范 §9 的 9 个工具**无 explain、无 prove**：`prove` 已由 R3 围栏明确排除（`R3.md` §3、ADR-0016「`analyze.prove` 不在 v1」），可接受；但 Host 已存在只读方法 `analyze.explainUnavailable`（Workbench 白名单含它，MCP 未暴露 `chalk_explain`），「计划写了 explain、规范 §9 与实现没有、`R3.md` 偏差清单未提」三处口径不齐。

【影响】不实数字与不存在的测试编号会误导后续审查者/验收人（R2 审查已就同类问题开过 A07）；计划—规范—偏差清单之间的范围差异未落字，后续追溯「explain 工具去哪了」会无据可查。均为文档层，不影响运行。

【建议返工/R4】① 重算并更新 `README.md:56` 三项行数（或改为「由脚本生成、不手写」）；② 修正 `R3.md` A2/A4 的测试编号（A2 可见性 → `R3-B07`；A4 的 `depGraph`/影响面 → `R3-D03`，删除 `C13–C15`，如补 strata 断言则引用实际编号）；③ 在 `R3.md` §6 增补一条偏差或在规范 §9 增加 `chalk_explain` 工具（二选一；`prove` 已由围栏与 ADR-0016 覆盖，可不单列）。

### A09【低】测试与偏差登记缺口

【事实】（1）`E_TEMPLATE_ARITY` 与 `E_TEMPLATE_CYCLE` 在 `tests/r3/run.js` 中无单元断言（`grep -n "E_TEMPLATE_ARITY\|E_TEMPLATE_CYCLE" tests/r3/run.js` 0 命中）；只在 `tests/conformance/r3-spec-examples.js` 的规范块 `tpl-arity`/`tpl-cycle` 中按「`code` + `phase:'load'`」断言（`r3-spec-examples.js:112`），不校验 `span`、`related` 帧顺序、`message`。规范 §6/§7 对这两个码的定位与 `related` 有明确要求（`E_TEMPLATE_CYCLE` 的 `related` 帧由外到内、`E_TEMPLATE_ARITY` 指向 `APPLY`）。

（2）「有环优先于超深」无测试：规范 §4.3（第 148 行）要求「在进入第 N+1 次展开前先检查调用栈」。实现顺序经本人探针验证**正确**（`template.js:361-368`：先环后深度；构造 `T16→T1` 与 `T16→T20` 类链（栈上重现同一模板、且即将超过深度 16）均得 `E_TEMPLATE_CYCLE` 而非 `E_TEMPLATE_DEPTH`），但没有任何自动化断言把该顺序钉住；`R3-C07` 只测了「17 层无环 → `E_TEMPLATE_DEPTH`」。

（3）生成物进入 strata 无断言：本人探针加载 `TEMPLATE Stack($t,$r)` 生成 `SAVE TABLE Score`/`RULE ScoreRule`/`RULE Mid`（内部 `Mid__Stack_1`）后查看模型：`ruleGroups=['ScoreRule','Mid__Stack_1']`、`strata=[["R0","R1"]]`、`depGraph.rules={"ScoreRule":["Score"],"Mid__Stack_1":["ScoreRule"]}`——实现正确；但 `tests/r3/run.js` 只断言了视图 `depGraph.views`（`R3-C01`，第 294 行）与 `analyze.impact`（`R3-D03`），无 `strata` 断言，「A4：生成物走全量 sema 与依赖图/分层」的「分层」二字在测试里没有对应证据。

（4）`R3.md` §6 偏差 #4 登记了 Workbench 的 `--port 0`、400 `E_ARG_TYPE`/`E_ARG_MISSING`、413 `E_WB_TOO_LARGE`、403 `E_WB_CROSS_ORIGIN`、6 字段错误体，但未列同属 Workbench 自有错误码的 **405 `E_WB_METHOD`**（实测 `PUT /api/invoke`、`DELETE /index.html` → 405 `E_WB_METHOD`）与 **404 `E_WB_NOT_FOUND`**（实测 `POST /other`、未知静态资源 → 404 `E_WB_NOT_FOUND`）、`500 E_WB_INTERNAL`；另 `R3.md` §6 偏差 #3 未提「`capabilities.prompts` 对外宣告存在，但 `prompts/list` 返回 `-32601`」的客户端可观测矛盾（已登记「保留形状但未实现」大意，但未把「宣告了不支持的方法」的影响写明）。

【影响】当前实现行为经探针核实正确，但缺少回归保护：后续 R4 重构 `expandApply`（A01 修复就在该函数附近）或 `modules.js` 时，环/深度优先级与生成物分层的正确性可能被破坏而不被测试发现；偏差登记不全会让 R4 写「三端统一错误结构」（R4-5）时不清楚 Workbench 已有哪些自有码。

【建议返工/R4】① 在 `tests/r3/run.js` 补 4 条：`E_TEMPLATE_ARITY`（span/related）、`E_TEMPLATE_CYCLE`（帧外→内、related）、环优先于深度（16 层后代回 `T1` 与回 `T16` 两种，均 `E_TEMPLATE_CYCLE`）、生成物 `strata`/`depGraph.rules` 断言；② `R3.md` §6 偏差 #4 补列 405/404/500 三个 Workbench 自有码；③ 给 `server/discover` 的 `capabilities` 去掉 `prompts`，或在偏差 #3 明写「宣告 prompts 但 `prompts/list` 未实现 → 客户端需容忍 -32601」（推荐前者或 R4 实现 prompts）。

---

## 7. 验收项 A1–A9 对照（基于本次实测）

| # | 验收项 | `R3.md` 所列证据 | 本次独立核实 | 结论 |
|---|---|---|---|---|
| A1 | 模板生成表+规则+操作+命令，另一模块 APPLY 后可查询 | 规范 §11.1/§11.3 经 `r3-spec-examples`（12/12）；`tests/r3/run.js` D01–D03 | 实跑 12/12、D01–D03/35 项通过；另用 Host 打开 `MODULE app; IMPORT "lib.chalk"; …; APPLY Metrics(Stash, StashView)` 成功并查出生成表；**但**「导出模板体内调用同模块私有辅助模板」被误拒（A01） | 通过（除 A01 场景） |
| A2 | 卫生：调用方与模板内部同名不互相捕获 | §11.2 块；`tests/r3/run.js` C01–C06（称含可见性） | C01–C06 无可见性（实为 B07）；改名、调用方同名保留、`$p` 注入**标识符**不改名、局部名（列名/规则头变量）不改名实测正确；**但** `$p` 注入**枚举字面量**被模板内同名枚举值捕获（A02 复现一/二） | **不通过（A02）** |
| A3 | 循环/上限/arity/arg/undefined/export 负例 | §11.3 负例块；`tests/r3/run.js` A/B/C 组 | 实跑全过；本人另测 depth 16 过/17 `E_TEMPLATE_DEPTH`、模板体 200 过/201（未 APPLY）`E_TEMPLATE_LIMIT`、总量 2000 过/2090 `E_TEMPLATE_LIMIT`、`T16→T1`/`T16→T16` 均 `E_TEMPLATE_CYCLE`（环优先）、arity/未声明 `$x`/名称位字面量/`LIMIT` 非法实参/undefined/export 等负例均符合规范（含 span 与 `related`）；偏差见 A05/A06/A07 | 通过（带 A05/A06/A07 注记） |
| A4 | 生成物走全量 sema 与依赖图/分层 | §11.3 `gen-sema`；`tests/r3/run.js` C07–C15（不存在） | `gen-sema` 块通过；C10/C11 断言生成物 sema 错误 span 钉在最内层 APPLY、message 前缀 `模板 <Tpl> 展开产物: `、`related` 外→内+模板声明、归属调用方模块——实测一致；探针验证生成规则进 `strata`、`depGraph.rules`；`analyze.impact` 正确；但 `strata` 无测试断言、报告引用了不存在的 `C13–C15`（A08/A09） | 通过（证据编号需修正） |
| A5 | Host API v1 冻结 | `HOST-API-V1.md` + ADR-0016 + `host-v1.js` 119/119；`API_VERSION==='1.0'`、15 方法、13 字段 | 实跑 119/119；本人实测 15 方法、成功/失败信封均 13 键、诊断 8 键、未知方法 `E_ARG_TYPE` phase host、`languageVersion` 仍 `0.9-r1`、`workspace.list` POSIX 相对路径（单文件模型 `[{name:'main',file:<entry>,entry:true}]`）、`analyze.impact` 语义与游标/沙箱/`allowWrite:false` 全部符合 `HOST-API-V1.md`；**但**规范 §8 摘表 9 处不一致（A03） | 通过（规范 A03 须改） |
| A6 | MCP 只读 | `tests/mcp/run.js` 22/22；各子项 | 实跑 22/22；另测：`tools/list` 9 只读工具；写/未知/大小写/空白/原型键工具名全部 `-32602 E_MCP_UNKNOWN_TOOL`；业务错误为正常结果（`isError:false`、`content[0].text===JSON.stringify(structuredContent)`）；`resources/list` 15 项（summary/objects/11 object/2 source）；`source/{module}` 按模块名查 `ws.modules`，12+ 种穿越/编码/盘符/UNC/NUL/大小写变体全部拒绝；stdout 14–16 行全为 JSON；EOF 退出 0；非法 `CHALK_ROOT` 退出 1；`inputSchema` 未强制（A04） | 通过（A04 注记） |
| A7 | Workbench 只读 E2E | `tests/workbench/e2e.js` 24/24 | 实跑 24/24；另测：绑 `127.0.0.1` 随机端口；静态路径 32 组探测（`..`、`%2e`、`%5c`、`%00`、盘符、UNC、双编码、`%c0%ae` 等 28 组攻击全部 400/403/404 拒绝；`/`、`/app.js/`、`/index.html/.`、`/APP.JS` 4 组良性对照 200）；9 个只读方法 200 且 13 键信封；15 个写/未知/原型键/大小写变体方法一律 403 `E_WB_READONLY`（6 字段体）且 Host 调用日志为空；空方法 400 `E_ARG_MISSING`；跨源（evil/null/https/他端口/localhost 主机不符）403 `E_WB_CROSS_ORIGIN`；revision 恒 0、夹具目录文件列表与 `sub/ok.save.json` 未变；前端无 `http(s)://`、无 `.innerHTML=`、无 `eval`，`createElement` 1 处（`el()` 助手）+ `textContent` 11 处 | 通过 |
| A8 | 冻结纪律 | `verify-r1.mjs` 52/`verify-r2.mjs` 27，明细见 `R3-REWORK.md` §2 | 实跑 52/0、27/0；逐行核对两脚本：改动仅为 `apiVersion '0.9-r1'→'1.0'`、`src` 顶层目录加 `mcp`、`workbench/`+`src/mcp/` 存在性由「不存在」改「已创建」、`API_VERSION '1.0'`、方法数 13→15；存档 `languageVersion==='0.9-r1'`、三案例/重放/矩阵 13 项 Must/原型边界等语义断言未放松；无历史提交可 diff（见落盘说明）；一致性总数 271 = 17+94+29+12+119 与 `R3.md` §5/`README.md:24` 一致 | 通过 |
| A9 | 报告与返工记录 | `R3.md` + `R3-REWORK.md` + 本报告 | 两文件存在；`R3.md` §5 自验数字与本次实测完全一致（54/271/35/22/24/20/52/27/42）；`R3-REWORK.md` §1–§4 内容与规范/脚本现状一致，§5 待本次审查后回填（正常）；**但** `R3.md` A2/A4 测试编号错引、`README.md:56` 行数陈旧（A08）、偏差登记缺 405/404/500（A09） | 基本通过（需按 A08/A09 修订） |

---

## 8. 已确认无问题的关键点（本次独立实测）

**语言层（`p1/p1b/p1c` 与内联探针）**
- `$param` 作用域：顶层 `$x` → `E_PARSE_UNEXPECTED`（`R3-A01`）；模板体内 `$x` 合法；模板体内嵌套 `TEMPLATE`/`MODULE`/`IMPORT`/`EXPORT` 均 `E_PARSE_UNEXPECTED`；`MODULE` 必须首条、`IMPORT` 先于声明、重复 `MODULE` → `E_PARSE_UNEXPECTED`。
- `APPLY` 实参规则：实参数量不符 `E_TEMPLATE_ARITY`（span=APPLY）；名称位置传字面量 `E_TEMPLATE_ARG`（span=内层 APPLY，related 帧外→内）；模板体用未声明 `$x` `E_TEMPLATE_ARG`（span=使用位置）；`LIMIT $p` 仅接受非负 Int 字面量（`3` 通过，`-1`/`"3"`/`three` 均 `E_TEMPLATE_ARG`）；`APPLY Name()` 空实参合法；目标不存在 `E_TEMPLATE_UNDEFINED`。
- 卫生改名：顶层声明名（含表/规则/视图/操作/命令/枚举类型名与枚举值）改名为 `<Orig>__<Tpl>_<n>`，模板体内引用同步改名（`depGraph.views.AuxQ__Aux_1` 可查）；调用方同名 `Helper` 与全局 `Helper` 不被改；`$p` 注入的**标识符**原样保留（`Red`、`Mine`、`val`）；局部名（列名、规则头变量 `k/val`）不改；嵌套展开序号在一次装载内全局递增（`Core__Inner_2`、`OuterT__Outer_1`，二次展开 `_2`）；模板体内直接书写的自有枚举字面量正确改名（`@Red`→`Red__T_1`）。
- 上限与优先级：深度 16 通过 / 17 `E_TEMPLATE_DEPTH`；模板体恰 200（含 `APPLY`）通过、201（从未 `APPLY`）`E_TEMPLATE_LIMIT`（span=TEMPLATE）；生成顶层声明总数 2000 通过（含模块自身声明）、2090 `E_TEMPLATE_LIMIT`（span=超额时所在 APPLY/声明）；环优先于超深（`T16→T1`、`T16→T16` 均 `E_TEMPLATE_CYCLE`）；短环 `A→B→A` 报 `E_TEMPLATE_CYCLE` 且 `related` 帧外→内。
- 来源链：生成物 sema 错误 span 钉在最内层 `APPLY` 调用点（嵌套场景实测 `main.chalk:3:26`）；message 前缀使用最内层模板 `模板 <Tpl> 展开产物: `；`related = expansion 帧（外→内）+ template-decl`；生成声明 `module` 归属调用方模块、`span` 在 APPLY 点；`expandedFrom` 带 `template/frames/templateDecl`。
- 生成物全量检查：生成规则/视图/表进入 `analyzeSystem` 的 `rules/ruleGroups/views/tables/strata/depGraph`，经 Host 可 `objects.list`/`objects.describe`/`table.read`/`query.run`/`analyze.impact` 访问（`R3-D01`–`D03`）。
- 模块系统：装载顺序后序（被依赖者在前、入口在最后）；按规范化相对路径去重（`lib.chalk`、`./lib.chalk`、`sub/../lib.chalk` 合并为一次装载）；菱形 `lib → a, b → main` 顺序 `['lib.chalk','a.chalk','b.chalk','main.chalk']`；传递导出可见；子目录 `IMPORT` 相对当前文件解析；默认模块名（入口 `main`、被导入取文件名去扩展）；同内容包文件 `IMPORT` → `E_MODULE_IMPORT`（含前置空白的内容包文件同样拦截）；被导入文件语法错误定位到被导入文件；`EXPORT` 不存在模板 `E_MODULE_EXPORT`（span 在 EXPORT 行名字列）；`IMPORT ... AS 5` → `E_PARSE_EXPECTED`；导入空模块合法。
- 模块路径沙箱（经 Host）：`../outside/secret.chalk`、`..\outside\secret.chalk` → `E_MODULE_IMPORT`（越出装载根）；`C:/.../outside/secret.chalk`（绝对路径）与 `linkdir/secret.chalk`（目录联接指向根外）→ `E_MODULE_IMPORT`（包裹「路径越出工作区」）；导入内容包 `content.chalkc` → `E_MODULE_IMPORT`。

**Host API v1（`p2-host.js` 与内联探针）**
- `API_VERSION='1.0'`、`METHODS` 15 个（含 `workspace.list`、`analyze.impact`）；成功/失败信封均 13 键、诊断 8 键；未知方法 `E_ARG_TYPE`+`phase:'host'`+消息 `未知 Host 方法: X`；`languageVersion`（模型与存档）均 `0.9-r1`，存档 `formatVersion:1`。
- `workspace.list`：`modules` 为 POSIX 相对 `rootDir` 路径、入口 `entry:true` 且最后；无 `MODULE` 单文件返回 `[{name:'main',file:<入口>,entry:true}]`；`workspace.close` 后从列表消失；信封 `workspaceId:null/revision:0`。
- `analyze.impact`：裸名与 `kind:name` 结果一致；直接/传递闭包、`affectedRules/Views/Operations/Commands` 与 `HOST-API-V1.md` §3.3 一致；未知对象 `E_SEM_UNDEFINED`；缺 `target` 或非字符串 `E_ARG_MISSING`；生成物 `Score` 的影响面含 `ScoreRule`/`Mid__Stack_1`/`ScoreView`/`ScoreOp`/`CmdScore`（`R3-D03` 断言）。
- 路径沙箱：`..`、绝对 Windows 路径、目录联接符号链接（读/写/IMPORT 三路）全部拦为 `E_HOST_PATH_OUTSIDE_WORKSPACE` 或被 IMPORT 包裹为 `E_MODULE_IMPORT`；`save.save` 先写同目录临时文件再 `rename`，探针后目录无残留临时文件。
- `allowWrite:false`：`command.execute`/`save.save`/`save.load` → `E_PERMISSION_DENIED`；`save.replay`/`query.run`/`command.dryRun`/`table.read`/`objects.*`/`workspace.*`/`analyze.*` 正常；`workspace.open(savePath)` 只读 Host 下可读档恢复。
- 游标：绑定 hostId+workspaceId+instanceId+revision+offset，revision 前进后旧游标 `E_HOST_STALE_CURSOR`；乱码游标 `E_HOST_STALE_CURSOR`；`limit:0` `E_ARG_TYPE`；`limit:100000` 按 `maxLimit` 截断；`objects.list`/`table.read`/`query.run` 的 `truncated`/`nextCursor` 信封与 data 双写一致。
- `workspace.validate`：无入参 `E_ARG_MISSING`；带 `workspaceId` 通过；伪造 `workspaceId` → `E_HOST_UNKNOWN_WORKSPACE`；`systemPaths` 长度 0/2 → `E_ARG_ARITY`。
- `objects.describe` 形状符合 `HOST-API-V1.md` §4.2（含 view 的 `definition`）；对不存在的 kind/name → `E_SEM_UNDEFINED`；缺失 kind/name → `E_ARG_MISSING`。

**MCP（`p3`/`repro-mcp*.js`）**
- 协议：`server/discover` 返回 `protocolVersion:'2026-07-28'`、`serverInfo:{name:'chalk-mcp',version:'1.0.0'}`、`capabilities.tools/resources/prompts`、`resultType:'complete'`（与服务端声明一致）；无 `_meta` 也可 `discover`；`initialize`/`prompts/list`/未知方法 → `-32601 E_MCP_UNKNOWN_METHOD`；通知（无 id）静默不回；坏 JSON → `-32700 E_MCP_PARSE_ERROR`；缺 method → `-32600`；空 stdin → 退出 0；stdout 全部为可解析 JSON 行、无日志。
- 只读：`TOOL_MAP` 9 个 Host 方法均为只读；`UNREGISTERED_METHODS` 恰为 `command.execute/save.save/save.load/save.replay/workspace.close`；对 `command.execute`、`save.save`、`save.load`、`save.replay`、`workspace.close`、大小写/空白变体、`__proto__`/`constructor` 等全部 `-32602 E_MCP_UNKNOWN_TOOL`，Host `allowWrite:false` 双保险。
- `tools/call` 结果：`{resultType:'complete', isError:false, content:[{type:'text', text:<JSON 串>}], structuredContent:<信封 + tool>}`；`content[0].text === JSON.stringify(structuredContent)`；Host 业务错误（`E_ARG_MISSING`、`E_STALE_REVISION` 等）均为正常结果（`isError:false`、`ok:false`）；`arguments:null` 视为 `{}`；`arguments` 为数组 → `-32602 E_MCP_INVALID_PARAMS`；全程 revision 不变、源码哈希不变。
- 资源：`resources/list` 15 项（1 summary + 1 objects + 11 object + 2 source）；`resources/read` 的 `summary`/`objects`/`object/{kind}/{name}` 经 Host 产生；`source/{module}` 从 `ws.modules` 按 `name` 精确匹配后读取（`source/lib` 返回 `contents[0].text` = lib.chalk 原文；单文件 `MODULE` 缺省名 `main` → `source/main` 可读）；`..`、`%2e%2e%2f`、`..%5c`、`%2f`、盘符 `C:%5c...`、`//etc/passwd`、`%00`、`%2f` 多段、大小写（`LIB`）、未登记模块名（`linkdir`/`plain`）、`workspace/0` 不存在的 id → 全部 `-32602`（`E_MCP_UNKNOWN_RESOURCE` / `E_MCP_RESOURCE_NOT_FOUND`），无越界读取。
- `CHALK_ROOT`：缺失目录 / 指向文件 → 退出码 1 且 stdout 为空；合法目录 → 正常服务，EOF 退出 0。

**Workbench（`p4-workbench.js`）**
- 启动：仅 `127.0.0.1`、`--port 0` 分配随机端口；响应带 `X-Content-Type-Options: nosniff`。
- 静态：MIME 白名单（`.html`/`.js`/`.css`/`.svg`/`.ico`）；`/../README.md`、`/../src/host/api.js`、`/..%2fREADME.md`、`/%2e%2e/README.md`、`/%2E%2E/README.md`、`/%2e%2e%2fREADME.md`、`/..%5cREADME.md`、`/..\README.md` → 403「路径穿越被拒绝」；`/index.html%00.css`、`/app.js%00`、`/%c0%ae%c0%ae/README.md`、`/%`、`/index.html%2` → 400；`/C:/Windows/win.ini`、`/styles.css::$DATA` → 403「不接受绝对路径」；`//etc/passwd`、`/etc/passwd`、`/public/`、`/....//README.md`、`/%252e%252e/README.md`、`/app.js.` → 404；HEAD 无体；`PUT/DELETE` → 405 `E_WB_METHOD`；`POST /other` → 404 `E_WB_NOT_FOUND`。
- 只读 API：`POST /api/invoke` 对 11 个白名单方法（`workspace.validate/open/close/list`、`objects.list/describe`、`table.read`、`query.run`、`command.dryRun`、`analyze.explainUnavailable`、`analyze.impact`）透传 Host 13 键信封；`command.execute`、`save.save`、`save.load`、`save.replay`、`workspace.Close`、`__proto__`、`constructor`、`toString`、`hasOwnProperty`、`valueOf`、`prototype`、`no.such.method`、`analyze.prove`、`WORKSPACE.LIST`、`analyze.ImpaCt` 等全部 403 `E_WB_READONLY`（6 字段体）且探针记录的 Host `invoke` 调用日志为空；空 method 400 `E_ARG_MISSING`；坏 JSON/非对象体/`method` 非串/`input` 非对象 400 `E_ARG_TYPE`；>1MiB 体 413 `E_WB_TOO_LARGE`；跨源（evil/null/https/另端口/`localhost` 主机名不匹配/乱串）403 `E_WB_CROSS_ORIGIN`，同源与无 `Origin` 放行；探查前后 `workspace.list` 仅原工作区且 `revision=0`，`ws/` 与 `sub/` 文件列表未变。
- 前端：`workbench/public/{index.html,app.js,styles.css}` 静态扫描无 `http://`/`https://`、无 `.innerHTML=`、无 `eval(`、无 `location`/`window.`/`href`/`src=` 动态赋值；`app.js` 只用 `document.createElement`（`el()` 助手）+ `textContent` + `appendChild`，所有数据经 `fetch('/api/invoke')`；`index.html` 只引用 `/styles.css` 与 `/app.js`。DOM 渲染的 XSS 面仅静态核对（本机无浏览器 DOM 运行环境，未做真实浏览器渲染验证）。
- 信息架构：`docs/research/11` 的 §3.5 命令控制台、§3.6 证明/解释/影响、§3.7 存档/重放属 R4 范围（规范 §10 与计划 §5.5 围栏一致），R3 前端未实现它们属预期缺口；已实现规范 §10 列出的五类：打开/关闭工作区、对象树（含模块标注）、只读表格分页、查询编辑器（含诊断）、对象详情。

**防跑偏/C1 与冻结纪律**
- `src/` 下无 `compiler|ir|bytecode|artifacts` 命名或文本引用；顶层为 `core,host,interp,mcp,persist,runtime,sema` + `cli.js`；无 `package.json` / `node_modules`。
- `src/core|sema|interp|runtime|persist` 无 `require('fs')`（模块解析由 Host 注入 `resolver`）；`src/cli.js` 仅 `require('./host/api')`；`workbench/server.js` 仅 `http/fs/path` + Host API；`src/mcp/server.js` 仅 `fs/path/readline/util` + Host API（`source/{module}` 例外已登记）。
- `src/`、`workbench/` 无游戏专有词（`player|enemy|monster|dungeon|pokemon|battle|combat|quest|npc|loot|gold|sword|attack|damage` 全词匹配 0 命中）。
- `verify-r3.mjs` 42 项全过（含上述 C1 与边界静态检查）；`verify-r1.mjs` 52 项、`verify-r2.mjs` 27 项全过；R1/R2 断言未放松（见 §7 A8）。

---

## 9. 已登记偏差复核（`R3.md` §6，不重复计为问题，仅评登记充分性）

1. **MCP `source/{module}` 直接读文件**（偏离 ADR-0014「客户端不直接碰源码」）：实测该资源仅在 `resources/list` 暴露的模块名集合内命中（`ws.modules.find(m => m.name === parsed.module)`），`mod.file` 由 Host 装载时解析并经 realpath 包含校验；12+ 种穿越变体全部被拒；仅 `source` 一类资源不经 Host。**登记充分**；R4 增加 `workspace.source` 只读方法后收回例外的建议恰当。
2. **MCP 不注册 `workspace.close`**：与规范 §9 一致，实测工具映射确无该方法，`workspace.close` 调工具返回 `E_MCP_UNKNOWN_TOOL`。**登记充分**。
3. **`ping` 返回 `{}` / `capabilities.prompts` 保留但无 `prompts/list` / 版本不符仅 stderr 警告**：实测 `ping` 返回 `{}`（无 `resultType`），`prompts/list` 返回 `-32601`，`server/discover` 仍宣告 `capabilities.prompts`。**登记基本充分**，但「宣告能力却不支持其方法」对客户端可观测（详见 A09 第 3 点），建议要么去掉该能力字段、要么把影响写得更明确；`UnsupportedProtocolVersionError` 留 R4 合理。
4. **Workbench 额外行为**（`--port 0`、400 `E_ARG_TYPE`/`E_ARG_MISSING`、413 `E_WB_TOO_LARGE`、403 `E_WB_CROSS_ORIGIN`、6 字段错误体）：实测全部符合。**登记不完整**：漏列 405 `E_WB_METHOD`、404 `E_WB_NOT_FOUND`、500 `E_WB_INTERNAL`（见 A09 第 4 点）。这些额外码与 Host 错误码不冲突（`phase:'workbench'` 区分），R4-5「三端统一错误结构」时需一并纳入。
5. **`src/mcp/` 单文件实现**：`src/mcp/server.js` 实测 683 行（`R3.md` 称「约 700 行」），含 `TOOL_DEFS`/`handle*`/`main`；结构清晰、无第三方依赖。**登记充分**（`R3.md`/`README.md:56` 还写了 `tests/r3/run.js` 为单文件模板测试，与现状一致）。

---

## 10. 返工清单（必须返工 / 建议·R4 处理）

### 必须返工（复审前完成，否则 R3 不予通过）

| 项 | 内容 | 建议改动位置 | 复审验证 |
|---|---|---|---|
| A01 | 嵌套 `APPLY` 可见性按书写方模块判定（或改规范+ADR 明确调用方口径并说清私有模板限制） | `src/sema/template.js:339,357-359,412`（+ 规范 §3.2/§3.3 若选后者） | 本报告 A01 三组对照（嵌套私有/嵌套导出/同模块）+ 新增测试 |
| A02 | `$p` 注入字面量不再改名（新增不改名克隆路径；模板体内字面量仍改名） | `src/sema/template.js:123-136,178` 及所有 `spec.kind==='lit'` 消费点 | 本报告 A02 复现一/二 + 模板体内 `@Red` 改名对照 + 4 条新增测试 |
| A03 | 规范 §8 摘表与 `HOST-API-V1.md`/实现对齐（9 处差异，§5 表 #1–#8） | `docs/spec/CHALK-R3-SUBSET.md` 第 215–231 行（+ `R3-REWORK.md` 记 S4） | 重新逐格对照；`verify-r3.mjs` 可加机械核对 |
| A04 | MCP `tools/call` 拒绝非字符串 `name`，按 `inputSchema` 校验 `required` 与 `additionalProperties` | `src/mcp/server.js` `handleToolsCall` | 复跑本报告 A04 用例：多余字段应被拒、数组 `name` 应被拒 |
| A05/A06 | 内容包 `$param`、非字符串 `IMPORT` 路径的错误码口径与规范对齐（改规范或改实现，二选一后两边一致） | 规范 §2.2/§7 或 `src/core/parser.js` | 复跑 A05/A06 用例确认两边一致 |
| A07 | `E_MODULE_CYCLE` 的 `related` 用真实 `IMPORT` 行列；跨模块重名模板 `related` 定位前一份声明；规范 §6 `E_TEMPLATE_LIMIT` 定位表述修正 | `src/sema/modules.js:75,96`；`src/sema/template.js:66-68`；规范 §6 第 189 行 | 复跑 A07 两用例；`R3-B01`/`R3-B06` 断言同步补强 |
| A08 | 更新 `README.md:56` 行数（7,719/1,377/1,621）；修正 `R3.md` A2/A4 测试编号；登记 MCP `explain` 差异（或补 `chalk_explain` 工具） | `README.md`、`docs/archive/phase-reports/R3.md` | 复测 `wc -l`；编号可在 `tests/r3/run.js` 找到 |
| A09 | 补 `E_TEMPLATE_ARITY`/`E_TEMPLATE_CYCLE` 单元断言、环优先于深度用例、生成物 `strata`/`depGraph.rules` 断言；`R3.md` §6 偏差 #4 补 405/404/500；`capabilities.prompts` 收敛 | `tests/r3/run.js`、`docs/archive/phase-reports/R3.md`、`src/mcp/server.js` | `node tests/r3/run.js` 计数更新；复审抽查新用例确有失败注入能力 |

**复审方式建议**：返工后重跑 §2.2 全部九条命令（确认 54/271/35+新增/22/24/20/52/27/42 及 R3 报告数字同步），并复跑本报告 §4–§6 全部复现用例（A01–A07 应得到预期行为/码值；A08/A09 为文档与测试核对）。

### 建议/R4 处理（不阻断 R3 关闭，但需落字登记）

- `table.read` 的 `filter:{}` 报 `未知列: undefined`：消息里出现 `undefined`，建议改为「filter 叶子谓词缺少 column」（措辞）。
- `workspace.validate` 带 `workspaceId` 直接返回缓存的 `{valid:true, diagnostics:[], summary}`（不重读文件）；`HOST-API-V1.md` 写「对已开工作区重校验」，建议在文档注明「已开工作区已通过装载校验，重校验返回缓存结果」（口径说明即可）。
- `tests/conformance/r3-spec-examples.js` 对错误块只断言 `code`+`phase`（不校验 `span`/`related`），建议后续补空/列校验，避免规范块只测半个契约。
- Workbench 前端 XSS 仅静态核对（无浏览器 DOM 运行环境）；R4 若引入浏览器级 E2E/手测，建议加一条「String 列含 `<script>`/`<img onerror>` 时 DOM 文本节点呈现、无脚本执行」的实测记录。
- R4-8 将新增 `scripts/scan-no-game-terms.js`；R3 阶段 `src/`、`workbench/` 词表扫描 0 命中，可作为基线值。

---

## 11. 审查边界声明

- 本报告只覆盖 **R3 冻结子集**（`CHALK-R3-SUBSET.md` `v0.1-draft1`）、`docs/HOST-API-V1.md` 与 ADR-0014/0016、`src/`、`workbench/`、`tests/`、`docs/archive/phase-reports/` 相关文件；未评审 R4/R5 能力（迁移链、重放硬化、MCP 受控写、Workbench 命令控制台等）。
- 本审查为**只读审查**：除新增 `docs/archive/phase-reports/R3-REVIEW.md` 外未修改任何源码、测试、规范或报告；所有对抗探针与夹具位于系统临时目录 `%TEMP%\r3-review-probe\`，已整体删除；未运行任何 git 写操作。仓库在上级 git 仓库中未被跟踪，无法用 `git diff` 核对 R1/R2 脚本历史版本（改用内容核对 + `R3-REWORK.md` 声明交叉验证）。
- 浏览器 DOM 渲染的 XSS 验证只做了前端源码静态核对（`createElement`/`textContent`/无 `innerHTML`/无外链）；MCP `source/{module}` 的符号链接测试在本机用目录联接（junction）完成（文件级符号链接因 Windows 权限 `EPERM` 未创建），但 `source` 资源按模块名查表而非按路径解析，路径穿越面已由 12+ 变体与 `resolveReadableFile` 的 realpath 包含校验覆盖。
- 本审查为**内部独立子代理复核**，不是项目方签字，也不是外部独立评审；是否整改、接受或豁免由项目方决定。
- 报告中的全部输出与计数均为 2026-12-27 本人在 Node.js v24.18.0 / Windows 上实跑所得，未引用实现者自验结论作为证据。

---

- 本审查报告由妙手（CatPaw）生成于 2026-12-27；除本文件外未修改仓库任何文件。
