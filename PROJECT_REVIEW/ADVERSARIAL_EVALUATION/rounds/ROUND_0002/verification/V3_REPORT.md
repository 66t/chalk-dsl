# V3 证据审查报告：A3 存档版本问题 与 D4 Workbench 首次打开问题

- 审查者：V3 证据审查者（独立验证）
- 轮次：ROUND_0002 追加复核
- 日期：2026-12-28
- 审查对象：`rounds/ROUND_0002/roles/A3.json`、`rounds/ROUND_0002/roles/D4.json`
- 独立性声明：只读审查；未读取 V2 复核结果，未读取其他角色本轮意见；未修改仓库源文件或配置；唯一写入是本报告。文中「本轮实跑」均为不落盘的只读 Node/CLI 探针，执行后 `git status --porcelain` 除本报告外无变化。
- 代码基线：A3/D4 取证时 HEAD 为 `1af3a40`；本报告执行时 HEAD 为 `e977aab`（`docs: 完成 ROUND_0002 22 角色面板评估`）。`git diff --name-only 1af3a40..e977aab` 仅涉及 `PROJECT_REVIEW/ADVERSARIAL_EVALUATION/` 文档，`src/`、`workbench/`、`tests/`、`docs/spec/` 未变，故两份报告的代码引用在当前 HEAD 仍有效。

## 0. 总体结论

| 报告 | 本次证据审查结论 | 说明 |
|---|---|---|
| A3 | **partially_confirmed（有条件通过）** | 版本契约的核心机制（`systemVersion` 升级后旧档不通过校验/迁移、`languageVersion` 写死 0.9-r1）由代码和本轮实跑确认；但「critical/死结」是政策判断，审计一节对 `approvalId` 的机制描述有一处失真，维护主体一节把组织风险写成了代码事实。 |
| D4 | **confirmed（通过，附限定）** | 首次打开问题在静态代码 + Host 级探针上成立；`analyze.prove` 对赋值型规则失败本轮复跑确认；组合建模与测试覆盖的判断成立。仅 F2 的「第 7 步」与「4/7 缺 README」两处表述需收窄，浏览器点击级首次打开尚未实跑。 |

**对两个具体问题的直接回答**

1. **A3 的「systemVersion 升级导致旧档不可迁」：成立（限于当前官方 API）。** 但它是规范 §14.1 已明示的 fail-closed 设计选择，不是隐藏缺陷；「critical/死结」应改为「0.2 版本契约的未决缺口」。
2. **D4 的「首次打开示例失败」：成立（默认 `main.chalk` 路径下）。** Host 级复核：`examples/buy-item` 下 `main.chalk` → `E_ARG_MISSING`，`system.chalk` → `valid:true`。浏览器点击级未实跑；手册已写明需手改并列为已知错误，因此是「已知的首次使用摩擦」而非隐蔽故障。

---

## 1. 本轮实际只读核验

### 1.1 版本契约探针（不落盘）

对 `examples/buy-item` 用 Host 打开模型并 `buildSave`，再用 `systemVersion=2.0` 的模型校验、用 `schemaVersion=2` 的 Host 做 1→2 noop 迁移，并单独把 `languageVersion` 改为 `0.10-r2` 后重算 checksum：

```text
save: systemVersion=1.0 languageVersion=0.9-r1 schemaVersion=1
new-model validate: E_SAVE_CONTRACT | 存档 systemVersion=1.0 与当前系统 2.0 不兼容
migrate 1->2: E_SAVE_CONTRACT | 存档 systemVersion=1.0 与当前系统 2.0 不兼容
language bump validate: E_SAVE_FORMAT | 不支持的 languageVersion: 0.10-r2
```

（Node v22.14.0；全程内存，未写盘。）

### 1.2 首次打开探针

```text
validate main.chalk ok=false code=E_ARG_MISSING message=文件不存在: main.chalk
validate system.chalk ok=true valid=true
```

### 1.3 `analyze.prove` 探针（D4-F3）

