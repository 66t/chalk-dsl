#!/usr/bin/env node
'use strict';

// R1 自验脚本：只读检查源码形态/规范产物，并通过 CLI（Host API）复跑三案例最小闭环。
// 运行：node scripts/verify/verify-r1.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import tmpClean from '../../tests/helpers/tmp-clean.js';
const removeTmpDir = tmpClean.removeTmpDir;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const TMP_REL = tmpClean.tmpRel(`r1-verify-${process.pid}`);
const TMP = path.join(ROOT, TMP_REL);
fs.mkdirSync(TMP, { recursive: true });

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) {
    passed++;
    console.log(`  ok ${passed}: ${name}`);
  } else {
    failures.push({ name, detail });
    console.log(`  FAIL: ${name}${detail === undefined ? '' : ` -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
}

function runNode(args) {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function runCli(args) {
  const r = runNode(['src/cli.js', ...args, '--json']);
  let env = null;
  try {
    env = JSON.parse(r.stdout);
  } catch (e) {
    throw new Error(`CLI 输出不是 JSON（${args.join(' ')}）: ${e.message}\nstdout=${r.stdout}\nstderr=${r.stderr}`);
  }
  return { ...r, env };
}

const ENVELOPE_KEYS = [
  'ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase',
  'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion',
];
function checkEnvelope(label, env) {
  check(`${label} 统一包络字段完整`, ENVELOPE_KEYS.every(k => k in env), Object.keys(env));
  // R3 相位口径（R3-REWORK.md 登记）：API_VERSION 随 Host API v1 冻结升为 '1.0'；语言/存档版本仍为 '0.9-r1'
  check(`${label} apiVersion=1.0`, env.apiVersion === '1.0', env.apiVersion);
}

function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    out.push({ full, rel: path.relative(ROOT, full), name: ent.name, dir: ent.isDirectory() });
    if (ent.isDirectory()) out.push(...walk(full));
  }
  return out;
}

console.log('R1 self-check');

// 1. 全量回归
const tests = runNode(['tests/run.js']);
const summary = tests.stdout.match(/SUMMARY total=(\d+) passed=(\d+) failed=(\d+) skipped=(\d+)/);
check('tests/run.js 输出 SUMMARY 且 0 failed / 0 skipped',
  tests.status === 0 && !!summary && Number(summary[2]) === Number(summary[1])
  && Number(summary[3]) === 0 && Number(summary[4]) === 0,
  summary ? summary[0] : tests.stdout.slice(-300));

