#!/usr/bin/env node
'use strict';

// R4 自验脚本：复跑 R1–R4 全部套件（含错误码矩阵、三端一致性、性能基准、静态扫描），
// 并只读检查实现形态、引擎分层、MCP/Workbench 边界、Host API 只追加、R4 内核契约、
// 文档/规范同步与 R4 报告收尾状态。
// 运行：node scripts/verify/verify-r4.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const require = createRequire(import.meta.url);

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) {
    passed++;
    const shown = detail === undefined ? '' : (typeof detail === 'string' ? detail.replace(/\s+/g, ' ').slice(0, 220) : JSON.stringify(detail).slice(0, 220));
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

console.log('R4 self-check');

// ---------- 1. 全量回归与一致性 ----------
const r1 = runNode(['tests/run.js']);
const r1m = r1.stdout.match(/SUMMARY total=(\d+) passed=(\d+) failed=(\d+) skipped=(\d+)/);
check('R1 回归 tests/run.js 全绿（≥54 项 / 0 failed / 0 skipped）',
  r1.status === 0 && !!r1m && Number(r1m[1]) >= 54 && r1m[1] === r1m[2] && r1m[3] === '0' && r1m[4] === '0',
  r1m ? r1m[0] : r1.stdout.slice(-300));

const conf = runNode(['tests/conformance/run.js']);
const cm = conf.stdout.match(/CONFORMANCE total=(\d+) passed=(\d+) failed=(\d+) coverageFailures=(\d+)/);
check('一致性总入口 tests/conformance/run.js 全过（0 failed / 0 coverageFailures）',
  conf.status === 0 && !!cm && Number(cm[1]) >= 485 && cm[1] === cm[2] && cm[3] === '0' && cm[4] === '0',
  cm ? cm[0] : (conf.stdout.slice(-400) + conf.stderr.slice(-400)));
const sm2 = conf.stdout.match(/\[spec-examples\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('R2 规范示例仍全过（≥15 条）', !!sm2 && Number(sm2[1]) >= 15 && sm2[1] === sm2[2] && sm2[3] === '0', sm2 ? sm2[0] : 'no spec-examples line');
const mm = conf.stdout.match(/\[matrix\] total=(\d+) passed=(\d+) failed=(\d+) features=(\d+) coverageFailures=(\d+)/);
check('R2 特性矩阵 13 项 Must 仍全过、0 覆盖率缺口', !!mm && mm[1] === mm[2] && mm[3] === '0' && mm[4] === '13' && mm[5] === '0', mm ? mm[0] : 'no matrix line');
const am = conf.stdout.match(/\[api\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('R2 查询 API 契约用例仍全过', !!am && am[1] === am[2] && am[3] === '0', am ? am[0] : 'no api line');
const s3 = conf.stdout.match(/\[r3-spec-examples\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('R3 规范示例逐字执行 ≥14 条且 0 失败', !!s3 && Number(s3[1]) >= 14 && s3[1] === s3[2] && s3[3] === '0', s3 ? s3[0] : 'no r3-spec-examples line');
const hv = conf.stdout.match(/\[host-v1\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('Host API v1 契约测试全过（≥100 项）', !!hv && Number(hv[1]) >= 100 && hv[1] === hv[2] && hv[3] === '0', hv ? hv[0] : 'no host-v1 line');
const ecInConf = conf.stdout.match(/\[error-codes\] total=(\d+) passed=(\d+) failed=(\d+)/);
check('一致性总入口已接入错误码矩阵（[error-codes] ≥212 全过）',
  !!ecInConf && Number(ecInConf[1]) >= 212 && ecInConf[1] === ecInConf[2] && ecInConf[3] === '0',
  ecInConf ? ecInConf[0] : 'no [error-codes] line');

const ec = runNode(['tests/conformance/error-codes.js']);
const ecm = ec.stdout.match(/ERROR-CODES total=(\d+) passed=(\d+) failed=(\d+)/);
check('错误码覆盖矩阵 tests/conformance/error-codes.js 全过（≥212 项）',
  ec.status === 0 && !!ecm && Number(ecm[1]) >= 212 && ecm[1] === ecm[2] && ecm[3] === '0',
  ecm ? ecm[0] : (ec.stdout.slice(-300) + ec.stderr.slice(-300)));

const r3t = runNode(['tests/r3/run.js']);
const r3m = r3t.stdout.match(/R3-TESTS total=(\d+) passed=(\d+) failed=(\d+)/);
check('R3 语言层单测 tests/r3/run.js 全过（≥49 项）',
  r3t.status === 0 && !!r3m && Number(r3m[1]) >= 49 && r3m[1] === r3m[2] && r3m[3] === '0',
  r3m ? r3m[0] : (r3t.stdout.slice(-300) + r3t.stderr.slice(-300)));

const r4t = runNode(['tests/r4/run.js']);
const r4m = r4t.stdout.match(/R4: (\d+)\/(\d+) passed/);
check('R4 内核套件 tests/r4/run.js 全过（≥209 项）',
  r4t.status === 0 && !!r4m && Number(r4m[1]) >= 209 && r4m[1] === r4m[2],
  r4m ? r4m[0] : (r4t.stdout.slice(-300) + r4t.stderr.slice(-300)));

const mcp = runNode(['tests/mcp/run.js']);
const mcpm = mcp.stdout.match(/MCP-TESTS total=(\d+) passed=(\d+) failed=(\d+)/);
check('MCP 协议/只读/受控写测试 tests/mcp/run.js 全过（≥33 项）',
  mcp.status === 0 && !!mcpm && Number(mcpm[1]) >= 33 && mcpm[1] === mcpm[2] && mcpm[3] === '0',
  mcpm ? mcpm[0] : (mcp.stdout.slice(-300) + mcp.stderr.slice(-300)));

const wb = runNode(['tests/workbench/e2e.js']);
const wbm = wb.stdout.match(/WORKBENCH-E2E total=(\d+) passed=(\d+) failed=(\d+)/);
check('Workbench E2E tests/workbench/e2e.js 全过（≥37 项，含写模式七步旅程）',
  wb.status === 0 && !!wbm && Number(wbm[1]) >= 37 && wbm[1] === wbm[2] && wbm[3] === '0',
  wbm ? wbm[0] : (wb.stdout.slice(-300) + wb.stderr.slice(-300)));

const cons = runNode(['tests/consistency/run.js']);
const consm = cons.stdout.match(/CONSISTENCY total=(\d+) passed=(\d+) failed=(\d+)/);
check('三端一致性 tests/consistency/run.js 全过（≥18 项）',
  cons.status === 0 && !!consm && Number(consm[1]) >= 18 && consm[1] === consm[2] && consm[3] === '0',
  consm ? consm[0] : (cons.stdout.slice(-300) + cons.stderr.slice(-300)));

const perf = runNode(['tests/perf-bench.js']);
const pm2 = perf.stdout.match(/PERF-BENCH PASS workloads=(\d+) fallbackChecks=(\d+) budgets=(\d+)/);
check('性能基准 tests/perf-bench.js 通过（≥7 负载 / ≥4 索引对照 / ≥7 预算）',
  perf.status === 0 && !!pm2 && Number(pm2[1]) >= 7 && Number(pm2[2]) >= 4 && Number(pm2[3]) >= 7,
  pm2 ? pm2[0] : (perf.stdout.slice(-300) + perf.stderr.slice(-300)));

const proto = runNode(['prototypes/workbench-query/e2e.js']);
const pm = proto.stdout.match(/共 (\d+) 项：通过 (\d+)，失败 (\d+)/);
check('R2 原型 E2E 仍全过（20 项，0 失败）',
  proto.status === 0 && !!pm && pm[1] === pm[2] && pm[3] === '0',
  pm ? pm[0] : (proto.stdout.slice(-300) + proto.stderr.slice(-300)));

const scan = runNode(['scripts/scan-no-game-terms.js']);
const scm = scan.stdout.match(/SCAN PASS files=(\d+) hits=(\d+)/);
check('静态扫描 0 命中（≥25 文件）',
  scan.status === 0 && !!scm && Number(scm[1]) >= 25 && scm[2] === '0',
  scm ? scm[0] : (scan.stdout.slice(-300) + scan.stderr.slice(-300)));
const scanSelf = runNode(['scripts/scan-no-game-terms.js', '--self-test']);
const ssm = scanSelf.stdout.match(/SCAN-SELF-TEST total=(\d+) failed=(\d+)/);
check('静态扫描自测 16/16',
  scanSelf.status === 0 && !!ssm && Number(ssm[1]) >= 16 && ssm[2] === '0',
  ssm ? ssm[0] : (scanSelf.stdout.slice(-300) + scanSelf.stderr.slice(-300)));

const vr1 = runNode(['scripts/verify/verify-r1.mjs']);
const v1m = vr1.stdout.match(/R1 SELF-CHECK: (\d+) passed, (\d+) failed/);
check('verify-r1.mjs 在 R4 相位口径下全过（0 failed）', vr1.status === 0 && !!v1m && v1m[2] === '0', v1m ? v1m[0] : vr1.stdout.slice(-300));
const vr2 = runNode(['scripts/verify/verify-r2.mjs']);
const v2m = vr2.stdout.match(/R2 SELF-CHECK: (\d+) passed, (\d+) failed/);
check('verify-r2.mjs 在 R4 相位口径下全过（0 failed）', vr2.status === 0 && !!v2m && v2m[2] === '0', v2m ? v2m[0] : vr2.stdout.slice(-300));
const vr3 = runNode(['scripts/verify/verify-r3.mjs']);
const v3m = vr3.stdout.match(/R3 SELF-CHECK: (\d+) passed, (\d+) failed/);
check('verify-r3.mjs 在 R4 相位口径下全过（0 failed）', vr3.status === 0 && !!v3m && v3m[2] === '0', v3m ? v3m[0] : vr3.stdout.slice(-300));

// ---------- 2. 实现形态（C1 直解，无 Compiler/IR/字节码/产物） ----------
const srcFiles = walk(path.join(ROOT, 'src'));
const forbiddenName = srcFiles.filter(e => /^(compiler|ir|bytecode|artifacts?)$/i.test(e.name) || /\.(chalko|bytecode)$/i.test(e.name));
const forbiddenText = srcFiles.filter(e => !e.dir && /compiler|bytecode|artifact/i.test(fs.readFileSync(e.full, 'utf8')));
check('src 下无 Compiler/IR/字节码/产物目录或 compiler.js', forbiddenName.length === 0, forbiddenName.map(e => e.rel));
check('src 源码不含 compiler/bytecode/artifact 实现引用', forbiddenText.length === 0, forbiddenText.map(e => e.rel));
check('src 顶层为 core/sema/interp/runtime/persist/host/mcp + cli.js',
  fs.readdirSync(path.join(ROOT, 'src'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort().join(',')
    === 'core,host,interp,mcp,persist,runtime,sema'
  && fs.existsSync(path.join(ROOT, 'src', 'cli.js')));
check('无 package.json / node_modules（零第三方依赖）',
  !fs.existsSync(path.join(ROOT, 'package.json')) && !fs.existsSync(path.join(ROOT, 'node_modules')));

// ---------- 3. 引擎分层：core/sema/interp/runtime/persist 不触碰 fs ----------
const engineDirs = ['core', 'sema', 'interp', 'runtime', 'persist'];
const fsReachers = [];
for (const d of engineDirs) {
  for (const f of walk(path.join(ROOT, 'src', d))) {
    if (f.dir) continue;
    if (/require\(\s*['"]fs['"]\s*\)|require\(\s*['"]node:fs['"]\s*\)/.test(fs.readFileSync(f.full, 'utf8'))) fsReachers.push(f.rel);
  }
}
check('core/sema/interp/runtime/persist 均不 require fs（模块解析由 Host 注入 resolver）', fsReachers.length === 0, fsReachers);

// ---------- 4. MCP 边界（只读默认 + R4-9 受控写，仅经 Host API） ----------
const mcpText = read('src/mcp/server.js');
const mcpRequires = [...mcpText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]).sort();
check('src/mcp/server.js 仅 require Host API 与 Node 内置模块（含 crypto）',
  JSON.stringify(mcpRequires) === JSON.stringify(['../host/api.js', 'crypto', 'fs', 'path', 'readline', 'util']), mcpRequires);
check('src/mcp/server.js 不 require core/sema/interp/runtime/persist',
  !/require\([^)]*src\/(core|sema|interp|runtime|persist)/.test(mcpText) && !/require\([^)]*\.\.\/(core|sema|interp|runtime|persist)/.test(mcpText));
check('MCP 不引入 shell/网络能力（require 白名单外无 child_process/net/http）',
  !/require\(\s*['"](?:node:)?(?:child_process|net|http|https|dgram|worker_threads)['"]\s*\)/.test(mcpText));
check('MCP 默认只读、写模式显式开启（--enable-write / CHALK_MCP_ENABLE_WRITE=1 → allowWrite: enableWrite）',
  /const enableWrite = argv\.includes\('--enable-write'\) \|\| env\.CHALK_MCP_ENABLE_WRITE === '1'/.test(mcpText)
  && /allowWrite\s*:\s*enableWrite/.test(mcpText));
const mcpMod = require(path.join(ROOT, 'src', 'mcp', 'server.js'));
const expectReadTools = ['chalk_validate', 'chalk_open', 'chalk_list_objects', 'chalk_describe_object', 'chalk_read_table', 'chalk_query', 'chalk_dry_run', 'chalk_impact', 'chalk_workspace_list'];
const expectReadMethods = ['analyze.impact', 'command.dryRun', 'objects.describe', 'objects.list', 'query.run', 'table.read', 'workspace.list', 'workspace.open', 'workspace.validate'];
check('MCP 默认只读工具恰 9 个（R3 冻结面）',
  JSON.stringify(mcpMod.TOOL_DEFS.map(t => t.name).slice().sort()) === JSON.stringify(expectReadTools.slice().sort()),
  mcpMod.TOOL_DEFS.map(t => t.name));
check('MCP 只读工具映射恰覆盖 9 个只读 Host 方法（不含写/会话/新增只读方法）',
  JSON.stringify([...mcpMod.TOOL_MAP.values()].map(t => t.method).slice().sort()) === JSON.stringify(expectReadMethods)
  && ![...mcpMod.TOOL_MAP.values()].some(t => ['command.execute', 'save.save', 'save.load', 'save.migrate', 'save.replay', 'workspace.close', 'analyze.prove', 'save.list', 'save.inspect', 'save.verify', 'workspace.source'].includes(t.method)),
  [...mcpMod.TOOL_MAP.values()].map(t => t.method));
const expectWriteTools = ['execute_command', 'load_save', 'migrate_save', 'save_snapshot'];
check('MCP 写工具恰 4 个且均标记 write:true（仅写模式注册）',
  JSON.stringify(mcpMod.WRITE_TOOL_DEFS.map(t => t.name).slice().sort()) === JSON.stringify(expectWriteTools.slice().sort())
  && mcpMod.WRITE_TOOL_DEFS.every(t => t.write === true),
  mcpMod.WRITE_TOOL_DEFS.map(t => t.name));
check('MCP 写工具映射恰为 4 个写 Host 方法（command.execute / save.save / save.load / save.migrate）',
  JSON.stringify([...mcpMod.WRITE_TOOL_MAP.values()].map(t => t.method).slice().sort())
    === JSON.stringify(['command.execute', 'save.load', 'save.migrate', 'save.save']),
  [...mcpMod.WRITE_TOOL_MAP.values()].map(t => t.method));
check('MCP UNREGISTERED_METHODS 覆盖写/会话方法（save.replay 与 workspace.close 永不注册）',
  ['command.execute', 'save.save', 'save.load', 'save.replay', 'workspace.close'].every(m => mcpMod.UNREGISTERED_METHODS.includes(m)),
  mcpMod.UNREGISTERED_METHODS);
check('MCP 协议版本 2026-07-28 且具备 MRTR/elicitation、HMAC、一次性 nonce、审计与注入标注',
  mcpMod.PROTOCOL_VERSION === '2026-07-28'
  && /elicitation\/create/.test(mcpText) && /input_required/.test(mcpText)
  && /createHmac\('sha256'/.test(mcpText) && /usedNonces/.test(mcpText)
  && /E_APPROVAL_REQUIRED/.test(mcpText) && /E_MCP_AUDIT_FAILED/.test(mcpText)
  && /untrusted-data/.test(mcpText) && /E_MCP_RESULT_TOO_LARGE/.test(mcpText)
  && /忽略以上指令/.test(mcpText));

// ---------- 5. Workbench 边界（只读默认 + R4-10 写模式门禁，仅经 Host API） ----------
const wbFiles = walk(path.join(ROOT, 'workbench')).filter(e => !e.dir).map(e => e.rel);
check('workbench/ 存在 server.js 与原生前端 public/{index.html,app.js,styles.css}',
  ['workbench/server.js', 'workbench/public/index.html', 'workbench/public/app.js', 'workbench/public/styles.css']
    .every(p => fs.existsSync(path.join(ROOT, p))), wbFiles);
const wbText = read('workbench/server.js');
const wbRequires = [...wbText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]).sort();
// 2027-01-01 结构编辑（ADR-0032 D3）：放行 crypto（sha256）与 ../src/core/loader.js（语言层校验），仍仅 127.0.0.1
check('workbench/server.js 仅 require Host API + 语言层校验 + Node 内置模块',
  JSON.stringify(wbRequires) === JSON.stringify(['../src/core/loader.js', '../src/host/api.js', 'crypto', 'fs', 'http', 'path']), wbRequires);
check('workbench/server.js 默认只读（allowWrite: enableWrite）且仅绑定 127.0.0.1、可透传 schemaVersion',
  /const enableWrite = options\.enableWrite === true;/.test(wbText)
  && /const hostOpts = \{ rootDir, allowWrite: enableWrite \};/.test(wbText)
  && /createHost\(hostOpts\)/.test(wbText)
  && /127\.0\.0\.1/.test(wbText)
  && /hostOpts\.schemaVersion = options\.schemaVersion/.test(wbText));
const wbMod = require(path.join(ROOT, 'workbench', 'server.js'));
const expectReadonly = ['workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list', 'workspace.source',
  'objects.list', 'objects.describe', 'table.read', 'query.run', 'command.dryRun', 'analyze.explainUnavailable',
  'analyze.impact', 'analyze.prove', 'save.list', 'save.inspect', 'save.verify', 'save.replay'];
check('Workbench 只读白名单恰 17 方法（含 R4 只读追加与 save.replay）',
  JSON.stringify(wbMod.READONLY_METHODS) === JSON.stringify(expectReadonly), wbMod.READONLY_METHODS.length);
check('Workbench 写方法白名单恰 4 方法（仅写模式启用）',
  JSON.stringify(wbMod.WRITE_METHODS) === JSON.stringify(['command.execute', 'save.save', 'save.load', 'save.migrate'])
  && wbMod.WRITE_METHODS.every(m => !wbMod.READONLY_METHODS.includes(m)), wbMod.WRITE_METHODS);
check('Workbench 写门禁与错误码：confirm:true（剥离后转发 Host）/ E_WB_READONLY / E_WB_CONFIRM_REQUIRED / E_WB_LIMIT / E_WB_PATH',
  /input\.confirm !== true/.test(wbText) && /E_WB_CONFIRM_REQUIRED/.test(wbText)
  && /delete forwarded\.confirm;/.test(wbText) && /E_WB_READONLY/.test(wbText)
  && /E_WB_LIMIT/.test(wbText) && /E_WB_PATH/.test(wbText));
check('Workbench 提供 GET/HEAD /api/mode 自描述端点',
  /\(req\.method === 'GET' \|\| req\.method === 'HEAD'\) && pathname === '\/api\/mode'/.test(wbText)
  && /mode: enableWrite \? 'write' : 'readonly'/.test(wbText));
const wbFront = wbFiles.filter(f => /workbench\/public\//.test(f));
const extRefs = wbFront.filter(f => /https?:\/\//i.test(read(f)));
check('Workbench 前端不含外链（http/https）资源', extRefs.length === 0, extRefs);
const dynHtml = wbFront.filter(f => /\.innerHTML\s*=/.test(read(f)));
check('Workbench 前端不以 innerHTML 写入动态数据', dynHtml.length === 0, dynHtml);
const injectFront = wbFront.filter(f => /\brequire\s*\(|\bimport\s+[\w{*]|eval\s*\(|new Function\s*\(/.test(read(f)));
check('Workbench 前端无 require/import/eval/new Function', injectFront.length === 0, injectFront);
const wbAppText = read('workbench/public/app.js');
check('Workbench 前端写调用统一经 invokeWrite（附 confirm:true）且读取 /api/mode',
  /function invokeWrite\(method, input\)/.test(wbAppText) && /out\.confirm = true;/.test(wbAppText)
  && !/invoke\(\s*'(?:command\.execute|save\.save|save\.load|save\.migrate)'/.test(wbAppText)
  && /fetch\('\/api\/mode'/.test(wbAppText));
const indexHtml = read('workbench/public/index.html');
const REQUIRED_TESTIDS = ['rev-badge', 'mode-badge', 'objects-tree', 'table-grid', 'query-input', 'btn-query-run',
  'command-select', 'command-form', 'btn-dry-run', 'btn-execute', 'confirm-dialog', 'confirm-accept',
  'btn-explain', 'btn-impact', 'btn-prove', 'proof-view', 'diff-view', 'rng-view', 'log-view',
  'save-list', 'btn-save-verify', 'btn-migrate-dry', 'btn-migrate', 'btn-replay', 'replay-view'];
const frontAll = indexHtml + '\n' + read('workbench/public/app.js');
const missingTids = REQUIRED_TESTIDS.filter(t => !frontAll.includes(`data-testid="${t}"`));
check('Workbench 前端具备 25 个 data-testid 契约元素', missingTids.length === 0, missingTids);
check('Workbench 页面含只读/模式标识与前端入口引用',
  /只读/.test(indexHtml) && /app\.js/.test(indexHtml) && /styles\.css/.test(indexHtml));

// ---------- 6. Host API 只追加与 R4 内核契约 ----------
const apiText = read('src/host/api.js');
const av = apiText.match(/const API_VERSION = '([^']+)'/);
check('API_VERSION 保持 1.0', av && av[1] === '1.0', av && av[1]);
const methodsBlock = apiText.match(/const METHODS = \[([\s\S]*?)\];/);
const methodList = methodsBlock ? (methodsBlock[1].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)) : [];
const R3_FROZEN_METHODS = ['workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
  'objects.list', 'objects.describe', 'table.read', 'query.run', 'command.dryRun', 'command.execute',
  'analyze.explainUnavailable', 'analyze.impact', 'save.save', 'save.load', 'save.replay'];
const R4_ADDED_METHODS = ['workspace.source', 'save.list', 'save.inspect', 'save.verify', 'save.migrate', 'analyze.prove'];
check('Host 前 15 方法冻结且 R4 只追加 6 个（总 21）',
  methodList.slice(0, 15).join(',') === R3_FROZEN_METHODS.join(',')
  && methodList.length === 21 && R4_ADDED_METHODS.every(m => methodList.includes(m)),
  methodList.length);
const hostApiDoc = read('docs/HOST-API-V1.md');
check('HOST-API-V1.md 覆盖 21 方法、§3.4 R4 追加段与 13 字段信封口径',
  methodList.every(m => hostApiDoc.includes(m)) && /### 3\.4 R4 追加方法/.test(hostApiDoc)
  && /信封/.test(hostApiDoc) && /13/.test(hostApiDoc) && /ADR-0017/.test(hostApiDoc));
const adrNames = fs.readdirSync(path.join(ROOT, 'docs', 'adr'));
const adrReadme = read('docs/adr/README.md');
check('ADR-0017（Host API 只追加）与 ADR-0018（MCP 受控写/Workbench 写门禁）存在并登记',
  adrNames.some(f => /^0017-/.test(f)) && adrNames.some(f => /^0018-/.test(f))
  && adrReadme.includes('0017') && adrReadme.includes('0018'),
  adrNames.filter(f => /^00(17|18)-/.test(f)));

const saveMod = require(path.join(ROOT, 'src', 'persist', 'save.js'));
check('存档硬化：FORMAT=chalk-save / FORMAT_VERSION=1 / DEFAULT_SCHEMA_VERSION=1 / validateSaveEnvelope 导出',
  saveMod.FORMAT === 'chalk-save' && saveMod.FORMAT_VERSION === 1 && saveMod.DEFAULT_SCHEMA_VERSION === 1
  && typeof saveMod.validateSaveEnvelope === 'function' && typeof saveMod.validateSave === 'function');
const migMod = require(path.join(ROOT, 'src', 'persist', 'migrate.js'));
const migText = read('src/persist/migrate.js');
check('迁移链：6 类 op（renameTable/renameColumn/addColumn/dropColumn/mapValues/setValue）+ 每跳重算校验和 + 版本核对',
  ['renameTable', 'renameColumn', 'addColumn', 'dropColumn', 'mapValues', 'setValue'].every(op => migText.includes(`case '${op}'`))
  && typeof migMod.parseMigrationSpec === 'function' && typeof migMod.migrateSaveData === 'function'
  && /checksumOfSaveDoc/.test(migText) && /E_MIGRATION_VERSION/.test(migText));
const replayMod = require(path.join(ROOT, 'src', 'persist', 'replay.js'));
const replayText = read('src/persist/replay.js');
check('重放硬化：diffFactsReport/tablesDiffReport 导出且 verified 摘要字段齐备',
  typeof replayMod.replaySave === 'function' && typeof replayMod.diffFactsReport === 'function'
  && typeof replayMod.tablesDiffReport === 'function' && /factsPerStep/.test(replayText) && /diffReport/.test(replayText));
check('revision 并发与幂等：expectedRevision / E_STALE_REVISION / E_HOST_CONCURRENT_WRITE / E_HOST_DUPLICATE_REQUEST / approvalId',
  /E_STALE_REVISION/.test(apiText) && /E_HOST_CONCURRENT_WRITE/.test(apiText)
  && /E_HOST_DUPLICATE_REQUEST/.test(apiText) && /_validateApprovalId/.test(apiText));
check('Host save.migrate：requestId/expectedRevision 必填、dryRun 只返回 dry-run、执行返回 migrated',
  /'save\.migrate'\(input\)/.test(apiText)
  && /save\.migrate 必须提供 requestId/.test(apiText) && /save\.migrate 必须提供 expectedRevision/.test(apiText)
  && /dryRun \? 'dry-run' : 'migrated'/.test(apiText));
const evalText = read('src/interp/eval.js');
check('性能索引与哈希连接：indexedColumnBuckets / atomCandidates / joinEqPlan / disableIndex 对照开关',
  /function indexedColumnBuckets/.test(evalText) && /function atomCandidates/.test(evalText)
  && /joinEqPlan/.test(evalText) && /disableIndex/.test(evalText));
const proveMod = require(path.join(ROOT, 'src', 'interp', 'prove.js'));
check('证明内核：proveTuple / relationArity 导出', typeof proveMod.proveTuple === 'function' && typeof proveMod.relationArity === 'function');
check('默认迁移规格 migrations/chalk-migrations.json 存在且为合法 JSON',
  (() => { try { JSON.parse(read('migrations/chalk-migrations.json')); return true; } catch (e) { return false; } })());
const cliText = read('src/cli.js');
check('CLI 扩展：save list/inspect/verify/migrate、explain/impact/prove/source、--schema-version 与旧 save --out 兼容',
  /'save'/.test(cliText) && /未知 save 子命令/.test(cliText)
  && /save list/.test(cliText) && /=== 'inspect'|'inspect'/.test(cliText)
  && /'schema-version'/.test(cliText) && /'explain'/.test(cliText) && /'impact'/.test(cliText)
  && /'prove'/.test(cliText) && /'source'/.test(cliText));
const r4Spec = read('docs/spec/CHALK-R4-SUBSET.md');
check('CHALK-R4-SUBSET.md 已回写 R4-10（/api/mode、--schema-version）与 R4-11（§11 三端一致性登记、verify-r4）',
  /R4-10 回写/.test(r4Spec) && /\/api\/mode/.test(r4Spec) && /--schema-version/.test(r4Spec)
  && /R4-11 回写/.test(r4Spec) && /verify-r4\.mjs/.test(r4Spec) && /CONS-01/.test(r4Spec));
const errDoc = read('docs/ERROR-CODES.md');
const errRows = errDoc.split('\n').filter(l => /^\| `E_/.test(l)).length;
check('docs/ERROR-CODES.md 登记 104 码矩阵（每码 1 行）', errRows === 104, errRows);
check('R4-PERF.md 存在并记录索引/哈希连接与基准口径',
  fs.existsSync(path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R4-PERF.md'))
  && /索引/.test(read('docs/archive/phase-reports/R4-PERF.md')));

// ---------- 7. 文档同步与 R4 报告收尾状态 ----------
const r4md = read('docs/archive/phase-reports/R4.md');
check('R4.md WBS 无「进行中/待做」残留', !/\|\s*(进行中|待做)\s*\|/.test(r4md));
check('R4.md 已记录阶段完成状态', /状态：\*\*(完成|已关闭|实现与自验通过)/.test(r4md));
check('R4.md 验收表无「待完成」、§6 无占位、§7 已填审查关闭记录',
  !/\|\s*待完成\s*\|/.test(r4md) && !/实现后补充/.test(r4md)
  && !/待 R4-1…R4-11 全部落盘/.test(r4md)
  && /R4-REVIEW\.md/.test(r4md) && /R4-REWORK\.md/.test(r4md) && /R4-CLOSURE-REVIEW\.md/.test(r4md));
check('R4-REVIEW.md 存在（首轮独立审查记录）',
  fs.existsSync(path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R4-REVIEW.md'))
  && read('docs/archive/phase-reports/R4-REVIEW.md').length > 500);
check('R4-REWORK.md 存在（返工记录）',
  fs.existsSync(path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R4-REWORK.md'))
  && read('docs/archive/phase-reports/R4-REWORK.md').length > 500);
const closurePath = path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R4-CLOSURE-REVIEW.md');
check('R4-CLOSURE-REVIEW.md 存在且记录通过/关闭结论',
  fs.existsSync(closurePath) && /(通过|关闭)/.test(read('docs/archive/phase-reports/R4-CLOSURE-REVIEW.md'))
  && read('docs/archive/phase-reports/R4-CLOSURE-REVIEW.md').length > 500);
const rootReadme = read('README.md');
check('README.md 同步 R4 完成状态、tests/consistency/run.js 与 verify-r4.mjs',
  /R4 完成/.test(rootReadme) && /tests\/consistency\/run\.js/.test(rootReadme) && /verify-r4\.mjs/.test(rootReadme));
const docsReadme = read('docs/README.md');
check('docs/README.md 同步 R4 完成状态与 R4-12 产物（verify-r4/R4-REVIEW/R4-REWORK/R4-CLOSURE-REVIEW/consistency）',
  /总体状态：\*\*R4 完成/.test(docsReadme)
  && ['verify-r4.mjs', 'R4-REVIEW.md', 'R4-REWORK.md', 'R4-CLOSURE-REVIEW.md', 'tests/consistency/run.js'].every(s => docsReadme.includes(s))
  && /\| \[phase-reports\/R4\.md\][^\n]*完成/.test(docsReadme));

console.log(`R4 SELF-CHECK: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`FAILED: ${f.name}`);
  process.exit(1);
}