```text
hero:Int | atk:Int
1 | 360
2 | 300
3 | 120
4 | 100
rows: 4/4 revision=0
queryExit=0

ERROR E_EVAL_TYPE: 赋值不得覆盖已绑定变量: atk
proveExit=1
```

（`node src/cli.js query/prove`，`docs/research/composition-bench/cases/add-mul/`。）

### 1.4 文件与引用核验

- `git rev-parse HEAD` → `e977aab`；`git rev-list --count 1af3a40` → `28`，当前 HEAD → `29`；两处作者全部为 `CHALK Dev <chalk@local>`。
- `git grep -n Rulebase -- src docs/HOST-API-V1.md` → 无命中（exit 1）。
- `git grep -l -i audit -- src` → 仅 `src/mcp/server.js`。
- `git grep -n E_OVERRIDE_TIE -- src` → 无命中（exit 1）。
- `.github`、`.gitlab-ci.yml`、`CODEOWNERS`、`CONTRIBUTING.md`、`CHANGELOG.md`、`SECURITY.md`、`LICENSE`、根 `package.json` 均不存在。
- `workbench/public/index.html:25` 的 `value="main.chalk"`；全文件唯一 `href` 是 `:7` 的 `/styles.css`；不包含手册/帮助链接。
- `examples/` 下 7 套目录的系统文件均为 `system.chalk`；`card`、`dnd`、`mud`、`pokemon` 无目录级 README，`battle`、`buy-item`、`quest` 有；另有 `examples/README.md` 覆盖全部 7 套。
- `git grep -n "examples\|system\.chalk" -- tests/workbench` → 无命中；Workbench E2E 只使用 `main.chalk` 夹具（`tests/workbench/e2e.js:46,347,359`）。
- `workbench/public/app.js:1568` 调用 `analyze.prove`。

### 1.5 本轮未执行的项（不得当作已验证）

- 未复跑 `node scripts/run-all.js --with-verify`（会产生临时工作目录；受只读约束）。
- 未复跑 `node tests/workbench/e2e.js`（37/37 仅采信 `CURRENT_STATE` 与手册记录）。
- 未启动 Workbench 做浏览器点击级验证（首次打开只做了静态 + Host 探针）。
- 未构造「不升 systemVersion 且改规则」的加载/查询/重放实验（A3 的「静默路径」有规范文字支持，但 A3 也未实跑）。

---

## 2. A3 复核

### 2.1 A3-1：`systemVersion` 升级与旧存档（A3 标 critical）——**partially_confirmed**

**已确认的事实链**

- `systemVersion` 是校验项，不是存档数据本身：`src/persist/save.js:222-225` 要求 `save.systemVersion === options.systemVersion || model.systemVersion || '1.0'`；`src/host/api.js:1332-1334` 的 `save.load` 只传 `ws.model.systemVersion`，没有 override。
- 迁移只改 `schemaVersion`：`src/persist/migrate.js:310` 更新 `schemaVersion`，`:324` 以当前模型做终点 `validateSave`；`docs/spec/CHALK-R4-SUBSET.md:117` 明确 `systemVersion` 保持不变；`src/host/api.js:1670-1672` 调 `migrateSaveData` 时不传 `systemVersion`。
- 规范要求改规则/静态表时必须提升 `systemVersion`，并明确未提升时契约阶段不拦截、差异在后续查询或重放中暴露：`docs/spec/CHALK-SPEC-v0.1.md:254-258`。
- `systemVersion` 确由调用方在 `workspace.open` 传入（`docs/HOST-API-V1.md:77`、`src/host/api.js:604`），默认 `1.0`，不绑定规则摘要；`modelDigest` 列为 0.2 backlog（规范 `:256`）。
- 本轮实跑完全复现 A3 的结果：升 `systemVersion` 后校验与 1→2 noop 迁移都返回 `E_SAVE_CONTRACT`（§1.1）。

**政策判断，不是「事实」**

