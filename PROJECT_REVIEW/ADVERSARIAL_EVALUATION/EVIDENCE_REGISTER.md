# 证据登记表

> 本表中的等级按 [EVIDENCE_POLICY.md](EVIDENCE_POLICY.md) 的 CHALK 口径标注。
> 2026-12-28 建立；后续只追加，不覆盖旧证据。

| 编号 | 类型 | 来源 | 主张 | 结果 | 限制 | 关联任务/问题 |
|---|---|---|---|---|---|---|
| EVD-0001 | E3 | 自动回归（本机） | 0.1 冻结面 19 项回归全部通过 | `suites=19 passed=19 failed=0`；121716ms | 只证明测试覆盖行为；本机环境；不证明组合、用户、市场 | T-01、T-02、T-03；ADV-0010 |
| EVD-0002 | E3 | 组合基准草稿（3 例） | 0.1 在覆盖并列、叠加上限、来源分解上的缺口可复现 | hero1 多解 `[300,500]`；叠层 140；attach/detach 可重算但无来源 | 当时 runner 无断言、只覆盖 3/10 类；后续扩展与断言见 EVD-0013 | T-01；ADV-0001/0002/0003/0006/0007 |
| EVD-0003 | E3 | 组合探针 | 用表+视图+规则可以部分建模加法/百分比/覆盖/禁止 | 输出 `[[1,138],[2,80],[3,500],[4,250]]`；眩晕后 `[[2],[3],[4]]` | 手工约定 `/10000`、兜底规则；不能证明组合语义 | T-01、T-03；ADV-0001/0002/0003 |
| EVD-0004 | E3 | `check-doc-links.js` | 当前文档链接存在 1 处断链 | 216 条中 broken=1，位置在 composition-bench README | 只检查本地相对链接；不检查内容真假 | ADV-0009 |
| EVD-0005 | E3 | `scan-no-game-terms.js` | 被扫描文件没有游戏专用术语命中 | `files=25 hits=0` | 静态扫描覆盖范围有限；不证明产品设计 | 未建卡（基线证据） |
| EVD-0006 | E3 | page-model 探针 | 7 个示例可被只读投影为 Rule 记录；页指纹稳定 | 19 项检查通过 | 投影形状，不是组合语义；不证明跨页冲突消解 | T-03；ADV-0012 |
| EVD-0007 | E2 | Git/目录检查 | 0.2 草稿与审计目录未纳入版本控制；HEAD c8b636f | `git status` 显示 0.2 文档与 PROJECT_REVIEW 为未跟踪 | 仅是本机工作区事实；推送/协作影响需另行判断 | ADV-0008 |
| EVD-0008 | E2 | 项目文档与目录 | WP2/WP4 产物不存在；ADR-0021/0022 仍为 Proposed | 目录只有 16 号草案；无 14/15 报告；两 ADR 标题下写 Proposed | 只能证明当前仓库状态 | ADV-0006/0008/0012 |
| EVD-0009 | E2 | 规范/验收记录 | MCP 真实第三方客户端联调未完成 | LIM-09；A18 部分通过；无真实客户端日志 | 这是项目自己如实登记的限制；不是本轮新发现 | ADV-0011 |
| EVD-0010 | E2 | 配置文件检查 | 当前仓库未发现 `.github/workflows` 等 CI 配置；默认迁移规格为空 | 未找到 CI 配置；`migrations/chalk-migrations.json` 的 `migrations` 为空数组 | 可证明未发现配置；不代表未来不会补；本项未建独立问题卡 | 未建卡（工程风险） |
| EVD-0011 | E3 | `analyze.prove` 探针（本机） | 对含“头变量在体部赋值”的规则，`analyze.prove` 返回 E_EVAL_TYPE，而查询求值可得到该元组 | removal-recalc attach 后 `EffectiveAtk(1,150)`：`ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk`；组合探针 `EffectiveAtk(1,138)` 同 | 只确认这两个模型；未修代码；未检查现有测试是否覆盖；对整体可解释性影响待评估 | T-01/T-03；ADV-0003、ADV-0013 |
| EVD-0012 | E3+E2 | G0 收口复跑与本机版本状态 | G0 收口后，文档链接 0 断链、全量回归 19/19，0.2 草稿/评估目录/输入提示词已入库 | `DOC-LINKS files=100 checked=216 broken=0`；`FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=113338`；commit `07d27d9` | 只本机；未推送；0.2 语义/用户/市场价值不受此影响 | G0；ADV-0008/0009 |
| EVD-0013 | E3 | WP1 组合基准 runner | WP1 覆盖 10/10 计划类别、12 例，逐例断言实际观察符合固定预期 | `COMPOSITION-BENCH PASS cases=12 passed=12 failed=0 categories=11 seed=20261228`；含 1 个 unsupported（override-tie）与 1 个 partial（removal） | runner 断言“当前观察”，unsupported/partial 被编码为预期，不代表能力成立；未并入 run-all；WP7 逐例打标未做 | T-01/T-03；ADV-0006/0007 |
| EVD-0014 | E3 | 自动回归（WP1 补全后） | WP1 文档/案例新增后，0.1 冻结回归仍全绿 | `FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=117754` | 只证明 0.1 冻结行为；不代表 WP1 能力或产品价值 | G1；T-01/T-03 |
| EVD-0015 | SIM | ROUND_0002 22 角色面板（独立子会话） | 22/22 返回结构化意见；14 C、8 D、0 A/B/E | 每角色 5 条 findings，共 110 条；见 `rounds/ROUND_0002/roles/*.json`、`PANEL_RESULTS.md` | AI 模拟角色、同一底层模型；不是真实用户/外部独立评审；V4 跨角色正式汇总未做 | ROUND_0002 |
| EVD-0016 | E3 | V2 独立复核（隔离临时目录） | A3 的 systemVersion/languageVersion 行为与 D4 默认 main.chalk/HTTP 打开失败成立；但版本行为属 fail-closed 设计，非 0.1 实现缺陷；浏览器级未做 | 见 `rounds/ROUND_0002/verification/V2_REPORT.md`：E_SAVE_CONTRACT / E_SAVE_FORMAT / E_ARG_MISSING 实测；版本升级与 D4 均复核 | 仅 examples/buy-item、定向路径；未复跑 19/19、37/37；未做浏览器点击 | A3/D4；ROUND_0002 |
| EVD-0017 | E2 | V3 独立证据审查 | A3 = partially_confirmed（机制成立，critical/死结是政策判断，approvalId 描述失真）；D4 = confirmed 附限定（默认入口摩擦/测试覆盖缺口，浏览器级未证实） | 见 `rounds/ROUND_0002/verification/V3_REPORT.md` | 未读 V2（独立）；未复跑全量；部分为代码静态审查 | A3/D4；ROUND_0002 |

## 追加规则

1. 每条证据必须有命令/输入/环境/结果或原始文件位置。
2. 失败证据必须保留；可以标记“已过时”，不能删除。
3. 写不出命令、输入或原始记录的内容，只能记 E0/E1，不得记 E3。
4. AI 模拟记录标 `SIM`，不进入真实用户证据集。
