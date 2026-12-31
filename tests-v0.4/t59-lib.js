'use strict';

// T-59 L2 标准库（lib/，R6 / RM-62）用例（2026-12-31）。
//   T-59-01 0.4 正例（geo + grid）：四个库模块经 别名.模板名 限定 APPLY + 字段块生成表/规则；
//           生成表结构（Cell 4 列、Turn 4 列、Log 4 列、Wallet 3 列）与 Near 四方向并集；StepRule/WalletRule 查询
//   T-59-02 结算与版本边界（stage + resources）：pay 成功写回 Wallet.amount；负向不可用（kind=unavailable）；
//           0.3 对同一文件报限定模板名版本门控 E_PARSE_EXPECTED（含需要语言版本 0.4）
//   T-59-03 约定与记录同步：lib/<topic>.chalk / 显式 IMPORT AS / vendored 约定文档在位；0 新错误码/保留字/Host 方法；
//           0.4 规范 S-16/A.16、DEC-29、RELEASE-NOTES、ROADMAP RM-62、本 README 在位；卷 B 逐字相等

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { ROOT, runCli } = require('./lib/harness');

const src = (...p) => path.join(ROOT, 'src', ...p);
const lang = require(src('core', 'lang.js'));
const { loadModel, modelSummary } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const { API_VERSION, METHODS } = require(src('host', 'api.js'));

const FIX = 'tests-v0.4/fixtures/t59';
const APP = `${FIX}/app.chalk`;
const APP_C = `${FIX}/app.chalkc`;
const EMPTY_C = `${FIX}/empty.chalkc`;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function cliJson(r, what) {
  assert.ok(r.json, `${what}: CLI 输出不是 JSON（status=${r.status}）: ${(r.stdout + r.stderr).slice(0, 200)}`);
  return r.json;
}
function loadDisk(entryRel, contentRel) {
  return loadModel({
    systemFile: entryRel,
    systemSource: read(entryRel),
    contentSource: contentRel ? read(contentRel) : undefined,
    contentFile: 'content.chalkc',
    resolver: (rel) => ({ rel: normalizeRel(rel), source: read(normalizeRel(rel)) }),
  });
}
function query(langEnv, q, contentRel = APP_C) {
  return cliJson(runCli(['query', '--system', APP, '--content', contentRel, '--query', q, '--json'], { lang: langEnv }), `query ${q}`);
}
function runCmd(cmd, args, rid, extra = ['--execute', '--expected-revision', '0', '--request-id', rid]) {
  return cliJson(runCli(['run', '--system', APP, '--content', APP_C, '--command', cmd, '--args', JSON.stringify(args)].concat(extra, ['--json']), { lang: '0.4' }), `run ${cmd}`);
}

const TESTS = [];
function t(id, title, fn) { TESTS.push({ id, title, fn }); }

t('T-59-01/library-geo-grid', '0.4 正例：lib geo/grid 模块经限定 APPLY + 字段块生成偏移表/日志/格子/邻接规则并被查询识别', () => {
  lang.reset(); lang.set('0.4');
  let model;
  try { model = loadDisk(APP, APP_C); } finally { lang.reset(); }
  const s = modelSummary(model);
  assert.strictEqual(s.languageVersion, '0.4');
  assert.strictEqual(s.tables.static, 1, 'Step 静态表（MoveTemplate）');
  assert.strictEqual(s.tables.save, 4, 'Cell/Log/Turn/Wallet 四张存档表（含字段块注入）');
  assert.strictEqual(model.templateCount, 8, '库模板声明数 8（geo 2 + grid 2 + stage 1 + resources 3）');

  const cols = (name) => model.tables[name].columns.map(c => `${c.name}:${c.type}`).join(',');
  assert.strictEqual(cols('Cell'), 'x:Int,y:Int,state:CellState,mine:Bool', '字段块按书写顺序拼入列');
  assert.strictEqual(cols('Turn'), 'id:Int,phase:String,round:Int,owner:Int');
  assert.strictEqual(cols('Log'), 'seq:Int,actor:Int,px:Int,py:Int');
  assert.strictEqual(cols('Wallet'), 'owner:Int,kind:String,amount:Int');
  assert.strictEqual(model.tables.Step.keyColumns.join(','), 'kind,dx,dy', 'MoveTemplate 复合键 kind/dx/dy');
  assert.strictEqual(model.rules.filter(r => r.name === 'Near').length, 4, '四方向 AdjacentTemplate 生成 4 条同名规则并集');

  const v = cliJson(runCli(['validate', '--system', APP, '--content', APP_C, '--json'], { lang: '0.4' }), 'validate t59');
  assert.strictEqual(v.ok, true, `validate 应通过: ${v.code || ''} ${v.message || ''}`);
  assert.strictEqual(v.data.summary.tables.static, 1);
  assert.strictEqual(v.data.summary.tables.save, 4);

  assert.deepStrictEqual(query('0.4', 'SELECT * FROM Near ORDER BY x, y, nx, ny').data.rows,
    [[0, 0, 0, 1], [0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]]);
  assert.deepStrictEqual(query('0.4', 'SELECT * FROM StepRule ORDER BY kind, dx, dy').data.rows,
    [['rook', 0, 1], ['rook', 1, 0]]);
  assert.deepStrictEqual(query('0.4', 'SELECT * FROM WalletRule ORDER BY kind').data.rows,
    [[1, 'gem', 2], [1, 'gold', 10]]);
});

