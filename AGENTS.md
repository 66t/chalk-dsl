# AGENTS.md — CHALK 项目工作入口（给智能体）

> **先读这一页，再动手。** 本页是现行权威索引；历史过程、旧方向与逐阶段版本史都在 `docs/archive/` 与 `archive/`，**不要把它们当成现行依据**。

## 1. 项目是什么

CHALK 是**面向游戏规则的元编程语言**：静态表描述「游戏是什么」，存档表描述「现在是什么」，操作与指令描述「要发生什么」，声明式规则决定「能否发生、如何改变数据」；元编程 + 声明式规则 + 类 SQL 查询三门一体。唯一解释器直解规则（无编译阶段、无 IR），通过统一 Host API 支撑 CLI、Workbench、MCP Server；核心小、可组合、**不加游戏专用关键字**。

立项原文在 `docs/requirements/`（需求文本 A/B、提示词 2/3），理念与术语在 `docs/CHARTER.md`（⚠ §4 与 §8 已挂起，不作为现行规则），现行目标与验收在 `docs/CHALK-0.2-GOALS.md`（G1–G4）。完整意图核对见 `docs/audit/2027-01-01/A6-charter-alignment.md`。

**当前状态**：0.4 **内部发布**（2026-12-31；不是 1.0、未对外发布、未签字）。默认语言版本仍为 0.1，使用 0.4 必须显式 `--lang 0.4` / `CHALK_LANG=0.4` / `createHost({ lang: '0.4' })`。

## 2. 目录地图（按「能否改」分层）

| 层 | 目录 / 文件 | 规则 |
|---|---|---|
| **A. 现行工作区（可改）** | `src/`（唯一解释器与 Host）、`lib/`（L2 标准库四主题）、`examples-v0.4/`、`examples-v0.3/`、`tests-v0.4/`、`tests-r5/`、`tests-v0.3/`、`tests-v0.2/`、`scripts/`（打包/校验/演示）、`migrations/`、`workbench/`、`plugins/rider-chalk/` | 改这里。一次改动同步规范、测试与证据 |
| **A. 现行权威文档（可改，改前先核对口径）** | `NEXT-STEPS.md`、`docs/CHARTER.md`、`docs/CHALK-0.2-GOALS.md`、`docs/VERSIONING.md`、`docs/spec/CHALK-SPEC-v0.4.md`（卷 A）、`docs/RELEASE-NOTES-v0.4.md`、`docs/HOST-API-V1.md`、`docs/ERROR-CODES.md`、`docs/CHALK-TUTORIAL.md`、`docs/adr/` | 同一事实只写一处；先改 `docs/VERSIONING.md` 口径 |
| **B. 冻结区（禁改）** | `docs/spec/CHALK-SPEC-v0.1.md`、`tests/`、`examples/`、`scripts/package-release.js`、`scripts/package-release-03.js`、`docs/0.2/data/release-0.3/`、`docs/0.2/data/r3/`、`docs/spec/CHALK-SPEC-v0.4.md` **卷 B**（v0.3 逐字内嵌） | 不原地修改、不重排；旧包命令身份不变但重建内容不等于历史包 |
| **C. 证据区（只读，只增不改）** | `docs/0.2/data/`、`docs/audit/`、`docs/trial/`、`docs/archive/`、`archive/`、`prototypes/`、`video/` | 任何完成声明必须绑可复跑命令与真实输出；不得伪造或覆盖历史证据 |
| **D. 发布产物** | `dist/chalk-0.4.0/`、`dist/chalk-0.4.0.zip`（不入 git） | 现跑 `node scripts/package-release-04.js` 生成；是时点产物，核对以包内 `MANIFEST.json` 为准 |

## 3. 不可越过的红线

- **0 个新错误码**（保持 104 行）、**0 个新保留字**（0.4 仍 `IF`/`ELSE`/`VIEWER`）、**0 个新 Host 方法**（21 个）、**信封 13 字段不变**。
- `v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链不断；0.1–0.3 拒绝 0.4 新语法。
- 确定性可重放；可见性是**读路径裁剪**，不是密码学隔离；缺视角必须失败关闭（报错，不给全量）。
- 对外行文只能写「0.4 内部发布、非 1.0、未对外发布」；`BL-40` 外部评审签字尚未执行。

## 4. 命令速查（仓库根目录，零第三方依赖，Node 22）

```bash
node src/cli.js validate --lang 0.4 --system examples-v0.4/tictactoe/system.chalk --content examples-v0.4/tictactoe/content.chalkc
node scripts/run-all.js --with-verify        # 0.1 全量回归 20/20
node tests-v0.2/run.js                       # 0.2 套件 78/78
node tests-v0.3/run.js                       # 0.3 套件 26/26（含发布包校验）
node tests-v0.4/run.js                       # 0.4 套件 37/37（含 T-61 发布包校验）
node tests-r5/run.js                         # R5 可见性套件 34/34
node scripts/check-doc-links.js              # 文档链接 0 断链
node scripts/scan-no-game-terms.js           # 禁游戏术语 28/0
node scripts/package-release-04.js           # 0.4 发布包 + 14 步 zip 解压冒烟
```

在 WorkBuddy 沙箱内跑测试若留 `.tmp-*` 残留，设 `CODEBUDDY_SAFE_DELETE_ENABLED=0`（普通终端 / CI 无需）。

## 5. 权威文档清单（现行只需读这几份）

| 目的 | 文件 |
|---|---|
| 立项意图与验收 | `docs/CHARTER.md`、`docs/CHALK-0.2-GOALS.md`、`docs/requirements/` |
| 现行语言与契约 | `docs/spec/CHALK-SPEC-v0.4.md`、`docs/HOST-API-V1.md`、`docs/ERROR-CODES.md`、`docs/VERSIONING.md` |
| 用户材料 | `docs/CHALK-TUTORIAL.md`、`docs/RELEASE-NOTES-v0.4.md`、`examples-v0.4/README.md`、`lib/README.md` |
| 计划与已知问题 | `NEXT-STEPS.md`、`docs/RELEASE-NOTES-v0.4.md` §5、`docs/audit/2027-01-01/A6-charter-alignment.md`、`docs/trial/sessions/2026-12-31/trial-summary-2026-12-31.md` |

完整文档地图见 `docs/README.md`；逐阶段版本史与状态台账见 `docs/archive/history/`。

## 6. 现在从哪里开始

→ **`NEXT-STEPS.md`**。按 P0 → P1 → P2 顺序执行；每次改动先确认涉及文件是否落在「冻结区」或「证据区」。