- 「升版则旧档不可迁」在当前官方 API 下成立；但这是规范 §14.1 的 fail-closed 选择，并且规范明确把 `modelDigest` 与跨版本策略留到 0.2。把它写成 0.1 的「critical 缺陷」，属于对阶段义务的判断，不是代码事实。
- 项目方还有 A3 自己在反方论点中列出的两条现实路径：保留旧版本服务器/工具链承载旧档；或在大版本边界不承诺旧档兼容。是否接受这两条路径是产品/版本政策，不是可复跑事实。
- 「死结」一词以「必须用同一份代码、同一 `systemVersion` 同时承接新旧档」为前提；这个前提未在规范中作为 0.1 的已承诺能力出现。

**过度表述与证据缺口**

- A3 只实测了「升版 → 拒绝」；「不升版 → 旧档照常加载、新规则静默套在旧档上」由规范文字支持，不是 A3 的实跑结果。该路径需要补实验才能当作已证事实。
- A3 的「critical」高于其证据等级：这是 0.2 设计决策缺口，当前没有真实用户存档、没有正式发布，也没有客户数据损失记录。
- A3 的 falsification 条件（「经任一现有迁移或选项能加载旧档」）在**只升 label、却用旧 label 打开**的意义上可能被绕过，但那不构成升版迁移；当前 Host/CLI 没有把 1.0 档变为 2.0 档的入口。

**最小补证实验**

在 `examples/buy-item` 上做 4 组矩阵并保存完整 stdout/exit code：
1. 规则变更、`systemVersion` 升 2.0、schema 不变：`save.load` / `save.migrate` / `save.replay`；
2. 规则变更、`systemVersion` 仍 1.0：`save.load` 后查询，观察新规则是否静默生效，以及 `save.replay` 是否报 `E_SAVE_REPLAY_MISMATCH`；
3. 仅 `schemaVersion` 1→2（现有 noop 迁移）；
4. `languageVersion` 变更后的 `save.load`。
再将 (1)(2) 的政策选择写成 D9 决策卡（A3 的 next_action 方向正确）。

### 2.2 A3-2：`languageVersion` 固定 `0.9-r1`（A3 标 high）——**confirmed（机制）；影响是推断**

- `src/persist/save.js:9` 常量 `LANGUAGE_VERSION = '0.9-r1'`；`:79` 的 `validateSaveEnvelope` 与 `:192` 的 `validateSave` 都做严格相等校验，本轮实跑改 `0.10-r2` 并重算 checksum 后返回 `E_SAVE_FORMAT`（§1.1）。
- `docs/spec/CHALK-R4-SUBSET.md:117` 的迁移保持字段清单包含 `languageVersion`；`:120` 说明迁移输入校验含 `languageVersion` 形状；迁移操作集（`:104-113`）没有改写 `languageVersion` 的 op。
- `docs/VERSIONING.md:15` 已明确 `languageVersion` 是存档契约字段，不是产品版本，且「本轮不改」。
- A3 的「0.2 若改语义，只能沿用 0.9-r1 或让 0.1 旧档在格式校验阶段失败」是**基于当前代码的前瞻推断**，不是当前缺陷；`0.9-r1` 与产品 0.1 的差异是已公开的版本口径，不应被单独当作 bug。

### 2.3 A3-3：审计/影响面（A3 标 high）——**partially_confirmed**

**确认的部分**

- 存档不带规则正文/静态表/内容摘要，`modelDigest` 在 0.2 backlog，checksum 为 FNV-1a 非签名：`docs/spec/CHALK-SPEC-v0.1.md:241,256`。
- `analyze.impact` 返回 `directlyAffected/transitivelyAffected/affectedRules/affectedViews/affectedOperations/affectedCommands`（`docs/HOST-API-V1.md:87,121-129`），不含存档文件。
- 审计只在 MCP 写模式产生：`docs/spec/CHALK-R4-SUBSET.md:271-275`；`git grep -l -i audit -- src` 仅命中 `src/mcp/server.js`。
- 审计日志是普通 JSONL 追加写，无哈希链/签名：`src/mcp/server.js:738-748`（`fs.appendFileSync`）。
- 审计不记录「谁」：没有认证/用户身份字段；`approvalId` 是可选的关联串（`docs/spec/CHALK-R4-SUBSET.md:171`）。

