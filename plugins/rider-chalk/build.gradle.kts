import org.jetbrains.intellij.platform.gradle.TestFrameworkType
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("java")
    id("org.jetbrains.kotlin.jvm") version "2.1.21"
    id("org.jetbrains.intellij.platform") version "2.10.0"
}

group = "dev.chalk"
version = "0.1.0"

repositories {
    mavenCentral()
    intellijPlatform {
        defaultRepositories()
    }
}

dependencies {
    intellijPlatform {
        // 以 IntelliJ IDEA Community 2024.3 为编译基线（平台 243，与 Rider 2024.3 相同）；
        // 插件只依赖 com.intellij.modules.platform，可直接安装到 Rider 2024.3+。
        intellijIdeaCommunity("2024.3.7")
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
            <p>CHALK 语言（0.1 开发基线）的编辑器支持：面向游戏规则与规则组合的声明式领域语言。</p>
            <ul>
              <li>文件类型：<code>.chalk</code>（系统模型）与 <code>.chalkc</code>（内容包）</li>
              <li>词法与语法高亮、括号匹配、代码折叠、代码格式化、注释</li>
              <li>语法错误与常用语义检查（未声明关系、类型、列、未绑定变量等）</li>
              <li>符号解析：表、规则、视图、约束、操作、命令、枚举、类型、列、模板</li>
              <li>跳转声明、查找用法、重命名、代码补全、结构视图</li>
              <li>运行配置：调用 CHALK CLI 执行校验（validate）、预演/执行命令、解释可用性与类 SQL 查询</li>
            </ul>
        """.trimIndent()

        changeNotes = """
            <ul>
              <li>0.1.0：首个版本。CHALK 词法/语法/PSI、高亮、补全、引用解析、语义注解、格式化、折叠、结构视图、CLI 运行配置与校验输出定位。</li>
            </ul>
        """.trimIndent()
    }
}

tasks {
    test {
        useJUnit()
        testLogging {
            events("passed", "skipped", "failed")
            exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
        }
    }
}
