// 第二批：写路径/存档/重放/解释/说明，以及无谓词模型与静态表谓词
const S = 'model/system.chalk', C = 'model/content.chalkc';
const base = ['--lang', '0.4', '--system', S, '--content', C, '--save-in', 'saves/s13.json'];
const mini = (f, ...rest) => ['--lang', '0.4', '--system', 'adversarial/' + f + '.chalk', '--content', 'adversarial/' + f + '.chalkc', ...rest];
module.exports = [
  // C5 系统模式出口
  ['C5-explain-attack', ['explain', ...base, '--command', 'attack', '--args', '{"u":2,"v":6}', '--json']],
  ['C5-dryrun-attack', ['run', ...base, '--command', 'attack', '--args', '{"u":2,"v":6}', '--dry-run', '--json']],
  ['C5-explain-move-blocked', ['explain', ...base, '--command', 'move', '--args', '{"u":2,"nx":1,"ny":3}', '--json']],
  // E1 带 viewer 的写：能否操作视野外的敌方单位（系统模式）
  ['E1-execute-attack-v1', ['run', ...base, '--viewer', '1', '--command', 'attack', '--args', '{"u":2,"v":6}', '--execute', '--save-out', 'saves/adv-e1.json', '--json']],
  // E4/E8 篡改存档
  ['E4-verify-v1', ['save', 'verify', '--lang', '0.4', '--system', S, '--content', C, '--save', 'adversarial/tampered-s14.json', '--viewer', '1', '--json']],
  ['E4-verify-star', ['save', 'verify', '--lang', '0.4', '--system', S, '--content', C, '--save', 'adversarial/tampered-s14.json', '--viewer', '*', '--json']],
  ['E4-inspect-v1', ['save', 'inspect', '--lang', '0.4', '--system', S, '--content', C, '--save', 'adversarial/tampered-s14.json', '--viewer', '1', '--json']],
  ['E8-query-tampered-v1', ['query', '--lang', '0.4', '--system', S, '--content', C, '--save-in', 'adversarial/tampered-s14.json', '--viewer', '1', '--query', 'SELECT id, side, hp FROM Unit', '--json']],
  ['E8-query-tampered-star', ['query', '--lang', '0.4', '--system', S, '--content', C, '--save-in', 'adversarial/tampered-s14.json', '--viewer', '*', '--query', 'SELECT id, side, hp FROM Unit', '--json']],
  // E5 load 带视角
  ['E5-load-v1', ['load', '--lang', '0.4', '--system', S, '--content', C, '--save-in', 'saves/s13.json', '--save', 'saves/s13.json', '--viewer', '1', '--json']],
  ['E5-load-star', ['load', '--lang', '0.4', '--system', S, '--content', C, '--save-in', 'saves/s13.json', '--save', 'saves/s13.json', '--viewer', '*', '--json']],
  // E6 replay 各视角
  ['E6-replay-v1', ['replay', '--lang', '0.4', '--system', S, '--content', C, '--save', 'saves/s43.json', '--viewer', '1', '--json']],
  ['E6-replay-v2', ['replay', '--lang', '0.4', '--system', S, '--content', C, '--save', 'saves/s43.json', '--viewer', '2', '--json']],
  // B5 静态表谓词读路径
  ['B5-static-v1', ['table', ...mini('L4-B5-static-vis'), '--name', 'T', '--viewer', '1', '--json']],
  ['B5-static-v2', ['table', ...mini('L4-B5-static-vis'), '--name', 'T', '--viewer', '2', '--json']],
  ['B5-static-noviewer', ['table', ...mini('L4-B5-static-vis'), '--name', 'T', '--json']],
  // A6 无谓词 0.4 模型：带/不带 viewer
  ['A6-nowhere-noviewer', ['table', ...mini('L2-08-batch-del'), '--name', 'Row', '--json']],
  ['A6-nowhere-v1', ['table', ...mini('L2-08-batch-del'), '--name', 'Row', '--viewer', '1', '--json']],
  ['A6-nowhere-star', ['table', ...mini('L2-08-batch-del'), '--name', 'Row', '--viewer', '*', '--json']],
  // L2-08 批量 del 执行
  ['L2-08-exec', ['run', ...mini('L2-08-batch-del'), '--command', 'clear', '--args', '{}', '--execute', '--save-out', 'saves/adv-bdel.json', '--json']],
  // L2-07 含 set 的批量写执行
  ['L2-07-exec', ['run', ...mini('L2-07-batch-set'), '--command', 'bump', '--args', '{}', '--execute', '--save-out', 'saves/adv-bset.json', '--json']],
  // 缺值旗标 + JSON
  ['F-missing-json', ['table', ...base, '--name', 'Unit', '--viewer', '--json']],
  // 帮助/未知旗标
  ['F-typo-flag', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visiblity', 'x', '--json']],
];
