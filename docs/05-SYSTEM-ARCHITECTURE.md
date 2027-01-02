# 05 系统架构：代码怎样映射产品

> 目标：产品概念先于代码结构。三条规则入口（工作台 / CLI / MCP）共用同一套 Host 语义；应用层只做「工程、缓冲、历史」这些用户对象，不重写规则语义。

## 1. 分层总览

```
            ┌─────────────── 用户入口 ───────────────┐
            │ 规则书工作台(浏览器) │ CLI │ MCP Server │
            └───────┬──────────────┴─────┴──────┬─────┘
                    │ 同源 HTTP /api/*          │ stdio JSON-RPC
            ┌───────▼─────────────┐   ┌─────────▼────────┐
            │ 工作台应用层         │   │ MCP 适配层       │
            │ workbench/server.js  │   │ src/mcp/server.js │
            │ + src/app/projects.js│   └─────────┬────────┘
            └───────┬─────────────┘             │
                    │ Host API v1（21 方法 / 13 字段信封 / 104 错误码）
            ┌───────▼──────────────────────────────▼────────┐
            │ src/host/api.js（唯一语义入口，权限/工作区/存档）│
            ├──────────────────────────────────────────────┤
            │ runtime（revision / RNG / diff / 执行）        │
            │ interp（求值 / 证明）  persist（存档/重放/迁移）│
            │ sema（分析 / 宏 / 模板 / 模块）  core（词法/语法/规范形式/诊断）│
            └──────────────────────────────────────────────┘
```

依赖方向单向向下：`core → sema → interp → runtime → persist → host`；CLI、MCP、工作台只能调 Host（源码校验调用 `src/core/loader.js` 的语言层校验，属同层工具）。

## 2. 模块清单

| 层 | 路径 | 职责 |
|---|---|---|
| 语言核心 | `src/core/` | 词法、语法、AST、规范形式、诊断结构、语言版本清单、装载器 |
| 语义分析 | `src/sema/` | 类型/引用/规则分层检查、模块、模板、宏 |
| 求值 | `src/interp/` | 规则/视图求值、证明树构造 |
| 运行时 | `src/runtime/` | 工作区执行、revision 与幂等、随机与抽取记录、diff |
| 持久化 | `src/persist/` | 存档（校验和/签名）、重放校验、迁移、离线重标 |
| 语义入口 | `src/host/api.js` | 21 个方法、13 字段信封、可见性/视角、工作区与路径沙箱 |
| 应用层（共享） | `src/app/projects.js` | 规则工程发现（示例/自建）、工程解析、最近打开、新建模板、历史快照目录（纯文件操作，不解析规则） |
| 命令行 | `src/cli.js` | 工程命令（projects/new/open/check 与 `<工程>` 形式）与高级路径命令；只做参数适配与展示 |
| MCP | `src/mcp/server.js` | 2026-07-28 无状态协议 + 可选 legacy 握手；9 只读工具 + 可选 4 写工具（逐次确认） |
| 工作台服务 | `workbench/server.js` | 静态资源、`/api/invoke` 代理、工程/会话/历史端点（`/api/projects`、`/api/project/*`、`/api/session/*`）、源码端点（`/api/source*`） |
| 工作台前端 | `workbench/public/` | 零依赖原生 JS：首页、四区、源码编辑器、试跑台、历史；无外链、无构建 |
| 语言规范 | `docs/spec/` | 0.1 冻结 + 0.2/0.3/0.4 增补（卷 B 逐字内嵌） |
| 标准库与示例 | `lib/`、`examples-v0.4/` | L2 标准库四主题；内置示例（tictactoe / gomoku / blackjack / workshop / darkhand / minesweeper / five-games） |

## 3. 请求与数据流

### 3.1 打开工程

```
首页/CLI open → 解析工程 id（src/app/projects.js） → 路径规范化与沙箱校验
→ workspace.validate（语言层校验，不落盘）
→ workspace.open（建立工作区，revision=0）
→ objects.list / table.read（四区内容）
→ 工作台：写模式记最近打开并保存 step-0 快照
```

### 3.2 预演与执行