**需要纠正的部分**

- **「approvalId 由调用方自填」在 MCP 路径不成立。** MCP 侧 `approvalId` 由服务端从 `nonceDigest` 派生（`src/mcp/server.js:666-697`），执行时由服务端写入 `hostArgs.approvalId`（`:935-941`）；`requestState` 使用 HMAC-SHA256 + 一次性 nonce（`docs/spec/CHALK-R4-SUBSET.md:264-269`）。因此：
  - 对 Host API 直调方，`approvalId` 确实可选自填并回显；
  - 对 MCP 写模式，审批链是有 HMAC 与 nonce 的，只是**审计日志**本身没有哈希链/签名；
  - 把「approvalId 可自填」与「审计无签名」连读，会误导读者以为 MCP 审批可被任意伪造。
- 「审计答不了谁批准了这次规则变更」中的「谁」确实无身份记录，但这属于缺少身份/认证能力的产品范围判断；「规则变更」本身可由 git 历史追踪，产品审计日志只覆盖 MCP 写调用，两者不应混同。

**最小补证/修正**

- 若要支持「无篡改保护」判断，应给出审计文件被手工修改而不被检测的演示；同时明确 HMAC 只保护审批状态、不保护审计日志。
- 在报告或问题卡中把 `approvalId` 的表述收窄为「Host 层可选传入；MCP 由服务端派生」。

### 2.4 A3-4：维护主体与单一作者（A3 标 high，自身标记 inference）——**partially_confirmed**

**确认的事实**

- `git rev-list --count 1af3a40` → 28，当前 HEAD → 29；`git log 1af3a40 --format='%an <%ae>'` 全部为 `CHALK Dev <chalk@local>`。
- `.github`、`.gitlab-ci.yml`、`CODEOWNERS`、`CONTRIBUTING.md`、`CHANGELOG.md`、`SECURITY.md`、`LICENSE`、根 `package.json` 均不存在。
- 0.2 草案的 Rule Identity 只有 `version`（Int），Provenance 只有 `source/expandChain`，无 author/reviewer/rollback（`docs/research/16-RULE-DATA-MODEL.md:26-43`）。
- `DECISION_LOG.md:13` 也确认没有 D2/D6/D7/D8 的批准记录；这与维护/审批问题相关，但属决策记录范畴。

**政策判断与不精确处**

- 「五年后由谁维护仍无答案」是不可在仓库中证伪的可持续性风险，不是代码缺陷；A3 已正确标为 inference，但 severity high 仍容易被读成「当前能力缺陷」。
- 对 0.1（内部开发基线、未发布）而言，单作者/无 CI/无 CODEOWNERS 是风险登记，不足以单独推出产品失败。
- A3 说维护责任检索「只命中评估提示词」不精确：`git grep -n -E "维护者|长期维护|交接" -- docs README.md ':!docs/archive'` 还命中 `docs/CHALK规则.txt:720` 与 `docs/research/05-TECHNICAL-ARCHITECTURE.md:278`（R0–R1 交接清单）。结论「没有长期维护责任说明」仍成立，但引用需修正。

### 2.5 A3-5：Rulebase/ADR 引用（A3 标 medium）——**confirmed**

