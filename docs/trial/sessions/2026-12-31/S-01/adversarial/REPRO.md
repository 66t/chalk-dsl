# 对抗矩阵最小复现索引（S-01 / 题目 1 · 竞拍回合）

所有命令在 `/work` 下执行，`CH=/c/Users/pc/AppData/Local/Temp/chalk-trial-01/bin/chalk`。
主模型 `model/system.chalk` + `model/content.chalkc`；主流程存档 `saves/step13.json`（revision 10，checksum `fnv1a:b8415887`）。

## L1

| 编号 | 复现文件 | 命令 |
|---|---|---|
| L1-01 | `adversarial/L1-01-agg-rule.chalk` + `.chalkc` | `$CH validate --lang 0.4 --system adversarial/L1-01-agg-rule.chalk --content adversarial/L1-01-agg-rule.chalkc --json` |
| L1-02 | `adversarial/L1-02-threshold-rule.chalk` | `$CH validate --lang 0.4 --system adversarial/L1-02-threshold-rule.chalk --content adversarial/L4-empty.chalkc --json` |
| L1-03 | `adversarial/L1-03-upsert.chalk` + `.chalkc` | `$CH run --lang 0.4 --system adversarial/L1-03-upsert.chalk --content adversarial/L1-03-upsert.chalkc --command upsert --args '{"lot":1,"bidder":2,"r":1,"amount":150}' --execute --json` |

## L2

| 编号 | 复现文件 | 命令 |
|---|---|---|
| L2-01 | `adversarial/L2-01-batch.chalk` + `.chalkc` | `$CH run --lang 0.4 --system adversarial/L2-01-batch.chalk --content adversarial/L2-01-batch.chalkc --command copyAll --args '{"min":10}' --execute --json` ；`--lang 0.3` 同上 |
| L2-02 | `adversarial/L2-02-or-dangling-end.chalk` / `L2-03-or-dangling-start.chalk` / `L2-04-or-constraint.chalk` / `L2-05-or-valid.chalk(+.chalkc)` | `$CH validate --lang 0.4 --system adversarial/<file>.chalk --content adversarial/L2-05-or-valid.chalkc --json` |
| L2-03 | `adversarial/L2-06-macro-neg.chalk` / `L2-07-for64.chalk` / `L2-08-if-nonbool.chalk` / `L2-09-if-divzero.chalk` / `L2-10-for65.chalk` | `$CH validate --lang 0.4 --system adversarial/<file>.chalk --content adversarial/L4-empty.chalkc --json` |

## L3

| 编号 | 复现文件 | 命令 |
|---|---|---|
| L3-01 | `adversarial/L3-01-fieldblock64.chalk` / `L3-01-fieldblock65.chalk` | `$CH validate --lang 0.4 --system adversarial/L3-01-fieldblock65.chalk --content adversarial/L4-empty.chalkc --json` |
| L3-02 | 主模型 + `saves/step13.json` | `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --command bid --args '{"lot":1,"bidder":1,"amount":120}' --execute --json`（exit 2） |
| L3-03 | 主模型 | `$CH objects --lang 0.4 --system model/system.chalk --content model/content.chalkc --name Award --json` |

## L4