```
预演：command.dryRun → { available, operation, bindings } | { kind:'unavailable', failedStage, failedGoal }
执行：确认框 → /api/session/execute（confirm:true）
    → Host command.execute（expectedRevision + requestId 幂等）
    → diff / rngDraws / revision → 追加历史步 → save.save 存 step-N 快照
```

### 3.3 退回与重放

```
退回：确认框 → /api/session/goto → save.load（载入 step-K 快照）→ 截断 history 目录中 step ≥ K 之后文件 → 步骤列表截断
重放：save.replay（从开局重放至快照）→ 比较结果 + RNG 抽取 + revision
```

### 3.4 编辑与保存

```
GET /api/source?path= 读 .chalk → 前端缓冲（dirty）
输入 → POST /api/source/validate（行/列诊断）→ 行号槽 / 诊断列表 / 对象卡片映射
保存 → 确认 → POST /api/source/save（再校验，原子写回）→ 重新打开工程
```

## 4. 工作台服务内部

| 职责 | 实现 |
|---|---|
| 静态资源 | 仅 `workbench/public/` 下固定文件；拒绝路径穿越与目录列举；内置手册 `/manual.html` 读 `docs/manual/workbench.html` |
| Host 代理 | `POST /api/invoke`：只读方法经白名单转发；写方法须写模式 + `confirm:true`（转发前剥离 `confirm`）；跨源拒绝 |
| 应用端点 | `/api/projects`、`/api/project/open`、`/api/project/new`、`/api/session`、`/api/session/execute`、`/api/session/goto`、`/api/session/replay`（数据仍全经 Host，应用层只维护会话与步记录） |
| 源码端点 | `GET /api/source`、`POST /api/source/validate`、`POST /api/source/save`（语言层 `loader` 校验；写盘需写模式 + 确认） |
| 模式 | CLI 缺省写模式（写入逐次确认），`--readonly` 只读；`--enable-write` 保留兼容；嵌入 `createWorkbenchServer()` 默认只读 |

开发/自动化测试可用 `/api/mode` 自描述（模式、只读方法 17 个、写方法 4 个），不泄露 Host 构造细节。

## 5. 应用数据与边界

| 数据 | 位置 | 性质 |
|---|---|---|
| 规则书 | `system.chalk` / `content.chalkc`（工程目录内） | 唯一权威源 |
| 最近打开 | `.chalk-workbench/recent.json` | 便利信息，可删 |
| 历史快照 | `.chalk-workbench/history/<slug>/step-N.json` | Host 存档格式，可删（会失去历史） |
| 测试临时 | `tests/.tmp/`（工作台、迁移样例）与 `tests/<套件>/.tmp-*/`（各语言套件） | 测试自清理；`CODEBUDDY_SAFE_DELETE_ENABLED=0` 可跳过安全删除包装 |

边界：工作台只绑定 `127.0.0.1`；同源校验（`E_WB_CROSS_ORIGIN`）；工作区根路径沙箱（realpath 校验）；写模式逐次确认；可见性裁剪在 Host 读路径完成，缺视角失败关闭。

## 6. 测试与验收结构

| 套件 | 覆盖 |
|---|---|
| `tests/v0.4/` | 0.4 语言面套件 10 套件 49 项（S-10…S-16、工具链与样本、T-62 五游戏复核、T-63 MCP legacy 适配层、T-64 示例集） |
| `tests/v0.5/` | 0.5 条件效果（8 项） |
| `tests/r5/` `tests/p2/` | 可见性 H1/H2 与离线重标（34）、CLI 口径收口（6） |
| `tests/workbench/e2e.js` | 工作台 HTTP 契约（37 项）+ 静态前端契约 |
| `tests/workbench/journey.js` | 任务级流程（HTTP + 真实 Chrome：打开示例 → 预演 → 执行 → 退回 → 改源码出错 → 修好保存） |
| `tests/workbench/structure-edit.js` `first-open-smoke.js` | 结构编辑写回与首屏冒烟 |

## 7. 扩展点与约束

- 新入口只能调 Host，不得绕过规则写存档表。
- 新界面能力优先以应用层（`workbench/server.js` 端点 + `src/app/` 数据）实现，不改语言核心。
- 语言增补（0.5 条件效果、0.6 假设状态等）单独立项，不混入产品层改动；契约红线见 [07-DESIGN-DECISIONS.md](07-DESIGN-DECISIONS.md)。
