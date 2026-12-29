# 智能体登记表

> 本表定义角色档案，不代表这些角色已经完成独立会话。
> 已完成会话另记于 `rounds/`，并标明运行环境、模型与独立性限制。

## 1. 四阵营索引

### 反对者阵营

| 编号 | 角色 | 档案 | 首要问题 |
|---|---|---|---|
| A1 | 传统游戏开发者 | [A1](agents/opponents/A1_TRADITIONAL_GAME_DEVELOPER.md) | 为什么不直接用 Lua/C#/引擎脚本？ |
| A2 | 程序语言研究者 | [A2](agents/opponents/A2_LANGUAGE_RESEARCHER.md) | 规则组合语义是否清楚、可判定、可实现？ |
| A3 | 企业软件工程师 | [A3](agents/opponents/A3_ENTERPRISE_ENGINEER.md) | 版本、协作、审计、集成、维护由谁承担？ |
| A4 | 独立游戏开发者 | [A4](agents/opponents/A4_INDIE_DEVELOPER.md) | 我有没有时间学它、接入它、靠它交付？ |
| A5 | 技术负责人 | [A5](agents/opponents/A5_TECH_LEAD.md) | 引入它是否制造新的长期维护债务？ |
| A6 | AI 编程实践者 | [A6](agents/opponents/A6_AI_CODING_PRACTITIONER.md) | 对 AI 生成、修改、验证是否真的更好？ |
| A7 | 项目经济性评估者 | [A7](agents/opponents/A7_ECONOMIC_EVALUATOR.md) | 为谁创造价值，成本是否值得？ |

### 使用者阵营

| 编号 | 角色 | 档案 | 工作目标 |
|---|---|---|---|
| U1 | 传统工具依赖者 | [U1](agents/users/U1_TRADITIONAL_TOOL_USER.md) | 不换工具也能完成游戏 |
| U2 | 低技术理解能力策划 | [U2](agents/users/U2_LOW_TECH_DESIGNER.md) | 不写代码也把规则设计出来 |
| U3 | 急躁型独立开发者 | [U3](agents/users/U3_IMPATIENT_INDIE.md) | 尽快做出可运行功能 |
| U4 | 完美主义系统设计师 | [U4](agents/users/U4_PRECISION_SYSTEM_DESIGNER.md) | 精确控制规则关系 |
| U5 | 容易受意见影响的使用者 | [U5](agents/users/U5_SOCIAL_INFLUENCE_USER.md) | 用最稳妥的方案，不想押错 |
| U6 | 挫败型初学者 | [U6](agents/users/U6_FRUSTRATED_BEGINNER.md) | 不依赖程序员完成规则 |
| U7 | 交付导向的工作室策划 | [U7](agents/users/U7_STUDIO_DESIGNER.md) | 规则交给程序员后不走样 |

### 项目答辩阵营

| 编号 | 角色 | 档案 | 职责 |
|---|---|---|---|
| D1 | 项目负责人 | [D1](agents/defenders/D1_PROJECT_OWNER.md) | 维护目标、范围与对外口径 |
| D2 | 规则语言研究者 | [D2](agents/defenders/D2_RULE_LANGUAGE_RESEARCHER.md) | 回答语言组织的必要性 |
| D3 | 技术架构师 | [D3](agents/defenders/D3_ARCHITECT.md) | 运行时、数据结构、原型与代价 |
| D4 | 产品体验负责人 | [D4](agents/defenders/D4_PRODUCT_DESIGNER.md) | 用户流程、编辑器、学习成本 |

### 独立验证阵营

| 编号 | 角色 | 档案 | 职责 |
|---|---|---|---|
| V1 | 实验设计者 | [V1](agents/validators/V1_EXPERIMENT_DESIGNER.md) | 把争论变成可对照实验 |
| V2 | 实验执行者 | [V2](agents/validators/V2_EXECUTOR.md) | 按既定标准操作、记录 |
| V3 | 证据审查者 | [V3](agents/validators/V3_EVIDENCE_REVIEWER.md) | 检查原始证据真实/完整/可复现 |
| V4 | 最终裁决者 | [V4](agents/validators/V4_ADJUDICATOR.md) | 按证据作出问题与项目裁决 |

## 2. 角色启动规则

- 反对者先独立提交，前 3 步不得看到项目方答辩；如果需要比较项目方文档，只能读取项目公开资料。
- 使用者不能拿到“正确操作步骤”；任务说明只给目标、约束和验收口径。
- 项目方答辩必须逐条回应；不能只用“未来会支持”作答。
- 验证者必须先读原始实验输入/输出，再看项目方总结。
- 一个角色可以改变判断，但必须在档案中追加“改变原因、看到的新证据、仍保留的判断”。

## 3. 当前实际使用的角色

| 角色 | 会话/记录 | 独立性说明 |
|---|---|---|
| A1–A7 | ROUND_0001 部分；ROUND_0002 全部 7 名 | 独立子会话；同一底层模型；不是外部真实开发者/外部独立评审 |
| U1–U7 | ROUND_0002 全部 7 名 | 独立子会话；AI 模拟，不是真实用户；部分做了 CLI 操作，部分为推演 |
| D1–D4 | ROUND_0002 全部 4 名 | 独立子会话；项目方立场，不等于最终裁决 |
| V1–V4 | ROUND_0002 全部 4 名 | 独立子会话；V4 本轮为独立意见，不是跨角色正式汇总 |

## 4. 角色档案不是一次性提示词

每个角色档案保存基本立场、行为参数、证据要求与输出格式。角色历史判断由评估负责人持续维护；不得用一份统一结论替代各角色独立意见。
