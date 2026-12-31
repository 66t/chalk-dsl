# 08 现有解释器架构影响评估 · 报告

> 编号：08（阶段一交付物）｜状态：**报告（已完成，2026-12-31）**
> 上游方案：[08-ARCHITECTURE-IMPACT-PLAN.md](08-ARCHITECTURE-IMPACT-PLAN.md)（§5 十个实验、§7.2 本报告骨架、§9 DoD）
> 数据目录：[docs/0.2/data/exp08/README.md](data/exp08/README.md)（预注册卡、结果卡、臂补丁、原始输出）
> 基线：commit `604f5f6`（05 失败分支归因复核 + W5 raise 修补）；`src/` 20 文件 10399 行（与 [01 §7.1](01-DIRECTION-CORRECTION.md) 一致，零改动）
> 性质：**只回答"改起来要付什么代价、会不会破坏既有保证、哪些不该由语言核心承担"**；不替 06（条件模型）/ 07（边界语义）/ 11（决策清单）选型。所有臂补丁均为**评估用原型，不进入 0.2 主干**；沙箱 `.chalk-tmp/arch08/` 不入库。

---

## 1. 摘要

### 1.1 Q1–Q10 各一句

| 问题 | 08 实测回答（一句） | 判定 | 结论条目 |
|---|---|---|---|
| **Q1** IF/ELSE 实现层级 | parser 层糖（展开为同名互补规则）不改 analyzer/eval 即通过 S2 与全部回归（lexer+parser `+98 −5`）；原生 AST 节点臂停在语义层（0/4 `E_SEM_UNBOUND`），未量出全链路成本 | 糖：`需扩展（局部）`；原生：未完成 | RES-08-01 |
| **Q2** 条件与分层/否定安全 | 糖展开后仍是普通 `RULE`，分层/否定安全/书写顺序重排全部保持（5 用例 17/17）；规则体显式析取仅解析层即 `E_SEM_UNBOUND`，需 analyzer 新目标种类与依赖边 | 糖：`需扩展（局部）`；析取：未完成 | RES-08-02 |
| **Q3** 边界能力形态 | 改名内置（`max2/min2/clamp`，`+21 −0`）与同名按元数（`+22 −2`）过样本且 conformance/r4 全绿；同名上下文区分（`+23 −3`）使 4 条既有聚合负例报错码改变（`E_SEM_AGG_POSITION`→`E_SEM_UNDEFINED`）；标准库规则对零改动但 M4 翻倍 | 内置三形态：`需扩展（局部）`（C1 追加 `表面与内部边界不清`）；C3 零改动基线 | RES-08-03 |
| **Q4** 规则参数化 | 参数化谓词现状写不出（`s5-param` 0/3 `E_SEM_UNBOUND`）；域表规避零引擎改动可通（3/3）但多 1 表 + 每候选 1 行 + 参数 3→1；D2 未实作，纸面指向绑定固定点与规则求值模型（核心假设） | D1：`可直接支持（现状写法）`；D2：未完成（静态证据） | RES-08-04 |
| **Q5** 批量写 for-each | 受限批量写只改 `runtime.js`（`+29 −21`），`add` 逐解 4/4、diff 多行成立、`set` 仍拒；放开多解守卫则 `EC-E_AMBIGUOUS_BINDING-POS` 失败（513/514）——保护从报错退化为静默多写；宿主循环零改动但 4 次往返 | E1：`需扩展（局部）`；E2：保护面缩小；E3：零改动基线 | RES-08-05 |
| **Q6** 聚合位置 | 规则内聚合**只删语境守卫**（`+1 −3`）即从 `E_SEM_AGG_POSITION` 变 `E_INTERNAL`——不是局部放开，是结构性约束；两段式（查询聚合 + 按行命令）零改动可通 | F1：未通过（否证"局部"）；F3：零改动基线 | RES-08-06 |
| **Q7** 随机契约 | "RANDOM 仅单抽"前提被推翻：`WHERE` 顺序绑定内可连续 3 次抽取（`s6` 3/3、`rngDraws` 长度 3、同存档重放通过）；失败命令不消费 RNG 由 `draftRng` clone 结构保证；真缺口是数据驱动的循环洗牌 | 现状：`可直接支持`（单命令多抽）；G2/G3 未做（前提已否） | RES-08-07 |
| **Q8** 隐藏信息/可见性 | 现状无视角语义，`query`/`table.read` 全量返回 4 行（含他人手牌）；泄露面 = `host/api.js` 的 `table.read`/`query.run`/`analyze.prove`/`objects.describe` + `save.save/inspect/verify` + MCP `table.read:132`/`query.run:151`；存档/重放需全量，可见性只能是读时过滤 | H3：仅约定不成立；H1/H2 未实作（H1 纸面：局部·宿主层） | RES-08-08 |
| **Q9** 静态层与模板层（元编程基线） | 模板是**声明级**受限元编程：调用点单一（`loader.js:17`），`expandModules` 431/485 行（89%）；消融致 10/20 套件失败（conformance 69 条等）→ **不可裁剪**；但现有形态**不能**承载条件糖（`$param` 不能作目标/表达式片段 → `E_PARSE_EXPECTED`）；扩展元编程触碰 parser 模板语法 + `template.js:56-486` + `analyzer.js:7-16` | `需扩展（局部，元编程基线）`：保留为 G1 扩展起点，撤销"过度复杂候选" | RES-08-09 |
| **Q10** 版本与兼容 | 严格版本比对下升 `languageVersion`（J1 `+1 −1`）旧档 load/replay 均 `E_SAVE_FORMAT`（`save.js:79/:192`，复用错误码）；语义未变时只重标版本字段 + 重算 checksum 即可在新引擎 load/replay（J3：steps 1、`verified.rng/actionLog=true`）；`migrate.js` 6 类 op 不含信封/语义变换 | J1：`可直接支持`（最小成本基线）；J3：`需扩展（局部）`；J2 未做 | RES-08-10 |

### 1.2 最关键的 5 条结论

- **RES-08-01 / 02（条件糖的层级）**：IF/ELSE 作比较式糖在 parser 层展开，成本集中在词法/语法（关键字 48→50，`+98 −5`），语义层零改动、回归 20/20、`prove` 按糖后规则解释。→ 交给 06 的是"层级成本"，不是"选糖"。
- **RES-08-03（聚合语境是边界）**：同名标量内置一旦要在聚合语境放行，就会改变既有契约测试的报错码；改名或按元数分派可避开，但都改 analyzer+eval 分派；标准库规则对零改动却把 M4 翻倍（40 行/4 规则 vs 26 行/2 规则）。→ 交 07/11 比较。
- **RES-08-09（元编程基线）**：现有模板**不能裁**（多套件夹具依赖），也**不够**（不能参数化片段/表达式）；扩展它的改动面集中在 parser 模板声明、`template.js` 替换模型、`analyzer.js` 来源链三处，正好对应 03 挂账的四条缺口。→ 交 03/04/10/11。
- **RES-08-05 / 06（批量与聚合：保护机制不可顺手放开）**：`E_AMBIGUOUS_BINDING` 一放开，既有契约测试立即抓到"静默多写"反例；聚合的 `ctx.agg` 不是可删的守卫，而是与查询分组语境耦合的求值前提（删了出 `E_INTERNAL`）。→ 交 02/06/11。
- **RES-08-08 / 10（边界归属与版本）**：隐藏信息没有"仅约定"的活路（多个只读出口都能绕过），可见性只能是读时过滤，属宿主层候选；版本兼容的最小成本是"新版本拒旧档"，语义未变档可离线重标，语义变了没有迁移 op。→ 交 11（DEC-07 / 版本承诺）与 10。

