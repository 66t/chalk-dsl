// 试用工作目录的实跑驱动：只调用公开 CLI，逐步落盘 saves/sNN.json 并记录真实输出
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const CH = 'E:/秘契资料/研究课题/[引擎]DRPG/src/cli.js';
const cwd = __dirname;
const S = 'model/system.chalk', C = 'model/content.chalkc';

const steps = [
  ['s02', ['handover', { side: 1 }]],
  ['s03', ['deploy', { id: 6, side: 2, kind: 3, x: 2, y: 4 }]],
  ['s04', ['handover', { side: 2 }]],
  ['s05', ['begin_battle', {}]],
  ['s06', ['move', { u: 2, nx: 1, ny: 1 }]],
  ['s07', ['handover', { side: 1 }]],
  ['s08', ['move', { u: 6, nx: 2, ny: 3 }]],
  ['s09', ['handover', { side: 2 }]],
  ['s10', ['move', { u: 2, nx: 1, ny: 2 }]],
  ['s11', ['handover', { side: 1 }]],
  ['s12', ['move', { u: 6, nx: 1, ny: 3 }]],
  ['s13', ['handover', { side: 2 }]],
  ['s14', ['attack', { u: 2, v: 6 }]],
  ['s15', ['purge', {}]],
  ['s16', ['handover', { side: 1 }]],
  ['s17', ['handover', { side: 2 }]],
  ['s18', ['move', { u: 2, nx: 1, ny: 3 }]],
  ['s19', ['handover', { side: 1 }]],
  ['s20', ['handover', { side: 2 }]],
  ['s21', ['move', { u: 2, nx: 2, ny: 3 }]],
  ['s22', ['handover', { side: 1 }]],
  ['s23', ['handover', { side: 2 }]],
  ['s24', ['move', { u: 2, nx: 3, ny: 3 }]],
  ['s25', ['handover', { side: 1 }]],
  ['s26', ['handover', { side: 2 }]],
  ['s27', ['move', { u: 2, nx: 3, ny: 4 }]],
  ['s28', ['handover', { side: 1 }]],
  ['s29', ['handover', { side: 2 }]],
  ['s30', ['attack', { u: 2, v: 3 }]],
  ['s31', ['handover', { side: 1 }]],
  ['s32', ['handover', { side: 2 }]],
  ['s33', ['attack', { u: 2, v: 3 }]],
  ['s34', ['handover', { side: 1 }]],
  ['s35', ['handover', { side: 2 }]],
  ['s36', ['attack', { u: 2, v: 3 }]],
];

const log = [];
for (const [name, [cmd, args]] of steps) {
  const prev = 'saves/s' + String(Number(name.slice(1)) - 1).padStart(2, '0') + '.json';
  const argsJson = JSON.stringify(args);
  const r = spawnSync(process.execPath, [CH, 'run', '--lang', '0.4', '--system', S, '--content', C,
    '--save-in', prev, '--command', cmd, '--args', argsJson, '--execute', '--save-out', 'saves/' + name + '.json', '--json'],
    { cwd, encoding: 'utf8' });
  const out = r.stdout || '';
  fs.writeFileSync(path.join(cwd, 'saves', name + '.' + cmd + '.json'), out);
  let j = {};
  try { j = JSON.parse(out); } catch (e) { j = { parseError: String(e), raw: out.slice(0, 200) }; }
  const d = j.data || {};
  const res = d.result || {};
  log.push({
    step: name, cmd, args,
    exit: r.status,
    ok: j.ok, kind: j.kind, code: j.code || null, message: j.message || null,
    revision: j.revision,
    applied: res.applied !== undefined ? res.applied : undefined,
    changed: res.changed !== undefined ? res.changed : undefined,
  });
  console.log(JSON.stringify(log[log.length - 1]));
}
fs.writeFileSync(path.join(cwd, 'saves', 'chain-summary.json'), JSON.stringify(log, null, 1));
