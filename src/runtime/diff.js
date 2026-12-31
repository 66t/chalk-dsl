'use strict';

function cloneTables(tables) {
  const out = Object.create(null);
  for (const name of Object.keys(tables || {})) {
    out[name] = tables[name].map(r => r.slice());
  }
  return out;
}

function cloneSaveTables(model, tables) {
  const out = Object.create(null);
  const has = (obj, k) => obj && Object.prototype.hasOwnProperty.call(obj, k);
  for (const [name, table] of Object.entries(model.tables)) {
    if (table.storage !== 'save') continue;
    const rows = (has(tables, name) && tables[name]) || [];
    out[name] = rows.map(r => r.slice());
  }
  return out;
}

function keyValues(table, row) {
  return table.keyIndex.map(i => row[i]);
}

function keyOfValues(values) {
  return JSON.stringify(values);
}

function keyOf(table, row) {
  return keyOfValues(keyValues(table, row));
}

function sortRowsByKey(table, rows) {
  return rows
    .map(r => ({ row: r, key: keyOf(table, r) }))
    .sort((a, b) => (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)))
    .map(x => x.row);
}

/**
 * 稳定 diff：
 * [{ table, added:[row], removed:[row], changed:[{key,before,after,changes:[{column,before,after}]}] }]
 * 仅包含发生变化的表；表按名称排序；行按功能键排序；列按表列顺序。
 */
function diffTables(model, before, after) {
  const out = [];
  const tableNames = Object.keys(model.tables).filter(n => model.tables[n].storage === 'save').sort();
  for (const name of tableNames) {
    const table = model.tables[name];
    const bRows = (before && before[name]) || [];
    const aRows = (after && after[name]) || [];
    // 以功能键建索引：调用前 runtime 已保证存档表功能键唯一（提交前扫描 + 写路径拒绝），
    // 因此这里不会覆盖丢行；若未来放宽写入语义，必须先改为保留重复键的表示。
    const bMap = new Map();
    const aMap = new Map();
    for (const r of bRows) bMap.set(keyOf(table, r), r);
    for (const r of aRows) aMap.set(keyOf(table, r), r);
    const added = [];
    const removed = [];
    const changed = [];
    for (const [k, row] of aMap) {
      if (!bMap.has(k)) added.push(row);
    }
    for (const [k, row] of bMap) {
      if (!aMap.has(k)) removed.push(row);
    }
    const commonKeys = [...aMap.keys()].filter(k => bMap.has(k)).sort();
    for (const k of commonKeys) {
      const bRow = bMap.get(k);
      const aRow = aMap.get(k);
      const changes = [];
      for (let i = 0; i < table.columns.length; i++) {
        if (!Object.is(bRow[i], aRow[i])) {
          changes.push({ column: table.columns[i].name, before: bRow[i], after: aRow[i] });
        }
      }
      if (changes.length) {
        changed.push({ key: keyValues(table, aRow), before: bRow.slice(), after: aRow.slice(), changes });
      }
    }
    const sortFn = (r1, r2) => {
      const k1 = keyOf(table, r1);
      const k2 = keyOf(table, r2);
      return k1 < k2 ? -1 : (k1 > k2 ? 1 : 0);
    };
    added.sort(sortFn);
    removed.sort(sortFn);
    if (added.length || removed.length || changed.length) {
      out.push({ table: name, added, removed, changed });
    }
  }
  return out;
}

module.exports = {
  cloneTables,
  cloneSaveTables,
  keyValues,
  keyOfValues,
  keyOf,
  sortRowsByKey,
  diffTables,
};
