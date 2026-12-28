# CI 与独立复跑记录（0.2 M0 · F-4）

> 日期：2026-12-29。对应 [CHALK-0.2-PLAN.md](CHALK-0.2-PLAN.md) F-4 的「最小 CI + 非作者复跑记录」。
> **诚实边界**：本轮复跑是在**全新克隆的干净工作区、独立 Node 进程**中完成，可证明「换工作区可复跑、不依赖本机残留状态」；它**不是第二个人类复核**（同一作者/同一环境模型），真实非作者人工复核仍列为残余（见 [CURRENT_ISSUES P1-5](../PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_ISSUES.md)）。

## 1. 最小 CI

- 文件：[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)（GitHub Actions，`windows-latest` + Node 22，步骤均为内置命令、**零 npm 依赖**）。
- 步骤：
  1. `node scripts/run-all.js --with-verify`（15 套件 + verify-r1..r5 = 20 项）
  2. `node scripts/check-doc-links.js`（0 断链）
  3. `node scripts/scan-no-game-terms.js`（0 命中）
  4. `node scripts/verify/verify-r0.mjs`（7/7）
- 触发：`push`（`master`/`main`）、`pull_request`、`workflow_dispatch`。权限 `contents: read`。
- 说明：本地未能连 GitHub 执行 Actions 运行器；本轮以「本地等价四步 + 干净克隆」验证同一命令集（见 §2）。CI 实际首次运行需在推送后于 GitHub 查看（不在本轮冒称已通过）。

## 2. 干净克隆独立复跑记录（2026-12-29）

**环境**：Windows 10，Node v22+（本机 22 LTS 系），仓库本地克隆到临时目录（`%TEMP%/chalk-rerun2/repo`），不携带主工作区的未跟踪文件/临时目录。

**首次复跑（commit `2558ea8`）发现的问题**：干净克隆在默认 Git `core.autocrlf=true` 下把文本检出为 CRLF，导致：
- `tests/conformance/error-codes.js` 的 `extractInvokeSnippet` 解析 `workbench/public/app.js` 报「函数结尾未找到」；
- `tests/golden/run.js` 多个用例期望/实际字节比对不一致；
- 一致性总入口与 verify-r2/r3 级联失败。

**修复**：新增 [`.gitattributes`](../.gitattributes)（`* text=auto eol=lf` + 媒体/二进制文件标 `binary`），提交 `fc3a3ae`。这本身是 F-4「换环境可复跑」暴露的真实缺陷，已修并锁定。

**第二次复跑（commit `fc3a3ae`，通过）**：

| 步骤 | 命令 | 输出 |
|---|---|---|
| 领取代码 | `git clone . <tmp>/repo` → `git log --oneline -1` | `fc3a3ae ci: 统一 LF 行尾（.gitattributes），修复干净克隆复跑的 CRLF 失败` |
| 全量回归 | `node scripts/run-all.js --with-verify` | `FULL-REGRESSION PASS suites=20 passed=20 failed=0 elapsedMs=142398`（exit 0；首项 `SUMMARY total=58 passed=58`、WP1 第 4 项 `COMPOSITION-BENCH PASS cases=12 passed=12`、R4 `225/225`、verify-r5 `64 passed, 0 failed`） |
| 文档链接 | `node scripts/check-doc-links.js` | `DOC-LINKS files=102 checked=283 broken=0` / `DOC-LINKS PASS` |
| 静态扫描 | `node scripts/scan-no-game-terms.js` | `SCAN PASS files=25 hits=0` |
| R0 自验 | `node scripts/verify/verify-r0.mjs` | `R0 SELF-CHECK: 7 passed, 0 failed` |

**结论**：在全新工作区（且修复行尾问题后）可复跑出与主工作区一致的 20/20 全绿；复跑不依赖 `.chalk-tmp`、不依赖未跟踪文件。残余：GitHub Actions 真实运行器首次执行、第二人类复核。

## 3. 主工作区同口径复核（2026-12-29）

- `node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=20 passed=20 failed=0`
- `node scripts/check-doc-links.js` → `DOC-LINKS PASS`
- `node scripts/scan-no-game-terms.js` → `SCAN PASS files=25 hits=0`
- `node tests/run.js` → `SUMMARY total=58 passed=58 failed=0 skipped=0`
- `node tests/r4/run.js` → `R4: 225/225 passed`
- `node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`
- `node migrations/samples/three-hop/run.js` → `SAMPLE-THREE-HOP PASS steps=3 from=1 to=4 rows=2 replay=E_SAVE_REPLAY_MISMATCH`
