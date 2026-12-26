#!/usr/bin/env node
'use strict';

// CHALK R1 CLI：只做参数适配与结果展示，所有语义/校验/执行/存档都经 Host API。
const { createHost, API_VERSION } = require('./host/api');

const USAGE = `CHALK R1 CLI（全部调用经 Host API）

用法:
  node src/cli.js validate --system <system.chalk> --content <content.chalkc> [--json]
  node src/cli.js objects  --system <...> --content <...> [--kind <kind>] [--name <name>] [--json]
  node src/cli.js table    --system <...> --content <...> --name <Table> [--columns a,b] [--order-by col[:asc|desc],...] [--filter <json>] [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
  node src/cli.js query    --system <...> --content <...> --query "SELECT ..." [--limit N] [--cursor C] [--save-in save.json] [--seed N] [--json]
  node src/cli.js run      --system <...> --content <...> --command <verb> [--args '<json>'] (--dry-run | --execute [--expected-revision N] [--request-id ID] [--save-out save.json]) [--save-in save.json] [--seed N] [--json]
  node src/cli.js dry-run  ...（同 run --dry-run）
  node src/cli.js execute  ...（同 run --execute）
  node src/cli.js save     --system <...> --content <...> --out <save.json> [--expected-revision N] [--request-id ID] [--save-in save.json] [--seed N] [--json]
  node src/cli.js load     --system <...> --content <...> --save <save.json> [--json]
  node src/cli.js replay   --system <...> --content <...> --save <save.json> [--json]

退出码: 0 成功；1 错误；2 业务 UNAVAILABLE。
`;

