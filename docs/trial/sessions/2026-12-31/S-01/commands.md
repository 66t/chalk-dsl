# 主要命令与输出摘要（会话 S-01）

> 沙箱没有自动命令日志，这里按执行顺序摘录主要命令与**真实输出要点**（完整 JSON 可用同一命令复跑）。
> `CH=/c/Users/pc/AppData/Local/Temp/chalk-trial-01/bin/chalk`，全部在 `work`（`/work`）下执行。
> 通用头：`S="--lang 0.4 --system model/system.chalk --content model/content.chalkc"`；`W="--lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc"`。

## 0. 环境

```text
$ $CH --help
CHALK CLI（语言版本 0.1 默认；0.2 / 0.3 / 0.4 经 --lang 或 CHALK_LANG 选择；全部调用经 Host API）
…（用法列表略，见 --help）…
公共选项: --root <dir> … --lang <0.1|0.2|0.3|0.4> …（默认 0.1；0.3 已内部发布，0.4 当前内部发布；亦可设环境变量 CHALK_LANG）；
          --json …；--read-only …；--seed <n>。
          --visibility <file> …；--viewer <v> 视角（数字/字符串/布尔，"*" 为裁判视角；… 0.4 下可单独作 VISIBLE WHEN 谓词的 VIEWER）
```

## 1. 任务 A · 热身（`model/warmup/`）

```text
# 第 1 轮：注释写成 (* … *) → 非法字符
$ $CH validate --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --json
{"ok":false,"kind":"error","code":"E_LEX_UNEXPECTED_CHAR","message":"非法字符 \"热\"",
 "data":{"valid":false,"diagnostics":[{"severity":"error","code":"E_LEX_UNEXPECTED_CHAR","message":"非法字符 \"热\"",
 "file":"model/warmup/system.chalk","line":1,"col":4,"related":[],"phase":"load"}],"summary":null}, …}
EXIT=1
# 改首行为 "# 热身最小模型…" 后
# 第 2 轮：
$ $CH validate --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --json
"ok": true, "valid": true, summary: {"languageVersion":"0.4","tables":{"static":1,"save":2},"rules":1,"ruleRelations":1,"views":0,"constraints":0,"operations":0,"commands":0,"strata":1}
$ $CH query --lang 0.4 --system model/warmup/system.chalk --content model/warmup/content.chalkc --query "SELECT * FROM Aye" --json
"columns":[{"name":"motion","type":"Int"},{"name":"voter","type":"Int"}], "rows":[[1,1],[2,1]], "rowCount":2
```

## 2. 任务 B · 主设计（`model/`）

```text
# 第 1 轮（E_SEM_UNBOUND）
$ $CH validate --lang 0.4 --system model/system.chalk --content model/content.chalkc --json
"ok": false, "code": "E_SEM_UNBOUND", "message": "比较右侧变量未绑定: amt",
"diagnostics":[{…,"code":"E_SEM_UNBOUND","message":"比较右侧变量未绑定: amt","file":"model/system.chalk","line":41,"col":48,"phase":"load"}]
EXIT=1   # 当时第 41 行是 RULE Outbids(lot, amt) { Bid(lot, _, _, high), high >= amt };

# 第 2 轮（通过；此后未改模型）
$ $CH validate --lang 0.4 --system model/system.chalk --content model/content.chalkc --json
"ok": true, "data": {"valid": true, "diagnostics": [], "summary": {"systemVersion":"1.0","languageVersion":"0.4","types":0,"enums":0,
 "tables":{"static":1,"save":4},"rules":5,"ruleRelations":4,"views":2,"constraints":3,"operations":5,"commands":5,"strata":2,
 "contentPack":{"name":"auction","version":1}}}
```

