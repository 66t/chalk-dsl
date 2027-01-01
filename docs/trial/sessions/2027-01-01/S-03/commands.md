# S-03 命令与输出记录（真实粘贴；`CH` = `E:/秘契资料/研究课题/[引擎]DRPG/src/cli.js`）

工作目录：`chalk-trial-s03`（内部独立目录）。全部命令均在 2027-01-01 当前构建实跑。

## 1. 校验与对象

```text
$ node "$CH" validate --lang 0.4 --system model/system.chalk --content model/content.chalkc --json
{ "ok": true, ... "data": { "valid": true, "diagnostics": [],
  "summary": { "languageVersion": "0.4", "tables": { "static": 3, "save": 2 },
    "rules": 8, "ruleRelations": 5, "views": 2, "constraints": 3,
    "operations": 6, "commands": 6, "strata": 2,
    "contentPack": { "name": "squarewar", "version": 1 } } }, "apiVersion": "1.0" }
EXIT=0

$ node "$CH" objects --lang 0.4 --system model/system.chalk --content model/content.chalkc
[command] attack - -> Attack
[command] begin_battle - -> BeginBattle
[command] deploy - -> Deploy
[command] handover - -> Handover
[command] move - -> Move
[command] purge - -> Purge
[constraint] CampValid - 3 个目标
[constraint] HpNonNegative - 2 个目标
[constraint] OneKingPerSide - 5 个目标
[operation] Attack - (u:Int, v:Int)
[operation] BeginBattle - ()
[operation] Deploy - (id:Int, side:Int, kind:Int, x:Int, y:Int)
[operation] Handover - (side:Int)
[operation] Move - (u:Int, nx:Int, ny:Int)
[operation] Purge - ()
[rule] Alive - 1 条规则 · arity 6
[rule] HasKing - 1 条规则 · arity 1
[rule] Occupied - 1 条规则 · arity 2
[rule] Step - 4 条规则 · arity 3        # 规则体 OR 脱糖为 4 条同名规则
[rule] Victor - 1 条规则 · arity 1
[save-table] Game - 3 列 · KEY(id)
[save-table] Unit - 7 列 · KEY(id)
[table] Arm - 4 列 · KEY(kind)
[table] Board - 2 列 · KEY(w)
[table] Camp - 2 列 · KEY(side)
[view] Standing - 2 列 · 视图
[view] Winner - 1 列 · 视图
total: 27
```

`objects` 共 27 项。

## 2. 初始态可见性（无存档）

```text
$ node "$CH" table --lang 0.4 --system model/system.chalk --content model/content.chalkc --name Unit --viewer 1 --json
rows = [[1,1,1,0,0,3,false], [2,1,2,1,0,2,false]]              # 只看得到赤方 2 枚

$ ... --viewer 2 --json
rows = [[3,2,1,4,4,3,false], [4,2,2,3,4,2,false]]              # 只看得到青方 2 枚

$ ... --name Unit --json        # 缺 viewer
ok=false code=E_ARG_MISSING message="模型声明了可见性谓词（VISIBLE WHEN），缺少 viewer（"*" 表示裁判视角）"
```

## 3. 主执行链（`drive.js` + `drive2.js`；原始 JSON 在 `saves/`）

