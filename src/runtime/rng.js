'use strict';

const { ChalkError } = require('../core/diagnostics');

class Rng {
  constructor(seed = 0, state = null) {
    if (!Number.isSafeInteger(seed)) {
      throw new ChalkError('E_ARG_TYPE', `RNG 种子必须为安全整数: ${seed}`, { phase: 'load' });
    }
    this.seed = seed;
    this.state = (state == null ? (seed >>> 0) : (state >>> 0)) >>> 0;
    this.draws = [];
  }

  clone() {
    return new Rng(this.seed, this.state);
  }

  /** mulberry32 单步；闭区间 [lo, hi]。 */
  random(lo, hi) {
    if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi)) {
      throw new ChalkError('E_EVAL_RANDOM', 'RANDOM 参数必须为安全整数', { phase: 'command' });
    }
    if (lo > hi) {
      throw new ChalkError('E_EVAL_RANDOM', `RANDOM 下界 ${lo} 大于上界 ${hi}`, { phase: 'command' });
    }
    const range = hi - lo + 1;
    if (!Number.isSafeInteger(range) || range <= 0) {
      throw new ChalkError('E_EVAL_RANDOM', 'RANDOM 区间超出安全整数范围', { phase: 'command' });
    }
    let s = (this.state + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const u = (t ^ (t >>> 14)) >>> 0;
    this.state = s;
    const value = lo + (u % range);
    this.draws.push({ lo, hi, value, stateAfter: s });
    return value;
  }

  snapshot() {
    return { seed: this.seed, state: this.state };
  }
}

module.exports = { Rng };