| 编号 | 复现文件 | 命令 |
|---|---|---|
| L4-A1 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --json`（另：query / prove / objects --kind save-table --name Award / save inspect / save verify / load 同缺 `--viewer`） |
| L4-A2 | 主模型 / `model/warmup/*` | `$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --json`（0.3 加 `--lang 0.3`）；`$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --visibility adversarial/L4-D2-policy.json --json` |
| L4-A3 | `adversarial/L4-A3-models.chalk(+.chalkc)` | `$CH table --lang 0.4 --system adversarial/L4-A3-models.chalk --content adversarial/L4-A3-models.chalkc --name Tag --viewer '"1"' --json`（换 `--viewer 1` / `""` / `1e999` / `NaN` / `true` / `false`；`--name Flag`） |
| L4-B1 | `adversarial/L4-B1-*.chalk` + `L4-B1-content.chalkc` | `$CH validate --lang 0.4 --system adversarial/L4-B1-rule.chalk --content adversarial/L4-B1-content.chalkc --json` |
| L4-B2 | `adversarial/L4-B2-*.chalk` | `$CH validate --lang 0.4 --system adversarial/L4-B2-qualified.chalk --content adversarial/L4-empty.chalkc --json`（subquery / random / unknowncol / nonbool 同） |
| L4-B3 | `adversarial/L4-B3-dup.chalk` / `L4-B3-template.chalk` | `$CH validate --lang 0.4 --system adversarial/L4-B3-dup.chalk --content adversarial/L4-empty.chalkc --json` |
| L4-B5 | `adversarial/L4-B5-static.chalk` + `.chalkc` | `$CH table --lang 0.4 --system adversarial/L4-B5-static.chalk --content adversarial/L4-B5-static.chalkc --name Item --viewer 10 --json` |
| L4-C1 | 主模型 + `saves/step13.json` | `$CH query --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --query "SELECT MAX(price) AS m FROM Award" --viewer 2 --json` |
| L4-C2 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --viewer 1 --order-by price:desc --columns lot,price --limit 1 --json` |
| L4-C3 | 主模型 + `saves/step13.json` | `$CH prove --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --relation Award --tuple '[1,2,180]' --viewer 1 --json` |
| L4-C4 | 主模型 | `$CH objects --lang 0.4 --system model/system.chalk --content model/content.chalkc --kind save-table --name Award --viewer 1 --json` |
| L4-D1 | `model/warmup/*` + `adversarial/L4-D1-policy-warmup.json` | `$CH table --lang 0.3 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility adversarial/L4-D1-policy-warmup.json --json` |
| L4-D2 | 主模型 + `adversarial/L4-D2-policy.json` + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --viewer 1 --visibility adversarial/L4-D2-policy.json --json` |
| L4-D3 | `model/warmup/*` + `adversarial/L4-D3-*.json` | `$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer 1 --visibility adversarial/L4-D3-typo-table.json --json` |
| L4-D4 | `model/warmup/*` + `adversarial/L4-D4-policy-string-col.json` | `$CH table --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --name Ballot --viewer yes --visibility adversarial/L4-D4-policy-string-col.json --json` |
| L4-E1 | 主模型 + `saves/step11.json` | `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step11.json --command award --args '{"lot":2}' --viewer 3 --execute --json` |
| L4-E2 | 主模型 + `saves/step13.json` | `$CH save --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --viewer 1 --out saves/save-viewer-1.json --json` 然后 `cmp saves/save-viewer-none.json saves/save-viewer-1.json` |
| L4-E3 | 主模型 + `saves/step13.json` | `$CH save inspect --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/step13.json --viewer 1 --json` |
| L4-E4 | `adversarial/L4-E4-tampered.json` | `$CH save verify --lang 0.4 --system model/system.chalk --content model/content.chalkc --save adversarial/L4-E4-tampered.json --viewer 1 --json` |
| L4-E5 | 主模型 + `saves/step13.json` | `$CH load --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/step13.json --viewer 1 --json` |
| L4-E7 | 主模型 + `saves/step02.json` `saves/idem-A1.json` | `$CH run --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/idem-A1.json --command bid --args '{"lot":2,"bidder":2,"amount":210}' --request-id idem-A --execute --save-out saves/idem-A2.json --json`（先对 step02 以同一 idem-A 执行 `{"lot":1,"bidder":3,"amount":160}` 得 idem-A1） |
| L4-F1 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --visiblity x --json` |
| L4-F2 | 主模型 | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --json --viewer` |
| L4-F4 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Purse --viewer 1 --viewer 2 --json` |
| L4-F6 | 主模型 + `saves/step13.json` | `$CH table --lang 0.4 --system model/system.chalk --content model/content.chalkc --save-in saves/step13.json --name Award --viewer 1 --visibility ../outside.json --json` |
| L4-G2 | 主模型 | `$CH validate --lang 0.3 --system model/system.chalk --content model/content.chalkc --json` |
