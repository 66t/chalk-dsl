// CHALK 0.2 · WP1 规则组合基准集（10 类 / 12 例）
// 用途：用 0.1 现有（冻结）语义复跑规则组合基准，区分「直接表达 / 模式绕过 / 不可表达 / 部分可表达」，
//       并给出每个案例的固定预期，作为可执行证据而不是演示脚本。
// 运行：node docs/research/composition-bench/run.js
// 边界：只读取/演示 0.1 冻结语义；不改 src、不构成新功能提案；不并入 0.1 冻结回归计数。
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { createHost } = require('../../../src/host/api.js');

const SEED = 20261228;

// verdict 是证据判定，不是测试通过/失败：
// - pattern：0.1 需要表/视图/规则/操作/约束手工编排才能表达，存在隐含约定；
// - unsupported：0.1 当前无法给出唯一、可解释的结果；
// - partial：部分语义成立，但关键能力缺失。
const CASES = [
  { name: 'add', title: '加法（Add）', category: 'add', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 150], [2, 100]] },
  { name: 'mul', title: '乘法（Mul）', category: 'mul', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 300], [2, 100]] },
  { name: 'max', title: '取最大值（Max）', category: 'max-min', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 150], [2, 100]] },
  { name: 'min', title: '取最小值（Min）', category: 'max-min', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 130], [2, 100]] },
  { name: 'override-tie', title: '覆盖并列（Override Tie）', category: 'override', verdict: 'unsupported',
    custom: 'overrideTie' },
  { name: 'mutex', title: '互斥（Mutex）', category: 'mutex', verdict: 'pattern',
    custom: 'mutex' },
  { name: 'forbid', title: '禁止（Forbid）', category: 'forbid', verdict: 'pattern',
    custom: 'forbid' },
  { name: 'conditional', title: '条件生效（Conditional）', category: 'conditional', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 120], [2, 100]] },
  { name: 'stacking', title: '叠加层数（Stacking）', category: 'stacking', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 140], [2, 200]] },
  { name: 'removal-recalc', title: '移除重算（Removal Recalc）', category: 'lifecycle', verdict: 'partial',
    custom: 'removal' },
  { name: 'priority', title: '优先级（Priority）', category: 'priority', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 250], [2, 900], [3, 100]] },
  { name: 'add-mul', title: '加法 + 乘法（Add-Mul）', category: 'add-mul', verdict: 'pattern',
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
    expected: [[1, 360], [2, 300], [3, 120], [4, 100]] },
];

function openCase(name) {
  const dir = path.join(__dirname, 'cases', name);
  const host = createHost({ rootDir: dir, allowWrite: true });
  const opened = host.invoke('workspace.open', {
    systemPaths: ['system.chalk'],
    contentPaths: ['content.chalkc'],
    seed: SEED,
  });
  if (!opened.ok) throw new Error('workspace.open failed: ' + JSON.stringify(opened));
  return { host, ws: opened.data.workspaceId };
}

function queryRows(host, ws, query) {
  const r = host.invoke('query.run', { workspaceId: ws, query });
  if (!r.ok) throw new Error('query.run failed: ' + JSON.stringify(r));
  return r.data.rows;
}

function exec(host, ws, command, args, expectedRevision, requestId) {
  return host.invoke('command.execute', {
    workspaceId: ws,
    command,
    args,
    expectedRevision,
    requestId,
  });
}

function revisionAfter(result) {
  return result && result.data && result.data.result
    ? result.data.result.revisionAfter
    : 0;
}

/** 从 hero→[atk...] 推导「存在多值」的英雄（不再硬编码具体编号）。 */
function deriveAmbiguous(byHero) {
  return Object.keys(byHero)
    .filter((h) => new Set(byHero[h]).size > 1)
    .sort((a, b) => Number(a) - Number(b));
}

