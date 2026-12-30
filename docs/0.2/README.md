# CHALK 0.2 交付收口总览（2026-12-31）

> 状态：**0.2 交付收口（已交付，待负责人确认 11 号决策清单）**
> 口径：本目录 01–13 为 0.2 的**研究与方案交付物**，不是发布规范；0.1 冻结面（`src/`、`docs/spec/`、`tests/`、`examples/`）**零改动**；阶段五原型仅在沙箱 `.chalk-tmp/stage5/proto` 运行，补丁以评估资产留档（`data/stage5/ARM-s5.patch`，不进入主干）。
> 方向权威：[../CHALK-0.2-GOALS.md](../CHALK-0.2-GOALS.md)（rev.2，元编程主轴）· 路线图：[10-ROADMAP.md](10-ROADMAP.md) · 决策：[11-DECISIONS.md](11-DECISIONS.md)

## 1. 交付清单（01–13）

| # | 文档 | 状态 | 关键结论 / 证据 |
|---|---|---|---|
| 01 | [01-DIRECTION-CORRECTION.md](01-DIRECTION-CORRECTION.md)（方案：[01-AUDIT-PLAN.md](01-AUDIT-PLAN.md)） | 已完成 | 方向校正与能力审计；§9.2 已按 rev.2 纠偏 |
| 02 | [02-COMMON-STRUCTURE.md](02-COMMON-STRUCTURE.md) | 已完成 | 13 槽位、33 机制归位、24 条候选原语、元编程十项对照 |
| 03 | [03-CORE-PRIMITIVES.md](03-CORE-PRIMITIVES.md)（方案：[03-CORE-PRIMITIVES-PLAN.md](03-CORE-PRIMITIVES-PLAN.md)） | 已完成（U1–U6） | M-01…M-12 保留基线；27 候选：保留核心 20 / 移出标准库 2 / 留宿主 2 / 不做 2 / 待定 1；四类结构缺口 4/4；不做的 16 条 + 越界反例 11/11 被拒；探针 M-SET 25/5/0、U3-SET 11/0、U4-SET 13/0 |
| 04 | [04-LAYERING.md](04-LAYERING.md)（方案：[04-LAYERING-PLAN.md](04-LAYERING-PLAN.md)） | 已完成（U1–U6） | 层模型 L1/L2/L3/M/H；DEC-05 判「部分成立需修正」；27+M-01…M-12+NB-01…16 全落层；依赖规则 D-04-01…08；L2 以 `.chalk` 模块交付、0 新关键字；PR-04 7/7 |
| 05 | [05-FIVE-GAMES.md](05-FIVE-GAMES.md)（方案：[05-FIVE-GAMES-PLAN.md](05-FIVE-GAMES-PLAN.md)） | 已完成 | 五游戏 × 两实现 + 新游戏接入，11 探针 0 mismatch；缺口矩阵与两实现对照 |
| 06 | [06-IF-ELSE-MODEL.md](06-IF-ELSE-MODEL.md) | 已完成 | 四方案 A/B/C/D；**推荐 B 结构化条件糖**（`IF / ELSE IF / ELSE` 目标块，脱糖为同名互补规则，L1 核心语法糖）；条件一期只比较型；无隐式默认；EXP-01/A1 原型 +98 −5、20/20 |
| 07 | [07-HP-BOUNDARY-SEMANTICS.md](07-HP-BOUNDARY-SEMANTICS.md) | 已完成 | 计算/截断/不变量三分；四形态比选**推荐 C4**（`MAX(a,b)`/`MIN(a,b)` 2 参标量 + `CLAMP(x,lo,hi)` 3 参，规则体 1 参 `MAX` 仍 `E_SEM_AGG_POSITION`）；规范变更草案 S-07.1…5 与测试 T-07-01…12 |
| 08 | [08-ARCHITECTURE-IMPACT.md](08-ARCHITECTURE-IMPACT.md)（方案：[08-ARCHITECTURE-IMPACT-PLAN.md](08-ARCHITECTURE-IMPACT-PLAN.md)） | 已完成（EXP-01…10） | 20 模块无根本缺陷；改判 `template.js`（声明级受限元编程基线，**不可裁剪**，需局部扩展）、`rng.js`（可直接支持）、`prove.js`（糖路线可直接支持）；三个核心锚点；E-4a…d 复核；`data/exp08/` 全套资产 |
| 09 | [09-EXPRESSION-COST.md](09-EXPRESSION-COST.md) | 已完成 | 三组双实现：05 A/B（五游戏 469→450 有效行，−4.1%）、06 条件糖（36→30 有效行 / 3→1 规则，−16.7%）、07 边界（38→32→29；封顶 36→22，−38.9%）；不单以行数论优劣 |
| 10 | [10-ROADMAP.md](10-ROADMAP.md) | 已完成 | R0–R6、RM-01…65、Gate R0–R3、风险 Top 8、明确不做 NB-01…16 |
| 11 | [11-DECISIONS.md](11-DECISIONS.md) | 已完成（待确认） | DEC-01…23：选项/建议/影响/状态；一页纸总表；建议先回 DEC-01/02/03/04/16 |
| 12 | [12-STAGE5-PROTOTYPE.md](12-STAGE5-PROTOTYPE.md) | 已完成 | 组合原型 A1 条件糖 + C4 边界函数：`data/stage5/ARM-s5.patch` **+120 −7**；09 样本 19/19、组合样本 3/3、全量回归 20/20；5 负例中 3 项原型偏差如实记录 |
| 13 | [13-SPEC-0.2-DRAFT.md](13-SPEC-0.2-DRAFT.md) | 已完成（评审稿） | draft-0.2：S-06 条件糖、S-07 边界函数、S-VER 版本兼容占位 `LV_0_2`、迁移骨架、测试验收、未纳入项、6 条评审问题 |

