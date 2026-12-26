#!/usr/bin/env node
'use strict';

// CHALK R4-7 性能基准（规范：docs/spec/CHALK-R4-SUBSET.md §9.2）
// 用法：node tests/perf-bench.js [--json]
// 固定种子、固定数据；每项输出次数 / P50 / P95（ms）/ 正确性校验；
// 另验证「索引结果 == 线性回退结果」（同一工作负载，disableIndex 对照）。

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const ROOT = path.resolve(__dirname, '..');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const { parseQuery } = require(path.join(ROOT, 'src', 'core', 'parser.js'));
const { analyzeQuery } = require(path.join(ROOT, 'src', 'sema', 'analyzer.js'));
const {
  makeCtx, evaluateRules, evalQuery,
} = require(path.join(ROOT, 'src', 'interp', 'eval.js'));
const {
  buildSave, serializeSave, parseSave, validateSave,
} = require(path.join(ROOT, 'src', 'persist', 'save.js'));
const { replaySave } = require(path.join(ROOT, 'src', 'persist', 'replay.js'));

const JSON_OUT = process.argv.includes('--json');
const TMP_REL = 'tests/.tmp-perf-bench';
const TMP_ABS = path.join(ROOT, TMP_REL);

// ---------- 固定种子数据 ----------
function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SEED = 0x5eed1234;
const N_USERS = 1200;
const N_ORDERS = 1000;
const CHAIN_LEN = 40;
const N_CMDS = 30;

const MODEL_SRC = `MODULE perf
TABLE Users { KEY(id) id Int, grp Int, score Int };
TABLE Orders { KEY(id) id Int, uid Int, amount Int };
TABLE Edge { KEY(a, b) a Int, b Int };
SAVE TABLE Counter { KEY(id) id Int, n Int };
RULE Reach(a, b) { Edge(a, b) }
RULE Reach(a, c) { Reach(a, b), Edge(b, c) }
RULE Group7(id) { Users(id, 7, s) }
OPERATION Bump(id: Int, k: Int) { EFFECTS { add Counter(id, k); } };
COMMAND BumpUp(id: Int, k: Int) -> Bump(id, k);
`;

function genData() {
  const rnd = lcg(SEED);
  const users = [];
  for (let id = 1; id <= N_USERS; id++) {
    const grp = Math.floor(rnd() * 20);
    const score = Math.floor(rnd() * 1000);
    users.push([id, grp, score]);
  }
  const orders = [];
  for (let oid = 1; oid <= N_ORDERS; oid++) {
    const uid = 1 + Math.floor(rnd() * N_USERS);
    const amount = Math.floor(rnd() * 500);
    orders.push([oid, uid, amount]);
  }
  const edges = [];
  for (let i = 1; i <= CHAIN_LEN; i++) edges.push([i, i + 1]);
  return { users, orders, edges };
}

function contentText(data) {
  const rows = (arr) => arr.map(r => `(${r.join(', ')})`).join(', ');
  return 'CONTENT PACK "perf" VERSION 1;\n'
    + `Users: ${rows(data.users)};\n`
    + `Orders: ${rows(data.orders)};\n`
    + `Edge: ${rows(data.edges)};\n`;
}

// ---------- 查询与期望结果 ----------
const Q_EQ_WHERE = 'SELECT u.id AS id, u.score AS score FROM Users AS u WHERE u.grp = 7 ORDER BY u.id ASC LIMIT 1000';
const Q_JOIN = 'SELECT o.id AS oid, u.id AS uid FROM Orders AS o JOIN Users AS u ON u.id = o.uid ORDER BY o.id ASC LIMIT 1000';
const Q_CLOSURE = 'SELECT r.a AS a, r.b AS b FROM Reach AS r ORDER BY r.a ASC, r.b ASC LIMIT 1000';
const Q_RULE_LOOKUP = 'SELECT g.id AS id FROM Group7 AS g ORDER BY g.id ASC LIMIT 1000';

function expectedOf(data) {
  const eqWhere = data.users.filter(u => u[1] === 7).map(u => [u[0], u[2]]).sort((a, b) => a[0] - b[0]);
  const join = data.orders.map(o => [o[0], o[1]]).sort((a, b) => a[0] - b[0]);
  const closure = [];
  for (let i = 1; i <= CHAIN_LEN + 1; i++) for (let j = i + 1; j <= CHAIN_LEN + 1; j++) closure.push([i, j]);
  const ruleLookup = data.users.filter(u => u[1] === 7).map(u => [u[0]]).sort((a, b) => a[0] - b[0]);
  return { eqWhere, join, closure, ruleLookup };
}

