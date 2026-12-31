# tests-v0.4 — CHALK 0.4 版本套件（DEC-12 / S-10：模板生成枚举值源名可见）

独立于 0.1 `tests/`、0.2 `tests-v0.2/`、0.3 `tests-v0.3/` 与 R5 `tests-r5/`（既有套件不动）；本目录为 DEC-12 对账补落（2026-12-31）建立的 0.4 套件，对应 [0.2/11 DEC-12](../docs/0.2/11-DECISIONS.md#dec-12-模板生成枚举值卫生改名外泄-ongen_1-ongen_1) 与 [CHALK-SPEC-v0.4.md](../docs/spec/CHALK-SPEC-v0.4.md) 卷 A S-10（A.10）。

## 运行

```bash
node tests-v0.4/run.js          # T-54-01…04（4 用例）；退出码 0 = 全过；1 = 有失败
```

期望输出末行：`v0.4 SUITE suites=1 total=4 passed=4 failed=0 elapsedMs=…`。

其余套件不变：0.1 `node scripts/run-all.js --with-verify`（20/20）；0.2 `node tests-v0.2/run.js`（78/78）；0.3 `node tests-v0.3/run.js`（26/26）；R5 `node tests-r5/run.js`（34/34）。

## 套件清单（T-54-01…04）

| 用例 | 覆盖 | 关键断言 |
|---|---|---|
| T-54-01/source-names | 0.4 正例 | 模板生成 `ENUM` 的类型名仍改名（`Mode__Gen_1`）、枚举值保留源名（`On`/`Off`）；`enumValueType` 按源名映射；内容包 `@On`/`@Off` 可装载；查询与规则（模板体内 `@On`）返回源名；`languageVersion = "0.4"` |
| T-54-02/version-boundary | 版本边界 | 0.1/0.2/0.3 保持旧行为：值改名（`On__Gen_1`）、内容包须写改名值，写源名 → `E_CONTENT_TYPE`；0.4 相反：源名通过、改名值 → `E_CONTENT_TYPE`；默认（不传 `--lang`/`CHALK_LANG`）仍 0.1 |
| T-54-03/duplicates-hygiene | 语义边界 | 0.4 源名枚举值占用全局值名：同模板两次 `APPLY` → 既有 `E_SEM_DUPLICATE`（`枚举值全局重复: @On`）；0.1–0.3 改名后可并存；0.4 枚举类型名仍按 TPL-08 改名、表/规则仍可识别 |
| T-54-04/invariants-docs | 不变量与记录 | `API_VERSION=1.0` / Host 21 方法 / 错误码 104 行 / 0.4 保留字不新增；规范 S-10 + A.10、`RELEASE-NOTES-v0.4`、`DEC-12` 落地记录、`10-ROADMAP` RM-61、本 README 在位；0.4 卷 B 仍与 `CHALK-SPEC-v0.3.md` 逐字相等 |

## 夹具（`fixtures/t54/`）

- `system04.chalk`：`TEMPLATE Gen($t, $e, $r)` 生成 `ENUM $e { On, Off }`、表 `$t` 与规则 `$r`（体内 `@On`）；`APPLY Gen(Device, Mode, OnDevices);`
- `content-source.chalkc`：0.4 源名内容包（`@On` / `@Off`）
- `content-renamed.chalkc`：0.1–0.3 旧行为内容包（`@On__Gen_1` / `@Off__Gen_1`）
- `content-empty.chalkc`：空内容包
- `system-dup.chalk`：同模板两次 `APPLY`（0.4 触发 `E_SEM_DUPLICATE`；0.1–0.3 正常）

## 说明

- **版本口径**：S-10 仅在 0.4 生效；0.1/0.2/0.3 保持 TPL-08 旧行为（0.2/0.3 已发布冻结，不原地改）。默认语言版本仍 0.1。
- **语义边界**：0.4 下生成枚举值保留源名后按 TYP-06 全局唯一，重复源值由既有 `E_SEM_DUPLICATE` 拒绝；不提供「源名 + 内部唯一后缀映射」。
- **实现落点**：`src/sema/template.js` 三处 `is04()` 门控；analyzer/eval/persist/host 零改动；0 新错误码 / 0 新关键字 / 0 新 Host 方法。
