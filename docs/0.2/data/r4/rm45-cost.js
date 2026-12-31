'use strict';
// RM-45 元编程扩展（字段块实参）表达成本对照：三臂样本计数 + 行为等价 + 「改一处扩散」实验。
// 用法（仓库根目录）：node docs/0.2/data/r4/rm45-cost.js > docs/0.2/data/r4/rm45-cost.json
// 三臂都在 0.3 下评估（0.3 ⊇ 0.2；C 臂仅 0.3 可装载）。

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cp = require('child_process');

const ROOT = process.cwd();
const COST_DIR = 'docs/0.2/data/r4/cost';
const CONTENT = COST_DIR + '/content.chalkc';
const LANG = '0.3';
const TMP = path.join(ROOT, '.chalk-tmp', 'rm45-cost-' + process.pid);

const ENTITIES = ['Hero', 'Monster', 'Boss', 'Npc'];
const LOGS = ['DuelLog', 'RaidLog'];

const ARMS = [
  {
    id: 'A', label: '手写多表', dir: 'arm-a-hand',
    rel: { Hero: 'HeroPower', Monster: 'MonsterPower', Boss: 'BossPower', Npc: 'NpcPower' },
    cmd: { Hero: 'hit_hero', Monster: 'hit_monster', Boss: 'hit_boss', Npc: 'hit_npc' },
  },
  {
    id: 'B', label: '多整表模板', dir: 'arm-b-whole',
    rel: { Hero: 'Power__HeroTable_1', Monster: 'Power__MonsterTable_2', Boss: 'Power__BossTable_3', Npc: 'Power__NpcTable_4' },
    cmd: { Hero: 'hit__HeroTable_1', Monster: 'hit__MonsterTable_2', Boss: 'hit__BossTable_3', Npc: 'hit__NpcTable_4' },
  },
  {
    id: 'C', label: '字段块模板', dir: 'arm-c-block',
    rel: { Hero: 'Power__Entity_1', Monster: 'Power__Entity_2', Boss: 'Power__Entity_3', Npc: 'Power__Entity_4' },
    cmd: { Hero: 'hit__Entity_1', Monster: 'hit__Entity_2', Boss: 'hit__Entity_3', Npc: 'hit__Entity_4' },
  },
];

// 行为用例：每实体一次 Hit（含普通扣血、CLAMP 触底、打满 max_hp 场景）
const RUNS = [
  { entity: 'Hero', args: { target: 1, dmg: 30 }, expect: [[1, 50], [2, 80]] },
  { entity: 'Monster', args: { target: 2, dmg: 500 }, expect: [[1, 60], [2, 0]] },
  { entity: 'Boss', args: { target: 1, dmg: 10 }, expect: [[1, 290]] },
  { entity: 'Npc', args: { target: 1, dmg: 100 }, expect: [[1, 0]] },
];

function cli(args) {
  const env = Object.assign({}, process.env, { CHALK_LANG: LANG });
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'src/cli.js')].concat(args), {
    cwd: ROOT, encoding: 'utf8', env, maxBuffer: 32 * 1024 * 1024,
  });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch (e) { /* 保留原文 */ }
  return { status: r.status, json, stderr: r.stderr, stdout: r.stdout };
}

function query(system, sql, saveIn) {
  const args = ['query', '--system', system, '--content', CONTENT, '--lang', LANG, '--query', sql, '--json'];
  if (saveIn) args.push('--save-in', saveIn);
  const r = cli(args);
  if (!r.json || !r.json.ok) {
    throw new Error(`query failed: ${sql} :: ${r.json ? r.json.code + ' ' + r.json.message : r.stderr || r.stdout}`);
  }
  return r.json.data.rows;
}

function countSource(src) {
  const lines = src.split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  const effective = lines.filter(l => { const t = l.trim(); return t !== '' && !t.startsWith('#'); });
  const count = (re) => (src.match(re) || []).length;
  const overlap = (needle) => src.split(needle).length - 1;
  return {
    physicalLines: lines.length,
    effectiveLines: effective.length,
    nonWsChars: src.replace(/\s+/g, '').length,
    templates: count(/^\s*TEMPLATE\s/gm),
    applies: count(/^\s*APPLY\s/gm),
    tables: count(/^\s*(?:SAVE\s+)?TABLE\s/gm),
    saveTables: count(/^\s*SAVE TABLE\s/gm),
    rules: count(/^\s*RULE\s/gm),
    operations: count(/^\s*OPERATION\s/gm),
    commands: count(/^\s*COMMAND\s/gm),
    formulaCopies: overlap('atk * 2 + def'),
    clampCopies: overlap('CLAMP('),
    sharedFieldCopies: overlap('max_hp Int'),
  };
}

