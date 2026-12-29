#!/usr/bin/env node
'use strict';

/**
 * EXP-0002 传统基线 A：表格配置 + 通用求值器（零第三方依赖）。
 * 用法：node baseline.js <input.json>  或  echo '<input.json>' | node baseline.js
 * 输出 JSON：{ ok, value, codes, contributions, winners, blocked, explain }
 */
const fs = require('fs');
const path = require('path');

const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

function whenOk(when, ctx) {
  if (!when) return true;
  if (when.op === '<') return ctx.hp < when.value;
  if (when.op === '<=') return ctx.hp <= when.value;
  if (when.op === '>') return ctx.hp > when.value;
  if (when.op === '>=') return ctx.hp >= when.value;
  if (when.op === '=' || when.op === '==') return ctx.hp === when.value;
  throw new Error(`不支持的 when.op: ${when.op}`);
}

function collect(input, cfg) {
  const ctx = { hp: input.hp };
  const sources = [];
  const blocked = [];
  const push = (ref, tier, policy, when, amount, extra) => {
    if (!whenOk(when, ctx)) {
      blocked.push({ ref, reason: 'condition' });
      return;
    }
    sources.push(Object.assign({ ref, tier, policy, amount, reason: null }, extra || {}));
  };
  // 叠层事件按数组顺序执行（cap / REFRESH）
  const cap = Number(String(cfg.stackCap).replace(/^cap\((\d+)\)$/, '$1'));
  const layers = [];
  for (const ev of input.stacks || []) {
    if (ev.op === 'ATTACH') {
      const existing = layers.find((l) => l.ref === ev.ref);
      if (existing) existing.amount = ev.value;
      else layers.push({ ref: ev.ref, amount: ev.value, when: ev.when || null });
    } else if (ev.op === 'DETACH') {
      const idx = layers.findIndex((l) => l.ref === ev.ref);
      if (idx >= 0) layers.splice(idx, 1);
    }
  }
  for (const row of cfg.tiers) {
    if (row.policy === 'forbid') {
      if (input[row.source] === true) push(row.ref, row.tier, 'forbid', null, input.base);
      continue;
    }
    if (row.source === 'stack') {
      const active = layers.slice(0, cap);
      for (const l of active) push(l.ref, row.tier, 'add', l.when, l.amount);
      for (const l of layers.slice(cap)) {
        if (whenOk(l.when, ctx)) blocked.push({ ref: l.ref, reason: 'cap' });
        else blocked.push({ ref: l.ref, reason: 'condition' });
      }
      continue;
    }
    for (const item of input[row.source] || []) {
      const amount = row.policy === 'mul'
        ? 1 + Number(item[row.ratioField]) / Number(row.scale)
        : Number(item[row.valueField || 'value']);
      push(item.ref, row.tier, row.policy, item.when || null, amount,
        row.policy === 'override' ? { tierValue: item.tier, rank: item.rank } : null);
    }
  }
  return { sources, blocked, ctx };
}

function evaluate(input, cfg) {
  const { sources, blocked, ctx } = collect(input, cfg);
  const forbidden = sources.some((s) => s.policy === 'forbid');
  if (forbidden) {
    for (const s of sources) if (s.policy !== 'forbid') blocked.push({ ref: s.ref, reason: 'forbid' });
    return {
      ok: true, value: input.base, codes: [], contributions: [], winners: [],
      blocked: blocked.sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.reason < b.reason ? -1 : 1)),
      explain: `基础值: ${input.base}\n禁止优先: 有效值 ${input.base}（全部修饰被挡）`,
    };
  }
  let acc = input.base;
  const contributions = [];
  const winners = [];
  const tiers = Array.from(new Set(sources.map((s) => s.tier))).sort((a, b) => a - b);
  let failCode = null;
  for (const tier of tiers) {
    const group = sources.filter((s) => s.tier === tier);
    const policy = group[0].policy;
    if (policy === 'add') {
      acc += group.reduce((sum, s) => sum + s.amount, 0);
      for (const s of group) { contributions.push(s.ref); winners.push(s.ref); }
    } else if (policy === 'mul') {
      acc *= group.reduce((prod, s) => prod * s.amount, 1);
      for (const s of group) { contributions.push(s.ref); winners.push(s.ref); }
    } else if (policy === 'override') {
      const byTier = new Map();
      for (const s of group) {
        const t = s.tierValue === undefined ? tier : s.tierValue;
        if (!byTier.has(t)) byTier.set(t, []);
        byTier.get(t).push(s);
      }
      contributions.length = 0;
      winners.length = 0;
      let prevWinner = null;
      for (const t of Array.from(byTier.keys()).sort((a, b) => a - b)) {
        const list = byTier.get(t);
        const distinct = Array.from(new Set(list.map((s) => s.amount)));
        if (distinct.length > 1) {
          failCode = 'E_OVERRIDE_TIE';
          for (const s of list) blocked.push({ ref: s.ref, reason: 'tie' });
          break;
        }
        if (prevWinner) blocked.push({ ref: prevWinner, reason: 'override' });
        acc = list[0].amount;
        contributions.length = 0;
        winners.length = 0;
        contributions.push(list[0].ref);
        winners.push(list[0].ref);
        for (const s of list) if (s !== list[0]) blocked.push({ ref: s.ref, reason: 'tie' });
        prevWinner = list[0].ref;
      }
      if (failCode) break;
    }
  }
  blocked.sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.reason < b.reason ? -1 : 1));
  return {
    ok: !failCode,
    value: failCode ? null : acc,
    codes: failCode ? [failCode] : [],
    contributions: contributions.sort(),
    winners: winners.sort(),
    blocked,
    explain: `基础值: ${input.base}\n贡献: ${contributions.join(', ') || '无'}\n有效值: ${failCode ? '失败(' + failCode + ')' : acc}`,
  };
}

function main() {
  const raw = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : fs.readFileSync(0, 'utf8');
  process.stdout.write(JSON.stringify(evaluate(JSON.parse(raw), CONFIG), null, 2) + '\n');
}

if (require.main === module) main();
module.exports = { evaluate, CONFIG };
