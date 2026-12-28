#!/usr/bin/env node
'use strict';

// R2 自验脚本：复跑 R1 回归 + R2 一致性（规范示例/特性矩阵/查询 API）+ 原型 E2E，
// 并只读检查实现形态、原型边界、规范同步与错误码落地。
// 运行：node scripts/verify/verify-r2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) {
    passed++;
    // A14：成功时也回显被校验的数字/证据，便于报告数字与脚本输出逐项复核
    const shown = detail === undefined ? '' : (typeof detail === 'string' ? detail.replace(/\s+/g, ' ').slice(0, 220) : JSON.stringify(detail));
    console.log(`  ok ${passed}: ${name}${shown ? ` [${shown}]` : ''}`);
  } else {
    failures.push({ name, detail });
    console.log(`  FAIL: ${name}${detail === undefined ? '' : ` -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
}

function runNode(args) {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    out.push({ full, rel: path.relative(ROOT, full), name: ent.name, dir: ent.isDirectory() });
    if (ent.isDirectory()) out.push(...walk(full));
  }
  return out;
}

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

console.log('R2 self-check');

// ---------- 1. 回归与一致性 ----------
const r1 = runNode(['tests/run.js']);
const r1m = r1.stdout.match(/SUMMARY total=(\d+) passed=(\d+) failed=(\d+) skipped=(\d+)/);
check('R1 回归 tests/run.js 全绿（0 failed / 0 skipped）',
  r1.status === 0 && !!r1m && r1m[1] === r1m[2] && r1m[3] === '0' && r1m[4] === '0',
  r1m ? r1m[0] : r1.stdout.slice(-300));

const conf = runNode(['tests/conformance/run.js']);
const cm = conf.stdout.match(/CONFORMANCE total=(\d+) passed=(\d+) failed=(\d+) coverageFailures=(\d+)/);
check('R2 一致性 tests/conformance/run.js 全过且覆盖率无缺',
  conf.status === 0 && !!cm && cm[1] === cm[2] && cm[3] === '0' && cm[4] === '0',
  cm ? cm[0] : (conf.stdout.slice(-400) + conf.stderr.slice(-400)));
