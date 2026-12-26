/* CHALK v1.0 Save / Contract / Migration — deterministic EDB snapshots, checksum, version chain.
 * No game-specific semantics: every migration op is a pure, general EDB transformation.
 */
'use strict';

const { Runtime, evalGoals } = require('./runtime');

const FORMAT = 'chalk-save';
const LANG_VERSION = '1.0';

class SaveError extends Error {
  constructor(code, message, detail) {
    super(message);
    this.name = 'SaveError';
    this.code = code;
    this.detail = detail || null;
  }
}

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function checksumPayload(p) {
  return 'fnv1a:' + fnv1a32(canonical({
    edb: p.edb,
    phase: p.phase,
    rngState: p.rngState,
    seed: p.seed,
    actionLog: p.actionLog,
  }));
}

function sortFacts(edb) {
  return edb.slice().sort((a, b) => {
    const ka = canonical(a), kb = canonical(b);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
}

function seal(payload) {
  const clean = Object.assign({}, payload);
  delete clean.checksum;
  clean.edb = sortFacts(clean.edb || []);
  clean.actionLog = JSON.parse(JSON.stringify(clean.actionLog || []));
  clean.checksum = checksumPayload(clean);
  return clean;
}

function parseSave(input) {
  let obj;
  if (typeof input === 'string') {
    try { obj = JSON.parse(input); }
    catch (e) { throw new SaveError('E_SAVE_FORMAT', '存档不是合法 JSON：' + e.message); }
  } else obj = input;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new SaveError('E_SAVE_FORMAT', '存档根节点必须是对象');
  }
  if (obj.format !== FORMAT) {
    throw new SaveError('E_SAVE_FORMAT', `存档格式标记应为 ${FORMAT}，实际 ${obj.format}`);
  }
  return obj;
}

function parseMigrationTable(input) {
  let obj = input;
  if (typeof input === 'string') {
    try { obj = JSON.parse(input); }
    catch (e) { throw new SaveError('E_MIGRATION_FORMAT', '迁移表不是合法 JSON：' + e.message); }
  }
  const chain = Array.isArray(obj) ? obj : obj && obj.chain;
  if (!Array.isArray(chain)) {
    throw new SaveError('E_MIGRATION_FORMAT', '迁移表必须是数组或包含 chain 数组的对象');
  }
  for (const step of chain) {
    if (!step || typeof step.from === 'undefined' || typeof step.to === 'undefined' || !Array.isArray(step.ops)) {
      throw new SaveError('E_MIGRATION_FORMAT', '迁移步骤必须包含 from / to / ops');
    }
  }
  return chain;
}

function verify(save) {
  const obj = parseSave(save);
  if (!Array.isArray(obj.edb) || typeof obj.phase !== 'string' ||
      !Number.isInteger(obj.rngState) || !Number.isInteger(obj.seed) || !Array.isArray(obj.actionLog)) {
    throw new SaveError('E_SAVE_FORMAT', '存档缺少必要字段或字段类型错误');
  }
  for (const f of obj.edb) {
    if (!f || typeof f.pred !== 'string' || !Array.isArray(f.args)) {
      throw new SaveError('E_SAVE_FORMAT', 'EDB 事实必须是 {pred, args} 结构');
    }
  }
  if (!obj.checksum || obj.checksum !== checksumPayload(obj)) {
    throw new SaveError('E_CHECKSUM', '存档校验和不匹配：EDB / 阶段 / RNG / 种子 / 动作日志存在篡改或损坏');
  }
  return obj;
}

function snapshot(runtime, opts = {}) {
  const edb = runtime.edb.all().map(f => ({ pred: f.pred, args: f.args }));
  return seal({
    format: FORMAT,
    systemVersion: opts.systemVersion == null ? LANG_VERSION : opts.systemVersion,
    contentPack: opts.contentPack == null ? (runtime._content ? runtime._content.name : null) : opts.contentPack,
    contentVersion: opts.contentVersion == null ? (runtime._content ? runtime._content.version : null) : opts.contentVersion,
    edb,
    phase: runtime.phase,
    rngState: runtime.rngState,
    seed: runtime.seed,
    actionLog: runtime.actionLog || [],
  });
}

function entityConstants(ir) {
  const entityTypes = new Set(
    Object.values(ir.relations).flatMap(rel => rel.types)
      .filter(t => ir.types[t] && ir.types[t].kind === 'entity')
  );
  // 从 EDB 的每一个关系参数位置收集实体常量（不假设实体只在第一列）
  return (edb) => {
    const found = new Map();
    for (const t of entityTypes) found.set(t, new Set());
    for (const f of edb) {
      const rel = ir.relations[f.pred];
      if (!rel) continue;
      f.args.forEach((v, idx) => {
        const t = rel.types[idx];
        if (found.has(t) && typeof v === 'string') found.get(t).add(v);
      });
    }
    return found;
  };
}

function applyDefaults(ir, edb) {
  const collect = entityConstants(ir);
  const known = collect(edb);
  const out = edb.map(f => ({ pred: f.pred, args: f.args.slice() }));
  const defaults = [];
  for (const [pred, rel] of Object.entries(ir.relations)) {
    if (!rel.functional || !rel.attrs || !Object.prototype.hasOwnProperty.call(rel.attrs, 'default')) continue;
    const entityType = rel.types[0];
    if (!known.has(entityType)) continue;
    const present = new Set(out.filter(f => f.pred === pred).map(f => canonical(f.args.slice(0, -1))));
    for (const entity of [...known.get(entityType)].sort()) {
      if (present.has(canonical([entity]))) continue;
      const fact = { pred, args: [entity, rel.attrs.default] };
      out.push(fact);
      defaults.push(fact);
    }
  }
  return { edb: sortFacts(out), defaults };
}

function valueType(value, expected, ir) {
  switch (expected) {
    case 'Int': return Number.isInteger(value);
    case 'Float': return typeof value === 'number' && Number.isFinite(value);
    case 'Bool': return typeof value === 'boolean';
    case 'String': return typeof value === 'string';
    default: break;
  }
  if (expected && expected.startsWith('Enum(')) {
    const enumName = expected.slice(5, -1);
    return typeof value === 'string' && value.startsWith('@') && ir.enumValueType[value.slice(1)] === enumName;
  }
  if (ir.types[expected] && ir.types[expected].kind === 'entity') {
    return typeof value === 'string' && value.length > 0;
  }
  return false;
}

function validateContract(ir, save) {
  const functional = new Map();
  for (const f of save.edb) {
    const rel = ir.relations[f.pred];
    if (!rel) throw new SaveError('E_SAVE_CONTRACT', `存档事实引用未声明关系 ${f.pred}`, f);
    if (rel.types.length !== f.args.length) {
      throw new SaveError('E_SAVE_CONTRACT', `${f.pred} 参数个数应为 ${rel.types.length}，实际 ${f.args.length}`, f);
    }
    f.args.forEach((v, idx) => {
      const expected = rel.types[idx];
      if (!valueType(v, expected, ir)) {
        throw new SaveError('E_SAVE_CONTRACT', `${f.pred} 第 ${idx + 1} 个参数 ${JSON.stringify(v)} 不符合 ${expected}`, f);
      }
      if (idx === rel.types.length - 1 && rel.attrs) {
        if (rel.attrs.min != null && typeof v === 'number' && v < rel.attrs.min) {
          throw new SaveError('E_SAVE_CONTRACT', `${f.pred} 值 ${v} 小于 MIN ${rel.attrs.min}`, f);
        }
        if (rel.attrs.max != null && typeof v === 'number' && v > rel.attrs.max) {
          throw new SaveError('E_SAVE_CONTRACT', `${f.pred} 值 ${v} 大于 MAX ${rel.attrs.max}`, f);
        }
      }
    });
    if (rel.functional) {
      const key = canonical(f.args.slice(0, -1));
      const map = functional.get(f.pred) || new Map();
      const val = canonical(f.args[f.args.length - 1]);
      if (map.has(key) && map.get(key) !== val) {
        throw new SaveError('E_SAVE_CONTRACT', `${f.pred} 对键 ${key} 存在功能冲突`, f);
      }
      map.set(key, val);
      functional.set(f.pred, map);
    }
  }
  // REQUIRED 属性：已出现实体若缺该属性且无法由 DEFAULT 补齐，显式拒绝
  const known = entityConstants(ir)(save.edb);
  for (const [pred, rel] of Object.entries(ir.relations)) {
    if (!rel.functional || !rel.attrs || !rel.attrs.required) continue;
    if (Object.prototype.hasOwnProperty.call(rel.attrs, 'default')) continue;
    const et = rel.types[0];
    const present = new Set(save.edb.filter(f => f.pred === pred).map(f => canonical(f.args.slice(0, -1))));
    for (const e of known.get(et) || []) {
      if (!present.has(canonical([e]))) {
        throw new SaveError('E_SAVE_CONTRACT', `REQUIRED 属性 ${pred} 缺少实体 ${e} 的值`);
      }
    }
  }
  const phases = save.edb.filter(f => f.pred === 'phase_state');
  if (phases.length !== 1 || phases[0].args.length !== 1 || !ir.phases[phases[0].args[0]]) {
    throw new SaveError('E_SAVE_CONTRACT', 'phase_state 必须唯一且属于当前系统声明的阶段');
  }
  if (save.phase !== phases[0].args[0]) {
    throw new SaveError('E_SAVE_CONTRACT', '存档 phase 字段与 phase_state 事实不一致');
  }
  for (const step of save.actionLog) {
    if (!step || typeof step.action !== 'string' || !ir.actions[step.action] ||
        !step.args || typeof step.args !== 'object' || !Array.isArray(step.draws)) {
      throw new SaveError('E_SAVE_CONTRACT', '动作日志项格式错误或引用了未声明动作', step);
    }
  }
  return true;
}

function checkRuntimeInvariants(ir, save, opts = {}) {
  const rt = new Runtime(ir, {
    seed: save.seed,
    snapshot: { edb: save.edb, rngState: save.rngState, actionLog: save.actionLog },
    content: opts.content || null,
  });
  const fconf = rt.checkFunctional(rt.facts);
  if (fconf) throw new SaveError('E_SAVE_CONTRACT', '派生事实发生功能性冲突：' + JSON.stringify(fconf));
  for (const c of ir.constraints) {
    const violations = evalGoals(c.body, {}, { facts: rt.facts, allowRandom: false });
    if (violations.length) {
      throw new SaveError('E_SAVE_CONTRACT', `存档违反不变量 ${c.name}：${canonical(violations[0])}`);
    }
  }
  return rt;
}

function deserialize(input, ir, opts = {}) {
  let save = verify(input);
  if (opts.migrations) {
    save = migrate(save, opts.migrations, { to: opts.to || ir.langVersion, ir, content: opts.content }).save;
  }
  const { edb, defaults } = applyDefaults(ir, save.edb);
  if (defaults.length) save = seal(Object.assign({}, save, { edb }));
  validateContract(ir, save);
  const runtime = checkRuntimeInvariants(ir, save, opts);
  return { save, defaults, runtime };
}

function applyOp(edb, phase, op, ir) {
  let out = edb.slice();
  let nextPhase = phase;
  switch (op.op) {
    case 'add_fact': {
      if (typeof op.pred !== 'string' || !Array.isArray(op.args)) {
        throw new SaveError('E_MIGRATION_OP', 'add_fact 需要 pred 与 args');
      }
      const fact = { pred: op.pred, args: op.args.slice() };
      const rel = ir && ir.relations[op.pred];
      if (rel && rel.functional) {
        // FUNCTIONAL 语义：同键旧元组被替换，不产生双值冲突
        const key = canonical(fact.args.slice(0, -1));
        out = out.filter(f => !(f.pred === op.pred && canonical(f.args.slice(0, -1)) === key));
      } else {
        out = out.filter(f => canonical(f) !== canonical(fact));
      }
      out.push(fact);
      break;
    }
    case 'del_fact': {
      if (typeof op.pred !== 'string') throw new SaveError('E_MIGRATION_OP', 'del_fact 需要 pred');
      out = op.args == null ? out.filter(f => f.pred !== op.pred)
        : out.filter(f => !(f.pred === op.pred && canonical(f.args) === canonical(op.args)));
      break;
    }
    case 'rename_pred': {
      if (typeof op.from !== 'string' || typeof op.to !== 'string') {
        throw new SaveError('E_MIGRATION_OP', 'rename_pred 需要 from 与 to');
      }
      out = out.map(f => f.pred === op.from ? { pred: op.to, args: f.args.slice() } : f);
      break;
    }
    case 'map_value': {
      if (typeof op.pred !== 'string' || !Number.isInteger(op.index)) {
        throw new SaveError('E_MIGRATION_OP', 'map_value 需要 pred 与 index');
      }
      const fromK = canonical(op.from);
      out = out.map(f => {
        if (f.pred !== op.pred || f.args[op.index] === undefined) return f;
        const args = f.args.slice();
        if (canonical(args[op.index]) === fromK) args[op.index] = op.to;
        return { pred: f.pred, args };
      });
      break;
    }
    case 'set_phase': {
      if (typeof op.phase !== 'string') throw new SaveError('E_MIGRATION_OP', 'set_phase 需要 phase');
      out = out.filter(f => f.pred !== 'phase_state');
      out.push({ pred: 'phase_state', args: [op.phase] });
      nextPhase = op.phase;
      break;
    }
    default:
      throw new SaveError('E_MIGRATION_OP', `未知迁移操作 ${op.op}`);
  }
  return { edb: sortFacts(out), phase: nextPhase };
}

function findMigrationPath(chain, from, to) {
  if (from === to) return { hops: [], steps: [] };
  const queue = [{ version: from, path: [from], hops: [], steps: [] }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.hops.length > 32) continue;
    for (const step of chain) {
      if (step.from !== cur.version || cur.path.includes(step.to)) continue;
      const hops = cur.hops.concat([`${step.from}→${step.to}`]);
      const steps = cur.steps.concat([step]);
      if (step.to === to) return { hops, steps };
      queue.push({ version: step.to, path: cur.path.concat([step.to]), hops, steps });
    }
  }
  throw new SaveError('E_SAVE_VERSION', `无可用迁移路径：${from} → ${to}`, {
    from, to, available: [...new Set(chain.map(s => s.from))],
  });
}

