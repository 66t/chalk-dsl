-- EXP-0002 传统基线 C：Lua 过程式参考实现（零第三方依赖，无内置 JSON 解析）。
-- 输入为 Lua table（字段与 ORACLE.json 一致）；返回同形状 table。
-- 本机未安装 Lua 运行时，本文件仅作对照参考，未在本机执行/计入已验证通过。

local function when_ok(when, hp)
  if not when then return true end
  if when.op == "<" then return hp < when.value end
  if when.op == "<=" then return hp <= when.value end
  if when.op == ">" then return hp > when.value end
  if when.op == ">=" then return hp >= when.value end
  if when.op == "=" or when.op == "==" then return hp == when.value end
  error("unsupported when.op: " .. tostring(when.op))
end

local function cmp_blocked(a, b)
  if a.ref ~= b.ref then return a.ref < b.ref end
  return a.reason < b.reason
end

local function evaluate(input)
  local base, hp = input.base, input.hp
  local sources, blocked = {}, {}

  -- tier 2: 叠层事件（cap 3 / REFRESH）
  local layers = {}
  for _, ev in ipairs(input.stacks or {}) do
    if ev.op == "ATTACH" then
      local found = nil
      for _, l in ipairs(layers) do
        if l.ref == ev.ref then found = l break end
      end
      if found then
        found.value, found.when = ev.value, ev.when
      else
        layers[#layers + 1] = { ref = ev.ref, value = ev.value, when = ev.when }
      end
    elseif ev.op == "DETACH" then
      local out = {}
      for _, l in ipairs(layers) do
        if l.ref ~= ev.ref then out[#out + 1] = l end
      end
      layers = out
    end
  end
  for i, l in ipairs(layers) do
    if i <= 3 then
      if when_ok(l.when, hp) then
        sources[#sources + 1] = { ref = l.ref, tier = 2, policy = "add", amount = l.value }
      else
        blocked[#blocked + 1] = { ref = l.ref, reason = "condition" }
      end
    else
      blocked[#blocked + 1] = { ref = l.ref, reason = when_ok(l.when, hp) and "cap" or "condition" }
    end
  end

  -- tier 1: 加值
  for _, item in ipairs(input.flat or {}) do
    if when_ok(item.when, hp) then
      sources[#sources + 1] = { ref = item.ref, tier = 1, policy = "add", amount = item.value }
    else
      blocked[#blocked + 1] = { ref = item.ref, reason = "condition" }
    end
  end

  -- tier 3: 百分比乘区（显式 scale=100）
  for _, item in ipairs(input.pct or {}) do
    if when_ok(item.when, hp) then
      sources[#sources + 1] = { ref = item.ref, tier = 3, policy = "mul", amount = 1 + item.percent / 100 }
    else
      blocked[#blocked + 1] = { ref = item.ref, reason = "condition" }
    end
  end

  -- tier 10+: 覆盖
  for _, item in ipairs(input.override or {}) do
    if when_ok(item.when, hp) then
      sources[#sources + 1] = { ref = item.ref, tier = 10, policy = "override",
                                amount = item.value, ov_tier = item.tier }
    else
      blocked[#blocked + 1] = { ref = item.ref, reason = "condition" }
    end
  end

  -- forbid 优先
  if input.sealed then
    for _, s in ipairs(sources) do
      blocked[#blocked + 1] = { ref = s.ref, reason = "forbid" }
    end
    table.sort(blocked, cmp_blocked)
    return { ok = true, value = base, codes = {}, contributions = {}, winners = {}, blocked = blocked,
             explain = "基础值: " .. tostring(base) .. "\n禁止优先: 有效值 " .. tostring(base) }
  end

  local tiers = {}
  for _, s in ipairs(sources) do tiers[s.tier] = true end
  local keys = {}
  for t in pairs(tiers) do keys[#keys + 1] = t end
  table.sort(keys)

  local acc, contributions, winners, fail_code = base, {}, {}, nil
  for _, tier in ipairs(keys) do
    local group = {}
    for _, s in ipairs(sources) do
      if s.tier == tier then group[#group + 1] = s end
    end
    local policy = group[1].policy
    if policy == "add" then
      for _, s in ipairs(group) do
        acc = acc + s.amount
        contributions[#contributions + 1] = s.ref
        winners[#winners + 1] = s.ref
      end
    elseif policy == "mul" then
      for _, s in ipairs(group) do
        acc = acc * s.amount
        contributions[#contributions + 1] = s.ref
        winners[#winners + 1] = s.ref
      end
    elseif policy == "override" then
      local buckets, bkeys = {}, {}
      for _, s in ipairs(group) do
        local t = s.ov_tier or tier
        if not buckets[t] then buckets[t] = {} bkeys[#bkeys + 1] = t end
        buckets[t][#buckets[t] + 1] = s
      end
      table.sort(bkeys)
      contributions, winners = {}, {}
      local prev = nil
      for _, t in ipairs(bkeys) do
        local bucket = buckets[t]
        local distinct = {}
        for _, s in ipairs(bucket) do distinct[s.amount] = true end
        local n = 0
        for _ in pairs(distinct) do n = n + 1 end
        if n > 1 then
          fail_code = "E_OVERRIDE_TIE"
          for _, s in ipairs(bucket) do blocked[#blocked + 1] = { ref = s.ref, reason = "tie" } end
          break
        end
        if prev then blocked[#blocked + 1] = { ref = prev, reason = "override" } end
        acc = bucket[1].amount
        contributions, winners = { bucket[1].ref }, { bucket[1].ref }
        prev = bucket[1].ref
      end
      if fail_code then break end
    end
  end
  table.sort(contributions)
  table.sort(winners)
  table.sort(blocked, cmp_blocked)
  return {
    ok = fail_code == nil, value = fail_code and nil or acc,
    codes = fail_code and { fail_code } or {},
    contributions = contributions, winners = winners, blocked = blocked,
    explain = "基础值: " .. tostring(base) .. "\n有效值: " .. tostring(fail_code and ("失败(" .. fail_code .. ")") or acc),
  }
end

return { evaluate = evaluate }