- `git grep -n Rulebase -- src docs/HOST-API-V1.md` 无命中；`docs/CHARTER.md:59` 把 Rulebase 定义为装载、执行、存档、迁移、重放的唯一单位；`docs/adr/0022-page-rulebase-structure.md` 状态为 Proposed（`:3`）。
- `docs/research/16-RULE-DATA-MODEL.md:27` 写「version（systemVersion 变更须升级，见 ADR-0018 §14.1）」，但 `docs/adr/0018-R4-mcp-controlled-write.md` 只有 `问题/选项/决定/理由/代价与风险/验证方式` 六节，没有 §14.1；该契约实际在 `docs/spec/CHALK-SPEC-v0.1.md:254` §14.1。**这是实际存在的文档交叉引用错误。**
- 16 号 `D2/D6/D7/D8` 标「已定（2026-12-28）」，D4 仍「待评」：`docs/research/16-RULE-DATA-MODEL.md:157-166`；`CURRENT_STATE.md:142-143` 与 `DECISION_LOG.md:13`（PENDING-01）都明确「无批准记录」。A3 的举证成立。
- 「缺少权威落点」是对 0.2 决策状态的判断，不是 0.1 实现缺陷；ADR-0021/0022 仍 Proposed 与 16 号 D 项「已定」的冲突应记录为决策治理问题。

### 2.6 A3 小结

- 核心版本契约断言：**成立**；严重度：应记为「0.2 版本契约缺口/高风险」，而非已发生的 0.1 critical 故障。
- 审计断言：主干成立，`approvalId` 机制需修正；维护主体断言：事实成立，但性质是组织风险，非代码事实。
- 证据缺口：未跑「不升版」静默路径；未验证浏览器/真实存档的迁移影响；未给出实际用户损失（当前也不存在用户数据）。
- 最小实验：见 §2.1 的 4 组兼容矩阵 + 用 `examples/buy-item` 复跑 `save.load`/`save.migrate`/`save.replay`；把跨 `systemVersion`/`languageVersion` 策略写成 D9 决策卡。

---

## 3. D4 复核

### 3.1 D4-1：首次打开示例失败（D4 标 high）——**confirmed（静态 + Host 级）**

**成立的事实**

- Workbench 系统文件默认值：`workbench/public/index.html:25` `value="main.chalk"`。
- 仓库 7 套示例的系统文件均为 `system.chalk`（`Get-ChildItem examples` 与各目录文件清单；`examples/README.md:8-16`）。
- E2E 夹具自建 `main.chalk`：`tests/workbench/e2e.js:45-47` 的 `FIXTURE_FILES`；`:347-359` 用 `main.chalk` 调 `workspace.validate/open`；`git grep` 显示 `tests/workbench` 中无 `examples`、无 `system.chalk` 引用。
- 手册明写默认占位 `main.chalk` 需改成 `system.chalk`，否则报 `E_ARG_MISSING`：`docs/WORKBENCH-MANUAL.md:147,210`。
- 打包启动说明以 `--root examples/buy-item` 为例：`scripts/package-workbench.js:236-237`；这恰好是默认路径与示例文件名不匹配的首次使用场景。
- 本轮 Host 探针确认默认路径确实失败：`main.chalk` → `E_ARG_MISSING`，`system.chalk` → `valid:true`（§1.2）。

**需要限定的部分**

- 「首次打开示例就会失败」的条件是：用户使用默认值且不先读手册。手册已把该情况列为已知错误并给出一步修复；因此它是**首次使用摩擦**，不是未记录的功能故障。
- 「E2E 夹具……恰好掩盖了这一点」：`e2e.js` 用 `main.chalk` 夹具使 E2E 能通过，且 Workbench E2E 不覆盖 `examples/`；这是**覆盖缺口**的推断，不足以证明项目方有意掩盖。
- 浏览器点击级首次打开未实跑；本结论由 Workbench 默认值 + Host 行为推出，尚未有截图/RUN 记录。

**最小补证**

- 启动 `workbench/server.js --root examples/buy-item`（只读即可），在真实浏览器/无头浏览器中直接点「打开工作区」，保存 `E_ARG_MISSING` 截图与请求；再按手册改 `system.chalk` 重试一次。将该场景加入 E2E 或至少做一次入库的浏览器级冒烟。

### 3.2 D4-2：界面内无学习入口/编号不一致（D4 标 medium）——**partially_confirmed**

