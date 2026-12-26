'use strict';

const { canonicalStringify } = require('../core/canonical');
const { Runtime } = require('../runtime/runtime');
const { normalizeTables, saveSchemaVersion } = require('./save');

function makeShadow(model) {
  const shadow = {};
  const cp = model.contentPack || { initialRows: {} };
  for (const [name, table] of Object.entries(model.tables)) {
    if (table.storage !== 'save') continue;
    const map = new Map();
    const rows = (cp.initialRows && cp.initialRows[name]) || [];
    for (const r of rows) {
      const key = JSON.stringify(table.keyIndex.map(i => r[i]));
      map.set(key, r.slice());
    }
    shadow[name] = map;
  }
  return shadow;
}

function shadowTables(model, shadow) {
  const out = {};
  for (const name of Object.keys(model.tables).sort()) {
    const table = model.tables[name];
    if (table.storage !== 'save') continue;
    const rows = [...shadow[name].values()];
    rows.sort((a, b) => {
      const k1 = JSON.stringify(table.keyIndex.map(i => a[i]));
      const k2 = JSON.stringify(table.keyIndex.map(i => b[i]));
      return k1 < k2 ? -1 : (k1 > k2 ? 1 : 0);
    });
    out[name] = rows;
  }
  return out;
}

function rowKey(table, row) {
  return JSON.stringify(table.keyIndex.map(i => row[i]));
}

function applyDiff(model, shadow, diff) {
  if (!Array.isArray(diff)) return { ok: false, reason: 'diff-shape' };
  for (const td of diff) {
    if (!td || typeof td !== 'object') return { ok: false, reason: 'diff-shape' };
    const table = model.tables[td.table];
    if (!table || table.storage !== 'save') return { ok: false, reason: 'diff-table', table: td.table };
    const map = shadow[td.table];
    for (const row of td.added || []) {
      if (!Array.isArray(row) || row.length !== table.columns.length) return { ok: false, reason: 'diff-row', table: td.table };
      const k = rowKey(table, row);
      if (map.has(k)) return { ok: false, reason: 'diff-added-exists', table: td.table, key: k };
      map.set(k, row.slice());
    }
    for (const row of td.removed || []) {
      if (!Array.isArray(row) || row.length !== table.columns.length) return { ok: false, reason: 'diff-row', table: td.table };
      const k = rowKey(table, row);
      if (!map.has(k)) return { ok: false, reason: 'diff-removed-missing', table: td.table, key: k };
      map.delete(k);
    }
    for (const ch of td.changed || []) {
      if (!ch || !Array.isArray(ch.after) || ch.after.length !== table.columns.length) {
        return { ok: false, reason: 'diff-row', table: td.table };
      }
      const k = rowKey(table, ch.after);
      if (!map.has(k)) return { ok: false, reason: 'diff-changed-missing', table: td.table, key: k };
      if (Array.isArray(ch.before)) {
        const cur = map.get(k);
        if (canonicalStringify(cur) !== canonicalStringify(ch.before)) {
          return { ok: false, reason: 'diff-before-mismatch', table: td.table, key: k };
        }
      }
      map.set(k, ch.after.slice());
    }
  }
  return { ok: true };
}

function mismatch(base, step, totalSteps, reason, expected, actual, extra) {
  return {
    ok: false, kind: 'error', code: 'E_SAVE_REPLAY_MISMATCH',
    message: `重放第 ${step} 步不一致（${reason}）`,
    data: Object.assign({ step, totalSteps, reason, expected, actual }, extra || {}),
    revision: base.revision,
    phase: 'save',
  };
}

/** 按表建主键索引：用于产生差异报告。 */
function rowKeyOf(model, tableName, row) {
  const table = model.tables[tableName];
  if (table && Array.isArray(row)) return JSON.stringify(table.keyIndex.map(i => row[i]));
  return JSON.stringify(row);
}

function rowsToMap(model, tableName, rows) {
  const map = new Map();
  for (const row of rows || []) map.set(rowKeyOf(model, tableName, row), row);
  return map;
}

/** 两份表数据的差异报告（按表名排序）。 */
function tablesDiffReport(model, expectedTables, actualTables) {
  const names = new Set([
    ...Object.keys(expectedTables || {}),
    ...Object.keys(actualTables || {}),
  ]);
  const report = [];
  for (const name of [...names].sort()) {
    const exp = rowsToMap(model, name, (expectedTables || {})[name] || []);
    const act = rowsToMap(model, name, (actualTables || {})[name] || []);
    const added = [];
    const removed = [];
    const changed = [];
    for (const [k, row] of act) {
      if (!exp.has(k)) added.push(row);
      else if (canonicalStringify(exp.get(k)) !== canonicalStringify(row)) {
        changed.push({ key: k, before: exp.get(k), after: row });
      }
    }
    for (const [k, row] of exp) {
      if (!act.has(k)) removed.push(row);
    }
    if (added.length || removed.length || changed.length) {
      report.push({ table: name, added, removed, changed });
    }
  }
  return report;
}