const sm = conf.stdout.match(/\[spec-examples\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('规范示例逐字执行 ≥15 条且 0 失败', !!sm && Number(sm[1]) >= 15 && sm[2] === sm[1] && sm[3] === '0',
  sm ? sm[0] : 'no spec-examples line');
const mm = conf.stdout.match(/\[matrix\] total=(\d+) passed=(\d+) failed=(\d+) features=(\d+) coverageFailures=(\d+)/);
check('特性矩阵 13 项 Must 全过、0 覆盖率缺口', !!mm && mm[1] === mm[2] && mm[3] === '0' && mm[4] === '13' && mm[5] === '0',
  mm ? mm[0] : 'no matrix line');
const am = conf.stdout.match(/\[api\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('查询 API 契约用例全过', !!am && am[1] === am[2] && am[3] === '0', am ? am[0] : 'no api line');

const e2e = runNode(['prototypes/workbench-query/e2e.js']);
const em = e2e.stdout.match(/共 (\d+) 项：通过 (\d+)，失败 (\d+)/);
check('原型 E2E 全过（20 项，0 失败）',
  e2e.status === 0 && !!em && em[1] === em[2] && em[3] === '0',
  em ? em[0] : (e2e.stdout.slice(-300) + e2e.stderr.slice(-300)));

// ---------- 2. 实现形态（C1 直解，无 Compiler/IR/字节码/产物） ----------
const srcFiles = walk(path.join(ROOT, 'src'));
const forbiddenName = srcFiles.filter(e => /^(compiler|ir|bytecode|artifacts?)$/i.test(e.name) || /\.(chalko|bytecode)$/i.test(e.name));
const forbiddenText = srcFiles.filter(e => !e.dir && /compiler|bytecode|artifact/i.test(fs.readFileSync(e.full, 'utf8')));
check('src 下无 Compiler/IR/字节码/产物目录或 compiler.js', forbiddenName.length === 0, forbiddenName.map(e => e.rel));
check('src 源码不含 compiler/bytecode/artifact 实现引用', forbiddenText.length === 0, forbiddenText.map(e => e.rel));
// R3 相位口径（R3-REWORK.md 登记）：R3 新增 src/mcp/ 与生产 workbench/，顶层目录期望随之更新
check('src 顶层为 core/sema/interp/runtime/persist/host/mcp',
  fs.readdirSync(path.join(ROOT, 'src'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort().join(',')
    === 'core,host,interp,mcp,persist,runtime,sema');
check('R3 相位：workbench/ 与 src/mcp/ 生产代码已按计划创建',
  fs.existsSync(path.join(ROOT, 'workbench')) && fs.existsSync(path.join(ROOT, 'src', 'mcp')));
check('无 package.json / node_modules（零第三方依赖）',
  !fs.existsSync(path.join(ROOT, 'package.json')) && !fs.existsSync(path.join(ROOT, 'node_modules')));

// ---------- 3. 原型边界（只进 prototypes/，只经 Host API） ----------
const protoFiles = walk(path.join(ROOT, 'prototypes', 'workbench-query')).filter(e => !e.dir);
const protoText = protoFiles.map(e => ({ rel: e.rel, text: fs.readFileSync(e.full, 'utf8') }));
const forbiddenProto = protoText.filter(f => /require\([^)]*src\/(core|sema|interp|runtime|persist)/.test(f.text)
  || /\b(tokenize|parseQuery|analyzeSystem|analyzeQuery|evalQuery|evaluateRules|loadModel)\b/.test(f.text));
check('原型源码不 require core/sema/interp/runtime/persist，也不含解析/求值符号', forbiddenProto.length === 0,
  forbiddenProto.map(f => f.rel));
const serverText = read('prototypes/workbench-query/server.js');
const serverRequires = [...serverText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]).sort();
check('原型 server.js 仅 require Host API 与 Node 内置模块',
  JSON.stringify(serverRequires) === JSON.stringify(['../../src/host/api', 'fs', 'http', 'path', 'url']), serverRequires);
// 前端（app.js/index.html）不得直接读写文件：路径字符串仅作为 workspace.open 入参传给 Host API
const protoNoFileIo = protoText.filter(f => /require\(['"]fs['"]\)|readFileSync|writeFileSync/.test(f.text)
  && !/e2e\.js$/.test(f.rel) && !/server\.js$/.test(f.rel));
check('原型前端 app.js/index.html 不直接读写文件（仅经 Host API 传路径）', protoNoFileIo.length === 0, protoNoFileIo.map(f => f.rel));

// ---------- 4. CLI 只经 Host API ----------
const cliText = read('src/cli.js');
const cliRequires = [...cliText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
check('src/cli.js 仅 require ./host/api', cliRequires.length === 1 && cliRequires[0] === './host/api', cliRequires);

// ---------- 5. 规范同步与错误码落地 ----------
const spec = read('docs/spec/CHALK-R2-SUBSET.md');
const v09 = read('docs/archive/spec/CHALK-SPEC-v0.1-draft.md');
check('CHALK-R2-SUBSET.md 标注 v0.1-draft9', spec.includes('v0.1-draft9'));
check('CHALK-SPEC-v0.1-draft.md 头部为 v0.1-draft9 且版本史含该行', v09.includes('v0.1-draft9') && /\|\s*v0\.1-draft9\s*\|/.test(v09));
const newCodes = ['E_SEM_AGG_POSITION', 'E_SEM_AGG_GROUP', 'E_SEM_SUBQUERY', 'E_SEM_VIEW_RECURSION', 'E_EVAL_SUBQUERY', 'E_EVAL_EMPTY_MINMAX'];
const implText = read('src/sema/analyzer.js') + read('src/interp/eval.js');
for (const code of newCodes) {
  check(`${code} 在规范 §7 与实现中均出现`, spec.includes('`' + code + '`') && implText.includes(code));
}
check('R2 规范示例块数 ≥ 17', (spec.match(/```chalk-example\b/g) || []).length >= 17);
const r2md = read('docs/archive/phase-reports/R2.md');
check('R2.md 存在且特性矩阵已回填', r2md.includes('## 5. 特性矩阵') && !r2md.includes('_待回填。_'));

// ---------- 6. API 版本与 Host 方法面保持 R1 兼容 ----------
const apiText = read('src/host/api.js');
const av = apiText.match(/const API_VERSION = '([^']+)'/);
// R4 相位口径（ADR-0017）：Host API v1 前 15 方法冻结，R4 只追加 6 个（总 21）
check('API_VERSION 为 1.0（R3 Host API v1 冻结）', av && av[1] === '1.0', av && av[1]);
const methodsBlock = apiText.match(/const METHODS = \[([\s\S]*?)\];/);
const methodNames = methodsBlock ? (methodsBlock[1].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)) : [];
const methodCount = methodNames.length;
check('Host 前 15 方法冻结（含 workspace.list / analyze.impact），R4 追加至 21',
  methodCount === 21 && methodNames.slice(0, 15).join(',') === ['workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
    'objects.list', 'objects.describe', 'table.read', 'query.run', 'command.dryRun', 'command.execute',
    'analyze.explainUnavailable', 'analyze.impact', 'save.save', 'save.load', 'save.replay'].join(','), methodCount);

console.log(`R2 SELF-CHECK: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`FAILED: ${f.name}`);
  process.exit(1);
}