**成立**

- `workbench/public/index.html` 唯一 `href` 是 `/styles.css`（`:7`）；`workbench/public/app.js` 无 `href/手册/帮助` 字样；UI 内无手册/帮助入口。
- `h2` 顺序为 `1. 工作区`（`:22`）、`4. 命令控制台`（`:44`）、`2. 对象树`（`:66`）、`3. 查询编辑器`（`:103`）、`5. 解释/影响/证明`（`:118`）、`6. 存档面板`（`:138`），与 1→6 顺序不一致，还有若干未编号 h2（对象详情、只读表格浏览、确认写操作）。
- 7 套示例中 `card`、`dnd`、`mud`、`pokemon` 没有目录级 README（`battle`/`buy-item`/`quest` 有）。

**需要收窄/纠偏**

- 「界面中不存在第 7 步编号」：UI 只有 6 个编号面板；手册 §6 叫「七步旅程」（`:140-185`），7 是**操作步骤数**，不是面板编号。两者是否算不一致，需区分「手册编号」与「面板编号」；作为 UI 问题应表述为「手册七步与界面六块编号的对应不直观」，不宜直接说成缺编号。
- 「4/7 示例没有 README」字面成立，但 `examples/README.md` 的 §2–§3 覆盖了全部 7 套（`examples/README.md:18,30-68`）；因此「说明只在仓库文档里」成立，「示例无说明」不成立。
- 「可发现性」本身是 UX 判断，不是纯事实；无帮助链接是事实，是否构成 medium 缺陷需由用户任务验证。

### 3.3 D4-3：赋值型规则无法 prove（D4 标 high）——**confirmed**

- 本轮 CLI 实跑（§1.3）：`add-mul` 查询返回 `1|360, 2|300, 3|120, 4|100`（exit 0）；同模型 `prove EffectiveAtk [1,360]` 返回 `E_EVAL_TYPE: 赋值不得覆盖已绑定变量: atk`（exit 1）。
- Workbench“证明”面板确实调用同一 `analyze.prove`（`workbench/public/app.js:1568`）；仓库没有可替代的贡献分解/来源分解数据（`docs/research/composition-bench/README.md:117,137`；规范 `:254-258` 只定义身份字段与重放口径）。
- D4 的反方论点提到 `Owned(1,1,2)` 可证明（`docs/WORKBENCH-HANDTEST.md:27,51`），本轮未复跑；但“赋值型失败”这一范围与本轮实跑一致，不因普通事实型可证而失效。

### 3.4 D4-4：多来源修饰/覆盖并列（D4 标 high）——**confirmed**

- 12 个基准案例全部依赖表/视图/规则/约束/操作手工编排，无 0.1 原生组合语义：`docs/research/composition-bench/README.md:131-138`。
- 手工约定（factor=100、`/10000`、空集 `NOT HasX` 兜底）见同一文件 `:131-138`；`docs/CHARTER.md:24` 也把公理 D 标为「不达标」。
- 覆盖并列的多解：`docs/research/composition-bench/README.md:51,86-90`（hero1 `[300,500]`，unsupported）；`git grep E_OVERRIDE_TIE -- src` 无命中，说明语言/查询层没有内建并列检测提示。
- 「工具内不会提示这是歧义」：在现有源码中未发现该错误码/检测；但「不会提示」是负向断言，严格说应补一次 UI/查询层实测。

### 3.5 D4-5：任务级体验无浏览器级回归（D4 标 medium）——**confirmed（附引用更正）**

