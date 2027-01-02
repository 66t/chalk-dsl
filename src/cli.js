#!/usr/bin/env node
'use strict';

// CHALK CLI（规则工程命令行 + 高级接口；语言版本 0.4 默认；0.1 / 0.2 / 0.3 经 --lang 或 CHALK_LANG 显式选择）：
// 常用命令按「规则工程」工作（工程名 → 自动定位 system.chalk / content.chalkc / 语言版本）；
// 高级命令直接给文件路径。只做参数适配与结果展示，所有语义/校验/执行/存档都经 Host API。
const path = require('path');
const { createHost, API_VERSION, loadVisibilityPolicyFile } = require('./host/api');
const projects = require('./app/projects');

const USAGE = `CHALK CLI（规则工程命令行；全部规则语义、校验、执行、存档经 Host 判定）

常用（按规则工程，不写文件路径）:
  node src/cli.js projects                     列出内置示例、我的规则书与最近打开
  node src/cli.js new <名称>                    新建一份规则书（projects/<名称>）
  node src/cli.js open <工程>                   打开并校验规则书，打印规则书与当前局面摘要
  node src/cli.js check <工程>                  只校验规则书（诊断带行列）
  node src/cli.js objects <工程> [--kind <kind>] [--name <name>] [--json]
  node src/cli.js table <工程> --name <Table> [--columns a,b] [--limit N] [--json]
  node src/cli.js query <工程> --query "SELECT ..." [--limit N] [--json]
  node src/cli.js run <工程> --command <动作> [--args '<json>'] (--dry-run | --execute) [--json]
  node src/cli.js explain <工程> --command <动作> [--args '<json>'] [--json]
  node src/cli.js impact <工程> --target <kind:name|name> [--queries '<json array>'] [--json]
  node src/cli.js prove <工程> --relation <name> --tuple '<json array>' [--json]
  node src/cli.js source <工程> [--module <name>] [--json]
  node src/cli.js save list|inspect|verify|migrate --project <工程> ...
  node src/cli.js load|replay <工程> --save <save.json> [--json]

  <工程> 写内置示例名（tictactoe / gomoku / blackjack / workshop / darkhand / minesweeper …）、
  示例 id（examples-v0.4/tictactoe）或自建名（projects/<名称>）；也可统一写 --project <工程>。
  规则书的语言版本随工程决定，无需 --lang。

高级（直接给出文件路径；自动化/脚本用）:
  node src/cli.js validate --system <system.chalk> --content <content.chalkc> [--json]
  node src/cli.js objects  --system <...> --content <...> [--kind <kind>] [--name <name>] [--json]
  node src/cli.js table    --system <...> --content <...> --name <Table> [--columns a,b] [--order-by col[:asc|desc],...] [--filter '{"column":"owner","op":"=","value":2}'] [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
  node src/cli.js query    --system <...> --content <...> --query "SELECT ..." [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
  node src/cli.js run      --system <...> --content <...> --command <verb> [--args '<json>'] (--dry-run | --execute [--expected-revision N] [--request-id ID] [--save-out save.json]) [--save-in save.json] [--seed N] [--json]
  node src/cli.js dry-run  ...（同 run --dry-run）
  node src/cli.js execute  ...（同 run --execute）
  node src/cli.js save     --system <...> --content <...> --out <save.json> [--expected-revision N] [--request-id ID] [--save-in save.json] [--seed N] [--json]
  node src/cli.js save list    --system <...> --content <...> [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
  node src/cli.js save inspect --system <...> --content <...> (--save <save.json> | --save-id ID) [--seed N] [--json]
  node src/cli.js save verify  --system <...> --content <...> (--save <save.json> | --save-id ID) [--seed N] [--json]
  node src/cli.js save migrate --system <...> --content <...> (--save <save.json> | --save-id ID) --to-version N [--dry-run] [--expected-revision N] [--request-id ID] [--schema-version N] [--seed N] [--json]
  node src/cli.js load     --system <...> --content <...> --save <save.json> [--json]
  node src/cli.js replay   --system <...> --content <...> --save <save.json> [--json]
  node src/cli.js explain  --system <...> --content <...> --command <verb> [--args '<json>'] [--save-in save.json] [--seed N] [--json]
  node src/cli.js impact   --system <...> --content <...> --target <kind:name|name> [--queries '<json array>'] [--save-in save.json] [--seed N] [--json]
  node src/cli.js prove    --system <...> --content <...> --relation <name> --tuple '<json array>' [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
  node src/cli.js source   --system <...> --content <...> [--module <name>] [--save-in save.json] [--seed N] [--json]

退出码: 0 成功；1 错误；2 业务 UNAVAILABLE。

公共选项: --root <dir> 装载根（默认 cwd）；--lang <0.1|0.2|0.3|0.4|0.5> 语言版本（默认 0.4；0.3 已内部发布，0.4 当前内部发布，0.5 条件效果试用版；0.1 为冻结基线、需显式回退；亦可设环境变量 CHALK_LANG）；
          --json 输出信封 JSON；--read-only 禁写；--seed <n>。
          --visibility <file> 可见性策略 JSON（{ "tables": { "表名": "归属列" } }，按 --root 解析且须位于工作区内，越界 E_HOST_PATH_OUTSIDE_WORKSPACE；
                              未知表名/列或指向视图规则均 E_ARG_TYPE fail-closed；R5/RM-51）；
          --viewer <v> 视角解析：'*' 为裁判视角；可 JSON 解析为数字 / 布尔 / 非空字符串时取解析值（1 → 数字 1、true → 布尔 true、'"1"' → 字符串 "1"），
                       其余按原文字符串（alice → "alice"、NaN → "NaN"）；非有限数字（如 1e999）E_ARG_TYPE；
                       非 0.4 须与 --visibility 同时给出（缺 --viewer → E_ARG_MISSING）；0.4 下可单独作 VISIBLE WHEN 谓词的 VIEWER；R5-2/RM-55。
          --filter <json>（仅 table）行过滤谓词：叶子 {"column":"owner","op":"=","value":2}
                       （op ∈ = <> < <= > >= IN；IN 的 value 为数组；来源列须在表中）；组合 {"and":[<谓词>,...]} / {"or":[<谓词>,...]}；
                       缺 column/op/value、未知列、不支持的运算符或值类型不符均 E_ARG_TYPE。
          预检顺序：未知旗标（E_ARG_TYPE）→ 重复旗标（E_ARG_TYPE；如 --viewer 1 --viewer 2 → 重复旗标: --viewer，布尔开关 --json 可重复）→
                    必填缺失（E_ARG_MISSING；如 --visibility 缺 --viewer、取值旗标缺值）→ 值类型（E_ARG_TYPE）。
`;

