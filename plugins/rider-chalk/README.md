# CHALK Language Support（JetBrains Rider / IntelliJ IDEA 插件）

> 版本 **0.4.0**（R6/RM-64，2026-12-31：补 0.3 字段块与 0.4 可见性谓词/命名空间/宏/编译期 IF/FOR 语法支持）；编译基线 IntelliJ Platform **243**（IDEA Community 2024.3.7，兼容 Rider 2024.3+ / IDEA 2024.3+）；JDK 21。
> 对应 [CHALK-0.2-PLAN](../../docs/archive/history/CHALK-0.2-PLAN.md) 的 F-7 / F-8 归属决策：**补 README、索引、JUnit 测试并打包**，作为 0.2 正式编辑器资产（不再游离）。
> 权威口径：[16-RULE-DATA-MODEL.md](../../docs/archive/superseded/2026-12-30/research/16-RULE-DATA-MODEL.md) v1（L1 规则数据模型）、[17-RULE-STATIC-DISAMBIGUATION.md](../../docs/archive/superseded/2026-12-30/research/17-RULE-STATIC-DISAMBIGUATION.md)（静态消歧）、[ADR-0024](../../docs/archive/superseded/2026-12-30/adr/0024-p6-modifier-composition-delivery.md)（留模式库 + 静态检查器，0.2 不新增语言语法）。

## 1. 功能

| 区域 | 能力 | 0.2 对齐 |
|---|---|---|
| `.chalk` / `.chalkc` | 文件类型与图标、词法/语法高亮、配色设置页、括号匹配、注释、折叠、格式化与代码风格 | 0.1 冻结语法 + 0.2 语言面（`IF / ELSE IF / ELSE`、内置函数着色）+ 0.3 字段块实参/形参 + 0.4 `VISIBLE WHEN`/`VIEWER`、限定模板名、`MACRO`、编译期 `IF`/`FOR` |
| 0.2 语言面（R3/RM-34） | 规则体条件糖 `IF / ELSE IF / ELSE`（仅 RULE 体顶层，可嵌套）；`MAX/MIN`（2 参）与 `CLAMP`（3 参）补全 | 静态校验：`CLAMP` 非 3 参 `E_SEM_ARITY`、`MAX/MIN` 元数 `E_SEM_AGG_POSITION`、显然非数值字面量 `E_TYPE_MISMATCH`（0 新错误码）；对齐 13 §3/§4 |
| `.chalk` 语义 | 静态语义注解（未声明关系/类型/列/未绑定变量等，口径对齐 `src/sema/analyzer.js`）、符号解析、跳转声明、查找用法、重命名、代码补全、结构视图 | 覆盖 TABLE/RULE/VIEW/CONSTRAINT/OPERATION/COMMAND/ENUM/TYPE/TEMPLATE |
| `annotations.json`（0.2 新增） | 规则标注 sidecar 的静态消歧检查、上下文补全、跳转/重命名同步到相邻 `.chalk` 声明 | 六类 kind（`FACT/DERIVE/MODIFY/GATE/INVARIANT/EFFECT`）、9 值 `policy`、`tier`/`tie_break`/`rank`/`stacking`/`refresh`/`lifecycle`/`ttl`/`higher_than`；对齐 `prototypes/rule-model/check.js` SD-01…SD-08/10/12 |
| 工具菜单（0.2 新增） | **Tools → 用 CHALK CLI 校验当前文件**：调用仓库内 `src/cli.js validate`，在通知中展示 `valid:` 与完整诊断，并支持「定位首条诊断」跳转 | 编辑器静态检查 + Host API 完整校验互补；需要 `node` 与 CHALK 仓库根 |

## 2. 0.2 规则标注约定

`annotations.json` 与 `system.chalk` 放在同一目录，形如：

```json
{
  "rules": {
    "main.EffectiveAtk": {
      "subject": { "target": { "kind": "Attribute", "key": "Hero.atk" } },
      "meaning": { "kind": "MODIFY" },
      "composition": { "policy": "add", "tier": 0 }
    }
  }
}
```

