#!/usr/bin/env node
'use strict';

// R3 自验脚本：复跑 R1/R2 回归 + R3 全部套件（语言/一致性/Host API v1/MCP/Workbench/原型），
// 并只读检查实现形态、客户端边界、文档与规范同步、R3 报告收尾状态。
// 运行：node scripts/verify/verify-r3.mjs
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

console.log('R3 self-check');

// ---------- 1. 回归与一致性 ----------
const r1 = runNode(['tests/run.js']);
const r1m = r1.stdout.match(/SUMMARY total=(\d+) passed=(\d+) failed=(\d+) skipped=(\d+)/);
check('R1 回归 tests/run.js 全绿（0 failed / 0 skipped）',
  r1.status === 0 && !!r1m && r1m[1] === r1m[2] && r1m[3] === '0' && r1m[4] === '0',
  r1m ? r1m[0] : r1.stdout.slice(-300));

const conf = runNode(['tests/conformance/run.js']);
const cm = conf.stdout.match(/CONFORMANCE total=(\d+) passed=(\d+) failed=(\d+) coverageFailures=(\d+)/);
check('一致性入口 tests/conformance/run.js 全过（含 R3 规范示例与 Host API v1）',
  conf.status === 0 && !!cm && cm[1] === cm[2] && cm[3] === '0' && cm[4] === '0',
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

const r3t = runNode(['tests/r3/run.js']);
const r3m = r3t.stdout.match(/R3-TESTS total=(\d+) passed=(\d+) failed=(\d+)/);
check('R3 语言层单测 tests/r3/run.js 全过（≥49 项）',
  r3t.status === 0 && !!r3m && Number(r3m[1]) >= 49 && r3m[1] === r3m[2] && r3m[3] === '0',
  r3m ? r3m[0] : (r3t.stdout.slice(-300) + r3t.stderr.slice(-300)));

const mcp = runNode(['tests/mcp/run.js']);
const mcpm = mcp.stdout.match(/MCP-TESTS total=(\d+) passed=(\d+) failed=(\d+)/);
check('MCP 协议/只读测试 tests/mcp/run.js 全过（≥23 项，含入参 schema 校验）',
  mcp.status === 0 && !!mcpm && Number(mcpm[1]) >= 23 && mcpm[1] === mcpm[2] && mcpm[3] === '0',
  mcpm ? mcpm[0] : (mcp.stdout.slice(-300) + mcp.stderr.slice(-300)));

const wb = runNode(['tests/workbench/e2e.js']);
const wbm = wb.stdout.match(/WORKBENCH-E2E total=(\d+) passed=(\d+) failed=(\d+)/);
check('Workbench E2E tests/workbench/e2e.js 全过（≥24 项）',
  wb.status === 0 && !!wbm && Number(wbm[1]) >= 24 && wbm[1] === wbm[2] && wbm[3] === '0',
  wbm ? wbm[0] : (wb.stdout.slice(-300) + wb.stderr.slice(-300)));

const proto = runNode(['prototypes/workbench-query/e2e.js']);
const pm = proto.stdout.match(/共 (\d+) 项：通过 (\d+)，失败 (\d+)/);
check('R2 原型 E2E 仍全过（20 项，0 失败）',
  proto.status === 0 && !!pm && pm[1] === pm[2] && pm[3] === '0',
  pm ? pm[0] : (proto.stdout.slice(-300) + proto.stderr.slice(-300)));

const vr1 = runNode(['scripts/verify/verify-r1.mjs']);
const v1m = vr1.stdout.match(/R1 SELF-CHECK: (\d+) passed, (\d+) failed/);
check('verify-r1.mjs 在 R3 相位口径下全过（0 failed）', vr1.status === 0 && !!v1m && v1m[2] === '0', v1m ? v1m[0] : vr1.stdout.slice(-300));
const vr2 = runNode(['scripts/verify/verify-r2.mjs']);
const v2m = vr2.stdout.match(/R2 SELF-CHECK: (\d+) passed, (\d+) failed/);
check('verify-r2.mjs 在 R3 相位口径下全过（0 failed）', vr2.status === 0 && !!v2m && v2m[2] === '0', v2m ? v2m[0] : vr2.stdout.slice(-300));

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

// ---------- 4. MCP 边界（只读骨架，仅经 Host API） ----------
const mcpText = read('src/mcp/server.js');
const mcpRequires = [...mcpText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]).sort();
// R4 相位口径同步：R4-9 受控写新增 crypto（HMAC-SHA256 签名 requestState），仍仅 Host API + Node 内置模块
check('src/mcp/server.js 仅 require Host API 与 Node 内置模块（R4-9 含 crypto）',
  JSON.stringify(mcpRequires) === JSON.stringify(['../host/api.js', 'crypto', 'fs', 'path', 'readline', 'util']), mcpRequires);
