#!/usr/bin/env node
'use strict';

/**
 * 03 M-SET 探针 runner（只读根仓库；只写 docs/0.2/data/exp03/out）
 * 用法:
 *   node scripts/audit/03-probe.js            # 跑全部 M-SET 探针，写 out/
 *   node scripts/audit/03-probe.js --id M07-rule-template
 *   node scripts/audit/03-probe.js --list
 *
 * 说明: 对 src/cli.js 发子进程（只读探针，不改仓库）；每条探针的 CLI 调用与
 * 原始信封写入 out/<id>.json；汇总写入 out/M-SET-results.{json,txt}。
 * 探针只用 0.1 现有语法；expect 仅为预注册预期（valid/error/observe），不修改结果。
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const DATA = path.join(REPO, 'docs/0.2/data/exp03');
const PROBES = path.join(DATA, 'probes');
const OUT = path.join(DATA, 'out');
const argv = process.argv.slice(2);

function flag(name, def) {
  const i = argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const q = (query) => ({ cmd: 'query', query });
const p = (relation, tuple) => ({ cmd: 'prove', relation, tuple });
const run = (command, args, expect) => ({ cmd: 'run', command, args, execute: true, seed: 1, expect });

// system/content 默认取 probes/<file>.chalk[c]；目录型探针显式给相对路径
const CASES = [
  { id: 'M01-basic', m: 'M-01', title: '表结构（TABLE / SAVE / 复合键）', file: 'M01-basic', expect: 'valid' },
  { id: 'M02-enum', m: 'M-02', title: 'ENUM 列类型 + 规则内枚举字面量', file: 'M02-enum', expect: 'valid' },
  { id: 'M02-type-decl', m: 'M-02', title: 'TYPE 声明单独通过', file: 'M02-type-decl', expect: 'valid' },
  { id: 'M02-type-column', m: 'M-02', title: 'TYPE 名字作列类型', file: 'M02-type-column', expect: 'observe',
    steps: [q('SELECT p.id AS id, p.amount AS amount FROM Price AS p')] },
  { id: 'M03-op-command', m: 'M-03', title: 'OPERATION + COMMAND 声明与执行', file: 'M03-op-command', expect: 'valid',
    steps: [run('buy', { w: 1, it: 1 }, 'ok')] },
  { id: 'M03-command-body', m: 'M-03', title: 'COMMAND 带执行体', file: 'M03-command-body', expect: 'error' },
  { id: 'M04-rules', m: 'M-04', title: '普通 RULE 形状', file: 'M04-rules', expect: 'valid' },
  { id: 'M04-input-pred', m: 'M-04', title: '输入参数谓词 CanPlace(id,px,py)', file: 'M04-input-pred', expect: 'error' },
  { id: 'M04-input-call', m: 'M-04', title: '体原子内以常量调用规则', file: 'M04-input-call', expect: 'observe',
    steps: [p('Probe', [1]), p('Probe', [2])] },
  { id: 'M04-input-var', m: 'M-04', title: '体原子内以变量作实参调用规则（连接）', file: 'M04-input-var', expect: 'observe' },
  { id: 'M05-template-export', m: 'M-05', title: '跨模块导出模板并 APPLY', system: 'M05-template-export/main.chalk', content: 'M05-template-export/main.chalkc', expect: 'valid' },
  { id: 'M05-cross-ref', m: 'M-05', title: '跨模块直接引用非模板声明', system: 'M05-cross-ref/main.chalk', content: 'M05-cross-ref/main.chalkc', expect: 'observe' },
  { id: 'M05-dup-template', m: 'M-05', title: '跨模块模板名重复', system: 'M05-dup-template/main.chalk', content: 'M05-dup-template/main.chalkc', expect: 'error' },
  { id: 'M06-template-basic', m: 'M-06', title: '模板生成表/规则/视图 + 嵌套 APPLY + 卫生', file: 'M06-template-basic', expect: 'valid' },
  { id: 'M06-cycle', m: 'M-06', title: '模板环展开', file: 'M06-cycle', expect: 'error' },
  { id: 'M06-depth17', m: 'M-06', title: '嵌套展开 17 层', file: 'M06-depth17', expect: 'error' },
  { id: 'M06-body201', m: 'M-06', title: '模板体 201 条语句', file: 'M06-body201', expect: 'error' },
  { id: 'M07-rule-template', m: 'M-07', title: '规则模板生成整条 RULE', file: 'M07-rule-template', expect: 'valid' },
  { id: 'M07-fragment-string', m: 'M-07', title: '条件片段（字符串）作实参', file: 'M07-fragment-string', expect: 'error' },
  { id: 'M07-fragment-expr', m: 'M-07', title: '条件表达式（price > 0）作实参', file: 'M07-fragment-expr', expect: 'error' },
  { id: 'M08-type-table-template', m: 'M-08', title: '模板生成 ENUM / TYPE / TABLE', file: 'M08-type-table-template', expect: 'valid' },
  { id: 'M08-generated-enum-ref', m: 'M-08', title: '卫生改名后的生成枚举值能否被内容包引用', file: 'M08-generated-enum-ref', expect: 'observe',
    steps: [q('SELECT d.id AS id, d.mode AS mode FROM Device AS d')] },
  { id: 'M08-extend-table', m: 'M-08', title: '重声明同名 TABLE 以追加字段', file: 'M08-extend-table', expect: 'error' },
  { id: 'M09-args', m: 'M-09', title: '实参种类（标识符/整数/枚举/负数）', file: 'M09-args', expect: 'valid' },
  { id: 'M09-fragment-block', m: 'M-09', title: '字段块（price Int）作实参', file: 'M09-fragment-block', expect: 'error' },
  { id: 'M10-unrolled', m: 'M-10', title: '多个 APPLY 手工展开同类规则', file: 'M10-unrolled', expect: 'valid' },
  { id: 'M10-cond-gen', m: 'M-10', title: '模板体内 IF 条件生成', file: 'M10-cond-gen', expect: 'error' },
  { id: 'M11-macro', m: 'M-11', title: '用户自定义 MACRO', file: 'M11-macro', expect: 'error' },
  { id: 'M11-if-then', m: 'M-11', title: '规则体内 IF ... THEN 表层写法', file: 'M11-if-then', expect: 'error' },
  { id: 'M12-identify', m: 'M-12', title: '模板产物被查询/规则/约束/操作/命令/宿主识别', file: 'M12-identify', expect: 'valid',
    steps: [
      q('SELECT s.owner AS owner, s.amount AS amount FROM Stash AS s'),
      q('SELECT v.owner AS owner, v.amount AS amount FROM StashView AS v'),
      p('StashRow', [1, 50]),
      run('CmdPut', { who: 1, v: 60 }, 'ok'),
      run('CmdPut', { who: 1, v: -100 }, 'error'),
    ] },
];

if (argv.includes('--list')) {
  for (const c of CASES) console.log(c.id, '-', c.m, c.title);
  process.exit(0);
}

const onlyId = flag('id', null);
const selected = onlyId ? CASES.filter(c => c.id === onlyId) : CASES;
if (!selected.length) {
  console.error('unknown probe id: ' + onlyId);
  process.exit(2);
}

fs.mkdirSync(OUT, { recursive: true });

function resolveFile(c, kind) {
  if (kind === 'system') return path.join(PROBES, c.system || (c.file + '.chalk'));
  return path.join(PROBES, c.content || (c.file + '.chalkc'));
}

function runCli(cliArgs) {
  const r = spawnSync(process.execPath, [path.join(REPO, 'src/cli.js'), ...cliArgs, '--json'], {
    cwd: REPO, encoding: 'utf8', timeout: 60000,
  });
  let envelope = null;
  try { envelope = JSON.parse(r.stdout); } catch (e) { /* 非 JSON 输出保留原文 */ }
  return {
    argv: cliArgs,
    exit: r.status,
    envelope,
    raw: envelope ? undefined : String(r.stdout || '').slice(0, 4000),
    stderr: String(r.stderr || '').trim().slice(0, 2000),
  };
}

