'use strict';

/**
 * 应用层：规则工程（工程发现 / 最近打开 / 新建模板 / 历史快照目录）。
 *
 * 只做「文件与目录」层面的事：扫描内置示例与用户规则书、解析工程描述、
 * 维护最近打开列表、生成新建规则书的模板。所有规则语义仍然只经 Host（workspace.open /
 * command.execute / save.*）；本模块不解析规则、不改语言语义、不产生游戏数据。
 *
 * 同时供 CLI（src/cli.js）与 Workbench（workbench/server.js）使用。
 */

const fs = require('fs');
const path = require('path');

/** 工作台自身的数据目录（历史快照与最近列表），位于工作区根内，由 .gitignore 忽略。 */
const DATA_DIR = '.chalk-workbench';

const EXAMPLE_NAMES = {
  tictactoe: { name: '井字棋', description: '3×3 落子，三连即胜' },
  gomoku: { name: '五子棋', description: '棋盘连成五子' },
  blackjack: { name: '21 点', description: '抽牌与点数合计' },
  workshop: { name: '工坊经营', description: '库存、金币与批量出货' },
  darkhand: { name: '暗牌对决', description: '隐藏手牌与摆牌摊牌' },
  minesweeper: { name: '扫雷', description: '翻开安全格，避开地雷' },
  chess: { name: '国际象棋', description: '走子、易位与升变' },
  xiangqi: { name: '中国象棋', description: '走子与吃子' },
  doudizhu: { name: '斗地主', description: '叫牌与出牌' },
  tetris: { name: '俄罗斯方块', description: '方块下落与消行' },
  zhajinhua: { name: '炸金花', description: '发牌与比牌' },
};

function isInsideDir(root, abs) {
  const rel = path.relative(root, abs);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel));
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

/** 工程 id → 历史目录用的安全名（仅 ASCII 字母数字、下划线、连字符）。 */
function slugOf(id) {
  const s = String(id || '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return s || 'project';
}

function historyRel(id) {
  return `${DATA_DIR}/history/${slugOf(id)}`;
}

function historyAbs(rootDir, id) {
  return path.join(rootDir, ...historyRel(id).split('/'));
}

/** 某一步的快照相对路径（相对工作区根，交给 Host save.save/load/replay 使用）。 */
function stepSnapshotRel(id, step) {
  return `${historyRel(id)}/step-${step}.json`;
}

/** 列出 examples-v0.4 下的内置示例（含 five-games 子目录）；不存在时返回空数组。 */
function listExamples(rootDir) {
  const base = path.join(rootDir, 'examples-v0.4');
  const out = [];
  function scan(dir, prefix) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (e) {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
      if (ent.name === 'five-games') {
        scan(path.join(dir, ent.name), `${prefix}/${ent.name}`);
        continue;
      }
      const sysAbs = path.join(dir, ent.name, 'system.chalk');
      if (!fs.existsSync(sysAbs)) continue;
      const contentAbs = path.join(dir, ent.name, 'content.chalkc');
      const id = `${prefix}/${ent.name}`;
      const meta = EXAMPLE_NAMES[ent.name] || { name: ent.name, description: '' };
      out.push({
        id,
        name: meta.name,
        description: meta.description,
        system: `${id}/system.chalk`,
        content: fs.existsSync(contentAbs) ? `${id}/content.chalkc` : null,
        kind: 'example',
      });
    }
  }
  scan(base, 'examples-v0.4');
  return out;
}

/** 列出用户新建的规则书（projects/<名称>/system.chalk）。 */
function listUserProjects(rootDir) {
  const base = path.join(rootDir, 'projects');
  const out = [];
  let entries;
  try {
    entries = fs.readdirSync(base, { withFileTypes: true });
  } catch (e) {
    return out;
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
    const sysAbs = path.join(base, ent.name, 'system.chalk');
    if (!fs.existsSync(sysAbs)) continue;
    const contentAbs = path.join(base, ent.name, 'content.chalkc');
    out.push({
      id: `projects/${ent.name}`,
      name: ent.name,
      description: '自建规则书',
      system: `projects/${ent.name}/system.chalk`,
      content: fs.existsSync(contentAbs) ? `projects/${ent.name}/content.chalkc` : null,
      kind: 'project',
    });
  }
  return out;
}

/**
 * 解析工程描述：id 必须是工作区内形如 `a/b` 的相对目录，且目录内有 system.chalk。
 * 返回 { id, name, description, system, content } 或 { error }。
 */
function resolveProject(rootDir, rawId) {
  if (typeof rawId !== 'string' || rawId.trim() === '') return { error: '缺少工程 id' };
  const id = rawId.trim().replace(/\\/g, '/').replace(/\/+$/, '');
  if (id.indexOf('\0') !== -1 || id.indexOf(':') !== -1) return { error: '工程路径非法' };
  if (id[0] === '/' || /(^|\/)\.\.(\/|$)/.test(id) || /(^|\/)\.(\/|$)/.test(id)) {
    return { error: '工程路径非法' };
  }
  const abs = path.resolve(rootDir, id);
  if (!isInsideDir(rootDir, abs)) return { error: '工程路径越出工作区' };
  let realRoot;
  let realDir;
  try {
    realRoot = fs.realpathSync(rootDir);
    realDir = fs.realpathSync(abs);
  } catch (e) {
    return { error: '工程不存在' };
  }
  if (!isInsideDir(realRoot, realDir)) return { error: '工程路径越出工作区' };
  const sysAbs = path.join(realDir, 'system.chalk');
  if (!fs.existsSync(sysAbs)) return { error: '工程缺少 system.chalk' };
  const contentAbs = path.join(realDir, 'content.chalkc');
  const base = path.basename(realDir);
  const meta = EXAMPLE_NAMES[base] || { name: base, description: '' };
  const isExample = id.startsWith('examples-v0.4/');
  return {
    id,
    name: meta.name,
    description: meta.description,
    system: `${id}/system.chalk`,
    content: fs.existsSync(contentAbs) ? `${id}/content.chalkc` : null,
    kind: isExample ? 'example' : 'project',
  };
}

