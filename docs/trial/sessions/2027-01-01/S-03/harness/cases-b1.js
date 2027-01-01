// L4 读出口/视角探针（s13：赤方回合，青方 3/4/6 未暴露）
const S = 'model/system.chalk', C = 'model/content.chalkc';
const base = ['--lang', '0.4', '--system', S, '--content', C, '--save-in', 'saves/s13.json'];
module.exports = [
  // A1：7 个受约束出口缺 viewer
  ['A1-table', ['table', ...base, '--name', 'Unit', '--json']],
  ['A1-query', ['query', ...base, '--query', 'SELECT * FROM Unit', '--json']],
  ['A1-prove', ['prove', ...base, '--relation', 'Occupied', '--tuple', '[1,3]', '--json']],
  ['A1-describe', ['objects', ...base, '--kind', 'save-table', '--name', 'Unit', '--json']],
  ['A1-saveinspect', ['save', 'inspect', ...base, '--save', 'saves/s13.json', '--json']],
  ['A1-saveverify', ['save', 'verify', ...base, '--save', 'saves/s13.json', '--json']],
  ['A1-load', ['load', ...base, '--save', 'saves/s13.json', '--json']],
  // A5：validate / objects 列表 / describe 带视角
  ['A5-validate', ['validate', '--lang', '0.4', '--system', S, '--content', C, '--json']],
  ['A5-objects', ['objects', '--lang', '0.4', '--system', S, '--content', C, '--json']],
  ['A5-describe-v1', ['objects', ...base, '--kind', 'save-table', '--name', 'Unit', '--viewer', '1', '--json']],
  // A3/A4/F5：viewer 取值
  ['viewer-0', ['table', ...base, '--name', 'Unit', '--viewer', '0', '--json']],
  ['viewer-false', ['table', ...base, '--name', 'Unit', '--viewer', 'false', '--json']],
  ['viewer-1', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--json']],
  ['viewer-quoted1', ['table', ...base, '--name', 'Unit', '--viewer', '"1"', '--json']],
  ['viewer-true', ['table', ...base, '--name', 'Unit', '--viewer', 'true', '--json']],
  ['viewer-empty', ['table', ...base, '--name', 'Unit', '--viewer', '', '--json']],
  ['viewer-NaN', ['table', ...base, '--name', 'Unit', '--viewer', 'NaN', '--json']],
  ['viewer-1e999', ['table', ...base, '--name', 'Unit', '--viewer', '1e999', '--json']],
  ['viewer-99', ['table', ...base, '--name', 'Unit', '--viewer', '99', '--json']],
  ['viewer-star', ['table', ...base, '--name', 'Unit', '--viewer', '*', '--json']],
  ['viewer-2', ['table', ...base, '--name', 'Unit', '--viewer', '2', '--json']],
  ['viewer-missingvalue', ['table', ...base, '--name', 'Unit', '--viewer']],
  // C1/C2：查询与读出口裁剪
  ['C1-count', ['query', ...base, '--viewer', '1', '--query', 'SELECT COUNT(*) AS n FROM Unit', '--json']],
  ['C1-count-star', ['query', ...base, '--viewer', '*', '--query', 'SELECT COUNT(*) AS n FROM Unit', '--json']],
  ['C1-join', ['query', ...base, '--viewer', '1', '--query', 'SELECT u.id AS id, c.name AS name FROM Unit AS u JOIN Camp AS c ON u.side = c.side', '--json']],
  ['C1-where', ['query', ...base, '--viewer', '1', '--query', 'SELECT id FROM Unit WHERE side = 2', '--json']],
  ['C1-subquery', ['query', ...base, '--viewer', '1', '--query', 'SELECT id FROM Unit WHERE side IN (SELECT side FROM Camp)', '--json']],
  ['C2-filter', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--filter', '{"column":"side","op":"=","value":2}', '--json']],
  ['C2-limit1', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--limit', '1', '--json']],
  ['C2-orderby', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--order-by', 'id:desc', '--json']],
  ['C2-filter-badshape', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--filter', '{"price":{"gt":1}}', '--json']],
  ['C2-filter-unknowncol', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--filter', '{"column":"nope","op":"=","value":1}', '--json']],
  // C3：prove 隐藏/可见/裁判
  ['C3-prove-hidden-v1', ['prove', ...base, '--viewer', '1', '--relation', 'Occupied', '--tuple', '[1,3]', '--json']],
  ['C3-prove-visible-v1', ['prove', ...base, '--viewer', '1', '--relation', 'Occupied', '--tuple', '[1,2]', '--json']],
  ['C3-prove-hidden-star', ['prove', ...base, '--viewer', '*', '--relation', 'Occupied', '--tuple', '[1,3]', '--json']],
  ['C3-prove-victor-v1', ['prove', ...base, '--viewer', '1', '--relation', 'Victor', '--tuple', '[1]', '--json']],
  // C4 describe
  ['C4-describe-v2', ['objects', ...base, '--kind', 'save-table', '--name', 'Unit', '--viewer', '2', '--json']],
  // A2/F4/F6/D3：策略旗标
  ['A2-vis-no-viewer', ['table', ...base, '--name', 'Unit', '--visibility', 'adversarial/policy-ok.json', '--json']],
  ['F4-dup-viewer', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--viewer', '2', '--json']],
  ['F6-vis-outside', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visibility', '../policy-outside.json', '--json']],
  ['D3-vis-ok-v1', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visibility', 'adversarial/policy-ok.json', '--json']],
  ['D3-vis-ok-v2', ['table', ...base, '--name', 'Unit', '--viewer', '2', '--visibility', 'adversarial/policy-ok.json', '--json']],
  ['D3-vis-typo-table', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visibility', 'adversarial/policy-typo-table.json', '--json']],
  ['D3-vis-typo-col', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visibility', 'adversarial/policy-typo-col.json', '--json']],
  ['D3-vis-view', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visibility', 'adversarial/policy-view.json', '--json']],
  ['D3-vis-badjson', ['table', ...base, '--name', 'Unit', '--viewer', '1', '--visibility', 'adversarial/policy-bad.json', '--json']],
  ['L4-G2-lang03', ['table', '--lang', '0.3', '--system', S, '--content', C, '--save-in', 'saves/s13.json', '--name', 'Unit', '--viewer', '1', '--json']],
  ['L4-G2-lang02', ['validate', '--lang', '0.2', '--system', S, '--content', C, '--json']],
  ['L4-G2-lang01', ['validate', '--lang', '0.1', '--system', S, '--content', C, '--json']],
  ['F4-lang03-viewer', ['table', '--lang', '0.3', '--system', S, '--content', C, '--save-in', 'saves/s13.json', '--name', 'Unit', '--viewer', '1', '--json']],
];