---

## 2. 基线与方法

### 2.1 基线快照 H0-1（W0，2026-12-30）

| 项 | 值 | 证据 |
|---|---|---|
| commit | `604f5f6`（`05` 归因复核 + W5 raise 修补） | `git log -1` |
| 根仓库冻结面 | `src/`、`docs/spec/`、`tests/`、`examples/` 相对 `604f5f6` 零改动（本轮只改 `docs/0.2/08-*`、`docs/0.2/data/exp08/**`、`scripts/audit/08-*.js` 与索引） | `git status` |
| 回归 | `node scripts/run-all.js --with-verify` → `FULL-REGRESSION PASS suites=20 passed=20 failed=0`（elapsedMs=139648） | [`out/EXP00-base-reg.txt`](data/exp08/out/EXP00-base-reg.txt) |
| 文档链接 | `node scripts/check-doc-links.js` → `files=166 checked=673 broken=0` | 命令输出 |
| 游戏词扫描 | `node scripts/scan-no-game-terms.js` → `files=25 hits=0` | 命令输出 |
| `src/` 行数 | 20 文件 / 10399 行，逐文件与 01 §7.1 完全一致（lexer 162、parser 1018、ast 60、canonical 49、diagnostics 60、loader 49、modules 138、template 485、analyzer 1556、eval 1038、prove 357、runtime 649、diff 103、rng 47、save 323、migrate 334、replay 348、api 1714、server 1455、cli 454） | `wc -l` |

沙箱 `base` 由工作树 `src/ tests/ examples/ scripts/` 复制（`.chalk-tmp/arch08/base`，不入库）；各臂从 `base` 独立复制后打最小补丁，补丁以 `diff -ruN base arm` 存入 `docs/0.2/data/exp08/EXP-xx/ARM-*.patch`。

### 2.2 样本 S1–S8 在 `base` 的现状（H0-2）

| 样本 | 用例 | base 结果 | 现状行为（与 01 记录核对） |
|---|---|---|---|
| **S1** HP 截断 | `s1` | PASS 2/2 | 现状已可手写（`hit` 后 HP=0、无 `E_INVARIANT`）；与 01 一致 |
| **S2** 条件分支 | `s2-hand` / `s2-if` | hand 4/4；if 0/4 | 手写写法可行；IF/ELSE 表层写法不可解析 → 与 01 一致 |
| **S2 否定探针** | `s2-neg-hand*` | hand 3/3；if 0/3 | 否定探针手写可行；IF 写法不存在 |
| **S3** 批量写 | `s3-tetris` / `s3-set-batch` / `s3-host` | tetris FAIL[10]（`E_AMBIGUOUS_BINDING`）；set-batch 1/2；host 5/5 | 与 01 一致（单命令批量写被多解守卫拒；宿主循环可行） |
| **S4** 聚合 | `s4-query` / `s4-rule` | query 4/4；rule 0/3（`E_SEM_AGG_POSITION`） | 与 01 一致 |
| **S5** 参数化 | `s5-domain` / `s5-param` | domain 3/3；param 0/3（`E_SEM_UNBOUND`） | 与 01 一致（参数化头写不出，域表规避可行） |
| **S6** 多次随机 | `s6` | PASS 3/3（`rngDraws` 长度 3、同存档 replay 通过） | **与 01 记录不同**：01 记"D1/Z1 多次随机不可行"；实测 `WHERE` 顺序绑定内可连续 3 次 `RANDOM`，"仅单抽"不成立（EXP-07） |
| **S7** 隐藏信息 | `s7` | PASS 3/3（`query` 返回全部 4 行含两方手牌） | 样本断言本身（可查询性）通过；语义上**无视角概念**，泄露事实见 EXP-08 |
| **S8** 版本兼容 | `s8` / `s8-rng` | 各 PASS 2/2（0.1 引擎 × 0.1 档） | 基线成立；J1 升版本后各 0/2 |

> 样本脚本与断言在 `docs/0.2/data/exp08/specimens/`（`manifest.json` 21 个用例：`s1`、`s2-hand`、`s2-if`、`s3-tetris`、`s3-host`、`s4-query`、`s4-rule`、`s5-domain`、`s5-param`、`s6`、`s7`、`s8`、`s2-neg-hand`、`s2-neg-if`、`s2-neg-if-reordered`、`s1-cap-c4`、`s1-cap-c2`、`s1-cap-c3`、`s3-set-batch`、`s8-rng`）。

### 2.3 方法与判定

- 手段分级：O0 静态（I1）、O1 行为探针（base 样本）、O2 影子原型（沙箱臂最小补丁）——**O3 重写禁止**。
- 每个臂记录 M1（触及文件/±行，由补丁复算）、M2（新关键字/AST 节点/错误码/API）、M3（K1–K6 + 回归失败套件与条数）、M4（规则数/行数）、M5（耗时，仅记录）、M6（六类判定）。
- **K1–K6**：K1 书写顺序无关 / K2 分层与否定安全 / K3 确定性重放 / K4 幂等与版本 / K5 可证明可解释 / K6 诊断质量。
- **三个核心锚点**：① 绑定固定点与赋值分类 `analyzer.js:291-374`；② 求解器 `eval.js:441-558`、`585-620`；③ 提交流水线 `runtime.js:397-489`。
- 判定六类 + 限定：`可直接支持` / `需扩展（局部）` / `需扩展（核心假设）` / `根本缺陷`（未使用）/ `不应由语言负责` / `过度复杂` / `表面与内部边界不清`。
- 单臂时间盒 0.5 人日，超时即停记"未完成（超时）"；**未完成臂不用于推断"可行"或"不可行"**（只记已触部分与静态证据）。

---

## 3. 实验结果总表（EXP × ARM）

> 逐实验细节见 `data/exp08/EXP-xx/result.md`；数字均可由 `ARM-*.patch` 与 `out/*.json` 复算。

### 3.1 EXP-01 IF/ELSE 实现层级（Q1）

| 臂 | 触及文件（±行） | 结构增量 | K1–K6 / 回归 | 样本结果 | 判定 |
|---|---|---|---|---|---|
| A0 基线 | — | — | base 20/20 | `s2-if` 0/4 | 基线 |
| A1 parser 糖 | `core/lexer.js`（+1 −1）、`core/parser.js`（+97 −4） | 关键字 +2（`IF/ELSE`，48→50）；`negateOp`/`parseRuleGoalBlock`；0 新错误码；**无持久新 AST 节点** | 保持；回归 **20/20**（`EXP-01-A1-reg2.txt`）；`prove` 走糖后规则 | `s2-if` 8/8、`s2-hand` 8/8 | **需扩展（局部）** |
| A2 原生节点 | `core/ast.js`（+1）、`core/lexer.js`（+1 −1）、`core/parser.js`（+42 −1） | 仅到词法/语法 | 未验证 | `s2-if` 0/4（`E_SEM_UNBOUND`） | **未完成（超时）** |

### 3.2 EXP-02 条件与分层/否定安全（Q2）

