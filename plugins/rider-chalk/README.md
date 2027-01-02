# CHALK Language Support（JetBrains Rider / IntelliJ IDEA 插件）

> 版本 **0.4.0**（R6/RM-64，2026-12-31：补齐 0.3 字段块与 0.4 可见性谓词/命名空间/宏/编译期 IF/FOR 语法支持；第二轮审计整改 P1-3 移除 0.2 时期的 `annotations.json` 规则标注 sidecar 模型）；编译基线 IntelliJ Platform **243**（IDEA Community 2024.3.7，兼容 Rider 2024.3+ / IDEA 2024.3+）；JDK 21。
> 权威口径：语言规范 [CHALK-SPEC-v0.4](../../docs/spec/CHALK-SPEC-v0.4.md)、Host 契约 [HOST-API-V1](../../docs/HOST-API-V1.md)、发布说明 RELEASE-NOTES-v0.4（原链接 `../../docs/RELEASE-NOTES-v0.4.md` 已归档）、文档总索引 [docs/README](../../docs/README.md)。
> 现行定位：四件交付物（语言规范 / 解释器 / Rider 插件 / Workbench）之一，随 CHALK 0.4 内部发布（非 1.0）。0.2 时期的规则标注 sidecar（`annotations.json`）及其研究、ADR 已归档，不再作为本插件的功能或口径依据。

## 1. 功能

| 区域 | 能力 | 对齐口径 |
|---|---|---|
| `.chalk` / `.chalkc` | 文件类型与图标、词法/语法高亮、配色设置页、括号匹配、注释、折叠、格式化与代码风格、结构视图 | 0.1 冻结语法 + 0.2 语言面（`IF / ELSE IF / ELSE`、内置函数着色）+ 0.3 字段块实参/形参 + 0.4 `VISIBLE WHEN`/`VIEWER`、限定模板名、`MACRO`、编译期 `IF`/`FOR` |
| 0.2 语言面（R3/RM-34） | 规则体条件糖 `IF / ELSE IF / ELSE`（仅 RULE 体顶层，可嵌套）；`MAX/MIN`（2 参）与 `CLAMP`（3 参）补全 | 静态校验：`CLAMP` 非 3 参 `E_SEM_ARITY`、`MAX/MIN` 元数 `E_SEM_AGG_POSITION`、显然非数值字面量 `E_TYPE_MISMATCH`（0 新错误码） |
| 0.3 / 0.4 语言面（R6/RM-64） | `APPLY` 字段块实参 `{ … }` 与模板体 `$fields` 形参；表体 `VISIBLE WHEN …` 与 `VIEWER` 关键字；限定模板名 `别名.模板名`；顶层上下文宏 `MACRO Name($p) = { … }`；模板体编译期 `IF`/`FOR`；补全新增 `MACRO` / `IF` / `FOR` | 覆盖 0.1–0.4 语法并集（并集容错解析），`Syntax040Test` 8 用例 |
| `.chalk` 语义 | 静态语义注解（未声明关系/类型/列/未绑定变量等，口径对齐 `src/sema/analyzer.js`）、符号解析、跳转声明、查找用法、重命名、代码补全 | 覆盖 TABLE/RULE/VIEW/CONSTRAINT/OPERATION/COMMAND/ENUM/TYPE/TEMPLATE |
| 工具菜单（0.2 新增） | **Tools → 用 CHALK CLI 校验当前文件**：调用仓库内 `src/cli.js validate`，在通知中展示 `valid:` 与完整诊断，并支持「定位首条诊断」跳转 | 编辑器静态检查 + Host API 完整校验互补；需要 `node` 与 CHALK 仓库根 |

## 2. 构建、测试与安装

```bash
cd plugins/rider-chalk
# JDK 21（Gradle 8.14.3 + Kotlin 2.1.21 + IntelliJ Platform Gradle Plugin 2.10.0）
JAVA_HOME="C:/Program Files/Java/jdk-21" ./gradlew test buildPlugin --console=plain
```

