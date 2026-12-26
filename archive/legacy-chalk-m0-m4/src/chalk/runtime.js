/* CHALK v1.0 Runtime — stratified least-fixpoint evaluation, proof trees, declarative action transactions, replay. */
'use strict';

const keyOf = (args) => JSON.stringify(args);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

class FactSet {
  constructor() { this.byPred = new Map(); }
  static from(facts) {
    const fs = new FactSet();
    for (const f of facts) fs.add(f.pred, f.args);
    return fs;
  }
  clone() {
    const out = new FactSet();
    for (const [pred, map] of this.byPred) out.byPred.set(pred, new Map(map));
    return out;
  }
  add(pred, args) {
    if (!this.byPred.has(pred)) this.byPred.set(pred, new Map());
    this.byPred.get(pred).set(keyOf(args), args);
  }
  del(pred, args) {
    const m = this.byPred.get(pred);
    if (m) m.delete(keyOf(args));
  }
  has(pred, args) {
    const m = this.byPred.get(pred);
    return !!(m && m.has(keyOf(args)));
  }
  get(pred) {
    const m = this.byPred.get(pred);
    return m ? [...m.values()] : [];
  }
  all() {
    const out = [];
    for (const [pred, m] of this.byPred) for (const args of m.values()) out.push({ pred, args });
    return out;
  }
  keys() {
    const out = [];
    for (const [pred, m] of this.byPred) for (const k of m.keys()) out.push(pred + '(' + k + ')');
    return out.sort();
  }
}

function evalExpr(expr, binding) {
  switch (expr.kind) {
    case 'Num': return expr.value;
    case 'VarRef':
      if (!(expr.name in binding) || binding[expr.name] === undefined) throw new Error('未绑定变量 ?' + expr.name);
      return binding[expr.name];
    case 'CompareExpr': return compare(expr.op, evalExpr(expr.lhs, binding), evalExpr(expr.rhs, binding));
    case 'Unary': return -evalExpr(expr.expr, binding);
    case 'Binary': {
      const l = evalExpr(expr.lhs, binding), r = evalExpr(expr.rhs, binding);
      switch (expr.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': if (r === 0) throw new Error('除数为 0'); return l / r;
        case '%': if (r === 0) throw new Error('取模除数为 0'); return l % r;
        default: throw new Error('未知算术运算 ' + expr.op);
      }
    }
    case 'Call': {
      const a = expr.args.map(x => evalExpr(x, binding));
      switch (expr.fn) {
        case 'min': return Math.min(...a);
        case 'max': return Math.max(...a);
        case 'floor': return Math.floor(a[0]);
        case 'ceil': return Math.ceil(a[0]);
        case 'abs': return Math.abs(a[0]);
        default: throw new Error('未知纯函数 ' + expr.fn);
      }
    }
    default: throw new Error('未知表达式 ' + expr.kind);
  }
}

function compare(op, l, r) {
  switch (op) {
    case '<': return l < r;
    case '<=': return l <= r;
    case '>': return l > r;
    case '>=': return l >= r;
    case '==': return eq(l, r);
    case '!=': return !eq(l, r);
    default: throw new Error('未知比较 ' + op);
  }
}

function termValue(t, binding) {
  switch (t.kind) {
    case 'Var': return binding[t.name];
    case 'EnumLit': return '@' + t.value;
    case 'Lit': return t.value;
    case 'Const': return t.name;
    default: throw new Error('未知项 ' + t.kind);
  }
}

function unifyAtom(atom, tuple, binding) {
  const out = Object.assign({}, binding);
  for (let i = 0; i < atom.args.length; i++) {
    const a = atom.args[i], v = tuple[i];
    if (a.kind === 'Var') {
      if (a.name in out) { if (!eq(out[a.name], v)) return null; }
      else out[a.name] = v;
    } else {
      if (!eq(termValue(a, out), v)) return null;
    }
  }
  return out;
}

function goalsVars(goals) {
  const out = new Set();
  const visit = (gs) => {
    for (const g of gs) {
      if (g.kind === 'Atom') for (const a of g.args) if (a.kind === 'Var') out.add(a.name);
      else if (g.kind === 'Neg') for (const a of g.atom.args) if (a.kind === 'Var') out.add(a.name);
      else if (g.kind === 'Agg') { out.add(g.var); visit(g.body); }
      else if (g.kind === 'Assign' || g.kind === 'Random' || g.kind === 'Roll') out.add(g.var);
    }
  };
  visit(goals);
  return out;
}

