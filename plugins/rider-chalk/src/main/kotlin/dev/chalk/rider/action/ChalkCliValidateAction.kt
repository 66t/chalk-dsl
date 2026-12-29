package dev.chalk.rider.action

import com.intellij.notification.Notification
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationAction
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiManager
import java.io.File
import java.nio.charset.StandardCharsets
import java.util.concurrent.TimeUnit

/**
 * 工具菜单动作：调用仓库内 `src/cli.js validate` 对当前 `.chalk` / `.chalkc` 做完整 0.1 语义校验。
 *
 * 编辑器侧 `ChalkAnnotator` 只做单文件静态检查；本动作补充 Host API 的完整类型/分层/内容包校验，
 * 使 0.2 规则标注（sidecar）与 0.1 冻结语法可以一起被验证。
 */
class ChalkCliValidateAction : AnAction() {

    override fun update(e: AnActionEvent) {
        val file = currentFile(e)
        e.presentation.isEnabledAndVisible = file != null && isChalkFile(file)
    }

    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        val file = currentFile(e)
        if (file == null || !isChalkFile(file)) {
            notify(project, "CHALK 校验：未选中 .chalk / .chalkc 文件", "", NotificationType.WARNING)
            return
        }
        val pair = CliValidator.resolvePair(file)
        if (pair == null) {
            notify(project, "CHALK 校验：缺少配对文件", "需要同目录的 system.chalk 与 content.chalkc。", NotificationType.WARNING)
            return
        }
        val repo = CliValidator.findRepoRoot(pair.first)
        if (repo == null) {
            notify(project, "CHALK 校验：找不到 CHALK 仓库", "请打开 CHALK 仓库（含 src/cli.js）内的模型文件。", NotificationType.WARNING)
            return
        }
        val node = CliValidator.findNode()
        if (node == null) {
            notify(project, "CHALK 校验：找不到 node", "请确保 node 在 PATH 中，或设置 CHALK_NODE 环境变量指向 node 可执行文件。", NotificationType.WARNING)
            return
        }
        val result = CliValidator.run(CliValidator.ValidateRequest(repo, node, pair.first, pair.second))
        val title = if (result.valid) "CHALK CLI 校验通过" else "CHALK CLI 校验失败（${result.diagnostics.size} 条诊断）"
        val type = if (result.valid) NotificationType.INFORMATION else NotificationType.ERROR
        val detail = result.output.ifBlank { "（CLI 无输出，退出码 ${result.exitCode}）" }
        val first = result.diagnostics.firstOrNull()
        val notification = notify(project, title, detail, type)
        if (first != null) {
            val target = File(pair.first.parentFile, first.file)
            if (target.isFile) {
                notification.addAction(NotificationAction.createSimple("定位首条诊断") {
                    val vf = CliValidator.findVirtualFile(project, target)
                    if (vf != null) {
                        FileEditorManager.getInstance(project).openFile(vf, true)
                        val editor = FileEditorManager.getInstance(project).selectedTextEditor
                        val line = (first.line - 1).coerceAtLeast(0)
                        val document = editor?.document
                        if (document != null && line < document.lineCount) {
                            val offset = document.getLineStartOffset(line) + (first.col - 1).coerceAtLeast(0)
                                .coerceAtMost(document.getLineEndOffset(line) - document.getLineStartOffset(line))
                            editor.caretModel.moveToOffset(offset)
                            editor.scrollingModel.scrollToCaret(com.intellij.openapi.editor.ScrollType.CENTER)
                        }
                    }
                    notification.expire()
                })
            }
        }
    }

    private fun notify(project: Project, title: String, body: String, type: NotificationType): Notification {
        val group = NotificationGroupManager.getInstance().getNotificationGroup("CHALK Validation")
        val html = "<pre style='margin:0;font-family:monospace;white-space:pre-wrap'>" +
            escapeHtml(body.take(4000)) + "</pre>"
        val n = group.createNotification(title, html, type)
        n.notify(project)
        return n
    }

    private fun escapeHtml(s: String): String = s
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")

    private fun isChalkFile(file: VirtualFile): Boolean =
        file.extension.equals("chalk", ignoreCase = true) || file.extension.equals("chalkc", ignoreCase = true)

    private fun currentFile(e: AnActionEvent): VirtualFile? =
        e.getData(CommonDataKeys.VIRTUAL_FILE)
            ?: e.project?.let { FileEditorManager.getInstance(it).selectedTextEditor?.virtualFile }
}

/** CLI 调用的可测核心（不依赖 UI / IntelliJ 运行时）。 */
object CliValidator {
    data class ValidateRequest(
        val repoRoot: File,
        val nodeExecutable: String,
        val systemPath: File,
        val contentPath: File
    )

