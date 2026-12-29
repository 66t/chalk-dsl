#!/usr/bin/env node
// R0 自验脚本（只读）：核对文档/ADR/规范锚点/MCP fixtures/边界目录。
// 仅用于 R0 收口自验，不修改任何文件，不属于 src/tests/workbench 生产代码。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const checks = [];

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}
function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}
function check(name, fn) {
  try {
    const detail = fn();
    checks.push({ ok: true, name, detail });
  } catch (err) {
    checks.push({ ok: false, name, detail: err?.message || String(err) });
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  const ak = Object.keys(a).sort();
  const bk = Object.keys(b).sort();
  return ak.length === bk.length && ak.every((k, i) => k === bk[i] && deepEqual(a[k], b[k]));
}

const REQUIRED_DOCS = [
  'docs/README.md',
  'docs/archive/plans/GRL-PROJECT-PLAN.md',
  'docs/archive/spec/CHALK-SPEC-v0.1-draft.md',
  'docs/research/README.md',
  'docs/research/01-PROBLEM-DEFINITION.md',
  'docs/research/02-DOMAIN-MODEL.md',
  'docs/research/03-RULE-MODEL.md',
  'docs/research/04-EXECUTION-SEMANTICS.md',
  'docs/research/05-TECHNICAL-ARCHITECTURE.md',
  'docs/research/06-CANDIDATE-LANGUAGE-DESIGNS.md',
  'docs/research/07-PROTOTYPE-AND-PHASE-PLAN.md',
  'docs/research/08-REFERENCE-RESEARCH.md',
  'docs/research/09-THREE-CASE-SEMANTIC-DRAFTS.md',
  'docs/research/10-ADVERSARIAL-REVIEW.md',
  'docs/research/11-WORKBENCH-INFORMATION-ARCHITECTURE.md',
  'docs/research/12-MCP-SPEC-AND-SECURITY.md',
  'docs/research/13-HOST-API-AND-CLIENT-MAPPING.md',
  'docs/archive/phase-reports/R0.md',
  'docs/archive/phase-reports/R0-AUDIT-REPORT.md',
];

check('R0 必需文档齐全', () => {
  const missing = REQUIRED_DOCS.filter((f) => !exists(f) || fs.statSync(path.join(ROOT, f)).size === 0);
  assert(missing.length === 0, `缺失或为空：${missing.join(', ')}`);
  const researchCount = fs.readdirSync(path.join(ROOT, 'docs/research')).filter((f) => f.endsWith('.md')).length;
  // 2026-12-30 方向校正：16/17 已挂起并归档到 docs/archive/superseded/2026-12-30/research/，计数回到 R0 的 14（01–13 + README）
  assert(researchCount === 14, `research md 数量应为 14（01–13 + README；16/17 已归档），实际 ${researchCount}`);
  return `${REQUIRED_DOCS.length} 个文档存在；research_md=${researchCount}`;
});

check('ADR-0001…0015 全部 Accepted（后续 ADR-0016…0020 另行记录）', () => {
  const dir = path.join(ROOT, 'docs/adr');
  const adrFiles = fs.readdirSync(dir).filter((f) => /^\d{4}-.*\.md$/.test(f)).sort();
  assert(adrFiles.length >= 15, `ADR 数量应 ≥ 15，实际 ${adrFiles.length}`);
  const r0Files = adrFiles.filter((f) => /^(000[1-9]|001[0-5])-/.test(f));
  assert(r0Files.length === 15, `ADR-0001…0015 应为 15 个，实际 ${r0Files.length}`);
  const bad = [];
  for (const f of r0Files) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = text.match(/^-\s*状态：(.+)$/m);
    if (!m || !/Accepted/.test(m[1])) bad.push(f);
  }
  assert(bad.length === 0, `未 Accepted：${bad.join(', ')}`);
  return `r0_adr=15，全部 Accepted；当前 ADR 总数=${adrFiles.length}`;
});

