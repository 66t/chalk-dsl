# 项目事实基线（2026-12-28）

> 审计方式：只读检查仓库；实际运行回归、探针、组合基准与检查脚本；未修改 `src/`、`workbench/`、`src/mcp/`、`examples/`、`tests/` 或冻结规范。
> 本文件为 G0 收口前的初始基线快照；G0 收口后的版本与门禁状态见 [G0_REPORT.md](G0_REPORT.md)，WP1 补全后的状态见 §7。

## 1. 仓库口径

| 项 | 事实 |
|---|---|
| 分支 | `master`，跟踪 `origin/master` |
| HEAD | 审计时 `c8b636f`；G0 收口 `07d27d9`；WP1 补全 `1af3a40` |
| 产品版本 | CHALK **0.1 开发基线**（不是正式发布）；0.2 为下一版本，尚在研究 |
| 工作区状态 | 审计时：已跟踪文件无改动，0.2 草稿与评估目录未跟踪；G0 收口后随 `07d27d9` 入库；WP1 补全后 12 例随 `1af3a40` 入库 |
| 环境 | Windows；Node.js **v22.14.0** |
| 正式规范 | `docs/spec/CHALK-SPEC-v0.1.md`（164 条款、E-01…E-14、LIM-01…LIM-12） |
| 0.2 计划 | `docs/CHALK-0.2-PLAN.md`（WP1–WP7；先证据后语法） |
| 方向文件 | `docs/CHARTER.md`（五公理、三层划分、Rule 五元组、术语表） |
| 当前门禁状态 | G0 通过（见 [G0_REPORT.md](G0_REPORT.md)）；G1 未通过；G2/G3/G4 未开始；G5 冻结 |

## 2. 本轮实际复跑结果

### 2.1 0.1 全量回归

命令：

```powershell
node scripts/run-all.js --with-verify
```

结果：

```text
FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=121716
```

关键分项（原始输出）：

- R1 核心：56/56
- 跨类型示例：12/12
- 黄金集：10 用例 / 106 步，双跑字节一致
- 一致性：514/514（含 spec-v0.1 22/22、错误码 212）
- R3 语言层：49/49
- R4 内核：215/215
- MCP：33/33
- Workbench E2E：37/37
- 三端一致性：18/18
- R2 查询原型 E2E：20/20
- 性能基准：7 个工作负载、4 个 fallback 检查、4 个规模档
- 静态扫描：`SCAN PASS files=25 hits=0`；自测 16/16
- 三案例演示：48 步 / 291 断言
- verify-r1..r5：52、27、49、73、64，全部 0 失败

**能够支持的结论（E3）**：0.1 冻结面的自动化回归在本机当前环境下全部通过；已经定义的工程行为没有在本次运行中出现断言失败。

**不能支持的结论**：规则组合能力已经成立；真实用户愿意使用；相对传统工具更高效；治理/复用/市场价值已经验证。

### 2.2 静态扫描

```text
SCAN PASS files=25 hits=0
```

支持“扫描覆盖的文件中没有游戏专用术语命中”；不证明产品设计不存在游戏化倾向。

### 2.3 文档链接

```text
DOC-LINKS files=100 checked=216 broken=1
  BROKEN docs/research/composition-bench/README.md -> ../CHALK-0.2-PLAN.md (resolved: docs/research/CHALK-0.2-PLAN.md)
DOC-LINKS FAIL
```

- 实际断链：`docs/research/composition-bench/README.md` 应指向 `docs/CHALK-0.2-PLAN.md`，而不是 `../CHALK-0.2-PLAN.md`。
- 与此相反，`README.md` 与 `docs/CHALK-0.1-STAGE-SUMMARY.md` 写“0 断链 / 209 条”，`ACCEPTANCE.md` 也写“209 条 / 0 断链”。这是**文档与当前检查结果不一致**，不是测试环境噪声。
- 本项不是 0.1 冻结语义失败；它是文档事实基线不一致，归入 G0 收口问题。**G0 收口后已修复并复跑为 216/0**（见 [G0_REPORT.md](G0_REPORT.md) / EVD-0012）；此段保留修复前事实。

### 2.4 三个组合反例（0.2 WP1 草稿）

命令：

```powershell
node docs/research/composition-bench/run.js
```

固定 `seed=20261228`。实际输出要点：