function parseArgv(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      for (let j = i + 1; j < argv.length; j++) positional.push(argv[j]);
      break;
    }
    if (a === '-h' || a === '--help') {
      flags.help = true;
      continue;
    }
    if (a.startsWith('--')) {
      const body = a.slice(2);
      const eq = body.indexOf('=');
      if (eq >= 0) {
        flags[body.slice(0, eq)] = body.slice(eq + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--') && argv[i + 1] !== '-h') {
        flags[body] = argv[++i];
      } else {
        flags[body] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { cmd: positional[0] || null, flags, positional: positional.slice(1) };
}

function cliError(code, message) {
  return {
    ok: false, kind: 'error', code, message,
    data: {}, revision: 0, workspaceId: null, phase: 'host',
    truncated: false, nextCursor: null, citations: [], diagnostics: [],
    apiVersion: API_VERSION,
  };
}

function parseJsonFlag(raw, name) {
  if (raw == null || raw === true) return {};
  try {
    const v = JSON.parse(String(raw));
    if (v === null || typeof v !== 'object' || Array.isArray(v)) {
      throw new Error('必须是 JSON 对象');
    }
    return v;
  } catch (e) {
    throw new Error(`--${name} 不是合法 JSON 对象: ${e.message}`);
  }
}

function parseIntFlag(raw, name, fallback) {
  if (raw == null || raw === true) return fallback;
  const s = String(raw);
  if (!/^-?\d+$/.test(s)) throw new Error(`--${name} 必须是整数: ${s}`);
  const n = Number(s);
  if (!Number.isSafeInteger(n)) throw new Error(`--${name} 超出安全整数范围: ${s}`);
  return n;
}

function shortHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function requireModel(flags) {
  if (typeof flags.system !== 'string' || !flags.system) throw new Error('缺少 --system <system.chalk>');
  if (typeof flags.content !== 'string' || !flags.content) throw new Error('缺少 --content <content.chalkc>');
  return { systemPaths: [flags.system], contentPaths: [flags.content] };
}

function openWorkspace(host, flags, extra = {}) {
  const paths = requireModel(flags);
  const seed = parseIntFlag(flags.seed, 'seed', 0);
  const input = Object.assign({}, paths, { seed }, extra);
  if (typeof flags['save-in'] === 'string') input.savePath = flags['save-in'];
  return host.invoke('workspace.open', input);
}

function closeWorkspace(host, wsId) {
  if (wsId) {
    try { host.invoke('workspace.close', { workspaceId: wsId }); } catch (_) { /* ignore */ }
  }
}

function printDiagnostic(d) {
  const loc = d.file ? `${d.file}${d.line ? ':' + d.line : ''}${d.col ? ':' + d.col : ''}` : '';
  console.log(`  [${d.severity || 'error'}] ${d.code}: ${d.message}${loc ? ' @ ' + loc : ''}`);
}

function humanOutput(cmd, env, ctx) {
  if (!env.ok) {
    if (env.kind === 'unavailable') {
      const goal = env.data && env.data.failedGoal ? ` (${env.data.failedGoal})` : '';
      console.log(`UNAVAILABLE${goal}`);
    } else {
      console.log(`ERROR ${env.code}: ${env.message}`);
      if (env.diagnostics && env.diagnostics.length) {
        if (env.diagnostics.length === 1 && env.diagnostics[0].message === env.message) return;
        for (const d of env.diagnostics) printDiagnostic(d);
      }
    }
    return;
  }
  if (cmd === 'validate') {
    console.log(`valid: ${env.data.valid}`);
    if (env.data.summary) {
      const s = env.data.summary;
      console.log(`tables: static=${s.tables.static}, save=${s.tables.save}; rules=${s.rules}/${s.ruleRelations}; constraints=${s.constraints}; operations=${s.operations}; commands=${s.commands}; strata=${s.strata}`);
      console.log(`contentPack: ${s.contentPack.name} v${s.contentPack.version}`);
    }
  } else if (cmd === 'objects') {
    if (ctx.describe) {
      console.log(`${env.data.kind} ${env.data.name}`);
      console.log(JSON.stringify(env.data, null, 2));
    } else {
      for (const it of env.data.items) console.log(`[${it.kind}] ${it.name}${it.summary ? ' - ' + it.summary : ''}`);
      console.log(`total: ${env.data.items.length}${env.truncated ? ' (truncated)' : ''}`);
    }
  } else if (cmd === 'table' || cmd === 'query') {
    const cols = env.data.columns.map(c => `${c.name}:${c.type}`).join(' | ');
    console.log(cols);
    for (const row of env.data.rows) console.log(row.map(v => JSON.stringify(v)).join(' | '));
    console.log(`rows: ${env.data.rowCount}/${env.data.total}${env.truncated ? ' (truncated)' : ''} revision=${env.revision}`);
  } else if (cmd === 'run' || cmd === 'dry-run' || cmd === 'execute') {
    const d = env.data || {};
    if (d.available) {
      console.log(`available: ${d.command} -> ${d.operation}`);
      console.log(`bindings: ${JSON.stringify(d.bindings || {})}`);
    } else if (d.result) {
      const r = d.result;
      console.log(`committed: ${r.command} -> ${r.operation} revision ${r.revisionBefore} -> ${r.revisionAfter}`);
      if (r.diff.length === 0) console.log('diff: (none)');
      for (const t of r.diff) {
        if (t.added.length) console.log(`  + ${t.table}: ${JSON.stringify(t.added)}`);
        if (t.removed.length) console.log(`  - ${t.table}: ${JSON.stringify(t.removed)}`);
        for (const c of t.changed) {
          const ch = c.changes.map(x => `${x.column}: ${JSON.stringify(x.before)} -> ${JSON.stringify(x.after)}`).join(', ');
          console.log(`  ~ ${t.table}${JSON.stringify(c.key)}: ${ch}`);
        }
      }
      if (r.rngDraws.length) console.log(`rngDraws: ${r.rngDraws.length}`);
      if (d.saved) console.log(`saved: ${d.saved.savePath} checksum=${d.saved.checksum} revision=${d.saved.revision}`);
    } else {
      console.log(JSON.stringify(d));
    }
  } else if (cmd === 'save') {
    console.log(`saved: ${env.data.savePath}`);
    console.log(`revision=${env.data.revision} checksum=${env.data.checksum} formatVersion=${env.data.formatVersion}`);
  } else if (cmd === 'load') {
    console.log(`loaded: ${env.data.saveId} instance=${env.data.instanceId} revision=${env.data.revision}`);
    console.log(`tables: ${JSON.stringify(env.data.summary.tables)} actionLog=${env.data.summary.actionLogCount}`);
  } else if (cmd === 'replay') {
    console.log(`replay ok: steps=${env.data.steps} revision=${env.data.revision} rng=${env.data.rng.seed}->${env.data.rng.state}`);
  } else {
    console.log(JSON.stringify(env, null, 2));
  }
}

function finish(env, flags, cmd, ctx = {}) {
  if (flags.json) console.log(JSON.stringify(env, null, 2));
  else humanOutput(cmd, env, ctx);
  if (env.ok) return 0;
  return env.kind === 'unavailable' ? 2 : 1;
}

function main(argv) {
  const { cmd, flags } = parseArgv(argv);
  if (flags.help || !cmd) {
    console.log(USAGE);
    return flags.help ? 0 : 1;
  }
  const root = typeof flags.root === 'string' ? flags.root : process.cwd();
  const host = createHost({ rootDir: root, allowWrite: flags['read-only'] ? false : true });
  let wsId = null;
  try {
    if (cmd === 'validate') {
      const paths = requireModel(flags);
      const env = host.invoke('workspace.validate', paths);
      return finish(env, flags, cmd);
    }
    if (cmd === 'objects') {
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      let env;
      if (typeof flags.name === 'string') {
        if (typeof flags.kind !== 'string') throw new Error('objects --name 需要同时提供 --kind');
        env = host.invoke('objects.describe', { workspaceId: wsId, kind: flags.kind, name: flags.name });
        return finish(env, flags, cmd, { describe: true });
      }
      const input = { workspaceId: wsId };
      if (typeof flags.kind === 'string') input.kinds = flags.kind.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof flags.filter === 'string') input.filter = flags.filter;
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      env = host.invoke('objects.list', input);
      return finish(env, flags, cmd);
    }
    if (cmd === 'table') {
      if (typeof flags.name !== 'string' || !flags.name) throw new Error('table 需要 --name <表名>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId, name: flags.name };
      if (typeof flags.columns === 'string') input.columns = flags.columns.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof flags['order-by'] === 'string') {
        input.orderBy = flags['order-by'].split(',').map(part => {
          const [column, dirRaw] = part.trim().split(':');
          const dir = (dirRaw || 'asc').toLowerCase();
          if (dir !== 'asc' && dir !== 'desc') throw new Error(`--order-by 方向只能是 asc/desc: ${part}`);
          return { column, dir };
        });
      }
      if (typeof flags.filter === 'string') input.filter = parseJsonFlag(flags.filter, 'filter');
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      return finish(host.invoke('table.read', input), flags, cmd);
    }
    if (cmd === 'query') {
      if (typeof flags.query !== 'string' || !flags.query) throw new Error('query 需要 --query "SELECT ..."');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const input = { workspaceId: wsId, query: flags.query };
      if (flags.limit != null) input.limit = parseIntFlag(flags.limit, 'limit', 100);
      if (typeof flags.cursor === 'string') input.cursor = flags.cursor;
      return finish(host.invoke('query.run', input), flags, cmd);
    }
    if (cmd === 'run' || cmd === 'dry-run' || cmd === 'execute') {
      let mode = cmd === 'dry-run' ? 'dry' : (cmd === 'execute' ? 'exec' : null);
      if (flags['dry-run'] === true) mode = 'dry';
      if (flags.execute === true) {
        if (mode === 'dry') throw new Error('--dry-run 与 --execute 不能同时使用');
        mode = 'exec';
      }
      if (!mode) mode = 'dry';
      if (typeof flags.command !== 'string' || !flags.command) throw new Error('run 需要 --command <命令动词或操作名>');
      const args = parseJsonFlag(flags.args, 'args');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      if (mode === 'dry') {
        const env = host.invoke('command.dryRun', { workspaceId: wsId, command: flags.command, args });
        return finish(env, flags, cmd);
      }
      const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
      const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
        ? flags['request-id']
        : `cli_${flags.command}_r${rev}_${shortHash(JSON.stringify(args))}`;
      const env = host.invoke('command.execute', {
        workspaceId: wsId, command: flags.command, args, expectedRevision: rev, requestId,
      });
      if (env.ok && typeof flags['save-out'] === 'string') {
        const saveEnv = host.invoke('save.save', {
          workspaceId: wsId, expectedRevision: env.revision, requestId: `${requestId}:save`,
          savePath: flags['save-out'],
        });
        if (!saveEnv.ok) return finish(saveEnv, flags, cmd);
        env.data = Object.assign({}, env.data, { saved: saveEnv.data });
      }
      return finish(env, flags, cmd);
    }
    if (cmd === 'save') {
      if (typeof flags.out !== 'string' || !flags.out) throw new Error('save 需要 --out <save.json>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
      const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
        ? flags['request-id'] : `cli_save_r${rev}`;
      const env = host.invoke('save.save', {
        workspaceId: wsId, expectedRevision: rev, requestId, savePath: flags.out,
      });
      return finish(env, flags, cmd);
    }
    if (cmd === 'load') {
      if (typeof flags.save !== 'string' || !flags.save) throw new Error('load 需要 --save <save.json>');
      const opened = openWorkspace(host, Object.assign({}, flags, { 'save-in': undefined }));
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const rev = parseIntFlag(flags['expected-revision'], 'expected-revision', opened.data.revision);
      const requestId = typeof flags['request-id'] === 'string' && flags['request-id']
        ? flags['request-id'] : `cli_load_r${rev}`;
      const env = host.invoke('save.load', { workspaceId: wsId, savePath: flags.save, expectedRevision: rev, requestId });
      return finish(env, flags, cmd);
    }
    if (cmd === 'replay') {
      const p = flags.save || flags['save-in'];
      if (typeof p !== 'string' || !p) throw new Error('replay 需要 --save <save.json>');
      const opened = openWorkspace(host, flags);
      if (!opened.ok) return finish(opened, flags, cmd);
      wsId = opened.workspaceId;
      const env = host.invoke('save.replay', { workspaceId: wsId, savePath: p });
      return finish(env, flags, cmd);
    }
    return finish(cliError('E_ARG_TYPE', `未知命令: ${cmd}\n\n${USAGE}`), flags, cmd);
  } catch (e) {
    return finish(cliError('E_ARG_TYPE', e.message), flags, cmd);
  } finally {
    closeWorkspace(host, wsId);
  }
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { main, parseArgv };