function evalGoals(goals, initial, ctx) {
  const { facts, allowRandom, rngCtx } = ctx;
  let bindings = [Object.assign({ _premises: [] }, initial)];
  for (const g of goals) {
    const next = [];
    for (const b of bindings) {
      switch (g.kind) {
        case 'Atom': {
          for (const tuple of facts.get(g.pred)) {
            const u = unifyAtom(g, tuple, b);
            if (u) {
              u._premises = (b._premises || []).concat([{ pred: g.pred, args: tuple }]);
              next.push(u);
            }
          }
          break;
        }
        case 'Neg': {
          const args = g.atom.args.map(a => termValue(a, b));
          if (!facts.has(g.atom.pred, args)) next.push(b);
          break;
        }
        case 'Assign': {
          const v = evalExpr(g.expr, b);
          if (g.var in b) { if (eq(b[g.var], v)) next.push(b); }
          else { const u = Object.assign({}, b); u[g.var] = v; next.push(u); }
          break;
        }
        case 'Compare': {
          if (compare(g.op, evalExpr(g.lhs, b), evalExpr(g.rhs, b))) next.push(b);
          break;
        }
        case 'Agg': {
          const innerVars = goalsVars(g.body);
          const outerVars = Object.keys(b).filter(k => !k.startsWith('_') && innerVars.has(k));
          const groups = new Map();
          const innerSols = evalGoals(g.body, b, { facts, allowRandom: false, rngCtx });
          for (const s of innerSols) {
            const gk = JSON.stringify(outerVars.map(k => s[k]));
            if (!groups.has(gk)) groups.set(gk, []);
            groups.get(gk).push(s[g.aggVar]);
          }
          for (const vals of groups.values()) {
            let result;
            switch (g.fn) {
              case 'COUNT': result = vals.length; break;
              case 'SUM': result = vals.reduce((x, y) => x + y, 0); break;
              case 'PRODUCT': result = vals.reduce((x, y) => x * y, 1); break;
              case 'MIN': result = Math.min(...vals); break;
              case 'MAX': result = Math.max(...vals); break;
              default: throw new Error('未知聚合 ' + g.fn);
            }
            const u = Object.assign({}, b);
            u[g.var] = result;
            u._aggPremises = vals.length;
            next.push(u);
          }
          if (g.fn === 'COUNT' && groups.size === 0) {
            const u = Object.assign({}, b); u[g.var] = 0; next.push(u);
          }
          break;
        }
        case 'Random': {
          if (!allowRandom || !rngCtx) throw new Error('RANDOM 仅允许在 ACTION WHERE 中');
          const u = Object.assign({}, b);
          u[g.var] = rngCtx.draw('RANDOM', [g.lo, g.hi]);
          next.push(u);
          break;
        }
        case 'Roll': {
          if (!allowRandom || !rngCtx) throw new Error('ROLL 仅允许在 ACTION WHERE 中');
          const u = Object.assign({}, b);
          u[g.var] = rngCtx.draw('ROLL', [g.sides]);
          next.push(u);
          break;
        }
        default: throw new Error('未知目标 ' + g.kind);
      }
    }
    bindings = next;
    if (!bindings.length) break;
  }
  return bindings;
}

function nextRandom(state) {
  let t = (state + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: t | 0, value };
}

class Runtime {
  constructor(ir, opts = {}) {
    this.ir = ir;
    this.seed = opts.seed == null ? 1 : opts.seed;
    this.rngState = this.seed | 0;
    this.version = 0;
    this.actionLog = [];
    this.events = [];
    this.edb = new FactSet();
    this.proofs = new Map();
    this._content = opts.content || null;
    if (opts.snapshot) {
      for (const f of opts.snapshot.edb) this.edb.add(f.pred, f.args);
      this.rngState = opts.snapshot.rngState | 0;
      this.actionLog = JSON.parse(JSON.stringify(opts.snapshot.actionLog || []));
      this.version = opts.snapshot.version == null ? this.actionLog.length : opts.snapshot.version;
    } else if (opts.content) {
      for (const f of opts.content.facts) this.edb.add(f.pred, f.args);
    }
    const phases = Object.keys(ir.phases);
    if (phases.length && !this.edb.get('phase_state').length) this.edb.add('phase_state', [phases[0]]);
    this.derive();
  }

  get phase() {
    const cur = this.edb.get('phase_state');
    return cur.length ? cur[0][0] : null;
  }

