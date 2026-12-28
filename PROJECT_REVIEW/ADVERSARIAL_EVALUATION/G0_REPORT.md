# G0 工程基线收口报告

> 日期：2026-12-28
> 状态：**PASS（已收口）**
> 收口前 HEAD：`c8b636f`
> G0 收口提交：`07d27d9 docs: G0 收口——0.2 草稿、评估系统与输入提示词入库`
> 对应问题：ADV-0008、ADV-0009
> 关联证据：EVD-0004（修复前）、EVD-0012（修复后与收口）
> 后续更新：G0 后 WP1 已补齐 10/10 类、12 例、逐例断言（EVD-0013）；本报告 §5 的“WP1 只有 3/10”为 G0 时点快照。

## 1. 本轮执行范围

1. 修复 `docs/research/composition-bench/README.md` 指向 `docs/CHALK-0.2-PLAN.md` 的错误相对路径。
2. 把当前文档中的 209/0 校准为实际可复跑的 216/0：
   - `docs/CHALK-0.1-STAGE-SUMMARY.md`
   - `docs/ACCEPTANCE.md`
3. 将 0.2 草稿、评估目录、输入提示词与历史审计报告纳入版本控制：
   - `docs/research/16-RULE-DATA-MODEL.md`
   - `docs/research/composition-bench/`
   - `PROJECT_REVIEW/`（含 `ADVERSARIAL_EVALUATION/` 与历次审计）
   - `docs/提示词.txt`、`docs/对抗.txt`、`docs/CHALK规则.txt`
4. 复跑基线。

## 2. 收口决定

**决定提交。** 理由：

- G0 要解决的不是“文档好不好看”，而是“后续评估能否引用同一版本”。0.2 草稿与评估目录此前只存在于本机，不提交就无法在下一轮/下一人/下一 AI 处复跑。
- 三份输入提示词是评估系统的依据，且已在评估档案中被引用；不纳入版本控制会留下“依据不可追溯”的缺口。
- 历史审计目录 `PROJECT_REVIEW/` 一并入库，作为历史记录保留；不修改其结论。
- 本次未改 `src/`、`workbench/`、`src/mcp/`、`examples/`、`tests/` 或冻结规范，不涉及 0.1 语义。
- 未推送远程；远程同步留给项目负责人决定。

## 3. 复跑结果

### 3.1 文档链接

```text
DOC-LINKS files=100 checked=216 broken=0
DOC-LINKS PASS
```

修复前为 216 条中 1 条断链（EVD-0004）；修复后为 0。`docs/CHALK-0.1-STAGE-SUMMARY.md` 与 `docs/ACCEPTANCE.md` 已按实际输出更新；历史归档文件不改写。

### 3.2 静态扫描

```text
SCAN PASS files=25 hits=0
```

### 3.3 全量回归（收口后）

```text
FULL-REGRESSION PASS suites=19 passed=19 failed=0 elapsedMs=113338
```

19 个套件全部通过；与 G0 收口前基线（19/19，121716ms）一致。时间差属于运行波动，不用于任何性能结论。

### 3.4 仓库状态

- G0 收口提交：`07d27d9`，95 个文件，13687 insertions，2 deletions。
- 本次提交后工作区干净（本报告所在的状态更新提交除外）。
- 未推送。

## 4. G0 通过判据对照

| 判据 | 结果 |
|---|---|
| `run-all --with-verify` 全绿 | 通过（19/19） |
| 静态扫描 0 命中 | 通过 |
| 文档链接 0 断链 | 通过（216/0） |
| 0.2 草稿入库 | 通过（07d27d9） |
| 评估目录入库 | 通过（07d27d9） |
| 工作区状态明确 | 通过 |

## 5. 未解决、但不属于 G0 的事项

- G1：WP1 只有 3/10 类；WP7 仍是 DRAFT。
- ADR-0021/0022 仍为 Proposed，L1 的 kind/CombinePolicy/tier/Instance 语义未收口。
- `analyze.prove` 对赋值型规则失败（ADV-0013）。
- 真实用户证据、MCP 真实客户端证据、CI/跨平台证据均未完成。
- 0.2 计划要求的 10 类/12–15 例、WP2、WP4 尚未产出。

## 6. 下一门

**G1 组合证据。** 在 G1 通过前，不改语言语法、不改运行时语义、不将 16 号草案当作已批准规范。

## 7. 证据

- EVD-0012：G0 收口更新（本次）。
- EVD-0004：修复前断链记录，保留。
- `git show --stat 07d27d9`。