```text
$ $CH query $S --query "SELECT * FROM Leading" --viewer '*' --json
"rows":[[1,0,0,100],[2,0,0,200],[3,0,0,50]]
$ $CH query $S --query "SELECT * FROM BidSummary" --viewer '*' --json
"columns":[lot,top,n], "rows":[[1,100,1],[2,200,1],[3,50,1]]
$ $CH table $S --name Purse --viewer 1 --json
"rows":[[1,300]]
$ $CH table $S --name Purse --viewer 2 --json
"rows":[[2,500]]
$ $CH table $S --name Purse --viewer '*' --json
"rows":[[1,300],[2,500],[3,250]]
$ $CH query $S --query "SELECT * FROM Ownership" --viewer 1 --json
"rows":[], "rowCount":0
$ $CH query $S --query "SELECT * FROM Ownership" --json
"ok": false, "code": "E_ARG_MISSING", "message": "模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（\"*\" 表示裁判视角）"
```

### 2.1 出价/成交序列（`--execute`，逐步 `--save-in/--save-out`，存档在 `saves/`）

```text
$ $CH run $S --command bid --args '{"lot":1,"bidder":1,"amount":120}' --dry-run --json
"data":{"available":true,"status":"available","command":"bid","operation":"PlaceBid","bindings":{"funds":300,"r":1,"reserve":100,"top":100},"wouldDrawRng":false}

$ $CH run $S --command bid --args '{"lot":1,"bidder":1,"amount":120}' --execute --request-id bid-001 --save-out saves/step01.json --json
"result":{"status":"committed","diff":[{"table":"Bid","added":[[1,1,1,120]],"removed":[],"changed":[]}],"requestId":"bid-001","command":"bid","operation":"PlaceBid","revisionBefore":0,"revisionAfter":1}
"saved":{"saveId":"saves/step01.json","checksum":"fnv1a:2aaa05bd","revision":1,"formatVersion":1}      EXIT=0
# step02 bid(1,2,150) --save-in step01 --save-out step02 → committed rev 1→2 diff Bid added [[1,2,1,150]] checksum fnv1a:c763b1b6
# step03 bid(1,1,160) --save-in step02（同轮再出价）
"ok": false, "kind": "unavailable", "code": "UNAVAILABLE", "message": "前置条件不满足",
"data":{"status":"unavailable","failedStage":"requires","failedGoal":"NOT Bid(lot, bidder, r, _)","wouldDrawRng":false}    EXIT=2
# step04 next_round() --save-in step02 --save-out step04 → committed rev 2→3 diff Round changed key[1] round_no 1→2 checksum fnv1a:07fcdcd5
# step05 bid(1,1,160) --save-in step04 --save-out step05 → committed rev 3→4 diff Bid added [[1,1,2,160]] checksum fnv1a:f75dd208
# step06 bid(1,2,140) --save-in step05 → exit 2 UNAVAILABLE failedGoal "amount > top"
# step07 bid(1,2,180) --save-in step05 --save-out step07 → committed rev 4→5 diff Bid added [[1,2,2,180]] checksum fnv1a:be51d59f
# step08 award(1)      --save-in step07 --save-out step08 → committed rev 5→6 diff Award added [[1,2,180]] + Purse changed key[2] funds 500→320 checksum fnv1a:b3529a27
# step09 bid(1,1,200)  --save-in step08 → exit 2 failedGoal "NOT Bid(lot, bidder, r, _)"
# step09b bid(1,3,200) --save-in step08 → exit 2 failedGoal "NOT Awarded(lot)"
# step10 withdraw(2)   --save-in step08 --save-out step10 → committed rev 6→7 diff Bid removed [[1,2,1,150],[1,2,2,180]] checksum fnv1a:6c6e3263
# step11 bid(2,1,220)  --save-in step10 --save-out step11 → committed rev 7→8 diff Bid added [[2,1,2,220]] checksum fnv1a:a0f07759
# step12 award(2)      --save-in step11 --save-out step12 → committed rev 8→9 diff Award added [[2,1,220]] + Purse changed key[1] funds 300→80 checksum fnv1a:bc27665e
# step13 pass(3)       --save-in step12 --save-out step13 → committed rev 9→10 diff Award added [[3,0,0]] checksum fnv1a:b8415887
```

