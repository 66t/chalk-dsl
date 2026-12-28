// 规则组合能力探针（2026-12-28，v0.1 复盘整改用；不并入冻结测试计数）
// 运行：node docs/archive/phase-reports/composition-probe/run.js
const path = require('path');
const { createHost } = require('../../../../src/host/api.js');

const root = path.resolve(__dirname);
const host = createHost({ rootDir: root, allowWrite: true });
const opened = host.invoke('workspace.open', {
  systemPaths: ['system.chalk'],
  contentPaths: ['content.chalkc'],
  seed: 20261228
});
if (!opened.ok) {
  console.error('open failed', JSON.stringify(opened));
  process.exit(1);
}
const ws = opened.data.workspaceId;
const q = (sql) => host.invoke('query.run', { workspaceId: ws, query: sql });
const effective = q('SELECT hero, atk FROM EffectiveAtk ORDER BY hero ASC');
const before = q('SELECT hero FROM CanAttack ORDER BY hero ASC');
const executed = host.invoke('command.execute', {
  workspaceId: ws, command: 'stun', args: { hero: 1 }, expectedRevision: 0, requestId: 'probe-1'
});
const after = q('SELECT hero FROM CanAttack ORDER BY hero ASC');

console.log('effective attack:', JSON.stringify(effective.data.rows));
console.log('can attack before:', JSON.stringify(before.data.rows));
console.log('stun committed:', executed.ok, 'revision:', executed.data && executed.data.result && executed.data.result.revisionAfter);
console.log('can attack after:', JSON.stringify(after.data.rows));