- `rules` 键支持 `main.<声明名>`（页名来自 `MODULE`）或裸声明名；补全优先给出 `<page>.<name>`。
- `MODIFY` 必须显式 `policy`（SD-01，不猜）；`override` 必须显式 `tie_break`（默认 `error`，D-03）；`cap(n)` 为硬上限、`ADD_STACK` 仅用于 `stacking=stack`（ADR-0024 M-03）。
- 检查发现的 `E_POLICY_CONFLICT` / `E_OVERRIDE_TIE` / `E_TIER_CYCLE` / `E_STACKING_CONFLICT` / `E_RULE_ID_DUPLICATE` / `E_LIFECYCLE_INVALID` / `E_SEM_UNDEFINED` **仅为编辑器 L2 诊断**，不进 0.1 规范 104 码与 `docs/ERROR-CODES.md`。
- 完整可复跑模式见 [prototypes/rule-model/patterns/](../../prototypes/rule-model/patterns/README.md)（`attribute` / `skill` / `state` 三套示例）。

## 3. 构建、测试与安装

```bash
cd plugins/rider-chalk
# JDK 21（Gradle 8.14.3 + Kotlin 2.1.21 + IntelliJ Platform Gradle Plugin 2.10.0）
JAVA_HOME="C:/Program Files/Java/jdk-21" ./gradlew test buildPlugin --console=plain
```

- 产物：`chalk-rider-0.4.0.zip`（在 Rider / IDEA 的 Settings → Plugins → Install Plugin from Disk 安装；本工作区因路径含 `[` `]` 自动重定向到 `%TEMP%/chalk-rider-build/distributions/`，已复制一份到 `plugins/rider-chalk/dist/` 供直接安装，该目录被 `.gitignore` 忽略）。
- **路径含 `[` / `]` 时**（如本工作区 `.../[引擎]DRPG`），IntelliJ 平台测试类加载器无法从该目录加载测试类；`build.gradle.kts` 会自动把构建目录重定向到 `%TEMP%/chalk-rider-build`（纯 ASCII 路径），测试仍能通过 `chalk.repo.root` 定位真实仓库。
- 实测：`./gradlew test buildPlugin --console=plain` → **30/30 JUnit 通过**（`RuleAnnotationsTest` 10 + `SmokeTest` 2 + `Syntax02Test` 10 + `Syntax040Test` 8），`BUILD SUCCESSFUL`（0.4.0 版本）。
- `node` 不在 PATH 时可设环境变量 `CHALK_NODE` 指向 `node.exe`；CLI 校验动作从当前文件向上查找含 `src/cli.js` 的仓库根。
- JUnit 测试入口：`src/test/kotlin/dev/chalk/rider/SmokeTest.kt`（词法/PSI 冒烟）、`RuleAnnotationsTest.kt`（L1 常量、补全上下文、0.1 解析、注解器正/负例、JSON→CHALK 引用、CLI 校验核心与真实模式库端到端）与 `Syntax02Test.kt`（0.2 关键字与内置函数集合、`IF/ELSE` 解析/嵌套/非法形式、边界函数校验、补全、迁移后插件样本）。

## 4. 边界与不做

- **版本并集容错**：插件不做语言版本开关，按 0.1–0.4 语法并集做高亮/解析/补全（`VIEWER` 为 0.4 关键字；`VISIBLE`/`WHEN`/`MACRO`/`FOR` 是上下文词，不进入关键字表）；宿主语义校验以运行时 `--lang` 为准。
- **不改 0.1 冻结面**：规范 164 条款、Host API v1 21 方法、104 错误码、存档格式、`run-all --with-verify` 20 项口径全部不变；0.2 语言面（S-06/S-07）沿用 104 码、0 新错误码；插件不进 `run-all`，独立用 Gradle 验证。
- **不落盘执行 IR、不持久化规则制品**：`annotations.json` 是 sidecar 过渡输入（ADR-0021/0022/0024；D-04 `Instance` 仍为内存态）。
- 插件提供编辑器侧静态检查与完整 CLI 校验入口；组合求值与来源解释由 `prototypes/rule-model/` 原型负责，不在 IDE 内重实现解释器。