- `docs/WORKBENCH-MANUAL.md:221` 明写 E2E 为 HTTP 级 + 静态 DOM 契约，R5-5 手测用临时 Chrome headless + CDP 脚本且脚本未入库；`:224-227` 列已知限制。
- `docs/WORKBENCH-HANDTEST.md:12,81` 明写驱动脚本 `tests/.tmp-wb-handtest.js` 运行后已删除；手工测试 26 项、截图 8 张为留存证据。
- `git grep -n -i "headless|chrome.exe|puppeteer|playwright" -- scripts tests workbench` 无命中；`tests/.tmp-wb-handtest.js` 与 `tests/workbench/handtest.js` 均不存在。这支持「没有入库的浏览器点击级自动化」。
- 引用行号需更正：`CURRENT_STATE.md` 中 Workbench E2E 37/37 在 `:45`（不是 `:46`），`19/19` 在 `:33`（不是 `:53`）；D4 的实质判断仍成立。
- D4 的「37/37 全绿与首次打开问题可并存」由 F1 的覆盖缺口支持；但 37/37 本身本轮未复跑（会写临时目录），只采信记录。

### 3.6 D4 小结

- 首次打开问题：**成立**；证据类型是静态代码 + Host 级探针，尚缺浏览器点击级记录。
- 赋值型 prove 失败：**成立**；本轮实跑复现。
- 组合语义缺失与测试覆盖限制：**成立**。
- 学习入口/编号一节：核心「无 UI 帮助入口」成立，其余表述需收窄；两处引用/措辞不精确。
- D4 的宏观判断（C、无用户证据）与本轮证据一致；「三处缺口会直接挡住真实任务」仍需 G7 用户任务验证，属推断。

---

## 4. 过度表述与误导风险汇总

| 来源 | 表述 | 风险 | 建议修正 |
|---|---|---|---|
| A3-1 | 「死结」「critical」 | 把已公开的 fail-closed 版本策略读成当前已发生故障 | 改为「0.2 版本契约缺口；旧档无法跨 systemVersion 迁移」 |
| A3-1 | 「不升版旧档照常加载、新规则静默套上」 | 未实跑；「静默」也可能被 replay 的 mismatch 检出 | 补 1 组不升版 load/query/replay 实测后再写 |
| A3-3 | 「approvalId 由调用方自填，无签名或哈希链」 | 对 MCP 审批链失真（HMAC + nonce；approvalId 服务端派生） | 区分 Host 直调与 MCP；说明审计日志无链、审批 token 有 HMAC |
| A3-4 | 「五年后由谁维护」「只命中评估提示词」 | 把组织风险写成代码事实；检索表述不精确 | 标为可持续性/治理风险；补正命中的交接/规则文档 |
| D4-1 | 「首次打开示例就会失败」 | 未说明手册已给出一步修复与已知错误条目 | 写「使用默认 main.chalk 时失败；手册 :147/:210 已有改法」 |
| D4-1 | 「恰好掩盖了这一点」 | 「掩盖」暗示意图，证据只支持未覆盖 | 改为「Workbench E2E 未覆盖 examples/」 |
| D4-2 | 「界面中不存在第 7 步编号」「4/7 示例没有 README」 | 混淆七步旅程与六面板；遗漏根 `examples/README.md` | 分别改为「手册七步与界面六面板编号不一致」「4 套目录无 README，但根索引覆盖全部」 |
| D4-5 | 引用 `CURRENT_STATE.md:46,53` | 行号失准 | 改为 `:45`、`:33`（或引用章节号） |

---

## 5. 未验证项（不得据此宣称）

1. `node scripts/run-all.js --with-verify`（19/19）、`node tests/workbench/e2e.js`（37/37）本轮未复跑；仅采信 `CURRENT_STATE` 与手册记录。
2. Workbench 浏览器级首次打开：未启动服务、未点击、未截图；仅静态 + Host 级。
3. A3 的「不升版静默路径」：未实跑。
4. 审计日志的篡改/伪造测试：未实跑；仅代码阅读。
5. 真实用户任务与市场数据：当前不存在（`OPERATING_WORKFLOW` G7/G8/G9 未开始/尚未验证）；A3 的维护主体与 D4 的体验影响均不能替代真实用户证据。
6. A3 的「未来五年维护」、A3 的「0.2 若改语义」、D4 的「会直接挡住真实任务」：均为政策/推断，不是本轮实测事实。

---