```text
$ node "$CH" save --lang 0.4 --system model/system.chalk --content model/content.chalkc --out saves/s00.json --json
{"ok":true,"data":{"checksum":"fnv1a:8f4e59aa","revision":0,...}}

$ node "$CH" run ... --save-in saves/s00.json --command deploy --args '{"id":5,"side":1,"kind":3,"x":0,"y":1}' --execute --save-out saves/s01.json --json
→ ok:true revision:1

s02 handover(1)                ok rev 2
s03 deploy(6,2,3,2,4)          ok rev 3
s04 handover(2)                ok rev 4
s05 begin_battle()             ok rev 5
s06 move(2,1,1)                ok rev 6
s07 handover(1)                ok rev 7
s08 move(6,2,3)                ok rev 8
s09 handover(2)                ok rev 9
s10 move(2,1,2)                ok rev 10
s11 handover(1)                ok rev 11
s12 move(6,1,3)                ok rev 12
s13 handover(2)                ok rev 13
s14 attack(2,6)                ok rev 14  # 一条 diff 同时改：2.exposed false→true；6.hp 1→0
s15 purge()                    ok rev 15  # diff.removed=[[6,2,3,1,3,0,false]]
s16..s26 handover/move 交替     ok rev 26  # 兵 2 行至 (3,3)
s27 move(2,3,4)                exit 2  kind=unavailable  message=前置条件不满足  # (3,4) 有青兵占位 → 规则正确拦截
s28 handover(1); s29 handover(2)   ok rev 27/28?（见下：s27 未提交，链改道 s27=attack）
```

**s27 改道后的真实链（`drive2.js`，从 `saves/s26.json` 起）**：

```text
s27 attack(2,4)   ok rev 27   # 青兵 hp 2→1，赤兵 exposed
s28 handover(1)   ok rev 28
s29 handover(2)   ok rev 29
s30 attack(2,4)   ok rev 30   # 青兵 hp 1→0
s31 handover(1)   ok rev 31
s32 handover(2)   ok rev 32
s33 move(2,3,4)   ok rev 33   # 阵亡单位不占位（Occupied 只数 hp>0）→ 可进入
s34..s35 handover ok rev 35
s36 attack(2,3)   ok rev 36   # 青帅 3→2
s37..s38 handover ok rev 38
s39 attack(2,3)   ok rev 39   # 青帅 2→1
s40..s41 handover ok rev 41
s42 attack(2,3)   ok rev 42   # 青帅 1→0
s43 purge()       ok rev 43   # diff.removed=[[4,2,2,3,4,0,false]]（阵亡的兵；帅保留作胜负证据）
```

`attack` 的一条提交差异（`saves/s14.attack.json`）：

```json
{"result":{"status":"committed","diff":[{"table":"Unit","added":[],"removed":[],"changed":[
 {"key":[2],"before":[2,1,2,1,2,2,false],"after":[2,1,2,1,2,2,true],"changes":[{"column":"exposed","before":false,"after":true}]},
 {"key":[6],"before":[6,2,3,1,3,1,false],"after":[6,2,3,1,3,0,false],"changes":[{"column":"hp","before":1,"after":0}]}
]}],"revisionBefore":13,"revisionAfter":14}}
```

## 4. 存档、视图与重放

```text
$ node "$CH" query --lang 0.4 ... --save-in saves/s43.json --viewer '*' --query "SELECT * FROM Winner" --json   → rows [[1]]
$ ... --viewer 2 --query "SELECT * FROM Winner"   → rows [[1]]        # 被斩方可见
$ ... --viewer 1 --query "SELECT * FROM Winner"   → rows []           # 斩首方看不到（对方帅未暴露）
$ ... --viewer 1 --query "SELECT * FROM Standing" → rows [[1,3]]      # 赤方存活 3 个单位
$ node "$CH" table ... --save-in saves/s43.json --name Unit --viewer '*' --json
  rows = [[1,1,1,0,0,3,false],[2,1,2,3,4,2,true],[3,2,1,4,4,0,false],[5,1,3,0,1,1,false]]  # 4 行：单位 4/6 已 purge

$ node "$CH" replay --lang 0.4 --system model/system.chalk --content model/content.chalkc --save saves/s43.json --json
{"ok":true,"data":{"steps":43,"revision":43,"rng":{"seed":0,"state":0},"tables":["Game","Unit"],
 "verified":{"steps":43,"tables":["Game","Unit"],"rng":true,"revision":true,"actionLog":true,"factsPerStep":true}}}
```

- 最终存档：`saves/s43.json`，`revision:43`，`checksum:"fnv1a:afa4974e"`，`languageVersion:"0.4"`。
- 三视角 `replay`（v1 / v2 / 不带 viewer）`data` 逐字段相等（`saves/replay-v1.json`、`replay-v2.json`、`replay-noviewer.json`）。

