/* CHALK Terminal adapter — parses player commands, maps via COMMAND declarations, prints projections. */
'use strict';

function parseCommandLine(line) {
  const parts = String(line || '').trim().split(/\s+/).filter(Boolean);
  return { verb: parts[0] || '', args: parts.slice(1) };
}

function parseTypedArg(raw, type, enumValueType) {
  if (type === 'Int') { const n = Number(raw); if (!Number.isInteger(n)) throw new Error('期望整数：' + raw); return n; }
  if (type === 'Float') { const n = Number(raw); if (Number.isNaN(n)) throw new Error('期望数值：' + raw); return n; }
  if (type === 'Bool') { if (raw !== 'true' && raw !== 'false') throw new Error('期望布尔：' + raw); return raw === 'true'; }
  if (raw.startsWith('@')) {
    const v = raw.slice(1);
    if (!enumValueType[v]) throw new Error('未知枚举值：' + raw);
    return raw;
  }
  return raw;
}

function executeCommand(runtime, line, session = {}) {
  const { verb, args } = parseCommandLine(line);
  const cmd = runtime.ir.commands[verb];
  if (!cmd) return { ok: false, reason: 'E_UNKNOWN_COMMAND', message: '未声明命令：' + verb };
  if (cmd.params.length !== args.length) {
    return { ok: false, reason: 'E_ARITY', message: `命令 ${verb} 需要 ${cmd.params.length} 个参数，实际 ${args.length}` };
  }
  const bind = { self: session.self == null ? 'self' : session.self };
  try {
    cmd.params.forEach((p, i) => { bind[p.var] = parseTypedArg(args[i], p.type.name || p.type.kind, runtime.ir.enumValueType); });
    const actionArgs = {};
    const act = runtime.ir.actions[cmd.action];
    cmd.args.forEach((t, i) => {
      const pname = act.params[i].var;
      actionArgs[pname] = t.kind === 'Var' ? bind[t.name] : t.value;
    });
    return runtime.execute(cmd.action, actionArgs, session);
  } catch (e) {
    return { ok: false, reason: 'E_COMMAND_ARG', message: e.message };
  }
}

function formatProof(node, indent = '') {
  if (!node) return '';
  let out = indent + node.fact + '  [' + node.source + ']\n';
  for (const p of node.premises || []) out += formatProof(p, indent + '  ');
  return out;
}

module.exports = { parseCommandLine, executeCommand, formatProof };