t('T-59-02/settle-boundary', 'stage/resources：pay 成功写回 amount、不足不可用；0.3 对限定 APPLY 报版本门控', () => {
  // 不足：UNAVAILABLE（kind=unavailable）
  const neg = runCmd('pay', { owner: 1, kind: 'gold', delta: -50 }, 'p-neg');
  assert.strictEqual(neg.ok, false);
  assert.strictEqual(neg.kind, 'unavailable', `应为 unavailable，实际 ${neg.kind} / ${neg.code}`);

  // 成功写回：Wallet.gold 10 → 5
  const ok = runCmd('pay', { owner: 1, kind: 'gold', delta: -5 }, 'p-ok');
  assert.strictEqual(ok.ok, true, `pay(-5) 应提交: ${ok.code || ''} ${ok.message || ''}`);
  const d = ok.data.result.diff;
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].table, 'Wallet');
  assert.deepStrictEqual(d[0].changed[0].key, [1, 'gold']);
  assert.strictEqual(d[0].changed[0].before[2], 10);
  assert.strictEqual(d[0].changed[0].after[2], 5);
  assert.strictEqual(d[0].changed[0].changes[0].column, 'amount');

  // 0.3：限定模板名（别名.模板名）版本门控
  const old = cliJson(runCli(['validate', '--system', APP, '--content', APP_C, '--json'], { lang: '0.3' }), '0.3 validate');
  assert.strictEqual(old.ok, false);
  assert.strictEqual(old.code, 'E_PARSE_EXPECTED');
  assert.ok(/需要语言版本 0\.4/.test(old.message || ''), old.message);
  assert.ok(/限定模板名/.test(old.message || ''), old.message);
  // 0.4 validate 通过（空内容包：存档表可无初值，仅校验声明面）
  const v = cliJson(runCli(['validate', '--system', APP, '--content', EMPTY_C, '--json'], { lang: '0.4' }), '0.4 validate empty');
  assert.strictEqual(v.ok, true, `空内容包 validate 应通过: ${v.code || ''} ${v.message || ''}`);
});

t('T-59-03/convention-docs', '标准库约定与记录同步：lib/README、四主题文件、0.4 规范 S-16/A.16、DEC-29、发布说明、RM-62、README；卷 B 逐字相等', () => {
  assert.strictEqual(API_VERSION, '1.0');
  assert.strictEqual(METHODS.length, 21);
  const codes = read('docs/ERROR-CODES.md').split(/\r?\n/).filter(l => /^\| `E_[A-Z0-9_]+` \|/.test(l));
  assert.strictEqual(codes.length, 104);
  lang.reset(); lang.set('0.4');
  assert.deepStrictEqual(lang.reserved(), ['IF', 'ELSE', 'VIEWER']);
  lang.reset();

  for (const f of ['lib/geo.chalk', 'lib/grid.chalk', 'lib/stage.chalk', 'lib/resources.chalk', 'lib/README.md']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `缺少 ${f}`);
  }
  for (const f of ['geo.chalk', 'grid.chalk', 'stage.chalk', 'resources.chalk']) {
    const text = read(`lib/${f}`);
    assert.ok(/^MODULE /m.test(text) && /^EXPORT /m.test(text), `lib/${f} 应为带 EXPORT 的模块`);
    assert.ok(/^TEMPLATE /m.test(text), `lib/${f} 应导出模板`);
  }
  const lr = read('lib/README.md');
  for (const s of ['lib/<topic>.chalk', 'IMPORT', 'vendored', 'geo.chalk', 'grid.chalk', 'stage.chalk', 'resources.chalk']) {
    assert.ok(lr.includes(s), `lib/README.md 应含 ${s}`);
  }
  const pkg = read('scripts/package-release-03.js');
  assert.ok(/'lib'/.test(pkg), '0.3 发布包白名单应纳入 lib');

  const spec = read('docs/spec/CHALK-SPEC-v0.4.md');
  for (const s of ['S-16-01', '## A.16', 'T-59', 'lib/<topic>.chalk']) assert.ok(spec.includes(s), `CHALK-SPEC-v0.4.md 应含 ${s}`);
  const dec = read('docs/0.2/11-DECISIONS.md');
  for (const s of ['DEC-29', 'RM-62', 'T-59']) assert.ok(dec.includes(s), `11-DECISIONS.md 应含 ${s}`);
  const rn = read('docs/RELEASE-NOTES-v0.4.md');
  for (const s of ['RM-62', 'T-59', 'lib/geo.chalk', '标准库']) assert.ok(rn.includes(s), `RELEASE-NOTES-v0.4.md 应含 ${s}`);
  const rm = read('docs/0.2/10-ROADMAP.md');
  assert.ok(rm.includes('RM-62') && /S-16|标准库/.test(rm) && rm.includes('T-59'), 'ROADMAP 应更新 RM-62');
  assert.ok(read('tests-v0.4/README.md').includes('T-59'), 'tests-v0.4/README.md 应列 T-59');

  const norm = (s) => s.replace(/\r\n/g, '\n');
  const specN = norm(spec);
  const v03N = norm(read('docs/spec/CHALK-SPEC-v0.3.md'));
  const B = '<!-- BEGIN SPEC-V0.3 VERBATIM -->';
  const E = '<!-- END SPEC-V0.3 VERBATIM -->';
  const i0 = specN.indexOf(B + '\n');
  const i1 = specN.indexOf('\n' + E, i0);
  const body = specN.slice(i0 + B.length + 1, i1 + 1);
  assert.strictEqual(body, v03N, '0.4 卷 B 必须与 CHALK-SPEC-v0.3.md 逐字相等');
});

function run() {
  const results = [];
  for (const tc of TESTS) {
    lang.reset();
    try {
      tc.fn();
      results.push({ id: tc.id, title: tc.title, ok: true });
    } catch (e) {
      results.push({ id: tc.id, title: tc.title, ok: false, detail: String(e && e.message || e).slice(0, 400) });
    } finally {
      lang.reset();
    }
  }
  return results;
}

module.exports = { run };