check('规范 v0.1-draft5 与关键锚点', () => {
  const spec = read('docs/archive/spec/CHALK-SPEC-v0.1-draft.md');
  assert(/v0\.1-draft5/.test(spec), '缺少 v0.1-draft5');
  const anchors = [
    'SPEC-TYPE-008', 'SPEC-QUERY-016', 'SPEC-QUERY-020', 'SPEC-SAVE-003', 'SPEC-SAVE-004',
    'SPEC-TX-010', 'SPEC-TX-011', 'SPEC-TX-012', 'SPEC-TX-013', 'SPEC-TX-014',
    'SPEC-PERSIST-001', 'SPEC-PERSIST-008', 'SPEC-DIAG-001', 'SPEC-DIAG-002',
    'E_HOST_STALE_CURSOR', 'E_HOST_CONCURRENT_WRITE', 'E_HOST_DUPLICATE_REQUEST',
    'E_HOST_PATH_OUTSIDE_WORKSPACE',
  ];
  const missing = anchors.filter((a) => !spec.includes(a));
  assert(missing.length === 0, `规范缺少锚点：${missing.join(', ')}`);
  return `锚点 ${anchors.length}/${anchors.length}`;
});

check('MCP 工具名在 12/13 一一对应', () => {
  const d12 = read('docs/research/12-MCP-SPEC-AND-SECURITY.md');
  const d13 = read('docs/research/13-HOST-API-AND-CLIENT-MAPPING.md');
  const tools = [
    'open_workspace', 'list_objects', 'describe_object', 'validate_workspace', 'read_table',
    'query', 'explain_query', 'dry_run_command', 'explain_unavailable', 'prove', 'impact',
    'list_saves', 'inspect_save', 'verify_save', 'replay',
    'execute_command', 'save_snapshot', 'load_save', 'migrate_save',
  ];
  const missing12 = tools.filter((t) => !d12.includes('`' + t + '`'));
  const missing13 = tools.filter((t) => !d13.includes('`' + t + '`'));
  assert(missing12.length === 0, `12 缺少工具：${missing12.join(', ')}`);
  assert(missing13.length === 0, `13 缺少工具：${missing13.join(', ')}`);
  for (const [label, text] of [['12', d12], ['13', d13]]) {
    for (const stale of ['workspace.describe', 'E_DUPLICATE_REQUEST', 'E_STALE_CURSOR', 'E_CONCURRENT_WRITE', 'E_PATH_OUTSIDE_WORKSPACE']) {
      assert(!text.includes(stale), `${label} 残留旧名：${stale}`);
    }
  }
  return `工具 ${tools.length} 个；12/13 对齐，无旧错误名`;
});

const FIXTURE_NAMES = [
  'server-discover.request.json', 'server-discover.result.json', 'tools-list.result.json',
  'read-table.tools-call.request.json', 'read-table.tools-call.result.json',
  'query.tools-call.request.json', 'query.tools-call.result.json',
  'execute-command.input-required.json', 'execute-command.retry.request.json',
  'execute-command.result.json', 'error-stale-revision.result.json', 'error-unknown-tool.json',
];