| 案例 | 实测输出（摘录） | 判定 |
|---|---|---|
| 覆盖并列 | hero1 得到 `[300, 500]` 两个有效值；`ambiguousHeroes:["1"]` | 0.1 没有并列消解语义；运行时静默多解 |
| 叠加层数 | hero1 得到 140；无上限/刷新阻断 | 可用“每层一行 + SUM”模拟，但没有层数上限、刷新与超层阻断 |
| 移除重算 | before 100 → attachBuff 150 → detachBuff 100；attach/detach 均 ok | 重算成立；没有规则实例与来源分解，无法逐条解释贡献 |

**注意**：该 runner 只打印结果，不把“hero1 多解”判为失败；命令退出码为 0。它目前不是自动化门禁，只是演示脚本。详见 ADV-0007。

### 2.5 组合探针

```text
effective attack: [[1,138],[2,80],[3,500],[4,250]]
can attack before: [[1],[2],[3],[4]]
stun committed: true revision: 1
can attack after: [[2],[3],[4]]
```

支持：加法/百分比/覆盖/眩晕禁止的一部分可以用 0.1 建模，但需要手工约定（例如百分比约定与 `/10000`）。不支持：完整规则组合的确定语义。

### 2.6 page-model 探针

```text
RESULT: PASS (checks=19, failed=0)
```

支持：在 7 个示例上，现有目录对象可被只读投影为 Rule 记录，页指纹对注释/空行/规则换序不变、对比较运算变化敏感。

不支持：该探针证明的是**投影形状**，不是规则组合语义、不是跨页冲突消解、不是因为 ADR-0022 已 Accepted。

### 2.7 补充复核：`analyze.prove` 对赋值型规则失败

2026-12-28 复核 A2 报告中“`analyze.prove` 可对 `EffectiveAtk(1,150)` 给出证明树”的判断时，实际调用返回：

```text
ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk
```

对组合探针 `EffectiveAtk(1,138)` 同样失败。详见 EVD-0011 与 ADV-0013。

**影响**：0.1 对由规则体赋值产生的派生值（属性、伤害、有效攻击力）可能无法生成证明；这是 WP4 的前置问题。不能把 A2 的该点当作已证事实，也不能把 `prove` 当成已可用的有效值解释。

## 3. 0.2 当前真实进度

| WP | 应有产物 | 当前 | 证据 |
|---|---|---|---|
| WP1 组合基准 | 10 类、12–15 例、逐例代价标注 | 初始快照为 3/10；2026-12-28 后续已补 10/10 类、12 例（见 §7） | `docs/research/composition-bench/`；EVD-0013 |
| WP2 外部对照 | `docs/research/14-EXTERNAL-COMPARISON.md` | 文件不存在 | 目录只有 16，没有 14 |
| WP3 语义决策 | 修饰/组合语义 ADR | 未开始 | 无 Accepted 决策 |
| WP4 可解释性 | `docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md` + 可选原型 | 文件不存在 | 没有 15 |
| WP5 口径复核 | 对外材料核对表 | 未见专用产物 | `docs/CHALK-0.2-PLAN.md` WP5 |
| WP6 基线维护 | 回归、链接、扫描 | 19/19 与扫描通过；链接 1 断；0.2 产物未入库 | 本轮输出 |
| WP7 规则数据模型 | `docs/research/16-RULE-DATA-MODEL.md` + 逐例打标 | 有 DRAFT；12 例逐例打标未完成（初始仅覆盖 3 例） | 16 号文件；WP7 打标未做 |

## 4. 关键依赖与未决项

1. **ADR-0021、ADR-0022 当前为 Proposed（待项目方确认）**（`docs/adr/0021-rule-artifact-vs-execution-ir.md`、`docs/adr/0022-page-rulebase-structure.md`）。16 号草案引用它们作为来源，但尚未获得 Accepted 决策。
2. 16 号草案的决策点：D1 `tie_break` 默认值、D3 `Composition` 字段还是独立声明的表面形式、D4 `Instance` 是否落 `SAVE TABLE`、D5 `Result.provenance` 是否 0.2 落地。D2/D6/D7/D8 已写“已定”，但当前仓库没有对应的批准记录可供核对。
3. 0.2 计划 WP3 明确要求“先 WP7 草案成形”；WP1 已补 10/10，但 WP7 的 12 例逐例打标、WP2 外部对照仍未完成，因此不足以做语言级决策。
4. 当前没有真实目标用户证据、没有 M 级市场证据、没有真实第三方 MCP 客户端联调记录。
5. 当前没有 CI 配置；历史材料显示只在 Windows 10 实测。该点属持续复现风险，不应在 0.2 语义未稳前抢占主线。

