# CI 与独立复跑记录（0.2 M0 · F-4）

> 日期：2026-12-29。对应 [CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md) F-4 的「最小 CI + 非作者复跑记录」。
> **诚实边界**：本轮复跑是在**全新克隆的干净工作区、独立 Node 进程**中完成，可证明「换工作区可复跑、不依赖本机残留状态」；它**不是第二个人类复核**（同一作者/同一环境模型），真实非作者人工复核仍列为残余（见 [CURRENT_ISSUES P1-5](../../../archive/PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)）。

## 1. 最小 CI

- 文件：[`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml)（GitHub Actions，`windows-latest` + Node 22，步骤均为内置命令、**零 npm 依赖**）。
- 步骤：
  1. `node scripts/run-all.js --with-verify`（15 套件 + verify-r1..r5 = 20 项）
  2. `node scripts/check-doc-links.js`（0 断链）
  3. `node scripts/scan-no-game-terms.js`（0 命中）
  4. `node scripts/verify/verify-r0.mjs`（7/7）
- 触发：`push`（`master`/`main`）、`pull_request`、`workflow_dispatch`。权限 `contents: read`。
- 说明：推送后已在 GitHub 托管运行器上**真实跑通**（见 §4，run `52342247573`，5 个 step 全部 `success`）。

## 2. 干净克隆独立复跑记录（2026-12-29）

**环境**：Windows 10，Node v22+（本机 22 LTS 系），仓库本地克隆到临时目录（`%TEMP%/chalk-rerun2/repo`），不携带主工作区的未跟踪文件/临时目录。

**首次复跑（commit `2558ea8`）发现的问题**：干净克隆在默认 Git `core.autocrlf=true` 下把文本检出为 CRLF，导致：
- `tests/conformance/error-codes.js` 的 `extractInvokeSnippet` 解析 `workbench/public/app.js` 报「函数结尾未找到」；
- `tests/golden/run.js` 多个用例期望/实际字节比对不一致；
- 一致性总入口与 verify-r2/r3 级联失败。

**修复**：新增 [`.gitattributes`](../../../.gitattributes)（`* text=auto eol=lf` + 媒体/二进制文件标 `binary`），提交 `fc3a3ae`。这本身是 F-4「换环境可复跑」暴露的真实缺陷，已修并锁定。

**第二次复跑（commit `fc3a3ae`，通过）**：

| 步骤 | 命令 | 输出 |
|---|---|---|
| 领取代码 | `git clone . <tmp>/repo` → `git log --oneline -1` | `fc3a3ae ci: 统一 LF 行尾（.gitattributes），修复干净克隆复跑的 CRLF 失败` |
| 全量回归 | `node scripts/run-all.js --with-verify` | `FULL-REGRESSION PASS suites=20 passed=20 failed=0 elapsedMs=142398`（exit 0；首项 `SUMMARY total=58 passed=58`、WP1 第 4 项 `COMPOSITION-BENCH PASS cases=12 passed=12`、R4 `225/225`、verify-r5 `64 passed, 0 failed`） |
| 文档链接 | `node scripts/check-doc-links.js` | `DOC-LINKS files=102 checked=283 broken=0` / `DOC-LINKS PASS` |
| 静态扫描 | `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0` |
| R0 自验 | `node scripts/verify/verify-r0.mjs` | `R0 SELF-CHECK: 7 passed, 0 failed` |

**结论**：在全新工作区（且修复行尾问题后）可复跑出与主工作区一致的 20/20 全绿；复跑不依赖 `.chalk-tmp`、不依赖未跟踪文件。残余：第二人类复核（GitHub Actions 真实运行器首次执行已于 2026-12-29 完成，见 §4）。

## 3. 主工作区同口径复核（2026-12-29）

- `node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=20 passed=20 failed=0`
- `node scripts/check-doc-links.js` → `DOC-LINKS PASS`
- `node scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`
- `node tests/run.js` → `SUMMARY total=58 passed=58 failed=0 skipped=0`
- `node tests/r4/run.js` → `R4: 225/225 passed`
- `node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`
- `node migrations/samples/three-hop/run.js` → `SAMPLE-THREE-HOP PASS steps=3 from=1 to=4 rows=2 replay=E_SAVE_REPLAY_MISMATCH`

## 4. GitHub Actions 首次真实运行（2026-12-29）

**运行**：`chalk-ci`，run `52342247573`（event `push`，head `6d11080`，commit「docs: 补 CI 与干净克隆独立复跑记录（F-4），并记 M0 收口日志」），URL `https://github.com/66t/chalk-dsl/actions/runs/52342247573`。GitHub 记录：`2026-12-28T16:58:06Z` 入队，`17:00:16Z` 完成（约 2 分 10 秒，UTC；本地时间为 2026-12-29 00:58–01:00）。

| 项 | 结论 |
|---|---|
| Run 状态 | `completed` / `success` |
| Job `regression (22.x)`（`windows-latest`） | `completed` / `success`（16:58:09Z → 17:00:15Z） |
| Step `Set up job` / `actions/checkout@v4` / `actions/setup-node@v4` | 均 `success` |
| Step `Full regression (run-all --with-verify, 20 items)` | `success`（16:58:20Z → 17:00:11Z，约 111 秒） |
| Step `Doc links (0 broken)` | `success` |
| Step `Static scan (no game terms)` | `success` |
| Step `R0 self-check` | `success` |

**核验方式**：经 GitHub REST API 读取 run 与 jobs 的 `status`/`conclusion`（未安装 `gh`、无 token，故未下载 step 原始日志，结论以 GitHub 返回的 `conclusion` 字段为准）。工作流在仓库 `actions/workflows` 中为 `active`（id `471840432`）。

**同 HEAD 的远端克隆独立复跑（2026-12-29，本机）**：`git clone https://github.com/66t/chalk-dsl.git` → `6d11080`，Node `v22.23.4`，工作树干净（`git status --porcelain` 0 行；`.gitattributes` 生效下无 CRLF 文本文件）：

| 步骤 | 输出 |
|---|---|
| `node scripts/run-all.js --with-verify` | `FULL-REGRESSION PASS suites=20 passed=20 failed=0 elapsedMs=140686`（exit 0） |
| `node scripts/check-doc-links.js` | `DOC-LINKS PASS`（exit 0） |
| `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0`（exit 0） |
| `node scripts/verify/verify-r0.mjs` | `R0 SELF-CHECK: 7 passed, 0 failed`（exit 0） |

**结论**：GitHub Actions 托管运行器真实可跑且首跑全绿；本地从远端干净克隆独立复跑与 CI 同口径全绿（20/20）。CI 与本地结果互相印证，剩余残余仅为**第二人类复核**。

## 5. Rider / IDEA 插件独立 CI 真实运行（2026-12-29 · F-7/F-8）

插件 0.2.0 使用独立工作流 [`.github/workflows/rider-plugin-ci.yml`](../../../.github/workflows/rider-plugin-ci.yml)（JDK 21 + Node 22；插件 / CLI / 模式库变更触发，或手动触发），与主 `chalk-ci` 分离，避免 Gradle 下载 IDEA SDK 拖慢 20 项主回归。提交 `37d29f3` 同推触发两条工作流，均经 GitHub REST API 核验 `status`/`conclusion`：

| Run | 工作流 | 时间（UTC） | 结论 |
|---|---|---|---|
| `52442437366` | `chalk-ci`（head `37d29f3`） | 03:37:49Z → 03:39:48Z | `completed` / `success`；job `regression (22.x)` 与 4 个主步骤全 `success`（20 项 / 0 断链 / 0 命中 / R0 7/7） |
| `52442437430` | `rider-plugin-ci`（head `37d29f3`） | 03:37:49Z → 03:42:06Z | `completed` / `success`；job `rider-plugin` 与 `Gradle test & buildPlugin (11 JUnit)` 等全部步骤 `success`（首次下载 IDEA 243 SDK，约 4 分 17 秒） |

**结论**：插件编译、11 项 JUnit、打包与托管 CI 均已真实通过；主回归 20/20 与文档链接（扩展扫描 `plugins/**/*.md` 后 430 链接 0 断链）同 HEAD 全绿。残余仍为第二人类复核与 F-5 的真实用户 0 / 2。
