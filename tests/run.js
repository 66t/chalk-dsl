#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('./helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..');
const src = (...p) => path.join(ROOT, 'src', ...p);

const { createHost, API_VERSION } = require(src('host', 'api.js'));
const { loadModel, modelSummary } = require(src('core', 'loader.js'));
const { parseSystem, parseContent, parseQuery } = require(src('core', 'parser.js'));
const { tokenize } = require(src('core', 'lexer.js'));
const { ChalkError } = require(src('core', 'diagnostics.js'));
const { analyzeQuery } = require(src('sema', 'analyzer.js'));
const { Runtime } = require(src('runtime', 'runtime.js'));
const { Rng } = require(src('runtime', 'rng.js'));
const { canonicalStringify, checksumOf } = require(src('core', 'canonical.js'));
const {
  buildSave, serializeSave, parseSave, validateSave, makeRuntimeFromSave,
} = require(src('persist', 'save.js'));
const { replaySave } = require(src('persist', 'replay.js'));

const TMP_REL = tmpRel(`r1-${process.pid}`);
const TMP_ABS = path.join(ROOT, TMP_REL);
fs.mkdirSync(TMP_ABS, { recursive: true });

let passed = 0;
let failed = 0;
let skipped = 0;
const failures = [];
let seq = 0;

function test(name, fn) {
  if (typeof fn !== 'function') {
    skipped++;
    console.log(`skip ${passed + failed + skipped} - ${name}`);
    return;
  }
  try {
    fn();
    passed++;
    console.log(`ok ${passed + failed} - ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e });
    console.log(`FAIL ${passed + failed} - ${name}`);
    console.log(`    ${e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n    ') : e}`);
  }
}

function fail(msg) { throw new Error(msg); }

function assert(cond, msg) {
  if (!cond) fail(msg || 'assertion failed');
}

function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) fail(`${msg || 'assertEq'}\n  actual:   ${a}\n  expected: ${b}`);
}

function assertCode(err, code, msg) {
  assert(err, `${msg || 'expected error'} (but no error thrown)`);
  if (code instanceof RegExp) {
    assert(code.test(err.code), `${msg || 'error code'}: got ${err.code} ${err.message}`);
  } else {
    assertEq(err.code, code, `${msg || 'error code'}: ${err.message}`);
  }
}

function hostErr(env, code, msg) {
  assert(env && env.ok === false, `${msg || 'expected Host error'} (got ok=${env && env.ok} code=${env && env.code})`);
  if (code instanceof RegExp) {
    assert(code.test(env.code), `${msg || 'Host error code'}: got ${env.code} ${env.message}`);
  } else {
    assertEq(env.code, code, `${msg || 'Host error code'}: ${env.message}`);
  }
  return env;
}

function hostOk(env, msg) {
  assert(env && env.ok === true, `${msg || 'expected Host ok'}: got ${env && env.code} ${env && env.message}`);
  return env;
}

function writeTmp(name, content) {
  const abs = path.join(TMP_ABS, name);
  fs.writeFileSync(abs, content, 'utf8');
  return `${TMP_REL}/${name}`;
}

function tmpPath(name) {
  return `${TMP_REL}/${name}`;
}

const HOST_ENVELOPE_KEYS = [
  'ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId',
  'phase', 'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion',
];

function assertEnvelope(env) {
  for (const k of HOST_ENVELOPE_KEYS) assert(Object.prototype.hasOwnProperty.call(env, k), `envelope missing ${k}`);
  assertEq(env.apiVersion, API_VERSION, 'apiVersion');
}

function newHost(options = {}) {
  return createHost(Object.assign({ rootDir: ROOT }, options));
}

function openExample(host, name, extra = {}) {
  const env = hostOk(host.invoke('workspace.open', Object.assign({
    systemPaths: [`examples/${name}/system.chalk`],
    contentPaths: [`examples/${name}/content.chalkc`],
  }, extra)), `open ${name}`);
  assertEnvelope(env);
  return env;
}

function closeWs(host, wsId) {
  if (wsId) host.invoke('workspace.close', { workspaceId: wsId });
}

function loadInline(systemSource, contentSource) {
  return loadModel({
    systemSource,
    contentSource,
    systemFile: 'inline.chalk',
    contentFile: 'inline.chalkc',
    systemVersion: '1.0',
  });
}

function inlineLoadErr(systemSource, code, contentSource) {
  let err = null;
  try { loadInline(systemSource, contentSource); }
  catch (e) { err = e; }
  assertCode(err, code, 'load inline');
  return err;
}

function openInline(host, systemSource, contentSource, extra = {}) {
  const n = ++seq;
  const sp = writeTmp(`inline-${n}.chalk`, systemSource);
  const cp = contentSource != null ? writeTmp(`inline-${n}.chalkc`, contentSource) : null;
  const input = Object.assign({ systemPaths: [sp], contentPaths: cp ? [cp] : [] }, extra);
  return host.invoke('workspace.open', input);
}

function openExampleModel(name) {
  return loadModel({
    systemSource: fs.readFileSync(path.join(ROOT, 'examples', name, 'system.chalk'), 'utf8'),
    systemFile: `examples/${name}/system.chalk`,
    contentSource: fs.readFileSync(path.join(ROOT, 'examples', name, 'content.chalkc'), 'utf8'),
    contentFile: `examples/${name}/content.chalkc`,
    systemVersion: '1.0',
  });
}

function execute(host, wsId, command, args, expectedRevision, requestId) {
  return host.invoke('command.execute', {
    workspaceId: wsId, command, args, expectedRevision, requestId,
  });
}

function query(host, wsId, text, extra = {}) {
  return host.invoke('query.run', Object.assign({ workspaceId: wsId, query: text }, extra));
}

function reChecksum(obj) {
  const body = JSON.parse(JSON.stringify(obj));
  delete body.checksum;
  return Object.assign(body, { checksum: checksumOf(body) });
}