- 产物：`chalk-rider-0.4.0.zip`，在 Rider / IDEA 的 Settings → Plugins → Install Plugin from Disk 安装。本工作区路径含 `[` `]`，构建目录自动重定向到 `%TEMP%/chalk-rider-build/`，产物位于 `%TEMP%/chalk-rider-build/distributions/chalk-rider-0.4.0.zip`（仓库内不复制、不提交 `dist/`；正常 ASCII 路径下产物在 `build/distributions/`）。
- **路径含 `[` / `]` 时**，IntelliJ 平台测试类加载器无法从该目录加载测试类；`build.gradle.kts` 会自动把构建目录重定向到 `%TEMP%/chalk-rider-build`（纯 ASCII 路径），测试仍能通过 `chalk.repo.root` 定位真实仓库。
- 实测：`./gradlew test buildPlugin --console=plain` → **20/20 JUnit 通过**（`SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8），`BUILD SUCCESSFUL`（0.4.0 版本）；2027-01-02 清理后复跑：首次 `:test` 命中构建缓存，故 `./gradlew test --rerun-tasks` 强制重跑（`BUILD SUCCESSFUL in 46s`、14 tasks executed），XML 统计 20/20、skipped=0 failures=0 errors=0，产物 `chalk-rider-0.4.0.zip`；详见 `docs/reports/2027-01-02-验证报告.md` 第 15 项（原记录链接 `../../docs/0.2/data/round2-fix/` 已归档）。
- `node` 不在 PATH 时可设环境变量 `CHALK_NODE` 指向 `node.exe`；CLI 校验动作从当前文件向上查找含 `src/cli.js` 的仓库根。
- JUnit 测试入口：`src/test/kotlin/dev/chalk/rider/SmokeTest.kt`（词法/PSI 冒烟与插件样本）、`Syntax02Test.kt`（0.2 关键字与内置函数集合、`IF/ELSE` 解析/嵌套/非法形式、边界函数校验与补全）与 `Syntax040Test.kt`（0.3 字段块、0.4 `VISIBLE WHEN`/`VIEWER`、限定模板名、`MACRO`、编译期 `IF`/`FOR` 的解析与补全）。

## 3. 边界与不做

- **版本并集容错**：插件不做语言版本开关，按 0.1–0.4 语法并集做高亮/解析/补全（`VIEWER` 为 0.4 关键字；`VISIBLE`/`WHEN`/`MACRO`/`FOR` 是上下文词，不进入关键字表）；宿主语义校验以运行时 `--lang`（默认 0.4）为准。
- **不改冻结面**：规范 164 条款、Host API v1 21 方法、104 错误码、存档格式、`run-all --with-verify` 20 项口径全部不变；0.2/0.3/0.4 语言面沿用 104 码、0 新错误码；插件不进 `run-all`，独立用 Gradle 验证。
- **已移除旧 sidecar 模型**：0.2 时期的 `annotations.json`（规则标注 sidecar）模型、对应 JSON 校验/补全/跳转扩展、`src/main/kotlin/dev/chalk/rider/rule/` 包与 `RuleAnnotationsTest` 已删除；插件不再依赖 `com.intellij.modules.json`，仅依赖 `com.intellij.modules.platform`。规则语义由 CHALK 声明式规则自身表达（见 `docs/spec/CHALK-SPEC-v0.4.md`）。
- **不内嵌解释器、不落盘执行产物**：编辑期只做静态检查与解析；组合求值与证明由解释器（`src/`，CLI / Host API）负责。

## 4. 变更记录（摘要）

- **0.4.0**：0.3 字段块实参/形参 + 0.4 `VISIBLE WHEN`/`VIEWER`/限定模板名/`MACRO`/编译期 `IF`/`FOR`；`Syntax040Test` 8 用例；移除 0.2 `annotations.json` sidecar 模型（第二轮审计 P1-3）。
- **0.2.1**：0.2 `IF/ELSE` 条件糖与 `MAX/MIN/CLAMP` 边界函数的高亮/解析/补全/静态校验；`Syntax02Test` 10 用例。
- **0.2.0**：补齐插件注册（高亮、注解、引用、补全、折叠、格式化、注释、括号匹配、结构视图）、CLI 校验动作与 JUnit 测试。
- **0.1.0**：首个版本，CHALK 词法/语法/PSI 基础。