check('src/mcp/server.js 不 require core/sema/interp/runtime/persist',
  !/require\([^)]*src\/(core|sema|interp|runtime|persist)/.test(mcpText) && !/require\([^)]*\.\.\/(core|sema|interp|runtime|persist)/.test(mcpText));
// R4 相位口径同步：R4-9 起写模式经 --enable-write / CHALK_MCP_ENABLE_WRITE=1 显式开启，
// Host 以 hostOpts.allowWrite = enableWrite 构造（enableWrite 默认 false，只读模式仍 allowWrite:false）
check('src/mcp/server.js 以 allowWrite:false 构造 Host（R4-9：默认只读，写模式显式开启）',
  /createHost\([^)]*allowWrite\s*:\s*false/.test(mcpText)
  || (/allowWrite\s*:\s*enableWrite/.test(mcpText)
    && /const enableWrite = argv\.includes\('--enable-write'\) \|\| env\.CHALK_MCP_ENABLE_WRITE === '1'/.test(mcpText)));
const mcpMod = require(path.join(ROOT, 'src', 'mcp', 'server.js'));
const expectTools = ['chalk_validate', 'chalk_open', 'chalk_list_objects', 'chalk_describe_object', 'chalk_read_table', 'chalk_query', 'chalk_dry_run', 'chalk_impact', 'chalk_workspace_list'];
const toolNames = mcpMod.TOOL_DEFS.map(t => t.name).slice().sort();
check('MCP 注册恰 9 个只读工具', JSON.stringify(toolNames) === JSON.stringify(expectTools.slice().sort()), toolNames);
const writeHost = ['command.execute', 'save.save', 'save.load', 'save.replay', 'workspace.close'];
const toolHosts = Object.values(mcpMod.TOOL_MAP).map(t => t.hostMethod || t.method || t.host);
check('MCP 未注册任何写/会话 Host 方法（UNREGISTERED_METHODS 全量覆盖且不在工具映射中）',
  writeHost.every(m => mcpMod.UNREGISTERED_METHODS.includes(m)) && !toolHosts.some(m => writeHost.includes(m)), toolHosts);
check('MCP 协议版本为 2026-07-28', mcpMod.PROTOCOL_VERSION === '2026-07-28', mcpMod.PROTOCOL_VERSION);
check('MCP 工具映射的 Host 方法均为只读', toolHosts.every(hm => typeof hm === 'string' && !writeHost.includes(hm)), toolHosts);

// ---------- 5. Workbench 边界（只读外壳，仅经 Host API） ----------
const wbFiles = walk(path.join(ROOT, 'workbench')).filter(e => !e.dir).map(e => e.rel);
check('workbench/ 存在 server.js 与原生前端 public/{index.html,app.js,styles.css}',
  ['workbench/server.js', 'workbench/public/index.html', 'workbench/public/app.js', 'workbench/public/styles.css']
    .every(p => fs.existsSync(path.join(ROOT, p))), wbFiles);