  derive(edb) {
    const facts = (edb || this.edb).clone();
    const proofs = new Map();
    const limit = 20000;
    let steps = 0;
    for (const stratum of this.ir.strata) {
      let changed = true;
      while (changed) {
        changed = false;
        for (const rid of stratum) {
          const r = this.ir.rules.find(x => x.id === rid);
          const sols = evalGoals(r.body, {}, { facts, allowRandom: false, rngCtx: null });
          for (const s of sols) {
            const args = r.head.args.map(a => termValue(a, s));
            if (args.some(v => v === undefined)) continue;
            const k = keyOf(args);
            if (!facts.has(r.head.pred, args)) {
              facts.add(r.head.pred, args);
              proofs.set(r.head.pred + '(' + k + ')', {
                ruleId: r.id, ruleName: r.name, pred: r.head.pred, args,
                premises: s._premises || [],
              });
              changed = true;
              if (++steps > limit) throw new Error('E_EVAL_LIMIT：派生步数超过 ' + limit);
            }
          }
        }
      }
    }
    if (!edb) { this.proofs = proofs; this.facts = facts; }
    return { facts, proofs };
  }

  allFacts() { return this.derive().facts; }

  query(pred, pattern = {}) {
    return this.derive().facts.get(pred).filter(args =>
      Object.entries(pattern).every(([idx, val]) => eq(args[Number(idx)], val))
    );
  }

  prove(pred, args) {
    const key = pred + '(' + keyOf(args) + ')';
    if (this.edb.has(pred, args)) return { fact: key, source: 'EDB' };
    const p = this.proofs.get(key);
    if (!p) return null;
    return {
      fact: key,
      source: 'RULE ' + p.ruleName,
      premises: p.premises.map(x => this.prove(x.pred, x.args) || { fact: x.pred + '(' + keyOf(x.args) + ')', source: 'EDB' }),
    };
  }

  explainUnavailable(actionName, args = {}, session = {}) {
    const action = this.ir.actions[actionName];
    if (!action) return { reason: 'E_UNDEFINED', message: '动作 ' + actionName + ' 不存在' };
    const allowed = this.ir.phases[this.phase]?.allowed || [];
    if (!allowed.includes(actionName)) return { reason: 'PHASE_NOT_ALLOWED', phase: this.phase };
    const binding = this.bindParams(action, args, session);
    if (binding.error) return binding;
    const facts = this.allFacts();
    let bindings = [binding];
    for (const g of action.requires) {
      const res = [];
      for (const b of bindings) {
        for (const r of evalGoals([g], b, { facts, allowRandom: false })) res.push(r);
      }
      if (!res.length) return { reason: 'UNAVAILABLE', failedGoal: g, bindings: bindings.length };
      bindings = res;
    }
    return { reason: 'UNAVAILABLE', failedStage: 'WHERE' };
  }

  bindParams(action, args, session) {
    const b = {};
    for (const p of action.params) {
      if (args[p.var] !== undefined) b[p.var] = args[p.var];
      else if (p.var === 'self' && session.self !== undefined) b[p.var] = session.self;
      else return { error: 'E_ARITY', message: `动作 ${action.name} 缺少参数 ?${p.var}` };
    }
    return b;
  }

  applyEffects(draft, effects, binding) {
    for (const e of effects) {
      const args = e.atom.args.map(a => (
        ['Var', 'EnumLit', 'Lit', 'Const'].includes(a.kind) ? termValue(a, binding) : evalExpr(a, binding)
      ));
      if (args.some(v => v === undefined)) throw new Error('EFFECTS 存在未绑定变量');
      if (e.op === 'add') draft.add(e.atom.pred, args);
      else if (e.op === 'del') draft.del(e.atom.pred, args);
      else if (e.op === 'set') {
        const rel = this.ir.relations[e.atom.pred];
        if (!rel || !rel.functional) throw new Error('E_FUNC_SET：set 目标不是 FUNCTIONAL');
        const key = keyOf(args.slice(0, -1));
        for (const old of draft.get(e.atom.pred)) {
          if (keyOf(old.slice(0, -1)) === key) draft.del(e.atom.pred, old);
        }
        draft.add(e.atom.pred, args);
      }
    }
  }

  checkFunctional(facts) {
    for (const [name, rel] of Object.entries(this.ir.relations)) {
      if (!rel.functional) continue;
      const seen = new Map();
      for (const tuple of facts.get(name)) {
        const k = keyOf(tuple.slice(0, -1));
        if (seen.has(k) && !eq(seen.get(k), tuple[tuple.length - 1])) {
          return { pred: name, key: k, values: [seen.get(k), tuple[tuple.length - 1]] };
        }
        seen.set(k, tuple[tuple.length - 1]);
      }
    }
    return null;
  }

