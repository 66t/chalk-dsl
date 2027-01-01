'use strict';

// T-60 R6 工具链与第六样本用例（2026-12-31；RM-64 / RM-65 / DEC-30）。
//   T-60-01 CLI prove 文本证明树：0.4 tictactoe Win ["X"] → proven: true + rule/fact 树形；
//           不可证 → proven: false nodes: 0；--json 仍 13 字段信封（data.proven/proof/nodes）
//   T-60-02 第六游戏样本 examples-v0.4/minesweeper：0.4 validate 汇总、SafeHidden / Near / Mine 查询、
//           open / flag / open_mine 提交 diff、claim_win 不可用、open 雷格不可用；0.3 / 0.1 版本门控
//   T-60-03 examples-v0.4/tictactoe（规则体 OR + MACRO）：0.4 validate、Win 查询、place 提交、已占位不可用；
//           0.3 对 MACRO 报 E_PARSE_UNEXPECTED
//   T-60-04 examples-v0.3/tictactoe（0.3 字段块样本）：0.3 validate、Win 查询、place 提交；0.2 字段块版本门控
//   T-60-05 插件 0.4.0（build.gradle.kts / Syntax040Test / 语法支持点 / README 30/30）与记录同步
//           （SPEC A.14…A.16、DEC-28/29/30、RELEASE-NOTES、ROADMAP、examples README、tests README）；卷 B 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const MS = 'examples-v0.4/minesweeper';
const TT04 = 'examples-v0.4/tictactoe';
const TT03 = 'examples-v0.3/tictactoe';

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}
function validate(langEnv, dir, what) {
  return cliJson(runCli(['validate', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`, '--json'], { lang: langEnv }), what || `validate ${dir}`);
}
function query(langEnv, dir, q, what) {
  return cliJson(runCli(['query', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`, '--query', q, '--json'], { lang: langEnv }), what || `query ${q}`);
}
function runCmd(langEnv, dir, cmd, args, rid) {
  return cliJson(runCli([
    'run', '--system', `${dir}/system.chalk`, '--content', `${dir}/content.chalkc`,
    '--command', cmd, '--args', JSON.stringify(args),
    '--execute', '--expected-revision', '0', '--request-id', rid, '--json',
  ], { lang: langEnv }), `run ${cmd}`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

t('T-60-01/prove-tree', 'CLI prove 文本输出证明树（proven 摘要 + rule/fact 树形节点）；不可证 nodes: 0；--json 信封 13 字段不变', () => {
  const yes = runCli([
    'prove', '--system', `${TT04}/system.chalk`, '--content', `${TT04}/content.chalkc`,
    '--relation', 'Win', '--tuple', '["X"]',
  ], { lang: '0.4' });
  assert.strictEqual(yes.status, 0, `prove 可证应退出 0: ${yes.stderr || yes.stdout.slice(0, 200)}`);
  const out = yes.stdout;
  assert.ok(/^proven: true\s+relation: Win\s+tuple: \["X"\]\s+nodes: 4$/m.test(out), `摘要行应含 proven: true / relation / tuple / nodes: 4:\n${out.slice(0, 300)}`);
  assert.ok(/rule Win \["X"\] \(#R\d+ stratum=\d+\)/.test(out), `应打印规则节点与规则号:\n${out.slice(0, 400)}`);
  assert.ok(/fact Cell \[0,0,"X"\] \[save-table\]/.test(out), `应打印事实节点与来源:\n${out.slice(0, 400)}`);
  assert.ok(out.includes('+- ') || out.includes('`- '), '应为树形连接符输出');

  const no = runCli([
    'prove', '--system', `${TT04}/system.chalk`, '--content', `${TT04}/content.chalkc`,
    '--relation', 'Win', '--tuple', '["O"]',
  ], { lang: '0.4' });
  assert.strictEqual(no.status, 0, 'prove 不可证仍应正常输出（退出 0）');
  assert.ok(/^proven: false\s+relation: Win\s+tuple: \["O"\]\s+nodes: 0$/m.test(no.stdout), `不可证摘要行应符合预期:\n${no.stdout.slice(0, 200)}`);
  assert.ok(!no.stdout.includes('rule Win'), '不可证时不应打印规则节点');

  // --json：信封仍 13 字段，data 含 proven / proof / nodes / truncated / nextCursor
  const jm = runCli([
    'prove', '--system', `${TT04}/system.chalk`, '--content', `${TT04}/content.chalkc`,
    '--relation', 'Win', '--tuple', '["X"]', '--json',
  ], { lang: '0.4' });
  const j = cliJson(jm, 'prove --json');
  assert.deepStrictEqual(Object.keys(j), ['ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase', 'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion'],
    '信封应保持 13 字段');
  assert.strictEqual(j.ok, true);
  assert.strictEqual(j.data.proven, true);
  assert.strictEqual(j.data.relation, 'Win');
  assert.strictEqual(j.data.nodes, 4);
  assert.strictEqual(j.data.truncated, false);
  assert.ok(j.data.proof && j.data.proof.kind === 'rule', 'data.proof 应为规则节点');
  assert.strictEqual(j.apiVersion, '1.0');
});

t('T-60-02/minesweeper', '第六游戏样本 examples-v0.4/minesweeper：lib grid/geo + 字段块 + MACRO + 枚举源名；查询 / 命令 / 版本门控', () => {
  const v = validate('0.4', MS);
  assert.strictEqual(v.ok, true, `0.4 validate 应通过: ${v.code || ''} ${v.message || ''}`);
  const s = v.data.summary;
  assert.strictEqual(s.languageVersion, '0.4');
  assert.strictEqual(s.enums, 2, 'CellState + Phase');
  assert.deepStrictEqual(s.tables, { static: 1, save: 3 }, 'Board 静态 + Meta/Cell/Log 存档');
  assert.strictEqual(s.rules, 9, 'Occupied/Mine/Hidden/SafeHidden/Flagged + Near 4 方向 = 9');
  assert.strictEqual(s.ruleRelations, 6);
  assert.strictEqual(s.operations, 5);
  assert.strictEqual(s.commands, 5);
  assert.deepStrictEqual(s.contentPack, { name: 'minesweeper', version: 1 });

  // 查询：SafeHidden 22（5×5 − 3 雷 = 22）、Near 四方向并集 80（25 格 × 4 方向均出界内）、Mine 3
  const safe = query('0.4', MS, 'SELECT * FROM SafeHidden ORDER BY x, y').data.rows;
  assert.strictEqual(safe.length, 22);
  assert.deepStrictEqual(safe.slice(0, 3), [[0, 1], [0, 2], [0, 3]]);
  assert.strictEqual(query('0.4', MS, 'SELECT * FROM Near').data.rows.length, 80, '四方向邻接规则并集 80 元组');
  assert.deepStrictEqual(query('0.4', MS, 'SELECT * FROM Mine ORDER BY x, y').data.rows, [[0, 0], [2, 2], [4, 4]]);

  // 安全格翻开：Cell.state Hidden→Opened、Meta.moves 0→1、Log 追加一条
  const opened = runCmd('0.4', MS, 'open', { x: 0, y: 1 }, 'ms-open');
  assert.strictEqual(opened.ok, true, `open(0,1) 应提交: ${opened.code || ''} ${opened.message || ''}`);
  assert.strictEqual(opened.data.result.status, 'committed');
  const d = opened.data.result.diff;
  const dCell = d.find(x => x.table === 'Cell');
  assert.deepStrictEqual(dCell.changed[0].key, [0, 1]);
  assert.deepStrictEqual(dCell.changed[0].changes, [{ column: 'state', before: 'Hidden', after: 'Opened' }], '枚举源名 Hidden/Opened（S-10）');
  const dMeta = d.find(x => x.table === 'Meta');
  assert.deepStrictEqual(dMeta.changed[0].changes, [{ column: 'moves', before: 0, after: 1 }]);
  assert.deepStrictEqual(d.find(x => x.table === 'Log').added, [[1, 0, 1, 'open']]);

  // 雷格 open（安全操作）不可用；雷格 open_mine 提交：phase Playing→Lost + Log "boom"
  const onMine = runCmd('0.4', MS, 'open', { x: 0, y: 0 }, 'ms-open-mine');
  assert.strictEqual(onMine.ok, false);
  assert.strictEqual(onMine.kind, 'unavailable');
  const boom = runCmd('0.4', MS, 'open_mine', { x: 2, y: 2 }, 'ms-boom');
  assert.strictEqual(boom.ok, true, `open_mine(2,2) 应提交: ${boom.code || ''}`);
  const bMeta = boom.data.result.diff.find(x => x.table === 'Meta');
  assert.deepStrictEqual(bMeta.changed[0].changes, [{ column: 'phase', before: 'Playing', after: 'Lost' }]);
  assert.deepStrictEqual(boom.data.result.diff.find(x => x.table === 'Log').added, [[1, 2, 2, 'boom']]);

  // 插旗；claim_win 仍有未翻开安全格 → unavailable
  const flag = runCmd('0.4', MS, 'flag', { x: 4, y: 4 }, 'ms-flag');
  assert.strictEqual(flag.ok, true);
  assert.deepStrictEqual(flag.data.result.diff[0].changed[0].changes, [{ column: 'state', before: 'Hidden', after: 'Flagged' }]);
  const win = runCmd('0.4', MS, 'claim_win', {}, 'ms-win');
  assert.strictEqual(win.ok, false);
  assert.strictEqual(win.kind, 'unavailable', '仍有未翻开安全格时 claim_win 不可用');

  // 版本门控：0.3 / 0.1 首个限定 APPLY → E_PARSE_EXPECTED（限定模板名需要 0.4）
  for (const lv of ['0.3', '0.1']) {
    const old = validate(lv, MS, `${lv} validate minesweeper`);
    assert.strictEqual(old.ok, false, `${lv} 应拒绝 0.4 示例`);
    assert.strictEqual(old.code, 'E_PARSE_EXPECTED');
    assert.ok(/需要语言版本 0\.4/.test(old.message || '') && /限定模板名/.test(old.message || ''), old.message);
  }
});

t('T-60-03/tictactoe-04', 'examples-v0.4/tictactoe：单条 OR 规则表达 8 条获胜线 + MACRO Free；查询 / place 提交；0.3 不识别 MACRO', () => {
  const v = validate('0.4', TT04);
  assert.strictEqual(v.ok, true, `0.4 validate 应通过: ${v.code || ''} ${v.message || ''}`);
  const s = v.data.summary;
  assert.strictEqual(s.languageVersion, '0.4');
  assert.deepStrictEqual(s.tables, { static: 1, save: 1 });
  assert.strictEqual(s.rules, 9, 'Filled 1 + Win 8 个 OR 备选脱糖为 8 条 = 9');
  assert.strictEqual(s.ruleRelations, 2);
  assert.strictEqual(s.operations, 1);
  assert.strictEqual(s.commands, 1);

  // Win：内容包 X 占 (0,0)/(1,0)/(2,0) 是第一行 → [["X"]]；O 仅两子不成立
  assert.deepStrictEqual(query('0.4', TT04, 'SELECT * FROM Win').data.rows, [['X']]);
  assert.deepStrictEqual(query('0.4', TT04, 'SELECT * FROM Win WHERE m = "O"').data.rows, []);

  // place(2,1,"O")：Cell 追加一行
  const place = runCmd('0.4', TT04, 'place', { x: 2, y: 1, m: 'O' }, 'tt04-place');
  assert.strictEqual(place.ok, true, `place 应提交: ${place.code || ''} ${place.message || ''}`);
  assert.deepStrictEqual(place.data.result.diff, [{ table: 'Cell', added: [[2, 1, 'O']], removed: [], changed: [] }]);
  assert.strictEqual(place.data.result.revisionAfter, 1);

  // 已占位 (0,0)（NOT Filled 经 MACRO 展开）→ unavailable，失败目标为展开后的 NOT Filled(x, y)
  const occ = runCmd('0.4', TT04, 'place', { x: 0, y: 0, m: 'O' }, 'tt04-occ');
  assert.strictEqual(occ.ok, false);
  assert.strictEqual(occ.kind, 'unavailable');
  assert.strictEqual(occ.data.failedStage, 'requires');
  assert.ok(/NOT Filled\(x, y\)/.test(occ.data.failedGoal || ''), `失败目标应来自宏展开: ${occ.data.failedGoal}`);

  // 0.3：顶层 MACRO 不识别 → E_PARSE_UNEXPECTED
  const old = validate('0.3', TT04, '0.3 validate tictactoe-0.4');
  assert.strictEqual(old.ok, false);
  assert.strictEqual(old.code, 'E_PARSE_UNEXPECTED');
  assert.ok(/MACRO/.test(old.message || ''), old.message);
});

t('T-60-04/tictactoe-03', 'examples-v0.3/tictactoe：字段块模板 0.3 游戏样本；0.3 查询与 place 提交；0.2 字段块形参版本门控', () => {
  const v = validate('0.3', TT03);
  assert.strictEqual(v.ok, true, `0.3 validate 应通过: ${v.code || ''} ${v.message || ''}`);
  const s = v.data.summary;
  assert.strictEqual(s.languageVersion, '0.3');
  assert.deepStrictEqual(s.tables, { static: 1, save: 1 }, 'Board 静态 + 字段块生成的 Cell 存档表');
  assert.strictEqual(s.rules, 9, 'Filled + 8 条同名 Win');
  assert.strictEqual(s.operations, 1);
  assert.strictEqual(s.commands, 1);
  assert.deepStrictEqual(s.contentPack, { name: 'tictactoe-0.3', version: 1 });

  assert.deepStrictEqual(query('0.3', TT03, 'SELECT * FROM Win').data.rows, [['X']]);
  const place = runCmd('0.3', TT03, 'place', { x: 2, y: 1, m: 'O' }, 'tt03-place');
  assert.strictEqual(place.ok, true, `0.3 place 应提交: ${place.code || ''} ${place.message || ''}`);
  assert.deepStrictEqual(place.data.result.diff, [{ table: 'Cell', added: [[2, 1, 'O']], removed: [], changed: [] }]);

  // 0.2：模板体表字段块形参 $fields → 版本门控 E_PARSE_EXPECTED（需要 0.3）
  const old = validate('0.2', TT03, '0.2 validate tictactoe-0.3');
  assert.strictEqual(old.ok, false);
  assert.strictEqual(old.code, 'E_PARSE_EXPECTED');
  assert.ok(/需要语言版本 0\.3/.test(old.message || ''), old.message);
});

t('T-60-05/toolchain-docs', 'Rider 插件 0.4.0 与记录同步：Syntax040Test / 0.3-0.4 语法支持点 / README 30/30、SPEC A.14–A.16、DEC-28/29/30、RELEASE-NOTES、ROADMAP、examples README；卷 B 逐字相等', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21);
  const codes = read('docs/ERROR-CODES.md').split(/\r?\n/).filter(l => /^\| `E_[A-Z0-9_]+` \|/.test(l));
  assert.strictEqual(codes.length, 104);
  lang.reset(); lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER']);
  lang.reset();

  // Rider 插件 0.4.0
  const gradle = read('plugins/rider-chalk/build.gradle.kts');
  assert.ok(/version\s*=\s*"0\.4\.0"/.test(gradle), 'build.gradle.kts 版本应为 0.4.0');
  const t040 = read('plugins/rider-chalk/src/test/kotlin/dev/chalk/rider/Syntax040Test.kt');
  const testFns = (t040.match(/fun test[A-Za-z0-9_]+\(/g) || []);
  assert.strictEqual(testFns.length, 8, `Syntax040Test 应有 8 个用例，实际 ${testFns.length}`);
  for (const s of ['testLexerRecognizes04ViewerKeywordAndContextWords', 'testParserAcceptsFieldBlockApplyArgAndTemplateParam',
    'testParserAcceptsVisibleWhenViewer', 'testParserAcceptsQualifiedApplyAndMacro', 'testParserAcceptsTemplateCompileIfFor',
    'testParserAcceptsRuleBodyDisjunction', 'testAnnotatorAccepts04Model', 'testCompletionOffersMacroAtTopLevelAndIfForInTemplate']) {
    assert.ok(t040.includes(s), `Syntax040Test 应含 ${s}`);
  }
  const tok = read('plugins/rider-chalk/src/main/kotlin/dev/chalk/rider/lexer/ChalkTokenTypes.kt');
  assert.ok(tok.includes('"VIEWER"'), 'ChalkTokenTypes.KEYWORDS 应含 VIEWER');
  const parserKt = read('plugins/rider-chalk/src/main/kotlin/dev/chalk/rider/parser/ChalkParser.kt');
  for (const s of ['parseMacroDecl', 'parseCompileIf', 'parseCompileFor', 'parseVisibleWhenClause', 'parseApplyFieldBlock']) {
    assert.ok(parserKt.includes(s), `ChalkParser 应含 ${s}`);
  }
  const comp = read('plugins/rider-chalk/src/main/kotlin/dev/chalk/rider/completion/ChalkCompletionContributor.kt');
  for (const s of ['"MACRO"', '"IF", "FOR"']) assert.ok(comp.includes(s), `ChalkCompletionContributor 应含 ${s}`);
  assert.ok(read('plugins/rider-chalk/src/main/kotlin/dev/chalk/rider/resolve/ChalkResolve.kt').includes('isMacroDeclared'), 'ChalkResolve 应识别 MACRO 声明');
  const pReadme = read('plugins/rider-chalk/README.md');
  for (const s of ['0.4.0', '20/20', 'Syntax040Test']) assert.ok(pReadme.includes(s), `插件 README 应含 ${s}`);

  // 记录同步
  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const s of ['S-14-01', 'S-14-02', 'S-14-03', 'S-15-01', 'S-15-02', 'S-16-01', '## A.14', '## A.15', '## A.16', 'T-58', 'T-59', 'T-60', 'lib/<topic>.chalk']) {
    assert.ok(spec.includes(s), `CHALK-SPEC-v0.4.md 应含 ${s}`);
  }
  const dec = read('docs/0.2/11-DECISIONS.md');
  for (const s of ['DEC-28', 'DEC-29', 'DEC-30', 'RM-62', 'RM-63', 'RM-64', 'RM-65', 'T-58', 'T-59', 'T-60']) {
    assert.ok(dec.includes(s), `11-DECISIONS.md 应含 ${s}`);
  }
  const rn = read('docs/RELEASE-NOTES-v0.4.md');
  for (const s of ['RM-62', 'RM-63', 'RM-64', 'RM-65', 'T-58', 'T-59', 'T-60', 'examples-v0.4/minesweeper', '0.4.0', 'Syntax040Test', 'prove', '29/29', '30/30', '20/20', '规则体析取', '受限批量写', '标准库']) {
    assert.ok(rn.includes(s), `RELEASE-NOTES-v0.4.md 应含 ${s}`);
  }
  const rm = read('docs/0.2/10-ROADMAP.md');
  for (const s of ['RM-62', 'RM-63', 'RM-64', 'RM-65', 'S-14', 'S-15', 'S-16', 'T-58', 'T-59', 'T-60', 'R6 关闭']) {
    assert.ok(rm.includes(s), `10-ROADMAP.md 应含 ${s}`);
  }

  // 示例文档
  const ex04 = read('examples-v0.4/README.md');
  for (const s of ['minesweeper', 'tictactoe', '--lang 0.4', '../../lib']) assert.ok(ex04.includes(s), `examples-v0.4/README.md 应含 ${s}`);
  const ex03 = read('examples-v0.3/README.md');
  for (const s of ['tictactoe', '字段块']) assert.ok(ex03.includes(s), `examples-v0.3/README.md 应含 ${s}`);
  assert.ok(read('tests-v0.4/README.md').includes('T-60'), 'tests-v0.4/README.md 应列 T-60');

  // 卷 B 逐字相等
  const norm = (s) => s.replace(/\r\n/g, '\n');
  const specN = norm(spec);
  const v03N = norm(read('docs/spec/CHALK-SPEC-v0.3.md'));
  const B = '<!-- BEGIN SPEC-V0.3 VERBATIM -->';
  const E = '<!-- END SPEC-V0.3 VERBATIM -->';
  const i0 = specN.indexOf(B + '\n');
  const i1 = specN.indexOf('\n' + E, i0);
  const body = specN.slice(i0 + B.length + 1, i1 + 1);
  assert.strictEqual(body, v03N, '0.4 卷 B 必须与 CHALK-SPEC-v0.3.md 逐字相等');
});

function run() {
  const results = [];
  for (const tc of TESTS) {
    lang.reset();
    try {
      tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: String(e && e.message || e).slice(0, 400) });
    } finally {
      lang.reset();
    }
  }
  return results;
}

module.exports = { run };