| 臂 | 触及文件（±行） | 结构增量 | K1–K6 / 回归 | 样本结果 | 判定 |
|---|---|---|---|---|---|
| B0 基线 | — | — | base 20/20 | `s2-if` 0/4；否定 IF 0/3（`s2-neg-if`） | 基线 |
| B1 糖展开为互补同名规则 | 同 A1（`+98 −5`） | 同 A1 | 保持；回归 20/20 | 5 用例 **17/17**（含 `s2-neg-hand/if/if-reordered`） | **需扩展（局部）** |
| B2 规则体显式析取 | `core/parser.js`（+21 −1） | 新目标种类 `OrGoal`（未进 analyzer） | 未验证 | `or-test.chalk` 报 `E_SEM_UNBOUND 不支持的目标`；`s2-neg-if` 系无 IF 糖报 `E_PARSE_EXPECTED` | **未完成（超时）** |

### 3.3 EXP-03 边界能力形态（Q3）

| 臂 | 触及文件（±行） | 结构增量 | 回归 | 样本 | M4 | 判定 |
|---|---|---|---|---|---|---|
| C3 标准库规则对 | 无（0） | 无 | base 20/20 | `s1-cap-c3` 3/3 | `cap-c3.chalk` 40 行 / 4 规则 / 2 操作（vs `cap.chalk` 26 行 / 2 规则） | 零改动基线 |
| C1 同名上下文区分 | `sema/analyzer.js`（+14 −2）、`interp/eval.js`（+9 −1） | 无新错误码；**既有聚合负例报错码改变** | conformance **510/514**（4 失败：`M-AGG-N3/N6/N7`、`EC-E_SEM_AGG_POSITION-POS` 实际 `E_SEM_UNDEFINED`）；r4 225/225 | `s1`、`s1-cap-c4`、`s4-query` 9/9 | 22 有效行 | **需扩展（局部）+ 表面与内部边界不清** |
| C2 改名内置 | `sema/analyzer.js`（+12）、`interp/eval.js`（+9） | 新函数名 3 个（非关键字） | conformance 514/514；r4 225/225；**全量 20/20（2026-12-31 补跑，`EXP-03-C2-reg-full.txt`）** | `s1-cap-c2` 3/3、`s1-cap-c3` 3/3、`s1-cap-c4` 0/3（预期） | 22 有效行 | **需扩展（局部）**（全量已补跑） |
| C4 同名按元数区分 | `sema/analyzer.js`（+13 −1）、`interp/eval.js`（+9 −1） | 无新错误码 | conformance 514/514；r4 225/225；**全量 20/20（经 12 组合原型，`S5-reg.txt`）** | `s1-cap-c4` 3/3、`s1-cap-c3` 3/3、`s1-cap-c2` 0/3（预期） | 22 有效行 | **需扩展（局部）**（全量已补跑） |

### 3.4 EXP-04 规则参数化（Q4）

| 臂 | 触及文件（±行） | 结构增量 | 回归 | 样本 | 判定 |
|---|---|---|---|---|---|
| D0 基线 | — | — | base 20/20 | `s5-domain` 3/3；`s5-param` 0/3（`E_SEM_UNBOUND`） | 基线 |
| D1 域表规避 | 无（样本加 `Probe` 表） | 无 | base 20/20 | `s5-domain` 3/3；`Probe` 1 张 + 每候选 1 行 + 命令参数 3→1 | **可直接支持（现状写法）** |
| D2 输入参数化规则 | 未完成（沙箱 `src` 零差异） | — | 未验证 | 样本存在未运行 | **未完成（超时）** |
| D3 轻量 TYPE 对象 | 未做 | — | — | — | 未完成（纸面） |

### 3.5 EXP-05 批量写 for-each（Q5）

| 臂 | 触及文件（±行） | 结构增量 | 回归 | 样本 | 判定 |
|---|---|---|---|---|---|
| E0 基线 | — | — | base 20/20 | `s3-tetris` FAIL[10]（`E_AMBIGUOUS_BINDING`）；`s3-set-batch` 1/2 | 基线 |
| E1 受限批量写（仅 add/del 逐解） | `runtime/runtime.js`（+29 −21） | 无新错误码 | conformance 514/514；r4 225/225（部分） | `s3-tetris` 4/4（diff `Cell` +4）；`s3-set-batch` 仍拒 1/2（符合"set 仍唯一"） | **需扩展（局部）** |
| E2 每解执行（放开多解守卫） | `runtime/runtime.js`（+29 −21） | 既有 `E_AMBIGUOUS_BINDING` 失效 | conformance **513/514**（`EC-E_AMBIGUOUS_BINDING-POS` 期望报错实际 null）；r4 225/225 | `s3-tetris` 4/4；`s3-set-batch` 4/4（静默两行写） | **保护面缩小（K3/K4 风险）** |
| E3 宿主循环 | 无（0） | 无 | base 20/20 | `s3-host` 5/5（4 次命令 / 4 事务写 4 行） | 零改动基线（成本 = 4 次往返） |

### 3.6 EXP-06 聚合位置（Q6）

| 臂 | 触及文件（±行） | 结构增量 | 回归 | 样本 | 判定 |
|---|---|---|---|---|---|
| F0 基线 | — | — | base 20/20 | `s4-rule` 0/3（validate 即 `E_SEM_AGG_POSITION`） | 基线 |
| F1 规则体内聚合（仅删语境守卫） | `sema/analyzer.js`（+1 −3） | 无 | 未验证 | `s4-rule` 0/3：validate 变 **`E_INTERNAL`** | **未通过**（否证"局部放开"） |
| F2 规则头聚合 | 未做 | — | — | — | 未完成（超时） |
| F3 两段式 | 无（0） | 无 | base 20/20 | `s4-query` 4/4（1 次 query 得 `[(1,4),(2,2)]` + 按行 `mark`） | 零改动基线（查询→宿主→命令两段） |

### 3.7 EXP-07 随机契约（Q7）

| 臂 | 触及文件 | 样本 | 判定 |
|---|---|---|---|
| G1 现状（=G0，WHERE 内 3 次 `RANDOM`） | 无 | `s6` 3/3：`draw3` committed、`rngDraws` 长度 3、同存档 replay 通过 | **可直接支持**（前提被推翻） |
| G2 放开 EFFECTS/操作内抽取 | 未做 | — | 不必要（G1 已满足单命令多抽）；循环洗牌属另一缺口 |
| G3 宿主/标准库 shuffle | 未做（纸面） | — | 未完成（前提已否） |

### 3.8 EXP-08 隐藏信息/可见性（Q8）

| 臂 | 触及文件 | 样本 | 判定 |
|---|---|---|---|
| H3 不处理（现状） | 无 | `s7` 3/3：`query` 返回全部 4 行（含两方手牌），`table.read` 亦 4 行 | **仅约定不成立**（泄露事实） |
| H1 宿主过滤（视角参数） | 未做 | — | 未完成（超时）；纸面 `需扩展（局部，宿主层）` |
| H2 语言可见性谓词 | 未做 | — | 未做（纸面触 AST/analyzer/prove/canonical，核心假设候选） |

### 3.9 EXP-09 静态层与模板层（Q9，元编程基线）

