# 任务看板（评估与门禁视角）

> 本表是评估侧任务；正式研发任务在 `docs/CHALK-0.2-PLAN.md` 与项目 backlog 中。
> 状态：PENDING / READY / IN_PROGRESS / BLOCKED / REVIEW / REWORK / DONE / CANCELLED。

| 编号 | 任务 | 负责人/角色 | 依赖 | 状态 | 证据 | 下一步 |
|---|---|---|---|---|---|---|
| E-0001 | 0.1 基线复跑与记录 | V2/lead | — | DONE | EVD-0001/0003/0005/0006 | 下一轮复跑 |
| E-0002 | 0.2 产物与 ADR 状态核查 | lead | — | DONE | EVD-0007/0008 | 补 14/15 |
| E-0003 | 0.2 基线问题登记（16 个） | lead | E-0001/E-0002 | DONE | issues/OPEN | 补项目方答辩 |
| E-0004b | `analyze.prove` 赋值绑定复核 | lead | E-0005 | DONE | EVD-0011 / ADV-0013 | 待 D3 根因分析 |
| E-0004 | A1 独立反对意见 | A1 | E-0001 | DONE | OPPONENT_A1.md | 纳入 T-01/T-03 |
| E-0005 | A2 语义审查 | A2 | E-0002 | DONE | OPPONENT_A2.md | 转 ADV-0004/0005/0014/0015/0016 |
| E-0006 | 修断链与文档口径 | D1/A3 | G0 | DONE | G0_REPORT / EVD-0012 | 保留修复前证据 EVD-0004 |
| E-0007 | 0.2 草稿与评估目录入库 | D1 | 授权 | DONE（07d27d9） | G0_REPORT / EVD-0012 | 未推送远程 |
| E-0008 | WP1 10 类 / 12–15 例 | V1/V2/D2 | G1 | DONE | EVD-0013；12/12，10/10 类 | 未并入 run-all，待决定 |
| E-0008b | WP7 对 12 例逐例元模型打标 | D2/V1 | E-0008 | PENDING | 16 号 DRAFT | 填 kind/policy/tier/Instance |
| E-0009 | WP2 外部对照 | A2/A3 | G2 | PENDING | — | 统一维度 |
| E-0010 | 独立属性/技能/状态案例 | D2/D3 | WP1 | PENDING | — | 按 T-01/T-02 |
| E-0011 | U2/U4 用户任务 | V1/V2 | 可用原型/任务 | PENDING | — | 设计任务 |
| E-0012 | 项目方逐条答辩 | D1/D2/D3 | E-0004/E-0005 | PENDING | — | 需项目方会话 |
| E-0013 | V3 证据审查 | V3 | E-0012 | PENDING | — | 原始证据 |
| E-0014 | ROUND_0001 V4 正式裁决 | V4 | E-0013 | CANCELLED（由 E-0016 取代） | — | 已由 ROUND_0002 正式裁决覆盖 |
| E-0015 | ROUND_0002 22 角色面板 | lead/22 角色 | G0/WP1 | DONE | EVD-0015；PANEL_RESULTS | 14 C / 8 D |
| E-0016 | V4 跨角色正式汇总 | V4 | E-0015/E-0017 | DONE | V4_FORMAL；C / medium | 维持 C |
| E-0017 | 复核 A3 存档版本 / D4 默认入口 | V2/V3 | E-0015 | DONE | EVD-0016/0017；V2/V3_REPORT | A3 机制成立/政策定性；D4 默认入口成立 |
| E-0018 | 修复 analyze.prove 赋值型失败 | D3 | G5/授权 | PENDING | ADV-0013 | 需项目负责人授权 |
| E-0019 | WP2 增加 Lua/C# 基线 | A1/A7/V1 | G2 | PENDING | 面板发现 | 当前六方案遗漏 |
| E-0020 | D9 版本契约 + 4 格兼容矩阵 | D1/D3/V2 | E-0017 | PENDING | A3/V2/V3 | systemVersion/languageVersion |
| E-0021 | 首次打开浏览器级冒烟 + E2E 默认断言 | D4/V2 | E-0017 | PENDING | D4/V2/V3 | 默认 main.chalk |
| E-0022 | 非作者复跑 19/19 + 37/37 | V2/V3 | 可写环境 | PENDING | V3 建议 | 目前只有记录级 |

## 阻塞

- 正式实现、发布：等待门禁与项目负责人决定。
- 远程推送：G0 本地提交已完成（07d27d9），未推送；推送待项目负责人决定。
- 用户测试：等待任务与可用界面；不能用模拟替代。