// ---------- 计时 ----------
function round3(x) {
  return Math.round(x * 1000) / 1000;
}

function timeIt(fn, runs) {
  fn(0); // warmup（不计入样本）
  const samples = [];
  for (let i = 1; i <= runs; i++) {
    const t0 = performance.now();
    fn(i);
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  const pick = (p) => samples[Math.min(samples.length - 1, Math.max(0, Math.ceil(p * samples.length) - 1))];
  const sum = samples.reduce((a, b) => a + b, 0);
  return {
    runs,
    p50Ms: round3(pick(0.5)),
    p95Ms: round3(pick(0.95)),
    minMs: round3(samples[0]),
    maxMs: round3(samples[samples.length - 1]),
    meanMs: round3(sum / samples.length),
  };
}

// ---------- 线性回退对照 ----------
function evalWithCtx(ws, queryText, disableIndex, limit) {
  const ast = parseQuery(queryText, '<bench>');
  analyzeQuery(ast, ws.model);
  const ctx = makeCtx({
    model: ws.model,
    staticTables: ws.runtime.staticTables,
    saveTables: ws.runtime.saveTables,
    phase: 'query',
    limit,
    disableIndex,
  });
  evaluateRules(ctx);
  const res = evalQuery(ast, ctx);
  return { rows: res.rows, total: res.total, steps: ctx.steps.count };
}

function main() {
  const out = {
    node: process.version,
    date: new Date().toISOString(),
    seed: SEED,
    data: { users: N_USERS, orders: N_ORDERS, chain: CHAIN_LEN, commands: N_CMDS },
    workloads: [],
    fallbackEquality: [],
    budgets: [],
    failures: [],
    ok: false,
  };
  const failures = [];
  let tmpReady = false;
  try {
    fs.rmSync(TMP_ABS, { recursive: true, force: true });
    fs.mkdirSync(TMP_ABS, { recursive: true });
    tmpReady = true;

    const data = genData();
    const expected = expectedOf(data);
    fs.writeFileSync(path.join(TMP_ABS, 'perf.chalk'), MODEL_SRC, 'utf8');
    fs.writeFileSync(path.join(TMP_ABS, 'perf.chalkc'), contentText(data), 'utf8');

    const host = createHost({
      rootDir: ROOT,
      saveDir: `${TMP_REL}/saves`,
      migrationsPath: `${TMP_REL}/migrations.json`,
    });
    const opened = host.invoke('workspace.open', {
      systemPaths: [`${TMP_REL}/perf.chalk`],
      contentPaths: [`${TMP_REL}/perf.chalkc`],
    });
    if (!opened || !opened.ok) {
      throw new Error('workspace.open 失败: ' + JSON.stringify(opened && opened.code));
    }
    const wsId = opened.data.workspaceId;
    const ws = host._getWorkspace({ workspaceId: wsId });

    const J = (v) => JSON.stringify(v);
    const same = (a, b) => J(a) === J(b);

    function addWorkload(id, name, runs, opsPerRun, unit, timing, correctness, detail) {
      const row = {
        id, name, runs, opsPerRun, unit,
        p50Ms: timing.p50Ms, p95Ms: timing.p95Ms, minMs: timing.minMs, maxMs: timing.maxMs,
        correctness: Boolean(correctness),
      };
      out.workloads.push(row);
      if (!correctness) failures.push(`${id} 正确性校验失败: ${detail || ''}`);
    }

    // 1. 等值 WHERE 查询
    {
      let last = null;
      const t = timeIt(() => {
        last = host.invoke('query.run', { workspaceId: wsId, query: Q_EQ_WHERE, limit: 1000 });
      }, 15);
      const good = Boolean(last && last.ok && same(last.data.rows, expected.eqWhere)
        && last.data.total === expected.eqWhere.length);
      addWorkload('eq-where', '等值 WHERE 查询（Users.grp=7）', t.runs, 1, 'query', t,
        good, `rows=${last && last.data && last.data.rows && last.data.rows.length} exp=${expected.eqWhere.length}`);
    }

    // 2. 两表等值 JOIN（哈希连接）
    {
      let last = null;
      const t = timeIt(() => {
        last = host.invoke('query.run', { workspaceId: wsId, query: Q_JOIN, limit: 1000 });
      }, 15);
      const good = Boolean(last && last.ok && same(last.data.rows, expected.join)
        && last.data.total === expected.join.length);
      addWorkload('join-eq', '两表等值 JOIN（Orders⋈Users）', t.runs, 1, 'query', t,
        good, `rows=${last && last.data && last.data.rows && last.data.rows.length} exp=${expected.join.length}`);
    }

    // 3. 规则不动点闭包（链式可达闭包）
    {
      let last = null;
      const t = timeIt(() => {
        last = host.invoke('query.run', { workspaceId: wsId, query: Q_CLOSURE, limit: 1000 });
      }, 7);
      const good = Boolean(last && last.ok && same(last.data.rows, expected.closure)
        && last.data.total === expected.closure.length);
      addWorkload('rule-closure', '规则不动点闭包（Reach 传递闭包）', t.runs, 1, 'query', t,
        good, `rows=${last && last.data && last.data.rows && last.data.rows.length} exp=${expected.closure.length}`);
    }

    // 4. 规则字面量等值查找（等值索引）
    {
      let last = null;
      const t = timeIt(() => {
        last = host.invoke('query.run', { workspaceId: wsId, query: Q_RULE_LOOKUP, limit: 1000 });
      }, 15);
      const good = Boolean(last && last.ok && same(last.data.rows, expected.ruleLookup)
        && last.data.total === expected.ruleLookup.length);
      addWorkload('rule-lookup', '规则字面量等值查找（Group7: Users.grp=7）', t.runs, 1, 'query', t,
        good, `rows=${last && last.data && last.data.rows && last.data.rows.length} exp=${expected.ruleLookup.length}`);
    }

    // 5. 命令执行（BumpUp 逐次 add Counter）
    {
      let expectRev = ws.runtime.revision;
      let good = true;
      let badDetail = '';
      const t = timeIt((i) => {
        const env = host.invoke('command.execute', {
          workspaceId: wsId,
          command: 'BumpUp',
          args: { id: i, k: 2 },
          expectedRevision: expectRev,
          requestId: `bench-cmd-${i}`,
        });
        if (i === 0) {
          // warmup 也推进 revision
          if (env && env.ok) expectRev = env.revision;
          return;
        }
        if (!env || !env.ok || env.revision !== expectRev + 1) {
          good = false;
          badDetail = `i=${i} code=${env && env.code} rev=${env && env.revision} expect=${expectRev + 1}`;
        } else {
          expectRev = env.revision;
        }
      }, N_CMDS);
      addWorkload('command-execute', '命令执行（BumpUp add Counter）', t.runs, 1, 'command', t, good, badDetail);
    }

    // 6. 存档 build/validate
    {
      let lastCount = -1;
      let good = false;
      let badDetail = '';
      const t = timeIt(() => {
        try {
          const save = buildSave(ws.model, ws.runtime);
          const text = serializeSave(save);
          const parsed = parseSave(text);
          const validated = validateSave(ws.model, parsed, {
            systemVersion: ws.model.systemVersion,
            evalLimit: ws.runtime.evalLimit,
            schemaVersion: host.schemaVersion,
          });
          const rows = validated.tables.Counter.length;
          lastCount = rows;
          good = rows === ws.runtime.actionLog.length && text.length > 0;
          if (!good) badDetail = `Counter=${rows} log=${ws.runtime.actionLog.length}`;
        } catch (e) {
          good = false;
          badDetail = e && e.message ? e.message : String(e);
        }
      }, 15);
      addWorkload('save-build-validate', '存档 build/serialize/parse/validate', t.runs, 1, 'save', t,
        good, badDetail + ` Counter=${lastCount}`);
    }

    // 7. 重放（replaySave 全量重放 actionLog）
    {
      const replaySaveObj = buildSave(ws.model, ws.runtime);
      let good = false;
      let badDetail = '';
      let lastSteps = -1;
      const t = timeIt(() => {
        const res = replaySave(ws.model, replaySaveObj, {
          workspaceId: 'bench',
          instanceId: 'bench_replay',
          evalLimit: ws.runtime.evalLimit,
        });
        if (!res || !res.ok) {
          good = false;
          badDetail = `code=${res && res.code}`;
          return;
        }
        lastSteps = res.data.steps;
        good = res.data.verified.factsPerStep === true
          && res.data.verified.revision === true
          && res.data.steps === replaySaveObj.actionLog.length;
        if (!good) badDetail = `steps=${res.data.steps} log=${replaySaveObj.actionLog.length}`;
      }, 5);
      addWorkload('save-replay', '重放（replaySave 全量 + 事实比对）', t.runs, 1, 'replay', t,
        good, badDetail + ` steps=${lastSteps}`);
    }

    // ---------- 索引 vs 线性回退一致性（同一工作负载，仅 disableIndex 不同） ----------
    const CMP_LIMIT = 5000000;
    for (const [id, q] of [
      ['eq-where', Q_EQ_WHERE],
      ['join-eq', Q_JOIN],
      ['rule-closure', Q_CLOSURE],
      ['rule-lookup', Q_RULE_LOOKUP],
    ]) {
      const idx = evalWithCtx(ws, q, false, CMP_LIMIT);
      const lin = evalWithCtx(ws, q, true, CMP_LIMIT);
      const equal = same(idx.rows, lin.rows) && idx.total === lin.total;
      out.fallbackEquality.push({
        id, equal,
        rows: idx.total,
        indexSteps: idx.steps,
        linearSteps: lin.steps,
      });
      if (!equal) failures.push(`回退一致性失败: ${id}（index total=${idx.total}, linear total=${lin.total}）`);
    }

    // ---------- 宽松上限（避免环境抖动误报；仅防数量级退化） ----------
    const BUDGET = {
      'eq-where': 500,
      'join-eq': 500,
      'rule-closure': 2000,
      'rule-lookup': 500,
      'command-execute': 500,
      'save-build-validate': 1000,
      'save-replay': 3000,
    };
    for (const w of out.workloads) {
      const budget = BUDGET[w.id];
      const pass = w.p95Ms <= budget;
      out.budgets.push({ id: w.id, p95Ms: w.p95Ms, budgetMs: budget, pass });
      if (!pass) failures.push(`性能上限失败: ${w.id} P95=${w.p95Ms}ms > ${budget}ms`);
    }

    out.failures = failures;
    out.ok = failures.length === 0;
  } catch (e) {
    out.failures = failures.concat([`EXCEPTION: ${e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)}`]);
    out.ok = false;
  } finally {
    if (tmpReady) {
      try { fs.rmSync(TMP_ABS, { recursive: true, force: true }); } catch (_) { /* ignore */ }
    }
  }

  if (JSON_OUT) {
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  } else {
    console.log(`CHALK R4-7 perf-bench  Node ${out.node}  ${out.date}`);
    console.log(`数据: Users=${out.data.users} Orders=${out.data.orders} Edge链=${out.data.chain} 命令=${out.data.commands}（种子 0x${SEED.toString(16)}）`);
    console.log('');
    console.log('workload                runs  P50(ms)  P95(ms)  min(ms)  max(ms)  正确性');
    for (const w of out.workloads) {
      console.log(
        w.id.padEnd(22) + '  '
        + String(w.runs).padStart(4) + '  '
        + String(w.p50Ms).padStart(7) + '  '
        + String(w.p95Ms).padStart(7) + '  '
        + String(w.minMs).padStart(7) + '  '
        + String(w.maxMs).padStart(7) + '  '
        + (w.correctness ? 'ok' : 'FAIL')
      );
    }
    console.log('');
    console.log('索引 vs 线性回退（同负载对照）:');
    for (const f of out.fallbackEquality) {
      console.log(`  ${f.id.padEnd(14)} equal=${f.equal ? 'yes' : 'NO'} rows=${f.rows} indexSteps=${f.indexSteps} linearSteps=${f.linearSteps}`);
    }
    console.log('');
    console.log('宽松上限（P95）:');
    for (const b of out.budgets) {
      console.log(`  ${b.id.padEnd(22)} P95=${String(b.p95Ms).padStart(7)}ms <= ${b.budgetMs}ms ${b.pass ? 'ok' : 'FAIL'}`);
    }
    console.log('');
    if (out.failures && out.failures.length) {
      for (const f of out.failures) console.log('FAIL: ' + f);
    }
    console.log(`PERF-BENCH ${out.ok ? 'PASS' : 'FAIL'} workloads=${out.workloads.length} fallbackChecks=${out.fallbackEquality.length} budgets=${out.budgets.length}`);
  }
  process.exitCode = out.ok ? 0 : 1;
}

main();