| 臂 | 触及文件（±行） | 结构增量 | 回归 | 结果 | 判定 |
|---|---|---|---|---|---|
| I1 静态分解 | 只读脚本 `scripts/audit/08-i1.js` | — | 不变 | analyzer 1556 行 / 44 顶层函数（`inferExpr` 131、`analyzeGoals` 95、`analyzeSystem` 514）；template 485 行 / 5 函数（`expandModules` 431 = 89%）；全 `src/` 仅 `loader.js:17` 调 `expandModules`；`tests/` 8 文件命中（`tests/r3/run.js` 93 处）；`examples/` 0 使用；`exp05` 30 文件 TEMPLATE 2 / APPLY 9 / IMPORT 15 | 证据（触碰区段） |
| I2 模板消融 | `core/loader.js`（+5 −0） | 新错误码 `E_TEMPLATE_DISABLED`（评估用） | **10/20 失败**：conformance 69、R3 30/49、MCP 22/33、Workbench 21/37、host-v1 48/109、r3-spec-examples 13/14、verify-r2…r5 级联 | — | **不可裁剪** |
| I3 模板承载条件糖 | 无（临时样本 `TEMPLATE Branch($rule, $cmp, $out)`） | — | — | `$cmp` 作规则目标 → `E_PARSE_EXPECTED: 期望规则目标`（parse/load 期） | **失败**（模板体按普通声明解析，`$param` 不能作目标/表达式片段） |

### 3.10 EXP-10 版本与兼容（Q10）

| 臂 | 触及文件（±行） | 结构增量 | 回归 | 样本 | 判定 |
|---|---|---|---|---|---|
| J0 基线（0.1 引擎 × 0.1 档） | — | — | base 20/20 | `s8`、`s8-rng` 各 2/2（load/replay 通过） | 基线 |
| J1 新版本拒旧档（`LANGUAGE_VERSION='0.9-r2'`） | `persist/save.js`（+1 −1） | 无新错误码（复用 `E_SAVE_FORMAT`） | 未跑 | `s8`、`s8-rng` 各 0/2：load/replay 均 `E_SAVE_FORMAT` | **可直接支持 / 最小成本基线** |
| J2 双版本并存 | 未做 | — | — | — | 未完成（纸面） |
| J3 新版本 + 版本字段重标 | 无（离线重标 `languageVersion` + `checksumOf` 重算） | 无 | — | 迁移后 load ok（revision 1）、replay ok（steps 1，`verified.rng=true`、`actionLog=true`） | **需扩展（局部）**：语义未变时仅改信封+校验和 |

---

## 4. `src/` 逐模块最终判定（与 01 §7.1 对账）

判定取值沿用方案 §3.6；01 §7.1 的"需扩展（小/结构）"统一归入 `需扩展（局部）` 或按证据细分。

| # | 模块（行数） | 01 §7.1 初步 | 08 最终判定 | 证据（实验/臂/数据） | 翻案？ |
|---|---|---|---|---|---|
| 1 | `core/lexer.js`（162） | 需扩展（小） | **需扩展（局部）** | A1/B1 `+1 −1`（关键字 48→50：`IF/ELSE`）；A2 同；C 组与其余实验未触 | 一致 |
| 2 | `core/parser.js`（1018） | 需扩展（结构） | **需扩展（局部）** | A1 `+97 −4`（`IF/ELSE` 糖展开）；A2 `+42 −1`；B2 `+21 −1`（`OrGoal` 解析）；I3 显示模板体解析限制在 `parseTemplateDecl`/`parseApplyDecl` | 一致（量化为局部） |
| 3 | `core/ast.js`（60） | 需扩展 | **需扩展（局部）** | A2 `+1`（最小节点字段）；未贯通到 canonical/analyzer/eval，未取得"核心假设"或"边界不清"证据 | 一致 |
| 4 | `core/canonical.js`（49） | 可直接支持 | **可直接支持** | A1 糖后无新 AST 节点、零改动；A2 未推进到此层（原生节点的序列化/指纹风险未测，记待验证） | 一致 |
| 5 | `core/diagnostics.js`（60） | 可直接支持 | **可直接支持** | 各臂复用既有错误码（`E_SEM_UNBOUND`、`E_PARSE_EXPECTED`、`E_INTERNAL`、`E_SAVE_FORMAT`）；仅 I2 评估用新增 `E_TEMPLATE_DISABLED` | 一致 |
| 6 | `core/loader.js`（49） | 可直接支持 | **可直接支持** | 零改动；I2 消融在 `loader.js:17` 拦 `expandModules`（`+5 −0`），反证调用点单一 | 一致 |
| 7 | `sema/modules.js`（138） | 可直接支持 | **可直接支持** | 全部实验零触及；模块复用（元编程）无新成本证据，留待 03/04 | 一致 |
| 8 | `sema/template.js`（485） | 过度复杂?（待 08 复核） | **需扩展（局部，元编程基线）** | I2 消融致 **10/20 套件失败** → 不可裁剪；I3 承载条件糖失败（`E_PARSE_EXPECTED`）；I1：5 函数/485 行，`expandModules` 431 行（89%），调用面仅 `loader.js:17`；扩展元编程必改 `template.js:56-486` + parser 模板声明 + `analyzer.js:7-16` | **改判**（撤销"过度复杂候选"；保留为 G1 扩展起点） |
| 9 | `sema/analyzer.js`（1556） | 需扩展（核心假设受影响） | **需扩展（核心假设）**（仅 C1 形态追加 `表面与内部边界不清`） | F1 `+1 −3` 删聚合语境守卫 → `E_INTERNAL`（结构性约束）；C1 `+14 −2` 改聚合语境分派 → 4 条契约测试失败（报错码变化）；C2/C4 改分派（+12 / +13 −1）；D2 纸面受阻于 `analyzeGoals` 绑定固定点（`E_SEM_UNBOUND`）；B2 析取需新目标种类与依赖边；A1/B1 糖路线零改动 | 一致（补"核心假设"实作/静态证据，但未量出改动行数） |
| 10 | `interp/eval.js`（1038） | 需扩展 | **需扩展（核心假设）** | 聚合语境与求值分组耦合（F1 的 `E_INTERNAL` 指向 `evalAggregateCall`/查询语境）；C 组 `+9` 行/臂（聚合分派）；D2 纸面需改规则求值（`derived[name]` 关系成员检查 → 实参求解）+ `runRuleFixpoint`；E1/E2 未改 eval（改点仅 runtime） | 一致（细分出核心假设） |
| 11 | `interp/prove.js`（357） | 需扩展 | **可直接支持（糖路线）**；原生节点/新聚合语义时仍需扩展 | A1 糖后 `prove` 按糖后规则解释、零改动；全部臂未改 `prove.js`；A2/D2/F2 未实作，证明树能力未验证 | 修正（条件化） |
| 12 | `runtime/runtime.js`（649） | 需扩展 | **需扩展（局部）** | E1/E2 仅改 `runtime.js`（`+29 −21`）；E1 样本/回归通过；E2 致 `E_AMBIGUOUS_BINDING` 保护失效；G1 现状 `WHERE` 多 `RANDOM` 已支持，`draftRng` clone（`:406`）保证失败不消费 RNG | 一致（量化为局部，提交流水线内不引新阶段） |
| 13 | `runtime/diff.js`（103） | 可直接支持 | **可直接支持** | 零改动；E1 下 diff 表达 `Cell` +4 多行变化（按表 diff） | 一致 |
| 14 | `runtime/rng.js`（47） | 不应由语言负责（超出单抽） | **可直接支持**（单抽内核已够） | G1：`s6` 3/3、`rngDraws` 长度 3、同存档 replay 通过；"仅单抽"前提被推翻；真缺口是数据驱动循环洗牌（条件/批量/递归表达） | **翻案**（前提不成立） |
| 15 | `persist/save.js`（323） | 可直接支持 | **可直接支持**（附版本耦合注记） | J1 `+1 −1` 仅版本常量；拒绝点 `save.js:79/:192`，复用 `E_SAVE_FORMAT`；J3 语义未变档可重标（信封+校验和） | 一致；注记交 11（版本承诺与格式耦合） |
| 16 | `persist/migrate.js`（334） | 可直接支持 | **可直接支持**（语义级迁移需扩展） | 零改动；6 类 op 只作用于表数据，不含信封/语义变换（J3 证据） | 一致（补边界） |
| 17 | `persist/replay.js`（348） | 可直接支持 | **可直接支持** | 零改动；J3 重标后 replay ok（steps 1、`verified.rng/actionLog=true`）；G1 同存档 replay 通过；E1 多行 diff 不破坏重放 | 一致 |
| 18 | `host/api.js`（1714） | 可直接支持 | **可直接支持**（语言层零改动）；视角过滤为 `需扩展（局部，宿主层）` 候选（未实作） | 全部实验零触及；H3 泄露面：21 方法中 `table.read`、`query.run`、`analyze.prove`、`objects.describe` + `save.save/inspect/verify` | 一致（追加归属证据） |
| 19 | `mcp/server.js`（1455） | 可直接支持 | **可直接支持**（若宿主过滤需 2 个透传适配点） | 零改动；泄露点 `server.js:132`（`table.read`）、`:151`（`query.run`） | 一致 |
| 20 | `cli.js`（454） | 可直接支持 | **可直接支持** | 零改动；全部经 Host API | 一致 |

