import org.jetbrains.intellij.platform.gradle.TestFrameworkType
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("java")
    id("org.jetbrains.kotlin.jvm") version "2.1.21"
    id("org.jetbrains.intellij.platform") version "2.10.0"
}

group = "dev.chalk"
// 插件版本跟随 CHALK 语言能力：0.4.0 覆盖 0.1 冻结语法 + 0.2 条件糖/边界函数 + 0.3 字段块 + 0.4 可见性谓词/模板命名空间/宏/编译期 IF/FOR（并集容错解析，含规则数据模型 L1 标注支持）。
version = "0.4.0"

// 若工程所在路径含 `[` 或 `]`（URL 保留字符），IntelliJ 平台测试类加载器无法从该目录加载测试类
// （表现为 java.lang.ClassNotFoundException）。此时把构建目录改到系统临时目录下的纯 ASCII 路径；
// 正常路径下构建产物仍在惯例的 build/ 下。
if (rootDir.absolutePath.any { it == '[' || it == ']' }) {
    val asciiBuild = File(System.getProperty("java.io.tmpdir"), "chalk-rider-build")
    layout.buildDirectory.set(asciiBuild)
}

repositories {
    mavenCentral()
    intellijPlatform {
        defaultRepositories()
    }
}

dependencies {
    intellijPlatform {
        // 以 IntelliJ IDEA Community 2024.3 为编译基线（平台 243，与 Rider 2024.3 相同）；
        // 插件依赖 com.intellij.modules.platform 与内置的 com.intellij.modules.json，可安装到 Rider 2024.3+ / IDEA 2024.3+。
        intellijIdeaCommunity("2024.3.7")
        // 0.2 规则标注 sidecar（annotations.json）使用内置 JSON PSI：
        // 必须显式声明 bundled 依赖，否则 compileKotlin 与测试类加载器均看不到 com.intellij.json.psi。
        bundledPlugin("com.intellij.modules.json")
        testFramework(TestFrameworkType.Platform)
    }
    testImplementation("junit:junit:4.13.2")
}

kotlin {
    jvmToolchain(21)
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_21)
        freeCompilerArgs.add("-Xjvm-default=all")
    }
}

java {
    sourceCompatibility = JavaVersion.VERSION_21
    targetCompatibility = JavaVersion.VERSION_21
}

intellijPlatform {
    pluginConfiguration {
        id = "dev.chalk.rider"
        name = "CHALK Language Support"
        version = project.version.toString()

        ideaVersion {
            sinceBuild = "243"
            untilBuild = provider { null }
        }

        vendor {
            name = "CHALK"
        }

        description = """
            <p>CHALK 语言（0.1–0.4）的编辑器支持：面向游戏规则与规则组合的声明式领域语言。语言面 = 0.1 冻结语法 + 0.2 条件糖/边界函数 + 0.3 结构化字段块 + 0.4 表级可见性谓词（<code>VISIBLE WHEN … VIEWER</code>）、模板命名空间与限定名、目标宏 <code>MACRO</code>、编译期 <code>IF</code>/<code>FOR</code>。</p>
            <ul>
              <li>文件类型：<code>.chalk</code>（系统模型）与 <code>.chalkc</code>（内容包）</li>
              <li>词法与语法高亮（含 0.2 关键字 <code>IF</code>/<code>ELSE</code> 与内置函数着色）、括号匹配、代码折叠、代码格式化、注释</li>
              <li>0.2 语言面：规则体 <code>IF / ELSE IF / ELSE</code> 条件糖解析与分支补全；<code>MAX/MIN/CLAMP</code> 补全与静态校验（<code>CLAMP</code> 非 3 参 <code>E_SEM_ARITY</code>、<code>MAX/MIN</code> 元数 <code>E_SEM_AGG_POSITION</code>、非数值字面量 <code>E_TYPE_MISMATCH</code>）</li>
              <li>语法错误与常用语义检查（未声明关系、类型、列、未绑定变量等）</li>
              <li>符号解析：表、规则、视图、约束、操作、命令、枚举、类型、列、模板</li>
              <li>跳转声明、查找用法、重命名、代码补全、结构视图</li>
              <li>0.2 规则数据模型 L1：校验 <code>annotations.json</code> 规则标注（kind / policy / tier / tie_break / stacking / lifecycle 与 SD-01…SD-08、SD-10、SD-12 提案码），提供补全与跳转到 <code>.chalk</code> 规则声明</li>
              <li>工具菜单：调用 CHALK CLI（<code>src/cli.js validate</code>）校验当前文件并展示诊断</li>
            </ul>
        """.trimIndent()

        changeNotes = """
            <ul>
              <li>0.4.0（R6/RM-64）：对齐 0.3/0.4 语言面——0.3 字段块实参（APPLY 实参 <code>{ … }</code>）与模板体表字段块形参 <code>${'$'}fields</code>；0.4 表体 <code>VISIBLE WHEN …</code> 与 <code>VIEWER</code> 关键字/谓词解析、限定模板名 <code>别名.模板名</code>、顶层上下文宏 <code>MACRO Name(${'$'}p) = { … }</code>、模板体编译期 <code>IF</code>/<code>FOR</code>；补全新增 <code>MACRO</code> / <code>IF</code> / <code>FOR</code>；新增 <code>Syntax040Test</code>（8 用例）。</li>
              <li>0.2.1（R3/RM-34）：对齐 0.2 语言面——<code>IF / ELSE IF / ELSE</code> 条件糖（仅 RULE 体顶层，分支可嵌套）高亮/解析/补全/缩进；标量边界函数 <code>MAX/MIN</code>（2 参）与 <code>CLAMP</code>（3 参）的补全、函数着色与静态校验（<code>E_SEM_ARITY</code>/<code>E_SEM_AGG_POSITION</code>/<code>E_TYPE_MISMATCH</code>）；插件样本 <code>chalk-demo/battle</code> 按 0.2 写法通过检查；新增 <code>Syntax02Test</code>（10 用例），JUnit 22/22。</li>
              <li>0.2.0：对齐 0.2 规则数据模型 L1（<code>annotations.json</code> 规则标注校验/补全/跳转）；补全插件注册（高亮、注解、引用、补全、折叠、格式化、注释、括号匹配、结构视图）；新增 CLI 校验动作与 JUnit 测试。</li>
              <li>0.1.0：首个版本。CHALK 词法/语法/PSI、高亮、补全、引用解析、语义注解、格式化、折叠、结构视图。</li>
            </ul>
        """.trimIndent()
    }
}

tasks {
    test {
        useJUnit()
        // 构建目录可能被重定向到临时 ASCII 路径，测试仍须能定位真实仓库内的模式库与 CLI
        systemProperty("chalk.repo.root", rootDir.parentFile.parentFile.absolutePath)
        testLogging {
            events("passed", "skipped", "failed")
            exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
        }
    }
}
