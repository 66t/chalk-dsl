// 对抗探针驱动：每条用例真实调用公开 CLI，把结果记入 adversarial/probes/<label>.json 并打印摘要
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const CH = 'E:/秘契资料/研究课题/[引擎]DRPG/src/cli.js';
const cwd = __dirname;

function run(label, args) {
  const r = spawnSync(process.execPath, [CH, ...args], { cwd, encoding: 'utf8' });
  fs.mkdirSync(path.join(cwd, 'probes'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'probes', label + '.json'), (r.stdout || '') + (r.stderr ? '\n[stderr]\n' + r.stderr : ''));
  let j = {};
  try { j = JSON.parse(r.stdout || ''); } catch (e) { j = { parseError: String(e).slice(0, 80) }; }
  const d = j.data || {};
  const brief = {
    label, exit: r.status, ok: j.ok, code: j.code || null, kind: j.kind || null,
    msg: j.message ? String(j.message).slice(0, 110) : null,
    n: Array.isArray(d.rows) ? d.rows.length : undefined,
    rows: Array.isArray(d.rows) && d.rows.length <= 6 ? d.rows : undefined,
  };
  console.log(JSON.stringify(brief));
}
module.exports = { run, S: 'model/system.chalk', C: 'model/content.chalkc' };

if (require.main === module) {
  const batch = process.argv[2];
  const cases = require('./cases-' + batch + '.js');
  for (const [label, args] of cases) run(label, args);
}
