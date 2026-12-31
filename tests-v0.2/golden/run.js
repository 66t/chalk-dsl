#!/usr/bin/env node
'use strict';

/**
 * CHALK 0.2 黄金集回归（固定输入 + 固定期望输出；R3/RM-32 建立）
 *
 * - 0.1 的 tests/golden/ 是冻结基线（DEC-04），本文件是它的 0.2 对应物，互不修改：
 *   固定输入 tests-v0.2/golden/cases.json（examples-v0.2/ 的 7 套迁移示例 + 井字棋新游戏 +
 *   battle/card/pokemon 三个溢出钳 0 对照 + 固定 seed=20261227 + 固定命令/查询序列；
 *   不修改 examples-v0.2/ 或 src/）。
 * - 固定期望输出：tests-v0.2/golden/expected/<id>.json（规范化 JSON：与 0.1 golden 同构的转录：
 *   validate 摘要（含 languageVersion="0.2"）/ 对象清单 / 每步 Host 响应 / 末态存档表与派生关系 /
 *   存档字节 sha256 + 完整存档文档 / 重放结果）。
 * - 0.2 语义：溢出伤害为钳制提交（committed，hp→0），期望文件里不再出现 HpNonNegative /
 *   EnemyHpNonNegative / MonsterHpNonNegative 与 HP 溢出 E_INVARIANT；只有真不变量
 *   （quest-bad-reward 的 reward_qty=-1）仍是 E_INVARIANT。
 * - 确定性（A13）：每个用例在全新 Host + 全新工作区（lang='0.2'）执行两次，两次序列化结果必须
 *   字节一致；且与期望文件字节一致。
 * - 用法：node tests-v0.2/golden/run.js           校验（不一致即退出码 1）
 *         node tests-v0.2/golden/run.js --update  重新生成期望文件（仅在有意变更基线时使用）
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ROOT, makeTmpDir, removeTmpDir } = require('../lib/harness');

const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));

const CASES_REL = 'tests-v0.2/golden/cases.json';
const EXPECTED_DIR_REL = 'tests-v0.2/golden/expected';
const EXPECTED_DIR = path.join(ROOT, EXPECTED_DIR_REL);
const LANG = '0.2';

function stableJson(obj) {
  return JSON.stringify(obj, null, 2) + '\n';
}

function hostInvoke(host, method, input) {
  const env = host.invoke(method, input);
  if (!env || typeof env !== 'object') throw new Error(`${method} 返回非法信封: ${typeof env}`);
  return env;
}

function normValidate(def) {
  const host = createHost({ rootDir: ROOT, allowWrite: true, lang: LANG });
  const env = hostInvoke(host, 'workspace.validate', {
    systemPaths: [def.system], contentPaths: def.contentPaths.slice(),
  });
  return {
    ok: env.ok,
    valid: env.ok ? env.data.valid === true : false,
    code: env.ok ? null : env.code,
    summary: env.ok ? env.data.summary : null,
  };
}

function normObjects(host, ws) {
  const env = hostInvoke(host, 'objects.list', { workspaceId: ws, limit: 500 });
  if (!env.ok || env.truncated) throw new Error(`objects.list 失败: ${env.code || 'truncated'}`);
  return env.data.items.map(it => ({
    kind: it.kind, name: it.name, module: it.module, summary: it.summary,
  }));
}

function normStep(host, ws, step, rev) {
  if (step.op === 'query') {
    const env = hostInvoke(host, 'query.run', { workspaceId: ws, query: step.sql, limit: 500 });
    if (!env.ok) {
      return {
        id: step.id, op: 'query', sql: step.sql, ok: false,
        kind: env.kind, code: env.code, message: env.message, phase: env.phase, revision: env.revision,
      };
    }
    if (env.truncated) throw new Error(`query 结果被截断（increase limit）: ${step.id}`);
    return {
      id: step.id, op: 'query', sql: step.sql, ok: true,
      columns: env.data.columns, rows: env.data.rows, total: env.data.total, revision: env.revision,
    };
  }
  if (step.op === 'table') {
    const env = hostInvoke(host, 'table.read', { workspaceId: ws, name: step.table, limit: 500 });
    if (!env.ok) {
      return {
        id: step.id, op: 'table', table: step.table, ok: false,
        kind: env.kind, code: env.code, message: env.message, phase: env.phase, revision: env.revision,
      };
    }
    if (env.truncated) throw new Error(`table.read 结果被截断: ${step.id}`);
    return {
      id: step.id, op: 'table', table: step.table, ok: true,
      kind: env.data.kind, columns: env.data.columns, rows: env.data.rows, total: env.data.total,
      revision: env.revision,
    };
  }
  if (step.op === 'dryRun') {
    const env = hostInvoke(host, 'command.dryRun', {
      workspaceId: ws, command: step.command, args: step.args,
    });
    if (env.ok) {
      return {
        id: step.id, op: 'dryRun', command: step.command, args: step.args, ok: true,
        data: {
          available: env.data.available, status: env.data.status, command: env.data.command,
          operation: env.data.operation, bindings: env.data.bindings,
          wouldDrawRng: env.data.wouldDrawRng,
        },
        revision: env.revision,
      };
    }
    return {
      id: step.id, op: 'dryRun', command: step.command, args: step.args, ok: false,
      kind: env.kind, code: env.code, message: env.message, data: env.data, phase: env.phase,
      revision: env.revision,
    };
  }
  if (step.op === 'execute') {
    const requestId = `${step.id}@golden-v02`;
    const env = hostInvoke(host, 'command.execute', {
      workspaceId: ws, command: step.command, args: step.args,
      expectedRevision: rev, requestId,
    });
    if (env.ok) {
      const r = env.data.result;
      return {
        id: step.id, op: 'execute', command: step.command, args: step.args, ok: true,
        revision: env.revision,
        result: {
          status: r.status, command: r.command, operation: r.operation,
          revisionBefore: r.revisionBefore, revisionAfter: r.revisionAfter,
          diff: r.diff, rngDraws: r.rngDraws, requestId: r.requestId,
        },
      };
    }
    return {
      id: step.id, op: 'execute', command: step.command, args: step.args, ok: false,
      kind: env.kind, code: env.code, message: env.message, data: env.data, phase: env.phase,
      revision: env.revision,
    };
  }
  throw new Error(`未知 op: ${step.op}（step ${step.id}）`);
}

function snapshotTables(host, ws, objects, kinds) {
  const out = {};
  for (const it of objects.filter(o => kinds.includes(o.kind)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const env = hostInvoke(host, 'table.read', { workspaceId: ws, name: it.name, limit: 500 });
    if (!env.ok) throw new Error(`末态 table.read 失败: ${it.name} ${env.code}`);
    if (env.truncated) throw new Error(`末态 table.read 被截断: ${it.name}`);
    out[it.name] = { kind: env.data.kind, columns: env.data.columns, rows: env.data.rows };
  }
  return out;
}

function runCase(def, tag, tmpRel) {
  const host = createHost({ rootDir: ROOT, allowWrite: true, lang: LANG });
  const openEnv = hostInvoke(host, 'workspace.open', {
    systemPaths: [def.system], contentPaths: def.contentPaths.slice(), seed: def.seed,
  });
  if (!openEnv.ok) throw new Error(`workspace.open 失败: ${openEnv.code} ${openEnv.message}`);
  const ws = openEnv.workspaceId;
  let rev = openEnv.revision;
  try {
    const objects = normObjects(host, ws);
    const steps = [];
    for (const step of def.steps) {
      const st = normStep(host, ws, step, rev);
      steps.push(st);
      rev = st.revision;
    }
    const saveTables = snapshotTables(host, ws, objects, ['save-table']);
    const derived = snapshotTables(host, ws, objects, ['rule', 'view']);

    const saveRel = `${tmpRel}/${def.id}.${tag}.save.json`;
    const sEnv = hostInvoke(host, 'save.save', {
      workspaceId: ws, expectedRevision: rev, requestId: `${def.id}-save@${tag}`, savePath: saveRel,
    });
    if (!sEnv.ok) throw new Error(`save.save 失败: ${sEnv.code} ${sEnv.message}`);
    const saveAbs = path.join(ROOT, saveRel);
    const buf = fs.readFileSync(saveAbs);
    const text = buf.toString('utf8');
    const parsed = JSON.parse(text);
    const rpEnv = hostInvoke(host, 'save.replay', { workspaceId: ws, savePath: saveRel });
    if (!rpEnv.ok) throw new Error(`save.replay 失败: ${rpEnv.code} ${rpEnv.message}`);

    const transcript = {
      schema: 'chalk-golden/1',
      lang: LANG,
      id: def.id,
      inputs: {
        example: def.example,
        lang: LANG,
        system: def.system,
        contentPaths: def.contentPaths.slice(),
        seed: def.seed,
      },
      validate: normValidate(def),
      objects,
      steps,
      final: {
        revision: rev,
        saveTables,
        derived,
      },
      save: {
        checksum: sEnv.data.checksum,
        formatVersion: sEnv.data.formatVersion,
        bytes: buf.length,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        actionLogCount: parsed.actionLog.length,
        rng: parsed.rng,
        document: parsed,
      },
      replay: {
        steps: rpEnv.data.steps,
        revision: rpEnv.data.revision,
        rng: rpEnv.data.rng,
        tables: rpEnv.data.tables,
        verified: rpEnv.data.verified,
      },
    };
    return { transcript, text: stableJson(transcript) };
  } finally {
    hostInvoke(host, 'workspace.close', { workspaceId: ws });
  }
}

function firstDiffLines(a, b, maxLines) {
  const la = a.split('\n');
  const lb = b.split('\n');
  const out = [];
  const n = Math.max(la.length, lb.length);
  for (let i = 0; i < n && out.length < maxLines; i++) {
    if (la[i] !== lb[i]) {
      out.push(`  line ${i + 1}:`);
      out.push(`    expected: ${la[i] === undefined ? '<EOF>' : la[i]}`);
      out.push(`    actual:   ${lb[i] === undefined ? '<EOF>' : lb[i]}`);
    }
  }
  return out.join('\n');
}

/**
 * 运行整份 0.2 黄金集。返回汇总对象（供 t32-golden.js 直接调用）：
 *   { cases, steps, passed, failed, doubleFail, failures, results }
 * options: { update?: boolean, quiet?: boolean }
 */