function migrate(input, table, opts = {}) {
  let save = verify(input);
  const chain = parseMigrationTable(table);
  const to = opts.to;
  if (to == null) throw new SaveError('E_SAVE_VERSION', '迁移必须指定目标版本 --to 或当前系统版本');
  const { hops, steps } = findMigrationPath(chain, save.systemVersion, to);
  let edb = save.edb, phase = save.phase;
  const changes = [];
  for (const step of steps) {
    for (const op of step.ops) {
      const beforeEdb = canonical(edb), beforePhase = phase;
      const applied = applyOp(edb, phase, op, opts.ir || null);
      edb = applied.edb; phase = applied.phase;
      changes.push({
        hop: `${step.from}→${step.to}`, op: op.op,
        active: beforeEdb !== canonical(edb) || beforePhase !== phase,
      });
    }
    save = seal(Object.assign({}, save, {
      systemVersion: step.to, edb, phase, actionLog: save.actionLog,
    }));
  }
  if (opts.ir) {
    const loaded = deserialize(save, opts.ir, { content: opts.content });
    save = loaded.save;
    return { save, hops, changes, defaults: loaded.defaults, runtime: loaded.runtime };
  }
  return { save, hops, changes, defaults: [] };
}

function replaySave(ir, save, opts = {}) {
  const checked = verify(save);
  const fresh = new Runtime(ir, { seed: checked.seed, content: opts.content || null });
  for (const step of checked.actionLog) {
    const r = fresh.execute(step.action, step.args || {}, opts.session || {});
    if (!r.ok) {
      return {
        ok: false, steps: checked.actionLog, failedStep: step, result: r,
        explain: fresh.explainUnavailable(step.action, step.args || {}, opts.session || {}),
      };
    }
  }
  const factKeys = (facts) => sortFacts(facts).map(f => canonical({ pred: f.pred, args: f.args }));
  const edbMatches = canonical(factKeys(fresh.edb.all())) === canonical(factKeys(checked.edb));
  const derivedMatches = canonical(fresh.facts.keys()) === canonical(fresh.derive().facts.keys());
  const rngMatches = fresh.rngState === checked.rngState;
  const phaseMatches = fresh.phase === checked.phase;
  return {
    ok: edbMatches && derivedMatches && rngMatches && phaseMatches,
    steps: checked.actionLog.length, stateMatches: edbMatches, derivedMatches, rngMatches, phaseMatches,
  };
}

module.exports = {
  FORMAT, LANG_VERSION, SaveError, canonical, checksumPayload, seal, verify, parseSave,
  parseMigrationTable, snapshot, applyDefaults, validateContract, checkRuntimeInvariants,
  deserialize, migrate, replaySave,
};
