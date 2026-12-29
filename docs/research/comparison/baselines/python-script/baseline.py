#!/usr/bin/env python3
"""EXP-0002 传统基线 B：过程式脚本（Python 3 标准库，零依赖）。

用法：python3 baseline.py <input.json>  或  echo '<input.json>' | python3 baseline.py
输出 JSON：{ ok, value, codes, contributions, winners, blocked, explain }
"""
import json
import sys


def when_ok(when, hp):
    if not when:
        return True
    op = when.get("op")
    val = when.get("value")
    if op == "<":
        return hp < val
    if op == "<=":
        return hp <= val
    if op == ">":
        return hp > val
    if op == ">=":
        return hp >= val
    if op in ("=", "=="):
        return hp == val
    raise ValueError("unsupported when.op: %s" % op)


def sort_blocked(blocked):
    return sorted(blocked, key=lambda b: (b["ref"], b["reason"]))


def evaluate(inp):
    base = inp["base"]
    hp = inp["hp"]
    blocked = []
    sources = []

    # tier 2: 叠层事件（cap 3 / REFRESH）
    layers = []
    for ev in inp.get("stacks", []):
        if ev["op"] == "ATTACH":
            found = next((l for l in layers if l["ref"] == ev["ref"]), None)
            if found:
                found["value"] = ev["value"]
                found["when"] = ev.get("when")
            else:
                layers.append({"ref": ev["ref"], "value": ev["value"], "when": ev.get("when")})
        elif ev["op"] == "DETACH":
            layers = [l for l in layers if l["ref"] != ev["ref"]]
    for l in layers[:3]:
        if when_ok(l.get("when"), hp):
            sources.append({"ref": l["ref"], "tier": 2, "policy": "add", "amount": l["value"]})
        else:
            blocked.append({"ref": l["ref"], "reason": "condition"})
    for l in layers[3:]:
        blocked.append({"ref": l["ref"], "reason": "cap" if when_ok(l.get("when"), hp) else "condition"})

    # tier 1: 加值
    for item in inp.get("flat", []):
        if when_ok(item.get("when"), hp):
            sources.append({"ref": item["ref"], "tier": 1, "policy": "add", "amount": item["value"]})
        else:
            blocked.append({"ref": item["ref"], "reason": "condition"})

    # tier 3: 百分比乘区（显式 scale=100）
    for item in inp.get("pct", []):
        if when_ok(item.get("when"), hp):
            sources.append({"ref": item["ref"], "tier": 3, "policy": "mul",
                            "amount": 1 + item["percent"] / 100})
        else:
            blocked.append({"ref": item["ref"], "reason": "condition"})

    # tier 10+: 覆盖
    for item in inp.get("override", []):
        if when_ok(item.get("when"), hp):
            sources.append({"ref": item["ref"], "tier": 10, "policy": "override",
                            "amount": item["value"], "ov_tier": item["tier"]})
        else:
            blocked.append({"ref": item["ref"], "reason": "condition"})

    # forbid 优先
    if inp.get("sealed"):
        forbid = {"ref": "seal", "tier": 0, "policy": "forbid", "amount": base}
        for s in sources:
            blocked.append({"ref": s["ref"], "reason": "forbid"})
        return {"ok": True, "value": base, "codes": [], "contributions": [], "winners": [],
                "blocked": sort_blocked(blocked),
                "explain": "基础值: %s\n禁止优先: 有效值 %s（全部修饰被挡）" % (base, base)}

    acc = base
    contributions = []
    winners = []
    fail_code = None
    for tier in sorted(set(s["tier"] for s in sources)):
        group = [s for s in sources if s["tier"] == tier]
        policy = group[0]["policy"]
        if policy == "add":
            acc += sum(s["amount"] for s in group)
            for s in group:
                contributions.append(s["ref"])
                winners.append(s["ref"])
        elif policy == "mul":
            for s in group:
                acc *= s["amount"]
                contributions.append(s["ref"])
                winners.append(s["ref"])
        elif policy == "override":
            buckets = {}
            for s in group:
                buckets.setdefault(s.get("ov_tier", tier), []).append(s)
            contributions.clear()
            winners.clear()
            prev = None
            for t in sorted(buckets.keys()):
                bucket = buckets[t]
                if len(set(s["amount"] for s in bucket)) > 1:
                    fail_code = "E_OVERRIDE_TIE"
                    for s in bucket:
                        blocked.append({"ref": s["ref"], "reason": "tie"})
                    break
                if prev:
                    blocked.append({"ref": prev, "reason": "override"})
                acc = bucket[0]["amount"]
                contributions.clear()
                winners.clear()
                contributions.append(bucket[0]["ref"])
                winners.append(bucket[0]["ref"])
                prev = bucket[0]["ref"]
            if fail_code:
                break
    return {
        "ok": fail_code is None,
        "value": None if fail_code else acc,
        "codes": [fail_code] if fail_code else [],
        "contributions": sorted(contributions),
        "winners": sorted(winners),
        "blocked": sort_blocked(blocked),
        "explain": "基础值: %s\n贡献: %s\n有效值: %s" % (
            base, ", ".join(sorted(contributions)) or "无",
            "失败(%s)" % fail_code if fail_code else acc),
    }


def main():
    raw = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else sys.stdin.read()
    print(json.dumps(evaluate(json.loads(raw)), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