function runAll(options = {}) {
  const update = !!options.update;
  const quiet = !!options.quiet;
  const log = quiet ? () => {} : (s) => console.log(s);

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, CASES_REL), 'utf8'));
  if (manifest.schema !== 'chalk-golden-cases/1') throw new Error(`cases.json schema 非法: ${manifest.schema}`);
  if (manifest.lang !== LANG) throw new Error(`cases.json lang 必须为 ${LANG}: ${manifest.lang}`);
  if (!Array.isArray(manifest.cases) || manifest.cases.length === 0) throw new Error('cases.json 无用例');
  const seen = new Set();
  for (const c of manifest.cases) {
    if (!c.id || seen.has(c.id)) throw new Error(`cases.json 用例 id 为空或重复: ${c.id}`);
    seen.add(c.id);
  }

  const tmp = makeTmpDir('golden-v02');
  if (update) fs.mkdirSync(EXPECTED_DIR, { recursive: true });

  let passed = 0;
  let failed = 0;
  let doubleFail = 0;
  let totalSteps = 0;
  const failures = [];
  const results = [];

  try {
    for (const def of manifest.cases) {
      totalSteps += def.steps.length;
      let runA;
      let runB;
      try {
        runA = runCase(def, 'a', tmp.rel);
        runB = runCase(def, 'b', tmp.rel);
      } catch (e) {
        failed++;
        const reason = `执行异常: ${e && e.message ? e.message : e}`;
        failures.push({ id: def.id, reason });
        results.push({ id: def.id, ok: false, reason, steps: def.steps.length });
        log(`FAIL - ${def.id} :: 执行异常`);
        continue;
      }
      if (runA.text !== runB.text) {
        failed++;
        doubleFail++;
        const reason = `双跑不一致（A13 确定性失败）\n${firstDiffLines(runB.text, runA.text, 6)}`;
        failures.push({ id: def.id, reason });
        results.push({ id: def.id, ok: false, reason, steps: def.steps.length });
        log(`FAIL - ${def.id} :: 双跑输出不一致`);
        continue;
      }
      const expAbs = path.join(EXPECTED_DIR, `${def.id}.json`);
      if (update) {
        fs.writeFileSync(expAbs, runA.text, 'utf8');
        passed++;
        results.push({ id: def.id, ok: true, steps: def.steps.length, updated: true, save: runA.transcript.save });
        log(`ok - ${def.id} :: updated (${def.steps.length} steps, save ${runA.transcript.save.bytes}B ${runA.transcript.save.checksum})`);
        continue;
      }
      if (!fs.existsSync(expAbs)) {
        failed++;
        const reason = `缺少期望文件 ${EXPECTED_DIR_REL}/${def.id}.json（首次生成请运行 node tests-v0.2/golden/run.js --update）`;
        failures.push({ id: def.id, reason });
        results.push({ id: def.id, ok: false, reason, steps: def.steps.length });
        log(`FAIL - ${def.id} :: 缺少期望文件`);
        continue;
      }
      const expectedText = fs.readFileSync(expAbs, 'utf8');
      if (expectedText !== runA.text) {
        failed++;
        const reason = `与期望输出不一致\n${firstDiffLines(expectedText, runA.text, 8)}`;
        failures.push({ id: def.id, reason });
        results.push({ id: def.id, ok: false, reason, steps: def.steps.length });
        log(`FAIL - ${def.id} :: 与期望输出不一致`);
        continue;
      }
      passed++;
      results.push({ id: def.id, ok: true, steps: def.steps.length, save: runA.transcript.save });
      log(`ok - ${def.id} :: ${def.steps.length} steps, 双跑字节一致, 期望一致 (save ${runA.transcript.save.bytes}B ${runA.transcript.save.checksum})`);
    }

    if (!update && fs.existsSync(EXPECTED_DIR)) {
      const expectedFiles = fs.readdirSync(EXPECTED_DIR).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')).sort();
      const orphan = expectedFiles.filter(id => !seen.has(id));
      if (orphan.length) {
        failed++;
        const reason = `存在无对应用例的期望文件: ${orphan.join(', ')}`;
        failures.push({ id: '(expected)', reason });
        log(`FAIL - 孤儿期望文件: ${orphan.join(', ')}`);
      }
    }
  } finally {
    removeTmpDir(tmp);
  }

  return {
    cases: manifest.cases.length,
    steps: totalSteps,
    passed,
    failed,
    doubleFail,
    failures,
    results,
  };
}

function main() {
  const update = process.argv.includes('--update');
  const r = runAll({ update });
  console.log(`GOLDEN v0.2 cases=${r.cases} steps=${r.steps} passed=${r.passed} failed=${r.failed} doubleRun=${r.doubleFail ? 'MISMATCH' : 'byte-identical'}`);
  if (r.failed > 0) {
    for (const f of r.failures) console.log(`  - ${f.id}: ${f.reason}`);
    process.exit(1);
  }
}

module.exports = { runAll, LANG, CASES_REL, EXPECTED_DIR_REL };

if (require.main === module) {
  try {
    main();
  } catch (e) {
    console.error(e && e.stack ? e.stack : e);
    process.exit(1);
  }
}
