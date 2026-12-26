# CHALK 查询工作台原型（R2-8，非生产）

## 定位

- **非生产原型**：对应 `docs/spec/CHALK-R2-SUBSET.md` §8（Workbench 查询组件原型）。
- 只放在 `prototypes/workbench-query/`：**不进 `workbench/`、不进 `src/`**，不参与生产构建与测试基线。
- 目的：用最小成本演示 R2 的关系查询层（`GROUP BY`/`HAVING`/`UNION`/视图/分页游标/列类型/耗时）在人机界面里的样子。

## 启动

```bash
node prototypes/workbench-query/server.js
# 输出：listening on http://127.0.0.1:<port>
```

用浏览器打开打印出来的地址（默认 `port=0` 取临时端口）。可用参数或环境变量指定端口与仓库根：

```bash
node prototypes/workbench-query/server.js --port 8770
node prototypes/workbench-query/server.js --port 8770 --root .
# 或：CHALK_BRIDGE_PORT=8770 CHALK_BRIDGE_ROOT=. node prototypes/workbench-query/server.js
```

页面操作：填系统模型 / 内容包路径（默认 `examples/buy-item/system.chalk` + `content.chalkc`）→ 点「打开」；
点「演示模型」会填入 `prototypes/workbench-query/fixtures/shop.chalk(c)`（含视图，用于演示 R2 查询）；
左侧对象列表可点击预览（`objects.describe`）；中间输入查询后点「运行」（或 `Ctrl+Enter`），
结果区显示 `列名:类型`、数据网格、`本页行数/总数`、截断提示与上一页/下一页、耗时，错误在红色错误条里显示 `code/message/行列`。

## 目录结构

```
prototypes/workbench-query/
├── server.js            本地 HTTP 桥（127.0.0.1，Host API 透传 + 会话内 workspaceId）
├── index.html           静态页面骨架
├── style.css            页面样式
├── app.js               前端逻辑（原生 JS，无框架/无 CDN/无依赖）
├── fixtures/
│   ├── shop.chalk       演示模型：普通表 Item/Tag、SAVE 表 Player/Bag、RULE、4 个 VIEW（WHERE / GROUP BY+HAVING / COUNT / UNION）
│   └── shop.chalkc      演示内容包行
├── e2e.js               端到端断言脚本（起临时端口 → 过桥调 Host → 断言 R2 查询 API 形状 + 边界扫描）
└── README.md            本文件
```

桥的接口（全部返回 Host 原始包络，HTTP 200；仅非法 JSON / 未知路径返回 400 / 404）：

| 路径 | 入参 | 透传方法 |
|---|---|---|
| `POST /api/open` | `{systemPaths, contentPaths}` | `workspace.open`（记住 workspaceId） |
| `POST /api/close` | `{}` | `workspace.close` |
| `POST /api/query` | `{query, limit?, cursor?}` | `query.run` |
| `POST /api/objects` | `{kinds?, filter?, limit?, cursor?}` / `{kind, name}` | `objects.list` / `objects.describe` |
| `POST /api/table` | `{name, limit?, cursor?, orderBy?}` | `table.read` |

## 边界

- **不含任何 CHALK 词法/语法/求值/模型代码**：`server.js` 只 `require('../../src/host/api')` 与 Node 内置模块（`http`/`fs`/`path`/`url`），
  解析、静态检查、求值、模型装载全部由 Host API 完成。
- **不读写模型/内容包/存档文件**：`.chalk`/`.chalkc`/存档的读取只发生在 Host 内部；
  页面输入的只是「相对仓库根（rootDir）的路径字符串」，经 `/api/*` 交给 Host 解析。
  桥自身只读本目录白名单静态文件（`index.html`、`app.js`、`style.css`），白名单即防路径穿越。
- **只读**：Host 以 `allowWrite: false` 创建，原型无法调用写操作/存档接口；不执行任意命令。
- **只绑定 `127.0.0.1`**，前端只请求 `/api/*`，无外链/CDN。

## 跑 e2e

```bash
node prototypes/workbench-query/e2e.js
```

脚本用 `server.js` 导出的 `startBridge()` 起临时端口，逐项打印 `PASS/FAIL <name>`，全部通过退出码 0，否则 1，覆盖：

1. 桥的静态文件、404/400 与路径穿越防护；
2. `workspace.open` 打开 `fixtures/shop.chalk` + `shop.chalkc`；
3. `query.run` 聚合 + `HAVING` + `ORDER BY`：列 `name`/`type`、结果行、`elapsedMs`；
4. 分页：`limit:1` 下 `truncated`/`nextCursor`/`total`，用游标翻完并与全量比对，重跑一致；
5. 视图查询与 `kind:"view"` 的 `objects.list`/`objects.describe`（含 `columns`、`definition`）；
6. 错误路径：非法查询（`E_PARSE*`/`E_SEM*`、`phase:"query"`）、`LIMIT` 无 `ORDER BY`（`E_SEM_LIMIT_ORDER`）、分组违规（`E_SEM_AGG_GROUP`）；
7. 边界扫描：源码不含解析/求值/核心内部引用，`server.js` 的 `require` 只允许内置模块与 `../../src/host/api`，前端无外链。

> 注：R2 的新字段（`data.columns[].type`、`data.elapsedMs`、`data.truncated`/`data.nextCursor`、视图对象）由 `src/host/api.js` 与核心并行实现中；
> 在它们落地前，e2e 的相关项会失败（属预期，不是原型缺陷）。