const wbText = read('workbench/server.js');
const wbRequires = [...wbText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]).sort();
// 2027-01-01 结构编辑（ADR-0032 D3）：放行 crypto（sha256）与 ../src/core/loader.js（语言层校验），仍仅 127.0.0.1
check('workbench/server.js 仅 require Host API + 语言层校验 + Node 内置模块',
  JSON.stringify(wbRequires) === JSON.stringify(['../src/core/loader.js', '../src/host/api.js', 'crypto', 'fs', 'http', 'path']), wbRequires);
// R4-10：默认只读仍以 allowWrite:false 语义构造 Host；写模式经 --enable-write 显式开启（allowWrite: enableWrite）
// R4-10 实现回写：Host 选项先聚合为 hostOpts（可选透传 schemaVersion 供迁移联调），再 createHost(hostOpts)
check('workbench/server.js 以 allowWrite:false 构造 Host 且仅绑定 127.0.0.1',
  (/createHost\([^)]*allowWrite\s*:\s*false/.test(wbText)
    || (/const enableWrite = options\.enableWrite === true;/.test(wbText)
      && /const hostOpts = \{ rootDir, allowWrite: enableWrite \};/.test(wbText)
      && /createHost\(hostOpts\)/.test(wbText)))
  && /127\.0\.0\.1/.test(wbText));
const wbMod = require(path.join(ROOT, 'workbench', 'server.js'));
// 规范 §10：workspace.close 属会话收尾，白名单可含；写方法（command.execute / save.*）一律不得进入白名单
// R4：save.replay 在 Workbench 为只读重放入口（§4.2/§8.2）；会话收尾 workspace.close 亦属只读壳
const wbForbidden = writeHost.filter(m => m !== 'workspace.close' && m !== 'save.replay');
check('Workbench 只读白名单含只读方法、不含写方法（command.execute / save.*）',
  wbMod.READONLY_METHODS.includes('query.run') && wbMod.READONLY_METHODS.includes('analyze.impact')
  && wbForbidden.every(m => !wbMod.READONLY_METHODS.includes(m)), wbMod.READONLY_METHODS);
check('Workbench 403 错误码为 E_WB_READONLY', /E_WB_READONLY/.test(wbText));
const wbFront = wbFiles.filter(f => /workbench\/public\//.test(f));
const extRefs = wbFront.filter(f => /https?:\/\//i.test(read(f)));
check('Workbench 前端不含外链（http/https）资源', extRefs.length === 0, extRefs);
const dynHtml = wbFront.filter(f => /\.innerHTML\s*=/.test(read(f)));
check('Workbench 前端不以 innerHTML 写入动态数据', dynHtml.length === 0, dynHtml);
const indexHtml = read('workbench/public/index.html');
check('Workbench 页面含只读标识与前端入口引用', /只读/.test(indexHtml) && /app\.js/.test(indexHtml) && /styles\.css/.test(indexHtml));

// ---------- 6. Host API v1 冻结与文档同步 ----------
const apiText = read('src/host/api.js');
const av = apiText.match(/const API_VERSION = '([^']+)'/);
check('API_VERSION 为 1.0', av && av[1] === '1.0', av && av[1]);
const methodsBlock = apiText.match(/const METHODS = \[([\s\S]*?)\];/);
const methodList = methodsBlock ? (methodsBlock[1].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)) : [];
// R4（ADR-0017）：前 15 方法名/顺序冻结，R4 只追加 6 个（总 21）
const R3_FROZEN_METHODS = ['workspace.validate', 'workspace.open', 'workspace.close', 'workspace.list',
'objects.list', 'objects.describe', 'table.read', 'query.run', 'command.dryRun', 'command.execute',
'analyze.explainUnavailable', 'analyze.impact', 'save.save', 'save.load', 'save.replay'];
const R4_ADDED_METHODS = ['workspace.source', 'save.list', 'save.inspect', 'save.verify', 'save.migrate', 'analyze.prove'];
check('Host 前 15 方法冻结且 R4 追加至 21（含 workspace.list / analyze.impact）',
methodList.slice(0, 15).join(',') === R3_FROZEN_METHODS.join(',') && methodList.length === 21
&& R4_ADDED_METHODS.every(m => methodList.includes(m)), methodList.length);
const apiDoc = read('docs/HOST-API-V1.md');
check('HOST-API-V1.md 存在且覆盖 15 方法 / 13 信封字段 / 4 类 Host 错误码',
  methodList.every(m => apiDoc.includes(m)) && apiDoc.includes('13') && apiDoc.includes('E_HOST_STALE_CURSOR') && apiDoc.includes('E_PERMISSION_DENIED') && apiDoc.includes('E_ARG_MISSING') && apiDoc.includes('E_INTERNAL'));
