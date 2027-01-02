# ADR-0029：2027-01-01 产品交付决策（默认 0.4 · Workbench 边界 · 四件交付物对外发行）

- 状态：**Accepted（2027-01-01，项目方确认：默认切到 0.4、D2 接受、四件交付物先对外发行）**
- 相关：[VERSIONING.md §14](../VERSIONING.md)、`NEXT-STEPS.md`、`AGENTS.md`、[CHALK-SPEC-v0.4.md](../spec/CHALK-SPEC-v0.4.md)、[HOST-API-V1.md](../HOST-API-V1.md)、[ADR-0028](0028-r5-visibility-lang-predicate.md)（0.4 edition）、CHALK-0.2-GOALS.md（原链接 `../CHALK-0.2-GOALS.md` 已归档）
- 性质：**产品 / 交付决策**（不改语言语义、不改 Host API 契约、不新增错误码 / 保留字 / Host 方法 / 信封字段）

## 问题

0.4 内部发布后，项目同时存在三类未决事项：

1. **默认语言版本**仍是冻结的 0.1：新用户不显式 `--lang 0.4` 只能用到 0.1，与 0.4 已交付能力（可见性谓词、模板命名空间、宏、编译期 `IF`/`FOR`、规则体 `OR`、受限批量写、L2 标准库）落差最大。
2. **Workbench 的写边界**未定死：类 Navicat 的工作台既可能改结构、也可能改数据；若直接改数据会绕过 RULE / CONSTRAINT / revision / 存档 / 重放，与语言定位冲突。
3. **交付口径**：此前对外只能写「0.4 内部发布、非 1.0、未对外发布」。项目方要求四项最终交付物（语言规范、解释器、Rider 插件、类 Navicat 可视化工具）**先对外发行**，需要明确发行基线、顺序与未完成项的口径。

## 选项

| 决策项 | 选项 | 结论 |
|---|---|---|
| **D-DEL-1 默认语言版本** | A. 维持 0.1 默认；B. 默认切到 0.4，0.1 保留显式回退 | **采纳 B**（项目方 2027-01-01 决定「默认切到 0.4」） |
| **D-DEL-2 Workbench 写边界** | A. 结构编辑写入 `.chalk` 源文件 + 数据写入只走 `COMMAND`；B. 工作台允许直改表数据 | **采纳 A**（项目方 2027-01-01 决定「D2 接受」） |
| **D-DEL-3 对外发行** | A. 四件交付物先对外发行，以 0.4 为基线；B. 继续只做内部发布 | **采纳 A**（项目方 2027-01-01 决定「四件交付物先对外发行」） |

## 决定（Accepted）

### D-DEL-1：默认语言版本切到 0.4

1. 单一来源 `src/core/lang.js`：`DEFAULT_EDITION = '0.4'`；选择顺序保持 **显式 `--lang` / `createHost({lang})` > `CHALK_LANG` > 默认 0.4**。
2. 0.1 仍是冻结基线（`languageVersion: "0.9-r1"`），需显式 `--lang 0.1` / `CHALK_LANG=0.1` / `createHost({lang:'0.1'})` 回退；0.2 / 0.3 同理。
3. 三端一致：CLI 缺省 0.4、MCP `effectiveLang = CHALK_LANG || '0.4'`、Workbench 缺省 0.4；`--help` 标明「0.4 当前内部发布、0.3 已内部发布、0.1 为冻结基线需显式回退」。
4. 0.1 全量回归 `node scripts/run-all.js --with-verify` 仍按 **20/20** 通过：入口统一注入 `CHALK_LANG=0.1`，受影响的 0.1 语义测试显式回退 0.1；其余套件保持 0.2 78/78、0.3 26/26、0.4 37/37、R5 34/34。
5. 本决策只改默认值与相应测试/文档口径，不改任何版本的语言语义、不新增错误码 / Host 方法 / 保留字 / 信封字段。

### D-DEL-2：Workbench 边界（接受）

1. **结构编辑**（表、视图、规则、操作、模板、约束等声明）在 Workbench 中编辑并写回 `.chalk` 源文件（文本/结构化编辑器，经语言层校验）；保存的是源文件，不是运行中实例的内部状态。
2. **数据写入**不走工作台直改表，统一走 `COMMAND`（Host API `command.dryRun` / `command.execute`，经规则、约束、revision、存档与重放；写模式 `--enable-write` + `confirm:true` 门禁不变）。
3. 存档/读档/迁移/重放仍经 Host `save.*`；工作台只展示结果与差异，不提供绕过命令与规则的「改行」入口。
4. 类 Navicat 的能力（对象树、结构查看、查询、结果网格、命令面板、存档/迁移入口）在此边界内扩展，不突破 Host API v1 的 21 方法 / 13 字段信封 / 104 错误码。

### D-DEL-3：四件交付物先对外发行