function buildStep(cliArgs, step) {
  const sys = cliArgs.system;
  const cont = cliArgs.content;
  if (step === 'validate' || step.cmd === 'validate') {
    return ['validate', '--system', sys, '--content', cont];
  }
  if (step.cmd === 'query') {
    return ['query', '--system', sys, '--content', cont, '--query', step.query, '--seed', '1'];
  }
  if (step.cmd === 'prove') {
    return ['prove', '--system', sys, '--content', cont, '--relation', step.relation, '--tuple', JSON.stringify(step.tuple), '--seed', '1'];
  }
  if (step.cmd === 'run') {
    return ['run', '--system', sys, '--content', cont, '--command', step.command, '--args', JSON.stringify(step.args),
      step.execute ? '--execute' : '--dry-run', '--seed', String(step.seed || 1)];
  }
  throw new Error('unknown step: ' + JSON.stringify(step));
}

function summarizeStep(step, res) {
  const env = res.envelope || {};
  const d = env.data || {};
  if (res._kind === 'validate') {
    const diags = (d.diagnostics || []).map(x => ({ code: x.code, message: x.message, file: x.file, line: x.line, col: x.col, phase: x.phase }));
    return {
      cmd: 'validate',
      ok: env.ok === true,
      valid: d.valid === true,
      code: env.code || null,
      message: env.message || null,
      phase: env.phase || null,
      summary: d.summary || null,
      diagnostics: diags,
      exit: res.exit,
    };
  }
  if (step.cmd === 'query') {
    return {
      cmd: 'query',
      ok: env.ok === true,
      code: env.code || null,
      message: env.message || null,
      columns: d.columns || null,
      rows: d.rows || null,
      rowCount: d.rowCount == null ? null : d.rowCount,
      exit: res.exit,
    };
  }
  if (step.cmd === 'prove') {
    return {
      cmd: 'prove',
      ok: env.ok === true,
      code: env.code || null,
      message: env.message || null,
      proven: d.proven === true,
      proofs: d.proofs ? d.proofs.length : null,
      data: env.ok ? { proven: d.proven, count: d.count == null ? null : d.count } : d,
      exit: res.exit,
    };
  }
  if (step.cmd === 'run') {
    const result = d.result || null;
    return {
      cmd: 'run',
      command: step.command,
      args: step.args,
      ok: env.ok === true,
      code: env.code || null,
      message: env.message || null,
      phase: env.phase || null,
      diff: result ? result.diff : null,
      revisionBefore: result ? result.revisionBefore : null,
      revisionAfter: result ? result.revisionAfter : null,
      diagnostics: (d.diagnostics || []).map(x => ({ code: x.code, message: x.message })),
      exit: res.exit,
    };
  }
  return { cmd: step.cmd, ok: env.ok === true, code: env.code || null, message: env.message || null, exit: res.exit };
}