function recentFilePath(rootDir) {
  return path.join(rootDir, DATA_DIR, 'recent.json');
}

function listRecent(rootDir) {
  try {
    const raw = fs.readFileSync(recentFilePath(rootDir), 'utf8');
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string')
      .map((r) => ({ id: r.id, name: r.name, system: r.system || null, openedAt: r.openedAt || null }));
  } catch (e) {
    return [];
  }
}

/** 记录最近打开：按 id 去重、置顶，最多 8 条；写盘失败不影响主流程。 */
function rememberRecent(rootDir, project) {
  const prev = listRecent(rootDir).filter((r) => r.id !== project.id);
  const next = [{ id: project.id, name: project.name, system: project.system, openedAt: new Date().toISOString() }]
    .concat(prev).slice(0, 8);
  try {
    const file = recentFilePath(rootDir);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf8');
  } catch (e) { /* 最近列表是便利信息，不阻塞打开 */ }
  return next;
}

const PROJECT_NAME_RE = /^[A-Za-z0-9_\-\u4e00-\u9fa5]{1,32}$/;

function templateSystem() {
  return [
    'MODULE rulebook',
    '',
    'TABLE Config {',
    '  id Int PRIMARY KEY',
    '  limit Int',
    '}',
    '',
    'SAVE TABLE Counter {',
    '  id Int PRIMARY KEY',
    '  n Int',
    '}',
    '',
    'RULE WithinLimit(id) {',
    '  Counter(id, n)',
    '  Config(id, limit)',
    '  n < limit',
    '}',
    '',
    'RULE ReachedLimit(id) {',
    '  Counter(id, n)',
    '  Config(id, limit)',
    '  n >= limit',
    '}',
    '',
    'OPERATION Bump(id: Int) {',
    '  REQUIRES {',
    '    WithinLimit(id)',
    '    Counter(id, n)',
    '  }',
    '  WHERE {',
    '    next_n = n + 1',
    '  }',
    '  EFFECTS {',
    '    set Counter(id) { n = next_n }',
    '  }',
    '}',
    '',
    'COMMAND bump(id: Int) -> Bump(id)',
    '',
  ].join('\n');
}

function templateContent(name) {
  const pack = String(name).replace(/"/g, '\\"');
  return [
    `CONTENT PACK "${pack}" VERSION 1;`,
    '',
    'Config: (1, 3);',
    'Counter: (1, 0);',
    '',
  ].join('\n');
}

/**
 * 新建规则书：在 workDir 下写 system.chalk + content.chalkc。
 * 只在写模式下由 server 调用；返回描述或 { error }。
 */
function createProject(rootDir, rawName) {
  const name = String(rawName == null ? '' : rawName).trim();
  if (!PROJECT_NAME_RE.test(name)) return { error: '名称只能是 1–32 个中文、字母、数字、下划线或连字符' };
  const id = `projects/${name}`;
  const dirAbs = path.resolve(rootDir, 'projects', name);
  if (!isInsideDir(path.resolve(rootDir), dirAbs)) return { error: '名称非法' };
  if (fs.existsSync(dirAbs)) return { error: '已存在同名规则书' };
  try {
    fs.mkdirSync(dirAbs, { recursive: true });
    fs.writeFileSync(path.join(dirAbs, 'system.chalk'), templateSystem(), 'utf8');
    fs.writeFileSync(path.join(dirAbs, 'content.chalkc'), templateContent(name), 'utf8');
  } catch (e) {
    return { error: '创建规则书失败' };
  }
  return resolveProject(rootDir, id);
}

/** 清空某工程的历史快照目录（仅工作台自己的数据目录内）。 */
function resetHistory(rootDir, id) {
  const abs = historyAbs(rootDir, id);
  const dataRoot = path.join(rootDir, DATA_DIR, 'history');
  if (!isInsideDir(dataRoot, abs)) return;
  try { fs.rmSync(abs, { recursive: true, force: true }); } catch (e) { /* ignore */ }
}

/** 删除某一步及之后的快照文件（退回后截断未来）。 */
function removeSnapshotsFrom(rootDir, id, fromStep) {
  const abs = historyAbs(rootDir, id);
  let names;
  try { names = fs.readdirSync(abs); } catch (e) { return; }
  for (const n of names) {
    const m = /^step-(\d+)\.json$/.exec(n);
    if (!m) continue;
    if (Number(m[1]) >= fromStep) {
      try { fs.unlinkSync(path.join(abs, n)); } catch (e) { /* ignore */ }
    }
  }
}

module.exports = {
  DATA_DIR,
  EXAMPLE_NAMES,
  slugOf,
  historyRel,
  historyAbs,
  stepSnapshotRel,
  listExamples,
  listUserProjects,
  resolveProject,
  listRecent,
  rememberRecent,
  createProject,
  resetHistory,
  removeSnapshotsFrom,
  templateSystem,
  templateContent,
};