check('MCP fixtures 12 个 JSON 可解析且结果自洽', () => {
  const dir = path.join(ROOT, 'docs/research/fixtures/mcp');
  const actual = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  assert(actual.length === 12, `JSON 数量应为 12，实际 ${actual.length}`);
  for (const f of FIXTURE_NAMES) assert(actual.includes(f), `缺少 fixture：${f}`);
  const parsed = {};
  for (const f of actual) parsed[f] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

  const resultExpect = {
    'read-table.tools-call.result.json': { tool: 'read_table', phase: null, isError: false },
    'query.tools-call.result.json': { tool: 'query', phase: null, isError: false },
    'execute-command.result.json': { tool: 'execute_command', phase: null, isError: false },
    'error-stale-revision.result.json': { tool: 'execute_command', phase: 'command', isError: false },
  };
  const commonKeys = [
    'ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
    'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion', 'tool',
  ].sort();
  for (const [f, exp] of Object.entries(resultExpect)) {
    const j = parsed[f];
    assert(j?.result?.content?.[0]?.text, `${f} 缺少 content[0].text`);
    const sc = j.result.structuredContent;
    const textEnvelope = JSON.parse(j.result.content[0].text);
    assert(deepEqual(sc, textEnvelope), `${f}: content.text 与 structuredContent 不一致`);
    assert(deepEqual(Object.keys(sc).sort(), commonKeys), `${f}: 包络字段不一致`);
    assert(sc.tool === exp.tool, `${f}: tool 应为 ${exp.tool}`);
    assert(sc.phase === exp.phase, `${f}: phase 应为 ${JSON.stringify(exp.phase)}`);
    assert(j.result.isError === exp.isError, `${f}: isError 应为 ${exp.isError}`);
    assert(sc.apiVersion === '0.9-draft', `${f}: apiVersion 应为 0.9-draft`);
  }
  const ex = parsed['execute-command.result.json'].result.structuredContent;
  assert(deepEqual(Object.keys(ex.data).sort(), ['diff', 'requestId', 'result', 'rngDraws']), 'execute_command data 字段与 13 不一致');
  assert(!('approvalId' in ex.data), 'execute_command data 不应含 approvalId');
  const err = parsed['error-stale-revision.result.json'].result.structuredContent;
  assert(err.ok === false && err.code === 'E_STALE_REVISION', '错误样例应为 E_STALE_REVISION');
  const list = parsed['tools-list.result.json'].result.tools.map((t) => t.name);
  assert(['open_workspace', 'read_table', 'query'].every((n) => list.includes(n)), 'tools/list 样例缺基础工具');
  return '12/12 可解析；结果样例 text 与 structuredContent 一致';
});

check('R0 边界（历史断言，2026-12-28 校准）：R0 期间无 workbench/prototypes；当前 workbench/ 属 R4 产物', () => {
  // R0 收口时仓库无 workbench/ 与 docs/research/prototypes/；R4 之后 workbench/ 已落地。
  // 保留 R0 边界中仍适用的一半：docs/research/prototypes/ 不存在；并确认 workbench/ 已由 R4 交付而非 R0 遗留。
  assert(!exists('docs/research/prototypes'), 'docs/research/prototypes/ 不应存在');
  assert(exists('workbench/server.js'), 'workbench/server.js 应存在（R4 交付）');
  return 'docs/research/prototypes 不存在；workbench/server.js 存在（R4）';
});

check('关键整改文本存在', () => {
  const d08 = read('docs/research/08-REFERENCE-RESEARCH.md');
  const d09 = read('docs/research/09-THREE-CASE-SEMANTIC-DRAFTS.md');
  const d11 = read('docs/research/11-WORKBENCH-INFORMATION-ARCHITECTURE.md');
  assert(d08.includes('未检索') && d08.includes('覆盖矩阵'), '08 缺覆盖矩阵/未检索披露');
  assert(d09.includes('SingleRequirementPerQuest') && d09.includes('NOT EXISTS') && d09.includes('六类'), '09 缺约束/六类分析');
  assert(d11.includes('当前不可复跑'), '11 缺历史证据降级声明');
  return '08 矩阵/backlog、09 约束与六类、11 降级声明均在';
});

let failed = 0;
for (const c of checks) {
  if (c.ok) console.log(`  ✓ ${c.name} — ${c.detail}`);
  else { failed++; console.log(`  ✗ ${c.name} — ${c.detail}`); }
}
const passed = checks.length - failed;
console.log(`\n===== R0 SELF-CHECK: ${passed} passed, ${failed} failed =====`);
process.exit(failed ? 1 : 0);
