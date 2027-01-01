// 续跑：从 s26 起，先清掉占位的青兵，再推进一步斩帅
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const CH = 'E:/秘契资料/研究课题/[引擎]DRPG/src/cli.js';
const cwd = __dirname;
const S = 'model/system.chalk', C = 'model/content.chalkc';
const steps = [
  ['s27', ['attack', { u: 2, v: 4 }]],
  ['s28', ['handover', { side: 1 }]],
  ['s29', ['handover', { side: 2 }]],
  ['s30', ['attack', { u: 2, v: 4 }]],
  ['s31', ['handover', { side: 1 }]],
  ['s32', ['handover', { side: 2 }]],
  ['s33', ['move', { u: 2, nx: 3, ny: 4 }]],
  ['s34', ['handover', { side: 1 }]],
  ['s35', ['handover', { side: 2 }]],
  ['s36', ['attack', { u: 2, v: 3 }]],
  ['s37', ['handover', { side: 1 }]],
  ['s38', ['handover', { side: 2 }]],
  ['s39', ['attack', { u: 2, v: 3 }]],
  ['s40', ['handover', { side: 1 }]],
  ['s41', ['handover', { side: 2 }]],
  ['s42', ['attack', { u: 2, v: 3 }]],
  ['s43', ['purge', {}]],
];
for (const [name, [cmd, args]] of steps) {
  const prev = 'saves/s' + String(Number(name.slice(1)) - 1) + '.json';
  const r = spawnSync(process.execPath, [CH, 'run', '--lang', '0.4', '--system', S, '--content', C,
    '--save-in', prev, '--command', cmd, '--args', JSON.stringify(args), '--execute', '--save-out', 'saves/' + name + '.json', '--json'],
    { cwd, encoding: 'utf8' });
  const out = r.stdout || '';
  fs.writeFileSync(path.join(cwd, 'saves', name + '.' + cmd + '.json'), out);
  let j = {};
  try { j = JSON.parse(out); } catch (e) { j = { parseError: String(e), raw: out.slice(0, 200) }; }
  const res = (j.data || {}).result || {};
  console.log(JSON.stringify({ step: name, cmd, args, exit: r.status, ok: j.ok, kind: j.kind, code: j.code || null, message: j.message || null, rev: j.revision, status: res.status }));
}