function normalizeDiffByTable(diff) {
  const out = new Map();
  if (!Array.isArray(diff)) return out;
  const bucket = (name) => {
    if (!out.has(name)) out.set(name, { added: [], removed: [], changed: [] });
    return out.get(name);
  };
  for (const td of diff) {
    if (!td || typeof td !== 'object' || typeof td.table !== 'string') continue;
    const b = bucket(td.table);
    for (const row of td.added || []) if (Array.isArray(row)) b.added.push(row);
    for (const row of td.removed || []) if (Array.isArray(row)) b.removed.push(row);
    for (const ch of td.changed || []) {
      if (ch && (Array.isArray(ch.before) || Array.isArray(ch.after))) {
        b.changed.push({ before: ch.before, after: ch.after });
      }
    }
  }
  return out;
}

function diffEntryCounts(diff) {
  const counts = new Map();
  if (!Array.isArray(diff)) return counts;
  for (const td of diff) {
    if (!td || typeof td !== 'object' || typeof td.table !== 'string') continue;
    counts.set(td.table, (counts.get(td.table) || 0) + 1);
  }
  return counts;
}

/** 逐事实比较实际 diff 与日志 diff（按表 + 主键 + 变更前后；条目数差异一并报告）。 */
function diffFactsReport(model, expectedDiff, actualDiff) {
  const exp = normalizeDiffByTable(expectedDiff);
  const act = normalizeDiffByTable(actualDiff);
  const expCounts = diffEntryCounts(expectedDiff);
  const actCounts = diffEntryCounts(actualDiff);
  const names = new Set([...exp.keys(), ...act.keys(), ...expCounts.keys(), ...actCounts.keys()]);
  const report = [];
  const empty = { added: [], removed: [], changed: [] };
  for (const name of [...names].sort()) {
    const e = exp.get(name) || empty;
    const a = act.get(name) || empty;
    const eAdded = rowsToMap(model, name, e.added);
    const aAdded = rowsToMap(model, name, a.added);
    const eRemoved = rowsToMap(model, name, e.removed);
    const aRemoved = rowsToMap(model, name, a.removed);
    const eChanged = new Map();
    for (const ch of e.changed) {
      const k = rowKeyOf(model, name, ch.after || ch.before);
      eChanged.set(k, `${canonicalStringify(ch.before == null ? null : ch.before)}|${canonicalStringify(ch.after == null ? null : ch.after)}`);
    }
    const aChanged = new Map();
    for (const ch of a.changed) {
      const k = rowKeyOf(model, name, ch.after || ch.before);
      aChanged.set(k, `${canonicalStringify(ch.before == null ? null : ch.before)}|${canonicalStringify(ch.after == null ? null : ch.after)}`);
    }
    const added = [];
    const removed = [];
    const changed = [];
    for (const [k, row] of aAdded) {
      if (!eAdded.has(k)) added.push(row);
      else if (canonicalStringify(eAdded.get(k)) !== canonicalStringify(row)) {
        changed.push({ key: k, before: eAdded.get(k), after: row });
      }
    }
    for (const [k, row] of eAdded) {
      if (!aAdded.has(k)) removed.push(row);
    }
    for (const [k, row] of eRemoved) {
      if (!aRemoved.has(k)) added.push(row);
    }
    for (const [k, row] of aRemoved) {
      if (!eRemoved.has(k)) removed.push(row);
    }
    for (const k of new Set([...eChanged.keys(), ...aChanged.keys()])) {
      const ev = eChanged.get(k);
      const av = aChanged.get(k);
      if (ev === av) continue;
      let before = null;
      let after = null;
      if (aChanged.has(k)) {
        const ch = a.changed.find(c => rowKeyOf(model, name, c.after || c.before) === k);
        before = ch.before == null ? null : ch.before;
        after = ch.after == null ? null : ch.after;
      }
      changed.push({ key: k, before, after });
    }
    const eCount = expCounts.get(name) || 0;
    const aCount = actCounts.get(name) || 0;
    if (added.length || removed.length || changed.length) {
      const item = { table: name, added, removed, changed };
      if (eCount !== aCount) item.entries = { expected: eCount, actual: aCount };
      report.push(item);
    } else if (eCount !== aCount) {
      // 事实集合语义相等但 diff 条目结构不同（如多出空表条目）：仍需在报告中可见
      report.push({ table: name, added, removed, changed, entries: { expected: eCount, actual: aCount } });
    }
  }
  return report;
}

/**
 * 从内容包初始行 + 存档种子重建实例，按 actionLog 逐步执行并比较：
 * - 每步：结果码（必须 committed）、revision、rngDraws/RNG 状态、全量存档表（用日志 diff 推出的期望表）
 * - 最后：与目标存档全量比较（存档表、RNG、revision、actionLog）
 * 首个不一致即停止；不写回原存档。
 */
