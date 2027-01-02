'use strict';

// CHALK 语言版本（edition）单一来源（R2/RM-21；13 定稿 §5.1）。
//
// 0.1 = 冻结基线（languageVersion "0.9-r1"）：词法/语法/语义/存档按 v0.1 规范；需显式 --lang 0.1 回退。
// 0.2 = 13 定稿增量（languageVersion "0.2"）：新增保留字 IF/ELSE（13 §3.1），
//       以及 RM-22/23 的条件糖与边界函数；其余沿用 v0.1。
// 0.3 = R4/RM-42 增量（languageVersion "0.3"）：结构化字段块实参（S-08）；
//       0.3 是 0.2 的超集（保留字沿用 IF/ELSE，不新增关键字）。
// 0.4 = R5-2/RM-55 增量（languageVersion "0.4"）：语言可见性谓词（S-09，表体 VISIBLE WHEN + 保留字 VIEWER）；
//       0.4 是 0.3 的超集（保留字 IF/ELSE 沿用，另增 VIEWER；仅在 0.4 生效）。
// 0.5 = 条件效果增量（languageVersion "0.5"）：EFFECTS 内有界 IF/ELSE 条件分支（复用 IF/ELSE/VIEWER，
//       0 新保留字 / 错误码 / Host 方法）；0.5 是 0.4 的超集，默认仍 0.4，须显式 --lang 0.5 试用。
//
// 一个进程只运行一个语言版本（DEC-16：J2 双版本并存不做）。
// 选择顺序：显式 set()（CLI --lang / createHost({lang})）> 环境变量 CHALK_LANG > 默认 0.4。
// 默认 0.4（2027-01-01 决策 D1）：0.1 为冻结基线，需显式 --lang 0.1 / CHALK_LANG=0.1 回退；
// 0.1 全量回归入口 `node scripts/run-all.js --with-verify` 统一注入 CHALK_LANG=0.1（G-0.1 的 20/20 不因默认值而变）。
//
// 门控语义（R4/R5-2）：is02() =「具备 0.2 语言面」（0.2 / 0.3 / 0.4 均为真；0.1 恒假），
// 故 analyzer/eval 无需改名即可让条件糖与标量 MAX/MIN/CLAMP 在 0.3/0.4 下生效；
// is03() =「具备 0.3 语言面」（0.3 / 0.4 为真），供字段块解析/展开门控；
// is04() =「具备 0.4 语言面」（0.4 / 0.5 为真），供 VISIBLE WHEN / VIEWER 门控（0.1/0.2/0.3 保持拒绝）；
// is05() =「具备 0.5 语言面」（仅 0.5 为真），供 EFFECTS 条件分支门控。

const { ChalkError } = require('./diagnostics');

const EDITIONS = {
  '0.1': { id: '0.1', languageVersion: '0.9-r1', reserved: [] },
  '0.2': { id: '0.2', languageVersion: '0.2', reserved: ['IF', 'ELSE'] },
  '0.3': { id: '0.3', languageVersion: '0.3', reserved: ['IF', 'ELSE'] },
  '0.4': { id: '0.4', languageVersion: '0.4', reserved: ['IF', 'ELSE', 'VIEWER'] },
  '0.5': { id: '0.5', languageVersion: '0.5', reserved: ['IF', 'ELSE', 'VIEWER'] },
};
const DEFAULT_EDITION = '0.4';
const ENV_VAR = 'CHALK_LANG';

let active = null;

function editionOf(id) {
  const key = String(id == null ? '' : id).trim();
  return Object.prototype.hasOwnProperty.call(EDITIONS, key) ? EDITIONS[key] : null;
}

function resolveFromEnv() {
  const raw = process.env[ENV_VAR];
  if (raw == null || raw === '') return DEFAULT_EDITION;
  const e = editionOf(raw);
  if (!e) throw new ChalkError('E_ARG_TYPE', `不支持的语言版本 ${ENV_VAR}=${raw}（可选 ${Object.keys(EDITIONS).join(' / ')}）`, { phase: 'host' });
  return e.id;
}

function current() {
  if (!active) active = EDITIONS[resolveFromEnv()];
  return active;
}

function id() { return current().id; }
function is02() { const id = current().id; return id === '0.2' || id === '0.3' || id === '0.4' || id === '0.5'; }
function is03() { const id = current().id; return id === '0.3' || id === '0.4' || id === '0.5'; }
function is04() { const id = current().id; return id === '0.4' || id === '0.5'; }
function is05() { return current().id === '0.5'; }
function languageVersion() { return current().languageVersion; }
function reserved() { return current().reserved; }

function set(editionId) {
  const e = editionOf(editionId);
  if (!e) throw new ChalkError('E_ARG_TYPE', `不支持的语言版本: ${editionId}（可选 ${Object.keys(EDITIONS).join(' / ')}）`, { phase: 'host' });
  active = e;
  return e;
}

function reset() { active = null; }
function list() { return Object.keys(EDITIONS); }

module.exports = {
  EDITIONS, ENV_VAR, DEFAULT_EDITION,
  current, id, is02, is03, is04, is05, languageVersion, reserved, set, reset, list,
};
