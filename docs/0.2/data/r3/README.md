# R3 迁移证据（docs/0.2/data/r3）

对应：R3/RM-31（示例 + 新游戏接入迁移）；后续 RM-32…35 证据也归本目录。

| 文件 | 内容 | 复跑命令 |
|---|---|---|
| `rm31-summary.json` | `examples-v0.2/` 8 套（7 迁移 + 井字棋）的 validate 与模型摘要（规则/约束/操作/命令/分层/表） | `node tests-v0.2/run.js`（T-31-01/02 断言同源） |
| `rm31-v02-suite.txt` | 0.2 套件 **55/55**（T-14 18 / T-06 12 / T-07 16 / T-31 9） | `node tests-v0.2/run.js` |
| `rm31-v01-full-reg.txt` | 0.1 全量回归 **20/20**（`run-all --with-verify`，elapsedMs=198233） | `node scripts/run-all.js --with-verify` |

## 关键结论（E1）

- **迁移面**：`examples-v0.2/` 新增 8 个目录；`battle`/`card`/`pokemon`/`dnd` 改为 0.2 写法（`IF/ELSE` 条件糖 + `CLAMP`/`MAX` 截断），`quest`/`buy-item`/`mud` 原样兼容（不变量判定记于 `examples-v0.2/README.md`），`tictactoe/` 为井字棋新游戏接入。
- **规则数不变**：`IF/ELSE` 脱糖后规则语句数与 0.1 相同（battle 7、card 2、pokemon 10、dnd 11），说明糖写法与手写同名规则并集等价。
- **HP 溢出约束删除**：battle 1→0、card 2→1、pokemon 3→2、dnd 6→4；溢出伤害在 0.2 下钳 0 提交（0.1 是 `E_INVARIANT` 回滚）。`quest` 负奖励内容仍 `E_INVARIANT`（`NonNegativeInventory`）。
- **0.1 冻结面未动**：`examples/`、`tests/`、golden 均未修改，0.1 全量回归保持 20/20。
- **版本门控**：迁移写法在默认 0.1 下被拒（battle/dnd/pokemon `E_PARSE_EXPECTED`；card `E_SEM_AGG_POSITION`）；未改集合（quest/buy-item/mud/tictactoe）0.1 仍可装载。

## 未完成（RM-32 起）

- golden/测试更新（01 §5.1 测试 13 处 + 新 golden 按钳制语义）；
- 文档 13 / 演示 2 / 插件 3 处同步（RM-33）；
- Rider 插件关键字与函数支持（RM-34）；
- 0.2 发布包与说明（RM-35）。