    data class Diagnostic(
        val severity: String,
        val code: String,
        val message: String,
        val file: String,
        val line: Int,
        val col: Int
    )

    data class Result(
        val exitCode: Int,
        val output: String,
        val valid: Boolean,
        val diagnostics: List<Diagnostic>
    )

    private val DIAG_RE = Regex("""\s*\[(error|warning)\]\s+(E_[A-Z0-9_]+):\s+(.*?)\s+@\s+(.+?):(\d+):(\d+)\s*$""")

    /** 从当前文件定位同目录的 (system.chalk, content.chalkc)。 */
    fun resolvePair(file: VirtualFile): Pair<File, File>? {
        val path = file.toNioPath().toFile()
        val dir = path.parentFile ?: return null
        val system = dir.listFiles()?.firstOrNull { it.name.equals("system.chalk", ignoreCase = true) }
        val content = dir.listFiles()?.firstOrNull { it.name.equals("content.chalkc", ignoreCase = true) }
        return when {
            file.extension.equals("chalkc", ignoreCase = true) && system != null -> system to path
            file.extension.equals("chalk", ignoreCase = true) && content != null -> path to content
            else -> null
        }
    }

    /** 从起始目录向上查找含 `src/cli.js` 的 CHALK 仓库根。 */
    fun findRepoRoot(start: File): File? {
        var cur: File? = start.absoluteFile
        var hops = 0
        while (cur != null && hops < 16) {
            if (File(cur, "src/cli.js").isFile) return cur
            cur = cur.parentFile
            hops++
        }
        return null
    }

    /** `node` 可执行文件：优先环境变量 CHALK_NODE，其次 PATH 中的 node。 */
    fun findNode(): String? {
        System.getenv("CHALK_NODE")?.takeIf { File(it).isFile }?.let { return it }
        val pathEnv = System.getenv("PATH") ?: return null
        for (entry in pathEnv.split(File.pathSeparator)) {
            if (entry.isBlank()) continue
            val exe = File(entry, if (System.getProperty("os.name").contains("win", ignoreCase = true)) "node.exe" else "node")
            if (exe.isFile) return exe.absolutePath
        }
        return null
    }

    fun buildArgs(req: ValidateRequest): List<String> = listOf(
        req.nodeExecutable,
        File(req.repoRoot, "src/cli.js").absolutePath,
        "validate",
        "--system", req.systemPath.absolutePath,
        "--content", req.contentPath.absolutePath,
        "--root", req.repoRoot.absolutePath
    )

    /** 解析 CLI 人类可读输出中的 `valid:` 与诊断行。 */
    fun parseOutput(output: String): Result {
        val valid = Regex("""^valid:\s*(true|false)\s*$""", RegexOption.MULTILINE)
            .find(output)?.groupValues?.get(1) == "true"
        val diags = ArrayList<Diagnostic>()
        for (line in output.lineSequence()) {
            val m = DIAG_RE.matchEntire(line) ?: continue
            diags.add(Diagnostic(m.groupValues[1], m.groupValues[2], m.groupValues[3],
                m.groupValues[4], m.groupValues[5].toIntOrNull() ?: 1, m.groupValues[6].toIntOrNull() ?: 1))
        }
        return Result(if (valid) 0 else 1, output, valid, diags)
    }

    /** 同步执行 CLI（超时 60 秒）；stdout/stderr 合并，输出上限 512 KB。 */
    fun run(req: ValidateRequest, timeoutSeconds: Long = 60): Result {
        val pb = ProcessBuilder(buildArgs(req))
            .directory(req.repoRoot)
            .redirectErrorStream(true)
        val proc = pb.start()
        val out = proc.inputStream.bufferedReader(StandardCharsets.UTF_8).use { reader ->
            val sb = StringBuilder()
            val buf = CharArray(4096)
            var limit = 512 * 1024
            while (limit > 0) {
                val n = reader.read(buf, 0, minOf(buf.size, limit))
                if (n < 0) break
                sb.append(buf, 0, n)
                limit -= n
            }
            sb.toString()
        }
        val finished = proc.waitFor(timeoutSeconds, TimeUnit.SECONDS)
        if (!finished) {
            proc.destroyForcibly()
            return Result(-1, out + "\n[CHALK] CLI 校验超时（${timeoutSeconds}s）", false, emptyList())
        }
        val parsed = parseOutput(out)
        return parsed.copy(exitCode = proc.exitValue(), valid = parsed.valid && proc.exitValue() == 0)
    }

    fun findVirtualFile(project: Project, file: File): VirtualFile? =
        com.intellij.openapi.vfs.LocalFileSystem.getInstance().findFileByIoFile(file)
}
