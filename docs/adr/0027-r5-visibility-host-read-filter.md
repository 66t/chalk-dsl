# ADR-0027：R5-1 可见性 H1——宿主层读时过滤（RM-51）

- 状态：**Accepted（2026-12-31，依 DEC-07 / DEC-19 决议落地；R5-1 实现与测试收口）**
- 相关：11 决策清单（原链接 `../0.2/11-DECISIONS.md` 已归档） DEC-07 / DEC-19、10 研发路线图（原链接 `../0.2/10-ROADMAP.md` 已归档） §7 RM-51、08 架构影响报告（原链接 `../0.2/08-ARCHITECTURE-IMPACT.md` 已归档） RES-08-08 / Q8、16 R5 宿主可见性设计书（原链接 `../0.2/16-R5-VISIBILITY-HOST.md` 已归档）、[HOST-API-V1](../HOST-API-V1.md) §3.5、[ADR-0016](0016-R3-host-api-v1-freeze.md)（冻结契约）、[ADR-0017](0017-R4-host-api-additive.md)（只追加）
- 性质：**宿主层能力（非核心语言）**；0 新关键字、0 新错误码、0 新 Host 方法、0 新信封字段；语言层（parser/analyzer/eval/runtime/prove/canonical/save）零改动

## 问题

0.1/0.2 语言层没有行级可见性；隐藏信息（手牌、暗牌）写入存档表后，所有只读出口返回全量行。08 EXP-08 实测 `s7-hidden`：`table.read` / `query.run` / `analyze.prove` / `objects.describe` 与 `save.save/inspect/verify` 均泄露他人行（3/3 返回 4 行），MCP 透传 Host，CLI/Workbench 同。DEC-07 将可见性归属细化为三候选（H1 宿主读时过滤 / H2 语言可见性谓词 / H3 仅约定）；DEC-19 进一步以 EXP-08 证伪 H3（多条绕过路径）。

## 选项

| 选项 | 内容 | 判定 |
|---|---|---|
| **A（H1）** | **宿主层读时过滤：策略 + 视角，覆盖全部只读出口；三端适配** | **采纳**（DEC-19 A） |
| B（H2） | 语言可见性谓词（触 AST/analyzer/prove/canonical） | 不选——核心/边界不清，须单独立项 |
| C（H3） | 仅约定（不实现） | 不可选——已被证伪 |

## 决定（Accepted）

**采用 H1**：

1. Host 构造选项 `visibility = { tables: { <表名>: '<归属列名>' } }` 与 `viewer`（标量 `string | finite number | boolean`，`"*"` 为裁判视角）。
2. 受约束表行可见 ⇔ `row[归属列] === viewer`；静态表与存档表均可受控；策略不得指向视图/规则；未知表名忽略；策略列不存在 fail-closed（`E_ARG_TYPE`）。
3. 配置策略后，受约束读出口（**7 个**：`table.read`、`query.run`、`analyze.prove`、`objects.describe`、`save.inspect`、`save.verify`、`save.load`）缺视角 → `E_ARG_MISSING`；其余 14 个方法不要求视角。
4. 过滤实现为 Host 内派生只读 `Runtime` 快照（受控表裁剪行副本，未受控表复制，裁判视角 `"*"` 零拷贝直用真实 runtime）；语言层零改动。
5. **存档/重放全量**：`save.save` 永不裁剪（带 viewer 也写全量）；`save.replay` 输出无行数据、各视角一致；`save.load` 运行时全量、`summary.tables` 按视角计数，幂等指纹含 `viewer`（跨视角复用 `requestId` → `E_HOST_DUPLICATE_REQUEST`）；`save.verify` 在完整存档上判定，非裁判视角脱敏 `diagnostics[].message`（保留 `code`）。
6. 三端固定视角：CLI `--visibility <file>` + `--viewer <v>`（按 `--root` 解析，缺一退出 1）；MCP `CHALK_VISIBILITY` + `CHALK_VIEWER`（进程级固定，工具 schema 不暴露 `viewer`，模型传 `viewer` 被 `additionalProperties:false` 拒为 `-32602`；缺一启动失败）；Workbench `createWorkbenchServer({ visibility, viewer })` / `--visibility` / `--viewer`（缺一退出 2；`/api/invoke` 逐请求覆盖被 Host 拒）。
7. **0 新错误码**（复用 `E_ARG_MISSING` / `E_ARG_TYPE` / `E_HOST_DUPLICATE_REQUEST` 等）、**0 新 Host 方法**（21 不变）、信封 13 字段与游标/幂等语义不变；未配置策略时行为与 R4 完全一致。

> **2027-01-01 修订注（P0-1/P0-2）**：第 2 条「未知表名忽略」与第 6 条策略文件路径口径已修订——未知表名 → `E_ARG_TYPE` fail-closed；策略文件按装载根做词法 + `realpath` `isInside` 校验，越界 → `E_HOST_PATH_OUTSIDE_WORKSPACE` 且不回显文件内容。现行权威见 [CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md) 卷 A A.5 第 6 条与 [HOST-API-V1.md](../HOST-API-V1.md) §3.5；上文保留作历史 Accepted 决策记录。

## 理由

1. DEC-19 已决 H1；改动面落在 `src/host/api.js` + 三端适配（4 文件 +321/−15 行），分析/求值/证明/存档核心零改动。
2. 读时过滤保证存档与重放不裁剪：写入语义、幂等、重放一致性不受视角影响；多视角服务同一工作区时运行时始终完整。
3. 复用既有错误码与信封，符合 ADR-0016 冻结契约与 ADR-0017 只追加原则，0.1/0.2/0.3 全部现有套件无需修改。

## 代价与风险

- 每次非裁判视角读取构造一次快照（表越小代价越低；裁判视角零拷贝）；大表读路径成本随受控表行数线性，当前样本量级可忽略。
- 宿主内同一 workspace 多视角并发不受隔离保护，需由部署方（CLI/MCP/Workbench 进程）固定单一视角；`save.migrate` 未纳入视角门槛；`workspace.source` 返回源码文本（非行数据）。
- 语义口径：`analyze.prove` 回显调用方传入的 `tuple`（既有契约），但隐藏元组 `proof:null`、`nodes:0`，证明载荷不含他人行值。

## 验证方式

- 正式套件 `tests-r5/run.js`：T-51-01…15 全部通过（`docs/0.2/data/r5/rm51-suite.txt`，`rm51-summary.json`）。
- 既有冻结面：`tests-v0.2/run.js` 78/78、`tests-v0.3/run.js` 18/18、`node scripts/run-all.js --with-verify` 20/20；错误码表仍 104 行；`METHODS.length === 21`。
- 文档门禁：`check-doc-links` / `scan-no-game-terms` 通过。

## 变更影响

- 代码：`src/host/api.js`（+198/−10）、`src/cli.js`（+29/−1）、`src/mcp/server.js`（+31/−1）、`workbench/server.js`（+63/−3）。
- 文档：`docs/HOST-API-V1.md` §3.5、`docs/MCP-INTEGRATION.md`、`docs/WORKBENCH-MANUAL.md`、`docs/0.2/16-R5-VISIBILITY-HOST.md`、`docs/0.2/10-ROADMAP.md`、`docs/0.2/11-DECISIONS.md`、`README.md` / `docs/README.md` / `docs/0.2/README.md` / `docs/CHALK-0.2-GOALS.md` / `docs/VERSIONING.md`、ADR 索引。
- 测试：新增 `tests-r5/`（独立于 0.1/0.2/0.3 套件）；不改既有套件。
- 存档格式、语言版本、`API_VERSION` 均不变。