## 5. 本轮结论

- **工程基线层**：0.1 的 19 项回归与静态扫描可复跑通过；这是本项目目前最可靠的部分。
- **0.2 研究层**：有真实起步（WP1 10/10 类、12 例、L1 草稿），但 WP7 逐例打标、WP2/WP4 与语义决策仍未完成。
- **产品证据层**：规则组合尚未成为语言能力；真实用户与市场价值均未验证。
- **当前总判断（初步，待独立裁决）**：符合 `对抗.txt` 的分类 **C（理论路线可能成立，产品价值未证实）**，不满足 A/B；由于没有真实用户证据，不能声称已验证。最终裁决需 V4 基于证据作出，不由本文件代替。

## 6. 证据编号

本轮原始记录见 [EVIDENCE_REGISTER.md](EVIDENCE_REGISTER.md)：

- EVD-0001：全量回归
- EVD-0002：组合基准三例
- EVD-0003：组合探针
- EVD-0004：文档链接
- EVD-0005：静态扫描
- EVD-0006：page-model 探针
- EVD-0007：仓库与 0.2 产物状态
- EVD-0008：WP2/WP4 产物缺失、ADR 仍 Proposed
- EVD-0009：MCP 真实客户端未完成
- EVD-0010：未发现 CI 配置、迁移规格为空
- EVD-0011：`analyze.prove` 赋值型规则失败
- EVD-0012：G0 收口后的 19/19、216/0 与入库状态
- EVD-0013：WP1 10/10 类、12 例与 runner 断言
- EVD-0014：WP1 补全后 0.1 全量回归仍 19/19
- EVD-0015：ROUND_0002 22 角色面板（SIM）
- EVD-0016：V2 对 A3 存档版本 / D4 首次打开的独立复核
- EVD-0017：V3 对 A3 / D4 的证据审查

## 7. 后续更新：WP1 补全（2026-12-28）

- WP1 从 3/10 类补齐到 **10/10 计划类别**，共 **12 例**；`add-mul` 为跨类别附加例（所以 runner 报 `categories=11`）。
- `node docs/research/composition-bench/run.js` → `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`（EVD-0013）。
- runner 已从“只打印”升级为“逐例断言固定预期”，失败退出码 1；`ADV-0007` 的“无断言”部分已实现。
- WP1 补全后再次运行 0.1 全量回归：`FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=117754`（EVD-0014）。
- 判定：1 例 unsupported（覆盖并列），1 例 partial（移除重算），其余为 pattern；**没有发现 0.1 原生规则组合语义**。
- G1 **仍未通过**：WP7 的 12 例逐例元模型打标、WP2 外部对照、ADR/决策闭环仍未完成。
- 本基准**未并入 `run-all`**；0.1 冻结回归仍为 19 项。是否并入由项目负责人决定。
- 详见 [composition-bench/README.md](../../docs/research/composition-bench/README.md)。

## 8. 后续更新：ROUND_0002 全角色面板（2026-12-28）

- 22/22 角色返回结构化意见；14 个 C、8 个 D、0 个 A/B/E（EVD-0015）。
- 全阵营共同点：0.1 工程基线可信；规则组合仍是模式；`analyze.prove` 对赋值型规则失败；没有真实用户/市场证据与同题对照。
- D 集中在传统开发者、独立开发者、技术负责人与多数使用者立场，主要含义是“此刻采用/迁移不划算”，不是“应停止项目”。
- V4 角色的独立裁决为 C；V4 跨角色正式裁决仍为 **C / medium**（2026-12-28）。
- V2/V3 复核：A3 的 `systemVersion`/`languageVersion` 行为成立，但属 fail-closed 设计与 0.2 版本契约缺口，不是 0.1 实现缺陷；D4 的默认 `main.chalk`/7 示例 `system.chalk`/默认打开失败成立，但浏览器级点击未验证，且手册已有一步修复。
- 详见 [PANEL_RESULTS.md](rounds/ROUND_0002/PANEL_RESULTS.md)、[PANEL_SYNTHESIS.md](rounds/ROUND_0002/PANEL_SYNTHESIS.md)、[V4_FORMAL.md](rounds/ROUND_0002/V4_FORMAL.md)、[verification/](rounds/ROUND_0002/verification/)、[roles/](rounds/ROUND_0002/roles/)。