**对账小结**：20 个文件 **无"根本缺陷"**；14 个维持 01 初步判定（其中 6 个补量化/边界），3 个修正（`template.js` 改判为元编程基线、`rng.js` 翻案为可直接支持、`prove.js` 修正为糖路线可直接支持），3 个追加注记（`save.js`/`migrate.js` 版本与迁移边界、`host/api.js`/`mcp/server.js` 可见性适配面）。翻案均凭新实验证据（I2/I3 与 G1）。

---

## 5. 对 Q1–Q10 的直接回答

> 格式：**可行路线 → 代价 → 风险 → 流向**。不写"建议采用 X 语法"。

### Q1 IF/ELSE 的实现层级（EXP-01，RES-08-01）

- **可行路线**：parser 层糖——在 `parseRuleDecl` 内把 `IF/ELSE IF/ELSE` 展开为同名互补 `RuleDecl`（比较式取反），生成物走既有分析/求值/证明。
- **代价**：`lexer.js +1 −1`、`parser.js +97 −4`（关键字 48→50）；`analyzer.js`/`eval.js`/`prove.js`/`canonical.js` 零改动；回归 20/20。
- **风险**：① 新关键字进入语法面 → 须随新规范版本发布（DEC-01/04）；② `prove` 展示糖后规则名（非源面 IF）；③ 原生 AST 节点路线未完成（A2 仅 ast+parser 就停在 `E_SEM_UNBOUND`），其全链路成本**无数据**，不得据此断言"更贵"。
- **流向**：06（层级成本输入）、11（语法版本决策）。

### Q2 条件与分层/否定安全（EXP-02，RES-08-02）

- **可行路线**：糖展开为普通同名 `RULE` → 依赖图沿用现有 `RULE` 依赖，分层（`analyzer.js:425`）与否定安全（`:273/:336`）不需改；否定探针与声明顺序重排 3 组输出与基线一致。
- **代价**：同 A1（`+98 −5`），5 用例 17/17。
- **风险**：① 规则体显式析取（B2）仅解析层即 `E_SEM_UNBOUND 不支持的目标`，需 analyzer 新目标种类、依赖边与否定安全规则（未完成，成本无数据）；② 析取若落入 `analyzeGoals`，会触碰核心锚点 1（见 §6）。
- **流向**：06（析取形态的成本警示）、03（不写清单/越界参照）。

### Q3 边界能力的形态（EXP-03，RES-08-03）

- **可行路线与代价**（四形态并列，08 不选型）：
  - C2 改名内置 `max2/min2/clamp`：`+21 −0`（analyzer +12、eval +9），conformance 514/514、r4 225/225、**全量 20/20**（2026-12-31 补跑），M4 22 有效行；
  - C4 同名按元数：`+22 −2`，同回归、**全量 20/20**（经 12 组合原型），M4 22 有效行；
  - C1 同名上下文区分：`+23 −3`，conformance **510/514**（报错码改变），M4 22 有效行；
  - C3 标准库规则对：零改动，`s1-cap-c3` 3/3，M4 40 行/4 规则/2 操作（≈2 倍）。
- **风险**：C1 使既有聚合负例校验失效/改变 → `表面与内部边界不清`；C3 的规则对写法增加用户规则数（C2/C4 全量回归已在收尾时补齐，均 20/20）。
- **流向**：07（形态比选）、11（内置命名/关键字决策）。

### Q4 规则参数化（EXP-04，RES-08-04）

- **可行路线**：现状可用域表规避（D1，`Probe` 表，零引擎改动，`s5-domain` 3/3）或两段式参数？样本 `s5-param` 现状 0/3（`E_SEM_UNBOUND`）。
- **代价**：D1 每问题多 1 张辅助表 + 每候选 1 行 + 命令参数 3→1；D2 若做"输入参数只读"，须改 `analyzeGoals` 绑定检查 + 规则求值模型 + `prove`，纸面判 `需扩展（核心假设）`，**未实作**；D3 未做。
- **风险**：参数化头会直接触碰核心锚点 1；D2 的改动量、`E_SEM_SUBQUERY` 缓解程度均无实测数据。
- **流向**：06/11（E-4a 轻量 TYPE 取舍）、10（排期需为未完成臂留时间盒或另立项）。

### Q5 批量写 for-each（EXP-05，RES-08-05）

- **可行路线**：E1 受限批量写——只允许 `add/del` 对解集逐解执行，`set` 仍要求唯一解；改点仅在 `runtime.js`（`+29 −21`）。
- **代价与证据**：`s3-tetris` 4/4（diff `Cell` +4）；conformance 514/514、r4 225/225（部分回归）；E2 同一补丁放开全部效果 → `EC-E_AMBIGUOUS_BINDING-POS` 失败（513/514），`s3-set-batch` 静默写两行。
- **风险**：① 放开守卫即失去"多解误用"保护（K3/K4 风险，E2 反例）；② 幂等指纹/整批回滚/重放未逐项构造样本验证；③ E3 宿主循环零改动但 4 次往返/4 事务。
- **流向**：02（动作语义）、11（批量写形态与保护条款）。

### Q6 聚合位置（EXP-06，RES-08-06）

- **可行路线**：现状只能两段式（F3：`query` 聚合 4/4 + 按行命令），零改动；规则内聚合（F1）仅删语境守卫（`+1 −3`）→ validate `E_INTERNAL`。
- **代价**：F1 证明"局部放开"不成立——聚合求值依赖查询分组语境（`ctx.agg`），规则不动点求值没有分组上下文；F2 规则头聚合未做。
- **风险**：若强行做规则内/规则头聚合，须引入分组派生语义、新分层规则与 `prove` 证明节点，触及核心锚点 2；`E_INTERNAL` 属内部错误暴露，非可交付诊断。
- **流向**：06（聚合与条件/递归交互）、04（是否降为标准库构件）、11。

### Q7 随机契约（EXP-07，RES-08-07）

