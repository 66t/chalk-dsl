#!/usr/bin/env node
'use strict';

/**
 * 规则原子命名绑定（ADR-0025 / CHALK-SPEC RULE-11）特性测试。
 *
 * 独立套件：**不并入 v0.1 冻结回归**（R1 等套件计数被 R5 验收锁定），单独运行：
 *     node tests/named-binding/run.js
 *
 * 覆盖：命名绑定 desugar 与位置写法等价、按列名取值与列序无关、可用于
 * 常量 / 约束体 / REQUIRES、混写 / 未知列 / 重复列负例、否定目标与
 * NOT EXISTS 谓词、模板展开（原子命名参数 $p 注入）。
 */

const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const src = (...p) => path.join(ROOT, 'src', ...p);

const { loadModel } = require(src('core', 'loader.js'));
const { parseQuery } = require(src('core', 'parser.js'));
const { analyzeQuery } = require(src('sema', 'analyzer.js'));
const { Runtime } = require(src('runtime', 'runtime.js'));
const { ChalkError } = require(src('core', 'diagnostics.js'));

let passed = 0;
let failed = 0;
const failures = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assert failed');
}
function assertEq(actual, expected, msg) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${msg ? msg + ': ' : ''}期望 ${e} 实际 ${a}`);
}
function assertCode(err, code, msg) {
  assert(err instanceof ChalkError, `${msg ? msg + ': ' : ''}应抛出 ChalkError`);
  assertEq(err.code, code, msg);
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
  try { loadInline(systemSource, contentSource); } catch (e) { err = e; }
  assertCode(err, code, 'load inline');
  return err;
}
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok ${passed + failed} - ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, e });
    console.log(`FAIL ${passed + failed} - ${name} :: ${e.message}`);
  }
}
function rows(model, sql) {
  return new Runtime(model, { seed: 0 }).query(analyzeQuery(parseQuery(sql), model)).data.rows;
}

test('命名绑定 desugar 等价：命名写法 === 位置写法', () => {
  const table = 'TABLE Hero { id Int PRIMARY KEY name String atk Int sealed Int }\n';
  const content = 'CONTENT PACK "p" VERSION 1; Hero: (1, "a", 100, 0), (2, "b", 40, 1);';
  const mPos = loadInline(table + 'RULE EffectiveAtk(hero, atk) { Hero(hero, _, atk, _) }\n', content);
  const mNamed = loadInline(table + 'RULE EffectiveAtk(hero, atk) { Hero(id: hero, atk: atk) }\n', content);
  const sql = 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero';
  assertEq(rows(mNamed, sql), rows(mPos, sql), '命名绑定与位置写法结果一致');
  assertEq(rows(mNamed, sql), [[1, 100], [2, 40]]);
});

test('命名绑定按列名取值、与列序无关；可用于常量 / 约束体 / REQUIRES', () => {
  // 列序故意写成 sealed,id,atk：位置写法会错位，命名绑定按列名取，结果应正确
  const sys = `
TABLE Hero { sealed Int  id Int PRIMARY KEY  atk Int }
RULE Sealed(hero) { Hero(id: hero, sealed: 1) }
CONSTRAINT NoNegAtk { Hero(atk: a), a < 0 }
OPERATION Touch(hero: Int) { REQUIRES { Hero(id: hero) } EFFECTS { } }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; Hero: (1, 1, 100), (0, 2, 40);');
  assertEq(rows(m, 'SELECT hero FROM Sealed'), [[1]]);
});

test('命名绑定错误（混写 / 未知列 / 重复列）', () => {
  const t = 'TABLE T { id Int PRIMARY KEY v Int }\n';
  inlineLoadErr(t + 'RULE R(x) { T(x, v: 1) }', 'E_PARSE_UNEXPECTED');
  inlineLoadErr(t + 'RULE R(x) { T(nope: x) }', 'E_SEM_UNDEFINED');
  inlineLoadErr(t + 'RULE R(x) { T(id: x, id: x) }', 'E_SEM_DUPLICATE');
});

test('命名绑定用于否定目标与 NOT EXISTS 谓词', () => {
  const sys = `
TABLE Hero { id Int PRIMARY KEY sealed Int }
RULE Active(x) { Hero(id: x), NOT Hero(id: x, sealed: 1) }
RULE Active2(x) { Hero(id: x), NOT EXISTS Hero(id: x, sealed: 1) }
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; Hero: (1, 1), (2, 0);');
  assertEq(rows(m, 'SELECT x FROM Active'), [[2]]);
  assertEq(rows(m, 'SELECT x FROM Active2'), [[2]]);
});

test('命名绑定经模板展开保留（原子命名参数 $p 注入）', () => {
  const sys = `
TABLE Hero { id Int PRIMARY KEY sealed Int }
TEMPLATE MakeSealed($rname, $val) BEGIN
  RULE $rname(x) { Hero(id: x, sealed: $val) }
END
APPLY MakeSealed(SealedOne, 1)
`;
  const m = loadInline(sys, 'CONTENT PACK "p" VERSION 1; Hero: (1, 1), (2, 0);');
  assertEq(rows(m, 'SELECT x FROM SealedOne'), [[1]]);
});

console.log(`\nNAMED-BINDING-TESTS total=${passed + failed} passed=${passed} failed=${failed}`);
if (failed > 0) {
  for (const f of failures) console.log(`  FAILED: ${f.name} :: ${f.e.stack || f.e.message}`);
  process.exit(1);
}