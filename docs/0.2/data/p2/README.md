# 阶段 1（P2）验证证据（2027-01-01）

> 产品交付计划阶段 1（S1-1…S1-9：P2-1…P2-6 文档 / CLI 收口）的时点证据；不覆盖历史证据，只增不改。配套：`tests-p2/`（T-63，P2-01…P2-06）、仓库根 `NEXT-STEPS.md`「阶段 1 展开」、`tests-p2/README.md`（均为仓库内路径，不随 0.3/0.4 发布包分发，故不写链接）。

| 文件 | 内容 |
|---|---|
| [p2-verify.txt](p2-verify.txt) | 实际复跑输出（`tests-p2` 全量 + 五套既有套件末行 + 文档链接 + 静态扫描） |
| [p2-summary.json](p2-summary.json) | 机器可读摘要（各套件计数、退出码、时点与口径） |

## 结果摘要（2027-01-01 实跑）

| 套件 / 门禁 | 结果 |
|---|---|
| `node tests-p2/run.js` | **6/6**（P2-01…P2-06） |
| `node scripts/run-all.js --with-verify` | **20/20**（0.1 冻结回归） |
| `node tests-v0.2/run.js` | **78/78** |
| `node tests-v0.3/run.js` | **26/26** |
| `node tests-v0.4/run.js` | **37/37**（含 0.4 发布包冒烟 14 步） |
| `node tests-r5/run.js` | **34/34** |
| `node scripts/check-doc-links.js` | 0 断链 |
| `node scripts/scan-no-game-terms.js` | 28 文件 0 命中 |

## 阶段 1 落点

- **P2-1（S1-2）**：`src/cli.js` `table` 帮助与 `--filter` 说明；`src/host/api.js` `_filterRows` 叶缺 `column`/`op`/`value` → `E_ARG_TYPE` 并点名字段、`and`/`or` 非数组 `E_ARG_TYPE`；`docs/HOST-API-V1.md` §4.3；`docs/RELEASE-NOTES-v0.4.md` 阶段 1 补记。
- **P2-2（S1-3）**：`docs/spec/CHALK-SPEC-v0.4.md` 卷 A 与 `docs/RELEASE-NOTES-v0.4.md` 的 `(* … *)` 注释改合法 `//`（卷 B v0.3 逐字内嵌不动）。
- **P2-3（S1-4）**：`src/cli.js` 重复取值旗标 → `E_ARG_TYPE`「重复旗标: --<名>」，布尔开关幂等；`docs/trial/L4-CHECKLIST.md` F4。
- **P2-4（S1-5）**：规范卷 A S-09-05 第 7 条写清 `requestId` 幂等作用域 `(workspaceId, instanceId, requestId)`；`L4-E7` 期望修正；`docs/trial/PLAN.md` 注记；不改实现（保 SAVE-06）。
- **P2-5（S1-6）**：`src/cli.js` `--visibility` 缺 `--viewer` 与取值旗标缺值 → `E_ARG_MISSING`，预检顺序 未知旗标 → 重复旗标 → 必填缺失 → 值类型；规范 S-09-05 第 4 条；`L4-F2`。
- **P2-6（S1-7）**：`src/cli.js` `parseViewerValue` 显式拒绝非有限数字（`1e999` → `E_ARG_TYPE`）；`--help` 写解析规则；`HOST-API-V1.md` §3.5/§3.6 引用规范 S-09-05 第 4 条。
- **S1-1**：规范卷 A 头注补 2027-01-01 口径（默认 0.4，ADR-0029）；`docs/README.md` 注明 `docs/audit/**` 为时点快照；`docs/0.2/README.md` 加口径注记；`docs/MCP-INTEGRATION.md` `CHALK_LANG` 默认改 0.4。
- **S1-8**：对外文档清单定稿于 `docs/README.md`（唯一出处）。
- **S1-9**：`tests-p2/`（`run.js` + `lib/harness.js` + `t63-p2.js` + `README.md`）并入 `.github/workflows/ci.yml` 与 `AGENTS.md` 命令速查；本目录证据。

## 复跑

```bash
node tests-p2/run.js
node scripts/run-all.js --with-verify
node tests-v0.2/run.js && node tests-v0.3/run.js && node tests-v0.4/run.js && node tests-r5/run.js
node scripts/check-doc-links.js && node scripts/scan-no-game-terms.js
```

> 沙箱环境如留 `.tmp-*` 残留，设 `CODEBUDDY_SAFE_DELETE_ENABLED=0`（普通终端 / CI 无需）。
