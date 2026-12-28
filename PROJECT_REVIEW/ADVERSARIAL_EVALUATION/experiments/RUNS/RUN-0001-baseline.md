# RUN-0001 0.1 基线事实核查

> 日期：2026-12-28
> 环境：Windows；Node.js v22.14.0；HEAD `c8b636f`
> 方式：只读检查 + 运行已有脚本；未修改正式项目文件。

## 1. 仓库状态

```text
$ git rev-parse --abbrev-ref HEAD
master

$ git rev-parse --short HEAD
c8b636f

$ git status --short
?? PROJECT_REVIEW/
?? "docs/CHALK规则.txt"
?? docs/research/16-RULE-DATA-MODEL.md
?? docs/research/composition-bench/
?? "docs/对抗.txt"
?? "docs/提示词.txt"
```

## 2. 全量回归

```powershell
node scripts/run-all.js --with-verify
```

实际输出的关键行：

```text
CHALK 全量回归（v0.1 冻结）  套件 19 项（含阶段自验脚本）
[ 1/19] PASS  R1 核心套件  SUMMARY total=56 passed=56 failed=0 skipped=0
[ 2/19] PASS  R5-2 跨类型示例  EXAMPLES-TESTS total=12 passed=12 failed=0
[ 3/19] PASS  R5-4 黄金集  GOLDEN cases=10 steps=106 passed=10 failed=0 doubleRun=byte-identical
[ 4/19] PASS  R2–R5 一致性总入口  CONFORMANCE total=514 passed=514 failed=0 coverageFailures=0
[ 6/19] PASS  R4 内核  R4: 215/215 passed
[ 7/19] PASS  R4 MCP  MCP-TESTS total=33 passed=33 failed=0
[ 8/19] PASS  R4 Workbench E2E  WORKBENCH-E2E total=37 passed=37 failed=0
[ 9/19] PASS  R4 三端一致性  CONSISTENCY total=18 passed=18 failed=0
[11/19] PASS  R4 性能基准  PERF-BENCH PASS workloads=7 fallbackChecks=4 budgets=7 scales=4
[14/19] PASS  R5-1 三案例完整版演示  DEMO PASS：三案例 48 步，291 项断言全部通过（seed=20261227）
[15/19] PASS  R1 阶段自验脚本  R1 SELF-CHECK: 52 passed, 0 failed
[16/19] PASS  R2 阶段自验脚本  R2 SELF-CHECK: 27 passed, 0 failed
[17/19] PASS  R3 阶段自验脚本  R3 SELF-CHECK: 49 passed, 0 failed
[18/19] PASS  R4 阶段自验脚本  R4 SELF-CHECK: 73 passed, 0 failed
[19/19] PASS  R5 阶段自验脚本  R5 SELF-CHECK: 64 passed, 0 failed
FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=121716
```

## 3. 组合基准

```powershell
node docs/research/composition-bench/run.js
```

关键输出：

```json
{
  "perHero": { "1": [300, 500], "2": [900], "3": [100] },
  "ambiguousHeroes": ["1"],
  "verdict": "hero 1 出现多个有效值 → 0.1 无法消解并列，静默多解"
}
```

```json
{
  "rows": [ [1, 140], [2, 200] ],
  "verdict": "层数=行数；示例给 hero1 放 4 层（若规则\"最多 3 层\"期望 130，实得 140）→ 无 stacking=cap(n) 层数上限，超层不可阻断"
}
```

```json
{
  "before": [ [1, 100], [2, 200] ],
  "afterAttach": [ [1, 150], [2, 200] ],
  "afterDetach": [ [1, 100], [2, 200] ],
  "attachOk": true,
  "detachOk": true
}
```

## 4. 组合探针

```powershell
node docs/archive/phase-reports/composition-probe/run.js
```

输出：

```text
effective attack: [[1,138],[2,80],[3,500],[4,250]]
can attack before: [[1],[2],[3],[4]]
stun committed: true revision: 1
can attack after: [[2],[3],[4]]
```

## 5. page-model 探针

```powershell
node prototypes/page-model/probe.js
```

输出末尾：

```text
RESULT: PASS (checks=19, failed=0)
```

## 6. 静态扫描

```text
SCAN PASS files=25 hits=0
```

## 7. 文档链接

```text
DOC-LINKS files=100 checked=216 broken=1
  BROKEN docs/research/composition-bench/README.md -> ../CHALK-0.2-PLAN.md (resolved: docs/research/CHALK-0.2-PLAN.md)
DOC-LINKS FAIL
```

## 8. 0.2 产物检查

- 存在：`docs/research/16-RULE-DATA-MODEL.md`、`docs/research/composition-bench/`（3 个 case）。
- 不存在：`docs/research/14-EXTERNAL-COMPARISON.md`、`docs/research/15-EFFECTIVE-VALUE-EXPLAINABILITY.md`。
- 0.2 产物未跟踪（见 §1）。
- ADR-0021、ADR-0022 状态为 `Proposed（待项目方确认）`。

## 9. 未执行

- 真实用户测试。
- 真实第三方 MCP 客户端联调。
- 独立性能 SLA/跨平台验证。
- 对 0.2 草案的完整语义形式化审查（A2 另行记录）。
