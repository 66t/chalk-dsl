# RUN-0002 analyze.prove 赋值绑定探针

> 日期：2026-12-28
> 环境：Node.js v22.14.0；HEAD `c8b636f`
> 目的：复核 A2 报告中“prove 可给出 EffectiveAtk(1,150) 证明树”的判断。
> 约束：只读案例文件；命令仅在内存中执行；未修改 `src/` 或案例文件。

## 1. 命令（removal-recalc）

```js
const { createHost } = require('./src/host/api.js');
const h = createHost({
  rootDir: 'docs/research/composition-bench/cases/removal-recalc',
  allowWrite: true
});
const o = h.invoke('workspace.open', {
  systemPaths: ['system.chalk'],
  contentPaths: ['content.chalkc'],
  seed: 20261228
});
const ws = o.data.workspaceId;
const e = h.invoke('command.execute', {
  workspaceId: ws,
  command: 'attachBuff',
  args: { hero: 1 },
  expectedRevision: 0,
  requestId: 'a2-prove-attach'
});
console.log('execute_ok=' + e.ok);
const p = h.invoke('analyze.prove', {
  workspaceId: ws,
  relation: 'EffectiveAtk',
  tuple: [1, 150]
});
console.log(JSON.stringify(p, null, 2));
```

## 2. 输出

```text
execute_ok=true
{
  "ok": false,
  "kind": "error",
  "code": "E_EVAL_TYPE",
  "message": "赋值不得覆盖已绑定变量: atk",
  "data": {},
  "revision": 1,
  "workspaceId": "ws_1",
  "phase": "query",
  "truncated": false,
  "nextCursor": null,
  "citations": [],
  "diagnostics": [
    {
      "severity": "error",
      "code": "E_EVAL_TYPE",
      "message": "赋值不得覆盖已绑定变量: atk",
      "file": null,
      "line": null,
      "col": null,
      "related": [],
      "phase": "query"
    }
  ],
  "apiVersion": "1.0"
}
```

## 3. 第二个探针（组合探针）

对 `docs/archive/phase-reports/composition-probe/` 的 `EffectiveAtk(1,138)` 调用同样返回：

```text
ok=false code=E_EVAL_TYPE message=赋值不得覆盖已绑定变量: atk
```

## 4. 说明

- 实证：`analyze.prove` 无法对上述赋值型规则生成证明树。
- 未证明：所有规则都会失败（表/视图、无赋值规则可能正常）；本次只确认这两处。
- A2 提出的“缺少贡献分解”与“来源解释需求”仍成立；但“当前 prove 可给证明树”不成立。
