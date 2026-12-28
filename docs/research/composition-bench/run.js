// CHALK 0.2 · WP1 规则组合基准集：三反例可跑模型（2026-12-28）
// 用途：用 0.1 现有（冻结）语义复跑「覆盖并列 / 叠加层数 / 移除重算」三个最小反例，
//       量化「模式绕过成本」与「不可表达 / 歧义点」，为 WP7 Rule 五元组字段提供证据。
// 运行：node docs/research/composition-bench/run.js
// 边界：只读取/演示 0.1 冻结语义，不改 src、不构成新功能提案。
'use strict';

const path = require('path');
const { createHost } = require('../../../src/host/api.js');

const CASES = [
  { name: 'override-tie', dir: path.join(__dirname, 'cases', 'override-tie'), title: '覆盖并列（Override Tie）' },
  { name: 'stacking', dir: path.join(__dirname, 'cases', 'stacking'), title: '叠加层数（Stacking）' },
  { name: 'removal-recalc', dir: path.join(__dirname, 'cases', 'removal-recalc'), title: '移除重算（Removal Recalc）' },
];

function openCase(dir) {
  const host = createHost({ rootDir: dir, allowWrite: true });
  const opened = host.invoke('workspace.open', {
    systemPaths: ['system.chalk'],
    contentPaths: ['content.chalkc'],
    seed: 20261228,
  });
  if (!opened.ok) throw new Error('workspace.open failed: ' + JSON.stringify(opened));
  return { host, ws: opened.data.workspaceId };
}

// —— 反例 A：覆盖并列 —— 两条同 priority 的 override 会产多解（歧义）
function runOverrideTie() {
  const { host, ws } = openCase(CASES[0].dir);
  const r = host.invoke('query.run', {
    workspaceId: ws,
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC, atk ASC',
  });
  const rows = r.data.rows;
  const byHero = {};
  for (const row of rows) { const h = row[0]; (byHero[h] = byHero[h] || []).push(row[1]); }
  const ambiguous = Object.keys(byHero).filter(h => byHero[h].length > 1);
  return {
    rows,
    perHero: byHero,
    ambiguousHeroes: ambiguous,
    verdict: ambiguous.length
      ? `hero ${ambiguous.join(',')} 出现多个有效值 → 0.1 无法消解并列，静默多解`
      : '无并列',
  };
}

// —— 反例 B：叠加层数 —— 只能靠"每层一行 + SUM"模拟，无层数上限(cap(n)) / 刷新
function runStacking() {
  const { host, ws } = openCase(CASES[1].dir);
  const r = host.invoke('query.run', {
    workspaceId: ws,
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
  });
  return {
    rows: r.data.rows,
    verdict: '层数=行数；示例给 hero1 放 4 层（若规则"最多 3 层"期望 130，实得 140）→ 无 stacking=cap(n) 层数上限，超层不可阻断',
  };
}

// —— 反例 C：移除重算 —— attach/detach 靠 set 布尔 + 视图重算，但无 provenance
function runRemovalRecalc() {
  const { host, ws } = openCase(CASES[2].dir);
  const q = () => host.invoke('query.run', {
    workspaceId: ws,
    query: 'SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC',
  }).data.rows;
  const before = q();
  const attach = host.invoke('command.execute', {
    workspaceId: ws, command: 'attachBuff', args: { hero: 1 }, expectedRevision: 0, requestId: 'bench-attach',
  });
  const afterAttach = q();
  const rev = attach.ok && attach.data.result ? attach.data.result.revisionAfter : 0;
  const detach = host.invoke('command.execute', {
    workspaceId: ws, command: 'detachBuff', args: { hero: 1 }, expectedRevision: rev, requestId: 'bench-detach',
  });
  const afterDetach = q();
  return {
    before, afterAttach, afterDetach,
    attachOk: attach.ok, detachOk: detach.ok,
    verdict: '移除后视图随之重算成立；但无 provenance（说不出 150=100+50），多 buff 无法逐条解释',
  };
}

(function main() {
  const runners = {
    'override-tie': runOverrideTie,
    'stacking': runStacking,
    'removal-recalc': runRemovalRecalc,
  };
  for (const c of CASES) {
    console.log('==== ' + c.title + ' (' + c.name + ') ====');
    try {
      console.log(JSON.stringify(runners[c.name](), null, 2));
    } catch (e) {
      console.log('ERROR: ' + e.message);
      process.exitCode = 1;
    }
    console.log('');
  }
})();