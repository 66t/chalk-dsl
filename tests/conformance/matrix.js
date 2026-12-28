#!/usr/bin/env node
'use strict';

// R2 特性矩阵一致性测试（R2-7）：13 项 Must 特性，每项 >=2 正例 + >=1 负例。
// 全部经 Host API 执行：workspace.open（装载/拒绝）+ query.run（行期望/错误码）。
// 用法：node tests/conformance/matrix.js

const fs = require('fs');
const path = require('path');
const { removeTmpDir, tmpRel } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const { createHost } = require(path.join(ROOT, 'src', 'host', 'api.js'));
const TMP_REL = tmpRel(`conformance-matrix-${process.pid}`);

const SHOP_SYSTEM = `TYPE Gold
TABLE Item { id Int PRIMARY KEY name String kind String price Int }
TABLE Tag { item_id Int tag String PRIMARY KEY }
SAVE TABLE Player { id Int PRIMARY KEY gold Int }
SAVE TABLE Bag { player_id Int item_id Int qty Int KEY(player_id, item_id) }
TABLE Edge { a Int b Int KEY(a, b) }
RULE Owned(p, i, q) { Bag(p, i, q) }
RULE Affordable(p, i) { Player(p, g), Item(i, n, k, pr), g >= pr }
RULE Connected(a, b) { Reach(a, b) }
RULE RichP(p) { Rich(p, g) }
VIEW Rich AS SELECT p.id AS player, p.gold AS gold FROM Player AS p WHERE p.gold >= 20
VIEW ItemAll AS SELECT * FROM Item AS i
VIEW BigSpend AS SELECT i.kind AS kind, SUM(b.qty * i.price) AS amount FROM Bag AS b JOIN Item AS i ON b.item_id = i.id GROUP BY i.kind HAVING SUM(b.qty * i.price) >= 10
VIEW Reach AS SELECT e.a AS src, e.b AS dst FROM Edge AS e UNION SELECT r.src AS src, e.b AS dst FROM Reach AS r JOIN Edge AS e ON r.dst = e.a
VIEW Reach2 AS SELECT e.a AS src, e.b AS dst FROM Edge AS e UNION SELECT r.src AS src, e.b AS dst FROM Reach2 AS r JOIN Edge AS e ON r.dst = e.a UNION SELECT r.src AS src, e2.b AS dst FROM Reach2 AS r JOIN Edge AS e1 ON r.dst = e1.a JOIN Edge AS e2 ON e1.b = e2.a
`;

const SHOP_CONTENT = `CONTENT PACK "confshop" VERSION 1;
Item: (1, "Sword", "weapon", 20), (2, "Potion", "consumable", 5), (3, "Shield", "armor", 15), (4, "Herb", "consumable", 3);
Tag: (1, "metal"), (1, "sharp"), (2, "liquid");
Player: (1, 30), (2, 8), (3, 0);
Bag: (1, 1, 1), (1, 2, 2), (2, 2, 1);
Edge: (1, 2), (2, 3), (5, 6);
`;

const INF_SYSTEM = `TYPE T
TABLE S { n Int PRIMARY KEY }
VIEW Inf AS SELECT s.n AS n FROM S AS s UNION SELECT i.n + 1 AS n FROM Inf AS i
`;

const INF_CONTENT = `CONTENT PACK "inf" VERSION 1;
S: (1);
`;

const FIX_SYSTEM = `TYPE T
TABLE E { a Int b Int KEY(a, b) }
RULE P(a, b) { E(a, b) }
RULE P(a, c) { P(a, b), E(b, c) }
VIEW Has14 AS SELECT e.a AS a, EXISTS (SELECT q.b FROM P AS q WHERE q.a = 1 AND q.b = 4) AS f FROM E AS e WHERE e.a = 1
VIEW Four AS SELECT p.a AS a, (SELECT q.b FROM P AS q WHERE q.a = 1 AND q.b = 4) AS four FROM P AS p
`;

const FIX_CONTENT = `CONTENT PACK "fix" VERSION 1;
E: (1, 2), (2, 3), (3, 4);
`;

