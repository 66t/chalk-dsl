/* CHALK v1.0 M1 acceptance suite — no external dependencies. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { tokenize } = require('../src/chalk/lexer');
const { parseSystem, parseContent } = require('../src/chalk/parser');
const { analyzeSystem } = require('../src/chalk/analyzer');
const { compile } = require('../src/chalk/compiler');
const { Runtime } = require('../src/chalk/runtime');
const { executeCommand, formatProof } = require('../src/chalk/terminal');
const save = require('../src/chalk/save');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
function build(sysSrc, contentSrc, opts = {}) {
  const sysAst = parseSystem(sysSrc, 'test.chalk');
  const cAst = contentSrc ? parseContent(contentSrc, 'test.chalkc') : null;
  const analysis = analyzeSystem(sysAst, cAst);
  const ir = analysis.ok ? compile(sysAst, analysis) : null;
  return { sysAst, cAst, analysis, ir, runtime: ir ? new Runtime(ir, { seed: opts.seed || 1, content: analysis.content }) : null };
}
function loadMud(seed) {
  return build(
    fs.readFileSync(path.join(ROOT, 'examples/mud/system.chalk'), 'utf8'),
    fs.readFileSync(path.join(ROOT, 'examples/mud/world.chalkc'), 'utf8'),
    { seed }
  );
}
function loadCard(seed) {
  return build(
    fs.readFileSync(path.join(ROOT, 'examples/card/system.chalk'), 'utf8'),
    fs.readFileSync(path.join(ROOT, 'examples/card/duel.chalkc'), 'utf8'),
    { seed }
  );
}

const base = 'GAME T.\nTYPE P.\nRELATION p(P).\nRELATION e_int(P, Int).\nRELATION e_str(P, String).\nRELATION v_int(P, Int).\nRELATION v_str(P, String).\nRELATION bad(P).\nRELATION out(P).\n';
const expectCode = (sys, content, code) => {
  const res = build(sys, content);
  assert.ok(!res.analysis.ok, '期望编译失败：' + code);
  assert.ok(res.analysis.diagnostics.some(d => d.code === code),
    `期望 ${code}，实际 ${res.analysis.diagnostics.map(d => d.code).join(',')}`);
};

console.log('\n=== 1. Lexer / Parser / AST ===');
test('Token 带行列与类型，注释被忽略', () => {
  const toks = tokenize('# note\nGAME Demo.\nRULE r(?x) :- p(?x).\n', 't');
  assert.strictEqual(toks[0].value, 'GAME');
  assert.strictEqual(toks[0].line, 2);
  assert.strictEqual(toks.find(t => t.type === 'var').value, 'x');
});
test('AST 为结构化语法树，非配置字典', () => {
  const { sysAst } = loadMud();
  assert.strictEqual(sysAst.kind, 'System');
  assert.strictEqual(sysAst.name, 'MudWorld');
  const rule = sysAst.decls.find(d => d.kind === 'RuleDecl' && d.name === 'can_go');
  assert.strictEqual(rule.head.kind, 'Atom');
  assert.strictEqual(rule.body[2].kind, 'Neg');
});
test('命名规则与同头多规则可解析', () => {
  const { ir } = loadMud();
  assert.ok(ir.rules.some(r => r.name === 'reachable_base'));
  assert.ok(ir.rules.some(r => r.name === 'reachable_step'));
});

console.log('\n=== 2. Semantic Analyzer 错误码 ===');
test('E_UNDEFINED 未声明关系', () => expectCode(base + 'RULE bad(?x) :- p(?x), ghost(?x).\n', null, 'E_UNDEFINED'));
test('E_ARITY 参数个数不符', () => expectCode(base + 'RULE bad(?x) :- p(?x, ?x).\n', null, 'E_ARITY'));
test('E_TYPE_MISMATCH 字面量类型不符', () => expectCode(base + 'RULE bad(?x) :- e_int(?x, "str").\n', null, 'E_TYPE_MISMATCH'));
test('E_VAR_TYPE 变量类型冲突', () => expectCode(base + 'RULE bad(?x) :- v_int(?p, ?x), v_str(?p, ?x).\n', null, 'E_VAR_TYPE'));
test('E_UNBOUND 规则头变量未绑定', () => expectCode(base + 'RULE bad(?x) :- e_int(?y, 1).\n', null, 'E_UNBOUND'));
test('E_UNSTRATIFIED 否定环', () => expectCode(
  base + 'RELATION a(P). RELATION b(P).\nRULE a(?x) :- p(?x), not b(?x).\nRULE b(?x) :- p(?x), not a(?x).\n',
  null, 'E_UNSTRATIFIED'));
test('E_UNBOUNDED_ARITH 递归算术构造', () => expectCode(
  base + 'RELATION next(P, Int). RELATION step(P, Int).\nRULE step_base step(?x, ?y) :- next(?x, ?y).\nRULE step_rec step(?x, ?y) :- step(?x, ?z), ?y = ?z + 1.\n',
  null, 'E_UNBOUNDED_ARITH'));
test('系统文件禁止 FACT（E_PARSE）', () => {
  assert.throws(() => parseSystem(base + 'FACT p(a).\n', 't'), /不允许 FACT/);
});
test('E_FUNC_SET set 只能用于 FUNCTIONAL', () => expectCode(
  base + 'PHASE s. ALLOWED act.\nACTION act(?x: P). REQUIRES p(?x). EFFECTS set e_int(?x, 1).\n',
  null, 'E_FUNC_SET'));
test('E_RANDOM_POSITION ROLL 只能用于 ACTION WHERE', () => expectCode(
  base + 'PHASE s. ALLOWED act.\nACTION act(?x: P). REQUIRES p(?x), ROLL ?r = d20. EFFECTS add e_int(?x, ?r).\n',
  null, 'E_RANDOM_POSITION'));
test('E_CONTENT_RULE 内容包禁止规则', () => {
  assert.throws(() => parseContent('CONTENT PACK "x" VERSION 1.\nFACT p(a).\nRULE r(?x) :- p(?x).\nEND.\n', 'c'), /只允许 FACT/);
});
test('E_CONTENT_TYPE 内容类型错误', () => expectCode(
  base, 'CONTENT PACK "c" VERSION 1.\nFACT e_int(a, "not-int").\nEND.\n', 'E_CONTENT_TYPE'));
test('E_CONTENT_FUNC 内容功能冲突', () => expectCode(
  'GAME F.\nTYPE P.\nFUNCTIONAL e_int(P, Int).\n',
  'CONTENT PACK "c" VERSION 1.\nFACT e_int(a, 1).\nFACT e_int(a, 2).\nEND.\n', 'E_CONTENT_FUNC'));

console.log('\n=== 3. IR / 分层求值 / 证明树 ===');
test('IR 含分层计划与依赖图', () => {
  const { ir } = loadMud();
  assert.ok(ir.strata.length >= 2);
  assert.ok(ir.depGraph.ruleToRules['reachable_base'].includes('reachable_step'));
});
test('规则书写顺序不影响最小不动点', () => {
  const head = 'GAME Order.\nTYPE P.\nRELATION edge(P, P).\nRELATION reach(P, P).\nRELATION p(P).\n';
  const rb = 'RULE rb reach(?x, ?y) :- edge(?x, ?y).\n';
  const rs = 'RULE rs reach(?x, ?z) :- reach(?x, ?y), edge(?y, ?z).\n';
  const content = 'CONTENT PACK "c" VERSION 1.\nFACT edge(a, b).\nFACT edge(b, c).\nFACT edge(c, d).\nEND.\n';
  const ra = build(head + rb + rs, content).runtime, rbRt = build(head + rs + rb, content).runtime;
  assert.strictEqual(ra.query('reach').length, 6);
  assert.deepStrictEqual(ra.facts.keys(), rbRt.facts.keys());
});
test('分层否定与聚合求值正确', () => {
  const { runtime } = loadMud();
  assert.strictEqual(runtime.query('can_go', { 1: 'north' }).length, 1);
  assert.strictEqual(runtime.query('can_go', { 1: 'west' }).length, 0);
  assert.strictEqual(runtime.query('room_item_count', { 0: 'garden' })[0][1], 1);
  assert.strictEqual(runtime.query('reachable', { 0: 'hall', 1: 'vault' }).length, 1);
});
test('证明树回溯到规则与内容事实', () => {
  const { runtime } = loadMud();
  const proof = runtime.prove('reachable', ['hall', 'vault']);
  assert.ok(proof);
  assert.ok(proof.source.startsWith('RULE'));
  const s = formatProof(proof);
  assert.ok(s.includes('EDB') && s.includes('reachable('));
});

console.log('\n=== 4. 动作事务 / 约束 / 阶段 / 解释 ===');
test('MUD 移动改变事实并产生事件 diff', () => {
  const { runtime } = loadMud();
  const r = runtime.execute('move', { c: 'hero', d: 'north' });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(runtime.query('at'), [['hero', 'garden']]);
  assert.ok(r.diff.some(d => d.op === '+' && d.fact.includes('visited')));
});
test('REQUIRES 不满足时不可用且零副作用', () => {
  const { runtime } = loadMud();
  const before = runtime.facts.keys();
  const r = runtime.execute('move', { c: 'hero', d: 'west' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'UNAVAILABLE');
  assert.deepStrictEqual(runtime.facts.keys(), before);
  assert.strictEqual(runtime.rngState, 1);
});
test('explainUnavailable 指出失败目标', () => {
  const { runtime } = loadMud();
  const x = runtime.explainUnavailable('move', { c: 'hero', d: 'west' });
  assert.strictEqual(x.reason, 'UNAVAILABLE');
  assert.strictEqual(x.failedGoal.kind, 'Neg');
});
test('PHASE ALLOWED 与 ADVANCE 生效', () => {
  const { runtime } = loadMud();
  runtime.execute('move', { c: 'hero', d: 'west' });
  runtime.execute('move', { c: 'hero', d: 'north' });
  runtime.execute('take', { c: 'hero', item: 'key' });
  assert.deepStrictEqual(runtime.query('carries'), [['hero', 'key']]);
  const r = runtime.execute('move', { c: 'hero', d: 'east' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(runtime.phase, 'victory');
  assert.strictEqual(runtime.execute('move', { c: 'hero', d: 'west' }).reason, 'PHASE_NOT_ALLOWED');
});
test('CONSTRAINT 违反导致事务整体回滚', () => {
  const sys = 'GAME C.\nTYPE P. TYPE Phase.\nFUNCTIONAL mana(P, Int).\nRELATION p(P).\nRELATION phase_state(Phase).\n' +
    'CONSTRAINT mana_non_negative :- mana(?p, ?m), ?m < 0.\n' +
    'PHASE s. ALLOWED spend.\n' +
    'ACTION spend(?x: P). REQUIRES mana(?x, ?m). WHERE ?nm = ?m - 10. EFFECTS set mana(?x, ?nm).\n';
  const content = 'CONTENT PACK "c" VERSION 1.\nFACT p(a).\nFACT mana(a, 3).\nFACT phase_state(s).\nEND.\n';
  const { runtime } = build(sys, content);
  const before = runtime.facts.keys();
  const r = runtime.execute('spend', { x: 'a' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'E_INVARIANT');
  assert.strictEqual(r.constraint, 'mana_non_negative');
  assert.deepStrictEqual(runtime.facts.keys(), before);
});
test('FUNCTIONAL 冲突回滚且不污染状态', () => {
  const sys = 'GAME F.\nTYPE P. TYPE Phase.\nFUNCTIONAL score(P, Int).\nRELATION p(P).\nRELATION phase_state(Phase).\n' +
    'PHASE s. ALLOWED bad.\n' +
    'ACTION bad(?x: P). REQUIRES p(?x). EFFECTS add score(?x, 1), add score(?x, 2).\n';
  const content = 'CONTENT PACK "c" VERSION 1.\nFACT p(a).\nFACT phase_state(s).\nEND.\n';
  const { runtime } = build(sys, content);
  const before = runtime.facts.keys();
  const r = runtime.execute('bad', { x: 'a' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'E_FUNCTIONAL_CONFLICT');
  assert.deepStrictEqual(runtime.facts.keys(), before);
});

console.log('\n=== 5. 随机 / 重放 / 内容契约 / 终端 ===');
test('ROLL 确定性并由种子控制，重放逐事实一致', () => {
  const r1 = loadCard(42).runtime, r2 = loadCard(42).runtime;
  const a = r1.execute('play_card', { p: 'p1', c: 'strike' });
  const b = r2.execute('play_card', { p: 'p1', c: 'strike' });
  assert.strictEqual(a.ok, true);
  assert.deepStrictEqual(a.draws, b.draws);
  assert.deepStrictEqual(r1.facts.keys(), r2.facts.keys());
  const rep = r1.replay();
  assert.strictEqual(rep.ok, true);
  assert.strictEqual(rep.steps, 1);
});
test('内容包替换不改规则即改变游戏事实', () => {
  const sys = fs.readFileSync(path.join(ROOT, 'examples/card/system.chalk'), 'utf8');
  const content = 'CONTENT PACK "alt" VERSION 1.\nFACT player(p1).\nFACT mana(p1, 9).\nFACT enemy_hp(duel, 99).\n' +
    'FACT in_hand(p1, strike).\nFACT card_cost(strike, 1).\nFACT card_power(strike, 4).\nFACT phase_state(duel).\nEND.\n';
  const rt = build(sys, content, { seed: 7 }).runtime;
  assert.strictEqual(rt.query('enemy_hp')[0][1], 99);
  const r = rt.execute('play_card', { p: 'p1', c: 'strike' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(rt.query('enemy_hp')[0][1], 95);
});
test('终端命令通过 COMMAND 声明映射到动作', () => {
  const { runtime } = loadMud();
  const r = executeCommand(runtime, 'go north', { self: 'hero' });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(runtime.query('at'), [['hero', 'garden']]);
  const t = executeCommand(runtime, 'take key', { self: 'hero' });
  assert.strictEqual(t.ok, true);
  assert.strictEqual(executeCommand(runtime, 'fly moon').reason, 'E_UNKNOWN_COMMAND');
});

console.log('\n=== 6. 跨类型最小切片（同一编译器 + Runtime） ===');
test('宝可梦式：属性克制 + 伤害公式 + 证明树', () => {
  const sys = `GAME PokemonSystem.
TYPE Pokemon. TYPE Move. TYPE Phase.
ENUM Type { electric, water, ground }.
PROPERTY Pokemon.level : Int DEFAULT 1 MIN 1 MAX 100.
PROPERTY Pokemon.cur_hp : Int MIN 0.
RELATION species(Pokemon, String).
RELATION has_type(Pokemon, Type).
RELATION base_attack(String, Int).
RELATION base_defense(String, Int).
RELATION move_power(Move, Int).
RELATION move_type(Move, Type).
RELATION type_chart(Type, Type, Float).
RELATION knows(Pokemon, Move).
FUNCTIONAL pp(Pokemon, Move, Int).
RELATION phase_state(Phase).
RELATION attack_stat(Pokemon, Int).
RELATION defense_stat(Pokemon, Int).
RELATION type_mult(Move, Pokemon, Float).
RELATION damage(Pokemon, Pokemon, Move, Int).
RULE attack_stat(?p, ?v) :- species(?p, ?sp), base_attack(?sp, ?b), Pokemon.level(?p, ?l), ?v = floor((2 * ?b * ?l) / 100) + 5.
RULE defense_stat(?p, ?v) :- species(?p, ?sp), base_defense(?sp, ?b), Pokemon.level(?p, ?l), ?v = floor((2 * ?b * ?l) / 100) + 5.
RULE type_mult(?mv, ?dfn, ?m) :- move_type(?mv, ?t1), has_type(?dfn, ?t2), type_chart(?t1, ?t2, ?m).
RULE damage(?att, ?dfn, ?mv, ?dmg) :- attack_stat(?att, ?a), defense_stat(?dfn, ?d), move_power(?mv, ?pw),
  type_mult(?mv, ?dfn, ?m), ?base = floor((2 * ?a * ?pw) / max(1, ?d) / 50) + 2, ?dmg = floor(?base * ?m).
CONSTRAINT hp_non_negative :- Pokemon.cur_hp(?p, ?h), ?h < 0.
PHASE battle. ALLOWED use_move. ADVANCE WHEN Pokemon.cur_hp(squirtle, 0) -> END victory.
PHASE victory. ALLOWED .
ACTION use_move(?att: Pokemon, ?dfn: Pokemon, ?mv: Move).
  REQUIRES knows(?att, ?mv), pp(?att, ?mv, ?pp), ?pp > 0.
  WHERE damage(?att, ?dfn, ?mv, ?dmg), Pokemon.cur_hp(?dfn, ?hp), ?nhp = max(0, ?hp - ?dmg), ?npp = ?pp - 1, ROLL ?r = d100.
  EFFECTS set Pokemon.cur_hp(?dfn, ?nhp), set pp(?att, ?mv, ?npp).
`;
  const content = `CONTENT PACK "kanto" VERSION 1.
FACT species(pikachu, "pikachu"). FACT has_type(pikachu, @electric).
FACT Pokemon.level(pikachu, 15). FACT Pokemon.cur_hp(pikachu, 34).
FACT species(squirtle, "squirtle"). FACT has_type(squirtle, @water).
FACT Pokemon.level(squirtle, 15). FACT Pokemon.cur_hp(squirtle, 40).
FACT base_attack("pikachu", 55). FACT base_defense("squirtle", 40).
FACT move_power(thunderbolt, 90). FACT move_type(thunderbolt, @electric).
FACT type_chart(@electric, @water, 2.0).
FACT knows(pikachu, thunderbolt). FACT pp(pikachu, thunderbolt, 15).
FACT phase_state(battle).
END.`;
  const { analysis, runtime } = build(sys, content, { seed: 3 });
  assert.ok(analysis.ok, analysis.diagnostics.map(d => d.message).join('; '));
  assert.strictEqual(runtime.query('type_mult')[0][2], 2.0);
  const dmg = runtime.query('damage')[0][3];
  assert.ok(dmg > 0);
  assert.ok(formatProof(runtime.prove('damage', ['pikachu', 'squirtle', 'thunderbolt', dmg])).includes('RULE type_mult'));
  const before = runtime.query('Pokemon.cur_hp', { 0: 'squirtle' })[0][1];
  const r = runtime.execute('use_move', { att: 'pikachu', dfn: 'squirtle', mv: 'thunderbolt' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(runtime.query('Pokemon.cur_hp', { 0: 'squirtle' })[0][1], Math.max(0, before - dmg));
  assert.strictEqual(runtime.replay().ok, true);
});
test('D&D 式：掷骰优势 + 检定结果确定性', () => {
  const sys = `GAME DndCheck.
TYPE Char. TYPE Phase.
RELATION ability_mod(Char, Int).
RELATION check_result(Char, Int, Int, Bool).
RELATION phase_state(Phase).
PHASE check. ALLOWED ability_check.
ACTION ability_check(?c: Char, ?dc: Int).
  REQUIRES ability_mod(?c, ?mod).
  WHERE ROLL ?a = d20, ROLL ?b = d20, ?hi = max(?a, ?b), ?total = ?hi + ?mod, ?pass = (?total >= ?dc).
  EFFECTS add check_result(?c, ?dc, ?total, ?pass).
`;
  const content = 'CONTENT PACK "dnd" VERSION 1.\nFACT ability_mod(hero, 3).\nFACT phase_state(check).\nEND.\n';
  const a = build(sys, content, { seed: 17 }).runtime;
  const b = build(sys, content, { seed: 17 }).runtime;
  const r = a.execute('ability_check', { c: 'hero', dc: 15 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.draws.length, 2);
  assert.deepStrictEqual(r.draws, b.execute('ability_check', { c: 'hero', dc: 15 }).draws);
  assert.deepStrictEqual(a.query('check_result'), b.query('check_result'));
  assert.strictEqual(a.replay().ok, true);
});

console.log('\n=== 6a. EFFECTS 算术参数（M3a 语言层扩展） ===');
test('EFFECTS 数值参数支持已绑定变量上的算术表达式', () => {
  const sys = 'GAME Arith.\nTYPE P. TYPE Phase.\nFUNCTIONAL score(P, Int).\nRELATION p(P).\nRELATION phase_state(Phase).\n' +
    'PHASE s. ALLOWED add_pts.\n' +
    'ACTION add_pts(?x: P, ?n: Int). REQUIRES p(?x), score(?x, ?s). WHERE ?t = ?s + ?n * 2. EFFECTS set score(?x, ?t).\n';
  const content = 'CONTENT PACK "c" VERSION 1.\nFACT p(a).\nFACT score(a, 5).\nFACT phase_state(s).\nEND.\n';
  const { runtime } = build(sys, content);
  assert.strictEqual(runtime.execute('add_pts', { x: 'a', n: 3 }).ok, true);
  assert.strictEqual(runtime.query('score')[0][1], 11);
});
test('EFFECTS 表达式引用未绑定变量报 E_UNBOUND_VAR', () => expectCode(
  base + 'PHASE s. ALLOWED act.\nACTION act(?x: P). REQUIRES p(?x). EFFECTS set e_int(?x, ?ghost + 1).\n',
  null, 'E_UNBOUND_VAR'));
test('EFFECTS 表达式用于非数值列报 E_TYPE_MISMATCH', () => expectCode(
  'GAME T2.\nTYPE P. TYPE Phase.\nFUNCTIONAL e_str(P, String).\nRELATION p(P).\nRELATION phase_state(Phase).\n' +
  'PHASE s. ALLOWED act.\nACTION act(?x: P). REQUIRES p(?x). EFFECTS set e_str(?x, ?x + 1).\n',
  null, 'E_TYPE_MISMATCH'));

console.log('\n=== 6b. M3a 宝可梦式升级进化（同一编译器 + Runtime） ===');
function loadPokemon(contentSrc) {
  return build(
    fs.readFileSync(path.join(ROOT, 'examples/pokemon/system.chalk'), 'utf8'),
    contentSrc || fs.readFileSync(path.join(ROOT, 'examples/pokemon/kanto.chalkc'), 'utf8')
  );
}
function leveledRuntime() {
  const { runtime } = loadPokemon();
  for (let i = 0; i < 4; i++) {
    assert.strictEqual(runtime.execute('use_move', { att: 'pikachu', dfn: 'squirtle', mv: 'thunderbolt' }).ok, true);
  }
  assert.strictEqual(runtime.execute('award_exp', { att: 'pikachu', dfn: 'squirtle' }).ok, true);
  assert.strictEqual(runtime.execute('level_up', { p: 'pikachu' }).ok, true);
  return runtime;
}
test('伤害与属性克制由规则推导，证明树可回溯', () => {
  const { runtime } = loadPokemon();
  assert.strictEqual(runtime.query('type_mult')[0][2], 2.0);
  const dmg = runtime.query('damage')[0][3];
  assert.strictEqual(dmg, 10);
  assert.ok(formatProof(runtime.prove('damage', ['pikachu', 'squirtle', 'thunderbolt', dmg])).includes('RULE damage'));
});
test('击倒前不可领经验；击倒后经验累计、防重复领取并触发阶段迁移', () => {
  const { runtime } = loadPokemon();
  assert.strictEqual(runtime.execute('award_exp', { att: 'pikachu', dfn: 'squirtle' }).reason, 'UNAVAILABLE');
  for (let i = 0; i < 4; i++) {
    assert.strictEqual(runtime.execute('use_move', { att: 'pikachu', dfn: 'squirtle', mv: 'thunderbolt' }).ok, true);
  }
  assert.strictEqual(runtime.query('Pokemon.cur_hp', { 0: 'squirtle' })[0][1], 0);
  assert.strictEqual(runtime.phase, 'camp');
  assert.strictEqual(runtime.execute('award_exp', { att: 'pikachu', dfn: 'squirtle' }).ok, true);
  assert.strictEqual(runtime.query('Pokemon.exp', { 0: 'pikachu' })[0][1], 120);
  assert.strictEqual(runtime.execute('award_exp', { att: 'pikachu', dfn: 'squirtle' }).reason, 'UNAVAILABLE');
});
test('升级：等级+1、经验扣阈值、HP 上限按规则重算', () => {
  const rt = leveledRuntime();
  assert.strictEqual(rt.query('Pokemon.level', { 0: 'pikachu' })[0][1], 16);
  assert.strictEqual(rt.query('Pokemon.exp', { 0: 'pikachu' })[0][1], 20);
  assert.strictEqual(rt.query('Pokemon.max_hp', { 0: 'pikachu' })[0][1], 37);
  assert.strictEqual(rt.query('Pokemon.cur_hp', { 0: 'pikachu' })[0][1], 36);
  assert.deepStrictEqual(rt.query('can_level_up'), []);
  assert.ok(formatProof(rt.prove('can_evolve', ['pikachu'])).includes('RULE can_evolve'));
});
test('进化：改变物种/类型后派生属性与伤害自动重算', () => {
  const rt = leveledRuntime();
  const before = rt.query('attack_stat', { 0: 'pikachu' })[0][1];
  assert.strictEqual(rt.execute('evolve', { p: 'pikachu' }).ok, true);
  assert.strictEqual(rt.query('species', { 0: 'pikachu' })[0][1], 'raichu');
  assert.deepStrictEqual(rt.query('has_type', { 0: 'pikachu' }), [['pikachu', '@electric']]);
  assert.ok(rt.query('attack_stat', { 0: 'pikachu' })[0][1] > before);
  assert.strictEqual(rt.query('damage', { 0: 'pikachu', 1: 'squirtle', 2: 'thunderbolt' })[0][3], 12);
  assert.strictEqual(rt.execute('evolve', { p: 'pikachu' }).reason, 'UNAVAILABLE');
});
test('道具加经验、耗尽后拒绝与确定性重放', () => {
  const rt = leveledRuntime();
  assert.strictEqual(rt.execute('use_item', { p: 'pikachu', it: 'rare_candy' }).ok, true);
  assert.strictEqual(rt.query('Pokemon.exp', { 0: 'pikachu' })[0][1], 80);
  assert.strictEqual(rt.query('carries', { 0: 'pikachu', 1: 'rare_candy' })[0][2], 1);
  assert.strictEqual(rt.execute('use_item', { p: 'pikachu', it: 'rare_candy' }).ok, true);
  // 数量归零的元组保留在 EDB，REQUIRES ?n > 0 阻止再次使用
  assert.deepStrictEqual(rt.query('carries', { 0: 'pikachu', 1: 'rare_candy' }), [['pikachu', 'rare_candy', 0]]);
  assert.strictEqual(rt.execute('use_item', { p: 'pikachu', it: 'rare_candy' }).reason, 'UNAVAILABLE');
  assert.strictEqual(rt.replay().ok, true);
});
test('内容包替换不改规则即可改变成长曲线与进化链（含属性变化）', () => {
  const alt = `CONTENT PACK "johto" VERSION 1.
FACT species(eevee, "eevee"). FACT has_type(eevee, @normal).
FACT Pokemon.level(eevee, 20). FACT Pokemon.cur_hp(eevee, 40). FACT Pokemon.exp(eevee, 60).
FACT species(dummy, "dummy"). FACT has_type(dummy, @fire).
FACT Pokemon.level(dummy, 20). FACT Pokemon.cur_hp(dummy, 6). FACT Pokemon.exp(dummy, 0).
FACT opponent(dummy).
FACT base_attack("eevee", 55). FACT base_defense("eevee", 50). FACT base_hp("eevee", 40).
FACT base_attack("flareon", 95). FACT base_defense("flareon", 65). FACT base_hp("flareon", 65).
FACT base_attack("dummy", 10). FACT base_defense("dummy", 10). FACT base_hp("dummy", 20).
FACT move_power(tackle, 40). FACT move_type(tackle, @normal).
FACT type_chart(@normal, @fire, 1.0).
FACT knows(eevee, tackle). FACT pp(eevee, tackle, 20).
FACT exp_yield("dummy", 60). FACT exp_threshold(20, 50).
FACT evolves_to("eevee", "flareon"). FACT evolution_level("eevee", 20). FACT evolution_type("flareon", @fire).
FACT phase_state(battle).
END.`;
  const { analysis, runtime } = loadPokemon(alt);
  assert.ok(analysis.ok, analysis.diagnostics.map(d => d.message).join('; '));
  assert.strictEqual(runtime.execute('use_move', { att: 'eevee', dfn: 'dummy', mv: 'tackle' }).ok, true);
  assert.strictEqual(runtime.phase, 'camp');
  assert.strictEqual(runtime.execute('award_exp', { att: 'eevee', dfn: 'dummy' }).ok, true);
  assert.strictEqual(runtime.execute('level_up', { p: 'eevee' }).ok, true);
  assert.strictEqual(runtime.execute('evolve', { p: 'eevee' }).ok, true);
  assert.strictEqual(runtime.query('species', { 0: 'eevee' })[0][1], 'flareon');
  assert.deepStrictEqual(runtime.query('has_type', { 0: 'eevee' }), [['eevee', '@fire']]);
  // 进化到 flareon（base_hp 65）且等级已升至 21：floor((2*65*21)/100)+21+10 = 58
  assert.strictEqual(runtime.query('Pokemon.max_hp', { 0: 'eevee' })[0][1], 58);
});
test('影响分析：规则改动可静态定位下游规则、动作与约束', () => {
  const { ir } = loadPokemon();
  assert.ok(ir.depGraph.ruleToRules['attack_stat'].includes('damage'));
  assert.ok(ir.depGraph.predicateToActions['Pokemon.max_hp'].includes('level_up'));
  assert.ok(ir.depGraph.predicateToConstraints['Pokemon.max_hp'].includes('hp_within_max'));
  assert.ok(ir.depGraph.predicateToPhases['foe_standing'].includes('battle'));
});

console.log('\n=== 6c. M3b D&D 式检定 / 优势劣势 / 行动经济 / 法术位 / 状态持续 ===');
const DND_SYS = fs.readFileSync(path.join(ROOT, 'examples/dnd/system.chalk'), 'utf8');
const DND_CONTENT = fs.readFileSync(path.join(ROOT, 'examples/dnd/campaign.chalkc'), 'utf8');
const loadDnd = (contentSrc, opts = {}) => build(DND_SYS, contentSrc || DND_CONTENT, opts);
const unchanged = (rt, snap) => {
  assert.strictEqual(rt.version, snap.v);
  assert.strictEqual(rt.rngState, snap.rng);
  assert.deepStrictEqual(rt.allFacts().keys(), snap.facts);
};
const snapOf = rt => ({ v: rt.version, rng: rt.rngState, facts: rt.allFacts().keys() });

test('优势检定：两次掷骰写入同一动作日志并取较高值，重放一致', () => {
  const a = loadDnd(null, { seed: 1 }).runtime;
  const b = loadDnd(null, { seed: 1 }).runtime;
  const r = a.execute('ability_check_adv', { c: 'hero', dc: 15 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.draws.length, 2);
  assert.strictEqual(a.actionLog[0].draws.length, 2);
  assert.deepStrictEqual(r.draws, b.execute('ability_check_adv', { c: 'hero', dc: 15 }).draws);
  const expected = Math.max(...r.draws.map(d => d.value)) + 3;
  assert.strictEqual(a.query('check_result', { 0: 'hero' })[0][2], expected);
  assert.deepStrictEqual(a.query('check_result'), b.query('check_result'));
  assert.strictEqual(a.replay().ok, true);
});
test('劣势检定与中毒豁免劣势由状态驱动；无对应状态则不可用', () => {
  const rt = loadDnd().runtime;
  const snap = snapOf(rt);
  assert.strictEqual(rt.execute('saving_throw_dis', { c: 'hero', dc: 12 }).reason, 'UNAVAILABLE');
  assert.strictEqual(rt.execute('ability_check_dis', { c: 'hero', dc: 12 }).reason, 'UNAVAILABLE');
  unchanged(rt, snap);
  const r1 = rt.execute('ability_check_dis', { c: 'goblin', dc: 12 });
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(r1.draws.length, 2);
  assert.strictEqual(rt.query('check_result', { 0: 'goblin' })[0][2], Math.min(...r1.draws.map(d => d.value)) + 1);
  const r2 = rt.execute('saving_throw_dis', { c: 'goblin', dc: 12 });
  assert.strictEqual(r2.ok, true);
  assert.strictEqual(r2.draws.length, 2);
  assert.strictEqual(rt.query('save_result', { 0: 'goblin' })[0][2], Math.min(...r2.draws.map(d => d.value)));
});
test('行动点耗尽后不可再行动（零副作用），end_turn 按内容包上限恢复', () => {
  const rt = loadDnd().runtime;
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).ok, true);
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).ok, true);
  assert.strictEqual(rt.query('Char.action_points', { 0: 'hero' })[0][1], 0);
  assert.deepStrictEqual(rt.query('can_act'), [['goblin']]);
  const snap = snapOf(rt);
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).reason, 'UNAVAILABLE');
  unchanged(rt, snap);
  assert.strictEqual(rt.execute('end_turn', { c: 'hero' }).ok, true);
  assert.strictEqual(rt.query('Char.action_points', { 0: 'hero' })[0][1], 2);
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).ok, true);
});
test('法术位耗尽后施法 UNAVAILABLE 且零副作用', () => {
  const rt = loadDnd().runtime;
  const snap0 = snapOf(rt);
  assert.strictEqual(rt.execute('cast_spell', { c: 'goblin', sp: 'firebolt' }).reason, 'UNAVAILABLE');
  unchanged(rt, snap0);
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(rt.execute('cast_spell', { c: 'hero', sp: 'arcane_bolt' }).ok, true);
    assert.strictEqual(rt.execute('end_turn', { c: 'hero' }).ok, true);
  }
  assert.strictEqual(rt.query('spell_slots', { 0: 'hero', 1: 1 })[0][2], 0);
  const snap = snapOf(rt);
  assert.strictEqual(rt.execute('cast_spell', { c: 'hero', sp: 'arcane_bolt' }).reason, 'UNAVAILABLE');
  unchanged(rt, snap);
});
test('命中/未命中以 pending 事实声明式结算，不引入条件效果原语', () => {
  const missContent = DND_CONTENT.replace('FACT spell_dc(firebolt, 13).', 'FACT spell_dc(firebolt, 25).');
  const rt = loadDnd(missContent).runtime;
  const miss = rt.execute('cast_spell', { c: 'hero', sp: 'firebolt' });
  assert.strictEqual(miss.ok, true);
  assert.deepStrictEqual(rt.query('pending_hit', { 0: 'hero' }), [['hero', false]]);
  assert.strictEqual(rt.execute('resolve_spell', { c: 'hero', sp: 'firebolt', target: 'goblin' }).reason, 'UNAVAILABLE');
  assert.strictEqual(rt.execute('clear_miss', { c: 'hero' }).ok, true);
  assert.deepStrictEqual(rt.query('spell_miss'), [['hero', 'firebolt']]);
  assert.deepStrictEqual(rt.query('pending_spell'), []);
  assert.strictEqual(rt.execute('end_turn', { c: 'hero' }).ok, true);
  assert.strictEqual(rt.execute('cast_spell', { c: 'hero', sp: 'arcane_bolt' }).ok, true);
  assert.deepStrictEqual(rt.query('pending_hit', { 0: 'hero' }), [['hero', true]]);
  const before = rt.query('Char.hp', { 0: 'goblin' })[0][1];
  assert.strictEqual(rt.execute('resolve_spell', { c: 'hero', sp: 'arcane_bolt', target: 'goblin' }).ok, true);
  assert.strictEqual(rt.query('Char.hp', { 0: 'goblin' })[0][1], before - 5);
  assert.deepStrictEqual(rt.query('spell_hit'), [['hero', 'arcane_bolt', 'goblin', 5]]);
  assert.strictEqual(rt.execute('resolve_spell', { c: 'hero', sp: 'arcane_bolt', target: 'goblin' }).reason, 'UNAVAILABLE');
  assert.strictEqual(rt.replay().ok, true);
});
test('状态在 end_turn 按定义递减，并改变后续动作可用性', () => {
  const rt = loadDnd().runtime;
  assert.strictEqual(rt.execute('ability_check_adv', { c: 'hero', dc: 15 }).ok, true);
  assert.strictEqual(rt.execute('end_turn', { c: 'hero' }).ok, true);
  assert.deepStrictEqual(rt.query('condition_rounds', { 0: 'hero', 1: '@blessed' }), [['hero', '@blessed', 0]]);
  assert.deepStrictEqual(rt.query('blessed'), []);
  assert.strictEqual(rt.execute('ability_check_adv', { c: 'hero', dc: 15 }).reason, 'UNAVAILABLE');
  assert.strictEqual(rt.execute('suffer_poison', { c: 'goblin' }).ok, true);
  assert.strictEqual(rt.query('Char.hp', { 0: 'goblin' })[0][1], 9);
  assert.strictEqual(rt.execute('end_turn', { c: 'goblin' }).ok, true);
  assert.deepStrictEqual(rt.query('condition_rounds', { 0: 'goblin', 1: '@poisoned' }), [['goblin', '@poisoned', 1]]);
  assert.strictEqual(rt.execute('suffer_poison', { c: 'goblin' }).ok, true);
  assert.strictEqual(rt.execute('end_turn', { c: 'goblin' }).ok, true);
  assert.deepStrictEqual(rt.query('condition_rounds', { 0: 'goblin', 1: '@poisoned' }), [['goblin', '@poisoned', 0]]);
  assert.strictEqual(rt.execute('suffer_poison', { c: 'goblin' }).reason, 'UNAVAILABLE');
});
test('替换内容包即可切换眩晕状态，不改规则；眩晕阻断行动', () => {
  const alt = DND_CONTENT
    .replace('FACT condition_rounds(hero, @stunned, 0).', 'FACT condition_rounds(hero, @stunned, 2).')
    .replace('FACT condition_rounds(hero, @blessed, 1).', 'FACT condition_rounds(hero, @blessed, 0).');
  const rt = loadDnd(alt).runtime;
  assert.deepStrictEqual(rt.query('stunned'), [['hero']]);
  assert.deepStrictEqual(rt.query('can_act'), [['goblin']]);
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).reason, 'UNAVAILABLE');
  assert.strictEqual(rt.execute('end_turn', { c: 'hero' }).ok, true);
  assert.strictEqual(rt.execute('end_turn', { c: 'hero' }).ok, true);
  assert.deepStrictEqual(rt.query('stunned'), []);
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).ok, true);
});
test('终端命令映射 + 多步动作日志确定性重放', () => {
  const rt = loadDnd().runtime;
  const session = { self: 'hero' };
  const cmds = ['check_adv 15', 'cast firebolt', 'clear_miss', 'turn', 'cast arcane_bolt',
    'resolve arcane_bolt goblin', 'turn', 'check 12'];
  for (const c of cmds) assert.strictEqual(executeCommand(rt, c, session).ok, true, c);
  assert.strictEqual(rt.actionLog.length, cmds.length);
  assert.strictEqual(rt.replay().ok, true);
});
test('证明树与影响分析覆盖派生状态、动作、约束与阶段', () => {
  const { ir, runtime } = loadDnd();
  assert.ok(formatProof(runtime.prove('can_act', ['hero'])).includes('RULE can_act'));
  assert.ok(formatProof(runtime.prove('poison_tick', ['goblin', 3])).includes('RULE poison_tick'));
  assert.ok(ir.depGraph.predicateToActions['poisoned'].includes('saving_throw_dis'));
  assert.ok(ir.depGraph.predicateToActions['blessed'].includes('ability_check_adv'));
  assert.ok(ir.depGraph.predicateToActions['can_act'].includes('cast_spell'));
  assert.ok(ir.depGraph.ruleToRules['stunned'].includes('can_act'));
  assert.ok(ir.depGraph.predicateToConstraints['condition_rounds'].includes('rounds_non_negative'));
  assert.ok(ir.depGraph.predicateToPhases['conscious'].includes('combat'));
});
test('PROPERTY MAX 在内容包装载期校验；全灭触发阶段迁移并锁定动作', () => {
  const bad = loadDnd(DND_CONTENT.replace('FACT Char.hp(hero, 28).', 'FACT Char.hp(hero, 41).'));
  assert.strictEqual(bad.analysis.ok, false);
  assert.ok(bad.analysis.diagnostics.some(d => d.code === 'E_CONTENT_TYPE' && /MAX/.test(d.message)));
  const alt = DND_CONTENT
    .replace('FACT Char.hp(hero, 28).', 'FACT Char.hp(hero, 0).')
    .replace('FACT Char.hp(goblin, 12).', 'FACT Char.hp(goblin, 3).');
  const rt = loadDnd(alt).runtime;
  assert.strictEqual(rt.execute('suffer_poison', { c: 'goblin' }).ok, true);
  assert.strictEqual(rt.phase, 'aftermath');
  assert.strictEqual(rt.execute('ability_check', { c: 'hero', dc: 10 }).reason, 'PHASE_NOT_ALLOWED');
});

console.log('\n=== 7. 规范与实现一致性（编译 CHALK-SPEC 全部示例） ===');
test('规范中所有 CHALK 系统示例与内容包示例均 0 错误编译', () => {
  const spec = fs.readFileSync(path.join(ROOT, 'docs/spec/CHALK-SPEC.md'), 'utf8');
  const blocks = [...spec.matchAll(/```chalk\n([\s\S]*?)```/g)].map(m => m[1].trim());
  let sysCount = 0, contentCount = 0;
  let lastSysAst = null, lastAnalysis = null;
  for (const b of blocks) {
    if (b.startsWith('GAME ')) {
      const sysAst = parseSystem(b, 'spec.chalk');
      const analysis = analyzeSystem(sysAst, null);
      assert.ok(analysis.ok, '规范系统示例编译失败：' + analysis.diagnostics.map(d => d.code + ' ' + d.message).join('; '));
      compile(sysAst, analysis);
      lastSysAst = sysAst; lastAnalysis = analysis; sysCount++;
    } else if (b.startsWith('CONTENT PACK ')) {
      const cAst = parseContent(b, 'spec.chalkc');
      const analysis = analyzeSystem(lastSysAst, cAst);
      assert.ok(analysis.ok, '规范内容示例校验失败：' + analysis.diagnostics.map(d => d.code + ' ' + d.message).join('; '));
      contentCount++;
    }
  }
  assert.strictEqual(sysCount, 4);
  assert.ok(contentCount >= 1);
});

console.log('\n=== 8. M4 存档、校验与迁移链（save.js + migrate 命令） ===');
const POKEMON_LOG = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/pokemon.log.json'), 'utf8'));
const MIGRATIONS = fs.readFileSync(path.join(ROOT, 'tests/fixtures/migrations.json'), 'utf8');
function runActions(rt, log) {
  for (const s of log) {
    const r = rt.execute(s.action, s.args || {});
    assert.ok(r.ok, `动作日志执行失败：${s.action} ${JSON.stringify(s.args)} → ${r.reason}`);
  }
  return rt;
}
function savedPokemon() {
  const { runtime, ir } = loadPokemon();
  return { runtime: runActions(runtime, POKEMON_LOG), ir };
}
function expectSaveError(code, fn) {
  try { fn(); }
  catch (e) {
    assert.strictEqual(e.code, code, `期望 ${code}，实际 ${e.code || e.message}`);
    return e;
  }
  assert.fail(`期望抛出 ${code}`);
}
function makeLegacySave(cur) {
  let edb = cur.edb.map(f => ({ pred: f.pred === 'Pokemon.exp' ? 'pokemon_exp' : f.pred, args: f.args.slice() }));
  edb = edb.filter(f => f.pred !== 'phase_state');
  edb.push({ pred: 'phase_state', args: ['fighting'] }, { pred: 'legacy_flag', args: ['pikachu'] });
  return save.seal(Object.assign(JSON.parse(JSON.stringify(cur)), {
    systemVersion: '0.9', phase: 'fighting', edb, actionLog: [],
  }));
}

test('snapshot → verify → deserialize 往返：事实、RNG、阶段、动作日志完全一致', () => {
  const { runtime, ir } = savedPokemon();
  const snap = save.snapshot(runtime);
  assert.strictEqual(snap.format, 'chalk-save');
  assert.match(snap.checksum, /^fnv1a:[0-9a-f]{8}$/);
  assert.strictEqual(snap.edb.length, runtime.edb.all().length);
  const loaded = save.deserialize(JSON.stringify(snap), ir, { content: runtime._content });
  assert.strictEqual(loaded.defaults.length, 0);
  assert.strictEqual(loaded.save.checksum, snap.checksum);
  assert.strictEqual(loaded.runtime.rngState, runtime.rngState);
  assert.strictEqual(loaded.runtime.phase, runtime.phase);
  assert.strictEqual(loaded.runtime.version, runtime.version);
  assert.deepStrictEqual(loaded.runtime.facts.keys(), runtime.facts.keys());
  assert.strictEqual(loaded.runtime.actionLog.length, snap.actionLog.length);
});

test('checksum 覆盖 EDB / 阶段 / RNG / 种子 / 动作日志，篡改任一字段即 E_CHECKSUM', () => {
  const { runtime } = savedPokemon();
  const snap = save.snapshot(runtime);
  const tamper = (mut) => {
    const t = JSON.parse(JSON.stringify(snap));
    mut(t);
    return t;
  };
  expectSaveError('E_CHECKSUM', () => save.verify(tamper(t => { t.edb[0].args[0] = 'hacked'; })));
  expectSaveError('E_CHECKSUM', () => save.verify(tamper(t => { t.phase = 'battle'; })));
  expectSaveError('E_CHECKSUM', () => save.verify(tamper(t => { t.rngState += 1; })));
  expectSaveError('E_CHECKSUM', () => save.verify(tamper(t => { t.seed += 1; })));
  expectSaveError('E_CHECKSUM', () => save.verify(tamper(t => { t.actionLog[0].action = 'evolve'; })));
  expectSaveError('E_SAVE_FORMAT', () => save.parseSave('{bad json'));
  expectSaveError('E_SAVE_FORMAT', () => save.parseSave(Object.assign({}, snap, { format: 'other' })));
});

test('PROPERTY DEFAULT 补齐缺失字段并重算校验和；补齐后再次载入稳定', () => {
  const sys = 'GAME DefaultDemo.\nTYPE P. TYPE Phase.\nPROPERTY P.score : Int DEFAULT 7 MIN 0.\n' +
    'RELATION p(P). RELATION phase_state(Phase).\nPHASE s. ALLOWED act.\n' +
    'ACTION act(?x: P). REQUIRES p(?x), P.score(?x, ?v). WHERE ?nv = ?v + 1.\n' +
    '  EFFECTS set P.score(?x, ?nv).\n';
  const content = 'CONTENT PACK "d" VERSION 1.\nFACT p(a). FACT p(b).\nFACT P.score(a, 10).\nFACT phase_state(s).\nEND.\n';
  const { ir, runtime, analysis } = build(sys, content);
  const snap = save.snapshot(runtime);
  const removed = save.seal(Object.assign(JSON.parse(JSON.stringify(snap)), {
    edb: snap.edb.filter(f => !(f.pred === 'P.score' && f.args[0] === 'b')),
  }));
  const loaded = save.deserialize(removed, ir, { content: analysis.content });
  assert.strictEqual(loaded.defaults.length, 1);
  assert.deepStrictEqual(loaded.defaults[0], { pred: 'P.score', args: ['b', 7] });
  assert.ok(loaded.save.checksum !== removed.checksum);
  assert.strictEqual(loaded.runtime.query('P.score', { 0: 'b' })[0][1], 7);
  assert.strictEqual(loaded.runtime.execute('act', { x: 'b' }).ok, true);
  assert.strictEqual(loaded.runtime.query('P.score', { 0: 'b' })[0][1], 8);
  const again = save.deserialize(loaded.save, ir, { content: analysis.content });
  assert.strictEqual(again.defaults.length, 0);
});

test('契约检查拒绝越界、类型错误、功能冲突、阶段异常与不变量违反', () => {
  const { ir, runtime } = savedPokemon();
  const snap = save.snapshot(runtime);
  const t = (mut) => {
    const o = JSON.parse(JSON.stringify(snap));
    mut(o);
    return save.seal(o);
  };
  const run = (obj) => save.deserialize(obj, ir, { content: runtime._content });
  expectSaveError('E_SAVE_CONTRACT', () => run(t(s => {
    s.edb.push({ pred: 'Pokemon.level', args: ['pikachu', 101] });
  })));
  expectSaveError('E_SAVE_CONTRACT', () => run(t(s => {
    s.edb.push({ pred: 'Pokemon.cur_hp', args: ['pikachu', -1] });
  })));
  expectSaveError('E_SAVE_CONTRACT', () => run(t(s => {
    s.edb.push({ pred: 'has_type', args: ['pikachu', '@unknown_enum'] });
  })));
  expectSaveError('E_SAVE_CONTRACT', () => run(t(s => {
    s.edb.push({ pred: 'Pokemon.level', args: ['pikachu', 10] });
  })));
  expectSaveError('E_SAVE_CONTRACT', () => run(t(s => {
    s.edb = s.edb.filter(f => f.pred !== 'phase_state');
    s.phase = 'battle';
  })));
  // REQUIRED 且无 DEFAULT 的属性不得缺失
  const reqSys = 'GAME ReqDemo.\nTYPE P. TYPE Phase.\nPROPERTY P.tag : String REQUIRED.\n' +
    'RELATION p(P). RELATION seen(P). RELATION phase_state(Phase).\n' +
    'PHASE s. ALLOWED noop.\nACTION noop(?x: P). REQUIRES p(?x). EFFECTS add seen(?x).\n';
  const reqContent = 'CONTENT PACK "r" VERSION 1.\nFACT p(a). FACT P.tag(a, "ok"). FACT phase_state(s).\nEND.\n';
  const req = build(reqSys, reqContent);
  const reqSnap = save.snapshot(req.runtime);
  expectSaveError('E_SAVE_CONTRACT', () => save.deserialize(save.seal(Object.assign(JSON.parse(JSON.stringify(reqSnap)), {
    edb: reqSnap.edb.filter(f => f.pred !== 'P.tag'),
  })), req.ir, { content: req.analysis.content }));
});

test('迁移链 0.9→1.0：rename_pred / del_fact / set_phase / add_fact 生效并重算 checksum', () => {
  const { runtime, ir } = savedPokemon();
  const old = makeLegacySave(save.snapshot(runtime));
  assert.strictEqual(old.systemVersion, '0.9');
  assert.ok(save.verify(old));
  const res = save.migrate(old, MIGRATIONS, { to: '1.0', ir, content: runtime._content });
  assert.deepStrictEqual(res.hops, ['0.9→1.0']);
  assert.strictEqual(res.changes.length, 4);
  assert.ok(res.changes.every(c => c.active));
  assert.strictEqual(res.save.systemVersion, '1.0');
  assert.strictEqual(res.save.checksum, save.checksumPayload(res.save));
  assert.ok(save.verify(res.save));
  assert.strictEqual(res.save.edb.some(f => f.pred === 'pokemon_exp' || f.pred === 'legacy_flag'), false);
  assert.strictEqual(res.save.phase, 'camp');
  assert.strictEqual(res.save.edb.filter(f => f.pred === 'phase_state').length, 1);
  assert.deepStrictEqual(res.save.edb.find(f => f.pred === 'carries' && f.args[0] === 'pikachu').args, ['pikachu', 'rare_candy', 2]);
  assert.strictEqual(res.runtime.phase, 'camp');
  // 迁移后的实例可继续执行动作
  assert.strictEqual(res.runtime.execute('use_item', { p: 'pikachu', it: 'rare_candy' }).ok, true);
  assert.strictEqual(res.runtime.query('carries', { 0: 'pikachu', 1: 'rare_candy' })[0][2], 1);
});

test('map_value 通用值映射；无迁移路径 E_SAVE_VERSION；未知操作 E_MIGRATION_OP', () => {
  const sys = 'GAME MapDemo.\nTYPE P. TYPE Phase. ENUM Kind { a, b }.\n' +
    'RELATION tag(P, Kind). RELATION seen(P). RELATION phase_state(Phase).\n' +
    'PHASE s. ALLOWED noop.\nACTION noop(?x: P). REQUIRES tag(?x, @a). EFFECTS add seen(?x).\n';
  const { ir, runtime } = build(sys, 'CONTENT PACK "m" VERSION 1.\nFACT tag(x, @a).\nFACT phase_state(s).\nEND.\n');
  const snap = save.snapshot(runtime);
  const table = [{ from: '0.1', to: '0.2', ops: [{ op: 'map_value', pred: 'tag', index: 1, from: '@a', to: '@b' }] }];
  const res = save.migrate(Object.assign({}, snap, { systemVersion: '0.1' }), table, { to: '0.2', ir });
  assert.deepStrictEqual(res.save.edb.find(f => f.pred === 'tag').args, ['x', '@b']);
  expectSaveError('E_SAVE_VERSION', () => save.migrate(Object.assign({}, snap, { systemVersion: '0.1' }), table, { to: '9.9', ir }));
  expectSaveError('E_MIGRATION_OP', () => save.migrate(Object.assign({}, snap, { systemVersion: '0.1' }),
    [{ from: '0.1', to: '0.2', ops: [{ op: 'magic_fix' }] }], { to: '0.2', ir }));
});

test('迁移确定性：同输入两次迁移输出逐字节一致', () => {
  const { runtime, ir } = savedPokemon();
  const old = makeLegacySave(save.snapshot(runtime));
  const a = save.migrate(old, MIGRATIONS, { to: '1.0', ir, content: runtime._content }).save;
  const b = save.migrate(old, MIGRATIONS, { to: '1.0', ir, content: runtime._content }).save;
  assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
});

test('replaySave 逐事实一致；篡改日志时给出首个失败步骤与 explainUnavailable', () => {
  const { runtime, ir } = savedPokemon();
  const snap = save.snapshot(runtime);
  const ok = save.replaySave(ir, snap, { content: runtime._content });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.steps, POKEMON_LOG.length);
  assert.strictEqual(ok.rngMatches, true);
  const broken = save.seal(Object.assign(JSON.parse(JSON.stringify(snap)), {
    actionLog: [{ action: 'evolve', args: { p: 'pikachu' }, draws: [] }],
  }));
  const bad = save.replaySave(ir, broken, { content: runtime._content });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.failedStep.action, 'evolve');
  assert.ok(bad.explain && bad.explain.reason);
});

test('CLI 实跑：save → load → replay → migrate → load 迁移存档全链路', () => {
  const cli = (...args) => execFileSync(process.execPath, [path.join(ROOT, 'src/cli.js'), ...args], { encoding: 'utf8' });
  const sys = 'examples/pokemon/system.chalk', ctn = 'examples/pokemon/kanto.chalkc';
  const tmp = path.join(ROOT, 'tests/shots');
  const outSave = path.join(tmp, 'cli-pokemon.save.json');
  const outOld = path.join(tmp, 'cli-pokemon-0.9.save.json');
  const outMig = path.join(tmp, 'cli-pokemon-1.0.save.json');
  assert.match(cli('save', sys, ctn, '--log', 'tests/fixtures/pokemon.log.json', '--out', outSave), /✓ 存档生成/);
  assert.match(cli('load', sys, ctn, '--save', outSave), /✓ 存档校验通过/);
  assert.match(cli('replay', sys, ctn, '--save', outSave), /✓ 重放一致/);
  const { runtime } = savedPokemon();
  fs.writeFileSync(outOld, JSON.stringify(makeLegacySave(save.snapshot(runtime)), null, 2), 'utf8');
  assert.match(cli('migrate', sys, ctn, '--save', outOld, '--migrations', 'tests/fixtures/migrations.json', '--out', outMig), /✓ 迁移完成：1\.0/);
  assert.match(cli('load', sys, ctn, '--save', outMig), /✓ 存档校验通过/);
});

console.log(`\n===== CHALK M1–M4 RESULT: ${passed} passed, ${failed} failed =====\n`);
process.exit(failed ? 1 : 0);