## 6. 建议的最小行动

1. **（A3 主项）** 用 `examples/buy-item` 与 `removal-recalc` 各一份 v1 存档，固化 4 组兼容矩阵（升/不升 `systemVersion` × 升/不升 `schemaVersion`/`languageVersion`），记录 `save.load`/`save.migrate`/`save.replay` 的 stdout 与 exit code；据此出 D9 决策卡，再决定是否冻结 `Instance` 落盘与语言版本升级。
2. **（A3 审计）** 更正 `approvalId` 描述；若要做企业审计，另行记录「审计日志哈希链/签名 + 审批人身份」为 0.2/后续需求，不要算入 0.1 当前缺陷。
3. **（D4 首次打开）** 做一次浏览器级首次打开冒烟：`--root examples/buy-item`，默认 `main.chalk` 点击打开，留存 `E_ARG_MISSING` 证据，再按手册改 `system.chalk` 成功打开；把该路径加入 E2E 或至少入库一份 RUN 记录。
4. **（D4 其他）** 在 UI 加手册/帮助入口；修正「七步/六面板」的说明与根示例索引的可见性；`analyze.prove` 对赋值型规则补测试或补贡献分解；修正 `CURRENT_STATE` 行号引用与 A3-5 的 ADR-0018 §14.1 交叉引用。
5. **（证据基线）** 全量回归与 Workbench E2E 由 V2 在可写环境复跑并保留完整输出，避免「37/37、19/19」只停留在被引用状态。

---

## 7. 关键证据索引

- `src/persist/save.js:9,79,192,222-225`（languageVersion 常量/校验；systemVersion 校验）
- `src/persist/migrate.js:310,324`（仅改 schemaVersion；终点用当前模型校验）
- `src/host/api.js:604,1332-1334,1670-1672`（systemVersion 入口；save.load；save.migrate）
- `docs/spec/CHALK-SPEC-v0.1.md:241,254-258`（存档身份字段；版本契约）
- `docs/spec/CHALK-R4-SUBSET.md:104-124,171,264-275`（迁移 ops/校验；approvalId；审计）
- `docs/VERSIONING.md:15`（languageVersion 非产品版本）
- `docs/HOST-API-V1.md:77,87,121-129`（workspace.open；impact）
- `docs/research/16-RULE-DATA-MODEL.md:26-43,157-166`（Rule 元模型；D1–D8）
- `docs/adr/0018-R4-mcp-controlled-write.md`（无 §14.1）；`docs/adr/0021...:3`、`docs/adr/0022...:3`（Proposed）
- `docs/CHARTER.md:59`（Rulebase）；`PROJECT_REVIEW/ADVERSARIAL_EVALUATION/DECISION_LOG.md:13`（PENDING-01）
- `PROJECT_REVIEW/ADVERSARIAL_EVALUATION/CURRENT_STATE.md:33,45,142-143`（19/19、37/37、未决项）
- `workbench/public/index.html:7,22,25,44,66,103,118,138`（默认值/无帮助链接/标题顺序）
- `tests/workbench/e2e.js:45-47,347-359`；`git grep examples/system.chalk -- tests/workbench` 无命中
- `docs/WORKBENCH-MANUAL.md:147,210,221,224-227`；`docs/WORKBENCH-HANDTEST.md:12,81`
- `scripts/package-workbench.js:236-237`（以 examples/buy-item 启动）
- `examples/README.md:1-18,30-68`（7 套索引；4 套无目录 README）
- `docs/research/composition-bench/README.md:51,86-90,117,131-138`（覆盖并列/手工约定/prove）
- `workbench/public/app.js:1568`（证明面板调用 `analyze.prove`）

---

**最终判定：A3 = partially_confirmed（有条件通过）；D4 = confirmed（通过，附上述限定）。** 两份报告都未构成「0.1 已支持跨版本存档/首次打开体验完好」的反证；也未支持把 0.1 的版本契约缺口或首次打开摩擦改写成「产品价值已证明」。