### 2.2 存档 / 重放 / 校验

```text
$ $CH replay $S --save saves/step13.json --json
"ok": true, "data": {"steps": 10, "revision": 10, "rng": {"seed":0,"state":0}, "tables": ["Award","Bid","Purse","Round"],
 "verified": {"steps":10,"tables":["Award","Bid","Purse","Round"],"rng":true,"revision":true,"actionLog":true,"factsPerStep":true}}    EXIT=0

$ $CH save $S --save-in saves/step13.json --out saves/save-viewer-none.json --json            → ok:true（saved:null）
$ $CH save $S --save-in saves/step13.json --viewer 1 --out saves/save-viewer-1.json --json    → ok:true
$ $CH save $S --save-in saves/step13.json --viewer 2 --out saves/save-viewer-2.json --json    → ok:true
$ cmp saves/save-viewer-none.json saves/save-viewer-1.json && cmp saves/save-viewer-none.json saves/save-viewer-2.json && cmp saves/save-viewer-none.json saves/step13.json
（三条 cmp 全部通过：逐字节相同；顶部键：actionLog, checksum, contentPack, format, formatVersion, languageVersion:"0.4", revision:10, rng, schemaVersion, systemVersion, tables）

$ $CH save verify $S --save saves/step13.json --json
"ok": false, "code": "E_ARG_MISSING", "message": "模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（\"*\" 表示裁判视角）"      EXIT=1
$ $CH save verify $S --save saves/step13.json --viewer '*' --json
"data":{"saveId":"saves/step13.json","valid":true,"checksumOk":true,"contractOk":true,"invariantsOk":true,"diagnostics":[]}
$ $CH save inspect $S --save saves/step13.json --viewer 1 --json
"tables": {"Award": 2, "Bid": 6, "Purse": 1, "Round": 1}, "revision": 10, "checksum": "fnv1a:b8415887"
$ $CH save inspect $S --save saves/step13.json --viewer 0 --json     → {"Award":1,"Bid":6,"Purse":0,"Round":1}
$ $CH save inspect $S --save saves/step13.json --viewer '*' --json   → {"Award":3,"Bid":6,"Purse":3,"Round":1}
$ $CH load $S --save saves/step13.json --viewer 1 --json
"summary":{"tables":{"Award":2,"Bid":6,"Purse":1,"Round":1},"actionLogCount":10,"contentPack":{"name":"auction","version":1},"systemVersion":"1.0"}
```

### 2.3 与归属相关的查询/证明（`saves/step13.json`，Award 全量 = `(1,2,180),(2,1,220),(3,0,0)`）

```text
$ $CH query $S --save-in saves/step13.json --query "SELECT COUNT(*) AS n FROM Award" --viewer 1 --json   → [[2]]
$ … --viewer 2 → [[2]]；--viewer '*' → [[3]]
$ $CH query $S --save-in saves/step13.json --query "SELECT MAX(price) AS m FROM Award" --viewer 2 --json → [[180]]
$ $CH query $S --save-in saves/step13.json --query "SELECT a.lot, l.title FROM Award a JOIN Lot l ON a.lot = l.lot" --viewer 1 --json → [[2,"古画"],[3,"铜镜"]]
$ $CH query $S --save-in saves/step13.json --query "SELECT title FROM Lot WHERE lot IN (SELECT lot FROM Award)" --viewer 2 --json → [["铜镜"],["青瓷瓶"]]
$ $CH query $S --save-in saves/step13.json --query "SELECT * FROM Participant" --viewer 1 --json → [[1,0],[1,1],[2,0],[2,1],[3,0]]
$ $CH query $S --save-in saves/step13.json --query "SELECT * FROM Participant" --viewer 2 --json → [[1,0],[1,1],[1,2],[2,0],[2,1],[3,0]]
$ $CH prove $S --save-in saves/step13.json --relation Award --tuple '[1,2,180]' --viewer 1 --json → proven:false, proof:null, nodes:0
$ $CH prove $S --save-in saves/step13.json --relation Award --tuple '[2,1,220]' --viewer 1 --json → proven:true, nodes:1, proof.kind="fact"
$ $CH prove $S --save-in saves/step13.json --relation Award --tuple '[1,2,180]' --viewer '*' --json → proven:true
$ $CH prove $S --save-in saves/step13.json --relation Participant --tuple '[1,2]' --viewer 1 --json → proven:false, nodes:0
$ $CH prove $S --save-in saves/step13.json --relation Participant --tuple '[1,2]' --viewer 2 --json → proven:true, nodes:2, rule R4
$ $CH objects $S --kind save-table --name Award --viewer 1 --json → visibleWhen:"((winner = VIEWER) OR (winner = 0))"（与 viewer 2 输出完全相同，无行数）
```

