'use strict';

/**
 * CHALK R5-3 / RM-52：J3 离线重标工具（DEC-16）。
 *
 * 定位：语义未变档的存档（`languageVersion` 升档后运行语义不变的版本对）允许离线重标——
 * 只改写存档信封顶层 `languageVersion` 并重算 `checksum`；表数据、`rng`、`revision`、
 * `actionLog`、`systemVersion`、`contentPack`、`schemaVersion` 一律不动。
 *
 * 语义未变档判定（单一来源 `EQUIVALENT_TRANSITIONS`）：
 *   - 0.2 → 0.3：0.3 仅新增编译期字段块实参（S-08，模板展开期糖），运行语义不变；
 *   - 0.2 → 0.4、0.3 → 0.4：0.4 仅新增读时可见性谓词（S-09，actor 模式只作用于读路径），
 *     写/约束/存档/重放/完整性为系统模式（全量），存档内容语义不变。
 * 语义变化档（0.1 → 0.2+，0.2 边界钳制与条件糖改变命令结果）与降级（0.4 → 0.3/0.2 等）
 * 一律拒绝（`E_MIGRATION_OP`），不做自动迁移（J2 双版本并存不做，DEC-16）。
 *
 * 本模块为纯内存层（`src/persist/` 不得 require IO，见 scripts/scan-no-game-terms.js 规则 2）；
 * 文件读写由独立离线脚本 `scripts/save-relabel.js` 完成（不进 `src/cli.js`：0.1 套件约束
 * CLI 仅可 require `./host/api`，且 `src/persist/` 不得 IO）。
 * 本工具不读模型：信封级重标后由目标版本引擎的 `load`/`replay` 做模型契约与重放校验；
 * 不新增错误码、不新增 Host 方法（纯离线工具，非 Host API 调用路径）。
 */

const { ChalkError } = require('../core/diagnostics');
const { checksumOf } = require('../core/canonical');
const { EDITIONS, list: listEditions } = require('../core/lang');
const { validateSaveEnvelope } = require('./save');

// 语义未变档（升档方向）。顺序即规范顺序；不得静默加入语义变化档（须由 DEC 单独立项）。
const EQUIVALENT_TRANSITIONS = [
  { from: '0.2', to: '0.3', rationale: '0.3 仅新增编译期字段块实参（S-08），运行语义不变' },
  { from: '0.2', to: '0.4', rationale: '0.2→0.3→0.4 两个版本均不改变存档内容语义（字段块仅展开期糖；可见性谓词仅读时 actor 过滤）' },
  { from: '0.3', to: '0.4', rationale: '0.4 可见性谓词仅读时 actor 过滤；写/约束/存档/重放/完整性为系统模式全量' },
];

function relabelErr(code, message, data) {
  return new ChalkError(code, message, { phase: 'save', data });
}

// J3 离线重标目标仅限语义未变档历史版本（0.5 为条件效果新 edition，不在等价重标范围）。
const RELABEL_TARGETS = ['0.1', '0.2', '0.3', '0.4'];

function argErr(message) {
  return new ChalkError('E_ARG_TYPE', message, { phase: 'host' });
}

/** 由存档的 languageVersion 值（"0.9-r1" / "0.2" / "0.3" / "0.4"）反查 edition 定义。 */
function editionOfLanguageVersion(lv) {
  for (const id of Object.keys(EDITIONS)) {
    if (EDITIONS[id].languageVersion === lv) return EDITIONS[id];
  }
  return null;
}

function editionOf(id) {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(EDITIONS, id)) return null;
  return EDITIONS[id];
}

function isEquivalentTransition(fromId, toId) {
  return EQUIVALENT_TRANSITIONS.some(t => t.from === fromId && t.to === toId);
}

function allowedTransitions() {
  return EQUIVALENT_TRANSITIONS.map(t => ({ from: t.from, to: t.to }));
}

/**
 * 纯内存重标（不改调用方对象）。
 * @param {object} save 存档对象（未校验）
 * @param {{ to: string }} options to = 目标 edition id（'0.2' | '0.3' | '0.4'）
 * @returns {{ save: object, changed: boolean, from: string, to: string,
 *            languageVersionBefore: string, languageVersionAfter: string,
 *            checksumBefore: string, checksumAfter: string }}
 */
function relabelSave(save, options = {}) {
  const toId = options.to;
  const toEd = RELABEL_TARGETS.includes(toId) ? editionOf(toId) : null;
  if (!toEd) {
    throw argErr(`不支持的目标语言版本: ${toId == null ? '(缺失)' : toId}（可选 ${RELABEL_TARGETS.join(' / ')}）`);
  }

  // 1) 信封级校验（含 checksum / 日志连续性 / 顶层键白名单）；languageVersion 另行按版本表判定
  validateSaveEnvelope(save, { anyLanguage: true });

  // 2) 源版本识别
  const fromEd = editionOfLanguageVersion(save.languageVersion);
  if (!fromEd) {
    throw relabelErr('E_SAVE_FORMAT', `不支持的 languageVersion: ${save.languageVersion}`, {
      languageVersion: save.languageVersion,
    });
  }

  const base = {
    from: fromEd.id,
    to: toEd.id,
    languageVersionBefore: fromEd.languageVersion,
    languageVersionAfter: toEd.languageVersion,
    checksumBefore: save.checksum,
  };

  // 3) 同版本：幂等空操作
  if (fromEd.id === toEd.id) {
    return Object.assign({ save, changed: false }, base, { checksumAfter: save.checksum });
  }

  // 4) 仅允许语义未变档升档；语义变化档与降级一律拒绝（J3 不承诺自动迁移）
  if (!isEquivalentTransition(fromEd.id, toEd.id)) {
    const semanticChange = fromEd.id === '0.1';
    throw relabelErr(
      'E_MIGRATION_OP',
      `拒绝重标 languageVersion ${fromEd.languageVersion} → ${toEd.languageVersion}：` +
      (semanticChange
        ? '0.1 与 0.2+ 之间属语义变化档（边界钳制/条件糖改变命令结果），J3 不重标，请用目标语言版本重建存档'
        : 'J3 仅支持语义未变档升档（0.2→0.3、0.2→0.4、0.3→0.4），不支持降级'),
      Object.assign({}, base, { semanticChange, allowed: allowedTransitions() }),
    );
  }

  // 5) 只改 languageVersion + checksum；其余字段逐字段保持
  const doc = JSON.parse(JSON.stringify(save));
  doc.languageVersion = toEd.languageVersion;
  const body = {};
  for (const k of Object.keys(doc)) if (k !== 'checksum') body[k] = doc[k];
  doc.checksum = checksumOf(body);

  // 6) 重标后再做一次信封级校验（结构/日志/校验和）
  validateSaveEnvelope(doc, { anyLanguage: true });

  return Object.assign({ save: doc, changed: true }, base, { checksumAfter: doc.checksum });
}

module.exports = {
  EQUIVALENT_TRANSITIONS,
  allowedTransitions,
  editionOfLanguageVersion,
  isEquivalentTransition,
  relabelSave,
};