function prngStep(state, lo, hi) {
  let s = (state + 0x6D2B79F5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const u = (t ^ (t >>> 14)) >>> 0;
  return { state: s, value: lo + (u % (hi - lo + 1)) };
}

// ============================================================================
// 1. 词法 / 解析 / 装载
// ============================================================================

test('lexer: comments, escapes, literals and spans', () => {
  const toks = tokenize('# a\n// b\n-- c\nTABLE "a\\n\\t\\"\\\\b" 42 -7 1.5 true @RED', 't.chalk');
  const kinds = toks.map(t => `${t.type}:${t.value}`);
  assert(kinds.includes('string:a\n\t"\\b'), 'string escape decoded');
  assert(kinds.includes('int:42'), 'int token');
  assert(kinds.includes('int:-7') || (toks.some(t => t.type === 'op' && t.value === '-') && toks.some(t => t.type === 'int' && t.value === 7)), 'negative int');
  assert(kinds.includes('float:1.5'), 'float token');
  assert(toks.some(t => t.type === 'kw' && t.value === 'true'), 'bool token');
  assert(toks.some(t => t.type === 'enum' && t.value === 'RED'), 'enum token');
  assert(toks.every(t => t.line >= 1 && t.col >= 1), 'spans');
  assert(toks.every(t => t.file === 't.chalk'), 'file on every token');
  // 三种行注释（# /// --）都到行尾，不产生 token，且下一 token 行号跳转
  assertEq(toks[0].type, 'kw');
  assertEq(toks[0].value, 'TABLE');
  assertEq(toks[0].line, 4, 'comment lines skipped');
  assert(!toks.some(t => t.type !== 'eof' && typeof t.value === 'string' && (t.value.includes('#') || t.value.includes('//'))), 'comments not tokenized');
  // SQL 风 -- 注释吞掉行尾：5--3 词法上为单一整数 5
  assertEq(tokenize('5--3', 't.chalk').map(t => t.type), ['int', 'eof']);
});

test('lexer errors: unexpected char, unterminated string, invalid escape, ranges, float format', () => {
  let err = null;
  try { tokenize('"abc', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_UNTERMINATED_STRING');
  err = null;
  try { tokenize('"a\\q"', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_INVALID_ESCAPE');
  err = null;
  try { tokenize('$', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_UNEXPECTED_CHAR');
  err = null;
  try { tokenize('9007199254740992', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_INTEGER_RANGE');
  err = null;
  try { tokenize('1.', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_FLOAT_FORMAT');
  err = null;
  try { tokenize('9'.repeat(400) + '.0', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_FLOAT_RANGE');
  // == / != 不在 R1 词法：'==' 拆为两个 '='，'!' 非法字符
  assertEq(tokenize('a == b', 'x.chalk').filter(t => t.type === 'op').map(t => t.value), ['=', '=']);
  err = null;
  try { tokenize('a != b', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_LEX_UNEXPECTED_CHAR');
});

test('parser: semicolons optional; functions/expressions/query parse', () => {
  const sys = `TYPE Entity
ENUM Color { RED, BLUE }
TABLE Cfg { id Int PRIMARY KEY color Color }
RULE R(x, c) { Cfg(x, c) c = @RED }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; Cfg: (1, @RED);');
  assertEq(m.tables.Cfg.columns[1].type, 'Color');
  const q = parseQuery('SELECT a.id AS id FROM Cfg a WHERE a.id >= 1 ORDER BY id DESC LIMIT 5');
  analyzeQuery(q, m);
  assertEq(q.columns[0].name, 'id');
});

test('parser errors: top-level unexpected / content non-data', () => {
  let err = null;
  try { parseSystem('SELECT 1', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_UNEXPECTED');
  err = null;
  try { parseSystem('TABLE A { x Int PRIMARY KEY', 'x.chalk'); } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_EXPECTED');
  err = null;
  try { parseContent('CONTENT PACK "p" VERSION 1; RULE X() { }', 'x.chalkc'); } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_INVALID_CONTENT');
  err = null;
  try { parseContent('TABLE A { x Int }', 'x.chalkc'); } catch (e) { err = e; }
  assertCode(err, 'E_PARSE_INVALID_CONTENT');
});

test('sema: tables require exactly one key; duplicate top-level names rejected', () => {
  inlineLoadErr('TABLE A { id Int name String }', 'E_SEM_NO_KEY');
  inlineLoadErr('TABLE A { id Int PRIMARY KEY id2 Int PRIMARY KEY }', 'E_SEM_DUPLICATE');
  inlineLoadErr('TABLE A { id Int PRIMARY KEY KEY(id) }', 'E_SEM_DUPLICATE');
  inlineLoadErr('TABLE A { id Int PRIMARY KEY }\nTABLE A { id Int PRIMARY KEY }', 'E_SEM_DUPLICATE');
});

test('sema: unknown types / enum invalid literal / rule writes table', () => {
  inlineLoadErr('TABLE A { id Nope PRIMARY KEY }', 'E_TYPE_UNKNOWN');
  inlineLoadErr('ENUM E { A }\nTABLE T { id Int PRIMARY KEY e E }', 'E_CONTENT_TYPE', 'CONTENT PACK "p" VERSION 1; T: (1, "A");');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE T(x) { T(x) }', 'E_SEM_RULE_WRITES_TABLE');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE R(x) { T(x), 1 = @NOPE }', 'E_TYPE_ENUM');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE R(x) { Ghost(x) }', 'E_SEM_UNDEFINED');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE R(x) { T(x), x = "str" }', 'E_TYPE_MISMATCH');
  inlineLoadErr('TABLE A { id Int PRIMARY KEY }\nTABLE B { id String PRIMARY KEY }\nRULE R(x) { A(x), B(x) }', 'E_TYPE_MISMATCH');
});

test('sema: content contract errors (table/arity/key)', () => {
  inlineLoadErr('TABLE T { id Int PRIMARY KEY v String }', 'E_CONTENT_TABLE', 'CONTENT PACK "p" VERSION 1; X: (1, "a");');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY v String }', 'E_CONTENT_ARITY', 'CONTENT PACK "p" VERSION 1; T: (1);');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY v String }', 'E_CONTENT_KEY', 'CONTENT PACK "p" VERSION 1; T: (1, "a"), (1, "b");');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY v String }', 'E_CONTENT_TYPE', 'CONTENT PACK "p" VERSION 1; T: (1, 2);');
});

test('sema: rule safety (unbound / unsafe negation) and unstratified / unbounded arith', () => {
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE R(x, y) { T(x) }', 'E_SEM_UNBOUND');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE R(x, y) { T(x), NOT EXISTS T(y) }', 'E_SEM_UNSAFE_NEGATION');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE A(x) { T(x), NOT B(x) }\nRULE B(x) { T(x), NOT A(x) }', 'E_SEM_UNSTRATIFIED');
  inlineLoadErr('TABLE T { id Int PRIMARY KEY }\nRULE R(x) { T(x) }\nRULE R(y) { R(x), y = x + 1 }', 'E_SEM_UNBOUNDED_ARITH');
});

test('sema: operation / command / query static errors', () => {
  const base = 'TABLE T { id Int PRIMARY KEY }\nSAVE TABLE S { id Int PRIMARY KEY v Int }\n';
  inlineLoadErr(base + 'OPERATION Op(id: Int) { EFFECTS { add T(id) } }', 'E_WRITE_STATIC');
  inlineLoadErr(base + 'OPERATION Op() { WHERE { r = RANDOM(1, 2) } EFFECTS { add S(1) } }', 'E_SEM_ARITY');
  inlineLoadErr(base + 'OPERATION Op() { EFFECTS { add S(1, RANDOM(1, 2)) } }', 'E_RANDOM_POSITION');
  inlineLoadErr(base + 'RULE R(x) { T(x), x = RANDOM(1, 2) }', 'E_RANDOM_POSITION');
  inlineLoadErr(base + 'OPERATION Op() { REQUIRES { r = RANDOM(1, 2) } EFFECTS { } }', 'E_RANDOM_POSITION');
  inlineLoadErr(base + 'OPERATION Op() { REQUIRES { T(x) } WHERE { x = 1 } EFFECTS { } }', 'E_SEM_REBIND');
  inlineLoadErr(base + 'OPERATION Op() { EFFECTS { set S(1) { v = 1, v = 2 } } }', 'E_SEM_DUPLICATE');
  inlineLoadErr(base + 'OPERATION Op() { EFFECTS { set S(1) { v = 1, nope = 2 } } }', 'E_SEM_UNDEFINED');
  inlineLoadErr(base + 'OPERATION Op() { EFFECTS { add S(1, nope) } }', 'E_SEM_UNBOUND');
  inlineLoadErr(base + 'OPERATION Op() { EFFECTS { set S(1).v = "x" } }', 'E_TYPE_MISMATCH');
  inlineLoadErr(base + 'OPERATION Op() { EFFECTS { } }\nCOMMAND c(x: Int) -> Op()', 'E_SEM_BAD_COMMAND');
  inlineLoadErr(base + 'OPERATION Op(x: Int) { EFFECTS { } }\nCOMMAND c(y: Int) -> Op(x)', 'E_SEM_BAD_COMMAND');
  const m = loadInline(base, 'CONTENT PACK "p" VERSION 1; S: ;');
  let err = null;
  try { analyzeQuery(parseQuery('SELECT id FROM T LIMIT 1'), m); } catch (e) { err = e; }
  assertCode(err, 'E_SEM_LIMIT_ORDER');
  err = null;
  try { analyzeQuery(parseQuery('SELECT RANDOM(1, 2) AS x FROM T'), m); } catch (e) { err = e; }
  assertCode(err, 'E_RANDOM_POSITION');
});

test('three example models load with expected summaries', () => {
  const buy = openExampleModel('buy-item');
  const battle = openExampleModel('battle');
  const quest = openExampleModel('quest');
  assertEq(modelSummary(buy).tables, { static: 1, save: 2 });
  assertEq(modelSummary(buy).commands, 1);
  assertEq(modelSummary(buy).operations, 1);
  assertEq(modelSummary(buy).constraints, 2);
  assertEq(modelSummary(battle).rules, 7);
  assertEq(modelSummary(battle).ruleRelations, 5);
  assertEq(modelSummary(battle).constraints, 1);
  assertEq(modelSummary(battle).operations, 3);
  assertEq(modelSummary(battle).commands, 3);
  assertEq(modelSummary(battle).strata, 2);
  assertEq(modelSummary(quest).tables, { static: 4, save: 4 });
  assertEq(modelSummary(quest).rules, 6);
  assertEq(modelSummary(quest).ruleRelations, 6);
  assertEq(modelSummary(quest).strata, 2);
  assertEq(modelSummary(quest).constraints, 3);
  assertEq(modelSummary(quest).operations, 2);
  assertEq(modelSummary(quest).commands, 2);
});

// ============================================================================
// 2. 语义求值 / 规则 / 查询
// ============================================================================

test('rules: positive recursion computes transitive closure (least fixed point)', () => {
  const sys = `
TABLE Edge { a Int b Int KEY(a, b) }
RULE Reach(a, b) { Edge(a, b) }
RULE Reach(a, b) { Reach(a, c), Edge(c, b) }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; Edge: (1,2), (2,3), (3,4);');
  const rt = new Runtime(m, { seed: 0 });
  const q = analyzeQuery(parseQuery('SELECT a, b FROM Reach ORDER BY a, b'), m);
  const res = rt.query(q);
  assert(res.ok, res.message);
  assertEq(res.data.rows, [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]);
});

test('rules: negation strata and multiple rules sharing head union', () => {
  const sys = `
TABLE A { id Int PRIMARY KEY }
TABLE B { id Int PRIMARY KEY }
RULE NotB(x) { A(x), NOT EXISTS B(x) }
RULE Both(x) { A(x) }
RULE Both(x) { B(x) }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; A: (1), (2); B: (2), (3);');
  const rt = new Runtime(m, { seed: 0 });
  const notB = rt.query(analyzeQuery(parseQuery('SELECT x FROM NotB'), m));
  assertEq(notB.data.rows, [[1]]);
  const both = rt.query(analyzeQuery(parseQuery('SELECT x FROM Both ORDER BY x'), m));
  assertEq(both.data.rows, [[1], [2], [3]]);
});

test('query: JOIN / WHERE / ORDER BY alias / DESC / LIMIT / set dedupe', () => {
  const sys = `
TABLE Item { id Int PRIMARY KEY name String price Int }
SAVE TABLE Inv { p Int item Int qty Int KEY(p, item) }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; Item: (1,"A",10),(2,"B",20),(3,"C",30); Inv: (1,1,3),(1,2,1);');
  const rt = new Runtime(m, { seed: 0 });
  const q = analyzeQuery(parseQuery('SELECT i.name AS name, v.qty AS qty FROM Inv AS v JOIN Item AS i ON v.item = i.id WHERE v.qty >= 1 ORDER BY qty DESC, name ASC LIMIT 1'), m);
  const res = rt.query(q);
  assert(res.ok, res.message);
  assertEq(res.data.rows, [['A', 3]]);
  assertEq(res.data.total, 2);
  const star = rt.query(analyzeQuery(parseQuery('SELECT * FROM Inv ORDER BY item DESC'), m));
  assertEq(star.data.rows, [[1, 2, 1], [1, 1, 3]]);
  const dup = rt.query(analyzeQuery(parseQuery('SELECT qty FROM Inv'), m));
  assertEq(dup.data.rows, [[1], [3]]);
});

test('query: empty input never evaluates row expressions; division by zero only on rows', () => {
  const sys = 'SAVE TABLE E { id Int PRIMARY KEY v Int }\nSAVE TABLE N { id Int PRIMARY KEY v Int }';
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; E: ; N: (1,0);');
  const rt = new Runtime(m, { seed: 0 });
  const empty = rt.query(analyzeQuery(parseQuery('SELECT 1 / v AS x FROM E'), m));
  assert(empty.ok, empty.message);
  assertEq(empty.data.rows, []);
  const bad = rt.query(analyzeQuery(parseQuery('SELECT 1 / v AS x FROM N'), m));
  assert(!bad.ok);
  assertEq(bad.code, 'E_EVAL_DIV_ZERO');
  assertEq(bad.phase, 'query');
});

test('query: safe arithmetic overflow and integer division truncation', () => {
  const sys = 'SAVE TABLE N { id Int PRIMARY KEY a Int b Int }';
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; N: (1, 9007199254740991, 2), (2, 7, 2);');
  const rt = new Runtime(m, { seed: 0 });
  const ok = rt.query(analyzeQuery(parseQuery('SELECT a / b AS q FROM N WHERE id = 2'), m));
  assert(ok.ok, ok.message);
  assertEq(ok.data.rows, [[3]]);
  const ov = rt.query(analyzeQuery(parseQuery('SELECT a * b AS p FROM N WHERE id = 1'), m));
  assert(!ov.ok);
  assertEq(ov.code, 'E_EVAL_OVERFLOW');
});

test('constraint: empty aggregate semantics not used; constraints violate via derivation', () => {
  const sys = `
SAVE TABLE S { id Int PRIMARY KEY v Int }
CONSTRAINT Bad { S(id, v), v < 0 }
OPERATION SetV(id: Int, v: Int) { EFFECTS { set S(id).v = v } }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; S: (1, 1);');
  const rt = new Runtime(m, { seed: 0, workspaceId: 'w', instanceId: 'i' });
  const res = rt.execute({ command: 'SetV', args: { id: 1, v: -1 }, expectedRevision: 0, requestId: 'x' });
  assert(!res.ok, 'constraint should fail');
  assertEq(res.code, 'E_INVARIANT');
  assertEq(res.data.constraint, 'Bad');
  assertEq(rt.revision, 0);
  assertEq(rt.saveTables.S, [[1, 1]]);
  assertEq(rt.actionLog.length, 0);
});

// ============================================================================
// 3. 三案例（Host API）
// ============================================================================

test('case buy-item: full verification flow (steps 1-7)', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item', { seed: 42 }).data.workspaceId;
  const t0 = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' }));
  assertEq(t0.data.rows, [[1, 1, 50]]);
  const inv0 = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' }));
  assertEq(inv0.data.rows, []);
  const owned0 = query(host, ws, 'SELECT player, item, quantity FROM Owned');
  assertEq(owned0.data.rows, []);

  const dry = hostOk(host.invoke('command.dryRun', { workspaceId: ws, command: 'buy', args: { player: 1, item: 1, quantity: 3 } }));
  assertEq(dry.data.available, true);
  assertEq(dry.data.bindings, { gold: 50, price: 10 });
  assertEq(dry.data.wouldDrawRng, false);
  assertEq(dry.revision, 0);

  const ex = hostOk(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'buy-1'));
  assertEq(ex.revision, 1);
  const r = ex.data.result;
  assertEq(r.status, 'committed');
  assertEq(r.revisionBefore, 0);
  assertEq(r.revisionAfter, 1);
  assertEq(r.diff, [
    { table: 'Inventory', added: [[1, 1, 3]], removed: [], changed: [] },
    { table: 'Player', added: [], removed: [], changed: [{ key: [1], before: [1, 1, 50], after: [1, 1, 20], changes: [{ column: 'gold', before: 50, after: 20 }] }] },
  ]);

  const un1 = execute(host, ws, 'BuyItem', { player: 1, item: 2, quantity: 1 }, 1, 'buy-2');
  assert(!un1.ok);
  assertEq(un1.kind, 'unavailable');
  assertEq(un1.revision, 1);
  assert(un1.data.failedGoal && un1.data.failedGoal.includes('gold'), `failedGoal should identify gold check: ${un1.data.failedGoal}`);
  const un2 = execute(host, ws, 'buy', { player: 1, item: 1, quantity: 0 }, 1, 'buy-3');
  assertEq(un2.kind, 'unavailable');
  assertEq(un2.revision, 1);

  const conflict = execute(host, ws, 'buy', { player: 1, item: 1, quantity: 1 }, 1, 'buy-4');
  hostErr(conflict, 'E_EFFECT_KEY_EXISTS');
  assertEq(conflict.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 20]]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows, [[1, 1, 3]]);

  const joined = query(host, ws, 'SELECT i.id AS item_id, i.name AS name, v.quantity AS quantity FROM Inventory AS v JOIN Item AS i ON v.item_id = i.id ORDER BY i.id');
  assertEq(joined.data.rows, [[1, 'Potion', 3]]);

  const savePath = tmpPath('buy-full.save.json');
  const sv = hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'buy-save', savePath }));
  assertEq(sv.data.revision, 1);
  assert(/^fnv1a:[0-9a-f]{8}$/.test(sv.data.checksum));
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp.data.steps, 1);
  assertEq(rp.data.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 20]]);
  closeWs(host, ws);
});

test('case buy-item: idempotency and stale revision', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const ex = hostOk(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'same'));
  assertEq(ex.revision, 1);
  const again = hostOk(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'same'));
  assertEq(again, ex);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 20]]);
  const stale = execute(host, ws, 'buy', { player: 1, item: 2, quantity: 1 }, 0, 'other');
  hostErr(stale, 'E_STALE_REVISION');
  assertEq(stale.revision, 1);
  closeWs(host, ws);
});

test('case battle: rules (CanUseSkill / Damage / NextTurn)', () => {
  const host = newHost();
  const ws = openExample(host, 'battle').data.workspaceId;
  const can = query(host, ws, 'SELECT actor, target, skill FROM CanUseSkill ORDER BY skill');
  assertEq(can.data.rows, [[1, 2, 1], [1, 2, 2]]);
  const dmg = query(host, ws, 'SELECT actor, target, skill, dmg FROM Damage WHERE actor <> target ORDER BY actor, target, skill');
  assertEq(dmg.data.rows, [[1, 2, 1, 43], [1, 2, 2, 33], [2, 1, 1, 29], [2, 1, 2, 19]]);
  const nt = query(host, ws, 'SELECT actor, next_actor, next_side FROM NextTurn ORDER BY actor');
  assertEq(nt.data.rows, [[1, 2, 1], [2, 1, 0]]);
  closeWs(host, ws);
});

test('case battle: step 2 unavailable in initial state', () => {
  const host = newHost();
  const ws = openExample(host, 'battle').data.workspaceId;
  const un = execute(host, ws, 'use_skill', { battle: 1, actor: 2, target: 1, skill: 2 }, 0, 'b-u2');
  assertEq(un.kind, 'unavailable');
  assert(un.data.failedGoal && un.data.failedGoal.includes('CanUseSkill'), `failedGoal=${un.data.failedGoal}`);
  assertEq(un.revision, 0);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'BattleState' })).data.rows, [[1, 1, 'ACTION', 0, 1]]);
  closeWs(host, ws);
});

test('case battle: step 5 invariant rollback leaves zero changes', () => {
  const host = newHost();
  const ws = openExample(host, 'battle', { seed: 9 }).data.workspaceId;
  const res = execute(host, ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 1 }, 0, 'b-rollback');
  hostErr(res, 'E_INVARIANT');
  assertEq(res.data.constraint, 'HpNonNegative');
  assertEq(res.revision, 0);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter' })).data.rows,
    [[1, 1, 0, 100, 30], [1, 2, 1, 40, 0]]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'BattleState' })).data.rows, [[1, 1, 'ACTION', 0, 1]]);
  const savePath = tmpPath('battle-rollback.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'b-save', savePath }));
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, savePath), 'utf8'));
  assertEq(raw.revision, 0);
  assertEq(raw.actionLog.length, 0);
  assertEq(raw.rng, { seed: 9, state: 9 });
  closeWs(host, ws);
});

test('case battle: step 1 success, step 3 unavailable, replay; skip-dead NextTurn fixture', () => {
  const host = newHost();
  const ws = openExample(host, 'battle').data.workspaceId;
  const ex = hostOk(execute(host, ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'b-1'));
  assertEq(ex.revision, 1);
  const r = ex.data.result;
  assertEq(r.diff, [
    { table: 'BattleState', added: [], removed: [], changed: [{ key: [1], before: [1, 1, 'ACTION', 0, 1], after: [1, 2, 'ACTION', 1, 2], changes: [{ column: 'turn', before: 1, after: 2 }, { column: 'active_side', before: 0, after: 1 }, { column: 'active_actor', before: 1, after: 2 }] }] },
    { table: 'PlayerCharacter', added: [], removed: [], changed: [{ key: [1, 2], before: [1, 2, 1, 40, 0], after: [1, 2, 1, 7, 0], changes: [{ column: 'hp', before: 40, after: 7 }] }] },
  ]);
  const un = execute(host, ws, 'use_skill', { battle: 1, actor: 2, target: 1, skill: 1 }, 1, 'b-3');
  assertEq(un.kind, 'unavailable');
  assert(un.data.failedGoal && un.data.failedGoal.includes('CanUseSkill'), `failedGoal=${un.data.failedGoal}`);
  assertEq(un.revision, 1);
  const savePath = tmpPath('battle-full.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'b-save', savePath }));
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp.data.steps, 1);
  assertEq(rp.data.revision, 1);
  closeWs(host, ws);

  const deadContent = `CONTENT PACK "battle" VERSION 1;
Character: (1, "Hero", 100, 30, 20, 8, 10), (2, "Slime", 40, 0, 12, 2, 5);
Skill: (1, "Fireball", 10, 25, "magic"), (2, "Slash", 0, 15, "physical");
TurnNext: (1, 1, 2), (1, 2, 1);
PlayerCharacter: (1, 1, 0, 100, 30), (1, 2, 1, 0, 0);
BattleState: (1, 1, "ACTION", 0, 1);
`;
  const wp = writeTmp('battle-dead.chalkc', deadContent);
  const w2 = hostOk(host.invoke('workspace.open', {
    systemPaths: ['examples/battle/system.chalk'], contentPaths: [wp],
  })).data.workspaceId;
  const nt = query(host, w2, 'SELECT actor, next_actor, next_side FROM NextTurn ORDER BY actor');
  assertEq(nt.data.rows, [[1, 1, 0], [2, 1, 0]]);
  const un4 = execute(host, w2, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'b-u4');
  assertEq(un4.kind, 'unavailable');
  closeWs(host, w2);
});

test('case quest: initial rules, accept, repeat unavailable, complete insufficient', () => {
  const host = newHost();
  const ws = openExample(host, 'quest').data.workspaceId;
  assertEq(query(host, ws, 'SELECT player, quest FROM CanAccept').data.rows, [[1, 1]]);
  assertEq(query(host, ws, 'SELECT player, quest, item FROM RequirementMissing').data.rows, [[1, 1, 1]]);
  assertEq(query(host, ws, 'SELECT player, quest, item FROM RequirementAbsent').data.rows, []);
  assertEq(query(host, ws, 'SELECT player, quest FROM CanComplete').data.rows, []);

  const acc = hostOk(execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'q-1'));
  assertEq(acc.revision, 1);
  assertEq(acc.data.result.diff, [{ table: 'PlayerQuest', added: [[1, 1, 'accepted', 0]], removed: [], changed: [] }]);
  const acc2 = execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 1, 'q-2');
  assertEq(acc2.kind, 'unavailable');
  const comp = execute(host, ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'q-3');
  assertEq(comp.kind, 'unavailable');
  assertEq(comp.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerQuest' })).data.rows, [[1, 1, 'accepted', 0]]);
  closeWs(host, ws);
});

test('case quest: complete success (fixture quantity=5), zero row kept, then unavailable', () => {
  const host = newHost();
  const content = `CONTENT PACK "quest" VERSION 1;
Item: (1, "Potion", 10), (2, "Sword", 100);
Quest: (1, "Potion Delivery", 1, 50, 2, 1);
QuestRequirement: (1, 1, 5);
Player: (1, 1, 50);
Inventory: (1, 1, 5);
PlayerQuest: ;
PlayerProgress: ;
`;
  const cp = writeTmp('quest-have5.chalkc', content);
  const ws = hostOk(host.invoke('workspace.open', {
    systemPaths: ['examples/quest/system.chalk'], contentPaths: [cp],
  })).data.workspaceId;
  hostOk(execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'q-a'));
  const comp = hostOk(execute(host, ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'q-c'));
  assertEq(comp.revision, 2);
  assertEq(comp.data.result.diff, [
    { table: 'Inventory', added: [[1, 2, 1]], removed: [], changed: [{ key: [1, 1], before: [1, 1, 5], after: [1, 1, 0], changes: [{ column: 'quantity', before: 5, after: 0 }] }] },
    { table: 'Player', added: [], removed: [], changed: [{ key: [1], before: [1, 1, 50], after: [1, 1, 100], changes: [{ column: 'gold', before: 50, after: 100 }] }] },
    { table: 'PlayerQuest', added: [], removed: [], changed: [{ key: [1, 1], before: [1, 1, 'accepted', 0], after: [1, 1, 'completed', 1], changes: [{ column: 'status', before: 'accepted', after: 'completed' }, { column: 'progress', before: 0, after: 1 }] }] },
  ]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows, [[1, 1, 0], [1, 2, 1]]);
  const comp2 = execute(host, ws, 'complete_quest', { player: 1, quest: 1 }, 2, 'q-c2');
  assertEq(comp2.kind, 'unavailable');
  assertEq(comp2.revision, 2);
  const savePath = tmpPath('quest-complete.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 2, requestId: 'q-save', savePath }));
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp.data.steps, 2);
  assertEq(rp.data.revision, 2);
  closeWs(host, ws);
});

test('case quest: reward item already owned -> unavailable; SingleRequirement constraint', () => {
  const host = newHost();
  const content = `CONTENT PACK "quest" VERSION 1;
Item: (1, "Potion", 10), (2, "Sword", 100);
Quest: (1, "Potion Delivery", 1, 50, 2, 1);
QuestRequirement: (1, 1, 5);
Player: (1, 1, 50);
Inventory: (1, 1, 5), (1, 2, 1);
PlayerQuest: ;
PlayerProgress: ;
`;
  const cp = writeTmp('quest-reward-owned.chalkc', content);
  const ws = hostOk(host.invoke('workspace.open', {
    systemPaths: ['examples/quest/system.chalk'], contentPaths: [cp],
  })).data.workspaceId;
  hostOk(execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'q-a'));
  const before = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows;
  const comp = execute(host, ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'q-c');
  assertEq(comp.kind, 'unavailable');
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows, before);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 50]]);
  closeWs(host, ws);

  const multi = `CONTENT PACK "quest" VERSION 1;
Item: (1, "Potion", 10), (2, "Sword", 100);
Quest: (1, "Potion Delivery", 1, 50, 2, 1);
QuestRequirement: (1, 1, 5), (1, 2, 1);
Player: (1, 1, 50);
Inventory: (1, 1, 5);
PlayerQuest: ;
PlayerProgress: ;
`;
  const mp = writeTmp('quest-multi-req.chalkc', multi);
  const opened = host.invoke('workspace.open', {
    systemPaths: ['examples/quest/system.chalk'], contentPaths: [mp],
  });
  hostErr(opened, 'E_CONTENT_INVARIANT');
  assertEq(opened.data.constraint, 'SingleRequirementPerQuest');
});

test('case quest: rollback fixture reward_qty=-1 -> E_INVARIANT and no log', () => {
  const host = newHost();
  const content = `CONTENT PACK "quest" VERSION 1;
Item: (1, "Potion", 10), (2, "Sword", 100);
Quest: (1, "Potion Delivery", 1, 50, 2, -1);
QuestRequirement: (1, 1, 5);
Player: (1, 1, 50);
Inventory: (1, 1, 5);
PlayerQuest: ;
PlayerProgress: ;
`;
  const cp = writeTmp('quest-bad-reward.chalkc', content);
  const ws = hostOk(host.invoke('workspace.open', {
    systemPaths: ['examples/quest/system.chalk'], contentPaths: [cp],
  })).data.workspaceId;
  hostOk(execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'q-a'));
  const res = execute(host, ws, 'complete_quest', { player: 1, quest: 1 }, 1, 'q-bad');
  hostErr(res, 'E_INVARIANT');
  assertEq(res.data.constraint, 'NonNegativeInventory');
  assertEq(res.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows, [[1, 1, 5]]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 50]]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerQuest' })).data.rows, [[1, 1, 'accepted', 0]]);
  const savePath = tmpPath('quest-rollback.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'q-save', savePath }));
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, savePath), 'utf8'));
  assertEq(raw.actionLog.length, 1);
  assertEq(raw.revision, 1);
  closeWs(host, ws);
});

// R5-1：三案例扩展（battle 消耗 MP / 击杀收尾；quest 前置任务 / 等级门槛）
function openCase(host, caseName, contentFile, extra = {}) {
  return hostOk(host.invoke('workspace.open', Object.assign({
    systemPaths: [`examples/${caseName}/system.chalk`],
    contentPaths: [`examples/${caseName}/${contentFile}`],
  }, extra)));
}

test('R5-1: battle fireball mp cost; kill -> advance_turn -> finish_battle (no built-in PHASE)', () => {
  const host = newHost();
  const wsMp = openCase(host, 'battle', 'content-mp.chalkc').data.workspaceId;
  const fb = hostOk(execute(host, wsMp, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 1 }, 0, 'r5-b-mp'));
  assertEq(fb.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: wsMp, name: 'PlayerCharacter' })).data.rows,
    [[1, 1, 0, 100, 20], [1, 2, 1, 7, 0]]);
  closeWs(host, wsMp);

  const ws = openCase(host, 'battle', 'content-finish.chalkc').data.workspaceId;
  const un0 = execute(host, ws, 'finish_battle', { battle: 1 }, 0, 'r5-b-f0');
  assertEq(un0.kind, 'unavailable');
  assertEq(un0.revision, 0);
  const kill = hostOk(execute(host, ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'r5-b-kill'));
  assertEq(kill.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'BattleState' })).data.rows, [[1, 2, 'ACTION', 1, 2]]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter' })).data.rows,
    [[1, 1, 0, 100, 30], [1, 2, 1, 0, 0]]);
  assertEq(query(host, ws, 'SELECT battle, active_side FROM EnemyAlive').data.rows, [[1, 1]]);
  // 阵亡者即使轮到行动也不可用（CanUseSkill 的 actor_hp > 0）
  const unDead = execute(host, ws, 'use_skill', { battle: 1, actor: 2, target: 1, skill: 2 }, 1, 'r5-b-dead');
  assertEq(unDead.kind, 'unavailable');
  assert(unDead.data.failedGoal && unDead.data.failedGoal.includes('CanUseSkill'), `failedGoal=${unDead.data.failedGoal}`);
  assertEq(unDead.revision, 1);
  const un1 = execute(host, ws, 'finish_battle', { battle: 1 }, 1, 'r5-b-f1');
  assertEq(un1.kind, 'unavailable');
  assert(un1.data.failedGoal && un1.data.failedGoal.includes('BattleOver'), `failedGoal=${un1.data.failedGoal}`);
  assertEq(un1.revision, 1);
  const adv = hostOk(execute(host, ws, 'advance_turn', { battle: 1 }, 1, 'r5-b-adv'));
  assertEq(adv.revision, 2);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'BattleState' })).data.rows, [[1, 3, 'ACTION', 0, 1]]);
  assertEq(query(host, ws, 'SELECT battle, active_side FROM BattleOver').data.rows, [[1, 0]]);
  const fin = hostOk(execute(host, ws, 'finish_battle', { battle: 1 }, 2, 'r5-b-fin'));
  assertEq(fin.revision, 3);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'BattleState' })).data.rows, [[1, 4, 'FINISHED', 0, 1]]);
  assertEq(query(host, ws, 'SELECT battle, active_side FROM BattleOver').data.rows, []);
  const savePath = tmpPath('r5-battle-finish.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 3, requestId: 'r5-b-save', savePath }));
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp.data.steps, 3);
  assertEq(rp.data.revision, 3);
  closeWs(host, ws);
});

test('R5-1: quest prereq gate unlock and level gate', () => {
  const host = newHost();
  const ws = openCase(host, 'quest', 'content-prereq.chalkc').data.workspaceId;
  assertEq(query(host, ws, 'SELECT player, quest FROM CanAccept ORDER BY quest').data.rows, [[1, 2]]);
  assertEq(query(host, ws, 'SELECT player, quest, prereq FROM PrereqMissing').data.rows, [[1, 1, 2]]);
  const blocked = execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 0, 'r5-q-1');
  assertEq(blocked.kind, 'unavailable');
  assertEq(blocked.revision, 0);
  hostOk(execute(host, ws, 'accept_quest', { player: 1, quest: 2 }, 0, 'r5-q-2'));
  const comp2 = hostOk(execute(host, ws, 'complete_quest', { player: 1, quest: 2 }, 1, 'r5-q-3'));
  assertEq(comp2.revision, 2);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 70]]);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows, [[1, 1, 1], [1, 3, 1]]);
  assertEq(query(host, ws, 'SELECT player, quest FROM CanAccept ORDER BY quest').data.rows, [[1, 1]]);
  assertEq(query(host, ws, 'SELECT player, quest, prereq FROM PrereqMissing').data.rows, []);
  hostOk(execute(host, ws, 'accept_quest', { player: 1, quest: 1 }, 2, 'r5-q-4'));
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerQuest' })).data.rows,
    [[1, 1, 'accepted', 0], [1, 2, 'completed', 1]]);
  closeWs(host, ws);

  const low = `CONTENT PACK "quest" VERSION 1;
Item: (1, "Potion", 10), (2, "Sword", 100);
Quest: (1, "Veteran", 2, 50, 2, 1);
QuestRequirement: (1, 1, 1);
QuestPrereq: ;
Player: (1, 1, 50);
Inventory: (1, 1, 1);
PlayerQuest: ;
PlayerProgress: ;
`;
  const lp = writeTmp('r5-quest-lowlevel.chalkc', low);
  const wl = hostOk(host.invoke('workspace.open', {
    systemPaths: ['examples/quest/system.chalk'], contentPaths: [lp],
  })).data.workspaceId;
  assertEq(query(host, wl, 'SELECT player, quest FROM CanAccept').data.rows, []);
  assertEq(query(host, wl, 'SELECT player, quest, prereq FROM PrereqMissing').data.rows, []);
  const lowRes = execute(host, wl, 'accept_quest', { player: 1, quest: 1 }, 0, 'r5-q-low');
  assertEq(lowRes.kind, 'unavailable');
  assert(lowRes.data.failedGoal && lowRes.data.failedGoal.includes('CanAccept'), `failedGoal=${lowRes.data.failedGoal}`);
  assertEq(lowRes.revision, 0);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: wl, name: 'PlayerQuest' })).data.rows, []);
  closeWs(host, wl);
});

// ============================================================================
// 4. RNG / 事务 / 效果错误
// ============================================================================

const RANDOM_SYS = `
TABLE Cfg { id Int PRIMARY KEY lo Int hi Int }
SAVE TABLE St { id Int PRIMARY KEY value Int rolls Int }
CONSTRAINT ValueCap { St(id, value, _), value > 100 }
OPERATION Roll(id: Int) {
  REQUIRES { St(id, _, rolls), Cfg(1, lo, hi) }
  WHERE { r = RANDOM(lo, hi) }
  EFFECTS { set St(id) { value = r, rolls = rolls + 1 } }
}
OPERATION RollBad(id: Int) {
  REQUIRES { St(id, _, rolls), Cfg(2, lo, hi) }
  WHERE { r = RANDOM(lo, hi) }
  EFFECTS { set St(id) { value = r, rolls = rolls + 1 } }
}
COMMAND roll(id: Int) -> Roll(id)
COMMAND roll_bad(id: Int) -> RollBad(id)
`;
const RANDOM_CONTENT = 'CONTENT PACK "rng" VERSION 1; Cfg: (1, 1, 10), (2, 150, 200); St: (1, 0, 0);';

test('random: deterministic mulberry32 sequence; dry-run no draw; rollback zero consumption', () => {
  const host = newHost();
  const ws = hostOk(openInline(host, RANDOM_SYS, RANDOM_CONTENT, { seed: 42 })).data.workspaceId;
  const dry = hostOk(host.invoke('command.dryRun', { workspaceId: ws, command: 'roll', args: { id: 1 } }));
  assertEq(dry.data.available, true);
  // dry-run 不执行 WHERE、不抽取，但静态报告该操作 WHERE 含 RANDOM
  assertEq(dry.data.wouldDrawRng, true);
  const dryUn = host.invoke('command.dryRun', { workspaceId: ws, command: 'roll', args: { id: 9 } });
  assertEq(dryUn.kind, 'unavailable');
  assertEq(dryUn.data.wouldDrawRng, true);
  const bad = execute(host, ws, 'roll_bad', { id: 1 }, 0, 'rng-bad');
  hostErr(bad, 'E_INVARIANT');
  assertEq(bad.revision, 0);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'St' })).data.rows, [[1, 0, 0]]);

  const expected1 = prngStep(42 >>> 0, 1, 10);
  const ex1 = hostOk(execute(host, ws, 'roll', { id: 1 }, 0, 'rng-1'));
  assertEq(ex1.revision, 1);
  assertEq(ex1.data.result.rngDraws, [{ lo: 1, hi: 10, value: expected1.value, stateAfter: expected1.state }]);
  const expected2 = prngStep(expected1.state, 1, 10);
  const ex2 = hostOk(execute(host, ws, 'roll', { id: 1 }, 1, 'rng-2'));
  assertEq(ex2.data.result.rngDraws[0], { lo: 1, hi: 10, value: expected2.value, stateAfter: expected2.state });
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'St' })).data.rows, [[1, expected2.value, 2]]);
  const savePath = tmpPath('rng.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 2, requestId: 'rng-save', savePath }));
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, savePath), 'utf8'));
  assertEq(raw.rng, { seed: 42, state: expected2.state });
  assertEq(raw.actionLog.length, 2);
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp.data.steps, 2);
  closeWs(host, ws);
});

test('effects: set/del no match, duplicate write conflict, multi-match guard', () => {
  const sys = `
SAVE TABLE S { id Int PRIMARY KEY a Int b Int }
OPERATION SetA(id: Int, v: Int) { EFFECTS { set S(id).a = v } }
OPERATION DelS(id: Int) { EFFECTS { del S(id) } }
OPERATION Twice(id: Int) { EFFECTS { set S(id).a = 1 set S(id).b = 2 } }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; S: (1, 10, 20);');
  const rt = new Runtime(m, { seed: 0, workspaceId: 'w', instanceId: 'i' });
  let r = rt.execute({ command: 'SetA', args: { id: 9, v: 1 }, expectedRevision: 0, requestId: 'e1' });
  assertEq(r.code, 'E_EFFECT_NO_MATCH');
  r = rt.execute({ command: 'DelS', args: { id: 9 }, expectedRevision: 0, requestId: 'e2' });
  assertEq(r.code, 'E_EFFECT_NO_MATCH');
  r = rt.execute({ command: 'Twice', args: { id: 1 }, expectedRevision: 0, requestId: 'e3' });
  assertEq(r.code, 'E_EFFECT_CONFLICT');
  assertEq(rt.revision, 0);
  assertEq(rt.saveTables.S, [[1, 10, 20]]);
  const m2 = loadInline(sys, 'CONTENT PACK "p" VERSION 1; S: (1, 10, 20);');
  const rt2 = new Runtime(m2, { seed: 0, workspaceId: 'w', instanceId: 'i', saveTables: { S: [[1, 10, 20], [1, 30, 40]] } });
  const multi = rt2.execute({ command: 'SetA', args: { id: 1, v: 5 }, expectedRevision: 0, requestId: 'e4' });
  assertEq(multi.code, 'E_EFFECT_MULTI_MATCH');
  const delOk = rt.execute({ command: 'DelS', args: { id: 1 }, expectedRevision: 0, requestId: 'e5' });
  assert(delOk.ok, delOk.message);
  assertEq(rt.saveTables.S, []);
});

test('transaction: args errors, unknown command, ambiguous binding, overflow/div-zero rollback', () => {
  const sys = `
TABLE A { id Int PRIMARY KEY }
SAVE TABLE S { id Int PRIMARY KEY v Int }
OPERATION Amb() { REQUIRES { A(x), S(1, cur) } WHERE { y = x + cur } EFFECTS { set S(1).v = y } }
OPERATION Mul(a: Int, b: Int) { REQUIRES { S(1, cur) } WHERE { z = a * b } EFFECTS { set S(1).v = z } }
OPERATION Div(a: Int, b: Int) { REQUIRES { S(1, cur) } WHERE { z = a / b } EFFECTS { set S(1).v = z } }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; A: (1), (2); S: (1, 5);');
  const rt = new Runtime(m, { seed: 0, workspaceId: 'w', instanceId: 'i' });
  let r = rt.execute({ command: 'Nope', args: {}, expectedRevision: 0, requestId: 't1' });
  assertEq(r.code, 'E_COMMAND_UNKNOWN');
  r = rt.execute({ command: 'Mul', args: { a: 1 }, expectedRevision: 0, requestId: 't2' });
  assertEq(r.code, 'E_ARG_MISSING');
  r = rt.execute({ command: 'Mul', args: { a: 1, b: 2, c: 3 }, expectedRevision: 0, requestId: 't3' });
  assertEq(r.code, 'E_ARG_ARITY');
  r = rt.execute({ command: 'Mul', args: { a: '1', b: 2 }, expectedRevision: 0, requestId: 't4' });
  assertEq(r.code, 'E_ARG_TYPE');
  r = rt.execute({ command: 'Mul', args: [1, 2], expectedRevision: 0, requestId: 't5' });
  assertEq(r.code, 'E_ARG_TYPE');
  r = rt.execute({ command: 'Mul', args: { a: 2, b: 3 }, requestId: 't7' });
  assertEq(r.code, 'E_ARG_MISSING');
  r = rt.execute({ command: 'Mul', args: { a: 2, b: 3 }, expectedRevision: 0 });
  assertEq(r.code, 'E_ARG_MISSING');
  r = rt.execute({ command: 'Amb', args: {}, expectedRevision: 0, requestId: 't8' });
  assertEq(r.code, 'E_AMBIGUOUS_BINDING');
  r = rt.execute({ command: 'Mul', args: { a: 9007199254740991, b: 2 }, expectedRevision: 0, requestId: 't9' });
  assertEq(r.code, 'E_EVAL_OVERFLOW');
  r = rt.execute({ command: 'Div', args: { a: 1, b: 0 }, expectedRevision: 0, requestId: 't10' });
  assertEq(r.code, 'E_EVAL_DIV_ZERO');
  assertEq(rt.revision, 0);
  assertEq(rt.saveTables.S, [[1, 5]]);
});

// ============================================================================
// 5. Host API
// ============================================================================

test('host: validate valid/invalid and open/close errors', () => {
  const host = newHost();
  const okEnv = hostOk(host.invoke('workspace.validate', {
    systemPaths: ['examples/buy-item/system.chalk'], contentPaths: ['examples/buy-item/content.chalkc'],
  }));
  assertEnvelope(okEnv);
  assertEq(okEnv.data.valid, true);
  assertEq(okEnv.data.summary.tables, { static: 1, save: 2 });

  const badSys = writeTmp('bad-system.chalk', 'TABLE A { id Int }\n');
  const bad = host.invoke('workspace.validate', { systemPaths: [badSys], contentPaths: [] });
  assert(!bad.ok);
  assertEq(bad.data.valid, false);
  assertEq(bad.code, 'E_SEM_NO_KEY');
  assert(bad.diagnostics.length === 1 && bad.diagnostics[0].line >= 1, 'diagnostic with line');
  assertEnvelope(bad);

  hostErr(host.invoke('workspace.close', { workspaceId: 'ws_nope' }), 'E_HOST_UNKNOWN_WORKSPACE');
  hostErr(host.invoke('workspace.open', { systemPaths: ['../outside.chalk'], contentPaths: [] }), 'E_HOST_PATH_OUTSIDE_WORKSPACE');
  hostErr(host.invoke('workspace.open', { systemPaths: ['examples/nope.chalk'], contentPaths: [] }), 'E_ARG_MISSING');
  hostErr(host.invoke('workspace.open', { systemPaths: [], contentPaths: [] }), 'E_ARG_MISSING');
});

test('host: objects.list/describe and pagination/cursor', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const list = hostOk(host.invoke('objects.list', { workspaceId: ws }));
  assertEnvelope(list);
  assert(list.data.items.length >= 7, 'object count');
  assertEq(list.data.items.map(x => x.kind), list.data.items.map(x => x.kind).slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  const tables = hostOk(host.invoke('objects.list', { workspaceId: ws, kinds: ['table', 'save-table'] }));
  assertEq(tables.data.items.map(x => x.name).sort(), ['Inventory', 'Item', 'Player']);
  const desc = hostOk(host.invoke('objects.describe', { workspaceId: ws, kind: 'operation', name: 'BuyItem' }));
  assertEq(desc.data.params.map(p => p.name), ['player', 'item', 'quantity']);
  assert(desc.data.requiresRefs.includes('gold') && desc.data.requiresRefs.includes('price'));
  const rel = hostOk(host.invoke('objects.describe', { workspaceId: ws, kind: 'rule', name: 'Owned' }));
  assertEq(rel.data.columns.map(c => c.type), ['Int', 'Int', 'Int']);
  const page1 = hostOk(host.invoke('objects.list', { workspaceId: ws, limit: 2 }));
  assertEq(page1.data.items.length, 2);
  assertEq(page1.truncated, true);
  assert(typeof page1.nextCursor === 'string' && page1.nextCursor.length > 0);
  const page2 = hostOk(host.invoke('objects.list', { workspaceId: ws, limit: 2, cursor: page1.nextCursor }));
  assertEq(page2.data.items.length, 2);
  const stale = host.invoke('objects.list', { workspaceId: ws, limit: 2, cursor: 'not-a-cursor' });
  hostErr(stale, 'E_HOST_STALE_CURSOR');
  hostErr(host.invoke('objects.describe', { workspaceId: ws, kind: 'operation', name: 'Nope' }), 'E_SEM_UNDEFINED');
  closeWs(host, ws);
});

test('host: table.read filter/order/projection/pagination and validation', () => {
  const host = newHost();
  const ws = openExample(host, 'battle').data.workspaceId;
  const filtered = hostOk(host.invoke('table.read', {
    workspaceId: ws, name: 'PlayerCharacter',
    filter: { column: 'hp', op: '>=', value: 40 },
    orderBy: [{ column: 'hp', dir: 'desc' }],
    columns: ['actor_id', 'hp'],
  }));
  assertEq(filtered.data.columns.map(c => c.name), ['actor_id', 'hp']);
  assertEq(filtered.data.rows, [[1, 100], [2, 40]]);
  const compound = hostOk(host.invoke('table.read', {
    workspaceId: ws, name: 'PlayerCharacter',
    filter: { and: [{ column: 'side', op: '=', value: 1 }, { column: 'actor_id', op: 'IN', value: [2, 3] }] },
  }));
  assertEq(compound.data.rows, [[1, 2, 1, 40, 0]]);
  const page = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', limit: 1 }));
  assertEq(page.data.rows.length, 1);
  assertEq(page.truncated, true);
  assertEq(page.data.total, 2);
  const page2 = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', limit: 1, cursor: page.nextCursor }));
  assertEq(page2.data.rows.length, 1);
  assertEq(page2.truncated, false);
  assertEq(page2.nextCursor, null);
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', filter: { column: 'nope', op: '=', value: 1 } }), 'E_ARG_TYPE');
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', filter: { column: 'hp', op: '=', value: 'x' } }), 'E_ARG_TYPE');
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'Nope' }), 'E_SEM_UNDEFINED');
  const rel = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Damage' }));
  assertEq(rel.data.kind, 'relation');
  assertEq(rel.data.total, 8);
  const cursor = page.nextCursor;
  hostOk(execute(host, ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'cur-write'));
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', limit: 1, cursor }), 'E_HOST_STALE_CURSOR');
  closeWs(host, ws);
});

test('host: query.run errors, pagination, phase=query', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const q = query(host, ws, 'SELECT id, name FROM Item ORDER BY id', { limit: 1 });
  assertEnvelope(q);
  assertEq(q.data.rows, [[1, 'Potion']]);
  assertEq(q.data.total, 2);
  assertEq(q.truncated, true);
  const q2 = query(host, ws, 'SELECT id, name FROM Item ORDER BY id', { limit: 1, cursor: q.nextCursor });
  assertEq(q2.data.rows, [[2, 'Sword']]);
  const badCol = query(host, ws, 'SELECT nope FROM Item');
  hostErr(badCol, 'E_SEM_UNDEFINED');
  assertEq(badCol.phase, 'query');
  const lim = query(host, ws, 'SELECT id FROM Item LIMIT 1');
  hostErr(lim, 'E_SEM_LIMIT_ORDER');
  const parseErr = query(host, ws, 'SELECT FROM');
  hostErr(parseErr, 'E_PARSE_UNEXPECTED');
  assertEq(parseErr.phase, 'query');
  closeWs(host, ws);
});

test('host: command dryRun/unavailable/explainUnavailable', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const dry = host.invoke('command.dryRun', {
    workspaceId: ws, command: 'buy', args: { player: 1, item: 2, quantity: 1 },
  });
  hostErr(dry, 'UNAVAILABLE');
  assertEq(dry.kind, 'unavailable');
  assertEq(dry.data.available, false);
  assert(dry.data.failedGoal && dry.data.failedGoal.includes('gold'));
  const ex = host.invoke('analyze.explainUnavailable', {
    workspaceId: ws, command: 'buy', args: { player: 1, item: 2, quantity: 1 },
  });
  assertEq(ex.ok, false);
  assertEq(ex.kind, 'unavailable');
  assertEq(ex.data.available, false);
  assert(ex.data.failedGoal && ex.data.failedGoal.includes('gold'));
  const exOk = hostOk(host.invoke('analyze.explainUnavailable', {
    workspaceId: ws, command: 'buy', args: { player: 1, item: 1, quantity: 1 },
  }));
  assertEq(exOk.data.available, true);
  closeWs(host, ws);
});

test('host: read-only mode permits open/query/dryRun but denies writes', () => {
  const host = newHost({ allowWrite: false });
  const opened = openExample(host, 'buy-item');
  const ws = opened.data.workspaceId;
  hostOk(query(host, ws, 'SELECT id FROM Item ORDER BY id'));
  hostOk(host.invoke('command.dryRun', { workspaceId: ws, command: 'buy', args: { player: 1, item: 1, quantity: 1 } }));
  hostErr(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 1 }, 0, 'ro'), 'E_PERMISSION_DENIED');
  hostErr(host.invoke('save.save', {
    workspaceId: ws, expectedRevision: 0, requestId: 'ro-save', savePath: tmpPath('ro.save.json'),
  }), 'E_PERMISSION_DENIED');
  hostErr(host.invoke('save.load', {
    workspaceId: ws, savePath: tmpPath('no.save.json'), expectedRevision: 0, requestId: 'ro-load',
  }), 'E_PERMISSION_DENIED');
  closeWs(host, ws);
});

test('host: save.save / save.load preserve revision, change instanceId, no log append', () => {
  const host = newHost();
  const ws = openExample(host, 'battle').data.workspaceId;
  const ex = hostOk(execute(host, ws, 'use_skill', { battle: 1, actor: 1, target: 2, skill: 2 }, 0, 'bl-1'));
  assertEq(ex.revision, 1);
  const cursor = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', limit: 1 }));
  assert(cursor.nextCursor, 'expected cursor');
  const savePath = tmpPath('battle-load.save.json');
  const sv = hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'bl-save', savePath }));
  assertEq(sv.data.savePath, savePath);
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, savePath), 'utf8'));
  assertEq(raw.format, 'chalk-save');
  assertEq(raw.formatVersion, 1);
  assertEq(raw.languageVersion, '0.9-r1');
  assert(!raw.phase, 'no phase field');
  assert(!raw.tables.Character && !raw.tables.Skill && !raw.tables.TurnNext, 'no static tables in save');

  const beforeInst = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter' }));
  const loaded = hostOk(host.invoke('save.load', {
    workspaceId: ws, savePath, expectedRevision: 1, requestId: 'bl-load',
  }));
  assertEq(loaded.revision, 1);
  assert(loaded.data.instanceId !== 'inst_1', 'instanceId changed');
  assertEq(loaded.data.summary.actionLogCount, 1);
  assertEq(loaded.revision, 1, 'save.load preserves revision');
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'PlayerCharacter', limit: 1, cursor: cursor.nextCursor }), 'E_HOST_STALE_CURSOR');

  // 下一次命令从存档 revision 继续 +1；动作日志追加到 2 条
  const ex2 = hostOk(execute(host, ws, 'use_skill', { battle: 1, actor: 2, target: 1, skill: 2 }, 1, 'bl-2'));
  assertEq(ex2.revision, 2);
  const savePath2 = tmpPath('battle-load2.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 2, requestId: 'bl-save2', savePath: savePath2 }));
  const raw2 = JSON.parse(fs.readFileSync(path.join(ROOT, savePath2), 'utf8'));
  assertEq(raw2.actionLog.length, 2);
  assertEq(raw2.revision, 2);
  hostErr(host.invoke('save.load', { workspaceId: ws, savePath, requestId: 'bl-load-missing' }), 'E_ARG_MISSING');
  hostErr(host.invoke('save.load', { workspaceId: ws, savePath, expectedRevision: 1, requestId: 'bl-load-stale' }), 'E_STALE_REVISION');
  closeWs(host, ws);
  assert(beforeInst.ok, 'pre-load table read ok');
});

test('host: save paths confined to workspace; save args required; save output deterministic/idempotent', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  hostErr(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, savePath: tmpPath('a.json') }), 'E_ARG_MISSING');
  hostErr(host.invoke('save.save', { workspaceId: ws, requestId: 's', savePath: tmpPath('a.json') }), 'E_ARG_MISSING');
  hostErr(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 's', savePath: tmpPath('a.json') }), 'E_STALE_REVISION');
  hostErr(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 's', savePath: '../escape.save.json' }), 'E_HOST_PATH_OUTSIDE_WORKSPACE');
  const p = tmpPath('idem.save.json');
  const s1 = hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'idem', savePath: p }));
  const s2 = hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'idem', savePath: p }));
  assertEq(s2, s1);
  assertEq(s1.data.revision, 0);
  assertEq(s1.revision, 0);
  closeWs(host, ws);
});

test('host: replay empty log and save.replay does not mutate active workspace', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const savePath = tmpPath('empty-log.save.json');
  hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'e-save', savePath }));
  const rp = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp.data.steps, 0);
  assertEq(rp.data.revision, 0);
  hostOk(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'after'));
  const rp2 = hostOk(host.invoke('save.replay', { workspaceId: ws, savePath }));
  assertEq(rp2.data.steps, 0);
  assertEq(rp2.revision, 1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 20]]);
  closeWs(host, ws);
});

// ============================================================================
// 6. 存档契约 / 校验和 / 重放不一致
// ============================================================================

test('save: format/checksum/contract/invariant errors', () => {
  const m = openExampleModel('buy-item');
  const rt = new Runtime(m, { seed: 5, systemVersion: '1.0' });
  assert(rt.execute({ command: 'buy', args: { player: 1, item: 1, quantity: 3 }, expectedRevision: 0, requestId: 'sv-1' }).ok);
  const base = buildSave(m, rt);
  const opts = { systemVersion: '1.0' };

  let err = null;
  try { parseSave('{bad'); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_FORMAT');
  err = null;
  try { validateSave(m, reChecksum(Object.assign({}, base, { formatVersion: 2 })), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_FORMAT');

  const tampered = JSON.parse(JSON.stringify(base));
  tampered.revision = 99;
  err = null;
  try { validateSave(m, tampered, opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CHECKSUM');

  err = null;
  try { validateSave(m, reChecksum(Object.assign({}, base, { extra: 1 })), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');

  const withStatic = JSON.parse(JSON.stringify(base));
  withStatic.tables.Item = [[1, 'Potion', 10]];
  err = null;
  try { validateSave(m, reChecksum(withStatic), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');

  const badType = JSON.parse(JSON.stringify(base));
  badType.tables.Player[0][2] = '20';
  err = null;
  try { validateSave(m, reChecksum(badType), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');

  const dupKey = JSON.parse(JSON.stringify(base));
  dupKey.tables.Player.push([1, 2, 70]);
  err = null;
  try { validateSave(m, reChecksum(dupKey), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');

  const negGold = JSON.parse(JSON.stringify(base));
  negGold.tables.Player[0][2] = -5;
  err = null;
  try { validateSave(m, reChecksum(negGold), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_INVARIANT');

  const noDiff = JSON.parse(JSON.stringify(base));
  delete noDiff.actionLog[0].diff;
  err = null;
  try { validateSave(m, reChecksum(noDiff), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');

  const brokenChain = JSON.parse(JSON.stringify(base));
  brokenChain.revision = 2;
  err = null;
  try { validateSave(m, reChecksum(brokenChain), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');

  const wrongContent = JSON.parse(JSON.stringify(base));
  wrongContent.contentPack = { name: 'other', version: 1 };
  err = null;
  try { validateSave(m, reChecksum(wrongContent), opts); } catch (e) { err = e; }
  assertCode(err, 'E_SAVE_CONTRACT');
});

test('replay: tampered tables/args/diff -> E_SAVE_REPLAY_MISMATCH at first step', () => {
  const m = openExampleModel('buy-item');
  const rt = new Runtime(m, { seed: 5, systemVersion: '1.0' });
  assert(rt.execute({ command: 'buy', args: { player: 1, item: 1, quantity: 3 }, expectedRevision: 0, requestId: 'rp-1' }).ok);
  const base = buildSave(m, rt);

  const targetTamper = JSON.parse(JSON.stringify(base));
  targetTamper.tables.Player[0][2] = 999;
  const res1 = replaySave(m, reChecksum(targetTamper));
  assertEq(res1.code, 'E_SAVE_REPLAY_MISMATCH');
  assertEq(res1.data.reason, 'final-save-tables');
  assertEq(res1.data.step, 1);

  const argsTamper = JSON.parse(JSON.stringify(base));
  argsTamper.actionLog[0].args.quantity = 2;
  const res2 = replaySave(m, reChecksum(argsTamper));
  assertEq(res2.code, 'E_SAVE_REPLAY_MISMATCH');
  assertEq(res2.data.step, 1);
  assert(res2.data.reason !== 'final-save-tables', `expected per-step mismatch, got ${res2.data.reason}`);

  const diffTamper = JSON.parse(JSON.stringify(base));
  diffTamper.actionLog[0].diff[0].added[0] = [1, 1, 9];
  const res3 = replaySave(m, reChecksum(diffTamper));
  assertEq(res3.code, 'E_SAVE_REPLAY_MISMATCH');
  assertEq(res3.data.reason, 'save-tables');
  assertEq(res3.data.step, 1);

  const rngTamper = JSON.parse(JSON.stringify(base));
  rngTamper.actionLog[0].rngDraws = [{ lo: 1, hi: 2, value: 1, stateAfter: 1 }];
  const res4 = replaySave(m, reChecksum(rngTamper));
  assertEq(res4.code, 'E_SAVE_REPLAY_MISMATCH');
  assertEq(res4.data.reason, 'rng-draws');

  // Host 层返回 ok:false + E_SAVE_REPLAY_MISMATCH
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const p = tmpPath('tampered-target.save.json');
  fs.writeFileSync(path.join(ROOT, p), serializeSave(reChecksum(targetTamper)), 'utf8');
  const env = host.invoke('save.replay', { workspaceId: ws, savePath: p });
  hostErr(env, 'E_SAVE_REPLAY_MISMATCH');
  assertEq(env.phase, 'save');
  closeWs(host, ws);
});

test('save: makeRuntimeFromSave restores seed/state/revision/log', () => {
  const m = openExampleModel('buy-item');
  const rt = new Runtime(m, { seed: 5, systemVersion: '1.0' });
  assert(rt.execute({ command: 'buy', args: { player: 1, item: 1, quantity: 3 }, expectedRevision: 0, requestId: 'mk-1' }).ok);
  const save = buildSave(m, rt);
  const rt2 = makeRuntimeFromSave(m, save, { workspaceId: 'w', instanceId: 'i2' });
  assertEq(rt2.revision, 1);
  assertEq(rt2.rng.seed, 5);
  assertEq(rt2.actionLog.length, 1);
  assertEq(rt2.saveTables.Player, [[1, 1, 20]]);
  assertEq(rt2.instanceId, 'i2');
  const q = rt2.query(analyzeQuery(parseQuery('SELECT player, item, quantity FROM Owned'), m));
  assertEq(q.data.rows, [[1, 1, 3]]);
});

// ============================================================================
// 6b. R1 返工回归（审查 A01–A12）
// ============================================================================

test('rework A01: set 更新键列静态拒绝；del+add 改键合法且存档可校验', () => {
  const bad = [
    'TYPE T;',
    'TABLE Item { id Int PRIMARY KEY name String }',
    'SAVE TABLE Inv { player_id Int item_id Int qty Int KEY(player_id, item_id) }',
    'RULE R(player_id, item_id, qty) { Inv(player_id, item_id, qty) }',
    'OPERATION Move(from_p: Int, item: Int, to_p: Int) {',
    '  REQUIRES { Inv(from_p, item, q) }',
    '  EFFECTS { set Inv(from_p, item).player_id = to_p }',
    '}',
  ].join('\n');
  inlineLoadErr(bad, 'E_SEM_KEY_UPDATE');
  const badTableForm = bad.replace('set Inv(from_p, item).player_id = to_p', 'set Inv(from_p, item) { player_id = to_p, qty = 1 }');
  inlineLoadErr(badTableForm, 'E_SEM_KEY_UPDATE');

  const ok = [
    'TYPE T;',
    'TABLE Item { id Int PRIMARY KEY name String }',
    'SAVE TABLE Inv { player_id Int item_id Int qty Int KEY(player_id, item_id) }',
    'RULE R(player_id, item_id, qty) { Inv(player_id, item_id, qty) }',
    'OPERATION Move(from_p: Int, item: Int, to_p: Int) {',
    '  REQUIRES { Inv(from_p, item, q) }',
    '  EFFECTS { del Inv(from_p, item), add Inv(to_p, item, q) }',
    '}',
  ].join('\n');
  const content = 'CONTENT PACK "c" VERSION 1;\nItem: (1, "A");\nInv: (1, 2, 5);\n';
  const m = loadInline(ok, content);
  const rt = new Runtime(m, { seed: 1, systemVersion: '1.0' });
  const res = rt.execute({ command: 'Move', args: { from_p: 1, item: 2, to_p: 3 }, expectedRevision: 0, requestId: 'a01-1' });
  assert(res.ok, res.message);
  assertEq(res.data.status, 'committed');
  assertEq(rt.saveTables.Inv, [[3, 2, 5]]);
  const save = buildSave(m, rt);
  const v = validateSave(m, save, { systemVersion: '1.0' });
  assertEq(v.checksum, save.checksum);
  assertEq(buildSave(m, rt).checksum, save.checksum);
});

test('rework A02: 规则/约束目标顺序不改变赋值与比较语义；赋值不得覆盖已绑定变量', () => {
  const sys = [
    'TYPE E;',
    'TABLE T { x Int PRIMARY KEY }',
    'TABLE U { x Int PRIMARY KEY z Int }',
    'SAVE TABLE S { id Int PRIMARY KEY v Int }',
    'RULE R1(x, z) { T(x), y = x, U(y, z) }',
    'RULE R2(x, z) { T(x), U(y, z), y = x }',
    'RULE R3(x, z) { y = x, T(x), U(y, z) }',
    'RULE R4(x, z) { U(y, z), y = x, T(x) }',
    'TABLE N { id Int PRIMARY KEY }',
    'RULE Chain(id, a, b) { N(id), b = a * 2, a = id + 1 }',
    'RULE Chain2(id, a, b) { N(id), a = id + 1, b = a * 2 }',
    'CONSTRAINT C1 { S(id, v), v = id }',
    'CONSTRAINT C2 { v = id, S(id, v) }',
    'OPERATION SetV(id: Int, v: Int) { REQUIRE { S(id, _) } EFFECTS { set S(id).v = v } }',
  ].join('\n').replace('REQUIRE {', 'REQUIRES {');
  const content = 'CONTENT PACK "c" VERSION 1;\nT: (1), (2);\nU: (1, 10), (2, 20), (3, 30);\nS: (1, 1), (2, 2);\nN: (1), (2);\n';
  const m = loadInline(sys, content);
  const rt = new Runtime(m, { seed: 1, systemVersion: '1.0' });
  for (const rel of ['R1', 'R2', 'R3', 'R4']) {
    const q = rt.query(analyzeQuery(parseQuery(`SELECT x, z FROM ${rel} ORDER BY x`), m));
    assertEq(q.data.rows, [[1, 10], [2, 20]], rel);
  }
  const qc = rt.query(analyzeQuery(parseQuery('SELECT id, a, b FROM Chain ORDER BY id'), m));
  assertEq(qc.data.rows, [[1, 2, 4], [2, 3, 6]]);
  const qc2 = rt.query(analyzeQuery(parseQuery('SELECT id, a, b FROM Chain2 ORDER BY id'), m));
  assertEq(qc2.data.rows, [[1, 2, 4], [2, 3, 6]]);
  // 两条约束在初始化时均成立（S 行 v = id）
  const bad = rt.execute({ command: 'SetV', args: { id: 1, v: 2 }, expectedRevision: 0, requestId: 'a02-1' });
  assertEq(bad.ok, false);
  assertEq(bad.code, 'E_INVARIANT');
  assertEq(rt.revision, 0);
  assertEq(rt.saveTables.S, [[1, 1], [2, 2]]);

  // 赋值左值已被更早的正原子绑定 → 变成相等比较，不得“覆盖”
  const sys2 = [
    'TYPE T;',
    'TABLE N { id Int PRIMARY KEY }',
    'RULE Over(id) { N(id), id = 99 }',
    'RULE Over2(id) { id = 99, N(id) }',
    'RULE Over3(id, y) { N(id), y = id + 1, y = id }',
  ].join('\n');
  const m2 = loadInline(sys2, 'CONTENT PACK "c" VERSION 1;\nN: (1), (2);\n');
  const rt2 = new Runtime(m2, { seed: 1, systemVersion: '1.0' });
  assertEq(rt2.query(analyzeQuery(parseQuery('SELECT id FROM Over'), m2)).data.rows, []);
  assertEq(rt2.query(analyzeQuery(parseQuery('SELECT id FROM Over2'), m2)).data.rows, []);
  assertEq(rt2.query(analyzeQuery(parseQuery('SELECT id FROM Over3'), m2)).data.rows, []);
});

test('rework A03: 跨 CONTENT 块重复键报 E_CONTENT_KEY；分块无重复可装载', () => {
  const sys = 'TYPE T;\nTABLE S { id Int PRIMARY KEY v Int }';
  inlineLoadErr(sys + '\n', 'E_CONTENT_KEY', 'CONTENT PACK "c" VERSION 1;\nS: (1, 10);\nS: (1, 20);\n');
  const m = loadInline(sys, 'CONTENT PACK "c" VERSION 1;\nS: (1, 10);\nS: (2, 20);\n');
  const rt = new Runtime(m, { seed: 1, systemVersion: '1.0' });
  const res = rt.query(analyzeQuery(parseQuery('SELECT id, v FROM S ORDER BY id'), m));
  assertEq(res.data.rows, [[1, 10], [2, 20]]);
});

test('rework A04: 否定目标写在正原子之前仍按绑定后检查；真正不安全否定报 E_SEM_UNSAFE_NEGATION', () => {
  const sys = [
    'TYPE T;',
    'TABLE A { x Int PRIMARY KEY }',
    'TABLE B { x Int PRIMARY KEY }',
    'RULE R(x) { NOT B(x), A(x) }',
    'RULE S(x) { A(x), NOT B(x) }',
    'RULE T2(x) { NOT EXISTS B(x), A(x) }',
  ].join('\n');
  const m = loadInline(sys, 'CONTENT PACK "c" VERSION 1;\nA: (1), (2);\nB: (2);\n');
  const rt = new Runtime(m, { seed: 1, systemVersion: '1.0' });
  for (const rel of ['R', 'S', 'T2']) {
    assertEq(rt.query(analyzeQuery(parseQuery(`SELECT x FROM ${rel} ORDER BY x`), m)).data.rows, [[1]], rel);
  }
  const bad = [
    'TYPE T;',
    'TABLE A { x Int PRIMARY KEY }',
    'TABLE B { x Int PRIMARY KEY }',
    'RULE Bad(x) { NOT B(y), A(x) }',
  ].join('\n');
  inlineLoadErr(bad, 'E_SEM_UNSAFE_NEGATION');
  const bad2 = bad.replace('NOT B(y), A(x)', 'A(x), x = y, NOT B(y)');
  inlineLoadErr(bad2, 'E_SEM_UNBOUND');
});

test('rework A05: 长规则依赖链类型推导不受 16 轮上限影响', () => {
  const lines = ['TYPE E;', 'TABLE Base { x Int PRIMARY KEY }'];
  lines.push('RULE R0(x) { Base(x) }');
  for (let i = 1; i <= 24; i++) lines.push(`RULE R${i}(x) { R${i - 1}(x) }`);
  // 反向书写：R24 在前，确保推导顺序不依赖声明顺序
  lines.unshift(lines.pop());
  const m = loadInline(lines.join('\n'), 'CONTENT PACK "c" VERSION 1;\nBase: (1), (2);\n');
  assertEq(m.ruleGroups.R24.columns[0].type, 'Int');
  const rt = new Runtime(m, { seed: 0 });
  const q = rt.query(analyzeQuery(parseQuery('SELECT x FROM R24 ORDER BY x'), m));
  assertEq(q.data.rows, [[1], [2]]);
});

test('rework A06/A07: 大小比较仅数值（String/Bool 仅 =/<>）；==/!= 不属于 R1', () => {
  const base = 'TYPE E;\nTABLE T { id Int PRIMARY KEY s String b Bool }';
  const content = 'CONTENT PACK "c" VERSION 1;\nT: (1, "a", true), (2, "b", false);';
  const m = loadInline(base, content);
  const codeOf = (fn) => { try { fn(); return null; } catch (e) { return e.code; } };
  assertEq(codeOf(() => analyzeQuery(parseQuery('SELECT s FROM T WHERE s < "b"'), m)), 'E_TYPE_MISMATCH');
  assertEq(codeOf(() => analyzeQuery(parseQuery('SELECT id FROM T WHERE s >= "a"'), m)), 'E_TYPE_MISMATCH');
  assertEq(codeOf(() => analyzeQuery(parseQuery('SELECT id FROM T WHERE b > true'), m)), 'E_TYPE_MISMATCH');
  const rt = new Runtime(m, { seed: 0 });
  assertEq(rt.query(analyzeQuery(parseQuery('SELECT id FROM T WHERE s = "b"'), m)).data.rows, [[2]]);
  assertEq(rt.query(analyzeQuery(parseQuery('SELECT id FROM T WHERE s <> "a"'), m)).data.rows, [[2]]);
  assertEq(rt.query(analyzeQuery(parseQuery('SELECT id FROM T WHERE b = false'), m)).data.rows, [[2]]);
  assertEq(rt.query(analyzeQuery(parseQuery('SELECT id FROM T WHERE b <> true'), m)).data.rows, [[2]]);
  assertEq(rt.query(analyzeQuery(parseQuery('SELECT id FROM T ORDER BY s DESC'), m)).data.rows, [[2], [1]]);

  inlineLoadErr(`${base}\nRULE R(id) { T(id, s, b), s > s }`, 'E_TYPE_MISMATCH');
  inlineLoadErr(`${base}\nRULE R(id) { T(id, s, b), b < b }`, 'E_TYPE_MISMATCH');
  inlineLoadErr(`${base}\nRULE R(id) { T(id, s, b), id == 1 }`, 'E_PARSE_UNEXPECTED');
  inlineLoadErr(`${base}\nRULE R(id) { T(id, s, b), id != 1 }`, 'E_LEX_UNEXPECTED_CHAR');
  assertEq(codeOf(() => parseQuery('SELECT id FROM T WHERE id == 1')), 'E_PARSE_UNEXPECTED');
  assertEq(codeOf(() => parseQuery('SELECT id FROM T WHERE id != 1')), 'E_LEX_UNEXPECTED_CHAR');

  const host = newHost();
  const ws = hostOk(openInline(host, base, content)).data.workspaceId;
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'T', filter: { column: 's', op: '<', value: 'b' } }), 'E_ARG_TYPE');
  hostErr(host.invoke('table.read', { workspaceId: ws, name: 'T', filter: { column: 'id', op: '==', value: 1 } }), 'E_ARG_TYPE');
  const ok = hostOk(host.invoke('table.read', { workspaceId: ws, name: 'T', filter: { column: 's', op: '=', value: 'a' } }));
  assertEq(ok.data.rows, [[1, 'a', true]]);
  closeWs(host, ws);
});

test('rework A08: command.execute / save.save / save.load requestId 幂等与参数冲突', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const args = { player: 1, item: 1, quantity: 2 };
  const r1 = hostOk(execute(host, ws, 'buy', args, 0, 'a08-1'));
  assertEq(r1.revision, 1);
  hostErr(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 3 }, 0, 'a08-1'), 'E_HOST_DUPLICATE_REQUEST');
  hostErr(execute(host, ws, 'buy', args, 1, 'a08-1'), 'E_HOST_DUPLICATE_REQUEST');
  const r1b = hostOk(execute(host, ws, 'buy', args, 0, 'a08-1'));
  assertEq(r1b, r1);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Player' })).data.rows, [[1, 1, 30]]);

  const p1 = tmpPath('a08-1.save.json');
  const p2 = tmpPath('a08-2.save.json');
  const s1 = hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'a08-save', savePath: p1 }));
  const s1b = hostOk(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'a08-save', savePath: p1 }));
  assertEq(s1b, s1);
  hostErr(host.invoke('save.save', { workspaceId: ws, expectedRevision: 1, requestId: 'a08-save', savePath: p2 }), 'E_HOST_DUPLICATE_REQUEST');

  const l1 = hostOk(host.invoke('save.load', { workspaceId: ws, savePath: p1, expectedRevision: 1, requestId: 'a08-load' }));
  const l1b = hostOk(host.invoke('save.load', { workspaceId: ws, savePath: p1, expectedRevision: 1, requestId: 'a08-load' }));
  assertEq(l1b, l1);
  assertEq(l1b.data.instanceId, l1.data.instanceId);
  assertEq(hostOk(host.invoke('table.read', { workspaceId: ws, name: 'Inventory' })).data.rows, [[1, 1, 2]]);
  hostErr(host.invoke('save.load', { workspaceId: ws, savePath: p1, expectedRevision: 0, requestId: 'a08-load' }), 'E_HOST_DUPLICATE_REQUEST');
  closeWs(host, ws);
});

test('rework A13: Host 写参数缺失/含 undefined 不报 E_INTERNAL；未绑定诊断定位真实变量', () => {
  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  hostErr(host.invoke('command.execute', { workspaceId: ws, command: 'buy', args: { player: 1, item: 1, quantity: 1 }, requestId: 'a13-1' }), 'E_ARG_MISSING');
  hostErr(host.invoke('command.execute', { workspaceId: ws, command: 'buy', args: { player: 1, item: 1, quantity: 1 }, expectedRevision: undefined, requestId: 'a13-2' }), 'E_ARG_MISSING');
  const badArgs = host.invoke('command.execute', { workspaceId: ws, command: 'buy', args: { player: 1, item: 1, quantity: undefined }, expectedRevision: 0, requestId: 'a13-3' });
  assert(badArgs.ok === false && badArgs.code !== 'E_INTERNAL', `args 含 undefined 不应为 E_INTERNAL: ${badArgs.code}`);
  assert(badArgs.code === 'E_ARG_MISSING' || badArgs.code === 'E_ARG_TYPE', `args 含 undefined 应为参数错误: ${badArgs.code}`);
  hostErr(host.invoke('save.save', { workspaceId: ws, requestId: 'a13-4', savePath: tmpPath('a13-4.save.json') }), 'E_ARG_MISSING');
  // 失败请求不改变状态：随后正常写仍可用
  assertEq(hostOk(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 1 }, 0, 'a13-5')).revision, 1);
  closeWs(host, ws);

  // A16：`x = q`（左侧 x 已绑定、右侧 q 未绑定）诊断应指出 q
  let err = null;
  try {
    loadInline('TABLE T { id Int PRIMARY KEY }\nRULE R(x) { T(x), x = q }', null);
  } catch (e) { err = e; }
  assertCode(err, 'E_SEM_UNBOUND', 'A16 诊断');
  assert(/q/.test(err.message), `A16 诊断应指出未绑定变量 q，实际: ${err.message}`);
});

test('rework A09: 游标绑定 Host 实例，跨 Host 使用报 E_HOST_STALE_CURSOR', () => {
  const hostA = newHost();
  const hostB = newHost();
  const wsA = openExample(hostA, 'buy-item').data.workspaceId;
  const wsB = openExample(hostB, 'buy-item').data.workspaceId;
  assertEq(wsA, wsB);
  const page = hostOk(hostA.invoke('table.read', { workspaceId: wsA, name: 'Item', limit: 1 }));
  assert(page.nextCursor, 'has cursor');
  hostErr(hostB.invoke('table.read', { workspaceId: wsB, name: 'Item', limit: 1, cursor: page.nextCursor }), 'E_HOST_STALE_CURSOR');
  hostOk(hostA.invoke('table.read', { workspaceId: wsA, name: 'Item', limit: 1, cursor: page.nextCursor }));
  closeWs(hostA, wsA);
  closeWs(hostB, wsB);
});

test('rework A10: CLI 子进程覆盖 objects 列表/描述、table 过滤、save、load', () => {
  const cp = require('child_process');
  const cli = path.join(ROOT, 'src', 'cli.js');
  const base = ['--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc'];
  function runCli(args) { return cp.spawnSync(process.execPath, [cli, ...args], { cwd: ROOT, encoding: 'utf8' }); }

  const objs = runCli(['objects', ...base, '--kind', 'table,save-table', '--json']);
  assertEq(objs.status, 0, objs.stderr || objs.stdout);
  const oj = JSON.parse(objs.stdout);
  assertEq(oj.ok, true);
  assertEq(oj.data.items.map(i => i.name).sort(), ['Inventory', 'Item', 'Player']);
  assertEq(oj.data.items.map(i => i.kind).sort(), ['save-table', 'save-table', 'table']);

  const desc = runCli(['objects', ...base, '--kind', 'operation', '--name', 'BuyItem', '--json']);
  assertEq(desc.status, 0, desc.stderr || desc.stdout);
  const dj = JSON.parse(desc.stdout);
  assertEq(dj.data.name, 'BuyItem');
  assertEq(dj.data.params.map(p => p.name), ['player', 'item', 'quantity']);

  const savePath = tmpPath('cli-rw.save.json');
  const ex = runCli(['execute', ...base, '--command', 'buy', '--args', '{"player":1,"item":1,"quantity":3}', '--expected-revision', '0', '--request-id', 'cli-a10', '--save-out', savePath, '--json']);
  assertEq(ex.status, 0, ex.stderr || ex.stdout);
  assertEq(JSON.parse(ex.stdout).revision, 1);

  const tb = runCli(['table', ...base, '--name', 'Inventory', '--save-in', savePath,
    '--columns', 'player_id,item_id,quantity', '--filter', '{"column":"item_id","op":"=","value":1}',
    '--order-by', 'item_id:asc', '--json']);
  assertEq(tb.status, 0, tb.stderr || tb.stdout);
  const tj = JSON.parse(tb.stdout);
  assertEq(tj.data.columns.map(c => c.name), ['player_id', 'item_id', 'quantity']);
  assertEq(tj.data.rows, [[1, 1, 3]]);

  const sv = runCli(['save', ...base, '--out', tmpPath('cli-a10-0.save.json'), '--expected-revision', '0', '--request-id', 'cli-save-1', '--json']);
  assertEq(sv.status, 0, sv.stderr || sv.stdout);
  const sj = JSON.parse(sv.stdout);
  assertEq(sj.ok, true);
  assertEq(sj.data.revision, 0);

  const ld = runCli(['load', ...base, '--save', tmpPath('cli-a10-0.save.json'), '--expected-revision', '0', '--request-id', 'cli-load-1', '--json']);
  assertEq(ld.status, 0, ld.stderr || ld.stdout);
  const lj = JSON.parse(ld.stdout);
  assertEq(lj.ok, true);
  assertEq(lj.data.revision, 0);
  assertEq(lj.data.summary.actionLogCount, 0);
  assertEq(lj.data.summary.tables.Player, 1);
  assertEq(lj.data.summary.tables.Inventory, 0);
  assertEq(lj.data.summary.contentPack.name, 'buy-item');

  const ld2 = runCli(['load', ...base, '--save', savePath, '--expected-revision', '0', '--request-id', 'cli-load-2', '--json']);
  assertEq(ld2.status, 0, ld2.stderr || ld2.stdout);
  const lj2 = JSON.parse(ld2.stdout);
  assertEq(lj2.data.revision, 1);
  assertEq(lj2.data.summary.actionLogCount, 1);
  assertEq(lj2.data.summary.tables.Inventory, 1);
});

test('rework A11: RNG 负例、workspace busy 并发互斥、符号链接越界', () => {
  const os = require('os');
  const codeOf = (fn) => { try { fn(); return null; } catch (e) { return e.code; } };
  assertEq(codeOf(() => new Rng(1).random(5, 4)), 'E_EVAL_RANDOM');
  assertEq(codeOf(() => new Rng(1).random(1.5, 2)), 'E_EVAL_RANDOM');
  const rng = new Rng(1);
  assertEq(rng.random(4, 4), 4);

  const sys = [
    'TYPE E;',
    'SAVE TABLE St { id Int PRIMARY KEY n Int }',
    'OPERATION Draw(id: Int) { REQUIRES { St(id, n) } WHERE { r = RANDOM(5, 4) } EFFECTS { set St(id).n = r } }',
  ].join('\n');
  const m = loadInline(sys, 'CONTENT PACK "c" VERSION 1;\nSt: (1, 0);\n');
  const rt = new Runtime(m, { seed: 7, systemVersion: '1.0' });
  const stateBefore = rt.rng.state;
  const res = rt.execute({ command: 'Draw', args: { id: 1 }, expectedRevision: 0, requestId: 'rng-neg-1' });
  assertEq(res.ok, false);
  assertEq(res.code, 'E_EVAL_RANDOM');
  assertEq(rt.revision, 0);
  assertEq(rt.saveTables.St, [[1, 0]]);
  assertEq(rt.rng.state, stateBefore);
  assertEq(rt.rng.draws.length, 0);

  const host = newHost();
  const ws = openExample(host, 'buy-item').data.workspaceId;
  const wsObj = host.workspaces.get(ws);
  wsObj.busy = true;
  try {
    hostErr(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 1 }, 0, 'busy-1'), 'E_HOST_CONCURRENT_WRITE');
    hostErr(host.invoke('save.save', { workspaceId: ws, expectedRevision: 0, requestId: 'busy-save', savePath: tmpPath('busy.save.json') }), 'E_HOST_CONCURRENT_WRITE');
  } finally {
    wsObj.busy = false;
  }
  hostOk(execute(host, ws, 'buy', { player: 1, item: 1, quantity: 1 }, 0, 'busy-2'));

  const link = path.join(TMP_ABS, 'escape-link');
  fs.symlinkSync(os.tmpdir(), link, 'junction');
  try {
    hostErr(host.invoke('save.save', {
      workspaceId: ws, expectedRevision: 1, requestId: 'sym-1',
      savePath: `${TMP_REL}/escape-link/escape.save.json`,
    }), 'E_HOST_PATH_OUTSIDE_WORKSPACE');
  } finally {
    try { fs.rmdirSync(link); } catch (_) { try { fs.unlinkSync(link); } catch (__) { /* ignore */ } }
  }
  closeWs(host, ws);
});

// ==== R1 REWORK TESTS CONTINUE ====

// ============================================================================
// 7. 实现形态 / CLI 子进程（不在测试里直接 require cli 实现语义）
// ============================================================================

test('shape: no compiler/IR/bytecode/artifacts directories or compiler.js under src', () => {
  const bannedDirs = new Set(['compiler', 'ir', 'bytecode', 'artifacts', 'dist', 'build']);
  const files = [];
  (function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        assert(!bannedDirs.has(ent.name.toLowerCase()), `banned dir ${path.join(dir, ent.name)}`);
        walk(path.join(dir, ent.name));
      } else if (ent.isFile()) {
        files.push(ent.name.toLowerCase());
      }
    }
  })(path.join(ROOT, 'src'));
  assert(!files.includes('compiler.js'), 'compiler.js must not exist');
  const cliSrc = fs.readFileSync(path.join(ROOT, 'src', 'cli.js'), 'utf8');
  assert(!/require\(['"]\.\.?\/(core|sema|interp|runtime|persist)/.test(cliSrc), 'CLI must only go through Host API');
});

test('cli: spawn validate / run --json / query / replay', () => {
  const cp = require('child_process');
  const cli = path.join(ROOT, 'src', 'cli.js');
  function runCli(args) {
    return cp.spawnSync(process.execPath, [cli, ...args], { cwd: ROOT, encoding: 'utf8' });
  }
  const v = runCli(['validate', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
  assertEq(v.status, 0, v.stderr || v.stdout);
  const vj = JSON.parse(v.stdout);
  assertEq(vj.ok, true);
  assertEq(vj.apiVersion, API_VERSION);

  const savePath = tmpPath('cli.save.json');
  const ex = runCli(['run', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc',
    '--command', 'buy', '--args', '{"player":1,"item":1,"quantity":3}', '--execute', '--expected-revision', '0', '--request-id', 'cli-r1', '--save-out', savePath, '--json']);
  assertEq(ex.status, 0, ex.stderr || ex.stdout);
  const ej = JSON.parse(ex.stdout);
  assertEq(ej.ok, true);
  assertEq(ej.revision, 1);
  assertEq(ej.data.result.status, 'committed');
  assertEq(ej.data.saved.savePath, savePath);

  const q = runCli(['query', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc',
    '--query', 'SELECT i.name AS name, v.quantity AS quantity FROM Inventory AS v JOIN Item AS i ON v.item_id = i.id ORDER BY i.id',
    '--save-in', savePath, '--json']);
  assertEq(q.status, 0, q.stderr || q.stdout);
  const qj = JSON.parse(q.stdout);
  assertEq(qj.data.rows, [['Potion', 3]]);

  const rp = runCli(['replay', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--save', savePath, '--json']);
  assertEq(rp.status, 0, rp.stderr || rp.stdout);
  assertEq(JSON.parse(rp.stdout).data.steps, 1);

  const un = runCli(['run', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc',
    '--command', 'buy', '--args', '{"player":1,"item":2,"quantity":1}', '--dry-run', '--json']);
  assertEq(un.status, 2, 'unavailable exit code');
  assertEq(JSON.parse(un.stdout).kind, 'unavailable');
});

// ============================================================================
// 4. dry-run / execute 等价性属性测试（0.2 M0 · F-4）
// ============================================================================

test('equivalence: dryRun 判定与 execute 的 requires 结果一致（典型命令与状态）', () => {
  const scenarios = [
    { example: 'buy-item', setup: [], command: 'buy', args: { player: 1, item: 1, quantity: 3 } },
    { example: 'buy-item', setup: [], command: 'buy', args: { player: 1, item: 2, quantity: 1 } },
    { example: 'buy-item', setup: [], command: 'buy', args: { player: 1, item: 1, quantity: 0 } },
    { example: 'buy-item', setup: [{ command: 'buy', args: { player: 1, item: 1, quantity: 3 } }], command: 'buy', args: { player: 1, item: 1, quantity: 1 } },
    { example: 'battle', setup: [], command: 'use_skill', args: { battle: 1, actor: 1, target: 2, skill: 2 } },
    { example: 'battle', setup: [], command: 'use_skill', args: { battle: 1, actor: 2, target: 1, skill: 2 } },
    { example: 'battle', setup: [], command: 'advance_turn', args: { battle: 1 } },
    { example: 'battle', setup: [{ command: 'use_skill', args: { battle: 1, actor: 1, target: 2, skill: 2 } }], command: 'advance_turn', args: { battle: 1 } },
    { example: 'quest', setup: [], command: 'complete_quest', args: { player: 1, quest: 1 } },
    { example: 'quest', setup: [], command: 'accept_quest', args: { player: 1, quest: 1 } },
    { example: 'quest', setup: [{ command: 'accept_quest', args: { player: 1, quest: 1 } }], command: 'complete_quest', args: { player: 1, quest: 1 } },
    { example: 'quest', setup: [{ command: 'accept_quest', args: { player: 1, quest: 1 } }], command: 'complete_quest', args: { player: 1, quest: 1 } },
  ];
  let sawAvailable = 0;
  let sawUnavailable = 0;
  scenarios.forEach((s, i) => {
    const host = newHost();
    const ws = openExample(host, s.example, { seed: 42 }).data.workspaceId;
    let rev = 0;
    for (let k = 0; k < s.setup.length; k++) {
      const se = execute(host, ws, s.setup[k].command, s.setup[k].args, rev, `eq-${i}-setup-${k}`);
      if (!hostOk(se, `scenario ${i} setup`)) return;
      rev = se.revision;
    }
    const dryReq = { workspaceId: ws, command: s.command, args: s.args };
    const d1 = host.invoke('command.dryRun', dryReq);
    const d2 = host.invoke('command.dryRun', dryReq);
    assertEq(d2, d1, `scenario ${i}: dryRun 必须确定且只读`);
    assertEq(d1.revision, rev, `scenario ${i}: dryRun 不得推进 revision`);

    const exr = execute(host, ws, s.command, s.args, rev, `eq-${i}-exec`);
    if (d1.ok === false && d1.kind === 'unavailable') {
      sawUnavailable++;
      assertEq(d1.data.available, false, `scenario ${i}: dryRun unavailable 结构`);
      assertEq(d1.data.failedStage, 'requires', `scenario ${i}: dryRun failedStage`);
      assertEq(exr.ok, false, `scenario ${i}: dryRun 不可用，execute 不应成功`);
      assertEq(exr.kind, 'unavailable', `scenario ${i}: execute 应为 unavailable`);
      assertEq(exr.code, 'UNAVAILABLE', `scenario ${i}: unavailable 码`);
      assertEq(exr.data.failedStage, 'requires', `scenario ${i}: failedStage`);
      assertEq(exr.data.failedGoal, d1.data.failedGoal, `scenario ${i}: dryRun/execute failedGoal 必须一致`);
      assertEq(exr.revision, rev, `scenario ${i}: 不可用 execute 不得推进 revision`);
      assertEq(host.invoke('command.dryRun', dryReq), d1, `scenario ${i}: 不可用 execute 后 dryRun 结果不变`);
    } else {
      assert(d1.ok === true && d1.data.available === true, `scenario ${i}: dryRun 应返回 available: ${JSON.stringify(d1 && { ok: d1.ok, code: d1.code, kind: d1.kind })}`);
      sawAvailable++;
      assert(exr.kind !== 'unavailable', `scenario ${i}: dryRun 可用但 execute 报 unavailable`);
      if (exr.ok) {
        assertEq(exr.data.result.revisionAfter, rev + 1, `scenario ${i}: 提交后 revision+1`);
        assertEq(exr.revision, rev + 1, `scenario ${i}: 信封 revision`);
      } else {
        assertEq(exr.revision, rev, `scenario ${i}: 执行错误不得推进 revision`);
      }
    }
    closeWs(host, ws);
  });
  assert(sawAvailable >= 4 && sawUnavailable >= 4,
    `等价性场景需同时覆盖可用/不可用：available=${sawAvailable} unavailable=${sawUnavailable}`);
});

test('equivalence: dryRun 不消耗 RNG、不可用 execute 不消耗 RNG（RANDOM 命令）', () => {
  const SYS = `MODULE rng_eq
SAVE TABLE Counter { KEY(id) id Int, n Int };
RULE Missing(id) { Counter(id, n), n < 0 }
OPERATION Roll(id: Int) {
  REQUIRES { Counter(id, _) }
  WHERE { r = RANDOM(1, 6) }
  EFFECTS { set Counter(id) { n = r } }
}
OPERATION RollGated(id: Int) {
  REQUIRES { Missing(id) }
  WHERE { r = RANDOM(1, 6) }
  EFFECTS { set Counter(id) { n = r } }
}
COMMAND roll(id: Int) -> Roll(id);
COMMAND rollGated(id: Int) -> RollGated(id);
`;
  const CONTENT = `CONTENT PACK "rng-eq" VERSION 1;
Counter: (1, 0);
`;
  function fresh() {
    const host = newHost();
    const ws = hostOk(openInline(host, SYS, CONTENT, { seed: 424242 }), 'open rng_eq').data.workspaceId;
    return { host, ws };
  }
  const a = fresh();
  const dry1 = hostOk(a.host.invoke('command.dryRun', { workspaceId: a.ws, command: 'roll', args: { id: 1 } }));
  assertEq(dry1.data.available, true);
  assertEq(dry1.data.wouldDrawRng, true);
  assertEq(dry1.revision, 0);
  assertEq(a.host.invoke('command.dryRun', { workspaceId: a.ws, command: 'roll', args: { id: 1 } }), dry1, 'dryRun 确定且不消耗 RNG');
  const dryG = a.host.invoke('command.dryRun', { workspaceId: a.ws, command: 'rollGated', args: { id: 1 } });
  assertEq(dryG.ok, false);
  assertEq(dryG.kind, 'unavailable');
  assertEq(dryG.data.available, false);
  assertEq(dryG.data.wouldDrawRng, true);
  assertEq(dryG.revision, 0);

  const okA = hostOk(execute(a.host, a.ws, 'roll', { id: 1 }, 0, 'rng-eq-a'));
  assertEq(okA.data.result.rngDraws.length, 1);
  assert(okA.data.result.rngDraws[0].value >= 1 && okA.data.result.rngDraws[0].value <= 6, 'rng draw in range');
  closeWs(a.host, a.ws);

  // 同为 seed 424242 的新工作区：先 dryRun 两次 + 一次不可用 execute，再执行同一条 roll；
  // 若 dryRun 或不可用 execute 消耗了 RNG，则抽取值会与上面不同。
  const b = fresh();
  for (let i = 0; i < 2; i++) a.host; // no-op
  hostOk(b.host.invoke('command.dryRun', { workspaceId: b.ws, command: 'roll', args: { id: 1 } }));
  hostOk(b.host.invoke('command.dryRun', { workspaceId: b.ws, command: 'roll', args: { id: 1 } }));
  const gatedB = execute(b.host, b.ws, 'rollGated', { id: 1 }, 0, 'rng-eq-g');
  assertEq(gatedB.ok, false);
  assertEq(gatedB.kind, 'unavailable');
  assertEq(gatedB.revision, 0);
  const dryAfterG = b.host.invoke('command.dryRun', { workspaceId: b.ws, command: 'roll', args: { id: 1 } });
  assertEq(dryAfterG, dry1, '不可用 execute 后 dryRun 结果不变');
  const okB = hostOk(execute(b.host, b.ws, 'roll', { id: 1 }, 0, 'rng-eq-b'));
  assertEq(okB.data.result.rngDraws, okA.data.result.rngDraws, 'dryRun/不可用 execute 不得消耗 RNG');
  closeWs(b.host, b.ws);
});

// ============================================================================
// cleanup
// ============================================================================

function cleanup() {
  removeTmpDir(TMP_ABS);
}

cleanup();
console.log(`\nSUMMARY total=${passed + failed + skipped} passed=${passed} failed=${failed} skipped=${skipped}`);
if (failed > 0) {
  for (const f of failures) console.log(`- ${f.name}: ${f.error && f.error.message ? f.error.message : f.error}`);
  process.exitCode = 1;
} else {
  process.exitCode = 0;
}