- **可行路线**：现状已支持单命令 `WHERE` 顺序绑定内多次 `RANDOM`（G1，`s6` 3/3，`rngDraws` 长度 3，同存档 replay 通过）；失败命令不消费 RNG 由 `draftRng = this.rng.clone()`（`runtime.js:406`）与提交时写回（`:451-464`）保证。
- **代价**：零改动。
- **风险**：真正缺口是"按数据驱动循环洗牌"（52 张逐张 Fisher-Yates 需循环/递归 + 有限次抽取），属条件/批量/递归表达问题（与 Q1/Q5 同源），不是 RNG 契约；G2/G3 因前提被推翻未做，宿主 shuffle 的 API 方法面/往返次数无数据。
- **流向**：02（随机语义边界）、06（循环表达）、03（P-02-11 挂账）。

### Q8 隐藏信息/可见性（EXP-08，RES-08-08）

- **可行路线**：现状（H3）无视角语义；**只读接口全部可读到他人手牌**：`host/api.js` 21 方法中 `table.read`、`query.run`、`analyze.prove`、`objects.describe` + `save.save/inspect/verify` 全量快照；MCP `server.js:132/:151` 透传。存档/重放需全量（`save.js` 存全表、`replay.js` 影子表重算）→ 可见性只能是**读时过滤**。
- **代价**：H1（宿主层视角参数/过滤）纸面为 `需扩展（局部，宿主层）`，需适配 `host/api.js` + CLI + MCP + Workbench 四个面，未实作；H2（语言可见性）须新增 AST/语义并触 canonical/eval/prove，且存档仍全量，纸面为核心假设候选。
- **风险**："仅约定调用方过滤"已被证伪（多条绕过路径）；过滤若只做在查询文本层会漏掉快照与证明出口。
- **流向**：02（可见性语义边界）、11（E-4b、DEC-07 细化）。

### Q9 静态层与模板层（EXP-09，RES-08-09）

- **可行路线/结论**：模板子系统是**声明级**受限元编程基线——调用点单一（`loader.js:17`）、纯 AST 变换、`expandModules` 占 89%；**不能裁剪**（I2 10/20 套件失败：conformance 69、R3 30/49、MCP 22/33、Workbench 21/37、host-v1 48/109、r3-spec-examples 13/14、verify-r2…r5 级联）；**也不能承载条件糖**（I3：`$param` 只能作声明名/标识符位，作规则目标即 `E_PARSE_EXPECTED`）。
- **扩展代价（静态）**：扩展元编程（规则模板/类型模板/宏/编译期展开/模块复用）最可能触碰三处——① parser `parseTemplateDecl`/`parseApplyDecl` 与关键字；② `template.js:56-486` 替换模型（深度 16 / 体 200 / 生成 2000、`expandedFrom` 来源链）；③ `analyzer.js:7-16` `expansionRelated` 诊断来源链与 `analyzeSystem` 对展开后再分析；与 03 挂账四条缺口（片段参数、字段块/类型模板、编译期条件迭代、宏）逐条对应。
- **风险**：模板"进分析器内部语义"的程度低（展开后是普通声明），所以"给模板加表达式/片段参数"不是只改 `template.js`，而是同时改 parser 语法与 analyzer 再分析；`tests/r3/run.js` 93 处依赖使模板行为变更会大面积牵动 R3 测试。
- **流向**：03/04（元编程边界与分层）、10（G1 扩展排期）、11（E-4c 改判依据）。

### Q10 版本与兼容（EXP-10，RES-08-10）

- **可行路线**：J1 新版本拒旧档（`save.js` `+1 −1`，`LANGUAGE_VERSION='0.9-r2'`）→ 旧档 load/replay 均 `E_SAVE_FORMAT`，复用错误码，最小成本；J3 语义未变时离线重标 `languageVersion` + 重算 `checksumOf` → 新引擎 load ok（revision 1）、replay ok（steps 1、`verified.rng/actionLog=true`）。
- **代价**：`migrate.js` 6 类 op（renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue）只作用于表数据，**不含信封/语义变换**；语义变化后没有现成迁移路径。
- **风险**：J2 双版本并存未做（需按 `languageVersion` 分派 parser/analyzer/eval，维护面最大，纸面核心假设/边界不清）；反向格（0.1 引擎 × 0.2 档）未实跑；存档格式与语言版本严格耦合（`save.js:79/:192`）使"格式版本"和"语义版本"无法分开演进。
- **流向**：11（版本兼容承诺等级）、10（迁移工具排期）、`docs/spec/VERSIONING.md` 新规范版本。

---

## 6. 核心锚点评估（方案 §3.4）

| 锚点 | 是否被任一臂**实际修改** | 邻近触及与证据 | 代价结论 |
|---|---|---|---|
| ① 绑定固定点与赋值分类 `analyzer.js:291-374` | **否**（无臂改动该段；A1/B1 糖路线绕开它） | D2：`s5-param` 在 `analyzeGoals` 报 `E_SEM_UNBOUND`（头变量 `tx/ty` 无正原子绑定），未实作；B2：`OrGoal` 仅解析层即因 `analyzeGoals` 不识别而 `E_SEM_UNBOUND`；F1：规则内聚合删守卫后 `E_INTERNAL`，说明绑定/分组语义是结构性前提；I1：`analyzeGoals` 95 行、`inferExpr` 131 行 | **改动量无实测数据**；凡"输入参数/显式析取/规则内聚合"落地均大概率触及本锚点 → 记 `需扩展（核心假设）` 候选，交 06/11 立项评估 |
| ② 求解器 `eval.js:441-558`、`575-620` | **否**（`solveGoals`/`runRuleFixpoint` 无臂改动） | C1/C2/C4 改 `eval.js` 聚合分派（各 +9 行）；F1 的 `E_INTERNAL` 指向规则求值与查询聚合语境耦合；E1/E2 未改 `eval.js`（只改 runtime） | 聚合分派改动是局部的（+9 行）；规则不动点/求解器本体改动量**未测出** |
| ③ 提交流水线 `runtime.js:397-489` | **是：EXP-05 E1/E2**（`+29 −21`） | E1：`add/del` 逐解 + `set` 仍唯一 → 样本 4/4、conformance 514/514、r4 225/225；E2：放开多解守卫 → conformance 513/514（`EC-E_AMBIGUOUS_BINDING-POS` 失败）；G1：`draftRng` clone（`:406`）保证失败不消费 RNG | **代价已量出**：局部改动可承载受限批量写（不引新阶段）；放开守卫会使既有保护契约失效（反例见 §8） |

---

## 7. 旧资产翻案项（E-4a…d）