const adrFiles = fs.readdirSync(path.join(ROOT, 'docs', 'adr')).filter(f => /^0016-/.test(f));
check('ADR-0016 存在并登记在 docs/adr/README.md',
  adrFiles.length === 1 && read('docs/adr/README.md').includes('0016'), adrFiles);
const r3Spec = read('docs/spec/CHALK-R3-SUBSET.md');
const r3Blocks = (r3Spec.match(/```chalk-(file|query|open)\b/g) || []).length;
check('CHALK-R3-SUBSET.md §11 可执行示例块 ≥12', r3Blocks >= 12, r3Blocks);
check('CHALK-R3-SUBSET.md 信封字段计数为 13', /信封字段集合冻结（13\s*个）/.test(r3Spec));

// 规范 §8 摘表 ↔ HOST-API-V1.md §3 ↔ 实现 三者逐格机械核对（R3-REVIEW A03）
function sectionOf(doc, startMarker, endMarker) {
  const i = doc.indexOf(startMarker);
  if (i < 0) return '';
  const rest = doc.slice(i + startMarker.length);
  const j = rest.indexOf(endMarker);
  return j < 0 ? rest : rest.slice(0, j);
}
function parseMethodTable(section, hasIndexCol) {
  const out = [];
  for (const line of section.split('\n')) {
    if (!/^\|/.test(line)) continue;
    const cells = line.split('|').slice(1, -1).map(c => c.trim());
    if (!cells.length) continue;
    const nameCell = hasIndexCol ? cells[1] : cells[0];
    const m = nameCell && nameCell.match(/^`([^`]+)`/);
    if (!m) continue;
    const off = hasIndexCol ? 1 : 0;
    out.push({
      method: m[1],
      rwBase: (cells[1 + off] || '').replace(/\*\*[^*]*\*\*/g, '').trim().split('（')[0].trim(),
      input: cells[2 + off] || '',
      data: cells[3 + off] || '',
      raw: cells.join(' | '),
    });
  }
  return out;
}
const spec8 = parseMethodTable(sectionOf(r3Spec, '## 8. Host API v1 冻结', '## 9. MCP'), false);
const host3 = parseMethodTable(sectionOf(apiDoc, '## 3. 方法表', '### 3.1'), true);
check('规范 §8 方法表恰 15 行且方法名/顺序与实现前 15 一致',
spec8.length === 15 && JSON.stringify(spec8.map(r => r.method)) === JSON.stringify(methodList.slice(0, 15)),
spec8.map(r => r.method));
check('规范 §8 方法表读写归类与 HOST-API-V1.md §3 逐方法一致',
  host3.length === 15 && spec8.every((r, i) => host3[i].method === r.method && host3[i].rwBase === r.rwBase),
  spec8.map((r, i) => `${r.method}:${r.rwBase}/${host3[i] && host3[i].rwBase}`).join(', '));
const spec8By = Object.fromEntries(spec8.map(r => [r.method, r]));
check('规范 §8 关键字段与 HOST-API-V1.md 一致（impact/explain/validate/open/save.*）',
  /affectedOperations/.test(spec8By['analyze.impact'].data)
  && /affectedRules/.test(spec8By['analyze.impact'].data)
  && /`command`/.test(spec8By['analyze.explainUnavailable'].input) && /`args\?`/.test(spec8By['analyze.explainUnavailable'].input)
  && /`workspaceId`/.test(spec8By['workspace.validate'].input) && /evalLimit/.test(spec8By['workspace.validate'].input)
  && /savePath\?/.test(spec8By['workspace.open'].input) && /instanceId/.test(spec8By['workspace.open'].data)
  && /expectedRevision/.test(spec8By['save.save'].input) && /formatVersion/.test(spec8By['save.save'].data)
  && /expectedRevision/.test(spec8By['save.load'].input) && spec8By['save.load'].rwBase === '写'
  && /savePath/.test(spec8By['save.replay'].input) && spec8By['save.replay'].rwBase === '只读'
  && spec8By['command.execute'].rwBase === '写' && /result/.test(spec8By['command.execute'].data));
check('规范 §9 记录 tools/call schema 校验与 capabilities 只宣告 tools/resources',
  /E_MCP_INVALID_PARAMS/.test(sectionOf(r3Spec, '## 9. MCP', '## 10.')) && /不宣告 `prompts`/.test(sectionOf(r3Spec, '## 9. MCP', '## 10.')));
// N02/N03 复核加固：反引号标识符整格包含 + describe 扁平口径 + 模板体内 IMPORT 错误码口径
function backtickTokens(s) {
  const set = new Set();
  for (const m of String(s).matchAll(/`([^`]+)`/g)) {
    for (const t of (m[1].match(/[A-Za-z_][A-Za-z0-9_]*/g) || [])) set.add(t);
  }
  return set;
}
const tokenDrift = [];
for (let i = 0; i < Math.min(spec8.length, host3.length); i++) {
  for (const col of ['input', 'data']) {
    const s = backtickTokens(spec8[i][col]);
    const miss = [...backtickTokens(host3[i][col])].filter(t => !s.has(t));
    if (miss.length) tokenDrift.push(`${spec8[i].method}.${col}:${miss.join(',')}`);
  }
}
check('规范 §8 每行输入/data 覆盖 HOST-API-V1.md §3 同格全部反引号标识符', spec8.length === 15 && tokenDrift.length === 0, tokenDrift);
check('规范 §8 objects.describe 为扁平对象且 objects.list 带类型注记',
  /扁平对象/.test(spec8By['objects.describe'].data) && !/\{\s*object\s*\}/.test(spec8By['objects.describe'].data)
  && /kinds\?: string\[\]/.test(spec8By['objects.list'].input) && /filter\?: string/.test(spec8By['objects.list'].input));
check('规范 §2.4/§6/§7 将模板体内 IMPORT 归为 E_PARSE_UNEXPECTED（与 parser 一致）',
  /模板体内\*\*不允许\*\*[^\n]*E_PARSE_UNEXPECTED/.test(r3Spec)
  && /模板体内的 `IMPORT`\/`MODULE`\/`EXPORT`、嵌套 `TEMPLATE` 不走 `E_MODULE_\*`/.test(r3Spec)
  && /\| `E_MODULE_IMPORT` \| load \|[^\n]*模板体内的 `IMPORT` 属语法期 `E_PARSE_UNEXPECTED`/.test(r3Spec));

// ---------- 7. R3 报告与返工记录 ----------
const r3md = read('docs/archive/phase-reports/R3.md');
check('R3.md WBS 无「进行中/待做」残留', !/\|\s*(进行中|待做)\s*\|/.test(r3md));
check('R3.md 已记录阶段完成状态', /状态：\*\*(完成|实现与自验通过)/.test(r3md));
check('R3-REWORK.md 存在', fs.existsSync(path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R3-REWORK.md')));

console.log(`R3 SELF-CHECK: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`FAILED: ${f.name}`);
  process.exit(1);
}