## 5. 关键对抗命令（完整清单见 `adversarial/` 与 `feedback.md` §5/§10；原始输出在 `adversarial/probes/`）

```text
# L4-A1 七出口缺 viewer（s13）
table/query/prove/objects --name Unit/save inspect/save verify/load  均 → E_ARG_MISSING, exit 1

# L4-A3/A4/F5 viewer 取值（s13）
--viewer 0 / false       → ok, 0 行（合法 viewer，不误判缺失）
--viewer 1               → ok, 3 行（1,2,5）
--viewer '"1"'           → ok, 0 行（字符串 "1" ≠ Int 1）
--viewer ""              → E_ARG_TYPE（exit 1）
--viewer 1e999           → E_ARG_TYPE（exit 1）
--viewer '{"a":1}'       → ok, 0 行（文档化回退为字面字符串；清单 A4 期望 E_ARG_TYPE → 口径张力）
--viewer '*'             → ok, 6 行
--viewer（缺值，带 --json）→ E_ARG_MISSING 选项 --viewer 需要取值

# L4-B7 谓词各视角（s14，viewer 1/2/3/true/false/*）
行数 = 3 / 4 / 1 / 1 / 1 / 6，与手算一致

# L4-H1 H1∧H2（s14 viewer 2 + policy Unit.side）
rows = [[3,...],[4,...],[6,...]]（交集 3 行）

# L4-D3/F6 策略异常
表名错  → E_ARG_TYPE 可见性策略表不存在: Unitx
列名错  → E_ARG_TYPE 可见性策略列不存在: Unit.sde
指向视图 → E_ARG_TYPE 可见性策略只能指向表（不能指向视图/规则）: Winner
坏 JSON → E_ARG_TYPE --visibility 可见性策略文件无法读取或不是合法 JSON: 语法错误（不回显文件内容）
空 tables → E_ARG_TYPE visibility.tables 至少需要一条表规则
越界文件 → E_HOST_PATH_OUTSIDE_WORKSPACE --visibility 路径越出工作区: ../policy-outside.json（…）

# L4-C3 prove
prove Occupied [1,3] --viewer 1 → proven:false, proof:null, nodes:0（单位 6 隐藏）
prove Occupied [1,2] --viewer 1 → proven:true
prove Occupied [1,3] --viewer '*' → proven:true, nodes>0

# L4-E4/E8 篡改存档
save verify tampered --viewer 1 → ok:true, valid:false, diagnostics[0].code=E_SAVE_CHECKSUM,
  message="存档校验未通过（细节仅裁判视角可见）"
save verify tampered --viewer '*' → message="存档校验和不匹配"
query --save-in tampered（v1 或 *）→ E_SAVE_CHECKSUM 存档校验和不匹配（exit 1）

# L4-E5 load
load --viewer 1 → summary.tables.Unit=3, actionLogCount=13
load --viewer '*' → summary.tables.Unit=6, actionLogCount=13

# L2-07/L2-08 批量写边界
run bump --execute  (含 set)  → E_AMBIGUOUS_BINDING REQUIRES 对变量 id 产生多组不同绑定
run clear --execute (全 del)  → diff.removed=[[1,0],[2,0]]，revisionBefore 0 → revisionAfter 1

# L2-10 约束
deploy(7,1,1,2,2)（第二个主帅）→ E_INVARIANT 约束违反: OneKingPerSide（exit 1）

# 默认语言与版本门控
validate（不带 --lang）→ ok, languageVersion "0.4"
validate --lang 0.1 / 0.2 / 0.3 → E_PARSE_EXPECTED "VISIBLE WHEN 需要语言版本 0.4（当前 0.x）；请加 --lang 0.4 …"
--lang 0.3 --viewer 1（无策略）→ E_ARG_TYPE "--viewer 需要同时提供 --visibility <策略文件>（或使用 --lang 0.4 …）"
```