| 编号 | 01 §7.4 原文要点 | 08 复核结论 | 证据 | 流向 |
|---|---|---|---|---|
| **E-4a** | `TYPE` 只有类型名、无结构值（LIM-03）；若 0.2 做"函数式规则"，`TYPE` 会重新相关 | **维持 LIM-03（未翻案）**；08 无证据显示轻量 TYPE 是必需路径：D1 域表规避零引擎改动可通（3/3），D3 未做；D2 未完成，仅纸面指向绑定固定点 + 求值模型改动 | EXP-04（D1/D2/D3）、`out/EXP04-10-base.json` | 11 决策（若 06/11 选"函数式规则"再评估） |
| **E-4b** | 隐藏信息放宿主 vs 放语言 → DEC-07 细化项 | **证据偏向读时过滤（宿主层候选）**：现状无视角语义，多条只读出口（api 4 + save 3 + MCP 2 透传）均可读到隐藏行，"仅约定"不成立；存档/重放需全量，语言层可见性不能落盘裁剪；H1 未实作，H2 未做 | EXP-08（H3、`s7`） | 02 / 11（DEC-07）；实现成本待 H1 补做 |
| **E-4c** | `template.js` 保留/裁剪 → 影响 04 分层设计 | **不裁剪；改判为"需扩展（局部，元编程基线）"**：I2 消融 10/20 套件失败（不是"仅测试依赖"）；I3 说明现有形态不能承载条件糖；扩展触碰 parser 模板声明 + `template.js:56-486` + `analyzer.js:7-16`，对应 03 四条缺口 | EXP-09（I1/I2/I3） | 03 / 04 / 10 / 11 |
| **E-4d** | `comparison` 是否永久作废（现结论：是） | **维持作废（未翻案）**：08 未使用其 harness；05 已按非真人对照路线完成；无新证据 | 本报告未引用 `comparison/` 资产；05 报告 | 11 确认即可 |

---

## 8. 风险、未决与反例

### 8.1 失败/超时/未做清单（原样记录）

| 实验 | 臂 | 状态 | 停点 | 已有证据 |
|---|---|---|---|---|
| EXP-01 | A2 原生 AST 节点 | 未完成（超时） | 仅到 `ast.js`/`lexer.js`/`parser.js`，`s2-if` 0/4 `E_SEM_UNBOUND` | `ARM-a2.patch`（+44 −2）、`out/EXP-01-A2.json` |
| EXP-02 | B2 规则体析取 | 未完成（超时） | 仅 parser（`OrGoal`），analyzer 不识别 | `ARM-b2.patch`（+21 −1）、`out/EXP-02-B2.json` |
| EXP-04 | D2 输入参数化规则 | 未完成（超时） | 未动手（沙箱 `src` 零差异） | 静态证据（`analyzer.js:294-380`、`eval.js:85/575-620`） |
| EXP-04 | D3 轻量 TYPE 对象 | 未做（纸面） | 依赖 11 对 E-4a 的取舍 | — |
| EXP-06 | F2 规则头聚合 | 未完成（超时） | 未做 | — |
| EXP-07 | G2 放开 EFFECTS/操作内抽取 | 未做（前提被 G1 否证） | — | `out/EXP04-10-base.json` |
| EXP-07 | G3 宿主/标准库 shuffle | 未做（纸面） | 前提被 G1 否证 | — |
| EXP-08 | H1 宿主过滤 | 未完成（超时） | 未动手（需同时改 api/CLI/MCP/Workbench 四面） | 静态清点（`host/api.js`、`server.js:132/:151`） |
| EXP-08 | H2 语言可见性 | 未做（依赖 02 语义） | — | — |
| EXP-10 | J2 双版本并存 | 未做（纸面） | — | — |

**未跑全量 20 项回归的臂**：E1、E2（仅 conformance + r4），J1（未跑回归，仅样本），A2、B2、F1（停在样本）。这些臂的"回归"结论仅覆盖已跑套件，不能外推到全部 20 项。C2（2026-12-31 补跑 20/20，`out/EXP-03-C2-reg-full.txt`）与 C4（经 12 组合原型 20/20，`data/stage5/S5-reg.txt`）已关闭。

### 8.2 反例与风险

1. **E2 反例（静默多写）**：同一 `runtime.js` 补丁在 E1 限定 `add/del` 时保护成立；E2 放开后 `EC-E_AMBIGUOUS_BINDING-POS` 期望报错实际 `null`（conformance 513/514），`s3-set-batch` 从 `E_AMBIGUOUS_BINDING` 变为静默写两行。→ 批量写必须保留 `set` 唯一解守卫或另设显式语法。
2. **C1 契约破坏**：同名 `MAX/MIN` 按上下文放行使 `M-AGG-N3/N6/N7` 与 `EC-E_SEM_AGG_POSITION-POS` 失败（`E_SEM_AGG_POSITION`→`E_SEM_UNDEFINED`）。→ 同名方案若上，须同时修订既有错误契约（表面/内部边界不清）。
3. **F1 内部错误**：删聚合语境守卫后报 `E_INTERNAL`（非受控诊断）。→ 聚合不是"放开守卫"而是"补分组语义"，成本按核心假设计。
4. **H3 泄露路径**：`table.read`/`query.run`/`analyze.prove`/`objects.describe` 与 `save.save/inspect/verify` 均可绕过任何"查询层约定"；MCP 两处直接透传。→ 可见性过滤必须在宿主读出口统一做，且需覆盖快照/证明接口。
5. **I2 依赖面**：模板"7 套示例 0 使用"被误读为"可裁剪"；消融实测 10/20 套件失败（`tests/r3/run.js` 93 处为主）。→ 使用面统计（examples）不能替代依赖面统计（tests 夹具）。
6. **J3 的适用范围**：只证明"语义未变档"可离线重标（`checksumOf` 重算后 load/replay 通过）；一旦 0.2 语义改变存档内表数据含义，`migrate.js` 6 类 op 不足以迁移，需新迁移能力。
7. **A1 初版回归日志噪声**：`EXP-01-A1-reg.txt` 记 6/20 失败（R5 自验内层重跑），在 A1 沙箱重跑得 20/20（`EXP-01-A1-reg2.txt`）；判为沙箱中间态，以 reg2 为准，旧日志保留不删。
8. **未覆盖路径**：原生 AST 节点全链路（A2）、规则内/规则头聚合（F1 只有单点放宽/F2 未做）、参数化规则（D2）、语言可见性（H2）、双版本并存（J2）、语义级迁移、反向兼容格、幂等/回滚逐项样本。

### 8.3 `待输入` 项

| 来源 | 需要什么 | 影响的 08 结论 |
|---|---|---|
| 06 条件模型 | 条件/析取/循环的最终形态 | A2/B2/D2/F2 的成本对照需按 06 形态复核（08 只按 01 意图样本测） |
| 07 边界语义 | 计算/截断/不变量三分与 MAX/MIN/CLAMP 形态 | EXP-03 四形态成本表供选型；C2/C4 全量回归已补（20/20，2026-12-31） |
| 02 共通结构 | 隐藏信息/可见性语义边界 | EXP-08 H2 是否立项；H1 适配面已静态清点 |
| 11 决策清单 | 版本兼容承诺（J1/J2/J3）、E-4a…d | 决定哪些未完成臂需补做 |
| 05 五游戏 | 已完成（W5 raise 修补已提交 `604f5f6`） | 无待输入 |

---

## 9. 自检与复跑命令

### 9.1 结论条目 → 证据

