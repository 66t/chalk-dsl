'use strict';

// R4 立项基线探针（R4-0，2026-12-31）：字段块实参在 0.1 / 0.2 下的现状。
// 复跑：node docs/0.2/data/r4/rm40-probe.js > docs/0.2/data/r4/rm40-probe.txt
// 结论：0.1 与 0.2 一致——标识符实参模板通过；字段块实参 / 表体块形参均被拒（E_PARSE_EXPECTED）。
// 对应：docs/0.2/14-R4-METAPROG-CHARTER.md §1.2（今日复现表）。

const path = require('path');
const root = path.resolve(__dirname, '../../..', '..');
const src = (...p) => path.join(root, 'src', ...p);

const { loadModel } = require(src('core', 'loader.js'));
const { normalizeRel } = require(src('sema', 'modules.js'));
const lang = require(src('core', 'lang.js'));

function loadMem(source) {
  const files = { 'main.chalk': source };
  const resolver = (rel) => {
    const r = normalizeRel(rel);
    if (!Object.prototype.hasOwnProperty.call(files, r)) {
      const e = new Error(`ENOENT: ${r}`);
      e.code = 'ENOENT';
      throw e;
    }
    return { rel: r, source: files[r] };
  };
  return loadModel({
    systemFile: 'main.chalk',
    systemSource: source,
    contentSource: 'CONTENT PACK "empty" VERSION 1;\n',
    contentFile: 'content.chalkc',
    resolver,
  });
}

const cases = [
  ['A baseline: TEMPLATE T($t) TABLE $t { KEY(id) id Int }; APPLY T(X);',
    'MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END\nAPPLY T(X);\n'],
  ['B template body field block param: TABLE $t { $fields } + APPLY T(X, { id Int PRIMARY KEY, hp Int });',
    'MODULE main\nTEMPLATE T($t, $fields) BEGIN TABLE $t { $fields } END\nAPPLY T(X, { id Int PRIMARY KEY, hp Int });\n'],
  ['C field block as APPLY arg: APPLY T(X, { id Int PRIMARY KEY, hp Int });',
    'MODULE main\nTEMPLATE T($t) BEGIN TABLE $t { KEY(id) id Int }; END\nAPPLY T(X, { id Int PRIMARY KEY, hp Int });\n'],
];

const out = [];
out.push('# R4 立项基线探针（R4-0，2026-12-31）：字段块实参在 0.1 / 0.2 下的现状（loadModel 内存装载）');
out.push('# 复跑：node docs/0.2/data/r4/rm40-probe.js > docs/0.2/data/r4/rm40-probe.txt');
for (const id of ['0.1', '0.2']) {
  lang.set(id);
  out.push(`=== lang=${id} ===`);
  for (const [name, s] of cases) {
    try {
      const m = loadMem(s);
      out.push(`PASS  ${name}  => valid=${m.valid !== false}`);
    } catch (e) {
      out.push(`FAIL  ${name}  => ${e.code || '?'}  ${e.message || ''}`);
    }
  }
}
lang.reset();
process.stdout.write(out.join('\n') + '\n');