// 已知选项白名单（未知选项一律 E_ARG_TYPE 拒绝，避免 --visiblity 之类拼写错误让访问控制静默失效）。
const KNOWN_FLAGS = new Set([
  'root', 'lang', 'json', 'read-only', 'seed', 'help', 'project',
  'system', 'content', 'save-in', 'save-out', 'save', 'save-id', 'out',
  'visibility', 'viewer', 'schema-version',
  'name', 'kind', 'filter', 'limit', 'cursor', 'columns', 'order-by', 'query',
  'command', 'args', 'dry-run', 'execute', 'expected-revision', 'request-id',
  'to-version', 'target', 'queries', 'relation', 'tuple', 'module',
]);

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i].concat(new Array(n).fill(0)));
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function suggestFlag(name) {
  let best = null;
  let bestD = 3;
  for (const k of KNOWN_FLAGS) {
    const d = editDistance(name, k);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

function checkKnownFlags(flags) {
  const unknown = Object.keys(flags).filter((k) => !KNOWN_FLAGS.has(k));
  if (!unknown.length) return;
  const first = unknown[0];
  const near = suggestFlag(first);
  const tail = near ? `（是否想用 --${near}？）` : '（用 --help 查看可用选项）';
  const more = unknown.length > 1 ? ` 等 ${unknown.length} 个` : '';
  throw new Error(`未知选项: --${first}${more}${tail}`);
}

// 必须取值的选项（缺值时 E_ARG_MISSING，不再静默回落默认值）
const VALUE_FLAGS = new Set([
  'root', 'lang', 'seed', 'project', 'system', 'content', 'save-in', 'save-out', 'save', 'save-id', 'out',
  'visibility', 'viewer', 'schema-version', 'name', 'kind', 'filter', 'limit', 'cursor', 'columns',
  'order-by', 'query', 'command', 'args', 'expected-revision', 'request-id', 'to-version', 'target',
  'queries', 'relation', 'tuple', 'module',
]);

// 带 code 的 CLI 参数错误（E_ARG_MISSING：必填缺失；其余默认 E_ARG_TYPE：值类型/形状）。
function cliArgError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function parseArgv(argv) {
  const flags = {};
  const positional = [];
  const duplicates = [];
  const missingValues = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      for (let j = i + 1; j < argv.length; j++) positional.push(argv[j]);
      break;
    }
    if (a === '-h' || a === '--help') {
      flags.help = true;
      continue;
    }
    if (a.startsWith('--')) {
      const body = a.slice(2);
      const eq = body.indexOf('=');
      const key = eq >= 0 ? body.slice(0, eq) : body;
      const isVal = VALUE_FLAGS.has(key);
      if (isVal && Object.prototype.hasOwnProperty.call(flags, key) && !duplicates.includes(key)) {
        duplicates.push(key);
      }
      if (eq >= 0) {
        flags[key] = body.slice(eq + 1);
      } else if (isVal) {
        const nxt = argv[i + 1];
        if (nxt === undefined || nxt === '-h' || nxt.startsWith('--')) {
          // 先记录、不立刻抛：预检顺序为 未知旗标 → 重复旗标 → 必填缺失 → 值类型
          if (!missingValues.includes(key)) missingValues.push(key);
          flags[key] = undefined;
        } else {
          flags[key] = argv[++i];
        }
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--') && argv[i + 1] !== '-h') {
        flags[key] = argv[++i];
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { cmd: positional[0] || null, flags, positional: positional.slice(1), duplicates, missingValues };
}

// 预检：未知旗标 → 重复旗标 → 必填缺失（E_ARG_MISSING）→ 值类型（由后续各分支报 E_ARG_TYPE）。
function checkDuplicateFlags(duplicates) {
  if (duplicates && duplicates.length) throw cliArgError('E_ARG_TYPE', `重复旗标: --${duplicates[0]}`);
}

function checkMissingValues(missingValues) {
  if (missingValues && missingValues.length) throw cliArgError('E_ARG_MISSING', `选项 --${missingValues[0]} 需要取值`);
}

function cliError(code, message) {
  return {
    ok: false, kind: 'error', code, message,
    data: {}, revision: 0, workspaceId: null, phase: 'host',
    truncated: false, nextCursor: null, citations: [], diagnostics: [],
    apiVersion: API_VERSION,
  };
}

function parseJsonFlag(raw, name) {
  if (raw == null || raw === true) return {};
  try {
    const v = JSON.parse(String(raw));
    if (v === null || typeof v !== 'object' || Array.isArray(v)) {
      throw new Error('必须是 JSON 对象');
    }
    return v;
  } catch (e) {
    throw new Error(`--${name} 不是合法 JSON 对象: ${e.message}`);
  }
}

function parseIntFlag(raw, name, fallback) {
  if (raw == null || raw === true) return fallback;
  const s = String(raw);
  if (!/^-?\d+$/.test(s)) throw new Error(`--${name} 必须是整数: ${s}`);
  const n = Number(s);
  if (!Number.isSafeInteger(n)) throw new Error(`--${name} 超出安全整数范围: ${s}`);
  return n;
}

function shortHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function saveRefInput(flags) {
  if (typeof flags.save === 'string' && flags.save) return { savePath: flags.save };
  if (typeof flags['save-id'] === 'string' && flags['save-id']) return { saveId: flags['save-id'] };
  throw new Error('需要 --save <save.json> 或 --save-id <存档 id>');
}

function parseJsonArrayFlag(raw, name) {
  let v;
  try {
    v = JSON.parse(String(raw == null ? '' : raw));
  } catch (e) {
    throw new Error(`--${name} 不是合法 JSON 数组: ${e.message}`);
  }
  if (!Array.isArray(v)) throw new Error(`--${name} 必须是 JSON 数组`);
  return v;
}

function requireModel(flags) {
  if (typeof flags.system !== 'string' || !flags.system) throw new Error('缺少 --system <system.chalk>');
  if (typeof flags.content !== 'string' || !flags.content) throw new Error('缺少 --content <content.chalkc>');
  return { systemPaths: [flags.system], contentPaths: [flags.content] };
}

/** R5：--viewer 值解析：'*' 裁判；可解析为 JSON 非有限数字则 E_ARG_TYPE；可解析为 JSON 数字/布尔/非空字符串则用解析值；否则按原文字符串（如 alice / NaN）。 */
function parseViewerValue(raw) {
  const s = String(raw);
  if (s === '*') return '*';
  try {
    const v = JSON.parse(s);
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw cliArgError('E_ARG_TYPE', `--viewer 数值必须为有限数字: ${s}`);
      return v;
    }
    if (typeof v === 'boolean' || (typeof v === 'string' && v.length > 0)) return v;
  } catch (e) {
    if (e && e.code) throw e; /* 非 JSON：按原文字符串 */
  }
  return s;
}

function cliOk(data) {
  return {
    ok: true, kind: null, code: null, message: null, data: data || {},
    revision: 0, workspaceId: null, phase: null, truncated: false, nextCursor: null,
    citations: [], diagnostics: [], apiVersion: API_VERSION,
  };
}

const KIND_ZH = {
  table: '内容表', 'save-table': '状态表', rule: '规则', constraint: '约束',
  view: '视图', operation: '操作', command: '动作',
};

/** 工程名解析：完整的相对 id，或示例名/自建名（唯一匹配时）。 */
function resolveProjectArg(root, raw) {
  const rootAbs = path.resolve(root);
  let desc = projects.resolveProject(rootAbs, raw);
  if (!desc.error) return desc;
  const all = projects.listExamples(rootAbs).concat(projects.listUserProjects(rootAbs));
  const matches = all.filter((p) => p.id === raw || p.id.endsWith('/' + raw) || p.name === raw || path.basename(p.id) === raw);
  if (matches.length === 1) return projects.resolveProject(rootAbs, matches[0].id);
  if (matches.length > 1) throw new Error(`工程名不唯一：${matches.map((m) => m.id).join('、')}`);
  throw new Error(`找不到规则工程：${raw}（用 projects 查看现有工程）`);
}

/** 打开工程：校验 → 打开 → 读对象与状态表行数，拼成规则书摘要。 */
function openProjectSummary(host, desc) {
  const model = { systemPaths: [desc.system] };
  if (desc.content) model.contentPaths = [desc.content];
  const vEnv = host.invoke('workspace.validate', model);
  if (!vEnv.ok) return { errorEnv: vEnv };
  const opened = host.invoke('workspace.open', model);
  if (!opened.ok) return { error: Object.assign({}, opened, { message: desc.id + '：' + opened.message }) };
  const wsId = opened.workspaceId;
  try {
    const list = host.invoke('objects.list', { workspaceId: wsId, limit: 200 });
    if (!list.ok) return { opened, wsId, error: list };
    const items = list.data.items || [];
    const byKind = {};
    for (const it of items) {
      if (!byKind[it.kind]) byKind[it.kind] = [];
      byKind[it.kind].push(it.name);
    }
    const state = [];
    for (const t of (byKind['save-table'] || [])) {
      const r = host.invoke('table.read', { workspaceId: wsId, name: t, limit: 1 });
      if (r.ok) state.push({ table: t, rows: r.data.total });
    }
    const summary = vEnv.data.summary || null;
    const data = {
      project: { id: desc.id, name: desc.name, system: desc.system, content: desc.content, description: desc.description },
      languageVersion: summary ? summary.languageVersion : null,
      summary,
      objects: items.map((it) => ({ kind: it.kind, name: it.name })),
      byKind,
      state,
    };
    return { opened, wsId, data };
  } finally {
    closeWorkspace(host, wsId);
  }
}

function printProjectSummary(data) {
  const p = data.project;
  console.log(`规则书：${p.name}（${p.id}）`);
  console.log(`语言版本：${data.languageVersion || '未知'}`);
  const order = ['table', 'save-table', 'rule', 'constraint', 'view', 'operation', 'command'];
  for (const k of order) {
    const names = (data.byKind && data.byKind[k]) || [];
    if (!names.length) continue;
    console.log(`${KIND_ZH[k] || k}：${names.join('、')}`);
  }
  if (data.state && data.state.length) {
    console.log('当前局面：' + data.state.map((s) => `${s.table} ${s.rows} 行`).join('，'));
  }
}

function padRight(s, width) {
  const str = String(s);
  let w = 0;
  for (const ch of str) w += ch.charCodeAt(0) > 0xff ? 2 : 1;
  let out = str;
  while (w < width) { out += ' '; w++; }
  return out;
}

function printProjectList(data) {
  const row = (p) => `  ${padRight(p.id, 36)} ${padRight(p.name, 10)} ${p.description || ''}`;
  console.log('内置示例（examples-v0.4）:');
  for (const p of data.examples) console.log(row(p));
  if (!data.examples.length) console.log('  （无）');
  console.log('我的规则书（projects）:');
  for (const p of data.projects) console.log(row(p));
  if (!data.projects.length) console.log('  （还没有自建规则书；用 new <名称> 新建）');
  if (data.recent && data.recent.length) {
    console.log('最近打开：' + data.recent.map((r) => r.name).join('、'));
  }
}

function openWorkspace(host, flags, extra = {}) {
  const paths = requireModel(flags);
  const seed = parseIntFlag(flags.seed, 'seed', 0);
  const input = Object.assign({}, paths, { seed }, extra);
  if (typeof flags['save-in'] === 'string') input.savePath = flags['save-in'];
  return host.invoke('workspace.open', input);
}

function closeWorkspace(host, wsId) {
  if (wsId) {
    try { host.invoke('workspace.close', { workspaceId: wsId }); } catch (_) { /* ignore */ }
  }
}

function printDiagnostic(d) {
  const loc = d.file ? `${d.file}${d.line ? ':' + d.line : ''}${d.col ? ':' + d.col : ''}` : '';
  console.log(`  [${d.severity || 'error'}] ${d.code}: ${d.message}${loc ? ' @ ' + loc : ''}`);
}

function printExplain(data) {
  const d = data || {};
  console.log(`available: ${d.available === true}`);
  if (d.failedStage) console.log(`failedStage: ${d.failedStage}`);
  if (d.failedGoal) console.log(`failedGoal: ${d.failedGoal}`);
  console.log(`bindings: ${JSON.stringify(d.bindings || {})}`);
  console.log(`wouldDrawRng: ${d.wouldDrawRng === true}`);
}

// RM-64：analyze.prove 的文本证明树（只改人类可读输出；--json 载荷与 13 字段信封不变）。
function proofNodeLine(node) {
  const rel = node && node.relation != null ? node.relation : '?';
  const tup = node && Array.isArray(node.tuple) ? JSON.stringify(node.tuple) : '[]';
  if (!node) return '?(?)';
  if (node.kind === 'fact') {
    const sk = node.source && node.source.kind ? node.source.kind : 'fact';
    return `fact ${rel} ${tup} [${sk}]`;
  }
  if (node.kind === 'rule') {
    const r = node.rule || {};
    const id = r.id != null ? `#${r.id}` : '#?';
    const st = r.stratum != null ? ` stratum=${r.stratum}` : '';
    return `rule ${rel} ${tup} (${id}${st})`;
  }
  if (node.kind === 'cycle') return `cycle ${rel} ${tup}`;
  if (node.kind === 'truncated') return `truncated ${rel} ${tup}`;
  return `${node.kind || 'node'} ${rel} ${tup}`;
}

function printProofTree(proof, maxLines = 200) {
  if (!proof) return 0;
  let lines = 0;
  const emit = (s) => { if (lines < maxLines) { console.log(s); lines++; } };
  const walk = (node, prefix, isLast, depth) => {
    if (lines >= maxLines) return;
    const branch = isLast ? '`- ' : '+- ';
    const children = Array.isArray(node.children) ? node.children : [];
    emit(prefix + branch + proofNodeLine(node) + (node.truncated ? ' (truncated)' : ''));
    if (depth >= 64) {
      if (children.length) emit(prefix + (isLast ? '   ' : '|  ') + `... (${children.length} children omitted: depth limit)`);
      return;
    }
    const nextPrefix = prefix + (isLast ? '   ' : '|  ');
    for (let i = 0; i < children.length; i++) {
      walk(children[i], nextPrefix, i === children.length - 1, depth + 1);
    }
  };
  walk(proof, '', true, 0);
  return lines;
}

function printProve(data) {
  const d = data || {};
  const rel = d.relation != null ? d.relation : '?';
  const tup = JSON.stringify(Array.isArray(d.tuple) ? d.tuple : []);
  console.log(`proven: ${d.proven === true}  relation: ${rel}  tuple: ${tup}  nodes: ${d.nodes == null ? 0 : d.nodes}${d.truncated ? '  truncated: true' : ''}`);
  if (d.proven === true && d.proof) {
    const lines = printProofTree(d.proof);
    if (d.truncated || (d.nodes != null && lines < d.nodes)) console.log(`proof tree: ${lines} lines shown${d.nextCursor ? `; nextCursor=${d.nextCursor}` : ''}`);
  } else if (d.proven === true && d.truncated) {
    console.log('proof tree: (truncated at node limit)');
  }
}

function humanOutput(cmd, env, ctx) {
  if (!env.ok) {
    if (env.kind === 'unavailable') {
      if (cmd === 'explain') printExplain(env.data);
      else {
        const goal = env.data && env.data.failedGoal ? ` (${env.data.failedGoal})` : '';
        console.log(`UNAVAILABLE${goal}`);
      }
    } else {
      console.log(`ERROR ${env.code}: ${env.message}`);
      if (env.diagnostics && env.diagnostics.length) {
        if (env.diagnostics.length === 1 && env.diagnostics[0].message === env.message) return;
        for (const d of env.diagnostics) printDiagnostic(d);
      }
    }
    return;
  }
  if (cmd === 'validate') {
    console.log(env.data.summary ? `valid: ${env.data.valid} (languageVersion=${env.data.summary.languageVersion})` : `valid: ${env.data.valid}`);
    if (env.data.summary) {
      const s = env.data.summary;
      console.log(`tables: static=${s.tables.static}, save=${s.tables.save}; rules=${s.rules}/${s.ruleRelations}; constraints=${s.constraints}; operations=${s.operations}; commands=${s.commands}; strata=${s.strata}`);
      console.log(`contentPack: ${s.contentPack.name} v${s.contentPack.version}`);
    }
  } else if (cmd === 'objects') {
    if (ctx.describe) {
      console.log(`${env.data.kind} ${env.data.name}`);
      console.log(JSON.stringify(env.data, null, 2));
    } else {
      for (const it of env.data.items) console.log(`[${it.kind}] ${it.name}${it.summary ? ' - ' + it.summary : ''}`);
      console.log(`total: ${env.data.items.length}${env.truncated ? ' (truncated)' : ''}`);
    }
  } else if (cmd === 'table' || cmd === 'query') {
    const cols = env.data.columns.map(c => `${c.name}:${c.type}`).join(' | ');
    console.log(cols);
    for (const row of env.data.rows) console.log(row.map(v => JSON.stringify(v)).join(' | '));
    console.log(`rows: ${env.data.rowCount}/${env.data.total}${env.truncated ? ' (truncated)' : ''} revision=${env.revision}`);
  } else if (cmd === 'run' || cmd === 'dry-run' || cmd === 'execute') {
    const d = env.data || {};
    if (d.available) {
      console.log(`available: ${d.command} -> ${d.operation}`);
      console.log(`bindings: ${JSON.stringify(d.bindings || {})}`);
    } else if (d.result) {
      const r = d.result;
      console.log(`committed: ${r.command} -> ${r.operation} revision ${r.revisionBefore} -> ${r.revisionAfter}`);
      if (r.diff.length === 0) console.log('diff: (none)');
      for (const t of r.diff) {
        if (t.added.length) console.log(`  + ${t.table}: ${JSON.stringify(t.added)}`);
        if (t.removed.length) console.log(`  - ${t.table}: ${JSON.stringify(t.removed)}`);
        for (const c of t.changed) {
          const ch = c.changes.map(x => `${x.column}: ${JSON.stringify(x.before)} -> ${JSON.stringify(x.after)}`).join(', ');
          console.log(`  ~ ${t.table}${JSON.stringify(c.key)}: ${ch}`);
        }
      }
      if (r.rngDraws.length) console.log(`rngDraws: ${r.rngDraws.length}`);
      if (d.saved) console.log(`saved: ${d.saved.savePath} checksum=${d.saved.checksum} revision=${d.saved.revision}`);
    } else {
      console.log(JSON.stringify(d));
    }
  } else if (cmd === 'save' && !ctx.sub) {
    console.log(`saved: ${env.data.savePath}`);
    console.log(`revision=${env.data.revision} checksum=${env.data.checksum} formatVersion=${env.data.formatVersion}`);
  } else if (cmd === 'explain') {
    printExplain(env.data);
  } else if (cmd === 'load') {
    console.log(`loaded: ${env.data.saveId} instance=${env.data.instanceId} revision=${env.data.revision}`);
    console.log(`tables: ${JSON.stringify(env.data.summary.tables)} actionLog=${env.data.summary.actionLogCount}`);
  } else if (cmd === 'replay') {
    console.log(`replay ok: steps=${env.data.steps} revision=${env.data.revision} rng=${env.data.rng.seed}->${env.data.rng.state}`);
  } else if (cmd === 'prove') {
    printProve(env.data);
  } else if (cmd === 'projects') {
    printProjectList(env.data);
  } else if (cmd === 'new') {
    const p = env.data && env.data.project;
    console.log(`已新建规则书：${p.name}（${p.id}）`);
  } else if (cmd === 'open') {
    printProjectSummary(env.data);
  } else {
    console.log(JSON.stringify(env, null, 2));
  }
}

function finish(env, flags, cmd, ctx = {}) {
  if (flags.json) console.log(JSON.stringify(env, null, 2));
  else humanOutput(cmd, env, ctx);
  if (env.ok) return 0;
  return env.kind === 'unavailable' ? 2 : 1;
}

const KNOWN_COMMANDS = new Set([
  'projects', 'new', 'open', 'check', 'validate', 'objects', 'table', 'query',
  'run', 'dry-run', 'execute', 'save', 'load', 'replay', 'explain', 'impact', 'prove', 'source',
]);

function main(argv) {
  let parsed;
  try { parsed = parseArgv(argv); }
  catch (e) {
    const env = cliError('E_ARG_TYPE', e.message);
    if (argv.includes('--json')) console.log(JSON.stringify(env, null, 2));
    else console.log(`ERROR E_ARG_TYPE: ${e.message}`);
    return 1;
  }
  const flags = parsed.flags;
  const positional = parsed.positional;
  let cmd = parsed.cmd;
  if (flags.help) {
    if (flags.json) {
      console.log(JSON.stringify({
        ok: true, kind: null, code: null, message: null, data: { usage: USAGE },
        revision: 0, workspaceId: null, phase: null, truncated: false, nextCursor: null,
        citations: [], diagnostics: [], apiVersion: API_VERSION,
      }, null, 2));
    } else {
      console.log(USAGE);
    }
    return 0;
  }
  if (!cmd) {
    if (flags.json) return finish(cliError('E_ARG_TYPE', '缺少命令（用 --help 查看用法）'), flags, null);
    console.log(USAGE);
    return 1;
  }
  const root = typeof flags.root === 'string' ? flags.root : process.cwd();
  let host = null;
  let wsId = null;
  let projectDesc = null;
  try {
    checkKnownFlags(flags);
    checkDuplicateFlags(parsed.duplicates);
    checkMissingValues(parsed.missingValues);

    // ---- 规则工程（应用层：工程发现 / 新建 / 工程名解析） ----
    if (cmd === 'projects') {
      const rootAbs = path.resolve(root);
      const data = {
        examples: projects.listExamples(rootAbs),
        projects: projects.listUserProjects(rootAbs),
        recent: projects.listRecent(rootAbs),
      };
      return finish(cliOk(data), flags, 'projects');
    }
    if (cmd === 'new') {
      if (flags['read-only']) throw new Error('只读模式不能新建规则书');
      const nameRaw = typeof flags.name === 'string' && flags.name ? flags.name : positional[0];
      if (!nameRaw) throw cliArgError('E_ARG_MISSING', 'new 需要规则书名称：node src/cli.js new <名称>');
      const desc = projects.createProject(path.resolve(root), nameRaw);
      if (desc.error) throw new Error(desc.error);
      return finish(cliOk({ project: desc }), flags, 'new');
    }
    if (cmd === 'check') cmd = 'validate';
    if (KNOWN_COMMANDS.has(cmd)) {
      const rawProject = (typeof flags.project === 'string' && flags.project.trim())
        ? flags.project.trim()
        : (cmd !== 'save' && positional[0] ? positional[0] : null);
      const byFlag = typeof flags.project === 'string' && flags.project.trim();
      const byPositional = !byFlag && !!rawProject && cmd !== 'save' && flags.system == null && flags.content == null;
      if (cmd === 'open' || byFlag || byPositional) {
        if (!rawProject) throw cliArgError('E_ARG_MISSING', `${cmd === 'open' ? 'open' : '--project'} 需要规则工程名（用 projects 查看）`);
        if (byPositional) positional.shift();
        projectDesc = resolveProjectArg(root, rawProject);
        if (!flags.system) flags.system = projectDesc.system;
        if (!flags.content && projectDesc.content) flags.content = projectDesc.content;
      }
    }

    const hostOpts = { rootDir: root, allowWrite: flags['read-only'] ? false : true };
    if (flags.lang != null) {
      if (typeof flags.lang !== 'string') throw new Error('--lang 需要语言版本值（0.1 / 0.2 / 0.3 / 0.4）');
      hostOpts.lang = flags.lang;
    }
    if (flags['schema-version'] != null) {
      const sv = parseIntFlag(flags['schema-version'], 'schema-version', null);
      if (sv == null || sv < 1) throw new Error(`--schema-version 必须是 >=1 的整数: ${flags['schema-version']}`);
      hostOpts.schemaVersion = sv;
    }
    // R5/RM-51 + R5-2/RM-55：可见性策略与固定视角（非 0.4 必须成对；0.4 下 --viewer 可单独作 VIEWER 谓词 actor）
    const envLang = (typeof process.env.CHALK_LANG === 'string' && process.env.CHALK_LANG.trim())
      ? process.env.CHALK_LANG.trim() : '0.4';
    const effectiveLang = typeof flags.lang === 'string' ? flags.lang : envLang;
    if (flags.visibility != null) {
      if (typeof flags.visibility !== 'string' || !flags.visibility) throw cliArgError('E_ARG_TYPE', '--visibility 需要策略文件路径');
      if (flags.viewer == null || flags.viewer === true) {
        throw cliArgError('E_ARG_MISSING', '--visibility 需要同时提供 --viewer <v>（"*" 为裁判视角）');
      }
      let policy;
      try {
        policy = loadVisibilityPolicyFile(root, flags.visibility);
      } catch (e) {
        if (e && e.code === 'E_HOST_PATH_OUTSIDE_WORKSPACE') {
          return finish(cliError(e.code, `--visibility ${e.message}`), flags, cmd);
        }
        throw new Error(`--visibility ${e.message}`);
      }
      hostOpts.visibility = policy;
      hostOpts.viewer = parseViewerValue(flags.viewer);
    } else if (flags.viewer != null) {
      if (flags.viewer === true) throw cliArgError('E_ARG_MISSING', '--viewer 需要视角值（数字/字符串/布尔，或 "*" 裁判视角）');
      if (effectiveLang !== '0.4' && effectiveLang !== '0.5') {
        throw cliArgError('E_ARG_TYPE', '--viewer 需要同时提供 --visibility <策略文件>（或使用 --lang 0.4 将 --viewer 作 VISIBLE WHEN 的 VIEWER）');
      }
      hostOpts.viewer = parseViewerValue(flags.viewer);
    }
    host = createHost(hostOpts);
    if (cmd === 'open') {
      if (!projectDesc) throw cliArgError('E_ARG_MISSING', 'open 需要规则工程名（用 projects 查看）');
      const res = openProjectSummary(host, projectDesc);
      if (res.errorEnv) return finish(res.errorEnv, flags, 'validate');
      if (res.error) return finish(res.error, flags, cmd);
      const env = Object.assign({}, res.opened, { data: res.data });
      return finish(env, flags, cmd);
    }
    if (cmd === 'validate') {
      const paths = requireModel(flags);
      const env = host.invoke('workspace.validate', paths);
      return finish(env, flags, cmd);
    }
    if (cmd === 'objects') {
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      let env;
      if (typeof flags.name === 'string') {
        if (typeof flags.kind !== 'string') throw new Error('objects --name 需要同时提供 --kind');
        env = host.invoke('objects.describe', { workspaceId: wsId, kind: flags.kind, name: flags.name });
        return finish(env, flags, cmd, { describe: true });
      }
      const input = { workspaceId: wsId };
      if (typeof flags.kind === 'string') input.kinds = flags.kind.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof flags.filter === 'string') input.filter = flags.filter;
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      env = host.invoke('objects.list', input);
      return finish(env, flags, cmd);
    }
    if (cmd === 'table') {
      if (typeof flags.name !== 'string' || !flags.name) throw new Error('table 需要 --name <表名>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId, name: flags.name };
      if (typeof flags.columns === 'string') input.columns = flags.columns.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof flags['order-by'] === 'string') {
        input.orderBy = flags['order-by'].split(',').map(part => {
          const [column, dirRaw] = part.trim().split(':');
          const dir = (dirRaw || 'asc').toLowerCase();
          if (dir !== 'asc' && dir !== 'desc') throw new Error(`--order-by 方向只能是 asc/desc: ${part}`);
          return { column, dir };
        });
      }
      if (typeof flags.filter === 'string') input.filter = parseJsonFlag(flags.filter, 'filter');
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      return finish(host.invoke('table.read', input), flags, cmd);
    }
    if (cmd === 'query') {
      if (typeof flags.query !== 'string' || !flags.query) throw new Error('query 需要 --query "SELECT ..."');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId, query: flags.query };
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      return finish(host.invoke('query.run', input), flags, cmd);
    }
    if (cmd === 'run' || cmd === 'dry-run' || cmd === 'execute') {
      let mode = cmd === 'dry-run' ? 'dry' : (cmd === 'execute' ? 'exec' : null);
      if (flags['dry-run'] === true) mode = 'dry';
      if (flags.execute === true) {
        if (mode === 'dry') throw new Error('--dry-run 与 --execute 不能同时使用');
        mode = 'exec';
      }
      if (!mode) mode = 'dry';
      if (typeof flags.command !== 'string' || !flags.command) throw new Error('run 需要 --command <命令动词或操作名>');
      const args = parseJsonFlag(flags.args, 'args');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      if (mode === 'dry') {
        const env = host.invoke('command.dryRun', { workspaceId: wsId, command: flags.command, args });
        return finish(env, flags, cmd);
      }
      const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
      const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
        ? flags['request-id']
        : `cli_${flags.command}_r${rev}_${shortHash(JSON.stringify(args))}`;
      const env = host.invoke('command.execute', {
        workspaceId: wsId, command: flags.command, args, expectedRevision: rev, requestId,
      });
      if (env.ok && typeof flags['save-out'] === 'string') {
        const saveEnv = host.invoke('save.save', {
          workspaceId: wsId, expectedRevision: env.revision, requestId: `${requestId}:save`,
          savePath: flags['save-out'],
        });
        if (!saveEnv.ok) return finish(saveEnv, flags, cmd);
        env.data = Object.assign({}, env.data, { saved: saveEnv.data });
      }
      return finish(env, flags, cmd);
    }
    if (cmd === 'save') {
      const sub = positional[0];
      if (sub === 'list') {
        const opened = openWorkspace(host, flags);
        if (!opened.ok) return finish(opened, flags, cmd, { sub });
        wsId = opened.workspaceId;
        const input = { workspaceId: wsId };
        if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
        if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
        return finish(host.invoke('save.list', input), flags, cmd, { sub });
      }
      if (sub === 'inspect' || sub === 'verify') {
        const ref = saveRefInput(flags);
        const opened = openWorkspace(host, Object.assign({}, flags, { 'save-in': undefined }));
        if (!opened.ok) return finish(opened, flags, cmd, { sub });
        wsId = opened.workspaceId;
        const method = sub === 'inspect' ? 'save.inspect' : 'save.verify';
        return finish(host.invoke(method, Object.assign({ workspaceId: wsId }, ref)), flags, cmd, { sub });
      }
      if (sub === 'migrate') {
        const ref = saveRefInput(flags);
        if (flags['to-version'] == null) throw new Error('save migrate 需要 --to-version <n>');
        const toVersion = parseIntFlag(flags['to-version'], 'to-version', null);
        if (toVersion == null || toVersion < 1) throw new Error(`--to-version 必须是 >=1 的整数: ${flags['to-version']}`);
        const dryRun = flags['dry-run'] === true || flags['dry-run'] === 'true';
        const opened = openWorkspace(host, Object.assign({}, flags, { 'save-in': undefined }));
        if (!opened.ok) return finish(opened, flags, cmd, { sub });
        wsId = opened.workspaceId;
        const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
        const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
          ? flags['request-id']
          : `cli_migrate_${toVersion}_r${rev}${dryRun ? '_dry' : ''}`;
        const input = Object.assign({ workspaceId: wsId }, ref, {
          toVersion, dryRun, expectedRevision: rev, requestId,
        });
        return finish(host.invoke('save.migrate', input), flags, cmd, { sub });
      }
      if (sub !== undefined) {
        throw new Error(`未知 save 子命令: ${sub}（支持 list|inspect|verify|migrate，或省略子命令以 --out 执行 save.save）`);
      }
      if (typeof flags.out !== 'string' || !flags.out) throw new Error('save 需要 --out <save.json>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
      const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
        ? flags['request-id'] : `cli_save_r${rev}`;
      const env = host.invoke('save.save', {
        workspaceId: wsId, expectedRevision: rev, requestId, savePath: flags.out,
      });
      return finish(env, flags, cmd);
    }
    if (cmd === 'load') {
      if (typeof flags.save !== 'string' || !flags.save) throw new Error('load 需要 --save <save.json>');
      const opened = openWorkspace(host, Object.assign({}, flags, { 'save-in': undefined }));
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
      const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
        ? flags['request-id'] : `cli_load_r${rev}`;
      const env = host.invoke('save.load', { workspaceId: wsId, savePath: flags.save, expectedRevision: rev, requestId });
      return finish(env, flags, cmd);
    }
    if (cmd === 'replay') {
      const p = flags.save || flags['save-in'];
      if (typeof p !== 'string' || !p) throw new Error('replay 需要 --save <save.json>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const env = host.invoke('save.replay', { workspaceId: wsId, savePath: p });
      return finish(env, flags, cmd);
    }
    if (cmd === 'explain') {
      if (typeof flags.command !== 'string' || !flags.command) throw new Error('explain 需要 --command <命令动词>');
      const args = parseJsonFlag(flags.args, 'args');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const env = host.invoke('analyze.explainUnavailable', { workspaceId: wsId, command: flags.command, args });
      return finish(env, flags, cmd);
    }
    if (cmd === 'impact') {
      if (typeof flags.target !== 'string' || !flags.target) throw new Error('impact 需要 --target <kind:name 或 name>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId, target: flags.target };
      if (flags.queries !== undefined) input.queries = parseJsonArrayFlag(flags.queries, 'queries');
      return finish(host.invoke('analyze.impact', input), flags, cmd);
    }
    if (cmd === 'prove') {
      if (typeof flags.relation !== 'string' || !flags.relation) throw new Error('prove 需要 --relation <关系名>');
      if (flags.tuple === undefined) throw new Error('prove 需要 --tuple <json array>');
      const tuple = parseJsonArrayFlag(flags.tuple, 'tuple');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId, relation: flags.relation, tuple };
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 200);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      return finish(host.invoke('analyze.prove', input), flags, cmd);
    }
    if (cmd === 'source') {
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId };
      if (typeof flags.module === 'string') input.module = flags.module;
      return finish(host.invoke('workspace.source', input), flags, cmd);
    }
    return finish(cliError('E_ARG_TYPE', `未知命令: ${cmd}\n\n${USAGE}`), flags, cmd);
  } catch (e) {
    const code = e && e.code === 'E_ARG_MISSING' ? 'E_ARG_MISSING' : 'E_ARG_TYPE';
    return finish(cliError(code, e.message), flags, cmd);
  } finally {
    if (host) closeWorkspace(host, wsId);
  }
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { main, parseArgv };
