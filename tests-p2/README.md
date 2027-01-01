# tests-p2 — CHALK 阶段 1 / P2 收口套件（T-63，P2-01…P2-06）

独立于 0.1 `tests/`、0.2 `tests-v0.2/`、0.3 `tests-v0.3/`、0.4 `tests-v0.4/` 与 R5 `tests-r5/`（既有五套套件计数不变）；本目录为 2027-01-01 产品交付计划**阶段 1**（P2-1…P2-6 文档 / CLI 收口）建立的独立回归套件，对应 `NEXT-STEPS.md`「阶段 1 展开」S1-2…S1-7。

## 运行

```bash
node tests-p2/run.js          # T-63（P2-01…P2-06）= 6 用例；退出码 0 = 全过；1 = 有失败
```

期望输出末行：`p2 SUITE suites=1 total=6 passed=6 failed=0 elapsedMs=…`。

其余套件不变：0.1 `node scripts/run-all.js --with-verify`（20/20）；0.2 `node tests-v0.2/run.js`（78/78）；0.3 `node tests-v0.3/run.js`（26/26）；0.4 `node tests-v0.4/run.js`（37/37）；R5 `node tests-r5/run.js`（34/34）。阶段 1 验证证据见 [docs/0.2/data/p2/](../../docs/0.2/data/p2/README.md)。

## 套件清单（T-63，6 用例）

| 用例 | 对应 | 关键断言 |
|---|---|---|
| P2-01/filter-shape | P2-1（S1-2） | `table --filter` 叶子 / `IN` / `and` / `or` / 嵌套返回正确行；缺 `column` / `op` / `value` → `E_ARG_TYPE` 且点名字段（不落成「未知列: undefined」）；`and` / `or` 非数组 `E_ARG_TYPE`；未知列仍 `未知列: nope`；CLI 合法 filter 通过、缺字段退出 1；`--help` 与 `docs/HOST-API-V1.md` §4.3、发布说明写明形状 |
| P2-02/comment-examples | P2-2（S1-3） | 规范卷 A 与发布说明无 `(* … *)` 注释残留（卷 B v0.3 逐字内嵌不动）；§A.11.2 `lib.chalk` / `extra.chalk` 示例照抄 `validate` 通过；§3.4 示例可解析（无 `E_PARSE_*`） |
| P2-03/duplicate-flags | P2-3（S1-4） | 重复取值旗标（`--viewer` / `--lang` / `--root` / `--limit` / `--visibility`，含 `--flag=value` 形态）→ `E_ARG_TYPE`「重复旗标: --<名>」；`--json --json` 等布尔开关可重复；未知旗标优先于重复；`L4-CHECKLIST` F4 期望同步 |
| P2-04/request-id-scope | P2-4（S1-5） | 同实例同 `requestId` 同参重放幂等（同结果、不推进 revision）、异参 `E_HOST_DUPLICATE_REQUEST`；换 `--save-in` 另一实例同 `requestId` 正常执行（不报 duplicate、revision 推进）；规范 S-09-05 第 7 条与 `L4-E7` 口径一致 |
| P2-05/missing-viewer-code | P2-5（S1-6） | `--visibility` 缺 `--viewer` → `E_ARG_MISSING`（消息含 `--viewer`）；取值旗标缺值 → `E_ARG_MISSING`；成对给对应成功；非 0.4 单 `--viewer` 仍 `E_ARG_TYPE`；重复 `--viewer` 仍 `E_ARG_TYPE`；0.4 单 `--viewer` 可作 actor；规范 S-09-05 写预检顺序、`L4-F2` 同步 |
| P2-06/viewer-parse | P2-6（S1-7） | `--viewer` 解析：`1` → 数字（不匹配字符串 `"1"`）、`'"1"'` → 字符串 `"1"`、`alice` / `NaN` → 原文字符串、`true` → 布尔、`'*'` → 裁判、`1e999` → `E_ARG_TYPE`（有限数字）；`--help` 写明解析规则；`HOST-API-V1.md` §3.5 / §3.6 记规则并引用规范 S-09-05 第 4 条 |