function classify(expect, steps) {
  if (expect === 'observe') return null;
  const v = steps[0];
  const valid = v.cmd === 'validate' && v.ok === true && v.valid === true;
  return expect === 'valid' ? valid : !valid;
}

const results = [];
for (const c of selected) {
  const system = resolveFile(c, 'system');
  const content = resolveFile(c, 'content');
  const stepsIn = ['validate', ...(c.steps || [])];
  const raw = [];
  const stepsOut = [];
  for (const step of stepsIn) {
    const cliArgs = buildStep({ system, content }, step);
    const res = runCli(cliArgs);
    res._kind = step === 'validate' ? 'validate' : step.cmd;
    const s = summarizeStep(step, res);
    stepsOut.push(s);
    raw.push({ argv: [path.relative(REPO, system), ...cliArgs.slice(3)], exit: res.exit, ok: res.envelope ? res.envelope.ok : null, envelope: res.envelope, raw: res.raw, stderr: res.stderr });
  }
  const actualKind = stepsOut[0].ok && stepsOut[0].valid ? 'valid' : 'error';
  const first = stepsOut[0];
  const entry = {
    id: c.id,
    m: c.m,
    title: c.title,
    expect: c.expect,
    actual: {
      kind: actualKind,
      code: first.code || first.phase || null,
      diagCode: first.diagnostics && first.diagnostics[0] ? first.diagnostics[0].code : null,
      message: first.message || (first.diagnostics && first.diagnostics[0] ? first.diagnostics[0].message : null) || null,
    },
    match: classify(c.expect, stepsOut),
    steps: stepsOut,
  };
  results.push(entry);
  fs.writeFileSync(path.join(OUT, c.id + '.json'), JSON.stringify({ probe: { id: c.id, m: c.m, title: c.title, expect: c.expect }, raw }, null, 2) + '\n');
  const flagTxt = entry.match === true ? 'MATCH' : entry.match === false ? 'MISMATCH' : 'OBSERVE';
  console.log(`${flagTxt.padEnd(8)} ${c.id.padEnd(24)} ${actualKind.padEnd(7)} ${entry.actual.diagCode || entry.actual.code || ''}`);
  for (const s of stepsOut.slice(1)) {
    console.log(`         step ${s.cmd}${s.command ? ' ' + s.command : ''}: ok=${s.ok} code=${s.code || '-'} ${s.rowCount != null ? 'rows=' + s.rowCount : ''}${s.proven != null ? 'proven=' + s.proven : ''}`);
  }
}

fs.writeFileSync(path.join(OUT, 'M-SET-results.json'), JSON.stringify({ when: new Date().toISOString(), results }, null, 2) + '\n');

const lines = [];
for (const r of results) {
  const a = r.actual;
  lines.push(`${r.id}\t${r.m}\t${r.expect}\t${a.kind}\t${a.diagCode || a.code || '-'}\t${r.match === true ? 'match' : r.match === false ? 'MISMATCH' : 'observe'}\t${a.message || ''}`);
}
fs.writeFileSync(path.join(OUT, 'M-SET-results.txt'), ['id\tm\texpect\tactual\tcode\tmatch\tmessage', ...lines].join('\n') + '\n');

const mismatches = results.filter(r => r.match === false);
console.log(`\nM-SET probes: ${results.length}; match=${results.filter(r => r.match === true).length}; mismatch=${mismatches.length}; observe=${results.filter(r => r.match === null).length}`);
if (mismatches.length) console.log('mismatches: ' + mismatches.map(r => r.id).join(', '));