function replaySave(model, save, options = {}) {
  const rt = new Runtime(model, {
    seed: save.rng.seed,
    workspaceId: options.workspaceId || 'ws',
    instanceId: options.instanceId || 'replay',
    evalLimit: options.evalLimit,
    systemVersion: save.systemVersion || model.systemVersion,
    schemaVersion: saveSchemaVersion(save),
  });
  const shadow = makeShadow(model);
  const log = save.actionLog || [];
  let expectedState = (save.rng.seed >>> 0) >>> 0;

  for (let i = 0; i < log.length; i++) {
    const entry = log[i];
    const step = i + 1;
    const res = rt.execute({
      command: entry.command,
      args: entry.args,
      expectedRevision: entry.revisionBefore,
      requestId: entry.requestId,
    });
    if (!res.ok || !res.data || res.data.status !== 'committed') {
      return mismatch(rt, step, log.length, 'result',
        { status: 'committed' },
        { ok: res.ok, kind: res.kind, code: res.code, status: res.data && res.data.status });
    }
    if (res.revision !== entry.revisionAfter || rt.revision !== entry.revisionAfter) {
      return mismatch(rt, step, log.length, 'revision',
        { revisionAfter: entry.revisionAfter },
        { resultRevision: res.revision, runtimeRevision: rt.revision });
    }
    if (canonicalStringify(res.data.rngDraws || []) !== canonicalStringify(entry.rngDraws || [])) {
      return mismatch(rt, step, log.length, 'rng-draws', entry.rngDraws || [], res.data.rngDraws || []);
    }
    if ((entry.rngDraws || []).length > 0) {
      expectedState = entry.rngDraws[entry.rngDraws.length - 1].stateAfter;
    }
    if (rt.rng.state !== expectedState) {
      return mismatch(rt, step, log.length, 'rng-state', expectedState, rt.rng.state);
    }
    const applied = applyDiff(model, shadow, entry.diff);
    if (!applied.ok) {
      return mismatch(rt, step, log.length, applied.reason || 'diff', { table: applied.table || null }, null);
    }
    const actualTables = canonicalStringify(normalizeTables(model, rt.saveTables));
    const expectedTables = canonicalStringify(shadowTables(model, shadow));
    if (actualTables !== expectedTables) {
      const expObj = JSON.parse(expectedTables);
      const actObj = JSON.parse(actualTables);
      return mismatch(rt, step, log.length, 'save-tables', expObj, actObj, {
        diffReport: tablesDiffReport(model, expObj, actObj),
      });
    }
    // R4-3 diff-facts：实际产生的 diff 与日志记录逐事实比较（在前序项全部通过后才检查）
    const actualDiff = Array.isArray(res.data.diff) ? res.data.diff : [];
    if (canonicalStringify(actualDiff) !== canonicalStringify(entry.diff)) {
      return mismatch(rt, step, log.length, 'diff-facts', entry.diff, actualDiff, {
        diffReport: diffFactsReport(model, entry.diff, actualDiff),
      });
    }
  }

  // 最终与目标存档全量比较
  const actualTables = canonicalStringify(normalizeTables(model, rt.saveTables));
  const targetTables = canonicalStringify(normalizeTables(model, save.tables));
  if (actualTables !== targetTables) {
    const expObj = JSON.parse(targetTables);
    const actObj = JSON.parse(actualTables);
    return mismatch(rt, log.length, log.length, 'final-save-tables', expObj, actObj, {
      diffReport: tablesDiffReport(model, expObj, actObj),
    });
  }
  if (rt.revision !== save.revision) {
    return mismatch(rt, log.length, log.length, 'final-revision',
      { revision: save.revision }, { revision: rt.revision });
  }
  if (rt.rng.seed !== save.rng.seed || rt.rng.state !== save.rng.state) {
    return mismatch(rt, log.length, log.length, 'final-rng',
      { seed: save.rng.seed, state: save.rng.state }, { seed: rt.rng.seed, state: rt.rng.state });
  }
  if (canonicalStringify(rt.actionLog) !== canonicalStringify(save.actionLog)) {
    return mismatch(rt, log.length, log.length, 'final-actionLog',
      { entries: save.actionLog.length }, { entries: rt.actionLog.length });
  }

  const tableNames = Object.keys(model.tables).filter(n => model.tables[n].storage === 'save').sort();
  return {
    ok: true, kind: null, code: null, message: null,
    data: {
      steps: log.length,
      revision: rt.revision,
      rng: { seed: rt.rng.seed, state: rt.rng.state },
      tables: tableNames,
      verified: {
        steps: log.length,
        tables: tableNames,
        rng: true,
        revision: true,
        actionLog: true,
        factsPerStep: true,
      },
    },
    revision: save.revision,
    phase: null,
  };
}

module.exports = { replaySave, diffFactsReport, tablesDiffReport };