## 2. 阶段五组合原型证据（`data/stage5/`）

| 项 | 结果 | 文件 |
|---|---|---|
| 合并补丁 | lexer +1 −1、parser +97 −4、analyzer +13 −1、eval +9 −1 → **+120 −7** | [ARM-s5.patch](data/stage5/ARM-s5.patch) |
| 09 样本（05 表 / 三重条件 / HP 手工 / HP 条件 / HP 边界） | **19/19 PASS** | [S5-exp09.json](data/stage5/S5-exp09.json) |
| 组合样本（同规则体 `IF/ELSE` + `MIN`） | **3/3 PASS** | [S5-combo.json](data/stage5/S5-combo.json) |
| 全量回归（`run-all --with-verify`） | **20/20 PASS**（elapsedMs=131611；补齐 C4 未跑全量缺口） | [S5-reg.txt](data/stage5/S5-reg.txt) |
| 负例诊断（5 项） | `bad-type`、`bad-clamp-type` 符合草案（`E_TYPE_MISMATCH` 带 line/col）；3 项偏差见下 | [S5-diag.json](data/stage5/S5-diag.json) |

**原型偏差（如实挂账，见 12 §4 / 13 §4.4–4.5）**：
1. `bad-if` 报 `E_PARSE_EXPECTED` 但 `line/col=null`（错误位置传了无 span 的条件节点）。
2. 2 参 `CLAMP` 报 `E_SEM_UNDEFINED` 未知函数（原型只放行 3 参）。
3. 3 参 `MAX` 报 `E_SEM_AGG_POSITION`（非 `E_SEM_ARITY`）——错误码矩阵交 13 评审。

**未做**：C2 形态全量回归未跑（仅 A1、C4 与组合原型跑过全量）；条件效果（E-A/E-B/E-C）、目标型条件、`E_SEM_BRANCH_BINDING` 均挂 11 决策。

## 3. 收口校验（2026-12-31）

| 校验 | 结果 |
|---|---|
| 冻结面零改动 `git diff --stat 604f5f6 -- src docs/spec tests examples` | 空（另查 `docs/ACCEPTANCE.md`、`docs/ERROR-CODES.md`、`docs/HOST-API-V1.md`、`docs/VERSIONING.md` 亦空） |
| `node scripts/run-all.js --with-verify` | 20/20 |
| `node scripts/check-doc-links.js` | 0 断链（174 文件 / 786 链接） |
| `node scripts/scan-no-game-terms.js` | 25 文件 / 0 命中 |
| 主干源码 | 未改；阶段五补丁仅留档于 `data/stage5/` |

## 4. 待负责人确认（11-DECISIONS）

- 先回 **DEC-01**（0.2 是否以新规范版本承载）、**DEC-02**（条件糖定位，建议 B 方案）、**DEC-03**（边界函数形态，建议 C4）、**DEC-04**（0.1 基线保留 + 0.2 新规范对照）、**DEC-16**（四条缺口扩展边界）。
- 其余 DEC-05…23 见 [11-DECISIONS.md](11-DECISIONS.md) 一页纸总表；确认后进入 10 路线图 **R1（决策与规范草案冻结）**，把 13 号 draft-0.2 转为正式规范草案并落测试骨架。

## 5. 提交链

`5418649`（08 报告与实验资产）→ `12d62dd`（06 条件模型）→ `9b0d943`（07 边界语义）→ `2b90b2d`（09 表达成本 + exp09）→ `3f74efd`（10 路线图）→ `a99a8ca`（11 决策清单）→ `39a5e00`（12 原型 + 13 规范草案 + stage5 数据）→ 收口提交（本文件与 0.2 收口同步）。