// 2. 实现形态：无 Compiler/IR/字节码/编译产物
const srcFiles = walk(path.join(ROOT, 'src'));
const forbiddenName = srcFiles.filter(e => /^(compiler|ir|bytecode|artifacts?)$/i.test(e.name) || /\.(chalko|chalkc\.out|bytecode)$/i.test(e.name));
const forbiddenText = srcFiles.filter(e => !e.dir && /compiler|bytecode|artifact/i.test(fs.readFileSync(e.full, 'utf8')));
check('src 下无 Compiler/IR/字节码/产物目录或 compiler.js', forbiddenName.length === 0, forbiddenName.map(e => e.rel));
check('src 源码不包含 compiler/bytecode/artifact 实现引用', forbiddenText.length === 0, forbiddenText.map(e => e.rel));
// R3 相位口径（R3-REWORK.md 登记）：R3 新增 src/mcp/ 与生产 workbench/，顶层目录期望随之更新
check('src 顶层为 core/sema/interp/runtime/persist/host/mcp',
  fs.readdirSync(path.join(ROOT, 'src'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort().join(',')
    === 'core,host,interp,mcp,persist,runtime,sema');
check('R3 相位：workbench/ 与 src/mcp/ 生产代码已按计划创建',
  fs.existsSync(path.join(ROOT, 'workbench')) && fs.existsSync(path.join(ROOT, 'src', 'mcp')));

// 3. CLI 只经 Host API
const cliText = fs.readFileSync(path.join(ROOT, 'src', 'cli.js'), 'utf8');
const cliRequires = [...cliText.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
check('cli.js 仅 require ./host/api（不直连 core/sema/interp/runtime/persist）',
  cliRequires.length === 1 && cliRequires[0] === './host/api', cliRequires);

// 4. 三案例校验
const cases = {
  buy: {
    system: 'examples/buy-item/system.chalk', content: 'examples/buy-item/content.chalkc',
    pack: 'buy-item', summary: { tables: { static: 1, save: 2 }, rules: 1, ruleRelations: 1, constraints: 2, operations: 1, commands: 1, strata: 1 },
    command: 'buy', args: { player: 1, item: 1, quantity: 2 },
    saveTables: ['Inventory', 'Player'],
  },
  battle: {
    system: 'examples/battle/system.chalk', content: 'examples/battle/content.chalkc',
    pack: 'battle', summary: { tables: { static: 3, save: 2 }, rules: 7, ruleRelations: 5, constraints: 1, operations: 3, commands: 3, strata: 2 },
    command: 'use_skill', args: { battle: 1, actor: 1, target: 2, skill: 2 },
    saveTables: ['BattleState', 'PlayerCharacter'],
  },
  quest: {
    system: 'examples/quest/system.chalk', content: 'examples/quest/content.chalkc',
    pack: 'quest', summary: { tables: { static: 4, save: 4 }, rules: 6, ruleRelations: 6, constraints: 3, operations: 2, commands: 2, strata: 2 },
    command: 'accept_quest', args: { player: 1, quest: 1 },
    saveTables: ['Inventory', 'Player', 'PlayerProgress', 'PlayerQuest'],
  },
};
const modelArgs = c => ['--system', c.system, '--content', c.content];

for (const [name, c] of Object.entries(cases)) {
  const v = runCli(['validate', ...modelArgs(c)]);
  check(`${name} validate 成功`, v.status === 0 && v.env.ok === true && v.env.data.valid === true, v.env);
  checkEnvelope(`${name} validate`, v.env);
  const s = v.env.data.summary;
  check(`${name} validate 摘要与预期一致`, JSON.stringify({
    tables: s.tables, rules: s.rules, ruleRelations: s.ruleRelations, constraints: s.constraints,
    operations: s.operations, commands: s.commands, strata: s.strata,
  }) === JSON.stringify(c.summary), s);
  check(`${name} contentPack=${c.pack} v1`, s.contentPack.name === c.pack && s.contentPack.version === 1, s.contentPack);
}

// 5. buy-item：dry-run / execute / save / replay
const buy = cases.buy;
const buyDry = runCli(['dry-run', ...modelArgs(buy), '--command', buy.command, '--args', JSON.stringify(buy.args)]);
checkEnvelope('buy dry-run', buyDry.env);
check('buy dry-run 可用且不推进 revision', buyDry.status === 0 && buyDry.env.ok && buyDry.env.data.available === true
  && buyDry.env.revision === 0 && buyDry.env.data.bindings.gold === 50 && buyDry.env.data.bindings.price === 10,
buyDry.env);

const buySaveRel = `${TMP_REL}/buy.save.json`;
const buyExec = runCli(['execute', ...modelArgs(buy), '--command', buy.command, '--args', JSON.stringify(buy.args), '--save-out', buySaveRel]);
checkEnvelope('buy execute', buyExec.env);
const buyR = buyExec.env.data && buyExec.env.data.result;
check('buy execute 提交并 revision 0->1', buyExec.status === 0 && buyExec.env.ok && buyR && buyR.status === 'committed'
  && buyR.revisionBefore === 0 && buyR.revisionAfter === 1 && buyExec.env.revision === 1, buyR);
check('buy execute diff 含 Inventory 新增与 Player 扣款', Array.isArray(buyR.diff)
  && buyR.diff.some(d => d.table === 'Inventory' && d.added.length === 1)
  && buyR.diff.some(d => d.table === 'Player' && d.changed.some(x => x.changes.some(ch => ch.column === 'gold' && ch.before === 50 && ch.after === 30))),
buyR.diff);
check('buy execute 已写存档', buyExec.env.data.saved && /^fnv1a:[0-9a-f]{8}$/.test(buyExec.env.data.saved.checksum)
  && buyExec.env.data.saved.revision === 1, buyExec.env.data.saved);

const buySave = JSON.parse(fs.readFileSync(path.join(ROOT, buySaveRel), 'utf8'));
check('buy 存档仅含存档表（静态表 Item 不落盘）',
  JSON.stringify(Object.keys(buySave.tables).sort()) === JSON.stringify(buy.saveTables), Object.keys(buySave.tables));
check('buy 存档无 phase/派生关系，含日志与校验和',
  !('phase' in buySave) && buySave.format === 'chalk-save' && buySave.formatVersion === 1
  && buySave.languageVersion === '0.9-r1' && Array.isArray(buySave.actionLog) && buySave.actionLog.length === 1
  && typeof buySave.checksum === 'string', Object.keys(buySave));

const buyReplay = runCli(['replay', ...modelArgs(buy), '--save', buySaveRel]);
checkEnvelope('buy replay', buyReplay.env);
check('buy replay 成功（steps=1, revision=1, rng 0->0）', buyReplay.status === 0 && buyReplay.env.ok
  && buyReplay.env.data.steps === 1 && buyReplay.env.data.revision === 1
  && buyReplay.env.data.rng.seed === 0 && buyReplay.env.data.rng.state === 0, buyReplay.env.data);

// 6. 业务 UNAVAILABLE（资金不足）
const un = runCli(['dry-run', ...modelArgs(buy), '--command', buy.command, '--args', JSON.stringify({ player: 1, item: 2, quantity: 2 })]);
checkEnvelope('buy unavailable', un.env);
check('buy unavailable：退出码 2 / kind=unavailable / 失败目标可见 / revision 不变',
  un.status === 2 && un.env.ok === false && un.env.kind === 'unavailable' && un.env.code === 'UNAVAILABLE'
  && un.env.data.failedStage === 'requires' && String(un.env.data.failedGoal).includes('gold') && un.env.revision === 0, un.env);

// 7. 事务回滚：读档后重复购买同一物品，EFFECTS 后半段键冲突，存档不写出、状态/revision 不前进
const buyAgainRel = `${TMP_REL}/buy-again.save.json`;
const buyAgain = runCli(['execute', ...modelArgs(buy), '--command', buy.command, '--args', JSON.stringify(buy.args),
  '--save-in', buySaveRel, '--save-out', buyAgainRel]);
check('buy 重复购买触发 E_EFFECT_KEY_EXISTS 并回滚（不写新存档）',
  buyAgain.status === 1 && buyAgain.env.ok === false && buyAgain.env.code === 'E_EFFECT_KEY_EXISTS'
  && buyAgain.env.revision === 1 && !fs.existsSync(path.join(ROOT, buyAgainRel)), buyAgain.env);

// 8. battle / quest：执行 + 存档 + 重放
for (const name of ['battle', 'quest']) {
  const c = cases[name];
  const saveRel = `${TMP_REL}/${name}.save.json`;
  const ex = runCli(['execute', ...modelArgs(c), '--command', c.command, '--args', JSON.stringify(c.args), '--save-out', saveRel]);
  checkEnvelope(`${name} execute`, ex.env);
  check(`${name} execute 成功且 revision 0->1`, ex.status === 0 && ex.env.ok && ex.env.revision === 1
    && ex.env.data.result.status === 'committed' && ex.env.data.result.diff.length > 0, ex.env.data);
  const sv = JSON.parse(fs.readFileSync(path.join(ROOT, saveRel), 'utf8'));
  check(`${name} 存档只含存档表`, JSON.stringify(Object.keys(sv.tables).sort()) === JSON.stringify(c.saveTables), Object.keys(sv.tables));
  const rp = runCli(['replay', ...modelArgs(c), '--save', saveRel]);
  check(`${name} replay 成功且无 RNG 消耗`, rp.status === 0 && rp.env.ok && rp.env.data.steps === 1
    && rp.env.data.revision === 1 && rp.env.data.rng.seed === 0 && rp.env.data.rng.state === 0, rp.env.data);
}

// 9. R1-M0 产物与报告
const mapping = fs.readFileSync(path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R1-LEGACY-TEST-MAPPING.md'), 'utf8');
const mappingRows = mapping.split('\n').filter(l => /^\|\s*\d+\s*\|/.test(l));
check('旧 61 项测试迁移映射逐条 61 行', mappingRows.length === 61, mappingRows.length);
check('迁移映射汇总为 改写31/替代11/后置16/废弃3',
  mapping.includes('改写 31、替代 11、后置 16、废弃 3'));
check('R1 报告存在', fs.existsSync(path.join(ROOT, 'docs', 'archive', 'phase-reports', 'R1.md')));
check('R1 冻结子集存在', fs.existsSync(path.join(ROOT, 'docs', 'spec', 'CHALK-R1-SUBSET.md')));

// 清理自验临时存档（只删本脚本创建的固定文件与目录）
// 清理失败（例如宿主拦截批量删除）不得使自验断言整体失败
try {
  for (const rel of [buySaveRel, `${TMP_REL}/battle.save.json`, `${TMP_REL}/quest.save.json`]) {
    removeTmpDir(path.join(ROOT, rel), { quiet: true });
  }
} catch (_) { /* 忽略清理异常 */ }
removeTmpDir(TMP);

console.log(`R1 SELF-CHECK: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`FAILED: ${f.name}`);
  process.exit(1);
}