1. 四件最终交付物：
   - **① CHALK 语言规范**（`docs/spec/CHALK-SPEC-v0.4.md` 单文件 + 卷 B 逐字内嵌链）；
   - **② CHALK 解释器**（`src/` 唯一解释器 + Host API v1 + CLI + MCP Server）；
   - **③ JetBrains Rider 插件**（`plugins/rider-chalk/`，0.4.0，含可安装包）；
   - **④ 类 Navicat 可视化工具**（`workbench/`，按 D-DEL-2 边界）。
2. **发行基线 = 0.4**（默认语言版本 0.4）；0.1 冻结基线随包保留作为兼容对照，不作为对外主推版本。
3. **内部发布→对外发行的关系**：2026-12-31 的 0.4「内部发布」是历史时点事实，既有 `RELEASE-NOTES-v0.4.md` 与发布包证据不改写；对外发行是 2027-01-01 起的新里程碑，需另行完成对外交付清单（见仓库根 `NEXT-STEPS.md`「产品交付计划」）后才可对外宣称「已对外发行」。
4. **对外口径**：未完成对外交付清单前，外部材料只能写「0.4（内部发布，对外发行准备中）」；完成后写「CHALK 0.4 对外发行（非 1.0，BL-40 外部评审签字未执行）」；不得称 1.0 / 正式版 / 已签字。
5. **硬约束不变**：0 新错误码（104 行）、0 新保留字（0.4 仍 `IF`/`ELSE`/`VIEWER`）、0 新 Host 方法（21）、信封 13 字段不变、`v0.1 ⊆ v0.2 ⊆ v0.3 ⊆ v0.4` 逐字内嵌链不断、冻结区与证据区不原地改写。

## 理由

1. 默认值落到 0.4，新用户无需知道版本开关即可使用当前完整能力；显式回退保留了对冻结基线的可复现验证。
2. Workbench 只改结构源文件与经 COMMAND 改数据，保住了「查询纯 / 修改只在操作 EFFECTS / 存档可重放」的语言定位，也避免工作台成为绕过规则的旁路。
3. 四项交付物以 0.4 为同一基线对外发行，可收敛「语言、解释器、IDE、可视化工具」的版本错位；先发行再按 0.5 / 1.0 演进，避免在 0.x 内部无限拖延交付。

## 代价与风险

- 默认切 0.4 后，仍按 0.1 语义编写的旧脚本/旧存档需显式 `--lang 0.1`；跨版本存档 fail-closed 口径不变（0.4 读 0.1 档仍 `E_SAVE_FORMAT`，可用 J3 `scripts/save-relabel.js` 仅对语义未变档升档）。
- Workbench 限制数据直改后，某些批量修数场景需通过 COMMAND 或外部脚本完成；这是有意为之的边界成本。
- 对外发行前仍需补齐：WORKBENCH 对外分发包与启动说明、Rider 插件可安装包与插件仓库/离线安装说明、MCP 真实第三方客户端联调（P1-3）、对外文档与许可证选择、P2 六项文档/CLI 修正；BL-40 外部评审签字未执行，对外材料必须如实标注。
- `tests/`（含 `tests/mcp/run.js`、`tests/consistency/run.js`）为冻结区，本次为保持 0.1 回归 20/20 仅做最小「显式 0.1」适配（MCP 迁移夹具显式 `CHALK_LANG=0.1`、一致性测试把外层 `CHALK_LANG` 透传给 MCP 子进程），不改断言语义与测试项数。

## 验证方式

- `CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify` → **20/20**（0.1 全量含 R1–R5 自验）。
- `node tests-v0.2/run.js` → **78/78**；`node tests-v0.3/run.js` → **26/26**；`node tests/v0.4/run.js` → **37/37**；`node tests/r5/run.js` → **34/34**。
- 默认版本实测：`node src/cli.js validate --system examples/buy-item/system.chalk --content examples/buy-item/content.chalkc --json` 的 `data.summary.languageVersion === "0.4"`；显式 `--lang 0.1` 得 `"0.9-r1"`。
- 文档门禁：`node scripts/check-doc-links.js`、`node scripts/scan-no-game-terms.js`。

## 变更影响

- 代码：`src/core/lang.js`、`src/cli.js`、`src/host/api.js`（注释）、`src/mcp/server.js`、`workbench/server.js`、`scripts/run-all.js`、`scripts/package-release-04.js`。
- 测试：`tests-v0.2/`、`tests-v0.3/`、`tests/v0.4/`、`tests/r5/`、`tests/mcp/run.js`、`tests/consistency/run.js` 的显式版本回退/独立断言同步；0.1 套件项数与断言语义不变。
- 文档：`AGENTS.md`、`README.md`、`docs/VERSIONING.md`（§1 + §14）、`docs/CHALK-TUTORIAL.md`（版本说明）、`docs/RELEASE-NOTES-v0.4.md`（补记）、`NEXT-STEPS.md`（P0-3 关闭 + 产品交付计划）、本 ADR 与 `docs/adr/README.md`。