  execute(actionName, args = {}, session = {}) {
    const action = this.ir.actions[actionName];
    if (!action) return { ok: false, reason: 'E_UNDEFINED', message: '动作 ' + actionName + ' 不存在' };
    const allowed = this.ir.phases[this.phase]?.allowed || [];
    if (!allowed.includes(actionName)) return { ok: false, reason: 'PHASE_NOT_ALLOWED', phase: this.phase };
    const pb = this.bindParams(action, args, session);
    if (pb.error) return { ok: false, ...pb };

    const oldFacts = this.allFacts();
    const reqs = evalGoals(action.requires, pb, { facts: oldFacts, allowRandom: false, rngCtx: null });
    if (!reqs.length) return { ok: false, ...this.explainUnavailable(actionName, args, session) };

    const rngState0 = this.rngState;
    const rngCtx = {
      state: rngState0,
      draws: [],
      draw: (kind, params) => {
        const r = nextRandom(rngCtx.state);
        rngCtx.state = r.state;
        let value;
        if (kind === 'ROLL') value = 1 + Math.floor(r.value * params[0]);
        else value = params[0] + r.value * (params[1] - params[0]);
        rngCtx.draws.push({ kind, params, value });
        return value;
      },
    };
    const wheres = evalGoals(action.where, Object.assign({}, pb, reqs[0]), {
      facts: oldFacts, allowRandom: true, rngCtx,
    });
    if (!wheres.length) return { ok: false, reason: 'UNAVAILABLE', failedStage: 'WHERE' };

    const binding = Object.assign({}, pb, reqs[0], wheres[0]);
    const draft = this.edb.clone();
    try {
      this.applyEffects(draft, action.effects, binding);

      // Phase advance (evaluated on draft + derived facts before final commit)
      const preAll = this.derive(draft).facts;
      const phaseDecl = this.ir.phases[this.phase];
      if (phaseDecl) {
        for (const adv of phaseDecl.advances) {
          const hit = evalGoals(adv.when, {}, { facts: preAll, allowRandom: false }).length > 0;
          if (hit) {
            for (const old of draft.get('phase_state')) draft.del('phase_state', old);
            draft.add('phase_state', [adv.to]);
            break;
          }
        }
      }

      const newAll = this.derive(draft);
      const fconf = this.checkFunctional(newAll.facts);
      if (fconf) {
        return { ok: false, reason: 'E_FUNCTIONAL_CONFLICT', message: JSON.stringify(fconf) };
      }
      for (const c of this.ir.constraints) {
        const violations = evalGoals(c.body, {}, { facts: newAll.facts, allowRandom: false });
        if (violations.length) {
          return { ok: false, reason: 'E_INVARIANT', constraint: c.name, binding: violations[0] };
        }
      }

      // Commit
      const diff = this.factDiff(oldFacts, newAll.facts);
      this.edb = draft;
      this.proofs = newAll.proofs;
      this.facts = newAll.facts;
      this.rngState = rngCtx.state;
      this.version++;
      this.actionLog.push({ action: actionName, args: JSON.parse(JSON.stringify(args)), draws: rngCtx.draws });
      this.events.push({ version: this.version, action: actionName, diff });
      return { ok: true, version: this.version, phase: this.phase, draws: rngCtx.draws, diff, events: diff };
    } catch (e) {
      // Transaction rollback: state, RNG and proofs remain untouched
      return { ok: false, reason: 'E_RUNTIME', message: e.message };
    }
  }

  factDiff(oldF, newF) {
    const a = new Set(oldF.keys()), b = new Set(newF.keys());
    return [
      ...[...b].filter(k => !a.has(k)).map(k => ({ fact: k, op: '+' })),
      ...[...a].filter(k => !b.has(k)).map(k => ({ fact: k, op: '-' })),
    ];
  }

  replay(log = this.actionLog, opts = {}) {
    const fresh = new Runtime(this.ir, { seed: opts.seed == null ? this.seed : opts.seed, content: this._content });
    for (const step of log) {
      const r = fresh.execute(step.action, step.args || {}, opts.session || {});
      if (!r.ok) return { ok: false, failedStep: step, result: r };
    }
    const same = eq(this.edb.keys(), fresh.edb.keys()) && eq(this.facts.keys(), fresh.facts.keys());
    return { ok: same, steps: log.length, stateMatches: same };
  }
}

module.exports = { FactSet, Runtime, evalGoals, evalExpr, nextRandom };
