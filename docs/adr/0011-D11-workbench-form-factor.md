# ADR-0011（D11）：Workbench 技术形态

- 状态：Accepted（项目方确认：2026-12-27；选定 B 本地 Web；R2 前续验项未完成不改变选型）
- 相关：企划书 §3.6 D11；文档 11《Workbench 信息架构与原型计划》

## 问题
Workbench 采用本地桌面壳、本地 Web UI 还是云端 Web？

## 选项
- A. 本地桌面壳（WebView/Electron/Tauri 类）。
- B. 本地 Web UI（本地 Host 提供受限 HTTP/JSON-RPC + 浏览器前端）。
- C. 云端 Web（不纳入 v1.0）。

## 决定
采用 **B（本地 Web）**（项目方确认：2026-12-27）：本地 Host 提供受限 HTTP/JSON-RPC，浏览器前端只经 Host API 访问。A（桌面壳）不再作为并行候选；C（云端 Web）不纳入 v1.0。选型已定，但文档 11 §5.1 的 R2 前续验项仍是开工前置条件。

## 理由
- 与核心零第三方依赖、跨平台、易自动化测试一致；
- 避免桌面壳依赖/打包/签名成本与供应链评估；
- Host API 已是唯一入口，浏览器前端只需调用本地 Host。

## 代价与风险
- 本地服务需防任意网页访问（Origin 白名单 + 随机令牌 + 仅 127.0.0.1）；
- 目录选择不能依赖浏览器原生目录对话框：MDN 标注 `showDirectoryPicker()` 为 Limited availability / 非 Baseline / Experimental，且需 secure context 与用户手势；`<input type=file>` 也不提供目录路径。主路径改为 Host 侧工作区注册（启动参数/配置 + 最近工作区 + 仅限允许根的受限目录浏览），Chromium 原生选择器仅可做渐进增强；
- 浏览器安全模型需测试（CORS/CSRF/端口）：原型仅验证静态只读页面 + 演示 API；本地 Host 同机进程可读 HTML 中的令牌，**该方案只防浏览器跨站/ DNS 重绑定，不防同机恶意进程**；真实 Host API 上线前仍需按文档 12 威胁模型评审端口/令牌生命周期；
- 无构建前端原型只验证了对象树/只读表格/文本域/诊断的最小交互，**未验证**表格虚拟滚动、代码编辑器、可访问性、Firefox/Safari 兼容矩阵、Host 受限目录浏览 API（R2 前）。

## 验证
- [x] 本地 Host Origin/令牌最小验证（Node 内联，不进入 `workbench/`；正确 200、错令牌/错 Origin 403）；
- [x] 目录选择能力纸面核实（MDN，2026-12-26）；据此将主路径定为 Host 侧工作区注册；
- [x] 路径逃逸/CSRF/Host/方法/体积安全用例（2026-12-26，临时原型 `docs/research/prototypes/d11`，验证后已删除；44 项全部通过）；
- [x] 无构建前端可行性原型（2026-12-26，原生 ES modules + Node 内置 `http`，无打包器/无第三方依赖；对象树/只读表格/查询编辑器/诊断最小交互实测；验证后已删除）；
- [ ] R2 前续验：Host 受限目录浏览 API 路径逃逸/符号链接用例（该 API 尚未实现）、表格虚拟滚动、代码编辑器、可访问性、跨浏览器兼容矩阵。

### R0 验证证据（2026-12-26）
- 【事实】第一次最小验证：Node v24.18.0 内置 `http` 在 `127.0.0.1:0` 启动临时服务（`node -` 内联，未落盘、无第三方依赖），以 `fetch` 验证正确令牌+Origin 200、错令牌/错 Origin 拒绝。
- 【事实】MDN（2026-12-26 抓取）标注 `showDirectoryPicker()` 为 Limited availability / 非 Baseline / Experimental，需 secure context 与用户手势；因此不将其作为跨浏览器主路径。
- 【事实】无构建前端原型（`docs/research/prototypes/d11/`：`index.html` + `app.js` + `mock-host.js` + `serve.mjs`，仅原生 ES modules 与 Node 内置 `http`/`path`/`crypto`/`fs`）：`node --check` 通过三个 JS 文件；本地 Host 仅监听 `127.0.0.1:4173`，启动时生成 24 字节随机十六进制令牌并注入首页 `<meta name="chalk-token">`；前端以同源 `POST` + `X-CHALK-Token` 调 `/api/describe`、`/api/readTable`、`/api/query`。页面在 Chromium 中打开标题为 `CHALK Workbench — D11 无构建原型`：对象树渲染静态表 Item、存档表 Inventory/Player、操作 BuyItem、命令 buy；表数据区显示 Inventory 三列两行；切到查询编辑器后默认查询返回 `{columns:[player,item,quantity], rows:2, revision:0}`，不支持的查询显示 `E_QUERY_UNSUPPORTED_BY_SPIKE` 诊断；点击 Player 后切换为 `id/gold` 一行。前端只用 `createElement`/`textContent` 构造 DOM（无 `innerHTML`），页面内未复制查询语义。
- 【事实】安全用例：以临时脚本（`verify.mjs`，验证后已删除）直接发原始 HTTP 请求，44 项全部通过：静态资源 Host 白名单（`127.0.0.1:<port>`/`localhost:<port>` 允许，其余 403）；7 种路径逃逸变体（`%2e%2e/`、`%2e%2e%2f`、`%2e%2e%5c`、`..\`、跨盘符 `C:/Windows/win.ini`、`%2fetc%2fpasswd`）均未返回 `docs/research/prototypes/outside-sentinel.txt` 哨兵内容（4 项由路径检查返回 403，3 项因 WHATWG URL 归一到根内返回 404）；静态资源非 GET/HEAD 405；API 非 POST 405 且非法 CORS 预检无 `Access-Control-Allow-Origin`；正常 API 200 且无 CORS 头；缺 Origin / 跨源 / `null` / `https` / 尾斜杠 / Host 与 Origin 主机名不一致均 403 `E_ORIGIN_NOT_ALLOWED`；缺令牌 / 错令牌 / 令牌仅放 query 均 401 `E_BAD_TOKEN`；非 JSON Content-Type 415；非法 JSON 400；70KB body 413 `E_BODY_TOO_LARGE`；未知表 404。
- 【事实·缺陷与修复】首轮用例发现 `/api/readTable` 用普通对象下标查表：表名 `__proto__` 会命中原型链并返回 200（只读、无数据泄漏）；改为 `Object.hasOwn` 后复测 404。
- 【限制】该原型仅为只读演示 Host，不是 Host API 实现；令牌注入 HTML 使浏览器跨源请求无法读取（同源策略），但**不防同机其他进程**直接访问本地端口；无 TLS、无真实工作区目录浏览、无持久化；未采集真实性能数据。
- 结论：B（本地 Web）已由项目方确认（2026-12-27）；无构建前端与本地端口基线验证已补齐。R2 前续验清单保持未完成，未完成前不得宣称真实 Workbench 安全/可用性已验证。
