# R4-5 错误码覆盖矩阵

> 规范依据：CHALK-R4-SUBSET §12（R4-5 错误码矩阵）。
> 本表由 `tests/conformance/error-codes.js` 的注册表生成（`node tests/conformance/error-codes.js --write-doc`），
> 用例 id 与注册表一一对应（`EC-<CODE>-POS` / `EC-<CODE>-NEG`）。

## 覆盖口径

- **正例**：触发路径必须返回该错误码（Host 错误信封 `code` / JSON-RPC `error.data.code` / MCP tool `structuredContent.code` / 前端失败对象 `code`）。
- **反例**：合法路径执行不得返回该错误码。
- **静态提取**：从 `src/`、`workbench/`、`CHALK-R1..R4-SUBSET.md`、`docs/HOST-API-V1.md` 提取全部 `E_[A-Z0-9_]+` 标识符（忽略以 `_` 结尾的通配占位）与注册表双向比对；规范/实现/本文出现而未登记 → 缺失失败，已登记但规范/实现不存在 → 多余失败。
- **总计**：104 个错误码，每码 2 条行为用例（共 208 条），另有静态/文档/形态守卫 4 条。
- **覆盖层级**：词法、语法、语义（含类型/内容/R3 模块与模板）、运行时、Host·Save（含存档与迁移）、MCP、Workbench、Workbench 前端。

## 矩阵