function sha(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

function runArm(arm) {
  const system = `${COST_DIR}/${arm.dir}/system.chalk`;
  const src = fs.readFileSync(path.join(ROOT, system), 'utf8');
  const metrics = countSource(src);

  // 1) validate
  const v = cli(['validate', '--system', system, '--content', CONTENT, '--lang', LANG, '--json']);
  const validateOk = Boolean(v.json && v.json.ok);
  const summary = validateOk ? v.json.data.summary : null;

  const outputs = { tables: {}, power: {}, runs: [] };

  // 2) 表内容（6 张表）
  for (const t of ENTITIES.concat(LOGS)) {
    outputs.tables[t] = query(system, `SELECT * FROM ${t} ORDER BY id`);
  }
  // 3) Power 规则关系（4 个实体）
  for (const e of ENTITIES) {
    outputs.power[e] = query(system, `SELECT id, p FROM ${arm.rel[e]} ORDER BY id`);
  }
  // 4) 命令执行（每次独立工作区：run --execute --save-out，再用 --save-in 查询）
  fs.mkdirSync(TMP, { recursive: true });
  for (const r of RUNS) {
    const savePath = path.join(TMP, `${arm.id}-${r.entity}.json`);
    const runRes = cli(['run', '--system', system, '--content', CONTENT, '--lang', LANG,
      '--command', arm.cmd[r.entity], '--args', JSON.stringify(r.args), '--execute', '--save-out', savePath, '--json']);
    const ok = Boolean(runRes.json && runRes.json.ok);
    const status = ok && runRes.json.data && runRes.json.data.result ? runRes.json.data.result.status : null;
    const afterRows = ok ? query(system, `SELECT id, hp FROM ${r.entity} ORDER BY id`, savePath) : null;
    outputs.runs.push({ entity: r.entity, args: r.args, ok, status, afterRows, expected: r.expect, matchExpect: JSON.stringify(afterRows) === JSON.stringify(r.expect) });
  }

  // 5) 维护实验一：「改一处公式」（首个 atk * 2 + def → atk * 3 + def）生效表数
  const marker = 'atk * 2 + def';
  const idx = src.indexOf(marker);
  const mutated = src.slice(0, idx) + 'atk * 3 + def' + src.slice(idx + marker.length);
  const mutatedPath = path.join(TMP, `${arm.id}-mutated.chalk`);
  fs.writeFileSync(mutatedPath, mutated);
  const baselinePower = outputs.power;
  const changedTables = [];
  for (const e of ENTITIES) {
    const rows = query(mutatedPath, `SELECT id, p FROM ${arm.rel[e]} ORDER BY id`);
    if (JSON.stringify(rows) !== JSON.stringify(baselinePower[e])) changedTables.push(e);
  }

  // 6) 维护实验二：新增第 5 张实体表（与 Hero 同构：Pet，字段 id/max_hp/hp/atk/def/name/level/mp）
  const extSrc = extendSource(arm, src);
  const extPath = path.join(TMP, `${arm.id}-extended.chalk`);
  fs.writeFileSync(extPath, extSrc);
  const extV = cli(['validate', '--system', extPath, '--content', CONTENT, '--lang', LANG, '--json']);
  const extOk = Boolean(extV.json && extV.json.ok);
  const extMetrics = countSource(extSrc);
  const extension = {
    experiment: '新增第 5 张实体表 Pet（与 Hero 同构）：按各臂自身方式扩展后 validate',
    addedPhysicalLines: extMetrics.physicalLines - metrics.physicalLines,
    addedEffectiveLines: extMetrics.effectiveLines - metrics.effectiveLines,
    validateOk: extOk,
    tablesAfter: extOk ? extV.json.data.summary.tables : null,
  };

  return {
    id: arm.id,
    label: arm.label,
    system,
    metrics,
    validate: { ok: validateOk, summary },
    outputs,
    digest: sha(outputs),
    maintenance: {
      experiment: '把源码中第一处 "atk * 2 + def" 改为 "atk * 3 + def"，查询 4 个实体的 Power 关系',
      tablesChanged: changedTables.length,
      ofTables: ENTITIES.length,
      changedTables,
      singlePointReach: `${changedTables.length}/${ENTITIES.length}`,
      extension,
    },
  };
}

// 各臂新增一张同构实体表（Pet）所需的最小源码扩展
function extendSource(arm, src) {
  if (arm.id === 'A') {
    const takeBlock = (marker) => {
      const start = src.indexOf(marker);
      if (start < 0) throw new Error('marker not found: ' + marker);
      const end = src.indexOf('\n}\n', start);
      return src.slice(start, end + 2);
    };
    const takeLine = (marker) => {
      const start = src.indexOf(marker);
      if (start < 0) throw new Error('marker not found: ' + marker);
      const end = src.indexOf('\n', start);
      return src.slice(start, end);
    };
    const block = [
      takeBlock('SAVE TABLE Hero {'),
      takeBlock('RULE HeroPower('),
      takeBlock('OPERATION HeroHit(') + '\n\n' + takeLine('COMMAND hit_hero('),
    ].join('\n\n');
    return src + '\n\n' + block.replace(/Hero/g, 'Pet').replace(/_hero/g, '_pet') + '\n';
  }
  if (arm.id === 'B') {
    const start = src.indexOf('TEMPLATE HeroTable');
    const end = src.indexOf('END', start) + 'END'.length;
    const block = src.slice(start, end).replace(/HeroTable/g, 'PetTable');
    return src + '\n' + block + '\nAPPLY PetTable(Pet);\n';
  }
  return src + '\nAPPLY Entity(Pet, { id Int PRIMARY KEY, max_hp Int, hp Int, atk Int, def Int, name String, level Int, mp Int });\n';
}

function main() {
  const arms = ARMS.map(runArm);
  const digests = new Set(arms.map(a => a.digest));
  const allEqual = digests.size === 1;
  const allExpect = arms.every(a => a.outputs.runs.every(r => r.ok && r.matchExpect));
  const allValid = arms.every(a => a.validate.ok);

  const first = arms[0].outputs;
  const result = {
    stage: 'R4-4',
    task: 'RM-45 三臂表达成本对照 —— 竞技场数据层：4 张共享战斗属性组的实体表 + 2 张同构日志表，每张实体表配 Power 规则与 Hit 操作/命令',
    date: new Date().toISOString().slice(0, 10),
    language: LANG,
    content: CONTENT,
    arms: arms.map(a => ({
      id: a.id, label: a.label, system: a.system, metrics: a.metrics,
      validate: a.validate, digest: a.digest, maintenance: a.maintenance,
    })),
    behavior: {
      queries: Object.keys(first.tables).length + Object.keys(first.power).length,
      runs: first.runs.length,
      allValid,
      allArmsEquivalent: allEqual,
      allRunsMatchExpected: allExpect,
      digestsEqual: allEqual,
      diff: allEqual ? null : arms.map(a => ({ id: a.id, digest: a.digest })),
      samples: { power: first.power, runs: first.runs.map(r => ({ entity: r.entity, status: r.status, afterRows: r.afterRows })) },
    },
    ratios: (() => {
      const byId = Object.fromEntries(arms.map(a => [a.id, a.metrics]));
      const pct = (a, b) => Number((((a - b) / b) * 100).toFixed(1));
      return {
        effectiveLines: Object.fromEntries(['A', 'B', 'C'].map(id => [id, byId[id].effectiveLines])),
        C_vs_A_effectivePct: pct(byId.C.effectiveLines, byId.A.effectiveLines),
        C_vs_B_effectivePct: pct(byId.C.effectiveLines, byId.B.effectiveLines),
        B_vs_A_effectivePct: pct(byId.B.effectiveLines, byId.A.effectiveLines),
        nonWsChars: Object.fromEntries(['A', 'B', 'C'].map(id => [id, byId[id].nonWsChars])),
        C_vs_A_charsPct: pct(byId.C.nonWsChars, byId.A.nonWsChars),
        C_vs_B_charsPct: pct(byId.C.nonWsChars, byId.B.nonWsChars),
        formulaCopies: Object.fromEntries(['A', 'B', 'C'].map(id => [id, byId[id].formulaCopies])),
        clampCopies: Object.fromEntries(['A', 'B', 'C'].map(id => [id, byId[id].clampCopies])),
        sharedFieldCopies: Object.fromEntries(['A', 'B', 'C'].map(id => [id, byId[id].sharedFieldCopies])),
        singlePointReach: Object.fromEntries(arms.map(a => [a.id, a.maintenance.singlePointReach])),
        extensionAddedEffectiveLines: Object.fromEntries(arms.map(a => [a.id, a.maintenance.extension.addedEffectiveLines])),
        extensionValidateOk: Object.fromEntries(arms.map(a => [a.id, a.maintenance.extension.validateOk])),
      };
    })(),
  };

  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* 忽略清理失败 */ }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  if (!allValid || !allEqual || !allExpect) process.exitCode = 1;
}

main();