## 3. 任务 C · 对抗（逐条输出见 `feedback.md` §5；复现命令见 `adversarial/REPRO.md`）

关键实跑（摘录）：

```text
# 版本门控（L4-G2 / L4-B3）
$ $CH validate --lang 0.3 --system model/system.chalk --content model/content.chalkc --json
E_PARSE_EXPECTED :15:3  VISIBLE WHEN 需要语言版本 0.4（当前 0.3）；请加 --lang 0.4 或设置 CHALK_LANG=0.4

# 7 受约束出口缺 viewer（L4-A1）：table/query/prove/save inspect/save verify/load/objects --kind --name 全部
E_ARG_MISSING 模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）  phase:"host"  exit 1
# validate / objects 列表 / replay / save / run --execute 不带 viewer 均 ok

# 拼错旗标（L4-F1）
$ $CH table $S --save-in saves/step13.json --name Award --visiblity x --json
E_ARG_TYPE 未知选项: --visiblity（是否想用 --visibility？）        exit 1

# 策略异常形状（L4-D3）：列名拼错被拒，表名拼错放行
$ $CH table $W --name Ballot --viewer 1 --visibility adversarial/L4-D3-typo-column.json --json → E_ARG_TYPE 可见性策略列不存在: Ballot.votr
$ $CH table $W --name Ballot --viewer 1 --visibility adversarial/L4-D3-typo-table.json  --json → ok:true rows=[[1,1,"yes"],[1,2,"no"],[2,1,"yes"]]  ← 缺陷 D-01

# 策略∧谓词交集（L4-D2）
$ $CH table $S --save-in saves/step13.json --name Award --viewer 1 --visibility adversarial/L4-D2-policy.json --json → rows=[[2,1,220]]（无策略时 2 行）

# 篡改存档（L4-E4）
$ $CH save verify $S --save adversarial/L4-E4-tampered.json --viewer 1 --json
data.valid:false, checksumOk:false, diagnostics:[{code:"E_SAVE_CHECKSUM", message:"存档校验未通过（细节仅裁判视角可见）", phase:"save"}]
$ … --viewer '*' → message:"存档校验和不匹配"

# 幂等（L4-E7，疑似缺陷 D-02）
$ $CH run $S --save-in saves/idem-A1.json --command bid --args '{"lot":2,"bidder":2,"amount":210}' --request-id idem-A --execute --save-out saves/idem-A2.json --json
status:"committed", requestId:"idem-A", revisionAfter:4；idem-A2.json 的 actionLog 有两条 requestId="idem-A"（args 不同）

# 重复旗标（L4-F4，疑似缺陷 D-03）
$ $CH table $S --save-in saves/step13.json --name Purse --viewer 1 --viewer 2 --json → ok:true rows=[[2,320]]（后者生效，无报错）
```

## 4. 产出清单

```text
work/
  model/system.chalk, model/content.chalkc           主设计（118 行 + 内容包）
  model/warmup/system.chalk, content.chalkc          热身
  saves/step01..step13.json, save-viewer-{none,1,2}.json, idem-A1.json, idem-A2.json, sv-A.json, sv-B.json
  adversarial/*.chalk, *.chalkc, *.json, L4-E4-tampered.json, REPRO.md
  feedback.md, commands.md
```