| 错误码 | 覆盖层级 | 定义来源 | 正例用例 | 反例用例 |
| --- | --- | --- | --- | --- |
| `E_AMBIGUOUS_BINDING` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_AMBIGUOUS_BINDING-POS` | `EC-E_AMBIGUOUS_BINDING-NEG` |
| `E_APPROVAL_REQUIRED` | MCP | CHALK-R4-SUBSET + src/mcp/server.js | `EC-E_APPROVAL_REQUIRED-POS` | `EC-E_APPROVAL_REQUIRED-NEG` |
| `E_ARG_ARITY` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_ARG_ARITY-POS` | `EC-E_ARG_ARITY-NEG` |
| `E_ARG_MISSING` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_ARG_MISSING-POS` | `EC-E_ARG_MISSING-NEG` |
| `E_ARG_TYPE` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_ARG_TYPE-POS` | `EC-E_ARG_TYPE-NEG` |
| `E_COMMAND_UNKNOWN` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_COMMAND_UNKNOWN-POS` | `EC-E_COMMAND_UNKNOWN-NEG` |
| `E_CONTENT_ARITY` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_CONTENT_ARITY-POS` | `EC-E_CONTENT_ARITY-NEG` |
| `E_CONTENT_INVARIANT` | Host·Save | CHALK-R1-SUBSET + src/host/api.js | `EC-E_CONTENT_INVARIANT-POS` | `EC-E_CONTENT_INVARIANT-NEG` |
| `E_CONTENT_KEY` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_CONTENT_KEY-POS` | `EC-E_CONTENT_KEY-NEG` |
| `E_CONTENT_TABLE` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_CONTENT_TABLE-POS` | `EC-E_CONTENT_TABLE-NEG` |
| `E_CONTENT_TYPE` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_CONTENT_TYPE-POS` | `EC-E_CONTENT_TYPE-NEG` |
| `E_EFFECT_CONFLICT` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_EFFECT_CONFLICT-POS` | `EC-E_EFFECT_CONFLICT-NEG` |
| `E_EFFECT_KEY_EXISTS` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_EFFECT_KEY_EXISTS-POS` | `EC-E_EFFECT_KEY_EXISTS-NEG` |
| `E_EFFECT_MULTI_MATCH` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_EFFECT_MULTI_MATCH-POS` | `EC-E_EFFECT_MULTI_MATCH-NEG` |
| `E_EFFECT_NO_MATCH` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_EFFECT_NO_MATCH-POS` | `EC-E_EFFECT_NO_MATCH-NEG` |
| `E_EVAL_DIV_ZERO` | 运行时 | CHALK-R1-SUBSET + src/interp/eval.js | `EC-E_EVAL_DIV_ZERO-POS` | `EC-E_EVAL_DIV_ZERO-NEG` |
| `E_EVAL_EMPTY_MINMAX` | 运行时 | CHALK-R2-SUBSET + src/interp/eval.js | `EC-E_EVAL_EMPTY_MINMAX-POS` | `EC-E_EVAL_EMPTY_MINMAX-NEG` |
| `E_EVAL_LIMIT` | 运行时 | CHALK-R2-SUBSET + src/interp/eval.js | `EC-E_EVAL_LIMIT-POS` | `EC-E_EVAL_LIMIT-NEG` |
| `E_EVAL_OVERFLOW` | 运行时 | CHALK-R1-SUBSET + src/interp/eval.js | `EC-E_EVAL_OVERFLOW-POS` | `EC-E_EVAL_OVERFLOW-NEG` |
| `E_EVAL_RANDOM` | 运行时 | CHALK-R1-SUBSET + src/runtime/rng.js | `EC-E_EVAL_RANDOM-POS` | `EC-E_EVAL_RANDOM-NEG` |
| `E_EVAL_SUBQUERY` | 运行时 | CHALK-R2-SUBSET + src/interp/eval.js | `EC-E_EVAL_SUBQUERY-POS` | `EC-E_EVAL_SUBQUERY-NEG` |
| `E_EVAL_TYPE` | 运行时 | 防御性内核码（eval.js 单元级）+ src/interp/eval.js | `EC-E_EVAL_TYPE-POS` | `EC-E_EVAL_TYPE-NEG` |
| `E_EVAL_UNBOUND` | 运行时 | 防御性内核码（eval.js 单元级）+ src/interp/eval.js | `EC-E_EVAL_UNBOUND-POS` | `EC-E_EVAL_UNBOUND-NEG` |
| `E_HOST_CONCURRENT_WRITE` | Host·Save | HOST-API-V1.md + src/host/api.js | `EC-E_HOST_CONCURRENT_WRITE-POS` | `EC-E_HOST_CONCURRENT_WRITE-NEG` |
| `E_HOST_DUPLICATE_REQUEST` | Host·Save | HOST-API-V1.md + src/host/api.js | `EC-E_HOST_DUPLICATE_REQUEST-POS` | `EC-E_HOST_DUPLICATE_REQUEST-NEG` |
| `E_HOST_PATH_OUTSIDE_WORKSPACE` | Host·Save | HOST-API-V1.md + src/host/api.js | `EC-E_HOST_PATH_OUTSIDE_WORKSPACE-POS` | `EC-E_HOST_PATH_OUTSIDE_WORKSPACE-NEG` |
| `E_HOST_STALE_CURSOR` | Host·Save | HOST-API-V1.md + src/host/api.js | `EC-E_HOST_STALE_CURSOR-POS` | `EC-E_HOST_STALE_CURSOR-NEG` |
| `E_HOST_UNKNOWN_WORKSPACE` | Host·Save | HOST-API-V1.md + src/host/api.js | `EC-E_HOST_UNKNOWN_WORKSPACE-POS` | `EC-E_HOST_UNKNOWN_WORKSPACE-NEG` |
| `E_INTERNAL` | Host·Save | HOST-API-V1.md + src/host/api.js | `EC-E_INTERNAL-POS` | `EC-E_INTERNAL-NEG` |
| `E_INVARIANT` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_INVARIANT-POS` | `EC-E_INVARIANT-NEG` |
| `E_LEX_FLOAT_FORMAT` | 词法 | CHALK-R1-SUBSET + src/core/lexer.js | `EC-E_LEX_FLOAT_FORMAT-POS` | `EC-E_LEX_FLOAT_FORMAT-NEG` |
| `E_LEX_FLOAT_RANGE` | 词法 | CHALK-R1-SUBSET + src/core/lexer.js | `EC-E_LEX_FLOAT_RANGE-POS` | `EC-E_LEX_FLOAT_RANGE-NEG` |
| `E_LEX_INTEGER_RANGE` | 词法 | CHALK-R1-SUBSET + src/core/lexer.js | `EC-E_LEX_INTEGER_RANGE-POS` | `EC-E_LEX_INTEGER_RANGE-NEG` |
| `E_LEX_INVALID_ESCAPE` | 词法 | CHALK-R1-SUBSET + src/core/lexer.js | `EC-E_LEX_INVALID_ESCAPE-POS` | `EC-E_LEX_INVALID_ESCAPE-NEG` |
| `E_LEX_UNEXPECTED_CHAR` | 词法 | CHALK-R1-SUBSET + src/core/lexer.js | `EC-E_LEX_UNEXPECTED_CHAR-POS` | `EC-E_LEX_UNEXPECTED_CHAR-NEG` |
| `E_LEX_UNTERMINATED_STRING` | 词法 | CHALK-R1-SUBSET + src/core/lexer.js | `EC-E_LEX_UNTERMINATED_STRING-POS` | `EC-E_LEX_UNTERMINATED_STRING-NEG` |
| `E_MCP_AUDIT_FAILED` | MCP | CHALK-R4-SUBSET + src/mcp/server.js | `EC-E_MCP_AUDIT_FAILED-POS` | `EC-E_MCP_AUDIT_FAILED-NEG` |
| `E_MCP_INTERNAL` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_INTERNAL-POS` | `EC-E_MCP_INTERNAL-NEG` |
| `E_MCP_INVALID_PARAMS` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_INVALID_PARAMS-POS` | `EC-E_MCP_INVALID_PARAMS-NEG` |
| `E_MCP_INVALID_REQUEST` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_INVALID_REQUEST-POS` | `EC-E_MCP_INVALID_REQUEST-NEG` |
| `E_MCP_LIMIT_EXCEEDED` | MCP | CHALK-R4-SUBSET + src/mcp/server.js | `EC-E_MCP_LIMIT_EXCEEDED-POS` | `EC-E_MCP_LIMIT_EXCEEDED-NEG` |
| `E_MCP_PARSE_ERROR` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_PARSE_ERROR-POS` | `EC-E_MCP_PARSE_ERROR-NEG` |
| `E_MCP_RESOURCE_NOT_FOUND` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_RESOURCE_NOT_FOUND-POS` | `EC-E_MCP_RESOURCE_NOT_FOUND-NEG` |
| `E_MCP_RESULT_TOO_LARGE` | MCP | CHALK-R4-SUBSET + src/mcp/server.js | `EC-E_MCP_RESULT_TOO_LARGE-POS` | `EC-E_MCP_RESULT_TOO_LARGE-NEG` |
| `E_MCP_UNKNOWN_METHOD` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_UNKNOWN_METHOD-POS` | `EC-E_MCP_UNKNOWN_METHOD-NEG` |
| `E_MCP_UNKNOWN_RESOURCE` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_UNKNOWN_RESOURCE-POS` | `EC-E_MCP_UNKNOWN_RESOURCE-NEG` |
| `E_MCP_UNKNOWN_TOOL` | MCP | CHALK-R3-SUBSET + src/mcp/server.js | `EC-E_MCP_UNKNOWN_TOOL-POS` | `EC-E_MCP_UNKNOWN_TOOL-NEG` |
| `E_MCP_UNTRUSTED_CONTENT` | MCP | CHALK-R4-SUBSET + src/mcp/server.js | `EC-E_MCP_UNTRUSTED_CONTENT-POS` | `EC-E_MCP_UNTRUSTED_CONTENT-NEG` |
| `E_MIGRATION_FORMAT` | Host·Save | CHALK-R4-SUBSET + src/persist/migrate.js | `EC-E_MIGRATION_FORMAT-POS` | `EC-E_MIGRATION_FORMAT-NEG` |
| `E_MIGRATION_NO_PATH` | Host·Save | CHALK-R4-SUBSET + src/persist/migrate.js | `EC-E_MIGRATION_NO_PATH-POS` | `EC-E_MIGRATION_NO_PATH-NEG` |
| `E_MIGRATION_OP` | Host·Save | CHALK-R4-SUBSET + src/persist/migrate.js | `EC-E_MIGRATION_OP-POS` | `EC-E_MIGRATION_OP-NEG` |
| `E_MIGRATION_REQUIRED` | Host·Save | CHALK-R4-SUBSET + src/persist/save.js | `EC-E_MIGRATION_REQUIRED-POS` | `EC-E_MIGRATION_REQUIRED-NEG` |
| `E_MIGRATION_VERSION` | Host·Save | CHALK-R4-SUBSET + src/persist/migrate.js | `EC-E_MIGRATION_VERSION-POS` | `EC-E_MIGRATION_VERSION-NEG` |
| `E_MODULE_CYCLE` | 语义 | CHALK-R3-SUBSET + src/sema/modules.js | `EC-E_MODULE_CYCLE-POS` | `EC-E_MODULE_CYCLE-NEG` |
| `E_MODULE_EXPORT` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_MODULE_EXPORT-POS` | `EC-E_MODULE_EXPORT-NEG` |
| `E_MODULE_IMPORT` | 语义 | CHALK-R3-SUBSET + src/sema/modules.js | `EC-E_MODULE_IMPORT-POS` | `EC-E_MODULE_IMPORT-NEG` |
| `E_PARSE_EXPECTED` | 语法 | CHALK-R1-SUBSET + src/core/parser.js | `EC-E_PARSE_EXPECTED-POS` | `EC-E_PARSE_EXPECTED-NEG` |
| `E_PARSE_INVALID_CONTENT` | 语法 | CHALK-R1-SUBSET + src/core/parser.js | `EC-E_PARSE_INVALID_CONTENT-POS` | `EC-E_PARSE_INVALID_CONTENT-NEG` |
| `E_PARSE_UNEXPECTED` | 语法 | CHALK-R1-SUBSET + src/core/parser.js | `EC-E_PARSE_UNEXPECTED-POS` | `EC-E_PARSE_UNEXPECTED-NEG` |
| `E_PERMISSION_DENIED` | Host·Save | CHALK-R4-SUBSET + src/host/api.js | `EC-E_PERMISSION_DENIED-POS` | `EC-E_PERMISSION_DENIED-NEG` |
| `E_RANDOM_POSITION` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_RANDOM_POSITION-POS` | `EC-E_RANDOM_POSITION-NEG` |
| `E_SAVE_CHECKSUM` | Host·Save | CHALK-R4-SUBSET + src/persist/save.js | `EC-E_SAVE_CHECKSUM-POS` | `EC-E_SAVE_CHECKSUM-NEG` |
| `E_SAVE_CONTRACT` | Host·Save | CHALK-R4-SUBSET + src/persist/save.js | `EC-E_SAVE_CONTRACT-POS` | `EC-E_SAVE_CONTRACT-NEG` |
| `E_SAVE_FORMAT` | Host·Save | CHALK-R4-SUBSET + src/persist/save.js | `EC-E_SAVE_FORMAT-POS` | `EC-E_SAVE_FORMAT-NEG` |
| `E_SAVE_INVARIANT` | Host·Save | CHALK-R4-SUBSET + src/persist/save.js | `EC-E_SAVE_INVARIANT-POS` | `EC-E_SAVE_INVARIANT-NEG` |
| `E_SAVE_REPLAY_MISMATCH` | Host·Save | CHALK-R4-SUBSET + src/persist/replay.js | `EC-E_SAVE_REPLAY_MISMATCH-POS` | `EC-E_SAVE_REPLAY_MISMATCH-NEG` |
| `E_SEM_AGG_GROUP` | 语义 | CHALK-R2-SUBSET + src/sema/analyzer.js | `EC-E_SEM_AGG_GROUP-POS` | `EC-E_SEM_AGG_GROUP-NEG` |
| `E_SEM_AGG_POSITION` | 语义 | CHALK-R2-SUBSET + src/sema/analyzer.js | `EC-E_SEM_AGG_POSITION-POS` | `EC-E_SEM_AGG_POSITION-NEG` |
| `E_SEM_ARITY` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_ARITY-POS` | `EC-E_SEM_ARITY-NEG` |
| `E_SEM_BAD_COMMAND` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_BAD_COMMAND-POS` | `EC-E_SEM_BAD_COMMAND-NEG` |
| `E_SEM_DUPLICATE` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_DUPLICATE-POS` | `EC-E_SEM_DUPLICATE-NEG` |
| `E_SEM_KEY_UPDATE` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_KEY_UPDATE-POS` | `EC-E_SEM_KEY_UPDATE-NEG` |
| `E_SEM_LIMIT_ORDER` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_LIMIT_ORDER-POS` | `EC-E_SEM_LIMIT_ORDER-NEG` |
| `E_SEM_NO_KEY` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_NO_KEY-POS` | `EC-E_SEM_NO_KEY-NEG` |
| `E_SEM_REBIND` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_REBIND-POS` | `EC-E_SEM_REBIND-NEG` |
| `E_SEM_RULE_WRITES_TABLE` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_RULE_WRITES_TABLE-POS` | `EC-E_SEM_RULE_WRITES_TABLE-NEG` |
| `E_SEM_SUBQUERY` | 语义 | CHALK-R2-SUBSET + src/sema/analyzer.js | `EC-E_SEM_SUBQUERY-POS` | `EC-E_SEM_SUBQUERY-NEG` |
| `E_SEM_UNBOUND` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_UNBOUND-POS` | `EC-E_SEM_UNBOUND-NEG` |
| `E_SEM_UNBOUNDED_ARITH` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_UNBOUNDED_ARITH-POS` | `EC-E_SEM_UNBOUNDED_ARITH-NEG` |
| `E_SEM_UNDEFINED` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_UNDEFINED-POS` | `EC-E_SEM_UNDEFINED-NEG` |
| `E_SEM_UNSAFE_NEGATION` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_UNSAFE_NEGATION-POS` | `EC-E_SEM_UNSAFE_NEGATION-NEG` |
| `E_SEM_UNSTRATIFIED` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_SEM_UNSTRATIFIED-POS` | `EC-E_SEM_UNSTRATIFIED-NEG` |
| `E_SEM_VIEW_RECURSION` | 语义 | CHALK-R2-SUBSET + src/sema/analyzer.js | `EC-E_SEM_VIEW_RECURSION-POS` | `EC-E_SEM_VIEW_RECURSION-NEG` |
| `E_STALE_REVISION` | 运行时 | CHALK-R1-SUBSET + src/runtime/runtime.js | `EC-E_STALE_REVISION-POS` | `EC-E_STALE_REVISION-NEG` |
| `E_TEMPLATE_ARG` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_TEMPLATE_ARG-POS` | `EC-E_TEMPLATE_ARG-NEG` |
| `E_TEMPLATE_ARITY` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_TEMPLATE_ARITY-POS` | `EC-E_TEMPLATE_ARITY-NEG` |
| `E_TEMPLATE_CYCLE` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_TEMPLATE_CYCLE-POS` | `EC-E_TEMPLATE_CYCLE-NEG` |
| `E_TEMPLATE_DEPTH` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_TEMPLATE_DEPTH-POS` | `EC-E_TEMPLATE_DEPTH-NEG` |
| `E_TEMPLATE_LIMIT` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_TEMPLATE_LIMIT-POS` | `EC-E_TEMPLATE_LIMIT-NEG` |
| `E_TEMPLATE_UNDEFINED` | 语义 | CHALK-R3-SUBSET + src/sema/template.js | `EC-E_TEMPLATE_UNDEFINED-POS` | `EC-E_TEMPLATE_UNDEFINED-NEG` |
| `E_TYPE_ENUM` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_TYPE_ENUM-POS` | `EC-E_TYPE_ENUM-NEG` |
| `E_TYPE_MISMATCH` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_TYPE_MISMATCH-POS` | `EC-E_TYPE_MISMATCH-NEG` |
| `E_TYPE_UNKNOWN` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_TYPE_UNKNOWN-POS` | `EC-E_TYPE_UNKNOWN-NEG` |
| `E_WB_BAD_RESPONSE` | Workbench 前端 | CHALK-R4-SUBSET + workbench/public/app.js（源提取 + vm 桩 fetch） | `EC-E_WB_BAD_RESPONSE-POS` | `EC-E_WB_BAD_RESPONSE-NEG` |
| `E_WB_CONFIRM_REQUIRED` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_CONFIRM_REQUIRED-POS` | `EC-E_WB_CONFIRM_REQUIRED-NEG` |
| `E_WB_CROSS_ORIGIN` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_CROSS_ORIGIN-POS` | `EC-E_WB_CROSS_ORIGIN-NEG` |
| `E_WB_INTERNAL` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_INTERNAL-POS` | `EC-E_WB_INTERNAL-NEG` |
| `E_WB_LIMIT` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_LIMIT-POS` | `EC-E_WB_LIMIT-NEG` |
| `E_WB_METHOD` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_METHOD-POS` | `EC-E_WB_METHOD-NEG` |
| `E_WB_NETWORK` | Workbench 前端 | CHALK-R4-SUBSET + workbench/public/app.js（源提取 + vm 桩 fetch） | `EC-E_WB_NETWORK-POS` | `EC-E_WB_NETWORK-NEG` |
| `E_WB_NOT_FOUND` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_NOT_FOUND-POS` | `EC-E_WB_NOT_FOUND-NEG` |
| `E_WB_PATH` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_PATH-POS` | `EC-E_WB_PATH-NEG` |
| `E_WB_READONLY` | Workbench | CHALK-R4-SUBSET + workbench/server.js | `EC-E_WB_READONLY-POS` | `EC-E_WB_READONLY-NEG` |
| `E_WRITE_STATIC` | 语义 | CHALK-R1-SUBSET + src/sema/analyzer.js | `EC-E_WRITE_STATIC-POS` | `EC-E_WRITE_STATIC-NEG` |

## 备注

- `E_EVAL_TYPE` / `E_EVAL_UNBOUND` 为内核防御性错误码，静态分析不可达路径不会产生；正反例通过 `src/interp/eval.js` 导出的 `evalExpr` 在单元级触发。
- `E_WB_NETWORK` / `E_WB_BAD_RESPONSE` 为 Workbench 前端壳错误码（`workbench/public/app.js` 的 `invoke/failed`）；用例把这两个函数原文提取到 `vm` 上下文中，以桩 `fetch` 触发，保证测的是真实前端代码而非复制品。
- Workbench 只读白名单在 R4 由 11 → 17 个方法（只读重放 `save.replay` 归入只读）；请求体过大统一报 `E_WB_LIMIT`（R3 时期的旧码已更名并入本码）；偏差说明见 `docs/archive/phase-reports/R4.md`。
- 运行方式：`node tests/conformance/error-codes.js`（独立运行）；`node tests/conformance/run.js` 会串行执行全部一致性套件并汇总。
