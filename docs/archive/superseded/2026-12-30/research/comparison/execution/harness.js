#!/usr/bin/env node
'use strict';

/**
 * F-5 · EXP-0002 真实用户执行 harness（盲法计分 / 计时 / 记录；零第三方依赖）。
 *
 * 职责：
 *   start    登记参与者（代号）并开始 Task A 计时、创建 solve/
 *   submit   对当前阶段目录跑 ORACLE 向量，只打印 PASS/FAIL 与差异字段（不打印期望值）
 *   phase    进入规则演进阶段 E1/E2：复制上一阶段目录并开始该阶段计时
 *   annotate 记录卡点、收尾反馈、CHALK 0.2 走查反馈等主试备注
 *   report   汇总 runs/ 生成 Markdown 记录表（可 --out 写入 RESULTS.md）
 *
 * 运行目录默认 ./runs（已 .gitignore）；可用环境变量 F5_RUNS_DIR 覆盖（probe 自测用）。
 * 用法详见 FACILITATOR.md；该工具只服务真实参与者执行，不产生任何伪造的用户数据。
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const DIR = __dirname;
const COMPARISON_DIR = path.resolve(DIR, '..');
const BASE_ORACLE = JSON.parse(fs.readFileSync(path.join(COMPARISON_DIR, 'ORACLE.json'), 'utf8'));
const RUNS_DIR = process.env.F5_RUNS_DIR
  ? path.resolve(process.env.F5_RUNS_DIR)
  : path.join(DIR, 'runs');

const EVOL_PATH = path.join(DIR, 'ORACLE-EVOLUTION.json');
const EVOLUTION = fs.existsSync(EVOL_PATH)
  ? JSON.parse(fs.readFileSync(EVOL_PATH, 'utf8'))
  : { stages: [] };

const STAGES = [
  { id: 'base', dir: 'solve', prev: null, title: 'Task A 基础实现', oracleStage: null },
  { id: 'E1', dir: 'solve-e1', prev: 'base', title: 'E1 叠层上限 3 → 5', oracleStage: 'E1' },
  { id: 'E2', dir: 'solve-e2', prev: 'E1', title: 'E2 覆盖并列改为 ref 字典序最大者胜出', oracleStage: 'E2' },
];

const COUNT_EXT = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.py', '.lua', '.json', '.csv', '.tsv',
  '.yaml', '.yml', '.toml', '.ini', '.cs', '.gd', '.go', '.rs', '.java', '.c', '.cpp', '.h',
]);
const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__', '.venv', 'venv']);
const SKIP_FILES = new Set(['submission.json']);
const VECTOR_TIMEOUT_MS = 15000;

function die(msg) {
  process.stderr.write(`harness: ${msg}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else { out[key] = next; i++; }
    } else {
      out._.push(a);
    }
  }
  return out;
}

function stageDef(id) {
  const s = STAGES.find((x) => x.id === id);
  if (!s) die(`未知阶段 ${id}（可选：${STAGES.map((x) => x.id).join(' / ')}）`);
  return s;
}

function runsDir() {
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  return RUNS_DIR;
}

function sessionPath(id) {
  return path.join(runsDir(), id, 'session.json');
}

function loadSession(id) {
  const p = sessionPath(id);
  if (!fs.existsSync(p)) die(`未找到参与者 ${id} 的会话（先运行 start --id ${id}）`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function saveSession(session) {
  fs.mkdirSync(path.dirname(sessionPath(session.id)), { recursive: true });
  fs.writeFileSync(sessionPath(session.id), JSON.stringify(session, null, 2) + '\n');
}

function nowIso() {
  return new Date().toISOString();
}

function minutesSince(iso, nowMs) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 0;
  return Math.round(((nowMs - t) / 60000) * 10) / 10;
}

// ---------- 预期与归一化 ----------

function sortBlocked(a, b) {
  if (a.ref < b.ref) return -1;
  if (a.ref > b.ref) return 1;
  if (a.reason < b.reason) return -1;
  if (a.reason > b.reason) return 1;
  return 0;
}

function expectedOf(expect) {
  return {
    ok: expect.ok === true,
    value: expect.ok === true ? expect.value : null,
    codes: (expect.codes || []).slice().sort(),
    contributions: (expect.contributions || []).slice().sort(),
    winners: (expect.winners || []).slice().sort(),
    blocked: (expect.blocked || []).map((b) => ({ ref: b.ref, reason: b.reason })).sort(sortBlocked),
  };
}

function normalizeOutput(out) {
  if (!out || typeof out !== 'object' || Array.isArray(out)) throw new Error('stdout 不是 JSON 对象');
  const ok = out.ok === true;
  const arr = (x) => (Array.isArray(x) ? x : []);
  const blocked = arr(out.blocked).map((b) => ({
    ref: b && typeof b === 'object' ? String(b.ref) : String(b),
    reason: b && typeof b === 'object' ? String(b.reason) : '',
  })).sort(sortBlocked);
  return {
    ok,
    value: ok ? out.value : null,
    codes: arr(out.codes).slice().sort(),
    contributions: arr(out.contributions).slice().sort(),
    winners: arr(out.winners).slice().sort(),
    blocked,
  };
}

function diffFields(want, got) {
  const fields = [];
  for (const k of ['ok', 'value', 'codes', 'contributions', 'winners', 'blocked']) {
    if (JSON.stringify(want[k]) !== JSON.stringify(got[k])) fields.push(k);
  }
  return fields;
}

function oracleFor(stageId) {
  const stage = stageDef(stageId);
  const chain = [];
  for (let cur = stage; cur; cur = cur.prev ? stageDef(cur.prev) : null) chain.unshift(cur);
  const vectors = BASE_ORACLE.vectors.map((v) => {
    const cp = JSON.parse(JSON.stringify(v));
    return { id: cp.id, title: cp.title, input: cp.input, expect: cp.expect };
  });
  for (const st of chain) {
    if (!st.oracleStage) continue;
    const ev = EVOLUTION.stages.find((x) => x.id === st.oracleStage);
    if (!ev) die(`ORACLE-EVOLUTION.json 缺少阶段 ${st.oracleStage}`);
    for (const [vid, expect] of Object.entries(ev.overrides || {})) {
      const target = vectors.find((v) => v.id === vid);
      if (!target) die(`演进 ${st.oracleStage} 覆盖了不存在的向量 ${vid}`);
      target.expect = expect;
    }
    for (const extra of ev.extraVectors || []) {
      vectors.push({ id: extra.id, title: extra.title || '', input: extra.input, expect: extra.expect });
    }
  }
  return { subject: BASE_ORACLE.subject, vectors };
}

// ---------- 代码行数与变更行数 ----------

function walkFiles(dir, rel, out) {
  const abs = path.join(dir, rel);
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const childRel = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) walkFiles(dir, childRel, out);
    } else if (ent.isFile()) {
      out.push(childRel);
    }
  }
  return out;
}

function readCountedLines(dir, rel) {
  const text = fs.readFileSync(path.join(dir, rel), 'utf8');
  return text.split(/\r?\n/).filter((l) => l.trim() !== '');
}

function countLoc(dir) {
  const perFile = {};
  let total = 0;
  if (!fs.existsSync(dir)) return { total, perFile };
  for (const rel of walkFiles(dir, '', [])) {
    const base = path.basename(rel);
    if (SKIP_FILES.has(base)) continue;
    if (/^readme/i.test(base)) continue;
    if (!COUNT_EXT.has(path.extname(base).toLowerCase())) continue;
    const n = readCountedLines(dir, rel).length;
    if (n > 0) { perFile[rel] = n; total += n; }
  }
  return { total, perFile };
}

function lcsDiff(a, b) {
  const n = a.length;
  const m = b.length;
  if (n === 0) return { added: m, deleted: 0 };
  if (m === 0) return { added: 0, deleted: n };
  if (n * m > 4000000) return { added: m, deleted: n };
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const lcs = dp[0][0];
  return { added: m - lcs, deleted: n - lcs };
}

function churnBetween(prevDir, curDir) {
  const prev = countLoc(prevDir).perFile;
  const cur = countLoc(curDir).perFile;
  const files = Array.from(new Set([...Object.keys(prev), ...Object.keys(cur)])).sort();
  let added = 0;
  let deleted = 0;
  let changedFiles = 0;
  for (const f of files) {
    const a = prev[f] ? readCountedLines(prevDir, f) : [];
    const b = cur[f] ? readCountedLines(curDir, f) : [];
    if (a.length === b.length && a.every((x, i) => x === b[i])) continue;
    const d = lcsDiff(a, b);
    added += d.added;
    deleted += d.deleted;
    changedFiles++;
  }
  return { added, deleted, changedFiles };
}

// ---------- 运行参与者实现 ----------

function resolveCommand(stageDir) {
  const subPath = path.join(stageDir, 'submission.json');
  if (fs.existsSync(subPath)) {
    let sub;
    try { sub = JSON.parse(fs.readFileSync(subPath, 'utf8')); } catch (e) {
      throw new Error('submission.json 不是合法 JSON');
    }
    if (Array.isArray(sub.command) && sub.command.length > 0 && typeof sub.command[0] === 'string') {
      return { cmd: sub.command[0], args: sub.command.slice(1) };
    }
    throw new Error('submission.json 需形如 {"command":["node","solution.js"]}');
  }
  if (fs.existsSync(path.join(stageDir, 'solution.js'))) {
    return { cmd: process.execPath, args: ['solution.js'] };
  }
  if (fs.existsSync(path.join(stageDir, 'solution.py'))) {
    return { cmd: 'python3', args: ['solution.py'], fallback: { cmd: 'python', args: ['solution.py'] } };
  }
  if (fs.existsSync(path.join(stageDir, 'solution.lua'))) {
    return { cmd: 'lua', args: ['solution.lua'] };
  }
  throw new Error('阶段目录下未找到 solution.js / solution.py / solution.lua 或 submission.json');
}

function runOnce(cmd, args, cwd, inputJson) {
  return spawnSync(cmd, args, {
    cwd,
    input: inputJson,
    encoding: 'utf8',
    timeout: VECTOR_TIMEOUT_MS,
    maxBuffer: 4 * 1024 * 1024,
  });
}

function runSolution(stageDir, input, command) {
  const inputJson = JSON.stringify(input);
  let r = runOnce(command.cmd, command.args, stageDir, inputJson);
  if (r.error && r.error.code === 'ENOENT' && command.fallback) {
    r = runOnce(command.fallback.cmd, command.fallback.args, stageDir, inputJson);
  }
  if (r.error) throw new Error(`启动失败: ${r.error.message}`);
  if (r.status !== 0) {
    const msg = String(r.stderr || r.stdout || '').trim().split(/\r?\n/).slice(0, 2).join(' | ').slice(0, 220);
    throw new Error(`退出码 ${r.status}${msg ? ': ' + msg : ''}`);
  }
  const stdout = String(r.stdout || '').trim();
  if (!stdout) throw new Error('stdout 为空');
  return JSON.parse(stdout);
}

// ---------- 命令实现 ----------

function cmdStart(args) {
  const id = args.id;
  if (!id || !/^[A-Za-z0-9_-]{1,24}$/.test(id)) die('--id 需为 1–24 位字母/数字/下划线/连字符（建议代号 P1/P2）');
  const p = sessionPath(id);
  if (fs.existsSync(p)) die(`参与者 ${id} 已存在；如需重来请换代号或手工移除 runs/${id}`);
  const solveDir = path.join(runsDir(), id, 'solve');
  fs.mkdirSync(solveDir, { recursive: true });
  const now = nowIso();
  const session = {
    id,
    background: typeof args.background === 'string' ? args.background : '',
    approach: typeof args.approach === 'string' ? args.approach : '',
    assistance: typeof args.assistance === 'string' ? args.assistance : '',
    consent: args.consent === true,
    startedAt: now,
    stageStarts: { base: now },
    attempts: [],
    annotations: {},
  };
  saveSession(session);
  process.stdout.write(`SESSION START id=${id} at=${now} dir=${path.relative(DIR, path.join(runsDir(), id))}\n`);
  if (!session.approach) process.stdout.write('（提醒：未填 --approach，可在收尾用 annotate --notes 补记使用方案）\n');
}

function currentAttempts(session, stageId) {
  return session.attempts.filter((a) => a.stage === stageId);
}

function cmdSubmit(args) {
  const session = loadSession(args.id);
  const stage = stageDef(args.stage || 'base');
  const stageDir = path.join(runsDir(), session.id, stage.dir);
  if (!fs.existsSync(stageDir)) {
    die(`阶段 ${stage.id} 目录不存在（${path.relative(DIR, stageDir)}）；演进阶段请先运行 phase --id ${session.id} --stage ${stage.id}`);
  }
  const { vectors } = oracleFor(stage.id);
  let command;
  try { command = resolveCommand(stageDir); } catch (e) { die(e.message); }

  const nowMs = Date.now();
  const startIso = session.stageStarts[stage.id] || session.startedAt;
  const attemptNo = currentAttempts(session, stage.id).length + 1;
  const failed = [];
  let passed = 0;

  for (const v of vectors) {
    let got;
    try {
      got = normalizeOutput(runSolution(stageDir, v.input, command));
    } catch (e) {
      failed.push({ id: v.id, fields: ['runtime'], error: String(e && e.message ? e.message : e) });
      continue;
    }
    const fields = diffFields(expectedOf(v.expect), got);
    if (fields.length === 0) passed++;
    else failed.push({ id: v.id, fields });
  }

  const loc = countLoc(stageDir);
  const record = {
    stage: stage.id,
    attempt: attemptNo,
    at: new Date(nowMs).toISOString(),
    elapsedMin: minutesSince(startIso, nowMs),
    passed,
    total: vectors.length,
    loc: loc.total,
    failed,
  };
  session.attempts.push(record);
  saveSession(session);

  const lines = [];
  lines.push(`ATTEMPT ${session.id} stage=${stage.id} #${attemptNo} passed=${passed}/${vectors.length} ` +
    `elapsedMin=${record.elapsedMin} loc=${loc.total}`);
  const failedIds = new Set(failed.map((f) => f.id));
  for (const v of vectors) {
    if (!failedIds.has(v.id)) lines.push(`PASS ${v.id}`);
    else {
      const f = failed.find((x) => x.id === v.id);
      lines.push(`FAIL ${v.id} fields=${f.fields.join(',')}${f.error ? ' ' + f.error : ''}`);
    }
  }
  const full = currentAttempts(session, stage.id).find((a) => a.passed === a.total);
  if (passed === vectors.length) {
    const rework = full ? currentAttempts(session, stage.id).indexOf(full) : 0;
    lines.push(`STAGE ${stage.id} COMPLETE reworkRounds=${rework}`);
  } else {
    lines.push(`STAGE ${stage.id} INCOMPLETE passed=${passed}/${vectors.length}（可继续修改后再次 submit）`);
  }
  process.stdout.write(lines.join('\n') + '\n');
}

function copyDir(src, dst) {
  // 不用 fs.cpSync：当前执行环境的 Node 垫片会拦截并静默退出；手动递归复制稳定且可控。
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else if (ent.isFile()) fs.copyFileSync(s, d);
  }
}

function cmdPhase(args) {
  const session = loadSession(args.id);
  const stage = stageDef(args.stage);
  if (!stage.prev) die('phase 只用于演进阶段 E1 / E2');
  const prev = stageDef(stage.prev);
  const prevDir = path.join(runsDir(), session.id, prev.dir);
  const dir = path.join(runsDir(), session.id, stage.dir);
  if (!fs.existsSync(prevDir)) die(`上一阶段 ${prev.id} 目录不存在，无法进入 ${stage.id}`);
  let copied = false;
  if (!fs.existsSync(dir)) {
    copyDir(prevDir, dir);
    copied = true;
  }
  if (!session.stageStarts[stage.id]) session.stageStarts[stage.id] = nowIso();
  saveSession(session);
  process.stdout.write(`PHASE id=${session.id} stage=${stage.id} dir=${stage.dir} ` +
    `copiedFrom=${copied ? prev.dir : '(已存在，未覆盖)'} startedAt=${session.stageStarts[stage.id]}\n`);
}

const ANNOTATE_KEYS = ['blockers', 'notes', 'assistance', 'feedback', 'chalk', 'background', 'approach'];

function cmdAnnotate(args) {
  const session = loadSession(args.id);
  const sessionField = { background: 'background', approach: 'approach', assistance: 'assistance' };
  let changed = 0;
  for (const key of ANNOTATE_KEYS) {
    if (typeof args[key] !== 'string') continue;
    if (sessionField[key]) session[sessionField[key]] = args[key];
    else session.annotations[key] = args[key];
    changed++;
  }
  if (!changed) die(`annotate 至少提供一个：${ANNOTATE_KEYS.map((k) => '--' + k).join(' / ')}`);
  saveSession(session);
  process.stdout.write(`ANNOTATED id=${session.id} fields=${changed}\n`);
}

function escCell(v) {
  return String(v === undefined || v === null || v === '' ? '—' : v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function listSessionIds() {
  if (!fs.existsSync(RUNS_DIR)) return [];
  return fs.readdirSync(RUNS_DIR)
    .filter((name) => fs.existsSync(path.join(RUNS_DIR, name, 'session.json')))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function stageStats(session, stageId) {
  const attempts = currentAttempts(session, stageId);
  if (attempts.length === 0) return null;
  const total = attempts[0].total;
  const first = attempts[0];
  const fullIdx = attempts.findIndex((a) => a.passed === a.total);
  const full = fullIdx >= 0 ? attempts[fullIdx] : null;
  const best = attempts.reduce((m, a) => (a.passed > m.passed ? a : m), attempts[0]);
  const last = attempts[attempts.length - 1];
  return {
    total, first, full, last, best, attempts,
    firstPassed: first.passed,
    reworked: full ? fullIdx : null,
    bestPassed: best.passed,
  };
}

function cmdReport(args) {
  const ids = listSessionIds();
  const lines = [];
  lines.push('# F-5 真实用户执行记录（harness 生成）');
  lines.push('');
  lines.push(`> 参与者：${ids.length} 名（D-09 要求 ≥2 名目标用户：技术策划 / 独立开发者）。本表仅由 ` +
    '`execution/harness.js` 从 `runs/<代号>/session.json` 汇总，未做任何人工补数；作者自实现不计入。');
  lines.push('');
  lines.push('## 1. Task A 基础实现（对应 TASK-CARD §4）');
  lines.push('');
  if (ids.length === 0) {
    lines.push('尚无参与者记录（0 名）。');
    lines.push('');
  } else {
    lines.push('| 参与者 | 背景 | 使用方案 | 完成耗时（分钟） | 改动/新增行数 | 首次通过向量数 | 返工轮次 | 卡点 |');
    lines.push('|---|---|---|---|---|---|---|---|');
    for (const id of ids) {
      const s = loadSession(id);
      const st = stageStats(s, 'base');
      if (!st) {
        lines.push(`| ${escCell(id)} | ${escCell(s.background)} | ${escCell(s.approach)} | 未执行 | — | — | — | — |`);
        continue;
      }
      const elapsed = st.full ? String(st.full.elapsedMin) : `未完成（${st.last.elapsedMin} 分钟时 ${st.bestPassed}/${st.total}）`;
      const loc = st.full ? st.full.loc : st.last.loc;
      const rework = st.full ? String(st.reworked) : '—';
      lines.push(`| ${escCell(id)} | ${escCell(s.background)} | ${escCell(s.approach)} | ${escCell(elapsed)} | ` +
        `${escCell(loc)} | ${escCell(`${st.firstPassed}/${st.total}`)} | ${escCell(rework)} | ${escCell(s.annotations.blockers)} |`);
    }
    lines.push('');
  }
  lines.push('## 2. 规则演进（E1 / E2）');
  lines.push('');
  const evolRows = [];
  for (const id of ids) {
    const s = loadSession(id);
    for (const stage of STAGES.slice(1)) {
      const st = stageStats(s, stage.id);
      if (!st) continue;
      const prevDir = path.join(RUNS_DIR, id, stageDef(stage.prev).dir);
      const curDir = path.join(RUNS_DIR, id, stage.dir);
      const ch = churnBetween(prevDir, curDir);
      const elapsed = st.full ? String(st.full.elapsedMin) : `未完成（${st.last.elapsedMin} 分钟时 ${st.bestPassed}/${st.total}）`;
      const rework = st.full ? String(st.reworked) : '—';
      evolRows.push(`| ${escCell(id)} | ${escCell(stage.id)} | ${escCell(stage.title)} | ${escCell(elapsed)} | ` +
        `${escCell(`+${ch.added} / -${ch.deleted}（${ch.changedFiles} 文件）`)} | ${escCell(`${st.firstPassed}/${st.total}`)} | ` +
        `${escCell(rework)} | ${escCell(st.full ? '完成' : `未完成（最高 ${st.bestPassed}/${st.total}）`)} |`);
    }
  }
  if (evolRows.length === 0) {
    lines.push('尚未执行演进阶段（E1 / E2）。');
    lines.push('');
  } else {
    lines.push('| 参与者 | 阶段 | 变更 | 改动耗时（分钟） | 变更行数（+新增 / -删除） | 首次通过 | 返工轮次 | 结果 |');
    lines.push('|---|---|---|---|---|---|---|---|');
    lines.push(...evolRows);
    lines.push('');
  }
  lines.push('## 3. 收尾反馈与 CHALK 0.2 走查（主试记录）');
  lines.push('');
  const fb = [];
  for (const id of ids) {
    const s = loadSession(id);
    const a = s.annotations || {};
    if (a.assistance || s.assistance) fb.push(`- ${id} 协助情况：${escCell(a.assistance || s.assistance)}`);
    if (a.feedback) fb.push(`- ${id} 收尾问卷：${escCell(a.feedback)}`);
    if (a.chalk) fb.push(`- ${id} CHALK 0.2 走查：${escCell(a.chalk)}`);
    if (a.notes) fb.push(`- ${id} 主试备注：${escCell(a.notes)}`);
  }
  if (fb.length === 0) lines.push('尚无记录。');
  else lines.push(...fb);
  lines.push('');
  lines.push('## 4. 证据边界');
  lines.push('');
  lines.push('- 本表只记真实参与者数据；样本量为 2（或按实际人数），不构成统计显著结论。');
  lines.push('- 参与者使用自己熟悉的方案完成任务，不要求使用 CHALK；不得据此宣称「CHALK 优于表格/脚本」。');
  lines.push('- 若参与者提前读过 ORACLE / 基线实现，或主试介入写代码，该记录应标注失效并补招。');

  const text = lines.join('\n') + '\n';
  if (typeof args.out === 'string') {
    fs.writeFileSync(path.resolve(args.out), text);
    process.stdout.write(`REPORT written=${args.out} participants=${ids.length}\n`);
  } else {
    process.stdout.write(text);
  }
}

function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const args = parseArgs(argv.slice(1));
  if (!cmd || cmd === '--help' || cmd === '-h') {
    process.stdout.write([
      '用法：node docs/archive/superseded/2026-12-30/research/comparison/execution/harness.js <命令> [选项]',
      '  start    --id P1 --background "..." --approach "..." [--assistance "..."] [--consent]',
      '  submit   --id P1 [--stage base|E1|E2]',
      '  phase    --id P1 --stage E1|E2',
      '  annotate --id P1 [--blockers "..."] [--feedback "..."] [--chalk "..."] [--notes "..."]',
      '  report   [--out RESULTS.md]',
    ].join('\n') + '\n');
    return;
  }
  if (cmd === 'start') return cmdStart(args);
  if (cmd === 'submit') return cmdSubmit(args);
  if (cmd === 'phase') return cmdPhase(args);
  if (cmd === 'annotate') return cmdAnnotate(args);
  if (cmd === 'report') return cmdReport(args);
  die(`未知命令 ${cmd}（start / submit / phase / annotate / report）`);
}

main();
