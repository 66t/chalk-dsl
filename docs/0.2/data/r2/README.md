# R2 实现期证据（docs/0.2/data/r2/）

> 用途：R2（0.2 实现期）各任务的可复跑证据留档。**只读产物**，不参与 `run-all`；复跑命令见各主文档。
> 建立：2026-12-31（R2/RM-26）。

## 文件清单

| 文件 | 对应任务 | 内容 | 摘要 |
|---|---|---|---|
| `rm26-exp09-trunk02.json` | RM-26 | 主干 0.2 复跑 09 的五组双实现样本（`CHALK_LANG=0.2`） | cases=5 passed=5 steps=19 matched=19 |
| `rm26-exp09-trunk01.json` | RM-26 | 主干 0.1（默认）复跑 09 的旧写法两用例 | cases=2 passed=2 steps=8 matched=8 |
| `rm26-exp08-cap-trunk02.json` | RM-26 | 主干 0.2 复跑封顶样本 `cap-c3` / `cap-c4` | cases=2 passed=2 steps=6 matched=6 |
| `rm26-v02-suite.txt` | RM-26 | `node tests-v0.2/run.js` 全输出 | 套件 3 / total=46 passed=46 elapsedMs=8379 |
| `rm26-v01-full-reg.txt` | RM-26 | `node scripts/run-all.js --with-verify` 全输出 | suites=20 passed=20 elapsedMs=182604 |
| `rm26-v01-full-reg-attempt1-flaky-mcp.txt` | RM-26 | 同一次回归的偶发失败（保留原样） | 19/20；`tests/mcp` 写用例断言失败，见下 |

## 复跑

```bash
CHALK_LANG=0.2 node scripts/audit/08-exp.js --root . --exp-dir docs/0.2/data/exp09 --all --out docs/0.2/data/r2/rm26-exp09-trunk02.json
node scripts/audit/08-exp.js --root . --exp-dir docs/0.2/data/exp09 --case e09-s2-hand --case e09-hp-hand --out docs/0.2/data/r2/rm26-exp09-trunk01.json
CHALK_LANG=0.2 node scripts/audit/08-exp.js --root . --exp-dir docs/0.2/data/exp08 --case s1-cap-c3 --case s1-cap-c4 --out docs/0.2/data/r2/rm26-exp08-cap-trunk02.json
node tests-v0.2/run.js
node scripts/run-all.js --with-verify
```

> 说明：`08-exp.js` 在 `<exp-dir>/tmp/` 下建临时目录，跑完请删除 `docs/0.2/data/exp09/tmp`、`docs/0.2/data/exp08/tmp`（不入库）。

## 观察 OBS-26-01（偶发，不阻塞，待单列小任务）

- 现象：一次全量回归 `19/20`，唯一失败为 `R4 MCP（只读 + 受控写）` 的写用例 `MCP-W02/W03/W06/W07`，断言 `logs.length` 实际 24/25 vs 期望 1/2（审计文件里有前序累计条目）。
- 复现：该套件单跑 **33/33** 通过；随后全量重跑 **20/20**。两次失败/通过不改变 `src/` 任何内容。
- 根因指向（未修）：`tests/mcp/run.js` 的写夹具目录为 `.chalk-tmp/mcp-<pid>/write-fixture`（PID 命名 + 启动时删除）；Windows 上清理偶发失败（`.chalk-tmp/mcp-*` 现有大量残留），PID 复用后旧审计文件残留 → 计数从旧值累加。
- 影响面：测试隔离问题，与 0.2 版本门控/条件糖/边界函数改动无关；0.1 代码路径未变。
- 建议（不进 RM-26）：夹具启动时显式清空 `.chalk-audit/`，或把目录名改为 `pid + 时间戳/随机串`，避免 PID 复用；并在收尾统一 `removeTmpDir`。