/** 逐例源码度量：行数 + 声明构造计数（只读、确定、无第三方依赖）。 */
function caseMetrics(name) {
  const dir = path.join(__dirname, 'cases', name);
  const sys = fs.readFileSync(path.join(dir, 'system.chalk'), 'utf8');
  const cnt = fs.readFileSync(path.join(dir, 'content.chalkc'), 'utf8');
  const count = (text, re) => (text.match(re) || []).length;
  const nonEmpty = (text) => text.split(/\r?\n/).filter((l) => l.trim() !== '' && !/^\s*(#|\/\/|--)/.test(l)).length;
  return {
    systemLines: nonEmpty(sys),
    contentLines: nonEmpty(cnt),
    tables: count(sys, /^\s*TABLE\s/gm),
    saveTables: count(sys, /^\s*SAVE\s+TABLE\s/gm),
    rules: count(sys, /^\s*RULE\s/gm),
    views: count(sys, /^\s*VIEW\s/gm),
    constraints: count(sys, /^\s*CONSTRAINT\s/gm),
    operations: count(sys, /^\s*OPERATION\s/gm),
    commands: count(sys, /^\s*COMMAND\s/gm),
  };
}

function runOverrideTie() {
  const { host, ws } = openCase('override-tie');
  const rows = queryRows(host, ws, 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC, atk ASC');
  const byHero = {};
  for (const row of rows) {
    const h = row[0];
    (byHero[h] = byHero[h] || []).push(row[1]);
  }
  return { rows, byHero, ambiguousHeroes: deriveAmbiguous(byHero) };
}

function runMutex() {
  const { host, ws } = openCase('mutex');
  const initial = queryRows(host, ws, 'SELECT hero_id, state_id FROM AppliedState ORDER BY hero_id ASC, state_id ASC');
  const failed = exec(host, ws, 'applyState', { hero: 1, state: 2 }, 0, 'bench-mutex-conflict');
  const removed = exec(host, ws, 'removeState', { hero: 1, state: 1 }, 0, 'bench-mutex-remove');
  const applied = exec(host, ws, 'applyState', { hero: 1, state: 2 }, revisionAfter(removed), 'bench-mutex-apply');
  const final = queryRows(host, ws, 'SELECT hero_id, state_id FROM AppliedState ORDER BY hero_id ASC, state_id ASC');
  return {
    initial,
    conflictOk: failed.ok,
    conflictCode: failed.code || null,
    removeOk: removed.ok,
    applyAfterRemoveOk: applied.ok,
    final,
  };
}

function runForbid() {
  const { host, ws } = openCase('forbid');
  const before = queryRows(host, ws, 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC');
  const sealed = exec(host, ws, 'seal', { hero: 1 }, 0, 'bench-forbid-seal');
  const afterSeal = queryRows(host, ws, 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC');
  const unsealed = exec(host, ws, 'unseal', { hero: 1 }, revisionAfter(sealed), 'bench-forbid-unseal');
  const afterUnseal = queryRows(host, ws, 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC');
  return { before, sealOk: sealed.ok, afterSeal, unsealOk: unsealed.ok, afterUnseal };
}

function runRemoval() {
  const { host, ws } = openCase('removal-recalc');
  const q = () => queryRows(host, ws, 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC');
  const before = q();
  const attach = exec(host, ws, 'attachBuff', { hero: 1 }, 0, 'bench-removal-attach');
  const afterAttach = q();
  const detach = exec(host, ws, 'detachBuff', { hero: 1 }, revisionAfter(attach), 'bench-removal-detach');
  const afterDetach = q();
  return {
    before,
    attachOk: attach.ok,
    afterAttach,
    detachOk: detach.ok,
    afterDetach,
  };
}

const OVERRIDE_TIE_EXPECTED_ROWS = [[1, 300], [1, 500], [2, 900], [3, 100]];

function groupByHero(rows) {
  const byHero = {};
  for (const [h, v] of rows) (byHero[h] = byHero[h] || []).push(v);
  return byHero;
}

const CUSTOM = {
  overrideTie: {
    expected: (() => {
      const byHero = groupByHero(OVERRIDE_TIE_EXPECTED_ROWS);
      return { rows: OVERRIDE_TIE_EXPECTED_ROWS, byHero, ambiguousHeroes: deriveAmbiguous(byHero) };
    })(),
    run: runOverrideTie,
  },
  mutex: {
    expected: {
      initial: [[1, 1], [2, 1]],
      conflictOk: false,
      conflictCode: 'E_INVARIANT',
      removeOk: true,
      applyAfterRemoveOk: true,
      final: [[1, 2], [2, 1]],
    },
    run: runMutex,
  },
  forbid: {
    expected: {
      before: [[1, 120], [2, 120]],
      sealOk: true,
      afterSeal: [[1, 100], [2, 120]],
      unsealOk: true,
      afterUnseal: [[1, 120], [2, 120]],
    },
    run: runForbid,
  },
  removal: {
    expected: {
      before: [[1, 100], [2, 200]],
      attachOk: true,
      afterAttach: [[1, 150], [2, 200]],
      detachOk: true,
      afterDetach: [[1, 100], [2, 200]],
    },
    run: runRemoval,
  },
};

function runCase(c, index) {
  const custom = c.custom ? CUSTOM[c.custom] : null;
  let actual;
  let expected;
  if (custom) {
    actual = custom.run();
    expected = custom.expected;
  } else {
    const { host, ws } = openCase(c.name);
    actual = queryRows(host, ws, c.query);
    expected = c.expected;
  }
  assert.deepStrictEqual(actual, expected);
  const m = caseMetrics(c.name);
  console.log(`==== [${index + 1}/${CASES.length}] ${c.title} (${c.name}) · ${c.category} · ${c.verdict} ====`);
  console.log(`METRICS name=${c.name} systemLines=${m.systemLines} contentLines=${m.contentLines} tables=${m.tables} saveTables=${m.saveTables} rules=${m.rules} views=${m.views} constraints=${m.constraints} operations=${m.operations} commands=${m.commands}`);
  console.log(JSON.stringify(actual, null, 2));
  console.log('PASS: actual matches expected\n');
}

(function main() {
  let failed = 0;
  for (let i = 0; i < CASES.length; i++) {
    try {
      runCase(CASES[i], i);
    } catch (e) {
      failed++;
      console.log(`==== [${i + 1}/${CASES.length}] ${CASES[i].title} (${CASES[i].name}) ====`);
      console.log('FAIL: ' + e.message + '\n');
    }
  }
  const categories = new Set(CASES.map(c => c.category));
  console.log(`COMPOSITION-BENCH ${failed ? 'FAIL' : 'PASS'} cases=${CASES.length} passed=${CASES.length - failed} failed=${failed} categories=${categories.size} seed=${SEED}`);
  if (failed) process.exitCode = 1;
})();