const FIXTURES = {
  shop: { system: SHOP_SYSTEM, content: SHOP_CONTENT },
  inf: { system: INF_SYSTEM, content: INF_CONTENT, evalLimit: 200 },
  fix: { system: FIX_SYSTEM, content: FIX_CONTENT },
};

// 每项：{ feature, id, model, query, rows } 正例；{ feature, id, model, query, error } 查询负例；
// { feature, id, modelErr, system, error } 装载负例。
const CASES = [
  // ---- 1. SELECT DISTINCT ----
  { feature: 'SELECT DISTINCT', id: 'M-DIST-P1', model: 'shop', query: 'SELECT DISTINCT kind FROM Item ORDER BY kind ASC', rows: [['armor'], ['consumable'], ['weapon']] },
  { feature: 'SELECT DISTINCT', id: 'M-DIST-P2', model: 'shop', query: 'SELECT kind FROM Item ORDER BY kind ASC', rows: [['armor'], ['consumable'], ['weapon']] },
  { feature: 'SELECT DISTINCT', id: 'M-DIST-N1', model: 'shop', query: 'SELECT DISTINCT i.kind AS k, i.name AS k FROM Item AS i', error: 'E_SEM_DUPLICATE' },

  // ---- 2. FROM 表/视图/子查询 ----
  { feature: 'FROM', id: 'M-FROM-P1', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i ORDER BY i.id ASC', rows: [['Sword'], ['Potion'], ['Shield'], ['Herb']] },
  { feature: 'FROM', id: 'M-FROM-P2', model: 'shop', query: 'SELECT t.kind AS kind, t.n AS n FROM (SELECT kind, COUNT(*) AS n FROM Item GROUP BY kind) AS t WHERE t.n >= 2 ORDER BY kind ASC', rows: [['consumable', 2]] },
  { feature: 'FROM', id: 'M-FROM-P3', model: 'shop', query: 'SELECT player, gold FROM Rich ORDER BY player ASC', rows: [[1, 30]] },
  { feature: 'FROM', id: 'M-FROM-N1', model: 'shop', query: 'SELECT t.x AS x FROM (SELECT i.price AS p, i.name AS p FROM Item AS i) AS t', error: 'E_SEM_DUPLICATE' },
  { feature: 'FROM', id: 'M-FROM-N2', model: 'shop', query: 'SELECT t.x AS x FROM (SELECT i.id AS x FROM Item AS i)', error: 'E_PARSE_EXPECTED' },

  // ---- 3. JOIN ON ----
  { feature: 'JOIN ON', id: 'M-JOIN-P1', model: 'shop', query: 'SELECT b.player_id AS p, i.name AS nm FROM Bag AS b JOIN Item AS i ON b.item_id = i.id ORDER BY p ASC, nm ASC', rows: [[1, 'Potion'], [1, 'Sword'], [2, 'Potion']] },
  { feature: 'JOIN ON', id: 'M-JOIN-P2', model: 'shop', query: 'SELECT b.player_id AS p, i.name AS nm FROM Bag AS b JOIN Item AS i ON b.item_id = i.id JOIN Player AS pl ON pl.id = b.player_id WHERE pl.gold >= 20 ORDER BY nm ASC', rows: [[1, 'Potion'], [1, 'Sword']] },
  { feature: 'JOIN ON', id: 'M-JOIN-N1', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i JOIN Bag AS b ON i.price', error: 'E_TYPE_MISMATCH' },
  { feature: 'JOIN ON', id: 'M-JOIN-N2', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i JOIN Bag AS b ON i.id = i.name', error: 'E_TYPE_MISMATCH' },

  // ---- 4. WHERE ----
  { feature: 'WHERE', id: 'M-WHERE-P1', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i WHERE i.price >= 15 ORDER BY nm ASC', rows: [['Shield'], ['Sword']] },
  { feature: 'WHERE', id: 'M-WHERE-P2', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i WHERE i.kind = "consumable" AND i.price < 5 ORDER BY nm ASC', rows: [['Herb']] },
  { feature: 'WHERE', id: 'M-WHERE-N1', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i WHERE i.price', error: 'E_TYPE_MISMATCH' },

  // ---- 5. GROUP BY ----
  { feature: 'GROUP BY', id: 'M-GROUP-P1', model: 'shop', query: 'SELECT i.kind AS kind, COUNT(*) AS n FROM Item AS i GROUP BY i.kind ORDER BY kind ASC', rows: [['armor', 1], ['consumable', 2], ['weapon', 1]] },
  { feature: 'GROUP BY', id: 'M-GROUP-P2', model: 'shop', query: 'SELECT i.price >= 15 AS big, COUNT(*) AS n FROM Item AS i GROUP BY i.price >= 15 ORDER BY big ASC', rows: [[false, 2], [true, 2]] },
  { feature: 'GROUP BY', id: 'M-GROUP-P3', model: 'shop', query: 'SELECT i.kind AS kind, SUM(i.price) AS total FROM Item AS i GROUP BY i.kind HAVING SUM(i.price) > 10 ORDER BY total DESC', rows: [['weapon', 20], ['armor', 15]] },
  { feature: 'GROUP BY', id: 'M-GROUP-N1', model: 'shop', query: 'SELECT i.kind AS kind, i.name AS nm FROM Item AS i GROUP BY i.kind', error: 'E_SEM_AGG_GROUP' },
  { feature: 'GROUP BY', id: 'M-GROUP-N2', model: 'shop', query: 'SELECT * FROM Item AS i GROUP BY i.kind', error: 'E_SEM_AGG_GROUP' },
  { feature: 'GROUP BY', id: 'M-GROUP-N3', model: 'shop', query: 'SELECT i.kind AS kind FROM Item AS i GROUP BY i.kind HAVING i.price > 10', error: 'E_SEM_AGG_GROUP' },
  { feature: 'GROUP BY', id: 'M-GROUP-N4', model: 'shop', query: 'SELECT COUNT(*) AS n FROM Item AS i WHERE EXISTS (SELECT b.item_id FROM Bag AS b WHERE b.item_id = i.id)', error: 'E_SEM_AGG_GROUP' },
  { feature: 'GROUP BY', id: 'M-GROUP-N5', model: 'shop', query: 'SELECT COUNT(*) AS n FROM Item AS i JOIN Bag AS b ON EXISTS (SELECT x.item_id FROM Bag AS x WHERE x.item_id = i.id)', error: 'E_SEM_AGG_GROUP' },
  // 复审 A13：聚合实参内的相关子查询同样拒绝（与 SUM(x + (SELECT …)) 同口径）
  { feature: 'GROUP BY', id: 'M-GROUP-N6', model: 'shop', query: 'SELECT SUM((SELECT MAX(b.qty) FROM Bag AS b WHERE b.player_id = i.id)) AS s FROM Item AS i', error: 'E_SEM_AGG_GROUP' },

  // ---- 6. HAVING ----
  { feature: 'HAVING', id: 'M-HAVING-P1', model: 'shop', query: 'SELECT i.kind AS kind, COUNT(*) AS n FROM Item AS i GROUP BY i.kind HAVING COUNT(*) >= 2 ORDER BY kind ASC', rows: [['consumable', 2]] },
  { feature: 'HAVING', id: 'M-HAVING-P2', model: 'shop', query: 'SELECT i.kind AS kind, SUM(i.price) AS total FROM Item AS i GROUP BY i.kind HAVING SUM(i.price) >= 20 ORDER BY total ASC', rows: [['weapon', 20]] },
  { feature: 'HAVING', id: 'M-HAVING-N1', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i HAVING i.id > 1', error: 'E_SEM_AGG_GROUP' },
  { feature: 'HAVING', id: 'M-HAVING-N2', model: 'shop', query: 'SELECT i.kind AS kind, COUNT(*) AS n FROM Item AS i GROUP BY i.kind HAVING COUNT(*)', error: 'E_TYPE_MISMATCH' },
  { feature: 'HAVING', id: 'M-HAVING-N3', model: 'shop', query: 'SELECT i.kind AS kind, COUNT(*) AS n FROM Item AS i GROUP BY i.kind HAVING n >= 2', error: 'E_SEM_UNDEFINED' },

  // ---- 7. ORDER BY ----
  { feature: 'ORDER BY', id: 'M-ORDER-P1', model: 'shop', query: 'SELECT i.name AS nm, i.price AS price FROM Item AS i ORDER BY price DESC, nm ASC', rows: [['Sword', 20], ['Shield', 15], ['Potion', 5], ['Herb', 3]] },
  { feature: 'ORDER BY', id: 'M-ORDER-P2', model: 'shop', query: 'SELECT i.kind AS price FROM Item AS i ORDER BY price ASC', rows: [['armor'], ['consumable'], ['weapon']] },
  // M-ORDER-P3/P4：字面量排序键（§4.4，非位置引用）——常量键下全键相等，按完整结果行升序决胜
  { feature: 'ORDER BY', id: 'M-ORDER-P3', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i ORDER BY 1 DESC', rows: [[1], [2], [3], [4]] },
  { feature: 'ORDER BY', id: 'M-ORDER-P4', model: 'shop', query: 'SELECT i.id AS id, i.price AS price FROM Item AS i ORDER BY 2 DESC', rows: [[1, 20], [2, 5], [3, 15], [4, 3]] },
  { feature: 'ORDER BY', id: 'M-ORDER-N1', model: 'shop', query: 'SELECT i.name AS nm FROM Item AS i ORDER BY i.nope', error: 'E_SEM_UNDEFINED' },

  // ---- 8. LIMIT ----
  { feature: 'LIMIT', id: 'M-LIMIT-P1', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i ORDER BY id ASC LIMIT 2', rows: [[1], [2]] },
  { feature: 'LIMIT', id: 'M-LIMIT-P2', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i ORDER BY id ASC LIMIT 0', rows: [] },
  { feature: 'LIMIT', id: 'M-LIMIT-P3', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i ORDER BY id DESC LIMIT 10', rows: [[4], [3], [2], [1]] },
  { feature: 'LIMIT', id: 'M-LIMIT-N1', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i LIMIT 2', error: 'E_SEM_LIMIT_ORDER' },

  // ---- 9. UNION ----
  { feature: 'UNION', id: 'M-UNION-P1', model: 'shop', query: 'SELECT id AS x FROM Item WHERE price >= 15 UNION SELECT item_id AS x FROM Bag ORDER BY x ASC', rows: [[1], [2], [3]] },
  { feature: 'UNION', id: 'M-UNION-P2', model: 'shop', query: 'SELECT 1 AS x FROM Item UNION SELECT 2.5 AS x FROM Item ORDER BY x ASC', rows: [[1], [2.5]] },
  { feature: 'UNION', id: 'M-UNION-P3', model: 'shop', query: 'SELECT 1 AS x FROM Item UNION SELECT 1.0 AS x FROM Item ORDER BY x ASC', rows: [[1]] },
  { feature: 'UNION', id: 'M-UNION-N1', model: 'shop', query: 'SELECT id FROM Item UNION SELECT player_id, item_id FROM Bag', error: 'E_SEM_ARITY' },
  { feature: 'UNION', id: 'M-UNION-N2', model: 'shop', query: 'SELECT i.name AS x FROM Item AS i UNION SELECT i.price AS x FROM Item AS i', error: 'E_TYPE_MISMATCH' },
  { feature: 'UNION', id: 'M-UNION-N3', model: 'shop', query: 'SELECT id AS x FROM Item ORDER BY x ASC UNION SELECT item_id AS x FROM Bag', error: 'E_PARSE_UNEXPECTED' },

  // ---- 10. 聚合 COUNT/SUM/MIN/MAX/PRODUCT ----
  { feature: '聚合', id: 'M-AGG-P1', model: 'shop', query: 'SELECT COUNT(*) AS n, COUNT(i.price) AS n2 FROM Item AS i', rows: [[4, 4]] },
  { feature: '聚合', id: 'M-AGG-P2', model: 'shop', query: 'SELECT SUM(i.price) AS s, MIN(i.price) AS mn, MAX(i.price) AS mx, PRODUCT(i.price) AS p FROM Item AS i', rows: [[43, 3, 20, 4500]] },
  { feature: '聚合', id: 'M-AGG-P3', model: 'shop', query: 'SELECT COUNT(*) AS n, SUM(i.price) AS s, PRODUCT(i.price) AS p FROM Item AS i WHERE i.id > 100', rows: [[0, 0, 1]] },
  { feature: '聚合', id: 'M-AGG-P4', model: 'shop', query: 'SELECT SUM(i.price * 0.5) AS s FROM Item AS i', rows: [[21.5]] },
  // 复审 A13：聚合实参为非相关标量子查询（逐行求值，每组为常量 20）：4 行 × 20 = 80
  { feature: '聚合', id: 'M-AGG-P5', model: 'shop', query: 'SELECT SUM((SELECT MAX(i2.price) FROM Item AS i2)) AS s FROM Item AS i', rows: [[80]] },
  { feature: '聚合', id: 'M-AGG-N1', model: 'shop', query: 'SELECT MIN(i.price) AS m FROM Item AS i WHERE i.id > 100', error: 'E_EVAL_EMPTY_MINMAX' },
  { feature: '聚合', id: 'M-AGG-N2', model: 'shop', query: 'SELECT SUM(i.name) AS s FROM Item AS i', error: 'E_TYPE_MISMATCH' },
  { feature: '聚合', id: 'M-AGG-N3', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i WHERE COUNT(*) > 1', error: 'E_SEM_AGG_POSITION' },
  { feature: '聚合', id: 'M-AGG-N4', model: 'shop', query: 'SELECT SUM(COUNT(*)) AS x FROM Item', error: 'E_SEM_AGG_POSITION' },
  { feature: '聚合', id: 'M-AGG-N5', model: 'shop', query: 'SELECT SUM(*) AS s FROM Item', error: 'E_SEM_ARITY' },
  { feature: '聚合', id: 'M-AGG-N6', model: 'shop', query: 'SELECT COUNT(*) AS n FROM Item AS i JOIN Bag AS b ON COUNT(*) > 1', error: 'E_SEM_AGG_POSITION' },
  { feature: '聚合', id: 'M-AGG-N7', model: 'shop', query: 'SELECT COUNT(*) AS n FROM Item AS i GROUP BY COUNT(*)', error: 'E_SEM_AGG_POSITION' },

  // ---- 11. IN / EXISTS / 标量子查询 ----
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P1', model: 'shop', query: 'SELECT i.id AS iid FROM Item AS i WHERE i.id IN (SELECT b.item_id FROM Bag AS b WHERE b.player_id = 1) ORDER BY iid ASC', rows: [[1], [2]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P2', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i WHERE i.id IN (1, 3, 9) ORDER BY id ASC', rows: [[1], [3]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P3', model: 'shop', query: 'SELECT p.id AS pid FROM Player AS p WHERE EXISTS (SELECT b.item_id FROM Bag AS b WHERE b.player_id = p.id) ORDER BY pid ASC', rows: [[1], [2]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P4', model: 'shop', query: 'SELECT p.id AS pid FROM Player AS p WHERE NOT EXISTS (SELECT b.item_id FROM Bag AS b WHERE b.player_id = p.id) ORDER BY pid ASC', rows: [[3]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P5', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i WHERE i.id NOT IN (SELECT b.item_id FROM Bag AS b WHERE b.player_id = 99) ORDER BY id ASC', rows: [[1], [2], [3], [4]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P6', model: 'shop', query: 'SELECT p.id AS pid, (SELECT SUM(b.qty) FROM Bag AS b WHERE b.player_id = p.id) AS qty FROM Player AS p ORDER BY pid ASC', rows: [[1, 3], [2, 1], [3, 0]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-P7', model: 'shop', query: 'SELECT (SELECT MAX(i.price) FROM Item AS i) AS mx FROM Player AS p WHERE p.id = 1', rows: [[20]] },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N1', model: 'shop', query: 'SELECT (SELECT b.qty FROM Bag AS b WHERE b.player_id = 99) AS q FROM Player AS p WHERE p.id = 1', error: 'E_EVAL_SUBQUERY' },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N2', model: 'shop', query: 'SELECT p.id AS pid, (SELECT i.price FROM Item AS i) AS x FROM Player AS p', error: 'E_EVAL_SUBQUERY' },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N3', model: 'shop', query: 'SELECT (SELECT i.id, i.price FROM Item AS i) AS x FROM Player AS p', error: 'E_SEM_SUBQUERY' },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N4', model: 'shop', query: 'SELECT t.x AS x FROM Player AS p JOIN (SELECT b.item_id AS x FROM Bag AS b WHERE b.player_id = p.id) AS t ON t.x = p.id', error: 'E_SEM_SUBQUERY' },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N5', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i WHERE i.id IN (SELECT i.name FROM Item AS i)', error: 'E_TYPE_MISMATCH' },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N6', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i WHERE i.id IN (SELECT b.player_id, b.item_id FROM Bag AS b)', error: 'E_SEM_SUBQUERY' },
  { feature: 'IN/EXISTS/标量子查询', id: 'M-SUBQ-N7', model: 'shop', query: 'SELECT i.id AS id FROM Item AS i WHERE i.id IN ()', error: 'E_SEM_ARITY' },

  // ---- 12. 视图 ----
  { feature: '视图', id: 'M-VIEW-P1', model: 'shop', query: 'SELECT player, gold FROM Rich ORDER BY gold DESC', rows: [[1, 30]] },
  { feature: '视图', id: 'M-VIEW-P2', model: 'shop', query: 'SELECT kind, amount FROM BigSpend ORDER BY kind ASC', rows: [['consumable', 15], ['weapon', 20]] },
  { feature: '视图', id: 'M-VIEW-P3', model: 'shop', query: 'SELECT p FROM RichP ORDER BY p ASC', rows: [[1]] },
  { feature: '视图', id: 'M-VIEW-P4', model: 'shop', query: 'SELECT a.id AS id, a.name AS nm FROM ItemAll AS a ORDER BY id ASC', rows: [[1, 'Sword'], [2, 'Potion'], [3, 'Shield'], [4, 'Herb']] },
  { feature: '视图', id: 'M-VIEW-P5', model: 'shop', query: 'SELECT * FROM ItemAll AS a ORDER BY a.id ASC', rows: [[1, 'Sword', 'weapon', 20], [2, 'Potion', 'consumable', 5], [3, 'Shield', 'armor', 15], [4, 'Herb', 'consumable', 3]] },
  // A01 回归：视图依赖递归规则关系，应在规则最小不动点之后求值一次（不遗留中间态、不对中间态报错）
  { feature: '视图', id: 'M-VIEW-P6', model: 'fix', query: 'SELECT a, f FROM Has14 ORDER BY a ASC', rows: [[1, true]] },
  { feature: '视图', id: 'M-VIEW-P7', model: 'fix', query: 'SELECT a, four FROM Four ORDER BY a ASC', rows: [[1, 4], [2, 4], [3, 4]] },
  { feature: '视图', id: 'M-VIEW-N1', modelErr: true, system: 'TYPE T\nTABLE A { x Int PRIMARY KEY }\nVIEW A AS SELECT a.x AS x FROM A AS a\n', error: 'E_SEM_DUPLICATE' },
  { feature: '视图', id: 'M-VIEW-N2', modelErr: true, system: 'TYPE T\nTABLE A { x Int PRIMARY KEY }\nVIEW V AS SELECT a.x AS x FROM A AS a\nOPERATION op(x: Int) { EFFECTS { add V(x) } }\n', error: 'E_SEM_UNDEFINED' },
  { feature: '视图', id: 'M-VIEW-N3', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nRULE MR(a) { MV(a) }\nVIEW MV AS SELECT r.a AS a FROM MR AS r\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '视图', id: 'M-VIEW-N4', modelErr: true, system: 'TYPE T\nTABLE A { x Int PRIMARY KEY }\nTABLE B { x Int PRIMARY KEY }\nVIEW V AS SELECT * FROM A AS a JOIN B AS b ON a.x = b.x\n', error: 'E_SEM_DUPLICATE' },

  // ---- 13. 递归视图 ----
  { feature: '递归视图', id: 'M-REC-P1', model: 'shop', query: 'SELECT src, dst FROM Reach ORDER BY src ASC, dst ASC', rows: [[1, 2], [1, 3], [2, 3], [5, 6]] },
  { feature: '递归视图', id: 'M-REC-P2', model: 'shop', query: 'SELECT COUNT(*) AS n FROM Reach', rows: [[4]] },
  { feature: '递归视图', id: 'M-REC-P3', model: 'shop', query: 'SELECT a, b FROM Connected ORDER BY a ASC, b ASC', rows: [[1, 2], [1, 3], [2, 3], [5, 6]] },
  { feature: '递归视图', id: 'M-REC-P4', model: 'shop', query: 'SELECT src, dst FROM Reach2 ORDER BY src ASC, dst ASC', rows: [[1, 2], [1, 3], [2, 3], [5, 6]] },
  { feature: '递归视图', id: 'M-REC-N1', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT r.a AS x FROM R AS r\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N2', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT e.a AS x FROM E AS e UNION SELECT COUNT(*) AS x FROM R\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N3', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT e.a AS x FROM E AS e UNION SELECT r.x AS x FROM R AS r WHERE NOT EXISTS (SELECT e.b FROM E AS e WHERE e.b = r.x)\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N4', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT e.a AS x FROM E AS e UNION SELECT r.x AS x FROM R AS r ORDER BY x ASC\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N5', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT r.x AS x FROM R AS r UNION SELECT e.a AS x FROM E AS e\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N6', model: 'inf', openErr: true, error: 'E_EVAL_LIMIT' },
  { feature: '递归视图', id: 'M-REC-N7', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT e.a AS x FROM E AS e UNION SELECT r.x AS x FROM R AS r WHERE r.x NOT IN (SELECT e.b FROM E AS e)\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N8', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT e.a AS x FROM E AS e UNION SELECT r.x AS x FROM R AS r WHERE NOT (r.x = 1)\n', error: 'E_SEM_VIEW_RECURSION' },
  { feature: '递归视图', id: 'M-REC-N9', modelErr: true, system: 'TYPE T\nTABLE E { a Int b Int KEY(a, b) }\nVIEW R AS SELECT e.a AS x FROM E AS e UNION SELECT r.x AS x FROM R AS r WHERE r.x = (SELECT MAX(q.x) FROM R AS q)\n', error: 'E_SEM_VIEW_RECURSION' },
];

function cleanupTmp() {
  removeTmpDir(path.join(ROOT, TMP_REL));
}

function runMatrix() {
  const tmpAbs = path.join(ROOT, TMP_REL);
  cleanupTmp();
  fs.mkdirSync(tmpAbs, { recursive: true });
  const host = createHost({ rootDir: ROOT });
  const opened = new Map();
  const wsFor = (id) => {
    if (opened.has(id)) return opened.get(id);
    const fx = FIXTURES[id];
    if (!fx) throw new Error(`未知 fixture=${id}`);
    fs.writeFileSync(path.join(tmpAbs, `${id}.chalk`), fx.system, 'utf8');
    fs.writeFileSync(path.join(tmpAbs, `${id}.chalkc`), fx.content, 'utf8');
    const input = {
      systemPaths: [`${TMP_REL}/${id}.chalk`],
      contentPaths: [`${TMP_REL}/${id}.chalkc`],
    };
    if (fx.evalLimit != null) input.evalLimit = fx.evalLimit;
    const env = host.invoke('workspace.open', input);
    if (!env.ok) throw new Error(`fixture ${id} 打开失败: ${env.code} ${env.message}`);
    opened.set(id, env.data.workspaceId);
    return env.data.workspaceId;
  };
  let seq = 0;
  const results = [];
  try {
    for (const c of CASES) {
      let ok = false;
      let detail = '';
      try {
        if (c.modelErr) {
          const name = `err-${++seq}.chalk`;
          fs.writeFileSync(path.join(tmpAbs, name), c.system, 'utf8');
          const env = host.invoke('workspace.open', { systemPaths: [`${TMP_REL}/${name}`] });
          if (env.ok === false) {
            ok = env.code === c.error;
            detail = ok ? '' : `实际 ${env.code}，期望 ${c.error}`;
          } else {
            detail = `期望装载失败 ${c.error}，实际成功`;
          }
        } else if (c.openErr) {
          // 装载期不变量自检会求值视图：发散递归视图应在 open 时报 E_EVAL_LIMIT
          const fx = FIXTURES[c.model];
          const name = `${c.model}-open-${++seq}`;
          fs.writeFileSync(path.join(tmpAbs, `${name}.chalk`), fx.system, 'utf8');
          fs.writeFileSync(path.join(tmpAbs, `${name}.chalkc`), fx.content, 'utf8');
          const input = {
            systemPaths: [`${TMP_REL}/${name}.chalk`],
            contentPaths: [`${TMP_REL}/${name}.chalkc`],
          };
          if (fx.evalLimit != null) input.evalLimit = fx.evalLimit;
          const env = host.invoke('workspace.open', input);
          if (env.ok === false) {
            ok = env.code === c.error;
            detail = ok ? '' : `实际 ${env.code}，期望 ${c.error}`;
          } else {
            host.invoke('workspace.close', { workspaceId: env.data.workspaceId });
            detail = `期望 ${c.error}，实际成功打开`;
          }
        } else {
          const wsId = wsFor(c.model);
          const env = host.invoke('query.run', { workspaceId: wsId, query: c.query, limit: 1000 });
          if (c.error) {
            if (env.ok === false) {
              ok = env.code === c.error && env.phase === 'query';
              detail = ok ? '' : `实际 ${env.code}/${env.phase}，期望 ${c.error}/query`;
            } else {
              detail = `期望错误 ${c.error}，实际成功 rows=${JSON.stringify(env.data.rows)}`;
            }
          } else if (env.ok !== true) {
            detail = `期望成功，实际 ${env.code}: ${env.message}`;
          } else {
            const got = JSON.stringify(env.data.rows);
            const want = JSON.stringify(c.rows);
            ok = got === want;
            detail = ok ? '' : `rows 实际 ${got}，期望 ${want}`;
          }
        }
      } catch (e) {
        detail = `${e.code || ''} ${e.message}`;
      }
      results.push({ feature: c.feature, id: c.id, ok, detail });
    }
  } finally {
    for (const wsId of opened.values()) host.invoke('workspace.close', { workspaceId: wsId });
    cleanupTmp();
  }
  return results;
}

if (require.main === module) {
  const results = runMatrix();
  const byFeature = new Map();
  for (const r of results) {
    if (!byFeature.has(r.feature)) byFeature.set(r.feature, { pos: 0, neg: 0, posFail: 0, negFail: 0 });
    const f = byFeature.get(r.feature);
    const isNeg = /-N\d+$/.test(r.id);
    if (isNeg) { f.neg++; if (!r.ok) f.negFail++; } else { f.pos++; if (!r.ok) f.posFail++; }
    console.log(`${r.ok ? 'ok' : 'FAIL'} - ${r.id} [${r.feature}]${r.detail ? ' :: ' + r.detail : ''}`);
  }
  let covFail = 0;
  for (const [feature, f] of byFeature) {
    const enough = f.pos >= 2 && f.neg >= 1;
    if (!enough) covFail++;
    console.log(`COVERAGE ${feature}: pos=${f.pos - f.posFail}/${f.pos} neg=${f.neg - f.negFail}/${f.neg}${enough ? '' : ' (不足: 需 >=2 正例 + >=1 负例)'}`);
  }
  const failed = results.filter(r => !r.ok).length;
  console.log(`MATRIX total=${results.length} passed=${results.length - failed} failed=${failed} features=${byFeature.size} coverageFailures=${covFail}`);
  process.exit(failed === 0 && covFail === 0 ? 0 : 1);
}

module.exports = { runMatrix, CASES, FIXTURES };
