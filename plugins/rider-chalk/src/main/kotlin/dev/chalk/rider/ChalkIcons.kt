package dev.chalk.rider

import com.intellij.icons.AllIcons
import com.intellij.openapi.util.IconLoader
import javax.swing.Icon

/** 插件内使用的图标（SVG 位于 resources/icons）。 */
object ChalkIcons {
    @JvmField val FILE: Icon = IconLoader.getIcon("/icons/chalk.svg", ChalkIcons::class.java)
    @JvmField val CONTENT: Icon = IconLoader.getIcon("/icons/chalkc.svg", ChalkIcons::class.java)
    @JvmField val TABLE: Icon = IconLoader.getIcon("/icons/table.svg", ChalkIcons::class.java)
    @JvmField val RULE: Icon = IconLoader.getIcon("/icons/rule.svg", ChalkIcons::class.java)
    @JvmField val ACTION: Icon = IconLoader.getIcon("/icons/action.svg", ChalkIcons::class.java)
    @JvmField val VIEW: Icon = IconLoader.getIcon("/icons/view.svg", ChalkIcons::class.java)
    @JvmField val ENUM: Icon = IconLoader.getIcon("/icons/enum.svg", ChalkIcons::class.java)
    @JvmField val TYPE: Icon = IconLoader.getIcon("/icons/type.svg", ChalkIcons::class.java)
    @JvmField val TEMPLATE: Icon = IconLoader.getIcon("/icons/template.svg", ChalkIcons::class.java)
    @JvmField val COLUMN: Icon = AllIcons.Nodes.Field
    @JvmField val PARAM: Icon = AllIcons.Nodes.Parameter
    @JvmField val FUNCTION: Icon = AllIcons.Nodes.Function
}
