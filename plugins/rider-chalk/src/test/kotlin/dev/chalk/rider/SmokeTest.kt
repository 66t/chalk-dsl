package dev.chalk.rider

import com.intellij.testFramework.fixtures.BasePlatformTestCase
import dev.chalk.rider.lexer.ChalkLexer
import dev.chalk.rider.lexer.ChalkTokenTypes

class SmokeTest : BasePlatformTestCase() {
    fun testLexerSmoke() {
        val lexer = ChalkLexer()
        lexer.start("TABLE Hero { id Int };", 0, 21, 0)
        val types = ArrayList<String>()
        while (lexer.tokenType != null) {
            types.add(lexer.tokenType!!.toString())
            lexer.advance()
        }
        assertTrue(types.contains(ChalkTokenTypes.KEYWORD.toString()))
    }

    fun testPsiSmoke() {
        val file = myFixture.configureByText("system.chalk", "TABLE Hero {\n  PRIMARY KEY(id) id Int\n}\nRULE Foo(x Int) { Hero(x, 1) }\n")
        assertNotNull(file)
        assertEquals("system.chalk", file.name)
    }
}