| 结论 | 结果卡 | 原始输出 | 补丁 |
|---|---|---|---|
| RES-08-01 | [EXP-01/result.md](data/exp08/EXP-01/result.md) | `out/EXP-01-A1.json`、`out/EXP-01-A2.json`、`out/EXP-01-A1-reg2.txt`、`out/EXP-01-A1-reg.txt` | `EXP-01/ARM-a1.patch`、`ARM-a2.patch` |
| RES-08-02 | [EXP-02/result.md](data/exp08/EXP-02/result.md) | `out/EXP-02-B0.json`、`B0-neg.json`、`B1.json`、`B2.json` | `EXP-02/ARM-b1.patch`、`ARM-b2.patch` |
| RES-08-03 | [EXP-03/result.md](data/exp08/EXP-03/result.md) | `out/EXP-03-base.json`、`C1/C2/C3/C4.json`、`C1/C2/C4-reg.txt`、`C2-reg-full.txt` | `EXP-03/ARM-c1/c2/c4.patch` |
| RES-08-04 | [EXP-04/result.md](data/exp08/EXP-04/result.md) | `out/EXP00-base.json`、`out/EXP04-10-base.json` | 无（D1 零改动） |
| RES-08-05 | [EXP-05/result.md](data/exp08/EXP-05/result.md) | `out/EXP-05-base-set.json`、`E1/E2/E3.json`、`E1/E2-reg.txt`、`EXP00-base.json` | `EXP-05/ARM-e1.patch`、`ARM-e2.patch` |
| RES-08-06 | [EXP-06/result.md](data/exp08/EXP-06/result.md) | `out/EXP-06-F1.json`、`out/EXP04-10-base.json` | `EXP-06/ARM-f1.patch` |
| RES-08-07 | [EXP-07/result.md](data/exp08/EXP-07/result.md) | `out/EXP04-10-base.json`（`s6`） | 无 |
| RES-08-08 | [EXP-08/result.md](data/exp08/EXP-08/result.md) | `out/EXP04-10-base.json`（`s7`） | 无 |
| RES-08-09 | [EXP-09/result.md](data/exp08/EXP-09/result.md) | `out/EXP-09-I1.json`、`out/EXP-09-I2-reg.txt`、`out/EXP-09-I3.json` | `EXP-09/ARM-i2.patch` |
| RES-08-10 | [EXP-10/result.md](data/exp08/EXP-10/result.md) | `out/EXP-10-base.json`、`out/EXP-10-J1.json`、`out/EXP-10-J3.json` | `EXP-10/ARM-j1.patch` |

### 9.2 复跑命令（在仓库根执行）

```bash
# 基线（当前工作树）
node scripts/audit/08-exp.js --root . --case s1 --case s2-hand --case s2-if --case s3-tetris --case s3-host --case s4-query --case s4-rule --case s5-domain --case s5-param --case s6 --case s7 --case s8 --out docs/0.2/data/exp08/out/EXP00-base.json
node scripts/audit/08-exp.js --root . --case s4-rule --case s4-query --case s5-domain --case s5-param --case s6 --case s7 --case s8 --out docs/0.2/data/exp08/out/EXP04-10-base.json
node scripts/audit/08-exp.js --root . --case s8 --case s8-rng --out docs/0.2/data/exp08/out/EXP-10-base.json

# 臂样本（沙箱，不入库；以 A1 与 E1 为例，其余替换 root/exp-dir/case/out）
node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-01/A1 --exp-dir .chalk-tmp/arch08/EXP-01/A1/docs/0.2/data/exp08 --case s2-if --case s2-hand --out docs/0.2/data/exp08/out/EXP-01-A1.json
node scripts/audit/08-exp.js --root .chalk-tmp/arch08/EXP-05/E1 --exp-dir .chalk-tmp/arch08/EXP-05/E1/docs/0.2/data/exp08 --case s3-tetris --case s3-set-batch --out docs/0.2/data/exp08/out/EXP-05-E1.json

# 臂回归
(cd .chalk-tmp/arch08/EXP-01/A1 && node scripts/run-all.js --with-verify)   # 20/20
(cd .chalk-tmp/arch08/EXP-09/I2 && node scripts/run-all.js --with-verify)   # 10/20 失败（消融）
(cd .chalk-tmp/arch08/EXP-03/C1 && node tests/conformance/run.js && node tests/r4/run.js)

# 静态分解（只读）
node scripts/audit/08-i1.js --out docs/0.2/data/exp08/out/EXP-09-I1.json

# 仓库校验
CODEBUDDY_SAFE_DELETE_ENABLED=0 node scripts/run-all.js --with-verify
node scripts/check-doc-links.js
node scripts/scan-no-game-terms.js
```

### 9.3 DoD 自检

- [x] 10 个实验均有 `prereg.md` 与 `result.md`（EXP-01…10）；判据变更记录均为空（无改判据）
- [x] 每个实验 ≥2 臂（含基线）；每个臂有触及文件/±行、K1–K6 或"未验证"、回归摘要（或"未跑"注明）、补丁或"零改动"说明、复跑命令
- [x] 失败/超时臂原样记录（§8.1），未用未完成结果推断可行
- [x] 每个实验给出对应问题直接回答（§5），未替 06/07/11 定案
- [x] `src/` 20 文件最终判定齐全，与 01 §7.1 逐项对账（§4），翻案 2 处（`template.js`、`rng.js`）+ 修正 1 处（`prove.js`）均有新证据
- [x] 三个核心锚点被触及情况单列成表（§6）
- [x] E-4a…d 均有复核结论或明确 `待 11 决策`（§7）
- [x] 样本 S1–S8 在 `base` 的现状已记录（§2.2），S6 与 01 差异已说明
- [x] 根仓库仅新增/修改 `docs/0.2/08-*.md`、`docs/0.2/data/exp08/**`、`scripts/audit/08-*.js` 与索引；`src/`、`docs/spec/`、`tests/`、`examples/` 相对 `604f5f6` 无改动
- [x] 结论带状态标注；臂补丁标"评估用、不进入主干"
- [x] `run-all --with-verify` 20/20；`check-doc-links` 0 断链；`scan-no-game-terms` 0 命中（收口时复跑，数字见 §2.1）
- [x] 08 报告、`data/exp08/README.md`、`docs/README.md`、`CHALK-0.2-GOALS.md` §8 已同步

### 9.4 状态标注

- **已验证**：EXP-00 基线、EXP-01 A1、EXP-02 B1、EXP-03 C3/C1/C2/C4（C2/C4 已补全量 20/20，2026-12-31）、EXP-05 E1/E2/E3、EXP-06 F1/F3、EXP-07 G1、EXP-08 H3、EXP-09 I1/I2/I3、EXP-10 J1/J3。
- **原型（评估用、不进入主干）**：上述所有臂补丁（`ARM-*.patch`）。
- **待研究**：A2/B2/D2/D3/F2/G2/G3/H1/H2/J2、语义级迁移、反向兼容格、原生节点 `canonical`/`prove` 影响、E1/E2 全量回归。
- **待 11 决策**：E-4a…d、版本兼容承诺等级（J1/J2/J3）、批量写保护条款、可见性归属（DEC-07）。

---

## 变更记录

| 日期 | 变更 | 说明 |
|---|---|---|
| 2026-12-31 | 初版 | 汇总 EXP-01…10 全部结果与 08 报告；基线 `604f5f6`；20 模块判定对账 01 §7.1；三个核心锚点；E-4a…d 复核；DoD 自检 |
| 2026-12-31 | R4 回填（EXP-09 兑现） | 模板子系统按 EXP-09「需扩展（局部，元编程基线）」落地**结构化字段块实参**（0.3 edition，ADR-0026 / S-08）：实测 **4 文件 +130/−15 行**（`lang.js +10/−2`、`ast.js +2`、`parser.js +51`、`template.js +67/−13`）；触碰 parser 模板声明 + `template.js` 替换模型，**未触 `analyzer.js` 来源链**（复用既有 `stampProvenance`/`related`），核心锚点（eval 求解器 / runtime 流水线）保持 0 改动；0 新关键字/错误码/API；三臂成本对照见 [09 §12](09-EXPRESSION-COST.md) 与 [data/r4/rm45-cost.md](data/r4/rm45-cost.md) |
